# PLAN 1.4 — Đợt 1c, theo [SPEC 1.4](SPEC.md)

> 15/12/2026 (1.4: **danh sách tệp bổ sung ở SPEC §10.5 thắng bảng tệp dưới**; helper test SPEC §10.4. 1.3: D15-1 → D15-3, danh sách tệp P1-5 / P1-6b đủ theo code `7017592db`). Pha 1 `feat/d1c-tai-lieu` (Bảo) tách từ `dev` khi Đợt 2 nhánh B đã merge. Pha 2 `feat/d1c-van-ban-tran` (Neon, nhánh cùng tên ở BE và `Code/AI-module-SEP`) tách khi pha 1
> merge **trước 22/12**; muộn hơn ⟹ không làm pha 2 (D14-54). Vòng mỗi task: viết test `VD-n` ⟹ U chạy máy thấy đỏ ⟹ code ⟹ U xanh ⟹ lệnh kiểm SPEC §7 ⟹ MUT máy ⟹ commit.
> Tệp ngoài danh sách task ⟹ dừng phiên. S = sửa, T = tạo. `…/` = `src/modules/`.

## Pha 1 — Bảo

| Task  | Việc                                                                                             | SPEC             | VD                          | MUT            | Migration                                                                         |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------- | --------------------------- | -------------- | --------------------------------------------------------------------------------- |
| P1-1  | Migration đích tệp + cột + CHECK + trigger + Prisma                                              | §3.5             | C-26                        | —              | `20261231007000_budgets_attachment_target_values`, `…7100_budgets_form_documents` |
| P1-2  | Export hàm đọc ô / giới hạn BM-10 tại chỗ                                                        | §3.3             | C-27                        | —              | —                                                                                 |
| P1-3  | Mẫu BM-12 + route `form-template`                                                                | §3.1, §10        | C-1, C-55                   | —              | —                                                                                 |
| P1-4  | Reader + `checkVersionForm` (vấn đề, cảnh báo)                                                   | §3.3             | C-2, C-7, C-9 → C-14        | MUT-3 → 5      | —                                                                                 |
| P1-5  | Gửi (body, đọc ngoài giao dịch), `form-check`, lưu (gồm `form_attachment_id`), `GET formCheck`, sửa test/seed gửi phiên bản | §3.2, §3.3, §3.6, §10 | C-3 → C-6, C-8, C-15 → C-20, C-57 | MUT-1, 2, 6, 7 | —                                                                                 |
| P1-6  | Đề nghị `ASK` kèm BM-10 (khai tệp, binder, đọc, wire, quyền tải), sửa test/seed `ASK`            | §3.4, §3.6       | C-21 → C-25                 | MUT-8, 9       | —                                                                                 |
| P1-6b | Tệp kỳ (`CYCLE`, `CYCLE_FORM`), mẫu chung, tên sheet mã dài, BM-13 + kiểm, sheet `Kho`, khóa sửa dự phòng kho, viết lại test `budget-cycle-reserve-after-lock` | §3.1, §3.4a, §3.4b, §10 | C-38 → C-54, C-56 | MUT-13 → 20 | —                                                                                 |
| P1-7  | Đăng ký OpenAPI / registry / chữ vi-en; `PROGRESS-1C-P1.md`                                      | §3.6             | —                           | —              | —                                                                                 |

Mốc CI 1 sau P1-5 (mọi test gửi phiên bản phải xanh lại); CI cuối + nightly sau P1-7.

### Tệp pha 1

- **P1-1** — T 2 migration + `test/integration/budgets/budget-attachment-targets-migration.integration-spec.ts`; S `prisma/models/budgets.prisma`.
- **P1-2** — S `…/budgets/proposal/form/{proposal-form.policy,proposal-form-reader.policy,proposal-form.service}.ts` (chỉ thêm `export`).
- **P1-3** — T `…/budgets/version/form/{version-form-template.policy,version-form-template.service}.ts` (+ spec); S `…/budgets/version/budget-versions.controller.ts`,
  `…/budgets/budget/{budget.errors,budget.http-errors}.ts`, `…/budgets/budgets.module.ts`.
- **P1-4** — T `…/budgets/version/form/{version-form-reader.policy,version-form-check.policy,version-form.types}.ts` (+ spec).
- **P1-5** — T `…/budgets/version/form/{version-form.json,version-form.service}.ts` (+ spec), `test/support/budget-form.ts`; S `…/budgets/version/{version.service,version-figures.service,budget-versions.controller}.ts`
  (+ spec), `…/budgets/budget/{version.repo,version-view.service,budget.dto,budget.errors,budget.http-errors}.ts`, `…/budgets/attachment/budget-attachment.repo.ts`, `…/budgets/budgets.module.ts`,
  test/seed §3.6 (gửi phiên bản).
