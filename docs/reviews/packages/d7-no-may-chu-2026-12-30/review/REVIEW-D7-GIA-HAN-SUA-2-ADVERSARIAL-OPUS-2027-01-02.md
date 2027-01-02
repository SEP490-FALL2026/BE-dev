# Soát đối kháng gói gia hạn (7C, Bảo), SHA `b6428dec2`, base `167b668ad`

**Kết luận: chưa nên gộp.** Không có Critical. Có **1 Required**, là hồi quy tiền do gói sinh ra, cùng họ với CH-1 nhưng mới vá một nửa. Thêm 1 lỗi có sẵn cùng cơ chế với N18 (cần điều phối quyết) và 7 Nit.

Skill đã đọc: `code-review-and-quality`, `doubt-driven-development`, `security-and-hardening`. Không chạy chéo model vì phiên không tương tác.

## Phát hiện

### R-1. Required, HỒI QUY so với `dev`: bản nháp vẫn mất giá USD khi điền nốt

**Chỗ:** `src/modules/catalog/subscription/subscription.policy.ts`, `originalPriceAfterChange` (dòng 260-274).

**Nguyên nhân:** hàm so `current.monthlyUnitPriceMinor === next.monthlyUnitPriceMinor`. Bản nháp chưa có giá tháng thì vế trái là `null`. `null` so với 100.000 luôn khác, nên 4 USD bị xóa dù không ai đổi giá. Khi chu kỳ đã có sẵn, `sameUnitPrice(null, 100.000)` cũng ra `false` và xóa.

**Đã tái hiện:** gọi `SubscriptionChangeService` + `SubscriptionPeriodLinesService` + `SubscriptionPricingService` thật, kho giả trong bộ nhớ, chạy cùng kịch bản trên nhánh và trên mã `167b668ad`:

| Ca            | Lời gọi                                                                                                                                                                       | `dev`         | Nhánh             | Đúng ra   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------- | --------- |
| A             | `POST /subscriptions {lines:[{planId, quantity:8}], originalPrice: 4 USD}` (chưa giá, chưa chu kỳ), rồi `PATCH {billingCycle:'MONTHLY', startDate, monthlyUnitPrice: 100000}` | ACTIVE, 4 USD | ACTIVE, **trống** | giữ 4 USD |
| B             | `POST` như trên, có `billingCycle:'MONTHLY'` và `startDate`, chưa giá; rồi `PATCH {monthlyUnitPrice: 100000}`                                                                 | 4 USD         | **trống**         | giữ       |
| C             | `POST` chưa giá; `PATCH {unitPrice: 100000, originalPrice: 4 USD}`; `PATCH {billingCycle:'MONTHLY', startDate}`                                                               | 4 USD         | **trống**         | giữ       |
| D (đối chứng) | `PATCH {monthlyUnitPrice: 100000}` trước, `PATCH {billingCycle, startDate}` sau                                                                                               | 4 USD         | 4 USD             | giữ       |

- A và D là cùng dữ liệu, chỉ khác gộp một lần hay chia hai lần lưu, mà kết quả ngược nhau.
- Ca C trái thẳng `D02-1` ("đã có giá ngoại tệ, điền chu kỳ lần đầu: giữ"), vì giá 100.000 đ không đổi.
- Ca A, B: SPEC chưa nói "điền **giá** lần đầu". Đây là vùng tiền, đúng ra coder phải ghi GAP.

**Người dùng đi tới được không:**

- Mô tả `subscriptionCreate` ghi rõ "A single line with incomplete dates **or price** may be saved as a draft".
- Form sửa của FE trên máy (`Code/FE-web/.../subscription-update.ts`) với bản nháp chưa có dòng sẽ gửi `monthlyUnitPrice` + `billingCycle`, và **không** gửi `originalPrice` khi ô đó không đổi. Đúng dạng A và B.
- Form tạo nhiều dòng của FE hiện bắt nhập giá, nên bản nháp chưa giá hiện chủ yếu tạo qua API.

