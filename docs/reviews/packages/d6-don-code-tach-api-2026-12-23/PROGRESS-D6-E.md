# Tiến độ Đợt 6 · Lát E

## E1-1

Đã chuẩn bị cổng kiểm tra trên ứng viên D `9aae11db3`. Cổng đọc mã sản phẩm một lượt, dùng AST TypeScript để tìm khai báo và bảng đếm từ để đối chiếu nơi dùng. Trước khi ghi danh sách miễn trừ, cổng báo 117 khai báo. Sau khi ghi lý do cho từng mục, 3/3 ca địa phương xanh, gồm VD-E1 và VD-E1b.

Commit cổng `31a00f883` giữ nguyên mã chạy của sản phẩm. Đã khởi chạy [CI 52409771628](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52409771628). Đã đối chiếu 105 tên trong hai nhóm kiểm kê với `origin/dev` tại `9099d7e37` và ứng viên E1.

Nhóm 1 có 47 khai báo đã xác định đúng tệp và vị trí. Hai tham chiếu cùng tên `ofRequests` ở lớp truy vấn thời hạn quyền và facade seat-tháng thuộc luồng licensing. Cần giữ chúng khi xử lý phương thức cùng tên của `SeatLedgerRepo`.

GAP-E1-1 · [CI 52410797508](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52410797508) qua cổng E1. Kiểm tra tìm tệp test từ chối helper `dead-code.exemptions.ts` trong `test/gates/`. Đã chuyển helper sang `test/support/`, chỗ dành cho tệp hỗ trợ theo quy tắc hiện hành của repo.

## E1-2

- `budgets`: đối chiếu nơi gọi trên nền tích hợp `8d30091c`, bỏ chín khai báo thuộc nhóm 1 và chín dòng miễn trừ tương ứng. Gate xanh 3/3, bộ unit ngân sách xanh 983/983. Lượt TypeScript bật thêm `noUnusedLocals` chỉ báo các khai báo đã có ở những tệp ngoài thay đổi này.
- `catalog`: bỏ năm khai báo nhóm 1, cập nhật tài liệu facade và bỏ bốn dòng miễn trừ. Luồng tính tiền ghế vẫn dùng `AssignmentRequestTermRepo.ofRequests`. Gate xanh 3/3, bộ unit catalog xanh 1.136/1.136.
- `licensing`: bỏ chín khai báo nhóm 1 và chín dòng miễn trừ. Gate xanh 3/3, bộ unit licensing xanh 1.236/1.236.
- `requests`: bỏ 11 khai báo nhóm 1, cùng schema và bảng mã riêng của ca chỉ kiểm danh sách đã nghỉ theo PLAN E1-2. Các enum kết quả đang dùng vẫn được kiểm. Gate xanh 3/3, bộ unit requests xanh 2.335/2.335 và lượt tập trung DTO xanh 9/9.
- Các module còn lại: đã dọn hết danh sách nhóm 1 trên worktree. Cổng kiểm mã thừa và cấu trúc tệp test xanh 23/23. Số dòng miễn trừ đã xuống dưới giới hạn 400 dòng của tệp hỗ trợ.

## Kiểm thử cần giữ khi chuyển các điểm gọi

| Tên | Luật đang kiểm | Luồng sẽ kiểm |
| --- | --- | --- |
| `verifyConfirmationCode` | Mã sai, hết hạn và giới hạn số lần thử | Bộ kiểm hợp đồng kho mã xác nhận |
| `announceDueChanges` | Công việc thông báo điều chuyển đến hạn | `OrganizationChangeService.announceDue`, cũng là điểm gọi của job |
| `closeStale` | Đánh dấu bản ghi cũ thành `STALE` | Bỏ ca riêng của thao tác đã nghỉ theo PLAN E1-3 |
| `emitChange` | Phát thông báo thay đổi tổ chức | `OrganizationChangeService.emit` |
| `createUnitCostCenter` | Fixture cần Cost Center loại `UNIT` hợp lệ | Tạo fixture với đủ cột như repo hiện hành |
| `getDepartmentUse`, `getCostCenterUse` | Số liệu sử dụng phòng và Cost Center | `DepartmentUseService.readDepartment` và `readCostCenter` |
| `lockDepartmentForEntry` | Khóa bản ghi phòng trong lúc thao tác | `DepartmentRecordService.lockForEntry` |
| `recordProvisioningFailure` | Ghi kết quả cấp lỗi | `ProvisioningFailureService.recordFailure`, điểm vào hàng đợi |
| `renewalEndOf` | Mốc kết thúc quyền được gia hạn | `termEndOf` trên ngày bắt đầu gia hạn, giữ các ngày kỳ vọng |
| `getCostCentersByCodes` | Tra cứu Cost Center theo lô mã | Bỏ ca của facade chỉ còn test gọi theo PLAN E1-3 |

Các điểm gọi `announceDueChanges`, `recordProvisioningFailure` và `lockDepartmentForEntry` đã được chuyển sang service trong bảng. Ca SQL gia hạn vẫn kiểm mỗi kỳ chỉ có một hồ sơ đang mở sau khi bỏ thao tác `closeStale`. Ca PostgreSQL về hợp đồng baseline xanh 9/9 sau khi bỏ facade `getCostCentersByCodes`. `getOrganizationShared` đang được `FinanceApi` sử dụng trên nền hiện tại và được giữ lại.

Các ca tích hợp đọc việc mở, phát sự kiện tổ chức và dựng Cost Center loại UNIT đã chuyển sang các điểm gọi trong bảng. Ca trưởng phòng đã xanh 32/32 khi chạy lại riêng, sau khi lượt chạy đồng thời vượt giới hạn thời gian dựng app. Bảy bộ kiểm tích hợp còn lại trong lượt đó xanh 72/72. Hai wrapper `WorkspaceApi.adminsOf` và `defaultWorkspaceOfVendor` đã bỏ sau khi kiểm tra điểm gọi. Luồng workspace hiện hành vẫn có ca kiểm danh sách quản trị và ba lựa chọn khi có 0, 1 hoặc nhiều workspace.

## E1-4

Đã bỏ `REQUEST_TERM_MONTHS_CLEARED`, `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM` khỏi danh mục thông báo, danh sách tham số và bản dịch. Ca kiểm chính sách dùng `WORKSPACE_ADMIN_NOT_WORKING`. Ba bộ unit chính sách thông báo và ánh xạ lỗi ngân sách xanh 102/102.

Đã bỏ ba lớp lỗi `BudgetReasonRequiredError`, `LicenseLotKeysExceedLicensesError`, `ProvisioningAnotherItAdminNeededError` cùng ánh xạ HTTP thừa. Đã chạy lại trình sinh OpenAPI, sơ đồ module và danh sách route. `git diff --stat -- openapi.json` rỗng, nên không có mã lỗi mất khỏi OpenAPI. Route nhập khóa vẫn trả `LICENSE_LOT.KEYS_EXCEED_LICENSES` bằng lớp lỗi dành cho khóa.
