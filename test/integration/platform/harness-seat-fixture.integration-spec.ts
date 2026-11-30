import { addDays } from '../../../src/core/business-date';
import { ProvisioningHarness } from '../../support/provisioning-harness';
import { grantedSeat } from '../../support/seat-fixture';

describe('baseline seat fixtures use the resolved target (integration, real PostgreSQL)', () => {
  const h = new ProvisioningHarness();

  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  it.each(['K1', 'K2', 'K5'] as const)('finds exactly one %s assignment after a valid preview', async (type) => {
    const code = `E-FIX-${type}`;
    const target = type === 'K5' ? { planId: await h.plan(type) } : { subscriptionId: await h.subscription(1, type) };
    const id = await grantedSeat(h, target, code);
    const employeeId = await h.person(code);
    const assignments = await h.assignmentsOf({ employeeId });

    expect(assignments.map((assignment) => assignment.id)).toEqual([id]);
    expect(assignments[0].subscriptionId).toBe(type === 'K2' ? target.subscriptionId : null);
  });

  it('also accepts a K1 plan directly without a legacy subscription', async () => {
    const planId = await h.plan('K1');
    const id = await grantedSeat(h, { planId }, 'E-FIX-DIRECT');

    expect((await h.assignmentsOf({ planId })).map((assignment) => assignment.id)).toEqual([id]);
  });

  it('uses an existing employee without trying to insert that employee again', async () => {
    const employeeId = await h.member('P-OPS', 'E-FIX-EXISTING', 'Designer');
    const subscriptionId = await h.subscription(1);
    const id = await grantedSeat(h, { subscriptionId }, 'E-FIX-EXISTING', h.today());

    expect((await h.assignmentsOf({ employeeId })).map((assignment) => assignment.id)).toEqual([id]);
  });

  it('reports EXPECTED_END_REQUIRED instead of silently confirming an invalid contractor row', async () => {
    await h.person('E-FIX-CONTRACTOR', 'CONTRACTOR');
    const subscriptionId = await h.subscription(1);

    await expect(grantedSeat(h, { subscriptionId }, 'E-FIX-CONTRACTOR')).rejects.toThrow('EXPECTED_END_REQUIRED');
    expect(await h.assignmentsOf({ subscriptionId })).toEqual([]);
  });

  it('keeps the expected end date explicitly supplied by the fixture', async () => {
    const employeeId = await h.person('E-FIX-END', 'CONTRACTOR');
    const subscriptionId = await h.subscription(1);
    const end = addDays(h.today(), 30);
    const id = await grantedSeat(h, { subscriptionId }, 'E-FIX-END', '2026-01-05', end);
    const assignments = await h.assignmentsOf({ employeeId });

    expect(assignments.map((assignment) => assignment.id)).toEqual([id]);
    expect(assignments[0].expectedEndDate).toBe(end);
  });
});
