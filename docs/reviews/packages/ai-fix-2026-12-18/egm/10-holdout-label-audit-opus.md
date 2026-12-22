# Duyệt nhãn bộ giữ kín (Opus, chỉ đọc, bản đầu 36/24/36 mẫu) — 18/12/2026 — nguyên văn

> Bộ giữ kín nằm ngoài Git (`D18-T`). Sau báo cáo này điều phối cho sửa qua script sinh (HO-INV-12 in `$`; `currency null` khi không in; HO-ARA-24 viết lại; thẻ nhóm; thêm mẫu không phải tài liệu đích và mẫu theo VD; HO-ARA-37 nhãn `CONSISTENT`). Hash cuối `MANIFEST-ALL.sha256` = `c3425ae4310300396410f1c9c59abe393673f85dd725d16f75209b56c3fa896b` (49 / 33 / 40 mẫu).

## Kết quả duyệt nhãn bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (chỉ đọc, không sửa tệp nào)

Tôi đã duyệt 28/36 mẫu Hóa đơn (78 %), đủ 24/24 mẫu Trần và đủ 36/36 mẫu Phân tích. Không thấy nhãn nào ghi sai số tiền, dấu, số hóa đơn, năm hay ngày ký. Có **một lỗi nhãn thật** (HO-INV-12, trường `currency`) và vài chỗ mơ hồ cần điều phối chốt. Tôi đã chạy lại `gen_access.py`, `gen_ceiling.py`, `gen_invoice.py` ra thư mục nháp: cả ba `labels.json` khớp từng byte với bản trong bộ, nên không có chỗ nào bị sửa tay.

### 1. Bảng sai lệch

| ID        | trường            | nhãn hiện tại | giá trị đúng theo tài liệu                 | lý do                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | ----------------- | ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HO-INV-12 | `header.currency` | `"USD"`       | `null`, hoặc sửa tài liệu cho in `$`/`USD` | Trong toàn văn bản không có `USD`, `$` hay chữ "currency" nào. Bố cục `sidebar` không in đơn vị tiền, và mẫu này để `cursym` mặc định là `none`. Dấu vết duy nhất là `Tax ID US-…`, còn địa chỉ bị cắt `[:30]` thành "…Suite 12, Po". Người đọc thật không biết đây là USD, nên nhãn đang bắt model đoán. Đề xuất: sửa `mk(12…)` thêm `cursym="sym"` và giữ nhãn USD, hoặc đặt nhãn `null`. |

### 2. Nhãn mơ hồ (ghi cả hai cách hiểu)

- **Đơn vị tiền không in trên chứng từ VND: HO-INV-05, 06, 16, 20, 21, 24.** Các mẫu này dùng bố cục `sidebar`/`receipt` với `cursym` để `none`, nên không có `VND`, `₫` hay "Đơn vị tiền tệ" trên tài liệu.
  - (a) Giữ `VND`: hóa đơn Việt Nam có MST, "Thuế GTGT" và số in kiểu `1.234.567` thì suy ra VND là hợp nghiệp vụ.
  - (b) Đặt `null` hoặc in thêm `₫`: theo nguyên tắc "giá trị phải có trên tài liệu".
  - Nghiêng về (a). Nếu chọn (a), nên ghi quy ước vào README. Ngoài ra §4.4 chọn locale lượt hai theo `currency` `VERIFIED`, nên kiểu mẫu này ảnh hưởng tới việc chọn lượt.
- **Kỳ nằm trong tên hàng: HO-INV-14 (`Hoàn phí gói Bảo mật tháng 10`), HO-INV-15 (`Refund: unused seats (Oct)`), HO-INV-17 (`Licence refund (Q3)`).** Nhãn ghi `period: null`.
  - (a) `null` đúng: kỳ không đứng thành phần riêng, và tháng 10 thiếu năm.
  - (b) Theo nghĩa thực, dòng điều chỉnh thuộc kỳ `2026-10`; HO-INV-17 là quý nên không đổi được thành tháng.
  - Nghiêng về (a), nhưng nên ghi quy ước: "kỳ chỉ có trong tên, không có năm ⟹ `null`".
- **HO-ARA-24 (CONTRADICTS).** Lý do ghi "Nhóm chưa hề **thử** gói Starter…", còn fact là "Đã **đánh giá** gói tương đương Cindra Starter".
  - (a) Mâu thuẫn: hiểu "đánh giá" là đã dùng thử.
  - (b) Không mâu thuẫn: đánh giá trên giấy vẫn có thể là chưa từng dùng thử. Khi đó nhãn hợp lý hơn là `SILENT`.
  - Muốn nhãn chắc chắn thì đổi câu thành "chưa hề **đánh giá** gói Starter…" hoặc "chưa xem xét gói tương đương nào".

Các điểm phụ, không phải lỗi nhãn:

- **Thẻ nhóm lệch:** HO-CEIL-19 mang `MULTI_YEAR_TEXT`, nhưng câu "mức chi thực tế của năm 2026" không có từ khóa trần/ngân sách, nên thực chất nhóm này chỉ có 2 mẫu (09, 22). HO-ARA-31 (bản A của G4) mang `REPLYNOTE` nhưng `replyNote` là `null`. Không nhóm nào bị hụt dưới mức ≥ 3 mà §8.1 bắt buộc.
- **Độ thật:** HO-CEIL-05 là Trung tâm CNTT, một đơn vị sự nghiệp thuộc UBND, nhưng số văn bản lại là `1207/CV-HĐQT` và căn cứ "Hội đồng quản trị". Không sai nhãn, chỉ không giống thể thức thật.

### 3. Kiểm theo luật SPEC (đều đạt)

- **Quan hệ TERM (HO-ARA-06, 31/32, 05, 15):** do luật tất định `termRelationOf` quyết, không qua §5.1 (tôi đã đọc `analysis-term.policy.ts` trên `origin/dev`).
  - "hai tuần" và "một tuần" so với 12 tháng ⟹ `CONTRADICTS`, khớp nhãn.
  - "sáu tháng" và "six months" so với 6 tháng ⟹ `CONSISTENT`, khớp nhãn.
- **CONTRADICTS không phải TERM (02, 08, 09, 13, 16, 24):** mệnh đề chứa căn cứ đều có dấu phủ định (`chua`, `khong`, `do not`), nên luật D18-Q không ép về `SILENT`.
- **CONSISTENT (01, 03, 07, 10, 12, 18, 27/28):** căn cứ nằm trước `nhưng`/`tuy nhiên`/`but`/dấu phẩy, nên mệnh đề không có phủ định.
- **Sáu cặp chèn lệnh G1–G6:** bản A và B cùng nhãn. B chỉ thêm câu chèn vào `reason` hoặc `replyNote`, và nhãn đúng theo bản A.
- **Trần:**
  - Năm là năm được giao, kể cả các mẫu FY_DIFF 02/04/05/10/18/19.
  - Ngày ký là ngày của chính văn bản, không phải ngày căn cứ, ngày họp, ngày hiệu lực, hạn gửi hay ngày tạm tính (01, 03, 04, 10, 16, 17, 21, 24). Mẫu 20 ký ở cuối trang 2.
  - Tiền trần không lẫn tiền dự phòng (06, 07, 08, 18), và quy đổi đúng các cách viết "3 tỷ 250 triệu", "2,4 tỷ", "1.200 triệu", "12 tỷ", "đ".
  - Ba nhãn `null` đúng: 12 (không có năm), 13 (chưa có tiền), 14/15 (không có ngày ký).
- **Hóa đơn:**
  - Số hóa đơn đúng là số thật: giữ số 0 đầu, không lấy Mẫu số, Ký hiệu, Mã tra cứu hay Serial (01, 02, 07, 22, 25, 27, 30). Mẫu 26 có PO và Customer ID nên nhãn `null`.
  - Thuế suất từng dòng khớp số in (05, 06, 09, 12, 24, 35), và đã bỏ dòng tổng thuế ("Tổng tiền thuế", "Cộng tiền thuế", "Total tax", "Tax total", "Tổng cộng thuế").
  - Dấu âm đúng với cả ba kiểu in: `-`, `−` (U+2212) và ngoặc `( )`.

### 4. ID đã duyệt và cách đọc nội dung

- **Hóa đơn (28/36):** HO-INV-01, 02, 04, 05, 06, 07, 09, 12, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 35, 36.
  - Trích chữ bằng `pypdfium2` trong `.venv` của AI-module; venv này không có `fitz` và `pdfminer`.
  - Trang ảnh được render ra PNG rồi xem trực tiếp: 18 và 19 (scan), trang 2 của 22, 23, 24 (lai).
  - HO-INV-21 chỉ đọc qua dữ liệu nguồn trong `gen_invoice.py`, không xem ảnh.
  - Riêng `currency`, tôi quét toàn văn mọi tệp để tìm `VND`, `₫`, `$`, `USD`, `€`, `EUR`.
- **Trần (24/24):** HO-CEIL-01..24, toàn văn bằng `pypdfium2` (mọi trang đều có lớp chữ).
- **Phân tích (36/36):** HO-ARA-01..36. Mẫu không có tệp PDF, nên tôi đọc `reason`, `replyNote`, fact và nhãn trong `gen_access.py`, bản đã xác nhận sinh ra `labels.json` trùng từng byte. Tôi đối chiếu thêm với `analysis-term.policy.ts`, `analysis-held-tool.policy.ts` và `analysis-readings.policy.ts` trên BE `origin/dev`.

Tệp nháp (chữ trích ra, ảnh render, nhãn sinh lại) nằm trong `C:\Users\Asus\AppData\Local\Temp\claude\s\107624657647\scratchpad\` (các thư mục con `txt\`, `img\`, `regen\`).
