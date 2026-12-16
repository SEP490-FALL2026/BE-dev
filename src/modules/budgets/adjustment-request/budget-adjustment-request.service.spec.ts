import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { BudgetAdjustmentLockService } from '../adjustment/budget-adjustment-lock.service';
import {
  BudgetAdjustmentBudgetInPreparationError,
  BudgetAdjustmentVersionInFlightError,
} from '../adjustment/budget-adjustment.errors';
import type { BudgetAdjustmentJudgeService } from '../adjustment/budget-adjustment-judge.service';
import type { BudgetAdjustmentNotifierService } from '../adjustment/budget-adjustment-notifier.service';
import type { BudgetAdjustmentRequestRepo } from '../adjustment/budget-adjustment-request.repo';
import { BudgetCostCenterNotFoundError } from '../budget/budget.errors';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { VersionRepo } from '../budget/version.repo';
import type { CreateAdjustmentRequestBodyDto } from './budget-adjustment-request.dto';
import { toBudgetAdjustmentRequestApiException } from './budget-adjustment-request.http-errors';
import { BudgetAdjustmentRequestService } from './budget-adjustment-request.service';

const MINE = 'cc-mine';
const OTHER = 'cc-other';
const HEAD = { employeeId: 'head-1', appUserId: 'user-1', roles: ['MANAGER'] } as unknown as AuthenticatedPrincipal;
const GIVE = {
  year: 2026,
  costCenterId: MINE,
  direction: 'GIVE',
  counterpartCostCenterId: OTHER,
  amount: { amount: '8000000' },
  reason: 'Còn dư từ gói công cụ',
} as CreateAdjustmentRequestBodyDto;
const ASK = {
  ...GIVE,
  direction: 'ASK',
  counterpartCostCenterId: undefined,
  attachmentIds: ['att-form', 'att-pdf'],
  formAttachmentId: 'att-form',
} as CreateAdjustmentRequestBodyDto;

const build = () => {
  const facts = {
    reportingCurrency: jest.fn().mockResolvedValue('VND'),
    money: jest.fn().mockResolvedValue(8_000_000n),
    today: jest.fn().mockResolvedValue('2026-12-04'),
    headedUnitsFor: jest.fn().mockResolvedValue([{ departmentId: 'dep', costCenter: { id: MINE, inUse: true } }]),
    organizationId: jest.fn().mockResolvedValue('org-1'),
    requireFinance: jest.fn(),
    costCenterInUse: jest.fn().mockResolvedValue({ id: OTHER }),
    costCenters: jest.fn().mockResolvedValue(
      new Map([
        [MINE, { id: MINE, code: 'CC-M', name: 'Kỹ thuật' }],
        [OTHER, { id: OTHER, code: 'CC-O', name: 'Thiết kế' }],
      ]),
    ),
    people: jest.fn().mockResolvedValue(new Map()),
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: String(minor), currency: 'VND' })),
  };
  const record = {
    id: 'req-1',
    organizationId: 'org-1',
    year: 2026,
    costCenterId: MINE,
    direction: 'GIVE',
    counterpartCostCenterId: OTHER,
    amountMinor: 8_000_000n,
    currency: 'VND',
    reason: GIVE.reason,
    state: 'SUBMITTED',
    requestedByEmployeeId: HEAD.employeeId,
    requestedAt: new Date('2026-12-04T00:00:00Z'),
    answeredByEmployeeId: null,
    answeredAt: null,
    declineReason: null,
    adjustmentId: null,
    formLines: null,
  };
  const locks = { lock: jest.fn().mockResolvedValue({ currency: 'VND' }) };
  const versions = { current: jest.fn().mockResolvedValue({ id: 'v-1' }) };
  const judge = { requireReceiverReady: jest.fn().mockResolvedValue(undefined) };
  const repo = {
    openOf: jest.fn().mockResolvedValue(null),
    insert: jest.fn().mockResolvedValue(record),
    lockById: jest.fn().mockResolvedValue(record),
    answer: jest.fn().mockResolvedValue({ ...record, state: 'DECLINED', declineReason: 'Chưa cần' }),
    attachmentsOfRequests: jest.fn().mockResolvedValue(new Map()),
  };
  const notifier = { requestSubmitted: jest.fn(), requestAnswered: jest.fn() };
  const audit = { record: jest.fn() };
  const runner = { run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)) };
  const askForms = {
    check: jest.fn().mockResolvedValue({
      ok: true,
      formLines: { attachmentId: 'att-form', lines: [], linesTotalMinor: '8000000' },
    }),
  };
  const attachmentBinder = { bind: jest.fn().mockResolvedValue(undefined) };
  const service = new BudgetAdjustmentRequestService(
    runner as unknown as TransactionRunner,
    facts as unknown as BudgetFactsService,
    locks as unknown as BudgetAdjustmentLockService,
    versions as unknown as VersionRepo,
    judge as unknown as BudgetAdjustmentJudgeService,
    repo as unknown as BudgetAdjustmentRequestRepo,
    notifier as unknown as BudgetAdjustmentNotifierService,
    audit as unknown as AuditApi,
  );
  Object.assign(service, { askForms, attachmentBinder });

  return { service, facts, locks, versions, judge, repo, notifier, audit, record, runner, askForms, attachmentBinder };
};

