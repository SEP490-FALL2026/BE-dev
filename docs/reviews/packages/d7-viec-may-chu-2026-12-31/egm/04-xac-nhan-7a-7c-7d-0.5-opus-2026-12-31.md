# Xác nhận 7A 1.2, 7C 0.7, 7D 0.5

## 1. Model, ngày, SHA, sổ tệp

- **Model:** Claude Opus 5.6 (`claude-opus-5-6`), một lượt, chỉ đọc. **Ngày:** 31/12/2026.
- **SHA:** tài liệu `a0346b32c` (so với `78fc01154`); mã `origin/int/d6` `53900c9be`.
- **Skill:** không nạp skill nào, làm thẳng theo brief.
- **Đã chạy:** chỉ một đoạn tính ngày và tiền viết riêng cho `VD-S9`. Không chạy test dự án, không gọi mạng.

| Mức | Tệp |
| --- | --- |
| Đọc hết | `BRIEF-02.md`; `egm/09`; phần diff của ba gói; prompt 7C bản Bảo. Mã: `seat-month-cost.ts`, `purchase-invoice-pool-expectation.{policy,service}.ts`, `seat-purchase.policy.ts`, `vendor-charge.policy.ts`, `purchase-invoice-subscription-link.service.ts`, `invoice-task-recipient.service.ts`, `expiry-queue.service.ts`, `retry-once-on-deadlock.ts`, `provisioning-revocation-opening-query.service.ts`, `seed-notice-upgrade.integration-spec.ts` |
| Đọc một phần | SPEC, PLAN của ba gói ngoài phần diff; các prompt còn lại; `purchase-invoice-confirmation.service.ts`, `purchase-invoice-verify-signing.service.ts`, `purchase-invoice.repo.ts`, `revocation.service.ts`, `revocation-aftermath.service.ts`, `assignment-renewal.service.ts`, `organization-read.api.ts`, `seat-purchase-route.service.ts`, `seat-purchase.mapper.ts`, `seat-upgrade.service.ts`, `licensing-pool-stock.api.ts`, `collector.steps.ts`, `devices.ts`, `devices.steps.ts`, `documents.ts`, `requests.ts`, `requests-extra.ts`, `pdf-builders.ts`; các spec liên quan; ba migration có CHECK của `subscriptions`, `purchase_invoices` |
| Chưa đọc | Phần 7D không đổi từ bản 0.4 (trừ S9, S15); `PLAN-CI.md`; mã FE, Tool; `policy-cross-check` (tin theo `egm/09`) |

## 2. Kết luận

| Gói | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| **7A 1.2** | **Giao được.** Mọi điểm của `egm/09` đã vào; còn bốn chỗ chữ | 0 | 0 | 4 |
| **7C 0.7** | **Giao được** cho cả Bảo và Neon | 0 | 0 | 2 |
| **7D 0.5** | **Task 1, 2, 3 và 5 → 12 không vướng. Chưa giao Task 4 (bước 2b), 13 (bước 3), 14** cho tới khi dán D-1 → D-5 | 0 | 5 | 4 |

## 3. Phát hiện 7D

### D-1. Required. Màn mua ghế vẫn trống số dự kiến dù làm đúng PLAN

**Chỗ:** PLAN 7D dòng 75 (bước 2b) và danh sách **Tệp** của Task 4.

**Bằng chứng:**

- PLAN cho `startDate?` là tham số **tùy chọn** và chỉ kể chỗ gọi trong hai tệp policy. Hai hàm ở `seat-purchase.policy.ts` nhận từng trường từ nơi gọi, không nhận cả kỳ.
- Nơi gọi thật nằm ở module khác: `seat-purchase-route.service.ts:285` và `:337` (mua thường, mua theo bậc); `seat-purchase.mapper.ts:53–84` (`SwitchPeriodTerm`, `computeSwitchExpectedMinor`), do `seat-upgrade.service.ts:342` gọi.
- Tham số tùy chọn thì quên truyền vẫn biên dịch được. `expectedAmount` của màn mua ghế vẫn là `null`, còn `VD-S9f` → `h` vẫn xanh vì không ca nào đi qua màn này.

