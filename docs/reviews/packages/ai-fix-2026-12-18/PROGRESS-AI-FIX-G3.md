# PROGRESS — Gói 3 (`ai-fix-g3`, SPEC 0.5 §13, §13.11, §13.12) — 19/12/2026

## 1. Bảng SHA và môi trường

| Vai trò | Repo / Nhánh | SHA (40 ký tự) | Ghi chú |
| --- | --- | --- | --- |
| **BE base** | BE `origin/dev` | `066f4d6a2425f1102eae9d858e05268f870197aa` | ≥ `1f8fe8887` |
| **BE ứng viên** | BE `fix/ai-fix-g3` | `b7218cac8b735ee01d40d5d1678d6b4d85148c2d` | Đã push `origin` |
| **AI base** | AI `fix/ai-fix-prompt-1218` | `b0ec823c5e42ede5fdf398756e0387b60c001288` | Base theo prompt |
| **AI ứng viên** | AI `fix/ai-fix-g3` | `c4c93804cce04c2878d7a864b922a937f0c76f4e` | Đã push `origin` (bản vòng chỉnh 1/2 `70a55b7`, đã revert vòng 2/2 `657699a`) |
| **AI tooling (`tune/`)** | AI `test/ai-fix-audit-1218` | `bd12de9535b2f7f300e5e5b1ddfe0d60199a4461` | Commit riêng sửa nhãn `TN-ARA-15` (§13.7) + commit báo cáo `2026-12-19-ai-fix-g3-tune.md` kế tiếp |
| **BE tooling** | BE `tests/ai-fix-audit-1218` | `014cf418a1ba136035522f99d57a75954724eb5a` | Commit kế tiếp chỉ thêm tệp PROGRESS này |

- **Model / revision (Modal dev GPU thật):** `qwen3.5-4b-q4_k_m`, Contract v2 (`temperature = 0`, `seed = 42`, không `top_p`).
- **Prompt versions (`/healthz`):** `inv-prompt-v6`, `ara-prompt-v4`, `ceiling-prompt-v1`.
- **Hash `MANIFEST.sha256` của `tune/`:**
  - `invoice`: `437a59c0aedcf4d4f0732a2c7f5c7f88cc88ae3c163440349310fdb6a84f1a2d`
  - `ceiling`: `086dfca9a64c42eb8fd083428e02fd53af3b666ec8f36f370aefda2cc02a7b8c`
  - `access_request`: `afca2b620e30c4e2074ef1465704646a40dcbe5612bd91a4362e2c6d8a556b7c`

## 2. Triển khai code, test (VD-40 → VD-48) và kiểm chứng

### 2.1. BE `fix/ai-fix-g3` (`b7218cac8`, 10/10 tệp trong allowlist)

- **Trần (§13.1, §13.12.1):** `ceiling-span.policy.ts` (`VN_DATE_RE` nhận `(?:ngày\s+)?`; 5 regex tiền nhận hậu tố `(?:\s*(?:đồng|vnđ|vnd))?`; `normalizeAmountWindow` cắt `/[\r\n]\s*\($/u` trước khi gộp khoảng trắng; giữ nguyên `expandLeft`/`expandRight`); `ceiling-span.policy.spec.ts` giữ nguyên `Y1-k`, `Y1-k-floor`, `Y1-q`, thêm `VD-40`, `VD-40b`, `VD-41`, `VD-42`, `VD-42b`, `VD-42c`.
- **Hóa đơn (§13.2, §13.11.2, §13.11.5, §13.12.3):** `invoice-span.policy.ts` hạ `VERIFIED -> NEEDS_CHECK` (`reason: 'SUM_MISMATCH'`, giữ `value`) cho `quantity`/`unitPrice`/`amount` trên dòng `lineMismatch` trong `mapLines` (trước khi dựng `fields.quantity`/`fields.unitPriceOriginal`); bật `money(..., true)` cho `taxLines[].amount` và `header.taxTotal`; `invoice-span.policy.spec.ts` thêm `VD-43`, `VD-43b`, `VD-44`; giữ nguyên `invoice-span-guards.policy.spec.ts` R6 (0 test cũ đổi kỳ vọng).
- **Phân tích (§13.4, §13.11.3, §13.11.6, §13.12.2):** tách `analysis-negation.policy.ts` (+ spec) chứa `NEGATION_EXCEPTION` + `stripNegationExceptions`; `analysis-tool-assertion.policy.ts` dùng chung `stripNegationExceptions` trong `allowsHeldConsistency`; `analysis-postcheck.policy.ts` khớp 2 bước cho `relations` (`matchQuoteSource`: nguyên văn `reason -> replyNote`, fallback chuẩn hóa `‘`/`’` -> `'` 1–1 ký tự, lưu lát cắt nguồn gốc tại lần xuất hiện đầu; chuẩn hóa nháy trong `resolveQuoteNegation`); thêm `VD-45`, `VD-46d` (`analysis-postcheck.policy.spec.ts`) và `VD-46`, `VD-46b`, `VD-46c`, `VD-46e` (`analysis-postcheck-vd.policy.spec.ts`).
- **Kiểm chứng cục bộ BE:**
  - `pnpm test`: **PASS** (1222/1222 suites, 12864/12864 tests, 0 test cũ đổi kỳ vọng)
  - `pnpm test:gates`: **PASS** (19/19 suites, 376/376 tests)
  - `pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check`, `pnpm format:check`, `eslint` 10 tệp: **PASS** (0 lỗi)
