<!-- Bản ghép để kiểm định EGM 13/12/2026 từ D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/ (SPEC.md + PLAN.md + PROMPT-NEON.md + PROMPT-NEON-PHA-B.md). Nguồn sự thật là các tệp gốc. -->

# SPEC 2.0 — Dọn code thừa (BUG-11) — làm **trước** Đợt 1, một nhánh

> Viết 12/12/2026 (chat điều phối). Nguồn: [kiểm kê 0.3](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/dead-code-2026-12-12/INVENTORY.md), quyết định Owner D12-26 → D12-33
> ([DECISIONS](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-12/DECISIONS.md) mục 4). Đối chiếu `origin/dev` `751414312` + DB VPS (chỉ đọc) 12/12. **1.1:** thêm X-10, X-11 (lớp lỗi, tệp mồ côi) và lượt 2 tầng DB (D12-35 → D12-38). **2.0:** Owner đổi thứ tự (D12-39) — gói này code **trước**, Đợt 1 sau, nên **gộp lượt 1 và lượt 2 vào một gói**, bỏ vùng cấm; cột chết xóa **2 bước** (D12-40), hai cột có giá trị mặc định xử lý theo D12-41. **Mọi mục xóa đều đã
> được Owner duyệt**; không có lựa chọn nào do điều phối tự quyết.

## 1. Mục tiêu

Xóa code và đối tượng DB không còn luồng nào chạy tới, để `src` và schema gọn, không còn code chết — **không đổi hành vi nghiệp vụ đang chạy** (trừ các
thay đổi contract Owner đã duyệt ở §3). Gói làm **trước** Đợt 1 (`feat/d1-so-lieu` tách từ `dev` **sau** khi gói này merge), nên không có vùng cấm.
Gồm **pha A** (nhánh `chore/don-code`, một PR) và **pha B** (PR nhỏ sau khi pha A đã deploy lên VPS: xóa cột — §4.4).

## 2. Giữ — tuyệt đối không xóa, không sửa (D12-9, D12-10)

- SBF-07a hồ sơ ngoài quy trình: `src/modules/usage/vendor-account-review*/**`, bảng `out_of_process_cases`, lựa chọn `OUT_OF_PROCESS`, phần hóa đơn
  của hồ sơ trong `budgets/invoice`, ô dashboard IT.
- Nguồn Shadow IT `COLLECTOR_UNLISTED` (intake, nhãn thông báo, fixture `unlistedTools`).
- Hồ sơ thuế nhà cung cấp: `src/modules/finance/tax-profile/**`, `catalog/vendor/vendor-tax.service.ts`, khối `taxEstimate` của thuê bao.
- 4 loại thông báo chờ kiểm luật (D12-26): `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`, `HANDOVER_CONFIRMATION_DUE`,
  `HANDOVER_CONFIRMATION_OVERDUE`.
- Hành động audit còn dòng trong DB: `BUDGET_VERSION.APPROVED`, `BUDGET_VERSION.CHANGES_REQUESTED` (đọc nhật ký cũ).

## 3. Xóa ở pha A — phần code (Owner duyệt)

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
| X-10 | 3 lớp lỗi không bao giờ được ném: `LicenseLotFixedError` (`catalog/license-lot/license-lot.errors.ts`), `RevocationHookRefusedError` (`licensing/public/licensing.errors.ts`), `ReportingCurrencyNotSupportedError` (`src/core/money/money.errors.ts`, chỉ test dùng — xóa cả test) + ví dụ OpenAPI/câu thông báo/nhánh `http-errors` chỉ chúng dùng | các tệp nêu | Bớt mã lỗi chưa bao giờ trả ra | D12-36 |
| X-11 | 2 tệp không ai import: `ai-assist/invocation/invocation-error-codes.types.ts`, `budgets/seat-month/seat-month-pool.policy.ts` (+ spec của nó) | các tệp nêu | Không | D12-36 |
| X-9 | 65 export (gồm 19 export trước là "lượt 2") không nơi nào trong `src` dùng (`DEAD`) hoặc chỉ test dùng (`TEST-ONLY`) ngoài vùng Đợt 1 — bảng §3.1 | nhiều module | Không (nội bộ) | D12-29 |

