# PLAN Đợt 7, phần A — dữ liệu demo chạy được năm 2027

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans` (hoặc `subagent-driven-development`), đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.5 cùng lúc: bảng VD và MUT nằm ở đó.

- **Bản:** 0.2 (30/12/2026), bản nháp. Chưa EGM, chưa giao code. Theo SPEC 0.6; Owner đã chốt `D30-5` → `D30-9`.
- **Mục tiêu:** nạp seed ở bất kỳ ngày nào của năm 2027 ra mã 0, nạp lại ra mã 2, và dữ liệu đủ để diễn năm luồng cùng ba tính năng AI.
- **Cách làm:** hai chặng. Chặng 1 (Task 1 → 6): sửa một công thức ngân sách, còn lại là test, bảng dữ liệu demo và CI; gộp được ngay. Chặng 2 (Task 7 → 9): dữ liệu hai năm trước. Không đổi API, không migration, không đổi luật nghiệp vụ.
- **Mã đối chiếu:** `origin/int/d6` `8a47609b4`. Khi bắt đầu, dò lại số dòng vì Bảo và Neon còn sửa.

## Ràng buộc chung

- Nhánh `fix/d7-seed` tách từ `origin/int/d6-dev` **sau khi** đợt 1 của Bảo (`fix/d6-bao-r1`) đã gộp; gộp lại vào `int/d6-dev`. Chặng 2 ở nhánh `feat/d7-seed-history`, tách từ `int/d6-dev` sau khi chặng 1 đã gộp, để bản sửa lên `dev` cùng Đợt 6. Điều phối đưa sang `int/d6`.
- Chỉ sửa `src/cli/seed/`, `test/`, `.github/workflows/`, `docs/guides/seed.md`, README của seed. Chặng 2 được thêm lớp `LocalDemo…Api` và khai trong module `…LocalSeedFacadeModule`; ngoài chỗ đó, cần sửa `src/modules/` ⟹ GAP, dừng.
- Không ghi ngày cứng của năm vào bộ dữ liệu; chỉ dùng số ngày so với D0.
- Tệp tối đa 500 dòng, hàm tối đa 60 dòng (`eslint.config.mjs`).
- Mỗi VD có test mang tên mã đó. Mỗi task một commit; test đỏ đúng lý do trước khi sửa.
- Không nạp seed vào VPS. Không gọi AI thật: seed đòi `AI_PROVIDER_MODE=SIMULATED`.

## Điểm dễ sai, đã gán vào task

1. Nạp vào ngày 28, 29, 30, 31 của tháng: phép cộng tháng có thể lệch (Task 5).
2. Người chạy đặt cả bốn hộp thư thật, trong đó Finance đang giữ ghế (Task 3).
3. Demo sau ngày nạp một ngày: màn số liệu dùng báo thiếu (Task 4).
4. Bảng dữ liệu demo ghi một đằng, DB một nẻo mà test vẫn xanh (Task 4).
5. Đồng hồ ứng dụng giả còn DB giờ thật: thẻ AI chạy lại mãi (Task 5 đổi giờ cả hai).

## Tệp

| Tệp                                                                                                              | Việc                          |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `src/cli/seed/steps/budget-targets.ts`, `.spec.ts`                                                               | Task 1                        |
| `test/support/seed-year-start.ts` (mới), `.spec.ts`                                                              | Task 2: hai phép đo tùy tháng |
| `test/integration/installation/seed-rerun.integration-spec.ts`                                                   | Task 2                        |
| `test/integration/installation/seed-real-mailboxes.integration-spec.ts` (mới)                                    | Task 3                        |
| `src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md`, `README.md`                                              | Task 4                        |
| `test/support/demo-data-map.ts` (mới), `.spec.ts`; `test/support/seed-v6-queries.ts`                             | Task 4                        |
| `test/integration/installation/seed-demo-people.integration-spec.ts` (mới)                                       | Task 4                        |
| `test/config/release-clock-suites.cjs`, `.github/workflows/nightly.yml`, `test/README.md`, `docs/guides/seed.md` | Task 5                        |

### Task 1: ngân sách phòng đèn xanh (A2)

**Dùng cho task sau:** `baseFor(fixture, department, today): BaseChoice | null` giữ nguyên chữ ký.

- [ ] **Bước 1.** Thêm vào `budget-targets.spec.ts`, cạnh nhóm `baseFor`:
  - `VD-7A2b`: với mỗi ngày của 2027 và 2028, lấy `choice = baseFor(F, 'ITO', day)`. Tính lại đèn bằng `lightOf` khi dự báo và tiền chi cùng nhân 0,9, 1, 1,1: luôn `GREEN`. Từ tháng 2, `choice.base <= baseFor(F, 'ITO', '<năm>-01-01').base`. Mốc: `2027-01-02` 88_000_000, `2027-02-15` 86_000_000, `2027-03-15` 85_000_000, `2027-06-30` 68_000_000, `2027-12-31` 25_000_000. `lightOf` chưa xuất: thêm `export`.
  - `VD-7A2c`: bộ dữ liệu `{ ...F, requests: [], seats: <các ghế của NV-ITOH, endInDays: 1> }`; ngày `2027-02-15` và `2027-03-15` đều ra `base` 15_000_000, `light` `GREEN`.
  - `VD-7A2`: với mỗi ngày của 2027 và 2028, mỗi phòng trong `F.budgets`, chạy lần lượt `checksOf` trên ngân sách mà `budget.steps.ts` sẽ chọn; mỗi phép kiểm ra đúng `wanted`. Ngân sách chọn theo thứ tự `tightPlanFor`, `baseFor`, `tightBaseFor`, `baseForFixedBudget`.
- [ ] **Bước 2.** Chạy `pnpm test -- budget-targets`. Phải đỏ: `VD-7A2b` ở `2027-02-15` (nay 789 triệu). `VD-7A2` xanh ngay vì Đợt 6 đã sửa; giữ để chặn hỏng lại.
- [ ] **Bước 3.** Đổi `targetOf` thành `targetOf(light: 'UNDER' | 'GREEN' | 'YELLOW', figures: { forecast: number; spent: number; month: number }): number`. Nhánh `GREEN` trả `max(forecast × 1,2; spent × 12 ÷ (1,1 × month) × 1,1)`; `month < 1` chỉ dùng số đầu. `UNDER`, `YELLOW` giữ nguyên. `chooseBase` truyền `expected.spentThrough`, `expected.month`. Sửa chú thích của hàm.
- [ ] **Bước 4.** Chạy lại: xanh. Ca cũ nào đổi số thì giải thích từng số trong thân commit theo `SPEC A2: <cũ> ⟹ <mới>`. Ngày `2026-12-26` ITO vẫn 25_000_000.
- [ ] **Bước 5.** Chạy MUT-7A1, MUT-7A2, MUT-7A3; ghi dòng đỏ vào `PROGRESS-D7-SEED.md`. Commit `fix(seed): size green budgets from spent and forecast separately`.

### Task 2: phép đo đầu năm (A8)

**Tạo ra:** trong `test/support/seed-year-start.ts`
`expectedPoolRatio(today: string): { min: number; max: number }` và `K1_REQUEST_GRANTS_EXCLUDED_SQL: string`.

- [ ] **Bước 1.** Unit: `expectedPoolRatio('2027-01-02')` và `('2027-01-31')` ra `{ min: 0, max: 0 }`; `('2027-02-01')` và `('2026-12-26')` ra `{ min: 0.85, max: 0.95 }`. Chạy, đỏ vì chưa có hàm.
- [ ] **Bước 2.** Viết hàm, dùng lại `lastClosedMonth` của `budget-targets.ts`. `K1_REQUEST_GRANTS_EXCLUDED_SQL` là điều kiện bỏ `license_assignments` có gói `K1` và được cấp từ một Request; đọc cột nối thật trong `prisma/schema` trước khi viết.
- [ ] **Bước 3.** Trong `seed-rerun`: `endDatesBeforeTheFloor` thêm điều kiện trên; `VD-12` dùng `expectedPoolRatio`; `VD-3` khi chưa khép tháng nào thì đòi `companySpent` và `spendTimingDifference` đúng bằng 0, còn lại giữ `> 0` và 5 %. Thêm mã `VD-7A8` vào tên hai ca.
- [ ] **Bước 4.** Chạy `seed-rerun` ở giờ thật. Rồi đẩy nhánh tạm `mut/d7-jan` chạy ở `2027-01-02 05:00:00` UTC (Task 5 có sẵn cách đặt giờ): cả tệp xanh. Commit.

Tỷ lệ kho ở tháng 2 tới tháng 12 chưa từng đo. Task 5 ra số ngoài 85 tới 95 % ⟹ ghi GAP kèm số từng ngày, **không** nới ngưỡng.

### Task 3: bốn hộp thư thật (A6)

- [ ] **Bước 1.** Viết `VD-7A4`: đặt `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`, `SEED_DEMO_SPENDING_APPROVER_EMAIL`, `SEED_DEMO_SUPER_ADMIN_EMAIL` thành bốn địa chỉ `*.example` khác nhau, trả lại biến ở `afterAll`. Nạp trên DB trống: mã 0; nạp lại: mã 2; số hồ sơ `UNMATCHED_IDENTITY:OPEN` bằng 1 như khi không đặt biến; khuyến nghị theo nhóm và trạng thái bằng bảng `ghostRecommendations` của `seed-rerun`. Dùng `seedCalendarHarness` nếu tháng hiện tại cho phép, không thì dựng như `seed-rerun`.
- [ ] **Bước 2.** Chạy. Xanh thì giữ làm test chặn, chạy MUT-7A5 cho đỏ. Đỏ thì đó là lỗi #97 còn sót: tìm nguyên nhân ở `reportEmailOf` và chỗ ghi định danh của ghế, sửa trong `src/cli/seed`, ghi GAP. Commit.

### Task 4: bảng dữ liệu demo, người diễn, AI (A5, A9, A10)

**Tạo ra:** trong `test/support/demo-data-map.ts`
`interface DemoMapRequest { key: string; holder: string; plan: string; state: string }`,
`parseDemoMapRequests(markdown: string): DemoMapRequest[]`,
`demoMapRequestMismatches(rows: DemoMapRequest[], actual: DemoMapRequest[]): string[]`.

- [ ] **Bước 1.** Unit `VD-7A5b`: hàm đọc một dòng Request của bảng ra đủ bốn trường; đổi gói của `R21` thành ChatGPT Business thì `demoMapRequestMismatches` trả đúng một dòng có chữ `R21`.
- [ ] **Bước 2.** Sửa `DEMO-DATA-MAP.md`: mọi dòng Request ghi `` `[W8-Rnn]` (`NV-xxx · <Ứng dụng> <Gói>`) `` đúng tên trong danh mục, một trạng thái. Sửa `R21`, `R25`, số phiên bản năm Y thành 5. Thêm mục _Người để thao tác trực tiếp_ (`MF-2` `NV-DES1`; `MF-3` `NV-ENG2`; câu cảnh báo về `NV-ITO2`) và ba dòng AI: `NV-ENGH` mở thẻ `R06`, `NV-CEO` mở thẻ `R22`, `NV-ITA1` mở hóa đơn đầu tiên của `documents.ts` có `reading.outcome = 'OK'`. README: bảng ngân sách bỏ số cứng, ghi cách tính và lệnh xem số.
- [ ] **Bước 3.** `queryVd16DemoMapMismatches` bỏ mảng `reqs` viết tay, đọc bảng bằng `parseDemoMapRequests` rồi so với DB (người thụ hưởng, ứng dụng và gói, trạng thái). Chạy `VD-7A5` trong `seed-rerun`: xanh.
- [ ] **Bước 4.** `seed-demo-people.integration-spec.ts`, một lần nạp cho cả ba ca:
  - `VD-7A9`: `GET /employees/:id/usage-software/:applicationId` của `NV-ENG2` với Claude Code, `from` D0 − 29, `to` D0 ⟹ `HAS_DATA`; dời đồng hồ sang D0 + 1, `to` D0 + 1 ⟹ `PARTIAL`.
  - `VD-7A10`: `NV-DES1`, `NV-ENG2` mỗi người có quyền đang dùng ở ít nhất hai ứng dụng; không có `offboarding_cases` hay `department_transfers` chưa đóng.
  - `VD-7A11`: thẻ của `R06` (đăng nhập `NV-ENGH`), `R22` (`NV-CEO`) có `provisional = false`; lượt đọc của hóa đơn trong bảng demo đã xong và có trường điền sẵn.
- [ ] **Bước 5.** Chạy MUT-7A6. Commit.

### Task 5: chạy ở nhiều ngày và bỏ đồng hồ 2026 (A1, B6)

- [ ] **Bước 1.** `nightly.yml`: job `seed-dates`, `strategy.matrix.utc` gồm `2027-01-02 05:00:00`, `2027-01-31 05:00:00`, `2027-02-28 05:00:00`, `2027-06-30 05:00:00`, `2027-12-31 05:00:00`, `fail-fast: false`, 40 phút. Chép các bước của `integration-release-clock`, đổi giờ bằng `./.github/actions/test-clock` với `utc: ${{ matrix.utc }}`. Chạy `installation/seed.integration-spec.ts` và `installation/seed-rerun.integration-spec.ts`: hai tệp này đã kiểm mã 0, mã 2, `partial`, trạng thái từng Request (`VD-7A1`).
- [ ] **Bước 1b.** Thêm `VD-7A3` vào `seed-rerun`, tự chọn vế theo tháng của ngày chạy: đã khép ít nhất một tháng thì dùng `historicalSpendOf` và đòi hai phòng khác 0 ở tháng vừa khép; tháng 1 thì đòi thực chi năm nay bằng 0.
- [ ] **Bước 2.** Chạy job này trên nhánh **trước khi** làm bước 3. Mỗi ngày đỏ: tìm nguyên nhân. Lỗi của seed thì sửa trong task này, thêm VD vào PROGRESS; lỗi do sản phẩm thì GAP, dừng.
- [ ] **Bước 2b.** Chạy MUT-7A4 trên nhánh tạm `mut/d7-start` với ngày `2027-01-02`; ghi dòng đỏ.
- [ ] **Bước 3.** Bỏ bốn suite seed khỏi `parallel` và `seed-check-runtime` khỏi `serial` trong `release-clock-suites.cjs`, sửa chú thích đầu tệp; `run-release-clock.cjs` phải bỏ qua nhóm rỗng (`if (suites.length === 0) continue;`), vì Jest không có đường dẫn nào thì thoát mã 1. Bỏ hai bước đổi giờ của job `flows` ở `nightly.yml`.
- [ ] **Bước 4.** `docs/guides/seed.md`: bỏ đoạn _Tạm dừng reset từ 01/01/2027_, ghi năm ngày đã kiểm và câu _nạp trong ngày demo_. `test/README.md`: cập nhật bảng job.
- [ ] **Bước 5.** CI đủ và nightly xanh đúng SHA cuối, kèm một lượt CI ở đồng hồ `2027-01-08` (ngày bảo vệ). Commit.

### Task 6: số khớp giữa các màn (A7)

Đây là lý do chính nhóm phải bảo vệ lại (FB-19, FB-20). Đợt 1 đã sửa luật và có test trên dữ liệu dựng riêng; task này kiểm trên **đúng dữ liệu demo**. Làm trước Task 5 bước 5.

- [ ] **Bước 1.** Thêm vào `seed-demo-people.integration-spec.ts`:
  - `VD-7A6`: Super Admin gọi `POST /department-transfers/preview` cho `NV-ENG2`, ngày hiệu lực D0. `grantSummary.waitingGrant + granting` bằng số dòng trả phí của người đó ở hàng việc cấp quyền của IT có trạng thái chờ hoặc đang làm. `openRequestsToCancel.length + provisioningInFlight.length` bằng `openRequestCount` của `GET /departments/:id/employees/:employeeId`.
  - `VD-7A6b`: chạy **cuối tệp** vì có ghi. `POST /department-transfers` cùng dữ liệu, gọi lượt có hiệu lực (`TransferEffectSweeper`), đọc `GET /department-transfers/:id`: `moneyBack` bằng bản xem trước ở cả ba dòng, `total` lớn hơn 0.
- [ ] **Bước 2.** Chạy. Xanh ⟹ commit `test(seed): compare the demo figures across screens`. Đỏ ⟹ **lỗi sản phẩm**, không sửa kỳ vọng và không sửa dữ liệu cho khớp: ghi GAP kèm hai số và route, báo điều phối ngay.

## Chặng 2 — dữ liệu hai năm trước (A3)

### Task 7: ngày bắt đầu, ghế và ngân sách tháng 12

**Tệp:** `demo-fixture.types.ts`, `shared-demo-v5/catalog.ts`, `steps/catalog.steps.ts`, `steps/baseline.steps.ts`, `steps/budget-targets.ts` và spec của chúng; tệp mới `steps/seat-history.policy.ts`.

**Tạo ra:** trong `seat-history.policy.ts`
`historyYears(today: string): [number, number]` (Y−2, Y−1);
`seatHistoryOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, subscriptionKey: string, planKey: string): { opening: number; steps: { effectiveOn: string; delta: number }[] }`;
`departmentSpendOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, year: number): Map<string, number>`.

- [ ] **Bước 1.** Unit: `VD-7H1` (đúng mười số của SPEC, ngày 08/01/2027); `VD-7H6`; `seatHistoryOf` của `m365` cộng lại bằng 12, mỗi bước là ngày 1 của tháng, không bước nào âm.
- [ ] **Bước 2.** `DemoSubscription` thêm `history?: { yearsAgo: 1 | 2; month: number }`; khai theo bảng A3. `monthlyDates` có `history` thì `startDate` là ngày 1 của tháng đó. Bỏ `startMonthsAgo` của `github`, `jira`. `grantedOnOf` bỏ `DEFAULT_GRANTED_DAYS_AGO`.
- [ ] **Bước 3.** `seatHistoryOf`: số ghế tháng m bằng số lớn nhất của tháng trước và số người giữ tới hết tháng m, ít nhất 1, nhiều nhất số hiện nay; ngày 01/01/Y đưa về số hiện nay. Thuê bao nhiều dòng thì tính từng dòng.
- [ ] **Bước 4.** `RESERVE_PERCENTS` thêm `1.75, 1.5, 1.25, 1, 0.75, 0.5` vào **cuối** danh sách, để những ngày đang có kết quả không đổi.
- [ ] **Bước 5.** `VD-7A2b` đổi hai mốc cuối thành `2027-06-30` 80_000_000 và `2027-12-31` 70_000_000, `2026-12-26` thành 70_000_000; các mốc khác giữ nguyên. Sửa ca `VD-L1` về GitHub: ngày bắt đầu lùi về 2025 làm danh sách kỳ thiếu khác đi ở 305 ngày của năm 2027. Các kỳ cũ hơn tháng −3 do hóa đơn lịch sử của Task 9 phủ, nên ca này kiểm hai kỳ −3, −2 sau khi trừ các tháng đã có hóa đơn. Commit.

### Task 8: đường ghi số ghế và ngân sách năm cũ

**Tạo ra:**

- `LocalDemoSeatHistoryApi.record(tx: DbTx, input: { subscriptionLineId: string; steps: { effectiveOn: BusinessDate; delta: number }[]; operatorReference: string }): Promise<number>` ở `src/modules/catalog/public/local-demo/`, khai trong `CatalogLocalSeedFacadeModule`.
- `LocalDemoPastBudgetApi.recordClosedYear(tx: DbTx, input: { organizationId: string; year: number; ceilingMinor: bigint; poolReserveMinor: bigint; versions: { costCenterId: string; baseMinor: bigint; reserveMinor: bigint }[]; financeEmployeeId: string; approverEmployeeId: string; operatorReference: string }): Promise<'RECORDED' | 'PRESENT'>` ở `src/modules/budgets/public/`, khai trong `BudgetsLocalSeedFacadeModule`.

Các bước:

- [ ] **Bước 1.** Đọc trước: `seat-ledger.service.ts` (`openLines`, `insertLedgerRow`), ba trigger `seat_changes_*`, `year-end.service.ts`, `VersionRepo.insert`, `expire`, `CycleRepo.insert`, các CHECK `budget_versions_*`. Trigger hay CHECK nào chặn ⟹ GAP, dừng; **không** tắt trigger.
- [ ] **Bước 2.** Test integration: ghi lùi hai bước cho một dòng rồi đọc số ghế theo tháng; ghi năm 2025 rồi đọc ngân sách ra đúng số, gọi lần hai ra `PRESENT`; từ chối năm chưa kết thúc, ngày không trước hôm nay, `delta` không dương. `VD-7H4` chạy cùng tệp.
- [ ] **Bước 3.** Viết. Phiên bản: `kind` `INITIAL`, `origin` `BASELINE_NO_PROPOSAL`, cuối cùng `EXPIRED` với `neverCurrent = false`; ngày tạo, gửi, duyệt, ban hành trong tháng 12 của năm trước đó, `expiredAt` là 01/01 năm sau. Có dòng quyết định của Người duyệt chi để màn chi tiết hiện ai duyệt. Dùng chung khóa năm (`BudgetYearLockRepo`) như lượt đóng năm. Audit: `DEMO_DATASET.SEAT_HISTORY_RECORDED`, `DEMO_DATASET.PAST_BUDGET_RECORDED`.
- [ ] **Bước 4.** Kiểm không module nào của API hay worker nạp hai lớp này (`pnpm arch:check`, test đồ thị module). Commit.

### Task 9: bước seed lịch sử

- [ ] **Bước 1.** `steps/history.steps.ts`, ba bước theo thứ tự: `history.seats` (sau `catalog.subscriptions`, trước nhập ghế), `history.budgets` (sau khi tính seat-tháng), `history.invoices` (sau `demo.purchase-invoices`). `chargeClosedSeatMonths` gọi cho mọi tháng đã khép từ 01/(Y−2).
- [ ] **Bước 2.** Mở rộng `historicalInvoiceSpecs` cho mọi tháng từ ngày bắt đầu, số lượng lấy từ `seatHistoryOf`, `issuedOn` trong tháng dịch vụ (luật: tháng dịch vụ cách ngày hóa đơn không quá 12 tháng). Giữ nguyên các kỳ để trống dành cho `demo.invoice-period-tasks`. Đi qua API thật: nộp rồi ký.
- [ ] **Bước 3.** `DemoRunInput` thêm `history?: boolean`, mặc định bật. Chỉ `seed-rerun` tắt, vì bộ này nạp qua đường truyền chậm 100 ms với giới hạn 600 giây. Suite mới `seed-history.integration-spec.ts` bật và kiểm `VD-7H1`, `VD-7H2`, `VD-7H3`, `VD-7H5`, `VD-7H7`, nạp lại mã 2.
- [ ] **Bước 4.** Đo thời gian nạp trước và sau, ghi vào PROGRESS. Lâu hơn gấp đôi ⟹ GAP kèm số đo và chỗ tốn nhất. Số đếm cũ nào đổi (`seed-calendar` chờ đúng hai năm ngân sách, nay thành bốn) thì giải thích từng số.
- [ ] **Bước 5.** Thêm suite mới vào job `seed-dates`. Chạy MUT-7H1, MUT-7H2, MUT-7H3. README, `DEMO-DATA-MAP.md` thêm mục _Dữ liệu năm cũ_ gồm câu trả lời khi hội đồng hỏi. Commit.

## Xong khi

- Mọi VD-7A, VD-7H, MUT-7A, MUT-7H có bằng chứng trong `PROGRESS-D7-SEED.md`: run id, dòng đỏ của từng đột biến.
- Bảng GAP đã được trả lời.
- Điều phối review đủ 16 dòng, rồi Owner đồng ý mới nạp lại VPS. **Nạp lại VPS xóa dữ liệu demo đang có.**

## Không làm trong PLAN này

Phần B1 → B5 (chia nhóm test, bốn luồng); Test Report FB-28, FB-29; slide; lời dẫn trong kịch bản demo.

## Còn mở trước khi giao

EGM và readiness bằng subagent Opus thay Codex (`D25-24`). Sau đó điều phối soạn prompt giao code kèm khối luật cứng.
