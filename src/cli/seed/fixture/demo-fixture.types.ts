/**
 * The shape of a demo dataset of `pnpm ops:seed`. A fixture is data only: who exists, what the catalog and the shared pool hold,
 * which budgets stand and which business scenarios to bring to which state. Every write goes through the HTTP API as the actor
 * the business rules name (and the demo accounts through the demo account contract), so a fixture can never say "put this row in
 * that state". Every date is an offset from the business day the dataset is applied on (`ctx.today`).
 */
import type { DemoDevice, DemoNewDevice } from './demo-device-fixture.types';

export type { DemoDevice, DemoNewDevice };

export type DemoRole = 'EMPLOYEE' | 'IT_ADMIN' | 'FINANCE' | 'MANAGER';

export interface DemoDepartment {
  code: string;
  name: string;
  function: string;
  /** The person who heads it from the day the dataset is applied; none leaves the department without a head on purpose. */
  head: string | null;
  /** The IT Admin in charge; none leaves the department without one on purpose. */
  itAdmin: string | null;
  /** The Unit Cost Center Finance creates for it; none leaves its finance configuration incomplete on purpose. */
  costCenter: { code: string; name: string } | null;
}

export interface DemoPerson {
  code: string;
  fullName: string;
  /** The local part of the work email; the domain is the fixture's. */
  email: string;
  /** The department code the person is placed in; null: the dataset leaves them unplaced (`QĐ-93g`), the Super Admin places them later. */
  department: string | null;
  employmentType: 'STAFF' | 'CONTRACTOR' | 'FREELANCER' | 'INTERN';
  /** The one direct role of the person's sign-in account; null: no account (the Super Admin can create one to test). */
  account: DemoRole | null;
  /** Vietnamese job title sent on `POST /employees`. */
  jobTitle?: string;
  /** Days before `today` the person was hired (defaults to `HIRE_DAYS_AGO`). */
  hireDaysAgo?: number;
  /**
   * A person with a term (not `STAFF`): the contract ends this many days from today. The Super Admin writes it on the employee (D-21) and a
   * request, which names months, is cut there (`QĐ-111i`, R-38); a staff member has none (the API refuses one).
   */
  contractEndInDays?: number;
  /** The dataset locks this person's account (`org.account-states`): the later runs do not check that account against its spec (C-1). */
  lockedInDemo?: true;
  /**
   * The person is entered with no department and then placed for the first time (`QĐ-93g(3)`) in this department from a day in the FUTURE
   * (`effectiveInDays` from today), so the placement has not taken effect yet and the Super Admin can still correct it (`QĐ-113e`). With it,
   * `department` is null (the person is in no department today).
   */
  firstPlacement?: { department: string; effectiveInDays: number };
  /**
   * The person's only placement starts this many days before today (Owner 02/12/2026): a person the seed enters today starts today, and a transfer
   * needs an effective day after that start, so a transfer that takes effect today needs a start yesterday. It is `1` and only `1` (the contract
   * refuses any other); the people who transfer today and those a live demo may transfer have it (`DemoAccountsApi.backdatePlacement`, `org.placement-history`).
   */
  placedDaysAgo?: 1;
}

/** A line of a people file the Super Admin imports (`SBF-01a`): the department is a code that may be wrong on purpose. */
export interface DemoImportRow {
  code: string;
  fullName: string;
  /** The local part of the work email, or the person of the fixture whose email the line repeats (a refusal on purpose). */
  email: string | { sameAsPerson: string };
  employmentType: DemoPerson['employmentType'];
  department: string;
  jobTitle?: string;
}

/** One people file: confirmed (the people exist after it) or only previewed (kept as the screen with lines to fix). */
export interface DemoEmployeeImport {
  key: string;
  fileName: string;
  confirm: boolean;
  /** For a confirmed import, the key of its confirmation (the API answers a second one with the first). */
  idempotencyKey: string;
  rows: DemoImportRow[];
  /** The codes the preview must give the lines it refuses, in the order of the lines. */
  expectedErrors: string[];
}

