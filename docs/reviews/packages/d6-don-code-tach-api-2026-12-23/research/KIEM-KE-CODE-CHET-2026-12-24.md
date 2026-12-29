# Kiểm kê code chết — 24/12/2026

> Cho lát E ([SPEC-D6-E](../SPEC-D6-E.md)). Quét ở `origin/dev` `65630bdf1`: tìm từng tên trong `src`, `test`, `scripts` bằng `git grep -w`. **Owner duyệt danh sách này trước khi giao code.** Coder quét lại trên `dev` mới, vì gói khẩn cấp và AI Gói 4 có thể dùng lại một vài tên.

| Nhóm | Số | Đề xuất |
| --- | --- | --- |
| 1. Không nơi nào dùng, kể cả test | 48 | Xóa |
| 2. Chỉ test dùng | 59 | Xóa cùng ca test của riêng nó |
| 3. Công cụ của test, gate, script | 11 | Giữ |
| 4. Mã thông báo không nơi nào phát | 3 | Xóa cả ba (`D24-40`) |
| 5. Lớp lỗi không nơi nào ném | 7 | Xóa 3, **giữ 4** (sửa 25/12) |
| 6. Giá trị đã nghỉ trong DB | 4 nhóm | Đếm trên VPS trước |

## 1. Không nơi nào dùng — xóa

| Tệp | Tên |
| --- | --- |
| `src/cli/seed/seed-calendar.ts` | `calendarFor` |
| `src/infrastructure/http/dto/success-envelope.dto.ts` | `SuccessEnvelope` |
| `budgets/cycle/cycle.dto.ts` | `CycleDetailWire` |
| `identity-access/confirmation/confirmation-code.policy.ts` | `CONFIRMATION_CODE_HOURLY_PER_SUBJECT_LIMIT`, `StoredConfirmation` (xóa cả interface) |
| `licensing/department-tools/department-software.dto.ts` | `NewApplicationAcceptanceBodyInput` |
| `requests/request-ticket/request-ticket.dto.ts` | `ticketItemRefusalSchema` |
| `budgets/attachment/budget-attachment.repo.ts` | `countAttachedByProposal` |
| `budgets/budget/budget-facts.service.ts` | `positiveMoney` |
| `budgets/budget/commitment.repo.ts` | `releaseExpensedTransfer` |
| `budgets/budget/version.repo.ts` | `totalsOf` |
| `budgets/commitment/month/commitment-month.repo.ts` | `listPriorYearHeldByYear` |
| `budgets/invoice/invoice-year-application.repo.ts` | `sumTransferNegativeOfCommitment` |
| `budgets/review/budget-review.repo.ts` | `costCenterIdsOf` |
| `budgets/shared-pool-line/license-lot-charge.repo.ts` | `findOfKey` |
| `catalog/public/catalog.api.ts` | `getPlanResponsibleItAdminId` (README nhắc). ~~`listEvidence`~~ **giữ, lát H4 dùng** |
| `catalog/public/seat-ledger.api.ts` | `findSeatPurchases` |
| `catalog/subscription-line/ledger/seat-ledger.repo.ts` | `findItemGrant`, `ofRequests` |
| `catalog/subscription-line/subscription-line.repo.ts` | `findServing` |
| `devices/registry/registry.repo.ts` | `deviceIdByAssetCode` |
| `identity-access/access-block/access-block.service.ts` | `isBlockedOn` |
| `licensing/assignment/assignment.service.ts` | `findRecord` |
| `licensing/provisioning/provisioning-task.repo.ts` | `hasLiveRevocation` |
| `licensing/public/licensing.api.ts` | `countSeatsOfSubscriptions` |
| `licensing/shared-pool/shared-pool-capacity.repo.ts` | `freeKeysOf` |
| `licensing/subscription-renewal/lines/subscription-line-target.repo.ts` | `ofRenewal` |
| `licensing/subscription-renewal/subscription-renewal-auto.repo.ts` | `ofRenewals` |
| `licensing/subscription-renewal/subscription-renewal-seat.repo.ts` | `countHeldOn` |
| `licensing/subscription-renewal/subscription-renewal.repo.ts` | `insertReleased` |
| `operating-parameters/non-working-dates.service.ts` | `isNonWorking` |
| `optimization/escalation/escalation-facts.service.ts` | `isInCharge` |
| `organization/public/organization-history.api.ts` | `getHeadPeriodsOf` |
| `personnel/offboarding/offboarding.repo.ts` | `findLiveOf` |
| `requests/grant/seat-release.repo.ts` | `requestCostCenters` |
| `requests/need-decision-queue/need-decision-queue.repo.ts` | `firstGivenOpenOf`, `openAmong` |
| `requests/request-intake/request-sender.service.ts` | `startOneStep` |
| `requests/reserve-confirmation/reserve-confirmation.repo.ts` | `ofSteps` |
| `requests/return-request/return-request.repo.ts` | `findAwaitingByTask` |
| `requests/spend/spend-routing.service.ts` | `backToSubmission` |
| `requests/spend/spend-step.repo.ts` | `hasOpenStep`, `firstGivenOpenSpendOf`, `openSpendAmong` |
| `usage/identity/identity.repo.ts` | `resolveByMapping` |
| `usage/identity/no-assignment-finding.repo.ts` | `employeesWithOpen`, `countOpen` |

