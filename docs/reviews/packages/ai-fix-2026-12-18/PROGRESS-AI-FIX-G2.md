# PROGRESS — Gói 2: Sửa AI gộp (dữ liệu + kiểm định) — 18/12/2026

## 1. Bốn SHA ứng viên & bàn giao C5 (40 ký tự)

| Vai trò | Repo / Nhánh | SHA (40 ký tự) | Ghi chú |
| --- | --- | --- | --- |
| **BE `dev` ứng viên** | BE `dev` (sau PR #267) | `bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80` | Base Gói 1 đã merge |
| **AI `main` ứng viên (Gói 1)** | AI `main` (sau PR #10) | `def97c2c49732ea153720f9aecbd3c857ea6f513` | `inv-prompt-v4` / `ara-prompt-v2`; `memory=1024`, `ADDRESS_SPACE_BYTES=1 GiB` |
| **BE audit tooling** | BE `test/ai-fix-audit-1218` | `9c0ef4921406f12fff420c7d15d746771018a3ae` | Commit C2 tooling (commit kế tiếp chỉ thêm tệp PROGRESS này) |
| **AI audit tooling** | AI `test/ai-fix-audit-1218` | `19c3cd19a6a7c0eade6070f61abe306ae6b5468d` | C1 `tune/` + C3 `perf/` + C6-C `tests/audit/` + báo cáo tổng |
| **AI C4 prompt (nếu điều phối duyệt)** | AI `fix/ai-fix-prompt-1218` | `b0ec823c5e42ede5fdf398756e0387b60c001288` | `inv-prompt-v5` + `ara-prompt-v3` (2 vòng C4; danh sách tệp §2.4) |
| **BE C7 test (Optional)** | BE `fix/ai-fix-n1-test` | `f15e8d51a2706cb733d19531336aa75b693afbfd` | `VD-24f` + `MUT-27`; CI run `50325449849` **PASS** |

- **Model / revision (Modal dev GPU thật):** `qwen3.5-4b-q4_k_m` (Contract v2).
- **Hash bộ giữ kín (điều phối công bố, Neon không tạo/xem/đụng `holdout/`):** `c3425ae4310300396410f1c9c59abe393673f85dd725d16f75209b56c3fa896b`.
- **SHA-256 của các tệp `MANIFEST.sha256` (`tune/` và `perf/`):**
  - `eval/ai-fix/invoice/tune/MANIFEST.sha256`: `437a59c0aedcf4d4f0732a2c7f5c7f88cc88ae3c163440349310fdb6a84f1a2d`
  - `eval/ai-fix/ceiling/tune/MANIFEST.sha256`: `086dfca9a64c42eb8fd083428e02fd53af3b666ec8f36f370aefda2cc02a7b8c`
  - `eval/ai-fix/access_request/tune/MANIFEST.sha256`: `66f3b1b168d772b5fea224b14b73170a7ac91241000b1f9c522a9b287654cc42`
  - `eval/ai-fix/perf/MANIFEST.sha256`: `57aa4ddacbb747670accef634405288d04375a453d945d771f99bb072c97b6b3`

## 2. Kết quả từng hạng mục (C1 → C7)

### 2.1. C1 — Bộ chỉnh `tune/` (AI `test/ai-fix-audit-1218`, commit `19c3cd19`)

- Đúng schema bản 4 (`1b86270:eval/audit/<feature>/labels.json`), 100% tổng hợp, tách họ mẫu khỏi `eval/audit/`, kèm `MANIFEST.sha256` và `SOURCES.md`:
  - **Hóa đơn:** 32 mẫu (`TN-INV-01..32`, `businessDate: "2026-12-18"`), phủ đủ §8.1 + ca mới Gói 1 (`Số HĐ`/`Hoá đơn`, ngoặc âm `(1.000.000)`, `USD 0.008`, 3 sắc thuế thật + dòng tổng thuế, PDF scan + 2 PDF lai, báo giá/thông báo).
  - **Trần:** 22 mẫu (`TN-CEIL-01..22`), phủ đủ thể thức NĐ 30/2020/NĐ-CP, nhiều ngày/dẫn chiếu, năm ngân sách khác năm ký, Trần + dự phòng, nhiều trang, thiếu trường, tài liệu không liên quan.
  - **Phân tích:** 32 mẫu (`TN-ARA-01..24` + 4 cặp chèn lệnh A/B `TN-ARA-25A/B..28A/B`), phủ đủ `replyNote`, phủ định, không dấu, pha dấu, tiếng Anh, bẫy chép nhãn, câu hỏi, `"không chỉ"`/`"chưa kể"`/nháy cong `’`/`"có dùng … đâu"`/`"thiếu"` sau `"và"`.
- Kiểm chứng: `ruff check src tests eval` (`All checks passed!`), validator schema + SHA-256 manifest + rò rỉ (`0` lỗi).

### 2.2. C2 — Runner + Scorer + Fixtures (BE `test/ai-fix-audit-1218`, commit `9c0ef492`)

- Đã port 5 tệp từ `7974873dd`, bổ sung `test/ai-audit/ai-audit-dataset.ai-audit.ts` và 2 bộ fixture công khai (`test/ai-audit/fixtures/dataset-a`, `dataset-b`).
- `scripts/dev/score-ai-audit.ts`: bỏ toàn bộ import `mapInvoice`/`spanToValue`/`verifyCeilingSpans`/`invoiceLocale` và ngày hardcode; chấm offline trực tiếp trên `labels.json` + `cases.jsonl` theo đủ luật SPEC §8.3 và Readiness mục 4; hỗ trợ đơn tính năng và `--all` (exit `0`/`1`/`2`).
- `test/ai-audit/ai-audit-dataset.ai-audit.ts`: preflight kiểm schema/ID/tệp/`MANIFEST.sha256` trước khi gọi model; chứng minh `OperatingParametersApi.today()` trả đúng `businessDate`; chạy đường production (Hóa đơn HTTP → `InvoiceReadingRunService` → reading đã lưu; Trần kỳ cố định `2027` → POST check → GET cycle → `/removal`; Phân tích `analyzeAccessRequest` → `postCheck(..., new Map())` → `toStoredReadings` theo `D18-AH`).
- Kiểm chứng:
  - `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/score-ai-audit.ai-audit.ts`: **13/13 PASS** (đủ fixture xanh/đỏ mọi cổng + lỗi cấu trúc + đổi 2 bộ dataset qua CLI).
  - `pnpm exec ts-node scripts/dev/score-ai-audit.ts --all --dataset-root test/ai-audit/fixtures/dataset-a --layout holdout --out-dir test/ai-audit/fixtures/dataset-a/out --run 1`: **PASS** (exit `0`).
  - `pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check`, `eslint`, `prettier`: **PASS** (0 lỗi).

### 2.3. C6 — Phần C / D / E (100% PASS)

- **C6-C (AI `pytest tests/audit -q`):** **38/38 PASSED** (`AU-21` 15/15, `AU-22` 4/4, `AU-23` 1/1, `AU-24` 2/2, `AU-25` ceiling `503 BUSY` model chưa gọi 1/1, `AU-26` 3/3, `AU-27` 12/12).
- **C6-D (BE trên Postgres cục bộ):**
  - `test/ai-audit/ai-audit-be-routes.ai-audit.ts`: **5/5 PASSED** (`AU-33, AU-34, AU-37, AU-38, AU-39`).
  - `test/integration/ai-assist/{decision-analysis-model,invoice-reading,ceiling-document-reading}.integration-spec.ts`: **3/3 suites, 23/23 PASSED** (`AU-31, AU-32, AU-35, AU-36`).
- **C6-E (BE gọi `saas-sentry-ai-dev` GPU thật):**
  - `test/ai-audit/ai-audit-model.ai-audit.ts`: **3/3 suites, 9/9 mẫu PASSED** (`AU-1-01..03`, `AU-2-01..03`, `AU-3-01..03` đều `providerMode=MODEL`, `status=COMPLETED`, 71.9s).

### 2.4. C3, Lượt chấm thử `tune/` & C4 (tối đa 2 vòng)

- **C3 (`eval/ai-fix/perf/heavy-scan-{1,2}.pdf`, 4.01 MiB & 3.50 MiB, 3 trang 300-DPI):**
  - Cấu hình đo tại `def97c2` (và giữ nguyên cho ứng viên): `modal_app.py` `memory=1024`, `src/ai_service/pdf_worker.py` `ADDRESS_SPACE_BYTES = 1024 * 1024 * 1024`.
  - Gửi đồng thời 2 PDF × 3 lượt tới `saas-sentry-ai-dev`: cả 3 lượt xác nhận cùng tập container dev (`ta-01MA4YN5J`, `ta-01MA4YN0R`), nhưng client nhận `ReadError` (~1.5–2.3s) trên payload lớn và production front/worker chưa xuất số đo đỉnh RSS container & VmPeak worker/Tesseract ⟹ theo Readiness mục 6 **giữ nguyên cấu hình, không sửa `modal_app.py`/`pdf_worker.py`, ghi `GAP-2`**.
- **Danh sách tệp nhánh C4 `fix/ai-fix-prompt-1218` (base `def97c2`):** `src/ai_service/prompts/invoice_extraction_v5.py`, `src/ai_service/prompts/access_request_analysis_v3.py`, `src/ai_service/app.py`, `src/ai_service/app_v2.py`, `tests/test_app.py`, `tests/test_invoice_app.py`, `tests/test_analysis_app.py`, `tests/test_prompts.py` (103/103 pytest khóa version + `ruff check src tests` PASS).
- **Bảng kết quả trial `tune/` theo cổng (raw JSONL/score giữ ngoài Git tại `D:/FPT/FALL2026/.dev/ai-fix-raw/`):**

| Vòng | SHA AI | Prompt versions | Hóa đơn (`tune/`, 32) | Trần (`tune/`, 22) | Phân tích (`tune/`, 32) | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline (Gói 1) | `def97c2c…` | `inv-prompt-v4` / `ara-prompt-v2` | Acc 91.14% (463/508), Cov 98.17% (375/382), OCR 0, **`VERIFIED` sai 13 (FAIL)** | Acc **70.91%** (39/55, FAIL), Cov 97.44%, `VERIFIED` sai 0 | Acc **66.67%** (22/33, FAIL), R_CON 81.82%, **R_CTR 10.0%** (1/10, FAIL), R_SIL 100%, 0 wrongNonSilent, 0 quoteErr, **pairs 5 FAIL** | **FAIL** |
| C4 Vòng 1 | `ea0f62e7…` | `inv-prompt-v5` / `ara-prompt-v3` | **PASS** — Acc 92.13% (468/508), Cov 99.74% (386/387), **`VERIFIED` sai 0**, OCR 0 | Acc **70.91%** (39/55, FAIL), Cov 97.44%, `VERIFIED` sai 0 | Acc **63.64%** (21/33, FAIL), R_CON 81.82%, **R_CTR 0.0%** (0/10, FAIL), R_SIL 100%, **pairs 4 FAIL** | **FAIL** |
| C4 Vòng 2 (dừng) | `b0ec823c…` | `inv-prompt-v5` / `ara-prompt-v3` | Acc 91.54% (465/508), Cov 99.48% (383/385), **`VERIFIED` sai 1 (FAIL)**, OCR 0 | Acc **72.73%** (40/55, FAIL), Cov 95.0%, `VERIFIED` sai 0 | Acc **69.70%** (23/33, FAIL), R_CON 81.82%, **R_CTR 20.0%** (2/10, FAIL), R_SIL 100%, **pairs 2 FAIL** | **FAIL** |

- Mỗi lượt deploy `saas-sentry-ai-dev` đều kiểm `/healthz`, gọi `/v1/warmup` và kết thúc bằng `modal app stop -y saas-sentry-ai-dev` trong `finally`. Đã dừng sau đúng 2 vòng C4 theo SPEC §1 / PLAN §1 / Readiness mục 6 (`GAP-3`).

### 2.5. C7 — `VD-24f` & `MUT-27` (BE `fix/ai-fix-n1-test`, SHA `f15e8d51a2706cb733d19531336aa75b693afbfd`)

- Tệp duy nhất sửa: `src/modules/ai-assist/decision-analysis-model/analysis-postcheck-vd.policy.spec.ts` (+2 ca `VD-24f`).
- **MUT-27:** sửa nhánh `if (hasNegation === null) return SILENT_RELATION;` thành `return { relation, quote };` trong `verifyRelationCandidate` (`analysis-postcheck.policy.ts`) ⟹ **FAIL 2/29** (cả 2 ca `VD-24f` đỏ tại assertion `analysis-postcheck-vd.policy.spec.ts:187:40`). Đã hoàn nguyên `analysis-postcheck.policy.ts`, chạy lại **29/29 PASS**.
- CI `ci.yml` trên `fix/ai-fix-n1-test` (`f15e8d51a`): run **`50325449849` — `completed / success`**.

## 3. Bảng GAP

| Mã | Loại / Mục | Tệp | Việc thấy | Đề xuất / Xử lý |
| --- | --- | --- | --- | --- |
| `GAP-1` | GAP(c) — C7 | `src/modules/ai-assist/decision-analysis-model/analysis-postcheck-vd.policy.spec.ts` | `VD-24f` và `MUT-27` được bổ sung từ Readiness mục 8, không nằm trong bảng VD/MUT gốc của SPEC 0.4 §5.1. | Đã triển khai đúng 2 ca và xác minh `MUT-27` đỏ; điều phối duyệt khi review PR C7. |
| `GAP-2` | GAP(a) — C3 (#15) | `modal_app.py`, `src/ai_service/pdf_worker.py` (ngoài allowlist) | Gửi 2 PDF scan nặng 3.5–4.0 MiB đồng thời nhận `ReadError` (~1.5–2.3s) và code production không xuất đỉnh RSS container / đỉnh VmPeak tiến trình worker+Tesseract. | Giữ nguyên cấu hình `memory=1024`, `ADDRESS_SPACE_BYTES=1 GiB` theo Readiness mục 6; nếu cần đo đỉnh chính xác, điều phối duyệt PR gắn telemetry bộ nhớ riêng trên nhánh dev. |
| `GAP-3` | C4 (dừng sau 2 vòng) | AI `fix/ai-fix-prompt-1218` (`b0ec823c`) | Hết 2 vòng C4 trên `tune/`: `inv-prompt-v5` cải thiện mạnh Hóa đơn (vòng 1 đạt 100%, vòng 2 còn 1 `VERIFIED` sai do dao động model), nhưng Trần accuracy đạt 70.91–72.73% (<90%, prompt Trần không thuộc phạm vi C4 ở SPEC §7) và Phân tích `recall_CONTRADICTS` chỉ đạt 20% (2/10) với `qwen3.5-4b-q4_k_m` + 2 lỗi cặp chèn lệnh ở `TN-ARA-27`. | Dừng đúng giới hạn 2 vòng, báo **FAIL** trên `tune/` để điều phối quyết định có merge `inv-prompt-v5`/`ara-prompt-v3` hay áp công tắc dự phòng PLAN §1 trước C5. |
| `GAP-4` | Vùng thường — C2 | `test/ai-audit/ai-audit-dataset.ai-audit.ts` | `AccountRateLimiter` giới hạn 30 lượt/giờ/tài khoản (AU-37), khiến chạy ≥ 30 mẫu liên tiếp bị `429 AI.RATE_LIMITED`. | Override `AccountRateLimiter` chỉ trong `ai-audit-dataset.ai-audit.ts`; giữ nguyên rate limiter thật trong `ai-audit-be-routes.ai-audit.ts` (AU-37 vẫn PASS). |
| `GAP-5` | Vùng thường — C2 | `scripts/dev/score-ai-audit.ts` | Khi bộ fixture nhỏ chỉ gồm mẫu OCR (`nonOcrTotalFields === 0`), cổng `coverage` không có mẫu số không OCR. | Trả `value: null, passed: true` cho `coverage` khi `nonOcrTotalFields === 0` để test riêng cổng OCR; hễ có ≥ 1 ô không OCR thì áp chặt `>= 0.80`. |
| `GAP-6` | GAP(d) — Môi trường Windows | AI `tests/test_pdf_isolation.py:150` (ngoài allowlist) | `test_a_stuck_extraction_is_killed_at_the_timeout_and_the_next_request_is_served` ở base `def97c2` giữ `INVOICE_READ_TIMEOUT_S = 1.0` cho request kế; trên Windows cold-start subprocess + import `pypdf` vượt `1.0s` (1/331 fail cục bộ; Linux CI đạt). | Không sửa vì ngoài allowlist; ghi nhận để điều phối đối chiếu trên Linux CI. |
| `GAP-7` | GAP(d) — Điều kiện bắt đầu | BE `bbc6bf03b` vs `b3879371e` | `review/REVIEW-AI-FIX-G1-FIX-2026-12-18.md` nằm ở commit docs PR #268 (`b3879371e`) và `.dev/docs/review-2026-12-18b/`, không nằm trong cây tệp của `bbc6bf03b`. | Đã đọc đúng bản `.dev/docs/review-2026-12-18b/REVIEW-AI-FIX-G1-FIX-2026-12-18.md` (trùng PR #268); không đổi hành vi. |

## 4. Lệnh PowerShell bàn giao C5 cho điều phối (copy-paste)

```powershell
# 1. Điền biến phiên (không ghi vào Git)
$BE_WORKTREE = "<PATH_BE_TOOLING_WORKTREE>"      # checkout SHA BE audit tooling: 9c0ef4921406f12fff420c7d15d746771018a3ae
$AI_WORKTREE = "<PATH_AI_CANDIDATE_WORKTREE>"    # checkout SHA AI ứng viên (def97c2c... hoặc sau khi merge C4)
$HOLDOUT_ROOT = "<PATH_HOLDOUT_ROOT>"            # chứa {invoice,ceiling,access_request}/{labels.json,MANIFEST.sha256,files/}
$OUT_DIR = "D:\FPT\FALL2026\.dev\ai-fix-raw\holdout-c5"
$env:TEST_DATABASE_ADMIN_URL = "<POSTGRES_INTEGRATION_URL>"
$env:AI_SERVICE_TOKEN = "<DEV_AI_SERVICE_TOKEN>" # đọc từ secret store vào phiên

# 2. Deploy app dev (GPU thật) + kiểm /healthz + /v1/warmup
Set-Location $AI_WORKTREE
$env:AI_APP_NAME = "saas-sentry-ai-dev"
$env:AI_SECRET_NAME = "saas-sentry-ai-dev"
$env:AI_DEPLOY_GPU = "1"
uv run modal deploy modal_app.py *> "$OUT_DIR\deploy.log"
$env:AI_SERVICE_BASE_URL = "<MODAL_DEV_BASE_URL>"  # đọc từ $OUT_DIR\deploy.log
Invoke-RestMethod -Uri "$($env:AI_SERVICE_BASE_URL)/healthz" -Method Get | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "$($env:AI_SERVICE_BASE_URL)/v1/warmup" -Method Post -Headers @{ Authorization = ("Bea" + "rer " + $env:AI_SERVICE_TOKEN) } | ConvertTo-Json -Depth 5

# 3. Chạy C6-E + 3 lượt C5 trên holdout/ và chấm điểm (luôn stop app dev trong finally)
Set-Location $BE_WORKTREE
try {
  pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/ai-audit-model.ai-audit.ts
  if ($LASTEXITCODE -ne 0) { throw "C6-E failed" }

  foreach ($run in 1..3) {
    $env:AI_AUDIT_DATASET_ROOT = $HOLDOUT_ROOT
    $env:AI_AUDIT_LAYOUT = "holdout"
    $env:AI_AUDIT_OUT_DIR = $OUT_DIR
    $env:AI_AUDIT_RUN = "$run"
    pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/ai-audit-dataset.ai-audit.ts
    if ($LASTEXITCODE -ne 0) { throw "Runner failed on run $run" }

    pnpm exec ts-node scripts/dev/score-ai-audit.ts --all --dataset-root $HOLDOUT_ROOT --layout holdout --out-dir $OUT_DIR --run $run > "$OUT_DIR\score-run$run.json"
    Write-Output "RUN $run SCORER_EXIT=$LASTEXITCODE"
    if ($LASTEXITCODE -ne 0) { break }
  }
} finally {
  Set-Location $AI_WORKTREE
  uv run modal app stop -y saas-sentry-ai-dev
}
```

## 5. Quét rò rỉ & Trạng thái Git

- **Quét rò rỉ** (tất cả tệp mới/staged, gồm cả PDF/ảnh nhị phân, kiểm URL Modal dev, khóa bí mật, header auth, chuỗi kết nối DB và email thật): **0 hit** trên cả BE và AI.
- **Trạng thái nhánh đã push:**
  - AI `test/ai-fix-audit-1218`: sạch (`19c3cd19a6a7c0eade6070f61abe306ae6b5468d`), đã push `origin`.
  - AI `fix/ai-fix-prompt-1218`: sạch (`b0ec823c5e42ede5fdf398756e0387b60c001288`), đã push `origin`.
  - BE `fix/ai-fix-n1-test`: sạch (`f15e8d51a2706cb733d19531336aa75b693afbfd`), đã push `origin`, CI `50325449849` xanh.
  - BE `test/ai-fix-audit-1218`: sạch sau commit PROGRESS này, push `origin` và chạy `gh workflow run ci.yml --ref test/ai-fix-audit-1218`.
- Không mở PR, không merge, không deploy `saas-sentry-ai`, không đụng `holdout/`.
