import request from 'supertest';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { yearStartSettlementHarness } from '../../support/year-start-settlement-harness';

const { h, resetRuns, unit, planAt, people, approvedOn, groupApprovedOn, passOn, openGrant, finishGrant, carries } =
  yearStartSettlementHarness();

describe('late grant carries after the year-start pass', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);
  beforeEach(resetRuns);
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => h.stop());

  it('VD-R1a keeps only the other beneficiary and 900000 held after a failed grant', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const group = await people(u, 2);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-01`, 3);
    await passOn();

    const task = await openGrant(id, subscription, `${h.next}-01-05`, group[0].employeeId);
    await h.fail(task, { reason: 'Vendor refused' }).expect(200);
    await h.closeFailed(task, { reason: 'Vendor refused' }).expect(200);

    expect((await carries(u, id)).extra).toEqual([
      {
        requestId: id,
        employeeId: group[1].employeeId,
        extraMonths: 2,
        grantedOn: null,
        amount: { amount: '600000', currency: 'VND' },
      },
    ]);
    const commitments = await h.ctx.sql.query(
      `SELECT (amount_minor - released_minor - applied_minor)::text AS held
         FROM budget_commitments WHERE request_id = $1 AND year = $2`,
      [id, h.next],
    );
    expect(commitments.rows).toEqual([{ held: '900000' }]);
  });

  it('VD-R1b removes the carry from both departments when the transfer takes effect', async () => {
    const from = await unit();
    const to = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const id = await approvedOn(from, plan, 3, `${h.year}-11-01`);
    const granted = `${h.year}-12-10`;
    await finishGrant(await openGrant(id, subscription, granted), granted);
    await passOn();
    expect((await carries(from, id)).extra).toHaveLength(1);

    const day = `${h.next}-01-15`;
    pretendBusinessToday(h.ctx.app, day);
    await request(h.server())
      .post('/api/v1/department-transfers')
      .set('Authorization', `Bearer ${h.admin}`)
      .send({
        employeeId: from.member.employeeId,
        toDepartmentId: to.department.id,
        effectiveOn: day,
        groundsNote: 'Department transfer',
      })
      .expect(201);

    expect((await carries(from, id)).extra).toEqual([]);
    expect((await carries(to, id)).extra).toEqual([]);
  });

  it('VD-R1d removes only the cancelled line after a departure', async () => {
    const u = await unit();
    const { plan } = await planAt('K2', 300_000);
    const group = await people(u, 2);
    const id = await groupApprovedOn(u, plan, group, `${h.year}-11-01`, 3);
    await passOn();
    const day = `${h.next}-01-05`;
    pretendBusinessToday(h.ctx.app, day);
    await request(h.server())
      .post('/api/v1/offboarding-cases')
      .set('Authorization', `Bearer ${h.admin}`)
      .send({
        employeeId: group[0].employeeId,
        lastWorkingDay: day,
        accessBlockMode: 'BLOCK_NOW',
        groundsNote: 'Departure',
      })
      .expect(201);
    await h.ctx.app.get(BlockAnnouncementService, { strict: false }).announce();

    expect((await carries(u, id)).extra.map(({ employeeId }) => employeeId)).toEqual([group[1].employeeId]);
  });
});
