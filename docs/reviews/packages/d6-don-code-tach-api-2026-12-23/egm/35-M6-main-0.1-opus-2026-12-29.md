# EGM ba vai chính, SPEC-D6-M6 0.1 và PLAN-D6-M6 0.1 (reviewer: Opus, chỉ đọc)

- **Mã đối chiếu:** `origin/int/d6` `da12508d5`. Đường dẫn tính từ `src/modules/` trừ khi ghi khác.
- **Nhãn:** **[mã]** là đã đọc trên mã; **[suy]** là suy luận từ mã hoặc luật. Không chạy test nào.
- **Kết quả chung:** khung "ghi một lần" chạy được trên ràng buộc DB hiện có. Có 10 điểm Required, đều sửa được bằng chữ trong SPEC/PLAN. Không có Critical.

## Thứ tự các bước đối chiếu trigger và ràng buộc

| Bước PLAN | Ràng buộc | Kết quả |
| --- | --- | --- |
| 6, cộng Premium (ngày mua) | `seat_changes_check_row`, `seat_changes_check_capacity` | Qua **[mã]** |
| 7, chèn quyền mới chờ, `valid_from` hôm nay | Trigger sức chứa đọc sổ tới hôm nay, đã có +1. Hai `EXCLUDE` bỏ qua quyền đổi gói còn chờ (`20261231010600`:99-120) | Qua **[mã]** |
| 7 → 8, việc cấp `QUEUED → IN_PROGRESS → COMPLETED` trong một giao dịch | Hai bước chuyển đều được phép (`20261021120000`). `CHECK` tôi đọc chỉ xét cột trống hay không, không so mốc giờ | Qua **[mã]** |
| 8, kết thúc quyền cũ rồi ghi `granted_on` cùng ngày | Khoảng nửa mở, `[granted_on, …)` nối tiếp `[…, hôm nay)` | Qua **[mã]** |
| 8, `lockById`, `state = 'EXECUTING'` | `claimForGrant` đã chuyển trạng thái trong cùng giao dịch | Qua **[mã]** |
| 9, bớt Standard hôm nay | `b.valid_until > ngày` nên quyền vừa kết thúc không còn đếm | Qua; làm trước bước 8 thì bị từ chối đúng như PLAN ghi **[mã]** |

Cũng đã kiểm và không thấy lỗi:

- **IT nâng ghế của chính mình:** được phép. Lúc cấp và lúc hoàn tất dùng cùng `eventKey` `IT_ADMIN_SELF_EXECUTED:<task>`, nơi ghi có `skipDuplicates`, nên Super Admin nhận một thông báo.
- **Phụ thuộc vòng:** `provisioning/` không nhập gì từ `seat-purchase/`.
- **Tách `workIn`:** không đổi hành vi, nếu `assertItAdmin`, `requireOrganization` và `now` vẫn nằm ở `work`.
- **`fromPool`:** là `false` vì việc cấp có `purchase`, nên không ghi chi phí tránh được.

---

