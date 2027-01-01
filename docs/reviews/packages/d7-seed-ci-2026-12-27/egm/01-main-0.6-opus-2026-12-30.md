# EGM Đợt 7, phần A (seed): SPEC 0.6 + PLAN-SEED 0.2, đối chiếu `e0a3368d0`

**Cách kiểm.** Tôi chỉ đọc, không nạp seed, không chạy test. Các con số tính bằng cách nạp thẳng mã seed ở SHA trên vào bộ nhớ (Node, không ghi tệp) rồi vá đúng như PLAN mô tả. Chỗ nào chỉ đọc mã thì ghi "suy từ mã".

**Đường dẫn viết tắt:** `BT` = `src/cli/seed/steps/budget-targets.ts`; `RR` = `test/integration/installation/seed-rerun.integration-spec.ts`; `DOC` = `src/cli/seed/fixture/shared-demo-v5/documents.ts`.

## Kết luận

| Vai | Chặng 1 (Task 1 → 6) | Chặng 2 (Task 7 → 9) |
| --- | --- | --- |
| egm-design | CHƯA ĐẠT (D-3) | CHƯA ĐẠT (D-1, D-2, D-4) |
| egm-codebase-details | CHƯA ĐẠT (C-4, C-5) | CHƯA ĐẠT (C-1, C-2, C-3) |
| egm-implementation-readiness | CHƯA ĐẠT (I-6 → I-9) | CHƯA ĐẠT (I-1 → I-5) |

Ba điểm nặng nhất:

1. Theo luật số ghế của A3, nạp trong tháng 1 thì bước `demo.budget-lite-stock` sẽ xung đột và seed thoát mã 4. Đó đúng là ngày bảo vệ 08/01/2027.
2. Phép đo 85 tới 95 % Dự phòng kho không thể đạt ngày 28/02, là một trong năm ngày nightly của chặng 1.
3. `VD-7H3` đòi không còn phiếu lệch, trong khi bộ dữ liệu cố ý giữ hai phiếu mở ở tháng 12/2026.

### Số đã tính lại và ĐÚNG

- `VD-7A2b`: 88, 86, 85, 68, 25 triệu. Có lịch sử: 80 và 70 triệu. `2026-12-26` ra 25 triệu, có lịch sử ra 70. Luôn `GREEN` ở 0,9, 1 và 1,1 mọi ngày 2027 và 2028. Từ tháng 2 không ngày nào vượt mức 01/01.
- `VD-7A2c`: 15.000.000 ở cả hai ngày. MUT-7A2 tính tay ra 2.959.200 (2.466.000 × 1,2).
- `VD-7A2`: không phòng nào sai, mọi ngày 2027 và 2028.
- `VD-7H1`: đúng cả mười số.
- `VD-7H6`: thiếu các mức nhỏ thì DES hỏng đủ 31 ngày tháng 12; thêm sáu mức thì hết.
- Công thức cũ ra 789 triệu (15/02) và 391 triệu (15/03), đúng như SPEC.
- Từ `8a47609b4` tới SHA này, `src/cli`, test seed, `test/config` và `.github` không đổi. Không câu nào sai vì mã trôi.

---

## Vai 1: egm-design