export interface DemoPlan {
  key: string;
  name: string;
  provisioningType: 'K1' | 'K2' | 'K4' | 'K5';
  /** K4 only: how the plan is bound once bought (default: to an account). `DEVICE_BUNDLED` has no purchase, no price and no key. */
  keyBinding?: 'ACCOUNT' | 'DEVICE_KEY' | 'DEVICE_BUNDLED';
  tier?: string;
  controlLevel?: 'FULL' | 'PARTIAL' | 'UNCONTROLLABLE';
  revocationNote?: string;
  sharingPolicy?: 'NOT_ALLOWED' | 'ALLOWED';
  /** K4 only: the plan has an admin console at the vendor, so like a K2 plan it needs a workspace profile of two IT Admins (`QĐ-110k`, R-53). */
  hasAdminConsole?: boolean;
  /** The IT Admin who administers the plan at the vendor beside the one responsible for its subscription (default: the first other IT Admin). */
  vendorAdmin?: string;
  /** The workspace profile names no company account that owns the workspace: the subscription carries the flag `ownerAccountEmailMissing` (`QĐ-110u`). */
  withoutOwnerAccountEmail?: true;
  /**
   * The reference price of a paid plan in dong before tax (`QĐ-113a`): K1/K2 one seat for one month (a yearly price over 12, rounded up), K4 one purchase.
   * Written by `withReferencePrices` from the subscription of the plan, or by hand for a plan with no subscription; K5 has none.
   */
  referencePrice?: string;
  /** Default commitment term of a K1 plan (`1` monthly, `12` annual). */
  referenceCommitmentMonths?: 1 | 12;
}

export interface DemoApplication {
  key: string;
  name: string;
  /** What the application becomes: the system works it out from the plan (K5 internal, the others `SAAS`), the fixture only says what it expects. */
  kind: 'SAAS' | 'INTERNAL';
  vendorName?: string;
  dataSensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
  /** The functional group the application stands in, by the name of one of the seven groups the installation writes (C-O5). */
  functionalGroup: string;
  plans: DemoPlan[];
}

export interface DemoSubscriptionLine {
  plan: string;
  /** Monthly unit price in VND (`monthlyUnitPrice` on `POST /subscriptions`). */
  monthlyUnitPrice: { amount: string; currency: 'VND' };
  /** Seats bought on top of baseline rows mapped to this line. */
  freeAfterBaseline?: number;
  /** Explicit seat count when no baseline rows map to this line. */
  quantity?: number;
  /** Minimum seats required on this line (tier/minimum contract). */
  minimumSeats?: number;
}

/** The one subscription of a (application, plan) or workspace multi-line group (`QĐ-103d`). It belongs to no department. */
export interface DemoSubscription {
  key: string;
  /** Single plan key (omitted when `lines` declares one or more lines). */
  plan?: string;
  /** Multi-line declaration on `POST /subscriptions`. */
  lines?: DemoSubscriptionLine[];
  /** A period of the shared pool. A purchase made once (K4) is a lot (`DemoLot`), never a subscription. */
  kind: 'TERM';
  /** The price of one seat for one billing period, in dong (`QĐ-111an`). Omitted when `lines` specifies per-line monthly prices. */
  unitPrice?: { amount: string; currency: 'VND' };
  /** The price the vendor quotes, when it is not in dong: kept beside `unitPrice` (FX-1), never used to work anything out. */
  originalPrice?: { amount: string; currency: string };
  billingCycle: 'MONTHLY' | 'ANNUAL';
  /** The commitment of the period: 1 month for a monthly plan, 12 for an annual one. */
  termMonths: 1 | 12;
  /** Seat counting mode of a K2 period (`FIXED` default, or `MEMBERS` for monthly pay-as-you-go). */
  seatCounting?: 'FIXED' | 'MEMBERS';
  /** Whether vendor invoices after the period (`L-2`). */
  invoicedLater?: boolean;
  /** Total vendor minimum across lines on a multi-line subscription (`L-6`). */
  minimumSeatsTotal?: number;
  /** Vendor minimum seats on a single-line subscription (writes `vendorMinimumSeats` & `line.minimumSeats`). */
  minimumSeats?: number;
  /**
   * The payment day of a monthly subscription, or the renewal day of an annual one, this many days from today (negative: already past); none: a
   * monthly one runs the calendar year with no payment day, and an annual one has the year of its start.
   */
  renewalInDays?: number;
  /** An annual subscription declares the deadline to cancel this many days from today (otherwise it follows from the renewal and the notice period). */
  noticeDeadlineInDays?: number;
  /** The subscription carries no end, renewal or notice date at all (`NO_ALERT_ANCHOR`, `CONTRACT_DATA_INCOMPLETE`): only a start and the cycle. */
  withoutDates?: true;
  /** Whether the subscription renews by itself (default true). */
  autoRenew?: boolean;
  noticePeriodDays?: number;
  /** The IT Admin who answers for it (a person code). */
  responsible: string;
  /** Seats bought on top of the baseline ones: the free seats of the pool the demo can grant from. */
  freeAfterBaseline: number;
  /** Seats bought when no baseline file gives the number (K1, K4, K5). */
  quantity?: number;
}

