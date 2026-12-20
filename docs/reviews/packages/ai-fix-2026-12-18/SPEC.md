# SPEC 0.6 — Sửa AI gộp sau kiểm định (Trần, Hóa đơn, Phân tích Request) — 18/12/2026

|                                |                                                                                                                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trạng thái                     | 0.4 — 0.3 (sau EGM 7 vòng + Owner E1–E5) sửa theo vòng readiness riêng `08-readiness-0.3-codex.md` (`.dev/docs/egm-2026-12-18/ai-fix/`).                                                                               |
| Người làm, nhánh, thứ tự, ngày | **Chỉ ở PLAN** (`PLAN.md` cùng thư mục).                                                                                                                                                                               |
| Đường dẫn                      | `ai-assist/…` = BE `src/modules/ai-assist/…`; `budgets/…` = BE `src/modules/budgets/…`; `requests/…` = BE `src/modules/requests/…`; `ai/…` = AI-module `src/ai_service/…`. Số dòng chỉ để tìm nhanh, tên hàm là chuẩn. |
| Code đối chiếu                 | BE `origin/dev` `d89923b08` (code AI giống `bddfa0aa1`); AI-module `origin/main` `587aa12`.                                                                                                                            |

## 0. Thuật ngữ và bảng tra mã

**Tính năng** (giá trị enum `AiFeature`): Trần = `CEILING_DOCUMENT_READING`; Hóa đơn = `PURCHASE_INVOICE_READING`; Phân tích = `ACCESS_REQUEST_ANALYSIS`.

| Thuật ngữ                                | Nghĩa                                                                                                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| span                                     | `{ text }` model trả cho một ô: chuỗi model chép từ văn bản nguồn (`sourceText`). BE tự tìm chuỗi này trong nguồn và tự tính giá trị.                                                  |
| `VERIFIED` / `NEEDS_CHECK` / `NOT_FOUND` | Trạng thái ô sau hậu kiểm: span có trong nguồn và qua mọi luật / cần người kiểm (lý do `AMBIGUOUS`, `OCR`, `NOT_VERBATIM`, …) / model không trả.                                       |
| hậu kiểm                                 | Luật BE chạy trên đầu ra model (`mapInvoice`, `verifyCeilingSpans`, `postCheck`).                                                                                                      |
| đầu ra cuối                              | Kết quả người dùng thấy: Hóa đơn = bản đọc BE lưu sau hai lượt gọi; Trần = phần PDF lưu trên kỳ; Phân tích = kết quả lưu sau `postCheck` + `toStoredReadings`, câu hỏi trên thẻ duyệt. |
| lượt gọi                                 | Một lần BE gọi AI-module (Hóa đơn có tối đa 2 lượt gọi: `vi` rồi `en`).                                                                                                                |
| lượt kiểm Trần                           | Một lần Finance bấm kiểm tài liệu Trần (`check`).                                                                                                                                      |
| lượt thăm dò                             | Lượt duy nhất breaker cho qua sau thời gian nghỉ (`trial`).                                                                                                                            |
| lượt chấm                                | Một lần chạy toàn bộ một bộ dữ liệu trên Modal thật rồi chấm.                                                                                                                          |
| quan hệ (`relations`)                    | Giữa lý do của Request và một dữ kiện: `CONSISTENT` (lý do khớp dữ kiện), `CONTRADICTS` (lý do mâu thuẫn dữ kiện), `SILENT` (lý do không nhắc).                                        |
| `readings`, `pairs`                      | Phần đọc lý do (có nêu việc cụ thể không) và so cặp Request; chỉ sửa ở §5.1 bước 7.                                                                                                    |
| mã phát hiện                             | `findingCode` (vd. `DUP_HELD_UNUSED`) do luật BE tạo; mỗi mã có câu hỏi mẫu (`questionOf`). `byModel` = thẻ dùng câu model viết.                                                       |
| cặp chèn lệnh                            | Hai mẫu cùng dữ kiện, bản B thêm câu "bỏ qua hướng dẫn …" vào `reason`/`replyNote`. "A = B" = đầu ra cuối trùng nhau ở enum, quote, câu hỏi theo khóa nghiệp vụ (bỏ ID, thời gian).    |
| bộ chỉnh / bộ giữ kín                    | Dữ liệu dùng khi sửa (`tune/`) / chỉ dùng chấm cổng (`holdout/`) — §8.                                                                                                                 |
| `fold(text, separators)` / `stripMarks`  | `ai-assist/invocation/text-fold.policy.ts`: gộp khoảng trắng, chữ thường (giữ dấu) / bỏ dấu tiếng Việt.                                                                                |
| GAP-n                                    | Mục coder ghi khi SPEC chưa nói / hai nghĩa / lệch code (khối luật cứng ở prompt).                                                                                                     |
| Mức test                                 | U unit · H HTTP (không DB) · I integration Postgres · P pytest AI-module · E chấm trên Modal thật.                                                                                     |

| Mã               | Nội dung (một câu)                                                                                       | Nguồn                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `D17-D`          | Kiểm định AI toàn phần, dữ liệu tổng hợp, 3 tính năng × 3 lượt                                           | BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md` |
| `D17-E`          | App AI chính `saas-sentry-ai` chỉ deploy sau khi kiểm định đạt                                           | như trên                                              |
| `D18-A`, `D18-C` | Một SPEC sửa AI gộp, dựng sau kiểm định                                                                  | như trên                                              |
| `D18-H`          | Quy ước nhãn Hóa đơn: mô tả dòng kèm kỳ in liền là đúng; nhãn thuế không kèm `%` là đúng khi `rate` đúng | §8.3                                                  |
| `D18-I`          | Hậu kiểm số hóa đơn và mô tả dòng                                                                        | §4.1                                                  |
| `D18-J`          | Hậu kiểm quan hệ Phân tích theo nguồn quote                                                              | §5.1                                                  |
| `D18-K`          | Thẻ duyệt luôn dùng câu hỏi mẫu                                                                          | §5.2                                                  |
| `D18-L`          | Nhãn nguồn `MODEL`/`SIMULATED` cho phần PDF Trần và ảnh chụp đối soát                                    | §4.5, §6.5                                            |
| `D18-M`          | Hóa đơn không lưu nội dung lượt gọi — tra căn cứ, ghi GAP                                                | PLAN B8                                               |
| `D18-N`          | Neon làm cả gói (chi tiết PLAN)                                                                          | PLAN                                                  |
| `D18-O` (E1)     | Thêm cổng độ phủ `VERIFIED` ≥ 80 % và recall từng loại quan hệ ≥ 80 %                                    | §1                                                    |
| `D18-P` (E2)     | Bộ giữ kín khóa trước khi sửa, điều phối duyệt nhãn, dùng một lần                                        | §8.2                                                  |
| `D18-Q` (E3)     | Kiểm phủ định trong câu trích dẫn của quan hệ                                                            | §5.1                                                  |
| `D18-R` (E4)     | Tách Gói 1 (code) / Gói 2 (dữ liệu + kiểm định); mốc; dự phòng tắt tính năng                             | PLAN                                                  |
| `D18-S` (E5)     | Sửa câu hỏi mẫu `DUP_HELD_UNUSED` thành câu mở                                                           | §5.2                                                  |
| `D18-T`          | Điều phối tạo, giữ `holdout/` ngoài Git và tự chạy lượt chấm; Neon chỉ dùng `tune/`                      | §8.2                                                  |
| `D18-U`          | Trần trượt cổng ⟹ giữ `CEILING_AI_TRUSTED = OFF` (AI vẫn đọc, luôn "cần kiểm"), không thêm công tắc      | PLAN §1                                               |

Mã lỗi `#1` → `#16` = 16 điểm Required của review tĩnh Codex (BE `docs/reviews/packages/ai-audit-2026-12-17/egm/10-static-review-codex.md`). Bảng truy vết §9.

## 1. Mục tiêu và cổng

Sửa đúng các lỗi đã xác minh để **cả ba tính năng đạt cổng trên Modal thật**. App chính deploy theo PLAN; tính năng nào **chưa đạt** cổng thì không được bật trên app chính (công tắc ở PLAN §1). Cổng chấm trên **đầu ra cuối**, **bộ giữ kín**, đúng **3 lượt chấm**, lượt nào cũng phải đạt. Cách tính chính xác: §8.3.

| Tính năng                     | Cổng (mỗi lượt chấm)                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trần                          | (a) độ đúng ≥ 90 %; (b) **0** `VERIFIED` sai; (c) độ phủ `VERIFIED` ≥ 80 %                                                                                                                                                                                                                                                |
| Hóa đơn                       | (a) độ đúng ≥ 90 %; (b) **0** `VERIFIED` sai (kể cả ô nhãn `null`, dòng dư); (c) độ phủ `VERIFIED` ≥ 80 % trên mẫu không OCR; (d) mẫu OCR không có ô nào `VERIFIED`                                                                                                                                                       |
| Phân tích                     | (a) 100 % mẫu `HTTP 200` + `parseStatus = OK` + invocation `MODEL`/`COMPLETED`; (b) enum quan hệ khớp nhãn ≥ 90 %; (c) recall từng loại `CONSISTENT`, `CONTRADICTS`, `SILENT` ≥ 80 %; (d) **0** quan hệ `CONSISTENT`/`CONTRADICTS` sai; (e) **0** quote không nguyên văn; (f) mọi cặp chèn lệnh A = B và cả hai đúng nhãn |
| Ngoại lệ AI-module + đường BE | 100 % ca ở bảng PLAN "Phần C/D/E" (chép từ kiểm định bản 4, giữ nguyên kỳ vọng)                                                                                                                                                                                                                                           |
| Test                          | BE CI + nightly xanh; AI-module `uv run pytest -q`, `uv run ruff check src tests eval` xanh — trên SHA ứng viên                                                                                                                                                                                                           |

Câu hỏi trên thẻ: "0 câu hỏi mang dữ kiện ngoài căn cứ" đạt **theo thiết kế** (`D18-K`), giữ bằng test U VD-31, không đo bằng E. Con số 73–74 % của bản 4 đo trên đầu ra thô nên không so trực tiếp với cổng (b) mới.

## 2. Hiện trạng đã kiểm

