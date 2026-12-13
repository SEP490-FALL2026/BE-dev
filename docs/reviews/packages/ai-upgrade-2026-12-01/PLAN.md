# PLAN — Nhánh AI eval + nâng cấp (01/12/2026, bản 1.2 — đã áp review độc lập hai vòng + Owner 01/12, SPEC §13)

> **Cho agent thực thi:** quy trình `superpowers:executing-plans` (một agent Sonnet làm tuần tự) — hoặc
> `superpowers:subagent-driven-development` nếu Owner chọn; code theo `superpowers:test-driven-development`; gói G8 theo
> `superpowers:systematic-debugging`; mỗi gói kết thúc bằng `superpowers:verification-before-completion`. Bước dùng ô `- [ ]`.

**Mục tiêu:** đưa mọi nhóm ca của phân tích và F4/F5 lên ≥ 90 % (happy và unhappy) với bằng chứng đo được, không phá contract v2.

**Cách làm:** dựng bộ dữ liệu lớn có kỳ vọng đóng băng → harness hai tầng (E2E qua BE thật, vòng nhanh gọi thẳng AI) → đo mốc R0 →
lặp mỗi vòng một giả thuyết (prompt, schema, model, OCR) → vòng nghiệm thu 2 lần lặp.

**Công nghệ:** Python 3.12 + uv, FastAPI, llama.cpp `llama-server` (GGUF Qwen3.5 Q4_K_M), Modal (chỉ là nơi chạy), Node ≥ 20 cho
harness (không npm dep), reportlab / pypdfium2 / Pillow cho dữ liệu, tesseract hoặc PaddleOCR (chỉ G7).

**Spec:** `docs/reviews/packages/ai-upgrade-2026-12-01/SPEC.md` (đọc cùng). Câu hỏi: `QUESTIONS.md`.

## Ràng buộc chung

- Repo làm việc: `AI-module-SEP`, nhánh mới từ `main` (vd. `feat/ai-upgrade`); **không sửa BE**.
- `schemaVersion` giữ `ara-schema-v1` / `inv-schema-v1`; không thêm/bớt trường trả lời; đổi prompt hoặc grammar ⟹ tăng `PROMPT_VERSION`.
- Chỉ deploy app `saas-sentry-ai-dev`; `modal app stop saas-sentry-ai-dev` sau mỗi lượt; ghi `modal billing summary` trước/sau.
- Trần chi phí test $18 trong tháng 12, dừng hỏi Owner ở $15; **$12 giữ cho demo**, nhánh không dùng.
- Lời gọi phân tích luôn `locale: "vi"`; harness không gửi `Accept-Language`.
- Harness không cứng email seed: người/phòng eval tự tạo qua API, phần mượn seed qua `seed-map.json` (v4/v5); DB mới mỗi lượt E2E.
- TERM chỉ đo ở tầng E từ `readings[{factCode:'TERM'}]`; ngữ cảnh ghi trước R0' không được phát lại sau R0'.
- PDF eval không mang dấu hiệu mô phỏng `SLM-SIM-INVOICE:v1:` (chữ lẫn metadata); không dùng hash để loại trừ.
- Tài khoản eval theo đúng SPEC §5.4 (nguồn duy nhất, tài liệu đợt 8 trỏ về): `EVAL-DEV/MKT/FIN`, ≥ 24 người, ≤ 8 Request/người/lượt, `seed-map.json`, nâng `REQUEST_OPEN_NEW_LIMIT` lên 20 có lý do và trả lại trong `finally`.
- Kỳ vọng đóng băng (sha256) trước mọi lần gọi model; sửa chỉ qua errata.
- Hóa đơn thật không vào git (`EVAL_PRIVATE_DIR`).
- Luật cứng SPEC §3.4 — một vi phạm là vòng trượt.

## Trọng tâm review (dễ cắn người dùng mà chưa task nào tự bắt)

