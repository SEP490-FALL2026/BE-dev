import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { BudgetFactsRepo } from '../budget/budget-facts.repo';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import { toBudgetApiException } from '../budget/budget.http-errors';
import type { BudgetNotifierService } from '../budget/budget-notifier.service';
import type { VersionRepo } from '../budget/version.repo';
import { CarriedOverContributions } from '../public/budgets.extension-points';
import { CycleReserveService } from './cycle-reserve.service';
import type { CycleRecord, CycleRepo } from './cycle.repo';
import { CycleService } from './cycle.service';

const cycle = {
  id: 'cycle',
  organizationId: 'org',
  year: 2027,
  currency: 'VND',
  openedAt: null,
  annualCeilingMinor: 2_000_000_000n,
  sharedPoolReserveMinor: 200_000_000n,
  submissionDeadline: '2026-12-01',
  decisionDeadline: '2026-12-15',
  priorities: null,
} as CycleRecord;
const actor = {} as AuthenticatedPrincipal;
const facts = {
  requireFinance: () => undefined,
  requireVersionReader: () => Promise.resolve(),
  today: () => Promise.resolve('2026-12-05'),
  organizationId: () => Promise.resolve('org'),
  formatter: () => Promise.resolve((minor: bigint) => ({ amount: minor.toString(), currency: 'VND' })),
  parserOf: () => Promise.resolve((money: { amount: string }) => BigInt(money.amount)),
} as unknown as BudgetFactsService;
const budgets = {
  sharedPoolDeltaOfYear: () => Promise.resolve(0n),
  sharedPoolDeltasOfYears: () => Promise.resolve(new Map<number, bigint>()),
} as unknown as BudgetFactsRepo;

function fixture(
  warnPercent = 50,
  capPercent = 5,
  overrides: { openedAt?: Date | null; inReviewYears?: Set<number>; approvedCenters?: Set<string> } = {},
) {
  const effects = { writes: 0, audits: 0 };
  const record: CycleRecord = { ...cycle, openedAt: overrides.openedAt ?? cycle.openedAt };
  const approvedCenters = overrides.approvedCenters ?? new Set<string>();
  const inReviewYears = overrides.inReviewYears ?? new Set<number>();
  const reserve = new CycleReserveService(
    {
      getValue: (key: string) => Promise.resolve(key.includes('WARN') ? warnPercent : capPercent),
    } as OperatingParametersApi,
    {
      getActiveDepartmentIds: () => Promise.resolve(['dept-1']),
      getDepartmentBriefs: () => Promise.resolve([{ id: 'dept-1', effectiveFrom: '2026-01-01' }]),
      getUnitCostCenterIds: () => Promise.resolve(new Map([['dept-1', 'cc-1']])),
    } as unknown as OrganizationReadApi,
    budgets,
    {
      costCentersApprovedInYear: () => Promise.resolve(approvedCenters),
      costCentersApprovedInYears: () => Promise.resolve(new Map([[2027, approvedCenters]])),
      yearsWithVersionInReview: () => Promise.resolve(inReviewYears),
    } as unknown as VersionRepo,
    new CarriedOverContributions(),
  );
  const service = new CycleService(
    {
      findByYear: () => Promise.resolve(record),
      lockByYear: () => Promise.resolve(record),
      page: () => Promise.resolve({ items: [record], total: 1 }),
      update: () => {
        effects.writes += 1;
        return Promise.resolve();
      },
    } as unknown as CycleRepo,
    facts,
    {} as OrganizationReadApi,
    {} as BudgetNotifierService,
    {
      record: () => {
        effects.audits += 1;
        return Promise.resolve();
      },
    } as unknown as AuditApi,
    { run: (work: (tx: DbTx) => Promise<unknown>) => work({} as DbTx) } as unknown as TransactionRunner,
    reserve,
    budgets,
  );
  return { service, effects };
}

describe('cycle reserve with changed operating thresholds', () => {
  it('warns only above warnPercent even if Admin lowered capPercent below warnPercent', async () => {
    const { service } = fixture();
    expect((await service.get(actor, 2027)).reserveShareWarning).toBe(false);
  });
  it('checks a newly lowered cap on an explicitly supplied unchanged reserve', async () => {
    const { service } = fixture();
    const result = await service.update(actor, 2027, { sharedPoolReserve: { amount: '200000000' } }).then(
      () => null,
      (error: unknown) => toBudgetApiException(error),
    );
    expect(result).toBeInstanceOf(ApiException);
    expect((result as ApiException).getResponse()).toMatchObject({
      code: 'BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP',
      details: { percent: 10, capPercent: 5 },
    });
  });
  it('keeps a permitted no-op free of writes and audit events', async () => {
    const { service, effects } = fixture(10, 25);
    await service.update(actor, 2027, { sharedPoolReserve: { amount: '200000000' } });
    expect(effects).toEqual({ writes: 0, audits: 0 });
  });
  it('blocks reserve update and sets reserveEditable=false when a LOCKED cycle has a version in review (SPEC §4.9)', async () => {
    const locked = { openedAt: new Date('2026-11-01T00:00:00Z'), inReviewYears: new Set([2027]) };
    const { service } = fixture(10, 25, locked);
    expect((await service.get(actor, 2027)).reserveEditable).toBe(false);
    expect((await service.list(actor, { page: 1, pageSize: 10 })).items[0].reserveEditable).toBe(false);
    const result = await service
      .update(actor, 2027, { sharedPoolReserve: { amount: '150000000' }, reason: 'Adjust' })
      .then(
        () => null,
        (error: unknown) => toBudgetApiException(error),
      );
    expect(result).toBeInstanceOf(ApiException);
    expect((result as ApiException).getResponse()).toMatchObject({
      code: 'BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW',
      details: { year: 2027 },
    });
  });
});
