import request from 'supertest';
import type { ApiAccount } from '../../support/api-accounts';
import { departmentInCharge } from '../../support/department-in-charge';
import { ProvisioningHarness } from '../../support/provisioning-harness';

describe('fixture departments and the acting IT Admin (integration, real PostgreSQL)', () => {
  const h = new ProvisioningHarness();
  let otherIt: ApiAccount;

  beforeAll(async () => {
    await h.start();
    otherIt = await h.account('E-OTHER-IT', await h.person('E-OTHER-IT'), 'IT_ADMIN');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('lets the seed IT Admin grant and reclaim work for a person in the seed department', async () => {
    const subscriptionId = await h.subscription(1);
    const task = await h.granted(h.employee.employeeId, await h.planOf(subscriptionId), { subscriptionId });
    await h.unclaimed(task.id);

    const claimed = h.dataOf<{ task: { claimedBy: string; status: string } }>(await h.claim(task.id).expect(200)).task;

    expect(claimed.claimedBy).toBe(h.it1.appUserId);
    expect(claimed.status).toBe('IN_PROGRESS');
  });

  it('still refuses another IT Admin who is not in charge of the seed department', async () => {
    const subscriptionId = await h.subscription(1);
    const task = await h.granted(h.employee.employeeId, await h.planOf(subscriptionId), { subscriptionId });
    await h.unclaimed(task.id);

    expect(h.codeOf(await h.claim(task.id, otherIt).expect(403))).toBe('PROVISIONING.NOT_IN_CHARGE');
    expect(
      h.dataOf<{ task: { claimedBy: string | null } }>(await h.getTask(task.id).expect(200)).task.claimedBy,
    ).toBeNull();
  });

  it('keeps a department without an explicitly assigned IT Admin unassigned', async () => {
    const department = await h.department('P-NOIT');
    const employeeId = await h.member(department.code, 'E-NOIT', 'Designer');
    const subscriptionId = await h.subscription(1);
    const planId = await h.planOf(subscriptionId);

    expect(
      h.codeOf(
        await h.grant({ requestId: h.gate.grantable(employeeId, planId, department.id), subscriptionId }).expect(403),
      ),
    ).toBe('PROVISIONING.NOT_IN_CHARGE');
    expect(
      (
        await h.ctx.sql.query<{ it_admin_employee_id: string | null }>(
          'SELECT it_admin_employee_id FROM departments WHERE id = $1',
          [department.id],
        )
      ).rows[0].it_admin_employee_id,
    ).toBeNull();
  });

  it('builds six departments for one fixture IT Admin without consuming the service assignment limit', async () => {
    const ids: string[] = [];
    for (let index = 0; index < 6; index += 1) {
      ids.push((await departmentInCharge(h, `P-FIX-${index}`)).id);
    }

    const rows = (
      await h.ctx.sql.query<{ it_admin_employee_id: string }>(
        'SELECT it_admin_employee_id FROM departments WHERE id = ANY($1::uuid[])',
        [ids],
      )
    ).rows;

    expect(rows).toHaveLength(6);
    expect(rows.map((row) => row.it_admin_employee_id)).toEqual(Array<string>(6).fill(h.it1.employeeId));
  });

  it('uses an explicitly supplied IT Admin for the fixture department', async () => {
    const department = await departmentInCharge(h, 'P-OTHER', otherIt.employeeId);

    expect(
      (
        await h.ctx.sql.query<{ it_admin_employee_id: string }>(
          'SELECT it_admin_employee_id FROM departments WHERE id = $1',
          [department.id],
        )
      ).rows[0].it_admin_employee_id,
    ).toBe(otherIt.employeeId);
  });

  it('still refuses the fifth department assigned through the public API', async () => {
    const limitedIt = await h.account('E-LIMIT-IT', await h.person('E-LIMIT-IT'), 'IT_ADMIN');
    for (let index = 0; index < 4; index += 1) {
      await h.department(`P-LIMIT-${index}`, limitedIt.employeeId);
    }
    const before = await h.count('departments');

    const refused = await request(h.server())
      .post('/api/v1/departments')
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({ code: 'P-LIMIT-FIFTH', name: 'Fifth department', itAdminEmployeeId: limitedIt.employeeId })
      .expect(409);

    expect(h.codeOf(refused)).toBe('DEPARTMENT.IT_ADMIN_LIMIT_REACHED');
    expect(await h.count('departments')).toBe(before);
  });
});