## Vai 1. Design Critic

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| D-1 | Required | PLAN §3 bước 8 | Câu _"gắn ở bước này, sau tầng 8, giống nút Hoàn tất hôm nay"_ **sai**. Nút _Hoàn tất_ khóa việc cấp (3a), gắn tệp (3c, `provisioning-grant-completion.service.ts:76`), rồi mới tới Request (4), kỳ (6), quyền (8). `database-business.md`:123 ghi 3c đứng _trước tầng 4_, và dòng 106 cấm khóa ngược trừ E1–E5. Ca chờ vòng **[suy]**: giao dịch này giữ kỳ rồi chờ tệp X; nút _Hoàn tất_ của người khác cùng thuê bao giữ X rồi chờ kỳ. | Theo phương án khuyến nghị ở "Cần Owner chốt" số 1 thì lỗi này mất hẳn. Nếu giữ hai danh sách tệp: sửa câu sai, thêm ngoại lệ **E6** vào `database-business.md` (lý do: `40P01` được `retryOnceOnDeadlock` chạy lại, không ghi gì dở). |
| D-2 | Required | PLAN §3 bước 5, 7, 8 | Khóa gói (7) **sau** quyền (8). `openPurchased` khóa gói Premium rồi chèn quyền. Sau đó `completeIn` gọi `lockPlansInOrder` (`in-place-switch-completion.service.ts:109, 120`), khóa thêm gói Standard `FOR SHARE`. PLAN không nói tới, nên coder theo luật repo phải dừng hỏi. **[mã]** | Cuối bước 5, thêm: gọi `CatalogApi.lockSeatTarget(tx, { subscriptionId, planId, servingOn: today })` cho **hai** gói, xếp theo `planId`. `CatalogApi` đã có trong 7 phụ thuộc. Lần khóa sau chỉ lấy lại khóa đang giữ. |
| D-3 | Nit, cần Owner | SPEC dòng 35 "Ghi trễ qua ngày thanh toán" | Lý do _"vì hệ thống chưa biết"_ chỉ đúng trước lúc IT ghi. Ghi xong thì hệ thống biết cả ngày mua lẫn dòng cũ. Ví dụ: ngày thanh toán 17, mua 16, ghi 18 ⟹ ở ngày 17 sổ có 5 Standard + 1 Premium = 6, hãng tính 5. Hóa đơn nộp **sau** khi ghi vẫn bị báo lệch. Đây là phần còn lại của I-1, và `D22-13` không cho ghi giới hạn cho lỗi của chính luồng đang làm. **[suy từ mã]** | Xem "Cần Owner chốt" số 2. |
| D-4 | Nit | SPEC khoản 5 | _"(giá tháng mới − giá tháng cũ) × phần kỳ còn lại"_ dễ đọc sai với gói trả năm: phần của **kỳ** hay số **tháng**. Mã nhân giá tháng với số tháng còn lại, tính lẻ ngày theo từng tháng (`src/core/seat-month-cost.ts`, `coverFraction`). | Ghi: _"× số tháng còn lại tới ngày thanh toán kế, tháng lẻ tính theo số ngày"_. Giữ ca trả năm đang có trong test cũ: (2.500.000 − 500.000) × 7,3333 = 14.666.667. |

**Có cách nhỏ hơn không (mục 5):** không có cách nhỏ hơn đáng kể mà vẫn giữ một giao dịch. Migration là cần, vì không có `replaces_line_id` thì phía hóa đơn không biết giá cũ. Phần cắt được là `completion` cùng danh sách tệp thứ hai.

**Kết luận vai 1:** đạt sau khi sửa D-1, D-2.

---

## Vai 2. Codebase Details

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| K-1 | Required | PLAN §3, danh sách 7 phụ thuộc | Thiếu `GrantRequestGateHook`. SPEC khoản 4 thứ tự 6 áp phép _mua tối đa_ của M2. PLAN-D6-M đặt phép đếm ở `GrantRequestGate.countGrantable`, chỉ lấy được qua hook này. Phép kiểm đó nằm trong `SeatPurchaseRouteService`, không gọi lại được. **[mã + PLAN-D6-M]** | Thêm `GrantRequestGateHook`, thành 8, đúng trần. Ghi rõ ở bước 5: đọc `purchaseDemandOfWorkspace` hôm nay, `freeToday <= countGrantable`, rồi lý do (`inRevocation > 0`). |
| K-2 | Required | PLAN §3 "Bọc `retryOnceOnDeadlock`…" | Câu _"`confirmInPlaceScope` ném `TransientDatabaseError`: thử lại như đường Hoàn tất"_ **sai**. Lỗi đó mang `sqlState` `undefined` (`requests/grant/access-request-grant.listener.ts:258`), còn `retryOnceOnDeadlock` chỉ chạy lại khi `40P01` (`src/infrastructure/database/retry-once-on-deadlock.ts:8`). Đường _Hoàn tất_ hôm nay cũng không chạy lại. **[mã]** | Sửa thành: _"phạm vi đổi ⟹ 503, không ghi gì, IT bấm lại, như nút Hoàn tất"_. Không thêm vòng lặp. |
| K-3 | Required | PLAN §3 bước 5 | `lockPeriods` (`AssignmentService.lockForwardPeriods`) ném `ForwardPeriodsMovedError`. Không bảng lỗi HTTP nào nhận nó, chỉ `provisioning-grant.service.ts:110-111` bắt. PLAN M2 có nêu vòng thử lại, PLAN M6 thì không ⟹ trả 500. **[mã]** | Ghi: thử lại tối đa 3 lần rồi ném `TransientDatabaseError`, như M2. Dùng chung một hàm bọc với `SeatPurchaseRouteService`. |
| K-4 | Nit | PLAN §2, §3 | Không có lớp `ProvisioningTasksService`. Tệp `provisioning/tasks/provisioning-tasks.service.ts:30` khai `ProvisioningService`, đang đủ 8 phụ thuộc. `completeIn` không cần thêm phụ thuộc nào. **[mã]** | Đổi tên trong PLAN, ghi _"giữ 8 phụ thuộc"_. |
| K-5 | Nit | PLAN §4 "Một chỗ tính, dùng cho cả hai" | Hai giá đến từ hai nơi. Lần mua lấy ở `pool-expectation/purchase-invoice-pool-expectation.service.ts:272`. Phần cộng tháng sau lấy từ `catalog/subscription-line/purchase/seat-purchase.repo.ts:105`. PLAN không nói chỗ tính chung nằm đâu. **[mã]** | Thêm hàm thuần `purchasePriceMinor(newMinor, oldMinor \| null)` ở `seat-purchase.policy.ts`, xuất qua `seat-ledger.api`. Gọi ở `seatPurchaseSource`, `ceilingPartsOf` và `ofSubscriptionMonthNoInvoice`. |
| K-6 | Nit | PLAN §5 | Thiếu `test/http/catalog/subscription-line-seats.http-spec.ts`. Tệp này gửi `replacesFromLineId` không có `completion` và đòi 201, 409, nên sẽ đỏ với DTO mới. **[mã]** | Thêm vào danh sách test phải sửa. |
| K-7 | Nit | PLAN §3 bước 6 | Không nhắc `notifySeatsBought`, trong khi đường cũ có gọi (`seat-purchase-route.service.ts:257`). Thay cả hàm thì dễ rơi mất. **[mã]** | Ghi vào bước 6. Thêm `replacesLineId` vào audit `SEAT_PURCHASE.RECORDED`. |
| K-8 | Nit | PLAN §1 | `seat_purchases` có hai khóa ngoại tới `subscription_lines` nên Prisma đòi đặt tên quan hệ ở cả hai đầu. **[suy]** | Ghi tên quan hệ mới. |

