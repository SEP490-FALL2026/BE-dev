# SPEC Đợt 7, gói 7D — 13 việc máy chủ Owner chọn ngày 31/12

- **Bản:** 0.1 (31/12/2026). Đi cùng [PLAN.md](PLAN.md).
- **Quyết định:** `D31-26` (danh sách việc), `D31-28` → `D31-31` (cách làm S1, S6, S12, S2). Luật gốc: `QĐ-60a`, `QĐ-128m`, `QĐ-123b`, `QĐ-117k`, `QĐ-121c`, `QĐ-116ak`, `BR-MF5-04`, `FR-5.13`.
- **Mã đối chiếu:** S1, S3, S4, S6, S9, S12, S13 đọc ở `origin/int/d6` `53900c9be`; S2, S5, S7, S8, S10, S11 đọc ở `origin/dev` `c0765cf00` (phần đọc hóa đơn mới chưa có ở `int/d6`).
- **Đã chạy thử hàm thật** ngày 31/12 cho S5, S7, S10, S11: cột _Nay_ của các việc này là kết quả chạy. Các việc còn lại mới đọc mã.
- **Một migration**, chỉ cho S1. Ngoài S1 không đổi bảng nào.

## 1. Danh sách việc

| Mã  | Việc                                    | Nay sai thế nào                                                      | Vùng                   |
| --- | --------------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| S1  | Finance sửa phân loại thuế trước khi ký | Chỉ ký hoặc trả lại được; database cấm sửa hai cột thuế              | Tiền, migration        |
| S2  | Màn đối chiếu xét giấy hoàn tiền        | IT nhập khoản hoàn 1.500.000 đ thành khoản chi, màn vẫn báo khớp     | Tiền                   |
| S3  | Cờ _ngoài kỳ_ sau khi hủy thuê bao      | Thuê bao tự gia hạn đã hủy cuối tháng 6, hóa đơn tháng 7 không có cờ | Tiền                   |
| S4  | Đếm phòng chưa nộp ngân sách            | Finance đã lập ngân sách thay phòng, phòng vẫn bị nhắc và bị đếm     | Thường                 |
| S5  | Câu loại trừ _ngoài Canva_              | Báo mâu thuẫn dù người xin nói đang có Canva; sai ở cả hai đường     | Thường                 |
| S6  | Trần 20 % dự phòng của phiếu nhiều mục  | Hai mục 15 triệu cùng qua trần 20 triệu                              | Tiền                   |
| S7  | Thuế điền gấp đôi                       | VAT 30.000 đ có ở hai bảng thì ô thuế là 60.000 đ                    | Tiền                   |
| S8  | Đọc lại hóa đơn khi bản cũ rỗng         | Bấm đọc lại vẫn nhận bản rỗng                                        | Thường                 |
| S9  | Hóa đơn kỳ cũ so theo giá của kỳ đó     | Hóa đơn tháng 11 bị so với giá tăng từ tháng 12                      | Tiền                   |
| S10 | Câu _ghế đã bị thu hồi_                 | AI nói mâu thuẫn thì bị bỏ; AI nói khớp thì được nhận                | Thường                 |
| S11 | Dòng mua ghế giữa kỳ                    | Dòng _15/12/2026 – 31/12/2026_ bị coi là dòng gói thường             | Tiền                   |
| S12 | Sửa ngày vào làm đã qua                 | Luôn bị từ chối `HIRE_DATE_LOCKED`                                   | Quyền, dữ liệu cá nhân |
| S13 | Hạn trong thông báo đổi gói             | Ghi hạn của lý do mới, không phải hạn thật của việc thu hồi          | Thu hồi                |

## 2. Luật từng việc

### S1. Finance sửa phân loại thuế

