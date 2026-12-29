# Bảng đổi API cho FE — Đợt 6

> **Bản nháp theo SPEC-D6 0.12. Chưa code.** Dành cho ba bạn FE, giao sau khi BE xong (`D24-48`), kèm `openapi.json` mới. Đường dẫn FE lấy từ bản `FE-web` `6de874db` (06/12/2026), có thể đã đổi.

Mobile: chỉ có client sinh sẵn, không màn nào gọi các route này.

| Màn FE                 | Tệp                                                                                                                         | Đang gọi                                                     | Đổi thành                                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhập hóa đơn           | `it-admin/purchases/hooks/use-invoice-entry.ts`                                                                             | `purchaseInvoicePreview`, `purchaseInvoiceSubmit` với `link` | Chọn 1 trong 4 cặp route theo thứ đang nhập (Request, thuê bao, lần mua thêm seat, lô khóa); bỏ object `link`, đặt các ô đó **thẳng trong thân**. Nộp lại (`resubmission`) không đổi                                                                                                              |
| Hoàn tất cấp           | `it-admin/provisioning/components/provisioning-action-dialog.tsx`                                                           | `provisioningTaskComplete`                                   | `kind = EXTEND` ⟹ `extension-completion`; còn lại theo `provisioningType`: `K1` `personal`, `K2` `seat`, `K4` `key`, `K5` `internal` + `-completion`                                         |
| Hoàn tất thu hồi       | cùng tệp                                                                                                                    | `provisioningTaskCompleteRevocation`                         | Theo `provisioningType` + `-revocation`. Bỏ ô `completion`; riêng `K2` gửi `outcome`; `K1` thiếu `paidThroughOn`, `accessState`, `k1Checklist` nay là `VALIDATION_ERROR`                                                                                                         |
| Khai thuê bao          | `it-admin/dept-catalog/subscription-create.ts`, `components/catalog-purchase-form.tsx`, `workspace-subscription-create.tsx` | `planId` hoặc `lines`, có `kind`                             | Luôn gửi `lines` (một gói thì một dòng); bỏ `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở ngoài; tối thiểu của hãng gửi ở `lines[].minimumSeats`. **Bắt buộc nhập số ghế**; để trống giá khi khai một gói ⟹ **không gửi** ô đó (ra bản nháp) |
| Sửa thuê bao           | `subscription-update.ts`                                                                                                    | `PATCH /subscriptions/{id}`                                  | Không đổi; màn này không gửi ô nào bị bỏ. Muốn chuyển workspace: `subscriptionWorkspaceChange`, `workspaceId` và `expectedUpdatedAt`; hôm nay chưa màn nào có                                                                                                                                                     |
| Ghi gia hạn            | `it-admin/renewals/components/renewal-proposal-dialog.tsx`                                                                  | `subscriptionRenewalPropose` cho cả hủy                      | Chọn _Hủy_ ⟹ `subscriptionRenewalCancel`; bỏ `choice`; **không** gửi danh sách dòng, kể cả thuê bao nhiều gói. Đường dẫn `POST /subscription-renewals/cancellations`; hai ô xác nhận `closure` chỉ bắt buộc khi hãng làm đúng ý mình; hãng từ chối thì gửi thêm `nextPeriod`. Lựa chọn khác giữ route cũ, bỏ `closure`; mọi dòng bằng 0 ở route cũ ⟹ 422                                                                                              |
| Ghi kết quả (hồ sơ cũ) | `it-admin/renewals/components/renewal-outcome-dialog.tsx`                                                                   | `subscriptionRenewalRecordOutcome`                           | Bỏ màn này                                                                                                                                                                                   |

**Lỗi mới hoặc đổi:**

| Mã | Khi nào | FE làm |
| --- | --- | --- |
| 422 `PROVISIONING.COMPLETION_ROUTE_MISMATCH`, có `details.expected` | Gọi sai route hoàn tất | Tải lại tác vụ rồi mở đúng hộp thoại |
| 409 `SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED`, thêm `details.lines` (`subscriptionLineId`, `need`) | Hủy thuê bao nhiều gói mà gói nào đó còn người cần | Hiện tên gói còn người cần |
| 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing` | Thiếu số ghế (`QUANTITY`), dù một hay nhiều gói; hoặc khai từ hai gói mà có gói thiếu giá (`UNIT_PRICE`) | Báo ở ô tương ứng. Một gói thiếu giá thì vẫn nhận, ra bản nháp |
| 422 `SUBSCRIPTION_LINE.PLAN_NOT_K2` | Khai thuê bao cho gói không phải gói dùng chung | Thay `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` |

