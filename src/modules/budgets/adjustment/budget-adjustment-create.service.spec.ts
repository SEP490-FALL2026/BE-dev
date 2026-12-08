import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import type { ConfirmationChallengesApi } from '../../identity-access/public/confirmation-challenges.api';
import { ConfirmationRefusedError } from '../../identity-access/public/confirmation.errors';
import { toConfirmationApiException } from '../../identity-access/public/confirmation.http-errors';
import { BudgetNotFinanceError } from '../budget/budget.errors';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { CreateAdjustmentBodyDto } from './budget-adjustment.dto';
import { BudgetAdjustmentBelowForecastError } from './budget-adjustment.errors';
import { toBudgetAdjustmentApiException } from './budget-adjustment.http-errors';
import type { BudgetAdjustmentApplyService } from './budget-adjustment-apply.service';
import { BudgetAdjustmentCreateService } from './budget-adjustment-create.service';
import type { BudgetAdjustmentJudgeService } from './budget-adjustment-judge.service';
import type { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';
import type { BudgetAdjustmentQueryService } from './budget-adjustment-query.service';
import type { BudgetAdjustmentRequestLinkService } from './budget-adjustment-request-link.service';
import type { BudgetAdjustmentRepo } from './budget-adjustment.repo';
import { BudgetTransferConfirmationService } from './budget-transfer-confirmation.service';
import { transferSubjectKey } from './budget-transfer.policy';

const FINANCE = { employeeId: 'fin-1', appUserId: 'user-1', roles: ['FINANCE'] } as unknown as AuthenticatedPrincipal;
const RETIRED = ['SUPPLEMENT', 'RETURN', 'CEILING_REDUCTION'] as const;
const OTP = { challengeId: 'ch-1', code: '123456', statementVersion: 'BT-EXEC-1', statementAccepted: true };
const TRANSFER = {
  year: 2026,
  kind: 'TRANSFER' as const,
  fromCostCenterId: 'cc-1',
  toCostCenterId: 'cc-2',
  amount: { amount: '40000000' },
  reason: 'Chuyển phần chưa dùng',
};
const BODY = { ...TRANSFER, ...OTP } as unknown as CreateAdjustmentBodyDto;
const SUBJECT = transferSubjectKey({
  year: 2026,
  fromCostCenterId: 'cc-1',
  toCostCenterId: 'cc-2',
  amountMinor: 40_000_000n,
  transferReason: null,
  adjustmentRequestId: null,
  reason: TRANSFER.reason,
});

const bodyOfKind = (kind: string) => ({ ...BODY, kind }) as unknown as CreateAdjustmentBodyDto;

const build = (request: { id: string } | null = null) => {
  const steps: string[] = [];
  const step = <T>(name: string, value?: T) => {
    steps.push(name);

    return Promise.resolve(value as T);
  };
  const facts = {
    requireFinance: jest.fn((actor: AuthenticatedPrincipal) => {
      if (!actor.roles.includes('FINANCE')) throw new BudgetNotFinanceError();
    }),
    reportingCurrency: jest.fn().mockResolvedValue('VND'),
    money: jest.fn().mockResolvedValue(40_000_000n),
    today: jest.fn().mockResolvedValue('2026-12-04'),
    organizationId: jest.fn().mockResolvedValue('org-1'),
    costCenter: jest.fn((id: string) => step(`costCenter ${id}`, { id, code: `CODE-${id}`, name: id })),
    formatter: jest.fn().mockResolvedValue((minor: bigint) => ({ amount: String(minor), currency: 'VND' })),
  };
  const record = { id: 'adj-1', organizationId: 'org-1', year: 2026, amountMinor: 40_000_000n, state: 'PENDING' };
  const approved = { ...record, state: 'APPROVED', createdVersionId: 'v-new', adjustmentRequestId: null };
  const links = {
    lock: jest.fn(() => step('lock', { cycle: { currency: 'VND' }, request })),
    answeredBy: jest.fn(() => step('answered')),
  };
  const judge = { require: jest.fn(() => step('judge')) };
  const confirmations = {
    issue: jest.fn(() => step('issue', { challengeId: 'ch-1' })),
    verify: jest.fn(() =>
      step<object>('verify', {
        kind: 'OK',
        challengeId: 'ch-1',
        verifiedEmail: 'fi***@x.vn',
        sentTo: 'finance@x.vn',
        statementVersion: 'BT-EXEC-1',
        settleToken: 'tok-1',
      }),
    ),
    settle: jest.fn(() => step('settle')),
    refusalOf: jest.fn(
      (outcome: { attemptsLeft: number }) =>
        new ConfirmationRefusedError('CODE_INVALID', { attemptsLeft: outcome.attemptsLeft }),
    ),
  };
  const repo = {
    insert: jest.fn(() => step('insert', record)),
    decide: jest.fn(() => step('decide', true)),
    findById: jest.fn().mockResolvedValue(approved),
  };
  const applier = {
    watchSourceBase: jest.fn(() => step('watch', null)),
    apply: jest.fn(() => step('apply', 'v-new')),
    settleSourceBase: jest.fn(() => step('settle')),
  };
  const notifier = { transferred: jest.fn(() => step('notify')) };
  const queries = { wires: jest.fn((records: unknown[]) => Promise.resolve(records)) };
  const audit = { record: jest.fn(() => step('audit')) };
  const runner = {
    run: jest.fn(async (work: (tx: DbTx) => Promise<unknown>) => {
      const result = await work({} as DbTx);
      steps.push('commit');

      return result;
    }),
  };
  const transfers = new BudgetTransferConfirmationService(
    runner as unknown as TransactionRunner,
    facts as unknown as BudgetFactsService,
    links as unknown as BudgetAdjustmentRequestLinkService,
    judge as unknown as BudgetAdjustmentJudgeService,
    confirmations as unknown as ConfirmationChallengesApi,
  );
  const service = new BudgetAdjustmentCreateService(
    runner as unknown as TransactionRunner,
    transfers,
    repo as unknown as BudgetAdjustmentRepo,
    applier as unknown as BudgetAdjustmentApplyService,
    links as unknown as BudgetAdjustmentRequestLinkService,
    notifier as unknown as BudgetAdjustmentNotifierService,
    queries as unknown as BudgetAdjustmentQueryService,
    audit as unknown as AuditApi,
  );

  return { service, transfers, facts, links, judge, confirmations, repo, applier, notifier, audit, runner, steps };
};

const thrownBy = (call: Promise<unknown>) =>
  call.then(
    () => Promise.reject(new Error('expected a refusal')),
    (thrown: unknown) => thrown,
  );

const answerOf = async (call: Promise<unknown>) => {
  const error = await thrownBy(call);

  return (toConfirmationApiException(error) ?? toBudgetAdjustmentApiException(error)) as {
    getStatus: () => number;
    getResponse: () => { code: string; details?: unknown };
  };
};

describe('only transfers are made (budget-review-v2, AC-7)', () => {
  it.each(RETIRED)(
    'refuses %s as 422 BUDGET_ADJUSTMENT.KIND_RETIRED before any money is read or lock taken, to make and to send a code',
    async (kind) => {
      const built = build();

      for (const call of [
        built.service.create(FINANCE, bodyOfKind(kind)),
        built.transfers.issue(FINANCE, bodyOfKind(kind)),
      ]) {
        const answer = await answerOf(call);
        expect(answer.getStatus()).toBe(422);
        expect(answer.getResponse()).toMatchObject({ code: 'BUDGET_ADJUSTMENT.KIND_RETIRED', details: { kind } });
      }
      expect(built.facts.money).not.toHaveBeenCalled();
      expect(built.runner.run).not.toHaveBeenCalled();
    },
  );

  it('asks who calls first: a caller who is not Finance is refused for that, not for the kind', async () => {
    const built = build();

    await expect(
      built.service.create({ ...FINANCE, roles: ['MANAGER'] }, bodyOfKind('SUPPLEMENT')),
    ).rejects.toBeInstanceOf(BudgetNotFinanceError);
  });
});

describe('Finance makes a transfer at once with the code of the mail (budget-review-v2 R3, SPEC 3.3)', () => {
  it('locks, judges the code, checks again on the figures of today, writes it approved by Finance, applies it, answers the request, records and tells', async () => {
    const built = build({ id: 'req-1' });

    const wire = await built.service.create(FINANCE, { ...BODY, adjustmentRequestId: 'req-1' });

    expect(built.steps).toEqual([
      'lock',
      'verify',
      'costCenter cc-1',
      'costCenter cc-2',
      'judge',
      'insert',
      'watch',
      'apply',
      'decide',
      'settle',
      'answered',
      'audit',
      'notify',
      'commit',
      'settle',
    ]);
    expect(built.confirmations.verify).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actor: FINANCE,
        purpose: 'BUDGET_TRANSFER',
        subjectKey: transferSubjectKey({
          year: 2026,
          fromCostCenterId: 'cc-1',
          toCostCenterId: 'cc-2',
          amountMinor: 40_000_000n,
          transferReason: null,
          adjustmentRequestId: 'req-1',
          reason: TRANSFER.reason,
        }),
        currentStatementVersion: 'BT-EXEC-1',
        fields: expect.objectContaining(OTP) as unknown,
      }),
    );
    expect(built.repo.decide).toHaveBeenCalledWith(
      expect.anything(),
      'adj-1',
      expect.objectContaining({
        state: 'APPROVED',
        decidedByEmployeeId: 'fin-1',
        decisionReason: null,
        createdVersionId: 'v-new',
      }),
    );
    expect(built.audit.record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'BUDGET_ADJUSTMENT.TRANSFERRED',
        after: expect.objectContaining({
          challengeId: 'ch-1',
          verifiedEmail: 'fi***@x.vn',
          adjustmentRequestId: 'req-1',
        }) as unknown,
      }),
    );
    expect(wire).toMatchObject({ id: 'adj-1', state: 'APPROVED', adjustmentRequestId: 'req-1' });
  });

  it('commits a wrong code, so that the attempt counts, and only then throws it: nothing is written', async () => {
    const built = build();
    built.confirmations.verify.mockImplementation(() => {
      built.steps.push('verify');

      return Promise.resolve({ kind: 'WRONG', attemptsLeft: 3 });
    });

    const answer = await answerOf(built.service.create(FINANCE, BODY));

    expect(answer.getResponse()).toMatchObject({ code: 'CONFIRMATION.CODE_INVALID', details: { attemptsLeft: 3 } });
    expect(built.steps).toEqual(['lock', 'verify', 'commit']);
    expect(built.repo.insert).not.toHaveBeenCalled();
  });

  it('commits nothing when the transfer no longer holds after the code was accepted, so that the code is not used up', async () => {
    const built = build();
    built.judge.require.mockRejectedValue(new BudgetAdjustmentBelowForecastError('cc-1', 150n, 140n));

    const answer = await answerOf(built.service.create(FINANCE, BODY));

    expect(answer.getResponse().code).toBe('BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR');
    expect(built.steps).not.toContain('commit');
    expect(built.confirmations.settle).toHaveBeenCalledWith('ch-1', 'tok-1', false);
  });

  it('sends a code for the same content after the same checks, with what is moved in the mail, and writes no adjustment', async () => {
    const built = build();

    await built.transfers.issue(FINANCE, TRANSFER);

    expect(built.steps).toEqual(['lock', 'costCenter cc-1', 'costCenter cc-2', 'judge', 'issue', 'commit']);
    expect(built.confirmations.issue).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        organizationId: 'org-1',
        actor: FINANCE,
        purpose: 'BUDGET_TRANSFER',
        subjectKey: SUBJECT,
        statement: expect.objectContaining({ version: 'BT-EXEC-1' }) as unknown,
        mail: {
          kind: 'GENERIC',
          title: 'Chuyển ngân sách',
          lines: ['Từ CODE-cc-1', 'Sang CODE-cc-2', 'Số tiền 40000000 VND', 'Lý do: Chuyển phần chưa dùng'],
        },
      }),
    );
    expect(built.repo.insert).not.toHaveBeenCalled();
  });
});
