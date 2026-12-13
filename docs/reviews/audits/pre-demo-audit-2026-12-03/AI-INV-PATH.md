# AI đọc hóa đơn — đường để `inv-schema-v2` qua cổng trước 05/12 (phân tích + thiết kế, 03/12/2026)

Skill: `superpowers:systematic-debugging` (tìm gốc từng ô sai trước khi đề xuất), `superpowers:verification-before-completion`
(mọi con số dưới đây chạy lại từ `cases.jsonl` thật). Không code sản phẩm, không commit, không gọi Modal.

Nguồn đã đọc: AI `origin/feat/inv-prompt-v4` (`210071e`): `eval/eval_invoice_v3.py`, `eval/reports/2026-12-03-inv-v4-run{1,2,3}.cases.jsonl`,
`docs/OVERNIGHT-DECISIONS-inv-v4.md`, `tests/fixtures/invoice_samples/samples.json`; v3: `NOTE MD/e2e-w5/w8/ai-eval-2026-12-03/*.cases.jsonl`;
BE `origin/dev` (`3d08f0359`): `invoice-span.policy.ts`, `invoice-reading-run.service.ts`, `prefill/invoice-prefill.policy.ts`,
`prefill/invoice-layout.policy.ts`, `test/fixtures/invoice-samples/samples.json` (SHA-256 `6e71e52d…9344`, **trùng từng byte** với AI);
SPEC `docs/reviews/packages/invoice-one-touch-2026-12-03/SPEC.md` §3.1–3.8; 9 PDF thật có chữ trong `NOTE MD/e2e-w5/real-invoices/` (đọc bằng pypdf như AI).

Prototype chấm lại (Python, cổng hàm `spanToValue`/`mapInvoice` của BE + luật mới):
`C:\Users\Asus\AppData\Local\Temp\claude\cb9d99d994b36370\a067619b-2961-4b38-8a5d-77780f003941\scratchpad\mimic.py` (tạm, chỉ để kiểm thiết kế).

## 0. Phát hiện gốc: scorer **không** mô phỏng BE

`judge_invoice_v3` coi **mọi span có trong `sourceText` (so chuỗi chính xác) là `VERIFIED`** và so **chữ thô** với đáp án. BE (`spanToValue`, `mapInvoice`) khác ở 5 chỗ:

| #   | BE thật                                                                                                                                                           | Scorer hiện tại       | Hệ quả                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------- |
| 1   | `sellerName` **không được ánh xạ** (`mapInvoice` không đọc; chỉ có ở `ai-contract-v2.types.ts:159` và bản giả lập) ⟹ không hiển thị, không so khớp, không prefill | chấm như ô `VERIFIED` | 2–3 lỗi/lượt là lỗi ô sản phẩm không có                                                 |
| 2   | Giá trị không chuyển được ⟹ `NEEDS_CHECK`/`AMBIGUOUS` (vd. `$` khi văn bản có mã tiền khác ⟹ null)                                                                | vẫn tính `VERIFIED`   | EV-11: đáp án `$` mà BE không bao giờ `VERIFIED`                                        |
| 3   | So **giá trị đã chuẩn hóa** (ngày, số, kỳ)                                                                                                                        | so chữ thô            | v3: `01 tháng 12 năm 2026` vs `Ngày 01 …` = cùng ngày nhưng bị tính sai                 |
| 4   | Nguyên văn theo `fold` (NFKC, chữ thường, gộp khoảng trắng)                                                                                                       | chuỗi chính xác       | lệch nhỏ                                                                                |
| 5   | `textSource` lấy từ câu trả lời (`OCR` ⟹ mọi ô `NEEDS_CHECK`)                                                                                                     | không xét             | EV-13 trong eval thực ra trả `PDF_TEXT` (PDF eval có lớp chữ) ⟹ EV-13 **không thử OCR** |

Thêm: chỉ số dấu âm đếm cả span **ngoài văn bản** (EV-06 L1 `-15.00` vs in `(15.00)`): BE hạ ô này thành `NEEDS_CHECK` value null ⟹ sản phẩm **mất** dòng credit.

