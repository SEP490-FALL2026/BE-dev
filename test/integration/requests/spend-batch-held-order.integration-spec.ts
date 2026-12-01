import { SpendBatchRepo } from '../../../src/modules/requests/spend/spend-batch.repo';
import { buildTicketWorld, submitTicket } from '../../support/request-ticket-harness';
import { SpendHarness } from '../../support/spend-harness';

describe('held spend batch order', () => {
  const h = new SpendHarness();

  beforeAll(() => h.start(), 240_000);
  afterAll(() => h.stop());

  it('returns the requests held by the spend approver in ascending batch position', async () => {
    const world = await buildTicketWorld(h, { budget: { baseMinor: 10_000_000n, reserveMinor: 0n } });
    const {
      items: [{ requestId: first }, { requestId: second }],
    } = await submitTicket(h, world.e1, [h.form(world.plans.miro), h.form(world.plans.notion)]);
    await h.decide(first, { decision: 'APPROVE' }, world.h1.account).expect(200);
    await h.decide(second, { decision: 'APPROVE' }, world.h1.account).expect(200);
    const result = h.dataOf<{ batch: { id: string } }>(await h.sendOn([second, first], world.h1.account).expect(201));
    const { app } = h.ctx;
    const batchId = result.batch.id;

    const repo = app.get(SpendBatchRepo, { strict: false });
    await expect(repo.heldBy(batchId, world.c1.employeeId)).resolves.toEqual([second, first]);
  });
});
