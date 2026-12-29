# EGM ba vai chính, SPEC-D6-M 0.1 và PLAN-D6-M 0.1 (reviewer: Opus)

- **Ngày:** 29/12/2026. **Mã:** `origin/int/d6` `15cc9defb` (worktree `be-int-d6` đang đứng đúng SHA này, sạch).
- **Cách làm:** đọc tĩnh. Không chạy test, không dựng DB. Kịch bản sai bên dưới suy từ mã, chưa chạy thật.
- Đường dẫn mã tính từ `src/modules/` trừ khi ghi khác.

---

## Vai 1. egm-design

### D-1 — Critical — SPEC M1 khoản 2, VD-M1f, MUT-M1c; PLAN "Số ghế"

**Luật "dòng thêm giữa kỳ" không bao giờ chạy với dòng thêm qua API, và cho kết quả ngược ở dữ liệu cũ đã chuyển đổi.**

Bằng chứng:
- `catalog/subscription-line/subscription-line.service.ts:171-181` (`addLineIn`): thêm dòng vào kỳ `ACTIVE` thì mở sổ với `effectiveOn: period.startDate`, không phải ngày thêm. `createForPeriod`, `activatePeriod`, `createRenewedLines` cũng mở sổ ở `startDate` của kỳ (`subscription-period-lines.service.ts`).
- `billingDayOf` (`purchase-invoice-pool-expectation.policy.ts:23-32`) không bao giờ trả ngày trước `startDate`. Vậy dòng khai qua API luôn có `ledgerOpenedOn <= ngày tính tiền`: điều kiện của khoản 2 không xảy ra.
- Nơi duy nhất trong mã tạo `ledger_opened_on > start_date` là migration `20261203000100_w3_subscription_lines_seat_ledger`, dòng 217-221: `GREATEST(today, start_date)`, tức **dòng cũ** của thuê bao có trước ngày chuyển đổi.

Kịch bản sai:
1. **VD-M1f qua API, thêm Premium với `quantity: 3` ngày 10/11.** Sổ ghi +3 từ đầu năm. Hóa đơn tháng 11 kỳ vọng 8 ghế, 4.900.000 đ. Hóa đơn đúng 5 ghế, 2.500.000 đ mở phiếu lệch. Sửa xong theo SPEC vẫn đỏ.
2. **VD-M1f qua API, thêm dòng với `quantity: 0` rồi mua 3 ghế ngày 10/11.** `computeSeatsOnDays` đã trả 0 ở 01/11. VD xanh kể cả khi không có khoản 2, nên **MUT-M1c không đỏ**.
3. **Thuê bao có từ trước chuyển đổi.** Dòng Standard mở sổ ngày chuyển đổi (vd 10/12); sau đó IT thêm Premium qua API, sổ mở ở `startDate` 01/01. Hóa đơn tháng 12, ngày tính tiền 01/12: Standard "mở sau, có dòng khác đã mở" ⟹ **0 ghế**; Premium tính đủ. Đúng ngược thực tế.

VD-M1f chỉ dựng được bằng `INSERT` SQL (như `purchase-invoice-line-price.integration-spec.ts` đang làm với `ledger_opened_on = '2026-01-05'`). Câu "Hôm nay nó bị tính bằng cả tổng ghế thuê bao" đúng với dữ liệu SQL, không đúng với dòng do người dùng thêm.

Đề nghị:
- Xử ở gốc: quyết cách ghi ngày của ghế khi thêm dòng giữa kỳ (mở sổ hoặc ghi `INITIAL` ở ngày thêm / ngày mua). Việc này đổi chi phí ghế theo tháng, nên cần Owner chốt.
- Nếu không sửa gốc: ghi rõ đường đúng là thêm dòng 0 ghế rồi _Mua thêm ghế_, và dựng VD-M1f theo đường đó.
- Khoản 2 nếu giữ phải loại dòng có dấu chuyển đổi, hoặc bỏ hẳn. VD-M1f phải đi qua API; MUT-M1c phải đỏ ở dữ liệu tới được.

### D-2 — Required — SPEC M1 khoản 1

**Số ghế so lúc nộp, số tiền so lúc ký, hai lúc có thể dùng hai ngày tính tiền khác nhau.** `seatsOfSelectedLines` (`purchase-invoice-pool-expectation.service.ts:230-236`) đưa `today` thật vào `billingDayOf`; ngày trả chưa tới thì lùi về mùng 1. `matchResult`, `expected_quantity` lưu lúc nộp (`purchase-invoice-submission.service.ts:134-135`) và trigger cấm sửa; tiền tính lại lúc ký (`purchase-invoice-confirmation.service.ts`, `completeConfirm`).

