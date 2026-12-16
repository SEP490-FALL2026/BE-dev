# Stage 6 — Comprehension — Đợt 2 SPEC 0.3 (13/12/2026)

Reviewer `egm-comprehension` (Sonnet), chỉ đọc target, không ngữ cảnh.

## What this proposes (FeatureRange, lines 1-244)

Mọi tác vụ thu hồi có hạn và nhắc quá hạn. Bốn nguồn chưa có hạn (`TRANSFER`, `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`) được `RevocationService.open` gán hạn 5 ngày làm việc từ ngày mở; migration gán cho tác vụ đang mở. Bộ nhắc ghost seat mở rộng cho mọi tác vụ quá hạn, bỏ tác vụ chỉ từ hồ sơ nghỉ việc. Báo cáo SLA đọc `due_on` đã lưu, thêm `source=TASK`. Kèm: `revocationDueOn` ở điều chuyển, khối `revocation` ở quyền của người, route ứng viên kế nhiệm, job tự chuyển _đã nghỉ việc_ (tác nhân hệ thống — enum mới, nới CHECK), việc thu máy `PC` khi điều chuyển (cột `transfer_id`).

## How the existing system works, per this document

Tác vụ `REVOKE` có nhiều lý do, mỗi lý do có nguồn và `due_on`; hạn tác vụ = hạn sớm nhất của lý do còn đứng. Hôm nay chỉ hồ sơ nghỉ việc, `GHOST_SEAT`, `PLAN_SWITCH` có hạn. Nhắc quá hạn chỉ có cho hồ sơ nghỉ việc và `GHOST_SEAT`. SLA tính hạn điều chuyển = 1 ngày làm việc sau ân hạn (lệch 5 ngày của quyết định). Ghi _đã nghỉ việc_ hiện làm tay, cần người dùng. Việc thu máy chỉ gắn hồ sơ nghỉ việc. `licensing` dưới `optimization`.

## Findings (FeatureRange)

1. **Major** — §3.1 câu "Không sửa 4 nơi gọi (…, `plan-switch` không thuộc 4 nguồn, `expiry-*`)" lộn xộn: liệt kê từng nơi gọi theo nguồn, nói riêng `plan-switch` không đổi.
2. **Major** — "ngày mở" chưa định nghĩa cho lý do thêm vào tác vụ đang mở; migration đếm từ `created_at` của lý do. Định nghĩa: ngày tạo lý do theo múi giờ tổ chức, dùng chung cho code và migration.
3. **Major** — §3.1 khối `P0001` khi có dòng tham số: không nói người vận hành làm gì.
4. **Major** — §3.2 phạm vi nhắc chung khó theo: tác vụ hỗn hợp (lý do nghỉ việc + lý do khác) có được nhắc, có bị nhắc đôi không. Cần bảng quyết định.
5. **Major** — §3.2 SLA `TASK`: chưa liệt kê giá trị `source` có sẵn, chưa nói tác vụ hỗn hợp `TRANSFER` + `RETURN` thuộc đơn vị nào.
6. **Major** — VD-11 còn `GET /transfers/:id`; §3.3 đã là `/department-transfers/{id}`.
7. **Major** — VD-14/VD-17: luật `successorCandidateRefusal` và mã từ chối không mô tả trong SPEC.
8. **Major** — §3.6 dùng `markLeftRefusal`, `leaveInTx`, `hooks.onLeft`, `identity.markEmployeeLeft` không giải thích; chưa đặt tên hàm tách ra; chưa nói vòng đời `HANDING_OVER`.
9. **Major** — các mã `QĐ-87c`, `QĐ-110p`, `QĐ-121a/e/l`, `QĐ-115v`, `US-10-07 AC-18`, `D-124`, `D13-n` không có tóm tắt một dòng.
10. **Major** — §3.7: `settleByPlacement`/`settleOne`/`settleDueOf`, `findExistingRegistrationIds` và câu "quyền gắn máy ở lại trên máy, về kho cùng máy" chưa giải thích.
11. **Nit** — thuật ngữ chưa định nghĩa: ân hạn, IT phụ trách, bảng G2, MF-5, ghost seat, `non_working_dates`, `merged-migrations.txt`.
12. **Nit** — "Một chỗ tính" nhưng migration cũng tính (SQL) — nói rõ đây là bản sao có chủ đích.
13. **Nit** — `overdue` ở §3.4 chưa định nghĩa.
14. **Nit** — §3.3 "hạn của tác vụ cuối": cuối theo tạo hay theo hoàn tất.
15. **Nit** — lịch chạy job nhắc chưa nêu.
16. **Nit** — liên kết tương đối tới tệp ngoài không theo được từ tài liệu.

## What this proposes (DetailedRange, lines 245-326)

Danh sách task T1–T9 cho coder (Neon): test trước, một commit mỗi task, migration T2/T7/T8; sinh lại `openapi.json`, CI sau T4 và cuối, `PROGRESS.md`, việc điều phối sau merge. Điều kiện bắt đầu: Owner ghi "Đợt 1 đã merge dev" + `git grep carriedOverRowsOf`. 8 luật cứng.

## How the existing system works, per this document

`origin/dev` đã có Đợt 1, Đợt 1b merge trước Đợt 2; gate `migration-order`; CI trên GitHub, nightly mutation theo SHA 40 ký tự; máy chỉ kiểm nhanh; `MUT-n` ghi máy/CI.

## Findings (DetailedRange)

1. **Blocker** — lệnh kiểm mỗi task, cách chạy MUT máy/CI, nhánh tạm nằm ở SPEC Đợt 1 §8, không có trong tài liệu; nói "SPEC Đợt 2 §8 thắng" nhưng §8 Đợt 2 không có lệnh. Chép lệnh vào, hoặc ghi rõ coder phải đọc tệp đó.
2. **Major** — điều kiện bắt đầu: không giải thích `carriedOverRowsOf` chứng minh gì; Đợt 1b là điều kiện merge, không phải điều kiện bắt đầu — nói rõ.
3. **Major** — PLAN/PROMPT là bản chép "nguyên văn" — nói bản nào có thẩm quyền.
4. **Major** — "test VD trước (thấy đỏ ở unit)" — T2, T7, T8 cần test DB (integration) chỉ chạy CI; nói rõ cách xem đỏ/xanh.
5. **Major** — tiêu chí "Mốc CI 1 sau T4": phải xanh trước T5 không.
6. **Major** — luật 2 "gộp/tách service" áp task nào.
7. **Nit** — thứ tự số migration T2, T8, T7 trông như lỗi gõ; giải thích.
8. **Nit** — loạt nhắc trên VPS sau migration: ai được báo.
9. **Nit** — hai chuỗi ưu tiên (SPEC Đợt 2 > SPEC Đợt 1 §8 > skill); gom một chỗ.
10. **Nit** — `PROGRESS.md` tạo ở checkout BE của coder, không phải `coord-1204`.
11. **Nit** — chú thích Neon, điều phối, Đ4/Đ7/Đ8, SD-n, BL-#n, NEW-n, FB-n.
