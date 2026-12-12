# PROGRESS-L2 (`feat/invoice-period-rules`)

- **Spec/Plan version:** SPEC 1.3 / PLAN 1.3
- **Tasks:**
  - T2.1: Done (pushed early `HD1-READY sha=dd80e6b12`)
  - T2.2: Done (`endsOn` via `subscription-paid-term.repo.ts`, `subscriptionPaymentPeriods`)
  - T2.3: Done (`invoicedLater` due dates + R-6 non-working lookahead)
  - T2.4: Done (`NOT_OWED` rules + K1 N-3/R54)
  - T2.5: Done (exclude K1 annual `referenceCommitmentMonths === 12`)
  - T2.6: Done (`LicenseLotApi.listLotsPurchasedSince` + `LicenseLotRepo.listPurchasedSince`)

## Deviations / Test Updates (D-n)

- **D-1 (test expectation updated per SPEC R-6):** `purchase-invoice-missing-periods-query.service.spec.ts` test `"reads the days nobody works from the earliest payment to today, once"` updated to `"reads the days nobody works from the earliest payment through the lookahead window, once (R-6)"` expecting `getNonWorkingDates('2026-11-10', '2027-04-02')` instead of `('2026-11-10', '2026-11-18')`.