Lưu ý X-4: ADR/quy ước có thể yêu cầu route nghỉ trả `410` thay vì xóa — nếu gate (`test:gates`, manifest ví dụ OpenAPI) bắt buộc giữ, **dừng**, ghi
`D-n cần Owner`, không tự giữ route.

### 3.1. Bảng export (X-9)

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

## 4. Pha A — phần còn lại và tầng DB (Owner duyệt)

| Mã | Xóa | Nơi | Quyết định |
| --- | --- | --- | --- |
| X-12 | Trạng thái ma `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` của `AccessRequestState`: hàm đổi tên cũ ⟹ mới (`access-request.policy.ts:39-41`) + bỏ 2 giá trị enum (migration tạo lại kiểu, §4.2) | `requests/access-request/*`, `prisma/models/requests.prisma` | D12-29 |
| X-13 | Lớp lỗi `GroupRequestLineNotFoundError` (không bao giờ ném) + ví dụ/câu thông báo chỉ nó dùng | `requests/group-request/*` | D12-36 |
| X-14 | 4 tham số vận hành không code nào đọc: `ACTIVITY_WINDOW_MINUTES`, `FORECAST_ERROR_THRESHOLD_PERCENT`, `INVITATION_REMINDER_DAYS`, `INVITATION_WITHDRAW_DAYS` (+ dòng giá trị đã lưu của chúng nếu bảng tham số giữ theo khóa — kiểm repo `operating-parameters`) | `operating-parameters/*` | D12-36, D12-37 |
| X-15 | 14 bảng chết (§4.1) + trường quan hệ Prisma trỏ tới chúng + kiểu enum chỉ chúng dùng | `prisma/models/*`, migration | D12-35 |
| X-16 | Giá trị enum chết trên kiểu còn dùng (§4.2) | `prisma/models/*`, migration | D12-35 |
| X-17 | Cột chết trên bảng còn dùng: **pha A** chỉ đánh dấu `@ignore` trong Prisma (client không đọc/ghi nữa, DB giữ cột); **pha B** mới `DROP COLUMN` (§4.3, §4.4) | `prisma/models/*` | D12-40, D12-41 |

### 4.1. Bảng xóa (pha A, mỗi nhóm luồng một migration)

VPS 12/12: mọi bảng **0 dòng**; không code nào trong `src` (kể cả SQL thô) đọc/ghi. Bản đang chạy không đọc chúng ⟹ quay về bản trước vẫn an toàn.

| Migration | Bảng | Kiểu enum chỉ chúng dùng (xóa cùng) |
| --- | --- | --- |
| `…_budgets_drop_proposal_lines` | `budget_proposal_lines`, `budget_version_lines`, `budget_version_line_changes`, `budget_department_ceilings` | `BudgetRepeatCycle` nếu chỉ các bảng này dùng |
| `…_catalog_drop_business_owner` | `application_business_owners`, `application_retirement_confirmations`, `plan_term_opinions`, `plan_workspace_admins` | kiểm |
| `…_licensing_drop_handover_duties` | `handover_duties`, `service_account_duty_notices` | `HandoverConfirmedRole`, `HandoverValue`, `HandoverConfirmerRole` nếu chỉ chúng dùng |
| `…_personnel_drop_transfer_reviews` | `transfer_reviews`, `transfer_review_items` | `TransferReviewDecision` nếu chỉ chúng dùng |
| `…_requests_drop_finance_review` | `request_finance_reviews`, `budget_information_requests` | `FinanceReviewOutcome`, `FinanceDirection`, `BudgetInformationState`, `BudgetInformationAnswer`, `BudgetInformationCloseReason` nếu chỉ chúng dùng |

