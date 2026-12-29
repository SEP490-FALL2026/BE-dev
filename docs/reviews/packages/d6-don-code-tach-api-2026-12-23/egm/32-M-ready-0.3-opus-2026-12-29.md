# Readiness lát M, SPEC-D6-M 0.3 và PLAN-D6-M 0.3 (reviewer: Opus, chỉ đọc)

- **Ngày:** 29/12/2026. **Mã:** `origin/int/d6` `da12508d5`; AI Gói 4 `origin/feat/ai-g4-fix`.
- **Cách làm:** đọc tĩnh, không chạy test, không dựng DB. **[mã]** = đã kiểm trên mã, **[suy]** = suy luận. Đường dẫn tính từ `src/modules/`, trừ khi ghi khác.
- **Trả lời câu hỏi:** M3, M4, M5 làm đúng được ngay. M1 và M2 chưa: coder sẽ làm sai một chỗ về quyền, một chỗ về tiền, và phải dừng ở ba chỗ khác.

## 1. Điểm mới

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| R-1 | **Critical** | PLAN M2, "Mục bị gom vào `refused`" (dòng 156), `claimRequests` | **Thiếu kiểm người thụ hưởng có đúng là của Request không, nên lách được quyền theo phòng.** Với Request một người, cổng bỏ qua `employeeId` và luôn trả người của Request: `grant.policy.ts:41-51`; chú thích ở `licensing.extension-points.ts`: _a request for one person ignores it_. IT gửi `{requestId: của Lan, beneficiaryEmployeeId: Minh}`: `authorize` xét phòng của Minh ⟹ qua. Dòng sổ ghi Minh, còn việc cấp mở cho Lan, vì `createGrantAssignment` dùng `answer.employeeId`. Lan có thể thuộc phòng IT khác. Hôm nay `checkSeatPurchaseItems` chặn ca này (`access-request-grant.listener.ts:297-301`), nhưng PLAN chỉ còn gọi hàm đó cho mục đã có việc cấp. PLAN cũng không nhắc hai thứ: (a) `claimMatchesAnswer`, phép kiểm Request có đổi giữa lúc đọc và lúc khóa (writer:171); (b) mục đang chờ mà gửi `taskId`. Ca (b) hôm nay bị từ chối (route:406). Nếu bỏ, người chưa xếp phòng qua được `authorize` nhờ `taskId` của một việc khác, trái khoản 6. **[mã]**, kịch bản **[suy]** | Thêm vào danh sách `refused`: `answer.employeeId !== item.beneficiaryEmployeeId`; `claim` trả khác `GRANTABLE` hoặc `claimMatchesAnswer` sai; mục đang chờ có `taskId`. Thêm **VD-M2u**: Request của Lan (phòng IT khác) gửi kèm mã của Minh ⟹ 422 `ITEM_NOT_PENDING`, không ghi gì. Thêm **MUT-M2j**: bỏ phép so này. |
| R-2 | **Required** | PLAN M2 dòng 166, câu về `realGrantable` | **Chỉ dẫn test sai sự thật.** `realGrantable` ở `test/support/provisioning-harness.ts:203-208` gọi `this.gate.grantable(…)`, tức **chính là cổng giả**. Harness thay `GrantRequestGateHook` bằng `StandInGrantRequestGateHook` (dòng 85). Request có thật trong DB lại là Request K5 miễn phí của người khác (`provisioning-real-requests.ts`, _Limit R3-M-1_). `claimForGrant` của cổng giả không đổi trạng thái. Vì vậy VD-M2a (Request đang thực hiện), M2c, M2d, M2e, M2f, M2g, M2h, M2j, M2m, M2s không chứng minh được gì. **[mã]** | Ghi: test M2 dùng `SpendHarness` (`test/support/spend-harness.ts`), theo khuôn `test/integration/licensing/pool-grant-avoided-cost-real.integration-spec.ts`: Request đi qua duyệt thật, cổng thật, ngày theo `h.year` và `pretendBusinessToday`. `countGrantable` ở cổng giả chỉ để biên dịch. PLAN-D6-M6 mục 5 chép cùng câu này, sửa theo. |
| R-3 | **Required** | VD-M2k, MUT-M2d | **MUT-M2d không làm VD-M2k đỏ.** `occupancyOfPlan` lấy **đỉnh** số ghế giữ từ ngày hỏi **trở đi** (`shared-pool-capacity.repo.ts:41-58, 64-77`). Ghế cấp hôm nay đã bị tính khi hỏi ngày hôm qua, nên trống hôm qua là 0, không phải 1. Bản đột biến vẫn trả 201. **[mã]** | Giữ VD-M2k. Thêm **VD-M2v**: hôm qua kho 0, hôm nay một người vừa trả ghế nên trống 1; một người chờ; mua ghi ngày hôm qua ⟹ 409 `STOCK_AVAILABLE`. Bản đột biến thấy 0 trống và trả 201. Trỏ MUT-M2d sang VD-M2v. |
| R-4 | **Required** | SPEC M1 khoản 10; PLAN `hasOtherOpenCase` | **Có ca tiết kiệm thực mất hẳn.** SPEC và PLAN chặn khi còn hồ sơ mở của _hóa đơn khác cùng thuê bao, cùng tháng_, gồm cả hóa đơn **mua thêm ghế**. Nhưng `recordDeferredRealisedSaving` thoát sớm khi nhãn không phải `RENEWAL`/`PERIOD` (`invoice-discrepancy-closure.service.ts:124`), mà hóa đơn mua thêm có nhãn `SEAT_PURCHASE` (`purchase-invoice-labels.policy.ts:58-60`). Ca: tháng đầu kỳ mới mua thêm 1 ghế, hóa đơn đó lệch; tờ kỳ khớp, ký ⟹ hoãn; đóng hồ sơ mua thêm ⟹ không ghi, và không còn lần nào ghi nữa. `QĐ-117g` chỉ nói _hóa đơn kỳ mới_. **[mã]**, kịch bản **[suy]** | SPEC: đổi thành "hóa đơn **kỳ** khác (không tính hóa đơn mua thêm ghế)". PLAN: `hasOtherOpenCase` lọc `seatPurchaseId: null`. Thêm một VD: hóa đơn mua thêm đang lệch, tờ kỳ khớp ⟹ ghi ngay khi ký. |
| R-5 | **Required** | PLAN M1 dòng 112, "Thuê bao đã khóa ở tầng 6 khi ký" | **Sai so với mã.** `completeConfirm` không khóa thuê bao (`purchase-invoice-confirmation.service.ts:110-152`). `lockPeriod` chỉ chạy lúc **nộp** (`subscription-link.service.ts:79-81`). Không tìm thấy khóa ngoại từ `invoices.subscription_id` tới `subscriptions`, chỉ có chỉ mục, nên cũng không có khóa ngầm. Đây là vùng khóa DB: coder thấy lệch thì phải dừng, hoặc tự thêm khóa. Kết quả vẫn đúng khi lúc ký không khóa: bên đóng hồ sơ luôn đọc sau khi đã đóng hồ sơ của mình, nên nó ghi; hai bên cùng ghi thì `FOR UPDATE` ở `renewal-savings.repo.ts:89-96` chặn lần hai. Khóa chỉ cần giữa **hai lượt đóng**. PLAN cũng không nói lấy `lockPeriod` từ đâu: `InvoiceDiscrepancyClosureService` đã đủ 8 tham số cộng một thuộc tính `@Inject` (dòng 26-38). **[mã]** | Thay câu đó bằng: "Đường ký **không** khóa thuê bao và không thêm khóa. Chỉ đường đóng hồ sơ khóa, bằng `SubscriptionPeriodApi.lockPeriod`, tiêm kiểu thuộc tính `@Inject` như `CatalogApi` ở cùng lớp, đặt đầu `recordDeferredRealisedSaving`, trước `hasOtherOpenCase`." |
| R-6 | **Required** | SPEC M2 khoản 1 đối với khoản 4, 5; PLAN dòng 158 | **Đọc được hai nghĩa ở vùng tiền.** Khoản 1: mục đã có việc cấp _giữ như nay_. Khoản 4 (dòng phải còn phục vụ **hôm nay**) và khoản 5 (đòi lý do khi có ghế đang thu hồi) viết cho mọi lần mua, và PLAN kiểm cho cả lần mua. Hôm nay lần mua chỉ gồm mục đã có việc cấp không bị hai phép kiểm này (route:104-131). Áp cho mọi mục là đổi hành vi; không áp thì trái chữ khoản 4, 5. | Ghi vào khoản 4 và 5: "chỉ kiểm khi lần mua có **ít nhất một mục đang chờ**; lần mua chỉ gồm mục đã có việc cấp giữ như nay". |
| N-1 | Nit | PLAN dòng 157 | `findOpenGrantTasksForItems` đòi `tx: DbTx` và gọi thẳng `tx.provisioningTask` (`provisioning-task.repo.ts:583-591`), nên không gọi được "trước giao dịch". **[mã]** | Đổi chữ ký thành `tx: DbTx \| undefined`, dùng `tx ?? this.prisma`. |
| N-2 | Nit | PLAN dòng 160, "`today` lấy một lần" | `ProvisioningGrantPlanner.plan` tự đọc `businessToday` cho từng mục (planner:66), và `openPurchased` dùng `planned.today`. Gọi lúc nửa đêm thì các mục có ngày khác nhau. | Lớp mua gộp ghi đè `planned.today` bằng một giá trị, và trả giá trị đó cho route dùng. |
| N-3 | Nit | PLAN dòng 163 | "Dùng lại phép kiểm của `judgePurchase`": gọi cả hàm thì VD-M2c lần hai (trống 1, mua 2) ném `PURCHASE_NOT_ALLOWED` (`shared-pool.policy.ts:42`). Test bắt được. | Ghi: chỉ lấy điều kiện `inRevocation > 0 && lý do trống` ⟹ `PurchaseReasonRequiredError`; kho lấy từ `purchaseDemandOfWorkspace`; không gọi `judgePurchase`. |
| N-4 | Nit | PLAN M1 dòng 86 | Chưa nói `source` có tiền `null` thuộc dạng nào. | Dùng `{ kind: 'SUBSCRIPTION', billingCycle, purchasedQuantity: null, monthlyPriceMinor: null }`. `expectedForSubscription` trả `null`. |
| N-5 | Nit | VD-M1s | Hóa đơn sẽ mang cờ `NO_EXPECTED_AMOUNT` (`purchase-invoice-plan.service.ts:415, 436`). VD không nói, coder dễ tưởng là lỗi. | Thêm "có cờ `NO_EXPECTED_AMOUNT`, không có `OVER_APPROVED`". |
| N-6 | Nit | VD-M1u | Thiếu tiền đề: kỳ cũ phải có thời hạn cam kết, kết quả gia hạn `AS_DECIDED`, và T là tháng đầu của kỳ mới (`renewal-savings.service.ts:27-31, 78`; `renewal-savings.policy.ts`). Thiếu một cái thì không bao giờ ghi. Chưa có số tiền. | Ghi đủ tiền đề, kỳ cũ cam kết 12 tháng, số ghi được là 1 × 500.000 × 12 = 6.000.000 đ. |
| N-7 | Nit | VD-M1n | Không có số ghế, số tiền. | Ví dụ: cột của kỳ 5, sổ 7; nộp lại 7 ghế, 3.500.000 đ ⟹ khớp. |
| N-8 | Nit | SPEC M2 khoản 2 | "Cùng cách xử lý khi kỳ kế tiếp đã ghi" không có VD. Theo mã, mỗi người có thể sinh thêm một lần mua ở kỳ kế (`assignment.service.ts:453-500`). | Thêm một VD: kỳ kế hết chỗ, mua gộp hai người ⟹ một lần mua ở kỳ này, hai lần mua một ghế ở kỳ kế. |
| N-9 | Nit | SPEC M1 khoản 2 | Hệ quả của `D29-11` chưa viết ra: nộp ngày 12, mua thêm ngày 13, ký ngày 16 thì tiền kỳ vọng gồm cả ghế mới và có thể vượt 5 %. Không đề nghị đổi quyết định. **[suy]** | Thêm một câu: ca này là chủ ý. |
| N-10 | Nit | PLAN M1, AI điền sẵn | "Mọi dòng đều có đơn giá" chưa nói đơn giá **suy ra** từ thành tiền chia số lượng (`deriveUnitPrice`, `invoice-layout.policy.ts:174-188`) có tính không. | Ghi: tính cả đơn giá suy ra, vì phép so hiện có cũng dùng nó. |
| N-11 | Nit | PLAN, bước seed | Bỏ trống đơn giá ở `multiLineBreakdown` làm vỡ `invoiceDocument`, vì chỗ này đọc `fields.unitPriceOriginal.amount` (`src/cli/seed/steps/demo-documents.steps.ts:277`). | Nêu thêm chỗ này; PDF vẫn in giá từng dòng. |

