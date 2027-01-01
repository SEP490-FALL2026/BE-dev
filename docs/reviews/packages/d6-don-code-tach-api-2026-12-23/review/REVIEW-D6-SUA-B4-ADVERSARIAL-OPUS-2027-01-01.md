# Báo cáo đối kháng: lượt sửa A1 → A11, `a6f36a5e6` → `cd4c4c1b1`

**Kết luận: chưa đạt.**

- **A3 cộng `isPositiveMoney` làm hỏng hóa đơn tiếng Anh có dòng giảm giá, một loại rất thường gặp.** Trước đọc đúng và tự điền, nay trắng mọi ô tiền, dù AI trả hai lượt giống hệt nhau và không sai chữ nào.
- A3 vẫn còn hở đúng lỗi nó định chặn.

Skill đã đọc: `code-review-and-quality`, `doubt-driven-development`. Tôi là subagent nên không chạy được vòng phản biện lồng, cũng không chạy chéo model.

## 1. Bảng phát hiện

| Mã  | Mức                                          | Chỗ                                                                        | Tóm tắt                                                                             |
| --- | -------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| F1  | **Critical** (hồi quy)                       | `invoice-reading-run.service.ts:81`, cùng `invoice-span.policy.ts:374-378` | Hóa đơn tiếng Anh có dòng giảm giá bị bỏ trắng                                      |
| F2  | **Required**                                 | `invoice-reading-run.service.ts:72-76, 81`                                 | A3 còn hở: lượt hai mất tổng nhưng có thuế âm thì vẫn mất cờ và tự điền             |
| F3  | **Required** (hồi quy, hẹp hơn F1)           | `invoice-span.policy.ts:374-378`                                           | Hóa đơn VND một lượt có đơn giá gốc USD trong ngoặc mất phần điền sẵn               |
| F4  | **Required** (có từ trước, cùng loại với A1) | `ceiling-span.policy.ts:82, 129-144, 193-222`                              | `verifyCeilingSpans` còn hai đường chậm: 7,3 giây và 3,1 giây                       |
| F5  | **Required** (test)                          | `prefill/invoice-prefill-vd.policy.spec.ts`                                | Không test nào có dòng giảm giá qua hai lượt; các đột biến ở điều kiện mới sống sót |
| F6  | Optional                                     | `invoice-reading-run.service.ts:95-99`                                     | Giữ nhầm tên người mua, tạo cờ sai                                                  |
| F7  | Optional                                     | như trên                                                                   | Lượt một PDF, lượt hai OCR: bản đọc OCR mang tên `VERIFIED`                         |
| F8  | Optional                                     | như trên                                                                   | Chiều ngược: giữ lượt một thì mất tên đã xác minh của lượt hai                      |
| F9  | Nit                                          | `invoice-prefill.policy.ts:484-492`                                        | Ô đơn giá có hai kiểu danh sách lý do                                               |
| F10 | Nit                                          | `department-software-proposals.http-spec.ts`                               | Ca A7 vẫn xanh khi máy chủ trả 500                                                  |

### F1. Hóa đơn tiếng Anh có dòng giảm giá bị bỏ trắng

Đầu vào, hai lượt AI trả **giống hệt nhau**, số chép đúng, không kèm dấu:

```
INVOICE / Invoice number INV-7 / Currency: USD
Figma Seat 10 200.00 2,000.00
Discount 1 (500.00) (500.00)
Subtotal 1,500.00 / Tax 150.00 / Total 1,650.00
```

|                                 | Bản cũ                          | Bản mới                                       |
| ------------------------------- | ------------------------------- | --------------------------------------------- |
| Lượt được chọn                  | hai                             | một                                           |
| `subtotal`, `taxTotal`, `total` | 1500, 150, 1650, đều `VERIFIED` | cả ba `null`, `AMBIGUOUS`                     |
| Thành tiền các dòng             | 2000, −500                      | `null`, `null`                                |
| `netAmount` (tỷ giá 26.000)     | **39.000.000**                  | **trống**, `AMBIGUOUS`, `signConflict = true` |
| Thuế, số lượng, đơn giá         | 3.900.000; 10; 200 USD          | trống hết                                     |

