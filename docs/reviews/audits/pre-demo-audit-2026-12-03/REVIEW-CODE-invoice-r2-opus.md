# REVIEW-CODE — `fix/invoice-r2` (đường hóa đơn một chạm lượt 2) — Opus độc lập

> 04/12/2026. Đối tượng: `origin/fix/invoice-r2` tip `284af8325`, base `4f3f5d957` (10 commit, 11 file, +1036/−191).
> Căn cứ: `PROMPT-codex-ai-invoice-r2.md` (1.2 + "Owner đã trả lời"), `REVIEW-CODE-ai-inv-gate-opus.md` (I-2, M-1…M-4),
> log coder `NOTE MD/logs-codex-ai-invoice-r2.txt`, cases thật `NOTE MD/ai-real-invoices/runs/2026-12-04-run1.cases.jsonl`.

**Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review 5 trục, nhãn mức độ),
`superpowers:verification-before-completion` (mọi kết luận dưới đây có bằng chứng lệnh/probe chạy trong phiên này).

**Cách kiểm:** đọc diff + file tip bằng `git show`; `git merge-tree`; `gh run view`; probe `mapInvoice` bằng script
`ts-node --transpile-only` ở scratchpad (không phải test suite, không sửa file repo) chạy **cả code tip lẫn code base `4f3f5d957`**
để tách lỗi do R2 với lỗi có từ trước.

---

## 1. Kết luận

**Phần R2 tự nó không tạo ô sai thành `VERIFIED` ở dữ liệu hiện hành.** B1–B6 đúng prompt, refactor/tách spec chỉ là dời code,
scorer gate cũ giữ nguyên, CI 8/8 xanh (đã kiểm `gh run view 47248767023`: `headSha 284af8325…`, mọi job success, Deploy skipped),
`git merge-tree origin/dev(24d68753f) origin/fix/invoice-r2` sạch, không có file chung với #159–#161.

**Nhưng còn 1 Critical hiện hành đo được trên dữ liệu thật (có từ trước R2, không do R2 gây ra):** `unitPrice` `VERIFIED` sai vai trò cột tiền
(C-1). Phần R2 cũng có 1 Important lệch prompt nhưng theo chiều hạ (an toàn) (I-1) và vài Minor lý thuyết.

**Khuyến nghị: SỬA TRƯỚC, rồi mở PR** — thêm vào chính nhánh này 1 commit guard cột tiền (C-1) + 1 dòng sửa I-1 (cả hai nhỏ, cùng file/khu vực);
chấm lại bộ thật **offline** từ `run1.cases.jsonl` có sẵn (không cần gọi Modal) + gate 17 mẫu 3/3. Nếu Owner muốn PR R2 ngay thì vẫn được
(R2 không làm xấu đi gì) và làm C-1 ở nhánh nhỏ riêng — xem Câu hỏi Q1.

---

## 2. Bảng phát hiện

