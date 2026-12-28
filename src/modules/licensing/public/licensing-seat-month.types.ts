import type { BusinessDate } from '../../../core/business-date';

/** The actual grant and recorded final day from the original grant task of an approved person. */
export interface SeatTermOfRequest {
  requestId: string;
  employeeId: string;
  grantedOn: BusinessDate | null;
  expectedEndDate: BusinessDate | null;
}

/**
 * A seat of a pool of K2 seats on a subscription that is in force on some day of a month, as the cost of the month reads it (`SM-1`): who holds
 * it, the days it is in force, and the request that asked for it (the commitment of the seat is the one of that request).
 */
export interface SeatOfMonth {
  assignmentId: string;
  subscriptionId: string;
  planId: string;
  /** The person who holds the seat, or who answers for a service account. */
  employeeId: string;
  kind: 'PERSONAL' | 'SERVICE';
  /** The department that owns a service account (`QĐ-86c`): every day of it is that department's, whoever answers for it. Null for a personal seat. */
  owningDepartmentId: string | null;
  /** The day the right begins. */
  heldFrom: BusinessDate;
  /** The first day the seat is no longer held; null while it is open. */
  heldUntil: BusinessDate | null;
  /** The request whose grant or extension made the seat; null for a seat no request made. */
  requestId: string | null;
  previousRequestId: string | null;
  /** The preceding seat's expected last day when the latest task was an extension. */
  renewedEnd: BusinessDate | null;
  /** Set when the seat is a spending-approver role right (`D16-AL`); absent for ordinary seats. */
  roleRight?: true;
}

export type SeatInForceSource =
  'BASELINE' | 'HANDOVER' | 'REQUEST' | 'RENEWAL_CARRY' | 'MACHINE_ACCOUNT_CONVERSION' | 'ROLE_RIGHT';

/**
 * A seat of a pool of K2 seats on a subscription that is in force on a given business day, with its assignment source
 * and holder/owning-department facts used to classify running uncommitted cost.
 */
export interface SeatInForce {
  assignmentId: string;
  subscriptionId: string;
  planId: string;
  requestId: string | null;
  previousRequestId: string | null;
  renewedEnd: BusinessDate | null;
  source: SeatInForceSource;
  kind: 'PERSONAL' | 'SERVICE';
  employeeId: string;
  owningDepartmentId: string | null;
  heldFrom: BusinessDate;
  heldUntil: BusinessDate | null;
  /** The last day the right was given for (`expected_end_date`); null when it has none. The seat stays in force until it is taken back, so this does not end `heldUntil`. */
  expectedEndOn: BusinessDate | null;
  /** Set when the seat is a spending-approver role right (`D16-AL`); absent for ordinary seats. */
  roleRight?: true;
}

/** Active K1 seat without a linked Request (`K-A2`), used to compute running uncommitted cost and `NO_PRICE` flags. */
export interface UnrequestedK1SeatInForce {
  assignmentId: string;
  planId: string;
  source: SeatInForceSource;
  kind: 'PERSONAL' | 'SERVICE';
  employeeId: string;
  owningDepartmentId: string | null;
  heldFrom: BusinessDate;
  heldUntil: BusinessDate | null;
  /** The last day the right was given for (`expected_end_date`); null when it has none. */
  expectedEndOn: BusinessDate | null;
  billingAnchorOn: BusinessDate | null;
  referenceMonthlyPriceMinor: bigint | null;
}

/** Locked renewal target snapshot of a prior subscription line. */
export interface PriorLineLockedTarget {
  subscriptionLineId: string;
  renewalOn: BusinessDate;
  target: number;
}
