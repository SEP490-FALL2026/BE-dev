import { assignmentIdOf, importSeats } from './builders/seat.builder';
import type { ProvisioningHarness } from './provisioning-harness';

/** Finds the assignment on the preview's resolved target; a legacy K1 subscription resolves to its plan. */
export async function grantedSeat(
  h: ProvisioningHarness,
  target: { subscriptionId?: string; planId?: string },
  code: string,
  grantedOn = '2026-01-05',
  expectedEndDate?: string,
): Promise<string> {
  const existing = await h.ctx.sql.query<{ id: string }>(
    'SELECT id FROM employees WHERE organization_id = $1 AND employee_code = $2',
    [h.seed.organizationId, code],
  );
  const employeeId = existing.rows[0]?.id ?? (await h.person(code));
  const preview = await importSeats(
    h.ctx,
    h.it1.accessToken,
    target,
    h.file([
      {
        employee_code: code,
        account_identifier: `${code.toLowerCase()}@acme.vn`,
        granted_on: grantedOn,
        ...(expectedEndDate ? { expected_end_date: expectedEndDate } : {}),
      },
    ]),
  );
  const resolved: Record<string, string> = preview.target.subscriptionId
    ? { subscriptionId: preview.target.subscriptionId }
    : { planId: preview.target.planId };
  const id = await assignmentIdOf(h.ctx, { ...resolved, employeeId }, employeeId);
  if (!id) throw new Error(`no seat of ${code} after baseline import ${preview.id}`);

  return id;
}
