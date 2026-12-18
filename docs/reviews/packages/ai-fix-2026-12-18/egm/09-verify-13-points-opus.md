# Kiểm chứng 13 điểm review tĩnh Codex trên code (Opus, chỉ đọc) — 18/12/2026 — nguyên văn

## Kiểm chứng 13 phát hiện AI (Codex static review), chỉ đọc qua git object

Tôi đã đọc BE ở `origin/dev` = `d89923b08`. `git diff bddfa0aa1 origin/dev` trên `ai-assist`, `budgets`, `operating-parameters` ra rỗng, nên code AI giống SHA reviewer đã đọc. AI-module đọc ở `origin/main` = `587aa12`. Tôi không sửa tệp, không fetch và không chạy test hay đột biến. Mọi kết luận dưới đây đều từ đọc code.

Tóm lại: 10 phát hiện **Đúng**, 3 phát hiện **Đúng một phần** (7, 14, 15). Không phát hiện nào sai, nhưng 5 mục reviewer chấm "cao" tôi hạ xuống trung bình hoặc thấp, lý do ghi ở từng mục.

### Bảng tổng

| Mã  | Kết luận      | Mức ảnh hưởng (tôi đánh giá)                                   | Sửa ở đâu                                                                                                 | Mức test                             |
| --- | ------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 2   | Đúng          | Trung bình (cao khi `CEILING_AI_TRUSTED=ON`)                   | BE `ceiling-span.policy.ts` `verifyCeilingSpans`                                                          | unit                                 |
| 3   | Đúng          | Cao (cổng "0 dữ kiện bịa")                                     | BE `analysis-postcheck.policy.ts` `postCheck`, phần questions                                             | unit                                 |
| 4   | Đúng          | Trung bình                                                     | BE `analysis-postcheck.policy.ts` `correctedRelation`/`checkedRelation` + tăng `ANALYSIS_CONTEXT_VERSION` | unit                                 |
| 6   | Đúng          | Trung bình                                                     | BE `invoice-reading-run.service.ts` `invoiceLocale`                                                       | unit                                 |
| 7   | Đúng một phần | Trung bình (chỉ với tệp mang dấu mô phỏng, có trong seed demo) | BE ceiling pdf part + snapshot đối soát (thêm nguồn đọc)                                                  | unit + integration Postgres          |
| 8   | Đúng          | Trung bình (cửa sổ vài giây)                                   | BE `invoice-reading-run.service.ts` `call`                                                                | unit                                 |
| 9   | Đúng          | Trung bình                                                     | BE `ceiling-document-reading.service.ts` + `ceiling-form.service.ts` `recordPdfCheck`                     | integration Postgres                 |
| 11  | Đúng          | Cao (truy vết D17-D)                                           | BE `ceiling-document-reading.service.ts` `finish`/`admit` + sweep                                         | integration Postgres                 |
| 12  | Đúng          | Trung bình (cần tồn đọng hóa đơn liên tục)                     | BE `analysis-run.job.ts` `consume`                                                                        | unit                                 |
| 13  | Đúng          | Cao (mất khả năng đọc lại)                                     | AI `app_v2.py` route hóa đơn                                                                              | pytest (+ unit BE nếu đổi phân loại) |
| 14  | Đúng một phần | Trung bình                                                     | AI `pdf_text.py` `_read`/`extract_pdf_text`                                                               | pytest                               |
| 15  | Đúng một phần | Thấp–trung bình, cần đo thật                                   | AI `modal_app.py` / `pdf_worker.py`                                                                       | đo tải trên Modal                    |
| 16  | Đúng          | Thấp (chỉ khi bản AI triển khai lệch hợp đồng)                 | BE `ai-contract-v2.types.ts`                                                                              | unit                                 |

**Chỗ sửa chung:**

- 3 và 4 cùng ở `postCheck`, chung một lần tăng `ANALYSIS_CONTEXT_VERSION`.
- 6 và 8 cùng ở `InvoiceReadingRunService.call`.
- 9 và 11 cùng ở `CeilingDocumentReadingService.runReading`/`finish`. Nên sửa 2 cùng đợt vì cũng chạm luồng kiểm Trần.
- 7 chạm cả lane Trần (9/11) lẫn snapshot đối soát.
- 13, 14, 15 cùng ở AI-module `pdf_isolated`/`pdf_text`/`pdf_worker`. 16 là phía BE của 14.

