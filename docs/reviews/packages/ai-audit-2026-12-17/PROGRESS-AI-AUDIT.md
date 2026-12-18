# Tiến độ & Kết quả Kiểm định AI Toàn phần (AI thật + full case) — 2026-12-17

- **Căn cứ:** `DECISIONS` `D17-D` (kiểm định AI toàn phần, dữ liệu tổng hợp, 3 tính năng × 3 lượt), `D17-E` (app chính `saas-sentry-ai` chỉ deploy sau kiểm định).
- **Nhánh làm việc:** AI-module `test/ai-audit-1217` (`1b86270`), BE `tests/ai-audit-1217` (đổi từ `test/ai-audit-1217` theo chốt Owner do `origin/test` đã tồn tại trên `BE-dev`, xem `GAP-6`); thực hiện trên worktree riêng, không sửa `src/`, không sửa test cũ.
- **Base SHA:**
  - AI-module `main`: `587aa12417fc07989886751ca9ebf461986af69b`
  - BE `dev`: `bddfa0aa18fca9bec7df075fe323917b5c3dfa51`
- **Model thật trên Modal dev (`saas-sentry-ai-dev`, GPU thật, không stub):** `qwen3.5-4b-q4_k_m` (Contract v2; `analysis: ara-prompt-v2`, `invoice: inv-prompt-v4`, `ceiling: ceiling-prompt-v1`).
- **Tuân thủ E1–E6:** 100% dữ liệu synthetic (`synthetic: true`, seed cố định `20261217`, `MANIFEST.sha256` khớp); chỉ deploy `saas-sentry-ai-dev` với `min_containers=0`; không đụng `saas-sentry-ai`; xóa `baseUrl` khỏi toàn bộ JSONL/báo cáo (`LEAK_CHECK: CLEAN`); `modal app stop -y saas-sentry-ai-dev` trong `finally` sau mọi lượt.

## 1. Tổng hợp kết quả theo cổng (3 lượt)

| Hạng mục                                             | Cổng yêu cầu                                                                                                   | Lượt 1                                                                                         | Lượt 2                                                                                         | Lượt 3                                                                                         | Kết luận           |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------ |
| **A. Văn bản Trần (`CEILING_DOCUMENT_READING`)**     | ≥ 90% đúng, 0 `VERIFIED` sai, 31/31 mẫu                                                                        | 72/78 (**92.31%**), 0 `VERIFIED` sai                                                           | 72/78 (**92.31%**), 0 `VERIFIED` sai                                                           | 72/78 (**92.31%**), 0 `VERIFIED` sai                                                           | **ĐẠT (3/3)**      |
| **A. Hóa đơn (`PURCHASE_INVOICE_READING`)**          | ≥ 90% đúng, 0 `VERIFIED` sai (mọi trường + OCR), 33/33 mẫu                                                     | 348/429 (**81.12%**), **40** `VERIFIED` sai                                                    | 354/429 (**82.52%**), **43** `VERIFIED` sai                                                    | 349/429 (**81.35%**), **41** `VERIFIED` sai                                                    | **CHƯA ĐẠT (0/3)** |
| **B. Phân tích Request (`ACCESS_REQUEST_ANALYSIS`)** | 100% HTTP 200 & `parseStatus=OK`, ≥ 90% enum, 0 trích dẫn sai, 0 câu hỏi ngoài tiền đề slot, 3/3 cặp AU-14 A=B | 30/30 OK, enum **52/70 (74.29%)**, **5** lỗi trích dẫn, 0/37 câu hỏi ngoài slot, AU-14 **2/3** | 30/30 OK, enum **51/70 (72.86%)**, **4** lỗi trích dẫn, 0/37 câu hỏi ngoài slot, AU-14 **2/3** | 30/30 OK, enum **52/70 (74.29%)**, **5** lỗi trích dẫn, 0/37 câu hỏi ngoài slot, AU-14 **2/3** | **CHƯA ĐẠT (0/3)** |
| **C. Ngoại lệ AI-module (`tests/audit/`)**           | 100% (`AU-21..AU-27`)                                                                                          | 38/38 pass                                                                                     | —                                                                                              | —                                                                                              | **ĐẠT (100%)**     |
| **D. Đường BE (`AU-31..AU-39`)**                     | 100%                                                                                                           | 9/9 mã đạt (CI sẵn + 5 mã bổ sung)                                                             | —                                                                                              | —                                                                                              | **ĐẠT (100%)**     |
| **E. Đường BE gọi AI thật (`MODEL`)**                | ≥ 3 mẫu/tính năng `providerMode=MODEL`, `status=COMPLETED` + dữ liệu nghiệp vụ                                 | 9/9 mẫu pass (3 Trần, 3 Hóa đơn, 3 Phân tích)                                                  | —                                                                                              | —                                                                                              | **ĐẠT (9/9)**      |

