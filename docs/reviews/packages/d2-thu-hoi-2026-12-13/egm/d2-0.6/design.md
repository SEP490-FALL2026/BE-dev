# EGM design (Sonnet) — D2 0.6 — 14/12/2026
CRITICAL
C1 RequestOutcomeListeners listener runs inside grant-completion tx (holds task/subscription/seat); locking employee→transfer then openRevocation = reverse lock order ⟹ deadlock cycle with sweep; throw rolls back a grant IT already did on vendor. Fix: drop listener; sweep state-derived: rightsToTakeBack adds open personal seats whose originating request departmentId = fromDepartmentId and effectiveFrom ≥ effectiveOn; dueOn = max(effectiveOn, seat.effectiveFrom).
C2 Migration …5000 leaves department_transfers_guard() (20261113002000_personnel_transfer_superseded lines 34-84) reading OLD.grace_ends_on/grace_reminder_on/reminded_at/superseded_by_case_id ⟹ every UPDATE of EFFECTIVE transfer fails at runtime. Fix: CREATE OR REPLACE guard; M test updating EFFECTIVE transfer (open + close).
MAJOR
C3 closeIfDue reads seats then pending count — race under READ COMMITTED leaks late grant; read pending first / one query.
C4 pendingOldGrants no exit if IT never closes request (transfer stuck REVOKING, blocks next transfer TRANSFER_SETTLING); nothing subscribes ENDED_WITHOUT_GRANT — sweep is the closer; state it; visibility/force-close.
C5 RequestOutcomeEvent has no assignment id; "coder chọn chỗ đọc" ⟹ decide in SPEC (C1 approach).
C6 snapshot_before claim can't be one UPDATE (snapshot written after apply; guard forbids rewrite). settle flip PENDING→EFFECTIVE already idempotency token ⟹ delete claim; CHECK status<>'EFFECTIVE' OR snapshot_before IS NOT NULL; delete keepPicture/legacy m-17 path; revocationDue requires snapshot.
C7 QUEUED cancel must read task status under task lock (task → request/line order); grantCancelAction re-checks; race VD; QUEUED EXTEND of a snapshot right: extension cancelled + right revoked — spell out.
C8 SLA dueOn for task-less transfer = max(effectiveOn,today) drifts daily; use effectiveOn for reports; listener endedOn vs sweep today two rules.
MINOR
C9 reopen keeps old due (reasons immutable) — state; VD Friday-effective/Monday-sweep.
C10 reverse VD: departure first then TRANSFER reason with earlier due ⟹ task due earliest.
C11 notice sent from sweep (≤1 h late); consider takeEffect tx or state latency.
C12 layering ok; static binds; requests/README "chưa có bên đăng ký".
C13 dead code list incomplete: TransferInGrace, findInGraceOf, pageReminderDue, pageUnannounced, claimReminder, lockSupersededBy, reopen(superseded), hasNewerThan; outcomesOf→listRegrantedAssignments; snapshotAfterJson decode REGRANTED/TAKEN_OVER.
C14 split PC return + SLA TASK into third branch if Owner accepts.
