# PLAN 1.6 — Đợt 1c, theo [SPEC 1.5](SPEC.md)

> 15/12/2026. **1.6** = PLAN 1.5 viết gộp theo SPEC 1.5 (một bảng làn, danh sách tệp đầy đủ theo commit, VD → tệp test, MUT theo làn). **Mục "Làn" là nguồn duy nhất về người làm,
> nhánh, thứ tự, tệp báo cáo.** S = sửa, T = tạo. `…/` = `src/modules/`. Vòng mỗi task: viết test `C-n` ⟹ U chạy máy thấy đỏ ⟹ code ⟹ U xanh ⟹ lệnh SPEC §8 ⟹ MUT máy ⟹ commit
> (mỗi commit build được và qua quick check). Tệp ngoài danh sách task ⟹ dừng phiên. Thứ tự ưu tiên khi khác nhau: **SPEC 1.5 > PLAN 1.6 > prompt > skill > tài liệu repo.**

## Làn

| Làn            | Nhánh                               | Task (thứ tự)                            | Bắt đầu khi                                                                                                   | Merge                                                                                                             | Báo cáo               |
| -------------- | ----------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------- |
| **Neon N1**    | `feat/d1c-n1-migration`             | T-N1                                     | `origin/dev` có `prisma/migrations/20261231005400_personnel_system_marks_left` (Đợt 2 B đã merge) và SPEC 1.5 | Điều phối review + merge **đầu tiên**                                                                             | `PROGRESS-1C-NEON.md` |
| **Neon N2**    | `feat/d1c-n2-kho-ask`               | T-N2a ⟹ T-N2b                            | `origin/dev` có `prisma/migrations/20261231005600_budgets_form_documents` (N1 đã merge)                       | Sau N1, **trước** làn Bảo                                                                                         | `PROGRESS-1C-NEON.md` |
| **Bảo**        | `feat/d1c-tai-lieu`                 | P1-2 ⟹ P1-3 ⟹ P1-4 ⟹ P1-5 ⟹ P1-6b ⟹ P1-7 | `origin/dev` có `…5600` (N1 đã merge); làm song song với N2                                                   | Sau N2: rebase lên `origin/dev` có N2, giải tệp chung (bảng dưới), CI + nightly trên SHA đã rebase rồi xin review | `PROGRESS-1C-P1.md`   |
| **Neon P2-AI** | `feat/d1c-van-ban-tran` (AI-module) | P2-1 ⟹ P2-2                              | Sau khi N1 merge                                                                                              | Không merge trước khi P2-BE xong (cùng PR đôi)                                                                    | `PROGRESS-1C-P2.md`   |
| **Neon P2-BE** | `feat/d1c-van-ban-tran` (BE)        | P2-0 ⟹ P2-3 ⟹ P2-4 ⟹ P2-5                | `feat/d1c-tai-lieu` đã merge (SPEC §5.3); nhánh BE tạo từ `origin/dev` **sau** thời điểm đó                   | Sau làn Bảo; mốc cắt SPEC §5.3                                                                                    | `PROGRESS-1C-P2.md`   |

Tệp báo cáo nằm cạnh SPEC (`docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/`), commit sau cùng của nhánh chỉ sửa tệp đó. PR do điều phối mở (người code không mở PR).

## Task — làn Neon

- **T-N1 — Migration + Prisma + kiểu đích + bản ghi tệp (SPEC §4.10, §4.7 "Bản ghi tệp")** · C-26a, C-26b, C-26c · MUT —
  - T `prisma/migrations/20261231005500_budgets_attachment_target_values/migration.sql`, `prisma/migrations/20261231005600_budgets_form_documents/migration.sql`,
    `test/integration/budgets/budget-attachment-targets-migration.integration-spec.ts`.
  - S `prisma/models/budgets.prisma`, `…/budgets/attachment/{budget-attachment.types,budget-attachment.dto,budget-attachment.repo}.ts` (5 đích; `cycleId`, `adjustmentRequestId` trong
    `BudgetAttachmentRecord` + `toRecord`), các nơi dựng bản ghi trong test: `…/budgets/attachment/{budget-attachment-completion.service.spec,budget-attachment-link.service.spec}.ts`,
    `test/integration/budgets/budget-attachment-expiry.integration-spec.ts`; `openapi.json`, `docs/generated/*` (sinh lại).
