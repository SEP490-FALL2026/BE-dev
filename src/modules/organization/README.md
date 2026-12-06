# organization

Mục đích: dữ liệu tổ chức của một cài đặt — tổ chức, phòng ban và trưởng phòng, nhân viên và bố trí theo ngày, Cost
Center, dự án — và việc báo thay đổi tổ chức cho các module phía trên. Story chính: US-02-02 (nhập tay, sửa hồ sơ nhân
viên), US-03-06 (hồ sơ phòng ban, trưởng phòng, dự án), US-04-09 (danh mục Cost Center), US-01-11 (IT Admin phụ trách).
Các thao tác ghi tổ chức và hồ sơ của Super Admin không thu căn cứ HR (QĐ-93f): Audit Trail ghi người thực hiện, thời
điểm, trước/sau; sự kiện nhân sự (module `personnel`) vẫn có căn cứ.

Tầng: T2 ([tiers.cjs](../../../scripts/arch/tiers.cjs)). Phụ thuộc: audit, notifications; không import identity-access
(D5). Được dùng bởi: budgets, catalog, data-import, finance, identity-access, installation, licensing, onboarding,
operating-parameters, personnel, requests ([module-graph](../../../docs/generated/module-graph.md)).

## Public API (`public/`)

- Hai facade, cả hai gọi trong `tx` của bên gọi. Chọn theo việc cần làm: chỉ đọc (kể cả khóa `FOR SHARE` để giữ giá trị đã đọc
  ổn định) thì `OrganizationReadApi`; ghi, khóa `FOR UPDATE` hoặc hỏi "đang được dùng" thì `OrganizationApi`. Một lớp dùng cả hai
  thì inject cả hai, tên trường `organization` và `organizationReads`.
  - `OrganizationReadApi` ([public/organization-read.api.ts](public/organization-read.api.ts)), 38 phương thức đọc:
    - Chung: `businessToday` — hôm nay theo múi giờ của tổ chức; `getOrganization`, `getOrganizationShared` (`FOR SHARE`),
      `getCompanyEmailDomains`, `countUnmarkedChangesAsOf` (cho `ops:inspect`).
    - Phòng ban: `getDepartmentBrief(s)`, `getActiveDepartmentIds`, `lockDepartmentShared`, `lockDepartmentForEntry`, `getDepartmentMemberIds`,
      `getMemberIdsOfDepartments` (thành viên của nhiều phòng trong một câu lệnh),
      `getDepartmentHeads`, `getHeadedDepartment(…, tx?)`, `isDepartmentHead(…, tx?)`, `departmentsWithoutHead`; IT Admin phụ trách và
      phạm vi làm việc: `getItAdminInCharge`, `getItAdminInChargeOfDepartment`, `getItAdminScope` (phạm vi đọc),
      `getItAdminActingScope` (phạm vi hành động, không có hàng chung), `getDepartmentIdsInChargeOf`, `itAdminsActingFor`,
      `itAdminsActingForUnplacedWork`, `findActiveUnplacedWorkIdsForDesignee`, `listActiveUnplacedWorkDesignations`,
      `getActiveDepartmentsForItCoverage`, `workDepartmentsOf`, `getEmployeeIdsOfWorkDepartments`.
    - Nhân viên: `getEmployee`, `getEmployeeByCode`, `getEmployeesByCodes`, `getEmployeesByWorkEmails` (theo email công việc đã chuẩn hóa, gồm
      người đã nghỉ; chỉ mã NV + email, không họ tên — usage nhà cung cấp khớp danh tính), `getEmployees`, `getEmployeePlacement`,
      `getEmployeeProfile`, `searchActiveEmployees`, `lockEmployeeForShare`, `isWorkEmailTaken`, `lookupForEmployeeImport`,
      `lockForEmployeeImport` (`FOR SHARE` trên phòng ban), `getProfileNotices`, `getOnboardingFacts`.
    - Cost Center: `getCostCentersByCodes`, `costCentersByIds`, `lockCostCentersShared`, `getOwningUnits`,
      `requireUnitCostCenter` (kiểm thuần, không chạm CSDL).
  - `OrganizationApi` ([public/organization.api.ts](public/organization.api.ts)), 9 phương thức ghi, khóa ghi và bộ đọc "đang dùng":
    - Ghi: `createOrganization`, `createDepartment`, `createUnitCostCenter`,
      `createEmployeeWithPlacement` (cách duy nhất tạo nhân viên), `updateEmployeeOfficialFields`, `emitChange` (báo thay đổi),
      `endUnplacedWorkDesignations` (đóng chỉ định việc chưa xếp phòng khi việc gốc kết thúc, `WORK_CLOSED`).
    - Khóa ghi: `lockEmployeeForUpdate` (`FOR UPDATE`).
    - Đang dùng: `getDepartmentUse`, `getCostCenterUse` (hỏi các extension point bên dưới).
