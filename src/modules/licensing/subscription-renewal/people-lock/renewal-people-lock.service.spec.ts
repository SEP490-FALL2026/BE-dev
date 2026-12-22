import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { RenewalPeriodFacts } from '../../../catalog/public/subscription-period.types';
import { RenewalPeopleLock } from './renewal-people-lock.service';

const now = new Date('2027-01-10T12:00:00Z');
const period = (responsibleItAdminEmployeeId: string, autoRenew = true) =>
  ({
    subscriptionId: 'period',
    responsibleItAdminEmployeeId,
    autoRenew,
  }) as RenewalPeriodFacts;

function setup(probes: RenewalPeriodFacts[]) {
  const tx = {} as DbTx;
  const run = jest.fn((work: (txn: DbTx) => Promise<unknown>) => work(tx));
  const getPeriods = jest.fn();
  for (const value of probes) getPeriods.mockResolvedValueOnce([value]);
  const notEndedBy = jest.fn().mockResolvedValue([{ employeeId: 'holder' }]);
  const lockEmployeesForKeyShare = jest.fn().mockResolvedValue(undefined);
  const helper = new RenewalPeopleLock(
    { run } as never,
    { getPeriods } as never,
    { notEndedBy } as never,
    { businessToday: jest.fn().mockResolvedValue('2027-01-10'), lockEmployeesForKeyShare } as never,
  );
  const subject = {
    subscriptionIdOf: () => Promise.resolve('period'),
    nextStartOf: (fact: RenewalPeriodFacts) => (fact.autoRenew ? '2027-01-06' : null),
    recorderEmployeeId: 'recorder',
    now,
  };
  return { helper, subject, tx, run, notEndedBy, lockEmployeesForKeyShare };
}

it('VD-37b retries the transaction when the locked period has a different owner and uses the retroactive cutoff', async () => {
  const { helper, subject, tx, run, notEndedBy, lockEmployeesForKeyShare } = setup([period('before'), period('after')]);
  await expect(
    helper.run(subject, async (_txn, confirm) => {
      await confirm(period('after'));
      return true;
    }),
  ).resolves.toBe(true);
  expect(run).toHaveBeenCalledTimes(2);
  expect(notEndedBy).toHaveBeenCalledWith('period', '2027-01-06', tx);
  expect(lockEmployeesForKeyShare).toHaveBeenNthCalledWith(1, tx, ['before', 'holder', 'recorder']);
  expect(lockEmployeesForKeyShare).toHaveBeenNthCalledWith(2, tx, ['after', 'holder', 'recorder']);
});

it('locks the people on retry when the period is set to renew before its row is locked', async () => {
  const { helper, subject, tx, run, lockEmployeesForKeyShare } = setup([period('owner', false), period('owner')]);
  await helper.run(subject, async (_txn, confirm) => {
    await confirm(period('owner'));
  });
  expect(run).toHaveBeenCalledTimes(2);
  expect(lockEmployeesForKeyShare).toHaveBeenCalledTimes(1);
  expect(lockEmployeesForKeyShare).toHaveBeenCalledWith(tx, ['holder', 'owner', 'recorder']);
});

it('VD-37b refuses the period when the locked owner differs in all four attempts', async () => {
  const { helper, subject, run } = setup(Array.from({ length: 4 }, () => period('before')));
  await expect(helper.run(subject, (_tx, confirm) => confirm(period('after')))).rejects.toMatchObject({
    problem: 'PERIOD_REFUSED',
    details: { reason: 'PERIOD_CHANGED' },
  });
  expect(run).toHaveBeenCalledTimes(4);
});