| Mã | Mức | Chỗ | Bằng chứng và ví dụ | Chữ thay |
| --- | --- | --- | --- | --- |
| D-1 | **Critical** | SPEC A3 "Số ghế đã mua… đầu năm Y mới tới số hiện nay"; PLAN Task 7 bước 3 | `budget-lite-stock.steps.ts:26,135` cần **5** thuê bao vượt 10 % ghế trống ở tháng liền trước, thiếu thì trả `conflict`; `seed-runner.ts:62` đổi thành mã 4. Nạp 08/01/2027 thì tháng xét là 12/2026. Số ghế khi đó bằng đúng số người giữ: M365 9/9, GWS 3/3, Canva 3/3, GitHub 6/6, Jira 5/5, ChatGPT 3/3. Chỉ Figma (ghế Dev trống) và có thể Claude vượt 10 %, tức nhiều nhất 2. (Suy từ mã.) | "Số ghế về số hiện nay từ **ngày 1 của tháng liền trước ngày nạp** (08/01/2027 ⟹ 01/12/2026), không phải 01/01/Y." Thêm VD: "`demo.budget-lite-stock` ra `done` khi nạp 08/01/2027 có lịch sử." Xem Q1 |
| D-2 | **Critical** | SPEC `VD-7H3`; PLAN Task 9 bước 2 | `DOC:182,188`: `W9-INV-13` (GWS, 11 ghế) và `W9-INV-16` (Canva, 7 ghế) có `serviceMonthOffset: -1`, cố ý lệch, phải `OPEN`; `RR` ca `VD-8` đòi ít nhất 2 phiếu mở. Nạp tháng 1 thì tháng −1 là 12/2026, nên "phiếu lệch mở của hai năm bằng 0" trái với "danh sách phiếu lệch như trước". Thêm nữa, theo luật A3 thì `W8-INV-01` (12 ghế, sổ có 9) và `W8-INV-02` (8 ghế, sổ có 5) cũng thành lệch. | "Hóa đơn lịch sử không mở phiếu lệch nào. Phiếu mở của hai năm chỉ gồm các phiếu cố ý của bộ dữ liệu (`W9-INV-13`, `W9-INV-16`) khi tháng liền trước rơi vào năm cũ." Sửa D-1 theo Q1(a) thì các hóa đơn tháng −1 còn lại tự khớp |
| D-3 | **Critical** (chặng 1) | SPEC A8 "Từ tháng 2 giữ ngưỡng"; PLAN Task 2 và Task 5 | Dự phòng kho cứng 34 triệu (`finance.ts:25`), còn tiền ghế trống chỉ cộng các tháng đã khép từ mốc D0 − 95. Tiền ghế trống ÷ 34 triệu (chưa kể chênh hóa đơn): 28/02 **0,30**; 31/03 **0,60**; 03/05 **1,16**; 30/06 0,90; 31/12 0,90. Trong 2027 có 28 ngày khép 1 tháng, 31 ngày khép 2 tháng, 29 ngày khép 4 tháng. `seed-dates` ngày 28/02 chắc chắn đỏ. PLAN bảo gặp vậy thì ghi GAP, tức coder dừng ở việc đã đoán trước được. | "Dự phòng kho năm Y tính theo ngày nạp: tiền kho dự kiến của các tháng đã khép ÷ 0,9, làm tròn lên triệu; tháng 1 dùng 34 triệu. Trần năm (`currentYearCeilingFor`) dùng cùng số đó. Phép đo 85 tới 95 % giữ từ tháng 2." Thêm unit cho mọi ngày 2027, 2028. Xem Q2 |
| D-4 | **Critical** | SPEC A3 (Claude từ 01/05/(Y−1)), `VD-7H2`; PLAN "ít nhất 1" | Claude không có người giữ trước ngày nạp (`seats.ts` không có dòng nào). Ít nhất 1 ghế mỗi dòng là 625.000 + 3.125.000 = 3,75 triệu × 8 tháng = **30 triệu** trống. Hóa đơn Claude được ký thì `pool_variance_minor` = 0 (khác null), nên thuê bao lọt vào màn kho (`shared-pool-line.repo.ts:135-153`, `shared-pool-line-facts.service.ts` hàm `collectCandidateIds`). Tiền ghế trống 2026 thành 35,6 triệu, **26 %** thực chi, vượt ngưỡng 10 %. Con số "4 %" của SPEC chỉ đúng khi bỏ Claude; "1 %" của 2025 thật ra **5,5 %** (ghế Figma Dev trống 2,6 triệu). | "Claude bắt đầu ngày 1 của tháng nạp, không có lịch sử." Số hóa đơn khoảng 138, không phải 146. Tỷ lệ ghi lại: 5,5 % và 4,1 % (trước khi sửa D-1). Xem Q3 |
| D-5 | Required | SPEC A3; PLAN Task 7 | Có lịch sử thì năm Y có đủ ghế từ 01/01, nên ghế trống cộng dồn cả năm: nạp 30/06 là **51 triệu**, 31/12 là **114 triệu**, so với dự phòng 34 triệu. Màn ngân sách sẽ báo vượt kho (`sharedPoolOverReserve`). SPEC chỉ tính lại dự phòng của năm cũ. | Sửa cùng D-1 và D-3: tăng tới số hiện nay ở tháng −1, và dự phòng năm Y tính theo ngày |
| D-6 | Required | SPEC A3 dòng Ngân sách ("tiền ghế trống × 1,2") | "Kho" trên màn hình gồm cả **chênh hóa đơn** (`shared-pool-line.policy.ts:254-276`). Bốn hóa đơn `W9-INV-13` → `16` cộng thêm khoảng 2,19 triệu vào 12/2026. Dự phòng tính thiếu khoản này thì `BudgetReviewSweeper` tự báo Finance _vượt dự phòng_ ngay tháng 1 (`budget-review-reminder.service.ts`, hàm `warnAboutPool` xét tháng 12 năm trước). | "Dự phòng kho = (tiền ghế trống + chênh hóa đơn của năm) × 1,2." Thêm VD: "Nạp 08/01/2027 rồi gọi `BudgetReviewReminderService.noticeDue`: không có thông báo vượt dự phòng kho của 2026" |
| D-7 | Nit | SPEC A3 | Các job đã kiểm không bị dữ liệu cũ làm sai: đóng năm chỉ nhận trạng thái chưa `EXPIRED` (`version.repo.ts` `endedYearsToClose`); hạn kỳ chỉ đọc từ năm nay (`cycle.repo.ts` `upcomingOf`); tính seat-tháng chỉ quay lại tháng 12 (`seat-month.policy.ts` `endedMonthsOf`); nhắc đóng quý không hỏi quý 4 vào tháng 1 (`budget-review.policy.ts:175-185`). | Ghi bốn ý này vào A3 để người review sau khỏi dò lại |