- `OrganizationHistoryApi` ([public/organization-history.api.ts](public/organization-history.api.ts)): ghi lịch sử cho
  personnel và licensing (ADR-0017) — `lockDepartments`, `scheduleStructureChange`, `scheduleHeadHandover`, …
- `LocalDemoPlacementApi` (`public/local-demo-placement.api.ts`) — `backdateFirstPlacement` qua `OrganizationLocalSeedFacadeModule`, **chỉ đồ thị lệnh seed** (lùi một ngày placement duy nhất, bắt đầu hôm nay, của một người dataset; từ chối mọi trường hợp khác; SQL ở `employee/first-placement-correction/employee-placement-start.repo.ts`).
- `CostCenterDirectionApi` (`public/cost-center-direction.api.ts`): `activate`, `link` — chỉ lệnh
  `pnpm ops:cost-center-direction`, qua `cost-center-direction/cost-center-direction-cli.module.ts`.
- `public/employee-placement.policy.ts` — phòng ban có nhận người không; dùng chung cho form tay, import, chuyển phòng.
- Type/lỗi: `organization.types.ts`, `organization-use.types.ts`, `organization.errors.ts`, `cost-center-direction.*`.
- Export cho `OrganizationHttpModule` cùng thư mục (R10: chỉ consumer cùng thư mục được inject, không qua facade): các service của
  capability `OrganizationContextService`, `DepartmentRecordService`, `DepartmentUseService`, `EmployeeRecordService`,
  `OrganizationChangeService`, và ba repo theo ngoại lệ Owner E4 (`CostCenterRepo`, `DepartmentRepo`; `OrganizationRepo` hiện không
  còn consumer nào, chỉ giữ export theo E4).

## Bảng sở hữu

- `organizations`, `departments`, `department_head_periods`, `department_it_substitutes`, `unplaced_work_it_designations`,
  `employees`, `employee_placements`, `cost_centers`, `cost_center_department_links`, `cost_center_direction_activations`,
  `organization_change_announcements` ([prisma/models/organization.prisma](../../../prisma/models/organization.prisma)).

## Extension point

- Mở ([public/organization.extension-points.ts](public/organization.extension-points.ts)), bên đăng ký `*.listener.ts`:
  - `OrganizationChangeListeners` (`organization.change-listeners`) — organization `department/held-notice-handover`;
    budgets `proposal/budget-head-change`; personnel `transfer/transfer-effective`; requests `reassignment/organization-change`.
  - `DepartmentUseContributions` (`organization.department-use-readers`) — licensing `provisioning/department-use/department-open-work`; personnel
    `event-notice/department-open-work`; requests `access-request/open-request/department-open-requests`.
  - `CostCenterUseContributions` (`organization.cost-center-use-readers`) — budgets
    `commitment/budget-cost-center-use`; requests `access-request/open-request/cost-center-open-requests`.
  - `DepartmentServiceAccountReaderHook` (`organization.department-service-account-reader`) — licensing
    `assignment/assignment-service-account`; chỉ `department-management/department.service.ts` đọc (ngừng phòng ban, API), không qua facade.
  - `EmployeeAccountsHook` (`organization.employee-accounts`) — identity-access `accounts/employee-accounts`.
  - `DepartmentCreationWindowHook` (`organization.department-creation-window`) — budgets `cycle/department-creation-window`; chỉ `department-management/department.service.ts` hỏi lúc tạo phòng (API), không hỏi ở đường cài đặt.
- Đăng ký vào: chỉ point của chính module (`department/held-notice-handover.listener.ts`).
- Đăng ký vào `notifications.name-sources` (`NotificationNameContributions`, một `*.listener.ts` cho mỗi capability sở hữu bảng, khai ở `organization-http.module.ts` — không ở `organization.module.ts`, vì
  `InstallationModule` import nó và graph cài đặt không có `NotificationsModule`): `employee-directory/employee-notification-names` (EMPLOYEE, họ tên; để ở `employee-directory` vì `employee/` đã đủ 25 file),
  `department/department-notification-names` (DEPARTMENT, tên phòng), `cost-center/cost-center-notification-names` (COST_CENTER, `<mã> · <tên>`). Mỗi bên một truy vấn `namesOf(ids)` cho cả trang, id lạ hoặc không phải uuid thì vắng.

