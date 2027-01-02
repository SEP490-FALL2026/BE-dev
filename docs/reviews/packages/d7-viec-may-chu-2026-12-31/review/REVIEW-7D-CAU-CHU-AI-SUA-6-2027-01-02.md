# Review gói câu chữ AI, lượt sửa sáu (02/01/2027, đêm)

**Kết luận: việc được giao ĐẠT.** Bản sửa áp đúng, không đổi gì ngoài một tệp mã. Còn một kiểu câu khó chưa bắt được (mục 1), chờ Owner chọn gộp hay sửa tiếp.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                         |
| --- | ------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development`, `security-and-hardening`                  |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-ai-tan-suat` `59d831313c28de966255befb092b1bb1c4df7451`, đã chứa `dev` `0d0111763`; phần sửa `725de397a..59d831313`, 3 tệp |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Đọc hết. Giống bản nháp V6, chỉ dời một chú thích. Cả nhánh đã đọc ở lượt bốn và năm                                               |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Chỉ thêm ca `VD-S5t`, `u`, `v`; không kỳ vọng nào đổi                                                                              |
| 5   | Đối chiếu SPEC, GAP             | [x]        | SPEC 0.13 mục S5 đủ. GAP-R6-1 đồng ý: nơi gọi thật luôn truyền mệnh đề nằm trong lý do                                             |
| 6   | Kiến trúc, khóa                 | [x]        | Hàm thuần, không thêm phụ thuộc                                                                                                    |
| 7   | Migration                       | [-]        | Không có                                                                                                                           |
| 8   | Production wiring               | [x]        | Gọi từ `postCheck`                                                                                                                 |
| 9   | Quyền, bảo mật                  | [x]        | Không route, không quyền                                                                                                           |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 6 cái ngoài danh sách của Neon: đỏ 2, sống 4. Mục 2                                                                                |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53302754043` 11/11, nightly `53302757690` 11/11                                                                                |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm: thêm 22 câu mới, ghi đáp án trước khi chạy                                                                     |
| 13  | Tra chéo                        | [x]        | Nhánh đã chứa `dev` mới nhất, không xung đột                                                                                       |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng                                                                                                                         |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                              |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                           |

## 1. Kết quả chấm

| Bộ câu                                        | Đúng thành sai | Được sửa                       |
| --------------------------------------------- | -------------- | ------------------------------ |
| 351 câu lượt bốn, 52 câu lượt năm, 256 câu cũ | 0              | 8 và 14 (bộ 256 câu không đếm) |
| 1.102 câu trả lời AI thật, lượt khác `dev`    | 0              | 0                              |
| **22 câu mới, viết để phá luật**              | **5**          | 6                              |

Năm câu cùng một kiểu: câu loại trừ đứng trọn, rồi **vế sau** báo mất quyền bằng chữ không có trong danh sách: _Em không có công cụ gì ngoài Jira, giờ cũng không đăng nhập được_; _…ngoài Miro. Cái này công ty thôi không gia hạn nữa_; _No tools besides Asana, which I gave back_.

**Hậu quả:** người duyệt thiếu một cảnh báo mâu thuẫn mà AI đã nêu đúng; không đổi tiền, quyền hay kết quả duyệt. **Được lại:** câu đời thường _Em không có công cụ nào ngoài Canva_ không còn bị báo nhầm. Danh sách chữ sẽ không bao giờ đủ, nên thêm vòng nữa chỉ giảm, không về 0.

## 2. Đột biến

| Đột biến                                                                   | Kết quả                                 |
| -------------------------------------------------------------------------- | --------------------------------------- |
| Chữ báo mất chỉ xét phần sau; không cho chủ ngữ xen giữa                   | Đỏ `VD-S5s`; `VD-S5h`, `m`              |
| Bỏ riêng việc kiểm nhắc lại tên công cụ; không cho chữ đệm _Pro, ra, thôi_ | Sống. Mã đúng, thiếu ca; không bắt buộc |
| Chỉ cần một chỗ loại trừ đạt; bỏ kiểm phần còn lại còn phủ nhận công cụ    | Sống; luật khác đã che                  |

## 3. Phạm vi

- **Tự chạy:** bộ chấm đủ bảy dòng, 22 câu mới, 861 ca unit trên từng đột biến.
- **Dựa vào CI:** trọn bộ `ai-assist` và phần còn lại.
- **Chưa làm:** gọi AI thật; bộ kín `holdout-3`.
