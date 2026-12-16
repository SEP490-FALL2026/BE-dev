# EGM design — Đợt 2 SPEC/PLAN 0.8 (Sonnet; điều phối chép lại)

3 Critical, 9 Required, 5 Optional, 4 Nit. Điều phối đã kiểm C1 trên code: **đúng** (`provisioning-grant-writer.service.ts` tạo assignment `effectiveFrom: today` lúc IT nhận việc; `insertAndClaim` ⟹ tác vụ `IN_PROGRESS` ngay; `personalSeatsOf` không lọc `granted_on`; `completedGrantOf` gọi `lockGrantOfRequest` = `FOR UPDATE`).

## Critical

- **C1** "Quyền cấp muộn" sai mô hình: Request `EXECUTING` đã có assignment (`effectiveFrom` = ngày IT nhận, `granted_on` null) ⟹ nằm sẵn trong `snapshot_before.rights` ⟹ bộ quét mở REVOKE ngay khi tác vụ cấp còn `IN_PROGRESS`; `dueOn = max(effectiveOn, effectiveFrom)` = ngày hiệu lực, không phải ngày cấp xong (A-12 kỳ vọng 16/12 không đạt). Sửa: loại khỏi thu hồi / `openRights` assignment `granted_on` null có tác vụ cấp sống; tác vụ `COMPLETED` ⟹ mở REVOKE `dueOn = max(effectiveOn, granted_on)`; `PersonalSeat` thêm `grantedOn`.
- **C2** `completedGrantOfRequest` khóa `FOR UPDATE` tác vụ cấp (tầng 3a) sau khi bộ quét / listener hoàn tất thu hồi đã giữ 3b/6/8 — vi phạm `docs/rules/database-business.md`, deadlock với IT hoàn tất cấp cùng thuê bao. Sửa: đọc không khóa (`grantTaskStatusOf(lock:false)` trả cả `assignmentId`).
- **C3** Vòng hủy nhiều Request trong `BeneficiaryGoneCancellation.run` nay chạm khóa thuê bao (6) + assignment (8) qua `assignments.cancel` ⟹ `lockSeatTarget`, không theo `compareSeatLockOrder`; hai điều chuyển cùng ngày cùng pool có thể deadlock. Sửa: khóa tác vụ theo id tăng ⟹ Request ⟹ hủy theo `compareSeatLockOrder`; VD đồng thời (2 connection, barrier).

## Required

- **R1** `AssignmentService.cancel` / `endWithoutSeat` / `giveBackReplaced` nhận `AuthenticatedPrincipal`; tệp ngoài T-A3.
- **R2** `TransferEffectsService.apply` đọc `seats` trước khi hủy Request ⟹ ảnh chụp / `rightCount` thừa quyền vừa hủy; `releaseForTransfer` có thể trả chồng với hủy Request (EXTEND). Sửa: hủy trước rồi đọc; A-10 kiểm không trả hai lần; preview khớp run.
- **R3** `TransferTellingService.revocationOpened` vẫn gọi `transferRightsRevoking` (cả `reopen`) — ghi rõ xóa.
- **R4** `pendingOldGrants` đếm theo Request, không theo dòng nhóm ⟹ kẹt khi Request nhóm còn mở; tác vụ `FAILED` chưa đóng giữ điều chuyển `REVOKING` mãi ⟹ `TRANSFER_SETTLING` chặn điều chuyển mới. Sửa: đếm theo (requestId, employeeId); VD nhóm + `FAILED`; lối thoát.
- **R5** T-A2 xóa `findInGraceOf` khi nơi dùng còn sống ⟹ không biên dịch; test R-49 đỏ tới T-A4 ⟹ mốc CI 1 nên sau T-A4; A-17/A-8 phần SLA tách theo T-A7.
- **R6** Seed không chạy bộ quét ⟹ A-27 không đạt; chọn cơ chế.
- **R7** Sót xóa R-49: `afterRightReplaced` (`seat-release.service.ts`), `buildTransferOffsets` (`invoice-allocation.policy.ts`), spec `seat-release-k1-transfer`; ghi hệ quả D14-26: không còn bù trừ hóa đơn `K1` năm khi điều chuyển.
- **R8** Anchor CHECK `…5010` không duy nhất (`CLOSED_FAILED` và `CANCELLED`); ghi anchor đầy đủ có vị từ trạng thái; VD `CLOSED_FAILED` vẫn `23514`.
- **R9** `liveTaskStatus = null` với `EXECUTING` ⟹ `NEEDS_IT_CHECK`; `RETRY_SCHEDULED` ⟹ `NEEDS_IT_CHECK` có chủ ý.

## Optional / Nit

- **O1** Tác vụ cấp `QUEUED` hiếm (claim ngay) — lợi thực chủ yếu là `EXTEND` `QUEUED`; fixture A-10/A-11 không ép trạng thái bằng SQL.
- **O2** Hai mã lý do hủy (`TRANSFER_EFFECTIVE` vs `BENEFICIARY_TRANSFERRED`); chữ `GRANT_TASK_CANCELLED` nói "rút Request" — Đ4.
- **O3** Preview phải đọc `liveTaskStatus` không khóa; test preview = run.
- **O4** `…5200`: CHECK `access_requests_replaces_or_switch_check` tự rơi khi DROP COLUMN — liệt kê.
- **O5** Job `setTimeout` trượt tới ~1 giờ — ghi chấp nhận.
- N1 câu "migration backfill `…5000`" dễ nhầm; N2 JSON escalation cũ cần reset; N3 không dọn CHECK `limit_exemption_known`; N4 không rò quyền.
