# Review code R1 (Opus): gói hóa đơn từng kỳ, lane L3, L2, L5A

> **Skill Preflight:** `agent-skills:code-review-and-quality` (quy trình review 5 trục, nhãn mức, xem test trước rồi tới code),
> `superpowers:verification-before-completion` (mỗi khẳng định đều dẫn `file:dòng`/hàm đã đọc hoặc lệnh đã chạy). Không có skill
> security riêng: gói không đụng quyền hay đăng nhập, phần quyền nộp đã kiểm trong trục Correctness.
>
> **Phạm vi:** chỉ đọc. So `origin/dev` `a5f4da87f` với `origin/feat/invoice-period-money` `b488dc76a` (L3),
> `origin/feat/invoice-period-rules` `61c262b71` (L2), `origin/feat/invoice-period-submit` `b15ddedfb` (L5A). Không chạy test, không sửa code.
> **CI (đã kiểm bằng `gh run list`):** CI của commit đầu nhánh xanh ở cả ba lane: L3 run `47338198367`, L2 `47342988845`, L5A `47357543561`.
> **Gốc nhánh:** L3 và L2 tách từ `a179d5670`, L5A tách từ `a5f4da87f`. Từ `a179d5670` lên `a5f4da87f` chỉ có thay đổi docs (#166, #167), nên không cần rebase vì code.
> Số dòng trong bài lấy ở nhánh tương ứng (`git show <nhánh>:<path>`).

## 1. Kết luận

| Lane | Kết luận | Lý do ngắn |
| --- | --- | --- |
| **L3** tiền | **Merge được** | Đủ S3.3, S4.1–S4.3. Tiền đúng: giá tháng, ngày đọc seat, dòng đối chiếu. Migration đúng mốc và có CHECK. Code chạy từ luồng thật. D-2/D-3 đã có Owner duyệt trong chat (log C dòng 14). Chỉ còn Minor, và việc điều phối phải ghi D-2/D-3 vào DECISIONS/QĐ. |
| **L2** kỳ | **Merge được**; nên sửa M-L2-1…3 trước khi L1a làm T1a.7 (≈ 30 phút, không chặn merge) | HĐ-1 khớp với port của L1a (`invoice-period-source.types.ts`). Luật COVERED/UNPAID/NOT_OWED, F-2, F-3, F-4, F-7, R-6, R-7, N-3 và S2.4 đều có test. Còn lệch nhỏ: hạn F-7 lấy "kỳ kế" bằng `addMonths(paymentDate)` thay vì theo lưới; vài lệnh đọc không truyền `tx`. |
| **L5A** luật nộp | **Merge được** | P-12 chặn đúng mã và `details`. P-14 gắn cờ, không chặn. Cả hai đi qua `plan()`, tức áp cho preview, submit và resubmit. Có một câu hỏi nghiệp vụ cho Owner về cờ `OUTSIDE_TERM` khi thuê bao tự gia hạn (M-L5A-1). |

**Không có Critical, không có Important.** Mọi phát hiện ở mức Minor hoặc FYI, đều đã tự đọc code kiểm.

## 2. Đối chiếu SPEC theo lane (tóm tắt)

### L3

- **S4.1 I-1 (giá theo tháng):**
  - Ghi: `subscription-line.service.ts` `recordChangedPrice` (dòng 337–352) chỉ ghi khi kỳ `ACTIVE` và giá đổi. `effectiveMonth` = tháng hôm nay theo lịch tổ chức (`businessToday(new Date(), tx)`). `baselineMonth` = sớm nhất của {tháng bắt đầu kỳ, tháng `ledgerOpenedOn ?? createdAt` (lịch tổ chức), `effectiveMonth`} — đây là D-2 Owner chốt. Hàm được gọi trước `lines.update`, trong cùng `tx`, với khóa dòng đã giữ.
  - Repo: `recordPriceChange` tạo mốc rồi `upsert` theo unique `(line_id, effective_month)`, nên sửa hai lần trong một tháng chỉ để lại một dòng lịch sử.
  - Đọc: `SeatLedgerApi.pricesOfMonth` → `SeatLedgerService` → `SubscriptionLineRepo.pricesOfMonth`. Lấy giá có `effective_month` ≤ tháng; dòng không có lịch sử dùng giá hiện tại.
  - Dùng: `SharedPoolLineFactsService.readLineLedgerAndTargets` nạp giá theo tháng đang xét → `evaluateSingleLine` gọi `lineMonthPrice`. `yearFigures` gọi `linesOfMonth(month)` cho từng tháng đã hết, nên AC-4.1 đúng.
  - Test: `shared-pool-line-facts-ledger.service.spec.ts` (200.000 / 240.000 / 0; tháng 11 giữ 200.000 sau khi giá đổi).
  - Audit: `after.effectiveMonth` có test (`subscription-line-price-history.service.spec.ts`).
  - Các đường khác đổi giá dòng: `syncDraftUpdate` và `ensureAndSyncActivationLines` chỉ chạy ở DRAFT hoặc lúc kích hoạt. Theo D-3, dòng DRAFT chưa có lịch sử, nên không thể có lịch sử cũ đè giá mới.
- **S4.2 I-2 (ngày đọc seat):**
  - `billingDayOf` (`purchase-invoice-pool-expectation.policy.ts` 15–33) dùng `firstGridOffsetFrom` (hỗ trợ offset âm) và `addMonths` (kẹp ngày 31 → 28/02).
  - Chỉ dùng ngày thanh toán khi ngày đó nằm trong tháng dịch vụ, ≤ hôm nay và ≥ `startDate`; không thì giữ luật cũ.
  - Có test hồi quy W9-INV-11/12/13 với D0 = 07/12, 15/12, 28/12.
- **S4.3 I-3 (dòng đối chiếu):** `spendTimingDifference` = `companyMinor − (spent[cycleCurrency] + withoutCostCenter + lines.unallocatedMinor)`. `lines.unallocatedMinor` chính là `sharedPoolLines.total` (cùng file, dòng ~132). Trả null khi không có cycle hoặc `sums.size ≠ 1`; được phép âm. Fixture HTTP thêm field null (D-5) và giữ mọi assert cũ.
- **S3.3 (người nhận nhắc hóa đơn lần mua seat):** `overduePurchaseInvoiceRecipients` giờ chỉ trả IT phụ trách thuê bao, nếu không dùng được thì Super Admin. `candidateEmployees` bỏ người ghi. `eventKey` giữ nguyên. Test đủ 3 ca và ca người ghi ≠ IT (D-4, đổi kỳ vọng đúng SPEC).
- **Migration `20261227000100_subscription_line_prices`:** mốc đúng (sau `20261225000400`, trước L1a `…000200` và tool-vendor `20261228*`). Có CHECK `day = 1` và `>= 0`, unique index, không FK, không GRANT. Model nằm ở file riêng. Thêm `PRISMA_MODEL_OWNER` (HĐ-6). Không sửa migration cũ.

### L2

- **HĐ-1:** `PurchaseInvoiceMissingPeriodsQueryService.unpaidPeriods(tx?)` và `.periodStates(keys, tx?)`. Các type `InvoicePeriodKey`/`InvoicePeriodState`/`UnpaidInvoicePeriod` giống từng trường với port L1a (`origin/feat/invoice-period-task:src/modules/requests/invoice-task/invoice-period-source.types.ts`). `LicenseLotApi.listLotsPurchasedSince` trả đúng `{ id, planId, purpose, requestId, responsibleItAdminEmployeeId, purchasedOn }`, sắp theo `(purchasedOn, id)`.
- **`missing()`** = `collectUnpaid(scope)` lọc `today > dueDate`. Cờ và tác vụ dùng chung một nguồn.
- **F-2 / F-3:** `PurchaseInvoiceCoverageRepo.subscriptionPeriodInvoices` lọc `seatPurchaseId: null` và loại `RETURNED`. `periodCoverage` chấp nhận hóa đơn cả kỳ, hoặc hợp các dòng đủ mọi dòng còn sống. `liveLineIdsOn` đúng định nghĩa S2.1. `openServiceMonths` đã bỏ hóa đơn lần mua seat.
- **F-4:** `endsOn` có ở `PaymentScheduleFacts`. `subscriptionPaymentPeriods` dừng khi `paymentDate > endsOn`.
- **F-7 + R-6:** dùng `periodDueDate` và `nonWorkingLookaheadEnd = today + max(late, 92) + 40`.
- **R-7 / N-3:** `stateOfSubscriptionPeriod` trả NOT_OWED khi ngoài lưới, `< startDate`, `≥ stopsAt`, `> endsOn` hoặc thuê bao không còn. `stateOfRequestPeriod` chỉ trả NOT_OWED khi Request không còn, hoặc `lastDay` đọc được và nhỏ hơn ngày thanh toán; ca R54 (seat đã thu hồi) ra UNPAID, có test.
- **S2.4:** loại gói `referenceCommitmentMonths === 12`, đúng ở cả hằng số 9 và 12 (HĐ-7).
- **Wiring:**
  - `PurchaseInvoiceCoverageRepo` và `PurchaseInvoiceCoverageService` được đăng ký ở `requests.module.ts` (2 dòng cuối providers, HĐ-10).
  - `missing()` vẫn phục vụ route và dashboard hiện có.
  - `unpaidPeriods`, `periodStates`, `listLotsPurchasedSince` chưa có ai gọi trong production. Chúng là **contract**, L1a T1a.7 và L1b sẽ nối; khi đó hết là code chết.
- **Kiến trúc:** đọc lô qua facade `LicenseLotApi`, đọc thuê bao qua `SubscriptionPeriodApi`. `accessRequest` và `purchaseInvoice` là bảng của chính module `requests`. Không vi phạm tier.
- **D-1** (đổi kỳ vọng cửa sổ ngày nghỉ) đúng R-6, không nới test.

### L5A

- **P-12:** `validateLineSelection` (`purchase-invoice-subscription-link.service.ts` ~171–175): không chọn dòng và `wholePeriodInvoiced` thì ném `LINE_ALREADY_INVOICED` với `{ lineIds: [] }`. Hàm chỉ chạy khi `seatPurchaseId === null`. Đi qua `PurchaseInvoicePlanService.plan()`, được gọi từ `preview` và `keep` (submit và resubmit).
  - Resubmit an toàn: hóa đơn cũ đang `RETURNED` nên bị loại khỏi `invoicedLinesForMonth`.
  - Hai lần nộp đồng thời bị tuần tự hóa nhờ `lockPeriod(tx)`.
  - Test unit assert `reason` và `lineIds: []`. Ca "F-9" cũ đổi thành từ chối (D-1, đúng SPEC).
- **P-14:** hàm thuần `subscriptionMonthOutsideTerm` có bảng biên. `LinkFacts.outsideTerm` không xét hóa đơn lần mua seat. `read()` gộp `period.outsideTerm || facts.outsideTerm`. Mô tả cờ đã thêm vào DTO, `openapi.json` đã xuất lại.
- **3 integration spec đổi tháng dịch vụ (D-3, D-4, D-5):** hợp lý, vì P-12 làm hai hóa đơn cả kỳ cùng tháng bị chặn. Không nới assert.

## 3. Bảng phát hiện

| Mã | Lane | Mức | Nhãn | Trigger path | Bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- | --- | --- |
| M-L2-1 | L2 | Minor | current (hiếm) | Thuê bao *hãng xuất hóa đơn sau*, chu kỳ tháng/quý, mốc ngày 29–31. Với kỳ trả 28/02, hạn tính từ 28/03 thay vì 31/03 (lưới) ⟹ cờ và tác vụ quá hạn sớm 1–3 ngày. Trái `QĐ-129d` ("ngày thanh toán kỳ kế"). | `purchase-invoice-missing-periods.policy.ts` `periodDueDate`: `addMonths(input.paymentDate, 3 : 1)`. | Truyền `nextPaymentDate` từ lưới: tính `addMonths(anchor, (at+1)·months)` ở `subscriptionPaymentPeriods` và gắn vào `PaymentPeriod`/`RichUnpaidPeriod`, rồi `periodDueDate` dùng ngày này. Thêm test mốc 31/01: kỳ 28/02 ⟹ hạn từ 31/03. |
| M-L2-2 | L2 | Minor | current | `periodStates(keys, tx)` sẽ được L1b gọi trong transaction nộp/trả và được sweep gọi trong transaction mở (R-18). Một số lệnh đọc không truyền `tx`, nên mỗi lần gọi mượn thêm một connection khi đang giữ transaction (dễ cạn pool khi tải cao) và đọc ngoài snapshot. | `purchase-invoice-missing-periods-query.service.ts`: `evaluateRequestStates` gọi `organizationReads.businessToday()`, `grants.listHeldSeatsOfRequests(..., today)`. `collectUnpaid` gọi `getOrganization()`, `businessToday()`, `getNonWorkingDates`. `runningGrants` gọi `findPlanSeatTargets`, `listHeldSeatsOfRequests`. | Truyền `tx` cho mọi lệnh đã nhận `tx`: `businessToday(new Date(), tx)`, `getOrganization(tx)`, `listHeldSeatsOfRequests(..., today, tx)`, `findPlanSeatTargets(ids, tx)`. `getNonWorkingDates` không nhận `tx` thì giữ nguyên. |
| M-L2-3 | L2 | Minor | theory | Thuê bao mà mọi dòng đều `REMOVED` (khai nhầm rồi gỡ) ⟹ `endsOn` = ngày gỡ ⟹ lưới dừng, mất cờ của các kỳ sau. SPEC định nghĩa "không dòng ⟹ null". | `subscription-period.service.ts` `endsOnOfPaidTermLines`. Logic tương tự viết riêng một lần nữa trong `stateOfSubscriptionPeriod` (query service). | Bỏ dòng `closedReason = 'REMOVED'` trước khi xét. Gộp hai chỗ thành một hàm thuần (đặt ở policy của requests, hoặc đưa `endsOn` qua `getPurchaseFacts`) để hai luật không lệch nhau. |
| M-L2-4 | L2 | Minor | doc | `OVERNIGHT-DECISIONS-L2.md` mục 1 và 3 nói đã tạo `subscription-paid-term.repo.ts`, nhưng file này không có trên nhánh. Code nằm ở `subscription.repo.ts` (select `lines`, `invoicedLater`) và `subscription-period.service.ts`. | `git diff --name-status` của L2. | Sửa hai mục đó cho khớp code. R-9 cho phép không tách file. |
| M-L2-5 | L2 | Minor | test | Test HĐ-7 đổi `termMonths` (9/12) chứ không đổi hằng số `K1_TERM_LIMIT_MONTHS`. Mock `completedTermGrants` bỏ qua `maxTermMonths`/`since`, nên không bắt được lỗi cửa sổ `since` = hôm nay − 9 tháng. | `purchase-invoice-missing-periods-states.service.spec.ts` ca cuối. | Không bắt buộc. Có thể thêm assert `completedTermGrants` được gọi với `maxTermMonths: K1_TERM_LIMIT_MONTHS`. Sau khi L4 merge (hằng số = 12), CI chạy lại là đủ. |
| M-L5A-1 | L5A | Minor (Owner) | theory (sau 31/12 với dữ liệu seed) | Thuê bao `autoRenew = true` có `endDate` nhưng chưa có bản ghi kế. `endExclusive` = `endDate + 1` nên hóa đơn tháng sau `endDate` bị cờ `OUTSIDE_TERM`, trong khi lưới cờ kỳ (`stopsAt` chỉ áp khi `!autoRenew`) vẫn đòi hóa đơn tháng đó. Seed thuê bao tháng có `endDate` = cuối năm, `autoRenew` mặc định `true` (`catalog.steps.ts` `monthlyDates`, `autoRenew ?? true`). Code đúng chữ SPEC S3.2, nhưng chính SPEC tự mâu thuẫn: điều kiện 3 (`!autoRenew`) sẽ thừa nếu `endExclusive` luôn bằng `endDate + 1`. | `subscription-purchase-facts.mapper.ts:11` (`endExclusive = successor?.startDate ?? endDate + 1`). `purchase-invoice-labels.policy.ts` `subscriptionMonthOutsideTerm`. | **Hỏi Owner:** (A) giữ như SPEC, chỉ là cờ cảnh báo; (B) khi `autoRenew = true` chỉ xét `endExclusive` lúc **có bản ghi kế**. Làm B cần thêm `hasSuccessor` vào `SubscriptionPurchaseFacts` (catalog, ngoài file của L5A) ⟹ sau demo. Khuyến nghị A trước demo 07/12 (dữ liệu demo không chạm), ghi vào §9. |
| M-L5A-2 | L5A | Minor | test | AC-3.1 (HTTP 422 `PURCHASE_INVOICE.LINE_ALREADY_INVOICED` khi nộp hóa đơn cả kỳ thứ hai) chỉ có test unit. Ca integration từng preview lại đúng tháng đã nộp thì bị đổi sang tháng khác (D-5) thay vì đổi thành assert 422. | `test/integration/requests/purchase-invoice.integration-spec.ts` (diff L5A). | Thêm một ca integration: nộp cả kỳ tháng X, rồi preview hoặc nộp lần hai tháng X ⟹ 422, `code = PURCHASE_INVOICE.LINE_ALREADY_INVOICED`, `details.lineIds = []`. Không bắt buộc trước merge. |
| M-L3-1 | L3 | Minor | perf/theory | `pricesOfMonth` đọc mọi dòng lịch sử ≤ tháng rồi mới chọn dòng mới nhất (coder đã ghi chú). Số dòng bị chặn bởi danh sách `lineIds`, nên chấp nhận được. | `subscription-line.repo.ts` `pricesOfMonth`. | Sau demo: `DISTINCT ON (line_id) … ORDER BY line_id, effective_month DESC`. |
| M-L3-2 | L3 | Minor | process | D-2 (mốc giá = sớm nhất của bắt đầu kỳ / mở sổ / tháng sửa) và D-3 (chỉ ghi lịch sử khi `ACTIVE`) đổi chữ SPEC S4.1. Owner đã chốt **trong chat coder** (log C dòng 14), nhưng chưa có trong `DECISIONS.md`/SPEC/QĐ. | `PROGRESS-L3.md` mục *Owner resolution*. | Điều phối ghi vào `coordinator/2026-12-04b/DECISIONS.md` và SPEC 1.3 S4.1 (dòng "Ghi"), thêm câu vào `QĐ-129i`(3). |
| FYI-1 | L3 | FYI | — | I-2: xem trước và xác nhận ở hai ngày khác nhau quanh ngày thanh toán có thể cho số kỳ vọng khác nhau (D-3 của SPEC). Số được lưu lúc nộp, Finance đọc lại số đã lưu. | `purchase-invoice-pool-expectation.service.ts` `today: businessDateAt(new Date(), …)`. | Không sửa. |
| FYI-2 | cả 3 | FYI | — | Thuế in điền sẵn *không khấu trừ* (`QĐ-128m`): không lane nào trong R1 đụng tới tiền thuế hay `deductibleTaxMinor`; luật thuế không đổi. K1 chỉ gói tháng (`QĐ-129f`): L2 loại K1 năm khỏi kỳ (S2.4); phần chặn khai gói thuộc L4. | — | — |

## 4. Việc sửa theo lane (đưa thẳng vào prompt coder)

### L3: không bắt buộc sửa code

- (Điều phối, không phải coder) Ghi D-2/D-3 của L3 vào `DECISIONS.md` và SPEC S4.1 (M-L3-2).
- Sau merge: `seed:reset`, rồi so số kỳ vọng và variance của W9-INV-11/12/13 trước và sau (AC-4.2b, theo PLAN C-final).

### L2: nên sửa trước T1a.7 (một commit, ≈ 30 phút)

1. **M-L2-1:**
   - Trong `purchase-invoice-missing-periods.policy.ts`, thêm `nextPaymentDate: BusinessDate | null` vào `PaymentPeriod` do `subscriptionPaymentPeriods` sinh ra, tính `addMonths(anchor, (at + 1) * months)` (null cho Request).
   - `periodDueDate` nhận `nextPaymentDate` và dùng nó thay cho `addMonths(paymentDate, 1|3)` ở nhánh tháng/quý.
   - Truyền qua `RichUnpaidPeriod` ở `unpaidOfSubscription`.
   - Test thêm: tháng, mốc 31/01, kỳ 28/02 ⟹ hạn = ngày LV thứ 5 từ 31/03. Giữ hai ca cũ (27/11 ⟹ 27/12; 31/01 ⟹ 28/02).
2. **M-L2-2:** trong `purchase-invoice-missing-periods-query.service.ts`, truyền `tx` vào `organizationReads.getOrganization(tx)`, `organizationReads.businessToday(new Date(), tx)`, `grants.listHeldSeatsOfRequests(roots, today, tx)` (2 chỗ), `catalog.findPlanSeatTargets(ids, tx)`. Spec: assert ít nhất một lệnh (`listHeldSeatsOfRequests` trong `periodStates`) nhận đúng `tx`.
3. **M-L2-3:**
   - `endsOnOfPaidTermLines` và khối `endsOn` trong `stateOfSubscriptionPeriod` bỏ dòng `closedReason === 'REMOVED'` trước khi xét. `PaidTermRow.lines` cần select thêm `closedReason`.
   - Gộp thành một hàm thuần `endsOnOfLines(lines)` đặt ở `catalog/subscription/period/` và export qua type/facade, hoặc để requests đọc `endsOn` từ `getPurchaseFacts`. Không viết luật hai lần.
   - Test: chỉ toàn dòng `REMOVED` ⟹ null.
4. **M-L2-4:** sửa `OVERNIGHT-DECISIONS-L2.md` mục 1 và 3 cho đúng code.
5. Sau đó chạy be-quick-check (jest từng file + typecheck/lint/gates), rồi `gh workflow run ci.yml --ref feat/invoice-period-rules`.

### L5A: không bắt buộc sửa code trước merge

- (Tùy chọn) **M-L5A-2:** thêm ca integration AC-3.1 vào `purchase-invoice.integration-spec.ts`.
- **M-L5A-1:** chờ Owner chọn A hoặc B. Nếu chọn B thì làm sau demo, cùng với D-2 của SPEC S3.2 (`endsOn`).

## 5. Ghi chú ghép lane

**Thứ tự L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L4 ⟹ L5B: vẫn đúng.** Ba lane R1 không sửa chung file `src/` nào. Ngoài ra:

| File / chỗ | Lane chạm | Dự kiến | Cách giải |
| --- | --- | --- | --- |
| `docs/generated/module-graph.md` | L3 (`budgets→catalog` 29→30), L2 (`requests→catalog` 71→72), L5B (`installation→catalog` 2→4); L1a/L1b có thể đổi `requests→*` | L3 và L2 sửa khác dòng, merge sạch. Khi L1a hoặc L1b cũng đổi `requests→catalog`: số ghép bằng tay sẽ sai ⟹ gate drift đỏ. | Sau **mỗi** rebase chạy `pnpm arch:graph` rồi commit. Không ghép số bằng tay. |
| `openapi.json` | L3 (+9 dòng, budget summary), L5A (mô tả 422 + `flags`), L4 (nhiều chỗ), L1b (route mới; **chưa thấy `openapi.json` trong diff L1b**, cần kiểm ở R2) | Có thể xung đột | Theo PR-3: `git checkout origin/dev -- openapi.json`, rồi `pnpm openapi:export` và commit. |
| `src/modules/requests/requests.module.ts` | L2 (2 import trước `PurchaseInvoiceRepo`, 2 provider sau `...HTTP_FACING_SERVICES`), L1a (import sau `PurchaseInvoiceSubmissionService`, 5 provider + 2 export ở cùng chỗ), L1b T1b.6 | **Xung đột chắc chắn** giữa L2 và L1a (hunk liền nhau) | Giữ cả hai khối (HĐ-10, PR-3). L5A không chạm (không tách `purchase-invoice-flags.service.ts`), đúng HĐ-10. |
| `test/gates/architecture-boundaries.gate-spec.ts` | L3 (`SubscriptionLinePrice`), L1a (`InvoiceTask`): cùng chèn sau `NonWorkingDate` | Xung đột | Giữ cả hai dòng (HĐ-6). |
| `src/modules/requests/README.md` | L1a, L4 | Xung đột | L4 rebase giữ dòng capability của L1a. |
| Migration | L3 `20261227000100`, L1a `20261227000200`, tool-vendor `20261228*` | Thứ tự đúng với thứ tự merge | Không làm gì. |
| Thư mục chạm trần 25 file | L3 chuyển `subscription-line-price.policy.spec.ts` từ `catalog/public` sang `catalog/subscription-line` (D-8). L2 đặt file mới vào `missing-periods/` và `period-coverage/`. L5B dùng `public/local-demo/` | Không đè lên nhau | Không làm gì. |

**Hai bên có làm khớp HĐ không:**

- **HĐ-1 (L2 ⟹ L1a): khớp.** Port L1a `InvoicePeriodSource { unpaidPeriods; periodStates; listLotsPurchasedSince }` trùng chữ ký và kiểu với L2, kể cả `purpose: string`, `departmentId: string | null` và khóa map `${kind}:${subjectId}:${paymentDate}` (L2 export `invoicePeriodKeyOf`, adapter nên dùng hàm này).
  - L1a hiện bind `INVOICE_PERIOD_SOURCE` bằng `UNWIRED_INVOICE_PERIOD_SOURCE`, gọi vào là reject. **Cổng merge L1a: phải có T1a.7 (adapter gọi `PurchaseInvoiceMissingPeriodsQueryService` + `LicenseLotApi`)**; nếu không, job mỗi giờ sẽ lỗi trên production.
- **HĐ-6, HĐ-10:** thỏa (xem bảng trên).
- **HĐ-7: thỏa.** L2 loại K1 năm bằng `referenceCommitmentMonths === 12`, nên khi L4 đổi `K1_TERM_LIMIT_MONTHS` lên 12 (cửa sổ `since` = hôm nay − 12 tháng), Request K1 năm cũ vẫn bị loại.
- **HĐ-2:** L2, L3, L5A đều **không** sửa `purchase-invoice-submission.service.ts` hay `purchase-invoice-confirmation.service.ts`, đúng HĐ-2.
- **Phụ thuộc chức năng:**
  - L5B dựa vào `GET /purchase-invoices/missing-periods` sau L2: P2/P3 vẫn ra là kỳ quá hạn.
  - Nếu Canva/Adobe/Jira là thuê bao nhiều dòng mà hóa đơn W8 chỉ chọn một dòng, thì theo F-3 kỳ tháng D0 (`P1`) sẽ thành UNPAID. `P1` không nằm trong tập khóa, nên không ảnh hưởng AC-7.1.

## 6. Chưa xác minh

- Không chạy test hay seed. Mọi khẳng định trên lấy từ đọc code và trạng thái CI (`gh run list`).
- L1a, L1b, L4, L5B: chỉ đọc danh sách file và port HĐ-1, chưa review nội dung (để R2).
- Cơ chế tự gia hạn (`subscription-renewal-auto.service.ts`) có tạo bản ghi kế trước khi qua `endDate` không. Điều này quyết định M-L5A-1 có xảy ra thật với dữ liệu seed sau 31/12 hay không.
