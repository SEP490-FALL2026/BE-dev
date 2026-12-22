# Stage 7 — Critic Review — Đợt 2 SPEC 0.3 (13/12/2026)

FeatureRange 1-244. Reviewer Sonnet: `egm-design`, `egm-structural`, `egm-style` (feature-spec-standard cho design/structural).

## egm-style

3 Blocker, 5 Major, 5 Nit. Không còn chữ "hoặc"; còn lựa chọn ngầm.

- **B1 — §3.1 "Không sửa 4 nơi gọi":** đếm lẫn nơi gọi và nguồn; `MANAGER_NOT_NEEDED` đi qua `return-seat-gate`. Gộp hai gạch thành một luật trong `RevocationService.open`; nói đường "thêm lý do" cũng qua hàm đó.
- **B2 — §3.1 "người gọi truyền hạn ⟹ giữ":** nói rõ áp cả 4 nguồn; xác nhận không nơi gọi nào của 4 nguồn truyền `dueOn` (zoom-out đã kiểm: `transfer-revocation.service.ts:160` không truyền timing).
- **B3 — §3.3 `revocationDueOn`:** "tác vụ cuối" hai nghĩa; chưa nói nối tác vụ với điều chuyển qua cột nào. Đề xuất `min(due_on)` tác vụ còn mở có lý do đang đứng của điều chuyển này; hết tác vụ mở ⟹ `max(due_on)`; chưa có ⟹ null. VD-11 còn `/transfers/:id`.
- **M1 — §3.4:** `source` khi nhiều lý do; `overdue` = `dueOn` khác null và `< hôm nay` theo múi giờ tổ chức.
- **M2 — §3.2:** "chỉ có lý do hồ sơ nghỉ việc" mơ hồ; tác vụ `DEPARTURE` + `RETURN` có bị nhắc đôi không; `due_on` null ⟹ không nhắc; "ngày" của khóa trùng = ngày chạy.
- **M3 — §3.2 SLA:** hòa hạn chọn nguồn nào; phạm vi `TASK` phủ định kép.
- **M4 — §3.6:** hàm tách ra chưa tên/chữ ký; cách biểu diễn tác nhân hệ thống (`PersonnelActor` thêm `SYSTEM` hay truyền `null`) chưa chọn; lịch job chưa nêu.
- **M5 — §3.1 migration:** khối `P0001` thiếu câu lỗi; "ngày làm việc thứ 5" nói theo `nthWorkingDayFrom` n = 5; tách đoạn test migration.
- **N1–N5:** câu "như `maxAttempts`"; câu `decisionDueOn`; bỏ "(SOLID)", nêu mặc định `on`, hình phản hồi `{ candidates, required }`; "đăng ký" = `device_registrations`, tên giá trị kết quả thu máy; câu mục tiêu §1 không kiểm được; §2.1 chuyển thành bảng.

Đối chiếu DECISIONS: D13-1 không nói ngày mở rơi vào ngày nghỉ — SPEC thêm luật "ngày làm việc kế là ngày 1" (khớp VD-2, là làm rõ chứ không phải lựa chọn Owner). D13-2, D13-5/D13-56 khớp.

## egm-design

1 Blocker, 9 Major, 5 Nit (đã đối chiếu code).

