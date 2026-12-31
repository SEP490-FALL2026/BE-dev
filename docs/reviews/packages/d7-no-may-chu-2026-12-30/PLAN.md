# PLAN Đợt 7, gói 7C — vá nợ máy chủ và báo cáo tiết kiệm

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.7 cùng lúc: luật, bảng VD và MUT nằm ở đó.

- **Bản:** 0.7 (31/12/2026), theo SPEC 0.7, **giao được**: chia theo người, nhánh gốc là `int/d6` đã gộp `dev` ([7A egm/09](../d7-seed-ci-2026-12-27/egm/09-seed-moi-va-7c-opus-2026-12-31.md)). Sửa theo [egm/01](egm/01-main-0.3-opus-2026-12-31.md) , [egm/02](egm/02-light-readiness-0.4-opus-2026-12-31.md) và [egm/03](egm/03-xac-nhan-0.5-opus-2026-12-31.md).
- **Mục tiêu:** đóng 17 việc nợ (N1 → N17) và có báo cáo tiết kiệm trước buổi bảo vệ 08/01/2027.
- **Cách làm:** bốn nhánh, theo bảng ở _Ràng buộc chung_. Các việc nợ sửa nhỏ, độc lập. Báo cáo (Task 10) chỉ thêm route đọc.
- **Mã đối chiếu:** `origin/int/d6` `53900c9be`. Khi bắt đầu, dò lại số dòng vì Bảo và Neon còn sửa.

## Ràng buộc chung

| Nhánh                       | Người         | Task                            | Tách từ                    |
| --------------------------- | ------------- | ------------------------------- | -------------------------- |
| `fix/d7-no-gia-han`         | Bảo           | 8 → 9 → 7                       | `origin/int/d6`            |
| `fix/d7-no-may-chu`         | Neon, luồng 4 | 1 → 2 → 3 → 11 → 12 → 4 → 5 → 6 | `origin/int/d6`            |
| `feat/d7-bao-cao-tiet-kiem` | Neon, luồng 4 | 10                              | `origin/int/d6`            |
| `fix/d7-ai-tan-suat`        | Neon, luồng 1 | 13, cùng Task 1 của gói 7D      | `origin/dev`, PR vào `dev` |