## 2. Phần mới của 0.3: đã kiểm, đúng

**M2**
- `openPurchased` đủ dữ kiện cho bốn hàm riêng tư (writer:85-105, 108-164, 187-221). Mọi tham số lấy được từ `grant`, `planned`, `claimed`, `purchase`, `bySubstitute`. Writer 450 dòng và route 415 dòng theo cách đếm của gate, còn chỗ.
- Thứ tự khóa 1 → 3c → 4 → 6 → 6c → 6d → 7 → 8 đúng bảng `database-business.md:114-134`. `authorize` và `findOpenGrantTasksForItems` chỉ đọc. Vòng `openTasks` từ người thứ hai chỉ xin lại khóa đang giữ. `lockForwardPeriods` khóa cả kỳ kế.
- `freeToday <= stillWaiting` tương đương `QĐ-115h` khi người trong lần mua đã được nhận trước. Truy vấn có sẵn lọc `GRANT`, `SERVICE_ACCOUNT` và dòng nhóm `APPROVED`, nên không lẫn gia hạn (`access-request.repo.ts:337-351`).
- Một người có hai Request trong cùng lần mua: lần chèn quyền thứ hai ném `OVERLAP`, hoàn tác hết, đúng khoản 8. **[suy từ mã]**
- Bậc ghế: `recordTierStep` ghi một dòng +N; một mục, một việc cấp.
- Số phụ thuộc của route (8) và lớp mua gộp (6) đúng.

