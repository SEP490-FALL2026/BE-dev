# REVIEW-SPEC (Opus, độc lập) — seed `shared-demo-v5`: SA không phòng + MF-2/MF-3 trong ngày D0

Ngày 02/12/2026. Người review không phải tác giả. Chỉ đọc tĩnh worktree `D:/FPT/FALL2026/Code/seed-notax` (HEAD `d28cdca42`, khác `46d6eae5f` mà AUDIT ghi:
agent thuế đã commit thêm; các file thuế/catalog của agent đó bỏ qua). Không sửa repo, không chạy test/DB/seed.

Skill đã đọc/dùng:
- `agent-skills:code-review-and-quality` (quy trình review năm trục; dùng để xếp mức Blocking/Required/Optional).
- `superpowers:verification-before-completion` (mọi kết luận dưới đây có `file:line` đã mở; không khẳng định "chạy được" vì không chạy gì).
- Không có skill "review SPEC" riêng: dùng code-review-and-quality cho tài liệu SPEC/PLAN (mapping gần nhất).

Phạm vi: `AUDIT.md`, `SPEC.md` (mục "8. Owner đã chốt" coi là đúng), `PLAN.md`, `API-DOCS-CHANGES.md`.

---

## Kết luận

**Chưa giao code được.** Có 5 lỗi chặn: hai lỗi do hiểu sai hành vi BE (mã nguyên nhân hủy; `BLOCK_NOW` ghi xong là `LEFT` ngay), một lỗi kiến trúc của
đường lùi placement (đặt trên `OrganizationApi`, lọt vào đồ thị API), một lỗi idempotent của bước `org.placement-history` (`--continue` cùng ngày sau điều
chuyển và ngày D0+1 đều ra conflict), và vòng seed thật T11 thiếu Redis/MinIO riêng nên API không khởi động được hoặc ghi vào kho của Owner. Phần lớn chỉ cần
sửa chữ trong SPEC/PLAN/API-DOCS; riêng T7 phải thiết kế lại. Sửa xong B1–B5 và các mục Required thì giao được, không cần một vòng audit mới.

Những khẳng định quan trọng của AUDIT mà tôi đã xác minh **đúng**:
- `installation.api.ts:106-132` luôn tạo phòng `starting` rồi `createEmployeeWithPlacement({ departmentId: department.id })`; `employee.repo.ts:143-151` chỉ ghi
  placement khi `departmentId !== null` ⟹ cờ b2 làm SA `unplaced` thật (`findProfile` `employee.repo.ts:579-605`: `department: null`, `unplaced: true`).
- `inspection-facts.policy.ts:17-23` + `seedStateOf` `:41-54`: chỉ đếm audit, không kiểm placement của SA ⟹ vẫn `INSTALLED`. `problemsOf` (`:110-127`) cũng không.
- `bootstrap.arguments.ts:94-112` dựng `input` tường minh từ `parseArgs({ strict: true })` ⟹ `ops:bootstrap` không tự sinh khóa mới.
- `transfer.policy.ts:61-66`: `day <= periodStart` ⟹ `EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`.
- `transfer-recorder.service.ts:116`: `effectiveOn <= today` ⟹ `settleOne(..., 'RECORDED_FOR_TODAY')` trong cùng giao dịch ⟹ `TransferGraceService.open`
  (`transfer-grace.service.ts:35-90`) mở ân hạn và hủy Request trả phí của phòng cũ ngay.
