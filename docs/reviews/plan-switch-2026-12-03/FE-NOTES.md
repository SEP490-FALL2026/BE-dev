# FE Notes — Gói `plan-switch` (Đổi gói cùng phần mềm)

Tài liệu tóm tắt hợp đồng API và điểm cần cập nhật trên FE cho gói `plan-switch` (chi tiết schema đầy đủ nằm trong `openapi.json` ở gốc repo BE).

## 1. Form "Xin phần mềm" — Preview, Submit, Draft & Resubmission

- **`POST /api/v1/access-requests/preview`**
  - Request body nhận thêm tùy chọn `switchFromAssignmentId?: string` (UUID).
  - Response thêm:
    - `otherPlansHeld`: mảng các gói trả phí khác của cùng ứng dụng mà người gửi đang giữ (không gồm quyền theo vai):
      - `assignmentId`, `planId`, `planName`, `provisioningType` (`'K1' | 'K2'`)
      - `monthlyPrice`: `MoneyView | null`
      - `paidThroughOn`: `string | null` (chỉ có với `K1` trả trước, tính qua `k1PaidThroughOn`)
      - `revocationUnderWay`: `boolean`
    - `limits.refusal` có thêm hai giá trị `'HOLDS_OTHER_PLAN'` và `'OTHER_PLAN_REQUEST_OPEN'` (kèm `openRequestId`).
    - `canSubmit`: `false` nếu đang giữ gói khác cùng ứng dụng mà chưa truyền `switchFromAssignmentId` hợp lệ (hoặc có Request mở cho gói khác).
  - Gợi ý UI:
    - Khi `otherPlansHeld.length > 0`, hiển thị thông báo: *"Bạn đang giữ gói X của ứng dụng A. Gói mới sẽ **thay cho** gói này (gói cũ sẽ được thu hồi trong 2 ngày làm việc sau khi cấp)"* — không có tùy chọn "giữ cả hai".
    - Nếu chỉ có 1 phần tử → chọn sẵn và yêu cầu người dùng xác nhận; nếu > 1 → chọn 1.
    - Nếu `paidThroughOn !== null` → hiển thị dòng *"Gói cũ đã trả trước tới `paidThroughOn`"* (hoàn tiền nếu có xử lý ngoài hệ thống).

- **`POST /api/v1/access-requests`**, **`POST /api/v1/access-requests/drafts/{id}/submission`**, và **`POST /api/v1/access-requests/{id}/resubmission`**
  - `POST /api/v1/access-requests` và nháp `INDIVIDUAL` nhận thêm tùy chọn `switchFromAssignmentId?: string` (UUID).
  - Cả 3 route trên (gửi mới, gửi từ nháp, và gửi lại sau khi bị trả về) đều kiểm tra lại GH-4 và có thể trả về 4 mã lỗi mới:
    - `409 ACCESS_REQUEST.HOLDS_OTHER_PLAN`: `details: { held: Array<{ assignmentId: string; planId: string; planName: string }> }`
    - `409 ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`: `details: { requestId: string; planId: string }`
    - `422 ACCESS_REQUEST.SWITCH_SOURCE_INVALID`: `details: { reason: 'NOT_HELD' | 'NOT_SAME_APPLICATION' | 'SAME_PLAN' | 'TYPE_NOT_SWITCHABLE' | 'NOT_GRANTED' | 'ROLE_RIGHT' }`
    - `409 ACCESS_REQUEST.SWITCH_SOURCE_BUSY`: `details: { reason: 'RENEWAL_OPEN' | 'ALREADY_BEING_SWITCHED'; requestId: string }`

