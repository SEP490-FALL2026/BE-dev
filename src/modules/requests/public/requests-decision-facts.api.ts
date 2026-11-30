import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { PolicyChecklistApi } from '../../policies/public/policy-checklist.api';
import { PolicyCrossCheckService } from '../policy-cross-check/policy-cross-check.service';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { DecisionFactsRepo, type DecisionFactsRow, type DecisionStepCursor } from '../request-view/decision-facts.repo';

function roleOf(row: DecisionFactsRow): 'NEED' | 'SPEND' | 'SPEND_ONE_STEP' {
  if (row.kind === 'NEED') return 'NEED';
  return row.request.routingMode === 'ONE_STEP' ? 'SPEND_ONE_STEP' : 'SPEND';
}

function stepCodeOf(row: { role: string }): '1.2' | '1.7' {
  return row.role === 'NEED' ? '1.2' : '1.7';
}

function requestEmployee(row: DecisionFactsRow): string | null {
  return row.request.type === 'GROUP_GRANT' ? null : (row.request.beneficiaries[0]?.employeeId ?? null);
}

function sourceRow(row: DecisionFactsRow) {
  const { request } = row;
  const isGroup = request.type === 'GROUP_GRANT';
  return {
    requestId: row.requestId,
    stepId: row.id,
    role: roleOf(row),
    subjectKind: isGroup ? ('GROUP' as const) : ('REQUEST' as const),
    organizationId: request.organizationId,
    departmentId: request.departmentId,
    ticketId: request.ticketId,
    employeeId: requestEmployee(row),
    planId: request.planId,
    equivalentPlanId: request.assessment?.equivalentPlanId ?? null,
    businessReason: request.businessReason,
    replyNote: request.replies[0]?.note ?? null,
    termMonths: request.termMonths,
    quantity: isGroup
      ? request.lines.filter((line) => line.state === (row.kind === 'NEED' ? 'AWAITING_NEED' : 'NEED_CONFIRMED')).length
      : 1,
    budgetCheck: request.budgetChecks[0] ?? null,
    reserveConfirmation: row.reserveConfirmation,
    amountMinor: request.amountMinor,
    amountCurrency: request.amountCurrency,
    budgetYear: request.budgetYear,
    costCenterId: request.costCenterId,
    openedAt: row.createdAt.toISOString(),
  };
}

type ActiveAnalysisItems = Awaited<ReturnType<PolicyChecklistApi['analysisItemsInForce']>>;

function checklistCodes(row: ReturnType<typeof sourceRow>, items: Map<string, ActiveAnalysisItems>) {
  const step = items.get(row.organizationId)?.get(stepCodeOf(row));
  return { activeCrossCheckCodes: step?.crossCheckCodes ?? [], systemQuestionCodes: step?.systemCodes ?? [] };
}

@Injectable()
export class RequestsDecisionFactsApi {
  constructor(
    private readonly facts: DecisionFactsRepo,
    private readonly catalog: CatalogApi,
    private readonly crossCheck: PolicyCrossCheckService,
    private readonly identityAccess: IdentityAccessApi,
    private readonly transactions: TransactionRunner,
    private readonly checklists: PolicyChecklistApi,
  ) {}

  async factsOf(employeeId: string, requestIds: readonly string[], tx?: DbTx) {
    if (requestIds.length === 0) return [];

    const rows = await this.facts.held(employeeId, requestIds, tx);
    if (rows.length === 0) return [];
    const byRequest = new Map<string, DecisionFactsRow>();
    for (const row of rows) if (!byRequest.has(row.requestId)) byRequest.set(row.requestId, row);

    const sources = [...new Set(requestIds)].flatMap((id) => {
      const row = byRequest.get(id);
      return row ? [sourceRow(row)] : [];
    });
    const planIds = [...new Set(sources.flatMap((row) => (row.planId === null ? [] : [row.planId])))];
    const similar = await this.catalog.similarPlanIdsOf(planIds, { includeSameApplication: true }, tx);
    const peerCandidates = sources.filter((row) => row.role !== 'SPEND' && row.employeeId !== null);
    const peerPlans = [
      ...new Set([
        ...planIds,
        ...[...similar.values()].filter((entry) => !entry.truncated).flatMap((entry) => entry.planIds),
      ]),
    ];
    const peers = await this.facts.peers(
      peerCandidates.flatMap((row) => row.employeeId ?? []),
      peerPlans,
      tx,
    );
    const planSummaries = await this.catalog.getPlanSummaries(
      [...new Set([...planIds, ...peerPlans, ...sources.flatMap((row) => row.equivalentPlanId ?? [])])],
      tx,
    );
    const plans = new Map(planSummaries.map((plan) => [plan.planId, plan]));
    const checks = await this.checksOf(sources, tx);

    return sources.map((row) => {
      const candidates = row.planId === null ? undefined : similar.get(row.planId);
      const relatedPlans = candidates && !candidates.truncated ? candidates.planIds : [];
      const open =
        row.role === 'SPEND' || row.employeeId === null
          ? []
          : peers.filter(
              (peer) =>
                peer.id !== row.requestId &&
                peer.planId !== null &&
                (peer.planId === row.planId || relatedPlans.includes(peer.planId)) &&
                (peer.type === 'GROUP_GRANT' ? peer.lines : peer.beneficiaries).some(
                  (person) => person.employeeId === row.employeeId,
                ),
            );
      return {
        ...row,
        plan: row.planId === null ? null : (plans.get(row.planId) ?? null),
        equivalentPlan: row.equivalentPlanId === null ? null : (plans.get(row.equivalentPlanId) ?? null),
        similarPlans: relatedPlans.flatMap((id) => plans.get(id) ?? []),
        sameGroupOpen: open.map((peer) => ({
          requestId: peer.id,
          plan: peer.planId === null ? null : (plans.get(peer.planId) ?? null),
        })),
        sameGroupHeld: checks.results.get(row.requestId) ?? null,
        ...checklistCodes(row, checks.items),
      };
    });
  }