**M1**
- Bảng `periodBillingOf` phủ hết ca. `computeSeatsOnDays` không trả `null` khi sổ đã mở, kể cả ngày sau khi dòng đóng.
- `null` ở số ghế và tiền kỳ vọng đi qua được: cột `expected_quantity` và `CHECK` nhận `NULL`; `matchPurchaseInvoice` bỏ qua vế ghế; `isOverApprovedInvoice` trả sai khi mảng rỗng; phiếu đối chiếu có `approved` nhận `null`; lúc ký rơi vào nhánh `noExpectedAmount`. Tiết kiệm thực đọc sổ riêng, không bị ảnh hưởng.
- `billingDayOf` chỉ có một nơi gọi. Hai ca unit đổi thành `2026-11-15` đúng.

**Ảnh hưởng tới M6:** không thấy điều nào của lát M làm M6 không làm được. M6 chỉ dính R-2.

## 3. Điểm cũ

**Báo cáo 31** (không có Critical; bỏ I-1, I-5, I-7, C-5, C-6, C-7, C-9 vì chỉ thuộc M6):

| Mã | Kết quả |
| --- | --- |
| Z-1, Z-2 | Đã đóng |
| I-2, I-3, I-4 | Đã đóng |
| I-6 | Đóng chưa đủ: R-4, R-5 |
| I-8 | Đã đóng |
| C-1, C-2, C-3 | Đã đóng |
| C-4 | Đóng chưa đủ: R-1 |
| C-8, C-10 | Đã đóng |
| S-1 | Đã đóng (VD-M2m) |

