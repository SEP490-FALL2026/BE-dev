# SPEC 1.1 — Dọn code thừa (BUG-11), lượt 1 — chạy song song Đợt 1

> Viết 12/12/2026 (chat điều phối). Nguồn: [kiểm kê 0.3](../../audits/dead-code-2026-12-12/INVENTORY.md), quyết định Owner D12-26 → D12-33
> ([DECISIONS](../../coordinator/2026-12-12/DECISIONS.md) mục 4). Đối chiếu `origin/dev` `751414312` + DB VPS (chỉ đọc) 12/12. **1.1:** thêm X-10, X-11 (lớp lỗi, tệp mồ côi) và lượt 2 tầng DB (D12-35 → D12-38). **Mọi mục xóa đều đã
> được Owner duyệt**; không có lựa chọn nào do điều phối tự quyết.

## 1. Mục tiêu

Xóa code không còn luồng nào chạy tới, để `src` gọn, không còn code chết — **không đổi hành vi nghiệp vụ đang chạy** (trừ các thay đổi contract Owner
đã duyệt ở §3). Chạy **song song** với Đợt 1 (`feat/d1-so-lieu`), nên lượt 1 **không** sửa tệp nào Đợt 1 sửa (§4).

## 2. Giữ — tuyệt đối không xóa, không sửa (D12-9, D12-10)

- SBF-07a hồ sơ ngoài quy trình: `src/modules/usage/vendor-account-review*/**`, bảng `out_of_process_cases`, lựa chọn `OUT_OF_PROCESS`, phần hóa đơn
  của hồ sơ trong `budgets/invoice`, ô dashboard IT.
- Nguồn Shadow IT `COLLECTOR_UNLISTED` (intake, nhãn thông báo, fixture `unlistedTools`).
- Hồ sơ thuế nhà cung cấp: `src/modules/finance/tax-profile/**`, `catalog/vendor/vendor-tax.service.ts`, khối `taxEstimate` của thuê bao.
- 4 loại thông báo chờ kiểm luật (D12-26): `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`, `HANDOVER_CONFIRMATION_DUE`,
  `HANDOVER_CONFIRMATION_OVERDUE`.
- Hành động audit còn dòng trong DB: `BUDGET_VERSION.APPROVED`, `BUDGET_VERSION.CHANGES_REQUESTED` (đọc nhật ký cũ).

## 3. Xóa ở lượt 1 (Owner duyệt)

