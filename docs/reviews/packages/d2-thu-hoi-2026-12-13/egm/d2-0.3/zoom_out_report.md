# Stage 5 — Initial Zoom Out — Đợt 2 SPEC 0.3 (13/12/2026)

Target: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d2-0.3.md`. Reviewer Sonnet, Goldfish riêng.

## egm-inventive-catalyst (REVIEW)

Không thấy mâu thuẫn với D13-1..6, D13-48..57; không vi phạm tầng. `nthWorkingDayFrom` hợp lệ; hook một chỗ ở `RevocationService.open` sạch; không nơi gọi nào truyền `notBefore`.

1. **Major — §3.7/T8 việc thu máy `PC` khi điều chuyển:** "đăng ký đã có việc mở ⟹ bỏ qua" + CHECK XOR không đối xứng. Điều chuyển mở việc PC, người đó nghỉ việc ⟹ `openForDeparture` bỏ qua (`device-return-task.repo.ts:118-126`, `device-return-task.service.ts:38-44`), hồ sơ nghỉ việc không có việc thu máy; bàn giao IT (`it-handover.repo.ts` đọc `offboardingCaseId`) không thấy máy. Trigger `20261124134500_device_return_tasks_guard_open_columns/migration.sql:6-9` khóa `offboarding_case_id`; SPEC không nhắc trigger này, `transfer_id` mới không được khóa. Đề xuất: thêm `transfer_id` vào bộ cột khóa; định nghĩa bàn giao việc khi nghỉ việc; VD-34.
2. **Major — §3.1 migration gán hạn:** khối `P0001` khi có dòng tham số là "bom hẹn giờ" lúc deploy; đếm ngày làm việc viết lại bằng SQL (bản thứ hai của luật), test không phủ ngày lễ. Đề xuất: đọc tham số bằng `COALESCE(…, 5)` thay vì chặn; hoặc làm ở app.
3. **Nit — §3.2:** mã thông báo chọn theo lý do lúc chạy, khóa trùng theo mã ⟹ lý do `GHOST_SEAT` rút giữa ngày có thể ra hai thông báo. Đề xuất khóa trùng chung theo tác vụ + ngày. SLA `source=TASK` với tác vụ có cả `TRANSFER` + `RETURN` chưa rõ.
4. **Nit — §3.6:** nới CHECK `left_by_app_user_id` (theo D13-57, chấp nhận). Trigger bất biến đã khóa cột sau `LEFT`.

## egm-zoom-out

Kết luận: **PASS có sửa (không Blocker)**; 4 Major, 6 Nit.

- **M1 — §3.3, §3.4:** cần API đọc mới của licensing mà SPEC/T5 không nêu. `transfer-query.service.ts` không có dữ liệu thu hồi; tiền lệ `LicensingApi.listTransferIdsWithFailedRevocation` (`licensing.api.ts:291`). Quyền của người đọc qua `licensing.pageHeldSoftwareOf` ⟹ `HeldSoftware` (`licensing.api.ts:127`) ⟹ mở rộng `HeldSoftware` `{ source, dueOn }`; đọc hạn điều chuyển một câu theo lô; `overdue` tính, không lưu. Thêm tệp licensing vào T5.
- **M2 — §3.7 liệt kê sai tệp đọc `offboardingCaseId`:** `it-handover.repo.ts:9`, `offboarding-audit.service.ts:74-80`, `role-duties-*` là cột của bảng khác, không phải `device_return_tasks`. Chỗ đọc thật chỉ ở `devices/return-task/*` (`dto:70`, `mapper:78`, `repo:26,135,147,160,169`, `service:50,67`, `types:13`).
- **M3 — §3.6 tự mâu thuẫn:** SPEC nói job không khóa tài khoản, VD-18 lại kỳ vọng "tài khoản khóa". `identity.markEmployeeLeft` chỉ làm đăng nhập bị từ chối; `accountLockAt` vẫn NULL. Sửa VD-18.
- **M4 — §3.2 bộ lọc nhắc:** repo hiện (`ghost-seat-revocation-overdue.repo.ts:12-20`) loại trạng thái `COMPLETED`, `CLOSED_FAILED`, `CANCELLED` (giữ `RETRY_SCHEDULED`, `FAILED`) và bỏ tác vụ có **bất kỳ** lý do hồ sơ nghỉ việc đang đứng. SPEC ghi `QUEUED`, `IN_PROGRESS` và "chỉ có lý do nghỉ việc" ⟹ khác code, có thể nhắc đôi tác vụ hỗn hợp và bỏ tác vụ đang thử lại. Đề xuất giữ bộ lọc hiện có, chỉ bỏ điều kiện `GHOST_SEAT`; VD tác vụ hỗn hợp.
- **N1:** migration đếm ngày bằng SQL + khối `P0001` là bẫy lúc deploy; thêm ca có dòng `non_working_dates`.
- **N2:** `GhostSeatRevocationOverdueService` phủ mọi nguồn mà giữ tên — SPEC phải nói đổi tên hay giữ.
- **N3:** route ứng viên dùng lại `TransferGuardService.successorFacts` (`transfer-guard.service.ts:61-92`) + `successorCandidateRefusal`; `required` từ cùng hàm của đường lưu.
- **N4:** `openReturnTasksForTransfer` chép `openForDeparture` ⟹ một hàm riêng tư nhận chủ sở hữu + lọc loại máy, hai vỏ public; `correlationId` của audit dùng id điều chuyển.
- **N5:** vài chi tiết quá sâu ở §3.1, §3.6 (giữ CHECK vì là migration).
- **N6:** job tự nghỉ việc chưa nêu tên/lịch; đơn vị SLA `TASK` chưa nói `rightsLeft`, `startOn`; câu "Không sửa 4 nơi gọi" lộn xộn.

Đã kiểm, không lỗi: tầng module; `TransferSettlementService.record` là điểm chung; `RevocationService.open` nhận `timing` qua `assertTiming`, nơi gọi `TRANSFER` không truyền `notBefore`.
