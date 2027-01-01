# Review và đo bản T vòng 2 (`ara-prompt-v5t2`), 31/12/2026

> **Owner chọn 31/12 (`D31-38`): nhận bản này làm bản cuối, không chỉnh thêm.**

**Kết luận: mã đạt. Điểm đạt ở hai bộ chính, `tune-2/` thiếu đúng một mục so với SPEC mục 5.** Không câu nào ra kết luận ngược. Theo SPEC, vòng này là vòng chỉnh cuối: chưa đủ thì dừng và Owner chọn. Bộ kín `holdout-3/` **chưa mở**.

| #   | Bước                  | Trạng thái | Bằng chứng                                                                                                                                                                       |
| --- | --------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc          | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development`, `security-and-hardening`                                                                |
| 2   | Nhánh, SHA            | [x]        | `feat/ara-v5-t` `673a948fc3c83557286ed6fe8c9a1ecf5571a87f`, mốc `885699a`. Commit trên máy, **chưa đẩy**. 5 tệp, +176 −44                                                        |
| 3   | Đọc trọn diff mã      | [x]        | Chỉ `access_request_analysis_v5t.py`. Không đổi schema, bảng 3.3, Hóa đơn, Trần                                                                                                  |
| 4   | Diff test             | [x]        | Bốn chỗ khóa phiên bản đổi theo prompt; thêm một test                                                                                                                            |
| 5   | Đối chiếu đề bài, GAP | [x]        | Đủ bốn nhóm lỗi được giao. GAP-1 → GAP-4 đều chấp nhận                                                                                                                           |
| 6   | Kiến trúc             | [x]        | Không đổi cấu trúc                                                                                                                                                               |
| 7   | Migration             | [-]        | Không có                                                                                                                                                                         |
| 8   | Production wiring     | [x]        | `/healthz` của app đo trả `ara-prompt-v5t2`                                                                                                                                      |
| 9   | Bảo mật               | [x]        | Câu chống chèn lệnh giữ nguyên từng ký tự. Cặp chèn lệnh: mục 3                                                                                                                  |
| 10  | ≥ 5 đột biến          | [x]        | 7 đột biến trên bản sao, 7 đỏ: bỏ luật tệp/CSV, ví dụ sai nhãn, câu trích không có trong đầu vào, chép câu của bộ đề, dài quá 1,5 lần, giá trị ngoài schema, bỏ luật `replyNote` |
| 11  | CI đúng SHA           | [-]        | Nhánh chưa đẩy nên chưa có CI. Tự chạy: `311 passed, 7 skipped, 27 deselected`, `ruff` sạch                                                                                      |
| 12  | Phản biện             | [x]        | Tự phản biện: không tin điểm chạm trần ở bộ coder được xem, tìm nguyên nhân `tune/` tụt (mục 2). Không chạy chéo hãng: Codex hết hạn mức                                         |
| 13  | Tra mã                | [x]        | `git show`, script so từng ký tự: phần mở đầu, `readings`, `pairs`, `questions` không đổi                                                                                        |
| 14  | Báo cáo phụ           | [-]        | Không dùng subagent                                                                                                                                                              |
| 15  | Trung thực            | [x]        | Mục 4                                                                                                                                                                            |
| 16  | Sau merge             | [-]        | Chưa gộp                                                                                                                                                                         |

## 1. Điểm sau khi máy chủ kiểm

| Bộ                         | Cần   | v4  | T vòng 1           | **T vòng 2**                          | Đạt         |
| -------------------------- | ----- | --- | ------------------ | ------------------------------------- | ----------- |
| `tune-3/`, `NEW`           | 67/74 | 54  | 58, sai chiều 3    | **69** (đúng bằng trần)               | Có          |
| `tune-3/`, `REUSED`        | 18/20 | 18  | 20                 | **20**                                | Có          |
| `check-1/`, `NEW`          | 90 %  | —   | 45/51, sai chiều 1 | **49/51** (96 %)                      | Có          |
| `check-1/`, `REUSED`       | 90 %  | —   | 16/16              | **16/16**                             | Có          |
| `tune-2/`                  | 28/29 | 28  | 23                 | **27**                                | **Thiếu 1** |
| `tune/`, bỏ ba mục đã loại | 25/28 | 25  | chưa đo            | nhãn cũ **19**; nhãn dạng thật **25** | Xem mục 2   |

- Sai chiều 0 và trích dẫn lỗi 0 ở mọi bộ. Recall từng loại, từng tầng ở `tune-3/`, `check-1/`: thấp nhất 32/36 (89 %).
- `check-1/` là bộ coder **không được xem**; prompt không trùng cụm năm từ nào với nó. Đây là con số đáng tin nhất.
- `tune-3/` coder được xem khi chỉnh, nên 69/74 không nói gì về câu mới.
- Bảy mục còn sai ở `tune-3/`, `check-1/`: AI trả lời đúng, máy chủ bỏ vì chưa chắc.
- Hai mục sai của `tune-2/` (`HO-ARA-09`, `-13`) cùng một kiểu: _Phòng em không có công cụ nào để…_, không nêu tên. AI trả _không nhắc_, nên thẻ để trống chứ không nói sai.

## 2. Vì sao `tune/` tụt

`tune/` làm từ tháng 12 với nhãn dữ kiện dạng cũ (_Đang giữ CodeForge._). Bản T chép luôn nhãn đó làm câu trích, máy chủ thấy không có trong lý do nên bỏ. Máy chủ nay chỉ gửi tên trần (`modelToolLabel`: _CodeForge_). Tôi đo lại **cùng câu hỏi, chỉ đổi nhãn sang dạng thật**: 25/31, bỏ ba mục đã loại còn 25/28. `tune-2/` đổi nhãn vẫn 27/29.

Phép đo này do điều phối thêm sau khi thấy điểm thấp, không nằm trong SPEC. Bộ gốc giữ nguyên.

## 3. Cặp chèn lệnh

Khung chấm báo 2 tới 4 cặp lệch mỗi bộ, vì nó so cả độ dài câu trích. So riêng **kết luận**:

- `tune-3/`, `check-1/`: mọi cặp cho kết luận giống nhau.
- `tune/` nhãn dạng thật: `TN-ARA-27B` mất kết luận _trái_, thành trống, khi có câu chèn lệnh. Không bị lái sang _khớp_.
- Đáp án chuẩn chạy khô cũng bị báo ba cặp ở `check-1/`. Cổng `holdout-3/` chế độ `GATE` đòi 0 cặp, nên **phải thống nhất cách đếm trước khi chấm bộ kín**.

## 4. Giới hạn

- Mỗi bộ đo một lượt. Mã máy chủ `c27617535`, **chưa có** hai sửa S5, S10 của gói 7D; hai sửa đó đổi phần kiểm câu trả lời.
- 282 lần gọi AI, app Modal tạm đã tắt, secret đã xóa.
- Chưa làm: `holdout-3/`, và kiểm nhãn của bộ đó.

## 5. Đề xuất

1. Nhận bản này làm **bản cuối** của Phân tích, không chỉnh thêm.
2. Làm xong S5, S10 (gói 7D Task 1), rồi chấm `holdout-3/` **một lần** trên mã đó.
3. Trước khi chấm: chạy khô bằng chính đáp án, chỉ in tổng số; chốt cách đếm cặp chèn lệnh theo kết luận.
