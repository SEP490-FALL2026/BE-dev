# Review gói vá nợ máy chủ, phần của Neon (02/01/2027, tối)

**Kết luận: CHƯA ĐẠT.** Mười hai việc (N1 → N7, N9, N13, N15 → N17) đúng phần lớn. Còn bảy lỗi chạy, ba lỗi test, và ba chỗ Owner vừa chốt thêm.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                         |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                  |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-may-chu` `72ec01aa519a14dd3ff324a8cac5ebbc4aceda3b`, gốc `167b668ad`, 142 tệp                                                                           |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc trọn phần xóa, bao phủ, kết luận thu hồi, N2, N7, N13, N15, N16, N17 và diff các DTO của N3; N5, N6, N9 đọc cả ở hai subagent. `prisma/` không đổi |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Không ca đang chạy nào mất. Các ca bỏ đều là `it.skip` cũ của `MF-2`, `MF-3`, đúng SPEC N4. Nội dung test chủ yếu do subagent đọc                                  |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Mọi mã VD có test. GAP-1 → 6, 8, 9 duyệt; GAP-7 thành `D02-18`. Coder không ghi GAP khi đổi độ tin cậy và khi `VD-N1f` so hai người                                |
| 6   | Kiến trúc                       | [x]        | Hai job mới và `vendor-suspension` đúng tầng, không vòng                                                                                                           |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                           |
| 8   | Production wiring               | [x]        | Hai job đã đăng ký và chạy ở API; route và trường mới có trong `openapi.json`                                                                                      |
| 9   | Quyền, bảo mật                  | [x]        | Email toàn khổ lọt chặn của N2 (tái hiện). Câu lỗi không lộ tên người                                                                                              |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 12 cái: 11 bị bắt (một cái chỉ unit bắt), **1 sống**: bỏ `ended_at IS NULL` của N17. Bản gốc 21/21                                                                 |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53213136127` và nightly `53215806347`, `success`, đúng SHA; đã xem từng job                                                                                    |
| 12  | Phản biện                       | [x]        | Hai subagent Opus `high`, chia phần; phiên chính tự chạy lại các lỗi chính. Không chạy chéo hãng                                                                   |
| 13  | Tra chéo                        | [x]        | Gộp thử với nhánh báo cáo tiết kiệm: bốn tệp cùng thêm dòng                                                                                                        |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-NO-XOA-DU-LIEU-ADVERSARIAL-OPUS-2027-01-02.md`, `REVIEW-D7-BAO-CAO-VA-NO-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                    |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                                              |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                           |

## 1. Lỗi phải sửa

| #    | Chuyện gì xảy ra                                                                                                            | Kiểm bằng                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| C-R1 | Tệp nhân viên 3 dòng đã bị dọn, bấm kiểm lại thì thành tệp 0 dòng, xác nhận được                                            | Tái hiện qua API: 3 → 0, trả 200           |
| C-R2 | Lan đã nghỉ và đã dọn, màn tổng quan vẫn ghi _có số liệu, 0 ngày_                                                           | Tái hiện trên DB                           |
| C-R3 | Nhập báo cáo tháng 1 đóng nhầm đề nghị thu hồi _không dùng 6 tháng_                                                         | Tái hiện trên DB                           |
| C-R4 | Khớp yếu (`MEDIUM`) thành `HIGH` chỉ vì đã xóa ngày dùng                                                                    | Subagent chạy hàm thật, phiên chính đọc mã |
| C-R5 | Báo cáo cũ không ghi workspace làm `HIGH` thành `MEDIUM`                                                                    | Như trên                                   |
| C-R6 | IT cấp cho An bằng `ｂinh@co` (chữ _b_ toàn khổ) thì được nhận, trong khi `binh@co` bị chặn                                 | Tái hiện trên DB: 201 và 422               |
| C-R7 | Cảnh báo tên dòng không cắt chữ, có thể dài 60.003 ký tự                                                                    | Subagent đo, phiên chính đọc mã            |
| NO-1 | `VD-N4c` xanh cả khi bỏ luật _còn quyền thì không đóng hồ sơ_                                                               | Đọc mã                                     |
| NO-3 | `VD-N16b` không giữ bốn luật mà tên test nói                                                                                | Subagent: 5/6 đột biến sống                |
| T    | Thiếu test: `sourceCoverage`, múi giờ, lô trên 5.000, tệp hãng đã hủy, `clipVendorWindows`; `VD-N1f` so hai người khác nhau | Đọc test                                   |

## 2. Owner đã chốt

- `D02-15`: email đổi chủ thì tách theo ngày. Tái hiện trên DB: 2 ngày dùng của Minh còn 0.
- `D02-17`: đổi nguồn báo cáo vẫn là _lâu không dùng_. Tái hiện trên DB: trước dọn `G4` `REVIEW`, sau dọn `G3` `ACTION`. Thử sửa một dòng: sau dọn `G4` `REVIEW`; 272 ca unit và 5 ca integration vẫn xanh.
- `D02-18`: xem trước điều chuyển không liệt kê ghế đang cấp dở.

## 3. Phạm vi

- Không chạy trọn bộ integration trên máy; dựa vào CI và nightly.
- Chấp nhận: ánh xạ đổi giữa ngày dùng cuối và mốc 6 tháng thì sau khi xóa không phân biệt được, độ tin cậy có thể là `HIGH`.
- **Khi lên máy chủ:** job xóa chạy 5 phút sau khi API khởi động và không có công tắc. Đếm số dòng quá hạn và sao lưu trước. Ghi vào việc F3.
