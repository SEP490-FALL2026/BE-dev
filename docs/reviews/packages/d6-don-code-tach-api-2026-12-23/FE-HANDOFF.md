# Bảng đổi API cho FE — Đợt 6

> **Bản nháp theo SPEC-D6 0.12. Chưa code.** Dành cho ba bạn FE, giao sau khi BE xong (`D24-48`), kèm `openapi.json` mới. Đường dẫn FE lấy từ bản `FE-web` `6de874db` (06/12/2026), có thể đã đổi.

Mobile: chỉ có client sinh sẵn, không màn nào gọi các route này.

| Màn FE                 | Tệp                                                                                                                         | Đang gọi                                                     | Đổi thành                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhập hóa đơn           | `it-admin/purchases/hooks/use-invoice-entry.ts`                                                                             | `purchaseInvoicePreview`, `purchaseInvoiceSubmit` với `link` | Chọn 1 trong 4 cặp route theo thứ đang nhập (Request, thuê bao, lần mua thêm seat, lô khóa); bỏ object `link`, đặt các ô đó **thẳng trong thân**. Nộp lại (`resubmission`) không đổi                                                                                                                                                                     |
| Hoàn tất cấp           | `it-admin/provisioning/components/provisioning-action-dialog.tsx`                                                           | `provisioningTaskComplete`                                   | `kind = EXTEND` ⟹ `extension-completion`; còn lại theo `provisioningType`: `K1` `personal`, `K2` `seat`, `K4` `key`, `K5` `internal` + `-completion`                                                                                                                                                                                                     |
| Hoàn tất thu hồi       | cùng tệp                                                                                                                    | `provisioningTaskCompleteRevocation`                         | Theo `provisioningType` + `-revocation`. Bỏ ô `completion`; riêng `K2` gửi `outcome`; `K1` thiếu `paidThroughOn`, `accessState`, `k1Checklist` nay là `VALIDATION_ERROR`                                                                                                                                                                                 |
| Khai thuê bao          | `it-admin/dept-catalog/subscription-create.ts`, `components/catalog-purchase-form.tsx`, `workspace-subscription-create.tsx` | `planId` hoặc `lines`, có `kind`                             | Luôn gửi `lines` (một gói thì một dòng); bỏ `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở ngoài; tối thiểu của hãng gửi ở `lines[].minimumSeats`. **Bắt buộc nhập số ghế**; để trống giá khi khai một gói ⟹ **không gửi** ô đó (ra bản nháp)                                                            |
| Sửa thuê bao           | `subscription-update.ts`                                                                                                    | `PATCH /subscriptions/{id}`                                  | Không đổi; màn này không gửi ô nào bị bỏ. Muốn chuyển workspace: `subscriptionWorkspaceChange`, `workspaceId` và `expectedUpdatedAt`; hôm nay chưa màn nào có                                                                                                                                                                                            |
| Ghi gia hạn            | `it-admin/renewals/components/renewal-proposal-dialog.tsx`                                                                  | `subscriptionRenewalPropose` cho cả hủy                      | Chọn _Hủy_ ⟹ `subscriptionRenewalCancel`; bỏ `choice`; **không** gửi danh sách dòng, kể cả thuê bao nhiều gói. Đường dẫn `POST /subscription-renewals/cancellations`; hai ô xác nhận `closure` chỉ bắt buộc khi hãng làm đúng ý mình; hãng từ chối thì gửi thêm `nextPeriod`. Lựa chọn khác giữ route cũ, bỏ `closure`; mọi dòng bằng 0 ở route cũ ⟹ 422 |
| Ghi kết quả (hồ sơ cũ) | `it-admin/renewals/components/renewal-outcome-dialog.tsx`                                                                   | `subscriptionRenewalRecordOutcome`                           | Bỏ màn này                                                                                                                                                                                                                                                                                                                                               |

**Lỗi mới hoặc đổi:**

| Mã                                                                                                 | Khi nào                                                                                                  | FE làm                                                                         |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 422 `PROVISIONING.COMPLETION_ROUTE_MISMATCH`, có `details.expected`                                | Gọi sai route hoàn tất                                                                                   | Tải lại tác vụ rồi mở đúng hộp thoại                                           |
| 409 `SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED`, thêm `details.lines` (`subscriptionLineId`, `need`) | Hủy thuê bao nhiều gói mà gói nào đó còn người cần                                                       | Hiện tên gói còn người cần                                                     |
| 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing`                                                  | Thiếu số ghế (`QUANTITY`), dù một hay nhiều gói; hoặc khai từ hai gói mà có gói thiếu giá (`UNIT_PRICE`) | Báo ở ô tương ứng. Một gói thiếu giá thì vẫn nhận, ra bản nháp                 |
| 422 `SUBSCRIPTION_LINE.PLAN_NOT_K2`                                                                | Khai thuê bao cho gói không phải gói dùng chung                                                          | Thay `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` |

