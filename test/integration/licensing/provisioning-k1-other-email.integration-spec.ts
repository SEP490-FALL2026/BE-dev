import { departmentInCharge } from '../../support/department-in-charge';
import { ProvisioningHarness } from '../../support/provisioning-harness';

describe('K1 personal grant rejects another employee work email (integration, real PostgreSQL; N2)', () => {
  const h = new ProvisioningHarness();
  let designer: string;
  let deptId: string;
  let anId: string;
  let binhId: string;
  let departedId: string;

  beforeAll(async () => {
    await h.start();
    designer = await h.jobTitle('Designer');
    const dept = await departmentInCharge(h, 'P-N2');
    deptId = dept.id;
    anId = await h.member('P-N2', 'N2-AN', designer);
    binhId = await h.member('P-N2', 'N2-BINH', designer);
    departedId = await h.member('P-N2', 'N2-LEFT', designer);
    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [departedId]);
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const taskCount = async (requestId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ c: string }>(`SELECT count(*) AS c FROM provisioning_tasks WHERE request_id = $1`, [
          requestId,
        ])
      ).rows[0].c,
    );

  const assignmentCount = async (subscriptionId: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ c: string }>(
          `SELECT count(*) AS c FROM license_assignments WHERE subscription_id = $1`,
          [subscriptionId],
        )
      ).rows[0].c,
    );

  it('VD-N2a: refuses granting K1 to An using Binh email (exact and uppercase with surrounding spaces) with 422 and writes nothing', async () => {
    const subscriptionId = await h.subscription(5, 'K1');
    const planId = await h.planOf(subscriptionId);
    const requestId = h.gate.grantable(anId, planId, deptId);

    const first = await h.grant({ requestId, subscriptionId, accountIdentifier: 'n2-binh@acme.vn' }).expect(422);
    expect(h.codeOf(first)).toBe('PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE');
    expect(JSON.stringify(first.body)).not.toContain('N2-BINH');
    expect(JSON.stringify(first.body)).not.toContain(binhId);
    expect(await taskCount(requestId)).toBe(0);
    expect(await assignmentCount(subscriptionId)).toBe(0);

    const second = await h.grant({ requestId, subscriptionId, accountIdentifier: '  N2-BINH@acme.vn  ' }).expect(422);
    expect(h.codeOf(second)).toBe('PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE');
    expect(await taskCount(requestId)).toBe(0);
    expect(await assignmentCount(subscriptionId)).toBe(0);
  });

  it('VD-N2b: accepts An own work email and an unassigned company alias on K1', async () => {
    const sub1 = await h.subscription(5, 'K1');
    const req1 = h.gate.grantable(anId, await h.planOf(sub1), deptId);
    await h.grant({ requestId: req1, subscriptionId: sub1, accountIdentifier: 'n2-an@acme.vn' }).expect(201);

    const sub2 = await h.subscription(5, 'K1');
    const req2 = h.gate.grantable(anId, await h.planOf(sub2), deptId);
    await h.grant({ requestId: req2, subscriptionId: sub2, accountIdentifier: 'n2-an.ai@acme.vn' }).expect(201);
  });

  it('VD-N2c: refuses granting K1 to An using a terminated employee work email with 422', async () => {
    const subscriptionId = await h.subscription(5, 'K1');
    const requestId = h.gate.grantable(anId, await h.planOf(subscriptionId), deptId);

    const res = await h.grant({ requestId, subscriptionId, accountIdentifier: 'n2-left@acme.vn' }).expect(422);
    expect(h.codeOf(res)).toBe('PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE');
    expect(await taskCount(requestId)).toBe(0);
    expect(await assignmentCount(subscriptionId)).toBe(0);
  });

  it('VD-N2d: keeps K2 behavior unchanged when granting with another employee work email', async () => {
    const subscriptionId = await h.subscription(5, 'K2');
    const requestId = h.gate.grantable(anId, await h.planOf(subscriptionId), deptId);

    await h.grant({ requestId, subscriptionId, accountIdentifier: 'n2-binh@acme.vn' }).expect(201);
  });

  it('VD-N2e: refuses fullwidth NFKC homoglyph as another employee email and invisible U+200B as personal account without writing anything', async () => {
    const subscriptionId = await h.subscription(5, 'K1');
    const requestId = h.gate.grantable(anId, await h.planOf(subscriptionId), deptId);

    const fullwidth = await h
      .grant({ requestId, subscriptionId, accountIdentifier: 'n2-\uFF42inh@acme.vn' })
      .expect(422);
    expect(h.codeOf(fullwidth)).toBe('PROVISIONING.ACCOUNT_OF_OTHER_EMPLOYEE');
    expect(await taskCount(requestId)).toBe(0);
    expect(await assignmentCount(subscriptionId)).toBe(0);

    const invisible = await h
      .grant({ requestId, subscriptionId, accountIdentifier: 'n2-binh\u200B@acme.vn' })
      .expect(422);
    expect(h.codeOf(invisible)).toBe('PROVISIONING.PERSONAL_ACCOUNT');
    expect(await taskCount(requestId)).toBe(0);
    expect(await assignmentCount(subscriptionId)).toBe(0);
  });
});
