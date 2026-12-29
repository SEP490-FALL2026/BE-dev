# PLAN Đợt 6 lát F — tiền và ngân sách

- **Bản:** 0.11 (25/12/2026), theo [SPEC-D6-F.md](SPEC-D6-F.md) 0.11. **Chưa giao.** Tên tệp kiểm ở `origin/dev` `f40d30661`; đường dẫn tính từ `src/modules/` trừ khi ghi khác.
- **Gồm** F1 → F10, F12, F14. **Bắt đầu khi:** theo [PLAN-D6](PLAN-D6.md) mục 1a.

## 0. Nhánh, thứ tự, trần gate

Ba nhánh, chạy nối tiếp cùng một coder vì chung `shared-pool-line/` và `requests/grant/`:

| Nhánh | Task, đúng thứ tự | Migration |
| --- | --- | --- |
| `feat/d6-f1-money` | F1, F2, F7, F3, F5, F12 | không |
| `feat/d6-f2-year-turn` | F14, F9 | một: bảng `year_start_seat_holds` |
| `feat/d6-f3-budget-view` | F4, F6, F8, F10 | một: ba cột ảnh chụp và guard; CHECK `decider_role` và sửa hàng cũ |

Lát F và lát G chạy song song được. Chỉ F sửa `requests/grant/seat-release.service.ts`.

**Trần gate:** 25 tệp mỗi thư mục, 500 dòng mỗi tệp và 60 dòng mỗi hàm (bỏ dòng trống, chú thích), 8 tham số constructor.

- Thư mục đã đủ 25: `budgets/{cycle,version,budget}/`, `requests/{purchase-invoice,spend,year-start-commitments}/`, `licensing/{assignment,public}/`, `catalog/{subscription,public}/`. `budgets/review/` 24, `budgets/adjustment/` 23, `budgets/shared-pool-line/` 21, `budgets/seat-month/` 20, `requests/grant/` 19, `budgets/commitment/` 12.
- Tệp sát 500 dòng: `licensing/assignment/assignment.repo.ts` 498, `budgets/budget/commitment.repo.ts` 497, `catalog/subscription/subscription.repo.ts` 491, `budgets/commitment/commitment.service.ts` 482, `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts` 477, `requests/year-start-commitments/year-start-commitments-batch.service.ts` 473.
- Constructor đã đủ 8: `SeatMonthSubscriptionService`, `CommitmentService`, `BudgetsApi`, `BaselineService`, `PurchaseInvoiceMissingPeriodsQueryService`.

Mỗi task: VD đỏ đúng lý do, sửa, xanh, đột biến, commit riêng. Test cũ đổi kỳ vọng phải nằm ở dòng _Test cũ_ của task; ngoài danh sách ⟹ GAP.

## Nhánh 1

### F1 — giá theo tháng

- `budgets/seat-month/seat-month-seat-facts.service.ts`: thêm `SeatLedgerApi` (constructor đang có 2), hàm mới

```ts
/** Giá mỗi gói của thuê bao trong tháng, cùng nguồn với dòng kho; undefined khi thuê bao không có dòng. */
linePricesOfMonth(tx: DbTx, lines: readonly SubscriptionLineRecord[], month: BusinessDate): Promise<Map<string, bigint | null> | undefined>;
```

- Bên trong dùng `seatLedger.pricesOfMonth(lineIds, month, tx)` và `lineMonthPrice` ở `budgets/shared-pool-line/line-month-price.policy.ts`. `SeatMonthSubscriptionService.computePlan` gọi hàm này thay `linePriceByPlan` đang dựng tại chỗ. `linesOfSubscription` đã trả `id`.
- `planSeatMonth` **không** sửa: luật giữ giá đã ghi giữ nguyên, `seat-month-plan.policy.spec.ts` không đổi kỳ vọng.

### F2 — khoản chưa phân bổ

- `shared-pool-line.policy.ts`:

```ts
export function unplacedOfSeat(input: { heldDays: number; chargedDays: number; monthlyMinor: bigint | null; daysInMonth: number }): { minor: bigint; mismatch: boolean };
```

