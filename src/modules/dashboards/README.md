# dashboards

Mục đích: trang tổng quan vận hành theo vai khi đăng nhập — Employee, trưởng phòng (vai Manager), IT Admin, Super Admin, Người duyệt chi (vai Spending Approver) và tải tệp dữ liệu cá nhân (`GET /me/personal-data`). Không sở hữu bảng riêng; phần tải tệp dữ liệu cá nhân ghi sự kiện audit `PERSONAL_DATA.EXPORTED`. Story chính: `US-12-15` AC-2, AC-3, AC-4, AC-7, `QĐ-121c`, `QĐ-121k`.

Tầng: T8 — đọc qua facade của các module nguồn.
Phụ thuộc: organization, identity-access, catalog, licensing, budgets, requests, devices, usage, optimization, personnel, audit ([module-graph](../../../docs/generated/module-graph.md)). Được dùng bởi: chỉ `app/app.module.ts` mount `DashboardsModule`.

## Public API (`public/`)

- Không có `public/`: không module hay lệnh nào gọi dashboards.

## Bảng sở hữu

- Không có. Mọi số đọc qua `LicensingDashboardApi`, `PersonnelDashboardApi`, `OrganizationReadApi`, `IdentityAccessApi`, `BudgetsDashboardApi`; không
  câu SQL nào trong module này.

## Extension point

- Mở: không có. Đăng ký vào: không có.

## Hướng phụ thuộc giữa capability (R6)

`section` ở dưới; `progress` và `revocation-sla` chỉ import `section`; `employee`, `manager`, `it-admin`, `super-admin` chỉ import `section` (và `progress` với hai trang của IT Admin/Super Admin), không import nhau.

## Capability → file chính

- `section/` — một mục của trang: `dashboard-section.policy.ts` (`counted`, `atSource`, `notAvailable`, `assertHoldsRole`; ba
  trạng thái `COUNTED`/`AT_SOURCE`/`NOT_AVAILABLE` và lý do thiếu nguồn), `dashboard-section.dto.ts` (schema chung bốn trường),
  `dashboard-section.errors.ts` (`DashboardRefusedError`), `dashboard-section.http-errors.ts` (403 như guard, 503).
- `progress/` — tiến độ nghỉ việc/điều chuyển dùng chung hai trang IT Admin và Super Admin (SPEC P21, `QĐ-110` G2): `departures`, `transfers` (gồm `revocationFailed`),
  `seatsReturned`, `plansBelowVendorAdminMinimum`, `workspacesBelowVendorAdminMinimum` (số workspace đang dùng trên toàn công ty có ít hơn 2 admin còn làm việc là IT Admin, đọc qua `CatalogResponsibilityApi.countWorkspacesBelowMinimum`) + `calendar` (10 ngày làm việc tới); `dashboard-progress.policy.ts` (ánh xạ thuần),
  `dashboard-progress.service.ts` (đọc qua facade personnel/licensing/catalog), `dashboard-progress.dto.ts`. Mọi số `COUNTED`; chỉ
  `upcoming` và `revocationOverdue` nêu danh sách (`offboardingCaseList`), còn lại `sourceOperationId = null` vì không danh sách nào trả đúng số đó.
- `revocation-sla/` — `GET /reports/revocation-sla` (SUPER_ADMIN toàn công ty; IT_ADMIN chỉ phòng phụ trách; SPEC P22, D2 §3.8): trung vị ngày làm việc,
  tỷ lệ đúng hạn (so với `dueOn` từng đơn vị: ngày cuối với `OFFBOARDING`, `due_on` lý do `TRANSFER` với `TRANSFER`, `due_on` của tác vụ với `TASK`), quá hạn đang mở, theo IT Admin hoặc phòng, tách `OFFBOARDING`/`TRANSFER`/`TASK`. `revocation-sla.policy.ts` thuần (`outcomeOf`, `summaryOf`, `rowsOf`), `revocation-sla-query.service.ts` đọc
  qua facade personnel/licensing; chỉ số vận hành phụ, không phải KPI.