**Kết luận vai 2:** đạt sau khi sửa K-1, K-2, K-3. Số phụ thuộc của `ProvisioningGrantBatchService` (6 → 7) đúng.

---

## Vai 3. Implementation Readiness

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| R-1 | Required | SPEC khoản 4; PLAN §3 bước 5 và 7 | Phép kiểm _"đúng dòng Lan đang giữ"_ đặt ở **hai** chỗ, và bước 7 trái thứ tự SPEC. `openTasks` ném `SWITCH_SOURCE_BUSY` (`provisioning-replacement.service.ts:122`) trước khi so được dòng cũ. Request không phải đổi gói mà Premium còn ghế trống thì trả 409 (thứ tự 6) thay vì 422 (thứ tự 4). Có hai chỗ kiểm thì MUT-M6c bỏ một chỗ vẫn xanh. **[mã]** | Kiểm **một** chỗ, ở bước 5, trước kiểm giá: dùng nguồn trả về từ R-2, so gói và thuê bao với dòng cũ. Không có nguồn, hoặc lệch ⟹ `REPLACEMENT_NOT_MATCHING`. Bỏ phép kiểm ở bước 7. |
| R-2 | Required | PLAN §3 bước 3 `lockSwitchScope` | Khóa theo chuỗi của `switchFromAssignmentId`, còn hoàn tất dùng chuỗi của **quyền đang sống** (`switchSourceAssignmentId`, lấy từ `liveSuccessorOf`, `provisioning-replacement.service.ts:115`). Quyền đã chuyển sang kỳ mới sau khi gửi Request thì hai chuỗi khác nhau. Khi đó bước 8 có thể khóa thêm Request (tầng 4) lúc đang giữ tầng 8. Hàm trả `void`, cũng không nói làm gì khi Request không có `switchFrom`. **[mã; kịch bản suy]** | Đổi thành `lockSwitchScope(tx, batch): Promise<{ assignmentId; planId; subscriptionId } \| null>`. Gọi `RevocationViewService.liveSuccessorOf` trước, `rightChainsOf` trên mã đó, rồi khóa. Không có nguồn thì trả `null` và không khóa thêm. |
| R-3 | Required | SPEC "Hợp đồng API" | _"`tasks` có một việc ở trạng thái đã hoàn tất"_, nhưng `tasks` của M2 chỉ có `requestId, beneficiaryEmployeeId, taskId, warnings, otherWorkspaces`, không có trạng thái. Đây là hợp đồng API nên coder phải dừng hỏi. **[SPEC-D6-M]** | Ghi: _"`tasks` có một phần tử, cùng khuôn M2, không thêm trường; việc cấp đó đã hoàn tất"_. |
| R-4 | Required | VD-M6c | Cờ _vượt_ phụ thuộc **ngày gia hạn**, mà bảng không ghi. Trần = 300.000 × số tháng từ tháng dịch vụ tới tháng gia hạn (`purchase-invoice-match.policy.ts:87`). Gia hạn 01/12: trần 300.000 ⟹ có cờ. Gia hạn 01/01: trần 600.000 ⟹ **không** cờ, VD đỏ oan. **[mã, tính tay]** | Thêm vào tiền đề: _"ngày gia hạn 01/12, kỳ kết thúc 31/12, chưa ghi kỳ kế tiếp"_. |
| R-5 | Required | VD-M6e | _"Khớp"_ nhưng hóa đơn này **có** cờ _vượt_: trần tháng 12 là 2.800.000, không gồm phần cộng của lần mua tháng trước (`ceilingPartsOf`), còn hóa đơn là 2.950.000. Hành vi này có sẵn ở lần mua thường. Coder kiểm "không cờ" sẽ thấy đỏ rồi sửa nhầm. **[mã, tính tay]** | Ghi: _"Khớp, không phiếu lệch; có cờ vượt như lần mua thường"_. |
| R-6 | Required | VD-M6f, MUT-M6c | Không nói dòng cũ sai là dòng nào. Nếu dòng đó có giá bằng hoặc cao hơn Premium thì phép kiểm giá trả **cùng mã** 422, nên MUT-M6c vẫn xanh. **[suy]** | Cho: _"thuê bao có dòng thứ ba giá 400.000 đ, còn 1 ghế trống; thân nêu dòng này"_. |
| R-7 | Nit | VD-M6k | _Cấp_ không kèm mua thì luôn hết ghế, nên cuộc đua không có ý nghĩa. Khi _Cấp_ kèm mua thắng, quyền Premium còn đang **chờ**. | Ghi _"bấm Cấp kèm mua"_ và _"đúng một dòng quyền Premium, đang chờ hoặc đã bắt đầu; đúng một lần mua"_. |
| R-8 | Nit | PLAN §5 | `SpendHarness.paidRequest` không nhận `switchFromAssignmentId`. Quyền Standard phải bắt đầu **trước** hôm nay, không thì `SOURCE_NOT_STARTED`. **[mã]** | Ghi cách dựng: cấp Standard ngày 02/11, rồi gửi Request đổi gói bằng `sent(member, plan, { termMonths, switchFromAssignmentId })` và `setPayments`. |
| R-9 | Nit | SPEC khoản 2 | Cam kết ngân sách gói cũ, gói mới không có VD nào. | Thêm vào VD-M6a: số trả lại của hai cam kết **bằng** khi bấm _Cấp_ rồi _Hoàn tất_ cùng ngày. |
| R-10 | Nit | PLAN §3 | Không ghi phần trước giao dịch (`authorize`, `plan`, ba lỗi của `assertPurchaseModeValid`), không ghi `completeIn` dùng `expected: 'seat-completion'`, `beforeLock: null`. | Thêm một dòng. |
| R-11 | Nit | MUT-M6b | Đổi riêng trần cờ _vượt_ về giá đầy đủ thì chỉ VD-M6c đỏ (400.000 < 800.000), VD-M6b vẫn xanh. | Tách: _số kỳ vọng_ → VD-M6b; _trần cờ vượt_ → VD-M6c. |

