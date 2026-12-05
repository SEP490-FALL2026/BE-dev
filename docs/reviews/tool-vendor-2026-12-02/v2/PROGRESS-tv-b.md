# TV-B progress

Source: ERRATA-2.3 > SPEC-2.2 / PLAN-2.2 / PROMPT-TV-B.

Skill Preflight: ponytail full (minimal complete change); executing-plans (task execution and decisions); test-driven-development (RED/GREEN); incremental-implementation (one task per commit); be-quick-check (local verification); verification-before-completion (evidence); dispatching-parallel-agents (disjoint ownership); git-workflow-and-versioning (isolated branch and commits); receiving-code-review (verify findings); systematic-debugging (investigate failed checks).

Base: a5f4da87f, branch feat/tv-control-retention, worktree tv-b.

| Task   | Status                  | Evidence                                                                        |
| ------ | ----------------------- | ------------------------------------------------------------------------------- |
| B1, B3 | Implemented, CI pending | 25 focused unit tests passed; HTTP tests written                                |
| B2, B4 | Implemented, CI pending | B2 RED to GREEN 10 tests; B4/text/table RED to GREEN 349 tests                  |
| B5     | Implemented, CI pending | 13 focused units passed; PostgreSQL acceptance written                          |
| B6     | Implemented, CI pending | 54 associated units passed including sequential-tx regression and module wiring |
| B7     | Waiting                 | Requires TV-A merged into dev                                                   |

D-1: use actual intake_rejections.rejected_at as receipt timestamp, no migration; SPEC received_at does not exist.

Interface preflight: B2 changes upsertMany return to rows; all three intake callers must count inserted rows. B1 closure reuses employeeIdOfDiscrepancy after lockCase, preserving locks. B5+B6 register in usage.module.ts centrally. B7 waits for TV-A Prisma fields. Shared notification append blocks must survive TV-C rebase.

Local full/HTTP/integration/e2e tests prohibited; full workflow_dispatch CI pending.

Quick check: typecheck PASS after complete principal fixture corrections; arch:check PASS (3688 modules, 19918 dependencies); rules:check PASS (567 files, 4248 links, 0 errors). Initial gates 369 PASS / 2 FAIL (B6 transaction Promise.all and public export manifest); both failed files rerun PASS, 80 tests. Other 17 gate files passed initially. Per-file unit verification: 26 files, 512 tests, all exit 0 (including existing notification parameter/target/recipient/text tables). OpenAPI export PASS on stable source, diff limited to authorized roles/errors/descriptions and onboarding step schema; module graph generated. Initial lint reported 21 new-spec typing/metadata/formatting errors; all affected files corrected with targeted lint PASS; final whole lint PASS with the CI process heap.

Independent review: no critical/important B2/B4 runtime issue; added real CI reopening acceptance because mocks cannot prove SQL behavior. B6 review found transaction sequencing and missing public export manifest; fixed without weakening gates.

TV-A: gh pr list -R SEP490-FALL2026/BE-dev --state merged --head feat/tv-chatgpt-window --json number,mergedAt returned [] on 2026-12-04; B7 remains WAITING.

Commits: B1 43b94a22f; B3 335a9873a; B2 2d304e981; B4 54da94fb6; B5 401c08a5e; B6 5b6cbdc66. All publication remains coordinated by the root agent; no PR, merge, dev/main push, migration, or local integration execution.

D-3: existing vendor-account-review-identity.integration-spec.ts now uses another usable IT Admin to review h.it1's discrepancy; all identity-join assertions preserved. Required by the deliberate B1 behavior change.

Final whole lint PASS with process-local NODE_OPTIONS=--max-old-space-size=6144, matching .github/workflows/ci.yml. A previous final attempt exhausted the default 4 GB heap (exit 134); no rules/config changes or suppressions. All seven local quick-check steps now have passing evidence; final typecheck after the identity-reviewer fixture edit PASS (exit 0).

Final independent review: no open Critical/Important findings and no deferred minors. Database acceptance, HTTP guards and full suite still require CI. Actual CI run/jobs are recorded in D:/FPT/FALL2026/NOTE MD/logs-tool-vendor-tv-b.txt to preserve final-SHA CI evidence without a post-CI documentation commit.