Kịch bản: trả tháng ngày 15. Mua thêm 2 ghế ngày 05/12. Hãng gửi hóa đơn 12 ghế ngày 12/12, IT nộp ngay: ngày tính tiền 01/12, kỳ vọng 10 ⟹ `PRICE_QUANTITY_EXCEPTION`. Finance ký ngày 16/12: tiền tính ở 15/12, khớp. Vẫn mở phiếu lệch `QUANTITY` sai, đúng lỗi mà M1 định chữa.

Đề nghị: SPEC chọn một cách và thêm VD. Phương án gọn: phép so số ghế dùng ngày trả trong tháng dịch vụ dù chưa tới; hoặc tính lại số ghế lúc ký và ghi kết quả ở hồ sơ lệch.

### D-3 — Required — SPEC M1 (thiếu), VD-M1e

**Tờ riêng nay khớp ⟹ ghi tiết kiệm thực của cả thuê bao ngay ở tờ đầu tiên.** `ConfirmationSettlementService.settle` gọi `recordRealisedSaving` khi không có lệch; `RenewalSavingsService.computePerLineSaving` cộng **mọi dòng**, ghi một lần (`isEligible` đòi `realisedSavingsRecordedAt === null`). Trước đây tờ riêng luôn lệch nên việc ghi bị hoãn tới khi đóng hồ sơ.

Kịch bản: kỳ mới có Standard và Premium, hai tờ. Finance ký tờ Premium (khớp) ⟹ ghi đủ tiết kiệm cả hai loại. Tờ Standard tới sau, sai giá, mở `SBF-11a`; `QĐ-117g` đòi hoãn khi hóa đơn kỳ mới có hồ sơ, nhưng số đã ghi và không ghi lại được.

Đề nghị: chốt lúc ghi khi hóa đơn tách: khi mọi dòng đang chạy đã có hóa đơn ký và không còn hồ sơ mở, hoặc chấp nhận "tờ đầu tiên" và ghi rõ. Thêm VD.

### D-4 — Required — SPEC M2 khoản 3; PLAN "Mua tối đa"

**Không nói ghế trống tính ở ngày nào.** PLAN giữ `freeOnPurchasedOn`: cả sổ lẫn số ghế đang giữ đều đọc ở `purchasedOn` (`shared-pool.service.ts`, `purchaseDemandOfWorkspace` → `stockOf(tx, planId, input.day)`). Nhưng từ lát này việc cấp mở **hôm nay**.

Kịch bản:
- Ngày mua 05/12 kho còn 1; 08/12 ghế đó đã cấp. Hôm nay kho 0, ba người chờ, IT ghi lần mua ngày 05/12 ⟹ 409 `STOCK_AVAILABLE` sai.
- Ngược lại: 05/12 kho 0, hôm nay có 3 ghế vừa trả ⟹ vẫn cho mua, trái `QĐ-115h`.
- `purchasedOn` thuộc kỳ vừa kết thúc trong tháng (dòng `RENEWED`): `assertLinePurchasableForPurchase` cho qua vì xét ngày mua, còn mở việc cấp hôm nay trên kỳ cũ sẽ bị `requireGrantable` / `lockSeatTarget` từ chối.

Đề nghị: ghế trống xét ở hôm nay; thêm luật "dòng phải còn phục vụ hôm nay" kèm mã lỗi; một VD mua ghi lùi ngày.

### D-5 — Required — SPEC M2 khoản 1, VD-M2h, đối với SPEC-D6-I

**Trái VD đã chốt và đang có test.** SPEC-D6-I `VD-I1f`, `VD-I1g` (cùng `MUT-I1b`, `MUT-I1c`) đòi `POST /subscription-lines/{id}/purchases` cho Request **đã có tác vụ cấp mở** trả 201. Test đang chạy: `test/integration/licensing/provisioning-pool-purchase.integration-spec.ts:157` và `:172`. SPEC M nói ca này 422.

SPEC và PLAN không nhắc hai VD, không nói bỏ hay viết lại. Coder gặp hai kỳ vọng ngược nhau ở vùng tiền và quyền.

