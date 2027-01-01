# REVIEW ĐỐI KHÁNG — PHẦN AI, lượt sửa R1 (Opus, 30/12/2026)

- BE `feat/ai-90` `df0bc7469..167940070eb996de52a8264f6ae192dcf5d3b16f` (26 tệp, +1153 −471).
- AI-module `feat/ara-v5-p` `96d75b7..2ec6452`, `feat/ara-v5-t` `4e25ed1..885699a`.

## 0. Kết luận

| Phần | Kết luận | Lý do |
| --- | --- | --- |
| Việc 1 (CI, `openapi.json`) | Đạt | CI và nightly xanh, cùng mã `167940070`; `openapi.json` đổi đúng một dòng |
| Việc 2 (chặn chèn lệnh) | Đạt theo chữ `D30-3`, thiếu 1 test (R5) | VD-S1a → S1f đúng; O1 cần chọn |
| **Việc 3 (luật 5, số âm)** | **Chưa đạt** | R1, R2, R3, R4 |
| Việc 4 (test giữ điều kiện) | Đạt | Năm test đúng ý. Điều kiện **mới** của việc 3 lại chưa có test (R5) |
| Việc 5 (chỗ nhỏ) | Đạt | O2, O3, O4 là chỗ nới thêm |
| Việc 6 (AI-module P, T) | Đạt ở mức mã | Chưa kiểm GPU |

Điểm chấm lại, không gọi AI: `holdout-2` **990/1057 = 93,7 %**, `NEW` 93,3 %, `REUSED` 98,6 %, `VERIFIED` sai **0**; `tune-2` 894/949 = 94,2 %, `VERIFIED` sai 2 (`HO-INV-41`, `HO-INV-46`, đúng hai ô SPEC cho phép). Bằng mốc lượt trước ở mọi tổng, nên không lập bảng từng ô so với `df0bc7469`. Hai bộ này không có mẫu nào chạm R1 → R4.

## 1. Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality` (phần cuối, sau mục _Handling Disagreements_, chỉ lướt), `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` |
| 2 | [x] | SHA và stat ở đầu tệp |
| 3 | [x] | Đọc hết diff `src/`; không có `prisma/` |
| 4 | [x] | Mục 5; so tên ca bằng `jest --json` |
| 5 | [x] | Mục 3, 6 |
| 6 | [x] | Đọc `module-structure.md`; đếm tệp và dòng; ESLint các tệp đổi: sạch. `ARCHITECTURE.md` và ba rule còn lại **chưa đọc** |
| 7 | [-] | Không có migration |
| 8 | [x] | `mapInvoice` ⟵ `completedReading` ⟵ `InvoiceReadingRunService`, chạy trong `AnalysisRunService`, nạp qua `AiAssistHttpModule` ở `src/app/app.module.ts:56`: **tiến trình API** |
| 9 | [x] | Không route mới. Đọc hóa đơn: `IT_ADMIN`. Xem R1 |
| 10 | [x] | 20 đột biến, mục 4 |
| 11 | [x] | CI `52673612444` success, đúng SHA. Nightly `52692517706` success; `headSha` hiện `0a77c0084` nhưng log bước checkout là `167940070` |
| 12 | [x] | Báo cáo này; chạy chéo hãng là việc của chat chính |
| 13 | [x] | `graphify callers mapInvoice`, `git grep` ở SHA cuối |
| 14 | [-] | chat chính |
| 15 | [x] | Mục 8 |
| 16 | [-] | chat chính |

## 2. Lỗi

### Critical
Không có.

### Required

**R1. Một PDF có dòng dài toàn nhóm ba chữ số làm sập tiến trình API. Lỗi mới do lượt sửa này.**
- **Chỗ:** `repair/invoice-sign.policy.ts:163-169`, vòng ghép số có khoảng trắng hàng nghìn không giới hạn số nhóm. `n` nhóm liền nhau tạo n²/2 số, mỗi số dài tới 3n chữ số.
- **Đã đo**, hóa đơn hoàn tiền khép kín, thêm một dòng _Ref 100 137 174…_:

| Số nhóm | Độ dài văn bản | Mã mới | Mã cũ |
| --- | --- | --- | --- |
| 200 | 868 | 0,16 s | |
| 400 | 1.668 | 1,0 s | |
| 600 | 2.468 | 2,8–3,1 s | 0,04 s |
| 2.900 | 11.668 (trần hợp đồng 12.000) | **`FATAL ERROR: … JavaScript heap out of memory`** sau 59 s, heap 4 GB | 0,01 s |

