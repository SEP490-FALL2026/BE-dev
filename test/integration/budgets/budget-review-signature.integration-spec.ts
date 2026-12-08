import request from 'supertest';
import { addDays } from '../../../src/core/business-date';
import { nthWorkingDayFrom } from '../../../src/core/working-days';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetReviewRepo } from '../../../src/modules/budgets/review/budget-review.repo';
import {
  BudgetReviewPoolWatchService,
  type SharedPoolFigures,
} from '../../../src/modules/budgets/review/budget-review-pool-watch.service';
import { BudgetReviewReminderService } from '../../../src/modules/budgets/review/reminder/budget-review-reminder.service';
import { OperatingParametersApi } from '../../../src/modules/operating-parameters/public/operating-parameters.api';
import { reviewSigningFields } from '../../support/budget-review-signing';
import { InvoiceHarness } from '../../support/invoice-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import { redisTestSettings, withRedisPrefix } from '../../support/redis-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;

interface PeriodWire {
  id: string;
  month: number;
  kind: string;
  state: string;
  note: string | null;
  signedBy: { employeeId: string } | null;
  signedAt: string | null;
  lightCounts: Record<string, number>;
}
interface NoticeRow {
  recipient_employee_id: string;
  params: Record<string, unknown>;
  event_key: string;
}

/**
 * The signature of a period closed and the reminders of the close (`RV-1.4`, `QĐ-111ae`, R-47, `QĐ-104i`, budget-review-v2 R1): only Finance signs, once, and the
 * spending approver is told the table of lights; on the fifth working day after a quarter Finance is asked for it when it is not closed and the heads are
 * asked to review their budget; the shared pool above its reserve is warned about once for each month.
 */
