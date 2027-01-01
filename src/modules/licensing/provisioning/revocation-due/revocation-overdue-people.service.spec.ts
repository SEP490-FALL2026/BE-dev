import type { CatalogApi } from '../../../catalog/public/catalog.api';
import type { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { DepartureReminderHook } from '../../public/licensing.extension-points';
import type { OverdueRevocationTask } from './ghost-seat-revocation-overdue.repo';
import { RevocationOverduePeopleService } from './revocation-overdue-people.service';

const today = '2026-12-07';
const usable = new Set(['it-1']);

function task(id: string, employeeId: string, hasGhostSeatDeparture: boolean): OverdueRevocationTask {
  return {
    id,
    assignmentId: `seat-${id}`,
    dueOn: '2026-12-03',
    claimedByAppUserId: null,
    assignment: { employeeId, planId: 'plan-1' },
    hasOverdueGhostSeat: false,
    hasGhostSeatDeparture,
  };
}

function build() {
  const getPlanSummaries = jest.fn().mockResolvedValue([{ planId: 'plan-1', applicationId: 'app-1' }]);
  const workDepartmentsOf = jest.fn().mockResolvedValue(new Map());
  const hook = new DepartureReminderHook();
  const service = new RevocationOverduePeopleService(
    { getPlanSummaries } as unknown as CatalogApi,
    { employeeIdsOfAccounts: jest.fn().mockResolvedValue(new Map()) } as unknown as IdentityAccessApi,
    { workDepartmentsOf, itAdminsActingFor: jest.fn().mockResolvedValue(new Map()) } as unknown as OrganizationReadApi,
    hook,
  );
  return { service, hook, workDepartmentsOf };
}

describe('people to remind about overdue revocation tasks', () => {
  it('asks once for distinct ghost seat departures and omits only the flagged tasks covered by a case', async () => {
    const { service, hook, workDepartmentsOf } = build();
    const remindedByCase = jest.fn().mockResolvedValue(new Set(['covered']));
    hook.bind({ remindedByCase });
    const reminders = await service.pageRecipients(
      today,
      [
        task('a', 'covered', true),
        task('b', 'covered', true),
        task('c', 'covered', false),
        task('d', 'uncovered', true),
      ],
      usable,
    );

    expect(remindedByCase).toHaveBeenCalledTimes(1);
    expect(remindedByCase).toHaveBeenCalledWith(['covered', 'uncovered'], today);
    expect(workDepartmentsOf).toHaveBeenCalledWith(['covered', 'uncovered'], today);
    expect(reminders).toEqual(
      new Map([
        ['c', { applicationId: 'app-1', recipients: ['it-1'] }],
        ['d', { applicationId: 'app-1', recipients: ['it-1'] }],
      ]),
    );
  });

  it('routes ordinary tasks without reading the hook', async () => {
    const { service } = build();
    const reminders = await service.pageRecipients(today, [task('a', 'holder', false)], usable);
    expect(reminders.get('a')).toEqual({ applicationId: 'app-1', recipients: ['it-1'] });
  });
});