- **Phiếu nhiều mục (`POST /api/v1/request-tickets`)**
  - Mỗi mục nhận thêm tùy chọn `switchFromAssignmentId?: string` (UUID).
  - Các từ chối GH-4 và trùng ứng dụng trả về bên trong **`422 REQUEST_TICKET.ITEMS_REFUSED`** (`details.items[]`), với 5 `reason` mục mới:
    - `'HOLDS_OTHER_PLAN'`
    - `'OTHER_PLAN_REQUEST_OPEN'` (kèm `openRequestId`)
    - `'SWITCH_SOURCE_INVALID'` (kèm `details: { reason }` cùng enum 6 giá trị như route đơn)
    - `'SWITCH_SOURCE_BUSY'` (kèm `openRequestId`)
    - `'DUPLICATE_APPLICATION_IN_TICKET'` (kèm `duplicateOfPosition` — hai mục `K1`/`K2` trong cùng phiếu thuộc cùng một ứng dụng)

- **Request nhóm (`POST /api/v1/group-requests`)**
  - Dòng của người đang giữ gói trả phí khác của cùng ứng dụng bị từ chối với `reason: 'HOLDS_OTHER_PLAN'` (người đó tự gửi Request cá nhân có `switchFromAssignmentId`).

## 2. Chi tiết Request & Hàng chờ duyệt / IT cấp

- **`GET /api/v1/access-requests/{id}`** (và các response hành động dùng `AccessRequestQueryService.view`)
  - Trả thêm `planSwitch: PlanSwitchView | null`:
    - `fromAssignmentId`: `string`
    - `fromPlan`: `{ id: string; name: string }`
    - `fromProvisioningType`: `'K1' | 'K2' | 'K3' | 'K4' | 'K5'`
    - `fromMonthlyPrice`: `MoneyView | null`
    - `fromPaidThroughOn`: `string | null` (chỉ K1)
    - `outcome`: `'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'NOT_REVOKED' | null` (có sau khi Request `COMPLETED`)
    - `revocationTaskId`: `string | null`
  - **Lưu ý phạm vi danh sách (D-7, đang chờ Owner chốt):** Hiện tại `planSwitch` chỉ có trong response chi tiết (`GET /api/v1/access-requests/{id}`) và các response hành động trả về `AccessRequestView`. Các endpoint danh sách (`need-decision-queue`, `spend-approvals`, `grant-queue`, `me/access-requests`) chưa gắn `planSwitch`; FE mở chi tiết Request sẽ thấy đầy đủ khối *"Thay cho gói X (giá …/tháng; đã trả trước tới …)"* và ghi chú IT *"Cấp xong hệ thống tự mở tác vụ thu hồi gói cũ"*.

## 3. IT Cấp / Thu hồi & Gia hạn

- **Cấp vào cùng thuê bao (`POST /api/v1/provisioning-tasks`)**:
  - Trả `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION` với `details: { subscriptionId: string; switchFromAssignmentId: string }` — hiển thị hướng dẫn: đổi loại gói trên cùng thuê bao hiện chưa hỗ trợ, chọn thuê bao khác của gói mới hoặc liên hệ điều phối.
- **Tác vụ thu hồi (`REVOCATION_SOURCES`)**:
  - Thêm nguồn `PLAN_SWITCH` — nhãn hiển thị *"Đổi gói"*, liên kết về Request đổi gói (`referenceId`).
- **Gia hạn quyền (`POST /api/v1/access-requests/renewals`)**:
  - Nếu quyền nguồn (hoặc bản ghi trong chuỗi gia hạn) đang có Request đổi gói mở → trả `409 RENEWAL_REQUEST.SWITCH_PENDING` với `details: { requestId: string }`.

## 4. Thông báo Inbox mới

- `PLAN_SWITCH_OLD_PLAN_REVOKING`: gửi người giữ quyền khi cấp xong gói mới và hệ thống mở thu hồi gói cũ.
- `PLAN_SWITCH_MANUAL_REVOKE`: gửi IT phụ trách phòng (hoặc Super Admin nếu phòng không có IT phụ trách) khi cấp xong gói mới nhưng không mở được thu hồi tự động — cần kiểm tra/thu hồi thủ công.
- `REVOCATION_TASK_OPENED` có thêm nhãn nguồn `PLAN_SWITCH` (*"Đổi gói"*).