**Hậu quả tiền:** GitHub 8 ghế, hóa đơn 4,20 USD thay vì 4,00. Lệch 1,60 USD mỗi tháng, khoảng 40.000 đ (tỷ giá 25.000), không có phiếu `UNIT_PRICE`. IT không được báo là 4 USD vừa nhập đã mất. Vì N11 mang giá gốc sang kỳ kế, mất ở kỳ đầu là mất ở mọi kỳ sau. Ngưỡng lệch tiền mặc định 5 %, mà ca này lệch đúng 5 %, nên không thể trông vào `EXPECTED_AMOUNT`.

**Chiều ngược lại, cùng hàm (có sẵn trên `dev`, trái SPEC "sửa giá thì xóa"):** `PATCH {unitPrice:100000, originalPrice:4 USD}`, `PATCH {monthlyUnitPrice:130000}`, `PATCH {billingCycle:'MONTHLY', startDate}`. Kết quả 130.000 đ mà vẫn 4 USD. Lý do: khi chưa có chu kỳ, `unitMoney` là `null` và `sameUnitPrice(…, null)` trả `true`. Ca GAP-11 (`OTHER`) cũng từ gốc này.

**Hướng sửa (đã thử trên hàm thật, 11/11 ca đúng: A, B, C, N11d/g/h/i/k, giá đổi khi chưa có chu kỳ, C kèm đổi giá, `OTHER`):**

1. Chưa từng có giá VND nào (cả `unitPrice` và giá tháng đều `null`): giữ, trừ khi đổi chu kỳ **đã có**.
2. Điền chu kỳ lần đầu: so `current.monthlyUnitPriceMinor ?? derivedMonthlyUnitPriceMinor(current.unitPrice, nextCycle)` với giá tháng mới.
3. Còn lại: giữ khi cả giá kỳ **và** giá tháng đều không đổi, và chu kỳ không đổi.

Cần thêm VD cho A, B, C. Nên xác nhận với Owner câu "điền giá VND lần đầu có phải sửa giá không"; khuyến nghị: không phải.

### S-1. Lỗi CÓ SẴN, cùng cơ chế với N18, điều phối quyết: số ghế tối thiểu của dòng nháp bị xóa

**Chỗ:** `subscription-period-lines.service.ts:269` (`patch = { monthlyUnitPriceMinor, minimumSeats: input.minimumSeats }`), nhận `updated.vendorMinimumSeats` từ `subscription-change.service.ts:244`.

- Tái hiện: bản nháp có dòng, `PATCH /subscription-lines/:id {minimumSeats: 5}`, rồi `PATCH /subscriptions/:id {autoRenew: true}`. Dòng về `null`, không có nhật ký `SUBSCRIPTION_LINE.UPDATED`. Chạy thật: `min 5` thành `min null`, giống hệt trên `dev`.
- Hậu quả: hãng bắt mua tối thiểu 5, công ty cần 3. Đích ghế khi gia hạn tính ra 3 thay vì 5 (`lineTargetOf`). Thiếu 2 × 130.000 = 260.000 đ mỗi tháng so với hóa đơn.
- N18 chỉ nói về giá nên **không** phải coder làm sai SPEC. Nhưng đây là đúng dòng mã Bảo vừa viết lại, và `D22-13` yêu cầu sửa trọn.
- Hướng sửa: nhánh cập nhật dòng chỉ ghi khi người dùng thật sự gửi `vendorMinimumSeats` trong lần PATCH đó.

### Nit