- `block-moment.job.ts:7-8`: lượt đầu 5′ sau khi API khởi động, sau đó 60′.
- `employee-first-placement.service.ts:33-38` chỉ gọi `assertMayEnterEmployees`; `employee.policy.ts:22-25` có sẵn `assertMayCorrectEmployee` ném
  `EmployeeSelfChangeForbiddenError`, map 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN` (`employee.http-errors.ts:42`).
- Các chỗ đọc `abruptDeparture`: `seed-steps.ts:72`, `organization.steps.ts:136`, `policy-ack.steps.ts:37`, `personnel.steps.ts:116,128` — đủ.
- Trigger `employee_placements_keep_history` (`20261118120000_first_placement_correction/migration.sql`) chỉ cấm đổi `valid_from` khi placement đã có
  `PLACEMENT_START`; placement đầu tiên không bao giờ được báo (`announcement.repo.ts:48-56` chỉ lấy placement có placement trước) ⟹ UPDATE `valid_from` của
  placement đầu là hợp lệ ở DB; CHECK `valid_to > valid_from` và EXCLUDE chống chồng lấn vẫn giữ sau điều chuyển `[D0−1, D0)` + `[D0, ∞)`.
- `departments.controller.ts:310-333` + `department.service.ts:205-245`: ngừng dùng chỉ chặn khi còn thành viên/tài khoản dịch vụ/việc mở; body `{}`
  (`deactivateDepartmentBodySchema`, `department.dto.ts:38-39`); cảnh báo chỉ lấy phòng ACTIVE (`department-query.service.ts:171-215`).

---

## Blocking

### B1. Sai mã nguyên nhân hủy của hệ thống ⟹ `--continue` ra conflict (exit 4) sau khi job đóng R52 / ngay sau khi điều chuyển đóng R53

- **Chỗ:** SPEC AC-Y2-1 (`closedBySystem?: 'BENEFICIARY_LEFT' | 'BENEFICIARY_TRANSFERRED'`), AC-Y2-4, AC-Y2-5, AC-Y2-7, AC-Y2-9; PLAN T1, T8, T9; API-DOCS §2
  (dòng `NV-ITO1`), §3 dòng 93, mục 3a; AUDIT §2.5.
- **Bằng chứng:** hệ thống hủy với `SYSTEM_BENEFICIARY_LEFT` / `SYSTEM_BENEFICIARY_TRANSFERRED`, không phải `BENEFICIARY_*`:
  `beneficiary-gone-scope.policy.ts:94-97` (`goneCauseOf`), `group-request.types.ts:33,54-58`, `access-request.dto.ts:347-361`
  (`request.cancellation.cause`, chú thích nói rõ). `BENEFICIARY_LEFT` là nguyên nhân IT Admin tự đóng (R48–R50).
- **Hệ quả:** T1 làm đúng như SPEC thì R52/R53 đã `CANCELLED` với `SYSTEM_*` rơi vào nhánh "nguyên nhân khác ⟹ conflict" ⟹ AC-Y2-13 hỏng chắc chắn với R53
  (đóng ngay trong giao dịch ghi điều chuyển).
- **Sửa:** kiểu `closedBySystem?: 'SYSTEM_BENEFICIARY_LEFT' | 'SYSTEM_BENEFICIARY_TRANSFERRED'`; đọc `request.cancellation.cause`; spec cạnh `request.steps.ts`
  dùng đúng hai giá trị này. Sửa mọi chỗ FE docs (`CANCELLED` do `SYSTEM_BENEFICIARY_TRANSFERRED`/`SYSTEM_BENEFICIARY_LEFT`).

### B2. `BLOCK_NOW` với ngày cuối = hôm nay đã là `LEFT` ngay lúc ghi — bước demo "SA ghi đã nghỉ việc" bị 409

- **Chỗ:** SPEC AC-Y2-5, AC-Y2-6; PLAN T11 bước 5 ("SA ghi `LEFT`"); AUDIT §2.1 ("SA ghi đã nghỉ việc được ngay"), §2.5 ca M1 và M2; API-DOCS 3a dòng `NV-ENG6`
  và `NV-ENG4` ("SA ghi *đã nghỉ việc* trước tác vụ cuối ⟹ tự đóng").
- **Bằng chứng:** `offboarding.policy.ts:254-260` `leavesAtOnce` = `BLOCK_NOW && lastWorkingDay <= today` (spec `offboarding-access-block.policy.spec.ts:28-29`);
  `offboarding-case-writer.service.ts:105` chèn hồ sơ trạng thái `LEFT`, `:217` gọi `leaveInTx(..., 'RECORDING')` (`offboarding-left.service.ts:54-92`:
  `markEmployeeLeft`, audit `OFFBOARDING_CASE.LEFT`). `personnel.steps.ts:52` luôn gửi `lastWorkingDay = ctx.today` cho `BLOCK_NOW`.
  `POST /offboarding-cases/{id}/departure` (`markLeft`, `offboarding-left.service.ts:39-52`) bị `markLeftRefusal` (`offboarding.policy.ts:240-250`,
  `notHandingOverRefusal`) từ chối khi không còn `HANDING_OVER`.
- **Hệ quả:** AC-Y2-6 có một bước chắc chắn trả 409; tài liệu FE dạy FE một thao tác không có; ca ENG4 cũng đã `LEFT` (mô tả cũ của AUDIT về ENG4 sai).
- **Sửa:** AC-Y2-5 thêm `state = LEFT` (hồ sơ ENG6), `employee.workState = LEFT`. AC-Y2-6 bỏ bước SA; luồng D0 = IT `quan.ly@`
  `POST /offboarding-cases/{id}/revocations` kèm `accountLock` ⟹ 2 tác vụ `QUEUED` ⟹ hoàn tất K2 và K1 (tick `MAILBOX_LOCKED`) ⟹ hồ sơ `CLOSED` ngay khi tác vụ
  cuối xong (đã `LEFT` từ lúc ghi). Sửa AUDIT §2.1/§2.5 và API-DOCS 3a cho cả ENG4, ENG6 (cột "Thao tác demo" chỉ còn IT; SA chỉ xem).

### B3. `backdateDemoPlacement` trên `OrganizationApi` phá quy tắc 3 (hợp đồng seed lọt vào đồ thị API/worker)

- **Chỗ:** SPEC AC-Y2-8 ("qua phương thức mới của `OrganizationApi`"); PLAN T7 (`organization.api.ts` + `employee.repo.ts`).
- **Bằng chứng:** `OrganizationApi` là facade mọi module của API dùng. Mẫu đã duyệt cho D-44 là module facade **chỉ seed nạp**:
  `budgets/budgets-local-seed-facade.module.ts` + `public/local-demo-budget-cycle.api.ts` (JSDoc dòng 7: "declared only in `BudgetsLocalSeedFacadeModule` and
  loaded by the seed graph"), `identity-access-local-seed-facade.module.ts`; nạp ở `installation/seed/seed-cli.module.ts:6-8,26-28`. Gate khóa mẫu này:
  `test/gates/module-graph.gate-spec.ts:160-162` (danh sách export được phép), `:630-655` (AppModule/WorkerModule không được chứa các module này),
  `:772-796` (chỉ `SeedCliModule` chứa); `test/gates/operational-commands.gate-spec.ts:33-47` (`COMMAND_ONLY_FILES`). `docs/rules/operational-commands.md:52-54`
  ghi đúng tên `LocalDemoBudgetCycleApi`. Đặt hàm trên `OrganizationApi` thì mọi module API gọi được hàm sửa lịch sử placement, và không gate nào bắt.
- **Sửa (T7 thiết kế lại):**
  - `src/modules/organization/organization-local-seed-facade.module.ts` + `src/modules/organization/public/local-demo-placement.api.ts`
    (`LocalDemoPlacementApi.backdateFirstPlacement(tx, employeeId, newValidFrom)` gọi `EmployeeRepo`), chỉ import ở `seed-cli.module.ts`.
  - `DemoAccountsApi.backdatePlacement(organizationId, employeeCode, days, attribution)` theo đúng khuôn `lockBudgetCycle` (`demo-accounts.api.ts:54-75`):
    một giao dịch ngắn, audit `actorKind OPERATOR`, `before`/`after` = `validFrom` cũ/mới.
  - Cập nhật cả hai gate (`module-graph.gate-spec.ts` ba chỗ trên; `operational-commands.gate-spec.ts` `COMMAND_ONLY_FILES`), catalog audit
    (`audit-action-catalog-core.types.ts`, module `installation`, `resourceTypes` đúng loại đã ghi), `docs/rules/operational-commands.md:52-54` thêm
    `LocalDemoPlacementApi` vào câu D-44 hiện có (không tạo đoạn ngoại lệ mới rời rạc).
  - Checkpoint 3 thêm `pnpm test:gates` (chạy trên CI theo quy trình) và `pnpm arch:check`.

### B4. `org.placement-history` không idempotent: `--continue` cùng ngày sau điều chuyển và ngày D0+1 đều conflict

- **Chỗ:** SPEC AC-Y2-8 ("chỉ nhận người có đúng một placement, `validFrom = today` …; lần hai cùng tham số không ghi gì"); PLAN T7 (bước seed gọi
  `backdatePlacement` mỗi lượt).
- **Bằng chứng:** sau lượt 1, điều chuyển `ITO → ENG` hiệu lực D0 đóng placement đầu và mở placement thứ hai (`organization-history.api.ts:63-76`
  `scheduleStructureChange`) ⟹ ITO1 có **2** placement. Lượt `--continue` cùng ngày: điều kiện "đúng một placement" sai ⟹ hàm từ chối ⟹ bước `conflict` ⟹
  exit 4 (`seed-runner.ts:59-63`). Ngày D0+1: `today − 1 = D0` ≠ `valid_from` thật `D0 − 1`, cũng sai. Đây đúng loại lỗi mà `organization.steps.ts:138-140`
  đã cảnh báo ("Compare with the event's stored date, never a fresh relative date").
- **Sửa:** thứ tự kiểm trong bước seed: (1) đã có audit `DEMO_DATASET.PLACEMENT_BACKDATED` cho `resourceId` = hồ sơ này (đọc qua `GET /audit-events?action=…`
  như `seed-run.ts:192`, hoặc qua `DemoAccountsApi`) ⟹ `present`, không tính lại ngày; (2) `plan` ⟹ `planned`; (3) mới gọi hợp đồng. Hợp đồng giữ kiểm "đúng một
  placement, `validFrom = today`, chưa có `PLACEMENT_START`" cho lần ghi duy nhất. Spec cạnh `organization.steps.ts`: ba ca (đã có audit + 2 placement ⟹ present;
  D0+1 ⟹ present; chưa có ⟹ done). Thêm vào AC-Y2-13 một câu: chạy lại ngày D0+1 không có bước nào `done`/`conflict` (kiểm bằng spec có `ctx.today` giả,
  vì T11 không mô phỏng qua ngày).

### B5. Vòng seed thật T11 thiếu Redis và MinIO riêng ⟹ API không khởi động, hoặc ghi vào kho file của Owner

- **Chỗ:** PLAN T11 bước 1–2 (Redis chỉ "nếu env đòi", không nhắc object storage).
- **Bằng chứng:** `redis.config.ts:47-60`: ngoài `NODE_ENV=test`, `RATE_LIMIT_STORE` mặc định `redis`, `BACKGROUND_JOBS_TRANSPORT` mặc định `bullmq`, `REDIS_HOST`
  không có mặc định. `object-storage.config.ts:14-38`: ngoài `test`, `OBJECT_STORAGE_ACCESS_KEY_ID`/`SECRET` bắt buộc, `OBJECT_STORAGE_ENDPOINT` mặc định
  `http://localhost:9000`, bucket mặc định `software-license-files` ⟹ nếu điền khóa MinIO của Owner thì seed ghi file BM-10/hợp đồng/hóa đơn vào bucket của Owner.
  `docs/guides/seed.md:239`: "dùng bản sao DB, đồng hồ ứng dụng và **Redis riêng**".