Kiểm chéo: cổng prototype "BE như hiện tại" cho đúng số sai của báo cáo gốc (7 / 9 / 11) ⟹ cổng prototype khớp.

## 1. Phân loại từng ô sai (v4 L1–L3 + v3 hai lượt)

| Ô                                                                                                | Mẫu nguồn (dòng in)                                  | Sai ở                            | Loại                                                                                                                                               | Xử lý                                                                                                               |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `lines[1].description` = `Visio Plan`                                                            | `Visio Plan 2 2 400.000 800.000`                     | 5/5 lượt                         | **(b)** model cắt token số cuối tên (kể cả khi prompt có ví dụ)                                                                                    | R2. Ô này **được dùng**: `matchSubscriptionLine` so "chứa trong" ⟹ `visio plan` có thể khớp nhầm gói "Visio Plan 1" |
| `unitPrice` = `amount` ở EV-06 L2 (`6.25`), EV-14 L1 (`1.50`), EV-17 L1 (`45.00`)                | `Prorated seat upgrade 1 6.25 2026-12` (chỉ in 1 số) | 5/5 lượt                         | **(b)**                                                                                                                                            | R1. Giá trị đúng số học (qty 1) nhưng không có trên giấy; đáp án đúng theo SPEC §3.2.2 luật 2                       |
| `taxLines[0].label` `Tax 10` (EV-06), `VAT 21` (EV-12)                                           | `Tax 10 18.88`                                       | v3×2, L1; L3 (EV-12)             | **(b)** chập chờn (prompt L2 sửa EV-06 nhưng L3 hỏng EV-12) + **(c)** đáp án không đồng nhất: EV-01/02/13 giữ `GTGT 8%` trong nhãn, EV-06/12 bỏ số | R4 (chuẩn hóa nhãn)                                                                                                 |
| `sellerName` EV-11 (`Currency CAD`/`50.00`/`2026-12-01`), EV-12 (`EUR EU SaaS`), EV-03 (`Slack`) | —                                                    | mọi lượt                         | **(d)** BE không dùng                                                                                                                              | bỏ khỏi cổng                                                                                                        |
| `currency` EV-11 = `CAD`                                                                         | `Currency CAD $ 50.00`                               | L2, L3, v3×2                     | **(c)** đáp án nghi sai                                                                                                                            | D-1 đúng: đổi `CAD`                                                                                                 |
| `taxLines[2]` thừa `Tax 12 12.00` (EV-08)                                                        | `GST 5 5.00 PST 7 7.00 Tax 12.00`                    | chỉ L2, L3 (do luật prompt thêm) | **(a)** tránh bằng cách giữ prompt L1                                                                                                              | R5 chặn tất định (prefill hiện tính thuế 24 ≠ 12)                                                                   |
| EV-06 `amount` `-15.00` ngoài văn bản                                                            | `(15.00)`                                            | L1 (L2/L3 chép đúng)             | (b) chập chờn, không tính vào cổng                                                                                                                 | R6                                                                                                                  |
| v3: `issuedOn` thiếu "Ngày"; `Discount` (EV-07); EV-17 `amount` = `20` (lấy từ `2026`)           | —                                                    | chỉ v3                           | lỗi scorer / R2 / R7                                                                                                                               | không ảnh hưởng v4                                                                                                  |

## 2. Phương án (ưu tiên tất định) — luật ở BE `invoice-span.policy.ts` (`mapInvoice`), giữ `reason` có sẵn (không đổi contract)

- **R1 `unitPrice` không có số riêng.** Điều kiện: `unitPrice` `VERIFIED` **và** `unitPrice.text.trim() === amount.text.trim()` **và**
  số lần token đó xuất hiện trong `sourceText` (ranh giới số: `(?<![\w.,])X(?![\w]|[.,]\d)`) ≤ số span tiền **khác** của câu trả lời có cùng chữ
  (`subtotal`, `taxTotal`, `total`, `taxLines[].amount`, `lines[].unitPrice/amount` trừ chính ô này) ⟹ `NEEDS_CHECK`, `AMBIGUOUS`, **giữ value**.
  Không cần biết bố cục dòng. Không hạ nhầm: EV-06 dòng rebill `1 12.50 12.50` (3 lần in, 2 span khác) giữ; EV-15 `1 50.00 50.00` giữ; PDF thật Zoho
  `1.00 300.000 0.00 300.000`, Azure `70.00 … $ 70.00`, Saeco, Camelot giữ; NZD `Document review 600.00` bị hạ = đúng ý (không in đơn giá).