Đề nghị: ghi rõ SPEC M thay VD-I1f, VD-I1g, MUT-I1b (vế _Mua thêm ghế_), MUT-I1c; nêu test nào viết lại thành ca gì (ý chính cần giữ: chỉ xét chỗ trống của đúng workspace). Nêu cả ca của VD-I1g: tác vụ đang mở ở kỳ cũ, kỳ mới hết ghế, từ nay IT làm gì.

### D-6 — Required — SPEC M2 khoản 2 ("ghi một lần mua")

**Kỳ sau đã ghi trước thì mỗi người sinh thêm một lần mua ở kỳ sau.** `AssignmentService.createFromRequest` → `carryToNextPeriod` → `carryOrBuy` (`licensing/assignment/assignment.service.ts:404-500`) gọi `buyForItems` cho **từng** ghế khi kỳ sau hết chỗ. Mua gộp 3 người sẽ ra 1 lần mua ở kỳ này và 3 lần mua 1 ghế ở kỳ sau, mỗi lần có nghĩa vụ hóa đơn và thông báo riêng.

Đề nghị: chốt giữ như nút _Cấp_ (ba lần mua lẻ ở kỳ sau) hay gộp; thêm VD có kỳ sau.

### D-7 — Required — SPEC M2 khoản 5

**"Áp cho cả ba cách mua" nhưng ca đổi ghế từ dòng khác gần như không dùng được, và không có VD.** `validateSwitchPurchase` (`seat-purchase-route.service.ts:343-345`) đòi dòng cũ còn ít nhất 1 ghế **trống**. Người đang đổi loại ghế vẫn giữ ghế cũ tới khi việc cấp hoàn tất.

Kịch bản: 5/5 Standard đang dùng. Lan đổi sang Premium, hãng đổi luôn ghế đó. IT mua với `replacesFromLineId` ⟹ 409 `BELOW_OCCUPANCY`. Hoàn tất cấp trước rồi mới ghi thì Request đã xong ⟹ 422. Đó đúng là ca `QĐ-115j` mô tả ("ghi cặp −1, +1").

Đề nghị: ít nhất thêm hai VD (dòng cũ còn ghế trống; ghế cũ do chính người đổi giữ) và chốt kết quả ca hai. Cũng cần VD đổi gói tại chỗ trong mua gộp thường: giao dịch vừa ghi mua vừa mở `switchSourceAssignmentId`.

### D-8 — Required — SPEC M2 khoản 2; PLAN "Việc cấp ghi `purchase`"

**Bỏ mất luật phải nêu lý do khi có ghế đang thu hồi.** Nút _Cấp_ kèm mua ném `PurchaseReasonRequiredError` khi `inRevocation > 0` mà không có lý do (`shared-pool.policy.ts:44-45`, `BR-MF1-09b`; test `provisioning-pool-purchase.integration-spec.ts:230`). PLAN ghi cứng `reason: null`, thân gửi không có ô lý do. SPEC lại nói "giống hệt khi IT bấm _Cấp_ kèm mua một ghế".

Đề nghị: thêm ô lý do và cùng phép kiểm, hoặc ghi rõ mua gộp được miễn kèm lý do.

### D-9 — Required — SPEC M4, phiếu chưa có người được giao

**Hàm dùng chung chặt hơn luật SPEC viết.** `assertActingItAdmin` (`saas-issue-handling.service.ts:212`) ném `NOT_IN_CHARGE` ngay khi `assignedItAdminEmployeeId === null`, trước khi xét phòng. SPEC nói IT đang phụ trách phòng thì nhắn được.

Kịch bản: Lan gửi phiếu lúc phòng chưa có IT. Hà được chỉ định phụ trách phòng. Từ đó tới lượt quét giao phiếu (mỗi giờ, `saas-issue-sweep.service.ts`), Hà nhắn bị 403 dù đang phụ trách; hôm nay nhắn được.

Đề nghị: SPEC chốt ca này (chấp nhận chờ quét, hoặc nhắn không cần phiếu đã giao) và thêm VD.

### D-10 — Required — SPEC M2 "Kết quả giống hệt", hợp đồng API

**Mất cảnh báo của nút _Cấp_.** `ProvisioningGrantService.grant` trả `warnings` (`SAME_PLAN_OTHER_WORKSPACE`, `DEPARTMENT_WITHOUT_IT_ADMIN`) và `otherWorkspaces`. Câu trả lời mới chỉ có `tasks: [{ requestId, beneficiaryEmployeeId, taskId }]`. Mua cho người đã có cùng gói ở workspace khác sẽ qua im lặng.

