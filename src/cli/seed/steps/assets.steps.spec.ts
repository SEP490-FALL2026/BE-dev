import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { ASSET_STEPS } from './assets.steps';

const step = ASSET_STEPS[0];

function context(stored: Record<string, number>) {
  const ids = emptyIds();
  for (const lot of fixture.lots) ids.lots.set(lot.key, `lot-${lot.key}`);
  const calls: { method: string; path: string; body: unknown }[] = [];
  const call = jest.fn((_email: string, method: string, path: string, body?: unknown) => {
    if (method === 'GET') {
      const key = path.split('licenseLotId=lot-')[1].split('&')[0];
      const items = Array.from({ length: stored[key] ?? 0 }, (_, index) => ({ id: `key-${index}` }));

      return Promise.resolve({ items, pagination: { totalPages: 1 } });
    }
    calls.push({ method, path, body });

    return Promise.resolve({});
  });
  const api = { call, signIn: jest.fn().mockResolvedValue(undefined) };

  return { ctx: { fixture, ids, mode: 'apply', demoPassword: 'x', api } as unknown as DemoRunContext, calls };
}

describe('the key stores of the lots of K4 licenses (W2-25, W3-24)', () => {
  it('imports the 8 Office keys with their cap of 30 activations, and none for the lot of the plan bound to an account', async () => {
    const { ctx, calls } = context({});

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    const body = (lot: string) =>
      calls.find((entry) => entry.path === `/license-lots/lot-${lot}/keys`)!.body as Record<string, unknown>;
    expect(body('m365-office-stock')).toMatchObject({ maxActivations: 30 });
    expect(body('m365-office-stock')).not.toHaveProperty('initialActivationsUsed');
    expect((body('m365-office-stock').keys as string[]).length).toBe(8);
    // The Visio store stays empty on purpose: its Request waits for IT to enter the keys.
    expect(calls.some((entry) => entry.path.includes('lot-m365-visio-stock'))).toBe(false);
    expect(calls.every((entry) => entry.method === 'POST' && !('subscriptionId' in (entry.body as object)))).toBe(true);
  });

  it('waits for the lots, and imports a key into a lot that is not there as a conflict, writing nothing', async () => {
    expect(step.needs).toEqual(['catalog.lots']);
    const { ctx, calls } = context({});
    ctx.ids.lots.delete('m365-office-stock');

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'conflict' });

    expect(calls.some((entry) => entry.path.includes('lot-m365-office-stock'))).toBe(false);
  });

  it('leaves a store that already has keys as it is', async () => {
    const { ctx, calls } = context({ 'm365-office-stock': 8 });

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });

    expect(calls).toEqual([]);
  });
});