/** A lot of licenses of a K4 plan: a purchase made once, on a day in the past, with the price of one license. A plan has one lot or more (a second purchase at another price). */
export interface DemoLot {
  key: string;
  plan: string;
  licenseCount: number;
  unitPrice: { amount: string; currency: 'VND' };
  /** Why it was bought: a key given to an account is replaced (`REPLACEMENT`), a key that goes on a machine is kept in stock (`STOCK`). */
  purpose: 'REPLACEMENT' | 'STOCK';
  /** Days before today the licenses were bought. */
  purchasedDaysAgo: number;
  /** The IT Admin who makes the lot and answers for it (a person code). */
  responsible: string;
}

/**
 * What IT read in the terms of a plan (`US-04-11`), the points of the checklist as free text; the day of the last review counts back from today.
 * A plan the fixture gives none, or an old review, is what `GET /plan-warnings` shows for the subscription whose window of review has opened.
 */
export interface DemoPlanTerms {
  plan: string;
  termsUrl?: string;
  /** Days before today the terms were last reviewed; none: the review is not dated. */
  lastReviewedDaysAgo?: number;
  aiTraining?: string;
  dataLocation?: string;
  /** For a K4 plan the number of machines a key may be installed on. */
  installLimit?: { maxDevicesPerKey: number; note?: string };
  commercialUse?: string;
  cancellationRefund?: string;
}

/** A seat the baseline file puts in the pool before the dataset starts, granted in the past. */
export interface DemoSeat {
  subscription: string;
  /** A person code: the baseline import takes personal seats only (`QĐ-110m`), a machine account is flagged after the grant. */
  holder: string;
  /** Days before today the seat was granted; the default is 130, past the 90-day tier of the optimization rules. */
  grantedDaysAgo?: number;
  /** The seat ends this many days from today. */
  endInDays?: number;
}

/**
 * The budget cycle of a year (`QĐ-111z`): the annual ceiling of the software budget and the shared-pool reserve (there is no ceiling per
 * department any more). The submission deadline is `submissionOffsetDays` after the day the seed runs (0 = that very day: the cycle is open
 * on that day, so the heads send their `BM-10`); once a version of the year is to be sent the seed moves the deadline to the day before the seed and leaves it
 * there, as the cycle of a year with versions is locked (`QĐ-111z`). The decision deadline is `decisionOffsetDays` after the day of the seed. `open: false`
 * leaves the cycle a draft.
 */
export interface DemoCycle {
  annualCeiling: string;
  sharedPoolReserve: string;
  submissionOffsetDays: number;
  decisionOffsetDays: number;
  open: boolean;
}

/** The approved budget of the current year of a department: `BM-10` of its head (one amount, one file), then Finance's version. */
export interface DemoBudget {
  department: string;
  /**
   * The amount of `BM-10` and the base of the version; the seed types the reserve as an amount, the share `reserve` names or 10 % of the base. For a department with
   * a `light` it is only the value the day does not decide: the base is counted from the day of the seed (`baseFor`, SPEC S24).
   */
  base: string;
  /** The light the department shows at the close of the latest month, which the base is counted for; none: the amount above is kept. */
  light?: 'UNDER' | 'GREEN' | 'YELLOW';
  /**
   * The department is tight on purpose: its base and its share of reserve are counted from the day of the seed so that each Request of the
   * department, in the order the fixture sends them, gets the outcome its target names (within the base, using the reserve, blocked).
   */
  tight?: true;
  /** Finance types the reserve as this share of the base (default: the seed's 10 %) and gives the reason, which carries the tag of the dataset. A department whose version is built from the baseline types none: 0. */
  reserve?: { percent: number; reason: string };
  note?: string;
}