**Báo cáo 30, điểm còn hở:** R-5 cũ (cổng thật cho test M2) **sửa sai**, xem R-2; D-4 cũ (ghế trống xét ngày nào) luật đã đúng nhưng test chưa bắt được, xem R-3; D-3 cũ (tiết kiệm thực) xem R-4; D-6 cũ (kỳ kế) còn thiếu VD, xem N-8.

## 4. VD tính lại

| VD | Tính | Kết quả |
| --- | --- | --- |
| M1a, M1b, M1c, M1e, M1g | 6,5 tr; 2,5 + 5,6 = 8,1 tr; 4 tr; 7,5 so với 6,5 tr lệch 15,4 % | Đúng |
| M1d | 7 × 500.000 = 3,5 tr | Đúng; bỏ trống trước rồi mới nộp nên tới được mã 422 |
| M1f | T−1: 5 ghế, 2,5 tr, một giá có ghế nên phải có đơn giá. T: 2,5 + 2,4 = 4,9 tr | Đúng |
| M1h | Không so giá gốc vì nhiều giá | Đúng |
| M1j | 12 × 500.000 = 6 tr; ngày 15 ở cả hai lần | Đúng |
| M1m | 7 × 500.000 × 3 = 10,5 tr | Đúng |
| M1n | Không có số | Xem N-7 |
| M1p | 8 × 500.000 = 4 tr | Đúng; dựng được, vì sổ nhận ngày tương lai (`assertManualEffectiveOn` chỉ chặn tháng đã đóng) |
| M1q | 6 × 500.000 = 3 tr | Đúng |
| M1r | 10/10 → 31/10 = 22 ngày, 01/11 → 04/11 = 4 ngày; 843.010,75 làm tròn 843.011; cộng 3,5 tr = 4.343.011 | Đúng |
| M1s | `null`, `null` | Đúng; phải dựng bằng SQL; thêm cờ, N-5 |
| M1i, M1k, M1l, M1o, M1t | 5 + 5 = 10 ở M1k; còn lại không có phép tính | Đúng theo luật |
| M1u | Hồ sơ Standard: 5 so với 4 | Đúng thứ tự; thiếu tiền đề, N-6 |
| M2a, M2c, M2g, M2i | 0 trống; 3 − 1 = 2; 3 − 2 = 1; 5 − 1 = 4 | Đúng |
| M2h, M2o, M2p, M2q, M2r, M2t | Không có phép tính | Đúng mã lỗi: M2h qua `ProvisioningAccountIdentifierRequiredError`; M2p là `OVERLAP` sau khi ghi mua, hoàn tác; M2q là `NOT_GRANTABLE` |
| M2k | Hôm nay 0 trống, 1 chờ ⟹ 201 | Kết quả đúng, nhưng không bắt được MUT-M2d (R-3) |
| M2m | 1 trống > 0 còn chờ ⟹ 409 | Đúng |
| M2n | Lan: 0 ≤ 0; Minh: 1 ≤ 1 − 0; sổ +2 | Đúng; sau đó kho trống 1 |
| M2s | 1 trống > 0 còn chờ ⟹ 409; đếm cả gia hạn thì 201 | Đúng |
| M3, M4, M4b, M4c, M5, M5b | Không có phép tính | Dựng được, đúng luật. M4c ca hai: `onBehalfOf` lấy từ `acting.inCharge` nên ra Hà |