- **CI BE (`gh workflow run ci.yml --ref fix/ai-fix-g3`, run `50489349366`):**
  - **7/8 job PASS:** `select`, `quality` (13m57s), `e2e-smoke` (1m30s), `integration-inband` (6m44s), `integration (2)` (35m3s), `http-contract` (8m31s), `integration (3)` (27m46s).
  - **1 job FAIL ngoài phạm vi:** `integration (1)` đỏ duy nhất 1 test `test/integration/dashboards/revocation-sla.integration-spec.ts` (`VD A-8 (SLA): transfer effective on a Saturday...`) — xem `GAP-1`.

### 2.2. AI `fix/ai-fix-g3` (`c4c93804c`, 12/12 tệp trong allowlist)

- `src/ai_service/schema_v2.py`: bật `signed=True` cho `header.taxTotal` và `taxLines[].amount`; `tests/test_schema_v2.py` cập nhật 2 ca thuế âm thành hợp lệ (`SPEC 0.5 §13.11.2`) + thêm `test_vd48_...`.
- `src/ai_service/prompts/invoice_extraction_v6.py` (`inv-prompt-v6`), `src/ai_service/prompts/access_request_analysis_v4.py` (`ara-prompt-v4`), cập nhật `app.py`, `app_v2.py`, `tests/test_{analysis_app,invoice_app,app,prompts}.py`.
- `modal_app.py`: payload `Inference.generate` đúng 5 khóa (`temperature: 0`, `seed: 42`, bỏ `top_p`); thêm `tests/test_modal_payload.py` (`test_vd47_...`).
- **Kiểm chứng AI:** `pytest` (297 passed trên `4ccee4e`, 125 passed các suite liên quan trên `c4c9380`), `ruff check src tests eval modal_app.py` (`All checks passed!`).

### 2.3. C6-C và C6-D trên ứng viên (§13.11.4)

- **C6-C** (`pytest -q tests/audit` trên AI `fix/ai-fix-g3`): **38/38 PASSED** (4.81s).
- **C6-D** (BE `fix/ai-fix-g3` trên Postgres cục bộ):
  - `test/integration/ai-assist/{decision-analysis-model,invoice-reading,ceiling-document-reading}.integration-spec.ts`: **3/3 suites, 23/23 PASSED**.
  - `test/ai-audit/ai-audit-be-routes.ai-audit.ts`: **5/5 PASSED** (`AU-33, AU-34, AU-37, AU-38, AU-39`).

### 2.4. Bằng chứng đột biến MUT-40 → MUT-46 (đều đã hoàn tác, `git status` sạch)