| ID  | Mức          | Hiện hành / lý thuyết                                  | Do R2?             | File:dòng (tip)                                                                      | Tóm tắt                                                                                                                          |
| --- | ------------ | ------------------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| C-1 | **Critical** | hiện hành (bộ thật: receipt-56 `lines[0]`, `lines[2]`) | Không (có từ base) | `invoice-span.policy.ts:455-459`, `:316-324`; tác động `reconciliation.policy.ts:36` | `unitPrice` `VERIFIED` = thành tiền khi `quantity>1` và AI tự nhân ra `amount` không có trong bản in                             |
| I-1 | Important    | hiện hành (chiều hạ, an toàn)                          | Có (B1)            | `invoice-description-evidence.policy.ts:44,58`                                       | Có cụm đơn vị + kỳ `VERIFIED` in ở dòng khác ⟹ vẫn `AMBIGUOUS`; prompt ghi "đơn vị **và/hoặc** kỳ"                               |
| M-1 | Minor        | lý thuyết                                              | Có (B1)            | `invoice-description-evidence.policy.ts:24,57`                                       | So đơn vị sau `stripMarks` hai phía nới tập từ: `Cài`→`cái`, `Nằm/Nấm/Nam`→`năm`, `Bỏ/Bò`→`bộ`, `Gọi/Gối`→`gói`, `Thắng`→`tháng` |
| M-2 | Minor        | lý thuyết                                              | Có (B5)            | `invoice-span.policy.ts:415,419`                                                     | B5 cũng đổi việc ghép cặp cột đơn giá↔thành tiền ⟹ có đường `AMBIGUOUS`→`VERIFIED` mới (ngược câu "không tạo VERIFIED mới")      |
| M-3 | Minor        | lý thuyết                                              | Không (có từ base) | `invoice-span.policy.ts:419`                                                         | Cột thuế suất (`10%`, `VAT`) giữa đơn giá và thành tiền + số thành tiền nằm trong tên ⟹ mô tả cắt vẫn `VERIFIED`                 |
| M-4 | Minor        | hiện hành (3 nhãn thuế ở bộ thật)                      | Không              | `invoice-span.policy.ts:392-397`                                                     | `taxLabelOf` không bỏ được hậu tố khi có `:` cuối; để lại `VAT,` / `GST at`                                                      |
| M-5 | Minor        | hiện hành (receipt-56 `taxLines[0].label`)             | Không              | prompt AI + `invoice-span.policy.ts:508`                                             | `incl. GST` → `GST`: mất qualifier "đã gồm thuế"; BE dùng nhãn chỉ để hiển thị                                                   |
| N-1 | Nit          | —                                                      | Có (B1)            | `invoice-description-evidence.policy.ts:47`                                          | Hàm export `hasExtraDescriptionTokens` `splice` mảng tham số                                                                     |
| N-2 | Nit          | —                                                      | Có (B3)            | `invoice-span.policy.ts:202`                                                         | `numberPattern` dựng regex có alternation ~300 mã tiền mỗi lần gọi; nên memo theo `text`                                         |
| N-3 | Nit          | —                                                      | Có (C1)            | `scripts/dev/score-invoice-real.ts:289-295`                                          | `catch {}` nuốt chi tiết lỗi; exit 0 cả khi `verifiedWrong>0` (đã ghi trong README, chấp nhận cho dev tool)                      |
| D-1 | Downgrade    | hiện hành                                              | Không              | B1 hẹp                                                                               | `Technical implementation … 1 pcs. 7% …`: còn `pcs.` + `7%` ⟹ `AMBIGUOUS` (chiều an toàn) — Q4                                   |

Không có phát hiện nào ở B2, B3 (phần giá trị), B4, B6, refactor `29b12f5a`, tách spec `284af832`, scorer — chi tiết ở §4.

---

## 3. Chi tiết + sửa đề xuất

### C-1 — `unitPrice` `VERIFIED` sai vai trò cột tiền (Critical, hiện hành, có từ trước R2)

**Ca thật (receipt-56, PDF_TEXT):** dòng in `2 x Masala chai 80.00` (80.00 là thành tiền của 2 ly; đơn giá thật 40). AI trả
`quantity "2"`, `unitPrice "80.00"`, `amount "160.00"`.

**Lần theo code tip:**

1. `spanToValue` (`invoice-span.policy.ts:222-225`): verbatim là kiểm **toàn văn bản**, không theo vai trò. `"160.00"` không có trong bản in ⟹
   `amount` `NEEDS_CHECK NOT_VERBATIM` (value `null`). `"80.00"` có ⟹ `unitPrice` `VERIFIED 80`. `"2"` có ⟹ `quantity` `VERIFIED 2`.
2. Guard cột tiền duy nhất `applyLineEvidence` (`:455-459`) chỉ chạy khi `unitPrice.text === amount.text` ⟹ `"80.00" ≠ "160.00"` ⟹ bỏ qua.
3. `lineMismatch` (`:316-324`) cần cả ba giá trị khác null ⟹ `amount` null ⟹ không bắn `LINE_AMOUNT_MISMATCH`;
   `subtotalMismatch` (`:326-331`) cần mọi `amount` khác null ⟹ không bắn. `checks = []`.
4. Hậu quả: prefill `unitPriceOriginal` ô `READ`/`OK` (không `CHECK`); với hóa đơn một dòng `fields.unitPriceOriginal` `VERIFIED` đi vào
   đối chiếu `reconciliation.policy.ts:36` (`verified(fields.unitPriceOriginal)`) và `purchase-invoice-match.policy.ts:38` ⟹ báo lệch giá giả,
   hoặc khớp giả nếu giá kỳ vọng trùng số in.

**Probe (tip = base, cùng kết quả):**

