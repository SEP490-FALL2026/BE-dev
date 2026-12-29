# SPEC Đợt 6 lát M6 — nâng loại ghế giữa kỳ

- **Bản:** 1.0 (29/12/2026), qua ba lượt soát ([egm/35](egm/35-M6-main-0.1-opus-2026-12-29.md), [36](egm/36-M6-light-0.2-opus-2026-12-29.md), [37](egm/37-M6-ready-0.3-opus-2026-12-29.md)), readiness **Đạt**. Mã đối chiếu: `origin/int/d6` `da12508d5`, đọc mã, chưa chạy thật.
- **Quyết định:** `D29-9` (làm, xếp cuối, bỏ riêng được), `D29-12` (ghi một lần là xong), `D29-13` (nộp tệp một lần), `D29-14` (ghi trễ vẫn tính đúng). Luật: `QĐ-115j`, `QĐ-152`. Nợ: 167. PLAN: [PLAN-D6-M6](PLAN-D6-M6.md).
- **Bắt đầu khi:** [lát M](SPEC-D6-M.md) đã vào `int/d6` (CI xanh; không chờ điều phối review, `D29-21`), vì gói này dùng lớp mua gộp của M2 và cách tính số kỳ vọng của M1. **Không** tự gộp gói này vào `int/d6`: để ở nhánh riêng tới khi điều phối review, để bỏ được mà không ảnh hưởng lát M. Lát M chưa xong ngày 03/01/2027 ⟹ dừng, hỏi Owner.

## Chuyện hôm nay

Lan dùng Claude Standard, được duyệt đổi sang Premium, hết ghế Premium. Ở trang của hãng, IT nâng chính ghế của Lan: Lan có Premium **ngay**, hãng chỉ thu **phần chênh** tới hết kỳ. Claude nêu ví dụ nâng 5 ghế khi còn 16/31 ngày: 100 USD × 5 × 16 ÷ 31 = 258,06 USD.

Hệ thống có sẵn cách mua kèm `replacesFromLineId`, nhưng đòi dòng Standard còn ghế trống. Ghế Standard lại đang do Lan giữ, và quyền đó chỉ kết thúc khi việc cấp Premium hoàn tất, mà việc cấp thì cần mua ghế trước. Kết quả luôn là 409. Nếu mua được thì hóa đơn phần chênh vẫn bị so với giá Premium đầy đủ, nên mở phiếu lệch.

## Luật

1. IT nâng ghế ở hãng rồi ghi **một lần**, kèm hóa đơn hoặc ảnh chụp của hãng. Tệp chỉ nộp một lần, gắn vào lần mua; việc cấp ghi lời _Nâng ghế, lần mua MUA-…_ và không đòi tệp riêng. Trong **cùng giao dịch**: ghi mua 1 Premium, cấp Premium cho Lan, kết thúc quyền Standard của Lan, bớt 1 ghế Standard, đóng việc cấp là hoàn tất. Một bước lỗi ⟹ không ghi gì. Đây là cặp `REDUCE −1`, `TOP_UP +1` của `QĐ-115j`; tệp của hãng là bằng chứng ghế cũ đã mất.
2. Kết quả giống khi IT bấm _Cấp_ rồi _Hoàn tất_ một Request đổi gói tại chỗ (`QĐ-152`): cùng cách trả phần cam kết của gói cũ, cùng nhật ký, cùng thông báo cho Lan. Khác một chỗ: việc cấp không có tệp riêng.
3. **Ngày.** Quyền mới bắt đầu và quyền cũ kết thúc **hôm nay**; ghế Standard bớt từ hôm nay. Ngày mua ghi lùi được như mua thường, và là ngày tính tiền phần chênh.
4. **Kiểm theo thứ tự**, dừng ở lỗi đầu tiên:

| Thứ tự | Ca | Kết quả |
| --- | --- | --- |
| 1 | Gửi hơn một mục | `VALIDATION_ERROR`, như nay |
| 2 | IT không phụ trách phòng của Lan | 403, như M2 |
| 3 | Request chưa duyệt, đã có việc cấp, đã mua, không phải của Lan | 422 `ITEM_NOT_PENDING` |
| 4 | Request không phải đổi gói thay cho ghế Lan đang giữ ở **đúng dòng cũ đã nêu**, hoặc hai dòng khác thuê bao | 422 `SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING` |
| 5 | Giá tháng dòng mới không lớn hơn dòng cũ | 422 `REPLACEMENT_NOT_MATCHING`: hạ loại không phải là mua |
| 6 | Ngày mua sai hoặc dòng không còn phục vụ; còn ghế Premium trống; thiếu lý do khi có ghế đang thu hồi | Như M2 khoản 3, 4, 5 |
| 7 | Kỳ thuê bao kế tiếp đã ghi, quyền cũ mới bắt đầu hôm nay, và các ca khác của đổi gói tại chỗ | Mã của nút _Cấp_ |
| 8 | Quyền cũ đang có việc thu hồi | 409 `PROVISIONING.SWITCH_SOURCE_BUSY` |

5. **Hóa đơn của lần mua này:** 1 ghế; số tiền kỳ vọng = (giá tháng mới − giá tháng cũ) × số tháng từ ngày mua tới ngày thanh toán kế, tháng lẻ tính theo số ngày, làm tròn một lần. Gói trả năm còn 7 tháng 10/30 ngày: (2.500.000 − 500.000) × 7,3333 = 14.666.667. Cờ _vượt_ dùng cách tính tháng nguyên như lần mua thường, với giá là phần chênh. Hãng xuất hóa đơn sau ⟹ phần cộng vào tháng sau cũng là phần chênh.
6. Còn ghế Standard thừa mà hãng không đổi thay ⟹ IT mua Premium theo cách thường, ghế Standard về _Trống_ (`QĐ-115j`).
7. **Ghi trễ qua ngày thanh toán vẫn tính đúng.** Nâng ở hãng ngày 16, ngày thanh toán 17, ngày 18 mới ghi. Sổ bớt ghế cũ từ ngày 18, nhưng khi so hóa đơn của ngày 17 thì ghế cũ đã nâng từ ngày 16 **không** được đếm nữa, cả số ghế lẫn số tiền. Hóa đơn đã ký trước khi IT ghi thì phiếu lệch đã mở giữ nguyên. Ghi trễ **sang tháng sau** theo luật chung của mọi lần mua ghế: không nhập được ngày mua của tháng đã đóng, IT nhập mùng 1. Nâng 30/11, ghi 02/12, nhập 01/12 ⟹ hóa đơn kỳ tháng 12 vẫn khớp; riêng tờ phần chênh một ngày mở phiếu lệch (hãng xuất hóa đơn sau thì phiếu mở ở hóa đơn tháng 1).

**Hợp đồng API:** thân gửi không đổi. Câu trả lời giữ hai dòng `changes` (−1 và +1) như nay; `tasks` có một phần tử, cùng khuôn của M2, không thêm trường; việc cấp đó đã hoàn tất. Thêm mã lỗi `SEAT_PURCHASE.REPLACEMENT_NOT_MATCHING`.

## Ví dụ nghiệp vụ

