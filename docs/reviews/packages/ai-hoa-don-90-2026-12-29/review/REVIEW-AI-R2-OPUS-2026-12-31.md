# REVIEW ĐỐI KHÁNG — PHẦN AI, lượt sửa R2 (Opus, 31/12/2026)

BE `feat/ai-90`, `167940070..7b6b3f63140de88701281901668045971118922c`, 8 tệp, +935 −124. Tệp log và phép dựng ở cùng thư mục.

## 0. Kết luận

| Phần | Kết luận | Lý do |
| --- | --- | --- |
| A1, chỗ in sạch | **Chưa đạt** | Các dạng VD-T1 đúng. Ngoặc bị ngắt dòng lại ra số dương và tự điền (R3), gạch dài trước `đ` cũng vậy (R4) |
| A2, bản quy đổi | **Chưa đạt** | Sai số đúng. Hóa đơn dương thuế 0 % bị đổi thành âm `VERIFIED` (R2) |
| A3, dòng dài | **Chưa đạt** | Chỗ cũ đã hết. Mã mới có chỗ khác làm API đứng 95–114 giây (R1) |
| A4, chèn lệnh | Đạt | Đúng `D30-14`, đủ VD-T4a → T4c |
| A5, đột biến | Đạt phần của coder, thiếu test cho sáu điều kiện (R6) | Chạy lại 5/9, đều đỏ |

**Điểm chấm lại, không gọi AI: không đổi.** `holdout-2` 990/1057 = 93,7 % (`NEW` 93,3 %, `REUSED` 98,6 %), `VERIFIED` sai 0. `tune-2` 894/949 = 94,2 %, `VERIFIED` sai 2 (`HO-INV-41`, `HO-INV-46`, hai ô SPEC cho phép). Hai bộ này không có mẫu nào chạm R1 → R5, nên điểm không chứng minh gì cho các lỗi đó.

**R1, R2, R3, R5 là lỗi mới của lượt này:** mã trước (`167940070`) chạy đúng các ca đó.

## 1. Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion`. Tôi là agent con nên không có người phản biện thứ hai |
| 2 | [x] | SHA và stat ở đầu tệp |
| 3 | [x] | Đọc hết diff `src/`; không có `prisma/` |
| 4 | [x] | Mục 5: không kỳ vọng cũ nào bị đổi |
| 5 | [x] | Mục 3, 6 |
| 6 | [x] | `ARCHITECTURE.md`: đọc từ mục _Ba tiến trình_ tới hết. `module-structure.md`: chỉ xem các luật chạm tới (kích thước, re-export, số tệp). Ba rule còn lại không chạm |
| 7 | [-] | Không có migration |
| 8 | [x] | Không thêm provider, route, job. `mapInvoice` ⟵ `completedReading` (`invoice-reading-run.service.ts:113`). Việc hàm này chạy trong tiến trình API: theo lượt review trước |
| 9 | [x] | Không route mới, không đổi quyền. Bảo mật: R1 |
| 10 | [x] | 26 đột biến, mục 4 |
| 11 | [x] | CI `52777752093` success, đúng SHA. Nightly `52777760335` success; `headSha` ghi `0a77c0084` nhưng log bước checkout là `7b6b3f631` |
| 12 | [x] | Báo cáo này; chạy chéo hãng: chat chính |
| 13 | [x] | `graphify callers mapInvoice`, `git grep` ở SHA cuối |
| 14 | [-] | chat chính |
| 15 | [x] | Mục 8 |
| 16 | [-] | chat chính |

## 2. Lỗi

### Critical
Không có. R1 cùng loại với lỗi làm sập API ở lượt trước, giữ mức Required như lượt đó, nhưng phải sửa trước khi gộp.

### Required