**Nguyên nhân:**

1. Lượt `vi` không đọc được `500.00`, nên luật 5 không đổi dấu được. `isPositiveMoney` đọc nhờ kiểu `en`, thấy số dương nằm trong ngoặc, bật `signConflict`.
2. Lượt `en` đọc khép kín và đổi đúng dòng giảm thành −500 `VERIFIED`, không cờ.
3. `hasVerifiedNegativeHeaderMoney` chỉ tìm số âm ở ba ô tổng. Hóa đơn giảm giá có tổng dương nên lượt `en` bị loại.

Đây là ca VD-5i của SPEC-INV-90 (_chỉ dòng đó âm_) ở bản tiếng Anh. Mã làm **đúng chữ** của đề bài A3. Lỗi sinh ra khi ghép đề bài A3 với Phương án 1 ở `GAP-A3`.

**Số đo:**

- Dòng giảm in ngoặc, số kiểu `1,234.56`, AI đúng và hai lượt giống nhau: 60 hóa đơn sinh ra, bản cũ điền đúng **55**, bản mới **1**.
- Toàn bộ 18.000 hóa đơn: 427 ca từ điền đúng thành trống. 379 ca thuộc nhóm có dòng giảm, tín dụng hoặc thuế âm; 48 ca là dấu thật sự không chắc.
- Cả 427 ca cùng một đường: lượt một có cờ, lượt hai không, chọn lượt một.
- Cũng hỏng khi in `-500.00`, lượt một trả không dấu, lượt hai trả có dấu: 39.000.000 → trống. AI trả có dấu ở cả hai lượt thì vẫn đúng.

**Đề xuất (đã thử trên bản sao mã ngoài repo):** thay vế _số âm ở tổng_ bằng: mọi ô tiền mà lượt một để trống với lý do `AMBIGUOUS` (tổng, thuế, từng dòng hàng, từng dòng thuế) phải có giá trị ở lượt hai.

| Cách chọn lượt | 60 hóa đơn giảm giá ở trên | VD-A3a                | VD-A3b        | F2        |
| -------------- | -------------------------- | --------------------- | ------------- | --------- |
| Bản cũ         | 55                         | điền 52.000.000 (sai) | chọn lượt hai | điền sai  |
| Bản mới        | 1                          | trống                 | chọn lượt hai | điền sai  |
| Đề xuất        | **55**                     | trống                 | chọn lượt hai | **trống** |

- Nhóm có dòng giảm hoặc thuế âm, số ca điền đúng: cũ 2.829, mới 2.450, đề xuất 2.673. Phần chưa về đủ là các ca lượt hai thật sự thiếu ô.
- Lắp đề xuất: 1.025/1.025 unit test của `invoice-reading` và `ceiling-document` vẫn xanh.
- Muốn chặt hơn: ghi lại đúng ô bật cờ, đòi lượt hai ra số không dương ở ô đó. Cách này chặn cả ca lượt hai chép nhầm sang số khác. Tôi chưa thử.

### F2. A3 còn hở

`Subtotal 2,000.00`, `Tax credit (200.00)`, `Total (2,200.00)`. Lượt một đủ ba ô; lượt hai thiếu tổng, thuế là `(200.00)`.

- Cũ và mới đều chọn lượt hai, `signConflict` mất, tự điền **52.000.000**.
- Một số âm ở ô **khác** được coi là bằng chứng cho ô đang mâu thuẫn. Đề xuất ở F1 chặn được ca này (đã chạy: trống, giữ cờ).

### F3. Hóa đơn VND một lượt (câu hỏi B)

