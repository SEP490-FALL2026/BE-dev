# QUESTIONS — Đợt 8 (01/12/2026, bản 1.0)

> Mỗi câu có phương án và **khuyến nghị**; Owner trả lời theo mã (ví dụ `W8-Q-AI2 = A`). Câu **chưa trả lời** ⟹ làm theo khuyến nghị **trừ** câu ghi "chặn" (gói đó không bắt đầu/không hoàn tất khi chưa có đáp án).
> Nguồn của mỗi câu ghi ở "Căn cứ". Không có câu nào cần đoán luật tiền/quyền ngoài những dòng ghi rõ "luật nghiệp vụ".

## Bảng trả lời nhanh

| Mã | Câu (rút gọn) | Khuyến nghị | Chặn gói |
|---|---|---|---|
| W8-Q-T1 | Danh sách test xóa (tính năng đã bỏ) | duyệt từng dòng §T1 | T7 |
| W8-Q-T2 | Chấp nhận test còn đỏ có lý do (chập chờn, quyết định mở) | A | cổng cuối |
| W8-Q-AI1 | Ngưỡng ngắt mạch | A (5 lỗi/10 phút, nghỉ 5 phút) | — |
| W8-Q-AI2 | Ngưỡng và mức của luật thời hạn | A (2×, ≥ 1 tháng, `ASK_MORE`) | — (**luật nghiệp vụ**) |
| W8-Q-AI3 | Nội dung lưu đọc hóa đơn: bỏ cả kết quả? bản ghi cũ? | A | — |
| W8-Q-AI4 | Lỗi cấu hình/ủy quyền: dòng quay lại chờ hay thất bại | A (quay lại chờ) | A2 |
| W8-Q-AI5 | "Ngôn ngữ request" nghĩa là gì và thẻ cũ | A (`Accept-Language`, mỗi ngôn ngữ một thẻ) | A2 |
| W8-Q-AI6 | Ký hiệu `$` mơ hồ | A (USD, `NEEDS_CHECK` nếu có mã khác) | A4 |
| W8-Q-AI7 | B8 `ONE_MISSING` do BE suy | A (làm) | — |
| W8-Q-AI8 | B10 kỳ dạng khoảng ngày → tháng | B (không, tới đợt sau) | — (**luật nghiệp vụ**) |
| W8-Q-AI9 | B11 cờ "chữ từ OCR" ở contract | B (chưa) | — |
| W8-Q-X1 | Gia hạn: đường nào đang bỏ qua đối chiếu | xác nhận bằng test A6 | A6 |
| W8-Q-X2 | Thứ tự quyết định khi xác nhận sai người | A (422 như nay) | — |
| W8-Q-X3 | Đối soát "tại lúc xác nhận": dùng dữ liệu sẵn có hay thêm cột (migration) | A (dữ liệu sẵn có; thiếu thì hỏi lại) | A6 (phần XCK-04) |
| W8-Q-M1 | Nhãn hành động audit theo ngôn ngữ request | B (giữ tiếng Việt đợt này) | — |
| W8-Q-M2 | Nợ thông điệp 776 lỗi + 410 khóa còn lại | B (để sau) | — |
| W8-Q-S1 | Fixture mới song song `shared-demo-v5` rồi bỏ v4 | A | S0 (**chặn**) |
| W8-Q-S2 | Quy mô và quy tắc "2–3 bản ghi" cho luồng gắn người/phòng | A (1 bản ghi/ trạng thái, nhiều tác vụ/người) | S0 |
| W8-Q-S3 | Giữ ứng dụng nội bộ (K5) ngoài 10 SaaS | A (giữ) | S1 |
| W8-Q-S4 | `seed:reset` có tự xác nhận tên DB không | A (tự suy từ `.env.seed.local`, giữ mọi chốt khác) | S6 |
| W8-Q-S5 | F4/F5 trong `SIMULATED` rỗng: mô phỏng theo sha256 PDF demo | A | S4, A3S (**chặn**) |
| W8-Q-S6 | "Không hết hạn trước 30/12" vs trạng thái "sắp hết hạn" | A | S1, S3 |
| W8-Q-S7 | Giá mô phỏng của 14 gói | duyệt bảng SEED-TABLE §2 | S1 |
| W8-Q-D1 | Tên/đặt file hướng dẫn local và script bucket | A (`docs/guides/chay-local.md`, script vào repo) | D1 |
| W8-Q-L1 | Ai làm làn nào, dùng model nào | xem §L1 | — |
| W8-Q-B1 | Nợ ngoài danh sách Owner (handoff 28/11 §9, 30/11 §5) | A (gói N1 tùy chọn) | — |

