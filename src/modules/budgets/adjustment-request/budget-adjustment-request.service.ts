import { Inject, Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetAdjustmentJudgeService } from '../adjustment/budget-adjustment-judge.service';
import { BudgetAdjustmentLockService } from '../adjustment/budget-adjustment-lock.service';
import { BudgetAdjustmentNotifierService } from '../adjustment/budget-adjustment-notifier.service';
import {
  BudgetAdjustmentNoBudgetError,
  BudgetAdjustmentRequestNotFoundError,
  BudgetAdjustmentRequestNotOpenError,
  BudgetAdjustmentShapeError,
} from '../adjustment/budget-adjustment.errors';
import {
  BudgetAdjustmentRequestRepo,
  type AdjustmentRequestRecord,
} from '../adjustment/budget-adjustment-request.repo';
import type { AdjustmentRequestDirection, AdjustmentRequestState } from '../adjustment/budget-adjustment.types';
import { AdjustmentRequestAttachmentBinder } from '../attachment/adjustment-request-attachment-binder.service';
import { extensionOf } from '../attachment/budget-attachment.policy';
import type { ProposalFormLines } from '../budget/budget.dto';
import { BudgetCostCenterNotFoundError, BudgetYearEndedError } from '../budget/budget.errors';
import { yearHasEnded } from '../budget/budget.policy';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { VersionRepo } from '../budget/version.repo';
import { AskFormService } from '../proposal/ask-form.service';
import type {
  AdjustmentRequestWire,
  CreateAdjustmentRequestBodyDto,
  DeclineAdjustmentRequestBodyDto,
} from './budget-adjustment-request.dto';
import {
  BudgetAdjustmentRequestFormInvalidError,
  BudgetAdjustmentRequestNotHeadError,
  BudgetAdjustmentRequestOpenExistsError,
} from './budget-adjustment-request.errors';

interface RequestQuery {
  year?: number;
  state?: AdjustmentRequestState;
  direction?: AdjustmentRequestDirection;
  costCenterId?: string;
  page: number;
  pageSize: number;
}

/**
 * A head proposes a transfer of the budget of their Cost Center to Finance, in either direction (budget-review-v2 R2): GIVE moves what is left to another Cost Center, ASK asks
 * to receive. The year has not ended and its cycle is locked. The request changes no figure; Finance makes a transfer from it (`BudgetAdjustmentCreateService`) or declines it
 * here, and the head is told.
 */
@Injectable()
export class BudgetAdjustmentRequestService {
  @Inject(AskFormService)
  private readonly askForms!: AskFormService;

  @Inject(AdjustmentRequestAttachmentBinder)
  private readonly attachmentBinder!: AdjustmentRequestAttachmentBinder;

  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly locks: BudgetAdjustmentLockService,
    private readonly versions: VersionRepo,
    private readonly judge: BudgetAdjustmentJudgeService,
    private readonly repo: BudgetAdjustmentRequestRepo,
    private readonly notifier: BudgetAdjustmentNotifierService,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Throws BudgetAdjustmentShapeError (an amount of nothing), BudgetYearEndedError, BudgetAdjustmentRequestNotHeadError, BudgetCycleNotOpenError,
   * BudgetAdjustmentCycleNotLockedError, BudgetAdjustmentNoBudgetError (GIVE), BudgetAdjustmentVersionInFlightError,
   * BudgetAdjustmentBudgetInPreparationError and FinanceSetupIncompleteError (ASK, or the counterpart), BudgetCostCenterNotFoundError,
   * BudgetAdjustmentRequestOpenExistsError and the money errors.
   */
  async submit(actor: AuthenticatedPrincipal, body: CreateAdjustmentRequestBodyDto): Promise<AdjustmentRequestWire> {
    const amountMinor = await this.facts.money(body.amount, await this.facts.reportingCurrency(), 'amount');
    if (amountMinor <= 0n) throw new BudgetAdjustmentShapeError('AMOUNT_NOT_POSITIVE');
    const formLines =
      body.direction === 'ASK' ? await this.checkedAskForm(actor, body.formAttachmentId as string, amountMinor) : null;
    const made = await this.runner.run((tx) => this.write(tx, actor, body, amountMinor, formLines));

    return (await this.wires([made]))[0];
  }

