import { Inject, Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../../infrastructure/object-storage/object-storage.port';
import { isObjectMissing } from '../../../../infrastructure/object-storage/stored-object';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import {
  BudgetAttachmentNotAttachableError,
  BudgetAttachmentNotFoundError,
} from '../../attachment/budget-attachment.errors';
import { BudgetAttachmentRepo } from '../../attachment/budget-attachment.repo';
import {
  BudgetCurrencyError,
  BudgetCycleLockedError,
  BudgetCycleNotOpenError,
  BudgetProposalNotFoundError,
  BudgetProposalStateError,
  BudgetYearEndedError,
} from '../../budget/budget.errors';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { canResubmit, yearIsOpen } from '../../budget/budget.policy';
import { ProposalRepo } from '../../budget/proposal.repo';
import { proposalWorkRefusal } from '../../cycle/cycle.policy';
import { CycleRepo } from '../../cycle/cycle.repo';
import { checkProposalForm, readProposalFormBytes } from './proposal-form.policy';
import type { ProposalFormCheck } from './proposal-form.types';

const BM10_MAX_BYTES = 1_048_576;
const UNREADABLE_FORM = { kind: 'UNREADABLE', problem: 'FILE_UNREADABLE', column: null } as const;

export interface UploadedForm {
  id: string;
  finalObjectKey: string;
  sizeBytes: number;
}

type FormPrecheck = { formAttachmentId: string } & (
  { year: number; costCenterId?: string; proposalId?: never } | { proposalId: string }
);

@Injectable()
export class ProposalFormService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly proposals: ProposalRepo,
    private readonly attachments: BudgetAttachmentRepo,
    private readonly facts: BudgetFactsService,
    private readonly cycles: CycleRepo,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  precheck(actor: AuthenticatedPrincipal, input: FormPrecheck): Promise<UploadedForm> {
    return this.runner.run(async (tx) => {
      const today = await this.facts.today(new Date(), tx);
      if (input.proposalId !== undefined) {
        await this.precheckResubmission(tx, actor, input.proposalId, today);
      } else {
        await this.requireCostCenter(tx, actor, today, input.year, input.costCenterId);
        await this.requireOpenCycle(tx, input.year, today);
      }
      await this.requireVnd(tx);
      const form = await this.uploadedFormOf(actor.employeeId, input.formAttachmentId, 'PROPOSAL', tx);
      if (!form) throw new BudgetAttachmentNotAttachableError([input.formAttachmentId]);
      return form;
    });
  }

  async preview(
    actor: AuthenticatedPrincipal,
    input: { attachmentId: string; amount?: { amount: string } },
  ): Promise<ProposalFormCheck> {
    const { form, requestedMinor } = await this.runner.run(async (tx) => {
      await this.facts.requireHeadOfAnyUnit(actor.employeeId, await this.facts.today(new Date(), tx), tx);
      await this.requireVnd(tx);
      const form = await this.uploadedFormOf(actor.employeeId, input.attachmentId, 'PROPOSAL', tx);
      if (!form) throw new BudgetAttachmentNotFoundError();
      const requestedMinor = input.amount ? await this.facts.money(input.amount, 'VND', 'amount', tx) : null;
      return { form, requestedMinor };
    });

    return this.read(form, requestedMinor);
  }

  /** The bytes are read after the precheck transaction ends. */
  async read(form: UploadedForm, requestedMinor: bigint | null = null): Promise<ProposalFormCheck> {
    if (form.sizeBytes <= 0 || form.sizeBytes > BM10_MAX_BYTES) {
      return checkProposalForm(UNREADABLE_FORM, requestedMinor);
    }
    let bytes: Uint8Array;
    try {
      bytes = await this.storage.readPrefix(form.finalObjectKey, form.sizeBytes);
    } catch (error) {
      if (isObjectMissing(error)) return checkProposalForm(UNREADABLE_FORM, requestedMinor);
      throw error;
    }
    return checkProposalForm(await readProposalFormBytes(bytes), requestedMinor);
  }

  async uploadedFormOf(
    employeeId: string,
    id: string,
    target: 'PROPOSAL' | 'ADJUSTMENT_REQUEST' | 'REVIEW_EXPLANATION',
    tx?: DbTx,
  ): Promise<UploadedForm | null> {
    const record = await this.attachments.find(id, tx);
    if (
      !record ||
      record.target !== target ||
      record.status !== 'UPLOADED' ||
      record.uploadedByEmployeeId !== employeeId ||
      !record.finalObjectKey
    ) {
      return null;
    }
    return { id: record.id, finalObjectKey: record.finalObjectKey, sizeBytes: record.sizeBytes };
  }

  async attachedFormOf(
    tx: DbTx,
    id: string,
    target: 'REVIEW_EXPLANATION',
    reviewLineId: string,
  ): Promise<UploadedForm | null> {
    const record = await this.attachments.find(id, tx);
    if (
      record?.target !== target ||
      record.status !== 'ATTACHED' ||
      record.reviewLineId !== reviewLineId ||
      !record.finalObjectKey
    )
      return null;
    return { id: record.id, finalObjectKey: record.finalObjectKey, sizeBytes: record.sizeBytes };
  }

  async requireVnd(tx?: DbTx): Promise<void> {
    const reporting = await this.facts.reportingCurrency(tx);
    if (reporting !== 'VND') throw new BudgetCurrencyError(reporting, 'VND');
  }

  private async requireCostCenter(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    today: BusinessDate,
    year: number,
    costCenterId?: string,
  ): Promise<void> {
    const own = await this.facts.requireHeadedCostCenter(actor.employeeId, today, tx, { year, costCenterId });
    await this.facts.costCenterInUse(own, tx);
  }

  private async requireOpenCycle(tx: DbTx, year: number, today: BusinessDate): Promise<void> {
    if (!yearIsOpen(year, today)) throw new BudgetYearEndedError(year);
    const cycle = await this.cycles.findByYear(await this.facts.organizationId(tx), year, tx);
    const refusal = proposalWorkRefusal(cycle, today);
    if (refusal === 'LOCKED') throw new BudgetCycleLockedError(year);
    if (refusal !== null || cycle === null) throw new BudgetCycleNotOpenError(year);
  }

  private async precheckResubmission(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    id: string,
    today: BusinessDate,
  ): Promise<void> {
    const existing = await this.proposals.findById(id, tx);
    if (!existing) throw new BudgetProposalNotFoundError();
    const headed = await this.facts.headedCostCenters(actor.employeeId, today, tx);
    if (
      !headed.includes(existing.costCenterId) &&
      !(await this.facts.headsDepartmentWithNoneInUse(actor.employeeId, existing.costCenterId, today, tx))
    ) {
      throw new BudgetProposalNotFoundError();
    }
    await this.requireOpenCycle(tx, existing.year, today);
    if (!canResubmit(existing.state)) throw new BudgetProposalStateError('RESUBMIT', existing.state);
    await this.requireCostCenter(tx, actor, today, existing.year, existing.costCenterId);
  }
}
