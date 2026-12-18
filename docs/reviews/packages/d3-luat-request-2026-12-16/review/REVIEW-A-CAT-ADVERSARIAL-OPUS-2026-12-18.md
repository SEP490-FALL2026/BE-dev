# Phản biện đối kháng làn A-cat — subagent Opus (chỉ đọc qua git, `627b1b88e`, base `c4546856a`) — nguyên văn

## Critical

None. I found no authorization bypass, no money mis-booking path, no lock-order inversion and no broken migration.

## Required

1. **The resubmit 201 OpenAPI description was not updated for R13.** SPEC §12.16.7 / §12.17.7 asks for the 403 and the 201 descriptions of both submit and resubmit to change. Only the shared 403 text and the submit 201 text changed. The resubmit 201 text still reads "a subscription or lot not bought for a request is submitted again by the IT Admin who answers for it now".
   - Failing scenario: an FE reader of `purchaseInvoiceResubmit` cannot tell that the original submitter of a returned seat-purchase invoice (`RETURNED_INVOICE_SUBMITTER`) may resubmit it. The code allows exactly that (VD-63 (c)(d)).
   - Location: `src/modules/requests/purchase-invoice/purchase-invoices.controller.ts:222-227` at 627b1b88e. The `openapi.json` description is stale as well.
   - Impact: wire docs disagree with behavior. This is in the allowlist and mandated, so it should be fixed before merge.

2. **A tier check now runs before the old type-change errors when a K2 plan changes kind.** SPEC §11.1.5 says "Các lỗi cũ của việc đổi kiểu giữ nguyên". In `PlanService.applyUpdate`, the tier check (`lines.some(... !samePlanTier(line.tier, next.tier))`) runs before `plans.update`, which is where the DB trigger `plans_keep_children_valid` raises `plan_change_blocked` (mapped to `PLAN.IN_USE_BLOCKS_CHANGE`).
   - Failing scenario: K2 plan P has TERM subscriptions, so the trigger blocks P→K4 (migration `20261203000200`, around line 463). P also has an open line in a period next to plan Q with tier "Team". `PATCH /plans/P {provisioningType:'K4', tier:null}` used to return 409 `PLAN.IN_USE_BLOCKS_CHANGE`. It now returns 409 `PLAN.TIER_IN_USE`, because `next.tier` is null and Q's tier is not.
   - Same for P→K1 whenever the `findProfile` check does not fire first. The error code also depends on whether the period has other lines: a single-line period still gets the old code.
   - Location: `src/modules/catalog/plan/plan.service.ts:268-271`, with the check placed after `assertUpdateAllowed` (`:267`) and before `plans.update` (`:276`).
   - Impact: the wire error contract changes on the type-change path; it is low risk. Fix options: run the tier-in-use check only when the kind stays K2, or skip it when the kind changes and let the trigger decide. Either is a sensitive-area choice (error contract), so ask the Owner.

## Nit

