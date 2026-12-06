export type EmailTemplate =
  | 'ACCOUNT_INVITATION'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGED_NOTICE'
  | 'LOGIN_EMAIL_CHANGED_NOTICE'
  | 'PURCHASE_INVOICE_SIGNING_CODE'
  | 'PURCHASE_INVOICE_SIGNED_RECEIPT'
  | 'CONFIRMATION_CODE';
export type EmailOutboxStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface EnqueueEmailInput {
  organizationId: string;
  recipient: string;
  template: EmailTemplate;
  locale: string;
  /**
   * Identifies the action token behind the link; at most one mail per token. A value, not a foreign key.
   * Null for a message that carries no link (the password-changed and login-email-changed notices), which is sent without any
   * token check.
   */
  actionTokenHash: string | null;
  /** Sealed before it is stored. May hold the token itself, so it never appears in a log or an audit row. */
  payload: Record<string, unknown>;
}

export interface DeliveryState {
  status: EmailOutboxStatus;
  attempts: number;
  lastErrorCode: string | null;
  sentAt: Date | null;
}

export interface ClaimedEmail {
  id: string;
  recipient: string;
  template: string;
  locale: string;
  actionTokenHash: string | null;
  attempts: number;
  payloadCiphertext: Buffer | null;
  payloadKeyId: string | null;
}

/** Answers whether the link in a mail would still work; supplied by the module that owns the token. */
export type TokenUsability = (actionTokenHash: string) => Promise<boolean>;

/**
 * The closed table of what an in-app notice can say (`FR-3.11`). A code is source, not data: an item that has a new notice adds
 * its code here, and its parameter keys to `PARAM_KEYS_BY_CODE` of `inbox/inbox.policy.ts`, in the same change. The first group
 * belongs to the notices of the status of a request (`g5-request-status-notifications`), the second to the reminders of a step
 * (`g5-step-sla-and-alerts`), the third to the alert of a step that waits (`g5-step-reassignment-and-controlled-wait`), the last
 * to the notices of the requests of return and renewal and the verdict on a service account. The notices of the organization
 * and of personnel events (a profile, a recorded event, a `BM-09`, a role holder who leaves, a review that is due,
 * an IT Admin who works on their own task) and those of the budget loops (a version that waits for a decision, a proposal
 * sent or given back, a request that waits for Finance or for a version) are the last two groups.
 */
