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
