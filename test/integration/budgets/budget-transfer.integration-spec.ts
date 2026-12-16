import { Client } from 'pg';
import request from 'supertest';
import { adjustmentCalls } from '../../support/adjustment-calls';
import type { ApiAccount } from '../../support/api-accounts';
import { withAskFormFile } from '../../support/budget-ask-form';
import { InvoiceHarness } from '../../support/invoice-harness';
import { waitForLockWaiters } from '../../support/lock-wait';
import { redisTestSettings, withRedisPrefix } from '../../support/redis-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const c = adjustmentCalls(h);

interface RequestWire {
  id: string;
  state: string;
  adjustmentId: string | null;
}

/**
 * Finance makes a transfer at once with the code of the mail (budget-review-v2 R3; AC-8, AC-9, AC-10): the floor and the subject of the code, what moves and who is told, the
 * code that is wrong, replayed or sent for another content, the version a Cost Center with no budget is given (R-48), and the transfer made from the request of a head,
 * either way (O-4: a Cost Center that had no budget asks to receive).
 */
describe('Finance transfers budget with a code by email (integration, real PostgreSQL)', () => {
  let eng: Unit;
  let des: Unit;
  let old: Unit;
  let fresh: Unit;
  let newcomer: Unit;
  let redisCleanup: (() => Promise<void>) | undefined;

  const send = (unit: Unit, body: Record<string, unknown>, account: ApiAccount = unit.head.account) => {
    const payload = {
      year: h.year,
      costCenterId: unit.department.unitId,
      amount: h.money(4 * M),
      reason: 'Gia hạn giữa năm',
      ...body,
    };

    return withAskFormFile(
      request(h.server()).post('/api/v1/budget-adjustment-requests').set(h.as(account)).send(payload),
      h,
      account,
      payload,
    );
  };
  const sent = async (unit: Unit, body: Record<string, unknown>) =>
    h.dataOf<RequestWire>(await send(unit, body).expect(201));
  const decline = (id: string) =>
    request(h.server())
      .post(`/api/v1/budget-adjustment-requests/${id}/decline`)
      .set(h.as(h.finance))
      .send({ reason: 'Chưa cần chuyển' });
  const requestRow = async (id: string) =>
    (
      await h.ctx.sql.query<{ state: string; adjustment_id: string | null }>(
        `SELECT state, adjustment_id FROM budget_adjustment_requests WHERE id = $1`,
        [id],
      )
    ).rows[0];
  const adjustmentCount = async () =>
    Number((await h.ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM budget_adjustments`)).rows[0].n);
  const noticesOf = async (code: string, key: string, id: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications WHERE code = $1 AND params->>$2 = $3`,
        [code, key, id],
      )
    ).rows;
  const challengeRow = async (id: unknown) => {
    const [used, rejected] = await Promise.all([
      h.ctx.sql.query<{ used_at: Date }>(`SELECT used_at FROM confirmation_uses WHERE challenge_id = $1`, [id]),
      h.ctx.sql.query<{ attempts: number }>(
        `SELECT count(*)::int AS attempts FROM audit_events WHERE action = 'CONFIRMATION.CODE_REJECTED' AND resource_id = $1`,
        [id],
      ),
    ]);
    return { attempts: rejected.rows[0].attempts, consumed_at: used.rows[0]?.used_at ?? null };
  };
  const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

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
    eng = await h.departmentWithHead('P-TR-ENG');
    des = await h.departmentWithHead('P-TR-DES');
    old = await h.departmentWithHead('P-TR-OLD');
    fresh = await h.departmentWithHead('P-TR-NEW');
    newcomer = await h.departmentWithHead('P-TR-ASK');
    // ENG: base 200 tr, 150 tr spent, so a forecast of 150 tr.
    await h.budgetFor(eng, { total: 200 * M, spent: 150 * M });
    await h.budgetFor(des, { total: 100 * M });
    await h.budgetFor(old, { total: 100 * M, spent: 40 * M });
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    await h.stop();
    await redisCleanup?.();
  });

  it('AC-8: 60 tr from ENG would leave it below its forecast (422, nothing changes); 40 tr with the code is approved at once, decided by Finance, the totals unchanged, and the spending approver and both heads are told', async () => {
    const [engBefore, desBefore, heldBefore, countBefore] = [
      await c.facts(eng),
      await c.facts(des),
      await c.allocated(),
      await adjustmentCount(),
    ];

    expect(await c.refused(c.transfer(eng, des, 60))).toEqual([422, 'BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR']);
    expect(await adjustmentCount()).toBe(countBefore);
    const ready = await c.coded(c.transferBody(eng, des, 40));
    const done = await c.made(c.confirm(ready));

    expect(done).toMatchObject({
      kind: 'TRANSFER',
      state: 'APPROVED',
      createdBy: { employeeId: h.finance.employeeId },
      decidedBy: { employeeId: h.finance.employeeId },
      createdVersionId: null,
      adjustmentRequestId: null,
    });
    expect((await c.facts(eng))?.baseMinor).toBe((engBefore?.baseMinor ?? 0n) - BigInt(40 * M));
    expect((await c.facts(des))?.baseMinor).toBe((desBefore?.baseMinor ?? 0n) + BigInt(40 * M));
    expect(await c.allocated()).toBe(heldBefore);
    const told = await noticesOf('BUDGET_ADJUSTMENT_TRANSFERRED', 'adjustmentId', done.id);
    expect(told.map((row) => row.recipient_employee_id).sort()).toEqual(
      [h.deciderOf().employeeId, eng.head.account.employeeId, des.head.account.employeeId].sort(),
    );
    const trail = await h.ctx.sql.query<{ after: Record<string, string> }>(
      `SELECT after FROM audit_events WHERE action = 'BUDGET_ADJUSTMENT.TRANSFERRED' AND resource_id = $1`,
      [done.id],
    );
    expect(trail.rows[0].after).toMatchObject({ state: 'APPROVED', challengeId: ready.challengeId });
    expect(trail.rows[0].after.verifiedEmail).toContain('***');
    expect((await challengeRow(ready.challengeId)).consumed_at).not.toBeNull();
    expect(await c.refused(c.confirm(ready))).toEqual([422, 'CONFIRMATION.CODE_EXPIRED']);
  });

  it('AC-8: a body whose amount changed after the code was sent is SUBJECT_MISMATCH and moves nothing; the code still makes the transfer it was sent for', async () => {
    const ready = await c.coded(c.transferBody(des, eng, 1));
    const countBefore = await adjustmentCount();

    expect(await c.refused(c.confirm({ ...ready, amount: h.money(2 * M) }))).toEqual([
      422,
      'CONFIRMATION.SUBJECT_MISMATCH',
    ]);

    expect(await adjustmentCount()).toBe(countBefore);
    await c.made(c.confirm(ready));
  });

  it('a wrong code is 422 with the attempts left, which are committed although nothing else is; an unaccepted statement is refused; the right code then makes the transfer', async () => {
    const ready = await c.coded(c.transferBody(des, eng, 1));
    const countBefore = await adjustmentCount();

    const refused = await c.confirm({ ...ready, code: wrong(ready.code) }).expect(422);

    expect(c.code(refused)).toBe('CONFIRMATION.CODE_INVALID');
    expect(c.details(refused)).toEqual({ attemptsLeft: 4 });
    expect(await challengeRow(ready.challengeId)).toMatchObject({ attempts: 1, consumed_at: null });
    expect(await c.refused(c.confirm({ ...ready, statementAccepted: false }))).toEqual([
      422,
      'CONFIRMATION.STATEMENT_NOT_ACCEPTED',
    ]);
    expect(await adjustmentCount()).toBe(countBefore);
    await c.made(c.confirm(ready));
  });

  it('AC-9: a Cost Center with no budget that receives is given the current version of origin ADJUSTMENT (R-48); a transfer for COST_CENTER_CHANGE never moves more than what is left', async () => {
    expect(await c.refused(c.transfer(old, fresh, 61, { transferReason: 'COST_CENTER_CHANGE' }))).toEqual([
      422,
      'BUDGET_ADJUSTMENT.OVER_REMAINING',
    ]);

    const done = await c.made(c.transfer(des, fresh, 3));

    const version = await h.ctx.sql.query<{ origin: string; state: string; base_minor: string }>(
      `SELECT origin::text, state::text, base_minor::text FROM budget_versions WHERE id = $1`,
      [done.createdVersionId],
    );
    expect(version.rows[0]).toEqual({ origin: 'ADJUSTMENT', state: 'APPROVED', base_minor: String(3 * M) });
  });

  it('AC-10: a transfer from a GIVE of ENG must give from ENG (422 MISMATCH); Finance picks the receiver and the amount; the request is TRANSFERRED, its head told, and it is answered once', async () => {
    const waiting = await sent(eng, { direction: 'GIVE', counterpartCostCenterId: des.department.unitId });
    const linked = { adjustmentRequestId: waiting.id };

    const mismatch = await c.transfer(des, eng, 1, linked);
    expect([mismatch.status, c.code(mismatch)]).toEqual([422, 'BUDGET_ADJUSTMENT_REQUEST.MISMATCH']);
    expect(c.details(mismatch)).toEqual({ field: 'fromCostCenterId' });

    const done = await c.made(c.transfer(eng, old, 5, linked));

    expect(done.adjustmentRequestId).toBe(waiting.id);
    expect(await requestRow(waiting.id)).toEqual({ state: 'TRANSFERRED', adjustment_id: done.id });
    expect(await noticesOf('BUDGET_ADJUSTMENT_REQUEST_ANSWERED', 'adjustmentRequestId', waiting.id)).toEqual([
      expect.objectContaining({
        recipient_employee_id: eng.head.account.employeeId,
        params: expect.objectContaining({ answer: 'TRANSFERRED', adjustmentId: done.id }) as unknown,
      }),
    ]);
    expect(await c.refused(c.transfer(eng, old, 1, linked))).toEqual([409, 'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN']);
    expect(await c.refused(decline(waiting.id))).toEqual([409, 'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN']);
    expect(
      await c.refused(c.transfer(eng, old, 1, { adjustmentRequestId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11' })),
    ).toEqual([404, 'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND']);
  });

  it('AC-10, O-4: a Cost Center with no budget asks to receive; the transfer Finance makes from it gives it the current version of origin ADJUSTMENT (R-48) and answers the request', async () => {
    expect(await c.facts(newcomer)).toBeUndefined();
    const waiting = await sent(newcomer, { direction: 'ASK' });

    const done = await c.made(c.transfer(eng, newcomer, 4, { adjustmentRequestId: waiting.id }));

    expect(done.createdVersionId).not.toBeNull();
    expect(await c.facts(newcomer)).toMatchObject({ baseMinor: BigInt(4 * M), versionBaseMinor: BigInt(4 * M) });
    expect(await requestRow(waiting.id)).toEqual({ state: 'TRANSFERRED', adjustment_id: done.id });
  });

  it('a transfer from a request and a refusal of it at once take turns on the request: one answers it, the other is 409 NOT_OPEN, no deadlock', async () => {
    const waiting = await sent(des, { direction: 'ASK', amount: h.money(M) });
    const ready = await c.coded(c.transferBody(old, des, 1, { adjustmentRequestId: waiting.id }));
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM budget_adjustment_requests WHERE id = $1 FOR UPDATE', [waiting.id]);
      const calls = [c.confirm(ready).then((response) => response), decline(waiting.id).then((response) => response)];
      await waitForLockWaiters(h.ctx.sql, calls.length);
      await holder.query('COMMIT');
      const answers = await Promise.all(calls);

      expect(answers.filter((answer) => answer.status === 409).map((answer) => c.code(answer))).toEqual([
        'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
      ]);
      expect(answers.filter((answer) => answer.status < 300)).toHaveLength(1);
      const row = await requestRow(waiting.id);
      expect(row.adjustment_id === null).toBe(row.state === 'DECLINED');
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }
  });
});
