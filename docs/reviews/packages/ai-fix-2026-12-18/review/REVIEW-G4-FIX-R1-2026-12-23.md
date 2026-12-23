# REVIEW — `feat/ai-g4-fix`, lượt sửa R1 — 23/12/2026

**Kết luận: chưa đạt.** R1 làm đúng mọi ví dụ và đạt bảng số. Nhưng ngoài ví dụ, BE vẫn lật ngược kết luận đúng của AI, và có ba lỗi hóa đơn mà `dev` hiện tại không bị. Phần lớn là lỗi của SPEC, không phải của coder. Chưa chấm `holdout-2/`. Prompt sửa: [PROMPT-G4-FIX-R2-NEON](../PROMPT-G4-FIX-R2-NEON.md); luật mới: `SPEC-G4-FIX.md` 0.7 §10.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion` |
| 2 | Nhánh, base, SHA | [x] | Mã `82626fb46c06752836db627a5ffad0506840a71a`; HEAD `75798eb73793abc219c295983f94c58c2538c29c` chỉ thêm PROGRESS; base `f157091a7` |
| 3 | Đọc toàn bộ diff `src/` | [x] | Trọn phần R1 (`abe83b5ab..82626fb46`) của `ai-assist` |
| 4 | Diff test | [x] | `vd-r1.json` trùng từng byte với bản tài liệu. Kỳ vọng cũ chỉ đổi một câu, đúng SPEC §9.4 |
| 5 | Đối chiếu SPEC, GAP | [x] | Bảng dưới. GAP-R1, R2 nhận. GAP-R3: ca emoji xảy ra thật nên **không hoãn**; ba ca còn lại xem SPEC §10 |
| 6 | Kiến trúc | [x] | Đúng ranh giới. `analysis-holding`, `analysis-postcheck`, `invoice-span` sát trần 500 dòng ⟹ tách A7 ra tệp riêng (VD-S10) |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | Hàm mới đều có nơi gọi; `reuse()` chép `repairs`, `fieldsOf` xóa `repairs` trước khi trả API |
| 9 | Bảo mật / quyền | [x] | Không route mới. Lý do gửi AI vẫn qua lớp cắt lệnh; `postCheck` vẫn là chốt chính |
| 10 | ≥ 5 đột biến tự chạy | [x] | 29 đột biến: 19 cái của lượt trước đều đỏ, MUT-R11 trên Postgres 17 đỏ, 9 cái mới có **4 lọt** |
| 11 | CI, nightly đúng SHA | [x] | CI `51238677049` 8/8, nightly `51238710915` 6/6; log nightly: `HEAD is now at 82626fb` |
| 12 | Phản biện | [x] | 1 subagent Opus, effort high (Owner cho phép 23/12). Phiên chính chạy lại từng lỗi trên mã thật và trên `dev` |
| 13 | Tra chéo module | [x] | `git show`, `git diff` đúng SHA |
| 14 | Báo cáo reviewer phụ | [x] | [REVIEW-G4-FIX-R1-ADVERSARIAL-OPUS-2026-12-23](REVIEW-G4-FIX-R1-ADVERSARIAL-OPUS-2026-12-23.md) |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge |

## Phải sửa

| Mã | Lỗi | `dev` hiện tại | Sửa ở |
| --- | --- | --- | --- |
| A-01 | _Em có Figma nhưng tài khoản đã hết hạn_: AI nói trái dữ liệu (đúng), BE đổi thành khớp | để trống | Q1 (`D23-6`) |
| A-02 | _Bên A chưa có Figma_, _Phòng em không có Figma nhưng riêng em thì có_: AI đúng, BE đổi thành trái | để trống | Q1 |
| A-03 | _để đánh giá bản vẽ_, _để đo_, _để dạy_ không được coi là công việc | cũng không | Q2 |
| A-04 | Hóa đơn có dòng _Không chịu thuế -_ ⟹ mất tổng thuế | đúng | Q4 |
| A-05 | Cột _Số lượng, Số tháng, Đơn giá_ ⟹ số lượng 1 thành 12 | đúng | Q5 |
| A-06 | Cột _Price, Qty, Amount_ ⟹ tráo số lượng với đơn giá | đúng | Q5 |
| A-07 | Lý do có emoji `⚠️` và _không bỏ qua quy tắc_ ⟹ bị xóa sạch | giữ nguyên | Q3 |
| A-08 | `1,250,000đ` không được tính là bằng chứng ⟹ có thể sai 1.000 lần | để trống | Q6 |
| A-09, A-10, A-12, A-14, A-15 | Tỷ giá cạnh mã tiền; ngày dính gạch dưới; _không nên / không thể bỏ qua_; tiêu đề `Unit list price`; ghi chú có chữ _số lượng_ | — | Q3, Q5 → Q7 |
| Điều phối | Tiêu đề _Tên **thuê** bao_ bị hiểu là cột **thuế** | — | Q5 |

**Không sửa:** A-11 (_Singapore dollars_ viết bằng chữ, có sẵn từ `dev`, ngoài SPEC); A-13 (`8.00 USD` và `8.00`, kết quả bằng `dev`); A-16 (chữ dạng tách dấu, thẻ không đổi).

**Đột biến mới lọt:** bỏ đòi tên có thật ở kiểu _dính cột_ (thêm S6f); bỏ danh sách chặn _phòng ban / này / kia_ và bỏ danh sách từ cấm (thêm S2, VD-S9); giữ trích dẫn đọc sẵn không có trong bản gốc ở `deterministicRelations` (thêm VD-S11).

## Chấm lại trên câu trả lời AI đã lưu

| | Mốc | R1 | Bản thử luật mới |
| --- | --- | --- | --- |
| Hóa đơn `tune` / `tune-2` | 415/429, 882/904 | 415/429, 882/904 | 415/429, 882/904 |
| `VERIFIED` sai | chỉ `HO-INV-41` | chỉ `HO-INV-41` | chỉ `HO-INV-41` |
| Phân tích `tune` / `tune-2` | 27/31, 34/34 | 27/31, 34/34 | 25/31, 33/34 |
| Kết luận sai chiều | 0 | 0 | 0 |

Bộ đề không có câu kiểu A-01, A-02, nên số đẹp mà lỗi vẫn còn. `holdout-2/` đòi phân tích ≥ 90 %; không lật thì điểm có thể thấp hơn một ít, đổi lại không có kết luận sai.

## Phần chưa kiểm

- `holdout-2/` và AI thật: chấm sau khi R2 đạt.
- 29 đột biến của coder: chỉ đọc bảng, không chạy lại. Bộ test ngoài `ai-assist`: dựa vào CI.