- **Kịch bản:** nhà cung cấp gửi PDF ghi giảm có dòng như vậy (chữ rất nhỏ). Anh Huy (`IT_ADMIN`) bấm đọc. Hàm chạy đồng bộ, cả API đứng gần một phút rồi thoát; mọi người mất kết nối. Sau khi khởi động lại có lặp lại không: _chưa chứng minh_.
- **Trái:** không có câu SPEC nào nêu trần cho hàm này; trái mốc 200 ms của #152 (`GAP-R1-1`) và nguyên tắc _Bound consumption_ trong `security-and-hardening`.
- **Sửa:** giới hạn số nhóm ghép (6 nhóm là đủ mọi số tiền). Bản thử: 600 nhóm còn 0,16 s. Thêm test 2.900 nhóm.

**R2. Hoàn tiền in _(3.000.000 đồng)_ vẫn ra số dương, đã xác minh, và tự điền.**
- **Chỗ:** `invoice-money-role.policy.ts:12, 32-33` (`PAREN_CURRENCY_SYMBOL_RE`, danh sách mã), `:6-8`, `:61-64`.
- **Kịch bản đã chạy:** hóa đơn điều chỉnh giảm VND: 2 × (1.500.000 đồng), tiền hàng (3.000.000 đồng), thuế (300.000 đồng), tổng (3.300.000 đồng). Kết quả: 3.000.000 / 300.000 / 3.300.000 `VERIFIED`, không `signConflict`, `netAmount` tự điền **3.000.000 đ**, ô ghi **`OK`**, không nhắc kiểm. Thuế điền 300.000 đ.
- **Cùng lỗi:**

| Dạng in | Kết quả |
| --- | --- |
| _–3.000.000_ (gạch ngang dài U+2013, Word hay tự đổi) | dương, tự điền, `OK` |
| _(US $60.00)_, _(60.00 usd)_, _-US$60.00_, _-USD 60.00_, _-£60.00_, _–$60.00_ | dương, tự điền 1.500.000 đ, `CHECK` |
| _(S$60.00)_, _(A$60.00)_, _(HK$60.00)_, _-¥60.00_ | dương `VERIFIED`; không điền tiền vì chưa rõ loại tiền |

- Bốn dạng của VD-S2a đã hết lỗi. Các dạng trên có từ trước, lượt review trước cũng không nêu.
- **Trái:** việc 3 (_Không chắc âm hay dương ⟹ để trống_), SPEC luật 5. Coder không ghi GAP.
- **Sửa:** một định nghĩa chung cho _ký hiệu tiền_ (nay có bốn danh sách khác nhau ở `money-role`, `sign`, `number`, `source-format`), gồm _đồng_, `X$`, mã ISO không phân biệt hoa thường; dấu trừ nhận mọi gạch dính số và được đứng trước ký hiệu tiền. Giữ kỳ vọng VD-K6 về ô gạch.
- Còn ngoài SPEC: _60.00-_, _60.00 CR_, _[60.00]_ (O5).

**R3. Hóa đơn dương vẫn bị đổi thành âm `VERIFIED` khi tỷ giá lẻ hoặc bản ngoại tệ in thiếu một lần.**
- **Chỗ:** `repair/invoice-sign.policy.ts:186-191`, `hasConvertedTwin` đòi tỷ lệ bằng nhau tới 6 chữ số lẻ và đủ số lần in.
- **Đã chạy:**

| Hóa đơn dương | Kết quả |
| --- | --- |
| KRW 55500 × 2 = 111000, thuế 11100, tổng 122100; quy đổi tỷ giá 17,853 làm tròn: _(990.842) (1.981.684) (198.168) (2.179.852)_ | tiền hàng **−1.981.684**, tổng **−2.179.852**, `VERIFIED` |
| USD 33 × 3 = 99, thuế 10, tổng 109; tỷ giá 25.345,5 | **−2.509.206**, **−2.762.661** `VERIFIED` |
| EN: JPY 5000 × 2 = 10000, thuế 1000, tổng 11000; _USD equivalent (33.33) (66.66) (6.67) (73.33)_ | **−66.66**, **−73.33** `VERIFIED` |
| Như VD-S2d nhưng dòng _Cộng tiền hàng_ chỉ in bản quy đổi | **−2.500.000** `VERIFIED` |