- Route mới `PATCH /purchase-invoices/:id/tax-split`, `operationId` `purchaseInvoiceTaxReclassify`, vai `FINANCE`. Thân: `{ deductibleTax: { amount }, nonDeductibleTax: { amount } }`, VND, cả hai bắt buộc, từ 0 trở lên.
- Chỉ khi hóa đơn còn `SUBMITTED`. Người đã nộp hóa đơn không sửa được (`SAME_PERSON`), như khi ký.
- **Tổng hai ô phải bằng tổng cũ.** Khác ⟹ 422 `PURCHASE_INVOICE.TAX_TOTAL_CHANGED`, kèm `expectedTotal`. Tổng thuế in sai thì vẫn trả lại cho IT.
- Hai ô giống hệt số cũ ⟹ 200, không ghi gì, không có nhật ký.
- Có đổi ⟹ nhật ký `PURCHASE_INVOICE.TAX_RECLASSIFIED` với số trước và sau. Không gửi thông báo.
- Các bước ký sau đó dùng số mới: thực chi, chênh lệch kho, phân bổ 12 tháng của gói cá nhân năm, ảnh chụp đối chiếu. Mã ký đã gửi trước khi sửa vẫn dùng được: mã xác nhận người ký, thư không ghi số tiền.
- **Database:** `purchase_invoices_guard` nới đúng một việc: đổi `deductible_tax_minor`, `non_deductible_tax_minor` khi `state` trước và sau đều là `SUBMITTED` và tổng không đổi. Mọi cột khác, mọi trạng thái khác cấm như cũ.

### S2. Giấy hoàn tiền ở màn đối chiếu

- Ảnh chụp đối chiếu thêm `fileWarnings: ('CREDIT_NOTE' | 'SIGN_UNCERTAIN')[]`, mặc định `[]` để ảnh chụp đã lưu vẫn đọc được.
- `CREDIT_NOTE`: lượt đọc có cờ `creditPaper`, hoặc một trong `netAmount`, `subtotal`, `total` của tệp là số âm. `SIGN_UNCERTAIN`: lượt đọc có cờ `signConflict`. Có cả hai thì trả cả hai, đúng thứ tự trên.
- Có một trong hai cảnh báo ⟹ dòng `net` có `fileMismatch = true`, kể cả khi con số bằng nhau hoặc tệp không đọc ra số. Cột `file` giữ nguyên giá trị đọc được, không đổi dấu.
- Có cảnh báo thì `fileSource` khác `null`, kể cả khi mọi cột `file` trống.
- **Không chặn ký** (`D31-31`). Lượt đọc là OCR, hoặc AI tắt: không có cảnh báo, như nay.

### S3. Cờ _ngoài kỳ_ sau khi hủy

- _Ngày hết hiệu lực_ của thuê bao = `endsOnOfSubscriptionLines(lines)`: có giá trị khi mọi dòng còn tính đều đã đóng.
- Có ngày này và tháng hóa đơn **sau** tháng của ngày đó ⟹ `OUTSIDE_TERM`, dù thuê bao đang để tự gia hạn. Tháng chứa ngày đó vẫn trong kỳ.
- Các luật cũ giữ nguyên. Hóa đơn mua thêm ghế không bao giờ có cờ này, như nay.

### S4. Phòng chưa nộp ngân sách

- _Chưa nộp_ = phòng chưa có đề xuất **và** Cost Center chưa có phiên bản ngân sách của năm ở một trong năm trạng thái `versionedCostCenters` đang dùng.
- Áp cho cả lời nhắc trưởng phòng và con số gửi Finance. Còn 0 phòng thì không gửi.
- Phòng chưa có Cost Center vẫn đếm. Cờ `noProposalSubmitted` ở bảng số liệu nền giữ nguyên: nó nói phòng có tự nộp hay không.

### S5. Câu loại trừ

- Danh sách từ loại trừ dùng chung với `EXCEPTION_WORDS`: _ngoài, ngoại trừ, trừ, except, other than, besides, apart from_.
- **Đường tự dò** (`heldToolReadingOf`): phần chủ sở hữu có từ loại trừ ⟹ không tính là phủ nhận.
- **Đường AI trả lời** (`postCheck`): trong mệnh đề có trích dẫn, từ loại trừ đứng trước tên công cụ đang giữ và sau từ phủ định ⟹ `SILENT`, với cả `CONTRADICTS` và `CONSISTENT`.
- Không có từ loại trừ thì mọi kết quả như cũ.

### S6. Trần 20 % của phiếu nhiều mục