**Đường ghi riêng có lọt vào API không?** Hướng thiết kế đúng: lớp chỉ khai trong module seed, và có gate `test/gates/module-graph.gate-spec.ts`. Rủi ro nằm ở chỗ đấu nối, xem C-1.

---

## Vai 2: egm-codebase-details

| Mã | Mức | Chỗ | Bằng chứng | Chữ thay |
| --- | --- | --- | --- | --- |
| C-1 | **Critical** | PLAN "Ràng buộc chung": chỉ được thêm lớp `LocalDemo…Api` và khai trong module seed | Hai chữ ký ở Task 8 nhận `tx: DbTx`. Lệnh seed không mở được giao dịch: `DemoAccountsApi` (`src/modules/installation/public/demo-accounts.api.ts`) mới là chỗ mở `runner.run` và ghi audit `OPERATOR`; `SeedCliModule` chỉ export `DemoAccountsApi`. Muốn gọi hai lớp mới phải sửa `src/modules/installation/`, tức phạm luật ⟹ GAP, dừng. | "Chặng 2 được sửa thêm `src/modules/installation/public/demo-accounts.api.ts` (hai hàm `recordSeatHistory`, `recordClosedBudgetYear`: mở giao dịch, ghi audit), `DemoAccountsPort` và `context()` trong `src/cli/seed/`." Hoặc cho hai lớp tự mở giao dịch như `LocalDemoStockIdleTaskApi` |
| C-2 | **Critical** | PLAN Task 7 bước 3, Task 9 bước 1 | Sổ ghế chỉ thêm, không sửa, không xóa (trigger `seat_changes_append_only`, `20261203000100…/migration.sql:320`). Khi khai thuê bao, API ghi luôn dòng `INITIAL` bằng `quantity` tại `startDate` (`subscription-period-lines.service.ts`, `createForPeriod`). Task 8 lại từ chối `delta` không dương. Vậy số gửi vào `POST /subscriptions` **phải là `opening`**. PLAN không nói; làm theo chữ thì M365 thành 12 ghế từ 2025 rồi cộng thêm. | Task 7 bước 3 thêm: "`subscriptionTerms` gửi `quantity` = `seatHistoryOf(...).opening` cho từng dòng. `purchasedQuantityOf` giữ nghĩa _số hiện nay_." |
| C-3 | Required | PLAN Task 7: tệp mới `seat-history.policy.ts` | `.dependency-cruiser.cjs:46` cấm vòng import trong `src/`. `catalog.steps` cần `opening`; `seat-history.policy` cần `grantedOnOf` của `baseline.steps`; `baseline.steps` đã import `catalog.steps`. Thành vòng, `arch:check` đỏ. | "Chuyển `subscriptionStartDate`, `monthlyDates`, `annualDates`, `grantedOnOf` sang tệp thuần `steps/subscription-dates.policy.ts`; ba tệp kia import từ đó." |
| C-4 | Required | PLAN Task 6 bước 1: "gọi lượt có hiệu lực (`TransferEffectSweeper`)" | Bộ dựng seed thay job này bằng `{}` (`test/support/seed-sweeper-overrides.ts`), và hàm `sweep()` của nó là `private`. | "Gọi `ctx.app.get(TransferRevocationService, { strict: false }).sweep()`" |
| C-5 | Required | SPEC A5; PLAN Task 4 bước 2 | `DEMO-DATA-MAP.md` dòng _MF-4 Ngoại lệ_ ghi "kho tiêu 85–95 %", "kho D0 sắp hết (~90 %)". `D30-5` chốt tháng 1 bằng 0 và bỏ đoạn này; PLAN không giao sửa. | Thêm vào bước 2: "Dòng `MF4-H-013`: tháng 1 kho đã dùng bằng 0, không diễn _kho sắp hết_; từ tháng 2 mới có 85 tới 95 %." |
| C-6 | Required | PLAN Task 7 bước 5, Task 9 bước 4: danh sách kỳ vọng đổi | Thiếu nhiều ca chắc chắn đỏ. `budget-targets.spec.ts` "charges the actual days…" đổi thành: 17/11/2026 ENG 21.434.516, ITO 47.407.097, DES 19.000.000, FIN 19.870.000; 01/10 là 19.413.000, 42.979.290, 17.100.000, 17.966.333; 31/12 là 22.962.000, 51.606.409, 20.900.000, 21.857.000. `baseline.steps.spec.ts:54,57,73` (ngày cấp, mặc định 130 ngày). `seed.integration-spec.ts:206,225` (chỉ chờ hai năm ngân sách). `test/support/seed-historical-spend.ts`. | Chép danh sách này vào Task 7 bước 5 và Task 9 bước 4 |
| C-7 | Required | PLAN Task 9 bước 1 và 2 | `historicalInvoiceSpecs` không xuất ra ngoài và chạy **bên trong** `demo.purchase-invoices` (`demo-documents.steps.ts`, hàm `invoices`). Bước 2 bảo mở rộng hàm này, bước 1 lại đặt bước riêng `history.invoices`: đọc được hai nghĩa. `invoiceFields` luôn ghi `issuedOn: ctx.today`; `multiLineBreakdown` chỉ đổi số ghế của dòng đầu, `Math.max(1, …)`. | "Các mốc `W10`/`L98` ở lại `demo.purchase-invoices`, số ghế lấy theo tháng. Bước `history.invoices` lo các tháng cũ hơn −3, mã `HIST-<APP>-<YYYYMM>`. `DemoInvoice` thêm `issuedOn?` và `lineQuantities?`." |
| C-8 | Nit | PLAN "Tệp tối đa 500 dòng" | `budget-targets.ts` 668 dòng, `demo-documents.steps.ts` 543 dòng tính cả chú thích; luật ESLint bỏ qua dòng trống và chú thích. | "500 dòng không tính dòng trống và chú thích. Phần mới của hóa đơn đặt trong `history.steps.ts`." |

