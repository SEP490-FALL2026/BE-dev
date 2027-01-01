# EGM Đợt 7, phần A (seed): bốn vai nhẹ + readiness phần mới, SPEC 0.7 + PLAN-SEED 0.3, đối chiếu `e0a3368d0`

**Cách kiểm.** Tôi chỉ đọc, không nạp seed, không chạy test. Các con số tính bằng cách nạp mã seed ở SHA trên vào bộ nhớ (Node, không ghi tệp), vá đúng như SPEC/PLAN mô tả rồi quét mọi ngày của 2027 và 2028. Chỗ chỉ đọc mã thì ghi "suy từ mã".

**Viết tắt:** `BT` = `src/cli/seed/steps/budget-targets.ts`; `CS` = `src/cli/seed/steps/catalog.steps.ts`; `RR` = `test/integration/installation/seed-rerun.integration-spec.ts`; `PI` = `src/modules/requests/purchase-invoice`.

## Kết luận

| Vai | Kết quả | Vì |
| --- | --- | --- |
| zoom-out | CHƯA ĐẠT | Z-1, Z-2 |
| inventive-catalyst | CHƯA ĐẠT | V-1 |
| comprehension | CHƯA ĐẠT | H-1, H-2 |
| structural + style | CHƯA ĐẠT | S-1, S-2 |
| Readiness phần mới, chặng 1 | CHƯA ĐẠT | R-2 |
| Readiness phần mới, chặng 2 | CHƯA ĐẠT | R-1, R-3 → R-7 |

Ba điểm nặng nhất:

1. **Chặng 2 không ký được hóa đơn lịch sử.** Mỗi tài khoản chỉ xin được 20 mã ký trong một giờ. Seed hôm nay đã dùng 17. Nạp 08/01/2027 cần ký thêm 117 hóa đơn, nên hỏng từ hóa đơn lịch sử thứ tư.
2. **A11 cộng thừa chênh hóa đơn.** Hệ thống ghi chênh vào tháng **ký**, không phải tháng dịch vụ. Tháng ký là tháng nạp, chưa khép, nên lúc nạp chưa được tính. Theo công thức hiện tại, kho chỉ dùng khoảng 81 % ở tháng 2, và job ngày 28/02 sẽ đỏ.
3. **Bộ dữ liệu đem đi bảo vệ gần như không được test các cảnh diễn.** Lệnh thật bật lịch sử, còn mọi suite cũ, kể cả suite "người để diễn", đều tắt lịch sử.

### Số đã tính lại và ĐÚNG

- `VD-7A2b`: 88, 86, 85, 68, 25 triệu. Có lịch sử: 80 và 70 triệu; `2026-12-26` ra 70.
- `VD-7H1`: đúng cả mười số. `idleCostOf` 2026 đúng 14.951.763.
- `VD-7H7`: 6; 9; 12; 12.
- `VD-7A12`: đúng cả năm mốc tiền ghế trống.
- 55 kỳ năm 2025, 83 kỳ năm 2026; tỷ lệ ghế trống 5,5 % và 11,0 %.
- Có lịch sử và đủ sáu mức dự phòng nhỏ: DES và FIN có ngân sách ở mọi ngày 2027, 2028.
- Trần năm cao nhất 1,155 lần (tính với Dự phòng kho đã sửa theo R-2), dưới ngưỡng 1,2.
- Hợp đồng D-1 đã sửa đúng: ở tháng 12/2026 số ghế về đủ 12, 10, 8+1, 6, 8, 8, 5.

---

## Vai 1: zoom-out

