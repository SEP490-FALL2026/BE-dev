# REVIEW — `feat/emergency-seat` (Bảo) — 23/12/2026

**Kết luận: chưa đạt, cần lượt sửa R1.** Lõi của gói đúng: sức chứa, khóa, migration, tổng tiền. Phải sửa sáu chỗ hành vi hoặc tài liệu và bổ sung test. Prompt: `PROMPT-BAO-FIX-R1` (đã dọn, còn trong lịch sử Git); luật: `SPEC.md` 0.9.3 §5.4.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` |
| 2 | Nhánh, base, SHA | [x] | `7f6e2b2734266958c916a570993dd86ac19fe7d7`, base `f157091a7`. `src/` + `prisma/`: 152 tệp, +3188 −681; phần khác: 44 tệp, +3681 −98 |
| 3 | Đọc toàn bộ diff `src/` + `prisma/` | [x] | Phiên chính đọc hết, gồm phần gộp `dev` |
| 4 | Diff test, seed, README, tệp sinh | [x] | Kỳ vọng cũ bị sửa: số vai 6 ⟹ 7, thứ tự khóa thêm `lockLinesOf`, `carrySeats: []` trong chữ ký, dữ liệu seed. Đều theo SPEC §3.2, §6, §8. Không thấy sửa để cho xanh |
| 5 | Đối chiếu SPEC, GAP | [x] | H1–H13 đúng trừ H4, H6, H10 (bảng lỗi); H13 thiếu test. GAP-1 thử 8 ca biên, đều đúng; Owner duyệt `D23-13`. Ca hai nghĩa coder không ghi GAP: A-02, A-05, A-06 ⟹ đã hỏi Owner (`D23-10` → `D23-12`) |
| 6 | Kiến trúc | [x] | `arch` graph / routes đạt, `check-rules` 0 lỗi, gate 376/376 trên bản ghép `dev`. Lệch: `database-business.md` hỏng chữ (A-04) |
| 7 | Migration | [x] | Postgres 17, trước và sau: S1, S2 chỉ khác phần SPEC §2.2; không ràng buộc hay index cũ nào đổi. Phần trigger dựa vào đọc migration, truy vấn so danh sách trigger của tôi bị lỗi cú pháp |
| 8 | Production wiring | [x] | Writer, chuyển kỳ, đóng dòng, đổi workspace, tiền kho, cờ vai đều có đường gọi thật từ route hoặc job |
| 9 | Bảo mật / quyền | [x] | Không route mới, không đổi vai được gọi. `identity` không lộ thêm ở audit hay thông báo |
| 10 | ≥ 5 đột biến tự chạy | [x] | 10 của phiên chính, 16 của subagent (bảng dưới) |
| 11 | CI, nightly đúng SHA | [x] | CI `51280793930`, nightly `51280800286` success. MUT của Bảo chạy cục bộ, không chạy lại |
| 12 | Phản biện | [x] | Một subagent Opus; mười điểm, phiên chính chạy lại hoặc đọc mã từng điểm. Chạy chéo khác hãng: chỉ cho SPEC 0.9.3 (Codex), không cho mã |
| 13 | Tra chéo module | [x] | `git grep`, `git show` đúng SHA |
| 14 | Báo cáo reviewer phụ | [x] | [REVIEW-EMERGENCY-SEAT-ADVERSARIAL-OPUS-2026-12-23](REVIEW-EMERGENCY-SEAT-ADVERSARIAL-OPUS-2026-12-23.md), nguyên văn |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge. Khi merge: ba migration vào `merged-migrations.txt` bằng PR riêng |

## Lỗi phải sửa

"Tái hiện" = phiên chính tự chạy test trên Postgres 17 và thấy đúng kết quả ghi ở đây.

| Mã | Tình huống | Kết quả thật | Nguồn lỗi | Kiểm |
| --- | --- | --- | --- | --- |
| A-01 | Kỳ hết hạn, thuê bao đổi workspace, rồi ghi gia hạn trễ | HTTP 500 `workspace_emergency_seats_line_mismatch`, không ghi được | Mã | Tái hiện |
| A-02 | Chỉ còn seat khẩn cấp: ghi hủy một bước, hoặc bỏ dòng | 409 `CANCEL_NOT_ALLOWED`; 422 `LINE_QUANTITY_NOT_TARGET` | SPEC mâu thuẫn (H6 và T6) | Tái hiện |
| A-03 | Điều chuyển trùng lúc gia hạn | Tác vụ thu hồi `QUEUED` nhưng quyền cũ ghi `ENDED` hoặc `HELD` | Mã (GAP-4 sửa 2 trên 3 nơi) | Tái hiện |
| A-04 | Đọc luật khóa | `database-business.md:132,142-144` mất dấu thành `?`, thiếu L2, L3 | Tài liệu | Đọc byte |
| A-05 | Job đánh dấu hết hạn, IT ghi gia hạn trễ | Quyền thường sang kỳ kế, seat khẩn cấp mất | SPEC hai nghĩa (H4 và H6) | Tái hiện |
| A-06 | Đọc số liệu nền ngân sách năm | Seat khẩn cấp ghi là 1 seat trống, 3.720.000 đ | SPEC sót nơi đọc | Tái hiện ở tầng hàm |
| A-07 | Kỳ quá hạn, gửi lại đúng dòng đang giữ | 422 `EMERGENCY_LINE_NOT_SERVING` | Mã lệch bảng §3.3 | Tái hiện |
| A-10 | VD bắt buộc thiếu test, PROGRESS không khai | Không có test mang tên VD-10c, 14b, 15, 15b, 15d, 15e; thiếu ca ở VD-10d, 16(b), 21(a2), 21(a3), 34(c), 34(e), 34(k) | Mã | `git diff` + đọc test |

A-08 (thu hồi sau khi gia hạn trước) có sẵn từ trước ⟹ backlog 154. A-09: thuê bao đếm theo thành viên phải ghi tăng seat trước khi chọn dòng, đúng H2 "không tự mua thêm" ⟹ ghi vào mô tả API.

## Đột biến của phiên chính

| Đột biến | Kết quả |
| --- | --- |
| E1 kiểm sức chứa kỳ kế bỏ ngày hết của quyền | Đỏ |
| E6 KPI-4 ghép khoảng của mọi dòng | Đỏ |
| E2 chuỗi mang sang bỏ điều kiện cùng nhân viên | Lọt, tương đương: bản mang sang luôn cùng nhân viên |
| E3 chuỗi điều chuyển bỏ điều kiện `RENEWAL_CARRY` | **Lọt**: có thể thu hồi nhầm quyền xin lại bằng Request mới ⟹ MUT-60 |
| E4 đóng điều chuyển chỉ xét quyền gốc | **Lọt** ⟹ MUT-65 |
| E5 bỏ thuê bao chỉ có khoảng khỏi tiền kho | **Lọt** ⟹ MUT-67 |
| E7 tự gia hạn bỏ kiểm lại ngày dưới khóa | **Lọt** ⟹ MUT-63 |
| E8 luồng cấp bỏ đọc lại kỳ kế | **Lọt** ⟹ MUT-64 |
| E9 nhập baseline không lọc theo gói | **Lọt** ⟹ MUT-67 |
| E10 chuyển kỳ vẫn gửi thông báo | **Lọt** ⟹ MUT-66 |

## Phần đã chạy, phần chưa

- **Đã tự chạy:** 25 bộ integration có thay đổi (trừ seed) 205/205; unit của nhóm 3/3; 8 ca biên GAP-1; 14 ca tái hiện; bản ghép với `dev` `e77e49943`: không xung đột, `tsc` 0 lỗi, gate xanh.
- **Chỉ dựa vào CI / nightly:** toàn bộ unit, HTTP, seed chạy lại.
- **Dựa vào subagent:** 16 đột biến của subagent, và A-08.
- **Chưa làm:** không dựng thêm lịch khóa song song ngoài bộ test của Bảo; không đọc số liệu nền ngân sách qua HTTP.
