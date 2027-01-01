# PLAN Đợt 7, gói 7D — 16 việc máy chủ

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.6 cùng lúc: luật, bảng VD và MUT nằm ở đó, PLAN không chép lại.

- **Bản:** 0.6 (31/12/2026), theo SPEC 0.6: Task 4, 13, 14 sửa theo [egm/04](egm/04-xac-nhan-7a-7c-7d-0.5-opus-2026-12-31.md); sửa theo [egm/01](egm/01-main-0.1-opus-2026-12-31.md), [egm/02](egm/02-light-readiness-0.2-opus-2026-12-31.md), [egm/03](egm/03-readiness-confirm-0.3-opus-2026-12-31.md).
- **Mục tiêu:** đóng 16 việc Owner chọn (`D31-26`, `D31-35`, `D31-36`, `D31-41` → `D31-46`) trước 05/01/2027.
- **Cách làm:** hai nhánh. Nhánh câu chữ AI (Task 1) làm được ngay. Nhánh máy chủ (Task 2 → 14) sửa từng việc độc lập, chỉ Task 2 có migration.
- **Mã đối chiếu:** `origin/int/d6` `53900c9be`, `origin/dev` `c0765cf00`. Khi bắt đầu dò lại tên hàm: lượt sửa R2 và lần gộp `dev` có thể đã đổi.

## Ràng buộc chung

| Nhánh                 | Task                       | Tách từ         | Bắt đầu khi                                                                                                                 |
| --------------------- | -------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `fix/d7-ai-tan-suat`  | 1, cùng Task 13 của gói 7C | `origin/int/d6` | Ngay                                                                                                                        |
| `fix/d7-viec-may-chu` | 2 → 14                     | `origin/int/d6` | Điều phối báo R2 đạt review **và** `dev` đã gộp vào `int/d6`. Kiểm: `git grep -n creditPaper origin/int/d6` phải có kết quả |