---

## W8-Q-T1. Danh sách test xóa (**chặn T7**)

Căn cứ: Owner 30/11 ("chỉ xóa test của tính năng đã bỏ, kèm danh sách ứng viên"); handoff 28/11 §6 ("luật còn hiệu lực ⟹ sửa fixture"; xóa theo danh sách Owner duyệt); `project_wave8_test_cleanup`.
**Chưa mở từng file** — gói T7 xác minh trước khi xóa; bảng dựa trên tham chiếu `grep` trong `test/` và `src/`.

| # | File / nhóm | Vì sao ứng viên | Bằng chứng | Phân loại | Khuyến nghị |
|---|---|---|---|---|---|
| 1 | `test/integration/catalog/workspace-migration.integration-spec.ts` | Kiểm đường chuyển `plan_workspace_*` → workspace (đợt 3), bảng cũ chưa drop | tham chiếu `plan_workspace_profiles`, `plan_workspace_admins` | xóa **cùng migration drop bảng** (Prompt 4+6) | **Không xóa nay** |
| 2 | `test/integration/catalog/subscription-seat-increase-http.integration-spec.ts` (+ ca `tellSeatIncrease` trong 4 spec cạnh nguồn) | "Báo tăng seat" gọi trực tiếp, code chết R5 | handoff 28/11 §7.B R5; `tellSeatIncrease` ở 7 file | xóa **cùng code chết** (Prompt 4+6) | Không xóa nay; ghi `FIX-TEST-w8.md` nếu đỏ |
| 3 | Ca `SeatMonthPoolService` ở `test/integration/budgets/seat-month.integration-spec.ts` | Service chỉ test dùng (R20) | grep: 3 file | xóa **cùng code** (Prompt 4+6) | Không xóa nay |
| 4 | `test/integration/platform/unit-only-upgrade-history.integration-spec.ts` + `test/support/legacy-unit-only-fixture.ts` | Diễn tập nâng cấp dữ liệu "unit-only" đời cũ | chỉ một file dùng fixture cũ | **xóa nay nếu** migration tương ứng đã chạy ở mọi môi trường và Owner xác nhận không còn dữ liệu cũ | Hỏi Owner |
| 5 | `test/integration/organization/unit-only-cost-attribution.integration-spec.ts` | Dùng `legacy-service-account.ts` | 5 file dùng helper | **sửa** (luật còn), không xóa | Sửa |
| 6 | Ca K3 đầu vào (nếu còn) | `K3` bỏ khỏi enum đầu vào (W6) | `c-k3` đợt 6 | giữ ca "đọc K3 cũ" (đã có), xóa ca tạo K3 mới | Xác minh ở T6 |
| 7 | Cầu nối `test/support/legacy-perpetual-lot-bridge.ts` + trigger ở `disposable-database.ts` | Sinh lô cho K4 `PERPETUAL` chỉ ở test | handoff 28/11 §6 | **gỡ nay** (là helper, không phải test) | Gỡ ở T7 |
| 8 | Test dùng `legacy-pricing.ts` (`plan-terms-http`, `seat-baseline-contracts`) | Giá cũ | 4 file | **sửa**, không xóa | Sửa |

