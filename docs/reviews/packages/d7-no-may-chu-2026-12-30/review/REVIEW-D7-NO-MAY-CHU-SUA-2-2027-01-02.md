# Review gói vá nợ máy chủ, lượt cuối (02/01/2027, đêm)

**Kết luận: ĐẠT, gộp được.** Sáu việc bắt buộc và ba việc nhỏ đều đúng.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                      |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`               |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-may-chu` `45edd392ef15764e7cac43697a5042bc2524657d`; phần sửa `0f9b70fc6..45edd392e`, 6 commit                       |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Đọc hết diff mã lượt này; mã các lượt trước đã đọc ở `72ec01aa5` và `0f9b70fc6`. `prisma/` không đổi                            |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Không kỳ vọng nghiệp vụ nào đổi. Phép đếm ghế `K1` xanh giả đã thay bằng đếm theo người và gói, có ca kiểm tăng lên 1           |
| 5   | Đối chiếu SPEC, GAP             | [x]        | `VD-N1y` → `ae`, `VD-N2f`, `VD-N17e` có ca thật. GAP-11, GAP-12 đồng ý                                                          |
| 6   | Kiến trúc, khóa                 | [x]        | Email công ty hỏi qua `OrganizationReadApi`, không nối bảng `employees`; chia lát như `AccountOwnershipService`; khóa không đổi |
| 7   | Migration                       | [-]        | Không có                                                                                                                        |
| 8   | Production wiring               | [x]        | `protectedWorkEmails` chạy trong từng lô của job dọn; nhóm ký tự ẩn dùng ở cấp `K1`, nhập ghế, Tool                             |
| 9   | Quyền, bảo mật                  | [x]        | Bảy ký tự ẩn từng lọt nay 422. Không route, không quyền mới                                                                     |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 5 cái ngoài danh sách của Neon: đỏ 3, sống 2. Mục 1                                                                             |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53292187716` 11/11, nightly `53293420632` 11/11                                                                             |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm (`D20-1`); gói đã có hai lượt Opus trước đó                                                                  |
| 13  | Tra chéo                        | [x]        | Dựng bản gộp thử với `dev` `0d0111763` (có gói gia hạn): kiểm kiểu sạch, 75 ca integration của cả hai gói xanh                  |
| 14  | Báo cáo reviewer phụ            | [-]        | Lượt này không dùng                                                                                                             |
| 15  | Trung thực                      | [x]        | Mục 2                                                                                                                           |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                        |

## 1. Đột biến

| Đột biến                                           | Kết quả                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Không bảo vệ dòng tệp nhập của người đang làm      | Đỏ `VD-N1z`                                                                                |
| Bảo vệ cả email của chính người nghỉ               | Đỏ `VD-N1b`, `l`, `m`, `z`                                                                 |
| Trong khóa chỉ kiểm khi mất hết dòng               | Đỏ unit `VD-N1aa`                                                                          |
| `looksLikeSecret` dùng nhóm ký tự cũ               | Sống: hai câu thử để ký tự ẩn **sau** tiền tố `ghp_` nên vẫn khớp. Mã đúng, không bắt buộc |
| Ghế còn dùng **sau** mốc mà vẫn lấy ngày trước mốc | Sống. Mã đúng, không bắt buộc                                                              |

## 2. Phạm vi

- **Tự chạy:** 5 đột biến; 75 ca integration và kiểm kiểu trên bản gộp thử.
- **Dựa vào CI:** phần còn lại của bộ test, hai tệp flow, ba ngày nạp dữ liệu. Nightly chưa chạy trên bản đã gộp `dev`; CI của PR chạy trên bản gộp.
- **Lưu ý khi lên máy chủ (F3a):** job dọn chạy 5 phút sau khi API khởi động và không có công tắc tắt.
