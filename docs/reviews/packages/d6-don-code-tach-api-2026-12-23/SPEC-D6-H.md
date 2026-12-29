# SPEC Đợt 6 lát H — hóa đơn

- **Bản:** 1.0 (29/12/2026): H1, H3, H4, H5 đã code; **H2 soát lại trên `int/d6` `92e277641` và `dev` `c58fd1aa1`**, giao Neon. Bản 0.9 qua EGM hai lượt ([tổng hợp](egm/00-TONG-HOP.md)). Owner đã duyệt thiết kế (`D25-37` điểm 6, 11). Mã đối chiếu: `origin/dev` `f40d30661`, đọc tĩnh.
- **Quyết định:** `D24-5`, `D24-8`, `D24-11`. Đã đóng: #3, #6, #7 (`D24-7`, `D24-9`, `D24-10`). Dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Bắt đầu khi:** theo [PLAN-D6](PLAN-D6.md) mục 1a. H1, H3, H4, H5 làm khi lát F đã vào `int/d6-dev`, và **trước** lát B vì cùng sửa `purchase-invoice/`. **H2 làm sau lát B, sau khi `int/d6` đã nhận `dev` (PLAN-D6 mục 1c) và đã có M1 của lát M** (`D26-3`, `D29-21`): mọi chỗ H2 nói _xem trước_, _nộp_ là tám route mới của lát B (SPEC-D6 mục 5).

## H1. Lô khóa quá hạn chưa có hóa đơn (nợ #2)

**Lỗi.** Lượt quét giờ đã mở **tác vụ hóa đơn** cho lô (`collectUnpaidLotCandidates`), nhưng màn _kỳ này chưa có hóa đơn_ và số đếm ở tổng quan IT (`pageFor`, `countOf`) chỉ gộp thuê bao và Request `K1`. Lô mua ngày 01/11 chưa có hóa đơn có tác vụ mà không có dòng ở màn đó.

**Luật.** Danh sách và số đếm gồm thêm lô khóa: mua trong 12 tháng gần đây, có giá mua khác 0, chưa có hóa đơn đã nộp hoặc đã ký. Mỗi lô một dòng: `linkKind = LICENSE_LOT`, `licenseLotId` (trường mới, `null` ở mọi dòng khác), ngày trả = ngày mua, tháng = tháng mua, nhãn `NEW_PURCHASE`, `requestId`, `subscriptionId`, `department`, `periodIndex`, `periodCount` = `null`. Như các dòng khác, lô chỉ hiện khi **đã qua hạn nộp**: ngày làm việc thứ năm kể từ ngày mua (`invoiceDueDate`, hạn mà tác vụ đang dùng). Lô giá 0 (nhận miễn phí) không hiện.

**Ai thấy.** Finance thấy hết. IT Admin thấy đúng những lô mà **tác vụ hóa đơn của lô sẽ giao cho họ**: lô mua cho một Request thì IT đang phụ trách phòng của Request, lô khác thì IT phụ trách lô còn dùng được. Không xác định được ai ⟹ chỉ Finance thấy.

Màn danh sách và lượt quét phải ra cùng kết quả:

- **Một** hàm tìm lô còn thiếu hóa đơn cùng hạn nộp; lượt quét và màn danh sách cùng gọi. Lượt quét mở tác vụ ngay cả khi chưa tới hạn; danh sách và số đếm chỉ lấy lô đã quá hạn.
- **Không** thêm lô vào `unpaidPeriods()`: hàm này nuôi lượt quét, thêm vào thì mỗi lô bị xét hai lần.
- Đổi hành vi có chủ đích: lượt quét thôi mở tác vụ cho lô giá 0. `evaluateLotStates` trả `NOT_OWED` cho lô giá 0 (nay trả `UNPAID`), nên lượt quét kế tiếp đóng tác vụ đang mở với lý do `ENDED`. Thứ tự xét: lô không tồn tại ⟹ `NOT_OWED`; đã có hóa đơn ⟹ `COVERED`; giá 0 ⟹ `NOT_OWED`; còn lại ⟹ `UNPAID`.
- Lô được sửa giá từ 0 thành khác 0 khi ngày mua còn trong 12 tháng (kể cả đúng ngày thứ 12 tháng): tác vụ đã đóng `ENDED` của lô đó **mở lại**. Chỉ áp cho lô khóa; thuê bao và Request giữ luật cũ (đã `ENDED` thì không mở lại).
- Giá trị `LICENSE_LOT` là mới trong hợp đồng API ⟹ báo FE.

