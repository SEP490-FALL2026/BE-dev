import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { LicenseLotCostService } from './license-lot-cost.service';
import type { StockIdleTaskOpeningService } from '../stock-idle-task/stock-idle-task-opening.service';
import { SharedPoolLineAlertService } from './shared-pool-line-alert.service';
import type { SharedPoolLineDetail, SharedPoolLineFactsService } from './shared-pool-line-facts.service';

const makeLine = (extra: Partial<SharedPoolLineDetail> = {}): SharedPoolLineDetail => ({
  subscriptionId: 'sub-1',
  responsibleItAdminEmployeeId: 'it-1',
  paidMinor: 6_000_000n,
  invoicedMinor: 0n,
  allocatedMinor: 4_800_000n,
  withoutCostCenterMinor: 0n,
  idleCostMinor: 1_000_000n,
  roleRightMinor: 0n,
  unplacedMinor: 0n,
  emergencySeatMinor: 0n,
  idleCostByLabel: { missedAdjustmentMinor: 0n, reducibleMinor: 0n, lockedUntil: {} },
  invoiceVarianceMinor: 0n,
  invoiceVarianceInReviewMinor: 0n,
  deviceLotPurchasesMinor: 0n,
  replacementKeysMinor: 0n,
  unallocatedMinor: 1_000_000n,
  flags: [],
  ratioPercent: '16.67',
  exceedsIdleRatioThreshold: true,
  ...extra,
});

describe('SharedPoolLineAlertService (stock idle tasks in place of the IT alerts, R1)', () => {
  const build = (lines: SharedPoolLineDetail[]) => {
    const facts = {
      linesOfMonth: jest.fn().mockResolvedValue(lines),
    };
    const identity = {
      findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['it-1'])),
      findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue('super-1'),
    };
    const organizationReads = {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org-1' }),
      businessToday: jest.fn().mockResolvedValue('2027-04-02'),
    };
    const opening = {
      openTasks: jest.fn().mockResolvedValue([]),
      openFor: jest.fn((...[, , , , candidates]: unknown[]) => Promise.resolve((candidates as unknown[]).length)),
      remindOverdue: jest.fn().mockResolvedValue(0),
    };
    const runner = {
      run: jest.fn((fn: (tx: DbTx) => Promise<unknown>) => fn({} as DbTx)),
    };
    const lotCosts = {
      idleAlertsForMonth: jest.fn().mockResolvedValue([]),
    };
    const service = new SharedPoolLineAlertService(
      facts as unknown as SharedPoolLineFactsService,
      identity as unknown as IdentityAccessApi,
      organizationReads as unknown as OrganizationReadApi,
      opening as unknown as StockIdleTaskOpeningService,
      runner as unknown as TransactionRunner,
      lotCosts as unknown as LicenseLotCostService,
      { getPeriods: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionPeriodApi,
      { findLotsByIds: jest.fn() } as unknown as LicenseLotApi,
    );

    return { service, identity, opening, runner, lotCosts };
  };

  it('opens a task for the usable responsible IT Admin of each subject over the threshold', async () => {
    const { service, opening, lotCosts } = build([
      makeLine({ subscriptionId: 'sub-alert', exceedsIdleRatioThreshold: true, ratioPercent: '10.75' }),
      makeLine({ subscriptionId: 'sub-ok', exceedsIdleRatioThreshold: false, ratioPercent: '9.14' }),
    ]);
    lotCosts.idleAlertsForMonth.mockResolvedValue([
      { lotId: 'lot-1', responsibleItAdminEmployeeId: 'it-1', ratioPercent: '40.00' },
    ]);

    expect(await service.warnIdleRatioForMonth('2027-03-01')).toBe(2);

    expect(opening.openFor).toHaveBeenCalledWith(expect.anything(), 'org-1', '2027-03-01', '2027-04-02', [
      { subjectKind: 'SUBSCRIPTION', subjectId: 'sub-alert', assigneeEmployeeId: 'it-1', ratioPercent: '10.75' },
      { subjectKind: 'LICENSE_LOT', subjectId: 'lot-1', assigneeEmployeeId: 'it-1', ratioPercent: '40.00' },
    ]);
  });

  it('falls back to usable Super Admin (R1) when responsible IT Admin is locked or unset', async () => {
    const { service, identity, opening } = build([
      makeLine({ subscriptionId: 'sub-locked', responsibleItAdminEmployeeId: 'it-locked', ratioPercent: '16.67' }),
      makeLine({ subscriptionId: 'sub-none', responsibleItAdminEmployeeId: null, ratioPercent: '12.50' }),
    ]);
    identity.findUsableItAdminEmployeeIds.mockResolvedValue(new Set());

    expect(await service.warnIdleRatioForMonth('2027-02-01')).toBe(2);

    expect(identity.findUsableSuperAdminEmployeeId).toHaveBeenCalledTimes(1);
    expect(opening.openFor.mock.calls[0][4]).toEqual([
      expect.objectContaining({ subjectId: 'sub-locked', assigneeEmployeeId: 'super-1' }),
      expect.objectContaining({ subjectId: 'sub-none', assigneeEmployeeId: 'super-1' }),
    ]);
  });

  it('opens nothing when no usable IT Admin or Super Admin exists', async () => {
    const { service, identity, opening } = build([makeLine({ responsibleItAdminEmployeeId: 'it-locked' })]);
    identity.findUsableItAdminEmployeeIds.mockResolvedValue(new Set());
    identity.findUsableSuperAdminEmployeeId.mockResolvedValue(null);

    expect(await service.warnIdleRatioForMonth('2027-02-01')).toBe(0);
    expect(opening.openFor).not.toHaveBeenCalled();
  });

  it('reminds the overdue tasks even in a month with nothing over the threshold', async () => {
    const { service, opening } = build([]);
    opening.remindOverdue.mockResolvedValue(3);

    expect(await service.warnIdleRatioForMonth('2027-02-01')).toBe(3);
    expect(opening.remindOverdue).toHaveBeenCalledWith('org-1', '2027-04-02', new Set());
  });
});
