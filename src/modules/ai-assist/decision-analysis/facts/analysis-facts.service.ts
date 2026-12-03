import { Injectable } from '@nestjs/common';
import { isOverReserveDrawCap, reserveDrawOf } from '../../../../core/reserve-draw';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { BudgetsReadApi } from '../../../budgets/public/budgets-read.api';
import { LicensingApi } from '../../../licensing/public/licensing.api';
import { OptimizationDecisionFactsApi } from '../../../optimization/public/optimization-decision-facts.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { RequestsDecisionFactsApi } from '../../../requests/public/requests-decision-facts.api';
import type { AnalysisFact, AnalysisFactCode, AnalysisFacts } from '../analysis-facts.types';
import { filterByRole } from './analysis-visibility.policy';

type RequestSource = Awaited<ReturnType<RequestsDecisionFactsApi['factsOf']>>[number];
type Balance = Awaited<ReturnType<BudgetsReadApi['balancesOfYear']>> extends Map<string, infer Entry> ? Entry : never;
type Unused = Awaited<ReturnType<OptimizationDecisionFactsApi['unusedSeatsAwaitingDecision']>>[number];

function estimate(row: RequestSource, balance: Balance | undefined): string | undefined {
  if (!balance || row.amountMinor === null || row.amountCurrency !== balance.currency) return undefined;
  const remainingBase = balance.baseMinor - balance.spentMinor - balance.heldMinor - balance.runningUncommittedMinor;
  if (row.amountMinor <= remainingBase) return 'WITHIN_BASE';
  if (row.amountMinor > remainingBase + balance.reserveMinor) return 'BLOCKED';
  // An estimate before the first check: the earlier items of a ticket are not summed here (the real check does).
  return isOverReserveDrawCap(reserveDrawOf(row.amountMinor, row.amountMinor - remainingBase), balance.reserveMinor)
    ? 'BLOCKED'
    : 'USES_RESERVE';
}

function budgetKey(year: number, costCenterId: string): string {
  return `${year}:${costCenterId}`;
}

function fact(code: AnalysisFactCode, source: string, label: string, observedAt: string): AnalysisFact {
  return { code, source, label, observedAt };
}

type FactSources = {
  fetchedAt: string;
  equivalents: ReadonlyMap<string, readonly string[]>;
  stock: number | undefined;
  balance: Balance | undefined;
  unused: readonly Unused[];
};