- `budgets/seat-month/seat-month.repo.ts`: đọc `sum(days)` theo `(subscription_id, assignment_id)` của tháng, và giá đã ghi. Quyền và số ngày giữ lấy từ `LicensingSeatMonthApi.getSeatsOfMonth`, là nguồn `SharedPoolLineFactsService` đang dùng. **Không** JOIN bảng của `licensing`. Tháng đã chốt hay chưa: `subscriptionIdsWithRunsForMonth`.
- `unplacedMinor` vào `PoolPeriodMonthCost`, `YearSharedPoolFigures`, `emptyYearFigures`, và **mọi** chỗ cộng `roleRightMinor` (`git grep -n roleRightMinor`): tháng, năm, năm lọc một thuê bao.
- API: `budgets/budget/budget.dto.ts` (`sharedPoolLines.unplaced`), `budgets/budget-view/budget-table-view.service.ts`, `budgets/seat-month/seat-month.dto.ts`, `seat-month-query.service.ts` (thêm `roleRight`, `emergencySeat`, `unplaced`).
- Test tổng: dữ kiện chia hết ⟹ phòng + trống + theo vai + khẩn cấp + chưa phân bổ = tiền đã mua, bằng tuyệt đối.
- Test cũ: `budget-summary.http-spec.ts` thêm trường vào phần dựng cảnh.

### F7 — dự báo quyền theo vai

- `shared-pool-line.policy.ts`: `roleRightForecastMinor(input: { monthlyMinor: bigint | null; lastDay: BusinessDate | null; today: BusinessDate; year: number }): bigint`. Quyền lấy từ `getSeatsInForceOn(today)` có `roleRight`; ngày cuối bằng `seatLastDay`, hàm đang dùng ở `requests` và `budgets`; giá hiện tại của dòng.
- Trường `sharedPoolLines.roleRightForecast` ở `budget.dto.ts`. Tính ở service riêng trong `shared-pool-line/`, **không** đặt trong `yearFigures`, để F12, cảnh báo và kỳ review không vô tình dùng. `BudgetTableViewService.companySpending` dựng `sharedPoolLines` bằng tay ⟹ inject service này vào đó và điền trường; VD-F7 đọc qua API tổng quan.

### F3 — khoản đầu kỳ và kỳ cũ

- `catalog/subscription/subscription.repo.ts` `listPaidTerms`: thôi dùng `RUNS_A_PERIOD`; điều kiện riêng `{ kind: 'TERM', status: 'ACTIVE' }`; `select` thêm `renewedFromId`, `renewedBy: { select: { startDate: true } }`. `RUNS_A_PERIOD` giữ nguyên cho nơi khác. Tệp còn 9 dòng: gọn chỗ khác trong tệp nếu cần, không tạo repo thứ hai.
- `catalog/subscription/period/subscription-period.service.ts` `scheduleOf`: `renewedFromId`; `endsOn` = sớm hơn trong hai ngày: ngày đóng dòng đang tính và ngày trước khi kỳ kế bắt đầu.
- `requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts`:

```ts
export function owedFromOf(schedule: { renewedFromId: string | null; startDate: BusinessDate }, knownOn: BusinessDate): BusinessDate;
```

- Chỉ `unpaidOfSubscription` dùng hàm này.
- Test cũ: `test/integration/catalog/subscription-payment-schedules.integration-spec.ts` đang đòi **bỏ** kỳ đã có kỳ kế ⟹ đổi: có mặt, `endsOn` là ngày trước kỳ kế. Factory `PaymentScheduleFacts` ở ba spec của `requests/purchase-invoice/` thêm `renewedFromId`.
- Số tác vụ nhắc hóa đơn của seed có thể tăng ⟹ nêu trong PROGRESS kèm lý do, không sửa số để xanh.

### F5 — mọi phòng đã duyệt

- `budgets/cycle/cycle.policy.ts` `allDepartmentsApprovedOf`. Test cũ: `cycle.policy.spec.ts` ca rỗng `true` ⟹ `false`, ca `DES` không có Cost Center.
- `approvedYearsOf` không sửa; VD-F5c giữ chỗ cho phép lọc theo năm.

### F12 — tháng đang chạy