## H2. Tên hãng trên hóa đơn khác nhà cung cấp (nợ #4, `D24-8`)

AI đã trả `sellerName` nhưng BE chưa đọc. Hóa đơn ghi tên hãng khác với nhà cung cấp của thuê bao, lô hoặc gói ⟹ **cảnh báo, không chặn**.

**Luật.**

1. Tên người bán lấy từ bản AI đã đọc **của chính tệp hóa đơn**, và chỉ khi tên có nguyên văn trong văn bản hóa đơn. BE tự tra theo tệp; **không** nhận tên hay cờ từ FE.
2. Dùng chung **quy tắc chọn bản đọc** của bảng đối soát, tính tại lúc xem trước và lúc nộp: hai công tắc `AI_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED` cùng bật; bỏ bản đọc bằng OCR; lấy tệp đứng trước nhất còn bản đọc hoàn tất. Bản được chọn không có tên đã xác minh ⟹ `null`, **không** nhảy sang tệp sau. Không có bản đọc ⟹ không cảnh báo.
3. So sau chuẩn hóa: bỏ dấu, chữ thường, thay dấu câu bằng khoảng trắng, gộp khoảng trắng, rồi bỏ các cụm pháp nhân ở **đầu hoặc cuối** tên, cụm dài trước, lặp tới khi hết (`inc`, `llc`, `ltd`, `co`, `corp`, `pte`, `gmbh`, `công ty`, `tnhh`, `cổ phần`, `cp`, `opco`). Tên này chứa trọn tên kia theo chuỗi từ liền nhau ⟹ coi là khớp. `sellerName` trả nguyên chữ trên hóa đơn. Một trong hai tên rỗng sau chuẩn hóa ⟹ coi là khớp.
4. Không khớp ⟹ cờ `SELLER_NAME_DIFFERS` trong `flags`, kèm `sellerName`. Hiện cho IT lúc xem trước và cho Finance lúc ký.
5. **Chốt lúc nộp:** cờ và tên lưu cùng hóa đơn, sau đó không đổi dù nhà cung cấp đổi tên hay AI đọc xong muộn. Các ô khác của bảng đối soát vẫn chọn bản đọc như nay, nên có thể đến từ tệp khác. Nộp lại tính lại theo tệp mới. Hóa đơn cũ: `sellerName = null`.
6. Cờ không đổi trạng thái, không vào điều kiện nộp, ký hay phiếu lệch. IT sửa tay không tắt được cờ.

**API.**

- Xem trước nhận thêm `documentIds?`, trần như lúc nộp; thiếu hoặc rỗng ⟹ không có cờ này. Kiểm trùng, người tải, mục đích, trạng thái chờ gắn như lúc nộp, cùng mã lỗi, nhưng không ghi gì. Hiện xem trước có tệp đang bị 422, nay được nhận.
- Xem trước và chi tiết trả `sellerName: string | null`.
- Kết quả đọc hóa đơn của AI thêm `fields.sellerName` (có thể vắng ở bản đọc cũ).
- Trần số cờ (`PURCHASE_INVOICE_FLAGS_MAX`) nâng từ 3 lên 4, ở **cả hai** nơi: hóa đơn và ảnh chụp đối soát. Sót nơi sau thì Finance không ký được hóa đơn có cờ mới.

**Migration.** `purchase_invoices.seller_name` (`TEXT NULL`), thêm vào hàm chặn sửa của bảng.

Thêm giá trị enum trả về ⟹ báo FE: đặt nhãn cho `SELLER_NAME_DIFFERS`, kèm `sellerName`; gặp mã lạ thì hiện chính mã đó.

## H3. Gói `K1` năm cũ (nợ #8, #9, `D24-11`)

Khai gói `K1` năm mới đã bị chặn (`PLAN.K1_ANNUAL_NOT_OFFERED`). Gói còn sót trong danh mục:

