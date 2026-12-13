# AUDIT — seed `shared-demo-v5`: Super Admin không phòng (Y1), MF-2/MF-3 demo được ngay ngày seed (Y2), mô tả API cho FE (Y3)

Ngày: 02/12/2026. Người viết: Opus (auditor + SPEC/PLAN). Chỉ đọc tĩnh: không sửa code, không chạy test/DB/seed.
Nguồn: worktree BE `D:/FPT/FALL2026/Code/seed-notax`, nhánh `fix/seed-v5-no-tax` (`46d6eae5f` = `origin/dev` `242759a6b` + 1 commit bỏ hồ sơ thuế);
Docs `D:/FPT/FALL2026/Docs` (BRD 4.18, `Decisions/project-decisions.md`, `BE-UserStory/epics/EP-03.md`, `Figma UI-UX/API-Integration/`).

> **Đổi yêu cầu Y2 (Owner, 02/12, qua điều phối):** Y2 **không** còn là "ngày làm việc kế tiếp". Owner seed D0 và **demo MF-2/MF-3 ngay trong ngày D0**.
> Mục 2 của tài liệu này viết theo mục tiêu mới; ghi rõ phần nào thấy được ngày D0, phần nào chỉ thấy sau job hoặc qua ngày. Y1 và Y3 giữ nguyên.

Skill đã đọc và dùng: `agent-skills:spec-driven-development` (khung SPEC, giả định, ranh giới), `agent-skills:planning-and-task-breakdown`
(task nhỏ, phụ thuộc, checkpoint), `superpowers:verification-before-completion` (mọi khẳng định ở đây có file:line; không có khẳng định "chạy được"
nào vì không chạy gì).

---

## 0. Tóm tắt kết luận

| Mục | Kết luận | Cần Owner chốt |
| --- | --- | --- |
| Y1 | **Không có đường HTTP nào** làm Super Admin mất phòng sau cài đặt. Cách ít xâm lấn nhất: lệnh cài đặt nhận cờ **chỉ seed dùng** `superAdminUnplaced` ⟹ vẫn tạo phòng khởi đầu `ADMIN` (giữ đúng 5 audit cài đặt) nhưng hồ sơ `NV-SA` **không có placement**; sau đó seed **ngừng dùng** `ADMIN` qua `POST /departments/{id}/deactivate`. Sửa 2 file ở `src/modules/installation/` (ngoài thư mục seed); `ops:bootstrap` của khách thật **không đổi**. | O-1 (chấp nhận sửa code ngoài seed + ghi ngoại lệ dữ liệu demo so với `FR-8.7`/`FR-9.8`/`QĐ-87f(1)`/`QĐ-67a`), O-2 (ngừng hay giữ `ADMIN`), O-3 (lỗ hổng tự xếp phòng) |
| Y2 – MF-3 | **Điều chuyển hiệu lực D0 không dựng được qua API** với bất kỳ người nào seed tạo: seed tạo người hôm nay ⟹ placement `validFrom = D0`, mà luật điều chuyển đòi `effectiveOn > validFrom` (`transfer.policy.ts:59-66`, 422 `EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`); không route nào xếp phòng lùi ngày. Muốn `IN_GRACE` ngay D0 phải có **đường hợp đồng mới** `DemoAccountsApi` lùi `validFrom` của **một** người 1 ngày (ngoại lệ như `lockBudgetCycle`). Có ngoại lệ đó thì ghi điều chuyển cho hôm nay ⟹ hệ thống mở ân hạn **ngay trong giao dịch ghi** (không cần job). | O-4 (ngoại lệ lùi placement), O-5 (`US-03-07` đã `RETIRED`: không còn "rà soát của trưởng phòng mới") |
| Y2 – MF-2 | Ca thấy trọn trong ngày là **`BLOCK_NOW`**. `NV-ENG4` đã có nhưng IT đã làm sẵn phần đầu (khóa 1a, mở 3 tác vụ, đóng 3 Request). Đề xuất **thêm `NV-ENG6`** `BLOCK_NOW` "chưa ai đụng": K1 + K2 + máy + 1 Request mở, để demo trọn từ bước IT ghi 1a/mở thu hồi tới hệ thống tự đóng hồ sơ. Ca `WITH_LAST_DAY` ngày cuối = D0 **không đáng thêm**: mốc chặn là 00:00 ngày sau, hôm nay chỉ thấy `HANDING_OVER` như `NV-DES3`/`NV-FIN2`/`NV-ITA3` đã có. Bàn giao IT demo được ngay D0 bằng ca `NV-ITA3` có sẵn. | O-6 (số đếm demo đổi), O-7 (Request mở của ENG6 do job đóng trong ≤ 60′, có thể đã đóng khi demo) |
| Y3 | 6 file FE cần sửa, liệt kê file:line và câu mới ở `API-DOCS-CHANGES.md`. | — |

---

## 1. Y1 — Super Admin `NV-SA` không thuộc phòng nào (chỉ dữ liệu seed)

### 1.1 Hiện trạng code (lần đường thật)

- Fixture: `src/cli/seed/fixture/shared-demo-v5/installation.ts:6-7` (`departmentCode: 'ADMIN'`, `departmentName: 'Quản trị hệ thống'`). Seed tự bootstrap:
  `src/cli/seed/seed.command.ts:77-100` gọi `InstallationApi.install({...installationWith(email), environment, operatorReference}, password)` **trong tiến trình**
  (không qua `ops:bootstrap`/`bootstrap.arguments.ts`).
