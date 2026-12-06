import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { ANNUAL_WINDOW_DAYS_MAX } from '../../../src/modules/catalog/subscription/subscription-windows.service';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import { ApiAccount, adminToken, createActivatedAccount } from '../../support/api-accounts';
import { HttpTestApp, SeededInstallation, createHttpTestApp, seedInstallation } from '../../support/http-test-app';
import { putOperatingParameter } from '../../support/operating-parameter-http';
import { changeRoleTo } from '../../support/builders/account.builder';

interface ParameterWire {
  key: string;
  value: unknown;
  default: unknown;
  isDefault: boolean;
  unit: string;
  unitLabel: string;
  label: string;
  group: string;
  groupLabel: string;
  description: string;
  constraints: Record<string, unknown>;
  changedAt: string | null;
}

const ORG_TIME_ZONE = 'Asia/Ho_Chi_Minh';

function today(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ORG_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';

  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00.000Z`);
  moved.setUTCDate(moved.getUTCDate() + days);

  return moved.toISOString().slice(0, 10);
}

describe('the operating parameters and the non-working dates over HTTP (integration, real PostgreSQL)', () => {
  let ctx: HttpTestApp;
  let seed: SeededInstallation;
  let admin: string;
  let it1: ApiAccount;
  let head: ApiAccount;
  const server = () => ctx.app.getHttpServer();
  const asAdmin = () => ({ Authorization: `Bearer ${admin}` });
  const as = (account: ApiAccount) => ({ Authorization: `Bearer ${account.accessToken}` });

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    seed = await seedInstallation(ctx.app);
    admin = await adminToken(ctx, seed);
    it1 = await createActivatedAccount(ctx, seed, { code: 'E-IT1', email: 'it1@acme.vn', role: 'IT_ADMIN', admin });
    head = await createActivatedAccount(ctx, seed, { code: 'E-HEAD', email: 'head@acme.vn', role: 'EMPLOYEE', admin });
    await changeRoleTo(ctx, admin, head.employeeId, 'MANAGER');
    await request(server())
      .post(`/api/v1/departments/${seed.departmentId}/head-assignments`)
      // The head of a department is named by the Super Admin (QĐ-87).
      .set(asAdmin())
      .send({ employeeId: head.employeeId, effectiveFrom: today() })
      .expect(200);
  }, 120000);

  afterAll(async () => {
    await ctx?.close();
  });

  const list = async (): Promise<Map<string, ParameterWire>> =>
    new Map(
      (
        (await request(server()).get('/api/v1/operating-parameters').set(asAdmin()).expect(200)).body as {
          data: { items: ParameterWire[] };
        }
      ).data.items.map((item) => [item.key, item]),
    );
  const setParameter = (key: string, value: unknown, headers = asAdmin(), reason = 'test change') =>
    putOperatingParameter(server(), headers, key, value, reason);
  const errorOf = (response: request.Response) =>
    (response.body as { error: { code: string; details?: Record<string, unknown> } }).error;
  const auditFor = async (resourceId: string) =>
    (
      await ctx.sql.query<{ action: string; before: unknown; after: unknown }>(
        `SELECT action, before, after FROM audit_events WHERE resource_type IN ('OperatingParameter', 'NonWorkingDate')
          AND resource_id = $1 ORDER BY occurred_at, id`,
        [resourceId],
      )
    ).rows;
  const rows = async (key: string) =>
    (
      await ctx.sql.query<{ value: unknown; valid_to: string | null }>(
        'SELECT value, valid_to FROM parameter_values WHERE key = $1 ORDER BY valid_from, id',
        [key],
      )
    ).rows;

  describe('the parameters (US-01-04 AC-3, AC-6, AC-7, AC-12, AC-13)', () => {
    it('starts every parameter at the default the stories fix, and says so (AC-7)', async () => {
      const parameters = await list();

      expect(parameters.get('APPROVAL_SLA_WORKING_DAYS')).toMatchObject({ value: 2, isDefault: true, changedAt: null });
      expect(parameters.get('ACTIVITY_WINDOW_MINUTES')?.value).toBe(5);
      expect(parameters.has('FISCAL_YEAR_START_MONTH')).toBe(false);
      expect(parameters.get('SPEND_SUBMISSION_WAIT_WORKING_DAYS')?.value).toBe(2);
      expect(parameters.has('BUDGET_PERIOD_KIND')).toBe(false);
      expect([...parameters.keys()].filter((key) => /HIGH_VALUE/.test(key))).toEqual([]);
      // The review of the new head after a transfer is gone with its parameter (QĐ-110p); the grace takes its place.
      expect(parameters.has('TRANSFER_REVIEW_WORKING_DAYS')).toBe(false);
      expect(parameters.get('PERSONNEL_NOTICE_REVIEW_WORKING_DAYS')?.value).toBe(2);
      expect(parameters.get('SAAS_ISSUE_RESPONSE_WORKING_DAYS')?.value).toBe(1);
      expect(parameters.get('SAAS_ISSUE_REOPEN_WORKING_DAYS')?.value).toBe(5);
      expect(parameters.get('DEPARTURE_REVOCATION_WORKING_DAYS')?.value).toBe(1);
      // The two parameters of the handover are gone with the handover (QĐ-110g).
      expect(parameters.has('ABRUPT_DEPARTURE_HOLD_WORKING_DAYS')).toBe(false);
      expect(parameters.has('HANDOVER_SHORT_DEADLINE_WORKING_DAYS')).toBe(false);
      expect(parameters.get('DETECTION_THRESHOLD_DAYS')?.value).toEqual([30, 60, 90]);
      // The alerts of a subscription follow its point of adjustment now (S20-T9a): the list of days is gone, three parameters set the point (S20-T9b).
      expect(parameters.has('RENEWAL_ALERT_DAYS_BEFORE_DEADLINE')).toBe(false);
      expect(parameters.get('SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY')).toMatchObject({ value: 7, isDefault: true });
      expect(parameters.get('SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL')).toMatchObject({ value: 30, isDefault: true });
      expect(parameters.get('SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL')).toMatchObject({ value: 7, isDefault: true });
      expect(parameters.get('RULE_SCHEDULE_G1_G2')?.value).toBe('DAILY');
      expect(parameters.get('RULE_SCHEDULE_G3_G4')?.value).toBe('WEEKLY');
      for (const parameter of parameters.values()) {
        expect(parameter.unit.length).toBeGreaterThan(0);
        expect(parameter.constraints).toHaveProperty('kind');
      }
    });

    it('lists the parameters by group, each with its label, group, group name and unit label (QĐ93-PARAM-LABEL)', async () => {
      const response = await request(server()).get('/api/v1/operating-parameters').set(asAdmin()).expect(200);
      const items = (response.body as { data: { items: ParameterWire[] } }).data.items;

      expect(items.map((item) => item.key)).toEqual([
        'APPROVAL_SLA_WORKING_DAYS',
        'GRANT_SLA_WORKING_DAYS',
        'BACKLOG_ALERT_THRESHOLD',
        'SPEND_SUBMISSION_WAIT_WORKING_DAYS',
        'REQUEST_OPEN_NEW_LIMIT',
        'RENEWAL_WINDOW_DAYS',
        'FORECAST_ERROR_THRESHOLD_PERCENT',
        'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT',
        'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS',
        'FX_CARD_FEE_BP',
        'SHARED_POOL_RESERVE_WARN_PERCENT',
        'SHARED_POOL_RESERVE_CAP_PERCENT',
        'PERSONNEL_NOTICE_REVIEW_WORKING_DAYS',
        'DEPARTURE_REVOCATION_WORKING_DAYS',
        'TRANSFER_GRACE_WORKING_DAYS',
        'TRANSFER_GRACE_REMINDER_WORKING_DAYS',
        'PROVISIONING_RETRY_COUNT',
        'SAAS_ISSUE_RESPONSE_WORKING_DAYS',
        'SAAS_ISSUE_REOPEN_WORKING_DAYS',
        'REVOCATION_DUE_WORKING_DAYS',
        'INVITATION_REMINDER_DAYS',
        'INVITATION_WITHDRAW_DAYS',
        'DOCUMENT_MAX_SIZE_MB',
        'SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY',
        'SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL',
        'SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL',
        'SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS',
        'SEAT_PURCHASE_LATE_INVOICE_DAYS',
        'ACTIVITY_WINDOW_MINUTES',
        'DETECTION_THRESHOLD_DAYS',
        'GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS',
        'GHOST_SEAT_DECISION_WORKING_DAYS',
        'GHOST_SEAT_REVOCATION_GRACE_DAYS',
        'RULE_SCHEDULE_G1_G2',
        'RULE_SCHEDULE_G3_G4',
        'AI_ENABLED',
        'AI_APPROVER_ASSIST_ENABLED',
        'AI_INVOICE_READING_ENABLED',
        'AI_FINANCE_RECONCILIATION_ENABLED',
        'AI_PROVIDER_MODE',
      ]);
      expect([...new Set(items.map((item) => item.group))]).toEqual([
        'WORKFLOW',
        'BUDGET',
        'PERSONNEL',
        'PROVISIONING',
        'ACCOUNT',
        'DOCUMENT',
        'SUBSCRIPTION',
        'USAGE',
        'AI',
      ]);
      const byKey = new Map(items.map((item) => [item.key, item]));
      expect(byKey.get('APPROVAL_SLA_WORKING_DAYS')).toMatchObject({
        label: 'Hạn xử lý một bước phê duyệt',
        group: 'WORKFLOW',
        groupLabel: 'Phê duyệt và quy trình',
        unit: 'working days',
        unitLabel: 'ngày làm việc',
      });
      expect(byKey.get('TRANSFER_GRACE_WORKING_DAYS')).toMatchObject({
        label: 'Thời gian ân hạn quyền cũ sau điều chuyển',
        group: 'PERSONNEL',
        groupLabel: 'Nhân sự và bàn giao',
      });
      expect(byKey.get('REVOCATION_DUE_WORKING_DAYS')).toMatchObject({
        group: 'PROVISIONING',
        value: 5,
        unitLabel: 'ngày làm việc',
      });
      expect(byKey.get('FORECAST_ERROR_THRESHOLD_PERCENT')).toMatchObject({
        group: 'BUDGET',
        groupLabel: 'Ngân sách và chi phí',
        unit: 'percent',
        unitLabel: '%',
      });
      expect(byKey.get('SHARED_POOL_RESERVE_WARN_PERCENT')).toMatchObject({
        group: 'BUDGET',
        unit: 'percent',
        value: 10,
        default: 10,
        constraints: { kind: 'int', min: 1, max: 50 },
      });
      expect(byKey.get('SHARED_POOL_RESERVE_CAP_PERCENT')).toMatchObject({
        group: 'BUDGET',
        unit: 'percent',
        value: 25,
        default: 25,
        constraints: { kind: 'int', min: 5, max: 100 },
      });
      expect(byKey.get('DETECTION_THRESHOLD_DAYS')).toMatchObject({
        label: 'Ngưỡng ngày không dùng của ghế',
        group: 'USAGE',
        groupLabel: 'Sử dụng và lãng phí',
        unitLabel: 'ngày',
        value: [30, 60, 90],
        constraints: { kind: 'int-list', min: 1, max: 365, length: { min: 3, max: 3 }, order: 'ascending' },
      });
      expect(byKey.get('RULE_SCHEDULE_G1_G2')).toMatchObject({
        label: 'Lịch chạy luật lãng phí (dữ liệu nội bộ)',
        unitLabel: 'lịch',
        value: 'DAILY',
        constraints: {
          kind: 'enum',
          options: ['DAILY', 'WEEKLY'],
          optionLabels: { DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' },
        },
      });
      expect(byKey.get('APPROVAL_SLA_WORKING_DAYS')?.constraints).toEqual({ kind: 'int', min: 1, max: 30 });
      for (const item of items) {
        expect(item.label.length).toBeGreaterThan(0);
        expect(item.groupLabel.length).toBeGreaterThan(0);
        expect(item.unitLabel.length).toBeGreaterThan(0);
        expect(item).toMatchObject({ isDefault: true, changedAt: null });
      }
    });

    it('answers a change with the same label, group, group name and unit label (QĐ93-PARAM-LABEL)', async () => {
      const response = await setParameter('APPROVAL_SLA_WORKING_DAYS', 3).expect(200);

      expect((response.body as { data: ParameterWire }).data).toMatchObject({
        key: 'APPROVAL_SLA_WORKING_DAYS',
        label: 'Hạn xử lý một bước phê duyệt',
        group: 'WORKFLOW',
        groupLabel: 'Phê duyệt và quy trình',
        unitLabel: 'ngày làm việc',
        value: 3,
        default: 2,
        isDefault: false,
      });
      await setParameter('APPROVAL_SLA_WORKING_DAYS', 2).expect(200);
    });

    it('changes the deadline to answer a SaaS issue again from 5 to 3 working days, and records 5 → 3 (AC-12)', async () => {
      const response = await setParameter('SAAS_ISSUE_REOPEN_WORKING_DAYS', 3).expect(200);

      expect((response.body as { message: string }).message).toBe('PARAMETER.SET');
      expect((response.body as { data: ParameterWire }).data).toMatchObject({ value: 3, default: 5, isDefault: false });
      expect(await auditFor('SAAS_ISSUE_REOPEN_WORKING_DAYS')).toEqual([
        { action: 'PARAMETER.CHANGED', before: { value: 5 }, after: { value: 3, reason: 'test change' } },
      ]);
      // What is created after the change reads the new value; the service other modules call is the same one.
      await expect(ctx.app.get(OperatingParametersApi).getValue('SAAS_ISSUE_REOPEN_WORKING_DAYS')).resolves.toBe(3);
    });

    it('keeps the history, newest first, and closes the value it replaces', async () => {
      await setParameter('TRANSFER_GRACE_WORKING_DAYS', 2).expect(200);
      await setParameter('TRANSFER_GRACE_WORKING_DAYS', 4).expect(200);

      const history = await request(server())
        .get('/api/v1/operating-parameters/TRANSFER_GRACE_WORKING_DAYS/history')
        .set(asAdmin())
        .expect(200);

      expect(
        (history.body as { data: { items: { value: unknown; until: string | null }[] } }).data.items.map((entry) => [
          entry.value,
          entry.until === null,
        ]),
      ).toEqual([
        [4, true],
        [2, false],
      ]);
      expect((await rows('TRANSFER_GRACE_WORKING_DAYS')).filter((row) => row.valid_to === null)).toHaveLength(1);
    });

    it('W6-10 A/B/C/D: requires non-blank reason, writes DB/audit, returns history actor and reason', async () => {
      const k = 'SAAS_ISSUE_RESPONSE_WORKING_DAYS';
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from, valid_to) VALUES (gen_random_uuid(), $1, $2, '1'::jsonb, '2025-01-01T00:00:00.000Z', '2025-01-02T00:00:00.000Z')`,
        [seed.organizationId, k],
      );
      for (const bad of [{ value: 4 }, { value: 4, reason: '   ' }]) {
        expect(
          errorOf(await request(server()).put(`/api/v1/operating-parameters/${k}`).set(asAdmin()).send(bad).expect(422))
            .code,
        ).toBe('VALIDATION_ERROR');
      }
      expect(await rows(k)).toHaveLength(1);
      await setParameter(k, 4, asAdmin(), 'Response policy update').expect(200);
      const res = await request(server()).get(`/api/v1/operating-parameters/${k}/history`).set(asAdmin()).expect(200);
      expect((res.body as { data: { items: unknown[] } }).data.items).toMatchObject([
        { value: 4, changedByAppUserId: seed.superAdmin.appUserId, reason: 'Response policy update' },
        { value: 1, changedByAppUserId: null, reason: null },
      ]);
    });

    it('answers the same value with the parameter and records nothing', async () => {
      await setParameter('ACTIVITY_WINDOW_MINUTES', 5).expect(200);
      await setParameter('FORECAST_ERROR_THRESHOLD_PERCENT', 30).expect(200);
      await setParameter('FORECAST_ERROR_THRESHOLD_PERCENT', 30).expect(200);

      expect(await auditFor('ACTIVITY_WINDOW_MINUTES')).toEqual([]);
      expect(await rows('ACTIVITY_WINDOW_MINUTES')).toEqual([]);
      expect(await auditFor('FORECAST_ERROR_THRESHOLD_PERCENT')).toHaveLength(1);
    });

    it('refuses a forecast error of 50%, outside 10 to 40, and changes nothing (AC-3)', async () => {
      const before = (await list()).get('FORECAST_ERROR_THRESHOLD_PERCENT');

      const response = await setParameter('FORECAST_ERROR_THRESHOLD_PERCENT', 50).expect(422);

      expect(errorOf(response)).toMatchObject({
        code: 'PARAMETER.VALUE_INVALID',
        details: { key: 'FORECAST_ERROR_THRESHOLD_PERCENT', problem: 'OUT_OF_RANGE' },
      });
      expect((await list()).get('FORECAST_ERROR_THRESHOLD_PERCENT')).toEqual(before);
    });

    it.each([
      ['a number sent as text', 'APPROVAL_SLA_WORKING_DAYS', '3', 'WRONG_TYPE'],
      ['zero days', 'APPROVAL_SLA_WORKING_DAYS', 0, 'OUT_OF_RANGE'],
      ['no days to wait', 'SPEND_SUBMISSION_WAIT_WORKING_DAYS', 0, 'OUT_OF_RANGE'],
      ['thresholds that do not rise', 'DETECTION_THRESHOLD_DAYS', [90, 60, 30], 'OUT_OF_RANGE'],
    ])('refuses %s and leaves the value as it was', async (_name, key, value, problem) => {
      const before = (await list()).get(key);

      const response = await setParameter(key, value).expect(422);

      expect(errorOf(response).details).toMatchObject({ problem });
      expect((await list()).get(key)).toEqual(before);
    });

    it('sets the retry count, the reminder and the withdrawal, and refuses a withdrawal before the reminder (AC-13)', async () => {
      await setParameter('PROVISIONING_RETRY_COUNT', 5).expect(200);
      await setParameter('INVITATION_REMINDER_DAYS', 4).expect(200);
      await setParameter('INVITATION_WITHDRAW_DAYS', 20).expect(200);

      const refused = await setParameter('INVITATION_WITHDRAW_DAYS', 4).expect(422);
      const refusedReminder = await setParameter('INVITATION_REMINDER_DAYS', 20).expect(422);

      expect(errorOf(refused).details).toMatchObject({ problem: 'INCONSISTENT' });
      expect(errorOf(refusedReminder).details).toMatchObject({ problem: 'INCONSISTENT' });
      const parameters = await list();
      expect(parameters.get('PROVISIONING_RETRY_COUNT')?.value).toBe(5);
      expect(parameters.get('INVITATION_REMINDER_DAYS')?.value).toBe(4);
      expect(parameters.get('INVITATION_WITHDRAW_DAYS')?.value).toBe(20);
      expect((await auditFor('PROVISIONING_RETRY_COUNT'))[0]).toMatchObject({
        before: { value: 3 },
        after: { value: 5 },
      });
    });

    it('keeps the days of the point of adjustment within 1–28, 1–180 and 1–90, and a change reaches only the periods that begin after it (S20-T9b, FR-1.4, FR-8.2, QĐ-106h)', async () => {
      const service = ctx.app.get(OperatingParametersApi);
      const cases = [
        ['SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY', 7, 28, 14],
        ['SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL', 30, 180, 45],
        ['SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL', 7, 90, 10],
      ] as const;
      const beforeAny = new Date(Date.now() - 60_000);

      for (const [key, standard, max, chosen] of cases) {
        for (const refused of [0, max + 1]) {
          expect(errorOf(await setParameter(key, refused).expect(422)).details).toMatchObject({
            key,
            problem: 'OUT_OF_RANGE',
          });
        }
        expect(errorOf(await setParameter(key, 7.5).expect(422)).details).toMatchObject({ problem: 'WRONG_TYPE' });
        await setParameter(key, max).expect(200);
        const atMax = new Date();
        await setParameter(key, chosen).expect(200);
        const [first, second, third] = await service.getValuesAt(key, [
          beforeAny,
          atMax,
          new Date(Date.now() + 60_000),
        ]);

        // A period that began before the change keeps the value it began with; one that begins after reads the new one.
        expect([first, second, third]).toEqual([standard, max, chosen]);
        expect((await list()).get(key)).toMatchObject({ value: chosen, isDefault: false });
      }
      expect((await list()).get('SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL')?.constraints).toMatchObject({
        max: ANNUAL_WINDOW_DAYS_MAX,
      });
    });

    it('keeps the backlog threshold between 1 and 500, records before and after, and answers what was in force at a moment (US-05-10 AC-1)', async () => {
      const service = ctx.app.get(OperatingParametersApi);
      const beforeAny = new Date(Date.now() - 60_000);
      expect((await list()).get('BACKLOG_ALERT_THRESHOLD')).toMatchObject({ value: 10, isDefault: true });
      await expect(service.getValueAt('BACKLOG_ALERT_THRESHOLD', beforeAny)).resolves.toBe(10);

      for (const refused of [0, 501]) {
        expect(errorOf(await setParameter('BACKLOG_ALERT_THRESHOLD', refused).expect(422)).details).toMatchObject({
          problem: 'OUT_OF_RANGE',
        });
      }
      await setParameter('BACKLOG_ALERT_THRESHOLD', 12).expect(200);
      const changedAt = new Date();
      await setParameter('BACKLOG_ALERT_THRESHOLD', 20).expect(200);

      expect(await auditFor('BACKLOG_ALERT_THRESHOLD')).toEqual([
        expect.objectContaining({
          action: 'PARAMETER.CHANGED',
          before: { value: 10 },
          after: { value: 12, reason: 'test change' },
        }),
        expect.objectContaining({
          action: 'PARAMETER.CHANGED',
          before: { value: 12 },
          after: { value: 20, reason: 'test change' },
        }),
      ]);
      await expect(service.getValueAt('BACKLOG_ALERT_THRESHOLD', beforeAny)).resolves.toBe(10);
      await expect(service.getValueAt('BACKLOG_ALERT_THRESHOLD', changedAt)).resolves.toBe(12);
      await expect(service.getValueAt('BACKLOG_ALERT_THRESHOLD', new Date(Date.now() + 60_000))).resolves.toBe(20);
      await expect(service.getValueAt('NO_SUCH_PARAMETER', changedAt)).rejects.toThrow();
    });

    it('answers the non-working days of a range as a set, so the calendar of the workflows reads one place', async () => {
      const first = addDays(today(), 400);
      await request(server())
        .post('/api/v1/non-working-dates')
        .set(asAdmin())
        .send({ date: first, reason: 'Range probe' })
        .expect(201);

      const found = await ctx.app.get(OperatingParametersApi).getNonWorkingDates(first, addDays(first, 3));

      expect([...found]).toEqual([first]);
    });

    it('starts both AI switches off, turns one on and off by its key with an audit, and takes nothing but ON or OFF', async () => {
      const key = 'AI_APPROVER_ASSIST_ENABLED';
      const before = await list();

      expect(before.get('AI_ENABLED')).toMatchObject({ value: 'OFF', default: 'OFF', group: 'AI', isDefault: true });
      expect(before.get(key)).toMatchObject({ value: 'OFF', default: 'OFF', group: 'AI', isDefault: true });

      await setParameter(key, 'ON').expect(200);
      expect((await list()).get(key)).toMatchObject({ value: 'ON', isDefault: false });
      expect((await auditFor(key))[0]).toMatchObject({ before: { value: 'OFF' }, after: { value: 'ON' } });
      expect(errorOf(await setParameter(key, 'MAYBE').expect(422)).details).toMatchObject({ problem: 'OUT_OF_RANGE' });
      await setParameter(key, 'OFF').expect(200);
      expect((await list()).get(key)).toMatchObject({ value: 'OFF' });
    });

    it('leaves stored values of the retired AI switch out of the active inventory', async () => {
      const key = 'AI_ACCESS_REQUEST_SUMMARY_ENABLED';
      await ctx.sql.query(
        "INSERT INTO parameter_values (id, organization_id, key, value, valid_from) VALUES (gen_random_uuid(), $1, $2, to_jsonb($3::text), now() - interval '1 day')",
        [seed.organizationId, key, 'ON'],
      );
      expect((await list()).has(key)).toBe(false);
      expect(errorOf(await setParameter(key, 'OFF').expect(404)).code).toBe('PARAMETER.NOT_FOUND');
    });

    it('does not return the month the fiscal year began in, and the migration closes a stored value without deleting it (QĐ-104e(1))', async () => {
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from)
         VALUES (gen_random_uuid(), $1, 'FISCAL_YEAR_START_MONTH', '4'::jsonb, now() - interval '1 day')`,
        [seed.organizationId],
      );
      const migration = readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          'prisma',
          'migrations',
          '20261108500000_drop_fiscal_year_start_month',
          'migration.sql',
        ),
        'utf8',
      );

      await ctx.sql.query(migration);

      expect((await list()).has('FISCAL_YEAR_START_MONTH')).toBe(false);
      const rows = (
        await ctx.sql.query<{ valid_to: Date | null }>(
          `SELECT valid_to FROM parameter_values WHERE key = 'FISCAL_YEAR_START_MONTH'`,
        )
      ).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0].valid_to).not.toBeNull();
    });

    it('does not return the two thresholds of the zero-based-budget explanation, and the migration closes a stored value without deleting it (QĐ-111ab)', async () => {
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from)
         VALUES (gen_random_uuid(), $1, 'BUDGET_ZBB_KPI3_BELOW_PERCENT', '60'::jsonb, now() - interval '1 day'),
                (gen_random_uuid(), $1, 'BUDGET_ZBB_PRICE_INCREASE_PERCENT', '10'::jsonb, now() - interval '1 day')`,
        [seed.organizationId],
      );
      const migration = readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          'prisma',
          'migrations',
          '20261117100000_drop_zbb_parameters',
          'migration.sql',
        ),
        'utf8',
      );

      await ctx.sql.query(migration);
      await ctx.sql.query(migration);

      const parameters = await list();
      expect(parameters.has('BUDGET_ZBB_KPI3_BELOW_PERCENT')).toBe(false);
      expect(parameters.has('BUDGET_ZBB_PRICE_INCREASE_PERCENT')).toBe(false);
      const rows = (
        await ctx.sql.query<{ valid_to: Date | null }>(
          `SELECT valid_to FROM parameter_values WHERE key LIKE 'BUDGET_ZBB_%'`,
        )
      ).rows;
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.valid_to !== null)).toBe(true);
    });

    it('has no default share of the reserve any more, and the migration closes a stored value without deleting it (budget-lite H1, AC-3)', async () => {
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from)
         VALUES (gen_random_uuid(), $1, 'BUDGET_RESERVE_DEFAULT_PERCENT', '12'::jsonb, now() - interval '1 day')`,
        [seed.organizationId],
      );
      const migration = readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          'prisma',
          'migrations',
          '20261224000100_budget_lite_drop_reserve_default_parameter',
          'migration.sql',
        ),
        'utf8',
      );

      await ctx.sql.query(migration);
      await ctx.sql.query(migration);

      expect((await list()).has('BUDGET_RESERVE_DEFAULT_PERCENT')).toBe(false);
      expect(errorOf(await setParameter('BUDGET_RESERVE_DEFAULT_PERCENT', 12).expect(404)).code).toBe(
        'PARAMETER.NOT_FOUND',
      );
      const rows = (
        await ctx.sql.query<{ valid_to: Date | null }>(
          `SELECT valid_to FROM parameter_values WHERE key = 'BUDGET_RESERVE_DEFAULT_PERCENT'`,
        )
      ).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0].valid_to).not.toBeNull();
    });

    it('starts the source of the AI answers at the simulation, lets the Super Admin choose the model with an audit, and takes nothing else', async () => {
      const key = 'AI_PROVIDER_MODE';

      expect((await list()).get(key)).toMatchObject({
        value: 'SIMULATED',
        default: 'SIMULATED',
        isDefault: true,
        label: 'Nguồn trả lời của AI',
        group: 'AI',
        groupLabel: 'Trợ lý AI',
        unit: 'mode',
        unitLabel: 'chế độ',
        constraints: {
          kind: 'enum',
          options: ['SIMULATED', 'MODEL'],
          optionLabels: { SIMULATED: 'Giả lập (không gọi model)', MODEL: 'Model AI' },
        },
      });

      await setParameter(key, 'MODEL').expect(200);
      expect((await list()).get(key)).toMatchObject({ value: 'MODEL', isDefault: false });
      expect(await auditFor(key)).toEqual([
        {
          action: 'PARAMETER.CHANGED',
          before: { value: 'SIMULATED' },
          after: { value: 'MODEL', reason: 'test change' },
        },
      ]);
      await expect(ctx.app.get(OperatingParametersApi).getValue(key)).resolves.toBe('MODEL');
      for (const refused of ['OPENAI', 'model', 'ON']) {
        expect(errorOf(await setParameter(key, refused).expect(422)).details).toMatchObject({
          key,
          problem: 'OUT_OF_RANGE',
        });
      }
      await setParameter(key, 'MODEL', as(it1)).expect(403);
      expect((await list()).get(key)).toMatchObject({ value: 'MODEL' });

      await setParameter(key, 'SIMULATED').expect(200);
      expect((await list()).get(key)).toMatchObject({ value: 'SIMULATED' });
      expect((await auditFor(key)).map((event) => [event.before, event.after])).toEqual([
        [{ value: 'SIMULATED' }, { value: 'MODEL', reason: 'test change' }],
        [{ value: 'MODEL' }, { value: 'SIMULATED', reason: 'test change' }],
      ]);
    });

    it('does not return, and does not fail on, a budget period kind stored before it was removed (AC-8)', async () => {
      await ctx.sql.query(
        `INSERT INTO parameter_values (id, organization_id, key, value, valid_from)
         VALUES (gen_random_uuid(), $1, 'BUDGET_PERIOD_KIND', '"MONTH"'::jsonb, now())`,
        [seed.organizationId],
      );

      const parameters = await list();

      expect(parameters.has('BUDGET_PERIOD_KIND')).toBe(false);
      // 27 before GH-1/2/3 and the renewal window (REQUEST_OPEN_NEW_LIMIT, PAID_SOFTWARE_FLAG_THRESHOLD, RENEWAL_WINDOW_DAYS), less the
      // threshold of GH-3 that went with it (PAID_SOFTWARE_FLAG_THRESHOLD, QĐ-111h), then the three of MF-2 and MF-3 (DEPARTURE_REVOCATION_WORKING_DAYS, TRANSFER_GRACE_WORKING_DAYS, TRANSFER_GRACE_REMINDER_WORKING_DAYS), less the
      // two of the handover that went (ABRUPT_DEPARTURE_HOLD_WORKING_DAYS, HANDOVER_SHORT_DEADLINE_WORKING_DAYS, QĐ-110g) and the deadline of the
      // review of the new head after a transfer (TRANSFER_REVIEW_WORKING_DAYS, QĐ-110p), less the two ZBB thresholds that went with the
      // zero-based-budget explanation of a line (QĐ-111ab) and the list of alert days before the deadline (RENEWAL_ALERT_DAYS_BEFORE_DEADLINE,
      // S20-T9a), plus the three of the point of adjustment (S20-T9b),
      // then AI_PROVIDER_MODE (QĐ-102f), then the three of the invoice of a seat purchase of the shared pool (K2_INVOICE_VARIANCE_THRESHOLD_PERCENT,
      // SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS, SEAT_PURCHASE_LATE_INVOICE_DAYS: the three parameters of SPEC.md for the invoice of the pool).
      // Wave 5a B6 adds three AI switches.
      // grant-sla-overdue (TC-1007) adds GRANT_SLA_WORKING_DAYS.
      // invoice-one-touch adds PURCHASE_INVOICE_CONFIRM_WORKING_DAYS and FX_CARD_FEE_BP.
      // budget-lite H1 takes away BUDGET_RESERVE_DEFAULT_PERCENT.
      // TV-C adds REVOCATION_DUE_WORKING_DAYS.
      // budget-pool O-3 adds the shared-pool reserve warning and cap percentages.
      expect(parameters.size).toBe(40);
    });

    it('is 404 for a parameter that does not exist, the time zone included (AC-11)', async () => {
      for (const key of [
        'NO_SUCH_PARAMETER',
        'TIME_ZONE',
        'REPORTING_CURRENCY',
        'BUDGET_PERIOD_KIND',
        'FISCAL_YEAR_START_MONTH',
      ]) {
        expect(errorOf(await setParameter(key, 'x').expect(404)).code).toBe('PARAMETER.NOT_FOUND');
      }
      await request(server()).get('/api/v1/operating-parameters/NO_SUCH_PARAMETER/history').set(asAdmin()).expect(404);
      await request(server())
        .get('/api/v1/operating-parameters/FISCAL_YEAR_START_MONTH/history')
        .set(asAdmin())
        .expect(404);
      const organization = await ctx.sql.query('SELECT time_zone FROM organizations');
      expect(organization.rows).toEqual([{ time_zone: ORG_TIME_ZONE }]);
    });

    it('refuses the IT Admin and a department head, and changes nothing (AC-6)', async () => {
      const before = (await list()).get('APPROVAL_SLA_WORKING_DAYS');

      for (const headers of [as(it1), as(head)]) {
        await setParameter('APPROVAL_SLA_WORKING_DAYS', 9, headers).expect(403);
        await request(server()).get('/api/v1/operating-parameters').set(headers).expect(403);
      }

      expect((await list()).get('APPROVAL_SLA_WORKING_DAYS')).toEqual(before);
    });

    it('does not let the database hold two current values for one key, even if two writers meet', async () => {
      const key = 'ACTIVITY_WINDOW_MINUTES';
      await setParameter(key, 6).expect(200);
      const answers = await Promise.all([setParameter(key, 7), setParameter(key, 8), setParameter(key, 9)]);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
      expect((await rows(key)).filter((row) => row.valid_to === null)).toHaveLength(1);
      await expect(
        ctx.sql.query(
          `INSERT INTO parameter_values (id, organization_id, key, value) VALUES (gen_random_uuid(), $1, $2, '1')`,
          [seed.organizationId, key],
        ),
      ).rejects.toMatchObject({ code: '23505' });
    });
  });
});
