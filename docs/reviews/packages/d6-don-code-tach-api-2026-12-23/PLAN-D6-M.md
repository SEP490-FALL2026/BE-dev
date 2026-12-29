# PLAN Đợt 6 lát M

- **Bản:** 1.1 (29/12/2026), theo [SPEC-D6-M](SPEC-D6-M.md) 1.1. Bản 1.0 readiness **Đạt**; 1.1 thêm phần báo lời nhắn ở M4. Tên tệp, số dòng ở `origin/int/d6` `da12508d5`; coder soát lại lúc bắt đầu.
- **Nhánh:** `feat/d6-m-business-fixes`, tách từ `origin/int/d6` sau [PLAN-D6](PLAN-D6.md) mục 1c. Gộp vào `int/d6` **hai lần**, mỗi lần khi CI xanh đúng SHA: sau M1 (lát H2 chờ mốc này) và sau M2. Mỗi mục một commit trở lên.
- **Thứ tự:** M3, M4, M5 → M1 (gồm khoản 6, commit riêng) → M2.
- **Va chạm:** M1 sửa `purchase-invoice-line-overlap.integration-spec.ts`, tệp R2 cũng sửa. M2 chạm vùng lát A của Bảo (`licensing/provisioning/`): gộp `int/d6` mới nhất trước khi bắt đầu M2.

Đường dẫn tính từ `src/modules/`.

**Trần gate:** 500 dòng không tính dòng trống và chú thích; 25 tệp trực tiếp mỗi thư mục, tính cả spec; 8 tham số khởi tạo. Đang **đúng 25 tệp**: `requests/purchase-invoice/`, `licensing/saas-issue/` ⟹ tệp mới vào thư mục con. `provisioning-grant-writer.service.ts`, `purchase-invoice-plan.service.ts`, `shared-pool.service.ts` còn khoảng 30 đến 50 dòng. Đang đủ 8 tham số: `ProvisioningGrantWriter`, `SeatPurchaseRouteService`, `SaasIssueService`, `SaasIssueHandlingService`.