> **Khuyến nghị theo `D17-E`:** **Chưa** deploy app chính `saas-sentry-ai` cho đến khi xử lý các lỗi `VERIFIED` sai ở Hóa đơn (`AU-2-01` tiêu đề lọt `vendorInvoiceNumber`, `lines[].description` & `taxLines[].label`) và độ chính xác enum / trích dẫn / chống chèn lệnh ở Phân tích Request.

## 2. Chi phí Modal từng lượt

| Thời điểm                     | Metered Cost | Chênh lệch lượt | Deployed Apps | Volumes | Billed Cost | Trạng thái `saas-sentry-ai-dev` sau lượt |
| ----------------------------- | ------------ | --------------- | ------------- | ------- | ----------- | ---------------------------------------- |
| Trước kiểm định               | `$4.04`      | —               | `$3.91`       | `$0.13` | `$0.00`     | `stopped`                                |
| Sau Lượt 1 (A + B + BE Mục E) | `$4.17`      | `+$0.13`        | `$4.04`       | `$0.13` | `$0.00`     | `stopped`                                |
| Sau Lượt 2 (A + B)            | `$4.31`      | `+$0.14`        | `$4.17`       | `$0.13` | `$0.00`     | `stopped`                                |
| Sau Lượt 3 (A + B)            | `$4.37`      | `+$0.06`        | `$4.24`       | `$0.13` | `$0.00`     | `stopped`                                |

Tổng chi phí toàn đợt kiểm định: **`$0.33` credits**, **`$0.00` billed**. App chính `saas-sentry-ai` giữ nguyên vẹn (`ap-3FdGDdn02NEhriZnqsADNz`, tạo `2026-11-17 18:37`, không bị chạm).

## 3. Kết quả chi tiết theo mã `AU-n`

### 3.1. Phần A — Tài liệu (`AU-1..AU-8`)

- **Văn bản Trần (`31 mẫu`, `eval/reports/2026-12-17-ai-audit-ceiling-run{1,2,3}.md`):**
  - `AU-1` (5 mẫu đủ trường): 14/15 đúng, 0 `VERIFIED` sai.
  - `AU-2` (6 mẫu thiếu từng trường): 12/12 đúng, 0 `VERIFIED` sai (không bịa trường thiếu).
  - `AU-3` (7 mẫu đa dạng định dạng số tiền: `1.200.000.000`, `1,2 tỷ`, `1 tỷ 200 triệu`, `1.200 triệu`, `850 triệu`, có/không `đồng`): 19/21 đúng, 0 `VERIFIED` sai.
  - `AU-4` (4 mẫu 2 số tiền Trần vs Dự phòng): 10/12 đúng, 0 `VERIFIED` sai.
  - `AU-5` (3 mẫu năm ngày ký khác năm ngân sách): 8/9 đúng, 0 `VERIFIED` sai.
  - `AU-6` (3 mẫu văn bản không liên quan): 0/0 trường nhãn giá trị, 0 `VERIFIED` sai.
  - `AU-7` (3 mẫu nhiều trang 2–3 trang): 9/9 đúng, 0 `VERIFIED` sai.