- **Sửa:** T11 bắt buộc ba container, đăng ký dọn trước khi tạo (quy tắc 8, `operational-commands.md:36-41`):
  `slm-seed-sa-mf23-db` `127.0.0.1:55433`, `slm-seed-sa-mf23-redis` `127.0.0.1:56380`, `slm-seed-sa-mf23-minio` `127.0.0.1:59000` (+ tạo bucket nếu app không tự
  tạo — kiểm ở `src/infrastructure/object-storage/` trước khi chạy). `.env.seed.local` tạm: `REDIS_HOST=127.0.0.1`, `REDIS_PORT=56380`,
  `REDIS_KEY_PREFIX=seed-sa-mf23`, `OBJECT_STORAGE_ENDPOINT=http://127.0.0.1:59000`, khóa MinIO tạm tự sinh. Kiểm kê cuối: `docker ps -a --filter name=slm-seed-sa-mf23`
  rỗng, `.env.seed.local` đã xóa.

---

## Required

### R1. `personnel.events` phải chờ cả R53 (không chỉ Request của người `BLOCK_NOW`)
- **Chỗ:** SPEC AC-Y2-2; PLAN T2.
- **Bằng chứng:** `seed-runner.ts:10-31` chạy theo thứ tự danh sách, một bước chỉ chờ `needs` khai báo; `personnel.events` chỉ cần
  `catalog.baseline-close`, `org.accounts`, `org.it-admins` (`personnel.steps.ts:100-107`). Nếu `requests.R53` conflict ở lượt 1, điều chuyển vẫn được ghi; lượt sau R53
  được gửi ở phòng `ENG` (sai kịch bản, không bao giờ `CANCELLED`).