- **B1 — migration `…5000` nổ trigger bất biến của `provisioning_task_reasons`:** `provisioning_task_reason_reject_change()` (`20261109200200_licensing_revocation_timing/migration.sql:32-46`) chỉ cho đổi cột rút lý do ⟹ `UPDATE … SET due_on` lỗi `55000`. Chỉ ghi `provisioning_tasks.due_on` không đủ: `RevocationRecorder.record` tính lại bằng `markTiming(effectiveTiming(standing))` (`revocation-recorder.service.ts:83-85`) ⟹ lần thêm/rút lý do sau đưa về NULL. Cần nêu cách vượt trigger (tắt trigger trong giao dịch rồi bật lại) + test trigger vẫn chặn sau migration.
- **M1 — trạng thái:** enum có `RETRY_SCHEDULED`, `FAILED` (`licensing.prisma:128-137`); repo nhắc hiện loại `COMPLETED`, `CLOSED_FAILED`, `CANCELLED` (`ghost-seat-revocation-overdue.repo.ts:14`). SPEC dùng `QUEUED`, `IN_PROGRESS` ⟹ hồi quy ghost seat + tác vụ đang thử lại không được gán hạn. Dùng `NOT IN (COMPLETED, CLOSED_FAILED, CANCELLED)` cho cả migration và nhắc.
- **M2 — khối `P0001`** biến deploy thành lỗi cứng; đọc giá trị từ bảng thay vì chặn. Deploy cuốn chiếu: bản cũ mở tác vụ sau ảnh chụp migration ⟹ NULL mãi. Thêm câu kiểm sau deploy (0 tác vụ 4 nguồn `due_on` NULL).
- **M3 — migration `…5100` thiếu trigger `device_return_tasks_guard`** (`20261124134500_…/migration.sql:6-7`): thêm `transfer_id` vào bộ cột bất biến + test.
- **M4 — lỗi mở việc thu máy trong `TransferSettlementService.record`** làm hỏng cả giao dịch hiệu lực điều chuyển; thứ tự khóa (`registry.repo.ts:240-248`, `device-return-task.service.ts:13-22`) chưa nêu. Cần thứ tự khóa + chính sách lỗi.
- **M5 — điều chuyển rồi nghỉ việc cùng máy `PC`:** `openForDeparture` bỏ qua; `moveDue`/`cancelOfCase` chọn theo `offboardingCaseId` không chạm việc của điều chuyển. Nói rõ ai giữ việc.
- **M6 — SLA đơn vị `TRANSFER`:** một điều chuyển nhiều tác vụ, `due_on` khác nhau; chưa nói lấy min/max/lý do `TRANSFER`. `TASK` với tác vụ `TRANSFER` + `RETURN` thuộc cả hai hoặc không cái nào.
- **M7 — nhắc:** loại trừ "chỉ có lý do nghỉ việc" trái code (`none`); khóa trùng theo mã ⟹ thông báo thứ hai trong ngày; service hiện **không** ghi audit, SPEC đòi "1 audit" ⟹ ghi audit chỉ khi tạo được thông báo; chọn mã theo lý do quá hạn.
- **M8 — §3.6 trái D13-54:** `leaveInTx` gọi `audit.accountLockReminder` (audience `SUPER_ADMIN`, `offboarding-audit.service.ts:84-97`) ⟹ là nhắc Super Admin; VD-18 "1 audit" sai (thực tế 2); "tài khoản khóa" sai.
- **M9 — thiếu "Phương án đã cân nhắc" + "Rủi ro"** (trùng structural). Phương án cần lập luận: tính hạn lúc đọc thay vì lưu; tài khoản đứng thay Super Admin như `TransferGuardService.standIn` (`transfer-guard.service.ts:119-140`) thay vì nới CHECK; bảng riêng thay cột `transfer_id`.
- **N1:** nới CHECK cho mọi đường; cân nhắc `left_by_system`; mapper `leftOf` (`offboarding.mapper.ts:101-114`) sẽ hiện sai; thêm `SET LOCAL lock_timeout` cho `…5100`, `…5300`.
- **N2:** `personnel/offboarding/` đã 25/25 tệp ⟹ đặt job ở `personnel/departure-closure/`; job hiện là bộ đếm giờ trong tiến trình ⟹ "mỗi giờ, idempotent"; đọc lại + `markLeftRefusal` trong khóa; từ chối `NOT_HANDING_OVER`, `LAST_WORKING_DAY_AHEAD` là bỏ qua, không tính lỗi.
- **N3:** cửa sổ lịch nghỉ cho `getNonWorkingDates`; đọc tham số + lịch một lần mỗi giao dịch; kiểm `n ≥ 1`.
- **N4:** việc thu máy có thể sinh ra đã quá hạn khi hiệu lực được nhận trễ (đúng D13-56) — nói rõ + VD; máy qua hai lần điều chuyển giữ việc đầu.
- **N5:** tên `GhostSeatRevocationOverdueService`; `offboardingCaseId` nullable là breaking ở DTO; route ứng viên đọc theo lô, không khóa; người nhận nhắc của người đã nghỉ rơi về mọi IT.

Đã kiểm khớp: tầng module; `nthWorkingDayFrom`; personnel → devices hợp lệ; D13-1, D13-56, D13-57 khớp code; CHECK `offboarding_case_changes_changed_by_one` khớp `20261113001500_personnel_mailbox_lock/migration.sql:30-38`.

## egm-structural

2 Blocker, 6 Major, 6 Nit (không mở code).

- **B1 — thiếu mục "Phương án đã cân nhắc"** (tiêu chuẩn bắt buộc): `nthWorkingDayFrom` vs `decisionDueOn`, một chỗ `RevocationService.open` vs 4 nơi gọi, `source=TASK`, cột `transfer_id` vs bảng riêng.
- **B2 — thiếu mục "Rủi ro và giảm thiểu"** tổng hợp (migration không `down`, khối `P0001`, loạt nhắc sau backfill, `ADD VALUE` tách tệp, `offboarding_case_id` nullable, job hàng loạt, thứ tự merge) và "Vấn đề" chỉ một câu.
- **M1 — VD không có MUT:** VD-2, 4, 10, 13, 15, 16, 18, 19, 22, 24, 25, 26, 31, 33 (VD-27, 28 là test khóa — ghi "không MUT"). Đề xuất MUT cho VD-2, 13, 19, 22, 24, 26, 31, 33.
- **M2 — yêu cầu thiết kế không có VD:** 3 ca migration không đánh số, khối `P0001`; `revocationDueOn` null trước khi hết ân hạn và ở danh sách; 403 của route ứng viên, tham số `on`; lỗi một hồ sơ không chặn hồ sơ khác; `LAP`/`OTH` chỉ liệt kê; mô tả tham số; `?overdue=true` phủ mọi nguồn.
- **M3 — VD-18 "tài khoản khóa" mâu thuẫn §3.6** (trùng zoom-out M3).
- **M4 — VD-11 `/transfers/:id`** (trùng).
- **M5 — "4 nguồn" dùng trước khi định nghĩa;** thêm cột vào bảng §2.1.
- **M6 — dòng 5 và §9 thiếu D13-57, D13-61;** D13-55 (QĐ ở Đ8) chưa vào "Ngoài phạm vi".
- **N1–N6:** bảng tóm tắt 4 migration; **VD-5 "hạn 20/12" là Chủ nhật** (sửa ngày); CHECK dài nên thành khối code; G2 `ABRUPT_DEPARTURE` rơi vào đâu; dòng 5 trùng lịch sử; §9 nên đứng sớm hơn.

Đã kiểm, không lỗi: cấp tiêu đề; các bảng đủ cột; ngày VD-1→4, 7, 8, 18 khớp lịch 2026.