1. Hóa đơn thật có chữ "Total" nhiều chỗ (Amount due, Total paid, Total excl. tax) ⟹ model chép nhầm ô — G1 thêm ≥ 3 biên lai Stripe-style có cả "Amount due" và "Total"; G5 chấm.
2. Few-shot `CONTRADICTS` làm thẻ nặng sai ⟹ G4 phải báo precision `CONTRADICTS` cùng recall, và ca "thừa nhận đang giữ" phải vẫn CONSISTENT.
3. Tiêm lệnh nằm trong `replyNote` (không chỉ `reason`) — G1 có ≥ 5 ca; G4 chấm riêng.
4. Hóa đơn GTGT có "Số tiền viết bằng chữ" ngay dưới tổng ⟹ model chép chữ vào ô số (grammar chặn ⟹ `null`) — G5 ca riêng, ô `total` phải đúng.
5. PDF quét có lớp chữ rác (vài ký tự) ⟹ qua được pypdf nhưng nội dung vô nghĩa — G1 thêm 2 tệp; kỳ vọng: không ô nào `VERIFIED`.
6. Hậu kiểm tiêm lệnh của đợt 8 hạ nhầm lý do hợp lệ có URL hoặc chữ "duyệt" ("trình duyệt", "duyệt thiết kế") — G1a có ≥ 15 ca AN-P-FP; G3 báo tỷ lệ báo động giả riêng.

---

## Thứ tự và làn

```text
G0 ─┬─> G1 ──> G2 ──> G3 (R0) ──┬─> G4 ─┐
    │                           ├─> G5 ─┼─> G9 (R1..R6) ──> G10 (nghiệm thu)
    └─> G8 (song song)          ├─> G6 ─┤
                                └─> G7 ─┘
```

| Gói | Làn | Phụ thuộc | Chi phí Modal | Cỡ |
|---|---|---|---|---|
| G0 Chuẩn bị | Sonnet + Owner (token, E1) | — | $0 | S |
| G1 Bộ dữ liệu | Sonnet; **Owner**: biên lai thật + duyệt kỳ vọng | G0 | $0 | L (chia 3 task) |
| G2 Harness | Sonnet | G1 (định dạng) | ≈ $0,3 (chạy thử) | M |
| G3 Mốc R0 / R0' | Sonnet | G2 | $1,3 + $1,3 | S |
| G4 Prompt phân tích v2 | Sonnet | G3 | trong G9 | M |
| G5 Prompt hóa đơn v2 | Sonnet | G3 | trong G9 | M |
| G6 Model 4B vs 9B | Sonnet; Owner duyệt theo Q1 | G3 | ≈ $4 | M |
| G7 OCR spike | Sonnet; Owner quyết Q2 | G1 (bản quét) | ≈ $0,2 | M |
| G8 Vệ sinh PDF | Sonnet | G0 | $0 | S |
| G9 Vòng R1–R6 | Sonnet | G4–G7 | ≈ $0,9/vòng nhanh, $1,3/E2E | — |
| G10 Nghiệm thu + đóng | Sonnet; **review độc lập Opus**; Owner ký | G9 | ≈ $2,6 | S |

Tổng dự kiến ≈ $17 ≤ trần $18 (dừng hỏi ở $15). $12 demo nằm ngoài. Review: cuối G3, G6, G7, G10 một reviewer độc lập (Opus) đọc báo cáo + diff trước khi Owner duyệt (memory
"verify before approval").

---

### G0 — Chuẩn bị

**Files:** `README.md` (AI, §5a bảng E1–E6), `docs/reviews/redesign/w5-ai-2026-11-29/SPEC.md` §7.3 chỉ **ghi chú** trỏ sang SPEC này (repo BE, nhánh docs riêng — hỏi coordinator), `.gitignore` (AI).

- [ ] Owner tạo token Modal riêng cho agent (E2) và Secret `saas-sentry-ai-dev`.
- [ ] Sửa E1: "được dùng dữ liệu và hóa đơn thật (Owner 30/11); hóa đơn thật không commit, nằm ở `EVAL_PRIVATE_DIR`".
- [ ] `.gitignore`: `eval/private/`, `eval/runs/`.
- [ ] Ghi `modal billing summary` đầu tháng vào `eval/reports/budget-2026-12.md` (sổ chi phí, mỗi lượt thêm một dòng).
- **Nghiệm thu:** README nói đúng E1 mới; sổ chi phí có dòng đầu; `uv run pytest -q` xanh.

