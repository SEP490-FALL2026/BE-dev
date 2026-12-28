import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ApiAccount } from '../../support/api-accounts';
import { buildActivatedAccount } from '../../support/builders/account.builder';
import { createDepartment } from '../../support/builders/organization.builder';
import { DevicesHarness, type NoticeWire } from '../../support/devices-harness';

const h = new DevicesHarness();
const refAt = (n: number) => n.toString(16).padStart(64, '0');

const DEVICE_DAY_KEYS = [
  'accounts',
  'active',
  'coverage',
  'date',
  'experimental',
  'generatedAt',
  'registrationId',
  'responses',
  'tool',
  'totalTokens',
  'unattributedResponses',
];
const MY_DEVICE_DAY_KEYS = DEVICE_DAY_KEYS.filter((k) => k !== 'registrationId');
const ACCOUNT_ITEM_KEYS = ['email', 'group', 'responses', 'totalTokens'];

interface UsageDayWire {
  date: string;
  tool: string;
  responses: number;
  totalTokens: number;
  unattributedResponses: number;
  registrationId?: string;
  accounts: { group: string; email: string | null; responses: number; totalTokens: number }[];
}

describe('Device usage GET with per-account breakdown (B8, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let apps: Record<string, string>;
  let it2: ApiAccount;
  let otherDeptId: string;
  let seq = 0;

  const daysAgo = (days: number): string =>
    new Date(Date.parse(`${h.today()}T00:00:00.000Z`) - days * 86_400_000).toISOString().slice(0, 10);

  const mkEmployee = async (prefix: string): Promise<ApiAccount> => {
    seq += 1;
    const code = `${prefix}${seq}`;
    const id = await h.person(code);
    return h.account(code, id, 'EMPLOYEE');
  };

  const getMyDeviceUsage = (actor: ApiAccount, deviceId: string, query = '') =>
    request(h.server()).get(`/api/v1/me/devices/${deviceId}/usage${query}`).set(h.as(actor));

  const setupMachine = async (person: ApiAccount) => {
    const { device, token } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    await h.ctx.sql.query(
      `UPDATE device_registrations SET acknowledged_from = now() - interval '25 days' WHERE id = $1`,
      [registrationId],
    );
    const acceptFromAt = await h.sessionAcceptFromAt(token);
    return { device, registrationId, token, acceptFromAt };
  };

  const grantSeat = async (applicationId: string, employeeId: string, email: string) => {
    const planRes = await h.ctx.sql.query<{ id: string }>(`SELECT id FROM plans WHERE application_id = $1 LIMIT 1`, [
      applicationId,
    ]);
    let planId = planRes.rows[0]?.id;
    if (!planId) {
      planId = randomUUID();
      const name = `Pro-${++seq}`;
      await h.ctx.sql.query(
        `INSERT INTO plans (id, organization_id, application_id, name, normalized_name, provisioning_type, pricing_model, control_level, tier)
         VALUES ($1, $2, $3, $4, $5, 'K2', 'PER_SEAT', 'FULL', 'Team')`,
        [planId, h.seed.organizationId, applicationId, name, name.toLowerCase()],
      );
    }
    const subId = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO subscriptions (
         id, organization_id, plan_id, kind, status, purchased_quantity, billing_cycle, commitment_term_months,
         start_date, end_date, renewal_date, responsible_it_admin_employee_id, unit_price_minor, unit_price_currency,
         price_recorded_on, price_rate, price_rate_date, price_rate_source, price_reporting_minor,
         price_reporting_currency, monthly_unit_price_minor, updated_at
       ) VALUES (
         $1, $2, $3, 'TERM'::"SubscriptionKind", 'ACTIVE'::"SubscriptionStatus", 10, 'MONTHLY'::"BillingCycle", 1,
         '2025-01-01'::date, '2028-01-01'::date, '2028-01-01'::date, $4, 200000, 'VND',
         '2025-01-01'::date, 1.0, '2025-01-01'::date, 'SAME_CURRENCY'::"PriceRateSource", 200000, 'VND', 200000, now()
       )`,
      [subId, h.seed.organizationId, planId, h.it1.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO license_assignments (
         id, organization_id, kind, source, plan_id, subscription_id, employee_id,
         account_identifier, normalized_account_identifier, valid_from, valid_from_basis,
         is_machine_account, created_by_app_user_id
       ) VALUES ($1, $2, 'PERSONAL', 'REQUEST', $3, $4, $5, $6, $6, '2025-01-01'::date, 'ACTUAL', false, $7)`,
      [randomUUID(), h.seed.organizationId, planId, subId, employeeId, email, h.it1.appUserId],
    );
  };

  beforeAll(async () => {
    await h.start();
    it2 = await buildActivatedAccount(h.ctx, h.seed, {
      code: 'B8-IT2',
      email: 'b8-it2@saoviet.example',
      role: 'IT_ADMIN',
    });
    const otherDept = await createDepartment(h.ctx, h.admin, {
      code: 'B8-OTHER',
      name: 'B8 Other Dept',
      itAdminEmployeeId: it2.employeeId,
    });
    otherDeptId = otherDept.id;
    notice = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    apps = await h.allowlisted(['CLAUDE_CODE', 'CODEX']);
    await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await h.ctx.sql.query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '30 days'`);
    } finally {
      await h.ctx.sql.query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-1, VD-5f, VD-8b, VD-8g: returns exact groups, company-domain email, unattributedResponses, and sort order without ref (MUT-8)', async () => {
    const lan = await mkEmployee('B8L');
    const minh = await mkEmployee('B8M');
    const lanAi = `lan.ai.${seq}@saoviet.example`;
    const minhAi = `minh.ai.${seq}@saoviet.example`;
    const unknownCompany = `lan.nguyen.${seq}@saoviet.example`;
    await grantSeat(apps.CODEX, lan.employeeId, lanAi);
    await grantSeat(apps.CODEX, minh.employeeId, minhAi);

    const { device, token, acceptFromAt } = await setupMachine(lan);
    const d1 = daysAgo(2);
    const d2 = daysAgo(3);
    const d3 = daysAgo(4);
    const t0 = new Date(Date.now() - 20_000).toISOString();

    await h
      .sendUsage(token, {
        generatedAt: t0,
        acceptFromAt,
        days: [
          {
            date: d1,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 13,
                totalTokens: 9000,
                accounts: [
                  { ref: refAt(1), email: lanAi, responses: 2, totalTokens: 3000 },
                  { ref: refAt(2), email: 'x@gmail.com', responses: 8, totalTokens: 5000 },
                  { ref: refAt(3), email: null, responses: 2, totalTokens: 500 },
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
                accounts: [
                  { ref: refAt(4), email: unknownCompany, responses: 5, totalTokens: 500 },
                  { ref: refAt(5), email: minhAi, responses: 5, totalTokens: 500 },
                ],
              },
            ],
          },
          {
            date: d3,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 8, totalTokens: 800 }],
          },
        ],
      })
      .expect(200);

    // VD-8g before second batch: accounts=[], unattributedResponses=8
    const pre = await h.deviceUsage(device.id, `?from=${d3}&to=${d3}`, h.it1).expect(200);
    const preItems = (pre.body as { data: { items: UsageDayWire[] } }).data.items;
    expect(preItems[0].accounts).toEqual([]);
    expect(preItems[0].unattributedResponses).toBe(8);

    // VD-8b on d2 (another 5 unattributed -> keeps max 5) + VD-8g on d3 (12 attributed -> unattributed stays 8)
    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 10_000).toISOString(),
        acceptFromAt,
        days: [
          {
            date: d2,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 10,
                totalTokens: 1000,
                accounts: [{ ref: refAt(6), email: 'y@gmail.com', responses: 5, totalTokens: 500 }],
              },
            ],
          },
          {
            date: d3,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 12,
                totalTokens: 1200,
                accounts: [{ ref: refAt(7), email: 'x@gmail.com', responses: 12, totalTokens: 1200 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    const res = await h.deviceUsage(device.id, '', h.it1).expect(200);
    const items = (res.body as { data: { items: UsageDayWire[] } }).data.items;
    const byDate = new Map(items.map((item) => [item.date, item]));

    const row1 = byDate.get(d1)!;
    expect(Object.keys(row1).sort()).toEqual(DEVICE_DAY_KEYS);
    expect(row1.unattributedResponses).toBe(1);
    expect(row1.accounts).toEqual([
      { group: 'OTHER', email: 'x@gmail.com', responses: 8, totalTokens: 5000 },
      { group: 'OWN', email: lanAi, responses: 2, totalTokens: 3000 },
      { group: 'UNKNOWN', email: null, responses: 2, totalTokens: 500 },
    ]);
    for (const acc of row1.accounts) {
      expect(Object.keys(acc).sort()).toEqual(ACCOUNT_ITEM_KEYS);
      expect('ref' in acc).toBe(false);
    }

    const row2 = byDate.get(d2)!;
    expect(row2.unattributedResponses).toBe(5);
    expect(row2.accounts).toEqual(
      expect.arrayContaining([
        { group: 'UNKNOWN', email: unknownCompany, responses: 5, totalTokens: 500 },
        { group: 'COLLEAGUE', email: minhAi, responses: 5, totalTokens: 500 },
        { group: 'OTHER', email: 'y@gmail.com', responses: 5, totalTokens: 500 },
      ]),
    );

    const row3 = byDate.get(d3)!;
    expect(row3.responses).toBe(12);
    expect(row3.unattributedResponses).toBe(8);
  });

  it('VD-12 & VD-12b: enforces viewer visibility, exact JSON keys, previous-holder isolation, and transfer IT scope (MUT-8)', async () => {
    const prevHolder = await mkEmployee('B8PREV');
    const lan = await mkEmployee('B8LAN');
    const minh = await mkEmployee('B8MINH');
    const head = await h.account(`B8HD${++seq}`, await h.person(`B8HD${seq}`), 'MANAGER');

    const { device, token: t1, acceptFromAt: a1 } = await setupMachine(prevHolder);
    const dOld = daysAgo(4);
    const dNew = daysAgo(2);
    await h
      .sendUsage(t1, {
        generatedAt: new Date(Date.now() - 20_000).toISOString(),
        acceptFromAt: a1,
        days: [
          {
            date: dOld,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 3,
                totalTokens: 300,
                accounts: [{ ref: refAt(10), email: 'prev@gmail.com', responses: 3, totalTokens: 300 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // Hand over to Lan in seed department (h.person already placed Lan in seed department)
    const changed = h.dataOf<{ registrationId: string }>(await h.changeHolder(device.id, lan.employeeId).expect(201));
    const newRegId = changed.registrationId;
    await h.signed(newRegId, notice.id);
    await h.acknowledge(lan, newRegId, notice.id).expect(201);
    const { token: t2 } = await h.enrolled(newRegId);
    await h.ctx.sql.query(
      `UPDATE device_registrations SET acknowledged_from = now() - interval '25 days' WHERE id = $1`,
      [newRegId],
    );
    const a2 = await h.sessionAcceptFromAt(t2);

    await h
      .sendUsage(t2, {
        generatedAt: new Date(Date.now() - 10_000).toISOString(),
        acceptFromAt: a2,
        days: [
          {
            date: dNew,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 4,
                totalTokens: 400,
                accounts: [{ ref: refAt(11), email: 'lan.priv@gmail.com', responses: 4, totalTokens: 400 }],
              },
            ],
          },
        ],
      })
      .expect(200);

    // Lan via /me sees only her registration's day and exact key set (no registrationId, no ref)
    const lanMe = await getMyDeviceUsage(lan, device.id).expect(200);
    const lanItems = (lanMe.body as { data: { items: UsageDayWire[] } }).data.items;
    expect(lanItems.map((i) => i.date)).toEqual([dNew]);
    expect(Object.keys(lanItems[0]).sort()).toEqual(MY_DEVICE_DAY_KEYS);
    expect(lanItems[0].accounts[0].email).toBe('lan.priv@gmail.com');

    // Previous holder via /me sees ONLY their own day (MUT-8 vế 3)
    const prevMe = await getMyDeviceUsage(prevHolder, device.id).expect(200);
    expect((prevMe.body as { data: { items: UsageDayWire[] } }).data.items.map((i) => i.date)).toEqual([dOld]);

    // Out-of-scope IT (it2 manages second dept) gets empty page; Head gets 403; Minh gets 404 on /me
    const it2Res = await h.deviceUsage(device.id, '', it2).expect(200);
    expect((it2Res.body as { data: { items: UsageDayWire[] } }).data.items).toEqual([]);
    await h.deviceUsage(device.id, '', head).expect(403);
    await getMyDeviceUsage(minh, device.id).expect(404);

    // VD-12b: move Lan from dept1 to dept2 (managed by it2) -> it2 sees Lan's old day, it1 no longer sees Lan's day
    await h.ctx.sql.query(
      `UPDATE employee_placements SET valid_to = $1::date WHERE employee_id = $2 AND valid_to IS NULL`,
      [h.today(), lan.employeeId],
    );
    await h.ctx.sql.query(
      `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, $4::date)`,
      [h.seed.organizationId, lan.employeeId, otherDeptId, h.today()],
    );
    const it2After = await h.deviceUsage(device.id, '', it2).expect(200);
    expect((it2After.body as { data: { items: UsageDayWire[] } }).data.items.map((i) => i.date)).toEqual([dNew]);
    const it1After = await h.deviceUsage(device.id, '', h.it1).expect(200);
    expect((it1After.body as { data: { items: UsageDayWire[] } }).data.items.map((i) => i.date)).toEqual([dOld]);
  });

  it('PLAN §1.4: a day with 20 accounts between days with no accounts keeps pagination total and order intact', async () => {
    const emp = await mkEmployee('B8PG');
    const { device, token, acceptFromAt } = await setupMachine(emp);
    const d1 = daysAgo(4);
    const d2 = daysAgo(3);
    const d3 = daysAgo(2);
    const twenty = Array.from({ length: 20 }, (_, i) => ({
      ref: refAt(100 + i),
      email: `u${i}@gmail.com`,
      responses: 1,
      totalTokens: 10,
    }));
    await h
      .sendUsage(token, {
        generatedAt: new Date(Date.now() - 10_000).toISOString(),
        acceptFromAt,
        days: [
          { date: d1, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 2, totalTokens: 20 }] },
          {
            date: d2,
            tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 20, totalTokens: 200, accounts: twenty }],
          },
          { date: d3, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 30 }] },
        ],
      })
      .expect(200);

    const p1 = await h.deviceUsage(device.id, '?page=1&pageSize=2', h.it1).expect(200);
    const dP1 = (p1.body as { data: { items: UsageDayWire[]; pagination: { totalItems: number; totalPages: number } } })
      .data;
    expect(dP1.pagination).toMatchObject({ totalItems: 3, totalPages: 2 });
    expect(dP1.items.map((i) => i.date)).toEqual([d3, d2]);
    expect(dP1.items[1].accounts).toHaveLength(20);
  });
});