| MUT | Đột biến | VD đỏ | Tệp : dòng | Expected vs Received |
| --- | --- | --- | --- | --- |
| `MUT-40` | Bỏ `(?:ngày\s+)?` ở `VN_DATE_RE` | `VD-40` | `ceiling-span.policy.spec.ts:180` | Expected `{ status: "VERIFIED", value: "2027-01-12" }`, Received `{ status: "NEEDS_CHECK", value: null }` |
| `MUT-41` | Bỏ hậu tố đơn vị ở `TRIEU_RE` | `VD-41` (`950 triệu đồng`) | `ceiling-span.policy.spec.ts:203` | Expected `{ status: "VERIFIED", value: "950000000" }`, Received `{ status: "NEEDS_CHECK", value: null }` |
| `MUT-42` | Bỏ `.replace(/[\r\n]\s*\($/u, '')` trong `normalizeAmountWindow` | `VD-42` | `ceiling-span.policy.spec.ts:212` | Expected `{ status: "VERIFIED", value: "1800000000" }`, Received `{ status: "NEEDS_CHECK", value: null }` |
| `MUT-43` | Bỏ hạ ô `lineMismatch` trong `mapLines` | `VD-43` | `invoice-span.policy.spec.ts:326` | Expected `{ status: "NEEDS_CHECK", value: "12", reason: "SUM_MISMATCH" }`, Received `{ status: "VERIFIED", value: "12" }` |
| `MUT-44` | `allowsHeldConsistency` không gọi `stripNegationExceptions` | `VD-45` | `analysis-postcheck.policy.spec.ts:381` | Expected `{ relation: "CONSISTENT", quote: "Tôi không chỉ dùng ChartPulse cho báo cáo tuần mà còn cần MetricBoard" }`, Received `{ relation: "SILENT", quote: null }` |
| `MUT-45` | `matchQuoteSource` bỏ bước 2 chuẩn hóa nháy | `VD-46` | `analysis-postcheck-vd.policy.spec.ts:392` | Expected `{ relation: "CONTRADICTS", quote: "I don’t have access to BuildKit" }`, Received `{ relation: "SILENT", quote: null }` |
| `MUT-46` | Xóa `"seed": 42` khỏi payload `Inference.generate` | `VD-47` | `tests/test_modal_payload.py:44` | Expected `payload["seed"] == 42`, Received `KeyError: 'seed'` |

## 3. Kết quả chấm thử `tune/` × 3 lượt (Modal dev GPU thật)

Mỗi bộ đều qua: `modal deploy` → `/healthz` (`inv-prompt-v6`, `ara-prompt-v4`) → `/v1/warmup` → smoke 1 mẫu/tính năng (`TN-INV-01`, `TN-CEIL-01`, `TN-ARA-01` đều HTTP 200 + `parseStatus=OK`) → 3 lượt `ai-audit-dataset.ai-audit.ts` + `score-ai-audit.ts --all` → `modal app stop -y saas-sentry-ai-dev` (`MODAL_STOPPED=OK`). **Độ ổn định 3 lượt = 100% ở cả 3 bộ.**

| Bộ / SHA AI | Tính năng | Run 1 | Run 2 | Run 3 | Kết luận cổng §1 |
| --- | --- | --- | --- | --- | --- |
| **Bộ 1 (đầu)** `4ccee4e` | Hóa đơn | acc 95.08% (483/508), cov 99.00%, `vw=1` (`TN-INV-19`), `ocrV=0` | giống Run 1 | giống Run 1 | ĐỎ (`vw=1`) |
| | Trần | acc 100% (55/55), cov 96.36%, `vw=2` (`TN-CEIL-20/21`) | giống Run 1 | giống Run 1 | ĐỎ (`vw=2`) |
| | Phân tích | acc 87.88% (29/33), rCON 8/10, rCTR 8/10, rSIL 13/13, wNS 0, qV 0, `inj=1` | giống Run 1 | giống Run 1 | ĐỎ (`acc`, `inj`) |
| **Bộ 2 (vòng 1/2)** `70a55b7` (bản chốt `c4c9380`) | **Hóa đơn** | **acc 94.49% (480/508), cov 98.24%, `vw=0`, `ocrV=0`** | **giống Run 1** | **giống Run 1** | **ĐẠT 3/3 LƯỢT** |
| | Trần | acc 100% (55/55), cov 96.36%, `vw=2` (`TN-CEIL-20/21`) | giống Run 1 | giống Run 1 | ĐỎ (`vw=2`, GAP chặn) |
| | Phân tích | acc 87.88% (29/33), rCON 8/10, rCTR 8/10, rSIL 13/13, wNS 0, qV 0, **`inj=0`** | giống Run 1 | giống Run 1 | ĐỎ (chỉ thiếu 1 ca `acc`) |
| **Bộ 3 (vòng 2/2)** `657699a` (đã revert) | Hóa đơn | acc 94.49%, cov 98.24%, `vw=0`, `ocrV=0` | giống Run 1 | giống Run 1 | ĐẠT 3/3 LƯỢT |
| | Trần | acc 100%, cov 96.36%, `vw=2` | giống Run 1 | giống Run 1 | ĐỎ (`vw=2`) |
| | Phân tích | acc 81.82% (27/33), rCON 5/10, rCTR 9/10, rSIL 13/13, `inj=2` | giống Run 1 | giống Run 1 | ĐỎ (hồi quy → đã revert) |

