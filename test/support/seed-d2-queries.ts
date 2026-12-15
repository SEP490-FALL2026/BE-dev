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
