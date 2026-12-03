# FE Notes — Gói `plan-switch` (Đổi gói cùng phần mềm)

Tài liệu tóm tắt hợp đồng API và điểm cần cập nhật trên FE cho gói `plan-switch` (chi tiết schema đầy đủ nằm trong `openapi.json` ở gốc repo BE).

## 1. Form "Xin phần mềm" — Preview & Submit

- **`POST /api/v1/access-requests/preview`**
  - Request body nhận thêm tùy chọn `switchFromAssignmentId?: string` (UUID).
  - Response thêm:
    - `otherPlansHeld`: mảng các gói trả phí khác của cùng ứng dụng mà người gửi đang giữ (không gồm quyền theo vai):
      - `assignmentId`, `planId`, `planName`, `provisioningType` (`K1`–`K5`)
      - `monthlyPrice`: `MoneyView | null`
      - `paidThroughOn`: `string | null` (chỉ có với `K1` trả trước, tính qua `k1PaidThroughOn`)
      - `revocationUnderWay`: `boolean`
    - `limits.refusal` có thêm hai giá trị `'HOLDS_OTHER_PLAN'` và `'OTHER_PLAN_REQUEST_OPEN'`.
    - `canSubmit`: `false` nếu đang giữ gói khác cùng ứng dụng mà chưa truyền `switchFromAssignmentId` hợp lệ (hoặc có Request mở cho gói khác).
  - Gợi ý UI:
    - Khi `otherPlansHeld.length > 0`, hiển thị thông báo: *"Bạn đang giữ gói X của ứng dụng A. Gói mới sẽ **thay cho** gói này (gói cũ sẽ được thu hồi trong 2 ngày làm việc sau khi cấp)"* — không có tùy chọn "giữ cả hai".
    - Nếu chỉ có 1 phần tử → chọn sẵn và yêu cầu người dùng xác nhận; nếu > 1 → chọn 1.
    - Nếu `paidThroughOn !== null` → hiển thị dòng *"Gói cũ đã trả trước tới `paidThroughOn`"* (hoàn tiền nếu có xử lý ngoài hệ thống).

- **`POST /api/v1/access-requests`** & **`POST /api/v1/request-tickets`**
  - Nhận thêm trường tùy chọn `switchFromAssignmentId?: string` (UUID) trên Request cá nhân / từng item của phiếu.
  - Mã lỗi mới:
    - `409 ACCESS_REQUEST.HOLDS_OTHER_PLAN` (`details.otherPlansHeld`)
    - `409 ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN` (`details.existingRequestId`)
    - `422 ACCESS_REQUEST.SWITCH_SOURCE_INVALID` (`details.reason`: `NOT_FOUND | NOT_PERSONAL | NOT_OWNED | ENDED | NOT_GRANTED | DIFFERENT_APPLICATION | SAME_PLAN | NOT_PAID | ROLE_RIGHT`)
    - `409 ACCESS_REQUEST.SWITCH_SOURCE_BUSY` (`details.existingRequestId`)
    - `422 REQUEST_TICKET.DUPLICATE_APPLICATION_IN_TICKET` (nhiều item trong cùng 1 phiếu thuộc cùng 1 ứng dụng trả phí)

- **Request nhóm (`POST /api/v1/group-requests`)**
  - Dòng của người đang giữ gói trả phí khác của cùng ứng dụng bị từ chối với `reason: 'HOLDS_OTHER_PLAN'` (người đó tự gửi Request cá nhân có `switchFromAssignmentId`).

## 2. Chi tiết Request & Hàng chờ duyệt / IT cấp

- **`GET /api/v1/access-requests/{id}`**
  - Trả thêm `planSwitch: PlanSwitchView | null`:
    - `fromAssignmentId`: `string`
    - `fromPlan`: `{ id: string; name: string }`
    - `fromProvisioningType`: `'K1' | 'K2' | 'K3' | 'K4' | 'K5'`
    - `fromMonthlyPrice`: `MoneyView | null`
    - `fromPaidThroughOn`: `string | null` (chỉ K1)
    - `outcome`: `'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'NOT_REVOKED' | null` (có sau khi Request `COMPLETED`)
    - `revocationTaskId`: `string | null`
  - Gợi ý UI: hiển thị khối *"Thay cho gói X (giá …/tháng; đã trả trước tới …)"*; trên màn IT cấp hiển thị ghi chú *"Cấp xong hệ thống tự mở tác vụ thu hồi gói cũ"*.

## 3. IT Cấp / Thu hồi & Gia hạn

- **Cấp vào cùng thuê bao (`POST /api/v1/provisioning-tasks`)**:
  - Trả `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION` — hiển thị hướng dẫn: đổi loại gói trên cùng thuê bao hiện chưa hỗ trợ, chọn thuê bao khác của gói mới hoặc liên hệ điều phối.
- **Tác vụ thu hồi (`REVOCATION_SOURCES`)**:
  - Thêm nguồn `PLAN_SWITCH` — nhãn hiển thị *"Đổi gói"*, liên kết về Request đổi gói (`referenceId`).
- **Gia hạn quyền (`POST /api/v1/renewal-requests`)**:
  - Nếu quyền nguồn (hoặc bản ghi trong chuỗi gia hạn) đang có Request đổi gói mở → trả `409 RENEWAL_REQUEST.SWITCH_PENDING` (`details.requestId`).

## 4. Thông báo Inbox mới

- `PLAN_SWITCH_OLD_PLAN_REVOKING` (gửi người giữ quyền khi cấp xong gói mới và hệ thống mở thu hồi gói cũ).
- `PLAN_SWITCH_MANUAL_REVOKE` (gửi IT phụ trách phòng khi cấp xong gói mới nhưng không mở được thu hồi tự động — cần kiểm tra/thu hồi thủ công).
- `REVOCATION_TASK_OPENED` có thêm nhãn nguồn `PLAN_SWITCH` (*"Đổi gói"*).
