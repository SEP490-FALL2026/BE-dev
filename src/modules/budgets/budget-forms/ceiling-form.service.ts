import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import { isObjectMissing } from '../../../infrastructure/object-storage/stored-object';
import { SpreadsheetUnreadableError } from '../../../infrastructure/spreadsheet/spreadsheet.errors';
import { openWorkbook } from '../../../infrastructure/spreadsheet/workbook';
import { BudgetFactsService } from '../budget/budget-facts.service';
import {
  BudgetCycleCeilingDocumentMissingError,
  BudgetCycleNotFoundError,
  BudgetCycleYearPastError,
} from '../budget/budget.errors';
import { yearHasEnded } from '../budget/budget.policy';
import type { CeilingDocumentPdf, CeilingDocumentXlsx } from '../cycle/ceiling-document-check.json';
import { CycleRepo } from '../cycle/cycle.repo';
import { ceilingFormWorkbook, readCeilingForm } from './ceiling-form.policy';
import { VersionFormRepo, type VersionFormFile } from './version-form.repo';
import { VERSION_FORM_MAX_BYTES, VERSION_FORM_MAX_UNCOMPRESSED_BYTES } from './version-form.types';

export interface CeilingDocumentPdfHandle {
  cycleId: string;
  attachmentId: string;
  organizationId: string;
  mediaType: 'application/pdf';
  sizeBytes: number;
  readBytes(maxBytes: number): Promise<Uint8Array>;
}

export type CeilingDocumentPdfLookup =
  { status: 'OK'; handle: CeilingDocumentPdfHandle } | { status: 'MISSING' | 'CYCLE_NOT_FOUND' | 'YEAR_PAST' };

export type CeilingDocumentPdfRecordResult =
  { status: 'OK'; part: CeilingDocumentPdf } | { status: 'MISSING' | 'CYCLE_NOT_FOUND' | 'YEAR_PAST' };

@Injectable()
export class CeilingFormService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly cycles: CycleRepo,
    private readonly forms: VersionFormRepo,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async template(year: number) {
    await this.requireCycle(year);
    return { fileName: `BM-13_${year}.xlsx`, bytes: await ceilingFormWorkbook(year) };
  }

  async check(year: number): Promise<CeilingDocumentXlsx> {
    const { cycleId, file, values } = await this.prepareForCheck(year);
    return this.runner.run(async (tx) => {
      const cycle = await this.cycles.lockById(tx, cycleId);
      if (!cycle) throw new BudgetCycleNotFoundError();
      if (yearHasEnded(cycle.year, await this.facts.today(new Date(), tx))) throw new BudgetCycleYearPastError(year);
      const current = await this.forms.ceilingFileOf(cycleId, 'xlsx', tx);
      if (current?.id !== file.id || current.finalObjectKey !== file.finalObjectKey) {
        throw new BudgetCycleCeilingDocumentMissingError();
      }
      const identity = { attachmentId: file.id, checkedAt: new Date().toISOString() };
      const check: CeilingDocumentXlsx = values
        ? { ...identity, unreadable: false, ...values }
        : { ...identity, unreadable: true };
      await this.cycles.setCeilingDocumentPart(tx, cycleId, 'xlsx', check);
      return check;
    });
  }

  async prepareForCheck(year: number) {
    const cycle = await this.requireCycle(year);
    if (yearHasEnded(year, await this.facts.today(new Date()))) throw new BudgetCycleYearPastError(year);
    const file = await this.forms.ceilingFileOf(cycle.id, 'xlsx');
    if (!file) throw new BudgetCycleCeilingDocumentMissingError();
    return { cycleId: cycle.id, file, values: await this.read(file) };
  }

  async pdfDocumentOf(year: number): Promise<CeilingDocumentPdfLookup> {
    const cycle = await this.cycles.findByYear(await this.facts.organizationId(), year);
    if (!cycle) return { status: 'CYCLE_NOT_FOUND' };
    if (yearHasEnded(year, await this.facts.today(new Date()))) return { status: 'YEAR_PAST' };
    const file = await this.forms.ceilingFileOf(cycle.id, 'pdf');
    if (!file || !file.finalObjectKey) return { status: 'MISSING' };
    const key = file.finalObjectKey;
    return {
      status: 'OK',
      handle: {
        cycleId: cycle.id,
        attachmentId: file.id,
        organizationId: file.organizationId,
        mediaType: 'application/pdf',
        sizeBytes: file.sizeBytes,
        readBytes: (maxBytes: number) => this.storage.readPrefix(key, Math.min(file.sizeBytes, maxBytes)),
      },
    };
  }

  async recordPdfCheck(
    year: number,
    attachmentId: string,
    part: CeilingDocumentPdf,
  ): Promise<CeilingDocumentPdfRecordResult> {
    return this.runner.run(async (tx) => {
      const organizationId = await this.facts.organizationId(tx);
      const cycle = await this.cycles.lockByYear(tx, organizationId, year, 'UPDATE');
      if (!cycle) return { status: 'CYCLE_NOT_FOUND' };
      if (yearHasEnded(cycle.year, await this.facts.today(new Date(), tx))) return { status: 'YEAR_PAST' };
      const current = await this.forms.ceilingFileOf(cycle.id, 'pdf', tx);
      if (current?.id !== attachmentId) return { status: 'MISSING' };
      const existing = cycle.ceilingDocumentCheck?.pdf;
      if (
        existing &&
        existing.attachmentId === attachmentId &&
        Date.parse(existing.checkedAt) >= Date.parse(part.checkedAt)
      ) {
        return { status: 'OK', part: existing };
      }
      await this.cycles.setCeilingDocumentPart(tx, cycle.id, 'pdf', part);
      return { status: 'OK', part };
    });
  }

  private async requireCycle(year: number) {
    const cycle = await this.cycles.findByYear(await this.facts.organizationId(), year);
    if (!cycle) throw new BudgetCycleNotFoundError();
    return cycle;
  }

  private async read(file: VersionFormFile) {
    if (!file.finalObjectKey || file.sizeBytes <= 0 || file.sizeBytes > VERSION_FORM_MAX_BYTES) return null;
    try {
      const bytes = await this.storage.readPrefix(file.finalObjectKey, file.sizeBytes);
      return readCeilingForm(await openWorkbook(bytes, VERSION_FORM_MAX_UNCOMPRESSED_BYTES));
    } catch (error) {
      if (isObjectMissing(error) || error instanceof SpreadsheetUnreadableError) return null;
      throw error;
    }
  }
}
