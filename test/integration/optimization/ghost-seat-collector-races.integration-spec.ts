import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { GhostSeatSeatStateRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat-seat-state.repo';
import { UsageCollectorListener } from '../../../src/modules/optimization/usage-rules/collector/usage-collector.listener';
import { UsageNegationService } from '../../../src/modules/optimization/usage-rules/usage-negation.service';
import { UsageRulesRepo } from '../../../src/modules/optimization/usage-rules/usage-rules.repo';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { UsageEvidenceApi } from '../../../src/modules/usage/public/usage-evidence.api';
import { AiUsageRepo } from '../../../src/modules/usage/ai-usage/ai-usage.repo';
import { NOTICE_TEXT, type NoticeWire, type SessionWire } from '../../support/devices-harness';
import { seedUsageEvidence } from '../../support/ghost-seat-usage-evidence';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

interface RecRow {
  id: string;
  state: string;
  tier: string;
  close_reason: string | null;
  evidence: { sources: Array<{ kind: string; coverageFrom: string | null; coverageTo: string | null }> };
}

interface SeatStateRow {
  status: string;
  last_active_date: string | null;
}

describe('VD-22d: concurrency races between AI usage batch and weekly G3/G4 pass (integration, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let counter = 0;

  const sql = (): Client => h.ctx.sql;
  const today = (): string => TODAY;
  const usableOn = () => addDays(today(), -105);
  const lastActive = () => addDays(today(), -75);
  const vendorTo = () => addDays(today(), -1);
  const collectorDay = () => addDays(today(), -5);

  const nextHolder = async (prefix: string): Promise<{ code: string; employeeId: string }> => {
    counter += 1;
    const code = `${prefix}${counter}`;
    const employeeId = await h.person(code);

    return { code, employeeId };
  };

  const enrollCollector = async (employeeId: string) => {
    const machine = await h.registrationOf(employeeId, today());
    await sql().query(
      `INSERT INTO device_signature_records (id, organization_id, registration_id, document_id, notice_version_id, signer_employee_id, recorded_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, gen_random_uuid(), $3, $4, $5)`,
      [h.seed.organizationId, machine.registrationId, notice.id, employeeId, h.it1.appUserId],
    );
    await sql().query(`UPDATE device_registrations SET acknowledged_from = $2::timestamptz WHERE id = $1`, [
      machine.registrationId,
      `${usableOn()}T00:00:00.000Z`,
    ]);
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

  const publishAllowlist = async (applicationId: string) => {
    await request(h.server())
      .post('/api/v1/collector-allowlist-versions')
      .set(h.as(h.it1))
      .send({ reason: `Race ${randomUUID()}`, aiTools: [{ tool: 'CODEX', applicationId }] })
      .expect(201);
    await sql().query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await sql().query(
        `UPDATE collector_allowlist_versions SET published_at = $1::timestamptz
          WHERE version_number = (SELECT max(version_number) FROM collector_allowlist_versions)`,
        [`${usableOn()}T00:00:00.000Z`],
      );
    } finally {
      await sql().query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  };

  const setupWorld = async (prefix: string, withMonitor = false) => {
    const app = await h.usageApp();
    const empE = await nextHolder(`${prefix}E`);
    const empOther = await nextHolder(`${prefix}O`);
    await h.seatsOn(app.subscriptionId!, [
      { code: empE.code, grantedOn: usableOn() },
      { code: empOther.code, grantedOn: usableOn() },
    ]);
    const source = await h.source(app.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(
      source.id,
      h.report(
        ['email', 'last_active'],
        [
          [`${empE.code.toLowerCase()}@acme.vn`, lastActive()],
          [`${empOther.code.toLowerCase()}@acme.vn`, vendorTo()],
        ],
      ),
      { coverageFrom: usableOn(), coverageTo: vendorTo() },
    );
    await publishAllowlist(app.applicationId);
    const collectorE = await enrollCollector(empE.employeeId);
    let monitorId: string | null = null;
    if (withMonitor) {
      const [chain] = (
        await sql().query<{ id: string; plan_id: string; subscription_id: string }>(
          `SELECT a.id, a.plan_id, a.subscription_id FROM license_assignments a JOIN plans p ON p.id = a.plan_id
            WHERE a.employee_id = $1 AND p.application_id = $2 LIMIT 1`,
          [empE.employeeId, app.applicationId],
        )
      ).rows;
      const { rows: runs } = await sql().query<{ id: string }>(
        `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
         VALUES ($1, 'G3_G4', $2, 'COMPLETED', now()) RETURNING id`,
        [h.seed.organizationId, `seed-mon-${randomUUID()}`],
      );
      monitorId = randomUUID();
      const evidence = {
        ...seedUsageEvidence('G4', empE.employeeId, chain.plan_id),
        lastActiveDate: lastActive(),
      };
      await sql().query(
        `INSERT INTO ghost_seat_recommendations (id, organization_id, "group", state, tier, application_id, plan_id, subscription_id,
           assignment_id, seat_chain_id, employee_id, evidence, created_run_id, confidence, activity_status, last_active_date, inactive_days)
         VALUES ($1, $2, 'G4', 'OPEN', 'MONITOR', $3, $4, $5, $6, $6, $7, $8::jsonb, $9, 'HIGH', 'INACTIVE', $10::date, 40)`,
        [
          monitorId,
          h.seed.organizationId,
          app.applicationId,
          chain.plan_id,
          chain.subscription_id,
          chain.id,
          empE.employeeId,
          JSON.stringify(evidence),
          runs[0].id,
          lastActive(),
        ],
      );
    }

    return { app, empE, empOther, collectorE, monitorId };
  };

  const sendUsage = (token: string, acceptFromAt: string, responses = 3) =>
    request(h.server())
      .post('/api/v1/ai-usage-batches')
      .set({ Authorization: `Bearer ${token}` })
      .send({
        generatedAt: new Date().toISOString(),
        acceptFromAt,
        days: [
          {
            date: collectorDay(),
            tools: [{ tool: 'CODEX', coverage: 'COVERED', responses, totalTokens: responses * 100 }],
          },
        ],
      });

  const recsOf = async (employeeId: string, applicationId: string): Promise<RecRow[]> =>
    (
      await sql().query<RecRow>(
        `SELECT id, state::text, tier::text, close_reason::text, evidence
           FROM ghost_seat_recommendations WHERE employee_id = $1 AND application_id = $2 ORDER BY created_at`,
        [employeeId, applicationId],
      )
    ).rows;

  const seatStateOf = async (employeeId: string, applicationId: string): Promise<SeatStateRow> =>
    (
      await sql().query<SeatStateRow>(
        `SELECT status::text, to_char(last_active_date, 'YYYY-MM-DD') AS last_active_date
           FROM ghost_seat_seat_states WHERE employee_id = $1 AND application_id = $2`,
        [employeeId, applicationId],
      )
    ).rows[0];

  beforeAll(async () => {
    await h.start();
    const res = await request(h.server())
      .post('/api/v1/monitoring-notice-versions')
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({ ...NOTICE_TEXT, includesToolStatus: false, requiresReacknowledgement: false })
      .expect(201);
    notice = h.dataOf<NoticeWire>(res);
  }, 300000);

  beforeEach(() => {
    pretendBusinessToday(h.ctx.app, today());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-22d (a) & (b): batch commits while weekly pass waits at barrier before lock; lock precedes judge and fresh evidence prevents creation or escalation', async () => {
    for (const withMonitor of [false, true]) {
      const { app, empE, collectorE, monitorId } = await setupWorld(withMonitor ? 'R22B' : 'R22A', withMonitor);
      const rulesRepo = h.ctx.app.get(UsageRulesRepo);
      const seatStateRepo = h.ctx.app.get(GhostSeatSeatStateRepo);
      const origLock = rulesRepo.lockUsageEvidence.bind(rulesRepo);
      const origSave = seatStateRepo.saveSeatState.bind(seatStateRepo);

      const events: string[] = [];
      let releaseWeekly!: () => void;
      const weeklyGate = new Promise<void>((r) => (releaseWeekly = r));
      let notifyWeeklyAtBarrier!: () => void;
      const weeklyAtBarrier = new Promise<void>((r) => (notifyWeeklyAtBarrier = r));
      let pausedOnce = false;

      jest.spyOn(rulesRepo, 'lockUsageEvidence').mockImplementation(async (tx, pairs) => {
        const isE = pairs.some((p) => p.applicationId === app.applicationId && p.employeeId === empE.employeeId);
        if (isE && !pausedOnce) {
          pausedOnce = true;
          notifyWeeklyAtBarrier();
          await weeklyGate;
          events.push('weekly:lock');
        }

        return origLock(tx, pairs);
      });
      jest.spyOn(seatStateRepo, 'saveSeatState').mockImplementation(async (tx, input) => {
        if (input.applicationId === app.applicationId && input.employeeId === empE.employeeId) {
          events.push(`weekly:judge-save:${input.status}`);
        }

        return origSave(tx, input);
      });

      const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(new Date());
      await weeklyAtBarrier;

      await sendUsage(collectorE.token, collectorE.acceptFromAt, 3).expect(200);
      releaseWeekly();
      await weeklyPromise;

      expect(events).toEqual(['weekly:lock', 'weekly:judge-save:ACTIVE']);
      expect(await seatStateOf(empE.employeeId, app.applicationId)).toEqual({
        status: 'ACTIVE',
        last_active_date: collectorDay(),
      });
      const recs = await recsOf(empE.employeeId, app.applicationId);
      if (withMonitor) {
        expect(recs).toHaveLength(1);
        expect(recs[0]).toMatchObject({ id: monitorId, state: 'CLOSED', tier: 'MONITOR', close_reason: 'NEGATED' });
      } else {
        expect(recs).toEqual([]);
      }
      jest.restoreAllMocks();
      pretendBusinessToday(h.ctx.app, today());
    }
  });

  it('VD-22d (c): even after listener savepoint rollback, usage-evidence lock stays held until COMMIT so weekly pass waits before judge', async () => {
    const { app, empE, collectorE } = await setupWorld('R22C', false);
    const rulesRepo = h.ctx.app.get(UsageRulesRepo);
    const negation = h.ctx.app.get(UsageNegationService);
    const evidenceApi = h.ctx.app.get(UsageEvidenceApi);
    const listener = h.ctx.app.get(UsageCollectorListener);
    const origLock = rulesRepo.lockUsageEvidence.bind(rulesRepo);
    const origFenced = rulesRepo.fenced.bind(rulesRepo);
    const origEvidence = evidenceApi.evidenceFor.bind(evidenceApi);

    jest
      .spyOn((listener as unknown as { logger: { error: (m: string) => void } }).logger, 'error')
      .mockImplementation(() => undefined);
    jest.spyOn(negation, 'negateForPeople').mockRejectedValueOnce(new Error('savepoint rollback test'));

    let listenerLocked = false;
    let weeklyEnteredJudge = false;
    let releaseBatchCommit!: () => void;
    const batchCommitGate = new Promise<void>((r) => (releaseBatchCommit = r));
    let notifyAfterRollback!: () => void;
    const afterRollback = new Promise<void>((r) => (notifyAfterRollback = r));

    jest.spyOn(rulesRepo, 'lockUsageEvidence').mockImplementation(async (tx, pairs) => {
      if (pairs.some((p) => p.applicationId === app.applicationId && p.employeeId === empE.employeeId)) {
        if (!listenerLocked) listenerLocked = true;
      }

      return origLock(tx, pairs);
    });
    jest.spyOn(rulesRepo, 'fenced').mockImplementation(async (tx, work) => {
      const result = await origFenced(tx, work);
      expect(result.kept).toBe(false);
      notifyAfterRollback();
      await batchCommitGate;

      return result;
    });

    const batchPromise = sendUsage(collectorE.token, collectorE.acceptFromAt, 3).then((res) => res);
    let batchRes: request.Response;
    try {
      await afterRollback;
      expect(listenerLocked).toBe(true);

      jest.spyOn(evidenceApi, 'evidenceFor').mockImplementation(async (req, tx) => {
        if (tx && req.applicationId === app.applicationId && req.employeeIds.includes(empE.employeeId)) {
          weeklyEnteredJudge = true;
        }

        return origEvidence(req, tx);
      });

      const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(new Date());
      await waitForLockWaiters(sql(), 1);
      expect(weeklyEnteredJudge).toBe(false);

      releaseBatchCommit();
      [batchRes] = await Promise.all([batchPromise, weeklyPromise]);
    } finally {
      releaseBatchCommit();
    }
    expect(batchRes.status).toBe(200);
    expect(weeklyEnteredJudge).toBe(true);
    expect(await recsOf(empE.employeeId, app.applicationId)).toEqual([]);
    expect(await seatStateOf(empE.employeeId, app.applicationId)).toEqual({
      status: 'ACTIVE',
      last_active_date: collectorDay(),
    });
  });

  it('VD-22d (d): batch transaction started before run.now and committed after initial read is still observed by weekly pass', async () => {
    const { app, empE, collectorE } = await setupWorld('R22D', false);
    const aiUsageRepo = h.ctx.app.get(AiUsageRepo);
    const rulesRepo = h.ctx.app.get(UsageRulesRepo);
    const origUpsert = aiUsageRepo.upsertDays.bind(aiUsageRepo);
    const origLock = rulesRepo.lockUsageEvidence.bind(rulesRepo);

    let releaseBatch!: () => void;
    const batchGate = new Promise<void>((r) => (releaseBatch = r));
    let notifyBatchStarted!: () => void;
    const batchStarted = new Promise<void>((r) => (notifyBatchStarted = r));

    jest.spyOn(aiUsageRepo, 'upsertDays').mockImplementation(async (tx, ctx, rows) => {
      notifyBatchStarted();
      await batchGate;

      return origUpsert(tx, ctx, rows);
    });

    // Start the batch transaction BEFORE run.now (so its transaction start / received_at precedes run.now).
    const batchPromise = sendUsage(collectorE.token, collectorE.acceptFromAt, 3).then((res) => res);
    await batchStarted;

    const runNow = new Date(Date.now() + 2_000);
    let releaseWeekly!: () => void;
    const weeklyGate = new Promise<void>((r) => (releaseWeekly = r));
    let notifyWeeklyAtBarrier!: () => void;
    const weeklyAtBarrier = new Promise<void>((r) => (notifyWeeklyAtBarrier = r));
    let pausedWeekly = false;
    jest.spyOn(rulesRepo, 'lockUsageEvidence').mockImplementation(async (tx, pairs) => {
      if (
        !pausedWeekly &&
        pairs.some((p) => p.applicationId === app.applicationId && p.employeeId === empE.employeeId)
      ) {
        pausedWeekly = true;
        notifyWeeklyAtBarrier();
        await weeklyGate;
      }

      return origLock(tx, pairs);
    });

    const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(runNow);
    await weeklyAtBarrier;

    // Now let the older-started batch commit before the weekly pass acquires the lock and re-reads evidence.
    releaseBatch();
    expect((await batchPromise).status).toBe(200);
    releaseWeekly();
    await weeklyPromise;

    expect(await recsOf(empE.employeeId, app.applicationId)).toEqual([]);
    expect(await seatStateOf(empE.employeeId, app.applicationId)).toEqual({
      status: 'ACTIVE',
      last_active_date: collectorDay(),
    });
  });

  it('VD-22d (e): E has no collector row while F writes the first collector row of the app; E’s recommendation records the new COLLECTOR source', async () => {
    const { app, empE, empOther } = await setupWorld('R22E', false);
    const collectorF = await enrollCollector(empOther.employeeId);
    const rulesRepo = h.ctx.app.get(UsageRulesRepo);
    const origLock = rulesRepo.lockUsageEvidence.bind(rulesRepo);

    let releaseWeekly!: () => void;
    const weeklyGate = new Promise<void>((r) => (releaseWeekly = r));
    let notifyWeeklyAtBarrier!: () => void;
    const weeklyAtBarrier = new Promise<void>((r) => (notifyWeeklyAtBarrier = r));
    let paused = false;

    jest.spyOn(rulesRepo, 'lockUsageEvidence').mockImplementation(async (tx, pairs) => {
      if (!paused && pairs.some((p) => p.applicationId === app.applicationId && p.employeeId === empE.employeeId)) {
        paused = true;
        notifyWeeklyAtBarrier();
        await weeklyGate;
      }

      return origLock(tx, pairs);
    });

    const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(new Date());
    await weeklyAtBarrier;

    await sendUsage(collectorF.token, collectorF.acceptFromAt, 3).expect(200);
    releaseWeekly();
    await weeklyPromise;

    const recs = await recsOf(empE.employeeId, app.applicationId);
    expect(recs).toHaveLength(1);
    const collectorSource = recs[0].evidence.sources.find((s) => s.kind === 'COLLECTOR');
    expect(collectorSource).toMatchObject({
      kind: 'COLLECTOR',
      coverageFrom: collectorDay(),
      coverageTo: collectorDay(),
    });
  });

  it('VD-22d (g): lock_timeout on usage-evidence rolls back the whole batch with 503 and leaves no usage rows; retry succeeds after unlock', async () => {
    const { app, empE, collectorE, monitorId } = await setupWorld('R22G', true);
    const key = `usage-evidence:${app.applicationId}:${empE.employeeId}`;
    const config = h.ctx.app.get(ConfigService);
    const origGet = config.get.bind(config);
    const lockSpy = jest.spyOn(h.ctx.app.get(UsageRulesRepo), 'lockUsageEvidence');

    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [key]);

      const cfgSpy = jest.spyOn(config, 'get').mockImplementation((propertyPath: unknown, options?: unknown) => {
        if (propertyPath === 'DB_LOCK_TIMEOUT_MS') return 300;

        return origGet(propertyPath as never, options as never);
      });

      const failed = await sendUsage(collectorE.token, collectorE.acceptFromAt, 3);
      cfgSpy.mockRestore();

      expect(failed.status).toBe(503);
      expect(lockSpy).toHaveBeenCalledTimes(1);
      const rowsAfter503 = await sql().query(`SELECT 1 FROM ai_usage_days WHERE registration_id = $1`, [
        collectorE.registrationId,
      ]);
      expect(rowsAfter503.rowCount).toBe(0);
      expect((await recsOf(empE.employeeId, app.applicationId))[0]).toMatchObject({
        id: monitorId,
        state: 'OPEN',
      });
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }

    // Retry after lock release succeeds and negates the recommendation.
    await sendUsage(collectorE.token, collectorE.acceptFromAt, 3).expect(200);
    const rowsAfterRetry = await sql().query(`SELECT 1 FROM ai_usage_days WHERE registration_id = $1`, [
      collectorE.registrationId,
    ]);
    expect(rowsAfterRetry.rowCount).toBe(1);
    expect((await recsOf(empE.employeeId, app.applicationId))[0]).toMatchObject({
      id: monitorId,
      state: 'CLOSED',
      close_reason: 'NEGATED',
    });
  });

  it('VD-22d reverse direction (a) & (b): weekly pass holds lock first, creates or escalates, then waiting batch negates it without deadlock', async () => {
    for (const withMonitor of [false, true]) {
      const { app, empE, collectorE } = await setupWorld(withMonitor ? 'R22RB' : 'R22RA', withMonitor);
      const seatStateRepo = h.ctx.app.get(GhostSeatSeatStateRepo);
      const origSave = seatStateRepo.saveSeatState.bind(seatStateRepo);

      let releaseWeeklyCommit!: () => void;
      const weeklyCommitGate = new Promise<void>((r) => (releaseWeeklyCommit = r));
      let notifyWeeklyLockedAndSaved!: () => void;
      const weeklyLockedAndSaved = new Promise<void>((r) => (notifyWeeklyLockedAndSaved = r));
      let paused = false;

      jest.spyOn(seatStateRepo, 'saveSeatState').mockImplementation(async (tx, input) => {
        await origSave(tx, input);
        if (!paused && input.applicationId === app.applicationId && input.employeeId === empE.employeeId) {
          paused = true;
          notifyWeeklyLockedAndSaved();
          await weeklyCommitGate;
        }
      });

      const weeklyPromise = h.ctx.app.get(UsageRulesService).runNow(new Date());
      await weeklyLockedAndSaved;

      const batchPromise = sendUsage(collectorE.token, collectorE.acceptFromAt, 3).then((res) => res);
      await waitForLockWaiters(sql(), 1);
      releaseWeeklyCommit();

      const [batchRes] = await Promise.all([batchPromise, weeklyPromise]);
      expect(batchRes.status).toBe(200);
      const recs = await recsOf(empE.employeeId, app.applicationId);
      expect(recs).toHaveLength(1);
      expect(recs[0]).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });

      jest.restoreAllMocks();
      pretendBusinessToday(h.ctx.app, today());
    }
  });
});
