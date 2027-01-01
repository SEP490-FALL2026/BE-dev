# Review phụ gói 7D: S1, S3, S6, S9, S13, S14, S15, S16 (Opus, 01/01/2027)

- **SHA:** `fc556a050` (worktree `rv-d7m3`), base `f2b594163`. Commit: `457a8d02a`, `399f3179d`, `4b9b37212`, `ccf9e8891`, `6b66827b8`, `5dbdaec8b`, `53c966d4a`, `98ac914a8`.
- **Skill đã đọc:** `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`. Skill cuối chạy ở dạng suy giảm (tự phản biện trong subagent, không có người đọc mới, không chạy chéo hãng).

## 1. Kết luận

**Chưa đạt: 2 Required, cả hai ở S16.** Không có Critical. S1, S3, S6, S9, S13, S14, S15 đúng SPEC trong phạm vi đã soi. Ngoài ra có 2 điểm SPEC cần phiên chính hoặc Owner chốt (Q1, Q2) và 7 Optional.

## 2. Bảng lỗi

| Mã | Mức | Chỗ | Chuyện gì | Bằng chứng | Đề xuất |
| --- | --- | --- | --- | --- | --- |
| R1 | Required | `purchase-invoice.repo.ts:106-116` (`scopeWhere`), `license-lot.repo.ts:71`, gọi từ `recipientsOf` nhánh lô | IT mới được báo hóa đơn của **lô mua cho Request** nhưng mở ra thì 404 và danh sách cũng không có. Hóa đơn lô lưu `request_id = null` (`purchase-invoice-submission.service.ts:28`), còn `idsResponsibleFor` loại lô `REQUEST`. Chỉ người nộp (đã nghỉ) và Finance đọc được. Thông báo lại viết _Mở hóa đơn để xem lý do_. SPEC S16 ghi _IT mới đã xem được hóa đơn_: sai với lô. `VD-S16e` chỉ là unit nên không lộ | Chạy thật, ca tạm `RV-LOT`: Hà nộp hóa đơn lô `REQUEST`, nghỉ, IT 2 phụ trách phòng, Finance trả lại ⟹ `told: 1, http: 404, listed: false` | Cho IT phụ trách phòng của Request đọc hóa đơn lô đó: thêm vào phạm vi các lô `REQUEST` có Request thuộc `departmentIds` (bảng lô không có khóa ngoại tới Request, nên lấy danh sách id lô qua facade). Ca integration cho `VD-S16e`: thông báo **và** `GET` 200. Thiếu sót đọc này có từ trước; S16 làm nó thành đường cụt |
| R2 | Required (test, dây nối) | `purchase-invoice-confirmation.service.ts:133-141`, `purchase-invoice-verify-signing.service.ts:111` | Không ca nào kiểm lúc **ký thật** thì danh sách người nhận tới được thư biên nhận. `VD-S16h` gọi thẳng `recordConfirmedDecision` với danh sách tự đưa. Tham số lại có mặc định `= []`, nên quên truyền thì trình biên dịch im và IT thay không nhận thư | Đột biến `S16-8` (bỏ `recipients`): unit 48/48 xanh, integration 13/13 xanh | Bỏ giá trị mặc định (tham số bắt buộc). Thêm vào ca `VD-S16a` integration: sau khi ký, `email_outbox` có `PURCHASE_INVOICE_SIGNED_RECEIPT` tới Finance và Minh, không tới Hà |
| Q1 | Cần chốt | `purchase-invoice-verify-signing.service.ts:220-229` | Hóa đơn **thuê bao** hoặc lô kho: người nộp không dùng được, người phụ trách được ghi tên **cũng** không dùng được ⟹ thư biên nhận gửi tới người phụ trách đó. Đúng chữ SPEC (_gửi cho người nhận thông báo ở trên_) nhưng trái ý _không gửi cho người không còn dùng được_. Trước gói này thư chỉ tới người nộp | Ca tạm `RV-SUB` (hai người `TERMINATED` bằng SQL, chưa bàn giao): `email_outbox` có `it-rvgone@acme.vn`. Khóa tài khoản người phụ trách cũng ra tình huống này. Coder không ghi GAP | Lọc danh sách thay thế qua `findUsableItAdminEmployeeIds` trước khi lấy email; rỗng thì chỉ Finance nhận. Repo đã làm vậy ở `invoice-discrepancy-notifier` và `invoice-task-recipient` |
| Q2 | Cần chốt | `budget-check.repo.ts` `otherTicketItemsCost`, điều kiện `GREATEST(y.year, currentYear) = year` | Mục của phiếu **đã duyệt và tính vào ngân sách năm trước** vẫn bị cộng vào phần lấy dự phòng của **năm nay**, nên mục còn lại bị chặn oan | Ca tạm `RV-YEAR`: hai mục 15 triệu, mục 1 duyệt năm nay; năm sau số cơ sở âm 15 triệu, trần 20; trình mục 2 ⟹ `BLOCKED`, `draw` 30 triệu, trong khi năm đó chỉ lấy 15 | PLAN ghi rõ _lọc giống hệt câu cũ cho cả ba loại_, nên **không phải lỗi coder**. Lỗi có từ trước (chỉ mục đứng trước), nay rộng ra mọi vị trí. Nếu sửa: mục đã duyệt so `y.year = year`; chỉ mục còn chờ mới dùng `GREATEST`. Cần đối chiếu lượt cam kết 01/01 trước khi sửa |
| O1 | Optional | `licensing-pool-stock.api.ts:57` | `MUT-S9` _không truyền ngày bắt đầu ở màn Request_ sống ở tầng facade: `VD-S9k` giả `getVendorChargeContext` | `S9-14`: 28/28 xanh | Một unit cho `getVendorChargeContext` trả `startDate` của kỳ. Mã đúng |
| O2 | Optional | `purchase-invoice-pool-expectation.service.ts` `seatPurchaseBilling` | Bỏ `liveRepriced` không test nào bắt (dòng **khác** của thuê bao đổi giá sau tháng mua) | `S9-8b`: 50/50 xanh | Một unit hai dòng |
| O3 | Optional | `budget-check.repo.ts` | Bỏ lọc Cost Center của `otherTicketItemsCost` không test nào bắt; SPEC cũng không có VD | `S6-k`: 16/16 xanh | Một ca: phòng đổi Cost Center giữa hai lần trình |
| O4 | Optional | `purchase-invoice-subscription-link.service.ts` | Phòng có cả người phụ trách và người làm thay: đảo thứ tự ưu tiên không test nào bắt | `S16-5`: 31/31 xanh | Một unit có cả hai người |
| O5 | Optional | `tax-split` | `database-business.md:109` đòi test đồng thời cho luồng mới; S1 chưa có, SPEC không có VD | Tôi chạy ký và sửa thuế song song 6 vòng: `201/200` và `201/409` xen kẽ, sổ luôn khớp hóa đơn. Mã đúng | Giữ lại thành ca thật |
| O6 | Optional | `purchase-invoice-pool-expectation.service.spec.ts` | Coder khẳng định hóa đơn kỳ có phần gộp đổi giá vẫn **so** đơn giá gốc (`decFold … toBe(true)`), trong khi SPEC viết _tháng hóa đơn (hoặc tháng mua)_. Đọc được hai nghĩa, không ghi GAP | Đọc mã | Theo tôi cách làm hợp lý: đơn giá trên hóa đơn là của tháng này. Chỉ cần ghi GAP |
| O7 | Optional | Nhiều chỗ nhỏ | Câu _chỉnh sửa rồi nộp lại_ gửi cho IT thay, nhưng người này phải nộp hóa đơn mới. Ví dụ lỗi tiền của `tax-split` trong `openapi.json` ghi `path: netAmount`. Câu lỗi `BudgetAdjustmentOverPoolRemainingError` viết ở hai nơi. `foldedMonthlyPurchases` thêm hai câu đọc mỗi lần mua | Đọc mã | Tùy chọn |