- `shared-pool-line/`: `runningMonthEstimateMinor(lines: readonly { bought: number; heldByDepartments: number; monthlyMinor: bigint | null }[]): bigint`, và một service đọc: dòng `K2` phục vụ hôm nay từ `CatalogApi.getSubscriptionsGrantingOn(today, tx)` rồi lấy các dòng còn phục vụ của từng thuê bao bằng `linesOfSubscription` (gồm thuê bao chưa ai giữ), số seat từ `SeatLedgerApi.seatsOnDays`, quyền từ `getSeatsInForceOn(today, tx)`, phòng hôm nay từ `OrganizationHistoryApi`, giá bằng `lineMonthPrice`. **Không** dùng số `free` của kho: `free` trừ mọi quyền, kể cả quyền theo vai.
- `budgets/adjustment/`: `budget-adjustment-judge.service.ts` `poolPositionOf(tx, cycle, today)`, nhận `today` có sẵn từ `require`; bỏ chú thích `shortcut`. `budget-adjustment.types.ts`, `budget-adjustment.errors.ts` (`runningMonthEstimateMinor`), `budget-adjustment.http-errors.ts`, mô tả ở `budget-adjustment.controller.ts`. Cả `budget-transfer-confirmation.service.ts` lẫn `budget-adjustment-apply.service.ts` đi qua hàm này.
- Test cũ: `test/integration/budgets/budget-pool-transfer.integration-spec.ts` VD-9 tính ranh giới chỉ bằng tháng đã kết thúc ⟹ kỳ vọng theo SPEC F12.

> **Điểm dừng 1:** `pnpm check`, integration `budgets requests licensing catalog`, `pnpm test:http`, `openapi:export`.

## Nhánh 2

### F14 — chốt lại khi cấp trễ

Thư mục mới `requests/late-grant/` (`year-start-commitments/` đã đủ 25 tệp).

**Migration** (skill `create-migration`): `year_start_seat_holds`: `request_id`, `budget_year`, `employee_id`, `months` (0–12), `monthly_minor` > 0, `extra_months` ≥ 0, `granted_on NULL`, `created_at`; khóa chính `(request_id, budget_year, employee_id)`; **một** khóa ngoại ghép `(request_id, employee_id)` tới `access_request_beneficiaries`. **Không** đặt khóa ngoại thẳng tới `employees`: lượt quét đang khóa Request sẽ xin khóa nhân viên, trong khi luồng nghỉ việc khóa nhân viên rồi mới xin khóa Request ⟹ hai bên chờ nhau; trigger chặn UPDATE, DELETE theo khuôn `access_request_line_amounts_guard`.

**Phép tính** — `settled-next-year.policy.ts`, thuần:

```ts
export interface SettledNextYear {
  months: number;               // số tháng năm sau; 0 là không giữ gì
  amountMinor: bigint;          // months × monthlyMinor
  monthlyMinor: bigint;         // giá tháng đã duyệt
  extraMonths: number;          // max(0, months − L)
  grantedOn: BusinessDate | null;
}
export function settledNextYearOf(input: {
  kind: 'K1' | 'K2';
  year: number;                 // năm nhận
  approvedMonths: number;       // T
  savedMonths: number;          // L
  invoicedMonthsBeforeGrant: number; // K2 luôn 0; K1: tháng dịch vụ của năm duyệt đã có hóa đơn CONFIRMED, trước tháng cấp khi đã cấp
  monthlyMinor: bigint;
  grantedOn: BusinessDate | null;
  lastDay: BusinessDate | null; // ngày cuối đã ghi, hoặc ngày hết hợp đồng khi chưa có quyền
}): SettledNextYear;
/** Tiền ra số tháng; null khi không chia hết. */
export function monthsOfAmount(amountMinor: bigint, monthlyMinor: bigint): number | null;
```

`K2`: `N` và `S` tính bằng `calendarMonthsIn` ở `core/term-limit.ts`; `N` chỉ khác 0 khi `grantedOn` thuộc năm `year − 1`. `K1`: dùng `monthsBeginningIn`, neo ở `grantedOn` (chưa cấp thì neo 01/01 của `year`), `end` là ngày cuối. `K1` cam kết 12 tháng (`referenceCommitmentMonths = 12`) ngoài phạm vi.

