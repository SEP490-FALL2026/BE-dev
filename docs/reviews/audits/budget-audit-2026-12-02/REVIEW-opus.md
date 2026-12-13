# REVIEW (Opus, độc lập) — SPEC + PLAN sửa audit ngân sách (02/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (năm trục, phân mức, "lead with what matters"). Chỉ đọc, không chạy test (luật Owner), không subagent. Đọc code ở `int/redesign-w8` `0b6aa6600`; so diff với `origin/fix/w8-budget-next-year`.
>
> **Phạm vi:** `AUDIT.md`, `SPEC.md`, `PLAN.md`, `CODE-PROMPT-NEON.md` (mục "Owner chốt" Q1–Q5 = A). Đã mở lại từng `file:line` được trích.

## Kết luận

**Chưa sẵn sàng giao coder.** Hướng sửa F1–F6 đúng QĐ và đủ nhỏ. Nhưng PLAN thiếu cập nhật nhiều test hiện có, những test này sẽ đỏ khi thêm luật mới (T2) hoặc khi đổi `endedMonthsOf` (T3). PLAN cũng chưa tính tới các gate cho mã lỗi mới (catalogue thông báo, `openapi.json`), và T7 sửa đúng file của nhánh `fix/w8-budget-next-year`. Cần sửa các mục R1–R8 bên dưới (khoảng 30–45 phút sửa tài liệu), rồi mới giao.

Các phát hiện F1–F6 của AUDIT đều có thật (đã mở code):

- **F1:** `budget-adjustment.policy.ts:90` cộng `reserveMinor`, trái `QĐ-116ao`.
- **F2:** DTO chỉ kiểm dạng tháng (`purchase-invoice.dto.ts:22-26`).
- **F3:** `seat-month.policy.ts:106-112` và `commitment-month-settlement.service.ts:241-243`.
- **F4:** `budget-check.repo.ts:239-261` nhóm theo `y.year`. Mỗi lần kiểm chỉ có **một** năm (`bindingYears` → `[pricing.budgetYear]`, `budget-check.service.ts:205-210`), nên dùng `GREATEST` không gây đếm trùng.
- **F5:** `budget-facts.repo.ts:46-48` không có `orderBy`, khác `effectiveOf:134`.
- **F6:** `commitment.service.ts:114-123`.

## Bảng phát hiện

