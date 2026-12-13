# QUESTIONS — Đợt 8 (01/12/2026, bản 1.1)

> **Bản 1.1 (01/12):** thêm bảng **Đã quyết (Owner 01/12)**; câu còn mở ghi rõ **mặc định theo khuyến nghị** (gói chạy theo khuyến nghị nếu Owner chưa đổi). Căn cứ mỗi câu ghi ở mục tương ứng. Không có câu nào cần đoán luật tiền/quyền ngoài những dòng ghi "luật nghiệp vụ".

## A. Đã quyết (Owner 01/12 — ghi sổ, đã áp vào SPEC 1.1/PLAN 1.1)

| Mã                | Quyết định                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Áp ở                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| W8-Q-AI2          | **Luật `TERM` bằng code:** lệch khi `xin > 2 × nêu` **và** chênh ≥ 1 tháng ⟹ thẻ `ASK_MORE`; nhiều thời lượng hoặc không rõ ⟹ `SILENT`. Ghi `{factCode:'TERM', relation, quote}` vào `readings` để đo                                                                                                                                                                                                                                                                                                                                                                                                                                                               | SPEC §5.4 W8-ANL-01; PLAN A5a      |
| W8-Q-T1           | **Xóa trong đợt 8** test của luồng đã bỏ: làn TB lập danh sách ứng viên (gói TX), **Owner duyệt giữa đợt**, rồi xóa (T7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | SPEC §5.1.6; PLAN TX, T7           |
| W8-Q-S1           | `shared-demo-v5` dựng **song song**; chuyển `test/flows` và spec seed sang v5; **xóa v4 ngay trong đợt**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | SPEC §5.8(11); PLAN S0, S5         |
| W8-Q-S5           | Mô phỏng đọc hóa đơn nhận PDF demo qua **dấu hiệu nằm trong PDF** (nội dung hoặc metadata), **không bảng hash trong `src`**; phải tạo được cả ca `FAILED` và `NOT_READABLE`. Phá vòng phụ thuộc A3S↔S4: định dạng dấu hiệu ở `src/core/simulated-invoice-marker.ts`, A3S chỉ phụ thuộc định dạng                                                                                                                                                                                                                                                                                                                                                                    | SPEC §5.2 W8-SEED-09; PLAN A3S, S4 |
| W8-Q-AI5          | **Ngôn ngữ phân tích:** chỉ dịch **nhãn/câu mẫu cố định** theo `Accept-Language` khi trả thẻ; lần gọi model vẫn tiếng Việt; không migration; ngôn ngữ đọc hóa đơn **không** là ngôn ngữ giao diện (giữ ngữ pháp số theo tiền tệ). Tách khỏi A2 thành gói nhỏ A8                                                                                                                                                                                                                                                                                                                                                                                                     | SPEC §5.4 W8-ANL-05; PLAN A8       |
| W8-Q-X3           | **F5 của hóa đơn đã xác nhận:** lưu **bản chụp** (cột JSON, migration nhỏ `20261216…`); F5 đọc bản chụp; hóa đơn xác nhận trước đợt 8 chưa có ⟹ tính lại như nay kèm nhãn `basis`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | SPEC §5.5(4); PLAN A6b1, A6b2      |
| W8-Q-AI12         | **Hậu kiểm tiêm lệnh `purpose` chỉ theo tín hiệu rõ:** JSON `{`, chỉ dẫn/giả danh hệ thống cho AI (`ignore previous`, `hãy đánh dấu`, `[system]`, `trả về CONSISTENT`…), yêu cầu phê duyệt (`phê duyệt`, `chấp thuận`, `approve`; dùng chung danh sách của `allowedQuestion`); URL/tên miền và chữ "duyệt" đơn lẻ **vẫn hợp lệ**; thêm test phủ định. _(Chi tiết từ vựng — tách `APPROVAL_WORDS` khỏi các từ khẳng định `chắc chắn`/`must`: mặc định theo khuyến nghị.)_                                                                                                                                                                                            | SPEC §5.4 W8-ANL-02; PLAN A5b      |
| W8-Q-S8           | **Seed mọi trạng thái thật của Request**, 2–3 bản ghi mỗi trạng thái đạt được, đúng tên enum `AccessRequestState` (kể cả `AWAITING_REQUESTER_REVISION` kèm `replyNote`, `IT_REJECTED`, `CANCELLED`/`BENEFICIARY_*`); `RESERVE_CONFIRMATION`/`BLOCKED` là kết quả phụ (`BudgetCheckOutcome`/`SpendBatchItemOutcome`), Request vẫn `AWAITING_SPEND_SUBMISSION`. **Đã kiểm code:** `DRAFT` **tạo được** (`POST /api/v1/access-requests/drafts`, hỗ trợ cả nhóm) ⟹ seed 2 nháp đơn lẻ + 1 nháp nhóm; chỉ `AWAITING_BUDGET`, `AWAITING_FINANCE_REVIEW` đã bỏ (QĐ-97c, `currentStateOf` gộp về `AWAITING_SPEND_SUBMISSION`) ⟹ không seed, ghi SEED-TABLE §5; xem W8-Q-S8b | SEED-TABLE §3.1, §6; SPEC §5.8(2)  |
| Nhánh AI-upgrade  | 9B, OCR và ngân sách (**$18 cho thử, dừng hỏi ở $15, giữ $12 cho demo**) đã quyết ở nhánh đó (kết quả ghi trong tài liệu của nhánh đó, không lặp lại ở đây)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | SPEC §3(e)                         |
| Seed — ngày       | Mọi ngày tương đối theo ngày chạy seed (múi giờ tổ chức); **seed lại 1–2 ngày trước demo**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | SPEC §5.8(6)                       |
| Câu kỹ thuật khác | Mặc định theo khuyến nghị (các mục B dưới)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | —                                  |

## B. Câu còn mở — mặc định theo khuyến nghị

### Bảng trả lời nhanh

| Mã        | Câu (rút gọn)                                                              | Mặc định (khuyến nghị)                                                  | Chặn gói  |
| --------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------- |
| W8-Q-T1   | Duyệt **từng dòng** danh sách ứng viên xóa (TX lập)                        | duyệt dòng nào TX xác nhận "chỉ kiểm tính năng đã bỏ"                   | T7        |
| W8-Q-T2   | Chấp nhận test còn đỏ có lý do ở cổng cuối                                 | A (≤ 15, Owner ký)                                                      | cổng cuối |
| W8-Q-AI1  | Ngưỡng ngắt mạch                                                           | A (5 lỗi/10 phút, nghỉ 5 phút)                                          | —         |
| W8-Q-AI3  | Nội dung lưu đọc hóa đơn: bỏ cả kết quả? bản ghi cũ?                       | A (bỏ `result`; không backfill)                                         | —         |
| W8-Q-AI4  | Lỗi cấu hình/ủy quyền: dòng quay lại chờ hay thất bại                      | A (quay lại chờ)                                                        | A2        |
| W8-Q-AI6  | Ký hiệu `$` mơ hồ                                                          | A (USD, `NEEDS_CHECK` nếu có mã khác)                                   | A4        |
| W8-Q-AI7  | B8 `ONE_MISSING` do BE suy                                                 | A (làm, trong A5b)                                                      | —         |
| W8-Q-AI8  | B10 kỳ dạng khoảng ngày (**luật nghiệp vụ**)                               | A (thống nhất AI-upgrade Q7=A: ngày 1 ⟹ tháng đó, khác ⟹ `NEEDS_CHECK`) | —         |
| W8-Q-AI9  | B11 cờ "chữ từ OCR" ở contract                                             | B (chưa)                                                                | —         |
| W8-Q-AI10 | Harness eval của AI-upgrade vs giới hạn 10 Request/tuần                    | A (DB riêng, nâng tham số lên 20 + tài khoản eval)                      | —         |
| W8-Q-AI11 | Giao `http-exception.filter.ts` cho một làn (AA/A3b) để thêm `Retry-After` | A (có)                                                                  | A3b       |
| W8-Q-X1   | Gia hạn: loại gói đang gia hạn                                             | **đã là hành vi hiện tại** (test + tài liệu)                            | —         |
| W8-Q-X2   | Xác nhận thừa/không khớp                                                   | **đã là hành vi hiện tại**: bỏ qua im lặng (lựa chọn Owner)             | —         |
| W8-Q-M1   | Nhãn hành động audit theo ngôn ngữ request                                 | B (giữ tiếng Việt đợt này)                                              | —         |
| W8-Q-M2   | Nợ thông điệp 776 lỗi + 410 khóa còn lại                                   | B (để sau)                                                              | —         |
| W8-Q-S2   | Quy mô và quy tắc "2–3 bản ghi" cho luồng gắn người/phòng                  | A (1 bản ghi/trạng thái, nhiều tác vụ/người)                            | S0        |
| W8-Q-S3   | Giữ ứng dụng nội bộ K5 ngoài 10 SaaS                                       | A (giữ)                                                                 | S1a       |
| W8-Q-S4   | `seed:reset` tự xác nhận tên DB                                            | A (suy từ `.env.seed.local`, giữ mọi chốt khác)                         | S6        |
| W8-Q-S6   | "Không hết hạn trước 30/12" vs "sắp hết hạn"                               | A                                                                       | S1a, S3b  |
| W8-Q-S7   | Giá mô phỏng của 14 gói                                                    | duyệt bảng SEED-TABLE §2                                                | S1a       |
| W8-Q-S8b  | `AWAITING_BUDGET`/`AWAITING_FINANCE_REVIEW` đã bỏ (trạng thái ma)          | không seed, không SQL; ghi ứng viên dọn sau                             | —         |
| W8-Q-D1   | Tên file hướng dẫn local và script bucket                                  | A (`docs/guides/chay-local.md`; script vào repo)                        | D1        |
| W8-Q-L1   | Ai làm làn nào, dùng model nào                                             | xem §L1                                                                 | —         |
| W8-Q-B1   | Nợ ngoài danh sách Owner                                                   | A (gói N1 tùy chọn)                                                     | —         |

---

## W8-Q-T1. Danh sách test xóa (Owner 01/12: xóa **trong** đợt 8; duyệt giữa đợt; **chặn T7**)

Căn cứ: Owner 30/11–01/12; handoff 28/11 §6; `project_wave8_test_cleanup`. Gói **TX** (đầu làn TB) **mở từng file** và điền lại cột "TX xác nhận". Bảng dưới là **đề xuất ban đầu** dựa trên tham chiếu `grep` (chưa mở file):

| #   | File / nhóm                                                                                                            | Vì sao ứng viên                                          | Bằng chứng                                                    | Đề xuất                                                                                                           | TX xác nhận |
| --- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | `test/integration/catalog/workspace-migration.integration-spec.ts`                                                     | Kiểm đường chuyển `plan_workspace_*` → workspace (đợt 3) | tham chiếu `plan_workspace_profiles`, `plan_workspace_admins` | **xóa** nếu chỉ kiểm dữ liệu/bảng cũ (migration đã áp mọi môi trường)                                             | ☐           |
| 2   | `test/integration/catalog/subscription-seat-increase-http.integration-spec.ts`                                         | "Báo tăng seat" qua `tellSeatIncrease` — luồng R5 đã bỏ  | handoff 28/11 §7.B R5; 7 file                                 | **xóa test** nếu route/luồng đã bỏ; ca còn chạm code nguồn còn tồn tại ⟹ Owner quyết (xóa cùng code ở Prompt 4+6) | ☐           |
| 3   | Ca `SeatMonthPoolService` ở `test/integration/budgets/seat-month.integration-spec.ts`                                  | Service chỉ test dùng (R20)                              | 3 file                                                        | như dòng 2                                                                                                        | ☐           |
| 4   | `test/integration/platform/unit-only-upgrade-history.integration-spec.ts` + `test/support/legacy-unit-only-fixture.ts` | Diễn tập nâng cấp dữ liệu "unit-only" đời cũ             | một file dùng fixture cũ                                      | **xóa** nếu migration đã áp mọi nơi                                                                               | ☐           |
| 5   | `test/integration/organization/unit-only-cost-attribution.integration-spec.ts`                                         | Dùng `legacy-service-account.ts`                         | 5 file dùng helper                                            | **sửa** (luật còn hiệu lực), không xóa                                                                            | ☐           |
| 6   | Ca tạo gói `K3` mới (nếu còn)                                                                                          | `K3` bỏ khỏi enum đầu vào (W6)                           | `c-k3` đợt 6                                                  | xóa ca tạo K3 mới; giữ ca "đọc K3 cũ"                                                                             | ☐           |
| 7   | Cầu nối `test/support/legacy-perpetual-lot-bridge.ts` + trigger ở `disposable-database.ts`                             | Sinh lô K4 `PERPETUAL` chỉ ở test                        | handoff 28/11 §6                                              | **gỡ** (helper, không phải test) ở T7                                                                             | ☐           |
| 8   | Test dùng `legacy-pricing.ts` (`plan-terms-http`, `seat-baseline-contracts`)                                           | Giá cũ                                                   | 4 file                                                        | **sửa**, không xóa                                                                                                | ☐           |

**Quy trình:** TX điền cột cuối + `pkg/tx.md` ⟹ Owner đánh dấu từng dòng (xóa/sửa/giữ) ⟹ T7 xóa **đúng** dòng "xóa" và ghi số `it(` trước–sau. Dòng không được duyệt ⟹ mặc định **sửa fixture**, không xóa. Đợt này **không** xóa code nguồn chết (Prompt 4+6).

## W8-Q-T2. Chấp nhận test còn đỏ có lý do ở cổng cuối

Mục tiêu "0 đỏ **hoặc** mỗi test còn lại có lý do". Lý do hợp lệ đề xuất: (a) tính năng đã bỏ và Owner duyệt xóa chậm; (b) chập chờn có bằng chứng ≥ 2 run (`beneficiary-gone-cancellation` thứ tự UUID; `transfer-grace-regrant` 17–24h UTC); (c) chờ quyết định Owner đang mở.
**A (mặc định):** chấp nhận ba lý do, ≤ 15 test, Owner ký từng dòng ở `FIX-TEST-w8.md`. **B:** bắt buộc 0 đỏ (kể cả chập chờn — có thể cần đổi `src`, ngoài phạm vi). **C:** ngưỡng khác.

## W8-Q-AI1. Ngưỡng ngắt mạch (vòng việc AI)

Đề xuất: **5** lỗi nhà cung cấp liên tiếp trong **10 phút** ⟹ nghỉ **5 phút**, thử một việc, thành công ⟹ mở lại. Lỗi tính: timeout, unavailable, cấu hình/ủy quyền; **không** tính lỗi DB thoáng qua, lỗi đầu ra model không hợp lệ.
**A (mặc định):** như trên. **B:** 3 lỗi/5 phút, nghỉ 2 phút (dễ ngắt oan khi GPU lạnh 10–110 s). **C:** 10 lỗi/10 phút, nghỉ 10 phút.

## W8-Q-AI3. Nội dung lưu của lần gọi đọc hóa đơn

Owner: chỉ giữ id tài liệu, hash, kích thước. Cụ thể (đã kiểm code): cột `context` lưu `{documentId, sha256, sizeBytes}` qua nhánh union mới của `contextSchema`; `promptText`/`rawResponse`/`parsed` = `NULL`.

1. Giữ `result` đã chuẩn hóa trong `ai_invocation_contents`? **A (mặc định):** không (kết quả đã ở `purchase_invoice_readings.fields`); B: giữ.
2. Bản ghi cũ (đã có `contentBase64`): **A (mặc định):** giữ nguyên, không backfill; B: một lệnh dọn do Owner chạy (`ops:ai-purge`).

## W8-Q-AI4. Lỗi cấu hình/ủy quyền từ dịch vụ AI (401, 403, token sai, chưa cấu hình)

**A (mặc định):** dòng việc **quay lại chờ** (`PENDING`, `not_before` = lúc ngắt mạch kết thúc), `attempt` không đổi, không sinh dòng lượt 2; hết 15 phút ⟹ `AI.QUEUE_EXPIRED`; sửa cấu hình thì việc chạy tiếp.
**B:** `FAILED` ngay, không lượt 2 — thẻ phân tích hiện `admit()` trả dòng `FAILED` đã có ⟹ không tự hồi phục sau khi sửa cấu hình.

## W8-Q-AI6. Ký hiệu `$` mơ hồ ở hóa đơn

**A (mặc định):** ánh xạ USD nhưng ô `NEEDS_CHECK` nếu hóa đơn ghi mã tiền khác ở cùng tài liệu; **B:** `$` luôn `NEEDS_CHECK`. Các ký hiệu `€ £ ₫ đ VNĐ` ánh xạ thẳng.

## W8-Q-AI7. B8 — BE suy `ONE_MISSING` khi một quote của cặp là `null` (từ nhánh AI-upgrade)

Căn cứ: E2E #8; `docs/reviews/packages/ai-upgrade-2026-12-01/SPEC.md` §4.1. **A (mặc định):** làm trong A5b (2 ca test, không nới `checkedPairs`). B: để prompt/ví dụ ở nhánh AI-upgrade xử lý.

## W8-Q-AI8. B10 — kỳ dạng khoảng ngày → tháng (**luật nghiệp vụ**)

Căn cứ: Q7 của `packages/ai-upgrade-2026-12-01/QUESTIONS.md`. Điều phối 01/12 yêu cầu **thống nhất luật**: **A (mặc định):** khoảng **bắt đầu ngày 1** ⟹ tháng của ngày bắt đầu; khoảng khác ⟹ `NEEDS_CHECK` (W8-INV-05, +0,5 giờ A4). B: mọi khoảng `NEEDS_CHECK` (khi đó phải đổi tài liệu AI-upgrade Q7). Owner xác nhận khi có thể; chưa xác nhận ⟹ A.

## W8-Q-AI9. B11 — cờ "chữ từ OCR" ở contract v2

Thêm trường tùy chọn vào trả lời (BE dùng `strictObject` ⟹ đổi hai phía), chỉ có ý nghĩa khi AI-upgrade bật OCR. **A:** làm ở đợt 8 (+1 giờ làn AA). **B (mặc định):** chưa.

## W8-Q-AI10. Harness E2E của AI-upgrade và giới hạn Request mới

`REQUEST_OPEN_NEW_LIMIT` = 10/người/tuần (tối đa 20); harness cũ gõ cứng email v4 và ≥ 120 ca. **Thiết kế tài khoản eval (≥ 24 người, `EVAL-DEV`/`EVAL-MKT`/`EVAL-FIN`, ≤ 8 ca/người, `seed-map.json`) nằm ở `packages/ai-upgrade-2026-12-01/SPEC.md` §5.4** — đợt 8 không thiết kế lại.
**A (mặc định):** seed demo không chứa tài khoản eval; BE giữ email v4 cho người trùng + `V4-V5-MAPPING.md` (SPEC §3.1, SEED-TABLE §7) làm nguồn cho `seed-map.json`. **B:** thêm tùy chọn seed tạo người eval (code seed, +1 giờ SEED). **C:** nâng tham số trong fixture demo (không khuyến nghị).

## W8-Q-AI11. Bộ lọc lỗi dùng chung cho `Retry-After`

`http-exception.filter.ts:46` hiện chỉ ghi `x-request-id`, `Content-Language`, `Vary`. **A (mặc định):** giao file cho **một làn (AA, gói A3b)**, mở rộng ghi header từ chi tiết lỗi, giữ mọi header cũ, test lỗi khác không thêm header. B: ghi `Retry-After` trong controller (lặp mã, không dùng được cho lỗi khác).

## W8-Q-X1. Gia hạn giữ đối chiếu — kết quả kiểm code

`evaluateCrossChecks` đã **loại gói đang gia hạn** (`id !== source.planId`, `policy-cross-check.policy.ts:21`); gói **khác** cùng nhóm vẫn tính (W5A-7). **Không đổi hành vi**: A6a viết test chứng minh và kiểm mọi đường duyệt gia hạn có đi qua đối chiếu; nếu có đường bỏ qua ⟹ báo Owner, không tự sửa.

## W8-Q-X2. Xác nhận ngay lần đầu và xác nhận thừa — kết quả kiểm code

`findMismatches` (`policy-cross-check.policy.ts:34-49`) chỉ trả lệch chưa có xác nhận khớp `(Request, người, câu)`; xác nhận gửi ngay lần đầu **được nhận**; xác nhận **thừa/không khớp bị bỏ qua im lặng** — đó là lựa chọn của Owner. **Không thêm 422 cho xác nhận thừa**; A6a chỉ ghi vào tài liệu + test.

## W8-Q-M1. Nhãn hành động audit theo ngôn ngữ request (`GET /audit-actions`)

Hiện nhãn tiếng Việt, ~339 hành động. **A:** `vi`/`en` theo `Accept-Language` (~339 nhãn tiếng Anh mới, +2–3 giờ làn AB, gate đồng bộ). **B (mặc định):** giữ tiếng Việt đợt này, ghi nợ. **C:** `en` chỉ cho nhóm hành động AI/đối chiếu mới.

## W8-Q-M2. Nợ thông điệp ngoài nhóm Owner chọn

Còn **776** mã lỗi + **410** khóa thành công chưa có bản vi/en (`redesign/w6-2026-11-29/pkg/m-msg.md`). **B (mặc định):** lượt riêng sau khi FE chốt danh sách màn dùng; **A:** thêm đợt 8 (ước 6–8 giờ).

## W8-Q-S2. Quy mô và quy tắc "2–3 bản ghi mỗi trạng thái"

Với 4 phòng/4 Cost Center/19 người, luồng gắn đơn vị ít (đề xuất ngân sách, nghỉ việc, điều chuyển, bàn giao IT, nhóm, phiếu) không có 2–3 bản ghi **cùng trạng thái**. **A (mặc định):** áp quy tắc cho bản ghi **được thao tác** (Request, tác vụ, hóa đơn, báo lỗi, khuyến nghị…); luồng gắn đơn vị ít có 1 bản ghi/trạng thái hoặc nhiều tác vụ dưới một người; muốn thao tác lại ⟹ `pnpm seed:reset`. B: nâng lên 5 phòng/25 người (vượt ràng buộc 15–20 người). C: khác.

## W8-Q-S3. Phần mềm nội bộ `K5` ngoài 10 ứng dụng SaaS

**A (mặc định):** giữ "Cổng Nhân sự Nội bộ" (11 ứng dụng, 10 SaaS). B: bỏ — mất ca K5 (R27, R28, `WAITING_CONTROLLED` của IT dùng gói khác vẫn có).

## W8-Q-S4. Lệnh reset có tự xác nhận tên database không

`operational-commands.md`: reset local chỉ trong wrapper, xóa **chỉ khi gõ đúng tên database**. **A (mặc định):** `pnpm seed:reset` đọc tên DB từ `DATABASE_URL` trong `.env.seed.local`, truyền `--confirm-reset <tên>` **sau** khi mọi chốt khác qua (loopback, `NODE_ENV=development`, không có API đang chạy, `ENVIRONMENT=LOCAL_TEST`); in tên DB 3 giây trước khi xóa. B: giữ hỏi gõ tên. C: thêm cờ `--yes`. Chọn A/C ⟹ sửa quy tắc trong `operational-commands.md` (S6).

## W8-Q-S6. Mâu thuẫn "không hết hạn trước 30/12/2026" và trạng thái "sắp hết hạn"

**A (mặc định):** mọi dữ liệu đang dùng kết thúc ≥ `max(30/12/2026, D0 + 45)`; trạng thái "cửa sổ đang mở" **không** seed (ghi §5), demo bằng kịch bản đẩy ngày hoặc seed lại gần ngày hết; riêng 2 bản ghi hạn có chủ đích sau 30/12. **B:** vài bản ghi cố ý hết hạn trong vòng 30 ngày (có `⚠`). **C:** bỏ ràng buộc 30/12, dùng `D0 + 45`.

## W8-Q-S7. Bảng giá mô phỏng (SEED-TABLE §2)

Giá làm tròn theo niêm yết công khai × ≈ 25.000 đ/USD, **không phải báo giá**. Owner/FE duyệt hoặc chỉnh từng dòng (đặc biệt Adobe 1.500.000, ChatGPT Team 625.000, Zoom 400.000). Ngân sách ENG 90, DES 52, FIN 14, ITO 25 triệu để đèn đủ XANH/VÀNG/ĐỎ — chỉnh ở S1b theo kết quả thật.

## W8-Q-S8b. Trạng thái Request không tạo được qua API

`AWAITING_BUDGET`, `AWAITING_FINANCE_REVIEW` là trạng thái **đã bỏ** (QĐ-97c): `currentStateOf` (`access-request.policy.ts:33-35`) gộp về `AWAITING_SPEND_SUBMISSION`, không nơi nào ghi ⟹ không seed bằng API. (`DRAFT` thì **tạo được** qua `accessRequestDraftSave` và đã vào seed.) **Mặc định:** không seed, **không** dùng SQL; ghi hai trạng thái vào danh sách **ứng viên trạng thái ma** cho lượt dọn sau (Prompt 4+6: bỏ khỏi enum và code đọc). Nếu Owner muốn có dữ liệu cũ: cần quyết riêng (ngoại lệ SQL của seed hoặc test migration) — ngoài phạm vi.

## W8-Q-D1. Tên file hướng dẫn local và nơi để script bucket

`create-local-bucket.mjs` hiện ở `D:/FPT/FALL2026/Code/local-infra/` (ngoài repo, trỏ cứng `../BE-WDP`). **A (mặc định):** `docs/guides/chay-local.md` (xóa `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` ở gốc), script vào `scripts/dev/create-local-bucket.mjs`; bản ngoài repo Owner xóa tay. B: giữ tên file gốc, chỉ viết lại nội dung. C: hai bản.

## W8-Q-L1. Ai làm làn nào

| Làn                                               | Tính chất                                            | Gợi ý                                                  |
| ------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| TA, TB (test)                                     | kỹ thuật, nhiều vòng CI                              | Bảo/Codex (TA), Sonnet (TB); Opus review               |
| AA (hạ tầng AI)                                   | kỹ thuật + hạn mức/ngắt mạch/bộ lọc lỗi dùng chung   | Bảo hoặc Owner + Sonnet; Opus review                   |
| AB (hậu kiểm, đối chiếu, bản chụp F5, thông điệp) | **nghiệp vụ** (đối chiếu, TERM, đối soát, migration) | Owner + Sonnet; **không Fable** trừ khi Owner chỉ định |
| SEED                                              | kỹ thuật                                             | Bảo                                                    |
| DOC                                               | kỹ thuật                                             | ai xong trước                                          |

Chia hai người (Owner làn nghiệp vụ AB; Bảo làn kỹ thuật TA/TB/AA/SEED/DOC) đúng `docs/guides/quy-trinh-code-ai.md`. Hai làn **không sửa chung file** (SPEC §7).

## W8-Q-B1. Nợ ngoài danh sách Owner 30/11 (handoff 28/11 §9, 30/11 §5)

Mặc định **ngoài** phạm vi. Đề xuất gộp **gói N1 tùy chọn** (≈ 2 giờ) cho nhóm "BE nhận dữ liệu lỏng → 422" và "OpenAPI khai sai mã"; phần còn lại hoãn Prompt 4+6.

| #   | Mục                                                                                                                                                                        | Khuyến nghị                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | `licenseLotCreate` `requestId` với `STOCK`/`REPLACEMENT` ⟹ 500 ⟹ map 422                                                                                                   | **N1**                         |
| 2   | Điều chỉnh seat nhận `basis` + `delta` âm (`subscription-line-correction.service.ts:102-113`)                                                                              | **N1** (luật tiền — cần Owner) |
| 3   | `subscriptionCreate` có `lines[]` bỏ qua `purchasedQuantity`/`unitPrice` gốc                                                                                               | **N1**                         |
| 4   | Grant `K1` kèm `subscriptionId` (`provisioning.policy.ts:128`)                                                                                                             | **N1**                         |
| 5   | Gia hạn gửi cả `lines` và `choice` lệch nhau (`renewal-record.service.ts:201`)                                                                                             | **N1**                         |
| 6   | `NOT_RECOVERED` kèm `conditionNote` không bị từ chối (`device-return-task.policy.ts:76`)                                                                                   | **N1**                         |
| 7   | OpenAPI: `licenseKeyImport` 404 sai mã; `subscriptionUpdate` khai mã không gặp, thiếu 409 `DUPLICATE_PLAN`; `licenseLotUpdate/Create` không khai `PRICE_NOT_VND`/`MONEY_*` | **N1** (chỉ OpenAPI)           |
| 8   | `zod-validation.pipe.ts:13` chỉ trả `code`+`path`                                                                                                                          | **N1**                         |
| 9   | D-15: lô duyệt chi giữ lỗi DB tạm thời = 500, phiếu trả `RETRYABLE` — "đồng nhất ở đợt 8" (Owner 29/11)                                                                    | **N1** (đã có quyết định)      |
| 10  | `ai-purge.arguments.ts:47` ngày UTC                                                                                                                                        | **N1**                         |
| 11  | Mã chết `SUBSCRIPTION_NEEDS_PLAN_ONLY`, `message` cũ `APPLICATION.RESPONSIBILITY_NOT_YOURS`, mã chết `SUBSCRIPTION_SEATS_REDUCED/INCREASED`                                | hoãn Prompt 4+6                |
| 12  | `grantable` của lô; `closedReason = REMOVED`; `LICENSE_LOT_IDLE_COST_HIGH` param; `SEAT_LEDGER_VENDOR_RECORDED`                                                            | hoãn Prompt 4+6                |
| 13  | `replayOutcome`/`RECORDED_AS` L0; spec `request-limits`; registry W4; ví dụ `POLICY.VERSION_CHANGED`                                                                       | hoãn Prompt 4+6                |
| 14  | Test chập chờn `licensing/grant-block-lock-order` (sát 30 s)                                                                                                               | trong T3 nếu đỏ                |
| 15  | `vendor-account-review-notices` (lỗi thời đợt 2), `transfer-grace-regrant` (UTC)                                                                                           | **đã vào** T4/T6               |

**A (mặc định):** duyệt N1 gồm mục 1, 3–10 (mục 2 cần Owner nói rõ luật); phần còn lại hoãn. **B:** không làm N1. **C:** Owner chọn từng mục.

---

## Tự chốt (không cần Owner; ghi để biết)

- Đơn vị thời lượng của luật `TERM`: tuần = 7 ngày, tháng = 30 ngày, quý = 3 tháng, năm = 12 tháng.
- Hằng số `AI_JOB_TIMING` (30 s, 150 s, 15 phút) giữ **đúng giá trị hiện có**; chỉ gom về một chỗ.
- Số operation giữ 486; không route mới; `Retry-After` và `Content-Disposition` là header.
- Thứ tự `heldBy`: theo `spend_batch_items.position` (đã dùng ở cùng file).
- Seed chạy `SIMULATED`; chuyển `MODEL` là việc vận hành (thẻ đã có không tự soạn lại).
- Một người ≤ 8 Request/tuần trong seed (còn 2 lượt dưới trần 10).
- Không mã nội bộ trong mô tả OpenAPI; mã nội bộ chỉ ở tài liệu đợt.
