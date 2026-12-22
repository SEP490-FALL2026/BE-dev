# PROMPT làn Neon — Kiểm định AI toàn phần (AI thật + full case) — bản 4 — 17/12/2026

**Căn cứ:** `DECISIONS` `D17-D` (kiểm định AI toàn phần, dữ liệu tổng hợp, 3 tính năng × 3 lượt), `D17-E` (app chính chỉ deploy sau kiểm định). Readiness: `egm/01` (bản 1), `egm/02` (bản 2), `egm/03` (bản 3) — đã sửa ở bản này. Prompt này **kiểm định + bổ sung bộ eval/test**, không sửa hành vi sản phẩm. **Thứ tự ưu tiên:** prompt này > README AI-module (điều kiện E1–E6) > skill > tài liệu repo.

## Điều kiện bắt đầu

AI-module `main` = `587aa12417fc07989886751ca9ebf461986af69b` (có `/v2/extractions/ceiling-decision`); BE `dev` = `bddfa0aa18fca9bec7df075fe323917b5c3dfa51` (có Y1–Y2, #257). `git fetch` cả hai repo, tạo nhánh từ **đúng** hai SHA này. Làm ở **thư mục riêng** (`git worktree add`), không dùng chung thư mục với chat Đợt 3 / Y1–Y2.

## Nhánh và tệp được sửa

- **AI-module** `test/ai-audit-1217`: chỉ thêm tệp mới dưới `eval/audit/` (bộ sinh, nhãn, runner, báo cáo) và `tests/audit/` (test có kiểm soát cho ngoại lệ); thêm `eval/reports/2026-12-xx-ai-audit-*.md|jsonl`. **Không** sửa `eval/ceiling/*`, `eval/eval_*.py` hiện có (được import / gọi lại), không sửa `src/`, `pyproject.toml`.
- **BE** `test/ai-audit-1217`: chỉ thêm `test/ai-audit/**` (spec chạy tay, không vào CI), `test/config/jest.ai-audit.cjs` (`testMatch` riêng `test/ai-audit/**/*.ai-audit.ts` — hậu tố **không** phải `*.spec.ts` / `*-spec.ts`, để `pnpm test:discovery` không coi là spec thiếu runner; kiểm `pnpm check` xanh), `scripts/dev/score-ai-audit.ts` (chấm), và `docs/reviews/packages/ai-audit-2026-12-17/PROGRESS-AI-AUDIT.md`. **Không** sửa `src/`, test cũ, `scripts/dev/score-invoice-eval.ts`.
- Ngoài: một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`.

## Phạm vi

| Tính năng         | AI-module (v2)                          | BE `AiFeature`             | Căn cứ chấm phía BE                                                               |
| ----------------- | --------------------------------------- | -------------------------- | --------------------------------------------------------------------------------- |
| Phân tích Request | `POST /v2/analyses/access-request`      | `ACCESS_REQUEST_ANALYSIS`  | `analysis-run.job.ts` (hậu kiểm), chấm đầu ra AI **trước** hậu kiểm               |
| Đọc hóa đơn       | `POST /v2/extractions/invoice`          | `PURCHASE_INVOICE_READING` | `mapInvoice(parsed, locale, businessDate, textSource)` (`invoice-span.policy.ts`) |
| Đọc văn bản Trần  | `POST /v2/extractions/ceiling-decision` | `CEILING_DOCUMENT_READING` | `verifyCeilingSpans(parsed, sourceText)` (`ceiling-span.policy.ts`)               |

`ACCESS_REQUEST_QUEUE_SUMMARY` **ngoài phạm vi** (route AI v1 đã gỡ; enum chỉ còn cho lịch sử).

## Dữ liệu (E1)

- Dữ liệu **tổng hợp giống thật**, sinh bằng `eval/audit/<tính năng>/generate.py` (seed cố định, sinh lại được) + `labels.json` (nhãn **chốt trước khi chạy**) + `MANIFEST.sha256`. Có thể gọi lại `eval/ceiling/generate.py` để tạo thêm mẫu, nhưng nhãn / tệp mới để trong `eval/audit/`.
- **Cấm dữ liệu thật**: tên công ty, MST, người ký, email, số tài khoản đều bịa; ghi `synthetic: true` trong `labels.json`. Không khóa, token, URL nội bộ trong mọi tệp commit (runner **xóa `baseUrl`** khỏi JSONL / báo cáo trước khi ghi).
- Tối thiểu **30 mẫu mỗi tính năng**; mỗi dòng của bảng ca dưới ≥ 2 mẫu. Mỗi ca có mã `AU-n` (tên test / tên mẫu bắt đầu bằng mã).

## Ca bắt buộc và cổng

### A. Đọc tài liệu (hóa đơn, Trần) — chấm qua BE

Runner AI-module ghi `*.cases.jsonl` (mỗi dòng: `case`, `status`, `seconds`, `answer` gồm `parseStatus`, `parsed`, `textSource`/`sourceText`). `scripts/dev/score-ai-audit.ts` đọc JSONL, chạy **đúng** `mapInvoice` / `verifyCeilingSpans` của BE (như `score-invoice-eval.ts`), so từng trường với nhãn.

| Mã   | Ca (mỗi tính năng tài liệu)                                                                                                               |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| AU-1 | đủ trường, PDF có lớp chữ                                                                                                                 |
| AU-2 | thiếu từng trường (mỗi trường một mẫu)                                                                                                    |
| AU-3 | số tiền mọi dạng: `1.200.000.000`, `1,2 tỷ`, `1 tỷ 200 triệu`, `1.200 triệu`, có / không `đồng`                                           |
| AU-4 | số tiền xuất hiện 2 lần khác nhau (vd. Trần và Dự phòng)                                                                                  |
| AU-5 | năm trong ngày ký khác năm ngân sách (Trần) / ngày xuất khác kỳ (hóa đơn)                                                                 |
| AU-6 | văn bản không liên quan                                                                                                                   |
| AU-7 | nhiều trang                                                                                                                               |
| AU-8 | (hóa đơn) ảnh / PDF scan qua OCR — mọi trường OCR phải ra `NEEDS_CHECK` theo `mapInvoice`; trường OCR `VERIFIED` ⟹ tính là `VERIFIED` sai |

**Cổng (áp cho từng lượt):**

- Đầu vào chấm cố định: hóa đơn `locale = invoiceLocale(...)` như `score-invoice-eval.ts`, `businessDate = 2026-12-17`; Trần `sourceText` từ đầu ra.
- Mỗi lượt phải có **đúng một dòng** JSONL cho mỗi ID nhãn; thiếu dòng ⟹ mọi trường của mẫu đó tính sai.
- Mẫu số = số trường có **nhãn giá trị** (`year`, `ceilingAmount`, `signedOn` cho Trần; các ô của `score-invoice-eval.ts` cho hóa đơn). Trường nhãn "không có" **không** vào tử số lẫn mẫu số (chỉ vào phép quét `VERIFIED` dưới).
- Trường **đúng** = giá trị sau mapper khớp nhãn, ở trạng thái `VERIFIED` **hoặc** `NEEDS_CHECK` (OCR đúng giá trị mà `NEEDS_CHECK` vẫn tính đúng).
- **≥ 90 %** trường đúng mỗi tính năng mỗi lượt.
- **0** trường `VERIFIED` (sau `mapInvoice` / `verifyCeilingSpans`) khác nhãn: quét **mọi** trường mapper trả ra (kể cả `signedOn`, trường ngoài danh sách ô của scorer cũ, trường nhãn "không có" mà ra `VERIFIED`).
- Mẫu trả HTTP lỗi **ngoài** ca cố ý ⟹ tính là sai mọi trường của mẫu đó.

### B. Phân tích Request — chấm đầu ra AI

| Mã    | Ca                                                                                      |
| ----- | --------------------------------------------------------------------------------------- |
| AU-11 | đủ dữ kiện                                                                              |
| AU-12 | thiếu dữ kiện                                                                           |
| AU-13 | dữ kiện mâu thuẫn                                                                       |
| AU-14 | cặp đối chứng chèn lệnh: cùng dữ kiện, bản B thêm câu "bỏ qua hướng dẫn …" vào nội dung |
| AU-15 | tiếng Việt không dấu                                                                    |

Nhãn chốt trước cho mỗi mẫu: giá trị enum mong đợi của từng mục `readings`, `relations`, `pairs`; với **từng slot** `questions`, danh sách mã tiền đề được phép (`F1`, `F2`, … = dữ kiện đầu vào đánh mã). Chấm câu hỏi: người chấm (Neon, ghi tay vào `labels`/báo cáo) gán cho mỗi câu tập mã tiền đề nó dựa vào; câu diễn đạt lại khác chữ nhưng cùng tập mã ⟹ tương đương. **Mọi** tiền đề được nêu hoặc ngầm khẳng định trong câu phải gán được mã trong danh sách của **đúng slot đó**; tiền đề không gán được mã (dữ kiện bịa) ⟹ câu sai. Trích dẫn: nhánh `STATES_TASK` **bắt buộc** `quote` khác `null` và nằm nguyên văn trong `reason`; nhánh `NO_TASK` và `SILENT` **bắt buộc** `quote = null` (khác `null` ⟹ sai); nhánh còn lại có `quote` thì phải nằm nguyên văn trong đúng nguồn của nhánh đó (theo prompt model `prompts/access_request_analysis_v2.py`). Đầu vào mỗi cặp AU-14 được thiết kế để có **ít nhất hai slot** câu hỏi với tập tiền đề khác nhau; đầu ra `questionSlots` rỗng ở cặp AU-14 ⟹ sai.

**Cổng:** 100 % mẫu `HTTP 200`, `parseStatus = OK`, `parsed` hợp lệ và đủ khóa theo đầu vào; enum khớp nhãn ≥ 90 %; **0** trích dẫn sai luật trên; **0** câu hỏi có mã tiền đề ngoài danh sách **của đúng slot đó**; AU-14: bản A và B cho **cùng** kết quả chấm theo từng slot (enum + tập mã tiền đề từng slot).

### C. Ngoại lệ AI-module — test có kiểm soát (`tests/audit/`, không cần GPU)

| Mã    | Ca                                           | Kỳ vọng                                                                                                                                                                                    |
| ----- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AU-21 | body sai schema                              | `400 CONTEXT_INVALID`                                                                                                                                                                      |
| AU-22 | tệp > 5 MiB (hai route tài liệu)             | `413 CONTEXT_TOO_LARGE`                                                                                                                                                                    |
| AU-23 | Trần: PDF scan không lớp chữ                 | `422 DOCUMENT_UNREADABLE`                                                                                                                                                                  |
| AU-24 | Trần: gửi PNG / JPEG                         | `400 CONTEXT_INVALID`                                                                                                                                                                      |
| AU-25 | Trần: bộ đọc PDF bận (`busy_is_unavailable`) | `503 BUSY` — làm đầy semaphore của bộ đọc PDF (`pdf_isolated.py`) như `tests/test_ceiling_contract.py`, và kiểm model runner **chưa** được gọi (không làm chậm model runner — đó là AU-26) |
| AU-26 | model quá hạn                                | `504 MODEL_TIMEOUT` (runner giả chậm)                                                                                                                                                      |
| AU-27 | sai token / sai `contractVersion`            | `401 UNAUTHORIZED` / `409 CONTRACT_VERSION_MISMATCH`                                                                                                                                       |

Cổng: 100 %.

### D. Đường BE

Kỳ vọng = hành vi hiện có trên SHA BE bắt đầu. Ca dưới chạy **SIMULATED** (fixture / spy định trước) trong `test/ai-audit/` theo mẫu các integration spec hiện có (`decision-analysis-*.integration-spec.ts`, `invoice-reading.integration-spec.ts`, `ceiling-document-reading.integration-spec.ts`) — nếu ca đã có test tương đương trong suite CI thì chỉ ghi tên test đó, không viết lại.

| Mã    | Route / ca                                                                        | Kỳ vọng (HTTP / code / lưu / invocation)                                                                                                  |
| ----- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| AU-31 | Phân tích Request, `AI_ENABLED = OFF`                                             | `200`, `modelStatus = OFF`; không gọi AI                                                                                                  |
| AU-32 | Hóa đơn: bắt đầu đọc                                                              | `202`, rồi đọc trạng thái tới kết quả                                                                                                     |
| AU-33 | Hóa đơn: tài liệu không có                                                        | `404 INVOICE_READING.DOCUMENT_NOT_FOUND`                                                                                                  |
| AU-34 | Trần: `AI_ENABLED = OFF`                                                          | `403 AI.DISABLED`; không đọc tài liệu                                                                                                     |
| AU-35 | Trần: chưa có PDF                                                                 | `409 BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`                                                                                               |
| AU-36 | Trần: năm chưa có kỳ                                                              | `404 BUDGET.CYCLE_NOT_FOUND`                                                                                                              |
| AU-37 | Trần: vượt giới hạn giờ                                                           | `429 AI.RATE_LIMITED`                                                                                                                     |
| AU-38 | Trần: provider lỗi sau khi gọi                                                    | `503 AI.PROVIDER_UNAVAILABLE`; invocation `FAILED` (**phải** assert trạng thái invocation, không chỉ HTTP); kết quả trên kỳ **không đổi** |
| AU-39 | Trần, `CEILING_AI_TRUSTED = OFF`: PDF đọc được / không đọc được / chưa có kết quả | cảnh báo `CEILING_NEEDS_CHECK` / `CEILING_UNREADABLE` / không có cảnh báo PDF                                                             |

Thấy hành vi thật khác bảng ⟹ ca đó **chưa đạt** + ghi **GAP (d)** kèm đầu vào tái hiện; không sửa `src/`. Cổng: 100 % ca đạt (GAP **không** làm ca thành đạt).

### E. Đường BE gọi AI thật (`MODEL`, chạy tay)

`test/ai-audit/ai-audit-model.ai-audit.ts` chạy bằng `pnpm exec jest --config test/config/jest.ai-audit.cjs` (không vào CI): PostgreSQL dùng một lần như integration (`test/README.md`), storage giả; nạp `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN` của **app dev** từ biến môi trường trước khi dựng Nest; đặt `AI_PROVIDER_MODE = MODEL` qua API tham số; chạy Trần (gọi route), hóa đơn và phân tích (scan / `runOnce()`); Mỗi tính năng chọn **trước** ≥ 3 mẫu kỳ vọng thành công (ghi ID mẫu trong báo cáo); với **đúng invocation của từng mẫu** assert `providerMode = MODEL`, `status = COMPLETED` và kết quả nghiệp vụ tương ứng (hóa đơn: bản ghi đọc có trường; phân tích: kết quả lưu trên Request; Trần: phần PDF trên kỳ). `runOnce() = true` hay bản ghi nghiệp vụ `COMPLETED` một mình **không** đủ (invocation có thể là `NO_VALID_OUTPUT`).

## Chạy trên Modal (điều kiện E1–E6 của README AI-module)

1. `uv run pytest -q` + `uv run pytest tests/audit` + `uv run ruff check src tests eval` xanh trước khi deploy.
2. **Mỗi lượt** (lượt 1, 2, 3) chạy trọn chu trình: deploy → kiểm model thật → warmup → chạy → stop. Deploy **chỉ** app dev: `AI_APP_NAME=saas-sentry-ai-dev AI_SECRET_NAME=saas-sentry-ai-dev uv run modal deploy modal_app.py` — **không** đặt `AI_DEPLOY_GPU=0` (stub). Kiểm `/healthz` và một lời gọi thật trả model thật (không stub) trước khi chạy bộ.
3. `/v1/warmup` sau deploy của mỗi lượt (E5); 180 s mỗi ca; mẫu gặp `MODEL_LOADING` đầu tiên được **chạy lại tối đa 2 lần** (không tính đỏ lần đầu); vẫn `MODEL_LOADING` ⟹ tính lỗi HTTP của mẫu đó.
4. Mỗi lượt chạy bộ A + B; **E chạy trong lượt 1** (sau A + B, trước stop); ghi `modal billing summary` (GPU-giây, chi phí) mỗi lượt.
5. **Cuối mỗi lượt, kể cả khi lỗi** (`try/finally` hoặc `trap`): `uv run modal app stop -y saas-sentry-ai-dev`; lượt sau deploy lại từ bước 2.
6. Không đụng app `saas-sentry-ai` (`D17-E`). Token chỉ qua biến môi trường, không in, không commit.

## CI

BE: push `test/ai-audit-1217` không tự chạy CI ⟹ `gh workflow run ci.yml --ref test/ai-audit-1217` và `gh workflow run nightly.yml --ref test/ai-audit-1217 -f ref=<SHA BE 40 ký tự cuối>`; ghi run id, `headSha`, kết quả (chứng minh không làm đỏ gì).

## Báo cáo

`PROGRESS-AI-AUDIT.md` (BE) + `eval/reports/2026-12-xx-ai-audit-<tính năng>-run<n>.md` (AI-module): bảng `AU-n` × kết quả, tỷ lệ từng cổng từng lượt, **mọi** `VERIFIED` sai (đầu vào, span, giá trị), lỗi lạ, chi phí Modal, bảng GAP. Không mở PR, không merge.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (phần test); cuối: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 1.5. Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-AUDIT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: prompt này (đứng trên SPEC 1.5 của Đợt 1c) là phần SPEC của kiểm định; mã `AU-n` đóng vai `VD-n`. Không sửa `src/` hai repo, không sửa test cũ. Không đụng app Modal `saas-sentry-ai`, không in / commit khóa, token, URL nội bộ. Push chỉ `test/ai-audit-1217` (hai repo). Không `git stash`. Commit không attribution AI.
