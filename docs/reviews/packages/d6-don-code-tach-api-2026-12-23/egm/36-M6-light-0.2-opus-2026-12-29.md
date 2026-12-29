# EGM bốn vòng nhẹ, SPEC-D6-M6 0.2 và PLAN-D6-M6 0.2 (reviewer: Opus, chỉ đọc)

- **Mã đối chiếu:** `origin/int/d6` `da12508d5`. Đường dẫn tính từ `src/modules/`, trừ khi ghi khác.
- **Nhãn:** **[mã]** là đã đọc trên mã; **[suy]** là suy luận từ mã, luật hoặc PLAN-D6-M. Không chạy test nào.
- **Kết quả chung:** không có Critical. Có **2 Required** (Z-1, C-1), đều sửa bằng một, hai câu. Còn lại là Nit và một điểm cần Owner chốt.

## Trả lời bốn phần soi kỹ

**1. `replacedNotYetReducedOn` và khoản 7: phép đếm đúng, chỗ gắn trong PLAN chưa đủ (Z-1).**

| Câu hỏi | Kết quả |
| --- | --- |
| Nhiều lần nâng cùng dòng cũ | Đúng. Mỗi lần có Request riêng nên nối 1–1 **[mã]** |
| Dòng sổ sang kỳ mới | Đúng. Kỳ mới có mã dòng mới, `replaces_line_id` trỏ dòng cũ nên không trừ nhầm. Kỳ kế tiếp đã ghi thì lần nâng bị từ chối (`NEXT_PERIOD_RECORDED`) **[mã]** |
| `REDUCE` mang `request_id` qua các `CHECK`, trigger, khóa duy nhất | Qua hết: `basis_request`, `beneficiary_request`, `vendor_tier`, `reason_sign`, `refund_reduce`. `seat_changes_grant_item_key` chỉ áp cho `TOP_UP` + `GRANT` **[mã]** |
| Nơi đọc `seat_changes` theo `request_id` | Có bốn hàm, đều ở `seat-ledger.repo.ts`. `findItemGrant`, `existingTopUpItems`, `topUpPurchaseIdsOfRequest` đã lọc `TOP_UP`. `ofRequests` không lọc nhưng không có nơi gọi. Thu hồi và hoàn tác không đọc theo mã này **[mã]** |
| Ghế mới ở ngày thanh toán | Đã đếm: dòng `GRANT` có `effective_on` = ngày mua, cùng điều kiện `<= D` với phép trừ **[mã]** |
| Số tiền có trừ cùng không | Lúc xem trước và nộp: có. **Lúc ký: không**, nếu làm đúng chữ của PLAN (Z-1) |

**2. Bỏ tệp ở việc cấp: không thấy nơi nào giả định việc cấp hoàn tất luôn có tệp [mã].**
- `ProvisioningEvidenceFilesService.attach` đã có `required: false`, trả `[]` khi không có tệp.
- Danh sách tệp trả rỗng được. `CHECK` của `provisioning_tasks` không đòi tệp.
- Tìm trong `src`, `test`, `scripts`: không có lượt quét _thiếu bằng chứng_ cho việc cấp. Test cũ gọi `write` với mặc định `true` nên giữ nguyên.

**3. Thứ tự kiểm và thứ tự khóa.**
- Thứ tự khóa 1 → 3c → 4 → 6 → 6c → 6d → 7 → 8 → 9 đúng `database-business.md`.
- `lockSeatTarget` khóa kỳ, dòng, gói; kỳ và dòng đã giữ từ bước 5 nên chỉ thêm khóa gói **[mã]**.
- Bước 10 ghi tầng 6d sau tầng 9, nhưng dòng đã khóa sẵn nên không chờ mới **[mã]**.
- Thứ tự kiểm lệch nhỏ ở hai chỗ (C-2, C-3).

**4. Số liệu:** xem bảng VD tính lại. Chỉ VD-M6l thiếu tiền đề (C-1).

---