`Slack Pro 10 1.250.000 (50.00 USD) 12.500.000`, `Cộng 12.500.000`, `Thuế 1.250.000`, `Tổng cộng 13.750.000`, tiền tệ VND, AI chép đơn giá là `50.00`:

|                | Bản cũ                       | Bản mới            |
| -------------- | ---------------------------- | ------------------ |
| `signConflict` | không                        | **có**             |
| Tiền, thuế     | 12.500.000; 1.250.000 (đúng) | trống, `AMBIGUOUS` |
| Đơn giá        | suy ra 1.250.000 VND (đúng)  | vẫn 1.250.000 VND  |

- Cũng bị: đơn giá chỉ in `(50.00 USD)`; in `- 50.00 USD`; bản tiếng Anh tiền VND `1,250,000 (50.00 USD)`, đọc hai lượt.
- Không bị: AI chép `1.250.000`; đơn giá in trần `50.00 USD`.
- Cùng ô đó, lượt `vi` bật cờ còn lượt `en` thì không, vì khi đã xác minh VND cả hai lượt đều không đọc được `50.00`, và lượt `en` chỉ thử thêm kiểu `vi`.
- Đọc sát chữ luật 5 (_mọi chỗ in không sạch ⟹ `signConflict`, không điền tiền_) thì bản mới có lý. Nhưng nó trái mục tiêu _trước đọc đúng thì vẫn phải đúng_, nên cần điều phối hoặc Owner chốt.
- **Gợi ý (chưa thử):** dùng phép đọc nhờ ngôn ngữ kia chỉ để quyết định có chọn lượt hai không, không ghi thành `signConflict` khi chỉ có một lượt.

### F4. `verifyCeilingSpans` còn chậm (câu hỏi E)

Biểu thức A1 mới đã tuyến tính: 0 ms với mọi mẫu tôi thử, bản cũ 2.640 đến 2.930 ms. Hai đường khác vẫn chậm, cũ và mới như nhau:

| Văn bản 12.000 ký tự                          | Nguyên nhân                                                                       | Thời gian    |
| --------------------------------------------- | --------------------------------------------------------------------------------- | ------------ |
| `so ` × 2.000 rồi `1/1/2027 ` × 660, một dòng | `REF_DATE_RE` có `so\b.*\bngay`, chạy lại cho **từng ngày** trên cả phần đầu dòng | **7.260 ms** |
| `so 1/1/2027 ` lặp                            | như trên                                                                          | 1.951 ms     |
| `1 tỷ ` lặp, AI trả `1`                       | `verifyCeilingAmount` mở rộng hai phía lại từ đầu ở mỗi chỗ khớp                  | **3.080 ms** |
| `1 ` lặp, AI trả `1`                          | như trên                                                                          | 1.691 ms     |

- Theo cỡ 1.500 / 3.000 / 6.000 / 12.000 ký tự: đường ngày 21 / 126 / 932 / 7.260 ms, tức gần **bậc ba**; đường số tiền 51 / 193 / 767 / 3.080 ms, bậc hai.
- Nặng hơn lỗi A1 đã sửa (2,6 giây), cùng hàm, cùng nguồn vào là PDF do người dùng tải lên.
- **Sửa (chưa thử):** mỗi dòng chỉ gập chữ một lần và tìm `so` đầu tiên một lần; đường số tiền bỏ qua chỗ khớp nằm trong cửa sổ đã xét.
- Không đổi kết quả nhận số hiệu: 600.000 chuỗi ngẫu nhiên, 0 khác biệt, 1.303 chuỗi có khớp.

### F5. Test mới bắt được gì (câu hỏi F)

16 đột biến chạy thật trên bản sao ngoài repo, 1.025 test.