```ts
/** K1 trả tháng: số tháng năm duyệt đã giữ mà quyền không dùng tới; không âm. */
export function unusedApprovalMonthsOf(input: { heldMonths: number; invoicedMonthsBeforeGrant: number; grantedOn: BusinessDate; lastDay: BusinessDate | null; approvalYear: number }): number;
```

Trả phần này ở `SeatReleaseService.afterGrant`, nhánh `K1` mới, lý do `LATE_GRANT`, `reference` `grantAssignment:<assignmentId>` như `K2`: khóa cam kết từ **năm duyệt** (kể cả khi cấp sang năm sau; `give` hiện bỏ qua năm đã qua, nhánh này thì không), chỉ đụng cam kết nguồn `APPROVAL` của năm duyệt, kẹp theo phần còn giữ. `K1` luôn là Request một người (`checkGroupPlan`), `heldMonths` = `amountMonths`. Số tháng có hóa đơn đọc cạnh `confirmedInvoiceIdsByRequests`: số `serviceMonth` phân biệt, một câu cho cả batch. `releasesBeforeGrant` không đổi. Chạy bù ở F9 gọi lại `afterGrant` nên `K1` cũng nằm trong danh sách cấp.

**Đọc dữ kiện** — `settled-next-year.service.ts`:

```ts
/** Các seat nằm trong phạm vi F14; Request hay seat không có mặt trong kết quả thì nơi gọi giữ cách tính cũ. */
settledOf(requests: readonly SettledRequestFacts[], at: { year: number; today: BusinessDate }, tx?: DbTx): Promise<SettledNextYearLookup>;
interface SettledNextYearLookup {
  /** `employeeId` là người của dòng duyệt; Request đơn truyền null. Quyền cá nhân K2 chỉ nối sang kỳ mới của cùng người nên người giữ hiện tại dùng được. null = ngoài phạm vi. */
  of(requestId: string, employeeId: string | null): SettledNextYear | null;
}
interface SeatHold { months: number; monthlyMinor: bigint; extraMonths: number; grantedOn: BusinessDate | null }
/** Phần đã giữ, đọc từ year_start_seat_holds; Request đơn dùng người hưởng của Request. Map rỗng cho một Request = Request không thuộc F14, giữ cách cũ. */
heldOf(tx: DbTx, requestIds: readonly string[], year: number): Promise<ReadonlyMap<string, ReadonlyMap<string, SeatHold>>>;
```

- `SettledRequestFacts`: `id`, `type`, `beneficiaryEmployeeIds`, `planId`, `termMonths`, `termUntilYearEnd`, `expectedEndDate`, `budgetYear`, `amountMonths`, `nextYearAmountMinor`, `monthlyPriceMinor`, `amountCurrency`. Lọc phạm vi theo SPEC ngay đầu hàm; loại gói đọc bằng `CatalogPricingApi.findPlanSeatTargets`.
- **Module:** `RequestsLateGrantReadModule` mới, chỉ import các facade đọc (`CatalogPricingFacadeModule`, `LicensingSeatMonthFacadeModule`, `OrganizationModule`, `DatabaseModule`), export `SettledNextYearService`. `RequestsRoutingFacadeModule`, `RequestsWorkFacadeModule`, `RequestsModule` cùng import module này; nó không import ngược module nào của `requests`. Chạy `pnpm arch:check` ngay sau khi dựng.
- Dòng tiền của nhóm: repo mới trong thư mục, đọc `access_request_line_amounts` của **hai** năm, `held = true` cho năm duyệt, `held = false` cho năm sau. Danh sách người là các dòng đã được duyệt chi, **không** phải `beneficiaryEmployeeIds` (còn cả người bị từ chối). Một người thiếu căn cứ ⟹ cả Request ngoài phạm vi, một `warn`.
- Quyền: thêm `LicensingSeatMonthApi.listSeatTermsOfRequests(requestIds, tx): Promise<{ requestId; employeeId; grantedOn: BusinessDate | null; expectedEndDate: BusinessDate | null }[]>`: bản ghi **gốc** của tác vụ `GRANT` chưa hủy, chưa hỏng, kể cả quyền đã đóng. API này có sẵn ở gốc `licensing/public/` và module facade của nó đã được `RequestsRoutingFacadeModule` import; đặt hàm trong thư mục con mới của `public/` sẽ vướng luật `group-is-private`. Câu SQL ở repo mới cạnh `assignment-seat-month.repo.ts`, đăng ký trong `LicensingSeatMonthFacadeModule`.
- Seat chưa có `grantedOn` mà `today` còn trước `year` ⟹ `of` trả số đã lưu (`months = L`). Từ `year` trở đi ⟹ `N = 0`; chưa có quyền thì `lastDay` = `contractEndDate` từ `OrganizationReadApi.getEmployees`. Seat thuộc F14 **không** dùng hạn dựng từ `termMonths` (`derivedEnd` ở `unclaimedSeatsOf`): Request 2 tháng duyệt 15/10 có 3 tháng lịch, hạn dựng chỉ tới tháng 2.

