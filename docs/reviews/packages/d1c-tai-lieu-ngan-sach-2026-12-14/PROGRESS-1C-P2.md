# Tiến độ Đợt 1c · pha 2 (`feat/d1c-van-ban-tran`)

Điều kiện bắt đầu SPEC §5.3 đã kiểm và đạt:
- `origin/dev` có `prisma/migrations/20261231005600_budgets_form_documents` và `src/modules/budgets/budget-forms/ceiling-form.policy.ts`.
- PR làn Bảo (`#251`, `feat/d1c-tai-lieu`) merge lúc `2026-12-17T07:07:50Z` (≤ `22/12/2026 23:59` giờ VN).
- Nhánh `feat/d1c-van-ban-tran`: AI-module tạo từ `origin/main`, BE tạo từ `origin/dev` (`ff441d1aa`).

## Bảng tiến độ theo task

| Task | Repo | Commit | Lệnh kiểm chính | Kết quả |
| --- | --- | --- | --- | --- |
| P2-1 | AI-module | `efaab25cb3d27c0bad6fd21b24fdde085f935d19` | `uv run pytest -q --basetemp=./.pytest_temp_p2`, `uv run ruff check src tests`, MUT-12 máy | Đủ route `/v2/extractions/ceiling-decision`, `allow_ocr=False`, `busy_is_unavailable=True`, prompt + schema + parser + golden fixtures + `MANIFEST.sha256`. 290 passed, 6 skipped, 27 deselected; ruff sạch; MUT-12 đỏ đúng C-29. |
| P2-2 | AI-module | `067a29a90bcfa48867ddf87fd471ef47f88193b6` | `uv add --dev reportlab`, `uv run pytest -q eval/test_eval_ceiling.py --basetemp=./.pytest_temp_p2`, deploy `saas-sentry-ai-dev` (`efaab25`) → chạy eval → `modal app stop -y saas-sentry-ai-dev` | 17/17 test bộ chấm C-37 xanh; eval chạy thật trên `saas-sentry-ai-dev` ra **KHÔNG ĐẠT** (chi tiết mục Eval bên dưới); app dev đã dừng. |
| P2-0 | BE | `ca512f52a16be3edc857c1300f6a2840daa226ed` | `prisma:validate`, `prisma:generate`, `tsc --noEmit`, `eslint` theo tệp, Jest unit `ai-assist` + `operating-parameters`, `test:gates` | Migration `20261231005700_ai_assist_ceiling_feature` thêm `CEILING_DOCUMENT_READING`; thêm `CEILING_AI_TRUSTED` mặc định `OFF` và `BudgetFactsService.ceilingAiTrusted()`. 45/45 unit, 375/375 gates qua. |
| P2-3 | BE | `0bfee283572efa9f2afa4cb2f4949de9d4c2f742` | `tsc --noEmit`, `eslint` theo tệp, Jest `ceiling-document-check.json.spec.ts`, `test:gates` | Thêm `ceilingDocumentOf` và `recordCeilingDocumentPdf` trên `BudgetsApi` (đối tượng kết quả phân biệt trạng thái để giữ ranh giới module), triển khai kiểm lại dưới khóa + ghi `ceiling_document_check` trong `CeilingFormService`. |
| P2-4 + P2-5 | BE | `d67e409c5`, `8cd1e5a15`, `677ae010f`, `70bae2dc4`, `7b2738a2202811ada690cb92dae9828eb38bdd39` | `tsc --noEmit`, `eslint`, Jest unit `ai-assist` + `budgets/cycle`, `test:gates`, `arch:docs:check`, `openapi:export`, `gh workflow run ci.yml` + `nightly.yml` | Thêm `ceiling-span.policy`, `ceiling-document-reading.service`, `ceiling-document.controller` (`POST /budgets/cycles/:year/ceiling-document/ai-check`), rate-limit `'ai-ceiling-reading'`, `AiServiceClient` + `SimulatedClient`, fixtures + `MANIFEST.sha256`, integration spec C-30 → C-35, C-64, C-65, OpenAPI (516 → 517 routes) và `docs/generated/{routes,module-graph}.md`. **Dừng ở GAP-2** do `ai-invocations-schema.integration-spec.ts` ngoài danh sách tệp PLAN 1.6. |