| #   | Mức       | Vị trí                        | Vấn đề                                                                                                                                                                                                                                                         | Sửa SPEC/PLAN                                                                                                                                                                                                                                                                                                              |
| --- | --------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Critical  | PLAN T2; test hiện có         | Luật `issuedOn ≤ hôm nay` làm đỏ test đang xanh và gài "bom hẹn giờ" 01/01/2027 cho khoảng 10 file integration. Đã gặp lệnh cấm nới test thì coder sẽ kẹt.                                                                                                     | Thêm bước FIX-TEST vào T2 (danh sách chi tiết ở §R1).                                                                                                                                                                                                                                                                      |
| R2  | Important | PLAN T1                       | Thiếu `test/integration/budgets/budget-adjustment.integration-spec.ts:122-129` (T-AD1 khẳng định `afterMinor = 108 tr`). Sau sửa, giá trị đó là 90 tr và CI sẽ đỏ.                                                                                             | Thêm file vào T1: `afterMinor: String(90 * M)`, tiêu đề "160 is not below 110 / 90 is". Sửa thêm `budget-adjustment-decision:125,132-133` (178 → 160) như PLAN đã ghi.                                                                                                                                                     |
| R3  | Important | PLAN T2                       | Thiếu gate cho mã lỗi mới: catalogue thông báo `src/app/messages/requests-spend.messages.ts` (gate `test/gates/user-messages.gate-spec.ts`), xuất `openapi.json` (CI `git diff --exit-code`), manifest `test/support/openapi-example-route-codes-requests.ts`. | Liệt kê từng file ở T2 (xem §R3).                                                                                                                                                                                                                                                                                          |
| R4  | Important | SPEC S2 / PLAN T2             | Kiểm đặt trong `keep()` của submission nên `POST /purchase-invoices/preview` không bị chặn: preview báo OK rồi nộp lại 422. Ngoài ra cần thêm dependency `OrganizationReadApi` vào submission service và sửa spec của nó.                                      | Đặt kiểm trong `PurchaseInvoicePlanService.plan()`, **sau** `factsOf`. Hàm này đã có `organizationReads` và chỉ được preview/submit/resubmit gọi. Thêm hai mã vào `INVALID_PREVIEW` và manifest `purchaseInvoicePreview`.                                                                                                  |
| R5  | Important | PLAN T3                       | Thiếu `seat-month.service.spec.ts:59-98`. Mock `getSeatsOfMonth` trả seat cho mọi tháng, nên khi `endedMonthsOf('2026-02-10')` có thêm `2025-12-01` thì `charged`, `subscriptions: 2`, `[true,true,true]` đều đỏ.                                              | Thêm file này vào T3 với kỳ vọng mới (có `2025-12-01` đứng đầu), hoặc cho mock trả rỗng ở tháng 12.                                                                                                                                                                                                                        |
| R6  | Important | PLAN T3                       | `commitment-month-settlement.service.spec.ts` đã đúng **400 dòng**, bằng trần `module-layout` (R9). Tách ca `:327` thành hai ca sẽ vượt trần và làm gate đỏ.                                                                                                   | T3: chuyển các ca năm trước sang spec mới `commitment-month-settlement-prior-year.service.spec.ts` (cạnh file) hoặc rút gọn ca cũ. Ghi rõ trong PLAN.                                                                                                                                                                      |
| R7  | Important | PLAN T7; header PLAN          | T7 sửa `running-uncommitted-facts.service.ts`/`.spec.ts` và `budgets-read.api`. Nhánh `fix/w8-budget-next-year` sửa đúng các file đó (đã diff), và header PLAN cũng tự cấm `running-uncommitted*`. Danh sách cấm còn thiếu file.                               | Bỏ T7 khỏi wave này: ghi F8 là nợ và làm sau khi nhánh next-year merge. Bổ sung danh sách cấm (xem §R7).                                                                                                                                                                                                                   |
| R8  | Important | SPEC S6 / PLAN T6             | Nhánh `if (spread.totalTakenMinor <= 0n) return null;` (`commitment.service.ts:115`) chạy **trước** chỗ SPEC chèn phần nhả dư. Nếu mọi slice còn 0 mà cam kết còn giữ, nhả toàn phần vẫn trả null và dư treo mãi.                                              | S6/T6: với `namedAmount === undefined`, tính dư = `item.takeMinor − spread.totalTakenMinor`, **kể cả khi spread = 0**. Thêm AC: slice tổng 0, cam kết 1 tr thì `RELEASED`, `releasedMinor = 1 tr`.                                                                                                                         |
| R9  | Minor     | SPEC S1 AC3                   | Khóa `details` thật là `floorMinor`/`afterMinor` (`budget-adjustment.http-errors.ts:45-49`), không phải `floor`/`after`.                                                                                                                                       | Sửa AC3 thành `floorMinor`, `afterMinor`. Sửa thêm docblock `budget-adjustment.policy.ts:50-52` ("its base after the adjustment and its reserve") và comment trong `types.ts:29`.                                                                                                                                          |
| R10 | Minor     | SPEC S2                       | Luật `issuedOn ≥ 2000-01-01` chưa có mã lỗi. Ngoài ra `PurchaseInvoiceRefusedError` không có chỗ chứa `details`: `extra` hiện chỉ có `seatPurchaseIds`/`lineIds`.                                                                                              | Ghi rõ: `< 2000-01-01` thì `VALIDATION_ERROR` (refine ở DTO `businessDate`). Mở rộng `extra` với `issuedOn/today/servicePeriodMonth/earliest/latest`, map ở `http-errors.ts`.                                                                                                                                              |
| R11 | Minor     | Q1 (nghiệp vụ, FYI cho Owner) | Cửa sổ ±12 tháng tính quanh `issuedOn`, không quanh hôm nay. Gõ sai năm ở **cả hai** ô (vd. `2016-11-30` và `2016-11`) vẫn qua, thực chi rơi vào năm 2016. F2 chỉ được chặn một phần.                                                                          | Không đổi (Owner đã chốt). Ghi vào QĐ mới là rủi ro còn lại, và gợi ý Owner cân nhắc thêm `issuedOn ≥ 01/01 năm trước`.                                                                                                                                                                                                    |
| R12 | Minor     | SPEC S4 / PLAN T4             | `currentYear` là tham số tùy chọn. Caller quên truyền thì bảng và kiểm lại lệch nhau, phá "một định nghĩa".                                                                                                                                                    | Đổi thành bắt buộc ở `queryPending`/`pendingFor`/`pendingForItem`/`pendingMany` (chỉ có 3 caller: `budget-check.service.ts:289`, `pending-spend.listener.ts:32,36`). **Không** đổi chữ ký `PendingSpendContribution` trong `budgets.extension-points.ts`, vì nhánh next-year sửa file đó: listener tự đọc `businessToday`. |
| R13 | Minor     | SPEC S4 (FYI)                 | Số pending mang sang Y+1 là `cost_minor` của lần kiểm ở Y, tức chỉ phần còn lại của năm Y (vd. 1 tháng 12), nên thấp hơn chi phí năm Y+1 thật sau khi định giá lại. Owner chọn đúng như vậy.                                                                   | Ghi câu này vào QĐ mới, để Finance hiểu bảng đầu tháng 1.                                                                                                                                                                                                                                                                  |
| R14 | Minor     | SPEC S3                       | `logger.warn` mỗi giờ (sweeper 1 h) từ 01/02 tới khi tháng 12 đủ: log spam.                                                                                                                                                                                    | Chỉ warn một lần mỗi ngày nghiệp vụ, hoặc ghi rõ "mỗi lượt" là chấp nhận được.                                                                                                                                                                                                                                             |
| R15 | Minor     | AUDIT U3 / PLAN T8e           | U3 đã có test: `test/integration/licensing/realised-saving-on-invoice.integration-spec.ts:95` ("records T=12 saving once on first-month invoice (not on second month)").                                                                                       | Bỏ T8e, hoặc đổi thành "rà ca đã có". Sửa nhãn U3 trong AUDIT thành OK.                                                                                                                                                                                                                                                    |
| R16 | Minor     | PLAN "Kết thúc" / mỗi task    | PLAN chỉ ghi `jest/typecheck/lint` mỗi commit, còn CODE-PROMPT ghi thêm `arch:check`, `rules:check`, `test:gates`. Bước cuối thiếu `pnpm test:gates` và `pnpm openapi:export && git diff --exit-code -- openapi.json`.                                         | Đồng bộ PLAN theo CODE-PROMPT, thêm hai lệnh trên vào "Kết thúc".                                                                                                                                                                                                                                                          |
| R17 | Minor     | PLAN T1 / README              | Nhánh next-year sửa dòng `running-uncommitted/` của `src/modules/budgets/README.md`, ngay trên dòng `adjustment/`. Sửa dòng đó sẽ conflict khi merge. README hiện không có chữ "cơ sở + dự phòng".                                                             | T1: không sửa README (không cần). Chỉ sửa docblock policy và mô tả OpenAPI nếu đổi chữ.                                                                                                                                                                                                                                    |
| R18 | Minor     | PLAN T3 (rủi ro integration)  | `test/integration/budgets/seat-month.integration-spec.ts:304-318` khẳng định `secondPass.failed === 0`. Nếu DB dùng chung có subscription có seat tháng 12 năm trước bị lỗi giá thì ca này có thể đỏ.                                                          | Ghi vào T3: kiểm ca này trên CI. Nếu đỏ thì lọc theo subscription của test, không nới assert.                                                                                                                                                                                                                              |

