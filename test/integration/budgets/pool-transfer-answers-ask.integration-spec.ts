import request from 'supertest';
import { BudgetFactsRepo } from '../../../src/modules/budgets/budget/budget-facts.repo';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { withAskFormFile } from '../../support/budget-ask-form';
import { InvoiceHarness } from '../../support/invoice-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const calls = adjustmentCalls(h);
const M = 1_000_000;

describe('Finance answers an ASK from the shared reserve (R11)', () => {
  let engineering: Unit;
  let design: Unit;
  let sequence = 0;

  const reserve = async (millions: number) => {
    await h.ctx.sql.query('UPDATE budget_cycles SET shared_pool_reserve_minor = $2 WHERE year = $1', [
      h.year,
      millions * M,
    ]);
  };
  const submit = async (unit: Unit, direction: 'ASK' | 'GIVE') => {
    const account = unit.head.account;
    const payload = {
      year: h.year,
      costCenterId: unit.department.unitId,
      direction,
      amount: h.money(5 * M),
      reason: 'Year-end budget need',
      ...(direction === 'GIVE' ? { counterpartCostCenterId: engineering.department.unitId } : {}),
    };
    const sent = withAskFormFile(
      request(h.server()).post('/api/v1/budget-adjustment-requests').set(h.as(account)).send(payload),
      h,
      account,
      payload,
    );
    return h.dataOf<{ id: string }>(await sent.expect(201)).id;
  };
  const state = async (id: string) =>
    (await h.ctx.sql.query<{ state: string }>('SELECT state FROM budget_adjustment_requests WHERE id = $1', [id]))
      .rows[0].state;
  const decline = (id: string) =>
    request(h.server())
      .post(`/api/v1/budget-adjustment-requests/${id}/decline`)
      .set(h.as(h.finance))
      .send({ reason: 'Request closed before transfer' })
      .expect(200);
  const payloadOf = (id: string) => ({
    year: h.year,
    kind: 'FROM_SHARED_POOL',
    toCostCenterId: engineering.department.unitId,
    amount: h.money(5 * M),
    adjustmentRequestId: id,
    reason: `Pool request transfer ${++sequence}`,
  });

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    engineering = await h.departmentWithHead('B-POOL-ENG');
    design = await h.departmentWithHead('B-POOL-DES');
    await h.budgetFor(engineering, { total: 100 * M });
    await h.budgetFor(design, { total: 100 * M });
    await h.lockedCycle();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-53 answers the request using its email code, moves both balances and notifies the head', async () => {
    await reserve(8);
    const id = await submit(engineering, 'ASK');
    const before = await calls.facts(engineering);
    const facts = h.ctx.app.get(BudgetFactsRepo);
    const beforePool = await facts.sharedPoolDeltaOfYear(h.seed.organizationId, h.year);

    const transfer = await calls.made(calls.confirm(await calls.coded(payloadOf(id))));
    expect(transfer).toMatchObject({ from: null, to: { id: engineering.department.unitId }, adjustmentRequestId: id });
    expect(await state(id)).toBe('TRANSFERRED');
    expect((await calls.facts(engineering))?.baseMinor).toBe((before?.baseMinor ?? 0n) + 5_000_000n);
    expect(await facts.sharedPoolDeltaOfYear(h.seed.organizationId, h.year)).toBe(beforePool - 5_000_000n);
    const notices = await h.ctx.sql.query<{ recipient_employee_id: string }>(
      "SELECT recipient_employee_id FROM in_app_notifications WHERE code = 'BUDGET_ADJUSTMENT_REQUEST_ANSWERED' AND params->>'adjustmentRequestId' = $1",
      [id],
    );
    expect(notices.rows).toContainEqual({ recipient_employee_id: engineering.head.employeeId });
  });

  it('VD-54/54b checks reserve when issuing the code and checks it again on confirmation', async () => {
    const id = await submit(engineering, 'ASK');
    const payload = payloadOf(id);
    await reserve(8);
    expect(await calls.refused(calls.challenge(payload))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING']);
    await reserve(20);
    const signed = await calls.coded(payload);
    await reserve(8);
    expect(await calls.refused(calls.confirm(signed))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING']);
    expect(await state(id)).toBe('SUBMITTED');
    await decline(id);
  });

  it('VD-55/56 rejects GIVE for withdrawals and rejects request ids for deposits at both endpoints', async () => {
    const id = await submit(design, 'GIVE');
    expect(await calls.refused(calls.challenge(payloadOf(id)))).toEqual([422, 'BUDGET_ADJUSTMENT_REQUEST.MISMATCH']);
    const deposit = {
      ...payloadOf(id),
      kind: 'TO_SHARED_POOL',
      fromCostCenterId: design.department.unitId,
      toCostCenterId: undefined,
    };
    expect(await calls.refused(calls.challenge(deposit))).toEqual([422, 'VALIDATION_ERROR']);
    expect(await calls.refused(calls.ask(deposit))).toEqual([422, 'VALIDATION_ERROR']);
  });

  it('VD-57 refuses a confirmed request declined after code issuance', async () => {
    await reserve(20);
    const id = await submit(engineering, 'ASK');
    const signed = await calls.coded(payloadOf(id));
    await decline(id);
    expect(await calls.refused(calls.confirm(signed))).toEqual([409, 'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN']);
    expect(await state(id)).toBe('DECLINED');
  });
});