- **P1-6** — T `…/budgets/attachment/adjustment-request-attachment-binder.service.ts` (+ spec); S `…/budgets/attachment/{budget-attachment.types,budget-attachment.dto,budget-attachment-completion.service,budget-attachment-link.service,budget-attachment.repo,budget-attachment.mapper,budget-attachment-expiry.service,budget-attachment-uploads.controller,budget-attachment-declaration.service}.ts`
  (+ spec), `…/budgets/adjustment-request/{budget-adjustment-request.dto,budget-adjustment-request.service,budget-adjustment-request.controller}.ts` (+ spec),
  `…/budgets/adjustment/budget-adjustment-request.repo.ts`, `…/budgets/proposal/form/proposal-form.service.ts` (`uploadedForm` theo đích, `requireVnd` công khai), test/seed §3.6 (`ASK`).
- **P1-6b** — S `…/budgets/attachment/*` (đích kỳ, mã `IN_USE`, `LIMIT_REACHED` ở `budget-attachment.{errors,http-errors}.ts`),
  `…/budgets/cycle/{cycle.policy,cycle.service,cycle-reserve.service,cycle.dto,package.service,budget-cycles.controller}.ts` (+ spec), `…/budgets/budget/{version.repo,budget.errors,budget.http-errors}.ts`
  (`yearsWithVersionInReview`, `RESERVE_LOCKED_BY_REVIEW`, `CEILING_DOCUMENT_MISSING`), `…/budgets/budgets.module.ts`; T
  `…/budgets/cycle/form/{ceiling-form-template.policy,ceiling-form-template.listener,ceiling-form.policy,ceiling-document.service}.ts` (+ spec); S
  `…/budgets/version/form/{version-form-template.policy,version-form-template.service,version-form-reader.policy}.ts` (mẫu chung, tên sheet); S
  `test/integration/budgets/budget-cycle-reserve-after-lock.integration-spec.ts` (SPEC §3.4b).
- **P1-7** — `openapi.json`, `docs/generated/*`, `test/support/{openapi-example-manifest,openapi-example-route-codes-budgets,api-coverage-manifest*,api-collection-registry-*}.ts`,
  `test/http/platform/openapi-presentation.http-spec.ts`, danh mục chữ, `…/budgets/README.md`, ADR bảng tệp, `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/PROGRESS-1C-P1.md`.

## Pha 2 — Neon

| Task | Việc                                                                                                           | SPEC | VD                | MUT        |
| ---- | -------------------------------------------------------------------------------------------------------------- | ---- | ----------------- | ---------- |
| P2-1 | AI-module: `allow_ocr`, route, prompt / schema / parser / contract, fixtures hợp đồng                          | §4.1 | C-29              | MUT-12     |
| P2-2 | AI-module: bộ sinh PDF + labels + `eval_ceiling.py` + pytest; chạy eval, ghi báo cáo                           | §4.1 | C-28              | —          |
| P2-3 | BE: phần PDF của tệp kỳ (route tệp kỳ đã có từ P1-6b), xóa phần `pdf` khi gỡ                                   | §4.2 | C-35, C-36        | —          |
| P2-4 | BE: `CeilingDocumentReadingService` + client + route + tham số + đổi span + cảnh báo lúc đọc                   | §4.2 | C-30 → C-34, C-37 | MUT-10, 11 |
| P2-5 | Đăng ký OpenAPI / registry; `PROGRESS-1C-P2.md` (ghi kết quả eval, đề xuất bật `CEILING_AI_TRUSTED` hay không) | —    | —                 | —          |

- **P2-1/2** — S `ai/{pdf_isolated,pdf_worker,app_v2,schema_v2,parsing_v2,contract_v2,errors}.py`; T `ai/prompts/ceiling_prompt.py`, `eval/ceiling/{generate.py,labels.json}`,
  `eval/eval_ceiling.py`, `eval/test_eval_ceiling.py`, test pytest cạnh mã; S `pyproject.toml` (reportlab nhóm dev), `tests/fixtures/contract_v2/MANIFEST.sha256`.
