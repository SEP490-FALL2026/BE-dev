import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import type { ApiAccount } from '../../support/api-accounts';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { createDepartment } from '../../support/builders/organization.builder';
import { DevicesHarness, type NoticeWire } from '../../support/devices-harness';

const h = new DevicesHarness();
const REF_R = '0000000000000000000000000000000000000000000000000000000000000001';

interface DayResult {
  date: string;
  outcome: string;
  reasonCode: string | null;
}

describe('usage intake ceiling and IT correction route (integration, real PostgreSQL; VD-I4..I4e)', () => {
  let notice: NoticeWire;
  let apps: Record<string, string>;

  beforeAll(async () => {
    await h.start();
    apps = await h.allowlisted(['CLAUDE_CODE', 'CODEX']);
    await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '30 days'`);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
    notice = await h.published({ includesAccountIdentity: true });
  }, 240000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  const sql = () => h.ctx.sql;
  const resultsOf = (res: { body: unknown }) => (res.body as { data: { results: DayResult[] } }).data.results;

  async function enrollWithAccount(holder: ApiAccount, operator: ApiAccount = h.it1) {
    const device = await h.registered(holder.employeeId, {}, operator);
    const registrationId = device.registrationId as string;
    const scanDoc = await h.scan(operator);
    await h.recordSignature(registrationId, { documentId: scanDoc, noticeVersionId: notice.id }, operator).expect(201);
    await h.acknowledge(holder, registrationId, notice.id).expect(201);
    const code = h.dataOf<{ code: string }>(
      await h.createCode(registrationId, { collectorKind: 'AI_COLLECTOR' }, operator).expect(201),
    ).code;
    const enrolled = h.dataOf<{ token: string }>(await h.enroll(code).expect(201));

    return { device, registrationId, token: enrolled.token };
  }

  async function collectRelativeDays(
    holder: ApiAccount,
    operator: ApiAccount,
    days: Array<{
      date: string;
      tools: Array<{
        tool: 'CODEX' | 'CLAUDE_CODE';
        coverage: 'COVERED' | 'PARTIAL';
        responses: number;
        totalTokens: number;
        accounts?: Array<{ ref: string; email: string | null; responses: number; totalTokens: number }>;
      }>;
    }>,
  ) {
    const setup = await enrollWithAccount(holder, operator);
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '15 days' WHERE id = $1`, [
      setup.registrationId,
    ]);
    const acceptFromAt = await h.sessionAcceptFromAt(setup.token);
    const res = await h
      .sendUsage(setup.token, {
        generatedAt: new Date().toISOString(),
        acceptFromAt,
        days,
      })
      .expect(200);
    expect(resultsOf(res).every((r) => r.outcome === 'ACCEPTED')).toBe(true);

    return setup;
  }

  it('VD-I4: rejects only the single out-of-range day (>50k responses or >20B tokens), keeps valid days and normalizes heavy legitimate days', async () => {
    const today = h.today();
    const d1 = addDays(today, -4);
    const d2 = addDays(today, -3);
    const d3 = addDays(today, -2);
    const d4 = addDays(today, -1);
    const emp = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4-EMP',
      email: 'i4.emp@acme.vn',
      role: 'EMPLOYEE',
    });
    const { device, token } = await h.collected(emp, notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '15 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = await h.sessionAcceptFromAt(token);

    const res = await h
      .sendUsage(token, {
        generatedAt: new Date().toISOString(),
        acceptFromAt,
        days: [
          {
            date: d1,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 6_654, totalTokens: 2_090_000_000 }],
          },
          {
            date: d2,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 50_000, totalTokens: 20_000_000_000 }],
          },
          {
            date: d3,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 50_001, totalTokens: 100 }],
          },
          {
            date: d4,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 10, totalTokens: 20_000_000_001 }],
          },
        ],
      })
      .expect(200);

    expect(resultsOf(res)).toEqual([
      { date: d1, outcome: 'ACCEPTED', reasonCode: null },
      { date: d2, outcome: 'ACCEPTED', reasonCode: null },
      { date: d3, outcome: 'REJECTED', reasonCode: 'VALUE_OUT_OF_RANGE' },
      { date: d4, outcome: 'REJECTED', reasonCode: 'VALUE_OUT_OF_RANGE' },
    ]);

    const { rows: kept } = await sql().query<{ date: string; responses: number; total_tokens: string }>(
      `SELECT to_char(usage_date, 'YYYY-MM-DD') AS date, responses, total_tokens::text
         FROM ai_usage_days WHERE registration_id = $1 ORDER BY usage_date`,
      [registrationId],
    );
    expect(kept).toEqual([
      { date: d1, responses: 6654, total_tokens: '2090000000' },
      { date: d2, responses: 50000, total_tokens: '20000000000' },
    ]);

    const rejections = h.dataOf<{ items: Array<{ reasonCode: string }> }>(
      await h.deviceRejections(device.id).expect(200),
    ).items;
    expect(rejections.filter((r) => r.reasonCode === 'VALUE_OUT_OF_RANGE')).toHaveLength(2);
    expect(apps.CODEX).toBeDefined();
  });

  it('VD-I4b: clears selected tool days + cascading account rows, logs audit/notice, allows resend to restore, and is idempotent on repeat', async () => {
    const today = h.today();
    const d1 = addDays(today, -3);
    const d2 = addDays(today, -2);
    const d3 = addDays(today, -1);
    const dept = await createDepartment(h.ctx, h.admin, { code: 'CORR-DES', name: 'Correction Design' });
    const itDes = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'CORR-IT-DES',
      email: 'corr.itdes@acme.vn',
      role: 'IT_ADMIN',
      departmentId: dept.id,
    });
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [dept.id, itDes.employeeId]);
    const holder = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'CORR-H1',
      email: 'corr.h1@acme.vn',
      role: 'EMPLOYEE',
      departmentId: dept.id,
    });

    const { device, registrationId, token } = await collectRelativeDays(holder, itDes, [
      {
        date: d1,
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 120,
            totalTokens: 5000,
            accounts: [{ ref: REF_R, email: 'corr.h1@acme.vn', responses: 120, totalTokens: 5000 }],
          },
        ],
      },
      {
        date: d2,
        tools: [
          { tool: 'CODEX', coverage: 'PARTIAL', responses: 80, totalTokens: 4000 },
          { tool: 'CLAUDE_CODE', coverage: 'PARTIAL', responses: 10, totalTokens: 500 },
        ],
      },
      {
        date: d3,
        tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 15, totalTokens: 600 }],
      },
    ]);

    const body = {
      from: d1,
      to: d2,
      tool: 'CODEX',
      reason: 'Imported anomaly from local tool cache',
    };
    const cleared = await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itDes))
      .send(body)
      .expect(200);
    expect(cleared.body).toMatchObject({
      success: true,
      message: 'USAGE_CORRECTION.APPLIED',
      data: { deletedDays: 2 },
    });

    const { rows: remaining } = await sql().query<{ tool: string; date: string }>(
      `SELECT tool::text, to_char(usage_date, 'YYYY-MM-DD') AS date FROM ai_usage_days WHERE registration_id = $1 ORDER BY date, tool`,
      [registrationId],
    );
    expect(remaining).toEqual([
      { tool: 'CLAUDE_CODE', date: d2 },
      { tool: 'CODEX', date: d3 },
    ]);

    const { rows: remainingAccounts } = await sql().query(
      `SELECT 1 FROM ai_usage_account_days WHERE registration_id = $1 AND tool = 'CODEX'`,
      [registrationId],
    );
    expect(remainingAccounts).toHaveLength(0);

    const { rows: audits } = await sql().query<{ action: string; resource_type: string; resource_id: string }>(
      `SELECT action, resource_type, resource_id FROM audit_events WHERE action = 'COLLECTOR_DATA.CORRECTED' AND resource_id = $1`,
      [device.id],
    );
    expect(audits).toHaveLength(1);

    const { rows: notices } = await sql().query<{ code: string; params: Record<string, unknown> }>(
      `SELECT code, params FROM in_app_notifications WHERE code = 'COLLECTOR_DATA_CORRECTED' AND recipient_employee_id = $1`,
      [holder.employeeId],
    );
    expect(notices).toEqual([
      {
        code: 'COLLECTOR_DATA_CORRECTED',
        params: {
          deviceId: device.id,
          tool: 'CODEX',
          from: d1,
          to: d2,
          reason: 'Imported anomaly from local tool cache',
        },
      },
    ]);

    // Resending realistic data (12) restores the day cleanly.
    const acceptFromAt = await h.sessionAcceptFromAt(token);
    const resend = await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() + 1_000).toISOString(),
        acceptFromAt,
        days: [{ date: d1, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 12, totalTokens: 500 }] }],
      })
      .expect(200);
    expect(resultsOf(resend)).toEqual([{ date: d1, outcome: 'ACCEPTED', reasonCode: null }]);

    // Repeating an identical clear is idempotent for the remaining range (`d2` already gone -> only `d1` left, then 0).
    await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itDes))
      .send(body)
      .expect(200);
    const repeat = await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itDes))
      .send(body)
      .expect(200);
    expect(repeat.body).toMatchObject({ data: { deletedDays: 0 } });
  });

  it('VD-I4d: blocks the IT Admin with SELF_CHANGE_FORBIDDEN even when their prior holding on the device was in another department outside their charge', async () => {
    const today = h.today();
    const dOld = addDays(today, -12);
    const d1 = addDays(today, -2);
    const d2 = addDays(today, -1);
    const des = await createDepartment(h.ctx, h.admin, { code: 'I4D-DES', name: 'I4D Design' });
    const mil = await createDepartment(h.ctx, h.admin, { code: 'I4D-MIL', name: 'I4D Military' });
    const itDes = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4D-ITDES',
      email: 'i4d.itdes@acme.vn',
      role: 'IT_ADMIN',
      departmentId: mil.id,
    });
    const itMil = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4D-ITMIL',
      email: 'i4d.itmil@acme.vn',
      role: 'IT_ADMIN',
      departmentId: mil.id,
    });
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [des.id, itDes.employeeId]);
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [mil.id, itMil.employeeId]);

    const desEmp = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4D-EMP',
      email: 'i4d.emp@acme.vn',
      role: 'EMPLOYEE',
      departmentId: des.id,
    });

    const { device, registrationId: desRegId } = await collectRelativeDays(desEmp, itDes, [
      { date: d1, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 20, totalTokens: 1000 }] },
      { date: d2, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 25, totalTokens: 1200 }] },
    ]);

    // Seed an earlier registration of the same machine held by `itDes` while in out-of-scope `mil`.
    const oldRegId = randomUUID();
    await sql().query(
      `INSERT INTO device_registrations (id, organization_id, device_id, holder_employee_id, valid_from, valid_until, ended_at, end_cause, acknowledged_from, created_by_app_user_id)
       VALUES ($1, $2, $3, $4, $5::date, $6::date, now() - interval '10 days', 'HOLDER_CHANGED'::"DeviceRegistrationEndCause", now() - interval '30 days', $7)`,
      [
        oldRegId,
        h.seed.organizationId,
        device.id,
        itDes.employeeId,
        addDays(today, -30),
        addDays(today, -10),
        itMil.appUserId,
      ],
    );
    await sql().query(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id, usage_date, coverage, responses, total_tokens, generated_at, content_hash)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'PARTIAL'::"UsageCoverage", 9, 400, now(), 'h')`,
      [h.seed.organizationId, device.id, oldRegId, randomUUID(), apps.CODEX, dOld],
    );

    const res = await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itDes))
      .send({ from: dOld, to: d2, tool: 'CODEX', reason: 'Attempt to clear own device history' })
      .expect(403);
    expect(h.codeOf(res)).toBe('USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN');

    const { rows } = await sql().query(`SELECT 1 FROM ai_usage_days WHERE registration_id = ANY($1::uuid[])`, [
      [oldRegId, desRegId],
    ]);
    expect(rows).toHaveLength(3);
  });

  it('VD-I4e: denies (a) another-department IT Admin and (b) fallback reader when department IT Admin is locked, while preserving read access on (b)', async () => {
    const today = h.today();
    const d1 = addDays(today, -2);
    const des = await createDepartment(h.ctx, h.admin, { code: 'I4E-DES', name: 'I4E Design' });
    const eng = await createDepartment(h.ctx, h.admin, { code: 'I4E-ENG', name: 'I4E Engineering' });
    const itDes = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4E-ITDES',
      email: 'i4e.itdes@acme.vn',
      role: 'IT_ADMIN',
      departmentId: des.id,
    });
    const itEng = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4E-ITENG',
      email: 'i4e.iteng@acme.vn',
      role: 'IT_ADMIN',
      departmentId: eng.id,
    });
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [des.id, itDes.employeeId]);
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [eng.id, itEng.employeeId]);

    const desEmp = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'I4E-EMP',
      email: 'i4e.emp@acme.vn',
      role: 'EMPLOYEE',
      departmentId: des.id,
    });
    const { device, registrationId } = await collectRelativeDays(desEmp, itDes, [
      { date: d1, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 15, totalTokens: 700 }] },
    ]);

    const body = { from: d1, to: d1, tool: 'CODEX', reason: 'Cross department clean up' };

    // (a) Other-department IT Admin cannot correct a device in des.
    const otherRes = await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itEng))
      .send(body)
      .expect(403);
    expect(h.codeOf(otherRes)).toBe('AUTHORIZATION.FORBIDDEN');

    // (b) Lock itDes so itEng becomes fallback reader for des: read succeeds, write still returns FORBIDDEN.
    await sql().query(`UPDATE app_users SET status = 'LOCKED' WHERE employee_id = $1`, [itDes.employeeId]);
    await h.deviceUsage(device.id, '', itEng).expect(200);
    const fallbackRes = await request(h.server())
      .post(`/api/v1/devices/${device.id}/usage-corrections`)
      .set(h.as(itEng))
      .send(body)
      .expect(403);
    expect(h.codeOf(fallbackRes)).toBe('AUTHORIZATION.FORBIDDEN');

    const { rows } = await sql().query(`SELECT 1 FROM ai_usage_days WHERE registration_id = $1`, [registrationId]);
    expect(rows).toHaveLength(1);
  });
});