## 2. Chỉ test dùng — xóa cùng ca test

Trước khi xóa, đọc ca test: nếu nó đang kiểm một luật nghiệp vụ mà luồng thật cũng phải theo, chuyển ca đó sang kiểm hàm đang chạy. Không được mất luật.

| Tệp | Tên |
| --- | --- |
| `src/cli/seed/demo-dates.ts` | `endOfMonth`, `dayBeforeNewYear` |
| `src/core/application/pagination.ts` | `normalizePageSize` |
| `src/core/term-limit.ts` | `checkTerm`, `renewalEndOf`, `k1RemainingBillingStart` |
| `budgets/commitment/month/commitment-month.policy.ts` | `applyToMonth` |
| `budgets/proposal/form/proposal-form-lines.json.ts` | `proposalFormLinesJson` |
| `budgets/running-uncommitted/running-uncommitted.policy.ts` | `runningUncommittedByCostCenter` |
| `budgets/shared-pool-line/shared-pool-line.policy.ts` | `daysPaidOf`, `isPoolOverReserve` |
| `catalog/functional-group/functional-group-standard.policy.ts` | `systemKeyOfStandardName` |
| `catalog/subscription/pool/subscription-pool.policy.ts` | `liveIdsByPlan`, `liveSiblingsOf` |
| `identity-access/confirmation/confirmation-code.policy.ts` | `verifyConfirmationCode` |
| `licensing/expiry/expiry.policy.ts` | `reminderDayOf`, `revocationOpensOn` |
| `licensing/licensing-alerts.policy.ts` | `usableOrNull` |
| `personnel/it-handover/it-handover.policy.ts` | `plansLeftWithoutAdmin` |
| `personnel/personnel-self-action.policy.ts` | `personnelWriterRefusal` |
| `requests/cancellation/cancellation.policy.ts` | `isOpenForLeaver` |
| `requests/grant-queue/grant-queue.repo.ts` | `GRANT_QUEUE_STATE_MAP` |
| `requests/grant/seat-release.policy.ts` | `revocationEndsOn`, `lateGrantShare` |
| `requests/group-request/group-line-decision.policy.ts` | `refusalsWithoutReason` |
| `requests/group-request/group-withdrawal.policy.ts` | `hasGrantTask` |
| `requests/repricing/quote-pricing.policy.ts` | `priceFromQuote`, `pricingRecordOfQuote` |
| `requests/request-draft/request-draft.policy.ts` | `kindOfType` |
| `ai-assist/invocation/invocation.repo.ts` | `stuckOf`, `markRunning` |
| `budgets/commitment/month/commitment-month.repo.ts` | `lockByCommitmentAndMonths`, `clearSettled`, `countHeldByYear` |
| `budgets/invoice/invoice-allocation.repo.ts` | `idsWithLines`, `totalOfInvoice` |
| `budgets/invoice/invoice-year-application.repo.ts` | `appliedOf` |
| `budgets/seat-month/seat-month-pool.service.ts` | `yearLineMinor` |
| `budgets/seat-month/seat-month.repo.ts` | `countOfMonth` |
| `budgets/shared-pool-line/shared-pool-line.repo.ts` | `invoiceVariancesByMonth` |
| `catalog/public/workspace.api.ts` | ~~`workspaceOfSubscription`~~ **giữ, lát I dùng**; `adminsOf` (README nhắc), `defaultWorkspaceOfVendor` (README nhắc) |
| `finance/public/finance.api.ts` | `snapshotMoney` (README nhắc) |
| `licensing/public/licensing-department-tools.api.ts` | `addDepartmentSoftwareFromCatalogLink` (README nhắc) |
| `licensing/public/licensing-open-grants.api.ts` | `listK1AnnualRootsOfRequests` |
| `licensing/public/licensing.api.ts` | `recordProvisioningFailure` (README nhắc) |
| `licensing/subscription-renewal/savings/renewal-savings.repo.ts` | `findByNextSubscriptionId` |
| `licensing/subscription-renewal/subscription-renewal.repo.ts` | `closeStale` |
| `organization/public/organization-history.api.ts` | `announceDueChanges` |
| `organization/public/organization-read.api.ts` | `assertStartedInDepartment`, `getDepartmentIdsInChargeOf` (README nhắc), `getCostCentersByCodes` (README nhắc), `lockDepartmentForEntry` (README nhắc) |
| `organization/public/organization.api.ts` | `emitChange` (README nhắc), `createUnitCostCenter` (README nhắc), `getDepartmentUse` (README nhắc), `getCostCenterUse` (README nhắc) |
| `requests/purchase-invoice/purchase-invoice-plan.service.ts` | `poolSubscriptionOfRequest` |

