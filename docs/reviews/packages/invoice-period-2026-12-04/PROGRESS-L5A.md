# PROGRESS-L5A (`feat/invoice-period-submit`)

- **Spec/Plan version:** SPEC 1.3 / PLAN 1.3
- **Tasks:**
  - T5A.1: Done (P-12 duplicate whole-period refusal with `LINE_ALREADY_INVOICED`, `lineIds: []` + 422 controller docs)
  - T5A.2: Done (P-14 `subscriptionMonthOutsideTerm` + `LinkFacts.outsideTerm` + `OUTSIDE_TERM` flag on subscription period invoices, excluding `SEAT_PURCHASE`, DTO description)

## Deviations / Test Updates (D-n)

- **D-1 (test expectation updated per SPEC S3.1 / P-12):** `purchase-invoice-plan.service.spec.ts` test `"F-9: skips lockPeriod on read-only preview (no tx) and allows whole-period preview when wholePeriodInvoiced has no split lines"` updated to `"P-12: skips lockPeriod on read-only preview (no tx) and rejects whole-period preview when wholePeriodInvoiced is true (lineIds: [])"` asserting `PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED')` with `lineIds: []`.
- **D-2 (per SPEC S3.2):** `subscriptionMonthOutsideTerm` does not consider closed-line `endsOn` (deferred post-demo to keep L5A independent of L2).
- **D-3 (old integration test updated for P-12):** `test/integration/usage/vendor-account-review.integration-spec.ts` (`makes exactly one for an invoice Finance closes as a suspicion...`) used the same `servicePeriodMonth` twice on one subscription; updated to `${h.year}-10` and `${h.year}-11`.
- **D-4 (old integration test updated for P-12):** `test/integration/requests/purchase-invoice-signing.integration-spec.ts` (`submitInvoice`) reused `h.today().slice(0, 7)` across 3 tests on the same subscription; updated to use a distinct `servicePeriodMonth` per call.
- **D-5 (old integration test updated for P-12):** `test/integration/requests/purchase-invoice.integration-spec.ts` (`takes the invoice of a subscription...`) previewed the same month already submitted on `k2`; updated preview to `${h.year}-10`.
