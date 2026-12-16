import { Client } from 'pg';
import request from 'supertest';
import { adjustmentCalls } from '../../support/adjustment-calls';
import type { ApiAccount } from '../../support/api-accounts';
import { buildAskForm, withAskFormFile } from '../../support/budget-ask-form';
import { InvoiceHarness } from '../../support/invoice-harness';
import { waitForLockWaiters } from '../../support/lock-wait';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const M = 1_000_000;
const c = adjustmentCalls(h);

interface RequestWire {
  id: string;
  direction: string;
  state: string;
  adjustmentId: string | null;
  declineReason: string | null;
  costCenter: { id: string };
  counterpartCostCenter: { id: string } | null;
}

/**
 * A head proposes a transfer either way and Finance declines it or makes it (budget-review-v2 R2, AC-10, O-4): what a head may send, for which Cost Center, and what a Cost
 * Center with no budget of the year may ask for. A transfer made from a request is proved in `budget-transfer.integration-spec.ts`.
 */
describe('the requests of the heads for a transfer of the budget (integration, real PostgreSQL)', () => {
  let mine: Unit;
  let other: Unit;
  let empty: Unit;
  let drafting: Unit;
  let preparing: Unit;

  const send = (unit: Unit, body: Record<string, unknown> = {}, account: ApiAccount = unit.head.account) => {
    const payload = {
      year: h.year,
      costCenterId: unit.department.unitId,
      direction: 'ASK',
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
  const give = (from: Unit, to: Unit) =>
    send(from, { direction: 'GIVE', counterpartCostCenterId: to.department.unitId });
  const decline = (id: string) =>
    request(h.server())
      .post(`/api/v1/budget-adjustment-requests/${id}/decline`)
      .set(h.as(h.finance))
      .send({ reason: 'Chưa cần chuyển' });
  const list = async (account: ApiAccount, query: Record<string, string | number> = {}) =>
    h.dataOf<{ items: RequestWire[] }>(
      await request(h.server())
        .get('/api/v1/budget-adjustment-requests')
        .query({ year: h.year, pageSize: 100, ...query })
        .set(h.as(account))
        .expect(200),
    ).items;
  const sent = async (response: request.Test) => h.dataOf<RequestWire>(await response.expect(201));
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
    drafting = await h.departmentWithHead('P-ARQ-D');
    preparing = await h.departmentWithHead('P-ARQ-P');
    await h.budgetFor(mine, { total: 100 * M });
    await h.budgetFor(other, { total: 100 * M });
    await h.budgetProposed(preparing.head, preparing.department.unitId, 30 * M, h.year);
    await h.ctx.sql.query(
      `INSERT INTO budget_versions (id, organization_id, cost_center_id, year, number, kind, state, origin, base_minor, reserve_minor, total_minor,
          currency, created_by_employee_id)
       VALUES (gen_random_uuid(), $1, $2, $3, 1, 'INITIAL', 'DRAFT', 'BASELINE_NO_PROPOSAL'::"BudgetVersionOrigin", 1000000, 0, 1000000, 'VND', $4)`,
      [h.seed.organizationId, drafting.department.unitId, h.year, h.finance.employeeId],
    );
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('AC-10: a head sends a GIVE of their own Cost Center and Finance is told; another Cost Center is 403, a second one that waits 409, a cycle that takes proposals 409', async () => {
    const foreign = await send(mine, { costCenterId: other.department.unitId }).expect(403);
    expect(c.code(foreign)).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD');
    const missing = await send(mine, { direction: 'GIVE' }).expect(422);
    expect(c.code(missing)).toBe('VALIDATION_ERROR');
    expect((missing.body as { error: { details: { issues: { path: string }[] } } }).error.details.issues).toEqual([
      expect.objectContaining({ path: 'counterpartCostCenterId' }),
    ]);
    expect(
      c.code(
        await send(mine, { direction: 'GIVE', counterpartCostCenterId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11' }).expect(
          404,
        ),
      ),
    ).toBe('BUDGET.COST_CENTER_NOT_FOUND');
    await h.reopenedCycle();
    try {
      expect(c.code(await give(mine, other).expect(409))).toBe('BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED');
    } finally {
      await h.lockedCycle();
    }

    const waiting = await sent(give(mine, other));

    expect(waiting).toMatchObject({
      direction: 'GIVE',
      state: 'SUBMITTED',
      costCenter: { id: mine.department.unitId },
      counterpartCostCenter: { id: other.department.unitId },
    });
    expect(await noticesOf('BUDGET_ADJUSTMENT_REQUEST_SUBMITTED', waiting.id)).toEqual([
      expect.objectContaining({ recipient_employee_id: h.finance.employeeId }),
    ]);
    const second = await send(mine).expect(409);
    expect(c.code(second)).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    expect(c.details(second)).toEqual({ requestId: waiting.id });
    expect((await list(other.head.account)).map((item) => item.id)).not.toContain(waiting.id);
    expect((await list(mine.head.account)).map((item) => item.id)).toContain(waiting.id);
    expect((await list(h.finance, { direction: 'ASK' })).map((item) => item.id)).not.toContain(waiting.id);
    expect((await list(h.finance, { direction: 'GIVE' })).map((item) => item.id)).toContain(waiting.id);
  });

  it('Finance declines a request that waits and the head is told; a second refusal is 409 NOT_OPEN, an unknown id 404; the Cost Center can then send another', async () => {
    const [waiting] = await list(mine.head.account, { state: 'SUBMITTED' });

    expect(h.dataOf<RequestWire>(await decline(waiting.id).expect(200))).toMatchObject({
      state: 'DECLINED',
      declineReason: 'Chưa cần chuyển',
      adjustmentId: null,
    });
    expect(await noticesOf('BUDGET_ADJUSTMENT_REQUEST_ANSWERED', waiting.id)).toEqual([
      expect.objectContaining({
        recipient_employee_id: mine.head.account.employeeId,
        params: expect.objectContaining({ answer: 'DECLINED', direction: 'GIVE' }) as unknown,
      }),
    ]);
    const again = await decline(waiting.id).expect(409);
    expect(c.code(again)).toBe('BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN');
    expect(c.details(again)).toEqual({ state: 'DECLINED' });
    expect(c.code(await decline('3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11').expect(404))).toBe(
      'BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND',
    );
    await sent(send(mine));
  });

  it('O-4: a Cost Center with no budget of the year may ASK, but not GIVE; one whose version is being decided or whose BM-10 waits may not ASK yet', async () => {
    expect(c.code(await give(empty, other).expect(422))).toBe('BUDGET_ADJUSTMENT.NO_BUDGET');
    expect(c.code(await send(drafting).expect(409))).toBe('BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT');
    expect(c.code(await send(preparing).expect(409))).toBe('BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION');

    expect(await sent(send(empty))).toMatchObject({
      direction: 'ASK',
      state: 'SUBMITTED',
      counterpartCostCenter: null,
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
    const prebuilt = [
      await buildAskForm(h, { account: other.head.account, amountMinor: BigInt(4 * M), includePdf: false }),
      await buildAskForm(h, { account: other.head.account, amountMinor: BigInt(4 * M), includePdf: false }),
    ];
    const answers = await behindTheLock('SELECT id FROM budget_cycles WHERE year = $1 FOR UPDATE', [h.year], () =>
      prebuilt.map((files) =>
        request(h.server())
          .post('/api/v1/budget-adjustment-requests')
          .set(h.as(other.head.account))
          .send({
            year: h.year,
            costCenterId: other.department.unitId,
            direction: 'ASK',
            amount: h.money(4 * M),
            reason: 'Gia hạn giữa năm',
            attachmentIds: files.attachmentIds,
            formAttachmentId: files.formAttachmentId,
          })
          .then((response) => response),
      ),
    );

    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(c.code(answers.find((answer) => answer.status === 409)!)).toBe('BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS');
    const waiting = await h.ctx.sql.query(
      `SELECT id FROM budget_adjustment_requests WHERE cost_center_id = $1 AND state = 'SUBMITTED'`,
      [other.department.unitId],
    );
    expect(waiting.rows).toHaveLength(1);
  });
});
