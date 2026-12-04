# PLAN 1.0 — Hóa đơn từng kỳ: 5 lane song song

> **For agentic workers:** mỗi lane là **một chat coder riêng** (Codex / Neon / Bảo / Sonnet), một nhánh riêng từ `origin/dev`. Làm task theo thứ tự trong lane, mỗi task một vòng test
> (viết spec ⟹ chạy đỏ ⟹ code ⟹ xanh ⟹ commit). Steps dùng checkbox `- [ ]`.
>
> **Skill Preflight:** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `agent-skills:planning-and-task-breakdown`, `superpowers:verification-before-completion` (đọc đủ `SKILL.md`).
> Coder mỗi lane đọc thêm skill repo `.claude/skills/be-quick-check` (mọi lane) và `.claude/skills/create-migration` (L1, L3).

**Goal:** làm đủ SPEC 1.0 (`docs/reviews/invoice-period-2026-12-04/SPEC.md`) trước demo 07/12: tác vụ nộp hóa đơn K2/K1/K4, sửa cờ/luật nộp, luật K1, ba sửa tiền, PDF chính sách, seed.

**Architecture:** một luật "kỳ có hóa đơn tính được" duy nhất ở `requests/purchase-invoice` (L2) cho cả cờ và tác vụ; tác vụ là bảng mới `invoice_tasks` trong module `requests` (L1) do một job giờ
mở/đóng/mở lại và do hai lệnh gọi trong transaction nộp/trả lại hóa đơn; người nhận tính lúc đọc. Tiền (L3) và K1/PDF (L4) độc lập; seed (L5) lùi ngày tạo thuê bao bằng lệnh vận hành có audit.

**Tech Stack:** NestJS, Prisma (PostgreSQL), Zod DTO + OpenAPI, Jest; `pdf-lib 1.17.1` + `@pdf-lib/fontkit 1.1.1`; font Noto Sans Regular (SIL OFL 1.1).

**Spec:** `docs/reviews/invoice-period-2026-12-04/SPEC.md` (SPEC 1.0) — đọc kèm; PLAN không nhắc lại hành vi, chỉ nói ai làm file nào, interface, test.

## Global Constraints

