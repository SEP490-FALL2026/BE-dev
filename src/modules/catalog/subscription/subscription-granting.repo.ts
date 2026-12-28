import { Injectable } from '@nestjs/common';
import { fromDateColumn, toDateColumn, type BusinessDate } from '../../../core/business-date';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  PoolSubscription,
  RuleSubscription,
  StockPlan,
  StockPlanFilter,
  StockPlanPage,
} from '../public/catalog.types';
import { isLineServingOn } from '../line-serving/line-serving.policy';
import { SubscriptionLineSeatsService } from '../subscription-line/subscription-line-seats.service';
import { orderBySourcePreference, withoutPeriodsAhead } from './pool/subscription-pool.policy';
import { withPriceSource } from './subscription-priced.repo';

/**
 * A period a seat can still be taken from on `today` as far as its successor goes (`BR-MF1-09a`): no later period continues it, or the one
 * that does is still a draft or has not started. Until the next period runs, the period that runs and the next one are one pool.
 */
export const notTakenOverOn = (today: BusinessDate): Prisma.SubscriptionWhereInput => ({
  OR: [
    { renewedBy: null },
    { renewedBy: { is: { OR: [{ status: { not: 'ACTIVE' } }, { startDate: { gt: toDateColumn(today) } }] } } },
  ],
});

/** Reads which subscriptions grant seats on a day, the way the shared pool reads it: what the rules of wasted seats judge. */

const GRANTABLE_LINE_SELECT = {
  id: true,
  planId: true,
  ledgerOpenedOn: true,
  closedOn: true,
  createdAt: true,
  subscription: {
    select: {
      id: true,
      workspaceId: true,
      status: true,
      startDate: true,
      endDate: true,
      purchasedQuantity: true,
      isPrimaryForPlan: true,
    },
  },
} as const;

/** The plan row of a stock page as the stock plan it is: a K2 plan over its serving lines (or legacy subscriptions), a K4 plan over its lots. */
function stockPlanOf(
  row: {
    id: string;
    name: string;
    provisioningType: string;
    keyBinding: StockPlan['keyBinding'];
    application: { id: string; name: string; logoUrl: string | null };
    licenseLots: { id: string; licenseCount: number }[];
  },
  k2Sources: readonly PoolSubscription[],
): StockPlan {
  return {
    planId: row.id,
    planName: row.name,
    // The filter keeps K2 and K4 plans only.
    provisioningType: row.provisioningType as 'K2' | 'K4',
    keyBinding: row.keyBinding,
    applicationId: row.application.id,
    applicationName: row.application.name,
    applicationLogoUrl: row.application.logoUrl,
    subscriptions:
      row.provisioningType === 'K4'
        ? row.licenseLots.map((lot) => ({ subscriptionId: lot.id, purchasedQuantity: lot.licenseCount }))
        : k2Sources.map((source) => ({
            subscriptionId: source.subscriptionId,
            purchasedQuantity: source.purchasedQuantity,
          })),
  };
}

interface GrantableLineRow {
  id: string;
  planId: string;
  ledgerOpenedOn: Date | null;
  closedOn: Date | null;
  createdAt: Date;
  subscription: {
    id: string;
    workspaceId: string | null;
    status: 'ACTIVE' | 'DRAFT';
    startDate: Date | null;
    endDate: Date | null;
    purchasedQuantity: number | null;
    isPrimaryForPlan: boolean;
  };
}

function filterServingLines(lineRows: readonly GrantableLineRow[], today: BusinessDate): GrantableLineRow[] {
  return lineRows.filter((row) =>
    isLineServingOn(
      {
        ledgerOpenedOn: row.ledgerOpenedOn ? fromDateColumn(row.ledgerOpenedOn) : null,
        closedOn: row.closedOn ? fromDateColumn(row.closedOn) : null,
      },
      today,
      {
        status: row.subscription.status,
        startDate: row.subscription.startDate ? fromDateColumn(row.subscription.startDate) : null,
        endDate: row.subscription.endDate ? fromDateColumn(row.subscription.endDate) : null,
      },
    ),
  );
}