- Một migration duy nhất, ở Task 2. Task khác thấy cần ⟹ GAP, dừng việc đó. Không đổi route cũ, không thêm biến môi trường.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Mỗi VD có test mang tên mã đó.
- **Vùng nhạy cảm:** Task 2, 3, 4, 5, 6, 12 (tiền), Task 10 (hồ sơ người), Task 11, 13 (thu hồi). Chưa rõ thì dừng và hỏi.
- **Ngày trong bảng VD là ví dụ.** Test integration dựng ngày tương đối với hôm nay của tổ chức: _tháng 12_ là tháng hiện tại, _tháng 11_ là tháng trước, _30/06_ là ngày cuối của kỳ đã hủy. Số tiền theo ngày (`VD-S9c`) tính lại theo số ngày thật của tháng; số 106.667 đ (`VD-S9c`) và 320.000 đ (`VD-S9f`) kiểm ở unit với ngày cố định. Không giả đồng hồ toàn cục.
- Tệp tối đa 500 dòng, không tính dòng trống và chú thích; không thêm miễn trừ lint. Sát trần: `invoice-span.policy.ts`, `analysis-postcheck.policy.ts`.
- Đổi API: mô tả tiếng Anh đủ nghĩa, `pnpm openapi:export`, thêm dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/`.
- Mã lỗi mới có câu tiếng Việt và tiếng Anh ở `src/app/messages`; sự kiện nhật ký mới khai trong `audit/action-catalog`.
- Gói 7C (`fix/d7-no-may-chu`) cũng sửa `openapi.json`, `FE-HANDOFF.md`, các DTO nhân viên. Gói 7C gộp trước thì route của Task 10 dùng `personId()` và thêm tên vào danh sách của cổng kiểm mã người. Nhánh gộp sau gộp tay hai tệp sau, sinh lại `openapi.json`.

## Thứ tự

Task 1 bất cứ lúc nào. Rồi 2 → 3 → 4 → 14 → 5 → 12 → 6 → 11 → 13 → 7 → 10 → 8 → 9. Tới hết 05/01/2027 chưa xong thì bỏ Task 8, rồi Task 10, và báo điều phối; không bỏ Task 2 → 6 và 12. Task 9 luôn làm, cho những việc đã xong.

### Task 1: câu loại trừ và câu đã bị thu hồi (S5, S10)

**Tệp:** `ai-assist/decision-analysis/analysis-held-tool.policy.ts`, `ai-assist/decision-analysis-model/{analysis-holding,analysis-postcheck}.policy.ts` và spec của chúng.

**Tạo ra:** ở `analysis-holding.policy.ts`:

- `excludesHeldTool(clause: string, names: readonly string[]): boolean`.
- `HoldingClaim` thêm `'REVOKED'`, `'REVOKED_NOT_YET'`, `'REVOKED_OTHER'`, xét **trước** các mẫu khác trong `holdingClaimInfoOf`.
- `EXCEPTION_WORDS` chuyển sang `decision-analysis/analysis-held-tool.policy.ts` và xuất từ đó: `decision-analysis-model` đang import `decision-analysis`, chiều ngược lại tạo vòng. Kiểm `pnpm arch:check`.

- [ ] **Bước 1.** Unit `VD-S5a` → `h`, `VD-S10a` → `l`; đỏ ở S5a, b, c, h và S10a, b (hai câu _chưa_, _nếu_), c, e, g, h, l. Các ca còn lại xanh từ đầu và phải giữ xanh. Ca _đường AI_ gọi thẳng `postCheck`; khóa đúng dạng `R001`, `F01`, `R001_F01`, sai dạng thì hàm trả `null` và test không nói lên gì.
- [ ] **Bước 2.** `denialOf`: `owner` có từ loại trừ đứng sau một tên và còn chữ sau từ loại trừ đó ⟹ `null` (`owner` ở đây đã bỏ dấu). `relationForClaim`: AI trả `CONTRADICTS` thì gọi `excludesHeldTool` **trước** mọi nhánh khác ⟹ `SILENT`.
- [ ] **Bước 3.** `REVOKED`: chủ thể theo `denialSubjectOf`; `DEPT_HAS_EQUIVALENT` cần `DEPARTMENT`, `SAME_GROUP_HELD` cần `APPLICANT`, đúng thì `CONTRADICTS`, sai thì `SILENT`. `REVOKED_NOT_YET`: AI trả `CONTRADICTS` ⟹ `SILENT`, AI trả `CONSISTENT` ⟹ `fallbackRelationForClause` như nay. `REVOKED_OTHER` ⟹ `SILENT`. `relationForClaim` nhận thêm `sentence: string`, là `fullSentenceAround(normSource, at, at + normQuote.length)` tính ở `resolveNamedRelation`, để xét _cấp lại_: hàm nhận mệnh đề chỉ thấy tới dấu phẩy. Phần nhận dạng đặt ở `analysis-holding.policy.ts`.
- [ ] **Bước 4.** Chạy trọn unit của nhóm này. **Điều phối** chấm lại câu trả lời đã lưu của các bộ đã lộ khi review: không mục nào từ đúng thành sai. MUT-S5, MUT-S10. Commit.

### Task 2: Finance sửa phân loại thuế (S1)

**Tệp:** mới `prisma/migrations/<sau migration cuối của int/d6>_purchase_invoice_tax_reclassify/migration.sql`, `requests/purchase-invoice/tax-split/purchase-invoice-tax-split.{service,dto}.ts`; sửa `purchase-invoice.repo.ts`, `purchase-invoice-decisions.controller.ts`, `purchase-invoice.{errors,http-errors}.ts`, `requests.module.ts`, danh mục nhật ký, `requests-spend.messages.ts`.

**Tạo ra:**

- `PurchaseInvoiceRepo.updateTaxSplit(tx: DbTx, id: string, split: { deductibleTaxMinor: bigint; nonDeductibleTaxMinor: bigint }): Promise<boolean>`, chỉ khi `SUBMITTED`.
- `PurchaseInvoiceTaxSplitService.reclassify(actor: AuthenticatedPrincipal, id: string, body: { deductibleTax: { amount: string }; nonDeductibleTax: { amount: string } }): Promise<PurchaseInvoiceRow>`.

- [ ] **Bước 1.** Test `VD-S1a` → `g`, đỏ. `VD-S1e`: lệnh đổi `state` ghi đủ các cột của `RETURNED` hợp lệ, nếu không thì CHECK `purchase_invoices_state_check` chặn thay trigger. Mỗi lệnh bị chặn khẳng định mã `23001`, không chỉ khẳng định có lỗi; lệnh chuyển thuế đọc lại hai cột sau khi chạy.
- [ ] **Bước 2.** Migration: `CREATE OR REPLACE FUNCTION purchase_invoices_guard()`, chép **nguyên** định nghĩa mới nhất (`20261231050000_purchase_invoice_seller_name`; có bản mới hơn thì theo bản đó). Bỏ hai cột thuế khỏi hai bộ so sánh, thêm một khối riêng: hai cột đổi mà (`NEW.state <> 'SUBMITTED'` hoặc tổng khác tổng cũ) ⟹ `RAISE EXCEPTION … USING ERRCODE = 'restrict_violation'`. So bản trước và sau bằng `diff`, dán vào PROGRESS: chỉ được khác đúng chỗ này. Không sửa migration cũ.
- [ ] **Bước 3.** Service: khóa hóa đơn bằng `invoices.lock` **trước** mọi phép kiểm, thứ tự lỗi `NOT_FOUND` → `NOT_SUBMITTED` → `SAME_PERSON` → `TAX_TOTAL_CHANGED`. Đọc tiền bằng `FinanceApi.parseMoney`, sàn 0. `PurchaseInvoiceRefusalExtra` và `detailsOfRefusal` thêm `expectedTotal`. `PurchaseInvoiceConfirmationService` đã đủ phụ thuộc nên không thêm vào đó.
- [ ] **Bước 4.** `VD-S1a` đi qua ký thật và đọc `invoices`, không chỉ đọc lại hóa đơn vừa sửa. MUT-S1. Commit.

### Task 3: giấy hoàn tiền ở màn đối chiếu (S2)

**Tệp:** `requests/public/requests-invoice-reconciliation.types.ts`, `ai-assist/invoice-reconciliation/{invoice-reconciliation.service,reconciliation.policy}.ts`.

**Tạo ra:** `fileWarningsOf(fields: InvoiceFields, marks: { creditPaper: boolean; signConflict: boolean }): FileWarning[]` ở `reconciliation.policy.ts`; `reconciliationOf(source, fileReading, warnings: readonly FileWarning[])`, tham số bắt buộc: chỉ có một nơi gọi trong mã sản phẩm, sửa các lời gọi trong spec.

- [ ] **Bước 1.** `VD-S2a` → `g`; đỏ ở a, b, c, g và phần `fileWarnings` của d, e, f.
- [ ] **Bước 2.** `selectReading` (ở `dev` tên `readFile`; dùng tên có sau khi gộp) trả thêm `marks` lấy từ `creditPaperOf(row)`, `signConflictOf(row)`: `fieldsOf` đã xóa hai cờ này. `fileSource` khác `null` khi có cảnh báo.
- [ ] **Bước 3.** `purchaseInvoiceReconciliationSnapshotSchema.fileWarnings` có `.default([])`. DTO trả lời mở rộng từ schema này nên tự có trường mới. `FE-HANDOFF.md`: hai câu hiển thị _Tệp là giấy hoàn tiền_, _Dấu âm dương trên tệp không chắc_. MUT-S2. Commit.

### Task 4: cờ ngoài kỳ, giá của kỳ (S3, S9)

**Tệp:** `purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `purchase-invoice/labels/purchase-invoice-labels.policy.ts`, `purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.service.ts`; cho bước 2b: `src/core/seat-month-cost.ts`, `purchase-invoice-pool-expectation.policy.ts`, `catalog/subscription-line/purchase/seat-purchase.policy.ts`, `licensing/seat-purchase/{seat-purchase-route.service,seat-purchase.mapper}.ts`, `licensing/seat-purchase/upgrade/seat-upgrade.service.ts`, `licensing/provisioning/revocation-completion/revocation-aftermath.service.ts`, `licensing/public/licensing-pool-stock.api.ts`, `requests/request-view/vendor-charge.policy.ts`; các spec của chúng.

