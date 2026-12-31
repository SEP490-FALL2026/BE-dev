# REVIEW ĐỐI KHÁNG: ba phần Sonnet 5.6 sửa, lượt R3 (Opus, 31/12/2026)

Log và phép dựng nằm trong `opus/ai`, `opus/tool`, `opus/logs`. Không commit, không push, không gọi AI thật.

## 0. Kết luận

| Phần | SHA | Kết luận | Lý do |
| --- | --- | --- | --- |
| A. AI hóa đơn | `7b6b3f631..9850469ee` | **Chưa đạt** | A1 (tốc độ) đạt. Còn 4 Required: số âm `VERIFIED` cho hóa đơn dương đơn giá 1 (R1), số dương `VERIFIED` trong hóa đơn giảm có số cách khoảng trắng (R2), mất số âm AI đọc đúng khi ngoặc ngắt dòng (R3, lỗi mới của lượt này), MUT-14c và MUT-14d của SPEC đều sống (R4) |
| B. Tên hãng, test 31/12 | `9ebd1a0d4..99ff88aba` | **Đạt** | Không che lỗi tiền: đã chạy ca thật trên Postgres. Lời giải thích trong test sai lý do (O-B1) |
| C. Tool 1.5.18 | `63aee71..265e091` | **Đạt** | Khe `telemetry.close()` đã khép. Không có tác hại mới có đường thật |

Có một chỗ SPEC cần chọn trong vùng tiền: _CHF-60.00_, _VND-3.000.000_ (C1, mục A.2).

## 1. Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc hết `doubt-driven-development`, `verification-before-completion` trước khi soi; `code-review-and-quality`, `security-and-hardening` đọc phần đầu trước, phần còn lại đọc **sau** khi soi, trước khi chốt báo cáo. Tôi là agent con nên không có người phản biện thứ hai |
| 2 | [x] | SHA ở bảng trên; stat: A 9 tệp +755 −126, B 3 tệp +114 −25, C 5 tệp +168 −8 |
| 3 | [x] | Đọc hết diff `src/` của A và mã của C; B không đổi `src/`; không có `prisma/` |
| 4 | [x] | Mục A.5, B.4, C.4 |
| 5 | [x] | Mục A.3, A.6 |
| 6 | [x] | `ARCHITECTURE.md` đọc hết; `module-structure.md` đọc từ mục cấu trúc thư mục tới hết trừ một đoạn giữa; ba rule còn lại không đọc vì diff không chạm |
| 7 | [-] | Không có migration |
| 8 | [x] | `mapInvoice` ⟵ `invoice-reading-run.service.ts:122`. Không thêm provider, route, job |
| 9 | [x] | Không route mới, không đổi quyền. Bảo mật phần A là thời gian chạy, mục A.7 |
| 10 | [x] | A 29, B 7, C 9 đột biến (không tính lượt đối chứng) |
| 11 | [-] | chat chính (nhánh chưa push nên chưa có CI) |
| 12 | [x] | Báo cáo này |
| 13 | [x] | `graphify callers mapInvoice`, `git grep` ở SHA cuối |
| 14 | [-] | chat chính |
| 15 | [x] | Mục 5 |
| 16 | [-] | chat chính |

---

# A. AI hóa đơn

## A.1. Lỗi Required

