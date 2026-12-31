# PLAN Đợt 7, gói 7D — 13 việc máy chủ

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) 0.1 cùng lúc: luật, bảng VD và MUT nằm ở đó, PLAN không chép lại.

- **Bản:** 0.1 (31/12/2026), theo SPEC 0.1.
- **Mục tiêu:** đóng 13 việc Owner chọn (`D31-26`) trước 05/01/2027.
- **Cách làm:** hai nhánh. Nhánh câu chữ AI (Task 1) làm được ngay. Nhánh máy chủ (Task 2 → 11) sửa từng việc độc lập, chỉ Task 2 có migration.
- **Mã đối chiếu:** `origin/int/d6` `53900c9be`, `origin/dev` `c0765cf00`. Khi bắt đầu dò lại tên hàm: lượt sửa R2 và lần gộp `dev` có thể đã đổi.

## Ràng buộc chung

| Nhánh                 | Task                       | Tách từ         | Bắt đầu khi                                                                                                                 |
| --------------------- | -------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `fix/d7-ai-tan-suat`  | 1, cùng Task 13 của gói 7C | `origin/dev`    | Ngay                                                                                                                        |
| `fix/d7-viec-may-chu` | 2 → 11                     | `origin/int/d6` | Điều phối báo R2 đạt review **và** `dev` đã gộp vào `int/d6`. Kiểm: `git grep -n creditPaper origin/int/d6` phải có kết quả |

