import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CompletedInPlaceSwitch } from '../../licensing/public/licensing.types';
import { YearStartPassCompletedListeners } from '../public/requests.extension-points';
import { InPlaceSwitchYearStartListener } from './in-place-switch-year-start.listener';

const tx = {} as DbTx;
const NOW = new Date('2027-01-05T00:15:00.000Z');

const makeSwitch = (id: string, reqA: string, reqB: string, fromPool = true): CompletedInPlaceSwitch => ({
  grantTaskId: id,
  grantRequestId: reqB,
  grantFromPool: fromPool,
  endedOn: '2027-01-05',
  source: {
    assignmentId: `asg-l-${id}`,
    grantRequestId: reqA,
    chainAssignmentIds: [`asg-l-${id}`],
    grantedStartDate: '2026-12-01',
    grantedEndDate: null,
    personalCommitmentMonths: null,
  },
  newAssignment: {
    id: `asg-n-${id}`,
    grantedOn: '2027-01-05',
    effectiveFrom: '2026-12-17',
    expectedEndDate: null,
  },
});

describe('InPlaceSwitchYearStartListener (SPEC-S 2.0 §5.10, VD-42)', () => {
  it('VD-42: locks the sorted union of all covered and grant request ids once before any afterInPlaceSwitch or afterGrant call', async () => {
    const order: string[] = [];
    const sw1 = makeSwitch('task-1', 'req-c', 'req-b', true);
    const sw2 = makeSwitch('task-2', 'req-a', 'req-d', false);

    const openGrants = {
      listInPlaceSwitchesCompletedFrom: jest.fn().mockResolvedValue([sw1, sw2]),
    };
    const requestIdsCovering = jest.fn().mockResolvedValueOnce(['req-c', 'req-r']).mockResolvedValueOnce(['req-a']);
    const lockForYearStartCatchUp = jest.fn().mockImplementation((_tx, ids: string[], year: number) => {
      order.push(`lock:${year}:${ids.join(',')}`);
      return Promise.resolve();
    });
    const afterInPlaceSwitch = jest.fn().mockImplementation((_tx, input: { grantTaskId: string }) => {
      order.push(`afterInPlace:${input.grantTaskId}`);
      return Promise.resolve();
    });
    const afterGrant = jest.fn().mockImplementation((_tx, reqId: string) => {
      order.push(`afterGrant:${reqId}`);
      return Promise.resolve();
    });

    const listeners = new YearStartPassCompletedListeners();
    const listener = new InPlaceSwitchYearStartListener(
      listeners,
      openGrants as never,
      { requestIdsCovering, lockForYearStartCatchUp, afterInPlaceSwitch, afterGrant } as never,
    );
    listener.onModuleInit();

    await listeners.emit(tx, { organizationId: 'org-1', year: 2027, now: NOW });

    expect(openGrants.listInPlaceSwitchesCompletedFrom).toHaveBeenCalledWith(tx, 'org-1', '2027-01-01');
    expect(lockForYearStartCatchUp).toHaveBeenCalledTimes(1);
    expect(lockForYearStartCatchUp).toHaveBeenCalledWith(tx, ['req-a', 'req-b', 'req-c', 'req-d', 'req-r'], 2027);
    expect(order).toEqual([
      'lock:2027:req-a,req-b,req-c,req-d,req-r',
      'afterInPlace:task-1',
      'afterGrant:req-b',
      'afterInPlace:task-2',
      'afterGrant:req-d',
    ]);
    expect(afterGrant).toHaveBeenNthCalledWith(
      1,
      tx,
      'req-b',
      {
        taskId: 'task-1',
        fromPool: true,
        provisioningType: 'K2',
        grantedOn: '2027-01-05',
        assignmentId: 'asg-n-task-1',
        effectiveFrom: '2026-12-17',
        expectedEndDate: null,
      },
      NOW,
    );
  });

  it('does nothing when no in-place switch completed on or after year-01-01', async () => {
    const openGrants = { listInPlaceSwitchesCompletedFrom: jest.fn().mockResolvedValue([]) };
    const lockForYearStartCatchUp = jest.fn();
    const afterInPlaceSwitch = jest.fn();
    const afterGrant = jest.fn();

    const listeners = new YearStartPassCompletedListeners();
    const listener = new InPlaceSwitchYearStartListener(
      listeners,
      openGrants as never,
      { requestIdsCovering: jest.fn(), lockForYearStartCatchUp, afterInPlaceSwitch, afterGrant } as never,
    );
    listener.onModuleInit();

    await listeners.emit(tx, { organizationId: 'org-1', year: 2027, now: NOW });

    expect(lockForYearStartCatchUp).not.toHaveBeenCalled();
    expect(afterInPlaceSwitch).not.toHaveBeenCalled();
    expect(afterGrant).not.toHaveBeenCalled();
  });
});