**MUT (suy luận, chưa chạy):** mọi MUT làm đỏ đúng VD đã ghi, **trừ MUT-M2d** (R-3). Các MUT của M2 dựa vào trạng thái Request chỉ có nghĩa khi dùng cổng thật (R-2).

## 5. Mâu thuẫn SPEC và PLAN

- Khoản 1 đối với khoản 4, 5 của M2 và dòng 158 của PLAN: R-6.
- SPEC M2 khoản 1 đòi _người thụ hưởng của Request_, PLAN không có bước kiểm: R-1.
- Ngoài hai chỗ này không thấy mâu thuẫn nào khác.

## 6. Kết luận

| Mục | Kết luận |
| --- | --- |
| M1 | **Chưa đạt**: R-4, R-5. Phần số ghế, ngày thanh toán, đơn giá trống, migration đã đủ để làm |
| M2 | **Chưa đạt**: R-1 (Critical), R-2, R-3, R-6 |
| M3 | **Đạt**, giao được ngay |
| M4 | **Đạt**, giao được ngay |
| M5 | **Đạt**, giao được ngay |

_Giao được ngay_ xét về nội dung; điều kiện bắt đầu (R2 của Neon đã vào trọn) giữ nguyên. Các điểm Required đều sửa bằng câu chữ và thêm VD, không phải thiết kế lại. Không điểm nào mở lại quyết định của Owner. R-4 theo đúng chữ `QĐ-117g`; R-6 theo khoản 1 đã có.

## 7. Chưa soát được

- Hành vi khóa thật và `40P01` khi chạy song song; mọi kịch bản sai ở trên chưa chạy.
- Hóa đơn seed nào đổi kết quả sau M1, gồm `W9-INV-11`, `12`, `13`.
- Bảng "Chạy thật trên `dev` 29/12": không chạy lại.
- Bộ chấm lại AI Gói 4; chỉ đọc `invoice-layout.policy.ts`.
- Danh sách tham số mẫu chữ của M5 (`by` / `cases`): dựa vào báo cáo 30.
- Mã FE gọi các route này.