- `src/modules/installation/public/installation.api.ts:106-134`: luôn `createDepartment({... starting: true})` rồi
  `createEmployeeWithPlacement({... departmentId: department.id})`, audit `INSTALLATION.DEPARTMENT_CREATED` và `INSTALLATION.EMPLOYEE_CREATED { departmentCode }`.
- `src/modules/installation/installation.dto.ts:69-82`: `installationInputSchema` là `strictObject`, `departmentCode`, `departmentName` **bắt buộc**.
- `OrganizationApi.createEmployeeWithPlacement` (`src/modules/organization/public/organization.api.ts:61-63`) nhận `departmentId: string | null`
  (`public/organization.types.ts:49`) ⟹ **đã hỗ trợ tạo nhân viên chưa xếp phòng** ở tầng service; chỉ lệnh cài đặt luôn truyền id phòng.
- "Chưa xếp phòng" = **không có dòng placement nào, ở bất kỳ ngày nào** (`employee.repo.ts:85-87` `unplacedEmployeeSql`: `NOT EXISTS (… employee_placements …)`).
  Hệ quả: một placement đã có rồi kết thúc **không** làm người đó thành `unplaced` (chỉ `department: null` hôm nay, `unplaced: false`).
- Cờ `is_starting` (`prisma/models/organization.prisma:174-176`, index một-phòng-mỗi-tổ-chức `20261119090000_department_starting/migration.sql`) chỉ dùng để:
  loại phòng khởi đầu khỏi lượt quét phủ IT (`organization-read.api.ts:333-349`) và khỏi "hàng việc chung" của IT (`department.policy.ts:100-121`,
  `department-record.service.ts:191-235`), và trả `starting` ở hồ sơ phòng (`department.mapper.ts:30`). **Không** có ràng buộc DB/trigger nào bắt
  Super Admin phải có placement (đã grep `prisma/migrations` cho trigger chứa `placement`: chỉ trigger múi giờ tổ chức và Cost Center Unit;
  `role_grants`/`app_users` không đọc placement).
- Kiểm cài đặt đủ: `src/modules/installation/inspect/inspection-facts.policy.ts:17-23` đếm **đúng 1** `INSTALLATION.DEPARTMENT_CREATED`;
  thiếu ⟹ `bootstrapMismatches` ≠ rỗng ⟹ `seedStateOf` = `INCOMPLETE` (`:41-54`) ⟹ seed từ chối chạy tiếp, `ops:inspect`/`preflight` báo lỗi.

### 1.2 Các phương án

| # | Phương án | Đường code / ràng buộc | Được? | Xâm lấn |
| --- | --- | --- | --- | --- |
| a | Sau cài đặt, seed kết thúc placement của SA qua API/service sở hữu | Không có route "bỏ xếp phòng" (`docs/generated/routes.md`: chỉ `POST /employees/{id}/first-placements`, `PATCH …/first-placement`). `PATCH` sửa lần xếp đầu chỉ khi placement **chưa hiệu lực** (`first-placement-correction.policy.ts:10-24`, `ALREADY_EFFECTIVE`) và cấm tự sửa mình (`employees.controller.ts:107`, `EMPLOYEE.SELF_CHANGE_FORBIDDEN`). Điều chuyển chỉ chuyển sang phòng khác; sự kiện về chính SA chỉ qua `ops:record-super-admin-event` có ticket (`QĐ-87c`), không có loại "bỏ phòng". Dù có route kết thúc placement thì SA vẫn `unplaced: false` (mục 1.1). | **Không** | — |
| b | Lệnh cài đặt cho phép **không tạo** phòng khởi đầu | Mất `INSTALLATION.DEPARTMENT_CREATED` ⟹ `INCOMPLETE` (mục 1.1) ⟹ phải sửa thêm `inspection-facts.policy.ts` (bộ audit thứ ba), `ops:inspect`, `preflight`, các test `installation*`/`inspect*`. Đụng trực tiếp chữ của `FR-9.8`, `QĐ-87f(1)`, `QĐ-67a` (đều nói "một phòng khởi đầu"). | Được | **Cao** |
| **b2** | Lệnh cài đặt **vẫn tạo** `ADMIN` nhưng **không xếp** SA vào (cờ `superAdminUnplaced`, chỉ seed truyền) | `installation.dto.ts`: thêm `superAdminUnplaced: z.boolean().optional()`; `installation.api.ts:117-132`: `departmentId: input.superAdminUnplaced ? null : department.id`, audit `EMPLOYEE_CREATED` bỏ `departmentCode`, thêm `unplaced: true`. Năm audit cài đặt giữ nguyên số ⟹ `INSTALLED`. `bootstrap.arguments.ts` **không** thêm cờ ⟹ `ops:bootstrap` cho khách thật giữ đúng `FR-9.8`. | **Được** | **Thấp** (2 file module + test) |
| c | Hàm hợp đồng `DemoAccountsApi` xóa placement của SA sau cài đặt | Ghi/xóa thẳng `employee_placements` ngoài luồng nghiệp vụ, sửa lịch sử; vi phạm tinh thần D-44 nặng hơn b2. | Được | Trung bình, rủi ro dữ liệu |