---

### 2. Năm và ngày ký xác minh nhầm — **Đúng**

`ceiling-span.policy.ts:73-82`:

```ts
function verifyField<T>(span, sourceText, parser) {
  if (!span) return { value: null, status: 'NOT_FOUND' };
  if (!sourceText.includes(span.text)) return { value: null, status: 'NEEDS_CHECK' };
  const parsed = parser(span.text);
  return parsed === null ? {..., 'NEEDS_CHECK'} : { value: parsed, status: 'VERIFIED' };
```

`year` dùng `parseCeilingYear` (`:21-24`, chỉ khớp `^20xx$`). `signedOn` dùng `parseCeilingSignedOn` (`:57-69`). Cả hai chỉ kiểm "là chuỗi con" và "đúng định dạng".

- **Tái hiện:** văn bản có "…ngày 15/01/2026 … giao trần năm 2027 … theo công văn ngày 21/12/2025". Model trả `year:"2026"` (chuỗi con của `15/01/2026`) và `signedOn:"21/12/2025"` ⟹ cả hai đều `VERIFIED`.
- **Mức thực tế:** `CEILING_AI_TRUSTED` mặc định `OFF` (`parameter-definitions.policy.ts:396`). Khi đó `pdfWarnings` (`budgets/cycle/ceiling-document.policy.ts:43`) luôn trả `CEILING_NEEDS_CHECK`, nên lỗi lúc này chỉ là nhãn `VERIFIED` sai trên ô. Bật `ON` thì sinh thêm `CEILING_YEAR_MISMATCH` giả.
- Comment `:163-166` đã chấp nhận giới hạn "AI chọn sai cụm" cho số tiền, nhưng không nói gì về năm và ngày ký.
- **Sửa nhỏ nhất:** trong `verifyCeilingSpans`:
  - `year` chỉ `VERIFIED` khi có ít nhất 1 lần năm đó xuất hiện mà không nằm trong một cụm ngày (`d/m/yyyy` hoặc `ngày … tháng … năm yyyy`). Nếu không thì `NEEDS_CHECK`.
  - `signedOn` hạ `NEEDS_CHECK` khi văn bản có hơn 1 ngày khác nhau, trừ khi span đứng ngay sau mẫu địa danh kiểu `<…>, ngày`.
- **Test:** unit, gồm đúng ví dụ của reviewer và ví dụ 1–2 trong prompt (vẫn phải `VERIFIED`).

### 3. Câu hỏi AI mang dữ kiện bịa lên thẻ — **Đúng**

`analysis-postcheck.policy.ts:72-84`: `allowedQuestion` chỉ kiểm ≤200 ký tự, kết thúc bằng `?`, không có chữ số, URL, từ duyệt hay từ "chắc chắn". Không kiểm nội dung so với finding.

`decision-analysis.service.ts:121`:

```ts
return { findingCode: entry.findingCode, text: suggestion?.text ?? entry.text, byModel: Boolean(suggestion) };
```

Thẻ dùng nguyên văn câu của model thay câu mẫu (có cờ `byModel`, nhưng nội dung vẫn tự do).

- **Tái hiện:** khe `DUP_HELD_UNUSED`, model trả "Vì sao phòng đã hủy gói đang dùng?". Câu này qua mọi bộ lọc và lên thẻ dù dữ kiện chỉ nói gói chưa được dùng.
- **Sửa nhỏ nhất, đúng nghiệp vụ:** BE bỏ câu hỏi của model, luôn dùng câu mẫu theo `findingCode` (đã có sẵn ở `entry.text`). Cụ thể, trong `postCheck` trả `questions: {}` hoặc không đọc `parsed.questions`.
  - Khóa `questions` trong schema vẫn giữ nên không đổi hợp đồng. AI-module có thể bỏ mục 4 của prompt sau (tăng `ara-prompt-v3`).
  - Phương án khác (để model chọn 1 trong N câu mẫu) phức tạp hơn và cần Owner chọn.
