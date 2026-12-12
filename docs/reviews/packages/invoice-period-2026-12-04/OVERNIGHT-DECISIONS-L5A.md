# OVERNIGHT-DECISIONS-L5A

1. **Ruling (T5A.2 `LinkFacts.outsideTerm` optional):** Added `outsideTerm?: boolean` as an optional field on `LinkFacts` in `purchase-invoice.types.ts`, defaulting via `facts.outsideTerm ?? false` in `PurchaseInvoicePlanService.read`.
   - **Why:** Keeps all existing `LinkFacts` fixtures outside L5A's owned files compiling without touching forbidden files.
   - **Reversal:** Make `outsideTerm: boolean` required once all `LinkFacts` builders explicitly pass it.
2. **Ruling (T5A.2 no split of `purchase-invoice-plan.service.ts`):** `PurchaseInvoicePlanService.read` only changed by 1 expression (`period.outsideTerm || (facts.outsideTerm ?? false)`), staying well within `max-lines`, so extracting `purchase-invoice-flags.service.ts` and editing `requests.module.ts` was unnecessary.
   - **Why:** Ponytail smallest-diff principle and zero merge-conflict surface in `requests.module.ts`.
   - **Reversal:** Extract `purchase-invoice-flags.service.ts` if `purchase-invoice-plan.service.ts` approaches the 500-code-line ceiling later.