**Chữ thay** cho bước 2b, từ _`nextBillingBoundary` ở…_ tới hết _…để hai màn ra cùng một số._:

> `nextBillingBoundary` ở `src/core/seat-month-cost.ts` nhận thêm `startDate: BusinessDate | null`, **bắt buộc** để trình biên dịch chỉ ra mọi nơi gọi: thiếu cả hai ngày kia thì lấy lưới từ `startDate`, bước 1, 3 hoặc 12 tháng, mốc đầu tiên **sau** `fromDate`. `startDate` cũng là trường bắt buộc của `FoldedMonthlyPurchaseEntry`, nguồn `SEAT_PURCHASE`, tham số của `seatPurchaseExpectedAmount`, `SignedExpectedLine`, `SwitchPeriodTerm`. Lấy từ `period.startDate` ở: `seatPurchaseBilling`, `seatPurchaseSource`, `foldedMonthlyPurchases` (`purchase-invoice-pool-expectation.service.ts`); hai lời gọi ở `licensing/seat-purchase/seat-purchase-route.service.ts`; `computeSwitchExpectedMinor` ở `seat-purchase.mapper.ts`.

Thêm vào **Tệp** của Task 4:

> `src/core/seat-month-cost.ts` và spec; `purchase-invoice-pool-expectation.policy.ts`; `catalog/subscription-line/purchase/seat-purchase.policy.ts`; `licensing/seat-purchase/{seat-purchase-route.service,seat-purchase.mapper}.ts`; `licensing/provisioning/revocation-completion/revocation-aftermath.service.ts`; `requests/request-view/vendor-charge.policy.ts`; các spec của chúng.

### D-2. Required. Phần ghế gộp vào hóa đơn kỳ và màn mua ghế không có ví dụ, không có đột biến

**Chỗ:** SPEC 7D dòng 240–242 và 297.

**Bằng chứng:** `expectedForSubscriptionLines` trả `null` cho **cả hóa đơn kỳ** khi một phần ghế gộp thiếu mốc. Đây là ca lệch tiền lớn nhất của nợ 14. `VD-S9f` chỉ thử hóa đơn mua thêm ghế; quên `startDate` ở `foldedMonthlyPurchases` thì mọi test vẫn xanh.

**Chữ thay**, thêm sau `VD-S9h`:

> | VD-S9i | Figma trả tháng, hóa đơn ghi sau (`invoicedLater`), bắt đầu 05/11/2026, trống cả hai ngày; 5 ghế, mua thêm 2 ghế ngày 20/12, giá 310.000 đ | Tính số dự kiến hóa đơn kỳ tháng 01/2027 | 2.490.000 đ: 7 × 310.000 cộng 320.000 đ của phần tháng 12. _Nay_: không có số dự kiến | unit, qua `readSubscriptionBilling` |
> | VD-S9j | Cùng kỳ như f. Mua 2 ghế; mua theo bậc 2 ghế; đổi một ghế 310.000 đ sang loại 620.000 đ; đều ngày 20/12 | Đọc `expectedAmount` trong trả lời của route mua ghế | 320.000 đ; 320.000 đ; 160.000 đ. _Nay_: `null` cả ba | unit, ở spec của service |

MUT-S9 thêm: _không truyền ngày bắt đầu cho phần ghế gộp; không truyền ở màn mua ghế_ ⟹ VD-S9i; VD-S9j. PLAN bước 2b: _`VD-S9f` → `j`, đỏ ở f, g, i, j._

### D-3. Required. PLAN sửa đường Request mà SPEC ghi là không làm

