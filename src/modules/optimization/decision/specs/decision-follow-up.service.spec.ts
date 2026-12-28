import type { OperatingParametersApi } from '../../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { DecisionFollowUpService } from '../decision-follow-up.service';
import type { DecisionLeaveService } from '../decision-leave.service';
import type { DecisionReminderService } from '../decision-reminder.service';
import type { DecisionRoutingService } from '../decision-routing.service';
import type { DecisionTransferService } from '../decision-transfer.service';

describe('DecisionFollowUpService', () => {
  it('M74/M75 pauses and resumes leave before routing, and reports both counts', async () => {
    const today = '2026-12-04';
    const now = new Date(`${today}T03:00:00.000Z`);
    const transfers = { pause: jest.fn().mockResolvedValue(1), resume: jest.fn().mockResolvedValue(2) };
    const leave = { pause: jest.fn().mockResolvedValue(3), resume: jest.fn().mockResolvedValue(4) };
    const routing = { routeNew: jest.fn().mockResolvedValue(5), watchHeads: jest.fn().mockResolvedValue(6) };
    const reminders = {
      noticeOverdue: jest.fn().mockResolvedValue(7),
      remindExemptions: jest.fn().mockResolvedValue(8),
    };
    const service = new DecisionFollowUpService(
      {
        getOrganization: jest.fn().mockResolvedValue({ id: 'org' }),
        businessToday: jest.fn().mockResolvedValue(today),
      } as unknown as OrganizationReadApi,
      {
        getValue: jest.fn().mockResolvedValue('5'),
        getNonWorkingDates: jest.fn().mockResolvedValue(new Set()),
      } as unknown as OperatingParametersApi,
      transfers as unknown as DecisionTransferService,
      routing as unknown as DecisionRoutingService,
      reminders as unknown as DecisionReminderService,
      leave as unknown as DecisionLeaveService,
    );

    await expect(service.run(now)).resolves.toMatchObject({ pausedForLeave: 3, resumedFromLeave: 4, routed: 5 });
    const day: unknown = expect.objectContaining({ organizationId: 'org', today, now });
    expect(leave.pause).toHaveBeenCalledWith(day);
    expect(leave.resume).toHaveBeenCalledWith(day);
    expect(transfers.resume.mock.invocationCallOrder[0]).toBeLessThan(leave.pause.mock.invocationCallOrder[0]);
    expect(leave.pause.mock.invocationCallOrder[0]).toBeLessThan(leave.resume.mock.invocationCallOrder[0]);
    expect(leave.resume.mock.invocationCallOrder[0]).toBeLessThan(routing.routeNew.mock.invocationCallOrder[0]);
  });
});