## 3. Luật và VD ⟹ mã ⟹ test

| VD | Mã | Test | Kết quả |
| --- | --- | --- | --- |
| S1a, b, c, f, g | `tax-split/purchase-invoice-tax-split.service.ts:24-90` | `purchase-invoice-tax-reclassify.integration-spec.ts` | Đúng. Thứ tự lỗi, khóa trước khi kiểm, sổ `invoices` đọc sau ký |
| S1d | Cùng tệp; `@RequireRoles('FINANCE')` | integration (`SAME_PERSON`), http (401, 403) | Đúng |
| S1e | Migration `20270101000100` | integration, khẳng định `23001` | Đúng. Tự `diff` với `20261231050000`: chỉ bỏ hai cột thuế và thêm khối riêng; `license_lot_id`, `seller_name` còn |
| S3a | `subscription-link.service.ts:105-108`, `labels.policy.ts:94` | `purchase-invoice-s3-s9.integration-spec.ts` (route hủy thật) | Đúng |
| S3b, c, d | Cùng chỗ | unit | Đúng |
| S6a → i, k, l | `budget-check.repo.ts` `otherTicketItemsCost` | `spend-budget-check-reserve-cap.integration-spec.ts` | Đúng. Mỗi mục cộng một lần |
| S6j | `budget-check.policy.ts` `judgeReserveCap` | unit | Đúng |
| S9a, b, c, e, f | `pool-expectation.service.ts` | integration; số cố định ở unit | Đúng. Nộp, ký, xem trước dùng chung giá tháng |
| S9d, g, h, i, j | `seat-month-cost.ts:164-183`, `seat-purchase*` | unit | Đúng. Có ca 31/10 ⟹ 28/02 và 31/03, và mua đúng mốc |
| S9k | `vendor-charge.policy.ts:52` | unit | Đúng, hở ở facade (O1) |
| S13a, c | `revocation-recorder.service.ts:84-102`, `plan-switch-revocation.service.ts:127` | integration và unit | Đúng |
| S13b | Cùng chỗ | unit | Đúng |
| S14a, d | `shared-pool-line-facts.service.ts:411-432`, `budget-adjustment-judge.service.ts` | `budget-pool-running-month.integration-spec.ts` | Đúng ở bước xin mã; bước xác nhận dùng chung `require` |
| S14b, c, e | Cùng chỗ | unit | Đúng |
| S15a, b | `decision.service.ts:76`, `return-request.service.ts:49` | `revocation-open-retry.integration-spec.ts` | Đúng. Bên bị hủy là lệnh mở, đúng một `40P01` |
| S15c, d | `expiry-queue.service.ts:85` | unit | Đúng |
| S16a, b, d | `subscription-link.service.ts` | integration | Đúng cho hóa đơn Request |
| S16c, f, g | Cùng chỗ | unit | Đúng |
| S16e | Cùng chỗ | unit | Người nhận đúng, nhưng không mở được hóa đơn (R1) |
| S16h | `verify-signing.service.ts:220` | unit | Đúng, hở dây nối (R2) |