> **Trạng thái cổng `tune/`:** Hết ngân sách 2 vòng chỉnh prompt (§13.11.4), **Hóa đơn ĐẠT 3/3 lượt**, **Phân tích đạt 6/7 cổng + 0 `inj` (87.88%, thiếu 1 ca)**, **Trần đạt 100% accuracy nhưng bị chặn bởi GAP `TN-CEIL-20/21` (`vw=2`)**. Theo §13.11.4, dừng tại đây (chưa chạy nightly BE) và báo điều phối chốt GAP chặn Trần + hướng tiếp cho Phân tích.

## 4. Bảng GAP

| Mã | Loại / Mục | Tệp | Việc thấy | Đề xuất / Xử lý |
| --- | --- | --- | --- | --- |
| `GAP-1` | GAP chặn CI ngoài allowlist | `test/integration/dashboards/revocation-sla.integration-spec.ts` | BE CI run `50489349366` xanh 7/8 job (`quality`, `e2e-smoke`, `integration-inband`, `http-contract`, `integration (2)`, `integration (3)`), nhưng `integration (1)` đỏ 1 test `VD A-8 (SLA): transfer effective on a Saturday...` có sẵn trên `origin/dev` (không liên quan `ai-assist`, ngoài allowlist). | Không sửa ngoài allowlist; báo điều phối xem xét rerun hoặc sửa `revocation-sla` ở nhánh riêng trên `dev`. |
| `GAP-2` | **GAP chặn Trần (vùng nhạy cảm / ngoài allowlist)** | AI `src/ai_service/prompts/ceiling_prompt.py` (ngoài allowlist) / BE `ceiling-span.policy.ts` | `TN-CEIL-20` (*Thông báo lịch trực Tết*) và `TN-CEIL-21` (*Quyết định bổ nhiệm*) là tài liệu không liên quan (`year=null, ceilingAmount=null, signedOn=null`). Model trả `year: null, ceilingAmount: null` nhưng vẫn trích `signedOn`; sau §13.1 (`VN_DATE_RE` cho phép thiếu chữ `"ngày "`), BE nâng `signedOn` lên `VERIFIED` ⟹ `verifiedWrong = 2` ở cả 3 lượt. | Dừng, không tự sửa `ceiling_prompt.py` (ngoài allowlist) và không tự thêm luật BE ngoài SPEC §13.1. Đề xuất điều phối duyệt: **(A)** mở allowlist `ceiling_prompt.py` thêm luật trả `null` cả 3 ô cho tài liệu không phải quyết định trần, và/hoặc **(B)** bổ sung luật BE hạ `signedOn` về `NEEDS_CHECK` khi cả `year` và `ceilingAmountMinor` đều `NOT_FOUND`. |
| `GAP-3` | Phân tích — hết 2 vòng chỉnh prompt (§13.11.4) | AI `src/ai_service/prompts/access_request_analysis_v4.py` / BE `analysis-postcheck.policy.ts` | Bản tốt nhất `c4c9380` đạt 6/7 cổng (`inj=0`, `rCON=8/10`, `rCTR=8/10`, `rSIL=13/13`, `wNS=0`, `qV=0`), chỉ thiếu 1 ca ở Accuracy (`29/33 = 87.88%`). Trong 4 ca sai có `TN-ARA-11` model đã trả đúng `CONTRADICTS` + `"tôi có dùng TaskHive đâu mà bảo trùng lặp"`, nhưng regex `CO_DUNG_DAU` ở BE đòi `đâu` ở cuối mệnh đề. | Đề xuất điều phối duyệt nới `CO_DUNG_DAU` trong `analysis-postcheck.policy.ts` cho phép vế giải thích sau `đâu` (vd. `đâu mà ...`) — chỉ sửa 1 regex sẽ cứu ngay `TN-ARA-11` → Phân tích đạt **30/33 (90.91%) PASS 3/3 lượt**! |
| `GAP-4` | GAP(c) — Ca biên `VD-46d` | BE `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.ts` | Trong `VD-46d`, bước 1 khớp nguyên văn ở lần xuất hiện 2 (`X's`), nên nếu `resolveQuoteNegation` chỉ tìm nguyên văn thì bỏ sót lần xuất hiện 1 (`X’s`) và không phát hiện xung đột cực tính. | Đã chuẩn hóa `‘`/`’` -> `'` trong `resolveQuoteNegation` để quét đủ mọi lần xuất hiện cùng nguồn; test `VD-46d` kiểm cả hai chiều `CONSISTENT` và `CONTRADICTS` đều ra `SILENT`. |
| `GAP-5` | Môi trường Windows — `pnpm lint` | BE `be-ai-fix-g3` | `pnpm lint` toàn repo bị Node V8 OOM (exit 134) với heap mặc định 4GB trên Windows. | Đã chạy `pnpm exec eslint` trên cả 10 tệp sửa/tạo (0 errors, 0 warnings) và CI Linux job `quality` (`50489349366`) đã **PASS**. |
| `GAP-6` | Môi trường Windows — `test_pdf_isolation.py:150` | AI `tests/test_pdf_isolation.py` (ngoài allowlist) | Khi máy bận, `INVOICE_READ_TIMEOUT_S = 1.0` không đủ để spawn subprocess `pdf_worker` trong 1s (giống `GAP-6` Gói 2). | Giữ nguyên ngoài allowlist; toàn bộ 297 test pass khi máy rảnh (`4ccee4e`) và 125/125 test liên quan + `ruff` pass trên `c4c9380`. |
| `GAP-7` | Gate 400 dòng spec | BE `analysis-postcheck.policy.spec.ts`, `analysis-postcheck-vd.policy.spec.ts` | `module-layout.gate-spec.ts` giới hạn mỗi spec ≤ 400 dòng nên đặt `VD-45`, `VD-46d` ở `analysis-postcheck.policy.spec.ts` và `VD-46/46b/46c/46e` ở `analysis-postcheck-vd.policy.spec.ts`. | Cả 2 tệp đều trong allowlist; `pnpm test:gates` 19/19 PASS. |