**R1. Hóa đơn DƯƠNG đơn giá 1, thuế 0 ⟹ ra số ÂM, đã xác minh.**
- **Chỗ:** `repair/invoice-sign.policy.ts`, `hasRepeatedOutsideNumber`. Hàm loại **giá trị** bằng số lượng ở mọi nơi. Đơn giá là 1 thì thành tiền bằng số lượng, nên chính số tiền gốc bị loại.
- **Kịch bản:** chị Lan nộp hóa đơn _SMS Credit 100 × 1 = 100 USD_, thuế 0, quy đổi _(25.000) (2.500.000)_. Số 100 in ngoài ngoặc ở ba dòng. Kết quả: tổng **−2.500.000 `VERIFIED`**, lý do `CREDIT_NOTE`.
- **Đã chạy** (`c3.ts`, cuối `logs/c3.log`): R3 và R2 đều −2.500.000; mã `167940070` để trống, `signConflict`. Mọi số lượng với đơn giá 1 đều dính (24/24 ca trong mỗi bố cục).
- **Trái:** SPEC luật 5, _Chỉ có một giá trị_: "một số khác in ngoài ngoặc ở từ hai dòng chữ trở lên, **không kể số lượng**". Câu này đọc được hai nghĩa (bỏ _chỗ in_ số lượng, hay bỏ _giá trị_ bằng số lượng). Vùng tiền, coder không ghi GAP.
- **Hậu quả:** không điền tiền, nhưng ô mang dấu đã xác minh với số sai dấu, phá cổng _`VERIFIED` sai = 0_.
- **Sửa, đã chạy thử:** chỉ loại số lượng khi nó không in hai lần trên cùng một dòng (`ai/ban-thu-opus.diff`). Hết 24/24 ca ở bốn bố cục, 751/751 test xanh. Đánh đổi: hoàn tiền thật số lượng 1 có _Quận 1_ và _Trang 1/1_ thành trống. Bố cục chỉ in số gốc ở dòng tổng vẫn âm.

**R2. Số cách khoảng trắng: thuế _300 000_ khớp vào đuôi của _–3 300 000_ ⟹ thuế DƯƠNG, đã xác minh.**
- **Chỗ:** `invoice-number.policy.ts`, `caseInsensitiveNumberPattern` cho phép trước số là dấu cách. `everyOccurrenceUnclean` coi đuôi đó là một chỗ in sạch.
- **Kịch bản:** hóa đơn giảm in _–3 000 000_, thuế _–300 000_, tổng _–3 300 000_. Tổng và tiền hàng để trống, nhưng thuế ra **300.000 `VERIFIED`**. Thuế 10 % của số tròn triệu luôn rơi vào ca này.
- **Đã chạy:** `gen.ts` (52 tổ hợp với gạch dài, 52 với ngoặc vuông, 4 với mỗi kiểu ngoặc tròn hay gạch dính `VND`), `c2.ts`, và 12 định dạng JPY thật của `Intl` (`loc.ts`). Với _(VND300 000)_, `nonDeductibleTax` còn được **tự điền 300.000 đ**. Ở các ca còn lại `signConflict` chặn phần điền.
- **Trái:** SPEC luật 5, _Không bao giờ báo dương khi chưa có chỗ in nào sạch_; cổng `VERIFIED` sai 0. Có từ trước lượt này.
- **Sửa, đã chạy thử:** khi trước số là các nhóm chữ số cách nhau một dấu cách, bỏ các nhóm đó rồi xét dấu của số đầy đủ. Hết toàn bộ các tổ hợp trên, 751/751 xanh, 62 kiểu in dương không đổi.

**R3. AI đọc đúng số âm, ngoặc bị ngắt dòng ⟹ trước ra âm đã xác minh, nay mất. Lỗi mới của lượt này.**
- **Chỗ:** `invoice-span.policy.ts:124`. Lượt này đổi `source` (chữ đã gộp) thành `sourceText` (chữ gốc). `hasEquivalentNegative` xét ngoặc theo từng dòng nên _(3.000.000⏎đ)_ không còn khớp.
- **Kịch bản:** cột hẹp ngắt _(500.000 đ)_ thành hai dòng, AI trả _-500.000_ hoặc _(500.000)_. Trước: −500.000 `VERIFIED`. Nay: trống, `NOT_VERBATIM`. Hóa đơn giảm toàn bộ: cả năm ô từ âm đúng thành trống, không có `signConflict`.
- **Đã chạy** (`c5.ts`, `c1.ts`): _(n⏎đ)_, _(n⏎₫)_, _(n⏎)_, _(⏎n)_, _(₫⏎n)_, _(VNĐ⏎n)_ đều mất; R2 và mã cũ đều đúng.
- **Trái:** cổng mục 4 của SPEC, _không ô nào đang đúng bị hỏng_. SPEC 1.5 chỉ nói ca AI trả số **không** dấu với ngoặc ngắt dòng. Không GAP, không test. Cùng loại với R5 của lượt trước (khi đó xếp Required). Hướng an toàn: không điền sai tiền.
- **Sửa, đã chạy:** trả lại `source`. **751/751 vẫn xanh**, kể cả VD-U3a, U3b; lưới 9.462 tổ hợp không đổi. Tức thay đổi này không cần cho A3. Thêm test _(500.000⏎đ)_ với AI _-500.000_.

