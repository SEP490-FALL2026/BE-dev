# SPEC 0.1 — Seat của admin workspace — 21/12/2026 (NHÁP, chưa giao code)

Căn cứ: Owner 21/12/2026 chọn hướng A1 (thêm ô xác nhận ở workspace, admin gửi Request, phòng IT chịu chi phí) và yêu cầu soi kỹ lại. Nền code: BE `origin/dev` `4fc6f0cdc`. Chờ Owner chốt D-1, D-2 ở §6.

## 1. Vấn đề

Mua 5 seat, hãng tính 1 seat cho admin. Chưa có quyền ghi cho admin thì hệ thống hiểu còn 5 seat _Trống_, hãng chỉ còn 4; tiền seat đó nằm ở kho dùng chung.

## 2. Luật

1. **Làm admin không phải là quyền dùng phần mềm.** Admin là người có tên trong danh sách admin của workspace. Không tự tạo Assignment.
2. **Ô "Hãng tính seat cho admin"** ở workspace, ba giá trị: _Có_, _Không_, _Chưa khai_ (mặc định, kể cả workspace đang có).
3. **Có:** mỗi admin cần một quyền ở workspace đó, xin bằng Request như mọi nhân viên (`QĐ-103b`). Chi phí về phòng của admin, theo seat-tháng như mọi seat `K2`. Không có luật tiền mới.
4. Admin đang làm việc mà chưa có quyền ở workspace _Có_ và workspace có thuê bao `K2` đang chạy ⟹ cờ ở workspace và ở dòng của admin. Cờ chỉ cảnh báo, không chặn cấp, không trừ số seat _Trống_ (D-1).
5. **Kiểm thành viên workspace (`SBF-08`), hồ sơ "là thành viên, không có quyền":** không mở cho người là admin đang làm việc khi mọi workspace của ứng dụng mà họ làm admin đều khai _Không_. _Có_ hoặc _Chưa khai_ ⟹ mở như hiện nay.
6. Hồ sơ "có hoạt động mà không có quyền" giữ nguyên: admin dùng phần mềm mà không có quyền thì vẫn mở.
7. Quyền theo vai chỉ dành cho Người duyệt chi (`QĐ-146a`). Bỏ phần seat admin ở `QĐ-121b`.

## 3. Vì sao không tự trừ seat Trống

- Một workspace chứa nhiều thuê bao, mỗi thuê bao nhiều dòng gói (`QĐ-115c`). Ô ở workspace không cho biết admin chiếm seat của dòng nào, nên không có số đúng để trừ.
- Sức chứa được đếm từ Assignment ở nhiều nơi: trigger `license_assignments_seat_capacity`, `SharedPoolCapacityRepo`, `SeatOccupancyHook`, gia hạn, seat-tháng, dòng kho, việc kho. Trừ ở một nơi sẽ lệch các nơi còn lại.
- Khi admin có quyền, tất cả nơi trên tự đúng. Cờ ở §2.4 nhắc làm việc đó.

Hệ quả phải biết: trong lúc admin chưa có quyền, IT có thể thấy 1 seat _Trống_ mà hãng đã hết, và cửa _mua khi cấp_ từ chối vì hệ thống còn _Trống_ (`judgePurchase`). Cách xử lý: admin gửi Request trước hoặc cùng lúc với đợt mua đầu.

## 4. Thiết kế

### 4.1. Dữ liệu

- Migration `20261231010600_catalog_workspace_admin_seat`: `workspaces.admins_occupy_seat BOOLEAN NULL`. Không backfill. Không CHECK, không trigger. Làn S Đợt 4 lấy số sau số này.

### 4.2. API (`catalog/workspace`)

