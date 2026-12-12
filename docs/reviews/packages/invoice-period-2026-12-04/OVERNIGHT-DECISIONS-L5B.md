# OVERNIGHT-DECISIONS-L5B (`feat/invoice-period-seed`)

## 1. `LocalDemoSubscriptionApi` placed in `src/modules/catalog/public/local-demo/`
- **Decision:** Put `local-demo-subscription.api.ts` (+spec) in `src/modules/catalog/public/local-demo/`.
- **Why:** `src/modules/catalog/public/` already held 25 files (exact cap of `module-layout.gate-spec.ts` `MAX_FILES_PER_DIRECTORY`). `.dependency-cruiser.cjs` `public-door-only` permits `^src/modules/[^/]+/public/` and `tooDeep` allows 2 levels below module root.
- **How to reverse:** Move back to `src/modules/catalog/public/` only if other files in `catalog/public/` are grouped into subfolders first.

## 2. Q-9 `partial` representation in `StepOutcome`
- **Decision:** When `selectSeedPeriods` finds fewer than 2 periods outside D0's month (e.g. D0 in Jan 1 – Apr 10 where seed subscriptions start 01/01), `demo.invoice-period-tasks` returns `{ status: wrote ? 'done' : 'present', detail: 'partial: ...' }` rather than adding a new `StepStatus` enum value.
- **Why:** `StepStatus` is shared across `seed-runner.ts` and `seed-report.ts` (outside L5B owned files), and SPEC S7.3 specifies "ghi kết quả `partial` kèm lý do, không lỗi". Returning `done`/`present` with `partial:` detail keeps exit code 0/2 (non-error) without altering shared runner contracts.
- **How to reverse:** Add `'partial'` to `StepStatus` and `exitCodeOf` if the coordinator later wants a dedicated status column in `seed-report.ts`.

## 3. Temporary no-op when `ctx.accounts.openInvoiceTask` is absent (pre-T5B.3)
- **Decision:** While L1b (`LocalDemoInvoiceTaskApi`) is not yet merged, `demo.invoice-period-tasks` returns `{ status: 'present', detail: 'invoiceTasks writer chưa nối (chờ T5B.3)' }` when `ctx.accounts.openInvoiceTask` is undefined.
- **Why:** Allows `seed-rerun.integration-spec.ts` (which is updated in T5B.3) to stay green in CI on `feat/invoice-period-seed` before L1a+L1b+L2 merge, while unit tests inject a fake `openInvoiceTask` and exercise the full step.
- **How to reverse:** In T5B.3, once `seed.command.ts` and `seed-rerun.integration-spec.ts` pass `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)`, change the missing-writer guard to return `{ status: 'conflict', ... }` matching `budget-lite-stock.steps.ts`.
