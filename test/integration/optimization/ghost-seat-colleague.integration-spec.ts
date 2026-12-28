import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import { UsageCollectorListener } from '../../../src/modules/optimization/usage-rules/collector/usage-collector.listener';
import { UsageNegationService } from '../../../src/modules/optimization/usage-rules/usage-negation.service';
import { UsageRulesRepo } from '../../../src/modules/optimization/usage-rules/usage-rules.repo';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { UsageEvidenceApi } from '../../../src/modules/usage/public/usage-evidence.api';
import {
  CollectorUsageListeners,
  type CollectorUsagePair,
} from '../../../src/modules/usage/public/usage.extension-points';
import { NOTICE_TEXT, type NoticeWire, type SessionWire } from '../../support/devices-harness';
import { seedUsageEvidence } from '../../support/ghost-seat-usage-evidence';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const refAt = (n: number) => n.toString(16).padStart(64, '0');
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

interface RecRow {
  id: string;
  state: string;
  close_reason: string | null;
  activity_after_decision_on: string | null;
}

describe('Immediate pair-level collector negation for account owners (B12, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let seq = 0;

  const today = () => TODAY;
  const usableOn = () => addDays(today(), -105);
  const decidedOn = () => addDays(today(), -6);
  const dayRecent = () => addDays(today(), -4);
  const dayBeforeDecision = () => addDays(today(), -8);

  const nextPerson = async (prefix: string) => {
    seq += 1;
    const code = `${prefix}${seq}`;
    const employeeId = await h.person(code);

    return { code, employeeId, workEmail: `${code.toLowerCase()}@acme.vn` };
  };

  const enrollCollector = async (employeeId: string) => {
    const machine = await h.registrationOf(employeeId, today());
    await h.ctx.sql.query(
      `INSERT INTO device_signature_records (id, organization_id, registration_id, document_id, notice_version_id, signer_employee_id, recorded_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, gen_random_uuid(), $3, $4, $5)`,
      [h.seed.organizationId, machine.registrationId, notice.id, employeeId, h.it1.appUserId],
    );
    await h.ctx.sql.query(`ALTER TABLE device_registrations DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(
        `UPDATE device_registrations
            SET valid_from = $2::timestamptz, acknowledged_from = $2::timestamptz
          WHERE id = $1`,
        [machine.registrationId, `${usableOn()}T00:00:00.000Z`],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE device_registrations ENABLE TRIGGER USER`);
    }
    const codeRes = await request(h.server())
      .post(`/api/v1/device-registrations/${machine.registrationId}/enrollment-codes`)
      .set(h.as(h.it1))
      .send({ collectorKind: 'AI_COLLECTOR' })
      .expect(201);
    const enrollRes = await request(h.server())
      .post('/api/v1/device-enrollments')
      .set('Idempotency-Key', `key-${randomUUID()}`)
      .send({ enrollmentCode: h.dataOf<{ code: string }>(codeRes).code })
      .expect(201);
    const token = h.dataOf<{ token: string }>(enrollRes).token;
    const sessionRes = await request(h.server())
      .get('/api/v1/device-session')
      .set({ Authorization: `Bearer ${token}` })
      .expect(200);
    const acceptFromAt = h.dataOf<SessionWire>(sessionRes).acceptFromAt as string;

    return { ...machine, token, acceptFromAt };
  };

  const publishAllowlist = async (entries: Array<{ tool: 'CODEX' | 'CLAUDE_CODE'; applicationId: string }>) => {
    await request(h.server())
      .post('/api/v1/collector-allowlist-versions')
      .set(h.as(h.it1))
      .send({ reason: `B12 allowlist ${randomUUID()}`, aiTools: entries })
      .expect(201);
    await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(
        `UPDATE collector_allowlist_versions SET published_at = $1::timestamptz
          WHERE version_number = (SELECT max(version_number) FROM collector_allowlist_versions)`,
        [`${usableOn()}T00:00:00.000Z`],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  };

  const sendBatch = (
    token: string,
    acceptFromAt: string,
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
    generatedAt: Date = new Date(),
  ) =>
    request(h.server())
      .post('/api/v1/ai-usage-batches')
      .set({ Authorization: `Bearer ${token}` })
      .send({ generatedAt: generatedAt.toISOString(), acceptFromAt, days });

  const seedG3 = async (input: {
    employeeId: string;
    applicationId: string;
    state?: 'OPEN' | 'RECLAIM_DECIDED';
    decidedOnDate?: string;
  }) => {
    const { rows: seatRows } = await h.ctx.sql.query<{ id: string; plan_id: string; subscription_id: string | null }>(
      `SELECT la.id, la.plan_id, la.subscription_id
         FROM license_assignments la
         JOIN plans p ON p.id = la.plan_id
        WHERE la.employee_id = $1 AND p.application_id = $2 AND la.valid_until IS NULL
        LIMIT 1`,
      [input.employeeId, input.applicationId],
    );
    const seat = seatRows[0];
    const runId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO ghost_seat_rule_runs (id, organization_id, rule_set, period_key, status, attempt, started_at, finished_at)
       VALUES ($1, $2, 'G3_G4', $3, 'COMPLETED', 1, now(), now())`,
      [runId, h.seed.organizationId, `b12-${randomUUID()}`],
    );
    const recId = randomUUID();
    const state = input.state ?? 'OPEN';
    await h.ctx.sql.query(
      `INSERT INTO ghost_seat_recommendations (
         id, organization_id, "group", state, tier, application_id, plan_id, subscription_id, assignment_id, seat_chain_id,
         employee_id, department_id, confidence, activity_status, inactive_days, last_active_date, other_account_days,
         evidence, created_run_id, updated_at
       ) VALUES (
         $1, $2, 'G3', $3::"GhostSeatState", 'ACTION', $4, $5, $6, $7, $7,
         $8, $9, 'HIGH', 'NEVER_ACTIVE', NULL, NULL, 0,
         $10::jsonb, $11, now()
       )`,
      [
        recId,
        h.seed.organizationId,
        state,
        input.applicationId,
        seat.plan_id,
        seat.subscription_id,
        seat.id,
        input.employeeId,
        h.seed.departmentId,
        JSON.stringify(seedUsageEvidence('G3', input.employeeId, seat.plan_id)),
        runId,
      ],
    );
    if (state === 'RECLAIM_DECIDED' && input.decidedOnDate) {
      await h.ctx.sql.query(
        `INSERT INTO ghost_seat_decisions (
           organization_id, recommendation_id, choice, reason, decided_on,
           decided_by_employee_id, decided_by_app_user_id, decider_department_id, decider_roles
         ) VALUES ($1, $2, 'RECLAIM', 'Unused seat', $3::date, $4, $5, $6, ARRAY['MANAGER'])`,
        [h.seed.organizationId, recId, input.decidedOnDate, h.it1.employeeId, h.it1.appUserId, h.seed.departmentId],
      );
    }

    return recId;
  };

  const recOf = async (id: string): Promise<RecRow> =>
    (
      await h.ctx.sql.query<RecRow>(
        `SELECT id, state::text, close_reason::text, to_char(activity_after_decision_on, 'YYYY-MM-DD') AS activity_after_decision_on
           FROM ghost_seat_recommendations WHERE id = $1`,
        [id],
      )
    ).rows[0];

  const activeDaysOf = async (applicationId: string, employeeId: string): Promise<string[]> => {
    const ev = await h.ctx.app
      .get(UsageEvidenceApi)
      .evidenceFor({ applicationId, employeeIds: [employeeId], asOf: today() });
    return (
      ev.sources.find((s) => s.kind === 'COLLECTOR')?.employees.find((e) => e.employeeId === employeeId)?.activeDates ??
      []
    );
  };

  beforeAll(async () => {
    await h.start();
    pretendBusinessToday(h.ctx.app, today());
    const res = await request(h.server())
      .post('/api/v1/monitoring-notice-versions')
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({
        ...NOTICE_TEXT,
        includesToolStatus: false,
        includesAccountIdentity: true,
        requiresReacknowledgement: true,
      })
      .expect(201);
    notice = h.dataOf<NoticeWire>(res);
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
    pretendBusinessToday(h.ctx.app, today());
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-14 & VD-14e: email backfill on existing ref negates colleague G3 and drops holder credit; unattributed stays credited to holder', async () => {
    const app = await h.usageApp();
    const lan = await nextPerson('B12-14L');
    const minh = await nextPerson('B12-14M');
    const minh2 = await nextPerson('B12-14M2');
    await h.seatsOn(app.subscriptionId!, [
      { code: lan.code, grantedOn: usableOn() },
      { code: minh.code, grantedOn: usableOn() },
      { code: minh2.code, grantedOn: usableOn() },
    ]);
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const colLan = await enrollCollector(lan.employeeId);

    // VD-14: first batch sends 6 responses attributed to ref(1) with email=null -> Lan credited
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 6,
            totalTokens: 600,
            accounts: [{ ref: refAt(1), email: null, responses: 6, totalTokens: 600 }],
          },
        ],
      },
    ]).expect(200);
    expect(await activeDaysOf(app.applicationId, lan.employeeId)).toEqual([dayRecent()]);
    const recMinh = await seedG3({ employeeId: minh.employeeId, applicationId: app.applicationId });

    // Second batch resolves ref(1) email to Minh -> ACCEPTED, Minh's G3 NEGATED, Lan loses that day
    const r2 = await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 6,
            totalTokens: 600,
            accounts: [{ ref: refAt(1), email: minh.workEmail, responses: 6, totalTokens: 600 }],
          },
        ],
      },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ outcome: string }> }>(r2).results[0].outcome).toBe('ACCEPTED');
    expect(await recOf(recMinh)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
    expect(await activeDaysOf(app.applicationId, lan.employeeId)).toEqual([]);

    // Resend exact same -> UNCHANGED
    const r3 = await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 6,
            totalTokens: 600,
            accounts: [{ ref: refAt(1), email: minh.workEmail, responses: 6, totalTokens: 600 }],
          },
        ],
      },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ outcome: string }> }>(r3).results[0].outcome).toBe('UNCHANGED');

    // VD-14e: first batch has NO accounts (unattributed=6), then batch adds minh2 -> minh2 NEGATED AND Lan keeps day
    const d14e = addDays(today(), -3);
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      { date: d14e, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 6, totalTokens: 600 }] },
    ]).expect(200);
    const recMinh2 = await seedG3({ employeeId: minh2.employeeId, applicationId: app.applicationId });
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: d14e,
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 6,
            totalTokens: 600,
            accounts: [{ ref: refAt(2), email: minh2.workEmail, responses: 6, totalTokens: 600 }],
          },
        ],
      },
    ]).expect(200);
    expect(await recOf(recMinh2)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
    expect(await activeDaysOf(app.applicationId, lan.employeeId)).toEqual([d14e]);
  });

  it('VD-14b, VD-14f, VD-14g, VD-5k, §1.4 conflict: RECLAIM_DECIDED flag, mapping/work-email recognition, unchanged tool omitted, 0-resp & conflict omit colleague', async () => {
    const appCodex = await h.usageApp();
    const appClaude = await h.usageApp();
    const lan = await nextPerson('B12-FL');
    const minhA = await nextPerson('B12-FMA'); // recognized via mapping only
    const minhB = await nextPerson('B12-FMB'); // recognized via work email only
    const minhDec = await nextPerson('B12-FMD'); // RECLAIM_DECIDED
    const minhZero = await nextPerson('B12-FMZ'); // 0-response & conflict

    await h.seatsOn(appCodex.subscriptionId!, [
      { code: lan.code, grantedOn: usableOn() },
      { code: minhA.code, grantedOn: usableOn() },
      { code: minhB.code, grantedOn: usableOn() },
      { code: minhDec.code, grantedOn: usableOn() },
      { code: minhZero.code, grantedOn: usableOn() },
    ]);
    await h.seatsOn(appClaude.subscriptionId!, [{ code: lan.code, grantedOn: usableOn() }]);
    // Give minhA and minhB different seat account emails so recognition relies ONLY on mapping / work email (VD-14f)
    await h.ctx.sql.query(`ALTER TABLE license_assignments DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(
        `UPDATE license_assignments SET account_identifier = 'minha.seat@acme.vn', normalized_account_identifier = 'minha.seat@acme.vn'
          WHERE employee_id = $1`,
        [minhA.employeeId],
      );
      await h.ctx.sql.query(
        `UPDATE license_assignments SET account_identifier = 'minhb.seat@acme.vn', normalized_account_identifier = 'minhb.seat@acme.vn'
          WHERE employee_id = $1`,
        [minhB.employeeId],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE license_assignments ENABLE TRIGGER USER`);
    }
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (
         id, organization_id, application_id, identifier_type, normalized_identifier,
         raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id
       ) VALUES ($1, $2, $3, 'EMAIL', 'minha.partner@doitac.vn', 'minha.partner@doitac.vn', $4, 'MANUAL', 'HIGH', $5)`,
      [randomUUID(), h.seed.organizationId, appCodex.applicationId, minhA.employeeId, h.it1.appUserId],
    );

    await publishAllowlist([
      { tool: 'CODEX', applicationId: appCodex.applicationId },
      { tool: 'CLAUDE_CODE', applicationId: appClaude.applicationId },
    ]);
    const colLan = await enrollCollector(lan.employeeId);

    const recA = await seedG3({ employeeId: minhA.employeeId, applicationId: appCodex.applicationId });
    const recB = await seedG3({ employeeId: minhB.employeeId, applicationId: appCodex.applicationId });
    const recDec = await seedG3({
      employeeId: minhDec.employeeId,
      applicationId: appCodex.applicationId,
      state: 'RECLAIM_DECIDED',
      decidedOnDate: decidedOn(),
    });
    const recZero = await seedG3({ employeeId: minhZero.employeeId, applicationId: appCodex.applicationId });

    // VD-14b(b): day BEFORE decision -> RECLAIM_DECIDED untouched; VD-14f(a)+(b) -> both NEGATED
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayBeforeDecision(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 12,
            totalTokens: 1200,
            accounts: [
              { ref: refAt(10), email: 'minha.partner@doitac.vn', responses: 4, totalTokens: 400 },
              { ref: refAt(11), email: minhB.workEmail, responses: 4, totalTokens: 400 },
              { ref: refAt(12), email: minhDec.workEmail, responses: 4, totalTokens: 400 },
            ],
          },
        ],
      },
    ]).expect(200);
    expect(await recOf(recA)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
    expect(await recOf(recB)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
    expect(await recOf(recDec)).toMatchObject({ state: 'RECLAIM_DECIDED', activity_after_decision_on: null });

    // VD-14b(a): day AFTER decision -> RECLAIM_DECIDED flagged with that day
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 4,
            totalTokens: 400,
            accounts: [{ ref: refAt(12), email: minhDec.workEmail, responses: 4, totalTokens: 400 }],
          },
        ],
      },
    ]).expect(200);
    expect(await recOf(recDec)).toMatchObject({ state: 'RECLAIM_DECIDED', activity_after_decision_on: dayRecent() });

    // VD-14g: seed Codex=5 and Claude=5, then resend Codex=8 and Claude=5 -> event only contains Codex pair
    const d14g = addDays(today(), -2);
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: d14g,
        tools: [
          { tool: 'CODEX', coverage: 'PARTIAL', responses: 5, totalTokens: 500 },
          { tool: 'CLAUDE_CODE', coverage: 'PARTIAL', responses: 5, totalTokens: 500 },
        ],
      },
    ]).expect(200);
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: d14g,
        tools: [
          { tool: 'CODEX', coverage: 'PARTIAL', responses: 8, totalTokens: 800 },
          { tool: 'CLAUDE_CODE', coverage: 'PARTIAL', responses: 5, totalTokens: 500 },
        ],
      },
    ]).expect(200);
    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(expect.anything(), {
      pairs: [{ applicationId: appCodex.applicationId, employeeId: lan.employeeId }],
    });

    // VD-5k: 0-response minhZero -> event does NOT contain minhZero, recZero stays OPEN
    emitSpy.mockClear();
    const d5k = addDays(today(), -1);
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: d5k,
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 10,
            totalTokens: 1005,
            accounts: [
              { ref: refAt(13), email: 'x@gmail.com', responses: 10, totalTokens: 1000 },
              { ref: refAt(14), email: minhZero.workEmail, responses: 0, totalTokens: 5 },
            ],
          },
        ],
      },
    ]).expect(200);
    expect(emitSpy).toHaveBeenCalledWith(expect.anything(), {
      pairs: [{ applicationId: appCodex.applicationId, employeeId: lan.employeeId }],
    });
    expect(await recOf(recZero)).toMatchObject({ state: 'OPEN', close_reason: null });

    // §1.4 conflict: seed ref(15) with x@gmail.com, then send conflicting minhZero.workEmail -> conflicted -> NO pair for minhZero
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: today(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 5,
            totalTokens: 500,
            accounts: [{ ref: refAt(15), email: 'x@gmail.com', responses: 5, totalTokens: 500 }],
          },
        ],
      },
    ]).expect(200);
    emitSpy.mockClear();
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: today(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 5,
            totalTokens: 500,
            accounts: [{ ref: refAt(15), email: minhZero.workEmail, responses: 5, totalTokens: 500 }],
          },
        ],
      },
    ]).expect(200);
    expect(emitSpy).toHaveBeenCalledWith(expect.anything(), {
      pairs: [{ applicationId: appCodex.applicationId, employeeId: lan.employeeId }],
    });
    expect(await recOf(recZero)).toMatchObject({ state: 'OPEN', close_reason: null });
  });

  it('VD-14c: two concurrent cross-account batches in both orders never deadlock (0 40P01), lock exact 3 pairs before lockMany, and negate all 4 G3s', async () => {
    for (const order of ['LAN_FIRST', 'MINH_FIRST'] as const) {
      const appA = await h.usageApp();
      const appB = await h.usageApp();
      const lan = await nextPerson(`B12-14CL-${order}`);
      const minh = await nextPerson(`B12-14CM-${order}`);
      await h.seatsOn(appA.subscriptionId!, [
        { code: lan.code, grantedOn: usableOn() },
        { code: minh.code, grantedOn: usableOn() },
      ]);
      await h.seatsOn(appB.subscriptionId!, [
        { code: lan.code, grantedOn: usableOn() },
        { code: minh.code, grantedOn: usableOn() },
      ]);
      await publishAllowlist([
        { tool: 'CODEX', applicationId: appA.applicationId },
        { tool: 'CLAUDE_CODE', applicationId: appB.applicationId },
      ]);
      const colLan = await enrollCollector(lan.employeeId);
      const colMinh = await enrollCollector(minh.employeeId);

      const recALan = await seedG3({ employeeId: lan.employeeId, applicationId: appA.applicationId });
      const recAMinh = await seedG3({ employeeId: minh.employeeId, applicationId: appA.applicationId });
      const recBLan = await seedG3({ employeeId: lan.employeeId, applicationId: appB.applicationId });
      const recBMinh = await seedG3({ employeeId: minh.employeeId, applicationId: appB.applicationId });

      const rulesRepo = h.ctx.app.get(UsageRulesRepo);
      const gsRepo = h.ctx.app.get(GhostSeatRepo);
      const listeners = h.ctx.app.get(CollectorUsageListeners);
      const origLock = rulesRepo.lockUsageEvidence.bind(rulesRepo);
      const origLockMany = gsRepo.lockMany.bind(gsRepo);
      const origEmit = listeners.emit.bind(listeners);

      const emittedBatches: CollectorUsagePair[][] = [];
      const lockedBatches: CollectorUsagePair[][] = [];
      const trace: string[] = [];

      jest.spyOn(listeners, 'emit').mockImplementation(async (tx, ev) => {
        emittedBatches.push([...ev.pairs]);
        return origEmit(tx, ev);
      });
      jest.spyOn(rulesRepo, 'lockUsageEvidence').mockImplementation(async (tx, pairs) => {
        lockedBatches.push([...pairs]);
        trace.push('lockUsageEvidence');
        return origLock(tx, pairs);
      });
      jest.spyOn(gsRepo, 'lockMany').mockImplementation(async (tx, ids) => {
        trace.push('lockMany');
        return origLockMany(tx, ids);
      });

      const lanReq = () =>
        sendBatch(colLan.token, colLan.acceptFromAt, [
          {
            date: dayRecent(),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(50), email: minh.workEmail, responses: 3, totalTokens: 300 }],
              },
              {
                tool: 'CLAUDE_CODE',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(51), email: lan.workEmail, responses: 3, totalTokens: 300 }],
              },
            ],
          },
        ]);
      const minhReq = () =>
        sendBatch(colMinh.token, colMinh.acceptFromAt, [
          {
            date: dayRecent(),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(52), email: lan.workEmail, responses: 3, totalTokens: 300 }],
              },
              {
                tool: 'CLAUDE_CODE',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(53), email: minh.workEmail, responses: 3, totalTokens: 300 }],
              },
            ],
          },
        ]);

      const [res1, res2] =
        order === 'LAN_FIRST' ? await Promise.all([lanReq(), minhReq()]) : await Promise.all([minhReq(), lanReq()]);
      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);

      const sortPairs = (ps: CollectorUsagePair[]) =>
        [...ps].sort(
          (a, b) => a.applicationId.localeCompare(b.applicationId) || a.employeeId.localeCompare(b.employeeId),
        );
      const expectedLan = sortPairs([
        { applicationId: appA.applicationId, employeeId: lan.employeeId },
        { applicationId: appA.applicationId, employeeId: minh.employeeId },
        { applicationId: appB.applicationId, employeeId: lan.employeeId },
      ]);
      const expectedMinh = sortPairs([
        { applicationId: appA.applicationId, employeeId: lan.employeeId },
        { applicationId: appA.applicationId, employeeId: minh.employeeId },
        { applicationId: appB.applicationId, employeeId: minh.employeeId },
      ]);

      expect(emittedBatches).toHaveLength(2);
      expect(lockedBatches).toHaveLength(2);
      expect(emittedBatches.map(sortPairs)).toEqual(expect.arrayContaining([expectedLan, expectedMinh]));
      expect(lockedBatches.map(sortPairs)).toEqual(expect.arrayContaining([expectedLan, expectedMinh]));
      // First lockUsageEvidence precedes first lockMany
      expect(trace.indexOf('lockUsageEvidence')).toBeLessThan(trace.indexOf('lockMany'));

      for (const recId of [recALan, recAMinh, recBLan, recBMinh]) {
        expect(await recOf(recId)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
      }
      jest.restoreAllMocks();
      pretendBusinessToday(h.ctx.app, today());
    }
  });

  it('VD-14d: savepoint rollback keeps usage-evidence advisory lock held for colleague until batch COMMIT so weekly pass waits and sees fresh usage', async () => {
    const app = await h.usageApp();
    const lan = await nextPerson('B12-14DL');
    const minh = await nextPerson('B12-14DM');
    const other = await nextPerson('B12-14DO');
    await h.seatsOn(app.subscriptionId!, [
      { code: lan.code, grantedOn: usableOn() },
      { code: minh.code, grantedOn: usableOn() },
      { code: other.code, grantedOn: usableOn() },
    ]);
    const src = await h.source(app.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(src.id, h.report(['email', 'last_active'], [[other.workEmail, addDays(today(), -1)]]), {
      coverageFrom: addDays(today(), -100),
      coverageTo: addDays(today(), -1),
    });
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const colLan = await enrollCollector(lan.employeeId);
    const recMinh = await seedG3({ employeeId: minh.employeeId, applicationId: app.applicationId });

    const rulesRepo = h.ctx.app.get(UsageRulesRepo);
    const negation = h.ctx.app.get(UsageNegationService);
    const listener = h.ctx.app.get(UsageCollectorListener);
    const origFenced = rulesRepo.fenced.bind(rulesRepo);

    jest
      .spyOn((listener as unknown as { logger: { error: (m: string) => void } }).logger, 'error')
      .mockImplementation(() => undefined);
    jest.spyOn(negation, 'negateForPeople').mockRejectedValueOnce(new Error('VD-14d savepoint rollback'));

    let releaseCommit!: () => void;
    const commitGate = new Promise<void>((r) => (releaseCommit = r));
    let notifyAfterRollback!: () => void;
    const afterRollback = new Promise<void>((r) => (notifyAfterRollback = r));

    jest.spyOn(rulesRepo, 'fenced').mockImplementation(async (tx, work) => {
      const result = await origFenced(tx, work);
      expect(result.kept).toBe(false);
      notifyAfterRollback();
      await commitGate;

      return result;
    });

    const batchPromise = sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 5,
            totalTokens: 500,
            accounts: [{ ref: refAt(60), email: minh.workEmail, responses: 5, totalTokens: 500 }],
          },
        ],
      },
    ]).then((res) => res);

    await afterRollback;
    const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(new Date());
    await waitForLockWaiters(h.ctx.sql, 1);

    // Weekly pass is blocked waiting on Minh's advisory lock held by Lan's batch after savepoint rollback!
    releaseCommit();
    const [batchRes] = await Promise.all([batchPromise, weeklyPromise]);
    expect(batchRes.status).toBe(200);
    // Once batch commits, weekly pass reads fresh data and negates Minh's G3
    expect(await recOf(recMinh)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
  });

  it('VD-60: resending 0 responses with colleague seat email on an already positive day emits pair event, credits colleague and negates G3', async () => {
    const app = await h.usageApp();
    const lan = await nextPerson('M1-60L');
    const minh = await nextPerson('M1-60M');
    const minhSeatEmail = `minh-seat-only-${seq}@acme.vn`;
    await h.seatsOn(app.subscriptionId!, [
      { code: lan.code, grantedOn: usableOn() },
      { code: minh.code, account: minhSeatEmail, grantedOn: usableOn() },
    ]);
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const colLan = await enrollCollector(lan.employeeId);
    const recMinh = await seedG3({ employeeId: minh.employeeId, applicationId: app.applicationId });

    // First send: Lan's machine reports 6 responses under ref(61) without email
    await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 6,
            totalTokens: 600,
            accounts: [{ ref: refAt(61), email: null, responses: 6, totalTokens: 600 }],
          },
        ],
      },
    ]).expect(200);

    // Second send: same day, 0 responses on tool and ref(61), now carrying Minh's seat-only email
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');
    const resend = await sendBatch(colLan.token, colLan.acceptFromAt, [
      {
        date: dayRecent(),
        tools: [
          {
            tool: 'CODEX',
            coverage: 'PARTIAL',
            responses: 0,
            totalTokens: 0,
            accounts: [{ ref: refAt(61), email: minhSeatEmail, responses: 0, totalTokens: 0 }],
          },
        ],
      },
    ]).expect(200);

    expect(h.dataOf<{ results: Array<{ outcome: string }> }>(resend).results[0].outcome).toBe('ACCEPTED');
    const emittedPairs = emitSpy.mock.calls.flatMap(([, payload]) => payload.pairs as CollectorUsagePair[]);
    expect(emittedPairs).toContainEqual({ applicationId: app.applicationId, employeeId: minh.employeeId });
    expect(await activeDaysOf(app.applicationId, minh.employeeId)).toEqual([dayRecent()]);
    expect(await recOf(recMinh)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
  });
});