---

## Vai 3: egm-implementation-readiness

| Mã | Mức | Chỗ | Vì sao coder phải đoán hoặc test không bắt | Chữ thay |
| --- | --- | --- | --- | --- |
| I-1 | **Critical** | PLAN Task 9 bước 3: `history?: boolean`, `seed-rerun` tắt | Cờ chỉ có trong `DemoRunInput`, còn ngày bắt đầu 2025 nằm trong bộ dữ liệu và luôn áp dụng (Task 7). Khi tắt: gửi `opening` mà không có `history.seats` ⟹ thiếu ghế, nhập ghế nền bị trigger sức chứa từ chối. Gửi đủ 12 ghế ⟹ kho cả năm vượt xa, `VD-12` đỏ. | "Cờ `history` nằm trong `DemoRunContext`. Tắt thì `monthlyDates`, `grantedOnOf`, `opening` và ngân sách dùng **đúng cách của chặng 1**; bật thì theo A3." Cần test cho cả hai nhánh |
| I-2 | **Critical** | PLAN Task 9 bước 5: thêm `seed-history` vào `seed-dates` | Mười số của `VD-7H1` và "đủ năm phòng" của `VD-7H2` chỉ đúng cho 08/01/2027. Nạp 28/02, 30/06 hoặc 31/12 thì HCN **không có thực chi năm 2025**, chỉ còn bốn phòng. Tỷ lệ ghế trống 2025 là 6,9 %, **13,5 %**, **33,7 %**. | "Suite đặt đồng hồ 08/01/2027 cho `VD-7H1`, `VD-7H2`. Ở năm ngày của `seed-dates` chỉ kiểm: mã 0 rồi mã 2; thực chi trong DB bằng `departmentSpendOf` của chính ngày đó; phòng **có thực chi** thì có ngân sách và còn lại không âm." |
| I-3 | Required | PLAN Task 8 bước 3: người và ngày của ngân sách cũ | "Ngày tạo trong tháng 12 của năm trước đó" có thể sớm hơn ngày vào làm. `NV-FIN1` vào làm 760 ngày trước: nạp 08/01/2027 thì vào 09/12/2024; nạp 31/12/2027 thì vào 01/12/2025, trong khi ngân sách 2025 đề tháng 12/2024. | "Ngày tạo, gửi, duyệt là 15, 18, 22/12 của năm trước. Người lập là `NV-FIN1` nếu đã vào làm, không thì `NV-FINH`; sớm hơn cả hai thì dùng ngày vào làm của người đó." |
| I-4 | Required | PLAN Task 8 `LocalDemoSeatHistoryApi.record` | Chưa nói dòng sổ ghi `source`, `reason`, `note` gì. CHECK chỉ cho một số cặp: `ADJUSTMENT` với `INITIAL`/`RENEWAL`; `VENDOR_RECORD` với `TOP_UP`/`REDUCE`. Chưa nói gọi lần hai thì sao: chỉ thêm, nên ghi lại sẽ nhân đôi ghế. | "Mỗi bước là `VENDOR_RECORD`, `TOP_UP`, `basis` `NONE`, `out_of_process = false`, `note` '[W8] số ghế nhập từ hồ sơ cũ', người ghi là IT Admin phụ trách. Đã có dòng cùng ngày và cùng `note` thì bỏ qua, trả 0." |
| I-5 | Required | SPEC `VD-7H4`, `VD-7H7`, MUT-7H1 | `VD-7H4` không ghi mã lỗi nên không phân biệt với lỗi "kỳ đã có". `VD-7H7` không ghi số. | `VD-7H4`: "422 `BUDGET.CYCLE_YEAR_PAST`; 422 `SEAT_LEDGER.EFFECTIVE_IN_CLOSED_MONTH`". `VD-7H7`: "31/01/2025: **6**; hôm nay: 12" |
| I-6 | Required | PLAN Task 4 bước 1, 2: đọc bảng demo | Một dòng bảng hiện có hai Request (`R24` với `R25`; `R56` với `R57`), trạng thái viết ghép "`COMPLETED` / `ASSIGNED` (2)", "`OUTCOME_RECORDED` (2), `R55 COMPLETED`". Hàm đọc "một dòng ra bốn trường" không xử lý được. | "Mỗi Request một dòng riêng. Ô trạng thái của dòng Request chỉ có đúng một mã trong dấu `` ` ``. Ví dụ: `[W8-R21]` (`NV-ENGH · Claude Team (Premium)`) · `AWAITING_SPEND_DECISION`; `[W8-R25]` (`NV-ENG2 · Google Antigravity Google AI Pro`) · `AWAITING_EXECUTION`." |
| I-7 | Required | PLAN Task 6 `VD-7A6`, `VD-7A6b` | Thiếu **phòng đến** của điều chuyển, tên route của hàng việc IT và trường để lọc. `NV-ENG2` còn việc thu hồi (trả Jira), không được đếm. `openRequestCount` chỉ trưởng phòng đọc được, chưa ghi người đăng nhập. | "Chuyển `NV-ENG2` từ ENG sang DES, hiệu lực D0. Super Admin gọi xem trước; `NV-ENGH` đọc hồ sơ thành viên; `NV-ITA1` đọc hàng việc, chỉ đếm việc `GRANT` ở `QUEUED` hoặc `IN_PROGRESS`." Coder ghi route thật vào PROGRESS trước khi viết |
| I-8 | Required | SPEC A10, `VD-7A10` | A10 và `D30-7` đòi mỗi người "còn một yêu cầu đang xử lý", nhưng `VD-7A10` không kiểm. Bỏ hết yêu cầu mở của `NV-DES1` thì test vẫn xanh. | Thêm: "và ít nhất một Request ở `AWAITING_EXECUTION` hoặc `EXECUTING` (`NV-DES1`: `R29`; `NV-ENG2`: `R25`, `R28`, `R30`)" |
| I-9 | Required | PLAN thứ tự và cổng kiểm | (a) Task 6 "làm trước Task 5 bước 5" nhưng đứng sau. (b) Task 5 bước 5 đòi "một lượt CI ở đồng hồ 08/01/2027" mà `ci.yml` không có chỗ đặt ngày. (c) Tiêu đề PLAN bảo đọc SPEC 0.5, dòng dưới ghi 0.6. | (a) Đổi Task 6 thành Task 5, Task 5 thành Task 6. (b) "Thêm `2027-01-08 05:00:00` vào `matrix.utc`", vừa đủ cho ngày bảo vệ. (c) Sửa thành 0.6 |
| I-10 | Nit | PLAN Task 4 `VD-7A9` | "Dời đồng hồ sang D0 + 1" chưa nói cách. | "Dùng `pretendBusinessToday` ở `test/support/pretend-today.ts`" |

