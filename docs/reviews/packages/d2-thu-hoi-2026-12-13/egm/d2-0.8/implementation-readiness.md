# EGM implementation-readiness — Đợt 2 SPEC/PLAN 0.8 (Sonnet; điều phối chép lại)

Kết luận: chưa sẵn sàng giao nguyên trạng — 4 Critical, 9 Required, 5 Optional, Nit.

## Critical

- **F1** `verdictOf`: dòng nhóm đi `byLine` (trả `NEEDS_IT_CHECK` cho `EXECUTING`) trước mọi xét — chỉ thêm `liveTaskStatus` thì A-11 không bao giờ `CANCEL`. Đề xuất `verdictOf(scope, request, line, liveTaskStatus)`; `judge()`/`preview()` gọi `grantTaskStatusOf(tx, requestId, group ? employeeId : undefined, { lock })`; chỉ có tác dụng với `PAID_OLD_DEPARTMENT`; bảng quyết định (không nhóm `EXECUTING`/`RENEWAL AWAITING_EXECUTION` + `QUEUED` ⟹ `CANCEL`, khác/null ⟹ `NEEDS_IT_CHECK`; `AWAITING_IT_CLOSE` ⟹ `NEEDS_IT_CHECK`; nhóm dòng `EXECUTING` + `QUEUED` ⟹ `CANCEL`, khác/null ⟹ `NEEDS_IT_CHECK`; `ALL_OPEN` không đổi). Thêm A-15b, MUT-A11b.
- **F2** Đường hủy hệ thống thiếu: `BeneficiaryGoneClosing.cancelRequest`/`cancelLine` không hủy tác vụ; facade `LicensingApi.cancelGrantOfRequest` nhận `AuthenticatedPrincipal`; `AssignmentService.cancel` (`licensing/assignment/assignment.service.ts`, ngoài T-A3) nhận principal ⟹ `endWithoutSeat`, `giveBackReplaced`; `GrantCancellation` (`licensing.types.ts`) cần `NOT_APPLICABLE`; `BeneficiaryGoneResult` (`requests/public/requests.types.ts`) cần `grantsCancelled`, `requestsToCheckIds`. Đề xuất chữ ký + luồng trong `BeneficiaryGoneCancellation.run`: (1) `cancelGrantOfRequest(tx, SYSTEM, {…, cause: 'TRANSFER_EFFECTIVE'})`; (2) kết quả khác `NO_TASK`/`CANCELLED` ⟹ ném lỗi; (3) `cancelRequest`/`cancelLine`. Thêm tệp + grep vào T-A3.
- **F3** Trạng thái trung gian: T-A2 xóa `findInGraceOf`/`TransferInGrace` mà `transfer-grace-hold.listener.ts` (T-A4) và `my-transfer.service.ts` (T-A6) còn dùng ⟹ build đỏ; `graceOf`… dùng ở `transfer-impact.service.ts` (T-A6); thu hẹp phase/outcome ở T-A2 nhưng DTO ở T-A6; giữa T-A2 và T-A4 mọi `EFFECTIVE` có `graceEndsOn` null bị coi `IN_GRACE`. Đề xuất (a) đảo T-A4 trước T-A2, hoặc (b) T-A2 không xóa các hàm/kiểu đó, dời xóa sang T-A6; test R-49 đỏ ở mốc CI 1 là dự kiến.
- **F4** Seed §3.10: coder phải tự chọn 2 người ("vai đặc biệt" không định nghĩa); seed không chạy bộ quét nên không có tác vụ `TRANSFER`, không đóng điều chuyển ⟹ A-27 không bảo đảm. Chốt mã `NV-…` và cơ chế (seed gọi `TransferRevocationService.sweep` in-process) + tệp được phép.

## Required

- **F5** H = `createHttpContractApp` không DB: A-18 (phần pha), A-22, A-29, B-13, B-37 ⟹ I; B-37 route thật `/offboarding-cases`, không có `/departures`.
- **F6** CHECK `provisioning_tasks_status_columns` có `closed_by_app_user_id IS NOT NULL` ở cả nhánh `CLOSED_FAILED` và `CANCELLED` ⟹ migration `…5010` phải chỉ đổi nhánh `CANCELLED`, dừng nếu không đúng một lần; A-37 thêm ca `CLOSED_FAILED` ⟹ `23514`.
- **F7** §3.2 chữ: thiếu bản en ("by {revocationDueOn:date}" ⟹ "no later than …") và danh sách mã cụ thể (4 chuỗi ở `notification-texts-org.types.ts` dòng 54, 56, 69, 71).
- **F8** Audit `TOOK_EFFECT` ở T-A2: `grantsCancelled` chưa có nguồn ⟹ T-A2 ghi 0, T-A3 nối; kiểu số.
- **F9** Thứ tự trong `record`/`takeEffect` (+ `openReturnTasksForTransfer` của T-A8) và thứ tự khóa tổng chưa nêu; hạn thu máy (`nthWorkingDayFrom(effectiveOn,1)`) khác hạn quyền có chủ ý (D13-56) — ghi rõ.
- **F10** Luật CI đỏ §9 vs "ngoài danh sách ⟹ dừng": cho phép sửa/xóa `test/**`, `*.spec.ts` theo §9 dù ngoài danh sách, ghi PROGRESS.
- **F11** VD thiếu "Cho": A-12 (người như A-5 + phần mềm thứ ba), A-10/A-11 (người như A-5), A-17 (Jira đã xong hay cả hai nhận lý do), A-7 (ghi hiệu lực 14/12, lượt quét mở tác vụ đầu chạy 16/12), A-21 (khoảng truy vấn), A-8 (bộ quét chạy cả T7), A-14 (kiểm kết quả quan sát được, không spy).
- **F12** MUT-A8 viết lại: "`verdictOf` coi `QUEUED` là `CANCEL` cả với `ALL_OPEN`"; thêm MUT-A11b (dòng nhóm), MUT-A12 (bỏ `effectiveFrom` của quyền cấp muộn).
- **F13** Nhánh B: T-B3 dẫn PLAN-0.5 T5 lẫn tệp của A — liệt kê rõ; T-B1 bỏ `parameter-definitions.policy.ts`; B-7b, B-8 dùng `RETURN`; 0.5 MUT-1 đổi thành `RETURN`; điều kiện bắt đầu SPEC/PLAN ("xong nấc 2") lệch PROMPT-B ("…4000 trên dev").

## Optional / Nit

- **F14** Thông báo: `dueOn` là ngày hiệu lực (không phải hạn tác vụ); cú pháp `{dueOn:date}`; `PARAM_KEYS_BY_CODE` của `TRANSFER_RIGHTS_REVOKING` đổi đủ 7 khóa; chép đích từ `TRANSFER_GRACE_STARTED` trước khi xóa.
- **F15** `TransferEffectiveService` vs `TransferEffectsService` dễ nhầm — ghi một dòng.
- **F16** T-A1 bỏ cả đọc `DEPARTURE_REVOCATION_WORKING_DAYS` + `nonWorking` ở `dashboard-facts.service.ts` (lint).
- **F17** A-20: logic ở `optimization/decision/decision-reclaim.service.ts` (`graceNotBefore`) — thêm spec vào T-A10; mock trả mặc định thật.
- **F18/F19** PROMPT-B báo cáo thống nhất `logs.txt`; A-24 liệt kê 6 cột.
