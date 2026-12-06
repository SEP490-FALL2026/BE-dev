/**
 * Why the review of the accounts at the vendor, or a case outside the process, refuses (RC-2): there is none of that id, it was decided or closed
 * already, the closing is not one the outcome can have (a proof of payment missing, an amount that is not above nothing, fields that belong to
 * another outcome), the software has no vendor to book the money to, the Cost Center is not one, or a file is not the proof of payment of the
 * person who closes it.
 */
export type VendorAccountReviewRefusal =
  | 'NOT_FOUND'
  | 'ALREADY_DECIDED'
  | 'NOT_IN_CHARGE'
  | 'OWN_DISCREPANCY'
  | 'CASE_NOT_FOUND'
  | 'CASE_ALREADY_CLOSED'
  | 'DOCUMENT_REQUIRED'
  | 'DOCUMENT_INVALID'
  | 'RECORD_FIELDS_MISSING'
  | 'RECORD_FIELDS_NOT_ALLOWED'
  | 'AMOUNT_INVALID'
  | 'NO_VENDOR'
  | 'COST_CENTER_NOT_FOUND'
  | 'NUMBER_TAKEN'
  /** An invoice that is a difference (`SBF-11a`) is not a case outside the process: its money is already spent when Finance signed it (`US-13-03` AC-8, AC-11). */
  | 'DECISION_NOT_ALLOWED'
  /** A revocation closes only a case on a company asset (`US-13-05` AC-24). */
  | 'REVOKE_NOT_ALLOWED'
  /** A revocation needs the renewal or payment cancelled and a proof of it (`US-13-05` AC-25). */
  | 'REVOKE_EVIDENCE_MISSING'
  /** Only the IT Admin closes a case as revoked (`US-13-05` AC-20, AC-25). */
  | 'IT_ADMIN_ONLY'
  /** Only Finance records the money already spent and chooses the Cost Center (`SBF-07a`, `US-13-05` AC-19). */
  | 'FINANCE_ONLY'
  /** The money of the case is already recorded: it is not recorded twice (`US-13-05` AC-20). */
  | 'SPEND_ALREADY_RECORDED'
  /** A case whose money is recorded is no false alarm (`US-13-05` AC-20). */
  | 'SPEND_RECORDED';

export class VendorAccountReviewRefusedError extends Error {
  constructor(
    readonly reason: VendorAccountReviewRefusal,
    readonly problem?: string,
  ) {
    super(`The review of the accounts at the vendor refused: ${reason}${problem ? ` (${problem})` : ''}.`);
    this.name = 'VendorAccountReviewRefusedError';
  }
}
