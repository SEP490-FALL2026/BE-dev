# Authentication, files and jobs

## Authentication and authorization

- Internal accounts: Argon2id passwords, short-lived HS256 access token, rotating refresh token. Login and
  refresh return both in the response body; refresh and logout take the refresh token in the request body.
  The API sets and reads no cookie, so a client must keep the refresh token out of logs and URLs
  (design: ADR-0011, Proposed, amended 17/10/2026; developer review pending). Login, refresh, logout, `/me`,
  account creation, invitations, activation, locking, role grants (slices 1a/1b), forgot/reset and change password
  (slice 1c) and Super Admin transfer exist and are merged to `dev`; none is reviewed or accepted.
- The refresh token is an **opaque** random 256-bit credential, not a JWT. Only its SHA-256 is stored; it is
  authenticated by hash lookup, row locks and the authoritative session/account/employee state in PostgreSQL,
  rotated once per use, and a replayed token revokes the session. Never pass it to `jwt.verify`, never turn it into
  a JWT, and never add Redis or a second session store without a new ADR. Never store or print a raw token.
- Client contract (Owner Q1–Q3, 18/10/2026) — the one source for web and mobile clients:
  - Login and refresh return `expiresAt` (expiry of the access token) and `refreshExpiresAt` (stored expiry of the
    refresh token in the same response: the idle timeout, capped at the absolute session expiry). Near the end of a
    session `refreshExpiresAt` can be earlier than `expiresAt`; do not assume an order.
  - Web keeps the refresh token in memory, never in `localStorage`; how a reload that loses it is handled is a later UX
    design. Mobile storage is not decided yet: store it securely, never log it. Never put a token in a URL or a log.
  - Single-flight refresh: one refresh at a time, and replace both tokens from each successful response. Sending a
    spent token again is replay and ends the session; there is no grace window.
  - Refresh before `expiresAt`; after `refreshExpiresAt` sign in again. A refresh answered 401 `AUTH.SESSION_INVALID`
    means discard both tokens and sign in again; 503 `AUTH.UNAVAILABLE` means keep the refresh token and retry.
  - Logout sends the refresh token in the body and is 204 whether or not a session was open.
- Global guards deny by default: every route declares one of `@Public()`, `@AuthenticatedOnly()`,
  `@RequireRoles(...)` (missing means 500). Session, account status and employee status are checked in the
  database on every request; roles are never read from the token. Never use an always-accept verifier
  outside isolated tests.
- Public routes need @Public(), an entry in the public allowlist of `test/http/platform/api-inventory.http-spec.ts`
  and anonymous HTTP tests. Add authorization from the US before opening real business access.
- Passwords enter through the installation prompt, `/auth/login`, `/auth/invitations/redeem`, `/auth/password-resets`
  or `/me/password`; they are never accepted
  as arguments or environment variables, and never logged or stored in audit (`AuditService` rejects
  keys that look like secrets).
- Transport limits only bound the body; the password policy (12–128) decides and names the reason. A new password
  (reset, change, invitation) may carry up to 1024 characters, so 129–1024 answers `AUTH.PASSWORD_POLICY_VIOLATION`
  and longer answers `VALIDATION_ERROR` (AUTH.2 / F-31); the login and current passwords stay at 256.
- `Authorization: Bearer <token>`: the scheme is case-insensitive (`bearer`, `BEARER`, RFC 9110), the rest is exact — one
  space and a token without whitespace (AUTH.1 / F-18).
- Never trust client-supplied privileges. A signed JWT alone does not establish
  current account status or resource permission.
- Distinguish invalid credentials from unavailable dependencies. Do not log secrets.
- Global rate limiting uses Redis for shared counters per route and IP, with per-process memory as a fallback.
  `RATE_LIMIT_STORE=memory` selects the in-memory store directly.
  Login failure throttling is separately keyed by normalized email: only failed logins increase
  its failure counter, after the password check (Owner confirmed the existing spec, R-06).
  See [ADR-0020](../decisions/0020-redis-bullmq-outbox-relay-and-rate-limit.md).
- Production requires `TRUST_PROXY_HOPS` of at least 1 and a trusted ingress that overwrites client headers.

- Account-scoped AI limits use `AccountRateLimiter.consume` with the existing `ThrottlerStorage` and Redis-to-memory
  fallback. The logical key is `ai:ai-invoice-reading:<appUserId>` under the rate-limit prefix. Only user-requested invoice
  readings consume this bucket (including simulation); background analysis, read-side scheduling and job retries do not.
  Ceiling-document checks use a separate `ai:ai-ceiling-reading:<appUserId>` bucket. The caller supplies the fixed
  limit/window and receives `allowed` plus `retryAfterMs`. No document bytes or names enter keys.
- Email confirmation OTP codes (purchase invoice signing and the three budget flows) live in Redis via
  `ConfirmationCodeStore` (`src/infrastructure/confirmation-code/`, 4 atomic Lua scripts, `commandTimeout` 1000 ms): live
  hash, wrong-attempt count, 30 s `VERIFYING` lease, 60 s cooldown, and 5/hour/subject window. Redis outages fail closed
  with 503 `SERVICE_UNAVAILABLE` (no DB fallback). Production requires `CONFIRMATION_CODE_STORE=redis`.
  PostgreSQL keeps the append-only single-use backstop `confirmation_uses` (PK `challenge_id`) and `audit_events`.

## Storage and jobs

The [API graph](../../src/app/app.module.ts) registers 37 job providers (32 sweepers, 4 other jobs and the AI loop).
The [worker graph](../../src/worker/worker.module.ts) registers 5 job providers in `bullmq` mode or 4 in `poll` mode.
Each provider runs its own loop, timer or consumer. BullMQ has two queue names, `email-delivery` and `nightly-maintenance`.

