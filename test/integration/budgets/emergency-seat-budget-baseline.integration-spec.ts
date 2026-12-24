import request from 'supertest';
import { emergencySeatFixture, insertEmergencySeat, JAN_01 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

describe('emergency seats in the company budget baseline', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-44(a) reports emergency occupancy and keeps the same finance reserve through the baseline API', async () => {
    const route = '/api/v1/budget-cycles';
    const finance = h.as(h.finance);
    await request(h.server())
      .post(route)
      .set(finance)
      .send({
        year: 2027,
        submissionDeadline: '2027-12-15',
        decisionDeadline: '2027-12-31',
        annualCeiling: { amount: '100000000' },
        sharedPoolReserve: { amount: '0' },
      })
      .expect(201);
    await request(h.server()).post(`${route}/2027/opening`).set(finance).expect(201);
    pretendBusinessToday(h.ctx.app, '2027-02-01');
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const { world, lineId, planId, subscriptionId, vendorId, workspaceId } = fixture;
    await h.ctx.sql.query('UPDATE license_assignments SET granted_on = valid_from WHERE subscription_id = $1', [
      subscriptionId,
    ]);
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 310000 WHERE id = $1', [lineId]);
    const extraPlan = await world.plan(vendorId, 'Idle plan');
    const extraLine = await world.line(subscriptionId, workspaceId, extraPlan, { ledgerOpenedOn: JAN_01 });
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 200000 WHERE id = $1', [extraLine]);
    await world.adjust(extraLine, JAN_01, 2);
    const baseline = async () =>
      h.dataOf<{
        departments: unknown[];
        sharedPoolUnallocated: { estimatedAnnualCost: { amount: string }; software: { planId: string }[] };
      }>(await request(h.server()).get(`${route}/2027/baseline`).set(finance).expect(200));
    const before = await baseline();
    await insertEmergencySeat(h.ctx.sql, fixture);
    const after = await baseline();
    expect(after.departments).toEqual(before.departments);
    expect(after.sharedPoolUnallocated).toMatchObject({
      seatsIdle: 2,
      seatsEmergency: 1,
      emergencyAnnualCost: { amount: '3720000' },
      estimatedAnnualCost: { amount: '8520000' },
    });
    expect(after.sharedPoolUnallocated.estimatedAnnualCost).toEqual(before.sharedPoolUnallocated.estimatedAnnualCost);
    expect(after.sharedPoolUnallocated.software.find((row) => row.planId === planId)).toMatchObject({
      seatsAssigned: 2,
      seatsIdle: 0,
      seatsEmergency: 1,
      emergencyAnnualCost: { amount: '3720000' },
      estimatedAnnualCost: { amount: '3720000' },
    });
    expect(after.sharedPoolUnallocated.software.find((row) => row.planId === extraPlan)).toMatchObject({
      seatsIdle: 2,
      seatsEmergency: 0,
      estimatedAnnualCost: { amount: '4800000' },
    });
  });
});
import request from 'supertest';