## Kết quả Eval P2-2

- **Kết luận cổng SPEC §5.1:** **KHÔNG ĐẠT**
- **SHA triển khai trên app dev `saas-sentry-ai-dev`:** `efaab25cb3d27c0bad6fd21b24fdde085f935d19`
- **URL app dev (đã dừng bằng `modal app stop -y saas-sentry-ai-dev`):** `https://phipbse185046--saas-sentry-ai-dev-web.us-east.modal.run`
- **Số liệu:** **42/45** trường đúng (**93.3%** ≥ 90%), nhưng có **1 lỗi `VERIFIED` sai** ở trường `year` (ca `C03`: văn bản không ghi năm ngân sách trong tiêu đề/nội dung nhưng mô hình Qwen3.5-4B sao chép `"2027"` từ ngày ký `20/01/2027` và khớp span trên văn bản nên qua bước kiểm span thành `VERIFIED`).
- **Báo cáo chi tiết (AI-module):** `Code/AI-module-SEP/eval/reports/2026-12-17-ceiling-v1.md`
- **Khuyến nghị (D14-49, D14-56):** Giữ `CEILING_AI_TRUSTED = OFF` mặc định; chỉ cân nhắc bật sau khi tinh chỉnh prompt/chống nhầm năm ký với năm ngân sách và chạy lại eval đạt 0 lỗi `VERIFIED`.

## Đột biến (MUT)

Cả 4 đột biến P2 đều bị bắt đúng ca SPEC §7. Ba nhánh tạm CI (`mut/d1c-MUT-10`, `mut/d1c-MUT-11`, `mut/d1c-MUT-24`) đã được xóa trên cả GitHub và máy sau khi đối chiếu log.

| MUT | Môi trường | Thay đổi đột biến | Ca đích | Kết quả |
| --- | --- | --- | --- | --- |
| MUT-10 | CI (`mut/d1c-MUT-10`) | Bỏ tính lại cảnh báo theo Trần hiện tại khi đọc kỳ | C-31 | Đỏ đúng `ceiling-document-reading.integration-spec.ts` (nhận `CEILING_AMOUNT_MISMATCH` sai kỳ vọng sau khi sửa Trần). [Run 50006206680](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50006206680) |
| MUT-11 | CI (`mut/d1c-MUT-11`) | Bỏ cờ `CEILING_AI_TRUSTED` khi chiếu cảnh báo | C-32 | Đỏ đúng `ceiling-document-reading.integration-spec.ts` (nhận `CEILING_AMOUNT_MISMATCH` thay vì `CEILING_NEEDS_CHECK` khi `CEILING_AI_TRUSTED = OFF`). [Run 50006125515](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50006125515) |
| MUT-12 | Máy (pytest AI-module) | Bỏ điều kiện `allow_ocr` trong `pdf_worker.py` (`if result is None and allow_ocr:` → `if result is None:`) | C-29 | Đỏ đúng `test_allow_ocr_false_rejects_scanned_pdf_without_calling_ocr` tại `assert not marker.exists()`. Đã hoàn tác sạch. |
| MUT-24 | CI (`mut/d1c-MUT-24`) | Bỏ kiểm lại tệp dưới khóa trong `recordCeilingDocumentPdf` | C-65 | Đỏ đúng `ceiling-document-reading.integration-spec.ts` (trả 200 thay vì 409 khi tệp bị gỡ trong lúc AI đang chạy). [Run 50010422441](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50010422441) |

## CI và nightly (BE)