- **T-N2a — Khóa sửa dự phòng kho khi chờ duyệt (SPEC §4.9)** · C-44, C-44b, C-45, C-46, C-46b, C-60 · MUT-14, MUT-19, MUT-22
  - T `test/integration/budgets/budget-cycle-reserve-review-lock.integration-spec.ts`.
  - S `…/budgets/cycle/{cycle.policy,cycle.policy.spec,cycle-reserve.service,cycle-reserve.service.spec,cycle.service,cycle.service.spec,budget-cycles.controller}.ts` (ca mới ở
    `cycle.policy.spec.ts` viết bằng `it.each` để giữ ≤ 400 dòng), `…/budgets/budget/version.repo.ts` (`yearsWithVersionInReview`), `…/budgets/budget/{budget.errors,budget.http-errors}.ts`
    (`RESERVE_LOCKED_BY_REVIEW`), `test/integration/budgets/budget-cycle-reserve-after-lock.integration-spec.ts` (viết lại SPEC §4.9), `test/support/openapi-example-route-codes-budgets.ts`
    (409 mới của `budgetCycleUpdate`), `openapi.json`, `docs/generated/*`.
  - Mốc CI 1 của làn sau T-N2a.
- **T-N2b — `ASK` kèm BM-10 (SPEC §4.6, §4.11)** · C-21 → C-25 · MUT-8, MUT-9
  - T `…/budgets/proposal/{ask-form.service,ask-form.service.spec}.ts`, `…/budgets/attachment/{adjustment-request-attachment-binder.service,adjustment-request-attachment-binder.service.spec}.ts`,
    `test/support/budget-ask-form.ts`, `test/integration/budgets/budget-adjustment-request-ask-form.integration-spec.ts`, `test/support/api-collection-registry-events-d1c-neon.ts`.
  - S `…/budgets/proposal/form/{proposal-form.service,proposal-form.service.spec}.ts` (`uploadedFormOf`, `requireVnd` công khai),
    `…/budgets/attachment/{budget-attachment-completion.service,budget-attachment-completion.service.spec,budget-attachment-link.service,budget-attachment-link.service.spec,budget-attachment-declaration.service,budget-attachment-uploads.controller,budget-attachment.repo,budget-attachment-expiry.service,budget-attachment.policy}.ts`
    (nhánh `ADJUSTMENT_REQUEST`),
    `…/budgets/adjustment-request/{budget-adjustment-request.dto,budget-adjustment-request.dto.spec,budget-adjustment-request.service,budget-adjustment-request.service.spec,budget-adjustment-request.controller,budget-adjustment-request.errors,budget-adjustment-request.http-errors}.ts`
    (`ASK_ATTACHMENTS_MAX`, kiểu vấn đề cục bộ), `…/budgets/adjustment/budget-adjustment-request.repo.ts` (token codec, `form_lines`, đọc tệp theo lô), `…/budgets/budget/budget.dto.ts` (chỉ
    `export requireFormInAttachments`), `…/budgets/budgets.module.ts`, `…/budgets/README.md`, `docs/rules/database-business.md` (hàng `11b`),
    `test/integration/budgets/{budget-adjustment-request,budget-transfer}.integration-spec.ts`, `test/http/budgets/budget-adjustment-requests.http-spec.ts`,
    `src/cli/seed/steps/{budget-adjustment-requests.steps,budget-adjustment-requests.steps.spec}.ts`,
    `test/support/{openapi-example-route-codes-brv2,openapi-example-messages-brv2,api-coverage-manifest-brv2,api-collection-registry-nested,api-collection-registry-events-w3}.ts`,
    `test/http/platform/openapi-presentation.http-spec.ts`, `openapi.json`, `docs/generated/*`.

## Task — làn Bảo

- **P1-2 — Hàm đọc ô sang `infrastructure` (SPEC §3)** · C-27
  - T `src/infrastructure/spreadsheet/{cells,cells.spec}.ts`. S `…/budgets/proposal/form/{proposal-form.policy,proposal-form-reader.policy}.ts` (xóa bản riêng, import từ `cells.ts`).