## Chi tiết các mục cần sửa trước khi giao

### R1 — Test vỡ vì luật ngày hóa đơn (Critical)

Luật mới (S2) chặn `issuedOn` sau hôm nay. Test integration nộp hóa đơn qua HTTP mà không giả ngày (`pretendBusinessToday` chỉ có ở `purchase-invoice-missing-periods` và `-pool-variance`).

**Đỏ ngay bây giờ:**

- `test/integration/requests/purchase-invoice-decision.integration-spec.ts:222`: `issuedOn: ${h.year + 1}-01-02`, ca "December invoice paid in January".
- `test/integration/licensing/realised-saving-on-invoice.integration-spec.ts:134,148,187` (và ca `:211`): `issuedOn = h.inDays(65)` và `${secondMonth}-02`, đều ở tương lai.

**Đỏ từ 01/01/2027 tới hết tháng 10** (vì `h.year = năm hiện tại` và `issuedOn: ${h.year}-11-0x`):

- `purchase-invoice.integration-spec.ts:105`
- `purchase-invoice-decision:106,458`
- `purchase-invoice-line-overlap:102`
- `purchase-invoice-line-price:87`
- `purchase-invoice-pool-variance:193,314,338` (kiểm lại ngày giả của file)
- `purchase-invoice-responsible:76`
- `invoice-discrepancy:154`
- `usage/vendor-account-review:254`
- `_serial/database-runtime-role-invoice-write:64`

**Cần rà thêm:** `ai-assist/invoice-reconciliation.integration-spec.ts`, `dashboards/dashboards-http.integration-spec.ts`, `requests/lot-invoice-withdrawal-race.integration-spec.ts`, `flows/purchase-invoice.flow-spec.ts` (dùng `today()`, an toàn).

**Không bị ảnh hưởng:** `test/support/book-purchase-invoice.ts` và các unit spec ở `budgets/invoice/*` vì gọi thẳng `BudgetsApi`, không qua submission.

**Sửa PLAN T2:** thêm bước "FIX-TEST luật mới" theo memory _logic now, tests per wave_ (test của luật mới sửa trong wave).

