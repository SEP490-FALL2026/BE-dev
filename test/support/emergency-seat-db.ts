import type { Client } from 'pg';
import { lineWorld } from './w3-lines-world';

export const JAN_01 = '2027-01-01';
export const JAN_10 = '2027-01-10';
export const JAN_15 = '2027-01-15';
export const JAN_20 = '2027-01-20';

export async function emergencySeatFixture(
  sql: Client,
  options: { opens?: string | null; seats?: number; rights?: number } = {},
) {
  const world = await lineWorld(sql);
  const { vendorId, workspaceId } = await world.vendor('Emergency');
  const planId = await world.plan(vendorId, 'Emergency K2');
  const subscriptionId = await world.period(planId, workspaceId, {
    quantity: 3,
    startDate: JAN_01,
    endDate: '2027-12-31',
  });
  const opens = options.opens === undefined ? JAN_01 : options.opens;
  const lineId = await world.line(subscriptionId, workspaceId, planId, { ledgerOpenedOn: opens });
  const seats = options.seats ?? 3;
  if (opens !== null && seats > 0) await world.adjust(lineId, opens, seats);
  for (let index = 0; index < (options.rights ?? 2); index += 1) {
    await world.seat(subscriptionId, planId, await world.person(`EM-${index}`), JAN_01);
  }
  await sql.query(
    `UPDATE workspaces SET emergency_identity = 'breakglass@co', emergency_occupies_seat = true,
            emergency_holder_employee_id = $2, emergency_last_reviewed_on = $3 WHERE id = $1`,
    [workspaceId, world.nam, JAN_10],
  );
  return { world, vendorId, workspaceId, planId, subscriptionId, lineId };
}

type EmergencySeatFixture = Awaited<ReturnType<typeof emergencySeatFixture>>;

export function insertEmergencySeat(
  sql: Client,
  fixture: EmergencySeatFixture,
  {
    from = JAN_10,
    until = null,
    reason = 'LINE_CLOSED',
  }: { from?: string; until?: string | null; reason?: 'LINE_CLOSED' | 'TURNED_OFF' } = {},
) {
  return sql.query<{ id: string }>(
    `INSERT INTO workspace_emergency_seats
       (organization_id, workspace_id, subscription_line_id, subscription_id, plan_id, valid_from, valid_until, end_reason, ended_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::date,
             CASE WHEN $7::date IS NOT NULL THEN $8::"EmergencySeatEndReason" END,
             CASE WHEN $7::date IS NOT NULL THEN now() END)
     RETURNING id`,
    [
      fixture.world.organizationId,
      fixture.workspaceId,
      fixture.lineId,
      fixture.subscriptionId,
      fixture.planId,
      from,
      until,
      reason,
    ],
  );
}