Mỗi migration **tự từ chối trước khi xóa** theo quy ước repo (`docs/guides/containers.md` mục "Releasing the removal…"): còn dòng nào ⟹ `RAISE EXCEPTION`
mã `P0001`, nêu bảng và số dòng; không xóa dữ liệu. Xóa kèm trigger/hàm/chỉ mục/khóa ngoại của bảng; khóa ngoại từ bảng khác trỏ tới thì xóa ràng buộc đó
trước. Không `down` (`DB-05`).

### 4.2. Giá trị enum xóa (pha A)

`AccessRequestState.AWAITING_FINANCE_REVIEW`, `.AWAITING_BUDGET`; `OffboardingRoleFlag.SUBSTITUTE_APPROVER`, `.FALLBACK_APPROVER`;
`ApprovalDeciderRole.FALLBACK_APPROVER` (giá trị trên kiểu enum của bảng bị xóa thì đi cùng §4.1). PostgreSQL không xóa được một giá trị enum: migration
đổi tên kiểu cũ, tạo kiểu mới không có giá trị đó, `ALTER COLUMN … TYPE … USING col::text::<kiểu mới>` cho **mọi** cột dùng kiểu (kể cả mảng, view, hàm,
`CHECK`, giá trị mặc định), rồi xóa kiểu cũ. Còn dòng mang giá trị bị xóa ⟹ `P0001`. Bản đang chạy không ghi các giá trị này ⟹ quay về vẫn an toàn.
`PaymentFrequency.UPFRONT_ONCE`: kiểu chỉ cột chết `access_request_assessments.payment_frequency` dùng ⟹ để **pha B** xóa cả cột và kiểu.

### 4.3. Cột chết — pha A đánh dấu `@ignore`

Pha A thêm `@ignore` cho từng cột dưới đây trong `prisma/models/*` (không migration — schema vẫn khớp DB, CI drift xanh), xóa mọi tham chiếu còn sót
(không có theo kiểm kê). Bản pha A deploy xong là bản đầu tiên **không** đọc các cột này.

`budget_cycles.published_by_employee_id`, `.first_published_at`; `applications.business_owner_employee_id`, `.comm_person_to_person_messaging`,
`.comm_calls_or_meetings`, `.comm_mailbox`, `.communication_note`; `device_stop_requests.invalid_note`; `subscription_renewals.business_owner_opinion`;
`organization_change_announcements.announced_at` (D12-41: giá trị chỉ là mặc định `now()`, `created_at` đã giữ thời điểm); `department_transfers.from_job_title_name`,
`.to_job_title_name`; `access_requests.many_paid_software`, `.many_paid_software_count`, `.many_paid_software_reason`, `.delegated_batch_id`;
`access_request_lines.many_paid_software`, `.many_paid_software_count`, `.many_paid_software_reason`; `access_request_steps.no_independent_review`;
`approval_records.term_confirmation_reason`; `access_request_assessments.proposed_business_owner_employee_id`, `.payment_frequency`, `.first_payment_on`;
`request_supplements.before_expected_spend_on`, `.after_expected_spend_on`; `spend_decisions.override_reason`, `.override_years`.

Cột có `NOT NULL` không mặc định ⟹ `@ignore` làm Prisma không ghi được dòng mới ⟹ **dừng cột đó**, ghi `D-n cần Owner` (không tự thêm mặc định).

### 4.4. Pha B — xóa cột (PR riêng, chỉ sau khi pha A đã deploy lên VPS)

