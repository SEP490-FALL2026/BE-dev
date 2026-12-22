<!-- Bản ghép kiểm định EGM gọn A2 + pha B, 13/12/2026: SPEC 3.0 + DDL-APPENDIX + PLAN 3.0 + PROMPT A2 + PROMPT pha B. Nguồn: D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12 -->

# SPEC 3.0 — Dọn code thừa (BUG-11): A1 code · A2 DB · pha B xóa cột

> Viết 12/12/2026, **3.0 ngày 13/12/2026** sau kiểm định EGM (13 reviewer, báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/don-code/consolidated_review_report.md`)
> và kiểm lại code `origin/dev` `24416dd7f` + DB VPS chỉ đọc 13/12. Quyết định Owner: [D12-26 → D12-42](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-12/DECISIONS.md) mục 4,
> sửa bởi [D13-7 → D13-17](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-13/DECISIONS.md) (bảng ánh xạ §9). Phụ lục DDL: [DDL-APPENDIX.md](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/DDL-APPENDIX.md). Lịch sử phiên bản: §10.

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

## Phụ lục DDL (DDL-APPENDIX.md)

### Phụ lục DDL — đối tượng phụ thuộc kiểu enum và cột chết (Gói A, SPEC 3.0)

> Lấy từ DB VPS chỉ đọc 13/12/2026 (`pg_get_constraintdef`, `pg_get_indexdef`, `pg_get_triggerdef`) — bản đang chạy = toàn bộ migration tới
> `20261231000200_drop_otp_tables`. Coder **chép nguyên văn** các câu dưới; không tự viết lại biểu thức. Đổi kiểu xong, chuỗi `'X'::"KiểuCũ"` vẫn
> đúng vì kiểu mới **giữ tên cũ** (migration đổi tên kiểu cũ thành `…_old`, tạo kiểu mới mang tên gốc).

#### A. `AccessRequestState` (A2, migration `…_requests_drop_retired_enum_values`)

Bỏ hẳn (không tạo lại — chính nó niêm phong 2 giá trị bị xóa):

```sql
ALTER TABLE access_requests DROP CONSTRAINT access_requests_state_not_retired_check;
```

Gỡ trước khi đổi kiểu rồi tạo lại **nguyên văn** sau khi đổi kiểu (8 CHECK):

```sql
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cancellation_columns CHECK (((((state = 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NOT NULL) AND (cancel_cause IS NOT NULL) AND ((cancelled_by_employee_id IS NOT NULL) OR (cancel_cause = ANY (ARRAY['SPENDING_APPROVER_PARTY'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"]))) AND ((cancel_cause <> ALL (ARRAY['SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"])) OR (cancelled_by_employee_id IS NULL))) OR ((state <> 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NULL) AND (cancelled_by_employee_id IS NULL) AND (cancel_cause IS NULL) AND (cancel_note IS NULL))) AND ((cancel_note IS NULL) OR (length(btrim(cancel_note)) > 0))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cost_center_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") OR (cost_center_id IS NOT NULL) OR ((branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (type <> 'SERVICE_ACCOUNT'::"AccessRequestType"))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_grant_completed_at_check CHECK (((grant_completed_at IS NULL) OR (state = 'COMPLETED'::"AccessRequestState")));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_group_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((type <> 'GROUP_GRANT'::"AccessRequestType") OR ((branch = 'PAID_IN_CATALOG'::"AccessRequestBranch") AND (plan_id IS NOT NULL)))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_monthly_price_check CHECK ((((monthly_price_minor IS NULL) OR (monthly_price_minor >= 0)) AND ((state = 'DRAFT'::"AccessRequestState") OR (pricing_status <> 'PRICED'::"AccessRequestPricingStatus") OR (price_kind IS DISTINCT FROM 'RECURRING'::"AccessRequestPriceKind") OR (monthly_price_minor IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_pricing_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((pricing_status = 'NOT_APPLICABLE'::"AccessRequestPricingStatus") AND (branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NULL)) OR ((pricing_status = 'PRICED'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NOT NULL) AND (amount_minor >= 0) AND (amount_currency IS NOT NULL) AND (unit_price_minor IS NOT NULL) AND (unit_price_minor >= 0) AND (billing_cycle IS NOT NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NOT NULL)) OR ((pricing_status = 'MISSING'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NOT NULL) AND (btrim(price_missing_reason) <> ''::text) AND (budget_year IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_submitted_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") = (submitted_at IS NULL)));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_withdrawal_columns CHECK (((((state = 'AWAITING_IT_CLOSE'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NULL)) OR ((state = 'WITHDRAWN'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NOT NULL) AND (withdrawn_at >= withdrawal_requested_at)) OR ((state <> ALL (ARRAY['AWAITING_IT_CLOSE'::"AccessRequestState", 'WITHDRAWN'::"AccessRequestState"])) AND (withdrawal_requested_at IS NULL) AND (withdrawn_by_employee_id IS NULL) AND (withdrawal_reason IS NULL) AND (withdrawn_at IS NULL))) AND ((withdrawal_reason IS NULL) OR (length(btrim(withdrawal_reason)) > 0))));
```

Partial index (gỡ rồi tạo lại) và trigger (PostgreSQL không đổi kiểu được cột nằm trong `UPDATE OF` của trigger — gỡ rồi tạo lại):

```sql
CREATE INDEX access_requests_spend_queue_idx ON public.access_requests USING btree (spend_queued_at, id) WHERE (state = 'AWAITING_SPEND_SUBMISSION'::"AccessRequestState");
CREATE TRIGGER access_requests_queue_clock BEFORE INSERT OR UPDATE OF state ON public.access_requests FOR EACH ROW EXECUTE FUNCTION access_requests_queue_clock();
```

Chỉ mục thường `access_requests_department_routing_state_idx`, `access_requests_state_submitted_at_idx` tự dựng lại khi `ALTER COLUMN … TYPE`.
Hàm trigger `access_requests_queue_clock()` giữ nguyên (so sánh chuỗi trạng thái còn tồn tại).

#### B. `ApprovalDeciderRole` (A2, cùng migration A)

Hai CHECK `NOT VALID` — gỡ rồi tạo lại nguyên văn (giữ `NOT VALID`):

```sql
ALTER TABLE access_request_line_decisions ADD CONSTRAINT access_request_line_decisions_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
ALTER TABLE approval_records ADD CONSTRAINT approval_records_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
```

Cột: `approval_records.decider_role`, `access_request_line_decisions.decider_role`. Giá trị bỏ: `FALLBACK_APPROVER`. Giữ `CONFLICT_SUBSTITUTE`
(ngoài phạm vi gói).

#### C. `OffboardingRoleFlag` (A2, migration `…_personnel_drop_retired_role_flags`)

Cột mảng `offboarding_cases.role_flags` `DEFAULT ARRAY[]::"OffboardingRoleFlag"[]`, chỉ mục GIN `offboarding_cases_role_flags_idx` (tự dựng lại).
Thứ tự: `ALTER COLUMN role_flags DROP DEFAULT` ⟹ đổi kiểu `USING role_flags::text[]::"OffboardingRoleFlag"[]` ⟹ `SET DEFAULT ARRAY[]::"OffboardingRoleFlag"[]`.
Giá trị bỏ: `SUBSTITUTE_APPROVER`, `FALLBACK_APPROVER`.

#### D. `RevocationSource` (A2, migration `…_licensing_drop_re_execution`)

Cột: `provisioning_tasks.revocation_source`, `provisioning_task_reasons.source` (cột thứ ba `handover_duties.source` mất cùng bảng — migration xóa
`handover_duties` phải chạy **trước**). Chỉ mục duy nhất `provisioning_task_reasons_one_per_source_reference` tự dựng lại. CHECK
`provisioning_tasks_revocation_columns` không có chuỗi `RevocationSource` ⟹ không phải gỡ. Giá trị bỏ: `RE_EXECUTION` (VPS 0 dòng ở cả hai cột).

#### E. Pha B — CHECK nhiều cột bị `DROP COLUMN` tự xóa

PostgreSQL xóa **cả** CHECK nhắc tới cột bị xóa. Sau `DROP COLUMN`, tạo lại phần còn sống **nguyên văn** dưới đây; CHECK chỉ gồm cột chết thì để mất.

| CHECK | Sau pha B |
| --- | --- |
| `applications_communication_flag` | Mất (mọi cột của nó chết: `is_communication_service`, `comm_*`) |
| `applications_retired_state` | Tạo lại không có `retirement_confirmation_id` (câu 1 dưới) |
| `budget_cycles_published_check` | Mất (`published_at`, `published_by_employee_id`, `first_published_at` đều chết) |
| `approval_records_term_confirmation_check` | Mất |
| `spend_decisions_shape_check` | Tạo lại không có `override_*` (câu 2) |
| `spend_decisions_override_check`, `spend_decisions_override_retired_check` | Mất |
| `request_supplements_change_check` | **Mất, không tạo lại**: với `*_expected_spend_on` luôn NULL, biểu thức hiện tại luôn qua (NULL); tạo lại `before_amount_minor <> after_amount_minor` sẽ chặn bổ sung chỉ đổi thời hạn đang chạy |
| `request_supplements_retired_spend_day_check` | Mất |
| `access_requests_many_paid_software_pair`, `access_request_lines_many_paid_software_pair` | Mất |
| `subscription_renewals_texts_not_blank` | Tạo lại không có `business_owner_opinion` (câu 3) |
| `device_stop_requests_outcome` | Tạo lại: vế `(invalid_reason <> 'IT_ADMIN' OR invalid_note IS NOT NULL)` thành `invalid_reason <> 'IT_ADMIN'` (VPS 0 dòng `IT_ADMIN`; code không ghi lý do này) (câu 4) |

```sql
-- 1
ALTER TABLE applications ADD CONSTRAINT applications_retired_state CHECK ((((catalog_status = 'RETIRED'::"CatalogStatus") = (retired_at IS NOT NULL)) AND ((retired_at IS NOT NULL) OR (retired_by_app_user_id IS NULL))));
-- 2
ALTER TABLE spend_decisions ADD CONSTRAINT spend_decisions_shape_check CHECK ((((decision = 'APPROVED'::"ApprovalDecision") AND (check_id IS NOT NULL)) OR (decision = 'REJECTED'::"ApprovalDecision")));
-- 3
ALTER TABLE subscription_renewals ADD CONSTRAINT subscription_renewals_texts_not_blank CHECK ((((proposal_note IS NULL) OR (length(btrim(proposal_note)) > 0)) AND ((decision_reason IS NULL) OR (length(btrim(decision_reason)) > 0)) AND ((outcome_note IS NULL) OR (length(btrim(outcome_note)) > 0))));
-- 4
ALTER TABLE device_stop_requests ADD CONSTRAINT device_stop_requests_outcome CHECK ((((state = 'OPEN'::"DeviceStopRequestState") AND (handled_at IS NULL) AND (invalid_reason IS NULL) AND (due_at IS NOT NULL)) OR ((state = 'COMPLETED'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (handled_by_app_user_id IS NOT NULL) AND (invalid_reason IS NULL)) OR ((state = 'INVALID'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (invalid_reason IS NOT NULL) AND (invalid_reason <> 'IT_ADMIN'::"DeviceStopInvalidReason"))));
```

Khóa ngoại (`*_employee_id_fkey`, `applications_retirement_confirmation_id_fkey` nếu A2 chưa gỡ) và chỉ mục `access_requests_delegated_batch_id_idx` mất cùng cột.

## Implementation Plan

### PLAN 3.0 — Dọn code thừa: A1 · A2 · pha B

> Theo [SPEC 3.0](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md). Ba PR, ba prompt: [A1](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/PROMPT-NEON-A1.md) · [A2](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/PROMPT-NEON-A2.md) · [pha B](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/PROMPT-NEON-PHA-B.md). Mỗi PR một nhánh từ
> `origin/dev`, một phiên Neon, làm **tuần tự**. Vòng mỗi task: viết/sửa test của `VD-n` (nếu có) ⟹ xóa ⟹ đọc diff ⟹ lệnh SPEC §7 ⟹ commit (thân commit
> liệt kê thứ đã xóa và tên test đã xóa) ⟹ một dòng `PROGRESS.md`. Xử lý lỗi theo SPEC §8.

#### A1 — `chore/don-code-a1` (không migration)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| R1 | X-3 | 1 câu `AI.NO_ASSIGNED_STEPS` | VD-9 | `test:gates` xanh |
| R2 | X-2 | 4 hành động audit | VD-7 | gate `audit-action-catalog` xanh; 2 audit mật khẩu còn |
| R3 | X-1 | 17 loại thông báo + điểm chạm | VD-8 | spec thông báo xanh; `openapi.json` sinh lại |
| R4 | X-4, X-5 | Route duyệt điều chỉnh + thu hẹp `AdjustmentKind` + mã mồ côi | VD-1 → VD-3 | typecheck + `test:gates` xanh; `openapi.json` sinh lại |
| R5 | X-6 | Nợ 7 ngày | VD-4, VD-5 | typecheck; `openapi.json` sinh lại |
| R6 | X-7 | `loginEmail` | VD-6 | typecheck; `openapi.json` sinh lại |
| R7 | X-10, X-11, X-13 | 3 + 1 lớp lỗi, 2 tệp mồ côi | VD-10 | typecheck; `money-errors.spec.ts` xanh |
| R8 | X-14 | 4 tham số (định nghĩa) | VD-14 | spec tham số xanh; `openapi.json` sinh lại |
| R9 | X-9 | 35 `DEAD` + 6 `TEST-ONLY` nhóm Xóa (SPEC §3.1, §3.2) | VD-10 | typecheck; 22 hàm nhóm Giữ còn nguyên |
| — | **Mốc CI 1** | push, `ci.yml` | — | CI xanh hoặc xử lý theo SPEC §8 |
| R10 | §5 | `@ignore` 30 cột + trường quan hệ hai phía; gỡ đọc/ghi `retirementConfirmationId` | VD-15 | `prisma:validate` + `prisma:generate` + typecheck xanh |
| R11 | §7 | `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=<SHA>`, `PROGRESS.md` | — | CI + nightly xanh trên SHA cuối |

#### A2 — `chore/don-code-a2` (8 migration; bắt đầu khi A1 đã merge `dev`)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| M1 | §4 #1 | `20261231001000_budgets_drop_proposal_lines` + bỏ model/enum Prisma | VD-11 | `prisma:validate` + generate + typecheck |
| M2 | §4 #2 | `20261231001100_catalog_drop_business_owner` (gỡ FK `applications_retirement_confirmation_id_fkey` trước) | VD-11 | như trên |
| M3 | §4 #3 | `20261231001200_licensing_drop_handover_duties` | VD-11 | như trên |
| M4 | §4 #4 | `20261231001300_personnel_drop_transfer_reviews` | VD-12 | như trên; test VD-12 viết xong |
| M5 | §4 #5 | `20261231001400_requests_drop_finance_review` | VD-11 | như trên |
| M6 | — | Sửa 35 tệp test dùng 14 bảng (SPEC §8 a/b) | — | grep tên 14 bảng trong `test/` chỉ còn test migration |
| — | **Mốc CI 2** | push, `ci.yml` | — | CI xanh hoặc SPEC §8 |
| M7 | §4 #6 | `20261231001500_requests_drop_retired_enum_values` (DDL-APPENDIX §A, §B) + TS hàm đổi tên | VD-13, VD-17 | generate + typecheck; test viết xong |
| M8 | §4 #7 | `20261231001600_personnel_drop_retired_role_flags` (DDL §C); sửa `test/integration/personnel/role-duties.integration-spec.ts:200` (bỏ 2 giá trị khỏi mảng chèn, giữ kỳ vọng) | VD-11 | như trên |
| M9 | §4 #8 | `20261231001700_licensing_drop_re_execution` (DDL §D) + TS `REVOCATION_SOURCES` | VD-18 | như trên |
| M10 | §7 | `openapi:export`, push, `ci.yml` + nightly, `PROGRESS.md` | — | CI + nightly xanh |

#### Pha B — `chore/don-code-drop-columns` (bắt đầu khi Owner báo A1 đã deploy VPS)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| B1 | §5 | `20261231002000_drop_dead_columns`: kiểm từng bảng ⟹ `DROP COLUMN` ⟹ tạo lại CHECK (DDL §E) ⟹ `DROP TYPE "PaymentFrequency"`; bỏ field Prisma | VD-16, VD-19, VD-20 | validate + generate + typecheck |
| B2 | — | Sửa SQL thô trong test chạm 31 cột: `test/support/expansion-world.ts:50-51`, `legacy-unit-only-fixture.ts:59-60,184-185`, và các tệp grep ra | — | grep 30 tên cột trong `test/` chỉ còn test migration |
| B3 | — | Mục ngắn trong `docs/guides/containers.md`: điều kiện deploy (bản chạy ≥ A1), không đường quay về, tự từ chối `P0001` | — | `rules:check` xanh |
| B4 | §7 | push, `ci.yml` + nightly, `PROGRESS-PHA-B.md` | — | CI + nightly xanh |

### Prompt giao coder — PROMPT-NEON-A2.md

### PROMPT cho Neon — dọn code A2 `chore/don-code-a2`: xóa 14 bảng + giá trị enum (SPEC 3.0 §4, PLAN 3.0)

**Chỉ bắt đầu khi A1 (`chore/don-code-a1`) đã merge vào `dev`** — kiểm: `git log origin/dev --oneline | grep -i "don-code-a1\|dọn code A1"` hoặc Owner báo.
Chưa merge ⟹ không làm gì, báo một dòng `logs.txt`.

#### Đọc trước

1. SPEC 3.0 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, §2, **§4**, §6 (VD-11, VD-12, VD-13, VD-17,
   VD-18), §7, §8. Phụ lục `DDL-APPENDIX.md` cùng thư mục (§A → §D: câu SQL **chép nguyên văn**). PLAN 3.0 bảng A2.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `docs/guides/containers.md` mục "Releasing the removal of the approval roles…" (dòng ~588);
   `.claude/skills/create-migration/SKILL.md` — **prompt này thắng skill**: viết SQL tay, **không** `pnpm db:migrate:dev`, không `prisma migrate diff`.
3. Mẫu: `prisma/migrations/20261103160200_organization_drop_projects/migration.sql` (từ chối rồi xóa bảng),
   `prisma/migrations/20261110030100_k4_key_pool/migration.sql:36-40` (đổi kiểu enum); test `test/support/migration-history.ts`
   (`deployMigrations`, `migrationBefore`, `migrationEndingWith`, `schemaDrift`), `test/integration/organization/projects-drop-migration.integration-spec.ts`,
   `test/integration/requests/finance-review-retired-migration.integration-spec.ts`.

#### Nhánh

`git fetch origin && git switch -c chore/don-code-a2 origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự M1 → M10.

#### Skill

`superpowers:executing-plans` (mỗi task); agent repo `prisma-migration-reviewer` — **được** gọi để soát mỗi migration trước commit (ngoại lệ duy nhất của
"không agent con"); `be-quick-check`; `superpowers:verification-before-completion`.

#### LUẬT CỨNG

1. Chỉ 8 migration đúng tên thư mục SPEC §4 (đúng thứ tự). Không sửa migration có sẵn, không sửa `scripts/verify/merged-migrations.txt`.
2. Mỗi migration mở đầu bằng khối từ chối `P0001` (SPEC §4) **trước** mọi `DROP`/`ALTER`; migration đổi kiểu có `SET LOCAL lock_timeout = '5s';`.
   Không xóa dữ liệu, không `down`.
3. Đối tượng phụ thuộc: chỉ những gì DDL-APPENDIX §A → §D liệt kê. Gặp đối tượng khác (CHECK, trigger, view, hàm) phụ thuộc cột/kiểu ⟹ **mục bỏ** cho
   migration đó (không commit migration), ghi `D-n`, làm tiếp migration sau nếu không phụ thuộc.
4. Kiểu enum "chỉ chúng dùng": xóa khi grep `prisma/models` + `src` không còn nơi dùng; còn ⟹ giữ, ghi `D-n`.
5. Sau mỗi migration: bỏ model/enum/giá trị tương ứng khỏi `prisma/models/*` + trường quan hệ hai phía; `pnpm prisma:validate` → `pnpm prisma:generate` →
   `pnpm typecheck` (SPEC §7).
6. Test: luật SPEC §8 (a)(b)(c); M6 sửa 35 tệp test dùng 14 bảng; VD-12, VD-13, VD-17, VD-18 có test (VD-12/13/17 chạy ở CI).
7. Mốc CI 2 sau M6; cuối M10: `gh workflow run ci.yml --ref chore/don-code-a2` và
   `gh workflow run nightly.yml --ref chore/don-code-a2 -f ref=$(git rev-parse HEAD)`. CI đỏ ⟹ SPEC §8.
8. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI (`refactor(db): …`).

#### Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-A2.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`. Không tuyên bố xanh khi chưa có run trên SHA cuối.

### Prompt giao coder — PROMPT-NEON-PHA-B.md

### PROMPT cho Neon — dọn code pha B `chore/don-code-drop-columns`: xóa 30 cột chết (SPEC 3.0 §5, PLAN 3.0)

**Owner giao prompt này chỉ khi A1 đã deploy lên VPS** (bản đang chạy không còn đọc 30 cột). Bạn không tự kiểm deploy được: nếu Owner chưa ghi trong
tin nhắn giao việc "A1 đã deploy VPS" ⟹ không làm gì, báo một dòng `logs.txt`.

#### Đọc trước

1. SPEC 3.0 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0, **§5** (bảng 30 cột và vị từ), §6 (VD-11, VD-16,
   VD-19, VD-20), §7, §8. `DDL-APPENDIX.md` §E (CHECK tạo lại — chép nguyên văn). PLAN 3.0 bảng pha B.
2. `docs/guides/containers.md` mục "Releasing the removal of the approval roles…"; mẫu `prisma/migrations/20261103160200_organization_drop_projects/migration.sql`;
   `test/support/migration-history.ts`. Prompt này thắng skill `create-migration` (SQL tay, không `db:migrate:dev`).

#### Nhánh

`git fetch origin && git switch -c chore/don-code-drop-columns origin/dev`; không `coord-1204`. Tuần tự B1 → B4.

#### Skill

`superpowers:executing-plans`; `superpowers:test-driven-development` (viết VD-16 trước, chạy ở CI); agent repo `prisma-migration-reviewer` (được gọi);
`be-quick-check`; `superpowers:verification-before-completion`.

#### LUẬT CỨNG

1. Một migration `20261231002000_drop_dead_columns`: khối kiểm **từng bảng** theo vị từ SPEC §5
   (`RAISE EXCEPTION '<bảng>.<cột>: % dòng', n USING ERRCODE = 'P0001';`) **trước** mọi `DROP`; rồi `DROP COLUMN`; tạo lại CHECK theo DDL-APPENDIX §E;
   `DROP TYPE "PaymentFrequency"`. **Không** đụng `organization_change_announcements.announced_at` (giữ — D13-18).
2. Bỏ field tương ứng (đang `@ignore`) khỏi `prisma/models/*`; `pnpm prisma:validate` → `pnpm prisma:generate` → `pnpm typecheck`.
3. B2: sửa SQL thô trong test chạm 30 cột (SPEC §8 b — giữ kỳ vọng). Không xóa cột nào ngoài §5; điều SPEC chưa nói ⟹ mục bỏ, `D-n`.
4. B3: mục ngắn trong `docs/guides/containers.md` (điều kiện deploy: bản chạy ≥ A1; không đường quay về; tự từ chối `P0001`).
5. Lệnh SPEC §7; không `test:integration`/Docker trên máy. CI cuối: `gh workflow run ci.yml --ref chore/don-code-drop-columns` và
   `gh workflow run nightly.yml --ref chore/don-code-drop-columns -f ref=$(git rev-parse HEAD)`; CI đỏ ⟹ SPEC §8.
6. Push chỉ nhánh này; không mở PR; không push/merge `dev`/`main`. Không secret. Commit không attribution AI.

#### Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS-PHA-B.md` trên nhánh (commit vào nhánh): mỗi task một dòng, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`.
