import { Test } from '@nestjs/testing';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { InAppNotificationInput } from '../../../notifications/public/notifications.types';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { BudgetFactsService } from '../../budget/budget-facts.service';
import { ProposalRepo } from '../../budget/proposal.repo';
import { VersionRepo } from '../../budget/version.repo';
import { CycleDeadlineService } from '../cycle-deadline.service';
import { CycleRepo, type CycleRecord } from '../cycle.repo';

interface FixtureInput {
  departmentIds: string[];
  costCenters: Map<string, string>;
  proposedCostCenters?: string[];
  versionedCostCenters?: string[];
  heads?: Map<string, { employeeId: string }>;
}

const CYCLE: CycleRecord = {
  id: 'cycle-2027',
  organizationId: 'org-1',
  year: 2027,
  submissionDeadline: '2026-12-01',
  decisionDeadline: '2026-12-20',
  annualCeilingMinor: 1_000_000_000n,
  sharedPoolReserveMinor: 100_000_000n,
  currency: 'VND',
  priorities: null,
  openedAt: new Date('2026-11-01T00:00:00.000Z'),
  openedByEmployeeId: 'emp-finance',
};

async function createFixture(input: FixtureInput) {
  const notices: InAppNotificationInput[] = [];
  const findManyVersions = jest
    .fn()
    .mockResolvedValue((input.versionedCostCenters ?? []).map((costCenterId) => ({ costCenterId })));
  const fakeTx = { budgetVersion: { findMany: findManyVersions } };
  const moduleRef = await Test.createTestingModule({
    providers: [
      CycleDeadlineService,
      {
        provide: TransactionRunner,
        useValue: { run: (work: (tx: unknown) => Promise<unknown>) => work(fakeTx) },
      },
      {
        provide: BudgetFactsService,
        useValue: {
          today: jest.fn().mockResolvedValue('2026-12-05'),
          organizationId: jest.fn().mockResolvedValue(CYCLE.organizationId),
          financeEmployeeId: jest.fn().mockResolvedValue('emp-finance'),
          superAdminEmployeeId: jest.fn().mockResolvedValue('emp-super-admin'),
          usableSpendingApproverEmployeeId: jest.fn().mockResolvedValue('emp-approver'),
        },
      },
      {
        provide: CycleRepo,
        useValue: { upcomingOf: jest.fn().mockResolvedValue([CYCLE]) },
      },
      {
        provide: OrganizationReadApi,
        useValue: {
          getActiveDepartmentIds: jest.fn().mockResolvedValue(input.departmentIds),
          getUnitCostCenterIds: jest.fn().mockResolvedValue(input.costCenters),
          getDepartmentHeads: jest
            .fn()
            .mockImplementation((ids: string[]) =>
              Promise.resolve(
                new Map(
                  ids
                    .map((id) => [id, input.heads?.get(id)] as const)
                    .filter((entry): entry is readonly [string, { employeeId: string }] => entry[1] !== undefined),
                ),
              ),
            ),
          getUpcomingHeadOf: jest.fn().mockResolvedValue(null),
          hasHeadStartingAfter: jest.fn().mockResolvedValue(false),
        },
      },
      {
        provide: ProposalRepo,
        useValue: {
          proposedCostCenters: jest.fn().mockResolvedValue(new Set(input.proposedCostCenters ?? [])),
        },
      },
      {
        provide: VersionRepo,
        useValue: { countSentOfYear: jest.fn().mockResolvedValue(0) },
      },
      {
        provide: NotificationsApi,
        useValue: {
          notifyInApp: jest.fn().mockImplementation((_tx: DbTx, payload: InAppNotificationInput) => {
            notices.push(payload);

            return Promise.resolve(true);
          }),
        },
      },
    ],
  }).compile();

  return {
    service: moduleRef.get(CycleDeadlineService),
    notices,
    findManyVersions,
  };
}

