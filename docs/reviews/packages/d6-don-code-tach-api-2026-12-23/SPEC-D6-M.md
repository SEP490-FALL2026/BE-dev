# SPEC Đợt 6 lát M — năm chỗ máy chủ lệch nghiệp vụ

- **Bản:** 1.1 (29/12/2026): thêm phần _Báo lời nhắn_ ở M4 theo `D29-19`, `D29-20`; phần thêm đã soát độc lập hai lượt, **Đạt** ([egm/38](egm/38-D6-ready-29-12-opus-2026-12-29.md), [egm/39](egm/39-D6-ready-confirm-opus-2026-12-29.md)). Bản 1.0 đã qua bốn lượt soát, readiness **Đạt** cả năm mục ([egm/33](egm/33-M-ready-0.4-opus-2026-12-29.md), tổng hợp [egm/34](egm/34-M-TONG-HOP-2026-12-29.md)): vai chính ([egm/30](egm/30-M-main-0.1-opus-2026-12-29.md)), vai nhẹ ([egm/31](egm/31-M-light-0.2-opus-2026-12-29.md)), readiness ([egm/32](egm/32-M-ready-0.3-opus-2026-12-29.md)). Mã đối chiếu: `origin/int/d6` `da12508d5`. Ca ghi _chạy thật_ đã chạy trên Postgres; còn lại đọc mã.
- **Quyết định:** `D28-6` → `D28-9`, `D29-3`, `D29-5`, `D29-6`, `D29-10`, `D29-11`, `D29-19`, `D29-20`. Nợ: 160 → 163, 166. PLAN: [PLAN-D6-M](PLAN-D6-M.md).
- **Nâng loại ghế giữa kỳ** (nợ 167) là gói riêng, làm ngay sau lát này trong cùng chat (`D29-21`): [SPEC-D6-M6](SPEC-D6-M6.md).
- **Bắt đầu khi:** `int/d6` đã nhận `dev` ([PLAN-D6](PLAN-D6.md) mục 1c), nên có AI Gói 4; M1 khoản 6 làm cùng M1.
- **Từ dùng:** `K2` là thuê bao dùng chung nhiều ghế, `K1` là gói mua riêng cho một người, `K4` là lô khóa. _Dòng_ là một loại ghế của thuê bao, có giá tháng riêng. _Sổ_ là sổ ghi tăng giảm ghế của dòng; _chưa mở sổ_ ở một ngày nghĩa là ngày mở sổ trống hoặc sau ngày đó. _Đơn giá_ là số in trên hóa đơn; _giá gốc_ là số khai ở thuê bao. _Kỳ thuê bao kế tiếp_ là bản ghi gia hạn đã ghi trước.

| Mục | Chuyện hôm nay | Sau khi sửa |
| --- | --- | --- |
| M1 | Mua thêm ghế rồi thì hóa đơn đúng của các kỳ sau bị báo lệch; hóa đơn sai lại được báo khớp | So với số ghế thật ở ngày thanh toán |
| M2 | Mua gộp ghế cho nhiều người đang chờ luôn bị từ chối | Mua được, mở luôn việc cấp cho từng người |
| M3 | Khai lô khóa dự trữ kèm mã Request thì lỗi 500 | 422 có mã rõ |
| M4 | IT phòng khác nhắn được vào phiếu báo lỗi; lời nhắn không đổi trạng thái thì bên kia không hay biết | Chỉ IT đang phụ trách phòng của người báo; mỗi lời nhắn báo cho bên kia |
| M5 | Ra thông báo theo dõi mới mà người giữ máy không biết | Có thông báo trong ứng dụng |

## M1. Hóa đơn của thuê bao (nợ 166, `QĐ-116av`, `QĐ-115d`, `QĐ-128h`)

**Thực tế ở hãng.** Đầu kỳ hãng tính gộp mọi ghế đang có; OpenAI nêu ví dụ 10 Standard + 5 Premium = 875 USD. Mua thêm giữa kỳ thì thu riêng ngay phần còn lại của kỳ. `QĐ-115d` nhận cả một hóa đơn gộp lẫn nhiều tờ, mỗi tờ một loại ghế.

**Chạy thật trên `dev` 29/12**, thuê bao 5 Standard (500.000 đ) và 5 Premium (800.000 đ):

| Ca | Kết quả hôm nay |
| --- | --- |
| Hóa đơn gộp 10 ghế, 6.500.000 đ | Đúng |
| Mua thêm 2 Premium, hóa đơn kỳ sau 12 ghế, 8.100.000 đ | Sai: mở phiếu lệch `QUANTITY`, số kỳ vọng 10 |
| Như trên, hóa đơn ghi sai thành 10 ghế | Sai: `MATCHED` |
| Thuê bao một loại, 5 ghế mua thêm 2, hóa đơn 7 ghế | Sai: mở phiếu lệch |
| Tờ riêng 5 ghế Premium | Sai: mở phiếu lệch |

