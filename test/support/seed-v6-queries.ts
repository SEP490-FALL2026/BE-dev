import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { businessDateAt } from '../../src/core/business-date';
import { addMonths } from '../../src/cli/seed/demo-dates';
import { addWorkingDays } from '../../src/core/working-days';
import { SHARED_DEMO_V5 } from '../../src/cli/seed/fixture/shared-demo-v5';
import { expectedOf } from '../../src/cli/seed/steps/budget-targets';
import { purchasedQuantityOf, subscriptionStartDate } from '../../src/cli/seed/steps/catalog.steps';
import { extractPdfText } from '../../src/cli/seed/steps/pdf-builders';
import type { SeedStorage } from './flows/seed-storage';
import type { HttpTestApp } from './http-test-app';

type GetJson = <T>(path: string) => Promise<T>;

async function expectHistoricalInvoices(ctx: HttpTestApp): Promise<void> {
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
  expect(rows).toEqual(expected.sort((a, b) => a.number.localeCompare(b.number)));
}

export async function expectHistoricalSpend(ctx: HttpTestApp, year: number): Promise<void> {
  await expectHistoricalInvoices(ctx);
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
  expect(rows).toEqual(
    ['DES', 'FIN'].map((code) => ({
      code,
      spent: expectedOf(SHARED_DEMO_V5, code, today).spentThrough.toString(),
    })),
  );
}

export async function queryVd2NextYear(ctx: HttpTestApp, year: number) {
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const { rows } = await ctx.sql.query<{ dept_code: string; annual_minor: string; base_minor: string }>(
    `WITH active_paid AS (
       SELECT d.code AS dept_code,
              COALESCE(
                SUM(
                  CASE
                    WHEN p.provisioning_type = 'K2' THEN sl.monthly_unit_price_minor * 12
                    WHEN p.provisioning_type = 'K1' THEN p.reference_price_minor * 12
                    ELSE 0
                  END
                ),
                0
              ) AS annual_minor
         FROM departments d
         LEFT JOIN license_assignments la
           ON la.owning_department_id = d.id
          AND (la.valid_until IS NULL OR la.valid_until > $1::date)
         LEFT JOIN plans p
           ON p.id = la.plan_id
          AND p.provisioning_type IN ('K1', 'K2')
         LEFT JOIN subscription_lines sl
           ON sl.subscription_id = la.subscription_id
          AND sl.plan_id = la.plan_id
        WHERE d.status = 'ACTIVE'
        GROUP BY d.code
     )
     SELECT ap.dept_code, ap.annual_minor::text, v.base_minor::text
       FROM active_paid ap
       JOIN cost_centers cc ON cc.code = 'CC-' || ap.dept_code
       JOIN budget_versions v ON v.cost_center_id = cc.id AND v.year = $2
      ORDER BY ap.dept_code`,
    [today, year + 1],
  );
  return rows.map((row) => {
    const annual = Number(row.annual_minor);
    return {
      dept: row.dept_code,
      annual,
      expectedBase: Math.ceil((annual * 1.1) / 1000) * 1000,
      actualBase: Number(row.base_minor),
    };
  });
}

export async function queryVd12Ceilings(ctx: HttpTestApp, getJson: GetJson, year: number) {
  const results: Array<{
    year: number;
    ceiling: number;
    poolReserve: number;
    allocated: number;
    poolSpent: number | null;
  }> = [];
  for (const targetYear of [year, year + 1]) {
    const { rows: cycles } = await ctx.sql.query<{ annual_ceiling_minor: string; shared_pool_reserve_minor: string }>(
      `SELECT annual_ceiling_minor::text, shared_pool_reserve_minor::text FROM budget_cycles WHERE year = $1`,
      [targetYear],
    );
    const { rows: alloc } = await ctx.sql.query<{ allocated_minor: string }>(
      `SELECT COALESCE(SUM(base_minor + reserve_minor), 0)::text AS allocated_minor FROM budget_versions WHERE year = $1`,
      [targetYear],
    );
    const poolSpent =
      targetYear === year
        ? Number(
            (await getJson<{ sharedPoolUnallocated: { amount: string } | null }>(`/budgets/summary?year=${targetYear}`))
              .sharedPoolUnallocated?.amount ?? 0,
          )
        : null;
    results.push({
      year: targetYear,
      ceiling: Number(cycles[0]?.annual_ceiling_minor ?? 0),
      poolReserve: Number(cycles[0]?.shared_pool_reserve_minor ?? 0),
      allocated: Number(alloc[0]?.allocated_minor ?? 0),
      poolSpent,
    });
  }
  return results;
}