| Mã | Mức | Chỗ | Bằng chứng, vì sao | Chữ thay |
| --- | --- | --- | --- | --- |
| Z-1 | Required | PLAN thứ tự Task 1 → 6 | SPEC mục 1 ghi "Chưa đo: nạp thật ở tháng 2 tới tháng 12". Ngày bảo vệ 08/01/2027 cũng chưa nạp thật lần nào, mới đo 02/01. Việc rủi ro nhất đang nằm ở task cuối, sát hạn 04/01. | Tách Task 6 bước 1 thành **Task 0**: "Thêm job `seed-dates`, chạy ngay trên nhánh ở `2027-01-02`, `2027-01-08`, `2027-01-31` trước khi sửa gì. Ghi danh sách chỗ đỏ vào PROGRESS. Các ngày 28/02, 30/06, 31/12 chạy sau Task 1 và 2." Task 2 bước 4 khi đó dùng luôn job này, bỏ nhánh `mut/d7-jan` |
| Z-2 | Required | PLAN "mọi suite đang có gửi `false`"; Task 9 bước 3 | `ops:seed` gửi `true`, nên dữ liệu trên VPS là bản **có** lịch sử. Nhưng VD-7A5 → 7A11 (người diễn, thẻ AI, số khớp giữa các màn) chỉ chạy ở bản **không** lịch sử. Đây là đúng các cảnh hội đồng sẽ xem. | Thêm Task 9 bước 3b: "`seed-demo-people` chuyển sang `history: true`; VD-7A6, 7A6b, 7A9, 7A10, 7A11 giữ nguyên kỳ vọng. `seed-history` gọi thêm `queryVd16DemoMapMismatches` và `queryVd12Ceilings`. Kỳ vọng nào đổi thì ghi GAP, không sửa cho xanh." |
| Z-3 | Nit | PLAN Task 6 bước 5 "đủ sáu ngày" | Ba ngày 28/02, 30/06, 31/12 cần cho `D27-9` nhưng không cần cho buổi bảo vệ. Đang bắt chặng 1 chờ cả sáu. | Xem câu hỏi Q2 |

Không thấy phần nào khác thừa mà bỏ được mà không mất điều Owner đã chốt. A5 (bảng dữ liệu demo) và A7 giữ là đúng.

---

## Vai 2: inventive-catalyst

| Mã | Mức | Chỗ | Bằng chứng, vì sao | Chữ thay |
| --- | --- | --- | --- | --- |
| V-1 | Required | PLAN Task 1 bước 6 và Task 7: `idlePoolCostOf(fixture, today)`, `idleCostOf(ctx, year)`, `departmentSpendOf(ctx, year)`, `expectedOf().spentThrough` | Bốn hàm tính hai con số. Chặng 2 phải mở lại `idlePoolCostOf` (Task 7 bước 6). Hai công thức cho cùng "tiền ghế trống" sẽ lệch nhau. | Task 1 tạo luôn dạng cuối: "`idleCostOf(ctx, year, throughMonth): number` ở `pool-reserve.policy.ts`; `poolReserveFor` gọi `idleCostOf(ctx, Y, lastClosedMonth(today))`." Task 7 chỉ đổi nơi lấy số ghế từng tháng, không thêm hàm. Đánh đổi: Task 1 viết thêm tham số năm khi chưa dùng |
| V-2 | Required | PLAN Task 8 bước 1, 3: tự ghi dòng sổ ghế | `SeatLedgerService.recordVendor(tx, line, { delta, effectiveOn, note, actor, checkClosedMonth: false })` đã ghi đúng `VENDOR_RECORD`, `out_of_process = false`, và có sẵn cờ bỏ kiểm tháng đã khép (`seat-ledger.service.ts`, `recordVendor`). PLAN trỏ tới `insertLedgerRow`, là hàm **private**. | Bước 3: "`LocalDemoSeatHistoryApi.record` gọi `SeatLedgerService.recordVendor` với `checkClosedMonth: false` cho từng bước, sau khi kiểm chưa có dòng cùng ngày và cùng `note`. Không ghi thẳng `seat_changes`." Đánh đổi: `CatalogLocalSeedFacadeModule` nay chỉ có hai provider, phải khai thêm các lớp mà `SeatLedgerService` cần |
| V-3 | Nit | `withHistory(fixture)` | Hướng này tốt: một chỗ rẽ, chặng 1 không đổi. Rủi ro là hai cấu hình phải nuôi song song, xem Z-2. | Thêm một câu: "Sau buổi bảo vệ, cân nhắc bỏ nhánh không lịch sử." |