- **Sửa:** `needs` của `personnel.events` = mọi bước Request (không phase 2) có `closedBySystem`, cộng mọi Request của người `BLOCK_NOW` trong `personnel`.
  Spec trong `seed-steps.spec.ts`.

### R2. Placement lùi ngày có trước ngày hiệu lực của phòng `ITO`
- **Chỗ:** SPEC AC-Y2-8; AUDIT §2.3 (không nhắc).
- **Bằng chứng:** seed tạo `ITO` trong ngày D0 (`organization.steps.ts:51-55`) ⟹ `effective_from = today` (`department.service.ts:86-99`). Migration
  `20261108530000_department_effective_from/migration.sql:1-2` ghi bất biến "no dated row predates the department". Lùi `NV-ITO1` về D0−1 tạo placement ITO
  trước ngày ITO tồn tại. DB không chặn, nhưng là lịch sử mâu thuẫn.
- **Sửa:** Owner/điều phối chọn một, ghi D-xx: (a) hợp đồng lùi luôn `effective_from` của phòng của placement cùng số ngày (một UPDATE thêm, cùng audit), hoặc
  (b) chấp nhận và ghi rõ trong `operational-commands.md` + README, kèm kiểm rằng không đường đọc nào so placement với `effective_from` (tối thiểu
  `transfer.policy.ts` `notYetEffectiveRefusal` chỉ xét phòng đích). Hợp đồng phải kiểm đúng điều kiện đã chọn.

