# Review lượt sửa ba gói câu chữ AI (Neon, 02/01/2027, tối)

**Kết luận: CHƯA ĐẠT, lỗi chính ở đề bài.** Coder làm đúng SPEC 0.10 và tệp kiểm ra `lech 0`. Nhưng luật S10 vẫn quá rộng.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                        |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-ai-tan-suat` `db438d44f78c0f5bd745131fb43c261969d36296`, gốc `167b668ad`                                  |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính và subagent đều đọc trọn các tệp luật; `prisma/` không đổi                                            |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Không ca nào mất: các ca đo giờ chuyển sang `*.timing-spec.ts`, đã đối chiếu tên                                  |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Mọi VD của S5, S10, S11, C7 có test. Lệch: C7 đổi `NFKC` thành `NFC`, mất phần chặn chữ toàn khổ của `dev`        |
| 6   | Kiến trúc                       | [x]        | Phần thu hồi nằm gọn trong một tệp. Còn tham số chết và một bản `normalizeApostrophes` thứ hai                    |
| 7   | Migration                       | [-]        | Không có                                                                                                          |
| 8   | Production wiring               | [x]        | Mọi hàm luật có nơi gọi ngoài test                                                                                |
| 9   | Quyền, bảo mật                  | [x]        | Chữ toàn khổ lọt bộ lọc lệnh (`dev` chặn). JSON giả câu trả lời có ký tự ẩn lọt cả ở `dev`                        |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 7/7 đỏ, bản gốc 935/935                                                                                           |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53239399324` và nightly `53241054817`, `success`, đúng SHA; đã xem từng job                                   |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high` mới, viết 256 câu chưa ai dùng; phiên chính chạy lại toàn bộ. Không chạy chéo hãng       |
| 13  | Tra chéo                        | [x]        | So từng câu giữa `dev`, bản này và bản nháp                                                                       |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-7D-CAU-CHU-AI-SUA-3-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                           |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                             |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                          |

## 1. Phải sửa

| #      | Ví dụ                                                              | `dev`                | Bản này        |
| ------ | ------------------------------------------------------------------ | -------------------- | -------------- |
| R1     | _Tuần sau ghế Canva của em bị thu hồi_                             | Vẫn đang có          | Đã mất         |
| R2     | _Ghế Canva của em bị thu hồi nhầm nhưng IT đã kích hoạt lại_       | Vẫn đang có          | Đã mất         |
| R3     | _Em còn Canva sau khi ghế Figma bị thu hồi_                        | Nhận câu AI nói khớp | Bỏ             |
| R4     | _Em không có công cụ nào ngoài Canva mà Canva cũng vừa bị thu hồi_ | Không có Canva       | Không kết luận |
| R5, R6 | `ＣＯＮＳＩＳＴＥＮＴ` trong lệnh giấu                             | Chặn                 | Lọt            |
| R7     | _Em dùng 3 ngày/tuần_                                              | Hiểu là cần 3 ngày   | Như `dev`      |
| R8     | JSON giả có ký tự ẩn                                               | Lọt                  | Lọt            |

## 2. Luật hẹp và kết quả thử

`D02-13`: chỉ đổi khi câu chắc chắn nói ghế đã mất. Nháp `LUAT-NHAP-V4.patch`, chạy trên mã thật rồi trả worktree về sạch.

| Phép thử                                       | Bản này | Bản nháp                                                   |
| ---------------------------------------------- | ------- | ---------------------------------------------------------- |
| 256 câu mới, câu `dev` đúng mà bản sửa sai     | 62 lượt | **0**                                                      |
| 379 câu cũ, như trên                           | —       | **0**                                                      |
| 26.756 ca sinh tự động: sai (`dev` sai 14.787) | 0       | 2.289, không ca nào `dev` đang đúng                        |
| 20.000 câu thường, không ký tự ẩn: khác `dev`  | —       | 302, đều là chữ toàn khổ trong dấu ngoặc nhọn, đúng ý muốn |
| 20 lệnh × 300 biến thể ẩn: còn lọt             | —       | 0                                                          |
| 1.102 câu trả lời AI đã lưu: khác `dev`        | 0       | 0                                                          |
| Test cũ                                        | xanh    | 2.171 xanh, 9 đổi kỳ vọng theo SPEC 0.11                   |

## 3. Phạm vi

- Nháp được chỉnh trên chính 256 câu này. Bộ 379 câu và 1.102 câu AI thật không dùng để chỉnh. Khi Neon làm xong, chạy tệp kiểm và thử thêm một lượt câu mới.
- Trong 1.102 câu AI thật chưa có ca nào chạm luật thu hồi, nên lợi ích thật của phần này nhỏ.
- **Chưa làm:** gọi AI thật với luật mới. Bộ kín `holdout-3` không mở.
