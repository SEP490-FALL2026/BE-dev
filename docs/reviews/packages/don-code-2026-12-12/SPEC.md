# SPEC 3.0 — Dọn code thừa (BUG-11): A1 code · A2 DB · pha B xóa cột

> Viết 12/12/2026, **3.0 ngày 13/12/2026** sau kiểm định EGM (13 reviewer, báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/don-code/consolidated_review_report.md`)
> và kiểm lại code `origin/dev` `24416dd7f` + DB VPS chỉ đọc 13/12. Quyết định Owner: [D12-26 → D12-42](../../coordinator/2026-12-12/DECISIONS.md) mục 4,
> sửa bởi [D13-7 → D13-17](../../coordinator/2026-12-13/DECISIONS.md) (bảng ánh xạ §9). Phụ lục DDL: [DDL-APPENDIX.md](DDL-APPENDIX.md). Lịch sử phiên bản: §10.

## 0. Thuật ngữ

- **Chết:** không luồng sản phẩm nào đọc/ghi (grep `src/` trừ `src/generated/`, **kể cả mã dựng bằng template** `` `X.${y}` ``) và VPS 0 dòng dữ liệu.
- **Owner** quyết; **điều phối** (Claude) viết SPEC; **Neon** (AI coder) code theo prompt. `D-n` = câu hỏi Neon ghi cho Owner (§8).
- **Mục bỏ / dừng phiên:** định nghĩa ở §8 — mọi chỗ trong SPEC/PROMPT dùng đúng hai từ này.

## 1. Mục tiêu và hình dạng (D13-7)

Xóa code và đối tượng DB chết để `src` và schema gọn, **không đổi hành vi nghiệp vụ đang chạy** (trừ thay đổi contract ở cột "Contract" của §3, §4, Owner
đã duyệt). Ba PR, mỗi PR một nhánh từ `origin/dev`:

| PR | Nhánh | Nội dung | Migration | Bắt đầu khi | Quay về |
| --- | --- | --- | --- | --- | --- |
| **A1** | `chore/don-code-a1` | Xóa code §3 + `@ignore` 30 cột §5 | **Không** | Ngay | Revert PR |
| **A2** | `chore/don-code-a2` | Xóa 14 bảng + giá trị enum §4 (kèm phần TypeScript của giá trị enum) | 8 migration | A1 đã merge `dev` | Không `down` (`DB-05`); bản trước vẫn chạy được vì không bản nào đọc bảng/giá trị đã xóa |
| **B** | `chore/don-code-drop-columns` | `DROP COLUMN` 30 cột §5 | 1 migration | A1 đã **deploy** VPS | Không quay về (mất cột là vĩnh viễn; dữ liệu đã kiểm 0) |

Đợt 1 (`feat/d1-so-lieu`) tách nhánh sau khi **A1** merge; A2 và Đợt 1 chạy song song — nhánh merge sau rebase lên `dev` mới.

## 2. Giữ — không xóa, không sửa

- SBF-07a hồ sơ ngoài quy trình (`src/modules/usage/vendor-account-review*/**`, bảng `out_of_process_cases`, lựa chọn `OUT_OF_PROCESS`, phần hóa đơn của
  hồ sơ trong `budgets/invoice`, ô dashboard IT) — D12-9.
- Nguồn Shadow IT `COLLECTOR_UNLISTED` (intake, nhãn thông báo, fixture `unlistedTools`) — D12-9.
- Hồ sơ thuế nhà cung cấp (`src/modules/finance/tax-profile/**`, `catalog/vendor/vendor-tax.service.ts`, khối `taxEstimate`) — D12-9.
- 2 loại thông báo chờ kiểm luật: `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE` (D12-26).
- Hành động audit còn dòng: `BUDGET_VERSION.APPROVED`, `BUDGET_VERSION.CHANGES_REQUESTED`; hành động đang ghi: `APP_USER.PASSWORD_CHANGED`,
  `APP_USER.PASSWORD_RESET` (D13-11).
- 6 câu thông báo `SPEND.SUPPLEMENT_*` (mã dựng bằng template ở `spend.http-errors.ts:69`).
- 22 export §3.2 nhóm **Giữ** (D13-12). Kiểu `ApprovalDeciderRole.CONFLICT_SUBSTITUTE`.
- Alias `HandoverDuty → HANDOVER_DUTY` trong `notification-target.policy.ts` (thông báo cũ còn mang nó).
- Tệp `test/integration/identity-access/account-creation-http.integration-spec.ts` (probe của `pnpm test:mutation`) — chỉ xóa case `loginEmail`, giữ tệp.

## 3. A1 — xóa code (không migration)

| Mã | Xóa | Điểm chạm (ngoài tệp chính) | Contract | QĐ |
| --- | --- | --- | --- | --- |
| X-1 | **17** loại thông báo không nơi phát: `FINANCE_QUESTION_REMINDER`, `TRANSFER_REVIEW_DUE`, `REQUEST_FINANCE_REVIEW_OPENED`, `REQUEST_RETURNED_BY_FINANCE`, `REQUEST_AWAITING_BUDGET`, `REQUEST_BUDGET_VERSION_ENDED`, `BUDGET_DEPARTMENT_CEILING_PUBLISHED`, `IDLE_SEAT_COST_RATIO_HIGH`, `LICENSE_LOT_IDLE_COST_HIGH`, `BUDGET_ADJUSTMENT_REQUESTED`, `BUDGET_ADJUSTMENT_DECIDED`, `SERVICE_ACCOUNT_RESPONSIBLE_DUE`, `SERVICE_ACCOUNT_RESPONSIBLE_OVERDUE`, `SUBSCRIPTION_RENEWAL_PROPOSED`, `SUBSCRIPTION_RENEWAL_DECIDED`, `HANDOVER_CONFIRMATION_DUE`, `HANDOVER_CONFIRMATION_OVERDUE` | `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, `inbox/notification-text/notification-texts-*.types.ts`, `notification-target.policy.ts`, `notification-labels.types.ts` (nhãn `ADJUSTMENT_KIND` mồ côi); test `inbox.policy.spec.ts`, `notification-target.policy.spec.ts`, `notification-text.absent.spec.ts`; `budgets/README.md`, `notifications/README.md`, comment `shared-pool-line-alert.service.ts:15` | Bớt giá trị enum loại thông báo trong OpenAPI | D12-26, D13-10 |
| X-2 | **4** hành động audit không nơi ghi: `BUDGET_ADJUSTMENT.APPROVED`, `.PENDING`, `.REJECTED`, `PURCHASE_INVOICE.SIGNING_CODE_REJECTED` | `audit/action-catalog/audit-action-catalog-{budgets,requests-steps}.types.ts` (`PURCHASE_INVOICE.${decision}` chỉ nhận `CONFIRMED`/`RETURNED`) | `GET /audit-actions` bớt 4 | D12-27, D13-11 |
| X-3 | **1** câu thông báo: `AI.NO_ASSIGNED_STEPS` | `src/app/messages/ai-assist.messages.ts:10` | Không | D12-27 |
| X-4 | Route `POST /budget-adjustments/{id}/decision` (`budgetAdjustmentDecide`): handler, `budget-adjustment-decision.service.ts` (+ spec), `BudgetAdjustmentDecisionRetiredError` (`budget-adjustment.errors.ts:84`), nhánh + `EXAMPLES.DECISION_RETIRED` (`budget-adjustment.http-errors.ts:81-82,123`), `DecideAdjustmentBodyDto` (`budget-adjustment.dto.ts:123`; xóa nếu grep không còn nơi dùng, ngược lại **giữ**) | provider `budgets.module.ts:117`; `test/support/api-coverage-manifest-review.ts:24`, `adjustment-calls.ts:83` (`decide`), `openapi-example-route-codes-budgets.ts:99-100`, `openapi-example-manifest.ts:124`; `budgets/README.md:77`. **Xóa 3 test 409**: `test/http/budgets/budget-adjustments.http-spec.ts:74-76`, `test/integration/budgets/budget-adjustment.integration-spec.ts:135-148`, `test/integration/budgets/budget-adjustment-decision.integration-spec.ts` (case dòng 149) | Route biến mất ⟹ **404** | D12-28, D13-14 |
| X-5 | Ba kiểu điều chỉnh đã nghỉ `SUPPLEMENT`, `RETURN`, `CEILING_REDUCTION`: **thu hẹp** `AdjustmentKind` (`budget-adjustment.types.ts:3`) còn kiểu đang dùng; xóa nhánh trong `judgeAdjustment` (`budget-adjustment.policy.ts:72-80`), nhánh `RETURN` của `watchSourceBase` (`budget-adjustment-apply.service.ts:72`), `lowerCeiling` (`:87`); xóa mã mồ côi `unallocatedOf` (`policy.ts:46`, `judge.service.ts:44,66`), verdict `OVER_UNALLOCATED` (`types.ts:51`, `judge.service.ts:73`), `BudgetAdjustmentOverUnallocatedError` (`errors.ts:20`, `http-errors.ts:44-45,125`). DTO tạo (`budget-adjustment.dto.ts:10`) **vẫn nhận** 3 kiểu cũ để trả `422 BUDGET_ADJUSTMENT.KIND_RETIRED` | Case 3 kiểu cũ trong `budget-adjustment.policy.spec.ts` (xóa case, giữ tệp) | Bớt mã `BUDGET_ADJUSTMENT.OVER_UNALLOCATED`; `KIND_RETIRED` như cũ | D12-28, D13-13 |
| X-6 | "Nợ 7 ngày": `DEBT_AFTER_DAYS`, `isDebt` (`expiry.policy.ts:6,28-29`), query `debt` và trường `debt` (`expiry-queue.service.ts:13,68,171`, `expiry.dto.ts`) | `test/support/expiry-harness.ts:16`; `assignment-expiry-queue.integration-spec.ts:86,99-114`; `assignment-expiry.http-spec.ts:63-65` (case "a debt flag that is not a flag" ⟹ xóa); `expiry.policy.spec.ts:23-29` | Bỏ query + trường `debt` | D12-28 (`QĐ-121m`) |
| X-7 | `loginEmail` khi tạo tài khoản + lỗi `APP_USER.LOGIN_EMAIL_NOT_WORK_EMAIL`: `account-management.dto.ts`, `account-invitation.service.ts:31,72,143-154` (`resolveLoginEmail`), `account.errors.ts:55`, `account.http-errors.ts:67-69,129`, mô tả `app-users.controller.ts:144` | `openapi-example-route-codes-identity-access.ts:27`; `identity-access/README.md:89-90`; case gửi `loginEmail` trong `account-creation-http.integration-spec.ts:155,171,185` (xóa case, giữ tệp — §2) | Gửi `loginEmail` ⟹ `422 VALIDATION_ERROR` | D12-28 |
| X-10 | 3 lớp lỗi không bao giờ ném: `LicenseLotFixedError` (`catalog/license-lot/license-lot.errors.ts:31`); `RevocationHookRefusedError` (`licensing/public/licensing.errors.ts:432-446`) + nhánh `provisioning.http-errors.ts:183-186`; `ReportingCurrencyNotSupportedError` (`src/core/money/money.errors.ts:75`) + ánh xạ `src/infrastructure/http/errors/money-errors.ts:54-60` + case `money-errors.spec.ts:10,37-41` (xóa case, giữ tệp) | Giữ `test/http/platform/openapi-runtime-responses.http-spec.ts:155-160` (vẫn đúng) | Bớt mã `REPORTING_CURRENCY_NOT_SUPPORTED` | D12-36, D13-15 |
| X-11 | 2 tệp không ai import: `ai-assist/invocation/invocation-error-codes.types.ts` (gồm `InvocationErrorCode`, `RUN_STUCK_AFTER_MS`, `INVOCATION_ERROR_CODES`), `budgets/seat-month/seat-month-pool.policy.ts` + `seat-month-pool.policy.spec.ts` (**không** đụng `seat-month-pool.service.ts`) | — | Không | D12-36 |
| X-13 | `GroupRequestLineNotFoundError` + nhánh `group-request.http-errors.ts:92-93` (`GROUP_REQUEST.LINE_NOT_FOUND`) | — | Bớt mã chưa từng trả | D12-36 |
| X-14 | 4 tham số: `ACTIVITY_WINDOW_MINUTES`, `FORECAST_ERROR_THRESHOLD_PERCENT`, `INVITATION_REMINDER_DAYS`, `INVITATION_WITHDRAW_DAYS` — **chỉ định nghĩa trong code** (`parameter-definitions.policy.ts:248,259,342,525-528` gồm quy tắc chéo hai tham số lời mời; `parameter-definitions-budget.types.ts:3`; `operating-parameters/README.md:43-44`). **Không** xóa dòng `parameter_values` (bảng chỉ thêm/đóng; code đã bỏ qua khóa lạ — `parameter-definitions.policy.ts:483`) | Test: `parameter-definitions.policy.spec.ts` (các dòng nhắc 4 khóa), `operating-parameters-http.integration-spec.ts` (các dòng nhắc 4 khóa), `budget-cycle-lifecycle.integration-spec.ts:447-465` dùng `FORECAST_ERROR_THRESHOLD_PERCENT` làm ví dụ ⟹ **đổi sang** `SHARED_POOL_RESERVE_CAP_PERCENT` (cùng nhóm ngân sách, kỳ vọng 403/lịch sử giữ nguyên) | `GET /operating-parameters` bớt 4 | D12-36, D12-37 |
| X-9 | **41** export: 35 `DEAD` + 6 `TEST-ONLY` nhóm **Xóa** — bảng §3.1, §3.2 | `identity-access/README.md:103` (`confirmationRefusalOf`) | Không | D12-29, D13-12 |

Không có trong A1: phần TypeScript của giá trị enum (hàm đổi tên `AWAITING_*` ở `access-request.policy.ts:39-41`, `RE_EXECUTION`) — đi cùng migration ở A2
(tách riêng thì typecheck lỗi vì kiểu Prisma còn giá trị).

### 3.1. Export `DEAD` (35) — xóa khai báo và import thừa

`AI_CONTRACT_VERSION_V2`, `InvoiceTaxLineV2` (`ai-assist/ai-service/ai-contract-v2.types.ts`) · `PrefillReview` (`ai-assist/invoice-reading/prefill/invoice-prefill.types.ts`) ·
`DEFAULT_GROUP_KEY` (`catalog/functional-group/functional-group-standard.policy.ts`) · `VendorMatchMethod` (`catalog/vendor-dictionary/vendor-matcher.policy.ts`) ·
`WorkspaceAdminFlag` (`catalog/workspace/workspace.types.ts`) · `seatPurchasePeriodCutoff` (`catalog/subscription-line/purchase/seat-purchase.policy.ts`) ·
`CONFIRMATION_CODE_MAX_ATTEMPTS`, `confirmationRefusalOf`, `resendWaitSeconds` (`identity-access/confirmation/confirmation-code.policy.ts`) ·
`StockSummaryItemWire` (`licensing/stock-summary/stock-summary.dto.ts`) · `GhostSeatG1Evidence`, `GhostSeatG2Evidence` (`optimization/ghost-seat/ghost-seat-evidence.json.ts`) ·
`OffboardingRevocationsOpenedWire` (`personnel/offboarding/offboarding.dto.ts`) · `isBasisNote` (`personnel/public/super-admin-event.types.ts`) ·
`optionalGroundsBodySchema` (`personnel/personnel-grounds.dto.ts`) · `MyRequestPageWire` (`requests/my-requests/my-requests.dto.ts`) ·
`OVERSIGHT_ROLES` (`requests/request-history/request-history.types.ts`) · `SpendDecisionBody` (`requests/spend-approval-view/spend-approval.dto.ts`) ·
`TicketItemRefusalWire`, `TicketRefWire`, `TicketWithdrawBody` (`requests/request-ticket/request-ticket.dto.ts`) · `IdentifierRef` (`usage/vendor-import/vendor-import.types.ts`) ·
`LINE_DESCRIPTION_MAX` (`budgets/budget/budget.policy.ts`) · `GraceWire`, `TransferPhaseWire` (`personnel/transfer-grace/transfer-grace.dto.ts`) ·
`GroupCheckWire` (`requests/group-request/group-request.dto.ts`) · `ReserveConfirmationResultWire`, `SubmitBatchBody`, `SubmitResultWire` (`requests/spend/spend-submission.dto.ts`) ·
`isK1AnnualPlan` (`requests/access-request/access-request.policy.ts`) · `routeRequest` (`requests/access-request/routing.policy.ts`) ·
`MAX_SUBMIT_ATTACHMENT_IDS`, `VALID_TRANSITIONS` (`budgets/attachment/budget-attachment.policy.ts`) · `RunningUncommittedReader` (`budgets/public/budgets-read.api.ts`).
(Mọi đường dẫn dưới `src/modules/`.) `InvocationErrorCode`, `RUN_STUCK_AFTER_MS` mất cùng tệp ở X-11.

### 3.2. Export `TEST-ONLY` (29) — điều phối đã phân loại (D13-12)

Luật: **Xóa** khi luật của hàm có bản chạy thật ở nơi khác (test của bản sao cho cảm giác an toàn giả) hoặc thuộc phần đã bỏ. **Giữ** khi: bọc logic tiền
đang chạy, logic tiền/bảo mật, gate/công cụ test dùng, hoặc chưa tìm thấy bản chạy thật (ghi BACKLOG "luật chỉ có trong test?" — điều phối làm).

| Hàm (tệp dưới `src/modules/`) | Nhóm | Lý do |
| --- | --- | --- |
| `aiServiceErrorV2Schema` (`ai-assist/ai-service/ai-contract-v2.types.ts`) | **Xóa** (+ case trong `ai-contract-v2.types.spec.ts`, giữ tệp) | Hợp đồng v2 không dùng (`AI_CONTRACT_VERSION_V2` chết) |
| `validateOutcomeLines` (`licensing/subscription-renewal/lines/subscription-renewal-lines.policy.ts`) | **Xóa** (+ test) | Bản chạy: `subscription-renewal/outcome/renewal-outcome.policy.ts:35`, `renewal-outcome.service.ts:233` |
| `lacksInvoice` (`requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts`) | **Xóa** (+ test) | Bản chạy: `purchase-invoice-missing-periods-query.service.ts:229` |
| `canTakeOver` (`optimization/rule-run/rule-run.policy.ts`) | **Xóa** (+ test) | Docblock "the same rule for a test"; bản chạy là SQL `rule-run.repo.ts:115` |
| `cycleAcceptsWork` (`budgets/cycle/cycle.policy.ts`) | **Xóa** (+ test) | Bản chạy: `baseline.service.ts:393`, `cycle-deadline.service.ts:79` |
| `totalOf` (`budgets/budget/budget.policy.ts`) | **Xóa** (+ test trong `budget.policy.spec.ts`) | Tổng dòng ngân sách của bảng bị xóa ở A2; `totalOf` trong `test/gates/lint-debt.gate-spec.ts:64` là hàm cục bộ khác tên trùng — **không** đụng |
| `DYNAMIC_ACTION_FAMILIES` (`audit/action-catalog/audit-action-catalog.policy.ts`) | Giữ | Gate `test/gates/audit-action-catalog.gate-spec.ts` dùng |
| `templateVariables`, `templateSyntaxIssues` (`notifications/inbox/notification-text/inbox-notification-text.policy.ts`) | Giữ | Công cụ kiểm bảng chữ vi/en (5 spec) |
| `runningUncommittedByCostCenter` (`budgets/running-uncommitted/running-uncommitted.policy.ts`), `lateGrantShare`, `revocationEndsOn` (`requests/grant/seat-release.policy.ts`) | Giữ | Bọc logic tiền đang chạy — test của chúng là test của logic thật |
| `applyToMonth` (`budgets/commitment/month/commitment-month.policy.ts`), `daysPaidOf`, `isPoolOverReserve` (`budgets/shared-pool-line/shared-pool-line.policy.ts`) | Giữ | Logic tiền, chưa thấy bản chạy thật |
| `verifyConfirmationCode` (`identity-access/confirmation/confirmation-code.policy.ts`) | Giữ | Bảo mật (`timingSafeEqual`) |
| `liveIdsByPlan`, `liveSiblingsOf` (`catalog/subscription/pool/subscription-pool.policy.ts`), `systemKeyOfStandardName` (`catalog/functional-group/functional-group-standard.policy.ts`), `reminderDayOf`, `revocationOpensOn` (`licensing/expiry/expiry.policy.ts`), `usableOrNull` (`licensing/licensing-alerts.policy.ts`), `personnelWriterRefusal` (`personnel/personnel-self-action.policy.ts`), `plansLeftWithoutAdmin` (`personnel/it-handover/it-handover.policy.ts`), `kindOfType` (`requests/request-draft/request-draft.policy.ts`), `hasGrantTask` (`requests/group-request/group-withdrawal.policy.ts`), `isOpenForLeaver` (`requests/cancellation/cancellation.policy.ts`), `refusalsWithoutReason` (`requests/group-request/group-line-decision.policy.ts`) | Giữ | Chưa tìm thấy bản chạy thật ⟹ điều phối ghi BACKLOG kiểm luật có được áp dụng không |

## 4. A2 — xóa bảng và giá trị enum (8 migration, D12-35, D13-9)

Tên thư mục migration **cố định** (sắp sau `20261231000200_drop_otp_tables` — migration mới nhất đã chạy trên VPS — và sau dòng cuối của
`scripts/verify/merged-migrations.txt`; gate `test/gates/migration-order.gate-spec.ts`). **Không** sửa `merged-migrations.txt` (Owner thêm khi merge).

| # | Thư mục | Xóa | Kiểu enum xóa cùng | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | `20261231001000_budgets_drop_proposal_lines` | `budget_proposal_lines`, `budget_version_lines`, `budget_version_line_changes`, `budget_department_ceilings` | `BudgetRepeatCycle`, `BudgetLineType` | CHECK `(false) NOT VALID` trên `budget_information_requests` thuộc #5 |
| 2 | `20261231001100_catalog_drop_business_owner` | `application_business_owners` (+ trigger `application_business_owners_guard` + hàm), `application_retirement_confirmations` (+ hàm `application_retirement_confirmation_reject_change`), `plan_term_opinions`, `plan_workspace_admins` | Kiểu nào grep `prisma/models` cho thấy chỉ 4 bảng này dùng; còn nơi dùng ⟹ giữ | **Trước tiên** `ALTER TABLE applications DROP CONSTRAINT applications_retirement_confirmation_id_fkey` (cột ở lại tới pha B) |
| 3 | `20261231001200_licensing_drop_handover_duties` | `handover_duties`, `service_account_duty_notices` | `HandoverConfirmedRole`, `HandoverValue`, `HandoverConfirmerRole` (nếu grep chỉ thấy 2 bảng này; ngược lại giữ) | Phải chạy trước #8 (`handover_duties.source` dùng `RevocationSource`) |
| 4 | `20261231001300_personnel_drop_transfer_reviews` | `transfer_reviews`, `transfer_review_items` | `TransferReviewDecision` | Quan hệ ngược `ProvisioningTask.transferReviewItems`, `EmployeePlacement.transferReview` (`organization.prisma`) bỏ khỏi Prisma |
| 5 | `20261231001400_requests_drop_finance_review` | `request_finance_reviews`, `budget_information_requests` | `FinanceReviewOutcome`, `FinanceDirection`, `BudgetInformationState`, `BudgetInformationAnswer`, `BudgetInformationCloseReason` (nếu chỉ chúng dùng) | — |
| 6 | `20261231001500_requests_drop_retired_enum_values` | `AccessRequestState.AWAITING_FINANCE_REVIEW`, `.AWAITING_BUDGET`; `ApprovalDeciderRole.FALLBACK_APPROVER` | — | DDL-APPENDIX §A, §B; TS: hàm đổi tên `access-request.policy.ts:39-41` (5 chỗ gọi `currentStateOf`: `access-request-record.mapper.ts:199`, `open-request.repo.ts:113,157`, `request-ticket.repo.ts:56`, `spend-request.repo.ts:98`) |
| 7 | `20261231001600_personnel_drop_retired_role_flags` | `OffboardingRoleFlag.SUBSTITUTE_APPROVER`, `.FALLBACK_APPROVER` | — | DDL-APPENDIX §C |
| 8 | `20261231001700_licensing_drop_re_execution` | `RevocationSource.RE_EXECUTION` | — | DDL-APPENDIX §D; TS `REVOCATION_SOURCES` (`licensing/public/licensing.types.ts:287-306`); `revocation.policy.spec.ts:46` `toHaveLength(15)` ⟹ 14; test `provisioning-revocation-open.integration-spec.ts:213`, `provisioning-revocation-complete.integration-spec.ts:482` bỏ case `RE_EXECUTION` |

**Mỗi migration** theo mẫu có sẵn — xóa bảng: `prisma/migrations/20261103160200_organization_drop_projects/migration.sql` (khối `DO $$ … RAISE EXCEPTION …
USING ERRCODE = 'P0001'` trước `DROP`); đổi kiểu enum: `prisma/migrations/20261110030100_k4_key_pool/migration.sql:36-40` (đổi tên kiểu cũ `…_old`, tạo
kiểu mới **cùng tên gốc**, `ALTER COLUMN … TYPE "<Kiểu>" USING col::text::"<Kiểu>"`, `DROP TYPE … _old`). Câu từ chối:
`RAISE EXCEPTION '<bảng>: % dòng', n USING ERRCODE = 'P0001';` (với giá trị enum: `'<bảng>.<cột> = <giá trị>: % dòng'`). Migration đổi kiểu mở đầu
bằng `SET LOCAL lock_timeout = '5s';`. Không `down`; không xóa dữ liệu; không sửa migration đã có (`DB-15`).

VPS 13/12: 14 bảng 0 dòng; 0 dòng mang giá trị enum bị xóa; khóa ngoại duy nhất từ ngoài nhóm trỏ vào bảng xóa là `applications_retirement_confirmation_id_fkey`;
0 view. Điều phối chạy lại các kiểm này (chỉ đọc) ngay trước khi Owner merge A2.

## 5. Cột chết — A1 `@ignore`, pha B `DROP COLUMN` (D12-40, D13-8, D13-16, D13-17, D13-18)

| Bảng | Cột | Kiểu / null / mặc định | Quan hệ Prisma | Vị từ "dữ liệu thật" (pha B) | VPS 13/12 |
| --- | --- | --- | --- | --- | --- |
| `budget_cycles` | `published_by_employee_id` | uuid, null | `publishedBy` ↔ `Employee` (`budgets.prisma:605`, `organization.prisma`) | `IS NOT NULL` | 0 |
| `budget_cycles` | `published_at` | timestamptz, null | — | `IS NOT NULL` | 0 |
| `budget_cycles` | `first_published_at` | timestamptz, null | — | `IS NOT NULL` | 0 |
| `applications` | `business_owner_employee_id` | uuid, null | quan hệ ↔ `Employee` (`catalog.prisma:170`) | `IS NOT NULL` | 0 |
| `applications` | `comm_person_to_person_messaging`, `comm_calls_or_meetings`, `comm_mailbox` | bool, NOT NULL, `false` | — | `IS TRUE` | 0 `true` |
| `applications` | `communication_note` | text, null | — | `IS NOT NULL` | 0 |
| `applications` | `is_communication_service` | bool, NOT NULL, `false` | — | `IS TRUE` | 0 `true` |
| `applications` | `retirement_confirmation_id` | uuid, null | `retirementConfirmation` ↔ `ApplicationRetirementConfirmation` (`catalog.prisma:162,175`) | `IS NOT NULL` | 0 |
| `device_stop_requests` | `invalid_note` | text, null | — | `IS NOT NULL` | 0 |
| `subscription_renewals` | `business_owner_opinion` | text, null | — | `IS NOT NULL` | 0 |
| `department_transfers` | `from_job_title_name`, `to_job_title_name` | text, null — **đã `@ignore`** (`personnel.prisma:24-26`) | — | `IS NOT NULL` | 0 |
| `access_requests` | `many_paid_software` | bool, NOT NULL, `false` | — | `IS TRUE` | 0 `true` |
| `access_requests` | `many_paid_software_count`, `many_paid_software_reason`, `delegated_batch_id` | null | — | `IS NOT NULL` | 0 |
| `access_request_lines` | `many_paid_software` | bool, NOT NULL, `false` | — | `IS TRUE` | 0 `true` |
| `access_request_lines` | `many_paid_software_count`, `many_paid_software_reason` | null | — | `IS NOT NULL` | 0 |
| `access_request_steps` | `no_independent_review` | bool, NOT NULL, `false` | — | `IS TRUE` | 0 `true` |
| `approval_records` | `term_confirmation_reason` | text, null | — | `IS NOT NULL` | 0 |
| `access_request_assessments` | `proposed_business_owner_employee_id` | uuid, null | quan hệ ↔ `Employee` (`requests.prisma:636`) | `IS NOT NULL` | 0 |
| `access_request_assessments` | `payment_frequency`, `first_payment_on` | null | — | `IS NOT NULL` | 0 |
| `request_supplements` | `before_expected_spend_on`, `after_expected_spend_on` | date, null | — | `IS NOT NULL` | 0 |
| `spend_decisions` | `override_reason` | text, null | — | `IS NOT NULL` | 0 |
| `spend_decisions` | `override_years` | int[], null, `ARRAY[]` | — | `cardinality(override_years) > 0` | 26 dòng `{}` |

30 cột (`organization_change_announcements.announced_at` **giữ** — D13-18: là mốc thời gian duy nhất của bảng). Mọi cột NOT NULL đều có mặc định ⟹ `@ignore` không làm hỏng việc ghi dòng mới. Các CHECK đang có (vd `applications_communication_flag`,
`budget_cycles_published_check`, `device_stop_requests_outcome`) vẫn thỏa với giá trị mặc định/NULL — code đang chạy không ghi các cột này (đã grep).

**A1:** thêm `@ignore` cho từng cột; cột là một đầu quan hệ ⟹ `@ignore` **cả** trường quan hệ và trường quan hệ ngược ở model kia; gỡ mọi đọc/ghi còn lại
(đã biết: `application.repo.ts:193` ghi `retirementConfirmationId: input.confirmationId` và tham số `confirmationId` của `markRetired`;
`application-retirement.repo.ts:8,22` đọc `retirementConfirmationId`). Chạy `pnpm prisma:validate` + `pnpm prisma:generate` + `pnpm typecheck`.

**Pha B:** một migration `20261231002000_drop_dead_columns`: khối kiểm theo **từng bảng** (vị từ bảng trên, `RAISE EXCEPTION '<bảng>.<cột>: % dòng'
USING ERRCODE = 'P0001'`); rồi `DROP COLUMN`; tạo lại CHECK còn sống theo DDL-APPENDIX §E; `DROP TYPE "PaymentFrequency"`; bỏ field khỏi Prisma.
Điều kiện deploy: bản đang chạy trên VPS là A1 trở lên.

## 6. Ví dụ kiểm (`VD-n`) — mỗi dòng ≥ 1 test

| VD | PR | Phủ | Đầu vào | Kết quả | Loại / nơi chạy |
| --- | --- | --- | --- | --- | --- |
| VD-1 | A1 | X-4 | `POST /api/v1/budget-adjustments/{id}/decision` | `404`; `openapi.json` không còn `budgetAdjustmentDecide` | http-spec (CI) |
| VD-2 | A1 | X-5 | `POST /budget-adjustments` `kind: "SUPPLEMENT"` | `422 BUDGET_ADJUSTMENT.KIND_RETIRED` | test hiện có, giữ kỳ vọng |
| VD-3 | A1 | X-5 | `POST /budget-adjustments` kiểu đang dùng hợp lệ | Như cũ | test hiện có, giữ kỳ vọng |
| VD-4 | A1 | X-6 | `GET /assignment-expiry-queue?debt=true` | `422 VALIDATION_ERROR` | http-spec (CI) |
| VD-5 | A1 | X-6 | `GET /assignment-expiry-queue` | Mục không có `debt` | integration (CI) |
| VD-6 | A1 | X-7 | `POST /app-users` có `loginEmail` | `422 VALIDATION_ERROR`; không có ⟹ tạo như cũ | integration (CI) |
| VD-7 | A1 | X-2 | `GET /audit-actions` | Không còn 4 mục X-2; còn `BUDGET_VERSION.APPROVED`, `APP_USER.PASSWORD_CHANGED` | gate + test hiện có |
| VD-8 | A1 | X-1 | Test danh mục thông báo | Không còn 17 loại; `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE` còn, có chữ vi/en | unit (máy) |
| VD-9 | A1 | X-3 | Gate thông điệp (`pnpm test:gates`) | Xanh; 6 câu `SPEND.SUPPLEMENT_*` còn | gate (máy) |
| VD-10 | A1 | X-10, X-11, X-13, X-9 | `pnpm typecheck` | Xanh; không import tới thứ đã xóa | máy |
| VD-14 | A1 | X-14 | `GET /operating-parameters` | Không còn 4 khóa; `budget-cycle-lifecycle` dùng `SHARED_POOL_RESERVE_CAP_PERCENT` vẫn 403/lịch sử như cũ | integration (CI) |
| VD-15 | A1 | §5 | `pnpm prisma:generate` rồi `pnpm typecheck` | Không type Prisma nào còn 30 trường | máy |
| VD-11 | A2, B | §4, §5 | Toàn bộ migration trên DB rỗng | Không drift (`schemaDrift`) | CI `quality` |
| VD-12 | A2 | §4 #4 | DB dừng ngay trước #4 (`deployMigrations(db, { through: migrationBefore(…) })`), chèn 1 dòng `transfer_reviews`, chạy #4 | `P0001`; bảng còn | integration (CI) — mẫu `test/integration/organization/projects-drop-migration.integration-spec.ts` |
| VD-13 | A2 | §4 #6 | DB chạy tới #5 (`deployMigrations(db, { through: migrationBefore(#6) })`); trong test `ALTER TABLE access_requests DROP CONSTRAINT access_requests_state_not_retired_check` (để chèn được); chèn 1 `access_requests` `AWAITING_BUDGET`; chạy #6 | `P0001` (khối từ chối chạy **trước** mọi `DROP`/`ALTER`); kiểu giữ | integration (CI) — mẫu `requests/finance-review-retired-migration.integration-spec.ts:44-96` |
| VD-17 | A2 | §4 #6 | Sau #6: (a) test hiện có của hàng trình lô (`spend_queued_at`) và của tạo/hủy/rút Request; (b) `INSERT` một `access_requests` `DRAFT` có `submitted_at` khác null | (a) xanh, không sửa kỳ vọng (trigger + partial index chạy lại); (b) lỗi `23514` (`access_requests_submitted_unless_draft` còn) | integration (CI) |
| VD-18 | A2 | §4 #8 | Liệt kê nguồn thu hồi (`REVOCATION_SOURCES`) | 14 giá trị | unit (máy) |
| VD-16 | B | §5 | DB chạy tới migration trước B; một dòng `applications` (helper/fixture có sẵn) đặt (a) `communication_note = 'x'`; DB khác (b) `comm_mailbox = true` **và** `is_communication_service = true` (CHECK `applications_communication_flag`) | `P0001` nêu đúng `applications.communication_note` / `applications.comm_mailbox`; cột còn | integration (CI) |
| VD-19 | B | §5 | DB có 26 dòng `override_years = '{}'`, mọi boolean `false` | Migration chạy xong | integration (CI) |
| VD-20 | B | DDL §E | Sau B: `INSERT` `subscription_renewals` với `proposal_note = ' '` | Lỗi `23514` (CHECK tạo lại còn hiệu lực) | integration (CI) |

Không có `MUT-n`: gói không thêm luật tiền/quyền.

## 7. Lệnh kiểm

**Mỗi task (máy):** lần lượt, dừng ở lệnh lỗi đầu tiên:

1. `pnpm prisma:validate` (task có đổi `prisma/models`) và `pnpm prisma:generate`
2. `pnpm typecheck`
3. `pnpm exec eslint <các tệp đã sửa>` (không dùng `pnpm lint` — lint toàn repo)
4. `pnpm exec jest <các spec đã sửa>` (chỉ unit `*.spec.ts`)
5. `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`
6. Task đổi contract (A1: R3, R4, R5, R6, R7, R8; A2: M7, M9): `pnpm openapi:export` rồi commit `openapi.json` (hook chặn sửa tay `openapi.json`)

**Không chạy trên máy:** `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev`. Test http/integration/migration
**viết** trên máy, **chạy** trên CI.

**CI (GitHub):** sau mốc của PLAN và sau commit cuối:
`gh workflow run ci.yml --ref <nhánh>`; nightly: `gh workflow run nightly.yml --ref <nhánh> -f ref=$(git rev-parse HEAD)` (thiếu `-f ref=` thì nightly chạy
trên `dev` — xanh giả). Theo dõi: `gh run list --branch <nhánh> --limit 3`, `gh run watch <id>`, lỗi: `gh run view <id> --log-failed`.

## 8. Mục bỏ, dừng phiên, CI đỏ

- **Mục bỏ:** gặp tình huống SPEC chưa nói ở **một mục** (thấy thêm code chết; xóa làm hỏng thứ ngoài danh sách; enum/kiểu còn nơi dùng; gate bắt giữ) ⟹
  **khôi phục mục đó** (giữ nguyên code), ghi `D-n` vào `PROGRESS.md` (bảng `| D-n | mục | tệp | việc thấy | đề xuất |`, `n` tăng từ 1), **làm tiếp** task sau.
- **Dừng phiên:** chỉ khi (1) một `VD-n` lệch kết quả SPEC mà không do test cũ; (2) CI đỏ sau 3 vòng sửa; (3) phải đụng tệp ngoài phạm vi để xanh. Ghi lý do
  vào `PROGRESS.md` + một dòng `logs.txt`, push nhánh, dừng.
- **CI đỏ:** đọc `gh run view --log-failed`. (a) Test cũ chỉ khóa thứ đã xóa ⟹ xóa test (ghi tên trong **thân** commit); (b) test cũ dùng thứ đã xóa trong
  setup ⟹ sửa setup, **giữ kỳ vọng**; (c) test hành vi còn chạy đỏ ⟹ sửa code (không sửa kỳ vọng); (d) đỏ hạ tầng (timeout, runner) ⟹ chạy lại một lần.
  Tối đa 3 vòng ⟹ dừng phiên. Theo `docs/guides/quy-trinh-code-ai.md` mục 7.

## 9. Ánh xạ quyết định

D12-26 (sửa bởi D13-10) → X-1 · D12-27 (sửa bởi D13-11) → X-2, X-3 · D12-28 → X-4, X-5, X-6, X-7 (+ D13-13, D13-14) · D12-29 → X-9, §4 #6–#8 ·
D12-35 → §4 · D12-36 → X-10, X-11, X-13, X-14 (+ D13-15) · D12-37 → X-14 · D12-39 (sửa bởi D13-7) → §1 · D12-40, D12-41 (+ D13-8, D13-16, D13-17, D13-18) → §5 ·
D13-9 → §4 #6–#8 · D13-12 → §3.2.

## 10. Việc đi kèm (điều phối, không phải coder)

- Tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`) sau mỗi PR merge: A1 — route X-4 404, bỏ `debt`, bỏ `loginEmail`, bớt 4 tham số, bớt
  mã lỗi; A2 — bớt giá trị `AccessRequestState`/`RevocationSource` trong OpenAPI. Kèm D12-31 (FE ẩn `OUT_OF_PROCESS`), D12-32 (FE ẩn `taxEstimate`).
  **Trước khi deploy A1:** FE xác nhận đã ngừng gửi `debt`, `loginEmail` và không gọi route X-4 (BE trả 422/404).
- Docs: QĐ mới cho D13-7 → D13-17, thay `QĐ-62j`/`QĐ-121f` (X-14 lời mời), `QĐ-121l` phần (2) (Đợt 2); sửa BRD FR-2.5, FR-8.2; ghi SBF-07a,
  `COLLECTOR_UNLISTED`, hồ sơ thuế "ngoài phạm vi bảo vệ"; ERD sau A2/B. Xóa `FLOWS-V4-REPORT.md` (gốc BE), sửa `docs/guides/quy-trinh-code-ai.md`.
- BACKLOG: 12 hàm `TEST-ONLY` nhóm "chưa thấy bản chạy thật" (§3.2) — kiểm luật có được áp dụng.
- Kiểm VPS chỉ đọc trước merge A2 (§4) và trước merge B (§5).

## 11. Lịch sử

1.0, 1.1 (12/12) — lượt 1, lượt 2. 2.0 (12/12) — gộp một gói trước Đợt 1 (D12-39). **3.0 (13/12)** — sau EGM: tách A1/A2/B; sửa X-2 (giữ 2 audit mật
khẩu), X-3 (giữ 6 câu `SPEND.SUPPLEMENT_*`), X-8 chuyển vào A2 cùng enum DB; X-1 thêm 2 loại bàn giao; X-9 phân loại sẵn; X-5 thu hẹp kiểu; thêm 3 cột, giữ `announced_at` (30 cột);
DDL phụ lục từ VPS; lệnh nightly, quy trình CI đỏ, mục bỏ/dừng phiên.
