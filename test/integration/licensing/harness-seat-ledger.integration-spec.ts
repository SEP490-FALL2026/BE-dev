import { ProvisioningHarness } from '../../support/provisioning-harness';
import { changeSeatsViaLedger } from '../../support/seat-ledger-calls';

describe('seat quantity fixtures use the active ledger (integration, real PostgreSQL)', () => {
  const h = new ProvisioningHarness();
  beforeAll(async () => {
    await h.start();
  }, 240000);
  afterAll(async () => {
    await h.stop();
  });

  it('changes a single live line through corrections and returns the real subscription view', async () => {
    const id = await h.subscription(5);
    const grown = await changeSeatsViaLedger(h, id, 7, h.it1);
    const reduced = await changeSeatsViaLedger(h, id, 6, h.it1);
    expect(grown.status).toBe(200);
    expect(h.dataOf<{ purchasedQuantity: number }>(grown).purchasedQuantity).toBe(7);
    expect(reduced.status).toBe(200);
    expect(h.dataOf<{ purchasedQuantity: number }>(reduced).purchasedQuantity).toBe(6);
  });

  it('does not write a correction when the quantity is already right', async () => {
    const id = await h.subscription(5);
    const before = await h.subscriptionVersionOf(id);
    const response = await changeSeatsViaLedger(h, id, 5, h.it1);
    expect(response.status).toBe(200);
    expect(await h.subscriptionVersionOf(id)).toBe(before);
  });

  it('refuses an ambiguous or unopened ledger instead of activating a draft', async () => {
    const id = await h.draftSubscription();
    await expect(changeSeatsViaLedger(h, id, 5, h.it1)).rejects.toThrow('one active ledger line');
  });
});