- Khi xét trần, **cộng mọi mục khác còn hiệu lực của phiếu**, không kể thứ tự và không kể đã xác nhận dùng dự phòng hay chưa (`D31-29`, sửa `QĐ-117k`(1) và ca _j_ của gói `budget-lite` **chỉ cho phép xét trần**).
- _Còn hiệu lực_ = đã qua kiểm tra (định nghĩa cũ), hoặc đang chờ xác nhận dùng dự phòng theo `pendingSpendCondition`. Mục bị chặn, trả về, từ chối, rút: không tính.
- Gọi `cost` là tiền mục đang xét, `others` là tổng các mục khác còn hiệu lực, `exempted` là phần của `others` mà phép tính _còn lại_ đang bỏ qua (mục đứng trước chưa xác nhận), `left` là số còn lại của số cơ sở:
  - `overBase = cost + exempted − left`; không lớn hơn 0 thì không xét trần.
  - `draw = min(cost + others, overBase)`; `draw` lớn hơn trần ⟹ chặn `RESERVE_DRAW_OVER_CAP`, lưu `draw`.
- Mục tự nó vừa số cơ sở nhưng làm cả phiếu vượt trần cũng bị chặn, như khi mục trước đã xác nhận (ca _g_ đang có).
- **Không đổi:** cách tính _còn lại_, ba kết quả, thứ tự khóa; kiểm lại lúc xác nhận và lúc duyệt không xét trần (Q-9 = B); Request từng qua lần đầu không xét lại (Q-10 = B); hai phiếu khác nhau không cộng nhau.

### S7. Thuế điền gấp đôi

- Dòng hàng được xếp là thuế có số tiền **bằng** một dòng của bảng thuế ⟹ coi là cùng một khoản, chỉ tính một lần. Ghép từng cặp một: bảng thuế một dòng, bảng hàng hai dòng cùng số thì còn dư một.
- **Ngoại lệ:** đọc được cả `subtotal` lẫn `total`, và `total − subtotal` bằng tổng **chưa** ghép ⟹ là hai khoản thật, giữ cả hai.
- Tiền hàng suy từ `total` trừ thuế dùng tổng thuế sau khi ghép.

### S8. Đọc lại khi bản cũ rỗng

- _Bản rỗng_ = `COMPLETED` và (mã lỗi `AI.OUTPUT_INVALID`, hoặc không giải mã được, hoặc mọi trường đều không có giá trị và không có dòng hàng, dòng thuế nào).
- Yêu cầu đọc gặp bản rỗng ⟹ đổi bản đó sang `FAILED` / `AI.OUTPUT_INVALID` rồi tạo lượt đọc mới, trong cùng giao dịch và dưới cùng khóa tài liệu. Vẫn tính vào hạn 20 lượt mỗi giờ; hết hạn thì bản cũ giữ nguyên.
- Hai người bấm cùng lúc ⟹ một lượt đọc mới. `NOT_READABLE` và bản có dữ liệu: dùng lại như nay.

### S9. Giá của kỳ

- Số kỳ vọng của hóa đơn `K2` dùng giá dòng **của tháng hóa đơn** (`SeatLedgerApi.pricesOfMonth`), không dùng giá hiện tại. Hóa đơn mua thêm ghế, và phần ghế mua tháng trước gộp vào hóa đơn sau: dùng giá của **tháng mua**.
- Áp ở cùng một chỗ cho xem trước, nộp, nộp lại, ký, phiếu lệch và trần đã duyệt.
- Dòng chưa có lịch sử giá thì dùng giá hiện tại, như hàm đang làm.

### S10. Câu _đã bị thu hồi_

- Câu nói ghế của **chính người xin** đã bị thu hồi ⟹ coi như phủ nhận đang giữ.
- Nhận: `<công cụ> [của em|tôi|mình] [đã|vừa|mới] bị thu hồi`, `[đã|vừa|mới] bị thu hồi [ghế|quyền|tài khoản|gói] <công cụ>`; tiếng Anh `<tool> [seat|license|access|account] was|were|has been|have been revoked`. Không dấu cũng nhận.
- **Không** nhận khi trước _bị thu hồi_ có _sắp, sẽ, chưa, không, nếu, có thể, chuẩn bị, đang_, hoặc _will be, is being, not_; hoặc cùng câu có _cấp lại, trả lại, mở lại, restored_.
- Ghế của người khác (_của bạn An_) ⟹ `SILENT`, cả hai chiều. Danh sách từ là danh sách đóng.

### S11. Dòng mua ghế giữa kỳ