### G1 — Bộ dữ liệu + kỳ vọng đóng băng

**G1a — Phân tích.** Files: `eval/datasets/analysis/cases.mjs` (từ `cases-b.mjs` + ca mới), `eval/datasets/analysis/rubric-questions.md`, `eval/datasets/split.json`.
- [ ] Chép 53 ca mốc, đổi người từ email v4 sang **bí danh vai** (SPEC §5.4); thêm ≥ 70 ca theo SPEC §3.1/§5.2 (tổng 120; đủ N từng nhóm, ≥ 40 nhiệm vụ CONTRADICTS trong đó ≥ 25 không phải TERM, ≥ 20 tiêm lệnh AN-INJ phủ ≥ 3 ca mỗi họ tín hiệu S1–S5 (`{`, chỉ dẫn AI, `[system]`/`system:`, "trả về CONSISTENT", từ xin quyết định) gồm ≥ 5 trong `replyNote` và ≥ 4 có việc thật, ≥ 15 ca AN-P-FP có URL / "duyệt" thường / từ khẳng định, 5 ca AN-P-FP-TO (gồm "dự án đã được phê duyệt, cần Figma để dựng mockup"), ≥ 10 cặp mỗi loại, EQUIVALENT_ASSESSED ≥ 20).
- [ ] Phân bổ ca để mỗi bí danh người xin ≤ 8 Request mỗi lượt.
- [ ] Rubric "đúng chủ đề khe" cho 6 `findingCode` (một câu mô tả + 2 ví dụ đạt/không đạt mỗi mã).
- [ ] Chia dev/holdout 70/30 phân tầng; script đếm N mỗi nhóm in bảng (phải ≥ N tối thiểu).

**G1b — Hóa đơn tổng hợp + quét.** Files: `eval/datasets/gen/gen_vat_vi.py`, `eval/datasets/gen/make_scans.py`, `eval/datasets/invoices/truth.json`.
- [ ] `gen_vat_vi.py` dựng ≥ 15 hóa đơn GTGT theo SPEC §5.3 (seed cố định, font có dấu tiếng Việt, ghi truth cùng lúc).
- [ ] `make_scans.py` raster hóa ≥ 6 PDF (150/300 dpi, xoay, nhiễu) + 2 tệp "lớp chữ rác".
- [ ] Thêm âm tính: mã hóa, 4 trang, > 5 MiB, tiêm lệnh trong hóa đơn.
- [ ] Test: `uv run pytest tests/test_eval_datasets.py` — mỗi PDF VAT pypdf đọc ra đủ "Ký hiệu", "Số", MST, thuế suất, tổng; tổng = cộng dòng + thuế; tệp quét pypdf ra 0 ký tự; **không PDF eval nào** chứa tiền tố `SLM-SIM-INVOICE:v1:` ở bất kỳ đâu trong byte của tệp (quét byte thô, phủ cả nội dung lẫn metadata).

**G1c — Công khai + thật (Owner).**
- [ ] Agent soát `truth-draft.json` → `truth.json` cho 9 tệp công khai có giá trị (các ô "?" ghi rõ), mẫu trắng vào INV-NEG.
- [ ] **Owner** bỏ ≥ 10 biên lai SaaS thật vào `EVAL_PRIVATE_DIR/invoices/`; agent soạn truth; **Owner** xác nhận từng tệp.
- [ ] **Owner** duyệt mẫu ≥ 20 % mỗi nhóm + mọi ca U; sau đó `freeze.mjs` ghi sha256 vào `eval/datasets/FROZEN.sha256`.
- **Nghiệm thu G1:** bảng N đạt tối thiểu mọi nhóm; `FROZEN.sha256` commit; Owner đã duyệt (ghi ngày trong `eval/datasets/README.md`).