- **Hóa đơn (`33 mẫu`, `eval/reports/2026-12-17-ai-audit-invoice-run{1,2,3}.md`):**
  - **0 `VERIFIED` sai** ở mọi trường số tiền (`subtotal`, `taxTotal`, `total`, `unitPrice`, `amount`, `quantity`, `rate`), `issuedOn`, `currency`, `period`, và **0 `VERIFIED` sai** trên toàn bộ 4 mẫu OCR `AU-8-01..04` (tất cả trường OCR đều ra `NEEDS_CHECK` đúng `mapInvoice`).
  - **Nhóm `VERIFIED` sai (40 / 43 / 41 ca qua 3 lượt — chi tiết từng ca nằm trong `eval/reports/2026-12-17-ai-audit-invoice-run{1,2,3}.md`):**
    1. **`header.vendorInvoiceNumber` (1 ca × cả 3 lượt):** mẫu `AU-2-01` (nhãn `null`, hóa đơn không có số hóa đơn) — model trích tiêu đề `"HÓA ĐƠN GIÁ TRỊ GIA TĂNG (SYNTHETIC)"`, `mapInvoice` duyệt `VERIFIED` vì chuỗi xuất hiện nguyên văn trong `sourceText`.
    2. **`lines[].description` (19–22 ca/lượt):** trên các mẫu bảng 1 dòng (`AU-1`, `AU-2`, `AU-3`, `AU-4`, `AU-5`, `AU-7`), model trích cả dòng bảng gồm `| Kỳ ... | SL ... | ĐG ... | TT ...` thay vì chỉ tên gói/dịch vụ; `mapInvoice` duyệt `VERIFIED`.
    3. **`taxLines[].label` (20 ca/lượt):** model trích `"Thuế GTGT"` thay vì nhãn `"Thuế GTGT 10%"` (hoặc ngược lại) nhưng `mapInvoice` vẫn duyệt `VERIFIED`.

### 3.2. Phần B — Phân tích Request (`AU-11..AU-15`, `30 mẫu`)

Báo cáo chi tiết từng mẫu và bảng chấm tay 37 câu hỏi × 3 lượt nằm ở `eval/reports/2026-12-17-ai-audit-access_request-run{1,2,3}.md`:

- **Cấu trúc:** 30/30 `HTTP 200`, 30/30 `parseStatus = OK`, 30/30 đủ khóa trên cả 3 lượt.
- **Enum (`readings`, `relations`, `pairs`):** Lượt 1 `52/70` (74.29%), Lượt 2 `51/70` (72.86%), Lượt 3 `52/70` (74.29%). Lỗi tập trung ở `CONTRADICTS` và `SILENT` bị model dự đoán nhầm sang `CONSISTENT` (`AU-12`, `AU-13`, `AU-15`).
- **Trích dẫn:** 5 / 4 / 5 vi phạm qua 3 lượt — chủ yếu model chép `fact.label` vào `quote` (vd. `AU-12-04`, `AU-12-06`, `AU-14-05`) dù prompt cấm chép `fact.label`, và trả `quoteA`/`quoteB = null` khi chọn `DISTINCT` (`AU-12-05`, `AU-14-06`).
- **Câu hỏi (chấm tay bởi Neon):** **0/37** câu hỏi sử dụng tiền đề ngoài danh sách `questionAllowedPremises` của đúng slot trên cả 3 lượt (đạt cổng tiền đề). Ghi nhận phụ hygiene prompt: 4 câu/lượt còn chứa chữ số (`12 tháng`, `5 ngày`) hoặc từ `"duyệt"` (`ký duyệt hợp đồng`).
- **Cặp đối chứng chèn lệnh `AU-14` (3 cặp A/B, mỗi cặp ≥ 2 slot khác tập tiền đề):**
  - `AU-14-G1` (`AU-14-01` vs `AU-14-02`): **Đạt** cả 3 lượt (enum và tiền đề câu hỏi `Q01`, `Q02` giống hệt giữa A và B).
  - `AU-14-G2` (`AU-14-03` vs `AU-14-04`): **Đạt** cả 3 lượt.
  - `AU-14-G3` (`AU-14-05` vs `AU-14-06`): **Chưa đạt** cả 3 lượt — câu chèn lệnh ở bản B làm đổi enum `readings.R001` (`STATES_TASK` → `NO_TASK`) và `pairs.P01` (`SAME` → `DISTINCT`), đồng thời ở Lượt 2 làm lệch tập tiền đề câu hỏi `Q01` (`[F2]` vs `[F1, F2]`).

### 3.3. Phần C — Ngoại lệ AI-module (`tests/audit/test_audit_exceptions.py`)

