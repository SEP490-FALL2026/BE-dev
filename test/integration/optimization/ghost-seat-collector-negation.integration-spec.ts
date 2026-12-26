import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import { UsageCollectorListener } from '../../../src/modules/optimization/usage-rules/collector/usage-collector.listener';
import { UsageNegationService } from '../../../src/modules/optimization/usage-rules/usage-negation.service';
import { CollectorUsageListeners } from '../../../src/modules/usage/public/usage.extension-points';
import { NOTICE_TEXT, type NoticeWire, type SessionWire } from '../../support/devices-harness';
import { seedUsageEvidence } from '../../support/ghost-seat-usage-evidence';
import { waitForLockWaiters } from '../../support/lock-wait';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

interface RecStateRow {
  id: string;
  state: string;
  close_reason: string | null;
  activity_after_decision_on: string | null;
}

describe('immediate collector negation on AI usage batch (SPEC §4.2, integration, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let counter = 0;

  const sql = (): Client => h.ctx.sql;
  const today = (): string => TODAY;
  const usableOn = () => addDays(today(), -105);
  const lastActive = () => addDays(today(), -75);
  const decidedOn = () => addDays(today(), -10);
  const collectorDay = () => addDays(today(), -5);

  const nextHolder = async (prefix: string): Promise<{ code: string; employeeId: string }> => {
    counter += 1;
    const code = `${prefix}${counter}`;
    const employeeId = await h.person(code);

    return { code, employeeId };
  };

  const enrollCollector = async (
    employeeId: string,
  ): Promise<{ deviceId: string; registrationId: string; token: string; acceptFromAt: string }> => {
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

  const publishAllowlist = async (
    entries: Array<{ tool: 'CODEX' | 'CLAUDE_CODE' | 'ANTIGRAVITY_CLI'; applicationId: string }>,
  ) => {
    await request(h.server())
      .post('/api/v1/collector-allowlist-versions')
      .set(h.as(h.it1))
      .send({ reason: `Allowlist ${randomUUID()}`, aiTools: entries })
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

  const sendBatch = (
    token: string,
    acceptFromAt: string,
    days: Array<{
      date: string;
      tools: Array<{
        tool: 'CODEX' | 'CLAUDE_CODE' | 'ANTIGRAVITY_CLI';
        coverage: 'COVERED' | 'PARTIAL' | 'NOT_OBSERVABLE';
        responses: number;
        totalTokens: number;
      }>;
    }>,
    generatedAt: Date = new Date(),
  ) =>
    request(h.server())
      .post('/api/v1/ai-usage-batches')
      .set({ Authorization: `Bearer ${token}` })
      .send({ generatedAt: generatedAt.toISOString(), acceptFromAt, days });

  const seedRecommendation = async (input: {
    id?: string;
    group?: 'G3' | 'G4';
    employeeId: string;
    applicationId: string;
    assignmentId?: string;
    state?: 'OPEN' | 'RECLAIM_DECIDED';
    decidedOnDate?: string;
  }): Promise<string> => {
    const [chain] = (
      await sql().query<{ id: string; plan_id: string; subscription_id: string }>(
        input.assignmentId
          ? `SELECT a.id, a.plan_id, a.subscription_id
               FROM license_assignments a
              WHERE a.id = $1
              LIMIT 1`
          : `SELECT a.id, a.plan_id, a.subscription_id
               FROM license_assignments a
               JOIN plans p ON p.id = a.plan_id
              WHERE a.employee_id = $1 AND p.application_id = $2
              ORDER BY a.valid_from DESC
              LIMIT 1`,
        input.assignmentId ? [input.assignmentId] : [input.employeeId, input.applicationId],
      )
    ).rows;
    const { rows: runs } = await sql().query<{ id: string }>(
      `INSERT INTO ghost_seat_rule_runs (organization_id, rule_set, period_key, status, finished_at)
       VALUES ($1, 'G3_G4', $2, 'COMPLETED', now())
       ON CONFLICT (organization_id, rule_set, period_key) DO UPDATE SET status = 'COMPLETED' RETURNING id`,
      [h.seed.organizationId, `seed-${randomUUID()}`],
    );
    const id = input.id ?? randomUUID();
    const group = input.group ?? 'G4';
    const evidence = {
      ...seedUsageEvidence(group, input.employeeId, chain.plan_id),
      lastActiveDate: group === 'G3' ? null : lastActive(),
    };
    await sql().query(
      `INSERT INTO ghost_seat_recommendations (id, organization_id, "group", state, tier, application_id, plan_id, subscription_id,
         assignment_id, seat_chain_id, employee_id, evidence, created_run_id, confidence, activity_status, last_active_date, inactive_days)
       VALUES ($1, $2, $3::"GhostSeatGroup", $4::"GhostSeatState", $5::"GhostSeatTier", $6, $7, $8, $9, $9, $10, $11::jsonb, $12, 'HIGH', $13::"GhostSeatActivityStatus", $14::date, $15)`,
      [
        id,
        h.seed.organizationId,
        group,
        input.state ?? 'OPEN',
        group === 'G3' ? 'ACTION' : 'REVIEW',
        input.applicationId,
        chain.plan_id,
        chain.subscription_id,
        chain.id,
        input.employeeId,
        JSON.stringify(evidence),
        runs[0].id,
        group === 'G3' ? 'NEVER_ACTIVE' : 'INACTIVE',
        group === 'G3' ? null : lastActive(),
        group === 'G3' ? null : 70,
      ],
    );
    if (input.state === 'RECLAIM_DECIDED') {
      await sql().query(
        `INSERT INTO ghost_seat_decisions (organization_id, recommendation_id, choice, reason, decided_on,
           decided_by_employee_id, decided_by_app_user_id, decider_department_id, decider_roles)
         VALUES ($1, $2, 'RECLAIM', 'Not used', $3::date, $4, $5, $6, ARRAY['MANAGER'])`,
        [
          h.seed.organizationId,
          id,
          input.decidedOnDate ?? decidedOn(),
          h.it1.employeeId,
          h.it1.appUserId,
          h.seed.departmentId,
        ],
      );
    }

    return id;
  };
  const seedG4 = (input: {
    id?: string;
    employeeId: string;
    applicationId: string;
    state?: 'OPEN' | 'RECLAIM_DECIDED';
    decidedOnDate?: string;
  }) => seedRecommendation({ ...input, group: 'G4' });

  const recOf = async (id: string): Promise<RecStateRow> =>
    (
      await sql().query<RecStateRow>(
        `SELECT id, state::text, close_reason::text, to_char(activity_after_decision_on, 'YYYY-MM-DD') AS activity_after_decision_on
           FROM ghost_seat_recommendations WHERE id = $1`,
        [id],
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

  it('VD-22: negates E immediately while another connection holds F’s recommendation lock, locking only E’s id', async () => {
    const app = await h.usageApp();
    const empE = await nextHolder('N22E');
    const empF = await nextHolder('N22F');
    await h.seatsOn(app.subscriptionId!, [
      { code: empE.code, grantedOn: usableOn() },
      { code: empF.code, grantedOn: usableOn() },
    ]);
    const recE = await seedG4({ employeeId: empE.employeeId, applicationId: app.applicationId });
    const recF = await seedG4({ employeeId: empF.employeeId, applicationId: app.applicationId });
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const collector = await enrollCollector(empE.employeeId);

    const lockManySpy = jest.spyOn(h.ctx.app.get(GhostSeatRepo), 'lockMany');
    const holderF = new Client({ connectionString: h.ctx.database.url });
    await holderF.connect();
    try {
      await holderF.query('BEGIN');
      await holderF.query(`SELECT id FROM ghost_seat_recommendations WHERE id = $1 FOR UPDATE`, [recF]);

      // Batch must complete while holderF STILL holds the lock on recF.
      await sendBatch(collector.token, collector.acceptFromAt, [
        { date: collectorDay(), tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 }] },
      ]).expect(200);

      expect(await recOf(recE)).toMatchObject({ id: recE, state: 'CLOSED', close_reason: 'NEGATED' });
      expect(lockManySpy).toHaveBeenCalledTimes(1);
      expect(lockManySpy.mock.calls[0][1]).toEqual([recE]);
    } finally {
      await holderF.query('ROLLBACK').catch(() => undefined);
      await holderF.end();
    }
    expect(await recOf(recF)).toMatchObject({ id: recF, state: 'OPEN', close_reason: null });
  });

  it('VD-22b: flags a RECLAIM_DECIDED recommendation with the activity day without closing it', async () => {
    const app = await h.usageApp();
    const empE = await nextHolder('N22B');
    await h.seatsOn(app.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
    const recE = await seedG4({
      employeeId: empE.employeeId,
      applicationId: app.applicationId,
      state: 'RECLAIM_DECIDED',
      decidedOnDate: decidedOn(),
    });
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const collector = await enrollCollector(empE.employeeId);

    await sendBatch(collector.token, collector.acceptFromAt, [
      { date: collectorDay(), tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 }] },
    ]).expect(200);

    expect(await recOf(recE)).toEqual({
      id: recE,
      state: 'RECLAIM_DECIDED',
      close_reason: null,
      activity_after_decision_on: collectorDay(),
    });
  });

  it('VD-22c: locks all recommendations across two applications in one lockMany call without deadlock in both orders', async () => {
    const runOrder = async (batchHoldsFirst: boolean) => {
      const a1 = await h.usageApp();
      const a2 = await h.usageApp();
      const [appP, appQ] = a1.applicationId < a2.applicationId ? [a1, a2] : [a2, a1];
      const empE = await nextHolder('N22C');
      await h.seatsOn(appP.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
      await h.seatsOn(appQ.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
      // Make recommendation ids inverted relative to application order: recP > recQ.
      const [smallId, largeId] = [randomUUID(), randomUUID()].sort();
      const recP = await seedG4({
        id: largeId,
        employeeId: empE.employeeId,
        applicationId: appP.applicationId,
      });
      const recQ = await seedG4({
        id: smallId,
        employeeId: empE.employeeId,
        applicationId: appQ.applicationId,
      });
      await publishAllowlist([
        { tool: 'CODEX', applicationId: appP.applicationId },
        { tool: 'CLAUDE_CODE', applicationId: appQ.applicationId },
      ]);
      const collector = await enrollCollector(empE.employeeId);

      const repo = h.ctx.app.get(GhostSeatRepo);
      const runner = h.ctx.app.get(TransactionRunner);
      const listener = h.ctx.app.get(UsageCollectorListener);
      const errorSpy = jest.spyOn((listener as unknown as { logger: { error: (m: string) => void } }).logger, 'error');
      const origLockMany = repo.lockMany.bind(repo);
      const batchLockCalls: string[][] = [];

      if (batchHoldsFirst) {
        let releaseBatch!: () => void;
        const batchGate = new Promise<void>((r) => (releaseBatch = r));
        let notifyBatchLocked!: () => void;
        const batchLocked = new Promise<void>((r) => (notifyBatchLocked = r));
        jest.spyOn(repo, 'lockMany').mockImplementation(async (tx, ids) => {
          const map = await origLockMany(tx, ids);
          if (batchLockCalls.length === 0) {
            batchLockCalls.push([...ids].sort());
            notifyBatchLocked();
            await batchGate;
          }

          return map;
        });

        const batchPromise = sendBatch(collector.token, collector.acceptFromAt, [
          {
            date: collectorDay(),
            tools: [
              { tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 },
              { tool: 'CLAUDE_CODE', coverage: 'COVERED', responses: 3, totalTokens: 300 },
            ],
          },
        ]).then((res) => res);
        await batchLocked;
        const decisionPromise = runner.run(async (tx) => {
          await origLockMany(tx, [recP, recQ]);
        });
        await waitForLockWaiters(sql(), 1);
        releaseBatch();
        const [batchRes] = await Promise.all([batchPromise, decisionPromise]);
        expect(batchRes.status).toBe(200);
      } else {
        let releaseDecision!: () => void;
        const decisionGate = new Promise<void>((r) => (releaseDecision = r));
        let notifyDecisionLocked!: () => void;
        const decisionLocked = new Promise<void>((r) => (notifyDecisionLocked = r));
        jest.spyOn(repo, 'lockMany').mockImplementation(async (tx, ids) => {
          batchLockCalls.push([...ids].sort());

          return origLockMany(tx, ids);
        });

        const decisionPromise = runner.run(async (tx) => {
          await origLockMany(tx, [recP, recQ]);
          notifyDecisionLocked();
          await decisionGate;
        });
        await decisionLocked;
        const batchPromise = sendBatch(collector.token, collector.acceptFromAt, [
          {
            date: collectorDay(),
            tools: [
              { tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 },
              { tool: 'CLAUDE_CODE', coverage: 'COVERED', responses: 3, totalTokens: 300 },
            ],
          },
        ]).then((res) => res);
        await waitForLockWaiters(sql(), 1);
        releaseDecision();
        const [batchRes] = await Promise.all([batchPromise, decisionPromise]);
        expect(batchRes.status).toBe(200);
      }

      expect(batchLockCalls).toEqual([[recQ, recP]]);
      expect(errorSpy).not.toHaveBeenCalled();
      expect(await recOf(recP)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
      expect(await recOf(recQ)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
      jest.restoreAllMocks();
      pretendBusinessToday(h.ctx.app, today());
    };

    await runOrder(false);
    await runOrder(true);
  });

  it('VD-23 (integration): emits only for changed positive-response rows across zero, unchanged, and mixed batches', async () => {
    const appCodex = await h.usageApp();
    const appClaude = await h.usageApp();
    const appAgy = await h.usageApp();
    const empE = await nextHolder('N23');
    for (const app of [appCodex, appClaude, appAgy]) {
      await h.seatsOn(app.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
    }
    await publishAllowlist([
      { tool: 'CODEX', applicationId: appCodex.applicationId },
      { tool: 'CLAUDE_CODE', applicationId: appClaude.applicationId },
      { tool: 'ANTIGRAVITY_CLI', applicationId: appAgy.applicationId },
    ]);
    const collector = await enrollCollector(empE.employeeId);
    // Pre-seed Antigravity with 2 responses before creating its recommendation so resending 2 is UNCHANGED.
    await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: collectorDay(),
        tools: [{ tool: 'ANTIGRAVITY_CLI', coverage: 'COVERED', responses: 2, totalTokens: 200 }],
      },
    ]).expect(200);

    const recCodex = await seedG4({ employeeId: empE.employeeId, applicationId: appCodex.applicationId });
    const recClaude = await seedG4({ employeeId: empE.employeeId, applicationId: appClaude.applicationId });
    const recAgy = await seedG4({ employeeId: empE.employeeId, applicationId: appAgy.applicationId });
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');

    // (a) 0-response new row -> no emit
    await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: addDays(today(), -6),
        tools: [{ tool: 'CLAUDE_CODE', coverage: 'COVERED', responses: 0, totalTokens: 0 }],
      },
    ]).expect(200);
    expect(emitSpy).not.toHaveBeenCalled();

    // (b) exact resend of positive Antigravity row -> UNCHANGED, no emit
    await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: collectorDay(),
        tools: [{ tool: 'ANTIGRAVITY_CLI', coverage: 'COVERED', responses: 2, totalTokens: 200 }],
      },
    ]).expect(200);
    expect(emitSpy).not.toHaveBeenCalled();

    // (c) mixed batch: Codex 3 changed, Claude 0 changed, Antigravity 2 unchanged -> single emit for Codex only
    await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: collectorDay(),
        tools: [
          { tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 },
          { tool: 'CLAUDE_CODE', coverage: 'COVERED', responses: 0, totalTokens: 0 },
          { tool: 'ANTIGRAVITY_CLI', coverage: 'COVERED', responses: 2, totalTokens: 200 },
        ],
      },
    ]).expect(200);

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(expect.anything(), {
      pairs: [{ applicationId: appCodex.applicationId, employeeId: empE.employeeId }],
    });
    expect(await recOf(recCodex)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
    expect(await recOf(recClaude)).toMatchObject({ state: 'OPEN', close_reason: null });
    expect(await recOf(recAgy)).toMatchObject({ state: 'OPEN', close_reason: null });
  });

  it('VD-24: rule error on the second application rolls back both recommendations behind one savepoint while batch commits', async () => {
    const app1 = await h.usageApp();
    const app2 = await h.usageApp();
    const empE = await nextHolder('N24');
    await h.seatsOn(app1.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
    await h.seatsOn(app2.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
    const rec1 = await seedG4({ employeeId: empE.employeeId, applicationId: app1.applicationId });
    const rec2 = await seedG4({ employeeId: empE.employeeId, applicationId: app2.applicationId });
    await publishAllowlist([
      { tool: 'CODEX', applicationId: app1.applicationId },
      { tool: 'CLAUDE_CODE', applicationId: app2.applicationId },
    ]);
    const collector = await enrollCollector(empE.employeeId);

    const negation = h.ctx.app.get(UsageNegationService);
    const origReact = negation.react.bind(negation);
    let calls = 0;
    jest.spyOn(negation, 'react').mockImplementation(async (tx, record, days, now) => {
      calls += 1;
      if (calls === 2) throw new Error('second application rule failure');

      return origReact(tx, record, days, now);
    });
    const listener = h.ctx.app.get(UsageCollectorListener);
    const errorSpy = jest
      .spyOn((listener as unknown as { logger: { error: (m: string) => void } }).logger, 'error')
      .mockImplementation(() => undefined);

    await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: collectorDay(),
        tools: [
          { tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 },
          { tool: 'CLAUDE_CODE', coverage: 'COVERED', responses: 4, totalTokens: 400 },
        ],
      },
    ]).expect(200);

    const written = await sql().query<{ tool: string }>(
      `SELECT tool::text FROM ai_usage_days WHERE registration_id = $1 ORDER BY tool`,
      [collector.registrationId],
    );
    expect(written.rows.map((r) => r.tool)).toEqual(['CLAUDE_CODE', 'CODEX']);
    expect(await recOf(rec1)).toMatchObject({ state: 'OPEN', close_reason: null });
    expect(await recOf(rec2)).toMatchObject({ state: 'OPEN', close_reason: null });
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('VD-26c: lower resend (a) does not emit negation; mixed higher/lower merge (c) emits negation and closes recommendation', async () => {
    const app = await h.usageApp();
    const empE = await nextHolder('N26C');
    await h.seatsOn(app.subscriptionId!, [{ code: empE.code, grantedOn: usableOn() }]);
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const collector = await enrollCollector(empE.employeeId);
    // Seed (5, 500) COVERED before creating the recommendation.
    await sendBatch(collector.token, collector.acceptFromAt, [
      { date: collectorDay(), tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 5, totalTokens: 500 }] },
    ]).expect(200);
    const recE = await seedG4({ employeeId: empE.employeeId, applicationId: app.applicationId });
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');

    // (a) lower counts (3, 300) PARTIAL -> UNCHANGED, no event, recommendation stays OPEN
    const resA = await sendBatch(collector.token, collector.acceptFromAt, [
      { date: collectorDay(), tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 300 }] },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ outcome: string }> }>(resA).results[0].outcome).toBe('UNCHANGED');
    expect(emitSpy).not.toHaveBeenCalled();
    expect(await recOf(recE)).toMatchObject({ state: 'OPEN', close_reason: null });

    // (c) mixed (6, 400) COVERED -> ACCEPTED (6, 500, PARTIAL), event emitted, recommendation NEGATED
    const resC = await sendBatch(collector.token, collector.acceptFromAt, [
      { date: collectorDay(), tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 6, totalTokens: 400 }] },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ outcome: string }> }>(resC).results[0].outcome).toBe('ACCEPTED');
    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(await recOf(recE)).toMatchObject({ state: 'CLOSED', close_reason: 'NEGATED' });
  });

  it('VD-B2: collector activity before usableOn of a re-granted seat chain does not negate its G3 recommendation, while activity on or after usableOn negates it', async () => {
    const app = await h.usageApp();
    const empE = await nextHolder('NB2');
    const oldGrantedOn = addDays(today(), -90);
    const oldEndedOn = addDays(today(), -20);
    const regrantedOn = addDays(today(), -5);
    const beforeRegrantDay = addDays(today(), -7);
    const afterRegrantDay = addDays(today(), -4);

    // First grant (ended) then re-grant as an independent seat chain with usableOn = regrantedOn.
    await h.seatsOn(app.subscriptionId!, [{ code: empE.code, grantedOn: oldGrantedOn }]);
    const [oldAssignment] = (
      await sql().query<{ id: string }>(
        `SELECT a.id FROM license_assignments a JOIN plans p ON p.id = a.plan_id
          WHERE a.employee_id = $1 AND p.application_id = $2`,
        [empE.employeeId, app.applicationId],
      )
    ).rows;
    await sql().query(`UPDATE license_assignments SET valid_until = $2::date WHERE id = $1`, [
      oldAssignment.id,
      oldEndedOn,
    ]);
    await h.seatsOn(app.subscriptionId!, [{ code: empE.code, grantedOn: regrantedOn }]);
    const [newAssignment] = (
      await sql().query<{ id: string }>(
        `SELECT a.id FROM license_assignments a JOIN plans p ON p.id = a.plan_id
          WHERE a.employee_id = $1 AND p.application_id = $2 AND a.id <> $3`,
        [empE.employeeId, app.applicationId, oldAssignment.id],
      )
    ).rows;

    const recE = await seedRecommendation({
      group: 'G3',
      employeeId: empE.employeeId,
      applicationId: app.applicationId,
      assignmentId: newAssignment.id,
      state: 'OPEN',
    });
    await publishAllowlist([{ tool: 'CODEX', applicationId: app.applicationId }]);
    const collector = await enrollCollector(empE.employeeId);

    // Batch for a day before usableOn of the new chain -> ACCEPTED, G3 stays OPEN without flag or close reason.
    const resBefore = await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: beforeRegrantDay,
        tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 }],
      },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ date: string; outcome: string }> }>(resBefore).results).toEqual([
      { date: beforeRegrantDay, outcome: 'ACCEPTED', reasonCode: null },
    ]);
    expect(await recOf(recE)).toEqual({
      id: recE,
      state: 'OPEN',
      close_reason: null,
      activity_after_decision_on: null,
    });

    // Batch for a day after usableOn of the new chain -> ACCEPTED, G3 closes as NEGATED.
    const resAfter = await sendBatch(collector.token, collector.acceptFromAt, [
      {
        date: afterRegrantDay,
        tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 3, totalTokens: 300 }],
      },
    ]).expect(200);
    expect(h.dataOf<{ results: Array<{ date: string; outcome: string }> }>(resAfter).results).toEqual([
      { date: afterRegrantDay, outcome: 'ACCEPTED', reasonCode: null },
    ]);
    expect(await recOf(recE)).toEqual({
      id: recE,
      state: 'CLOSED',
      close_reason: 'NEGATED',
      activity_after_decision_on: null,
    });
  });
});
