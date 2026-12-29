# SPEC Đợt 6 lát M6 — nâng loại ghế giữa kỳ

- **Bản:** 0.1 (29/12/2026). **Chưa soát EGM, chưa giao code.** Mã đối chiếu: `origin/int/d6` `da12508d5`, đọc mã, chưa chạy thật.
- **Quyết định:** `D29-9` (làm, xếp cuối, bỏ riêng được), `D29-12` (ghi một lần là xong). Luật: `QĐ-115j`, `QĐ-152`. Nợ: 167. PLAN: [PLAN-D6-M6](PLAN-D6-M6.md).
- **Bắt đầu khi:** [lát M](SPEC-D6-M.md) đã vào `int/d6`, vì gói này dùng lớp mua gộp của M2 và cách tính số kỳ vọng của M1. Lát M chưa vào `int/d6` ngày 03/01/2027 ⟹ hỏi Owner có bỏ gói này không.

## Chuyện hôm nay

Lan dùng Claude Standard, được duyệt đổi sang Premium, hết ghế Premium. Ở trang của hãng, IT nâng chính ghế của Lan: Lan có Premium **ngay**, hãng chỉ thu **phần chênh** tới hết kỳ. Claude nêu ví dụ nâng 5 ghế khi còn 16/31 ngày: 100 USD × 5 × 16 ÷ 31 = 258,06 USD.

Hệ thống có sẵn cách mua kèm `replacesFromLineId`, nhưng đòi dòng Standard còn ghế trống. Ghế Standard lại đang do Lan giữ, và quyền đó chỉ kết thúc khi việc cấp Premium hoàn tất, mà việc cấp thì cần mua ghế trước. Kết quả luôn là 409. Nếu mua được thì hóa đơn phần chênh vẫn bị so với giá Premium đầy đủ, nên mở phiếu lệch.

## Luật

1. IT nâng ghế ở hãng rồi ghi **một lần**, kèm hóa đơn hoặc ảnh chụp của hãng. Trong **cùng giao dịch**: ghi mua 1 Premium, cấp Premium cho Lan, kết thúc quyền Standard của Lan, bớt 1 ghế Standard, đóng việc cấp là hoàn tất. Một bước lỗi ⟹ không ghi gì. Đây là cặp `REDUCE −1`, `TOP_UP +1` của `QĐ-115j`; tệp của hãng là bằng chứng ghế cũ đã mất.
2. Kết quả giống khi IT bấm _Cấp_ rồi _Hoàn tất_ một Request đổi gói tại chỗ (`QĐ-152`): cùng cách trả phần cam kết của gói cũ, cùng nhật ký, cùng thông báo cho Lan.
3. **Ngày.** Quyền mới bắt đầu và quyền cũ kết thúc **hôm nay**; ghế Standard bớt từ hôm nay. Ngày mua ghi lùi được như mua thường, và là ngày tính tiền phần chênh.
4. **Kiểm theo thứ tự**, dừng ở lỗi đầu tiên:

| Thứ tự | Ca | Kết quả |
| --- | --- | --- |
| 1 | Gửi hơn một mục | `VALIDATION_ERROR`, như nay |
| 2 | IT không phụ trách phòng của Lan | 403, như M2 |
| 3 | Request chưa duyệt, đã có việc cấp, đã mua | 422 `ITEM_NOT_PENDING` |
| 4 | Request không phải đổi gói thay cho ghế Lan đang giữ ở **đúng dòng cũ đã nêu**, hoặc hai dòng khác thuê bao | 422 `SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING` |
| 5 | Giá tháng dòng mới không lớn hơn dòng cũ | 422 `REPLACEMENT_NOT_MATCHING`: hạ loại không phải là mua |
| 6 | Còn ghế Premium trống; thiếu lý do khi có ghế đang thu hồi; ngày mua sai | Như M2 khoản 3, 4, 5 |
| 7 | Quyền cũ đang có việc thu hồi, kỳ thuê bao kế tiếp đã ghi, và các ca khác của đổi gói tại chỗ | Mã của nút _Cấp_, _Hoàn tất_ |

