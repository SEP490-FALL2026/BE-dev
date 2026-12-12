# PLAN 1.3 — Hóa đơn từng kỳ: 7 nhánh, 3 chat coder

> **Lịch sử:** 1.0 (04/12 tối) — 5 lane. **1.1 (04/12 khuya)** — áp `REVIEW-SPEC-PLAN-opus.md` (R-1…R-25, bảng cuối file) + câu Owner (Q-2 = B, Q-6 = A, giữ 3 điểm SPEC tự thêm, R-20):
> tách L1 ⟹ L1a/L1b (R-11), thiết kế lại seed theo `*LocalSeedFacadeModule` (R-1), gán chủ mọi file gate/test-support/mô tả (R-2, R-3, R-10), chuyển P-12/P-14 sang L5A để cân giờ.
>
> **1.3a (04/12 khuya)** — cách tạo migration (từ review tool-vendor R-8): `--create-only` ⟹ đổi tên đúng mốc ⟹ áp ⟹ validate/generate (LUẬT CỨNG 11, T1a.1, T3.1).
> **1.3 (04/12 khuya)** — áp review prompt PR-1…PR-8 (bảng cuối file); prompt 3 chat ghi SPEC/PLAN 1.3.
> **1.2 (04/12 khuya)** — áp review lượt 2 (N-1…N-8, bảng cuối file) + giao **3 chat** (Owner): CHAT-A Neon 1 L2 → L5A → L5B; CHAT-B Neon 2 L1a → L1b; CHAT-C Codex **L3 → L4** (điều phối 04/12 khuya; prompt `PROMPT-CHAT-A-neon1.md`, `PROMPT-CHAT-B-neon2.md`, `PROMPT-CHAT-C-codex.md`).
>
> **Skill Preflight của người viết:** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `agent-skills:planning-and-task-breakdown`, `superpowers:verification-before-completion` (đọc đủ `SKILL.md`).
> **Skill Preflight của coder mỗi lane (R-22, dán vào prompt):** `superpowers:executing-plans` (quy trình), `agent-skills:incremental-implementation` + `superpowers:test-driven-development` (chuyên đề),
> skill repo `.claude/skills/be-quick-check` (mọi lane) và `.claude/skills/create-migration` (L1a, L3), kết thúc bằng `superpowers:verification-before-completion`.

**Goal:** làm đủ SPEC 1.3 (`docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`) trước demo 07/12.

**Architecture:** một luật "kỳ có hóa đơn tính được" ở `requests/purchase-invoice` (L2) cho cả cờ và tác vụ; tác vụ là bảng `invoice_tasks` (L1a) do job giờ mở/đóng/mở lại và do lệnh gọi trong transaction nộp/trả
(L1b); người nhận tính lúc đọc. Luật nộp (L5A), tiền (L3), K1/PDF (L4) độc lập. Seed (L5B) lùi ngày tạo thuê bao và mở tác vụ qua `*LocalSeedFacadeModule`, nộp/trả hóa đơn qua HTTP.

**Tech Stack:** NestJS, Prisma, Zod DTO + OpenAPI, Jest; `pdf-lib 1.17.1` + `@pdf-lib/fontkit 1.1.1`; Noto Sans Regular (SIL OFL 1.1).

**Spec:** `docs/reviews/packages/invoice-period-2026-12-04/SPEC.md` (SPEC 1.3) — đọc kèm; PLAN chỉ nói ai làm file nào, interface, test.

## Global Constraints