**R4. MUT-14c và MUT-14d của SPEC đều SỐNG.**
- Bỏ điều kiện _dòng in sạch_ (14c) hoặc _có nhãn_ (14d): 751/751 xanh. SPEC ghi phải đỏ VD-5y, 5z. Đã sống từ `7b6b3f631` (630/630), vì phép so bản quy đổi che mất. Coder không chạy lại hai mã này.
- Điều kiện vẫn cần. Hai ca giết đã chạy (`c6.ts`), hóa đơn **dương**, thuế 0:
  - 14c: _Slack 1 50 (1.250.000) (1.250.000)_, tiền hàng và tổng chỉ in _(1.250.000)_. Mã đúng: trống. Bỏ điều kiện: **−1.250.000 `VERIFIED`**.
  - 14d: _Slack 1 50 50_, dòng dưới chỉ có _(1.250.000) (1.250.000)_, phần còn lại như trên. Kết quả như trên.
- **Sửa:** thêm hai ca này vào test và vào bảng VD, sửa cột _Phải đỏ_ của SPEC.

## A.2. Cần chọn, và Optional

| # | Nội dung | Khuyến nghị |
| --- | --- | --- |
| **C1 (cần chọn, vùng tiền)** | _CHF-60.00_, _USD-60.00_, _VND-3.000.000_, _đ-3.000.000_ ở **mọi** số ⟹ dương `VERIFIED`, **tự điền** (VND: 3.000.000 đ, ô ghi `OK`). `Intl` xác nhận _CHF-60.00_ là định dạng chuẩn `de-CH`, `en-CH`. Mã đúng chữ SPEC (_trước gạch không phải chữ hay số_), đã vậy từ trước; đây là lỗ của SPEC | Sửa SPEC: chữ đứng trước gạch là một cụm tiền thì vẫn là dấu âm. _GST-6.00_, _A-60.00_ giữ dương |
| **O1 (cần chọn)** | **Hoàn tiền thật thuế 0 bị chặn gần như luôn.** Chỉ cần một số bất kỳ in ở hai dòng: kỳ _11/2026_, năm _2026_, mã số thuế, điện thoại, số tài khoản, _Microsoft 365_, số hóa đơn gốc, _10:30_ và _10:45_. 11 trong 12 kiểu dòng thêm có ít nhất một ca từ âm đúng (R2) thành trống. Đúng chữ SPEC, an toàn | Chỉ đếm số in ở dòng có mô tả hàng, dòng tiền hàng, dòng tổng, hoặc dòng ngay trên số quy đổi. _Chưa chạy thử_ |
| O2 | Hóa đơn dương chỉ in số gốc ở dòng hàng, phần cộng chỉ có số quy đổi trong ngoặc ⟹ âm `VERIFIED` (1.002 ca trong lưới 6.444, cả thuế 0 lẫn 10 %). Đúng chữ SPEC (_tổng phải có bản quy đổi_, _từ hai dòng_) | Ghi vào _Giới hạn đã chấp nhận_, hoặc coi là bản quy đổi khi thành tiền của mọi dòng đã có tỷ lệ chung |
| O3 | _Total - 66.00_, AI trả nguyên văn _- 66.00_ (có dấu cách) ⟹ −66 `VERIFIED`. VD-U3b chỉ chặn _-66.00_; dạng này đi qua cửa `isVerbatimSpan`. Có cờ `TOTAL_MISMATCH`, tiền vẫn điền đúng từ tiền hàng | Cho số có dấu đi một cửa `hasEquivalentNegative`; dòng giảm _- 500.000_ khi đó cũng thành trống |
| O4 | _Total 66.00_, dòng dưới _CR No: 1010…_ ⟹ tổng trống (R2 đọc đúng). Đúng chữ SPEC, an toàn | Không coi là `CR` khi sau nó còn chữ hoặc số |
| O5 | GAP R3-5 chỉ nói luật đổi dấu. Còn chiều kia: hoàn tiền mà chữ trong ngoặc dài hơn 64 ký tự ở mọi số thì nay **dương và tự điền**, R2 để trống. SPEC đã chốt 64, ca khó gặp | Ghi thêm vào GAP |
| O6 | Ngày viết chữ ở dạng Unicode tách dấu (NFD) không được bỏ qua, hoàn tiền thật thành trống | Chuẩn hóa NFC trước `VI_DATE_RE` |
| O7 | Test yếu, sáu điều kiện SPEC không có test giữ: xem bảng đột biến (N1, N2, N4, N7, N9) và **VD-U2h**: cả bốn ca đều có số sạch ở dòng khác nên luôn xanh, không chứng minh phép chặn `CR-` | Đặt số ghi chú là chỗ in **duy nhất**, ví dụ _Total 66.00 CR-2026-014_ (đã chạy, giết N7) |