- **#8 Request mới** cho gói `K1` có `referenceCommitmentMonths = 12` ⟹ từ chối 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`, xét **ngay sau** `APPLICATION_RETIRED` và theo đúng cách của lỗi đó ở mọi đường:
  - gửi đơn, gửi nháp, xem trước, kiểm nhóm, gửi nhóm: 409;
  - phiếu nhiều gói: 422 `REQUEST_TICKET.ITEMS_REFUSED`, dòng bị chặn có `reason = PLAN_NOT_OFFERED` (giá trị mới), không ghi dòng nào;
  - danh mục xin phần mềm không hiện gói đó, ở cả danh sách, số gói của ứng dụng và chi tiết; ứng dụng chỉ còn gói này thì không hiện.

  **Request đã gửi từ trước** chạy tiếp như lịch sử (`QĐ-129f`): bị trả về rồi gửi lại vẫn được, vì là cùng một Request. **Tiếp tục dùng** quyền đang có vẫn được. Luồng này cũng gọi `assess`, nên phải truyền cờ rõ ràng, không đoán theo dữ liệu.
- **#9 Đổi kiểu cấp** của gói `K1` năm (sang `K2` hoặc khác) khi còn quyền đang chạy ⟹ 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`, mã đang dùng cho đổi 12 sang 1 tháng. Không còn quyền nào ⟹ cho đổi như nay. Đang chạy = chưa kết thúc hôm nay, gồm quyền đã hủy gia hạn còn trong kỳ đã trả.

## H4. Đóng phiếu lệch hóa đơn có chứng từ (nợ #88)

`POST /invoice-discrepancies/{id}/closure` nhận thêm `evidenceDocumentIds?` (0–3 tệp), gắn trong cùng giao dịch đóng phiếu. Tùy chọn, không đổi luật đóng. Kết quả đóng và chi tiết phiếu trả `evidenceFiles`, cùng dạng với danh sách chứng từ hiện có; phiếu không có tệp trả `[]`. Từ 4 tới 20 tệp, trùng tệp, tệp không dùng được ⟹ 422 `EVIDENCE_FILE_INVALID`; thân sai dạng hoặc trên 20 phần tử ⟹ 422 `VALIDATION_ERROR` như mọi nơi. Mọi lỗi đều để phiếu **còn mở**.

- Mục đích tệp mới `INVOICE_DISCREPANCY_EVIDENCE`, chủ sở hữu mới `INVOICE_DISCREPANCY`; vai được tải lên: `FINANCE`.
- **Ai đọc tệp:** đúng những người đọc được phiếu. Finance đọc mọi phiếu; IT đọc phiếu của hóa đơn mình đã nộp hoặc của phòng mình phụ trách. Chỉ có vai `SUPER_ADMIN` thì không đọc được phiếu nên cũng không đọc được tệp. Hai API danh sách tệp và cấp link hiện chỉ cho `IT_ADMIN`, `SUPER_ADMIN` ⟹ thêm `FINANCE`; Finance **không** vì thế đọc được chứng từ của loại chủ sở hữu khác.
- **Hai migration:** thêm hai giá trị enum trước; dựng lại hai CHECK `document_attachments_evidence_purpose`, `document_attachments_purpose_fits_owner` sau, giữ đủ mọi giá trị cũ. Phiếu đã đóng không được UPDATE, nên quan hệ chỉ nằm ở `document_attachments`.

## H5. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #12 | Tìm người nhận tác vụ hóa đơn (`InvoiceTaskRecipientService.loadContext`) đang hỏi người phụ trách **từng thuê bao một** ⟹ đọc một lần cho cả danh sách. Câu lọc `subjectWhere` ở `invoice-task.repo.ts` đang ghép một điều kiện `OR` cho mỗi cặp loại và mã ⟹ gộp thành `IN` theo từng loại, tối đa ba nhánh. Kết quả không đổi |
| #13 | `SubscriptionLineRepo.pricesOfMonth` lấy đúng một giá mới nhất cho mỗi dòng bằng `DISTINCT ON`. Dòng chưa có lịch sử vẫn trả giá hiện tại; giá 0 là giá thật. Kết quả không đổi, có test nhiều lần đổi giá |
| #19 | Màn chi tiết suy ngày bị cắt từ số tháng tính tiền nên sót ca hợp đồng cắt ngắn mà số tháng lịch không giảm. Dùng cùng phép tính với xem trước (`termRunWithFlagOf`, có cờ _dùng tới cuối năm_ và ngày gửi): bắt đầu từ ngày cấp xong; chưa cấp thì ngày duyệt chi; chưa duyệt thì ngày gửi. Trường trả về là `cost.termCutAt`. Tiền và số tháng không đổi. Request nhóm như nay |

## Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-H1 | Lô JetBrains 10 khóa mua thứ Hai 02/11, giá 1.000.000 đ, không gắn Request, IT An phụ trách, chưa hóa đơn; không có ngày nghỉ lễ | An đọc danh sách thiếu hóa đơn ngày 06/11, rồi ngày 09/11 | 06/11 (hạn nộp): không có dòng. 09/11: một dòng `LICENSE_LOT`, ngày trả 02/11, hạn 06/11; số đếm ở tổng quan IT là 1 | integration |
| VD-H1b | Như VD-H1, đã nộp hóa đơn chờ ký | An đọc ngày 09/11 | Không còn dòng | integration |
| VD-H1c | Như VD-H1; IT Bình không phụ trách lô | Bình, rồi Finance đọc ngày 09/11 | Bình 0 dòng; Finance 1 dòng | integration |
| VD-H1d | Lô giá 0 mua 02/11, đang có tác vụ hóa đơn mở | Đọc danh sách 09/11; chạy lượt quét hai lần | Không có dòng; tác vụ đóng lý do `ENDED`, không mở lại | integration |
| VD-H1e | Lô như VD-H1 | Chạy lượt quét hai lần; đọc danh sách 09/11 | Đúng một tác vụ, `dueOn` 06/11 bằng hạn của dòng trên danh sách | integration |
| VD-H1f | Như VD-H1 nhưng lô mua cho một Request của phòng KD; IT phụ trách phòng KD là Chi; IT ghi trên lô là An, không phụ trách phòng KD | Chạy lượt quét; An và Chi đọc ngày 09/11 | Chi 1 dòng, An 0 dòng; tác vụ hóa đơn cũng giao cho Chi | integration |
| VD-H1g | Lô 1.000.000 đ chưa dùng khóa nào, có tác vụ mở; IT sửa giá về 0, chạy lượt quét; rồi sửa lại 1.000.000 đ | Chạy lượt quét lần nữa | Tác vụ cũ đóng `ENDED` rồi mở lại, vẫn đúng một tác vụ; danh sách có lại dòng của lô khi quá hạn | integration |
| VD-H2 | Thuê bao Canva; tệp hóa đơn có bản AI đọc xong, tên `Figma, Inc.` có trong văn bản | IT xem trước với tệp đó, nộp, Finance ký | Xem trước 200, nộp 201, ký 201; cả ba có cờ `SELLER_NAME_DIFFERS` và `sellerName = "Figma, Inc."` | integration |
| VD-H2b | (a) nhà cung cấp `OpenAI`, hóa đơn `OpenAI OpCo, LLC`; (b) `OpenAI Inc.` và `OpenAI LLC`; (c) `Công ty TNHH Zoom` và `ZOOM`; (d) `Canva` và `Canvas Labs` | So tên | (a), (b), (c) khớp; (d) không khớp | unit |
| VD-H2c | Ba ca riêng: AI không đọc được tên; tên AI trả không có trong văn bản; bản đọc cũ chưa có trường tên | Xem trước | Không cờ, `sellerName = null`, các ô khác của bản đọc vẫn dùng được | integration |
| VD-H2d | Hóa đơn mang đủ bốn cờ | Finance đọc chi tiết, đọc đối soát, ký | 200, 200, 201; ảnh chụp đối soát có bốn cờ | http |
| VD-H2e | Như VD-H2, đã nộp; sau đó đổi tên nhà cung cấp thành `Figma` | Finance đọc chi tiết | Vẫn có cờ và tên lúc nộp | integration |
| VD-H2f | Hóa đơn hai tệp: lúc nộp tệp 1 chưa đọc xong, tệp 2 có tên `Figma, Inc.`; nộp xong thì tệp 1 đọc xong, tên `Canva` | Finance đọc chi tiết và ký | Vẫn cờ và tên lúc nộp | integration |
| VD-H2g | Tệp 1 chỉ có bản OCR tên `Figma`; tệp 2 có bản đọc thường, không có tên | Xem trước | Không cờ | integration |
| VD-H3 | Gói ChatGPT Plus năm còn trong danh mục (dựng thẳng trong DB), là gói duy nhất của ứng dụng | Nhân viên mở danh mục; xem trước; gửi Request; trưởng phòng kiểm nhóm | Danh mục không có ứng dụng này; ba lệnh kia 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`; không có Request | integration |
| VD-H3b | Lan giữ quyền `K1` năm đã cấp xong, đang trong cửa sổ 30 ngày trước ngày hết, chưa có Request nào chờ | Lan gửi tiếp tục dùng 12 tháng | 201 như nay | integration |
| VD-H3f | Như VD-H3b nhưng gửi **sau** ngày hết quyền, nên thành Request mới | Lan gửi | 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED` | integration |
| VD-H3c | Hôm nay 10/12/2026; một quyền của gói có `valid_until` 21/12/2026 | IT đổi gói sang `K2`; ca đối chứng `valid_until` 10/12 | 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`; ca đối chứng đổi được | integration |
| VD-H3d | Phiếu hai dòng: Figma hợp lệ, ChatGPT Plus năm | Gửi phiếu | 422, đúng một dòng bị từ chối, vị trí 2, `PLAN_NOT_OFFERED`; không ghi gì | integration |
| VD-H3e | Request gói `K1` năm gửi từ trước, đang bị trả về để sửa | Người gửi gửi lại | 201 như nay, cùng một Request | integration |
| VD-H4 | Phiếu lệch đang mở | Finance đóng, `outcome = EXPLAINED`, kèm 2 tệp; đọc chi tiết; lấy link một tệp | 201 `INVOICE_DISCREPANCY.CLOSED`; 200, đúng 2 tệp; 200 | integration |
| VD-H4b | Như VD-H4 | Đóng kèm 4 tệp hợp lệ | 422 `EVIDENCE_FILE_INVALID`, `TOO_MANY`; phiếu còn mở | integration |
| VD-H4c | Phiếu của VD-H4 đã đóng; một quyền theo vai có tệp `ROLE_RIGHT_EVIDENCE` | (a) IT không nộp hóa đơn đó, không phụ trách phòng của Request, lấy link tệp của phiếu; (b) Finance gọi `POST /evidence-files/{fileId}/links` với `ownerKind = LICENSE_ASSIGNMENT`, đúng mã quyền và mã tệp | Cả hai 404, cùng mã lỗi như khi không thấy tệp; không có audit `DOCUMENT.LINK_ISSUED` | integration |
| VD-H4d | Hai phiếu đang mở, đóng cùng lúc bằng **cùng một** tệp | Hai giao dịch chạy song song | Một phiếu đóng; phiếu kia 422, còn `OPEN`, không có tệp, không có audit đóng | hai kết nối |
| VD-H5 | Request `K2` hai tháng, duyệt chi 15/11/2026, hợp đồng hết 14/12/2026 | Xem trước ngày 15/11; đọc chi tiết | Cả hai `cost.termCutAt = 2026-12-14`, tiền hai tháng lịch như nay; hợp đồng hết 31/01/2027 thì `null` | integration |
| VD-H5b | Request _dùng tới cuối năm_ gửi 15/11/2026, cấp 10/12, hợp đồng hết 15/01/2027 | Đọc chi tiết | `cost.termCutAt = null` | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-H1 | Bỏ lọc IT phụ trách / lọc theo IT ghi trên lô cho cả lô mua cho Request / bỏ điều kiện quá hạn | VD-H1c / VD-H1f / VD-H1 |
| MUT-H1b | Thêm lô vào `unpaidPeriods` (kiểm thêm: hàm này không trả lô, mỗi lượt quét chỉ thử mở một lần cho mỗi lô) / không bỏ lô giá 0 / không mở lại | VD-H1e / VD-H1d / VD-H1g |
| MUT-H2 | Cờ mới chặn nộp / tính lại cờ lúc đọc / giữ trần 3 ở ảnh chụp đối soát / nhận bản OCR hoặc nhảy sang tệp sau | VD-H2 / VD-H2f / VD-H2d / VD-H2g |
| MUT-H2b | Bỏ bước bỏ hậu tố pháp nhân | VD-H2b |
| MUT-H3 | Áp chặn cho cả tiếp tục dùng / chặn cả gửi lại Request cũ | VD-H3b / VD-H3e |
| MUT-H3b | Chỉ kiểm quyền không có ngày kết thúc | VD-H3c |
| MUT-H4 | Mở quyền Finance cho mọi loại chứng từ / gắn tệp ngoài giao dịch đóng / bỏ kiểm số tệp | VD-H4c / VD-H4d / VD-H4b |

## Câu mở

Không có. Dạng `LICENSE_LOT` ở danh sách thiếu hóa đơn, mã lỗi mới `ACCESS_REQUEST.PLAN_NOT_OFFERED` và cờ `SELLER_NAME_DIFFERS` ghi vào [FE-HANDOFF](FE-HANDOFF.md) khi giao.
