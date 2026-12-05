# TV-S / S6 Seed Evidence (`feat/tv-all`, 2026-12-05)

## 1. Environment & Commands (SPEC §10.7, LUẬT 6)

- **Dedicated local container project:** `tv-all` (`POSTGRES_PORT=55446`, `REDIS_PORT=56386`, `MINIO_PORT=59006`, `MINIO_CONSOLE_PORT=59016`, `PORT=3046`).
- **Config:** `.env.seed.local` copied from `.env.seed.local.example` (gitignored, verified via `git check-ignore .env.seed.local`, never committed; `.env` never opened).
- **Before baseline:** detached worktree `tv-before` at `origin/dev` `74e1c71f8` (PR #170 invoice-period merged, before tool-vendor).
- **After combined:** worktree `tv-all` at `feat/tv-all` `43eeaaccf` (TV-A + TV-B + B7 + TV-C + TV-S + I-S1 + mutation tests + PR #170 invoice-period).

Commands executed on the **same container** on `2026-12-05` (with clean `docker compose -p tv-all --profile storage down -v && up -d --wait` + `template1` `_prisma_migrations` + MinIO bucket `software-license-files` before each run):

1. **Before (`origin/dev` `74e1c71f8`):**
   - `pnpm seed:local` → **exit 0** (`Tổng: ĐÃ CÓ 6 · ĐÃ GHI 116 — mã thoát 0`, 0 conflict, 0 failed).
2. **After (`feat/tv-all` `43eeaaccf`):**
   - `pnpm seed:local` → **exit 0** (0 conflict, 0 failed).
   - `pnpm seed:local -- --continue` → **exit 2** (`Tổng: ĐÃ CÓ 123 — mã thoát 2`, all 123 steps `ĐÃ CÓ`).

## 2. Before → After Measurement Table (SPEC §10.7)

| Metric | Before (`origin/dev` `74e1c71f8`) | After (`feat/tv-all` `43eeaaccf`) | Status |
| --- | --- | --- | --- |
| Catalog (`applications` / `plans` / `subscriptions` / `lots`) | `10` / `13` / `10` / `2` | **`12` / `15` / `10` / `2`** (+Antigravity, +Claude K1) | PASS (E-3b) |
| G1 (`G1:OPEN`) | `10` | **`10`** (delta `0`) | PASS |
| G2 (`G2:OPEN` / `G2:RECLAIM_DECIDED`) | `2` / `3` | **`2` / `3`** (delta `0`) | PASS |
| G3 (`G3:AWAITING_DECISION` / `G3:WAITING_FOR_HEAD`) | `1` / `1` | **`2` / `1`** (+1 `NV-DES1·ChatGPT` `ACTION`) | PASS |
| G4 (`G4:AWAITING_DECISION` / `CLOSED` / `RECLAIM_DECIDED`) | `1` / `1` / `1` | **`2` / `1` / `1`** (+1 `NV-FIN1·ChatGPT` `REVIEW`) | PASS |
| Trap T1 (`NV-ITA2·Jira` machine account) | — | **`EXCLUDED` (`SERVICE_ACCOUNT`), 0 recommendations** | PASS |
| Trap T2 (`NV-DES2·Microsoft 365` long leave) | — | **`EXCLUDED` (`LEAVE_OR_HANDOVER`), 0 recommendations** | PASS |
| Trap T3 (`NV-ITA1·Figma` granted D0−40, Signed in) | — | **`INSUFFICIENT_EVIDENCE` (`COVERAGE`), 0 recommendations** | PASS |
| Discrepancies (`COLLECTOR_UNLISTED:OPEN`) | `1` | **`0`** (`1 → 0`) | PASS |
| Discrepancies (`NO_ASSIGNMENT:OPEN`) | `1` (`FIN1·Figma`) | **`2`** (`NV-ENG1·ChatGPT` `Active from 2026-10-21 to 2026-12-04`; `NV-ITA2·ChatGPT` `Member on 2026-12-04`) | PASS |
| Discrepancies (`UNMATCHED_IDENTITY:OPEN`) | `1` (`Figma`) | **`1`** (`Figma`, `an.nguyen@saoviet-old.example`) | PASS |
| Usage sources / completed imports | `6` / `6` | **`7` / `13`** (ChatGPT Members 4/4 + Leaderboard 4/4) | PASS (S5) |
| Devices / `ACTIVE` devices | `10` / `2` | **`14` / `6`** (6 collector machines: `SV-LT-001,002,006,007,008,009`) | PASS |
| Collector days (`ai_usage_days`) | `CODEX: 2` | **`ANTIGRAVITY_CLI: 107`, `CLAUDE_CODE: 31`, `CODEX: 155`** (`31`/tool; `SV-LT-008`: `14`, `lastAcceptedAt` `2026-11-19 08:00 +07`) | PASS |
| Collector snapshots (`tool_status_snapshots`) | — | `SV-LT-006` `CODEX` `PRIMARY:96`, `SV-LT-009` `ANTIGRAVITY_CLI` `DAILY:100`, `SV-LT-009` `CODEX` `LOGGED_OUT` | PASS |
| `FINH·Figma` revocation task | — | `QUEUED`, `not_before=2026-12-12`, **`due_on=2026-12-18`** (+5 working days) | PASS |
| Purchased seats (Jira / M365 / Figma / ChatGPT) | `8` / `12` / `9` / `3` | **`8` / `12` / `9` / `5`** (Jira/M365/Figma unchanged; ChatGPT `3 → 5`) | PASS |
| Audit `DEMO_DATASET.*` | `SUBSCRIPTION_BACKDATED: 3` | **`COLLECTION_BACKDATED: 6`, `ALLOWLIST_PUBLISHED_AS_OF: 1`, `LAST_ACCEPTED_SET: 1`**, `SUBSCRIPTION_BACKDATED: 3` | PASS (AC-G4) |
| Super Admin notifications (B2/B4) | `0` / `0` | **`MACHINE_ACCOUNT_FLAG_SET: 1`, `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN: 1`** | PASS |
| Invoice-period package (R-7): `purchaseInvoices` | `CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4` | **`CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4`** (unchanged) | PASS |
| Invoice-period package (R-7): `invoiceTasks` | `DONE:INVOICED: 2, OPEN:NONE: 2` | **`DONE:INVOICED: 2, OPEN:NONE: 2`** (unchanged) | PASS |
| Budget / spendQueue / reserve cap | `spendQueue: {NONE:3, USES_RESERVE:2, BLOCKED:4}`, `blockedByTheReserveCap: 2` | **Unchanged** (DES `16,318,663`, ENG `96,300,000`, FIN `12,705,000`, ITO `17,000,000` VND; 0 E-3c drift) | PASS |

## 3. E-3 Notes

- `test/integration/installation/seed-rerun.integration-spec.ts` updated per `ERRATA-2.3.md` E-3(a)–(c): switched `demo` to `SeedGraphModule`, passed `allowlistSeed` and `collectorSeed` alongside `invoiceTasks`, updated `catalog` + MF-5 counts to the exact S6 measurements above, and updated `overrides: 5 → 6` (`D-3`: TV-S adds `NV-DES2·Microsoft 365` T2 trap seat, triggering +1 `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` on `[W8-R20]` NV-DES2 Google Workspace; 6 total: R20 ×1, R22 ×1, R35 ×2, R37 ×2).
- L5B block (`contracts`, `purchaseInvoices`, `invoiceTasks`, `invoiceReadingsByFile`, `invoicesWithSnapshot`) kept untouched.
- Other seed integration harnesses (`seed.integration-spec.ts`, `seed-bootstrap.integration-spec.ts`, `seed-calendar.integration-spec.ts`, `flow-template.ts`) also wired to `SeedGraphModule` + `allowlistSeed`/`collectorSeed`, and `seed-check-runtime.integration-spec.ts` updated `LEGACY: 5 → 9` (`SV-LT-006..009`).
- Day-after live verification (`D0+1`) is coordinator work on `07/12` (M-11).