**Nơi dùng** (không nơi nào tự tính lại):

| Tệp | Đổi |
| --- | --- |
| `requests/year-start-commitments/year-start-commitments-batch.service.ts` | gọi `settledOf` một lần cho cả batch (constructor 7 ⟹ 8 tham số). `commitBatch`: sau `holdYearStart`, ghi `year_start_seat_holds` cho từng seat thuộc F14 của **những Request vừa tạo cam kết**, `months` là số tháng đã đếm thật. **Một** hàm thuần dựng tập tháng thực giữ của mỗi seat (`settled.months` tháng đầu năm, cắt theo ngày cuối đã ghi, ngày đóng thật, ranh giới Request tiếp tục); tổng tiền, dòng tháng và bảng này đều lấy từ tập đó. `unclaimedSeatsOf`, `grantedSeatsOf`: có kết quả ⟹ `savedMinor = amountMinor`, thêm `settled: { months, monthlyMinor }` vào `YearStartSeat`. Tệp còn 27 dòng: dựng map ở `late-grant/`, không ở đây |
| `year-start-commitments.policy.ts` | `yearStartMonthsOf`: seat có `settled` đếm số nhỏ hơn giữa `settled.months` và số tháng tới `lastDayOfSeat` (quyền đóng sớm, hoặc đã có Request tiếp tục). Tiền của seat F14 = số tháng trong tập đó × giá tháng, không qua `keptAmountOf`. Seat `K1`: số tháng tới `lastDayOfSeat` đếm bằng `monthsBeginningIn`, neo ở `grantedOn` (chưa cấp thì 01/01); kết quả 0 ⟹ không giữ tiền; **không** sinh dòng tháng của cam kết (`HoldItem.months` để trống như nay). `year-start-kept-seats.service.ts` dùng cùng cách cắt. `yearStartAmountOf`: giá một tháng của cam kết lấy `settled.monthlyMinor`, để không cần giá ngày 01/01 |
| `year-start-commitments.repo.ts` | `YearStartCandidate` thêm các trường còn thiếu của `SettledRequestFacts` |
| `requests/grant/seat-release.policy.ts` nhánh không có dòng tháng (`K1`) | `revocationBreakdown`: cam kết `YEAR_START` của `K1` có `yearStartMonths` ⟹ tháng cuối của phép tính = `b + yearStartMonths − 1`, tối đa 12, **thay** cho tháng suy từ `lastMonthBeginsOn`. `b` = tháng của `granted_on` khi ngày đó thuộc `commitment.year`, ngược lại `b = 1`. `yearStartMonths = 0` ⟹ không trả gì. `granted_on` lấy từ `listSeatTermsOfRequests`, không lấy ở `year_start_seat_holds` (trống khi chưa cấp lúc quét). Điều chuyển dùng cùng luật. Phép chặn `endsOn > coverage.endDate` giữ nguyên |
| `year-start-kept-seats.service.ts` | thay `keptNumberOf` bằng số tính ra khi có; `savedMinor` lúc duyệt trống vẫn dùng số tính ra |
| `requests/repricing/renewal-boundary.service.ts` | quyền trước thuộc phạm vi ⟹ tháng cuối đã giữ = `heldOf` của đúng người, chưa có thì `settled.months`; xét **trước** nhánh trả `false` cho `GROUP_GRANT` và nhánh trả `true` cho số năm sau trống. `PreviousRequestPricing` thêm các cột còn thiếu |
| `requests/grant/seat-release.policy.ts`, `seat-release.service.ts` | `SeatCoverage` thêm `yearStartMonths?: number`, điền theo `employeeId` từ `heldOf`, đọc **sau** khi đã khóa cam kết và theo `commitment.year` (`give`, `afterTransferEffective`; bản xem trước thì đọc cùng lượt). Đọc trước khi khóa sẽ thấy bảng còn trống trong lúc lượt quét đang ghi. Request có dòng mà người đó không có ⟹ 0; Request không có dòng nào ⟹ như cũ. `monthlyLateGrantBreakdown` nhận thêm `coverage`; hai hàm tính theo tháng bỏ các tháng lớn hơn số này **chỉ khi** `origin === 'YEAR_START'` và `yearStartMonths !== undefined`; 0 ⟹ không trả gì. Người hưởng: thu hồi `task.employeeId`; cấp trễ `afterGrant(tx, requestId, employeeId, facts, now)`, `reportOfGroup` và danh sách của F9 đều có sẵn; điều chuyển, đổi gói thêm `employeeId` vào `RightChain`; `CompletedInPlaceSwitch.newAssignment` thêm `employeeId` cho khoản cấp trễ của Request cấp thay |
| `requests/group-request/group-grant.service.ts` `release`, `group-withdrawal-aftermath.service.ts` `after` | thêm phần năm sau của người đó theo `heldOf`, có `months`, khi cam kết `YEAR_START` còn `HELD`; mỗi năm **một** phần tử `amounts`, `amountMinor` là tổng các tháng. Đối chiếu với cam kết đã khóa: bỏ năm không còn `HELD`, kẹp theo phần còn giữ. Nếu không, khoản năm cũ đã trả hết làm `planRelease` từ chối cả lệnh. `releasedByYear` đang bỏ `months` ⟹ cộng thêm theo tháng. Lệnh trả cả Request (`amounts === undefined`) đã trả hết phần còn giữ, không thêm gì |
| `requests/request-view/request-cost-view.service.ts` | chỉ khi có seat `extraMonths > 0`: năm sau theo `settled`, năm nay = tổng − năm sau; nhóm cộng theo từng người. Chỉ màn chi tiết và ảnh chụp duyệt chi gọi hàm này |
| `budgets/public/budgets.extension-points.ts` `CarriedOverContributions` | thêm `lateGrantCarriesOf(year)`: Request đã có dòng `year_start_seat_holds` ⟹ các dòng `extra_months > 0`, `costCenterId = null`; chưa có ⟹ các seat mà `judgeBatch` tính tiền và có `extraMonths > 0`, kèm Cost Center của nó (`HoldItem` mang theo danh sách này). Chạy thử **trước**, đọc bảng **sau**; Request có trong bảng thì bảng thay toàn bộ kết quả chạy thử của nó, kể cả khi không có dòng tăng. `carried-over.service.ts` gọi **sau** phép kiểm quyền, thay `null` bằng `budget_commitments.cost_center_id` của năm đó, rồi mới lọc theo Cost Center đang hỏi. `rowsOf` không đổi |