function stockPlanWhere(filter: StockPlanFilter): {
  where: Prisma.PlanWhereInput;
  lots: Prisma.LicenseLotWhereInput;
} {
  const day = toDateColumn(filter.today);
  const itFilter = filter.responsibleItAdminEmployeeId
    ? { responsibleItAdminEmployeeId: filter.responsibleItAdminEmployeeId }
    : {};
  const servingLine: Prisma.SubscriptionLineWhereInput = {
    AND: [
      { OR: [{ ledgerOpenedOn: null }, { ledgerOpenedOn: { lte: day } }] },
      { OR: [{ closedOn: null }, { closedOn: { gte: day } }] },
    ],
    subscription: {
      status: 'ACTIVE',
      closedAt: null,
      kind: 'TERM',
      ...itFilter,
      AND: [
        notTakenOverOn(filter.today),
        { OR: [{ startDate: null }, { startDate: { lte: day } }] },
        { OR: [{ endDate: null }, { endDate: { gte: day } }] },
      ],
    },
  };
  const legacyGrantable: Prisma.SubscriptionWhereInput = {
    status: 'ACTIVE',
    closedAt: null,
    ...itFilter,
    lines: { none: {} },
    AND: [notTakenOverOn(filter.today), { OR: [{ endDate: null }, { endDate: { gte: day } }] }],
  };
  const lots: Prisma.LicenseLotWhereInput = itFilter;
  const where: Prisma.PlanWhereInput = {
    ...(filter.planId ? { id: filter.planId } : {}),
    OR: [
      { provisioningType: 'K2', subscriptionLines: { some: servingLine } },
      { provisioningType: 'K2', subscriptions: { some: legacyGrantable } },
      { provisioningType: 'K4', licenseLots: { some: lots } },
    ],
  };

  return { where, lots };
}