1. **Mô tả API và `FE-HANDOFF` sai với mã hiện tại.** `subscriptionUpdate` nói điền chu kỳ lần đầu thì giữ nếu giá tháng VND không đổi; ca C không đúng thế. Câu "Changing the VND price … clears" cũng sai với bản nháp chưa có chu kỳ. Sửa R-1 xong thì hai câu này đúng lại.
2. **`src/modules/catalog/README.md:126`** còn ghi "Hệ thống đồng bộ giá dòng khi kích hoạt nháp". Sau N18 chỉ đúng với dòng chưa có giá.
3. **Mô tả API gia hạn không nhắc** kỳ mới mang giá ngoại tệ và hợp đồng của kỳ cũ (`subscriptionRenewalRecord`). IT thấy kỳ mới có sẵn hợp đồng mà không biết vì sao.
4. **FE cần biết:** form sửa chỉ gửi `originalPrice` khi ô đó đổi. IT chỉnh 100.000 thành 105.000 đ vì tỷ giá, USD vẫn 4, thì 4 USD bị xóa dù vẫn hiện trên form. Đúng SPEC, nhưng `FE-HANDOFF` nên ghi thẳng: "đổi giá mà giá ngoại tệ giữ nguyên thì vẫn phải gửi lại".
5. **Thời hạn 4 giây của `VD-N12d`** tính cả lúc gửi HTTP và xác thực. Máy CI nghẽn có thể đỏ oan. Nên dùng 10 giây, bằng mặc định của `waitForLockWaiters`; hạn một test là 30 giây nên vẫn đủ.
6. **Chú thích lớp `SubscriptionChangeService`** còn ghi giá gốc "is only kept" và "kept as given", không còn đúng.
7. **`VD-N12c … link`** vẫn không thể đỏ khi bỏ khóa kỳ (PH-3). Đã có `VD-N12d` bù, chấp nhận.

## PH và CH

| Điểm | Trạng thái                | Căn cứ                                                         |
| ---- | ------------------------- | -------------------------------------------------------------- |
| PH-1 | Xong phần giá             | Dòng 268 và 342 chỉ ghi khi giá ≤ 0. Còn S-1 cho ghế tối thiểu |
| PH-2 | Xong                      | SPEC N8 đã sửa câu, mã giữ nguyên                              |
| PH-3 | Xong                      | `VD-N12d` đỏ thật khi bỏ khóa (mục 5)                          |
| PH-4 | Xong một phần             | Có mô tả ở hai route và trường; còn câu sai (Nit 1)            |
| PH-5 | Xong                      | Mô tả route sửa dòng và `FE-HANDOFF` có nhắc                   |
| PH-6 | Không làm theo quyết định | Khớp GAP-11; hướng sửa R-1 xóa luôn phần `OTHER`               |
| PH-7 | Xong                      | `git grep` không còn `lockPeriod(…, 'SHARE')`                  |
| CH-1 | **Chưa trọn**             | Đúng khi giá tháng đã có; sai ở A, B, C (R-1)                  |
| CH-2 | Không đổi mã              | Dữ liệu demo nay nộp GitHub bằng USD (mục 7)                   |
| CH-3 | Xong                      | Điều kiện `status !== 'ACTIVE'`, `VD-N8g`                      |
| CH-4 | Bỏ theo quyết định        |                                                                |

## Mục 2. Bảng N11

Chạy bằng `resolveSubscriptionPrices`, `sameUnitPrice`, `originalPriceAfterChange` thật: 17 trạng thái × 17 thay đổi. Mọi ca dưới đây **không** gửi `originalPrice`; khi đó `dev` **luôn giữ** giá gốc. Gửi giá trị hoặc `null` thì cả hai bản ghi đúng giá trị gửi.

