import type { BusinessDate } from '../../../core/business-date';

/** The current budget of a Cost Center and a year, as the check of a request reads it (`US-06-12`). */
export interface YearBudgetFacts {
  versionId: string;
  currency: string;
  /** Base and reserve together. */
  totalMinor: bigint;
  /** The EFFECTIVE base: the base of the approved version plus the adjustments approved for the year (`AD-1`, `QĐ-111bh`): what the department may spend without the reserve (`BR-MF1-06e`). */
  baseMinor: bigint;
  /** The reserve of the approved version: what is left to use, with the head's confirmation, once the base is gone. */
  reserveMinor: bigint;
  /** The base of the approved version itself, before the adjustments: the starting point that is kept. */
  versionBaseMinor: bigint;
  /** What the adjustments approved for the year added to (positive) or took from (negative) the base of the version. */
  adjustmentMinor: bigint;
  /** What the commitments attached to the budget hold now. */
  heldMinor: bigint;
  /** What has become an expense in the year. */
  spentMinor: bigint;
  /** Estimated remaining-year cost of active K2 seats not backed by a HELD commitment in this Cost Center. */
  runningUncommittedMinor: bigint;
}

export interface MonthSliceInput {
  month: BusinessDate;
  seatCount: number;
}

export interface MonthReleaseInput {
  month: BusinessDate;
  amountMinor: bigint;
}

/** What a request holds against the budget of a Cost Center: one amount for each year its binding payments fall in. */
export type CommitmentFlag = 'APPROVED_DESPITE_CROSS_CHECK';

export interface CommitmentHoldInput {
  flags?: readonly CommitmentFlag[];
  organizationId: string;
  requestId: string;
  costCenterId: string;
  /** The check the decision kept: the snapshot the commitments are made on. */
  snapshotCheckId: string;
  currency: string;
  now: Date;
  /** The cost that falls on the company in the one year, in the reporting currency: exactly one entry, of the current year (`BR-MF1-07d`). */
  items: readonly { year: number; amountMinor: bigint }[];
  /**
   * What one seat costs a month in the reporting currency, rounded up: what the release by day takes from (`RV-07`, `M-10`). Null or absent
   * for a price that is not by the month (a one-time price), whose commitment is never released by day.
   */
  seatMonthlyMinor?: bigint | null;
  /** Monthly seat counts for K2 commitments; omitted or empty for K1/K4. */
  months?: readonly MonthSliceInput[];
}

/**
 * What the pass of 01/01 holds for the requests whose right goes on into the new year or that were approved and not yet granted (`FR-5.8`(6),
 * `QĐ-109a`): one commitment for each request, for the year, in the Cost Center of the department that bears it, whatever the budget says.
 */
export interface YearStartHoldInput {
  organizationId: string;
  /** The year that begins; the day it is made on is only for the record. */
  year: number;
  now: Date;
  items: readonly {
    requestId: string;
    costCenterId: string;
    flags?: readonly CommitmentFlag[];
    /** The reporting currency: the amounts are converted by the caller, as for the commitment of an approval. */
    currency: string;
    /** The cost of the year, above nothing. */
    amountMinor: bigint;
    /** What one seat costs a month, kept for the release by day of a later slice. */
    seatMonthlyMinor: bigint;
    /** Monthly seat counts for K2 commitments; omitted or empty for K1/K4. */
    months?: readonly MonthSliceInput[];
  }[];
}

/**
 * What the pass held: the commitments it made, the requests that already held one for the year (left as they were), and those it refused
 * because the approved budget of the year is in another currency than theirs (nothing of two currencies is added together).
 */
export interface YearStartHoldResult {
  created: { requestId: string; commitmentId: string; costCenterId: string; attachedVersionId: string | null }[];
  alreadyHeld: string[];
  refused: { requestId: string; reason: 'CURRENCY_MISMATCH' }[];
}

/** A commitment as it was made: attached to the current budget of its year, or waiting for one. */
export interface HeldCommitment {
  id: string;
  year: number;
  amountMinor: bigint;
  attachedVersionId: string | null;
}

/**
 * Why money held for a request goes back to the budget (`US-06-06`). Finance letting a remainder go has its own route. `REVOKED` and
 * `LATE_GRANT` are the release by day of one seat (`RV-07`, `M-06`, `M-10`): the right was taken back, or granted after its commitment began.
 * `GRANTED_FROM_POOL`: a K4 key was given from the pool, so the price held is not spent (`QĐ-106d`).
 */
export type CommitmentReleaseReason =
  | 'REQUEST_CANCELLED'
  | 'REQUEST_WITHDRAWN'
  | 'GRANT_FAILED'
  | 'PARTICIPANT_WITHDRAWN'
  | 'REVOKED'
  | 'LATE_GRANT'
  | 'GRANTED_FROM_POOL'
  | 'TRANSFER_EFFECTIVE';