**Kết luận vai 3:** chưa sẵn sàng giao code. Sửa R-1 → R-6 là đủ.

---

## Điểm cũ của báo cáo 31

| Mã | Nay | Ghi chú |
| --- | --- | --- |
| I-1 | Gần hết | Không còn khoảng chờ giữa mua và hoàn tất, không còn ca thất bại để sổ lệch mãi. Còn ca ghi trễ qua ngày thanh toán (D-3). |
| I-5 | Đóng | Cờ _vượt_ giữ cách tính tháng nguyên với giá chênh. VD cần thêm ngày gia hạn (R-4). |
| I-7 | Đóng | `D29-12` chốt; vẫn là cặp −1, +1 trong một giao dịch theo `QĐ-115j`. |
| C-5 | Gần hết | Đã có bảng ca → mã. Thứ tự trong PLAN chưa khớp bảng (R-1). |
| C-6 | Đóng | Không còn hoàn tất sau. `SeatLedgerBelowOccupancyError` đã được `toSeatPurchaseApiException` nhận (409). |
| C-7 | Đóng | Đã đổi sang mùng 1, tháng 30 ngày; 150.000 đúng. |
| C-9 | Phần lớn đóng | `replacesLineId` đã có trong ba kiểu. Chỗ kiểm dòng cũ còn đặt sai (R-1). |

## Bảng VD tính lại