**Chỗ:** PLAN dòng 75 _ba chỗ của `purchase-invoice-pool-expectation.policy.ts`_; SPEC dòng 109 và 311.

**Bằng chứng:** chỗ thứ ba là `expectedForRequestTopUp`, tức hóa đơn `K2` theo Request. SPEC mục 5 ghi _không làm_, còn mục _Mốc kỳ_ không nhắc loại này. Spec đang có cũng khóa luật cũ: `topUp('ANNUAL', …, null, null, …)` ra `null`. Vùng tiền mà hai tệp trái nhau thì coder phải dừng.

**Chữ thay**, thêm vào bước 2b:

> `expectedForRequestTopUp` truyền `startDate: null`, kết quả như nay: SPEC mục 5 loại hóa đơn `K2` theo Request.

### D-4. Required. S16 chưa chỉ đúng hàm, và mô tả trong PLAN dẫn tới hàm sai phòng

**Chỗ:** PLAN dòng 164; SPEC dòng 168–172, 280–283, 304.

**Bằng chứng:**

- PLAN viết _hàm sẵn có của `organization/public`, vốn chỉ nêu người còn làm_. Chú thích khớp câu này nhất là `getItAdminInCharge(employeeId)`, hàm nhận **mã nhân viên** và trả IT của phòng **nhân viên đó**. Đưa mã người nộp vào thì ra IT của phòng Hà, không phải phòng của Request.
- Hàm nhận **mã phòng** là `itAdminsActingFor(departmentIds, usableAmong, tx)`. Nó đã loại người nghỉ, bị khóa, mất vai, và nêu cả người làm thay. `InvoiceTaskRecipientService` đang dùng đúng luật này: `inCharge ?? substitute`.
- `InvoiceLink` chưa có `requestId`. Lô thì lấy từ `lot.requestId`: CHECK `purchase_invoices_link_check` không bắt hóa đơn của lô phải có `request_id`.
- SPEC chưa nói tới người làm thay. Đường hóa đơn của lô mua cho Request không có ví dụ, bỏ sót thì test vẫn xanh.

**Chữ thay** PLAN Task 14 bước 2 (theo phương án khuyến nghị ở câu hỏi 1):

> `InvoiceLink` thêm `requestId: string | null`. `recipientsOf`, nhánh `responsible === undefined`: người nộp có trong `identity.findUsableItAdminEmployeeIds([submittedBy], tx)` ⟹ báo người nộp. Không có ⟹ lấy Request: `row.requestId`, hoặc `lot.requestId` khi hóa đơn của lô; phòng là `invoices.requestFacts(requestId, tx).departmentId`; người nhận là `inCharge ?? substitute` của `organizationReads.itAdminsActingFor([departmentId], …, tx)`, cùng luật với `InvoiceTaskRecipientService`. Trống ⟹ giữ người nộp. **Không** dùng `getItAdminInCharge`: hàm đó tính theo phòng của nhân viên. Không sửa `requireToResubmit`. Ca `recipientsOf` đang có của spec phải khai `findUsableItAdminEmployeeIds` trả người nộp. MUT-S16. Commit.

SPEC S16, gạch đầu dòng thứ nhất, thay _báo IT Admin đang phụ trách phòng của Request…_ tới hết:

> báo IT Admin đang phụ trách **phòng của Request**; người phụ trách không dùng được (nghỉ, bị khóa, mất vai) thì báo người làm thay của phòng đó. Người nộp còn làm IT ⟹ chỉ báo người nộp, như nay. Phòng không có cả hai ⟹ như nay.

Thêm ví dụ và đột biến:

> | VD-S16e | Lô khóa mua cho Request của phòng Kỹ thuật; Hà nộp rồi nghỉ; Minh phụ trách phòng này, một IT khác phụ trách phòng cũ của Hà | Finance trả lại | Chỉ Minh nhận | unit |
> | VD-S16f | Như a, tài khoản Minh bị khóa, IT Nam đang làm thay phòng này | Finance trả lại | Nam nhận | unit |