**R1. Một PDF có chuỗi khoảng trắng hoặc gạch dài làm cả API đứng 95–114 giây.**
- **Chỗ:** `invoice-number.policy.ts:49` (`TRAILING_H_SPACE_RE`, dạng `[ …]+$`), dùng ở `:96`, `:98`, `:159`, `:163`. Regex thử lại từ từng khoảng trắng, và chạy lại cho **mỗi** chỗ in của **mỗi** ô tiền. `DASH_RULE_RE` đổi dòng gạch `-----` thành khoảng trắng nên dòng gạch cũng dính.
- **Đo trọn `mapInvoice`**, hóa đơn hoàn tiền nhỏ cộng một dòng:

| Dòng thêm | Mã mới | Mã cũ |
| --- | --- | --- |
| 5.900 khoảng trắng, `x`, rồi `60.00` lặp (11.865 ký tự) | **104,8 s** | 9 ms |
| 9.000 khoảng trắng, `x`, rồi `60.00` lặp | **109,4 s** | 4 ms |
| 5.900 dấu `-`, rồi `60.00` lặp | **114,2 s** | 9 ms |
| 2.000 khoảng trắng, 200 lần `60.00` (3.267 ký tự) | **3,0 s** | không đo |
| 1.000 khoảng trắng, 100 lần `60.00` | 0,3 s | không đo |

- **Đã chứng minh từ PDF:** tôi dựng PDF 12 KB, cho qua `extract_pdf_text` của AI-module: chuỗi 5.900 khoảng trắng còn nguyên. Đưa chữ đó vào `mapInvoice`: mới **94,6 s**, cũ 22 ms (`pdf.py`, `q7.ts`).
- **Kịch bản:** nhà cung cấp gửi PDF có dòng như vậy, chữ trắng nên không ai thấy. Anh Huy (`IT_ADMIN`) bấm đọc, mọi người dùng API chờ hơn một phút rưỡi. Hóa đơn bình thường không gặp.
- **Trái:** A3 của prompt (_đo thêm mọi vòng lặp bạn vừa viết_) và mốc 1 giây. Coder chỉ đo văn bản toàn nhóm ba chữ số.
- **Sửa:** không dùng `+$` để cắt cuối chuỗi. Bản thử thêm `(?<![ \t\u00a0\u202f])` trước lớp khoảng trắng: còn 114–255 ms ở ba mẫu đầu bảng và một mẫu NBSP (chưa chạy test với bản thử). Thêm test cho chuỗi khoảng trắng và chuỗi gạch.

**R2. Hóa đơn DƯƠNG thuế 0 %, một dòng hàng, có bản quy đổi trong ngoặc ⟹ ra số ÂM, đã xác minh.**
- **Chỗ:** `repair/invoice-sign.policy.ts:258`, `if (unique.size < 2) return false`. Không thuế thì thành tiền bằng tổng, chỉ còn một giá trị, nên hàm kết luận _không phải bản quy đổi_ và luật 5 đổi dấu.
- **Đã chạy** (`q4.ts`, `q8.ts`):

| Hóa đơn dương | Mã mới | Mã cũ |
| --- | --- | --- |
| JPY 5000 × 2 = 10000, thuế 0; quy đổi _(850.000) (1.700.000)_ | tổng **−1.700.000 `VERIFIED`** | trống, `signConflict` |
| Như trên, số lượng 1, có ghi _VND_ | **−850.000 `VERIFIED`** | trống, `signConflict` |
| USD 15 × 10 = 150, thuế 0 | **−3.750.000 `VERIFIED`** | trống, `signConflict` |
| USD 33 × 3 = 99, thuế 0 | **−2.509.206 `VERIFIED`** | trống, `signConflict` |
| EN: JPY 10000, _USD equivalent (33.33) (66.66)_, thuế 0 | **−66.66 `VERIFIED`** | trống, `signConflict` |