| Trạng thái trước                                       | Thay đổi                                                    | Nhánh                    | Đúng ra        |                   |
| ------------------------------------------------------ | ----------------------------------------------------------- | ------------------------ | -------------- | ----------------- |
| DRAFT, chu kỳ null, chưa giá                           | chỉ điền tháng hoặc năm                                     | giữ                      | giữ            | ✓                 |
| như trên                                               | `unitPrice` 100k, hoặc chu kỳ + giá (một hay cả hai trường) | **xóa**                  | giữ            | **✗ A**           |
| như trên                                               | chỉ `monthlyUnitPrice`                                      | giữ                      | giữ            | ✓                 |
| DRAFT null, chỉ `unitPrice` 100k                       | điền tháng, có hoặc không gửi lại 100k                      | **xóa**                  | giữ            | **✗ C**           |
| như trên                                               | điền năm                                                    | xóa (giá tháng ra 8.333) | SPEC chưa nói  | hiếm              |
| như trên                                               | `unitPrice` 130k, hoặc điền tháng + 130k                    | xóa                      | xóa            | ✓                 |
| như trên                                               | `monthlyUnitPrice` 130k, chưa điền chu kỳ                   | **giữ**                  | xóa            | ✗ có sẵn          |
| DRAFT null, giá tháng 100k                             | điền tháng hoặc năm, giá tháng như cũ                       | giữ                      | giữ            | ✓ N11i            |
| như trên                                               | điền chu kỳ + giá khác                                      | xóa                      | xóa            | ✓ N11k            |
| như trên, **không dòng**                               | `monthlyUnitPrice` 130k, chưa chu kỳ                        | **giữ**                  | xóa            | ✗, chỉ dữ liệu cũ |
| DRAFT MONTHLY, chưa giá                                | giá 100k (trường nào cũng vậy)                              | **xóa**                  | giữ            | **✗ B**           |
| DRAFT hoặc ACTIVE MONTHLY, ANNUAL, QUARTERLY đã có giá | không đổi, hoặc gửi lại giá cũ                              | giữ                      | giữ            | ✓ N11d            |
| như trên                                               | đổi giá, hoặc đổi chu kỳ (kể cả cùng tiền VND mỗi kỳ)       | xóa                      | xóa            | ✓ N11g, h         |
| ACTIVE OTHER (dữ liệu cũ)                              | `monthlyUnitPrice` 130k                                     | **giữ**                  | xóa            | ✗ GAP-11          |
| OTHER                                                  | sang tháng hoặc năm                                         | xóa                      | xóa (`D01-19`) | ✓                 |
| PERPETUAL (K4)                                         | không gửi hoặc gửi giá cũ / đổi giá                         | giữ / xóa                | giữ / xóa      | ✓                 |

- **Có dòng** (mọi thuê bao K2 đã có giá): gửi `unitPrice` hay `monthlyUnitPrice` bị từ chối `PRICE_ON_LINES`, nên chỉ còn đổi chu kỳ. Sửa giá đi qua dòng: `recordPriceEdit` xóa đúng khi giá khác.
- **PERPETUAL không rơi vào nhánh "điền lần đầu"** vì không được khai chu kỳ. API hiện không tạo mới loại này.
- **Điểm nên hỏi:** bản nháp 100.000 đ mỗi tháng, 4 USD, điền **trả năm** thì giữ 4 USD (đúng chữ `D02-1`, giống `dev`). `originalPrice` lại là giá theo chu kỳ trả, nên hóa đơn 48 USD sẽ bị `UNIT_PRICE`. Mô tả API nên nhắc nhập lại khi chọn trả năm.

## Mục 3. N18

**Các đường từ nháp vào dùng:**

- **`PATCH` và `POST …/completions`** đều qua `activatePeriod`: giữ giá dòng. Đúng.
- **Kỳ kế nháp (chu kỳ Khác):** dòng tạo với giá dòng đã nhận, kích hoạt không đổi. Đúng. Kỳ nhiều dòng có giá chung `null` thì giữ nguyên như cũ.
- **Khai mới:** dòng nhận giá trực tiếp, không qua ghi đè.
- **Seed:** dòng mang giá từ `POST`, chỉ `PATCH` bản nháp còn sót. Không lệch.
- **Nhập số dư đầu kỳ** của thuê bao K2 đi qua cùng route khai. Không thấy đường ghi dòng nháp riêng.