## A.3. SPEC 1.5 ⟹ mã ⟹ test

| Câu SPEC | Mã | Test chứng minh thật? |
| --- | --- | --- |
| Bỏ ô gạch theo dòng **rồi** gộp | `joinedOccurrences` | **Không** giữ thứ tự: N1 sống |
| 64 ký tự mỗi bên | `SIGN_WINDOW` | Một phía: bỏ cắt thì đỏ (coder M11), hạ xuống 20 thì **sống** (N9) |
| Cụm tiền: ISO, `đ`/`vnđ`/`đồng`, `\p{Sc}`, `US ` | `isMoneyWord`, `SYMBOL_*` | Có (VD-U2d, U2e; N3, N17 đỏ). _Tối đa ba chữ hoa_: **không** (N2) |
| Không sạch 1: ngoặc | `isInNumberlessBrackets` | Có (VD-U2a, T1; MUT-14 đỏ) |
| Không sạch 2: tối đa **hai** cụm, gạch | `isUncleanOccurrence` | Hai cụm: có. Không quá hai: **không** (N4) |
| Không sạch 3: gạch hoặc `CR` sau | `TRAILING_*` | Có (VD-U2f), trừ vế không dính `-`, `_` (N7) |
| AI trả số có dấu | `hasAttachedDash` | Có (VD-U3a, U3b; N5 đỏ). Dạng ngoặc: hồi quy R3, không test |
| Bản quy đổi có sai số | `hasConvertedTwin` | Có, bốn ca `A5` |
| Chỉ có một giá trị | `hasRepeatedOutsideNumber` | VD-U4a → U4d có; thiếu ca đơn giá 1 (R1) |
| Bỏ qua ngày viết chữ | `VI_DATE_RE` | Có (VD-U4e); dạng không có năm: không (N16) |
| Tốc độ | | Có, 11 dòng; chỉ hóa đơn một dòng hàng |
| Một phép xét dùng chung | `everyOccurrenceUnclean` và `hasLegacyNegativeOccurrence` | Hai hàm trả lời hai câu hỏi; nhánh cũ giữ ca trộn _như nay_. GAP R3-1 hợp lý |

**Từng VD của prompt:** U1 có (11/11, so cả kết quả). U2a, U2b, U2d, U2e, U2f, U2g có. U2c có. U2h **không** chứng minh phép chặn (O7). U2i có, 63 ca. U3a, U3b có. U4a → U4e có.

**MUT luật 5 tự chạy:**

