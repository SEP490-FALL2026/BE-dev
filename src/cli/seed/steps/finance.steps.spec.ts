import { DemoApiError } from '../demo-api-client';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import type { DemoFixture } from '../fixture/demo-fixture.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { FINANCE_STEPS } from './finance.steps';
import { poolReserveFor } from './pool-reserve.policy';

describe('the tax profiles of the vendors (T9, S09; none in v5, Owner 02/12/2026)', () => {
  const step = FINANCE_STEPS.find((candidate) => candidate.key === 'finance.tax-profile')!;
  const sample: DemoFixture['taxProfiles'] = [
    { application: 'figma', group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
    { application: 'zoom', group: 'T3', lines: [{ taxType: 'VAT', ratePercent: '10', deductible: true }] },
  ];
  const vendors = new Map(sample.map((profile) => [profile.application, `vendor-${profile.application}`]));
  const run = (
    taxProfiles: DemoFixture['taxProfiles'],
    answer: (vendorId: string) => { status: string; profile: { group: string } | null },
    mode: 'apply' | 'plan' = 'apply',
  ) => {
    const call = jest.fn((...[, method, path]: [string, string, string, unknown?]): Promise<unknown> => {
      const vendorId = path.split('/')[2];

      return Promise.resolve(method === 'GET' ? answer(vendorId) : {});
    });
    const ctx = {
      fixture: { ...SHARED_DEMO_V5, taxProfiles },
      mode,
      api: { call, signIn: () => Promise.resolve() },
      ids: { vendors },
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    return { outcome: step.run(ctx), call };
  };
  const writes = (call: jest.Mock<Promise<unknown>, [string, string, string, unknown?]>) =>
    call.mock.calls.filter((args) => args[1] === 'PUT');
  const taxCalls = (call: jest.Mock<Promise<unknown>, [string, string, string, unknown?]>) =>
    call.mock.calls.filter((args) => args[2].includes('/tax-profile'));

  it('declares no profile in v5, so every vendor is estimated by the default profile', () => {
    expect(SHARED_DEMO_V5.taxProfiles).toEqual([]);
  });

  it('touches no tax profile route with the v5 fixture and reports the step as already there', async () => {
    const { outcome, call } = run(SHARED_DEMO_V5.taxProfiles, () => ({ status: 'NOT_DECLARED', profile: null }));

    await expect(outcome).resolves.toMatchObject({ status: 'present' });
    expect(taxCalls(call)).toHaveLength(0);
  });

  it('declares each profile of a fixture that has some and none was declared, with its own group', async () => {
    const { outcome, call } = run(sample, () => ({ status: 'NOT_DECLARED', profile: null }));

    await expect(outcome).resolves.toMatchObject({ status: 'done' });
    expect(writes(call)).toHaveLength(2);
    const bodies = writes(call).map((args) => args[3] as { group: string });
    expect(bodies.map((body) => body.group)).toEqual(['T2', 'T3']);
  });

  it('leaves a vendor already declared with the same group, and reports one declared with another group', async () => {
    const same = run(sample, (vendorId) => ({
      status: 'DECLARED',
      profile: { group: vendorId === 'vendor-zoom' ? 'T3' : 'T2' },
    }));
    await expect(same.outcome).resolves.toMatchObject({ status: 'present' });
    expect(writes(same.call)).toHaveLength(0);

    const other = run(sample, () => ({ status: 'DECLARED', profile: { group: 'T2' } }));
    await expect(other.outcome).resolves.toMatchObject({ status: 'conflict' });
    expect(writes(other.call)).toHaveLength(0);
  });

  it('writes nothing in plan mode', async () => {
    const { outcome, call } = run(sample, () => ({ status: 'NOT_DECLARED', profile: null }), 'plan');

    await expect(outcome).resolves.toMatchObject({ status: 'planned' });
    expect(writes(call)).toHaveLength(0);
  });
});

describe('budget.cycles shared pool reserve wiring (A6, U6, U7)', () => {
  const step = FINANCE_STEPS.find((candidate) => candidate.key === 'budget.cycles')!;

  it('sends poolReserveFor for the current year at 2027-02-15 and keeps 27M for next year', async () => {
    const today = '2027-02-15';
    const expectedCurrentReserve = poolReserveFor({ fixture: SHARED_DEMO_V5, today });
    expect(expectedCurrentReserve).not.toBe(Number(SHARED_DEMO_V5.cycle.sharedPoolReserve));

    const posted: Array<{ year: number; sharedPoolReserve: { amount: string } }> = [];
    const call = jest.fn((...[, method, path, body]: [string, string, string, unknown?]): Promise<unknown> => {
      if (method === 'GET' && path.startsWith('/budget-cycles/')) {
        return Promise.reject(new DemoApiError('GET', path, 404, 'BUDGET.CYCLE_NOT_FOUND'));
      }
      if (method === 'POST' && path === '/budget-cycles') {
        posted.push(body as { year: number; sharedPoolReserve: { amount: string } });
      }
      return Promise.resolve({});
    });
    const ctx = {
      fixture: SHARED_DEMO_V5,
      today,
      mode: 'apply',
      api: { call, signIn: () => Promise.resolve() },
      ids: emptyIds(),
      demoPassword: 'x',
    } as unknown as DemoRunContext;

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(posted.find((row) => row.year === 2027)?.sharedPoolReserve).toEqual({
      amount: String(expectedCurrentReserve),
    });
    expect(posted.find((row) => row.year === 2028)?.sharedPoolReserve).toEqual({ amount: '27000000' });
  });
});
