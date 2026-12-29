import { randomUUID } from 'node:crypto';
import type { HttpTestApp } from '../http-test-app';

/*
 * Builds fixtures for older data the routes now refuse. A K1 pool is a subscription. A complete K4 purchase still used by legacy tests has
 * an opening lot carrying the subscription id, just as the migration linked them. Current K4 tests use a lot directly.
 */

interface LegacyBody {
  planId: string;
  kind: 'TERM' | 'PERPETUAL';
  purchasedQuantity?: number;
  unitPrice?: { amount: string; currency: string };
  monthlyUnitPrice?: { amount: string; currency: string };
  billingCycle?: 'MONTHLY' | 'ANNUAL';
  commitmentTermMonths?: number;
  startDate?: string;
  endDate?: string;
  renewalDate?: string;
  responsibleItAdminEmployeeId?: string;
}

/** Whether the service would refuse this declaration since W3-27: a purchase made once, or a plan of personal accounts. */
export async function isRetiredDeclaration(ctx: HttpTestApp, body: object): Promise<boolean> {
  const { planId, kind } = body as { planId?: string; kind?: string };
  if (kind === 'PERPETUAL') return true;
  if (!planId) return false;
  const plan = await ctx.sql.query<{ provisioning_type: string }>(
    `SELECT provisioning_type::text FROM plans WHERE id = $1`,
    [planId],
  );

  return plan.rows[0]?.provisioning_type === 'K1';
}

/** Writes the subscription as the declaration would have: complete (active, with its price) when it names a price, a start and its cycle, a draft otherwise. */
export async function insertLegacySubscription(
  ctx: HttpTestApp,
  body: object,
  responsibleEmployeeId: string,
): Promise<string> {
  const input = body as LegacyBody;
  const plan = await ctx.sql.query<{ organization_id: string }>(`SELECT organization_id FROM plans WHERE id = $1`, [
    input.planId,
  ]);
  const organizationId = plan.rows[0].organization_id;
  const id = randomUUID();
  const perpetual = input.kind === 'PERPETUAL';
  const cycle = perpetual ? null : (input.billingCycle ?? null);
  const months = cycle === 'ANNUAL' ? 12 : 1;
  const unit = input.unitPrice ? BigInt(input.unitPrice.amount) : null;
  const monthly = input.monthlyUnitPrice
    ? BigInt(input.monthlyUnitPrice.amount)
    : unit !== null && !perpetual
      ? unit / BigInt(months)
      : null;
  const complete = unit !== null && input.startDate !== undefined && (perpetual || cycle !== null);
  if (!complete) {
    await ctx.sql.query(
      `INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, purchased_quantity, responsible_it_admin_employee_id, updated_at)
       VALUES ($1, $2, $3, $4::"SubscriptionKind", 'DRAFT'::"SubscriptionStatus", $5, $6, now())`,
      [
        id,
        organizationId,
        input.planId,
        input.kind,
        input.purchasedQuantity ?? null,
        input.responsibleItAdminEmployeeId ?? responsibleEmployeeId,
      ],
    );

    return id;
  }
  await ctx.sql.query(
    `WITH subscription AS (
       INSERT INTO subscriptions (id, organization_id, plan_id, kind, status, purchased_quantity, billing_cycle, commitment_term_months,
          start_date, end_date, renewal_date, responsible_it_admin_employee_id, unit_price_minor, unit_price_currency, price_recorded_on, price_rate,
          price_rate_date, price_rate_source, price_reporting_minor, price_reporting_currency, monthly_unit_price_minor, updated_at)
       VALUES ($1, $2, $3, $4::"SubscriptionKind", 'ACTIVE'::"SubscriptionStatus", $5, $6::"BillingCycle", $7, $8, $9, $10, $11, $12, 'VND', $8, 1.0, $8,
          'SAME_CURRENCY'::"PriceRateSource", $12, 'VND', $13, now())
       RETURNING id, organization_id, plan_id, start_date, purchased_quantity, unit_price_minor, responsible_it_admin_employee_id
     )
     INSERT INTO license_lots (id, organization_id, plan_id, purchased_on, license_count, unit_price_minor, purpose,
                               responsible_it_admin_employee_id, legacy_subscription_id, updated_at)
     SELECT s.id, s.organization_id, s.plan_id, s.start_date, GREATEST(COALESCE(s.purchased_quantity, 0), 1),
            s.unit_price_minor, 'OPENING', s.responsible_it_admin_employee_id, s.id, now()
       FROM subscription s JOIN plans p ON p.id = s.plan_id
      WHERE $14::boolean AND p.provisioning_type = 'K4' AND p.key_binding IS DISTINCT FROM 'DEVICE_BUNDLED'`,
    [
      id,
      organizationId,
      input.planId,
      input.kind,
      input.purchasedQuantity ?? null,
      cycle,
      perpetual ? null : (input.commitmentTermMonths ?? (cycle === 'ANNUAL' ? 12 : 1)),
      input.startDate,
      input.endDate ?? null,
      input.renewalDate ?? null,
      input.responsibleItAdminEmployeeId ?? responsibleEmployeeId,
      unit,
      monthly,
      perpetual,
    ],
  );

  return id;
}
