# PLAN Đợt 7, gói 7C — vá nợ máy chủ và báo cáo tiết kiệm

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.4 cùng lúc: luật, bảng VD và MUT nằm ở đó.

- **Bản:** 0.4 (31/12/2026), theo SPEC 0.4, sửa theo [egm/01](egm/01-main-0.3-opus-2026-12-31.md). Còn bốn vai nhẹ và readiness. Chưa giao code.
- **Mục tiêu:** đóng 17 việc nợ (N1 → N17) và có báo cáo tiết kiệm trước buổi bảo vệ 08/01/2027.
- **Cách làm:** ba nhánh. Nhánh nợ (Task 1 → 9, Task 11, Task 12) sửa nhỏ, từng việc độc lập. Nhánh báo cáo (Task 10) chỉ thêm route đọc. Nhánh AI (Task 13).
- **Mã đối chiếu:** `origin/int/d6` `e0a3368d0`. Khi bắt đầu, dò lại số dòng vì Bảo và Neon còn sửa.

## Ràng buộc chung

- Nhánh `fix/d7-ai-tan-suat` (Task 13) tách từ `dev`, PR vào `dev`. Hai nhánh `fix/d7-no-may-chu` và `feat/d7-bao-cao-tiet-kiem` tách từ `origin/int/d6` **sau khi** lượt sửa R2 của Bảo và phần B của Neon đã gộp; gộp lại vào `int/d6`. Tách từ `int/d6` vì gói này đổi `openapi.json`.
- Không migration, không đổi route cũ, không thêm biến môi trường. Thấy cần ⟹ GAP, dừng việc đó.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Mỗi VD có test mang tên mã đó.
- Vùng nhạy cảm của gói: xóa dữ liệu (Task 1), tệp dữ liệu cá nhân (Task 12), quyền (Task 2, 3), giá so hóa đơn và khóa (Task 8). Chỗ chưa rõ ở ba vùng này thì dừng và hỏi.
- Đổi API: mô tả tiếng Anh đủ nghĩa, chạy `pnpm openapi:export`, thêm dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/`.
- Mã lỗi mới có câu tiếng Việt và tiếng Anh ở `src/app/messages`; sự kiện nhật ký mới khai trong `audit/action-catalog`.

## Thứ tự

Task 1, 2, 3, 8, 11 trước (sai dữ liệu, sai quyền, sai tiền). Task 12 sau Task 1. Rồi 4 → 7, 9. Task 10 chạy song song được; ba tệp chung `licensing.module.ts`, `openapi.json`, `FE-HANDOFF.md` thì nhánh gộp sau gộp tay và sinh lại. Task 13 độc lập, chờ `feat/ai-90` vào `dev`; tới 04/01/2027 chưa vào thì báo điều phối, không làm trên nhánh khác.

Hết giờ trước 05/01/2027 thì bỏ Task 6 rồi Task 7, báo điều phối; không bỏ Task 1, 10, 12.

### Task 1: xóa số liệu dùng quá hạn (N1)

**Tệp:** mới `src/modules/usage/vendor-usage-retention/{vendor-usage-retention.service,repo,job}.ts`, `src/modules/data-import/employee-import/retention/{employee-import-retention.service,repo,job}.ts`; sửa `usage-overview.repo.ts`, `usage-employee.repo.ts`, `usage-employee-view.service.ts`, `usage-evidence.repo.ts`, `optimization/usage-rules/{usage-assessment.policy,usage-rules-seat.service}.ts`, `parameter-definitions.policy.ts` (mô tả ngưỡng), `usage.module.ts`, `data-import.module.ts`, `test/support/seed-sweeper-overrides.ts`, README hai module.

**Tạo ra:**

- `retention-cutoff.policy.ts` ở `src/modules/usage/`: chuyển `collectorCutoff`, `leaverCutoff` sang đây, đổi tên `usageCutoff`, `leaverCutoff`; phần collector import lại.
- `VendorUsageRetentionRepo.deleteDaysBefore(tx, organizationId, cutoff): Promise<number>`; `deleteDaysOfLeavers(tx, organizationId, employeeIds): Promise<number>`; `deleteRowsOfImportsBefore(tx, organizationId, cutoff): Promise<number>`; `deleteRowsOfLeavers(tx, organizationId, employeeIds): Promise<number>`. Mỗi hàm tối đa 5.000 dòng.
- `VendorUsageRetentionService.purge(now?: Date): Promise<{ activityDays: number; importRows: number }>`.
- `EmployeeImportRetentionRepo.deleteClosedBefore(tx, organizationId, cutoff: BusinessDate, timeZone: string): Promise<number>`.
- Hai bảng dòng nhập có khóa chính kép, không có `id`: xóa bằng `(import_id, line_number) IN (SELECT … ORDER BY import_id, line_number LIMIT 5000 FOR UPDATE SKIP LOCKED)`.
- `EmployeeImportRetentionService.purge(now?: Date): Promise<{ rows: number }>`.

Các bước:

- [ ] **Bước 1.** Đọc `collector-retention/` (mẫu phải theo), `identity.repo.ts`, ba nơi đọc bao phủ. Kiểm quyền `DELETE` của vai chạy API trên bốn bảng ở `database-role-judgement.ts`; thiếu ⟹ GAP, dừng.
- [ ] **Bước 2.** Test integration `VD-N1a` → `d`, `g`, `h`, `j`, `l`, `m`. Đỏ vì chưa có lớp.
- [ ] **Bước 3.** Viết repo và service. _Định danh của người nghỉ_ viết một câu SQL dùng chung cho `usage_activity_days` và `usage_import_rows`: với mỗi (ứng dụng, loại, định danh), lấy ánh xạ có `ended_at IS NULL`; không có thì ánh xạ có `ended_at` lớn nhất; người của ánh xạ đó thuộc `employeesLeftBy(leaverCutoff(today))`. `usage_import_rows` không có ứng dụng và loại: nối qua `usage_imports` → `usage_sources`.
- [ ] **Bước 4.** Job mỗi giờ theo mẫu `CollectorRetentionSweeper`, khai trong module, thêm vào `seedSweeperOverrides` để không chạy trong lúc nạp seed. Có unit kiểm job được khai.
- [ ] **Bước 5.** `VD-N1e`, `N1k`, `N1n`: đỏ sau bước 3 nếu chưa sửa chỗ đọc. Ngày hôm nay truyền từ service, không đọc đồng hồ trong SQL.
  - `usage-overview`, `usage-employee`: chỉ nối lượt nhập có `coverage_to >= mốc`; khoảng bắt đầu từ `greatest(coverage_from, mốc)`.
  - `usage-evidence`: `vendorSources(applicationId, asOf, tx)`. Trong `windows` bỏ khoảng có `to` trước mốc, khoảng còn lại cắt `from` ở mốc. Nguồn **không còn khoảng nào** thì giữ đúng khoảng cuối cùng, nguyên ngày, để vẫn là `STALE` và vẫn nhắc IT.
  - `usage-employee-view.service.ts`: người đã tới `leaverCutoff` ⟹ `NO_DATA`, không đọc khoảng bao phủ.
- [ ] **Bước 6.** `VD-N1f`, `N1i` trên bộ dữ liệu của `ghost-seat-g3-g4`. `assessUsage` nhận thêm `heldSinceBeforeCutoff: boolean`; `usage-rules-seat.service.ts` tính từ ngày seat dùng được và mốc. Cổng định danh chưa khớp vẫn nhận `appeared` thật. Dò mọi nơi dựng chữ từ `lastActiveDate` trống: không nơi nào được ghi _chưa từng dùng_ cho `G4`.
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
- [ ] **Bước 3.** Đổi mọi trường trong bảng sang `personId()`; với mảng, đặt **trước** phép `refine` kiểm trùng. Thêm test gate: đọc schema đầu vào của các route, trường tên khớp `/^employeeIds?$|EmployeeIds?$/` phải trả chữ thường khi nhận UUID viết hoa; trường mới quên dùng `personId` thì gate đỏ. Tham số `:id` không nhận ra được theo tên: gate dùng danh sách DTO ghi tay. `openapi.json` không được đổi.
- [ ] **Bước 4.** MUT-N3. Commit.

### Task 4: test trọn luồng (N4)

**Tệp:** `test/flows/mf3-transfer.flow-spec.ts` (viết lại), `mf2-abrupt-departure.flow-spec.ts` (năm ca `it.skip`).

- [ ] **Bước 1.** Đọc `mf2-offboarding.flow-spec.ts` làm mẫu và `DEMO-DATA-MAP.md` để lấy người: `NV-ENG2` cho điều chuyển, `NV-DES1` cho nghỉ đột ngột. Nếu 7A đổi dữ liệu của hai người này thì theo bản mới.
- [ ] **Bước 2.** `VD-N4a` → `d`. Đồng hồ và lượt quét dùng `world.clock`. Ca cũ nào đã có đúng phép kiểm ở integration thì xóa và ghi tệp thay thế vào PROGRESS; không để lại `it.skip`.
- [ ] **Bước 3.** `pnpm test:flows` xanh ba lần liền. Đỏ do sản phẩm ⟹ GAP, báo ngay. Commit.

### Task 5: ba sửa nhỏ (N5, N6, N9)

- [ ] **Bước 1.** `VD-N5`: `notification-texts-budget.types.ts`, giữ cú pháp phần tùy chọn trong ngoặc vuông của câu hiện có; test cạnh ca sẵn có ở `notification-text.wording.spec.ts`, giữ cả hai dạng tham số mới và cũ. `VD-N6`: `manager-dashboard.service.ts`, sửa cả chú thích của lớp. `VD-N9`: `license-keys.controller.ts`, route `licenseKeyImport`. Sinh lại `openapi.json`. Commit.

### Task 6: nhãn tạm ngưng do nhà cung cấp (N7)

**Tệp:** mới `src/modules/licensing/subscription-renewal/vendor-suspension/{vendor-suspension.policy,service}.ts`; sửa `my-software.{service,dto}.ts`, `assignment-list.service.ts`, `assignment.dto.ts`, `department-tools.service.ts` và DTO của route này, `licensing.module.ts`.

**Tạo ra:** `isSuspendedByVendor(facts: { status: 'DRAFT' | 'ACTIVE'; kind: 'TERM' | 'PERPETUAL'; autoRenew: boolean; renewalDate: BusinessDate | null; endDate: BusinessDate | null; renewedById: string | null; outcomeRecorded: boolean }, today: BusinessDate): boolean`;
`VendorSuspensionService.suspendedAmong(subscriptionIds: readonly string[], today: BusinessDate): Promise<Set<string>>`, một lượt đọc cho cả trang.

- [ ] **Bước 1.** Unit `VD-N7c`, `d` và biên đúng ngày gia hạn; integration `VD-N7a`, `b` qua ba route.
- [ ] **Bước 2.** Viết. Dữ kiện lấy từ `SubscriptionPeriodApi`; kết quả đã ghi lấy từ `SubscriptionRenewalRepo`. Quyền chưa bắt đầu hoặc đã kết thúc: `false`. MUT-N7. Commit.

### Task 7: việc rà kho khi bàn giao (N8)

**Tệp:** mới `src/modules/budgets/public/budgets-stock-task.api.ts` và `budgets-stock-task-facade.module.ts`; `stock-idle-task.repo.ts`, `it-handover.service.ts`, `personnel.module.ts`.

**Tạo ra:** `BudgetsStockTaskApi.openTasksOf(tx: DbTx, employeeId: string): Promise<{ taskId: string; subscriptionId: string | null; licenseLotId: string | null }[]>` (khóa theo `id` tăng dần) và `reassign(tx: DbTx, actor: AuthenticatedPrincipal, moves: readonly { taskId: string; toEmployeeId: string }[]): Promise<number>`.

- [ ] **Bước 1.** `personnel` ở tầng trên `budgets` nên được import; kiểm `arch:check` và cổng `module-graph`. Đặt lệnh khóa `stock_idle_tasks` sau khi catalog đã chuyển xong, theo `id` tăng dần; thêm bảng này vào bảng tầng khóa của `database-business.md` nếu chưa có. Đảo thứ tự với luồng khác ⟹ GAP, dừng.
- [ ] **Bước 2.** `ItHandoverService.move` hiện chỉ trả số lượng: trả thêm `subscriptionIds`, `licenseLotIds` từ `transferResponsibilities`. Việc của thuê bao, lô không nằm trong hai danh sách đó thì lấy người đang phụ trách từ catalog, trong cùng giao dịch.
- [ ] **Bước 3.** `VD-N8a`, `b`; MUT-N8. Commit.

### Task 8: kỳ gia hạn giữ giá gốc và hợp đồng (N11, N12)

**Tệp:** `subscription-period.service.ts` (`recordNext`), `subscription-change.service.ts`, `subscription-line.service.ts` (`updateLineIn`), `subscription-line.repo.ts` (`lockPeriod`), `subscription.repo.ts`, `contract-subscription.service.ts`, `contract-subscription.repo.ts`.

**Tạo ra:**

- `carriedOriginalPrice(previous: SubscriptionRecord, nextBillingCycle: BillingCycle, pairs: readonly { oldMonthlyMinor: bigint; newMonthlyMinor: bigint }[], sameLineCount: boolean): OriginalPriceRecord | null` ở `subscription.policy.ts`.
- `ContractSubscriptionService.carryTo(tx: DbTx, actor: PeriodAuditActor, input: { organizationId: string; previousSubscriptionId: string; nextSubscriptionId: string; startDate: BusinessDate }): Promise<boolean>`.

Các bước:

- [ ] **Bước 1.** Test `VD-N11a` → `e`, `VD-N12a` → `c`. Đỏ. `VD-N11a` phải đi tới lúc nộp hóa đơn và thấy phiếu lệch, không chỉ kiểm cột.
- [ ] **Bước 2.** `recordNext`: thay `originalPrice: null` bằng `carriedOriginalPrice`. `subscription-change`: `originalPrice === undefined && !samePrice` ⟹ `null`. `updateLineIn`: thêm chế độ `'NO KEY UPDATE'` cho `lockPeriod`, dùng **ngay từ đầu**, không nâng khóa giữa chừng; giá tháng khác giá cũ và kỳ đang có giá gốc ⟹ đặt các cột giá gốc về `NULL`, nhật ký `SUBSCRIPTION_LINE.UPDATED` thêm `originalPrice` trước và sau. CHECK `subscriptions_original_price_whole` đòi các cột cùng trống hoặc cùng có. Đổi kỳ vọng `'SHARE'` ở `subscription-line.service.spec.ts:275`, lý do `SPEC N11`.
- [ ] **Bước 3.** `carryTo` chạy sau khi kỳ mới đã chèn: (1) đọc `contract_id` của kỳ cũ, không có thì dừng; (2) khóa hợp đồng `FOR UPDATE`; (3) **đọc lại** liên kết của kỳ cũ dưới khóa, không còn hoặc đổi hợp đồng ⟹ không gắn; (4) xét `contractStatusOf(contract, startDate)`; (5) chèn liên kết, ghi nhật ký. Sửa `link` khóa thuê bao `FOR KEY SHARE` trước khi khóa hợp đồng; `unlink` không đổi. Thêm tầng 7c vào bảng khóa của `database-business.md`.
- [ ] **Bước 4.** MUT-N11, MUT-N12. Commit.

### Task 9: câu giữ nguyên ghế (N10)

Làm **sau** khi `fix/d6-bao-r2` đã gộp, vì cùng tệp `renewal-adjustment-alerts.policy.ts`.

- [ ] **Bước 1.** `VD-N10` đỏ ở vế `false`; thêm `autoRenew` vào điều kiện của `KEPT` trong `candidateNotices`. Commit.

### Task 10: báo cáo tiết kiệm (R1)

**Tệp:** mới `src/modules/optimization/savings-summary/{savings-summary.controller,dto,service,policy}.ts`; mới `src/modules/licensing/public/licensing-savings.api.ts` và `src/modules/licensing/savings-facts/savings-facts.repo.ts`; `plan-facts.service.ts`, `catalog.api.ts`, `licensing.module.ts`, `optimization.module.ts`.

**Tạo ra:**

- `LicensingSavingsApi.yearFigures(year: number, today: BusinessDate): Promise<{ avoided: PlanAmount[]; reduced: PlanAmount[]; cancelled: PlanAmount[]; unpriced: { avoided: PlanCount[]; realised: PlanCount[] }; reclaimedSeats: PlanCount[]; cancelledPersonalPlans: PlanCount[] }>` với `PlanAmount = { planId: string; amountMinor: bigint; currency: string; count: number }`, `PlanCount = { planId: string; count: number }`.
- `CatalogApi.getUsageRates(): Promise<{ planId: string; activeSeats: number; purchasedSeats: number; assessedOn: BusinessDate }[]>`, cho mọi gói có số liệu; dùng lại câu đọc của `activeAndPurchased`.
- `summarizeSavings(input): SavingsSummary`, hàm thuần, gộp theo ứng dụng.
- Trả lời: `{ asOf, year, currency, potential: { amountMinor, recommendationCount, unpricedCount, earliestOn }, avoided: { amountMinor, grantCount, unpricedCount }, realised: { amountMinor, renewalCount, cancellationCount, unpricedCount }, reclaimedSeats, cancelledPersonalPlans, kpi3: { percent, activeSeats, purchasedSeats, assessedOn } | null, byApplication: [...] }`. Tiền là chuỗi theo quy ước `amountMinor` hiện có.

Các bước:

- [ ] **Bước 1.** Unit của `summarizeSavings`: `VD-R1f`, `R1j`, khác đồng tiền, khuyến nghị chưa có giá, ứng dụng chỉ có một trong ba con số. Test khẳng định đối tượng trả lời không có trường nào bằng tổng hai hay ba số.
- [ ] **Bước 2.** `savings-facts.repo.ts`: _tránh_ từ `pool_grant_avoided_costs`; _thực_ phần giảm từ `subscription_renewals` có `realised_savings_recorded_at` thuộc năm theo **ngày của tổ chức**; phần hủy hẳn đúng điều kiện ở bảng R1 của SPEC (`decided_choice` là `CANCEL`, `closed_on` của dòng `ENDED`, trước hôm nay). Số ghế lấy qua `SeatLedgerApi.seatsOnDays` tại `closed_on`, độ dài kỳ là `commitmentTermMonths`; thiếu giá, thiếu độ dài kỳ thì đếm vào `unpriced.realised`.
- [ ] **Bước 3.** _Có thể tiết kiệm_ đọc `evidence.potentialSaving` của khuyến nghị chưa đóng, dùng `GhostSeatRepo.countUnclosed` làm mẫu điều kiện _chưa đóng_, không viết định nghĩa thứ hai.
- [ ] **Bước 4.** Route, quyền, mô tả API. `VD-R1b` ở http; `VD-R1a`, `c`, `d`, `e`, `g`, `h`, `i` ở integration, dữ liệu tạo qua luồng thật khi có sẵn bộ dựng. MUT-R1.
- [ ] **Bước 5.** Chạy trên dữ liệu demo, ghi ba con số vào PROGRESS kèm nguồn từng dòng, để nhóm biết trước khi diễn. Số nào bằng 0 thì ghi vì sao. Commit.


### Task 11: lịch sử từ chối, kỳ còn nháp, tráo mã dòng (N13, N15, N16)

- [ ] **Bước 1 (N13).** `VD-N13a`, `N13b` ở `test/integration/requests/` cạnh ca lịch sử Request sẵn có; đỏ ở a. Thêm `reason` vào `detail` của `spendDecisionRecordOf` khi từ chối. `spend-decision.policy.spec.ts`: ca từ chối thêm `reason: 'Không cần nữa'`; ca duyệt so nguyên `detail`. Kiểm `audit/action-catalog` có cho trường này không. Commit.
- [ ] **Bước 2 (N15).** `VD-N15a`, `N15b` ở `test/integration/budgets/`; đỏ ở a. `baselineRows`: đọc thêm `status` của `renewedBy`, `hasSuccessor` chỉ khi `ACTIVE`. `git grep -n hasSuccessor` để chắc không nơi nào khác dựa vào nghĩa cũ. Unit `shouldSuggestRenewal`. Commit.
- [ ] **Bước 3 (N16).** Tệp: `budget-forms/{version-form-check.policy,version-form.types,version-form-warnings.json,version-form.service}.ts`, DTO và mô tả cảnh báo, `openapi.json`, `FE-HANDOFF.md`. `VersionFormFacts.carriedOver` mang thêm `software`, `plan` (`carriedFormRows` đã có sẵn); dòng đề nghị lấy từ `ProposalFormLine`. Thêm mã `LINE_NAME_CHANGED` vào `VERSION_FORM_WARNING_CODES`, `VERSION_FORM_WARNINGS_MAX` thành 601; `expected`, `actual` là chuỗi _tên · gói_, cắt 200 ký tự. Cột lưu cảnh báo là JSON: kiểm schema giải mã nhận mã mới, bản đã lưu vẫn đọc được. `VD-N16a`, `b`, MUT-N16. Commit.

### Task 12: số liệu hãng báo trong tệp _dữ liệu của tôi_ (N17)

**Tệp:** `usage/public/{usage-evidence.api,usage-evidence.types}.ts`, `usage/usage-overview/usage-employee.repo.ts` (dùng lại điều kiện đọc), `dashboards/personal-data/{personal-data-facts.service,personal-data.service,personal-data.controller}.ts`, `openapi.json`.

**Tạo ra:** `UsageEvidenceApi.vendorUsageOf(employeeId: string, today: BusinessDate, tx?: DbTx): Promise<PersonalVendorUsage[]>`, `PersonalVendorUsage = { applicationName: string; reportedUntil: BusinessDate; activeDates: BusinessDate[]; activeWindows: { from: BusinessDate; to: BusinessDate }[] }`.

- [ ] **Bước 1.** `VD-N17a`, `b` ở integration, đỏ. Test khẳng định tệp không có trường nào tên `recommendation`, `tier`, `status` của đề nghị thu hồi, và không có email của người khác.
- [ ] **Bước 2.** Một câu đọc cho mọi ứng dụng người đó có ánh xạ đang hiệu lực, không lặp theo ứng dụng. Mốc 6 tháng dùng `usageCutoff` của Task 1. `personal-data-facts` gọi thêm; `personal-data.service` thêm số đếm vào nhật ký. MUT-N17. Commit.

### Task 13: tần suất không phải thời hạn (N14)

Nhánh `fix/d7-ai-tan-suat` từ `dev`, sau khi `feat/ai-90` đã vào `dev`.

- [ ] **Bước 1.** `VD-N14a`, `N14b` ở `analysis-term.policy.spec.ts`; đỏ ở các câu SPEC ghi _nay_ sai. Thêm phép nhận tần suất cạnh `vietnameseDate`, che bằng khoảng trắng như ngày tháng. Chấm lại bộ Phân tích đã lộ, không gọi AI: không ca nào xấu đi. MUT-N14. Commit.

## Kiểm trước khi báo xong

CI đủ và nightly xanh đúng SHA cuối của `int/d6` sau khi gộp hai nhánh nợ và báo cáo; Task 13 theo CI của PR vào `dev`. `git grep -n "it.skip" test/flows` rỗng. `PROGRESS-D7-NO.md`: bảng VD ⟹ test, dòng đỏ của từng đột biến, bảng GAP, kỳ vọng cũ đã đổi kèm lý do.

## Chỗ dễ sai

1. Xóa ngày dùng mà quên sửa khoảng bao phủ: màn hiện _có số liệu, 0 ngày_ (Task 1 bước 5).
2. Email của người nghỉ đã giao cho người mới: xóa nhầm số liệu của người mới (VD-N1c).
3. Hạ chữ cả thân yêu cầu: hỏng khóa bản quyền (VD-N3d).
4. Cộng ba con số tiết kiệm, kể cả trong `byApplication` (VD-R1a).
5. Tính tiết kiệm của thuê bao hủy khi kỳ chưa kết thúc (VD-R1d).
6. Xóa ngày dùng cũ làm đề nghị thu hồi đổi thành _chưa từng dùng_ (VD-N1i).
7. Mang giá gốc theo tháng sang kỳ trả năm (VD-N11e).
8. Đưa số liệu của đồng nghiệp hay mức đề nghị thu hồi vào tệp của nhân viên (VD-N17a).

## Không làm

Các dòng `BACKLOG.md` 170 → 174; chữ của phiếu báo lỗi sau 12 tháng; chi phí theo ứng dụng từng tháng; màn FE.
