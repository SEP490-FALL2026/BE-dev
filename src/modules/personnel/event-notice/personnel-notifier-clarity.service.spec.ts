import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { PersonnelNotifier } from './personnel-notifier.service';

describe('PersonnelNotifier clarity params (notify-clarity T8)', () => {
  const tx = { tag: 'tx' } as unknown as DbTx;

  function setup() {
    const notifyInApp = jest
      .fn<Promise<boolean>, [DbTx, { params: Record<string, unknown> }]>()
      .mockResolvedValue(true);
    const organizationReads = {
      itAdminsActingFor: jest
        .fn()
        .mockResolvedValue(
          new Map([['dept-1', { inCharge: 'it-1', substitute: null, defaultAssignee: 'it-1', actors: ['it-1'] }]]),
        ),
    };
    const identity = {
      findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['it-1'])),
      findUsableSuperAdminEmployeeId: jest.fn().mockResolvedValue('sa-1'),
      getSuperAdminHolder: jest.fn().mockResolvedValue({ employeeId: 'sa-1' }),
    };
    const notifier = new PersonnelNotifier({ notifyInApp } as never, organizationReads as never, identity as never);
    return { notifier, notifyInApp };
  }

  it('includes departmentId (both present and null) on REVOCATION_OVERDUE and ACCOUNT_LOCK_OVERDUE', async () => {
    const { notifier, notifyInApp } = setup();

    await notifier.revocationOverdue(tx, {
      organizationId: 'org-1',
      employeeId: 'emp-1',
      departmentId: 'dept-1',
      caseId: 'case-1',
      dueOn: '2026-10-01',
      rightCount: 2,
      today: '2026-10-02',
    });
    expect(notifyInApp.mock.calls[0][1].params).toEqual({
      caseId: 'case-1',
      employeeId: 'emp-1',
      dueOn: '2026-10-01',
      rightCount: 2,
      departmentId: 'dept-1',
    });

    notifyInApp.mockClear();
    await notifier.accountLockOverdue(tx, {
      organizationId: 'org-1',
      employeeId: 'emp-1',
      departmentId: null,
      caseId: 'case-1',
      blockedOn: '2026-10-01',
    });
    expect(notifyInApp.mock.calls[0][1].params).toEqual({
      caseId: 'case-1',
      employeeId: 'emp-1',
      blockedOn: '2026-10-01',
      departmentId: null,
    });
  });
});