MUT-S16 thêm: _bỏ nhánh lô của Request; lấy phòng của người nộp; bỏ người làm thay_ ⟹ VD-S16e; VD-S16e; VD-S16f.

### D-5. Required. `startRevocation`: SPEC nói chạy lại cả lệnh, PLAN chỉ bọc giao dịch

**Chỗ:** SPEC dòng 164–165; PLAN dòng 155.

**Bằng chứng:** SPEC ghi _chạy lại **cả lệnh**… Cùng cách cho `startRevocation`_. PLAN ghi _bọc `runner.run`_. Phép kiểm _đã quá hạn_, _đang có gia hạn chờ_, _còn mở_ nằm **trước** `runner.run`. Khi chạy lại theo PLAN:

| Điều kiện | Lần hai có kiểm lại không |
| --- | --- |
| Quyền đã đóng, kể cả vừa gia hạn xong | Có: gia hạn đóng dòng cũ rồi tạo dòng mới, `revocations.open` từ chối dòng đã đóng |
| Đã có tác vụ thu hồi cùng lý do | Có: trả tác vụ cũ, không tạo thêm |
| Quyền của IT Admin | Có: `requireActingItAdmin` trong giao dịch |
| **Yêu cầu gia hạn đang chờ** | **Không**: lần hai vẫn mở thu hồi |

Khe này đã có từ trước, nhưng chạy lại làm nó rộng thêm ít nhất thời gian chờ phát hiện khóa chéo. Bọc cả phần kiểm thì khớp SPEC và không tốn gì, vì phần đó chỉ đọc.

**Chữ thay** PLAN Task 13 bước 3:

> `VD-S15c`, `d`. `startRevocation`: bọc bằng `retryOnceOnDeadlock` **từ lúc đọc `factsOf` tới hết `runner.run`**, sau khi đã lấy `now`, `today`; lần hai phải kiểm lại hạn, gia hạn đang chờ và quyền. MUT-S15. Commit.

Thêm ví dụ:

> | VD-S15d | Như c, nhưng trước lần chạy thứ hai có yêu cầu gia hạn đang chờ quyết | Bấm một lần | 409 `ASSIGNMENT_EXPIRY.RENEWAL_PENDING`, giao dịch chỉ chạy một lần, không mở tác vụ | unit |

MUT-S15 thêm: _chỉ bọc giao dịch ở `startRevocation`_ ⟹ VD-S15d.

### Nit của 7D

| Mã | Chỗ, bằng chứng | Chữ thay |
| --- | --- | --- |
| D-6 | PROMPT dòng 3 còn ghi _16 việc S1 → S15_ | _16 việc S1 → S16_ |
| D-7 | PLAN dòng 75 để coder tự đọc rồi GAP hai nơi gọi còn lại. Đọc mã đã trả lời được, xem mục 4 | `revocation-aftermath.service.ts`: _truyền `startDate: null`; kỳ `MEMBERS` đang chạy luôn có ngày gia hạn (CHECK `subscriptions_members_payment_day`)_. `vendor-charge.policy.ts`: theo câu hỏi 3 |
| D-8 | Lưới ngày cuối tháng, mua đúng ngày mốc, và ca chỉ có ngày kết thúc chưa có ví dụ | `VD-S9g` thêm: _bắt đầu 31/10/2026, chu kỳ tháng, mua 15/02/2027 ra 28/02/2027, mua 28/02/2027 ra 31/03/2027; bắt đầu 05/11, mua đúng 05/12 ra 05/01/2027_. `VD-S9h` thêm: _chỉ có ngày kết thúc 15/01/2027 ra 15/01/2027_ |
| D-9 | PLAN _Ràng buộc chung_ chỉ cho `VD-S9c` kiểm số cố định ở unit. `BACKLOG.md` dòng nợ 14 còn ghi _đóng, không làm_, trái `D31-41` | _106.667 đ (`VD-S9c`) và 320.000 đ (`VD-S9f`) kiểm ở unit với ngày cố định_. Nợ 14: _mở lại theo `D31-41`, làm ở 7D S9_ |