- **R2 mô tả bị cắt.** Trên dòng nguồn chứa `description` **và** một span tiền của dòng: các token giữa cuối mô tả và span tiền đầu tiên, bỏ một token = `quantity`,
  bỏ token chỉ là dấu (`|`) hay mã/ký hiệu tiền ⟹ còn token ⟹ `NEEDS_CHECK`, `AMBIGUOUS`, giữ value (cũng hạ khi mô tả dính giữa token). Không có dòng chung
  (bố cục nhiều dòng như Zoho/Azure) ⟹ không áp dụng. `matchSubscriptionLine` bỏ qua mô tả có `reason = AMBIGUOUS` (text không bao giờ ra `AMBIGUOUS` theo cách khác).
- **R4 nhãn thuế** = nhãn bỏ phần tỷ lệ cuối trùng `rate` (`\s*\(?<rate>\s*%?\)?$`): `Tax 10`→`Tax`, `Tiền thuế GTGT 8%`→`Tiền thuế GTGT`, `Sample Tax1 (4.70%)`→`Sample Tax1`.
  Chỉ hiển thị (tỷ lệ đã có ô riêng; thuế luôn `CHECK`, `invoice-tax-classification.policy.ts`). Là chuẩn hóa, không hạ ô.
- **R5** `taxLines` ≥ 3 mà một dòng có `amount` = tổng các dòng còn lại ⟹ bỏ dòng đó (là tổng thuế).
- **R6** span `-X` không nguyên văn nhưng nguồn có `(X)` đúng ranh giới (hoặc ngược lại) ⟹ coi là nguyên văn, giá trị âm (cùng số, chỉ khác cách ghi dấu).
- **R7 (khuyên làm)** ô kiểu số phải khớp nguyên văn **theo ranh giới số**, không chỉ chuỗi con (chặn `20` lấy từ `2026`). 17 đáp án + 3 lượt v4: 0 span bị loại.
- Prefill: `cells.unitPriceOriginal` thêm điều kiện `CHECK` khi ô `unitPrice` của dòng nguồn là `NEEDS_CHECK` (hiện chỉ xét `currencyField`, `invoice-prefill.policy.ts:378`).
- Ảnh hưởng UX trên 17 mẫu: R1 chỉ chạm dòng proration (đã `CHECK` vì `kind ≠ PLAN`) ⟹ 0 ô phải gõ thêm; R2 làm 1 dòng `CHECK` + không gợi ý dòng thuê bao cho dòng đó;
  R4/R5/R6 giảm việc của IT. PDF thật: chỉ NZD (đơn giá không in) chuyển `CHECK` — đúng.

**Kết quả chạy tay (prototype, 17 mẫu, không tốn Modal), BE + R1/R2/R4/R5 + D-1, cổng theo BE:**

| Lượt                     | Cổng gốc | Theo BE hiện tại | **Theo BE + luật**                                       | `taxLines` | Ô đúng bị hạ nhầm |
| ------------------------ | -------- | ---------------- | -------------------------------------------------------- | ---------- | ----------------- |
| v4 L1 (prompt `210071e`) | 7 sai    | 7                | **0**                                                    | 6/6        | 0                 |
| v4 L2                    | 9        | 9                | **0**                                                    | 6/6        | 0                 |
| v4 L3                    | 11       | 11               | **0**                                                    | 6/6        | 0                 |
| v3 L1 / L2               | 12 / 12  | 10 / 9           | 4 / 3 (amount của v3 hỏng nên R1 không bắt; R7 bắt `20`) | 6/6        | 0                 |

Đáp án tự chấm (oracle) qua cùng luật: 0 ô bị hạ. Lưu ý riêng: EV-10 `unitPrice` `0.008` BE coi `AMBIGUOUS` (mẫu `1.234`) — đúng luật hiện có, không ảnh hưởng cổng.

