# Overnight Decisions — PR #134 Grant SLA Follow-up (2026-12-03)

## D-1 (M-6): Scope of "waiting on employee" exclusion without invitation-acceptance schema

- **Context:** Review M-6 raised two cases: (a) a future vendor-invitation `pending acceptance` status in `ProvisioningTaskStatus` (not yet in schema), and (b) `NEW_SOFTWARE` with `planId = null` waiting to be linked to the catalog (`SBF-15`, which is IT's work). In `coordinator/2026-12-03b/DECISIONS.md` (Owner 03/12), Owner explicitly dropped the unaccepted-invitation feature ("Không đổi schema 'chờ chấp nhận'").
- **Decision (safest option):**
  1. Do not add any new `ProvisioningTaskStatus` enum value or migration.
  2. Keep `r.state IN ('AWAITING_EXECUTION', 'EXECUTING')` so requests waiting on the employee (`AWAITING_REQUESTER_REVISION`) never receive `GRANT_SLA_REMINDER`, and resume reminding once returned to IT (`AWAITING_EXECUTION`).
  3. Add SQL guard `r.type <> 'GROUP_GRANT' OR EXISTS (SELECT 1 FROM access_request_lines l WHERE l.request_id = r.id AND l.state IN ('APPROVED', 'EXECUTING'))` in both `grantCandidates` and `lockGrantRequest` so IT is never reminded for a group request when no line is awaiting IT.
  4. Keep `NEW_SOFTWARE` with `planId = null` in scope because registering/linking the catalog plan (`SBF-15`) is IT's responsibility.