@Injectable()
export class SubscriptionGrantingRepo {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: SubscriptionLineSeatsService,
  ) {}

  /** The subscriptions of one plan a seat can be taken from on `today`, in the order a grant takes them (see `findGrantableOfPlans`). */
  async findGrantableOfPlan(planId: string, today: BusinessDate, tx?: DbTx) {
    return (await this.findGrantableOfPlans([planId], today, tx)).get(planId) ?? [];
  }

  /**
   * The same for many plans in one read, by plan (a plan with none is absent). For K2 lines, reads serving lines on `today`
   * (including a `RENEWED` line through `closedOn`) and derives seat counts from `seat_changes` when `ledgerOpenedOn <= today`;
   * falls back to legacy `subscriptions` rows for periods without lines (K1, K4, and pre-line test periods).
   */
  async findGrantableOfPlans(
    planIds: readonly string[],
    today: BusinessDate,
    tx?: DbTx,
    responsibleItAdminEmployeeId?: string,
  ): Promise<Map<string, PoolSubscription[]>> {
    const grantable = new Map<string, PoolSubscription[]>();
    if (planIds.length === 0) return grantable;

    const linedSubIds = await this.collectGrantableLines(planIds, today, grantable, tx, responsibleItAdminEmployeeId);

    const rows = await (tx ?? this.prisma).subscription.findMany({
      where: {
        planId: { in: [...planIds] },
        status: 'ACTIVE',
        closedAt: null,
        ...(responsibleItAdminEmployeeId ? { responsibleItAdminEmployeeId } : {}),
        plan: { provisioningType: { not: 'K1' } },
        lines: { none: {} },
        AND: [notTakenOverOn(today), { OR: [{ endDate: null }, { endDate: { gte: toDateColumn(today) } }] }],
      },
      select: {
        id: true,
        planId: true,
        workspaceId: true,
        purchasedQuantity: true,
        startDate: true,
        renewedFromId: true,
        isPrimaryForPlan: true,
        unitPriceMinor: true,
        priceReportingMinor: true,
        billingCycle: true,
      },
    });
    type Source = ReturnType<typeof withPriceSource<(typeof rows)[number]>>;
    const byPlan = new Map<string, Source[]>();
    for (const row of withoutPeriodsAhead(rows, today, linedSubIds)) {
      byPlan.set(row.planId, [...(byPlan.get(row.planId) ?? []), withPriceSource(row)]);
    }
    for (const [planId, sources] of byPlan) {
      const legacy = orderBySourcePreference(sources).map((row) => ({
        subscriptionId: row.id,
        workspaceId: row.workspaceId,
        purchasedQuantity: row.purchasedQuantity,
        isPrimaryForPlan: row.isPrimaryForPlan,
      }));
      grantable.set(planId, [...(grantable.get(planId) ?? []), ...legacy]);
    }

    return grantable;
  }

  private async collectGrantableLines(
    planIds: readonly string[],
    today: BusinessDate,
    grantable: Map<string, PoolSubscription[]>,
    tx?: DbTx,
    responsibleItAdminEmployeeId?: string,
  ): Promise<ReadonlySet<string>> {
    const day = toDateColumn(today);
    const lineRows = await (tx ?? this.prisma).subscriptionLine.findMany({
      where: {
        planId: { in: [...planIds] },
        OR: [{ closedOn: null }, { closedOn: { gte: day } }],
        subscription: {
          status: 'ACTIVE',
          closedAt: null,
          kind: 'TERM',
          ...(responsibleItAdminEmployeeId ? { responsibleItAdminEmployeeId } : {}),
          AND: [
            notTakenOverOn(today),
            { OR: [{ startDate: null }, { startDate: { lte: day } }] },
            { OR: [{ endDate: null }, { endDate: { gte: day } }] },
          ],
        },
      },
      select: GRANTABLE_LINE_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    const serving = filterServingLines(lineRows, today);
    const openedIds = serving
      .filter((row) => row.ledgerOpenedOn !== null && fromDateColumn(row.ledgerOpenedOn) <= today)
      .map((row) => row.id);
    const ledgerSeats = await this.ledger.seatsOnOfLines(openedIds, today, tx);

    const subIds = new Set<string>();
    for (const row of serving) {
      subIds.add(row.subscription.id);
      const opened = row.ledgerOpenedOn !== null && fromDateColumn(row.ledgerOpenedOn) <= today;
      const entry: PoolSubscription = {
        subscriptionId: row.subscription.id,
        workspaceId: row.subscription.workspaceId,
        subscriptionLineId: row.id,
        lineCreatedAt: row.createdAt,
        purchasedQuantity: opened ? (ledgerSeats.get(row.id) ?? 0) : row.subscription.purchasedQuantity,
        isPrimaryForPlan: row.subscription.isPrimaryForPlan,
      };
      grantable.set(row.planId, [...(grantable.get(row.planId) ?? []), entry]);
    }

    return subIds;
  }

  /** Which of these subscriptions a later period continues (`renewed_from_id`): they are no longer the period that runs. One statement. */
  async idsWithSuccessor(ids: readonly string[]): Promise<ReadonlySet<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.prisma.subscription.findMany({
      where: { renewedFromId: { in: [...ids] } },
      select: { renewedFromId: true },
    });

    return new Set(rows.flatMap((row) => (row.renewedFromId === null ? [] : [row.renewedFromId])));
  }

  /**
   * One page of the plans that give out seats (K2) or keys (K4), each with what a grant can take from on `today`: for a K2 plan the shared pool
   * of the plan as a grant reads it (active, not taken over by a later period, not ended, a next period recorded ahead of its start counted with
   * the one it continues, `withoutPeriodsAhead`); for a K4 plan its lots, each as an entry of the id of the lot with the licenses it bought. A plan
   * of personal accounts (K1) has no subscription and is not listed. A plan with nothing to take from is not listed, and with an IT Admin named
   * only what that person answers for counts, so the plans of the others do not appear. By application, plan then id, and the total for the same filter, from one snapshot.
   */
  async pageStockPlans(filter: StockPlanFilter): Promise<StockPlanPage> {
    const { where, lots } = stockPlanWhere(filter);

    return this.prisma.$transaction(
      async (tx) => {
        const rows = await tx.plan.findMany({
          where,
          select: {
            id: true,
            name: true,
            provisioningType: true,
            keyBinding: true,
            application: { select: { id: true, name: true, logoUrl: true } },
            licenseLots: { where: lots, select: { id: true, licenseCount: true }, orderBy: { id: 'asc' } },
          },
          orderBy: [{ application: { normalizedName: 'asc' } }, { normalizedName: 'asc' }, { id: 'asc' }],
          skip: filter.skip,
          take: filter.take,
        });
        const k2PlanIds = rows.filter((row) => row.provisioningType === 'K2').map((row) => row.id);
        const k2Sources = await this.findGrantableOfPlans(
          k2PlanIds,
          filter.today,
          tx,
          filter.responsibleItAdminEmployeeId,
        );

        return {
          items: rows.map((row) => stockPlanOf(row, k2Sources.get(row.id) ?? [])),
          total: await tx.plan.count({ where }),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * The subscriptions that grant seats on `day`: active, not taken over by a later period on `day` (`notTakenOverOn`, the same reading
   * as the shared pool), not ended before `day`, and not a next period recorded ahead of its start (`withoutPeriodsAhead`). One statement, by id; the plan decides the rules (`PER_SEAT`, the kind of provisioning).
   */
  async grantingOn(day: BusinessDate, tx?: DbTx): Promise<RuleSubscription[]> {
    const rows = await (tx ?? this.prisma).subscription.findMany({
      where: {
        status: 'ACTIVE',
        AND: [notTakenOverOn(day), { OR: [{ endDate: null }, { endDate: { gte: toDateColumn(day) } }] }],
      },
      select: {
        id: true,
        planId: true,
        purchasedQuantity: true,
        renewedFromId: true,
        startDate: true,
        plan: { select: { applicationId: true, provisioningType: true, pricingModel: true } },
      },
      orderBy: { id: 'asc' },
    });

    return withoutPeriodsAhead(rows, day).map((row) => ({
      subscriptionId: row.id,
      planId: row.planId,
      applicationId: row.plan.applicationId,
      provisioningType: row.plan.provisioningType,
      pricingModel: row.plan.pricingModel,
      purchasedQuantity: row.purchasedQuantity,
    }));
  }
}
