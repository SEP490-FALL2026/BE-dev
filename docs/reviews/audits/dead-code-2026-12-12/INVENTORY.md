# Kiểm kê code thừa — bản 0.1 (12/12/2026, đang làm)

> Chỉ đọc. Đối chiếu `origin/dev` `751414312` và DB VPS (chỉ đọc, 12/12). Nhãn theo luật Prompt 4+6: `HIỆN TẠI` (luồng hiện hành sinh ra được) /
> `DỮ LIỆU CŨ` (chỉ bản ghi cũ hoặc seed) / `LÝ THUYẾT` (không đường nào sinh ra). **Chưa có mục nào được duyệt xóa** — Owner chọn ở bước 2 của
> [PLAN](PLAN.md). Mục giữ theo D12-9 không nằm trong danh sách xóa.

## 0. Tiến độ

| Lượt quét | Phạm vi | Trạng thái |
| --- | --- | --- |
| Q1 — loại thông báo không có nơi phát | toàn `src` (167 loại) | xong |
| Q2 — hành động audit không có nơi ghi | toàn `src` (409 hành động) | xong |
| Q3 — câu thông báo lỗi không có mã nào dùng | `src/app/messages` (281 khóa) | xong |
| Q4 — route "đã nghỉ" chỉ còn trả lỗi | các controller có `deprecated`/`Retired` | xong một phần (budgets) |
| Q5 — trạng thái/kiểu ma (enum còn trong DB, không còn luồng sinh) | requests, budgets, licensing | xong một phần |
| Q6 — đi từng module (19) theo sổ phủ | ai-assist … usage | **chưa** |
| Q7 — luồng giữ: ảnh hưởng khi seed không sinh dữ liệu | SBF-07a, `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp | **mới bắt đầu** |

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

## 2. Luồng giữ — ảnh hưởng khi seed không sinh dữ liệu (Q7, đang làm)

| Luồng giữ | VPS hôm nay | Nơi code khác đọc tới | Cần verify |
| --- | --- | --- | --- |
| Hồ sơ thuế nhà cung cấp (Finance) | `vendor_tax_profiles` **0** dòng (seed đã không sinh) | `FinanceApi.estimateTax*` dùng ở 6 nơi: `subscription-view`, `subscription-pricing`, `plan.service`, `license-lot-price`, `budget-facts`, `invoice-prefill` (AI) | Không có hồ sơ ⟹ nhãn `NO_PROFILE`, thuế ước tính 0, chi phí sau thuế = giá (`subscription-view.service.ts:299`). Hóa đơn thật có VAT ⟹ **có thể lệch "ước tính ↔ hóa đơn" bằng đúng tiền thuế** ở các màn so sánh. Phải đọc từng nơi trong 6 nơi để biết số nào hiện ra và có bật cờ lệch không |
| SBF-07a hồ sơ ngoài quy trình | `out_of_process_cases` **0** dòng | hàng đợi rà soát tài khoản nhà cung cấp (lựa chọn `OUT_OF_PROCESS`), dashboard IT (3 tệp), `budgets/invoice` | Lựa chọn `OUT_OF_PROCESS` vẫn hiện trong hàng đợi SBF-08 đang demo ⟹ IT bấm nhầm sẽ mở luồng ẩn; ô dashboard IT đếm 0 |
| Nguồn `COLLECTOR_UNLISTED` | chưa đếm | intake rà soát tài khoản (`vendor-account-intake.service.ts`), nhãn thông báo, seed thiết bị (`demo-device-fixture.types.ts`) | Seed thiết bị có nhắc nguồn này ⟹ kiểm seed có sinh hồ sơ `COLLECTOR_UNLISTED` không |

## 3. Việc tiếp

Q4 (các module còn lại), Q5, Q6 đi từng module, Q7 đọc 6 nơi dùng thuế + seed thiết bị; xong thì gom câu hỏi Owner (mỗi nhóm xóa một câu, có ví dụ và
khuyến nghị).