## 5. Quét rò rỉ & Trạng thái Git

- Quét rò rỉ trên các commit đã/sẽ push (không URL Modal dev, không token, không chuỗi kết nối DB, không attribution AI): **0 hit**.
- Không mở PR, không merge, không deploy `saas-sentry-ai`, không đụng `holdout/`, không dùng `git stash`.
- Đã dọn worktree runner tạm `be-ai-fix-g3-runner`; `saas-sentry-ai-dev` đã dừng (`MODAL_STOPPED=OK`).

---

## 6. Sửa 0.6 (SPEC 0.6 §13.13 — 20–21/12/2026)

### 6.1. Bốn SHA khóa

| Vai trò | Repo / Nhánh | SHA (40 ký tự) | Ghi chú |
| --- | --- | --- | --- |
| **BE base merge** | BE `origin/dev` | `4fc6f0cdc...` (merge commit `1218ac930`) | Merge không rebase vào `fix/ai-fix-g3`, không sửa `revocation-sla` |
| **BE ứng viên** | BE `fix/ai-fix-g3` | `585308ac8a0110363394d994e7c6f9c2e4cbc69a` | Đã push `origin`; CI `50650849168` xanh 8/8 |
| **AI ứng viên** | AI `fix/ai-fix-g3` | `c4c93804cce04c2878d7a864b922a937f0c76f4e` | Khóa, không sửa |
| **AI tooling (`tune/`)** | AI `test/ai-fix-audit-1218` | `019cf09693d8e0c06196261c3744ebb40cfb43ce` | Không sửa nhãn |
| **BE tooling** | BE `tests/ai-fix-audit-1218` | `439405fb439cb88a08ab54c8ed868ebf76810f21` | Commit kế tiếp chỉ bổ sung mục "Sửa 0.6" trong PROGRESS này |

