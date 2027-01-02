# Review gói câu chữ AI, lượt sửa bốn (02/01/2027, đêm)

**Kết luận: CHƯA ĐẠT, lỗi ở đề bài.** Neon làm đúng SPEC 0.11, nhưng luật S10 của SPEC vẫn làm sai câu `dev` đang đúng. Owner chốt bỏ S10 (`D02-22`). C7 và S11 đạt; S5 và N14 sửa nhỏ.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                     |
| --- | ------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development`, `security-and-hardening`                              |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-ai-tan-suat` `f78967f1bd4e2a31e4358efbcc67b37eba14ea4d`, gốc `dev` `fcf9ea7bf`; phần sửa `dc530cacb..f78967f1b`, 14 tệp                |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết diff mã của lượt này; subagent đọc hết tám tệp luật. `prisma/` không đổi                                                   |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | So tên ca với `dev`: mất 0, thêm 30. Chín kỳ vọng đổi đúng danh sách được phép                                                                 |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Sáu việc đều làm. GAP-R4-1, 2 đồng ý; R4-3 hết hiệu lực; R4-4 không làm                                                                        |
| 6   | Kiến trúc, khóa                 | [x]        | Hàm thuần trong `ai-assist`, không thêm phụ thuộc                                                                                              |
| 7   | Migration                       | [-]        | Không có                                                                                                                                       |
| 8   | Production wiring               | [x]        | Các hàm được gọi từ `postCheck`, `termRelationOf`, `withoutInstructions`                                                                       |
| 9   | Quyền, bảo mật                  | [x]        | C7: 3.969 chuỗi lệnh có ký tự ẩn, lọt mới 0, chặn thêm 1.562. Không route, không quyền mới                                                     |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 14 cái khác mười hai cái của Neon: đỏ 7, sống 7. Mục 3                                                                                         |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53265289212` 11/11, nightly `53268311847` 11/11                                                                                            |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high` viết 351 câu mới, ghi đáp án trước khi chạy. Phiên chính chạy lại toàn bộ trên hai bản: số khớp. Không chạy chéo hãng |
| 13  | Tra chéo                        | [x]        | Gộp thử với `dev`: không xung đột                                                                                                              |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-7D-CAU-CHU-AI-SUA-4-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                                        |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                          |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                       |

## 1. Vì sao bỏ S10

| Bộ câu                                                    | Bản Neon làm theo SPEC 0.11 | Bản thử bỏ S10 |
| --------------------------------------------------------- | --------------------------- | -------------- |
| 351 câu mới: câu đang đúng thành sai                      | **141**                     | **0**          |
| 351 câu mới: câu chỉ có lượt tốt lên hoặc có lượt tốt lên | 194                         | 8              |
| 256 câu cũ: câu đang đúng thành sai                       | 0                           | 0              |
| 1.102 câu trả lời AI thật: lượt khác `dev`                | 0                           | 0              |

351 câu cố ý nhắm chỗ yếu nên 141 **không** phải tỷ lệ lỗi ngoài thực tế. 30 câu bình thường trong đó không câu nào hỏng. Nhưng các câu hỏng rất đời thường (_Hai ghế Canva của phòng em vừa bị thu hồi_, _Mai là Canva của em bị thu hồi rồi_), và đây là lần thứ tư luật sai. Chưa câu trả lời AI thật nào dùng tới luật.

Mất gì khi bỏ: câu _Ghế Canva của em đã bị thu hồi_ thì AI không báo mâu thuẫn, người duyệt tự đọc lý do. Như `dev` hiện nay.

## 2. Ba chỗ sửa nhỏ đi kèm

- **S5** gỡ nhầm mâu thuẫn khi công cụ bị loại trừ đã mất vì lý do khác: _Ngoài Canva đã hết hạn thì em không có công cụ gì_. Đổi sang danh sách cho phép.
- **Câu phủ nhận chung** gõ thiếu dấu (_ngoai Canva_) hoặc có chữ Hàn bị báo mâu thuẫn sai. Trả về cách đọc của `dev`.
- **N14** nuốt thời hạn thật: _Dùng 3 tháng mỗi tuần 2 buổi_. Chỉ nhận khi đơn vị sau lớn hơn. 16 câu N14 còn khác `dev` đều thuộc luật _lần, every, mỗi_ có từ trước, phần lớn đọc được hai nghĩa.

## 3. Đột biến

| Đột biến                                                                       | Kết quả                             |
| ------------------------------------------------------------------------------ | ----------------------------------- |
| Bỏ từ chặn trước _cấp lại_; không bỏ cụm đang xin lại; bỏ chữ quá khứ đứng sau | Đỏ, `VD-S10`                        |
| Bỏ _3 ngày mỗi tuần_                                                           | Đỏ `VD-N14e`                        |
| Lớp chữ lặp không nhận ký tự ẩn                                                | Đỏ ca C7                            |
| Năm cuối khoảng nhận mọi số bốn chữ số; nhận `'26`                             | Đỏ `VD-S11q`                        |
| Ba vế của dòng 5; chữ quá khứ đứng trước; phần đuôi lấy từ bản đã thay tên     | Sống, đều thuộc S10 nên hết ý nghĩa |
| Khối JSON không chuẩn hóa NFKC                                                 | **Sống** ⟹ `VD-C7r`                 |
| Năm đầu khoảng nhận mọi số bốn chữ số                                          | **Sống** ⟹ `VD-S11r`                |

## 4. Phạm vi

- **Tự chạy:** bộ chấm cũ (ba tiêu chí đạt), 351 câu mới, 77 câu thời hạn, 1.102 câu AI thật, 975 và 963 ca unit trên từng đột biến, bản thử bỏ S10 trên toàn bộ 2.221 ca `ai-assist`: 35 ca đỏ, đều là `VD-S10`. Kiểm kiểu sạch.
- **Dựa vào subagent:** C7 (lọc oan, lọt), hiệu năng, 50 chuỗi ngày hóa đơn.
- **Chưa làm:** gọi AI thật; bộ kín `holdout-3`.