Một migration `…_drop_dead_columns`: với mỗi cột §4.3, **từ chối** (`P0001`) nếu có dữ liệu thật — giá trị không null, trừ `override_years = '{}'` (mảng rỗng)
và `announced_at` (mặc định `now()`, D12-41) —, rồi `DROP COLUMN` (kèm chỉ mục/khóa ngoại/`CHECK` của cột) và xóa field khỏi Prisma; xóa kiểu
`PaymentFrequency`. Điều kiện deploy: bản đang chạy là pha A hoặc mới hơn (ghi trong mô tả PR và `docs/guides/containers.md` như mục project/approval-role).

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
| VD-11 | Chạy toàn bộ migration trên DB rỗng (CI job `quality`) | Xanh, không drift giữa Prisma và migration |
| VD-12 | DB có 1 dòng trong `transfer_reviews` (test tích hợp migration, mẫu test migration có sẵn) rồi chạy migration xóa bảng | `P0001`, nêu bảng; bảng còn nguyên |
| VD-13 | DB có 1 `access_requests` ở `AWAITING_BUDGET` rồi chạy migration enum | `P0001`; kiểu enum giữ nguyên |
| VD-14 | `GET /operating-parameters` | Không còn 4 tham số X-14 |
| VD-15 | Typecheck pha A | Không type Prisma nào còn trường của cột `@ignore` hay bảng đã xóa |
| VD-16 | Pha B trên DB có `spend_decisions.override_reason` khác null | `P0001`; cột còn nguyên. `override_years = '{}'` và `announced_at` có giá trị ⟹ không chặn |
| VD-9 | Gate thông điệp (mỗi mã lỗi có câu, mỗi câu có mã) nếu có | Xanh sau khi bỏ X-3 |

Không có `MUT-n`: gói chỉ xóa, không thêm luật tiền/quyền (chặn `P0001` của migration kiểm bằng VD-12, VD-13, VD-16). Bằng chứng thay thế: typecheck, lint, arch, rules, gates, openapi export, CI đầy đủ xanh.

## 6. Kiểm thử

`pnpm prisma:validate` → `pnpm typecheck` → `pnpm lint` (tệp đã sửa) → `pnpm arch:check` → `pnpm rules:check` → `pnpm test:gates` → `pnpm openapi:export` + `git diff --stat
openapi.json` → `pnpm jest <spec đã sửa>`; CI đầy đủ + nightly trên GitHub sau commit cuối.

## 7. Việc đi kèm (điều phối)

Tài liệu API cho FE: route X-4 bỏ, `debt` bỏ, `loginEmail` bỏ, FE **ẩn** lựa chọn `OUT_OF_PROCESS` ở hàng đợi rà soát tài khoản (D12-31) và **ẩn** khối
`taxEstimate` ở màn thuê bao (D12-32). Docs: ghi SBF-07a, `COLLECTOR_UNLISTED`, hồ sơ thuế là "ngoài phạm vi bảo vệ, giữ để mở rộng". Xóa
`FLOWS-V4-REPORT.md`, sửa `docs/guides/quy-trinh-code-ai.md`. Kịch bản demo: không nói "phòng xác nhận ngân sách nhận" (D12-33).

## Implementation Plan

> Phần dưới là PLAN.md và prompt giao coder của gói, ghép nguyên văn (tiêu đề hạ cấp).

### PLAN 2.0 — Dọn code thừa (làm trước Đợt 1)

> Theo [SPEC 2.0](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md). **Pha A:** một nhánh `chore/don-code` từ `origin/dev`, một chat Neon, làm **tuần tự**. **Pha B:** nhánh `chore/don-code-drop-columns`
> từ `dev` **sau khi** pha A đã merge **và deploy lên VPS** (prompt riêng `PROMPT-NEON-PHA-B.md`). Đợt 1 (`feat/d1-so-lieu`) tách từ `dev` sau khi pha A merge.
> Mỗi task: xóa ⟹ tự đọc diff ⟹ kiểm nhanh ⟹ commit (message liệt kê thứ đã xóa) ⟹ một dòng `PROGRESS.md`.

