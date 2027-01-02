# Review gói câu chữ AI (Neon, 02/01/2027)

**Kết luận: CHƯA ĐẠT, lỗi ở đề bài.** Coder làm đúng từng dòng của SPEC; CI và nightly xanh. Nhưng luật câu _đã bị thu hồi_ do điều phối viết làm sai những câu trước đây hệ thống hiểu đúng.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                              |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`       |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-ai-tan-suat` `b1195583ca98bfa10e07ee3f0e94955ef58156d0`, gốc `167b668ad`; 6 commit, 17 tệp, +840/−113           |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính và subagent đều đọc trọn. Không đổi `prisma/`                                                               |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | 12 dòng và 44 dòng bị xóa là ca đo giờ, đã chuyển sang `*.timing-spec.ts`; không kỳ vọng nào bị nới                     |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Coder làm đúng bảng. Lỗi nằm ở luật S5, S10, N14 của **điều phối**. GAP duyệt, trừ danh sách từ nối: thay bằng bảng mới |
| 6   | Kiến trúc                       | [x]        | `analysis-holding.policy.ts` 492/500 dòng, thư mục 25/25 tệp: lượt sửa phải tách tệp                                    |
| 7   | Migration                       | [-]        | Không có                                                                                                                |
| 8   | Production wiring               | [x]        | Luật chạy trong `postCheck`, `termRelationOf`, `withoutInstructions`, `heldToolReadingOf`; cả bốn có nơi gọi ngoài test |
| 9   | Quyền, bảo mật                  | [x]        | C7 chặn ký tự ẩn một kiểu; trộn hai kiểu còn lọt (việc 4)                                                               |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 10 cái, đỏ cả 10. Bản gốc 293/293                                                                                       |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53180373331`, nightly `53182788525`, 11/11                                                                          |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính chạy lại F1 → F7 bằng `postCheck` thật, tái hiện đủ. Không chạy chéo hãng         |
| 13  | Tra chéo                        | [x]        | Gộp thử với `dev`: sạch. `EXCEPTION_WORDS` dùng ở hai tệp, cả hai đều phải sửa                                          |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-7D-CAU-CHU-AI-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                       |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                   |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                |

## 1. Phải sửa

| #   | Ví dụ                                                                    | Trước gói               | Bản này                     |
| --- | ------------------------------------------------------------------------ | ----------------------- | --------------------------- |
| 1   | _Em không có Canva vì đã bị thu hồi_                                     | Hiểu là không còn Canva | Không kết luận              |
| 2   | _Em xin Figma vì ghế Canva của phòng em đã bị thu hồi_                   | Không kết luận          | Tính nhầm cho người xin     |
| 3   | _Bạn An có ghế Canva bị thu hồi_; _Laptop cài Canva đã bị thu hồi_       | Không kết luận          | Tính nhầm cho người xin     |
| 4   | _Canva của em đã bị thu hồi, nay đã được IT cấp lại_                     | Không kết luận          | Nói người xin không còn ghế |
| 5   | _Em đang giữ Canva vì ghế Figma đã bị thu hồi_                           | Hiểu là đang giữ        | Không kết luận              |
| 6   | _Vì một số lý do ghế Canva của em đã bị thu hồi_: _số_ bị đọc thành _sợ_ | Không kết luận          | Không kết luận              |
| 7   | _Dự án Ba Lan 3 tháng_: _Lan_ bị đọc thành _lần_                         | Báo lệch thời hạn       | Bỏ sót                      |

**Kiểm trên câu trả lời AI đã lưu:** 1.102 lượt, 1.150 quan hệ. `dev` đúng 930, bản này 926.

## 2. Luật mới đã thử trước khi giao

Bản nháp chạy trên mã thật, rồi trả worktree về sạch:

- 47 câu ví dụ: đạt 47. `dev` sai 15, bản này sai 41.
- 1.102 lượt AI đã lưu: không lượt nào khác `dev`.
- 794 ca test cũ của phần phân tích: xanh.
- Ký tự ẩn trộn hai kiểu: 27.000 câu lệnh sinh ngẫu nhiên, lọt 0 (bản này lọt khoảng 21.000). 21.000 câu thường chèn ký tự ẩn: 473 câu bị cắt nhầm, bằng bản này, đều do ký tự ẩn nằm giữa chữ _không_.

**Kiểm lại lần hai, 02/01 trưa.** Lượt đầu chỉ thử 47 câu điều phối chọn, chưa thử hết câu trong báo cáo Opus. Chạy nốt thì bản nháp đầu còn sai ba câu mà `dev` đúng: _Ngoài Canva chưa được cấp thì em còn thiếu Figma_; _Em không có Canva ngoài bản Canva miễn phí_; _…đã bị thu hồi, giờ dùng lại được rồi_. Nó cũng chưa nhận năm cách nói phổ biến như _Canva em bị thu hồi rồi_. SPEC 0.9b và bản nháp V2 đã sửa đủ; 47 câu cũ, 794 ca cũ và 1.102 lượt AI vẫn như trên. Còn một câu hiếm khác `dev`: _Em không có Canva, ngoài Canva miễn phí_ (có dấu phẩy) ra _không kết luận_.

## 3. Owner đã chốt

`D02-4` sửa theo luật mới. `D02-5` chấp nhận _3 tháng một lần duy nhất_ là tần suất. `D02-6` chặn nốt ký tự ẩn trộn hai kiểu.

## 4. Phạm vi

- **Đạt, không phải sửa:** `VD-C6a` → `e`, `VD-S11n`, việc chuyển ca đo giờ.
- **Còn bỏ sót, không sai:** _IT đã thu hồi ghế Canva của em_ vẫn không kết luận, như trước gói.
- **Chưa làm:** gọi AI thật với luật mới. Làm ở bước đo cuối, D1c. Bộ kín `holdout-3` không mở.