## Hướng phụ thuộc giữa capability (R6)

Không vòng (`pnpm arch:capabilities --module organization`, gate `capability-graph`, kể cả đường đi qua facade và file gốc). Từ thấp lên cao:
`change-announcement`, `cost-center-direction`, `project` → `department` → `cost-center`, `employee` → `department-management`.
Các capability gọi service của nhau, **không** gọi facade của chính module (`public/organization.api.ts` là cửa cho module khác;
gate `module-layout`): `department-management/` và `employee/` đọc ngày và bản ghi tổ chức qua `organization-context.service.ts` (gốc), đọc
phòng ban qua `DepartmentRecordService`, nhân viên qua `EmployeeRecordService`, báo thay đổi qua `OrganizationChangeService`. Các
service đó được `OrganizationModule` xuất cho `OrganizationHttpModule` cùng thư mục (mục hợp đồng trong gate `module-graph`).

Tại sao có `department-management/`: một trưởng phòng là một nhân viên (`department-head.service`, `department.service` kiểm tra nhân
viên qua `EmployeeRecordService`), còn một nhân viên được xếp vào phòng ban (`employee-manual.service` khóa phòng ban để nhập,
`employee-record.service` tìm trưởng để báo). Hai chiều ấy nằm trong một capability thì thành vòng, nên phần nền của phòng ban (thư
mục, repo, use reader, kiểu, lỗi, policy) ở `department/` ở dưới `employee/`, còn use case ghi và đọc phòng ban và trưởng phòng ở trên.

Từ vựng trạng thái nhân viên (`EmployeeStatus`, `EmployeeWorkState`, `EmploymentType`) và của cấu trúc (`CostCenterKind`,
`CostCenterStatus`, `DepartmentStatus`, `HeadPeriodRecord`) là của cả module nên nằm ở gốc, `organization-employee.types.ts` và
`organization-structure.types.ts` (`public/organization.types.ts` dùng lại cho module khác), không ở capability.

## Capability → file chính

- `employee/` — `POST /employees` (`employees.controller.ts` → `employee-manual.service.ts`), `PATCH /employees/{id}`
  (`employee-maintenance.controller.ts` → `employee-maintenance.service.ts`); `employee.policy.ts`, `employee-correction.policy.ts`
  (hàm thuần: đổi gì, từ chối gì khi sửa trường chính thức), `employee.repo.ts`, `employee.http-errors.ts`.
- `department/` — phần nền: `department-record.service.ts` (thư mục, kỳ trưởng phòng), `department-use.service.ts`,
  `department.repo.ts`, `department-head.repo.ts`, `department.policy.ts`, `department.errors.ts`, `held-notice-handover.listener.ts`.
- `department-management/` — use case của phòng ban và trưởng phòng: `departments.controller.ts` (`/departments*`,
  `/department-warnings`; đọc trả thêm `itCoverage`, `itSubstitute`) → `department.service.ts`, `department-query.service.ts`; `department-heads.controller.ts` (trưởng, khuyết,
  kế nhiệm) → `department-head.service.ts`; `department.dto.ts`, `department.mapper.ts`, `department.http-errors.ts`.
- `department-it-substitute/` — Super Admin chỉ định/kết thúc người làm thay IT Admin tạm thời cho phòng ban
  (`POST /departments/{id}/it-substitutes`, `GET /department-it-substitutes`, `POST /department-it-substitutes/{id}/end`):
  `department-it-substitute.controller.ts`, `DepartmentItSubstituteService`, `department-it-substitute.policy.ts` (`actingItAdmins`,
  `itAdminLoadOf` cảnh báo mềm theo `IT_ADMIN_DEPARTMENT_LIMIT = 4`, không chặn chỉ định), thông báo
  `DEPARTMENT_IT_SUBSTITUTE_APPOINTED` / `ENDED`. Khóa: nhân viên (tầng 1) → phòng ban (tầng 2).
- `unplaced-work-designation/` — Super Admin chỉ định IT Admin xử lý việc của nhân viên chưa từng xếp phòng
  (`PROVISIONING_TASK`, `OFFBOARDING_CASE`, `DEVICE_RETURN_TASK`, `DEVICE`; `POST/GET /unplaced-work-designations`,
  `POST /unplaced-work-designations/{id}/end`): `unplaced-work-designation.controller.ts`, `UnplacedWorkDesignationService`, thông
  báo `UNPLACED_WORK_DESIGNATED`. Khóa: hai nhân viên (người lao động và người được chỉ định) trong một câu theo `id` tăng dần ở
  tầng 1.
