import { SharedPoolLineFactsService } from '../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts.service';
import { emergencySeatFixture, insertEmergencySeat, JAN_01 } from '../../support/emergency-seat-db';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';

describe('emergency seats in shared-pool costs', () => {
  const h = new SeatHarness();
  beforeAll(async () => h.start(), 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('VD-10 and VD-10d preserve both the monthly and annual unallocated cost', async () => {
    pretendBusinessToday(h.ctx.app, '2027-02-01');
    const fixture = await emergencySeatFixture(h.ctx.sql);
    const { world, lineId, subscriptionId, vendorId, workspaceId } = fixture;
    await h.ctx.sql.query('UPDATE license_assignments SET granted_on = valid_from WHERE subscription_id = $1', [
      subscriptionId,
    ]);
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 310000 WHERE id = $1', [lineId]);
    const extraPlan = await world.plan(vendorId, 'Idle plan');
    const extraLine = await world.line(subscriptionId, workspaceId, extraPlan, { ledgerOpenedOn: JAN_01 });
    await h.ctx.sql.query('UPDATE subscription_lines SET monthly_unit_price_minor = 200000 WHERE id = $1', [extraLine]);
    await world.adjust(extraLine, JAN_01, 2);
    const facts = h.ctx.app.get(SharedPoolLineFactsService);
    const before = await facts.yearFigures(2027, 1, subscriptionId);
    await insertEmergencySeat(h.ctx.sql, fixture);

    const [month] = await facts.linesOfMonth(JAN_01, subscriptionId);
    expect(month).toMatchObject({ idleCostMinor: 490_000n, emergencySeatMinor: 220_000n, unallocatedMinor: 710_000n });
    const annual = await facts.yearFigures(2027, 1, subscriptionId);
    expect(annual).toMatchObject({
      idleCostMinor: 490_000n,
      emergencySeatMinor: 220_000n,
      unallocatedMinor: before.unallocatedMinor,
    });
    expect(await facts.yearFigures(2027, 1)).toMatchObject({
      emergencySeatMinor: 220_000n,
      unallocatedMinor: 710_000n,
    });
  });
});