## 4. Trả lời các câu của brief về 7D

**`nextBillingBoundary`: bảy lời gọi ở năm tệp.**

| Nơi | Xử lý |
| --- | --- |
| Phần ghế gộp, mua thêm ghế (hai chỗ trong policy hóa đơn) | Truyền ngày bắt đầu |
| Ghế mua theo Request (chỗ thứ ba) | Truyền `null` (D-3) |
| `seat-purchase.policy.ts`, hai chỗ | Truyền ngày bắt đầu, sửa cả nơi gọi (D-1) |
| `revocation-aftermath.service.ts` | **Không cùng lỗi** với kỳ đang chạy. Truyền `null` |
| `vendor-charge.policy.ts` | **Cùng lỗi**: gói cam kết 12 tháng thiếu cả hai ngày thì màn Request không hiện ước tính tiền mua ghế. Cần thêm `startDate` vào `PlanVendorChargeContext` (`licensing-pool-stock.api.ts`) |

**Đường còn trống sau khi sửa:**

- `cycleMonths`: chỉ trống khi chu kỳ trống hoặc `OTHER`. CHECK `subscriptions_active_complete` bắt kỳ `ACTIVE` không phải mua một lần phải có ngày bắt đầu và chu kỳ, nên kỳ theo tháng, quý, năm luôn tính được mốc.
- `wholeSubscriptionSource`: không dùng mốc kỳ. Trống khi thiếu số ghế hoặc giá tháng của kỳ.
- Kỳ có từ hai dòng mà một dòng chưa mở sổ: vẫn cố ý không có số dự kiến (`VD-M1s`), không thuộc `D31-41`.
- Ngày đếm ghế (`seatsOfSelectedLines`) đã lùi về ngày bắt đầu từ trước, nên luật mới cùng lưới với nó; phần ghế gộp không bị đếm trùng.

**S16:**

- `recipientsOf` của liên kết thuê bao là nơi duy nhất chọn người nhận hai thông báo `PURCHASE_INVOICE_CONFIRMED`, `PURCHASE_INVOICE_RETURNED`.
- Ngoài thông báo còn **thư biên nhận đã ký**: `purchase-invoice-verify-signing.service.ts:179` gửi thẳng tới email người nộp, kể cả người đã nghỉ. Xem câu hỏi 2.
- Người nộp đổi vai hoặc bị khóa mà chưa nghỉ: theo chữ SPEC hiện nay vẫn chỉ báo người đó, trong khi route nộp lại đòi vai `IT_ADMIN`. Xem câu hỏi 1.
- IT phụ trách chính là người đang ký: người đó nhận thông báo về việc mình vừa làm, vô hại. Hóa đơn thuê bao nay cũng vậy, không cần luật riêng.

**Test mới đỏ và đột biến:**

| Ví dụ | Trước khi sửa | Đột biến |
| --- | --- | --- |
| S9f, S9g | Đỏ, đúng PLAN | _Bỏ mốc ngày bắt đầu_: bắt được |
| S9h | Xanh, đúng PLAN | _Ưu tiên ngày bắt đầu_ ra 05/01/2027: bắt được |
| S15c | Đỏ, vì lỗi `40P01` đi thẳng ra ngoài | Bỏ bọc: bắt được |
| S16a | Đỏ | _Luôn báo người nộp_: bắt được |
| S16b, c, d | Xanh, đúng PLAN | b, c bắt đúng đột biến đã ghi; d không gắn đột biến |

## 5. Phát hiện 7A và 7C