| Task | Mã SPEC | Việc | VD |
| --- | --- | --- | --- |
| R1 | X-3 | 7 câu thông báo lỗi | VD-9 |
| R2 | X-2 | 6 hành động audit | VD-7 |
| R3 | X-1 | 15 loại thông báo | VD-8 |
| R4 | X-4, X-5 | Route duyệt điều chỉnh + nhánh 3 kiểu đã nghỉ | VD-1 → VD-3 |
| R5 | X-6 | Nợ 7 ngày của hàng hết hạn | VD-4, VD-5 |
| R6 | X-7, X-8 | `loginEmail`, `RE_EXECUTION` | VD-6 |
| R7 | X-10, X-11, X-13 | 4 lớp lỗi, 2 tệp mồ côi | VD-10 |
| R8 | X-14 | 4 tham số vận hành | VD-14 |
| R9 | X-9 | 65 export (đọc từng `TEST-ONLY`) | — |
| R10 | X-12, X-16 | Trạng thái ma + migration giá trị enum (§4.2) | VD-13, VD-11 |
| R11 | X-15 | 5 migration xóa 14 bảng (§4.1) | VD-12, VD-11 |
| R12 | X-17 pha A | `@ignore` các cột chết (§4.3) | VD-15 |
| R13 | §6 | `openapi:export`, push, CI đầy đủ + nightly, báo cáo | — |

Pha B (sau deploy pha A): B1 migration `…_drop_dead_columns` + bỏ field + kiểu `PaymentFrequency` (VD-16, VD-11); B2 CI, báo cáo.

### Prompt giao coder — PROMPT-NEON.md

### PROMPT cho Neon — dọn code thừa pha A `chore/don-code` (SPEC 2.0, PLAN 2.0)

Bạn xóa code và đối tượng DB không còn luồng nào chạy tới trong BE SaaS-Sentry. Gói này làm **trước** Đợt 1 (chưa ai sửa song song). Pha B (xóa cột)
**không** thuộc prompt này.

#### Đọc trước

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — **SPEC 2.0** (§2 giữ, §3 xóa code, §4 tầng DB pha A, §5 `VD-n`). Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. `…/don-code-2026-12-12/PLAN.md` — **PLAN 2.0** (13 task R1 → R13).
3. `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md`.

#### Nhánh

`git fetch origin && git switch -c chore/don-code origin/dev` trong checkout BE của bạn hoặc một worktree riêng; **không** dùng `coord-1204`. Không agent con, không chạy song song trong chat này.

#### Skill (đọc `SKILL.md` trước khi dùng)

`superpowers:executing-plans` (từng task), skill repo `create-migration` (R10, R11: **viết SQL tay** theo quy ước, không `db:migrate:dev`, kiểm bằng `pnpm prisma:validate` + typecheck; drift ở CI `quality`), agent `prisma-migration-reviewer` tự soát migration trước khi commit, `agent-skills:deprecation-and-migration` (gỡ route/trường có người dùng), `agent-skills:code-simplification`
(xóa không đổi hành vi), skill repo `be-quick-check`, `superpowers:verification-before-completion` trước khi báo xong.

#### LUẬT CỨNG

1. **Chỉ xóa đúng các mục SPEC §3 và §4 (pha A).** Thấy thêm code chết ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, **không** xóa.
2. **Không chạm** §2 (giữ). Không `DROP COLUMN` ở pha A (chỉ `@ignore`, SPEC §4.3).
3. Không đổi hành vi nghiệp vụ còn chạy. Test cũ của hành vi còn chạy **không sửa kỳ vọng**; chỉ xóa test chỉ khóa thứ đã xóa (ghi tên test trong commit).
4. `TEST-ONLY` (X-9): đọc từng hàm; chỉ xóa khi chắc là luật cũ còn sót (không luồng sản phẩm nào gọi, luật hiện hành không cần); còn lại giữ, ghi `D-n`.
5. **Mỗi `VD-n` thành ≥ 1 test**, không sửa kỳ vọng để xanh — lệch ⟹ dừng, báo.
6. Migration: chỉ những cái SPEC §4.1, §4.2; mỗi migration **tự từ chối** (`P0001`) khi còn dữ liệu, không xóa dữ liệu, không `down`; không sửa migration đã merge (`DB-15`). Cột/bảng/giá trị enum còn dữ liệu hoặc còn tham chiếu (view, trigger, hàm, `CHECK`, khóa ngoại) mà SPEC chưa nói ⟹ dừng mục đó, ghi `D-n`.
7. Kiểm nhanh theo SPEC §6; **không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy.
8. Push **chỉ** `chore/don-code`; CI đầy đủ `gh workflow run ci.yml --ref chore/don-code` sau commit cuối, nightly với SHA đủ 40 ký tự. **Không** mở PR,
   không push/merge `dev`/`main`.
