import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { MACHINE_ACCOUNT_STEPS } from './machine-account.steps';

function harness(options: { flagged?: boolean; mode?: 'plan' | 'apply'; missing?: boolean; duplicate?: boolean } = {}) {
  const ids = emptyIds();
  ids.employees.set('NV-ITA2', 'ita2');
  ids.subscriptions.set('jira', 'jira-sub');
  const assignment = { id: 'seat', employeeId: 'ita2', isMachineAccount: options.flagged ?? false };
  const call = jest.fn((_email: string, method: string) =>
    Promise.resolve(
      method === 'GET'
        ? {
            items: options.missing
              ? []
              : options.duplicate
                ? [assignment, { ...assignment, id: 'other' }]
                : [assignment],
          }
        : assignment,
    ),
  );
  const ctx = {
    fixture: {
      ...SHARED_DEMO_V5,
      seats: [
        ...SHARED_DEMO_V5.seats.filter((seat) => seat.subscription !== 'jira' || seat.holder !== 'NV-ITA2'),
        { subscription: 'jira', holder: 'NV-ITA2' },
      ],
    },
    ids,
    mode: options.mode ?? 'apply',
    api: { call, signIn: jest.fn() },
  } as unknown as DemoRunContext;
  return { ctx, call };
}

describe('the TC-2 machine account flag', () => {
  const step = () => MACHINE_ACCOUNT_STEPS[0];
  it('has ITA1 flag only the Jira seat held by ITA2 with a note', async () => {
    const { ctx, call } = harness();
    await expect(step().run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(call).toHaveBeenCalledWith(
      'quan.ly@saoviet.example',
      'GET',
      '/license-assignments?subscriptionId=jira-sub&employeeId=ita2&page=1&pageSize=100',
    );
    expect(call).toHaveBeenCalledWith('quan.ly@saoviet.example', 'POST', '/license-assignments/seat/machine-account', {
      isMachineAccount: true,
      note: `[${SHARED_DEMO_V5.marker}] TC-2: Jira seat used by the IT automation account`,
    });
  });

  it.each([
    [{ flagged: true }, 'present'],
    [{ mode: 'plan' as const }, 'planned'],
    [{ missing: true }, 'conflict'],
    [{ duplicate: true }, 'conflict'],
  ])('writes nothing for %j', async (options, status) => {
    const { ctx, call } = harness(options);
    await expect(step().run(ctx)).resolves.toMatchObject({ status });
    expect(call.mock.calls.filter((args) => args[1] === 'POST')).toHaveLength(0);
  });

  it('writes nothing in a fixture without the trap', async () => {
    const { ctx, call } = harness();
    ctx.fixture = { ...ctx.fixture, seats: [] };
    await expect(step().run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(call).not.toHaveBeenCalled();
  });
});
