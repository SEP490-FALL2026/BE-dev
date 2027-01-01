import type { HttpTestApp } from './http-test-app';

export interface DemoMapRequest {
  key: string;
  holder: string;
  plan: string;
  state: string;
}

const REQUEST_CELL = /^`(\[W8-[RG][0-9]+\])`\s*\(`(NV-[A-Z0-9]+)\s*·\s*([^`]+)`\)$/;
const SINGLE_STATE = /^`([A-Z][A-Z0-9_]+)`$/;

/**
 * Extracts every Request row from `DEMO-DATA-MAP.md`. Each Request must occupy its own table row with
 * `` `[W8-Rnn]` (`NV-xxx · <App> <Plan>`) `` in column 4 and a single backticked state in column 5.
 */
export function parseDemoMapRequests(markdown: string): DemoMapRequest[] {
  const rows: DemoMapRequest[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 5) continue;
    const req = REQUEST_CELL.exec(cells[3]);
    const st = SINGLE_STATE.exec(cells[4]);
    if (!req || !st) continue;
    rows.push({ key: req[1], holder: req[2], plan: req[3].trim(), state: st[1] });
  }
  return rows;
}

export function demoMapRequestMismatches(rows: readonly DemoMapRequest[], actual: readonly DemoMapRequest[]): string[] {
  const byKey = new Map(actual.map((row) => [row.key, row]));
  const mismatches: string[] = [];
  for (const expected of rows) {
    const found = byKey.get(expected.key);
    if (!found) {
      mismatches.push(`request ${expected.key}: missing in DB`);
      continue;
    }
    const diffs: string[] = [];
    if (found.holder !== expected.holder) diffs.push(`holder expected ${expected.holder}, got ${found.holder}`);
    if (found.plan !== expected.plan) diffs.push(`plan expected "${expected.plan}", got "${found.plan}"`);
    if (found.state !== expected.state) diffs.push(`state expected ${expected.state}, got ${found.state}`);
    if (diffs.length > 0) mismatches.push(`request ${expected.key}: ${diffs.join('; ')}`);
  }
  return mismatches;
}

export async function queryDemoMapRequests(ctx: HttpTestApp): Promise<DemoMapRequest[]> {
  const { rows } = await ctx.sql.query<{ key: string; holder: string; plan: string; state: string }>(
    `SELECT substring(r.business_reason from '^(\\[W8-[RG][0-9]+\\])') AS key,
            e.employee_code AS holder,
            a.name || ' ' || p.name AS plan,
            r.state::text AS state
       FROM access_requests r
       JOIN access_request_beneficiaries b ON b.request_id = r.id
       JOIN employees e ON e.id = b.employee_id
       JOIN plans p ON p.id = r.plan_id
       JOIN applications a ON a.id = p.application_id
      WHERE r.business_reason ~ '^\\[W8-[RG][0-9]+\\]'`,
  );
  return rows;
}

export interface DemoMapLotKeyCount {
  plan: string;
  status: string;
  count: number;
}

const PLAN_OF_LOT_MENTION = (text: string): string | null => {
  if (/m365-office-stock|Office Home & Business 2024/i.test(text)) return 'Office Home & Business 2024';
  if (/m365-visio-stock|Visio/i.test(text)) return 'Visio Standard 2024';
  return null;
};

/** Parses the K4 stock row in `DEMO-DATA-MAP.md` into `(plan, status, count)` expectations for `VD-7A5` (A3). */
export function parseDemoMapLotKeys(markdown: string): DemoMapLotKeyCount[] {
  const out: DemoMapLotKeyCount[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 5 || !cells[3].includes('m365-office-stock')) continue;
    const defaultPlan = PLAN_OF_LOT_MENTION(cells[3]);
    for (const part of cells[4].split(';')) {
      const plan = PLAN_OF_LOT_MENTION(part) ?? defaultPlan;
      if (!plan) continue;
      for (const match of part.matchAll(/`([A-Z_]+)`\s*\((?:≥\s*)?(\d+)\)/g)) {
        out.push({ plan, status: match[1], count: Number(match[2]) });
      }
    }
  }
  return out;
}

export function demoMapLotKeyMismatches(
  declared: readonly DemoMapLotKeyCount[],
  actual: readonly DemoMapLotKeyCount[],
): string[] {
  const mismatches: string[] = [];
  if (declared.length < 2) {
    mismatches.push(`DEMO-DATA-MAP K4 stock row parsed only ${declared.length} entries (expected >= 2)`);
  }
  const actualMap = new Map(actual.map((row) => [`${row.plan}:${row.status}`, row.count]));
  const declaredMap = new Map(declared.map((row) => [`${row.plan}:${row.status}`, row.count]));
  for (const row of declared) {
    const got = actualMap.get(`${row.plan}:${row.status}`) ?? 0;
    if (got !== row.count) mismatches.push(`K4 ${row.plan} ${row.status}: map=${row.count}, DB=${got}`);
  }
  for (const row of actual) {
    if (!declaredMap.has(`${row.plan}:${row.status}`)) {
      mismatches.push(`K4 ${row.plan} ${row.status}: missing in map (DB=${row.count})`);
    }
  }
  return mismatches;
}

export async function queryDemoMapLotKeys(ctx: HttpTestApp): Promise<DemoMapLotKeyCount[]> {
  const { rows } = await ctx.sql.query<{ plan: string; status: string; count: number }>(
    `SELECT p.name AS plan, lk.status::text AS status, count(*)::int AS count
       FROM license_keys lk
       JOIN license_lots ll ON ll.id = lk.license_lot_id
       JOIN plans p ON p.id = ll.plan_id
      WHERE p.name IN ('Office Home & Business 2024', 'Visio Standard 2024')
      GROUP BY p.name, lk.status
      ORDER BY p.name, lk.status`,
  );
  return rows;
}