9. Không in/ghi secret; không đọc `.env`. Kill tiến trình theo PID.
10. Chạy qua đêm: cần chọn ⟹ chọn an toàn nhất (giữ code/đối tượng DB), ghi `OVERNIGHT-DECISIONS.md`. Chỉ dừng khi: phải xóa thứ ngoài SPEC, lệch `VD-n`, migration gặp dữ liệu thật.
11. Phiên bản **SPEC 2.0 / PLAN 2.0 / PROMPT 2.0**. Commit bằng identity của bạn, không dòng attribution AI; message `refactor(…)`/`chore(…)`.
12. SOLID cho API: không gộp/nhồi route khi xóa.

#### Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS.md` (trên nhánh của bạn): mỗi task một dòng (commit, thứ đã xóa, lệnh đã chạy, kết quả), danh sách
`D-n cần Owner`, link run CI + nightly. Báo ngắn vào `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không tuyên bố xanh khi chưa có run CI sau commit cuối.

### Prompt giao coder — PROMPT-NEON-PHA-B.md

### PROMPT cho Neon — dọn code thừa pha B: xóa cột chết `chore/don-code-drop-columns` (SPEC 2.0 §4.4)

**Chỉ bắt đầu khi** pha A (`chore/don-code`) đã merge vào `dev` **và** bản chứa pha A đã deploy lên VPS (Owner xác nhận). Bản đang chạy phải là pha A hoặc mới
hơn — bản cũ hơn còn đọc các cột này và sẽ lỗi sau migration.

#### Đọc trước

`D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` (**SPEC 2.0**, §4.3 danh sách cột, §4.4 pha B, VD-11, VD-16); `docs/guides/containers.md`
mục "Releasing the removal of the approval roles…" (mẫu migration tự từ chối); `AGENTS.md`, `CONTRIBUTING.md`.

#### Nhánh và skill

`git fetch origin && git switch -c chore/don-code-drop-columns origin/dev`; không dùng `coord-1204`. Skill: repo `create-migration` (SQL tay), agent
`prisma-migration-reviewer`, `superpowers:test-driven-development` (VD-16 trước), `superpowers:verification-before-completion`.

#### Việc

1. Một migration `…_drop_dead_columns`: với mỗi cột SPEC §4.3, `RAISE EXCEPTION … USING ERRCODE = 'P0001'` nếu có dữ liệu thật (giá trị không null; ngoại lệ:
   `spend_decisions.override_years = '{}'` và `organization_change_announcements.announced_at` không tính là dữ liệu — D12-41), nêu bảng/cột/số dòng; rồi
   `DROP COLUMN` kèm chỉ mục, khóa ngoại, `CHECK`, mặc định của cột; xóa kiểu `PaymentFrequency`.
2. Xóa các field `@ignore` tương ứng khỏi `prisma/models/*`.
3. Test VD-16 (mẫu test migration có sẵn trong `test/integration/`), VD-11 (CI `quality`).
4. Thêm mục ngắn vào `docs/guides/containers.md`: điều kiện deploy (bản đang chạy là pha A trở lên), đường quay về, migration tự từ chối.

#### LUẬT CỨNG

Không xóa cột nào ngoài §4.3; gặp dữ liệu thật ⟹ dừng, ghi `D-n cần Owner`. Không sửa migration đã merge. Kiểm nhanh: `pnpm prisma:validate` →
`pnpm typecheck` → `pnpm lint` (tệp đã sửa) → `pnpm rules:check` → `pnpm test:gates`. Không chạy `test:integration`/Docker trên máy. Push chỉ nhánh này,
CI đầy đủ sau commit cuối, không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI. Báo cáo `PROGRESS-PHA-B.md` + một dòng
`D:/FPT/FALL2026/NOTE MD/logs.txt`.
