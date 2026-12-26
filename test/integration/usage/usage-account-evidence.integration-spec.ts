import { randomUUID } from 'node:crypto';
import { chainEvidenceOf } from '../../../src/modules/optimization/usage-rules/usage-assessment.policy';
import type { EmployeeEvidence } from '../../../src/modules/usage/public/usage-evidence.types';
import { UsageEvidenceService } from '../../../src/modules/usage/usage-evidence/usage-evidence.service';
import type { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type NoticeWire } from '../../support/devices-harness';

const refAt = (n: number) => n.toString(16).padStart(64, '0');

describe('UsageEvidenceService per-account collector evidence (B9, real PostgreSQL)', () => {
  const h = new DevicesHarness();
  let notice: NoticeWire;
  let seq = 0;

  const svc = () => h.ctx.app.get(UsageEvidenceService);
  const daysAgo = (days: number): string =>
    new Date(Date.parse(`${h.today()}T00:00:00.000Z`) - days * 86_400_000).toISOString().slice(0, 10);

  const mkEmployee = async (prefix: string, workEmail?: string): Promise<ApiAccount> => {
    seq += 1;
    const code = `${prefix}${seq}`;
    const id = await h.person(code);
    if (workEmail !== undefined) {
      await h.ctx.sql.query(`UPDATE employees SET work_email = $1, normalized_work_email = $2 WHERE id = $3`, [
        workEmail,
        workEmail.toLowerCase(),
        id,
      ]);
    }

    return h.account(code, id, 'EMPLOYEE');
  };

  const mkPlanAndSub = async (applicationId: string): Promise<{ planId: string; subscriptionId: string }> => {
    const planId = randomUUID();
    const planName = `B9Plan-${++seq}`;
    await h.ctx.sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level, tier)
       VALUES ($1, $2, $3, $4, $5, 'K2', 'PER_SEAT', 'FULL', 'Team')`,
      [planId, h.seed.organizationId, applicationId, planName, planName.toLowerCase()],
    );
    const subscriptionId = await mkSubscription(planId);

    return { planId, subscriptionId };
  };

  const setupApp = async () => {
    const apps = await h.allowlisted(['CODEX']);
    await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '60 days'`);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
    const applicationId = apps.CODEX;
    const { planId, subscriptionId } = await mkPlanAndSub(applicationId);

    return { applicationId, planId, subscriptionId };
  };

  const mkSubscription = async (planId: string): Promise<string> => {
    const subId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO subscriptions (
         id, organization_id, plan_id, kind, status, purchased_quantity, billing_cycle, commitment_term_months,
         start_date, end_date, renewal_date, responsible_it_admin_employee_id, unit_price_minor, unit_price_currency,
         price_recorded_on, price_rate, price_rate_date, price_rate_source, price_reporting_minor,
         price_reporting_currency, monthly_unit_price_minor, updated_at
       ) VALUES (
         $1, $2, $3, 'TERM'::"SubscriptionKind", 'ACTIVE'::"SubscriptionStatus", 20, 'MONTHLY'::"BillingCycle", 1,
         '2025-01-01'::date, '2028-01-01'::date, '2028-01-01'::date, $4, 200000, 'VND',
         '2025-01-01'::date, 1.0, '2025-01-01'::date, 'SAME_CURRENCY'::"PriceRateSource", 200000, 'VND', 200000, now()
       )`,
      [subId, h.seed.organizationId, planId, h.it1.employeeId],
    );

    return subId;
  };

  const grantSeat = async (input: {
    planId: string;
    subscriptionId: string;
    employeeId: string;
    email: string;
    validFrom?: string;
    validUntil?: string | null;
    grantedOn?: string | null;
    isMachineAccount?: boolean;
    switchSourceAssignmentId?: string | null;
  }): Promise<string> => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         valid_until, granted_on, is_machine_account, machine_account_note, switch_source_assignment_id, created_by_app_user_id
       ) VALUES (
         $1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, $7::date, 'ACTUAL',
         $8::date, $9::date, $10, $11, $12, $13
       )`,
      [
        id,
        h.seed.organizationId,
        input.planId,
        input.subscriptionId,
        input.employeeId,
        input.email,
        input.validFrom ?? '2025-01-01',
        input.validUntil ?? null,
        input.grantedOn ?? null,
        input.isMachineAccount ?? false,
        input.isMachineAccount ? 'shared machine account' : null,
        input.switchSourceAssignmentId ?? null,
        h.it1.appUserId,
      ],
    );

    return id;
  };

  const insertMapping = async (applicationId: string, email: string, employeeId: string, ended = false) => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (
         id, organization_id, application_id, identifier_type, normalized_identifier,
         raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id,
         ended_at, ended_by_app_user_id, end_reason
       ) VALUES ($1, $2, $3, 'EMAIL', $4, $4, $5, 'MANUAL', 'HIGH', $6, $7, $8, $9)`,
      [
        id,
        h.seed.organizationId,
        applicationId,
        email,
        employeeId,
        h.it1.appUserId,
        ended ? new Date('2026-10-01T00:00:00Z') : null,
        ended ? h.it1.appUserId : null,
        ended ? 'Reassigned' : null,
      ],
    );

    return id;
  };

  const backdateRegistration = async (registrationId: string, days = 40) => {
    await h.ctx.sql.query(`ALTER TABLE device_registrations DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(
        `UPDATE device_registrations
            SET valid_from = now() - ($2 || ' days')::interval,
                acknowledged_from = now() - ($2 || ' days')::interval
          WHERE id = $1`,
        [registrationId, String(days)],
      );
    } finally {
      await h.ctx.sql.query(`ALTER TABLE device_registrations ENABLE TRIGGER USER`);
    }
  };

  const setupMachine = async (person: ApiAccount) => {
    const { device, token } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    await backdateRegistration(registrationId, 40);
    const acceptFromAt = await h.sessionAcceptFromAt(token);

    return { device, registrationId, token, acceptFromAt };
  };

  const collectorEmp = async (
    applicationId: string,
    employeeIds: readonly string[],
    asOf: string,
  ): Promise<Map<string, EmployeeEvidence | null>> => {
    const batch = await svc().evidenceFor({ applicationId, employeeIds, asOf });
    const batchSource = batch.sources.find((s) => s.kind === 'COLLECTOR');
    const out = new Map<string, EmployeeEvidence | null>();
    for (const id of employeeIds) {
      const fromBatch = batchSource?.employees.find((e) => e.employeeId === id) ?? null;
      const single = await svc().evidenceFor({ applicationId, employeeIds: [id], asOf });
      const fromSingle =
        single.sources.find((s) => s.kind === 'COLLECTOR')?.employees.find((e) => e.employeeId === id) ?? null;
      expect(fromSingle).toEqual(fromBatch);
      out.set(id, fromBatch);
    }

    return out;
  };

  beforeAll(async () => {
    await h.start();
    notice = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-1, VD-2a, VD-3, VD-4, VD-8b, VD-8c, VD-8f, VD-8h: credited vs OTHER vs unattributed vs legacy 5A write', async () => {
    const { applicationId, planId } = await setupApp();
    const subId = await mkSubscription(planId);
    const lan = await mkEmployee('B9A-L', 'lan.b9a@saoviet.example');
    const lanAi = 'lan.ai.b9a@saoviet.example';
    await grantSeat({ planId, subscriptionId: subId, employeeId: lan.employeeId, email: lanAi });
    const { registrationId, token, acceptFromAt } = await setupMachine(lan);

    const d1 = daysAgo(10); // VD-1: OWN + OTHER + ref(null) + 1 unattributed -> active
    const d2 = daysAgo(9); // VD-2a: OTHER only -> otherAccountDates, NOT active
    const d3 = daysAgo(8); // VD-3: OTHER 10 + 1 unattributed -> active, NOT other
    const d4 = daysAgo(7); // VD-4: 4 no accounts -> active; d5: 0 no accounts -> nothing
    const d5 = daysAgo(6);
    const d6 = daysAgo(5); // VD-8b: two batches each 5 attributed + 5 unattributed -> active
    const d7 = daysAgo(4); // VD-8c: first no accounts, then all OTHER -> still active (unattributed stays 8)
    const d8 = daysAgo(3); // VD-8f: 5 OTHER + 5 ref(null) -> active (unattributed 0, ref null is UNKNOWN)
    const d9 = daysAgo(2); // VD-8h: 5B 8 OTHER -> 5A bumps responses to 12 -> 5B sends 8 OTHER -> unattributed 4 -> active

    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 30_000).toISOString(),
        acceptFromAt,
        days: [
          {
            date: d1,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 13,
                totalTokens: 1300,
                accounts: [
                  { ref: refAt(1), email: lanAi, responses: 2, totalTokens: 200 },
                  { ref: refAt(2), email: 'x@gmail.com', responses: 8, totalTokens: 800 },
                  { ref: refAt(3), email: null, responses: 2, totalTokens: 200 },
                ],
              },
            ],
          },
          {
            date: d2,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1000,
                accounts: [{ ref: refAt(4), email: 'x@gmail.com', responses: 10, totalTokens: 1000 }],
              },
            ],
          },
          {
            date: d3,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 11,
                totalTokens: 1100,
                accounts: [{ ref: refAt(5), email: 'x@gmail.com', responses: 10, totalTokens: 1000 }],
              },
            ],
          },
          { date: d4, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 4, totalTokens: 400 }] },
          { date: d5, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 0, totalTokens: 0 }] },
          {
            date: d6,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1000,
                accounts: [{ ref: refAt(6), email: 'x@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          { date: d7, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 8, totalTokens: 800 }] },
          {
            date: d8,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1000,
                accounts: [
                  { ref: refAt(7), email: 'x@gmail.com', responses: 5, totalTokens: 500 },
                  { ref: refAt(8), email: null, responses: 5, totalTokens: 500 },
                ],
              },
            ],
          },
          {
            date: d9,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 8,
                totalTokens: 800,
                accounts: [{ ref: refAt(9), email: 'x@gmail.com', responses: 8, totalTokens: 800 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // Simulate BE 5A bumping d9 responses to 12 without touching attributed_responses (still 8)
    await h.ctx.sql.query(
      `UPDATE ai_usage_days SET responses = 12 WHERE registration_id = $1 AND tool = 'CODEX' AND usage_date = $2::date`,
      [registrationId, d9],
    );

    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 10_000).toISOString(),
        acceptFromAt,
        days: [
          {
            date: d6,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1000,
                accounts: [{ ref: refAt(10), email: 'y@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          {
            date: d7,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 8,
                totalTokens: 800,
                accounts: [{ ref: refAt(11), email: 'x@gmail.com', responses: 8, totalTokens: 800 }],
              },
            ],
          },
          {
            date: d9,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 8,
                totalTokens: 800,
                accounts: [{ ref: refAt(9), email: 'x@gmail.com', responses: 8, totalTokens: 800 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    const res = await collectorEmp(applicationId, [lan.employeeId], h.today());
    const ev = res.get(lan.employeeId)!;
    expect(ev.appeared).toBe(true);
    expect(ev.activeDates).toEqual([d1, d3, d4, d6, d7, d8, d9]);
    expect(ev.otherAccountDates).toEqual([d2]);
  });

  it('VD-5..5l, VD-7b, PLAN §1.4: colleague cross-device attribution, ownership priority, ended mapping, conflicted email, 2 own rights', async () => {
    const { applicationId } = await setupApp();
    const s1 = await mkPlanAndSub(applicationId);
    const s2 = await mkPlanAndSub(applicationId);
    const s3 = await mkPlanAndSub(applicationId);
    const s4 = await mkPlanAndSub(applicationId);

    const lan = await mkEmployee('B9B-L', 'lan.b9b@saoviet.example');
    const lan2 = await mkEmployee('B9B-L2', 'lan2.b9b@saoviet.example');
    const minh = await mkEmployee('B9B-M', 'minh.b9b@saoviet.example');
    const ha = await mkEmployee('B9B-H', 'ha.b9b@saoviet.example');
    const an = await mkEmployee('B9B-A', 'an.b9b@gmail.com'); // VD-5i

    await grantSeat({ ...s1, employeeId: lan.employeeId, email: 'lan.ai.b9b@saoviet.example' });
    await grantSeat({ ...s2, employeeId: lan.employeeId, email: 'lan.ai2.b9b@saoviet.example' }); // §1.4 two own rights
    await grantSeat({ ...s1, employeeId: minh.employeeId, email: 'minh.ai.b9b@saoviet.example' });
    // VD-5b: Minh holds seat with Lan's work email
    await grantSeat({ ...s2, employeeId: minh.employeeId, email: 'lan.b9b@saoviet.example' });
    // VD-5c: shared seat email across 2 subs for Minh and Ha
    await grantSeat({ ...s3, employeeId: minh.employeeId, email: 'shared.mh@saoviet.example' });
    await grantSeat({ ...s2, employeeId: ha.employeeId, email: 'shared.mh@saoviet.example' });
    // VD-5d: machine right held by Ha, plus second email with personal right for Minh on another sub
    await grantSeat({
      ...s1,
      employeeId: ha.employeeId,
      email: 'machine.only@saoviet.example',
      isMachineAccount: true,
    });
    await grantSeat({
      ...s3,
      employeeId: ha.employeeId,
      email: 'machine.plus@saoviet.example',
      isMachineAccount: true,
    });
    await grantSeat({ ...s4, employeeId: minh.employeeId, email: 'machine.plus@saoviet.example' });
    // VD-5e: shared email between Lan (holder) and Ha -> credits ONLY Lan
    await grantSeat({ ...s3, employeeId: lan.employeeId, email: 'shared.lh@saoviet.example' });
    await grantSeat({ ...s4, employeeId: ha.employeeId, email: 'shared.lh@saoviet.example' });
    // VD-5g: active mapping vs ended mapping
    await insertMapping(applicationId, 'minh.partner@doitac.vn', minh.employeeId, false);
    await insertMapping(applicationId, 'minh.ended@doitac.vn', minh.employeeId, true);
    // VD-5j: ended mapping on Ha's work email (no seat) -> on Lan's machine becomes UNKNOWN -> Lan
    await insertMapping(applicationId, 'ha.b9b@saoviet.example', ha.employeeId, true);
    // VD-5l: Lan holds right for lan.ai.b9b@, while mapping points to Minh -> right wins (Lan, not Minh)
    await insertMapping(applicationId, 'lan.ai.b9b@saoviet.example', minh.employeeId, false);

    const { token, acceptFromAt } = await setupMachine(lan);
    const { token: token2, acceptFromAt: acceptFromAt2 } = await setupMachine(lan2);
    const d = (offset: number) => daysAgo(offset);
    const allEmps = [lan.employeeId, lan2.employeeId, minh.employeeId, ha.employeeId, an.employeeId];

    // VD-5i on lan2's machine: Gmail work email on `an` does NOT turn gmail.com into a company domain -> OTHER
    await h
      .sendUsage(token2, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: acceptFromAt2,
        days: [
          {
            date: d(5),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(30), email: 'stranger@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt,
        days: [
          // VD-5: colleague only -> Minh active, Lan neither active nor other
          {
            date: d(13),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(20), email: 'minh.ai.b9b@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5b: seat for Minh matching Lan's work email -> Minh active, not Lan
          {
            date: d(12),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(21), email: 'lan.b9b@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5c: shared seat Minh & Ha -> both active, not Lan
          {
            date: d(11),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(22), email: 'shared.mh@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5d(1): machine account only -> nobody active, not other
          {
            date: d(10),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(23), email: 'machine.only@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5d(2): machine + personal right for Minh -> Minh active, Ha not
          {
            date: d(9),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(24), email: 'machine.plus@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5e: shared Lan (holder) & Ha -> ONLY Lan active
          {
            date: d(8),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(25), email: 'shared.lh@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5f: unknown company domain email -> Lan active
          {
            date: d(7),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(26), email: 'unknown.person@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5g(active): active mapping -> Minh active; VD-5g(ended) on d(5) -> OTHER for Lan
          {
            date: d(6),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(27), email: 'minh.partner@doitac.vn', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          {
            date: d(5),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(28), email: 'minh.ended@doitac.vn', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5h: Minh's work email (unmapped, seat uses minh.ai@) -> Minh active
          {
            date: d(4),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(29), email: 'minh.b9b@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5j: ended mapping on Ha's work email -> UNKNOWN -> Lan active, not Ha
          {
            date: d(3),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(31), email: 'ha.b9b@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-5k: 10 OTHER + 0-response Minh -> Minh NOT active, Lan OTHER
          {
            date: d(2),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1005,
                accounts: [
                  { ref: refAt(32), email: 'x@gmail.com', responses: 10, totalTokens: 1000 },
                  { ref: refAt(33), email: 'minh.ai.b9b@saoviet.example', responses: 0, totalTokens: 5 },
                ],
              },
            ],
          },
          // VD-5l + §1.4 two own rights on same day -> Lan active once, Minh NOT active
          {
            date: d(1),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 6,
                totalTokens: 600,
                accounts: [
                  { ref: refAt(34), email: 'lan.ai.b9b@saoviet.example', responses: 3, totalTokens: 300 },
                  { ref: refAt(35), email: 'lan.ai2.b9b@saoviet.example', responses: 3, totalTokens: 300 },
                ],
              },
            ],
          },
          // VD-7b + §1.4 conflicted email containing Minh's email -> batch 1 sends Minh's email
          {
            date: d(0),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(36), email: 'minh.ai.b9b@saoviet.example', responses: 5, totalTokens: 500 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // Trigger conflict on refAt(36) on d(0): now email_conflicted=true, email=NULL -> UNKNOWN -> Lan, NOT Minh
    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 5_000).toISOString(),
        acceptFromAt,
        days: [
          {
            date: d(0),
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(36), email: 'other@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    const res = await collectorEmp(applicationId, allEmps, h.today());
    expect(res.get(lan.employeeId)).toMatchObject({
      appeared: true,
      activeDates: [d(8), d(7), d(3), d(1), d(0)],
      otherAccountDates: [d(5), d(2)],
    });
    expect(res.get(lan2.employeeId)).toMatchObject({
      appeared: false,
      activeDates: [],
      otherAccountDates: [d(5)],
    });
    expect(res.get(minh.employeeId)).toMatchObject({
      appeared: true,
      activeDates: [d(13), d(12), d(11), d(9), d(6), d(4)],
      otherAccountDates: [],
    });
    expect(res.get(ha.employeeId)).toMatchObject({
      appeared: true,
      activeDates: [d(11)],
      otherAccountDates: [],
    });
    expect(res.get(an.employeeId)).toBeNull();
  });

  it('VD-6..6f & VD-16..16d: date bounds, in-place switch, handover, multi-device dedup, and vendor subtraction', async () => {
    const { applicationId } = await setupApp();
    const sSwitch = await mkPlanAndSub(applicationId);
    const sInPlace = await mkPlanAndSub(applicationId);
    const sOwn = await mkPlanAndSub(applicationId);
    const sMinhPending = await mkPlanAndSub(applicationId);
    const lan = await mkEmployee('B9C-L', 'lan.b9c@saoviet.example');
    const minh = await mkEmployee('B9C-M', 'minh.b9c@saoviet.example');

    const d9 = daysAgo(12);
    const d10 = daysAgo(11);
    const d11 = daysAgo(10);
    const d13 = daysAgo(8);
    const d14 = daysAgo(7);
    const d15 = daysAgo(6);
    const d18 = daysAgo(3);
    const d19 = daysAgo(2);

    // VD-6b: seat valid [d10, d15) for Lan, [d15, null) for Minh
    await grantSeat({
      ...sSwitch,
      employeeId: lan.employeeId,
      email: 'switch.acct@saoviet.example',
      validFrom: d10,
      validUntil: d15,
    });
    await grantSeat({
      ...sSwitch,
      employeeId: minh.employeeId,
      email: 'switch.acct@saoviet.example',
      validFrom: d15,
    });
    // VD-6d: in-place switch (has switchSourceAssignmentId) with validFrom=d10, grantedOn=d13
    const oldSeatId = await grantSeat({
      ...sInPlace,
      employeeId: lan.employeeId,
      email: 'lan.old@saoviet.example',
      validFrom: '2025-01-01',
      validUntil: d10,
    });
    const newSeatId = await grantSeat({
      ...sInPlace,
      employeeId: lan.employeeId,
      email: 'lan.new@saoviet.example',
      validFrom: d10,
      grantedOn: null,
      switchSourceAssignmentId: oldSeatId,
    });
    // VD-6f: Minh newly granted seat from d10 (grantedOn still NULL)
    await grantSeat({
      ...sMinhPending,
      employeeId: minh.employeeId,
      email: 'chung.b9c@saoviet.example',
      validFrom: d10,
      grantedOn: null,
    });
    await grantSeat({
      ...sOwn,
      employeeId: lan.employeeId,
      email: 'lan.own.b9c@saoviet.example',
      validFrom: '2025-01-01',
    });

    const m1 = await setupMachine(lan);
    const m2 = await setupMachine(lan);
    const mMinh = await setupMachine(minh);

    await h
      .sendUsage(m1.token, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: m1.acceptFromAt,
        days: [
          // VD-6b: d14 -> Lan, d15 -> Minh
          {
            date: d14,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(40), email: 'switch.acct@saoviet.example', responses: 3, totalTokens: 300 }],
              },
            ],
          },
          {
            date: d15,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(40), email: 'switch.acct@saoviet.example', responses: 3, totalTokens: 300 }],
              },
            ],
          },
          // VD-6f: Minh's pending new seat used on Lan's machine at d11 -> credits Minh, NOT Lan
          {
            date: d11,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(41), email: 'chung.b9c@saoviet.example', responses: 3, totalTokens: 300 }],
              },
            ],
          },
          // VD-16: d18 m1 OTHER while m2 OWN -> Lan active once, otherAccountDates excludes d18
          {
            date: d18,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(42), email: 'x@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          // VD-16c: d19 both m1 and m2 OTHER -> 1 day; d9 OTHER + COLLEAGUE -> 1 day
          {
            date: d19,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 500,
                accounts: [{ ref: refAt(42), email: 'x@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          {
            date: d9,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 6,
                totalTokens: 600,
                accounts: [
                  { ref: refAt(42), email: 'x@gmail.com', responses: 3, totalTokens: 300 },
                  { ref: refAt(43), email: 'minh.b9c@saoviet.example', responses: 3, totalTokens: 300 },
                ],
              },
            ],
          },
        ],
      })
      .expect(200);

    await h
      .sendUsage(m2.token, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: m2.acceptFromAt,
        days: [
          {
            date: d18,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 4,
                totalTokens: 400,
                accounts: [{ ref: refAt(44), email: 'lan.own.b9c@saoviet.example', responses: 4, totalTokens: 400 }],
              },
            ],
          },
          {
            date: d19,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 4,
                totalTokens: 400,
                accounts: [{ ref: refAt(45), email: 'y@gmail.com', responses: 4, totalTokens: 400 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // VD-16b: Minh also uses own account on Minh's own machine on d15 (same day as on Lan's machine) -> deduped to 1 day
    await h
      .sendUsage(mMinh.token, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: mMinh.acceptFromAt,
        days: [
          {
            date: d15,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 2,
                totalTokens: 200,
                accounts: [{ ref: refAt(46), email: 'switch.acct@saoviet.example', responses: 2, totalTokens: 200 }],
              },
            ],
          },
          // VD-6d: Minh's machine uses Lan's in-place-switch new email on d11 & d13
          {
            date: d11,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 2,
                totalTokens: 200,
                accounts: [{ ref: refAt(47), email: 'lan.new@saoviet.example', responses: 2, totalTokens: 200 }],
              },
            ],
          },
          {
            date: d13,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 2,
                totalTokens: 200,
                accounts: [{ ref: refAt(47), email: 'lan.new@saoviet.example', responses: 2, totalTokens: 200 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // Before in-place switch finishes (grantedOn IS NULL): lan.new@ on Minh's machine is UNKNOWN -> credits Minh (not Lan)
    const before = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(before.get(lan.employeeId)).toMatchObject({
      activeDates: [d14, d18],
      otherAccountDates: [d9, d19],
    });
    expect(before.get(minh.employeeId)).toMatchObject({
      activeDates: [d9, d11, d13, d15],
      otherAccountDates: [],
    });

    // Complete in-place switch with grantedOn = d13: now d13 belongs to Lan, d11 still UNKNOWN (Minh)
    await h.ctx.sql.query(`UPDATE license_assignments SET granted_on = $1::date WHERE id = $2`, [d13, newSeatId]);
    const after = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(after.get(lan.employeeId)).toMatchObject({
      activeDates: [d13, d14, d18],
      otherAccountDates: [d9, d19],
    });
    expect(after.get(minh.employeeId)).toMatchObject({
      activeDates: [d9, d11, d15],
      otherAccountDates: [],
    });

    // VD-16d: chainEvidenceOf subtracts vendor active dates and filters by usableOn
    const fullEv = await svc().evidenceFor({ applicationId, employeeIds: [lan.employeeId], asOf: h.today() });
    const fakeVendor = {
      kind: 'VENDOR' as const,
      rowMeaning: 'EVENT_LOG' as const,
      sourceId: randomUUID(),
      name: 'Vendor',
      coverage: { from: d9, to: d19 },
      windows: [{ from: d9, to: d19 }],
      ageDays: 1,
      stale: false,
      strictness: 'STRICT' as const,
      activityDefinition: 'Uses app',
      canConcludeAbsence: true,
      detectableGroups: ['G3' as const, 'G4' as const],
      employees: [
        {
          employeeId: lan.employeeId,
          activeDates: [d19],
          otherAccountDates: [],
          appeared: true,
          lastAuthOnlyDate: null,
          weakestMethod: 'EXACT_EMAIL' as const,
          mappingChangedOn: null,
        },
      ],
    };
    const chained = chainEvidenceOf([...fullEv.sources, fakeVendor], lan.employeeId, d9);
    expect(chained.otherAccountDates).toEqual([d9]);
  });

  it('VD-6e: handover on same day credits both registrations for unattributed usage', async () => {
    const { applicationId } = await setupApp();
    const lan = await mkEmployee('B9D-L', 'lan.b9d@saoviet.example');
    const minh = await mkEmployee('B9D-M', 'minh.b9d@saoviet.example');
    const { device, token: t1, acceptFromAt: a1 } = await setupMachine(lan);
    const dDay = h.today();

    await h
      .sendUsage(t1, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: a1,
        days: [{ date: dDay, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 1, totalTokens: 100 }] }],
      })
      .expect(200);

    const changed = h.dataOf<{ registrationId: string }>(await h.changeHolder(device.id, minh.employeeId).expect(201));
    await h.signed(changed.registrationId, notice.id);
    await h.acknowledge(minh, changed.registrationId, notice.id).expect(201);
    const { token: t2 } = await h.enrolled(changed.registrationId);
    const a2 = await h.sessionAcceptFromAt(t2);

    await h
      .sendUsage(t2, {
        generatedAt: new Date(Date.now() - 10_000).toISOString(),
        acceptFromAt: a2,
        days: [{ date: dDay, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 1, totalTokens: 100 }] }],
      })
      .expect(200);

    const res = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(res.get(lan.employeeId)?.activeDates).toEqual([dDay]);
    expect(res.get(minh.employeeId)?.activeDates).toEqual([dDay]);
  });
});