- [ ] **Bước 1 (S3).** `VD-S3a` → `d`. `subscriptionMonthOutsideTerm` nhận thêm `endsOn: BusinessDate | null`. `factsOf` tính bằng `endsOnOfSubscriptionLines(await this.pool.linesOfSubscription(subscriptionId, tx))`. `VD-S3a` hủy qua route hủy thật. `VD-S3c` đặt ở `purchase-invoice-subscription-link.service.spec.ts`, với `linesOfSubscription` giả trả hai dòng: ở spec của policy thì không bắt được lỗi lấy sai dòng. MUT-S3. Commit.
- [ ] **Bước 2 (S9).** `VD-S9a` → `e`. `seatsOfSelectedLines`: sau khi đọc `live`, thay `monthlyUnitPriceMinor` của từng dòng bằng `pricesOfMonth(ids, serviceMonth, tx)`, để `live` và `selected` cùng một giá. `purchaseMonthlyPriceOf`: giá của dòng mới và dòng bị thay đều lấy theo `purchase.purchasedOn`. `foldedMonthlyPurchases`: tính lại bằng `purchaseMonthlyPriceOf`, không dùng giá do câu đọc ghép sẵn; trả `null` (không tìm thấy dòng) thì mới dùng giá đó, như nay. `seatsOfSelectedLines` trả thêm `repriced: boolean` (có dòng nào giá của kỳ khác giá đang ghi); `periodLinesBilling` đặt `comparesOriginalPrice` là `false` khi `repriced`; `seatPurchaseBilling` tính `repriced` theo tháng mua. Nhánh `wholeSubscriptionSource` (dòng chưa mở sổ) giữ nguyên, ghi vào PROGRESS.
- [ ] **Bước 2b (S9, mốc kỳ).** `VD-S9f` → `k`, đỏ ở f, g, i, j, k. `nextBillingBoundary` ở `src/core/seat-month-cost.ts` nhận thêm `startDate: BusinessDate | null`, **bắt buộc** để trình biên dịch chỉ ra mọi nơi gọi: thiếu cả hai ngày kia thì lấy lưới từ `startDate`, bước 1, 3 hoặc 12 tháng, mốc đầu tiên **sau** `fromDate`. `startDate` cũng là trường bắt buộc của `FoldedMonthlyPurchaseEntry`, nguồn `SEAT_PURCHASE`, tham số của `seatPurchaseExpectedAmount`, `SignedExpectedLine`, `SwitchPeriodTerm`, `PlanVendorChargeContext`. Bảy lời gọi, xử lý như sau:
  - Phần ghế gộp và mua thêm ghế (`seatPurchaseBilling`, `seatPurchaseSource`, `foldedMonthlyPurchases` ở `purchase-invoice-pool-expectation.service.ts`): lấy từ `period.startDate`.
  - Màn mua ghế: hai lời gọi ở `licensing/seat-purchase/seat-purchase-route.service.ts`; `computeSwitchExpectedMinor` ở `seat-purchase.mapper.ts`, do `seat-upgrade.service.ts` gọi.
  - Màn Request: `vendor-charge.policy.ts`, thêm `startDate` vào `PlanVendorChargeContext`.
  - `expectedForRequestTopUp`: truyền `null`, kết quả như nay; SPEC mục 5 loại hóa đơn `K2` theo Request.
  - `revocation-aftermath.service.ts`: truyền `null`; kỳ `MEMBERS` đang chạy luôn có ngày gia hạn (CHECK `subscriptions_members_payment_day`).