**Phương án:** A — chỉ **dòng 7** gỡ nay, mọi test còn lại sửa hoặc hoãn xóa tới Prompt 4+6 (an toàn, không mất độ phủ); B — duyệt xóa thêm dòng 4 (nếu Owner xác nhận); C — Owner gửi danh sách khác.
**Khuyến nghị: A**; nếu Owner chọn B, T7 xóa đúng các dòng được duyệt và ghi số `it(` trước/sau.

## W8-Q-T2. Chấp nhận test còn đỏ có lý do ở cổng cuối

Mục tiêu "0 đỏ **hoặc** mỗi test còn lại có lý do". Lý do hợp lệ đề xuất: (a) tính năng đã bỏ và Owner duyệt xóa chậm; (b) chập chờn có bằng chứng ≥ 2 run (`beneficiary-gone-cancellation` thứ tự UUID; `transfer-grace-regrant` 17–24h UTC); (c) chờ quyết định Owner đang mở.
**A (khuyến nghị):** chấp nhận ba lý do trên, ≤ 15 test, Owner ký từng dòng ở `FIX-TEST-w8.md`. **B:** bắt buộc 0 đỏ (kể cả chập chờn: phải sửa gốc, có thể cần đổi `src` — ngoài phạm vi đợt 8). **C:** ngưỡng khác.

## W8-Q-AI1. Ngưỡng ngắt mạch (vòng việc AI)

Đề xuất: **5** lỗi nhà cung cấp liên tiếp trong **10 phút** ⟹ nghỉ **5 phút**, thử một việc, thành công ⟹ mở lại. Lỗi tính: timeout, unavailable, cấu hình/ủy quyền; **không** tính lỗi DB thoáng qua, lỗi đầu ra model không hợp lệ.
**A (khuyến nghị):** như trên. **B:** 3 lỗi/5 phút, nghỉ 2 phút (nhạy hơn, dễ ngắt oan khi GPU lạnh 10–110 s). **C:** 10 lỗi/10 phút, nghỉ 10 phút.
Lý do A: khởi động lạnh có thể làm 1–2 lần timeout; 5 lỗi liên tiếp mới là sự cố.

## W8-Q-AI2. Luật "thời hạn xin so với thời hạn nêu trong lý do" — **luật nghiệp vụ**

Căn cứ: E2E #1 (model không bao giờ trả `CONTRADICTS`, TERM đúng 36,2 %); Owner 30/11 (chuyển sang code BE). Cần chốt **ngưỡng và mức thẻ**.

| Mục | Phương án |
|---|---|
| Ngưỡng lệch | **A (khuyến nghị):** `CONTRADICTS` khi `xin > nêu × 2` **và** chênh ≥ 1 tháng. B: `× 1,5`. C: `× 3`. D: mọi chênh lệch (ồn: "2 tháng" xin 3 tháng cũng lệch) |
| Mức thẻ khi lệch | **A (khuyến nghị):** `ASK_MORE` (mapping hiện có `REASON_CONTRADICTS_DATA`). B: `CONSIDER` (nhẹ hơn, không buộc hỏi thêm) |
| Xin **ngắn hơn** thời hạn nêu | **A:** không phát hiện (`CONSISTENT`). B: `CONSIDER` ("xin ngắn hơn cần?") |
| Xin **không thời hạn** mà lý do nêu thời hạn hữu hạn | **A (khuyến nghị):** `CONTRADICTS`. B: `SILENT` |
| Nhiều thời lượng/không rõ ("2 tháng thử rồi dùng lâu dài") | **A (khuyến nghị):** `SILENT`. B: lấy thời lượng **lớn nhất** để so |
| Đơn vị | tuần = 7 ngày, tháng = 30 ngày, quý = 3 tháng, năm = 12 tháng (**tự chốt**); "nửa năm" = 6 |

**Khuyến nghị gộp:** hàng A của mọi mục. Hằng số ở một file, đổi không đụng cấu trúc.

## W8-Q-AI3. Nội dung lưu của lần gọi đọc hóa đơn