- **P1-3 — Capability `budget-forms`, mẫu BM-12 một phòng (SPEC §3, §4.1)** · C-1, C-20 (phần mẫu), C-55 · —
  - T `…/budgets/budget-forms/{budget-forms.controller,budget-forms.dto,budget-forms.errors,budget-forms.http-errors,version-form-template.policy,version-form-template.policy.spec,version-form-template.service,version-form.types}.ts`,
    `test/integration/budgets/budget-version-form-template.integration-spec.ts`. S `…/budgets/budgets.module.ts`, `…/budgets/README.md`.
  - Cùng commit: `test/support/{openapi-example-manifest,openapi-example-route-codes-budgets,api-coverage-manifest}.ts`, `test/http/platform/openapi-presentation.http-spec.ts`, `openapi.json`,
    `docs/generated/*`.
- **P1-4 — Reader + `checkVersionForm` (SPEC §4.3)** · C-2, C-7, C-9, C-9b, C-10 → C-14 · MUT-3, MUT-4, MUT-5
  - T `…/budgets/budget-forms/{version-form-reader.policy,version-form-reader.policy.spec,version-form-check.policy,version-form-check.policy.spec}.ts`. S `…/budgets/budget-forms/version-form.types.ts`.
- **P1-5 — Gửi, `form-check`, lưu, `formCheck`, mọi nơi gửi phiên bản (SPEC §4.4, §4.5, §4.12)** · C-3 → C-6, C-8, C-15 → C-19, C-20 (gửi), C-42, C-61, C-62 · MUT-1, 2, 6, 7, 15, 21, 23
  - T `…/budgets/budget-forms/{version-form.service,version-form.service.spec,version-form.repo,version-form-lines.json,version-form-lines.json.spec,version-form-warnings.json,version-form-warnings.json.spec}.ts`,
    `test/support/budget-form.ts`, `test/integration/budgets/{budget-version-form-send,budget-version-form-read}.integration-spec.ts`, `test/http/budgets/budget-version-form.http-spec.ts`,
    `test/support/api-collection-registry-events-d1c-bao.ts`.
  - S `…/budgets/version/{version.service,version.service.spec,version-access.service,version-access.service.spec,budget-versions.controller}.ts`,
    `…/budgets/public/{budgets.extension-points,budgets.extension-points.spec}.ts` (`totalsOfRows`), `…/budgets/attachment/{budget-attachment-completion.service,budget-attachment-removal.service}.ts`
    (gọi `VersionFormRepo.clear` ở `CHANGES_REQUESTED`), `…/budgets/budget-forms/{budget-forms.controller,budget-forms.dto,budget-forms.errors,budget-forms.http-errors,version-form.types}.ts`,
    `…/budgets/budgets.module.ts`.
  - Nơi gửi phiên bản (SPEC §4.4 mục 4, §4.12): `test/support/{budget-harness,budget-files,builders/budget.builder}.ts`, `test/flows/mf4-budget.flow-spec.ts`,
    `test/integration/budgets/{budget-cycle-lifecycle,budget-cycle-reserve-after-lock,budget-pool-transfer,budget-lifecycle-guards}.integration-spec.ts`,
    `test/integration/requests/budget-versions.integration-spec.ts`, `src/cli/seed/steps/{budget.steps,budget.steps.spec,budget-files,budget-files.spec}.ts`;
    `src/cli/seed/steps/file-builders.spec.ts` chỉ khi đỏ theo SPEC §8 (b).
  - Cùng commit: đăng ký route `form-check`, DTO chi tiết phiên bản: `test/support/{openapi-example-manifest,openapi-example-route-codes-budgets,api-coverage-manifest,api-collection-registry-nested,api-collection-registry-events-w3}.ts`,
    `test/http/platform/openapi-presentation.http-spec.ts`, `openapi.json`, `docs/generated/*`.
  - **Mốc CI 1 của làn** sau P1-5: mọi test gửi phiên bản phải xanh lại.
