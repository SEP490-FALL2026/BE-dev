import request from 'supertest';
import { BudgetFactsRepo } from '../../../src/modules/budgets/budget/budget-facts.repo';
import type { IssuedConfirmation } from '../../../src/modules/identity-access/public/confirmation.types';
import { adjustmentCalls } from '../../support/adjustment-calls';
import { withAskFormFile } from '../../support/budget-ask-form';
import { confirmationBody, decryptConfirmationCode } from '../../support/confirmation-challenge';
import { InvoiceHarness } from '../../support/invoice-harness';
import type { Unit } from '../../support/spend-harness';

const h = new InvoiceHarness();
const calls = adjustmentCalls(h);
const M = 1_000_000;

describe('Finance answers an ASK from the shared reserve (R11)', () => {
  let engineering: Unit;
  let design: Unit;
  let sequence = 0;

  const setup = async (yearOffset: number, reserveMillions: number) => {
    const year = h.year + yearOffset;
    await h.openedCycle(year);
    await h.budgetFor(engineering, { year, total: 100 * M });
    await h.budgetFor(design, { year, total: 100 * M });
    await h.lockedCycle(year);
    const deposit = {
      year,
      kind: 'TO_SHARED_POOL',
      fromCostCenterId: design.department.unitId,
      amount: h.money(reserveMillions * M),
      reason: 'Fund the reserve for this case',
    };
    await calls.made(calls.confirm(await calls.coded(deposit)));
    return year;
  };
  const submit = async (year: number, unit: Unit, direction: 'ASK' | 'GIVE') => {
    const account = unit.head.account;
    const payload = {
      year,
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
  const changeRole = (appUserId: string, role: 'EMPLOYEE' | 'FINANCE') =>
    request(h.server())
      .put(`/api/v1/app-users/${appUserId}/role`)
      .set('Authorization', `Bearer ${h.admin}`)
      .send({ role })
      .expect(200);
  const payloadOf = (year: number, id: string) => ({
    year,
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
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-53 answers the request using its email code, moves both balances and notifies the head', async () => {
    const year = await setup(0, 8);
    const id = await submit(year, engineering, 'ASK');
    const before = await calls.facts(engineering, year);
    const facts = h.ctx.app.get(BudgetFactsRepo);
    const beforePool = await facts.sharedPoolDeltaOfYear(h.seed.organizationId, year);

    const transfer = await calls.made(calls.confirm(await calls.coded(payloadOf(year, id))));
    expect(transfer).toMatchObject({ from: null, to: { id: engineering.department.unitId }, adjustmentRequestId: id });
    expect(await state(id)).toBe('TRANSFERRED');
    expect((await calls.facts(engineering, year))?.baseMinor).toBe((before?.baseMinor ?? 0n) + 5_000_000n);
    expect(await facts.sharedPoolDeltaOfYear(h.seed.organizationId, year)).toBe(beforePool - 5_000_000n);
    const notices = await h.ctx.sql.query<{ recipient_employee_id: string }>(
      "SELECT recipient_employee_id FROM in_app_notifications WHERE code = 'BUDGET_ADJUSTMENT_REQUEST_ANSWERED' AND params->>'adjustmentRequestId' = $1",
      [id],
    );
    expect(notices.rows).toContainEqual({ recipient_employee_id: engineering.head.employeeId });
  });

  it('VD-54 refuses to issue a code when the reserve is too small', async () => {
    const year = await setup(1, 3);
    const id = await submit(year, engineering, 'ASK');
    expect(await calls.refused(calls.challenge(payloadOf(year, id)))).toEqual([
      422,
      'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING',
    ]);
    expect(await state(id)).toBe('SUBMITTED');
  });

  it('VD-54b rechecks reserve on confirmation after another transfer withdraws from the pool', async () => {
    const year = await setup(2, 8);
    const employeeId = await h.member(design.department.code, 'B-POOL-FIN2', 'Finance');
    const otherFinance = await h.account('B-POOL-FIN2', employeeId);
    const id = await submit(year, engineering, 'ASK');
    const signed = await calls.coded(payloadOf(year, id));
    const withdrawal = {
      year,
      kind: 'FROM_SHARED_POOL',
      toCostCenterId: design.department.unitId,
      amount: h.money(5 * M),
      reason: 'A separate approved withdrawal',
    };
    // Finance is unique, and a new code for the same employee supersedes the original code.
    await changeRole(h.finance.appUserId, 'EMPLOYEE');
    try {
      await changeRole(otherFinance.appUserId, 'FINANCE');
      const sent = await request(h.server())
        .post('/api/v1/budget-adjustments/confirmation-challenges')
        .set(h.as(otherFinance))
        .send(withdrawal)
        .expect(201);
      const issued = h.dataOf<IssuedConfirmation>(sent);
      const code = await decryptConfirmationCode(h.ctx, issued.challengeId);
      await request(h.server())
        .post('/api/v1/budget-adjustments')
        .set(h.as(otherFinance))
        .send({ ...withdrawal, ...confirmationBody(issued, code) })
        .expect(201);
    } finally {
      await changeRole(otherFinance.appUserId, 'EMPLOYEE');
      await changeRole(h.finance.appUserId, 'FINANCE');
    }
    expect(await calls.refused(calls.confirm(signed))).toEqual([422, 'BUDGET_ADJUSTMENT.OVER_POOL_REMAINING']);
    expect(await state(id)).toBe('SUBMITTED');
  });

  it('VD-55/56 rejects GIVE for withdrawals and rejects request ids for deposits at both endpoints', async () => {
    const year = await setup(3, 8);
    const id = await submit(year, design, 'GIVE');
    expect(await calls.refused(calls.challenge(payloadOf(year, id)))).toEqual([
      422,
      'BUDGET_ADJUSTMENT_REQUEST.MISMATCH',
    ]);
    const deposit = {
      ...payloadOf(year, id),
      kind: 'TO_SHARED_POOL',
      fromCostCenterId: design.department.unitId,
      toCostCenterId: undefined,
    };
    expect(await calls.refused(calls.challenge(deposit))).toEqual([422, 'VALIDATION_ERROR']);
    expect(await calls.refused(calls.ask(deposit))).toEqual([422, 'VALIDATION_ERROR']);
  });

  it('VD-57 refuses a confirmed request declined after code issuance', async () => {
    const year = await setup(4, 8);
    const id = await submit(year, engineering, 'ASK');
    const signed = await calls.coded(payloadOf(year, id));
    await decline(id);
    expect(await calls.refused(calls.confirm(signed))).toEqual([409, 'BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN']);
    expect(await state(id)).toBe('DECLINED');
  });
});
