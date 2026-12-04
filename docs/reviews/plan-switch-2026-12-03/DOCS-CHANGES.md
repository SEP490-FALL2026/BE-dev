# DOCS-CHANGES — Danh sách thay đổi tài liệu cần cập nhật ở repo Docs (Q-5)

> Repo Docs nằm ngoài phạm vi sửa tự động của nhánh BE `feat/plan-switch`. File này ghi lại toàn bộ mục cần đồng bộ sang repo Docs (số QĐ chính thức do đội Docs cấp; lưu ý `QĐ-121` đã có người dùng).

## 1. Dự thảo Quyết định mới — Đổi gói của một người (Owner chốt Q-1…Q-9)

- **GH-4 (Một gói trả phí `K1`/`K2` trên mỗi ứng dụng):** Một nhân viên tại một thời điểm không giữ quá một gói trả phí của cùng một ứng dụng và không mở song song nhiều Request cho các gói trả phí khác nhau của cùng một ứng dụng; không có cờ ngoại lệ (Q-1).
- **Khai báo "thay cho" (`switchFromAssignmentId`):** Request cá nhân đổi sang gói khác cùng ứng dụng phải chỉ định quyền đang giữ làm nguồn thay thế. Request nhóm không hỗ trợ đổi gói; dòng của người đã giữ gói khác bị từ chối `HOLDS_OTHER_PLAN` (Q-4).
- **D-6 = A (Owner):** Request tiếp tục gửi lại sau _Trả về_ vẫn kiểm GH-4 theo SPEC 2.2 §3.2.
- **Kiểm ngân sách:** Kiểm theo toàn bộ chi phí gói mới, không áp công thức trừ ngược gói cũ (Q-2).
- **Thu hồi quyền cũ sau khi cấp:** Khi tác vụ cấp gói mới hoàn tất, hệ thống tự động đi theo chuỗi tiến (`liveSuccessorOf`) từ quyền nguồn để mở (hoặc gắn thêm nguồn `PLAN_SWITCH` vào) tác vụ thu hồi với hạn `grantedOn + 2 ngày làm việc` (Q-3, Q-8). Nếu Request đổi gói bị hủy/từ chối/rút/thất bại trước khi cấp xong, quyền cũ không bị động tới.
- **Đổi gói cùng thuê bao (Q-6):** Chưa hỗ trợ đổi tại chỗ trên cùng thuê bao; lệnh cấp trả `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION`.
- **Gói `K1` trả trước (Q-7):** Trả song song; hệ thống hiển thị `planSwitch.fromPaidThroughOn` cho người duyệt xem trước, không ghi bút toán hoàn tiền trong hệ thống.
- **Quyền theo vai (Q-9):** Quyền thuộc chuỗi không gắn Request mà người giữ hiện đang giữ vai Super Admin hoặc Người duyệt chi không tính vào GH-4 và không bị thu hồi tự động.
  - **Lưu ý hạn chế đã biết:** Kiểm tra quyền theo vai dựa trên vai hiện tại của người giữ tại thời điểm xét; nếu người giữ thôi vai (Super Admin / Người duyệt chi) sau đó thì quyền không-Request trước đây sẽ trở lại phạm vi GH-4 như quyền thường.
- **Người duyệt chi gửi Request (SPEC 2.2, Q-A1 = A):** Người duyệt chi bị chặn gửi mọi Request (`422 REQUEST_PARTY.INELIGIBLE`); chỉ nhân viên thường và trưởng phòng gửi được Request đổi gói.

## 2. Các tài liệu hiện hành cần cập nhật

- **`QĐ-115j`:** Bổ sung việc thu hồi quyền cũ khi đổi gói **do hệ thống mở tự động** sau khi cấp gói mới hoàn tất (hạn +2 ngày làm việc); nêu rõ đổi loại seat trên cùng thuê bao hiện chưa hỗ trợ.
- **`QĐ-116az`(1):** Cập nhật danh mục nguồn thu hồi có thêm `PLAN_SWITCH`.
- **`QĐ-103c`:** Bổ sung giới hạn GH-4 (một gói trả phí mỗi ứng dụng cho mỗi người).
- **`QĐ-90d`:** Cập nhật phần `F-16` đã hiện thực; giữ nguyên trạng thái `F-24`.
- **`QĐ-94c`(5):** Đổi *"quyền cũ đi tới ngày kết thúc"* thành *"hệ thống mở thu hồi quyền cũ trong 2 ngày làm việc sau khi cấp gói mới"*.
- **BRD:** Cập nhật `FR-3.2`, `FR-1.12`(12), dòng 216/223, mục (5) dòng 779, dòng 836 (`G5`).
- **User Stories:** Chuyển `US-05-16` từ `DEFERRED` sang `BASELINED`.
- **ERD & Glossary:** Thêm `access_requests.switch_from_assignment_id` và giá trị `PLAN_SWITCH` vào `REVOCATION_SOURCES`.
- Chạy `docs-sync-check` sau khi cập nhật bên repo Docs.