- **P1-6b — Tệp kỳ, mẫu chung, BM-13, sheet `Kho` (SPEC §4.1, §4.7, §4.8)** · C-36, C-38 → C-41, C-43, C-47 → C-54, C-56 → C-59, C-63 · MUT-13, 16, 17, 18, 20
  - T `…/budgets/budget-forms/{ceiling-form.policy,ceiling-form.policy.spec,ceiling-form.service}.ts`,
    `…/budgets/cycle/{ceiling-document.policy,ceiling-document.policy.spec,ceiling-document-check.json,ceiling-document-check.json.spec}.ts`,
    `test/integration/budgets/{budget-cycle-files,budget-cycle-ceiling-document,budget-cycle-files-concurrency}.integration-spec.ts`.
  - S `…/budgets/attachment/{budget-attachment-completion.service,budget-attachment-completion.service.spec,budget-attachment-declaration.service,budget-attachment-removal.service,budget-attachment-link.service,budget-attachment-link.service.spec,budget-attachment-uploads.controller,budget-attachment-reads.controller,budget-attachment-query.service,budget-attachment.repo,budget-attachment.dto,budget-attachment.mapper,budget-attachment.policy,budget-attachment.errors,budget-attachment.http-errors}.ts`
    (nhánh `CYCLE`, `CYCLE_FORM`), `…/budgets/cycle/{cycle.repo,cycle.service,cycle.dto,package.service,budget-cycles.controller}.ts`, `…/budgets/budget/{budget.errors,budget.http-errors}.ts`
    (`HAS_ATTACHMENTS`, `CEILING_DOCUMENT_MISSING`, `FORM_TOO_LARGE`),
    `…/budgets/budget-forms/{version-form-template.policy,version-form-template.policy.spec,version-form-template.service,version-form-reader.policy,version-form-reader.policy.spec,version-form.service,version-form.repo,version-form.types,budget-forms.controller,budget-forms.dto}.ts`
    (mẫu chung, `Kho`, `CYCLE_FORM`), `test/integration/budgets/{budget-version-form-template,budget-version-form-read,budget-version-form-send}.integration-spec.ts` (C-38, C-47, C-63,
    C-49, C-57), `test/support/budget-form.ts` (`buildCycleForm`, `buildCeilingForm`), `docs/rules/database-business.md` (ví dụ hàng `11b`), `…/budgets/budgets.module.ts`.
  - Cùng commit: đăng ký route tệp kỳ / BM-13 (các tệp như P1-5).
- **P1-7 — Hoàn thiện** · —
  - S `…/budgets/README.md`, `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/PROGRESS-1C-P1.md`; sinh lại tệp sinh nếu còn lệch.

## Task — pha 2 (Neon)

- **P2-1 — AI-module: `allow_ocr`, `busy_is_unavailable`, route, hợp đồng (SPEC §5.1)** · C-29, C-64 (pytest) · MUT-12
  - S `src/ai_service/{pdf_isolated,pdf_worker,app_v2,schema_v2,parsing_v2,contract_v2,errors}.py`, `tests/fixtures/contract_v2/MANIFEST.sha256`; T `src/ai_service/prompts/ceiling_prompt.py`,
    `tests/fixtures/contract_v2/{ceiling.request,ceiling.response.ok}.json`, `tests/test_ceiling_contract.py`, `tests/test_pdf_isolated_allow_ocr.py`.
- **P2-2 — AI-module: eval (SPEC §5.1)** · C-28 · —
  - T `eval/ceiling/{generate.py,labels.json}`, `eval/eval_ceiling.py`, `eval/test_eval_ceiling.py`, `eval/reports/<ngày>-ceiling-v1.md`; S `pyproject.toml`, `uv.lock` (qua `uv add --dev reportlab`).
- **P2-0 — BE nền (SPEC §5.2)** · — · —
  - T `prisma/migrations/20261231005700_ai_assist_ceiling_feature/migration.sql`; S `prisma/models/ai-assist.prisma`, `…/ai-assist/invocation/{invocation.types,invocation-content.json,invocation-content.json.spec}.ts`,
    `…/operating-parameters/{parameter-definitions.policy,parameter-definitions.policy.spec}.ts`, `…/budgets/budget/budget-facts.service.ts` (`ceilingAiTrusted`).
- **P2-3 — BE: cổng budgets (SPEC §5.2)** · — · —
  - S `…/budgets/public/budgets.api.ts`, `…/budgets/budget-forms/{ceiling-form.service,version-form.repo}.ts`, `…/budgets/cycle/{cycle.repo,ceiling-document-check.json,ceiling-document-check.json.spec}.ts`.
