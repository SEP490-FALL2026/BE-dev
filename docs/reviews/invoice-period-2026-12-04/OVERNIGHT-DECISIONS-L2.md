# OVERNIGHT-DECISIONS-L2

1. **Ruling (T2.2 repo split):** Kept paid-term selection (`lines`, `invoicedLater`) in `src/modules/catalog/subscription/subscription.repo.ts` (`listPaidTerms`) and derived `endsOn` in `src/modules/catalog/subscription/period/subscription-period.service.ts` via shared `endsOnOfSubscriptionLines` (`src/core/subscription-line-ends.ts`, see D-1 in `OVERNIGHT-DECISIONS-MERGE.md`), rather than creating a separate `subscription-paid-term.repo.ts`.
   - **Why:** Avoids adding a constructor parameter to `SubscriptionPeriodService` (which would break `test/support/subscription-period-service-harness.ts`, outside L2's owned files) and avoids modifying `catalog.module.ts`.
   - **Reversal:** Extract into a dedicated `@Injectable()` repo in `CatalogModule` if `subscription.repo.ts` grows.
2. **Ruling (T2.1 `periodStates` on renewed subscriptions):** Used existing `SubscriptionPeriodApi.getPurchaseFacts` + `linesOfSubscriptions` inside `periodStates` so subscriptions that already have a successor (`renewedBy !== null`) are still evaluated accurately (SPEC S1.3) without adding a new API method.
   - **Why:** `listPaymentSchedules` filters `renewedBy: null`, whereas `getPurchaseFacts` reads by ID regardless of `renewedBy`.
   - **Reversal:** Add a dedicated schedule-by-id method on `SubscriptionPeriodApi` if extra columns are ever required.
3. **Ruling (`module-layout` 25-file directory cap):** Placed `purchase-invoice-period-coverage.repo.ts` and `purchase-invoice-period-coverage.service.ts` (+spec) under `src/modules/requests/purchase-invoice/period-coverage/`, `purchase-invoice-missing-periods-states.service.spec.ts` under `src/modules/requests/purchase-invoice/missing-periods/`, and `LicenseLotApi.listLotsPurchasedSince` unit test in `src/modules/catalog/license-lot/license-lot.repo.spec.ts`.
   - **Why:** `catalog/public`, `catalog/subscription`, and `requests/purchase-invoice` were already at the 25-file `module-layout.gate-spec.ts` cap on `origin/dev`; adding files directly in those folders fails `pnpm test:gates`.
   - **Reversal:** Relocate if existing files are extracted out of those directories later.