  private async checkedAskForm(
    actor: AuthenticatedPrincipal,
    formAttachmentId: string,
    amountMinor: bigint,
  ): Promise<ProposalFormLines> {
    const checked = await this.askForms.check(actor, formAttachmentId, amountMinor);
    if (!checked.ok) {
      throw new BudgetAdjustmentRequestFormInvalidError({
        problems: checked.problems,
        truncated: checked.truncated,
      });
    }

    return checked.formLines;
  }

  /** Throws BudgetNotFinanceError, BudgetAdjustmentRequestNotFoundError and BudgetAdjustmentRequestNotOpenError. */
  async decline(
    actor: AuthenticatedPrincipal,
    id: string,
    body: DeclineAdjustmentRequestBodyDto,
  ): Promise<AdjustmentRequestWire> {
    this.facts.requireFinance(actor);
    const declined = await this.runner.run(async (tx) => {
      const request = await this.repo.lockById(tx, id);
      if (!request) throw new BudgetAdjustmentRequestNotFoundError();
      if (request.state !== 'SUBMITTED') throw new BudgetAdjustmentRequestNotOpenError(request.state);
      const answered = await this.repo.answer(
        tx,
        id,
        { state: 'DECLINED', declineReason: body.reason },
        { employeeId: actor.employeeId, at: new Date() },
      );
      await this.notifier.requestAnswered(tx, answered);
      await this.audit.record(
        tx,
        budgetAuditEvent(
          actor,
          answered.organizationId,
          'BUDGET_ADJUSTMENT_REQUEST.DECLINED',
          'BUDGET_ADJUSTMENT_REQUEST',
          answered.id,
          { ...auditOf(answered), declineReason: body.reason },
        ),
      );

      return answered;
    });

    return (await this.wires([declined]))[0];
  }

  /** Finance reads every request, a head those of the Cost Centers of the departments they head. */
  async list(actor: AuthenticatedPrincipal, query: RequestQuery): Promise<Page<AdjustmentRequestWire>> {
    let costCenterIds = await this.scopeOf(actor, query.year);
    if (query.costCenterId !== undefined) {
      costCenterIds = costCenterIds === null || costCenterIds.includes(query.costCenterId) ? [query.costCenterId] : [];
    }
    if (costCenterIds !== null && costCenterIds.length === 0) return pageOf([], 0, query.page, query.pageSize);
    const { items, total } = await this.repo.page({
      organizationId: await this.facts.organizationId(),
      year: query.year,
      state: query.state,
      direction: query.direction,
      costCenterIds: costCenterIds ?? undefined,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });

    return pageOf(await this.wires(items), total, query.page, query.pageSize);
  }

  /** The request, in the order of the module: the cycle, the year of the Cost Center, then the requests of the Cost Center. */
  private async write(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    body: CreateAdjustmentRequestBodyDto,
    amountMinor: bigint,
    formLines: ProposalFormLines | null,
  ): Promise<AdjustmentRequestRecord> {
    const today = await this.facts.today(new Date(), tx);
    if (yearHasEnded(body.year, today)) throw new BudgetYearEndedError(body.year);
    await this.requireHead(tx, actor, body, today);
    const organizationId = await this.facts.organizationId(tx);
    // Two requests of one Cost Center and year take turns on the cycle.
    const cycle = await this.locks.lock(tx, organizationId, body.year, [body.costCenterId], today);
    await this.requireDirection(tx, body);
    const waiting = await this.repo.openOf(tx, body.costCenterId, body.year);
    if (waiting) throw new BudgetAdjustmentRequestOpenExistsError(waiting.id);
    const record = await this.repo.insert(tx, {
      organizationId,
      year: body.year,
      costCenterId: body.costCenterId,
      direction: body.direction,
      counterpartCostCenterId: body.counterpartCostCenterId ?? null,
      amountMinor,
      currency: cycle.currency,
      reason: body.reason,
      requestedByEmployeeId: actor.employeeId,
      requestedAt: new Date(),
      formLines,
    });
    if (body.direction === 'ASK' && body.attachmentIds) {
      await this.attachmentBinder.bind(tx, actor, record.id, body.attachmentIds);
    }
    await this.notifier.requestSubmitted(tx, record);
    await this.audit.record(
      tx,
      budgetAuditEvent(
        actor,
        organizationId,
        'BUDGET_ADJUSTMENT_REQUEST.SUBMITTED',
        'BUDGET_ADJUSTMENT_REQUEST',
        record.id,
        auditOf(record),
      ),
    );

    return record;
  }

