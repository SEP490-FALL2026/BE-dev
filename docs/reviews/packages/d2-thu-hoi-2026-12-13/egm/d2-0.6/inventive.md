# EGM inventive-catalyst (Sonnet) — D2 0.6 — 14/12/2026 (read docs only)
1 Re-request gap: ALREADY_HOLDS_ACCESS until IT finishes revocation, then approval+grant ⟹ outage. Options: ignore held right covered by open TRANSFER revoke task (grant gated after revoke) / allow Request while transfer PENDING. Else Owner accepts outage = approval latency.
2 Notice on effective day too late to act; send at record time (PENDING) — contradicts literal D14-16; Owner confirm.
3 Spec sends >1 notice (cancel, NEEDS_IT_CHECK, late-grant) though "duy nhất"; aggregate; no late-grant notice.
4 Saturday due ⟹ late Monday: pre-notify IT last working day / SLA flag nonWorkingDue; else Owner accepts.
5 Offboarding: due = last day, IT may revoke at 08:00 — advisory text "after end of day".
6 Late grant: IT can abort IN_PROGRESS (CLOSED_FAILED reason TRANSFER_EFFECTIVE) in NEEDS_IT_CHECK text.
7 Closure vs late grants: RETRY_SCHEDULED/FAILED not counted; ENG→DES→ENG edge; option remove pendingOldGrants and reopen closed transfer (cost: CLOSED flips back).
8 Shared-file invariant false (licensing.module.ts, api-collection-registry, parameter text, A-18 RETURN due from B1) ⟹ stack B on A, closed shared list; A-18 set due_on in harness.
9 "No data migration" vs DELETE parameter_values, CHECK 23514; preflight DO $$ RAISE 'run seed:reset'; tolerant param reader.
10 Sweep down across effective day: access stays; accept + optional lag field.
Owner must accept: re-request gap; Saturday-late; "within the day" for offboarding; notice timing reading of D14-16.