| Registration              | Count | Jobs and timers                                                                                                                                                                                                             |
| ------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API · AI assist           | 1     | `AnalysisRunService`                                                                                                                                                                                                        |
| API · Budgets             | 6     | `BudgetAttachmentExpirySweeper`, `CycleDeadlineSweeper`, `BudgetReviewSweeper`, `SeatMonthSweeper`, `NextYearReminderSweeper`, `BudgetYearEndSweeper`                                                                       |
| API · Catalog             | 1     | `DocumentExpirySweeper`                                                                                                                                                                                                     |
| API · Data import         | 1     | `EmployeeImportRetentionSweeper`                                                                                                                                                                                            |
| API · Devices             | 2     | `DeviceReturnOverdueSweeper`, `StopRequestSweeper`                                                                                                                                                                          |
| API · Identity and access | 2     | `ItCoverageSweeper`, `ProfilePurgeSweeper`                                                                                                                                                                                  |
| API · Licensing           | 8     | `ExpiryReminderSweeper`, `ExpiryRenewalWindowSweeper`, `ExpiryRevocationSweeper`, `GhostSeatRevocationOverdueJob`, `RoleRightEndSweeper`, `SaasIssueEvidenceRetentionJob`, `SaasIssueSweeper`, `SubscriptionRenewalSweeper` |
| API · Optimization        | 3     | `DecisionFollowUpSweeper`, `InternalRulesSweeper`, `UsageRulesSweeper`                                                                                                                                                      |
| API · Organization        | 1     | `OrganizationChangeSweeper`                                                                                                                                                                                                 |
| API · Personnel           | 6     | `DepartureClosureSweeper`, `BlockMomentSweeper`, `RevocationOverdueSweeper`, `LeaveReturnSweeper`, `NoticeOverdueSweeper`, `TransferEffectSweeper`                                                                          |
| API · Requests            | 3     | `InvoiceTaskJob`, `PurchaseInvoiceConfirmOverdueJob`, `YearStartCommitmentsSweeper`                                                                                                                                         |
| API · Usage               | 3     | `CollectorRetentionSweeper`, `VendorAccountEvidenceSweeper`, `VendorUsageRetentionSweeper`                                                                                                                                  |
| Worker · both modes       | 2     | `RequestWorkLoop`, `ExchangeRateSyncTimer`                                                                                                                                                                                  |
| Worker · `bullmq`         | 3     | `OutboxRelayLoop`, `EmailQueueConsumer`, `NightlyMaintenanceScheduler`                                                                                                                                                      |
| Worker · `poll`           | 2     | `EmailDispatchLoop`, `NightlyMaintenanceTimer`                                                                                                                                                                              |