## Vai 1. Zoom Out

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| Z-1 | Required | PLAN §4 _"`readSubscriptionBilling` trừ số này khỏi `seats`… nên số ghế, số tiền và trần cùng đúng"_ | Câu này chỉ đúng lúc nộp. Theo PLAN-D6-M, `readSubscriptionBilling` chỉ gộp ba lần đọc của `factsOf`, còn đường ký `subscriptionPoolExpectation` giữ riêng. Đường ký đi `subscriptionSource` → `subscriptionLinesSource` → `seatsOfSelectedLines` (`pool-expectation/purchase-invoice-pool-expectation.service.ts:126-150`, `:225`, `:289`), và quyết định phiếu lệch tiền (`purchase-invoice-confirmation.service.ts:118`). Bản chụp đối chiếu cũng đọc đường này (`requests-purchase-invoice-read.api.ts:214`). Ở VD-M6l, lúc ký sẽ ra 5 × 500.000 + 800.000 = 3.300.000, lệch 500.000 > 5 %, nên mở phiếu lệch sai. **[mã; phần sau lát M là suy từ PLAN-D6-M]** | Sửa câu thành: _"Trừ ở **một** hàm đọc ghế ngày thanh toán (`seatsOfSelectedLines` hoặc hàm thay nó ở lát M). Cả `readSubscriptionBilling` lẫn `subscriptionPoolExpectation` (lúc ký, phiếu đối chiếu) phải đọc qua hàm này."_ |
| Z-2 | Nit | PLAN §4, gạch đầu dòng cuối | _"`existingTopUpItems` chỉ được xét dòng `TOP_UP`"_: mã đã lọc sẵn `reason: 'TOP_UP', source: 'GRANT'` (`seat-ledger.repo.ts:239-262`). Coder tưởng còn việc phải làm. **[mã]** | Thay bằng: _"Đã kiểm: các hàm đọc `seat_changes` theo `request_id` đang có nơi gọi đều lọc `TOP_UP`; không phải sửa."_ |

**Phạm vi:** gói không thừa. Migration một cột, hàm thuần tính giá chênh và một phép đọc là mức nhỏ nhất đáp ứng `D29-12`, `D29-13`, `D29-14`. Tái dùng `recordVendor`, `buyForItems`, `openTasks`, `lockSeatTarget` là đúng.

**Kết luận vai 1:** đạt sau khi sửa Z-1.

---

## Vai 2. Inventive Catalyst

**No false compromise detected.** Mâu thuẫn chính là ghế cũ còn người giữ trong sổ tới ngày ghi, còn hãng đã đổi từ ngày mua. Gói giải bằng cách chỉnh lúc so hóa đơn, không ghi lùi sổ. Cách này giữ đúng chi phí phòng và ràng buộc DB.

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| I-1 | Nit | PLAN §4, câu mô tả phép đếm | (a) Câu viết _"cùng `request_id`"_, nhưng `seat_purchases` không có cột này; phải đi qua dòng `TOP_UP` có `seat_purchase_id` **[mã]**. (b) Điều kiện _"`REDUCE` có `effective_on > day`"_ dễ sai khi có dòng thứ hai: `POST /subscription-lines/:id/seat-corrections` nhận `delta` âm kèm `basis` là chính Request đó (`subscription-line-correction.dto.ts:15-27`). Dòng bớt sau này làm lần nâng cũ bị trừ thêm lần nữa **[mã; kịch bản suy, hiếm]** | Ghi: _"Lần mua → dòng `TOP_UP` có `seat_purchase_id` của nó → lấy `request_id`, `beneficiary_employee_id`. Đếm 1 khi `purchased_on <= day` và **không có** dòng `REDUCE` nào ở dòng cũ, cùng hai mã đó, có `effective_on <= day`."_ Đánh đổi: thêm một lượt nối bảng, số dòng nhỏ. |

**Kết luận vai 2:** đạt.

---

## Vai 3. Comprehension

**Gói đề xuất gì.** IT nâng ghế của một người ở trang hãng rồi ghi vào hệ thống một lần, kèm một tệp. Trong một giao dịch, hệ thống mua ghế loại mới, cấp cho người đó, kết thúc quyền cũ, bớt ghế cũ và đóng việc cấp. Hóa đơn lần mua so với phần chênh giá. IT ghi trễ qua ngày thanh toán thì phép so hóa đơn kỳ tự bỏ ghế cũ ra.