export const IN_APP_NOTIFICATION_CODES = [
  'REQUEST_SUBMITTED',
  'REQUEST_NEED_APPROVED',
  'REQUEST_REJECTED',
  // A step sent the request back to its sender to add what is missing and send it again (`QĐ-111ap`, R-24).
  'REQUEST_RETURNED',
  'REQUEST_IT_REJECTED',
  'REQUEST_SPEND_APPROVED',
  'REQUEST_READY_FOR_GRANT',
  'REQUEST_GRANTED',
  'REQUEST_FAILED',
  'REQUEST_WITHDRAWN',
  'REQUEST_WITHDRAWAL_PENDING',
  'REQUEST_CANCELLED',
  'REQUEST_WAITING_CONTROLLED',
  'REQUEST_WAITING_ENDED',
  'REQUEST_TERM_MONTHS_CLEARED',
  'STEP_ASSIGNED',
  'STEP_CLOSED_BY_WITHDRAWAL',
  'WITHDRAWAL_AWAITING_IT_CLOSE',
  'COMMITMENT_RELEASED_BY_WITHDRAWAL',
  'GRANT_TASK_CANCELLED',
  'STEP_SLA_REMINDER',
  'STEP_SLA_ESCALATION',
  'STEP_SLA_NO_SUPERIOR',
  'SPEND_QUEUE_REMINDER',
  'GRANT_SLA_REMINDER',
  // Read only — nothing writes it any more.
  'FINANCE_QUESTION_REMINDER',
  'STEP_BACKLOG_ALERT',
  'CONTROLLED_WAIT_ALERT',
  'SERVICE_ACCOUNT_BOUNDARY_ACCEPTED',
  'RETURN_REQUESTED',
  'RETURN_COMPLETED',
  'RETURN_FAILED',
  'REQUEST_RENEWAL_APPLIED',
  'REQUEST_RENEWAL_NOT_APPLIED',
  // Organization and personnel: ids and codes only.
  'EMPLOYEE_PROFILE_CREATED',
  'EMPLOYEE_PROFILE_UPDATED',
  'PERSONNEL_EVENT_RECORDED',
  'PERSONNEL_NOTICE_RECEIVED',
  'PERSONNEL_NOTICE_OVERDUE',
  'ABRUPT_DEPARTURE_RECORDED',
  'ROLE_HOLDER_LEAVING',
  // Read only (`QĐ-110p`): nothing writes it since the new head reviews nothing after a transfer; a notice already in an inbox still reads.
  'TRANSFER_REVIEW_DUE',
  'IT_ADMIN_SELF_EXECUTED',
  // The budget loops (`US-12-15` AC-24): ids, years and the reason the people concerned already read; no figure.
  'BUDGET_VERSION_AWAITING_DECISION',
  'BUDGET_PROPOSAL_SUBMITTED',
  'BUDGET_PROPOSAL_RETURNED',
  'BUDGET_VERSION_DECIDED',
  // Finance issued an approved version: the head of the department is told (budget-review-v2 R5).
  'BUDGET_VERSION_ISSUED',
  // Not given any more (Finance has no review of a request, `QĐ-97c`): the codes stay so that a notice already in an inbox still reads.
  'REQUEST_FINANCE_REVIEW_OPENED',
  'REQUEST_RETURNED_BY_FINANCE',
  'REQUEST_AWAITING_BUDGET',
  'REQUEST_BUDGET_VERSION_ENDED',
  // The check of the budget of a request (`BR-MF1-06g`, `BR-MF1-07c`): it uses the reserve and waits for the head, it is blocked, it went back at the decision.
  'REQUEST_RESERVE_CONFIRMATION_NEEDED',
  'REQUEST_BUDGET_BLOCKED',
  'REQUEST_RETURNED_AT_DECISION',
  'BUDGET_VERSION_CLOSED_UNAPPROVED',
  'BUDGET_PROPOSAL_CLOSED_YEAR_END',
  'BUDGET_PROPOSAL_TASK_ASSIGNED',
  'BUDGET_PROPOSAL_TASK_WAITING',
  'BUDGET_CYCLE_OPENED',
  // The submission deadline of an open cycle moved, with a reason kept in the Audit Trail (`QĐ-111z`, `US-06-15` AC-21).
  'BUDGET_CYCLE_DEADLINE_MOVED',
  // No longer sent (`QĐ-111aa`: there is no ceiling of a department to publish); notices written before it stay readable.
  'BUDGET_DEPARTMENT_CEILING_PUBLISHED',
  // The deadlines of the cycle (`QĐ-103i`, `R-I05`): a head who has not proposed, the departments nobody heads, how many departments have
  // not proposed, the versions still waiting after the decision deadline, a department with no Cost Center yet, and a head named after a
  // version was built from the baseline.
  'BUDGET_PROPOSAL_DEADLINE_REMINDER',
  'BUDGET_NO_HEAD_AT_DEADLINE',
  'BUDGET_SUBMISSION_DEADLINE_PASSED',
  'BUDGET_DECISION_DEADLINE_REMINDER',
  'BUDGET_COST_CENTER_SETUP_DUE',
  'BUDGET_BASELINE_VERSION_HEAD_ASSIGNED',
  // The budget of the year after is not approved yet for a Cost Center (`QĐ-111am`, B-4): told to Finance and the spending approver on 01/12 and then every Monday
  // until a version is approved. The Cost Center and the year only.
  'BUDGET_NEXT_YEAR_MISSING',
  // The close of the month of the review (`QĐ-111ae`, R-47): Finance is asked on the fifth working day to close the month before; the spending approver is told, when Finance signs
  // the month, the summary with the table of lights (the number of Cost Centers of each light, never a figure); Finance is warned when the line of the shared pool is above its
  // reserve (`QĐ-104i`). The year and month, the period and the counts only.
  'BUDGET_REVIEW_DUE',
  // The fifth working day after a quarter (budget-review-v2 R1): the head of today of every Cost Center with a budget of the year is asked to review it. The Cost Center, year and month only.
  'BUDGET_QUARTER_REVIEW_HEAD',
  'BUDGET_REVIEW_SUMMARY',
  'BUDGET_SHARED_POOL_OVER_RESERVE',
  'IDLE_SEAT_COST_RATIO_HIGH',
  'LICENSE_LOT_IDLE_COST_HIGH',
  // The idle cost of an ended month over 10 percent opened a stock task for the IT Admin who answers (budget-lite H5), or the open task is past its due day: the task, the subject, the month, the due day and the share; never a figure of money.
  'STOCK_IDLE_TASK_OPENED',
  'STOCK_IDLE_TASK_OVERDUE',
  // The use of the budget of a Cost Center reached 80 or 100 percent of its base (`QĐ-111af`, RV-2): told once each time to the head of the department and Finance; the Cost Center, the year and the threshold, never a figure.
  'BUDGET_THRESHOLD_REACHED',
  // The head of a department is reminded to explain a Cost Center of a quarterly review (`QĐ-111ah`, B-7): on the due day and every Monday until they explain or Finance signs; the period, the Cost Center and the due day, never a figure.
  'BUDGET_REVIEW_EXPLANATION_DUE',
  // The head of a department is asked to explain a Cost Center of a quarterly review the day Finance closes the quarter (`QĐ-111ah`, US-12-21 AC-4): the period, the Cost Center, the due day and the light, never a figure.
  'BUDGET_REVIEW_EXPLANATION_REQUESTED',
  // An adjustment of the budget in the year (`QĐ-111ag`): the spending approver is asked to decide it; Finance who made it and the head of each Cost Center it concerns are told how it was decided. The id, the year and the kind, never a figure.
  'BUDGET_ADJUSTMENT_REQUESTED',
  'BUDGET_ADJUSTMENT_DECIDED',
  // budget-review-v2 R3: Finance transferred budget between two Cost Centers; the spending approver and both heads are told. Ids and the year, never a figure.
  'BUDGET_ADJUSTMENT_TRANSFERRED',
  'BUDGET_ADJUSTMENT_TO_POOL',
  'BUDGET_ADJUSTMENT_FROM_POOL',
  // budget-review-v2 R2: Finance is told of a transfer a head proposes; the head who sent it is told how it was answered. Ids, the year, the direction and the answer.
  'BUDGET_ADJUSTMENT_REQUEST_SUBMITTED',
  'BUDGET_ADJUSTMENT_REQUEST_ANSWERED',
  // The alerts of the rights (`a03-license-inbox-alerts`, `FR-5.14`): a right about to end, a handover not confirmed, a service
  // account whose person leaves, a person who left and keeps a K1 access to the end of the paid period. Ids, codes and days only.
  // The codes of the handover and of the service account are read only (`QĐ-110g`, `QĐ-110m`): nothing writes one any more, a row of
  // an inbox that holds one still reads.
  'LICENSE_EXPIRY_REMINDER',
  // The window of the renewal of a right opened (BR-MF1-08a): told once to the holder and the head of their department.
  'RENEWAL_WINDOW_OPENED',
  'HANDOVER_CONFIRMATION_DUE',
  'HANDOVER_CONFIRMATION_OVERDUE',
  'SERVICE_ACCOUNT_RESPONSIBLE_DUE',
  'SERVICE_ACCOUNT_RESPONSIBLE_OVERDUE',
  'LEAVER_K1_ACCESS_RUNS_ON',
  // A seat still held by a person who left (`G2`, `US-10-01` AC-2): told once to the IT Admin in charge.
  'GHOST_SEAT_G2_DETECTED',
  // The queue of the head of the department (`qd103-ghost-seat-manager-decision`, `FR-4.12`): new recommendations (one a week), the same told to
  // the IT Admin in charge for the action tier, a decision past due, a department with no head, a reclaim the IT Admin returned, an exemption ending.
  'GHOST_SEAT_NEW',
  'GHOST_SEAT_ACTION_TIER',
  'GHOST_SEAT_DECISION_OVERDUE',
  'GHOST_SEAT_WAITING_FOR_HEAD',
  'GHOST_SEAT_RETURNED',
  'GHOST_SEAT_EXEMPTION_ENDING',
  // The revocation of a seat that is coming, told to the person who holds it, and one that no longer applies (`BR-MF5-04`, `US-10-06` AC-2).
  'REVOCATION_UPCOMING',
  'REVOCATION_CANCELLED',
  // A new revocation task opened by a return, ghost-seat reclaim, or plan switch, told to the acting IT Admins of the holder's department (or Super Admin fallback).
  'REVOCATION_TASK_OPENED',
  // Plan switch (SPEC §7): holder notified that old plan will be revoked after new plan grant, and IT Admin notified when automatic revocation was refused.
  'PLAN_SWITCH_OLD_PLAN_REVOKING',
  'PLAN_SWITCH_MANUAL_REVOKE',
  // The renewal of a subscription (EP-11): the point of adjustment and its red alert, the quality of the contract data, the case and its deadline.
  'SUBSCRIPTION_RENEWAL_ALERT',
  'SUBSCRIPTION_RENEWAL_RED_ALERT',
  'SUBSCRIPTION_RENEWAL_KEPT',
  'SUBSCRIPTION_RENEWAL_DATA_QUALITY',
  // Read only — nothing writes these any more (`QĐ-113g`, `QĐ-94c`).
  'SUBSCRIPTION_RENEWAL_PROPOSED',
  'SUBSCRIPTION_RENEWAL_DECIDED',
  'SUBSCRIPTION_RENEWAL_LATE',
  // The result of the adjustment of a subscription recorded by the IT Admin (`QĐ-106i`(3), `SBF-20`): told to Finance, and to the IT Admin in charge when another recorded it.
  'SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED',
  'SUBSCRIPTION_AUTO_RENEWAL_INCIDENT',
  'SUBSCRIPTION_EXPIRY_MARKED',
  // The usage of an application is tracked from a vendor report (`qd103-vendor-usage-import`, `US-08-05` AC-2): told to each person who holds it.
  'USAGE_TRACKING_NOTICE',
  // Every vendor report of an application is older than a week, so no seat of it can be judged unused (`qd103-ghost-seat-g3-g4`, `Q-91`): told once to the IT Admin.
  'USAGE_SOURCE_STALE',
  // MF-2 and MF-3 and what goes with them (`QĐ-110`, `QĐ-111`): a revocation past its day, a person blocked and the account not locked in
  // time, the grace of a transfer (begun, ending, the rights being taken back), a request cancelled because its beneficiary is gone, the
  // list of software of a department, the vendor admins of a plan below the minimum, a department nobody heads, seats added to a pool
  // subscription, and the handover of an IT Admin's responsibilities that waits. Ids, days and counts only.
  'REVOCATION_OVERDUE',
  'DEPARTURE_ACCESS_BLOCKED',
  'ACCOUNT_LOCK_OVERDUE',
  'TRANSFER_GRACE_STARTED',
  'TRANSFER_GRACE_ENDING',
  'TRANSFER_RIGHTS_REVOKING',
  'REQUEST_CANCELLED_BENEFICIARY_GONE',
  // The grant of a request of that person is being carried out, so the system did not close it: the IT Admin checks the vendor and closes it.
  'REQUEST_BENEFICIARY_GONE_IT_CHECK',
  // A purchase invoice waits for Finance to sign the money out (`QĐ-111u`); and, for the IT Admin who submitted it, Finance signed it or returned it with a reason.
  'PURCHASE_INVOICE_SUBMITTED',
  'PURCHASE_INVOICE_CONFIRMED',
  'PURCHASE_INVOICE_RETURNED',
  'PURCHASE_INVOICE_CONFIRM_OVERDUE',
  'DEPARTMENT_SOFTWARE_PROPOSED',
  'DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED',
  // Read only — nothing writes it any more.
  'VENDOR_ADMINS_BELOW_MINIMUM',
  'WORKSPACE_ADMIN_NOT_WORKING',
  'DEPARTMENT_WITHOUT_HEAD',
  'SUBSCRIPTION_SEATS_INCREASED',
  'SUBSCRIPTION_SEATS_REDUCED',
  'SUBSCRIPTION_SEATS_BOUGHT',
  'SEAT_PURCHASE_INVOICE_OVERDUE',
  'SEAT_LEDGER_VENDOR_RECORDED',
  'SUBSCRIPTION_PRICE_REVIEW',
  'IT_ADMIN_HANDOVER_PENDING',
  // The IT Admin who took everything a leaving IT Admin answered for is told how many subscriptions and applications are theirs now (`QĐ-110j`, SPEC P5).
  'IT_ADMIN_HANDOVER_RECEIVED',
  // A handover cancelled after its last working day left revocation tasks in progress with no reason of the departure: the IT Admin closes
  // them by what happened at the provider (`QĐ-110c`, MF2-C).
  'DEPARTURE_REVOCATION_IT_CLOSE',
  // A new version of a policy is in force (`QĐ-111bi`): told once to each account of a role it applies to, with the code, the number and whether it asks to be acknowledged again.
  'POLICY_PUBLISHED',
  // A batch of spend requests that opened at least one step for the spending approver: one notice for each batch and each approver (`FR-3.21`, `Q-5A-1`).
  'SPEND_BATCH_SUBMITTED',
  // The reports of errors in SaaS rights (`FR-2.15`): the IT Admin it is given to is told when it is sent and, once, when its day to be taken up passed; the Super Admin is told when a report has no acting IT Admin; the reporter or assignee is told when its state changes.
  'SAAS_ISSUE_SUBMITTED',
  'SAAS_ISSUE_AWAITING_ASSIGNEE',
  'SAAS_ISSUE_RESPONSE_OVERDUE',
  'SAAS_ISSUE_STATE_CHANGED',
  // A case outside the process closed as a report only: the person it is about and the head of their department are told (`SBF-07a`, `QĐ-103m`).
  'OUT_OF_PROCESS_CASE_REPORTED',
  // A difference with a vendor was opened (`SBF-08`): the IT Admin in charge of the application, or the usable Super Admin fallback, is told once for each report, invoice or batch of the collector.
  'VENDOR_ACCOUNT_DISCREPANCY_OPENED',
  'VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN',
  'MACHINE_ACCOUNT_FLAG_SET',
  // A holder asked to stop the collection of a machine (`US-09-04`, E1): the acting IT Admins of the department, or the usable Super Admin fallback, are told once, and once more when the request passed its day.
  'DEVICE_STOP_REQUESTED',
  'DEVICE_STOP_REQUEST_OVERDUE',
  // Department IT Admin substitute lifecycle and daily missing coverage alert for the Super Admin.
  'DEPARTMENT_IT_SUBSTITUTE_APPOINTED',
  'DEPARTMENT_IT_SUBSTITUTE_ENDED',
  'DEPARTMENT_IT_COVERAGE_MISSING',
  // Offboarding device return task waiting for acting IT coverage and daily overdue reminders.
  'DEVICE_RETURN_OVERDUE',
  'DEVICE_RETURN_WAITING',
  // Unplaced-work IT Admin designations: waiting for Super Admin designation and designee notification.
  'UNPLACED_WORK_WAITING',
  'UNPLACED_WORK_DESIGNATED',
  'GHOST_SEAT_REVOCATION_OVERDUE',
  // Periodic invoice submission tasks (K2 subscription, K1 request, K4 lot): opened, overdue, or missing a usable IT Admin recipient.
  'INVOICE_TASK_OPENED',
  'INVOICE_TASK_OVERDUE',
  'INVOICE_TASK_UNASSIGNED',
] as const;

