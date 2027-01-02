# Review lượt sửa gói 7A chặng 2, dữ liệu demo hai năm (Neon, 02/01/2027, chiều)

**Kết luận: MÃ ĐẠT, chưa gộp.** Nạp trọn một lượt thì mọi số đúng ở cả 31 ngày của tháng 1. Còn một lượt nhỏ chỉ sửa tài liệu, test và giới hạn giờ nightly.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                    |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                             |
| 2   | Nhánh, SHA                      | [x]        | `feat/d7-seed-history` `24dfc008904e42369a2d4e216af2e44f2ce2b9f3`; phần sửa `f226dbc5a..24dfc0089`, 4 commit, 23 tệp                                                          |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết phần sửa; subagent đọc hết mọi tệp `src/` không phải test của trọn gói, gồm `budget-targets.ts` dòng 200 → 480 lần trước chưa ai đọc. `prisma/` không đổi |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Chỉ đổi theo `D02-8`; so tên ca với `dev`: một ca đổi tên, không mất ca                                                                                                       |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Ba việc bắt buộc, tám việc nhỏ, A1, A2 đều đã làm. GAP-16 → GAP-18 duyệt; GAP-19 duyệt phần CI, phần nightly phải sửa                                                         |
| 6   | Kiến trúc                       | [x]        | Không thêm lớp, không vòng import; lớp `LocalDemo…` chỉ nạp trong lệnh seed                                                                                                   |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                      |
| 8   | Production wiring               | [x]        | Không thêm bước; ba bước `history.*` vẫn đăng ký                                                                                                                              |
| 9   | Quyền, bảo mật                  | [x]        | Không đổi route, quyền, hạn mã ký                                                                                                                                             |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | Phiên chính 9: đỏ 6, sống 3. Subagent 10: đỏ 7, sống 3. Xem mục 3                                                                                                             |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53228101091`, nightly `53228701486`, `success` 11/11, gồm ba ngày nạp                                                                                                     |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính chạy lại phần nạp đứt giữa chừng. Không chạy chéo hãng                                                                                  |
| 13  | Tra chéo                        | [x]        | `dev` vẫn `167b668ad`, đã gộp; commit gộp chỉ khác máy tự gộp ở tệp sinh tự động                                                                                              |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-SEED-CHANG-2-SUA-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                                                                       |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                                                         |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                                      |

## 1. Phải sửa trước khi gộp, không đổi mã sản phẩm

| #   | Chuyện gì                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Hướng dẫn hứa `--continue` chạy được qua nửa đêm. Lượt nạp **chưa xong** mà sang ngày khác thì sai: đứt 31/01, chạy tiếp 01/02, sổ ghi Microsoft 365 12 ghế, hóa đơn ghi 9 (`D02-10`) |
| 2   | `integration-inband` ở nightly đo 697 giây, phải đặt 18 phút, đang 16                                                                                                                 |
| 3   | Ba câu tài liệu sai: _bốn kỳ GitHub, Jira_ chỉ đúng khi nạp trước 12/01; _lâu hơn 7 phút_ tính sai cách; _dừng ở `history.seats`_ trong khi 43 bước khác vẫn chạy                     |

Việc nhỏ làm cùng lượt: `coordinator/2027-01-02/PROMPT-NEON-7A-CHANG-2-SUA-3.md`.

## 2. Tính lại độc lập

- Ghế trống, hóa đơn từng thuê bao từng tháng, thứ tự rà kho, ngày hợp đồng: đúng cả 31 ngày của tháng 1, có và không có lịch sử. ChatGPT luôn đứng thứ tư, trống đúng 40 %.
- Không ngày nào bước rà kho dừng lượt nạp.

## 3. Đột biến sống

| Đột biến                                                      | Nhận xét                                          |
| ------------------------------------------------------------- | ------------------------------------------------- |
| Chặn cả database nạp đúng                                     | Lượt nạp thật trên CI sẽ đỏ                       |
| Đánh dấu đọc cả thông báo khác                                | Test chưa đặt hóa đơn khác vào danh sách; thêm ca |
| Bỏ ngày vào làm của người duyệt                               | Có từ trước; thêm ca                              |
| Chạy thử (`--dry-run`) vẫn đánh dấu đọc, không báo `conflict` | Chưa có ca chạy thử; thêm ca                      |

## 4. Phạm vi

- **Dựa vào CI:** lượt nạp thật ở ba ngày.
- **Chưa làm:** mở từng màn bằng mắt; làm ở bước nạp cuối, F3. Chưa dựng database để thấy tận mắt lượt nạp đứt giữa chừng, mới tính bằng hàm.
