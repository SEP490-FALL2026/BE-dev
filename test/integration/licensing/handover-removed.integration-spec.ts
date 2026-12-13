import { RevocationHarness } from '../../support/revocation-harness';

const h = new RevocationHarness();
const CLEAN = 'Xuất bảng trước khi gỡ';

/**
 * `QĐ-110g`: no confirmation of a handover is asked in any case of a revocation. Real PostgreSQL: a seat of a plan that loses data is
 * revoked for each source with no duty, no hold on the work, no notice and no audit event of a handover (the work is taken and
 * completed at once), and the migration cancels the duties that were still open when the rule changed.
 */
describe('the handover confirmation is gone (integration, real PostgreSQL)', () => {
  let lossy: { subscriptionId: string; planId: string };
  let seats = 0;
  const code = () => `E-HR-${(seats += 1)}`;

  beforeAll(async () => {
    await h.start();
    const subscriptionId = await h.subscription(20, 'K2');
    const planId = await h.planOf(subscriptionId);
    await h.ctx.sql.query(`UPDATE plans SET data_loss_on_removal = true, revocation_note = $2 WHERE id = $1`, [
      planId,
      CLEAN,
    ]);
    lossy = { subscriptionId, planId };
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const nothingOfAHandover = async (): Promise<void> => {
    for (const sql of [
      `SELECT count(*)::int AS n FROM in_app_notifications WHERE code LIKE 'HANDOVER\\_%'`,
      `SELECT count(*)::int AS n FROM audit_events WHERE action LIKE 'HANDOVER\\_DUTY.%'`,
    ]) {
      expect((await h.ctx.sql.query<{ n: number }>(sql)).rows[0].n).toBe(0);
    }
  };

  it.each([
    'GHOST_SEAT',
    'DEPARTURE',
    'ABRUPT_DEPARTURE',
    'TIME_LIMITED_EXPIRY',
    'RETURN',
    'MANAGER_NOT_NEEDED',
    'TRANSFER_REVIEW',
  ])(
    'revokes a seat of a plan that loses data for the source %s with no duty, no hold and no notice: the IT Admin takes it and completes it at once',
    async (source) => {
      const assignmentId = await h.seat({ subscriptionId: lossy.subscriptionId }, code());
      const head = await h.person(code());

      const { taskId } = await h.open(assignmentId, source, {
        decision: { decidedByEmployeeId: head, decidedRole: 'MANAGER' },
      });

      await nothingOfAHandover();
      await h.claim(taskId).expect(200);
      await h.revoked(taskId, { completion: 'ACCOUNT_REMOVED', evidence: 'Removed from the workspace' }).expect(200);
      expect((await h.assignmentRow(assignmentId)).valid_until).toBe(h.today());
      await nothingOfAHandover();
    },
    120_000,
  );

  it('shows the note of the plan on the card of the task for the IT Admin to read, and asks nobody to confirm it', async () => {
    const assignmentId = await h.seat({ subscriptionId: lossy.subscriptionId }, code());
    const { taskId } = await h.open(assignmentId, 'GHOST_SEAT');

    const card = await h.revocationOf(taskId);

    expect(card.plan).toMatchObject({ preRevocationNote: CLEAN });
    expect(card).toMatchObject({ status: 'QUEUED' });
    await nothingOfAHandover();
  });
});