- [ ] **Bước 3.** `git grep -n monthlyUnitPriceMinor src/modules/requests`: ghi từng nơi còn lại vào PROGRESS kèm lý do giữ. `VD-S9a` đi tới lúc ký và khẳng định không có phiếu lệch. MUT-S9. Commit.

### Task 5: trần 20 % của phiếu (S6)

**Tệp:** `requests/spend/{budget-check.repo,budget-check.service,budget-check.policy}.ts`, `budget-check.policy.spec.ts`, `requests/spend-submission/spend-queue-outcome.service.ts`, `src/core/reserve-draw.ts` (chú thích, tên tham số), `requests/README.md` (đoạn trần của phiếu), `test/integration/requests/spend-budget-check-reserve-cap.integration-spec.ts`.

**Tạo ra:** thay `earlierTicketCost` bằng `otherTicketItemsCost(tx: DbTx, input: { requestId: string; ticketId: string; position: number; costCenterId: string; year: number; currentYear: number }): Promise<{ totalMinor: bigint; exemptedMinor: bigint }>`. `CheckInput` bỏ `earlierTicketCostMinor`, thêm `otherTicketCostMinor?: bigint`, `exemptedTicketCostMinor?: bigint`.

- [ ] **Bước 1.** `VD-S6a` → `l`, đỏ ở a, b, c, d, i, k, l. `VD-S6l` dựng bằng `pretendBusinessToday` trong riêng ca đó: bảng kiểm không cho sửa. Unit của `checkBudget` cho công thức.
- [ ] **Bước 2.** Một câu đọc, mỗi Request khác của phiếu một dòng nên mỗi mục cộng một lần. Tách `excludeEarlierSameTicket` của `queryPending` thành hàm riêng trong repo để hai câu dùng chung. Đặt `pending = pendingSpendCondition()`, `pendingAfterSkip = pendingSpendCondition(excludeEarlierSameTicket(...))`, `passed` là điều kiện cũ bỏ `ticket_position <`, `resubmitting` là: trạng thái `AWAITING_SPEND_SUBMISSION` hoặc `AWAITING_REQUESTER_REVISION`, có một lần kiểm `SUBMISSION` ra `WITHIN_BASE` hoặc `USES_RESERVE` (cùng điều kiện với `hasPassedSubmission`), và **không** thỏa `pending`.
  - `totalMinor` = tổng của mục thỏa `passed OR pending OR resubmitting`; `exemptedMinor` = tổng của mục thỏa `(pending AND NOT pendingAfterSkip) OR resubmitting`.
  - Lọc Cost Center và năm **giống hệt câu cũ cho cả ba loại**: `COALESCE(latest.cost_center_id, r.cost_center_id)` và `GREATEST(y.year, currentYear) = year`; **không** so `r.budget_year`, vì mục trả về cuối năm trước vẫn trình lại được trong năm nay. Số tiền: mục `passed` hoặc `pending` lấy `y.cost_minor`; mục `resubmitting` lấy `COALESCE(r.amount_minor, y.cost_minor)`, vì người gửi có thể đã giảm số tiền sau lần kiểm.
  - Phủ định của `pending` và `pendingAfterSkip` viết `(…) IS NOT TRUE`, để giá trị trống không làm rơi dòng. `latest` lấy thêm `c.ran_at`.
