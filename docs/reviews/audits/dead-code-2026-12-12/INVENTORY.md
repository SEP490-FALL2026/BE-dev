# Kiểm kê code thừa — bản 0.4 (12/12/2026, xong lượt kiểm kê; gói code: `../../packages/don-code-2026-12-12/`)

> Chỉ đọc. Đối chiếu `origin/dev` `751414312` và DB VPS (chỉ đọc, 12/12). Nhãn theo luật Prompt 4+6: `HIỆN TẠI` (luồng hiện hành sinh ra được) /
> `DỮ LIỆU CŨ` (chỉ bản ghi cũ hoặc seed) / `LÝ THUYẾT` (không đường nào sinh ra). **Chưa có mục nào được duyệt xóa** — Owner chọn ở bước 2 của
> [PLAN](PLAN.md). Mục giữ theo D12-9 không nằm trong danh sách xóa.

## 0. Tiến độ

| Lượt quét | Phạm vi | Trạng thái |
| --- | --- | --- |
| Q1 — loại thông báo không có nơi phát | toàn `src` (167 loại) | xong |
| Q2 — hành động audit không có nơi ghi | toàn `src` (409 hành động) | xong |
| Q3 — câu thông báo lỗi không có mã nào dùng | `src/app/messages` (281 khóa) | xong |
| Q4 — route/field "đã nghỉ" | mọi controller/DTO có `deprecated` | xong |
| Q5 — trạng thái/kiểu ma (enum còn trong DB, không còn luồng sinh) | requests, budgets, licensing | xong một phần |
| Q6a — export không ai dùng / chỉ test dùng, từng module (20) | toàn `src/modules` | xong (§1b) |
| Q6b — mỗi route/job còn trong phạm vi nghiệp vụ không | 507 route (theo `docs/generated/routes.md`), 31 job | xong — không họ route/job nào thuộc luồng đã bỏ; route nghỉ duy nhất là K-5 |
| Q8 — tầng DB: bảng/cột/giá trị enum không code nào dùng | 20 tệp `prisma/models` + VPS | xong — 14 bảng (0 dòng), ~30 cột, ~17 giá trị enum ⟹ gói dọn code lượt 2 (D12-35) |
| Q9 — lớp lỗi không ném, tệp không ai import, tham số không ai đọc | `src` | xong — 4 lớp lỗi, 2 tệp, 4 tham số (D12-36, D12-37) |
| Q10 — đọc từng dòng (nhánh không tới được trong hàm còn dùng) | toàn `src` | **không thuộc gói này** — review Prompt 4 ở chat khác (D12-38) |
| Q7 — luồng giữ: ảnh hưởng khi seed không sinh dữ liệu | SBF-07a, `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp | xong (§2) |

## 1. Ứng viên đã verify

| # | Ứng viên | Bằng chứng | Nhãn | Đề xuất (chờ Owner) |
| --- | --- | --- | --- | --- |
| K-1 | 19 loại thông báo không có nơi phát: `FINANCE_QUESTION_REMINDER`, `TRANSFER_REVIEW_DUE`, `REQUEST_FINANCE_REVIEW_OPENED`, `REQUEST_RETURNED_BY_FINANCE`, `REQUEST_AWAITING_BUDGET`, `REQUEST_BUDGET_VERSION_ENDED`, `BUDGET_DEPARTMENT_CEILING_PUBLISHED`, `IDLE_SEAT_COST_RATIO_HIGH`, `LICENSE_LOT_IDLE_COST_HIGH`, `BUDGET_ADJUSTMENT_REQUESTED`, `BUDGET_ADJUSTMENT_DECIDED`, `HANDOVER_CONFIRMATION_DUE`, `HANDOVER_CONFIRMATION_OVERDUE`, `SERVICE_ACCOUNT_RESPONSIBLE_DUE`, `SERVICE_ACCOUNT_RESPONSIBLE_OVERDUE`, `SUBSCRIPTION_RENEWAL_PROPOSED`, `SUBSCRIPTION_RENEWAL_DECIDED`, `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM` | Chỉ có ở `notifications.types.ts`, `inbox.policy.ts`, `notification-text/*`; không tệp nào khác nhắc tên; VPS `in_app_notifications`: **0 dòng** mỗi loại | `LÝ THUYẾT` | Xóa khỏi danh mục loại, chữ, tham số. **Kiểm thêm trước khi xóa:** `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`, `HANDOVER_CONFIRMATION_*` có thể là **luồng thiếu code** (luật có, chưa phát) chứ không phải thừa — hỏi Owner từng loại |
| K-2 | 6 hành động audit không có nơi ghi, 0 dòng VPS: `APP_USER.PASSWORD_CHANGED`, `APP_USER.PASSWORD_RESET`, `BUDGET_ADJUSTMENT.APPROVED/PENDING/REJECTED`, `PURCHASE_INVOICE.SIGNING_CODE_REJECTED` | `audit-action-catalog-*.types.ts`; không nơi ghi | `LÝ THUYẾT` | `BUDGET_ADJUSTMENT.*` 3 mục: xóa. **`APP_USER.PASSWORD_CHANGED`/`PASSWORD_RESET`: có thể là lỗ hổng** — `password-change.service.ts` và `password-reset-redemption.service.ts` **không ghi audit** khi đổi/đặt lại mật khẩu (chỉ ghi lúc *xin* đặt lại). Hỏi Owner: thêm ghi audit hay xóa mục |
| K-3 | (giữ) `BUDGET_VERSION.APPROVED` (5 dòng VPS), `BUDGET_VERSION.CHANGES_REQUESTED` (1 dòng) | Không còn nơi ghi nhưng DB có dòng; chú thích ghi "kept to read the trail of before" | `DỮ LIỆU CŨ` | Giữ (để đọc nhật ký cũ) |
| K-4 | 7 câu thông báo lỗi không mã nào dùng: `AI.NO_ASSIGNED_STEPS`, `SPEND.SUPPLEMENT_NOT_IN_QUEUE`, `SPEND.SUPPLEMENT_NOT_PRICED`, `SPEND.SUPPLEMENT_NO_CHANGE`, `SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE`, `SPEND.SUPPLEMENT_TERM_NOT_ASKED`, `SPEND.SUPPLEMENT_TERM_NOT_REDUCED` | Không chuỗi nào trong `src` (ngoài `src/app/messages`) chứa mã hoặc đuôi mã | `LÝ THUYẾT` | Xóa |
| K-5 | Route `POST /budget-adjustments/{id}/decision` (`budgetAdjustmentDecide`, `deprecated`) — luôn trả `409 DECISION_RETIRED`; lỗi `BudgetAdjustmentDecisionRetiredError`, `budget-adjustment-decision.service.ts` | `budget-adjustment.controller.ts:217-250` | `LÝ THUYẾT` (route chỉ để từ chối) | Xóa route + service + lỗi + ví dụ; FE không gọi (cần xác nhận FE) |
| K-6 | Kiểu điều chỉnh đã nghỉ `SUPPLEMENT`, `RETURN`, `CEILING_REDUCTION`: còn nhánh áp tiền (`budget-adjustment-apply.service.ts:44,72`), policy (`budget-adjustment.policy.ts:19-20,72`), enum DTO | VPS `budget_adjustments`: chỉ `TRANSFER` (5 dòng) | `LÝ THUYẾT` | Xóa nhánh áp tiền và policy; giữ từ chối `KIND_RETIRED` trên DTO **hoặc** bỏ khỏi enum (Owner chọn); enum DB đổi cần migration (tách riêng) |
| K-7 | Trạng thái Request `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` (`QĐ-97c`) | Còn trong enum DB và hàm đổi tên cũ ⟹ mới (`access-request.policy.ts:39-41`); VPS **0 dòng** | `DỮ LIỆU CŨ` (không còn dòng) | Xóa hàm đổi tên + bỏ giá trị enum (migration tạo lại kiểu enum — tách riêng, Owner duyệt) |
| K-8 | `RE_EXECUTION` (nguồn thu hồi) | Chỉ còn trong danh sách kiểu `licensing/public/licensing.types.ts:299`; SBF-08 thực thi lại đã bỏ phạm vi | `LÝ THUYẾT` (cần kiểm enum DB) | Xóa khỏi kiểu; enum DB kiểm ở Q6 |
| K-9 | Mục nợ 7 ngày `DEBT_AFTER_DAYS` (`QĐ-121m` bỏ luật) | `expiry.policy.ts:6,29` `isDebt`; còn dùng ở `expiry-queue.service.ts:68,171` (tham số lọc `debt` và trường `debt` trong phản hồi) | `HIỆN TẠI` nhưng trái luật hiện hành | Xóa luật + tham số `debt` + trường `debt` (đổi contract FE) — = SD-22 / BL-#50 |
| K-10 | `FLOWS-V4-REPORT.md` ở gốc BE; `docs/guides/quy-trinh-code-ai.md` còn ghi Sonnet/Gemini code | Tài liệu | — | Điều phối sửa (không cần Neon) |
| K-11 | Trường `loginEmail` khi tạo tài khoản (`account-management.dto.ts:16-20`) ghi "Deprecated, to be removed" | Gửi thì phải bằng email công việc, không gửi vẫn chạy | `HIỆN TẠI` (FE cũ có thể còn gửi) | Xóa trường (đổi contract FE: gửi sẽ thành 400) hoặc giữ — Owner chọn |

## 1b. Export khai báo mà không nơi nào trong `src` dùng (Q6a)

Cách quét: tên được `export` chỉ xuất hiện đúng một lần trong toàn `src` (chính chỗ khai báo). `DEAD` = test cũng không dùng; `TEST-ONLY` = chỉ test dùng (code sản phẩm không gọi — loại "test-only wiring" của Prompt 4+6, phải đọc từng mục: có thể là luật cũ còn sót, hoặc hàm kiểm thử có chủ ý).

Đáng chú ý: `confirmationRefusalOf`, `verifyConfirmationCode`, `CONFIRMATION_CODE_MAX_ATTEMPTS`, `resendWaitSeconds` (policy OTP cũ còn sót sau gói OTP → Redis); `routeRequest` (định tuyến Request cũ); `isOpenForLeaver`, `plansLeftWithoutAdmin`, `canTakeOver` (luật chỉ test gọi).

| Loại | Tên | Tệp |
| --- | --- | --- |
| DEAD | `AI_CONTRACT_VERSION_V2` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| DEAD | `InvocationErrorCode` | `src/modules/ai-assist/invocation/invocation-error-codes.types.ts` |
| DEAD | `InvoiceTaxLineV2` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| DEAD | `PrefillReview` | `src/modules/ai-assist/invoice-reading/prefill/invoice-prefill.types.ts` |
| DEAD | `RUN_STUCK_AFTER_MS` | `src/modules/ai-assist/invocation/invocation-error-codes.types.ts` |
| DEAD | `LINE_DESCRIPTION_MAX` | `src/modules/budgets/budget/budget.policy.ts` |
| DEAD | `MAX_SUBMIT_ATTACHMENT_IDS` | `src/modules/budgets/attachment/budget-attachment.policy.ts` |
| DEAD | `VALID_TRANSITIONS` | `src/modules/budgets/attachment/budget-attachment.policy.ts` |
| DEAD | `DEFAULT_GROUP_KEY` | `src/modules/catalog/functional-group/functional-group-standard.policy.ts` |
| DEAD | `VendorMatchMethod` | `src/modules/catalog/vendor-dictionary/vendor-matcher.policy.ts` |
| DEAD | `WorkspaceAdminFlag` | `src/modules/catalog/workspace/workspace.types.ts` |
| DEAD | `seatPurchasePeriodCutoff` | `src/modules/catalog/subscription-line/purchase/seat-purchase.policy.ts` |
| DEAD | `CONFIRMATION_CODE_MAX_ATTEMPTS` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `confirmationRefusalOf` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `resendWaitSeconds` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| DEAD | `StockSummaryItemWire` | `src/modules/licensing/stock-summary/stock-summary.dto.ts` |
| DEAD | `GhostSeatG1Evidence` | `src/modules/optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| DEAD | `GhostSeatG2Evidence` | `src/modules/optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| DEAD | `GraceWire` | `src/modules/personnel/transfer-grace/transfer-grace.dto.ts` |
| DEAD | `OffboardingRevocationsOpenedWire` | `src/modules/personnel/offboarding/offboarding.dto.ts` |
| DEAD | `TransferPhaseWire` | `src/modules/personnel/transfer-grace/transfer-grace.dto.ts` |
| DEAD | `isBasisNote` | `src/modules/personnel/public/super-admin-event.types.ts` |
| DEAD | `optionalGroundsBodySchema` | `src/modules/personnel/personnel-grounds.dto.ts` |
| DEAD | `GroupCheckWire` | `src/modules/requests/group-request/group-request.dto.ts` |
| DEAD | `MyRequestPageWire` | `src/modules/requests/my-requests/my-requests.dto.ts` |
| DEAD | `OVERSIGHT_ROLES` | `src/modules/requests/request-history/request-history.types.ts` |
| DEAD | `ReserveConfirmationResultWire` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `SpendDecisionBody` | `src/modules/requests/spend-approval-view/spend-approval.dto.ts` |
| DEAD | `SubmitBatchBody` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `SubmitResultWire` | `src/modules/requests/spend/spend-submission.dto.ts` |
| DEAD | `TicketItemRefusalWire` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| DEAD | `TicketRefWire` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| DEAD | `TicketWithdrawBody` | `src/modules/requests/request-ticket/request-ticket.dto.ts` |
| DEAD | `isK1AnnualPlan` | `src/modules/requests/access-request/access-request.policy.ts` |
| DEAD | `routeRequest` | `src/modules/requests/access-request/routing.policy.ts` |
| DEAD | `IdentifierRef` | `src/modules/usage/vendor-import/vendor-import.types.ts` |
| TEST-ONLY | `aiServiceErrorV2Schema` | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` |
| TEST-ONLY | `DYNAMIC_ACTION_FAMILIES` | `src/modules/audit/action-catalog/audit-action-catalog.policy.ts` |
| TEST-ONLY | `RunningUncommittedReader` | `src/modules/budgets/public/budgets-read.api.ts` |
| TEST-ONLY | `applyToMonth` | `src/modules/budgets/commitment/month/commitment-month.policy.ts` |
| TEST-ONLY | `cycleAcceptsWork` | `src/modules/budgets/cycle/cycle.policy.ts` |
| TEST-ONLY | `daysPaidOf` | `src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts` |
| TEST-ONLY | `isPoolOverReserve` | `src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts` |
| TEST-ONLY | `runningUncommittedByCostCenter` | `src/modules/budgets/running-uncommitted/running-uncommitted.policy.ts` |
| TEST-ONLY | `totalOf` | `src/modules/budgets/budget/budget.policy.ts` |
| TEST-ONLY | `liveIdsByPlan` | `src/modules/catalog/subscription/pool/subscription-pool.policy.ts` |
| TEST-ONLY | `liveSiblingsOf` | `src/modules/catalog/subscription/pool/subscription-pool.policy.ts` |
| TEST-ONLY | `systemKeyOfStandardName` | `src/modules/catalog/functional-group/functional-group-standard.policy.ts` |
| TEST-ONLY | `verifyConfirmationCode` | `src/modules/identity-access/confirmation/confirmation-code.policy.ts` |
| TEST-ONLY | `reminderDayOf` | `src/modules/licensing/expiry/expiry.policy.ts` |
| TEST-ONLY | `revocationOpensOn` | `src/modules/licensing/expiry/expiry.policy.ts` |
| TEST-ONLY | `usableOrNull` | `src/modules/licensing/licensing-alerts.policy.ts` |
| TEST-ONLY | `validateOutcomeLines` | `src/modules/licensing/subscription-renewal/lines/subscription-renewal-lines.policy.ts` |
| TEST-ONLY | `templateSyntaxIssues` | `src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts` |
| TEST-ONLY | `templateVariables` | `src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.ts` |
| TEST-ONLY | `canTakeOver` | `src/modules/optimization/rule-run/rule-run.policy.ts` |
| TEST-ONLY | `personnelWriterRefusal` | `src/modules/personnel/personnel-self-action.policy.ts` |
| TEST-ONLY | `plansLeftWithoutAdmin` | `src/modules/personnel/it-handover/it-handover.policy.ts` |
| TEST-ONLY | `hasGrantTask` | `src/modules/requests/group-request/group-withdrawal.policy.ts` |
| TEST-ONLY | `isOpenForLeaver` | `src/modules/requests/cancellation/cancellation.policy.ts` |
| TEST-ONLY | `kindOfType` | `src/modules/requests/request-draft/request-draft.policy.ts` |
| TEST-ONLY | `lacksInvoice` | `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts` |
| TEST-ONLY | `lateGrantShare` | `src/modules/requests/grant/seat-release.policy.ts` |
| TEST-ONLY | `refusalsWithoutReason` | `src/modules/requests/group-request/group-line-decision.policy.ts` |
| TEST-ONLY | `revocationEndsOn` | `src/modules/requests/grant/seat-release.policy.ts` |

## 2. Luồng giữ — ảnh hưởng khi seed không sinh dữ liệu (Q7, xong)

| Luồng giữ | Seed / VPS | Ảnh hưởng | Owner chọn |
| --- | --- | --- | --- |
| Hồ sơ thuế nhà cung cấp | Seed `taxProfiles: []`; VPS 0 hồ sơ | Chỉ **một** nơi dùng thuế: khối `taxEstimate` ở màn chi tiết thuê bao (`subscription-view.service.ts:243-303`) ⟹ nhãn `NO_PROFILE`, thuế 0, "chi phí sau thuế" = giá. 5 nơi còn lại chỉ dùng `parseMoney`/`rateOn`, không liên quan thuế. Không nơi nào so ước tính với hóa đơn | FE ẩn khối `taxEstimate` (D12-32) |
| SBF-07a hồ sơ ngoài quy trình | Seed không sinh; VPS 0 hồ sơ | Lựa chọn `OUT_OF_PROCESS` vẫn có ở quyết định hàng đợi SBF-08 (`vendor-account-decision.service.ts:50,126`); VPS có 3 hồ sơ SBF-08 đang mở (2 `NO_ASSIGNMENT`, 1 `UNMATCHED_IDENTITY`) ⟹ IT bấm sẽ mở luồng ẩn | FE ẩn lựa chọn (D12-31) |
| Nguồn `COLLECTOR_UNLISTED` | Fixture v5 không đặt `unlistedTools` (spec seed khẳng định) | Không sinh hồ sơ nào | Giữ, không việc |
| Câu PDF "phòng nhận ngân sách xác nhận" | — | Code không có bước trưởng phòng xác nhận phiên bản (chỉ Finance tạo/sửa/gửi, Người duyệt chi duyệt, Finance ký ban hành); BRD không có luật | Không thêm; sửa lời trình bày (D12-33) |

## 3. Kết quả

Owner đã duyệt các nhóm xóa (D12-26 → D12-30). Gói code: [`packages/don-code-2026-12-12/`](../../packages/don-code-2026-12-12/SPEC.md) — pha A (code + bảng + giá trị enum + `@ignore` cột) làm
trước Đợt 1; pha B (`DROP COLUMN`) sau khi pha A deploy (D12-39 → D12-41).
