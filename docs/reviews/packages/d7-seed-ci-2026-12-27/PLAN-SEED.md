# PLAN Đợt 7, phần A — dữ liệu demo chạy được năm 2027

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans` (hoặc `subagent-driven-development`), đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 1.2 cùng lúc: bảng VD và MUT nằm ở đó.

- **Bản:** 0.10 (31/12/2026), theo SPEC 1.2: sửa theo [egm/09](egm/09-seed-moi-va-7c-opus-2026-12-31.md); nhánh gốc đổi sang `int/d6`. Bản 0.9: thêm Task 4b và Task 10 (`D31-27`, `D31-32`). Bản 0.8: **chặng 2 đạt readiness** ([egm/08](egm/08-seed-chang-2-xac-nhan-opus-2026-12-31.md)), thêm ba chỗ nhỏ của lượt đó. Bản 0.7 sửa theo [egm/06](egm/06-seed-chang-2-readiness-opus-2026-12-31.md) (4 Required); chặng 1 không đổi. Bản 0.6 (30/12/2026), theo SPEC 1.0: bỏ ba ngày nạp thử ngoài tháng 1 (`D30-25`), đưa Task 1 xuống cuối chặng 1. **Chặng 1 đạt readiness** ([egm/03](egm/03-readiness-0.8-opus-2026-12-30.md)); chặng 2 sửa theo lượt đó, phải kiểm lại một lượt trước khi giao. Bản 0.4 sửa theo [egm/02](egm/02-light-0.7-opus-2026-12-30.md): thêm Task 0, bỏ chênh hóa đơn khỏi Dự phòng kho, đường ký không gửi thư, test cảnh diễn trên dữ liệu có lịch sử. Bản 0.3 sửa theo [egm/01](egm/01-main-0.6-opus-2026-12-30.md): đổi thứ tự Task 5 và 6, thêm Dự phòng kho theo ngày nạp, viết lại chặng 2. Chưa giao code.
- **Mục tiêu:** nạp seed ở bất kỳ ngày nào của năm 2027 ra mã 0, nạp lại ra mã 2, và dữ liệu đủ để diễn năm luồng cùng ba tính năng AI.
- **Cách làm:** hai chặng. Chặng 1 (Task 0 → 6): sửa hai công thức ngân sách, còn lại là test, bảng dữ liệu demo và CI; gộp được ngay. Chặng 2 (Task 7 → 9): dữ liệu hai năm trước. Không đổi API, không migration, không đổi luật nghiệp vụ.
- **Mã đối chiếu:** `origin/int/d6` `53900c9be`. Khi bắt đầu, dò lại số dòng vì Bảo và Neon còn sửa.

## Thứ tự

Chặng 1: Task 0 → 2 → 3 → 4 → 4b → 5 → 6, rồi Task 1. Task 1 chỉ đổi số khi nạp **từ tháng 2**, nên không chặn buổi bảo vệ; hết giờ thì bỏ Task 1. Chặng 2 dùng `idleCostOf` của Task 1 bước 6, nên làm chặng 2 thì phải làm xong Task 1.

## Ràng buộc chung

- Nhánh `fix/d7-seed` tách từ `origin/dev` (đã có Đợt 6, 01/01/2027); vào `dev` bằng PR riêng. Kiểm trước khi bắt đầu: `git grep -n creditPaper origin/dev -- src` và `git grep -n sellerNameMatches origin/dev -- src` đều có kết quả. Chặng 2 ở nhánh `feat/d7-seed-history`, tách từ `origin/dev` sau khi chặng 1 đã gộp. `ci.yml`, `nightly.yml`, `test/README.md`: gói 7B sửa trước; 7B vào `dev` rồi mới sửa.
- Chỉ sửa `src/cli/seed/`, `test/`, `.github/workflows/`, `docs/guides/seed.md`, README của seed. Chặng 2 được thêm hai lớp `LocalDemo…Api`, khai trong module `…LocalSeedFacadeModule`, và hai hàm gọi chúng ở `src/modules/installation/public/demo-accounts.api.ts` (chỗ duy nhất mở giao dịch và ghi audit cho lệnh seed), cùng một hàm ở `LocalDemoSigningChallengeApi`, một hàm ở `LocalDemoConfirmationChallengeApi`, và hai dòng ở `src/modules/audit/action-catalog/audit-action-catalog-core.types.ts`; ngoài chỗ đó, cần sửa `src/modules/` ⟹ GAP, dừng.
- Không ghi ngày cứng của năm vào bộ dữ liệu; chỉ dùng số ngày so với D0.
- Tệp tối đa 500 dòng, hàm tối đa 60 dòng, không tính dòng trống và chú thích (`eslint.config.mjs`).
- Mỗi VD có test mang tên mã đó. Mỗi task một commit; test đỏ đúng lý do trước khi sửa.
- Không nạp seed vào VPS. Không gọi AI thật: seed đòi `AI_PROVIDER_MODE=SIMULATED`.

## Điểm dễ sai, đã gán vào task

1. Nạp vào ngày 28, 29, 30, 31 của tháng: phép cộng tháng có thể lệch (Task 6).
2. Người chạy đặt cả bốn hộp thư thật, trong đó Finance đang giữ ghế (Task 3).
3. Demo sau ngày nạp một ngày: màn số liệu dùng báo thiếu (Task 4).
4. Bảng dữ liệu demo ghi một đằng, DB một nẻo mà test vẫn xanh (Task 4).
5. Đồng hồ ứng dụng giả còn DB giờ thật: thẻ AI chạy lại mãi (Task 6 đổi giờ cả hai).

## Tệp

| Tệp                                                                                                                                                                                                                                                                                                       | Việc                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `src/cli/seed/steps/budget-targets.ts`, `finance.steps.ts`, `pool-reserve.policy.ts` (mới) và spec                                                                                                                                                                                                        | Task 1                        |
| `test/support/seed-year-start.ts` (mới), `.spec.ts`                                                                                                                                                                                                                                                       | Task 2: hai phép đo tùy tháng |
| `test/integration/installation/seed-rerun.integration-spec.ts`                                                                                                                                                                                                                                            | Task 2                        |
| `test/integration/installation/seed-real-mailboxes.integration-spec.ts` (mới)                                                                                                                                                                                                                             | Task 3                        |
| `src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md`, `README.md`                                                                                                                                                                                                                                       | Task 4                        |
| `test/support/demo-data-map.ts` (mới), `.spec.ts`; `test/support/seed-v6-queries.ts`                                                                                                                                                                                                                      | Task 4                        |
| `test/integration/installation/seed-demo-people.integration-spec.ts` (mới)                                                                                                                                                                                                                                | Task 4, 5                     |
| `test/config/release-clock-suites.cjs`, `.github/workflows/nightly.yml`, `test/README.md`, `docs/guides/seed.md`                                                                                                                                                                                          | Task 6                        |
| `fixture/shared-demo-v5/history.ts`, `steps/subscription-facts.policy.ts`, `seat-history.policy.ts`, `history.steps.ts` (mới); `steps/demo-invoice-period.steps.ts`, `steps/demo-documents.steps.ts`, `seed-steps.ts`, `demo-run.types.ts`                                                                | Task 7, 9                     |
| `catalog/public/local-demo/local-demo-seat-history.api.ts`, `budgets/public/local-demo-past-budget.api.ts` (mới), `audit-action-catalog-core.types.ts`, `local-demo-signing-challenge.api.ts`, `local-demo-confirmation-challenge.api.ts`, `demo-accounts.api.ts`; `test/gates/module-graph.gate-spec.ts` | Task 8                        |
| `test/integration/installation/seed-history.integration-spec.ts` (mới)                                                                                                                                                                                                                                    | Task 9                        |

### Task 0: nạp thử ở ba ngày tháng 1, trước khi sửa gì

Việc rủi ro nhất làm trước: chưa ai nạp thật ở ngày bảo vệ.

- [ ] **Bước 1.** `nightly.yml`: job `seed-dates`, `strategy.matrix.utc` gồm `2027-01-02 05:00:00`, `2027-01-08 05:00:00` (ngày bảo vệ), `2027-01-31 05:00:00`, `fail-fast: false`, 40 phút. Chép các bước của `integration-release-clock`, đổi giờ bằng `./.github/actions/test-clock` với `utc: ${{ matrix.utc }}`. Chạy `installation/seed.integration-spec.ts` và `installation/seed-rerun.integration-spec.ts`: hai tệp này đã kiểm mã 0, mã 2, `partial`, trạng thái từng Request (`VD-7A1`). Lệnh: `pnpm test:integration --maxWorkers=2 --runTestsByPath <hai tệp trên>`. Tên artifact kèm `${{ strategy.job-index }}`, vì ba job trùng tên thì tải lên lỗi. Thêm input `seed_dates_only` (boolean, mặc định `false`); mọi job khác có `if: ${{ !inputs.seed_dates_only }}`, để chạy thử không kéo theo cả nightly.
- [ ] **Bước 2.** Đẩy nhánh, chạy tay (`gh workflow run nightly.yml --ref fix/d7-seed -f ref=fix/d7-seed -f seed_dates_only=true`; thiếu `--ref` thì GitHub dùng tệp workflow của `main`, không có job mới). Ghi mọi chỗ đỏ vào PROGRESS. Bốn phép đo của Task 2 đỏ là đã biết; chỗ đỏ khác thì tìm nguyên nhân trước khi sang Task 1: lỗi của seed thì sửa trong chặng này và thêm VD vào PROGRESS, lỗi do sản phẩm thì GAP, dừng. Commit.

### Task 1: ngân sách phòng đèn xanh và Dự phòng kho (A2, A11)

**Dùng cho task sau:** `baseFor(fixture, department, today): BaseChoice | null` giữ nguyên chữ ký.

- [ ] **Bước 1.** Thêm vào `budget-targets.spec.ts`, cạnh nhóm `baseFor`:
  - `VD-7A2b`: với mỗi ngày của 2027 và 2028, lấy `choice = baseFor(F, 'ITO', day)`. Tính lại đèn bằng `lightOf` khi dự báo và tiền chi cùng nhân 0,9, 1, 1,1: luôn `GREEN`. Từ tháng 2, `choice.base <= baseFor(F, 'ITO', '<năm>-01-01').base`. Mốc: `2027-01-02` 88_000_000, `2027-02-15` 86_000_000, `2027-03-15` 85_000_000, `2027-06-30` 68_000_000, `2027-12-31` 25_000_000. `lightOf` chưa xuất: thêm `export`.
  - `VD-7A2c`: bộ dữ liệu `{ ...F, requests: [], seats: <các ghế của NV-ITOH, endInDays: 1> }`; ngày `2027-02-15` và `2027-03-15` đều ra `base` 15_000_000, `light` `GREEN`.
  - `VD-7A2`: với mỗi ngày của 2027 và 2028, mỗi phòng trong `F.budgets`, chạy lần lượt `checksOf` trên ngân sách mà `budget.steps.ts` sẽ chọn; mỗi phép kiểm ra đúng `wanted`. Ngân sách chọn theo thứ tự `tightPlanFor`, `baseFor`, `tightBaseFor`, `baseForFixedBudget`.
- [ ] **Bước 2.** Các ca quét hai năm đặt hạn 60 giây (Jest mặc định 5 giây). Chạy `pnpm test -- budget-targets`. Phải đỏ: `VD-7A2b` ở `2027-02-15` (nay 789 triệu). `VD-7A2` xanh ngay vì Đợt 6 đã sửa; giữ để chặn hỏng lại.
- [ ] **Bước 3.** Đổi `targetOf` thành `targetOf(light: 'UNDER' | 'GREEN' | 'YELLOW', figures: { forecast: number; spent: number; month: number }): number`. Nhánh `GREEN` trả `max(forecast × 1,2; spent × 12 ÷ (1,1 × month) × 1,1)`; `month < 1` chỉ dùng số đầu. `UNDER`, `YELLOW` giữ nguyên. `chooseBase` truyền `expected.spentThrough`, `expected.month`. Sửa chú thích của hàm.
- [ ] **Bước 4.** Chạy lại: xanh. Ca cũ nào đổi số thì giải thích từng số trong thân commit theo `SPEC A2: <cũ> ⟹ <mới>`. Ngày `2026-12-26` ITO vẫn 25_000_000.
- [ ] **Bước 5.** Chạy MUT-7A1, MUT-7A2, MUT-7A3; ghi dòng đỏ vào `PROGRESS-D7-SEED.md`. Commit `fix(seed): size green budgets from spent and forecast separately`.
- [ ] **Bước 6.** Tệp mới `pool-reserve.policy.ts`: `idleCostOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, year: number, throughMonth: number): number` (tiền mua trừ tiền tính cho phòng, từng dòng thuê bao từng tháng, làm tròn như `poolPeriodMonthCost` của `shared-pool-line.policy.ts`; chỉ thuê bao có người giữ, nên bỏ Claude) và `poolReserveFor(ctx): number` theo A11, gọi `idleCostOf(ctx, Y, lastClosedMonth(today))`. Chỉ có một công thức tiền ghế trống; chặng 2 dùng lại hàm này. Unit `VD-7A12` đỏ trước, vì chưa có hàm.
- [ ] **Bước 7.** `finance.steps.ts` `oneCycle`: kỳ của năm nay gửi `poolReserveFor`, kỳ năm sau giữ số của bộ dữ liệu. `currentYearCeilingFor` thêm tham số thứ ba `poolReserve: number`, nơi gọi truyền `poolReserveFor`; không import ngược, vì `pool-reserve.policy` đã import `budget-targets`. Sửa ca `VD-12` của `shared-demo-v5-finance.spec.ts` và `budget-targets.spec.ts:279` theo hàm mới, ghi `SPEC A11: <cũ> ⟹ <mới>`. MUT-7A7 đỏ. Commit.

### Task 2: phép đo đầu năm (A8)

**Tạo ra:** trong `test/support/seed-year-start.ts`
`expectedPoolRatio(today: string): { min: number; max: number }` và `K1_REQUEST_GRANTS_EXCLUDED_SQL: string`.

- [ ] **Bước 1.** Unit: `expectedPoolRatio('2027-01-02')` và `('2027-01-31')` ra `{ min: 0, max: 0 }`; `('2027-02-01')` và `('2026-12-26')` ra `{ min: 0.85, max: 0.95 }`. Chạy, đỏ vì chưa có hàm.
- [ ] **Bước 2.** Viết hàm, dùng lại `lastClosedMonth` của `budget-targets.ts`. `K1_REQUEST_GRANTS_EXCLUDED_SQL` là điều kiện bỏ `license_assignments` có gói `K1` và được cấp từ một Request; `license_assignments` không có cột Request: nối qua `provisioning_tasks.assignment_id` (`prisma/models/licensing.prisma`) và `plans.provisioning_type = 'K1'`.
- [ ] **Bước 3.** Trong `seed-rerun`: `endDatesBeforeTheFloor` thêm điều kiện trên; `VD-12` dùng `expectedPoolRatio`; `VD-3` khi chưa khép tháng nào thì đòi `companySpent` và `spendTimingDifference` đúng bằng 0, còn lại giữ `> 0` và 5 %. Thêm mã `VD-7A8` vào tên hai ca.
- [ ] **Bước 4.** Chạy `seed-rerun` ở giờ thật. Rồi chạy job `seed-dates` của Task 0: cả tệp xanh ở ba ngày. Commit.

Tỷ lệ kho từ tháng 2 mới tính bằng công thức, chưa đo trên DB. Có người nạp từ tháng 2 mà ra số ngoài 85 tới 95 % ⟹ so từng khoản của `GET /budgets/summary` với `idleCostOf`, sửa phần thiếu trong `poolReserveFor`; **không** nới ngưỡng. Khoản lệch do sản phẩm ⟹ GAP.

### Task 3: bốn hộp thư thật (A6)

- [ ] **Bước 1.** Viết `VD-7A4`: đặt `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`, `SEED_DEMO_SPENDING_APPROVER_EMAIL`, `SEED_DEMO_SUPER_ADMIN_EMAIL` thành bốn địa chỉ `*.example` khác nhau, trả lại biến ở `afterAll`. Nạp trên DB trống: mã 0; nạp lại: mã 2; số hồ sơ `UNMATCHED_IDENTITY:OPEN` bằng 1 như khi không đặt biến; khuyến nghị theo nhóm và trạng thái bằng bảng `ghostRecommendations` của `seed-rerun`. Dựng như `seed-rerun`, chạy ở giờ thật; **không** dùng `seedCalendarHarness`, vì bộ này chỉ giả đồng hồ của ứng dụng.
- [ ] **Bước 2.** Chạy. Xanh thì giữ làm test chặn, chạy MUT-7A5 cho đỏ. Đỏ thì đó là lỗi #97 còn sót: tìm nguyên nhân ở `reportEmailOf` và chỗ ghi định danh của ghế, sửa trong `src/cli/seed`, ghi GAP. Commit.

### Task 4: bảng dữ liệu demo, người diễn, AI (A5, A9, A10)

**Tạo ra:** trong `test/support/demo-data-map.ts`
`interface DemoMapRequest { key: string; holder: string; plan: string; state: string }`,
`parseDemoMapRequests(markdown: string): DemoMapRequest[]`,
`demoMapRequestMismatches(rows: DemoMapRequest[], actual: DemoMapRequest[]): string[]`.

- [ ] **Bước 1.** Mỗi Request của bảng một dòng riêng, ô trạng thái chỉ có một mã trong dấu nháy ngược; hôm nay `R24` với `R25`, `R56` với `R57` nằm chung dòng, `R55` nằm chung dòng với thuê bao và gia hạn, trạng thái viết ghép, nên tách trước. Unit `VD-7A5b`: hàm đọc một dòng Request của bảng ra đủ bốn trường; đổi gói của `R21` thành ChatGPT Business thì `demoMapRequestMismatches` trả đúng một dòng có chữ `R21`.
- [ ] **Bước 2.** Sửa `DEMO-DATA-MAP.md`: mọi dòng Request ghi `` `[W8-Rnn]` (`NV-xxx · <Ứng dụng> <Gói>`) `` đúng tên trong danh mục, một trạng thái. Sửa `R21`, `R25`, số phiên bản năm Y thành 5. Dòng `R21`: cột ghi chú thao tác là _Trưởng phòng tự gửi, đi thẳng bước duyệt chi. Người duyệt chi phải xác nhận đối chiếu: `NV-ENGH` đang giữ ChatGPT Business, cùng nhóm Trợ lý AI; không xác nhận thì hệ thống báo chưa duyệt được_. Dòng `MF4-H-013`: _tháng 1 kho đã dùng bằng 0, không diễn cảnh kho sắp hết; từ tháng 2 mới có 85 tới 95 %_ (`D30-5`). Thêm mục _Người để thao tác trực tiếp_ (`MF-2` `NV-DES1`; `MF-3` `NV-ENG2`; câu cảnh báo về `NV-ITO2`) và ba dòng AI: `NV-ENGH` mở thẻ `R06`, `NV-CEO` mở thẻ `R22`, `NV-ITA1` mở hóa đơn đầu tiên của `documents.ts` có `reading.outcome = 'OK'`. README: bảng ngân sách bỏ số cứng, ghi cách tính và lệnh xem số.
- [ ] **Bước 3.** `queryVd16DemoMapMismatches` bỏ mảng `reqs` viết tay, đọc bảng bằng `parseDemoMapRequests` rồi so với DB (người thụ hưởng, ứng dụng và gói, trạng thái). Chạy `VD-7A5` trong `seed-rerun`: xanh.
- [ ] **Bước 4.** `seed-demo-people.integration-spec.ts`, một lần nạp cho cả bốn ca:
  - `VD-7A9`: `GET /employees/:id/usage-software/:applicationId` của `NV-ENG2` với Claude Code, `from` D0 − 29, `to` D0 ⟹ `HAS_DATA`; dời ngày bằng `pretendBusinessToday` (`test/support/pretend-today.ts`) sang D0 + 1, `to` D0 + 1 ⟹ `PARTIAL`.
  - `VD-7A10`: `NV-DES1`, `NV-ENG2` mỗi người có quyền đang dùng ở ít nhất hai ứng dụng và ít nhất một Request ở `AWAITING_EXECUTION` hoặc `EXECUTING`; không có `offboarding_cases` hay `department_transfers` chưa đóng.
  - `VD-7A11`: thẻ của `R06` (đăng nhập `NV-ENGH`), `R22` (`NV-CEO`) có `provisional = false`; lượt đọc của hóa đơn trong bảng demo đã xong và có trường điền sẵn.
  - `VD-7A16`: `NV-CEO` duyệt chi `R21` không kèm `confirmations` ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, `mismatches[0].questionCode` là `1.7-08`, `heldPlans` có ChatGPT Business; `R21` vẫn `AWAITING_SPEND_DECISION`. Rồi `R22` (`NV-ENG3` đang giữ Microsoft 365): cùng 422, trạng thái không đổi. Chạy cuối tệp.
- [ ] **Bước 5.** Chạy MUT-7A6. Commit.

### Task 4b: thông báo theo dõi, hóa đơn mẫu, hướng dẫn hộp thư (A12, A13, A14)

**Tệp:** `src/cli/seed/fixture/shared-demo-v5/devices.ts`, `shared-demo-v5-notices.spec.ts`, `steps/{pdf-builders,demo-documents.steps,demo-invoice-period.steps,invoice-reading-kit}.ts`, `docs/guides/seed.md`, `DEMO-DATA-MAP.md`, `pdf-builders.spec.ts`, `demo-documents.steps.spec.ts`, `documents.ts`, `demo-fixture.types.ts`, `shared-demo-v5/README.md` (dòng 88, 212, mục 10, đoạn _Kênh Tool_), `steps/collector.steps.ts`, `collector-history.policy.ts` và spec, `devices.steps.spec.ts`, `seed-notice-upgrade.integration-spec.ts`.

**Tạo ra:** `demoSellerName(vendorName: string): string` ở `pdf-builders.ts`; `DemoInvoice.unrelatedSeller?: true`; `InvoiceSpec.seller?: { name: string; taxCode: string; address: string }`, không có thì là Nova Việt với tên `demoSellerName(vendorName)`. `readPageOf` nhận `facts.seller: string`, dùng cho dòng người bán và `header.sellerName`.

- [ ] **Bước 1.** `VD-7A13` đỏ. Sửa chữ theo SPEC A12, thêm bản cũ vào danh sách nâng cấp. Các test ghi nguyên câu cũ đổi theo, lý do `SPEC A12`; test của hai bản cũ hơn giữ nguyên.
  - Đổi cờ thành `false`. `collector.steps.ts`: bỏ hai lời gọi `/ai-tool-status-snapshots`, `statusSnapshotsBody`, `snapshotsComplete`, `StatusRow`, lượt đọc `/devices/:id/tool-status`; `historyComplete` chỉ xét số ngày dùng và `lastAcceptedAt`. `collector-history.policy.ts`: bỏ `historySnapshotsBody`, `QUOTAS`. Để sót lời gọi thì máy chủ trả 403 `DEVICE.TOOL_STATUS_NOT_ACKNOWLEDGED` và lượt nạp dừng.
  - Spec của hai tệp này và ba chỗ `includesToolStatus: true` của **bản hiện hành** (`shared-demo-v5-notices.spec.ts:14`, `devices.steps.spec.ts:87, 132`) đổi theo, lý do `SPEC A12`; chỗ của bản cũ giữ `true`. `seed-notice-upgrade` thêm ca _bản ngay trước_ được nâng cấp.
- [ ] **Bước 2.** `VD-7A14` đỏ. Mọi chỗ in người bán dùng `demoSellerName`; dấu hiệu mô phỏng (`invoice-reading-kit`) ghi **đúng chữ in trên PDF** ở cả `sellerName` lẫn `sourceText` (máy chủ chỉ nhận tên có trong `sourceText`), không ghi riêng tên hãng: để giả lập và AI thật đọc ra cùng một người bán.
- [ ] **Bước 3.** Dựng ba PDF ra tệp, xem bằng mắt: hóa đơn một dòng, nhiều dòng, và hợp đồng. Ghi vào PROGRESS dấu nào lệch. Sửa `seed.md` theo A14. MUT-7A8. Commit.
- [ ] **Bước 4.** Hóa đơn Bình Minh và `VD-7A15` (đặt ở `seed-demo-people.integration-spec.ts`), làm liền sau bước 3. Kỳ vọng cũ đổi, lý do `SPEC A13`: `demo-documents.steps.spec.ts` (17 hóa đơn, `SUBMITTED` thêm `W9-INV-17`, 11 bản đọc); `seed-rerun` `SUBMITTED` 10 ⟹ 11, `COMPLETED` 8 ⟹ 9; README mục 10. Thêm dòng vào `DEMO-DATA-MAP.md`. Commit.

### Task 5: số khớp giữa các màn (A7)

Đây là lý do chính nhóm phải bảo vệ lại (FB-19, FB-20). Đợt 1 đã sửa luật và có test trên dữ liệu dựng riêng; task này kiểm trên **đúng dữ liệu demo**.

- [ ] **Bước 1.** Thêm vào `seed-demo-people.integration-spec.ts`:
  - `VD-7A6`: chuyển `NV-ENG2` từ ENG sang DES, hiệu lực D0. Super Admin gọi `POST /department-transfers/preview`; `NV-ITA1` đọc hàng việc; `NV-ENGH` đọc hồ sơ thành viên phòng. Ghi route thật vào PROGRESS trước khi viết. `grantSummary.waitingGrant + granting` bằng số dòng trả phí của người đó ở hàng việc của IT, chỉ đếm việc `GRANT` ở `QUEUED` hoặc `IN_PROGRESS` (người này còn việc thu hồi Jira, không tính). `openRequestsToCancel.length + provisioningInFlight.length` bằng `openRequestCount` của `GET /departments/:id/employees/:employeeId`.
  - `VD-7A6b`: chạy **cuối tệp** vì có ghi. `POST /department-transfers` cùng dữ liệu, gọi lượt có hiệu lực bằng `app.get(TransferRevocationService, { strict: false }).sweep()` (bộ dựng seed thay `TransferEffectSweeper` bằng đối tượng rỗng), đọc `GET /department-transfers/:id`: `moneyBack` bằng bản xem trước ở cả ba dòng, `total` lớn hơn 0.
- [ ] **Bước 2.** Chạy. Xanh ⟹ commit `test(seed): compare the demo figures across screens`. Đỏ ⟹ **lỗi sản phẩm**, không sửa kỳ vọng và không sửa dữ liệu cho khớp: ghi GAP kèm hai số và route, báo điều phối ngay.

### Task 6: chạy ở nhiều ngày và bỏ đồng hồ 2026 (A1, B6)

- [ ] **Bước 1.** Giữ ba ngày của Task 0. Lượt nào quá 30 phút thì nâng `timeout-minutes` lên 60.
- [ ] **Bước 1b.** Thêm `VD-7A3` vào `seed-rerun`, tự chọn vế theo tháng của ngày chạy: đã khép ít nhất một tháng thì dùng `historicalSpendOf` và đòi hai phòng khác 0 ở tháng vừa khép; tháng 1 thì đòi thực chi năm nay bằng 0.
- [ ] **Bước 2.** Chạy job này trên nhánh **trước khi** làm bước 3. Mỗi ngày đỏ: tìm nguyên nhân. Lỗi của seed thì sửa trong task này, thêm VD vào PROGRESS; lỗi do sản phẩm thì GAP, dừng.
- [ ] **Bước 2b.** Chạy MUT-7A4 trên nhánh tạm `mut/d7-start` với ngày `2027-01-02`; ghi dòng đỏ.
- [ ] **Bước 3.** Bỏ bốn suite seed khỏi `parallel` và `seed-check-runtime` khỏi `serial` trong `release-clock-suites.cjs`, sửa chú thích đầu tệp; `run-release-clock.cjs` phải bỏ qua nhóm rỗng (`if (suites.length === 0) continue;`), vì Jest không có đường dẫn nào thì thoát mã 1. Bỏ hai bước đổi giờ của job `flows` ở **cả** `nightly.yml` lẫn `ci.yml` (gói 7B thêm job này vào `ci.yml`, `D31-8`). Bốn suite seed về lại nhóm thường: chạy lại `pnpm ci:suite-seconds` khi 7B đã gộp.
- [ ] **Bước 4.** `docs/guides/seed.md`: bỏ đoạn _Tạm dừng reset từ 01/01/2027_, ghi ba ngày đã kiểm và câu _nạp trong ngày demo_. `test/README.md`: cập nhật bảng job.
- [ ] **Bước 5.** CI đủ và nightly xanh đúng SHA cuối, ba ngày tháng 1 của `seed-dates` xanh ⟹ gộp chặng 1 (`D30-20`). Commit.

## Chặng 2 — dữ liệu hai năm trước (A3)

**Cách tách hai chặng:** dữ liệu lịch sử nằm ở hàm thuần `withHistory(fixture): DemoFixture`, thêm trường `history` vào từng thuê bao. Mọi hàm tính ngày, số ghế, ngân sách chỉ rẽ nhánh theo `subscription.history`; không có trường đó thì chạy **đúng như chặng 1**. `DemoRunInput` có `history: boolean` **bắt buộc**: lệnh `ops:seed` gửi `true`; mọi suite đang có gửi `false`, nên kỳ vọng cũ không đổi; chỉ suite mới gửi `true`.

### Task 7: ngày bắt đầu, số ghế, ngân sách có lịch sử

**Tệp:** `demo-fixture.types.ts`; mới: `shared-demo-v5/history.ts`, `steps/subscription-facts.policy.ts`, `steps/seat-history.policy.ts`; sửa `steps/catalog.steps.ts`, `baseline.steps.ts`, `budget-targets.ts`, `seed-run.ts`, `seed.command.ts` (gửi `history: true`) và spec; mọi nơi gọi `runSeed` trong `seed-run.spec.ts`, các suite `installation/seed*`, `flow-template.ts`, `seed-calendar-harness.ts` gửi `false`. `subscription-facts` cần `HIRE_DAYS_AGO` của `organization.steps.ts`.

**Tạo ra:**
`withHistory(fixture: DemoFixture): DemoFixture`;
`history?: { yearsAgo: 1 | 2; month: number } | 'SEED_MONTH'` ở `DemoSubscription`;
`seatHistoryOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, subscriptionKey: string, planKey: string): { opening: number; steps: { effectiveOn: string; delta: number }[] }`;
`seatsInMonth(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, subscriptionKey: string, planKey: string, month: string): number` ở `seat-history.policy.ts`: `opening` cộng các bước có `effectiveOn` không sau ngày 1 của tháng; không có lịch sử thì là số hiện nay. `idleCostOf` và Task 9 dùng chung hàm này;
`departmentSpendOf(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, year: number): Map<string, number>`.

- [ ] **Bước 1.** Chuyển `subscriptionStartDate`, `monthlyDates`, `annualDates`, `grantedOnOf`, `subscriptionHasPlan`, `subscriptionPrimaryPlan`, `subscriptionMonthlyPriceOf`, `baselineSeatsOf`, `lineQuantityOf`, `purchasedQuantityOf` sang `subscription-facts.policy.ts`; `catalog.steps` và `baseline.steps` xuất lại để nơi khác không phải đổi import. Chiều import: `subscription-facts` ← `seat-history` ← `catalog.steps`, `pool-reserve`. Thiếu một hàm thì thành vòng, `arch:check` đỏ. Commit riêng, không đổi hành vi.
- [ ] **Bước 2.** Unit với `withHistory(F)`, ngày 08/01/2027: `VD-7H1` đúng mười số; `idleCostOf(ctx, 2025, 12)` là 3_397_605, `(ctx, 2026, 12)` là 16_249_763 (`D02-8`); `VD-7H10`; `seatHistoryOf` của `m365` có `opening` 6, cộng các bước bằng 12, bước cuối `{ effectiveOn: '2026-12-01', delta: 3 }`; `VD-7H6`; `VD-7A2b` có lịch sử: `2027-06-30` 80_000_000, `2027-12-31` 70_000_000, `2026-12-26` 70_000_000, ba mốc đầu như chặng 1.
- [ ] **Bước 3.** `history.ts` theo bảng A3; Claude là `'SEED_MONTH'`; `canva-annual` không có `history`. Thuê bao có `history`: `startDate` là ngày 1 của tháng đó, bỏ qua `startMonthsAgo`; ghế không ghi `grantedDaysAgo` thì không dùng mặc định 130 ngày.
- [ ] **Bước 4.** `seatHistoryOf`: số ghế tháng m là số lớn nhất của tháng trước, số người giữ tới hết tháng m, và 1; không quá số hiện nay; từ tháng liền trước ngày nạp là số hiện nay. Thuê bao nhiều dòng tính từng dòng. `opening` là số của tháng bắt đầu. Claude và thuê bao không có `history`: `opening` là số hiện nay, không có bước.
- [ ] **Bước 5.** `subscriptionTerms` gửi `quantity` là `opening` của từng dòng, vì API ghi ngay dòng `INITIAL` bằng số đó tại ngày bắt đầu và sổ ghế chỉ thêm, không sửa. `purchasedQuantityOf` giữ nghĩa _số hiện nay_.
- [ ] **Bước 6.** `idleCostOf` của Task 1 lấy số ghế từng tháng bằng `seatsInMonth`. `RESERVE_PERCENTS` thêm `1.75, 1.5, 1.25, 1, 0.75, 0.5` vào **cuối** danh sách. MUT-7H1, MUT-7H3, MUT-7H4 đỏ ở unit. Commit.

### Task 8: đường ghi số ghế và ngân sách năm cũ

**Tạo ra:**

- `LocalDemoSeatHistoryApi.record(tx: DbTx, input: { subscriptionLineId: string; steps: { effectiveOn: BusinessDate; delta: number }[]; recordedByEmployeeId: string; today: BusinessDate }): Promise<number>` ở `src/modules/catalog/public/local-demo/`, khai trong `CatalogLocalSeedFacadeModule`.
- `LocalDemoPastBudgetApi.recordClosedYear(tx: DbTx, input: { organizationId: string; year: number; ceilingMinor: bigint; poolReserveMinor: bigint; versions: { costCenterId: string; baseMinor: bigint; reserveMinor: bigint }[]; people: { preparer: { employeeId: string; hiredOn: BusinessDate }; approver: { employeeId: string; hiredOn: BusinessDate } }; today: BusinessDate }): Promise<'RECORDED' | 'PRESENT'>` ở `src/modules/budgets/public/`, khai trong `BudgetsLocalSeedFacadeModule`.
- `DemoAccountsApi.recordSeatHistory(organizationId, input, attribution): Promise<number>`, `recordClosedBudgetYear(organizationId, input, attribution): Promise<'RECORDED' | 'PRESENT'>`; `today` lấy bằng `organizationReads.businessToday(new Date(), tx)`. Id dòng thuê bao lấy từ `GET /subscriptions/:id`, `lines[]`, khớp `plan.id` với `ctx.ids.plans`. Hai hàm mở giao dịch bằng `runner.run`, ghi audit `OPERATOR` `DEMO_DATASET.SEAT_HISTORY_RECORDED`, `DEMO_DATASET.PAST_BUDGET_RECORDED`, theo mẫu `lockBudgetCycle`. Đăng ký hai mã này cạnh `DEMO_DATASET.SUBSCRIPTION_BACKDATED`: `module` là `installation`; `resourceTypes` là `['SubscriptionLine']` và `['BudgetCycle']`; `label` là _Ghi số ghế năm cũ trong bộ dữ liệu demo_ và _Ghi ngân sách năm cũ trong bộ dữ liệu demo_ (cổng `audit-action-catalog.gate-spec.ts` đòi mọi mã có trong danh mục). Thêm hai hàm cùng tên vào `DemoAccountsPort`.
- `LocalDemoConfirmationChallengeApi.issueQuietly(input: { organizationId: string; actorEmployeeId: string; actorAppUserId: string; sentTo: string; purpose: string; subjectKey: string; statementVersion: string }): Promise<{ challengeId: string; code: string }>`: tạo mã bằng `generateConfirmationCode`, băm bằng `hashConfirmationCode` với `AUTH_THROTTLE_PEPPER` từ `ConfigService`, rồi `CONFIRMATION_CODE_STORE.issue` với `scope: 'SUBJECT'`, `emailOutboxId` là `randomUUID()`, `expiresAt` là lúc này cộng `CONFIRMATION_CODE_TTL_MS`. Thiếu `AUTH_THROTTLE_PEPPER` hoặc kho trả `RATE_LIMITED` thì báo lỗi rõ. **Không** nạp `ConfirmationChallengesApi`: nó kéo `NotificationsModule`, bị `module-graph.gate-spec.ts` cấm trong đồ thị seed.
- `LocalDemoSigningChallengeApi.bindingOf(invoiceId: string): { purpose: string; subjectKey: string; statementVersion: string }`, lấy từ `PURCHASE_INVOICE_SIGN_PURPOSE` và `CURRENT_SIGNING_STATEMENT_VERSION`. Không sửa `purchase-invoice-signing.service.ts`.
- `DemoAccountsApi.issueQuietSigningCode(organizationId: string, invoiceId: string, signer: { employeeId: string; appUserId: string; sentTo: string }): Promise<{ challengeId: string; code: string; statementVersion: string }>` nối hai hàm trên, không cần giao dịch DB; `DemoAccountsPort` có hàm cùng tên nhận `(invoiceId, signer)`. `signer` lấy từ `ctx.ids.employees`, `ctx.ids.appUsers` của `financePerson(ctx)`; `sentTo` là `${person(ctx, 'NV-FIN1').email}@${ctx.fixture.emailDomain}`, không dùng `emailOf`, để thư biên nhận không tới hộp thư thật.
- Suite có lịch sử đặt `AUTH_THROTTLE_PEPPER` giống nhau cho API và đồ thị seed, như `seed-rerun` đang làm với `OUTBOX_PAYLOAD_KEY`.

Các bước:

- [ ] **Bước 1.** Đọc trước: `seat-ledger.service.ts` (`openLines`, `insertLedgerRow`), `seat-ledger.policy.ts`, các CHECK và trigger `seat_changes_*`, `year-end.service.ts`, `VersionRepo.insert`, `expire`, `CycleRepo.insert`, các CHECK `budget_versions_*`, `budget_version_decisions`. CHECK hay trigger nào chặn cách ghi dưới đây ⟹ GAP, dừng; **không** tắt trigger.
- [ ] **Bước 2.** Test integration: ghi hai bước cho một dòng rồi đọc số ghế theo tháng; gọi lần hai trả 0 và không thêm dòng; gọi lần hai với các bước tính cho **tháng sau** cũng trả 0 và số ghế không đổi; ghi năm 2025 rồi đọc ngân sách ra đúng số, gọi lần hai ra `PRESENT`; từ chối năm chưa kết thúc, ngày không trước hôm nay, `delta` không dương. `VD-7H4` chạy cùng tệp.
- [ ] **Bước 3.** Sổ ghế: `CatalogLocalSeedFacadeModule` import thêm `CatalogPricingFacadeModule` (đã xuất `SubscriptionLineRepo`), khai thêm `SeatLedgerRepo` và `LocalDemoSeatHistoryApi`. Mỗi dòng thuê bao một giao dịch: khóa bằng `SubscriptionLineRepo.lock`; đọc sổ bằng `SeatLedgerRepo.ofLine`; dòng thuê bao đã có **bất kỳ** dòng sổ nào mang `note` này thì trả 0, không ghi gì (ngày của bước cuối tính theo ngày chạy, so ngày thì chạy lại sang tháng khác sẽ cộng ghế hai lần, mà sổ không xóa được); chưa có thì mỗi bước dựng bằng `buildSeatChangeForDoor({ source: 'VENDOR_RECORD', … })`, rồi `SeatLedgerRepo.insert` và `SubscriptionLineRepo.touchUpdatedAt`. Đây là đúng các bước của `recordVendor` khi không có `tierStep`. **Không** nạp `SeatLedgerService`: nó kéo `NotificationsApi`. `note` là `[W8] số ghế nhập từ hồ sơ cũ`; người ghi là IT Admin phụ trách thuê bao.
- [ ] **Bước 4.** Kỳ ngân sách: hạn nộp 15/12, hạn quyết 22/12 của năm trước đó, đã mở bằng `CycleRepo.open` (ngày mở là 10/12 hoặc ngày vào làm của người lập nếu muộn hơn); không mở thì màn hình hiện năm đó là bản nháp. Phiên bản đi theo `insert` ⟹ `setSent` ⟹ `setState('APPROVED')` ⟹ `DecisionRepo.insert` ⟹ `expire`. Giá trị: `kind` `INITIAL`, `origin` `BASELINE_NO_PROPOSAL`, cuối cùng `EXPIRED` với `neverCurrent = false`, `expiredAt` là 01/01 năm sau. Tạo, gửi, duyệt lần lượt 15, 18, 22/12 của năm trước đó; người chưa vào làm ở ngày ấy thì lấy ngày vào làm. Người lập là `NV-FIN1` nếu đã vào làm, không thì `NV-FINH`; người duyệt là Người duyệt chi của bộ dữ liệu. `proposalId`, `basedOnVersionId`, `reservePercent`, `reserveReason`, `reason` là `null`. Quyết định: `APPROVED`, `deciderRole` `SPENDING_APPROVER`, `reason` và `previousTotalMinor` là `null`; có dòng này để màn chi tiết hiện ai duyệt. Dùng khóa năm `BudgetYearLockRepo` như lượt đóng năm. `currency` là `VND`. Khai thêm `VersionRepo`, `DecisionRepo` trong `BudgetsLocalSeedFacadeModule`; `CycleRepo`, `BudgetYearLockRepo` đã có.
- [ ] **Bước 4b.** Đường ký: viết test trước cho `VD-7H11`; `issueQuietly` cho 25 hóa đơn khác nhau đều được; ngay sau đó API vẫn cấp đủ 20 mã cho 20 hóa đơn khác nhau và chặn mã thứ 21. Bị chặn ⟹ GAP, dừng.
- [ ] **Bước 5.** Kiểm không module nào của API hay worker nạp các lớp này (`pnpm arch:check`, `test/gates/module-graph.gate-spec.ts`). Thêm `CatalogLocalSeedFacadeModule: LocalDemoSeatHistoryApi` và `BudgetsLocalSeedFacadeModule: LocalDemoPastBudgetApi` vào `PUBLIC_CONTRACT_EXPORTS` của cổng này. Dòng của `demo-accounts.api.ts` trong `AUDIT_ACTION_CALLEES` (`audit-action-catalog.gate-spec.ts`, nay ghi cứng 332) đổi theo số dòng mới. Commit.

### Task 9: bước seed lịch sử

- [ ] **Bước 1.** `steps/history.steps.ts`, chỉ thêm vào danh sách bước khi bộ dữ liệu có `history`: `history.seats` (sau `catalog.subscriptions`, trước nhập ghế), `history.budgets` (sau khi tính seat-tháng), `history.invoices` (sau `demo.purchase-invoices`, **trước `demo.invoice-period-tasks`**, vì bước đó lấy kỳ trống cũ nhất). Thêm `history.invoices` vào `needs` của `demo.invoice-period-tasks`, `history.seats` vào `needs` của `catalog.baseline-seats`; không có lịch sử thì `forFixture` tự bỏ. `needs`: `history.seats` cần `catalog.subscriptions`; `history.budgets` đứng ngay sau `budget.year`, cần `budget.year`, `finance.cost-centers`, `org.approval-roles`; `history.invoices` cần `demo.purchase-invoices`, `history.seats`. Chạy lại: kỳ của cả Y−2 và Y−1 đã có (`GET /budget-cycles/:year`) thì `history.budgets` trả `present`, không tính lại seat-tháng; `history.invoices` và `historicalInvoiceSpecs` bỏ qua tháng mà thuê bao đó đã có hóa đơn khác `RETURNED`, so theo `subscriptionId` và `servicePeriodMonth` của `GET /purchase-invoices`, không so theo mã (kỳ đã trả dưới mã khác mà nộp lại thì API trả `422 LINE_ALREADY_INVOICED`); `history.invoices` bỏ qua cả tháng có `W9-INV-<APP>-<YYYYMM>` bị trả về. Hóa đơn đã có đúng số của mình vẫn đi theo `invoiceMove` như nay. Chế độ `plan` trả `planned`, không ghi. `history.budgets` gọi `chargeClosedSeatMonths(Y−2, 12)` và `(Y−1, 12)` trước, rồi mới ghi ngân sách. Số cơ sở lấy từ hàm thuần `pastBaseOf(department: string, yearsAgo: 1 | 2, spent: number): number` ở `history.steps.ts`: `ENG` với `yearsAgo = 1` theo ngoại lệ của SPEC A3, còn lại × 1,15. Unit: `('ENG', 1, 25_003_355)` ra 23_900_000; `('ENG', 2, 13_368_047)` ra 16_000_000; `('FIN', 1, 23_195_000)` ra 27_000_000.
- [ ] **Bước 2.** Hóa đơn. `demo-invoice-period.steps.ts`: `subscriptionFacts` nhận thêm `servicePeriodMonth` và lấy số ghế bằng `seatsInMonth`; để như nay thì ba hóa đơn kỳ của GitHub, Jira ghi 8 ghế trong khi sổ là 6 và 5, Finance ký lúc diễn sẽ mở phiếu lệch. Các hóa đơn `W10-HIST`, `L98-HIST` ở lại `demo.purchase-invoices`, số ghế lấy theo tháng dịch vụ. Hàm thuần `historyInvoiceMonths(ctx, subscriptionKey): string[]`: mọi tháng từ ngày bắt đầu tới tháng −1, trừ tháng đã có trong `fixture.invoices` có đích `CONFIRMED` hoặc trong `historicalInvoiceSpecs`, trừ tháng −3 và −2 của GitHub, Jira. Unit ngày 08/01/2027: tổng 117 kỳ; GitHub, Jira không có `2026-10`, `2026-11`. Bước `history.invoices` nộp từng hóa đơn mã `HIST-<APP>-<YYYYMM>`, đề ngày cuối tháng dịch vụ, rồi ký qua `POST /purchase-invoices/:id/confirmation` với mã của `issueQuietSigningCode`. `DemoInvoice` thêm `issuedOn?: string` và `lineQuantities?: number[]`; `invoiceFields`, `multiLineBreakdown` dùng khi có. Cuối bước, mỗi khi còn thông báo `HIST-` chưa đọc: Finance và các IT Admin đọc `GET /notifications`, rồi gọi `POST /notifications/:id/read` cho từng thông báo có `params.purchaseInvoiceId` là hóa đơn có số **bắt đầu bằng** `HIST-`. Không dùng `read-all`, vì sẽ che thông báo dùng để diễn.
- [ ] **Bước 3.** Suite mới `seed-history.integration-spec.ts`, bật lịch sử, **không tự đổi giờ**: nó đọc ngày hôm nay của máy. Hôm nay là `2027-01-08` (job `seed-dates`) thì kiểm số cứng của `VD-7H1`, `VD-7H2`, `VD-7H3`, `VD-7H7`. Ngày bất kỳ trong tháng 1 thì thêm `VD-7H5`, `VD-7H8`, `VD-7H9`, `VD-7H11`. Mọi ngày đều kiểm: mã 0 rồi mã 2; thực chi từng phòng trong DB bằng `departmentSpendOf` của chính ngày đó; phòng **có thực chi** thì có ngân sách và còn lại không âm (nạp 31/12/2027 thì năm 2025 chỉ có bốn phòng, tiền ghế trống tới 33,7 %).
- [ ] **Bước 3b.** Lệnh `ops:seed` nạp bản **có** lịch sử, nên cảnh diễn phải được kiểm trên bản đó: chuyển `seed-demo-people` sang `history: true`, giữ nguyên kỳ vọng của `VD-7A6`, `7A6b`, `7A9`, `7A10`, `7A11`, `7A15`, `7A16`; `seed-history` gọi thêm `queryVd16DemoMapMismatches` và `queryVd12Ceilings`. Kỳ vọng nào đổi ⟹ GAP, không sửa cho xanh.
- [ ] **Bước 4.** Đo thời gian nạp trước và sau, ghi vào PROGRESS. Lâu hơn gấp đôi ⟹ GAP kèm số đo và chỗ tốn nhất. Ghi cả số yêu cầu API tăng thêm: máy chủ thật mặc định giới hạn 120 yêu cầu một phút, chia ra là số phút chờ thêm.
- [ ] **Bước 5.** Thêm suite mới vào job `seed-dates`. Chạy MUT-7H1 → MUT-7H4. README, `DEMO-DATA-MAP.md` thêm mục _Dữ liệu năm cũ_: năm 2025, 2026 có gì, không có gì, vì sao tháng 12/2026 dư ghế (_mua thêm chuẩn bị năm mới_), vì sao Claude không có dữ liệu cũ. Commit.

### Task 10: thử trước việc đóng quý (A15)

- [ ] **Bước 1.** `VD-7H12`, chạy **cuối** `seed-history.integration-spec.ts` vì có ghi, chỉ khi hôm nay là `2027-01-08`. Đi qua bốn route: đóng kỳ, giải trình, `POST …/confirmation-challenges`, `POST …/signature`. Thân giải trình: `cause`, `persistence: 'ONGOING'`, `action`, `knownNeedsToYearEnd: { amount: { amount: '0' }, note }`; số khác 0 thì API đòi tệp `BM-10`. Đọc mã bằng `DemoAccountsApi.readConfirmationCode(challengeId)`. Hạn mã ký quý (`confirmation-code`) tách khỏi hạn ký hóa đơn, nên chạy sau `VD-7H11` vẫn xin được mã. MUT-7H5. Đỏ do sản phẩm ⟹ GAP, báo ngay. Xanh thì ghi vào `DEMO-DATA-MAP.md`: ai đăng nhập, bấm gì, số phải thấy. Commit.

## Xong khi

- Mọi VD-7A, VD-7H, MUT-7A, MUT-7H có bằng chứng trong `PROGRESS-D7-SEED.md`: run id, dòng đỏ của từng đột biến.
- Bảng GAP đã được trả lời.
- Điều phối review đủ 16 dòng, rồi Owner đồng ý mới nạp lại VPS. **Nạp lại VPS xóa dữ liệu demo đang có.**

## Không làm trong PLAN này

Phần B1 → B5 (chia nhóm test, bốn luồng): [PLAN-CI.md](PLAN-CI.md); Test Report FB-28, FB-29; slide; lời dẫn trong kịch bản demo.

## Còn mở trước khi giao

Kiểm lại bốn chỗ sửa của egm/06. Sau đó điều phối soạn prompt giao code kèm khối luật cứng.
