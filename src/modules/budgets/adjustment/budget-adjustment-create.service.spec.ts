import type { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../audit/public/audit.api';
import { BudgetNotFinanceError } from '../budget/budget.errors';
import type { BudgetFactsService } from '../budget/budget-facts.service';
import type { CreateAdjustmentBodyDto } from './budget-adjustment.dto';
import { toBudgetAdjustmentApiException } from './budget-adjustment.http-errors';
import { BudgetAdjustmentCreateService } from './budget-adjustment-create.service';
import type { BudgetAdjustmentJudgeService } from './budget-adjustment-judge.service';
import type { BudgetAdjustmentLockService } from './budget-adjustment-lock.service';
import type { BudgetAdjustmentNotifierService } from './budget-adjustment-notifier.service';
import type { BudgetAdjustmentQueryService } from './budget-adjustment-query.service';
import type { BudgetAdjustmentRepo } from './budget-adjustment.repo';

const FINANCE = { employeeId: 'fin-1', appUserId: 'user-1', roles: ['FINANCE'] } as unknown as AuthenticatedPrincipal;
const RETIRED = ['SUPPLEMENT', 'RETURN', 'CEILING_REDUCTION'] as const;

const bodyOfKind = (kind: string) =>
  ({ year: 2026, kind, amount: { amount: '1' }, reason: 'x' }) as unknown as CreateAdjustmentBodyDto;

const build = () => {
  const facts = {
    requireFinance: jest.fn((actor: AuthenticatedPrincipal) => {
      if (!actor.roles.includes('FINANCE')) throw new BudgetNotFinanceError();
    }),
    reportingCurrency: jest.fn(),
    money: jest.fn(),
  };
  const runner = { run: jest.fn() };
  const service = new BudgetAdjustmentCreateService(
    runner as unknown as TransactionRunner,
    facts as unknown as BudgetFactsService,
    {} as BudgetAdjustmentLockService,
    {} as BudgetAdjustmentJudgeService,
    {} as BudgetAdjustmentRepo,
    {} as BudgetAdjustmentNotifierService,
    {} as BudgetAdjustmentQueryService,
    {} as AuditApi,
  );

  return { service, facts, runner };
};

const thrownBy = (call: Promise<unknown>) =>
  call.then(
    () => Promise.reject(new Error('expected a refusal')),
    (thrown: unknown) => thrown,
  );

const answerOf = async (call: Promise<unknown>) =>
  toBudgetAdjustmentApiException(await thrownBy(call)) as {
    getStatus: () => number;
    getResponse: () => { code: string; details?: unknown };
  };

describe('only transfers are made (budget-review-v2, AC-7)', () => {
  it.each(RETIRED)(
    'refuses %s as 422 BUDGET_ADJUSTMENT.KIND_RETIRED before any money is read or lock taken',
    async (kind) => {
      const built = build();

      const answer = await answerOf(built.service.create(FINANCE, bodyOfKind(kind)));

      expect(answer.getStatus()).toBe(422);
      expect(answer.getResponse()).toMatchObject({ code: 'BUDGET_ADJUSTMENT.KIND_RETIRED', details: { kind } });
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
