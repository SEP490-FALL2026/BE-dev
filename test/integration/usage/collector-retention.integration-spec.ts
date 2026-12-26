import { randomUUID } from 'node:crypto';
import { CollectorRetentionService } from '../../../src/modules/usage/collector-retention/collector-retention.service';
import { DevicesHarness } from '../../support/devices-harness';

const h = new DevicesHarness();
const now = new Date('2026-08-30T17:30:00Z');
const midnight = '2026-02-27T17:00:00.000Z';

describe('collector retention (integration, real PostgreSQL; TV-B B5)', () => {
  let retention: CollectorRetentionService;
  const deviceId = randomUUID();
  const credentialId = randomUUID();
  const registrationId = randomUUID();

  const usageDay = (day: string, org = h.seed.organizationId) =>
    h.ctx.sql.query<{ id: string }>(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id,
        usage_date, coverage, responses, total_tokens, generated_at, content_hash)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'COVERED', 1, 100, now(), 'retention') RETURNING id`,
      [org, deviceId, registrationId, credentialId, randomUUID(), day],
    );
  const snapshot = async (at: string): Promise<string> => {
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO tool_status_snapshots (id, organization_id, device_id, registration_id, credential_id, tool,
        observed_at, auth_status, quota_status)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5::timestamptz, 'LOGGED_IN', 'OK') RETURNING id`,
      [h.seed.organizationId, deviceId, registrationId, credentialId, at],
    );
    await h.ctx.sql.query(
      `INSERT INTO tool_status_windows (snapshot_id, code, used_percent) VALUES ($1, 'PRIMARY', 30)`,
      [rows[0].id],
    );

    return rows[0].id;
  };
  const rejection = (at: string) =>
    h.ctx.sql.query(
      `INSERT INTO intake_rejections (id, organization_id, device_id, credential_id, endpoint, reason_code, rejected_at)
       VALUES (gen_random_uuid(), $1, $2, $3, 'AI_USAGE_BATCH', 'OUTSIDE_WINDOW', $4::timestamptz)`,
      [h.seed.organizationId, deviceId, credentialId, at],
    );
  const audits = () =>
    h.ctx.sql.query<{ actor_kind: string; after: object }>(
      `SELECT actor_kind, after FROM audit_events WHERE action = 'COLLECTOR_DATA.PURGED' ORDER BY occurred_at, id`,
    );

  beforeAll(async () => {
    await h.start();
    retention = h.ctx.app.get(CollectorRetentionService);
    expect(
      (await h.ctx.sql.query<{ time_zone: string }>('SELECT time_zone FROM organizations')).rows[0].time_zone,
    ).toBe('Asia/Ho_Chi_Minh');
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('deletes only rows strictly before the business cutoff, cascades windows and audits once; a rerun is empty', async () => {
    await usageDay('2026-02-27');
    const keptDay = (await usageDay('2026-02-28')).rows[0].id;
    const otherOrgDay = (await usageDay('2026-02-26', randomUUID())).rows[0].id;
    const oldSnapshot = await snapshot('2026-02-27T16:59:59.999Z');
    const keptSnapshot = await snapshot(midnight);
    await rejection('2026-02-27T16:59:59.999Z');
    await rejection(midnight);

    await expect(retention.purge(now)).resolves.toEqual({
      aiUsageDays: 1,
      toolStatusSnapshots: 1,
      intakeRejections: 1,
    });
    expect(
      (await h.ctx.sql.query<{ id: string }>('SELECT id FROM ai_usage_days ORDER BY id')).rows.map((row) => row.id),
    ).toEqual([keptDay, otherOrgDay].sort());
    expect(
      (await h.ctx.sql.query<{ snapshot_id: string }>('SELECT snapshot_id FROM tool_status_windows')).rows,
    ).toEqual([{ snapshot_id: keptSnapshot }]);
    expect((await h.ctx.sql.query('SELECT id FROM tool_status_snapshots WHERE id = $1', [oldSnapshot])).rowCount).toBe(
      0,
    );
    expect((await h.ctx.sql.query('SELECT id FROM intake_rejections')).rowCount).toBe(1);
    expect((await audits()).rows).toEqual([
      {
        actor_kind: 'SYSTEM',
        after: { aiUsageDays: 1, toolStatusSnapshots: 1, intakeRejections: 1, before: '2026-02-28' },
      },
    ]);
    await expect(retention.purge(now)).resolves.toEqual({
      aiUsageDays: 0,
      toolStatusSnapshots: 0,
      intakeRejections: 0,
    });
    expect((await audits()).rowCount).toBe(1);
  });

  it('lets simultaneous passes share deletion without double counting or deadlocking', async () => {
    await usageDay('2026-02-25');
    await usageDay('2026-02-24');
    const results = await Promise.all([retention.purge(now), retention.purge(now)]);
    expect(results.reduce((total, result) => total + result.aiUsageDays, 0)).toBe(2);
    expect(results.reduce((total, result) => total + result.toolStatusSnapshots + result.intakeRejections, 0)).toBe(0);
  });

  it('VD-15: cascades deletion to ai_usage_account_days before the 6-month cutoff, keeps the cutoff day and audits day-row counts only', async () => {
    const reg = randomUUID();
    const ref1 = '0000000000000000000000000000000000000000000000000000000000000001';
    const ref2 = '0000000000000000000000000000000000000000000000000000000000000002';
    for (const day of ['2026-02-27', '2026-02-28']) {
      await h.ctx.sql.query(
        `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id,
          usage_date, coverage, responses, attributed_responses, total_tokens, generated_at, content_hash)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'COVERED', 5, 5, 200, now(), 'vd15')`,
        [h.seed.organizationId, deviceId, reg, credentialId, randomUUID(), day],
      );
      for (const ref of [ref1, ref2]) {
        await h.ctx.sql.query(
          `INSERT INTO ai_usage_account_days (registration_id, tool, usage_date, account_ref, email, responses, total_tokens)
           VALUES ($1, 'CODEX', $2::date, $3, 'lan.ai@saoviet.example', 2, 100)`,
          [reg, day, ref],
        );
      }
    }
    const beforeAuditCount = (await audits()).rowCount ?? 0;

    await expect(retention.purge(now)).resolves.toEqual({
      aiUsageDays: 1,
      toolStatusSnapshots: 0,
      intakeRejections: 0,
    });

    const keptAccounts = await h.ctx.sql.query<{ d: string }>(
      `SELECT to_char(usage_date, 'YYYY-MM-DD') AS d FROM ai_usage_account_days WHERE registration_id = $1 ORDER BY account_ref`,
      [reg],
    );
    expect(keptAccounts.rows).toEqual([{ d: '2026-02-28' }, { d: '2026-02-28' }]);
    const auditRows = (await audits()).rows;
    expect(auditRows).toHaveLength(beforeAuditCount + 1);
    expect(auditRows[auditRows.length - 1]).toEqual({
      actor_kind: 'SYSTEM',
      after: { aiUsageDays: 1, toolStatusSnapshots: 0, intakeRejections: 0, before: '2026-02-28' },
    });
  });
});