/** What goes back to the budget when a request ends or a share of it is withdrawn. */
export interface CommitmentReleaseInput {
  requestId: string;
  reason: CommitmentReleaseReason;
  /**
   * Absent: everything still held goes back, and the part that already became an expense stays. Present: these amounts go
   * back, one for each year named, which is how a share, or what is not yet spent, is released. When `months` is present on
   * a K2 monthly-sliced commitment, the release spreads per month and caps each month at its remaining held amount.
   */
  amounts?: readonly { year: number; amountMinor: bigint; months?: readonly MonthReleaseInput[] }[];
  /**
   * What caused it, kept on the release (`revocationTask:<id>`, `grantTask:<id>`): a commitment that already gave money back for the same
   * reason and reference gives nothing again, so the event is released once whatever repeats it.
   */
  reference?: string;
  /** Set for a license-lot invoice (`REQUEST`, `STOCK`, `REPLACEMENT`, `OPENING`) to allocate across CC and lot pool buckets. */
  licenseLotId?: string | null;
  /** Confirmation month (`YYYY-MM-01`) for license-lot invoice allocations; defaults to `serviceMonth`. */
  allocationMonth?: BusinessDate | null;
  /** Active non-withdrawn beneficiary count `m` of a `REQUEST` lot at confirmation time. */
  lotBeneficiaryCount?: number | null;
  now: Date;
}

/**
 * A commitment of a request as the release by day of one seat reads it (`RV-07`), with its row locked until the transaction ends: the year,
 * where it came from (the approval, or the pass of 01/01, which counts from January), what one seat costs a month in it (null when it was
 * made before that was kept, or for a one-time price) and what it still holds.
 */
export interface SeatCommitment {
  requestId: string;
  year: number;
  origin: 'APPROVAL' | 'YEAR_START';
  seatMonthlyMinor: bigint | null;
  heldMinor: bigint;
  /** Monthly slice dates (`YYYY-MM-01`) when this commitment is monthly-sliced (K2); empty/absent otherwise. */
  months?: readonly BusinessDate[];
  /**
   * The references of the releases this commitment already gave the day a transfer took effect (reason `TRANSFER_EFFECTIVE`,
   * `transfer:<transferId>:assignment:<assignmentId>`), read from its ledger under the same lock: what tells the release by day of a right
   * that this commitment has given back for it already, whoever asks for the revocation (MF3-B review, D-86).
   */
  transferReleases: readonly string[];
}

/** A commitment after money went back: what was released now, what it still holds, and whether none is left. */
export interface ReleasedCommitment {
  id: string;
  year: number;
  releasedMinor: bigint;
  heldMinor: bigint;
  released: boolean;
}

/** What one commitment was made for, as another context counts it. */
export interface CommittedAmount {
  requestId: string;
  year: number;
  amountMinor: bigint;
  currency: string;
}

/** A commitment a request holds, with what is left of it to be invoiced against (`PI-1`): nothing once it is let go or became an expense. */
export interface RequestCommitment {
  id: string;
  year: number;
  costCenterId: string;
  state: 'HELD' | 'RELEASED' | 'EXPENSED';
  amountMinor: bigint;
  remainingMinor: bigint;
}

/** What a request still holds and has not spent or given back, in one currency: the part of a commitment that going back to the budget would free. */
export interface HeldAmount {
  requestId: string;
  currency: string;
  heldMinor: bigint;
}

/**
 * What Finance signed for a purchase invoice (`PI-1`, `D3`): the one invoice the budgets write, booked to the month the purchase pays for. The
 * figures are in the reporting currency (VND, `QĐ-111an`) and are what was taken out of the company (`R-4`).
 */
