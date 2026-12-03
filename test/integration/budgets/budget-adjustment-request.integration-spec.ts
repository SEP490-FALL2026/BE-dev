import { Client } from 'pg';
import request from 'supertest';
import { adjustmentCalls } from '../../support/adjustment-calls';
import type { ApiAccount } from '../../support/api-accounts';
import { InvoiceHarness } from '../../support/invoice-harness';
import { waitForLockWaiters } from '../../support/lock-wait';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const c = adjustmentCalls(h);

interface RequestWire {
  id: string;
  state: string;
  adjustmentId: string | null;
  declineReason: string | null;
  costCenter: { id: string };
}

/** budget-lite H3 (AC-11, AC-12): a head asks Finance to adjust the budget of their Cost Center; Finance makes an adjustment from the request or declines it. */
describe('the requests of the heads for an adjustment of the budget (integration, real PostgreSQL)', () => {
  let mine: Unit;
  let other: Unit;
  let empty: Unit;

  const send = (unit: Unit, body: Record<string, unknown> = {}, account: ApiAccount = unit.head.account) =>
    request(h.server())
      .post('/api/v1/budget-adjustment-requests')
      .set(h.as(account))
      .send({
        year: h.year,
        costCenterId: unit.department.unitId,
        kind: 'SUPPLEMENT',
        amount: h.money(18 * M),
        reason: 'Gia hạn giữa năm',
        ...body,
      });
  const decline = (id: string) =>
    request(h.server())
      .post(`/api/v1/budget-adjustment-requests/${id}/decline`)
      .set(h.as(h.finance))
      .send({ reason: 'Không còn phần chưa phân bổ' });
  const list = (account: ApiAccount) =>
    request(h.server()).get('/api/v1/budget-adjustment-requests').query({ year: h.year }).set(h.as(account));
  const sent = async (unit: Unit, body: Record<string, unknown> = {}) =>
    h.dataOf<RequestWire>(await send(unit, body).expect(201));
  const noticesOf = async (code: string, requestId: string) =>
    (
      await h.ctx.sql.query<{ recipient_employee_id: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id, params FROM in_app_notifications WHERE code = $1 AND params->>'adjustmentRequestId' = $2`,
        [code, requestId],
      )
    ).rows;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    mine = await h.departmentWithHead('P-ARQ-M');
    other = await h.departmentWithHead('P-ARQ-O');
    empty = await h.departmentWithHead('P-ARQ-E');
    await h.budgetFor(mine, { total: 100 * M });
    await h.budgetFor(other, { total: 100 * M });
    await h.lockedCycle();
    await c.ceilingLeaving(100);
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('AC-11: a head sends a request of their own Cost Center and Finance is told; another Cost Center is 403, a second one that waits 409, no budget 422, a cycle that takes proposals 409', async () => {
    const foreign = await send(mine, { costCenterId: other.department.unitId }).expect(403);
    expect(c.code(foreign)).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD');
    expect(c.code(await send(empty).expect(422))).toBe('BUDGET_ADJUSTMENT.NO_BUDGET');
    await h.reopenedCycle();
    try {
      expect(c.code(await send(mine).expect(409))).toBe('BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED');
    } finally {
      await h.lockedCycle();
    }

    const waiting = await sent(mine);

    expect(waiting).toMatchObject({ state: 'SUBMITTED', costCenter: { id: mine.department.unitId } });
    expect(await noticesOf('BUDGET_ADJUSTMENT_REQUEST_SUBMITTED', waiting.id)).toEqual([
      expect.objectContaining({ recipient_employee_id: h.finance.employeeId }),
    ]);
    const second = await send(mine).expect(409);
    expect(c.code(second)).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    expect(c.details(second)).toEqual({ requestId: waiting.id });
    const read = h.dataOf<{ items: RequestWire[] }>(await list(other.head.account).expect(200));
    expect(read.items.map((item) => item.id)).not.toContain(waiting.id);
    await decline(waiting.id).expect(200);
  });

  it('AC-12: Finance makes a supplement of 15 million from a request of 18 million; the request is answered and the head told; another Cost Center is 422, an answered request 409', async () => {
    const waiting = await sent(mine);
    const mismatch = await c
      .ask({
        kind: 'SUPPLEMENT',
        toCostCenterId: other.department.unitId,
        amount: h.money(15 * M),
        adjustmentRequestId: waiting.id,
      })
      .expect(422);
    expect(c.code(mismatch)).toBe('BUDGET_ADJUSTMENT_REQUEST.MISMATCH');
    expect(c.details(mismatch)).toEqual({ field: 'costCenterId' });

    const from = { kind: 'SUPPLEMENT', toCostCenterId: mine.department.unitId, amount: h.money(15 * M) };
    const made = h.dataOf<{ id: string; adjustmentRequestId: string | null }>(
      await c.ask({ ...from, adjustmentRequestId: waiting.id }).expect(201),
    );

    expect(made.adjustmentRequestId).toBe(waiting.id);
    const answered = h
      .dataOf<{ items: RequestWire[] }>(await list(h.finance).expect(200))
      .items.find((item) => item.id === waiting.id);
    expect(answered).toMatchObject({ state: 'ADJUSTMENT_CREATED', adjustmentId: made.id });
    expect(await noticesOf('BUDGET_ADJUSTMENT_REQUEST_ANSWERED', waiting.id)).toEqual([
      expect.objectContaining({
        recipient_employee_id: mine.head.account.employeeId,
        params: expect.objectContaining({ answer: 'ADJUSTMENT_CREATED', adjustmentId: made.id }) as unknown,
      }),
    ]);
    const again = await c.ask({ ...from, adjustmentRequestId: waiting.id }).expect(409);
    expect(c.code(again)).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN');
    expect(c.code(await decline(waiting.id).expect(409))).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN');

    const refused = await sent(mine, { kind: 'RETURN', amount: h.money(M) });
    expect(h.dataOf<RequestWire>(await decline(refused.id).expect(200))).toMatchObject({
      state: 'DECLINED',
      declineReason: 'Không còn phần chưa phân bổ',
      adjustmentId: null,
    });
  });

  /** Holds a row in a connection of its own until the `waiting` calls queue behind a lock, then lets them go: a deterministic race, never a sleep. */
  const behindTheLock = async <T>(hold: string, params: unknown[], waiting: () => Promise<T>[]): Promise<T[]> => {
    const holder = new Client({ connectionString: h.ctx.database.url });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(hold, params);
      const calls = waiting();
      await waitForLockWaiters(h.ctx.sql, calls.length);
      await holder.query('COMMIT');

      return await Promise.all(calls);
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await holder.end();
    }
  };

  it('two requests of one Cost Center sent at once take turns on the cycle: one waits, the other is 409 OPEN_EXISTS, no deadlock', async () => {
    const answers = await behindTheLock('SELECT id FROM budget_cycles WHERE year = $1 FOR UPDATE', [h.year], () =>
      [1, 2].map(() => send(other).then((response) => response)),
    );

    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(c.code(answers.find((answer) => answer.status === 409)!)).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    const waiting = await h.ctx.sql.query(
      `SELECT id FROM budget_adjustment_requests WHERE cost_center_id = $1 AND state = 'SUBMITTED'`,
      [other.department.unitId],
    );
    expect(waiting.rows).toHaveLength(1);
  });

  it('an adjustment made from a request and a refusal of it at once take turns on the request: one answers it, the other is 409 NOT_OPEN, no deadlock', async () => {
    const waiting = await sent(mine, { amount: h.money(M) });

    const answers = await behindTheLock(
      'SELECT id FROM budget_adjustment_requests WHERE id = $1 FOR UPDATE',
      [waiting.id],
      () => [
        c
          .ask({
            kind: 'SUPPLEMENT',
            toCostCenterId: mine.department.unitId,
            amount: h.money(M),
            adjustmentRequestId: waiting.id,
          })
          .then((response) => response),
        decline(waiting.id).then((response) => response),
      ],
    );

    expect(answers.filter((answer) => answer.status === 409).map((answer) => c.code(answer))).toEqual([
      'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN',
    ]);
    expect(answers.filter((answer) => answer.status < 300)).toHaveLength(1);
    const made = await h.ctx.sql.query<{ state: string; adjustments: number }>(
      `SELECT r.state, (SELECT count(*)::int FROM budget_adjustments a WHERE a.id = r.adjustment_id) AS adjustments
         FROM budget_adjustment_requests r WHERE r.id = $1`,
      [waiting.id],
    );
    expect(made.rows[0].adjustments).toBe(made.rows[0].state === 'ADJUSTMENT_CREATED' ? 1 : 0);
  });
});