Owner: chỉ giữ id tài liệu, hash, kích thước. Hai điểm chưa nêu:
1. **Kết quả đã chuẩn hóa** (`result`) có giữ trong `ai_invocation_contents` không? **A (khuyến nghị):** không — kết quả đã nằm ở `purchase_invoice_readings.fields`; B: giữ `result`.
2. **Bản ghi cũ** (đã có prompt/raw): **A (khuyến nghị):** giữ nguyên, không backfill, tự hết theo chính sách lưu của ai-purge; B: một lệnh dọn có Owner chạy (`ops:ai-purge`).

## W8-Q-AI4. Lỗi cấu hình/ủy quyền từ dịch vụ AI (401, 403, token sai, chưa cấu hình)

Owner: "không tiêu hao lượt thử lại". Hai cách hiểu:
**A (khuyến nghị):** dòng việc **quay lại chờ** (`PENDING`, `not_before` = lúc ngắt mạch kết thúc), `attempt` không đổi, không sinh dòng lượt 2; hết 15 phút chờ mà chưa chạy được ⟹ `AI.QUEUE_EXPIRED`. Khi sửa cấu hình, việc chạy tiếp.
**B:** dòng `FAILED` ngay (`AI.PROVIDER_UNAVAILABLE`) **không** có lượt 2 và `attempt` giữ 1; người dùng bấm đọc lại (hóa đơn) hoặc mở thẻ lại (phân tích). Đơn giản hơn nhưng thẻ phân tích hiện `admit()` trả luôn dòng `FAILED` đã có ⟹ không tự hồi phục sau khi sửa cấu hình.

## W8-Q-AI5. "Phân tích dùng ngôn ngữ của request"

Căn cứ: Owner 30/11. Request truy cập **không** có cột ngôn ngữ; "request" ở đây hiểu là **HTTP request** (`Accept-Language`).
**A (khuyến nghị):** `locale` lấy từ `Accept-Language` của yêu cầu mở thẻ/đọc hóa đơn (`vi` mặc định); vân tay thêm `locale` ⟹ **một thẻ mỗi ngôn ngữ** (mở bằng `en` lần đầu sinh thẻ `en` chờ vài giây, thẻ `vi` nền không đổi); quét nền dùng `vi`; câu luật của thẻ có bản `en`.
B: lưu ngôn ngữ ưa thích ở hồ sơ người dùng và dùng cho cả nền (cần cột/migration — ngoài phạm vi). C: chỉ đổi `locale` gửi model, giữ câu luật tiếng Việt.

## W8-Q-AI6. Ký hiệu `$` mơ hồ ở hóa đơn

`$` có thể là USD/AUD/CAD/SGD… **A (khuyến nghị):** ánh xạ USD nhưng ô `NEEDS_CHECK` nếu hóa đơn ghi mã tiền khác ở cùng tài liệu; **B:** `$` luôn `NEEDS_CHECK`. Các ký hiệu khác (`€ £ ₫ đ VNĐ`) ánh xạ thẳng.

## W8-Q-AI7. B8 — BE suy `ONE_MISSING` khi một quote của cặp là `null` (từ nhánh AI-upgrade)

Căn cứ: E2E #8 (cặp `ONE_MISSING` bị trả `DISTINCT`, `quoteA = null`); `docs/reviews/ai-upgrade-2026-12-01/SPEC.md` §4.1.
**A (khuyến nghị):** làm trong A5 (2 ca test, không nới `checkedPairs`). B: để cho prompt/ví dụ ở nhánh AI-upgrade xử lý.

## W8-Q-AI8. B10 — kỳ dịch vụ dạng khoảng ngày → tháng — **luật nghiệp vụ**

Căn cứ: Q7 của `ai-upgrade-2026-12-01/QUESTIONS.md` ("Nov 1 – Dec 1, 2026", "01/11/2026 – 30/11/2026").
**A:** khoảng bắt đầu ngày 1 ⟹ tháng của ngày bắt đầu; khoảng khác ⟹ `NEEDS_CHECK`. **B (khuyến nghị cho đợt 8):** giữ `NEEDS_CHECK` mọi khoảng (không đổi luật tiền kỳ ở đợt cuối; làm sau khi có thêm hóa đơn thật). Nếu Owner chọn A ⟹ thêm 0,5 giờ vào A4.