### Câu hỏi của phiên chính

- **S6.** Mục vừa _đã qua_ vừa _đang chờ_ chỉ cộng một lần (`CASE`). Giá trị trống xử lý bằng `IS NOT TRUE`. Mục bị hủy, rút, từ chối không tính. Lúc xác nhận và lúc duyệt không xét trần vì `trigger` khác `SUBMISSION`. Tôi lo Request đã qua rồi về `PENDING` thì lọt trần: đã kiểm, phiếu qua trưởng phòng bị trả luôn về `AWAITING_SPEND_SUBMISSION`, phiếu một bước đi thẳng `route`, nên không có kẽ hở.
- **S9.** `git grep` đủ bảy nơi gọi `nextBillingBoundary`. Hai nơi truyền `null` (`expectedForRequestTopUp`, `revocation-aftermath`) đúng PLAN.
- **S14.** `yearFigures` không đổi kết quả. Tháng đã xong và tháng đang chạy không chồng: biên `[đầu tháng, đầu tháng sau)`; tháng 12 tới `2027-01-01`.
- **S15.** `decide` nhận `now` từ ngoài, tính lại `today` mỗi lượt. `pauseBeforeDecision` tự mở giao dịch riêng và đã lưu trước; lượt hai lọc theo trạng thái nên không ghi trùng. Ba hàm chỉ được controller gọi, không lồng trong giao dịch khác. Không gửi gì ra ngoài trước khi lưu.
- **S13.** Các nơi khác dùng `OpenedRevocation` chỉ đọc `created`, `reasonAdded`, `taskId`; `dueOn` không lọt ra API.
- **S1.** Cờ `OVER_APPROVED` chỉ tính theo tiền hàng chưa thuế nên không cũ đi khi sửa phân loại. Tiền âm chặn ở service và CHECK.

## 4. Đột biến: 60 đột biến khác nhau (64 lượt chạy), 54 bị bắt, 6 sống