**Đề xuất: b2.** Lý do: là thay đổi duy nhất không phải sửa lịch sử, không đổi bộ kiểm cài đặt, không đổi luật cho cài đặt thật; tầng
`OrganizationApi` đã nhận `departmentId: null`; SA thành `unplaced: true` đúng nghĩa hệ thống (không có placement nào).

### 1.3 Phòng `ADMIN` sau b2: còn (rỗng) hay bỏ được?

- **Không xóa được** (không có route xóa phòng; và phải giữ 1 `INSTALLATION.DEPARTMENT_CREATED`).
- **Ngừng dùng được** qua HTTP: `POST /departments/{id}/deactivate` (`department.service.ts:205-245`) chỉ từ chối khi còn thành viên hôm nay,
  tài khoản dịch vụ hoặc việc mở (`DepartmentInUseError`); không kiểm `starting`. Sau b2, `ADMIN` không có ai ⟹ SA (Super Admin, `assertMayChangeOrganization`) ngừng được.
- Nếu **giữ** `ADMIN` ACTIVE rỗng: `GET /department-warnings` vẫn trả 2 dòng `ADMIN` (`MISSING_HEAD`, `MISSING_IT_ADMIN`; `department-query.service.ts:171-215`
  không lọc `starting`), hồ sơ phòng có thêm `MISSING_COST_CENTER` (`:344-358`), `memberCount = 0`. Đây đúng là hiện trạng v5 (đã có 2 cảnh báo đó) nhưng
  giờ là "phòng rỗng không ai dùng" — dễ gây hỏi khi demo.
- Nếu **ngừng**: `ADMIN` thành `INACTIVE`, biến khỏi danh sách phòng đang hoạt động, khỏi cảnh báo, khỏi lượt chia kỳ ngân sách (không ảnh hưởng gì: `ADMIN`
  không có Cost Center); số phòng `count(*)` vẫn 5, số phòng active (dòng `COUNTS` của `seed check`) 5 → 4.
- **Đề xuất: ngừng dùng** bằng một bước seed mới `org.retire-starting-department` (SA, HTTP, idempotent: đã `INACTIVE` ⟹ `present`) — O-2.

### 1.4 Hệ quả lên các màn/route khi SA không có placement (đã lần code)

| Chỗ | Hệ quả thật | File |
| --- | --- | --- |
| `GET /me` (`meGet`) | `employee.department = null`, `employee.unplaced = true`; `managerScope = null`, `upcomingUnits = []` như hiện nay; không lỗi (chỉ ném khi mất account/hồ sơ). | `identity-access/access/me.service.ts:54-77`, `me.dto.ts:8-18` |
| `GET /employees` (`employeeList`), `GET /employees/{id}` | Dòng `NV-SA`: `department: null`, `unplaced: true`, `memberSince: null`; bộ lọc `unplaced=true` **trả NV-SA**. | `employee.dto.ts:100-113`, `employee-directory.dto.ts:20,66` |
| `POST /employees/{id}/first-placements` | **Lỗ hổng có sẵn bị lộ ra:** service **không** cấm tự xếp mình (chỉ `assertMayEnterEmployees`), khác `PATCH …/first-placement` có `EMPLOYEE.SELF_CHANGE_FORBIDDEN`. SA đăng nhập bấm "Xếp phòng" trên dòng của chính mình sẽ **thành công**, trái `QĐ-87c`. | `employee-first-placement.service.ts:33-75`, `employee.policy.ts:24` (hàm cấm tự sửa có sẵn) |
| `GET /department-warnings`, hồ sơ phòng | Xem 1.3. | `department-query.service.ts:171-215, 344-358` |
| Lượt quét phủ IT (`it-coverage.job.ts`) | Không đổi: phòng khởi đầu vốn bị loại; `UNPLACED_WORK_WAITING` chỉ khi người chưa xếp phòng có **việc kỹ thuật** có chỉ định — SA không có ghế, máy, tác vụ nào trong v5. | `it-coverage-sweep.service.ts:10-33,74-100`, `organization-read.api.ts:333-349` |
| Phân quyền Super Admin | Theo vai (`roleGrants SUPER_ADMIN`), không đọc phòng. | `app-user.repo.ts:322-334` (`findUsableSuperAdminEmployeeId`) |
| Thông báo gửi Super Admin | Người nhận lấy theo vai qua `findUsableSuperAdminEmployeeId` (dùng ở budgets, catalog, devices, personnel…), không lọc phòng. | như trên |
| Audit Trail | Không ghi phòng của actor (grep `actorDepartment`: không có). Chỉ audit cài đặt `INSTALLATION.EMPLOYEE_CREATED` đổi payload. | `audit/*.ts` |
| Chính sách cần xác nhận | `pendingFor(reader)` theo vai, không theo phòng; SA vốn không phải xác nhận. | `policies/acknowledgement/pending-acknowledgements.listener.ts` |
| Request | SA vốn bị chặn (`ACCESS_REQUEST.SUPER_ADMIN_CANNOT_REQUEST`); thêm lý do `UNPLACED` ở `request-party.policy.ts:15-19` không đổi kết quả. | |
| Trang tổng quan, onboarding | Không đếm người chưa xếp phòng (grep `unplaced`/`starting` ở `dashboards`, `onboarding`: không có). | |
| Seed | `organization.steps.ts` không đụng SA; `seed-run.ts:126-148` chỉ cần tổ chức + SA dùng được. Test cần sửa: `seed-bootstrap.integration-spec.ts:84` (vẫn có `ADMIN`, thêm `status`), `seed-rerun.integration-spec.ts:27` (`departments: 5` vẫn đúng với `count(*)`). | |

