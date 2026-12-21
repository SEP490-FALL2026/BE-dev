# Thiết kế 0.1 — Tài khoản quản trị khẩn cấp "chiếm seat" trừ sức chứa (backlog 131) — 21/12/2026

Owner chọn phương án **A** (`D21-10`). Bản thiết kế để Owner duyệt hướng trước khi viết SPEC đầy đủ (VD/MUT) và chạy EGM. Nền code `origin/dev` `8e28d5dc8`.

## 1. Vấn đề

- `QĐ-77d`: tài khoản quản trị khẩn cấp của workspace (credential ngoài hệ thống, mỗi lần dùng được ghi và rà soát) **chiếm seat thì trừ sức chứa**.
- Code: workspace có `emergency_identity`, `emergency_occupies_seat`, `emergency_holder_employee_id` (`prisma/models/catalog.prisma` `Workspace`), nhưng **không** nơi nào trừ seat. Số seat _Trống_ được tính ở nhiều chỗ từ quyền (`license_assignments`): `subscription-line.mapper.ts` / `subscription-view.service.ts` (`freeToday`), `shared-pool.service.ts` (cấp từ kho trước khi mua), `LicensingApi.freeSeatsOfPlans`, kiểm sức chứa khi cấp (`AssignmentRepo` đếm `countOccupying`/`countHolding`), chi phí seat _Trống_ của kho (`shared-pool-line`), nhãn _Giảm được_, bảng ghost seat. Hệ quả: hệ thống tưởng còn 1 seat trống ⟹ có thể cấp seat đó cho người khác (vượt số mua ở hãng) và gợi ý giảm sai.

## 2. Hướng chọn (A): ghi seat khẩn cấp thành **một quyền** trên dòng IT chọn

Không tạo bộ đếm riêng (phải sửa mọi chỗ đọc seat). Ghi **một bản ghi `license_assignments`** cho tài khoản khẩn cấp; mọi chỗ đếm seat tự trừ đúng.

| Điểm             | Thiết kế                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Khi nào ghi      | IT Admin khai/sửa tài khoản khẩn cấp của workspace với _chiếm seat_ = có ⟹ **bắt buộc chọn một dòng thuê bao `K2` đang phục vụ** của workspace đó; hệ thống ghi 1 quyền trên dòng đó (trong cùng giao dịch, theo thứ tự khóa hiện hành: kỳ/dòng ⟹ quyền). Dòng hết seat _Trống_ ⟹ từ chối, IT mua thêm seat trước (luồng hiện có)                                                                                                     |
| Nội dung quyền   | `kind = PERSONAL`, người giữ = `emergency_holder_employee_id` (IT Admin chịu trách nhiệm), `account_identifier` = `emergency_identity`, cờ **tài khoản máy** bật (`is_machine_account`, ghi chú "Tài khoản quản trị khẩn cấp") ⟹ MF-5 ghost seat tự bỏ qua (`escalation.policy.ts` `MACHINE_ACCOUNT`), cờ mới **`emergency_account = true`**, nguồn mới `AssignmentSource.EMERGENCY_ACCOUNT` (không Request, không cam kết ngân sách) |
| Tiền             | Không tính seat-tháng cho phòng nào (lọc như quyền theo vai ở `seat-month-seat-facts.service.ts`); vào **_Chưa phân bổ — kho_** thành dòng con mới `emergencySeat` (cùng cách tính `roleRight`: seat-ngày × giá tháng / số ngày)                                                                                                                                                                                                      |
| Khi nào kết thúc | IT đổi _chiếm seat_ = không, đổi dòng, xóa tài khoản khẩn cấp, hoặc dòng/thuê bao đóng ⟹ quyền kết thúc ngay (không qua tác vụ thu hồi vì không có người thật dùng seat); đổi dòng = kết thúc quyền cũ + ghi quyền mới                                                                                                                                                                                                                |
| Gia hạn kỳ       | Mang sang kỳ mới như quyền thường (`RENEWAL_CARRY`), giữ cờ                                                                                                                                                                                                                                                                                                                                                                           |
| Loại trừ         | Không vào GH-1/GH-4 của người giữ; không tính "quyền của tôi" ở My Software; không vào hồ sơ `NO_ASSIGNMENT` (đã loại theo `emergency_identity`); không chặn đóng hồ sơ nghỉ việc của người giữ (`QĐ-110j`) — người giữ nghỉ ⟹ cảnh báo như danh sách admin hiện hành                                                                                                                                                                 |
| Migration        | Cột `license_assignments.emergency_account boolean NOT NULL DEFAULT false`; giá trị enum `EMERGENCY_ACCOUNT`; guard bất biến/CHECK chép bản M2 mới nhất, chỉ thêm cột mới; cột `workspaces.emergency_subscription_line_id uuid NULL` (FK `subscription_lines`, `RESTRICT`) + CHECK `emergency_occupies_seat = true` ⟺ có dòng; recovery preflight đăng ký dạng dữ liệu mới                                                            |
| API              | Body khai/sửa workspace thêm `emergencyAccount.subscriptionLineId` (bắt buộc khi `occupiesSeat = true`); lỗi mới khi dòng không thuộc workspace / không phục vụ / hết seat; OpenAPI sinh lại                                                                                                                                                                                                                                          |

## 3. Kèm theo (seat admin §4.3, `D21-11`)

Seed `shared-demo-v5`: trưởng phòng IT (vai `MANAGER`), chuyển ca không-trưởng-phòng R07–R09/R53 sang phòng không trưởng khác, 2 Request admin đã cấp; thêm 1 workspace có tài khoản khẩn cấp _chiếm seat_ trên một dòng để demo (seat _Trống_ giảm 1, dòng con `emergencySeat` có tiền).

## 4. Câu hỏi còn mở cho Owner

1. Đổi dòng / tắt _chiếm seat_: kết thúc quyền **ngay** (đề xuất) hay mở tác vụ thu hồi cho IT làm ngoài hãng?
2. Tài khoản khẩn cấp trên **lô `K4`** (khóa theo máy): ngoài phạm vi (đề xuất — `QĐ-77d` nói workspace `K2`).