- SHA `d67e409c5`: [CI lượt 1 (50005938627)](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50005938627) — đỏ OpenAPI 429 (`HTTP_TOO_MANY_REQUESTS`), drift `openapi.json`, và mock `ceilingAiTrusted` trong `cycle.service.spec.ts` → đã sửa ở `8cd1e5a15`.
- SHA `70bae2dc4`: [CI (50011808816)](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50011808816) — đỏ `arch:docs:check` do thiếu cập nhật `docs/generated/module-graph.md` → đã sửa ở `7b2738a22`.
- **SHA triển khai cuối `7b2738a2202811ada690cb92dae9828eb38bdd39`:**
  - **Backend CI:** [Run 50014772811](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50014772811)
    - Xanh: `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (3)` (chứa `ceiling-document-reading.integration-spec.ts` mới — toàn bộ C-30 → C-35, C-64, C-65 qua).
    - Đỏ: `integration (1)` (ID `154173167974`) — đỏ `test/integration/ai-assist/ai-invocations-schema.integration-spec.ts` (xem **GAP-2**, dừng phiên) và 1 lỗi flake không liên quan `test/integration/licensing/k4-key-pool-return.integration-spec.ts` (xem **GAP-6**).
    - Đang chạy tại thời điểm chốt báo cáo: `integration (2)` (ID `154173168084`).
  - **Backend nightly (`-f ref=7b2738a2202811ada690cb92dae9828eb38bdd39`):** [Run 50014779166](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50014779166)
    - Xanh: `mutation`, `flows`, `integration-inband`, `integration (1)`, `integration (3)`.
    - Đang chạy tại thời điểm chốt báo cáo: `integration (2)` (ID `154173064229`).

## Bảng GAP

| GAP-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| GAP-1 | SPEC §5.1, P2-1 | `Code/AI-module-SEP/src/ai_service/runner.py` | Tệp không nằm trong danh sách P2-1 của PLAN 1.6. `StubRunner.generate` chỉ phân nhánh theo schema hóa đơn/phân tích nên chế độ stub (`AI_DEPLOY_GPU=0`) chưa trả kết quả giả cho `/v2/extractions/ceiling-decision`. Test dùng `RecordingRunner`/`ExplodingRunner`. | Giữ nguyên không sửa theo Luật cứng #4; bổ sung nhánh stub cho `CEILING_DECISION_SCHEMA` nếu sau này cần chạy demo/local không GPU. |
| **GAP-2 (DỪNG PHIÊN)** | SPEC §5.2, §8, P2-0 | `test/integration/ai-assist/ai-invocations-schema.integration-spec.ts` (dòng 97) | Test ghim cứng danh sách 3 giá trị enum `AiFeature` trong PostgreSQL (`ACCESS_REQUEST_QUEUE_SUMMARY`, `ACCESS_REQUEST_ANALYSIS`, `PURCHASE_INVOICE_READING`). Migration P2-0 thêm `'CEILING_DOCUMENT_READING'` làm job `integration (1)` đỏ tại test này. Tệp **không nằm trong danh sách tệp PLAN 1.6**. | **Dừng phiên theo Luật cứng #4**, không tự sửa tệp ngoài PLAN. Xin điều phối/Owner duyệt cho bổ sung `'CEILING_DOCUMENT_READING'` vào mảng kỳ vọng của `ai-invocations-schema.integration-spec.ts` rồi chạy lại CI. |
| GAP-3 | SPEC §5.2, P2-4 | `src/modules/ai-assist/ceiling-document/ceiling-document-reading.service.ts` | SPEC §5.2 chỉ quy định `CEILING_AI_TRUSTED` cho cảnh báo lúc đọc, không đặt cờ bật/tắt riêng cho việc gọi AI đọc văn bản Trần. `CeilingDocumentReadingService` kiểm cờ tổng `AI_ENABLED` (`OFF` ⟹ 403 `AI.DISABLED`), khớp mô tả trong `parameter-definitions.policy.ts`. | Xác nhận giữ kiểm `AI_ENABLED` khi gọi endpoint `/ai-check`. |
| GAP-4 | SPEC §5.2, P2-3/P2-4 | `src/modules/budgets/public/budgets.api.ts`, `src/modules/ai-assist/ceiling-document/ceiling-document-reading.service.ts` | Gate `architecture-boundaries` cấm `budgets/public/budgets.api.ts` re-export class lỗi nội bộ từ `../budget/budget.errors`; gate `module-layout` cấm khai báo class lỗi trong `*.service.ts`. Đã dùng đối tượng kết quả phân biệt trạng thái (`status: 'OK' \| 'MISSING' \| 'CYCLE_NOT_FOUND' \| 'YEAR_PAST'` và `status: 'RATE_LIMITED'`). | Giữ kiểu trả về phân biệt trạng thái (không đổi hành vi HTTP/OpenAPI). |
| GAP-5 | Luật cứng #1(c) | `test_ceiling_contract.py`, `test_pdf_isolated_allow_ocr.py`, `ceiling-document-reading.service.spec.ts`, `ai-service-client.service.spec.ts`, `invocation-content.json.spec.ts` | Các test bổ sung ngoài bảng `C-n`/`MUT-n`: roundtrip golden fixture, từ chối non-PDF, unit schema/parser, bearer 401 (`test_ceiling_contract.py`); PDF lớp chữ với `allow_ocr=False`, giữ nguyên 422 hóa đơn mặc định, gọi worker trực tiếp (`test_pdf_isolated_allow_ocr.py`); tệp > 3 MiB đánh dấu `unreadable` không gọi AI (`ceiling-document-reading.service.spec.ts`); ánh xạ 422/503 (`ai-service-client.service.spec.ts`); codec `CEILING_DOCUMENT_READING` (`invocation-content.json.spec.ts`). | Giữ các test này để tăng độ phủ hợp đồng và biên lỗi. |
| GAP-6 | CI `50014772811` | `test/integration/licensing/k4-key-pool-return.integration-spec.ts` | Trong CI `integration (1)` có 1 lỗi không liên quan phạm vi 1c (`LICENSE_KEY.WITHDRAWN` vs `LICENSE_KEY.RETURNED_TO_STORE` cùng mili-giây); cùng suite qua trong nightly `integration (1)` (`50014779166`). | Ghi nhận là flake sẵn có ngoài phạm vi Đợt 1c. |

