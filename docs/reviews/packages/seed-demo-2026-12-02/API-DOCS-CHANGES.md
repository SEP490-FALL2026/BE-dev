# API-DOCS-CHANGES — tài liệu FE cho Y1 (SA không phòng), Y2 (MF-2/MF-3 trong ngày D0) và Y4 (ngân sách năm sau)

> Cập nhật 02/12/2026 (coder, theo `REVIEW-SPEC-opus.md` B1/B2/R5/R6 và Y4 của Owner): mã hủy của hệ thống là `SYSTEM_BENEFICIARY_*`; hồ sơ `BLOCK_NOW` đã `LEFT` ngay lúc ghi (không có thao tác SA "ghi đã nghỉ" trong ngày); Super Admin không phòng gọi route phần mềm xin được ⟹ 409; operationId đã đối chiếu; Y4 ở mục 9. Chỗ nào vẫn còn `‹đo›` là số chỉ có sau vòng seed thật (mục 10 của `PROGRESS.md`).

Gốc: `D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/`. Dòng đánh theo bản đọc ngày 02/12/2026. `‹đo›` = điền số đo thật của vòng seed T11 (PLAN).
Áp dụng **sau** khi BE merge và có số đo; phần phụ thuộc O-x ghi rõ. Không sửa các file trong `changes/` cũ (lịch sử); thêm một file mới (mục 7).

## 0. Giá trị FE nhận thật khi Super Admin không có phòng (để viết câu mô tả)