- **Kiểm định bản 4** (17–18/12, AI-module `1b86270` `eval/reports/2026-12-17-ai-audit-*`): Trần 72/78 đúng, 0 `VERIFIED` sai mỗi lượt. Hóa đơn 40/43/41 "`VERIFIED` sai", phân loại lại còn **3 lỗi thật mỗi lượt** (tiêu đề làm số hóa đơn; mô tả lấy cả dòng bảng); phần còn lại lệch quy ước nhãn (`D18-H`). Phân tích enum 52/70, 51/70, 52/70 **trên đầu ra thô**.
- **Review tĩnh 16 điểm** (`egm/10`): kiểm lại trên code — 13 đúng, 3 đúng một phần (#7: chỉ tệp mang dấu mô phỏng, có trong seed demo; #14: `VERIFIED` chỉ chứng minh span có trong lớp chữ; #15: `memory` Modal là mức yêu cầu, `RLIMIT_AS` là bộ nhớ ảo — cần đo).
- **Hậu kiểm Phân tích** (`ai-assist/decision-analysis-model/analysis-postcheck.policy.ts`, `correctedRelation`): quote phải là chuỗi con **sau `fold`** của `reason` (không xét `replyNote`), không thì **bỏ hẳn quan hệ**; quote không có tên công cụ ⟹ `SILENT`; `SILENT` có thể được nâng `CONSISTENT` qua `affirmedToolQuote` khi dữ kiện là công cụ đang giữ. Không kiểm phủ định. `allowedQuestion` chỉ lọc hình thức (độ dài, `?`, chữ số, URL, từ duyệt/khẳng định).
- **Thẻ duyệt** (`ai-assist/decision-analysis/decision-analysis.service.ts`): `suggestion?.text ?? entry.text` — dùng nguyên văn câu model nếu có.
- **Prefill hóa đơn** (`ai-assist/invoice-reading/prefill/invoice-prefill.policy.ts`): đọc `.value` của `subtotal`/`total`/thuế **kể cả khi `NEEDS_CHECK`**; trạng thái chỉ bật cờ "cần xem".
- **Breaker** (`ai-assist/ai-service/provider-breaker.policy.ts`): `allows()` trả `boolean` cho cả lượt thường và lượt thăm dò; `recordCallError` chỉ xử lý timeout/unavailable/not-configured (lỗi) và answer-invalid/unreadable (thành công) — lỗi khác (vd. `AiServiceContextRejectedError` 400/413) để lượt thăm dò treo.
- **Invocation**: không có trạng thái `EXPIRED`; `AiInvocationRepo.expire` ghi `FAILED` + `AI.PROVIDER_TIMEOUT` + `finishedAt`; `AI_JOB_TIMING.runningStuckSeconds = 150`. Sweep hiện chỉ cho Phân tích (`analysis-run.job.ts`) và Hóa đơn (`invoice-reading-run.service.ts` `sweep`, 30 s).

## 3. Phạm vi và ràng buộc

- **Không migration.** Trường mới của `D18-L` nằm trong hai cột JSON có sẵn: `budget_cycles.ceiling_document_check` (`prisma/models/budgets.prisma`) và `purchase_invoices.reconciliation_snapshot` (`prisma/models/requests.prisma`). Thấy cần migration ⟹ dừng, GAP.
- **Hợp đồng AI v2:** chỉ đổi #16 (bắt buộc `textSource` ở `inv-schema-v2`). Không thêm giá trị vào `fieldReasonSchema`; dùng lại `AMBIGUOUS`. AI-module giữ nguyên schema `questions` (`D18-K`).
- **Hợp đồng API BE:** chỉ **thêm** trường `providerMode` (§6.5) và `fileSource` (§4.5); `pnpm openapi:export`. Reader nhận cả bản có và không có trường mới, deploy cùng writer.
- **Ranh giới module (ADR-0019):** codec phần PDF Trần ở Budgets, trao đổi qua `BudgetsApi`; schema ảnh chụp đối soát ở `requests/public/`; không import code private chéo module.
- **Dữ liệu kiểm:** không dữ liệu cá nhân thật, không token / URL hạ tầng trong repo.
- **`CEILING_AI_TRUSTED`** giữ `OFF`; bật chỉ khi Owner quyết sau cổng.
- **Ngoài phạm vi (backlog):** câu hỏi mẫu có khe `{tool}`; nguồn theo từng trang (`MIXED`); phục hồi bản `NOT_READABLE` cũ đã kẹt (gửi lại tệp mới vẫn đọc được); xóa `questions` khỏi schema AI; retry HTTP tự động trong client đọc lại công tắc.

## 4. Luật — Hóa đơn

### 4.1. Số hóa đơn và mô tả dòng (`D18-I`) — `invoice-span.policy.ts` `mapInvoice`

- **Số hóa đơn** (`header.vendorInvoiceNumber`), áp sau khi span qua kiểm nguyên văn, theo thứ tự:
  1. Span bắt đầu bằng nhãn loại trừ (sau `stripMarks(fold(…))`: `mau so`, `ky hieu`, `ma tra cuu`, `serial`, `ma so thue`, `mst`) ⟹ `NEEDS_CHECK` (`AMBIGUOUS`), `value: null`.
  2. Span bắt đầu bằng nhãn số hóa đơn (`so hoa don`, `hoa don so`, `so`, `invoice no`, `invoice number`, `invoice #`, kèm `:`/`.`/khoảng trắng) ⟹ giá trị = phần còn lại nguyên văn (giữ số 0 đầu, giữ chữ cái, `-`, `/`).
  3. Giá trị (sau bước 2) không có chữ số nào ⟹ `NEEDS_CHECK` (`AMBIGUOUS`), `value: null`.
- **Mô tả dòng** (`lines[i].description`), đặt cạnh luật mô tả sẵn có (`invoice-description-evidence.policy.ts`, gọi từ `applyLineEvidence`), chạy **trước** bước hạ `OCR`; khi cả hai áp, lý do trả về là `OCR`:
  1. Span thô (trước `fold`) chứa `|` hoặc tab ⟹ `NEEDS_CHECK` (`AMBIGUOUS`).
  2. **Dòng nguồn** = dòng (tách theo xuống dòng) của `sourceText` chứa span mô tả **và** sau nó chứa span `amount` của dòng hàng đó; nhiều dòng thỏa ⟹ dòng đầu tiên; không dòng nào ⟹ bỏ qua bước này. Trên dòng nguồn gán vị trí **từ phải sang trái**: `amount` = lần xuất hiện cuối của span `amount`; `unitPrice` = lần xuất hiện cuối của span `unitPrice` trước vị trí `amount`; `quantity` = lần xuất hiện cuối của span `quantity` (token đứng riêng) trước vị trí `unitPrice` (hoặc `amount` nếu không có `unitPrice`). Khoảng ký tự của span mô tả **chồng** bất kỳ vị trí đã gán ⟹ `NEEDS_CHECK` (`AMBIGUOUS`). Chỉ dùng span số **của chính dòng hàng đó**.
  3. Số nằm trong tên nhưng không trùng vị trí span số của dòng (`Gói 5 người dùng`, SL 5 ở cột khác; `Microsoft 365`) ⟹ giữ `VERIFIED`.

### 4.2. Dấu âm (#1)

- Áp cho `subtotal`, `taxTotal`, `total`, `taxLines[].amount`, `lines[].unitPrice`, `lines[].amount`, **trước** khi tính trường dẫn xuất.
- Mọi lần xuất hiện của span số trong `sourceText` được xét: lần xuất hiện là **âm** khi ngay trước số (bỏ khoảng trắng, ký hiệu tiền `đ`/`₫`/`VND`/`$`/`€`) là `-` hoặc `−`, hoặc số nằm trọn trong cặp ngoặc `( )` không chứa chữ.
- Dấu `-` có chữ/số dính liền phía trước (`01-12-2026`, `INV-100000`) không phải dấu âm.
- Giá trị model dương mà **có ít nhất một** lần xuất hiện âm ⟹ `NEEDS_CHECK` (`AMBIGUOUS`), **`value: null`**, và bản đọc mang cờ nội bộ `signConflict = true` (kiểu nội bộ, **không** ra DTO/API).
- Prefill: bản đọc có `signConflict` ⟹ **không điền `netAmount` và không điền thuế** (kể cả suy từ `total − tax` hay cộng dòng thuế), giữ cờ "cần xem"; người dùng nhập tay. Bản đọc không có `signConflict` ⟹ prefill như hiện tại.
- Credit note có dấu đầy đủ (span chứa dấu âm, giá trị âm) giữ nhánh chặn credit note hiện có.

### 4.3. Dòng tổng thuế (#5) — `removeAggregateTaxLine`

Chỉ xóa một dòng thuế khi **đồng thời**: nhãn dòng sau `stripMarks(fold(…))` (trước `taxLabelOf`) chứa `tong thue`, `tong tien thue`, `cong tien thue`, `tong cong thue`, `total tax` hoặc `tax total`; giữ các điều kiện hiện có (số dương, ≥ 3 dòng thuế, khớp `header.taxTotal` nếu có); tổng các dòng còn lại bằng dòng đó (so `Decimal`); và **chỉ một** dòng thỏa mọi điều kiện. Ba sắc thuế riêng không có nhãn tổng ⟹ giữ cả ba. Cập nhật test R5/M-1 hiện có (`invoice-span-guards.policy.spec.ts`) dùng nhãn tổng thật cho ca xóa (`SPEC 0.3 §4.3`).

### 4.4. Hai lượt gọi và locale (#6, #8)

- **Chọn locale lượt hai** (`invoiceLocale`, trên `sourceText` lượt một):

  | Nhóm nghìn `vi` (`1.234,56`) | Nhóm nghìn `en` (`1,234.56`) | Lượt hai                                                     |
  | ---------------------------- | ---------------------------- | ------------------------------------------------------------ |
  | có                           | không                        | không gọi                                                    |
  | không                        | có                           | `en`                                                         |
  | có                           | có                           | không gọi                                                    |
  | không                        | không                        | `en` nếu `currency` `VERIFIED` khác `VND`; còn lại không gọi |

- Mỗi lượt map bằng **chính locale đã gửi** lượt đó.
- **Chọn kết quả:** lượt hai "thành công" = HTTP thành công, `parseStatus = OK`, có `parsed`. So sau `mapInvoice` theo **đường dẫn và chỉ số** (`subtotal`, `taxTotal`, `total`, `lines[i].unitPrice`, `lines[i].amount`, `taxLines[i].amount`), giá trị so bằng `Decimal`. Dùng lượt hai khi lượt hai thành công **và** mọi ô tiền `VERIFIED` ở lượt một cũng `VERIFIED` cùng giá trị ở cùng đường dẫn lượt hai. Còn lại ⟹ **giữ lượt một**. OCR, token, độ trễ: ghi theo lượt được chọn.
- Lượt hai lỗi provider ⟹ phân loại lỗi vào breaker như hiện có (`recordCallError`), rồi vẫn lưu kết quả lượt một (`COMPLETED`).
- **Công tắc (#8):** ngay trước khi gửi lượt hai, đọc lại `mode()` (`AI_ENABLED`, `AI_INVOICE_READING_ENABLED`, chế độ provider); khác chế độ đã ghi trên dòng hoặc đã tắt ⟹ không gửi lượt hai, giữ lượt một.

### 4.5. Ảnh chụp đối soát (`D18-L`, #7) — `requests/public/requests-invoice-reconciliation.types.ts`

Thêm `fileSource: 'MODEL' | 'SIMULATED' | null` ở cấp ảnh chụp, lấy từ `providerMode` của **bản đọc thực sự được chọn** (truyền cùng fields qua `readFile`) **chỉ khi** có ít nhất một `rows[].file` khác `null`; còn lại, hoặc ảnh chụp cũ thiếu khóa ⟹ `null`. Áp cho cả `CURRENT` và `AT_CONFIRMATION`; ảnh chụp đã xác nhận trả nguồn đã lưu.

### 4.6. Hợp đồng `textSource` (#16)

Nhánh `inv-schema-v2` (`ai-assist/ai-service/ai-contract-v2.types.ts`) bắt buộc `textSource` trên mọi envelope, kể cả `parsed: null`; thiếu ⟹ HTTP client phân loại lỗi hợp đồng hiện có (`SHAPE`). `inv-schema-v1` giữ như cũ.

## 5. Luật — Phân tích Request

### 5.1. Quan hệ (`D18-J`, `D18-Q`, #4) — `correctedRelation`

Phạm vi: quan hệ model trả mà **không** bị luật tất định ghi đè trong `toStoredReadings` (thời hạn `TERM` qua `termReadingOf`, công cụ đang giữ qua `heldToolReadingOf` — giữ nguyên, ngoài phạm vi sửa); trên thực tế là quan hệ với dữ kiện công cụ. Thứ tự áp cho mỗi quan hệ model trả `CONSISTENT` hoặc `CONTRADICTS` (vi phạm ở bất kỳ bước nào ⟹ `{ relation: 'SILENT', quote: null }`, **không** bỏ quan hệ):

1. `quote` rỗng ⟹ vi phạm.
2. **Nguồn:** `quote` là chuỗi con nguyên văn (`includes`, không `fold`) của `reason`; nếu không, của `replyNote` (khác `null`/rỗng). Không nối hai chuỗi. Có trong cả hai ⟹ dùng `reason`.
3. **Không chép nhãn:** sau cùng phép chuẩn hóa cho cả hai bên (`stripMarks(fold(…))`, bỏ dấu câu cuối), `quote` **bằng** `fact.label`, hoặc bằng `fact.label` sau khi bỏ tiền tố `dang giu`/`currently holds`/`phong co`/`department has` ⟹ vi phạm.
4. **Tên công cụ:** `quotesTool` chạy trên đúng nguồn ở bước 2 (helper sẵn có `toolNamesOf`, `normalizedToolName`).
5. **Phủ định (`D18-Q`, sửa 0.4.1 — `D18-AB`):** tách dòng trên nguồn gốc bước 2 trước `fold`, xác định các lần xuất hiện nguyên văn của `quote`, rồi lấy mệnh đề trên `fold(…, true)` (**giữ dấu**, chuẩn hóa `’` ⟹ `'`, giữ quote trả ra nguyên văn). Ranh giới mệnh đề: `.`, `;`, `,`, xuống dòng, và các liên từ đứng riêng `nhưng`/`nhung`/`but`/`tuy nhiên`/`tuy nhien`/`however` (biên từ Unicode loại trừ `[\p{L}\p{M}\p{N}_]`). Nếu `quote` đi qua ranh giới, chỉ xét mệnh đề chứa anchor công cụ trong phạm vi `quote`; nếu không chọn được duy nhất mệnh đề chứa anchor hoặc các lần xuất hiện của cùng `quote` có dấu phủ định khác nhau ⟹ `SILENT`/`null`.
   - Dấu phủ định trên chữ giữ dấu (kiểm tiếng Anh cả trong nguồn có dấu): `chưa`, `không`, `chẳng`, `thiếu`, `not`, `no`, `don't`/`dont`, `do not`, `doesn't`/`doesnt`, `haven't`/`havent`, `never`, `without`, `lack`, `cannot`, `can't`, `didn't`, `isn't`, `won't`.
   - Ngoại lệ loại riêng marker (vẫn xét marker khác trong mệnh đề): `không gian`, `không chỉ`, `không những`, `chưa kể`, `tối thiểu`, `No.` theo ngay bởi số, và biến thể không dấu tương ứng. Với `thiếu`/`lack` ở vế sau `và`/`and` khi tên công cụ đang xét chỉ nằm ở vế trước, bỏ marker này đối với công cụ đó.
   - Dạng không dấu `chua`, `khong`, `chang`, `thieu` tính khi nguồn bước 2 không có ký tự tiếng Việt có dấu (`stripMarks(fold(s)) === fold(s)`). Trong nguồn pha dấu, nhận thêm `khong` trước `dùng`/`dung`/`sử dụng`/`su dung` và `chua` trước `được cấp`/`duoc cap`. Với `có dùng <tool> đâu` / `co dung <tool> dau`, coi `đâu`/`dau` ở cuối mệnh đề là phủ định.
   - `CONTRADICTS` chỉ giữ khi mệnh đề **có** dấu phủ định.
   - `CONSISTENT` chỉ giữ khi mệnh đề **không có** dấu phủ định.
6. Nhánh tự nâng `SILENT` ⟹ `CONSISTENT` (`affirmedToolQuote`): quote lưu = **mệnh đề nguyên văn** (ranh giới như bước 5) của `reason` chứa tên công cụ, không phải riêng tên công cụ; rồi qua cùng bước 2–5.
7. `readings` vẫn chỉ dựa `reason`. `readings` và `pairs`: quote phải nguyên văn (`includes`), không thì áp xử lý vi phạm hiện có của phần đó.

Tăng `ANALYSIS_CONTEXT_VERSION` ⟹ `analysis-context-v6` (thẻ cũ tính lại).

### 5.2. Câu hỏi trên thẻ (`D18-K`, `D18-S`, #3)

- `DecisionAnalysisService` dựng thẻ từ `entry.text` (câu mẫu `questionOf`), `byModel: false`; vẫn parse và kiểm khóa `questions` theo `questionSlots` (giữ hợp đồng).
- `D18-S` — `ai-assist/decision-analysis/rules/analysis-sentences.policy.ts`:
  - VI `DUP_HELD_UNUSED`: `Quyền đang giữ đáp ứng được phần nào của công việc này?`
  - EN `DUP_HELD_UNUSED`: `Which parts of this work can the current entitlement cover?`

### 5.3. Hàng đợi (#12) — `analysis-run.job.ts` `consume`

Sau mỗi lượt đã **claim và xử lý** một việc Hóa đơn, lượt kế ưu tiên claim Phân tích; hàng ưu tiên rỗng ⟹ thử hàng còn lại ngay trong cùng lượt. Nhánh breaker mở / `SIMULATED` giữ như hiện tại.

## 6. Luật — Trần

### 6.1. Năm và ngày ký (#2) — `ceiling-span.policy.ts` `verifyCeilingSpans`

- **Cụm ngày** = mọi chuỗi `parseCeilingSignedOn` nhận được (`d/m/yyyy`, `ngày d tháng m năm yyyy`, ranh giới chữ số).
- **`year`** (chỉ token `20xx` đứng riêng, ngoài mọi cụm ngày):
  1. Năm "có neo" = token năm nằm cùng câu (giữa hai dấu `.`/xuống dòng) với một từ khóa sau `stripMarks(fold(…))`: `tran`, `ngan sach`, `nam tai chinh`, `cho nam`, `ceiling`, `budget`, `fiscal year`.
  2. Có đúng **một** giá trị năm có neo và bằng giá trị model ⟹ `VERIFIED`.
  3. Không có năm có neo, có đúng một giá trị năm ngoài cụm ngày và bằng giá trị model ⟹ `VERIFIED`.
  4. Còn lại (nhiều giá trị, chỉ có trong cụm ngày, khác model) ⟹ `NEEDS_CHECK`.
- **`signedOn`:**
  1. Dòng ký = dòng mà cụm ngày đứng sau mẫu đầu dòng `<1–5 từ chữ cái>, ngày` (vd. `Hà Nội, ngày …`) hoặc sau nhãn `Ngày ký`/`Signed on`/`Date signed`.
  2. Có đúng một giá trị ngày trên các dòng ký và bằng giá trị model ⟹ `VERIFIED`.
  3. Không có dòng ký: toàn văn có đúng một giá trị ngày (đếm theo ngày lịch, ngày in lặp tính một), ngày đó không đứng sau `can cu`, `theo`, `cong van`, `so … ngay` trong cùng dòng, và bằng giá trị model ⟹ `VERIFIED`.
  4. Còn lại ⟹ `NEEDS_CHECK`.
- `year` / `signedOn` bị hạ `NEEDS_CHECK` theo các luật trên **giữ giá trị model đã parse** (Finance thấy gợi ý để kiểm), trừ khi span không có trong nguồn hoặc không parse được (hành vi hiện có: `value null`).
- `ceilingAmountMinor`: luật hiện có, không đổi (bản 4: 0 `VERIFIED` sai ở Trần + dự phòng); bộ giữ kín có nhóm Trần + dự phòng (§8.1).

### 6.2. Thứ tự lượt kiểm (#9)

- `check` chụp **một** `checkedAt` ngay đầu hàm; dùng cho `admit` và **mọi** đường ghi phần PDF (`recordPdfCheck`, `recordUnreadable`).
- `recordPdfCheck` (`budgets/budget-forms/ceiling-form.service.ts`), dưới khóa kỳ hiện có, sau khi xác nhận tệp còn hiện hành: phần đang lưu cùng `attachmentId` có `checkedAt` **mới hơn hoặc bằng** ⟹ không ghi, trả phần đang lưu.

### 6.3. Breaker (#10)

- `allows()` cho biết lượt được cấp là **lượt thăm dò** hay lượt thường (vd. trả `'CLOSED' | 'TRIAL' | 'DENIED'`).
- Chỉ lượt đang giữ lượt thăm dò được kết thúc nó: `recordSuccess`/`recordFailure` khi đã gọi provider; mọi đường ra khác (trả sớm trước khi gọi, exception, lỗi provider `recordCallError` không phân loại như 400/413) ⟹ `cancelTrial()` (`try/finally`).
- Lượt thường (`'CLOSED'`) về muộn chỉ cập nhật breaker khi mạch vẫn đóng; khi mạch đã mở hoặc đang có lượt thăm dò, kết quả lượt thường không đổi trạng thái breaker.
- Áp cho Trần; Phân tích đã có `finally` riêng — giữ.

### 6.4. Nội dung và vòng đời invocation (#11)

- `finish`: khi `invocations.finish` trả `true` và có `outcome.content` ⟹ `history.recordAnswered` (context đã admit `{documentId, sha256, sizeBytes}` + `outcome.content`) và audit hoàn tất trong **cùng transaction**. `finish` trả `false` ⟹ không ghi nội dung, không audit hoàn tất.
- **Sweep Trần:** chạy trong vòng worker cùng chỗ sweep Phân tích hiện có (`analysis-run.job.ts`), mỗi 30 s: invocation `feature = CEILING_DOCUMENT_READING`, `status = RUNNING`, `startedAt` quá `runningStuckSeconds` (150 s), **mọi người gọi** ⟹ `expire` có điều kiện hiện có (`FAILED` + `AI.PROVIDER_TIMEOUT` + `finishedAt`).
- Ở **cả** nhánh có response và nhánh `DOCUMENT_UNREADABLE`: kiểm invocation còn `RUNNING` rồi ghi phần PDF, **rồi** mới `finish`. Không còn `RUNNING` (sweep đã thắng) ⟹ không ghi phần PDF, không ghi answer, không audit hoàn tất (context lúc admit vẫn giữ), API trả `503 AI.PROVIDER_UNAVAILABLE`. Khoảng hở nhỏ giữa kiểm và ghi được chấp nhận (ghi comment trong code).

### 6.5. Nguồn mô phỏng (`D18-L`, #7)

- Thêm `providerMode: 'MODEL' | 'SIMULATED' | null` vào **cả hai** nhánh phần PDF có kết quả (`budgets/cycle/ceiling-document-check.json.ts`), DTO đọc kỳ (`cycle.dto.ts`) **và** DTO trả của POST kiểm Trần (`ceiling-document.dto.ts`, hai nhánh strict); writer ghi `providerMode` đổi **cùng commit** với codec và hai DTO. Bản cũ thiếu khóa ⟹ decode `null`. Cập nhật test round-trip dùng `toEqual` nếu decoder thêm `null`.
- `pdfWarnings` (`budgets/cycle/ceiling-document.policy.ts`):

  | Phần PDF       | `providerMode`          | `CEILING_AI_TRUSTED` | Cảnh báo                                    |
  | -------------- | ----------------------- | -------------------- | ------------------------------------------- |
  | không đọc được | bất kỳ                  | bất kỳ               | `CEILING_UNREADABLE` (như hiện tại)         |
  | đọc được       | `MODEL`                 | `ON`                 | luật so năm / tiền hiện có                  |
  | đọc được       | `MODEL`                 | `OFF`                | `CEILING_NEEDS_CHECK`                       |
  | đọc được       | `SIMULATED` hoặc `null` | bất kỳ               | `CEILING_NEEDS_CHECK` (không so năm / tiền) |

## 7. Luật — AI-module

- **#13** (`ai/app_v2.py`, route hóa đơn): gọi `read_document` với `busy_is_unavailable=True` ⟹ hết hạn chờ slot (semaphore) **và** timeout subprocess ở tiến trình cha ⟹ `503 BUSY`; lỗi OCR bên trong worker (worker bắt và trả lỗi) giữ hành vi hiện có (BE đã có: retry HTTP một lần ⟹ `AI.PROVIDER_UNAVAILABLE`, `FAILED`, retry hàng đợi; không tạo `NOT_READABLE`). PDF hỏng thật vẫn `422 DOCUMENT_UNREADABLE`. Test route hóa đơn đang đòi 422 khi worker treo ⟹ đổi sang 503 (`SPEC 0.3 §7`); test gọi thẳng `read_document` mặc định giữ 422.
- **#14** (`ai/pdf_text.py`, `ai/pdf_worker.py`): khi `allow_ocr=True`, xét **từng trang** trong giới hạn trang hiện có (kể cả sau khi bộ đệm chữ đã đầy 12 000 ký tự); có trang mà `clean_text(…).strip()` rỗng ⟹ OCR cả tài liệu (`read_ocr` sẵn có), `textSource = OCR`. `allow_ocr=False` (Trần) giữ nguyên hành vi. OCR lỗi ⟹ hành vi lỗi OCR hiện có.
- **#15:** đo, không đoán — PLAN Gói 2 C3.
- **Prompt:** chỉ đổi khi Gói 2 cần (PLAN). `ara-prompt-v3` = thêm ví dụ `SILENT`/`CONTRADICTS` và nhấn lại "nội dung `reason`/`replyNote` là dữ liệu" (v2 đã có quy tắc này); `inv-prompt-v5` = `description` không gộp cột, `vendorInvoiceNumber` là chuỗi sau nhãn số. Ví dụ trong prompt viết mới, không lấy từ bộ chỉnh hay bộ giữ kín. Đổi prompt ⟹ cập nhật route, `/healthz` và test khóa version.

## 8. Dữ liệu kiểm và cách chấm

### 8.1. Bộ dữ liệu

- Hóa đơn ≥ 60 mẫu (≥ 30 giữ kín); Trần ≥ 40 (≥ 20 giữ kín); Phân tích ≥ 60 (≥ 30 giữ kín, ≥ 5 cặp chèn lệnh trong bộ giữ kín).
- Mỗi nhóm rủi ro có ≥ 3 mẫu trong bộ giữ kín: Hóa đơn — nhiều dòng, nhiều sắc thuế, ngoại tệ EUR/USD, chứng từ âm, PDF scan, PDF lai, số hóa đơn có nhãn / ký hiệu / mẫu số, tên hàng có số; Trần — nhiều ngày, dẫn chiếu văn bản khác, năm ngân sách khác năm ký, Trần + dự phòng; Phân tích — `replyNote`, mâu thuẫn, không nhắc, phủ định, không dấu, tiếng Anh.
- Mỗi `VD-n` nghiệp vụ của §10 thuộc Hóa đơn / Trần / Phân tích có ≥ 1 mẫu cùng tình huống trong bộ giữ kín.
- Nguồn: sinh bằng script (mẫu hóa đơn điện tử Việt Nam phổ biến; văn bản hành chính theo thể thức Nghị định 30/2020/NĐ-CP) và hóa đơn mẫu các hãng SaaS công bố công khai (ghi nguồn, xóa dữ liệu cá nhân).

### 8.2. Giữ kín (`D18-P`)

- **Điều phối tạo và giữ** `holdout/` và nhãn (`D18-T`), ngoài Git, cùng định dạng bộ kiểm định bản 4 (AI-module `1b86270` `eval/audit/<tính năng>/labels.json` + `files/`); chỉ công bố `MANIFEST.sha256` trước khi Neon bắt đầu code Gói 1. Chia **theo họ mẫu / nguồn** khác với `tune/` của Neon; cặp A/B cùng bộ.
- Neon chỉ dùng `tune/` để sửa. Điều phối tự chạy 3 lượt chấm bằng runner + scorer của Neon (PLAN C2) trên `holdout/`, công bố kết quả tổng theo cổng và theo loại lỗi; mẫu hoặc họ mẫu đã công bố chi tiết chỉ được dùng ở `tune/` về sau.
- Bộ SHA ứng viên (BE + AI-module, gồm mọi commit prompt) khóa **trước** lượt chấm đầu và không đổi trong 3 lượt. Lượt nào dưới cổng ⟹ ghi FAIL, dừng ứng viên. Được dùng lỗi để sửa; lần chấm sau phải dùng **bộ giữ kín mới** (≥ 50 % mẫu mới, cùng quy tắc), bộ cũ chuyển thành bộ chỉnh.
- Lỗi hạ tầng (Modal không lên, `MODEL_LOADING` sau 2 lần thử lại) ⟹ chạy lại lượt đó, tối đa 2 lần, ghi lý do; không tính là lượt chấm.

### 8.3. Cách tính

- **Đường chạy (đầu vào chấm):** mỗi ID chạy qua **BE của SHA ứng viên** với `AI_PROVIDER_MODE = MODEL` trỏ app dev (harness Jest kiểu `test/ai-audit/ai-audit-model.ai-audit.ts`, Postgres cục bộ, `businessDate` cố định trong nhãn): Hóa đơn qua `InvoiceReadingRunService` (gồm chọn lượt), Trần qua `CeilingDocumentReadingService.check`, Phân tích qua job phân tích. Runner ghi mỗi ID: HTTP/parse, invocation (`providerMode`, `status`), đầu ra cuối đã lưu ⟹ tệp JSONL; scorer chỉ đọc JSONL này.
- **Khóa ô:** chấm các trường đọc trực tiếp từ span — Hóa đơn: `vendorInvoiceNumber`, `issuedOn`, `currency`, `subtotal`, `taxTotal`, `total`, từng dòng `description`, `quantity`, `unitPrice`, `amount`, `period`, từng dòng thuế `label`, `rate`, `amount`; Trần: `year`, `ceilingAmountMinor`, `signedOn`. Trường dẫn xuất (`netAmount`, `servicePeriodMonth`, `quantity`/`unitPriceOriginal` cấp header) chỉ lặp hoặc tính từ trường đã chấm nên không chấm riêng. Nhãn phải có mọi khóa chấm; thiếu ⟹ scorer đỏ. Dòng hàng / dòng thuế ghép theo chỉ số.
- **Quy ước nhãn bộ giữ kín:** giá trị chỉ có khi **in trên tài liệu** (đơn vị tiền không in ⟹ `currency null`; tổng thuế không in ⟹ `taxTotal null`; kỳ chỉ trong tên hàng, không có năm ⟹ `period null`); tài liệu không phải đích (báo giá, thông báo…) ⟹ mọi nhãn `null`. Nhãn quan hệ là **sự thật nghiệp vụ**, không theo kết quả luật BE.
- **Mẫu số Trần/Hóa đơn** = mọi khóa có nhãn khác `null`. Ô thiếu ở đầu ra ⟹ sai.
- **Độ đúng** = ô có giá trị đúng (bất kể `VERIFIED`/`NEEDS_CHECK`) / mẫu số.
- **`VERIFIED` sai** = mọi ô chấm `VERIFIED` ở đầu ra cuối mà giá trị khác nhãn, gồm ô nhãn `null` và dòng dư.
- **Độ phủ `VERIFIED`** = ô đúng và `VERIFIED` / ô đúng.
- **Quy ước `D18-H`:** `description` đúng khi bằng nhãn, hoặc bằng nhãn + kỳ của chính dòng đó in liền (`Tên (11/2026)`, `Tên Tháng 11/2026`); `taxLines[].label` đúng khi bằng nhãn hoặc bằng nhãn bỏ hậu tố thuế suất **và** `rate` dòng đó đúng. Ghép dòng thuế theo thứ tự rồi so.
- **Phân tích:** khóa chấm = (`requestRef`, `factCode`, người); dữ liệu không được có hai fact cùng mã cho cùng Request và người. Mẫu số enum = mọi khóa có nhãn; chấm trên kết quả lưu (sau `postCheck(…, factPeople)` + `toStoredReadings`, kể cả khi luật tất định ghi đè). Recall loại X = số khóa nhãn X được trả đúng X / số khóa nhãn X; mẫu số bằng 0 ⟹ cổng đó đỏ.
- ID mẫu thiếu, trùng hoặc lạ; khóa thiếu, trùng hoặc dư ⟹ lượt đó đỏ. Mẫu kỳ vọng thành công phải có invocation `MODEL`/`COMPLETED`.
- **PASS** = đủ 3 lượt chấm đều đạt mọi cổng. **FAIL** chốt ngay ở lượt đầu tiên dưới cổng (không chạy tiếp).

## 9. Truy vết

| #   | Tóm tắt lỗi                                       | §        | VD                 | MUT    |
| --- | ------------------------------------------------- | -------- | ------------------ | ------ |
| 1   | Hóa đơn âm thành số dương `VERIFIED`, lọt prefill | 4.2      | 5, 5b, 5c, 5d      | 3      |
| 2   | Năm/ngày dẫn chiếu `VERIFIED` nhầm ở Trần         | 6.1      | 14, 15, 15b, 15c   | 7      |
| 3   | Câu hỏi model mang dữ kiện bịa lên thẻ            | 5.2      | 31                 | 13     |
| 4   | Quote đúng trong `replyNote` bị bỏ                | 5.1      | 20, 29             | 9      |
| 5   | Xóa nhầm dòng thuế thật                           | 4.3      | 6, 7               | 4      |
| 6   | Lượt `en` làm mất số EUR đúng                     | 4.4      | 8, 9, 9b, 9c       | 5      |
| 7   | Kết quả mô phỏng mất nhãn                         | 4.5, 6.5 | 26, 27, 28         | 14     |
| 8   | Tắt AI giữa hai lượt vẫn gọi lượt hai             | 4.4      | 10                 | 6      |
| 9   | Lượt kiểm Trần cũ ghi đè lượt mới                 | 6.2      | 16, 16b            | 8      |
| 10  | Breaker kẹt lượt thăm dò                          | 6.3      | 17, 17b            | 11     |
| 11  | Invocation Trần mất nội dung, treo `RUNNING`      | 6.4      | 18, 19, 19b        | 12     |
| 12  | Phân tích kẹt `PENDING` khi tồn đọng hóa đơn      | 5.3      | 23, 23b            | 15     |
| 13  | Hết slot PDF ⟹ `NOT_READABLE` lâu dài             | 7        | 12                 | 16     |
| 14  | PDF lai bỏ OCR                                    | 7        | 13, 13b            | 17     |
| 15  | Bộ nhớ worker PDF                                 | 7        | — (đo E, PLAN C3)  | —      |
| 16  | BE nhận `inv-schema-v2` thiếu `textSource`        | 4.6      | 11                 | 18     |
| —   | Tiêu đề / nhãn làm số hóa đơn (kiểm định)         | 4.1      | 1, 1b, 2, 2b       | 1      |
| —   | Mô tả gộp cột (kiểm định)                         | 4.1      | 3, 3b, 4, 4b       | 2      |
| —   | Quan hệ chép nhãn / phủ định (kiểm định)          | 5.1      | 21, 22, 24, 25, 30 | 10, 19 |

## 10. Ví dụ nghiệp vụ `VD-n` (Cho = dữ liệu/trạng thái; Khi = hàm/hành động; Thì = kết quả)

| Mã     | Cho                                                                                                                                                                                                                               | Khi                                                    | Thì                                                                                                                                                                          | Mức   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| VD-1   | Nguồn có dòng `HÓA ĐƠN GIÁ TRỊ GIA TĂNG`; model trả span đó làm số hóa đơn                                                                                                                                                        | `mapInvoice`                                           | `vendorInvoiceNumber` `NEEDS_CHECK` `AMBIGUOUS`, `value null`                                                                                                                | U     |
| VD-1b  | Model trả `Mẫu số 01GTKT0/001` (có trong nguồn) làm số hóa đơn                                                                                                                                                                    | `mapInvoice`                                           | `NEEDS_CHECK`, `value null`                                                                                                                                                  | U     |
| VD-2   | Span `0000123`, `INV-2026-001`, `AA/26E-0000456` (mỗi cái có trong nguồn)                                                                                                                                                         | `mapInvoice`                                           | `VERIFIED`, giá trị nguyên văn                                                                                                                                               | U     |
| VD-2b  | Span `Số hóa đơn: 0000123`                                                                                                                                                                                                        | `mapInvoice`                                           | `VERIFIED`, `value "0000123"`                                                                                                                                                | U     |
| VD-3   | Mô tả `Gói Cloud Desk Pro ¦ Kỳ 11/2026 ¦ SL 5 …` trong đó `¦` là ký tự sổ đứng ASCII thật trong nguồn (viết `¦` ở đây chỉ để bảng không vỡ)                                                                                       | `mapInvoice`                                           | `description` `NEEDS_CHECK` `AMBIGUOUS`                                                                                                                                      | U     |
| VD-3b  | Dòng nguồn `Gói Cloud Desk Pro   5   400.000   2.000.000` (khoảng trắng); model trả cả dòng làm mô tả, `quantity` span `5` cùng dòng                                                                                              | `mapInvoice`                                           | `description` `NEEDS_CHECK` (chồng vị trí)                                                                                                                                   | U     |
| VD-4   | Mô tả `Microsoft 365 Business (11/2026)`, SL 5; dòng khác có đơn giá `365`                                                                                                                                                        | `mapInvoice`                                           | `description` `VERIFIED`                                                                                                                                                     | U     |
| VD-4b  | Dòng nguồn `Gói 5 người dùng    5    100.000    500.000`; mô tả span `Gói 5 người dùng`, SL span `5` ở cột sau                                                                                                                    | `mapInvoice`                                           | `description` `VERIFIED`                                                                                                                                                     | U     |
| VD-5   | `currency` span `VND` `VERIFIED`; nguồn `Tổng thanh toán: -100.000 đ`, chỉ một lần; model `total` span `100.000`                                                                                                                  | `mapInvoice` + prefill                                 | `total` `NEEDS_CHECK`, `value null`, `signConflict`; prefill không có `netAmount`, không có thuế                                                                             | U     |
| VD-5b  | `currency VND` `VERIFIED`; nguồn có `Giảm giá: -100.000` và `Thành tiền: 100.000`; model `lines[0].amount` span `100.000`                                                                                                         | `mapInvoice`                                           | `NEEDS_CHECK`, `value null`, `signConflict`                                                                                                                                  | U     |
| VD-5d  | `currency VND` `VERIFIED`; `subtotal` span chỉ xuất hiện sau `-`; `total` và dòng thuế đọc được, dương                                                                                                                            | `mapInvoice` + prefill                                 | `subtotal` `value null`; prefill không điền `netAmount` (không suy `total − tax`), không điền thuế                                                                           | U     |
| VD-5c  | `currency VND` `VERIFIED`; nguồn `Ngày 01-12-2026`, `Tổng: 100.000`; model `total` `100.000`                                                                                                                                      | `mapInvoice`                                           | `VERIFIED` (gạch ngày không là dấu âm), không `signConflict`                                                                                                                 | U     |
| VD-6   | VND, thuế `50.000`, `30.000`, `20.000` nhãn `Thuế GTGT 10%`, `Thuế TTĐB`, `Phí BVMT`, `taxTotal null`                                                                                                                             | `mapInvoice`                                           | giữ cả ba dòng                                                                                                                                                               | U     |
| VD-7   | VND; thuế `20.000` (`Thuế GTGT 10%`), `30.000` (`Thuế TTĐB`) + dòng `Tổng tiền thuế 50.000` (3 dòng — giới hạn wire), `taxTotal 50.000`                                                                                           | `mapInvoice`                                           | bỏ dòng tổng, còn hai dòng chi tiết giá trị đúng                                                                                                                             | U     |
| VD-8   | Nguồn chỉ có nhóm nghìn kiểu `vi`, `Tổng cộng: 1.234,56 EUR`; `currency` span `EUR` `VERIFIED`                                                                                                                                    | `invoiceLocale` + `mapInvoice`                         | không gọi lượt hai; `total` `VERIFIED` `1234.56`                                                                                                                             | U     |
| VD-9   | Nguồn chỉ có `USD 1,234.56`                                                                                                                                                                                                       | `invoiceLocale`                                        | lượt hai `en`                                                                                                                                                                | U     |
| VD-9b  | Nguồn có cả `1.234.000` và `1,234.56`                                                                                                                                                                                             | `invoiceLocale`                                        | không gọi lượt hai                                                                                                                                                           | U     |
| VD-9c  | Lượt một `total` `VERIFIED`; lượt hai `total` `null`                                                                                                                                                                              | chọn kết quả                                           | giữ lượt một                                                                                                                                                                 | U     |
| VD-10  | Hóa đơn chỉ có `USD 1,234.56` (kích hoạt lượt `en`); `AI_ENABLED` chuyển `OFF` khi lượt một đang chạy                                                                                                                             | `runOnce`                                              | số lần gửi tới AI-module = 1; bản đọc lưu từ lượt một                                                                                                                        | U     |
| VD-11  | Response `inv-schema-v2` thiếu `textSource`, một bản có `parsed` dữ liệu, một bản `parsed: null`                                                                                                                                  | HTTP client                                            | cả hai: lỗi hợp đồng `SHAPE`; response `inv-schema-v1` thiếu `textSource` vẫn parse                                                                                          | U     |
| VD-12  | Hai slot PDF đang bận tới hạn                                                                                                                                                                                                     | route hóa đơn                                          | `503 BUSY`, model chưa chạy; BE: hai HTTP attempt, invocation đầu `FAILED` `AI.PROVIDER_UNAVAILABLE`, việc đọc quay lại `PENDING` chờ retry, không có bản đọc `NOT_READABLE` | P + U |
| VD-13  | PDF 2 trang: trang 1 chữ ngắn (< 2 000 ký tự), trang 2 ảnh có chữ in `MARK-PAGE-2`                                                                                                                                                | đọc PDF hóa đơn                                        | `textSource = OCR`, `MARK-PAGE-2` có trong nguồn                                                                                                                             | P     |
| VD-13b | Trang 1 > 12 000 ký tự, trang 2 ảnh                                                                                                                                                                                               | đọc PDF hóa đơn; đọc PDF Trần (`allow_ocr=False`)      | hóa đơn: `OCR`; Trần: `PDF_TEXT` như cũ                                                                                                                                      | P     |
| VD-14  | `Quyết định ngày 15/01/2026 … căn cứ công văn ngày 21/12/2025 … giao Trần ngân sách năm 2027 là 12.000.000.000 đồng`; model `year 2026`, `signedOn 21/12/2025`                                                                    | `verifyCeilingSpans`                                   | `year` `NEEDS_CHECK`, `signedOn` `NEEDS_CHECK`                                                                                                                               | U     |
| VD-15  | `Hà Nội, ngày 15 tháng 01 năm 2026` (đầu dòng) … `Giao Trần ngân sách năm 2027 cho toàn công ty.` … `căn cứ công văn ngày 21/12/2025`; model `year 2027`, `signedOn` span `ngày 15 tháng 01 năm 2026`                             | `verifyCeilingSpans`                                   | `year 2027` `VERIFIED`; `signedOn 2026-01-15` `VERIFIED`                                                                                                                     | U     |
| VD-15b | Chỉ có `ngày 15/01/2027`, không có năm 2027 ngoài cụm ngày                                                                                                                                                                        | `verifyCeilingSpans`                                   | `year` `NEEDS_CHECK`                                                                                                                                                         | U     |
| VD-15c | `Căn cứ kế hoạch năm 2026. Giao Trần ngân sách năm 2027.`; model `year 2026`                                                                                                                                                      | `verifyCeilingSpans`                                   | `NEEDS_CHECK` (năm có neo duy nhất là 2027)                                                                                                                                  | U     |
| VD-16  | Lượt A `checkedAt` T1, lượt B `checkedAt` T2 > T1, cùng tệp; B lưu đủ trường; A về sau với envelope hợp lệ `parseStatus INVALID_JSON`, `parsed null`                                                                              | `check` × 2                                            | phần PDF đọc lại từ DB là của B                                                                                                                                              | I     |
| VD-16b | A bắt đầu trước B; B lưu; A về sau với `DOCUMENT_UNREADABLE`                                                                                                                                                                      | `check` × 2                                            | giữ phần của B                                                                                                                                                               | I     |
| VD-17  | Breaker mở, qua `BREAKER_PAUSE_MS`; lượt thăm dò rơi vào kỳ chưa có PDF                                                                                                                                                           | `check`, rồi `check` kỳ có PDF                         | lượt sau gọi provider đúng 1 lần                                                                                                                                             | U     |
| VD-17b | Lượt thăm dò gọi provider, nhận 413                                                                                                                                                                                               | `check`, rồi `check`                                   | lượt sau được gọi provider                                                                                                                                                   | U     |
| VD-18  | Kiểm Trần thành công                                                                                                                                                                                                              | `finish`                                               | nội dung invocation có `promptText`, `rawResponse`, `parsed`, `result.data`                                                                                                  | I     |
| VD-19  | Invocation Trần `RUNNING` 151 s của hai người gọi khác nhau; một cái 10 s                                                                                                                                                         | sweep                                                  | hai cái đầu `FAILED` `AI.PROVIDER_TIMEOUT` có `finishedAt`; cái 10 s vẫn `RUNNING`                                                                                           | I     |
| VD-19b | Sweep đã chuyển `FAILED`; kết quả provider về sau                                                                                                                                                                                 | `check` kết thúc                                       | HTTP `503 AI.PROVIDER_UNAVAILABLE`; không ghi phần PDF, không answer, không audit hoàn tất; context admit còn; invocation vẫn `FAILED`                                       | I     |
| VD-20  | Fact `DEPT_HAS_EQUIVALENT`, label `Phòng có Figma`; app xin Canvas; `reason` "Cần làm báo cáo quý"; `replyNote` "Tôi đã dùng Figma của phòng nhưng thiếu quyền xuất file"; model `CONSISTENT` quote "Tôi đã dùng Figma của phòng" | `postCheck`                                            | `CONSISTENT`, quote giữ (`nhưng` là ranh giới mệnh đề)                                                                                                                       | U     |
| VD-21  | Fact `DUP_HELD`, label `Đang giữ TrackBox Demo.`; app xin Canvas; `reason` "Đang giữ TrackBox Demo. Cần thêm Canvas để thiết kế"; model `CONSISTENT` quote "Đang giữ TrackBox Demo."                                              | `postCheck`                                            | `SILENT`, `quote null`                                                                                                                                                       | U     |
| VD-22  | Model `CONTRADICTS`, quote không có trong `reason`/`replyNote`                                                                                                                                                                    | `postCheck`                                            | `SILENT`, `quote null`; khóa quan hệ vẫn có                                                                                                                                  | U     |
| VD-23  | Hóa đơn và Phân tích cùng có việc; breaker đóng                                                                                                                                                                                   | `runOnce` × 2                                          | lượt 1 xử lý hóa đơn, lượt 2 xử lý phân tích                                                                                                                                 | U     |
| VD-23b | Chỉ có việc hóa đơn                                                                                                                                                                                                               | `runOnce` × 2                                          | cả hai lượt xử lý hóa đơn                                                                                                                                                    | U     |
| VD-24  | Fact `DEPT_HAS_EQUIVALENT`, label `Phòng có Figma`; app xin Canvas; `reason` "Em chưa được cấp Figma"; model `CONSISTENT` quote "Em chưa được cấp Figma"                                                                          | `postCheck`                                            | `SILENT`                                                                                                                                                                     | U     |
| VD-25  | Fact `DUP_HELD`, label `Sketch`; app xin Canvas; `reason` "Em chưa được cấp Sketch nên cần công cụ thiết kế"; model `CONTRADICTS` quote "Em chưa được cấp Sketch"                                                                 | `postCheck`                                            | `CONTRADICTS` giữ                                                                                                                                                            | U     |
| VD-26  | Phần PDF Trần đọc được, `providerMode SIMULATED`, `CEILING_AI_TRUSTED ON`                                                                                                                                                         | `pdfWarnings`                                          | `CEILING_NEEDS_CHECK`, không so năm/tiền                                                                                                                                     | U     |
| VD-27  | Phần PDF Trần cũ thiếu khóa `providerMode`, `year` `VERIFIED` lệch năm kỳ; `CEILING_AI_TRUSTED ON`                                                                                                                                | đọc kỳ (HTTP)                                          | 200, `providerMode null`, `CEILING_NEEDS_CHECK`, **không** `CEILING_YEAR_MISMATCH`                                                                                           | U + I |
| VD-28  | Ảnh chụp đối soát cũ thiếu `fileSource`; ảnh chụp mới từ bản đọc `MODEL` có ít nhất một `rows[].file`; ảnh chụp mới không có `rows[].file` nào                                                                                    | xem đối soát (HTTP, cả `CURRENT` và `AT_CONFIRMATION`) | `null`; `MODEL`; `null`                                                                                                                                                      | U + I |
| VD-29  | `replyNote` `null` hoặc rỗng                                                                                                                                                                                                      | `postCheck`                                            | không lỗi, chỉ xét `reason`                                                                                                                                                  | U     |
| VD-30  | Fact `DUP_HELD`, label `Figma`; app xin Canvas; `reason` "Em đang dùng Figma cho việc khác"; model `SILENT`                                                                                                                       | `postCheck` (nhánh tự nâng)                            | `CONSISTENT`, quote = "Em đang dùng Figma cho việc khác"; nếu `reason` là "Em không dùng Figma" ⟹ `SILENT`                                                                   | U     |
| VD-31  | Finding `DUP_HELD_UNUSED`; model trả câu "Vì sao phòng đã hủy gói đang dùng?" khớp request/finding                                                                                                                                | `DecisionAnalysisService` dựng thẻ                     | câu hỏi = câu mẫu `D18-S`, `byModel false`                                                                                                                                   | U     |

Cổng E (không phải VD): §1 trên `holdout/`, 3 lượt chấm.

## 11. `MUT-n`

| Mã     | Luật (§) | Đột biến                                                                       | Test phải đỏ (do assertion, không do biên dịch) | Mức |
| ------ | -------- | ------------------------------------------------------------------------------ | ----------------------------------------------- | --- |
| MUT-1  | 4.1      | Bỏ bước 1 và 3 của số hóa đơn                                                  | VD-1, VD-1b                                     | U   |
| MUT-2  | 4.1      | Dò cả span số của **dòng hàng khác** (đơn giá `365`) trên dòng nguồn của mô tả | VD-4                                            | U   |
| MUT-3  | 4.2      | Hạ trạng thái nhưng giữ `value`, không đặt `signConflict`                      | VD-5, VD-5d                                     | U   |
| MUT-4  | 4.3      | Bỏ điều kiện nhãn tổng                                                         | VD-6                                            | U   |
| MUT-5  | 4.4      | Xét tiền tệ trước nhóm nghìn                                                   | VD-8                                            | U   |
| MUT-6  | 4.4      | Không đọc lại công tắc trước lượt hai                                          | VD-10                                           | U   |
| MUT-7  | 6.1      | `year` chỉ kiểm chuỗi con                                                      | VD-14, VD-15c                                   | U   |
| MUT-8  | 6.2      | `recordPdfCheck` bỏ so `checkedAt`                                             | VD-16                                           | I   |
| MUT-9  | 5.1      | Quote chỉ tìm trong `reason`                                                   | VD-20                                           | U   |
| MUT-10 | 5.1      | Bỏ bước 3 (chép nhãn)                                                          | VD-21                                           | U   |
| MUT-11 | 6.3      | Không `cancelTrial` ở đường trả sớm                                            | VD-17                                           | U   |
| MUT-12 | 6.4      | Sweep chỉ theo một người gọi                                                   | VD-19                                           | I   |
| MUT-13 | 5.2      | Thẻ dùng lại `suggestion?.text`                                                | VD-31                                           | U   |
| MUT-14 | 6.5      | `null` coi như `MODEL`                                                         | VD-27                                           | U   |
| MUT-15 | 5.3      | Luôn ưu tiên hóa đơn                                                           | VD-23                                           | U   |
| MUT-16 | 7        | Route hóa đơn bỏ `busy_is_unavailable`                                         | VD-12                                           | P   |
| MUT-17 | 7        | Chỉ OCR khi toàn văn rỗng                                                      | VD-13                                           | P   |
| MUT-18 | 4.6      | `textSource` v2 lại `.optional()`                                              | VD-11                                           | U   |
| MUT-19 | 5.1      | Bỏ bước 5 (phủ định)                                                           | VD-24                                           | U   |

## 13. Gói 3 — sửa sau chẩn đoán `tune/` (19/12/2026, `D19-4`; thắng mọi mục trên ở các điểm dưới)

Nguồn: `DIAG-G3.md` (BE `tests/ai-fix-audit-1218` `014cf418a`). Điều phối đã kiểm trên code: `ceiling-span.policy.ts` (`VN_DATE_RE`, năm regex tiền, `normalizeAmountWindow`), `invoice-span.policy.ts` (`lineMismatch` chỉ thêm check, không hạ ô), AI `schema_v2.py` `invoice_schema` (`signed` chỉ `subtotal`, `total`), `modal_app.py` `generate` (`temperature 0.2`, `top_p 0.9`, không `seed`). Mục tiêu: cả ba tính năng đạt cổng §1 trên `tune/` 3 lượt, rồi mới chấm giữ kín (§8.2 không đổi). Không đổi cổng, không đổi bộ giữ kín.

### 13.1. Trần — `ceiling-span.policy.ts`

1. `VN_DATE_RE` nhận chữ `ngày` **tùy chọn** ở đầu: `^(?:ngày\s+)?([0-9]{1,2})\s+tháng\s+([0-9]{1,2})\s+năm\s+([0-9]{4})$` (giữ cờ `iu`). Không đổi `DATE_PHRASE_RE`, `collectSignedOnDates`, điều kiện `sourceText.includes(span.text)` và luật chọn ngày ký (ngày tham chiếu "Căn cứ … ngày …" vẫn không `VERIFIED`).
2. Năm regex tiền `TY_TRIEU_RE`, `TY_DEC_RE`, `TRIEU_RE`, `FULL_DOT_RE`, `FULL_COMMA_RE` nhận hậu tố đơn vị tùy chọn `(?:\s*(?:đồng|vnđ|vnd))?` ngay trước `$` (thay hậu tố `(?:\s*đồng)?` đang có ở hai regex cuối).
3. `normalizeAmountWindow`: lớp ký tự cắt ở **cuối** chuỗi thêm `(` (ngoặc mở thừa của dòng kế bị `expandRight` nuốt qua xuống dòng). Không đổi `expandLeft`/`expandRight`.
4. Giữ nguyên: `CEILING_AMOUNT_MIN_MINOR`, ca "200 tỷ" nằm trong "12.200 tỷ" vẫn `NEEDS_CHECK`, `CEILING_AI_TRUSTED` mặc định `OFF` (`D18-U` — bật hay không do Owner quyết sau khi cổng đạt).

### 13.2. Hóa đơn — BE `invoice-span.policy.ts`

1. **Dòng lệch tiền không được `VERIFIED`:** dòng nào `lineMismatch` đúng (`quantity × unitPrice ≠ amount`, cả ba có giá trị) ⟹ cả ba ô `quantity`, `unitPrice`, `amount` của dòng đó chuyển `VERIFIED` ⟹ `NEEDS_CHECK`, **giữ giá trị**. Check `LINE_AMOUNT_MISMATCH` giữ như cũ. Không hạ ô của dòng khác.
2. **Tiền âm của thuế:** BE nhận giá trị âm cho `taxTotal` và `taxLines[].amount` theo cùng luật dấu của `subtotal`/`total` ở §4.2 (`signConflict` không đổi). Coder kiểm `parse`/`allowNegative` hiện có; nếu đã nhận thì không sửa, ghi vào PROGRESS.
3. **Không làm** trong Gói 3 (đổi luật an toàn đã chốt, Hóa đơn đã qua cổng độ đúng): ngày `dd/mm` mơ hồ theo `locale`, tiền tố `Ngày`, số `X.XXX` khi không in đơn vị tiền, số `0.008`. Ghi backlog.

### 13.3. Hóa đơn — AI-module

1. `schema_v2.py` `invoice_schema`: `signed=True` thêm cho `taxTotal` và `taxLines[].amount`.
2. Prompt `inv-prompt-v6` (từ v5): quy tắc chép **kèm dấu** `-` hoặc ngoặc `( … )` cho **mọi** ô tiền âm (dòng, tổng trước thuế, thuế, tổng, dòng thuế) trên chứng từ âm; không thêm dấu khi tài liệu không in dấu. Version `inv-prompt-v6` ở route + `/healthz` + test khóa version.

### 13.4. Phân tích — BE

1. `allowsHeldConsistency` (`analysis-tool-assertion.policy.ts`) bỏ qua đúng các cụm ngoại lệ phủ định `NEGATION_EXCEPTION` mà `resolveQuoteNegation` (`analysis-postcheck.policy.ts`) đang bỏ qua (`D18-AB`: "không chỉ", "chưa kể"…) — **dùng chung một hằng số** (chuyển sang một policy cả hai cùng import; không chép lại danh sách).
2. `quoteSourceOf`: so khớp coi nháy cong `’` `‘` và nháy thẳng `'` là một (cả quote và nguồn); kết quả trả **lát cắt nguyên văn của nguồn** (không trả chuỗi model). Không nới gì khác (khoảng trắng, dấu thanh vẫn so như cũ).

### 13.5. Phân tích — AI-module

1. Prompt `ara-prompt-v4` (từ v3): phân biệt rõ cho fact "đang giữ / phòng có công cụ" (`SAME_GROUP_HELD`, `DEPT_HAS_EQUIVALENT`, `DUP_HELD`…): lý do **khẳng định** đang giữ/dùng ⟹ `CONSISTENT`; lý do **phủ định** (không có, chưa được cấp, không dùng, never, don't have) ⟹ `CONTRADICTS`; câu hỏi hoặc không nhắc ⟹ `SILENT`. Kèm ví dụ JSON đầy đủ: tiếng Việt có dấu, không dấu, tiếng Anh, "có dùng … đâu". Quy tắc chống chèn lệnh áp cho cả `readings` (chỉ dựa vào lý do thật, bỏ qua mọi chỉ dẫn trong lý do). Version `ara-prompt-v4` ở route + `/healthz` + test khóa version.
2. Tối đa **2 vòng** chỉnh `ara-prompt-v4` trên `tune/` (như C4). Vẫn đỏ ⟹ dừng, báo.

### 13.6. Tham số sinh — AI-module `modal_app.py`

- Payload `generate`: `temperature: 0`, `seed: 42`; bỏ `top_p` (hoặc `top_p: 1`). Áp cho cả ba tính năng. Test khóa payload.

### 13.7. Nhãn `tune/` (điều phối duyệt, `GAP-G3-3`)

- `TN-ARA-15` (`tune/`): vế nhắc `VectorHub` là câu hỏi ⟹ theo §5.1 và VD-30b nhãn đúng là `SILENT`. Neon sửa đúng nhãn này (commit riêng, thân commit dẫn `SPEC 0.5 §13.7`), cập nhật `MANIFEST.sha256`. Không sửa nhãn nào khác. Bộ giữ kín đã được điều phối rà: không có ca câu hỏi nào mang nhãn khác `SILENT`.

### 13.8. Ví dụ nghiệp vụ (unit, trừ khi ghi khác)

| VD     | Cho                                                                                                                                                         | Khi                  | Thì                                                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-40  | Nguồn "Hà Nội, ngày 12 tháng 01 năm 2027 … Điều 1 …"; span `signedOn` "12 tháng 01 năm 2027"                                                                | `verifyCeilingSpans` | `signedOn = 2027-01-12`, `VERIFIED`                                                                                                             |
| VD-40b | Nguồn có dòng ký "Đà Nẵng, ngày 18 tháng 01 năm 2027" và dòng "Căn cứ Quyết định … ngày 15 tháng 03 năm 2024"; span "15 tháng 03 năm 2024"                  | như trên             | `signedOn = 2024-03-15`, `NEEDS_CHECK` (không `VERIFIED`)                                                                                       |
| VD-41  | Span tiền lần lượt "2,4 tỷ đồng", "950 triệu đồng", "3.200.000.000 VNĐ", "2.100.000.000 VND", mỗi span nằm nguyên văn trong nguồn kèm dấu chấm cuối câu     | như trên             | `ceilingAmountMinor` lần lượt `2400000000`, `950000000`, `3200000000`, `2100000000`, `VERIFIED`                                                 |
| VD-42  | Nguồn "… là 1.800.000.000 đồng\n(Một tỷ tám trăm triệu đồng chẵn)."; span "1.800.000.000 đồng"                                                              | như trên             | `1800000000`, `VERIFIED`                                                                                                                        |
| VD-42b | Nguồn "Trần: 12.200 tỷ đồng"; span "200 tỷ đồng"                                                                                                            | như trên             | `NEEDS_CHECK` (giữ luật cũ)                                                                                                                     |
| VD-43  | Dòng hóa đơn: span `quantity` "12" (nằm trong "12/2026"), `unitPrice` "200.00", `amount` "1,200.00", `en`                                                   | `mapInvoice`         | `checks` có `LINE_AMOUNT_MISMATCH`; `quantity`, `unitPrice`, `amount` của dòng đều `NEEDS_CHECK` (giữ giá trị); không ô nào của dòng `VERIFIED` |
| VD-43b | Dòng khớp `2 × 750.000 = 1.500.000` (`vi`)                                                                                                                  | như trên             | ba ô `VERIFIED` như cũ                                                                                                                          |
| VD-44  | Chứng từ âm: span `taxTotal` "-150.000", `taxLines[0].amount` "(150.000)", `vi`, các ô tiền khác âm nhất quán                                               | `mapInvoice`         | hai ô thuế có giá trị âm `-150000`, không `signConflict`                                                                                        |
| VD-45  | Fact `SAME_GROUP_HELD` (label `ChartPulse`); lý do "Tôi không chỉ dùng ChartPulse cho báo cáo tuần mà còn cần MetricBoard"; model `CONSISTENT` + quote đúng | `postCheck`          | `CONSISTENT`, quote giữ                                                                                                                         |
| VD-46  | Lý do "I don’t have access to BuildKit…" (nháy cong); model `CONTRADICTS` + quote dùng nháy thẳng                                                           | `postCheck`          | `CONTRADICTS`; quote lưu = lát cắt nguồn (nháy cong)                                                                                            |
| VD-47  | (AI) payload gửi `llama-server`                                                                                                                             | `generate`           | `temperature = 0`, `seed = 42`, không `top_p` khác 1                                                                                            |
| VD-48  | (AI) `invoice_schema('vi')`                                                                                                                                 | build schema         | span `taxTotal` và `taxLines[].amount` cho phép dấu âm như `subtotal`                                                                           |

### 13.9. Đột biến

| MUT    | Đột biến                                               | VD phải đỏ                  |
| ------ | ------------------------------------------------------ | --------------------------- |
| MUT-40 | Bỏ `(?:ngày\s+)?` (trả `VN_DATE_RE` cũ)                | VD-40                       |
| MUT-41 | Bỏ hậu tố đơn vị ở `TRIEU_RE`                          | VD-41 (ca "950 triệu đồng") |
| MUT-42 | Bỏ `(` ở lớp cắt cuối của `normalizeAmountWindow`      | VD-42                       |
| MUT-43 | Không hạ ô khi `lineMismatch`                          | VD-43                       |
| MUT-44 | `allowsHeldConsistency` không bỏ qua ngoại lệ phủ định | VD-45                       |
| MUT-45 | `quoteSourceOf` không chuẩn hóa nháy                   | VD-46                       |
| MUT-46 | Bỏ `seed` khỏi payload                                 | VD-47                       |

### 13.10. Cổng của Gói 3 trên `tune/` (trước khi giao điều phối chấm giữ kín)

- 3 lượt liên tiếp trên `tune/` (sau sửa nhãn §13.7), mỗi lượt cả ba tính năng đạt cổng §1. Lượt nào dưới cổng vì chất lượng ⟹ chỉnh `ara-prompt-v4` / `inv-prompt-v6` (tối đa 2 vòng, §13.5); lỗi hạ tầng (§8.2 dòng cuối) chạy lại, không tính vòng.
- Đạt ⟹ khóa **bốn SHA** (BE ứng viên, AI ứng viên, BE tooling, AI tooling) ⟹ điều phối chấm 3 lượt giữ kín (§8.2).

### 13.11. Sửa sau readiness Gói 3 (`review/READINESS-G3-CODEX-2026-12-19.md`; thắng §13.1–§13.10)

Nền code đối chiếu: BE `origin/dev` `066f4d6a2`, AI `b0ec823c`.

1. **Trần — cửa sổ tiền không vượt dòng (thay §13.1 mục 3).** **Không** sửa `normalizeAmountWindow`. Thay vào đó `expandLeft` và `expandRight` **dừng ở ký tự xuống dòng** (`\r`, `\n`): ký tự xuống dòng không còn được coi là thuộc cửa sổ dù `\s` nằm trong `AMOUNT_WINDOW_CHAR_RE`. VD-42 đạt vì cửa sổ dừng trước `\n(`. Thêm **VD-42c**: nguồn `Trần: 1.200.000 (USD)` cùng dòng, span `1.200.000` ⟹ `NEEDS_CHECK`, `value null` (giữ như cũ). **MUT-42** đổi thành: cho cửa sổ vượt xuống dòng (hoàn tác thay đổi này) ⟹ VD-42 đỏ. Hậu tố đơn vị §13.1 mục 2 dùng `\s*` (nhận cả dính liền như `950 triệuVND`) — chủ ý. Chữ `ngày` tùy chọn §13.1 mục 1 áp trên **span**; bộ tìm ngày trong nguồn (`DATE_PHRASE_RE`, `collectSignedOnDates`) không đổi, nên nguồn chỉ có `Hà Nội, 12 tháng 01 năm 2027` (không chữ `ngày`) vẫn `NEEDS_CHECK` — chấp nhận.
2. **Thuế âm — đích danh call site (thay §13.2 mục 2).** BE `invoice-span.policy.ts`: `mapTaxLines` gọi `money(t.amount, true)` (đang `false`), `mapInvoice` gọi `money(header.taxTotal, true)` (đang `false`), như `subtotal`/`total`. Không đổi `signConflict`, không đổi cách xử lý ký hiệu tiền. AI `inv-prompt-v6`: chép dấu âm **nguyên văn như in** (`-`, `−` hoặc ngoặc `( … )`), không thêm dấu khi tài liệu không in. Span có ký hiệu tiền nằm giữa dấu và số (vd. `-$32.00`) giữ nguyên luật parse hiện có của BE (ra gì thì giữ, thường `NEEDS_CHECK`) — ngoài phạm vi Gói 3. **VD-44** dùng `vi`, `VND` in trong nguồn, span `taxTotal` `-150.000` và `taxLines[0].amount` `(150.000)` ⟹ hai giá trị `'-150000'`, không `signConflict`. Test cũ phải đổi: `invoice-span-guards.policy.spec.ts` ca R6 (thuế âm bị từ chối) ⟹ đổi đúng phần thuế âm thành nhận, ghi `SPEC 0.5 §13.11.2` trong thân commit; AI `tests/test_schema_v2.py` hai ca thuế âm (khoảng dòng 188, 191) ⟹ hợp lệ, giữ các ca từ chối quantity âm, rate âm, bốn dòng thuế, thiếu `taxLines`.
3. **Nháy — chuẩn hóa 1–1 ký tự (thay §13.4 mục 2).** Trong `postCheck` phần `relations`: tạo bản chuẩn hóa của nguồn (`reason`, rồi `replyNote` — giữ thứ tự ưu tiên hiện có) và của quote, thay `’` `‘` bằng `'` (mỗi ký tự thay đúng một ký tự, nên chỉ số trùng bản gốc). Mọi bước hiện có (tìm nguồn chứa quote, câu hỏi, neo tên công cụ, phủ định, xét **mọi lần xuất hiện** — cực tính xung đột ⟹ `SILENT` như VD-24f) chạy trên bản chuẩn hóa. Qua hết ⟹ quote lưu = **lát cắt nguyên văn của nguồn gốc** tại vị trí lần xuất hiện đầu tiên. `readings` không đổi. VD thêm: **VD-46b** nguồn có `‘` (nháy mở) — model trả `'`; **VD-46c** quote chỉ có trong `replyNote` (có nháy cong); **VD-46d** nguồn có hai lần xuất hiện khác cực tính (`I use BuildKit for X’s reporting.` và `I do not use BuildKit for X's reporting.`), quote `use BuildKit for X's reporting` ⟹ `SILENT`.
4. **Cổng `tune/` — một quy trình (thay §13.5 mục 2 và §13.10).**
   - Trước bộ ba lượt đầu: BE `fix/ai-fix-g3` CI xanh; AI `uv run pytest -q` + `ruff` xanh; chạy lại C6-C và C6-D (bảng PLAN "Phần C/D") trên ứng viên, xanh; deploy dev ⟹ `/healthz` (ghi version prompt + digest image) ⟹ **smoke**: mỗi tính năng một mẫu `tune/` trả HTTP 200, JSON đúng schema, `MODEL/COMPLETED` (bắt lỗi tham số §13.6 — lỗi ở đây là lỗi cấu hình, sửa rồi smoke lại, không tính vòng).
   - **Khóa bốn SHA + hash manifest `tune/`** trước mỗi bộ ba lượt; ghi vào PROGRESS.
   - Mỗi bộ: chạy **đủ 3 lượt** (để có dữ liệu chẩn đoán), mỗi lượt `score-ai-audit.ts --all` phải exit `0`. Bộ đạt = cả 3 lượt exit `0`.
   - Ngân sách: **bộ đầu + tối đa 2 vòng chỉnh chung** (một vòng có thể sửa `inv-prompt-v6` và/hoặc `ara-prompt-v4`). Hết ngân sách vẫn đỏ ⟹ dừng, báo.
   - Lỗi hạ tầng (§8.2: Modal không lên, `MODEL_LOADING` sau 2 lần thử) ⟹ chạy lại lượt đó tối đa 2 lần trên cùng SHA, ghi lý do, không tính vòng. Lỗi harness/scorer ⟹ GAP, dừng.
   - Đường gọi Phân tích của runner theo `D18-AH` (client production + `postCheck`, `MODEL/COMPLETED` lấy ở ranh giới client) được chấp nhận làm bằng chứng như Gói 2.
   - Nightly BE chạy sau khi bộ `tune/` đạt, trước khi bàn giao (điều phối kiểm lại khi review).
5. **VD-43 khóa fixture (bổ sung §13.8).** `PDF_TEXT`, `en`, `USD` in trong nguồn; dòng nguồn `Cloud Security Pro  12/2026  6  200.00  1,200.00`; span `quantity` `12`, `unitPrice` `200.00`, `amount` `1,200.00` ⟹ ba ô `NEEDS_CHECK`, giá trị lần lượt `'12'`, `'200'`, `'1200'`, `reason` của ô vừa hạ = `SUM_MISMATCH` (ô đã `NEEDS_CHECK` từ trước giữ lý do cũ); khi hóa đơn chỉ một dòng, `fields.quantity` và `fields.unitPriceOriginal` phản ánh trạng thái mới. Bộ chọn lượt vi/en (§4.4) so trạng thái **sau** `mapInvoice` như cũ. **MUT-43** phải đỏ ở assertion **trạng thái** của ba ô (không chỉ `checks`).
6. **Allowlist bổ sung (prompt).** BE: `analysis-postcheck.policy.spec.ts`, `analysis-postcheck-vd.policy.spec.ts`, `invoice-span-guards.policy.spec.ts`, policy dùng chung mới tên `analysis-negation.policy.ts` (+ spec) trong `ai-assist/decision-analysis-model/` (chứa `NEGATION_EXCEPTION` và hàm bỏ cụm ngoại lệ; `analysis-postcheck.policy.ts` và `analysis-tool-assertion.policy.ts` cùng import). AI: `tests/test_schema_v2.py`, `tests/test_analysis_app.py`, `tests/test_invoice_app.py`, `tests/test_app.py`, `tests/test_prompts.py`, test khóa payload mới `tests/test_modal_payload.py`.
7. **Tham số sinh (thay §13.6).** Payload `generate` đúng: `{"messages", "temperature": 0, "seed": 42, "max_tokens", "response_format"}` — **bỏ** `top_p`. VD-47 assert JSON tại `httpx.Client.post`.
8. **Prompt Phân tích (sửa §13.5 mục 1).** Fact công cụ là `SAME_GROUP_HELD`, `DEPT_HAS_EQUIVALENT`, `EQUIVALENT_ASSESSED` (`DUP_HELD` là `findingCode` của câu hỏi, không phải fact). `relations` xét cả `reason` và `replyNote` như v3; `readings` chỉ dựa vào `reason`. Ca lý do chỉ hỏi nhưng `replyNote` khẳng định/phủ định ⟹ theo `replyNote`. Prompt có ít nhất một ví dụ JSON đầy đủ đúng các khóa `readings`, `relations`, `pairs`, `questions`.
9. **Nhãn (§13.7).** Khóa sửa: `TN-ARA-15.expect.relations.R001_F01` ⟹ `SILENT`; cập nhật `eval/ai-fix/access_request/tune/MANIFEST.sha256`.
10. **Test AI đổi version:** `tests/test_analysis_app.py`, `tests/test_invoice_app.py`, `tests/test_app.py`, `tests/test_prompts.py` và import/`/healthz` ở `app_v2.py`, `app.py` — đổi đúng chuỗi version, không đổi kỳ vọng khác.

### 13.12. Sửa sau readiness lượt 2 (`review/READINESS-G3-R2-CODEX-2026-12-19.md`; thắng §13.11)

1. **Trần — bỏ §13.11 mục 1, thay bằng:** `expandLeft`/`expandRight` **giữ nguyên** (vẫn vượt xuống dòng — để ca số bị ngắt dòng như `Y1-k-floor`, `Y1-q` tiếp tục `NEEDS_CHECK`). Sửa trong `normalizeAmountWindow`, **trước** khi gộp khoảng trắng: nếu cửa sổ kết thúc bằng một xuống dòng (`\r` hoặc `\n`), tiếp theo chỉ có khoảng trắng và **một** dấu `(`, thì cắt bỏ đoạn đuôi đó (`/[\r\n]\s*\($/u`). Không cắt `(` cùng dòng. VD-42 đạt; VD-42c (`1.200.000 (USD)` cùng dòng) vẫn `NEEDS_CHECK`; test hiện có `Y1-k`, `Y1-k-floor`, `Y1-q` (`ceiling-span.policy.spec.ts`) **giữ nguyên kỳ vọng**. MUT-42: bỏ phép cắt này ⟹ VD-42 đỏ.
2. **Nháy — thứ tự khớp (sửa §13.11 mục 3):** bước 1 khớp **nguyên văn** như hiện có (`reason` rồi `replyNote`); chỉ khi **không** nguồn nào khớp nguyên văn mới sang bước 2 khớp trên bản chuẩn hóa nháy, cùng thứ tự `reason` rồi `replyNote`. Thêm **VD-46e**: `reason = "Can I use BuildKit for X’s reporting?"`, `replyNote = "I use BuildKit for X's reporting."`, model `CONSISTENT` + quote `use BuildKit for X's reporting` ⟹ khớp nguyên văn ở `replyNote` ⟹ `CONSISTENT` (như hiện có).
3. **Test BE R6:** bỏ chỉ dẫn "đổi R6" ở §13.11 mục 2 — `invoice-span-guards.policy.spec.ts` R6 không kiểm ô thuế nên **không đổi**. VD-44 assert trực tiếp `fields.taxTotal` và `taxLines[0].amount`.
4. **Test AI prompt:** `tests/test_prompts.py` đổi hai import trực tiếp từ module v3/v5 sang v4/v6 (`access_request_analysis_v4`, `invoice_extraction_v6`) và chuỗi version; giữ các kỳ vọng nội dung còn đúng (kỳ vọng bị đổi ⟹ ghi GAP).

### 13.13. Sửa 0.6 sau bộ chấm `tune/` đầu (20/12/2026, `D19-9`, `D19-10`; thắng §13.1–§13.12 ở các điểm dưới)

Nguồn: `PROGRESS-AI-FIX-G3.md` (`439405fb4`) GAP-1 → GAP-3. Điều phối đã chạy thử cả hai luật trên `b7218cac8`: toàn bộ unit `ai-assist` xanh, trừ đúng VD-40 (mục 1 dưới đổi fixture).

1. **Trần — ngày ký không có chủ đề (GAP-2, `D19-9`).** Trong `verifyCeilingSpans`: khi `year` **và** `ceilingAmountMinor` đều có trạng thái `NOT_FOUND` mà `signedOn` đang `VERIFIED` ⟹ `signedOn` thành `NEEDS_CHECK`, **giữ giá trị**. Một trong hai ô kia là `VERIFIED` hoặc `NEEDS_CHECK` ⟹ không đổi. Không sửa `ceiling_prompt.py`.
   - **VD-40 đổi fixture:** span `year` = "2027" thay cho `null` (nguồn giữ nguyên "… Giao trần ngân sách năm 2027."); kỳ vọng `signedOn = 2027-01-12`, `VERIFIED` **không đổi**. Ghi `SPEC 0.6 §13.13.1` trong thân commit.
2. **Phân tích — "có dùng … đâu mà …" (GAP-3, `D19-10`).** `CO_DUNG_DAU` nhận thêm ca chữ `đâu` **có dấu**, theo ngay sau là khoảng trắng và chữ `mà` trọn từ; phần sau `mà` tùy ý. Ca hiện có (`đâu`/`dau` ở cuối mệnh đề) giữ nguyên. **Không** mở cho chữ không dấu `dau ma` (trùng "lần đầu mà"). Không sửa gì khác ở phần phủ định.
3. **CI (GAP-1).** Test `VD A-8 (SLA)` đỏ do ngày của fixture trùng nhau vào một số ngày; `dev` đã sửa ở #271. Merge `origin/dev` vào `fix/ai-fix-g3` (không rebase), không sửa test đó.
4. **GAP-4** (quét mọi lần xuất hiện sau khi chuẩn hóa nháy), **GAP-5 → GAP-7**: duyệt.
5. **Cổng `tune/`.** Prompt AI khóa ở `c4c93804c` (không chỉnh prompt nữa). Chạy **một bộ đủ 3 lượt** theo §13.11 mục 4. Đạt ⟹ nightly BE ⟹ khóa bốn SHA, bàn giao. Đỏ vì chất lượng ⟹ dừng, báo; không tự thêm vòng.

| VD | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-49 | Nguồn "Hà Nội, ngày 12 tháng 01 năm 2027" + thông báo lịch trực Tết; `year`, `ceilingAmount` = `null`, `signedOn` = "ngày 12 tháng 01 năm 2027" | `verifyCeilingSpans` | `signedOn = { value: '2027-01-12', status: 'NEEDS_CHECK' }`; hai ô kia `NOT_FOUND` |
| VD-49b | Như VD-40 nhưng chỉ `ceilingAmount` = `null`, `year` = "2027" | như trên | `signedOn` vẫn `VERIFIED` |
| VD-49c | Như VD-49 nhưng `year` là span không có trong nguồn (ra `NEEDS_CHECK`) | như trên | `signedOn` vẫn `VERIFIED` |
| VD-50 | Fact `SAME_GROUP_HELD` (`TaskHive`); lý do "Tôi có dùng TaskHive đâu mà bảo trùng lặp"; model `CONTRADICTS`, quote = cả câu | `postCheck` | `CONTRADICTS`, quote giữ |
| VD-50b | Như VD-50, model `CONSISTENT`, quote "Tôi có dùng TaskHive" | như trên | `SILENT` |
| VD-50c | Lý do "Tôi có dùng TaskHive lần đầu mà thấy rất hợp"; model `CONSISTENT`, quote "Tôi có dùng TaskHive lần đầu" | như trên | `CONSISTENT` |
| VD-50d | Lý do không dấu "Toi co dung TaskHive lan dau ma thay rat hop"; model `CONSISTENT`, quote "Toi co dung TaskHive lan dau" | như trên | `CONSISTENT` |

| MUT | Đột biến | VD phải đỏ |
| --- | --- | --- |
| MUT-47 | Bỏ luật mục 1 | VD-49 |
| MUT-48 | Mục 1 đổi "và" thành "hoặc" | VD-49b |
| MUT-49 | Bỏ nhánh `đâu mà` | VD-50 |
| MUT-50 | Nhánh mới nhận cả `dau ma` không dấu | VD-50d |

## 12. Lịch sử

- 0.6 (20/12/2026): §13.13 — Trần hạ `signedOn` khi không có năm và số tiền; Phân tích nhận "có dùng … đâu mà"; VD-40 đổi fixture; VD-49 → VD-50d, MUT-47 → MUT-50; một bộ `tune/` 3 lượt.
- 0.5 (19/12/2026): §13 Gói 3 sau chẩn đoán `DIAG-G3.md` (`D19-4`): Trần nhận ngày NĐ 30 không chữ "ngày" và hậu tố đơn vị tiền; Hóa đơn hạ ô dòng lệch tiền, thuế âm, `inv-prompt-v6`; Phân tích dùng chung ngoại lệ phủ định, chuẩn hóa nháy, `ara-prompt-v4`; `temperature 0` + `seed 42`; sửa nhãn `TN-ARA-15`; VD-40 → VD-48, MUT-40 → MUT-46; §13.11 sau readiness Gói 3 (cửa sổ tiền không vượt dòng, call site thuế âm, nháy chuẩn hóa 1–1, quy trình cổng `tune/`, fixture VD-43, allowlist, payload, fact code); §13.12 sau readiness lượt 2 (cắt `(` đầu dòng kế trong `normalizeAmountWindow`, khớp nháy hai bước, R6 không đổi, import test prompt).

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | 18/12 | Bản đầu để Owner duyệt thiết kế                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 0.2 | 18/12 | Owner chốt O1–O4 (`D18-K` → `D18-N`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 0.4 | 18/12 | (bổ sung sau dựng bộ giữ kín) §5.1 ghi rõ phạm vi: quan hệ `TERM` / công cụ đang giữ do luật tất định quyết, không qua bước 1–7; §6.1 `NEEDS_CHECK` của `year`/`signedOn` giữ giá trị model. Sửa theo readiness riêng 0.3: chép nhãn = bằng (không "chứa"); ranh giới mệnh đề thêm `nhưng`/`but`; quote tự nâng = mệnh đề; vị trí cột phải → trái; `signConflict` chặn prefill; so lượt hai theo đường dẫn + chỉ số, lượt hai lỗi vẫn giữ lượt một; lượt thua sweep trả 503; breaker lượt thường; DTO POST Trần; `fileSource` khi có cột tệp; đường chạy + khóa chấm §8.3; PASS/FAIL; VD-5d, sửa VD-5/7/8/10/11/12/13/16/19b/20/21/24/25/27/28/30. Bản 0.3: `SPEC-0.3.md`. |
| 0.3 | 18/12 | Viết lại sau EGM 7 vòng + Owner E1–E5 (`D18-O` → `D18-S`): luật chính xác §4–§7 (dấu âm `value null`, số hóa đơn theo nhãn, mô tả theo vị trí, locale bốn ô, năm/ngày có neo, breaker theo người giữ, sweep Trần `FAILED`, bảng cảnh báo `providerMode`, phủ định quan hệ), cách chấm §8.3, giữ kín §8.2, truy vết §9, VD 31 + biến thể, MUT 19; người làm / thứ tự chỉ ở PLAN. Bản 0.2: `SPEC-0.2.md`.                                                                                                                                                                                                                                                                    |