**Hệ thống hôm nay, theo tài liệu.** Đã có `replacesFromLineId` nhưng đòi ghế cũ đang trống, mà ghế cũ lại do người cần nâng giữ, nên luôn 409. Nếu mua được, hóa đơn phần chênh vẫn bị so với giá đầy đủ.

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| C-1 | Required | VD-M6l | VD đổi ngày thanh toán thành 17 nhưng tiền đề chung vẫn ghi _"ngày gia hạn 01/12"_. Mã lấy ngày thanh toán từ `renewalDate` (`billingDayOf`, `anchor: period.renewalDate ?? …`). Giữ 01/12 thì ngày so là 01/11, kỳ vọng 5 Standard = 2.500.000. VD đỏ dù mã đúng, và MUT-M6h không còn ý nghĩa. **[mã, tính tay]** | Cột _Cho_ của VD-M6l ghi: _"Ngày thanh toán **17**: ngày gia hạn 17/12, kỳ bắt đầu trước 01/11, chưa ghi kỳ kế tiếp"_. |
| C-2 | Nit | SPEC khoản 4, thứ tự 7 và 8 | Mã kiểm ngược: `validateInPlaceSwitch` xét kỳ kế tiếp đã ghi, quyền mới bắt đầu hôm nay và các ca khác **trước**, việc thu hồi đang mở **sau cùng** (`provisioning-replacement.service.ts:112-125`). Chỉ khác khi hai lỗi xảy ra cùng lúc, không VD nào chạm. Coder đọc sát chữ có thể thêm phép kiểm thừa. **[mã]** | Đổi chỗ hai dòng: thứ tự 7 là _các ca của nút Cấp_, thứ tự 8 là _đang có việc thu hồi_. |
| C-3 | Nit | PLAN §3 bước 4, 5 | Danh sách kiểm thiếu ba điều SPEC có: (a) nơi ném `ITEM_NOT_PENDING` cho `refused` của `plan` và `claimRequests`; (b) mục _đã mua_, tức `existingTopUpItems`; (c) giới hạn ngày mua, tức `assertPurchaseDateWithinBounds`. Thiếu (b) thì gặp khóa duy nhất, ném `SeatLedgerItemGrantedError`, lỗi không bảng HTTP nào nhận nên ra 500. Thiếu (c) thì mất chặn tháng đã đóng, vì `buyForItems` ở đường này chạy với `checkClosedMonth: false`. **[mã]** | Bước 4 thêm: _"`refused` của `plan`, `claimRequests`, và mục có trong `existingTopUpItems` ⟹ `SeatPurchaseItemNotPendingError`"_. Bước 5, gạch thứ ba thêm: _"`assertPurchaseDateWithinBounds`"_. |
| C-4 | Nit | SPEC khoản 6 của bảng thứ tự | Ba lỗi nằm chung một ô, SPEC ghi _ghế trống → lý do → ngày mua_, PLAN ghi _ngày và dòng → ghế trống → lý do_. | Sửa ô SPEC theo PLAN: _"Ngày mua sai hoặc dòng không còn phục vụ; còn ghế Premium trống; thiếu lý do"_. |
| C-5 | Nit | SPEC khoản 7 | Không nói giới hạn tháng. Ngày mua chỉ lùi được tới mùng 1 của tháng này (`seat-ledger.policy.ts`, `assertManualEffectiveOn`). Nâng 30/11, ngày thanh toán 01/12, ghi 02/12 thì không nhập được 30/11. **[mã]** | Xem "Cần Owner chốt". |
| C-6 | Nit | PLAN §3, các số `(4)`, `(6, 6c)`, `(3c)` | Người mới không biết số này là gì. | Thêm trước danh sách: _"Số trong ngoặc là tầng khóa ở `docs/rules/database-business.md`, mục Thứ tự khóa chuẩn."_ |
| C-7 | Nit | PLAN §2, tham số `now` của `completeIn` | Ngày kết thúc quyền cũ tính từ `now`, ngày bớt ghế lấy từ `today` đọc trước giao dịch. Hai mốc khác nhau quanh nửa đêm thì DB từ chối bước 10. **[suy]** | Ghi: _"`now` là đúng mốc đã dùng để tính `today`"_. |

**Kết luận vai 3:** đạt sau khi sửa C-1.

---