### 1.5 Có phải đổi luật BRD không?

- `FR-8.7` (BRD dòng 1354): "Super Admin **vẫn thuộc một phòng** nhưng không gửi Request". `FR-9.8` (dòng 1406), `QĐ-87f(1)` (decisions dòng 203),
  `QĐ-67a` (dòng 253): Employee của người giữ vai Super Admin **thuộc phòng khởi đầu**.
- Với b2 và cờ chỉ seed truyền: **luật cài đặt thật không đổi** (`ops:bootstrap` vẫn xếp SA vào phòng khởi đầu). Nhưng **dữ liệu demo trái chữ `FR-8.7`**
  ("vẫn thuộc một phòng"). Hai cách hợp lệ — **Owner chốt (O-1)**:
  1. Ghi **ngoại lệ dữ liệu demo** (như ngoại lệ `lockBudgetCycle`/`markClosedSeatMonths` đã duyệt ở `docs/rules/operational-commands.md`), BRD giữ nguyên; FE
     docs nói rõ "trên dataset demo SA không có phòng; cài đặt thật SA thuộc phòng khởi đầu".
  2. Ra `QĐ` mới nới `FR-8.7` ("Super Admin có thể không thuộc phòng nào") ⟹ sửa BRD, `QĐ-67a`/`QĐ-87f(1)` và có thể bỏ yêu cầu xếp SA ở cài đặt thật (khi đó b2 thành luật chung).
- Đề xuất: (1), vì Owner nói rõ "chỉ là data seed".

---

## 2. Y2 — MF-2/MF-3 demo được **ngay trong ngày D0** (theo yêu cầu đổi)

### 2.1 Luật hiện hành (BRD 4.18, QĐ, US) liên quan

- **MF-2** `FR-2.12` (BRD 573), `BR-MF2-01…06` (BRD 1464-1469): hai nhịp chặn theo *chặn ngay* hay không (`QĐ-110b`); `BLOCK_NOW` ⟹ ngày làm việc cuối = ngày ghi,
  chặn đăng nhập ngay, SA ghi *đã nghỉ việc* được ngay; `WITH_LAST_DAY` ⟹ chặn **từ ngày sau ngày làm việc cuối**; tới mốc chặn hệ thống tự hủy Request mở
  (`QĐ-110d`); IT Admin **bấm** mở tác vụ thu hồi sau khi chặn, hạn ≤ 1 ngày làm việc sau mốc chặn (`QĐ-110c`, tham số `DEPARTURE_REVOCATION_WORKING_DAYS` = 1);
  hệ thống tự đóng hồ sơ khi đã `LEFT` + mọi tác vụ thu hồi `COMPLETED` + (1a) + (1b) (`QĐ-110e`); việc thu máy sinh lúc ghi, hạn = ngày làm việc cuối (`QĐ-116j`), không chặn đóng.
- **MF-3** `FR-2.16` (BRD 601), `BR-MF3-01…04` (BRD 1470-1473), `US-03-13` (EP-03 dòng 428+): ngày hiệu lực không trước hôm nay; tới ngày hiệu lực:
  Request trả phí còn mở ở phòng cũ bị hệ thống hủy (`BENEFICIARY_TRANSFERRED`), cam kết quyền cũ giải phóng, **ân hạn 5 ngày làm việc** (`TRANSFER_GRACE_WORKING_DAYS`,
  ngày hiệu lực là ngày 1, `QĐ-110p`), nhắc ngày 1 và 2 ngày làm việc trước khi hết (`TRANSFER_GRACE_REMINDER_WORKING_DAYS` = 2); hết ân hạn hệ thống **tự** tạo
  tác vụ thu hồi mọi quyền cũ theo account, giao IT phụ trách phòng mới (`BR-MF3-04`); người chuyển tự xin lại qua `MF-1` (bỏ chặn *đang có quyền*, không đếm GH-2,
  vẫn bị GH-1; xin đúng nguồn quyền ⟹ giữ nguyên, `QĐ-116l`).
- **`US-03-07` "Trưởng phòng mới rà soát…" đã `RETIRED`** (EP-03 dòng 312-317, thay bởi `US-03-13`); `US-03-13` AC-9: trưởng phòng mới **không** nhận việc rà soát,
  không chọn giữ/thu hồi, hệ thống không tạo Request thay. ⟹ "rà soát của trưởng phòng mới" mà Owner nhắc **không còn trong luật**. Thứ trưởng phòng mới thấy
  được: người chuyển là thành viên phòng mình (`GET /departments/{id}/employees/{employeeId}` + `…/software-rights`, `QĐ-41c(2)`), so với danh sách phần mềm
  của phòng (`GET /departments/{id}/software-list`), duyệt nhu cầu Request xin lại, và **đề xuất thêm** mục vào danh sách (`softwareProposals`, `QĐ-111c`). — O-5.

### 2.2 Job: cái gì chạy, ở đâu, lúc nào