## Sửa sau review (17/12/2026)

Tiếp trên nhánh `feat/d1c-van-ban-tran` từ `81be8f6d4` (`origin/dev` giữ nguyên `ff441d1aa`, không rebase; AI-module không sửa).

| Mục | Commit | Test và hành vi |
| --- | --- | --- |
| X1 (R1) | `5b68cf277` | `ceiling-span.policy.ts`: giới hạn dạng `<số>[.,]<phần> tỷ` chỉ nhận 1–2 chữ số phần thập phân; 3+ chữ số trả `null` (`NEEDS_CHECK`). Unit `C-X1` trong `ceiling-span.policy.spec.ts` (`1.200 tỷ` ⟹ `null`, `2,500 tỷ` ⟹ `null`, `1,25 tỷ` ⟹ `1250000000`), giữ nguyên C-37. |
| X2 (R2) | `bb5aaaa69` | `ceiling-document.controller.ts`: đổi 404 `BUDGET_CYCLE.NOT_FOUND` thành `BUDGET.CYCLE_NOT_FOUND` (`The budget cycle of that year does not exist.`), cập nhật `test/support/openapi-example-route-codes-ai-assist.ts` và sinh lại `openapi.json`. Integration `C-X2` trong `ceiling-document-reading.integration-spec.ts` kiểm năm chưa có kỳ ⟹ 404 `BUDGET.CYCLE_NOT_FOUND`. |
| X3 (R3) | `bb1e8ffd2` | `ai-invocations-schema.integration-spec.ts`: thêm `'CEILING_DOCUMENT_READING'` cuối mảng `AiFeature`; `operating-parameters-http.integration-spec.ts`: thêm `'CEILING_AI_TRUSTED'` (nhãn, nhóm `AI`, đơn vị `switch` / `công tắc`, mặc định `OFF`, tổng `34`). Thân commit ghi `SPEC 1c §5.2: thêm CEILING_DOCUMENT_READING / CEILING_AI_TRUSTED vào kỳ vọng`. |
| X4 (M7) | `f02fca649` | Unit `C-X4` trong `ceiling-document-reading.service.spec.ts`: `AI_ENABLED = OFF` ⟹ `AiDisabledError`, không gọi `ceilingDocumentOf` và không gọi AI client. |