Mỗi lượt sửa mã đều in `git diff --stat` rồi khôi phục bằng `git checkout`. Thêm một lượt đối chứng `S1-0`.

### Sống (6)

| Mã | Đột biến | Kết quả | Nhận định |
| --- | --- | --- | --- |
| S16-8, S16-8i | `confirm` không truyền `recipients` cho thư | 48/48 và 13/13 xanh | Thiếu test, R2 |
| S9-14 | `getVendorChargeContext` trả `startDate: null` | 28/28 xanh | Thiếu test, O1 |
| S9-8b | Bỏ `liveRepriced` | 50/50 xanh | Thiếu test, O2 |
| S6-k | Bỏ lọc Cost Center | 16/16 xanh | Thiếu test, O3 |
| S16-5 | Ưu tiên người làm thay | 31/31 xanh | Thiếu test, O4 |
| S1-d | Bỏ kiểm `SUBMITTED` ở service | 7/7 xanh | Gần tương đương: `updateTaxSplit` chỉ sửa khi `SUBMITTED` nên vẫn ra `NOT_SUBMITTED` |

`S9-7` (`seatPurchaseSource` lúc ký) sống ở unit nhưng bị integration bắt (`S9-7i`), nên không tính là sống.

### Bị bắt

| Mã | Đột biến | Ca đỏ | Dòng đỏ thật |
| --- | --- | --- | --- |
| S1-a | Trigger bỏ kiểm tổng | VD-S1e | `Expected: "23001"` / `Received: null` |
| S1-b | Trigger bỏ điều kiện `SUBMITTED` | VD-S1e | `Expected: "23001"` / `Received: null` |
| S1-c | Bỏ nhánh giống số cũ | VD-S1f | `Expected: 0` / `Received: 1` |
| S3-1 | So `>=` tháng | VD-S3b, VD-S3c | `Expected: false` / `Received: true` |
| S3-2 | Lấy dòng đóng đầu tiên | VD-S3c | `● … VD-S3c keeps month in-term when one line closed 30/06 and another is still live…` |
| S3-3 | Xét cả hóa đơn mua ghế | VD-S3d | `● … VD-S3d never sets outsideTerm on a seat-purchase invoice…` |
| S3-a | Bỏ ngày hết hiệu lực ở `factsOf` | VD-S3a | `Expected value: "OUTSIDE_TERM"` / `Received array: []` |
| S6-a | Trả lại `ticket_position <` | VD-S6a, VD-S6c | `● … VD-S6a: later confirmed item counts when submitting earlier item…` |
| S6-b | Bỏ mục chưa xác nhận | VD-S6b, c, d, e | `● … VD-S6b: submitting both items unconfirmed blocks item 2…` |
| S6-c | Bỏ loại (c) | VD-S6i, k, l | `Expected: "AWAITING_REQUESTER_REVISION"` / `Received: "AWAITING_SPEND_DECISION"` |
| S6-d | Bỏ `AWAITING_REQUESTER_REVISION` | VD-S6k | `Expected: "AWAITING_REQUESTER_REVISION"` / `Received: "AWAITING_SPEND_DECISION"` |
| S6-e | So `r.budget_year` | VD-S6l | `● … VD-S6l: item 1 checked and supplemented in prior year still counts…` |
| S6-f | Cộng cả mục bị chặn | VD-S6f | `● … VD-S6f: a cap-blocked ticket item that never passed is not counted…` |
| S6-g | `exempted` bỏ loại (c) | VD-S6i, k, l | `Expected: "AWAITING_REQUESTER_REVISION"` / `Received: "AWAITING_SPEND_DECISION"` |
| S6-h | Cộng phiếu khác | VD-S6f, VD-S6g | `● … VD-S6g: two different tickets of 15M each are not combined…` |
| S6-i | Loại (c) lấy số của lần kiểm cũ | VD-S6i, VD-S6l | `● … VD-S6i: supplemented item 1 (16M -> 15M) counts at its new current amount…` |
| S6-j | Bỏ `GREATEST` năm | VD-S6l | `● … VD-S6l: item 1 checked and supplemented in prior year…` |
| S6-1 | Bỏ luật mục 0 đồng | VD-S6j | `● … VD-S6j: 0-cost item this year stays WITHIN_BASE…` |
| S6-2 | `draw` không kẹp theo tổng phiếu | case e, f | `● … case e: base already over` |
| S6-3 | `draw` chỉ tính mục mình | case g, SPEC S6 | `● … case g: other ticket items count` |
| S6-4 | Xét trần cả khi vượt dự phòng | case d, reserve of nothing, SPEC S6 | `● … case d: over the reserve, not the cap too` |
| S9-1, S9-1i | Vẫn so đơn giá gốc, hóa đơn kỳ | VD-S9c (unit), VD-S9e | `Expected: "MATCHED"` / `Received: "PRICE_QUANTITY_EXCEPTION"` |
| S9-2 | Vẫn so đơn giá gốc, mua ghế | VD-S9c | `Expected: false` / `Received: true` |
| S9-3 | Giá tháng nộp cho mua ghế | VD-S9c | `Expected: 106667n` / `Received: 128000n` |
| S9-4 | Giá hiện tại cho hóa đơn kỳ | VD-S9c (unit) | `Expected: 1000000n` / `Received: 1200000n` |
| S9-5 | Phần ghế gộp không truyền ngày bắt đầu | VD-S9i | `Expected: 2490000n` / `Received: null` |
| S9-6 | `seatPurchaseBilling` không truyền | VD-S9f | `Expected: 320000n` / `Received: null` |
| S9-7i | `seatPurchaseSource` không truyền | VD-S9f | `Expected: {"amount": "80000", "currency": "VND"}` / `Received: null` |
| S9-8 | Phần gộp dùng giá câu đọc ghép sẵn | VD-S9c | `Expected: 1306667n` / `Received: 1328000n` |
| S9-9 | Ưu tiên ngày bắt đầu | VD-S9h | `Expected: "2027-01-20"` / `Received: "2027-01-05"` |
| S9-10 | Mốc được trùng ngày mua | VD-S9g, VD-S9h | `Expected: "2027-03-31"` / `Received: "2027-02-28"` |
| S9-11 | Màn mua ghế không truyền (cả hai chỗ) | VD-S9j | `Expected: {"amount": "320000", "currency": "VND"}` / `Received: null` |
| S9-12 | Đổi loại ghế không truyền | VD-S9j | `Expected: {"amount": "160000", "currency": "VND"}` / `Received: null` |
| S9-13 | `vendor-charge` không truyền | VD-S9k | `Received: undefined` |
| S13-1 | Recorder trả hạn vừa tính | recorder spec | `Expected: "2026-12-31"` / `Received: "2027-01-04"` |
| S13-2 | Nhánh `existing` trả `null` | opening-query spec | `● … S13 returns live.dueOn when the same source and reference already exist…` |
| S13-a | Thông báo dùng hạn vừa tính | VD-S13a | `Expected: "2027-01-01"` / `Received: "2027-01-05"` |
| S14-0i | Bỏ khoản đã ghi nhận | VD-S14a | `Expected: 422` / `Received: 201` |
| S14-1 | Bỏ chênh lệch đang rà soát | VD-S14b, c | `Expected constructor: BudgetAdjustmentOverPoolRemainingError` / `Received value: undefined` |
| S14-2 | Bỏ dấu âm | VD-S14c | `● … VD-S14c preserves negative running-month invoice variance…` |
| S14-3, S14-3i | Lấy cả tháng đã xong | VD-S14b, c, VD-S14d | `● … VD-S14d counts a device-lot invoice signed last month only once…` |
| S14-4 | Bỏ lọc năm | VD-S14e | `Received promise rejected instead of resolved` |
| S14-5 | `yearFigures` mất phần cộng theo tháng | shared-pool spec | `● … aggregates year sub-lines through ended months…` |
| S15-1 | `startRevocation` chỉ bọc giao dịch | VD-S15c, VD-S15d | `Expected number of calls: 1` / `Received number of calls: 2` |
| S15-2 | `pauseBeforeDecision` ngoài vòng chạy lại | decision spec | `Expected number of calls: 2` / `Received number of calls: 1` |
| S15-a | Bỏ bọc ở `decide` | VD-S15a | `Expected number of calls: 2` / `Received number of calls: 1` |
| S15-b | Bỏ bọc ở `submit` | VD-S15b | `Expected number of calls: 2` / `Received number of calls: 1` |
| S16-a | Luôn báo người nộp | VD-S16a | `Expected: 1` / `Received: 0` |
| S16-1 | Luôn báo IT phụ trách | recipientsOf spec | `● … tells the IT Admin who answers for a lot that is not for a request…` |
| S16-2 | Bỏ nhánh phòng chưa có IT | VD-S16c | `● … VD-S16c falls back to submitter…` |
| S16-3 | Bỏ nhánh lô của Request | VD-S16e | `● … VD-S16e notifies IT Admin in charge of the request department…` |
| S16-4 | Bỏ người làm thay | VD-S16f | `● … VD-S16f notifies substitute IT Admin…` |
| S16-6 | Thư không loại người nộp | VD-S16h | `● … VD-S16h sends receipt email to Finance and replacement IT Admin…` |
| S16-7 | Người nộp còn dùng được: thư theo danh sách thông báo | VD-19c | `Expected number of calls: 2` / `Received number of calls: 1` |