## Vai 4. Structural và Style

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| S-1 | Nit | PLAN, cuối tệp | Không có mục _Kiểm trước khi báo xong_ như PLAN-D6-M (`arch:check`, gate, `openapi.json` sinh bằng lệnh, bảng VD ⟹ test, MUT ⟹ dòng đỏ, GAP). | Thêm một dòng: _"Kiểm trước khi báo xong: như PLAN-D6-M; GAP ở `PROGRESS-D6-M6.md`."_ |
| S-2 | Nit | PLAN §1 | Không nhắc skill `create-migration` và mốc lớn hơn migration của M1. | Thêm: _"Dùng skill `create-migration`; mốc lớn hơn mọi migration ở `int/d6`, kể cả của M1."_ |
| S-3 | Nit | PLAN §5 và SPEC khoản 5 | Ca trả năm 14.666.667 đang có trong `seat-purchase-switch-route.service.spec.ts` (_Ca 5_). PLAN bảo viết lại phần này mà không nói giữ số đó, và bảng VD chỉ có trả tháng. **[mã]** | Thêm vào gạch thứ hai của §5: _"giữ ca trả năm 14.666.667"_. |
| S-4 | Nit | PLAN §5, dòng `FE-HANDOFF.md` | Màn việc cấp sẽ hiện danh sách tệp rỗng cho lần nâng ghế. | Thêm: _"việc cấp không có tệp riêng; tệp nằm ở lần mua, lời ghi có mã `MUA-…`"_. |

**Checklist style:** không có lời quảng cáo, từ đệm hay nhận xét chủ quan. Tuyên bố vượt bằng chứng: chỉ câu _"nên số ghế, số tiền và trần cùng đúng"_, đã nêu ở Z-1 (`CALIBRATE`). Liên kết, bảng, thứ tự mã VD và MUT đều khớp giữa hai tệp.

**Kết luận vai 4:** đạt.

---

## Điểm cũ của báo cáo 35

| Mã | Mức cũ | Nay | Ghi chú |
| --- | --- | --- | --- |
| D-1 | Required | Đã đóng | Một tệp, gắn ở bước 2 (tầng 3c), trước tầng 4 |
| D-2 | Required | Đã đóng | Bước 7 khóa cả hai gói trước khi chèn quyền |
| D-3 | Nit, Owner | Đóng chưa đủ | `D29-14` đã vào SPEC khoản 7; đường ký chưa được trừ (Z-1), và còn ca vắt qua tháng (C-5) |
| D-4 | Nit | Đã đóng | Còn nên giữ ca trả năm trong test (S-3) |
| K-1 | Required | Đã đóng | 8 phụ thuộc, có `GrantRequestGateHook` |
| K-2 | Required | Đã đóng | Ghi đúng 503, không chạy lại |
| K-3 | Required | Đã đóng | Thử lại 3 lần, chung hàm bọc |
| K-4 | Nit | Đã đóng | |
| K-5 | Nit | Đã đóng | Ba nơi gọi là đủ: hóa đơn gắn Request của gói `K2` luôn bị từ chối (`refuseK2ByRequest`) **[mã]** |
| K-6, K-7, K-8 | Nit | Đã đóng | |
| R-1 | Required | Đã đóng | Kiểm một chỗ, ở bước 5 |
| R-2 | Required | Đã đóng | `check()` trả sẵn `switchFromAssignmentId`, nên có trước `claimRequests` (`grant.policy.ts:60`) **[mã]** |
| R-3 | Required | Đã đóng | |
| R-4 | Required | Đã đóng cho VD-M6c | Lỗi cùng loại xuất hiện lại ở VD-M6l mới (C-1) |
| R-5, R-6 | Required | Đã đóng | |
| R-7 → R-11 | Nit | Đã đóng | |

Không có điểm nào sửa sai.

## Bảng VD tính lại