| VD | Tính lại | Kết quả |
| --- | --- | --- |
| Ví dụ của Claude | 100 × 5 × 16 ÷ 31 = 258,06 | Đúng |
| M6a | Standard 5 − 1 = 4, bốn người giữ; Premium 0 + 1 = 1, Lan giữ | Đúng, trống 0 |
| M6b | 16/11 → 30/11 là 15 ngày; 300.000 × 15/30 = 150.000; trần 300.000 | Đúng, không cờ. Đơn giá không bị so vì hai dòng khác giá |
| M6c | 800.000 × 15/30 = 400.000; lệch 250.000 > 5 % × 150.000 = 7.500 | Phiếu lệch đúng; cờ chỉ đúng khi gia hạn 01/12 (R-4) |
| M6d | 4 × 500.000 + 800.000 = 2.800.000; 5 ghế; trần 2.800.000 | Đúng, không cờ |
| M6e | 2.800.000 + 150.000 = 2.950.000 | Tiền đúng; có cờ _vượt_ (R-5) |
| M6f | Không có phép tính | Thiếu tiền đề (R-6) |
| M6g | 500.000 < 800.000 | Đúng |
| M6h | Trống 1, người chờ khác 0 ⟹ 1 > 0 | 409 đúng. Có người khác đang chờ Premium thì mua được, theo luật M2 |
| M6i | — | `PROVISIONING.SWITCH_SOURCE_BUSY`, 409; hai nút cùng mã. Nên ghi mã này vào VD |
| M6j | Tính từ 16/11 ⟹ 150.000; +1 ngày 16, −1 ngày 18 | Đúng. Ngày 16, 17 sổ có 6 ghế (D-3) |
| M6k | — | Cần nói rõ (R-7) |

**MUT:** M6a (tháng 12 kỳ vọng 6 ghế), M6d, M6e đỏ đúng. M6b đỏ (400.000 so với 150.000), nên tách theo R-11. M6f đỏ: kỳ vọng 3.200.000, lệch 250.000 > 5 % = 160.000. M6c **chưa chắc đỏ** cho tới khi sửa R-1 và R-6.

**Dựng trên `SpendHarness`:** được, theo cách ở R-8. **[suy]**

## Cần Owner chốt

1. **IT có phải nộp hai bộ tệp cho một lần nâng ghế không?** Bản 0.1 đòi một tệp cho lần mua và một tệp nữa cho việc cấp. Một tệp chỉ gắn được một nơi, nên IT phải tải cùng một ảnh lên hai lần.
   - **Khuyến nghị: nộp một lần, gắn vào lần mua.** Bỏ `completion` khỏi thân gửi. Việc cấp ghi lời _"Nâng ghế, lần mua MUA-…"_, không đòi tệp riêng. DB đã cho việc cấp hoàn tất không cần tệp. Cách này bỏ luôn D-1 và luật không trùng tệp, đổi lại `completeIn` cần một tham số cho phép không có tệp.
   - Phương án kia: giữ hai bộ tệp, sửa theo D-1.
2. **IT ghi trễ qua ngày thanh toán thì hóa đơn đúng có bị báo lệch không?** Ví dụ: ngày thanh toán 17, nâng 16, ghi 18, hãng tính 5 ghế, hệ thống tính 6.
   - **Khuyến nghị: tính đúng.** Khi đếm ghế ở ngày thanh toán D, trừ 1 ở dòng cũ cho mỗi lần mua có `replaces_line_id`, ngày mua ≤ D và ngày ghi > D. Không cần cột mới. Thêm một VD. Hóa đơn đã **ký** trước khi IT ghi vẫn mở phiếu.
   - Phương án kia: giữ như bản 0.1, Finance đóng phiếu tay.

## Chưa soát được

- Không chạy test, migration hay cuộc đua khóa nào. Các ca `40P01` ở D-1, D-2, R-2 là suy từ thứ tự khóa.
- Mã của lát M chưa có trong `int/d6`. Chữ ký `openPurchased`, `openTasks`, `countGrantable` lấy theo PLAN-D6-M 1.0.
- Không đọc hết phần tính tiền trả lại cam kết (`SeatReleaseService.afterGrant`, `afterInPlaceSwitch`), chỉ xác nhận đường gọi giữ nguyên.
- Chưa kiểm giới hạn thời gian giao dịch (`DB_TRANSACTION_TIMEOUT_MS`) với giao dịch dài hơn này.
- Không mở trang của Claude để kiểm ví dụ 258,06 USD, chỉ tính lại số.
- Không soát giao diện FE và nội dung `FE-HANDOFF.md`.