Cần đọc kỹ ba chỗ, vì tên cho thấy có thể **thiếu nối dây** chứ không phải thừa: `verifyConfirmationCode` (việc kiểm mã nay ở kho Redis), `closeStale` (gia hạn quá cũ), `announceDueChanges` (thông báo đổi tổ chức). Điều phối đã đọc 24/12: không tên nào thiếu nối dây, xóa cả ba.

## 3. Giữ

| Tệp | Tên | Vì sao |
| --- | --- | --- |
| `src/cli/seed/steps/bm10-template.fake.ts` | `fakeBm10Template` | dữ liệu giả cho test |
| `src/cli/seed/steps/file-builders.ts` | `versionWorkbook` | dựng tệp cho test |
| `src/cli/seed/steps/pdf-builders.ts` | `extractPdfText` | đọc PDF trong test |
| `src/core/csv.ts` | `parseCsv` | đọc CSV trong test |
| `src/infrastructure/config/database-host.ts` | `classifyDatabaseUrl` | script kiểm DB dùng |
| `src/infrastructure/confirmation-code/confirmation-code-store.contract.ts` | `describeConfirmationCodeStoreContract` | bộ test hợp đồng của kho mã |
| `src/infrastructure/http/user-messages.ts` | `extractMessageVariables` | gate chữ thông báo dùng |
| `audit/action-catalog/audit-action-catalog.policy.ts` | `DYNAMIC_ACTION_FAMILIES` | gate danh mục audit dùng |
| `notifications/inbox/notification-text/inbox-notification-text.policy.ts` | `templateVariables` | gate chữ thông báo dùng |
| `notifications/inbox/notification-text/inbox-notification-text.policy.ts` | `templateSyntaxIssues` | gate chữ thông báo dùng |
| `finance/exchange-rate/exchange-rate-sync.service.ts` | `withDeps` | điểm thay phụ thuộc trong test tỷ giá |

## 4. Mã thông báo không nơi nào phát