| Mã | Xóa | Nơi | Contract FE đổi | Quyết định |
| --- | --- | --- | --- | --- |
| X-1 | 15 loại thông báo không nơi phát (0 dòng VPS): `FINANCE_QUESTION_REMINDER`, `TRANSFER_REVIEW_DUE`, `REQUEST_FINANCE_REVIEW_OPENED`, `REQUEST_RETURNED_BY_FINANCE`, `REQUEST_AWAITING_BUDGET`, `REQUEST_BUDGET_VERSION_ENDED`, `BUDGET_DEPARTMENT_CEILING_PUBLISHED`, `IDLE_SEAT_COST_RATIO_HIGH`, `LICENSE_LOT_IDLE_COST_HIGH`, `BUDGET_ADJUSTMENT_REQUESTED`, `BUDGET_ADJUSTMENT_DECIDED`, `SERVICE_ACCOUNT_RESPONSIBLE_DUE`, `SERVICE_ACCOUNT_RESPONSIBLE_OVERDUE`, `SUBSCRIPTION_RENEWAL_PROPOSED`, `SUBSCRIPTION_RENEWAL_DECIDED` | `notifications/public/notifications.types.ts`, `notifications/inbox/inbox.policy.ts`, `notification-text/*`, `notification-target.policy.ts`, `notification-labels.types.ts` nếu có | Bớt giá trị trong enum loại thông báo (nếu OpenAPI liệt kê) | D12-26 |
| X-2 | 6 hành động audit không nơi ghi (0 dòng VPS): `BUDGET_ADJUSTMENT.APPROVED`, `.PENDING`, `.REJECTED`, `PURCHASE_INVOICE.SIGNING_CODE_REJECTED`, `APP_USER.PASSWORD_CHANGED`, `APP_USER.PASSWORD_RESET` | `audit/action-catalog/audit-action-catalog-{budgets,identity,requests-steps}.types.ts` | `GET /audit-actions` bớt 6 mục | D12-27 |
| X-3 | 7 câu thông báo lỗi không mã nào dùng: `AI.NO_ASSIGNED_STEPS`, `SPEND.SUPPLEMENT_NOT_IN_QUEUE`, `SPEND.SUPPLEMENT_NOT_PRICED`, `SPEND.SUPPLEMENT_NO_CHANGE`, `SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE`, `SPEND.SUPPLEMENT_TERM_NOT_ASKED`, `SPEND.SUPPLEMENT_TERM_NOT_REDUCED` | `src/app/messages/ai-assist.messages.ts`, `requests-spend.messages.ts` | Không | D12-27 |
| X-4 | Route `POST /budget-adjustments/{id}/decision` (`budgetAdjustmentDecide`, luôn `409 DECISION_RETIRED`): handler, `budget-adjustment-decision.service.ts`, `BudgetAdjustmentDecisionRetiredError`, ví dụ, `DecideAdjustmentBodyDto` nếu chỉ route này dùng, dòng manifest ví dụ OpenAPI của test | `budgets/adjustment/*`, `test/support/openapi-example-*` | Route biến mất (404) | D12-28 |
| X-5 | Nhánh tiền của kiểu điều chỉnh đã nghỉ `SUPPLEMENT`, `RETURN`, `CEILING_REDUCTION` trong `budget-adjustment-apply.service.ts`, `budget-adjustment.policy.ts`; **giữ** từ chối `BUDGET_ADJUSTMENT.KIND_RETIRED` khi body gửi kiểu cũ | `budgets/adjustment/*` | Không (vẫn 422 `KIND_RETIRED`) | D12-28 |
| X-6 | Mục "nợ 7 ngày" `DEBT_AFTER_DAYS`, `isDebt`, tham số lọc `debt` và trường `debt` của hàng hết hạn | `licensing/expiry/expiry.policy.ts`, `expiry-queue.service.ts`, DTO hàng hết hạn | Bỏ query `debt` và trường `debt` | D12-28 (`QĐ-121m`) |
| X-7 | Trường `loginEmail` khi tạo tài khoản (đã đánh dấu bỏ) và lỗi `APP_USER.LOGIN_EMAIL_NOT_WORK_EMAIL` (lớp lỗi, ví dụ `ACCOUNT_ERROR_EXAMPLES`, mô tả ở `app-users.controller.ts:144`, câu thông báo) | `identity-access/accounts/account-management.dto.ts` + service | Gửi `loginEmail` ⟹ `422 VALIDATION_ERROR` (body strict) | D12-28 |
| X-8 | Giá trị `RE_EXECUTION` trong kiểu nguồn thu hồi TypeScript | `licensing/public/licensing.types.ts:299` | Không (chưa bao giờ trả ra) | D12-28 |
| X-10 | 3 lớp lỗi không bao giờ được ném ngoài vùng Đợt 1: `LicenseLotFixedError` (`catalog/license-lot/license-lot.errors.ts`), `RevocationHookRefusedError` (`licensing/public/licensing.errors.ts`), `ReportingCurrencyNotSupportedError` (`src/core/money/money.errors.ts`, chỉ test dùng — xóa cả test) + ví dụ OpenAPI/câu thông báo/nhánh `http-errors` chỉ chúng dùng | các tệp nêu | Bớt mã lỗi chưa bao giờ trả ra | D12-36 |
| X-11 | 2 tệp không ai import: `ai-assist/invocation/invocation-error-codes.types.ts`, `budgets/seat-month/seat-month-pool.policy.ts` (+ spec của nó) | các tệp nêu | Không | D12-36 |
| X-9 | 46 export không nơi nào trong `src` dùng (`DEAD`) hoặc chỉ test dùng (`TEST-ONLY`) ngoài vùng Đợt 1 — bảng §3.1 | nhiều module | Không (nội bộ) | D12-29 |

