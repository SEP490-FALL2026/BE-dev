import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { revocationDueOn } from './departure-deadline.policy';

/**
 * The deadline of the revocations of a departure: the last working day itself (calendar day). Shared by the preview, the record of a
 * departure and the move of the last working day. Reads only; the caller writes the day.
 */
@Injectable()
export class DepartureDeadlineService {
  /** The day the IT Admin has until, for a departure whose last working day is `lastWorkingDay`. */
  revocationDueOn(lastWorkingDay: BusinessDate): Promise<BusinessDate> {
    return Promise.resolve(revocationDueOn(lastWorkingDay));
  }
}