- [ ] **Bước 3.** `judgeReserveCap` nhận tiền và số còn lại thay cho `overBase` tính sẵn. Giữ nguyên điều kiện `year.code === 'BUDGET_OK'`: vượt cả dự phòng hoặc không có ngân sách thì không xét trần, nếu không CHECK sẽ từ chối. Bị chặn chỉ vì trần thì `overBaseByMinor` có thể trống: CHECK cho phép. Khi đó màn chờ không có số vượt, nên `SpendQueueOutcomeService` lấy `overByMinor ?? overBaseByMinor ?? reserveDrawMinor`.
- [ ] **Bước 4.** Đổi ca _AC-6 case j_: lý do `SPEC S6: mục sau đi tiếp ⟹ bị chặn vì cả phiếu vượt trần (D31-29)`. Các ca g, h, i, AC-20 giữ nguyên. MUT-S6. Commit.

### Task 6: thuế gấp đôi, dòng mua giữa kỳ (S7, S11)

**Tệp:** `invoice-reading/prefill/{invoice-prefill,invoice-layout}.policy.ts`, `invoice-reading/invoice-span.policy.ts`, spec của chúng.

**Tạo ra:** `isPartialPeriodText(text: string): boolean` ở `repair/invoice-date.policy.ts`, xuất lại qua `repair/invoice-repair.policy.ts` (cửa của nhóm, không import thẳng tệp trong nhóm); `lineSchema.partialPeriod: z.literal(true).optional()`.

- [ ] **Bước 1 (S7).** `VD-S7a` → `l`, đỏ ở a, b (lý do), d, e, f, i. Ba bước của SPEC đặt trong `resolveTaxesSource`, trước khi cộng. Khớp ở bước 1 hoặc 2 thì bỏ qua nhánh `preferTotal`, vẫn tính `mismatch`; tới bước 3 thì `preferTotal` chạy như nay. MUT-S7. Commit.
- [ ] **Bước 2 (S11).** `VD-S11a` → `h`. Luật _xếp lại dòng kỳ ngắn_ nằm ở `classifyLines(lines, ctx): LineKind[]` trong `invoice-layout.policy.ts`; `layoutOf` và `addSubscriptionSuggestions` cùng dùng, xuất qua `invoice-prefill.service.ts` thay `classifyInvoiceLine`. Bỏ `isShortPeriod`; `periodDurationDays` và các mẫu khoảng ngày của `invoice-layout.policy.ts` chuyển vào hàm mới, test cũ của chúng chuyển theo: để cả hai là hai luật cho một việc. `invoice-span.policy.ts` chỉ thêm trường ở `lineSchema`, một tên import và một lời gọi; quá 500 dòng thì tách `mapLines` sang tệp riêng. `mapLines` đặt `partialPeriod` từ chữ gốc của `parsed.lines[i].period`, chỉ khi trường kỳ không mang lý do `NOT_VERBATIM`. `isProrationLine` thêm điều kiện này. Bản đọc đã lưu không có trường mới vẫn giải mã được.
- [ ] **Bước 3.** Chạy trọn unit của nhóm đọc hóa đơn; **điều phối** chấm lại câu trả lời đã lưu của các bộ đã lộ khi review. `invoice-prefill.policy.ts` còn khoảng 37 dòng tới trần; không đủ thì tách phần thuế sang tệp riêng. Sinh lại `openapi.json`. MUT-S11. Commit.