### R3. Sửa `budget-targets.ts` trong T7 chưa có căn cứ, và bỏ sót tác động thật của điều chuyển
- **Chỗ:** PLAN T7 (`held.from = max(granted, today − placedDaysAgo)`); AUDIT R4.
- **Bằng chứng:** `spentThrough` chỉ cộng tới tháng đã đóng (`budget-targets.ts:239-252`, `lastClosedMonth`); `markClosedSeatMonths` đánh dấu các tháng đóng với
  `rows = 0` (`local-demo-budget-cycle.api.ts:31-56`, `operational-commands.md:52-54`). Lùi 1 ngày chỉ chạm tháng đã đóng khi D0 là ngày 1 của tháng. Ngược lại,
  sau điều chuyển D0 ghế Slack/Canva của ITO1 tính cho `ENG` từ D0, nhưng `spentThrough`/`seatRunningUncommitted` lấy phòng theo `holder.department` của fixture
  (`budget-targets.ts:78,98-101`) ⟹ vẫn tính cho `ITO`.
- **Sửa:** T7 chỉ sửa `budget-targets.ts` sau khi chứng minh từ `seat-month.policy.ts` + `markClosedSeatMonths` rằng số BE thật đổi; nếu không đổi thì bỏ.
  Thêm vào T11 kiểm đèn `ITO` (`light: 'GREEN'`, `finance.ts:55`) và hai điều chỉnh ngân sách `ENG` (`budgetAdjustments`) sau seed; lệch ⟹ dừng, báo điều phối.