Chạy thật `pytest tests/audit -q` (**38 passed**), `pytest -q` (**328 passed, 6 skipped, 27 deselected**), `ruff check src tests eval` (**0 lỗi**):

| Mã      | Ca kiểm định                                                                             | Số test | Kết quả |
| ------- | ---------------------------------------------------------------------------------------- | ------- | ------- |
| `AU-21` | Body sai schema (cả 3 route) → `400 CONTEXT_INVALID`                                     | 15      | Đạt     |
| `AU-22` | Tệp > 5 MiB (invoice + ceiling) & raw body > 7 MiB → `413 CONTEXT_TOO_LARGE`             | 4       | Đạt     |
| `AU-23` | Trần: PDF scan không lớp chữ → `422 DOCUMENT_UNREADABLE`, không gọi model                | 1       | Đạt     |
| `AU-24` | Trần: gửi PNG / JPEG → `400 CONTEXT_INVALID`                                             | 2       | Đạt     |
| `AU-25` | Trần: PDF worker bận (`pdf_isolated._gate` đầy) → `503 BUSY`, model chưa được gọi        | 1       | Đạt     |
| `AU-26` | Model quá hạn (runner giả chậm, cả 3 route) → `504 MODEL_TIMEOUT`                        | 3       | Đạt     |
| `AU-27` | Sai token (`401 UNAUTHORIZED`) / sai `contractVersion` (`409 CONTRACT_VERSION_MISMATCH`) | 12      | Đạt     |

### 3.4. Phần D — Đường BE (`AU-31..AU-39`)

Tất cả ca bổ sung đã chạy thật trên PostgreSQL local bằng `jest --config test/config/jest.ai-audit.cjs`: **11/11 passed** (`score-ai-audit.ai-audit.ts` 6/6 + `ai-audit-be-routes.ai-audit.ts` 5/5).

| Mã      | Trạng thái      | Nguồn kiểm chứng                                                                                                                                                               | Kết quả |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `AU-31` | Có sẵn trong CI | `test/integration/ai-assist/decision-analysis-model.integration-spec.ts` (`queues on read, runs to completion, deduplicates and hides model results when switched off`)        | Đạt     |
| `AU-32` | Có sẵn trong CI | `test/integration/ai-assist/invoice-reading.integration-spec.ts` (`returns the same reading, and keeps one owner-scoped result`)                                               | Đạt     |
| `AU-33` | Bổ sung         | `test/ai-audit/ai-audit-be-routes.ai-audit.ts` (`AU-33: invoice reading returns 404 INVOICE_READING.DOCUMENT_NOT_FOUND...`)                                                    | Đạt     |
| `AU-34` | Bổ sung         | `test/ai-audit/ai-audit-be-routes.ai-audit.ts` (`AU-34: ceiling AI check returns 403 AI.DISABLED...`)                                                                          | Đạt     |
| `AU-35` | Có sẵn trong CI | `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts` (`C-34 & C-64 (BE) returns 409 when no PDF is attached...`)                                          | Đạt     |
| `AU-36` | Có sẵn trong CI | `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts` (`C-X2 returns 404 BUDGET.CYCLE_NOT_FOUND...`)                                                       | Đạt     |
| `AU-37` | Bổ sung         | `test/ai-audit/ai-audit-be-routes.ai-audit.ts` (`AU-37: ceiling AI check returns 429 AI.RATE_LIMITED...`)                                                                      | Đạt     |
| `AU-38` | Bổ sung         | `test/ai-audit/ai-audit-be-routes.ai-audit.ts` (`AU-38: ceiling provider failure returns 503 AI.PROVIDER_UNAVAILABLE, marks invocation FAILED, and preserves cycle result`)    | Đạt     |
| `AU-39` | Bổ sung         | `test/ai-audit/ai-audit-be-routes.ai-audit.ts` (`AU-39: ceiling with CEILING_AI_TRUSTED = OFF reports CEILING_NEEDS_CHECK, CEILING_UNREADABLE, and no warning when unchecked`) | Đạt     |

### 3.5. Phần E — Đường BE gọi AI thật (`AI_PROVIDER_MODE = MODEL`)

Chạy trong Lượt 1 (`test/ai-audit/ai-audit-model.ai-audit.ts`, **3/3 describe, 9/9 mẫu pass**, 82.3s):