Đề nghị: thêm `warnings`, `otherWorkspaces` theo từng người, hoặc ghi rõ là bỏ và vì sao.

### D-11 — Nit — SPEC M2 khoản 3

- Người chờ đếm toàn công ty, ghế trống theo workspace: hai IT mua cùng lúc ở hai workspace không khóa chung kỳ nào, mỗi bên còn thấy người của bên kia đang chờ, nên có thể cùng qua phép kiểm. Dư tối đa số ghế nhỏ; nên ghi là chấp nhận.
- Điều kiện `WAITING` của `GrantQueueRepo` gồm cả Request tài khoản dịch vụ chưa qua bước IT xác nhận (`boundary_state` `PENDING`/`REJECTED`), là người chưa cấp được. Nói rõ có đếm hay không.

### D-12 — Nit — SPEC M5

- Người giữ máy mà tài khoản bị khóa: `NotificationsApi.notifyInApp` ghi theo nhân viên, không cần tài khoản ("the notice outlives the account"), nên không lỗi. SPEC nên nói một câu là vẫn ghi.
- Người có máy cài bộ thu thập nhưng **chưa từng xác nhận**: câu "máy tạm ngừng nhận số liệu" không đúng, vì máy chưa bao giờ được nhận.

---

## Vai 2. egm-codebase-details

### C-1 — Required — PLAN M1, "Thêm `PurchaseInvoicePoolExpectationService.periodBillingOf`"

Lớp này không tồn tại. Tệp `pool-expectation/purchase-invoice-pool-expectation.service.ts:45` khai `PurchaseInvoicePoolService`. Sửa tên.

### C-2 — Required — PLAN M1, "Nơi phải sửa theo" thiếu `validateExchange`

`purchase-invoice-plan.service.ts:83-104`: chữ ký `Pick<…, 'unitPriceOriginal' | …>`, dòng 97 đọc `form.unitPriceOriginal.currency.toUpperCase()`. `preview` và `keep` đều gọi hàm này.

Kịch bản VD-M1i: bỏ trống đơn giá, có khối quy đổi USD ⟹ `TypeError`, 500 (hoặc không biên dịch được, và coder tự đoán luật).

Đề nghị: ghi rõ khi trống thì không so hai đồng tiền, vẫn từ chối khối quy đổi `VND`; liệt kê cả `moneyOf` (dòng 375-376) và `plan()`.

### C-3 — Required — PLAN M1, thiếu bên nhận hồ sơ lệch ở module `usage`

`InvoiceDiscrepancyReferral.unitPrice.invoice` khai không `null` (`requests/public/requests.extension-points.ts:72-75`). Bên nhận: `usage/vendor-account-review/vendor-account-intake.service.ts:114-116` gọi `priceText(…)` → `formatAmount(price.amountMinor, …)`; `vendor-account-discrepancy.policy.ts:46-52` ghép câu `"<số> at <giá>"`. Bảng của PLAN chỉ có `requests/` và `ai-assist/`.

Kịch bản: hóa đơn nhiều giá, trống đơn giá, lệch tiền; Finance đóng hồ sơ với kết quả chuyển sang rà tài khoản ⟹ lỗi trong cùng giao dịch, không đóng được hồ sơ.

Đề nghị: thêm ba tệp trên, chốt câu chữ khi không có đơn giá, thêm VD đóng hồ sơ.

### C-4 — Required — PLAN M2, tầng 3c nằm giữa `claim`

PLAN ghi thứ tự 1 → 2 → **3c** → 4, nhưng `claim` gói cả "Tầng 1 → 4", và luồng `SeatPurchaseRouteService` không có bước gắn tệp bằng chứng. Hôm nay `attachEvidence` chạy sau khóa kỳ và dòng (`seat-purchase-route.service.ts:87`, `:239`). Theo chữ ký đã cho, coder chỉ có thể gắn tệp trước `claim` (trước tầng 1) hoặc sau `claim` (sau tầng 4); cả hai sai bảng khóa (`docs/rules/database-business.md`, hàng 3c: "trước tầng 4").

Đề nghị: tách `claim` thành hai hàm (khóa người và kiểm quyền; nhận Request), hoặc truyền bước gắn tệp vào. Viết lại luồng có đủ bước này.

### C-5 — Required — PLAN M1, thiếu nơi khai mã lỗi mới