Mọi job dưới đây là `setTimeout` trong **tiến trình API** (`src/app/app.module.ts` nạp `PersonnelModule`, `OrganizationHttpModule`; worker `src/worker/` không có chúng):
lượt đầu **5 phút sau khi API khởi động**, sau đó **mỗi 60 phút tính từ lượt trước** (không theo giờ đồng hồ). Không có cờ tắt. Trên VPS, API chạy liên tục ⟹ có job;
`scripts/ops/seed.sh` dựng lại dịch vụ khi reset nên lượt đầu thường rơi trong lúc seed chạy. Ghi chú: test tích hợp dùng `createHttpTestApp` cũng bật các job (đồng hồ thật, `unref`).

| Job (file) | Việc | Liên quan demo D0 |
| --- | --- | --- |
| `BlockMomentSweeper` (`personnel/departure-deadline/block-moment.job.ts:7-8`) → `BlockAnnouncementService.announce` → `BlockMomentEffects` | Một lần mỗi hồ sơ khi đã tới ngày bị chặn: hủy **mọi** Request mở (`ALL_OPEN`), kết thúc đăng ký máy (`DEPARTURE_BLOCKED`), audit `OFFBOARDING_CASE.ACCESS_BLOCKED`, báo SA + IT (`DEPARTURE_ACCESS_BLOCKED`); `AccountLockOverdueService` báo `ACCOUNT_LOCK_OVERDUE` khi hồ sơ `BLOCK_NOW` chưa ghi 1a tới **hết ngày ghi** | **Có** với `BLOCK_NOW` ghi hôm nay: hiệu ứng xuất hiện ở lượt kế tiếp (≤ 60′). Đăng nhập bị từ chối **ngay** (đọc `employee_access_blocks.blockedFrom`, `session.repo.ts:115-136`), không chờ job. |
| `RevocationOverdueSweeper` (`revocation-overdue.job.ts`) | `REVOCATION_OVERDUE` mỗi ngày làm việc khi hôm nay > hạn thu hồi | Không (hạn sớm nhất là ngày làm việc kế tiếp) |
| `DepartureClosureSweeper` (`departure-closure.job.ts`) | Ghi (1b) từ checklist K1 đã lưu, rồi đóng hồ sơ đủ điều kiện | **Có**, nhưng cũng được hỏi **ngay** khi tác vụ thu hồi cuối hoàn tất (listener `AFTER_WORK`); job chỉ cần khi SA ghi `LEFT` **sau** tác vụ cuối |
| `OrganizationChangeSweeper` (`organization/change-announcement/organization-change.job.ts:7-8,49`) → `TransferEffectiveListener` → `TransferSettlementService` | Báo `PLACEMENT_START` của ngày đã tới ⟹ điều chuyển `EFFECTIVE`, mở ân hạn | Chỉ cho điều chuyển ghi **trước** ngày hiệu lực. Điều chuyển ghi **cho hôm nay** settle ngay trong giao dịch ghi (`transfer-recorder.service.ts:101-119`, nguồn `RECORDED_FOR_TODAY`) — **không cần job** |
| `TransferGraceSweeper` (`transfer-grace.job.ts`) | Nhắc `TRANSFER_GRACE_ENDING` từ `grace_reminder_on`; ngày sau `grace_ends_on` mở thu hồi nguồn `TRANSFER` | Không trong D0 (sớm nhất: nhắc ngày làm việc thứ 3, thu hồi ngày sau ngày làm việc thứ 5; dù đặt tham số ân hạn = 1 thì thu hồi vẫn là ngày D0+1) |
| `DeviceReturnTaskSweeper` (`devices/return-task/device-return-task.job.ts`) | Nhắc việc thu máy quá hạn mỗi ngày làm việc | Không trong D0 |

**Seed có chờ/kích job được không?** Không có route nào kích job (đúng thiết kế). Cách seed đang chờ job khác: `ghost.decisions` thăm dò hàng chờ tối đa 9 phút
(`usage.steps.ts:161-195`, `ROUTING_WAIT_MS`) vì job định tuyến chạy lượt đầu 6 phút sau khi API khởi động. Cùng cách đó áp được cho `BlockMomentSweeper`
(lượt đầu 5′): bước chờ có giới hạn, thăm dò trạng thái Request của người bị chặn; hết giờ thì không coi là lỗi (lượt sau ≤ 60′). Đề xuất ở SPEC AC-Y2-12 (tùy chọn).

### 2.3 MF-3: vì sao "hiệu lực hôm nay" không dựng được qua API

- `transfer.policy.ts:59-66` (`dateRefusal`): `day <= periodStart` ⟹ 422 `EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD` (periodStart = ngày bắt đầu placement hiện tại).
- Mọi người seed tạo bằng `POST /employees` có `memberSince` = **ngày ghi theo đồng hồ PostgreSQL** (`employee-manual.service.ts:90-93`, `recordingInstant(tx)`),
  tức D0. Xếp phòng lần đầu không nhận ngày quá khứ (`employee-first-placement.policy.ts:15`, `DATE_INVALID`). Import nhân sự cũng ghi từ lúc ghi (`QĐ-70c`).
  ⟹ người sớm nhất điều chuyển được là **D0+1** — đúng lý do `NV-DES4` để `effectiveInDays: 1` (`demo-fixture.types.ts:535-537`) và README §11 ghi "không dựng được".