| Route (operationId) | Trường | Giá trị trên dataset demo | Ghi chú cho FE |
| --- | --- | --- | --- |
| `GET /me` ([meGet](../reference/auth-session.md#meget)) | `employee.department` | `null` | đã nullable trong schema (`reference/auth-session.md:713-716`) |
| | `employee.unplaced` | `true` | không phải lỗi; SA vẫn đủ quyền theo vai |
| | `managerScope`, `upcomingUnits` | `null`, `[]` | như trước |
| `GET /employees` ([employeeList](../reference/organization.md#employeelist)), `GET /employees/{id}` | dòng `NV-SA`: `department`, `memberSince`, `unplaced` | `null`, `null`, `true` | `unplaced=true` trả cả `NV-SA` |
| `POST /employees/{id}/first-placements` ([employeeFirstPlacement](../reference/organization.md#employeefirstplacement)) với `id` = chính SA | — | O-3 = sửa BE ⟹ 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`; O-3 = không ⟹ **thành công** (lỗ hổng) | FE **luôn** ẩn nút "Xếp phòng" khi `employee.id === me.employee.id` |
| `GET /departments` ([departmentList](../reference/organization.md#departmentlist)) | phòng `ADMIN` | O-2 = ngừng ⟹ `status = INACTIVE`, `starting = true`, 0 thành viên; O-2 = giữ ⟹ `ACTIVE`, 0 thành viên | |
| `GET /department-warnings` (departmentWarningList) | dòng `ADMIN` | O-2 = ngừng ⟹ **không có**; O-2 = giữ ⟹ `MISSING_HEAD`, `MISSING_IT_ADMIN` | |
| `requestableApplicationList`, `requestableApplicationGet`, `requestablePlanList`, `requestablePlanGet` (R5) | kết quả với Super Admin | **409 `REQUESTABLE_SOFTWARE.NO_DEPARTMENT`** (trước đây 200 vì Super Admin thuộc `ADMIN`) | FE **không mở màn xin phần mềm** cho Super Admin (vốn không gửi Request, `SoD-1`) |
| `GET /me/department-software-list` (danh sách phần mềm của phòng mình) | Super Admin | `departmentId: null`, trang rỗng | như trên |
| `GET /onboarding` | `activeDepartments` | 5 ⟹ 4; `ADMIN` rời danh sách "phòng chưa có Cost Center" (chỉ lọc phòng `ACTIVE`) | nếu FE hiển thị |
| `POST /employees/{id}/first-placements` với `id` của chính người gọi (O-3) | — | **403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`** (BE đã sửa) | FE ẩn nút trên hồ sơ của chính mình |

## 1. `demo/README.md`

| Dòng | Hiện tại (rút gọn) | Câu mới đề xuất |
| --- | --- | --- |
| 8 | "**4 phòng nghiệp vụ + `ADMIN`**, **18 người + Super Admin**," | "**4 phòng nghiệp vụ** (phòng khởi đầu `ADMIN` của lệnh cài đặt đã ngừng dùng), **‹đo: 20› người + Super Admin (không thuộc phòng nào)**," *(O-2 = giữ: "4 phòng nghiệp vụ + `ADMIN` rỗng")* |
| 9 | "**47 Request đơn lẻ + …**" | "**‹đo: 50› Request đơn lẻ + 3 Request nhóm + 3 nháp + 3 phiếu nhiều mục**, ‹đo: 10› máy," |
| 26 | "(**một** mật khẩu chung cho 17 tài khoản demo còn lại)" | "(**một** mật khẩu chung cho ‹đo: 19› tài khoản demo còn lại)" |
| 27-29 | "**Super Admin thuộc phòng `ADMIN`** (`FR-8.7`) … hiện trong `departmentWarningList` …" | "**Super Admin không thuộc phòng nào trên dataset demo** (ngoại lệ dữ liệu demo, Owner 02/12/2026; cài đặt thật vẫn xếp Super Admin vào phòng khởi đầu theo `FR-9.8`): [meGet](../reference/auth-session.md#meget) trả `employee.department = null`, `employee.unplaced = true`; dòng `NV-SA` của [employeeList](../reference/organization.md#employeelist) cũng vậy và hiện khi lọc `unplaced=true`. FE hiện "Không thuộc phòng" cho Super Admin, **không** hiện nút "Xếp phòng" trên hồ sơ của chính người đang đăng nhập. Phòng khởi đầu `ADMIN` (lệnh cài đặt tạo, `QĐ-87f(1)`) đã **ngừng dùng** (`status = INACTIVE`) nên không còn trong [departmentWarningList](../reference/organization.md#departmentwarninglist) ([chi tiết](../roles/super-admin.md#phong-admin)). Phòng **`ITO` cố ý không có trưởng phòng** (…giữ nguyên phần còn lại)." |
| 33 (đoạn "Dữ liệu đúng từ ngày seed…") | "…Chạy lại ngày kế tiếp bằng `--continue`…" | thêm câu cuối: "**MF-2/MF-3 demo được ngay ngày seed** ([kịch bản](scenarios.md#mf-2-mf-3)); phần chỉ thấy sau job nền (≤ 60′) hoặc qua ngày được ghi rõ ở đó." |
| 37 | "13 tài khoản đã xác nhận … người bị chặn (`NV-ENG4`) không xác nhận." | "‹đo: 14› tài khoản đã xác nhận …; tài khoản khóa (`NV-ENG5`) và hai người bị chặn hôm nay (`NV-ENG4`, `NV-ENG6`) không xác nhận." |
| 52 | "chỉ có `ADMIN`, `ENG`, `DES`, `FIN`, `ITO` ⟹ v5" | "phòng đang hoạt động chỉ có `ENG`, `DES`, `FIN`, `ITO` (và `ADMIN` ở trạng thái `INACTIVE`) ⟹ v5" |
| 60 | "`ENG`, `DES`, `FIN`, `ITO` (+ `ADMIN`); `ITO` không trưởng phòng" | "`ENG`, `DES`, `FIN`, `ITO` (`ADMIN` đã ngừng dùng); `ITO` không trưởng phòng" |
| 61 | "19 nhân viên (18 + Super Admin) / 18 tài khoản (gồm Super Admin)" | "‹đo: 21› nhân viên (20 + Super Admin) / ‹đo: 20› tài khoản (gồm Super Admin)" |
| 62-63 | "Request R01–R65 … 47 đơn lẻ" | "‹đo: 50› đơn lẻ (R01–R53, thiếu R36/R46/R47) …" |

## 2. `demo/accounts.md`

| Dòng | Câu mới đề xuất |
| --- | --- |
| 7 | "…`SEED_DEMO_ACCOUNT_PASSWORD` (**một** mật khẩu chung cho ‹đo: 19› tài khoản demo còn lại)…" |
| 11-13 | "**‹đo: 21› nhân viên** (20 người + Super Admin) và **‹đo: 20› tài khoản** (gồm Super Admin): **‹đo: 17› đăng nhập được**; 3 tài khoản **không đăng nhập được** — `NV-ENG4` và `NV-ENG6` (nghỉ đột ngột `BLOCK_NOW` hôm nay, đã chặn truy cập) và `NV-ENG5` (tài khoản **bị khóa**); `NV-DES4` chưa có tài khoản (**lời mời chưa kích hoạt**, `activationState = INVITED`). Super Admin **không thuộc phòng nào** (`meGet.employee.department = null`, `unplaced = true`)…" |
| 16 | "## Tổ chức: 4 phòng nghiệp vụ (phòng khởi đầu `ADMIN` đã ngừng dùng)" |
| 20 | Bỏ dòng bảng `ADMIN`; thêm câu dưới bảng: "Phòng `ADMIN — Quản trị hệ thống` do lệnh cài đặt tạo (`starting = true`) và đã ngừng dùng (`INACTIVE`, 0 thành viên) — [giải thích](../roles/super-admin.md#phong-admin)." *(O-2 = giữ: giữ dòng, cột "Vai trong demo" = "phòng khởi đầu, **không có ai** (Super Admin không thuộc phòng)")* |
| 21 | dòng `ENG`, cột "Vai trong demo": "… nghỉ đột ngột (`NV-ENG4` đã xử lý một phần, `NV-ENG6` chưa ai xử lý), nhận `NV-ITO1` điều chuyển" |
| 24 | dòng `ITO`: "… `NV-ITO1` chuyển sang `ENG`" |
| 29 | dòng `NV-SA`, cột Phòng: "— (không phòng)" |
| sau 39 | thêm: "\| `NV-ENG6` \| Đặng Minh Hải \| `hai.dang@saoviet.example` \| `EMPLOYEE` \| `ENG` \| **nghỉ đột ngột hôm nay, chưa ai xử lý**: giữ Google Workspace (`K2`) và ChatGPT Plus (`K1`), máy `SV-NEW-0005`, Request R52 bị hệ thống đóng ở mốc chặn; **không đăng nhập được** \|" |
| 44 | dòng `NV-DES4`, cột "Việc trong demo": "**điều chuyển `DES` → `FIN` hiệu lực `D0+1`**; giữ một ghế Slack (ân hạn bắt đầu `D0+1`); không có Request nào" |
| sau 47 | thêm: "\| `NV-ITO1` \| Hồ Thị Yến \| `yen.ho@saoviet.example` \| `EMPLOYEE` \| `ENG` (từ `ITO`, hiệu lực `D0`) \| **điều chuyển đã hiệu lực hôm nay, đang ân hạn**: giữ Slack (có trong danh sách phần mềm `ENG`) và Canva (ngoài danh sách); Request Jira ở phòng cũ bị hệ thống đóng `SYSTEM_BENEFICIARY_TRANSFERRED` \|" *(O-4 = không: "`ITO` (chuyển sang `ENG` hiệu lực `D0+1`) … **chờ hiệu lực**")* |
| bảng ánh xạ (49-56) | thêm dòng: "\| — \| `NV-ENG6`, `NV-ITO1` \| `hai.dang@`, `yen.ho@` \| mới ở v5 (02/12/2026), không có ở v4 \|" |

## 3. `demo/scenarios.md`

| Dòng | Câu mới đề xuất |
| --- | --- |
| 14 | "‹đo: 50› Request đơn lẻ, 3 nhóm, 3 nháp, 3 phiếu; …" |
| 15 | "nghỉ đột ngột (đã xử lý một phần / chưa ai xử lý), nghỉ có báo trước, điều chuyển `ITO` → `ENG` **đã hiệu lực hôm nay**, `DES` → `FIN` ngày mai, bàn giao IT — **demo được trong ngày seed**" |
| 34 | GWS cột "Giữ": "‹đo: 7›" |
| 35 | Slack cột "Giữ": "‹đo: 8›" |
| 38 | Canva cột "Giữ": "‹đo: 5›" |
| 43 | ChatGPT Plus cột "Giữ": "2 (`NV-ENG4`, `NV-ENG6`)" |
| 65 | ITO `Y+1`: "**‹đo: 76.200.000› = ghế nền của ITO × 12 tháng**" |
| 82 | `WAITING_CONTROLLED`: giữ 3 (R53 đã bị đóng ngay lúc ghi điều chuyển). *(O-4 = không: "4 … R53 ITO1·Jira (đóng khi điều chuyển hiệu lực `D0+1`)")* |
| 87 | `AWAITING_EXECUTION`: "5 (+ R52 ENG6·Slack cho tới khi job chặn đóng nó, xem `MF-2`)" |
| 89 | `COMPLETED`: "9 … R39 ENG4·ChatGPT Plus (`K1`), R51 ENG6·ChatGPT Plus (`K1`)" |
| 93 | `CANCELLED`: "‹đo: 4–5› R48–R50 ENG4 (IT Admin đóng `BENEFICIARY_LEFT`), R53 ITO1·Jira (hệ thống đóng `SYSTEM_BENEFICIARY_TRANSFERRED` lúc điều chuyển hiệu lực), R52 ENG6·Slack (hệ thống đóng `SYSTEM_BENEFICIARY_LEFT` ở lượt quét mốc chặn, ≤ 5′ sau khi API khởi động hoặc ≤ 60′)" |
| 106-111 | **Thay cả mục** bằng nội dung dưới (mục 3a). |
| 148-153 | thêm dòng bảng MF-5 cho `NV-ENG6` (GWS, ChatGPT Plus) và `NV-ITO1` (Slack, Canva) theo ‹đo›; sửa "Tổng khuyến nghị" và "Trạng thái ghế" theo ‹đo›. |
| 166-167 | "Thiết bị (‹đo: 10›; … `SV-NEW-0001…0005` …): … chờ thu ‹đo: 2› (`LAP-26-0004` `NV-ENG4`, `LAP-26-0005` `NV-ENG6`) … ‹đo: 3› tác vụ trả máy mở" |
| 173 | "‹đo: 14› tài khoản đã xác nhận … người bị chặn (`NV-ENG4`, `NV-ENG6`) không xác nhận" |
| 203-204 | bỏ "điều chuyển có hiệu lực hôm nay và ân hạn đang chạy (cần job sau `D0+1`); `CANCELLED` do `BENEFICIARY_TRANSFERRED` (cần job)"; thêm "điều chuyển hiệu lực hôm nay chỉ dựng được nhờ ngoại lệ lùi ngày xếp phòng của `NV-ITO1` một ngày (`DEMO_DATASET.PLACEMENT_BACKDATED`, Owner 02/12/2026)" *(O-4 = không: giữ câu cũ)* |

### 3a. Nội dung mới cho mục `MF-2` / `MF-3` (dòng 106-111)

```markdown
<a id="mf-2-mf-3"></a>

## `MF-2` / `MF-3`: nghỉ việc, điều chuyển — demo được ngay ngày seed

Job nền chạy trong tiến trình API: lượt đầu 5 phút sau khi API khởi động, sau đó mỗi 60 phút. (Chạy local, lệnh seed dừng API khi xong: job chỉ chạy khi API được khởi động lại, 5 phút sau đó; trên VPS API chạy liên tục nên tối đa 60 phút.) Đăng nhập của người bị chặn bị từ chối ngay, không chờ job.

| Ca | Ngay khi seed xong (D0) | Thao tác demo trong ngày (tài khoản) | Chỉ thấy sau job / qua ngày |
| --- | --- | --- | --- |
| `NV-ENG6` nghỉ đột ngột `BLOCK_NOW`, **chưa ai xử lý** | hồ sơ `BLOCK_NOW`, ngày cuối = hôm nay; `hai.dang@` không đăng nhập được; [offboardingCaseRightList](../reference/personnel-offboarding-notices.md#offboardingcaserightlist) có 2 quyền (Google Workspace `K2`, ChatGPT Plus `K1`), chưa có tác vụ; việc thu máy `LAP-26-0005` mở, hạn hôm nay; R52 có thể còn `AWAITING_EXECUTION` | IT `quan.ly@`: ghi khóa tài khoản (1a) và mở thu hồi ([offboardingCaseOpenRevocations](../reference/personnel-offboarding-notices.md)), làm 2 tác vụ (K1: tick khóa hộp thư ⟹ hệ thống tự ghi 1b), nhận máy; hồ sơ **đã `LEFT` từ lúc ghi** (`BLOCK_NOW`), nên hồ sơ tự đóng ngay khi tác vụ thu hồi cuối xong (SA chỉ xem, không có thao tác "ghi đã nghỉ") | lượt quét mốc chặn: R52 `CANCELLED` (`SYSTEM_BENEFICIARY_LEFT`), đăng ký máy kết thúc, SA/IT nhận `DEPARTURE_ACCESS_BLOCKED`; qua ngày: `ACCOUNT_LOCK_OVERDUE` (nếu chưa ghi 1a), `REVOCATION_OVERDUE`, nhắc thu máy |
| `NV-ENG4` nghỉ đột ngột `BLOCK_NOW`, đã xử lý một phần | đã khóa 1a, 3 tác vụ thu hồi `QUEUED` (Figma, GitHub, ChatGPT Plus `K1`), R48–R50 `CANCELLED`, máy `LAP-26-0004` chờ thu | IT `quan.ly@` hoàn tất 3 tác vụ, nhận máy ⟹ hồ sơ (đã `LEFT` từ lúc ghi) tự đóng | như trên |
| `NV-DES3`, `NV-ITA3` (ngày cuối = ngày làm việc thứ 3), `NV-FIN2` (thứ 10) | `HANDING_OVER`; người đó đăng nhập thấy banner nghỉ việc ([meDepartureNoticeGet](../reference/personnel-offboarding-notices.md)); quyền sẽ thu hồi, hạn thu hồi; Request còn mở | SA bàn giao IT `NV-ITA3` → `NV-ITA1` ([offboardingCaseItAdminHandover](../reference/personnel-offboarding-notices.md)) — làm được ngay; IT **chưa** mở thu hồi được (chưa tới mốc chặn) | mốc chặn = ngày sau ngày làm việc cuối: hủy Request mở, tác vụ thu hồi, … |
| `NV-ITO1` điều chuyển `ITO` → `ENG` **hiệu lực hôm nay** | `phase = IN_GRACE`, `grace.endsOn` = ngày làm việc thứ 5, `grace.reminderOn` = 2 ngày làm việc trước đó; R53 (Jira, gửi ở `ITO`) `CANCELLED` (`cancellation.cause = SYSTEM_BENEFICIARY_TRANSFERRED`); `yen.ho@`: [meGet](../reference/auth-session.md#meget) phòng `ENG`, [meDepartmentTransferGet](../reference/personnel-transfers-leaves.md) liệt kê Slack, Canva giữ tới `grace.endsOn` | `yen.ho@` gửi Request Slack (xin lại đúng nguồn quyền ⟹ duyệt xong giữ nguyên ghế) và Canva (không có trong danh sách phần mềm `ENG`); trưởng phòng mới `cuong.le@` xem thành viên mới và quyền đang giữ ([departmentMemberSoftwareRightList](../reference/personnel-transfers-leaves.md)), so với [departmentSoftwareList](../reference/licensing-department-tools.md), duyệt nhu cầu; có thể đề xuất thêm Canva vào danh sách | nhắc `TRANSFER_GRACE_ENDING` (ngày làm việc thứ 3); ngày sau `grace.endsOn`: hệ thống mở tác vụ thu hồi quyền cũ chưa được cấp lại, giao IT phụ trách `ENG` (`NV-ITA1`); đóng khi xong |
| `NV-DES4` điều chuyển `DES` → `FIN` hiệu lực ngày mai | `PENDING`, `grace = null`; tài khoản chưa kích hoạt | SA xem chi tiết | ngày mai sau lượt quét thay đổi tổ chức: `IN_GRACE` với ghế Slack |

Không có bước "trưởng phòng mới rà soát quyền" (`US-03-07` đã bỏ; `US-03-13` AC-9): trưởng phòng mới chỉ duyệt Request người chuyển tự gửi.
Thông báo nhân sự (`BM-09`): N01 `NV-ENG5` nghỉ dài `PENDING_VERIFICATION`, N02 `NV-DES4` điều chuyển `RECORDED`, N03 `NV-DES3` nghỉ việc `REJECTED`.
```

> Tên operationId trong bảng 3a (`offboardingCaseOpenRevocations`, `meDepartureNoticeGet`, `offboardingCaseItAdminHandover`, `meDepartmentTransferGet`,
> `departmentMemberSoftwareRightList`, `departmentSoftwareList`) phải đối chiếu với `api-index.md` trước khi dán — thay bằng tên thật và anchor thật.
> *(O-4 = không: dòng `NV-ITO1` đổi thành "hiệu lực ngày mai: D0 `PENDING`, `GET /me/department-transfer` trả `null`, R53 `WAITING_CONTROLLED`; ngày mai như dòng trên".)*

## 4. `roles/super-admin.md`

| Dòng | Câu mới đề xuất |
| --- | --- |
| 158-163 (`#phong-admin`) | "**Phòng khởi đầu `ADMIN` và phòng của Super Admin.** Lệnh cài đặt tạo một phòng khởi đầu (`starting = true`, `QĐ-87f(1)`, `QĐ-67a`). Ở **cài đặt thật**, Super Admin thuộc phòng đó (`FR-8.7`: Super Admin vẫn thuộc một phòng nhưng không gửi Request, `SoD-1`), và phòng cố ý không có trưởng phòng, IT Admin phụ trách hay Cost Center — trạng thái đúng, hiện trong `departmentWarningList` như mọi cảnh báo. Trên **dataset demo** (Owner 02/12/2026, ngoại lệ dữ liệu demo) Super Admin **không thuộc phòng nào**: [meGet](../reference/auth-session.md#meget) trả `employee.department = null`, `employee.unplaced = true`; phòng `ADMIN` rỗng và đã ngừng dùng (`INACTIVE`). FE: hiện "Không thuộc phòng"; mọi màn Super Admin không phụ thuộc phòng (quyền theo vai); **không** hiện nút "Xếp phòng" trên hồ sơ của chính mình ([employeeFirstPlacement](../reference/organization.md#employeefirstplacement) — `QĐ-87c`). (Dataset: [tài khoản](../demo/accounts.md), [demo](../demo/README.md).)" |
| 52-64 (mục "MF-2, MF-3 — sự kiện nhân sự") | thêm một gạch: "Trên dataset demo: ca `NV-ENG6` nghỉ đột ngột chưa ai xử lý và ca `NV-ITO1` điều chuyển đang ân hạn demo được ngay ngày seed ([kịch bản](../demo/scenarios.md#mf-2-mf-3))." |

## 5. `reference/organization.md` (chỉ khi O-3 = sửa BE; thực ra sinh từ OpenAPI — chạy generator của Docs thay vì sửa tay nếu có)

| Dòng | Câu mới |
| --- | --- |
| 115-125 (bảng lỗi `employeeFirstPlacement`) | thêm hàng: "\| 403 \| `AUTHORIZATION.FORBIDDEN`<br>`EMPLOYEE.SELF_CHANGE_FORBIDDEN` \| Only SUPER_ADMIN places an employee, and never their own record (EMPLOYEE.SELF_CHANGE_FORBIDDEN). \| Không có quyền với dữ liệu này: ẩn/khóa thao tác, không thử lại. \|" |
| 172 (ghi chú) | thêm: "Không xếp phòng cho hồ sơ của chính mình (403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`, `QĐ-87c`)." |

## 6. `README.md` (gốc API-Integration)

| Dòng | Câu mới |
| --- | --- |
| 46 | "…seed **`shared-demo-v5`** (đợt 8, BE `‹commit›`: 4 phòng nghiệp vụ, ‹đo: 21› nhân viên — Super Admin không thuộc phòng nào, 10 ứng dụng SaaS, ‹đo: 50› Request đơn lẻ + nhóm + nháp + phiếu, MF-2/MF-3 demo được ngay ngày seed, usage từ file thật của hãng;" |

## 7. File mới `changes/2026-12-0x-seed-sa-mf23.md`

Nội dung tối thiểu: commit BE; ba thay đổi dữ liệu (SA không phòng + `ADMIN` ngừng dùng; `NV-ENG6`; `NV-ITO1`); bảng "FE phải xử lý": `meGet.employee.department = null`
cho Super Admin, ẩn "Xếp phòng" trên hồ sơ của mình, `employeeList?unplaced=true` có `NV-SA`, `departmentList` có `ADMIN` `INACTIVE`; số đếm mới; liên kết `scenarios.md#mf-2-mf-3`.

## 8. Không phải sửa (đã kiểm)

- `changes/2026-11-17-prompt5.md:315`, `changes/2026-12-02-wave8-openapi.md:107`, `changes/2026-11-04-dev-db9e098f-openapi.md:122`: ghi chép lịch sử, giữ nguyên.
- `reference/auth-session.md:713-716`: đã mô tả `department` nullable và `unplaced` đúng; không đổi.
- `reference/organization.md:22`: câu "Đã xếp phòng thì không quay lại chưa xếp phòng" vẫn đúng (SA **chưa từng** được xếp trên dataset demo).

## 9. Y4 — ngân sách năm sau (Owner 02/12/2026 khuya; điều phối đính chính hạn nộp)

Ngân sách năm hiện hành `Y` (2026) giữ nguyên. Năm sau `Y+1` (2027): kỳ mở khi seed, ba trưởng phòng `ENG`, `DES`, `FIN` **đã nộp** `BM-10` (chờ Finance), rồi seed **khóa kỳ**
bằng thao tác vận hành `lockBudgetCycle` (hạn nộp hiển thị = **hôm qua**, trạng thái `LOCKED`). **Không phiên bản nào, không gửi Người duyệt chi, không kỳ 2028** (bỏ `Y+2`, `PROPOSAL_RETURNED`,
`VERSION_SENT`). `ITO` không có trưởng phòng nên không có đề xuất: Finance dựng phiên bản từ baseline khi demo. Lý do không để "hạn = hôm nay": kỳ chỉ `LOCKED` khi hôm nay **sau** hạn
(`cycle.policy.ts`), và gửi phiên bản cần kỳ đã khóa; hạn = hôm nay thì Finance chưa gửi được tới ngày mai.

### `demo/scenarios.md`

| Dòng | Câu mới đề xuất |
| --- | --- |
| 13 | "4 Cost Center năm `Y`, đề xuất năm `Y+1` chờ Finance, điều chỉnh trong năm" |
| 63-66 (bảng ngân sách năm sau) | thay bằng: `Y+1` (2027, kỳ **đã khóa**, hạn nộp hiển thị là hôm qua) — `ENG` đề xuất `SUBMITTED` chờ Finance **100.000.000**; `DES` đề xuất `SUBMITTED` chờ Finance **60.000.000**; `FIN` đề xuất `SUBMITTED` chờ Finance **‹đo: ghế nền của `FIN` × 12 tháng›**; `ITO` **không có đề xuất** (không trưởng phòng) — Finance dựng phiên bản từ baseline ([budgetVersionCreate](../reference/budgets.md), nguồn `BASELINE`) |
| thêm một đoạn dưới bảng | "Không có phiên bản nào của 2027 và không có kỳ 2028. Kỳ 2027 đã khóa nên Finance lập phiên bản từ đề xuất, gửi Người duyệt chi ngay trong ngày demo; Người duyệt chi (`an.nguyen@`) duyệt hoặc trả về. Hạn nộp hiển thị là hôm qua vì seed đặt như vậy (thao tác vận hành, audit `DEMO_DATASET.BUDGET_CYCLE_LOCKED`): kỳ thật chỉ khóa từ ngày sau hạn." |
| mọi chỗ nhắc "kỳ 2028", "`Y+2`", "đề xuất `RETURNED`", "phiên bản `SENT`" của năm sau | bỏ |

> Tên operationId `budgetVersionCreate` và đường dẫn tham chiếu phải đối chiếu với `api-index.md` trước khi dán (như ghi chú mục 3a).

## 10. Số đo thật và dòng còn `‹đo›`

Điền từ `PROGRESS.md` của gói (vòng seed thật T11) trước khi áp vào repo Docs. Hostname máy (`SV-NEW-0005`) và mã tài sản BE cấp (`LAP-26-000x`) **cả hai** lấy từ số đo, không đoán thứ tự.
Ca `NV-ITO1`: `memberSince` là `D0 − 1` (placement lùi một ngày), ghi một câu cho FE để không bị hỏi "vào phòng hôm qua".