Lưu ý X-4: ADR/quy ước có thể yêu cầu route nghỉ trả `410` thay vì xóa — nếu gate (`test:gates`, manifest ví dụ OpenAPI) bắt buộc giữ, **dừng**, ghi
`D-n cần Owner`, không tự giữ route.

### 3.1. Bảng export (X-9, lượt 1)

`DEAD`: xóa khai báo (và import thừa). `TEST-ONLY`: đọc hàm — **luật cũ còn sót** (không luồng sản phẩm nào gọi, luật đã đổi) ⟹ xóa hàm + test của
nó; **hàm kiểm thử có chủ ý** (helper chung cho test, gate) hoặc **nghi ngờ** ⟹ giữ, ghi `D-n` (tên, lý do) trong `PROGRESS.md` cho Owner.

| Loại | Tên | Tệp |
| --- | --- | --- |
| DEAD | `AI_CONTRACT_VERSION_V2` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| DEAD | `InvocationErrorCode` | `src/modules/ai-assist/invocation/invocation-error-codes.types.ts` |
| DEAD | `InvoiceTaxLineV2` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| DEAD | `PrefillReview` | `src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.types.ts` |
| DEAD | `RUN_STUCK_AFTER_MS` | `src/modules/ai-assist/invocation/invocation-error-codes.types.ts` |
| TEST-ONLY | `aiServiceErrorV2Schema` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| TEST-ONLY | `DYNAMIC_ACTION_FAMILIES` | `src/modules/audit/action-catalog/audit-action-catalog.policy.ts` |
| TEST-ONLY | `applyToMonth` | `src/modules/budgets/commitment/month/commitment-month.policy.ts` |
| TEST-ONLY | `daysPaidOf` | `src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts` |
| TEST-ONLY | `isPoolOverReserve` | `src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts` |
| TEST-ONLY | `runningUncommittedByCostCenter` | `src/modules/budgets/running-uncommitted/running-uncommitted.policy.ts` |
| DEAD | `DEFAULT_GROUP_KEY` | `src/modules/catalog/functional-group/functional-group-standard.policy.ts` |
| DEAD | `VendorMatchMethod` | `src/modules/catalog/vendor-dictionary/vendor-matcher.policy.ts` |
| DEAD | `WorkspaceAdminFlag` | `src/modules/catalog/workspace/workspace.types.ts` |
| DEAD | `seatPurchasePeriodCutoff` | `src/modules/catalog/subscription-line/purchase/seat-purchase.policy.ts` |
| TEST-ONLY | `liveIdsByPlan` | `src/modules/catalog/subscription/pool/subscription-pool.policy.ts` |
| TEST-ONLY | `liveSiblingsOf` | `src/modules/catalog/subscription/pool/subscription-pool.policy.ts` |
| TEST-ONLY | `systemKeyOfStandardName` | `src/modules/catalog/functional-group/functional-group-standard.policy.ts` |
| DEAD | `CONFIRMATION_CODE_MAX_ATTEMPTS` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `confirmationRefusalOf` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `resendWaitSeconds` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| TEST-ONLY | `verifyConfirmationCode` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `StockSummaryItemWire` | `src/modules/licensing/stock-summary/stock-summary.dto.ts` |
| TEST-ONLY | `reminderDayOf` | `src/modules/licensing/expiry/expiry.policy.ts` |
| TEST-ONLY | `revocationOpensOn` | `src/modules/licensing/expiry/expiry.policy.ts` |
| TEST-ONLY | `usableOrNull` | `src/modules/licensing/licensing-alerts.policy.ts` |
| TEST-ONLY | `validateOutcomeLines` | `src/modules/licensing/subscription-renewal/lines/subscription-renewal-lines.policy.ts` |
| TEST-ONLY | `templateSyntaxIssues` | `src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts` |
| TEST-ONLY | `templateVariables` | `src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts` |
| DEAD | `GhostSeatG1Evidence` | `src/modules/optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| DEAD | `GhostSeatG2Evidence` | `src/modules/optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| TEST-ONLY | `canTakeOver` | `src/modules/optimization/rule-run/rule-run.policy.ts` |
| DEAD | `OffboardingRevocationsOpenedWire` | `src/modules/personnel/offboarding/offboarding.dto.ts` |
| DEAD | `isBasisNote` | `src/modules/personnel/public/super-admin-event.types.ts` |
| DEAD | `optionalGroundsBodySchema` | `src/modules/personnel/personnel-grounds.dto.ts` |
| TEST-ONLY | `personnelWriterRefusal` | `src/modules/personnel/personnel-self-action.policy.ts` |
| TEST-ONLY | `plansLeftWithoutAdmin` | `src/modules/personnel/it-handover/it-handover.policy.ts` |
| DEAD | `MyRequestPageWire` | `src/modules/requests/my-requests/my-requests.dto.ts` |
| DEAD | `OVERSIGHT_ROLES` | `src/modules/requests/request-history/request-history.types.ts` |
| DEAD | `SpendDecisionBody` | `src/modules/requests/spend-approval-view/spend-approval.dto.ts` |
| DEAD | `TicketItemRefusalWire` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| DEAD | `TicketRefWire` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| DEAD | `TicketWithdrawBody` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| TEST-ONLY | `kindOfType` | `src/modules/requests/request-draft/request-draft.policy.ts` |
| TEST-ONLY | `lacksInvoice` | `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts` |
| DEAD | `IdentifierRef` | `src/modules/usage/vendor-import/vendor-import.types.ts` |

