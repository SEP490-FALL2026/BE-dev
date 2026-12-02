import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { UsageStaleNoticeService } from '../../../src/modules/optimization/usage-rules/usage-stale-notice.service';
import type { UsageRunContext } from '../../../src/modules/optimization/usage-rules/usage-rules.types';
import { createActivatedAccount } from '../../support/api-accounts';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();

describe('USAGE_SOURCE_STALE F4 recipients over PostgreSQL (notify-clarity T11)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const noticesFor = async (applicationId: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications
          WHERE code = 'USAGE_SOURCE_STALE' AND subject_id = $1`,
        [applicationId],
      )
    ).rows;

  it('notifies only the usable responsible IT Admin (not other IT Admins), and falls back to Super Admin with target null when unusable', async () => {
    const subscriptionId = await h.subscription(5, 'K2');
    const { rows } = await h.ctx.sql.query<{ application_id: string }>(
      `SELECT p.application_id FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.id = $1`,
      [subscriptionId],
    );
    const applicationId = rows[0].application_id;
    const secondIt = await h.person('E-F4-IT2');
    await createActivatedAccount(h.ctx, h.seed, {
      code: 'E-F4-IT2',
      email: 'e-f4-it2@acme.vn',
      role: 'IT_ADMIN',
      admin: h.admin,
      employeeId: secondIt,
    });

    await h.ctx.sql.query(`UPDATE applications SET responsible_it_admin_employee_id = $1 WHERE id = $2`, [
      h.it1.employeeId,
      applicationId,
    ]);

    const service = h.ctx.app.get(UsageStaleNoticeService);
    const run = { organizationId: h.seed.organizationId } as UsageRunContext;
    await service.tell(run, applicationId, [
      { sourceId: randomUUID(), name: 'Okta CSV', coverage: { to: '2026-11-10' }, ageDays: 9 },
    ]);

    const first = await noticesFor(applicationId);
    expect(first).toHaveLength(1);
    expect(first[0].recipient_employee_id).toBe(h.it1.employeeId);
    expect(first[0].params.audience).toBe('IT_ADMIN');

    // Clear responsible IT Admin -> falls back to Super Admin with target null.
    await h.ctx.sql.query(`UPDATE applications SET responsible_it_admin_employee_id = NULL WHERE id = $1`, [
      applicationId,
    ]);
    const secondSource = randomUUID();
    await service.tell(run, applicationId, [
      { sourceId: secondSource, name: 'Slack API', coverage: { to: '2026-11-11' }, ageDays: 8 },
    ]);

    const saRes = await request(h.server())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${h.admin}`)
      .set('Accept-Language', 'vi')
      .expect(200);
    const saItem = h
      .dataOf<{
        items: {
          code: string;
          subject: { id: string } | null;
          params: Record<string, unknown>;
          target: unknown;
        }[];
      }>(saRes)
      .items.find((i) => i.code === 'USAGE_SOURCE_STALE' && i.subject?.id === applicationId);
    expect(saItem).toBeDefined();
    expect(saItem?.params.audience).toBe('SUPER_ADMIN');
    expect(saItem?.target).toBeNull();
  });
});