| Route                                     | Đổi                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST /workspaces`                        | thêm `adminsOccupySeat?: boolean` (vắng ⟹ `null`)                                               |
| `PATCH /workspaces/{id}`                  | thêm `adminsOccupySeat?: boolean \| null`; chỉ IT phụ trách, có `expectedUpdatedAt` như hiện có |
| `GET /workspaces`, `GET /workspaces/{id}` | trả `adminsOccupySeat: boolean \| null`; `flags` thêm `ADMIN_SEAT_NOT_RECORDED`                 |
| `GET /workspaces/{id}`                    | `admins[].flags` thêm `SEAT_NOT_RECORDED`                                                       |

- `WORKSPACE_FLAGS_MAX` 3 ⟹ 4; `WORKSPACE_ADMIN_FLAGS_MAX` 1 ⟹ 2. Bộ lọc `flag` của danh sách nhận cờ mới.
- Audit `WORKSPACE.CREATED`, `WORKSPACE.UPDATED` ghi `adminsOccupySeat` (trước, sau). Không mã lỗi mới, không quyền mới.
- Tương thích FE: trường gửi là tùy chọn; FE cũ chạy như trước. FE cần thêm ô ba giá trị ở form tạo và form sửa workspace, và hiện hai cờ.

### 4.3. Tính cờ

- Chỉ xét workspace có `adminsOccupySeat = true` và có ít nhất một thuê bao `K2` `ACTIVE` phục vụ hôm nay.
- "Có quyền": Assignment chưa kết thúc và chưa thất bại (kể cả đang chờ cấp) trên một thuê bao thuộc workspace đó, gói bất kỳ.
- `catalog` không import `licensing`: thêm vào `SeatOccupancyReader` phương thức `holdersOfSubscriptions(subscriptionIds, employeeIds, day, tx?)` trả `Map<subscriptionId, Set<employeeId>>`, bind ở `AssignmentSeatOccupancy`. Một lần đọc cho cả trang, không N+1.
- Chỉ xét admin đang làm việc (`workingAdminsAmong`); admin đã nghỉ giữ cờ `ADMIN_NOT_WORKING`.

### 4.4. `SBF-08`

- `catalog` thêm hàm đọc công khai `adminsExemptFromMemberCheck(applicationId, employeeIds, tx?)`: workspace liên quan tới ứng dụng lấy cùng điều kiện với `findEmergencyIdentitiesOfApplication`.
- `VendorImportPeopleService.openMemberFindings` bỏ qua người trong tập này. `judgeSeats` không đổi.
- Hồ sơ đang mở không tự đóng khi đổi ô.

## 5. Ví dụ nghiệp vụ và đột biến

| VD    | Cho                                                                                        | Khi             | Thì                                                                   | Mức test    |
| ----- | ------------------------------------------------------------------------------------------ | --------------- | --------------------------------------------------------------------- | ----------- |
| VD-1  | Body không có `adminsOccupySeat`                                                           | tạo workspace   | `null`, không cờ mới                                                  | HTTP        |
| VD-2  | IT phụ trách đổi `null` ⟹ `true`                                                           | sửa workspace   | trả `true`; audit có trước `null`, sau `true`                         | Integration |
| VD-3  | IT không phụ trách                                                                         | sửa ô           | từ chối như hiện có, không ghi                                        | Integration |
| VD-4  | _Có_, thuê bao `K2` đang chạy, admin A1 có quyền, A2 không                                 | đọc workspace   | workspace có `ADMIN_SEAT_NOT_RECORDED`; chỉ A2 có `SEAT_NOT_RECORDED` | Integration |
| VD-5  | Như VD-4, A2 có tác vụ cấp đang chờ                                                        | đọc             | không còn cờ                                                          | Integration |
| VD-6  | A2 chỉ có quyền ở workspace **khác** của cùng hãng                                         | đọc             | A2 vẫn có cờ                                                          | Integration |
| VD-7  | _Có_ nhưng chưa có thuê bao `K2` đang chạy                                                 | đọc             | không cờ                                                              | Unit        |
| VD-8  | _Không_ hoặc `null`                                                                        | đọc             | không cờ                                                              | Unit        |
| VD-9  | A2 đã nghỉ việc, _Có_                                                                      | đọc             | A2 chỉ có `ADMIN_NOT_WORKING`                                         | Unit        |
| VD-10 | _Không_; tệp thành viên có A2, A2 không quyền, không hoạt động                             | xác nhận nhập   | không mở hồ sơ thành viên                                             | Integration |
| VD-11 | Như VD-10 nhưng _Có_                                                                       | như trên        | mở hồ sơ                                                              | Integration |
| VD-12 | Như VD-10 nhưng `null`                                                                     | như trên        | mở hồ sơ (như hiện nay)                                               | Integration |
| VD-13 | _Không_; A2 có hoạt động, không quyền                                                      | như trên        | mở hồ sơ hoạt động                                                    | Integration |
| VD-14 | Hai workspace của ứng dụng cùng có A2: một _Không_, một _Có_                               | như trên        | mở hồ sơ                                                              | Integration |
| VD-15 | _Không_; người trong tệp không phải admin                                                  | như trên        | mở hồ sơ                                                              | Integration |
| VD-16 | _Không_; A2 còn tên trong danh sách nhưng không còn vai `IT_ADMIN`                         | như trên        | mở hồ sơ                                                              | Integration |
| VD-17 | Mua 5 seat, giá 625.000; 4 nhân viên phòng ENG và admin A1 phòng ITO đều có quyền cả tháng | chốt seat-tháng | ENG 2.500.000; ITO 625.000; seat Trống 0                              | Integration |

| MUT   | Đột biến                                       | VD phải đỏ |
| ----- | ---------------------------------------------- | ---------- |
| MUT-1 | `null` coi như _Không_ ở `SBF-08`              | VD-12      |
| MUT-2 | "mọi workspace" thành "một workspace"          | VD-14      |
| MUT-3 | Bỏ kiểm đang làm việc ở `SBF-08`               | VD-16      |
| MUT-4 | Áp miễn trừ cả cho hồ sơ hoạt động             | VD-13      |
| MUT-5 | "Có quyền" xét theo hãng, không theo workspace | VD-6       |
| MUT-6 | Bỏ điều kiện thuê bao `K2` đang chạy           | VD-7       |

## 6. Chờ Owner chốt

- **D-1 — Không tự trừ seat Trống, chỉ cảnh báo** (khác câu đã nêu trong chat 21/12). Khuyến nghị: đồng ý, lý do §3. Phương án khác: khai rõ admin chiếm seat của dòng gói nào rồi trừ ở mọi nơi đếm; phải sửa trigger sức chứa, gia hạn, seat-tháng và dòng kho.
- **D-2 — Tài khoản khẩn cấp có ô "chiếm seat"** nhưng code không trừ (`QĐ-77d` ghi là trừ). Cùng khó khăn §3, và tài khoản này không phải nhân viên nên không có Request. Khuyến nghị: để ngoài gói này, ghi backlog, sửa câu ở `QĐ-77d` cho khớp code.

## 7. Ngoài phạm vi

Tự tạo quyền cho admin; chặn cấp; gợi ý số seat mua; luật tiền mới; sửa seed (`NV-ITA2` ở ChatGPT Business giữ hồ sơ mở vì workspace _Chưa khai_).
