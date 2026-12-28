import {
  BudgetBelowCarriedOverError,
  BudgetCycleNotFoundError,
  BudgetNotYourCostCenterError,
} from '../budget/budget.errors';
import { VersionFigures } from '../version/version-figures.service';
import { CarriedOverService } from './carried-over.service';

describe('T7: BUDGET.BELOW_CARRIED_OVER & CarriedOverService (SPEC §4.2.3–4.2.4, VD-11, VD-12, MUT-6, MUT-7)', () => {
  describe('VersionFigures carried-over guard (VD-11, VD-12, MUT-6, MUT-7)', () => {
    const facts = {
      money: jest.fn((m: { amount: string }) => Promise.resolve(BigInt(m.amount))),
    };
    const carried = {
      totals: jest.fn().mockResolvedValue(new Map([['cc-1', 2_000_000n]])),
    };
    const figures = new VersionFigures(facts as never, carried as never);

    it('VD-11: rejects version creation when base (1,500,000) + reserve (0) < carriedOver (2,000,000) with shortfall 500,000', async () => {
      await expect(
        figures.figures({} as never, 'VND', {
          base: { amount: '1500000' },
          reserve: { amount: '0' },
          carriedOverMinor: 2_000_000n,
        }),
      ).rejects.toMatchObject({
        name: 'BudgetBelowCarriedOverError',
        carriedOverMinor: 2_000_000n,
        totalMinor: 1_500_000n,
        shortfallMinor: 500_000n,
      } satisfies Partial<BudgetBelowCarriedOverError>);
    });

    it('VD-12 (MUT-6, MUT-7): allows version when base (1,500,000) + reserve (500,000) equals carriedOver (2,000,000)', async () => {
      const result = await figures.figures({} as never, 'VND', {
        base: { amount: '1500000' },
        reserve: { amount: '500000' },
        carriedOverMinor: 2_000_000n,
      });

      expect(result).toEqual({
        baseMinor: 1_500_000n,
        reserveMinor: 500_000n,
        reservePercent: null,
        reserveReason: null,
      });
    });

    it('patchOf rejects lowering base + reserve below carriedOver and allows exact coverage', async () => {
      const version = { baseMinor: 2_000_000n, reserveMinor: 500_000n, currency: 'VND' };

      await expect(
        figures.patchOf(
          {} as never,
          version as never,
          { base: { amount: '1400000' }, baseReason: 'cut' },
          'cc-1',
          2027,
        ),
      ).rejects.toBeInstanceOf(BudgetBelowCarriedOverError);

      await expect(
        figures.patchOf(
          {} as never,
          version as never,
          { base: { amount: '1500000' }, baseReason: 'exact' },
          'cc-1',
          2027,
        ),
      ).resolves.toMatchObject({ baseMinor: 1_500_000n, baseReason: 'exact' });
    });
  });

  describe('CarriedOverService reconciliation list (SPEC §4.2.4)', () => {
    const make = (overrides?: {
      isApprover?: boolean;
      headed?: { departmentId: string; costCenter: { id: string; inUse: boolean } | null }[];
      cycle?: { currency: string } | null;
      rows?: {
        requestId: string;
        costCenterId: string;
        group: 'APPROVED' | 'PENDING_SPEND';
        amountMinor: bigint;
        applicationName: string;
        planName: string | null;
        departmentId: string;
        state: string;
      }[];
    }) => {
      const facts = {
        isSpendingApprover: jest.fn().mockResolvedValue(overrides?.isApprover ?? false),
        today: jest.fn().mockResolvedValue('2026-11-01'),
        headedUnitsFor: jest.fn().mockResolvedValue(overrides?.headed ?? []),
        organizationId: jest.fn().mockResolvedValue('org-1'),
        formatter: jest.fn().mockResolvedValue((m: bigint) => ({ amount: m.toString(), currency: 'VND' })),
      };
      const cycles = {
        findByYear: jest.fn().mockResolvedValue(overrides?.cycle === undefined ? { currency: 'VND' } : overrides.cycle),
      };
      const carried = {
        rowsOf: jest.fn().mockResolvedValue(overrides?.rows ?? []),
        lateGrantCarriesOf: jest.fn().mockResolvedValue([]),
      };

      return {
        service: new CarriedOverService(
          facts as never,
          cycles as never,
          carried as never,
          {
            costCentersOf: jest.fn().mockResolvedValue(new Map()),
          } as never,
        ),
        cycles,
        carried,
      };
    };

    const managerActor = {
      subject: 'u1',
      appUserId: 'u1',
      sessionId: 's1',
      employeeId: 'e1',
      directRoles: ['MANAGER'],
      roles: ['MANAGER'],
    };
    const financeActor = { ...managerActor, directRoles: ['FINANCE'], roles: ['FINANCE'] };

    it('VD-17: checks MANAGER Cost Center scope BEFORE reading cycle or rows (other CC and non-existent CC both 403)', async () => {
      const { service, cycles, carried } = make({
        headed: [{ departmentId: 'd-eng', costCenter: { id: 'cc-eng', inUse: true } }],
        cycle: null,
      });

      await expect(
        service.list(managerActor, 2027, { costCenterId: 'cc-fin', page: 1, pageSize: 20 }),
      ).rejects.toBeInstanceOf(BudgetNotYourCostCenterError);
      await expect(
        service.list(managerActor, 2027, {
          costCenterId: '00000000-0000-4000-8000-000000000999',
          page: 1,
          pageSize: 20,
        }),
      ).rejects.toBeInstanceOf(BudgetNotYourCostCenterError);
      expect(cycles.findByYear).not.toHaveBeenCalled();
      expect(carried.rowsOf).not.toHaveBeenCalled();
    });

    it('filters by costCenterId, sorts by (group, requestId), paginates, and sums full totals', async () => {
      const { service } = make({
        rows: [
          {
            requestId: 'r-p1',
            costCenterId: 'cc-1',
            group: 'PENDING_SPEND',
            amountMinor: 3_000_000n,
            applicationName: 'Slack',
            planName: 'Pro',
            departmentId: 'd-1',
            state: 'AWAITING_SPEND_DECISION',
          },
          {
            requestId: 'r-a2',
            costCenterId: 'cc-1',
            group: 'APPROVED',
            amountMinor: 2_000_000n,
            applicationName: 'Figma',
            planName: 'Pro',
            departmentId: 'd-1',
            state: 'COMPLETED',
          },
          {
            requestId: 'r-a1',
            costCenterId: 'cc-1',
            group: 'APPROVED',
            amountMinor: 1_000_000n,
            applicationName: 'Jira',
            planName: 'Std',
            departmentId: 'd-1',
            state: 'AWAITING_EXECUTION',
          },
          {
            requestId: 'r-other',
            costCenterId: 'cc-2',
            group: 'APPROVED',
            amountMinor: 9_000_000n,
            applicationName: 'Zoom',
            planName: 'Pro',
            departmentId: 'd-2',
            state: 'COMPLETED',
          },
        ],
      });

      const page1 = await service.list(financeActor, 2027, { costCenterId: 'cc-1', page: 1, pageSize: 2 });

      expect(page1.items.map((item) => [item.group, item.requestId])).toEqual([
        ['APPROVED', 'r-a1'],
        ['APPROVED', 'r-a2'],
      ]);
      expect(page1.pagination).toEqual({ page: 1, pageSize: 2, totalItems: 3, totalPages: 2 });
      expect(page1.totals).toEqual({
        approved: { amount: '3000000', currency: 'VND' },
        pendingSpend: { amount: '3000000', currency: 'VND' },
      });
    });

    it('throws BudgetCycleNotFoundError when cycle does not exist for FINANCE', async () => {
      const { service } = make({ cycle: null });

      await expect(
        service.list(financeActor, 2027, { costCenterId: 'cc-1', page: 1, pageSize: 20 }),
      ).rejects.toBeInstanceOf(BudgetCycleNotFoundError);
    });
  });
});