/**
 * A transfer of the budget of the year (`SBF-11`, budget-review-v2): Finance makes it at once, with the code of the mail, once the cycle is locked; it is approved as it is made.
 */
export interface DemoBudgetAdjustment {
  /** Tags the reason, so a rerun finds what an earlier run made. */
  key: string;
  kind: 'TRANSFER';
  /** The department whose Cost Center gives. */
  from: string;
  /** The department whose Cost Center receives. */
  to: string;
  amount: string;
  reason: string;
  transferReason?: 'COST_CENTER_CHANGE';
}

/** A vendor contract with a PDF, resting on the subscriptions (K2) and the lots (K4) it names. */
export interface DemoContract {
  number: string;
  name: string;
  /** The key of the application whose vendor is the other party. */
  application: string;
  /** The keys of the subscriptions the contract rests on. */
  subscriptions: string[];
  /** The keys of the lots the contract rests on (a lot names its contract itself). */
  lots?: string[];
  openEnded?: boolean;
}

/**
 * What the simulated reader of invoices (`AI_PROVIDER_MODE=SIMULATED`) finds in the PDF of an invoice, carried in the marker of the file
 * (`withSimInvoiceMarker`): `UNAVAILABLE` and `UNREADABLE` make the reading fail; `OK` gives the texts below, each printed on the invoice exactly as written
 * (they are the spans the reading checks, so a text the page does not hold is a field to check by hand). `{today}`, `{month}` (the service month, `YYYY-MM`) and
 * `{from}`/`{to}` (the second and the last day of the month, `DD/MM/YYYY`: a range that does not start on the 1st is a period to check) stand for the days of the run. Figures that differ from what IT enters on the invoice are the
 * mismatch of the reconciliation (F5).
 */
export type DemoInvoiceReading =
  | { outcome: 'UNAVAILABLE' }
  | { outcome: 'UNREADABLE' }
  | {
      outcome: 'OK';
      currency: string;
      issuedOn: string;
      period: string;
      quantity: string;
      unitPrice: string;
      amount: string;
      /** More text printed on the invoice (for example another currency code that makes `$` ambiguous). */
      note?: string;
    };

/** A purchase invoice IT sends to Finance (`PI-1`), with the state it is left in. */
export interface DemoInvoice {
  /** The vendor's number of the invoice (also the tag that finds it again). */
  number: string;
  /** The key of the subscription it pays for, or of the lot (`lot`), or of the Request (`request`, a K1 seat bought for it). */
  subscription?: string;
  lot?: string;
  request?: string;
  quantity: number;
  target: 'SUBMITTED' | 'CONFIRMED' | 'RETURNED';
  /** Offset in calendar months from D0's month (e.g. -1 for the previous ended month; default 0). */
  serviceMonthOffset?: number;
  /** When set on a CONFIRMED invoice that opens a discrepancy case, Finance closes the case via API. */
  closeDiscrepancy?: {
    outcome: 'EXPLAINED' | 'OUT_OF_PROCESS_SUSPECTED' | 'EXCHANGE_RATE_LINE_PRICE_UPDATED';
    reason: string;
  };
  /** The IT Admin who sends it, when it is not the one who answers for the subscription or the lot. */
  responsible?: string;
  /** Optional non-deductible tax in VND (e.g., GTGT 10% on W9-INV-11). */
  nonDeductibleTaxAmount?: string;
  /** Optional foreign-currency exchange block (e.g., USD on W9-INV-12 using seeded MANUAL rate table). */
  exchange?: {
    currency: string;
    rate: string;
    unitPriceAmount: string;
    netOriginalAmount: string;
  };
  /** What the reader finds: none ⟹ the PDF is read by nobody (no reading is asked). */
  reading?: DemoInvoiceReading;
}

/** A line of `BM-10`: software a department expects to need in the year, for how many people, at what price and for how many months. */
export interface DemoBudgetLine {
  software: string;
  plan: string;
  seats: number;
  /** VND a seat a month, before tax. */
  monthlyPrice: number;
  months: number;
  reason: string;
}

/**
 * Where the budget of the next year of a department is left for the demo to carry on from (Owner 02/12/2026): its head has sent `BM-10` to the cycle of
 * the next year, and the seed then locks the cycle (`lockBudgetCycle`) so Finance can build the version and send it to the spending approver the same day.
 * No version is made and nothing is sent to the spending approver. A department with no head sends no `BM-10`: Finance builds its version from the baseline.
 */