### R4. Dọn SPEC/PLAN theo O-7 và trạng thái đã chốt
- SPEC AC-Y2-12 vẫn "(tùy chọn, mặc định làm)" ⟹ xóa (O-7 = không chờ). SPEC đầu tài liệu vẫn "chờ Owner chốt"; mục 7 còn cột "Đề xuất" cũ (O-7 "kèm bước chờ");
  hai tiêu đề "## 8". PLAN còn T10, đồ thị phụ thuộc có `T10`, câu "Số task: 14 (… T10 ← O-7)", bảng rủi ro dòng cuối "T10 chờ có giới hạn". Sửa thành 13 task,
  ghi "T10 bỏ theo O-7".
- PLAN đầu "Chỉ bắt đầu sau khi Owner chốt" và các nhánh "O-x = không" ⟹ bỏ nhánh đã loại (O-1…O-4 đều "có") để agent code không làm nhầm.
- SPEC §3 "OpenAPI … ở đây không" mâu thuẫn T6 (đổi mô tả 403) ⟹ sửa: T6 chạy `pnpm openapi:export`.

### R5. Super Admin không phòng đổi kết quả của các route "phần mềm xin được": 200 ⟹ 409
- **Chỗ:** AUDIT §1.4 (thiếu), API-DOCS §0 (thiếu).
- **Bằng chứng:** `requestable-software.service.ts:127-132`: không có đơn vị sở hữu ⟹ `RequestableSoftwareNoDepartmentError` ⟹ 409
  `REQUESTABLE_SOFTWARE.NO_DEPARTMENT` (`requestable-software.http-errors.ts:24-26`); bốn route `@AuthenticatedOnly()` (`requestable-software.controller.ts:56-120`:
  `requestableApplicationList/Get`, `requestablePlanList/Get`). Trước đây SA thuộc `ADMIN` (không Cost Center) nên được 200. `GET` danh sách phần mềm của phòng mình
  trả `departmentId: null` + trang rỗng (`department-software-query.service.ts:41-49`). Không chỗ nào ra 500: `PrincipalContext` không có phòng
  (`identity-access.types.ts:41-53`), `/me` (`me.service.ts:53-77`), người nhận thông báo theo vai (`app-user.repo.ts:322-334`), cảnh báo phòng, IT coverage,
  dashboards, AI, audit không đọc phòng của người gọi (đã grep `getOwningUnits|getEmployeePlacement|workDepartmentsOf|getEmployeeProfile` theo `actor`).
- **Sửa:** thêm dòng vào bảng AUDIT §1.4 và API-DOCS §0: "SA gọi `requestableApplicationList`… ⟹ 409 `REQUESTABLE_SOFTWARE.NO_DEPARTMENT`; FE không mở màn xin phần mềm
  cho SA". Thêm `GET /onboarding` (nếu FE hiển thị): `activeDepartments` 5 ⟹ 4, `ADMIN` rời danh sách "phòng chưa có Cost Center" (`cost-center.repo.ts:80` lọc ACTIVE).

### R6. API-DOCS: tên operationId và mô tả job sai
- `offboardingRevocationsOpen` ⟹ `offboardingCaseOpenRevocations`; `offboardingItAdminHandover` ⟹ `offboardingCaseItAdminHandover`
  (`it-handover.controller.ts:69-70`); `departmentMemberSoftwareRights` ⟹ `departmentMemberSoftwareRightList` (`department-member.controller.ts:78`). Các tên còn lại
  (`offboardingCaseRightList`, `meDepartureNoticeGet`, `meDepartmentTransferGet`, `departmentSoftwareList`, `meGet`, `employeeList`, `employeeFirstPlacement`,
  `departmentList`, `departmentWarningList`) có thật.
- Câu "lượt đầu 5 phút sau khi API khởi động" phải nói rõ: wrapper local dừng API khi seed xong (`seed-local.mjs:120-121,145-147` `runner.close()`), nên trên máy
  local R52 chỉ đóng ≤ 5′ sau khi **khởi động lại** API; trên VPS API chạy liên tục ⟹ ≤ 60′.