Hai lớp ghi riêng (ghế và ngân sách): cần cả hai, vì API từ chối đúng hai việc đó. Không có cách gộp đơn giản hơn.

---

## Vai 3: comprehension

**Tài liệu này đề xuất gì (theo cách tôi hiểu).** Sửa dữ liệu demo để nạp được ở bất kỳ ngày nào của 2027. Chặng 1 sửa cách tính ngân sách phòng IT và Dự phòng kho, thêm test và bảng dữ liệu demo. Chặng 2 thêm số liệu 2025 và 2026: ghế, thực chi, hóa đơn, ngân sách đã đóng.

**Hệ thống hiện tại chạy thế nào (theo tài liệu).** Lệnh seed gọi API thật theo đúng vai, trừ vài việc ghi thẳng qua lớp chỉ dùng cho seed. Mọi ngày tính theo ngày nạp. Tháng chưa khép thì chưa có thực chi.

| Mã | Mức | Chỗ | Vì sao hiểu sai | Chữ thay |
| --- | --- | --- | --- | --- |
| H-1 | Required | PLAN Task 3 bước 1: "Dùng `seedCalendarHarness` nếu tháng hiện tại cho phép, không thì dựng như `seed-rerun`" | "Cho phép" là gì thì không nói. Harness này chỉ giả đồng hồ ứng dụng, DB vẫn giờ thật (`test/support/seed-calendar-harness.ts`), đúng cái bẫy SPEC B6 cấm. | "Dựng như `seed-rerun`, chạy ở giờ thật. Không dùng `seedCalendarHarness`." |
| H-2 | Required | PLAN Task 9 bước 3: "Đồng hồ 08/01/2027: `VD-7H1`…" | Không nói đặt đồng hồ bằng cách nào. Coder dễ dùng harness trên. Chạy ở CI thường (giờ thật) thì mười số của VD-7H1 sai. | "Suite không tự đổi giờ. Ngày hôm nay là 2027-01-08 (job `seed-dates`) thì kiểm số cứng VD-7H1, 7H2, 7H3, 7H7. Ngày khác thì chỉ kiểm phần chung ở câu dưới. VD-7H4, 7H5, 7H8, 7H9 chạy ở mọi ngày của tháng 1." |
| H-3 | Nit | SPEC A3 dòng Hóa đơn: "mỗi tháng một hóa đơn đã ký"; VD-7H3 lại có "trừ các kỳ cố ý để trống" | Hai câu khác nhau. GitHub, Jira có kỳ để trống, chờ ký hoặc bị trả. | A3 thêm: "trừ tháng −3 và −2 của GitHub, Jira, dành cho bước `demo.invoice-period-tasks`" |
| H-4 | Nit | SPEC A3: "đề ngày trong tháng"; PLAN: "ngày cuối tháng dịch vụ"; `W10-HIST`, `L98-HIST`, `W9-INV-13` → `16` vẫn đề ngày nạp (`demo-documents.steps.ts`, `invoiceFields`) | Người đọc tưởng mọi hóa đơn 2026 đều đề ngày năm 2026. | "Hóa đơn `HIST-` đề ngày cuối tháng dịch vụ. Hóa đơn có sẵn của bộ dữ liệu giữ ngày nạp." |
| H-5 | Nit | Cả hai tệp | Chưa giải thích: `D0`, đèn `GREEN`/`UNDER`, `K1`/`K2`, "nhịp chi", `MF-1` → `MF-5`, "kỳ P2/P3". | Thêm bảng từ sáu dòng ở đầu SPEC mục 2. `D0` = ngày nạp; `K1` = quyền mua riêng cho một người; `K2` = ghế trong kho dùng chung |

---

## Vai 4: structural + style

### Bảng VD/MUT ⟹ Task