- Đồng hồ giả (`NODE_OPTIONS` nạp `Date`, D-34) **không** cứu được: `memberSince` lấy từ `now()` của PostgreSQL, không theo `Date` của Node.
- Người duy nhất có placement trước D0 là SA (cài đặt xếp từ `hireDate`), nhưng SA không là đối tượng điều chuyển trong luồng thường (`QĐ-87c`) và Y1 bỏ placement của SA.
- **Cách duy nhất:** đường hợp đồng mới `DemoAccountsApi.backdatePlacement` (qua `OrganizationApi`, chủ bảng `employee_placements` là `EmployeeRepo`) lùi
  `valid_from` của **một** người fixture 1 ngày, ghi audit `DEMO_DATASET.PLACEMENT_BACKDATED`, rồi ghi điều chuyển `effectiveOn = D0` qua `POST /department-transfers`.
  Đây là ghi vào bảng nghiệp vụ ngoài HTTP ⟹ **ngoại lệ D-44 cần Owner duyệt (O-4)** và phải ghi vào `docs/rules/operational-commands.md`.
- Nếu Owner **không** duyệt O-4: điều chuyển mới để `effectiveInDays: 1`; ngày D0 chỉ thấy `PENDING` (mục 2.5 bảng T, cột "không có O-4").

### 2.4 Chọn người — thêm mới hay thay `NV-DES4`

`NV-DES4` hiện: lời mời chưa kích hoạt (`organization.ts:72-74`, `accountStates.invited`), **có một ghế Slack nền** (`seats.ts:18-19`; README §3 chỉ ghi "không có Request nào", còn mô tả "không có quyền" trong brief là chưa đúng), thông báo N02 `LINK` (`notices.ts:18-27`), điều chuyển `DES → FIN` D0+1. `DES` và `FIN` là hai phòng **ngân sách chặt**
(`finance.ts:51-55`, `budget-targets.ts:497-514` dò base để R17/R18 dùng dự phòng, R19/R20 bị chặn). Khi điều chuyển có hiệu lực, chi phí ghế-tháng và phần
"đang chạy chưa cam kết" của quyền cũ **chuyển phòng** — một điều chuyển từ/tới `DES`/`FIN` làm đổi chỗ trống ngân sách ngay ngày đó và có thể lật kết quả kiểm
ngân sách khi trưởng phòng trình lại R17–R20 trong buổi demo.

**Chọn: giữ nguyên `NV-DES4`, thêm hai người mới, đặt ngoài hai phòng chặt:**

- **`NV-ENG6` — Đặng Minh Hải (`hai.dang@`), `EMPLOYEE`, `ENG`** (ngân sách 90 triệu, không chặt): ca `BLOCK_NOW` "chưa ai đụng".
  Ghế nền K2 Google Workspace (ứng dụng **không** có nguồn usage ⟹ không thêm dòng vào file hãng), K1 ChatGPT Plus qua Request R51 `COMPLETED` (mẫu R39),
  Request mở R52 `AWAITING_EXECUTION` (đã qua hàng chờ trưởng phòng và Người duyệt chi ⟹ **không** thêm dòng vào bộ đếm thẻ phân tích AI 8 dòng), máy mới `SV-NEW-0005`.
- **`NV-ITO1` — Hồ Thị Yến (`yen.ho@`), `EMPLOYEE`, `ITO` → `ENG`**: tài khoản kích hoạt; ghế nền K2 **Slack** (có trong danh sách phần mềm `ENG`) và **Canva**
  (không có trong danh sách `ENG` = "ngoài bộ chuẩn"); Request trả phí mở ở phòng cũ R53 Jira `WAITING_CONTROLLED` (ITO không trưởng phòng; không vào hàng chờ AI).
  Nguồn ITO không chặt; đích ENG không chặt; ENG có trưởng phòng (`NV-ENGH`) và danh sách phần mềm (`software-list.ts:10-17`).
- Lý do không thay `NV-DES4`: giữ ca "lời mời chưa kích hoạt" duy nhất của demo; không đụng ngân sách chặt; không đổi N02.

Ảnh hưởng số đếm (phải đo lại bằng seed thật): nhân viên 19 → 21, tài khoản 18 → 20 (đăng nhập được 16 → 17), xác nhận chính sách 13 → 14 (ENG6 bị chặn nên bỏ
qua), Request đơn lẻ 47 → 50 (COMPLETED +1, AWAITING_EXECUTION +1 hoặc CANCELLED +1 tùy job, CANCELLED +1 do điều chuyển nếu O-4), ghế nền GWS 4 → 5, Slack 4 → 5,
Canva 2 → 3 (giữ cột "Mua" bằng cách giảm `freeAfterBaseline`), máy 9 → 10, việc thu máy mở +1, ITO Y+1 `fromBaselineSeats` 70.560.000 → 76.200.000
(+ (220.000 + 250.000) × 12), trạng thái ghế MF-5 (`NO_DATA`/`EXCLUDED` +4) và có thể `G2` 3 → 5 (ghế của người nghỉ). — O-6.

### 2.5 Bảng theo ca: ngày D0 thấy gì / sau job hoặc qua ngày thấy gì / ai làm gì (tài khoản)

Mật khẩu: SA `SEED_SUPER_ADMIN_PASSWORD`; còn lại `SEED_DEMO_ACCOUNT_PASSWORD`. Email `@saoviet.example`.

**Ca M1 — `NV-ENG6` nghỉ đột ngột `BLOCK_NOW` (mới, chưa ai xử lý)**