### Task 7: đọc lại hóa đơn khi bản cũ rỗng (S8)

**Tệp:** `invoice-reading/{invoice-reading.service,invoice-reading.types}.ts`, `invocation/invoice-reading.repo.ts`.

**Tạo ra:** `isEmptyReading(row: Pick<InvoiceReadingRecord, 'status' | 'errorCode' | 'fields'>): boolean`; `InvoiceReadingRepo.retireEmpty(tx: DbTx, id: string): Promise<boolean>` (`COMPLETED` ⟹ `FAILED`, `AI.OUTPUT_INVALID`).

- [ ] **Bước 1.** `VD-S8a` → `e`, đỏ ở a, b, d, e.
- [ ] **Bước 2.** `reuse(input, tx, live)` nhận bản đang sống làm tham số, trả `null` khi bản đó rỗng, kiểm **trước** `sameTarget`. Giao dịch thứ hai của `enqueue`, sau khi đã trừ lượt: khóa tài liệu → `findLive` → `reuse`; có kết quả thì trả. Không có mà `live` rỗng ⟹ `retireEmpty(tx, live.id)` (trả `false` thì ném lỗi như khi chèn không được) → `insertPending`. Chỉ mục duy nhất `purchase_invoice_readings_active_document` không cho hai bản sống. `isEmptyReading` dùng `fieldsOf`. MUT-S8. Commit.

### Task 8: đếm phòng chưa nộp (S4)

**Tệp:** `budgets/cycle/cycle-deadline.service.ts`, `budget-cycle-deadline.integration-spec.ts`.

- [ ] **Bước 1.** `VD-S4a` → `c`, đỏ ở a, b. Đọc `versionedCostCenters` một lần, trước khi tính `missing`. Mọi ca đang có của tệp giữ nguyên; viết trọn ca `BR-MF4-09` đang `it.skip`, vì đúng tình huống này. Tệp dùng chung một tổ chức nên `VD-S4a`, `b` so chênh lệch trước và sau, hoặc nằm ở tệp riêng. MUT-S4. Commit.

### Task 9 (làm cuối cùng): ghi chú cho FE

- [ ] **Bước 1.** `FE-HANDOFF.md`: bốn việc FE phải làm (nút sửa phân loại thuế ở màn ký, tải lại hóa đơn ngay trước khi gửi mã; form sửa ngày vào làm; hai cảnh báo của màn đối chiếu; đọc lại hóa đơn thì theo `readingId` mới), mỗi việc có route, thân gửi, bảng mã lỗi và câu hiển thị. Commit.

### Task 10: sửa ngày vào làm đã qua (S12)

**Tệp:** mới `organization/public/hire-date-correction.policy.ts` (hàm thuần, chỉ import `src/core`), `organization/employee/hire-date-correction/hire-date-correction.{controller,service,dto}.ts`; đăng ký hàm và hai nơi dùng ở `test/gates/policy-ownership.gate-spec.ts`; sửa `organization.module.ts`, `employee.http-errors.ts`, `personnel/super-admin-event/{profile-correction.policy,profile-correction.service}.ts`, danh mục nhật ký, chữ lỗi.

**Tạo ra:** `hireDateCorrectionProblem(facts: { current: BusinessDate; next: BusinessDate; today: BusinessDate; firstPlacedOn: BusinessDate | null; contractEndDate: BusinessDate | null }): HireDateCorrectionProblem | null`, thứ tự mã như bảng SPEC.

- [ ] **Bước 1.** `VD-S12a` → `g`, đỏ.
- [ ] **Bước 2.** Service: `assertMayCorrectEmployee`, khóa nhân viên `UPDATE`, đọc `placementsOf` lấy `validFrom` nhỏ nhất, kiểm, `updateOfficialFields(tx, id, { hireDate })`, nhật ký, thông báo `UPDATED`. `reason` chỉ nằm trong nhật ký, không vào thông báo hay log.
- [ ] **Bước 3.** `planProfileCorrection(current, input, today, firstPlacedOn: BusinessDate | null)`; `ProfileCorrectionService` tiêm thêm `OrganizationHistoryApi`, đọc `placementsOf` trong cùng giao dịch, chỉ khi có `hireDate`. Mã từ chối giữ dạng `PROFILE.<mã>`. Ngày đang ghi đã qua ⟹ dùng cùng hàm; ngày đang ghi ở tương lai ⟹ như cũ. Hai test khóa hành vi cũ ở `employee-correction.policy.spec.ts` **giữ nguyên**; ca tương ứng ở `profile-correction.policy.spec.ts` đổi, lý do `SPEC S12`. MUT-S12. Commit.