| Đỏ đúng như mong đợi                                                          | Sống sót                                                                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Bỏ điều kiện `signConflict` (VD-A3a); bỏ vế số âm (VD-A3b)                    | M3: bỏ vế `!second.signConflict`                                                                  |
| Bỏ đọc nhờ ngôn ngữ kia (VD-A3a, A3b)                                         | M4: số âm không cần `VERIFIED`                                                                    |
| Bỏ giữ tên (A2a, A2b); giữ tên chưa `VERIFIED` (A2d); luôn lấy lượt một (A2c) | M5: chỉ xét số âm ở `subtotal`, bỏ thuế và tổng                                                   |
| A9 bỏ nhánh `else`; A9 luôn thêm vào `missing`                                | M7, M8, M9 trong `isPositiveMoney`: bỏ kiểm lý do; luôn đọc kiểu `en`; đổi _dương_ thành _khác 0_ |
| Biểu thức A1 cũ (A1a với `đ`, `ế`); bỏ đòi có chữ (A1b)                       |                                                                                                   |

- Cần thêm: hóa đơn giảm giá đi trọn hai lượt (F1); thuế âm kèm mất tổng (F2); hóa đơn VND một lượt (F3); `OCR` với số âm (M4); số âm chỉ ở tổng hoặc thuế (M5).
- M7, M8 có thể tương đương, tôi chưa chứng minh.
- Ca VD-A1a với chữ `a` không bắt được biểu thức cũ (76 ms, dưới ngưỡng 200 ms); `đ` và `ế` thì bắt được.
- PROGRESS không có dòng đột biến nào cho `isPositiveMoney`, dù đây là mã mới ở vùng tiền, ngoài bảng việc.

### F6, F7, F8. Tên hãng (câu hỏi C)

- **F6:** `VERIFIED` chỉ nghĩa là chữ có trong văn bản, không phải đúng vai người bán. Lượt một trả `Acme Corp` (dòng _Bill to_), lượt hai `null` hoặc `Figma Inc` (sai dấu phẩy): cũ không có tên, không cờ; mới giữ `Acme Corp` `VERIFIED` ⟹ cờ `SELLER_NAME_DIFFERS` sai. Chỉ cảnh báo, không chặn. Mã đúng đề bài A2. Nếu muốn chặn: không giữ khi tên chỉ in ở dòng người mua, hoặc ghi nhận là giới hạn.
- **F7:** lượt một `PDF_TEXT`, lượt hai `OCR`: kết quả có `textSource = OCR` nhưng `sellerName` là `VERIFIED`; bản cũ là `NEEDS_CHECK`, `OCR`. H2 bỏ bản đọc OCR ở chỗ chọn bản đọc nên tôi không thấy đường ra cờ sai. Cùng một tệp đổi nguồn giữa hai lượt cũng khó xảy ra. Chỉ giữ tên khi hai lượt cùng `textSource` là đủ.
- **F8:** lượt một không có tên, lượt hai có tên `VERIFIED` nhưng bị loại ⟹ mất tên, mất cờ. Trước A3 đã có, nay nhiều hơn vì F1 loại lượt hai oan: 88 ca trong mẫu sinh mất tên đúng. Sửa F1 thì giảm phần lớn.
- **Đối tượng dùng chung:** không thấy lỗi. Phép gán thay thuộc tính trên đối tượng `fields` mới tạo, không sửa hằng `missing` của module; phần sau chỉ sửa `lines`.

### F9. Giấy hoàn tiền (câu hỏi D)

- Phía đọc API nhất quán: `CREDIT_NOTE` có trong enum, ô luôn `CHECK`, tối đa 12 lý do nên không tràn. Ô để trống vì nhiều giá không vào `missing`; README và FE-HANDOFF đã ghi.
- Đơn giá đã điền rồi bị xóa thì lý do chỉ còn `['CREDIT_NOTE']`, mất `CREDIT_LINES`, `MIXED_LINES`; đơn giá trống sẵn thì giữ lý do cũ và thêm `CREDIT_NOTE`. Đã ghi ở `GAP-A9`.
- Khi vừa có `signConflict` vừa là giấy hoàn tiền: ô tiền ghi `AMBIGUOUS`, ô đơn giá ghi `CREDIT_NOTE`. Chấp nhận được, nên ghi một câu cho FE.