| VD | Tính lại | Kết quả |
| --- | --- | --- |
| Ví dụ Claude | 100 × 5 × 16 ÷ 31 = 258,06 | Đúng |
| Khoản 5, trả năm | 2.000.000 × (7 + 10/30) = 14.666.667 | Đúng |
| M6a | Standard 5 − 1 = 4, bốn người giữ; Premium 0 + 1 = 1 | Đúng, trống 0 |
| M6b | 16/11 → 30/11 là 15 ngày; 300.000 × 15/30 = 150.000; trần 300.000 | Đúng, không cờ |
| M6c | 400.000 > trần 300.000; lệch 250.000 > 7.500 | Đúng |
| M6d | 4 × 500.000 + 800.000 = 2.800.000; trần 2.800.000 | Đúng |
| M6e | 2.800.000 + 150.000 = 2.950.000; trần 2.800.000 | Đúng, có cờ |
| M6f | Dòng thứ ba 400.000 < 800.000, nên phép kiểm giá không che | Đúng |
| M6g | Dòng cũ đúng là dòng Minh giữ; 500.000 < 800.000 | Đúng |
| M6h | Trống 1 > người chờ khác 0 | 409 đúng |
| M6i | `openTasks` ném sau khi đã ghi mua, hoàn tác cả giao dịch | Đúng |
| M6j | Tính từ ngày mua 16/11 | 150.000, đúng |
| M6k | _Cấp_ thắng: quyền đang chờ, một lần mua. Nâng ghế thắng: quyền đã bắt đầu, một lần mua | Đúng **[suy]** |
| M6l | Sổ ở ngày 17/11: Standard **5** (bớt từ 18/11), Premium **1** (từ 16/11). Trừ 1 ghế đã nâng ⟹ 4 + 1 = **5**; 4 × 500.000 + 800.000 = **2.800.000**. Gia hạn 17/12 ⟹ trần một tháng 2.800.000, không cờ | Số đúng; thiếu ngày gia hạn (C-1), và phải trừ cả ở đường ký (Z-1) |
| M6m | Request không có `switchFrom` ⟹ `lockSwitchScope` trả `null` ⟹ 422, trước phép kiểm ghế trống | Đúng |

**MUT:**

| MUT | Kết quả khi đột biến | Đỏ đúng VD |
| --- | --- | --- |
| M6a | Standard còn 5; tháng 12 kỳ vọng 6 ghế | Có |
| M6b | Kỳ vọng 400.000 so với 150.000 | Có |
| M6c | Trả 201: dòng thứ ba còn ghế trống nên bớt được | Có |
| M6d | Qua phép kiểm giá, không còn 422 | Có |
| M6e | Lần mua còn lại sau lỗi 409 | Có |
| M6f | Kỳ vọng 3.200.000, lệch 250.000 > 160.000 | Có |
| M6g | Trần 800.000, mất cờ | Có |
| M6h | 6 ghế, 3.300.000 | Có, **sau khi sửa C-1** |
| M6i | 409 thay vì 422 | Có |

## Cần Owner chốt

**Nâng ghế cuối tháng này, sang tháng sau mới ghi thì xử lý thế nào?** Ví dụ: ngày thanh toán mùng 1, nâng ở hãng 30/11, ghi 02/12. Hệ thống không cho nhập ngày mua của tháng đã đóng, vì chi phí phòng tháng đó có thể đã tính. Luật này áp cho mọi lần mua ghế.

- **Khuyến nghị: giữ luật tháng đã đóng, IT nhập ngày mua 01/12.** Hóa đơn tháng 12 vẫn khớp 5 ghế và 2.800.000 đ. Riêng tờ phần chênh một ngày (khoảng 10.000 đ) bị so với cả tháng (300.000 đ) nên mở phiếu lệch, Finance đóng tay. Nhập 02/12 thì hóa đơn tháng 12 cũng lệch. Cần thêm một câu vào SPEC khoản 7 và `FE-HANDOFF.md`.
- Phương án kia: cho nâng ghế ghi lùi sang tháng trước. Phải mở khóa tháng cho riêng luồng này và tính lại chi phí phòng. Việc lớn hơn nhiều, không hợp với hạn 08/01.

## Chưa soát được

- Không chạy test, migration hay cuộc đua khóa nào. VD-M6k và phần không `40P01` là suy từ thứ tự khóa.
- Mã lát M chưa có trong `int/d6`. `readSubscriptionBilling`, `openPurchased`, `openTasks`, `countGrantable` lấy theo PLAN-D6-M 1.0; Z-1 phải kiểm lại trên mã lát M khi có.
- Không đọc phần tính tiền trả lại cam kết (`afterGrant`, `afterInPlaceSwitch`), nên vế _bằng_ của VD-M6a chưa kiểm số.
- Chưa kiểm màn hình FE khi việc cấp không có tệp, và nội dung `FE-HANDOFF.md`.
- Chưa kiểm giới hạn thời gian giao dịch với giao dịch dài hơn này.
- Không mở trang của Claude để kiểm ví dụ 258,06 USD, chỉ tính lại số.
