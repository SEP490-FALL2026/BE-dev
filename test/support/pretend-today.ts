import type { INestApplicationContext } from '@nestjs/common';
import { businessDateAt } from '../../src/core/business-date';
import { OrganizationContextService } from '../../src/modules/organization/organization-context.service';

/** The given month and day in the fixture's fiscal year, defaulting to the demo organization's current year. */
export const dayOfTestYear = (
  monthDay: `${number}-${number}`,
  year = Number(businessDateAt(new Date(), 'Asia/Ho_Chi_Minh').slice(0, 4)),
): string => `${year}-${monthDay}`;

/**
 * Says what day the organization is on, for a test. The one seam of that day is `OrganizationContextService.businessToday`: the
 * capabilities of the organization module read it there directly, and `OrganizationReadApi.businessToday` (the door the other modules use)
 * delegates to it, so a stub here is seen by every reader of the day. A spy on the facade would not be: the capabilities of the
 * organization module never go through it, so they would keep reading the real day. Restore it with `jest.restoreAllMocks()` or the
 * returned spy's `mockRestore()`.
 */
export const pretendBusinessToday = (app: INestApplicationContext, day: string) =>
  jest.spyOn(app.get(OrganizationContextService, { strict: false }), 'businessToday').mockResolvedValue(day);