**Có chỗ nào trước dựa vào ghi đè để có giá đúng không?** Không tìm thấy. Từ khi có dòng, giá chung không sửa được qua API (`PRICE_ON_LINES`), nên hai giá chỉ lệch khi IT sửa dòng, và khi đó giá dòng mới đúng.

**Dòng 130.000, giá chung 100.000, 8 ghế:**

| Nơi đọc                                                                      | Lấy giá nào                                                     | Lệch tiền                                                               |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Thực chi seat-tháng                                                          | giá dòng theo tháng; giá chung chỉ khi không có dòng            | không                                                                   |
| Chi phí kho, ghế trống, phần chưa phân bổ                                    | giá dòng                                                        | không                                                                   |
| Giá gói khi gửi Request, ngân sách quý                                       | giá dòng trước (`findPricedLineOfPlan`)                         | không                                                                   |
| Baseline ngân sách, cam kết đang chạy                                        | giá dòng; truy vấn gốc đọc giá chung rồi được thay              | không                                                                   |
| Hóa đơn kỳ, trần hóa đơn, mua thêm ghế                                       | giá dòng                                                        | không, khi sổ ghế đã mở                                                 |
| Hóa đơn khi sổ ghế **chưa mở** và ≤ 1 dòng (thuê bao còn nháp)               | giá **chung** (`wholeSubscriptionSource`)                       | 800.000 so với 1.040.000, lệch 240.000 đ. **Có sẵn**, hết khi kích hoạt |
| Tiết kiệm khi gia hạn                                                        | từng dòng; giá chung chỉ khi một bên không có dòng              | không                                                                   |
| Nâng gói, KPI bỏ lỡ, phí tới kỳ sau, tiết kiệm G3/G4                         | giá dòng                                                        | không                                                                   |
| Kỳ kế tự ghi                                                                 | giá dòng; `locked.unitPrice` chỉ dùng khi không có dòng phục vụ | không; giá chung kỳ mới về 130.000                                      |
| `GET /subscriptions`, `/:id`: `unitPrice`, `monthlyUnitPrice`, `taxEstimate` | giá **chung**                                                   | Hiện 100.000 cạnh dòng 130.000; thuế ước tính hụt theo 30.000 đ mỗi ghế |

Dòng cuối là hành vi **có sẵn** khi sửa giá dòng của thuê bao đang dùng, SPEC N18 cho giữ. Điểm mới là nó nay xuất hiện cả với thuê bao vừa kích hoạt từ nháp. Chỉ là hiển thị.

## Mục 4. N8

- **Trạng thái:** enum chỉ có `DRAFT`, `ACTIVE`. Có thêm cột `closed_at`, không phải trạng thái.
- **Chuỗi ACTIVE, DRAFT, ACTIVE:** mã dừng trước kỳ nháp. Đọc đúng chữ SPEC thì phải nhảy qua, nhưng không tạo được bằng API: gia hạn kỳ nháp bị từ chối (`renewal-record.policy.ts:30`, `NOT_ACTIVE`), lượt tự động chỉ lấy `ACTIVE`, và `ACTIVE` không lùi về nháp. LÝ THUYẾT.
- **Kỳ hủy, kết thúc, hết hạn không gia hạn:** không có kỳ sau, lấy người của kỳ `ACTIVE` cuối. Đúng.
- **Người phụ trách null:** sang Super Admin. Không có cả hai: để nguyên. Đúng.
- **Vòng lặp:** ngày bắt đầu phải tăng dần nên luôn dừng.
- **Lượt mở và lượt soát** dùng chung `currentPeriodOwners` và `assigneesOf`, ra cùng người.
- **Hệ quả nên biết:** kỳ 12 đổi A sang C, kỳ 1 nháp vẫn ghi A. Khi kỳ 1 thành `ACTIVE`, việc quay về A. Đúng luật `D01-18`; muốn C giữ thì phải đổi người cả ở kỳ nháp.