**Ngày trong test:** không ghi cứng năm (lỗi #141). Dùng `dayOfTestYear`; cần ghi mua ở tháng trước thì `pretendBusinessToday` về tháng đó rồi đổi lại, vì chỉ ghi được trong tháng còn mở.

## M3 — lô khóa

- `catalog/license-lot/license-lot.policy.ts` `assertCreatable`: `purpose !== 'REQUEST' && input.requestId` ⟹ `LicenseLotRequestNotAllowedError` (mới, `license-lot.errors.ts`).
- `license-lot.http-errors.ts`: 422 `LICENSE_LOT.REQUEST_NOT_ALLOWED`, ví dụ OpenAPI, câu vi/en ở danh mục thông điệp.
- [ ] VD-M3 ở unit của policy, http và integration.

## M4 — nhắn trong phiếu báo lỗi

`licensing/saas-issue/acting/saas-issue-acting.service.ts` (mới), chỉ nhận `OrganizationReadApi`, `IdentityAccessApi`:

```ts
/** Đang phụ trách hoặc làm thay phòng của người báo. Ném SaasIssueError('NOT_IN_CHARGE'). Không xét phiếu đã giao hay chưa. */
requireActing(tx: DbTx | undefined, actor: AuthenticatedPrincipal, issue: SaasIssueRecord, today: BusinessDate): Promise<{ bySubstitute: boolean; onBehalfOf: string | null }>;
/** Thân của resolveDepartmentAssignee đang ở saas-issue.service.ts. */
assigneeOf(tx: DbTx, reporterEmployeeId: string, today: BusinessDate): Promise<{ departmentId: string | null; assignee: { employeeId: string; byFallback: boolean } | null }>;
superAdminId(tx: DbTx): Promise<string | null>;
/** SPEC M4 khoản 3: substitute !== null && substitute !== issue.reporterEmployeeId ? substitute : (inCharge ?? substitute ?? issue.assignedItAdminEmployeeId).
 * Kết quả có thể là chính người báo; bước gửi bỏ qua theo khoản 4, không trả null ở đây (MUT-M4e).
 * Đọc thẳng `itAdminsActingFor`, vì `assigneeOf` không trả `inCharge` khi có người làm thay. */
itSideOf(tx: DbTx, issue: SaasIssueRecord, today: BusinessDate): Promise<string | null>;
```

- `SaasIssueService` thay `IdentityAccessApi` bằng lớp này, vẫn 8 tham số. `SaasIssueHandlingService.assertActingItAdmin` giữ tên và phép kiểm _phiếu đã giao_ của nó, phần còn lại gọi `requireActing`; lớp này cũng thay `IdentityAccessApi` bằng lớp mới, vẫn 8 tham số; hành vi các lệnh xử lý **không đổi**. `SaasIssueSweepService` gọi `assigneeOf`.
- `addMessage`: vai IT Admin ⟹ `requireActing` ngay sau khi khóa phiếu. Dòng nhắn ghi `onBehalfOfEmployeeId`, audit thêm `bySubstitute` khi làm thay.
- OpenAPI `saasIssueAddMessage`: thêm 403 `SAAS_ISSUE.NOT_IN_CHARGE`, sửa câu _The reporter or an IT Admin_.
- **Báo lời nhắn.** `SaasIssueNotifier` thêm:

  ```ts
  messageAdded(tx: DbTx, issue: SaasIssueRecord, entry: EntryRecord, recipientEmployeeId: string | null, actorEmployeeId: string): Promise<void>;
  ```

  Bỏ qua khi người nhận trống hoặc là người nhắn. `params`: `issueId`, `issueCode`, `authorRole`. `eventKey`: `SAAS_ISSUE_MESSAGE_ADDED:<entry.id>`.
- `addMessage`: `!resumes` ⟹ `messageAdded`; `resumes` ⟹ giữ `stateChanged`. Người nhận tính một lần: vai `REPORTER` ⟹ `itSideOf`, vai `IT_ADMIN` ⟹ người báo; audit `notifyEmployeeId` (cả hai sự kiện) dùng đúng giá trị này. `reopen` làm như vậy.
- Chữ ký mới: `stateChanged(tx, issue, entry, trigger, recipientEmployeeId: string | null, actorEmployeeId)`. Người nhận do nơi gọi truyền, không tự suy từ `trigger`; lệnh của IT truyền người báo.
- Đăng ký `SaasIssueActingService` ở `licensing.module.ts`. `SaasIssueSweepService` vẫn giữ `IdentityAccessApi` cho `resolveOverdueRecipients`, thêm lớp mới là vừa đủ 8 tham số. Bốn spec dựng tay các lớp này phải sửa constructor: `saas-issue.service.spec.ts`, `saas-issue-handling.service.spec.ts`, `saas-issue-sweep.service.spec.ts`, `saas-issue.repo.spec.ts`.
- Mã `SAAS_ISSUE_MESSAGE_ADDED` là chữ, không cần migration. Khai ở `notifications.types.ts`, `inbox.policy.ts` (`PARAM_KEYS_BY_CODE`), `notification-texts-ops.types.ts` (`by: 'authorRole'`, cả `vi` và `en`), và `notification-text.domains.spec.ts` (`'SAAS_ISSUE_MESSAGE_ADDED.authorRole'`: `REPORTER`, `IT_ADMIN`; thiếu thì ca _has a domain for every variant_ đỏ). Thêm ca vào `notification-text.saas-ops.spec.ts`, `notification-target.policy.spec.ts`. Đích đi theo subject `SAAS_ISSUE` ⟹ `saasIssueGet`, không thêm dòng ở `notification-target.policy.ts`. Cập nhật README của `licensing`, `notifications` và mô tả OpenAPI `saasIssueAddMessage`, `saasIssueReopen` (nay ghi _the IT Admin it was given to_).
- Thư mục `saas-issue/` đang đúng 25 tệp ⟹ không thêm tệp ở gốc; test mới viết vào `saas-issue-notifications.integration-spec.ts`.
- Test cũ `does not tell of a message that changes no state…` khóa hành vi trái SPEC mới: đổi tên và kỳ vọng, ghi `SPEC M4: không báo ⟹ báo bên kia`. Phần IT tự xử lý phiếu của mình trong test đó giữ nguyên.
- [ ] VD-M4 → VD-M4j, MUT-M4 → MUT-M4f. Test cũ nhắn bằng IT không phụ trách thì sửa dữ liệu, ghi lý do.

## M5 — thông báo theo dõi

- Mã `MONITORING_NOTICE_PUBLISHED`, khai đủ năm nơi như `COLLECTOR_DATA_CORRECTED` ở commit `f972911db`: `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `notification-labels.types.ts`, `notification-texts-ops.types.ts`. Mã là chữ, không cần migration. Khai thêm `'MONITORING_NOTICE_PUBLISHED.requiresReacknowledgement'` ở `notification-text.domains.spec.ts`.
- Hai câu ở SPEC chọn bằng **nhánh theo tham số** của `inbox-notification-text.policy.ts` (`by` / `cases`) trên `requiresReacknowledgement`. Không dùng nhóm tùy chọn `[…]`: ở đó `false` vẫn tính là có giá trị.
- `devices/notice/notice-publication-notifier.service.ts` (mới), gọi trong giao dịch của `NoticeService.publish`:

```ts
tellHolders(tx: DbTx, input: { organizationId: string; noticeId: string; versionNumber: number; requiresReacknowledgement: boolean }): Promise<number>;
```

- `NoticeRepo.collectedHolderIds(tx, organizationId): Promise<string[]>`: `ended_at IS NULL AND collector_installed AND collection_stopped_at IS NULL`, `DISTINCT holder_employee_id`, xếp theo mã.
- `eventKey`: `MONITORING_NOTICE_PUBLISHED:<noticeId>:<employeeId>`. Đích: `myDeviceList`.
- [ ] VD-M5, VD-M5b, MUT-M5.

## M1 — hóa đơn thuê bao

**Migration `purchase_invoice_unit_price_optional`** (skill `create-migration`), mốc lớn hơn mọi migration ở `int/d6`:

- `unit_price_original_minor` bỏ `NOT NULL`; đồng tiền giữ `NOT NULL`. `purchase_invoices_original_price_check` (`> 0`) không đổi.
- `CHECK` mới: trống chỉ khi `link_kind = 'SUBSCRIPTION' AND seat_purchase_id IS NULL`.
- Hàm chặn sửa đã so cả hàng bằng `IS DISTINCT FROM`: không viết lại.

**Ngày thanh toán** (`pool-expectation/purchase-invoice-pool-expectation.policy.ts`): `billingDayOf` bỏ điều kiện `paymentDate <= today` và bỏ tham số `today`. Hàm chỉ có một nơi gọi, `seatsOfSelectedLines`, đang đọc đồng hồ thật. Sửa `purchase-invoice-pool-billing-day.policy.spec.ts`: ca _payment is still future_ thành `2026-11-15`; ca _future payment keeps start-date clamp_ thành `2026-11-15`; bỏ `today` khỏi mọi ca; ghi `D29-11`. Hóa đơn mẫu `W9-INV-11`, `12`, `13` có ngày thanh toán ở tương lai: kết quả phải như trước, với ngày gốc 07/12, 15/12, 28/12.

**Số ghế** (`PurchaseInvoicePoolService`, tệp `pool-expectation/purchase-invoice-pool-expectation.service.ts`):

```ts
// pool-expectation/subscription-billing.policy.ts (mới, thuần)
/** ledgerOpen: `ledgerOpenedOn` khác null và <= ngày thanh toán. */
export interface BillingLine { lineId: string; seats: number; monthlyUnitPriceMinor: bigint; ledgerOpen: boolean }
export interface PeriodBilling { expectedQuantity: number | null; unitPriceOptional: boolean; comparesOriginalPrice: boolean }
/** `selected`: dòng được chọn; `live`: mọi dòng chưa bị gỡ của thuê bao. */
export function periodBillingOf(selected: readonly BillingLine[], live: readonly { monthlyUnitPriceMinor: bigint }[], periodQuantity: number | null): PeriodBilling;

// PurchaseInvoicePoolService: gộp ba lần đọc sổ của factsOf thành một
readSubscriptionBilling(input: { subscriptionId; period; serviceMonth; seatPurchaseId; subscriptionLineIds; tx? }): Promise<{ billing: PeriodBilling; source: PoolInvoiceExpectationSource | null; ceilingParts: CeilingPart[] }>;
```

| Ca | `expectedQuantity` | `unitPriceOptional` | `comparesOriginalPrice` |
| --- | --- | --- | --- |
| `selected` rỗng | `periodQuantity` | sai | đúng |
| Có dòng được chọn mà `ledgerOpen` sai, `live` có một dòng | `periodQuantity` | sai | đúng |
| Có dòng được chọn mà `ledgerOpen` sai, `live` có nhiều dòng | `null` | có từ hai giá khác nhau trong `selected` | mọi dòng `live` cùng giá |
| Còn lại | tổng `seats` | có từ hai giá khác nhau trong các dòng `seats > 0` | mọi dòng `live` cùng giá |

`readSubscriptionBilling` tự trả các ca không qua hàm trên:

- `K1`, `K4`: `periodQuantity`, sai, đúng.
- Hóa đơn mua thêm ghế: số ghế của lần mua, sai, _mọi dòng `live` cùng giá_.
- Hàng thứ ba của bảng: `source` là `{ kind: 'SUBSCRIPTION', billingCycle, purchasedQuantity: null, monthlyPriceMinor: null }`, `ceilingParts` rỗng, để không so tiền và không gắn cờ _vượt_. Hôm nay `seatsOfSelectedLines` lấy cột của kỳ cho **từng** dòng nên cộng lặp.

- `purchase-invoice-subscription-link.service.ts` `factsOf` dùng hàm này; `expectedUnitPrice = null` khi `comparesOriginalPrice` sai; `LinkFacts` thêm `unitPriceOptional`. Đường kiểm lại lúc ký và phiếu đối chiếu (`subscriptionPoolExpectation`) giữ chữ ký, nhưng đọc số ghế qua **cùng một hàm** (`seatsOfSelectedLines` đã sửa): cùng ngày thanh toán. `source` cũng dựng ở một chỗ: ca nhiều dòng chưa mở sổ trả số lượng, giá `null` ở cả đường ký, không rơi về cột của kỳ qua `wholeSubscriptionSource`. Sửa một đường thì lúc nộp khớp mà lúc ký lại mở phiếu lệch (VD-M1s, VD-M1j).

**Đơn giá trống:** `unitPriceOriginal` thành `OriginalPrice | null` ở `PurchaseInvoiceFormInput` (tùy chọn), `PurchaseInvoiceMoney`, `PurchaseInvoiceMatchInput`, `KeptPurchaseInvoiceFigures`; `matchPurchaseInvoice` bỏ qua vế đơn giá khi trống. `PurchaseInvoiceMoney` thêm `invoiceCurrency: string`. Kiểm ở `plan()` ngay sau `factsOf`: thiếu mà `unitPriceOptional` sai ⟹ `UNIT_PRICE_REQUIRED`; đường nộp lại đi qua cùng chỗ này, với mọi loại hóa đơn.

**Nơi phải sửa theo** (tìm lại bằng `git grep -n unitPriceOriginal`):

| Tệp | Việc |
| --- | --- |
| `requests/purchase-invoice/purchase-invoice.dto.ts`, `submission/purchase-invoice-submission.dto.ts` | tùy chọn ở thuê bao (xem trước, nộp) và nộp lại; bắt buộc ở ba loại kia; câu trả lời `nullable` |
| `purchase-invoice-plan.service.ts` | `moneyOf`; `validateExchange`: đơn giá trống thì bỏ vế so hai đồng tiền, vẫn từ chối khối quy đổi `VND` |
| `purchase-invoice.errors.ts`, `purchase-invoice.http-errors.ts`, `src/app/messages/requests-spend.messages.ts` | mã `UNIT_PRICE_REQUIRED`, 422, ví dụ OpenAPI ở ba route, câu vi/en |
| `purchase-invoice.repo.ts`, `purchase-invoice.mapper.ts`, `purchase-invoice-submission.service.ts`, `purchase-invoice-query.service.ts` | lưu, đọc, trả `null` |
| `requests/invoice-discrepancy/`, `requests/invoice-discrepancy-queue/`, `requests/public/requests.extension-points.ts` | vế _hóa đơn_ của đơn giá `null` được |
| `usage/vendor-account-review/vendor-account-intake.service.ts`, `vendor-account-discrepancy.policy.ts` | không có đơn giá thì câu chỉ nêu số ghế |
| `requests/public/requests-purchase-invoice-read.api.ts`, `requests-invoice-reconciliation.types.ts` | `entered` `nullable`; bản chụp cũ vẫn đọc được |
| `ai-assist/invoice-reconciliation/reconciliation.policy.ts` | `differs` trả `false` khi ô nhập trống |

**Tiết kiệm thực (khoản 10):** `InvoiceDiscrepancyOpeningService` hoặc repo của nó thêm phép đọc, dùng ở cả `ConfirmationSettlementService.settle` và `InvoiceDiscrepancyClosureService.recordDeferredRealisedSaving`, trước khi gọi `licensing.recordRealisedSaving`:

```ts
/** Còn hồ sơ OPEN của hóa đơn kỳ khác (seatPurchaseId null), cùng thuê bao, cùng tháng dịch vụ. */
hasOtherOpenCase(tx: DbTx, input: { subscriptionId: string; serviceMonth: BusinessDate; exceptPurchaseInvoiceId: string }): Promise<boolean>;
```

Đặt ở `InvoiceDiscrepancyRepo`, một nơi. Đường ký **không** khóa thuê bao và không thêm khóa. Chỉ đường đóng hồ sơ khóa, bằng `SubscriptionPeriodApi.lockPeriod`, tiêm kiểu thuộc tính `@Inject` như `CatalogApi` ở cùng lớp, đặt ở `recordDeferredRealisedSaving` sau các phép thoát sớm và trước `hasOtherOpenCase`: hai lượt đóng cùng lúc không cùng thấy hồ sơ của nhau còn mở. Ký và đóng cùng lúc thì lượt đóng luôn ghi được; `FOR UPDATE` ở `RenewalSavingsRepo` chặn ghi lần hai.

**AI điền sẵn (khoản 6, commit riêng)**, `ai-assist/invoice-reading/prefill/`: `resolveSubscriptionD2` hôm nay trả `mixed` cho cả _khác đơn giá_ lẫn _không đọc được đơn giá_; chỉ khi mọi dòng đều có đơn giá (đọc được, hoặc suy ra bằng `deriveUnitPrice` như phép so đang có) và có ít nhất hai giá khác nhau thì trả thêm `quantity` và cờ `unitPriceBlank`. Chuyển cờ qua `resolveQuantityAndPrice`, `LayoutResult`, `layoutOf`. `resolveQtyAndPriceCells` không đưa `unitPriceOriginal` vào `missing` khi có cờ, ô vẫn mang lý do `MIXED_LINES`. Điều phối chấm lại bằng câu trả lời đã lưu: chỉ ô số lượng của hóa đơn nhiều giá được đổi. Coder không đọc `.dev/`. Test: VD-M1k, MUT-M1f.

- [ ] VD-M1a → M1v trừ M1k; MUT-M1 → M1i trừ M1f. Unit theo bảng `periodBillingOf`.
- [ ] Test cũ khóa hành vi sai: tìm `expectedQuantity`, `PRICE_QUANTITY_EXCEPTION`, `billingDayOf`; mỗi kỳ vọng đổi ghi `SPEC M1`.
- [ ] **Seed demo:** chạy nạp dữ liệu trước và sau, so danh sách phiếu lệch và cờ hóa đơn. Hóa đơn demo nào đổi kết quả thì sửa số trong fixture cho đúng ca định trình diễn; `multiLineBreakdown` bỏ trống đơn giá; `invoiceDocument` (`src/cli/seed/steps/demo-documents.steps.ts:277`) đang đọc `fields.unitPriceOriginal.amount` nên sửa theo, PDF vẫn in giá từng dòng. Ghi bảng trước, sau vào PROGRESS.
- [ ] `FE-HANDOFF.md`: đơn giá bỏ trống được khi hóa đơn nhiều giá, mã 422 mới, `null` ở câu trả lời.

## M2 — mua gộp

**Writer: thêm một hàm công khai, không đổi `write`.** `ProvisioningGrantWriter` (khoảng 450 dòng tính theo gate) thêm:

```ts
/** Mở việc cấp cho ghế vừa ghi mua: lockGrantTarget → resolveInPlaceAndE3 → createGrantAssignment → claimInsertedTask. Không khóa người, không nhận Request, không khóa kỳ, không giữ hay mua ghế. */
openPurchased(tx, actor, input: {
  grant: GrantInput;            // subscriptionId là thuê bao vừa mua
  planned: Planned;
  claimed: Extract<GrantRequestAnswer, { status: 'GRANTABLE' }>;
  purchase: { purchased: true; kind: 'POOL_TOP_UP'; reason: string | null };
  bySubstitute: boolean;
}): Promise<ProvisioningTaskRecord>;
```

`lockGrantTarget` gọi `requireGrantable` với thuê bao nêu đích danh, nên thuê bao đã ghi hủy bị từ chối `NOT_GRANTABLE` như nút _Cấp_ (VD-M2q).

**Lớp mua gộp** `licensing/provisioning/tasks/provisioning-grant-batch.service.ts`, 6 phụ thuộc: `ProvisioningGrantPlanner`, `ProvisioningHolderService`, `GrantRequestGateHook`, `AssignmentService`, `ProvisioningGrantWriter`, `OtherWorkspaceSeatsService`.

```ts
export interface GrantBatchItem { requestId: string; beneficiaryEmployeeId: string; taskId?: string }
/** MỌI mục, cả mục đã có việc cấp. Gom người thiếu quyền rồi ném SeatPurchaseNotInChargeError. Trả bySubstitute theo khóa `requestId:beneficiaryEmployeeId`. */
authorize(tx: DbTx | undefined, actor, items: readonly GrantBatchItem[], now: Date): Promise<ReadonlyMap<string, boolean>>;
/** Trước giao dịch, chỉ mục đang chờ. */
plan(actor, items: readonly GrantBatchItem[], line: { planId: string; subscriptionId: string }, today: BusinessDate): Promise<{ planned: PlannedGrantBatch; refused: GrantBatchItem[] }>;
/** Tầng 1: khóa người thụ hưởng của mục đang chờ, theo id. */
lockPeople(tx, batch: PlannedGrantBatch): Promise<void>;
/** Tầng 4: claimForGrant theo requestId rồi beneficiaryEmployeeId. */
claimRequests(tx, batch: PlannedGrantBatch): Promise<{ claimed: ClaimedGrantBatch; refused: GrantBatchItem[] }>;
/** Tầng 6: AssignmentService.lockForwardPeriods. */
lockPeriods(tx, subscriptionId: string): Promise<void>;
/** Tầng 7 → 8, sau khi đã ghi mua; kỳ và dòng đã khóa sẵn. Lỗi của một mục bọc bằng GrantBatchItemError(item, cause). */
openTasks(tx, actor, claimed: ClaimedGrantBatch, options: { reason: string | null; substitutes: ReadonlyMap<string, boolean> }): Promise<GrantBatchTask[]>;
```

- **Mục bị gom vào `refused`:**
  - ở `plan`: gọi `planner.plan` **không** kèm `subscriptionId` (chỉ thêm vào `GrantInput` khi gọi `openPurchased`), nếu không Request gói `K5` ném lỗi khác trước khi so được gói. Gom `GrantRequestRefusedError`; `ProvisioningAccountIdentifierRequiredError`; `ProvisioningTypeNotSupportedError`; gói khác `line.planId`; `answer.employeeId` khác `beneficiaryEmployeeId` (cổng bỏ qua mã người với Request một người, `grant.policy.ts:41-51`, nên phải tự so); mục đang chờ có `taskId`;
  - ở `claimRequests`: trả khác `GRANTABLE`, hoặc `claimMatchesAnswer` (`provisioning-grant.policy.ts:28`) sai.
  - lỗi khác của `plan`: ném nguyên, bọc `GrantBatchItemError`.
- **Tách loại mục:** `findOpenGrantTasksForItems` trước giao dịch; hàm này đang đòi `tx: DbTx`, đổi thành `tx: DbTx | undefined`, dùng `tx ?? this.prisma`. Có việc cấp đang mở ⟹ loại _giữ như nay_; còn lại là _đang chờ_. Trong giao dịch đọc lại; mục đổi loại ⟹ `refused`.
- **Thứ tự:** ngoài giao dịch: `authorize` → tách loại → `plan`. Trong giao dịch: `lockPeople` (1) → `authorize` lần nữa → gắn tệp bằng chứng (3c) → `claimRequests` (4) → `lockPeriods`, khóa dòng (6, 6c) → kiểm dòng ở ngày mua, mục đã mua, mua tối đa; có mục đang chờ thì kiểm thêm dòng ở hôm nay và lý do → ghi mua (6d) → `openTasks` (7, 8). Hôm nay `purchaseSingleLine` khóa kỳ và dòng trước tiên: phải đổi.
- Kiểm đổi gói tại chỗ (E3) chạy sau khi ghi mua, khác nút _Cấp_: chấp nhận, vì lỗi thì hoàn tác cả giao dịch.
- `today` lấy một lần: `ProvisioningGrantPlanner.plan` tự đọc ngày cho từng mục, nên route đọc `today` một lần như đang làm, truyền vào `plan`, và lớp mua gộp ghi đè `planned.today` bằng giá trị đó. Bọc `retryOnceOnDeadlock`; `ForwardPeriodsMovedError` thử lại tối đa 3 lần như `ProvisioningGrantService`.
- `SeatPurchaseRouteService`: bỏ `ProvisioningTaskFrame`, thêm lớp mua gộp; vẫn 8. `refused` của cả hai bước, mục đã có trong `existingTopUpItems`, và mục đã có việc cấp mà không qua phép kiểm cũ ⟹ **một** `SeatPurchaseItemNotPendingError` gồm mọi mục lỗi đã biết tới lúc đó. `checkSeatPurchaseItems` chỉ còn dùng cho mục đã có việc cấp. `purchaseWithSwitch` giữ nguyên, trừ việc gọi `authorize` thay `authorizeItems`.
- **Mua tối đa.** Mục đang chờ: `GrantRequestGate.countGrantable(tx: DbTx, planId: string): Promise<number>`, dùng lại truy vấn của `AccessRequestRepo.countApprovedAwaitingGrantOfPlan` (lọc sẵn loại `GRANT`, `SERVICE_ACCOUNT`, `GROUP_GRANT`), thêm điều kiện tài khoản dịch vụ có `boundaryState = 'ACCEPTED'`; hàm cũ giữ nghĩa cũ vì gia hạn đang dùng. Đọc **sau** khi khóa kỳ và nhận Request, nên không còn gồm người trong lần mua: `freeToday <= stillWaiting`, không thì `SeatPurchaseStockAvailableError(freeToday)`. Mục đã có việc cấp: `purchaseDemandOfWorkspace` như nay, `requestedCount` chỉ là số mục loại này.
- **Lý do:** `inRevocation > 0` và lý do trống ⟹ `PurchaseReasonRequiredError`; kho lấy từ `purchaseDemandOfWorkspace` ở hôm nay. **Không** gọi `judgePurchase`: hàm đó từ chối mua khi kho còn ghế trống, trái VD-M2c lần hai.
- **Lỗi:** controller nối `toProvisioningApiException` sau `toSeatPurchaseApiException`; `GrantBatchItemError` trả mã của `cause`, `details` thêm hai mã của mục. OpenAPI liệt kê các mã này.
- DTO: `reason?: string` (1 → 500 ký tự), `tasks` ở câu trả lời. `FE-HANDOFF.md`: hộp mua gộp dùng được cho người đang chờ, sau khi mua thì chuyển sang danh sách việc cấp.
- [ ] VD-M2a → M2w, MUT-M2 → M2j, trên **Request và cổng thật**: `SpendHarness` (`test/support/spend-harness.ts`), theo khuôn `test/integration/licensing/pool-grant-avoided-cost-real.integration-spec.ts`. `ProvisioningHarness`, kể cả `realGrantable`, thay cổng Request bằng cổng giả: không đổi trạng thái Request, không chứng minh được khóa, phép đếm người chờ hay người thụ hưởng. Cổng giả `grant-gate-stand-in.ts` thêm `countGrantable` chỉ để biên dịch. Đặt ngày giữa tháng bằng `pretendBusinessToday`, vì _hôm qua_ của ngày mùng 1 thuộc tháng đã đóng (VD-M2k, VD-M2v). VD-M2w truyền `termMonths` đủ dài: mặc định của harness là 1 tháng. VD-M2j dựng 60 Request trong `beforeAll`. Tệp bằng chứng mua ghế: `insertPendingEvidence` loại `SEAT_CHANGE_EVIDENCE`.

## Kiểm trước khi báo xong

`pnpm arch:check`, gate, unit, CI đủ và nightly đúng SHA cuối; `openapi.json` sinh bằng lệnh; bảng VD ⟹ test, MUT ⟹ dòng đỏ, GAP ở `PROGRESS-D6-M.md`.

## Chỗ dễ sai

1. Sửa `computeSeatsOnDays`: hàm này còn dùng tính tiền ghế theo tháng, đổi là sai chi phí phòng.
2. Đếm người còn chờ trước khi khóa kỳ: hai IT mua cùng lúc sẽ mua dư.
3. Gọi lặp `ProvisioningGrantWriter.write` cho từng người: lần thứ hai khóa lại tầng 1 khi đang giữ tầng 8.
4. Trả đơn giá 0 thay cho `null`: Finance đọc thành hóa đơn miễn phí.
5. Khóa kỳ kế tiếp sau khi ghi mua: ngược tầng khóa, `40P01` khi chạy song song với gia hạn.
6. Tin mã người trong thân gửi: quyền xét theo mã đó, còn ghế cấp theo Request.

## Ca phải soát thêm

| Ca | Mong đợi |
| --- | --- |
| Lan nhắn liền ba lời khi phiếu đang xử lý | ba thông báo, mỗi lời một cái; không lời nào bị nuốt |
| Lan nhắn vào phiếu _Đã giải quyết_ còn hạn mở lại | 201, IT được báo, phiếu **không** tự mở lại |
| IT đang phụ trách phòng chính là người báo, có người làm thay | thông báo tới người làm thay |
| Hóa đơn kỳ của thuê bao vừa bớt hết ghế một loại | loại đó không tính vào _nhiều giá_, tiền so theo sổ |
| Mua gộp khi một người trong danh sách vừa nghỉ việc | từ chối cả lượt bằng đúng mã của nút _Cấp_, kèm `requestId`, `beneficiaryEmployeeId`; không mua thiếu |
