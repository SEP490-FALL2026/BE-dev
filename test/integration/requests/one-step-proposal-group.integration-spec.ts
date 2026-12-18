import { GroupHarness } from '../../support/group-harness';
import type { AccessRequestWire } from '../../support/request-harness';
const h = new GroupHarness();
describe('BR-MF1-02: group requests', () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);
  afterAll(async () => h.stop());
  it('QĐ-110i: a paid member group without a head waits at the need step with unconfirmed lines, and goes to the head who is named', async () => {
    const u = await h.departmentWithHead('P-GRPONE');
    await h.budgetFor(u, { total: 1_000_000_000 });
    const plan = await h.planOf(await h.subscription(100));
    const people = [u.member, await h.colleague(u)];
    const newHead = await h.colleague(u);
    await h.ctx.sql.query(`DELETE FROM department_head_periods WHERE department_id=$1`, [u.department.id]);
    const response = await h.submitGroup(h.groupBody(plan, people), u.member.account).expect(201);
    const sent = h.dataOf<{ request: AccessRequestWire }>(response).request;
    expect(sent.routing).toEqual({ mode: 'VIA_HEAD', oneStepReason: null });
    expect(sent.state).toBe('WAITING_CONTROLLED');
    expect(sent.needStep).toMatchObject({ state: 'WAITING', assignee: null, waitingReason: 'NO_DEPARTMENT_HEAD' });
    const lines = h.dataOf<{ items: Array<{ state: string; needStep: { state: string } }> }>(
      await h.linesOf(sent.id, u.member.account).expect(200),
    ).items;
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toMatchObject({ state: 'AWAITING_NEED', needStep: { state: 'WAITING' } });
    // No one-step route and no spend decision exist for it yet: the spending approver has nothing to decide.
    expect((await h.ctx.sql.query(`SELECT 1 FROM approval_records WHERE request_id=$1`, [sent.id])).rows).toHaveLength(
      0,
    );

    await h.makeHead(u.department, newHead);

    expect((await h.needSteps(sent.id))[0]).toMatchObject({
      state: 'PENDING',
      assignee_employee_id: newHead.employeeId,
    });
    expect(await h.state(sent.id)).toBe('PENDING');
  });
  it('BR-MF1-02: head group stays VIA_HEAD and in the batch queue, with the current group bound', async () => {
    const u = await h.departmentWithHead('P-GRPHEAD');
    const other = await h.colleague(u);
    const plan = await h.plan('K2');
    const response = await h.submitGroup(h.groupBody(plan, [u.member, other]), u.head.account).expect(201);
    const sent = h.dataOf<{ request: AccessRequestWire }>(response).request;
    expect(sent.routing.mode).toBe('VIA_HEAD');
    expect(sent.state).toBe('AWAITING_SPEND_SUBMISSION');
    const queue = h.dataOf<{ items: Array<{ requestId: string }> }>(
      await h.spendQueue(u.head.account).expect(200),
    ).items;
    expect(queue.some((row) => row.requestId === sent.id)).toBe(true);
    const refused = await h.checkGroup(h.groupBody(plan, [u.head, u.member]), u.head.account).expect(200);
    expect(h.dataOf<{ lines: Array<{ employeeId: string; reason: string }> }>(refused).lines).toContainEqual(
      expect.objectContaining({ employeeId: u.head.employeeId, reason: 'HEAD_IN_GROUP' }),
    );
  });
});