### F10. Ca A7

`expect([401, 403, 422]).not.toContain(status)` vẫn xanh khi trả 500. Phép `safeParse` ngay trước đó mới là chỗ bắt lỗi `<= 199`.

## 2. Các loại kết quả đổi (mục A)

18.000 hóa đơn (ba hạt giống × 6.000), qua đúng `InvoiceReadingRunService.call` rồi `buildInvoicePrefill`. 12.451 ca chạy hai lượt. **2.167 ca đổi.** Tỷ lệ phụ thuộc cách sinh mẫu, không phải tỷ lệ ngoài thực tế.

| #   | Loại đổi                                                                                     | Số ca | Ví dụ tối thiểu                                 | Đánh giá                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Tiền **đúng → trống**, có dòng giảm, tín dụng hoặc thuế âm                                   | 379   | F1                                              | **Xấu hơn**                                                                                                                               |
| 2   | Tiền điền → trống, tổng chỉ in trong ngoặc hoặc sau gạch trang trí                           | 48    | VD-A3a; `Total - 1,650.00`, lượt hai thiếu tổng | Tốt hơn theo mục tiêu _dấu không chắc thì không điền_. Với gạch trang trí là mất tiện                                                     |
| 3   | Chỉ đổi tên hãng, tiền không đổi                                                             | 982   | Lượt một có tên, lượt hai `null`                | Tốt hơn khi tên đúng; xấu hơn khi là tên người mua (F6)                                                                                   |
| 4   | Tiền vốn đã trống, nay thêm `signConflict`; lý do rỗng hoặc `CURRENCY_UNKNOWN` → `AMBIGUOUS` | 584   | `Tổng cộng 50.00 USD (45.00 EUR)`               | Phần lớn tốt hơn, khớp luật 5. Khoảng 23 ca đổi sang lượt một nên mất thêm giá trị ở ô tổng; một số ca mất số lượng, số hóa đơn hoặc thuế |
| 5   | Chỉ đổi lý do ở ô đơn giá trên giấy hoàn tiền                                                | 174   | `CREDIT NOTE`, đơn giá trống                    | Tốt hơn, đúng A9                                                                                                                          |
| 6   | Tiền sai → đúng, hoặc sai → trống                                                            | **0** | —                                               | Mẫu sinh không có ca nào A3 cứu được; VD-A3a (loại 2) thì có                                                                              |

- Tiền điền sai: cũ 33, mới 33. Các ca tôi xem đều có sẵn từ trước, ngoài ARTIFACT: thuế âm do AI trả có dấu, thiếu tổng trước thuế ⟹ điền **tổng** làm tiền trước thuế (`Subtotal 200.00`, `Tax -20.00`, `Total 180.00` ⟹ 180 thay vì 200). Nguyên nhân: `resolveTaxesSource` chỉ nhận thuế lớn hơn 0. Nên ghi sổ nợ.
- Hóa đơn thường, không số âm: 4.053 ca, số ca điền đúng không đổi (3.257).
- 187 ca trong `test/fixtures/ai-inv-90` và `ai-g4-fix` chạy qua đường hai lượt (62 ca thật sự hai lượt): 5 ca đổi (VD-5f, 5r, 5v, 5w, 5x), đều thuộc loại 4. Không ca nào thuộc loại 1, tức **bộ ví dụ hiện có không bắt được F1**.

## 3. Sổ tệp