`UNIT_PRICE_REQUIRED` phải vào kiểu `PurchaseInvoiceRefusal` (`purchase-invoice.errors.ts`), bảng `STATUS: Record<PurchaseInvoiceRefusal, …>` (`purchase-invoice.http-errors.ts:12`), ví dụ OpenAPI của **ba** route thuê bao (xem trước, nộp, nộp lại), và câu vi/en ở `src/app/messages/requests-spend.messages.ts`. PLAN không nêu tệp nào, trong khi M3 có nêu.

### C-6 — Nit — PLAN "Trần gate"

- Gate `max-lines` là 500 dòng **không tính dòng trống và chú thích** (`eslint.config.mjs:54`). Số PLAN ghi là dòng thô. Đếm gần đúng theo cách của gate: writer ~450, plan service ~468, shared-pool ~453; còn chỗ ít, không phải đã vượt.
- `test/gates/module-layout.gate-spec.ts:26`: tối đa **25 tệp trực tiếp** mỗi thư mục, tính cả spec. `requests/purchase-invoice/` và `licensing/saas-issue/` đang **đúng 25**: không thêm được tệp nào ở gốc hai thư mục. `provisioning/tasks/` 20, còn 5. PLAN nên ghi các số này thay cho "35 mục".

### C-7 — Nit — PLAN M2, tầng 2

"1 nhân viên → 2 phòng": `requireActingItAdmin` (`provisioning-task-frame.service.ts:146`) chỉ đọc, không khóa `departments`. Nút _Cấp_ cũng không khóa tầng 2. Bỏ "2 phòng" để coder không thêm khóa mới.

### C-8 — Nit — PLAN M1, "Đọc sổ một lần"

`factsOf` hiện đọc sổ hai lần, qua `subscriptionSource` (dòng 100) và `ceilingPartsOf` (dòng 118), đều gọi `seatsOfSelectedLines`. Thêm `periodBillingOf` là lần ba. Muốn "một lần" thì phải đổi chữ ký hai hàm kia để nhận kết quả đã đọc; PLAN chưa nói.

---

## Vai 3. egm-implementation-readiness

### R-1 — Required — PLAN M2, `plan()` ném lỗi trước khi `claim` kịp gom

`ProvisioningGrantPlanner.plan` ném `GrantRequestRefusedError` ngay ở mục đầu tiên không cấp được (`NOT_APPROVED`, `ENDED`, `NOT_FOUND`), và `ProvisioningAccountIdentifierRequiredError` cho tài khoản dịch vụ (`chooseServiceIdentifier`). PLAN chỉ nói `claim` gom thành `SeatPurchaseItemNotPendingError`.

Hệ quả:
- VD-M2f và VD-M2h dừng ở `plan`, trả lỗi khác hoặc 500, không "nêu đúng người đó".
- `plan` chạy trước kiểm quyền: IT phòng khác nhận 422 về trạng thái Request thay vì 403 kèm danh sách như hôm nay (`authorizeItems` chạy đầu tiên).

Đề nghị: ghi rõ thứ tự (quyền → gom lỗi `plan` của mọi mục → `claim` gom tiếp) và mục nào map sang `ITEM_NOT_PENDING`, kể cả sai gói và `claimMatchesAnswer` sai.

### R-2 — Required — SPEC M2, PLAN M2: lỗi của luồng cấp chưa có mã ở API mua ghế

`SeatPurchasesController` chỉ map qua `toSeatPurchaseApiException` (`catalog/subscription-line/purchase/seat-purchase.http-errors.ts:23-70`). Từ nay các lỗi sau thoát ra ở route này và thành 500:
- `ProvisioningBeneficiaryDepartedError`, `ProvisioningContractEndedError`, `ProvisioningBeneficiaryNotStartedError`;
- `AssignmentConflictError` (`OVERLAP`, `IDENTIFIER_IN_USE`, `SEAT_CAPACITY`);
- `ProvisioningSwitchSameSubscriptionError`, `ProvisioningSwitchSourceBusyError`;
- `ProvisioningSubscriptionError` (`NOT_GRANTABLE`, `NEXT_PERIOD_SEATS`), `SeatTargetNotFoundError`, `SeatQuantityUnknownError`.

Kịch bản: mua cho ba người, một người đã giữ ghế cùng thuê bao ⟹ 500, IT không biết là ai.

Đề nghị: bảng lỗi → mã → chi tiết người; nối `toProvisioningApiException` vào controller; bổ sung OpenAPI; một VD cho người bị chặn nghỉ việc và một cho `OVERLAP`.

### R-3 — Required — VD-M1d vế hai