## Mục 5. N12

- **Bỏ `SHARE`:** hai nơi gọi còn lại dùng `UPDATE` và `NO KEY UPDATE`. Ba nhánh sắp gộp cũng không thêm lời gọi `SHARE`.
- **Thứ tự 6 → 6c → 7 → 7c** giữ đúng. `NO KEY UPDATE` không chặn `KEY SHARE` của `link`.
- **`VD-N12d` có đỏ khi bỏ khóa kỳ:** không khóa kỳ thì `link` lấy hợp đồng trước, rồi kẹt ở kiểm khóa ngoại lúc chèn liên kết. Test vẫn thấy "đang bị chặn bởi pid", nhưng `FOR UPDATE NOWAIT` báo lỗi. Khớp dòng đỏ Bảo ghi. Kết luận này suy từ mã, tôi không dựng database.
- **Dọn dẹp:** `finally` đóng kết nối giữ khóa rồi đợi `link`, lời gọi đã có `catch`. Không treo kết nối khi đỏ. Rủi ro chập chờn duy nhất là 4 giây (Nit 5).

## Mục 6. Test

| VD         | Nhận xét                                                            |
| ---------- | ------------------------------------------------------------------- |
| N8g, N8h   | Đủ chữ SPEC. N8g kiểm trước rằng kỳ sau đúng là `DRAFT` đã tới ngày |
| N11i       | Đủ: `ACTIVE`, 4 USD, hóa đơn 4,20 mở `UNIT_PRICE`                   |
| N11k       | Đủ, unit như SPEC. Thiếu ca giá tháng `null`, nên R-1 lọt           |
| N12d       | Đủ cả hai vế                                                        |
| N18a, N18b | Đủ; N18a đi tới Request và ký hóa đơn                               |

Không thấy kỳ vọng nào bị nới, không ca nào sai tầng. Năm suite unit liên quan tự chạy: 63/63 xanh.

## Mục 7. GAP và gộp nhánh

- **GAP-9:** duyệt. SPEC 0.10 chỉ đổi N14.
- **GAP-10:** duyệt, khớp mã (chỉ đổi `updatedAt` khi có giá gốc để xóa).
- **GAP-11:** duyệt phần `OTHER`. Nhưng câu "giới hạn sửa vào ca điền chu kỳ đầu tiên" chính là chỗ bỏ sót A, B, C. Nên gom vào lần sửa R-1.
- **Thiếu GAP:** nháp chưa có giá tháng thì "giá tháng không đổi" hiểu thế nào. Đây là ca đọc hai nghĩa ở vùng tiền, luật cứng 1(b).

**Gộp thử bằng `git merge-tree`:**

| Nhánh                                  | Xung đột                         | Ghi chú                                                                                                                                              |
| -------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `24dfc0089` (dữ liệu demo)             | `test/config/suite-seconds.json` | Chỉ số đo; lấy bản mới rồi thêm hai suite của gói. `module-graph.md` tự gộp, nên sinh lại                                                            |
| `9ba351d3b` (AI)                       | không                            | Không chạm tệp chung                                                                                                                                 |
| `origin/fix/d7-no-may-chu` `72ec01aa5` | không                            | Chung `openapi.json`, `FE-HANDOFF.md`, `module-graph.md`: sinh lại, chạy `arch:docs:check`. Nhánh này cũng coi kỳ sau chỉ tính khi `ACTIVE`, khớp N8 |

**Dữ liệu demo hai năm có sinh phiếu lệch ngoài ý muốn không?** Không, lúc nạp:

- GitHub là **một** thuê bao kéo dài hai năm, không có chuỗi gia hạn.
- Hai thuê bao ghi gia hạn (GitHub, Canva) đều `nextPeriod: false`.
- Hóa đơn GitHub cũ và hóa đơn kỳ đều nộp 4,00 USD (`subscriptionExchangeFor`).
- `W8-INV-07` không khai USD nên nộp bằng VND, nhưng đích là `RETURNED`. Phiếu lệch chỉ mở lúc ký nên không sinh phiếu.
- Việc rà kho quá hạn giao đúng người phụ trách, nên lượt giờ không đổi người.

Sau khi máy chủ demo tự gia hạn GitHub, kỳ mới có 4 USD. Khi trình diễn phải nộp hóa đơn GitHub bằng USD; nộp VND sẽ ra `UNIT_PRICE`.

## Sổ tệp (32 tệp)

**Mã nguồn không phải spec:**

| Tệp                                                                                                                                     | Mức                                        |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `subscription.policy.ts`, `subscription-change.service.ts`, `subscription.dto.ts`, `subscriptions.controller.ts`                        | đọc hết                                    |
| `subscription-period.service.ts`, `public/subscription-period.api.ts`                                                                   | đọc hết                                    |
| `subscription-line.service.ts`, `subscription-line.repo.ts`, `subscription-period-lines.service.ts`, `subscription-lines.controller.ts` | đọc hết                                    |
| `contract-subscription.service.ts`, `contract-subscription.repo.ts`                                                                     | đọc hết                                    |
| `shared-pool-line-alert.service.ts`, `stock-idle-task-opening.service.ts`, `stock-idle-task.repo.ts`                                    | đọc hết                                    |
| `renewal-adjustment-alerts.policy.ts`                                                                                                   | đọc hết                                    |
| `audit-action-catalog-budgets.types.ts`                                                                                                 | **một phần**: trọn diff (một mục khai báo) |

**Test, tài liệu, tệp sinh:**

| Tệp                                                                                                                                                                                                         | Mức                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| hai suite integration mới                                                                                                                                                                                   | đọc hết                             |
| `subscription-change.service.spec.ts`, `subscription-period-record-next…spec.ts`, `subscription-line.service.spec.ts`, `shared-pool-line-alert.service.spec.ts`, `renewal-adjustment-alerts.policy.spec.ts` | trọn diff                           |
| `PROGRESS-D7-NO-BAO.md`                                                                                                                                                                                     | gần hết, thiếu vài dòng đầu bảng VD |
| `PLAN.md`, `FE-HANDOFF.md`, `database-business.md`, `budgets/README.md`, `module-graph.md`, `openapi.json`, `suite-seconds.json`                                                                            | trọn diff                           |

**Hợp đồng:** SPEC đọc N8, N11, N12, N18 và mọi VD, MUT liên quan. PLAN đọc Task 7 đến 9. `PROMPT-…-SUA-2` và hai báo cáo review trước đọc hết. `database-business.md` đọc các dòng tầng khóa liên quan. **Chưa đọc:** `AGENTS.md` và `ARCHITECTURE.md` của BE, `module-structure`.

## Chưa làm

- Không dựng PostgreSQL, không chạy integration, không tự chạy đột biến. Kết luận về khóa suy từ mã.
- **Kiểm kiểu toàn repo chưa có kết quả:** `tsc --noEmit` chạy nhiều phút chưa xong, tôi đã dừng. Cũng chưa kiểm kiểu trên bản gộp với ba nhánh.
- Không kiểm CI, nightly của SHA này.
- R-1 và S-1 tái hiện bằng dịch vụ thật với kho giả. Nên viết test integration đỏ trước khi sửa.
- Không ghi gì vào worktree: `git status` của `rv-d7m` sạch. `git merge-tree` có tạo object tạm trong kho Git.

Tệp thử trong `C:/Users/Asus/AppData/Local/Temp/claude/s/991994955035/scratchpad/opusC/`: `table.ts` (bảng mục 2), `seq.ts` (ca A đến G, chạy được cho cả hai bản), `fix.ts` (luật đề xuất), `dev/` (mã `167b668ad`).
