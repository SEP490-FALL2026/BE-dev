# REVIEW — `feat/emergency-seat` (Bảo), lượt sửa R1 — 24/12/2026

**Kết luận: chưa đạt, cần lượt R2 nhỏ.** Tám lỗi của lượt trước đã sửa đúng, không tìm thấy đường nào cấp vượt seat, chỗ khó nhất (nối lại khi gia hạn trễ) đúng. Còn một hồi quy ở màn điều chuyển, một ca không hủy được thuê bao, một chỗ lưu số lệch, và bốn đột biến lọt. Prompt: `PROMPT-BAO-FIX-R2` (đã dọn, còn trong lịch sử Git); luật: `SPEC.md` 0.9.4 §5.5.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` |
| 2 | Nhánh, base, SHA | [x] | Mã `89bfe4d97e1a97297447ae4bc3bbbead4df9d136`; HEAD `6bf570de00bef7877bdb5bfb1104bd28a5256eb5` chỉ thêm PROGRESS. R1 tính từ lần gộp `dev` `246fdd9e2`: `src/` và `docs/` 51 tệp, +681 −129 |
| 3 | Đọc toàn bộ diff `src/` | [x] | Trọn diff R1 của `src/`. Phần trước R1 đã đọc ở review 23/12. Lần gộp `dev` không có sửa tay (`git show --remerge-diff` trống) |
| 4 | Diff test | [x] | Mọi dòng kỳ vọng bị xóa hoặc sửa: đổi chữ ký hàm, thêm `emergencySeats`, VD-13b, 15, 15c, 15d, 35 chuyển sang đi qua `RenewalOutcomeService.record`. Không thấy nới để cho xanh. Test mới: đọc trọn tệp hủy và VD-43, một phần tệp gia hạn trễ; còn lại do subagent đọc |
| 5 | Đối chiếu SPEC, GAP | [x] | §5.4: A đúng với VD, hở ES-02, ES-03; B, C, E, F, G đúng; D lệch ES-01. GAP-6, GAP-9: nhận. GAP-7, GAP-8 đổi mã lỗi API mà coder làm luôn, đáng lẽ phải dừng hỏi; Owner duyệt `D24-53`. Ca hai nghĩa coder không ghi GAP: ES-01, ES-02 ⟹ Owner chốt `D24-51`, `D24-52` |
| 6 | Kiến trúc | [x] | `licensing`, `budgets` qua `CatalogApi`; `personnel` qua `LicensingApi`; job `quality` xanh. Một nhánh chết: phạm vi `{ subscriptionIds }` của `resumableSeats` |
| 7 | Migration | [x] | R1 không thêm hay sửa migration (`git diff 7f6e2b273 89bfe4d97 -- prisma/migrations` trống). Ba migration của gói đã kiểm trên Postgres 17 ở lượt trước |
| 8 | Production wiring | [x] | Nối lại chỗ giữ, dấu bỏ chọn, `countToCarry` đều được route hoặc job thật gọi |
| 9 | Bảo mật, quyền | [x] | Không route mới, không đổi vai |
| 10 | ≥ 5 đột biến tự chạy | [x] | Sáu, trên Postgres 17: hai bị bắt, bốn lọt (bảng dưới) |
| 11 | CI, nightly đúng SHA | [x] | CI `51515711726`, nightly `51520671981`, `headSha` đúng SHA mã, `success` |
| 12 | Phản biện | [x] | Một subagent Opus; phiên chính chạy lại ES-01, ES-02 trên Postgres 17, đọc mã các điểm còn lại. Không chạy chéo khác hãng cho mã |
| 13 | Tra chéo | [x] | `git show`, `git grep` đúng SHA; đọc cả chỗ FE dùng `oldRights` |
| 14 | Báo cáo reviewer phụ | [x] | [REVIEW-EMERGENCY-SEAT-R1-ADVERSARIAL-OPUS-2026-12-24](REVIEW-EMERGENCY-SEAT-R1-ADVERSARIAL-OPUS-2026-12-24.md), nguyên văn |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge. Khi merge: ba migration vào `merged-migrations.txt` bằng PR riêng |

## Phải sửa

| Mã | Mức | Tình huống | Kết quả thật | Kiểm | Luật |
| --- | --- | --- | --- | --- | --- |
| ES-01 | Required, **hồi quy của R1d** | Nhân viên điều chuyển; IT hoàn tất thu hồi `K1` kiểu dùng tới hết kỳ đã trả tiền; còn quyền cũ khác nên hồ sơ chưa đóng | Màn hình ghi `HELD`, không tác vụ. Trong DB tác vụ là `COMPLETED`, quyền tới 14/01. FE hiện lại nút mở thu hồi (`transfer-detail.tsx:32`). Bản `dev`: `REVOKING`, `COMPLETED` | Tái hiện | §5.5-A |
| ES-02 | Required | Thuê bao tháng hai dòng, mục tiêu đã khóa 3, sau đó thu hồi hết quyền | API báo `canCancel = true`; hủy theo dòng 422 `LINE_QUANTITY_NOT_TARGET`, hủy bằng header 422 `LINES_REQUIRED` ⟹ không hủy được. Có từ trước R1 | Tái hiện | §5.5-B |
| ES-03 | Nhỏ | Hủy bằng header khi chỉ còn khoảng | Mục tiêu lưu 1 / 1, hủy bằng dòng lưu 0 / 0 ⟹ `KPI-4` kỳ kế lệch một seat nếu hãng từ chối hủy | Đọc mã | §5.5-C |
| ES-04 | Required (test) | Đột biến lọt ở vùng tranh khóa, trạng thái thu hồi, số tiền | Bảng dưới | Chạy | §5.5, VD-47 → VD-50 |

## Đột biến của phiên chính

| Đột biến | Kết quả |
| --- | --- |
| E1 writer dùng tập khoảng nối lại đọc **trước** khóa | **Lọt** (49 integration, 6 unit): seat đã bỏ chọn có thể sống lại nếu job hết hạn chen vào ⟹ MUT-71 |
| E2 bỏ điều kiện ngày hết của khoảng = ngày đóng dòng + 1 | Lọt; không dựng được ca nào cho kết quả khác, các điều kiện khác chặn trước. Lớp dự phòng, không đòi test |
| E3 đảo thứ tự chọn mắt xích có tác vụ | **Lọt** ⟹ MUT-68 |
| E4 hủy bỏ điều kiện quyền đang hiệu lực | Integration lọt, unit bắt (3 ca) |
| E5 tổng `seatsEmergency` cộng cả kỳ đã có kỳ kế | **Lọt** (1 integration, 104 unit) ⟹ MUT-72 |
| E6 khoảng nối lại giữ hạn cũ | Đỏ, 11 ca |

## Đã kiểm đúng

14 ca tái hiện của lượt trước chạy lại: hết lỗi 500, 409, 422 cũ; hai ca đỏ vì chúng chốt đúng hành vi lỗi cũ, nay không còn. Hủy hai dòng khi chưa khóa mục tiêu: 201, khoảng `LINE_CLOSED`.

## Phần đã chạy, phần chưa

- **Đã tự chạy** trên Postgres 17 cục bộ: toàn bộ test integration tên `emergency-seat`, cùng `in-place-switch-retro`, `renewal-seats-needed`, `recovery-target-facts`: xanh.
- **Chỉ dựa vào CI, nightly:** unit và HTTP toàn bộ, các integration khác.
- **Lời khai chưa chạy lại:** 48 biến thể đột biến của Bảo.
- **Chưa làm:** không dựng thêm lịch khóa song song ngoài bộ có sẵn; ES-01 với `K2` chưa tái hiện được (hồ sơ tự đóng khi chỉ có một quyền), mới đọc mã.