Nguyên nhân: số kỳ vọng lấy từ cột số ghế của kỳ thuê bao. Cột này chỉ đổi khi khai hoặc gia hạn, không đổi khi mua thêm.

**Luật**

1. **Số ghế kỳ vọng** của hóa đơn kỳ `K2` = tổng ghế **theo sổ**, ở ngày thanh toán, của các dòng được chọn; không chọn thì mọi dòng chưa bị gỡ. Thuê bao không có dòng ⟹ số ở cột của kỳ, như nay. Có dòng được chọn chưa mở sổ ở ngày đó (dữ liệu cũ): thuê bao một dòng thì lấy cột của kỳ, như nay; nhiều dòng thì **không so** cả số ghế lẫn số tiền, vì cột đó là tổng của mọi dòng, không chia được. Hóa đơn lần mua thêm: số ghế của lần mua. `K1`, `K4`: như nay.
2. **Ngày thanh toán** là ngày thanh toán rơi vào tháng dịch vụ, **dù chưa tới**. Tháng đó không có ngày thanh toán, hoặc ngày đó trước ngày bắt đầu kỳ ⟹ cách tính cũ. Phép so ghế và phép so tiền dùng chung một ngày. Thay luật _ngày chưa tới thì lùi về mùng 1_ của `invoice-period-2026-12-04` S4.2 (`D29-11`): với luật cũ, nộp trước và ký sau ngày thanh toán ra hai số khác nhau. Sổ có thay đổi hẹn trước (ví dụ bớt ghế từ kỳ mới) thì thay đổi đó được tính, vì hóa đơn của hãng cũng tính. Mua thêm ghế giữa lúc nộp và lúc ký mà trước ngày thanh toán ⟹ lúc ký so với số mới: chủ ý.
3. **Hóa đơn nhiều giá** là hóa đơn kỳ `K2` mà các dòng được chọn, chỉ xét dòng có ghế ở ngày thanh toán, có từ hai **giá tháng** khác nhau. Có dòng chưa mở sổ ở ngày đó thì xét giá của mọi dòng được chọn.
   - `unitPriceOriginal` được bỏ trống; lưu trống. Có gửi thì vẫn nhận và lưu, vì FE hiện nay luôn gửi.
   - Không so đơn giá. Phép so tổng tiền theo từng dòng (`QĐ-116ak`, ngưỡng 5 %) giữ nguyên và bắt được sai giá.
4. **Mọi hóa đơn khác bắt buộc có đơn giá.** Hóa đơn kỳ một giá, và mọi lần **nộp lại** hóa đơn không thuộc khoản 3, thiếu đơn giá ⟹ 422 `PURCHASE_INVOICE.UNIT_PRICE_REQUIRED`. Nộp mới hóa đơn mua thêm ghế, của Request, của lô khóa: trường này vẫn bắt buộc ở thân gửi, thiếu ⟹ lỗi kiểm dữ liệu chung, như nay.
5. **Giá gốc của thuê bao** chỉ dùng để so đơn giá khi mọi dòng chưa bị gỡ cùng một giá tháng. Nhiều giá thì một con số chung không đúng cho dòng nào, kể cả hóa đơn mua thêm ghế. Thuê bao không có dòng: như nay. Khoản 3 xét dòng có ghế, khoản này xét mọi dòng, nên có ca phải nhập đơn giá mà không so với gì (mọi ghế đã chuyển hết sang một loại): chủ ý, phép so tổng tiền vẫn bắt sai.
6. **AI điền sẵn:** hóa đơn thuê bao có từ hai dòng gói, dòng nào cũng gắn được với dòng thuê bao, có số lượng và **đọc được đơn giá**, và có ít nhất hai đơn giá khác nhau ⟹ điền **tổng số lượng**, để trống đơn giá, đơn giá **không** nằm trong danh sách ô thiếu. Chỉ cộng dòng gói; dòng tính bù, trả lại, phụ phí không cộng (luật phân loại dòng đang có). Hôm nay cả hai ô đều trống.
7. **Chỗ hiện hoặc chuyển tiếp đơn giá** trả `null` khi trống, không trả 0: chi tiết hóa đơn, phiếu đối chiếu, bản chụp lúc ký, hồ sơ lệch, và hồ sơ rà tài khoản nhận từ hồ sơ lệch.
8. **Đồng tiền** khi bỏ trống đơn giá: đồng tiền của khối quy đổi nếu có, không thì VND. Khối quy đổi ghi VND vẫn bị từ chối.
9. Hóa đơn đã nộp trước khi sửa giữ kết quả so khớp đã lưu. Bị trả lại rồi nộp lại thì tính theo luật mới.
10. **Tiết kiệm thực** (`QĐ-117g`, `QĐ-120e`(3)): ghi một lần cho cả thuê bao, ở tờ khớp được ký đầu tiên của kỳ mới; số này tính từ sổ, không từ tiền của tờ đó. Còn hóa đơn **kỳ** khác, cùng thuê bao, cùng tháng dịch vụ, đang có hồ sơ lệch mở ⟹ chưa ghi; đóng hồ sơ cuối cùng thì ghi. Hóa đơn mua thêm ghế không tính vào đây. Trước khi sửa, tờ riêng một loại ghế luôn mở hồ sơ lệch nên ca này chưa từng xảy ra.

