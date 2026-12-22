import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { declareApplication, declarePlan } from '../../support/builders/catalog.builder';
import { Department, Person, RequestHarness } from '../../support/request-harness';

interface PgErrorShape {
  code?: string;
  constraint?: string;
}

async function execSqlError(
  query: (text: string, values?: unknown[]) => Promise<unknown>,
  text: string,
  values: unknown[] = [],
): Promise<PgErrorShape | null> {
  try {
    await query(text, values);

    return null;
  } catch (error) {
    const err = error as PgErrorShape;

    return { code: err.code, constraint: err.constraint };
  }
}

describe('in-place plan switch DB constraints and wire (SPEC-S 2.0 S1)', () => {
  const h = new RequestHarness();
  let department: Department;
  let holderE: Person;
  let holderF: Person;
  let planFull: string;
  let planThird: string;

  const newSubWithLines = async (seats = 5): Promise<{ subId: string; planCollab: string }> => {
    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('S1App'),
      kind: 'SAAS',
      vendorName: h.unique('S1Vendor'),
      dataSensitivity: 'LOW',
      communication: { kind: 'NO_COMMUNICATION' },
    });
    const planCollab = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('S1Collab'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planFull = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('S1Full'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    planThird = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('S1Third'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    const subRes = await request(h.server())
      .post('/api/v1/subscriptions')
      .set(h.as(h.it1))
      .send({
        kind: 'TERM',
        billingCycle: 'MONTHLY',
        commitmentTermMonths: 1,
        startDate: '2026-01-05',
        lines: [
          { planId: planCollab, monthlyUnitPrice: { amount: '310000', currency: 'VND' }, quantity: seats },
          { planId: planFull, monthlyUnitPrice: { amount: '620000', currency: 'VND' }, quantity: seats },
          { planId: planThird, monthlyUnitPrice: { amount: '900000', currency: 'VND' }, quantity: seats },
        ],
      })
      .expect(201);

    return { subId: h.dataOf<{ id: string }>(subRes).id, planCollab };
  };

  const insertAssignment = (input: {
    id?: string;
    planId: string;
    subscriptionId: string;
    employeeId: string;
    account: string;
    validFrom: string;
    validUntil?: string | null;
    grantedOn?: string | null;
    switchSourceAssignmentId?: string | null;
  }) =>
    execSqlError(
      (text, values) => h.ctx.sql.query(text, values),
      `INSERT INTO license_assignments
         (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
          account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
          valid_until, granted_on, switch_source_assignment_id, created_by_app_user_id)
       VALUES
         ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, lower($6), $7::date, 'ACTUAL',
          $8::date, $9::date, $10, $11)`,
      [
        input.id ?? randomUUID(),
        h.seed.organizationId,
        input.planId,
        input.subscriptionId,
        input.employeeId,
        input.account,
        input.validFrom,
        input.validUntil ?? null,
        input.grantedOn ?? null,
        input.switchSourceAssignmentId ?? null,
        randomUUID(),
      ],
    );

  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-S1-DB');
    holderE = await h.staff(department, 'S1-E');
    holderF = await h.staff(department, 'S1-F');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-16(a) allows inserting a pending in-place switch N overlapping L on the same person and account', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();
    const nId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-01',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        id: nId,
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();
  });

  it('VD-16(b) rejects UPDATE granted_on on N with 23P01 license_assignments_personal_no_overlap when same person overlaps K', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();
    const nId = randomUUID();
    const kId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-01',
        validUntil: '2026-12-10',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        id: nId,
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        id: kId,
        planId: planThird,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'b@corp.example',
        validFrom: '2026-12-11',
        grantedOn: '2026-12-11',
      }),
    ).toBeNull();

    const err = await execSqlError(
      (text, values) => h.ctx.sql.query(text, values),
      `UPDATE license_assignments SET granted_on = '2026-12-12'::date WHERE id = $1`,
      [nId],
    );
    expect(err).toEqual({ code: '23P01', constraint: 'license_assignments_personal_no_overlap' });
  });

  it('VD-16(c) rejects UPDATE granted_on on N with 23P01 license_assignments_identifier_no_overlap when another person holds the same account', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();
    const nId = randomUUID();
    const kId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-01',
        validUntil: '2026-12-10',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        id: nId,
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();

    // Another person taking the same normalized account after L ended succeeds while N is pending.
    expect(
      await insertAssignment({
        id: kId,
        planId: planThird,
        subscriptionId: subId,
        employeeId: holderF.employeeId,
        account: 'A@corp.example',
        validFrom: '2026-12-11',
        grantedOn: '2026-12-11',
      }),
    ).toBeNull();

    const err = await execSqlError(
      (text, values) => h.ctx.sql.query(text, values),
      `UPDATE license_assignments SET granted_on = '2026-12-12'::date WHERE id = $1`,
      [nId],
    );
    expect(err).toEqual({ code: '23P01', constraint: 'license_assignments_identifier_no_overlap' });
  });

  it('VD-16(d) rejects a second pending switch N2 for the same L with 23505 license_assignments_one_pending_switch', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-01',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();

    const err = await insertAssignment({
      planId: planThird,
      subscriptionId: subId,
      employeeId: holderE.employeeId,
      account: 'a@corp.example',
      validFrom: '2026-12-06',
      grantedOn: null,
      switchSourceAssignmentId: lId,
    });
    expect(err).toEqual({ code: '23505', constraint: 'license_assignments_one_pending_switch' });
  });

  it('VD-16(e) rejects changing switch_source_assignment_id with 55000 license_assignments_immutable', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();
    const nId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-01',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();

    expect(
      await insertAssignment({
        id: nId,
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'a@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();

    const err = await execSqlError(
      (text, values) => h.ctx.sql.query(text, values),
      `UPDATE license_assignments SET switch_source_assignment_id = NULL WHERE id = $1`,
      [nId],
    );
    expect(err).toEqual({ code: '55000', constraint: 'license_assignments_immutable' });
  });

  it('omits switchSourceAssignmentId from GET /api/v1/license-assignments wire response', async () => {
    const { subId, planCollab } = await newSubWithLines();
    const lId = randomUUID();
    const nId = randomUUID();

    expect(
      await insertAssignment({
        id: lId,
        planId: planCollab,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'wire@corp.example',
        validFrom: '2026-12-01',
        grantedOn: '2026-12-01',
      }),
    ).toBeNull();
    expect(
      await insertAssignment({
        id: nId,
        planId: planFull,
        subscriptionId: subId,
        employeeId: holderE.employeeId,
        account: 'wire@corp.example',
        validFrom: '2026-12-05',
        grantedOn: null,
        switchSourceAssignmentId: lId,
      }),
    ).toBeNull();

    const res = await request(h.ctx.app.getHttpServer())
      .get('/api/v1/license-assignments')
      .query({ subscriptionId: subId })
      .set(h.as(h.it1))
      .expect(200);

    const data = h.dataOf<{ items: Record<string, unknown>[] }>(res);
    const rowN = data.items.find((item) => item.id === nId);
    expect(rowN).toBeDefined();
    expect('switchSourceAssignmentId' in (rowN ?? {})).toBe(false);
  });
});
