import { Injectable } from '@nestjs/common';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { PolicyCrossCheckService } from '../policy-cross-check/policy-cross-check.service';
import type { CrossCheckResult } from '../policy-cross-check/policy-cross-check.types';
import { DecisionFactsRepo, type DecisionFactsRow, type DecisionStepCursor } from '../request-view/decision-facts.repo';

function roleOf(row: DecisionFactsRow): 'NEED' | 'SPEND' | 'SPEND_ONE_STEP' {
  if (row.kind === 'NEED') return 'NEED';
  return row.request.routingMode === 'ONE_STEP' ? 'SPEND_ONE_STEP' : 'SPEND';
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

@Injectable()
export class RequestsDecisionFactsApi {
  constructor(
    private readonly facts: DecisionFactsRepo,
    private readonly catalog: CatalogApi,
    private readonly crossCheck: PolicyCrossCheckService,
    private readonly identityAccess: IdentityAccessApi,
    private readonly transactions: TransactionRunner,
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
        sameGroupHeld: checks.get(row.requestId) ?? null,
      };
    });
  }

  openStepsPage(employeeId: string, skip: number, take: number) {
    return this.facts.page(employeeId, skip, take);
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
      const checks = new Map<string, CrossCheckResult>();
      for (const stepCode of ['1.2', '1.7'] as const) {
        const items = sources
          .filter((row) => row.employeeId !== null && (row.role === 'NEED') === (stepCode === '1.2'))
          .map((row) => ({ requestId: row.requestId }));
        if (items.length === 0) continue;
        const results = await this.crossCheck.check(client, {
          stepCode,
          decision: 'APPROVE',
          mode: 'COLLECT',
          items,
          answers: [
            { itemCode: `${stepCode}-08`, answer: 'NOT_CHECKED', check: 'SYSTEM', crossCheck: 'SAME_GROUP_HELD' },
          ],
          confirmations: [],
        });
        for (const result of results) checks.set(result.requestId, result);
      }
      return checks;
    };
    return tx ? read(tx) : this.transactions.run(read);
  }
}