| Mã | Mức | Chỗ, bằng chứng | Chữ thay |
| --- | --- | --- | --- |
| A-1 | Nit | SPEC dòng 197 `VD-7A16` có `R21` **và `R22`**; PLAN-SEED dòng 100 chỉ thử `R21` | Thêm vào PLAN: _Rồi `R22` (NV-ENG3 đang giữ Microsoft 365): cùng 422, trạng thái không đổi_ |
| A-2 | Nit | `VD-7A13` có hai vế _Cho_, trong đó có _DB đang có thông báo bản cũ_, nhưng đòi `tool_status_snapshots` không có dòng nào. DB nạp bằng bản cũ đã có dòng, và lượt nạp không xóa. `seed-notice-upgrade` chỉ chạy bước thông báo nên không kiểm được bảng này | _Nạp trên DB trống: bảng `tool_status_snapshots` không có dòng nào (kiểm ở `seed-rerun`). DB cũ: chỉ kiểm thông báo được nâng cấp; dòng trạng thái cũ giữ nguyên, không xóa_ |
| A-3 | Nit | `VD-7A15` chưa nói đặt ở tệp nào; PLAN bước 3b của Task 9 kể các ca giữ kỳ vọng mà thiếu 7A15, 7A16 | Bước 4: _`VD-7A15` đặt ở `seed-demo-people.integration-spec.ts`_. Bước 3b: thêm _`7A15`, `7A16`_ |
| A-4 | Nit | SPEC 7A dòng 3 còn ghi mã đối chiếu phần A là `e0a3368d0`, và _Chưa giao code_ | _`origin/int/d6` `53900c9be`_; bỏ _Chưa giao code_ |
| C-1 | Nit | PLAN 7C dòng 7 còn _ba nhánh, nhánh nợ Task 1 → 9_, trái bảng bốn nhánh ngay dưới | _Bốn nhánh, theo bảng ở Ràng buộc chung. Các việc nợ sửa nhỏ, độc lập. Báo cáo (Task 10) chỉ thêm route đọc_ |
| C-2 | Nit | SPEC 7C dòng 136 còn _sau khi `feat/ai-90` đã gộp_ | _Làm ở nhánh từ `dev` (`feat/ai-90` đã gộp)_ |

**Đối chiếu `egm/09`:**

| Điểm | Đã vào |
| --- | --- |
| A-1 Critical | SPEC A3 có ngoại lệ ENG; PLAN Task 9 có `pastBaseOf` và ba ca unit |
| A-2 | `VD-7H12`, PLAN Task 10, MUT-7H5 |
| A-3 | A13, `InvoiceSpec.seller`, `readPageOf`, các kỳ vọng cũ |
| A-4 | PLAN và hai prompt đều tách từ `int/d6` |
| A-5 | A12 tắt cờ, PLAN bỏ mọi lời gọi gửi trạng thái, `VD-7A13`, MUT-7A8 |
| A-6 | PLAN Task 4 bước 2 và 4, `VD-7A16`; còn lệch nhỏ ở `R22` (A-1 trên) |
| A-7 → A-12 | Đủ |
| C-1 → C-5 | Đủ: bảng chia người, hai prompt, hai tệp tiến độ, khối `after` của nhật ký, mã đối chiếu, `personId()` cho route của 7D |

**Luật cũ còn sót:** không có câu nào bảo tách từ `int/d6-dev`, giữ cờ `true` cho bản mới, hay làm `W9-INV-17` sau. Bốn chỗ `int/d6-dev` còn lại ở SPEC 7A (dòng 5, 9, 37, 39) là số đo lịch sử, đúng ngữ cảnh.

## 6. Câu cần Owner chọn