function parseReadmePricingRows() {
  const readme = readFileSync(join(__dirname, '../../src/cli/seed/fixture/shared-demo-v5/README.md'), 'utf8');
  return readme
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| ') && line.split('|')[1]?.includes(' · ') && !line.includes('Ứng dụng · Gói'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

export async function queryVd13PricingCheck(ctx: HttpTestApp) {
  const byLabel = new Map(
    parseReadmePricingRows().map((cells) => [
      cells[0],
      { billingPeriod: cells[4], url: cells[9], accessedOn: cells[10] },
    ]),
  );
  const { rows: usedPlans } = await ctx.sql.query<{ app_name: string; plan_name: string }>(
    `SELECT DISTINCT a.name AS app_name, p.name AS plan_name
       FROM plans p
       JOIN applications a ON a.id = p.application_id
      WHERE EXISTS (SELECT 1 FROM subscription_lines sl WHERE sl.plan_id = p.id)
         OR EXISTS (SELECT 1 FROM license_assignments la WHERE la.plan_id = p.id)
      ORDER BY a.name, p.name`,
  );
  return usedPlans.map((row) => {
    const label = `${row.app_name} · ${row.plan_name}`;
    return { label, entry: byLabel.get(label) };
  });
}

export async function queryVd14MultiLineSubs(ctx: HttpTestApp, seedStorage: SeedStorage) {
  const { rows: multiSubs } = await ctx.sql.query<{
    subscription_id: string;
    app_name: string;
    plan_names: string[];
    prices: string[];
  }>(
    `SELECT sl.subscription_id,
            a.name AS app_name,
            array_agg(p.name ORDER BY sl.monthly_unit_price_minor) AS plan_names,
            array_agg(sl.monthly_unit_price_minor::text ORDER BY sl.monthly_unit_price_minor) AS prices
       FROM subscription_lines sl
       JOIN plans p ON p.id = sl.plan_id
       JOIN applications a ON a.id = p.application_id
      GROUP BY sl.subscription_id, a.name
     HAVING count(DISTINCT sl.plan_id) >= 2
      ORDER BY a.name`,
  );
  const out: Array<{ appName: string; distinctPrices: number; missingInPdf: string[] }> = [];
  for (const sub of multiSubs) {
    const { rows: invs } = await ctx.sql.query<{ line_count: number; storage_key: string }>(
      `SELECT coalesce(array_length(i.subscription_line_ids, 1), 0)::int AS line_count,
              COALESCE(d.final_object_key, d.object_key) AS storage_key
         FROM purchase_invoices i
         JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
         JOIN document_attachments d ON d.id = pid.document_id
        WHERE i.subscription_id = $1`,
      [sub.subscription_id],
    );
    const multiInv = invs.find((inv) => inv.line_count >= 2);
    const pdfText = multiInv ? extractPdfText(seedStorage.storage.objects.get(multiInv.storage_key)!.content!) : '';
    out.push({
      appName: sub.app_name,
      distinctPrices: new Set(sub.prices).size,
      missingInPdf: multiInv ? sub.plan_names.filter((name) => !pdfText.includes(name)) : ['NO_MULTI_LINE_INVOICE'],
    });
  }
  return out;
}

export async function queryVd15BadMilestones(ctx: HttpTestApp) {
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const minOpen = addWorkingDays(today, 3, new Set());
  const { rows } = await ctx.sql.query<{ source: string; milestone: string }>(
    `SELECT 'budget_cycle.submission' AS source, to_char(submission_deadline, 'YYYY-MM-DD') AS milestone
       FROM budget_cycles
      WHERE submission_deadline >= $1::date AND submission_deadline < $2::date
     UNION ALL
     SELECT 'budget_cycle.decision', to_char(decision_deadline, 'YYYY-MM-DD')
       FROM budget_cycles
      WHERE decision_deadline >= $1::date AND decision_deadline < $2::date
     UNION ALL
     SELECT 'transfer.effective', to_char(effective_on, 'YYYY-MM-DD')
       FROM department_transfers
      WHERE status = 'PENDING' AND effective_on >= $1::date AND effective_on < $2::date
     UNION ALL
     SELECT 'offboarding.last_working_day', to_char(last_working_day, 'YYYY-MM-DD')
       FROM offboarding_cases
      WHERE state = 'HANDING_OVER' AND last_working_day >= $1::date AND last_working_day < $2::date`,
    [today, minOpen],
  );
  return rows;
}

export async function queryVd16DemoMapMismatches(ctx: HttpTestApp): Promise<string[]> {
  const mismatches: string[] = [];
  const mapDoc = readFileSync(join(__dirname, '../../src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md'), 'utf8');
  for (const ref of [
    '[W8-R06]',
    '[W8-R14]',
    '[W8-R22]',
    '[W8-R24]',
    '[W8-R25]',
    '[W8-R34]',
    '[W8-R01]',
    '[W8-R21]',
    '[W8-R55]',
    '[W8-R56]',
    '[W8-R57]',
    'NV-ENG6',
    'NV-ENG4',
    'NV-ITA3',
    'NV-DES4',
    'NV-ITO1',
    'NV-ENG5',
    'NV-FINH',
    'W8-INV-04',
    'W8-INV-05',
    'W9-INV-13',
    'W9-INV-16',
  ]) {
    if (!mapDoc.includes(ref)) mismatches.push(`DEMO-DATA-MAP missing ${ref}`);
  }
  const reqs: Array<[string, string]> = [
    ['[W8-R06]', 'PENDING'],
    ['[W8-R14]', 'AWAITING_SPEND_SUBMISSION'],
    ['[W8-R22]', 'AWAITING_SPEND_DECISION'],
    ['[W8-R24]', 'AWAITING_EXECUTION'],
    ['[W8-R25]', 'AWAITING_EXECUTION'],
    ['[W8-R34]', 'COMPLETED'],
    ['[W8-R01]', 'AWAITING_REQUESTER_REVISION'],
    ['[W8-R21]', 'AWAITING_SPEND_DECISION'],
    ['[W8-R55]', 'COMPLETED'],
    ['[W8-R56]', 'COMPLETED'],
    ['[W8-R57]', 'COMPLETED'],
  ];
  for (const [marker, expected] of reqs) {
    const { rows } = await ctx.sql.query<{ state: string }>(
      `SELECT state::text FROM access_requests WHERE business_reason LIKE $1`,
      [`${marker}%`],
    );
    if (rows.length !== 1 || rows[0].state !== expected) {
      mismatches.push(`request ${marker}: expected ${expected}, got ${rows.map((r) => r.state).join(',')}`);
    }
  }
  const { rows: off } = await ctx.sql.query<{ code: string; state: string; closed: boolean }>(
    `SELECT e.employee_code AS code, o.state::text, (o.closed_at IS NOT NULL) AS closed
       FROM offboarding_cases o JOIN employees e ON e.id = o.employee_id
      WHERE e.employee_code IN ('NV-ENG6', 'NV-ENG4', 'NV-ITA3', 'NV-ENG7', 'NV-DES5')
      ORDER BY e.employee_code`,
  );
  const offKey = off.map((r) => `${r.code}:${r.state}:${r.closed}`).join('|');
  const wantOff =
    'NV-DES5:LEFT:true|NV-ENG4:LEFT:false|NV-ENG6:LEFT:false|NV-ENG7:LEFT:true|NV-ITA3:HANDING_OVER:false';
  if (offKey !== wantOff) mismatches.push(`offboardings: ${offKey}`);

  const { rows: tr } = await ctx.sql.query<{ code: string; status: string; closed: boolean }>(
    `SELECT e.employee_code AS code, t.status::text, (t.closed_at IS NOT NULL) AS closed FROM department_transfers t
       JOIN employees e ON e.id = t.employee_id
      WHERE e.employee_code IN ('NV-DES4', 'NV-ENG3', 'NV-ENG8', 'NV-ENG9', 'NV-ITO1', 'NV-ITO2')
      ORDER BY e.employee_code`,
  );
  const trKey = tr.map((r) => `${r.code}:${r.status}:${r.closed}`).join('|');
  const wantTrPrefix =
    'NV-DES4:PENDING:false|NV-ENG3:PENDING:false|NV-ENG8:EFFECTIVE:false|NV-ENG9:EFFECTIVE:true|NV-ITO1:EFFECTIVE:false|NV-ITO2:EFFECTIVE:';
  if (trKey !== `${wantTrPrefix}false` && trKey !== `${wantTrPrefix}true`) {
    mismatches.push(`transfers: ${trKey}`);
  }

  const { rows: recs } = await ctx.sql.query<{ code: string; app: string; state: string }>(
    `SELECT e.employee_code AS code, a.name AS app, r.state::text
       FROM ghost_seat_recommendations r
       JOIN license_assignments la ON la.id = r.assignment_id
       JOIN employees e ON e.id = la.employee_id
       JOIN plans p ON p.id = la.plan_id
       JOIN applications a ON a.id = p.application_id
      WHERE (e.employee_code = 'NV-ENG5' AND a.name = 'Jira')
         OR (e.employee_code = 'NV-FINH' AND a.name = 'Figma')
         OR (e.employee_code = 'NV-DESH' AND a.name = 'Microsoft 365')
         OR (e.employee_code = 'NV-FIN1' AND a.name = 'Jira')
      ORDER BY e.employee_code, a.name`,
  );
  const recKey = recs.map((r) => `${r.code}:${r.app}:${r.state}`).join('|');
  const wantRec =
    'NV-DESH:Microsoft 365:CLOSED|NV-ENG5:Jira:AWAITING_DECISION|NV-FIN1:Jira:CLOSED|NV-FINH:Figma:RECLAIM_DECIDED';
  if (recKey !== wantRec) mismatches.push(`recs: ${recKey}`);

  const { rows: invs } = await ctx.sql.query<{ number: string; state: string }>(
    `SELECT number, state::text FROM purchase_invoices
      WHERE number IN ('W8-INV-04', 'W8-INV-05', 'W9-INV-11', 'W9-INV-12', 'W9-INV-13', 'W9-INV-16')
      ORDER BY number`,
  );
  const invKey = invs.map((r) => `${r.number}:${r.state}`).join('|');
  const wantInv =
    'W8-INV-04:SUBMITTED|W8-INV-05:SUBMITTED|W9-INV-11:SUBMITTED|W9-INV-12:SUBMITTED|W9-INV-13:CONFIRMED|W9-INV-16:CONFIRMED';
  if (invKey !== wantInv) mismatches.push(`invoices: ${invKey}`);

  return mismatches;
}

export async function queryVd45InvoicePdfs(ctx: HttpTestApp, seedStorage: SeedStorage) {
  const { rows } = await ctx.sql.query<{
    number: string;
    quantity: number;
    net_minor: string;
    storage_key: string;
    app_name: string | null;
  }>(
    `SELECT i.number, i.quantity, i.net_minor::text, COALESCE(d.final_object_key, d.object_key) AS storage_key,
            COALESCE(a_sub.name, a_lot.name, a_req.name) AS app_name
       FROM purchase_invoices i
       JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
       JOIN document_attachments d ON d.id = pid.document_id
       LEFT JOIN subscriptions s ON s.id = i.subscription_id
       LEFT JOIN plans p_sub ON p_sub.id = s.plan_id
       LEFT JOIN applications a_sub ON a_sub.id = p_sub.application_id
       LEFT JOIN license_lots l ON l.id = i.license_lot_id
       LEFT JOIN plans p_lot ON p_lot.id = l.plan_id
       LEFT JOIN applications a_lot ON a_lot.id = p_lot.application_id
       LEFT JOIN access_requests r ON r.id = i.request_id
       LEFT JOIN plans p_req ON p_req.id = r.plan_id
       LEFT JOIN applications a_req ON a_req.id = p_req.application_id
      WHERE i.state IN ('CONFIRMED', 'SUBMITTED') OR i.number = 'W8-INV-08'
      ORDER BY i.number`,
  );
  return rows.map((row) => ({
    ...row,
    text: extractPdfText(seedStorage.storage.objects.get(row.storage_key)!.content!),
  }));
}

export async function queryVd7ClaudeTeam(ctx: HttpTestApp, seedStorage: SeedStorage) {
  const { rows: lines } = await ctx.sql.query<{
    subscription_id: string;
    workspace_id: string;
    price: string;
  }>(
    `SELECT sl.subscription_id, sl.workspace_id, sl.monthly_unit_price_minor::text AS price
       FROM subscription_lines sl
       JOIN plans p ON p.id = sl.plan_id
       JOIN applications a ON a.id = p.application_id
      WHERE a.name = 'Claude'
      ORDER BY sl.monthly_unit_price_minor`,
  );
  const { rows: claudeInvs } = await ctx.sql.query<{ line_count: number; storage_key: string }>(
    `SELECT coalesce(array_length(i.subscription_line_ids, 1), 0)::int AS line_count,
            COALESCE(d.final_object_key, d.object_key) AS storage_key
       FROM purchase_invoices i
       JOIN purchase_invoice_documents pid ON pid.purchase_invoice_id = i.id
       JOIN document_attachments d ON d.id = pid.document_id
      WHERE i.subscription_id = $1`,
    [lines[0]?.subscription_id ?? ''],
  );
  const twoLine = claudeInvs.find((inv) => inv.line_count === 2);
  const pdfText = twoLine ? extractPdfText(seedStorage.storage.objects.get(twoLine.storage_key)!.content!) : '';
  return { lines, hasTwoLineInvoice: Boolean(twoLine), pdfText };
}

export async function queryVd1718TierNaming(ctx: HttpTestApp): Promise<string[]> {
  const issues: string[] = [];
  const parsed = parseReadmePricingRows();
  const byLabel = new Map(parsed.map((c) => [c[0], { tier: c[1], seatType: c[2] }]));
  const readmeCounts = new Map<string, number>();
  for (const c of parsed) {
    const app = c[0].split(' · ')[0];
    readmeCounts.set(app, (readmeCounts.get(app) ?? 0) + 1);
  }
  const { rows: dbCounts } = await ctx.sql.query<{ name: string; n: number }>(
    `SELECT a.name, count(p.id)::int AS n FROM applications a JOIN plans p ON p.application_id = a.id
      WHERE a.retired_at IS NULL GROUP BY a.name`,
  );
  for (const row of dbCounts) {
    if (readmeCounts.get(row.name) !== row.n) {
      issues.push(`plan count mismatch for ${row.name}: DB=${row.n} README=${readmeCounts.get(row.name) ?? 0}`);
    }
  }
  const { rows: multiSubs } = await ctx.sql.query<{ app_name: string; plan_names: string[] }>(
    `SELECT a.name AS app_name, array_agg(p.name ORDER BY p.name) AS plan_names
       FROM subscription_lines sl
       JOIN plans p ON p.id = sl.plan_id
       JOIN applications a ON a.id = p.application_id
      GROUP BY sl.subscription_id, a.name
     HAVING count(DISTINCT sl.plan_id) >= 2`,
  );
  for (const sub of multiSubs) {
    const tiers = new Set<string>();
    for (const planName of sub.plan_names) {
      const entry = byLabel.get(`${sub.app_name} · ${planName}`);
      if (!entry) {
        issues.push(`missing in README: ${sub.app_name} · ${planName}`);
      } else {
        tiers.add(entry.tier);
        if (entry.seatType !== '—' && planName !== `${entry.tier} (${entry.seatType})`) {
          issues.push(`bad seat-type name: ${sub.app_name} · ${planName}`);
        }
      }
    }
    if (tiers.size !== 1) issues.push(`mixed tiers in ${sub.app_name}: ${[...tiers].join(',')}`);
  }
  return issues;
}
