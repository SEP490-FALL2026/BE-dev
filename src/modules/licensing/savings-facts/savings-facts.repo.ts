import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

export interface PlanAmount {
  planId: string;
  amountMinor: bigint;
  currency: string;
  count: number;
}

export interface PlanCount {
  planId: string;
  count: number;
}

export interface SubscriptionReducedRow {
  subscriptionId: string;
  amountMinor: bigint;
  currency: string | null;
  positiveCount: number;
}

export interface CompletedRevocationByPlanSource {
  planId: string;
  revocationSource: string | null;
  count: number;
}

export interface CancelledRenewalRow {
  subscriptionId: string;
}

/**
 * Read-only aggregation of licensing-owned tables for the annual savings summary (SPEC R1).
 * Queries ONLY tables owned by `licensing` (`pool_grant_avoided_costs`, `subscription_renewals`, `provisioning_tasks`, `license_assignments`).
 */
@Injectable()
export class SavingsFactsRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Avoided purchases recorded from shared-pool grants whose `recorded_on` falls in `year`. */
  async avoidedByPlan(organizationId: string, year: number, tx?: DbTx): Promise<PlanAmount[]> {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{ plan_id: string; currency: string; total_minor: string; cnt: number }>
    >(Prisma.sql`
      SELECT plan_id::text, currency::text, sum(amount_minor)::text AS total_minor, count(*)::int AS cnt
        FROM pool_grant_avoided_costs
       WHERE organization_id = ${organizationId}::uuid
         AND recorded_on >= ${start}::date
         AND recorded_on <= ${end}::date
       GROUP BY plan_id, currency
       ORDER BY plan_id, currency`);

    return rows.map((row) => ({
      planId: row.plan_id,
      amountMinor: BigInt(row.total_minor),
      currency: row.currency.trim(),
      count: row.cnt,
    }));
  }

  /** Realised renewal seat reductions whose `realised_savings_recorded_at` falls in `year` (organization time zone). */
  async reducedBySubscription(
    organizationId: string,
    year: number,
    timeZone: string,
    tx?: DbTx,
  ): Promise<SubscriptionReducedRow[]> {
    const start = `${year}-01-01`;
    const nextStart = `${year + 1}-01-01`;
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{ subscription_id: string; currency: string | null; total_minor: string; positive_cnt: number }>
    >(Prisma.sql`
      SELECT subscription_id::text,
             realised_savings_currency::text AS currency,
             sum(realised_savings_minor)::text AS total_minor,
             count(*) FILTER (WHERE realised_savings_minor > 0)::int AS positive_cnt
        FROM subscription_renewals
       WHERE organization_id = ${organizationId}::uuid
         AND realised_savings_minor IS NOT NULL
         AND realised_savings_recorded_at >= (${start}::date::timestamp AT TIME ZONE ${timeZone})
         AND realised_savings_recorded_at < (${nextStart}::date::timestamp AT TIME ZONE ${timeZone})
       GROUP BY subscription_id, realised_savings_currency
       ORDER BY subscription_id, realised_savings_currency`);

    return rows.map((row) => ({
      subscriptionId: row.subscription_id,
      amountMinor: BigInt(row.total_minor),
      currency: row.currency ? row.currency.trim() : null,
      positiveCount: row.positive_cnt,
    }));
  }

  /** Subscriptions cancelled as decided without a successor period (`OUTCOME_RECORDED`, `AS_DECIDED`, `CANCEL`). */
  async cancelledRenewals(organizationId: string, tx?: DbTx): Promise<CancelledRenewalRow[]> {
    return (tx ?? this.prisma).subscriptionRenewal.findMany({
      where: {
        organizationId,
        state: 'OUTCOME_RECORDED',
        outcome: 'AS_DECIDED',
        decidedChoice: 'CANCEL',
        nextSubscriptionId: null,
      },
      select: { subscriptionId: true },
      distinct: ['subscriptionId'],
    });
  }

  /** Completed REVOKE tasks in `year` (organization time zone), grouped by assignment `plan_id` and `revocation_source`. */
  async completedRevocationsByPlanAndSource(
    organizationId: string,
    year: number,
    timeZone: string,
    tx?: DbTx,
  ): Promise<CompletedRevocationByPlanSource[]> {
    const start = `${year}-01-01`;
    const nextStart = `${year + 1}-01-01`;
    const rows = await (tx ?? this.prisma).$queryRaw<
      Array<{ plan_id: string; revocation_source: string | null; cnt: number }>
    >(Prisma.sql`
      SELECT a.plan_id::text, t.revocation_source::text, count(*)::int AS cnt
        FROM provisioning_tasks t
        JOIN license_assignments a ON a.id = t.assignment_id
       WHERE t.organization_id = ${organizationId}::uuid
         AND t.kind = 'REVOKE'
         AND t.status = 'COMPLETED'
         AND t.completed_at >= (${start}::date::timestamp AT TIME ZONE ${timeZone})
         AND t.completed_at < (${nextStart}::date::timestamp AT TIME ZONE ${timeZone})
       GROUP BY a.plan_id, t.revocation_source
       ORDER BY a.plan_id, t.revocation_source`);

    return rows.map((row) => ({
      planId: row.plan_id,
      revocationSource: row.revocation_source,
      count: row.cnt,
    }));
  }
}
