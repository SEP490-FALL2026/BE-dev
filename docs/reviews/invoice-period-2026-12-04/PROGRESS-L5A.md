# PROGRESS-L5A (`feat/invoice-period-submit`)

- **Spec/Plan version:** SPEC 1.3 / PLAN 1.3
- **Tasks:**
  - T5A.1: Done (P-12 duplicate whole-period refusal with `LINE_ALREADY_INVOICED`, `lineIds: []` + 422 controller docs)
  - T5A.2: Done (P-14 `subscriptionMonthOutsideTerm` + `LinkFacts.outsideTerm` + `OUTSIDE_TERM` flag on subscription period invoices, excluding `SEAT_PURCHASE`, DTO description)

## Deviations / Test Updates (D-n)

- **D-1 (test expectation updated per SPEC S3.1 / P-12):** `purchase-invoice-plan.service.spec.ts` test `"F-9: skips lockPeriod on read-only preview (no tx) and allows whole-period preview when wholePeriodInvoiced has no split lines"` updated to `"P-12: skips lockPeriod on read-only preview (no tx) and rejects whole-period preview when wholePeriodInvoiced is true (lineIds: [])"` asserting `PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED')` with `lineIds: []`.
- **D-2 (per SPEC S3.2):** `subscriptionMonthOutsideTerm` does not consider closed-line `endsOn` (deferred post-demo to keep L5A independent of L2).
