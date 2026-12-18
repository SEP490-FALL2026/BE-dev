# PROMPT Gói 2 — Sửa AI gộp (dữ liệu + kiểm định) — giao Neon — 18/12/2026 (bản 2, sau readiness Codex)

**Thứ tự ưu tiên:** prompt này > SPEC 0.4.1 > PLAN 0.4 > skill > tài liệu repo. Readiness: BE `docs/reviews/packages/ai-fix-2026-12-18/review/READINESS-G2-PROMPT-CODEX-2026-12-18.md` (bản 2 này đã áp; chỗ khác với đề xuất ở đó là do bộ giữ kín đã khóa theo schema bản 4 — xem §Hợp đồng dữ liệu).

## Điều kiện bắt đầu

- BE `dev` = `bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80` (40 ký tự, điều phối điền — đã chứa #267 Gói 1); AI-module `main` = `def97c2…` (#10). Đọc `SPEC.md` (0.4.1, §5.1 bước 5 ghi `D18-AB`), `PLAN.md` 0.4 §4, `review/REVIEW-AI-FIX-G1-FIX-2026-12-18.md` bằng `git show bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80:docs/reviews/packages/ai-fix-2026-12-18/…`. Thiếu ⟹ dừng, ghi `logs.txt`.
- Hash bộ giữ kín: `c3425ae4310300396410f1c9c59abe393673f85dd725d16f75209b56c3fa896b`. Bạn **không** tạo, không xem, không hỏi nội dung `holdout/` (`D18-T`).

## Nhánh và allowlist

| Repo | Nhánh (từ)                                                            | Được sửa                                                                                                                                                                                      |
| ---- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI   | `test/ai-fix-audit-1218` (`def97c2`)                                  | `eval/ai-fix/{invoice,ceiling,access_request}/tune/`, `eval/ai-fix/perf/`, `tests/audit/test_audit_exceptions.py`, báo cáo tổng `eval/reports/2026-12-xx-ai-fix-*.md`                         |
| AI   | `fix/ai-fix-prompt-1218` (`def97c2`, chỉ khi C4)                      | prompt hóa đơn / Phân tích, version ở route + `/healthz`, test khóa version                                                                                                                   |
| BE   | `test/ai-fix-audit-1218` (`bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80`) | `scripts/dev/score-ai-audit.ts`, `test/config/jest.ai-audit.cjs`, `test/ai-audit/*.ai-audit.ts`, `test/ai-audit/fixtures/**`, `docs/reviews/packages/ai-fix-2026-12-18/PROGRESS-AI-FIX-G2.md` |
| BE   | `fix/ai-fix-n1-test` (`bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80`, C7) | `src/modules/ai-assist/decision-analysis-model/analysis-postcheck-vd.policy.spec.ts`                                                                                                          |

C3 cần đổi `modal_app.py` / `src/ai_service/pdf_worker.py` ⟹ ghi đề xuất + số đo vào PROGRESS, **không** sửa; điều phối duyệt và đưa vào `main`. Tệp ngoài bảng ⟹ GAP, dừng. Worktree riêng.

## Hợp đồng dữ liệu (bộ giữ kín đã khóa theo schema bản 4 — `tune/` phải cùng schema)

- `labels.json` đúng schema AI-module `1b86270:eval/audit/<tính năng>/labels.json`: Hóa đơn `{synthetic, seed, businessDate, cases[]}` (case: `id, auCode, file, locale, mediaType, textSource, header, lines, taxLines, note`); Trần `{synthetic, seed, cases[]}` (case: `id, auCode, file, layout, year, ceilingAmountMinor, signedOn, note`); Phân tích `{synthetic, seed, cases[]}` (case: `id, auCode, pairGroup, variant, request{contractVersion, invocationId, locale, context}, premises, expect{readings, relations, pairs, questionAllowedPremises}`). Không thêm khóa bắt buộc mới. Tài liệu không phải đích: mọi nhãn `null`, `lines`/`taxLines` rỗng.
- Ngày nghiệp vụ: Hóa đơn lấy `businessDate` của tệp nhãn; Trần và Phân tích dùng cố định `2026-12-18`. **Năm kỳ seed cho Trần cố định `2027`** (không lấy từ nhãn `year`; `year` chỉ là khóa chấm).
- Phân tích: khóa chấm `(requestRef, factCode, person)` lấy bằng ánh xạ `expect.relations[<task key>]` ⟹ `context.relationTasks` (task `key` ⟹ `requestRef`, `factId`) ⟹ `context.facts` (`code`); fact bản 4 không mang người ⟹ `person = null` cho mọi khóa.
- C1: `tune/` ≥ 30 hóa đơn / 20 Trần / 30 Phân tích (≥ 3 cặp chèn lệnh A/B), chia theo họ mẫu, đủ nhóm rủi ro SPEC §8.1 và các ca mới của Gói 1 (nhãn "Hoá đơn"/"Số HĐ", câu hỏi, "không chỉ"/"chưa kể"/nháy cong, số âm trong ngoặc, `USD 0.008`); `MANIFEST.sha256`, `SOURCES.md`; quy ước nhãn SPEC §8.3 (giá trị chỉ khi in trên tài liệu; quan hệ = sự thật nghiệp vụ). Runner kiểm schema, ID, tệp, manifest **trước** khi gọi model.

## C2 — runner + scorer (BE `test/ai-fix-audit-1218`)

Port đúng năm tệp PLAN C2 từ `7974873dd`, giữ đuôi `.ai-audit.ts` + config riêng; **bỏ** mọi import `mapInvoice`, `spanToValue`, `verifyCeilingSpans`, `invoiceLocale` khỏi scorer; bỏ ngày hardcode.

**Chạy** (tại gốc BE): env `TEST_DATABASE_ADMIN_URL`, `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN` (chỉ từ môi trường phiên, không ghi tệp), `AI_AUDIT_DATASET_ROOT`, `AI_AUDIT_LAYOUT=tune|holdout` (`tune`: `<root>/<feature>/tune/`; `holdout`: `<root>/<feature>/`), `AI_AUDIT_OUT_DIR`, `AI_AUDIT_RUN=1|2|3`; lệnh `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/ai-audit-dataset.ai-audit.ts`. Postgres riêng; công tắc AI bật; `AI_PROVIDER_MODE=MODEL` qua operating parameters; ngày nghiệp vụ áp trước khi seed (test chứng minh `OperatingParametersApi.today()` trả đúng ngày đó).

**Đường production:**

- Hóa đơn: HTTP tạo bản đọc ⟹ worker `InvoiceReadingRunService` (gồm chọn lượt vi/en) ⟹ đọc bản đọc đã lưu.
- Trần: seed kỳ 2027 + tệp PDF ⟹ POST kiểm Trần ⟹ GET kỳ ⟹ `ceilingDocument.pdf` đúng `attachmentId`.
- Phân tích: gọi provider qua client BE production (`analyzeAccessRequest`, contract v2) với `request.context` của nhãn ⟹ `postCheck(context, parsed, factPeople)` ⟹ `toStoredReadings`; `factPeople = new Map()` (fact bản 4 không mang người — đúng nhánh `factPeople` rỗng của `analysis-context.policy.ts`). `questions` lấy từ đầu ra `postCheck` (thẻ duyệt luôn dùng câu mẫu theo `D18-K`, đã giữ bằng VD-31; câu hỏi chỉ dùng cho so cặp A = B). (Ghi chú điều phối: bước dựng fact từ DB của job là code tất định đã có test; bộ đã khóa không có dữ liệu seed DB — `D18-AH`.)
- `parseStatus`, `providerMode`, `status`, `errorCode` của invocation lấy ở ranh giới client / bảng invocation, không suy từ HTTP 200. Hóa đơn hai lượt: metadata của lượt được chọn.

**JSONL:** `<out>/<feature>-run<N>.cases.jsonl`, UTF-8, mỗi ID một dòng kể cả lỗi; khóa bắt buộc `schemaVersion, feature, id, businessDate, httpStatus, parseStatus, invocation{providerMode,status,errorCode}, textSource, final, errorCode` (`null` khi chưa phát sinh). `final`: ô `{value,status}` theo khóa §8.3; Phân tích: `relations`, `readings`, `pairs`, `questions` đã ánh xạ khóa nghiệp vụ. Không ghi token / URL / raw response vào JSONL.

**Chấm:** `pnpm exec ts-node scripts/dev/score-ai-audit.ts --feature <f> --labels <labels.json> --cases <cases.jsonl>` in JSON (verdict từng cổng, tử/mẫu số, lỗi theo ID, verdict tính năng); exit `0` đạt, `1` có cổng đỏ, `2` lỗi input/hợp đồng. Thêm lệnh chạy + chấm đủ ba tính năng một lượt với exit tổng. Luật chấm (assertion, mỗi luật một fixture đỏ + một xanh): áp nguyên mục 4 của tệp readiness ("Chấm chính xác các khóa SPEC §8.3 …" đến "… trước khi code nếu …"). Chứng minh đổi bộ dữ liệu bằng tham số qua hai bộ fixture công khai nhỏ.

## C6, C3, lượt chấm thử, C4, C7

1. **C6-C/D** sau C1/C2: áp nguyên mục 5 của tệp readiness (đoạn "Chạy C6-C …").
2. **App dev** (trước C3, C6-E, chấm thử): áp nguyên đoạn đầu mục 6 của tệp readiness (`AI_APP_NAME=saas-sentry-ai-dev`, `AI_SECRET_NAME=saas-sentry-ai-dev`, `AI_DEPLOY_GPU=1`; `/healthz`, `/v1/warmup`; `modal app stop -y saas-sentry-ai-dev` kể cả khi lỗi). Không bao giờ deploy `saas-sentry-ai`.
3. **C3**: áp đoạn hai mục 6 của tệp readiness (không sửa cấu hình — đề xuất cho điều phối).
4. **C6-E** và **lượt chấm thử trên `tune/`** đủ ba tính năng với SHA Gói 1 đã merge; **C4** chỉ khi lượt thử hợp lệ đỏ vì chất lượng đầu ra: áp đoạn ba mục 6 của tệp readiness (tối đa 2 vòng; lỗi hạ tầng / harness / scorer không kích hoạt C4).
5. **C7** (độc lập): áp nguyên mục 8 của tệp readiness (VD-24f hai ca, MUT-27); CI `ci.yml` trên `fix/ai-fix-n1-test` xanh.

## Bàn giao C5 (dừng sau bước 4)

Áp nguyên mục 7 của tệp readiness: PROGRESS ghi **bốn SHA** (BE ứng viên, AI ứng viên, BE tooling, AI tooling), hash manifest `tune/`, model/revision, prompt version, lệnh PowerShell copy-paste (checkout, DB, deploy/health/warmup, chạy, chấm, stop, đọc exit code) với chỗ trống cho đường dẫn dữ liệu / đầu ra và secret. Điều phối tự chạy 3 lượt trên `holdout/`.

## Kiểm, rò rỉ, báo cáo

- AI: `uv run pytest -q`, `uv run ruff check src tests eval`. BE: `be-quick-check`, test scorer bằng config audit; CI `gh workflow run ci.yml --ref <nhánh>` cho nhánh BE có đổi test/`src` (một run mỗi lần).
- Quét rò rỉ: áp nguyên đoạn cuối mục 9 của tệp readiness (kể cả PDF/ảnh, commit sẽ push). Raw response, JSONL, log deploy để ở `D:/FPT/FALL2026/.dev/ai-fix-raw/` (ngoài Git).
- `PROGRESS-AI-FIX-G2.md` (trên BE `test/ai-fix-audit-1218`): SHA bắt đầu, mỗi C (commit, lệnh, kết quả), kết quả chấm thử theo cổng, bảng GAP, `git status` thật hai repo. Một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`.
- Push chỉ các nhánh trong bảng. Không mở PR, không merge, không deploy app chính, không đụng `holdout/`.

## Luật cứng

1. Làm đúng SPEC 0.4.1. Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-FIX-G2.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

Thêm: không sửa nhãn để lượt chấm đạt; không dùng mẫu / họ mẫu của `holdout/`; không `git stash`; commit không attribution AI.