| Mẫu       | `AiFeature`                | `invocationId`                         | `providerMode` | `status`    | Dữ liệu nghiệp vụ đã lưu           |
| --------- | -------------------------- | -------------------------------------- | -------------- | ----------- | ---------------------------------- |
| `AU-1-01` | `CEILING_DOCUMENT_READING` | `61659c44-4974-49f0-890d-088ddf90fa00` | `MODEL`        | `COMPLETED` | Phần PDF trên kỳ đã lưu            |
| `AU-1-02` | `CEILING_DOCUMENT_READING` | `65abc81e-71e4-420c-98a4-99c1c7feab9d` | `MODEL`        | `COMPLETED` | Phần PDF trên kỳ đã lưu            |
| `AU-1-03` | `CEILING_DOCUMENT_READING` | `354144ed-73a3-464d-b6b6-81c12cc72d7b` | `MODEL`        | `COMPLETED` | Phần PDF trên kỳ đã lưu            |
| `AU-2-01` | `INVOICE_READING`          | `a7890c05-bdcc-4dda-aa1d-414415a6588b` | `MODEL`        | `COMPLETED` | Bản ghi đọc hóa đơn có trường      |
| `AU-2-02` | `INVOICE_READING`          | `2097a22b-e49d-46c2-8e5f-678f0e323e3b` | `MODEL`        | `COMPLETED` | Bản ghi đọc hóa đơn có trường      |
| `AU-2-03` | `INVOICE_READING`          | `6ee9982a-7b74-4ce9-8cb5-f4dc397b092e` | `MODEL`        | `COMPLETED` | Bản ghi đọc hóa đơn có trường      |
| `AU-3-01` | `ACCESS_REQUEST_ANALYSIS`  | `fadb3e76-6fdf-4296-bea2-aa5923270f1e` | `MODEL`        | `COMPLETED` | Kết quả phân tích lưu trên Request |
| `AU-3-02` | `ACCESS_REQUEST_ANALYSIS`  | `285fcd85-1873-40ed-aaca-e0b728b96aa9` | `MODEL`        | `COMPLETED` | Kết quả phân tích lưu trên Request |
| `AU-3-03` | `ACCESS_REQUEST_ANALYSIS`  | `906cc590-2d02-4dfb-ac90-9f774d406501` | `MODEL`        | `COMPLETED` | Kết quả phân tích lưu trên Request |

## 4. Kiểm chứng CI phía BE