**Đột biến.** MUT-7A1, 7A2, 7A3, 7H3 có test bắt thật (đã tính). MUT-7A6 bắt được, vì ngày hiện tại vẫn được đếm là có số liệu dù ghi `PARTIAL` (`usage-overview.repo.ts`, suy từ mã). MUT-7A4 đã có `seed-calendar-january` bắt sẵn. MUT-7H2 bắt được ở 08/01/2027. MUT-7H1 chỉ chắc khi `VD-7H7` ghi rõ số 6.

**Phần B.** Không thấy mâu thuẫn với phần A.

---

## Câu hỏi cho chủ dự án

**Q1. Số ghế đã mua tăng tới mức hiện nay từ lúc nào?** (D-1, D-2, D-5)
- **(a, khuyến nghị)** Từ ngày 1 của tháng liền trước ngày nạp. Việc kho và các hóa đơn tháng trước chạy như nay. Ghế trống 2026 khoảng 11 % thực chi, nên ngưỡng `VD-7H2` nâng từ 10 lên 15 %. Cách giải thích: tháng 12 mua thêm ghế chuẩn bị cho năm mới.
- (b) Giữ 01/01/Y như SPEC, rồi sửa bước việc kho và số ghế của sáu hóa đơn tháng trước. Tỷ lệ đẹp hơn (4 %) nhưng nạp tháng 1 không còn dữ liệu diễn việc kho.

