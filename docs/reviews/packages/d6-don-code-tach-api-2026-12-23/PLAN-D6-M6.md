# PLAN Đợt 6 lát M6

- **Bản:** 1.0 (29/12/2026), theo [SPEC-D6-M6](SPEC-D6-M6.md) 1.0. Readiness **Đạt**; coder soát lại tên hàm của lát M trước khi bắt đầu. Mã ở `origin/int/d6` `da12508d5`; lớp mua gộp theo [PLAN-D6-M](PLAN-D6-M.md) 1.0.
- **Nhánh:** `feat/d6-m6-seat-upgrade`, tách từ `int/d6` sau khi lát M đã vào. Không gộp vào `int/d6` trước khi điều phối review.
- **Việc đầu tiên:** so tên hàm PLAN lấy từ lát M (`buyForItems`, `PlannedGrantBatch`, `openTasks`, `seatsOfSelectedLines`, `existingTopUpItems`, `lockPeriods`) với mã thật. Khác tên mà cùng việc ⟹ GAP (d), dùng tên thật; khác hành vi ⟹ dừng, báo.

Đường dẫn tính từ `src/modules/`.

## 1. Migration `seat_purchase_replaces_line`

Dùng skill `create-migration`; mốc lớn hơn mọi migration ở `int/d6`, kể cả của M1.

`seat_purchases.replaces_line_id uuid NULL REFERENCES subscription_lines(id) ON DELETE RESTRICT`; `CHECK`: có giá trị thì `kind = 'TOP_UP' AND quantity = 1 AND replaces_line_id <> subscription_line_id`. Bảng cấm sửa (`seat_purchases_immutable`) nên cột ghi ngay lúc chèn: `replacesLineId` thêm vào `BuyForItemsOptions`, `NewSeatPurchase`, `SeatPurchaseRecord`, và vào audit `SEAT_PURCHASE.RECORDED`. Prisma có hai quan hệ tới `subscription_lines` nên đặt tên cho cả hai.

## 2. Hoàn tất trong giao dịch có sẵn

- `ProvisioningTaskFrame`: tách phần trong giao dịch của `work` thành `workIn(tx, actor, id, action, { now, organizationId })`. `assertItAdmin`, `requireOrganization`, `now` ở lại `work`. Hành vi `work` không đổi.
- `ProvisioningService` (`provisioning/tasks/provisioning-tasks.service.ts`, giữ 8 phụ thuộc): tách `check`, `write` của `complete` thành hàm riêng tư dùng chung, thêm

```ts
/** Hoàn tất ngay trong giao dịch của người gọi, không đòi tệp; expected 'seat-completion', beforeLock null. `now` là đúng mốc đã dùng để tính `today`. */
completeIn(tx: DbTx, actor, taskId: string, input: { evidence: string; organizationId: string }, now: Date): Promise<void>;
```

- `ProvisioningGrantCompletion.write` nhận thêm `evidenceFilesRequired?: boolean`, mặc định `true`; `completeIn` truyền `false`. Route _Hoàn tất_ không nhận trường này từ thân gửi. DB không đòi tệp; lời ghi `evidence` nếu có thì không được rỗng.

## 3. Lớp nâng ghế

`licensing/seat-purchase/upgrade/seat-upgrade.service.ts`, thay `purchaseWithSwitch`, `validateSwitchPurchase`, `switchExpectedAmount` của `SeatPurchaseRouteService`. Controller gọi lớp này khi thân có `replacesFromLineId`, còn lại gọi `SeatPurchaseRouteService`, để route service giữ 8 phụ thuộc. Lớp mới có 8, đúng trần: `TransactionRunner`, `OrganizationReadApi`, `SeatLedgerApi`, `ProvisioningGrantBatchService`, `ProvisioningService`, `SharedPoolService`, `CatalogApi`, `GrantRequestGateHook`.

`ProvisioningGrantBatchService` thêm phụ thuộc `RevocationViewService` (thành 7) và hàm:

```ts
/**
 * Tầng 4. Quyền đang sống của `switchFromAssignmentId` (`liveSuccessorOf`), chuỗi của quyền đó (`rightChainsOf`), rồi
 * `gate.lockForInPlaceCompletion`: khóa Request mới cùng mọi Request của quyền cũ theo thứ tự id. Trả quyền cũ;
 * Request không phải đổi gói, hoặc quyền cũ không còn ⟹ null, không khóa thêm.
 */
lockSwitchScope(tx: DbTx, batch: PlannedGrantBatch): Promise<{ assignmentId: string; planId: string; subscriptionId: string | null } | null>;
```

Số trong ngoặc là tầng khóa ở `docs/rules/database-business.md`, mục _Thứ tự khóa chuẩn_.

**Trước giao dịch:** `assertPurchaseModeValid`, đọc `today`, `authorize`, `plan`.

**Trong giao dịch:**

1. `lockPeople` (tầng 1), `authorize` lần nữa.
2. Gắn tệp `SEAT_CHANGE_EVIDENCE` vào dòng Premium như `attachEvidence` đang làm (3c); mã tệp truyền vào `buyForItems` ở bước 6 để nhật ký lần mua giữ. Đây là tệp duy nhất.
3. `lockSwitchScope` (4), trước `claimRequests`.
4. `claimRequests` (4). `refused` của `plan` và `claimRequests`, cùng mục có trong `existingTopUpItems` ⟹ `SeatPurchaseItemNotPendingError`.
5. `lockPeriods`, khóa hai dòng theo id (6, 6c). Kiểm theo đúng thứ tự khoản 4 của SPEC, **mỗi điều một chỗ**:
   - quyền cũ trả về ở bước 3 phải khác `null`, thuộc gói của dòng cũ và cùng thuê bao với cả hai dòng, không thì `SeatPurchaseReplacementNotMatchingError`;
   - giá dòng mới lớn hơn dòng cũ;
   - `assertPurchaseDateWithinBounds` (thiếu thì mất chặn tháng đã đóng, vì `buyForItems` chạy với `checkClosedMonth: false`); dòng mới còn phục vụ ở ngày mua và hôm nay; `freeToday <= countGrantable`; lý do khi `inRevocation > 0` (`purchaseDemandOfWorkspace` ở hôm nay, như M2).
6. Ghi mua: `buyForItems` với `replacesLineId` (6d), rồi `notifySeatsBought` như đường cũ.
7. `CatalogApi.lockSeatTarget` cho **cả hai** gói, xếp theo `planId` (7). Bỏ bước này thì bước 9 khóa gói Standard sau khi đã giữ quyền, ngược tầng.
8. `openTasks` (7, 8).
9. `completeIn`: kết thúc quyền cũ, bắt đầu quyền mới, cam kết (9). Lời ghi: _Nâng ghế, lần mua MUA-…_.
10. `recordVendor` −1 ở dòng cũ, ngày **hôm nay**, kèm `requestId` và `beneficiaryEmployeeId` của mục. Dòng đã khóa ở bước 5. Làm trước bước 9 thì trigger `seat_changes_check_capacity` từ chối, vì Lan còn giữ ghế.

**Thử lại:** dùng chung một hàm bọc với `SeatPurchaseRouteService`: `retryOnceOnDeadlock` cho `40P01`; `ForwardPeriodsMovedError` thử lại tối đa 3 lần rồi ném `TransientDatabaseError`. Phạm vi Request đổi giữa chừng (`confirmInPlaceScope`) ⟹ 503, không ghi gì, IT bấm lại, như nút _Hoàn tất_; `retryOnceOnDeadlock` không chạy lại lỗi này.

**Lỗi mới** `SeatPurchaseReplacementNotMatchingError` ⟹ 422 `SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING`: `errors`, `http-errors`, ví dụ OpenAPI, câu vi/en. Controller nối thêm bảng lỗi của đường _Hoàn tất_.

## 4. Tiền và số ghế

