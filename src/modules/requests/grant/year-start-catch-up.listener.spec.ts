import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CompletedInPlaceSwitch } from '../../licensing/public/licensing.types';
import { YearStartPassCompletedListeners, YearStartTransferReader } from '../public/requests.extension-points';
import { YearStartCatchUpListener } from './year-start-catch-up.listener';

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
    employeeId: 'e1',
    id: `asg-n-${id}`,
    grantedOn: '2027-01-05',
    effectiveFrom: '2026-12-17',
    expectedEndDate: null,
  },
});

describe('YearStartCatchUpListener (SPEC-S 2.0 §5.10, VD-42)', () => {
  it('VD-42: locks the sorted union of all covered and grant request ids once before any afterInPlaceSwitch or afterGrant call', async () => {
    const order: string[] = [];
    const sw1 = makeSwitch('task-1', 'req-c', 'req-b', true);
    const sw2 = makeSwitch('task-2', 'req-a', 'req-d', false);

    const openGrants = {
      listInPlaceSwitchesCompletedFrom: jest.fn().mockResolvedValue([sw1, sw2]),
      listOrdinaryCompletedFrom: jest.fn().mockResolvedValue({ grants: [], revocations: [] }),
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
    const listener = new YearStartCatchUpListener(
      listeners,
      openGrants as never,
      { requestIdsCovering, lockForYearStartCatchUp, afterInPlaceSwitch, afterGrant } as never,
      new YearStartTransferReader(),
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
      'e1',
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
    const openGrants = {
      listInPlaceSwitchesCompletedFrom: jest.fn().mockResolvedValue([]),
      listOrdinaryCompletedFrom: jest.fn().mockResolvedValue({ grants: [], revocations: [] }),
    };
    const lockForYearStartCatchUp = jest.fn();
    const afterInPlaceSwitch = jest.fn();
    const afterGrant = jest.fn();

    const listeners = new YearStartPassCompletedListeners();
    const listener = new YearStartCatchUpListener(
      listeners,
      openGrants as never,
      { requestIdsCovering: jest.fn(), lockForYearStartCatchUp, afterInPlaceSwitch, afterGrant } as never,
      new YearStartTransferReader(),
    );
    listener.onModuleInit();

    await listeners.emit(tx, { organizationId: 'org-1', year: 2027, now: NOW });

    expect(lockForYearStartCatchUp).not.toHaveBeenCalled();
    expect(afterInPlaceSwitch).not.toHaveBeenCalled();
    expect(afterGrant).not.toHaveBeenCalled();
  });

  it('F9 locks transfer, revocation, switch and grant requests before replaying in that order', async () => {
    const order: string[] = [];
    const step = (name: string) => jest.fn().mockImplementation(() => Promise.resolve(order.push(name)));
    const transfers = new YearStartTransferReader();
    transfers.add('fixture', {
      appliedFrom: jest.fn().mockResolvedValue([{ transferId: 'transfer', effectiveOn: '2027-01-01', rights: [] }]),
    });
    const sw = makeSwitch('switch', 'old-seat', 'new-seat');
    const open = {
      listInPlaceSwitchesCompletedFrom: jest.fn().mockResolvedValue([sw]),
      listOrdinaryCompletedFrom: jest.fn().mockResolvedValue({
        revocations: [{ id: 'revocation' }],
        grants: [{ requestId: 'late-grant', employeeId: 'e1', facts: { provisioningType: 'K1' } }],
      }),
    };
    const lock = step('lock');
    const afterGrant = jest.fn().mockImplementation((_tx, id: string) => Promise.resolve(order.push(id)));
    const seats = {
      requestIdsForTransfer: jest.fn().mockResolvedValue(['transfer-request']),
      requestIdsForRevocation: jest.fn().mockResolvedValue(['revoked-request', 'renewal']),
      requestIdsCovering: jest.fn().mockResolvedValue(['old-seat']),
      lockForYearStartCatchUp: lock,
      afterTransferEffective: step('transfer'),
      afterRevocation: step('revocation'),
      afterInPlaceSwitch: step('switch'),
      afterGrant,
    };
    const listener = new YearStartCatchUpListener(
      new YearStartPassCompletedListeners(),
      open as never,
      seats as never,
      transfers,
    );
    await listener.handle(tx, { organizationId: 'org-1', year: 2027, now: NOW });

    expect(lock).toHaveBeenCalledTimes(1);
    expect(lock).toHaveBeenCalledWith(
      tx,
      ['late-grant', 'new-seat', 'old-seat', 'renewal', 'revoked-request', 'transfer-request'],
      2026,
    );
    expect(order).toEqual(['lock', 'transfer', 'revocation', 'switch', 'new-seat', 'late-grant']);
  });
});