export interface DemoNextYear {
  department: string;
  /** The amount the head asks in `BM-10`. */
  requestedAmount: string;
  note?: string;
  /** Target stage in Y+1: proposal only, draft version, sent version, or returned (`CHANGES_REQUESTED`). */
  stage: 'PROPOSAL_SUBMITTED' | 'DRAFT' | 'SENT' | 'CHANGES_REQUESTED';
  base: string;
  /**
   * The amount (of `BM-10` and of the base of the version) is counted from the baseline seats of the department, a year of each (`nextYearBaselineAmount`),
   * plus `reserveBufferPercent` (default 10%), so what a department holds for the year covers its seats by construction.
   */
  fromBaselineSeats?: true;
  /** Reserve buffer added on top of `nextYearBaselineAmount` when `fromBaselineSeats` is true (default 10). */
  reserveBufferPercent?: number;
}

/** The states a scenario request is brought to, each by the actions of the people the routing names. */
export type DemoRequestTarget =
  | 'PENDING'
  | 'WAITING_CONTROLLED'
  | 'REJECTED'
  | 'WITHDRAWN'
  /** Sent back by the head to add what is missing (`Trả về bổ sung`), then withdrawn by the requester (`QĐ-113d`). */
  | 'WITHDRAWN_AFTER_RETURN'
  | 'AWAITING_SPEND_SUBMISSION'
  | 'AWAITING_SPEND_DECISION'
  | 'AWAITING_EXECUTION'
  | 'AWAITING_IT_ASSESSMENT'
  | 'RESERVE_UNCONFIRMED'
  | 'BLOCKED'
  | 'COMPLETED'
  | 'AWAITING_REQUESTER_REVISION'
  | 'IT_REJECTED'
  | 'EXECUTING'
  | 'FAILED'
  /** Where a request is that a job may cancel later (the head of its sender is blocked): both are the end of the scenario. */
  | 'PENDING_OR_CANCELLED'
  /** Closed by the IT Admin because the person it was for left (`BENEFICIARY_LEFT`), after the departure is recorded. */
  | 'CANCELLED'
  /** A request of a group sent back by IT closes its line after the grant failed and the sender withdrew the line (`QĐ-113d`). */
  | 'AWAITING_IT_CLOSE'
  /** Sent back by the head, then sent again by the requester with the `replyNote` of the scenario: it waits for the head once more. */
  | 'PENDING_AFTER_REPLY';

/** The step that refuses, or sends back, a request the scenario does not bring to the end. */
export type DemoRequestStep = 'NEED' | 'ASSESSMENT' | 'SPEND';