"Gửi lại, bỏ trống đơn giá ⟹ 422 `UNIT_PRICE_REQUIRED`" không đạt được. Hóa đơn thứ nhất đã nộp cho cùng tháng nên `validateLineSelection` ném `LINE_ALREADY_INVOICED` trong `factsOf` (`purchase-invoice-subscription-link.service.ts:95-97`, `:216-222`), trước chỗ PLAN đặt phép kiểm đơn giá ("sau khi có `facts`"). MUT-M1d vì vậy cũng không chứng minh được gì.

Đề nghị: gửi bản trống trước, hoặc dùng tháng khác.

### R-4 — Required — Bảng VD: ngày cố định và hai đồng hồ

- Mua ghế chỉ ghi được trong tháng đang mở (`assertPurchaseDateWithinBounds` → `assertManualEffectiveOn`). "Mua thêm ngày 10/11, hóa đơn tháng 12" cần giả ngày 10/11 rồi đổi ngày.
- `pretendBusinessToday` chỉ thay `OrganizationContextService.businessToday`. `seatsOfSelectedLines` lại đọc `businessDateAt(new Date(), …)` (dòng 235), tức **đồng hồ thật**. Test giả ngày mà ngày tính tiền vẫn theo ngày chạy CI.
- Ngày cứng của 2026 lặp lại đúng loại lỗi #141 (CI đỏ khi sang 2027).

Đề nghị: PLAN nêu cách dựng ngày (tương đối theo `dayOfTestYear`), và có đổi dòng 235 sang `organizationReads.businessToday` hay không.

### R-5 — Required — PLAN M2, "VD-M2j theo khuôn `seat-purchase-concurrency`"

Khuôn này dùng `RevocationHarness` với cổng Request giả (`h.gate.grantable`), chèn Request `EXECUTING` và tác vụ `QUEUED` bằng SQL (dòng 68-111). Đó là trạng thái mà SPEC M từ chối. Với cổng giả, `claimForGrant` và `countAwaitingGrant` không chạm bảng thật, nên test không chứng minh thứ tự khóa Request và đếm người chờ.

Đề nghị: VD-M2a → M2j dùng cổng thật (`h.realGrantable` đã có ở `provisioning-pool-purchase.integration-spec.ts`). Ghi việc viết lại test cũ này, và thêm `countAwaitingGrant` / bỏ `checkSeatPurchaseItems` ở `test/support/grant-gate-stand-in.ts`.

### R-6 — Required — PLAN M4, hai chỗ để coder tự chọn

- `SaasIssueService` đang đủ 8 tham số và **vẫn cần** `IdentityAccessApi` (`resolveDepartmentAssignee`, `notifyAwaiting` → `findUsableSuperAdminEmployeeId`). Thêm lớp mới là 9, vượt `max-params`. "Gom phụ thuộc" không nói gom cái nào. Chốt tên lớp và hàm, vd chuyển việc tìm người nhận và người làm được cho phòng vào `SaasIssueActingService`.
- Hàm trả `{ bySubstitute, onBehalfOf }` nhưng PLAN không nói tin nhắn có ghi không. Hôm nay `insertEntry` ghi `onBehalfOfEmployeeId: null` và audit không có `bySubstitute`; các lệnh xử lý khác đều ghi. Chốt và thêm vào VD-M4 ca người làm thay.

### R-7 — Required — PLAN M1, `periodBillingOf` và `billingSeatsOf` còn nhiều cách hiểu

- **Thuê bao `K2` không có dòng nào:** SPEC khoản 1 cho tổng 0; mã hôm nay lùi về cột của kỳ (`subscriptionLinesSource` dòng 300, `ceilingPartsOf` dòng 212). Phải ghi: giữ `period.purchasedQuantity`.
- **`singlePrice` khi không có dòng, và với `K1`/`K4`:** phải là đúng, nếu không `expectedUnitPrice` thành `null` và mất phép so đơn giá.
- **Dòng `ledgerOpenedOn = null`** cạnh dòng đã mở sổ: SPEC chỉ nói "sổ mở **sau**". Tính 0 hay tổng ghế?
- **Hai dòng cùng chưa mở sổ:** "giữ cách tính cũ" cho mỗi dòng bằng tổng ghế, nên số ghế kỳ vọng mới thành gấp đôi, trong khi hôm nay đúng.
- **`unitPriceOptional`** của hóa đơn mua thêm ghế và nộp lại: ghi rõ luôn `false`, kể cả thuê bao nhiều giá.