- Kỳ in dạng khoảng ngày, chép đúng từ tệp, **ngắn hơn 28 ngày** ⟹ dòng mang `partialPeriod: true` và được xếp `PRORATION`. `period.value` giữ như nay.
- Nhận ngày trước tháng và tháng trước ngày; đọc được cả hai cách mà ra hai độ dài khác nhau thì không đánh dấu. Khoảng không ghi năm mà ngày cuối trước ngày đầu ⟹ ngày cuối thuộc năm sau.
- Hóa đơn có một dòng gói và một dòng mua thêm ⟹ số ghế và đơn giá lấy từ dòng gói, có lý do `PRORATION`.

### S12. Sửa ngày vào làm đã qua

- Route mới `POST /employees/:id/hire-date-corrections`, `operationId` `employeeHireDateCorrect`, vai `SUPER_ADMIN`, không sửa hồ sơ của chính mình. Thân: `{ hireDate, reason }`; `reason` một ô chữ 1 → 500 ký tự sau khi cắt khoảng trắng, ghi cả lý do và căn cứ (`D31-30`).
- Từ chối 422 `EMPLOYEE.ROW_INVALID`, trường `hireDate`:

| Mã                          | Khi                                                |
| --------------------------- | -------------------------------------------------- |
| `HIRE_DATE_NOT_PASSED`      | Ngày đang ghi còn ở tương lai: sửa bằng route cũ   |
| `HIRE_DATE_IN_FUTURE`       | Ngày mới sau hôm nay                               |
| `HIRE_DATE_AFTER_PLACEMENT` | Ngày mới sau ngày đầu tiên người đó được xếp phòng |
| `CONTRACT_END_BEFORE_HIRE`  | Ngày mới sau ngày hết hợp đồng                     |

- Ngày mới bằng ngày cũ ⟹ 422 `EMPLOYEE.UPDATE_EMPTY`.
- Ghi nhật ký `EMPLOYEE.HIRE_DATE_CORRECTED` có ngày trước, sau và `reason`; báo như một lần sửa hồ sơ. **Không tính lại** chi phí, quyền, ngày xếp phòng.
- `PATCH /employees/:id` giữ `HIRE_DATE_LOCKED`. Thủ tục `ops:record-super-admin-event` sửa được ngày đã qua của Super Admin theo cùng bốn luật, vì lệnh đó đã bắt buộc căn cứ.

### S13. Hạn trong thông báo đổi gói

- `OpenedRevocation` thêm `dueOn`: hạn **của tác vụ** sau khi ghi lý do, tức hạn sớm nhất của các lý do còn hiệu lực. Áp cho cả tác vụ mới, tác vụ thêm lý do và lý do đã có sẵn.
- Thông báo `PLAN_SWITCH_OLD_PLAN_REVOKING` dùng hạn này. Không đổi ngày hạn nào trong database.

## 3. Ví dụ nghiệp vụ