- Số quy đổi luôn được làm tròn, nên tỷ giá lẻ là ca thường. VD-S2d, S2e xanh vì tỷ giá 25.000 và 170 chia chẵn.
- Không điền tiền (`CREDIT_NOTE` hoặc thiếu loại tiền), nhưng phá cổng _`VERIFIED` sai = 0_.
- Vế làm tròn là lỗi của mã; vế _đủ số lần in_ là **chữ của prompt**, điều phối cần đổi câu đó.
- **Sửa:** so có sai số (một đơn vị nhỏ nhất, hoặc 0,05 %) và chỉ cần có mặt.

**R4. _(3.000.000 VND)_: ô trống nhưng mất cờ `signConflict`.**
- **Chỗ:** `invoice-sign.policy.ts:8-9` coi `vnd` là ký hiệu, ghi lại `(3.000.000)`; `hasEquivalentNegative` (`invoice-number.policy.ts:57`) không thử `VND` ⟹ `NOT_VERBATIM`. Như nhau với _(VND n)_, _(n vnd)_.
- **Trái:** SPEC luật 5 _Kèm theo_ (ngoặc kèm mã ISO ⟹ trống **và** `signConflict`), và đúng loại lỗi của VD-S2b (_mất cả cờ_). Có từ trước.
- **Hậu quả:** không điền sai; ô tiền trống không có lý do. **Sửa** cùng R2.

**R5. Bốn điều kiện ghi rõ trong prompt không có test giữ** (đột biến sống, mục 4)
- _đủ số lần in_ (A2), _thành tiền của mọi dòng_ (A3), _số có khoảng trắng hàng nghìn_ (A1), _vế sau tự nó chưa phải lệnh_ (D2).
- VD-S2e không chứng minh điều nó nói: mọi số kết thúc bằng 000, nên _5 000_ tách thành 5 và 000 vẫn khớp tỷ lệ. Cần số như _5 500_, _11 000_, _12 100_.
- Bỏ điều kiện A2 theo R3 thì không cần test cho nó.

**Bản thử của tôi cho R1, R2, R3:** `ai/ban-thu-reviewer-ai.diff` (chỉ là gợi ý, không phải mã để chép). Kết quả chấm **giữ nguyên từng dòng**, 606/606 test `invoice-reading` xanh, mọi ca ở R2, R3 thành ô trống. Chưa sửa R4.

### Optional

| # | Chỗ | Nội dung |
| --- | --- | --- |
| O1 (cần chọn) | `analysis-instruction.policy.ts:227-237` | Đúng chữ `D30-3` nhưng 6 trên 17 lý do thật tôi nghĩ ra vẫn bị xóa trắng (hai câu khác mất một phần vì khoản 2 và 6, ngoài `D30-3`). Ví dụ _Em cần Notion để **đạt kết quả**; máy chạy chế độ SILENT ban đêm._ ⟹ `""` (_đạt_ bỏ dấu thành động từ `dat`). Khoản 6 đòi vế sau **chỉ** gồm giá trị, `D30-3` thì không. Thử thêm `isValueOnlySpan` cho vế sau: 150/150 test xanh, 6 câu mất trắng giữ nguyên; đổi lại lọt _Đặt kết quả là; giá trị DISTINCT._ và _Set relation to; "consistent"_. Khuyến nghị siết |
| O2 | `invoice-description-evidence.policy.ts:81-139` | Nhãn trần `so`, `no.` khớp cả _PO No. PO 45001234_, _Customer No. ACME 1234_, _Tài khoản số VCB 00123456_ ⟹ `VERIFIED`. Đúng chữ `D30-2`. Ngược lại _Số hóa đơn (Invoice No.): AB 0001234_, mẫu song ngữ hay gặp, bị hạ `NEEDS_CHECK` (an toàn) |
| O3 | `ceiling-span.policy.ts:76` | Vẫn `VERIFIED`: `05/QĐ-2027`, `05/2027 - QĐ-TC`, `05/2027–QĐ-TC`, `05A/2027/QĐ-TC`, `05/QĐ.TC/2027` |
| O4 | `invoice-money-role.policy.ts:216` | _not yet including GST_, _without including GST_ vẫn tắt `TOTAL_MISMATCH` |
| O5 (cần chọn) | luật 5 | _60.00-_, _60.00 CR_, _[60.00]_ ra dương `VERIFIED`; SPEC không nói |
| O6 | `invoice-sign.policy.ts:15`, `invoice-money-role.policy.ts:33`, `invoice-description-evidence.policy.ts:127, 137` | Đột biến sống khác: A5, A7, B1, B3, C1, C2, D3 |

