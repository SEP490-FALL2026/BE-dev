# Decisions — invoice BE gate (03/12/2026)

## D-1 — Owner-approved EV-11 answer correction

Theo prompt Owner duyệt 03/12 và `AI-INV-PATH.md` §2.3: `Currency CAD $ 50.00` chỉ rõ `CAD`.
Sửa `parsed.header.currency.text`, `expected.currency`, description và layouts D1+D8 ở hai fixture; warnings vẫn rỗng theo layout policy.
SPEC và test D8 được đồng bộ. Giữ nguyên test `$` mơ hồ; không đổi parser tiền tệ.

## D-2 — D2 must preserve any source unit price needing review

Khi các PLAN cùng giá được gộp, `needsCheck` là OR của mọi dòng, không chỉ dòng đầu.
Nếu không, một đơn giá bị R1 hạ trên dòng sau vẫn có thể thành prefill `OK`.
Đây là truyền cờ nội bộ trong phạm vi prefill đã duyệt; không đổi API.

## D-3 — Parallel scope and publication

Ba agent làm các file độc lập: span guards, scorer và AI. Root giữ service/prefill/HTTP/fixtures, tích hợp, kiểm tra cuối và publication.
Chỉ agent span commit BE trong lúc triển khai từng luật; các commit BE còn lại do root thực hiện sau đó, không publish đồng thời.
Không mở PR hay merge; điều phối review/PR theo prompt.

## D-4 — Existing AI workspace artifacts

Các tracked `.pytest_temp` deletions có trước lượt làm việc được giữ nguyên và không stage.
Không khôi phục hoặc xóa artifacts của lượt khác. Báo cáo hash fixture tính từ git blob sau commit để tránh CRLF.

## D-5 — Review refinements preserve correct descriptions and tax names

R2 định vị cột tiền từ phải sang trái để số cuối tên trùng quantity/unitPrice không che mất mô tả bị cắt; bỏ cả ký hiệu `VNĐ`/`đ` đã được parser hỗ trợ.
R4 chỉ bỏ tỷ lệ được phân tách bằng khoảng trắng hoặc `(`. Regex minh họa `\s*` trong thiết kế không được dùng để cắt số thuộc tên, như `Sample Tax1` khi rate là 1.
Mỗi finding có test đỏ trước sửa, ca đối chứng không hạ ô đúng và commit followup riêng; API và contract giữ nguyên.

## D-6 — Tooling and task spend

`pnpm lint` hết heap mặc định 4 GB; chạy lại nguyên lệnh với `NODE_OPTIONS=--max-old-space-size=8192`, không thay luật lint.
Shell không có `uv`: AI dùng Python từ `.venv` với dependencies đã pin. Ruff duyệt các file Python tracked với `--force-exclude` để tránh artifacts pytest cũ không đọc được và vẫn giữ nguyên excludes.
Ngân sách Modal $2 tính theo chi phí phát sinh của task (chênh lệch before/after), không cộng lại chi phí các đợt trước; billed cost trước eval là $0.

## D-7 — R2 without a reliable pair of money columns

Chọn cặp đơn giá/thành tiền từ phải sang trái chỉ khi khoảng giữa không có chữ nội dung, tránh nhận nhầm số của footer cùng dòng.
Khi không có cặp như vậy, dùng lần in đầu tiên như hành vi cũ để không hạ mô tả đúng vì `Subtotal`/`Total` nằm phía sau; không đoán số thuộc tên khi thiếu bằng chứng cột.
Giới hạn này có `shortcut:` trong code; chỉ mở rộng khi có tọa độ cột đáng tin cậy. Ca footer, thiếu đơn giá/thành tiền, OCR và numeric-name có cặp đều được giữ bằng unit test.

## D-8 — Preserve legacy textSource compatibility

Kiểm tra schema thật cho thấy `textSource` là optional ở cả nhánh v1/v2; worker mặc định `PDF_TEXT` khi thiếu và giữ `OCR` khi được khai báo.
Giữ default tương ứng của scorer, không siết hoặc đổi wire contract. Thêm characterization cho response thiếu provenance và mẫu OCR rõ ràng.
Không coi giả thuyết ban đầu rằng schema bắt buộc `textSource` là một bug đã được xác nhận.

## D-9 — Printed multiplication operator is not a truncated description

Golden có `Canva Pro 10 x 12.00 = 120.00`: `x` ngay sau quantity và ngay trước cột tiền là dấu nhân, không phải token cuối bị mất của tên.
R2 bỏ cặp quantity/`x` chỉ trong vị trí đó; `Plan X 2 10 20` vẫn `AMBIGUOUS` nếu AI chỉ chép `Plan`.
Regression golden cho PDF_TEXT/OCR và các ca đối chứng đã đỏ trước sửa (3 lỗi), sau sửa cả năm file unit liên quan đạt 145/145.
Đây là sửa false downgrade trong R2 đã duyệt; CI phải chạy lại trên commit cuối, không dùng kết luận CI của SHA trước để mở live eval.