export interface DemoRequestScenario {
  key: string;
  requester: string;
  /** For a group request: the people it is for (the head sends it, not among them). */
  beneficiaries?: string[];
  /** A plan of the catalog, or a proposal of software that is not in it. */
  plan?: string;
  /**
   * A proposal of software outside the catalog (case B). With `existingApplication` (the key of an application of the catalog) and
   * `plannedPlanName` it is the short case B: the application is known, the plan is not (DEMO-1).
   */
  proposal?: {
    softwareName: string;
    homepageUrl: string;
    dataDescription: string;
    expectedUsers: number;
    existingApplication?: string;
    plannedPlanName?: string;
  };
  /**
   * The time of use the request asks for, in whole months (`QĐ-111i`, RQ-2): `K1` 1 to 12, `K2`/`K5` 1 to 12 (a person with a term must give
   * months), null for a right with no end (`K2`/`K5` of a staff member) and for `K4`, which asks for none. The end date follows from it.
   */
  termMonths: number | null;
  target: DemoRequestTarget;
  /** For `REJECTED`: the step that refuses (default `NEED`, the head); `SPEND` is the spending approver, and the request then stands at the stage `REFUSED`. */
  rejectAt?: Extract<DemoRequestStep, 'NEED' | 'SPEND'>;
  /** For `AWAITING_REQUESTER_REVISION`: the step that sends it back to its requester (`SPEND` only for a request of one step). */
  returnAt?: DemoRequestStep;
  /** For a group request: the people the spending approver refuses (the others are approved) and who get no task of grant. */
  rejectedLines?: string[];
  /** For `IT_REJECTED`: the plan of the catalog IT points the requester at instead (a key of the fixture). */
  alternativePlan?: string;
  /** The person who reads the request instead of its requester, when the requester cannot sign in any more (R57, C-2). */
  readAs?: string;
  /**
   * A job of the system (not the seed) closes this request after the seed ends, because the person it is for left or moved (`QĐ-110d`, `QĐ-110o`):
   * it is left where `target` puts it, and a rerun that finds it `CANCELLED` for exactly that cause counts it as present (`--continue` stays exit 2). The values are `request.cancellation.cause` as the system writes it.
   */
  closedBySystem?: 'SYSTEM_BENEFICIARY_LEFT' | 'SYSTEM_BENEFICIARY_TRANSFERRED';
  /** The head confirms the use of the reserve with the batch, so the request goes on to the spending approver. */
  confirmReserve?: boolean;
  /** For COMPLETED or AWAITING_EXECUTION, how IT grants the seat: from the pool, buying a seat (or a key), or a free key of the key store. */
  grant?: 'POOL' | 'PURCHASE' | 'KEY';
  /** The IT Admin does the grant (default: the one in charge of the requester's department). */
  grantedBy?: string;
  /** For `EXECUTING`: the task of the grant is taken by the IT Admin (`IN_PROGRESS`) instead of waiting in the queue. */
  task?: 'IN_PROGRESS';
  /** For `PENDING_AFTER_REPLY`: the note the requester writes when sending it again (`replyNote`). */
  replyNote?: string;
  /** The requests of one requester that are sent in one ticket (`POST /request-tickets`) share this key; each is then driven on its own. */
  ticket?: string;
  /** The completed Request whose granted seat this Request replaces (GH-4 plan switch). */
  switchFrom?: string;
  /** A scenario that must run in two moments (another request is decided between them) is two entries with the same `key`, the second with `phase: 2`. */
  phase?: number;
  /** A note for the developer (README, report, step title); never sent to the API. */
  summary: string;
  /** The business reason the requester writes: what the work is for, as a real person would say it. Sent as `businessReason` (or `purpose` of a proposal). */
  reason: string;
}

/** A draft that is saved and never sent (`POST /access-requests/drafts`): an individual one or one for a group; it counts for no weekly limit. */
export interface DemoDraft {
  key: string;
  requester: string;
  kind: 'INDIVIDUAL' | 'GROUP';
  plan: string;
  beneficiaries?: string[];
  termMonths: number | null;
  reason: string;
}

/** A holder's SaaS report and the point in its handling where the demo leaves it. */
export interface DemoSaasIssue {
  key: string;
  reporter: string;
  plan: string;
  description: string;
  end: 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'REOPENED' | 'WAITING_PROVIDER' | 'DUPLICATE';
  reporterReply?: string;
  duplicateOf?: string;
}

export interface DemoNotice {
  key: string;
  sender: string;
  employee: string;
  kind: 'LONG_LEAVE' | 'DEPARTURE' | 'DEPARTMENT_TRANSFER_OUT';
  proposedInDays: number;
  /** For a transfer: the department the person goes to. */
  toDepartment?: string;
  note: string;
  handling?: 'LINK' | 'REJECT' | 'RECORD';
  returnInDays?: number;
}

/** A baseline seat returned by its holder, either revoked by IT or waiting for IT. */
export interface DemoReturn {
  key: string;
  holder: string;
  /** The key of the subscription (the key of its plan) the seat is in. */
  subscription: string;
  reason: string;
  /** IT completes the revocation of the seat (the return is `COMPLETED`); otherwise it stays `AWAITING_REVOCATION`. */
  complete: boolean;
}

export interface DemoKeys {
  /** The lot of licenses the keys are imported into (by the key of the lot). */
  lot: string;
  /** How many keys the store holds; their values are written by the seed, never shared. */
  count: number;
  /** The cap of activations of each key (default: the install limit in the terms of the plan, else one). */
  maxActivations?: number;
  /** The activations the keys already had when they were entered, told while the installation phase is open (a plan bought per machine only). */
  initialActivationsUsed?: number;
}