- **P2-4 — BE: đọc AI, route, cảnh báo (SPEC §5.2)** · C-30 → C-35, C-37, C-64 (BE), C-65 · MUT-10, 11, 24
  - T `…/ai-assist/ceiling-document/{ceiling-document-reading.service,ceiling-document-reading.service.spec,ceiling-span.policy,ceiling-span.policy.spec,ceiling-document.controller,ceiling-document.dto}.ts`,
    `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts`, `test/fixtures/ai-contract-v2/{ceiling.request,ceiling.response.ok}.json`.
  - S `…/ai-assist/ai-service/{ai-service.types,ai-service-client.service,ai-service-client.service.spec,ai-service-clients.service.spec,ai-service-simulated-client.service,ai-service-simulated.policy,ai-contract-v2.types,ai-contract-v2.types.spec}.ts`,
    `test/fixtures/ai-contract-v2/MANIFEST.sha256`, `src/infrastructure/security/account-rate-limit.ts`, `…/ai-assist/{ai-assist.module,ai-assist-http.module}.ts`,
    `…/budgets/cycle/{ceiling-document.policy,ceiling-document.policy.spec,cycle.service,package.service}.ts` (cảnh báo phần `pdf`, `ceilingAiTrusted`).
- **P2-5 — Đăng ký, báo cáo** · —
  - S `test/support/{openapi-example-manifest,openapi-example-route-codes-ai-assist,api-coverage-manifest}.ts`, `test/http/platform/openapi-presentation.http-spec.ts`, `openapi.json`,
    `docs/generated/*`, `PROGRESS-1C-P2.md` (kết quả eval, đề xuất bật `CEILING_AI_TRUSTED` hay không).

## VD → tệp test

| Tệp test                                                                                                        | C-n                                                                            |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `test/integration/budgets/budget-attachment-targets-migration.integration-spec.ts`                              | C-26a, C-26b, C-26c                                                            |
| `…/budgets/cycle/cycle.policy.spec.ts`                                                                          | C-60 (phần policy), các ca `lockedRefusal`                                     |
| `test/integration/budgets/budget-cycle-reserve-review-lock.integration-spec.ts`                                 | C-44, C-44b, C-45, C-46, C-46b, C-60                                           |
| `test/integration/budgets/budget-adjustment-request-ask-form.integration-spec.ts`                               | C-21, C-22, C-25                                                               |
| `test/http/budgets/budget-adjustment-requests.http-spec.ts`                                                     | C-23, C-24                                                                     |
| `src/infrastructure/spreadsheet/cells.spec.ts` + spec BM-10 có sẵn                                              | C-27                                                                           |
| `…/budget-forms/version-form-reader.policy.spec.ts`, `version-form-check.policy.spec.ts`                        | C-2, C-7, C-9, C-9b, C-10 → C-14                                               |
| `test/integration/budgets/budget-version-form-template.integration-spec.ts`                                     | C-1, C-20 (mẫu), C-55 (P1-3); C-38, C-47, C-63 (P1-6b)                         |
| `test/integration/budgets/budget-version-form-send.integration-spec.ts`                                         | C-3 → C-6, C-8, C-15 (3 ca I), C-16, C-20 (gửi), C-61 (P1-5); C-57 (P1-6b)     |
| `test/integration/budgets/budget-version-form-read.integration-spec.ts`                                         | C-17, C-18, C-19, C-42, C-62 (P1-5); C-49 (P1-6b)                              |
| `test/http/budgets/budget-version-form.http-spec.ts`                                                            | C-15 (`{}`)                                                                    |
| `test/integration/budgets/budget-cycle-files.integration-spec.ts`                                               | C-39, C-40, C-41, C-48, C-50, C-51, C-52, C-54, C-56                           |
| `test/integration/budgets/budget-cycle-ceiling-document.integration-spec.ts`                                    | C-36, C-43, C-53                                                               |
| `test/integration/budgets/budget-cycle-files-concurrency.integration-spec.ts`                                   | C-58, C-59 (2 connection, `Barrier` của `test/support/concurrency-harness.ts`) |
| AI-module `tests/test_pdf_isolated_allow_ocr.py`, `tests/test_ceiling_contract.py`, `eval/test_eval_ceiling.py` | C-29, C-64 (AI), C-37 (bảng vector), C-28                                      |
| `…/ai-assist/ceiling-document/ceiling-span.policy.spec.ts`                                                      | C-37                                                                           |
| `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts`                                       | C-30 → C-35, C-64 (BE), C-65                                                   |