Nơi khác đọc `nextYearAmountMinor` là lúc gửi hoặc duyệt, trước khi cấp, nên giữ nguyên; `next-year-budget.service.ts` lấy phần đã duyệt từ bản chạy thử nên tự đúng. Liệt kê kết quả `git grep nextYearAmount` vào PROGRESS.

**Test cũ, chắc chắn đổi** (`test/integration/requests/year-start-commitments-kept.integration-spec.ts`; số lưu lúc duyệt giữ nguyên, chỉ cam kết 2027 đổi vì chưa ai được cấp):

| Ca | Cam kết mới |
| --- | --- |
| `T-RQ2 (K1): 600.000 for 9 months approved on 15/11 …` | 9 × 600.000 = 5.400.000 đ, `seat_monthly_minor` 600.000 |
| `T-RQ2 (K2, 12 months): 375.000 approved on 20/11 …` | 12 × 375.000 = 4.500.000 đ |
| `T-XY1: a group of three at 600.000 for 9 months from 15/11 …` | 3 × 10 × 600.000 = 18.000.000 đ |

`B1A-04` giữ nguyên 11.400.000 đ, với tháng 1 tới 3 có ba seat, tháng 4 tới 8 có hai. **Các ca khác:** ca nào ở `year-start-commitments-batch*.spec.ts`, `year-start-commitments*.integration-spec.ts` đang đòi seat `K2` có số tháng được tính theo giá ngày 01/01 thì đổi theo SPEC, ghi từng ca vào PROGRESS. Bộ dữ liệu thử thiếu giá tháng hoặc `amountMonths` là ngoài phạm vi F14, kỳ vọng giữ nguyên.