  requestExists(id: string): Promise<boolean> {
    return this.facts.requestExists(id);
  }

  ticketRequestIds(id: string): Promise<string[] | null> {
    return this.facts.ticketRequestIds(id);
  }

  openStepsPage(employeeId: string, skip: number, take: number) {
    return this.facts.page(employeeId, skip, take);
  }

  async openAnalysisStep(id: string) {
    const row = await this.facts.openStep(id);
    if (!row?.assigneeEmployeeId) return null;
    const account = (await this.identityAccess.accountIdsOfEmployees([row.assigneeEmployeeId])).get(
      row.assigneeEmployeeId,
    );
    if (!account) return null;
    return {
      stepId: row.id,
      requestId: row.requestId,
      organizationId: row.request.organizationId,
      stepKind: row.kind === 'NEED' ? ('NEED' as const) : ('SPEND' as const),
      assigneeEmployeeId: row.assigneeEmployeeId,
      assigneeAppUserId: account,
      ticketId: row.request.ticketId,
      isGroup: row.request.type === 'GROUP_GRANT',
      assignedAt: row.assignedAt,
    };
  }

  async openStepsAfter(cursor: DecisionStepCursor | null, limit: number) {
    const rows = await this.facts.scan(cursor, limit);
    const accounts = await this.identityAccess.accountIdsOfEmployees([
      ...new Set(rows.flatMap((row) => row.assigneeEmployeeId ?? [])),
    ]);
    const items = rows.flatMap((row) => {
      const assigneeEmployeeId = row.assigneeEmployeeId;
      const assigneeAppUserId = assigneeEmployeeId ? accounts.get(assigneeEmployeeId) : undefined;
      if (!assigneeEmployeeId || !assigneeAppUserId) return [];
      return [
        {
          stepId: row.id,
          requestId: row.requestId,
          organizationId: row.request.organizationId,
          stepKind: row.kind === 'NEED' ? ('NEED' as const) : ('SPEND' as const),
          assigneeEmployeeId,
          assigneeAppUserId,
          ticketId: row.request.ticketId,
          isGroup: row.request.type === 'GROUP_GRANT',
        },
      ];
    });
    const tail = rows.at(-1);
    const next = tail && rows.length === limit ? { createdAt: tail.createdAt.toISOString(), stepId: tail.id } : null;
    return { items, next };
  }

  private async checksOf(sources: ReturnType<typeof sourceRow>[], tx?: DbTx) {
    const read = async (client: DbTx) => {
      const items = new Map<string, ActiveAnalysisItems>();
      const results = new Map<string, CrossCheckResult>();
      for (const organizationId of new Set(sources.map((row) => row.organizationId))) {
        const active = await this.checklists.analysisItemsInForce(client, organizationId);
        items.set(organizationId, active);
        const rows = sources.filter((row) => row.organizationId === organizationId && row.employeeId !== null);
        await this.readHeldChecks(rows, active, results, client);
      }
      return { items, results };
    };
    return tx ? read(tx) : this.transactions.run(read);
  }

  private async readHeldChecks(
    rows: ReturnType<typeof sourceRow>[],
    active: ActiveAnalysisItems,
    results: Map<string, CrossCheckResult>,
    tx: DbTx,
  ) {
    for (const stepCode of ['1.2', '1.7'] as const) {
      const codes = active.get(stepCode)?.crossCheckCodes ?? [];
      if (codes.length === 0) continue;
      const items = rows.filter((row) => stepCodeOf(row) === stepCode).map((row) => ({ requestId: row.requestId }));
      if (items.length === 0) continue;
      const checks = await this.crossCheck.check(tx, {
        stepCode,
        decision: 'APPROVE',
        mode: 'COLLECT',
        items,
        answers: codes.map((itemCode) => ({
          itemCode,
          answer: 'NOT_CHECKED',
          check: 'SYSTEM',
          crossCheck: 'SAME_GROUP_HELD',
        })),
        confirmations: [],
      });
      for (const result of checks) results.set(result.requestId, result);
    }
  }
}
