import request from 'supertest';
import { bodyOf } from '../../support/api-body';
import { approvedBudget } from '../../support/builders/budget.builder';
import { createCostCenter, createDepartment } from '../../support/builders/organization.builder';
import {
  buildTicketWorld,
  setTicketLinePrice,
  submitTicket,
  type TicketWorld,
} from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

const h = new SpendHarness();

interface ReplyRow {
  id: string;
  kind: string;
  returned_step_id: string | null;
  note: string;
  author_employee_id: string;
}

// W4-10 & W4-04
describe('head resubmission reply notes in spend batches and queue/batch item fields (integration, real PostgreSQL)', () => {
  let w: TicketWorld;
  let deptCounter = 0;

  beforeAll(async () => {
    await h.start();
    w = await buildTicketWorld(h, { budget: { baseMinor: 50_000_000n, reserveMinor: 0n } });
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const makeUnitWithBudget = async (baseMinor: bigint) => {
    deptCounter += 1;
    const dep = await createDepartment(h.ctx, h.admin, {
      code: `P-BR-${deptCounter}`,
      name: `Batch Reply ${deptCounter}`,
      itAdminEmployeeId: h.it1.employeeId,
    });
    const cc = await createCostCenter(h.ctx, h.finance.accessToken, {
      code: `CC-BR-${deptCounter}`,
      name: `Batch Reply CC ${deptCounter}`,
      kind: 'UNIT',
      departmentId: dep.id,
    });
    const unit = { ...dep, unitId: cc.id };
    const member = await h.staff(unit, `BRE-${deptCounter}`);
    const head = await h.staff(unit, `BRH-${deptCounter}`);
    await h.makeHead(unit, head);
    await h.setItAdminInCharge(unit, { employeeId: h.it1.employeeId, account: h.it1 });
    await approvedBudget(h.ctx, {
      headToken: head.account.accessToken,
      financeToken: h.finance.accessToken,
      deciderToken: w.c1.account.accessToken,
      proposal: { year: h.year, requestedAmount: { amount: baseMinor.toString() } },
      version: {
        base: { amount: baseMinor.toString() },
        reserve: { amount: '0' },
        reserveReason: 'Fixture budget for reply-note batch test',
      },
    });
    return { member, head };
  };

  const submitWithNotes = (
    requestIds: string[],
    account: typeof w.h1.account,
    replyNotes?: Array<{ requestId: string; note: string }>,
  ) =>
    request(h.server())
      .post('/api/v1/spend-batches')
      .set(h.as(account))
      .send({ requestIds, ...(replyNotes !== undefined ? { replyNotes } : {}) });

  const repliesOf = (requestId: string) =>
    h.ctx.sql
      .query<ReplyRow>(
        `SELECT id, kind::text, returned_step_id, note, author_employee_id
           FROM access_request_replies WHERE request_id = $1 ORDER BY created_at, id`,
        [requestId],
      )
      .then((res) => res.rows);

  const spendStepIdsOf = (requestId: string) =>
    h.ctx.sql
      .query<{ id: string }>(
        `SELECT id FROM access_request_steps WHERE request_id = $1 AND kind = 'SPEND_APPROVAL' ORDER BY sequence`,
        [requestId],
      )
      .then((res) => res.rows.map((row) => row.id));

  it('§7.10 A, B, C & §7.4: enforces reply note on C1 return, exposes replyNoteRequired & ticketRef in queue/batch items, and rejects outside replyNote', async () => {
    const { member, head } = await makeUnitWithBudget(20_000_000n);
    const {
      id: ticketId,
      items: [{ requestId: r1 }],
    } = await submitTicket(h, member, [h.form(w.plans.miro, { termMonths: 2 })]);
    const { id: r4 } = await h.sent(member, w.plans.notion, { termMonths: 2 });

    await h.decide(r1, { decision: 'APPROVE' }, head.account).expect(200);
    await h.decide(r4, { decision: 'APPROVE' }, head.account).expect(200);

    // Send r1 to C1, then C1 returns r1 to head.
    await submitWithNotes([r1], head.account).expect(201);
    const [returnedStepId] = await spendStepIdsOf(r1);
    await h.decideSpend(r1, { decision: 'RETURN', reason: 'Explain why Miro is needed' }, w.c1.account).expect(200);
    expect(await h.state(r1)).toBe('AWAITING_SPEND_SUBMISSION');

    // Queue shows replyNoteRequired = true and ticketRef for r1, and false/null for standalone r4.
    const queueBefore = h.dataOf<{
      items: Array<{
        requestId: string;
        replyNoteRequired: boolean;
        ticketRef: { id: string; position: number; itemCount: number } | null;
      }>;
    }>(await h.spendQueue(head.account, { pageSize: 100 }).expect(200)).items;
    expect(queueBefore.find((item) => item.requestId === r1)).toMatchObject({
      requestId: r1,
      replyNoteRequired: true,
      ticketRef: { id: ticketId, position: 1, itemCount: 1 },
    });
    expect(queueBefore.find((item) => item.requestId === r4)).toMatchObject({
      requestId: r4,
      replyNoteRequired: false,
      ticketRef: null,
    });

    // (C) Reply note for request outside batch -> 422 SPEND.REPLY_NOTE_NOT_IN_BATCH, no batch created.
    const batchCountBefore = await h.budgetRows('spend_batches');
    const outsideResp = await submitWithNotes([r4], head.account, [{ requestId: r1, note: 'Wrong batch' }]).expect(422);
    expect(bodyOf(outsideResp).error.code).toBe('SPEND.REPLY_NOTE_NOT_IN_BATCH');
    expect(await h.budgetRows('spend_batches')).toBe(batchCountBefore);

    // Validation boundaries (Trọng tâm 5)
    const blankNote = await submitWithNotes([r1], head.account, [{ requestId: r1, note: '   ' }]).expect(422);
    expect(bodyOf(blankNote).error.code).toBe('VALIDATION_ERROR');
    const longNote = await submitWithNotes([r1], head.account, [{ requestId: r1, note: 'a'.repeat(1001) }]).expect(422);
    expect(bodyOf(longNote).error.code).toBe('VALIDATION_ERROR');

    // (A) Submit [r1, r4] without replyNotes -> r1 STOPPED REPLY_NOTE_REQUIRED, r4 SENT_TO_APPROVER.
    const resA = h.dataOf<{
      batch: { id: string };
      results: Array<{ requestId: string; outcome: string; stopReason: string | null }>;
    }>(await submitWithNotes([r1, r4], head.account).expect(201));
    expect(resA.results).toEqual([
      { requestId: r1, outcome: 'STOPPED', stopReason: 'REPLY_NOTE_REQUIRED', reserveConfirmation: 'NOT_GIVEN' },
      { requestId: r4, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' },
    ]);
    expect(await repliesOf(r1)).toEqual([]);
    expect(await h.state(r1)).toBe('AWAITING_SPEND_SUBMISSION');
    expect(await h.state(r4)).toBe('AWAITING_SPEND_DECISION');

    // spendBatchItemList includes ticketRef for ticket items and null for standalone items.
    const batchItemsA = h.dataOf<{
      items: Array<{ requestId: string; ticketRef: { id: string; position: number; itemCount: number } | null }>;
    }>(await h.batchItems(resA.batch.id, head.account, { pageSize: 100 }).expect(200)).items;
    expect(batchItemsA).toMatchObject([
      { requestId: r1, ticketRef: { id: ticketId, position: 1, itemCount: 1 } },
      { requestId: r4, ticketRef: null },
    ]);

    // (B) Submit r1 with replyNote -> SENT_TO_APPROVER, 1 HEAD_RESUBMISSION reply linked to returnedStepId.
    const resB = h.dataOf<{
      results: Array<{ requestId: string; outcome: string; stopReason: string | null }>;
    }>(
      await submitWithNotes([r1], head.account, [{ requestId: r1, note: 'Used for design prototypes in Q3' }]).expect(
        201,
      ),
    );
    expect(resB.results).toEqual([
      { requestId: r1, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' },
    ]);
    expect(await repliesOf(r1)).toMatchObject([
      {
        kind: 'HEAD_RESUBMISSION',
        returned_step_id: returnedStepId,
        note: 'Used for design prototypes in Q3',
        author_employee_id: head.employeeId,
      },
    ]);
    expect(await h.state(r1)).toBe('AWAITING_SPEND_DECISION');
  });

  it('§7.10 D: system rechecked return (RECHECKED_RETURNED_TO_HEAD) does not require replyNote', async () => {
    const { member, head } = await makeUnitWithBudget(2_000_000n);
    const { id: rRecheck } = await h.sent(member, w.plans.miro, { termMonths: 3 });

    await h.decide(rRecheck, { decision: 'APPROVE' }, head.account).expect(200);
    await submitWithNotes([rRecheck], head.account).expect(201);

    // Raise Miro from 500k to 750k: three months exceed 2M, one month still fits.
    await setTicketLinePrice(h, w.plans.miro, '750000');
    try {
      const bounced = await h.decideSpend(rRecheck, { decision: 'APPROVE' }, w.c1.account).expect(409);
      expect(h.codeOf(bounced)).toBe('SPEND.RECHECKED_RETURNED_TO_HEAD');

      const queue = h.dataOf<{ items: Array<{ requestId: string; replyNoteRequired: boolean }> }>(
        await h.spendQueue(head.account, { pageSize: 100 }).expect(200),
      ).items;
      expect(queue.find((item) => item.requestId === rRecheck)).toMatchObject({ replyNoteRequired: false });

      // Shorten to one month and resubmit without reply notes.
      await h.addSupplement(rRecheck, { termMonths: 1, reason: 'Fit remaining budget' }, head.account).expect(201);
      const res = h.dataOf<{ results: Array<{ requestId: string; outcome: string }> }>(
        await submitWithNotes([rRecheck], head.account).expect(201),
      );
      expect(res.results).toEqual([expect.objectContaining({ requestId: rRecheck, outcome: 'SENT_TO_APPROVER' })]);
      expect(await repliesOf(rRecheck)).toEqual([]);
    } finally {
      await setTicketLinePrice(h, w.plans.miro, '500000');
    }
  });

  it('§7.10 E: does not insert reply when item is STOPPED by budget, then succeeds with one reply when budget fits', async () => {
    const { member, head } = await makeUnitWithBudget(2_500_000n);
    const { id: r1 } = await h.sent(member, w.plans.miro, { termMonths: 4 });
    const { id: rConsume } = await h.sent(member, w.plans.notion, { termMonths: 6 });

    await h.decide(r1, { decision: 'APPROVE' }, head.account).expect(200);
    await h.decide(rConsume, { decision: 'APPROVE' }, head.account).expect(200);
    await submitWithNotes([r1], head.account).expect(201);
    const [returnedStepId] = await spendStepIdsOf(r1);
    await h.decideSpend(r1, { decision: 'RETURN', reason: 'Need reply' }, w.c1.account).expect(200);

    // Consume 1.8M so remaining is 0.7M (< r1 2.0M).
    await submitWithNotes([rConsume], head.account).expect(201);
    await h.decideSpend(rConsume, { decision: 'APPROVE' }, w.c1.account).expect(200);

    // Attempt 1 with replyNote while over budget -> STOPPED OVER_RESERVE, NO reply inserted!
    const attempt1 = h.dataOf<{ results: Array<{ requestId: string; outcome: string; stopReason: string | null }> }>(
      await submitWithNotes([r1], head.account, [{ requestId: r1, note: 'Reply attempt 1' }]).expect(201),
    );
    expect(attempt1.results).toEqual([
      { requestId: r1, outcome: 'STOPPED', stopReason: 'OVER_RESERVE', reserveConfirmation: 'NOT_GIVEN' },
    ]);
    expect(await repliesOf(r1)).toEqual([]);

    // Queue still requires reply note.
    const queue = h.dataOf<{ items: Array<{ requestId: string; replyNoteRequired: boolean }> }>(
      await h.spendQueue(head.account, { pageSize: 100 }).expect(200),
    ).items;
    expect(queue.find((item) => item.requestId === r1)).toMatchObject({ replyNoteRequired: true });

    // Shorten r1 to 1 month (0.5M <= 0.7M) and resubmit WITH replyNote -> SENT_TO_APPROVER, 1 reply, no 500.
    await h.addSupplement(r1, { termMonths: 1, reason: 'Fit remaining 0.7M' }, head.account).expect(201);
    const attempt2 = h.dataOf<{ results: Array<{ requestId: string; outcome: string; stopReason: string | null }> }>(
      await submitWithNotes([r1], head.account, [{ requestId: r1, note: 'Reply attempt 2' }]).expect(201),
    );
    expect(attempt2.results).toEqual([
      { requestId: r1, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' },
    ]);
    expect(await repliesOf(r1)).toMatchObject([
      {
        kind: 'HEAD_RESUBMISSION',
        returned_step_id: returnedStepId,
        note: 'Reply attempt 2',
        author_employee_id: head.employeeId,
      },
    ]);
  });

  // D-10
  it('POST /spend-batches returns STOPPED/REPLY_NOTE_REQUIRED, persists the spend_batch_items row, and GET /spend-batches/{id}/items matches', async () => {
    const { id: r1 } = await h.sent(w.e1, w.plans.miro, { termMonths: 2 });

    await h.decide(r1, { decision: 'APPROVE' }, w.h1.account).expect(200);
    await submitWithNotes([r1], w.h1.account).expect(201);
    await h.decideSpend(r1, { decision: 'RETURN', reason: 'Missing spend justification' }, w.c1.account).expect(200);

    const submitted = h.dataOf<{
      batch: { id: string };
      results: Array<{ requestId: string; outcome: string; stopReason: string | null; reserveConfirmation: string }>;
    }>(await submitWithNotes([r1], w.h1.account).expect(201));

    expect(submitted.results).toEqual([
      { requestId: r1, outcome: 'STOPPED', stopReason: 'REPLY_NOTE_REQUIRED', reserveConfirmation: 'NOT_GIVEN' },
    ]);

    const persisted = await h.ctx.sql.query<{ request_id: string; outcome: string; stop_reason: string | null }>(
      `SELECT request_id, outcome::text, stop_reason FROM spend_batch_items WHERE batch_id = $1`,
      [submitted.batch.id],
    );
    expect(persisted.rows).toEqual([{ request_id: r1, outcome: 'STOPPED', stop_reason: 'REPLY_NOTE_REQUIRED' }]);

    const batchItems = h.dataOf<{
      items: Array<{ requestId: string; outcome: string; stopReason: string | null }>;
    }>(await h.batchItems(submitted.batch.id, w.h1.account, { pageSize: 100 }).expect(200)).items;
    expect(batchItems).toMatchObject([{ requestId: r1, outcome: 'STOPPED', stopReason: 'REPLY_NOTE_REQUIRED' }]);
  });
});