| Nguồn                                                          | AI q/u/a           | Kết quả hiện tại                                                                                           |
| -------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `2 x Masala chai 80.00`                                        | 2 / 80.00 / 160.00 | u `VERIFIED 80`, a `NOT_VERBATIM`, checks `[]`                                                             |
| `Masala chai x2 80.00`                                         | 2 / 80.00 / 160.00 | q `NOT_VERBATIM` (`x2` dính chữ), u `VERIFIED 80`                                                          |
| `2 x Masala chai 80.00`                                        | 2 / 80.00 / null   | u `VERIFIED 80`                                                                                            |
| `2 x Masala chai 80.00\n1 x Filter coffee 80.00\nTOTAL 160.00` | 2 / 80.00 / 160.00 | **u `VERIFIED 80` và a `VERIFIED 160`** (160 lấy từ dòng TOTAL), checks `[]` — cả hai sai, số học vẫn khớp |

Ca cuối cho thấy guard tối thiểu "amount không `VERIFIED` ⟹ hạ đơn giá" **chưa đủ**: thành tiền AI tự nhân có thể trùng một số in ở chỗ khác.

**Guard đề xuất (A — theo dòng, khuyến nghị).** Đặt trong module riêng (vd. `invoice-money-role.policy.ts`, để `invoice-span.policy.ts`
không vượt max-lines), gọi trong `applyLineEvidence` ngay sau guard hiện có:

```
Với dòng i có unitPrice VERIFIED, priceText = raw.unitPrice.text.trim(), amountText = raw.amount?.text.trim():
  - Nếu priceText === amountText: giữ guard hiện có (không đổi).
  - Tìm dòng nguồn (đã fold) chứa mô tả — cùng cách truncatedDescription; vị trí sau mô tả = end.
    Không tìm thấy, hoặc dòng đó KHÔNG chứa priceText lẫn amountText sau end (hàng bị xuống dòng) ⟹ bỏ qua (giữ như hiện nay).
  - amountText rỗng/null: quantity khác 1 (hoặc quantity không VERIFIED) ⟹ unitPrice = checkOf('AMBIGUOUS', value).
  - amountText có: cần một cặp (price match, amount match) trên CHÍNH dòng đó, price đứng trước amount
    (dùng numberPattern như firstLineMoney). Không có cặp ⟹ unitPrice = AMBIGUOUS; và nếu amount đang VERIFIED
    nhưng amountText không xuất hiện trên dòng đó ⟹ amount = AMBIGUOUS.
```

Ý nghĩa: "dòng chỉ in một số tiền + AI nói đơn giá ≠ thành tiền ⟹ số in đó không thể được xác nhận là đơn giá". Chỉ hạ, không nâng.

**B — tối thiểu (4 dòng):** `unitPrice VERIFIED && amount.status !== 'VERIFIED' && (amountText !== priceText || quantity ≠ 1)` ⟹
`unitPrice` `AMBIGUOUS`. Đóng 3 ca đầu (gồm 2 ô Critical đo được), **không** đóng ca trùng số TOTAL.

**Test (spec cạnh file, đỏ→xanh, PDF_TEXT; thêm OCR để chắc vẫn `OCR`):**

- Đỏ→xanh: 4 ca bảng trên ⟹ `unitPrice` `{status:'NEEDS_CHECK', value:'80', reason:'AMBIGUOUS'}`; ca 4 thêm `amount` `AMBIGUOUS` (chỉ với A).
- Đối chứng giữ `VERIFIED`: `2 x Masala chai 40.00 80.00` (2/40.00/80.00 ⟹ u 40, a 80); `Widget Alpha (industrial grade) 12 4.20 50.40`;
  hàng xuống dòng `Masala chai\n2 40.00 80.00` (giữ như hiện nay); `1 x Filter coffee 55.00` (1/55.00/55.00 — guard cũ, không đổi).
- Sau đó: gate 17 mẫu 3/3 phải giữ `verifiedWrong=[]`, **`downgradedCorrect=[]`** (nếu guard hạ ô đúng ở EV nào ⟹ dừng, báo Owner);
  chấm lại `run1.cases.jsonl` bằng `score-invoice-real.ts` trên SHA mới (offline, $0) ⟹ receipt-56 `lines[0]/[2].unitPrice` hết `verifiedWrong`.

### I-1 — đơn vị + kỳ `VERIFIED` in ở dòng khác vẫn `AMBIGUOUS` (Important, hiện hành, chiều an toàn)