- The deployment assumes one API instance runs the in-process scheduled jobs. Review each scheduler's database claims and locking before deploying multiple API instances.
- The API mounts object storage for business files and signed links (ADR-0014). Production requires an HTTPS storage
  endpoint. A storage outage returns 503. The BullMQ worker relays outbox IDs from PostgreSQL to Redis and delivers via
  SMTP or Resend after commit (ADR-0012, ADR-0020). PostgreSQL owns the lease, retry count and schedule. Delivery is at-least-once.
  `BACKGROUND_JOBS_TRANSPORT=poll` selects the PostgreSQL mail loop. Both modes run technical cleanup at Vietnam midnight
  and on startup under a PostgreSQL advisory lock. Bull Board is an optional read-only API route with separate Basic Auth.
  `RequestWorkLoop` also projects the audit
  events of requests into the in-app inbox: one transaction per batch locks the cursor (`FOR UPDATE SKIP LOCKED`), reads only
  events older than `DB_TRANSACTION_TIMEOUT_MS` plus five seconds (an event is stamped by the writing process when its insert is
  sent, before it commits), writes the notices and moves the cursor, so a failed pass writes nothing and a repeated one writes nothing twice.
  A notice never carries a secret, an amount or a finding of the budget: the closed table of codes and parameter keys is in
  `inbox.policy.ts`. The events of the lines of a request for a group (`ACCESS_REQUEST.LINE_*`) carry `beneficiaryEmployeeId`, so a
  person is told of their own line only, with the sender. `RequestWorkLoop` also runs the reminders of late steps (`StepSlaSweepService`): on a working day of the
  organization, for each open step or request in the queue of its head that is past its deadline and has no reminder today, one
  transaction takes the row `FOR UPDATE SKIP LOCKED`, writes the reminder, the people it went to, a notice in each inbox and the
  audit event together, and the unique key `(subject, business day)` makes two workers write one. The pass writes nothing to
  `access_requests`, `access_request_steps`, approval records, spend decisions or commitments, sends no mail, and a failed
  subject rolls back whole and is tried again on the next tick. Run one by hand with `StepSlaSweepService.sweep(now)`.
  The API (not the worker) runs `OrganizationChangeSweeper` once an hour, the first pass five minutes after start, with an unreferenced
  timer: it tells the modules that act on the organization (the listeners added to `OrganizationChangeListeners`)
  of the placements and head periods that took effect on a day that has come and were not told. One transaction for each change
  records it in `organization_change_announcements` (unique `(kind, subject_id)`, so two instances tell it once) and calls the
  listeners; a listener that throws rolls that change back and it is tried again at the next pass, and a failed pass only logs
  (one line that names the kind of error, the code and whether it can be retried: the bullet after this one).
  A change written for today is told in the transaction that writes it. It runs in the API graph because that is where every
  listener (requests, personnel) is registered. Run one by hand with `OrganizationHistoryService.announceDueChanges(day)`.
  The API also runs `SeatMonthSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each month of this year that has ended (and December of the year before in January) it charges, for each K2 subscription that has no mark for it (`seat_month_runs`, written with its rows), the seats of the shared pool (`K2`) using each line's ledger seat count and monthly unit price (`SeatLedgerApi.seatsOnDays`) to the departments of their holders, day by day, and takes the commitment of a seat down by the amount of the same Cost Center, capped at the monthly slice's remaining held amount (`budget_commitment_months`, never overflowing another month and never taking the commitment of another Cost Center, `SM-1`). A lock of the subscription and the month queues two instances, a subscription that fails does not stop the others and is charged by the next pass, charging a month again gives the same rows and applies nothing twice, and a month charged again (on request, whatever was charged before: the numbers of a month are a picture, not a lock, `QĐ-111ae`) gives back to a commitment and its monthly slice, through an append-only reversal, what a row applied and applies no more. After `chargeEndedMonths`, `settleEndedMonths` checks every ended month whose K2 subscriptions with seats or ledger rows all have `seat_month_runs` (`isMonthSettlingReady`) and runs `CommitmentMonthSettlementService` (`CommitmentMonthFacadeService.runPass`): each commitment runs in its own transaction ordered by `(year, id)` under advisory lock `commitment-month:<org>:<month>` (tier `0`), releasing unused monthly slice remainders (`MONTH_END`, skipping zero-amount slices and stamping `settled_at`) and, once December is ready or from `(year+1)-02-01` onward, sweeping remaining `HELD` balances of prior-year K2 commitments (`YEAR_END_SEAT_MONTHS`). One failing commitment is isolated and retried on the next pass; a failed pass only logs.

  The API also runs `LeaveReturnSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each long leave
  that runs past its approved day of return it writes `return_overdue_noticed_for` (that approved day) and the audit event
  `LONG_LEAVE.RETURN_OVERDUE` in one transaction, so a day is told once however many instances run, and told again when the day moves
  and passes; a failed pass only logs. It only tells: the work state of a person never changes by the calendar. Run one by hand with
  `LeaveOverdueService.noticeOverdue(now)`.
  The API also runs `ExpiryReminderSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each open
  personal right whose end date falls between today and seven days ahead it writes, in one transaction, at most three rows of
  `assignment_expiry_reminders` (unique for the right, the end date and the audience: the holder, the head of their department today, the
  IT Admin in charge while they can act as one; none for a head nobody is) and, for each new row, the audit event
  `LICENSE_ASSIGNMENT.EXPIRY_REMINDER` and an inbox notice (`LICENSE_EXPIRY_REMINDER`), so a person is told once however many instances run;
  a failed pass only logs. It only tells: the right stays in force, nothing is revoked or renewed
  by the calendar, and the queue of the rights that have ended is read from the assignments, not stored. Run one by hand with
  `ExpiryReminderService.noticeDue(now)`.
  The API also runs `ExpiryRevocationSweeper` once an hour (the first pass five minutes after start, unreferenced timer): the start of the day after the end
  of a right (`QĐ-111l`, `US-03-05` AC-2, AC-14) it asks the one gate that opens a revocation (`RevocationService.open`) for every open personal right whose end
  day has passed and for which no revocation of the expiry was ever opened and no live revocation of another source is working: the source
  `TIME_LIMITED_EXPIRY`, the system as the actor (`SystemActor`, the task is marked `created_by_system` and the audit event `PROVISIONING_TASK.REVOCATION_OPENED` says
  `SYSTEM`), `referenceKind ASSIGNMENT_END_DATE` and the right as the reference, in the queue of the IT Admin in charge of the holder's department today. A right whose
  renewal waits for its decision or for the IT Admin to extend it (`RenewalHoldHook.pendingRenewalsOf`) is left alone (R-13); when the renewal is refused or withdrawn the
  next pass opens the task. The key that makes it once for a right is the reason row of the task (`provisioning_task_reasons`, source `TIME_LIMITED_EXPIRY`), so two
  instances, a pass run again and the IT Admin who starts the task from the queue never make a second task or reason (the gate locks the seat and adds none), and a task
  the IT Admin closed as failed is not opened again by the pass. Each right has a transaction of its own; one that fails is logged and tried again at the next pass without
  stopping the others. It takes nothing away (`SoD-6`): the right stays in force until the IT Admin completes the task. Run one by hand with `ExpiryRevocationService.openDue(now)`.
  The API also runs `RoleRightEndSweeper` once an hour (the first pass five minutes after startup, timer `unref`). It asks
  `RevocationService.open` for a `ROLE_ENDED` revocation for each open role right whose holder no longer holds the spending approver role.
  Under [SPEC §17](../reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md#17-sửa-10-sau-review-p2--thôi-vai-lần-nữa-20122026-d20-2-thắng-35-115-ở-các-điểm-dưới),
  a live task takes precedence and the gate can open a new task when the latest stored role end is at or after the prior failed task's closing time.
  Run one pass by hand with `RoleRightEndService.sweep(now)`.
  The API also runs `NoticeOverdueSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each notice of a
  department head that still waits for the IT Admin past its day (`personnel_notices.due_on`, fixed when it was sent from
  `PERSONNEL_NOTICE_REVIEW_WORKING_DAYS`) it sets `overdue_noticed_at` and writes the audit event `PERSONNEL_NOTICE.OVERDUE` in one
  transaction, so a notice is told once however many instances run; a failed pass only logs. It only tells: the notice is never recorded or
  rejected by the calendar and the person it is about is not changed. Run one by hand with `NoticeOverdueService.noticeOverdue(now)`.
  The API also runs `RevocationOverdueSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each departure that
  is not cancelled or closed and is past `offboarding_cases.revocation_due_on` (the `DEPARTURE_REVOCATION_WORKING_DAYS`th working day after the last
  working day, `QĐ-110c`) and whose person still holds a personal seat with **no task of revocation completed** (counted through
  `LicensingApi.countPersonalSeatsWithoutCompletedTaskOf`, whether or not the IT Admin ever opened a task), on a working day, it writes the
  notice `REVOCATION_OVERDUE` to the IT Admin in charge of the department (never the person who left; the first IT Admin who can act when none
  is named) and to the Super Admin, with the audit event `OFFBOARDING_CASE.REVOCATION_OVERDUE` (actor `SYSTEM`) in the same transaction. The key
  `offboarding:<case>:<day>` is unique for a recipient, so a case is told once for each working day however many instances or passes run; no
  notice on a Saturday, a Sunday or a non-working date; a failed pass only logs. It only tells: no task is opened, no seat taken away, the case is
  never changed. It judges departures only: the tasks of revocation a transfer opens when its grace ends (`TRANSFER`) carry no `due_on` and have no case, so it
  tells nothing about them; their deadline is worked out for the report of the SLA (`GET /reports/revocation-sla`, D-124), which counts them as overdue. Run one
  by hand with `RevocationOverdueService.noticeOverdue(now)`.
  The API also runs `BlockMomentSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each departure that is
  not cancelled or closed, has `block_announced_at IS NULL` and whose person is refused from today or earlier (the block of the case, or the
  day they left) it announces the block once (`QĐ-110b`, `QĐ-110d`). Each case has a transaction of its own that locks the employee, then the case
  `FOR UPDATE`, reads the case and the block again and sets `block_announced_at` before anything else, so a pass on another instance, a pass
  run again or a cancellation at the same time never both act; a case that fails is logged and tried again at the next pass without
  stopping the others. In that transaction the system ends the registrations of the machines of the person (cause `DEPARTURE_BLOCKED`), closes
  every open request of the person through `RequestsApi.cancelForBeneficiaryGone` with the scope `ALL_OPEN` (the ones whose grant is being
  carried out stay and the IT Admin is told), writes the audit event `OFFBOARDING_CASE.ACCESS_BLOCKED` (actor `SYSTEM`) and the line
  `ACCESS_BLOCKED` of the log of the case (no account and no ticket wrote it), and tells the Super Admin (only while the person is not yet
  marked as left) and the IT Admin (`DEPARTURE_ACCESS_BLOCKED`, one key per audience; a Super Admin who must also block the account is told once, with both tasks). A deadline of revocation already on the case is never
  changed; it is written only when the case has none. The same pass then tells the IT Admin and the Super Admin (`ACCOUNT_LOCK_OVERDUE`, key
  `ACCOUNT_LOCK_OVERDUE:<case>`, once for the case, with the audit event `OFFBOARDING_CASE.ACCOUNT_LOCK_OVERDUE`) when a departure blocked now
  has no lock of the company account from the day after it was recorded. It revokes nothing and opens no task. Run one by hand with
  `BlockAnnouncementService.announce(now)` and `AccountLockOverdueService.notice(now)`.
  The API also runs `DepartureClosureSweeper` once an hour (the first pass five minutes after start, unreferenced timer). It first writes the lock of
  the mailbox (1b) that the listener of the last K1 revocation could not write because another command held the case (`MailboxLockSettlement`,
  D-72): for each departure that is not closed and has (1a) and not (1b), when `LicensingApi.listPeopleWithMailboxLockTicked` says a completed K1
  revocation of the person kept a departure checklist with the step `MAILBOX_LOCKED` ticked, and the person holds no K1 seat without a completed
  revocation, it writes (1b) by the system (the line `MAILBOX_LOCKED` with no account, the audit event `OFFBOARDING_CASE.MAILBOX_LOCK_RECORDED`, actor
  `SYSTEM`) and closes the case if that was the last thing it waited for, in a transaction of its own that locks the employee, then the case. Then,
  for each departure whose person has left, that is not closed and has the lock of the mailbox (1b) written (`offboarding_cases.mailbox_lock_at`), it
  closes the case when
  nothing keeps it open (`QĐ-110e`, `B-1`): every personal seat of the person has a completed task of revocation (counted through
  `LicensingApi.countPersonalSeatsWithoutCompletedTaskOf`) and the lock of the company account (1a) is written. Each case has a transaction of
  its own that locks the employee, then the case `FOR UPDATE`, reads it again and writes `closed_at` with no account (`closed_by_app_user_id`
  NULL), the line `CLOSED_BY_SYSTEM` of the log of the case and the audit event `OFFBOARDING_CASE.CLOSED` (actor `SYSTEM`), so a pass on another
  instance, a pass run again or a command at the same time never both act; a case that fails is logged and tried again at the next pass without
  stopping the others. The same closing is asked for at the moment a fact that closes the case is written (the last revocation of the person
  completed, (1b) recorded on the route), so the hourly pass only settles what those did not reach. It revokes nothing and opens no task. Run one by
  hand with `MailboxLockSettlement.settle(now)` and `DepartureClosureService.sweep(now)`.
  The API also runs `TransferGraceSweeper` once an hour (the first pass five minutes after start, unreferenced timer): the grace of the old rights of a
  person who moved (`QĐ-110p`, `QĐ-110r`, SPEC MF3-C.1). It (1) tells the start of the grace (`TRANSFER_GRACE_STARTED`) of a transfer that took effect
  before the grace existed (the migration of m-17 gave it one and nobody was told; it has no `snapshot_before`, and the picture of the rights is kept
  in the same transaction, so it is told once), (2) reminds the person who moved (`TRANSFER_GRACE_ENDING`, event key `TRANSFER_GRACE_ENDING:{transfer}`)
  from `grace_reminder_on` to the last day of the grace, once for the transfer (`reminded_at` is claimed first; a person who holds nothing to lose is
  not told), and (3) the day after `grace_ends_on` asks `LicensingApi.openRevocation` for a revocation with the source `TRANSFER`, the system as the
  actor (`SystemActor`, the task is made by the system), `referenceKind DEPARTMENT_TRANSFER` and the transfer as the reference, for every personal
  right the person held from the day the transfer took effect or before that is still in force and has a revocation (K3 has none), in the queue of
  the IT Admin in charge of the new department; it writes the audit event `DEPARTMENT_TRANSFER.REVOCATION_OPENED` (actor `SYSTEM`) and tells the person
  and that IT Admin (`TRANSFER_RIGHTS_REVOKING`) once. Asking again changes nothing (the gate adds no second task and no second reason, and a seat that
  has a live task of another source is given the reason besides). Each transfer has a transaction of its own that locks the employee, then the transfer
  `FOR UPDATE`, reads it again and acts, so two instances, a pass run again or a command at the same time never both act; one that fails is logged and
  tried again at the next pass without stopping the others. Run one by hand with `TransferTellingService.announceUnannounced(now)`,
  `TransferTellingService.remind(now)` and `TransferRevocationService.sweep(now)`. At the end of its transaction for a transfer whose grace is over, the pass
  asks `TransferClosureService.closeIfDue`: when no right of the old department is left to take back (every task completed, the person held nothing, or
  the rights ended another way) the system closes the transfer (`closed_at`, `closed_by_system`, no account, `snapshot_after`, the audit event
  `DEPARTMENT_TRANSFER.CLOSED`, actor `SYSTEM`), so a person whose transfer had nothing to revoke can be moved again (`QĐ-110r`). The same closing is asked
  the moment a task of revocation of the person is completed (a listener of `RevocationListeners`), and a departure recorded while the grace lasts
  closes the transfer as superseded (`DEPARTMENT_TRANSFER.SUPERSEDED`, `superseded_by_case_id`) so the sweep opens nothing for it. When that departure is
  cancelled the transfer opens again, whole (`DEPARTMENT_TRANSFER.REOPENED`: no closing, no `snapshot_after`, no `superseded_by_case_id`), unless the person was moved
  again since; nothing is taken back at the cancellation, the sweep does it when the grace is over. A transfer is not closed while a grant of a right the person
  asked for again (R-49) still waits, because a grant that fails gives its old right back.
  The API also runs `SaasIssueSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it closes each resolved
  report of an error in a SaaS right whose last day to reopen (`saas_issues.reopen_until`, fixed when it was resolved from
  `SAAS_ISSUE_REOPEN_WORKING_DAYS`) has passed (state `CLOSED`, a `SYSTEM` entry and the audit event `SAAS_ISSUE.CLOSED`, under the row lock),
  and for each new report whose day to be taken up (`response_due_on`, fixed when it was sent from `SAAS_ISSUE_RESPONSE_WORKING_DAYS`) has
  passed it sets `response_overdue_noticed_at` and writes the audit event `SAAS_ISSUE.RESPONSE_OVERDUE` in one transaction, so a report is
  told once however many instances run; a failed pass only logs. The reminder only tells: the report keeps its IT Admin and its state and
  is never closed by the calendar while it is not resolved. Run one by hand with `SaasIssueSweepService.run(now)`.
  The API also runs `StopRequestSweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each request of a holder
  to stop the collection of a machine that is still `OPEN` after its `due_at` it sets `overdue_noticed_at` and writes the inbox notice
  `DEVICE_STOP_REQUEST_OVERDUE` in one transaction, so a request is told once however many instances run; a failed pass only logs. The reminder
  only tells: the request stays open and collection goes on until an IT Admin completes it. Run one by hand with `StopRequestSweepService.run(now)`.
  The API also runs `DeviceReturnOverdueSweeper` once an hour (the first pass five minutes after start, unreferenced timer): on a working day of
  the organization, for each open offboarding device return task past its `due_on` (`BATCH = 200`, not yet reminded today), it locks the task
  `FOR UPDATE SKIP LOCKED` in its own transaction, stamps `overdue_noticed_on` and writes the inbox notice `DEVICE_RETURN_OVERDUE` (key
  `deviceReturnOverdue:<task>:<recipient>:<day>`) to the acting IT Admins of the department (excluding the departing employee) and the usable Super
  Admin, so a task is told once per working day however many instances run; a failed pass only logs. The reminder only tells: the task stays open
  until an acting IT Admin completes it. Run one by hand with `DeviceReturnTaskSweepService.run(now)`.
  The API also runs `ItCoverageSweeper` once an hour (the first pass five minutes after start, unreferenced timer): on weekdays in the organization's
  time zone, it checks active non-starting departments without any usable acting IT Admin (neither a usable in-charge nor a usable appointed
  substitute) and writes `DEPARTMENT_IT_COVERAGE_MISSING` (key `departmentItCoverage:<department>:<day>`) to the usable Super Admin, and checks
  active unplaced-work designations whose designee is no longer an active usable IT Admin and writes `UNPLACED_WORK_WAITING` (key
  `unplacedWork:<workKind>:<workId>:<day>`) to the usable Super Admin; each notice runs in its own transaction and is idempotent per item and day,
  and a failed pass only logs. It only tells: it never appoints or modifies any IT coverage or designation. Run one by hand with
  `ItCoverageSweepService.run(now)`.
  The API also runs `SubscriptionRenewalSweeper` once an hour (the first pass five minutes after start, unreferenced timer). Each pass first runs `WorkspaceAdminAlertService.sweep` (emitting `WORKSPACE_ADMIN_NOT_WORKING` once per `(workspace, admin)` with key `WORKSPACE_ADMIN_NOT_WORKING:<workspaceId>:<employeeId>` to the usable responsible IT Admin of the workspace, or Super Admin fallback, when an admin stops working as an IT Admin) and `SeatPurchaseInvoiceDueService.remindOverdue` (emitting `SEAT_PURCHASE_INVOICE_OVERDUE` with key `SEAT_PURCHASE_INVOICE_OVERDUE:<purchaseId>` to the recorder and R1 responsible party once `invoice_due_on < today` with no open purchase invoice). Then for each active K2 term subscription not yet continued (the catalog gives at most 500, no order) it reads the point of adjustment of the period (`SBF-20`: a plan by the month opens `SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY` days before its payment day, a plan by the year `SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL` days before its deadline to cancel, the red alert `SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL` days before it; each value is the one the subscription had when its period began). For a period with no standing case, it tells the IT Admin in charge `SUBSCRIPTION_RENEWAL_ALERT` from the point to the renewal day, the IT Admin and Finance `SUBSCRIPTION_RENEWAL_RED_ALERT` once a plan by the year is at its red alert, the IT Admin `SUBSCRIPTION_RENEWAL_KEPT` on the payment day of a plan by the month that has more seats bought than it needs (audit event `SUBSCRIPTION_RENEWAL.ALERT_SENT`), and warns the IT Admin of the quality of the contract data (`SUBSCRIPTION_RENEWAL_DATA_QUALITY`, audit event `SUBSCRIPTION_RENEWAL.DATA_QUALITY_WARNED`). Once past the adjustment deadline (`today > adjustment.deadline`) with no case and no deadline event yet, `SubscriptionRenewalAutoService.lockCutoffIfDue` locks per-line targets in `subscription_line_targets` (`lockedBy = 'SYSTEM'`, `recordedQuantity = null`) under the period lock (tier `6`). Past the renewal day (up to sixty days) with no standing case and no deadline event yet, `SubscriptionRenewalAutoService.handlePassedRenewalDay` runs under the period lock (tier `6`) and `subscription_deadline_events` (`ON CONFLICT DO NOTHING`): when `autoRenew = true`, it records a system `UNCONFIRMED` renewal (`AUTO_RENEWAL_INCIDENT`) using `seats(L, renewalOn - 1)`, opens the next period with `lines[]`, carries held seats (`RENEWAL_CARRY`), writes `SUBSCRIPTION.AUTO_RENEWAL_INCIDENT`, and notifies IT Admin, Finance, and the Spending Approver; when `autoRenew = false`, it records `EXPIRY_MARKED`, closes live lines as `ENDED` on `closedOn`, writes `SUBSCRIPTION.EXPIRY_MARKED`, and notifies IT Admin and Finance. Each notice carries an idempotent event key (`subscription-adjustment-point:{subscription}:{deadline}`, `subscription-renewal-red:…`, `subscription-renewal-kept:…`, `subscription-incident:{subscription}:{renewal day}`, `subscription-expiry:…`), per-line needs/targets are computed only for periods with something due today, and a subscription whose period fails does not stop the others (logged by id and error kind and retried on the next pass). Run one by hand with `SubscriptionRenewalSweepService.sweep(now)`.
  The API also runs `VendorAccountEvidenceSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it deletes the evidence of the review of the accounts at the vendors (`SBF-08`, `vendor_account_discrepancies`) whose day is older than 24 months (`US-14-04` AC-2), open or decided, at most 500 rows per transaction (`DELETE … FOR UPDATE SKIP LOCKED`, the oldest first, passes repeat until none is left), and writes one audit event `VENDOR_ACCOUNT_EVIDENCE.EXPIRED` with actor `SYSTEM` for each organization and batch with the number deleted and the cutoff, never what was deleted. A case outside the process (`out_of_process_cases`) and the expense it recorded are kept; a failed pass only logs. Run one by hand with `VendorAccountEvidenceRetentionService.sweep(now)`.
  The API also runs `VendorUsageRetentionSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it deletes `usage_activity_days` strictly before the 6-month calendar cutoff (`usageCutoff`, including superseded rows) and raw `usage_import_rows` of closed imports (`COMPLETED`, `CANCELLED`, or `PREVIEW` at least one day past `expires_at`) whose `coverage_to` is before `usageCutoff`, plus the leaver retention branch (`leaverCutoff`, 30 days after last working day: both active and latest ended mappings bounded to `<= leftOn`, `ACTIVE_IN_WINDOW` checked by window start date, and closed import rows with `coverage_from <= leftOn`), at most 5,000 rows per transaction (`FOR UPDATE SKIP LOCKED`), keeping `usage_imports` summary rows and identity mappings, and writing one audit event `VENDOR_USAGE.PURGED` (`SYSTEM`, counts and cutoff only, `reason: 'HOLDER_LEFT'` for leavers, never content); a failed pass only logs. Run one by hand with `VendorUsageRetentionService.purge(now)`.
  The API also runs `EmployeeImportRetentionSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it deletes `employee_import_rows` of closed employee imports (`confirmed_at`, `cancelled_at`, or `expires_at` while still `PREVIEW`, converted to the organization's time zone) strictly older than 30 days (`today - 30`), at most 5,000 rows per transaction (`FOR UPDATE SKIP LOCKED`), keeping `employee_imports` summary rows and writing one audit event `EMPLOYEE_IMPORT_ROWS.PURGED` (`SYSTEM`, row count and cutoff only, never PII); a failed pass only logs. Run one by hand with `EmployeeImportRetentionService.purge(now)`.
  The API also runs `BudgetAttachmentExpirySweeper` once an hour (the first pass five minutes after start, unreferenced timer): for each unattached document upload whose deadline has passed (`AWAITING_UPLOAD` older than 24 hours, `UPLOADED` older than 7 days) it marks the attachment `EXPIRED`, writes the audit event `BUDGET_ATTACHMENT.EXPIRED` with actor `SYSTEM`, and deletes the abandoned storage object(s) after commit; each file is picked and locked `FOR UPDATE SKIP LOCKED` inside its own transaction (a file a proposal send holds is skipped, never waited for; at most 100 per pass), attached, removed and discarded records are left untouched, and a failed pass only logs. Run one by hand with `BudgetAttachmentExpiryService.expire(now)`.
  The API also runs `YearStartCommitmentsSweeper` once an hour (the first pass five minutes after start, unreferenced timer): the first pass after
  midnight of 01/01 in the time zone of the organization makes one commitment of the new year (`budget_commitments.origin = 'YEAR_START'`) for each
  paid request (`K1`/`K2`) whose right goes on or that was approved as spend and not yet granted, and completes the mark
  `year_start_commitment_runs` of the year, so the hours after find nothing to do. It is idempotent and safe for several instances without a leader:
  a request holds one commitment a year (unique key and a check under the row lock), the rows of the requests are locked `FOR UPDATE` in order of id
  before the lock of the Cost Center and year (the order of the budgets), the batches (at most 100 requests) are separate transactions, and the pass
  that completes the mark writes the audit event `BUDGET_COMMITMENT.YEAR_START_RUN` once (`BUDGET_COMMITMENT.CREATED` for each commitment and
  `BUDGET_COMMITMENT.YEAR_START_SKIPPED` with `NO_PRICE`, `NO_COST_CENTER` or `AMOUNT_TOO_LARGE` for a request left
  out, all by the `SYSTEM`). The amount of a seat that still stands after 31/12 is what its approval kept of the year after (`QĐ-111ak`: the part of the year after of a request for months of use, one row of `access_request_line_amounts` for each person of a group; a person who left or whose seat was closed holds nothing; a seat that closes in the new year before its term holds the months to that day at the price its approval counted with, never more than it kept), or twelve months of the price of 01/01 for a right with no end; a request of an older release that kept nothing is counted by the months to the end of its seat at that price. The price is in dong as it stands: nothing is converted, and a price left in another currency is `NO_PRICE`. A number its approval kept in another currency than dong (a request approved before the prices were all in dong) is not read as dong either: the seat is counted by its months at the price of 01/01 and the audit event `BUDGET_COMMITMENT.YEAR_START_SAVED_AMOUNT_IGNORED` (by the `SYSTEM`, with the request, the currency and the number left) says so. Each
  step (opening, each batch) first takes `pg_try_advisory_xact_lock` of the organization and year; an instance that finds it taken leaves the pass to
  the holder. Each batch records the last request it went through (`resume_after_id`) and adds its counts, so a pass after a failure goes on after it
  and writes no event twice. A year with no approved budget makes the commitment waiting for one (`NO_BUDGET`), attached when a version is approved;
  the migration marks the year before the deployment done, so the first sweep after the deployment makes the pass of the year of the deployment;
  an organization with no mark only marks its first year when it sent no request before that year began; a gap in the marks is logged as a
  warning; a failed pass only logs and is tried again at the next hour. Run one by hand with `YearStartCommitmentsService.run(now)`; after 01/01 check `year_start_commitment_runs` has the year with `completed_at` and
  `budget_commitments` has rows with `origin = 'YEAR_START'`.
  The API also runs `NextYearReminderSweeper` once an hour (the first pass five minutes after start, unreferenced timer): on 01/12 in the time zone of
  the organization and then on every Monday, until a version is approved (`QĐ-111am`, B-4), it tells Finance and the spending approver, when one or more Cost Centers
  in use of the departments of the year asked for have no approved budget of it (`BudgetFactsRepo.approvedOfCostCenters`), with one aggregated inbox notice per recipient
  `BUDGET_NEXT_YEAR_MISSING` (`subject` null; the year and `costCenterCount` only, never a figure). The year asked for is the next one in December and the year that runs from
  01/01 (the Mondays of January and after go on for it), and nothing is told on any other day. The key `nextYearBudget:<year>:<day>` is unique
  for a recipient, so each recipient is told once for each day however many instances or passes run; each recipient has a transaction of its own, a
  failure is logged and tried again at the next pass of the day without stopping the others, and a failed pass only logs. It only tells: no budget, version
  or request is changed. Run one by hand with `NextYearReminderService.noticeDue(now)`.
  The API also runs `BudgetReviewSweeper` once an hour (the first pass five minutes after start, unreferenced timer): on the fifth working day of a month (the calendar of working days of the operating parameters, in the time zone of the organization; a fixed rule, not a parameter, R-47) it asks Finance, with the inbox notice `BUDGET_REVIEW_DUE` (the year and the month only), to close the month before when no review period of it exists (`BudgetReviewReminderService.noticeDue`); on every pass (`BudgetReviewPoolWatchService`) it sets the cumulative year-to-month shared-pool unallocated total (sum of the four sub-lines from `SharedPoolLineFactsService`: `idleCost`, `invoiceVariance`/`invoiceVarianceInReview`, `deviceLotPurchases`, `replacementKeys`) against `shared_pool_reserve_minor` of the budget cycle and, when strictly above, warns Finance with `BUDGET_SHARED_POOL_OVER_RESERVE`; and on every pass (`SharedPoolLineAlertService.warnIdleRatioForMonth`) it evaluates the last ended month for any K2 subscription/line or `REQUEST` K4 lot whose excess idle cost ratio exceeds 10 % (pre-tax for lots), emitting `IDLE_SEAT_COST_RATIO_HIGH` (`IDLE_SEAT_COST_RATIO_HIGH:<subscriptionId>:<YYYY-MM>`) or `LICENSE_LOT_IDLE_COST_HIGH` (`LICENSE_LOT_IDLE_COST_HIGH:<lotId>:<YYYY-MM>`) to the usable responsible IT Admin (fallback usable Super Admin). The keys `budgetReviewDue:<year>-<month>`, `sharedPoolOverReserve:<year>-<month>`, `IDLE_SEAT_COST_RATIO_HIGH:<id>:<YYYY-MM>`, and `LICENSE_LOT_IDLE_COST_HIGH:<id>:<YYYY-MM>` are unique per subject/recipient, so each month is notified once however many instances or passes run (the close of the month by Finance writes the same reserve warning with the same key); a failed pass only logs and is tried again at the next hour. On the same pass it reminds the heads of departments to explain a quarterly review (`RV-3`, `B-7`, `BudgetReviewExplanationReminderService.remind`): for each quarter that waits for explanations (`state = AWAITING_EXPLANATIONS`) whose due day (`explanations_due_on`, the fifth working day from the close, a fixed rule) is today or past, on the due day and then on every Monday, it tells the head of each Cost Center that was asked and has not explained with `BUDGET_REVIEW_EXPLANATION_DUE` (the period, the Cost Center, the year, the month and the due day, no figure); a department with no head has nobody to tell. The key `review:<period>:<Cost Center>:<day>` is unique for a recipient (`D12`), so a day is told once however many instances or passes run, and a quarter that Finance signed or a head who explained is never told again. A late explanation is never refused: the day only reminds. It only tells: no month is closed, no budget or request is changed. Run one by hand with `BudgetReviewReminderService.noticeDue(now)`.
  The API also runs `InternalRulesSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it asks for the run of the rules `G1` (free seats of a `PER_SEAT` subscription) and `G2` (a seat still held by a person who left) for the period `RULE_SCHEDULE_G1_G2` names (a day, or an ISO week). The run is claimed with `INSERT … ON CONFLICT DO NOTHING` on `ghost_seat_rule_runs` (one row per organization, rule set and period), so two instances make one run; a run `RUNNING` for two hours or `FAILED`, with fewer than three attempts, is taken over (`attempt + 1`). Each subscription and each seat is judged in a transaction of its own (one that fails is counted in `failed_count`, the others go on), the audit events `GHOST_SEAT.*` have actor `SYSTEM`, and why a subject was left out is kept in `ghost_seat_rule_skips` (append-only). It opens no revocation and changes no seat (`SoD-6`); a failed pass only logs. Run one by hand with `InternalRulesService.run(now)`, or over HTTP with `POST /api/v1/ghost-seat-rule-runs` (IT Admin, Super Admin): it runs `G1`/`G2` and `G3`/`G4` now under a period key of its own (`MANUAL-<instant>`), so a period already run does not stop it, while an open recommendation stays unique. Every run, scheduled or by hand, holds the session advisory lock `ghost-seat-rule-run:<organization>:<rule set>` while it works: a scheduled tick that finds it taken leaves the period for the next tick, a run by hand answers 409 `GHOST_SEAT.RULE_RUN_BUSY`.
  The API also runs `UsageRulesSweeper` once an hour (the first pass five minutes after start, unreferenced timer): it asks for the run of the rules `G3` (a seat never used) and `G4` (a seat no longer used) for the period `RULE_SCHEDULE_G3_G4` names (a day or an ISO week; weekly by default), claimed by `INSERT … ON CONFLICT DO NOTHING` so one instance runs it. It reads the evidence of the usage per application through `UsageEvidenceApi`, judges each seat in a transaction of its own, changes no seat, and a failed pass only logs. Run one by hand with `UsageRulesService.run(now)`.
  The record of a departure has no job of its own: `EMPLOYEE_LEFT` is told once in the transaction that sets the employee `TERMINATED` (the
  unique `(kind, subject_id)` of the announcements makes a second telling a no-op), and a person who has left is refused by the sign-in and
  the access guard from their next action because they read the status of the employee, not a flag of the account. The reminder to the
  Super Admin to lock the account (`OFFBOARDING_CASE.ACCOUNT_LOCK_REMINDER`) and the alert of the departure are audit events only.
  The requests and grants of a person who leaves have no job either: nothing closes them by itself. The record writes the audit event
  `OFFBOARDING_CASE.OPEN_REQUESTS_FOUND` (how many of each) and the case shows a warning; once the person is `TERMINATED` the IT Admin closes
  each request with `POST /access-requests/{id}/cancellation`, which writes `ACCESS_REQUEST.CANCELLED` (the notice to the people concerned and
  to Finance is read from it by the status projection) and cancels the task of the grant, never touching a grant that is done. A request for a group is closed one person at a time with
  `POST /access-requests/{id}/lines/{employeeId}/departure-closure`, which writes `ACCESS_REQUEST.LINE_CANCELLED` (the sender is told of that line
  only, the others of the group are not) and ends the request only when its last live line is closed.
  The roles of a person who leaves have no job either: the record writes the audit event `OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED` (the roles, the
  priority, the workspaces by name and whether an emergency account is declared, never a password, a key or the name of that account) once, again
  when the roles change before the last working day and, with the highest priority, when a person who left still holds the Super Admin role or a
  workspace. Nothing here locks, revokes or reassigns anything; the notification channel reads the event (`g4-notification-delivery`).