/** One report file of usage the IT Admin in charge of the application imports for a source (`SBF-04a`). */
export interface DemoUsageSource {
  key: string;
  application: string;
  name: string;
  /** The IT Admin who declares the source and imports the files. */
  importer: string;
  activityDefinition: string;
  /** The first day of the window the file covers, days before today, and the last one. */
  windowFromDaysAgo: number;
  windowToDaysAgo: number;
  /**
   * One row per person: the days before today of the last activity; null: a member with no activity date (`never`: the vendor writes the word "Never" there
   * and not an empty cell).
   */
  rows: { identifier: string; lastActivityDaysAgo: number | null; never?: true; activityAmount?: number }[];
  /**
   * The file the vendor really gives, and so the template of the source: `GENERIC` is the one template of the dataset (`email,last_active_date`); the others are
   * the formats of `Docs/Research-AI/vendors` (exact headers, fake people), see `vendor-files.ts`.
   */
  profile?:
    | 'GENERIC'
    | 'M365_ACTIVE_USERS'
    | 'JIRA_EXPORT_USERS'
    | 'FIGMA_ACTIVITY_LOG'
    | 'ADOBE_ADMIN_USERS'
    | 'GITHUB_MEMBERS'
    | 'CHATGPT_MEMBERS'
    | 'CHATGPT_LEADERBOARD';
  /** Whether the holders were already told of the tracking (a first report needs one of the two notices). */
  notice: 'CONFIRMED_DELIVERED' | 'SYSTEM_SENT';
  /** Ordered report windows; a roster covers only its export day. */
  imports?: { fromDaysAgo: number; toDaysAgo: number; rows: DemoUsageSource['rows'] }[];
  /** The source of the Members report paired by coverageTo. */
  rosterOf?: string;
}

/** What the head decides about a recommendation of the seed's own run of the rules. */
export interface DemoGhostDecision {
  /** The holder of the seat. */
  holder: string;
  /** The application the seat is of (the key of the fixture's application). */
  application: string;
  choice: 'KEEP' | 'RECLAIM' | 'EXEMPT';
  reason: string;
  /** For EXEMPT: days from today the exemption lasts. */
  exemptDays?: number;
}

/**
 * An event of a person the Super Admin records with its basis: a long leave from today; a departure that blocks access today, or one with a
 * last working day this many working days from today (`WITH_LAST_DAY`); a transfer to another department that takes effect this many days
 * from today (a person placed today can be moved from tomorrow at the earliest, `EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`).
 */
export type DemoPersonnelEvent =
  | { kind: 'LONG_LEAVE'; employee: string; returnInDays: number }
  | { kind: 'OFFBOARDING'; employee: string; lastDayInWorkingDays?: number; closeAfterBlock?: true }
  | { kind: 'TRANSFER'; employee: string; toDepartment: string; effectiveInDays: number; closeAfterRevoke?: true };

/** The software list of a department (`QĐ-111c`): what its people are shown first when they ask for software, written by its IT Admin. */
export interface DemoDepartmentSoftware {
  department: string;
  /** An application of the fixture, alone or with one of its plans, and a note for the people who read the list. */
  items: { application: string; plan?: string; note?: string }[];
}

/** A proposal the head of a department makes to add a place of the catalog or propose a NEW_APPLICATION (R2). */
export type DemoSoftwareProposal =
  | {
      kind?: 'CATALOG';
      key: string;
      department: string;
      application: string;
      plan?: string;
      reason: string;
      outcome: 'PENDING' | 'ACCEPTED' | 'REJECTED';
      rejectionReason?: string;
    }
  | {
      kind: 'NEW_APPLICATION';
      key: string;
      department: string;
      softwareName: string;
      homepageUrl: string;
      vendorName: string;
      purpose: string;
      expectedUsers: number;
      dataClass: 'NONE' | 'INTERNAL' | 'PERSONAL' | 'SENSITIVE';
      needsSso: boolean;
      integrationNote?: string;
      alternativesConsidered: string;
      internalSoftware: boolean;
      expectedPlanNote?: string;
      referenceUrl?: string;
      reason: string;
      outcome: 'PENDING' | 'ACCEPTED' | 'REJECTED';
      rejectionReason?: string;
      acceptApplication?: {
        functionalGroup: string;
        dataSensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
        planName: string;
        review: {
          adminConsole: boolean;
          sso: boolean;
          memberExport: boolean;
          controlLevel: 'FULL' | 'PARTIAL' | 'UNCONTROLLABLE';
          securityEvidence: 'SOC2' | 'ISO27001' | 'OTHER' | 'NONE';
          dataLocation: string;
          securityOpinion?: string;
        };
      };
    };