1. **Người nộp hóa đơn còn làm ở công ty nhưng không còn làm IT, hoặc tài khoản bị khóa.** Ví dụ: Hà chuyển sang phòng khác, Finance trả hóa đơn, chỉ Hà nhận tin mà Hà không nộp lại được.
   - (a) **Coi như người đã nghỉ, báo IT phụ trách phòng.** Khuyến nghị: cùng một lỗi, dùng luôn hàm sẵn có.
   - (b) Chỉ xử lý người đã nghỉ, đúng chữ `D31-42`. Khi đó D-4 thay điều kiện bằng `getEmployee(submittedBy, tx)` có `status` là `ACTIVE`.
2. **Thư biên nhận khi Finance ký hóa đơn của người đã nghỉ.** Nay thư có số hóa đơn, hãng và số tiền vẫn gửi tới email của người đó.
   - (a) **Gửi cho người nhận thay ở S16, không gửi cho người đã nghỉ.** Khuyến nghị. Thêm một ví dụ và tệp `purchase-invoice-verify-signing.service.ts` vào Task 14.
   - (b) Giữ như nay; SPEC S16 ghi rõ chỉ đổi thông báo trong ứng dụng.
3. **Ước tính tiền mua ghế ở màn Request khi thuê bao thiếu cả hai ngày.**
   - (a) **Sửa luôn cùng S9**, để màn Request, màn mua ghế và hóa đơn ra cùng một số. Khuyến nghị. Ví dụ: cam kết 12 tháng, trả tháng, bắt đầu 05/11, xem ngày 20/12, giá 310.000 đ ⟹ tới 05/01/2027, 160.000 đ.
   - (b) Để nguyên: màn Request không hiện ước tính.

## 7. Đã kiểm và thấy đúng

- **Tính lại S9:** `VD-S9f` mốc 05/01/2027, 12/31 + 4/31 = 16/31 tháng, 2 × 310.000 ⟹ đúng 320.000 đ. `VD-S9g` 05/11/2027 và 05/02/2027. `VD-S9h` 20/01/2027. `VD-S9c` 106.667 đ.
- **Lưới ngày 29 → 31** luôn đếm từ ngày gốc: gốc 31/10 ra 28/02 rồi 31/03; gốc 29/11 ra 28/02 rồi 29/03. Mua đúng ngày mốc thì ra mốc kế, trọn kỳ. Chu kỳ quý đúng.
- **Mua trước ngày bắt đầu kỳ** đã bị chặn (`SeatPurchaseBeforePeriodError`), nên mốc không lùi trước kỳ ở đường mua ghế.
- **`VD-S16d`:** số của hóa đơn bị trả không bị giữ (`numberIsOpen` bỏ qua `RETURNED`). IT phụ trách đọc được hóa đơn theo phòng của Request.
- **S15:** `retryOnceOnDeadlock` chỉ chạy lại đúng một lần, chỉ với `40P01`.
- **7A:** 25.003.355 ÷ 1,05 làm tròn lên trăm nghìn là 23.900.000; cộng dự phòng 2.390.000 thì còn 1.286.645. Dự báo khoảng 104,6 % số cơ sở, nhịp chi khoảng 103,4 % (dưới 110 %) ⟹ vàng, còn trong dự phòng.
- **Mã số thuế `0109998873`** sai số kiểm tra (đúng phải là 6), nên câu _không thể là mã thật_ đúng.
- **Số lượng hóa đơn mẫu:** nay 16 hóa đơn và 10 bản đọc trong bộ dữ liệu, thêm một thành 17 và 11; `seed-rerun` nay `SUBMITTED` 10, `COMPLETED` 8, khớp PLAN.
- **7C:** Bảo giữ N8, N10, N11, N12 (Task 7, 9, 8); Neon giữ N1 → N7, N9, N13, N15 → N17; N14 và báo cáo ở prompt riêng. Không việc nào trùng, không việc nào sót.

**Chưa kiểm:** không chạy unit, integration hay CI. Các câu _đỏ_, _bắt được_ ở mục 4 là đọc mã suy ra. Chưa kiểm một người có thể giữ cùng lúc vai Finance và IT Admin hay không.
