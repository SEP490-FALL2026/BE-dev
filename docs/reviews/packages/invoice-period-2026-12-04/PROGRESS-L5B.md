# PROGRESS-L5B (`feat/invoice-period-seed`)

- **Spec/Plan version:** SPEC 1.3 / PLAN 1.3
- **Tasks:**
  - T5B.1: Done (`CatalogLocalSeedFacadeModule`, `LocalDemoSubscriptionApi`, `SubscriptionBackdateRepo`, `DemoAccountsApi.backdateSubscription`, `DemoSubscriptionNotBackdatableError`, `DEMO_DATASET.SUBSCRIPTION_BACKDATED` audit catalog entry, `module-graph.gate-spec.ts` HĐ-9, `docs/generated/module-graph.md`).
  - T5B.2: Done (`fixture/shared-demo-v5/invoice-period.ts`, `steps/demo-invoice-period.steps.ts` + unit spec, `demo-run.types.ts` + `seed-run.ts` HĐ-3 optional `invoiceTasks` port, `seed-steps.ts` registration after `demo.purchase-invoices`).
  - T5B.3: **WAITING** for L1a + L1b + L2 merge into `dev` (wiring `LocalDemoInvoiceTaskApi` in `seed.command.ts`, updating `fixture/shared-demo-v5/README.md`, updating `seed-rerun.integration-spec.ts`, running `seed:reset` + API sweep verification for AC-7.1).

## Pre-computed T5B.3 Expected Counts (for README & `seed-rerun.integration-spec.ts`)

- **Purchase invoices delta:** `+2 SUBMITTED` (`W9-INV-CANVA-<P3>`, `W9-INV-JIRA-<P3>`) + `+2 RETURNED` (`W9-INV-ADOBE-<P3>`, `W9-INV-CANVA-<P2>`)
  - Old `EXPECTED_COUNTS.purchaseInvoices`: `{ CONFIRMED: 5, SUBMITTED: 6, RETURNED: 2 }` (total 13)
  - New `EXPECTED_COUNTS.purchaseInvoices` (after T5B.3): `{ CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4 }` (total 17)
- **AC-7.1 Invoice Tasks (after `seed:reset` + first API sweep):**
  - `DONE INVOICED`: `{ Canva P3, Jira P3 }`
  - `OPEN` reopened (audit `INVOICE_TASK.REOPENED`): `{ Adobe P3, Canva P2 }`
  - `OPEN` overdue, never invoiced: `{ Adobe P2, Jira P2, lot m365-office-stock }`
  - `OPEN` within due date: `{ R51 D0 period, R54 D0 period }` (verify R51/R54 seat retention on D0 in T5B.3!)

## Deviations / Notes (D-n)

- **D-1 (directory cap in `src/modules/catalog/public/`):** `src/modules/catalog/public/` was already at the 25-file `module-layout.gate-spec.ts` limit. Placed `local-demo-subscription.api.ts` and its spec under `src/modules/catalog/public/local-demo/` (passes `public-door-only`, `tooDeep`, and `crowdedDirectories`).
- **D-2 (`audit-action-catalog.gate-spec.ts` callee line number):** Updated `demo-accounts.api.ts` `record` line from `333` to `341` after adding imports/property injection above `write()`.