- **Test:** unit. Câu của reviewer phải không lên thẻ, `byModel=false`.

### 4. Căn cứ trong `replyNote` bị loại — **Đúng**

Prompt AI `access_request_analysis_v2.py:31-37` cho phép quote lấy từ "reason hoặc replyNote". BE có gửi `replyNote` (`analysis-context.policy.ts:65`), nhưng hậu kiểm chỉ dùng reason:

- `analysis-postcheck.policy.ts:201`: `const reasons = new Map(context.requests.map((item) => [item.ref, item.reason]));`
- `:97`: `if (quote !== null && !isSubstring(quote, reason)) return null;` ⟹ quan hệ bị bỏ hẳn (không lưu ở `analysis-readings.policy.ts:47`).
- `:93`: nâng `SILENT`→`CONSISTENT` qua `affirmedToolQuote(reason, …)` cũng chỉ nhìn reason.

Chỉ cần một ô khác còn dữ liệu là `usable` (`analysis-run.job.ts:216`) ⟹ `COMPLETED`.

- **Tái hiện:** reason "Cần làm báo cáo quý", replyNote "Tôi đã dùng Figma của phòng nhưng thiếu X". Model trả `CONSISTENT` với quote lấy từ replyNote ⟹ quan hệ mất. Thẻ không có căn cứ mới nhất dù invocation `COMPLETED`.
- **Sửa nhỏ nhất:** cho `checkedRelation`/`correctedRelation` nhận `{reason, replyNote}`.
  - Quote hợp lệ khi `isSubstring` với reason **hoặc** với replyNote, kiểm riêng từng nguồn, không nối hai chuỗi.
  - `quotesTool` chạy trên đúng nguồn đã khớp.
  - Giữ `readings` chỉ dựa trên reason.
  - Tăng `ANALYSIS_CONTEXT_VERSION` → `v6`.
- **Test:** unit cho `postCheck`.

### 6. Lượt gọi `en` loại số tiền EUR viết kiểu `1.234,56` — **Đúng**

`invoice-reading-run.service.ts:44-49`:

```ts
if (EN_THOUSANDS.test(parsed.sourceText) && !VI_THOUSANDS.test(parsed.sourceText)) return 'en';
const currency = spanToValue(parsed.header.currency, 'currency', 'vi', parsed.sourceText);
return currency.status === 'VERIFIED' && currency.value !== 'VND' ? 'en' : 'vi';
```

Với "1.234,56 EUR": `EN_THOUSANDS` không khớp, `VI_THOUSANDS` khớp, nhưng nhánh 1 cần đủ cả hai điều kiện. Kết quả rơi sang nhánh tiền tệ ⟹ chọn `'en'`.

Lượt 2 (`:262`) dùng grammar `en` (AI `schema_v2.py:73`) và prompt v4 `:26` ("số viết khác kiểu locale thì null") ⟹ các ô tiền thành `null`. `completedReading(confirmed ?? first, …)` (`:264`) bỏ lượt 1 (đã đọc đúng). `invoiceLocale(confirmed)` vẫn ra `'en'` nên `COMPLETED`.

- **Sửa nhỏ nhất:** trong `invoiceLocale`, nếu `VI_THOUSANDS` khớp và `EN_THOUSANDS` không khớp ⟹ `'vi'` bất kể tiền tệ. Chỉ khi không thấy kiểu nhóm nghìn nào mới xét đến tiền tệ.
- **Test:** unit cho `invoiceLocale` và `call`, gồm EUR `1.234,56`, USD `1,234.56` và USD `99.00`.

### 7. Kết quả mô phỏng mất nhãn — **Đúng một phần**

- Pdf part `ceiling-document-check.json.ts:22-31` (strictObject) không có trường nguồn hay `providerMode`.
- Snapshot đối soát `requests-invoice-reconciliation.types.ts:22-25` cũng không có.
- `invoice-reconciliation.service.ts:54-60`: ở chế độ `SIMULATED` lấy cả bản đọc `SIMULATED` vào `evaluate`, và `snapshotOf` (`:35-40`) đóng băng snapshot đó lúc xác nhận.

