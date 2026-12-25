# Bảng đổi API cho FE — Đợt 6

> **Bản nháp theo SPEC-D6 0.8. Chưa code.** Dành cho ba bạn FE, giao sau khi BE xong (`D24-48`), kèm `openapi.json` mới. Đường dẫn FE lấy từ bản `FE-web` `6de874db` (06/12/2026), có thể đã đổi.

Mobile: chỉ có client sinh sẵn, không màn nào gọi các route này.

| Màn FE                 | Tệp                                                                                                                         | Đang gọi                                                     | Đổi thành                                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhập hóa đơn           | `it-admin/purchases/hooks/use-invoice-entry.ts`                                                                             | `purchaseInvoicePreview`, `purchaseInvoiceSubmit` với `link` | Chọn 1 trong 4 cặp route theo thứ đang nhập (Request, thuê bao, lần mua thêm seat, lô khóa); đưa các ô của `link` ra ngoài thân                                                                                                              |
| Hoàn tất cấp           | `it-admin/provisioning/components/provisioning-action-dialog.tsx`                                                           | `provisioningTaskComplete`                                   | `kind = EXTEND` ⟹ `extension-completion`; còn lại theo `provisioningType`: `K1` `personal`, `K2` `seat`, `K4` `key`, `K5` `internal` + `-completion`                                         |
| Hoàn tất thu hồi       | cùng tệp                                                                                                                    | `provisioningTaskCompleteRevocation`                         | Theo `provisioningType` + `-revocation`. Bỏ ô `completion`; riêng `K2` gửi `outcome`                                                                                                         |
| Khai thuê bao          | `it-admin/dept-catalog/subscription-create.ts`, `components/catalog-purchase-form.tsx`, `workspace-subscription-create.tsx` | `planId` hoặc `lines`, có `kind`                             | Luôn gửi `lines` (một gói thì một dòng); bỏ `kind`, `purchasedQuantity`, `monthlyUnitPrice` ở ngoài. Form một gói để trống giá hoặc số ghế ⟹ **không gửi** ô đó trong dòng (vẫn ra bản nháp) |
| Sửa thuê bao           | `subscription-update.ts`                                                                                                    | `PATCH /subscriptions/{id}`                                  | Không đổi; màn này không gửi ô nào bị bỏ                                                                                                                                                     |
| Ghi gia hạn            | `it-admin/renewals/components/renewal-proposal-dialog.tsx`                                                                  | `subscriptionRenewalPropose` cho cả hủy                      | Chọn _Hủy_ ⟹ `subscriptionRenewalCancel`; bỏ `choice`; **không** gửi danh sách dòng, kể cả thuê bao nhiều gói. Lựa chọn khác giữ route cũ, bỏ `closure`                                                                                              |
| Ghi kết quả (hồ sơ cũ) | `it-admin/renewals/components/renewal-outcome-dialog.tsx`                                                                   | `subscriptionRenewalRecordOutcome`                           | Bỏ màn này                                                                                                                                                                                   |

Lỗi mới cần hiện: `PROVISIONING.COMPLETION_ROUTE_MISMATCH` (422) — tải lại tác vụ rồi mở đúng hộp thoại.

**Màn nên ẩn khỏi menu chính** (API vẫn chạy): hồ sơ mua ngoài quy trình, đối chiếu thành viên workspace, hóa đơn lệch. **Vẫn bố trí để demo:** đề xuất phần mềm (chỉ Trưởng phòng gửi), yêu cầu dừng thu thập, phiếu báo lỗi.

## Lát F–K: việc FE cần làm thêm

> Bản nháp, chưa code. Mỗi lát xong điều phối báo lại, kèm `openapi.json` của lát đó.

| Màn | Đổi ở BE | FE làm | Lát |
| --- | --- | --- | --- |
| Dời ngày làm việc cuối (Super Admin) | 409 `OFFBOARDING_CASE.REVOCATION_STARTED` | Hiện: đã bắt đầu thu hồi, muốn dời thì hủy hồ sơ rồi lập lại | G |
| Hộp thông báo của IT | Mã mới `DEPARTURE_CANCELLED_REOPEN_ACCOUNT` (hủy nghỉ việc khi đã khóa tài khoản công ty); `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT` có thêm `leftRevokingCount` | Hiện chữ của BE; bấm vào mở hồ sơ nghỉ việc | G |
| Ghi gia hạn | 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED`, kèm `planId`, `subscriptionId` đang phục vụ | Hiện: gói này đã có thuê bao khác phục vụ trong cùng workspace, kèm liên kết | G |
| Cam kết chưa mua xong (Finance) | `GET /budget-commitments` nhận `releasable=true` | Lọc sẵn các khoản trả lại được | F |
| Thiếu hóa đơn (IT, Finance) | `link.kind` thêm `LICENSE_LOT` với `licenseLotId` | Hiện dòng của lô khóa, bấm vào mở màn nộp hóa đơn của lô | H |
| Xem trước, ký hóa đơn | Cờ mới `SELLER_NAME_DIFFERS`; tối đa 4 cờ | Hiện cảnh báo kèm tên hãng đọc được. Cờ lạ thì hiện chữ của BE | H |
| Xin phần mềm | 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED` | Hiện câu lỗi; danh mục đã tự ẩn gói này | H |
| Đóng hóa đơn lệch (đang ẩn) | Nhận `evidenceDocumentIds`, tối đa 3 tệp, tùy chọn | Thêm ô tải tệp khi mở lại màn | H |
| Nhận việc cấp seat (IT) | 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, kèm danh sách workspace | Cho IT chọn workspace rồi gửi lại với `subscriptionId` | I |
| Kết quả cấp seat | Cảnh báo `SAME_PLAN_OTHER_WORKSPACE` | Hiện cảnh báo, không chặn | I |
| Nhập tệp thành viên | Ô `workspaceId`; 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`, `WORKSPACE_MISMATCH` | Thêm ô chọn workspace khi phần mềm có từ hai workspace | I |
| Tổng quan Super Admin | KPI-1 kèm tử và mẫu; có thể trống | Thêm một ô số; trống thì hiện _chưa có dữ liệu_ | I |
| Hồ sơ của tôi | `GET /me/personal-data` trả tệp JSON | Thêm nút _Tải dữ liệu của tôi_ | J |
| Tổng quan Người duyệt chi | `GET /dashboards/spending-approver` | Màn tổng quan mới | J |
| Ngân sách phòng (Trưởng phòng) | `GET /budgets/mine/years` trả các năm có kỳ hoặc có ngân sách của phòng | Đổi ô nhập năm thành danh sách chọn; danh sách rỗng thì ghi _chưa có kỳ ngân sách nào_ | J |