| Mã | Task | Mã | Task |
| --- | --- | --- | --- |
| VD-7A1 | 6 | VD-7H1 | 7, 9 |
| VD-7A2, 7A2b, 7A2c | 1 (7A2b có lịch sử: 7) | VD-7H2, 7H3 | 9 |
| VD-7A3 | 6 bước 1b | VD-7H4 | 8 |
| VD-7A4 | 3 | VD-7H5 | 9 |
| VD-7A5, 7A5b | 4 | VD-7H6 | 7 |
| VD-7A6, 7A6b | 5 | VD-7H7, 7H8, 7H9 | 9 |
| VD-7A8 | 2 | MUT-7A1, 7A2, 7A3, 7A7 | 1 |
| VD-7A9, 7A10, 7A11 | 4 | MUT-7A4 / 7A5 / 7A6 | 6 / 3 / 4 |
| VD-7A12 | 1 | MUT-7H1, 7H3, 7H4 | 7, chạy lại ở 9 |
| VD-7B1 → 7B3 | ngoài PLAN, đúng | MUT-7H2 | 9 |

Mọi VD và MUT của phần A đều có task. Không có mã mồ côi.

| Mã | Mức | Chỗ | Bằng chứng, vì sao | Chữ thay |
| --- | --- | --- | --- | --- |
| S-1 | Required | SPEC VD-7A1 và B6 ("**năm** ngày của VD-7A1") với PLAN Task 6 ("**sáu** ngày", có 08/01) | Ngày bảo vệ thiếu trong SPEC. | VD-7A1: "ngày seed lần lượt 02/01, **08/01**, 31/01, 28/02, 30/06, 31/12". B6: "ở **sáu** ngày của VD-7A1" |
| S-2 | Required | SPEC A3 "5 triệu và 21 triệu", VD-7H2 "(5 và 21 triệu)"; `egm/00-TONG-HOP.md` dòng D-6 | Dựa trên giả định sai, xem R-2. | "5 triệu và **18 triệu**" ở cả hai chỗ của SPEC |
| S-3 | Nit | PLAN Task 7 bước 2: `idleCostOf` 2025 là 3_397_606 | Làm tròn từng dòng thuê bao mỗi tháng như sản phẩm (`shared-pool-line.policy.ts`, `poolPeriodMonthCost`) thì ra **3.397.605**. Lệch 1 đ do cách làm tròn. | "3_397_605, làm tròn theo từng dòng thuê bao mỗi tháng như `poolPeriodMonthCost`" |
| S-4 | Nit | SPEC mục 6, Q5: "khớp `D27-16`" | `D30-8` đã thay `D27-16`. | "đúng `D30-5`" |
| S-5 | Nit | PLAN bảng "Tệp" | Thiếu tệp của Task 7 → 9, `shared-demo-v5-finance.spec.ts` và `test/support/seed-historical-spend.ts` (đọc `expectedOf`, `purchasedQuantityOf`). | Thêm ba dòng |
| S-6 | Nit | SPEC bảng MUT và mục 6 | Thứ tự lộn: `7H4` trước `7A7`; Q6 đứng sau Q9. | Xếp theo số |

---

## Readiness phần mới (A3, A11, Task 1 bước 6–7, Task 5–9)