- A failed pass of a job (`*.job.ts`, the loops of the worker) or of a sweep that works record by record logs one line,
  `<kind> failed: <description>`, where the description is `describeForOperator`
  ([operator-error.ts](../../src/infrastructure/observability/operator-error.ts)): the class name of the error, its Prisma
  code or SQLSTATE, `retryable=true|false` (true when the database or a network connection was only unavailable for a while:
  deadlock, lock or statement timeout, a dropped or refused connection, SMTP included) and the name of the error underneath, one level. Never the message of the error, which can carry a
  name, an address or a secret. A loop over records names the record that failed (`step <id>`), and one failure does not
  stop the next record. An error that is not just something being unavailable for a while adds its stack frames as the trace argument
  of `logger.error` (`traceForOperator`; the frames carry no message). The pass behaves as before: it goes on at the next
  tick, and a listener that throws still rolls its transaction back. Never log `(error as Error).name`: gate `module-layout`
  fails on it anywhere in `src/`.
- Business modules call ObjectStoragePort rather than vendor SDKs.
- A signed upload link signs the declared `Content-Type` and `Content-Length` and lives two minutes; what was looked at is
  copied once to a key no upload link reaches before it is kept (ADR-0014). A download link is an `attachment` with the
  declared type, and a response that carries a link is `Cache-Control: no-store`.
- Opening a secret is counted per account in PostgreSQL (`license_key_reveal_windows`: 10 a minute, 200 a day), in the
  transaction that opens it and audits it; a refusal is 429 `HTTP_TOO_MANY_REQUESTS` and leaves the count as it was.
- A token in a file is masked before anything is stored, in the form with its spaces and invisible characters taken out;
  what is not a name at all is masked as invalid. The upload of an import takes one file and two small fields.
- Encryption keys are standard padded base64 of 32 bytes, and no two keys of either purpose, current or previous, are the
  same bytes. Only `NODE_ENV=test` may use a public secret or the public MinIO credentials.
- Check permissions before issuing short-lived signed URLs; objects remain private.
- Filenames, MIME, bytes, CSV/XLSX cells and queue payloads are untrusted input.
- Imports need limits, ownership/purpose checks and idempotency defined by the US.
- Retries must preserve PostgreSQL constraints and leases. BullMQ carries only outbox IDs and safe outcome or
  error codes. SMTP payloads and invitation tokens stay in the encrypted PostgreSQL outbox.
- Mocks do not prove real storage access, revocation or worker retry behavior.

[Architecture](../../ARCHITECTURE.md) ? [Tests](../../test/README.md).