### R-8 — Required — PLAN M2, phần tách writer chưa đủ để làm một cách

- "Tách các bước dùng chung ra hàm hoặc lớp" là phần khó nhất nhưng không có tên lớp, chữ ký, hay bước nào nằm ở đâu. `resolveInPlaceAndE3`, `lockGrantTarget`, `createGrantAssignment`, `holderOf`, `endOfSeat`, `k1GrantFields` đều là hàm riêng tư của `ProvisioningGrantWriter`.
- `ProvisioningGrantBatchService` cần planner, holders, gate, replacements, assignments, catalog, `grantTasks`, `sharedPool`, và `seatLedger` cho `existingTopUpItems`: 9 phụ thuộc, vượt 8.
- `SeatPurchaseRouteService` đang đủ 8; thêm lớp mới thì phải nói bỏ `ProvisioningTaskRepo` và `ProvisioningTaskFrame`.
- Chưa nói kiểm E3 (`assertNoInPlaceSwitchConflict`, `assertNoPendingInPlaceConflict`) chạy **sau** khi đã ghi mua thay vì trước như nút _Cấp_; cần câu xác nhận là chấp nhận vì cả giao dịch hoàn tác.
- Chưa nói dùng `today` nào khi `plan()` chạy trước nửa đêm và giao dịch chạy sau.

### R-9 — Required — Bảng VD/MUT thiếu ca rủi ro

| Thiếu | Vì sao cần |
| --- | --- |
| Hóa đơn **mua thêm ghế** trên thuê bao nhiều giá, có giá gốc | Khoản 5 nói áp cả ca này; không VD, không MUT nào chạm |
| Thuê bao `seatCounting = MEMBERS` | Số kỳ vọng đổi từ cột sang sổ thành viên |
| Trả quý hoặc năm; ngày trả giữa tháng | Mọi VD đều trả tháng, không nói ngày trả |
| Kỳ mới sau gia hạn; hãng xuất hóa đơn sau (`foldedPurchases`) | Nơi ghế và tiền tính theo hai nguồn |
| Hóa đơn bị trả lại rồi nộp lại sau khi sửa mã | Khoản 9 không có VD |
| Đơn giá trống với loại hóa đơn khác, ở mức `CHECK` của DB | Migration mới không có test nào ghi tên |
| Mua gộp có người làm thay IT; người chưa xếp phòng | Bỏ `taskId` là bỏ luôn đường của người chưa xếp phòng (`requireActingItAdmin` dòng 167); cần ghi là 403 có chủ đích |
| MUT cho Tú đã dừng thu; MUT cho thứ tự khóa | MUT-M5 không có vế bỏ lọc `collection_stopped_at` |

### R-10 — Required — PLAN không có bước soát seed demo

Seed mua thêm ghế qua nút _Cấp_ (`src/cli/seed/steps/request-actions.ts:281`), làm sổ tăng; còn hóa đơn demo lấy số ghế từ fixture (`demo-documents.steps.ts`, `demo-invoice-period.steps.ts:105` `purchasedQuantityOf`). Sau M1, hóa đơn demo nào của thuê bao đã mua thêm sẽ đổi từ khớp sang lệch, hoặc ngược lại. Chưa xác định được số hóa đơn đổi.

Đề nghị: thêm bước chạy seed, so danh sách phiếu lệch trước và sau, sửa fixture. Cân nhắc cho hóa đơn demo nhiều giá bỏ trống đơn giá (hiện `multiLineBreakdown` gửi giá của dòng đầu).

### R-11 — Nit — PLAN M5

Chưa có câu vi/en. Mẫu chữ có sẵn nhánh theo tham số (`by` / `cases`, `inbox-notification-text.policy.ts`); nên chỉ định dùng nó. Nếu coder dùng nhóm tùy chọn `[…]` thì `false` vẫn được coi là có giá trị (`hasGroupValue`), câu "cần xác nhận lại" sẽ hiện ở cả hai ca và VD-M5b đỏ khó hiểu.

### R-12 — Nit — PLAN M1 khoản 6

`replay.sh`, `tune/`, `tune-2/` nằm ở `.dev/` trên máy Owner, không có trong repo. Ghi đường dẫn đủ và mã băm bộ công cụ, hoặc trỏ sang `PLAN-G4-FIX.md:92`.

---

## Đã kiểm, đúng