**Không làm:** lưu từng dòng hóa đơn (`QĐ-128h`, `D29-5`).

**Đã đúng sẵn, không sửa:** thêm loại ghế mới giữa kỳ. Sau khi đóng bước khởi tạo dữ liệu, máy chủ chỉ cho thêm dòng 0 ghế (`SUBSCRIPTION_LINE.QUANTITY_VIA_PURCHASE`), ghế có từ ngày mua thêm. VD-M1f giữ hành vi này.

**Hợp đồng API:** `unitPriceOriginal` thành tùy chọn ở xem trước, nộp hóa đơn thuê bao và nộp lại; thành `null` được ở câu trả lời. Cần một migration.

## M2. Mua thêm ghế một lần cho nhiều người (nợ 160, `QĐ-115h`, `QĐ-116aw`, `US-07-15`)

Ba người đã được duyệt đang chờ GitHub, kho hết ghế. IT mua 3 ghế ở trang của hãng rồi ghi vào hệ thống. Hôm nay máy chủ trả 422 `SEAT_PURCHASE.ITEM_NOT_PENDING`, vì đòi mỗi người đã có việc cấp đang mở; mà mở việc cấp lúc kho hết thì buộc mua luôn từng ghế.

**Luật**

1. Nhận thêm một loại mục: người thụ hưởng **của chính Request đó**, Request **đã duyệt, đang chờ cấp**, đúng gói của dòng, chưa có lần mua nào ghi cho họ. Gửi Request của Lan kèm mã của Minh ⟹ `ITEM_NOT_PENDING`: nếu nhận thì quyền xét theo phòng của Minh mà ghế lại cấp cho Lan. Mục đang chờ mà gửi `taskId` cũng bị từ chối như vậy. Mục đã có việc cấp đang mở: **giữ như nay** (chỉ ghi mua, `VD-I1f`, `VD-I1g` của SPEC-D6-I không đổi). Một lần mua được gồm cả hai loại; mỗi phép kiểm số ghế chỉ đếm mục thuộc loại của nó. Mục không thuộc loại nào ⟹ 422 `ITEM_NOT_PENDING` kèm các mục đó, không ghi gì.
2. Với mục đang chờ, trong **cùng giao dịch** với lần mua: mở việc cấp trên đúng thuê bao vừa mua. Kết quả với từng người giống khi IT bấm _Cấp_ kèm mua một ghế: Request sang đang thực hiện, ghế giữ cho người đó, IT vừa mua là người nhận việc, cùng hạn, cùng nhật ký, cùng cách xử lý khi kỳ thuê bao kế tiếp đã ghi và khi đổi gói tại chỗ. IT làm thay thì nhật ký ghi làm thay. Một người lỗi ⟹ không ghi gì cho ai.
3. **Mua tối đa** cho mục đang chờ (`QĐ-115h`): số mục ≤ số người đang chờ gói này − số ghế trống. Quá ⟹ 409 `STOCK_AVAILABLE`. Người chờ đếm toàn công ty, chỉ người cấp được ngay, không tính Request gia hạn; người đã có việc cấp không đếm vì đã giữ ghế. Ghế trống xét theo workspace, ở **hôm nay**. Hai IT mua cùng lúc ở hai workspace khác nhau có thể cùng qua phép kiểm: chấp nhận.
4. **Ngày mua** ghi lùi được như nay. Lần mua có ít nhất một mục đang chờ thì dòng phải còn phục vụ cả ở ngày mua lẫn hôm nay, vì việc cấp mở hôm nay ⟹ không thì 409 `LINE_NOT_PURCHASABLE`. Thuê bao đã ghi hủy nhưng còn chạy ⟹ từ chối như nút _Cấp_ (`NOT_GRANTABLE`).
5. **Lý do:** lần mua có ít nhất một mục đang chờ, có ghế của gói đang thu hồi mà không nêu lý do ⟹ từ chối như nút _Cấp_ (`BR-MF1-09b`). Thân gửi thêm `reason`, tùy chọn. Lần mua chỉ gồm mục đã có việc cấp: không thêm phép kiểm của khoản 4 và khoản này.
6. **Quyền** kiểm trước mọi thứ khác, cho mọi mục, như nay: thiếu quyền với ai ⟹ 403 kèm những người đó, dù mục của họ còn lỗi khác. Người chưa xếp phòng và chưa có việc cấp ⟹ 403.
7. Request tài khoản dịch vụ không mua gộp được, vì phải nhập định danh lúc cấp ⟹ 422 `ITEM_NOT_PENDING`; IT dùng nút _Cấp_.
8. **Lỗi của việc cấp** (đã nghỉ việc, hết hợp đồng, đang giữ gói này, đang đổi gói dở…) trả đúng mã của nút _Cấp_, chi tiết thêm `requestId`, `beneficiaryEmployeeId`.
9. Mua theo bậc áp khoản 1 → 8. Mua kèm đổi loại ghế (`replacesFromLineId`): lát này không đổi hành vi; [SPEC-D6-M6](SPEC-D6-M6.md) sửa sau.
10. Request bị rút, cấp thất bại, nghỉ việc sau khi đã mua: chạy luồng hiện có, ghế thành _Trống_ (`US-07-15` AC-8).