## W8-Q-AI9. B11 — cờ "chữ từ OCR" ở contract v2

Cần thêm trường tùy chọn vào trả lời (BE dùng `strictObject` nên là thay đổi contract hai phía). Chỉ có ý nghĩa khi nhánh AI-upgrade bật OCR.
**A:** làm ở đợt 8 (BE nhận trường tùy chọn, mọi ô từ OCR tối đa `NEEDS_CHECK`; +1 giờ làn AA). **B (khuyến nghị):** chưa — OCR mặc định tắt trên app dev; làm khi Owner chốt Q2 của AI-upgrade.

## W8-Q-X1. Gia hạn giữ đối chiếu — đường nào đang bỏ qua?

Owner: "gia hạn giữ đối chiếu". Chưa mở hết các đường (`renewal-request`, `renewal-apply`, ví dụ duyệt Request tiếp tục). Gói A6 viết test trước để chứng minh đường nào bỏ qua; nếu đường bỏ qua là **tiếp tục có chủ đích** (người giữ đúng gói đang gia hạn **là** gói cùng nhóm) thì đối chiếu phải loại gói đang gia hạn khỏi "đã giữ cùng nhóm". **Khuyến nghị:** loại đúng gói đang gia hạn; gói **khác** cùng nhóm vẫn tính (W5A-7). Owner xác nhận nếu muốn khác.

## W8-Q-X2. Xác nhận ngay lần đầu — sai người/sai câu