- Hàm thuần `purchasePriceMinor(newMinor: bigint, oldMinor: bigint | null): bigint` ở `catalog/subscription-line/purchase/seat-purchase.policy.ts`, xuất qua `seat-ledger.api`: có giá cũ thì trả phần chênh. Gọi ở ba nơi: `seatPurchaseSource`, `ceilingPartsOf` (nhánh lần mua), `SeatPurchaseRepo.ofSubscriptionMonthNoInvoice`. Trần cờ _vượt_ giữ cách tính tháng nguyên.
- `expectedAmount` ở câu trả lời: như nay (`seatPurchaseNetExpectedAmount`); test so nó bằng số kỳ vọng của hóa đơn.
- **Ghi trễ (khoản 7):**

```ts
// SeatLedgerApi
/** Số ghế của mỗi dòng cũ đã được nâng ở hãng tính tới `day` mà sổ chưa bớt ở ngày đó. */
replacedNotYetReducedOn(lineIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<Map<string, number>>;
```

Lần mua có `replaces_line_id` thuộc `lineIds` → dòng sổ `TOP_UP` có `seat_purchase_id` của nó → lấy `request_id`, `beneficiary_employee_id` (bảng lần mua không có hai cột này). Đếm 1 khi `purchased_on <= day` và **không có** dòng `REDUCE` nào ở dòng cũ, cùng hai mã đó, có `effective_on <= day`. Không dùng `recorded_at`: đó là giờ máy, không theo ngày làm việc giả của test. Trừ ở **một** hàm đọc ghế ngày thanh toán, `seatsOfSelectedLines` (hoặc hàm thay nó ở lát M). `readSubscriptionBilling` (xem trước, nộp), `ceilingPartsOf` và `subscriptionPoolExpectation` (lúc ký, phiếu đối chiếu) đều phải đọc qua hàm này; bỏ sót đường ký thì VD-M6l mở phiếu lệch sai. Không sửa `computeSeatsOnDays`.

- Dòng `REDUCE` nay cũng mang mã Request. Đã kiểm: các hàm đọc `seat_changes` theo `request_id` đang có nơi gọi đều lọc `TOP_UP`, không phải sửa.

## 5. Test

- [ ] VD-M6a → M6m, MUT-M6a → M6i, trên Request và cổng thật (`SpendHarness`, như M2). Ngày không ghi cứng năm (`dayOfTestYear`, `pretendBusinessToday`). Dựng: cấp Standard ngày 02/11, rồi gửi Request đổi gói bằng `sent(member, plan, { termMonths, switchFromAssignmentId })` và `setPayments`; quyền Standard phải bắt đầu trước hôm nay.
- [ ] `seat-purchase-switch-route.service.spec.ts`, `test/http/catalog/subscription-line-seats.http-spec.ts`: viết lại phần nâng ghế theo SPEC; ghi lý do từng kỳ vọng đổi. Ca _dòng cũ hết ghế trống thì 409_ không còn; giữ ca trả năm 14.666.667, dựng lại hai dòng **cùng một thuê bao** (ca cũ dùng hai thuê bao, nay bị từ chối).
- [ ] `FE-HANDOFF.md`: nút nâng ghế, một danh sách tệp, mã lỗi mới, cách này không còn dùng cho ghế Standard trống; việc cấp không có tệp riêng, tệp nằm ở lần mua, lời ghi có mã `MUA-…`; ghi trễ sang tháng sau thì nhập mùng 1.

**Kiểm trước khi báo xong:** như PLAN-D6-M; GAP ở `PROGRESS-D6-M6.md`.

## Chỗ dễ sai

1. Bớt ghế Standard trước khi kết thúc quyền cũ: DB từ chối.
2. Ghi lùi ngày bớt ghế về ngày mua: những ngày đó Lan còn giữ Standard, DB từ chối.
3. Gọi `complete` có sẵn: nó mở giao dịch riêng, lần mua không hoàn tác được khi hoàn tất lỗi.
4. Cho route _Hoàn tất_ bỏ tệp bằng chứng: chỉ `completeIn` được bỏ.
