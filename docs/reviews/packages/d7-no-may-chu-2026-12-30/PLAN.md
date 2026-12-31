# PLAN Đợt 7, gói 7C — vá nợ máy chủ và báo cáo tiết kiệm

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.3 cùng lúc: luật, bảng VD và MUT nằm ở đó.

- **Bản:** 0.3 (31/12/2026), bản nháp, theo SPEC 0.3, chờ Owner đọc. Chưa EGM, chưa giao code. Task 11 chỉ làm khi Owner duyệt `N13` → `N15`.
- **Mục tiêu:** đóng 12 việc nợ và có báo cáo tiết kiệm trước buổi bảo vệ 08/01/2027.
- **Cách làm:** hai nhánh. Nhánh nợ (Task 1 → 9) sửa nhỏ, từng việc độc lập. Nhánh báo cáo (Task 10) chỉ thêm route đọc.
- **Mã đối chiếu:** `origin/int/d6` `e0a3368d0`. Khi bắt đầu, dò lại số dòng vì Bảo và Neon còn sửa.

## Ràng buộc chung

- Nhánh `fix/d7-no-may-chu` và `feat/d7-bao-cao-tiet-kiem`, đều tách từ `origin/int/d6` **sau khi** lượt sửa R2 của Bảo và phần B của Neon đã gộp; gộp lại vào `int/d6`. Tách từ `int/d6` vì gói này đổi `openapi.json`.
- Không migration, không đổi route cũ, không thêm biến môi trường. Thấy cần ⟹ GAP, dừng việc đó.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Mỗi VD có test mang tên mã đó.
- Vùng nhạy cảm của gói: xóa dữ liệu (Task 1), quyền (Task 2, 3), giá so hóa đơn (Task 8). Chỗ chưa rõ ở ba vùng này thì dừng và hỏi.
- Đổi API: mô tả tiếng Anh đủ nghĩa, chạy `pnpm openapi:export`, thêm dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/`.
- Mã lỗi mới có câu tiếng Việt và tiếng Anh ở `src/app/messages`; sự kiện nhật ký mới khai trong `audit/action-catalog`.

## Thứ tự

Task 1, 2, 3, 8 trước (sai dữ liệu hoặc sai quyền). Sau đó 4 → 7, 9. Task 10 chạy song song được, vì không chạm tệp nào của các task kia. Hết giờ trước 05/01/2027 thì bỏ Task 6 rồi Task 7, báo điều phối; không bỏ Task 1 và Task 10.

### Task 1: xóa số liệu dùng quá hạn (N1)

**Tệp:** mới `src/modules/usage/vendor-usage-retention/{vendor-usage-retention.service,repo,job}.ts`, `src/modules/data-import/employee-import/retention/{employee-import-retention.service,repo,job}.ts`; sửa `usage-overview.repo.ts`, `usage-employee.repo.ts`, `usage-evidence.repo.ts`, `usage.module.ts`, `data-import.module.ts`, `test/support/seed-sweeper-overrides.ts`, README hai module.

**Tạo ra:**

- `retention-cutoff.policy.ts` ở `src/modules/usage/`: chuyển `collectorCutoff`, `leaverCutoff` sang đây, đổi tên `usageCutoff`, `leaverCutoff`; phần collector import lại.
- `VendorUsageRetentionRepo.deleteDaysBefore(tx, organizationId, cutoff): Promise<number>`; `deleteDaysOfLeavers(tx, organizationId, employeeIds): Promise<number>`; `deleteRowsOfImportsBefore(tx, organizationId, cutoff): Promise<number>`; `deleteRowsOfLeavers(tx, organizationId, employeeIds): Promise<number>`. Mỗi hàm tối đa 5.000 dòng.
- `VendorUsageRetentionService.purge(now?: Date): Promise<{ activityDays: number; importRows: number }>`.
- `EmployeeImportRetentionService.purge(now?: Date): Promise<{ rows: number }>`.

Các bước:

- [ ] **Bước 1.** Đọc `collector-retention/` (mẫu phải theo), `identity.repo.ts`, ba nơi đọc bao phủ. Kiểm quyền `DELETE` của vai chạy API trên bốn bảng ở `database-role-judgement.ts`; thiếu ⟹ GAP, dừng.
- [ ] **Bước 2.** Test integration `VD-N1a` → `d`, `g`, `h`. Đỏ vì chưa có lớp.
- [ ] **Bước 3.** Viết repo và service. _Định danh của người nghỉ_ viết một câu SQL dùng chung cho `usage_activity_days` và `usage_import_rows`: với mỗi (ứng dụng, loại, định danh), lấy ánh xạ có `ended_at IS NULL`; không có thì ánh xạ có `ended_at` lớn nhất; người của ánh xạ đó thuộc `employeesLeftBy(leaverCutoff(today))`. `usage_import_rows` không có ứng dụng và loại: nối qua `usage_imports` → `usage_sources`.
- [ ] **Bước 4.** Job mỗi giờ theo mẫu `CollectorRetentionSweeper`, khai trong module, thêm vào `seedSweeperOverrides` để không chạy trong lúc nạp seed. Có unit kiểm job được khai.
- [ ] **Bước 5.** `VD-N1e`: đỏ sau bước 3 nếu chưa sửa chỗ đọc. Sửa: khoảng bao phủ bắt đầu từ `greatest(coverage_from, usageCutoff(today))` ở cả ba repo; ngày hôm nay truyền vào từ service, không đọc đồng hồ trong SQL.
- [ ] **Bước 6.** `VD-N1f` trên bộ dữ liệu của `ghost-seat-g3-g4`. MUT-N1a, b, c. Commit.

### Task 2: email công ty của người khác (N2)

**Tệp:** `provisioning.policy.ts`, `provisioning-holder.service.ts`, `provisioning-grant-writer.service.ts` (hai nơi gọi `personal`, dòng 188 và 507), `licensing.errors.ts`, `provisioning.http-errors.ts`, mô tả lỗi của route hoàn tất cấp.

- [ ] **Bước 1.** Test `VD-N2a` → `d`, đỏ.
- [ ] **Bước 2.** `personal()` nhận thêm `provisioningType: ProvisioningKind`. Là `K1` và không có `inheritedAccountIdentifier`: sau `chooseAccount`, gọi `organizationReads.getEmployeesByWorkEmails([normalizeEmail(account)], tx)`; có người và khác người thụ hưởng ⟹ `ProvisioningAccountOfOtherEmployeeError`. Thông điệp nêu email, **không** nêu tên hay mã của người kia. Kiểm trước mọi lệnh ghi.
- [ ] **Bước 3.** `git grep "K1" src/cli/seed` và chạy `seed` trên CI: dữ liệu demo nào cấp `K1` bằng email người khác thì sửa dữ liệu. MUT-N2. Commit.

### Task 3: mã người viết hoa (N3)

**Tệp:** mới `src/infrastructure/http/dto/person-id.dto.ts`; các DTO đầu vào liệt kê ở bước 1.

**Tạo ra:** `export const personId = () => z.uuid().toLowerCase();`

- [ ] **Bước 1.** Lập bảng trong PROGRESS: mọi trường đầu vào chỉ một người, từ `git grep -nE "[eE]mployeeId: z\.uuid\(\)" -- 'src/modules/*.dto.ts'` (bỏ schema trả lời) và tham số `:id` của các route `employees/:id…`. Mỗi trường: có so với người gọi hay dùng làm khóa tra không.
- [ ] **Bước 2.** Test `VD-N3a` → `d`, đỏ ở a, b, c.
- [ ] **Bước 3.** Đổi mọi trường trong bảng sang `personId()`. Thêm test gate: đọc schema đầu vào của các route, trường tên khớp `/^employeeId$|EmployeeId$/` phải trả chữ thường khi nhận UUID viết hoa; trường mới quên dùng `personId` thì gate đỏ. `openapi.json` không được đổi.
- [ ] **Bước 4.** MUT-N3. Commit.

### Task 4: test trọn luồng (N4)

**Tệp:** `test/flows/mf3-transfer.flow-spec.ts` (viết lại), `mf2-abrupt-departure.flow-spec.ts` (năm ca `it.skip`).

- [ ] **Bước 1.** Đọc `mf2-offboarding.flow-spec.ts` làm mẫu và `DEMO-DATA-MAP.md` để lấy người: `NV-ENG2` cho điều chuyển, `NV-DES1` cho nghỉ đột ngột. Nếu 7A đổi dữ liệu của hai người này thì theo bản mới.
- [ ] **Bước 2.** `VD-N4a` → `d`. Đồng hồ và lượt quét dùng `world.clock`. Ca cũ nào đã có đúng phép kiểm ở integration thì xóa và ghi tệp thay thế vào PROGRESS; không để lại `it.skip`.
- [ ] **Bước 3.** `pnpm test:flows` xanh ba lần liền. Đỏ do sản phẩm ⟹ GAP, báo ngay. Commit.

### Task 5: ba sửa nhỏ (N5, N6, N9)

- [ ] **Bước 1.** `VD-N5`: `notification-texts-budget.types.ts`, giữ cú pháp phần tùy chọn trong ngoặc vuông của câu hiện có. `VD-N6`: `manager-dashboard.service.ts`, sửa cả chú thích của lớp. `VD-N9`: `license-keys.controller.ts`, route `licenseKeyImport`. Sinh lại `openapi.json`. Commit.

### Task 6: nhãn tạm ngưng do nhà cung cấp (N7)

**Tệp:** mới `src/modules/licensing/subscription-renewal/vendor-suspension/{vendor-suspension.policy,service}.ts`; sửa `my-software.{service,dto}.ts`, `assignment-list.service.ts`, `assignment.dto.ts`, `department-tools.service.ts` và DTO của route này.

**Tạo ra:** `isSuspendedByVendor(facts: { status: 'DRAFT' | 'ACTIVE'; kind: 'TERM' | 'PERPETUAL'; autoRenew: boolean; renewalDate: BusinessDate | null; endDate: BusinessDate | null; renewedById: string | null; outcomeRecorded: boolean }, today: BusinessDate): boolean`;
`VendorSuspensionService.suspendedAmong(subscriptionIds: readonly string[], today: BusinessDate): Promise<Set<string>>`, một lượt đọc cho cả trang.

- [ ] **Bước 1.** Unit `VD-N7c`, `d` và biên đúng ngày gia hạn; integration `VD-N7a`, `b` qua ba route.
- [ ] **Bước 2.** Viết. Dữ kiện lấy từ `SubscriptionPeriodApi`; kết quả đã ghi lấy từ `SubscriptionRenewalRepo`. Quyền chưa bắt đầu hoặc đã kết thúc: `false`. MUT-N7. Commit.

### Task 7: việc rà kho khi bàn giao (N8)

**Tệp:** mới `src/modules/budgets/public/budgets-stock-task.api.ts` và `budgets-stock-task-facade.module.ts`; `stock-idle-task.repo.ts`, `it-handover.service.ts`, `personnel.module.ts`.

**Tạo ra:** `BudgetsStockTaskApi.reassignOpen(tx: DbTx, actor: AuthenticatedPrincipal, input: { fromEmployeeId: string; toEmployeeId: string; subscriptionIds: readonly string[]; licenseLotIds: readonly string[] }): Promise<number>`.

- [ ] **Bước 1.** `personnel` ở tầng trên `budgets` nên được import; kiểm `arch:check` và cổng `module-graph`. Đặt lệnh khóa `stock_idle_tasks` sau khi catalog đã chuyển xong, theo `id` tăng dần; thêm bảng này vào bảng tầng khóa của `database-business.md` nếu chưa có. Đảo thứ tự với luồng khác ⟹ GAP, dừng.
- [ ] **Bước 2.** `VD-N8a`, `b`; MUT-N8. Commit.

### Task 8: kỳ gia hạn giữ giá gốc và hợp đồng (N11, N12)

**Tệp:** `subscription-period.service.ts` (`recordNext`), `subscription-change.service.ts`, `subscription-line.service.ts` (`updateLineIn`), `subscription.repo.ts`, `contract-subscription.service.ts`, `contract-subscription.repo.ts`.

**Tạo ra:**

- `carriedOriginalPrice(previous: SubscriptionRecord, pairs: readonly { oldMonthlyMinor: bigint; newMonthlyMinor: bigint }[], sameLineCount: boolean): OriginalPriceRecord | null` ở `subscription.policy.ts`.
- `ContractSubscriptionService.carryTo(tx: DbTx, actor: PeriodAuditActor, input: { organizationId: string; previousSubscriptionId: string; nextSubscriptionId: string; startDate: BusinessDate }): Promise<boolean>`.

Các bước:

- [ ] **Bước 1.** Test `VD-N11a` → `d`, `VD-N12a`, `b`. Đỏ. `VD-N11a` phải đi tới lúc nộp hóa đơn và thấy phiếu lệch, không chỉ kiểm cột.
- [ ] **Bước 2.** `recordNext`: thay `originalPrice: null` bằng `carriedOriginalPrice`. Sửa giá ở `subscription-change` và `updateLineIn`: giá tháng đổi mà không gửi giá gốc ⟹ đặt giá gốc về `NULL`. `updateLineIn` đang giữ kỳ `FOR SHARE`; ghi vào kỳ thì phải khóa `FOR NO KEY UPDATE` **ngay từ đầu**, không nâng khóa giữa chừng. CHECK `subscriptions_original_price_whole` đòi các cột cùng trống hoặc cùng có.
- [ ] **Bước 3.** `carryTo` gọi sau khi kỳ mới đã chèn. Đọc cách `link` khóa hợp đồng rồi chọn thứ tự không ngược với nó; hai luồng ngược nhau ⟹ GAP, dừng. Test hai kết nối: gia hạn cùng lúc với sửa hợp đồng, không `40P01`.
- [ ] **Bước 4.** MUT-N11, MUT-N12. Commit.

### Task 9: câu giữ nguyên ghế (N10)

Làm **sau** khi `fix/d6-bao-r2` đã gộp, vì cùng tệp `renewal-adjustment-alerts.policy.ts`.

- [ ] **Bước 1.** `VD-N10` đỏ ở vế `false`; thêm `autoRenew` vào điều kiện của `KEPT` trong `candidateNotices`. Commit.

### Task 10: báo cáo tiết kiệm (R1)

**Tệp:** mới `src/modules/optimization/savings-summary/{savings-summary.controller,dto,service,policy}.ts`; mới `src/modules/licensing/public/licensing-savings.api.ts` và `src/modules/licensing/savings-facts/savings-facts.repo.ts`; `plan-facts.service.ts`, `catalog.api.ts`, `licensing.module.ts`, `optimization.module.ts`.

**Tạo ra:**

- `LicensingSavingsApi.yearFigures(year: number, today: BusinessDate): Promise<{ avoided: PlanAmount[]; realised: PlanAmount[]; reclaimedSeats: PlanCount[]; cancelledPersonalPlans: PlanCount[] }>` với `PlanAmount = { planId: string; amountMinor: bigint; currency: string; count: number }`, `PlanCount = { planId: string; count: number }`.
- `CatalogApi.getUsageRates(): Promise<{ planId: string; activeSeats: number; purchasedSeats: number }[]>`, cho mọi gói có số liệu; dùng lại câu đọc của `activeAndPurchased`.
- `summarizeSavings(input): SavingsSummary`, hàm thuần, gộp theo ứng dụng.
- Trả lời: `{ asOf, year, currency, potential: { amountMinor, recommendationCount, unpricedCount, earliestOn }, avoided: { amountMinor, grantCount }, realised: { amountMinor, renewalCount, cancellationCount }, reclaimedSeats, cancelledPersonalPlans, kpi3: { percent, activeSeats, purchasedSeats } | null, byApplication: [...] }`. Tiền là chuỗi theo quy ước `amountMinor` hiện có.

Các bước:

- [ ] **Bước 1.** Unit của `summarizeSavings`: `VD-R1f`, khác đồng tiền, khuyến nghị chưa có giá, ứng dụng chỉ có một trong ba con số. Test khẳng định đối tượng trả lời không có trường nào bằng tổng hai hay ba số.
- [ ] **Bước 2.** `savings-facts.repo.ts`: _tránh_ từ `pool_grant_avoided_costs`; _thực_ phần giảm từ `subscription_renewals` có `realised_savings_recorded_at` thuộc năm theo **ngày của tổ chức**; phần hủy hẳn: `OUTCOME_RECORDED`, `AS_DECIDED`, `next_subscription_id IS NULL`, kỳ đã kết thúc trước hôm nay. Số ghế cuối kỳ lấy qua `SeatLedgerApi.seatsOnDays`, độ dài kỳ là `commitmentTermMonths`; thiếu giá, thiếu độ dài kỳ thì không tính tiền và đếm vào `unpricedCount`.
- [ ] **Bước 3.** _Có thể tiết kiệm_ đọc `evidence.potentialSaving` của khuyến nghị chưa đóng, dùng `GhostSeatRepo.countUnclosed` làm mẫu điều kiện _chưa đóng_, không viết định nghĩa thứ hai.
- [ ] **Bước 4.** Route, quyền, mô tả API. `VD-R1b` ở http; `VD-R1a`, `c`, `d`, `e`, `g`, `h` ở integration, dữ liệu tạo qua luồng thật khi có sẵn bộ dựng. MUT-R1.
- [ ] **Bước 5.** Chạy trên dữ liệu demo, ghi ba con số vào PROGRESS kèm nguồn từng dòng, để nhóm biết trước khi diễn. Số nào bằng 0 thì ghi vì sao. Commit.


### Task 11: ba việc thêm (N13 → N15, chờ Owner duyệt)

- [ ] **Bước 1 (N13).** `VD-N13a`, `N13b` ở `test/integration/requests/` cạnh ca lịch sử Request sẵn có; đỏ. Thêm `reason` vào `detail` của `spendDecisionRecordOf` khi từ chối; ca ở `spend-decision.policy.spec.ts` đang so nguyên `detail` thì đổi kỳ vọng, ghi lý do `SPEC N13`. Kiểm `audit/action-catalog` có cho trường này không. Commit.
- [ ] **Bước 2 (N15).** `VD-N15a`, `N15b` ở `test/integration/budgets/`; đỏ ở N15a. `baselineRows`: đọc thêm `status` của `renewedBy`, `hasSuccessor` chỉ khi `ACTIVE`. `git grep -n hasSuccessor` để chắc không nơi nào khác dựa vào nghĩa cũ. Commit.
- [ ] **Bước 3 (N14).** Nhánh riêng `fix/d7-ai-tan-suat` từ `dev` sau khi `feat/ai-90` đã gộp. `VD-N14a`, `N14b` ở `analysis-term.policy.spec.ts`; đỏ. Thêm phép nhận tần suất cạnh `vietnameseDate`, che bằng khoảng trắng như ngày tháng. Chấm lại bộ Phân tích đã lộ, không gọi AI: không ca nào xấu đi. Commit.

## Kiểm trước khi báo xong

CI đủ và nightly xanh đúng SHA cuối của `int/d6` sau khi gộp hai nhánh. `git grep -n "it.skip" test/flows` rỗng. `PROGRESS-D7-NO.md`: bảng VD ⟹ test, dòng đỏ của từng đột biến, bảng GAP, kỳ vọng cũ đã đổi kèm lý do.

## Chỗ dễ sai

1. Xóa ngày dùng mà quên sửa khoảng bao phủ: màn hiện _có số liệu, 0 ngày_ (Task 1 bước 5).
2. Email của người nghỉ đã giao cho người mới: xóa nhầm số liệu của người mới (VD-N1c).
3. Hạ chữ cả thân yêu cầu: hỏng khóa bản quyền (VD-N3d).
4. Cộng ba con số tiết kiệm, kể cả trong `byApplication` (VD-R1a).
5. Tính tiết kiệm của thuê bao hủy khi kỳ chưa kết thúc (VD-R1d).

## Không làm

Các dòng `BACKLOG.md` 170 → 174; chữ của phiếu báo lỗi sau 12 tháng; chi phí theo ứng dụng từng tháng; màn FE.