### Task 11: hạn thu hồi thật (S13)

**Tệp:** `licensing/public/licensing.types.ts`, `licensing/provisioning/revocation.service.ts`, `licensing/provisioning/revocation-recorder.service.ts`, `licensing/provisioning/revocation-read.repo.ts`, `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts`, `requests/plan-switch/plan-switch-revocation.service.ts`.

- [ ] **Bước 1.** `VD-S13a` → `c`, đỏ ở a.
- [ ] **Bước 2.** `OpenedRevocation.dueOn: BusinessDate | null`. `RevocationRecorder.record` trả `Promise<BusinessDate | null>`: tác vụ chưa `COMPLETED` thì trả `effectiveTiming(standing).dueOn` vừa ghi, đã `COMPLETED` thì trả `task.dueOn`. `RevocationService.open` dùng giá trị đó: không đọc lại, không thêm phụ thuộc, không thêm khóa. Nhánh `existing` của tác vụ đang sống trả `live.dueOn`; nhánh `CLOSED_FAILED`: `findClosedFailedRevocationFor` chọn thêm `dueOn`, đổi bằng `fromDateColumn`.
- [ ] **Bước 3.** `notifyHolder` nhận `opened.dueOn ?? dueOn`. Kỳ vọng cũ thêm `dueOn`, lý do `SPEC S13`: `provisioning-revocation-open.integration-spec.ts` (hai chỗ), `provisioning-revocation-opening-query.service.spec.ts`, và đối tượng giả của `expiry`, `offboarding`, `role-right`. MUT-S13. Commit.

### Task 12: _Chuyển_ quỹ kho trừ đủ tháng đang chạy (S14)

**Tệp:** `budgets/shared-pool-line/shared-pool-line-facts.service.ts`, `budgets/adjustment/budget-adjustment-judge.service.ts`, mô tả lỗi ở `budget-adjustment.http-errors.ts` và controller, test cạnh `VD-F12`.

**Tạo ra:** ở `SharedPoolLineFactsService`: hàm riêng `companyTotalsBetween(organizationId: string, from: BusinessDate, until: BusinessDate, tx?: DbTx)` gom hai lượt đọc `invoiceVariancesTotals` và `poolTotalsInRange`; `runningMonthBooked(year: number, today: BusinessDate, tx: DbTx): Promise<bigint>`.

- [ ] **Bước 1.** `VD-S14a` → `e`, đỏ ở a, b, c. Các ca `VD-F12` → `d` giữ nguyên.
- [ ] **Bước 2.** `yearFigures` chuyển sang dùng `companyTotalsBetween`, kết quả không đổi. `runningMonthBooked`: `today` khác năm ngân sách ⟹ `0n`; không thì tổng năm khoản từ đầu tháng này tới đầu tháng sau, cộng bằng `unallocatedMinorOf` để không viết công thức thứ hai.
- [ ] **Bước 3.** `poolPositionOf`: `runningMonthEstimateMinor` = `runningMonth.ofYear(...)` + `runningMonthBooked(...)`. Không thêm khóa, không đổi `BudgetAdjustmentPolicy`. MUT-S14. Commit.

### Task 13: ba lệnh thu hồi tự chạy lại (S15)

**Tệp:** `optimization/decision/decision.service.ts`, `requests/return-request/return-request.service.ts`, `licensing/expiry/expiry-queue.service.ts` và spec, `test/integration/licensing/revocation-open-retry.integration-spec.ts`.

