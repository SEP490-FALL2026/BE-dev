import { randomUUID } from 'node:crypto';
import { chainEvidenceOf } from '../../../src/modules/optimization/usage-rules/usage-assessment.policy';
import type { EmployeeEvidence } from '../../../src/modules/usage/public/usage-evidence.types';
import { UsageEvidenceService } from '../../../src/modules/usage/usage-evidence/usage-evidence.service';
import type { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type NoticeWire } from '../../support/devices-harness';

const refAt = (n: number) => n.toString(16).padStart(64, '0');
const acct = (n: number, email: string | null, responses: number, totalTokens = responses * 100) => ({
  ref: refAt(n),
  email,
  responses,
  totalTokens,
});
const codexDay = (
  date: string,
  responses: number,
  accounts?: Array<{ ref: string; email: string | null; responses: number; totalTokens: number }>,
  totalTokens = responses * 100,
) => ({
  date,
  tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses, totalTokens, ...(accounts ? { accounts } : {}) }],
});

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

  const mkPlanAndSub = async (applicationId: string): Promise<{ planId: string; subscriptionId: string }> => {
    const planId = randomUUID();
    const planName = `B9Plan-${++seq}`;
    await h.ctx.sql.query(
      `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level, tier)
       VALUES ($1, $2, $3, $4, $5, 'K2', 'PER_SEAT', 'FULL', 'Team')`,
      [planId, h.seed.organizationId, applicationId, planName, planName.toLowerCase()],
    );

    return { planId, subscriptionId: await mkSubscription(planId) };
  };

  const setupApp = async () => {
    const apps = await h.allowlisted(['CODEX', 'CLAUDE_CODE']);
    await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '60 days'`);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
    const applicationId = apps.CODEX;
    const { planId, subscriptionId } = await mkPlanAndSub(applicationId);

    return { applicationId, otherAppId: apps.CLAUDE_CODE, planId, subscriptionId };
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
    await h.ctx.sql.query(
      `INSERT INTO usage_identity_mappings (
         id, organization_id, application_id, identifier_type, normalized_identifier,
         raw_identifier, employee_id, method, confidence, confirmed_by_app_user_id,
         ended_at, ended_by_app_user_id, end_reason
       ) VALUES ($1, $2, $3, 'EMAIL', $4, $4, $5, 'MANUAL', 'HIGH', $6, $7, $8, $9)`,
      [
        randomUUID(),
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

  const postDays = (
    machine: { token: string; acceptFromAt: string },
    days: ReturnType<typeof codexDay>[],
    offsetMs = 20_000,
  ) =>
    h
      .sendUsage(machine.token, {
        generatedAt: new Date(Date.now() - offsetMs).toISOString(),
        acceptFromAt: machine.acceptFromAt,
        days,
      })
      .expect(200);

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
    const { applicationId, planId, subscriptionId } = await setupApp();
    const lan = await mkEmployee('B9A-L', 'lan.b9a@saoviet.example');
    const lanAi = 'lan.ai.b9a@saoviet.example';
    await grantSeat({ planId, subscriptionId, employeeId: lan.employeeId, email: lanAi });
    const m = await setupMachine(lan);

    const [d1, d2, d3, d4, d5, d6, d7, d8, d9] = [10, 9, 8, 7, 6, 5, 4, 3, 2].map(daysAgo);

    await postDays(
      m,
      [
        codexDay(d1, 13, [acct(1, lanAi, 2), acct(2, 'x@gmail.com', 8), acct(3, null, 2)]),
        codexDay(d2, 10, [acct(4, 'x@gmail.com', 10)]),
        codexDay(d3, 11, [acct(5, 'x@gmail.com', 10)]),
        codexDay(d4, 4),
        codexDay(d5, 0),
        codexDay(d6, 10, [acct(6, 'x@gmail.com', 5)]),
        codexDay(d7, 8),
        codexDay(d8, 10, [acct(7, 'x@gmail.com', 5), acct(8, null, 5)]),
        codexDay(d9, 8, [acct(9, 'x@gmail.com', 8)]),
      ],
      30_000,
    );

    // Simulate BE 5A bumping d9 responses to 12 without touching attributed_responses (still 8)
    await h.ctx.sql.query(
      `UPDATE ai_usage_days SET responses = 12 WHERE registration_id = $1 AND tool = 'CODEX' AND usage_date = $2::date`,
      [m.registrationId, d9],
    );

    await postDays(
      m,
      [
        codexDay(d6, 10, [acct(10, 'y@gmail.com', 5)]),
        codexDay(d7, 8, [acct(11, 'x@gmail.com', 8)]),
        codexDay(d9, 8, [acct(9, 'x@gmail.com', 8)]),
      ],
      10_000,
    );

    const ev = (await collectorEmp(applicationId, [lan.employeeId], h.today())).get(lan.employeeId)!;
    expect(ev.appeared).toBe(true);
    expect(ev.activeDates).toEqual([d1, d3, d4, d6, d7, d8, d9]);
    expect(ev.otherAccountDates).toEqual([d2]);
  });

  it('VD-5..5l, VD-7b, PLAN §1.4: colleague cross-device attribution, ownership priority, ended mapping, conflicted email, 2 own rights', async () => {
    const { applicationId, otherAppId } = await setupApp();
    const [s1, s2, s3, s4] = [
      await mkPlanAndSub(applicationId),
      await mkPlanAndSub(applicationId),
      await mkPlanAndSub(applicationId),
      await mkPlanAndSub(applicationId),
    ];

    const lan = await mkEmployee('B9B-L', 'lan.b9b@saoviet.example');
    const lan2 = await mkEmployee('B9B-L2', 'lan2.b9b@saoviet.example');
    const minh = await mkEmployee('B9B-M', 'minh.b9b@saoviet.example');
    const ha = await mkEmployee('B9B-H', 'ha.b9b@saoviet.example');
    const an = await mkEmployee('B9B-A', 'an.b9b@gmail.com'); // VD-5i

    await grantSeat({ ...s1, employeeId: lan.employeeId, email: 'lan.ai.b9b@saoviet.example' });
    await grantSeat({ ...s2, employeeId: lan.employeeId, email: 'lan.ai2.b9b@saoviet.example' });
    await grantSeat({ ...s1, employeeId: minh.employeeId, email: 'minh.ai.b9b@saoviet.example' });
    await grantSeat({ ...s2, employeeId: minh.employeeId, email: 'lan.b9b@saoviet.example' }); // VD-5b
    await grantSeat({ ...s3, employeeId: minh.employeeId, email: 'shared.mh@saoviet.example' }); // VD-5c
    await grantSeat({ ...s2, employeeId: ha.employeeId, email: 'shared.mh@saoviet.example' });
    await grantSeat({
      ...s1,
      employeeId: ha.employeeId,
      email: 'lan2.b9b@saoviet.example',
      isMachineAccount: true,
    });
    await grantSeat({
      ...s3,
      employeeId: ha.employeeId,
      email: 'machine.plus@saoviet.example',
      isMachineAccount: true,
    });
    await grantSeat({ ...s4, employeeId: minh.employeeId, email: 'machine.plus@saoviet.example' });
    await grantSeat({ ...s3, employeeId: lan.employeeId, email: 'shared.lh@saoviet.example' }); // VD-5e
    await grantSeat({ ...s4, employeeId: ha.employeeId, email: 'shared.lh@saoviet.example' });
    await insertMapping(applicationId, 'minh.partner@doitac.vn', minh.employeeId, false); // VD-5g active
    await insertMapping(applicationId, 'minh.ended@doitac.vn', minh.employeeId, true); // VD-5g ended
    await insertMapping(otherAppId, 'other.app@doitac.vn', minh.employeeId, false); // VD-5g other app
    await insertMapping(applicationId, 'ha.b9b@saoviet.example', ha.employeeId, true); // VD-5j
    await insertMapping(applicationId, 'lan.ai.b9b@saoviet.example', minh.employeeId, false); // VD-5l

    const mLan = await setupMachine(lan);
    const mLan2 = await setupMachine(lan2);
    const d = (offset: number) => daysAgo(offset);

    await postDays(mLan2, [
      codexDay(d(10), 5, [acct(23, 'lan2.b9b@saoviet.example', 5)]), // VD-5d(1) work email on machine right
      codexDay(d(11), 5, [acct(37, 'other.app@doitac.vn', 5)]), // VD-5g mapping on another app
      codexDay(d(5), 5, [acct(30, 'stranger@gmail.com', 5)]), // VD-5i
    ]);
    await postDays(mLan, [
      codexDay(d(13), 5, [acct(20, 'minh.ai.b9b@saoviet.example', 5)]), // VD-5
      codexDay(d(12), 5, [acct(21, 'lan.b9b@saoviet.example', 5)]), // VD-5b
      codexDay(d(11), 5, [acct(22, 'shared.mh@saoviet.example', 5)]), // VD-5c
      codexDay(d(9), 5, [acct(24, 'machine.plus@saoviet.example', 5)]), // VD-5d(2)
      codexDay(d(8), 5, [acct(25, 'shared.lh@saoviet.example', 5)]), // VD-5e
      codexDay(d(7), 5, [acct(26, 'unknown.person@saoviet.example', 5)]), // VD-5f
      codexDay(d(6), 5, [acct(27, 'minh.partner@doitac.vn', 5)]), // VD-5g active
      codexDay(d(5), 5, [acct(28, 'minh.ended@doitac.vn', 5)]), // VD-5g ended
      codexDay(d(4), 5, [acct(29, 'minh.b9b@saoviet.example', 5)]), // VD-5h
      codexDay(d(3), 5, [acct(31, 'ha.b9b@saoviet.example', 5)]), // VD-5j
      codexDay(d(2), 10, [acct(32, 'x@gmail.com', 10), acct(33, 'minh.ai.b9b@saoviet.example', 0, 5)], 1005), // VD-5k
      codexDay(d(1), 6, [acct(34, 'lan.ai.b9b@saoviet.example', 3), acct(35, 'lan.ai2.b9b@saoviet.example', 3)]), // VD-5l
      codexDay(d(0), 5, [acct(36, 'minh.ai.b9b@saoviet.example', 5)]), // VD-7b batch 1
    ]);
    await postDays(mLan, [codexDay(d(0), 5, [acct(36, 'other@gmail.com', 5)])], 5_000); // VD-7b conflict

    const allEmps = [lan.employeeId, lan2.employeeId, minh.employeeId, ha.employeeId, an.employeeId];
    const res = await collectorEmp(applicationId, allEmps, h.today());
    expect(res.get(lan.employeeId)).toMatchObject({
      appeared: true,
      activeDates: [d(8), d(7), d(3), d(1), d(0)],
      otherAccountDates: [d(5), d(2)],
    });
    expect(res.get(lan2.employeeId)).toMatchObject({
      appeared: false,
      activeDates: [],
      otherAccountDates: [d(11), d(5)],
    });
    expect(res.get(minh.employeeId)).toMatchObject({
      appeared: true,
      activeDates: [d(13), d(12), d(11), d(9), d(6), d(4)],
      otherAccountDates: [],
    });
    expect(res.get(ha.employeeId)).toMatchObject({ appeared: true, activeDates: [d(11)], otherAccountDates: [] });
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

    const [d9, d10, d11, d13, d14, d15, d18, d19] = [12, 11, 10, 8, 7, 6, 3, 2].map(daysAgo);

    await grantSeat({
      ...sSwitch,
      employeeId: lan.employeeId,
      email: 'switch.acct@saoviet.example',
      validFrom: d10,
      validUntil: d15,
    });
    await grantSeat({ ...sSwitch, employeeId: minh.employeeId, email: 'switch.acct@saoviet.example', validFrom: d15 });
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

    await postDays(m1, [
      codexDay(d14, 3, [acct(40, 'switch.acct@saoviet.example', 3)]),
      codexDay(d15, 3, [acct(40, 'switch.acct@saoviet.example', 3)]),
      codexDay(d11, 3, [acct(41, 'chung.b9c@saoviet.example', 3)]),
      codexDay(d18, 5, [acct(42, 'x@gmail.com', 5)]),
      codexDay(d19, 5, [acct(42, 'x@gmail.com', 5)]),
      codexDay(d9, 6, [acct(42, 'x@gmail.com', 3), acct(43, 'minh.b9c@saoviet.example', 3)]),
    ]);
    await postDays(m2, [
      codexDay(d18, 4, [acct(44, 'lan.own.b9c@saoviet.example', 4)]),
      codexDay(d19, 4, [acct(45, 'y@gmail.com', 4)]),
    ]);
    await postDays(mMinh, [
      codexDay(d15, 2, [acct(46, 'switch.acct@saoviet.example', 2)]),
      codexDay(d11, 2, [acct(47, 'lan.new@saoviet.example', 2)]),
      codexDay(d13, 2, [acct(47, 'lan.new@saoviet.example', 2)]),
    ]);

    const before = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(before.get(lan.employeeId)).toMatchObject({ activeDates: [d14, d18], otherAccountDates: [d9, d19] });
    expect(before.get(minh.employeeId)).toMatchObject({ activeDates: [d9, d11, d13, d15], otherAccountDates: [] });

    await h.ctx.sql.query(`UPDATE license_assignments SET granted_on = $1::date WHERE id = $2`, [d13, newSeatId]);
    const after = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(after.get(lan.employeeId)).toMatchObject({ activeDates: [d13, d14, d18], otherAccountDates: [d9, d19] });
    expect(after.get(minh.employeeId)).toMatchObject({ activeDates: [d9, d11, d15], otherAccountDates: [] });

    const fullEv = await svc().evidenceFor({ applicationId, employeeIds: [lan.employeeId], asOf: h.today() });
    const fakeVendor = {
      kind: 'VENDOR' as const,
      rowMeaning: 'EVENT_LOG' as const,
      sourceId: randomUUID(),
      name: 'Vendor',
      coverage: { from: d9, to: d19 },
      windows: [{ from: d9, to: d19, workspaceId: null }],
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
    expect(chainEvidenceOf([...fullEv.sources, fakeVendor], lan.employeeId, d9).otherAccountDates).toEqual([d9]);
  });

  it('VD-6e: handover on same day credits both registrations for unattributed usage', async () => {
    const { applicationId } = await setupApp();
    const lan = await mkEmployee('B9D-L', 'lan.b9d@saoviet.example');
    const minh = await mkEmployee('B9D-M', 'minh.b9d@saoviet.example');
    const m1 = await setupMachine(lan);
    const dDay = h.today();

    await postDays(m1, [codexDay(dDay, 1)]);

    const changed = h.dataOf<{ registrationId: string }>(
      await h.changeHolder(m1.device.id, minh.employeeId).expect(201),
    );
    await h.signed(changed.registrationId, notice.id);
    await h.acknowledge(minh, changed.registrationId, notice.id).expect(201);
    const { token: t2 } = await h.enrolled(changed.registrationId);
    const a2 = await h.sessionAcceptFromAt(t2);

    await postDays({ token: t2, acceptFromAt: a2 }, [codexDay(dDay, 1)], 10_000);

    const res = await collectorEmp(applicationId, [lan.employeeId, minh.employeeId], h.today());
    expect(res.get(lan.employeeId)?.activeDates).toEqual([dDay]);
    expect(res.get(minh.employeeId)?.activeDates).toEqual([dDay]);
  });
});