- `cost-center/` — `cost-centers.controller.ts` (`/cost-centers*`) → `cost-center.service.ts`, `cost-center.policy.ts`,
  `cost-center.http-errors.ts`.
- `change-announcement/` — `organization-change.service.ts` (phát thay đổi), `organization-change.job.ts` (sweeper mỗi
  giờ, chỉ trong graph API). `cost-center-direction/` — repo, policy và Nest module của lệnh (`cost-center-direction-cli.module.ts`).
- Gốc module (dùng chung nhiều capability): `organization-audit-event.mapper.ts`, `organization-context.service.ts`,
  `organization.http-errors.ts` (phần mọi route gặp: ApiException, nhân viên không có, database không trả lời; mỗi capability có
  `<capability>.http-errors.ts` trả lời lỗi của mình rồi gọi lại file này), `organization-local-seed-fixture.mapper.ts` (cho `public/`),
  `organization-employee.types.ts`, `organization-structure.types.ts`, `organization.repo.ts`.
- Nest: `organization.module.ts` (facade, mọi graph), `organization-http.module.ts` (controller + sweeper, chỉ API).

## Bất biến quan trọng

- Bố trí của một người không chồng ngày: `employee_placements_no_overlap` (EXCLUDE gist).
- Một người đã có placement thì luôn còn ít nhất một (trigger `employee_placements_keep_one`, `BEFORE DELETE`, khóa nhân viên rồi
  đếm, `23001`); người chưa xếp phòng là người không có dòng placement nào. Ngoại lệ duy nhất (`D-S17`, `D-S28`): placement cuối có
  `valid_from` sau hôm nay mà một hồ sơ nghỉ việc chưa hủy nêu trong `cancelled_placement_id` (nghỉ việc trước ngày xếp phòng).
  Xếp phòng lần đầu: `POST /employees/{id}/first-placements` (`EmployeeFirstPlacementService`); sửa lần xếp phòng đầu: `PATCH /employees/{id}/first-placement` (`EmployeeFirstPlacementCorrectionService`, `QĐ-113e`, mục dưới); đọc người chưa xếp phòng qua
  `OrganizationReadApi.unplacedAmong`, lần xếp phòng chưa hiệu lực qua `getScheduledFirstPlacement`; người đang bàn giao bị từ
  chối `EMPLOYEE.EMPLOYEE_LEAVING`.