| Tệp                                                                                                                                                                                                                                                                                                                                                                               | Mức đọc                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `ceiling-span.policy.ts`, `invoice-reading-run.service.ts`, `invoice-span.policy.ts`, `invoice-prefill.policy.ts`                                                                                                                                                                                                                                                                 | đọc hết cả tệp                                                                          |
| `ceiling-span.policy.spec.ts`, `invoice-prefill-mixed.policy.spec.ts`, `invoice-prefill-vd.policy.spec.ts`, `invoice-sign-r3-speed.policy.spec.ts`, `database-role-judgement.spec.ts`, `department-software-proposals.http-spec.ts`, `budget-cycle-baseline.integration-spec.ts`, `transfer-grace-sweep-ledger.integration-spec.ts`, `purchase-invoice-h2-r2.integration-spec.ts` | đọc hết phần diff, đọc một phần tệp                                                     |
| `invoice-seller-name.policy.spec.ts`                                                                                                                                                                                                                                                                                                                                              | đọc gần hết phần diff, còn vài dòng cuối                                                |
| `year-start-commitments.policy.ts`                                                                                                                                                                                                                                                                                                                                                | đọc hết phần diff và các hàm giá lúc duyệt; chú thích mới khớp mã                       |
| `src/modules/ai-assist/README.md`                                                                                                                                                                                                                                                                                                                                                 | đọc dòng đổi                                                                            |
| `FE-HANDOFF.md`                                                                                                                                                                                                                                                                                                                                                                   | đọc một phần: dòng hóa đơn thuê bao; 70 dòng đổi chủ yếu là căn bảng, chưa so từng dòng |
| `PROGRESS-D6-GOP-DEV.md`                                                                                                                                                                                                                                                                                                                                                          | đọc một phần: mục 6 đọc gần hết, một số ô dài bị cắt                                    |

Đọc thêm trọn: `invoice-number.policy.ts`, `invoice-money-role.policy.ts`, `invoice-sign.policy.ts`, `invoice-repair.policy.ts`, `invoice-source-format.policy.ts`, `invoice-seller-name.policy.ts`, `invoice-layout.policy.ts`, `invoice-prefill.service.ts`, `invoice-prefill.types.ts`, `invoice-reading.types.ts`; luật 5, luật 6 của SPEC-INV-90; mục H2 của SPEC-D6-H.

## 4. Đã thử mà không ra lỗi; phần chưa kiểm

**Không ra lỗi:**

- Biểu thức A1 với chuỗi nhiều `1/`, `1/a/`, `1/2027/`, `1/1-`, dãy số dài, dãy gạch, dãy khoảng trắng: 0 ms.
- Hóa đơn EUR kiểu `1.234,56` có dòng giảm giá: một lượt, vẫn điền đúng.
- Hóa đơn có số quy đổi trong ngoặc ở mọi dòng mà AI chép số gốc: không đổi.
- A4, A5 (đọc tĩnh): ngày ghim hợp lý, `afterEach` có gọi `restoreAllMocks`.

**Chưa kiểm:**

- Không chạy HTTP, integration, gate, lint, typecheck; không xem CI hay nightly. Unit test chạy trên bản sao mã với `ts-jest` không kiểm kiểu, chỉ hai thư mục `invoice-reading` và `ceiling-document`.
- Chưa chạy đột biến cho A6, A7, A10.
- Không gọi AI thật, nên **không biết AI thật trả số giảm giá có dấu hay không**. Con số đó quyết định F1 xảy ra thường xuyên tới đâu. Câu trả lời đã lưu của bộ `holdout-2/`, `tune-2/` không có trong repo này; nên chấm lại hai bộ đó trước khi gộp.
- Đề xuất ở F1 mới qua unit test và mẫu sinh, chưa qua review.

Hai worktree vẫn sạch (`git status` rỗng). Script và kết quả ở `C:/Users/Asus/AppData/Local/Temp/claude/s/728864297727/scratchpad/opus-a/`: `gen.js`, `cmp.js`, `cmp2.js`, `why.js`, `alt.js`, `alt2.js`, `b.js`, `ceil.js`, `ref.js`, `rx.js`, `mut.py`. Chạy bằng `bash r.sh <rv-main hoặc rv-d6> <script>`.
