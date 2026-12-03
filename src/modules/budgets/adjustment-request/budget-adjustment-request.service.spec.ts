import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { BudgetAdjustmentLockService } from '../adjustment/budget-adjustment-lock.service';
import type { BudgetAdjustmentNotifierService } from '../adjustment/budget-adjustment-notifier.service';
import type { BudgetAdjustmentRequestRepo } from '../adjustment/budget-adjustment-request.repo';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { VersionRepo } from '../budget/version.repo';
import type { CreateAdjustmentRequestBodyDto } from './budget-adjustment-request.dto';
import { toBudgetAdjustmentRequestApiException } from './budget-adjustment-request.http-errors';
import { BudgetAdjustmentRequestService } from './budget-adjustment-request.service';

const COST_CENTER = 'cc-mine';
const HEAD = { employeeId: 'head-1', appUserId: 'user-1', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;
const BODY = {
  year: 2026,
  costCenterId: COST_CENTER,
  kind: 'SUPPLEMENT',
  amount: { amount: '18000000' },
  reason: 'Gia hạn giữa năm',
} as CreateAdjustmentRequestBodyDto;

const build = () => {
  const facts = {
    reportingCurrency: jest.fn().mockResolvedValue('VND'),
    money: jest.fn().mockResolvedValue(18_000_000n),
    today: jest.fn().mockResolvedValue('2026-12-03'),
    headedUnitsFor: jest
      .fn()
      .mockResolvedValue([{ departmentId: 'dep', costCenter: { id: COST_CENTER, inUse: true } }]),
    organizationId: jest.fn().mockResolvedValue('org-1'),
    requireFinance: jest.fn(),
    costCenters: jest
      .fn()
      .mockResolvedValue(new Map([[COST_CENTER, { id: COST_CENTER, code: 'CC', name: 'Kỹ thuật' }]])),
    people: jest.fn().mockResolvedValue(new Map()),
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: String(minor), currency: 'VND' })),
  };
  const record = {
    id: 'req-1',
    organizationId: 'org-1',
    year: 2026,
    costCenterId: COST_CENTER,
    kind: 'SUPPLEMENT',
    amountMinor: 18_000_000n,
    currency: 'VND',
    reason: BODY.reason,
    state: 'SUBMITTED',
    requestedByEmployeeId: HEAD.employeeId,
    requestedAt: new Date('2026-12-03T00:00:00Z'),
    answeredByEmployeeId: null,
    answeredAt: null,
    declineReason: null,
    adjustmentId: null,
  };
  const locks = { lock: jest.fn().mockResolvedValue({ currency: 'VND' }) };
  const versions = { current: jest.fn().mockResolvedValue({ id: 'v-1' }) };
  const repo = {
    openOf: jest.fn().mockResolvedValue(null),
    insert: jest.fn().mockResolvedValue(record),
    lockById: jest.fn().mockResolvedValue(record),
    answer: jest.fn().mockResolvedValue({ ...record, state: 'DECLINED', declineReason: 'Không còn trần' }),
  };
  const notifier = { requestSubmitted: jest.fn(), requestAnswered: jest.fn() };
  const audit = { record: jest.fn() };
  const runner = { run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)) };
  const service = new BudgetAdjustmentRequestService(
    runner as unknown as TransactionRunner,
    facts as unknown as BudgetFactsService,
    locks as unknown as BudgetAdjustmentLockService,
    versions as unknown as VersionRepo,
    repo as unknown as BudgetAdjustmentRequestRepo,
    notifier as unknown as BudgetAdjustmentNotifierService,
    audit as unknown as AuditApi,
  );

  return { service, facts, locks, versions, repo, notifier, audit, record };
};

/** The wire code of what a call throws. */
const codeOf = async (call: Promise<unknown>): Promise<string> => {
  const error = await call.then(
    () => Promise.reject(new Error('expected a refusal')),
    (thrown: unknown) => thrown,
  );

  return (toBudgetAdjustmentRequestApiException(error) as { getResponse: () => { code: string } }).getResponse().code;
};

describe('a head asks for an adjustment of the budget of their Cost Center (budget-lite H3, AC-11)', () => {
  it('writes the request, tells Finance and records it', async () => {
    const built = build();

    const wire = await built.service.submit(HEAD, BODY);

    expect(wire).toMatchObject({ id: 'req-1', state: 'SUBMITTED', amount: { amount: '18000000' } });
    expect(built.notifier.requestSubmitted).toHaveBeenCalledWith(expect.anything(), built.record);
    expect(built.audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'BUDGET_ADJUSTMENT_REQUEST.SUBMITTED' }),
    );
  });

  it('refuses the Cost Center of a department the person does not head: BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD, nothing written', async () => {
    const built = build();

    expect(await codeOf(built.service.submit(HEAD, { ...BODY, costCenterId: 'cc-other' }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD',
    );
    expect(built.repo.insert).not.toHaveBeenCalled();
  });

  it('refuses an amount of nothing, a year that ended, a Cost Center with no approved budget and a second request that waits, each with its code', async () => {
    const nothing = build();
    nothing.facts.money.mockResolvedValue(0n);
    const ended = build();
    const noBudget = build();
    noBudget.versions.current.mockResolvedValue(null);
    const waiting = build();
    waiting.repo.openOf.mockResolvedValue(waiting.record);

    expect(await codeOf(nothing.service.submit(HEAD, BODY))).toBe('BUDGET_ADJUSTMENT.INVALID_SHAPE');
    expect(await codeOf(ended.service.submit(HEAD, { ...BODY, year: 2025 }))).toBe('BUDGET.YEAR_ENDED');
    expect(await codeOf(noBudget.service.submit(HEAD, BODY))).toBe('BUDGET_ADJUSTMENT.NO_BUDGET');
    expect(await codeOf(waiting.service.submit(HEAD, BODY))).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    for (const built of [nothing, ended, noBudget, waiting]) expect(built.repo.insert).not.toHaveBeenCalled();
  });

  it('declines a request that waits with the reason and tells the head; one answered already is BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN, an unknown one NOT_FOUND', async () => {
    const built = build();
    const answered = build();
    answered.repo.lockById.mockResolvedValue({ ...answered.record, state: 'ADJUSTMENT_CREATED' });
    const unknown = build();
    unknown.repo.lockById.mockResolvedValue(null);

    const wire = await built.service.decline(HEAD, 'req-1', { reason: 'Không còn trần' });

    expect(wire).toMatchObject({ state: 'DECLINED', declineReason: 'Không còn trần' });
    expect(built.notifier.requestAnswered).toHaveBeenCalled();
    expect(await codeOf(answered.service.decline(HEAD, 'req-1', { reason: 'x' }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
    );
    expect(await codeOf(unknown.service.decline(HEAD, 'req-1', { reason: 'x' }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND',
    );
    expect(answered.repo.answer).not.toHaveBeenCalled();
  });
});
