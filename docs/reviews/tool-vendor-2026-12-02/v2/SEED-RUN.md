# TV-S seed evidence

## Preparation only — S6 not run

Worktree `D:/FPT/FALL2026/Code/tv-s`, branch `feat/tv-seed`, base `a5f4da87f` (`origin/dev` at creation).
Dedicated Docker project `tv-seed`: PostgreSQL loopback 55443, Redis loopback 56383, separate volumes. Both healthy.

Commands: process-local `POSTGRES_PORT=55443 REDIS_PORT=56383 docker compose -p tv-seed up -d --wait` succeeded;
`DATABASE_URL=postgresql://app:app@127.0.0.1:55443/software_license_management pnpm.cmd db:migrate:deploy` succeeded,
338 existing migrations applied, no new migration. `.env` was never opened, copied or edited.

No reset/apply seed, before/after API measurements or next-day live rerun performed. S5 live waits for TV-A merged;
S6 waits for TV-A, TV-B, TV-C and L5B merged (or an explicit coordinator fallback). `seed-rerun.integration-spec.ts`
is unchanged until the E-3 post-L5B integration; no measured counts are invented.

## S5 fixture budget prediction (M-16)

Pure fixture helpers, dated 2026-12-07: adding FIN1/DES1 ChatGPT Team at 625,000 VND/month adds 7,500,000 VND to each
department's annual baseline. The tight budget bases adjust through the existing `tightPlanFor` helper.

| Department | Before extra Team seats                               | After extra Team seats                                | Expected light         |
| ---------- | ----------------------------------------------------- | ----------------------------------------------------- | ---------------------- |
| DES        | base 14,420,000; reserve 504,700; forecast 15,250,000 | base 15,670,000; reserve 509,275; forecast 16,500,000 | RED before and after   |
| FIN        | base 10,475,000; reserve 523,750; forecast 10,475,000 | base 11,725,000; reserve 586,250; forecast 11,725,000 | GREEN before and after |
| ITO        | Existing helper selects GREEN                         | Existing helper selects GREEN                         | GREEN                  |

`shared-demo-v5-chatgpt.spec.ts` asserts the cost deltas and these light conditions. These are fixture predictions,
not live API measurements; S6 must confirm them and compare all invoice-period outcomes.

## Known boundaries to verify after rebase

- Current base backend does not accept `rosterImportId` yet. TV-A supplies that contract; do not modify it in TV-S.
- Verify all four identical Members file contents can be imported for their distinct coverage dates, with each paired
  Leaderboard using the corresponding completed roster. Test fixtures exercise wire `coverage: { from, to }`.
- Six collection starts precede their immutable HTTP acknowledgement timestamps; this is an explicit seed-only projection.
- A partial STALE collector run returns `conflict` rather than silently replacing credentials or claiming readiness.
  A fresh isolated demo reset is the current recovery boundary.
- Final required audit counts: `COLLECTION_BACKDATED` x6, `ALLOWLIST_PUBLISHED_AS_OF` x1, `LAST_ACCEPTED_SET` x1.
- Day-after live verification is coordinator work on 07/12, not a TV-S DONE prerequisite (M-11).
