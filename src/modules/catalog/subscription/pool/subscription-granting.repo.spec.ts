import type { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { SubscriptionLineSeatsService } from '../../subscription-line/subscription-line-seats.service';
import { SubscriptionGrantingRepo } from '../subscription-granting.repo';

const DAY = '2026-12-06';

function createRepo(opts: {
  plans: {
    id: string;
    name: string;
    provisioningType: 'K2' | 'K4';
    keyBinding?: 'ACCOUNT' | 'DEVICE_KEY' | null;
    application: { id: string; name: string; logoUrl: string | null };
    subscriptions?: {
      id: string;
      purchasedQuantity: number | null;
      renewedFromId: string | null;
      startDate: Date | null;
    }[];
    licenseLots?: { id: string; licenseCount: number }[];
  }[];
  lines: {
    id: string;
    planId: string;
    ledgerOpenedOn: Date | null;
    closedOn: Date | null;
    createdAt: Date;
    subscription: {
      id: string;
      status: 'ACTIVE' | 'DRAFT';
      startDate: Date | null;
      endDate: Date | null;
      purchasedQuantity: number | null;
      isPrimaryForPlan: boolean;
    };
  }[];
  ledgerSeatsByLine: Record<string, number>;
}) {
  const tx = {
    plan: {
      findMany: jest.fn().mockResolvedValue(
        opts.plans.map((p) => ({
          keyBinding: null,
          subscriptions: [],
          licenseLots: [],
          ...p,
        })),
      ),
      count: jest.fn().mockResolvedValue(opts.plans.length),
    },
    subscriptionLine: {
      findMany: jest.fn().mockResolvedValue(opts.lines),
    },
    subscription: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => Promise<unknown>) => fn(tx)),
  } as unknown as PrismaService;
  const seatsOnOfLines = jest.fn((ids: readonly string[]) =>
    Promise.resolve(new Map(ids.map((id) => [id, opts.ledgerSeatsByLine[id] ?? 0]))),
  );
  const ledger = { seatsOnOfLines } as unknown as SubscriptionLineSeatsService;

  return { repo: new SubscriptionGrantingRepo(prisma, ledger), seatsOnOfLines, tx };
}

const K2_PLAN = (id: string, name: string) => ({
  id,
  name,
  provisioningType: 'K2' as const,
  application: { id: 'app-1', name: 'Claude', logoUrl: null },
});

it('L #40 only reads active subscriptions that have not ended or been taken over', async () => {
  const { repo, tx } = createRepo({ plans: [], lines: [], ledgerSeatsByLine: {} });
  await expect(repo.grantingOn(DAY, tx as unknown as DbTx)).resolves.toEqual([]);
  expect(tx.subscription.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        status: 'ACTIVE',
        AND: [
          {
            OR: [
              { renewedBy: null },
              { renewedBy: { is: { OR: [{ status: { not: 'ACTIVE' } }, { startDate: { gt: new Date(DAY) } }] } } },
            ],
          },
          { OR: [{ endDate: null }, { endDate: { gte: new Date(DAY) } }] },
        ],
      },
    }),
  );
});