| Thời điểm | Thấy gì | Ai thao tác để demo |
| --- | --- | --- |
| Ngay khi seed xong (D0) | Hồ sơ nghỉ việc `accessBlockMode = BLOCK_NOW`, `lastWorkingDay = D0`; `hai.dang@` **không đăng nhập được**; `GET /offboarding-cases/{id}/rights` liệt kê GWS (K2) và ChatGPT Plus (K1) với `revocation = null`; hạn thu hồi = ngày làm việc kế tiếp; việc thu máy `SV-NEW-0005` mở, hạn D0; R51 `COMPLETED`; R52 `AWAITING_EXECUTION` (nếu job chặn chưa chạy). | — |
| Sau lượt `BlockMomentSweeper` (≤ 5′ sau khi API khởi động, nếu không ≤ 60′) | R52 `CANCELLED` (`BENEFICIARY_LEFT`, tác nhân hệ thống); đăng ký máy kết thúc; audit `OFFBOARDING_CASE.ACCESS_BLOCKED`; SA + IT nhận `DEPARTURE_ACCESS_BLOCKED`. | (Nếu muốn demo tay trước job: IT Admin `quan.ly@` đóng R52 bằng `POST /access-requests/{id}/cancellation` `BENEFICIARY_LEFT`, như R48–R50.) |
| D0, trong buổi demo | (1a) khóa tài khoản + 2 tác vụ thu hồi `QUEUED`; hoàn tất K2 ⟹ seat về kho; hoàn tất K1 với checklist tick `MAILBOX_LOCKED` ⟹ hệ thống tự ghi (1b); SA ghi *đã nghỉ việc*; IT nhận máy ⟹ **hồ sơ tự đóng** khi tác vụ cuối hoàn tất (nếu `LEFT` ghi trước đó). | IT Admin `quan.ly@` (IT phụ trách ENG): `POST /offboarding-cases/{id}/revocations` kèm `accountLock`, làm từng tác vụ, nhận máy. SA `system.admin@`: `POST /offboarding-cases/{id}/departure` — **ghi trước tác vụ cuối** để đóng ngay, không phải chờ `DepartureClosureSweeper`. |
| Chỉ thấy qua ngày | `ACCOUNT_LOCK_OVERDUE` (nếu IT chưa ghi 1a tới hết D0); `REVOCATION_OVERDUE` (từ ngày sau hạn); nhắc thu máy quá hạn. | — |

**Ca M2 — `NV-ENG4` (có sẵn, `BLOCK_NOW`, IT đã khóa 1a và mở 3 tác vụ, 3 Request đã `CANCELLED`)**: D0 demo được nửa sau: IT `quan.ly@` hoàn tất 3 tác vụ (Figma,
GitHub, ChatGPT Plus K1 có checklist), nhận máy `LAP-26-0004`; SA ghi `LEFT` ⟹ tự đóng. Không đổi gì trong seed.

**Ca M3 — `NV-DES3`, `NV-FIN2`, `NV-ITA3` (có sẵn, `WITH_LAST_DAY` +3/+10 ngày làm việc)**: D0 thấy `HANDING_OVER`, banner `GET /me/departure-notice` khi người đó đăng nhập
(`hoa.truong@`, `thao.duong@`, `tu.kim@`), quyền sẽ thu hồi (chưa có tác vụ), hạn thu hồi, Request còn mở (chưa bị hủy). **Bàn giao IT demo được ngay D0:** SA gọi
`POST /offboarding-cases/{id}/it-admin-handover` (ITA3 → ITA1; `it-handover.controller.ts`, chỉ `SUPER_ADMIN`) — không cần tới mốc. IT **không** mở thu hồi được trước mốc chặn.
Mốc chặn, hủy Request, tác vụ: chỉ sau ngày làm việc cuối.

**Không thêm ca `WITH_LAST_DAY` ngày cuối = D0** (luật cho phép: `offboarding.policy.ts:44-56` chỉ cấm ngày quá khứ): hôm nay chỉ thấy đúng những gì M3 đã cho thấy,
SA ghi được `LEFT` ngay; mọi hiệu ứng chặn bắt đầu 00:00 D0+1 (+ job ≤ 60′). Giá trị demo trong ngày ≈ 0 so với M1 + M3.

**Ca T — `NV-ITO1` điều chuyển `ITO → ENG`**

