import request from 'supertest';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();

interface Refused {
  status: number;
  body: { error?: { code: string; details?: Record<string, unknown> } };
}

const codeOf = (response: Refused) => response.body.error?.code;
const detailsOf = (response: Refused) => response.body.error?.details ?? {};

describe('the limits of a request for new access (integration, real PostgreSQL, BR-MF1-01)', () => {
  let design: Department;
  let head: Person;
  let plans: string[];

  const person = async (code: string): Promise<Person> => h.staff(design, code);
  const open = (who: Person, planId: string, extra: Record<string, unknown> = {}) =>
    h.submit(h.form(planId, extra), who.account);
  const reject = (id: string) => h.decide(id, { decision: 'REJECT', reason: 'Not needed' }, head.account).expect(200);

  beforeAll(async () => {
    await h.start();
    await h.enforceRequestLimits();
    design = await h.departmentWithUnit('P-GH');
    head = await h.staff(design, 'GH-H1');
    await h.makeHead(design, head);
    plans = [];
    for (let index = 0; index < 13; index += 1) plans.push(await h.planOf(await h.subscription(20)));
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  describe('BR-MF1-01e GH-1: a request of the same plan open', () => {
    it('VD-2 refuses the second request of the plan while the first is open, naming it, and lets it through once refused', async () => {
      const e1 = await person('GH-E1');
      const first = (await open(e1, plans[0]).expect(201)).body as { data: { request: { id: string } } };

      const again = await open(e1, plans[0]).expect(409);

      expect(codeOf(again)).toBe('ACCESS_REQUEST.OPEN_REQUEST_EXISTS');
      expect(detailsOf(again)).toEqual({ requestId: first.data.request.id });

      await reject(first.data.request.id);
      await open(e1, plans[0]).expect(201);
    });
  });

  it('VD-1 accepts a thirteenth request after twelve requests for distinct plans', async () => {
    const employee = await person('GH-R1-13');
    for (const planId of plans.slice(1)) await open(employee, planId).expect(201);
    await open(employee, plans[0]).expect(201);
  });

  it('the database refuses an exemption it does not know', async () => {
    const e5 = await person('GH-E5');
    const sent = ((await open(e5, plans[4]).expect(201)).body as { data: { request: { id: string } } }).data.request;

    await expect(
      h.ctx.sql.query(`UPDATE access_requests SET limit_exemption = 'ANY' WHERE id = $1`, [sent.id]),
    ).rejects.toThrow(/access_requests_limit_exemption_known/);
  });

  describe('QĐ-111h: there is no GH-3, a person who uses many paid applications asks as anyone', () => {
    let e7: Person;
    let fresh: string;

    beforeAll(async () => {
      e7 = await person('GH-E7');
      // Two paid seats the person holds today, on the subscriptions of two paid applications.
      for (const planId of [plans[0], plans[1]]) {
        await h.ctx.sql.query(
          `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id, account_identifier,
             normalized_account_identifier, valid_from, valid_from_basis, owning_department_id, created_by_app_user_id)
           SELECT gen_random_uuid(), s.organization_id, 'PERSONAL', 'REQUEST', s.plan_id, s.id, e.id, e.work_email, e.work_email,
                  '2026-01-05', 'RECORDED', $3::uuid, gen_random_uuid()
             FROM subscriptions s JOIN employees e ON e.id = $2 WHERE s.plan_id = $1 LIMIT 1`,
          [planId, e7.employeeId, h.seed.departmentId],
        );
      }
      fresh = await h.planOf(await h.subscription(20));
    });

    it('the preview says nothing of paid applications: no count, no threshold, no reason asked', async () => {
      const preview = await h.previewed(e7, fresh);
      const { limits } = preview as unknown as { limits: Record<string, unknown> };

      expect(limits).toMatchObject({ refusal: null });
      for (const gone of ['paidSoftwareCount', 'paidSoftwareThreshold', 'reasonRequired'])
        expect(limits).not.toHaveProperty(gone);
    });

    it('sends the request with no reason, flags nothing and writes nothing of GH-3', async () => {
      const sent = (await open(e7, fresh).expect(201)).body as {
        data: { request: Record<string, unknown> & { id: string } };
      };

      expect(sent.data.request).not.toHaveProperty('flags');
    });

    it('refuses a body that still carries the reason of GH-3, as a field the form does not have', async () => {
      const e8 = await person('GH-E8');

      const refused = await open(e8, fresh, { manyPaidSoftwareReason: 'Just in case' }).expect(422);

      expect(codeOf(refused)).toBe('VALIDATION_ERROR');
    });
  });

  describe('BR-MF1-01h QĐ-106g: a request for a group', () => {
    it('is refused whole with every line that breaks a limit, and nothing is written', async () => {
      const [ok, full, pending] = [await person('GH-G1'), await person('GH-G2'), await person('GH-G3')];
      for (const planId of plans.slice(0, 3)) await open(full, planId).expect(201);
      await open(pending, plans[4]).expect(201);
      const before = await h.requestRows();

      const refused = await request(h.server())
        .post('/api/v1/group-requests')
        .set(h.as(head.account))
        .send({
          planId: plans[4],
          businessReason: 'The team',
          lines: [{ employeeId: ok.employeeId }, { employeeId: full.employeeId }, { employeeId: pending.employeeId }],
        })
        .expect(422);

      expect(codeOf(refused)).toBe('GROUP_REQUEST.LINES_REFUSED');
      expect(JSON.stringify(refused.body)).toContain('HAS_OPEN_REQUEST');
      expect(JSON.stringify(refused.body)).not.toContain(ok.employeeId);
      expect(JSON.stringify(refused.body)).not.toContain(full.employeeId);
      expect(await h.requestRows()).toBe(before);
    });
  });
});
