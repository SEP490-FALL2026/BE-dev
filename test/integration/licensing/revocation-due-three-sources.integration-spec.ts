import { ExpiryRevocationService } from '../../../src/modules/licensing/expiry/expiry-revocation.service';
import { pretendBusinessToday } from '../../support/pretend-today';
import { RevocationHarness } from '../../support/revocation-harness';
import { grantedSeat } from '../../support/seat-fixture';

const h = new RevocationHarness();

describe('deadlines saved on revocation tasks', () => {
  let subscriptionId: string;
  let expirySubscriptionId: string;

  beforeAll(async () => {
    await h.start();
    subscriptionId = await h.subscription(10, 'K2');
    expirySubscriptionId = await h.subscription(10, 'K1');
  }, 300000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const on = (day: string) => pretendBusinessToday(h.ctx.app, day);
  const seat = (code: string) => h.seat({ subscriptionId }, code, '2026-10-05');

  // B-4
  it('sets a deadline when the expiry pass opens a task', async () => {
    on('2026-12-14');
    const assignmentId = await grantedSeat(
      h,
      { subscriptionId: expirySubscriptionId },
      'DUE-EXP',
      '2026-10-05',
      '2026-12-13',
    );
    await h.ctx.app.get(ExpiryRevocationService).openDue();

    const taskId = await h.liveTaskOf(assignmentId);
    if (taskId === null) throw new Error('The expiry pass did not open the revocation');
    expect(await h.reasonsOf(taskId)).toEqual([expect.objectContaining({ source: 'TIME_LIMITED_EXPIRY' })]);
    expect(await h.timingOf(taskId)).toMatchObject({ due_on: '2026-12-18' });
  });

  // B-5
  it('keeps the earliest deadline when a return is added to a ghost-seat task', async () => {
    on('2026-12-14');
    const assignmentId = await seat('DUE-EARLY');
    const { taskId } = await h.open(assignmentId, 'GHOST_SEAT', { timing: { dueOn: '2026-12-21' } });
    expect(await h.timingOf(taskId)).toMatchObject({ due_on: '2026-12-21' });

    expect(await h.open(assignmentId, 'RETURN')).toMatchObject({ taskId, reasonAdded: true });
    expect(await h.timingOf(taskId)).toMatchObject({ due_on: '2026-12-18' });
  });

  // B-6
  it('applies a changed parameter only to tasks opened after it changes', async () => {
    on('2026-12-11');
    const first = await h.open(await seat('DUE-DEFAULT'), 'RETURN');
    expect(await h.timingOf(first.taskId)).toMatchObject({ due_on: '2026-12-17' });

    await h.ctx.sql.query(
      `INSERT INTO parameter_values (id, organization_id, key, value, valid_from)
       VALUES (gen_random_uuid(), $1, 'REVOCATION_DUE_WORKING_DAYS', '3'::jsonb, now())`,
      [h.seed.organizationId],
    );
    on('2026-12-14');
    const second = await h.open(await seat('DUE-UPDATED'), 'RETURN');

    expect(await h.timingOf(first.taskId)).toMatchObject({ due_on: '2026-12-17' });
    expect(await h.timingOf(second.taskId)).toMatchObject({ due_on: '2026-12-16' });
  });
});