## 4. Không sửa ở lượt 1 (vùng Đợt 1 — D12-30)

Không sửa bất kỳ tệp nào dưới đây; mục xóa nằm trong đó để **lượt 2** (sau khi `feat/d1-so-lieu` merge vào `dev`):
`src/core/term-limit.ts`; `src/modules/requests/{access-request,group-request,group-request-submission,assessment,renewal-request,grant,grant-queue,cancellation,year-start-commitments,spend,public}/**`;
`src/modules/personnel/{transfer,transfer-grace,impact-preview}/**`; `src/modules/budgets/{version,proposal,cycle,budget,public,attachment}/**`; `src/modules/policies/import-template/**`;
`src/modules/operating-parameters/**`; `src/modules/ai-assist/decision-analysis/**`; `src/cli/seed/**`; `src/app/messages/requests-need.messages.ts` và
tệp message của budgets mà Đợt 1 thêm mã; `prisma/**` (lượt 1 không có migration).

**Lượt 2 (ghi sẵn, làm sau khi Đợt 1 merge — PROMPT riêng sẽ viết khi tới lượt):**

1. Trạng thái ma `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` — xóa hàm đổi tên ở `access-request.policy.ts:39-41` + bỏ 2 giá trị enum (D12-29).
2. `GroupRequestLineNotFoundError` (lớp lỗi không bao giờ ném, `requests/group-request/`) (D12-36).
3. 4 tham số vận hành không code nào đọc: `ACTIVITY_WINDOW_MINUTES`, `FORECAST_ERROR_THRESHOLD_PERCENT` (D12-36), `INVITATION_REMINDER_DAYS`,
   `INVITATION_WITHDRAW_DAYS` (D12-37: bỏ hẳn luồng nhắc/thu lại lời mời nhà cung cấp, đóng SD-19/BL-#48).
4. **Tầng DB chết (D12-35)** — VPS 12/12: mọi bảng dưới đây **0 dòng**, không code nào (kể cả SQL thô) đọc/ghi; Neon kiểm lại từng mục (0 dòng trên DB
   CI, không tham chiếu trong `src`, `test`, `scripts`, view/trigger SQL) trước khi viết migration; mỗi nhóm luồng một migration; xóa luôn trường quan hệ
   Prisma trỏ tới bảng bị xóa.
   - Bảng (14): `budget_proposal_lines`, `budget_version_lines`, `budget_version_line_changes`, `budget_department_ceilings`, `plan_term_opinions`,
     `plan_workspace_admins`, `application_business_owners`, `application_retirement_confirmations`, `handover_duties`, `service_account_duty_notices`,
     `transfer_reviews`, `transfer_review_items`, `request_finance_reviews`, `budget_information_requests`.
   - Cột không code nào dùng (ngoài các bảng trên): `budget_cycles.published_by_employee_id`, `.first_published_at`; `applications.business_owner_employee_id`,
     `.comm_person_to_person_messaging`, `.comm_calls_or_meetings`, `.comm_mailbox`, `.communication_note`; `device_stop_requests.invalid_note`;
     `subscription_renewals.business_owner_opinion`; `organization_change_announcements.announced_at`; `department_transfers.from_job_title_name`,
     `.to_job_title_name` (**kiểm kỹ**: DB VPS có giá trị ở cột snapshot? đọc trước khi xóa); `access_requests.many_paid_software`, `.many_paid_software_count`,
     `.many_paid_software_reason`, `.delegated_batch_id`; `access_request_lines.many_paid_software*` (3); `access_request_steps.no_independent_review`;
     `approval_records.term_confirmation_reason`; `access_request_assessments.proposed_business_owner_employee_id`, `.payment_frequency`, `.first_payment_on`;
     `request_supplements.before_expected_spend_on`, `.after_expected_spend_on`; `spend_decisions.override_reason`, `.override_years`.
   - Giá trị enum không dùng: `HandoverConfirmedRole.DESIGNATED_SUCCESSOR`, `HandoverValue.HANDED_OVER`/`HANDLED`, `TransferReviewDecision.NEEDS_NEW_TOOL`,
     `OffboardingRoleFlag.SUBSTITUTE_APPROVER`/`FALLBACK_APPROVER`, `BudgetInformationState.ANSWERED`, `BudgetInformationAnswer.WITHIN_LIMIT`/`OVER_LIMIT`,
     `BudgetInformationCloseReason.STEP_CLOSED`, `ApprovalDeciderRole.FALLBACK_APPROVER`, `PaymentFrequency.UPFRONT_ONCE`,
     `FinanceReviewOutcome.ASSESSED`/`BUDGET_REVISION_NEEDED`, `FinanceDirection.RECOMMEND_*` (3); enum chỉ phục vụ bảng bị xóa thì xóa cả kiểu.
   - Cột có giá trị trong DB (khác 0/null) ⟹ **dừng mục đó**, ghi `D-n cần Owner`.
   - Sau lượt 2: ERD Docs (Conceptual/Logical) sửa theo (điều phối).
5. 19 export trong vùng Đợt 1:

| Loại | Tên | Tệp |
| --- | --- | --- |
| DEAD | `LINE_DESCRIPTION_MAX` | `src/modules/budgets/budget/budget.policy.ts` |
| TEST-ONLY | `RunningUncommittedReader` | `src/modules/budgets/public/budgets-read.api.ts` |
| TEST-ONLY | `cycleAcceptsWork` | `src/modules/budgets/cycle/cycle.policy.ts` |
| TEST-ONLY | `totalOf` | `src/modules/budgets/budget/budget.policy.ts` |
| DEAD | `GraceWire` | `src/modules/personnel/transfer-grace/transfer-grace.dto.ts` |
| DEAD | `TransferPhaseWire` | `src/modules/personnel/transfer-grace/transfer-grace.dto.ts` |
| DEAD | `GroupCheckWire` | `src/modules/requests/group-request/group-request.dto.ts` |
| DEAD | `ReserveConfirmationResultWire` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `SubmitBatchBody` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `SubmitResultWire` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `isK1AnnualPlan` | `src/modules/requests/access-request/access-request.policy.ts` |
| DEAD | `routeRequest` | `src/modules/requests/access-request/routing.policy.ts` |
| TEST-ONLY | `hasGrantTask` | `src/modules/requests/group-request/group-withdrawal.policy.ts` |
| TEST-ONLY | `isOpenForLeaver` | `src/modules/requests/cancellation/cancellation.policy.ts` |
| TEST-ONLY | `lateGrantShare` | `src/modules/requests/grant/seat-release.policy.ts` |
| TEST-ONLY | `refusalsWithoutReason` | `src/modules/requests/group-request/group-line-decision.policy.ts` |
| TEST-ONLY | `revocationEndsOn` | `src/modules/requests/grant/seat-release.policy.ts` |
| DEAD | `MAX_SUBMIT_ATTACHMENT_IDS` | `src/modules/budgets/attachment/budget-attachment.policy.ts` |
| DEAD | `VALID_TRANSITIONS` | `src/modules/budgets/attachment/budget-attachment.policy.ts` |

## 5. Ví dụ kiểm (`VD-n`) — mỗi dòng ≥ 1 test, không sửa kỳ vọng

| VD | Đầu vào | Kết quả mong đợi |
| --- | --- | --- |
| VD-1 | `POST /budget-adjustments/{id}/decision` | `404` (route không còn); `openapi.json` không còn `budgetAdjustmentDecide` |
| VD-2 | `POST /budget-adjustments` với `kind: "SUPPLEMENT"` | `422 BUDGET_ADJUSTMENT.KIND_RETIRED` như cũ |
| VD-3 | `POST /budget-adjustments` kiểu `TRANSFER` hợp lệ | Như cũ (test hiện có của chuyển ngân sách xanh, không sửa kỳ vọng) |
| VD-4 | `GET /assignment-expiry-queue?debt=true` | `422 VALIDATION_ERROR` (schema query là `strictObject`; repo trả lỗi kiểm dữ liệu bằng 422) |
| VD-5 | `GET /assignment-expiry-queue` | Mỗi mục **không** có trường `debt`; các trường khác như cũ |
| VD-6 | `POST /app-users` có `loginEmail` | `422 VALIDATION_ERROR`; không có `loginEmail` ⟹ tạo như cũ (email đăng nhập = email công việc) |
| VD-7 | `GET /audit-actions` | Không còn 6 hành động X-2; `BUDGET_VERSION.APPROVED` vẫn còn |
| VD-8 | Kiểm danh mục thông báo (test policy có sẵn) | Không còn 15 loại X-1; 4 loại giữ vẫn còn; mọi loại còn lại vẫn có chữ vi/en |
| VD-10 | Typecheck sau khi xóa X-10, X-11 | Xanh; không còn import tới tệp/lớp đã xóa |
| VD-9 | Gate thông điệp (mỗi mã lỗi có câu, mỗi câu có mã) nếu có | Xanh sau khi bỏ X-3 |

Không có `MUT-n`: gói chỉ xóa, không thêm luật tiền/quyền. Bằng chứng thay thế: typecheck, lint, arch, rules, gates, openapi export, CI đầy đủ xanh.

## 6. Kiểm thử

`pnpm typecheck` → `pnpm lint` (tệp đã sửa) → `pnpm arch:check` → `pnpm rules:check` → `pnpm test:gates` → `pnpm openapi:export` + `git diff --stat
openapi.json` → `pnpm jest <spec đã sửa>`; CI đầy đủ + nightly trên GitHub sau commit cuối.

## 7. Việc đi kèm (điều phối)

Tài liệu API cho FE: route X-4 bỏ, `debt` bỏ, `loginEmail` bỏ, FE **ẩn** lựa chọn `OUT_OF_PROCESS` ở hàng đợi rà soát tài khoản (D12-31) và **ẩn** khối
`taxEstimate` ở màn thuê bao (D12-32). Docs: ghi SBF-07a, `COLLECTOR_UNLISTED`, hồ sơ thuế là "ngoài phạm vi bảo vệ, giữ để mở rộng". Xóa
`FLOWS-V4-REPORT.md`, sửa `docs/guides/quy-trinh-code-ai.md`. Kịch bản demo: không nói "phòng xác nhận ngân sách nhận" (D12-33).