**Q2. Dự phòng kho của năm hiện hành** (D-3)
- **(a, khuyến nghị)** Tính theo ngày nạp để luôn dùng khoảng 90 %; tháng 1 giữ 34 triệu.
- (b) Giữ 34 triệu cứng, chỉ đo 85 tới 95 % vào những ngày khép đúng ba tháng. Nạp cuối tháng 2 chỉ thấy khoảng 30 %.

**Q3. Claude có lịch sử không?** (D-4)
- **(a, khuyến nghị)** Không: bắt đầu từ tháng nạp, vì chưa ai giữ ghế trước đó.
- (b) Có từ 05/2026 và thêm người giữ cũ. Đổi thực chi, ngân sách và nhiều số đếm.
- (c) Có từ 05/2026, để trống. Năm 2026 có 30 triệu tiền ghế không ai dùng, khó giải thích.

**Đề xuất về thứ tự:** chặng 1 giao được sau khi sửa D-3, C-4, C-5, I-6 → I-9. Chặng 2 cần viết lại Task 7 → 9 rồi soát lại một lượt.

---

## Đã đọc và chưa kiểm

**Đọc trọn:** SPEC.md, PLAN-SEED.md, ba persona; `budget-targets.ts`, `budget.steps.ts`, `catalog.steps.ts`, `baseline.steps.ts`, `finance.steps.ts`, `demo-invoice-period.steps.ts`, `seed-steps.ts`, `catalog.ts`, `seats.ts`, `finance.ts`, `documents.ts`, `organization.ts`, `invoice-period.ts`, `DEMO-DATA-MAP.md`; `seed-rerun`, `seed-calendar`, `seed-calendar-january`; `release-clock-suites.cjs`, `run-release-clock.cjs`, `test-clock/action.yml`; `seat-month.service.ts`, `year-end.service.ts`.