**Phần reviewer nói quá:** bộ mô phỏng chỉ ra số khi tệp mang dấu `%SIM_CEILING`/`withSimInvoiceMarker` (`ai-service-simulated.policy.ts:132-161`, `:82-111`). PDF thật ở chế độ `SIMULATED` cho Trần ra toàn `NOT_FOUND`, cho hóa đơn ra rỗng, nên không phát sinh "số mẫu". Nhưng seed demo có dấu này (`src/cli/seed/steps/pdf-builders.ts:206`, README seed v5: các hóa đơn `CONFIRMED` có bản chụp đối soát) ⟹ snapshot demo chứa số mô phỏng mà không có nhãn.

- **Sửa nhỏ nhất:**
  - Thêm `providerMode` vào pdf part. `pdfWarnings` coi `SIMULATED` như chưa tin cậy (luôn `CEILING_NEEDS_CHECK`).
  - Thêm `fileSource: 'MODEL'|'SIMULATED'|null` vào snapshot đối soát.
  - Đây là đổi shape JSON trả ra API, thuộc vùng hợp đồng API ⟹ cần Owner duyệt.
- **Test:** unit cho policy, integration Postgres cho cột JSON.

### 8. Tắt AI giữa hai lượt đọc vẫn gọi lượt 2 — **Đúng**

`invoice-reading-run.service.ts:192`: `const mode = await this.mode();` chỉ chạy trước khi chuẩn bị nguồn. Từ `:259` đến `:262` (lượt `vi` rồi `en`) không đọc lại công tắc.

- **Tái hiện:** hóa đơn USD. Super Admin tắt `AI_ENABLED` khi lượt 1 đang chạy ⟹ lượt 2 vẫn gửi chứng từ đi.
- **Mức:** reviewer chấm "cao", tôi hạ xuống trung bình vì cửa sổ chỉ dài bằng một lượt gọi. Chứng từ đã gửi ở lượt 1 rồi.
- **Sửa nhỏ nhất:** trước lượt `en`, gọi lại `this.mode()`. Khác `row.providerMode` ⟹ trả `failure('AI.SOURCE_STALE')`, không gọi lượt 2.
- **Test:** unit (mock tham số đổi giữa hai lượt).

### 9. Lượt kiểm Trần cũ ghi đè lượt mới — **Đúng**

- `ceiling-document-reading.service.ts:107-113`: `checkedAt: new Date().toISOString()` lấy lúc nhận kết quả, và luôn ghi part kể cả khi `parseStatus` lỗi (`parsed=null` ⟹ toàn `NOT_FOUND`).
- `ceiling-form.service.ts:104-109`: khóa kỳ `FOR UPDATE`, chỉ so `current?.id !== attachmentId`, rồi `setCeilingDocumentPart` ghi đè. Không so thời điểm bắt đầu.

- **Tái hiện:** A bắt đầu, B bắt đầu, B lưu kết quả đủ trường, A trả muộn `INVALID_JSON` ⟹ A ghi đè B bằng `NOT_FOUND`.
- **Sửa nhỏ nhất:**
  - Lấy `checkedAt` = thời điểm `admit` (bắt đầu).
  - `recordPdfCheck` bỏ qua khi part hiện có cùng `attachmentId` và `checkedAt` mới hơn. Trả kết quả đang lưu, invocation vẫn finish.
- **Test:** integration Postgres (khóa + cột JSON) và unit cho phép so.

### 11. Invocation Trần mất nội dung và có thể treo `RUNNING` — **Đúng**

