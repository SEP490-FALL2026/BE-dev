import { Inject, Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import { isObjectMissing } from '../../../infrastructure/object-storage/stored-object';
import { SpreadsheetUnreadableError } from '../../../infrastructure/spreadsheet/spreadsheet.errors';
import { openWorkbook } from '../../../infrastructure/spreadsheet/workbook';
import { BudgetFactsService } from '../budget/budget-facts.service';
import type { ProposalFormLine } from '../budget/budget.dto';
import {
  BudgetCycleNotLockedError,
  BudgetCycleNotOpenError,
  BudgetVersionNotEditableError,
  BudgetYearEndedError,
} from '../budget/budget.errors';
import { isEditable, yearHasEnded } from '../budget/budget.policy';
import { ProposalRepo } from '../budget/proposal.repo';
import { VersionViewService } from '../budget/version-view.service';
import type { VersionRecord } from '../budget/version.repo';
import { versionSubmissionRefusal } from '../cycle/cycle.policy';
import { CycleRepo, type CycleRecord } from '../cycle/cycle.repo';
import { CarriedOverContributions, type CarriedOverRow } from '../public/budgets.extension-points';
import { BudgetVersionFormAttachmentInvalidError, BudgetVersionFormInvalidError } from './budget-forms.errors';
import { checkVersionForm } from './version-form-check.policy';
import { readVersionForm, unreadableVersionForm } from './version-form-reader.policy';
import { carriedFormRows } from './version-form-template.policy';
import { VersionFormRepo, type VersionFormFile } from './version-form.repo';
import {
  VERSION_FORM_MAX_BYTES,
  VERSION_FORM_MAX_UNCOMPRESSED_BYTES,
  type VersionFormCheck,
  type VersionFormRead,
} from './version-form.types';

type AttachedForm = VersionFormFile & { finalObjectKey: string };
interface PreparedVersionForm {
  file: AttachedForm;
  read: VersionFormRead;
}

function belongsTo(file: VersionFormFile, version: VersionRecord, cycle: CycleRecord | null): boolean {
  if (file.organizationId !== version.organizationId) return false;
  if (file.target === 'VERSION') return file.versionId === version.id;
  return file.target === 'CYCLE_FORM' && cycle !== null && file.cycleId === cycle.id;
}

@Injectable()
export class VersionFormService {
  constructor(
    private readonly versions: VersionViewService,
    private readonly facts: BudgetFactsService,
    private readonly cycles: CycleRepo,
    private readonly proposals: ProposalRepo,
    private readonly carriedOver: CarriedOverContributions,
    private readonly forms: VersionFormRepo,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async prepareForSend(id: string, attachmentId: string): Promise<PreparedVersionForm> {
    const version = await this.versions.require(id);
    const today = await this.facts.today(new Date());
    if (yearHasEnded(version.year, today)) throw new BudgetYearEndedError(version.year);
    this.requireEditable(version);
    const cycle = await this.cycles.findByYear(version.organizationId, version.year);
    const refusal = versionSubmissionRefusal(cycle, today);
    if (refusal === 'NOT_OPEN') throw new BudgetCycleNotOpenError(version.year);
    if (refusal === 'NOT_LOCKED') throw new BudgetCycleNotLockedError(version.year);
    if (version.kind === 'REVISION') throw new BudgetVersionNotEditableError(version.state);

    return this.prepare(version, cycle, attachmentId);
  }

  async preview(id: string, attachmentId: string): Promise<VersionFormCheck> {
    const version = await this.versions.require(id);
    this.requireEditable(version);
    const cycle = await this.cycles.findByYear(version.organizationId, version.year);
    const prepared = await this.prepare(version, cycle, attachmentId);
    const [proposal, carried] = await Promise.all([
      version.proposalId ? this.proposals.findById(version.proposalId) : null,
      this.carriedOver.rowsOf(version.year),
    ]);
    return this.check(version, cycle, prepared, proposal?.formLines?.lines ?? [], carried);
  }

  async requireCurrentFile(
    tx: DbTx,
    version: VersionRecord,
    cycle: CycleRecord | null,
    prepared: PreparedVersionForm,
  ): Promise<void> {
    const file = await this.requireFile(version, cycle, prepared.file.id, tx);
    if (file.finalObjectKey !== prepared.file.finalObjectKey || file.sizeBytes !== prepared.file.sizeBytes) {
      throw new BudgetVersionFormAttachmentInvalidError();
    }
  }

  async record(
    tx: DbTx,
    version: VersionRecord,
    cycle: CycleRecord | null,
    prepared: PreparedVersionForm,
    proposalLines: readonly ProposalFormLine[],
    carried: readonly CarriedOverRow[],
    checkedAt: Date,
  ): Promise<void> {
    const { problems, truncated, warnings, lines } = await this.check(
      version,
      cycle,
      prepared,
      proposalLines,
      carried,
      tx,
    );
    if (problems.length > 0) throw new BudgetVersionFormInvalidError({ problems, truncated });
    await this.forms.record(tx, version.id, { attachmentId: prepared.file.id, checkedAt, warnings, lines });
  }

  clear(tx: DbTx, id: string): Promise<void> {
    return this.forms.clear(tx, id);
  }

  formCheckOf(id: string) {
    return this.forms.formCheckOf(id);
  }

  private requireEditable(version: VersionRecord): void {
    if (!isEditable(version.state, version.detachedAt !== null)) throw new BudgetVersionNotEditableError(version.state);
  }

  private async check(
    version: VersionRecord,
    cycle: CycleRecord | null,
    prepared: PreparedVersionForm,
    proposalLines: readonly ProposalFormLine[],
    carried: readonly CarriedOverRow[],
    tx?: DbTx,
  ): Promise<VersionFormCheck> {
    const center = await this.facts.costCenter(version.costCenterId, tx);
    return checkVersionForm(prepared.read, {
      year: version.year,
      costCenterCode: center.code,
      versionId: version.id,
      baseMinor: version.baseMinor,
      reserveMinor: version.reserveMinor,
      carriedOver: carriedFormRows(carried, version.costCenterId),
      proposalLines,
      poolReserveMinor: prepared.file.target === 'CYCLE_FORM' ? (cycle?.sharedPoolReserveMinor ?? null) : null,
    });
  }

  private async prepare(
    version: VersionRecord,
    cycle: CycleRecord | null,
    attachmentId: string,
  ): Promise<PreparedVersionForm> {
    const file = await this.requireFile(version, cycle, attachmentId);
    const center = await this.facts.costCenter(version.costCenterId);
    return { file, read: await this.read(file, center.code) };
  }

  private async requireFile(
    version: VersionRecord,
    cycle: CycleRecord | null,
    id: string,
    tx?: DbTx,
  ): Promise<AttachedForm> {
    const file = await this.forms.formFileOf(id, tx);
    if (
      !file?.finalObjectKey ||
      file.status !== 'ATTACHED' ||
      !file.fileName.toLowerCase().endsWith('.xlsx') ||
      !belongsTo(file, version, cycle)
    ) {
      throw new BudgetVersionFormAttachmentInvalidError();
    }
    return { ...file, finalObjectKey: file.finalObjectKey };
  }

  private async read(file: AttachedForm, costCenterCode: string): Promise<VersionFormRead> {
    if (file.sizeBytes <= 0 || file.sizeBytes > VERSION_FORM_MAX_BYTES) return unreadableVersionForm('FILE_UNREADABLE');
    try {
      const bytes = await this.storage.readPrefix(file.finalObjectKey, file.sizeBytes);
      const workbook = await openWorkbook(bytes, VERSION_FORM_MAX_UNCOMPRESSED_BYTES);
      return readVersionForm(workbook, costCenterCode);
    } catch (error) {
      if (isObjectMissing(error) || error instanceof SpreadsheetUnreadableError)
        return unreadableVersionForm('FILE_UNREADABLE');
      throw error;
    }
  }
}