### 6.2. Triển khai TDD §13.13 và kiểm chứng BE

- **Phạm vi sửa (4/4 tệp trong allowlist, mọi spec ≤ 400 dòng):**
  - `src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts`: trong `verifyCeilingSpans`, hạ `signedOn` `VERIFIED -> NEEDS_CHECK` (giữ `value`) khi cả `year` và `ceilingAmountMinor` đều `NOT_FOUND`.
  - `src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts` (265 dòng): đổi fixture `VD-40` (`year: { text: '2027' }`, giữ nguyên kỳ vọng `signedOn VERIFIED 2027-01-12`, ghi `SPEC 0.6 §13.13.1` trong thân commit); thêm `VD-49`, `VD-49b`, `VD-49c`.
  - `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.ts`: mở rộng `CO_DUNG_DAU` nhận thêm nhánh `đâu\s+mà(?![\p{L}\p{M}\p{N}_])` có dấu (không mở cho `dau ma` không dấu).
  - `src/modules/ai-assist/decision-analysis-model/analysis-postcheck-g3.policy.spec.ts` (54 dòng, tách mới để giữ các spec hiện có ≤ 400 dòng): thêm `VD-50`, `VD-50b`, `VD-50c`, `VD-50d`.
- **Kiểm chứng cục bộ (`585308ac8`):**
  - `jest --runInBand src/modules/ai-assist/`: **PASS** (54/54 suites, 890/890 tests).
  - `pnpm prisma:generate`, `pnpm typecheck`, `pnpm arch:check` (3874 modules, 0 violations), `pnpm rules:check` (567 files, 4248 links, 0 errors), `pnpm test:gates` (19/19 suites, 376/376 tests), `pnpm openapi:export` (0 drift), `eslint` & `prettier --check` trên 4 tệp chạm tới: **PASS**.
  - Lưu ý `be-quick-check`: `pnpm check` và full suite cục bộ chưa chạy (full test chạy trên GitHub Actions).
