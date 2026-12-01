import request from 'supertest';
import { PayloadCipher } from '../../../src/modules/notifications/email/payload-cipher.service';
import { bodyOf } from '../api-body';
import { FLOW_DEMO_PASSWORD } from './flow-template';
import type { FlowWorld } from './flow-world';

/**
 * A person the scenario makes beside the dataset, through the routes the Super Admin uses and the invitation the person redeems: an employee, an
 * account that holds `role`, activated with the demo password of the flows, signed in under `code`. No assertion lives here (a failed step throws).
 */
export async function openAccount(
  world: FlowWorld,
  person: { code: string; fullName: string; departmentCode: string; role: 'MANAGER' | 'EMPLOYEE' },
): Promise<{ employeeId: string; email: string }> {
  const { calls, facts, actors, ctx } = world;
  const email = `${person.code.toLowerCase()}@saoviet.example`;
  const created = await calls.post('NV-SA', '/employees', {
    employeeCode: person.code,
    fullName: person.fullName,
    workEmail: email,
    employmentType: 'STAFF',
    hireDate: calls.inDays(-30),
    departmentCode: person.departmentCode,
  });
  if (created.status !== 201) throw new Error(`employee ${person.code} answered ${created.status}`);
  const employeeId = await facts.employeeId(person.code);
  const account = await calls.post('NV-SA', '/app-users', { employeeId, role: person.role });
  if (account.status !== 201) throw new Error(`account of ${person.code} answered ${account.status}`);
  const appUserId = (await facts.one<{ id: string }>(`SELECT id FROM app_users WHERE employee_id = $1`, [employeeId]))
    .id;

  // The invitation is read from the sealed outbox payload the way the mail carries it, then redeemed with the password of the flows.
  const sealed = await facts.one<{ id: string; payload_key_id: string; payload_ciphertext: Buffer }>(
    `SELECT o.id, o.payload_key_id, o.payload_ciphertext FROM email_outbox o
       JOIN account_action_tokens t ON t.token_hash = o.action_token_hash
      WHERE t.app_user_id = $1 AND t.consumed_at IS NULL AND t.revoked_at IS NULL AND o.payload_ciphertext IS NOT NULL
      ORDER BY o.created_at DESC LIMIT 1`,
    [appUserId],
  );
  const token = ctx.app
    .get(PayloadCipher, { strict: false })
    .decrypt(sealed.id, sealed.payload_key_id, sealed.payload_ciphertext).token as string;
  const redeemed = await request(ctx.app.getHttpServer())
    .post('/api/v1/auth/invitations/redeem')
    .send({ token, password: FLOW_DEMO_PASSWORD });
  if (redeemed.status !== 200) throw new Error(`invitation of ${person.code} answered ${redeemed.status}`);
  await actors.signInWith(person.code, email, FLOW_DEMO_PASSWORD);

  return { employeeId, email };
}

/**
 * Names a person the scenario made the head of a department that has none (the dataset leaves `ITO` without one on purpose, SEED-TABLE §1): the
 * Super Admin assigns them from today. The person is signed in as `code` afterwards.
 */
export async function appointHead(
  world: FlowWorld,
  departmentCode: string,
  person: { code: string; fullName: string },
): Promise<void> {
  const { employeeId, email } = await openAccount(world, { ...person, departmentCode, role: 'MANAGER' });
  const department = await world.facts.one<{ id: string }>(`SELECT id FROM departments WHERE code = $1`, [
    departmentCode,
  ]);
  const assigned = await world.calls.post('NV-SA', `/departments/${department.id}/head-assignments`, {
    employeeId,
    effectiveFrom: world.calls.today(),
  });
  if (assigned.status >= 300)
    throw new Error(`head of ${departmentCode} answered ${assigned.status}: ${JSON.stringify(bodyOf(assigned))}`);
  // The role of a head takes effect with the period: sign in again to carry it.
  await world.actors.signInWith(person.code, email, FLOW_DEMO_PASSWORD);
}