### 2.1. Scorer mô phỏng BE — vì sao không phải nới cổng, điều kiện hợp lệ

SPEC §3.2.3 định nghĩa cổng là "`VERIFIED` sai = 0": `VERIFIED` là **trạng thái BE gán và FE hiển thị** (chỉ ô này được điền không tô vàng). Scorer hiện chấm một thứ
khác (span thô) nên vừa phạt ô không tồn tại (`sellerName`), vừa **bỏ lọt** (đếm `$` là đúng, đếm dấu âm của span bị BE hạ). Chấm theo BE vẫn so **mọi** ô người dùng thấy là
`VERIFIED` với đáp án; ô bị luật hạ thì IT phải kiểm — đúng hứa hẹn sản phẩm. Điều kiện:

1. PR BE (R1–R7) **merge vào `dev` và deploy BE demo trước** khi tính lượt eval; deploy AI v4 chỉ sau đó (thứ tự = rollback ngược).
2. Một nguồn luật: con số cổng do **chính `mapInvoice` của BE** tính — script `scripts/dev/score-invoice-eval.ts` (ts-node có sẵn) đọc `cases.jsonl` + `samples.json`,
   map cả câu trả lời và đáp án qua `mapInvoice` (dùng `textSource` của câu trả lời), in `verifiedWrong`, `taxLines`, dấu âm (chỉ ô `VERIFIED`), và `downgradedCorrect`.
   AI scorer giữ chỉ số span thô làm "chất lượng model" (thứ cấp).
   Nếu muốn scorer Python tự chạy: bản cổng sang Python + golden `eval-verdicts.golden.json` do BE xuất từ 5 lượt đã ghi; test AI so từng ô (trạng thái + giá trị) giống hệt.
3. Báo cáo bắt buộc kèm `downgradedCorrect` (ô đúng bị luật hạ) = 0 trên oracle và độ phủ `VERIFIED` (đúng / tổng ô đáp án) để không "qua cổng bằng cách hạ hết".

### 2.2. Prompt

Giữ **nguyên bản L1** (`210071e`, ít sai nhất). Luật của L2 chỉ sửa được nhãn thuế EV-06 nhưng sinh lỗi mới (EV-08 dòng thuế thừa ở L2, L3; `sellerName` = `50.00`;
L3 hỏng nhãn EV-12) — R4/R5 đã xử lý tất định nên **không lấy luật nào của L2/L3**. Không đổi prompt ⟹ không thêm biến.

### 2.3. Đáp án — D-1 đúng

`Currency CAD $ 50.00`: tiền tệ ghi rõ là CAD; mẫu không hề nhập nhằng. Đổi EV-11 `parsed.header.currency` = `CAD`, `expected.currency` = `"CAD"`, `description`
(bỏ `CURRENCY_UNKNOWN`) ở **cả** BE `test/fixtures/invoice-samples/samples.json` và AI `tests/fixtures/invoice_samples/samples.json`, cùng SHA-256 (kiểm hai bản bằng
`git show … | sha256sum`). Spec BE dùng mẫu (`invoice-layout.policy.spec.ts:118-147`) không so `expected.currency`; luật `$` mơ hồ vẫn có test riêng
(`invoice-span.policy.spec.ts:72` `'$'` + `Currency AUD $9` ⟹ `AMBIGUOUS`; `invoice-prefill.policy.spec.ts:160` `CURRENCY_UNKNOWN`). Sửa bảng §3.7.3 (dòng EV-11) của SPEC.
Với cổng theo BE, cả `$` (BE hạ, không tính) lẫn `CAD` (đúng) đều không sai.

### 2.4. `outsideSpans`

`eval_passes` **không** xét. Đề xuất **không** đặt điều kiện = 0: span ngoài văn bản luôn bị BE hạ (`NOT_VERBATIM`, value null) — đó là mất độ phủ, không phải sai.
Giữ làm số báo cáo; chỉ số dấu âm tính theo BE (L1 thành 2/3 nếu không có R6, 3/3 nếu có).

## 3. Ước lượng