- Hạn nộp: hằng số `INVOICE_DUE_WORKING_DAYS = 5`; *hãng xuất hóa đơn sau* gói năm: tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS`. Ngày nghỉ đọc tới `addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40)`.
- Migration theo thứ tự merge: L3 `20261227000100_subscription_line_prices`, L1a `20261227000200_invoice_tasks`; model ở file riêng `prisma/models/catalog-line-prices.prisma`, `prisma/models/requests-invoice-tasks.prisma`; không lane nào khác tạo migration; **gói tool-vendor dùng `20261228*`** (N-8, điều phối quyết); không `GRANT`; không sửa `merged-migrations.txt`.
- Mã lỗi mới: `INVOICE_TASK.NOT_FOUND` (404), `PLAN.K1_ANNUAL_NOT_OFFERED` (422). Dùng lại: `PURCHASE_INVOICE.LINE_ALREADY_INVOICED`, `TERM_MONTHS_OUT_OF_RANGE`, `VALIDATION_ERROR`, `POLICY.NOT_PUBLISHED`.
- Thông báo mới: `INVOICE_TASK_OPENED`, `INVOICE_TASK_OVERDUE`, `INVOICE_TASK_UNASSIGNED`. Audit mới: `INVOICE_TASK.OPENED|CLOSED|REOPENED`, `DEMO_DATASET.SUBSCRIPTION_BACKDATED`. **Không** audit tải chính sách (Q-2 = B).
- Route mới: `GET /v1/invoice-tasks`, `GET /v1/invoice-tasks/{id}`; sửa: `GET /v1/policies/{code}/document` (`format=pdf`), tóm tắt năm ngân sách (`spendTimingDifference`), dashboard IT (2 ô).
- `K1_TERM_LIMIT_MONTHS = 12`. Không sửa `licensing/provisioning/*`, `licensing/subscription-renewal/*`, `usage/*`, `devices/*`, `optimization/*`, `onboarding/*`, `operating-parameters/*`, seed `shared-demo-v5/{usage,devices,catalog,seats}.ts`.
- Giới hạn file: `max-lines` 500 dòng code (`eslint.config.mjs`); file sắp chạm trần **được phép tách** sang file mới đã liệt kê (R-9), không suppression.

## Review Focus

1. **Bị trả rồi nộp lại cùng kỳ:** `OPEN` ⟹ `DONE` lại, không tác vụ thứ hai, không gửi lại `OPENED` cho cùng người — test T1a.5 (v), T1b.1.
2. **Lượt quét và lần nộp chạy cùng lúc:** cập nhật có điều kiện trạng thái; mở tác vụ đọc lại `periodStates` trong transaction (R-18) — test T1a.1, T1a.5 (xi).
3. **Nhiều dòng có dòng đóng giữa kỳ / mở sau ngày thanh toán** — bảng test T2.1.
4. **Tháng ngắn (mốc 31) và ngày nghỉ sau hôm nay** cho hạn (T-2, T-3) và `billingDayOf` — test T2.3, T3.2.
5. **Seed chạy ở ngày khác 07/12** (15/12, 28/12, tháng 2): tập tác vụ khóa không đổi hoặc `partial` có lý do — test T5B.2.

---

## Bảng lane

| Lane | Nhánh (từ `origin/dev` trừ L1b) | Nội dung (SPEC) | Giờ | Phụ thuộc | Migration |
| --- | --- | --- | --- | --- | --- |
| **L1a** lõi tác vụ | `feat/invoice-period-task` | S1.2, S1.4 (repo, luật, người nhận, quét, job), S1.6 thông báo/audit | 10,5 | HĐ-1 (L2) chỉ ở T1a.7 | `20261227000200` |
| **L1b** đọc + đóng/mở trong transaction | `feat/invoice-period-task-read` — **tách từ commit HĐ-8 của L1a** (T1a.1–T1a.3 + port) | S1.4 reconcile + local seed API, S1.5 route, S1.6 dashboard | 8,5 | HĐ-8 (L1a, ~4 h); T1b.6 sau L1a merge | — |
| **L2** kỳ | `feat/invoice-period-rules` | S2 (HĐ-1, F-2, F-3, K4 phủ, F-4, F-7, R-6, R-7, loại K1 năm, `listLotsPurchasedSince`) | 10 | — | — |
| **L3** tiền | `feat/invoice-period-money` | S3.3, S4 (nhắc lần mua seat, I-1, I-2, I-3) | 11 | — | `20261227000100` |
| **L4** K1 + PDF | `feat/invoice-period-k1-pdf` | S5, S6 (gồm R-2 harness, R-10 chữ) | 10 | — | — |
| **L5** luật nộp + seed (một coder) | **L5A** `feat/invoice-period-submit` rồi **L5B** `feat/invoice-period-seed` | L5A: S3.1, S3.2 · L5B: S7 | 3,5 + 6,5 = 10 | L5B: HĐ-3 (L1b), T5B.3 sau L1a/L1b/L2 merge | — |

**Tổng: 60 giờ coder.** **Đường găng ≈ 23 giờ (qua CHAT-C):** L3 (11 h) ⟹ L4 (10 h) ⟹ rebase + CI + merge L4 (1 h) ⟹ L5B rebase + CI (1 h) ⟹ merge L5B. Nhánh phụ thuộc chức năng (không tính thứ tự merge của L4): L2 (10 h) ⟹ merge + CI (1 h) ⟹ L1a T1a.7 (1 h) ⟹ merge + CI (1 h) ⟹ L1b T1b.6 (1 h) ⟹ merge + CI (1 h) ⟹ L5B T5B.3 (1,5 h) ⟹ CI (1 h) ≈ 17,5 h. L5B **không** phụ thuộc chức năng vào L4: nếu L4 trễ, điều phối có thể merge L5B trước L4 (lúc đó L4 rebase sau).
L1a T1a.1–T1a.6 (9,5 h) và L1b T1b.1–T1b.5 (7,5 h, cùng CHAT-B, bắt đầu sau L1a T1a.6) chạy song song với L2; L3, L4, L5A ngoài đường găng.

**Thứ tự merge vào `dev` (điều phối/Owner làm — chốt 04/12 khuya):** L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L4 ⟹ L5B. Lane sau rebase lên `dev` mới, `pnpm openapi:export`, commit `openapi.json` của mình.
L2 merge **trước** L4 ⟹ lúc L2 merge hằng số K1 vẫn là 9, sau L4 là 12: T2.5 loại gói K1 năm bằng `referenceCommitmentMonths = 12` nên đúng ở cả hai (HĐ-7).

## Điểm hợp đồng giữa lane

| Mã | Bên cấp ⟹ bên dùng | Nội dung | Cách làm song song |
| --- | --- | --- | --- |
| HĐ-1 | L2 ⟹ L1a | `PurchaseInvoiceMissingPeriodsQueryService.unpaidPeriods(tx?)`, `.periodStates(keys, tx?)`, type `InvoicePeriodKey`/`InvoicePeriodState`/`UnpaidInvoicePeriod` (SPEC S1.3) + `LicenseLotApi.listLotsPurchasedSince(since, tx?)` | L1a viết port `InvoicePeriodSource` (4 hàm, cùng chữ ký) ở `invoice-task/invoice-period-source.port.ts`, test bằng fake; T1a.7 viết adapter sau L2 merge. L2 push T2.1 sớm (C-L2a) |
| HĐ-2 | L1b sở hữu | `await this.invoiceTasks.afterInvoiceChanged(tx, row, actor)` (R-23) trong `PurchaseInvoiceSubmissionService.keep` (sau `tellFinance`) và `PurchaseInvoiceConfirmationService.giveBack` (sau `markReturned`) | L2, L3, L5A **không** sửa hai file này |
| HĐ-3 | L1b ⟹ L5B | `LocalDemoInvoiceTaskApi.open(organizationId, { subjectKind, subjectId, paymentDate, dueOn }): Promise<boolean>` trong `RequestsLocalSeedFacadeModule` | L5B khai `invoiceTasks?: LocalDemoInvoiceTaskApi` trong `DemoRunInput` (mẫu `stockTasks`), test bằng fake; nối thật ở T5B.3 |
| HĐ-4 | L2 nội bộ | `PaymentScheduleFacts.endsOn: BusinessDate \| null`, `.invoicedLater: boolean` | — |
| HĐ-5 | mọi lane | `openapi.json`: chỉ xuất lại sau rebase | — |
| HĐ-6 | L3 ⟹ L1a | `test/gates/architecture-boundaries.gate-spec.ts` `PRISMA_MODEL_OWNER`: L3 thêm `SubscriptionLinePrice: 'catalog'`, L1a thêm `InvoiceTask: 'requests'` sau khi rebase | thêm dòng, không sửa dòng khác |
| HĐ-7 | L4 ↔ L2 | L4 đổi `K1_TERM_LIMIT_MONTHS` 9 ⟹ 12 nhưng merge **sau** L2 ⟹ T2.5 phải đúng với **cả** 9 (khi L2 merge) và 12 (sau L4); test cả hai | — |
| HĐ-8 | L1a ⟹ L1b | Commit "HĐ-8" = T1a.1 (model, migration, `InvoiceTaskRepo` gồm `countsForSubjects`, `invoice-task.types.ts`, **port `InvoicePeriodSource` + token** — chỉ interface) + T1a.2 (`nextState`, `isOverdue`) + T1a.3 (`InvoiceTaskRecipientService`) + **2 mục audit `INVOICE_TASK.CLOSED`, `INVOICE_TASK.REOPENED`** cuối `audit-action-catalog-requests.types.ts` (PR-1), push trong ~4 h (N-1); L1a **export** `InvoiceTaskRepo`, `InvoiceTaskRecipientService` từ `RequestsModule` (T1a.6) để `RequestsHttpModule` dùng | L1b tách nhánh từ commit đó; khi L1a merge, L1b rebase lên `dev` |
| HĐ-10 | L2, L5A ⟹ L1a | `src/modules/requests/requests.module.ts`: L2 (`purchase-invoice-coverage.repo.ts`) và L5A (`purchase-invoice-flags.service.ts` nếu tách) mỗi lane **một dòng provider thêm cuối** (N-2); trình tự L2 ⟹ L5A ⟹ L1a rebase giữ cả hai | thêm dòng |
| HĐ-9 | L1b ⟹ L5B | `test/gates/module-graph.gate-spec.ts`: L1b thêm dòng `'RequestsLocalSeedFacadeModule: LocalDemoInvoiceTaskApi'`; L5B thêm `CatalogLocalSeedFacadeModule` (allowlist, danh sách "không mount ở API/worker", kiểm seed graph) | thêm dòng; L5B rebase sau L1b |

**Rebase gặp xung đột (PR-3):** (1) `openapi.json` ⟹ `git checkout origin/dev -- openapi.json`, `git rebase --continue`; sau rebase `pnpm openapi:export` rồi commit `openapi.json`.
  (2) File *thêm dòng cuối* (`requests.module.ts`, `test/gates/architecture-boundaries.gate-spec.ts`, `test/gates/module-graph.gate-spec.ts`, `src/modules/requests/README.md`, `notifications.types.ts`, `inbox.policy.ts`,
  `notification-target.policy.ts`, `notification-texts-*.ts`, `audit-action-catalog-*.ts`, `openapi-example-manifest-redesign.ts`) ⟹ **giữ cả hai** khối dòng, không sửa dòng của bên kia.
  (3) Xung đột khác ⟹ `git rebase --abort`, ghi `WAITING <lane> for conflict <file>` vào log và báo điều phối.

**Xung đột văn bản (R-24):** hai nhánh cùng chèn cuối một danh sách (`notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `openapi-example-manifest-redesign.ts`, gate) ⟹ người merge giải kiểu **giữ cả hai**;
coder không tự rebase lên nhánh tool-vendor hay nhánh lane khác (trừ L1b từ commit T1a.1).

## File sở hữu (không lane nào sửa file của lane khác, trừ trình tự ghi ở HĐ)

| Lane | Sửa / tạo |
| --- | --- |
| L1a | `prisma/models/requests-invoice-tasks.prisma` (mới), `prisma/migrations/20261227000200_invoice_tasks/`, `src/modules/requests/invoice-task/{invoice-task.repo,invoice-task.types,invoice-task.policy,invoice-task-recipient.service,invoice-task-sweep.service,invoice-task.job,invoice-period-source.port,invoice-period-source.adapter}.ts` (+spec), `src/modules/requests/requests.module.ts`, `src/modules/notifications/public/notifications.types.ts`, `src/modules/notifications/inbox/inbox.policy.ts`, `…/inbox/notification-target.policy.ts`, `…/notification-text/notification-texts-subscription.types.ts`, `src/modules/audit/action-catalog/audit-action-catalog-requests.types.ts`, `test/gates/architecture-boundaries.gate-spec.ts` (HĐ-6), `src/modules/requests/README.md` |
| L1b | `src/modules/requests/invoice-task/{invoice-task-reconcile.service,invoice-task-query.service,invoice-task.controller,invoice-task.dto,invoice-task.errors,invoice-task.http-errors,invoice-task.mapper}.ts` (+spec), `src/modules/requests/public/local-demo-invoice-task.api.ts` (+spec), `src/modules/requests/requests-local-seed-facade.module.ts`, `src/modules/requests/requests-http.module.ts`, `src/modules/requests/purchase-invoice/purchase-invoice-submission.service.ts` (+spec), `…/confirmation/purchase-invoice-confirmation.service.ts` (+spec), `src/modules/requests/public/requests-dashboard.api.ts`, `src/modules/dashboards/it-admin/*`, `src/app/messages/requests-success.messages.ts` (nếu gate `user-messages` đòi), `test/support/openapi-example-messages-invoice-task.ts`, `test/support/openapi-example-route-codes-invoice-task.ts` (mới), `test/support/openapi-example-manifest-redesign.ts` (2 dòng), `test/gates/module-graph.gate-spec.ts` (HĐ-9); **T1b.6** `requests.module.ts` (sau L1a merge) |
| L2 | `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts`, `…-missing-periods-query.service.ts`, `purchase-invoice.repo.ts` (chỉ `openServiceMonths`), `purchase-invoice-coverage.repo.ts` (mới), `src/modules/catalog/subscription/subscription.repo.ts`, `catalog/subscription/subscription-paid-term.repo.ts` (mới), `catalog/subscription/period/subscription-period.service.ts`, `catalog/public/subscription-period.types.ts`, `catalog/public/subscription-period.api.ts` (chú thích), `catalog/public/license-lot.api.ts`, `catalog/license-lot/license-lot.repo.ts`, `catalog/catalog.module.ts` (chỉ nếu repo mới cần provider — thêm cuối), `src/modules/requests/requests.module.ts` (**một dòng provider** — HĐ-10) — mỗi file kèm spec |
| L3 | `prisma/models/catalog-line-prices.prisma` (mới), `prisma/migrations/20261227000100_subscription_line_prices/`, `src/modules/catalog/subscription-line/subscription-line.service.ts`, `subscription-line.repo.ts`, `catalog/subscription-line/ledger/seat-ledger.service.ts` (nếu `SeatLedgerApi` ủy quyền qua đây), `catalog/public/seat-ledger.api.ts`, `catalog/subscription-line/purchase/seat-purchase.policy.ts`, `src/modules/licensing/shared-pool/seat-purchase-invoice-due.service.ts`, `src/modules/requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy.ts` + `.service.ts`, `src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.ts`, `shared-pool-line/line-month-price.ts` (mới), `src/modules/budgets/budget-view/budget-table-view.service.ts`, `src/modules/budgets/budget/budget.dto.ts`, `test/gates/architecture-boundaries.gate-spec.ts` (HĐ-6) — mỗi file kèm spec |
| L4 | `src/core/term-limit.ts` (+spec), `src/app/messages/requests-need.messages.ts`, `src/app/messages/policies.messages.ts`, `src/modules/requests/access-request/{access-request.errors,access-request.dto}.ts`, `src/modules/requests/request-submission/access-requests.controller.ts`, `src/modules/requests/draft/request-drafts.controller.ts`, `requests/…/proposals.controller.ts`, `requests/…/renewal-request.dto.ts`, `requests/…/renewal-requests.controller.ts`, `requests/…/spend-submission.controller.ts`, `requests/…/assessment-term-fit.service.ts`, `requests/…/assessment.errors.ts` (đường dẫn đầy đủ theo grep "1 to 9" — chỉ sửa chữ), `src/modules/requests/README.md` (chỉ hai dòng 1–9; L4 merge **sau** L1a — rebase giữ dòng capability của L1a), spec assert `maxMonths: 9` (`access-request.policy.spec.ts`, `request-ticket-precheck.service.spec.ts`, `request-facts.service.spec.ts`), `test/integration/**/{access-request-new-software,proposal-case-b,request-amount-term}.integration-spec.ts`, `test/support/request-ticket-harness.ts`, `test/support/builders/catalog.builder.ts`, `src/cli/seed/fixture/demo-fixture.types.ts` (chú thích), `src/modules/catalog/plan/{plan.dto,plan.policy,plan.service,plan.errors,plan.http-errors}.ts` (+spec), `test/support/openapi-example-route-codes-catalog.ts`, `src/modules/policies/reading/*`, `src/infrastructure/pdf/**` (mới), `nest-cli.json` |
| L5A | `src/modules/requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `labels/purchase-invoice-labels.policy.ts`, `purchase-invoice.types.ts`, `purchase-invoice-plan.service.ts` (+ `purchase-invoice-flags.service.ts` mới nếu cần tách), `purchase-invoice.dto.ts` (mô tả cờ), `purchase-invoices.controller.ts` (mô tả 422) — mỗi file kèm spec (gồm ca "F-9" của `purchase-invoice-plan.service.spec.ts`); `src/modules/requests/requests.module.ts` (một dòng provider nếu tách `purchase-invoice-flags.service.ts` — HĐ-10) |
| L5B | `src/modules/catalog/catalog-local-seed-facade.module.ts` (mới), `catalog/public/local-demo-subscription.api.ts` (mới), `catalog/subscription/local-demo/subscription-backdate.repo.ts` (mới), `src/modules/installation/seed/seed-cli.module.ts`, `src/modules/installation/public/demo-accounts.api.ts` (+spec), `installation/…/demo-accounts.errors.ts` (nơi có `DemoPlacementNotBackdatableError`), `src/cli/seed/{seed.command,seed-run,demo-run.types,seed-steps}.ts`, `src/cli/seed/steps/demo-invoice-period.steps.ts` (+spec, mới), `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts` (mới), `src/cli/seed/fixture/shared-demo-v5/README.md` (thêm mục cuối), `test/integration/installation/seed-rerun.integration-spec.ts`, `src/modules/audit/action-catalog/audit-action-catalog-core.types.ts` (thêm cuối), `test/gates/module-graph.gate-spec.ts` (HĐ-9) |

**Chồng với tool-vendor (SPEC 2.1):** không file nào ở trên nằm trong vùng cấm của họ. Rủi ro còn lại: `seed-run.ts`, `seed.command.ts`, `demo-run.types.ts`, `seed-steps.ts`, `seed-cli.module.ts`, README seed,
`notifications.types.ts`, `inbox.policy.ts`, gate, `openapi.json` — giải theo R-24.

## LUẬT CỨNG (mọi lane — dán vào đầu prompt coder)

1. Chỉ làm đúng SPEC 1.3 phần của lane. Phải đổi hành vi ngoài SPEC ⟹ **không** làm, ghi `D-n` vào `docs/reviews/packages/invoice-period-2026-12-04/PROGRESS-<lane>.md`.
2. Refactor/tách file giữ **mọi** kiểm tra cũ (quyền, khóa, mã lỗi, audit, thứ tự khóa).
3. Mỗi file `.ts` sửa/tạo có spec cạnh file; test lỗi **assert mã lỗi**, test tiền **assert số đồng**.
4. Không nới test, gate, manifest, `eslint-suppressions.json`, coverage; không `skip`/`only`. Thêm mục cho model/route/mã/facade **mới** theo task (`PRISMA_MODEL_OWNER`, allowlist `module-graph`, `openapi-example-*`) là **bắt buộc**; cấm là bỏ kiểm, thêm ngoại lệ, suppress, hạ ngưỡng (PR-4). Spec cũ đổi kỳ vọng chỉ khi SPEC đổi luật (ghi D-n kèm tên test).
5. Chỉ kiểm nhanh theo `.claude/skills/be-quick-check` (typecheck, lint, arch, rules, gates, openapi drift, jest từng file). **Không** `pnpm check`/full/integration trên máy; full CI trên GitHub **sau commit cuối**:
   `gh workflow run ci.yml --ref <nhánh>`. Không tuyên bố full suite xanh.
6. Push **nhánh của lane**; **không** PR, **không** push `dev`/`main`, không merge lane khác (ngoại lệ: L1b tách từ commit HĐ-8 của L1a; rebase lên `origin/dev` khi điều phối báo).
7. Commit message tiếng Anh, không ghi tên AI/attribution.
8. Chạy không người: chỗ mơ hồ ⟹ phương án **an toàn nhất**, ghi `OVERNIGHT-DECISIONS-<lane>.md`.
9. Không `git stash` qua worktree; mỗi lane một worktree. Tắt tiến trình theo **PID**. Được chép `.env` của repo BE chính vào worktree của lane — **không** mở/in nội dung, **không** commit (kiểm `git check-ignore .env` trước khi commit).
10. Không sửa tay `openapi.json`, `dist/`, `src/generated/`, `pnpm-lock.yaml`; không thêm dependency.
11. Migration **chỉ** theo 4 bước: (1) `pnpm db:migrate:dev --create-only --name <tên>`; (2) đổi tên thư mục vừa tạo thành **đúng mốc PLAN** (L3 `20261227000100_subscription_line_prices`, L1a `20261227000200_invoice_tasks`) **trước khi áp**; (3) `pnpm db:migrate:dev` để áp; (4) `pnpm prisma:validate` + `pnpm prisma:generate`. Lý do: `prisma migrate dev` đặt tên theo giờ thật (`20261204…`) đứng trước migration cuối trên dev `20261225000400` ⟹ gate thứ tự đỏ; đổi tên **sau** khi đã áp làm lệch `_prisma_migrations` của DB local. Chỉ trên DB local loopback; **cấm** `prisma migrate reset`, `prisma db push`, hay trỏ vào DB không phải Docker local của chính coder; nghi DB không phải local ⟹ dừng (thao tác dữ liệu phá hủy — PR-8).

## Checkpoint

| Mã | Khi | Kiểm |
| --- | --- | --- |
| C-L1a0 | L1a xong T1a.1–T1a.3 + port (~4 h) | push commit HĐ-8 (L1b tách từ đây khi CHAT-B sang L1b) |
| C-L2a | L2 xong T2.1 (~4 h) | push; điều phối đối chiếu HĐ-1 với port L1a |
| C-merge-1 | L3 xong | be-quick-check + CI xanh ⟹ merge L3 |
| C-merge-2 | L2, L5A xong | CI xanh ⟹ merge L2, L5A ⟹ báo L1a rebase |
| C-merge-3 | L1a T1a.7 | CI xanh ⟹ merge ⟹ báo L1b rebase |
| C-merge-4 | L1b T1b.6 | CI xanh ⟹ merge ⟹ báo L4 rebase |
| C-merge-5 | L4 rebase lên `dev` (có L3, L2, L5A, L1a, L1b) | `pnpm openapi:export`, quick check, CI xanh ⟹ merge ⟹ báo L5B rebase |
| C-final | L5B T5B.3 | CI xanh (gồm `seed-rerun`, `module-graph`); `seed:reset` trên dev, khởi động lại API, chờ lượt quét đầu; AC-7.1 bằng `GET /invoice-tasks` (Finance); AC-4.2b so số W9 trước/sau |

---

## L1a — lõi tác vụ (`feat/invoice-period-task`, 10,5 h)

### Task T1a.1: Model, migration, repo, port (S, 2 h) — push cùng T1a.2–T1a.3 (C-L1a0, HĐ-8)

**Files:** `prisma/models/requests-invoice-tasks.prisma`; migration `20261227000200_invoice_tasks` (SQL SPEC S1.2, tạo theo LUẬT CỨNG 11: `--create-only --name invoice_tasks` ⟹ đổi tên thư mục ⟹ `pnpm db:migrate:dev` ⟹ validate/generate); `invoice-task.repo.ts` (+spec), `invoice-task.types.ts`.

**Produces:**

```ts
type InvoiceTaskSubjectKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
interface InvoiceTaskRow { id: string; organizationId: string; subjectKind: InvoiceTaskSubjectKind; subjectId: string; paymentDate: BusinessDate; dueOn: BusinessDate;
  state: 'OPEN' | 'DONE'; closedReason: 'INVOICED' | 'ENDED' | null; closedAt: Date | null; createdAt: Date }
InvoiceTaskRepo.insertIfNone(tx, input: { organizationId; subjectKind; subjectId; paymentDate; dueOn; createdAt }): Promise<string | null>
InvoiceTaskRepo.markDone(tx, id, reason: 'INVOICED' | 'ENDED', at: Date): Promise<boolean>     // chỉ khi OPEN
InvoiceTaskRepo.reopen(tx, id): Promise<boolean>                                               // chỉ khi DONE + INVOICED
InvoiceTaskRepo.listOfSubjects(subjects: { kind; id }[], tx?): Promise<InvoiceTaskRow[]>
InvoiceTaskRepo.listToReconcile(since: BusinessDate, tx?): Promise<InvoiceTaskRow[]>          // OPEN + DONE INVOICED có payment_date ≥ since
InvoiceTaskRepo.find(id, tx?): Promise<InvoiceTaskRow | null>
InvoiceTaskRepo.countsForSubjects(subjects: { kind; id }[] | null, today: BusinessDate, tx?): Promise<{ open: number; overdue: number }>
// port (interface + token, cùng commit): invoice-period-source.port.ts — InvoicePeriodSource { unpaidPeriods; periodStates; listLotsPurchasedSince }, INVOICE_PERIOD_SOURCE
InvoiceTaskRepo.page(filter: { subjects: { kind; id }[] | null; state?; overdueOn?: BusinessDate; overdue?: boolean; source? }, page, pageSize): Promise<{ rows: InvoiceTaskRow[]; total: number }>
```

- [ ] Spec repo: `insertIfNone` lần 2 ⟹ `null`; `markDone` trên `DONE` ⟹ `false`; `reopen` trên `DONE ENDED` ⟹ `false`; `page` sắp `OPEN` trước, `dueOn`, `id`.
- [ ] `pnpm prisma:validate`, `pnpm prisma:generate`, jest, commit `feat(invoice-task): table and repository`, **push**.

### Task T1a.2: Luật thuần (S, 0,5 h)

**Produces:** `nextState(task: Pick<InvoiceTaskRow,'state'|'closedReason'>, state: InvoicePeriodState): 'KEEP' | 'CLOSE_INVOICED' | 'CLOSE_ENDED' | 'REOPEN'`; `isOverdue(dueOn, today): boolean`.

- [ ] Spec 5 ca SPEC S1.7 + biên `isOverdue`. - [ ] commit.

### Task T1a.3: Người nhận (S, 1,5 h)

**Produces:** `InvoiceTaskRecipientService.recipientsOf(tasks: InvoiceTaskRow[], tx?): Promise<Map<string, string | null>>`, `.subjectsOf(employeeId: string, tx?): Promise<{ kind: InvoiceTaskSubjectKind; id: string }[]>` (luật T-4: K1 phụ trách dùng được trước, rồi người làm thay — R-17).

- [ ] Spec 4 nguồn × (dùng được / không / làm thay tạm). - [ ] commit.

### Task T1a.4: Mã thông báo + audit catalog + chủ model (S, 1,5 h)

**Files:** 4 file notifications (thêm **cuối**, chữ vi/en theo giọng `STOCK_IDLE_TASK_*`), `audit-action-catalog-requests.types.ts` (cuối — **chỉ** `INVOICE_TASK.OPENED`; `CLOSED`/`REOPENED` đã ở commit HĐ-8), `architecture-boundaries.gate-spec.ts` (`InvoiceTask: 'requests'` — HĐ-6; nếu L3 chưa merge, thêm dòng mình, người merge giải).

- [ ] Chạy `notification-text.*.spec.ts`, `audit-action-catalog.policy.spec.ts`, `pnpm test:gates`. - [ ] commit.

### Task T1a.5: Lượt quét (M, 3,5 h)

**Files:** `invoice-task-sweep.service.ts` (+spec) (port đã có từ T1a.1).
**Consumes:** `InvoicePeriodSource` { `unpaidPeriods`, `periodStates`, `listLotsPurchasedSince` } (fake), repo, recipient, `NotificationsApi.notifyInApp`, `AuditApi.record`, `CatalogApi.findPlanSeatTargets`, `OperatingParametersApi.getNonWorkingDates`, `invoiceDueDate` (export sẵn), `IdentityAccessApi.findUsableSuperAdminEmployeeId`, `TransactionRunner`.
**Produces:** `InvoiceTaskSweepService.sweep(now?: Date): Promise<{ opened: number; closed: number; reopened: number; told: number }>`.

- [ ] Spec 12 ca (i)–(xii) SPEC S1.7; assert eventKey, audit actor `SYSTEM`, hạn lô tính với ngày nghỉ sau hôm nay.
- [ ] Code: mở (trong `runner.run`: `periodStates([key], tx)` = `UNPAID` ⟹ `insertIfNone` ⟹ audit `OPENED`); đối chiếu `listToReconcile(addMonths(today, −13))`; thông báo T-10/T-5 cho người nhận hiện tại. - [ ] jest, commit.

### Task T1a.6: Job + module (S, 0,5 h)

**Files:** `invoice-task.job.ts` (+spec, mẫu `PurchaseInvoiceConfirmOverdueJob`), `requests.module.ts` (provider repo, recipient, sweep, job; **export** `InvoiceTaskRepo`, `InvoiceTaskRecipientService` — HĐ-8; port bind tạm bằng provider báo lỗi rõ "HĐ-1 chưa nối" **chỉ** khi gọi, test dùng fake), `requests/README.md` (dòng capability).

- [ ] Spec job: lỗi `sweep` được log, lượt sau vẫn hẹn. - [ ] `pnpm arch:check`, `pnpm test:gates`. - [ ] commit.

### Task T1a.7: Nối HĐ-1 (S, 1 h) — sau khi L2 merge

**Files:** `invoice-period-source.adapter.ts` (+spec), `requests.module.ts` (bind adapter).

- [ ] Rebase `origin/dev`; spec adapter chuyển tiếp tham số; be-quick-check 7 bước; `gh workflow run ci.yml --ref feat/invoice-period-task`; `PROGRESS-L1a.md`.

---

## L1b — đọc + đóng/mở trong transaction (`feat/invoice-period-task-read`, 8,5 h)

### Task T1b.1: Đối chiếu khi nộp / trả lại (S, 1,5 h)

**Files:** `invoice-task-reconcile.service.ts` (+spec), `purchase-invoice-submission.service.ts` (+spec), `confirmation/purchase-invoice-confirmation.service.ts` (+spec).
**Produces:** `InvoiceTaskReconcileService.afterInvoiceChanged(tx: DbTx, row: PurchaseInvoiceRow, actor: AuthenticatedPrincipal): Promise<void>` (dùng port `InvoicePeriodSource.periodStates` của L1a qua DI token, fake trong spec).

- [ ] Spec SPEC S1.7 (L1b reconcile + hai service gọi đúng một lần, lỗi làm hỏng transaction). - [ ] commit.

### Task T1b.2: Route đọc (M, 3 h)

**Files:** `invoice-task-query.service.ts`, `invoice-task.controller.ts`, `.dto.ts`, `.mapper.ts`, `.errors.ts`, `.http-errors.ts` (+spec; mẫu `budgets/stock-idle-task/*`), `requests-http.module.ts` (controller + provider query — R-4).

- [ ] Spec: IT chỉ thấy tác vụ mình nhận (`subjectsOf`); IT khác `GET /:id` ⟹ **assert `INVOICE_TASK.NOT_FOUND`**; Finance/Super Admin thấy tất cả; `pageSize: 101` ⟹ `VALIDATION_ERROR`; `overdue=true` chỉ `OPEN` quá hạn; `submitHint.link` đúng 3 dạng.
- [ ] `pnpm openapi:export` (chỉ thêm 2 operation), commit kèm `openapi.json`.

### Task T1b.3: Ví dụ OpenAPI (S, 0,5 h)

**Files:** `test/support/openapi-example-messages-invoice-task.ts`, `openapi-example-route-codes-invoice-task.ts` (mới), 2 dòng `openapi-example-manifest-redesign.ts`, `src/app/messages/requests-success.messages.ts` (nếu gate đòi).

- [ ] `pnpm test:gates` (gồm `user-messages`). - [ ] commit.

### Task T1b.4: Dashboard IT (S, 1,5 h)

**Files:** `dashboards/it-admin/it-admin-dashboard-facts.service.ts`, `.dto.ts`, `.service.ts`, `.service.spec.ts`, `requests/public/requests-dashboard.api.ts` (`invoiceTaskCounts(employeeId) → { open; overdue }`).

- [ ] Spec: 2 ô đếm theo người nhận = người gọi, dẫn `invoiceTaskList`; `missingInvoicePeriods` không đổi. - [ ] openapi export, commit.

### Task T1b.5: API mở tác vụ cho seed (S, 1 h)

**Files:** `requests/public/local-demo-invoice-task.api.ts` (+spec), `requests-local-seed-facade.module.ts` (provider `InvoiceTaskRepo`, `LocalDemoInvoiceTaskApi`, export), `test/gates/module-graph.gate-spec.ts` (dòng allowlist — HĐ-9).

- [ ] Spec: lần hai cùng khóa ⟹ `false`; không gọi thông báo/audit. - [ ] `pnpm test:gates` (seed graph không controller/không `NotificationsModule`). - [ ] commit.

### Task T1b.6: Nối module (S, 1 h) — sau khi L1a merge

**Files:** `requests.module.ts` (provider `InvoiceTaskReconcileService`).

- [ ] Rebase `origin/dev`; be-quick-check 7 bước; CI GitHub; `PROGRESS-L1b.md`.

---

## L2 — kỳ (`feat/invoice-period-rules`, 10 h)

### Task T2.1: Luật phủ kỳ + HĐ-1 (M, 4 h) — push sớm (C-L2a)

**Files:** `purchase-invoice-missing-periods.policy.ts`, `…-missing-periods-query.service.ts`, `purchase-invoice.repo.ts` (`openServiceMonths` bỏ lần mua seat), `purchase-invoice-coverage.repo.ts` (mới) — kèm spec.
**Produces:** HĐ-1 (SPEC S1.3); `periodCoverage(input: { months: string[]; invoices: { serviceMonth: string; subscriptionLineIds: string[] }[]; liveLineIds: string[] }): boolean` (thuần).

- [ ] Spec bảng S2.1 (`COVERED`); `missing()` giữ mọi ca cũ (fixture thêm `endsOn: null`, `invoicedLater: false`) và = `unpaidPeriods()` lọc phạm vi + quá hạn; giữ `MissingInvoicePeriod` như cũ, kiểu trung gian đặt trong query service, được **thêm** trường vào `UnpaidInvoicePeriod` (không bớt/đổi trường HĐ-1), **không** sửa `purchase-invoice.types.ts` (PR-6). - [ ] **push**, commit.

### Task T2.2: F-4 — `endsOn` (S, 2 h)

**Files:** `subscription-paid-term.repo.ts` (mới, `listPaidTerms` + dòng; `subscription.repo.ts` ủy quyền hoặc bỏ hàm cũ), `subscription-period.service.ts` (`scheduleOf`), `subscription-period.types.ts` (HĐ-4), `missing-periods.policy.ts` — kèm spec.

- [ ] Spec `endsOn` 3 ca; `subscriptionPaymentPeriods` dừng sau `endsOn`. - [ ] commit.

### Task T2.3: F-7 + ngày nghỉ đủ (S, 1,5 h)

- [ ] Spec T-3 (mốc 27/11 ⟹ từ 27/12; 31/01 ⟹ từ 28/02; quý; năm fake 95) và R-6 (ngày nghỉ sau hôm nay đẩy `dueDate`; cửa sổ `addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40)`). - [ ] commit.

### Task T2.4: `NOT_OWED` khi khóa ra khỏi lưới (S, 1 h) — R-7

- [ ] Spec: sửa `renewalDate` ⟹ khóa cũ `NOT_OWED`; `paymentDate < startDate`; `≥ stopsAt`; đối tượng không còn; K1: Request không còn ⟹ `NOT_OWED`; `lastDay` đọc được `< paymentDate` ⟹ `NOT_OWED`; **seat đã thu hồi sau ngày thanh toán (không đọc được `lastDay`, ca R54) ⟹ không `NOT_OWED`** (N-3). - [ ] commit.

### Task T2.5: Loại K1 năm cũ (S, 0,5 h)

- [ ] Spec: Request K1 12 tháng trên gói `referenceCommitmentMonths 12` ⟹ không kỳ, với hằng số 9 và 12 (HĐ-7); gói K1 tháng 12 tháng ⟹ 12 kỳ. - [ ] commit.

### Task T2.6: `listLotsPurchasedSince` (S, 1 h)

**Files:** `catalog/public/license-lot.api.ts`, `catalog/license-lot/license-lot.repo.ts` (+spec).

- [ ] Spec biên `since`; sắp `purchasedOn`, `id`. - [ ] be-quick-check 7 bước; CI; `PROGRESS-L2.md`; commit.

---

## L3 — tiền (`feat/invoice-period-money`, 11 h)

### Task T3.1: I-1 giá dòng theo tháng (M, 5 h)

**Files:** `prisma/models/catalog-line-prices.prisma`, migration `20261227000100_subscription_line_prices` (SPEC S4.1, không FK; tạo theo LUẬT CỨNG 11: `--create-only --name subscription_line_prices` ⟹ đổi tên thư mục ⟹ `pnpm db:migrate:dev` ⟹ validate/generate), `subscription-line.repo.ts` (`pricesOfMonth`, `recordPriceChange`), `subscription-line.service.ts`, `seat-ledger.api.ts` (`pricesOfMonth(lineIds, month, tx?): Promise<Map<string, bigint>>` — R-12), `shared-pool-line-facts.service.ts`, `shared-pool-line/line-month-price.ts`, `architecture-boundaries.gate-spec.ts` (HĐ-6) — kèm spec.

- [ ] Spec số SPEC S4.1 (gồm giá 0 được ghi lịch sử, CHECK `>= 0` — PR-2; audit `after.effectiveMonth`); sửa kỳ vọng `shared-pool-line-facts*.spec.ts` chỉ phần nạp giá. - [ ] `pnpm prisma:validate`, jest, commit.

### Task T3.2: I-2 (S, 2 h)

**Files:** `purchase-invoice-pool-expectation.policy.ts` (`billingDayOf`), `.service.ts` — kèm spec.

- [ ] Spec số SPEC S4.2 (gồm hôm nay trước ngày thanh toán ⟹ như cũ) + **hồi quy seed** (D0 = 07/12, 15/12, 28/12; hình W9-INV-11/12/13 ⟹ số kỳ vọng bằng luật cũ). - [ ] commit.

### Task T3.3: I-3 (S, 2,5 h)

**Files:** `budget-table-view.service.ts` (+spec), `budget.dto.ts`.

- [ ] Đọc + ghi `PROGRESS-L3.md` thành phần `spent`, phạm vi phòng của route. - [ ] Spec số từng thành phần + hai tiền tệ ⟹ null + giá trị âm. - [ ] openapi export, commit.

### Task T3.4: Nhắc lần mua seat (S, 1,5 h)

**Files:** `seat-purchase.policy.ts` (+spec), `seat-ledger.api.ts` (chữ ký), `seat-purchase-invoice-due.service.ts` (+spec).

- [ ] Spec SPEC S3.3. - [ ] be-quick-check 7 bước; CI; `PROGRESS-L3.md`; commit.

---

## L4 — K1 + PDF (`feat/invoice-period-k1-pdf`, 10 h)

### Task T4.1: K1 1–12 tháng + chữ (S, 2,5 h)

- [ ] `K1_TERM_LIMIT_MONTHS = 12`; `term-limit.spec.ts` (12 ⟹ null, 13 ⟹ `TERM_MONTHS_OUT_OF_RANGE`); sửa mọi chữ "1 to 9"/"1–9" ở danh sách SPEC S6 K-3 (`git grep -n -E "1 to 9|1–9|from 1 to 9|1-9 (tháng|months)" -- src test` — PR-5, ghi danh sách vào PROGRESS);
  đổi `maxMonths: 9` ⟹ 12 ở 3 unit spec + 3 integration spec (D-n). - [ ] openapi export (nhiều operation đổi mô tả — ghi PROGRESS), commit.

### Task T4.2: Bỏ K1 năm mới + harness (S, 2 h)

**Files:** `plan.policy.ts` (`assertK1MonthlyOnly(provisioningType, referenceCommitmentMonths)`), `plan.service.ts`, `plan.errors.ts`, `plan.http-errors.ts`, `plan.dto.ts` — kèm spec; `openapi-example-route-codes-catalog.ts`; `test/support/request-ticket-harness.ts` (+ `catalog.builder.ts` nếu cần: gói K1 năm tạo bằng SQL như `k1-annual-allocation.integration-spec.ts`).

- [ ] Spec 3 ca ⟹ **assert `PLAN.K1_ANNUAL_NOT_OFFERED`**; K2 + 12 ⟹ qua. - [ ] commit (18 spec tích hợp chạy trên CI ở cuối lane).

### Task T4.3: PDF chính sách (M, 5,5 h)

**Files:** `src/infrastructure/pdf/fonts/{NotoSans-Regular.ttf,OFL.txt,README.md}`, `src/infrastructure/pdf/pdf-font.ts` (+spec), `nest-cli.json`, `policies/reading/policy-document-pdf.ts` (+spec), `policy-reading.dto.ts`, `policy-reading.controller.ts` (+spec; bỏ câu `POLICY.DOCUMENT_DOWNLOADED` trong mô tả — Q-2 = B), `policies.messages.ts` (nếu cần).

- [ ] Spec SPEC S5 (không ghi audit). - [ ] `pnpm build` một lần kiểm font trong `dist/infrastructure/pdf/fonts/`. - [ ] be-quick-check; CI (gồm 18 spec harness); `PROGRESS-L4.md`; commit.

---

## L5 — luật nộp + seed (một coder; L5A `feat/invoice-period-submit` 3,5 h, L5B `feat/invoice-period-seed` 6,5 h)

### Task T5A.1: P-12 (S, 1 h)

**Files:** `purchase-invoice-subscription-link.service.ts` (+spec), `purchase-invoice-plan.service.spec.ts` (ca "F-9" ⟹ từ chối, D-n), `purchase-invoices.controller.ts` (mô tả 422).

- [ ] Spec SPEC S3.1. - [ ] commit.

### Task T5A.2: P-14 (M, 2,5 h)

**Files:** `labels/purchase-invoice-labels.policy.ts` (`subscriptionMonthOutsideTerm`), `purchase-invoice.types.ts` (`LinkFacts.outsideTerm`), `subscription-link.service.ts`, `purchase-invoice-plan.service.ts` (+ `purchase-invoice-flags.service.ts` nếu vượt trần), `purchase-invoice.dto.ts` — kèm spec.

- [ ] Spec SPEC S3.2. - [ ] be-quick-check; CI; `PROGRESS-L5A.md`; commit.

### Task T5B.1: Lùi ngày tạo thuê bao (S, 2 h) — nhánh `feat/invoice-period-seed` từ `origin/dev`

**Files:** `catalog-local-seed-facade.module.ts`, `local-demo-subscription.api.ts`, `subscription-backdate.repo.ts`, `seed-cli.module.ts`, `demo-accounts.api.ts` (+ lỗi `DemoSubscriptionNotBackdatableError`), `audit-action-catalog-core.types.ts`, `module-graph.gate-spec.ts` (HĐ-9) — kèm spec.
**Produces:** `LocalDemoSubscriptionApi.backdateCreatedAt(tx, { subscriptionId, today, days }) → { previous; current } | { refused: 'NOT_FOUND' | 'NOT_CREATED_TODAY' }`; `DemoAccountsApi.backdateSubscription(organizationId, subscriptionId, days, attribution): Promise<void>`.

- [ ] Spec: `NOT_CREATED_TODAY` không ghi; `days: 0` ⟹ `RangeError`; `refused` ⟹ **assert `DemoSubscriptionNotBackdatableError`**; gate seed graph xanh. - [ ] commit.

### Task T5B.2: Bước seed (M, 3 h)

**Files:** `fixture/shared-demo-v5/invoice-period.ts` (Canva, Adobe, Jira; 80 ngày; vai trò P2/P3 SPEC S7.3), `steps/demo-invoice-period.steps.ts` (+spec), `demo-run.types.ts` (`backdateSubscription`, `invoiceTasks?` — HĐ-3), `seed-run.ts`, `seed.command.ts`, `seed-steps.ts` (sau `demo.purchase-invoices`, thêm cuối).

- [ ] Spec S7.4 (D0 07/12, 15/12, 28/12 ⟹ cùng tập vai trò; 15/02 ⟹ `partial`; `plan` không ghi; chạy lại ⟹ `present`). Khóa kỳ lấy từ `GET /purchase-invoices/missing-periods`, không tự tính; `createdAt` để quyết `present` đọc bằng `GET /subscriptions/:id` (wire đã có — PR-7), không thêm API; `open` trả `false` ⟹ đã có, đi tiếp (N-5).
- [ ] Hóa đơn nộp qua HTTP (helper PDF sẵn có, chỉ import); Finance trả lại qua `POST /purchase-invoices/:id/return`. Không gọi route usage. - [ ] commit.

### Task T5B.3: Chạy thật + khóa số (S, 1,5 h) — sau L1a, L1b, L2 merge

**Files:** `seed.command.ts` (nối `LocalDemoInvoiceTaskApi`), `README.md` seed (mục cuối: +2 `SUBMITTED`, +2 `RETURNED`, tập tác vụ), `seed-rerun.integration-spec.ts` (số hóa đơn theo trạng thái + `invoiceTasks` theo khóa).

- [ ] Rebase; be-quick-check; CI (seed-rerun); `seed:reset` trên dev + khởi động lại API + chờ lượt quét; ghi AC-7.1 (tập khóa, kể cả R51/R54) vào `PROGRESS-L5B.md`.

---

## Self-review (đã chạy)

- **Phủ SPEC 1.3:** S1 ⟹ T1a.1–T1a.7, T1b.1–T1b.6; S2 ⟹ T2.1–T2.6; S3.1/S3.2 ⟹ T5A.1/T5A.2; S3.3 ⟹ T3.4; S4 ⟹ T3.1–T3.3; S5 ⟹ T4.3; S6 ⟹ T4.1–T4.2; S7 ⟹ T5B.1–T5B.3; §8 tài liệu: không thuộc lane code.
- **Chữ ký khớp:** HĐ-1 (S1.3) ở T1a.5/T2.1/T2.6; `afterInvoiceChanged(tx, row, actor)` ở HĐ-2/T1b.1; `LocalDemoInvoiceTaskApi.open` ở HĐ-3/T1b.5/T5B.2; `endsOn`/`invoicedLater` ở HĐ-4/T2.2/T2.3.
- **File chung:** chỉ các file ghi ở HĐ-5, HĐ-6, HĐ-9, `requests.module.ts` (L1a rồi L1b T1b.6), `requests/README.md` (L1a rồi L4, khi rebase) — đều thêm dòng/tuần tự.

---

## Đối chiếu review `REVIEW-SPEC-PLAN-opus.md` (R-n ⟹ đã sửa ở đâu / không sửa vì sao)

| R | Mức | Xử lý |
| --- | --- | --- |
| R-1 | C | **Sửa:** SPEC S7.2 (đường `CatalogLocalSeedFacadeModule` + `LocalDemoInvoiceTaskApi` trong `RequestsLocalSeedFacadeModule`, không thông báo, khóa kỳ lấy từ API, nộp/trả qua HTTP), HĐ-3, HĐ-9, T1b.5, T5B.1–T5B.3; bỏ `sweepNow` |
| R-2 | I | **Sửa:** SPEC S6 K-2; T4.2 sở hữu `request-ticket-harness.ts`, `catalog.builder.ts` (gói K1 năm bằng SQL) |
| R-3 | I | **Sửa:** HĐ-6 (`PRISMA_MODEL_OWNER`), T1b.3 (openapi-example mới + manifest), T4.2 (`openapi-example-route-codes-catalog.ts`), HĐ-9 (`module-graph`); `LINE_ALREADY_INVOICED` đã có ⟹ L5A không sửa |
| R-4 | I | **Sửa:** controller ở `requests-http.module.ts` (S1.4, T1b.2) |
| R-5 | I | **Sửa:** SPEC S7.3 chọn Canva/Adobe/Jira, chỉ khóa P2/P3 (luôn khác tháng D0, luôn quá hạn), K1 R51/R54, AC theo tập khóa; README + `seed-rerun` ở T5B.3; tháng 1–3 ⟹ `partial` (Q-9) |
| R-6 | I | **Sửa:** T-2 cửa sổ ngày nghỉ; S2.1; T2.3; test T1a.5 (lô) |
| R-7 | I | **Sửa:** T-7, S2.1 `NOT_OWED` (khóa ra khỏi lưới, `≥ stopsAt`, đối tượng mất); T2.4; AC-1.9 |
| R-8 | I | **Sửa:** S4.2 — chỉ đọc ngày thanh toán **đã tới**; ngày tương lai ⟹ luật cũ (đã đọc `computeSeatsOnDays`: cộng thay đổi tương lai, trước `ledgerOpenedOn` trả `fallbackQuantity`); test hồi quy seed + AC-4.2b W9-INV-11/12/13. Q-6 giữ **A** theo Owner |
| R-9 | I | **Sửa:** Global Constraints + file mới được phép (`subscription-paid-term.repo.ts`, `purchase-invoice-coverage.repo.ts`, `line-month-price.ts`, `purchase-invoice-flags.service.ts`) |
| R-10 | I | **Sửa:** SPEC S6 K-3 + T4.1 liệt kê file chữ "1 to 9" và 3 integration spec |
| R-11 | I | **Sửa:** tách L1a (10,5 h) / L1b (8,5 h); chuyển P-12/P-14 sang L5A; mọi lane ≤ 11 h. Dashboard + Finance đọc: Owner giữ |
| R-12 | I | **Sửa:** `SeatLedgerApi.pricesOfMonth` (S4.1, T3.1); bỏ mục chưa xác minh |
| R-13 | M | **Sửa:** S0, S2.4 — trường đã có; bỏ khỏi sở hữu L2 |
| R-14 | M | **Sửa:** `markdown`/`html`; `POLICY.DOCUMENT_DOWNLOADED` là chữ message; Q-2 = B ⟹ bỏ câu khỏi mô tả, không audit |
| R-15 | M | **Sửa:** S4.3 `totals[cycleCurrency].spent`, nhiều tiền tệ ⟹ null, cho phép âm, test từng thành phần |
| R-16 | M | **Sửa:** mốc theo thứ tự merge (L3 `…000100`, L1a `…000200`), model ở file riêng |
| R-17 | M | **Sửa:** T-4 (K1 phụ trách trước, người làm thay sau), T-10 (gửi người nhận hiện tại, khử trùng theo người nhận + eventKey), test (viii) |
| R-18 | M | **Sửa:** S1.4 sweep đọc lại `periodStates` trong transaction mở; test (xi) |
| R-19 | M | **Đã chốt:** Owner giữ 3 điểm (DECISIONS); ghi ở S1.1 T-10/T-11, S1.5 |
| R-20 | M | **Sửa:** §8 (Docs danh mục + giải thích thời gian dùng), không code |
| R-21 | M | **Sửa:** S2.2 giới hạn + §9 |
| R-22 | M | **Sửa:** khối preflight coder đầu PLAN |
| R-23 | M | **Sửa:** `afterInvoiceChanged(tx, row, actor)` ở HĐ-2, S1.4, T1b.1 |
| R-24 | M | **Sửa:** mục "Xung đột văn bản" |
| R-25 | M | **Sửa:** tên lỗi `DemoSubscriptionNotBackdatableError`, `RangeError`, `VALIDATION_ERROR`; luật chạy lại `present` (S7.2, T5B.1) |

**Không sửa:** không có R-n nào bị bỏ. Điểm review đề xuất mà PLAN chọn khác: R-8 đề xuất Q-6 mặc định B — **giữ A** vì Owner đã chọn A (DECISIONS); R-11 đề xuất cắt dashboard — **không cắt** vì Owner giữ.

## Đối chiếu review lượt 2 (N-n ⟹ đã sửa ở đâu)

| N | Mức | Xử lý |
| --- | --- | --- |
| N-1 | I | **Sửa:** HĐ-8 = T1a.1 (gồm `countsForSubjects` + port interface/token) + T1a.2 + T1a.3, push ~4 h; T1a.5 không tạo port nữa; L1b tách từ commit HĐ-8 |
| N-2 | I | **Sửa:** HĐ-10 — L2 và L5A mỗi lane một dòng provider cuối `requests.module.ts`; trình tự L2 ⟹ L5A ⟹ L1a rebase |
| N-3 | I | **Sửa:** SPEC T-7, S2.1 (K1 `NOT_OWED` chỉ khi Request mất hoặc `lastDay` đọc được < ngày thanh toán); T2.4 thêm ca R54 |
| N-4 | M | **Sửa:** cửa sổ ngày nghỉ `addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40)` (SPEC T-2, Global, T2.3) |
| N-5 | M | **Sửa:** SPEC S7.2, T5B.2 — `open` trả `false` = đã có, đi tiếp |
| N-6 | M | **Sửa:** SPEC S7.2 — Adobe P3, Canva P2 nhận `OVERDUE` |
| N-7 | M | **Sửa:** đường dẫn `request-submission/access-requests.controller.ts`, `draft/request-drafts.controller.ts` ở sở hữu L4 |
| N-8 | M | **Sửa (điều phối quyết):** tool-vendor dùng `20261228*`; gói này giữ `20261227*` (Global, SPEC header) |

## Đối chiếu review prompt (PR-n ⟹ đã sửa ở đâu)

| PR | Mức | Xử lý |
| --- | --- | --- |
| PR-1 | I | **Sửa:** HĐ-8 thêm 2 mục audit `INVOICE_TASK.CLOSED`/`REOPENED`; T1a.4 chỉ `OPENED`; SPEC S1.6; prompt CHAT-B (L1b gọi literal, không helper `action: string`, `test:gates` xanh; bỏ câu "typecheck đòi") |
| PR-2 | I | **Sửa:** SPEC S4.1 CHECK `>= 0`, giá 0 ghi lịch sử; T3.1; prompt CHAT-C |
| PR-3 | I | **Sửa:** cách giải xung đột khi tự rebase (mục "Rebase gặp xung đột" ở PLAN + §2 cả 3 prompt); CHAT-B T1a.7 giữ dòng provider HĐ-10 |
| PR-4 | M | **Sửa:** LUẬT CỨNG 4 (PLAN + 3 prompt) |
| PR-5 | M | **Sửa:** T4.1 dùng `git grep -n -E` (PLAN + CHAT-C) |
| PR-6 | M | **Sửa:** T2.1 giữ `MissingInvoicePeriod`, không sửa `purchase-invoice.types.ts` (PLAN + CHAT-A) |
| PR-7 | M | **Sửa:** T5B.2 đọc `createdAt` qua `GET /subscriptions/:id` (PLAN + CHAT-A) |
| PR-8 | M | **Sửa:** LUẬT CỨNG 11 (PLAN + 3 prompt); AC migration T1a.1/T3.1 chỉ `pnpm db:migrate:dev` |