- [ ] **Bước 1.** Thêm hai ca vào bộ `VD-G9` đang có, tên mang mã `VD-S15a`, `b`. **Bên bị hủy phải là lệnh mở thu hồi:** lệnh hoàn tất bắt đầu chờ khóa (`waitForLockWaiters`) rồi giữ thêm 1,5 giây mới thả lệnh mở. Số này lớn hơn `deadlock_timeout` 1 giây và nhỏ hơn `DB_LOCK_TIMEOUT_MS` 3 giây; thả ngay thì bên bị hủy là lệnh hoàn tất, vốn đã được bọc, nên test xanh khi chưa sửa mã. Khẳng định đúng một `40P01`, lệnh hoàn tất chạy **một** lần, lệnh mở chạy **hai** lần; không nhận kết quả ngược lại như `VD-G9`. Đỏ: 503.
- [ ] **Bước 2.** `decide`: bọc phần thân sau khi đã lấy `now`, gồm cả `pauseBeforeDecision`, bằng `retryOnceOnDeadlock`; kiểm việc chạy lại `pauseBeforeDecision` không tạo thêm thông báo hay nhật ký, có thì GAP và dừng. `submit`: bọc `runner.run`. Hai lệnh không gửi gì ra ngoài database trước khi commit: ghi kết quả kiểm vào PROGRESS.
- [ ] **Bước 3.** `VD-S15c`, `d`. `startRevocation`: bọc bằng `retryOnceOnDeadlock` **từ lúc đọc `factsOf` tới hết `runner.run`**, sau khi đã lấy `now`, `today`; lần hai phải kiểm lại hạn, gia hạn đang chờ và quyền. MUT-S15. Commit.

### Task 14: báo kết quả hóa đơn khi người nộp đã nghỉ (S16)

Làm ngay sau Task 4, vì cùng tệp.

**Tệp:** `requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `signing/purchase-invoice-verify-signing.service.ts`, `confirmation/purchase-invoice-confirmation.service.ts` và spec; ca integration cạnh ca `PURCHASE_INVOICE_RETURNED` đang có.

- [ ] **Bước 1.** `VD-S16a` → `h`, đỏ ở a, e, f, g, h.
- [ ] **Bước 2 (thông báo).** `InvoiceLink` thêm `requestId: string | null`. `recipientsOf`, nhánh `responsible === undefined`: người nộp có trong `identity.findUsableItAdminEmployeeIds([submittedBy], tx)` ⟹ báo người nộp. Không có ⟹ lấy Request: `row.requestId`, hoặc `lot.requestId` khi hóa đơn của lô; phòng là `invoices.requestFacts(requestId, tx).departmentId`; người nhận là `inCharge ?? substitute` của `organizationReads.itAdminsActingFor([departmentId], …, tx)`, cùng luật với `InvoiceTaskRecipientService`. Trống ⟹ giữ người nộp. **Không** dùng `getItAdminInCharge`: hàm đó tính theo phòng của nhân viên. Không sửa `requireToResubmit`. Ca `recipientsOf` đang có của spec phải khai `findUsableItAdminEmployeeIds` trả người nộp.
- [ ] **Bước 3 (thư biên nhận).** `enqueueReceiptEmails` ở `purchase-invoice-verify-signing.service.ts`: người nộp còn dùng được thì như nay; không thì lấy email của những người `recipientsOf` trả ra, bỏ người nộp. Danh sách do nơi gọi truyền vào, để không tạo vòng phụ thuộc giữa hai service. Finance ký vẫn luôn nhận. MUT-S16. Commit.

## Kiểm trước khi báo xong

- CI đủ và nightly xanh đúng SHA cuối của từng nhánh. `PROGRESS-D7-VIEC.md`: bảng VD ⟹ test, dòng đỏ của từng đột biến, bảng GAP, kỳ vọng cũ đã đổi kèm lý do.
- Task 2: `prisma migrate deploy` trên database trống, và trên database đã có mọi migration cũ.

## Chỗ dễ sai

1. Chép định nghĩa trigger cũ hơn bản mới nhất: mất kiểm `seller_name`, `license_lot_id` (Task 2).
2. Sửa thuế xong nhưng sổ chi phí vẫn dùng số cũ (VD-S1a).
3. Chỉ sửa một trong hai đường của câu loại trừ (VD-S5c).
4. Cộng một mục phiếu hai lần khi nó vừa _đã qua_ vừa khớp điều kiện _đang chờ_ (VD-S6a).
5. Đổi bản đọc cũ sang `FAILED` trước khi trừ lượt: hết lượt là mất luôn bản cũ (VD-S8d).
6. Đổi giá ở `selected` mà quên `live`: báo sai việc các dòng khác giá (VD-S9a).
7. Mở khóa ngày vào làm ở route sửa hồ sơ thường (VD-S12f).
8. Sửa luật chữ của Task 1 làm hỏng câu đang đúng: `VD-S5e`, `VD-S5g`, `VD-S10d`, `VD-S10f`.
9. Áp luật S7 khi chỉ có một nguồn thuế: mất hẳn ô thuế (VD-S7g).