### Kiểm chứng sau review

- Quick check trên máy (`f02fca649e64aad4fc53ebc15a6c8293b782b24e`): `tsc --noEmit` qua, `eslint` (heap 6144 MiB) trên 8 tệp đã sửa qua, `pnpm arch:check` + `pnpm rules:check` + `pnpm arch:docs:check` qua, `pnpm exec jest --runInBand src/modules/ai-assist/ceiling-document` qua 24/24 test (2 suite), `pnpm test:gates` qua 375/375 test (19 suite).
- **Backend CI (`f02fca649e64aad4fc53ebc15a6c8293b782b24e`):** Xanh **8/8** job (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`), bao gồm `k4-key-pool-return.integration-spec.ts` (R4). [CI 50044289599](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50044289599)
- **Backend nightly (`-f ref=f02fca649e64aad4fc53ebc15a6c8293b782b24e`):** Xanh **6/6** job (`mutation`, `flows`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`). [Nightly 50044294981](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50044294981)

### Đột biến sau review

Hai nhánh tạm CI (`mut/d1c-X1`, `mut/d1c-X2`) đã được xóa trên cả GitHub và máy sau khi đối chiếu log.

| MUT | Môi trường | Thay đổi đột biến | Ca đích | Kết quả |
| --- | --- | --- | --- | --- |
| MUT-X1 | CI (`mut/d1c-X1`) | Bỏ giới hạn 1–2 chữ số trên `TY_DEC_RE` (`[0-9]{1,2}` → `[0-9]+`) | C-X1 | Đỏ đúng `ceiling-span.policy.spec.ts` ở 2 ca `1.200 tỷ -> null` và `2,500 tỷ -> null` (1/1228 suite failed duy nhất). [Job quality 154275348552](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50044560430/job/154275348552) |
| MUT-X2 | CI (`mut/d1c-X2`) | Đổi mã 404 trong `ceiling-document.controller.ts` về `BUDGET_CYCLE.NOT_FOUND` | C-X2 | Đỏ đúng `ceiling-document-reading.integration-spec.ts` (`Expected: "BUDGET.CYCLE_NOT_FOUND"`, `Received: "BUDGET_CYCLE.NOT_FOUND"`). [Job integration (3) 154274608904](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50044370207/job/154274608904) |
| MUT-X4 | Máy (Jest) | Bỏ dòng kiểm `AI_ENABLED !== 'ON'` trong `ceiling-document-reading.service.ts` | C-X4 | Đỏ đúng `C-X4` (`Expected constructor: AiDisabledError`, `Received constructor: AiProviderUnavailableError`, exit 1). Đã hoàn tác sạch. |

### GAP sau review

| GAP-n | Mục | Tệp | Việc thấy | Cách xử lý |
| --- | --- | --- | --- | --- |
| GAP-7 | Luật cứng #1(c), X3 | `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts` | Ngoài việc bổ sung `'CEILING_AI_TRUSTED'` vào danh sách key và tăng `parameters.size` từ `33` lên `34`, đã thêm khẳng định `label`, `group: 'AI'`, `unit: 'switch'`, `unitLabel: 'công tắc'`, `value: 'OFF'`, `default: 'OFF'` theo chỉ dẫn X3 của prompt sửa sau review (khớp định nghĩa trong `parameter-definitions.policy.ts`). | Giữ nguyên; GAP-2 đã đóng ở X3 và R4 (`k4-key-pool-return.integration-spec.ts`) đã xanh trên cả CI `50044289599` lẫn Nightly `50044294981`. |