- Máy: SPEC dùng hostname `SV-NEW-0005`, API-DOCS dùng mã tài sản `LAP-26-0005` — để `‹đo›` cả hai, không đoán số thứ tự.
- Ca `NV-ITO1`: `memberSince` sẽ là D0−1 (do lùi placement) — ghi một câu cho FE để không bị hỏi "vào phòng hôm qua".

### R7. T11 phải ép được trạng thái "R52 đã `CANCELLED`" trước lượt 2, và tách worktree
- **Bằng chứng:** wrapper khởi động API ngay trước `apply` và tắt khi xong (`seed-local.mjs:120-147`); lượt `--continue` ngắn (< 5′) nên `BlockMomentSweeper` có thể không
  chạy. Lượt 1 có thể đã kịp đóng R52 (bước `ghost.decisions` chờ tới 9′, `usage.steps.ts:162`), có thể không. "Ghi phút kể từ API ready" không đo được khi wrapper sở hữu API.
- **Sửa:** sau lượt 1 đọc trạng thái R52 (psql chỉ đọc). Nếu chưa `CANCELLED`: chạy riêng `node dist/main` với `DOTENV_CONFIG_PATH=.env.seed.local` ≥ 6′, xác nhận
  `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT`, tắt API (wrapper từ chối khi cổng còn trả lời, `seed-local.mjs:73-75`), rồi mới `pnpm seed:local -- --continue` ⟹ exit 2.
  Ghi cả hai nhánh vào `PROGRESS.md`.
- Agent code làm trong worktree riêng (`git worktree add … -b fix/seed-v5-sa-mf23 fix/seed-v5-no-tax` sau khi nhánh thuế commit xong): agent thuế đang sửa trong
  `seed-notax` (README catalog/finance đang `M`), `pnpm build` của wrapper sẽ đóng gói cả thay đổi dở dang của họ, và T8/T9 sửa `catalog.ts` trùng vùng của họ.

### R8. Ghi rõ "phải reset", không `--continue` trên DB đã seed v5 cũ
- **Bằng chứng:** trên DB v5 cũ SA còn trong `ADMIN` ⟹ `org.retire-starting-department` gặp 409 `DEPARTMENT.IN_USE` (`department.service.ts:219-229`) ⟹ conflict;
  `superAdminUnplaced` chỉ có tác dụng lúc cài đặt.
- **Sửa:** SPEC §6 và README fixture: dữ liệu mới chỉ có sau `seed:reset` / `seed.sh` reset; bước ngừng `ADMIN` trả `conflict` với nhãn
  "ADMIN còn thành viên (DB seed trước 02/12): reset" thay vì chi tiết chung.

### R9. O-4 "chỉ cho NV-ITO1" phải thành kiểm được
- **Sửa:** hợp đồng chỉ nhận `days === 1`; spec fixture khẳng định đúng một `DemoPerson` có `placedDaysAgo` và đó là `NV-ITO1`. Hợp đồng không cần (và không
  được, theo chiều phụ thuộc organization → personnel) tự đọc "hồ sơ nghỉ việc": "đúng một placement + chưa có `PLACEMENT_START`" đã loại điều chuyển; bỏ ý
  "không có hồ sơ nghỉ việc" khỏi AC-Y2-8 hoặc kiểm ở `installation` qua public API của `personnel`.

---

## Optional

- **O1.** Cân nhắc đưa `superAdminUnplaced` thành tham số thứ ba có kiểu của `InstallationApi.install(rawInput, password, options?)` thay vì khóa trong
  `installationInputSchema` (schema `strictObject` là hợp đồng mô tả "what the installation command is given", `installation.dto.ts:60-82`). Giữ cách SPEC cũng
  được, khi đó cập nhật `docs/guides/bootstrap-installation.md` nói khóa này chỉ seed truyền.