/** The wire code of what a call throws. */
const codeOf = async (call: Promise<unknown>): Promise<string> => {
  const error = await call.then(
    () => Promise.reject(new Error('expected a refusal')),
    (thrown: unknown) => thrown,
  );

  return (toBudgetAdjustmentRequestApiException(error) as { getResponse: () => { code: string } }).getResponse().code;
};

describe('a head proposes a transfer either way and Finance answers it (budget-review-v2 R2, AC-10)', () => {
  it('writes a GIVE under the lock of the cycle and the year of their Cost Center, tells Finance and records it', async () => {
    const built = build();

    const wire = await built.service.submit(HEAD, GIVE);

    expect(wire).toMatchObject({
      id: 'req-1',
      direction: 'GIVE',
      state: 'SUBMITTED',
      costCenter: { id: MINE },
      counterpartCostCenter: { id: OTHER },
      amount: { amount: '8000000' },
    });
    expect(built.locks.lock).toHaveBeenCalledWith(expect.anything(), 'org-1', 2026, [MINE], '2026-12-04');
    expect(built.facts.costCenterInUse).toHaveBeenCalledWith(OTHER, expect.anything());
    expect(built.judge.requireReceiverReady).not.toHaveBeenCalled();
    expect(built.repo.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ direction: 'GIVE', counterpartCostCenterId: OTHER }),
    );
    expect(built.notifier.requestSubmitted).toHaveBeenCalledWith(expect.anything(), built.record);
    expect(built.audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'BUDGET_ADJUSTMENT_REQUEST.SUBMITTED' }),
    );
  });

  it('O-4: an ASK needs no budget of its own, but the Cost Center must be ready to receive as the receiver of a transfer', async () => {
    const built = build();
    built.versions.current.mockResolvedValue(null);

    await built.service.submit(HEAD, ASK);

    expect(built.judge.requireReceiverReady).toHaveBeenCalledWith(expect.anything(), 2026, MINE);
    expect(built.repo.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ direction: 'ASK', counterpartCostCenterId: null }),
    );
    const inFlight = build();
    inFlight.judge.requireReceiverReady.mockRejectedValue(new BudgetAdjustmentVersionInFlightError(MINE));
    const preparing = build();
    preparing.judge.requireReceiverReady.mockRejectedValue(new BudgetAdjustmentBudgetInPreparationError(MINE));
    expect(await codeOf(inFlight.service.submit(HEAD, ASK))).toBe('BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT');
    expect(await codeOf(preparing.service.submit(HEAD, ASK))).toBe('BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION');
    expect(inFlight.repo.insert).not.toHaveBeenCalled();
    expect(preparing.repo.insert).not.toHaveBeenCalled();
  });

  it('refuses the Cost Center of a department the person does not head: BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD, nothing locked or written', async () => {
    const built = build();

    expect(await codeOf(built.service.submit(HEAD, { ...GIVE, costCenterId: OTHER }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD',
    );
    expect(built.locks.lock).not.toHaveBeenCalled();
    expect(built.repo.insert).not.toHaveBeenCalled();
  });

  it('refuses an amount of nothing, a year that ended, a GIVE with no budget or to a Cost Center that is not one, and a second request that waits', async () => {
    const nothing = build();
    nothing.facts.money.mockResolvedValue(0n);
    const ended = build();
    const noBudget = build();
    noBudget.versions.current.mockResolvedValue(null);
    const unknown = build();
    unknown.facts.costCenterInUse.mockRejectedValue(new BudgetCostCenterNotFoundError());
    const waiting = build();
    waiting.repo.openOf.mockResolvedValue(waiting.record);

    expect(await codeOf(nothing.service.submit(HEAD, GIVE))).toBe('BUDGET_ADJUSTMENT.INVALID_SHAPE');
    expect(await codeOf(ended.service.submit(HEAD, { ...GIVE, year: 2025 }))).toBe('BUDGET.YEAR_ENDED');
    expect(await codeOf(noBudget.service.submit(HEAD, GIVE))).toBe('BUDGET_ADJUSTMENT.NO_BUDGET');
    expect(await codeOf(unknown.service.submit(HEAD, GIVE))).toBe('BUDGET.COST_CENTER_NOT_FOUND');
    expect(await codeOf(waiting.service.submit(HEAD, GIVE))).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    for (const built of [nothing, ended, noBudget, unknown, waiting]) expect(built.repo.insert).not.toHaveBeenCalled();
  });

  it('declines a request that waits with the reason and tells the head; one answered already is NOT_OPEN, an unknown one NOT_FOUND', async () => {
    const built = build();
    const answered = build();
    answered.repo.lockById.mockResolvedValue({ ...answered.record, state: 'TRANSFERRED' });
    const unknown = build();
    unknown.repo.lockById.mockResolvedValue(null);

    const wire = await built.service.decline(HEAD, 'req-1', { reason: 'Chưa cần' });

    expect(wire).toMatchObject({ state: 'DECLINED', declineReason: 'Chưa cần' });
    expect(built.notifier.requestAnswered).toHaveBeenCalled();
    expect(built.audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'BUDGET_ADJUSTMENT_REQUEST.DECLINED' }),
    );
    expect(await codeOf(answered.service.decline(HEAD, 'req-1', { reason: 'x' }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
    );
    expect(await codeOf(unknown.service.decline(HEAD, 'req-1', { reason: 'x' }))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND',
    );
    expect(answered.repo.answer).not.toHaveBeenCalled();
  });

  it('SPEC §4.6: validates ASK BM-10 outside write tx, binds attachments on success, and rejects invalid BM-10 without locking', async () => {
    const ok = build();
    ok.repo.attachmentsOfRequests.mockResolvedValue(
      new Map([['req-1', [{ id: 'att-form', fileName: 'BM-10.xlsx', sizeBytes: 1024 }]]]),
    );
    const wire = await ok.service.submit(HEAD, ASK);
    expect(ok.askForms.check).toHaveBeenCalledWith(HEAD, 'att-form', 8_000_000n);
    expect(ok.attachmentBinder.bind).toHaveBeenCalledWith(expect.anything(), HEAD, 'req-1', ['att-form', 'att-pdf']);
    expect(wire.attachments).toEqual([{ id: 'att-form', fileName: 'BM-10.xlsx', extension: 'xlsx', sizeBytes: 1024 }]);

    const bad = build();
    bad.askForms.check.mockResolvedValue({
      ok: false,
      problems: [{ kind: 'TOTAL_MISMATCH', row: 8, column: null, expected: '8000000', actual: '6000000' }],
      truncated: false,
    });
    expect(await codeOf(bad.service.submit(HEAD, ASK))).toBe('BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID');
    expect(bad.runner.run).not.toHaveBeenCalled();
    expect(bad.attachmentBinder.bind).not.toHaveBeenCalled();
  });
});
