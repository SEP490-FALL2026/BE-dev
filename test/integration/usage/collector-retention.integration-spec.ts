import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { CollectorRetentionService } from '../../../src/modules/usage/collector-retention/collector-retention.service';
import { DevicesHarness } from '../../support/devices-harness';
import { pretendBusinessToday } from '../../support/pretend-today';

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

  it('VD-19, VD-19b, VD-19c: purges departed holder registrations at +30 days (incl. unplaced via real offboarding) while keeping non-terminated and new holder rows (MUT-15)', async () => {
    // Clear rows left over from earlier 6-month tests (2026-02-28) so 2026-12-19 purge counts reflect only this test
    await h.ctx.sql.query(`DELETE FROM ai_usage_days WHERE organization_id = $1`, [h.seed.organizationId]);
    await h.ctx.sql.query(`DELETE FROM tool_status_snapshots WHERE organization_id = $1`, [h.seed.organizationId]);
    await h.ctx.sql.query(`DELETE FROM intake_rejections WHERE organization_id = $1`, [h.seed.organizationId]);
    const notice = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    const lanId = await h.person('B13-LAN');
    const minhId = await h.person('B13-MINH');
    const notTermId = await h.person('B13-ACTIVE');
    const lan = await h.account('B13-LAN', lanId, 'EMPLOYEE');
    const minh = await h.account('B13-MINH', minhId, 'EMPLOYEE');
    const notTerm = await h.account('B13-ACTIVE', notTermId, 'EMPLOYEE');

    // Machine K held by Lan; Machine L held by Lan then handed over to Minh; Machine N held by notTerm
    const mK = await h.active(lan, notice);
    const mL = await h.active(lan, notice);
    const regK = mK.registrationId as string;
    const regLLan = mL.registrationId as string;
    const handed = h.dataOf<{ registrationId: string }>(await h.changeHolder(mL.id, minhId).expect(201));
    const regLMinh = handed.registrationId;
    await h.signed(regLMinh, notice.id);
    await h.acknowledge(minh, regLMinh, notice.id).expect(201);
    const mN = await h.active(notTerm, notice);
    const regN = mN.registrationId as string;

    const seedCollectorRows = async (devId: string, regId: string, day: string, email: string) => {
      const credId = randomUUID();
      await h.ctx.sql.query(
        `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id,
          usage_date, coverage, responses, attributed_responses, total_tokens, generated_at, content_hash)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'COVERED', 4, 4, 400, now(), 'vd19')`,
        [h.seed.organizationId, devId, regId, credId, randomUUID(), day],
      );
      await h.ctx.sql.query(
        `INSERT INTO ai_usage_account_days (registration_id, tool, usage_date, account_ref, email, responses, total_tokens)
         VALUES ($1, 'CODEX', $2::date, $3, $4, 4, 400)`,
        [regId, day, '0000000000000000000000000000000000000000000000000000000000000099', email],
      );
      await h.ctx.sql.query(
        `INSERT INTO tool_status_snapshots (id, organization_id, device_id, registration_id, credential_id, tool,
          observed_at, auth_status, quota_status)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5::timestamptz, 'LOGGED_IN', 'OK')`,
        [h.seed.organizationId, devId, regId, credId, `${day}T10:00:00.000Z`],
      );
      await h.ctx.sql.query(
        `INSERT INTO intake_rejections (id, organization_id, device_id, registration_id, credential_id, endpoint, reason_code, rejected_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'AI_USAGE_BATCH', 'OUTSIDE_WINDOW', $5::timestamptz)`,
        [h.seed.organizationId, devId, regId, credId, `${day}T10:00:00.000Z`],
      );
    };

    // All rows are fresh (< 6 months old): Nov 2026 vs Dec 2026
    await seedCollectorRows(mK.id, regK, '2026-10-30', 'b13-lan@acme.vn');
    await seedCollectorRows(mL.id, regLLan, '2026-11-18', 'b13-minh@acme.vn'); // Minh's account on Lan's registration
    await seedCollectorRows(mL.id, regLMinh, '2026-11-25', 'b13-minh@acme.vn');
    await seedCollectorRows(mN.id, regN, '2026-11-10', 'b13-active@acme.vn');

    // Lan terminated with EMPLOYEE_LEFT effective_on = 2026-11-20
    await h.ctx.sql.query(`UPDATE employees SET status = 'TERMINATED' WHERE id = $1`, [lanId]);
    await h.ctx.sql.query(
      `INSERT INTO organization_change_announcements (id, organization_id, kind, subject_id, effective_on)
       VALUES (gen_random_uuid(), $1, 'EMPLOYEE_LEFT', $2, '2026-11-20'::date)`,
      [h.seed.organizationId, lanId],
    );
    // VD-19b: notTerm has EMPLOYEE_LEFT effective_on = 2026-11-01, but status is still ACTIVE -> MUST NOT purge
    await h.ctx.sql.query(
      `INSERT INTO organization_change_announcements (id, organization_id, kind, subject_id, effective_on)
       VALUES (gen_random_uuid(), $1, 'EMPLOYEE_LEFT', $2, '2026-11-01'::date)`,
      [h.seed.organizationId, notTermId],
    );

    // Day +29 (2026-12-19): nothing deleted!
    await expect(retention.purge(new Date('2026-12-19T10:00:00Z'))).resolves.toEqual({
      aiUsageDays: 0,
      toolStatusSnapshots: 0,
      intakeRejections: 0,
    });

    // Day +30 (2026-12-20): Lan's K & L registrations erased; Minh's registration on L & notTerm's N kept; acknowledgements kept
    const auditsBefore = (await audits()).rowCount ?? 0;
    await expect(retention.purge(new Date('2026-12-20T10:00:00Z'))).resolves.toEqual({
      aiUsageDays: 2,
      toolStatusSnapshots: 2,
      intakeRejections: 2,
    });

    const countReg = async (table: string, regId: string) =>
      Number(
        (await h.ctx.sql.query<{ c: string }>(`SELECT count(*) AS c FROM ${table} WHERE registration_id = $1`, [regId]))
          .rows[0].c,
      );

    for (const reg of [regK, regLLan]) {
      expect(await countReg('ai_usage_days', reg)).toBe(0);
      expect(await countReg('ai_usage_account_days', reg)).toBe(0);
      expect(await countReg('tool_status_snapshots', reg)).toBe(0);
      expect(await countReg('intake_rejections', reg)).toBe(0);
      // Consent & signature records stay intact (D25-23)
      expect(await countReg('device_acknowledgements', reg)).toBeGreaterThan(0);
      expect(await countReg('device_signature_records', reg)).toBeGreaterThan(0);
    }
    for (const reg of [regLMinh, regN]) {
      expect(await countReg('ai_usage_days', reg)).toBe(1);
      expect(await countReg('ai_usage_account_days', reg)).toBe(1);
      expect(await countReg('tool_status_snapshots', reg)).toBe(1);
      expect(await countReg('intake_rejections', reg)).toBe(1);
    }

    const auditRows = (await audits()).rows;
    expect(auditRows).toHaveLength(auditsBefore + 1);
    const leaverAudit = auditRows[auditRows.length - 1];
    expect(leaverAudit).toEqual({
      actor_kind: 'SYSTEM',
      after: {
        aiUsageDays: 2,
        toolStatusSnapshots: 2,
        intakeRejections: 2,
        before: '2026-11-20',
        reason: 'HOLDER_LEFT',
      },
    });
    expect(JSON.stringify(leaverAudit.after)).not.toMatch(/B13-LAN|lan/i);

    // Repeat on same day: 0 deleted, no new audit
    await expect(retention.purge(new Date('2026-12-20T12:00:00Z'))).resolves.toEqual({
      aiUsageDays: 0,
      toolStatusSnapshots: 0,
      intakeRejections: 0,
    });
    expect((await audits()).rowCount).toBe(auditsBefore + 1);

    // VD-19c: employee with NO placement ever, receives device via holder-change, departs via real POST /offboarding-cases (BLOCK_NOW)
    const unplacedId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, work_email, normalized_work_email, employment_type, hire_date, updated_at)
       VALUES ($1, $2, 'B13-UNP', 'Unplaced Person', 'b13-unp@acme.vn', 'b13-unp@acme.vn', 'STAFF', '2026-01-01', now())`,
      [unplacedId, h.seed.organizationId],
    );
    const mUnp = await h.registered(minhId);
    const changedToUnp = h.dataOf<{ registrationId: string }>(await h.changeHolder(mUnp.id, unplacedId).expect(201));
    const regUnp = changedToUnp.registrationId;
    await seedCollectorRows(mUnp.id, regUnp, '2026-11-15', 'b13-unp@acme.vn');

    pretendBusinessToday(h.ctx.app, '2026-11-20');
    await request(h.server())
      .post('/api/v1/offboarding-cases')
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({ employeeId: unplacedId, accessBlockMode: 'BLOCK_NOW', groundsNote: 'QD-19c-2026' })
      .expect(201);
    jest.restoreAllMocks();

    const { rows: annRows } = await h.ctx.sql.query<{ subject_id: string; effective_on: string }>(
      `SELECT subject_id, to_char(effective_on, 'YYYY-MM-DD') AS effective_on
         FROM organization_change_announcements
        WHERE kind = 'EMPLOYEE_LEFT' AND subject_id = $1`,
      [unplacedId],
    );
    expect(annRows).toEqual([{ subject_id: unplacedId, effective_on: '2026-11-20' }]);

    await expect(retention.purge(new Date('2026-12-20T14:00:00Z'))).resolves.toEqual({
      aiUsageDays: 1,
      toolStatusSnapshots: 1,
      intakeRejections: 1,
    });
    expect(await countReg('ai_usage_days', regUnp)).toBe(0);
    expect(await countReg('ai_usage_account_days', regUnp)).toBe(0);
  });
});