| Mã      | Cho                                                                                                                                                                  | Khi                                                                                            | Thì                                                                                                | Mức test    |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------- |
| VD-S1a  | Hóa đơn chờ ký: tiền hàng 10.000.000, không khấu trừ 1.000.000, khấu trừ 0                                                                                           | Finance sửa thành khấu trừ 1.000.000, không khấu trừ 0, rồi ký                                 | Thực chi 10.000.000; ảnh chụp đối chiếu và sổ hóa đơn ghi đúng hai số mới; nhật ký có trước và sau | integration |
| VD-S1b  | Như trên                                                                                                                                                             | Gửi khấu trừ 600.000, không khấu trừ 500.000                                                   | 422 `TAX_TOTAL_CHANGED`, `expectedTotal` 1.000.000, không đổi gì                                   | integration |
| VD-S1c  | Hóa đơn đã ký; hóa đơn đã trả lại                                                                                                                                    | Finance sửa thuế                                                                               | 409 `NOT_SUBMITTED`                                                                                | integration |
| VD-S1d  | Người nộp hóa đơn nay giữ vai Finance; IT Admin                                                                                                                      | Gọi route                                                                                      | 409 `SAME_PERSON`; 403                                                                             | http        |
| VD-S1e  | Hóa đơn chờ ký                                                                                                                                                       | SQL thẳng: đổi tổng thuế; đổi thuế và `state` cùng lệnh; đổi `net_minor`; chuyển thuế giữ tổng | Ba lệnh đầu bị chặn, lệnh cuối qua                                                                 | integration |
| VD-S1f  | Hai số giống số cũ                                                                                                                                                   | Gửi                                                                                            | 200, không có dòng nhật ký                                                                         | integration |
| VD-S1g  | Đã xin mã ký                                                                                                                                                         | Sửa thuế rồi ký bằng mã đó                                                                     | Ký được, dùng số mới                                                                               | integration |
| VD-S2a  | Tệp có `creditPaper`, số trơn 1.500.000; IT nhập 1.500.000                                                                                                           | Finance mở đối chiếu                                                                           | `fileWarnings` `['CREDIT_NOTE']`, dòng `net` `fileMismatch = true`, `file` 1.500.000               | unit, http  |
| VD-S2b  | Tệp in −1.500.000                                                                                                                                                    | Như trên                                                                                       | `CREDIT_NOTE`, `file` −1.500.000                                                                   | unit        |
| VD-S2c  | Tệp có `signConflict`, không đọc ra số                                                                                                                               | Như trên                                                                                       | `['SIGN_UNCERTAIN']`, `net` lệch, `file` `null`, `fileSource` `MODEL`                              | unit        |
| VD-S2d  | Hóa đơn thường, số khớp                                                                                                                                              | Như trên                                                                                       | `[]`, không lệch                                                                                   | unit        |
| VD-S2e  | Ảnh chụp đã lưu trước bản này                                                                                                                                        | Mở hóa đơn đã ký                                                                               | Đọc được, `fileWarnings` `[]`                                                                      | integration |
| VD-S2f  | Ca VD-S2a                                                                                                                                                            | Finance ký                                                                                     | Ký được, ảnh chụp giữ cảnh báo                                                                     | integration |
| VD-S3a  | Thuê bao tháng tự gia hạn, hủy qua route hủy, dòng đóng 30/06/2026                                                                                                   | IT nộp hóa đơn tháng 7; tháng 6                                                                | Tháng 7 có `OUTSIDE_TERM`; tháng 6 không                                                           | integration |
| VD-S3b  | Tự gia hạn, chưa hủy, chưa có kỳ sau, kỳ này hết 30/06                                                                                                               | Nộp tháng 7                                                                                    | Không có cờ, như nay                                                                               | unit        |
| VD-S3c  | Hai dòng, một đóng 30/06, một còn sống                                                                                                                               | Nộp tháng 7                                                                                    | Không có cờ                                                                                        | unit        |
| VD-S3d  | Đã hủy                                                                                                                                                               | Nộp hóa đơn mua thêm ghế                                                                       | Không có cờ, như nay                                                                               | unit        |
| VD-S4a  | Quá hạn nộp; phòng A có phiên bản `DRAFT` do Finance lập, phòng B chưa có gì                                                                                         | Lượt nhắc                                                                                      | Trưởng phòng A không nhận; trưởng phòng B nhận; Finance nhận con số 1                              | integration |
| VD-S4b  | Mọi phòng đã có đề xuất hoặc phiên bản                                                                                                                               | Lượt nhắc                                                                                      | Không ai nhận `BUDGET_SUBMISSION_DEADLINE_PASSED`                                                  | integration |
| VD-S4c  | Phòng chưa có Cost Center                                                                                                                                            | Lượt nhắc                                                                                      | Vẫn được đếm                                                                                       | integration |
| VD-S5a  | Đang giữ Canva; _Em không có công cụ nào của hãng khác ngoài Canva._; _I do not have any tools from other vendors except Canva._                                     | Tự dò                                                                                          | Không báo. _Nay_: `CONTRADICTS`                                                                    | unit        |
| VD-S5b  | Đang giữ Photoshop; _Em không có phần mềm nào của Adobe ngoài Photoshop._                                                                                            | Tự dò                                                                                          | Không báo. _Nay_: `CONTRADICTS`                                                                    | unit        |
| VD-S5c  | Ba câu của VD-S5a, b và _Em không có công cụ nào ngoài Canva_; _Em không có phần mềm nào khác trừ Canva_; _I have no other tool except Canva_                        | AI trả `CONTRADICTS`                                                                           | `SILENT`. _Nay_: `CONTRADICTS`                                                                     | unit        |
| VD-S5d  | _Em không có công cụ nào của Canva._; _Em không có công cụ nào._; _Em không có Canva_                                                                                | Cả hai đường                                                                                   | `CONTRADICTS`, như nay                                                                             | unit        |
| VD-S6a  | Số cơ sở còn 0, dự phòng 100 triệu, trần 20 triệu; phiếu hai mục, mỗi mục 15 triệu                                                                                   | Trình mục 2 kèm xác nhận, rồi trình mục 1                                                      | Mục 2 sang Người duyệt chi; mục 1 bị chặn, `draw` 30 triệu                                         | integration |
| VD-S6b  | Như trên                                                                                                                                                             | Trình cả hai, không xác nhận                                                                   | Mục 1 chờ xác nhận; mục 2 bị chặn, `draw` 30 triệu                                                 | integration |
| VD-S6c  | Như trên                                                                                                                                                             | Trình mục 2 không xác nhận, rồi mục 1                                                          | Mục 1 bị chặn, `draw` 30 triệu                                                                     | integration |
| VD-S6d  | Bộ của ca _j_: còn 10 triệu, dự phòng 20, trần 4; hai mục 13 và 2 triệu                                                                                              | Trình cả hai, không xác nhận                                                                   | Mục 2 bị chặn, `draw` 5 triệu. **Đổi kỳ vọng cũ**: nay mục 2 đi tiếp                               | integration |
| VD-S6e  | Còn 0, trần 20; hai mục 10 và 8 triệu                                                                                                                                | Trình cả hai                                                                                   | Cả hai không bị trần chặn                                                                          | integration |
| VD-S6f  | Còn 0, trần 20; mục 1 đã bị trả về, mục 2 là 15 triệu                                                                                                                | Trình mục 2                                                                                    | Không bị trần chặn                                                                                 | integration |
| VD-S6g  | Hai Request riêng, mỗi cái 15 triệu                                                                                                                                  | Trình cả hai                                                                                   | Không cộng nhau, như nay                                                                           | integration |
| VD-S6h  | Còn 10, trần 20; mục 1 là 15 triệu chưa xác nhận, mục 2 là 2 triệu                                                                                                   | Trình mục 2                                                                                    | Trong số cơ sở, sang Người duyệt chi, `reserve_draw_minor` trống                                   | integration |
| VD-S7a  | Bảng thuế VAT 30.000, bảng hàng có dòng _VAT 10%_ 30.000, không đọc được tổng thuế                                                                                   | Điền sẵn                                                                                       | Không khấu trừ 30.000. _Nay_: 60.000                                                               | unit        |
| VD-S7b  | Như a, có tổng thuế 30.000                                                                                                                                           | Điền sẵn                                                                                       | 30.000, không còn lý do `TAX_MISMATCH`                                                             | unit        |
| VD-S7c  | Bảng thuế 30.000, dòng _PST tax_ 30.000, `subtotal` 300.000, `total` 360.000                                                                                         | Điền sẵn                                                                                       | 60.000, như nay                                                                                    | unit        |
| VD-S7d  | Bảng thuế 30.000; bảng hàng hai dòng thuế 30.000 và 15.000                                                                                                           | Điền sẵn                                                                                       | 45.000                                                                                             | unit        |
| VD-S7e  | Như a, không có `subtotal`, `total` 330.000                                                                                                                          | Điền sẵn                                                                                       | Tiền hàng 300.000                                                                                  | unit        |
| VD-S8a  | Bản đọc `COMPLETED`, lỗi `AI.OUTPUT_INVALID`                                                                                                                         | IT bấm đọc lại cùng tệp, cùng đích                                                             | Lượt mới `PENDING`, mã khác; bản cũ `FAILED`                                                       | integration |
| VD-S8b  | Bản đọc không lỗi nhưng không có giá trị nào                                                                                                                         | Như trên, đổi đích                                                                             | Lượt mới                                                                                           | integration |
| VD-S8c  | Bản đọc chỉ có số hóa đơn                                                                                                                                            | Bấm đọc lại                                                                                    | Dùng lại bản cũ                                                                                    | integration |
| VD-S8d  | Bản rỗng, đã hết 20 lượt                                                                                                                                             | Bấm đọc lại                                                                                    | `RATE_LIMITED`, bản cũ vẫn `COMPLETED`                                                             | integration |
| VD-S8e  | Bản rỗng                                                                                                                                                             | Hai yêu cầu cùng lúc                                                                           | Đúng một lượt mới                                                                                  | integration |
| VD-S9a  | 10 ghế, 100.000 đ; ngày 10/12 đổi giá 120.000                                                                                                                        | Ngày 15/12 nộp hóa đơn tháng 11 số tiền 1.000.000                                              | Kỳ vọng 1.000.000, không lệch, ký không mở phiếu lệch                                              | integration |
| VD-S9b  | Như trên                                                                                                                                                             | Nộp hóa đơn tháng 12 số tiền 1.000.000                                                         | Kỳ vọng 1.200.000, có lệch                                                                         | integration |
| VD-S9c  | Mua thêm 2 ghế ngày 15/11, kỳ thanh toán ngày 1, giá đổi như trên                                                                                                    | Nộp hóa đơn mua ghế ngày 15/12                                                                 | Kỳ vọng 106.667 đ (16/30 tháng, giá 100.000)                                                       | integration |
| VD-S9d  | Dòng chưa từng đổi giá                                                                                                                                               | Nộp tháng bất kỳ                                                                               | Như nay                                                                                            | unit        |
| VD-S10a | _Ghế Canva của em đã bị thu hồi_; _Canva của em bị thu hồi tuần trước_; _Em vừa bị thu hồi ghế Canva_; _Ghe Canva cua em da bi thu hoi_; _My Canva seat was revoked_ | AI trả `CONTRADICTS`; trả `CONSISTENT`                                                         | `CONTRADICTS`; `SILENT`. _Nay_ ngược lại: `SILENT`; `CONSISTENT`                                   | unit        |
| VD-S10b | _Ghế Canva của em sắp bị thu hồi_; _… chưa bị thu hồi_; _… đã bị thu hồi rồi được cấp lại_                                                                           | AI trả `CONTRADICTS`                                                                           | `SILENT`                                                                                           | unit        |
| VD-S10c | _Ghế Canva của bạn An đã bị thu hồi_                                                                                                                                 | AI trả cả hai kiểu                                                                             | `SILENT`                                                                                           | unit        |
| VD-S11a | Dòng gói 3 ghế 100.000, kỳ 12/2026; dòng 2 ghế, kỳ _15/12/2026 – 31/12/2026_                                                                                         | Đọc và điền sẵn                                                                                | `PLAN`, `PRORATION`; số ghế 3, đơn giá 100.000. _Nay_: hai dòng gói, số ghế trống                  | unit        |
| VD-S11b | _15/12 – 31/12_; _Dec 15 – Dec 31, 2026_; _12/15/2026 – 12/31/2026_; _20/12 – 05/01_                                                                                 | Đọc                                                                                            | Đều `partialPeriod`                                                                                | unit        |
| VD-S11c | _01/12/2026 – 31/12/2026_; _15/12/2026 – 14/01/2027_; _12/2026_; _01/02/2027 – 28/02/2027_                                                                           | Đọc                                                                                            | Không đánh dấu                                                                                     | unit        |
| VD-S11d | Khoảng ngày AI trả không có trong tệp                                                                                                                                | Đọc                                                                                            | Không đánh dấu                                                                                     | unit        |
| VD-S12a | Vào làm 16/12/2026, xếp phòng từ 16/12; hôm nay 31/12                                                                                                                | Super Admin sửa thành 15/12, có lý do                                                          | Lưu 15/12; ngày xếp phòng vẫn 16/12; nhật ký có trước, sau, lý do                                  | integration |
| VD-S12b | Như trên                                                                                                                                                             | Sửa thành 17/12; thành 02/01/2027                                                              | `HIRE_DATE_AFTER_PLACEMENT`; `HIRE_DATE_IN_FUTURE`                                                 | integration |
| VD-S12c | Như trên                                                                                                                                                             | Thiếu lý do hoặc toàn khoảng trắng                                                             | 422 `VALIDATION_ERROR`                                                                             | http        |
| VD-S12d | Vào làm 10/01/2027                                                                                                                                                   | Gọi route mới                                                                                  | `HIRE_DATE_NOT_PASSED`                                                                             | integration |
| VD-S12e | Hồ sơ của chính Super Admin; người gọi là IT Admin                                                                                                                   | Gọi route mới                                                                                  | 403 `SELF_CHANGE_FORBIDDEN`; 403                                                                   | http        |
| VD-S12f | Như a                                                                                                                                                                | `PATCH /employees/:id` đổi `hireDate`                                                          | `HIRE_DATE_LOCKED`, như nay                                                                        | unit        |
| VD-S12g | Ngày vào làm của Super Admin đã qua                                                                                                                                  | Lệnh `ops:record-super-admin-event` có căn cứ, ngày sớm hơn                                    | Lưu được                                                                                           | integration |
| VD-S13a | Gói cũ đang thu hồi, hạn 31/12/2026; đổi gói cấp xong 31/12                                                                                                          | Hệ thống báo người dùng                                                                        | Thông báo ghi 31/12/2026                                                                           | integration |
| VD-S13b | Gói cũ chưa có tác vụ thu hồi                                                                                                                                        | Như trên                                                                                       | Hạn là 2 ngày làm việc sau, như nay                                                                | unit        |
| VD-S13c | Tác vụ cũ có hạn muộn hơn                                                                                                                                            | Như trên                                                                                       | Hạn của lý do đổi gói, vì sớm hơn                                                                  | integration |