function buildFacts(row: RequestSource, sources: FactSources): AnalysisFact[] {
  const facts = filterByRole(
    [...requestFacts(row, sources.fetchedAt), ...budgetFacts(row, sources), ...inventoryFacts(row, sources)],
    row.role,
  );
  const seen = new Set<string>();
  return facts.filter((entry) => {
    // Open requests carry the peer identity used to build pair tasks.
    const key = JSON.stringify([
      entry.code,
      entry.label,
      entry.requestId,
      entry.code === 'EXISTING_UNUSED' || entry.code === 'SAME_GROUP_HELD' ? entry.planId : null,
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function heldFacts(row: RequestSource, fetchedAt: string): AnalysisFact[] {
  const held = row.sameGroupHeld;
  if (held?.systemResult !== 'FAIL') return [];
  if (held.heldPlans?.length) {
    return held.heldPlans.map((plan) => ({
      ...fact('SAME_GROUP_HELD', 'requests.policy-cross-check', plan.planName, fetchedAt),
      planId: plan.planId,
      groupName: held.groupName,
      toolName: row.similarPlans.find((candidate) => candidate.planId === plan.planId)?.applicationName,
    }));
  }
  if (!held.heldPlanName) return [];
  return [
    {
      ...fact('SAME_GROUP_HELD', 'requests.policy-cross-check', held.heldPlanName, fetchedAt),
      groupName: held.groupName,
    },
  ];
}

function requestFacts(row: RequestSource, fetchedAt: string): AnalysisFact[] {
  const facts: AnalysisFact[] = [
    {
      ...fact(
        'TERM',
        'requests',
        row.termMonths === null ? 'Dùng lâu dài' : `Xin ${row.termMonths} tháng`,
        row.openedAt,
      ),
      value: row.termMonths,
    },
  ];
  const held = row.sameGroupHeld;
  facts.push(...heldFacts(row, fetchedAt));
  if (held?.factCode === 'DATA_MISSING') {
    facts.push(fact('DATA_MISSING', 'requests.policy-cross-check', 'Thiếu dữ liệu đối chiếu gói đang giữ', fetchedAt));
  }
  for (const peer of row.sameGroupOpen) {
    if (peer.plan)
      facts.push({
        ...fact('SAME_GROUP_OPEN', 'requests', peer.plan.planName, fetchedAt),
        requestId: peer.requestId,
        planId: peer.plan.planId,
      });
  }
  if (row.equivalentPlan)
    facts.push({
      ...fact('EQUIVALENT_ASSESSED', 'requests.assessment', row.equivalentPlan.planName, row.openedAt),
      planId: row.equivalentPlan.planId,
      toolName: row.equivalentPlan.applicationName,
    });
  return facts;
}

function budgetFacts(row: RequestSource, { balance, fetchedAt }: FactSources): AnalysisFact[] {
  const facts: AnalysisFact[] = [];
  const outcome = row.role === 'NEED' ? estimate(row, balance) : row.budgetCheck?.outcome;
  if (outcome)
    facts.push({
      ...fact(
        'BUDGET_AFTER',
        row.role === 'NEED' ? 'budgets' : 'requests.budget-check',
        outcome,
        row.role === 'NEED' ? fetchedAt : (row.budgetCheck?.ranAt.toISOString() ?? row.openedAt),
      ),
      value: outcome,
      estimated: row.role === 'NEED',
    });
  if (row.reserveConfirmation)
    facts.push(
      fact(
        'RESERVE_USED',
        'requests.reserve-confirmation',
        row.reserveConfirmation.reason,
        row.reserveConfirmation.confirmedAt.toISOString(),
      ),
    );
  const years = row.budgetCheck?.yearResults ?? [];
  if (years.length > 1)
    facts.push(fact('TERM_CROSS_YEAR', 'requests.budget-check', 'Kỳ sử dụng vắt sang năm sau', row.openedAt));
  return facts;
}

function inventoryFacts(row: RequestSource, { equivalents, stock, unused, fetchedAt }: FactSources): AnalysisFact[] {
  const facts: AnalysisFact[] = [];
  for (const candidate of row.similarPlans) {
    const holders = equivalents.get(candidate.planId);
    if (holders?.some((holder) => holder !== row.employeeId))
      facts.push({
        ...fact('DEPT_HAS_EQUIVALENT', 'licensing', candidate.applicationName, fetchedAt),
        planId: candidate.planId,
      });
  }
  if (row.planId !== null && stock !== undefined)
    facts.push({
      ...fact('STOCK_FREE', 'licensing', `Còn trống ${stock}`, fetchedAt),
      value: stock,
      planId: row.planId,
    });
  for (const candidate of row.similarPlans) {
    for (const seat of unused) {
      if (seat.employeeId === row.employeeId && seat.planId === candidate.planId)
        facts.push({
          ...fact('EXISTING_UNUSED', 'optimization', candidate.planName, seat.updatedAt.toISOString()),
          planId: seat.planId,
          assignmentId: seat.assignmentId,
        });
    }
  }
  return facts;
}

@Injectable()
export class AnalysisFactsService {
  constructor(
    private readonly requests: RequestsDecisionFactsApi,
    private readonly licensing: LicensingApi,
    private readonly budgets: BudgetsReadApi,
    private readonly optimization: OptimizationDecisionFactsApi,
    private readonly organization: OrganizationReadApi,
  ) {}

  async collect(actor: AuthenticatedPrincipal, requestIds: readonly string[]): Promise<AnalysisFacts[]> {
    const rows = await this.requests.factsOf(actor.employeeId, requestIds);
    if (rows.length === 0) return [];

    const now = new Date();
    const today = await this.organization.businessToday(now);
    const need = rows.filter((row) => row.role === 'NEED');
    const [equivalents, stock, balances, unused] = await Promise.all([
      this.licensing.departmentEquivalentsOf(this.equivalentPairs(need), today),
      this.licensing.freeSeatsOfPlans([...new Set(rows.flatMap((row) => row.planId ?? []))], today),
      this.balancesOf(need),
      this.unusedOf(need),
    ]);
    return rows.map((row) =>
      this.toFacts(row, {
        fetchedAt: now.toISOString(),
        equivalents: equivalents.get(row.departmentId) ?? new Map(),
        stock: row.planId === null ? undefined : stock.get(row.planId)?.free,
        balance:
          row.costCenterId !== null && row.budgetYear !== null
            ? balances.get(budgetKey(row.budgetYear, row.costCenterId))
            : undefined,
        unused,
      }),
    );
  }

  private toFacts(row: RequestSource, inputs: Parameters<typeof buildFacts>[1]): AnalysisFacts {
    const systemChecks = row.systemQuestionCodes.map((questionCode) => ({
      questionCode,
      systemResult: 'SYSTEM_CHECKED' as const,
      factCode: null,
    }));
    const check = row.sameGroupHeld;
    return {
      requestId: row.requestId,
      organizationId: row.organizationId,
      stepId: row.stepId,
      ticketId: row.ticketId,
      subjectKind: row.subjectKind,
      role: row.role,
      employeeId: row.employeeId,
      planId: row.planId,
      softwareName: row.plan?.applicationName ?? null,
      planName: row.plan?.planName ?? null,
      businessReason: row.businessReason,
      replyNote: row.replyNote,
      quantity: row.quantity,
      facts: buildFacts(row, inputs),
      policyChecks:
        check && check.systemResult !== 'NOT_CHECKED'
          ? [
              ...systemChecks,
              { questionCode: check.questionCode, systemResult: check.systemResult, factCode: check.factCode },
            ]
          : systemChecks,
    };
  }

  private equivalentPairs(rows: readonly RequestSource[]) {
    const plansOf = new Map<string, Set<string>>();
    for (const row of rows) {
      const ids = plansOf.get(row.departmentId) ?? new Set<string>();
      for (const plan of row.similarPlans) ids.add(plan.planId);
      plansOf.set(row.departmentId, ids);
    }
    return [...plansOf].flatMap(([departmentId, ids]) => (ids.size ? [{ departmentId, planIds: [...ids] }] : []));
  }

  private async balancesOf(rows: readonly RequestSource[]) {
    const byYear = new Map<number, Set<string>>();
    for (const row of rows) {
      if (row.costCenterId === null || row.budgetYear === null) continue;
      const ids = byYear.get(row.budgetYear) ?? new Set<string>();
      ids.add(row.costCenterId);
      byYear.set(row.budgetYear, ids);
    }
    const groups = await Promise.all(
      [...byYear].map(async ([year, ids]) => {
        const balances = await this.budgets.balancesOfYear([...ids], year);
        return [...balances].map(([id, balance]) => [budgetKey(year, id), balance] as const);
      }),
    );
    return new Map(groups.flat());
  }

  private async unusedOf(rows: readonly RequestSource[]): Promise<Unused[]> {
    const byOrganization = new Map<string, Set<string>>();
    for (const row of rows) {
      if (row.employeeId === null) continue;
      const ids = byOrganization.get(row.organizationId) ?? new Set<string>();
      ids.add(row.employeeId);
      byOrganization.set(row.organizationId, ids);
    }
    const groups = await Promise.all(
      [...byOrganization].map(([organizationId, ids]) =>
        this.optimization.unusedSeatsAwaitingDecision(organizationId, [...ids]),
      ),
    );
    return groups.flat();
  }
}