- Ba nhánh đầu bắt đầu khi điều phối báo `dev` đã gộp vào `int/d6`; kiểm bằng `git grep -n creditPaper origin/int/d6 -- src`. Gộp lại vào `int/d6`. Mỗi người chỉ làm task của mình; thấy cần sửa tệp của người kia ⟹ GAP.
- Không migration, không đổi route cũ, không thêm biến môi trường. Thấy cần ⟹ GAP, dừng việc đó.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Mỗi VD có test mang tên mã đó.
- Vùng nhạy cảm của gói: xóa dữ liệu (Task 1), tệp dữ liệu cá nhân (Task 12), quyền (Task 2, 3), giá so hóa đơn và khóa (Task 8). Chỗ chưa rõ ở bốn vùng này thì dừng và hỏi.
- Đổi API: mô tả tiếng Anh đủ nghĩa, chạy `pnpm openapi:export`, thêm dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/`.
- Mã lỗi mới có câu tiếng Việt và tiếng Anh ở `src/app/messages`; sự kiện nhật ký mới khai trong `audit/action-catalog`.

## Thứ tự

Theo bảng nhánh ở trên. Task 12 sau Task 1. Task 10 chạy song song được; ba tệp chung `licensing.module.ts`, `openapi.json`, `FE-HANDOFF.md` thì nhánh gộp sau gộp tay và sinh lại. Task 13 độc lập, làm được ngay.

Tới hết 05/01/2027 chưa xong: Neon bỏ Task 6, Bảo bỏ Task 7, báo điều phối; không bỏ Task 1, 8, 10, 12.

**Tệp các luồng cùng sửa** (thứ tự gộp nên theo: B4 → 7B → 7A chặng 1 → Bảo → vá nợ → 7D → báo cáo → 7A chặng 2):

- `openapi.json`: không gộp tay, nhánh sau sinh lại. `FE-HANDOFF.md`, README các module: giữ cả hai phần.
- `test/gates/policy-ownership.gate-spec.ts`, `audit-action-catalog*`, `test/support/api-coverage-manifest*.ts`, `openapi-example-*.ts`: mỗi bên một mục, giữ cả hai.
- `src/cli/seed/**`: chỉ luồng 7A sửa. Task 2 bước 3 thấy dữ liệu cấp `K1` sai email ⟹ GAP.

### Task 1: xóa số liệu dùng quá hạn (N1)

**Tệp:** mới `src/modules/usage/vendor-usage-retention/{vendor-usage-retention.service,repo,job}.ts`, `src/modules/data-import/employee-import/retention/{employee-import-retention.service,repo,job}.ts`; sửa `usage-overview.repo.ts`, `usage-employee.repo.ts`, `usage-employee-view.service.ts`, `usage-evidence.repo.ts`, `optimization/usage-rules/{usage-assessment.policy,usage-rules-seat.service}.ts`, `parameter-definitions.policy.ts` (mô tả ngưỡng), `usage.module.ts`, `data-import.module.ts`, `test/support/seed-sweeper-overrides.ts`, `usage-evidence.service.ts`, `usage/public/usage-evidence.types.ts`, `usage-overview-query.service.ts`, `confidence.policy.ts`, `organization-read.api.ts`, `organization-change.service.ts`, `announcement.repo.ts`, `FE-HANDOFF.md`, README hai module.

**Tạo ra:**

- `src/modules/usage/public/usage-retention.policy.ts` (cạnh `evidence-freshness.policy.ts`): chuyển `collectorCutoff`, `leaverCutoff` sang đây, đổi tên `usageCutoff`, `leaverCutoff`; phần collector và hai spec của nó import lại. Không đặt ở gốc module: `optimization` chỉ vào được `public/`, và luật R5 cấm. Kiểm gate `policy-ownership`.
- `OrganizationReadApi.leaversBy(day: BusinessDate, tx?: DbTx): Promise<{ employeeId: string; leftOn: BusinessDate }[]>`, cạnh `employeesLeftBy`, cùng câu đọc; `leftOn` là `effective_on`. Không đổi hàm cũ.
- `VendorUsageRetentionRepo.deleteDaysBefore(tx, organizationId, cutoff): Promise<number>`; `deleteDaysOfLeavers(tx, organizationId, leavers: readonly { employeeId: string; leftOn: BusinessDate }[]): Promise<number>`; `deleteRowsOfImportsBefore(tx, organizationId, cutoff): Promise<number>`; `deleteRowsOfLeavers(tx, organizationId, leavers): Promise<number>`. Mỗi hàm tối đa 5.000 dòng.
- `VendorUsageRetentionService.purge(now?: Date): Promise<{ activityDays: number; importRows: number }>`.
- `EmployeeImportRetentionRepo.deleteClosedBefore(tx, organizationId, cutoff: BusinessDate, timeZone: string): Promise<number>`.
- Hai bảng dòng nhập có khóa chính kép, không có `id`: xóa bằng `(import_id, line_number) IN (SELECT … ORDER BY import_id, line_number LIMIT 5000 FOR UPDATE SKIP LOCKED)`.
- `EmployeeImportRetentionService.purge(now?: Date): Promise<{ rows: number }>`.

Các bước:

- [ ] **Bước 1.** Đọc `collector-retention/` (mẫu phải theo), `identity.repo.ts`, ba nơi đọc bao phủ. Kiểm quyền `DELETE` của vai chạy API trên bốn bảng ở `database-role-judgement.ts`; thiếu ⟹ GAP, dừng.
- [ ] **Bước 2.** Test integration `VD-N1a` → `d`, `g`, `h`, `j`, `l`, `m`, `p`. Đỏ vì chưa có lớp.
- [ ] **Bước 3.** Viết repo và service. _Định danh của người nghỉ_ viết một câu SQL dùng chung cho `usage_activity_days` và `usage_import_rows`: với mỗi (ứng dụng, loại, định danh), lấy ánh xạ có `ended_at IS NULL`; không có thì ánh xạ có `ended_at` lớn nhất; người của ánh xạ đó thuộc `leaversBy(leaverCutoff(today))`. Ánh xạ đã kết thúc thì thêm `activity_date <= leftOn` cho `usage_activity_days`, `coverage_from <= leftOn` cho `usage_import_rows`. `usage_import_rows` không có ứng dụng và loại: nối qua `usage_imports` → `usage_sources`.
- [ ] **Bước 4.** Job mỗi giờ theo mẫu `CollectorRetentionSweeper`, khai trong module, thêm vào `seedSweeperOverrides` để không chạy trong lúc nạp seed. Có unit kiểm job được khai.
- [ ] **Bước 5.** `VD-N1e`, `N1k`, `N1n`: đỏ sau bước 3 nếu chưa sửa chỗ đọc. Ngày hôm nay truyền từ service, không đọc đồng hồ trong SQL.
  - `usage-overview`, `usage-employee`: chỉ nối lượt nhập có `coverage_to >= mốc`; khoảng bắt đầu từ `greatest(coverage_from, mốc)`.
  - `usage-evidence`: `vendorSources(applicationId, asOf, tx)`. Trong `windows` bỏ khoảng có `to` trước mốc, khoảng còn lại cắt `from` ở mốc. **Cặp (nguồn, workspace)** không còn khoảng nào (workspace trống tính là một cặp) thì giữ đúng khoảng cuối cùng của cặp đó, nguyên ngày, để vẫn là `STALE` và vẫn nhắc IT. Mỗi khoảng còn giữ (`EvidenceWindow`) mang thêm `coveredBeforeCutoffTo: BusinessDate | null`: ngày bao phủ cuối cùng trước mốc của **cặp (nguồn, workspace)** của khoảng đó. Đặt ở khoảng, không đặt ở `EvidenceSource`, để `sourcesForWorkspace` lọc theo ghế thì trường này đi theo. Khoảng của collector: `null`.
  - `usage-employee-view.service.ts`: người đã tới `leaverCutoff` ⟹ `NO_DATA`, không đọc khoảng bao phủ; hình dạng trả lời đúng như SPEC N1.
- [ ] **Bước 6.** `VD-N1f`, `N1i`, `N1o` trên bộ dữ liệu của `ghost-seat-g3-g4`. `assessUsage` nhận thêm `heldSinceBeforeCutoff: boolean`; `usage-rules-seat.service.ts` tính: có khoảng trong `verdict.sources` với `coveredBeforeCutoffTo >= usableOn`. Vì ngày này luôn trước mốc nên đã đủ cả hai điều kiện của SPEC. Với ca này, `contradictionsOf` so tín hiệu trái chiều với ngày liền trước mốc thay cho `null`, để độ tin cậy không tụt. Cổng định danh chưa khớp vẫn nhận `appeared` thật. Dò mọi nơi dựng chữ từ `lastActiveDate` trống: không nơi nào được ghi _chưa từng dùng_ cho `G4`. Thêm vào `FE-HANDOFF.md`: `INACTIVE` mà `lastActiveDate` là `null` ⟹ ghi _không dùng trong 6 tháng gần nhất_.
- [ ] **Bước 7.** `README` hai module: mốc xóa, ngưỡng trên 180 ngày, `usage_activity_days` chưa có chỉ mục theo tổ chức và ngày. MUT-N1a → f. Commit.

### Task 2: email công ty của người khác (N2)

**Tệp:** `provisioning.policy.ts`, `provisioning-holder.service.ts`, `provisioning-grant-writer.service.ts` (hai nơi gọi `personal`, dòng 188 và 507), `licensing.errors.ts`, `provisioning.http-errors.ts`, mô tả lỗi của `provisioningTaskGrant`.

- [ ] **Bước 1.** Test `VD-N2a` → `d`, đỏ.
- [ ] **Bước 2.** `personal()` nhận thêm `provisioningType: ProvisioningKind`. Là `K1` và không có `inheritedAccountIdentifier`: sau `chooseAccount`, gọi `organizationReads.getEmployeesByWorkEmails([normalizeEmail(account)], tx)`; có người và khác người thụ hưởng ⟹ `ProvisioningAccountOfOtherEmployeeError`. Thông điệp nêu email, **không** nêu tên hay mã của người kia. Kiểm trước mọi lệnh ghi.
- [ ] **Bước 3.** `git grep "K1" src/cli/seed` và chạy `seed` trên CI: dữ liệu demo nào cấp `K1` bằng email người khác thì sửa dữ liệu. MUT-N2. Commit.

### Task 3: mã người viết hoa (N3)

**Tệp:** mới `src/infrastructure/http/dto/person-id.dto.ts`; các DTO đầu vào liệt kê ở bước 1.

**Tạo ra:** `export const personId = () => z.uuid().toLowerCase();`

- [ ] **Bước 1.** Lập bảng trong PROGRESS: mọi trường đầu vào chứa mã người, từ `git grep -nE "[eE]mployeeIds?: ?z" -- 'src/modules/*.dto.ts'` (bỏ schema trả lời; `z` và `.uuid()` có chỗ khác dòng), tham số `:id`, `:employeeId` của route nhân viên, và hai `appUserIdParamSchema`. Mỗi trường: có so với người gọi hay dùng làm khóa tra không.
- [ ] **Bước 2.** Test `VD-N3a` → `e`, đỏ ở a, b, c, e.
- [ ] **Bước 3.** Đổi mọi trường trong bảng sang `personId()`; với mảng, đặt **trước** phép `refine` kiểm trùng. Thêm test gate: đọc schema đầu vào của các route, trường tên khớp `/^employeeIds?$|EmployeeIds?$/` phải trả chữ thường khi nhận UUID viết hoa; trường mới quên dùng `personId` thì gate đỏ. Tham số `:id` không nhận ra được theo tên: gate dùng danh sách DTO ghi tay. `int/d6` đã có `POST /employees/:id/hire-date-corrections` (gói 7D) thì đổi `:id` của route này và thêm vào danh sách ghi tay. `openapi.json` không được đổi.
- [ ] **Bước 4.** MUT-N3. Commit.

### Task 4: test trọn luồng (N4)

**Tệp:** `test/flows/mf3-transfer.flow-spec.ts` (viết lại), `mf2-abrupt-departure.flow-spec.ts` (năm ca `it.skip`).

- [ ] **Bước 1.** Đọc `mf2-offboarding.flow-spec.ts` làm mẫu và `DEMO-DATA-MAP.md` để lấy người: `NV-ENG2` cho điều chuyển, `NV-DES1` cho nghỉ đột ngột. Nếu 7A đổi dữ liệu của hai người này thì theo bản mới.
- [ ] **Bước 2.** `VD-N4a` → `d`. Đồng hồ và lượt quét dùng `world.clock`. Ca cũ nào đã có đúng phép kiểm ở integration thì xóa và ghi tệp thay thế vào PROGRESS; không để lại `it.skip`.
- [ ] **Bước 3.** `pnpm test:flows` xanh ba lần liền. Đỏ do sản phẩm ⟹ GAP, báo ngay. Commit.
- [ ] **Bước 4 (test đo giờ).** Ca `VD-K3` ở `ai-assist/invoice-reading/invoice-number-style.spec.ts` đòi đọc hóa đơn 12.000 ký tự trong 1 giây, nên đỏ oan khi máy CI nghẽn. Chuyển **riêng ca này** sang nhóm đo giờ đang có (`*.timing-spec.ts`, chạy tuần tự, `test/config/jest.integration-timing.cjs`), đặt ở `test/integration/ai-assist/`; giữ nguyên dữ liệu và mức 1 giây. Kiểm `pnpm test:discovery` và bước đo giờ của `ci.yml` có chạy tới tệp mới. Commit.

### Task 5: ba sửa nhỏ (N5, N6, N9)

**Tệp:** `notification-texts-budget.types.ts`, `notification-text.wording.spec.ts`, `manager-dashboard.service.ts`, `license-keys.controller.ts`, `openapi.json`.

- [ ] **Bước 1.** `VD-N5`: `notification-texts-budget.types.ts`, giữ cú pháp phần tùy chọn trong ngoặc vuông của câu hiện có; test cạnh ca sẵn có ở `notification-text.wording.spec.ts`, giữ cả hai dạng tham số mới và cũ. `VD-N6`: `manager-dashboard.service.ts`, sửa cả chú thích của lớp. `VD-N9`: `license-keys.controller.ts`, route `licenseKeyImport`. Sinh lại `openapi.json`. Commit.

### Task 6: nhãn tạm ngưng do nhà cung cấp (N7)

**Tệp:** mới `src/modules/licensing/vendor-suspension/vendor-suspension.{policy,service,repo}.ts`, một capability riêng, **không** import capability nào khác của `licensing` (đặt trong `subscription-renewal` thì tạo vòng với `assignment`); sửa `my-software.{service,dto}.ts`, `assignment-list.service.ts`, `assignment.dto.ts`, `department-tools.service.ts` và DTO của route này, `licensing.module.ts`.

**Tạo ra:** `isSuspendedByVendor(facts: { status: 'DRAFT' | 'ACTIVE'; kind: 'TERM' | 'PERPETUAL'; autoRenew: boolean; renewalDate: BusinessDate | null; endDate: BusinessDate | null; renewedById: string | null; outcomeRecorded: boolean }, today: BusinessDate): boolean`;
`VendorSuspensionService.suspendedAmong(subscriptionIds: readonly string[], today: BusinessDate): Promise<Set<string>>`, một lượt đọc cho cả trang.

- [ ] **Bước 1.** Unit `VD-N7c`, `d` và biên đúng ngày gia hạn; integration `VD-N7a`, `b` qua ba route.
- [ ] **Bước 2.** Viết. Dữ kiện lấy từ `SubscriptionPeriodApi`; kết quả đã ghi do `vendor-suspension.repo.ts` tự đọc `subscription_renewals` (`state = 'OUTCOME_RECORDED'`) theo danh sách thuê bao. Chạy `pnpm arch:check` và gate `capability-graph`. Quyền chưa bắt đầu hoặc đã kết thúc: `false`. MUT-N7. Commit.

### Task 7: việc rà kho theo người đang phụ trách (N8)

**Tệp:** `budgets/stock-idle-task/{stock-idle-task.repo,stock-idle-task-opening.service}.ts`, `budgets/shared-pool-line/shared-pool-line-alert.service.ts`, `audit/action-catalog/audit-action-catalog-budgets.types.ts`. Không sửa `personnel`.

**Tạo ra:**

- `StockIdleTaskRepo.openTasks(organizationId: string): Promise<StockIdleTaskRecord[]>`, xếp theo `id`; `reassign(tx: DbTx, id: string, fromEmployeeId: string, toEmployeeId: string): Promise<boolean>` với `WHERE id = … AND state = 'OPEN' AND assignee_employee_id = <người cũ>`, trả `false` khi không dòng nào khớp.
- `StockIdleTaskOpeningService.reassign(tx, task, toEmployeeId): Promise<boolean>`: đổi người, ghi nhật ký `STOCK_IDLE_TASK.REASSIGNED` (`SYSTEM`, có người trước và sau), gửi lại `STOCK_IDLE_TASK_OPENED` cho người mới với `eventKey` `stockIdleTaskOpened:<id>:<người mới>`. Không thêm loại thông báo.

- [ ] **Bước 1.** `VD-N8a` → `c`, đỏ.
- [ ] **Bước 2.** Tách phần chọn người của `candidatesOf` thành một hàm dùng chung cho lúc mở việc và lúc soát lại. `warnIdleRatioForMonth` gọi phần soát **trước** `remindOverdue`, và trước cả nhánh trả về sớm khi không có việc mới. Người đang phụ trách lấy theo danh sách id, một lượt đọc cho thuê bao (`SubscriptionPeriodApi.getPeriods`), một lượt cho lô (`LicenseLotApi.findLotsByIds`). Thuê bao hoặc lô không còn: để nguyên. `openTasks` gọi qua `StockIdleTaskOpeningService.openTasks`, không tiêm repo vào `SharedPoolLineAlertService`: thêm hai API trên là đã đủ 8 phụ thuộc.
- [ ] **Bước 3.** Mỗi việc một giao dịch, chỉ khóa dòng việc, nên không thêm tầng khóa. Một việc lỗi thì ghi log và làm tiếp việc sau. MUT-N8. Commit.

### Task 8: kỳ gia hạn giữ giá gốc và hợp đồng (N11, N12)

**Tệp:** `subscription-period.service.ts` (`recordNext`), `subscription-change.service.ts`, `subscription-line.service.ts` (`updateLineIn`), `subscription-line.repo.ts` (`lockPeriod`, `clearOriginalPrice`), `subscription-period.api.ts` (`recordNextPeriod`), `contract-subscription.service.ts`, `contract-subscription.repo.ts`.

**Tạo ra:**

- `carriedOriginalPrice(previous: SubscriptionRecord, nextBillingCycle: BillingCycle, pairs: readonly { oldMonthlyMinor: bigint; newMonthlyMinor: bigint }[], sameLineCount: boolean): OriginalPriceRecord | null` ở `subscription.policy.ts`. `pairs` rỗng ⟹ `null`, có ca unit.
- `SubscriptionLineRepo.clearOriginalPrice(tx: DbTx, subscriptionId: string): Promise<void>`: ghi các cột giá gốc `NULL` và `updated_at = now()`. Không import `subscription.repo.ts` từ `subscription-line/`: tạo vòng.
- `ContractSubscriptionService.carryTo(tx: DbTx, actor: PeriodAuditActor, input: { previousSubscriptionId: string; nextSubscriptionId: string; startDate: BusinessDate }): Promise<boolean>`. Tổ chức tự đọc bằng `organizationReads.getOrganization(tx)` sẵn có trong lớp. Người ghi là IT thì `linkedByAppUserId` là `actor.appUserId`; hệ thống tự ghi thì theo SPEC N12.

Các bước:

- [ ] **Bước 1.** Test `VD-N11a` → `e`, `VD-N12a` → `c`. Đỏ. `VD-N11a` phải đi tới lúc nộp hóa đơn và thấy phiếu lệch, không chỉ kiểm cột.
- [ ] **Bước 2.** `recordNext`: thay `originalPrice: null` bằng `carriedOriginalPrice`. `subscription-change`: `originalPrice === undefined && !samePrice` ⟹ `null`. `updateLineIn`: thêm chế độ `'NO KEY UPDATE'` cho `lockPeriod`, dùng **ngay từ đầu**, không nâng khóa giữa chừng; giá tháng khác giá cũ và kỳ đang có giá gốc ⟹ gọi `clearOriginalPrice` (câu đọc của `lockPeriod` thêm `original_unit_price_minor`, `original_currency`), nhật ký `SUBSCRIPTION_LINE.UPDATED` thêm `originalPrice` trước và sau. CHECK `subscriptions_original_price_whole` đòi các cột cùng trống hoặc cùng có. Đổi kỳ vọng `'SHARE'` ở `subscription-line.service.spec.ts:275`, lý do `SPEC N11`.
- [ ] **Bước 3.** `carryTo` gọi trong `SubscriptionPeriodApi.recordNextPeriod`, ngay sau `periods.recordNext(...)`, cùng giao dịch: `SubscriptionPeriodService` đã đủ 8 phụ thuộc, và gọi sớm hơn thì khóa hợp đồng đứng trước tầng 7a. Các bước: (1) đọc `contract_id` của kỳ cũ, không có thì dừng; (2) khóa hợp đồng `FOR UPDATE`; (3) **đọc lại** liên kết của kỳ cũ dưới khóa, không còn hoặc đổi hợp đồng ⟹ không gắn; (4) xét `contractStatusOf(contract, startDate)`; (5) chèn liên kết, ghi nhật ký. Sửa `link` khóa thuê bao `FOR KEY SHARE` trước khi khóa hợp đồng; không thấy thuê bao thì **chưa** ném lỗi, để thứ tự lỗi như nay (hợp đồng không có trước, thuê bao không có sau); `unlink` không đổi. Thêm tầng 7c vào bảng khóa của `database-business.md`.
- [ ] **Bước 4.** MUT-N11, MUT-N12. Commit.

### Task 9: câu giữ nguyên ghế (N10)

**Tệp:** `renewal-adjustment-alerts.policy.ts`.

- [ ] **Bước 1.** `VD-N10` đỏ ở vế `false`; thêm `autoRenew` vào điều kiện của `KEPT` trong `candidateNotices`. Commit.

### Task 10: báo cáo tiết kiệm (R1)

**Tệp:** mới `src/modules/optimization/savings-summary/{savings-summary.controller,dto,service,policy}.ts`; mới `src/modules/licensing/public/licensing-savings.api.ts` và `src/modules/licensing/savings-facts/savings-facts.repo.ts`; `plan-facts.service.ts`, `catalog.api.ts`, `licensing.module.ts`, `optimization.module.ts`.

**Tạo ra:**

- `LicensingSavingsApi.yearFigures(year: number, today: BusinessDate): Promise<{ avoided: PlanAmount[]; reduced: PlanAmount[]; cancelled: PlanAmount[]; unpriced: { avoided: PlanCount[]; realised: PlanCount[] }; reclaimedSeats: PlanCount[]; cancelledPersonalPlans: PlanCount[] }>` với `PlanAmount = { planId: string; amountMinor: bigint; currency: string; count: number }`, `PlanCount = { planId: string; count: number }`.
- `CatalogApi.getUsageRates(): Promise<{ planId: string; activeSeats: number; purchasedSeats: number; assessedOn: BusinessDate }[]>`, cho mọi gói có số liệu; dùng lại câu đọc của `activeAndPurchased`.
- `summarizeSavings(input): SavingsSummary`, hàm thuần, gộp theo ứng dụng.
- Trả lời: `{ asOf, year, currency, potential: { amountMinor, recommendationCount, unpricedCount, earliestOn }, avoided: { amountMinor, grantCount, unpricedCount }, realised: { amountMinor, renewalCount, cancellationCount, unpricedCount }, reclaimedSeats, cancelledPersonalPlans, kpi3: { percent, activeSeats, purchasedSeats, assessedOn } | null, byApplication: [...] }`. Tiền là chuỗi theo quy ước `amountMinor` hiện có.

Các bước:

- [ ] **Bước 1.** Unit của `summarizeSavings`: `VD-R1f`, `R1j`, `R1k`, khác đồng tiền, khuyến nghị chưa có giá, ứng dụng chỉ có một trong ba con số. Test khẳng định đối tượng trả lời không có trường nào bằng tổng hai hay ba số.
- [ ] **Bước 2.** `savings-facts.repo.ts`: _tránh_ từ `pool_grant_avoided_costs`; _thực_ phần giảm từ `subscription_renewals` có `realised_savings_recorded_at` thuộc năm theo **ngày của tổ chức**; phần hủy hẳn theo đúng đoạn **Thực giảm, phần hủy hẳn** của SPEC; `count` và `unpriced.realised` đếm theo dòng thuê bao (`decided_choice` là `CANCEL`, `closed_on` của dòng `ENDED`, trước hôm nay). Số ghế lấy qua `SeatLedgerApi.seatsOnDays` tại `closed_on`, độ dài kỳ là `commitmentTermMonths`; thiếu giá, thiếu độ dài kỳ thì đếm vào `unpriced.realised`.
- [ ] **Bước 3.** _Có thể tiết kiệm_ đọc `evidence.potentialSaving` của khuyến nghị chưa đóng, dùng `GhostSeatRepo.countUnclosed` làm mẫu điều kiện _chưa đóng_, không viết định nghĩa thứ hai.
- [ ] **Bước 4.** Route, quyền, mô tả API. `VD-R1b` ở http; `VD-R1a`, `c`, `d`, `e`, `g`, `h`, `i` ở integration, dữ liệu tạo qua luồng thật khi có sẵn bộ dựng. MUT-R1.
- [ ] **Bước 5.** Chạy trên dữ liệu demo, ghi ba con số vào PROGRESS kèm nguồn từng dòng, để nhóm biết trước khi diễn. Số nào bằng 0 thì ghi vì sao. Commit.

### Task 11: lịch sử từ chối, kỳ còn nháp, tráo mã dòng (N13, N15, N16)

**Tệp:** bước 1: `requests/spend/spend-decision.policy.ts`; bước 2: `catalog/subscription/subscription.repo.ts`; bước 3 ghi tại chỗ.

- [ ] **Bước 1 (N13).** `VD-N13a`, `N13b` ở `test/integration/requests/` cạnh ca lịch sử Request sẵn có; đỏ ở a. Thêm `reason` vào `detail` của `spendDecisionRecordOf` khi từ chối. `spend-decision.policy.spec.ts`: ca từ chối thêm `reason: 'Không cần nữa'`; ca duyệt so nguyên `detail`. Kiểm `audit/action-catalog` có cho trường này không. MUT-N13. Commit.
- [ ] **Bước 2 (N15).** `VD-N15a`, `N15b` ở `test/integration/budgets/`; đỏ ở a. `baselineRows`: đọc thêm `status` của `renewedBy`, `hasSuccessor` chỉ khi `ACTIVE`. `git grep -n hasSuccessor` để chắc không nơi nào khác dựa vào nghĩa cũ. Unit `shouldSuggestRenewal`. MUT-N15. Commit.
- [ ] **Bước 3 (N16).** Tệp: `budget-forms/{version-form-check.policy,version-form.types,version-form-warnings.json,version-form.service}.ts`, DTO và mô tả cảnh báo, `openapi.json`, `FE-HANDOFF.md`. `VersionFormFacts.carriedOver` mang thêm `software`, `plan` (`carriedFormRows` đã có sẵn); dòng đề nghị lấy từ `ProposalFormLine`. Thêm mã `LINE_NAME_CHANGED` vào `VERSION_FORM_WARNING_CODES`; **giữ** `VERSION_FORM_WARNINGS_MAX` 401. `expected`, `actual` là chuỗi _tên · gói_, so bằng `normalizeLabel` trước, cắt 200 ký tự sau. `FE-HANDOFF.md` ghi: mã này có hai trường đó là **chữ**, các mã khác là số tiền. Cột lưu cảnh báo là JSON: kiểm schema giải mã nhận mã mới, bản đã lưu vẫn đọc được. `VD-N16a`, `b`, MUT-N16. Thêm một ca còn thiếu của nợ 104: số cũ in trong tệp **khác** số của hệ thống lúc gửi (dữ liệu test nay dùng 3.000.000 ở cả hai phía); kỳ vọng lấy theo luật `C-R3` đang có trong mã, ghi vào PROGRESS. Commit.

### Task 12: số liệu hãng báo trong tệp _dữ liệu của tôi_ (N17)

**Tệp:** `usage/public/{usage-evidence.api,usage-evidence.types}.ts`, `usage/usage-overview/usage-employee.repo.ts` (dùng lại điều kiện đọc), `dashboards/personal-data/{personal-data-facts.service,personal-data.service,personal-data.controller}.ts`, kiểu `PersonalDataPayload` và chú thích _the seven allow-listed personal-data sections_ (`personal-data-facts.service.ts:49`), `personal-data.service.spec.ts`, `personal-data.http-spec.ts`, `openapi.json`.

**Tạo ra:** `UsageEvidenceApi.vendorUsageOf(employeeId: string, today: BusinessDate, tx?: DbTx): Promise<PersonalVendorUsage[]>`, `PersonalVendorUsage = { applicationName: string; reportedUntil: BusinessDate; activeDates: BusinessDate[]; activeWindows: { from: BusinessDate; to: BusinessDate }[] }`.

- [ ] **Bước 1.** `VD-N17a`, `b` ở integration, đỏ. Test khẳng định tệp không có trường nào tên `recommendation`, `tier`, `status` của đề nghị thu hồi, và không có email của người khác.
- [ ] **Bước 2.** Một câu đọc cho mọi ứng dụng người đó có ánh xạ đang hiệu lực, không lặp theo ứng dụng. Mốc 6 tháng dùng `usageCutoff` của Task 1. Tên ứng dụng lấy bằng `CatalogApi.getCollectorApplications(ids)`, như `usage-employee-view.service.ts`. `personal-data-facts` gọi thêm; `personal-data.service` thêm số đếm vào nhật ký. MUT-N17. Commit.

### Task 13: tần suất không phải thời hạn (N14)

**Tệp:** `ai-assist/decision-analysis/analysis-term.policy.ts` và spec của nó.

Nhánh `fix/d7-ai-tan-suat` từ `dev`. `feat/ai-90` đã vào `dev`, làm được ngay.

- [ ] **Bước 1.** `VD-N14a`, `N14b` ở `analysis-term.policy.spec.ts`; đỏ ở các câu SPEC ghi _nay_ sai. Thêm phép nhận tần suất cạnh `vietnameseDate`, che bằng khoảng trắng như ngày tháng. Chấm lại bộ Phân tích đã lộ, không gọi AI: không ca nào xấu đi. MUT-N14. Commit.

## Kiểm trước khi báo xong

CI đủ và nightly xanh đúng SHA cuối của `int/d6` sau khi gộp hai nhánh nợ và báo cáo; Task 13 theo CI của PR vào `dev`. `git grep -n "it.skip" test/flows` rỗng. `PROGRESS-D7-NO.md`: bảng VD ⟹ test, dòng đỏ của từng đột biến, bảng GAP, kỳ vọng cũ đã đổi kèm lý do.

## Chỗ dễ sai

1. Xóa ngày dùng mà quên sửa khoảng bao phủ: màn hiện _có số liệu, 0 ngày_ (Task 1 bước 5).
2. Email của người nghỉ đã giao cho người mới, kể cả khi chưa ánh xạ: xóa nhầm số liệu của người mới (VD-N1c, VD-N1p).
3. Hạ chữ cả thân yêu cầu: hỏng khóa bản quyền (VD-N3d).
4. Cộng ba con số tiết kiệm, kể cả trong `byApplication` (VD-R1a).
5. Tính tiết kiệm của thuê bao hủy khi kỳ chưa kết thúc (VD-R1d).
6. Xóa ngày dùng cũ làm đề nghị thu hồi đổi thành _chưa từng dùng_ (VD-N1i), hoặc ngược lại, ghế chưa từng có số liệu cũ bị đổi khỏi _chưa từng dùng_ (VD-N1o).
7. Mang giá gốc theo tháng sang kỳ trả năm (VD-N11e).
8. Đưa số liệu của đồng nghiệp hay mức đề nghị thu hồi vào tệp của nhân viên (VD-N17a).

## Không làm

Các dòng `BACKLOG.md` 170 → 174; chữ của phiếu báo lỗi sau 12 tháng; chi phí theo ứng dụng từng tháng; màn FE.