| Mã | Mức | Chỗ | Bằng chứng, vì sao | Chữ thay |
| --- | --- | --- | --- | --- |
| R-1 | **Critical** | SPEC A3 dòng Hóa đơn; PLAN Task 9 bước 2 "đi qua API thật: nộp rồi ký" | `confirmation-code.policy.ts:5`: `CONFIRMATION_CODE_HOURLY_PER_ACCOUNT_LIMIT = 20`. `confirmation-challenge.service.ts`, hàm `enforceLimits`, chặn theo tài khoản, chung cho mọi hóa đơn; quá mức thì khóa thêm một giờ. Seed chỉ có một Finance ký. Hôm nay dùng 17 mã (6 hóa đơn mẫu `CONFIRMED`, 11 hóa đơn `W10`/`L98`). Nạp 08/01/2027 cần thêm **117** (138 kỳ, trừ 17 kỳ đã có hóa đơn và 4 kỳ để trống). `demo-api-client.ts` chờ tối đa 65 giây, thử 5 lần rồi báo lỗi; bước thành `conflict`, seed thoát mã 4. Hệ quả phụ: 117 thư OTP gửi vào hộp thư thật của Finance nếu đặt `SEED_DEMO_FINANCE_EMAIL`. (Suy từ mã.) | Cần Owner chọn, xem **Q1**. Theo (a) thì thêm vào Task 8: "`LocalDemoSigningChallengeApi.issueQuietly(actor, invoiceId): Promise<{ challengeId: string; code: string; statementVersion: string }>`: gọi `ConfirmationChallengesApi.issue` trong lệnh seed, với `mail.kind = 'CUSTOM'` và hàm `enqueue` chỉ giữ lại mã, không xếp thư. Chỉ `history.invoices` dùng. Bước ký vẫn gọi `POST /purchase-invoices/:id/confirmation` qua API." Thêm VD: "Nạp có lịch sử: số thư `PURCHASE_INVOICE_SIGNING_CODE` bằng khi không có lịch sử." Mục "Ràng buộc chung" cho sửa thêm `RequestsLocalSeedFacadeModule` |
| R-2 | **Critical** (chặng 1) | SPEC A11 "+ chênh hóa đơn còn mở phiếu"; A3 "+ chênh của mọi hóa đơn cố ý lệch có tháng dịch vụ trong năm đó" | `PI/confirmation/purchase-invoice-confirmation.service.ts:163`: `varianceMonth = firstOfMonth(businessDateAt(now, …))`, tức tháng **ký**. Seed ký ở tháng nạp. `shared-pool-line-facts.service.ts`, `yearFigures`, chỉ cộng tới đầu tháng hiện tại. Vậy lúc nạp, chênh hóa đơn bằng 0 ở cả năm Y lẫn năm cũ. Tính theo A11 hiện tại: 28/02/2027 dự phòng 12,4 triệu, dùng 10,05 triệu = **81 %**; cả tháng 2 đều dưới 85 %. Có lịch sử thì **mọi ngày** từ tháng 2 đều dưới 85 % (81 tới 84 %). Unit VD-7A12 vẫn xanh vì tự dùng lại công thức sai. Lượt soát trước (D-6) đã nêu sai điểm này. | A11: "từ tháng 2 bằng tiền ghế trống các tháng đã khép ÷ 0,9, làm tròn lên trăm nghìn. Không cộng chênh hóa đơn: hệ thống ghi chênh vào tháng ký, là tháng nạp, chưa khép." Khoảng số mới: chừng 10,8 tới 44,1 triệu, coder chạy lại cho đúng. A3: "Dự phòng kho bằng tiền ghế trống × 1,2, làm tròn lên triệu, ít nhất 1 triệu: 5 triệu và **18 triệu**." Bỏ mọi hóa đơn lệch khỏi `poolReserveFor`. Với cách này tỷ lệ dùng là 89 tới 90 % ở mọi ngày, có hay không có lịch sử |
| R-3 | Required | PLAN Task 9 bước 2: "lấy danh sách này từ chính `INVOICE_PERIOD_SEEDS`"; "mọi tháng còn thiếu" | `invoice-period.ts`: bảng này chỉ có mã thuê bao, số ngày lùi và trạng thái, **không có tháng**. Tháng được chọn lúc chạy từ `missing-periods`. `InvoiceRow` cũng chỉ có `id`, `state`, `vendorInvoiceNumber`, nên không đọc được tháng nào "còn thiếu". Để trống sai: GitHub có thể lấy nhầm kỳ 09/2026, vì ngày tạo lùi 120 ngày. | "Hàm thuần `historyInvoiceMonths(ctx, subscriptionKey): string[]`: mọi tháng từ ngày bắt đầu tới tháng −1, trừ tháng đã có trong `ctx.fixture.invoices` (đích `CONFIRMED`) hoặc `historicalInvoiceSpecs`, và trừ tháng **−3, −2** của GitHub và Jira." Unit cho 08/01/2027: 117 kỳ; GitHub, Jira thiếu 2026-10 và 2026-11 |
| R-4 | Required | PLAN Task 7 bước 1: chỉ chuyển bốn hàm ngày | `seatHistoryOf` cần "số hiện nay" từng dòng, tức `lineQuantityOf` (private), `purchasedQuantityOf`, `baselineSeatsOf`, `subscriptionPrimaryPlan`, đều ở `CS`. Còn `CS` phải import `seatHistoryOf` để gửi `opening` (bước 5). Vẫn thành vòng, `arch:check` đỏ (`.dependency-cruiser.cjs`, `no-circular`). C-3 mới sửa được một nửa. | Bước 1 chuyển thêm: "`subscriptionHasPlan`, `subscriptionPrimaryPlan`, `subscriptionMonthlyPriceOf`, `baselineSeatsOf`, `lineQuantityOf` (xuất ra), `purchasedQuantityOf`. Tệp đặt tên `subscription-facts.policy.ts`. `catalog.steps` xuất lại các hàm cũ để nơi khác không phải đổi import. Chiều import: `subscription-facts` ← `seat-history` ← `catalog.steps`, `pool-reserve`." |
| R-5 | Required | PLAN Task 8: `recordedByAppUserId: string` | Cột là `recorded_by_employee_id`, khóa ngoại tới `employees` (migration `20261203000100…:206`). Truyền id tài khoản thì vi phạm khóa ngoại. | "`recordedByEmployeeId: string`, là IT Admin phụ trách thuê bao" |
| R-6 | Required | PLAN Task 8 bước 4 và chữ ký `recordClosedYear` | Không nói giá trị của **kỳ** ngân sách. `CycleRepo.insert` bắt buộc có hạn nộp và hạn quyết. Không gọi `open` thì `cycleStateOf` trả `DRAFT`: năm 2025 hiện là bản nháp. | "Kỳ: `submissionDeadline` 15/12, `decisionDeadline` 22/12 của năm trước. Gọi `CycleRepo.open` với người lập, ngày mở là ngày muộn hơn trong 10/12 và ngày vào làm. Phiên bản: `insert` ⟹ `setSent` ⟹ `setState('APPROVED')` ⟹ `DecisionRepo.insert` ⟹ `expire`." Tôi đã đọc CHECK và trigger của `budget_versions`, `budget_version_decisions`, `budget_cycles`: không thấy cái nào chặn cách này |
| R-7 | Required | SPEC VD-7A12 "Chưa có lịch sử" | Bản đem đi bảo vệ có lịch sử, nhưng không VD nào kiểm Dự phòng kho năm Y ở bản đó. | Thêm **VD-7H10** (unit, Task 7): "Có lịch sử, mọi ngày 2027, 2028: tháng 1 là 34 triệu; từ tháng 2 phần dùng trong 85 tới 95 %; trần không quá 1,2 lần. Mốc tiền ghế trống: 28/02/2027 10.053.323; 31/03 10.459.429; 30/06 11.585.581; 31/12 14.473.591" |
| R-8 | Nit | PLAN Task 9 bước 2 | 117 lần nộp và ký tạo 117 thông báo cho Finance và 117 cho IT Admin (`purchase-invoice-submission.service.ts` `tellFinance`; `tell` ở lớp ký). Chuông thông báo lúc diễn sẽ đầy hóa đơn cũ. | "Cuối `history.invoices`: nếu Owner đồng ý, gọi `POST /notifications/read-all` cho Finance và IT Admin." Lưu ý: lệnh này đánh dấu đã đọc cả thông báo khác có tới lúc đó |

