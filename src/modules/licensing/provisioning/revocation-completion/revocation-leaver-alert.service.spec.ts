import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { RevocationLeaverAlert } from './revocation-leaver-alert.service';

describe('RevocationLeaverAlert (notify-clarity T9)', () => {
  it('includes departmentId from placementOf in LEAVER_K1_ACCESS_RUNS_ON params', async () => {
    const tx = { tag: 'tx' } as unknown as DbTx;
    const reasons = { listOf: jest.fn().mockResolvedValue([{ source: 'DEPARTURE' }]) };
    const alerts = {
      placementOf: jest.fn().mockResolvedValue({ departmentId: 'dept-1', itAdminEmployeeId: 'it-1' }),
      tell: jest.fn().mockResolvedValue(1),
    };
    const organizationReads = { businessToday: jest.fn().mockResolvedValue('2026-11-01') };
    const service = new RevocationLeaverAlert(reasons as never, alerts as never, organizationReads as never);

    const written = await service.tell(tx, {
      organizationId: 'org-1',
      task: {
        id: 'task-1',
        assignmentId: 'asg-1',
        revocationSource: 'DEPARTURE',
        createdAt: new Date('2026-11-01T00:00:00Z'),
        assignment: { employeeId: 'emp-1', planId: 'plan-1' },
      } as never,
      accessState: 'UNTIL_PAID_END',
      accessUntil: '2026-11-30',
      today: '2026-11-05',
    });

    expect(written).toBe(1);
    expect(alerts.tell).toHaveBeenCalledWith(tx, 'org-1', ['it-1'], {
      code: 'LEAVER_K1_ACCESS_RUNS_ON',
      subject: { type: 'PROVISIONING_TASK', id: 'task-1' },
      params: {
        taskId: 'task-1',
        assignmentId: 'asg-1',
        employeeId: 'emp-1',
        planId: 'plan-1',
        accessUntil: '2026-11-30',
        departmentId: 'dept-1',
      },
      eventKey: 'LEAVER_K1_ACCESS_RUNS_ON:task-1',
    });
  });
});
