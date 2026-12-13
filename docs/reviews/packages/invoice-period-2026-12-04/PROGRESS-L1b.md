# PROGRESS — Lane L1b (`feat/invoice-period-task-read`)

- **Spec / Plan version:** SPEC 1.3 / PLAN 1.3 (`docs/reviews/packages/invoice-period-2026-12-04/{SPEC,PLAN}.md`)
- **Branch:** `feat/invoice-period-task-read` (branched from L1a HD8 sha `f5186e5f2`)
- **Status:** `WAITING L1b for L1a merged` (T1b.1–T1b.5 complete and pushed; T1b.6 awaits L1a merge into `dev`)

## Tasks

- [x] **T1b.1** `InvoiceTaskReconcileService.afterInvoiceChanged` wired into `PurchaseInvoiceSubmissionService.keep` and `PurchaseInvoiceConfirmationService.giveBack` (literal audit actions `INVOICE_TASK.CLOSED`/`REOPENED`)
- [x] **T1b.2** Read endpoints `GET /v1/invoice-tasks` (`invoiceTaskList`) & `GET /v1/invoice-tasks/:id` (`invoiceTaskGet`) in leaf capability `invoice-task-read/`, registered in `requests-http.module.ts`
- [x] **T1b.3** OpenAPI example manifests (`openapi-example-messages-invoice-task.ts`, `openapi-example-route-codes-invoice-task.ts`, `openapi-example-manifest-redesign.ts`) and success messages (`INVOICE_TASK.LISTED`/`FETCHED`)
- [x] **T1b.4** IT Admin dashboard cards `invoiceTasksOpen` and `invoiceTasksOverdue` (`invoiceTaskList`) + `RequestsDashboardApi.invoiceTaskCounts` (`missingInvoicePeriods` unchanged)
- [x] **T1b.5** `LocalDemoInvoiceTaskApi.open` (HĐ-3) in `RequestsLocalSeedFacadeModule` + `module-graph.gate-spec.ts` allowlist (HĐ-9)
- [ ] **T1b.6** After L1a merges into `dev`: rebase `--onto origin/dev f5186e5f2`, register `InvoiceTaskReconcileService` in `requests.module.ts`, add `INVOICE_TASK_*` routes to `notification-target.policy.ts`, add `invoice-task-read` to `requests/README.md` L3 row, export `openapi.json`, run full 7-step `be-quick-check` + GitHub CI

## D-n Notes

- **D-1 (capability graph R6):** Controller/DTO/Query placed in leaf L3 capability `src/modules/requests/invoice-task-read/` so `src/modules/requests/invoice-task/` stays L0 and can legally be imported by L3 `purchase-invoice/`.
- **D-2 (defer to T1b.6):** `notification-target.policy.ts` (`INVOICE_TASK_* -> invoiceTaskGet`), `requests/README.md` (`invoice-task-read` L3 entry), and `openapi.json` export will be finalized in T1b.6 after rebasing onto `dev` containing L1a.