Không còn trả: `SUBSCRIPTION.LINES_XOR_PLAN`, `PERPETUAL_IS_LICENSE_LOT`, `SEAT_COUNT_VIA_LEDGER` (của `PATCH`), `PRIMARY_RETIRED`.

**Màn nên ẩn khỏi menu chính** (API vẫn chạy): hồ sơ mua ngoài quy trình, đối chiếu thành viên workspace, hóa đơn lệch. **Vẫn bố trí để demo:** đề xuất phần mềm (chỉ Trưởng phòng gửi), yêu cầu dừng thu thập, phiếu báo lỗi.

## Lát F–K: việc FE cần làm thêm

> Bản nháp, chưa code. Mỗi lát xong điều phối báo lại, kèm `openapi.json` của lát đó.

| Màn | Đổi ở BE | FE làm | Lát |
| --- | --- | --- | --- |
| Dời ngày làm việc cuối (Super Admin) | 409 `OFFBOARDING_CASE.REVOCATION_STARTED` | Hiện: đã bắt đầu thu hồi, muốn dời thì hủy hồ sơ rồi lập lại | G |
| Hộp thông báo của IT | Mã mới `DEPARTURE_CANCELLED_REOPEN_ACCOUNT` (hủy nghỉ việc khi đã khóa tài khoản công ty); `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT` có thêm `leftRevokingCount` | Hiện chữ của BE; bấm vào mở hồ sơ nghỉ việc | G |
| Ghi gia hạn | 409 `SUBSCRIPTION_RENEWAL.PLAN_ALREADY_SERVED`, kèm `planId`, `subscriptionId` đang phục vụ | Hiện: gói này đã có thuê bao khác phục vụ trong cùng workspace, kèm liên kết | G |
| Cam kết chưa mua xong (Finance) | `GET /budget-commitments` nhận `releasable=true` | Lọc sẵn các khoản trả lại được | F |
| Tổng quan ngân sách năm; seat-tháng | `sharedPoolLines` thêm `unplaced`, `roleRightForecast`; `GET /seat-month-charges` thêm `roleRight`, `emergencySeat`, `unplaced` | Hiện dòng _Chưa phân bổ_; dự báo quyền theo vai để riêng, không cộng vào tổng | F |
| Số cơ sở năm sau (Finance) | `seatsRoleRight`, `roleRightAnnualCost` ở dòng kho | Hiện cạnh mục khẩn cấp | F |
| Rà soát quý (Finance) | Ba khoản riêng: theo vai, chưa phân bổ, khẩn cấp; có thể `null` | `null` thì hiện _không có số liệu_ | F |
| Chuyển ngân sách từ kho (Finance) | 422 `OVER_POOL_REMAINING` thêm `runningMonthEstimate` | Nêu phần tháng này đã trừ | F |
| Danh sách chuyển năm (Finance) | Mảng `lateGrantCarries` | Hiện mục _cấp trễ dồn sang năm sau_; không cộng vào tổng | F |
| Thiếu hóa đơn (IT, Finance) | `linkKind` thêm `LICENSE_LOT`; trường mới `licenseLotId` (`null` ở dòng khác) | Hiện dòng của lô khóa, bấm vào mở màn nộp hóa đơn của lô | H |
| Xem trước, ký hóa đơn | Cờ mới `SELLER_NAME_DIFFERS`, trường `sellerName`; tối đa 4 cờ. Xem trước nhận `documentIds` | Gửi mã tệp khi xem trước để có cảnh báo; hiện cảnh báo kèm tên hãng đọc được. Cờ lạ thì hiện chính mã | H |
| Xin phần mềm, phiếu nhiều gói, Request nhóm | 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`; ở phiếu là lý do `PLAN_NOT_OFFERED` của từng dòng | Hiện câu lỗi; danh mục đã tự ẩn gói này | H |
| Đóng hóa đơn lệch (đang ẩn) | Nhận `evidenceDocumentIds`, tối đa 3 tệp, tùy chọn | Thêm ô tải tệp khi mở lại màn | H |
| Nhận việc cấp seat (IT) | 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, kèm danh sách workspace | Cho IT chọn workspace rồi gửi lại với `subscriptionId` | I |
| Kết quả cấp seat | Cảnh báo `SAME_PLAN_OTHER_WORKSPACE`, kèm `otherWorkspaces: [{ id, name }]` | Hiện cảnh báo kèm tên workspace, không chặn | I |
| Mua thêm seat | Còn chỗ ở workspace **khác** không còn chặn mua; `freeSeats` của 409 `PURCHASE_NOT_ALLOWED` là số của workspace | Bỏ câu _gói còn chỗ_, đổi thành _workspace này còn chỗ_ | I |
| Số liệu máy (IT) | `POST /devices/{id}/usage-corrections`: `from`, `to`, `tool`, `reason` | Thêm nút xóa số liệu sai, bắt buộc lý do | I |
| Nhập tệp thành viên | Ô `workspaceId`; 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`, `WORKSPACE_MISMATCH` | Thêm ô chọn workspace khi phần mềm có từ hai workspace | I |
| Tổng quan Super Admin | KPI-1 (_Tỷ lệ chi phí phần mềm đã tính cho phòng_) kèm ba số: phòng, phòng chưa có Cost Center, kho; có thể trống | Thêm một ô số; trống thì hiện _chưa có dữ liệu_ | I |
| Hồ sơ của tôi | `GET /me/personal-data` trả tệp JSON; 429 `PERSONAL_DATA.RATE_LIMITED` từ lần thứ sáu trong 24 giờ | Thêm nút _Tải dữ liệu của tôi_ | J |
| Tổng quan Người duyệt chi | `GET /dashboards/spending-approver`: số đang chờ, quá hạn, tổng tiền, phiên bản ngân sách chờ duyệt, ba mục dẫn | Màn tổng quan mới | J |
| Ngân sách phòng (Trưởng phòng) | **Đã có sẵn:** `GET /departments/{id}/budget-cycles`, `id` lấy ở `managerScope.departmentId` của `/me` | Đổi ô nhập năm thành danh sách chọn; danh sách rỗng thì ghi _chưa có kỳ ngân sách nào_; người sắp làm trưởng lấy năm từ `upcomingUnits` | J |
| Phiếu báo lỗi, màn nhân viên | **Đã có sẵn:** `GET /saas-issues/{id}/entries`, `POST /saas-issues/{id}/messages`, `POST /saas-issues/{id}/reopening` | Thêm phần trao đổi, ô trả lời, nút _Mở lại_ khi phiếu _Đã giải quyết_ và còn hạn. Bỏ câu _trao đổi ngoài ứng dụng_. Không cần realtime: đọc lại phiếu khi mở và sau khi gửi (`D29-19`) | — |
| Phiếu báo lỗi, màn IT | **Đã có sẵn:** `entries` và `messages` như trên. Lát M: nhắn khi không phụ trách phòng ⟹ 403 `SAAS_ISSUE.NOT_IN_CHARGE` | Thêm phần trao đổi và ô trả lời; gặp 403 `NOT_IN_CHARGE` thì ẩn ô trả lời và hiện câu của BE | M |
| Hộp thông báo | Mã mới `SAAS_ISSUE_MESSAGE_ADDED` (`issueId`, `issueCode`, `authorRole`) | Hiện chữ của BE; bấm vào mở phiếu | M |