Mỗi tệp integration ≤ 800 dòng, spec unit ≤ 400 dòng (gate); dài hơn ⟹ tách theo hậu tố `-2` và ghi `GAP-n` (ngoại lệ SPEC §8).

## Tệp chung giữa làn Neon N2 và Bảo

Mỗi bên chỉ thêm phần của mình, không sửa phần bên kia; Bảo rebase sau N2 và giữ cả hai.

| Tệp                                                                                                        | N2 (Neon)                                                           | Bảo                                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `…/budgets/attachment/budget-attachment-completion.service.ts` (+ spec)                                    | Nhánh `ADJUSTMENT_REQUEST` của `assertTargetRole` và đường hoàn tất | `completeCycleFile`, nhánh `CYCLE` / `CYCLE_FORM` của `assertTargetRole`, `clear` khi hoàn tất `VERSION` |
| `…/budgets/attachment/budget-attachment-link.service.ts` (+ spec)                                          | `assertCanRead` nhánh `ADJUSTMENT_REQUEST`                          | `assertCanRead` nhánh `CYCLE` / `CYCLE_FORM`                                                             |
| `…/budgets/attachment/budget-attachment-declaration.service.ts`, `budget-attachment-uploads.controller.ts` | Khai tệp `ASK`                                                      | Khai / gỡ tệp kỳ                                                                                         |
| `…/budgets/attachment/budget-attachment.repo.ts`, `budget-attachment.policy.ts`                            | Truy vấn / luật đích `ADJUSTMENT_REQUEST`                           | Truy vấn / luật đích kỳ                                                                                  |
| `…/budgets/cycle/cycle.service.ts` (+ spec)                                                                | `inReview`, `reserveEditable`, `lockedRefusal` đầu vào              | `HAS_ATTACHMENTS` ở `remove`, `ceilingDocument` ở `get`                                                  |
| `…/budgets/budget/{budget.errors,budget.http-errors}.ts`                                                   | `RESERVE_LOCKED_BY_REVIEW`                                          | `HAS_ATTACHMENTS`, `CEILING_DOCUMENT_MISSING`, `FORM_TOO_LARGE`                                          |
| `test/integration/budgets/budget-cycle-reserve-after-lock.integration-spec.ts`                             | Viết lại theo SPEC §4.9 (gửi bằng route hiện có)                    | P1-5: đổi lời gọi `/submission` trực tiếp sang kèm `formAttachmentId`; không đổi kỳ vọng                 |
| `…/budgets/cycle/budget-cycles.controller.ts`, `test/support/openapi-example-route-codes-budgets.ts`       | 409 `RESERVE_LOCKED_BY_REVIEW` của `budgetCycleUpdate`              | Route / mã tệp kỳ, BM-13, phiên bản                                                                      |
| `test/support/api-collection-registry-nested.ts`, `api-collection-registry-events-w3.ts`                   | Mục `budgetAdjustmentRequestList#…`, nạp `events-d1c-neon`          | Mục `budgetVersionGet#…`, `budgetCycle…#…`, nạp `events-d1c-bao`                                         |
| `…/budgets/budgets.module.ts`, `…/budgets/README.md`, `docs/rules/database-business.md`                    | Provider / mô tả / hàng `11b`                                       | Provider / mô tả / ví dụ hàng `11b`                                                                      |
| `test/http/platform/openapi-presentation.http-spec.ts`, `openapi.json`, `docs/generated/*`                 | Phần route của mình                                                 | Phần route của mình; số route ghim cộng lại khi rebase; sinh lại tệp sinh                                |

## Rủi ro

| Rủi ro                                                                   | Giảm                                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Đổi trigger `budget_attachment_guard()` làm hỏng tệp đề xuất / phiên bản | Tạo lại từ bản gốc, thêm nhánh; C-26c chạy lại ca cũ                                              |
| Gửi phiên bản đổi hợp đồng (bắt buộc body) — FE cũ hỏng                  | Danh sách nơi gửi theo dòng (SPEC §4.12); mốc CI 1 làn Bảo; tài liệu cho FE, deploy cùng (D15-26) |
| Vòng capability / trần tệp                                               | Vị trí SPEC §3 đã chạy thử; `pnpm test:gates` mỗi task                                            |
| Pha 2 trễ                                                                | Mốc cắt SPEC §5.3; cờ AI mặc định `OFF`                                                           |
