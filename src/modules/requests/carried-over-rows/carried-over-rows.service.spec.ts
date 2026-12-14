import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CarriedOverRowsService, sumApprovedCarriedOver, type ApprovedCarriedItem } from './carried-over-rows.service';

describe('CarriedOverRowsService (SPEC §4.2.1 single-source carried-over rows)', () => {
  const tx = {} as DbTx;

  const makeService = (overrides?: {
    org?: { id: string } | null;
    pending?: {
      requestId: string;
      departmentId: string;
      state: string;
      planId: string | null;
      amountMinor: bigint;
    }[];
    unitCostCenters?: Map<string, string>;
    planSummaries?: { planId: string; planName: string; applicationName: string }[];
    proposals?: Map<string, { applicationName: string; planName: string | null }>;
  }) => {
    const runner = { run: jest.fn((fn: (own: DbTx) => Promise<unknown>) => fn(tx)) };
    const repo = {
      findPendingNextYear: jest.fn().mockResolvedValue(overrides?.pending ?? []),
      proposalNamesOf: jest.fn().mockResolvedValue(overrides?.proposals ?? new Map()),
    };
    const organization = {
      getOrganization: jest.fn().mockResolvedValue(overrides?.org === undefined ? { id: 'org-1' } : overrides.org),
      businessToday: jest.fn().mockResolvedValue('2026-11-15'),
      getUnitCostCenterIds: jest.fn().mockResolvedValue(overrides?.unitCostCenters ?? new Map()),
    };
    const catalog = {
      getPlanSummaries: jest.fn().mockResolvedValue(overrides?.planSummaries ?? []),
    };

    return {
      service: new CarriedOverRowsService(runner as never, repo, organization as never, catalog as never),
      repo,
      organization,
      catalog,
    };
  };

  it('merges APPROVED items by (requestId, costCenterId) using 01/01 bearing Cost Center and resolves PENDING_SPEND via department unit CC', async () => {
    const { service } = makeService({
      pending: [
        {
          requestId: 'req-pending-1',
          departmentId: 'dept-eng',
          state: 'AWAITING_SPEND_DECISION',
          planId: 'plan-k2',
          amountMinor: 2_000_000n,
        },
        {
          requestId: 'req-new-sw',
          departmentId: 'dept-fin',
          state: 'AWAITING_SPEND_DECISION',
          planId: null,
          amountMinor: 1_500_000n,
        },
      ],
      unitCostCenters: new Map([
        ['dept-eng', 'cc-eng'],
        ['dept-fin', 'cc-fin'],
      ]),
      planSummaries: [{ planId: 'plan-k2', planName: 'Pro', applicationName: 'Figma' }],
      proposals: new Map([['req-new-sw', { applicationName: 'Linear', planName: 'Business' }]]),
    });

    const approved: ApprovedCarriedItem[] = [
      {
        requestId: 'req-approved-1',
        costCenterId: 'cc-fin',
        amountMinor: 2_000_000n,
        departmentId: 'dept-eng',
        state: 'COMPLETED',
        planId: 'plan-k2',
      },
      {
        requestId: 'req-approved-1',
        costCenterId: 'cc-fin',
        amountMinor: 500_000n,
        departmentId: 'dept-eng',
        state: 'COMPLETED',
        planId: 'plan-k2',
      },
    ];

    const rows = await service.rowsOf(2027, jest.fn().mockResolvedValue(approved));

    expect(rows).toEqual([
      {
        requestId: 'req-approved-1',
        costCenterId: 'cc-fin',
        group: 'APPROVED',
        amountMinor: 2_500_000n,
        applicationName: 'Figma',
        planName: 'Pro',
        departmentId: 'dept-eng',
        state: 'COMPLETED',
      },
      {
        requestId: 'req-pending-1',
        costCenterId: 'cc-eng',
        group: 'PENDING_SPEND',
        amountMinor: 2_000_000n,
        applicationName: 'Figma',
        planName: 'Pro',
        departmentId: 'dept-eng',
        state: 'AWAITING_SPEND_DECISION',
      },
      {
        requestId: 'req-new-sw',
        costCenterId: 'cc-fin',
        group: 'PENDING_SPEND',
        amountMinor: 1_500_000n,
        applicationName: 'Linear',
        planName: 'Business',
        departmentId: 'dept-fin',
        state: 'AWAITING_SPEND_DECISION',
      },
    ]);
    expect(sumApprovedCarriedOver(rows, ['cc-fin', 'cc-eng'])).toEqual(new Map([['cc-fin', 2_500_000n]]));
  });

  it('returns empty when organization does not exist', async () => {
    const { service, repo } = makeService({ org: null });
    const reader = jest.fn();

    expect(await service.rowsOf(2027, reader)).toEqual([]);
    expect(reader).not.toHaveBeenCalled();
    expect(repo.findPendingNextYear).not.toHaveBeenCalled();
  });
});