| Mã | Kết quả |
| --- | --- |
| 11 | Đỏ 13 (VD-5c, 5d, 5e, 5h…) |
| 11b | Đỏ 2 |
| 11c | Đỏ 1 |
| 12 | Đỏ 1 |
| 13 | Đỏ 13 |
| 14 | Đỏ 18 |
| 14b | Đỏ 2 |
| **14c** | **SỐNG** |
| **14d** | **SỐNG** |
| 14e | Đỏ 2 (VD-5u) |
| 14f (hai vế) | Đỏ 3 (VD-5t), đỏ 2 (VD-5s) |
| 14g | Đỏ 2, nhưng là `M2 killer` và `M3 killer`, không phải VD-5w, 5x như SPEC ghi |

## A.4. Đột biến mới (`ai/mut.mjs`, `logs/mut-ai.log`; đối chứng N0: 751 xanh)

| # | Đột biến | Kết quả |
| --- | --- | --- |
| N1 | gộp dòng **trước** khi bỏ ô gạch | **SỐNG**. Ca giết đã chạy: bảng dọc có ô `-` một mình một dòng trước đơn giá |
| N2 | tối đa ba chữ hoa ⟹ chín | **SỐNG**. Ca giết đã chạy: _Total - EUROS$66.00_ |
| N3 | mã ISO chỉ nhận chữ thường | Đỏ VD-U2e, U2f, T1d |
| N4 | tối đa hai cụm ⟹ ba | **SỐNG**. Ca giết đã chạy: _Total - USD US$ $66.00_ |
| N5 | AI trả số có dấu: bỏ nhánh cụm tiền | Đỏ VD-U3a, VD-2 |
| N7 | `CR` dính `-`, `_` vẫn là âm | **SỐNG**. Ca giết đã chạy: _Total 66.00 CR-2026-014_ |
| N8 | bỏ cụm tiền sau số | Đỏ VD-U2f |
| N9 | cửa sổ 64 ⟹ 20 | **SỐNG**. Ca giết đã chạy: _Total (refund issued to the original card: 66.00)_ |
| N10 | `spanToValue` truyền lại chữ đã gộp | **SỐNG**, và đúng hơn mã hiện tại (R3) |
| N11 | số thứ tự: bỏ vế có chữ theo sau | **SỐNG**, chưa tìm được ca ra kết quả sai |
| N12 | số thứ tự tới chín chữ số | **SỐNG**, như trên |
| N13 | gạch chỉ còn `-`, `−` | Đỏ VD-U2b, U2d, T1b |
| N14 | một giá trị: chỉ cần một dòng | Đỏ 2 |
| N15 | một giá trị: đếm cả trong ngoặc | Đỏ 4 (VD-U4d) |
| N16 | ngày viết chữ bắt buộc có năm | **SỐNG** |
| N17 | bỏ `US ` | Đỏ VD-U2e |

## A.5. Kỳ vọng cũ bị đổi
Không có. `invoice-money-role.policy.spec.ts` chỉ đổi dòng import. Việc A6 đã xong: không còn `start`, `end`, `lineOffset`, không còn xuất lại `withoutDashCells`.

## A.6. GAP của coder

| GAP | Nhận xét |
| --- | --- |
| R3-1 | Duyệt phương án (1) |
| R3-2 | Duyệt, an toàn |
| R3-3 | Duyệt phần đã ghi; **thiếu** ca số tiền trùng số lượng (R1) |
| R3-4 | Duyệt. `A5` ký hiệu cách số hơn 64 ký tự: kỳ vọng tự đặt, chấp nhận được |
| R3-5 | Ghi thiếu một chiều (O5) |
| R3-6 | Đúng |
| R3-7 | Duyệt. Không liên quan R2 |
| **Thiếu GAP** | R1, R3; MUT-14c, 14d chưa chạy lại |

## A.7. Phép dò hệ thống
Kết quả đúng định trước: hoàn tiền thì mọi ô tiền trống hoặc âm và không điền; dương thì không bao giờ âm.