### F9 — một listener trả bù

- `requests/grant/year-start-catch-up.listener.ts` **thay** `in-place-switch-year-start.listener.ts`; tên đăng ký `year-start-catch-up`. Nội dung cũ thành một trong bốn loại; spec cũ chuyển theo, giữ kỳ vọng.
- Trình tự: đọc bốn danh sách → gom mọi `requestId`, gồm Request tiếp tục dùng của từng chuỗi (`requestIdsCovering`, và phạm vi của `loadTransferFacts`) → `lockForYearStartCatchUp` **một** lần → điều chuyển → thu hồi → đổi gói tại chỗ → cấp muộn. Điều chuyển đi trước vì `afterRevocation` bỏ qua cam kết đã trả lúc điều chuyển.
- `licensing/public/licensing-open-grants.api.ts`:

```ts
listOrdinaryCompletedFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate): Promise<{
  revocations: readonly RevocationTaskFacts[];            // status COMPLETED, có `completed`
  grants: readonly { requestId: string; employeeId: string; facts: GrantOutcomeFacts }[];
}>;
```

  Bỏ tác vụ đổi gói tại chỗ ở cả hai danh sách. `completed` dựng bằng đúng hàm lúc hoàn tất dùng (`RevocationAftermath.completedOf`), không viết bản thứ hai. `open-grant-task.repo.ts` còn 33 dòng ⟹ câu SQL mới ở repo mới trong `licensing/provisioning/open-grants/`.
- Điều chuyển: `requests` không được import `personnel` (tầng cao hơn). Mở `YearStartTransferReader` (`Contributions`) ở `requests/public/requests.extension-points.ts`; `personnel/transfer-effect/` bind, trả `TransferReleaseInput` dựng từ `snapshot_before` của hồ sơ có `effective_on` từ `YYYY-01-01` đã áp. Hồ sơ không có ảnh chụp ⟹ bỏ qua.

> **Điểm dừng 2:** như Điểm dừng 1, thêm `personnel` (điều chuyển) và luồng hủy dòng của Request nhóm (`BeneficiaryGoneClosing.cancelLine`); `GroupWithdrawalAftermath` thử ở mức service.

## Nhánh 3

### F4 — lọc trả lại được

- `budgets/public/budgets.extension-points.ts` `CommitmentReleaseGuard.openRequestIdsOf(requestIds: readonly string[], tx?: DbTx): Promise<ReadonlySet<string>>`; `requests/spend/commitment-release.listener.ts` cài đặt, dùng chung hằng `ENDED`.
- `budgets/commitment/commitment.dto.ts` `releasable`, `refine` với `state` chỉ khi `releasable` là `true`; `false` như không gửi. `CommitmentService.list`: áp phạm vi người đọc → lấy `requestId` phân biệt của cam kết `HELD` khớp bộ lọc → hỏi cổng **một** lần → loại các Request còn mở ở cả câu đọc trang lẫn câu đếm. Hai tệp chính sát trần 500 ⟹ câu đọc mới ở repo mới trong `budgets/commitment/`.
- Test cũ: mock cổng ở `commitment-release-residual.service.spec.ts`, `commitment-monthly.service.spec.ts` thêm hàm mới.

### F6 — số cơ sở