Owner: xác nhận gửi lần đầu được nhận. **A (khuyến nghị):** khớp đúng (Request, người, câu) ⟹ nhận; thừa/sai ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED` như nay. B: bỏ qua xác nhận thừa (im lặng) — dễ che lỗi client, không khuyến nghị.

## W8-Q-X3. Đối soát hóa đơn "tại thời điểm xác nhận" (**chặn phần W8-XCK-04**)

Cần lưu kết quả đối soát lúc Finance xác nhận để hóa đơn đã xác nhận không đổi khi dữ liệu IT/PDF đổi sau.
**A (khuyến nghị):** dùng dữ liệu **sẵn có** (audit lúc xác nhận ghi các giá trị khớp/lệch + cờ; đọc lại từ đó). **B:** thêm cột JSON `reconciliation_snapshot` vào hóa đơn (migration `20261216…`, backfill hóa đơn đã `CONFIRMED` bằng giá trị tính lại một lần, có thể sai so với lúc xác nhận thật). **C:** tính lại như nay, chỉ đổi mô tả (không đáp ứng yêu cầu Owner).
Nếu audit hiện chưa ghi đủ để dựng lại, A6 dừng và hỏi lại (không tự chọn B).

## W8-Q-M1. Nhãn hành động audit theo ngôn ngữ request (`GET /audit-actions`)

Hiện nhãn tiếng Việt, ~339 hành động.
**A:** nhãn `vi`/`en` theo `Accept-Language` (~339 nhãn tiếng Anh viết mới, +2–3 giờ làn AB, gate đồng bộ danh mục). **B (khuyến nghị):** giữ tiếng Việt đợt này (FE hiển thị tiếng Việt), thêm sau khi FE có yêu cầu; ghi nợ. **C:** `en` chỉ cho nhóm hành động AI/đối chiếu mới của đợt 5–8.

## W8-Q-M2. Nợ thông điệp ngoài nhóm Owner chọn

Còn **776** mã lỗi + **410** khóa thành công chưa có bản vi/en (`redesign-w6-2026-11-29/pkg/m-msg.md`; đợt 8 chỉ AI, phân tích quyết định, đọc hóa đơn, chính sách, `INTERNAL_SERVER_ERROR`, `AUTH.*`).
**B (khuyến nghị):** để lượt riêng sau FE chốt danh sách màn dùng; **A:** thêm đợt 8 theo nhóm module quan trọng nhất cho demo (ước 6–8 giờ, không phải 1,5). 

## W8-Q-S1. Fixture mới song song hay sửa tại chỗ (**chặn S0**)

`test/flows` (nightly 5 main flow), `test/support/seed-demo-v4-states.ts` và 4 spec `seed*` buộc vào mã `NV-DEV3`, `R01`… của `shared-demo-v4`.
**A (khuyến nghị):** tạo `shared-demo-v5` **song song**, giữ v4 tới S5, chuyển test, xóa v4 (tránh nửa vời; có thể quay lại). B: sửa `shared-demo-v4` tại chỗ (diff khó đọc, `flows` hỏng giữa đợt). C: giữ cả hai lâu dài (nặng bảo trì).
Hệ quả đã biết: đổi mã người ⟹ FE/Mobile và tài liệu demo (`API-Integration/demo/accounts.md`) cần cập nhật theo SEED-TABLE §1 — việc của lượt tài liệu FE sau khi code xong.

## W8-Q-S2. Quy mô và quy tắc "2–3 bản ghi mỗi trạng thái"

Với 4 phòng/4 Cost Center/20 người, một số luồng (đề xuất ngân sách theo phòng, nghỉ việc, điều chuyển, bàn giao IT, nhóm, phiếu) **không** có 2–3 bản ghi **cùng trạng thái**.
**A (khuyến nghị):** áp quy tắc 2–3 cho bản ghi **được thao tác** (Request, tác vụ, hóa đơn, báo lỗi, khuyến nghị…); luồng gắn đơn vị ít có 1 bản ghi/trạng thái hoặc nhiều tác vụ dưới một người; muốn thao tác lại ⟹ `pnpm seed:reset` (SEED-TABLE §0). B: tăng lên 5 phòng/25 người (vượt ràng buộc "15–20 người"). C: thêm phòng không trưởng/không Cost Center (SEED-TABLE §5) bằng cách bớt người ở phòng khác.

## W8-Q-S3. Phần mềm nội bộ `K5` ngoài 10 ứng dụng SaaS

Luồng Request nội bộ (`K5`, không phí, không kiểm ngân sách) cần một ứng dụng nội bộ. **A (khuyến nghị):** giữ "Cổng Nhân sự Nội bộ" (11 ứng dụng, 10 SaaS). B: bỏ — mất ca K5 trong demo.

## W8-Q-S4. Lệnh reset có tự xác nhận tên database không

`operational-commands.md`: reset local chỉ trong wrapper, xóa **chỉ khi gõ đúng tên database**. "Một lệnh luôn chạy" muốn không hỏi.
**A (khuyến nghị):** `pnpm seed:reset` đọc tên DB từ `DATABASE_URL` trong `.env.seed.local` và truyền `--confirm-reset <tên>` **sau** khi mọi chốt khác qua (loopback, `NODE_ENV=development`, không có API đang chạy, môi trường `LOCAL_TEST`); in tên DB trước khi xóa 3 giây (Ctrl+C hủy). **B:** giữ hỏi gõ tên (một lệnh nhưng có nhắc). **C:** thêm cờ `--yes` tường minh. Cần Owner sửa quy tắc trong `operational-commands.md` nếu chọn A/C.

## W8-Q-S5. F4/F5 trong chế độ `SIMULATED` đang rỗng (**chặn S4 và A3S**)

`simulatedInvoiceAnswer` trả hóa đơn không có trường nào ⟹ seed không thể có ô `VERIFIED`/`NEEDS_CHECK`, phiếu đối soát khớp/lệch.
**A (khuyến nghị):** mô phỏng **theo sha256** của PDF demo (bảng nhỏ, chỉ `SIMULATED`, gói A3S ≈ 0,5 giờ) — seed chạy được trong CI không cần model. B: bật `MODEL` khi seed (cần dịch vụ AI chạy, chậm, không lặp được trong CI). C: không seed dữ liệu F4/F5, chỉ chuẩn bị PDF và hướng dẫn demo bằng `MODEL`.

## W8-Q-S6. Mâu thuẫn "không hết hạn trước 30/12/2026" và trạng thái "sắp hết hạn"

Demo cần: cửa sổ Request tiếp tục đang mở, thuê bao sắp đến hạn, quyền sắp hết (SEED-TABLE §3.13, §3.15). Cửa sổ mở khi kết thúc ≤ N ngày, ngược với "không gì hết hạn trước 30/12" nếu seed gần 30/11.
**A (khuyến nghị):** mọi dữ liệu đang dùng kết thúc ≥ `max(30/12/2026, D0 + 45)`; trạng thái "cửa sổ đang mở" **không** seed (ghi §5), hiển thị chúng bằng kịch bản đẩy ngày hoặc seed lại gần ngày hết; riêng 2 bản ghi hạn có chủ đích sau 30/12. **B:** vài bản ghi cố ý hết hạn trong vòng 30 ngày (có `⚠`) để demo cảnh báo. **C:** bỏ ràng buộc 30/12, dùng `D0 + 45`.

## W8-Q-S7. Bảng giá mô phỏng (SEED-TABLE §2)

Giá làm tròn theo niêm yết công khai × ≈ 25.000 đ/USD, **không phải báo giá**. Owner/FE duyệt hoặc chỉnh từng dòng (đặc biệt Adobe 1.500.000, ChatGPT Team 625.000, Zoom 400.000). Ngân sách ENG 90, DES 52, FIN 14, ITO 25 triệu để đèn ngân sách đủ XANH/VÀNG/ĐỎ — chỉnh ở S1 theo kết quả thật.

## W8-Q-D1. Tên file hướng dẫn local và nơi để script bucket

`create-local-bucket.mjs` hiện ở `D:/FPT/FALL2026/Code/local-infra/` (ngoài repo, trỏ cứng `../BE-WDP`).
**A (khuyến nghị):** hướng dẫn mới `docs/guides/chay-local.md` (xóa `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` ở gốc), script vào `scripts/dev/create-local-bucket.mjs` (suy gốc BE từ vị trí file); bản ngoài repo Owner xóa tay. **B:** giữ tên file gốc, chỉ viết lại nội dung; script vẫn ngoài repo và chỉ sửa đường dẫn. **C:** hai bản (repo + ngoài).

## W8-Q-L1. Ai làm làn nào

| Làn | Tính chất | Gợi ý |
|---|---|---|
| TA, TB (test) | kỹ thuật, ít nghiệp vụ, nhiều vòng CI | Bảo/Codex (TA), Sonnet (TB); Opus review |
| AA (hạ tầng AI) | kỹ thuật + hạn mức/ngắt mạch | Bảo hoặc Owner + Sonnet; Opus review |
| AB (hậu kiểm, đối chiếu, thông điệp) | **nghiệp vụ** (đối chiếu, TERM, đối soát) | Owner + Sonnet; **không Fable** trừ khi Owner chỉ định (luật `TERM`/đối soát không phải tiền cực nặng) |
| SEED | kỹ thuật | Bảo |
| DOC | kỹ thuật | ai xong trước |

Chia hai người (Owner làn nghiệp vụ AB/AA-nghiệp vụ; Bảo làn kỹ thuật TA/TB/SEED/DOC) đúng `docs/guides/quy-trinh-code-ai.md`. Hai làn **không sửa chung file** (PLAN §3).

## W8-Q-B1. Nợ ngoài danh sách Owner 30/11 (handoff 28/11 §9, 30/11 §5)

Owner đưa danh sách đợt 8 **không** gồm các mục dưới; mặc định **ngoài** phạm vi. Đề xuất: gộp thành **gói N1 tùy chọn** (≈ 2 giờ, làn AB hoặc làn riêng) cho nhóm "BE nhận dữ liệu lỏng → 422" và "OpenAPI khai sai mã", vì chạm contract mà FE đang dùng; phần còn lại hoãn Prompt 4+6.

| # | Mục | Khuyến nghị |
|---|---|---|
| 1 | `licenseLotCreate` `requestId` với `STOCK`/`REPLACEMENT` ⟹ 500 (`license_lots_request_check`) ⟹ map 422 | **N1** |
| 2 | Điều chỉnh seat nhận `basis` + `delta` âm (`subscription-line-correction.service.ts:102-113`) | **N1** (luật tiền — cần Owner) |
| 3 | `subscriptionCreate` có `lines[]` bỏ qua `purchasedQuantity`/`unitPrice` gốc | **N1** |
| 4 | Grant `K1` kèm `subscriptionId` (`provisioning.policy.ts:128`) | **N1** |
| 5 | Gia hạn gửi cả `lines` và `choice` lệch nhau (`renewal-record.service.ts:201`) | **N1** |
| 6 | `NOT_RECOVERED` kèm `conditionNote` không bị từ chối (`device-return-task.policy.ts:76`) | **N1** |
| 7 | OpenAPI `licenseKeyImport` khai 404 sai mã; `subscriptionUpdate` khai mã không gặp, thiếu 409 `DUPLICATE_PLAN`; `licenseLotUpdate/Create` không khai `PRICE_NOT_VND`/`MONEY_*` | **N1** (chỉ OpenAPI) |
| 8 | `zod-validation.pipe.ts:13` chỉ trả `code`+`path` (tài liệu nói có `message`) | **N1** |
| 9 | D-15: lô duyệt chi giữ lỗi DB tạm thời = 500, phiếu trả `RETRYABLE` — "đồng nhất ở đợt 8" (Owner 29/11) | **N1** (đã có quyết định) |
| 10 | `ai-purge.arguments.ts:47` ngày UTC | **N1** (nhỏ, cùng họ "ngày theo múi giờ tổ chức") |
| 11 | Mã chết `SUBSCRIPTION_NEEDS_PLAN_ONLY`, `message` cũ `APPLICATION.RESPONSIBILITY_NOT_YOURS`, mã chết `SUBSCRIPTION_SEATS_REDUCED/INCREASED` | hoãn Prompt 4+6 (xóa code chết) |
| 12 | `grantable` của lô không trừ tác vụ cấp đang mở; `closedReason = REMOVED` không ai đặt; `LICENSE_LOT_IDLE_COST_HIGH` param; `SEAT_LEDGER_VENDOR_RECORDED` mở sai màn | hoãn Prompt 4+6 (review luồng) |
| 13 | `replayOutcome`/`RECORDED_AS` sang capability L0; spec `request-limits`; registry W4 gom file; mã nội bộ cũ trong tên test; ví dụ `POLICY.VERSION_CHANGED` | hoãn Prompt 4+6 |
| 14 | Test chập chờn `licensing/grant-block-lock-order` (sát 30 s) | nằm trong T3 nếu đỏ; không sửa riêng |
| 15 | `vendor-account-review-notices` (lỗi thời đợt 2), `transfer-grace-regrant` (UTC) | **đã vào** T4/T6 (test) |

**A (khuyến nghị):** duyệt N1 gồm mục 1, 3–10 (mục 2 cần Owner nói rõ luật); phần còn lại hoãn. **B:** không làm N1; mọi mục hoãn Prompt 4+6. **C:** Owner chọn từng mục.

---

## Tự chốt (không cần Owner; ghi để biết)

- Đơn vị thời lượng của luật `TERM`: tuần = 7 ngày, tháng = 30 ngày (W8-Q-AI2).
- Hằng số `AI_JOB_TIMING` (30 s, 150 s, 15 phút) giữ **đúng giá trị hiện có**; chỉ gom về một chỗ.
- Số operation giữ 486; không route mới; `Retry-After` và `Content-Disposition` là header.
- Thứ tự `heldBy`: theo `spend_batch_items.position` (đã dùng ở cùng file).
- Seed chạy `SIMULATED`; chuyển `MODEL` là việc vận hành (ghi runbook; thẻ đã có không tự soạn lại).
- Không mã nội bộ trong mô tả OpenAPI; mã nội bộ chỉ ở tài liệu đợt.