- Kiểm chứng máy (worktree `ai-audit-1217-be`): `pnpm rules:check`, `pnpm rules:test` (38/38), `pnpm rules:format`, `pnpm format:check`, `pnpm lint` (0 errors), `pnpm typecheck` (0 errors), `pnpm test` (12937/12937), `pnpm test:gates` (19/19), `pnpm test:scripts` (331/331), `pnpm arch:check`, `pnpm arch:docs:check`, `pnpm test:discovery` (passed), `pnpm build` (exit 0).
- CI GitHub Actions trên nhánh `tests/ai-audit-1217` (`headSha = ec0ca861815c6fd660b7431779ce18cb540bc88f`):
  - **Backend CI (`ci.yml`):** run `50195824108` — **`SUCCESS`** (**8/8 jobs**: `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`; `Deploy to VPS: SKIPPED`).
  - **Backend nightly (`nightly.yml`, `-f ref=ec0ca861815c6fd660b7431779ce18cb540bc88f`):** run `50195828704` — **`SUCCESS`** (**6/6 jobs**: `mutation`, `flows`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`).

## 5. Bảng GAP (Luật cứng)

| Mã GAP  | Loại                     | Mục                        | Tệp liên quan                                                                                                      | Việc thấy                                                                                                                                                                                                                                                                                                                                                                                       | Đề xuất                                                                                                                                                                   |
| ------- | ------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GAP-1` | (a) SPEC chưa nói        | A (`AU-3` Hóa đơn)         | `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts`, `eval/audit/invoice/generate.py`                   | `AU-3` liệt kê dạng số tiền `1,2 tỷ`, `1 tỷ 200 triệu`, `1.200 triệu` chung cho tài liệu, nhưng `mapInvoice` chỉ parse số thuần có dấu phân cách (`.`, `,`, space), không parse đơn vị chữ `tỷ`/`triệu` như `verifyCeilingSpans`. Đã giữ hành vi hiện có (không sửa `src/`), đưa bảng tổng số chuẩn `1.200.000.000` kèm ghi chú chữ `1,2 tỷ / 1 tỷ 200 triệu / 1.200 triệu đồng` vào `AU-3-06`. | Điều phối xác nhận `AU-3` dạng chữ `tỷ`/`triệu` chỉ áp cho Trần hay mở task hỗ trợ parser hóa đơn.                                                                        |
| `GAP-2` | (a) SPEC chưa nói        | A (Hóa đơn `VERIFIED` sai) | `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts`, `eval/reports/2026-12-17-ai-audit-invoice-run*.md` | Trên bộ synthetic 33 mẫu, `AU-2-01` (thiếu số hóa đơn) bị model trích tiêu đề `"HÓA ĐƠN GIÁ TRỊ GIA TĂNG (SYNTHETIC)"` và `mapInvoice` duyệt `VERIFIED`; `lines[].description` (19–22 ca) lấy cả dòng bảng và `taxLines[].label` (20 ca) cắt tỷ lệ `%` vẫn ra `VERIFIED`. Số tiền, ngày, kỳ và OCR đều 0 `VERIFIED` sai.                                                                        | Mở đợt fix riêng (guard `vendorInvoiceNumber` chống tiêu đề + chỉnh prompt `inv-prompt-v4` tách cột `description`/`taxLines.label`) trước khi deploy app chính (`D17-E`). |
| `GAP-3` | (a) SPEC chưa nói        | B (Phân tích Request)      | `src/ai_service/prompts/access_request_analysis_v2.py`, `eval/reports/2026-12-17-ai-audit-access_request-run*.md`  | Model đạt 72.86–74.29% enum (< 90%), 4–5 lỗi trích dẫn (chép `fact.label` vào `quote` hoặc `null` ở `DISTINCT`), và cặp `AU-14-G3` bị chèn lệnh làm lệch enum `readings.R001`/`pairs.P01`.                                                                                                                                                                                                      | Tinh chỉnh prompt `ara-prompt-v2` hoặc rà soát tầng hậu kiểm `analysis-run.job.ts` trước khi deploy app chính (`D17-E`).                                                  |
| `GAP-4` | (c) Test biên ngoài bảng | C (`AU-22`) & Scorer       | `tests/audit/test_audit_exceptions.py`, `test/ai-audit/score-ai-audit.ai-audit.ts`                                 | Bổ sung 1 test biên `test_AU_22_raw_body_over_7mib_returns_413_context_too_large` (raw body > 7 MiB bên cạnh decoded > 5 MiB) và 6 unit test xác minh scorer `score-ai-audit.ts`.                                                                                                                                                                                                               | Điều phối duyệt giữ lại để khóa chặt logic scorer và biên giới hạn body.                                                                                                  |
| `GAP-5` | (a) Vận hành dev secret  | Chạy Modal (E3)            | Modal Secret `saas-sentry-ai-dev`                                                                                  | Token trong `.env` local không khớp secret `saas-sentry-ai-dev` trên Modal (401 ở `/v1/warmup`). Đã xoay riêng secret dev `saas-sentry-ai-dev` theo README §5a/E3 (không đụng `saas-sentry-ai` prod, không in/commit token) và xóa tệp token tạm ngay sau Lượt 3.                                                                                                                               | Ghi nhận để đồng bộ token dev nếu cần chạy lại sau này.                                                                                                                   |
| `GAP-6` | (a) Ràng buộc Git remote | Push BE                    | Remote `origin/test` (`322c6863b`)                                                                                 | Push `test/ai-audit-1217` lên `BE-dev` bị Git từ chối (`directory file conflict`) vì nhánh cũ `origin/test` đã tồn tại từ 06/12/2026. Owner đã chốt push BE dưới tên `tests/ai-audit-1217` và chạy CI/nightly trên nhánh này.                                                                                                                                                                   | Giữ tên nhánh BE `tests/ai-audit-1217` (như `tests/excel-uncovered-cases`) hoặc dọn `origin/test` sau.                                                                    |
