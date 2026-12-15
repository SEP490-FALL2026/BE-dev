import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../audit/public/audit.api';
import type { DevicesApi } from '../../devices/public/devices.api';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { TransferEffectiveService } from '../transfer-effect/transfer-effective.service';
import type { TransferRepo } from './transfer.repo';
import { TransferSettlementService } from './transfer-settlement.service';
import type { TransferRecord } from './transfer.types';

const makeTransfer = (overrides: Partial<TransferRecord> = {}): TransferRecord => ({
  id: 'tr-1',
  organizationId: 'org-1',
  employeeId: 'emp-1',
  fromDepartmentId: 'dept-old',
  toDepartmentId: 'dept-new',
  effectiveOn: '2026-12-14',
  status: 'EFFECTIVE',
  closesPlacementId: 'pl-0',
  opensPlacementId: 'pl-1',
  headHandover: null,
  grounds: { type: null, reference: 'QD-01', issuer: null, issuedOn: null },
  recordedByAppUserId: 'sa-1',
  recordedByTicketId: null,
  recordedAt: new Date('2026-12-10T00:00:00.000Z'),
  effectiveAt: new Date('2026-12-14T00:00:00.000Z'),
  cancelledAt: null,
  cancelledByAppUserId: null,
  cancelledByTicketId: null,
  cancelledReason: null,
  closedAt: null,
  closedByAppUserId: null,
  closedBySystem: false,
  snapshotBefore: null,
  snapshotAfter: null,
  ...overrides,
});

describe('TransferSettlementService (SPEC-0.5 §3.7)', () => {
  const tx = { tag: 'tx' } as unknown as DbTx;

  function build(settled: TransferRecord | null, nonWorking: Set<string> = new Set()) {
    const transfers = {
      settle: jest.fn().mockResolvedValue(settled),
    } as unknown as TransferRepo;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi;
    const grace = { takeEffect: jest.fn().mockResolvedValue(undefined) } as unknown as TransferEffectiveService;
    const openReturnTasksForTransfer = jest.fn().mockResolvedValue({ taskIds: ['task-pc'] });
    const devices = { openReturnTasksForTransfer } as unknown as DevicesApi;
    const parameters = {
      getNonWorkingDates: jest.fn().mockResolvedValue(nonWorking),
    } as unknown as OperatingParametersApi;

    return {
      service: new TransferSettlementService(transfers, audit, grace, devices, parameters),
      openReturnTasksForTransfer,
    };
  }

  it('opens PC return tasks for the old department with dueOn = nthWorkingDayFrom(effectiveOn, 1, nonWorking)', async () => {
    const weekday = build(makeTransfer({ effectiveOn: '2026-12-14' }));
    await weekday.service.settleOne(tx, 'tr-1', 'RECORD');
    expect(weekday.openReturnTasksForTransfer).toHaveBeenCalledWith(tx, {
      employeeId: 'emp-1',
      transferId: 'tr-1',
      departmentId: 'dept-old',
      dueOn: '2026-12-14',
    });

    // Saturday effectiveOn -> first working day is Monday 2026-12-21.
    const weekend = build(makeTransfer({ effectiveOn: '2026-12-19' }));
    await weekend.service.settleOne(tx, 'tr-1', 'SWEEP');
    expect(weekend.openReturnTasksForTransfer).toHaveBeenCalledWith(tx, {
      employeeId: 'emp-1',
      transferId: 'tr-1',
      departmentId: 'dept-old',
      dueOn: '2026-12-21',
    });
  });

  it('propagates errors from openReturnTasksForTransfer so the settlement transaction rolls back (D13-65)', async () => {
    const { service, openReturnTasksForTransfer } = build(makeTransfer());
    openReturnTasksForTransfer.mockRejectedValueOnce(new Error('db lock timeout'));

    await expect(service.settleOne(tx, 'tr-1', 'SWEEP')).rejects.toThrow('db lock timeout');
  });
});