export type InAppNotificationCode = (typeof IN_APP_NOTIFICATION_CODES)[number];

/** A parameter of a notice: flat, so the interface can put it into a sentence and no structure can smuggle in a record. */
export type InAppParamValue = string | number | boolean | null;

export interface InAppNotificationInput {
  organizationId: string;
  /** An employee, not an account: the notice outlives the account. */
  recipientEmployeeId: string;
  code: InAppNotificationCode;
  /** What the notice is about, by id (`ACCESS_REQUEST`, `RETURN_REQUEST`); null for a notice that is about nothing in particular. */
  subject: { type: string; id: string } | null;
  params: Record<string, InAppParamValue>;
  /** Makes the notice once for the recipient: the same recipient and key again writes nothing. At most 200 characters. */
  eventKey: string;
}

/**
 * A notice kept for a department that has no head yet: judged by the same table as an inbox notice, written in the
 * transaction of the event, and handed to the first head the Super Admin names.
 */
export interface HeldDepartmentNotificationInput {
  organizationId: string;
  departmentId: string;
  code: InAppNotificationCode;
  subject: { type: string; id: string } | null;
  params: Record<string, InAppParamValue>;
  /** Keeps the notice once for the event: the same key again holds nothing. At most 200 characters. */
  eventKey: string;
}

/** A notice as its recipient reads it. */
export interface InAppNotificationRecord {
  id: string;
  code: string;
  subjectType: string | null;
  subjectId: string | null;
  params: Record<string, InAppParamValue>;
  createdAt: Date;
  readAt: Date | null;
}

/** Why a notice is refused before it is written (a programming error of the caller, never data for a reader). */
export type InAppNotificationRefusal =
  | { reason: 'UNKNOWN_CODE' }
  | { reason: 'EVENT_KEY_INVALID' }
  | { reason: 'SUBJECT_INVALID' }
  | { reason: 'PARAM_KEY_FORBIDDEN'; key: string }
  | { reason: 'PARAM_KEY_NOT_ALLOWED'; key: string }
  | { reason: 'PARAM_VALUE_INVALID'; key: string }
  | { reason: 'PARAMS_TOO_LARGE' };
