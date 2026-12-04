# OVERNIGHT-DECISIONS-MERGE (`feat/invoice-period-all`)

- **D-1 (L2, M-L2-3):** Placed shared pure helper `endsOnOfSubscriptionLines` in `src/core/subscription-line-ends.ts` (+ `src/core/subscription-line-ends.spec.ts`) instead of `catalog/public/subscription-line-price.policy.ts`.
  - **Why:** `test/gates/policy-ownership.gate-spec.ts` asserts that every consumer of `catalog/public/subscription-line-price.policy.ts` calls `servingMonthlyPriceMinor`. Putting `endsOnOfSubscriptionLines` in `src/core/` keeps one shared rule across `catalog` and `requests` without loosening any gate or exceeding the 25-file cap in `catalog/public/` or `requests/purchase-invoice/`.