**M1**
- Số kỳ vọng hiện lấy từ `period.purchasedQuantity` (`purchase-invoice-subscription-link.service.ts:101`); số tiền đã tính theo sổ từng dòng.
- `seatsOfSelectedLines` lùi về `period.purchasedQuantity ?? 0`; chỉ hai nơi gọi (`ceilingPartsOf`, `subscriptionLinesSource`), nên trần "vượt" nhận cùng số ghế.
- Ràng buộc `purchase_invoices_original_price_check` là `> 0`, cho qua `NULL`. `purchase_invoices_expected_check` nhận 0.
- `purchase_invoices_guard` bản mới nhất (`20261203000200_w3_license_lots`) so cả hàng bằng `IS DISTINCT FROM`: không cần viết lại hàm.
- `RECONCILIATION` `entered` đang không nhận `null`; `differs` sẽ lỗi khi `entered` là `null`, đúng như PLAN lo.
- `resolveSubscriptionD2` trả `{ mixed: true }` khi khác đơn giá; `resolveQtyAndPriceCells` đưa cả hai ô vào `missing`.
- `computeSeatsOnDays` còn dùng cho chi phí ghế (`SeatMonthService`, kho dùng chung), cảnh báo ở "Chỗ dễ sai" 1 là đúng.
- Số tiền các VD-M1a, b, c, e, f, g tính đúng. MUT-M1, MUT-M1b, MUT-M1e đỏ ở VD đã ghi (trừ phần VD-M1d nêu ở R-3).

**M2**
- `verifyPendingItems` đòi tác vụ mở; `verifyStock` chỉ đếm tác vụ mở; `purchaseSingleLine` khóa kỳ và dòng trước tiên.
- `findOpenGrantTasksForItems`, `checkSeatPurchaseItems`, `purchaseDemandOfWorkspace` chỉ có `SeatPurchaseRouteService` gọi (ngoài test và stand-in): xóa được sau khi chuyển.
- Gọi lặp `ProvisioningGrantWriter.write` đúng là quay lại tầng 1 khi đang giữ tầng 8.
- `claimForGrant` khóa Request rồi dòng của nhóm, chuyển trạng thái trong cùng giao dịch, nên người trong lần mua không còn `WAITING` khi đếm sau đó.
- Luật "còn chờ ≥ ghế trống" tương đương "n ≤ chờ − trống" của `QĐ-115h`. VD-M2c, VD-M2i tính đúng; MUT-M2b đỏ ở VD-M2c.
- `lockForwardPeriods`, `ForwardPeriodsMovedError`, `retryOnceOnDeadlock` có thật và dùng như PLAN tả.
- Chỉ mục `seat_changes_grant_item_key` chặn hai dòng `TOP_UP` nguồn `GRANT` cho cùng cặp (Request, người).

**M3, M4, M5**
- `assertCreatable` thiếu chiều `purpose` khác `REQUEST`; `license_lots_request_check` là nguồn lỗi 500. Phép kiểm chạy trước khi ghi (`assertFits`).
- `addMessage` chỉ xét vai `IT_ADMIN`; `SaasIssueService` đủ 8 tham số; mã `SAAS_ISSUE.NOT_IN_CHARGE` đã có; `SaasIssueEvidenceReadListener` gọi hàm ở `SaasIssueHandlingService`. Người báo tự là IT vẫn được coi là `REPORTER`.
- `NoticeService.publish` không gửi thông báo; `clearAcknowledgements` khóa mọi lần giữ máy đang mở theo id; các cột `ended_at`, `collector_installed`, `collection_stopped_at` đúng tên.
- Commit `f972911db` thêm `COLLECTOR_DATA_CORRECTED` ở đúng năm nơi PLAN liệt kê, cộng `notifications.types.ts`. Đích `myDeviceList` có thật. `FR-10.4`, `US-09-03` AC-3, AC-8 khớp M5.

## Chưa kiểm được

- Bảng "Chạy thật trên `dev` 29/12": không chạy lại. Riêng ca "loại ghế thêm sau" xem D-1.
- Hành vi khóa thật của mua gộp chạy song song, và `40P01`.
- Hóa đơn seed nào đổi kết quả sau M1 (R-10).
- AI Gói 4 chưa có trong `int/d6`: phần khoản 6 chỉ đối chiếu mã prefill hiện tại, chưa đối chiếu `invoice-repair.policy`.
- Phần R2 của Neon chưa vào đủ; số dòng có thể lệch lúc coder bắt đầu.
- Phạm vi FE đang gọi `items[].taskId` hay không.
