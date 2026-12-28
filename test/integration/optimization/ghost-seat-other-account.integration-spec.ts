import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { z } from 'zod';
import { GhostSeatRepo } from '../../../src/modules/optimization/ghost-seat/ghost-seat.repo';
import { UsageRulesService } from '../../../src/modules/optimization/usage-rules/usage-rules.service';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { pretendBusinessToday } from '../../support/pretend-today';
import { UsageHarness } from '../../support/vendor-usage-harness';

const refAt = (n: number) => n.toString(16).padStart(64, '0');

// Exact pre-5B strict schema of G3/G4 evidence JSON (VD-18(a)): rejects any unknown key.
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalDay = day.nullable();
const PRE_5B_USAGE_EVIDENCE_SCHEMA = z.strictObject({
  group: z.enum(['G3', 'G4']),
  employeeId: z.uuid(),
  planId: z.uuid(),
  sources: z.array(
    z.strictObject({
      sourceId: z.uuid().nullable(),
      name: z.string(),
      kind: z.enum(['VENDOR', 'COLLECTOR']),
      coverageFrom: optionalDay,
      coverageTo: optionalDay,
      ageDays: z.number().int().nonnegative().nullable(),
      activityDefinition: z.string().nullable(),
      strictness: z.enum(['STRICT', 'LOOSE']).nullable(),
    }),
  ),
  matchMethod: z.enum(['EXACT_EMAIL', 'ACCOUNT_IDENTIFIER', 'ALIAS_RULE', 'MANUAL']).nullable(),
  activityStatus: z.enum(['NEVER_ACTIVE', 'INACTIVE']),
  lastActiveDate: optionalDay,
  inactiveDays: z.number().int().nonnegative().nullable(),
  coverageDays: z.number().int().nonnegative(),
  thresholds: z.strictObject({
    values: z.strictObject({
      monitor: z.number().int().positive(),
      review: z.number().int().positive(),
      action: z.number().int().positive(),
    }),
    origin: z.enum(['APPLICATION', 'ORGANIZATION', 'DEFAULT']),
  }),
  confidence: z.strictObject({ level: z.enum(['HIGH', 'MEDIUM', 'LOW']), reasons: z.array(z.string()) }),
  labels: z.array(z.string()),
  timeBound: z.strictObject({ expectedEndDate: day }).nullable(),
  potentialSaving: z
    .strictObject({
      monthlyAmountMinor: z.string().regex(/^\d+$/).nullable(),
      amountAtPointMinor: z.string().regex(/^\d+$/).nullable(),
      currency: z.string().length(3).nullable(),
      realisableOn: optionalDay,
      realisableAt: z.enum(['RENEWAL', 'ADJUSTMENT_POINT', 'NEXT_BILLING', 'UNKNOWN', 'NEVER']),
    })
    .nullable(),
  previousDecision: z
    .strictObject({ recommendationId: z.uuid(), closeReason: z.enum(['KEPT', 'EXEMPTED']), closedOn: day })
    .nullable()
    .optional(),
});

const h = new UsageHarness();