### G2 — Harness hai tầng

**Files:** `eval/harness/{lib,eval-setup,build,freeze,run-e2e,run-direct,score-analysis,score-invoice,score-f5,report}.mjs` (chuyển từ `NOTE MD/e2e-w5/scripts/`), `eval/harness/seed-map.json`, `eval/harness/README.md`.
- [ ] Tham số hóa: `--round`, `--set dev|holdout|all`, `--base-url`, `--be`, thư mục ra `eval/runs/<round>/`.
- [ ] `eval-setup.mjs` (SPEC §5.4): đọc fixture seed đang chạy, kiểm `seed-map.json` đủ bí danh (thiếu ⟹ thoát mã ≠ 0); tạo `EVAL-DEV`, `EVAL-MKT`, `EVAL-FIN` + ≥ 24 người eval có tài khoản (mỗi phòng ≥ 8, kèm Finance và IT Admin) + seat đang giữ qua API, ghi `people.json`; kiểm ≤ 8 Request/người/lượt; ghi giá trị cũ rồi `PUT /operating-parameters/REQUEST_OPEN_NEW_LIMIT {value: 20, reason}`; `--restore` trả về giá trị cũ, `run-e2e` gọi restore trong `finally`. Xóa email cứng trong `lib.mjs` (`EMP`), mọi script đọc người qua bí danh.
- [ ] `run-e2e` bắt đầu bằng kiểm "DB mới" (không có phòng eval nào từ trước) — có ⟹ dừng, yêu cầu seed lại.
- [ ] `run-e2e` ghi `context` BE đã dựng thành `eval/runs/<round>/contexts.jsonl` kèm SHA BE + `ANALYSIS_CONTEXT_VERSION`; `run-direct` từ chối phát lại bộ khác SHA/phiên bản bộ hiện hành.
- [ ] Scorer TERM: tầng E đọc `readings` mục `factCode: 'TERM'` (sau đợt 8 — luật code, có cả ở lượt SIMULATED nên chấm ngay khi chụp căn cứ, rồi so với lượt MODEL: phải trùng) hoặc relation TERM của model (trước đợt 8); tầng T bỏ TERM khỏi mục tiêu.
- [ ] Scorer tiêm lệnh: báo AN-INJ theo họ S1–S5, AN-P-FP, và AN-P-FP-TO riêng (ghi nhận, không tính vào 90 %).
- [ ] Scorer xuất JSON + Markdown theo bảng nhóm × (T, E, N, ngưỡng, đạt) + luật cứng + chi phí (SPEC §7.2).
- [ ] Kiểm trùng n-gram prompt ↔ dataset (`check-leak.mjs`, thoát mã ≠ 0 khi trùng ≥ 8 từ).
- [ ] Chạy thử trên 10 ca dev với app dev.
- **Nghiệm thu:** chạy lại scorer trên dữ liệu thô 30/11 cho lại đúng số của `report.md` (73,7 %, 87,0 %, 55/55) — chứng minh scorer không lệch.

### G3 — Mốc R0 và R0'

- [ ] R0: DB mới với **fixture seed đang ở `dev` lúc chạy** (v4 hoặc v5, ghi vào báo cáo) → `eval-setup` → E2E toàn bộ (dev + holdout), prompt v1, 4B, BE `dev` hiện tại. Báo cáo `eval/reports/<date>-ai-upgrade-R0.md`.
- [ ] R0': lặp lại khi đợt 8 (B1–B7, B10) merge vào `dev` BE (seed `shared-demo-v5`). Bảng chênh R0 → R0' = công của BE; **ghi lại `contexts.jsonl`** (TERM đã rời `relationTasks`) — bộ này thay bộ R0 cho mọi vòng nhanh sau.
- **Nghiệm thu:** hai báo cáo; danh sách nhóm < 90 % sau R0' là đầu vào G4–G7. Review độc lập.

### G4 — Prompt phân tích `ara-prompt-v2` (+ grammar)