| Thời điểm | Có O-4 (lùi placement 1 ngày, `effectiveOn = D0`) | Không có O-4 (`effectiveOn = D0+1`) |
| --- | --- | --- |
| Ngay khi seed xong (D0) | Điều chuyển `EFFECTIVE`, `phase = IN_GRACE`, `grace.endsOn` = ngày làm việc thứ 5 tính D0 là ngày 1 (nếu D0 là ngày làm việc), `reminderOn` = 2 ngày làm việc trước đó; R53 `CANCELLED` (`BENEFICIARY_TRANSFERRED`, hệ thống) ngay lúc ghi; cam kết quyền cũ giải phóng; `yen.ho@` đăng nhập: `GET /me` phòng `ENG`, `GET /me/department-transfer` liệt kê Slack, Canva còn giữ tới `endsOn`; thông báo `TRANSFER_GRACE_STARTED` tới người chuyển, trưởng phòng mới `NV-ENGH`, IT hai phòng (`NV-ITA3`, `NV-ITA1`); `ITO` không trưởng phòng nên không ai ở phòng cũ nhận vai trưởng. | Điều chuyển `PENDING`, `grace = null`; `GET /me/department-transfer` của `yen.ho@` trả `null` (`my-transfer.service.ts:14-17` chỉ trả khi đang ân hạn); SA xem chi tiết; R53 vẫn `WAITING_CONTROLLED`. |
| D0, trong buổi demo | `yen.ho@` gửi Request Slack ở ENG (đúng nguồn quyền ⟹ duyệt xong giữ nguyên ghế) và Canva (ngoài danh sách ENG); `cuong.le@` (`NV-ENGH`) thấy thành viên mới + quyền đang giữ, so với danh sách phần mềm ENG, duyệt nhu cầu; có thể đề xuất thêm Canva vào danh sách (IT `quan.ly@` chấp nhận/từ chối). | Chỉ xem bản ghi `PENDING` và thông báo lúc ghi. |
| Sau job / qua ngày | Nhắc `TRANSFER_GRACE_ENDING` (ngày làm việc thứ 3); ngày sau `endsOn`: `TransferGraceSweeper` mở tác vụ thu hồi nguồn `TRANSFER` cho quyền cũ chưa được cấp lại, giao `NV-ITA1`; đóng khi xong. | D0+1 sau `OrganizationChangeSweeper` (≤ 60′ sau 00:00, hoặc 5′ sau khi API khởi động): như cột trái từ "IN_GRACE"; R53 `CANCELLED` lúc đó. |

**Ca T0 — `NV-DES4` (có sẵn)**: D0 `PENDING`; D0+1 sau `OrganizationChangeSweeper`: `IN_GRACE` với ghế Slack; tài khoản chưa kích hoạt nên không xem được
`/me/department-transfer`. Giữ nguyên (sửa câu chữ README về ghế Slack).

### 2.6 Lịch ngày làm việc

Hàm hệ thống: `src/core/working-days.ts` (`addWorkingDays`, `nthWorkingDayFrom`, `isWorkingDay`; thứ Bảy, Chủ nhật và mọi ngày trong `nonWorkingDates`).
Seed hiện gọi `addWorkingDays(ctx.today, days, new Set())` (`personnel.steps.ts:46-58`) — **bỏ qua ngày nghỉ** đã khai trong hệ thống (`GET /non-working-dates`,
`operating-parameters.controller.ts:213`). Cài đặt mới không khai ngày nghỉ nên hôm nay không lệch, nhưng nên đọc qua API để `NV-DES3`/`NV-ITA3`/`NV-FIN2` luôn khớp
hạn BE tính (AC-Y2-11, việc nhỏ).

---

## 3. Rủi ro chính

| # | Rủi ro | Mức | Giảm thiểu |
| --- | --- | --- | --- |
| R1 | Cờ `superAdminUnplaced` lọt vào `ops:bootstrap` của khách thật | Cao nếu xảy ra | Không thêm vào `bootstrap.arguments.ts`; test `bootstrap.arguments.spec.ts` khẳng định cờ không có; JSDoc ghi "chỉ seed" |
| R2 | SA tự xếp phòng cho mình qua `POST /employees/{id}/first-placements` (lỗ hổng `QĐ-87c` có sẵn, nay lộ trên demo) | Trung bình | O-3: thêm `assertNotSelf` (1 dòng, `employee.policy.ts:24` có sẵn) + test; tối thiểu FE ẩn nút trên hồ sơ của chính mình |
| R3 | Request R52 do job đóng ở thời điểm không cố định ⟹ `--continue` báo `conflict`, số đếm tích hợp dao động | Cao (làm vỡ AC exit 2) | Cờ mới `closedBySystem` trên kịch bản: `CANCELLED` đúng nguyên nhân = `present`; test đếm chấp nhận hai trạng thái của R52 |
| R4 | Ngoại lệ lùi placement (O-4) làm lệch chi phí ghế-tháng mà `budget-targets.ts` giả định "xếp từ hôm nay" (`:79-82`) ⟹ đèn/base ITO lệch | Thấp (ITO không chặt, chỉ lùi 1 ngày) | `DemoPerson.placedDaysAgo` và `spentThrough` dùng ngày bắt đầu placement; spec với 4 ngày giả như D-19 |
| R5 | Thêm người/ghế làm đổi số MF-5 (`G2`, trạng thái ghế), số tài khoản, số xác nhận | Trung bình | Đo bằng seed thật, sửa README §8 và `EXPECTED_COUNTS` một lần, không nới kiểm tra khác |
| R6 | `policy-ack` và mọi chỗ đọc `fixture.abruptDeparture` chỉ biết **một** người bị chặn ⟹ đăng nhập ENG6 bị từ chối, bước lỗi | Cao | Hàm chung `blockedToday(fixture)` (mọi `OFFBOARDING` không ngày cuối); dùng ở `policy-ack.steps.ts:35-38` và `seed-steps.ts:66-83`; R51/R52 `readAs: 'NV-ENGH'` |
| R7 | `US-03-07` đã bỏ; demo "rà soát trưởng phòng mới" dễ bị hiểu là chức năng còn | Thấp | O-5 + câu FE docs nói rõ |
| R8 | Lượt đầu `BlockMomentSweeper` đã qua trước khi ghi ENG6 ⟹ hiệu ứng chặn chờ tới 60′ | Thấp | Bước chờ có giới hạn (AC-Y2-12) hoặc nói rõ trong README; IT đóng tay được |