`S1-a`, `S1-b`: nạp hàm trigger đã sửa vào database của spec tạm ngay sau `h.start()`; ca đối chứng nạp nguyên bản thì xanh. Chưa chạy lại hai nhánh `MUT-S1` coder đã chạy (bỏ kiểm tổng ở service, bỏ `SAME_PERSON`), nhánh _bỏ bọc hẳn_ ở `startRevocation`, và hai nhánh `MUT-S16` _lấy phòng của người nộp_, _chỉ xét người đã nghỉ_.

## 5. Đã chạy trên mã gốc

- Unit: 41 tệp, 366/366 xanh. Http `purchase-invoice-confirmation`: 7/7 xanh.
- Integration: 8 tệp của gói xanh hết (82 ca xanh, tính cả các ca cũ của `purchase-invoice-responsible` nằm trong bản chép tạm); 2 ca đỏ là `RV-LOT`, `RV-SUB` của tôi.
- Ca tạm còn ở `C:/Users/Asus/AppData/Local/Temp/claude/s/751131950377/scratchpad/`: `zz-rv.integration-spec.ts` (R1, Q1), `mk.py` (Q2, O5), `mut.py`, `u1.py`, `u1b.py`, `u2.py`, `rv_i1.py`, `rv_i2.py` và các tệp `.out`.