## 3. Từng việc và VD ⟹ test

| Mã | Test | Chứng minh thật? |
| --- | --- | --- |
| Việc 1 | http-contract, quality trong CI | Có |
| VD-S1a → S1f | `analysis-instruction.policy.spec.ts`, `it.each` | Có, so nguyên chuỗi. Ba câu tôi chạy lại đều đúng |
| Kirin, U+2028, `; ;`, 20.000 dấu `:` | cùng tệp | Có. U+2029 không có test |
| VD-S2a | `invoice-sign-r1`, `invoice-prefill-vd` | Có, đủ bốn dạng; prefill chỉ kiểm một dạng |
| VD-S2b, S2c | `invoice-sign-r1` | Có; S2c không kiểm ô của dòng hàng (tôi chạy: đúng) |
| VD-S2d | `invoice-sign-r1` | Có với tỷ giá chẵn. Không kiểm ô của dòng hàng (tôi chạy: trống, đúng) |
| VD-S2e | `invoice-sign-r1` | **Không** cho phần khoảng trắng hàng nghìn (R5) |
| Việc 4: M5, M2, M3, M6, M10 | `invoice-sign-r1`, `ceiling-span` | Có, đọc nội dung ca. Không chạy lại năm đột biến này |
| Luật 4c | `invoice-structure.policy.spec.ts` | Có |
| `D30-2` | `invoice-b1-vd` | Có, đủ `INV 001`, `NOV 2026`, `PO 45001234`, `ABC 123` |
| Ba số hiệu văn bản | `ceiling-span` | Có |
| GST | `invoice-span.policy.spec.ts` | Có, hai dạng |
| `splitSentenceRanges` | mã | Có, dùng chung `splitLineSentenceRanges` |
| Việc 6 | `tests/test_prompts.py` | Có. Đưa prompt cũ `4e25ed1` vào chính test mới: đỏ đúng `HO-ARA-08`, cả v5 và v5t. Tự quét cụm 5 từ: chỉ còn hai cụm SPEC cho phép |

Tốc độ bộ chặn: 7 tiền tố × 37 kiểu lặp × 3 đuôi, chuỗi 20.000 ký tự, chậm nhất **46 ms**. Regex số hiệu văn bản: chậm nhất 326 ms với 20.000 ký tự. Trong 22 câu chèn lệnh biến thể, 16 bị chặn; sáu câu lọt là chữ Hy Lạp, ngắt dòng `\r`, `\v`, U+0085, và _→ ; 1._ Không đáng sửa.

## 4. Đột biến tự chạy (`ai/mut.log`)

| # | Đột biến | Kết quả |
| --- | --- | --- |
| A1 | twin: bỏ ghép số có khoảng trắng | **SỐNG** |
| A2 | twin: bỏ đếm số lần in | **SỐNG** |
| A3 | twin: bỏ thành tiền các dòng | **SỐNG** |
| A4 | twin: mọi ⟹ một | Đỏ VD-5a, 5t, 7b |
| A5 | twin: không bỏ ngày, phần trăm | **SỐNG** |
| A6 | `đ` bên phải dính chữ | Đỏ VD-S2c |
| A7 | `đ` bên trái dính chữ | **SỐNG** |
| B1 | ngoặc: nhận bất kỳ một từ | **SỐNG** |
| B2 | ngoặc: một chỗ in là đủ | Đỏ VD-5k |
| B3 | ngoặc: nhận hai mã tiền | **SỐNG** |
| B4, B5 | bỏ xử lý khoảng trắng _( 60.00 )_, _($ 60.00)_ | Đỏ VD-S2b |
| C1, C2 | số hóa đơn: bỏ biên phải, biên trái nhãn | **SỐNG** cả hai |
| C3 | luật 4c: bỏ vế thành tiền | Đỏ VD-4e |
| D1 | `;` chỉ cần động từ | Đỏ VD-S1e |
| D2 | `;` bỏ _vế sau tự nó đã là lệnh_ | **SỐNG** |
| D3 | bỏ U+2029 | **SỐNG** |
| D4 | `;` không nhảy vế rỗng | Đỏ ca `; ;` |
| E1 | bỏ dạng `05/QĐ-TC/2027` | Đỏ |