export interface DemoRenewal {
  subscription: string;
  by: string;
  outcome: 'AS_DECIDED' | 'VENDOR_REFUSED';
  outcomeNote: string;
  nextPeriod: boolean;
}

export interface DemoMonitoringNotice {
  collected: string;
  notCollected: string;
  purpose: string;
  retention: string;
  stopRight: string;
  includesToolStatus: boolean;
  requiresReacknowledgement: boolean;
}

export interface DemoFixture {
  id: string;
  /** The prefix of every code and the tag written into free text, so a person can tell demo data from the rest. */
  marker: string;
  emailDomain: string;
  /** Every amount of the fixture is in this currency, which must be the reporting currency of the installation. */
  currency: string;
  departments: DemoDepartment[];
  people: DemoPerson[];
  /** The people files of the Super Admin: one is confirmed, one is left as a preview with lines to fix (`SBF-01a`). */
  employeeImports: DemoEmployeeImport[];
  /** What the Super Admin does to accounts after they exist: locks one with a reason, invites a person who has none (`SPEC S03`). */
  accountStates: { locked: { employee: string; reason: string }[]; invited: string[] };
  /** The one approval role left, the spending approver (a role grant, `QĐ-93b`). */
  approvalRoles: { SPENDING_APPROVER: string };
  applications: DemoApplication[];
  subscriptions: DemoSubscription[];
  /** The lots of licenses of the K4 plans, bought through `POST /license-lots`. */
  lots: DemoLot[];
  seats: DemoSeat[];
  /** The terms IT recorded for some plans; the others have none yet (the warning of a review due). */
  planTerms: DemoPlanTerms[];
  /** The tax profiles Finance declares, one per vendor (named by one of its applications); simulated, never advice (`QĐ-60b`). */
  taxProfiles: {
    application: string;
    group: 'T2' | 'T3';
    lines: { taxType: string; ratePercent: string; deductible: boolean }[];
  }[];
  /** The budget cycle of the year, of the next one and of the year after, each opened before any proposal (`QĐ-111z`). */
  cycle: DemoCycle;
  nextCycle: DemoCycle;
  /** The approved budgets of the year, one per department with a Cost Center. */
  budgets: DemoBudget[];
  /** The budgets of the next year and of the one after, each left at the stage a demo carries on from. */
  nextYear: DemoNextYear[];
  /** The adjustments of the budget of the year, asked of the locked cycle (`SBF-11`). */
  budgetAdjustments: DemoBudgetAdjustment[];
  /** The vendor contracts with their PDF, and the purchase invoices in their states (with what the simulated reader finds in each). */
  contracts: DemoContract[];
  invoices: DemoInvoice[];
  /** The lines of the `BM-10` file of each department (by code), this year and next; what they leave short of the amount asked is one balancing line. */
  budgetLines: Record<string, DemoBudgetLine[]>;
  requests: DemoRequestScenario[];
  /** The seats returned by their holders (`SBF-03a`). */
  returns: DemoReturn[];
  keys: DemoKeys[];
  usageSources: DemoUsageSource[];
  renewals: DemoRenewal[];
  devices: DemoDevice[];
  /** The machines bought after the baseline, entered and handed over before the people of the fixture move. */
  newDevices: DemoNewDevice[];
  monitoringNotice: DemoMonitoringNotice;
  aiSummaries: string[];
  retiredApplications: string[];
  ghostDecisions: DemoGhostDecision[];
  personnel: DemoPersonnelEvent[];
  /** The departure recorded right after the person sends a request (`BLOCK_NOW`): a step of its own, after that request. */
  abruptDeparture: DemoPersonnelEvent;
  departmentSoftware: DemoDepartmentSoftware[];
  softwareProposals: DemoSoftwareProposal[];
  /** The drafts of the dataset, saved by their owners and never sent (`POST /access-requests/drafts`). */
  drafts?: DemoDraft[];
  /** A report of an error in the seat the request of this key granted. */
  saasIssues: DemoSaasIssue[];
  /** A notice (BM-09) a head sends; it changes nothing until the Super Admin handles it. */
  notices: DemoNotice[];
  /** The people who have not read the policy republished with a re-acknowledgement (v5): every other account has. Absent: nobody acknowledges. */
  policyUnacknowledged?: string[];
}