Không còn trả: `SUBSCRIPTION.LINES_XOR_PLAN`, `PERPETUAL_IS_LICENSE_LOT`, `SEAT_COUNT_VIA_LEDGER` (của `PATCH`), `PRIMARY_RETIRED`.

**Màn nên ẩn khỏi menu chính** (API vẫn chạy): hồ sơ mua ngoài quy trình, đối chiếu thành viên workspace, hóa đơn lệch. **Vẫn bố trí để demo:** đề xuất phần mềm (chỉ Trưởng phòng gửi), yêu cầu dừng thu thập, phiếu báo lỗi.

## Lát F–K: việc FE cần làm thêm

> Bản nháp, chưa code. Mỗi lát xong điều phối báo lại, kèm `openapi.json` của lát đó.

| G3/G4 tiết kiệm (`#25`)                     | `potentialSaving.realisableAt` (`NEXT_BILLING`), `realisableOn`                                                                                             | Hiển thị ngày giảm tiếp theo với gói `K2` cam kết 1 tháng (`NEXT_BILLING` thay cho `UNKNOWN`)                                           | I2  |
| Collector: xóa số liệu (`I4`)               | `POST /devices/{id}/usage-corrections`, `COLLECTOR_DATA_CORRECTED`, `VALUE_OUT_OF_RANGE`                                                                    | Thêm nút xóa theo công cụ và khoảng ngày trên máy trong phạm vi phụ trách (`SELF_CHANGE_FORBIDDEN` 403 nếu máy từng qua tay mình)       | I2  |
| Tổng quan Super Admin (`I6`)                | `GET /dashboards/super-admin` thêm `kpi1` (`year`, `ratioBp`, `departmentMinor`, `withoutCostCenterMinor`, `poolMinor`)                                     | Hiện KPI-1 (`ratioBp / 100` %), hoặc gạch ngang khi `ratioBp = null`                                                                    | I2  |
| Định danh usage (`I7`)                      | `403 USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN` trên `resolve` và `end`                                                                                          | Hiện thông báo cấm IT Admin tự gán hoặc tự kết thúc ánh xạ của chính mình                                                               | I2  |

## Operation ID của các route hoàn tất

| Đoạn cuối route | Operation ID |
| --- | --- |
| `personal-completion` | `provisioningTaskCompletePersonal` |
| `seat-completion` | `provisioningTaskCompleteSeat` |
| `key-completion` | `provisioningTaskCompleteKey` |
| `internal-completion` | `provisioningTaskCompleteInternal` |
| `extension-completion` | `provisioningTaskCompleteExtension` |
| `personal-revocation` | `provisioningTaskRevokePersonal` |
| `seat-revocation` | `provisioningTaskRevokeSeat` |
| `key-revocation` | `provisioningTaskRevokeKey` |
| `internal-revocation` | `provisioningTaskRevokeInternal` |

Khi nhận `PROVISIONING.COMPLETION_ROUTE_MISMATCH`, đọc `details.expected` để tìm route tương ứng. Giá trị `null` báo kiểu cấp quyền hiện tại chưa có route hoàn tất.