- `ceiling-document-reading.service.ts:136-160`: `buildOutcome` dựng `content`.
- `finish` (`:234-256`) chỉ gọi `invocations.finish` và `audit`, không gọi `history.recordAnswered`. `invocation.repo.ts:155` ghi rõ "The content is the history store's".
- `git grep recordAnswered` trên `src` (không tính spec) chỉ thấy lời gọi ở `analysis-invocation.service.ts:104`. Super Admin đọc lại chỉ thấy context (`invocation-content.repo.ts:21-29`).
- **Treo `RUNNING`:** `admit` (`:203-232`) và `finish` là hai transaction tách rời. Sweep chỉ chạy theo bảng việc (`analysis-invocation.service.ts:134-151`, `invoice-reading-invocation.service.ts:143-160`). Purge bỏ qua `PENDING`/`RUNNING` (`invocation-content.repo.ts:9`). Tiến trình chết ở bất kỳ điểm nào sau `admit` (không chỉ sau khi ghi pdf như reviewer nói) ⟹ `RUNNING` vĩnh viễn, content không bao giờ bị purge.
- **Sửa nhỏ nhất:**
  - Trong `finish`: khi `outcome.content` khác null và `invocations.finish` trả true ⟹ gọi `history.recordAnswered` trong cùng tx.
  - Thêm sweep theo feature `CEILING_DOCUMENT_READING`: `RUNNING` có `startedAt` quá ngưỡng (vd. 150 s, `AI_JOB_TIMING`) ⟹ `expire`. `invocation.repo.ts:127` đã có `stuckOf`/`stuckSince`, hiện chưa ai gọi.
- **Test:** integration Postgres.
- **Ghi chú thêm (chưa phải kết luận lỗi):** luồng hóa đơn cũng không gọi `recordAnswered` (`invoice-reading-run.service.ts:108` `content: null`). Có thể là chủ ý thiết kế, cần đối chiếu SPEC.

### 12. Phân tích kẹt `PENDING` khi tồn đọng hóa đơn — **Đúng**

`analysis-run.job.ts:127`:

```ts
if (await this.invoices?.runOnce(this.stop.signal, this.breaker)) return true;
const row = await this.work.claimNext();
```

Hóa đơn luôn được ưu tiên. `ai-job-queue.repo.ts:66-69`: chỉ hết hạn `PENDING` khi không bảng nào có `started_at` trong 150 s gần nhất ⟹ khi hóa đơn chạy liên tục, phân tích vừa không được claim vừa không hết hạn.

- **Mức:** chỉ kẹt trong lúc tồn đọng hóa đơn kéo dài, hết tồn đọng thì chạy tiếp. Không phải "vô thời hạn" tuyệt đối.
- **Sửa nhỏ nhất:** trong `consume`, luân phiên (một cờ `preferAnalysis` đảo mỗi lượt), hoặc claim phân tích trước khi `PENDING` cũ nhất quá N giây.
- **Test:** unit cho `consume`.

### 13. Hết chỗ worker PDF ⟹ `NOT_READABLE` vĩnh viễn — **Đúng**

- AI `pdf_isolated.py:84-89`: `timeout_error = errors.busy if busy_is_unavailable else errors.document_unreadable`. Chờ semaphore (2 slot, `:25`) quá hạn ⟹ lỗi.
- Route hóa đơn `app_v2.py:158-160` không truyền `busy_is_unavailable`, còn route Trần thì có (`:199`). Hạn `INVOICE_READ_TIMEOUT_S = 20.0` (`app_v2.py:62`) tính chung cả thời gian chờ slot lẫn thời gian xử lý.
- BE `invoice-reading-run.service.ts:114` ⟹ `NOT_READABLE`. Index unique `20261215000100…/migration.sql:96-98` giữ `NOT_READABLE`, không migration nào sửa sau. `invoice-reading.service.ts:104` trả lại bản `NOT_READABLE` cho cùng `documentId` + chế độ.
- **Mức:** gửi lại bằng upload mới (`documentId` mới) thì vẫn đọc được. Lỗi chỉ ở luồng đọc lại cùng tài liệu.
- **Sửa nhỏ nhất:** AI-module route hóa đơn truyền `busy_is_unavailable=True` ⟹ 503 BUSY ⟹ BE `AI.PROVIDER_UNAVAILABLE` (`FAILED`, thử lại attempt 2, không giữ chỗ trong index).
- **Test:** pytest (giả lập 2 slot bận), unit BE xác nhận phân loại.

### 14. PDF lai bỏ OCR toàn bộ — **Đúng một phần**