- **P2-3** — S `…/budgets/attachment/*` (đích `CYCLE`), `…/budgets/cycle/{cycle.dto,cycle.service,package.service}.ts`, `…/budgets/public/budgets.api.ts` (2 hàm cổng).
- **P2-4** — T `…/ai-assist/ceiling-document/*`; S `…/ai-assist/ai-service/{ai-service-client.service,ai-service-simulated.policy}.ts`, `…/ai-assist/ai-assist.module.ts`,
  `…/operating-parameters/parameter-definitions.policy.ts` (+ spec), test integration ceiling.
- **P2-5** — như P1-7 cho các route / mã mới.

## Rủi ro

| Rủi ro                                                                   | Giảm                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Đổi trigger `budget_attachment_guard()` làm hỏng tệp đề xuất / phiên bản | Tạo lại từ bản gốc, thêm nhánh; C-26 + test tệp hiện có chạy lại ở CI |
| Gửi phiên bản đổi hợp đồng (bắt buộc body)                               | Helper `buildVersionForm`; sửa đủ danh sách §3.6 trong P1-5; mốc CI 1 |
| Pha 2 trễ                                                                | Mốc cắt 22/12 (D14-54); cờ AI mặc định `OFF` (D14-56)                 |

## Phân công 1.5 (D15-12) — thắng cột / tên người ở trên

Làm **sau khi Đợt 2 (A, B) merge `dev`**. Hai làn song song, mỗi làn một nhánh, task giữ nguyên nội dung và danh sách tệp như trên (SPEC §10.5 thắng).

| Làn | Nhánh | Task (theo thứ tự) | Merge |
| --- | --- | --- | --- |
| **Neon** | `feat/d1c-n1-migration` (PR riêng nhỏ) | P1-1 (2 migration + Prisma + C-26) | **Trước tiên**, rồi Bảo bắt đầu |
| **Neon** | `feat/d1c-n2-kho-ask` | §3.4b khóa dự phòng kho (phần P1-6b: `cycle.policy`, `cycle-reserve.service`, `cycle.service`, `version.repo` `yearsWithVersionInReview`, lỗi `RESERVE_LOCKED_BY_REVIEW`, test `budget-cycle-reserve-after-lock`, C-44 → C-46b, MUT-14, MUT-19) ⟹ P1-6 (`ASK`: C-21 → C-25, MUT-8, MUT-9) ⟹ đăng ký OpenAPI / registry của các route này | Sau N1; **trước** làn Bảo |
| **Neon** | `feat/d1c-van-ban-tran` (BE + AI-module) | P2-1, P2-2 (AI-module, làm song song được ngay sau N1) ⟹ P2-3 → P2-5 (BE, sau khi làn Bảo merge) | Sau làn Bảo; mốc 22/12 (D14-54): làn Bảo chưa merge trước 22/12 ⟹ bỏ P2-3 → P2-5 |
| **Bảo** | `feat/d1c-tai-lieu` | P1-2 → P1-5, P1-6b **trừ** §3.4b (tệp kỳ, BM-12 chung, BM-13, sheet `Kho`, quyền tệp kỳ), P1-7 phần của làn | Sau `feat/d1c-n2-kho-ask`: rebase lên `dev`, giải xung đột tệp chung, CI xanh rồi xin review |

**Tệp chung giữa làn Neon (N2) và Bảo** — mỗi bên chỉ thêm nhánh của mình, không sửa nhánh của bên kia: `budgets/attachment/{budget-attachment.types,budget-attachment.dto,budget-attachment-completion.service,budget-attachment-link.service,budget-attachment.repo,budget-attachment.mapper}.ts`
(Neon: đích `ADJUSTMENT_REQUEST`; Bảo: `CYCLE`, `CYCLE_FORM`), `budgets/budget/{budget.errors,budget.http-errors}.ts`, `budgets/budgets.module.ts`, `budgets/README.md`, registry OpenAPI /
`api-coverage-manifest*` / `openapi-presentation.http-spec.ts` (số route ghim: bên merge sau cộng lại), tệp sinh (`openapi.json`, `docs/generated/*` — sinh lại sau rebase).
Helper test: Neon đặt `buildAskForm` ở **`test/support/budget-ask-form.ts`** (tệp riêng), Bảo giữ `test/support/budget-form.ts`. Seed: Neon `budget-adjustment-requests.steps.ts`,
Bảo `budget.steps.ts`. Báo cáo: Neon `PROGRESS-1C-NEON.md`, Bảo `PROGRESS-1C-P1.md`.
