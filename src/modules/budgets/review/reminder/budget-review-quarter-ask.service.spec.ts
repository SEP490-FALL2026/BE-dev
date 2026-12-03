import type { DbTx, TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { BudgetFactsService } from '../../budget/budget-facts.service';
import type { VersionRepo } from '../../budget/version.repo';
import type { BudgetReviewRepo } from '../budget-review.repo';
import { BudgetReviewQuarterAskService } from './budget-review-quarter-ask.service';

const DUE = { year: 2026, month: 9 };
const TODAY = '2026-10-07';

describe('BudgetReviewQuarterAskService (budget-review-v2 R1, AC-4)', () => {
  const build = () => {
    const runner = { run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)) };
    const facts = {
      organizationId: jest.fn().mockResolvedValue('org-1'),
      financeEmployeeId: jest.fn().mockResolvedValue('fin-1'),
      departmentsOf: jest.fn().mockResolvedValue(
        new Map([
          ['cc-eng', 'dep-eng'],
          ['cc-new', 'dep-new'],
        ]),
      ),
    };
    const repo = { findByMonth: jest.fn().mockResolvedValue(null) };
    const versions = {
      referenceFiguresOfYear: jest.fn().mockResolvedValue([{ costCenterId: 'cc-eng' }, { costCenterId: 'cc-new' }]),
    };
    // `dep-new` has only a person who is to head it from a later day: nobody heads it today.
    const organizationReads = {
      getDepartmentHeads: jest.fn().mockResolvedValue(new Map([['dep-eng', { employeeId: 'head-eng' }]])),
      getUpcomingHeadOf: jest.fn().mockResolvedValue('head-to-be'),
    };
    const notifications = { notifyInApp: jest.fn().mockResolvedValue(true) };
    const service = new BudgetReviewQuarterAskService(
      runner as unknown as TransactionRunner,
      facts as unknown as BudgetFactsService,
      repo as unknown as BudgetReviewRepo,
      versions as unknown as VersionRepo,
      organizationReads as unknown as OrganizationReadApi,
      notifications as unknown as NotificationsApi,
    );
    const notices = () =>
      (notifications.notifyInApp.mock.calls as [unknown, { code: string; recipientEmployeeId: string }][]).map(
        ([, notice]) => [notice.code, notice.recipientEmployeeId],
      );

    return { service, repo, versions, organizationReads, notifications, notices };
  };

  it('asks Finance to close the quarter and the head of today of every Cost Center with a budget of the year to review it', async () => {
    const built = build();

    await expect(built.service.ask(DUE, TODAY)).resolves.toBe(2);

    expect(built.versions.referenceFiguresOfYear).toHaveBeenCalledWith(2026);
    expect(built.organizationReads.getDepartmentHeads).toHaveBeenCalledTimes(1);
    expect(built.organizationReads.getDepartmentHeads).toHaveBeenCalledWith(
      ['dep-eng', 'dep-new'],
      TODAY,
      expect.anything(),
    );
    expect(built.notices()).toEqual([
      ['BUDGET_REVIEW_DUE', 'fin-1'],
      ['BUDGET_QUARTER_REVIEW_HEAD', 'head-eng'],
    ]);
    expect(built.notifications.notifyInApp).toHaveBeenCalledWith(expect.anything(), {
      organizationId: 'org-1',
      recipientEmployeeId: 'head-eng',
      code: 'BUDGET_QUARTER_REVIEW_HEAD',
      subject: null,
      params: { costCenterId: 'cc-eng', year: 2026, month: 9 },
      eventKey: 'budgetQuarterReviewHead:cc-eng:2026-09',
    });
  });

  it('D-17: a department that only has a person to head it later has no head today, so nobody is told for it', async () => {
    const built = build();
    built.organizationReads.getDepartmentHeads.mockResolvedValue(new Map());
    built.repo.findByMonth.mockResolvedValue({ id: 'period-1' });

    await expect(built.service.ask(DUE, TODAY)).resolves.toBe(0);

    expect(built.notifications.notifyInApp).not.toHaveBeenCalled();
    expect(built.organizationReads.getUpcomingHeadOf).not.toHaveBeenCalled();
  });

  it('tells the head even when Finance has closed the quarter already, and not Finance', async () => {
    const built = build();
    built.repo.findByMonth.mockResolvedValue({ id: 'period-1' });

    await expect(built.service.ask(DUE, TODAY)).resolves.toBe(1);

    expect(built.notices()).toEqual([['BUDGET_QUARTER_REVIEW_HEAD', 'head-eng']]);
  });

  it('writes nothing when the notices were written already (the event key)', async () => {
    const built = build();
    built.notifications.notifyInApp.mockResolvedValue(false);

    await expect(built.service.ask(DUE, TODAY)).resolves.toBe(0);
  });
});