- `employee/` — `GET /dashboards/employee` (mọi tài khoản đã đăng nhập, `QĐ-95d`): quyền đang giữ, quyền sắp hết, báo lỗi SaaS mình
  đã gửi (`saasIssueList` `scope=mine`); Request của tôi luôn `COUNTED` (0 khi không có, kể cả Super Admin).
- `manager/` — `GET /dashboards/manager` (`MANAGER`, phòng đang làm trưởng): ghế phòng, review sau điều chuyển; hàng đợi trình
  chi, đề xuất ngân sách, dòng phiên bản đã duyệt `AT_SOURCE`; chờ quyết nhu cầu `COUNTED`; ghost seat, thực chi + cam kết `NOT_AVAILABLE`.
- `it-admin/` — `GET /dashboards/it-admin` (`IT_ADMIN`, phạm vi phụ trách): task cấp/thu hồi, báo lỗi SaaS, ca nghỉ việc đang bàn
  giao (khóa `offboardingHandovers` giữ một bản cạnh `departures`), key trong kho, số kỳ chưa có hóa đơn quá 5 ngày làm việc (`missingInvoicePeriods`, PI-2), số ca ngoài quy trình trên tài sản công ty tới hạn thu hồi (`outOfProcessRevocationsDue`, `US-13-05` AC-23; không `sourceOperationId`, cả tổ chức); các số lấy từ facade module khác gom ở `it-admin-dashboard-facts.service.ts`; thuê bao sắp tới hạn báo hủy, điều khoản cần rà soát `AT_SOURCE`; sai lệch, máy chưa xác nhận
  `NOT_AVAILABLE`.
- `super-admin/` — `GET /dashboards/super-admin` (`SUPER_ADMIN`): phòng thiếu trưởng phòng/IT Admin, thông báo biến động chờ xử
  lý, **`kpi1`** (`KPI-1` tỷ lệ chi theo phòng trên tổng chi phần mềm năm từ `BudgetsDashboardApi.softwareSpendSplitOf` qua `kpi1.policy.ts`); nghẽn, cấu hình người duyệt, vai Super Admin, hồ sơ có thể cấp tài khoản `AT_SOURCE`; tác vụ nền `NOT_AVAILABLE`.
- `spending-approver/` — `GET /dashboards/spending-approver` (`SPENDING_APPROVER`): số Request chờ chính người gọi duyệt chi, số quá hạn, tổng tiền năm nay, 2 danh sách ngắn (≤ 5) và 3 mục dẫn `AT_SOURCE` (`budgetSummary`, `budgetTable`, `budgetReviewPeriodList`).
- `personal-data/` — `GET /me/personal-data`: chính chủ tải tệp JSON dữ liệu cá nhân (hồ sơ, phòng, quyền, quyền gắn máy đang giữ, Request, máy, số liệu dùng), giới hạn 5 lần / 24 giờ (`PERSONAL_DATA.RATE_LIMITED`), ghi audit `PERSONAL_DATA.EXPORTED`.
- Nest: `dashboards.module.ts` (chỉ API mount).

## Bất biến quan trọng

- Một mục không bao giờ trả số mà nó không có: `count` chỉ có khi `COUNTED`; dữ liệu chưa có nguồn (usage, tài chính, thiết bị,
  queue chưa giao) là `NOT_AVAILABLE` kèm lý do, không bao giờ là 0.
- Mỗi số `COUNTED` bằng tổng của operation `sourceOperationId` khi cùng người gọi đọc (test integration so từng số).
- Mỗi trang chỉ cho đúng một vai; service kiểm lại vai (và trưởng phòng phải đang làm trưởng một phòng), không chỉ dựa vào route.
- Super Admin không có mục seat, duyệt hay tổng chi; trưởng phòng không có còn lại, kết quả kiểm tra ngân sách, tổng công ty, KPI-5.

## Test

- Unit: `src/modules/dashboards/**/*.spec.ts`; HTTP: `test/http/dashboards/`; integration: `test/integration/dashboards/`.