- **O2.** T6: gọi `assertMayCorrectEmployee(actor, employeeId)` ở dòng đầu `place` (trước giao dịch) để 403 đến trước `ALREADY_PLACED`; test nên đặt ở
  `test/http/organization/first-placement.http-spec.ts` (đã có), dùng SA của cài đặt test (đang có placement) ⟹ phải ra 403 chứ không phải 409. Hiện không có
  service spec của `employee-first-placement.service` (chỉ `.policy.spec.ts`) — PLAN nói "spec service" thì là file mới.
- **O3.** `closedBySystem`: AUDIT §2.5 gợi ý IT tự đóng R52 trước job (nguyên nhân `BENEFICIARY_LEFT`); sau thao tác đó `--continue` sẽ conflict. Hoặc chấp nhận cả
  `BENEFICIARY_LEFT`, hoặc ghi rõ "không `--continue` sau khi đã demo".
- **O4.** Biên lịch: seed ngày 01/01 ⟹ placement ITO1 rơi vào 31/12 năm trước (không có kỳ ngân sách năm đó, `seed-calendar.ts` chỉ có năm nay và năm sau). Từ chối
  lùi ở ngày 01/01 hoặc ghi hạn chế. Cuối tuần thì ổn: `BLOCK_NOW` không đòi ngày làm việc (`offboarding.policy.ts:59-73`), ân hạn bắt đầu ngày làm việc kế
  (`transfer-grace.policy.ts:9-19,73-80`) — nên ghi một dòng "seed thứ Bảy/Chủ nhật" vào bảng AC-Y2-3 (ví dụ `grace.endsOn` = thứ Sáu tuần sau).
- **O5.** AC-Y2-15 nói thẻ AI không đổi, nhưng R51/R52 đi qua bước trưởng phòng `ENG` khi công tắc phân tích đã bật (`seed-steps.ts:91-92,108-109`) nên có thể sinh thẻ.
  T11 đo; nếu đổi, ghi là thay đổi được O-6 chấp nhận thay vì vi phạm AC.
- **O6.** PLAN T4 nêu đích danh `src/modules/installation/public/installation.api.spec.ts` (đã có, ca payload audit); Checkpoint cuối thêm `pnpm arch:docs:check`.

---

## Đối chiếu nhanh 8 mục kiểm bắt buộc

| # | Kết quả |
| --- | --- |
| 1 | Các `file:line` chính đúng (xem đầu tài liệu). Sai: nguyên nhân hủy (B1), `BLOCK_NOW` ⟹ `LEFT` (B2); thiếu: 409 requestable (R5), `effective_from` phòng (R2). |
| 2 | AC phần lớn đo được; AC-Y2-6 có bước sai (B2); AC-Y2-12 phải xóa, T10 còn sót (R4); thiếu test D0+1 cho bước lùi placement (B4). |
| 3 | `--continue` hỏng với R53/R52 (B1) và bước lùi placement (B4); R53 thiếu thứ tự (R1); đăng nhập người bị chặn: `readAs`/`blockedToday` đủ; id theo mã; cuối tuần ổn (O4); DES/FIN chặt không bị chạm; ITO/ENG cần đo (R3); thẻ AI cần đo (O5). |
| 4 | DB cho phép (trigger chỉ khóa placement đã báo), nhưng đặt sai module (B3), mâu thuẫn ngày hiệu lực phòng (R2), cần audit + gate. |
| 5 | Không lọt `ops:bootstrap`; không chỗ nào 500; một thay đổi hành vi 200 ⟹ 409 (R5). |
| 6 | Mã `EMPLOYEE.SELF_CHANGE_FORBIDDEN` dùng lại đúng; cần `openapi:export` (R4) và test đúng chỗ (O2). |
| 7 | Sai giá trị nguyên nhân (B1), luồng SA (B2), 3 operationId (R6), thiếu 409 requestable (R5). |
| 8 | Lệnh Docker/`-p 127.0.0.1:…` chạy được trên Git Bash; thiếu Redis/MinIO riêng (B5), cách ép R52 đóng (R7), worktree riêng (R7). `.env.seed.local` của Owner không bị chạm (wrapper đọc ở gốc worktree, `seed-local.mjs:62`). |