- AI `pdf_text.py:73-77`: ghép chữ mọi trang. `bounded_invoice_text` (`:57-60`) chỉ trả `None` khi **toàn bộ** chữ rỗng.
- `pdf_worker.py:37-41`: chỉ OCR khi kết quả là `None`. Vì vậy trang ảnh (trang 2) bị bỏ, `textSource=PDF_TEXT`.
- BE `invoice-span.policy.ts:473-474`: hạ xuống `NEEDS_CHECK` chỉ khi `textSource === 'OCR'`.

**Phần đúng:** trang chỉ có ảnh bị bỏ âm thầm, và số trên lớp chữ trang 1 có thể được `VERIFIED`.

**Phần nói quá:** `VERIFIED` ở đây chỉ chứng minh "span có trong văn bản", đây là giới hạn thiết kế chung (AI chọn sai cụm). Model cũng không thể thấy số trên trang ảnh.

- **Sửa nhỏ nhất:** trong `_read`, nếu có trang nào `extract_text()` rỗng và `allow_ocr` ⟹ trả `None` để worker OCR cả tài liệu. Khi đó `textSource=OCR` ⟹ BE tự hạ `NEEDS_CHECK`, không cần sửa BE.
- **Test:** pytest với PDF 2 trang (1 trang chữ, 1 trang ảnh).

### 15. Hạn mức bộ nhớ worker vượt ngân sách front — **Đúng một phần**

- `modal_app.py:235-236` `cpu=0.5, memory=1024`; `@modal.concurrent(max_inputs=8)`.
- `pdf_isolated.py:25` 2 worker; `pdf_worker.py:13,22` `RLIMIT_AS` 1 GiB cho mỗi worker. Cộng lại đúng là vượt 1024.
- **Phần nói quá:**
  - `RLIMIT_AS` giới hạn không gian địa chỉ ảo, không phải RSS.
  - Theo hiểu biết của tôi về Modal, `memory=<int>` là mức yêu cầu tối thiểu, không phải giới hạn cứng (giới hạn cứng phải khai `(request, limit)`). Tôi chưa kiểm lại tài liệu Modal trong lượt này.
  - Rủi ro OOM có, nhưng không tự động xảy ra.
- **Sửa nhỏ nhất:** nâng `memory` front lên 2048, hoặc hạ `ADDRESS_SPACE_BYTES` xuống mức đo được (vd. 512 MiB). Sau đó đo RSS đỉnh với 2 PDF scan nặng cùng lúc trên Modal thật.
- **Test:** đo tải thật, không có unit phù hợp.

### 16. BE chấp nhận `inv-schema-v2` thiếu `textSource` — **Đúng**

- AI `contract_v2.py:305-307` yêu cầu `textSource` (`InvoiceResponse` kế thừa ở `:316`).
- BE `ai-contract-v2.types.ts:205`: `textSource: invoiceTextSourceSchema.optional()` ở nhánh `inv-schema-v2`.
- `invoice-reading-run.service.ts:69` chỉ ép `OCR` cho ảnh; `:79` mặc định là `'PDF_TEXT'`.
- **Mức:** reviewer chấm "cao", tôi hạ xuống thấp vì chỉ xảy ra khi bản AI triển khai lệch hợp đồng (cả hai repo đều của nhóm).
- **Sửa nhỏ nhất:** bỏ `.optional()` ở nhánh `inv-schema-v2`, giữ optional cho `inv-schema-v1` (bản cũ). Kiểm thêm bộ mô phỏng: `ai-service-simulated.policy.ts:124` đã luôn đặt `textSource`, nên không vỡ.
- **Test:** unit cho schema.

---

### A. Hậu kiểm `vendorInvoiceNumber` và `lines[].description`

Tệp `invoice-reading/invoice-span.policy.ts`, hàm `mapInvoice` (`:467-524`).

**`vendorInvoiceNumber`** (`:508`): `read(header.vendorInvoiceNumber, 'text')` ⟹ `spanToValue` (`:190-215`) với kind `text` chỉ kiểm chuỗi con (`:211`), sau đó trả nguyên giá trị (`parse` `:175-176`). Hiện không có luật nào về nội dung.