**Task 5:** `TransferRevocationService` và `pretendBusinessToday` dùng đúng cách. Các trường `grantSummary`, `openRequestsToCancel`, `provisioningInFlight`, `moneyBack`, `openRequestCount` đều có thật.

**Task 1 bước 7:** không có vòng import ở chặng 1. `finance.steps` import cả hai tệp là được.

---

## Câu hỏi cho chủ dự án

**Q1. 117 hóa đơn cũ ký bằng cách nào?** (R-1) Hệ thống chỉ cho một người xin 20 mã ký mỗi giờ. Ký qua đường thật thì mất khoảng sáu giờ và gửi 117 thư.
- **(a, khuyến nghị)** Lệnh seed tự lấy mã, không gửi thư, không tính vào hạn 20 mã. Bước ký vẫn qua API thật. Mã này chỉ có trong lệnh seed. Điểm phải chấp nhận: hồ sơ ký ghi "xác thực qua email" dù thư không được gửi.
- (b) Chỉ làm hóa đơn cho ba tháng gần nhất như hiện nay; năm cũ có ngân sách và thực chi nhưng không có hóa đơn. Nhanh nhất, nhưng trái `D30-8`.
- (c) Ghi thẳng hóa đơn đã ký vào DB. Phải dựng lại nhiều bảng, dễ sai số.