**Đọc một phần:** `demo-documents.steps.ts`, `budget-lite-stock.steps.ts`, `collector.steps.ts`, `seed-run.ts`, `budget-targets.spec.ts`, `seed.integration-spec.ts`, `nightly.yml`, README của seed; `seat-ledger.*`, `version.repo.ts`, `cycle.*`, `shared-pool-line*`, `budget-review*`, `purchase-invoice*`, `usage-overview*`, `transfer-*`; các migration sổ ghế và ngân sách; `DECISIONS.md`, `TONG-HOP-VIEC.md`, `BACKLOG.md`, `docs/guides/seed.md` và `project-decisions.md` (chỉ grep).

**Không đọc:** `ARCHITECTURE.md`, `docs/rules/*`, `AGENTS.md` của repo BE.

**Chưa kiểm được:**
- Nạp thật ở bất kỳ ngày nào, và thời gian nạp thêm khoảng 140 hóa đơn.
- Chênh thực chi 5 % (`VD-3`) ở tháng 2 tới tháng 12.
- Số 16 của `endDatesBeforeTheFloor` cuối năm sau khi bỏ quyền `K1`. Theo ngày hết hạn thì ba quyền `K1` không nằm trong số đó, nhưng chưa chạy.
- `VD-7A4` với bốn hộp thư thật.
- Con số "305 ngày" ở Task 7 bước 5.
- CHECK của `budget_version_decisions`.