**Hợp đồng API:** thân thêm `reason`. Câu trả lời thêm `tasks: [{ requestId, beneficiaryEmployeeId, taskId, warnings, otherWorkspaces }]`, chỉ gồm việc cấp vừa mở; hai trường cuối như câu trả lời của nút _Cấp_.

## M3. Khai lô khóa (nợ 161)

`purpose` khác `REQUEST` mà có `requestId` ⟹ 422 `LICENSE_LOT.REQUEST_NOT_ALLOWED`, trước khi ghi. Không tự bỏ qua `requestId`, vì có thể IT chọn nhầm mục đích.

## M4. Nhắn trong phiếu báo lỗi phần mềm (nợ 162, `QĐ-118d`)

- Người báo nhắn được như nay.
- IT Admin chỉ nhắn được khi đang phụ trách, hoặc làm thay, phòng của người báo; không thì 403 `SAAS_ISSUE.NOT_IN_CHARGE`. **Không** đòi phiếu đã được giao: phòng vừa có IT mới thì IT đó nhắn được ngay, không chờ lượt giao phiếu hằng giờ.
- IT được giao phiếu nhưng đã hết phụ trách phòng vẫn đọc được (J4 #95), không nhắn được.
- Người làm thay nhắn thì ghi _thay cho ai_, như các lệnh xử lý phiếu.

**Báo lời nhắn (`D29-19`, `D29-20`).** Phiếu báo lỗi là phiếu có trả lời, không phải chat, nên bên kia phải được báo khi có lời mới.

1. Mỗi lời nhắn **không đổi trạng thái** gửi một thông báo trong ứng dụng, mã `SAAS_ISSUE_MESSAGE_ADDED`, cùng giao dịch với lời nhắn. IT nhắn thì báo người báo; người báo nhắn thì báo phía IT.
2. Lời nhắn đưa phiếu từ _Chờ người báo_ về _Đang xử lý_ vẫn chỉ có thông báo đổi trạng thái như nay, không gửi thêm.
3. **Phía IT là ai:** người đang làm thay; không có, hoặc người đó chính là người báo, thì người đang phụ trách phòng của người báo; không có cả hai thì IT được giao phiếu; cũng không có thì không gửi. IT được giao phiếu chỉ dùng khi phòng **không có ai** đang phụ trách hay làm thay; người báo là IT duy nhất xử lý được phòng mình ⟹ không gửi (khoản 4). Luật này áp cho cả ba lời của người báo: nhắn, trả lời câu hỏi, mở lại phiếu. Hôm nay hai loại sau báo cho IT được giao lúc gửi phiếu, dù người đó đã hết phụ trách và không xử lý được nữa (`QĐ-118d`).
4. Không báo cho người vừa tự nhắn. Trưởng phòng không nhận.
5. Thông báo không chứa nội dung lời nhắn, vì có thể lẫn mật khẩu. Tiêu đề: _Phiếu báo lỗi có lời nhắn mới_ (en: _New message on an issue report_). Chữ: _Người báo vừa nhắn trong phiếu {mã}. Mở phiếu để đọc._ và _IT Admin vừa nhắn trong phiếu {mã}. Mở phiếu để đọc._ (en: _The reporter wrote on issue report {mã}. Open it to read._ / _The IT Admin wrote on issue report {mã}. Open it to read._) Bấm vào mở phiếu.

Thông báo lúc gửi phiếu, quá hạn phản hồi, tự đóng phiếu, đổi trạng thái do IT làm: giữ nguyên.

## M5. Ra bản thông báo theo dõi mới (nợ 163, `FR-10.4`, `US-09-03` AC-3, AC-8)

- Cùng giao dịch với lúc phát hành: mỗi người đang giữ ít nhất một máy **có cài bộ thu thập** và **chưa dừng thu** nhận **một** thông báo trong ứng dụng, dù giữ nhiều máy, dù đã từng xác nhận hay chưa, kể cả khi tài khoản đang bị khóa (mở lại thì thấy).
- Cần xác nhận lại: _Thông báo theo dõi có bản mới (số N). Bạn cần xác nhận; số liệu từ máy chưa được nhận cho tới khi bạn xác nhận._ Không cần: _Thông báo theo dõi đã cập nhật nội dung (số N). Bạn không phải làm gì thêm._
- Bấm vào mở danh sách máy của tôi.
- Người giữ máy không cài bộ thu thập, người đã dừng thu: không nhận.

## Ví dụ nghiệp vụ

Giá Standard 500.000 đ, Premium 800.000 đ, trả tháng, ngày thanh toán mùng 5, trừ khi ghi khác. _T_ là tháng dịch vụ đang xét, _T−1_ là tháng trước. Không nói gì về đơn giá thì: hóa đơn nhiều giá bỏ trống, hóa đơn một giá ghi 500.000 đ.

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-M1a | 5 Standard, 5 Premium | Xem trước, nộp hóa đơn gộp 10 ghế, 6.500.000 đ, bỏ trống đơn giá; Finance ký | 200, 201; `MATCHED`; đơn giá `null`; không có phiếu lệch | integration |
| VD-M1b | Như trên, mua thêm 2 Premium ngày 10 tháng T−1 | Hóa đơn tháng T: 12 ghế, 8.100.000 đ; ký | `MATCHED`, kỳ vọng 12, không phiếu lệch | integration |
| VD-M1c | Như VD-M1b | Hóa đơn tháng T ghi 10 ghế, 8.100.000 đ; ký | Phiếu lệch `QUANTITY`, kỳ vọng 12 | integration |
| VD-M1d | Chỉ có Standard, 5 ghế, mua thêm 2 ở tháng T−1 | Hóa đơn tháng T, 7 ghế, 3.500.000 đ: lần đầu bỏ trống đơn giá; lần hai ghi 500.000 đ | 422 `UNIT_PRICE_REQUIRED`; rồi 201, khớp | integration |
| VD-M1e | Như VD-M1a | Tờ riêng dòng Premium: 5 ghế, 800.000 đ, 4.000.000 đ; ký | Kỳ vọng 5, khớp, không phiếu lệch | integration |
| VD-M1f | 5 Standard; ngày 10 tháng T−1 thêm dòng Premium 0 ghế qua API rồi mua gộp 3 ghế | Hóa đơn tháng T−1: 5 ghế, 2.500.000 đ. Hóa đơn tháng T: 8 ghế, 4.900.000 đ; ký cả hai | Cả hai khớp, không phiếu lệch | integration |
| VD-M1g | Như VD-M1a | Đủ 10 ghế nhưng 7.500.000 đ; ký | Phiếu lệch chỉ có `EXPECTED_AMOUNT` | integration |
| VD-M1h | Như VD-M1a, thuê bao có ghi giá gốc 500.000 đ | Hóa đơn gộp, gửi đơn giá 650.000 đ. Hóa đơn mua thêm 1 Premium, đơn giá 800.000 đ, số tiền đúng `expectedAmount` của lần mua | Cả hai nhận, `MATCHED` | integration |
| VD-M1i | Như VD-M1a, hóa đơn USD có khối quy đổi | Bỏ trống đơn giá | Nhận; đồng tiền lưu là `USD`, đơn giá `null` | integration |
| VD-M1j | Ngày thanh toán 15; 10 Standard từ T−1, mua thêm 2 ngày 05 tháng T | Nộp ngày 12, ký ngày 16: 12 ghế, 6.000.000 đ | Khớp cả ghế lẫn tiền ở cả hai lần | integration |
| VD-M1k | Hóa đơn PDF hai dòng: 5 × 500.000 và 5 × 800.000, thêm một dòng trả lại phần chưa dùng −200.000; đích là thuê bao | AI điền sẵn | Số lượng 10; đơn giá trống, không nằm trong ô thiếu | unit |
| VD-M1l | Hóa đơn của VD-M1g | Finance mở phiếu đối chiếu, ký, rồi đóng hồ sơ lệch và chuyển sang rà tài khoản | Dòng đơn giá `null`, không tô lệch; bản chụp lưu được; hồ sơ rà tài khoản tạo được | integration |
| VD-M1m | Trả theo quý, tháng T là tháng trả. 5 Standard, mua thêm 2 ở T−1 | Hóa đơn T: 7 ghế, 10.500.000 đ; ký | Khớp ghế và tiền (7 × 500.000 × 3) | integration |
| VD-M1n | Cột của kỳ 5 ghế, sổ 7 ghế (mua thêm 2 ở T−1). Hóa đơn 7 ghế đã nộp với kỳ vọng 5 (chèn bằng SQL, vì mã mới không tạo ra được), bị Finance trả lại qua API | Nộp lại 7 ghế, 3.500.000 đ | Khớp, kỳ vọng 7 | integration |
| VD-M1o | `link_kind = 'REQUEST'`, đơn giá trống | Ghi thẳng vào DB | `CHECK` từ chối | integration |
| VD-M1p | Trả tháng, ngày thanh toán 15, 10 ghế; đã hẹn bớt 2 ghế có hiệu lực ngày 15 | Nộp ngày 12, hóa đơn 8 ghế, 4.000.000 đ; ký ngày 16 | Khớp cả lúc nộp lẫn lúc ký | integration |
| VD-M1q | Thuê bao đếm theo thành viên, 5 người; IT cấp thêm 1 người ở T−1 | Hóa đơn T: 6 ghế, 3.000.000 đ; ký | Khớp | integration |
| VD-M1r | Hãng xuất hóa đơn sau, trả tháng. T là tháng 11. 5 Standard, mua thêm 2 ngày 10/10 | Hóa đơn tháng 11: 7 ghế, 4.343.011 đ; ký | Khớp: 3.500.000 + 1.000.000 × (22/31 + 4/30) = 4.343.011 | integration |
| VD-M1s | Dữ liệu cũ (dựng bằng SQL): hai dòng, một dòng mở sổ sau ngày thanh toán | Hóa đơn 10 ghế, 6.500.000 đ, bỏ trống đơn giá; ký | Nhận; số ghế kỳ vọng và số tiền kỳ vọng `null`; có cờ `NO_EXPECTED_AMOUNT`, không có `OVER_APPROVED`; không phiếu lệch | integration |
| VD-M1t | Hóa đơn mua thêm ghế bị Finance trả lại | Nộp lại, bỏ trống đơn giá | 422 `UNIT_PRICE_REQUIRED` | integration |
| VD-M1u | Kỳ cũ cam kết 12 tháng, trả tháng, 5 Standard và 5 Premium; gia hạn đúng quyết định (`AS_DECIDED`) còn 4 Standard, 5 Premium. T là tháng đầu của kỳ mới. Tờ Standard ghi 5 ghế, ký trước, mở hồ sơ lệch; tờ Premium đúng | Ký tờ Premium; rồi đóng hồ sơ của tờ Standard | Sau bước một chưa có tiết kiệm thực; sau bước hai có đúng một lần, 6.000.000 đ (1 × 500.000 × 12) | integration |
| VD-M1v | Kỳ mới như VD-M1u. Mua thêm 1 Standard **sau** ngày thanh toán của tháng T; hóa đơn của lần mua đó đang có hồ sơ lệch mở | Hóa đơn kỳ gộp 9 ghế, 6.000.000 đ; ký | Ghi tiết kiệm thực ngay, 6.000.000 đ | integration |
| VD-M2a | Ba Request GitHub của ba người đã duyệt, chờ cấp; kho 0 | IT mua cho cả ba | 201; một lần mua 3 ghế, ba dòng sổ, ba việc cấp do IT đó nhận; ba Request đang thực hiện; kho trống 0 | integration |
| VD-M2b | Ngay sau VD-M2a, người thứ tư được duyệt | IT bấm _Cấp_, không mua | Bị từ chối vì hết ghế | integration |
| VD-M2c | Kho trống 1, ba người chờ | Mua cho cả ba; rồi mua cho hai người | 409 `STOCK_AVAILABLE`; lần hai 201 | integration |
| VD-M2d | Một người đang chờ | Hai IT cùng mua cho người đó, cùng lúc | Một 201, một 422 `ITEM_NOT_PENDING`; đúng một dòng sổ, một việc cấp | integration |
| VD-M2e | Request nhóm ba người | Mua cho hai | Hai dòng đang thực hiện, dòng thứ ba vẫn chờ | integration |
| VD-M2f | Ba người, một người Request chưa duyệt chi | Mua cho cả ba | 422 nêu đúng người đó; không lần mua, không việc cấp nào | integration |
| VD-M2g | Sau VD-M2a, một việc cấp thất bại rồi người xin rút Request | IT đóng việc cấp | Request _đã rút_; kho trống 1; sổ vẫn +3 | integration |
| VD-M2h | Request tài khoản dịch vụ đã sẵn sàng cấp | Mua | 422 `ITEM_NOT_PENDING` | integration |
| VD-M2i | Dòng bán theo bậc, kho 0, một người chờ | Mua bậc 5 ghế | Sổ +5, một việc cấp mở, kho trống 4 | integration |
| VD-M2j | Ba người đang chờ | Mua gộp ba người và bấm _Cấp_ từng người, song song, 20 lượt | Không lỗi `40P01`; không người nào có hai việc cấp | integration |
| VD-M2k | Ngày mua hôm qua, lúc đó kho trống 1, ghế ấy đã cấp; hôm nay kho 0, một người chờ | Mua, ghi ngày hôm qua | 201 | integration |
| VD-M2l | Một ghế của gói đang thu hồi, một người chờ, kho 0 | Mua không lý do; rồi có lý do | Mã của nút _Cấp_; rồi 201 | integration |
| VD-M2m | Hai việc cấp đang mở, một người chờ, kho trống 1 | Mua cho người chờ | 409 `STOCK_AVAILABLE` | integration |
| VD-M2n | Lan đang chờ; Minh đã có việc cấp đang mở, chưa có lần mua; kho 0 | Mua cho cả hai | 201; sổ +2; chỉ mở thêm việc cấp của Lan | integration |
| VD-M2o | Ba người; một người thuộc phòng IT khác và Request cũng chưa duyệt chi | Mua cho cả ba | 403, chỉ nêu người đó | integration |
| VD-M2p | Ba người chờ, người thứ ba đang giữ gói này | Mua cho cả ba | Mã của nút _Cấp_ kèm người thứ ba; không lần mua, không dòng sổ; hai người kia vẫn chờ | integration |
| VD-M2q | Thuê bao đã ghi hủy, còn chạy tới cuối tháng | Mua cho một người chờ | Mã `NOT_GRANTABLE` của nút _Cấp_, không ghi gì | integration |
| VD-M2r | Tú làm thay Hà | Tú mua cho một người chờ | 201; nhật ký mở việc cấp ghi làm thay | integration |
| VD-M2s | Một người chờ, một Request gia hạn đang chờ thực hiện, kho trống 1 | Mua cho người chờ | 409 `STOCK_AVAILABLE` | integration |
| VD-M2t | Người thụ hưởng chưa xếp phòng, chưa có việc cấp | Mua | 403 | integration |
| VD-M2u | Request của Lan, phòng IT khác phụ trách; Minh thuộc phòng của IT Hà | Hà mua, gửi mã Request của Lan kèm mã của Minh | 422 `ITEM_NOT_PENDING`; không lần mua, không việc cấp, Request của Lan vẫn chờ | integration |
| VD-M2v | Hôm qua kho hết; hôm nay một người vừa trả ghế nên kho trống 1; một người chờ | Mua, ghi ngày hôm qua | 409 `STOCK_AVAILABLE` | integration |
| VD-M2w | Kỳ thuê bao kế tiếp đã ghi và đã hết chỗ; hai người chờ, thời hạn dùng của cả hai kéo qua ngày gia hạn; kho 0 | Mua cho cả hai | 201; một lần mua 2 ghế ở kỳ này; ở kỳ kế tiếp giống khi bấm _Cấp_ kèm mua cho từng người: hai lần mua, mỗi lần 1 ghế | integration |
| VD-M3 | Lô mua dự trữ, gửi kèm `requestId` | Khai lô | 422 `LICENSE_LOT.REQUEST_NOT_ALLOWED`, không lô nào được ghi | http, integration |
| VD-M4 | Phiếu của Lan, phòng do IT Hà phụ trách | Hà nhắn; IT Quân phòng khác nhắn; Lan nhắn | 201; 403 `NOT_IN_CHARGE`, không có tin nào thêm; 201 | integration |
| VD-M4b | Phiếu giao cho Hà; phòng chuyển sang IT Quân phụ trách | Hà nhắn; Quân nhắn | 403; 201 | integration |
| VD-M4c | Phiếu gửi lúc phòng chưa có IT, chưa giao ai; Hà vừa được phân phụ trách. Ca hai: Tú làm thay Hà | Hà nhắn; Tú nhắn | 201; 201, có ghi thay cho Hà | integration |
| VD-M4d | Phiếu _Đang xử lý_, Hà phụ trách | Lan nhắn _giờ vẫn lỗi_; rồi Hà nhắn _đang xem_ | Hà nhận một, Lan nhận một `SAAS_ISSUE_MESSAGE_ADDED`; không ai nhận thông báo về lời của mình; trưởng phòng không nhận; tham số không chứa hai câu đó | integration |
| VD-M4e | Phiếu _Chờ người báo_ | Lan nhắn | Phiếu về _Đang xử lý_; Hà nhận đúng một thông báo, là `SAAS_ISSUE_STATE_CHANGED` | integration |
| VD-M4f | Phiếu giao cho Hà; phòng chuyển sang Quân phụ trách | Lan nhắn; phiếu khác đang _Chờ người báo_, Lan trả lời; phiếu khác nữa _Đã giải quyết_, Lan mở lại | Cả ba báo cho Quân; Hà không nhận | integration |
| VD-M4g | Phòng không còn ai phụ trách hay làm thay. Phiếu một giao cho Hà, phiếu hai chưa giao ai | Lan nhắn vào từng phiếu | 201 cả hai; phiếu một báo Hà; phiếu hai không gửi thông báo | integration |
| VD-M4h | Hà là IT phụ trách, không ai làm thay; Hà tự gửi phiếu cho quyền của mình | Hà nhắn | 201, không có thông báo | integration |
| VD-M4i | Tú làm thay phòng của chính mình, Hà vẫn đang phụ trách và dùng được; Tú gửi phiếu cho quyền của mình | Tú nhắn | 201; Hà nhận một thông báo, Tú không nhận | integration |
| VD-M4j | Phiếu của Hà giao cho Quân; sau đó phòng chuyển sang Hà phụ trách, không ai làm thay | Hà nhắn | 201; Quân không nhận, Hà không nhận | integration |
| VD-M5 | Lan giữ hai máy có bộ thu thập, đã xác nhận; Minh giữ máy không cài; Tú đã dừng thu | Phát hành bản cần xác nhận lại | Lan nhận đúng một thông báo, câu _cần xác nhận_; Minh, Tú không nhận | integration |
| VD-M5b | Như trên | Phát hành bản chỉ sửa câu chữ | Lan nhận câu _đã cập nhật_, máy vẫn đã xác nhận | integration |

## Đột biến

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-M1 | Lấy lại cột số ghế của kỳ | VD-M1b, VD-M1c, VD-M1d |
| MUT-M1b | Cộng mọi dòng dù chỉ chọn một | VD-M1e |
| MUT-M1c | Ngày thanh toán chưa tới thì lùi về mùng 1 | VD-M1j, VD-M1p |
| MUT-M1d | Hóa đơn một giá cũng cho bỏ trống đơn giá | VD-M1d |
| MUT-M1e | Vẫn so giá gốc khi nhiều giá | VD-M1h |
| MUT-M1f | Cộng cả dòng trả lại vào số lượng điền sẵn | VD-M1k |
| MUT-M1g | Ghi tiết kiệm thực dù tờ khác còn hồ sơ lệch mở | VD-M1u |
| MUT-M1h | Nhiều dòng chưa mở sổ thì lấy cột của kỳ cho từng dòng | VD-M1s |
| MUT-M1i | Tính cả hóa đơn mua thêm khi tìm hồ sơ còn mở | VD-M1v |
| MUT-M2 | Mua mà không mở việc cấp | VD-M2a, VD-M2b |
| MUT-M2b | Bỏ kiểm mua tối đa / đếm cả người đã có việc cấp | VD-M2c / VD-M2m |
| MUT-M2c | Bỏ kiểm Request đã duyệt | VD-M2f |
| MUT-M2d | Xét ghế trống ở ngày mua | VD-M2v |
| MUT-M2e | Bỏ kiểm quyền / kiểm quyền sau trạng thái Request | VD-M2o |
| MUT-M2f | Bỏ kiểm lý do | VD-M2l |
| MUT-M2g | Ghi mua ở giao dịch riêng | VD-M2p |
| MUT-M2h | Đếm cả Request gia hạn vào người chờ | VD-M2s |
| MUT-M2i | Đếm mục đã có việc cấp chung với mục đang chờ | VD-M2n |
| MUT-M2j | Bỏ kiểm người thụ hưởng là người của Request | VD-M2u |
| MUT-M4 | Chỉ kiểm vai IT Admin / đòi phiếu đã giao | VD-M4 / VD-M4c |
| MUT-M4b | Bỏ lệnh báo lời nhắn | VD-M4d |
| MUT-M4c | Gửi báo lời nhắn cả khi lời đó đổi trạng thái | VD-M4e |
| MUT-M4d | Báo IT được giao thay vì IT đang phụ trách | VD-M4f |
| MUT-M4e | Bỏ kiểm người nhận là người vừa nhắn | VD-M4h |
| MUT-M4f | Người làm thay là người báo mà không chuyển sang người phụ trách / người phụ trách là người báo thì chuyển sang IT được giao | VD-M4i / VD-M4j |
| MUT-M5 | Mỗi máy một thông báo / bỏ lọc bộ thu thập / bỏ lọc đã dừng thu | VD-M5 |