- Hạn nộp: hằng số `INVOICE_DUE_WORKING_DAYS = 5` (không tham số mới); gói năm *hãng xuất hóa đơn sau*: tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS`.
- Migration: L1 `20261227000100_invoice_tasks`, L3 `20261227000200_subscription_line_prices`; không lane nào khác tạo migration; không `GRANT`/`REVOKE`; không sửa `scripts/verify/merged-migrations.txt` (thêm khi merge release).
- Mã lỗi mới: `INVOICE_TASK.NOT_FOUND` (404), `PLAN.K1_ANNUAL_NOT_OFFERED` (422). Mã dùng lại: `PURCHASE_INVOICE.LINE_ALREADY_INVOICED` (422), `TERM_MONTHS_OUT_OF_RANGE`, `VALIDATION_ERROR`, `POLICY.NOT_PUBLISHED`.
- Thông báo mới: `INVOICE_TASK_OPENED`, `INVOICE_TASK_OVERDUE`, `INVOICE_TASK_UNASSIGNED`. Audit mới: `INVOICE_TASK.OPENED|CLOSED|REOPENED`, `POLICY.DOCUMENT_DOWNLOADED`, `DEMO_DATASET.SUBSCRIPTION_BACKDATED`.
- Route mới: `GET /v1/invoice-tasks`, `GET /v1/invoice-tasks/{id}`; sửa: `GET /v1/policies/{code}/document` (`format=pdf`), tóm tắt năm ngân sách (`spendTimingDifference`).
- `K1_TERM_LIMIT_MONTHS = 12`. Không đổi gì ở `licensing/provisioning/*`, `usage/*`, `devices/*`, `optimization/*`, `onboarding/*`, `operating-parameters/*`, `licensing/subscription-renewal/*`,
  seed `shared-demo-v5/{usage,devices,catalog,seats}.ts` (gói tool-vendor).

## Review Focus

1. **Hóa đơn bị trả rồi nộp lại** cùng kỳ: tác vụ phải `OPEN` ⟹ `DONE` lại, không mở tác vụ thứ hai, không gửi lại `INVOICE_TASK_OPENED` — test ở T1.3 (v) + T1.5.
2. **Lượt quét chạy song song với lần nộp** (job giờ và `POST /purchase-invoices` cùng lúc): cập nhật có điều kiện trạng thái, không ghi đè `DONE` thành `OPEN` sai — test ở T1.1 (`markDone`/`reopen` trả `false` khi trạng thái đã khác).
3. **Thuê bao nhiều dòng có dòng đóng giữa kỳ / dòng mở sau ngày thanh toán**: dòng không còn sống không được bắt buộc — test bảng ở T2.1.
4. **Tháng có ít ngày** (mốc 31, tháng 2) cho ngày thanh toán, hạn kỳ kế (F-7) và `billingDayOf` (I-2) — test ở T2.3 và T3.2 với mốc 31/01.
5. **IT không còn dùng được giữa chừng** (nghỉ việc sau khi tác vụ mở): danh sách của người cũ không còn tác vụ, Super Admin nhận `INVOICE_TASK_UNASSIGNED` đúng một lần — test ở T1.2 + T1.3 (iii).

---

## Bảng lane

| Lane | Nhánh | Nội dung (SPEC) | Giờ | Phụ thuộc | Migration |
| --- | --- | --- | --- | --- | --- |
| **L1** lõi tác vụ | `feat/invoice-period-task` | S1 (model, quét, đóng/mở lại, thông báo, route, dashboard, ba nguồn) | 18,5 | HĐ-1 từ L2 (chỉ T1.10) | `20261227000100` |
| **L2** kỳ + luật nộp | `feat/invoice-period-rules` | S2 (HĐ-1, F-2, F-3, K4 phủ, F-4, F-7, loại K1 năm, P-12, P-14) | 12 | — | — |
| **L3** tiền | `feat/invoice-period-money` | S3, S4 (nhắc lần mua seat, I-1, I-2, I-3) | 10,5 | — | `20261227000200` |
| **L4** K1 + PDF | `feat/invoice-period-k1-pdf` | S5, S6 | 9 | — | — |
| **L5** seed | `feat/invoice-period-seed` | S7 | 6,5 | HĐ-3 từ L1 (T5.3 chạy sau L1, L2 merge) | — |

**Tổng: 56,5 giờ coder.** **Đường găng ≈ 21 giờ:** L1 T1.1…T1.9 (17,5 h, song song L2 12 h) ⟹ L2 merge ⟹ L1 T1.10 (1 h) ⟹ L1 merge ⟹ L5 T5.3 (1,5 h) ⟹ CI GitHub (~1 h).
L3, L4 song song, không nằm trên đường găng.

**Thứ tự merge vào `dev` (điều phối/Owner làm, coder không merge):** L4 ⟹ L3 ⟹ L2 ⟹ L1 ⟹ L5. Lane sau rebase lên `dev` mới, chạy lại `pnpm openapi:export` và commit `openapi.json` của mình.

## Điểm hợp đồng giữa lane

| Mã | Bên cấp ⟹ bên dùng | Nội dung | Cách làm song song |
| --- | --- | --- | --- |
| HĐ-1 | L2 ⟹ L1 | `PurchaseInvoiceMissingPeriodsQueryService.unpaidPeriods(tx?)` và `.periodStates(keys, tx?)`, các type `InvoicePeriodKey`, `InvoicePeriodState`, `UnpaidInvoicePeriod` — đúng chữ ký SPEC S1.3, export từ `purchase-invoice-missing-periods-query.service.ts` | L1 viết port `InvoicePeriodSource` (cùng chữ ký) trong `invoice-task/invoice-period-source.port.ts`, test bằng fake; T1.10 nối port vào service thật sau khi L2 merge. L2 **push T2.1 sớm** (checkpoint C-L2a) để L1 đối chiếu chữ ký |
| HĐ-2 | L1 sở hữu | Lệnh `await this.invoiceTasks.afterInvoiceChanged(tx, row)` trong `PurchaseInvoiceSubmissionService.keep` (sau `tellFinance`) và `PurchaseInvoiceConfirmationService.giveBack` (sau `markReturned`) | L2, L3 **không** sửa hai file này |
| HĐ-3 | L1 ⟹ L5 | `RequestsInvoiceTaskApi.sweepNow(): Promise<{ opened: number; closed: number; reopened: number; told: number }>` (`requests/public/requests-invoice-task.api.ts`) | L5 khai `openInvoiceTasks?: () => Promise<…>` trong `DemoRunContext.accounts` (mẫu `openStockIdleTask`), test bằng fake; chạy thật ở T5.3 |
| HĐ-4 | L2 nội bộ | `PaymentScheduleFacts` thêm `endsOn: BusinessDate \| null`, `invoicedLater: boolean` | — |
| HĐ-5 | mọi lane | `openapi.json`: chỉ xuất lại sau rebase, không sửa tay | — |
| HĐ-6 | L4, L5 | `audit/action-catalog/audit-action-catalog-core.types.ts`: mỗi lane **thêm cuối** một mục; L5 rebase sau L4 | — |
| HĐ-7 | L4 ⟹ L2 | L4 đổi `K1_TERM_LIMIT_MONTHS` 9 ⟹ 12; L2 T2.4 loại gói `referenceCommitmentMonths = 12` **không phụ thuộc** giá trị hằng số (test cả 9 và 12) | — |

## File sở hữu (không lane nào sửa file của lane khác)

| Lane | Sửa / tạo |
| --- | --- |
| L1 | `prisma/models/requests.prisma` (thêm model cuối file), `prisma/migrations/20261227000100_invoice_tasks/`, `src/modules/requests/invoice-task/**` (mới), `src/modules/requests/public/requests-invoice-task.api.ts` (mới), `src/modules/requests/public/requests-dashboard.api.ts`, `src/modules/requests/requests.module.ts`, `src/modules/requests/purchase-invoice/purchase-invoice-submission.service.ts` (+spec), `src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts` (+spec), `src/modules/catalog/public/license-lot.api.ts`, `src/modules/catalog/license-lot/license-lot.repo.ts` (+spec), `src/modules/notifications/public/notifications.types.ts`, `src/modules/notifications/inbox/inbox.policy.ts`, `src/modules/notifications/inbox/notification-target.policy.ts`, `src/modules/notifications/inbox/notification-text/notification-texts-subscription.types.ts`, `src/modules/audit/action-catalog/audit-action-catalog-requests.types.ts`, `src/modules/dashboards/it-admin/*`, `src/app/messages/requests-success.messages.ts` (nếu gate đòi chữ cho mã mới), `src/modules/requests/README.md` |
| L2 | `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts`, `…-missing-periods-query.service.ts`, `purchase-invoice.repo.ts`, `purchase-invoice.types.ts`, `purchase-invoice-plan.service.ts`, `subscription-link/purchase-invoice-subscription-link.service.ts`, `labels/purchase-invoice-labels.policy.ts`, `purchase-invoice.dto.ts` (chỉ mô tả), `purchase-invoices.controller.ts` (chỉ mô tả lỗi) — mỗi file kèm spec; `src/modules/catalog/subscription/subscription.repo.ts`, `catalog/subscription/period/subscription-period.service.ts`, `catalog/public/subscription-period.types.ts`, `catalog/public/subscription-period.api.ts` (chỉ chú thích), (nếu cần cho T2.4) type kết quả `findPlanSeatTargets` trong `catalog/public/*.types.ts` |
| L3 | `prisma/models/catalog.prisma` (thêm model cuối), `prisma/migrations/20261227000200_subscription_line_prices/`, `src/modules/catalog/subscription-line/subscription-line.service.ts`, `subscription-line.repo.ts`, `catalog/subscription-line/purchase/seat-purchase.policy.ts`, `catalog/public/seat-ledger.api.ts` (chữ ký hàm nhắc), facade catalog mà `budgets` đọc dòng (một file, ghi tên ở PROGRESS), `src/modules/licensing/shared-pool/seat-purchase-invoice-due.service.ts`, `src/modules/requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy.ts` + `.service.ts`, `src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.ts`, `src/modules/budgets/budget-view/budget-table-view.service.ts`, `src/modules/budgets/budget/budget.dto.ts` (`BudgetSummaryWire`) — mỗi file kèm spec |
| L4 | `src/core/term-limit.ts` (+spec), `src/app/messages/requests-need.messages.ts`, `src/modules/requests/access-request/access-request.dto.ts` (chỉ mô tả), các spec đang assert `maxMonths: 9` (đổi thành 12), `src/cli/seed/fixture/demo-fixture.types.ts` (chỉ chú thích), `src/modules/catalog/plan/plan.dto.ts`, `plan.policy.ts`, `plan.service.ts`, `plan.errors.ts`, `plan.http-errors.ts` (+spec), `src/modules/policies/reading/*`, `src/infrastructure/pdf/**` (mới), `nest-cli.json`, `src/app/messages/policies.messages.ts`, `audit-action-catalog-core.types.ts` (thêm cuối) |
| L5 | `src/modules/installation/public/demo-accounts.api.ts` (+spec), `src/modules/catalog/public/local-demo-subscription.api.ts` (mới), `src/modules/catalog/subscription/local-demo/subscription-backdate.repo.ts` (mới), `src/modules/catalog/catalog.module.ts` (thêm provider/export cuối), `src/cli/seed/seed-run.ts`, `src/cli/seed/demo-run.types.ts`, `src/cli/seed/seed-steps.ts` (đăng ký bước, thêm cuối), `src/cli/seed/steps/demo-invoice-period.steps.ts` (+spec, mới), `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts` (mới), `test/integration/installation/seed-rerun.integration-spec.ts`, `audit-action-catalog-core.types.ts` (thêm cuối) |

**Chồng với tool-vendor (SPEC 2.1):** không file nào ở trên nằm trong danh sách của họ. Rủi ro còn lại: họ có thể sửa `seed-run.ts`, `demo-run.types.ts`, `seed-steps.ts`, `catalog.module.ts`,
`notifications.types.ts`, `inbox.policy.ts`, `audit-action-catalog-core.types.ts`, `openapi.json` ⟹ quy tắc **thêm cuối danh sách**, rebase, xuất lại `openapi.json`; không sửa dòng của người khác.

## LUẬT CỨNG (mọi lane — dán vào đầu prompt coder)

1. Chỉ làm đúng SPEC 1.0 phần của lane. Thấy phải đổi hành vi ngoài SPEC ⟹ **không** làm, ghi `D-n` (mô tả, lý do, phương án) vào `docs/reviews/invoice-period-2026-12-04/PROGRESS-<lane>.md`.
2. Refactor giữ **mọi** kiểm tra cũ (quyền, khóa, mã lỗi, audit). Không đổi thứ tự khóa đang có.
3. Mỗi file `.ts` sửa/tạo có spec cạnh file; test lỗi **assert mã lỗi** (`reason`/`code`), test tiền **assert số đồng cụ thể**.
4. Không nới test, gate, manifest, `eslint-suppressions.json`, ngưỡng coverage; không `skip`/`only`. Spec cũ đổi kỳ vọng chỉ khi SPEC đổi luật (ghi D-n kèm tên test).
5. Chỉ chạy kiểm nhanh theo `.claude/skills/be-quick-check` (typecheck, lint, arch, rules, gates, openapi drift, jest từng file). **Không** chạy `pnpm check`/full suite/integration trên máy;
   full CI trên GitHub **sau commit cuối**: `gh workflow run ci.yml --ref <nhánh>`. Không tuyên bố full suite xanh.
6. Push **nhánh của lane**; **không** PR, **không** push `dev`/`main`, không merge lane khác vào nhánh mình (trừ rebase lên `origin/dev` khi điều phối báo).
7. Commit message tiếng Anh, không ghi tên AI/không dòng attribution.
8. Chạy không người: gặp chỗ mơ hồ ⟹ chọn phương án **an toàn nhất** (ít đổi hành vi nhất), ghi `OVERNIGHT-DECISIONS-<lane>.md` cùng thư mục.
9. Không `git stash` qua worktree; mỗi lane một worktree riêng. Tắt tiến trình theo **PID** (không `taskkill /IM node.exe`).
10. Không sửa `openapi.json`, `dist/`, `src/generated/`, `pnpm-lock.yaml` bằng tay; không thêm dependency.

## Checkpoint

| Mã | Khi | Kiểm |
| --- | --- | --- |
| C-L2a | L2 xong T2.1 (~4 h) | push; điều phối đối chiếu chữ ký HĐ-1 với port của L1 |
| C-L1a | L1 xong T1.1–T1.4 | `pnpm prisma:validate`, migration áp trên DB local trống, jest các file mới |
| C-merge-1 | L4, L3 xong | be-quick-check xanh + CI GitHub xanh ⟹ merge L4, L3 |
| C-merge-2 | L2 xong | CI xanh ⟹ merge L2 ⟹ báo L1 rebase |
| C-merge-3 | L1 xong T1.10 | CI xanh ⟹ merge L1 ⟹ báo L5 rebase |
| C-final | L5 xong T5.3 | CI xanh (gồm `seed-rerun`), `seed:reset` trên dev, AC-7.1 đếm bằng `GET /invoice-tasks` (Finance) |

---

## L1 — lõi tác vụ (`feat/invoice-period-task`, 18,5 h)

### Task T1.1: Model, migration, repo (S, 2 h)

**Files:** `prisma/models/requests.prisma`; `prisma/migrations/20261227000100_invoice_tasks/migration.sql` (đúng SQL ở SPEC S1.2); `src/modules/requests/invoice-task/invoice-task.repo.ts` + `.repo.spec.ts`; `invoice-task.types.ts`.

**Interfaces — Produces:**

```ts
type InvoiceTaskSubjectKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
interface InvoiceTaskRow { id: string; organizationId: string; subjectKind: InvoiceTaskSubjectKind; subjectId: string; paymentDate: BusinessDate; dueOn: BusinessDate;
  state: 'OPEN' | 'DONE'; closedReason: 'INVOICED' | 'ENDED' | null; closedAt: Date | null; createdAt: Date }
InvoiceTaskRepo.insertIfNone(tx, input: Omit<InvoiceTaskRow,'id'|'state'|'closedReason'|'closedAt'>): Promise<string | null>
InvoiceTaskRepo.markDone(tx, id, reason: 'INVOICED' | 'ENDED', at: Date): Promise<boolean>   // chỉ khi state = OPEN
InvoiceTaskRepo.reopen(tx, id): Promise<boolean>                                             // chỉ khi DONE + INVOICED
InvoiceTaskRepo.listOfSubjects(subjects: {kind, id}[], tx?): Promise<InvoiceTaskRow[]>
InvoiceTaskRepo.listToReconcile(since: BusinessDate, tx?): Promise<InvoiceTaskRow[]>        // OPEN, và DONE INVOICED có payment_date ≥ since
InvoiceTaskRepo.page(filter, page, pageSize): Promise<{ rows; total }>
```

- [ ] Spec repo: `insertIfNone` lần 2 cùng khóa ⟹ `null`; `markDone` trên `DONE` ⟹ `false`; `reopen` trên `DONE ENDED` ⟹ `false`.
- [ ] Viết model + migration (tạo bằng `pnpm db:migrate:dev --name invoice_tasks` trên DB local rồi đổi tên thư mục đúng mốc), `pnpm prisma:validate`, `pnpm prisma:generate`.
- [ ] Code repo, jest xanh, commit `feat(invoice-task): table and repository`.

### Task T1.2: Luật thuần + người nhận (S, 2 h)

**Files:** `invoice-task.policy.ts` (+spec), `invoice-task-recipient.service.ts` (+spec).
**Produces:** `nextState(task, state: InvoicePeriodState): 'KEEP' | 'CLOSE_INVOICED' | 'CLOSE_ENDED' | 'REOPEN'`; `isOverdue(dueOn, today): boolean` (`today > dueOn`);
`InvoiceTaskRecipientService.recipientsOf(tasks: InvoiceTaskRow[], tx?): Promise<Map<string, string | null>>` (luật T-4, Q-7 = A).

- [ ] Spec `nextState`: OPEN+COVERED⟹CLOSE_INVOICED; OPEN+NOT_OWED⟹CLOSE_ENDED; DONE INVOICED+UNPAID⟹REOPEN; DONE ENDED+UNPAID⟹KEEP; OPEN+UNPAID⟹KEEP.
- [ ] Spec người nhận: thuê bao có/không người phụ trách, người phụ trách không dùng được ⟹ null; Request K1 phòng có người làm thay tạm ⟹ người làm thay; lô `STOCK` ⟹ người phụ trách lô; lô `REQUEST` ⟹ IT đang làm cho phòng của Request.
- [ ] Code, jest, commit.

### Task T1.3: Lượt quét (M, 4 h)

**Files:** `invoice-task-sweep.service.ts` (+spec), `invoice-period-source.port.ts` (port HĐ-1, chữ ký y SPEC S1.3).
**Consumes:** `InvoicePeriodSource` (fake trong spec), `InvoiceTaskRepo`, `InvoiceTaskRecipientService`, `NotificationsApi.notifyInApp`, `AuditApi.record`, `CatalogApi.findPlanSeatTargets`, `LicenseLotApi.listLotsPurchasedSince` (T1.6),
`OperatingParametersApi.getNonWorkingDates`, `invoiceDueDate` (export sẵn của `purchase-invoice-missing-periods.policy.ts`), `IdentityAccessApi.findUsableSuperAdminEmployeeId`.
**Produces:** `InvoiceTaskSweepService.sweep(now?: Date): Promise<{ opened: number; closed: number; reopened: number; told: number }>`.

- [ ] Spec 10 ca (i)–(x) đúng SPEC S1.7; assert eventKey `invoiceTaskOpened:<id>`, `invoiceTaskOverdue:<id>`, `invoiceTaskUnassigned:<id>`, audit `INVOICE_TASK.OPENED`/`CLOSED`/`REOPENED` actor `SYSTEM`.
- [ ] Code: mở (K2 lọc `provisioningType === 'K2'`; K1; lô từ `since = addMonths(today, -12)` mà `periodStates` = `UNPAID`, `paymentDate = purchasedOn`, `dueOn = invoiceDueDate(purchasedOn)`); đối chiếu `listToReconcile(addMonths(today, -13))`; quá hạn. Mỗi tác vụ một `runner.run` riêng, lỗi ⟹ log `describeForOperator`, đếm, đi tiếp.
- [ ] jest, commit.

### Task T1.4: Job, module, facade cho seed (S, 1 h)

**Files:** `invoice-task.job.ts` (+spec, mẫu `PurchaseInvoiceConfirmOverdueJob`: 5 phút rồi mỗi 60 phút), `requests.module.ts` (provider + controller), `requests/public/requests-invoice-task.api.ts` (HĐ-3 `sweepNow` + `countsFor(employeeId): Promise<{ open: number; overdue: number }>`), `requests/README.md` (một dòng capability).

- [ ] Spec job: lỗi trong `sweep` được log, lượt sau vẫn hẹn. - [ ] `pnpm arch:check` xanh. - [ ] commit.

### Checkpoint C-L1a

### Task T1.5: Gọi đối chiếu khi nộp / trả lại (S, 1,5 h)

**Files:** `invoice-task-reconcile.service.ts` (+spec), `purchase-invoice-submission.service.ts` (+spec), `confirmation/purchase-invoice-confirmation.service.ts` (+spec).
**Produces:** `InvoiceTaskReconcileService.afterInvoiceChanged(tx: DbTx, row: PurchaseInvoiceRow): Promise<void>`; actor của audit = người nộp/Finance (truyền `actor` nếu cần — thêm tham số thứ ba `actor: AuthenticatedPrincipal`).

- [ ] Spec: nộp ⟹ gọi đúng 1 lần với `tx` của transaction; trả lại ⟹ gọi đúng 1 lần; ném lỗi ⟹ transaction nộp hỏng (không nuốt lỗi).
- [ ] Spec reconcile: hóa đơn `SUBSCRIPTION` cả kỳ ⟹ tác vụ kỳ đó `DONE INVOICED` + audit `INVOICE_TASK.CLOSED` có `purchaseInvoiceId`; hóa đơn `REQUEST` của lô `REQUEST` ⟹ đánh giá cả tác vụ lô; `SEAT_PURCHASE` ⟹ không đổi.
- [ ] Code, jest 3 file, commit.

### Task T1.6: Facade lô K4 (S, 1 h)

**Files:** `catalog/public/license-lot.api.ts`, `catalog/license-lot/license-lot.repo.ts` (+spec).
**Produces:** `LicenseLotApi.listLotsPurchasedSince(since: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; planId: string; purpose: 'STOCK' | 'REQUEST' | string; requestId: string | null; responsibleItAdminEmployeeId: string | null; purchasedOn: BusinessDate }>>` (sắp `purchasedOn`, `id`).

- [ ] Spec repo: lô mua trước `since` không có; lô đúng ngày `since` có. - [ ] commit.

### Task T1.7: Route đọc (M, 3 h)

**Files:** `invoice-task.controller.ts`, `invoice-task-query.service.ts`, `invoice-task.dto.ts`, `invoice-task.mapper.ts`, `invoice-task.errors.ts`, `invoice-task.http-errors.ts` (mỗi file + spec theo mẫu `budgets/stock-idle-task/*`).
**Produces:** `invoiceTaskList`, `invoiceTaskGet` đúng SPEC S1.5 (trường, lọc, sắp, vai, `INVOICE_TASK.NOT_FOUND`).

- [ ] Spec: IT thấy đúng tác vụ mình nhận (thuê bao mình phụ trách, Request phòng mình làm, lô mình phụ trách); IT khác `GET /:id` ⟹ **assert `INVOICE_TASK.NOT_FOUND`**; Finance thấy tất cả; `pageSize: 101` ⟹ `VALIDATION_ERROR`; `overdue=true` chỉ trả `OPEN` quá hạn.
- [ ] Code; `pnpm openapi:export`; kiểm `openapi.json` chỉ thêm 2 operation; commit kèm `openapi.json`.

### Task T1.8: Thông báo + audit catalog (S, 1,5 h)

**Files:** `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `notification-texts-subscription.types.ts` (thêm **cuối**), `audit-action-catalog-requests.types.ts` (thêm cuối), `src/app/messages/requests-success.messages.ts` (nếu gate đòi).

- [ ] Chữ vi theo giọng các mã `STOCK_IDLE_TASK_*`: mở — "Kỳ <tháng> của <thuê bao/quyền/lô> cần nộp hóa đơn trước <hạn>"; quá hạn; chưa có người nhận (gửi Super Admin: "chưa có IT phụ trách dùng được — đổi người phụ trách").
- [ ] Chạy các spec `notification-text.*.spec.ts`, `audit-action-catalog.policy.spec.ts` (không sửa kỳ vọng của mã cũ). - [ ] commit.

### Task T1.9: Dashboard IT (S, 1,5 h)

**Files:** `dashboards/it-admin/it-admin-dashboard-facts.service.ts`, `.dto.ts`, `.service.ts`, `.service.spec.ts`, `requests/public/requests-dashboard.api.ts`.

- [ ] Spec: hai ô `invoiceTasksOpen`, `invoiceTasksOverdue` đếm theo người nhận = người gọi, dẫn `invoiceTaskList`; ô `missingInvoicePeriods` không đổi. - [ ] openapi export, commit.

### Task T1.10: Nối HĐ-1 (S, 1 h) — sau khi L2 merge

**Files:** `invoice-task/invoice-period-source.adapter.ts` (mới, `implements InvoicePeriodSource`, gọi `PurchaseInvoiceMissingPeriodsQueryService`), `requests.module.ts`.

- [ ] Rebase `origin/dev`; spec adapter chuyển tiếp đúng tham số; be-quick-check đủ 7 bước; `gh workflow run ci.yml --ref feat/invoice-period-task`; ghi kết quả vào `PROGRESS-L1.md`.

---

## L2 — kỳ + luật nộp (`feat/invoice-period-rules`, 12 h)

### Task T2.1: Luật phủ kỳ + HĐ-1 (M, 4 h) — push sớm (C-L2a)

**Files:** `purchase-invoice-missing-periods.policy.ts` (+spec), `purchase-invoice-missing-periods-query.service.ts` (+spec), `purchase-invoice.repo.ts` (+spec).
**Produces:** HĐ-1 (SPEC S1.3); `periodCoverage(input: { months: string[]; invoices: Array<{ serviceMonth: string; subscriptionLineIds: string[] }>; liveLineIds: string[] }): boolean` (thuần);
`PurchaseInvoiceRepo.openServiceMonths` trả thêm `linesByMonth` cho thuê bao và **bỏ hóa đơn có `seatPurchaseId`**; `PurchaseInvoiceRepo.openLotInvoices(lotIds, requestIds)`.

- [ ] Spec bảng S2.1 (F-2, F-3, dòng đóng trước ngày thanh toán, dòng mở sau ngày thanh toán, thuê bao không dòng, lô `STOCK`, lô `REQUEST` qua hóa đơn Request).
- [ ] Spec `missing()` giữ mọi ca cũ của `purchase-invoice-missing-periods-query.service.spec.ts` (chỉ thêm, không sửa kỳ vọng) + `missing()` = `unpaidPeriods()` lọc phạm vi + quá hạn.
- [ ] Code, jest, **push**, commit `feat(purchase-invoice): one coverage rule for flags and tasks`.

### Task T2.2: F-4 — `endsOn` (S, 2 h)

**Files:** `catalog/subscription/subscription.repo.ts` (`listPaidTerms` chọn thêm dòng), `catalog/subscription/period/subscription-period.service.ts` (`scheduleOf`), `catalog/public/subscription-period.types.ts` (HĐ-4), `missing-periods.policy.ts` (`subscriptionPaymentPeriods` dừng sau `endsOn`) — kèm spec.

- [ ] Spec: mọi dòng đóng `ENDED` 30/11 ⟹ không kỳ 27/12; một dòng còn sống ⟹ có; không dòng ⟹ `endsOn` null; `periodStates` kỳ sau `endsOn` ⟹ `NOT_OWED`. - [ ] commit.

### Task T2.3: F-7 — hạn theo kỳ kế (S, 1,5 h)

**Files:** `missing-periods.policy.ts`, `missing-periods-query.service.ts` (+spec), `subscription-period.service.ts`/types (trường `invoicedLater`, HĐ-4).

- [ ] Spec: tháng mốc 27/11 ⟹ hạn = ngày LV thứ 5 từ 27/12; mốc 31/01 ⟹ từ 28/02 (năm không nhuận); quý ⟹ từ mốc + 3 tháng; năm ⟹ mốc + `SEAT_PURCHASE_LATE_INVOICE_DAYS` (fake 95). - [ ] commit.

### Task T2.4: Loại K1 năm cũ khỏi kỳ tháng (S, 1 h)

**Files:** `missing-periods-query.service.ts` (`runningGrants`), type catalog nếu thiếu `referenceCommitmentMonths` (+spec).

- [ ] Spec: Request K1 12 tháng trên gói `referenceCommitmentMonths 12` ⟹ không kỳ, với hằng số 9 **và** 12 (HĐ-7); gói K1 tháng 12 tháng ⟹ 12 kỳ. - [ ] commit.

### Task T2.5: P-12 (S, 1 h)

**Files:** `subscription-link/purchase-invoice-subscription-link.service.ts` (+spec), `purchase-invoices.controller.ts` (mô tả 422).

- [ ] Spec: hóa đơn cả kỳ thứ hai ⟹ **assert `reason: 'LINE_ALREADY_INVOICED'`, `details: { lineIds: [] }`**; hóa đơn trước bị trả ⟹ qua; có `seatPurchaseId` ⟹ không xét. - [ ] openapi export, commit.

### Task T2.6: P-14 — cờ `OUTSIDE_TERM` cho thuê bao (M, 2,5 h)

**Files:** `labels/purchase-invoice-labels.policy.ts` (`subscriptionMonthOutsideTerm(input: { month: BusinessDate; startDate; endDate; endExclusive; autoRenew; endsOn }): boolean`), `purchase-invoice.types.ts` (`LinkFacts.outsideTerm`), `subscription-link.service.ts`, `purchase-invoice-plan.service.ts`, `purchase-invoice.dto.ts` (mô tả cờ) — kèm spec.

- [ ] Spec bảng 5 ca SPEC S2.6 + biên; plan service: tháng ngoài ⟹ `flags` có `OUTSIDE_TERM`, `submit` vẫn tạo được (201); hóa đơn `SEAT_PURCHASE` ⟹ không cờ.
- [ ] be-quick-check đủ 7 bước; CI GitHub; `PROGRESS-L2.md`; commit.

---

## L3 — tiền (`feat/invoice-period-money`, 10,5 h)

### Task T3.1: I-1 giá dòng có tháng hiệu lực (M, 5 h)

**Files:** `prisma/models/catalog.prisma`, `prisma/migrations/20261227000200_subscription_line_prices/migration.sql` (SPEC S4.1), `catalog/subscription-line/subscription-line.repo.ts` (+spec: `pricesOfMonth(lineIds, month, tx?): Promise<Map<string, bigint>>`, `recordPriceChange(tx, { lineId, startMonth, oldPrice, month, newPrice })`),
`subscription-line.service.ts` (+spec), facade catalog mà budgets đọc dòng (+spec), `budgets/shared-pool-line/shared-pool-line-facts.service.ts` (+spec).

- [ ] Spec số SPEC S4.1 (200.000 ⟹ 240.000; sửa hai lần trong tháng ⟹ 1 dòng lịch sử; dòng chưa sửa ⟹ giá hiện tại); audit `SUBSCRIPTION_LINE.UPDATED` có `after.effectiveMonth`.
- [ ] Code, migration theo `create-migration`, `pnpm prisma:validate`, jest, commit.

### Task T3.2: I-2 (S, 1,5 h)

**Files:** `pool-expectation/purchase-invoice-pool-expectation.policy.ts` (`billingDayOf(input: { anchor: BusinessDate | null; cycleMonths: number | null; serviceMonth: BusinessDate; startDate: BusinessDate | null }): BusinessDate`) + `.service.ts` (`seatsOfSelectedLines`) — kèm spec.

- [ ] Spec số SPEC S4.2 (12 seat; mốc 1; quý tháng giữa; mốc 31/01 ⟹ 28/02; trước `startDate`). - [ ] commit.

### Task T3.3: I-3 (S, 2,5 h)

**Files:** `budgets/budget-view/budget-table-view.service.ts` (+spec), `budgets/budget/budget.dto.ts` (`spendTimingDifference`, mô tả SPEC S4.3).

- [ ] Đọc và ghi vào `PROGRESS-L3.md` thành phần `totals.spent` và phạm vi phòng của tóm tắt (mục chưa xác minh của SPEC). - [ ] Spec số 3 bộ + null. - [ ] openapi export, commit.

### Task T3.4: Nhắc hóa đơn lần mua seat (S, 1,5 h)

**Files:** `catalog/subscription-line/purchase/seat-purchase.policy.ts` (+spec), `catalog/public/seat-ledger.api.ts`, `licensing/shared-pool/seat-purchase-invoice-due.service.ts` (+spec).

- [ ] Spec SPEC S3 (người ghi ≠ IT phụ trách ⟹ không nhận). - [ ] be-quick-check đủ; CI GitHub; `PROGRESS-L3.md`; commit.

---

## L4 — K1 + PDF (`feat/invoice-period-k1-pdf`, 9 h)

### Task T4.1: K1 1–12 tháng, bỏ K1 năm (M, 3 h)

**Files:** `src/core/term-limit.ts` (+spec), `src/app/messages/requests-need.messages.ts`, `access-request.dto.ts` (mô tả), spec đang assert `maxMonths: 9` (`access-request.policy.spec.ts`, `request-ticket-precheck.service.spec.ts`, các spec khác grep `maxMonths: 9`), `demo-fixture.types.ts` (chú thích),
`catalog/plan/plan.policy.ts` (`assertK1MonthlyOnly(provisioningType, referenceCommitmentMonths)`), `plan.service.ts`, `plan.errors.ts`, `plan.http-errors.ts`, `plan.dto.ts` (mô tả) — kèm spec.

- [ ] Spec `term-limit`: K1 12 ⟹ null, 13 ⟹ `TERM_MONTHS_OUT_OF_RANGE`; K1 năm cũ (`referenceCommitmentMonths 12`) vẫn qua `checkK1AnnualTerm` như cũ.
- [ ] Spec plan: declare K1+12, update K1 thêm 12, update gói có 12 sang K1 ⟹ **assert `PLAN.K1_ANNUAL_NOT_OFFERED`**; K2+12 ⟹ qua.
- [ ] Ghi D-1 (L4) liệt kê từng spec đổi 9 ⟹ 12. - [ ] openapi export, commit.

### Task T4.2: PDF chính sách (M, 6 h)

**Files:** `src/infrastructure/pdf/fonts/NotoSans-Regular.ttf`, `OFL.txt`, `README.md` (chép từ `src/cli/seed/assets/fonts/`, ghi nguồn + giấy phép SIL OFL 1.1), `src/infrastructure/pdf/pdf-font.ts` (`loadNotoSans(): Uint8Array`), `nest-cli.json` (asset `infrastructure/pdf/fonts/*`),
`policies/reading/policy-document-pdf.ts` (+spec, `renderPolicyPdf(detail): Promise<Uint8Array>`), `policy-reading.dto.ts` (`pdf`), `policy-reading.controller.ts` (+spec), audit `POLICY.DOCUMENT_DOWNLOADED` (Q-2 = A) ở `audit-action-catalog-core.types.ts` (thêm cuối), `src/app/messages/policies.messages.ts` (nếu cần).

- [ ] Spec SPEC S5 (`%PDF-`, ≥ 2 trang khi dài, chữ Việt không ném, header, `format=docx` ⟹ **assert `VALIDATION_ERROR`**, chưa xuất bản ⟹ **assert `POLICY.NOT_PUBLISHED`**, audit ghi đủ 3 định dạng).
- [ ] `pnpm build` một lần để kiểm font có trong `dist/infrastructure/pdf/fonts/` (ghi kết quả). - [ ] be-quick-check; CI GitHub; `PROGRESS-L4.md`; commit.

---

## L5 — seed (`feat/invoice-period-seed`, 6,5 h)

### Task T5.1: Lệnh lùi ngày tạo thuê bao (S, 2 h)

**Files:** `catalog/subscription/local-demo/subscription-backdate.repo.ts` (+spec), `catalog/public/local-demo-subscription.api.ts` (+spec, `backdateCreatedAt(tx, { subscriptionId, today, days }): Promise<{ previous: Date; current: Date } | { refused: string }>`), `catalog/catalog.module.ts` (thêm cuối),
`installation/public/demo-accounts.api.ts` (+spec, `backdateSubscription(organizationId, subscriptionId, days, attribution)`, audit `DEMO_DATASET.SUBSCRIPTION_BACKDATED`), `audit-action-catalog-core.types.ts` (thêm cuối, sau L4).

- [ ] Spec: thuê bao không tạo hôm nay ⟹ `{ refused }` và không ghi; `days` ≤ 0 ⟹ ném. - [ ] commit.

### Task T5.2: Bước seed (M, 3 h)

**Files:** `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts` (danh sách SPEC S7), `src/cli/seed/steps/demo-invoice-period.steps.ts` (+spec), `src/cli/seed/demo-run.types.ts` (`backdateSubscription?`, `openInvoiceTasks?` — HĐ-3), `src/cli/seed/seed-run.ts`, `src/cli/seed/seed-steps.ts` (đăng ký sau `demo.purchase-invoices`, thêm cuối).

- [ ] Spec: tháng của kỳ tính đúng cho D0 = 07/12/2026 (kỳ ≈27/11 ⟹ `2026-11`; ≈27/10 ⟹ `2026-10`) và D0 = 31/01/2027 (mốc 20/02 ⟹ kỳ 20/01, 20/12); chế độ `plan` không gọi API ghi; chạy lần hai ⟹ `present` (tìm hóa đơn theo số).
- [ ] Hóa đơn nộp qua API như bước `demo.purchase-invoices` (tệp PDF dựng bằng helper sẵn có của `demo-documents.steps.ts`/`pdf-builders.ts` — chỉ import, không sửa), Finance trả lại bằng `POST /purchase-invoices/:id/return`.
- [ ] Không tạo hồ sơ `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT` (assert bước không gọi route usage). - [ ] commit.

### Task T5.3: Chạy thật + khóa số (S, 1,5 h) — sau L1, L2 merge

**Files:** `test/integration/installation/seed-rerun.integration-spec.ts`.

- [ ] Rebase `origin/dev`; nối `openInvoiceTasks` vào `RequestsInvoiceTaskApi.sweepNow`; thêm số `invoiceTasks` theo trạng thái (AC-7.1); be-quick-check; CI GitHub (gồm seed-rerun); `PROGRESS-L5.md`.

---

## Self-review (đã chạy)

- **Phủ SPEC:** S1 ⟹ T1.1–T1.10; S2 ⟹ T2.1–T2.6; S3 ⟹ T3.4; S4 ⟹ T3.1–T3.3; S5 ⟹ T4.2; S6 ⟹ T4.1; S7 ⟹ T5.1–T5.3; §8 tài liệu ⟹ **không** thuộc lane code (điều phối giao gói Docs sau merge).
- **Chữ ký khớp:** `InvoicePeriodKey`/`InvoicePeriodState`/`UnpaidInvoicePeriod` (SPEC S1.3) dùng y nguyên ở T1.3, T2.1; `sweepNow` (T1.4) = HĐ-3 (T5.2/T5.3); `endsOn`/`invoicedLater` (HĐ-4) ở T2.2/T2.3/T2.6.
- **Không file chung giữa lane** ngoài các file "thêm cuối" đã nêu (HĐ-5, HĐ-6) và `catalog.module.ts` (chỉ L5).
- **Chưa xác minh (mang từ SPEC §11):** thành phần `totals.spent` (T3.3 đọc trước khi code); facade catalog budgets đọc dòng (T3.1); trường `referenceCommitmentMonths` của `findPlanSeatTargets` (T2.4); file seed tool-vendor chạm (rebase L5).