describe('SubscriptionGrantingRepo.pageStockPlans — Task 4 (LIVE-01): reads K2 seats from serving lines and seat ledger', () => {
  it('VD-15: single-line K2 subscription INITIAL 3 + today seat-correction +2 reports purchased 5 from ledger (not stale subscription.purchasedQuantity 3)', async () => {
    const { repo } = createRepo({
      plans: [
        {
          ...K2_PLAN('plan-std', 'Team (Standard)'),
          subscriptions: [
            { id: 'sub-1', purchasedQuantity: 3, renewedFromId: null, startDate: new Date('2026-11-01') },
          ],
        },
      ],
      lines: [
        {
          id: 'line-1',
          planId: 'plan-std',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-01T00:00:00Z'),
          subscription: {
            id: 'sub-1',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 3,
            isPrimaryForPlan: true,
          },
        },
      ],
      ledgerSeatsByLine: { 'line-1': 5 },
    });

    const page = await repo.pageStockPlans({ today: DAY, skip: 0, take: 20 });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.subscriptions).toEqual([{ subscriptionId: 'sub-1', purchasedQuantity: 5 }]);
  });

  it('VD-17: seat-correction +2 effective tomorrow leaves today purchased at 3 from ledger as of today', async () => {
    const { repo, seatsOnOfLines } = createRepo({
      plans: [K2_PLAN('plan-std', 'Team (Standard)')],
      lines: [
        {
          id: 'line-1',
          planId: 'plan-std',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-01T00:00:00Z'),
          subscription: {
            id: 'sub-1',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 5,
            isPrimaryForPlan: true,
          },
        },
      ],
      ledgerSeatsByLine: { 'line-1': 3 },
    });

    const page = await repo.pageStockPlans({ today: DAY, skip: 0, take: 20 });

    expect(seatsOnOfLines).toHaveBeenCalledWith(['line-1'], DAY, expect.anything());
    expect(page.items[0]?.subscriptions).toEqual([{ subscriptionId: 'sub-1', purchasedQuantity: 3 }]);
  });

  it('VD-18: seat-correction -1 effective today on 3 seats reports purchased 2 from ledger', async () => {
    const { repo } = createRepo({
      plans: [K2_PLAN('plan-std', 'Team (Standard)')],
      lines: [
        {
          id: 'line-1',
          planId: 'plan-std',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-01T00:00:00Z'),
          subscription: {
            id: 'sub-1',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 3,
            isPrimaryForPlan: true,
          },
        },
      ],
      ledgerSeatsByLine: { 'line-1': 2 },
    });

    const page = await repo.pageStockPlans({ today: DAY, skip: 0, take: 20 });

    expect(page.items[0]?.subscriptions).toEqual([{ subscriptionId: 'sub-1', purchasedQuantity: 2 }]);
  });

  it('VD-19: same plan with lines across 2 subscriptions/workspaces (3 + 2 seats) sums both without mixing another plan', async () => {
    const { repo } = createRepo({
      plans: [K2_PLAN('plan-std', 'Team (Standard)'), K2_PLAN('plan-prem', 'Team (Premium)')],
      lines: [
        {
          id: 'line-a',
          planId: 'plan-std',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-01T00:00:00Z'),
          subscription: {
            id: 'sub-1',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 10,
            isPrimaryForPlan: true,
          },
        },
        {
          id: 'line-b',
          planId: 'plan-std',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-02T00:00:00Z'),
          subscription: {
            id: 'sub-2',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 10,
            isPrimaryForPlan: false,
          },
        },
        {
          id: 'line-c',
          planId: 'plan-prem',
          ledgerOpenedOn: new Date('2026-11-01'),
          closedOn: null,
          createdAt: new Date('2026-11-01T00:00:00Z'),
          subscription: {
            id: 'sub-1',
            status: 'ACTIVE',
            startDate: new Date('2026-11-01'),
            endDate: new Date('2027-10-31'),
            purchasedQuantity: 10,
            isPrimaryForPlan: false,
          },
        },
      ],
      ledgerSeatsByLine: { 'line-a': 3, 'line-b': 2, 'line-c': 4 },
    });

    const page = await repo.pageStockPlans({ today: DAY, skip: 0, take: 20 });

    const std = page.items.find((i) => i.planId === 'plan-std');
    const prem = page.items.find((i) => i.planId === 'plan-prem');
    expect(std?.subscriptions).toEqual([
      { subscriptionId: 'sub-1', purchasedQuantity: 3 },
      { subscriptionId: 'sub-2', purchasedQuantity: 2 },
    ]);
    expect(prem?.subscriptions).toEqual([{ subscriptionId: 'sub-1', purchasedQuantity: 4 }]);
  });
});