**Q2. Chặng 1 có phải chờ xanh cả sáu ngày mới gộp không?** (Z-3)
- **(a, khuyến nghị)** Gộp khi 02/01, 08/01, 31/01 xanh. Ba ngày còn lại phải xanh trước khi đóng Đợt 7. Giữ được hạn 04/01.
- (b) Chờ đủ sáu ngày như PLAN hiện tại.

---

## Đã đọc và chưa kiểm

**Đọc trọn:** SPEC 0.7, PLAN-SEED 0.3, `egm/00`, `egm/01`; năm persona (phần đầu của `inventive_catalyst`); `budget-targets.ts`, `budget.steps.ts`, `finance.steps.ts`, `catalog.steps.ts`, `baseline.steps.ts`, `budget-lite-stock.steps.ts`, `demo-invoice-period.steps.ts`, `demo-documents.steps.ts`, `seed-steps.ts`, `seed-run.ts`, `demo-run.types.ts`, `finance.ts`, `seats.ts`, `invoice-period.ts`, `documents.ts`, `demo-dates.ts`; `demo-accounts.api.ts`; `account-rate-limit.ts`; `purchase-invoice-signing.service.ts`; `seat-month.service.ts`; `seed-calendar-harness.ts`, `seed-historical-spend.ts`, `release-clock-suites.cjs`.

**Đọc một phần:** `purchase-invoice-confirmation.service.ts`, `confirmation-challenge.service.ts`, `purchase-invoice-missing-periods*`, `purchase-invoice-submission.service.ts`, `shared-pool-line*`, `budget-table-view.service.ts`, `seat-ledger.service.ts`, `version.repo.ts`, `cycle.repo.ts`, `year-end.service.ts`, `RR`, `seed-v6-queries.ts`, `DEMO-DATA-MAP.md`, `demo-api-client.ts`, `seed.command.ts`; các migration ngân sách và sổ ghế (chỉ các CHECK, trigger liên quan); `DECISIONS.md` (chỉ grep các quyết định trong hợp đồng).

**Không đọc:** `ARCHITECTURE.md`, `docs/rules/*`, `run-release-clock.cjs`; `nightly.yml` chỉ grep.

**Chưa kiểm được:**
- Nạp thật ở bất kỳ ngày nào, và thời gian nạp thêm 117 hóa đơn.
- R-1 và R-2 suy từ mã, chưa chạy trên DB. Phần 81 % là số tính, dựa trên việc chênh hóa đơn không được cộng.
- Cách (a) của Q1: suy từ mã là bộ đếm 20 mã không áp trong lệnh seed (`AccountRateLimiter` bỏ qua khi không có `ThrottlerStorage`). Coder phải thử trước khi viết tiếp.
- Khoảng số Dự phòng kho mới (10,8 tới 44,1 triệu) là suy ngược từ lượt quét cũ, có thể lệch 0,1 triệu.
- Con số "45,8 triệu" của SPEC A11: theo đúng công thức cũ tôi ra 45,3 triệu, chưa rõ vì sao khác. Sửa theo R-2 thì số này không còn dùng.
- Kỳ hóa đơn trống của Jira ở các ngày nạp ngoài tháng 1: kỳ −3 có lúc chưa tới hạn theo ngày tạo lùi 80 ngày; tôi chỉ tính tay vài ngày.