import type { TransactionRunner } from '../../../../infrastructure/database/transaction-runner';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { NotificationsApi } from '../../../notifications/public/notifications.api';
import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { GhostSeatRevocationOverdueRepo, OverdueRevocationTask } from './ghost-seat-revocation-overdue.repo';
import { GhostSeatRevocationOverdueService } from './ghost-seat-revocation-overdue.service';
import type { RevocationOverduePeopleService } from './revocation-overdue-people.service';

const today = '2026-12-25';
const now = new Date(`${today}T05:00:00.000Z`);
const ghost: OverdueRevocationTask = {
  id: 'ghost',
  assignmentId: 'assignment',
  dueOn: '2026-12-23',
  claimedByAppUserId: null,
  assignment: { employeeId: 'employee', planId: 'plan' },
  hasOverdueGhostSeat: true,
  hasGhostSeatDeparture: false,
};

function setup() {
  const tx = {};
  const repo = { page: jest.fn().mockResolvedValue([]) };
  const people = { pageRecipients: jest.fn() };
  const notifications = { notifyInApp: jest.fn().mockResolvedValue(true) };
  const audit = { record: jest.fn() };
  const parameters = { getNonWorkingDates: jest.fn().mockResolvedValue(new Set()) };
  const service = new GhostSeatRevocationOverdueService(
    repo as unknown as GhostSeatRevocationOverdueRepo,
    { run: (action: (t: object) => Promise<unknown>) => action(tx) } as unknown as TransactionRunner,
    people as unknown as RevocationOverduePeopleService,
    { findAllUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(['it-admin']) } as unknown as IdentityAccessApi,
    notifications as unknown as NotificationsApi,
    parameters as unknown as OperatingParametersApi,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: 'org' }),
      businessToday: jest.fn().mockResolvedValue(today),
    } as unknown as OrganizationReadApi,
    audit as unknown as AuditApi,
  );
  return { tx, repo, people, notifications, audit, parameters, service };
}

describe('GhostSeatRevocationOverdueService', () => {
  it('skips a holiday before looking for overdue tasks', async () => {
    const { repo, parameters, service } = setup();
    parameters.getNonWorkingDates.mockResolvedValueOnce(new Set([today]));
    await expect(service.noticeOverdue(now)).resolves.toBe(0);
    expect(repo.page).not.toHaveBeenCalled();
  });

  it('notifies the task recipient with the appropriate code and audits only a newly written notice', async () => {
    const { tx, repo, people, notifications, audit, service } = setup();
    const departure = { ...ghost, id: 'departure', hasGhostSeatDeparture: true };
    repo.page.mockResolvedValueOnce([ghost, departure, { ...ghost, id: 'unrouted' }]);
    const route = { applicationId: 'app', recipients: ['it-admin'] };
    people.pageRecipients.mockResolvedValueOnce(
      new Map([
        [ghost.id, route],
        [departure.id, route],
      ]),
    );
    notifications.notifyInApp.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    await expect(service.noticeOverdue(now)).resolves.toBe(1);
    expect(repo.page).toHaveBeenCalledWith('org', today, null, 200);
    expect(notifications.notifyInApp).toHaveBeenNthCalledWith(
      1,
      tx,
      expect.objectContaining({
        code: 'GHOST_SEAT_REVOCATION_OVERDUE',
        recipientEmployeeId: 'it-admin',
        eventKey: `GHOST_SEAT_REVOCATION_OVERDUE:ghost:${today}`,
        subject: { type: 'PROVISIONING_TASK', id: ghost.id },
      }),
    );
    expect(notifications.notifyInApp).toHaveBeenNthCalledWith(
      2,
      tx,
      expect.objectContaining({
        code: 'REVOCATION_TASK_OVERDUE',
        subject: { type: 'PROVISIONING_TASK', id: departure.id },
      }),
    );
    expect(notifications.notifyInApp).toHaveBeenCalledTimes(2);
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