- Thay `issuedOn` cố định bằng `h.today()` ở các ca không cần ngày phát hành. Tháng kỳ dịch vụ giữ nguyên, vì vẫn nằm trong ±12 tháng quanh hôm nay.
- Ca "tháng 12 trả tháng 1" (`:222`) dùng `pretendBusinessToday(h.ctx.app, ${h.year + 1}-01-02)` chỉ cho lệnh nộp, hoặc viết lại để giữ ý "thực chi theo năm kỳ dịch vụ, không theo năm phát hành".
- `realised-saving-*`: `issuedOn = h.today()`.
- Ghi rõ: đây là sửa input theo luật mới, **không** nới assert.

### R3 — Đăng ký mã lỗi mới (T2)

1. `purchase-invoice.errors.ts`: thêm `ISSUED_IN_FUTURE`, `SERVICE_MONTH_OUT_OF_RANGE` vào `PurchaseInvoiceRefusal`, mở rộng `extra`.
2. `purchase-invoice.http-errors.ts`: map 422 kèm `details`, thêm hai mục `PURCHASE_INVOICE_ERROR_EXAMPLES`.
3. `purchase-invoices.controller.ts`: thêm vào `INVALID_PREVIEW` và `INVALID_SUBMISSION` (mô tả và `examples`), nên áp cho cả `RESUBMIT_ERRORS`.
4. `test/support/openapi-example-route-codes-requests.ts`: thêm mã vào `'422'` của `purchaseInvoicePreview`, `purchaseInvoiceSubmit`, `purchaseInvoiceResubmit`.
5. `src/app/messages/requests-spend.messages.ts`: hai mục `vi`/`en`, biến `{...}` khớp khóa `details` (gate `user-messages`). Nếu `message` gốc khác mẫu "The purchase invoice was refused: X." thì thêm `rawEnDefaults`.
6. `pnpm openapi:export` và commit `openapi.json` (CI bước "Verify OpenAPI export").
7. `pnpm test:gates` xanh.

### R7 — Không đụng nhánh `fix/w8-budget-next-year`

Danh sách file thật của nhánh đó (diff với merge-base) gồm thêm:

- `src/modules/budgets/public/budgets.extension-points.ts`
- `budgets-read-facade.module.ts`
- `requests-work-facade.module.ts`
- `src/core/seat-month-cost.ts` (+ spec)
- `budget-view*.spec.ts`
- `budget-review-figures.service.spec.ts`
- `running-uncommitted-facts.service(.spec).ts`
- `spend-approval-view/next-year-*`
- hai README
- `test/gates/module-graph.gate-spec.ts`
- `docs/generated/module-graph.md`

Sửa header PLAN cho đủ danh sách. T1–T6 sau khi sửa theo R4, R12, R17 không chạm file nào trong số này. T7 thì chạm nên bỏ.

## Kiểm các điểm AUDIT đánh dấu OK (spot-check)

- **Xác nhận dự phòng, kiểm lại** (`reserve-confirmation.service.ts:63-110`): khóa Request trước, kiểm người xác nhận, kiểm còn chờ, checklist, rồi `routing.route(...'RESERVE_CONFIRMATION')` kiểm lại trong cùng `tx`. Nếu `NOT_CHECKABLE` thì không ghi gì. **Không thấy lỗi.**
- **Dọn năm cũ / chốt tháng năm trước** (`commitment-month-settlement.service.ts:63-83,203-226`): chốt tháng và dọn năm cùng đánh dấu `settledAt`, dọn năm chỉ lấy slice chưa chốt, nên không nhả hai lần. **Không thấy lỗi** ngoài F3.
- **`yearFacts` và kiểm ngân sách cùng định nghĩa:** đúng (cùng `deltasOf`). F5 chỉ là thứ tự chọn version.
- **Tạo cam kết 01/01 không version** (`commitment.repo.ts:104-111`, `allowUnattached`): khớp U4(b) của SPEC (duyệt chi ngày 01/01 không version thì `BOUNCED`). Ngoại lệ chỉ áp cho lượt 01/01. **Không thấy lỗi.**
- **Nhả theo ngày** (`src/core/seat-month-cost.ts`): chưa lần dòng, vì nhánh next-year đang sửa file này. Ngoài phạm vi review.

Ngoài R8 (mở rộng F6), không tìm thấy BUG mới trong các ca OK đã spot-check.

## Điều kiện để giao coder

Sửa R1–R8 trong SPEC/PLAN. R9–R18 nên sửa cùng lượt, vì mỗi mục chỉ là một dòng. Sau đó PLAN đủ chi tiết để giao Neon.