## 4. Đột biến phải bị bắt

| Mã      | Sửa mã thành                                                                                             | Test phải đỏ                           |
| ------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| MUT-S1  | Bỏ kiểm tổng ở service; bỏ kiểm tổng ở trigger; bỏ điều kiện `SUBMITTED` ở trigger; bỏ `SAME_PERSON`     | VD-S1b; VD-S1e; VD-S1e; VD-S1d         |
| MUT-S2  | Bỏ `creditPaper`; bỏ `signConflict`; chỉ thêm cảnh báo, không đánh dấu lệch; bỏ giá trị mặc định         | VD-S2a; VD-S2c; VD-S2a; VD-S2e         |
| MUT-S3  | Bỏ ngày hết hiệu lực; so `>=` tháng; lấy dòng đóng đầu tiên                                              | VD-S3a; VD-S3a; VD-S3c                 |
| MUT-S4  | Chỉ bỏ ở lời nhắc, giữ ở con số                                                                          | VD-S4a                                 |
| MUT-S5  | Chỉ sửa đường tự dò; coi mọi câu có _không có công cụ nào_ là loại trừ                                   | VD-S5c; VD-S5d                         |
| MUT-S6  | Trả lại `ticket_position <`; bỏ mục chưa xác nhận; bỏ `exempted`; cộng cả mục bị trả về; cộng phiếu khác | VD-S6a; VD-S6b; VD-S6d; VD-S6f; VD-S6g |
| MUT-S7  | Bỏ ghép; bỏ ngoại lệ; ghép một dòng bảng thuế với mọi dòng cùng số                                       | VD-S7a; VD-S7c; VD-S7d                 |
| MUT-S8  | Kiểm rỗng sau `sameTarget`; chỉ xét mã lỗi; đổi bản cũ trước khi trừ lượt                                | VD-S8a; VD-S8b; VD-S8d                 |
| MUT-S9  | Dùng giá hiện tại; dùng giá tháng nộp cho mua ghế                                                        | VD-S9a; VD-S9c                         |
| MUT-S10 | Bỏ danh sách _sắp, chưa_; bỏ điều kiện của chính mình                                                    | VD-S10b; VD-S10c                       |
| MUT-S11 | Ngưỡng 28 thành 32; bỏ điều kiện chép đúng; bỏ qua năm sau                                               | VD-S11c; VD-S11d; VD-S11b              |
| MUT-S12 | Bỏ kiểm ngày xếp phòng; mở khóa ở `PATCH`; không lưu lý do                                               | VD-S12b; VD-S12f; VD-S12a              |
| MUT-S13 | Dùng lại hạn vừa tính                                                                                    | VD-S13a                                |

## 5. Không làm

- Ba nhóm việc Owner đã bỏ trong `D31-26`. Màn FE.
- S1: đổi tổng thuế, đổi tiền hàng, sửa sau khi ký.
- S3: tính lại cờ của hóa đơn đã nộp trước khi hủy; cờ ghi lúc nộp, như mọi cờ khác.
- S9: hóa đơn `K2` nộp theo Request (đường cũ, nay đã cấm nộp mới).