- Một migration duy nhất, ở Task 2. Task khác thấy cần ⟹ GAP, dừng việc đó. Không đổi route cũ, không thêm biến môi trường.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Mỗi VD có test mang tên mã đó.
- **Vùng nhạy cảm:** Task 2, 3, 4, 5, 6 (tiền), Task 10 (hồ sơ người), Task 11 (thu hồi). Chưa rõ thì dừng và hỏi.
- Đổi API: mô tả tiếng Anh đủ nghĩa, `pnpm openapi:export`, thêm dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/`.
- Mã lỗi mới có câu tiếng Việt và tiếng Anh ở `src/app/messages`; sự kiện nhật ký mới khai trong `audit/action-catalog`.
- Gói 7C (`fix/d7-no-may-chu`) cũng sửa `openapi.json`, `FE-HANDOFF.md`, các DTO nhân viên. Nhánh gộp sau gộp tay hai tệp sau, sinh lại `openapi.json`.

## Thứ tự

Task 1 bất cứ lúc nào. Rồi 2 → 3 → 4 → 5 → 6 → 11 → 7 → 10 → 8 → 9. Tới hết 05/01/2027 chưa xong thì bỏ Task 8, rồi Task 10, và báo điều phối; không bỏ Task 2 → 6. Task 9 luôn làm, cho những việc đã xong.

### Task 1: câu loại trừ và câu đã bị thu hồi (S5, S10)

**Tệp:** `ai-assist/decision-analysis/analysis-held-tool.policy.ts`, `ai-assist/decision-analysis-model/{analysis-holding,analysis-postcheck}.policy.ts` và spec của chúng.

**Tạo ra:** ở `analysis-holding.policy.ts`:

- `excludesHeldTool(clause: string, names: readonly string[]): boolean`.
- `HoldingClaim` thêm `'REVOKED'` (của chính mình) và `'REVOKED_OTHER'`; `holdingClaimInfoOf` trả hai giá trị này.
- `EXCEPTION_WORDS` chuyển sang `decision-analysis/analysis-held-tool.policy.ts` và xuất từ đó: `decision-analysis-model` đang import `decision-analysis`, chiều ngược lại tạo vòng. Kiểm `pnpm arch:check`.

- [ ] **Bước 1.** Unit `VD-S5a` → `d`, `VD-S10a` → `c`, đỏ. Ca _đường AI_ gọi thẳng `postCheck`; khóa đúng dạng `R001`, `F01`, `R001_F01`, sai dạng thì hàm trả `null` và test không nói lên gì.
- [ ] **Bước 2.** `denialOf`: `owner` có từ loại trừ ⟹ `null`. `relationForClaim`: gọi `excludesHeldTool` **trước** mọi nhánh khác ⟹ `SILENT`.
- [ ] **Bước 3.** `rawClaimOutcome`: `REVOKED` đi như `DENIED`; `REVOKED_OTHER` ⟹ `SILENT`. Ca _sắp, chưa_ phải ra `SILENT` chứ không rơi xuống `fallbackRelationForClause`, vì chữ _chưa_ ở đó được tính là phủ định.
- [ ] **Bước 4.** Chấm lại các bộ Phân tích đã lộ, không gọi AI: không mục nào từ đúng thành sai; ghi mục đổi vào PROGRESS. MUT-S5, MUT-S10. Commit.

### Task 2: Finance sửa phân loại thuế (S1)

**Tệp:** mới `prisma/migrations/<sau migration cuối của int/d6>_purchase_invoice_tax_reclassify/migration.sql`, `requests/purchase-invoice/tax-split/purchase-invoice-tax-split.{service,dto}.ts`; sửa `purchase-invoice.repo.ts`, `purchase-invoice-decisions.controller.ts`, `purchase-invoice.{errors,http-errors}.ts`, `requests.module.ts`, danh mục nhật ký, `requests-spend.messages.ts`.

**Tạo ra:**

- `PurchaseInvoiceRepo.updateTaxSplit(tx: DbTx, id: string, split: { deductibleTaxMinor: bigint; nonDeductibleTaxMinor: bigint }): Promise<boolean>`, chỉ khi `SUBMITTED`.
- `PurchaseInvoiceTaxSplitService.reclassify(actor: AuthenticatedPrincipal, id: string, body: { deductibleTax: { amount: string }; nonDeductibleTax: { amount: string } }): Promise<PurchaseInvoiceRow>`.

- [ ] **Bước 1.** Test `VD-S1a` → `g`, đỏ.
- [ ] **Bước 2.** Migration: `CREATE OR REPLACE FUNCTION purchase_invoices_guard()`, chép **nguyên** định nghĩa mới nhất (`20261231050000_purchase_invoice_seller_name`; có bản mới hơn thì theo bản đó). Bỏ hai cột thuế khỏi hai bộ so sánh, thêm một khối riêng: hai cột đổi mà (`NEW.state <> 'SUBMITTED'` hoặc tổng khác tổng cũ) ⟹ `RAISE EXCEPTION … USING ERRCODE = 'restrict_violation'`. So bản trước và sau bằng `diff`, dán vào PROGRESS: chỉ được khác đúng chỗ này. Không sửa migration cũ.
- [ ] **Bước 3.** Service: khóa hóa đơn bằng `invoices.lock` **trước** mọi phép kiểm, thứ tự lỗi `NOT_FOUND` → `NOT_SUBMITTED` → `SAME_PERSON` → `TAX_TOTAL_CHANGED`. Đọc tiền bằng `FinanceApi.parseMoney`, sàn 0. `PurchaseInvoiceConfirmationService` đã đủ phụ thuộc nên không thêm vào đó.
- [ ] **Bước 4.** `VD-S1a` đi qua ký thật và đọc `invoices`, không chỉ đọc lại hóa đơn vừa sửa. MUT-S1. Commit.

### Task 3: giấy hoàn tiền ở màn đối chiếu (S2)

**Tệp:** `requests/public/requests-invoice-reconciliation.types.ts`, `ai-assist/invoice-reconciliation/{invoice-reconciliation.service,reconciliation.policy}.ts`.

**Tạo ra:** `fileWarningsOf(fields: InvoiceFields, marks: { creditPaper: boolean; signConflict: boolean }): FileWarning[]` ở `reconciliation.policy.ts`; `reconciliationOf(source, fileReading, warnings: readonly FileWarning[] = [])`.

- [ ] **Bước 1.** `VD-S2a` → `f`, đỏ.
- [ ] **Bước 2.** `selectReading` trả thêm `marks` lấy từ `creditPaperOf(row)`, `signConflictOf(row)`: `fieldsOf` đã xóa hai cờ này. `fileSource` khác `null` khi có cảnh báo.
- [ ] **Bước 3.** `purchaseInvoiceReconciliationSnapshotSchema.fileWarnings` có `.default([])`. DTO trả lời mở rộng từ schema này nên tự có trường mới. `FE-HANDOFF.md`: hai câu hiển thị _Tệp là giấy hoàn tiền_, _Dấu âm dương trên tệp không chắc_. MUT-S2. Commit.

### Task 4: cờ ngoài kỳ, giá của kỳ (S3, S9)

**Tệp:** `purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `purchase-invoice/labels/purchase-invoice-labels.policy.ts`, `purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.service.ts`.

