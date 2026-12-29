# PLAN Đợt 6 lát M6

- **Bản:** 0.1 (29/12/2026), theo [SPEC-D6-M6](SPEC-D6-M6.md) 0.1. **Chưa soát, chưa giao.** Mã ở `origin/int/d6` `da12508d5`; lớp mua gộp theo [PLAN-D6-M](PLAN-D6-M.md) 1.0.
- **Nhánh:** `feat/d6-m6-seat-upgrade`, tách từ `int/d6` sau khi lát M đã vào.

Đường dẫn tính từ `src/modules/`.

## 1. Migration `seat_purchase_replaces_line`

`seat_purchases.replaces_line_id uuid NULL REFERENCES subscription_lines(id) ON DELETE RESTRICT`; `CHECK`: có giá trị thì `kind = 'TOP_UP' AND quantity = 1 AND replaces_line_id <> subscription_line_id`. Bảng cấm sửa (`seat_purchases_immutable`) nên cột ghi ngay lúc chèn: `replacesLineId` thêm vào `BuyForItemsOptions`, `NewSeatPurchase`, `SeatPurchaseRecord`.

## 2. Hoàn tất trong giao dịch có sẵn

- `ProvisioningTaskFrame`: tách thân của `work` thành `workIn(tx, actor, id, action, now, organizationId)`; `work` mở giao dịch rồi gọi nó. Hành vi `work` không đổi.
- `ProvisioningTasksService`: tách phần `check`, `write` của `complete` thành một hàm riêng tư dùng chung, thêm

```ts
/** Hoàn tất việc cấp ngay trong giao dịch của người gọi; người thụ hưởng, Request và kỳ thuê bao đã khóa sẵn. */
completeIn(tx: DbTx, actor, taskId: string, input: { evidence: string; evidenceDocumentIds: readonly string[] }, now: Date): Promise<void>;
```

## 3. Lớp nâng ghế

`licensing/seat-purchase/upgrade/seat-upgrade.service.ts`, thay `purchaseWithSwitch`, `validateSwitchPurchase`, `switchExpectedAmount` của `SeatPurchaseRouteService`. Controller gọi lớp này khi thân có `replacesFromLineId`, còn lại gọi `SeatPurchaseRouteService`, để route service giữ 8 phụ thuộc. Lớp mới có 7: `TransactionRunner`, `OrganizationReadApi`, `SeatLedgerApi`, `ProvisioningGrantBatchService`, `ProvisioningTasksService`, `SharedPoolService`, `CatalogApi`.

`ProvisioningGrantBatchService` thêm phụ thuộc `RevocationViewService` (thành 7) và hàm:

```ts
/** Tầng 4: khóa Request mới cùng mọi Request của quyền cũ theo thứ tự id. */
lockSwitchScope(tx: DbTx, batch: PlannedGrantBatch): Promise<void>;
```

**Thứ tự trong giao dịch:**

1. `lockPeople` (tầng 1), `authorize`.
2. Gắn tệp `SEAT_CHANGE_EVIDENCE` của lần mua (3c).
3. `lockSwitchScope` (4): `rightChainsOf(tx, [switchFromAssignmentId])` rồi `gate.lockForInPlaceCompletion`, trước `claimRequests`. Làm sau thì khóa lộn thứ tự trong tầng 4.
4. `claimRequests` (4).
5. `lockPeriods`, khóa cả hai dòng theo id (6, 6c); kiểm khoản 4 của SPEC.
6. `buyForItems` với `replacesLineId` (6d).
7. `openTasks` (7, 8). Việc cấp phải có `switchSourceAssignmentId` là quyền ở dòng cũ; không thì `SeatPurchaseReplacementNotMatchingError`.
8. `completeIn`: kết thúc quyền cũ, hoàn tất quyền mới, cam kết (9). Tệp `PROVISIONING_EVIDENCE` gắn ở bước này, sau tầng 8, giống nút _Hoàn tất_ hôm nay.
9. `recordVendor` −1 ở dòng cũ, ngày hôm nay. Dòng đã khóa ở bước 5. Trước bước 8 thì trigger `seat_changes_check_capacity` từ chối, vì Lan còn giữ ghế.

Bọc `retryOnceOnDeadlock`. `confirmInPlaceScope` ném `TransientDatabaseError` khi phạm vi đổi: thử lại như đường _Hoàn tất_.

- Lỗi mới `SeatPurchaseReplacementNotMatchingError` ⟹ 422 `SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING`: `errors`, `http-errors`, ví dụ OpenAPI, câu vi/en. Controller nối thêm bảng lỗi của đường _Hoàn tất_.
- DTO: `completion` như SPEC, `refine` hai chiều với `replacesFromLineId`.

## 4. Tiền

- `PoolInvoiceExpectationSource` loại `SEAT_PURCHASE` và `FoldedMonthlyPurchaseEntry`: `monthlyPriceMinor` là giá mới − giá cũ khi lần mua có `replacesLineId`. Một chỗ tính, dùng cho cả hai; giá cũ lấy ở dòng cũ.
- `ceilingPartsOf` của lần mua: cùng giá chênh đó, giữ cách tính tháng nguyên.
- `expectedAmount` ở câu trả lời: như nay (`seatPurchaseNetExpectedAmount`); test so nó bằng số kỳ vọng của hóa đơn.

## 5. Test

- [ ] VD-M6a → M6k, MUT-M6a → M6f, dùng Request và cổng thật (`SpendHarness`, như M2). Ngày không ghi cứng năm (`dayOfTestYear`, `pretendBusinessToday`).
- [ ] `seat-purchase-switch-route.service.spec.ts`: viết lại theo SPEC; ghi lý do từng kỳ vọng đổi. Ca _dòng cũ hết ghế trống thì 409_ không còn.
- [ ] `FE-HANDOFF.md`: nút nâng ghế, `completion`, mã lỗi mới, cách này không còn dùng cho ghế Standard trống.

## Chỗ dễ sai

1. Bớt ghế Standard trước khi kết thúc quyền cũ: DB từ chối.
2. Ghi lùi ngày bớt ghế về ngày mua: những ngày đó Lan còn giữ Standard, DB từ chối.
3. Gọi `complete` có sẵn: nó mở giao dịch riêng, lần mua không hoàn tác được khi hoàn tất lỗi.
