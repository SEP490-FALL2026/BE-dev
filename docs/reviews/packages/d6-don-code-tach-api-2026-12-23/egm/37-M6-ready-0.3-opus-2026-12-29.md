# Readiness xác nhận lát M6, bản 0.3 (reviewer: Opus, chỉ đọc)

- **Mã đối chiếu:** `origin/int/d6` `da12508d5`. **[mã]** là đã đọc trên mã; **[suy]** là suy luận từ mã hoặc PLAN-D6-M.
- **Kết luận: Đạt.** Không có Critical, không có Required. Còn 5 Nit, sửa bằng chữ, không cần soát lại.

## 1. Đóng điểm cũ của báo cáo 36

| Mã | Mức cũ | Nay | Ghi chú |
| --- | --- | --- | --- |
| Z-1 | Required | Đã đóng | PLAN §4 trừ ở một hàm đọc ghế; nêu đủ ba đường: xem trước và nộp, trần, ký và đối chiếu |
| Z-2 | Nit | Đã đóng | |
| I-1 | Nit | Đã đóng | Nối qua `seat_purchase_id`; điều kiện _không có dòng `REDUCE` nào có `effective_on <= day`_ đúng |
| C-1 | Required | Đã đóng | Gia hạn 17/12 ⟹ ngày thanh toán 17/11; 4 + 1 = 5 ghế, 2.800.000 đ; trần một tháng 2.800.000 đ, không cờ |
| C-2 | Nit | Đã đóng | Thứ tự 7, 8 khớp `validateInPlaceSwitch` **[mã]** |
| C-3 | Nit | Đã đóng | Đủ cả ba phép kiểm |
| C-4 | Nit | Đã đóng | SPEC và PLAN cùng thứ tự |
| C-5 | Nit | Đã đóng | Theo luật tháng đã đóng; xem thêm N-3 |
| C-6, C-7 | Nit | Đã đóng | |
| S-1 → S-4 | Nit | Đã đóng | |

Không có điểm nào sửa sai.

## 2. Câu mới trong PLAN-D6-M

**Đúng với mã, không mâu thuẫn chỗ khác.**

- `subscriptionPoolExpectation` hôm nay đi `subscriptionSource` → `subscriptionLinesSource` → `seatsOfSelectedLines`. Cả lúc ký lẫn `netMismatchOf` của phiếu đối chiếu đều dùng đường này **[mã]**.
- **Ca nhiều dòng chưa mở sổ:** theo PLAN-D6-M, `source` ở ca này **không phải `null`**. Nó là đối tượng `{ kind: 'SUBSCRIPTION', …, purchasedQuantity: null, monthlyPriceMinor: null }`, nên hợp kiểu `source` bắt buộc của `PoolExpectationFacts`. `expectedPoolAmountOf` trả `null`, `evaluatePoolInvoiceExpectation` trả `exceedsThreshold: false`, nên không mở phiếu lệch **[mã]**.
- `ceilingParts` không đi qua đường ký, nên để rỗng không ảnh hưởng gì ở đó **[mã]**.
- **Chỗ dễ trượt:** câu mới nói chung _hàm đọc ghế_, chưa nói chung _cách dựng `source`_. Xem N-1.

## 3. Điểm còn lại

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| N-1 | Nit | PLAN-D6-M, câu mới | Coder có thể cho `seatsOfSelectedLines` trả danh sách rỗng ở ca nhiều dòng chưa mở sổ. Khi đó `subscriptionLinesSource` rơi về `wholeSubscriptionSource`, lấy số ghế và giá ở cột của kỳ rồi so tiền **[mã]**. VD-M1s có bước ký nên bắt được, vì vậy chỉ là Nit. | Thêm: _"và dựng `source` ở cùng một chỗ: ca nhiều dòng chưa mở sổ cũng trả `source` có số lượng, giá `null` ở đường ký, không rơi về cột của kỳ"_. |
| N-2 | Nit | PLAN-D6-M6 §3 bước 2 | _"Gắn tệp vào lần mua"_, nhưng bước 2 chưa có lần mua (tới bước 6 mới ghi). Mã hiện nay gắn tệp vào **dòng** (`owner: { kind: 'SUBSCRIPTION_LINE', id }`), rồi truyền `evidenceDocumentIds` vào `buyForItems` để nhật ký lần mua giữ mã tệp **[mã]**. Lần soát trước tôi đã bỏ sót chỗ này. | Ghi: _"Gắn tệp vào dòng Premium như `attachEvidence` đang làm; mã tệp truyền vào `buyForItems` ở bước 6"_. |
| N-3 | Nit | SPEC khoản 7, câu cuối | _"riêng tờ phần chênh một ngày mở phiếu lệch"_ chỉ đúng khi hãng xuất hóa đơn ngay. Hãng xuất sau thì phần cộng của lần mua ghi 01/12 rơi vào hóa đơn tháng 1: kỳ vọng 2.800.000 + 300.000 = 3.100.000, hóa đơn 2.800.000, lệch 300.000 > 155.000 ⟹ phiếu lệch mở ở đó **[mã, tính tay]**. Không đổi luật đã chốt. | Thêm: _"(hãng xuất hóa đơn sau: phiếu lệch mở ở hóa đơn tháng 1)"_. |
| N-4 | Nit | PLAN-D6-M6 §2, câu cuối | _"DB chỉ đòi lời ghi `evidence`"_ chưa đúng: `20261222000200_it_evidence_text_optional` đã cho `evidence` trống **[mã]**. Không ảnh hưởng, vì `completeIn` luôn có lời ghi. | Sửa: _"DB không đòi tệp; lời ghi `evidence` nếu có thì không được rỗng."_ |
| N-5 | Nit | PLAN-D6-M6 §5, _giữ ca trả năm 14.666.667_ | Ca cũ dựng hai dòng ở **hai thuê bao** (`sub-1`, `sub-2`), nay bị từ chối theo khoản 4 thứ tự 4 **[mã]**. | Thêm: _"dựng lại hai dòng cùng một thuê bao"_. |

## 4. Coder có làm được không

**Được, không còn quyết định thiết kế nào để ngỏ.**

- **Tệp và chữ ký:** đủ cho migration, `workIn`, `completeIn`, `lockSwitchScope`, `purchasePriceMinor`, `replacedNotYetReducedOn`.
- **Thứ tự bước và tầng khóa:** khớp bảng khóa chuẩn. Lần sửa này không đổi thứ tự khóa.
- **Mã lỗi:** mỗi dòng của khoản 4 có mã và chỗ ném.
- **VD và MUT:** mọi MUT có ít nhất một VD đỏ. Số liệu các VD không đổi so với lần tính trước; VD-M6l nay đủ tiền đề.
- **Dựng test:** `sent(person, planId, extra)` và `pretendBusinessToday` có thật **[mã]**.

Lần sửa này không sinh lỗi mới ở mức Required.

## Chưa soát được

- Không chạy test, migration hay cuộc đua khóa nào; VD-M6k là suy luận.
- Mã lát M chưa có trong `int/d6`. Khi lát M vào, coder phải soát lại tên hàm đọc ghế và chữ ký của lớp mua gộp trước khi bắt đầu.
- Chưa kiểm số tiền cam kết trả lại ở VD-M6a (`afterGrant`, `afterInPlaceSwitch`).
- Chưa kiểm giới hạn thời gian giao dịch với giao dịch dài này.
- Không soát màn hình FE và nội dung `FE-HANDOFF.md` hiện có.
