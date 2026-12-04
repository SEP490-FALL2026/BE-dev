import request from 'supertest';
import { BudgetFactsRepo } from '../../src/modules/budgets/budget/budget-facts.repo';
import type { IssuedConfirmation } from '../../src/modules/identity-access/public/confirmation.types';
import type { ApiAccount } from './api-accounts';
import { confirmationBody, decryptConfirmationCode } from './confirmation-challenge';
import type { SpendHarness, Unit } from './spend-harness';

/** An adjustment as the routes answer it. */
export interface AdjustmentWire {
  id: string;
  kind: string;
  state: string;
  amount: { amount: string };
  from: { id: string } | null;
  to: { id: string } | null;
  createdBy: { employeeId: string } | null;
  decidedBy: { employeeId: string } | null;
  decisionReason: string | null;
  transferReason: string | null;
  createdVersionId: string | null;
  adjustmentRequestId: string | null;
}

const M = 1_000_000;
/** Code fields that confirm nothing: what a body needs so that a refusal made before the code is read can be seen on the route that makes a transfer. */
const NO_CODE = {
  challengeId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11',
  code: '000000',
  statementVersion: 'BT-EXEC-1',
  statementAccepted: true,
};

/**
 * The calls a suite about the adjustments of the budget makes (`FIX-AD1`, budget-review-v2): Finance transfers with the code of the mail, the retired kinds and the retired
 * decision are asked for their refusal, and the figures it reads back: the effective budget of a Cost Center (`yearFacts`), what the Cost Centers hold together and the annual
 * ceiling, which a suite sets to leave a given part not allocated. A new code of Finance closes the one before it. No assertion lives here.
 */
export function adjustmentCalls(h: SpendHarness) {
  let asked = 0;
  /** A reason no call of the suite used: the codes are limited for each content. */
  const nextReason = () => `Điều chỉnh trong năm ${(asked += 1)}`;
  const post = (path: string, body: Record<string, unknown>): request.Test =>
    request(h.server()).post(`/api/v1/budget-adjustments${path}`).set(h.as(h.finance)).send(body);
  const challenge = (body: Record<string, unknown>) => post('/confirmation-challenges', body);
  const confirm = (body: Record<string, unknown>) => post('', body);
  /** The route that makes a transfer, with a code that confirms nothing: for the refusals that come before the code (the kind, the body). */
  const ask = (body: Record<string, unknown>) => confirm({ year: h.year, reason: nextReason(), ...NO_CODE, ...body });
  const supplement = (to: Unit, tr: number) =>
    ask({ kind: 'SUPPLEMENT', toCostCenterId: to.department.unitId, amount: h.money(tr * M) });
  const giveBack = (from: Unit, tr: number) =>
    ask({ kind: 'RETURN', fromCostCenterId: from.department.unitId, amount: h.money(tr * M) });
  const transferBody = (from: Unit, to: Unit, tr: number, extra: Record<string, unknown> = {}) => ({
    year: h.year,
    kind: 'TRANSFER',
    fromCostCenterId: from.department.unitId,
    toCostCenterId: to.department.unitId,
    amount: h.money(tr * M),
    reason: nextReason(),
    ...extra,
  });
  /** The body of a transfer with the code the challenge answered, read from the outbox. */
  const withCode = async (body: Record<string, unknown>, sent: request.Response) => {
    const issued = h.dataOf<IssuedConfirmation>(sent);

    return { ...body, ...confirmationBody(issued, await decryptConfirmationCode(h.ctx, issued.challengeId)) };
  };
  /** A code for this body, ready to make it later: the body with the four fields. Throws when the code is refused. */
  const coded = async (body: Record<string, unknown>) => {
    const sent = await challenge(body);
    if (sent.status !== 201) throw new Error(`transfer code: ${sent.status} ${JSON.stringify(sent.body)}`);

    return withCode(body, sent);
  };
  /** A transfer as Finance makes it: the code asked and read, then the transfer. The answer of the first of the two that refuses. */
  const make = async (body: Record<string, unknown>): Promise<request.Response> => {
    const sent = await challenge(body);

    return sent.status === 201 ? confirm(await withCode(body, sent)) : sent;
  };
  const transfer = (from: Unit, to: Unit, tr: number, extra: Record<string, unknown> = {}): Promise<request.Response> =>
    make(transferBody(from, to, tr, extra));
  const decide = (id: string, body: Record<string, unknown>, account: ApiAccount = h.deciderOf()): request.Test =>
    request(h.server()).post(`/api/v1/budget-adjustments/${id}/decision`).set(h.as(account)).send(body);
  const made = async (response: PromiseLike<request.Response>): Promise<AdjustmentWire> => {
    const done = await response;
    if (done.status !== 201) throw new Error(`transfer: ${done.status} ${JSON.stringify(done.body)}`);

    return h.dataOf<AdjustmentWire>(done);
  };
  const code = (response: { body: unknown }) => (response.body as { error: { code: string } }).error.code;
  const details = (response: { body: unknown }) =>
    (response.body as { error: { details: Record<string, string> } }).error.details;
  /** The status and the code of a refusal, to assert both at once. */
  const refused = async (response: PromiseLike<request.Response>) => {
    const done = await response;

    return [done.status, code(done)];
  };
  const facts = async (unit: Unit, year = h.year) =>
    (await h.ctx.app.get(BudgetFactsRepo, { strict: false }).yearFacts(unit.department.unitId, [year])).get(year);
  /** What the Cost Centers hold together, base and reserve with the adjustments. */
  const allocated = (year = h.year): Promise<bigint> =>
    h.ctx.app.get(BudgetFactsRepo, { strict: false }).allocatedOfYear(h.seed.organizationId, year);
  const ceilingOf = async (year = h.year): Promise<bigint> =>
    BigInt(
      (
        await h.ctx.sql.query<{ c: string }>(
          `SELECT annual_ceiling_minor::text AS c FROM budget_cycles WHERE year = $1`,
          [year],
        )
      ).rows[0].c,
    );
  /** The annual ceiling is what the Cost Centers hold and `leftTr` more; the reserve of the shared pool is nothing. */
  const ceilingLeaving = async (leftTr: number, year = h.year): Promise<void> => {
    await h.ctx.sql.query(`UPDATE budget_cycles SET annual_ceiling_minor = $2 WHERE year = $1`, [
      year,
      ((await allocated(year)) + BigInt(leftTr * M)).toString(),
    ]);
  };

  return {
    ask,
    supplement,
    giveBack,
    transferBody,
    challenge,
    confirm,
    coded,
    transfer,
    decide,
    made,
    code,
    details,
    refused,
    facts,
    allocated,
    ceilingOf,
    ceilingLeaving,
  };
}
