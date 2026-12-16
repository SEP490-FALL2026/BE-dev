import type { DbTx, TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { OrganizationApi } from '../../organization/public/organization.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { OffboardingLeftService } from '../offboarding/offboarding-left.service';
import type { OffboardingRepo } from '../offboarding/offboarding.repo';
import type { DepartureLeftSweepRepo } from './departure-left-sweep.repo';
import { DepartureLeftSweepService } from './departure-left-sweep.service';

describe('automatic departure status', () => {
  it('locks the employee first and rechecks a reschedule or cancellation before marking a case', async () => {
    const today = '2026-12-14';
    const tx = {} as DbTx;
    const runner = { run: <T>(work: (db: DbTx) => Promise<T>) => work(tx) } as TransactionRunner;
    const page = jest.fn().mockResolvedValue([
      { id: 'case-1', employeeId: 'employee-1' },
      { id: 'case-2', employeeId: 'employee-2' },
      { id: 'case-3', employeeId: 'employee-3' },
    ]);
    const lockEmployeeForUpdate = jest.fn().mockResolvedValue(undefined);
    const businessToday = jest.fn().mockResolvedValue(today);
    const lock = jest
      .fn()
      .mockResolvedValueOnce({ state: 'HANDING_OVER', lastWorkingDay: today, closedAt: null })
      .mockResolvedValueOnce({ state: 'CANCELLED', lastWorkingDay: '2026-12-11', closedAt: null })
      .mockResolvedValueOnce({ id: 'case-3', state: 'HANDING_OVER', lastWorkingDay: '2026-12-11', closedAt: null });
    const left = { id: 'case-3', state: 'LEFT' };
    const markLeft = jest.fn().mockResolvedValue(left);
    const leaveInTx = jest.fn().mockResolvedValue(undefined);
    const service = new DepartureLeftSweepService(
      runner,
      { lockEmployeeForUpdate } as unknown as OrganizationApi,
      { businessToday } as unknown as OrganizationReadApi,
      { page } as unknown as DepartureLeftSweepRepo,
      { lock, markLeft } as unknown as OffboardingRepo,
      { leaveInTx } as unknown as OffboardingLeftService,
    );

    expect(await service.sweep()).toBe(1);
    expect(lockEmployeeForUpdate.mock.invocationCallOrder[0]).toBeLessThan(lock.mock.invocationCallOrder[0]);
    expect(markLeft).toHaveBeenCalledTimes(1);
    expect(markLeft).toHaveBeenCalledWith(tx, 'case-3', { appUserId: null, leftOn: '2026-12-11' });
    expect(leaveInTx).toHaveBeenCalledWith(tx, { kind: 'SYSTEM' }, left, '2026-12-11', 'HANDING_OVER');
  });
});