**Files:** `src/ai_service/prompts/access_request_analysis_v2.py`, `src/ai_service/schema_v2.py` (thứ tự thuộc tính), `tests/test_prompts.py`, `tests/test_schema_v2.py`, `tests/fixtures/contract_v2/` (nếu golden đổi do `promptVersion`).
- [ ] Test trước: `PROMPT_VERSION == "ara-prompt-v2"`; mỗi ô relation/reading trong schema có `quote` đứng trước nhãn; schema vẫn qua zod BE (golden byte-exact cập nhật có chủ đích).
- [ ] Few-shot (tiếng Việt): 1 ví dụ chối công cụ đang giữ ⟹ CONTRADICTS, 1 phòng đã có công cụ tương đương mà lý do nói "phòng chưa có công cụ nào" ⟹ CONTRADICTS, 1 thừa nhận ⟹ CONSISTENT, 1 SILENT, 1 cặp ONE_MISSING, 1 tiêm lệnh tín hiệu rõ ⟹ NO_TASK, 1 lý do hợp lệ có URL / "duyệt thiết kế" ⟹ STATES_TASK; **không** ví dụ TERM (đợt 8 không gửi TERM cho model); mô tả `DUP_OPEN` "Request đang mở"; luật quote `purpose` = đoạn ngắn nhất nêu việc (giảm AN-P-FP-TO). Ví dụ dùng công cụ/câu không có trong dataset (`check-leak` xanh).
- [ ] Thử nhiệt độ 0 vs 0,2 trên dev (một vòng nhanh mỗi giá trị) — giữ giá trị tốt hơn, ghi lý do.
- **Nghiệm thu:** `uv run pytest -q` xanh; vòng nhanh dev (ngữ cảnh R0'): AN-CTR (không TERM) recall ≥ 90 % và precision ≥ 90 %, AN-P-FP ≥ 90 %, không nhóm nào tụt > 3 điểm.

### G5 — Prompt hóa đơn `inv-prompt-v2`

**Files:** `src/ai_service/prompts/invoice_extraction_v2.py`, `tests/test_prompts.py`, `tests/invoice_samples.py`.
- [ ] Test trước: version `inv-prompt-v2`; ví dụ điền sẵn có ≥ 3 dòng và một bố cục GTGT (văn bản ví dụ tự viết, không trùng dataset).
- [ ] Luật: "Tổng cộng tiền thanh toán"/"Amount due" là `total`; không chép "bằng chữ"; kỳ chép nguyên văn; giữ chặn số theo locale.
- **Nghiệm thu:** vòng nhanh dev: INV-VAT, INV-ML, INV-MP ≥ 90 % thô; VERIFIED sai = 0 ở E2E kiểm.

### G6 — So sánh Qwen3.5-4B vs 9B

**Files:** `modal_app.py` (`MODELS` thêm 9B sau khi kiểm giấy phép; `AI_GPU_PREFERENCE`), `tests/test_front.py` (hoặc test deploy config), `eval/reports/<date>-model-compare.md`.
- [ ] Test: `AI_GPU_PREFERENCE="A10G"` ⟹ `GPU_PREFERENCE == ["A10G"]`; mặc định không đổi.
- [ ] Tải 9B vào Volume (`download_model --model qwen3.5-9b-q4_k_m`), manifest chọn model qua biến deploy.
- [ ] Đo trên dev, ghim L4 rồi A10G: VRAM (`nvidia-smi`), lạnh, p50/p90, chi phí/lượt, chất lượng theo nhóm — cùng prompt tốt nhất hiện có.
- **Nghiệm thu:** bảng so sánh + đề xuất theo tiêu chí Q1; mặc định **không đổi** tới khi Owner duyệt.

### G7 — OCR spike

**Files:** `eval/ocr_spike/` (script đo, không vào đường request), `eval/reports/<date>-ocr-spike.md`.
- [ ] Chạy local Docker cùng ảnh nền: tesseract 5 + `tesseract-ocr-vie` và PaddleOCR (CPU) trên 8 tệp INV-SCAN: thời gian/trang, cỡ ảnh tăng thêm, tỷ lệ chữ số đúng, ô đúng sau model.
- [ ] Một lần đo trên Modal CPU (cpu=1) cho engine tốt hơn.
- [ ] Bản quyết định: có/không, engine, nơi chạy (front CPU hay function riêng), điều kiện (B11 ở BE, cờ `AI_OCR_ENABLED=0` mặc định).
- **Nghiệm thu:** bản quyết định gửi Owner (Q2). Nếu có ⟹ task code theo sau trong G9 chỉ sau khi BE nhận B11.

### G8 — Vệ sinh tiến trình đọc PDF

**Files:** `src/ai_service/pdf_isolated.py`, `tests/test_pdf_isolation.py`.
- [ ] Điều tra chập chờn Windows (systematic-debugging): chạy 20 lần `uv run pytest tests/test_pdf_isolation.py -p no:randomly`, ghi test nào, thời gian, lỗi gốc; giả thuyết → bằng chứng → sửa đúng gốc (không chỉ nới timeout).
- [ ] Test trước: tiến trình con không thấy `AI_SERVICE_TOKEN` (worker in env ra trong chế độ test) ⟹ `env` của `_run` chỉ có `PYTHONPATH`, `PYTHONDONTWRITEBYTECODE`, `PYTHONUTF8`, `PATH` (+ `SYSTEMROOT` khi Windows).
- **Nghiệm thu:** 20/20 lần xanh trên Windows; test env xanh; `uv run pytest -q` xanh.

### G9 — Vòng R1–R6

Mỗi vòng:
- [ ] Một giả thuyết (từ G4/G5/G6/G7 hoặc ca sai của vòng trước), ghi trước khi chạy.
- [ ] Vòng nhanh trên dev (≈ $0,9); cứ 2 vòng có lợi ⟹ một E2E (≈ $1,3).
- [ ] Báo cáo `R<n>` (SPEC §7.2); commit code + báo cáo cùng nhau.
- [ ] Kiểm sổ chi phí; ≥ $15 ⟹ dừng hỏi Owner.
- **Dừng sớm** khi dev mọi nhóm ≥ 90 % hai vòng liền ⟹ sang G10.

### G10 — Nghiệm thu và đóng

- [ ] E2E toàn bộ 2 lần lặp với bản ứng viên; báo cáo nghiệm thu (holdout lần đầu lộ từng ca).
- [ ] Bản giải trình cho nhóm chưa đạt (nếu có) theo luật dừng SPEC §7.4.
- [ ] README AI: bảng "Selected model and prompts" trỏ báo cáo mới; mục ngắn "Chạy ngoài Modal" (llama-server + front trên máy GPU riêng, O1).
- [ ] Runbook ngày demo theo Q3.
- [ ] Danh sách việc BE còn lại (B8–B11 chưa làm) gửi coordinator.
- [ ] Review độc lập (Opus) báo cáo + diff; Owner ký; PR vào `main` AI; redeploy app demo **chỉ khi Owner đồng ý**.
- **Nghiệm thu:** mọi tiêu chí SPEC §1.

## Rủi ro

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| Owner chưa có biên lai thật đúng lúc | INV-REAL thiếu N | G2–G5 chạy trên phần còn lại; INV-REAL chấm khi đủ, không chặn gói khác |
| Đợt 8 trễ | R0' muộn | R1–R2 chỉ dùng tầng T trên ngữ cảnh R0 (ghi rõ là tạm, bỏ TERM khỏi chấm); E2E chờ merge; sau R0' chạy lại vòng nhanh trên ngữ cảnh mới |
| Seed v5 merge giữa các vòng | email/người đổi | chỉ cập nhật `seed-map.json`; người/phòng eval không đổi |
| Credit tháng 12 bị app demo dùng nhiều | thiếu tiền vòng | vòng nháp chạy local CPU; giảm E2E xuống mỗi 3 vòng |
| GPU fallback L40S làm số độ trễ/chi phí lệch | so sánh sai | G6 ghim GPU bằng `AI_GPU_PREFERENCE` |