- Ngày hiệu lực của phòng (`departments.effective_from`, `QĐ-104e(3)`): phòng chỉ được tạo (API) khi kỳ ngân sách năm sau tồn tại và chưa từng phát hành (hook trên); khi đó hiệu lực 01/01 năm sau. Kỳ năm hiện tại không mở cửa sổ (giữa năm không tạo phòng); chưa có kỳ nào (cài đặt) thì hiệu lực hôm nay, đường cài đặt truyền ngày theo múi giờ tổ chức. Phòng chưa hiệu lực không nhận người (xếp lần đầu, transfer ghi mới và dời ngày: 422 `DEPARTMENT.NOT_YET_EFFECTIVE` / `DEPARTMENT_TRANSFER.DEPARTMENT_NOT_YET_EFFECTIVE`; nhập tay và import báo phòng không nhận người), trưởng phòng bắt đầu đúng ngày hiệu lực; tập phòng chia Trần của một năm chỉ gồm phòng hiệu lực trong năm đó. **Rủi ro (Q-14):** Finance chậm mở/phát hành kỳ năm sau thì cửa sổ tạo phòng mở lâu; chưa có kỳ nào thì tạo phòng không bị chặn (race với lần mở kỳ đầu chỉ ở lúc khởi tạo, Finance vẫn phải chia Trần nên không lọt). Cột có `DEFAULT CURRENT_DATE` chỉ cho SQL thuần; ứng dụng luôn ghi ngày tường minh.
- Sửa lần xếp phòng đầu (`QĐ-113e`): `PATCH /employees/{id}/first-placement` (Super Admin, không sửa hồ sơ chính mình; body `{ departmentId?, effectiveFrom?, reason }`, cần ít nhất một trong hai trường). Chỉ khi nhân viên ACTIVE, có **đúng một** placement, `valid_from` > hôm nay (ngày nghiệp vụ tổ chức) và chưa có gì tham chiếu: Request (người yêu cầu hoặc thụ hưởng, kể cả nháp) và điều chuyển/nghỉ việc qua `FirstPlacementUseContributions` (requests, personnel bổ sung khi khởi động), giai đoạn trưởng phòng/kế nhiệm do organization tự đọc (`FirstPlacementUseService`). Mã 409: `EMPLOYEE.NOT_PLACED`, `EMPLOYEE.FIRST_PLACEMENT_ALREADY_EFFECTIVE`, `EMPLOYEE.FIRST_PLACEMENT_IN_USE` (`details.usedBy`), `EMPLOYEE.EMPLOYEE_INACTIVE/LEAVING`; giá trị mới kiểm như xếp phòng lần đầu (`firstPlacementProblem`, phòng mới ACTIVE và hiệu lực tới ngày đó; chỉ đổi ngày thì phòng hiện tại đã ngừng vẫn được). `FirstPlacementUseService` fail closed: thiếu contributor `requests.requests-of-person` hoặc `personnel.transfers-and-departures` thì ném `FirstPlacementUseReaderMissingError` (500). Trigger từ chối (`55000`) lúc UPDATE → 409 `EMPLOYEE.FIRST_PLACEMENT_ALREADY_EFFECTIVE`. Đổi tại chỗ `department_id`/`valid_from` (một UPDATE, giữ id placement); migration `20261118120000_first_placement_correction` chỉ nới `employee_placements_keep_history` cho placement duy nhất, chưa hiệu lực, chưa có thông báo `PLACEMENT_START`, chưa có điều chuyển; `keep_one` không đổi. Audit `EMPLOYEE.FIRST_PLACEMENT_CORRECTED` (trước/sau, lý do); đổi phòng gửi tin _có người mới_ cho trưởng phòng và IT Admin phụ trách phòng mới, đổi ngày không gửi.
- Ảnh đại diện phòng (`QĐ-113c`): `PUT/DELETE /departments/{id}/avatar` (Super Admin, phòng ACTIVE; multipart field `file`, png/jpeg/webp ≤ 1 MiB theo chữ ký file, kiểm ở `infrastructure/object-storage/picture-image.ts` dùng chung với ảnh nhân viên). Cột `departments.avatar_object_key/content_type/updated_at` (cùng có hoặc cùng null). Ghi object trước, đổi cột + audit `DEPARTMENT.AVATAR_CHANGED/REMOVED` trong một giao dịch, xóa object cũ **sau commit** (lỗi xóa chỉ log, không có bảng purge: organization không ghi `AvatarPurge` của identity-access). Mọi response phòng có `avatarUrl` (link ký 15 phút hoặc null); phòng ngừng hoạt động giữ ảnh nhưng không đổi được. **Giới hạn đã biết (D-1):** object mồ côi trên R2 (process chết giữa lúc ghi object và commit, hoặc xóa object cũ/mới thất bại — chỉ log) không có bảng purge để dọn; chấp nhận vì mỗi phòng một ảnh, dọn tay theo log khi cần. Upload đọc phòng (không khóa) trước khi ghi object để không ghi cho phòng không có hoặc đã ngừng; kiểm có khóa trong giao dịch vẫn quyết định.
- INV-19: mỗi ngày một phòng có tối đa một trưởng, một người là trưởng tối đa một phòng (EXCLUDE trên
  `department_head_periods`); INV-20: trưởng thuộc phòng suốt kỳ (trigger `department_head_requires_membership`).
- Thứ tự khóa: các phòng theo id, rồi nhân viên (`OrganizationHistoryApi.lockDepartments`).
- Mỗi thay đổi báo đúng một lần (`@@unique([kind, subjectId])` của `organization_change_announcements`); listener ném
  lỗi thì thay đổi rollback theo.
- Không xóa phòng ban, Cost Center, chỉ ngừng; ngừng phòng bị từ chối khi còn thành viên, service account, hoặc việc mở
  (`DepartmentInUseError`); thuê bao không có phòng đứng tên nên không chặn (`QĐ-113g`); nhóm "đang dùng" không có reader nào → `UseReaderMissingError`.

## Test

- Unit: `src/modules/organization/**/*.spec.ts`; HTTP: `test/http/organization/`; integration:
  `test/integration/organization/`.

Head and successor assignments require a direct `MANAGER` grant and reject `SPENDING_APPROVER`; the account check is made through the identity extension point.

QĐ-93h retires the project routes and department profile fields, and phase 2 drops the tables `projects` and `project_departments` (the migration stops with `P0001` while a row remains). The way back is the previous image, see `docs/guides/containers.md`.