`isPeriod` (`invoice-description-evidence.policy.ts:44`) được gọi cho phần còn lại sau khi bỏ cụm đơn vị (`:58`). Khi kỳ `VERIFIED` nhưng in ở
dòng đầu trang (rất hay gặp ở hóa đơn SaaS: "Billing period: Dec 2026"), phần còn lại rỗng ⟹ `'' === 'dec 2026'` sai ⟹ `AMBIGUOUS`.
Probe: `Service period Dec 2026\nConsulting 10 hrs 150.00 1500.00`, AI period `Dec 2026` ⟹ `AMBIGUOUS` (prompt B1: "đúng một cụm đơn vị …
**và/hoặc** đúng chữ kỳ" ⟹ phải `VERIFIED`). Không có test nào phủ ca này.

Sửa: `const isPeriod = (r: string[]) => r.length === 0 || (periodText !== '' && r.join(' ') === periodText && gap.includes(periodText));`
(lời gọi ở `:50` chỉ chạy khi `tokens.length > 0` nên không đổi nghĩa). Test: ca trên ⟹ `VERIFIED`; đối chứng giữ nguyên toàn bộ bảng
`I-2 excludes only…` (đặc biệt `Consulting hrs Dec 2026 10 …` vẫn `AMBIGUOUS`, `… Dec 2026 10 …` với period null vẫn `AMBIGUOUS`).

### M-1 — `stripMarks` hai phía nới tập từ đơn vị (Minor, lý thuyết)

Probe: `Phần mềm Kế toán Cài 2 500.000 1.000.000`, AI mô tả `Phần mềm Kế toán` ⟹ base `AMBIGUOUS`, tip `VERIFIED` (`cài`→`cai` = `cái`).
Cùng loại rủi ro Owner đã chấp nhận ("tên kết thúc bằng từ đơn vị") nhưng rộng hơn cần. Sửa: lưu phrase dạng `fold` (giữ dấu); khớp khi
`token === word` **hoặc** (`stripMarks(token) === token` — token không dấu do pypdf mất dấu — **và** `stripMarks(word) === token`). Giữ ca
`Nguoi dung`/`TAI KHOAN`; thêm đối chứng `Cài`, `Nằm`, `Bỏ` ⟹ `AMBIGUOUS`. Có thể để sau demo.

### M-2 — B5 tạo đường `VERIFIED` mới qua ghép cột (Minor, lý thuyết)

B5 đổi `contentTokens` dùng chung cho cả khe mô tả **và** khe giữa đơn giá↔thành tiền (`:415`). Từ 3 chữ thường giống mã tiền giữa hai cột nay
làm vỡ cặp ⟹ rơi về `amounts[0]` (`:419`). Probe `Plan 50.00 2 5.00 all 50.00` (AI `Plan`): base `AMBIGUOUS`, tip `VERIFIED`. Giá trị trong
probe không sai; chỉ sai khi tên chứa đúng chuỗi số thành tiền. Sửa 1 dòng: ở `firstLineMoney` dùng bộ lọc cũ cho khe đơn giá↔thành tiền
(`currencyOf(token,'') === null`), B5 chỉ áp cho khe mô tả. Test: probe trên giữ `AMBIGUOUS`; các ca B5 hiện có giữ nguyên.

### M-3 — cột thuế suất giữa hai cột tiền (Minor, lý thuyết, có từ base)

Probe `Storage 100 GB 1 100 10% 100` (AI `Storage`, 1/100/100) ⟹ `VERIFIED "Storage"` ở cả base lẫn tip (cặp bị `10%` chặn ⟹ `amounts[0]`
là số `100` trong tên ⟹ khe rỗng). Cần tên chứa đúng số thành tiền ⟹ hiếm. Backlog: khi không ghép được cặp và quantity của dòng in **sau**
vị trí `firstMoney` ⟹ coi như mô tả bị cắt.

### M-4 / M-5 — 4 lệch nhãn thuế

**BE dùng nhãn thuế để làm gì:** `invoice-prefill.policy.ts:174-195` chép `label` vào `rawLines` ⟹ `classifyTaxes`
(`invoice-tax-classification.policy.ts:15-25`) trả `PrefillTax.label` **chỉ để hiển thị**; mọi dòng thuế luôn `deductible:false`,
`basis:'SAFE_DEFAULT'`, `review:'CHECK'`. Nhãn **không** vào tính toán, đối chiếu hay quyết định khấu trừ. Tiền thuế/thuần lấy từ
`amount`/`taxTotal`/`total`.

| Ca                  | AI → BE ra     | Truth       | Loại                                                                                  | Đề xuất                                  |
| ------------------- | -------------- | ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| examplepdf-57       | `Tax (8.25%):` | `Tax`       | Chuẩn hóa sản phẩm hụt: regex `taxLabelOf` (`:394`) đòi hậu tố ở cuối chuỗi, `:` chặn | Bỏ `[:：;,]` cuối trước regex (cosmetic) |
| filedone-54         | `GST at`       | `GST`       | Cosmetic (chữ nối `at` in thật)                                                       | Sau khi cắt suất, bỏ `\s+(?:at           | @)$` và dấu câu cuối; hoặc chuẩn hóa ở scorer |
| fynepdf-17          | `VAT,`         | `VAT`       | Cosmetic                                                                              | như trên                                 |
| filedone-receipt-56 | `GST`          | `incl. GST` | **Mất nghĩa** "thuế đã gồm trong giá" (AI bỏ `incl.` bên trái)                        | Q3                                       |

Hậu quả nghiệp vụ của `incl.`: ở receipt-56 `subtotal` `NOT_VERBATIM` ⟹ net suy ra `total − tax = 380 − 18.10 = 361.90` (đúng cho thuế đã gồm);
tiền không sai. Rủi ro thật chỉ khi `subtotal` in đã gồm thuế (net bị cộng trùng thuế) — vấn đề của `subtotal`, không của nhãn, và dòng thuế
luôn `CHECK`. ⟹ Minor. Guard tùy chọn (B ở Q3): nhãn thuế có token nội dung đứng trước trên cùng dòng (`incl.`, `including`, `đã gồm`, `bao gồm`)
⟹ `label` `AMBIGUOUS`.

### D-1 — `Technical implementation … 1 pcs. 7% $300.00 $300.00` bị hạ

Khe sau mô tả còn `[1, pcs., 7%]`, bỏ quantity còn `pcs.` (không trong danh sách) + `7%` (cột thuế suất) ⟹ `AMBIGUOUS`. Đúng thiết kế hẹp của
B1, chiều an toàn. Q4.

### Nit

- N-1: `hasExtraDescriptionTokens` — `const rest = [...tokens]` trước `splice`.
- N-2: `numberPattern` — memo `Map<string, RegExp>` (nhớ `lastIndex` khi dùng cờ `g`: tạo regex mới từ `source` đã cache hoặc reset `lastIndex`).
- N-3: scorer — in `error.message` (không in dữ liệu) trong `catch`; cân nhắc cờ `--fail-on-wrong`.

---

## 4. Các mục kiểm không có lỗi

- **B1 (I-2) — luật an toàn:** thử phản ví dụ: cắt tên trước cụm đơn vị có token khác (`Microsoft 365 Business` vs in `… Standard Người dùng 10`),
  số lượng trùng số trong tên (`Visio Plan 2 2 …`, `Plan 10 Users 5 …`), hai cụm đơn vị, kỳ khác dòng/kỳ null, kỳ ghép từ mảnh (D-8) — đều
  `AMBIGUOUS`. Chỉ còn rủi ro Owner đã nhận (tên kết thúc bằng từ đơn vị) + M-1. Danh sách đóng 20 phrase, không có `hours/pro/plus/phone`.
- **B2 (M-1):** `removeAggregateTaxLine(taxLines, amounts.tax.value)` (`:463-477`) chỉ bỏ dòng `>0`, `×2 = tổng`, và `= taxTotal` khi có
  `taxTotal`; không có `taxTotal` giữ hành vi cũ (D-4). Chỉ hẹp lại ⟹ không tạo `VERIFIED` mới.
- **B3 (M-2):** lookahead `(?=(?:codes)(?![\p{L}\p{N}_])|(?![\w]|[.,]\d))` (`:202`) — số dính mã ISO vẫn là đúng con số đó (như `20 USD` có
  cách); ca âm `20USDX/20ABC/20kg/20usd5/20USDđ/20USD_extra` giữ `null`. Đổi kỳ vọng `['20','20USD',…]` là chủ đích prompt; đã kiểm bằng
  so tập dòng: đây là **dòng test duy nhất** của spec base không còn nguyên văn ở tip.
- **B4 (M-3):** `invoice-layout.policy.ts:217` bỏ `reason==='AMBIGUOUS'`, giữ `OCR` và `VERIFIED`; test cả `REQUEST` và `LICENSE_LOT`.
- **B5 (M-4):** chỉ bỏ mã viết HOA đứng riêng trên dòng gốc — tập token bị bỏ là tập con của base ⟹ khe mô tả chặt hơn. Ngoại lệ duy nhất
  là M-2 (do dùng chung cho ghép cột).
- **B6 (OTP):** `purchase-invoice-signing.service.ts:52-72` — `lock` ⟹ `NOT_FOUND/NOT_SUBMITTED/SAME_PERSON` ⟹ `enforceInvoiceRateLimits` (`:59`)
  ⟹ `consume` (`:60`) ⟹ `createAndNotifyChallenge`, trong `runner.run`; bucket, hằng số, `SIGNING_CODE_RATE_LIMITED`, `retryAfterSeconds`
  giữ nguyên; trùng mẫu R-3 `confirmation-challenge.service.ts:141-162`. `AccountRateLimiter` dùng `ThrottlerStorage` (không phải DB) ⟹ không
  rollback theo transaction — giống trước và giống R-3. Thứ tự lỗi đổi (hết quota + hóa đơn sai trạng thái ⟹ nay `NOT_SUBMITTED`) đã ghi log,
  không lộ thêm thông tin (các mã này vốn trả khi còn quota). FYI: khi hết quota, request vẫn khóa dòng hóa đơn + 1 query — chấp nhận như R-3.
- **Refactor `29b12f5a`:** đọc diff: `INVOICE_UNIT_PHRASES`, bộ lọc token, thân `hasExtraDescriptionTokens` chuyển nguyên văn; `quantityText`,
  `periodText`, `fold(sourceLine)` trong `firstLineMoney` tương đương biểu thức cũ. Không đổi hành vi.
- **Tách spec `284af832`:** tập dòng bị xóa ở `invoice-span-guards.policy.spec.ts` ⊂ tập dòng thêm ở `invoice-description-evidence.policy.spec.ts`
  (`comm` rỗng); phần thêm dư chỉ là import + fixture `parsed` giống hệt. Không nới assert.
- **Công cụ `scripts/dev/score-invoice-real.ts`:** chỉ import `mapInvoice/emptyInvoice` + schema, không có đường vào sản phẩm; `score-invoice-eval.ts`
  không có trong diff. Ô `uncertain`/không có đáp án không tính đúng; `blank` có `VERIFIED` ⟹ sai; OCR không tính downgrade — đúng prompt C1.
- **Merge:** `git merge-tree --write-tree origin/dev origin/fix/invoice-r2` ⟹ `339f9bd35…`, exit 0; dev đi thêm 131 file, không file nào thuộc
  `invoice-reading`, `purchase-invoice/signing`, `scripts/dev`, `scripts/README.md`. Không đổi OpenAPI.
- Commit không có attribution AI.

---

## 5. Câu cần Owner quyết

**Q1 — Guard vai trò cột tiền (C-1).**

- A: guard theo dòng (§3 C-1 A) — đóng cả 2 ô Critical thật + ca thành tiền trùng số TOTAL; ~25 dòng + 8 test; commit thêm vào `fix/invoice-r2` trước PR.
- B: guard tối thiểu (§3 C-1 B) — 4 dòng, đóng 2 ô thật, chưa đóng ca trùng số TOTAL.
- C: mở PR R2 như hiện tại, làm guard ở nhánh riêng sau.
- **Khuyến nghị A**, trong cùng nhánh (kèm I-1). Điều kiện chặn: gate 17 mẫu `downgradedCorrect` phải vẫn `[]`.

**Q2 — I-1 (đơn vị + kỳ in ở dòng khác).** A: sửa 1 dòng như §3 (đúng chữ "và/hoặc" của prompt). B: giữ chặt như hiện tại.
**Khuyến nghị A.**

**Q3 — Nhãn thuế.**

- A: nhãn là thông tin hiển thị (dòng thuế luôn `CHECK`, không vào tính toán) ⟹ sản phẩm chỉ bỏ dấu câu/`at` cuối (M-4); scorer so nhãn đã
  chuẩn hóa; `incl.` ghi là giới hạn đã biết.
- B: A + guard "có chữ đứng trước nhãn trên cùng dòng (`incl.`/`including`/`đã gồm`/`bao gồm`) ⟹ `label` `AMBIGUOUS`".
- **Khuyến nghị A cho demo** (không có hậu quả tiền); B vào backlog nếu muốn bộ đo đạt 0 `verifiedWrong` theo đúng chữ.

**Q4 — Hạ `… 1 pcs. 7% …` (D-1).** A: giữ (chiều an toàn), backlog. B: thêm `pcs`/`pc`/`ea` vào danh sách + cho một token `%` bằng suất thuế
của dòng. **Khuyến nghị A** (B mở rộng luật nhận diện ngay trước demo, lợi ích nhỏ).