| Phép dò | Số ca | Kết quả |
| --- | --- | --- |
| `gen.ts`: 9 kiểu dấu × cụm tiền × trái/phải × sát/cách/ngắt dòng × 1–3 dòng × có/không thuế × AI trả `n` hay `-n`; ba kiểu viết số | 9.462 | Hoàn tiền ra dương: R2, và 36 ca có **hai** cụm sau số (_60.00 USD $ CR_), ngoài SPEC. Dương ra âm: 0. Dương mất tiền: 36, đều là _60.00US$_ dính liền, giống R2 |
| `loc.ts`: định dạng âm thật của `Intl`, 50 vùng × 8 loại tiền | 278 mẫu | 18 mẫu ra dương: 12 thuộc R2, 6 thuộc C1 |
| `c3.ts`: hóa đơn dương có bản quy đổi | 6.444 | 1.122 ra âm: 120 do R1 (96 hết sau bản thử, 24 còn ở bố cục chỉ in số gốc ở phần cộng), 1.002 thuộc O2 |
| `c4.ts`: hoàn tiền thật thuế 0 | 26 | O1 |
| `q1.ts`: 62 kiểu in dương của lượt trước | 62 | So R2: sáu kiểu dương tốt lên (_- VAT_, _– GTGT_, _– GST_, _- HST_, _- PRO_, _CR-mã_), thêm ca hoàn tiền _(66.00⏎USD)_ nay trống; không kiểu nào xấu đi |
| `speed.ts`, `speed2.ts` | 59 kiểu × 3 hóa đơn, thêm 416 mẫu ghép | Không mẫu nào quá 1 giây. Chậm nhất 724 ms: 11.700 dòng trống với hóa đơn 10 dòng hàng, 3 dòng thuế (R2: 180–322 ms), vì `normalizePreservingCase` chạy lại cho từng ô. Máy đang bận |
| PDF 12 KB qua `extract_pdf_text` | 1 | 20 ms, trống, `signConflict` |
| `cham-neon.ts`, không gọi AI | | `holdout-2` 990/1057 (93,7 %), `NEW` 93,3 %, `REUSED` 98,6 %, `VERIFIED` sai 0; `tune-2` 94,2 %, sai 2 (hai ô SPEC cho phép). Hai bộ không có mẫu nào chạm R1 → R3 |

**Chỗ dùng khác:** `hasEquivalentNegative` chỉ có `spanToValue` gọi; `hasNegativeOccurrence` chỉ có `createMoneyReader` gọi.

## A.8. Sổ tệp

| Tệp | Mức đọc |
| --- | --- |
| `invoice-number.policy.ts`, `invoice-money-role.policy.ts`, `invoice-span.policy.ts`, `repair/invoice-sign.policy.ts` | đọc hết mã và diff |
| ba tệp `invoice-sign-r3-*.spec.ts` | đọc hết |
| `invoice-money-role.policy.spec.ts` | đọc hết diff |
| `PROGRESS-AI-90.md` | đọc hết diff |
| Ngoài diff: `text-fold.policy.ts`, `invoice-source-format.policy.ts`, `prefill/invoice-prefill.policy.ts`, SPEC 1.5, prompt R3, review R2 | đọc hết |

---

# B. Tên hãng và test ngày 31/12

## B.1. Ca D-87 có che lỗi tiền không: không
- Quyền hết ngày 01/01 **không** phải vì quét ngày 31/12. `revocation.policy.ts:156, 190` lấy ngày muộn hơn giữa hôm nay và _ngày bắt đầu + 1_. Test cấp quyền rồi thu trong cùng ngày nên rơi vào mức sàn một ngày.
- Quyền cấp từ trước thì hết đúng 31/12 và **có** trả lại. Đã chạy trên Postgres (spec tạm, đã xóa, `logs/bao-zz.log`), giá 1.000.000 đ một tháng:

| Quyền cấp | Thu hồi | Hết quyền | Sổ trả lại |
| --- | --- | --- | --- |
| 01/03 | 31/12 | 31/12 | 32.258 |
| 30/12 | 31/12 | 31/12 | 32.258 |
| 01/03 | 30/12 | 30/12 | 64.516 |
| 01/03 | 01/12 | 01/12 | 1.000.000 |