describe('CycleDeadlineService (S4)', () => {
  it('VD-S4a: excludes a department whose Cost Center already has a Finance-built version from both head reminder and Finance count', async () => {
    const { service, notices, findManyVersions } = await createFixture({
      departmentIds: ['dept-a', 'dept-b'],
      costCenters: new Map([
        ['dept-a', 'cc-a'],
        ['dept-b', 'cc-b'],
      ]),
      versionedCostCenters: ['cc-a'],
      heads: new Map([
        ['dept-a', { employeeId: 'head-a' }],
        ['dept-b', { employeeId: 'head-b' }],
      ]),
    });

    await service.run();

    expect(findManyVersions).toHaveBeenCalledTimes(1);
    expect(findManyVersions).toHaveBeenCalledWith({
      where: {
        organizationId: CYCLE.organizationId,
        year: CYCLE.year,
        state: { in: ['DRAFT', 'SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE', 'APPROVED'] },
        detachedAt: null,
      },
      select: { costCenterId: true },
      distinct: ['costCenterId'],
    });
    const reminders = notices.filter((n) => n.code === 'BUDGET_PROPOSAL_DEADLINE_REMINDER');
    expect(reminders).toHaveLength(1);
    expect(reminders[0]).toMatchObject({
      recipientEmployeeId: 'head-b',
      params: { costCenterId: 'cc-b', submissionDeadline: CYCLE.submissionDeadline },
    });
    const passed = notices.filter((n) => n.code === 'BUDGET_SUBMISSION_DEADLINE_PASSED');
    expect(passed).toHaveLength(1);
    expect(passed[0]).toMatchObject({
      recipientEmployeeId: 'emp-finance',
      params: { departmentCount: 1, submissionDeadline: CYCLE.submissionDeadline },
    });
  });

  it('VD-S4b: sends no BUDGET_SUBMISSION_DEADLINE_PASSED when every department already has a proposal or a budget version', async () => {
    const { service, notices } = await createFixture({
      departmentIds: ['dept-a', 'dept-b'],
      costCenters: new Map([
        ['dept-a', 'cc-a'],
        ['dept-b', 'cc-b'],
      ]),
      proposedCostCenters: ['cc-a'],
      versionedCostCenters: ['cc-b'],
      heads: new Map([
        ['dept-a', { employeeId: 'head-a' }],
        ['dept-b', { employeeId: 'head-b' }],
      ]),
    });

    const result = await service.run();

    expect(result.notices).toBe(0);
    expect(notices.filter((n) => n.code === 'BUDGET_SUBMISSION_DEADLINE_PASSED')).toHaveLength(0);
    expect(notices.filter((n) => n.code === 'BUDGET_PROPOSAL_DEADLINE_REMINDER')).toHaveLength(0);
    expect(notices.filter((n) => n.code === 'BUDGET_NO_HEAD_AT_DEADLINE')).toHaveLength(0);
  });

  it('VD-S4c: still counts a department without a Cost Center in the missing count sent to Finance', async () => {
    const { service, notices } = await createFixture({
      departmentIds: ['dept-versioned', 'dept-no-cc'],
      costCenters: new Map([['dept-versioned', 'cc-versioned']]),
      versionedCostCenters: ['cc-versioned'],
    });

    await service.run();

    const passed = notices.filter((n) => n.code === 'BUDGET_SUBMISSION_DEADLINE_PASSED');
    expect(passed).toHaveLength(1);
    expect(passed[0].params).toMatchObject({ departmentCount: 1, submissionDeadline: CYCLE.submissionDeadline });
    expect(notices.filter((n) => n.code === 'BUDGET_NO_HEAD_AT_DEADLINE')).toHaveLength(0);
  });

  it('BR-MF4-09: does not notify Finance or Super Admin of a headless department that already has a baseline version', async () => {
    const { service, notices } = await createFixture({
      departmentIds: ['dept-headless-versioned'],
      costCenters: new Map([['dept-headless-versioned', 'cc-hv']]),
      versionedCostCenters: ['cc-hv'],
    });

    const result = await service.run();

    expect(result.notices).toBe(0);
    expect(notices.filter((n) => n.code === 'BUDGET_NO_HEAD_AT_DEADLINE')).toHaveLength(0);
    expect(notices.filter((n) => n.code === 'BUDGET_SUBMISSION_DEADLINE_PASSED')).toHaveLength(0);
  });
});
