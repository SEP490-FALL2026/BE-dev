# EGM codebase-details — Đợt 2 SPEC/PLAN 0.8 (Sonnet; điều phối chép lại)

2 Critical, 12 Required, Optional, Nit. Phần lớn tham chiếu khớp code.

- **F1 (Critical)** Anchor `closed_by_app_user_id IS NOT NULL` ở cả `CLOSED_FAILED` (migration `20261024030100` dòng 138-144) và `CANCELLED` (145-149); mẫu `20261222000200` đếm đúng 1 lần ⟹ nổ. Anchor có vị từ `status = 'CANCELLED'::"ProvisioningTaskStatus"`; VD `CLOSED_FAILED` vẫn `23514`. Trigger chuyển trạng thái cho `QUEUED→CANCELLED` vô điều kiện.
- **F2 (Critical)** `cancelTask` ⟹ `assignments.cancel(tx, actor)` (`assignment.service.ts:412-421`, `giveBackReplaced` dòng 442/590); `LicensingApi.cancelGrantOfRequest` (`licensing.api.ts:256`) + `GrantCancelInput` mở actor; tệp ngoài T-A3.
- **F3** `completedGrantOfRequest` khóa; listener hoàn tất thu hồi "never waits" ⟹ dùng `grantTaskStatusOf(lock:false)` trả `assignmentId`.
- **F4** `NOT_APPLICABLE` không thuộc `GrantCancelAction`; `decide` switch đầy đủ; hằng `TRANSFER_EFFECTIVE_CANCEL_REASON` ở `licensing-open-grants.types.ts`.
- **F5** `revocationOpened` gửi `TRANSFER_RIGHTS_REVOKING` (`transfer-telling.service.ts:87-94`), khóa trùng nuốt âm thầm; `PARAM_KEYS` hiện `[transferId, employeeId, toDepartmentId, rightCount]` (`inbox.policy.ts:276`), đích null (`notification-target.policy.ts:74`); dùng lại thân `transferGraceStarted`; `getDepartmentHeads` nhận ngày.
- **F6** `BeneficiaryGoneResult` thiếu `grantsCancelled`; điểm gọi hủy trong `run()` trước `closing`; kết quả khác `CANCELLED` thì không hủy Request; `liveTaskStatus` null ⟹ `NEEDS_IT_CHECK`.
- **F7** Tệp ngoài danh sách: `dashboards/it-admin/it-admin-dashboard.service.spec.ts`, `super-admin-dashboard.service.spec.ts`, `test/http/dashboards/dashboards.http-spec.ts` (T-A6); `test/integration/personnel/transfer-revocation-reopen.integration-spec.ts`, `test/http/personnel/department-transfer-revocations.http-spec.ts`, `transfer-revocation.{controller,errors,http-errors}.ts` (mô tả "grace").
- **F8** Grep sai: T-A2 `supersede` khớp 81 tệp ngoài phạm vi; T-A4 `TRANSFER_GRACE` khớp mã của T-A2/T-A5/T-A10; điều kiện T-A10 không về 0 vì `ghost_seat_exemptions.reminded_at`.
- **F9** T-A6 xóa `graceWindowsOf`, `transferGraceRequests`… mà `revocation-sla-query.service.ts:121-123` (T-A7) còn dùng ⟹ dời xóa sang T-A7.
- **F10** `test/http/personnel/offboarding-cases.http-spec.ts` thuộc cả A (T-A1) và B (T-B7), kiểm mô tả nhắc `DEPARTURE_REVOCATION_WORKING_DAYS`; A sửa luôn mô tả `offboarding.{dto,controller}.ts`, B để ca B-37 ở tệp riêng.
- **F11** Seed: đề xuất gọi `POST /department-transfers/:id/revocations` (`transfer-revocation.controller.ts:42`, IT phòng mới) để mở tác vụ.
- **F12** B-37 route thật `/offboarding-cases`.
- **F13** `…5200`: thêm `access_requests_replaces_or_switch_check` (`20261223000100:17-20`), `department_transfers_grace_check`, `department_transfers_superseded_check`.
- **F14 (Optional)** Dùng lại `OpenRequestService.idsOf` thay `openRequestIdsAmong`; audit `TOOK_EFFECT` trùng `EFFECTIVE`; `escalation-results.json.ts`, `escalation.dto.ts` không cần sửa; mẫu `DepartureCancellationService` cho thứ tự khóa ⟹ hủy.
- **F15/F16** Ghi chú thứ tự khóa trong listener hiệu lực; xóa cả `lockLiveRevocation`; liệt kê `endReplacedByGrant`, `regrantedAmong`; `countsOf`/`rightOutcome`; mốc SPEC đổi sang `f6f555cdd`; §2 hạn nghỉ việc nói đúng N ngày làm việc.
