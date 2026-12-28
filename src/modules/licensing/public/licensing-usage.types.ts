import type { BusinessDate } from '../../../core/business-date';

export type PersonalRightStatus = 'UPCOMING' | 'PROVISIONING' | 'ACTIVE' | 'EXPIRED' | 'REVOKING' | 'ENDING' | 'ENDED';

/** The days a person held a seat of an application on one assignment: what usage is read against (`FR-4.8`, `FR-4.9`). */
export interface AssignmentInterval {
  assignmentId: string;
  /** The first assignment of the chain of renewals this one belongs to: one chain is one seat. */
  chainRootId: string;
  planId: string;
  applicationId: string;
  employeeId: string;
  /** The first day of the seat (`valid_from`). */
  from: BusinessDate;
  /** The day the seat ends, exclusive; null while it is open. */
  until: BusinessDate | null;
  /**
   * The first day the seat could be used (`QĐ-77n`): the later of the `valid_from` of the first assignment of its chain and the day its grant
   * task was completed; the `valid_from` when no grant task was made (a seat of the baseline); null while its grant task is still open (the
   * invitation or the grant waits): such a seat is never judged.
   */
  usableOn: BusinessDate | null;
}

export interface AssignmentIntervalFilter {
  /** The plans, or every plan of the application; one of the two. */
  planIds?: readonly string[];
  applicationId?: string;
  employeeIds?: readonly string[];
  from: BusinessDate;
  to: BusinessDate;
}

/** A person who holds a seat under an account identifier. */
export interface AccountIdentifierHolder {
  normalizedAccountIdentifier: string;
  employeeId: string;
}

export interface AccountOwnerFilter {
  applicationIds: readonly string[];
  from: BusinessDate;
  to: BusinessDate;
  by: { normalizedIdentifiers: readonly string[] } | { employeeIds: readonly string[] };
}

export interface AccountOwner {
  applicationId: string;
  normalizedIdentifier: string;
  employeeId: string;
  from: BusinessDate;
  /** Exclusive; null while open. */
  until: BusinessDate | null;
  isMachineAccount: boolean;
}

/** One personal software right of an employee for `GET /me/personal-data`. */
export interface PersonalRight {
  applicationName: string;
  planName: string;
  status: PersonalRightStatus;
  validFrom: BusinessDate;
  validUntil: BusinessDate | null;
}
