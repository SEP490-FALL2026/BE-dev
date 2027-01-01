import { businessDateAt } from '../../src/core/business-date';
import { addMonths } from '../../src/cli/seed/demo-dates';
import { SHARED_DEMO_V5 } from '../../src/cli/seed/fixture/shared-demo-v5';
import { expectedOf, lastClosedMonth } from '../../src/cli/seed/steps/budget-targets';
import { purchasedQuantityOf, subscriptionStartDate } from '../../src/cli/seed/steps/catalog.steps';
import type { HttpTestApp } from './http-test-app';

async function historicalInvoicesOf(ctx: HttpTestApp) {
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const fixture = SHARED_DEMO_V5;
  const { rows } = await ctx.sql.query<{
    number: string;
    state: string;
    amount: string;
    period: string;
    signed: boolean;
  }>(
    `SELECT number, state::text, net_minor::text AS amount, service_month::text AS period,
            invoice_id IS NOT NULL AND reconciliation_snapshot IS NOT NULL AS signed
       FROM purchase_invoices WHERE number LIKE 'L98-HIST-%' ORDER BY number`,
  );
  const expected = fixture.subscriptions
    .filter((sub) => ['canva', 'chatgpt', 'figma', 'google-workspace', 'm365'].includes(sub.key))
    .flatMap((sub) => {
      const start = subscriptionStartDate({ today }, sub);
      const amount = sub.lines
        ? sub.lines.reduce((sum, line) => sum + BigInt(line.monthlyUnitPrice.amount) * BigInt(line.quantity ?? 1), 0n)
        : BigInt(sub.unitPrice!.amount) * BigInt(purchasedQuantityOf({ fixture }, sub));
      const offsets = ['chatgpt', 'google-workspace'].includes(sub.key) ? [-3] : [-3, -2];
      return offsets
        .map((offset) => addMonths(`${today.slice(0, 7)}-01`, offset))
        .filter((period) => period.slice(0, 7) >= start.slice(0, 7))
        .map((period) => ({
          number: `L98-HIST-${sub.key.toUpperCase()}-${period.slice(0, 7).replace('-', '')}`,
          state: 'CONFIRMED',
          amount: amount.toString(),
          period,
          signed: true,
        }));
    });
  return { actual: rows, expected: expected.sort((a, b) => a.number.localeCompare(b.number)) };
}

export async function historicalSpendOf(ctx: HttpTestApp, year: number) {
  const invoices = await historicalInvoicesOf(ctx);
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const { rows } = await ctx.sql.query<{ code: string; spent: string }>(
    `SELECT d.code, COALESCE(SUM(s.amount_minor), 0)::text AS spent
       FROM departments d
       LEFT JOIN seat_month_charges s
         ON s.department_id = d.id AND s.month >= $1::date AND s.month < $2::date
      WHERE d.code IN ('DES', 'FIN')
      GROUP BY d.code ORDER BY d.code`,
    [`${year}-01-01`, `${today.slice(0, 7)}-01`],
  );
  const expectedCharges = ['DES', 'FIN'].map((code) => ({
    code,
    spent: expectedOf(SHARED_DEMO_V5, code, today).spentThrough.toString(),
  }));
  return {
    actual: { charges: rows, invoices: invoices.actual },
    expected: { charges: expectedCharges, invoices: invoices.expected },
  };
}

/** Current-year seat-month spend summary for VD-7A3 (handles both January zero-closed and Feb+ closed months). */
export async function currentYearSpendSummary(ctx: HttpTestApp, year: number) {
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const closedMonth = lastClosedMonth(today);
  const { rows: totalRows } = await ctx.sql.query<{ total: string }>(
    `SELECT COALESCE(SUM(amount_minor), 0)::text AS total
       FROM seat_month_charges
      WHERE month >= $1::date AND month < $2::date`,
    [`${year}-01-01`, `${year + 1}-01-01`],
  );
  const lastClosed =
    closedMonth >= 1
      ? Number(
          (
            await ctx.sql.query<{ n: string }>(
              `SELECT count(DISTINCT department_id) AS n
                 FROM seat_month_charges
                WHERE month = $1::date AND amount_minor > 0`,
              [`${year}-${String(closedMonth).padStart(2, '0')}-01`],
            )
          ).rows[0].n,
        )
      : 0;
  return { closedMonth, totalSpent: Number(totalRows[0].total), lastClosedNonZeroDepartments: lastClosed };
}