Standard 500.000 đ, Premium 800.000 đ, trả tháng, ngày thanh toán **mùng 1**. Tháng 11 có 30 ngày. Ngày gia hạn 01/12, kỳ kết thúc 31/12, chưa ghi kỳ kế tiếp. Đầu tháng: 5 Standard đều có người dùng từ 02/11, dòng Premium 0 ghế. Mọi VD là test integration.

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-M6a | Lan được duyệt đổi sang Premium | Ngày 16/11 IT ghi nâng ghế, một tệp | 201. Sổ Standard 4, Premium 1; không ghế nào trống; Lan giữ Premium từ 16/11, quyền Standard kết thúc 16/11; việc cấp, Request đã hoàn tất; phần cam kết trả lại của gói cũ **bằng** khi bấm _Cấp_ rồi _Hoàn tất_ cùng ngày |
| VD-M6b | Sau VD-M6a | Hóa đơn lần mua: 1 ghế, đơn giá 800.000 đ, tổng 150.000 đ; ký | Kỳ vọng 150.000 (300.000 × 15/30); khớp, không cờ _vượt_ |
| VD-M6c | Sau VD-M6a | Hóa đơn ghi 400.000 đ (đủ giá Premium); ký | Cờ _vượt_ (trần 300.000); phiếu lệch `EXPECTED_AMOUNT` |
| VD-M6d | Sau VD-M6a | Hóa đơn kỳ tháng 12: 5 ghế, 2.800.000 đ; ký | Khớp ghế và tiền |
| VD-M6e | Như VD-M6a, hãng xuất hóa đơn sau | Hóa đơn tháng 12: 5 ghế, 2.950.000 đ; ký | Khớp (2.800.000 + 150.000), không phiếu lệch; có cờ _vượt_ như lần mua thường của loại thuê bao này |
| VD-M6f | Thuê bao có dòng thứ ba, giá 400.000 đ, 1 ghế trống | IT ghi nâng ghế cho Lan, nêu dòng thứ ba là dòng cũ | 422 `REPLACEMENT_NOT_MATCHING`, không ghi gì |
| VD-M6g | Minh giữ Premium, được duyệt đổi xuống Standard | IT ghi nâng ghế từ dòng Premium | 422 `REPLACEMENT_NOT_MATCHING` |
| VD-M6h | Premium còn 1 ghế trống | IT ghi | 409 `STOCK_AVAILABLE` |
| VD-M6i | Quyền Standard của Lan đang có việc thu hồi mở | IT ghi | 409 `PROVISIONING.SWITCH_SOURCE_BUSY`; không lần mua, không dòng sổ, Request vẫn chờ |
| VD-M6j | Lan được duyệt đổi sang Premium | Ngày 18/11 IT ghi, ngày mua 16/11 | Quyền đổi ngày 18/11; số tiền kỳ vọng của lần mua vẫn 150.000 |
| VD-M6k | Lan đang chờ | Ghi nâng ghế và bấm _Cấp_ kèm mua cho Lan cùng lúc, 20 lượt | Không `40P01`; đúng một dòng quyền Premium, đang chờ hoặc đã bắt đầu; đúng một lần mua |
| VD-M6l | Ngày thanh toán **17**: ngày gia hạn 17/12, kỳ bắt đầu trước 01/11, chưa ghi kỳ kế tiếp. Hãng nâng ghế của Lan ngày 16/11; IT ghi ngày 18/11, ngày mua 16/11 | Hóa đơn kỳ tháng 11, ngày thanh toán 17/11: 5 ghế, 2.800.000 đ; nộp và ký ngày 19/11 | Khớp ghế và tiền |
| VD-M6m | Request mua mới, không phải đổi gói; Premium còn 1 ghế trống | IT ghi, nêu dòng Standard là dòng cũ | 422 `REPLACEMENT_NOT_MATCHING`, không phải `STOCK_AVAILABLE` |

## Đột biến

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-M6a | Không bớt ghế Standard | VD-M6a, VD-M6d |
| MUT-M6b | So số tiền kỳ vọng với giá đầy đủ | VD-M6b |
| MUT-M6c | Bỏ kiểm đúng dòng Lan đang giữ | VD-M6f |
| MUT-M6d | Bỏ kiểm giá mới lớn hơn giá cũ | VD-M6g |
| MUT-M6e | Ghi mua ở giao dịch riêng | VD-M6i |
| MUT-M6f | Phần cộng của hãng xuất sau dùng giá đầy đủ | VD-M6e |
| MUT-M6g | Trần cờ _vượt_ dùng giá đầy đủ | VD-M6c |
| MUT-M6h | Không trừ ghế cũ khi ghi trễ | VD-M6l |
| MUT-M6i | Kiểm ghế trống trước khi kiểm đúng dòng cũ | VD-M6m |
