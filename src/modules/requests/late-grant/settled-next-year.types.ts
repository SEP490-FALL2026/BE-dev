import type { BusinessDate } from '../../../core/business-date';
import type { SettledNextYear } from './settled-next-year.policy';

export interface SettledRequestFacts {
  id: string;
  type: 'GRANT' | 'GROUP_GRANT' | 'RENEWAL' | 'SERVICE_ACCOUNT';
  beneficiaryEmployeeIds?: readonly string[];
  planId: string | null;
  termMonths: number | null;
  termUntilYearEnd?: boolean;
  expectedEndDate: BusinessDate | null;
  budgetYear: number | null;
  amountMonths?: number | null;
  nextYearAmountMinor: bigint | null;
  monthlyPriceMinor?: bigint | null;
  amountCurrency: string | null;
}

export interface SettledNextYearLookup {
  /** One person's projected hold. A single-person request may pass null. */
  of(requestId: string, employeeId: string | null): SettledYearStartSeat | null;
}

export interface SettledYearStartSeat extends SettledNextYear {
  kind: 'K1' | 'K2';
  employeeId: string;
}

export type SeatHold = Pick<SettledNextYear, 'months' | 'monthlyMinor' | 'extraMonths' | 'grantedOn'>;

export interface NewSeatHold extends SeatHold {
  requestId: string;
  budgetYear: number;
  employeeId: string;
}