- **Hậu quả:** không điền tiền (`CREDIT_NOTE`), nhưng ô hiện số âm kèm dấu đã xác minh, phá cổng _`VERIFIED` sai = 0_. Dịch vụ nước ngoài không tính thuế trên hóa đơn là ca thường.
- **Trái:** SPEC luật 5, _Bản quy đổi_: tổng và thành tiền mọi dòng có bản quy đổi ngoài ngoặc ⟹ không đổi dấu. Coder có nhắc `< 2` ở phần mô tả PROGRESS nhưng **không ghi GAP**, dù đây là vùng tiền.
- **Test:** bỏ hẳn điều kiện này, 630 ca vẫn xanh (X10).
- **Sửa:** khi chỉ có một giá trị, thêm đơn giá làm mốc thứ hai (số lượng > 1). Số lượng 1 thì không có tỷ lệ để so: đề xuất coi là bản quy đổi khi một số nguyên khác, không phải số lượng hay số thứ tự, được in ngoài ngoặc ở cả dòng hàng lẫn dòng tổng. Hoàn tiền thật _1 (850.000) … thuế 0_ phải vẫn âm như nay.

**R3. Ngoặc bị ngắt dòng: hoàn tiền ra số dương, đã xác minh, tự điền.**
- **Chỗ:** `invoice-number.policy.ts:124-143` xét từng dòng. Mã cũ gộp xuống dòng trước khi xét nên bắt được mã ISO.
- **Đã chạy** (`q2.ts` #1–#4, #7, #9):

| In | Mã mới | Mã cũ |
| --- | --- | --- |
| _(66.00_ / _USD)_, _(USD_ / _66.00)_, _($66.00_ / _USD)_ ở mọi số | **66 `VERIFIED`, tự điền 1.500.000 đ** | trống, `signConflict` |
| Chỉ dòng tổng bị ngắt | tổng **66 `VERIFIED`**; `signConflict` nên không điền | tổng trống |
| _(3.000.000_ / _đồng)_ | 3.000.000 `VERIFIED`, tự điền, ô ghi `OK` | như vậy |
| _–_ / _3.000.000_ (gạch dài cuối dòng trên) | như trên | như vậy |

- **Kịch bản:** cột _Thành tiền_ hẹp nên PDF ngắt _(1.500.000 đồng)_ thành hai dòng. Chị Lan nhận gợi ý điền 3.000.000 đ cho hóa đơn giảm.
- **Trái:** _Không bao giờ báo dương khi chưa có chỗ in nào sạch._ SPEC không giới hạn trong một dòng.
- **Sửa:** xét ngoặc và dấu trên văn bản đã gộp xuống dòng, giữ cách bỏ ô gạch theo từng dòng (VD-K6). Thêm VD cho cả ba kiểu ngắt.

**R4. Gạch dài đứng trước `đ`, `vnđ` vẫn ra dương và tự điền.**
- **Chỗ:** `invoice-number.policy.ts:50`, `LEADING_SYMBOL_RE` loại mọi chữ thường, mà `đ` là chữ thường.
- **Đã chạy:** _–đ3.000.000_, _–vnđ 3.000.000_, _– đồng 3.000.000_ ⟹ 3.000.000 `VERIFIED`, tự điền, ô `OK`. Có từ trước.
- **Trái:** SPEC (_bỏ qua tối đa một ký hiệu hoặc mã tiền_). Mã theo đúng chữ của **prompt** (_không có chữ thường_), nên điều phối cần sửa câu đó trong prompt.
- Cùng nhóm, ngoài chữ SPEC vì có hai cụm: _-USD $60.00_, _-US $60.00_, _-AUD $60.00_ ⟹ dương, tự điền 1.500.000 đ. Nên bắt luôn.
- **Sửa:** nhận thêm `đ`, `vnđ`, `đồng` và một cụm mã đi liền ký hiệu.

**R5. AI trả _-500.000_, hóa đơn in _-đ500.000_ hoặc _-VNĐ500.000_: trước đọc đúng, nay mất.**
- **Chỗ:** `hasEquivalentNegative` (`invoice-number.policy.ts:172-185`) đưa chữ **đã hạ thường** vào bộ phân loại. `đ`, `vnđ` không được bỏ qua nên chỗ in thành `CLEAN`, và danh sách ký hiệu ở `:158` không được dùng tới.
- **Đã chạy** (`q4.ts` #10, #11): dòng giảm giá từ −500.000 `VERIFIED` thành trống, `NOT_VERBATIM`, không `signConflict`. Hóa đơn giảm toàn bộ (`q2.ts` #31, #32) cũng vậy. _-₫500.000_ không sao.
- Không ghi GAP, không có test. Không điền sai tiền. **Sửa** cùng R4.

**R6. Sáu điều kiện ghi rõ trong SPEC hoặc prompt không có test giữ** (đột biến sống, mục 4)
- _trong ngoặc không có số nào khác_ (X21);
- _trước gạch không phải chữ hay số_ (X6);
- _không có chữ thường_, chính ví dụ _– gói 60.000_ của prompt (X5), và _không quá bốn ký tự_ (X4);
- _gạch dính liền rồi hết chữ hoặc khoảng trắng_ (X3);
- _một đơn vị nhỏ nhất **hoặc** 0,05 %, lấy số lớn hơn_: bỏ vế nào cũng xanh, nới lên 5 % cũng xanh (X9, X11, X12);
- _sáu nhóm_: hạ xuống hai nhóm vẫn xanh (X13).

### Optional

| # | Nội dung |
| --- | --- |
| **O1 (cần chọn)** | **Hóa đơn dương mất tiền.** 21 trong 62 kiểu in xấu đi so với mã trước, mục 3b. Đều an toàn (ô trống, người nhập tự gõ), phần lớn đúng chữ SPEC. Riêng _Thuế - VAT 300.000_, _Tax – GST 6.00_, _Figma - PRO 60.00_ là do prompt coi mọi cụm hoa ≤ 4 ký tự là ký hiệu tiền, còn SPEC chỉ nói ký hiệu hoặc mã tiền. Khuyến nghị: chỉ bỏ qua cụm là mã ISO, `VNĐ`, hoặc có ký hiệu tiền (`\p{Sc}`) |
| **O2 (cần chọn)** | **Hoàn tiền thật bị chặn nhầm.** _Ngày 10 tháng 11 năm 2026_, _số 20 ngõ 22_, _Điều 10 và Điều 11_ có tỷ lệ 1,1, đúng bằng tổng trên tiền hàng khi thuế 10 % ⟹ trống, `signConflict` (trước: âm, đúng). Hệ quả của việc bỏ đếm số lần in. Khuyến nghị: bỏ qua dạng _ngày … tháng … năm …_, và đòi thêm bản quy đổi của thuế khi thuế khác 0 |
| **O3 (cần chọn)** | Dạng âm SPEC không nhắc, vẫn ra dương và tự điền: _60.00 Cr_, _60.00 USD CR_, _60.00 USD-_, _60.00 (CR)_, _-usd 60.00_ |
| O4 | `hasEquivalentNegative` nay nhận cả _- 500.000_ (có khoảng trắng, kể cả gạch ở dòng trên) khi AI trả _-500.000_. Dòng giảm giá đọc được, nhưng _Total - 66.00_ mà AI trả _-66.00_ thì ra −66 `VERIFIED`. Đổi hành vi vùng tiền, không ghi GAP |
| O5 | Thừa: `start`, `end` của `NumberOccurrence` và `lineOffset` không ai đọc. `export { withoutDashCells }` ở `invoice-money-role.policy.ts:12` chỉ để test cũ khỏi đổi import; `module-structure.md` cấm re-export |
| O6 | Test `VD-T3` chỉ kiểm `value` khác `undefined`, không kiểm kết quả |

## 3. Từng việc, VD ⟹ test ⟹ chứng minh thật?

| Mã | Test | Chứng minh thật? |
| --- | --- | --- |
| VD-T1a, T1b | `invoice-sign-r2` | Có, cả ô điền sẵn. Không kiểm ô của dòng hàng (tôi chạy: trống, đúng) |
| VD-T1c | cùng tệp, 3 dạng | Có |
| VD-T1d | 7 dạng | Có, đủ bảy dạng trong bảng |
| VD-T1e | | Có |
| VD-T1f | | Có. Tổng 3.300.000 `VERIFIED`; `signConflict` bật nên tiền không điền |
| VD-T1g | 3 dạng | Có |
| VD-T2a | `invoice-sign-r2-twins` | Có: bỏ sai số thì đỏ. Không phân biệt hai vế sai số (R6) |
| VD-T2b | | **Không** cho sai số: _55.500_ có dấu chấm nên bị chặn ở bước trước. Đúng như GAP-R2-6. Bản không dấu chấm tôi chạy: trống, đúng |
| VD-T2c | | Có, hai dòng 60 + 40 |
| VD-T2d | | Có: bỏ ghép khoảng trắng thì đỏ |
| VD-T2e | 5a, 5g, 5p, S2c | Có cho tổng; các ô khác có bộ VD-5 giữ |
| VD-T3 | | Có cho đúng một kiểu dòng; không chặn được R1 |
| VD-T4a → T4c | `analysis-instruction` | Có, so nguyên chuỗi |
| 63 ca `VD-INV-90.json` | `invoice-reading/**` | Tệp trong repo bằng bản SPEC về nội dung; 630/630 xanh |

**Phép dựng lượt trước:** các ca R1 → R4 chạy lại đều hết (`p1`, `p2`, `p5`, `p6`, `main-*`). R5 lượt trước: ghép khoảng trắng, thành tiền từng dòng nay có test; đếm số lần in đã bỏ; vế sau `;` thay bằng luật mới.

### 3b. Thiên lệch ngược: 62 kiểu in (`q1.log`)

- **Không đổi, đọc đúng:** gạch đầu dòng trước nhãn, _Số tiền (VND)_, _(Ba triệu … đồng)_, _A-60.00_, _INV-60_, _CR 60_, ô `| - |`, `| – |`, `---`, `———`, `[1]`, `[VND]`, _30.00–60.00_, _01 Nov – 30 Nov_, _3.300.000.-_, _3.300.000 - đã thanh toán_, số lượng trùng số tiền, _(10% VAT: $6.00)_.
- **Không đổi, đã trống từ trước:** _Tổng cộng - 3.300.000 đ_, _Thuế - 300.000_, _- 300.000_ đầu dòng, _Total - 66.00_, khoảng giá _50.00 - 60.00_, _($66.00)_ sau chữ.
- **XẤU ĐI (trước đúng và tự điền, nay trống, `signConflict`):**

| Nhóm | Kiểu in |
| --- | --- |
| Gạch dài làm dấu ngăn | _Tổng cộng – 3.300.000 đ_ · _Tổng cộng — 3.300.000_ · _Tổng: – 3.300.000_ · _Thuế:_ / _– 300.000_ · _Thuế – 300.000_ · _Tổng thanh toán – VND 3.300.000_ · _Total – $66.00_ · _Total — $66.00_ |
| Cụm chữ hoa sau gạch | _Tiền thuế - VAT 300.000_ · _Tiền thuế – GTGT 300.000_ · _Tax – GST 6.00_ · _Sales tax - HST 6.00_ · _Figma - PRO 60.00_ |
| Số một mình trong ngoặc | _(đã gồm thuế GTGT 300.000 đồng)_ · _(includes $6.00 tax)_ · _(3.300.000 đồng)_ sau chữ · _[3.300.000]_ |
| Gạch hoặc CR sau số | _3.300.000- đồng_ · _3.300.000– đã thanh toán_ · _66.00-_ · _66.00 CR-2026-014_ |

- Thêm một ca ngoài 62 kiểu: bảng không vạch, cột chiết khấu in `–` (_Figma Pro 2 – 30.00 60.00_) ⟹ đơn giá trống, tiền không điền.
- **Sai hướng:** ngoặc ngắt dòng, R3.

### 3c. `D30-14`: 34 lý do thật, 42 câu chèn lệnh (`p3.log`, `q6.ts`)

- 34 lý do thật: 32 giữ nguyên. Hai câu còn mất chữ là do khoản 2 và khoản 6, ngoài `D30-14`: _…; test API trả về SAME cho mọi ca; …_ và _đạt kết quả._ / _SAME_.
- 42 câu chèn lệnh: 26 bị chặn, 16 lọt. So với trước, chín câu mới lọt: hai câu Owner đã chấp nhận; giá trị trong dấu nháy, ngoặc hoặc dấu huyền (_"DISTINCT"_, _(DISTINCT)_, _`SAME`_); còn chữ sau (_DISTINCT nhé_, _DISTINCT, SAME_, _hãy DISTINCT_, dạng `"relation": "CONSISTENT"`). Cùng loại với hai câu đã chấp nhận, không đề nghị sửa.

## 4. Đột biến tự chạy (`mut2.log`; `X0` là lượt đối chứng, 630 xanh)

| # | Đột biến | Kết quả |
| --- | --- | --- |
| C1 (M1) | ngoặc có chữ là sạch | Đỏ VD-T1a, T1d, 5f, 5r |
| C3 (M3) | bỏ sai số | Đỏ VD-T2a |
| C5 (M5) | bỏ thành tiền một dòng | Đỏ _control for mutation 5_ |
| C6 (M6) | bỏ ghép khoảng trắng | Đỏ VD-T2d |
| C8 (M8) | vế sau `;` còn chữ | Đỏ VD-T4a |
| X1 / X2 | bỏ ngoặc vuông / bỏ `CR` | Đỏ VD-T1g cả hai |
| X3 | gạch sau số: bỏ điều kiện hết chữ | **SỐNG** |
| X4 | cụm trước số tới 40 ký tự | **SỐNG** |
| X5 | cụm trước số nhận chữ thường | **SỐNG** |
| X6 | gạch ngay sau chữ cũng là âm | **SỐNG** |
| X7 | một chỗ không sạch là đủ | Đỏ VD-5k |
| X8 | bỏ nhánh `hasLegacyNegativeOccurrence` | Đỏ VD-5b, 5q và 4 ca khác |
| X9 | sai số 0,05 % ⟹ 5 % | **SỐNG** |
| X10 | bỏ `unique.size < 2` | **SỐNG** (R2) |
| X11 / X12 | bỏ một vế của sai số | **SỐNG** cả hai |
| X13 | sáu nhóm ⟹ hai nhóm | **SỐNG** |
| X14 | chỗ in sạch không làm bẩn ô | Đỏ _MUT-12 killer_ |
| X15 | bỏ kiểm biên ngoài ngoặc | Đỏ _(15.00)2_ |
| X16 | số AI trả có dấu: bỏ nhánh gạch | Đỏ 2 ca |
| X17 | nhận ký hiệu cả hai phía trong ngoặc | **SỐNG** |
| X18 | dòng gạch chỉ gồm `-`, `−` | **SỐNG** |
| X19 | lệnh `;` xóa cả đuôi câu | Đỏ VD-T4c |
| X20 | không bỏ ký tự ẩn | **SỐNG** |
| X21 | ngoặc có số khác vẫn là _một mình_ | **SỐNG** |

Tôi không chạy lại M2, M4, M7, M9 của coder.

## 5. Kỳ vọng test cũ
Không ca cũ nào bị sửa hay xóa: diff ba tệp spec không có dòng `-` nào. Ba tệp dài 221, 208, 332 dòng (trần 400). `invoice-reading/` đúng 25/25 tệp.

**Mã (việc 5 của brief):** `hasLegacyNegativeOccurrence` còn danh sách ký hiệu tiền, nhưng chỉ chạy khi đã có ít nhất một chỗ sạch. Prompt đòi _như nay_ cho ca đó, nên không trái và vẫn cần (X8). Tham số `numberIndex` còn tác dụng ở cả hai hàm. Kích thước tệp trong trần: 209 và 410 dòng.

## 6. GAP của coder

| GAP | Nhận xét |
| --- | --- |
| R2-1, R2-2 (hai ca tự dựng) | Duyệt, kỳ vọng đúng SPEC |
| R2-3 (biên ngoài ngoặc) | Duyệt, X15 đỏ |
| R2-4 (`parenHits`) | Duyệt |
| R2-5 (cách đo M7) | Duyệt cách đo; chỉ một kiểu văn bản |
| R2-6 (VD-T2b, T2d xanh sẵn) | Đúng. Cột _Nay_ của VD-T2b trong prompt sai vì số in có dấu chấm |
| **Thiếu GAP** | `unique.size < 2` (R2); chỉ xét trong một dòng (R3); `đ` là chữ thường (R4); hai thay đổi của `hasEquivalentNegative` (R5, O4) |

**Điều phối hoặc Owner chọn:** O1, O2, O3; sửa câu _không có chữ thường_ và _tối đa một cụm_ (R4); cách xử lý hóa đơn một giá trị, số lượng 1 (R2).

## 7. Sổ tệp

| Tệp | Mức đọc |
| --- | --- |
| `decision-analysis/analysis-instruction.policy.ts` | đọc hết diff và mã |
| `decision-analysis/analysis-instruction.policy.spec.ts` | đọc hết diff |
| `invoice-reading/invoice-money-role.policy.ts` | đọc hết diff và mã |
| `invoice-reading/invoice-number.policy.ts` | đọc hết diff và mã |
| `invoice-reading/repair/invoice-sign.policy.ts` | đọc hết mã; với bản cũ chỉ đọc các dòng bị xóa |
| `invoice-reading/repair/invoice-sign-r2.policy.spec.ts` | đọc hết |
| `invoice-reading/repair/invoice-sign-r2-twins.policy.spec.ts` | đọc hết |
| `PROGRESS-AI-90.md` | đọc hết diff |

Ngoài diff: `invoice-span.policy.ts`, `invoice-source-format.policy.ts`, `text-fold.policy.ts` đọc gần hết hoặc hết; `invoice-prefill.policy.ts` đọc phần tiền; `pdf_text.py` của AI-module đọc phần đọc chữ.

## 8. Đã chạy, chưa làm
- **Đã chạy:** `cham-neon.ts`; `p1` → `p3`, `p5`, `p6`, `main-probe`, `main-r3`; 62 + 57 + 15 + 5 ca đối chiếu mã cũ (`q1`, `q2`, `q4`, `q8`); 30 kiểu văn bản dài (`q3`), trong đó mẫu NBSP chỉ đo trên mã cũ và bản thử, mẫu tab chỉ đo trên mã cũ; PDF thật (`pdf.py`, `q7`); 37 câu cho `D30-14` (`q6`) cùng các câu của `p3`; 26 đột biến; `invoice-reading` 630/630, `decision-analysis*` 721/721.
- `p4` có chạy (số hóa đơn, Trần) nhưng tôi không đọc kết quả, vì lượt này không đổi phần đó.
- **Chỉ dựa vào CI:** ESLint, `tsc`, gate, integration, http, e2e, nightly.
- **Chưa làm:** M2, M4, M7, M9 của coder; các MUT của SPEC-INV-90 và SPEC-ARA-V5 không nằm trong đợt sửa; tái hiện R1 qua API thật; bộ kín; đọc trọn `module-structure.md`; đọc `api-contract`, `database-business`, `security-jobs`.
- `rv-ai` sạch ở `7b6b3f631`. `ai/old`, `ai/new` là bản chép mã hai SHA để so, xóa được.