- Khớp `QĐ-111bg` cho đường thường: trả lại ngay ngày hiệu lực. Điều chuyển có trước khi có luật trả lại thì tính từ ngày hết quyền, theo D-87 đã chốt.

## B.2. Optional

| # | Nội dung |
| --- | --- |
| O-B1 | Chú thích của `releasedByRevocation` (_swept on 31 December_) và PROGRESS nêu sai lý do. Sửa thành _quyền cấp và thu trong cùng ngày 31/12_, thêm ca quyền cấp từ trước chờ 32.258 |
| O-B2 | Chạy thật đúng ngày 31/12 thì ca BLK-3 không bắt được lỗi trả hai lần: bỏ `givenAtTransfer` vẫn 3/3 xanh. Ghim 15/06 thì đỏ (trả thừa 1.466.667). Nên ghim ngày giữa năm cho ca này |
| O-B3 | Câu trong `VD-H2m` _neither contains the other unless the term is removed from both_ không đúng: bỏ đuôi ở **một** tên là đủ khớp. Đột biến B6 sống. Muốn giữ cả hai đầu thì so hai cụm nhiều từ **khác nhau** cùng ở cuối |

- **Chạy ở 2027:** ngày ghim lấy theo `h.year`; hàm chờ so theo năm. Coder đã chạy với đồng hồ giả 03/2027; tôi không chạy lại.
- **Danh sách 24 đuôi** khớp `SPEC-D6-H.md` dòng 31 và `LEGAL_TERMS`.

## B.3. Đột biến

| # | Đột biến | Kết quả |
| --- | --- | --- |
| B1 | bỏ chặn năm trong `revocationBreakdown` | Đỏ cả hai ca D-87: trả thừa 12.000.000 |
| B2 | bỏ mức sàn một ngày | Đỏ 3/3 |
| B3 | bỏ `givenAtTransfer` | Sống khi chạy ngày 31/12; đỏ khi ghim 15/06 |
| B4 | không bỏ đuôi nào | Đỏ |
| B5 | dừng khi còn dưới ba từ | Đỏ 3 |
| B6 | cụm nhiều từ chỉ bỏ ở đầu | **SỐNG** 28/28 |
| B7 | không đòi từ liền nhau | Đỏ VD-H2h |

## B.4. Kỳ vọng cũ bị đổi
Một chỗ: ca D-87 từ _luôn một dòng `REVOKED`_ thành _rỗng khi hết quyền sang năm sau_. Đúng, theo B.1. Hai ca kia giữ nguyên kỳ vọng.

GAP-9: duyệt danh sách, sửa lời giải thích (O-B3). GAP-10: duyệt.

## B.5. Sổ tệp
`transfer-grace-sweep-ledger.integration-spec.ts` đọc hết. `purchase-invoice-seller-name.policy.spec.ts`, `PROGRESS-D6-H2.md` đọc hết diff. Ngoài diff: `purchase-invoice-seller-name.policy.ts`, `seat-release.service.ts`, `pretend-today.ts` đọc hết; `seat-release.policy.ts`, `seat-month-cost.ts`, `revocation-completion.service.ts`, `transfer-revocation.service.ts` đọc một phần.

---

# C. Tool 1.5.18

## C.1. Soi tác hại của việc ghi dấu sớm

| Câu hỏi | Kết quả |
| --- | --- |
| Tắt app trong `telemetry.close()` | Đã khép. 11/13 mốc `os._exit` mở lại dọn hết hoặc giữ đúng. Hai mốc còn mất dấu (`k1`, `k2a`) nằm trong khe ghi sổ 2,8–5,0 ms mà GAP-94 đã nhận |
| Bộ nhận còn mở trong lúc ghi dấu | Không hại: bộ nhận chỉ ghi CSDL Claude, đóng trước khi xóa CSDL |
| Khóa bận rồi chọn lại công cụ | Báo cáo cũ bị dọn, báo cáo mới và số liệu còn, như 1.5.17 |
| Hai tiến trình cùng ghi sổ | 0 tệp mồ côi khi giữ `.Refresh` |
| Sổ hỏng, sổ bị khóa đọc | Không ném lỗi; sổ bị khóa: 43 ms rồi đi tiếp |