## 6. Sổ tệp

- **Đọc hết diff và quanh chỗ đổi:** mọi tệp `src/` và `prisma/` của tám commit. Đọc trọn tệp: `purchase-invoice-tax-split.service`, `purchase-invoice-confirmation.service`, `purchase-invoice-verify-signing.service`, `purchase-invoice-subscription-link.service`, `purchase-invoice-pool-expectation.{service,policy}`, `purchase-invoice-labels.policy`, `seat-month-cost`, `reserve-draw`, `vendor-charge.policy`, `budget-check.{service,policy}`, `spend-queue-outcome.service`, `budget-adjustment-judge.service`, `decision.service`, `return-request.service`, `expiry-queue.service`, `revocation-recorder.service`, `revocation.service`, `provisioning-revocation-opening-query.service`, `plan-switch-revocation.service`, migration mới.
- **Test, đọc hết:** mọi spec mới và mọi kỳ vọng bị sửa. Các kỳ vọng sửa đều có lý do theo SPEC (ca _j_ ⟹ `VD-S6d`; thêm `dueOn`; thêm `startDate`). `purchase-invoice-pool-expectation.service.spec.ts` và `seat-purchase-route.service.spec.ts` gộp ca cũ cho gọn: tôi so từng khẳng định trong diff, không thấy mất.
- **Đọc một phần:** `openapi.json` (phần S1 và S14), `docs/generated/routes.md`, `FE-HANDOFF.md` (phần S1), `database-business.md` (mục thứ tự khóa), `ARCHITECTURE.md` (chỉ mục lục).
- **Chưa đọc:** các `docs/rules/*` khác.

## 7. Chưa làm

- Không chạy `tsc`, `eslint`, gate, `arch:check`, toàn bộ test (máy ít RAM, brief cấm một phần). Chỉ có lời coder.
- Không có CI, nightly.
- Không tự chạy `prisma migrate deploy` bản cũ rồi bản mới; chỉ `diff` hàm và chạy trên database đã áp đủ migration.
- Worktree `rv-d7m3` đã sạch (`git status` trống, SHA `fc556a050`).
