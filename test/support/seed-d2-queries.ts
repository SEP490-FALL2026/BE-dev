import { businessDateAt } from '../../src/core/business-date';
import { TransferRevocationService } from '../../src/modules/personnel/transfer-effect/transfer-revocation.service';
import type { HttpTestApp } from './http-test-app';

/** VD A-27: verifies 2 PENDING, 2 REVOKING (with QUEUED TRANSFER tasks due D0), and 2 CLOSED transfers after first sweep. */
export async function queryVdA27TransferPhases(ctx: HttpTestApp): Promise<string[]> {
  await ctx.app.get(TransferRevocationService).sweep(new Date());
  const today = businessDateAt(new Date(), 'Asia/Ho_Chi_Minh');
  const issues: string[] = [];
  const { rows } = await ctx.sql.query<{ code: string; status: string; closed: boolean }>(
    `SELECT e.employee_code AS code, t.status::text, (t.closed_at IS NOT NULL) AS closed
       FROM department_transfers t JOIN employees e ON e.id = t.employee_id
      ORDER BY e.employee_code`,
  );
  const got = rows.map((r) => `${r.code}:${r.status}:${r.closed}`).join('|');
  const want =
    'NV-DES4:PENDING:false|NV-ENG3:PENDING:false|NV-ENG8:EFFECTIVE:false|NV-ENG9:EFFECTIVE:true|NV-ITO1:EFFECTIVE:false|NV-ITO2:EFFECTIVE:true';
  if (got !== want) issues.push(`phases: ${got}`);
  const { rows: dueRows } = await ctx.sql.query<{ code: string; due_on: string }>(
    `SELECT e.employee_code AS code, to_char(pt.due_on, 'YYYY-MM-DD') AS due_on
       FROM provisioning_tasks pt
       JOIN provisioning_task_reasons ptr ON ptr.task_id = pt.id AND ptr.source = 'TRANSFER'
       JOIN license_assignments la ON la.id = pt.assignment_id
       JOIN employees e ON e.id = la.employee_id
      WHERE pt.status = 'QUEUED'
      ORDER BY e.employee_code`,
  );
  const dueKey = dueRows.map((r) => `${r.code}:${r.due_on}`).join('|');
  if (dueKey !== `NV-ENG8:${today}|NV-ITO1:${today}`) issues.push(`due: ${dueKey}`);

  return issues;
}

/** B14 demo check: verifies NV-FIN1 ChatGPT recommendation is G4 REVIEW, 75 inactive days, otherAccountDays = 5, with OTHER_ACCOUNT. */
export async function queryB14Fin1DemoIssues(ctx: HttpTestApp): Promise<string[]> {
  const { rows } = await ctx.sql.query<{
    group: string;
    tier: string | null;
    state: string;
    inactive_days: number | null;
    other_account_days: number | null;
    labels: string[];
  }>(
    `SELECT r."group"::text, r.tier::text, r.state::text, r.inactive_days, r.other_account_days,
            ARRAY(SELECT jsonb_array_elements_text(r.evidence->'labels')) AS labels
       FROM ghost_seat_recommendations r
       JOIN employees e ON e.id = r.employee_id
       JOIN applications a ON a.id = r.application_id
      WHERE e.employee_code = 'NV-FIN1' AND a.name = 'ChatGPT'`,
  );
  if (rows.length !== 1) return [`count=${rows.length}`];
  const r = rows[0];
  const issues: string[] = [];
  if (r.group !== 'G4' || r.tier !== 'REVIEW' || r.state !== 'AWAITING_DECISION')
    issues.push(`shape=${r.group}/${r.tier}/${r.state}`);
  if (r.inactive_days !== 75 || r.other_account_days !== 5)
    issues.push(`days=${r.inactive_days}/${r.other_account_days}`);
  if (!r.labels.includes('P-05') || !r.labels.includes('OTHER_ACCOUNT')) issues.push(`labels=${r.labels.join(',')}`);

  return issues;
}