describe('Finance signs a month closed and is reminded to close the next (integration; RV-1.4)', () => {
  let a: Unit;
  let redisCleanup: (() => Promise<void>) | undefined;
  const year = () => h.year;
  const afterYear = () => `${h.year + 1}`;
  const closing = (body: Record<string, unknown>) =>
    request(h.server()).post('/api/v1/budget-review-periods').set(h.as(h.finance)).send(body);
  const signing = (id: string, account: Parameters<typeof h.as>[0] = h.finance, body: object = {}) =>
    request(h.server()).post(`/api/v1/budget-review-periods/${id}/signature`).set(h.as(account)).send(body);
  const closed = async (month: number): Promise<PeriodWire> =>
    h.dataOf<PeriodWire>(await closing({ year: year(), month }).expect(201));
  const askingCode = (id: string, account: Parameters<typeof h.as>[0] = h.finance) =>
    request(h.server()).post(`/api/v1/budget-review-periods/${id}/confirmation-challenges`).set(h.as(account));
  const errorOf = (response: { body: unknown }) =>
    (response.body as { error: { code: string; details?: Record<string, unknown> } }).error;
  const stateOf = async (id: string): Promise<string> =>
    (await h.ctx.sql.query<{ state: string }>(`SELECT state FROM budget_review_periods WHERE id = $1`, [id])).rows[0]
      .state;
  const usedAt = async (challengeId: string): Promise<Date | null> =>
    (
      await h.ctx.sql.query<{ used_at: Date }>(`SELECT used_at FROM confirmation_uses WHERE challenge_id = $1`, [
        challengeId,
      ])
    ).rows[0]?.used_at ?? null;
  /** A period of a month that is no quarter, as they were closed before only quarters were reviewed: it is signed with a code the same way. */
  const monthClosedBefore = (month: number) => {
    const repo = h.ctx.app.get(BudgetReviewRepo, { strict: false });

    return h.ctx.app.get(TransactionRunner, { strict: false }).run((tx) =>
      repo.insert(
        tx,
        {
          organizationId: h.seed.organizationId,
          year: year(),
          month,
          kind: 'MONTH',
          currency: h.reporting,
          snapshotByEmployeeId: h.finance.employeeId,
          snapshotAt: new Date(),
          companySpentMinor: 0n,
          sharedPoolUnallocatedMinor: 0n,
          sharedPoolReserveMinor: null,
          annualCeilingMinor: null,
        },
        [],
      ),
    );
  };
  const noticesOf = async (code: string): Promise<NoticeRow[]> =>
    (
      await h.ctx.sql.query<NoticeRow>(
        `SELECT recipient_employee_id, params, event_key FROM in_app_notifications WHERE code = $1 ORDER BY event_key`,
        [code],
      )
    ).rows;
  const reminders = () => h.ctx.app.get(BudgetReviewReminderService, { strict: false });

  beforeAll(async () => {
    const redis = await withRedisPrefix();
    redisCleanup = () => redis.cleanup();
    const settings = redisTestSettings(redis.prefix);
    await h.start({
      env: {
        CONFIRMATION_CODE_STORE: 'redis',
        REDIS_HOST: settings.host,
        REDIS_PORT: String(settings.port),
        REDIS_USERNAME: settings.username,
        REDIS_PASSWORD: settings.password,
        REDIS_TLS: String(settings.tls),
        REDIS_KEY_PREFIX: settings.keyPrefix,
      },
    });
    await h.withApprover();
    a = await h.departmentWithHead('P-RV1S');
    await h.budgetFor(a, { total: 300 * M, reserve: 30 * M });
    // After the year: every month of it has ended, and the heads named today are heads on that day.
    pretendBusinessToday(h.ctx.app, `${afterYear()}-01-10`);
  }, 300000);

  afterAll(async () => {
    jest.restoreAllMocks();
    await h.stop();
    await redisCleanup?.();
  });

  it('Finance signs a period: who, when and the note are kept, the period is signed for good, and the spending approver is told how many Cost Centers have each light', async () => {
    const month = await closed(3);
    const confirmation = await reviewSigningFields(h, month.id);

    const signed = h.dataOf<PeriodWire>(
      await signing(month.id, h.finance, { note: 'Reviewed on the figures', ...confirmation }).expect(200),
    );

    expect(signed).toMatchObject({
      state: 'SIGNED',
      note: 'Reviewed on the figures',
      signedBy: { employeeId: h.finance.employeeId },
    });
    expect(signed.signedAt).not.toBeNull();
    const told = (await noticesOf('BUDGET_REVIEW_SUMMARY')).filter((row) => row.params.periodId === month.id);
    expect(told).toHaveLength(1);
    expect(told[0].recipient_employee_id).toBe(h.deciderOf().employeeId);
    expect(told[0].params).toMatchObject({ year: year(), month: 3, kind: 'QUARTER' });
    expect(
      Number(told[0].params.greenCount) +
        Number(told[0].params.yellowCount) +
        Number(told[0].params.redCount) +
        Number(told[0].params.underCount),
    ).toBe(Object.values(month.lightCounts).reduce((sum, count) => sum + count, 0));
    expect(Object.keys(told[0].params).join(' ')).not.toMatch(/amount|budget|remaining/i);
    const audit = await h.ctx.sql.query<{ after: Record<string, unknown> }>(
      `SELECT after FROM audit_events WHERE action = 'BUDGET_REVIEW.PERIOD_SIGNED' AND resource_id = $1`,
      [month.id],
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0].after).toMatchObject({ state: 'SIGNED', challengeId: confirmation.challengeId });
    expect(String(audit.rows[0].after.verifiedEmail)).toContain('***@');
    expect(await usedAt(confirmation.challengeId)).not.toBeNull();
  });

  it('AC-5: a wrong code signs nothing and its attempt is kept; the right one signs once, and a signed period asks for no other code', async () => {
    const month = await closed(6);
    const confirmation = await reviewSigningFields(h, month.id);
    const wrong = confirmation.code === '000000' ? '000001' : '000000';

    const refused = await signing(month.id, h.finance, { ...confirmation, code: wrong }).expect(422);

    expect(errorOf(refused)).toMatchObject({ code: 'CONFIRMATION.CODE_INVALID', details: { attemptsLeft: 4 } });
    expect(await stateOf(month.id)).toBe('AWAITING_EXPLANATIONS');
    const kept = await h.ctx.sql.query<{ attempts: number }>(
      `SELECT count(*)::int AS attempts FROM audit_events WHERE action = 'CONFIRMATION.CODE_REJECTED' AND resource_id = $1`,
      [confirmation.challengeId],
    );
    expect(kept.rows[0].attempts).toBe(1);
    const notAccepted = await signing(month.id, h.finance, { ...confirmation, statementAccepted: false }).expect(422);
    expect(errorOf(notAccepted).code).toBe('CONFIRMATION.STATEMENT_NOT_ACCEPTED');

    const first = h.dataOf<PeriodWire>(await signing(month.id, h.finance, confirmation).expect(200));
    const again = await signing(month.id, h.finance, { note: 'Again', ...confirmation }).expect(422);

    expect(errorOf(again).code).toBe('CONFIRMATION.CODE_EXPIRED');
    expect(errorOf(await askingCode(month.id).expect(409)).code).toBe('BUDGET_REVIEW.ALREADY_SIGNED');
    const row = await h.ctx.sql.query<{ note: string | null; signed_at: Date }>(
      `SELECT note, signed_at FROM budget_review_periods WHERE id = $1`,
      [month.id],
    );
    expect(row.rows[0].note).toBeNull();
    expect(row.rows[0].signed_at.toISOString()).toBe(first.signedAt);
    expect((await noticesOf('BUDGET_REVIEW_SUMMARY')).filter((one) => one.params.periodId === month.id)).toHaveLength(
      1,
    );
  });

  it('QĐ-111ae, AC-5: only Finance signs, an id that is not a period is a 404, and the code of one period signs no other', async () => {
    const month = await closed(9);
    const unknown = '00000000-0000-4000-8000-000000000000';

    for (const account of [h.deciderOf(), a.head.account]) {
      await askingCode(month.id, account).expect(403);
      await signing(month.id, account).expect(403);
    }
    expect(errorOf(await askingCode(unknown).expect(404)).code).toBe('BUDGET_REVIEW.NOT_FOUND');
    const confirmation = await reviewSigningFields(h, month.id);
    expect(errorOf(await signing(unknown, h.finance, confirmation).expect(404)).code).toBe('BUDGET_REVIEW.NOT_FOUND');
    const june = await h.ctx.sql.query<{ id: string }>(
      `SELECT id FROM budget_review_periods WHERE year = $1 AND month = 6`,
      [year()],
    );
    const other = await signing(june.rows[0].id, h.finance, confirmation).expect(422);
    expect(errorOf(other).code).toBe('CONFIRMATION.SUBJECT_MISMATCH');
    expect(await stateOf(month.id)).toBe('AWAITING_EXPLANATIONS');

    expect(h.dataOf<PeriodWire>(await signing(month.id, h.finance, confirmation).expect(200)).kind).toBe('QUARTER');
  });

  it('a month closed before is signed with a code the same way; a period signed in between is a 409 and the code is not used up', async () => {
    const april = await monthClosedBefore(4);
    const signed = await signing(april.id, h.finance, await reviewSigningFields(h, april.id)).expect(200);
    expect(h.dataOf<PeriodWire>(signed)).toMatchObject({ kind: 'MONTH', state: 'SIGNED' });

    const may = await monthClosedBefore(5);
    const confirmation = await reviewSigningFields(h, may.id);
    const repo = h.ctx.app.get(BudgetReviewRepo, { strict: false });
    await h.ctx.app
      .get(TransactionRunner, { strict: false })
      .run((tx) => repo.sign(tx, may.id, { employeeId: h.finance.employeeId, at: new Date(), note: null }));

    const late = await signing(may.id, h.finance, confirmation).expect(409);

    expect(errorOf(late).code).toBe('BUDGET_REVIEW.ALREADY_SIGNED');
    expect(await usedAt(confirmation.challengeId)).toBeNull();
  });

  /** The fifth working day of the month, the day the quarter before it is asked for. */
  const fifthWorkingDayOf = async (first: string): Promise<string> =>
    nthWorkingDayFrom(
      first,
      5,
      await h.ctx.app
        .get(OperatingParametersApi, { strict: false })
        .getNonWorkingDates(first, `${first.slice(0, 8)}28`),
    );
  const dueOf = async (reviewed: number): Promise<NoticeRow[]> =>
    (await noticesOf('BUDGET_REVIEW_DUE')).filter((row) => row.params.year === reviewed);

  it('AC-4: asks Finance for the quarter on the fifth working day after it, once, not on another day, not after another month, and not when the quarter is closed', async () => {
    const april = await fifthWorkingDayOf(`${afterYear()}-04-01`);

    pretendBusinessToday(h.ctx.app, addDays(april, -1));
    await reminders().noticeDue(new Date());
    // The fifth working day of February comes after a month that closes no quarter.
    pretendBusinessToday(h.ctx.app, await fifthWorkingDayOf(`${afterYear()}-02-01`));
    await reminders().noticeDue(new Date());
    expect(await dueOf(h.year + 1)).toEqual([]);

    pretendBusinessToday(h.ctx.app, april);
    await reminders().noticeDue(new Date());
    await reminders().noticeDue(new Date());
    const asked = await dueOf(h.year + 1);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({
      recipient_employee_id: h.finance.employeeId,
      params: { year: h.year + 1, month: 3 },
    });

    // September of the year was closed and signed above: Finance is not asked for it.
    pretendBusinessToday(h.ctx.app, await fifthWorkingDayOf(`${year()}-10-01`));
    await reminders().noticeDue(new Date());
    expect(await dueOf(h.year)).toEqual([]);
  });

  it('AC-4: the head of today of a Cost Center with a budget of the year is asked to review it once a quarter, whatever Finance closed', async () => {
    // The head was named when the test began: they joined and took the department long before, so they head it on the day of the notice.
    await h.ctx.sql.query(`UPDATE employees SET hire_date = '2020-01-01' WHERE id = $1`, [a.head.employeeId]);
    await h.ctx.sql.query(`UPDATE employee_placements SET valid_from = '2020-01-01' WHERE employee_id = $1`, [
      a.head.employeeId,
    ]);
    await h.ctx.sql.query(`UPDATE department_head_periods SET valid_from = '2020-01-01' WHERE department_id = $1`, [
      a.department.id,
    ]);
    pretendBusinessToday(h.ctx.app, await fifthWorkingDayOf(`${year()}-07-01`));

    await reminders().noticeDue(new Date());
    await reminders().noticeDue(new Date());

    const asked = (await noticesOf('BUDGET_QUARTER_REVIEW_HEAD')).filter(
      (row) => row.recipient_employee_id === a.head.employeeId && row.params.month === 6,
    );
    expect(asked).toHaveLength(1);
    expect(asked[0].params).toEqual({ costCenterId: a.department.unitId, year: year(), month: 6 });
    expect(asked[0].event_key).toBe(`budgetQuarterReviewHead:${a.department.unitId}:${year()}-06`);
  });

  it('QĐ-104i: warns Finance once for each month the line of the shared pool is above its reserve, and never when it is not or there is no reserve', async () => {
    const watch = h.ctx.app.get(BudgetReviewPoolWatchService, { strict: false });
    const runner = h.ctx.app.get(TransactionRunner, { strict: false });
    const over: SharedPoolFigures = {
      unallocatedMinor: 6_000_000n,
      reserveMinor: 5_000_000n,
      annualCeilingMinor: null,
      overReserve: true,
    };
    const tell = (month: number, figures: SharedPoolFigures) =>
      runner.run((tx) => watch.tellFinance(tx, h.seed.organizationId, h.year, month, figures));

    expect(await tell(8, over)).toBe(true);
    expect(await tell(8, over)).toBe(false);
    expect(await tell(9, over)).toBe(true);
    expect(await tell(10, { ...over, unallocatedMinor: 5_000_000n, overReserve: false })).toBe(false);
    expect(await tell(11, { ...over, reserveMinor: null, overReserve: null })).toBe(false);
    const warned = (await noticesOf('BUDGET_SHARED_POOL_OVER_RESERVE')).filter((row) => row.params.year === h.year);
    expect(warned.map((row) => [row.recipient_employee_id, row.params.month])).toEqual([
      [h.finance.employeeId, 8],
      [h.finance.employeeId, 9],
    ]);
  });
});