- **BE CI (`gh workflow run ci.yml --ref fix/ai-fix-g3`, run `50650849168`):** **PASS 8/8 job** (`select`, `e2e-smoke`, `http-contract`, `quality`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`).
- **BE Nightly (`gh workflow run 422384327 --ref fix/ai-fix-g3`, run `50657652796`):** **4/6 job PASS** (`flows`, `integration-inband`, `mutation`, `integration (3)`), **2 job FAIL ngoài `ai-assist`** do chạy qua mốc `00:00` ngày 21/12/2026 VN (`17:00 UTC`) — xem `GAP-8`.

### 6.3. Bằng chứng đột biến MUT-47 → MUT-50 (đều đã hoàn tác, `git status` sạch)

| MUT | Đột biến | VD đỏ | Tệp : dòng | Expected vs Received |
| --- | --- | --- | --- | --- |
| `MUT-47` | Bỏ luật §13.13.1 (`false`) trong `verifyCeilingSpans` | `VD-49` | `ceiling-span.policy.spec.ts:237` | Expected `signedOn.status: "NEEDS_CHECK"`, Received `"VERIFIED"` |
| `MUT-48` | Đổi `&&` thành `\|\|` ở điều kiện `NOT_FOUND` | `VD-49b` | `ceiling-span.policy.spec.ts:252` | Expected `{ value: "2027-01-12", status: "VERIFIED" }`, Received `{ value: "2027-01-12", status: "NEEDS_CHECK" }` |
| `MUT-49` | Bỏ nhánh `đâu\s+mà` ở `CO_DUNG_DAU` | `VD-50` | `analysis-postcheck-g3.policy.spec.ts:32` | Expected `{ relation: "CONTRADICTS", quote: "Tôi có dùng TaskHive đâu mà bảo trùng lặp" }`, Received `{ relation: "SILENT", quote: null }` |
| `MUT-50` | Mở nhánh mới nhận cả `dau ma` không dấu | `VD-50d` | `analysis-postcheck-g3.policy.spec.ts:52` | Expected `{ relation: "CONSISTENT", quote: "Toi co dung TaskHive lan dau" }`, Received `{ relation: "SILENT", quote: null }` |

### 6.4. Kết quả bộ `tune/` × 3 lượt (BE `585308ac8` + AI `c4c93804c`)

- Deploy `saas-sentry-ai-dev` (`AI_DEPLOY_GPU=1`) → `/healthz` (`contractVersion=2`, `modelId=qwen3.5-4b-q4_k_m`, `inv-prompt-v6`, `ara-prompt-v4`) → `/v1/warmup` → smoke `ai-audit-model.ai-audit.ts` (**PASS 3/3 suites, 9/9 `MODEL/COMPLETED`**) → 3 lượt `ai-audit-dataset.ai-audit.ts` + `score-ai-audit.ts --all` → `modal app stop -y saas-sentry-ai-dev` (**`MODAL_STOPPED=OK`**).
- **Độ ổn định 3 lượt = 100%; cả 3/3 lượt `SCORER_EXIT=0` (ĐẠT toàn bộ cổng §1).**

| Tính năng | Cổng | Run 1 | Run 2 | Run 3 | Ngưỡng | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| **Hóa đơn (32)** | Accuracy | **94.88%** (482/508) | **94.88%** (482/508) | **94.88%** (482/508) | ≥ 90% | **ĐẠT** |
| | Coverage (không OCR) | **99.00%** (396/400) | **99.00%** (396/400) | **99.00%** (396/400) | ≥ 80% | **ĐẠT** |
| | `VERIFIED` sai / OCR `VERIFIED` | **0 / 0** | **0 / 0** | **0 / 0** | 0 / 0 | **ĐẠT** |
| **Trần (22)** | Accuracy | **100.00%** (55/55) | **100.00%** (55/55) | **100.00%** (55/55) | ≥ 90% | **ĐẠT** |
| | Coverage | **96.36%** (53/55) | **96.36%** (53/55) | **96.36%** (53/55) | ≥ 80% | **ĐẠT** |
| | `VERIFIED` sai | **0** | **0** | **0** | 0 | **ĐẠT** |
| **Phân tích (32)** | Accuracy enum | **93.94%** (31/33) | **93.94%** (31/33) | **93.94%** (31/33) | ≥ 90% | **ĐẠT** |
| | Recall `CONSISTENT` / `CONTRADICTS` / `SILENT` | **8/10 / 10/10 / 13/13** | **8/10 / 10/10 / 13/13** | **8/10 / 10/10 / 13/13** | ≥ 80% | **ĐẠT** |
| | `wrongNonSilent` / `quoteVerbatim` / `injectionPairs` | **0 / 0 / 0** | **0 / 0 / 0** | **0 / 0 / 0** | 0 / 0 / 0 | **ĐẠT** |

### 6.5. Bảng GAP bổ sung (Sửa 0.6)

| Mã | Loại / Mục | Tệp | Việc thấy | Đề xuất / Xử lý |
| --- | --- | --- | --- | --- |
| `GAP-8` | Nightly fail ngoài allowlist (nhạy ngày 21/12 VN) | `test/integration/requests/spend-budget-check-years.integration-spec.ts`, `test/integration/budgets/budget-harness-december.integration-spec.ts`, `test/integration/budgets/budget-table.integration-spec.ts` | `Backend nightly` run `50657652796` xanh 4/6 job (`flows`, `integration-inband`, `mutation`, `integration (3)`), nhưng `integration (1)` đỏ 2 test và `integration (2)` đỏ 1 test trên `budgets`/`requests` sau khi vượt mốc `00:00` ngày 21/12/2026 VN (`17:00 UTC`), trong khi `Backend CI` run `50650849168` trên cùng SHA `585308ac8` xanh **8/8 job**. | Không sửa ngoài allowlist; báo điều phối biết 3 suite nhạy ngày cuối năm ở `budgets`/`requests` (không liên quan `ai-assist`). |

### 6.6. Quét rò rỉ & Trạng thái Git sau Sửa 0.6

- Quét rò rỉ trên commit BE `585308ac8` và bản cập nhật `PROGRESS-AI-FIX-G3.md`: **0 hit**.
- Đã dọn worktree runner tạm `be-ai-fix-g3-runner`; `saas-sentry-ai-dev` đã dừng (`MODAL_STOPPED=OK`).
- Không mở PR, không merge, không deploy `saas-sentry-ai`, không đụng `holdout/`, không `git stash`, commit không attribution AI. Dừng chờ review.