- `licensing/assignment/assignment.repo.ts` `countHoldingByHolder` (còn 2 dòng: thêm trường vào `groupBy` có sẵn), `assignment.service.ts`, `licensing/public/licensing.types.ts` `SeatHolding`: thêm `roleRight: boolean`. Nơi gọi khác của `countSeatsByHolderOfSubscriptions` gộp lại như cũ.
- `budgets/cycle/baseline.policy.ts`: `allocateSeats` thêm `roleRightByPlan`; `poolSeats` nay trả `null` khi không còn seat trống ⟹ dòng kho chỉ bỏ khi trống, khẩn cấp **và** theo vai đều 0. `baseline.service.ts` `poolRowOf`, `cycle.dto.ts` (`seatsRoleRight`, `roleRightAnnualCost`) cạnh hai trường khẩn cấp.
- Test cũ: `baseline.service.spec.ts`, `budget-baseline-basis.http-spec.ts` thêm trường vào phần dựng cảnh.

### F8, F10 — migration

Một migration:

1. ba cột ở `budget_review_periods`, thêm vào hàm guard bản mới nhất;
2. `budget_version_decisions_role_check` thêm `FINANCE`, giữ đủ các vai đang có;
3. tắt trigger `budget_version_decisions_no_update_delete`, sửa hàng cũ, bật lại; chỉ sửa hàng có `budget_adjustments.created_version_id = version_id`, cùng người quyết, **và** có dòng audit `BUDGET_ADJUSTMENT.TRANSFERRED` với `resource_id` là lệnh đó. Không lọc theo `kind`, không xét vai hiện tại.

- F8: `prisma/models/budgets.prisma`; `budgets/review/budget-review-pool-watch.service.ts` (`SharedPoolFigures`, `figuresOf`), `budget-review-period-writer.service.ts`, `budget-review.repo.ts`, `budget-review.dto.ts`, `budget-review-query.service.ts`.
- F10: `VersionAdjustmentCreationService` nhận `deciderRole` từ `budget-adjustment-apply.service.ts`, nơi biết ai quyết; không suy từ `actor.roles`.
- Test cũ: `budget-constraints.integration-spec.ts` đang đòi CHECK từ chối `FINANCE` ⟹ nay nhận; vai lạ vẫn bị từ chối.
- Kiểm: `pg_get_constraintdef`, thân trigger trước và sau; trigger đã bật lại (`pg_trigger.tgenabled`); UPDATE thường vẫn bị chặn.

### Đóng nợ

- #17: test theo SPEC mục 4. #18: không đổi mã. #14: dẫn bằng chứng đếm và CHECK của lát E2; chưa có ⟹ để mở.

## Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- budgets requests licensing catalog personnel
pnpm test:http && pnpm openapi:export
```

CI, nightly xanh ở đúng SHA cuối của từng nhánh. README `budgets`, `requests`, `licensing`, `catalog`, `personnel`. PROGRESS: bảng VD ⟹ test, MUT đã chạy, GAP, số seed thay đổi kèm lý do.

## Chỗ dễ sai

1. Tính lại tháng cũ sau khi đổi giá: phần chênh phải vào _điều chỉnh kỳ trước_, không ghi đè số đã ký.
2. Thuê bao gia hạn trễ hai kỳ liền: cả hai khoản đầu kỳ đều phải hiện.
3. Lượt đầu năm chạy lại sau lỗi giữa chừng: cam kết đã tạo ở lượt trước, phần trả bù vẫn đúng một lần.
4. Gói có 2 seat: 1 theo vai, 1 trống. Seat trống là 1, không phải 2 hay 0.
5. F14: quyền đã chuyển người giữ hoặc đã đóng. Ngày cấp và ngày cuối lấy ở bản ghi **gốc**; seat còn đứng ở 01/01 hay không vẫn theo `seatCountsOn` như nay.
6. Quyền cấp trễ **trong cùng năm** (không vắt qua năm) không đổi gì.
7. Tác vụ cấp tạo quyền từ tháng 12 nhưng hoàn tất tháng 1: `granted_on` trống ở 01/01 ⟹ `N = 0`, và `S` theo ngày cuối đã ghi lúc tạo quyền (VD-F14n); hoàn tất không dựng lại ngày cuối.