| Mã | Vì sao chết |
| --- | --- |
| `REQUEST_TERM_MONTHS_CLEARED` | Bước IT kết luận kiểu cấp trên Request đã gỡ (`QĐ-140d`); nợ #89 |
| `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM` | Owner giữ từ 12/12 (`D12-26`) để kiểm xem luật có đòi phát không. Tới nay chưa ai kiểm. Luật đòi phát ⟹ thiếu nối dây, phải làm; không đòi ⟹ xóa. **Đã chốt xóa (`D24-40`)** |

Xóa mã khi hộp thư trên VPS còn thông báo dùng mã đó ⟹ màn thông báo lỗi. Còn ⟹ giữ mã, ghi _lịch sử_.

## 5. Lớp lỗi không nơi nào ném

**Xóa ba lớp:** `BudgetReasonRequiredError`, `LicenseLotKeysExceedLicensesError`, `ProvisioningAnotherItAdminNeededError`, cùng nhánh ánh xạ và ví dụ của riêng chúng. Mã `LICENSE_LOT.KEYS_EXCEED_LICENSES` **giữ**: `licensing/license-key/license-key.http-errors.ts` đang trả. Lớp thứ ba: luật chặn đã bỏ, IT Admin tự xử lý quyền của mình được, hệ thống ghi `selfExecuted` và báo Super Admin (README `licensing`); gỡ cả mã `PROVISIONING.ANOTHER_IT_ADMIN_NEEDED` khỏi mô tả API và chú thích.

**Giữ bốn lớp (sửa 25/12, theo egm/23):** `BudgetVersionNumberTakenError`, `SubscriptionPrimaryConflictError`, `SubscriptionWorkspaceNotFoundError`, `GhostSeatSeatNotRevocableError`. Không nơi nào `throw`, nhưng tầng ánh xạ HTTP dựng chúng để trả 409, 422 cho vi phạm khóa duy nhất và lỗi của module khác. Xóa thì các lỗi đó thành 500.

## 6. Giá trị đã nghỉ trong DB

> **Sửa 25/12 (egm/23):** `PROPOSED`, `DECIDED` của `RenewalState` **không nghỉ**. Mỗi lần ghi gia hạn đều chèn `PROPOSED`, đổi sang `DECIDED` rồi `OUTCOME_RECORDED` trong một giao dịch, nên đếm trên VPS luôn ra 0. Chỉ `STALE` là nghỉ.

| Mục | Hiện trạng mã | Điều kiện xóa |
| --- | --- | --- |
| `ProvisioningType.K3` | 66 tệp `src` nhắc tên, chủ yếu là kiểu liệt kê | 0 gói `K3` |
| `SubscriptionKind.PERPETUAL` | 14 tệp | 0 thuê bao; lô khóa đã thay (`license_lots`) |
| `BillingCycle.QUARTERLY` (`OTHER` giữ) | hơn 20 tệp | 0 thuê bao, 0 dòng (`D24-7`) |
| `RenewalState.STALE` | Không luồng nào ghi | 0 hồ sơ; làm **sau** lát C |

Cột công bố và nhắc cũ của kỳ ngân sách đã bị xóa ở pha B của gói `don-code-2026-12-12`; chú thích trong `budgets.prisma` còn nhắc chúng ⟹ sửa chú thích.

Lệnh đếm, chỉ đọc. Chạy khi Owner cho phép vào VPS:

```sql
SET default_transaction_read_only = on;
SELECT provisioning_type, count(*) FROM plans GROUP BY 1;
SELECT kind, billing_cycle, count(*) FROM subscriptions GROUP BY 1, 2;
SELECT state, count(*) FROM subscription_renewals GROUP BY 1;
SELECT billing_cycle, count(*) FROM subscriptions WHERE closed_at IS NULL GROUP BY 1;
SELECT code, count(*) FROM in_app_notifications
 WHERE code IN ('REQUEST_TERM_MONTHS_CLEARED','SUBSCRIPTION_RENEWAL_LATE','VENDOR_ADMINS_BELOW_MINIMUM') GROUP BY 1;
```