- [ ] **Bước 1 (S3).** `VD-S3a` → `d`. `subscriptionMonthOutsideTerm` nhận thêm `endsOn: BusinessDate | null`. `factsOf` tính bằng `endsOnOfSubscriptionLines(await this.pool.linesOfSubscription(subscriptionId, tx))`. `VD-S3a` hủy qua route hủy thật. MUT-S3. Commit.
- [ ] **Bước 2 (S9).** `VD-S9a` → `d`. `seatsOfSelectedLines`: sau khi đọc `live`, thay `monthlyUnitPriceMinor` của từng dòng bằng `pricesOfMonth(ids, serviceMonth, tx)`, để `live` và `selected` cùng một giá. `purchaseMonthlyPriceOf`: giá của dòng mới và dòng bị thay đều lấy theo `purchase.purchasedOn`. `foldedMonthlyPurchases`: tính lại bằng `purchaseMonthlyPriceOf`, không dùng giá do câu đọc ghép sẵn.
- [ ] **Bước 3.** `git grep -n monthlyUnitPriceMinor src/modules/requests`: ghi từng nơi còn lại vào PROGRESS kèm lý do giữ. `VD-S9a` đi tới lúc ký và khẳng định không có phiếu lệch. MUT-S9. Commit.

### Task 5: trần 20 % của phiếu (S6)

**Tệp:** `requests/spend/{budget-check.repo,budget-check.service,budget-check.policy}.ts`, `spend-budget-check-reserve-cap.integration-spec.ts`, `budget-check.policy.spec.ts`.

**Tạo ra:** thay `earlierTicketCost` bằng `otherTicketItemsCost(tx: DbTx, input: { requestId: string; ticketId: string; position: number; costCenterId: string; year: number; currentYear: number }): Promise<{ totalMinor: bigint; exemptedMinor: bigint }>`. `CheckInput` bỏ `earlierTicketCostMinor`, thêm `otherTicketCostMinor?: bigint`, `exemptedTicketCostMinor?: bigint`.

- [ ] **Bước 1.** `VD-S6a` → `h`, đỏ ở a, b, c, d. Unit của `checkBudget` cho công thức.
- [ ] **Bước 2.** Câu đọc: mục khác của phiếu, đã qua (điều kiện cũ, bỏ `ticket_position <`) **hoặc** khớp `pendingSpendCondition()`; mỗi mục cộng một lần. `exemptedMinor` là phần đứng trước, không có bước chi đang mở, đang chờ xác nhận: đúng tập `excludeEarlierSameTicket` bỏ qua. Viết từ cùng một mảnh SQL, không chép điều kiện.
- [ ] **Bước 3.** `judgeReserveCap` nhận tiền và số còn lại thay cho `overBase` tính sẵn. Bị chặn chỉ vì trần thì `overBaseByMinor` có thể trống: CHECK cho phép.
- [ ] **Bước 4.** Đổi ca _AC-6 case j_: lý do `SPEC S6: mục sau đi tiếp ⟹ bị chặn vì cả phiếu vượt trần (D31-29)`. Các ca g, h, i, AC-20 giữ nguyên. MUT-S6. Commit.

### Task 6: thuế gấp đôi, dòng mua giữa kỳ (S7, S11)

**Tệp:** `invoice-reading/prefill/{invoice-prefill,invoice-layout}.policy.ts`, `invoice-reading/invoice-span.policy.ts`, spec của chúng.

**Tạo ra:** `isPartialPeriodText(text: string): boolean` ở `repair/invoice-date.policy.ts`; `lineSchema.partialPeriod: z.literal(true).optional()`.

- [ ] **Bước 1 (S7).** `VD-S7a` → `e`, đỏ ở a, b (lý do), d, e. Ghép trong `resolveTaxesSource`, trước khi cộng và trước khi so với tổng thuế. MUT-S7. Commit.
- [ ] **Bước 2 (S11).** `VD-S11a` → `d`. `mapLines` đặt `partialPeriod` từ chữ gốc của `parsed.lines[i].period`, chỉ khi trường kỳ không mang lý do `NOT_VERBATIM`. `isProrationLine` thêm điều kiện này. Hàm phân loại dùng ở cả `invoice-reading-run.service.ts` và phần điền sẵn: kiểm cả hai. Bản đọc đã lưu không có trường mới vẫn giải mã được.
- [ ] **Bước 3.** Chấm lại bộ hóa đơn đã lộ, không gọi AI: không mục nào từ đúng thành sai. Sinh lại `openapi.json`. MUT-S11. Commit.