- Ô sai còn lại kỳ vọng trên prompt L1: **0** (3/3 lượt ghi lại, kể cả hai lượt dùng prompt khác). Rủi ro còn lại = lớp lỗi chưa gặp.
- Xác suất 1 lượt đạt ≈ 0,8 ⟹ đạt 2 lượt liên tiếp trong ≤ 3 lượt ≈ **75 %**. Chạy lại 5 lượt đã ghi qua script BE = 0 đồng, làm trước để xác nhận.
- Khối lượng: BE **M** (R1, R2+match, R4, R5, R6, R7, prefill 1 dòng, spec cạnh file mỗi luật gồm ca không hạ nhầm, script chấm, fixture D-1) ≈ 1 PR;
  AI **S** (fixture D-1 byte-trùng, gọi/ghép script chấm hoặc cổng + golden, bỏ `sellerName` khỏi cổng, nhãn D-2).
- Eval: 2 lượt (+1 dự phòng) trên app dev; chi phí ~$0,06/lượt (3 lượt 03/12 ≈ $0,17) ⟹ ≤ $0,2, còn xa ngưỡng $3 (giữ $12 demo).
- Lịch: 04/12 sáng prompt code BE+AI, trưa review, chiều merge + deploy BE; tối 04/12 hoặc sáng 05/12 hai lượt eval; 05/12 Owner `modal deploy` từ commit v4
  (AI `main` còn trỏ v3 trượt cổng ⟹ merge nhánh v4 vào `main` hoặc deploy từ commit chỉ định).
- Dự phòng: (i) model lớn hơn (Qwen 8–9B) — đổi ảnh/quant, độ trễ ~2× và chi phí GPU ~2×, phải eval lại từ đầu: **không kịp trước 05/12**, để sau demo;
  (ii) grammar sinh `amount` trước `unitPrice` — đổi thứ tự trường, phải kiểm golden contract v2 (3 thư mục, MANIFEST): rủi ro hơn R1 mà R1 đã đủ, không làm.

## 4. Nếu không kịp: v1 thiếu gì so với SPEC 2.4 §3.2

v1 (`inv-prompt-v1`, schema v1, đang chạy ở app demo) không có `taxLines` và không nhận dấu âm/ngoặc (SPEC §3.2.1), thiếu luật G5 (§3.2.2 luật 3). Trong demo:

- **Thuế nhiều dòng (D6, GST+PST, EV-08)**: bảng thuế chỉ có một dòng từ `taxTotal` không nhãn (`resolveTaxesSource` nhánh fallback); không thấy tách thuế theo dòng, không có `TAX_TOTAL_MISMATCH`/`TAX_RATE_MISMATCH`.
- **Credit/giảm giá (D4/D5: M365 credit, Figma, Atlassian discount)**: dòng âm mất dấu hoặc bị bỏ ⟹ `SUBTOTAL_MISMATCH`, `netAmount` `CHECK` (`SUM_MISMATCH`), phân loại dòng dựa từ khóa nhưng tiền sai dấu.
- GTGT VN: "Tổng cộng tiền thanh toán"/"bằng chữ" không có luật riêng ⟹ dễ lấy nhầm `total`.
- Ca vẫn chạy với v1: D1/D2 một hoặc vài dòng gói không thuế (Slack, Zoom, Canva, ChatGPT) và GTGT một dòng có `taxTotal`.

## 5. Quyết định cần Owner

1. Cổng đo "`VERIFIED` như BE hiển thị" (script BE chấm, kèm `downgradedCorrect = 0` + độ phủ) thay cho span thô — đồng ý?
2. D-1: EV-11 `currency` = `CAD` ở cả hai fixture + SPEC §3.7.3.
3. Luật BE R1, R2 (+ bỏ gợi ý dòng thuê bao khi mô tả bị cắt), R4 (nhãn thuế bỏ tỷ lệ), R5, R6, R7 — làm hết hay chỉ R1/R2/R4 (đủ cho cổng; R5/R6/R7 là chặn thêm).
4. `outsideSpans` chỉ báo cáo, không là điều kiện cổng.
5. Nếu 05/12 tối vẫn trượt: giữ v1 cho demo (mất phần §4) hay deploy v4 có điều kiện kèm luật BE (Owner nhận rủi ro, ghi D-n).