describe('Ghost seat recommendations with other_account_days (B10, real PostgreSQL)', () => {
  beforeAll(async () => {
    await h.start();
  }, 300000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await h.stop();
  }, 120000);

  const backdateReg = async (registrationId: string, validFrom: string) => {
    await h.ctx.sql.query(`ALTER TABLE device_registrations DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(`UPDATE device_registrations SET valid_from = $2::timestamptz WHERE id = $1`, [
        registrationId,
        `${validFrom}T00:00:00.000Z`,
      ]);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE device_registrations ENABLE TRIGGER USER`);
    }
  };

  const writeCollectorDays = async (
    machine: { deviceId: string; registrationId: string },
    applicationId: string,
    days: Array<{
      date: string;
      responses: number;
      accounts: Array<{ ref: string; email: string | null; responses: number; totalTokens?: number }>;
    }>,
  ) => {
    for (const d of days) {
      const attributed = d.accounts.reduce((sum, a) => sum + a.responses, 0);
      await h.ctx.sql.query(
        `INSERT INTO ai_usage_days (
           id, organization_id, device_id, registration_id, credential_id, tool, application_id, usage_date, coverage,
           responses, attributed_responses, total_tokens, generated_at, content_hash
         ) VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'PARTIAL'::"UsageCoverage", $7, $8, 1000, now(), 'h')
         ON CONFLICT (registration_id, tool, usage_date) DO UPDATE
           SET responses = EXCLUDED.responses, attributed_responses = EXCLUDED.attributed_responses`,
        [
          h.seed.organizationId,
          machine.deviceId,
          machine.registrationId,
          randomUUID(),
          applicationId,
          d.date,
          d.responses,
          attributed,
        ],
      );
      for (const acc of d.accounts) {
        await h.ctx.sql.query(
          `INSERT INTO ai_usage_account_days (
             registration_id, tool, usage_date, account_ref, email, email_conflicted, responses, total_tokens
           ) VALUES ($1, 'CODEX', $2::date, $3, $4, false, $5, $6)
           ON CONFLICT (registration_id, tool, usage_date, account_ref) DO UPDATE
             SET email = EXCLUDED.email, responses = EXCLUDED.responses, total_tokens = EXCLUDED.total_tokens`,
          [machine.registrationId, d.date, acc.ref, acc.email, acc.responses, acc.totalTokens ?? acc.responses * 100],
        );
      }
    }
  };

  const recsOf = async (employeeId: string, applicationId: string) => {
    const { rows } = await h.ctx.sql.query<{
      id: string;
      group: string;
      tier: string | null;
      state: string;
      close_reason: string | null;
      activity_status: string | null;
      inactive_days: number | null;
      last_active_date: string | null;
      other_account_days: number | null;
      evidence: unknown;
    }>(
      `SELECT id, "group"::text, tier::text, state::text, close_reason::text, activity_status::text,
              inactive_days, to_char(last_active_date, 'YYYY-MM-DD') AS last_active_date,
              other_account_days, evidence
         FROM ghost_seat_recommendations
        WHERE employee_id = $1 AND application_id = $2
        ORDER BY created_at`,
      [employeeId, applicationId],
    );

    return rows;
  };

  it('VD-14h & MONITOR->REVIEW reassessment: mapping external email negates on weekly pass; tier raise updates column and label', async () => {
    // Part 1: MONITOR -> REVIEW reassessment from 2 days to 5 days (starts at 2026-11-20, then advances to 2026-12-22)
    const appMon = await h.usageApp();
    await h.seatsOn(appMon.subscriptionId!, [
      { code: 'B10-MON', grantedOn: '2026-07-01' },
      { code: 'B10-MA', grantedOn: '2026-07-01' },
    ]);
    const empMon = await h.person('B10-MON');
    const srcMon = await h.source(appMon.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });

    pretendBusinessToday(h.ctx.app, '2026-11-20');
    await h.confirmed(
      srcMon.id,
      h.report(
        ['email', 'last_active'],
        [
          ['b10-ma@acme.vn', '2026-11-18'],
          ['b10-mon@acme.vn', '2026-10-07'],
        ],
      ),
      { coverageFrom: '2026-08-24', coverageTo: '2026-11-19' },
    );
    const mMon = await h.registrationOf(empMon, '2026-11-20');
    await backdateReg(mMon.registrationId, '2026-07-01');
    await writeCollectorDays(mMon, appMon.applicationId, [
      { date: '2026-11-10', responses: 5, accounts: [{ ref: refAt(20), email: 'x@gmail.com', responses: 5 }] },
      { date: '2026-11-11', responses: 5, accounts: [{ ref: refAt(20), email: 'x@gmail.com', responses: 5 }] },
    ]);

    await h.ctx.app.get(UsageRulesService).runNow(new Date('2026-11-20T08:00:00.000Z'));
    const [monBefore] = await recsOf(empMon, appMon.applicationId);
    expect(monBefore).toMatchObject({ group: 'G4', tier: 'MONITOR', state: 'OPEN', other_account_days: 2 });

    // Advance to 2026-12-22, add 3 more outside-account days and a fresh vendor report -> reassesses to REVIEW with 5 days
    pretendBusinessToday(h.ctx.app, '2026-12-22');
    await h.confirmed(
      srcMon.id,
      h.report(
        ['email', 'last_active'],
        [
          ['b10-ma@acme.vn', '2026-12-20'],
          ['b10-mon@acme.vn', '2026-10-07'],
        ],
      ),
      { coverageFrom: '2026-11-20', coverageTo: '2026-12-21' },
    );
    await writeCollectorDays(mMon, appMon.applicationId, [
      { date: '2026-12-15', responses: 5, accounts: [{ ref: refAt(20), email: 'x@gmail.com', responses: 5 }] },
      { date: '2026-12-16', responses: 5, accounts: [{ ref: refAt(20), email: 'x@gmail.com', responses: 5 }] },
      { date: '2026-12-17', responses: 5, accounts: [{ ref: refAt(20), email: 'x@gmail.com', responses: 5 }] },
    ]);

    await h.ctx.app.get(UsageRulesService).runNow(new Date('2026-12-22T08:00:00.000Z'));
    const [monAfter] = await recsOf(empMon, appMon.applicationId);
    expect(monAfter).toMatchObject({
      id: monBefore.id,
      group: 'G4',
      tier: 'REVIEW',
      other_account_days: 5,
    });
    expect(PRE_5B_USAGE_EVIDENCE_SCHEMA.parse(monAfter.evidence).labels).toContain('OTHER_ACCOUNT');

    // Part 2 (VD-14h): G3 open with external partner email -> IT maps it to Lan -> stays open until weekly pass -> NEGATED
    const app14h = await h.usageApp();
    await h.seatsOn(app14h.subscriptionId!, [
      { code: 'B10-14H', grantedOn: '2026-08-01' },
      { code: 'B10-14HA', grantedOn: '2026-08-01' },
    ]);
    const emp14h = await h.person('B10-14H');
    const src14h = await h.source(app14h.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(src14h.id, h.report(['email', 'last_active'], [['b10-14ha@acme.vn', '2026-12-20']]), {
      coverageFrom: '2026-08-24',
      coverageTo: '2026-12-21',
    });
    const m14h = await h.registrationOf(emp14h, '2026-12-22');
    await backdateReg(m14h.registrationId, '2026-07-01');
    await writeCollectorDays(m14h, app14h.applicationId, [
      { date: '2026-12-18', responses: 5, accounts: [{ ref: refAt(21), email: 'lan.cu@doitac.vn', responses: 5 }] },
    ]);

    await h.ctx.app.get(UsageRulesService).runNow(new Date('2026-12-22T08:02:00.000Z'));
    const [open14h] = await recsOf(emp14h, app14h.applicationId);
    expect(open14h).toMatchObject({ group: 'G3', state: 'OPEN', other_account_days: 1 });

    // IT maps lan.cu@doitac.vn to emp14h -> recommendation stays OPEN before next weekly pass
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (
         id, organization_id, application_id, identifier_type, normalized_identifier,
         raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id
       ) VALUES ($1, $2, $3, 'EMAIL', 'lan.cu@doitac.vn', 'lan.cu@doitac.vn', $4, 'MANUAL', 'HIGH', $5)`,
      [randomUUID(), h.seed.organizationId, app14h.applicationId, emp14h, h.it1.appUserId],
    );
    const [stillOpen] = await recsOf(emp14h, app14h.applicationId);
    expect(stillOpen.state).toBe('OPEN');

    // Weekly pass runs again -> negated!
    pretendBusinessToday(h.ctx.app, '2026-12-23');
    await h.ctx.app.get(UsageRulesService).runNow(new Date('2026-12-23T08:00:00.000Z'));
    const [negated14h] = await recsOf(emp14h, app14h.applicationId);
    expect(negated14h).toMatchObject({ id: open14h.id, state: 'CLOSED', close_reason: 'NEGATED' });
  });

  it('VD-2a, VD-2b, VD-18: records other_account_days and OTHER_ACCOUNT label without altering pre-5B evidence JSON schema', async () => {
    const today = '2026-12-22';
    pretendBusinessToday(h.ctx.app, today);
    const { applicationId, subscriptionId } = await h.usageApp();
    await h.seatsOn(subscriptionId!, [
      { code: 'B10-2A', grantedOn: '2026-08-01' },
      { code: 'B10-2B', grantedOn: '2026-08-01' },
      { code: 'B10-ZERO', grantedOn: '2026-08-01' },
      { code: 'B10-ACT', grantedOn: '2026-08-01' },
    ]);
    const emp2a = await h.person('B10-2A');
    const emp2b = await h.person('B10-2B');
    const empZero = await h.person('B10-ZERO');

    const source = await h.source(applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(
      source.id,
      h.report(
        ['email', 'last_active'],
        [
          ['b10-act@acme.vn', '2026-12-20'],
          ['b10-2b@acme.vn', '2026-10-07'],
        ],
      ),
      { coverageFrom: '2026-08-24', coverageTo: '2026-12-21' },
    );

    const fiveDays = ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'];
    const m2a = await h.registrationOf(emp2a, today);
    const m2b = await h.registrationOf(emp2b, today);
    await backdateReg(m2a.registrationId, '2026-07-01');
    await backdateReg(m2b.registrationId, '2026-07-01');

    await writeCollectorDays(
      m2a,
      applicationId,
      fiveDays.map((date) => ({
        date,
        responses: 10,
        accounts: [{ ref: refAt(1), email: 'x@gmail.com', responses: 10 }],
      })),
    );
    await writeCollectorDays(m2b, applicationId, [
      // Before usableOn (2026-08-01): must NOT be counted
      { date: '2026-07-30', responses: 10, accounts: [{ ref: refAt(2), email: 'x@gmail.com', responses: 10 }] },
      ...fiveDays.map((date) => ({
        date,
        responses: 10,
        accounts: [{ ref: refAt(2), email: 'x@gmail.com', responses: 10 }],
      })),
    ]);

    await h.ctx.app.get(UsageRulesService).runNow(new Date(`${today}T08:03:00.000Z`));

    const [r2a] = await recsOf(emp2a, applicationId);
    expect(r2a).toMatchObject({
      group: 'G3',
      tier: 'ACTION',
      activity_status: 'NEVER_ACTIVE',
      other_account_days: 5,
    });
    const parsed2a = PRE_5B_USAGE_EVIDENCE_SCHEMA.parse(r2a.evidence);
    expect(parsed2a.labels).toContain('OTHER_ACCOUNT');
    expect('otherAccountDays' in (r2a.evidence as Record<string, unknown>)).toBe(false);

    const [r2b] = await recsOf(emp2b, applicationId);
    expect(r2b).toMatchObject({
      group: 'G4',
      tier: 'REVIEW',
      last_active_date: '2026-10-07',
      inactive_days: 75,
      other_account_days: 5,
    });
    expect(PRE_5B_USAGE_EVIDENCE_SCHEMA.parse(r2b.evidence).labels).toContain('OTHER_ACCOUNT');

    // Early demo check (PLAN B11): department head reads VD-2b via detail & queue over real HTTP + Postgres
    const head = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'B10-HEAD',
      email: 'b10-head@acme.vn',
      role: 'MANAGER',
    });
    await h.ctx.sql.query(
      `INSERT INTO department_head_periods (id, organization_id, department_id, employee_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, '2026-01-05')`,
      [h.seed.organizationId, h.seed.departmentId, head.employeeId],
    );
    await h.ctx.sql.query(
      `UPDATE ghost_seat_recommendations
          SET state = 'AWAITING_DECISION', decider_department_id = $2, routed_at = now(), decision_due_on = '2026-12-30'
        WHERE id = $1`,
      [r2b.id, h.seed.departmentId],
    );
    const headDetail = await request(h.server())
      .get(`/api/v1/ghost-seat-recommendations/${r2b.id}`)
      .set(h.as(head))
      .expect(200);
    expect(
      (
        headDetail.body as {
          data: { recommendation: { evidence: { otherAccountDays: number; inactiveDays: number } } };
        }
      ).data.recommendation.evidence,
    ).toMatchObject({ otherAccountDays: 5, inactiveDays: 75 });
    const headQueue = await request(h.server()).get('/api/v1/ghost-seat-queue').set(h.as(head)).expect(200);
    const qItems = (
      headQueue.body as { data: { items: Array<{ id: string; evidence: { otherAccountDays: number } }> } }
    ).data.items;
    expect(qItems.find((item) => item.id === r2b.id)?.evidence.otherAccountDays).toBe(5);

    // VD-18(b): new rec with 0 outside-account days stores 0 (not null), distinguishable from legacy NULL
    const [rZero] = await recsOf(empZero, applicationId);
    expect(rZero.other_account_days).toBe(0);
    expect(PRE_5B_USAGE_EVIDENCE_SCHEMA.parse(rZero.evidence).labels).not.toContain('OTHER_ACCOUNT');

    const repo = h.ctx.app.get(GhostSeatRepo);
    expect((await repo.find(rZero.id))?.usage?.otherAccountDays).toBe(0);
    await h.ctx.sql.query(`UPDATE ghost_seat_recommendations SET other_account_days = NULL WHERE id = $1`, [rZero.id]);
    expect((await repo.find(rZero.id))?.usage?.otherAccountDays).toBeNull();
  });

  it('VD-2c, VD-2d, VD-5f, VD-5k: no rec without fresh negative source or for company-domain unknown; 0-response colleague ignored', async () => {
    const today = '2026-12-22';
    pretendBusinessToday(h.ctx.app, today);

    // VD-2c: collector only, no negative vendor source -> no recommendation
    const app2c = await h.usageApp();
    await h.seatsOn(app2c.subscriptionId!, [{ code: 'B10-2C', grantedOn: '2026-08-01' }]);
    const emp2c = await h.person('B10-2C');
    const m2c = await h.registrationOf(emp2c, today);
    await backdateReg(m2c.registrationId, '2026-07-01');
    await writeCollectorDays(m2c, app2c.applicationId, [
      { date: '2026-12-18', responses: 10, accounts: [{ ref: refAt(10), email: 'x@gmail.com', responses: 10 }] },
    ]);

    // VD-2d: stale negative vendor source (age > 7 days) -> no recommendation
    const app2d = await h.usageApp();
    await h.seatsOn(app2d.subscriptionId!, [
      { code: 'B10-2D', grantedOn: '2026-08-01' },
      { code: 'B10-2DA', grantedOn: '2026-08-01' },
    ]);
    const emp2d = await h.person('B10-2D');
    const src2d = await h.source(app2d.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(src2d.id, h.report(['email', 'last_active'], [['b10-2da@acme.vn', '2026-12-01']]), {
      coverageFrom: '2026-08-24',
      coverageTo: '2026-12-01',
    });
    const m2d = await h.registrationOf(emp2d, today);
    await backdateReg(m2d.registrationId, '2026-07-01');
    await writeCollectorDays(m2d, app2d.applicationId, [
      { date: '2026-12-18', responses: 10, accounts: [{ ref: refAt(11), email: 'x@gmail.com', responses: 10 }] },
    ]);

    // VD-5f (company-domain unknown -> no rec) & VD-5k (10 OTHER + 0-response colleague -> otherAccountDays = 1)
    const app5 = await h.usageApp();
    await h.seatsOn(app5.subscriptionId!, [
      { code: 'B10-5F', grantedOn: '2026-08-01' },
      { code: 'B10-5K', grantedOn: '2026-08-01' },
      { code: 'B10-5KM', grantedOn: '2026-08-01' },
    ]);
    const emp5f = await h.person('B10-5F');
    const emp5k = await h.person('B10-5K');
    const src5 = await h.source(app5.applicationId, { evidenceDirection: 'POSITIVE_AND_NEGATIVE' });
    await h.confirmed(src5.id, h.report(['email', 'last_active'], [['b10-5km@acme.vn', '2026-12-20']]), {
      coverageFrom: '2026-08-24',
      coverageTo: '2026-12-21',
    });
    const m5f = await h.registrationOf(emp5f, today);
    const m5k = await h.registrationOf(emp5k, today);
    await backdateReg(m5f.registrationId, '2026-07-01');
    await backdateReg(m5k.registrationId, '2026-07-01');
    await writeCollectorDays(m5f, app5.applicationId, [
      {
        date: '2026-12-18',
        responses: 10,
        accounts: [{ ref: refAt(12), email: 'unknown.company@acme.vn', responses: 10 }],
      },
    ]);
    await writeCollectorDays(m5k, app5.applicationId, [
      {
        date: '2026-12-18',
        responses: 10,
        accounts: [
          { ref: refAt(13), email: 'x@gmail.com', responses: 10, totalTokens: 1000 },
          { ref: refAt(14), email: 'b10-5km@acme.vn', responses: 0, totalTokens: 5 },
        ],
      },
    ]);

    await h.ctx.app.get(UsageRulesService).runNow(new Date(`${today}T08:04:00.000Z`));

    expect(await recsOf(emp2c, app2c.applicationId)).toEqual([]);
    expect(await recsOf(emp2d, app2d.applicationId)).toEqual([]);
    expect(await recsOf(emp5f, app5.applicationId)).toEqual([]);
    const [r5k] = await recsOf(emp5k, app5.applicationId);
    expect(r5k).toMatchObject({ group: 'G3', other_account_days: 1 });
  });
});