### Task 7: đọc lại hóa đơn khi bản cũ rỗng (S8)

**Tệp:** `invoice-reading/{invoice-reading.service,invoice-reading.types}.ts`, `invocation/invoice-reading.repo.ts`.

**Tạo ra:** `isEmptyReading(row: Pick<InvoiceReadingRecord, 'status' | 'errorCode' | 'fields'>): boolean`; `InvoiceReadingRepo.retireEmpty(tx: DbTx, id: string): Promise<boolean>` (`COMPLETED` ⟹ `FAILED`, `AI.OUTPUT_INVALID`).

- [ ] **Bước 1.** `VD-S8a` → `e`, đỏ ở a, b, e.
- [ ] **Bước 2.** `reuse` trả `null` khi bản cũ rỗng, kiểm **trước** `sameTarget`. Chỉ gọi `retireEmpty` trong giao dịch thứ hai của `enqueue`, sau khi đã trừ lượt và khóa tài liệu, ngay trước `insertPending`: chỉ mục duy nhất `purchase_invoice_readings_active_document` không cho hai bản sống. MUT-S8. Commit.

### Task 8: đếm phòng chưa nộp (S4)

**Tệp:** `budgets/cycle/cycle-deadline.service.ts`, `budget-cycle-deadline.integration-spec.ts`.

- [ ] **Bước 1.** `VD-S4a` → `c`, đỏ ở a, b. Đọc `versionedCostCenters` một lần, trước khi tính `missing`. Bốn ca cũ của `BR-MF4-03` giữ nguyên. MUT-S4. Commit.

### Task 9: ghi chú cho FE

- [ ] **Bước 1.** `FE-HANDOFF.md`: ba việc FE phải làm (nút sửa phân loại thuế ở màn ký, form sửa ngày vào làm, hai cảnh báo của màn đối chiếu), mỗi việc có route, thân gửi, bảng mã lỗi và câu hiển thị. Commit.

### Task 10: sửa ngày vào làm đã qua (S12)

**Tệp:** mới `organization/employee/hire-date-correction/{hire-date-correction.controller,service,dto,policy}.ts`; sửa `organization.module.ts`, `employee.http-errors.ts`, `personnel/super-admin-event/{profile-correction.policy,profile-correction.service}.ts`, danh mục nhật ký, chữ lỗi.

**Tạo ra:** ở `organization/public/hire-date-correction.policy.ts`: `hireDateCorrectionProblem(facts: { current: BusinessDate; next: BusinessDate; today: BusinessDate; firstPlacedOn: BusinessDate | null; contractEndDate: BusinessDate | null }): HireDateCorrectionProblem | null`, thứ tự mã như bảng SPEC.

- [ ] **Bước 1.** `VD-S12a` → `g`, đỏ.
- [ ] **Bước 2.** Service: `assertMayCorrectEmployee`, khóa nhân viên `UPDATE`, đọc `placementsOf` lấy `validFrom` nhỏ nhất, kiểm, `updateOfficialFields(tx, id, { hireDate })`, nhật ký, thông báo `UPDATED`. `reason` chỉ nằm trong nhật ký, không vào thông báo hay log.
- [ ] **Bước 3.** `planProfileCorrection`: ngày đang ghi đã qua ⟹ dùng cùng hàm; ngày đang ghi ở tương lai ⟹ như cũ. Hai test khóa hành vi cũ ở `employee-correction.policy.spec.ts` **giữ nguyên**; ca tương ứng ở `profile-correction.policy.spec.ts` đổi, lý do `SPEC S12`. MUT-S12. Commit.

### Task 11: hạn thu hồi thật (S13)

**Tệp:** `licensing/public/licensing.types.ts`, `licensing/provisioning/revocation.service.ts`, `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts`, `requests/plan-switch/plan-switch-revocation.service.ts`.

- [ ] **Bước 1.** `VD-S13a` → `c`, đỏ ở a.
- [ ] **Bước 2.** `OpenedRevocation.dueOn: BusinessDate | null`. Sau `recorder.record`, đọc lại tác vụ trong cùng giao dịch và trả hạn của nó; hai nhánh `existing` trả hạn của tác vụ tìm thấy. `notifyHolder` nhận `opened.dueOn ?? dueOn`. Không thêm khóa. Đối tượng giả trong test của `expiry`, `offboarding`, `role-right` thêm trường mới. MUT-S13. Commit.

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
