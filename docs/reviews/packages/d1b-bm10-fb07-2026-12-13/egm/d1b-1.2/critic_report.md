# Stage 7 — Critic Review — Đợt 1b SPEC 1.2 (13/12/2026)

FeatureRange 1-184. Reviewer Sonnet: `egm-design`, `egm-structural`, `egm-style` (3 reviewer phải chạy lại sau giới hạn 5 giờ).

## egm-design — 3 Blocker, 10 Major, 9 Nit

- **B1 — cờ đỏ lệch với chặn ở gửi:** `belowCarriedOver` (`baseline-flags.service.ts:39-46`, `version-view.service.ts:88`) chỉ dùng `carriedOver`; SPEC sửa mô tả cờ thành "chặn khi gửi (gồm khoản chờ)" ⟹ VD-47 cờ `false` nhưng gửi bị 409. Chọn: mở rộng cờ + `carriedOverShortfall` dùng chung hàm thuần với `send`, hoặc giữ cờ cũ + trường `pendingShortfall` riêng — **hỏi Owner**. Nêu hàm đọc `pendingCarriedOver`.
- **B2 — trần đọc là `sizeBytes` mà DTO cho tới 1 GB** (`budget-attachment.dto.ts:9`; thực tế `DOCUMENT_MAX_SIZE_MB` 10 ở khai báo — cần đối chiếu). Đề xuất hằng số trần BM-10 riêng + đọc thân có giới hạn.
- **B3 — chi phí CPU:** zip guard `inflateRawSync` + `exceljs.load` trên luồng chính; 20 MB XML hợp lệ ⟹ vài giây CPU; quét 200 × 20 chỉ sau khi tải cả workbook. Đề xuất trần giải nén BM-10 thấp (2 MB) + giới hạn số lần đọc đồng thời toàn cục.
- **M4** khóa 429 trong bộ nhớ (nhiều instance, nhả trong `finally`, nộp không có khóa). **M5** khe đọc ngoài giao dịch: ghim `sizeBytes`/`finalObjectKey`; so tổng trong giao dịch bằng cùng `total` sẽ ghi. **M6** nộp đôi: ghi rõ lỗi không để lại gì. **M7** bước (b) chạy ngoài giao dịch dùng hàm nào (hàm hiện nhận `tx`); cấm đọc kho lưu trữ trong `runner.run`. **M8** `form-check` 404 cho mọi trường hợp — nói rõ cố ý giấu tồn tại. **M9** giá trị ô do người dùng chọn (chỉ kiểm nhất quán); chuỗi lưu `form_lines` nên chặn tiêm công thức; `actual` vọng nội dung tệp; đọc rich text/hyperlink/shared formula như `cellText`. **M10** `form_lines` JSONB không giữ `bigint` ⟹ tiền là chuỗi thập phân; đề xuất cũ null; 2 cột nhỏ cho danh sách. **M11** breaking: đề xuất cũ, seed cần `exceljs`, fake phải giữ byte thật, đếm tệp test thật. **M12** khoản chờ đọc trong `yearLock` là ảnh chụp; `BaselineFlags.of` không nhận `tx`. **M13** `warnings` cần registry ví dụ `budgetVersionIssue`.
- **Nit:** `superRefine` gắn vào cả hai schema; >200 dòng nên `TOO_MANY_ROWS`; `"1,500"` mơ hồ; `amount` thiếu ở `form-check`; `LD-n`; cắt `actual` 100 ký tự; không `If-Match`; thiếu phương án/không-mục-tiêu; không có kế hoạch quay về cho trường breaking.

## egm-structural — 0 Blocker, 6 Major, 9 Nit

Thiếu "Phương án đã loại", "Rủi ro", "Không làm"; **VD-33, VD-34 thiếu số đề nghị** (với 70.200.000 cả hai phải có thêm `TOTAL_MISMATCH`); **MUT-2 không bị VD-32 giết** — cần VD-34 sửa lại; nhiều yêu cầu không có VD (`readObject`, `NOT_A_FORM`, `REQUIRED_EMPTY`, `WRONG_TYPE` ≤ 0/Date/bool, `CURRENCY_NOT_REPORTING`, `finalObjectKey` null, khóa 429, trường danh sách, thứ tự trần/sàn, `warnings` rỗng, `form-check` không `amount`) và nhiều VD không có MUT; **VD-49 thiếu `carriedOver`**; §4 hợp đồng chưa liệt kê mã lỗi, mã thành công `BUDGET_PROPOSAL.FORM_CHECKED`, schema `issue`/chi tiết/danh sách; `LD-n` treo; D12-15, D13-32 chưa gắn mục. Nit: mã lỗi viết tắt; tham chiếu "Đợt 1 §4.2.3" thiếu bản; đánh số VD; tách VD gộp; VD-36 mức test.

## egm-style — 4 Blocker, 14 Major, 9 Nit

- **B (lựa chọn cho coder):** "fake/MinIO" ở helper test; "bỏ 'dòng cân' nếu làm lệch"; `HeadObject`/`ContentLength` "/" và "không có"; "owner thư mục … gần nhất — mục bỏ nếu không có".
- **M:** "`seats`, `giá` phải > 0 ⟹ không là `WRONG_TYPE`" đọc hai nghĩa; "cột 1"; lỗi cấp tệp dừng đọc hay gom tiếp; thứ tự cắt 50 + bảng trường theo `kind`; "minor VND"; thuật ngữ (số đề nghị, base, reserve, carriedOver, FIN…); bước (b) quá đặc; ánh xạ lỗi `readObject`; hình `lines[]`, `linesTotalMinor`, khi nào `formTotalMinor` null, khóa nhả `finally`; nộp lại ghi đè, đề xuất cũ null, trường nào cắt 200; chữ OpenAPI thay thế; mô tả cờ phải tiếng Anh; `APPROVED`/`PENDING_SPEND`; "Vi phạm trần năm báo trước" hai nghĩa; `warnings` rỗng là `[]`; "xem trước khi tải tệp"; VD-49/VD-38/VD-39 đầu vào.
- **Nit:** số dòng sẽ lệch sau Đợt 1; "không bao giờ qua `send`" (hiệu chỉnh); "chỉ phát mã trong giao dịch"; biên số; ánh xạ nhãn ⟹ trường; trần quét; tên tệp ở mục 1; "25/25"; đường dẫn test; cột "Chạy"; §9 không thuộc coder.