5. **Hóa đơn của lần mua này:** 1 ghế; số tiền kỳ vọng = (giá tháng mới − giá tháng cũ) × phần kỳ còn lại từ ngày mua, làm tròn một lần. Cờ _vượt_ dùng cách tính tháng nguyên như lần mua thường, với giá là phần chênh. Hãng xuất hóa đơn sau ⟹ phần cộng vào tháng sau cũng là phần chênh.
6. Còn ghế Standard thừa mà hãng không đổi thay ⟹ IT mua Premium theo cách thường, ghế Standard về _Trống_ (`QĐ-115j`).

**Hợp đồng API:** thân có `replacesFromLineId` thì bắt buộc thêm `completion: { evidence, evidenceDocumentIds }`, là lời ghi và tệp bằng chứng của việc cấp, như thân của nút _Hoàn tất_; không có `replacesFromLineId` mà gửi `completion` ⟹ `VALIDATION_ERROR`. Một tệp chỉ gắn được một nơi, nên hai danh sách tệp không trùng nhau. Câu trả lời giữ hai dòng `changes` (−1 và +1) như nay, `tasks` có một việc ở trạng thái đã hoàn tất.

**Ghi trễ qua ngày thanh toán:** hãng đã tính 4 Standard và 1 Premium ở ngày thanh toán, mà hôm sau IT mới ghi ⟹ hóa đơn tháng đó mở phiếu lệch đúng thực tế, vì hệ thống chưa biết. Finance đóng phiếu với lý do ghi trễ.

## Ví dụ nghiệp vụ

Standard 500.000 đ, Premium 800.000 đ, trả tháng, ngày thanh toán **mùng 1**. Tháng 11 có 30 ngày. Đầu tháng: 5 Standard đều có người dùng, dòng Premium 0 ghế. Mọi VD là test integration.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-M6a | Lan được duyệt đổi sang Premium | Ngày 16/11 IT ghi nâng ghế | 201. Sổ Standard 4, Premium 1; không ghế nào trống; Lan giữ Premium từ 16/11, quyền Standard kết thúc 16/11; việc cấp, Request đã hoàn tất |
| VD-M6b | Sau VD-M6a | Hóa đơn lần mua: 1 ghế, đơn giá 800.000 đ, tổng 150.000 đ; ký | Kỳ vọng 150.000 (300.000 × 15/30); khớp, không cờ _vượt_ |
| VD-M6c | Sau VD-M6a | Hóa đơn ghi 400.000 đ (đủ giá Premium); ký | Cờ _vượt_; phiếu lệch `EXPECTED_AMOUNT` |
| VD-M6d | Sau VD-M6a | Hóa đơn kỳ tháng 12: 5 ghế, 2.800.000 đ; ký | Khớp ghế và tiền |
| VD-M6e | Như VD-M6a, hãng xuất hóa đơn sau | Hóa đơn tháng 12: 5 ghế, 2.950.000 đ; ký | Khớp (2.800.000 + 150.000) |
| VD-M6f | Dòng cũ nêu trong thân không phải dòng Lan đang giữ | IT ghi | 422 `REPLACEMENT_NOT_MATCHING`, không ghi gì |
| VD-M6g | Minh giữ Premium, được duyệt đổi xuống Standard | IT ghi nâng ghế từ dòng Premium | 422 `REPLACEMENT_NOT_MATCHING` |
| VD-M6h | Premium còn 1 ghế trống | IT ghi | 409 `STOCK_AVAILABLE` |
| VD-M6i | Quyền Standard của Lan đang có việc thu hồi mở | IT ghi | Mã của nút _Hoàn tất_; không lần mua, không dòng sổ, Request vẫn chờ |
| VD-M6j | IT ghi ngày 18/11, ngày mua 16/11 | — | Quyền đổi ngày 18/11; số tiền kỳ vọng vẫn 150.000 |
| VD-M6k | Lan đang chờ | Ghi nâng ghế và bấm _Cấp_ cho Lan cùng lúc, 20 lượt | Không `40P01`; Lan có đúng một quyền Premium |

## Đột biến

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-M6a | Không bớt ghế Standard | VD-M6a, VD-M6d |
| MUT-M6b | So hóa đơn với giá đầy đủ | VD-M6b |
| MUT-M6c | Bỏ kiểm đúng dòng Lan đang giữ | VD-M6f |
| MUT-M6d | Bỏ kiểm giá mới lớn hơn giá cũ | VD-M6g |
| MUT-M6e | Ghi mua ở giao dịch riêng | VD-M6i |
| MUT-M6f | Phần cộng của hãng xuất sau dùng giá đầy đủ | VD-M6e |
