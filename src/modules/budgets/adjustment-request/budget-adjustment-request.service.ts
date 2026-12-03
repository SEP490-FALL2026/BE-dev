import { Injectable } from '@nestjs/common';
import { pageOf, type Page } from '../../../core/application/pagination';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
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
import type { AdjustmentRequestState } from '../adjustment/budget-adjustment.types';
import { BudgetCostCenterNotFoundError, BudgetYearEndedError } from '../budget/budget.errors';
import { yearHasEnded } from '../budget/budget.policy';
import { budgetAuditEvent, BudgetFactsService } from '../budget/budget-facts.service';
import { VersionRepo } from '../budget/version.repo';
import type {
  AdjustmentRequestWire,
  CreateAdjustmentRequestBodyDto,
  DeclineAdjustmentRequestBodyDto,
} from './budget-adjustment-request.dto';
import {
  BudgetAdjustmentRequestNotHeadError,
  BudgetAdjustmentRequestOpenExistsError,
} from './budget-adjustment-request.errors';

/**
 * A head asks Finance to adjust the budget of their Cost Center (budget-lite H3): a supplement or a return of a year whose cycle is locked and whose budget is approved. The request
 * changes no figure; Finance makes an adjustment from it (`BudgetAdjustmentCreateService`) or declines it here, and the head is told.
 */
@Injectable()
export class BudgetAdjustmentRequestService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly facts: BudgetFactsService,
    private readonly locks: BudgetAdjustmentLockService,
    private readonly versions: VersionRepo,
    private readonly repo: BudgetAdjustmentRequestRepo,
    private readonly notifier: BudgetAdjustmentNotifierService,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Throws BudgetAdjustmentShapeError (an amount of nothing), BudgetYearEndedError, BudgetAdjustmentRequestNotHeadError, BudgetCycleNotOpenError,
   * BudgetAdjustmentCycleNotLockedError, BudgetAdjustmentNoBudgetError, BudgetAdjustmentRequestOpenExistsError and the money errors.
   */
  async submit(actor: AuthenticatedPrincipal, body: CreateAdjustmentRequestBodyDto): Promise<AdjustmentRequestWire> {
    const amountMinor = await this.facts.money(body.amount, await this.facts.reportingCurrency(), 'amount');
    if (amountMinor <= 0n) throw new BudgetAdjustmentShapeError('AMOUNT_NOT_POSITIVE');
    const made = await this.runner.run(async (tx) => {
      const today = await this.facts.today(new Date(), tx);
      if (yearHasEnded(body.year, today)) throw new BudgetYearEndedError(body.year);
      const units = await this.facts.headedUnitsFor(actor.employeeId, today, body.year, tx);
      if (!units.some((unit) => unit.costCenter?.id === body.costCenterId)) {
        throw new BudgetAdjustmentRequestNotHeadError(body.costCenterId);
      }
      const organizationId = await this.facts.organizationId(tx);
      // The cycle and the year, in the order of the module: two requests of one Cost Center and year take turns here.
      const cycle = await this.locks.lock(tx, organizationId, body.year, [body.costCenterId], today);
      if (!(await this.versions.current(body.costCenterId, body.year, tx))) {
        throw new BudgetAdjustmentNoBudgetError(body.costCenterId);
      }
      const waiting = await this.repo.openOf(tx, body.costCenterId, body.year);
      if (waiting) throw new BudgetAdjustmentRequestOpenExistsError(waiting.id);
      const record = await this.repo.insert(tx, {
        organizationId,
        year: body.year,
        costCenterId: body.costCenterId,
        kind: body.kind,
        amountMinor,
        currency: cycle.currency,
        reason: body.reason,
        requestedByEmployeeId: actor.employeeId,
        requestedAt: new Date(),
      });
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
    });

    return (await this.wires([made]))[0];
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
  async list(
    actor: AuthenticatedPrincipal,
    query: { year?: number; state?: AdjustmentRequestState; costCenterId?: string; page: number; pageSize: number },
  ): Promise<Page<AdjustmentRequestWire>> {
    let costCenterIds = await this.scopeOf(actor, query.year);
    if (query.costCenterId !== undefined) {
      costCenterIds = costCenterIds === null || costCenterIds.includes(query.costCenterId) ? [query.costCenterId] : [];
    }
    if (costCenterIds !== null && costCenterIds.length === 0) return pageOf([], 0, query.page, query.pageSize);
    const { items, total } = await this.repo.page({
      organizationId: await this.facts.organizationId(),
      year: query.year,
      state: query.state,
      costCenterIds: costCenterIds ?? undefined,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });

    return pageOf(await this.wires(items), total, query.page, query.pageSize);
  }

  /** Null: reads every request (Finance). Else the Cost Centers of the departments the person heads. */
  private async scopeOf(actor: AuthenticatedPrincipal, year: number | undefined): Promise<string[] | null> {
    if (actor.roles.includes('FINANCE')) return null;
    const units = await this.facts.headedUnitsFor(actor.employeeId, await this.facts.today(new Date()), year);

    return units.flatMap((unit) => (unit.costCenter ? [unit.costCenter.id] : []));
  }

  private async wires(records: readonly AdjustmentRequestRecord[]): Promise<AdjustmentRequestWire[]> {
    const [costCenters, people] = await Promise.all([
      this.facts.costCenters(records.map((one) => one.costCenterId)),
      this.facts.people(records.flatMap((one) => [one.requestedByEmployeeId, one.answeredByEmployeeId])),
    ]);

    return Promise.all(
      records.map(async (one) => {
        const money = await this.facts.formatter(one.currency);
        const costCenter = costCenters.get(one.costCenterId);
        if (!costCenter) throw new BudgetCostCenterNotFoundError();

        return {
          id: one.id,
          year: one.year,
          costCenter,
          kind: one.kind,
          amount: money(one.amountMinor),
          reason: one.reason,
          state: one.state,
          requestedBy: people.get(one.requestedByEmployeeId) ?? null,
          requestedAt: one.requestedAt.toISOString(),
          answeredBy: one.answeredByEmployeeId ? (people.get(one.answeredByEmployeeId) ?? null) : null,
          answeredAt: one.answeredAt?.toISOString() ?? null,
          declineReason: one.declineReason,
          adjustmentId: one.adjustmentId,
        };
      }),
    );
  }
}

/** What the audit trail keeps of a request. */
function auditOf(record: AdjustmentRequestRecord): Record<string, string | number | null> {
  return {
    year: record.year,
    costCenterId: record.costCenterId,
    kind: record.kind,
    state: record.state,
    amountMinor: record.amountMinor.toString(),
    currency: record.currency,
  };
}
