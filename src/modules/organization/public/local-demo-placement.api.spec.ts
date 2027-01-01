import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { EmployeePlacementStartRepo } from '../employee/first-placement-correction/employee-placement-start.repo';
import type { EmployeeRecordService } from '../employee/employee-record.service';
import { LocalDemoPlacementApi } from './local-demo-placement.api';

describe('LocalDemoPlacementApi.backdateFirstPlacement', () => {
  const tx = {} as DbTx;
  const input = { employeeId: 'emp-1', today: '2026-12-02', startsOn: '2026-04-05' };
  const placement = (validFrom: string, id = 'pl-1') => ({ id, departmentId: 'dep-1', validFrom });
  const build = (placements: ReturnType<typeof placement>[], changed = true) => {
    const backdate = jest.fn().mockResolvedValue(changed);
    const repo = {
      lock: jest.fn().mockResolvedValue(undefined),
      placementsOf: () => Promise.resolve(placements),
      find: () => Promise.resolve({ hireDate: '2026-04-05' }),
    } as unknown as EmployeeRecordService;
    const starts = { backdate } as unknown as EmployeePlacementStartRepo;

    return { contract: new LocalDemoPlacementApi(repo, starts), backdate };
  };

  it('moves the only placement from the seed day to the hire date', async () => {
    const { contract, backdate } = build([placement('2026-12-02')]);

    await expect(contract.backdateFirstPlacement(tx, input)).resolves.toEqual({
      placementId: 'pl-1',
      previous: '2026-12-02',
      current: '2026-04-05',
    });
    expect(backdate).toHaveBeenCalledWith(tx, 'pl-1', '2026-12-02', '2026-04-05');
  });

  it.each([
    ['before hiring', { startsOn: '2026-04-04' }, [placement('2026-12-02')], 'START_BEFORE_HIRE_DATE'],
    ['the seed day', { startsOn: '2026-12-02' }, [placement('2026-12-02')], 'START_NOT_BEFORE_TODAY'],
    ['a future day', { startsOn: '2026-12-03' }, [placement('2026-12-02')], 'START_NOT_BEFORE_TODAY'],
    [
      'a person with two placements (already transferred)',
      {},
      [placement('2026-12-01'), placement('2026-12-02', 'pl-2')],
      'NOT_ONE_PLACEMENT',
    ],
    ['a person with no placement', {}, [], 'NOT_ONE_PLACEMENT'],
    [
      'a placement that does not start today (a run of another day)',
      {},
      [placement('2026-12-01')],
      'NOT_STARTING_TODAY',
    ],
  ])('refuses %s and writes nothing', async (_name, change, placements, refused) => {
    const { contract, backdate } = build(placements);

    await expect(contract.backdateFirstPlacement(tx, { ...input, ...change })).resolves.toEqual({ refused });
    expect(backdate).not.toHaveBeenCalled();
  });

  it('says it did not change when the guarded write found the placement other than it was read', async () => {
    const { contract } = build([placement('2026-12-02')], false);

    await expect(contract.backdateFirstPlacement(tx, input)).resolves.toEqual({ refused: 'NOT_CHANGED' });
  });
});