- **Chỗ thêm luật:** một hàm `invoiceNumberField(field)` bọc ở `:508`. Nếu `VERIFIED` mà không có `\p{N}`, hoặc khớp mẫu dòng tiêu đề chứng từ (vd. `^(hóa đơn|hoá đơn|invoice|receipt|số hóa đơn|invoice no\.?)…$` sau `fold`/`stripMarks`) ⟹ `checkOf('AMBIGUOUS', value)`.

**`lines[].description`** (`:488`) cũng chỉ qua `read(...,'text')`. Hậu kiểm hiện có nằm trong `applyLineEvidence` (`:428-449`): `truncatedDescription` (`:409-426`) chỉ bắt mô tả bị **cắt ngắn**, không bắt mô tả **chứa thừa** ô số.

- **Chỗ thêm luật:** trong vòng lặp của `applyLineEvidence`, ngay sau `:439-441`. Nếu `description` chứa, như token riêng ở cuối, đúng text của `quantity`/`unitPrice`/`amount` của dòng đó (dùng `numberPattern` từ `invoice-money-role.policy.ts`) ⟹ `checkOf('AMBIGUOUS', value)`.
- Cần tránh bắt nhầm tên có số như "Microsoft 365" bằng cách chỉ so với span số của chính dòng đó.
- Dùng lại reason `AMBIGUOUS` sẵn có. Thêm reason mới vào `fieldReasonSchema` (`:15-24`) là đổi hợp đồng API.

### B. Hậu kiểm `relations` (`decision-analysis-model/analysis-postcheck.policy.ts`)

- **Quote tìm ở đâu:** chỉ trong `reason`. Nguồn ở `:201` (`reasons = item.reason`), truyền vào `checkedRelation` ở `:218`, kiểm ở `correctedRelation` `:97` (`isSubstring`) và `:99` (`quotesTool`). Nhánh nâng `SILENT` cũng chỉ dùng reason (`:93`). `replyNote` không được dùng ở đâu trong hậu kiểm.
- **Chặn quote trùng `fact.label`:** không có phép so nào. Việc chép label chỉ bị chặn gián tiếp vì quote phải là chuỗi con của reason. Ngoài ra `quotesTool` (`analysis-tool-names.policy.ts:48-79`) buộc quote phải chứa tên công cụ làm mốc.
- **Khi vi phạm:**
  - Quote không có trong reason ⟹ `return null` ⟹ **bỏ hẳn quan hệ**: không có khóa trong `relations`, `toStoredReadings` không lưu (`analysis-readings.policy.ts:47`).
  - Quote có trong reason nhưng không chứa tên công cụ ⟹ **hạ xuống `SILENT`** (`:99`).
  - `CONSISTENT` lặp lại tên app đang xin ⟹ `SILENT` (`:181-182`).
- **Chỗ thêm luật:** `correctedRelation` (`:86-100`), nhận thêm `replyNote` và `factLabel`. Thứ tự áp dụng:
  1. Chỉ giữ `CONSISTENT`/`CONTRADICTS` khi `isSubstring(quote, reason) || isSubstring(quote, replyNote)`, và `quotesTool` chạy trên đúng nguồn đã khớp.
  2. Nếu `normalizedToolName(quote) === normalizedToolName(fact.label)`, hoặc bằng label sau khi bỏ tiền tố "Đang giữ"/"Currently holds" ⟹ `SILENT`.
  3. Mọi vi phạm trả `{ relation: 'SILENT', quote: null }` thay cho `null`, để đúng ý "vi phạm ⟹ SILENT".
- Truyền `replyNote` ở `:211-221` (thêm map `replyNotes`).
- Tăng `ANALYSIS_CONTEXT_VERSION` (`analysis-context.policy.ts:12`) → `analysis-context-v6` để thẻ cũ được tính lại.
- Sửa này giải luôn phát hiện 4.

### C. Prompt version

