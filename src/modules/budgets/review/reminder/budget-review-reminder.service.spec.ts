import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { BudgetFactsService } from '../../budget/budget-facts.service';
import type { VersionRepo } from '../../budget/version.repo';
import type { SharedPoolLineAlertService } from '../../shared-pool-line/shared-pool-line-alert.service';
import type { BudgetReviewExplanationReminderService } from '../budget-review-explanation-reminder.service';
import type { BudgetReviewPoolWatchService } from '../budget-review-pool-watch.service';
import type { BudgetReviewRepo } from '../budget-review.repo';
import { BudgetReviewMonthAskService } from './budget-review-month-ask.service';
import { BudgetReviewReminderService } from './budget-review-reminder.service';

describe('BudgetReviewReminderService', () => {
  const build = () => {
    const runner = {
      run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)),
    };
    const facts = {
      today: jest.fn().mockResolvedValue('2026-12-05'),
      organizationId: jest.fn().mockResolvedValue('org-1'),
      financeEmployeeId: jest.fn().mockResolvedValue('fin-1'),
      departmentsOf: jest.fn().mockResolvedValue(
        new Map([
          ['cc-eng', 'dep-eng'],
          ['cc-ito', 'dep-ito'],
        ]),
      ),
      currentHeadOf: jest.fn((departmentId: string) => Promise.resolve(departmentId === 'dep-eng' ? 'head-eng' : null)),
    };
    const versions = {
      referenceFiguresOfYear: jest.fn().mockResolvedValue([{ costCenterId: 'cc-eng' }, { costCenterId: 'cc-ito' }]),
    };
    const repo = {
      findByMonth: jest.fn().mockResolvedValue(null),
    };
    const parameters = {
      getNonWorkingDates: jest.fn().mockResolvedValue(new Set()),
    };
    const notifications = {
      notifyInApp: jest.fn().mockResolvedValue(true),
    };
    const poolWatch = {
      figuresOf: jest.fn().mockResolvedValue({
        unallocatedMinor: 12_100_000n,
        reserveMinor: 12_000_000n,
        annualCeilingMinor: null,
        overReserve: true,
      }),
      tellFinance: jest.fn().mockResolvedValue(true),
    };
    const explanations = {
      remind: jest.fn().mockResolvedValue(0),
    };
    const poolLineAlert = {
      warnIdleRatioForMonth: jest.fn().mockResolvedValue(2),
    };

    const monthAsk = new BudgetReviewMonthAskService(
      runner as unknown as TransactionRunner,
      facts as unknown as BudgetFactsService,
      repo as unknown as BudgetReviewRepo,
      notifications as unknown as NotificationsApi,
      versions as unknown as VersionRepo,
    );
    const service = new BudgetReviewReminderService(
      runner as unknown as TransactionRunner,
      facts as unknown as BudgetFactsService,
      monthAsk,
      parameters as unknown as OperatingParametersApi,
      poolWatch as unknown as BudgetReviewPoolWatchService,
      explanations as unknown as BudgetReviewExplanationReminderService,
      poolLineAlert as unknown as SharedPoolLineAlertService,
    );

    return { service, poolWatch, poolLineAlert, explanations, facts, repo, notifications, versions };
  };

  it('checks over-reserve on last ended month and dispatches idle-ratio alerts once per ended month', async () => {
    const { service, poolWatch, poolLineAlert } = build();

    const result = await service.noticeDue(new Date('2026-12-05T08:00:00Z'));

    expect(poolWatch.figuresOf).toHaveBeenCalledWith('org-1', 2026, 11);
    expect(poolWatch.tellFinance).toHaveBeenCalledWith(
      expect.anything(),
      'org-1',
      2026,
      11,
      expect.objectContaining({ overReserve: true }),
    );
    expect(poolLineAlert.warnIdleRatioForMonth).toHaveBeenCalledWith('2026-11-01');
    expect(result.notices).toBe(3);
  });

  describe('the monthly review of the heads, on the fifth working day (budget-lite H3, AC-10)', () => {
    const FIFTH_WORKING_DAY = '2026-12-07';
    const codesOf = (notifications: { notifyInApp: jest.Mock }) =>
      (notifications.notifyInApp.mock.calls as [unknown, { code: string }][]).map(([, notice]) => notice.code);
    const quiet = (built: ReturnType<typeof build>) => {
      built.facts.today.mockResolvedValue(FIFTH_WORKING_DAY);
      built.poolWatch.figuresOf.mockResolvedValue({ overReserve: false });
      built.poolLineAlert.warnIdleRatioForMonth.mockResolvedValue(0);

      return built;
    };

    it('tells Finance to close and the head of every Cost Center with an approved version of the year; a department with no head is not told', async () => {
      const built = quiet(build());

      const result = await built.service.noticeDue(new Date('2026-12-07T08:00:00Z'));

      expect(built.versions.referenceFiguresOfYear).toHaveBeenCalledWith(2026);
      expect(codesOf(built.notifications)).toEqual(['BUDGET_REVIEW_DUE', 'BUDGET_MONTHLY_REVIEW_HEAD']);
      expect(built.notifications.notifyInApp).toHaveBeenCalledWith(expect.anything(), {
        organizationId: 'org-1',
        recipientEmployeeId: 'head-eng',
        code: 'BUDGET_MONTHLY_REVIEW_HEAD',
        subject: null,
        params: { costCenterId: 'cc-eng', year: 2026, month: 11 },
        eventKey: 'budgetMonthlyReviewHead:cc-eng:2026-11',
      });
      expect(result.notices).toBe(2);
    });

    it('tells the head even when Finance has closed the month already', async () => {
      const built = quiet(build());
      built.repo.findByMonth.mockResolvedValue({ id: 'period-1' });

      const result = await built.service.noticeDue(new Date('2026-12-07T08:00:00Z'));

      expect(codesOf(built.notifications)).toEqual(['BUDGET_MONTHLY_REVIEW_HEAD']);
      expect(result.notices).toBe(1);
    });

    it('writes nothing when the notices were written already (the event key)', async () => {
      const built = quiet(build());
      built.notifications.notifyInApp.mockResolvedValue(false);

      await expect(built.service.noticeDue(new Date('2026-12-07T08:00:00Z'))).resolves.toEqual({ notices: 0 });
    });

    it('asks nobody on any other day', async () => {
      const built = quiet(build());
      built.facts.today.mockResolvedValue('2026-12-08');

      await built.service.noticeDue(new Date('2026-12-08T08:00:00Z'));

      expect(built.notifications.notifyInApp).not.toHaveBeenCalled();
      expect(built.versions.referenceFiguresOfYear).not.toHaveBeenCalled();
    });
  });

  it('continues pool reserve & explanation checks if idle-ratio alerting throws', async () => {
    const { service, poolWatch, poolLineAlert, explanations } = build();
    poolWatch.figuresOf.mockResolvedValue({
      unallocatedMinor: 12_000_000n,
      reserveMinor: 12_000_000n,
      annualCeilingMinor: null,
      overReserve: false,
    });
    poolLineAlert.warnIdleRatioForMonth.mockRejectedValue(new Error('transient read error'));
    explanations.remind.mockResolvedValue(1);

    const result = await service.noticeDue(new Date('2026-12-05T08:00:00Z'));

    expect(poolWatch.tellFinance).not.toHaveBeenCalled();
    expect(result.notices).toBe(1);
  });
});