export interface PurchaseInvoiceRecordInput {
  organizationId: string;
  /** The purchase invoice of the requests context; it comes once. */
  purchaseInvoiceId: string;
  /** The request the commitment is held for; null for an invoice of a subscription. */
  requestId: string | null;
  /** Set for an invoice of a subscription (a renewal): it is booked as a line of the subscription, with no commitment. */
  subscriptionId: string | null;
  vendorId: string;
  number: string;
  issuedOn: string;
  /** The first day of the month the purchase pays for: the month and the year the expense belongs to. */
  serviceMonth: string;
  netMinor: bigint;
  deductibleTaxMinor: bigint;
  nonDeductibleTaxMinor: bigint;
  /** What the purchase invoice already says about the count and the price of one (`R-44`). */
  matchResult: 'MATCHED' | 'PRICE_QUANTITY_EXCEPTION';
  /** The Cost Center of the department that held the right in the service month (`R-51`); null for an invoice of a subscription. */
  chargedCostCenterId: string | null;
  /**
   * Set for the invoice of a `K1` the IT Admin bought and whose grant then failed (`QĐ-104k`(4), `US-12-17` AC-11): it is a line of the Cost Center not
   * allocated, shown with the department of the user, and no expense of any Cost Center; no commitment is taken down by it.
   */
  unallocated: { reason: 'K1_GRANT_FAILED'; departmentId: string } | null;
  /** Pool variance figures captured for a pooled-quota seat invoice; null or omitted for K1/K4. */
  poolFigures?: InvoicePoolFigures | null;
  /** Per-month allocation plan for a K1 annual (12-month, qty 1) invoice; omitted for all other invoices. */
  k1Annual?: {
    /** Tier 0 advisory lock subject key: root assignment id, or `req:<requestId>` before an assignment exists. */
    lockSubjectKey: string;
    /** Optional per-month Cost Center & Request mapping when confirmed after one or more transfers. */
    monthAllocations?: readonly {
      month: BusinessDate;
      costCenterId: string;
      requestId: string | null;
    }[];
  } | null;
  /** Set for a license-lot invoice (`REQUEST`, `STOCK`, `REPLACEMENT`, `OPENING`) to allocate across CC and lot pool buckets. */
  licenseLotId?: string | null;
  /** Confirmation month (`YYYY-MM-01`) for license-lot invoice allocations; defaults to `serviceMonth`. */
  allocationMonth?: BusinessDate | null;
  /** Active non-withdrawn beneficiary count `m` of a `REQUEST` lot at confirmation time. */
  lotBeneficiaryCount?: number | null;
  now: Date;
}

/** Pool variance figures stored on an invoice row (`invoices.pool_*`). */
export interface InvoicePoolFigures {
  expectedMinor: bigint | null;
  varianceMinor: bigint;
  varianceMonth: BusinessDate;
  inReview: boolean;
}

/** Recorded invoice metadata for a purchase invoice as read back by the requests module. */
export interface RecordedPurchaseInvoiceInfo {
  subscriptionId: string | null;
  poolFigures: InvoicePoolFigures | null;
}

export interface PurchaseInvoiceRecorded {
  invoiceId: string;
  /** Where it was booked: into a commitment, as an expense of a Cost Center with no commitment, as a line of a subscription or as a line not allocated. */
  booking: 'COMMITMENT' | 'COST_CENTER' | 'SUBSCRIPTION' | 'UNALLOCATED';
  commitmentId: string | null;
  costCenterId: string | null;
  subscriptionId: string | null;
  /** The price before tax and the tax that cannot be deducted. */
  actualCostMinor: bigint;
  /** What of the price took the commitment down. */
  appliedMinor: bigint;
  matchResult: 'MATCHED' | 'TAX_ONLY' | 'PRICE_QUANTITY_EXCEPTION';
}

/** The money Finance or the IT Admin records for a case outside the process (`SBF-07a`, R-45): spent with a proof of payment, in dong, with no commitment. */
export interface OutOfProcessSpendInput {
  organizationId: string;
  /** The case of the usage context; its money is the one invoice of the case. */
  caseId: string;
  vendorId: string;
  amountMinor: bigint;
  /** The Cost Center that bears it; null = not allocated to a department yet. */
  costCenterId: string | null;
  /** The day the money is recorded: the month of it is the month and the year the expense belongs to. */
  recordedOn: string;
  now: Date;
}

export interface OutOfProcessSpendRecorded {
  invoiceId: string;
  /** Where it was booked: as an expense of a Cost Center, or of no Cost Center yet. */
  booking: 'COST_CENTER' | 'UNALLOCATED';
}

export interface K1YearStartApplyInput {
  year: number;
  items: readonly {
    requestId: string;
    commitmentId: string;
    costCenterId: string;
    invoiceIds: readonly string[];
  }[];
}

export interface K1TransferAllocationInput {
  lockSubjectKey: string;
  invoiceIds: readonly string[];
  billingAnchorOn: BusinessDate;
  endedOn: BusinessDate;
  oldCostCenterId: string;
  newCostCenterId: string;
  oldRequestIds: readonly string[];
  newRequestId: string | null;
  reference: string;
  now: Date;
}

export interface ExcessLicenseGrantInput {
  organizationId: string;
  licenseLotId: string;
  licenseKeyId: string;
  grantRequestId: string;
  costCenterId: string;
  keyCostBorneBeforeGrant: boolean;
  grantMonth: BusinessDate;
  effectiveBeneficiaryCount: number;
  reference: string;
  now: Date;
}

export interface ExcessLicenseGrantRecorded {
  kind: 'OWN_REQUEST' | 'ALREADY_BORNE' | 'EXCESS_LICENSE';
  chargeMinor: bigint;
  markCostBorne: boolean;
  releaseCommitmentAll: boolean;
}

export interface LotWithdrawalAfterInvoiceInput {
  licenseLotId: string;
  requestId: string;
  costCenterId: string;
  withdrawalMonth: BusinessDate;
  reference: string;
  now: Date;
}