| Tính năng         | Module prompt (AI `origin/main`)                                                                              | `PROMPT_VERSION`    | Schema                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------- |
| Phân tích Request | `prompts/access_request_analysis_v2.py:9`                                                                     | `ara-prompt-v2`     | `ara-schema-v1` (`contract_v2.py:30`)  |
| Đọc hóa đơn       | `prompts/invoice_extraction_v4.py:7` (được import ở `app_v2.py:43`; v1 và v3 còn trong repo nhưng không dùng) | `inv-prompt-v4`     | `inv-schema-v2` (`contract_v2.py:31`)  |
| Đọc văn bản Trần  | `prompts/ceiling_prompt.py:7`                                                                                 | `ceiling-prompt-v1` | `ceil-schema-v1` (`contract_v2.py:32`) |

**BE ghi nhận ở đâu:** lấy từ `response.promptVersion` tại `analysis-run.job.ts:226`, `invoice-reading-run.service.ts:101`, `ceiling-document-reading.service.ts:147` ⟹ `metadata` ⟹ `AiInvocationRepo.finish` (`invocation.repo.ts:156-165`, `metadataColumns` `:37-42`) ⟹ cột `ai_invocations.prompt_version` (migration `20261104100000_ai_assist_invocations/migration.sql:23`). Bộ mô phỏng ghi `simulated-v2` (`ai-service-simulated.policy.ts:170`).

**Lưu ý:** fingerprint phân tích ở BE dựa trên `ANALYSIS_CONTEXT_VERSION`, không dựa trên prompt version. Đổi prompt AI không tự làm thẻ cũ bị tính lại, nên khi đổi prompt phải tăng cả hằng số này.

---

### Đã đọc / chưa đọc

**Đã đọc (git object, đúng SHA):**

- BE `ceiling-span.policy.ts`, `ceiling-document-reading.service.ts` (toàn bộ).
- BE `budgets/cycle/ceiling-document.policy.ts`, `ceiling-document-check.json.ts`, `ceiling-form.service.ts:60-130`, `parameter-definitions.policy.ts:340-400`.
- BE `analysis-postcheck.policy.ts`, `analysis-context.policy.ts`, `analysis-tool-names.policy.ts`, `analysis-readings.policy.ts:1-80` (toàn bộ hoặc phần liên quan).
- BE `analysis-run.job.ts:60-260`, `analysis-invocation.service.ts:120-151`, `decision-analysis.service.ts:80-140`.
- BE `ai-job-queue.repo.ts`, `ai-job-queue.types.ts`, `invocation.repo.ts:15-60,100-202`, `invocation-content.repo.ts`, `invocation-history-store.types.ts`.
- BE `invoice-reading-run.service.ts` (toàn bộ), `invoice-reading-invocation.service.ts:1-178`, `invoice-reading.service.ts:60-150`, `invoice-span.policy.ts` (toàn bộ).
- BE `invoice-reconciliation.service.ts`, `requests-invoice-reconciliation.types.ts`, `invoice-reading.repo.ts` (`findLive`, `completedByDocumentIds`), `ai-service-simulated.policy.ts:60-175`, `ai-contract-v2.types.ts:170-230`.
- BE migration `20261215000100…:80-100`.
- AI: `ceiling_prompt.py`, `access_request_analysis_v2.py`, `invoice_extraction_v4.py:1-80`, `schema_v2.py:40-128`, `pdf_isolated.py`, `pdf_text.py`, `pdf_worker.py`, `app_v2.py:120-219`, `contract_v2.py:295-320`, `modal_app.py:200-250`.

**Chưa đọc hoặc chưa kiểm:**

- Test, spec, fixture và eval của cả hai repo.
- `invoice-money-role.policy.ts`, `invoice-prefill.policy.ts`, `analysis-tool-assertion.policy.ts`, `provider-breaker.policy.ts`, `invoice_ocr.py` (chỉ grep vài dòng).
- FE, và tài liệu Modal về ngữ nghĩa `memory` (mục 15 dựa trên hiểu biết, chưa kiểm).
- SPEC/QĐ để xác nhận việc hóa đơn không lưu content là chủ ý hay sót.
- Không chạy test hay đột biến. Mọi kịch bản tái hiện ở trên là suy từ code, chưa chạy thật.
