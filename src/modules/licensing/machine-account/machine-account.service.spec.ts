import { MachineAccountService } from './machine-account.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { InAppNotificationInput } from '../../notifications/public/notifications.types';
import type { MachineAccountChange } from './machine-account.policy';

function harness(flag = false, superAdmin: string | null = 'super') {
  const tx = {};
  const seat = {
    id: 'seat',
    employeeId: 'holder',
    planId: 'plan',
    subscriptionId: 'sub',
    kind: 'PERSONAL',
    effectiveFrom: '2026-01-01',
    effectiveFromBasis: 'ACTUAL',
    validUntil: null,
    failedAt: null,
    cancelledAt: null,
    isMachineAccount: flag,
    machineAccountNote: flag ? 'pipeline' : null,
  };
  const notifyInApp = jest.fn<Promise<boolean>, [DbTx, InAppNotificationInput]>().mockResolvedValue(true);
  const record = jest.fn();
  const service = new MachineAccountService(
    { run: (fn: (tx: object) => unknown) => fn(tx) } as never,
    {
      lock: jest.fn().mockResolvedValue(seat),
      setMachineAccount: jest.fn((_tx: DbTx, _id: string, change: MachineAccountChange) =>
        Promise.resolve({ ...seat, isMachineAccount: change.on }),
      ),
    } as never,
    {
      findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['holder'])),
      findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue(superAdmin),
    } as never,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org' }),
      businessToday: jest.fn().mockResolvedValue('2026-12-04'),
    } as never,
    { record } as never,
    { notifyInApp } as never,
  );
  return { service, tx, notifyInApp, record };
}

describe('machine account Super Admin notification', () => {
  it('writes the flag and audit together with one notice for the usable Super Admin', async () => {
    const h = harness();
    await h.service.change({ employeeId: 'operator', appUserId: 'user', roles: ['IT_ADMIN'] } as never, 'seat', {
      on: true,
      note: 'pipeline',
    });
    expect(h.record).toHaveBeenCalledTimes(1);
    expect(h.notifyInApp).toHaveBeenCalledTimes(1);
    expect(h.notifyInApp).toHaveBeenCalledWith(
      h.tx,
      expect.objectContaining({
        recipientEmployeeId: 'super',
        code: 'MACHINE_ACCOUNT_FLAG_SET',
        params: { assignmentId: 'seat', employeeId: 'holder', planId: 'plan', byEmployeeId: 'operator' },
      }),
    );
    expect(h.notifyInApp.mock.calls[0][1].eventKey).toMatch(/^MACHINE_ACCOUNT_FLAG_SET:seat:\d{4}-/);
  });

  it.each(['off', 'unchanged', 'note', 'no-super'])('does not send a flag notice for %s', async (kind) => {
    const h = harness(kind !== 'no-super', kind === 'no-super' ? null : 'super');
    await h.service.change({ employeeId: 'operator' } as never, 'seat', {
      on: kind !== 'off',
      note: kind === 'note' ? 'new note' : 'pipeline',
    });
    expect(h.notifyInApp).not.toHaveBeenCalled();
  });
});
