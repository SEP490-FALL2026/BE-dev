# OVERNIGHT DECISIONS — Lane L1b (`feat/invoice-period-task-read`)

1. **Ruling: Placed read controller, DTO, mapper, errors, http-errors, and query service in leaf L3 capability `src/modules/requests/invoice-task-read/` instead of `src/modules/requests/invoice-task/`.**
   - *Why:* `test/gates/capability-graph.gate-spec.ts` forbids any capability from importing an L3 capability (one containing a `*.controller.ts`). Because `purchase-invoice/` (L3) must import `InvoiceTaskReconcileService` from `invoice-task/` (HĐ-2), `invoice-task/` must have no controller (L0). Separating the HTTP read layer into `invoice-task-read/` follows the exact repo precedent (`invoice-discrepancy` L0 vs `invoice-discrepancy-queue` L3).
   - *Cost if wrong / how to revert:* Zero API/contract impact; only internal directory organization inside `src/modules/requests/`.

2. **Ruling: Used `@Optional() @Inject(InvoiceTaskReconcileService)` property injection in `PurchaseInvoiceSubmissionService` and `PurchaseInvoiceConfirmationService`.**
   - *Why:* Both constructors already have 8 parameters (the ESLint `max-params: 8` ceiling). Property injection keeps both constructors at 8 parameters without ESLint suppressions and preserves all existing positional unit-test constructors. At T1b.6 when `InvoiceTaskReconcileService` is registered in `RequestsModule`, NestJS injects it automatically (and `@Optional()` can be removed if desired).
   - *Cost if wrong / how to revert:* Unit specs explicitly verify `afterInvoiceChanged` is called once and propagates errors.

3. **Ruling: Defined structural interface `ReconcileInvoiceRow` in `invoice-task-reconcile.service.ts` instead of importing `PurchaseInvoiceRow` from `purchase-invoice/`.**
   - *Why:* Importing from L3 `purchase-invoice/` into L0 `invoice-task/` would violate `capability-graph.gate-spec.ts` (and create a cycle between `invoice-task` and `purchase-invoice`). `PurchaseInvoiceRow` structurally satisfies `ReconcileInvoiceRow`.
   - *Cost if wrong / how to revert:* None; TypeScript enforces structural compatibility at every call site.