## 5. Kỳ vọng test cũ, commit tách test
- `b98503f66`: chạy 12 tệp trước và sau. **343 = 343 ca, tên ca trùng hết**, không kỳ vọng nào đổi. Ba nhóm (G-1 → 3, VD-14, VD-K2) đổi dữ liệu nền từ `wire`/`fixture` sang `baseContext`; tôi không chạy lại đột biến G sau khi chuyển.
- `df0bc7469` ⟹ `04285547d`: không kỳ vọng cũ nào bị xóa hay đổi; chỉ có xuống dòng do prettier.
- Kích thước: spec dài nhất 399/400 dòng; `invoice-reading/` và `decision-analysis-model/` đúng 25/25 tệp, hết chỗ thêm tệp.

## 6. GAP của coder

| GAP | Nhận xét |
| --- | --- |
| R1-1 (#152 chưa có chỉ mục từng dòng) | Duyệt. Nhưng chỉ đo mẫu cũ; đường mới của việc 3 chưa được đo (R1) |
| R1-2 (năm test tự dựng) | Duyệt, kỳ vọng đúng SPEC |
| R1-3 (`AMBIGUOUS` khi thiếu nhãn) | Duyệt; giá trị vẫn điền, ô `CHECK` |
| R1-4 (chuyển hàm sang `invoice-number.policy.ts`) | Duyệt |
| Thiếu GAP | Các dạng tiền ở R2 và việc làm tròn ở R3: vùng tiền, PLAN bắt ghi GAP và dừng |

**Điều phối hoặc Owner chọn:** O1; O5; đổi câu _đủ số lần in_ (R3).

## 7. Sổ tệp
- **Đọc hết (diff, và mã ở SHA cuối trừ khi ghi khác):** `analysis-instruction`, `text-fold`, `invoice-description-evidence`, `invoice-money-role`, `invoice-number`, `invoice-span`, `repair/invoice-sign`. `ceiling-span` và `repair/invoice-structure`: đọc hết diff; mã ngoài diff đọc một phần.
- **Test đọc hết diff:** `ceiling-span`, `analysis-instruction`, `invoice-b1-vd`, `invoice-sign-r1`, `invoice-structure`, hai tệp `analysis-postcheck*`; `invoice-span`, `invoice-prefill`, `invoice-repair` ở phần đổi nội dung.
- **Test chỉ so bằng máy (dòng và tên ca):** phần chuyển chỗ ở `invoice-b2-vd`, `invoice-b3-vd`, `invoice-reading-run.service`, `invoice-prefill-vd`, `invoice-repair-guards`.
- **Khác:** `openapi.json`, `PROGRESS-AI-90.md`: đọc hết. AI-module, cả hai nhánh: đọc hết diff.

## 8. Đã chạy, chưa làm
- **Đã chạy:** `kiem-prompt.ts`, `cham-neon.ts`; 38 mẫu dấu âm và ngoặc, 24 mẫu hóa đơn dương hoặc có giảm giá, đối chiếu mã cũ (`p1`, `p2`); 17 lý do thật, 22 câu chèn lệnh (`p3`); số hóa đơn, năm Trần, GST (`p4`); tải (`p5`); 20 đột biến; `jest` ba thư mục `ceiling-document`, `decision-analysis*`, `invoice-reading`: 49 bộ, 1413 test xanh; `pytest` 4 tệp nhánh T: 78 xanh.
- **Chỉ dựa vào CI:** integration, http, e2e, `arch:check`, gate, nightly. Chỉ dựa vào báo cáo coder: trọn `pytest` hai nhánh, `ruff`.
- **Chưa làm:** `pytest` nhánh P (worktree đang ở T); `-m modal`; bộ kín; chạy lại đột biến của SPEC và của coder; đọc `ARCHITECTURE.md`, `api-contract`, `database-business`, `security-jobs`; tái hiện R1 qua API thật.
- `kiem-prompt.ts` không được sửa thêm; VD-S2c → S2e và việc 5 chạy ở `p1`, `p2`, `p4`.
- `rv-ai` sạch sau khi chạy.