## C.2. Optional

**O-C1.** Nếu `mark_reports_for_purge` ném lỗi, app lệch với tệp đã lưu: trên đĩa đã bỏ Claude, trong bộ nhớ còn Claude, bộ nhận **vẫn mở** và tiếp tục ghi số liệu Claude tới khi mở lại app. Ở 1.5.17 lỗi này rơi sau khi đã đổi `self.agents` và đóng bộ nhận. Tôi chỉ dựng được bằng cách **tiêm lỗi** (`tool/zz6.log`): hàm đã bọc gần hết, đường duy nhất tìm thấy là `rt.resolve()` trong `_is_owned_dir`. _Chưa chứng minh_ có đường thật. Sửa: bọc `try/except OSError`, coi như ghi dấu lỗi.

## C.3. Đột biến (`tool/mut6.log`; đối chứng P0: 49 xanh)

| # | Đột biến | Kết quả |
| --- | --- | --- |
| P1 | gọi ghi dấu nhưng bỏ kết quả | Đỏ `r4_1b` |
| P2 | ghi dấu hai lần | Đỏ `r6_1b` |
| P3 | đổi `self.agents` trước khi ghi dấu | Đỏ `r6_1b` |
| P4 | ghi dấu sau `_sync_effective_agents` | Đỏ `r6_1b` |
| P5 | không đóng bộ nhận khi bỏ Claude | Đỏ `r6_1a`, `r6_1b` |
| P6 | khóa bận: không thêm `state_lock` khi đã có tên tệp | Sống. Gần như tương đương: tên tệp `.html` vẫn làm bật _còn sót_ |
| P7 | lưu lỗi vẫn ghi dấu | Đỏ `r5_1c` |
| P8 | `lstat` lỗi thì coi như không có tệp | **SỐNG**: nhánh tệp không đọc được chưa có test (Nit, có từ trước) |
| P9 | ghi sổ lỗi mà báo như xong | Đỏ `r4_1b` |

## C.4. Kỳ vọng cũ, GAP, sổ tệp
- Không kỳ vọng cũ nào bị đổi, chỉ thêm bốn test.
- GAP-94: phần đính chính đúng với số đo của tôi. GAP-95: duyệt; `r6_1b` khóa cả thứ tự _ghi dấu trước khi đổi `self.agents`_, nên nếu sửa O-C1 bằng cách đổi thứ tự thì phải sửa test này.
- **Sổ tệp:** `desktop.py` đọc hết diff và dòng 2180–2520; `tool_data.py` đọc hết; `desktop_cleanup.py`, `desktop_coordination.py`, `desktop_agents.py` đọc phần liên quan; `test_tool_data.py`, `PROGRESS-D6-T.md`, `ghi-chu-thay-doi.md`, `runtime.py` đọc hết diff.
- Sáu tệp cấu hình thật: băm trước và sau giống nhau.

---

# 5. Đã chạy, chưa làm

- **Dựa vào điều phối hoặc coder:** ESLint, `tsc`, `arch:check`, gate, trọn `ai-assist`, trọn bộ Tool, 22 test EXE, ZIP, CI, nightly.
- **Bản thử** (`ai/ban-thu-opus.diff`) chỉ chạy `invoice-reading` 751/751 và các phép dò; chưa chấm lại điểm, chưa ESLint.
- **Chưa làm:** các MUT ngoài luật 5; O1 và C1 chưa thử bản sửa; test B với đồng hồ 2027; tắt hẳn tiến trình trên bản EXE; tái hiện tốc độ qua API thật; đọc `api-contract`, `database-business`, `security-jobs`.
- Trong lúc soi tôi đã để tạm spec và tệp test ở `rv-bao`, `rv-tool`; đã xóa. Ba worktree sạch ở đúng SHA. Tôi đã xóa `opus/old` và `opus/r2/src/generated`: muốn chạy lại các phép so thì chép lại từ `git archive`.
