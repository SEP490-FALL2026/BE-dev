# PROGRESS — Lane L1a (`feat/invoice-period-task`)

- **Spec / Plan version:** SPEC 1.3 / PLAN 1.3 (`docs/reviews/packages/invoice-period-2026-12-04/{SPEC,PLAN}.md`)
- **Branch:** `feat/invoice-period-task` (base `origin/dev` `a179d5670`)
- **Status:** `PART DONE` (T1a.1–T1a.6 complete; waiting for L2 merge into `dev` to execute T1a.7)

## Tasks

- [x] **T1a.1** Model `InvoiceTask`, migration `20261227000200_invoice_tasks`, `InvoiceTaskRepo`, `invoice-task.types.ts`, port `invoice-period-source.types.ts`, audit catalog `INVOICE_TASK.CLOSED`/`REOPENED`
- [x] **T1a.2** `invoice-task.policy.ts` (`nextState`, `isOverdue`, `invoiceTaskDueDate`)
- [x] **T1a.3** `InvoiceTaskRecipientService` (`recipientsOf`, `subjectsOf`, T-4 / R-17 in-charge wins over substitute)
- [x] **T1a.4** Notification codes (`INVOICE_TASK_OPENED`, `INVOICE_TASK_OVERDUE`, `INVOICE_TASK_UNASSIGNED`), texts (vi/en), `INVOICE_TASK.OPENED` audit entry, `PRISMA_MODEL_OWNER.InvoiceTask = 'requests'`
- [x] **T1a.5** `InvoiceTaskSweepService` (all 12 SPEC S1.7 cases (i)–(xii), R-18 re-check inside tx, per-task error isolation)
- [x] **T1a.6** `InvoiceTaskJob`, `RequestsModule` wiring + exports (`InvoiceTaskRepo`, `InvoiceTaskRecipientService`) + temporary `INVOICE_PERIOD_SOURCE` stub, `requests/README.md` capability row
- [ ] **T1a.7** Wire `InvoicePeriodSource` adapter to L2 (`PurchaseInvoiceMissingPeriodsQueryService` + `LicenseLotApi.listLotsPurchasedSince`) — waiting for L2 merge into `dev`

## D-n Notes

- **D-1 (no business change):** `notification-target.policy.ts` entries for `INVOICE_TASK_*` (`invoiceTaskGet`) are deferred to L1b T1b.2 because `notification-target.policy.spec.ts` asserts every `TARGET_BY_CODE` route exists in `openapi.json`, and `invoiceTaskGet` is introduced by L1b (which merges after L1a).
- **D-2 (gate compliance):** `invoice-period-source.port.ts` renamed to `invoice-period-source.types.ts` to satisfy `module-layout.gate-spec.ts` file suffix vocabulary (`types` is allowed; `port` is not).
