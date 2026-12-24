# SPEC Đợt 6 lát H — hóa đơn

- **Bản:** 0.3 (24/12/2026), đổi thứ tự với lát B, đã đối chiếu lại từng tệp trên mã. **Chưa EGM, chưa giao code.** Mã đối chiếu: `origin/dev` `65630bdf1`, đọc tĩnh.
- **Quyết định:** `D24-5`, `D24-8`, `D24-11`. Đã đóng: #3, #6, #7 (`D24-7`, `D24-9`, `D24-10`). Dòng nợ: [TRIAGE](research/TRIAGE-NO-2026-12-24.md).
- **Bắt đầu khi** lát F đã vào `dev`; H2 thêm điều kiện AI Gói 4 đã vào `dev`. **H làm trước lát B:** hai lát cùng sửa `purchase-invoice/`, mà B nằm ở `int/d6` chờ FE, nên để H sau B là H cũng phải chờ FE.

## H1. Lô khóa quá hạn chưa có hóa đơn (nợ #2)

**Lỗi.** Lượt quét giờ đã mở **tác vụ hóa đơn** cho lô (`collectUnpaidLotCandidates`), nhưng màn _kỳ này chưa có hóa đơn_ và số đếm ở tổng quan IT (`pageFor`, `countOf`) chỉ gộp thuê bao và Request `K1`. Lô mua ngày 01/11 chưa có hóa đơn có tác vụ mà không có dòng ở màn đó.

**Luật.** Danh sách gồm thêm lô khóa còn hiệu lực, có giá mua khác 0, chưa có hóa đơn nộp hoặc đã ký. Mỗi lô một dòng, `kind = LICENSE_LOT`, ngày trả = ngày mua, `months = 0`. Phạm vi đọc như `lotStates`: IT phụ trách lô thấy lô của mình, Finance thấy hết. Lô ghi giá 0 (nhận miễn phí) không hiện.

Cùng một lô, màn danh sách và lượt quét phải ra cùng kết quả:

- Tách việc tìm _lô còn thiếu hóa đơn_ (khoảng nhìn lại `LOT_LOOKBACK_MONTHS`, bỏ lô giá 0, bỏ lô đã có hóa đơn nộp hoặc ký, hạn nộp) thành **một** hàm; lượt quét và màn danh sách cùng gọi.
- **Không** thêm lô vào `unpaidPeriods()`: hàm này nuôi lượt quét, thêm vào thì mỗi lô bị xét hai lần.
- Đổi hành vi có chủ đích: lượt quét thôi mở tác vụ cho lô giá 0. `evaluateLotStates` trả `NOT_OWED` cho lô giá 0 (nay trả `UNPAID`), nhờ đó `reconcileExisting` đóng tác vụ đang mở ở lượt quét kế tiếp.
- `MissingInvoicePeriod.link` thêm dạng `{ kind: 'LICENSE_LOT'; licenseLotId }`. Đây là giá trị mới trong hợp đồng API ⟹ báo FE.

## H2. Tên hãng trên hóa đơn khác nhà cung cấp (nợ #4, `D24-8`)

AI đã trả `sellerName` nhưng BE chưa đọc. Hóa đơn ghi tên hãng khác với nhà cung cấp của thuê bao, lô hoặc gói ⟹ **cảnh báo, không chặn**.

**Luật.**

1. BE lưu tên người bán AI đọc được, chỉ khi tên có nguyên văn trong văn bản hóa đơn. Không đọc được ⟹ không cảnh báo.
2. So sau chuẩn hóa: bỏ dấu, chữ thường, bỏ dấu câu và hậu tố pháp nhân (`inc`, `llc`, `ltd`, `co`, `pte`, `gmbh`, `công ty`, `tnhh`, `cổ phần`, `opco`). Tên này chứa trọn tên kia theo từ ⟹ coi là khớp.
3. Không khớp ⟹ cờ `SELLER_NAME_DIFFERS` trong `flags`, kèm tên đọc được. Hiện cho IT lúc xem trước và cho Finance lúc ký.
4. Hợp đồng API đang giới hạn tối đa 3 cờ (`PURCHASE_INVOICE_FLAGS_MAX`) ⟹ nâng lên 4, nếu không hóa đơn có đủ bốn cờ sẽ lỗi.
5. Cờ không đổi trạng thái, không vào điều kiện nộp, ký hay phiếu lệch. IT sửa tay không tắt được cờ.

Thêm giá trị enum trả về ⟹ báo FE: gặp cờ lạ thì hiện chữ của BE.

## H3. Gói `K1` năm cũ (nợ #8, #9, `D24-11`)

Khai gói `K1` năm mới đã bị chặn (`PLAN.K1_ANNUAL_NOT_OFFERED`). Gói còn sót trong danh mục:

- **#8 Request mới** cho gói `K1` có `referenceCommitmentMonths = 12` ⟹ từ chối 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`, xét trong `RequestFactsService.assess` ngay sau `APPLICATION_RETIRED`; xem trước trả `canSubmit = false`; danh mục xin phần mềm không hiện gói đó. Áp cho Request đơn, phiếu nhiều gói, Request nhóm, gửi nháp, gửi lại. **Tiếp tục dùng** quyền đang có (`renewals`) vẫn được; luồng này cũng gọi `assess`, nên phải truyền cờ rõ ràng, không đoán theo dữ liệu.
- **#9 Đổi kiểu cấp** của gói `K1` năm (sang `K2` hoặc khác) khi còn quyền đang chạy ⟹ 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`, mã đang dùng cho đổi 12 sang 1 tháng. Không còn quyền nào ⟹ cho đổi như nay. Đang chạy = chưa kết thúc hôm nay, gồm quyền đã hủy gia hạn còn trong kỳ đã trả.

## H4. Đóng phiếu lệch hóa đơn có chứng từ (nợ #88)

`POST /invoice-discrepancies/{id}/closure` nhận thêm `evidenceDocumentIds?` (0–3 tệp) và lưu cùng phiếu; chi tiết phiếu trả danh sách tệp. Tùy chọn, không đổi luật đóng. Dùng khung tệp bằng chứng sẵn có (mục đích mới `INVOICE_DISCREPANCY_EVIDENCE`). Quyền xem tệp = quyền xem phiếu. Mục đích tệp là enum trong DB (`prisma/models/catalog.prisma`) ⟹ **cần migration** thêm giá trị, kèm vai được tải lên (`FINANCE`) và loại chủ sở hữu ở `contract.policy.ts`.

## H5. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #12 | `subjectsOf` đọc người phụ trách theo lô: số câu SQL không tăng theo số thuê bao; danh sách cặp chia lô tối đa 500. Kết quả không đổi |
| #13 | `SubscriptionLineRepo.pricesOfMonth` lấy đúng một giá mới nhất cho mỗi dòng bằng `DISTINCT ON`. Kết quả không đổi, có test nhiều lần đổi giá |
| #19 | Quyền `K2` bị cắt vì hợp đồng còn đúng 1 tháng: màn chi tiết trả `cutAt`. Coder tái hiện trước; đã đúng thì đóng |

## Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-H1 | Lô JetBrains 10 khóa mua 01/11, chưa hóa đơn | IT phụ trách đọc danh sách thiếu hóa đơn | Một dòng `LICENSE_LOT`, ngày 01/11 | integration |
| VD-H1b | Như trên, đã nộp hóa đơn chờ ký | Như trên | Không còn dòng | integration |
| VD-H1c | IT khác, không phụ trách lô | Như trên | Không thấy dòng | integration |
| VD-H1d | Lô giá 0 mua 01/11, đang có tác vụ hóa đơn mở | Đọc danh sách; chạy lượt quét | Không có dòng; tác vụ đóng, không mở lại | integration |
| VD-H1e | Lô như VD-H1 | Chạy lượt quét hai lần | Đúng một tác vụ, cùng hạn với dòng trên danh sách | integration |
| VD-H2 | Thuê bao Canva; hóa đơn ghi `Figma, Inc.` | Xem trước | Cờ `SELLER_NAME_DIFFERS`, vẫn nộp và ký được | integration |
| VD-H2b | Nhà cung cấp `OpenAI`; hóa đơn `OpenAI OpCo, LLC` | Như trên | Không cờ | unit |
| VD-H2c | AI không đọc được tên | Như trên | Không cờ | unit |
| VD-H2d | Hóa đơn có đủ ba cờ cũ, thêm tên hãng khác | Xem trước | 200, bốn cờ | http |
| VD-H3 | Gói ChatGPT Plus năm còn trong danh mục | Nhân viên gửi Request | 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED` | integration |
| VD-H3b | Lan đang giữ gói đó | Lan gửi tiếp tục dùng | Được như nay | integration |
| VD-H3c | Còn 1 quyền chạy tới 20/12 | IT đổi gói sang `K2` | 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS` | integration |
| VD-H4 | Phiếu lệch đang mở | Finance đóng kèm 2 tệp | 200; chi tiết có 2 tệp | integration |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-H1 | Bỏ lọc IT phụ trách | VD-H1c |
| MUT-H1b | Thêm lô vào `unpaidPeriods` / không bỏ lô giá 0 ở lượt quét | VD-H1e / VD-H1d |
| MUT-H2 | Cờ mới chặn nộp | VD-H2 |
| MUT-H2b | Bỏ bước bỏ hậu tố pháp nhân | VD-H2b |
| MUT-H3 | Áp chặn cho cả tiếp tục dùng | VD-H3b |
| MUT-H3b | Chỉ kiểm quyền không có ngày kết thúc | VD-H3c |

## Câu mở

Không có. Dạng `LICENSE_LOT` ở danh sách thiếu hóa đơn, mã lỗi mới `ACCESS_REQUEST.PLAN_NOT_OFFERED` và cờ `SELLER_NAME_DIFFERS` ghi vào [FE-HANDOFF](FE-HANDOFF.md) khi giao.