1. **The test name is now wrong.** It still says "excludes the 4 retired unused parameters (X-14)" but now lists 5 keys, including `REQUEST_OPEN_NEW_LIMIT`. Location: `src/modules/operating-parameters/parameter-definitions.policy.spec.ts:63-70`.
2. **Departed submitters still get confirm/return notices.** `recipientsOf` adds `submittedByEmployeeId` for seat-purchase invoices even when that person is no longer a usable IT Admin (left the company or account locked). The overdue reminder filters with `recorderUsable`; confirm/return notifications do not. The SPEC does not require the filter, so this is only noise for a departed submitter; the responsible IT Admin still gets the notice. Location: `src/modules/requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts:151-157`.
3. **The seed does not compare `tier`.** `planDifferences` leaves `tier` out, so re-seeding over a migrated DB reports Figma "present" even though M2 backfilled tier = name ("Professional (Full seat)" against the fixture's "Professional"). This does not matter under D16-S (the DB is wiped on deploy). Location: `src/cli/seed/steps/catalog.steps.ts:137`.
4. **`PlanTierInvalidError` maps to `VALIDATION_ERROR` with no `details`.** The Zod `VALIDATION_ERROR` responses carry issue details, so the shape differs between the two sources of the same code. It is cosmetic for FE. Location: `src/modules/catalog/plan/plan.http-errors.ts:51-52`.
5. **Process, not code: no MUT results yet.** In `PROGRESS-D3-A-CAT.md`, MUT-4a, 5, 30–35 are all still "Đang xác minh" (CI runs 50093832598…50093887504). No MUT result is recorded at 627b1b88e, so no mutation gate can be called passed yet.

## Checked and found no problem

- **R13:**
  - `requireSubmissionCapacity` runs after `LINK_NOT_FOUND` and before `NO_VENDOR`/`validateSeatPurchaseLink`. It does its lookups without throwing and checks both the recorder and that the purchase's line belongs to the submitted subscription, so VD-60 (c) holds.
  - The branch without `seatPurchaseId` keeps responsible-only.
  - The grant is built only from a locked old row, checked in `keep` (`returnedInvoiceId` and `seatPurchaseId`), and is not settable from the DTO (`strictObject`).
  - `requireToResubmit` requires `state = RETURNED` for `RETURNED_INVOICE_SUBMITTER`, and returns `undefined` for other kinds.
  - `seatPurchaseId` and `subscriptionLineIds` are mutually exclusive in the DTO.
  - `submitterCapacity` is not exposed in `toPreview`.
  - `uniqueRefusalOf` matches the exact constraint name first, falls back to `meta.target` only when no name is found, and ends at `NUMBER_TAKEN`.
  - The overdue reminder follows the spec: responsible ∪ recorder, keeping only usable ones, then the Super Admin.
- **R7:** `refuseK2ByRequest` always refuses with 422 and runs after scope, state and vendor. The `poolOf` branch is gone. `poolSubscriptionOfPlan` is still used by the confirmation path (`confirmation.service.ts:120` is unchanged). The provisioning `POOL_TOP_UP` kind is unrelated. Invoice tasks and missing periods cover K1 only, so they are not affected.
- **R3 locks:**
  - Edit-tier locks plans in id order (P `FOR UPDATE`, others `FOR SHARE`), re-reads membership, and retries outside the transaction up to 3 times, then returns `TIER_IN_USE`. After its plan locks it takes no period or line lock.
  - Add-line keeps workspace → period, then takes one sorted `FOR SHARE` statement over all open-line plans plus the new plan.
  - Create-period changed from `FOR UPDATE` to `FOR SHARE`. Duplicates are still serialized by the workspace lock, per the `assertNoLiveDuplicate` comment.
  - Retirement takes the application then plans `FOR UPDATE` in order, and takes no period or line locks, so there is no cycle.
  - `recordNext` (`createRenewedLines`) copies lines with no check. The other line inserts (`syncDraftUpdate`, activation) only create a first line.
- **Migrations:** M1 drops the CHECK and the column; no trigger or function references the column. M2 matches §11.1.1 exactly.
- **R6:** two batched queries per page, and `null` when the source cannot be read.
- **R1/R4:** no leftovers in `src` or `openapi.json`.

## What I read and did not read

- **Read** (via git show/diff/grep at 627b1b88e against c4546856a):
  - SPEC §3 R1/R3–R7, §11.1, §11.8, §11.9, §12.1, §12.15–§12.20, and `PROGRESS-D3-A-CAT.md`.
  - The full diff of: purchase-invoice subscription-link, submission, the new submission policy, plan service, types, confirmation and lot policy; seat-purchase policy and overdue service; plan service, repo, cross-check repo, tier policy, DTO, errors, http-errors, controller and types; add-line and create-period services; subscription and line http errors; both migrations and the Prisma model; seed; R6 services and repos; R1 services (group, intake, preview, precheck, ticket submission, request-limits service).
  - The plan-change trigger (`20261203000200`), application retirement, transaction runner, `subscription-period-lines.service`, missing-periods `runningGrants`, and invoice-task K2 handling.
  - The test diffs for: request-limits, ticket submit/withdraw, single-characterization, purchase-invoice, line-price, pool-variance, and the plan-service spec. Test names only for `subscription-tier`.
- **Not read:**
  - `openapi.json` in full (grep only).
  - Most catalog, licensing and personnel fixture-only test diffs (GAP-3/8/10 territory).
  - The R13 integration spec body (VD-58..67) and `plan-switch-lists.integration-spec.ts` body.
  - The DTO and mapper diffs of my-requests, need-decision and spend-approval beyond the service wiring.
  - `request-ticket.policy` and its spec, beyond the GAP-1 removals.
- **Not run:** no tests, no mutations, no CI or MUT run status checked.