  private async requireHead(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    body: CreateAdjustmentRequestBodyDto,
    today: BusinessDate,
  ): Promise<void> {
    const units = await this.facts.headedUnitsFor(actor.employeeId, today, body.year, tx);
    if (!units.some((unit) => unit.costCenter?.id === body.costCenterId)) {
      throw new BudgetAdjustmentRequestNotHeadError(body.costCenterId);
    }
  }

  /**
   * What the direction asks of the budgets, under the lock of the year. GIVE needs a current budget to give from, and a Cost Center in use to give to. ASK needs no budget (a
   * Cost Center that has none yet is one of those that ask), but it must be ready to receive, as the receiver of a transfer is.
   */
  private async requireDirection(tx: DbTx, body: CreateAdjustmentRequestBodyDto): Promise<void> {
    if (body.direction === 'ASK') return this.judge.requireReceiverReady(tx, body.year, body.costCenterId);
    if (!(await this.versions.current(body.costCenterId, body.year, tx))) {
      throw new BudgetAdjustmentNoBudgetError(body.costCenterId);
    }
    await this.facts.costCenterInUse(body.counterpartCostCenterId as string, tx);
  }

  /** Null: reads every request (Finance). Else the Cost Centers of the departments the person heads. */
  private async scopeOf(actor: AuthenticatedPrincipal, year: number | undefined): Promise<string[] | null> {
    if (actor.roles.includes('FINANCE')) return null;
    const units = await this.facts.headedUnitsFor(actor.employeeId, await this.facts.today(new Date()), year);

    return units.flatMap((unit) => (unit.costCenter ? [unit.costCenter.id] : []));
  }

  private async wires(records: readonly AdjustmentRequestRecord[]): Promise<AdjustmentRequestWire[]> {
    const [costCenters, people, attachmentsByRequest] = await Promise.all([
      this.facts.costCenters(
        records.flatMap((one) => [one.costCenterId, one.counterpartCostCenterId]).filter((id) => id !== null),
      ),
      this.facts.people(records.flatMap((one) => [one.requestedByEmployeeId, one.answeredByEmployeeId])),
      this.repo.attachmentsOfRequests(records.map((one) => one.id)),
    ]);
    const centerOf = (id: string) => {
      const found = costCenters.get(id);
      if (!found) throw new BudgetCostCenterNotFoundError();

      return found;
    };
    const wires: AdjustmentRequestWire[] = [];
    for (const one of records) {
      const money = await this.facts.formatter(one.currency);
      wires.push({
        id: one.id,
        year: one.year,
        costCenter: centerOf(one.costCenterId),
        direction: one.direction,
        counterpartCostCenter: one.counterpartCostCenterId === null ? null : centerOf(one.counterpartCostCenterId),
        amount: money(one.amountMinor),
        reason: one.reason,
        state: one.state,
        requestedBy: people.get(one.requestedByEmployeeId) ?? null,
        requestedAt: one.requestedAt.toISOString(),
        answeredBy: one.answeredByEmployeeId ? (people.get(one.answeredByEmployeeId) ?? null) : null,
        answeredAt: one.answeredAt?.toISOString() ?? null,
        declineReason: one.declineReason,
        adjustmentId: one.adjustmentId,
        attachments: (attachmentsByRequest.get(one.id) ?? []).map((file) => ({
          id: file.id,
          fileName: file.fileName,
          extension: extensionOf(file.fileName),
          sizeBytes: file.sizeBytes,
        })),
        formLines: one.formLines,
      });
    }

    return wires;
  }
}

/** What the audit trail keeps of a request. */
function auditOf(record: AdjustmentRequestRecord): Record<string, string | number | null> {
  return {
    year: record.year,
    costCenterId: record.costCenterId,
    direction: record.direction,
    counterpartCostCenterId: record.counterpartCostCenterId,
    state: record.state,
    amountMinor: record.amountMinor.toString(),
    currency: record.currency,
  };
}
