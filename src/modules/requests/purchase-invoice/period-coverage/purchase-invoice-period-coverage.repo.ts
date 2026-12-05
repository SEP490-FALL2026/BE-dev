import { Injectable } from '@nestjs/common';
import { fromDateColumn } from '../../../../core/business-date';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { TermGrantFacts } from '../purchase-invoice.repo';

export interface SubscriptionPeriodInvoiceFact {
  serviceMonth: string;
  subscriptionLineIds: string[];
}

function requestLotsByRequestId(
  lots: readonly { id: string; purpose: string; requestId: string | null }[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const lot of lots) {
    if (lot.purpose === 'REQUEST' && lot.requestId !== null) {
      map.set(lot.requestId, [...(map.get(lot.requestId) ?? []), lot.id]);
    }
  }

  return map;
}

/** Reads purchase-invoice coverage rows from Postgres for period state evaluation (S2.1: F-2, F-3, K4 lots). */
@Injectable()
export class PurchaseInvoiceCoverageRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Non-returned period invoices (`seatPurchaseId: null`) of the given subscriptions, keyed by subscription id. */
  async subscriptionPeriodInvoices(
    subscriptionIds: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, SubscriptionPeriodInvoiceFact[]>> {
    const bySubscription = new Map<string, SubscriptionPeriodInvoiceFact[]>();
    if (subscriptionIds.length === 0) return bySubscription;
    const rows = await (tx ?? this.prisma).purchaseInvoice.findMany({
      where: {
        linkKind: 'SUBSCRIPTION',
        subscriptionId: { in: [...subscriptionIds] },
        seatPurchaseId: null,
        state: { not: 'RETURNED' },
      },
      select: { subscriptionId: true, serviceMonth: true, subscriptionLineIds: true },
    });
    for (const row of rows) {
      if (row.subscriptionId === null) continue;
      const list = bySubscription.get(row.subscriptionId) ?? [];
      list.push({
        serviceMonth: fromDateColumn(row.serviceMonth).slice(0, 7),
        subscriptionLineIds: [...row.subscriptionLineIds],
      });
      bySubscription.set(row.subscriptionId, list);
    }

    return bySubscription;
  }

  /** Lot ids covered by a non-returned `licenseLotId` invoice or (for `REQUEST` lots) a `REQUEST` invoice on `lot.requestId`. */
  async coveredLotIds(
    lots: readonly { id: string; purpose: string; requestId: string | null }[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    const covered = new Set<string>();
    if (lots.length === 0) return covered;
    const lotIds = lots.map((lot) => lot.id);
    const byRequest = requestLotsByRequestId(lots);
    const requestIds = [...byRequest.keys()];
    const rows = await (tx ?? this.prisma).purchaseInvoice.findMany({
      where: {
        state: { not: 'RETURNED' },
        OR: [
          { licenseLotId: { in: lotIds } },
          ...(requestIds.length > 0 ? [{ linkKind: 'REQUEST' as const, requestId: { in: requestIds } }] : []),
        ],
      },
      select: { licenseLotId: true, linkKind: true, requestId: true },
    });
    for (const row of rows) {
      if (row.licenseLotId !== null) covered.add(row.licenseLotId);
      if (row.linkKind === 'REQUEST' && row.requestId !== null) {
        for (const lotId of byRequest.get(row.requestId) ?? []) covered.add(lotId);
      }
    }

    return covered;
  }

  /** Completed access requests by id for `periodStates` lookup; missing or non-completed requests are absent. */
  async requestFactsByIds(requestIds: readonly string[], tx?: DbTx): Promise<Map<string, TermGrantFacts>> {
    const byId = new Map<string, TermGrantFacts>();
    if (requestIds.length === 0) return byId;
    const rows = await (tx ?? this.prisma).accessRequest.findMany({
      where: { id: { in: [...requestIds] }, state: 'COMPLETED' },
      select: { id: true, planId: true, departmentId: true, grantCompletedAt: true, termMonths: true },
    });
    for (const row of rows) {
      if (row.planId !== null && row.grantCompletedAt !== null && row.termMonths !== null) {
        byId.set(row.id, {
          id: row.id,
          planId: row.planId,
          departmentId: row.departmentId,
          grantCompletedAt: row.grantCompletedAt,
          termMonths: row.termMonths,
        });
      }
    }

    return byId;
  }
}
