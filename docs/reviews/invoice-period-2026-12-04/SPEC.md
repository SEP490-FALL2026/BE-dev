# SPEC 1.3 — Hóa đơn từng kỳ: tác vụ nộp hóa đơn (K2 · K1 · K4), sửa cờ kỳ, luật K1, ba sửa tiền, PDF chính sách, seed

> **Skill Preflight (đã đọc đủ `SKILL.md` trong lượt này):** `superpowers:writing-plans` (khung PLAN: file sở hữu, interface giữa task, review focus),
> `agent-skills:spec-driven-development` (mục tiêu, hành vi đúng, contract, ranh giới, AC đo được, câu hỏi mở), `agent-skills:planning-and-task-breakdown`
> (task S/M, phụ thuộc, checkpoint, lane không trùng file), `superpowers:verification-before-completion` (mọi khẳng định code có `file:line`/tên hàm đã đọc;
> chưa đọc ⟹ **chưa xác minh**). Chỉ đọc tĩnh: không sửa code, không chạy test/DB, không commit.
>
> **Lịch sử:** 1.0 (04/12 tối) — bản đầu. **1.1 (04/12 khuya)** — áp `REVIEW-SPEC-PLAN-opus.md` (R-1…R-25; bảng đối chiếu ở cuối `PLAN.md`) và câu Owner ở
> `coordinator-2026-12-04b/DECISIONS.md` mục *SPEC 1.0 hóa đơn kỳ — câu Owner*: Q-1 = A, **Q-2 = B**, Q-3 = sau demo, Q-4 = A, Q-5 = A, **Q-6 = A**, Q-7 = A, Q-8 = A; Owner **giữ** ba điểm
> SPEC tự thêm (2 ô dashboard IT; Finance + Super Admin đọc mọi tác vụ; bị trả lại ⟹ mở lại, không gửi lại thông báo mở); thêm R-20.
>
> **1.3 (04/12 khuya)** — áp review prompt (`REVIEW-SPEC-PLAN-opus.md` mục *Review prompt*, PR-1…PR-8): audit `INVOICE_TASK.CLOSED`/`REOPENED` vào commit HĐ-8, gọi literal (PR-1); giá lịch sử dòng cho phép 0 như bảng dòng (PR-2, S4.1); các PR khác ở PLAN/prompt.
> **1.2 (04/12 khuya)** — áp review lượt 2 (`REVIEW-SPEC-PLAN-opus.md` mục *Lượt 2*, N-1…N-8): K1 `NOT_OWED` chỉ khi Request mất hoặc `lastDay` đọc được < ngày thanh toán (N-3); cửa sổ ngày nghỉ theo tham số (N-4); seed `open` trả `false` là đã có (N-5); chữ thông báo seed (N-6); HĐ-8/N-1, N-2, N-7 ở PLAN; migration tool-vendor đổi sang `20261228*` (N-8, quyết định điều phối).
>
> **Gốc code:** `origin/dev` `a179d5670` (= `origin/main` `86d075778` về code). **Neo theo tên** (hàm, khóa, mục); số dòng chỉ để tham khảo.
>
> **Luật nguồn:** `docs/reviews/coordinator-2026-12-04b/DECISIONS.md` (P-1…P-18, SBF-11a, Verify K1/K2/K4, Đối soát thành viên/K1 1–12, Chính sách, Review tiền, câu Owner SPEC 1.0);
> `FLOWS-WALKTHROUGH.md` (F-1…F-17); `VERIFY-K1-K2-K4.md`; `REVIEW-MONEY-K2-K1-K4.md` (I-1…I-4, M-1); Docs `Requiments/giai-thich-thoi-gian-dung.md`, `Research-AI/vendors/k1-goi-ca-nhan-nam-2026-12-04.md`;
> `QĐ-103l`, `QĐ-103w`, `QĐ-104k`(2), `QĐ-111i`, `QĐ-111x`, `QĐ-114am`, `QĐ-115an`, `QĐ-115p`, `QĐ-116av`, `QĐ-117m`, `QĐ-118d`, `QĐ-118e`, `QĐ-118f`; `SBF-19`, `SBF-20`; BRD `FR-5.1`(1).

| Mục | Giá trị |
| --- | --- |
| Phạm vi | S1–S7. **Không** thêm gì ngoài các quyết định đã dẫn. Sau demo: §9 |
| Nhánh | 7 nhánh (PLAN 1.3): L1a, L1b, L2, L3, L4, L5A, L5B; giao cho 3 chat (A: L2 → L5A → L5B; B: L1a → L1b; C: L3 → L4; merge L3 → L2 → L5A → L1a → L1b → L4 → L5B); L1b tách từ commit HĐ-8 của L1a (T1a.1–T1a.3 + port) — ngoại lệ duy nhất |
| Migration | Mốc theo **thứ tự merge** (R-16): L3 `20261227000100_subscription_line_prices`, L1a `20261227000200_invoice_tasks`; tool-vendor **đổi sang `20261228*`** (N-8, điều phối quyết — luôn sau `20261227000200`). Model mới ở **file riêng** `prisma/models/catalog-line-prices.prisma`, `prisma/models/requests-invoice-tasks.prisma` (tiền lệ `budgets-stock.prisma`) |
| Hạn | Code 05/12, merge + seed 06/12, `seed:reset` sáng 07/12 |
| Câu hỏi | §10 — đã chốt hết Q-1…Q-8; còn Q-9 (seed tháng 1–3) |

---

## 0. Hiện trạng ngắn (đã kiểm)

- **Kỳ không lưu.** Kỳ và cờ *kỳ này chưa có hóa đơn* tính mỗi lần đọc: `PurchaseInvoiceMissingPeriodsQueryService.missing`, lưới `subscriptionPaymentPeriods`/`requestPaymentPeriods`, hạn `invoiceDueDate`
  (`INVOICE_DUE_WORKING_DAYS = 5`); ngày nghỉ chỉ đọc tới **hôm nay** (`getNonWorkingDates(earliest, today)`). Thuê bao lấy từ `SubscriptionRepo.listPaidTerms` (`TERM`, `ACTIVE`, `renewedBy null`), chỉ tính kỳ từ **ngày tạo bản ghi** (`scheduleOf` `recordedAt: row.createdAt`).
- **Tháng đã có hóa đơn** = `PurchaseInvoiceRepo.openServiceMonths` (không lọc hóa đơn lần mua seat, không xét dòng) — F-2, F-3. `invoicedLinesForMonth` thì đã lọc `seatPurchaseId: null`.
- **Không có thông báo/tác vụ** cho kỳ thiếu hóa đơn (F-8).
- **Hủy ở điểm điều chỉnh** chỉ đóng dòng (`RenewalOutcomeService.closeLinesIfCancelled`, `closedOn = endDate ?? adjustment.end − 1`) — F-4. `closeExpiredLines` trên thuê bao không dòng là no-op.
- **Hóa đơn cả kỳ thứ hai** cùng tháng qua được (`validateLineSelection` nhánh rỗng) — P-12. Spec cũ `purchase-invoice-plan.service.spec.ts` ca "F-9 … allows whole-period preview when `wholePeriodInvoiced` has no split lines" khóa hành vi này ⟹ đổi kỳ vọng trong L5.
- **Hóa đơn thuê bao không bao giờ mang cờ `OUTSIDE_TERM`** (`labelOfPurchaseInvoice`) — P-14.
- **Hãng xuất hóa đơn sau** không dùng cho cờ kỳ — F-7.
- **K1:** `K1_TERM_LIMIT_MONTHS = 9`; K1 năm = gói `referenceCommitmentMonths = 12`. `CatalogApi.findPlanSeatTargets` **đã** trả `referenceCommitmentMonths` (`catalog/public/catalog.types.ts`; khác hàm cùng tên ở `CatalogPricingApi`). Harness tích hợp `test/support/request-ticket-harness.ts` tạo gói K1 năm qua `POST /plans` (dùng bởi 18 spec tích hợp).
- **Nhắc hóa đơn lần mua seat** gửi người ghi + IT phụ trách thuê bao (`overduePurchaseInvoiceRecipients`), chỉ IT phụ trách nộp được.
- **Tiền:** I-1 `SharedPoolLineFactsService.evaluateSingleLine` dùng giá dòng hiện tại cho mọi tháng; service đã tiêm `SeatLedgerApi`. I-2 `seatsOfSelectedLines` `billingDay = serviceMonth`. Sổ seat: `computeSeatsOnDays` trả `fallbackQuantity` (= `purchasedQuantity` của kỳ) cho ngày trước `ledgerOpenedOn`, và cộng **mọi thay đổi có hiệu lực ≤ ngày đọc kể cả ngày tương lai** (`ofLinesUpTo(until)`). I-3 `totals` của tóm tắt là **map theo tiền tệ**.
- **Chính sách:** `GET /policies/{code}/document` nhận `format` = `markdown` (mặc định) | `html`; `POLICY.DOCUMENT_DOWNLOADED` chỉ là chữ trong mô tả 200 (kiểu mã message thành công), **không** có audit.
- **Seed:** đồ thị lệnh seed là `SeedCliModule` (chỉ Database, Organization, Audit, Finance, IdentityAccessFacade + các `*LocalSeedFacadeModule`); gate `module-graph.gate-spec.ts` cấm controller và `NotificationsModule` trong đồ thị này.
  Tiền lệ mở việc từ seed: `LocalDemoStockIdleTaskApi` (`BudgetsLocalSeedFacadeModule`, chỉ `DatabaseModule`, ghi repo, **không thông báo**). Mọi 10 thuê bao seed đều có hóa đơn W8/W9 nêu **tháng của D0** (Slack `W8-INV-07`, ChatGPT `W8-INV-08` bị trả); R39 có `W8-INV-09`.
- **Mẫu tác vụ cùng dáng:** `stock_idle_tasks` + `StockIdleTaskOpeningService`; job theo `PurchaseInvoiceConfirmOverdueJob`; controller của `requests` đăng ký ở `requests-http.module.ts`.
- **Ghi lại (giữ code, gỡ sau demo):** `SBF-11a` kết luận `OUT_OF_PROCESS_SUSPECTED` chuyển sang `SBF-08` (`invoice-discrepancy-closure.policy.ts` `isReferred`, `invoice-discrepancy-closure.service.ts` `referrals.emit`).

---

## S1. Tác vụ nộp hóa đơn — một cơ chế, ba nguồn

### S1.1 Hành vi đúng

| # | Luật | Căn cứ |
| --- | --- | --- |
| T-1 | Ba nguồn: **(a)** mỗi kỳ thanh toán của thuê bao **K2** (tháng/quý/năm); **(b)** mỗi kỳ tháng của Request **K1** đã cấp xong còn giữ seat (Request nhóm: **một** tác vụ mỗi Request mỗi tháng — Q-8); **(c)** mỗi **lô K4** (một lần). Thuê bao K5/K3 có kỳ: giữ cờ, **không** tác vụ | P-1; Verify; Q-8 |
| T-2 | Mở **đúng ngày thanh toán** (K2/K1) hoặc **ngày mua lô** (K4) khi kỳ đó `UNPAID` (S2.1). Hạn = ngày làm việc thứ 5 (ngày thanh toán/ngày mua là ngày 1 nếu là ngày làm việc) — hằng số `INVOICE_DUE_WORKING_DAYS`. Ngày nghỉ đọc **đủ tới sau hạn** (R-6): cửa sổ `getNonWorkingDates(ngày thanh toán sớm nhất, addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40))` | P-2, P-16, `QĐ-103l`, `QĐ-104k`(2) |
| T-3 | *Hãng xuất hóa đơn sau*: tháng/quý ⟹ ngày LV thứ 5 tính từ **ngày thanh toán kỳ kế**; năm ⟹ ngày thanh toán + `SEAT_PURCHASE_LATE_INVOICE_DAYS` ngày lịch (tham số có sẵn, mặc định 95). Cùng hạn cho cờ | P-8, Q-4, `QĐ-117m`, `QĐ-115p` |
| T-4 | Người nhận **tính lúc đọc, không lưu**: K2 = IT phụ trách thuê bao **hiện tại**; K1 = IT đang làm cho **phòng của Request**: IT phụ trách phòng nếu dùng được, không thì người làm thay tạm (`QĐ-118e`) (R-17); K4 lô `STOCK` = IT phụ trách lô; lô `REQUEST` = IT đang làm cho phòng của Request (Q-7). Đổi người phụ trách ⟹ tác vụ đi theo | P-4, `QĐ-118d`, `QĐ-118f` |
| T-5 | Không có người nhận dùng được ⟹ tác vụ **vẫn mở**, báo **Super Admin** (eventKey theo tác vụ) | P-4 |
| T-6 | **Đóng `INVOICED`** khi kỳ `COVERED` (S2.1 — hóa đơn **đã nộp**, đúng đối tượng, tháng thuộc kỳ; lần mua seat không tính; nhiều dòng ⟹ đủ mọi dòng còn sống). Bị trả lại ⟹ **mở lại**, hạn giữ nguyên | P-3 |
| T-7 | **Đóng `ENDED`** khi kỳ `NOT_OWED` (S2.1): thuê bao kết thúc trước ngày thanh toán (S2.2), quyền K1 có ngày cuối **đọc được** trước ngày thanh toán (seat đã thu hồi sau ngày thanh toán ⟹ kỳ vẫn phải trả, N-3), **khóa kỳ thuê bao không còn trên lưới hiện hành** (IT sửa ngày/chu kỳ, thuê bao không tự gia hạn đã qua ngày kết thúc), đối tượng không còn (R-7). Kỳ đã tới ngày thanh toán của thuê bao còn chạy và còn trên lưới **giữ** tác vụ | P-5, P-9 |
| T-8 | **Không** đóng tay, không route ghi | P-9 |
| T-9 | Bật lần đầu: lượt quét đầu tạo tác vụ cho mọi kỳ K2/K1 đang `UNPAID` (gồm kỳ đang bị cờ) + mọi lô K4 mua trong 12 tháng gần nhất chưa có hóa đơn | P-6, Q-1 |
| T-10 | Thông báo: mỗi lượt quét gửi `INVOICE_TASK_OPENED` cho **người nhận hiện tại** của mọi tác vụ `OPEN` chưa quá hạn và `INVOICE_TASK_OVERDUE` cho người nhận hiện tại của mọi tác vụ `OPEN` quá hạn; khử trùng theo **người nhận + eventKey** (`notifyInApp`) ⟹ mỗi người nhận nhận mỗi loại **một lần** mỗi tác vụ; IT mới (đổi phụ trách) được báo (R-17). Bị trả lại ⟹ **không** gửi lại cho người đã nhận (Owner giữ) | P-7 |
| T-11 | Cờ *kỳ này chưa có hóa đơn* và ô dashboard `missingInvoicePeriods` **giữ**; **thêm** 2 ô `invoiceTasksOpen`, `invoiceTasksOverdue` (Owner giữ) | quyết định 04/12; R-19 |

### S1.2 Dữ liệu (L1a, migration `20261227000200_invoice_tasks`, model `InvoiceTask` ở `prisma/models/requests-invoice-tasks.prisma`)

```sql
CREATE TABLE "invoice_tasks" (
  "id" UUID NOT NULL, "organization_id" UUID NOT NULL,
  "subject_kind" TEXT NOT NULL,          -- 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT'
  "subject_id" UUID NOT NULL,
  "payment_date" DATE NOT NULL,           -- ngày thanh toán (K2/K1) hoặc ngày mua lô (K4): khóa của kỳ
  "due_on" DATE NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'OPEN',   -- 'OPEN' | 'DONE'
  "closed_reason" TEXT,                   -- 'INVOICED' | 'ENDED'
  "closed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "invoice_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoice_tasks_subject_kind_check" CHECK ("subject_kind" IN ('SUBSCRIPTION','REQUEST','LICENSE_LOT')),
  CONSTRAINT "invoice_tasks_state_check" CHECK ("state" IN ('OPEN','DONE')),
  CONSTRAINT "invoice_tasks_closed_reason_check" CHECK ("closed_reason" IN ('INVOICED','ENDED')),
  CONSTRAINT "invoice_tasks_closed_check" CHECK (num_nonnulls("closed_reason","closed_at") = CASE WHEN "state"='DONE' THEN 2 ELSE 0 END)
);
CREATE UNIQUE INDEX "invoice_tasks_subject_payment_key" ON "invoice_tasks" ("subject_kind","subject_id","payment_date");
CREATE INDEX "invoice_tasks_state_due_on_idx" ON "invoice_tasks" ("state","due_on");
```

Không lưu người nhận, tháng dịch vụ, tên gói. Không FK sang bảng module khác. Không `GRANT`. `PRISMA_MODEL_OWNER` thêm `InvoiceTask: 'requests'` (R-3).

### S1.3 Hợp đồng nguồn kỳ (L2 cấp, L1a dùng) — **HĐ-1**

Thêm vào `PurchaseInvoiceMissingPeriodsQueryService` (không thêm provider):

```ts
export type InvoicePeriodKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
export interface InvoicePeriodKey { kind: InvoicePeriodKind; subjectId: string; paymentDate: BusinessDate }
export type InvoicePeriodState = 'COVERED' | 'UNPAID' | 'NOT_OWED';
export interface UnpaidInvoicePeriod extends InvoicePeriodKey {
  kind: 'SUBSCRIPTION' | 'REQUEST'; planId: string; departmentId: string | null;
  serviceMonth: BusinessDate; months: number; dueDate: BusinessDate; // dueDate đã áp T-2 (cửa sổ ngày nghỉ đủ) và T-3
}
/** Mọi kỳ K2/K1 (mọi phạm vi) có ngày thanh toán ≤ hôm nay và `UNPAID`, quá hạn hay chưa. */
unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]>;
/** Trạng thái từng kỳ theo S2.1 (kể cả thuê bao đã bị kỳ sau nối tiếp, lô K4). Khóa map: `${kind}:${subjectId}:${paymentDate}`. */
periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>>;
```

`missing()` (cờ) = `unpaidPeriods()` lọc theo phạm vi người đọc và `today > dueDate` — một nguồn luật cho cờ và tác vụ. Lô K4 cho L1a đọc qua `LicenseLotApi.listLotsPurchasedSince` (L2 thêm, S1.4).

### S1.4 Dịch vụ (capability mới `src/modules/requests/invoice-task/`)

| File | Lane | Vai trò |
| --- | --- | --- |
| `invoice-task.repo.ts`, `invoice-task.types.ts` | L1a | `insertIfNone` (`ON CONFLICT DO NOTHING` ⟹ id hoặc null), `markDone(tx, id, reason, at)` (chỉ khi `OPEN`), `reopen(tx, id)` (chỉ khi `DONE INVOICED`), `listOfSubjects`, `listToReconcile(since)`, `page`, `countsForSubjects` |
| `invoice-task.policy.ts` | L1a | `nextState(task, state)` ⟹ `KEEP \| CLOSE_INVOICED \| CLOSE_ENDED \| REOPEN`; `isOverdue(dueOn, today)` = `today > dueOn` |
| `invoice-task-recipient.service.ts` | L1a | `recipientsOf(tasks, tx?) → Map<taskId, employeeId \| null>` theo T-4; `subjectsOf(employeeId)` (thuê bao mình phụ trách, phòng mình đang làm, lô mình phụ trách + lô `REQUEST` của phòng mình) cho route đọc |
| `invoice-period-source.port.ts` (+ `.adapter.ts` sau L2 merge) | L1a | port HĐ-1 |
| `invoice-task-sweep.service.ts` | L1a | `sweep(now?) → { opened, closed, reopened, told }`: (1) mở từ `unpaidPeriods()` (K2 lọc qua `findPlanSeatTargets`, K1) + lô từ `listLotsPurchasedSince(addMonths(today, −12))` có `periodStates` = `UNPAID`; **trong transaction mở gọi lại `periodStates([key], tx)` rồi mới `insertIfNone`** (R-18); (2) `periodStates` cho `listToReconcile(addMonths(today, −13))` ⟹ đóng/mở lại; (3) thông báo T-10, T-5. Mỗi tác vụ một transaction; lỗi một tác vụ không chặn tác vụ khác (`describeForOperator`) |
| `invoice-task.job.ts` | L1a | mẫu `PurchaseInvoiceConfirmOverdueJob`: lượt đầu sau 5 phút, mỗi 60 phút; đăng ký ở `requests.module.ts` |
| `invoice-task-reconcile.service.ts` | L1b | `afterInvoiceChanged(tx: DbTx, row: PurchaseInvoiceRow, actor: AuthenticatedPrincipal): Promise<void>` (R-23) — gọi trong `PurchaseInvoiceSubmissionService.keep` (sau `tellFinance`) và `PurchaseInvoiceConfirmationService.giveBack` (sau `markReturned`); đánh giá lại tác vụ của đối tượng hóa đơn (thuê bao; Request; lô của hóa đơn `LICENSE_LOT`; lô `REQUEST` của Request qua `LicenseLotApi.findLotOfRequest`); audit actor = người gọi |
| `invoice-task-query.service.ts`, `invoice-task.controller.ts`, `.dto.ts`, `.errors.ts`, `.http-errors.ts`, `.mapper.ts` | L1b | route đọc S1.5; controller đăng ký ở **`requests-http.module.ts`** (R-4) |
| `public/local-demo-invoice-task.api.ts` | L1b | `LocalDemoInvoiceTaskApi.open(organizationId, { subjectKind, subjectId, paymentDate, dueOn }): Promise<boolean>` — chỉ `InvoiceTaskRepo.insertIfNone`, **không** thông báo, không audit (tiền lệ `LocalDemoStockIdleTaskApi`); khai **chỉ** ở `RequestsLocalSeedFacadeModule` (R-1) |
| `public/requests-dashboard.api.ts` | L1b | `invoiceTaskCounts(employeeId) → { open, overdue }` |

Lô K4 (L2 thêm vào `catalog/public/license-lot.api.ts` + `catalog/license-lot/license-lot.repo.ts`): `listLotsPurchasedSince(since: BusinessDate, tx?) → { id, planId, purpose, requestId, responsibleItAdminEmployeeId, purchasedOn }[]`.

### S1.5 Route (L1b)

| Route | Vai trò | Hành vi |
| --- | --- | --- |
| `GET /v1/invoice-tasks` (`invoiceTaskList`) | `IT_ADMIN`, `FINANCE`, `SUPER_ADMIN` | IT: tác vụ mình là người nhận (T-4); Finance, Super Admin: tất cả, chỉ đọc (Owner giữ). Lọc `state`, `overdue` (`true`/`false`), `source` (`SUBSCRIPTION`/`REQUEST`/`LICENSE_LOT`), `page`, `pageSize ≤ 100`. Sắp `OPEN` trước, `dueOn` tăng, `id` |
| `GET /v1/invoice-tasks/{id}` (`invoiceTaskGet`) | như trên | một tác vụ; không thấy ⟹ 404 |

Phần tử: `id`, `source`, `subject { kind, id, planId, planName, applicationName, logoUrl }`, `paymentDate`, `servicePeriodMonth` (`YYYY-MM`), `dueOn`, `overdue`, `state`, `closedReason`, `closedAt`,
`assignee { employeeId, fullName } | null`, `submitHint { link, servicePeriodMonth }` (đúng hình `link` của `POST /purchase-invoices`). Message `INVOICE_TASK.LISTED` / `INVOICE_TASK.FETCHED`.
Lỗi: `INVOICE_TASK.NOT_FOUND` (404), `VALIDATION_ERROR` (422), `AUTHORIZATION.FORBIDDEN` (403). Ví dụ OpenAPI ở `test/support/openapi-example-messages-invoice-task.ts`, `openapi-example-route-codes-invoice-task.ts` (mới) + 2 dòng `openapi-example-manifest-redesign.ts` (R-3).

### S1.6 Thông báo, audit, dashboard

- **L1a** — mã thông báo mới (thêm **cuối** `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `notification-texts-subscription.types.ts`):
  `INVOICE_TASK_OPENED` (`taskId, subjectKind, subjectId, paymentDate, dueOn`; eventKey `invoiceTaskOpened:<id>`), `INVOICE_TASK_OVERDUE` (cùng params; `invoiceTaskOverdue:<id>`),
  `INVOICE_TASK_UNASSIGNED` → Super Admin (`taskId, subjectKind, subjectId, dueOn`; `invoiceTaskUnassigned:<id>`). Đích `invoiceTaskGet { id: taskId }`.
  Audit (cuối `audit-action-catalog-requests.types.ts`): `INVOICE_TASK.CLOSED` (after `closedReason`, `purchaseInvoiceId?`), `INVOICE_TASK.REOPENED` (after `purchaseInvoiceId`) — thêm ở **commit HĐ-8** (writer: reconcile của L1b + sweep); `INVOICE_TASK.OPENED` thêm ở T1a.4 (writer: sweep); `resourceType` `INVOICE_TASK`; actor `SYSTEM` ở lượt quét. Mọi chỗ ghi dùng **chuỗi action literal**, không helper `action: string` (gate danh mục audit — PR-1).
- **L1b** — dashboard IT: `invoiceTasksOpen`, `invoiceTasksOverdue` (người nhận = người gọi), dẫn `invoiceTaskList`; `missingInvoicePeriods` giữ.

### S1.7 Test bắt buộc

- L1a `invoice-task.policy.spec.ts`: bảng `nextState` 5 ca; `isOverdue` biên (`dueOn` ⟹ false, `dueOn + 1` ⟹ true).
- L1a `invoice-task-sweep.service.spec.ts`: (i) chạy hai lần không trùng tác vụ/thông báo; (ii) `UNPAID` ⟹ mở + `OPENED` đúng người; (iii) không người nhận ⟹ `UNASSIGNED` Super Admin, vẫn `OPEN`; (iv) `COVERED` ⟹ `DONE INVOICED`;
  (v) `DONE INVOICED` + `UNPAID` ⟹ `OPEN`, `OPENED` không gửi lại cho cùng người; (vi) `NOT_OWED` (gồm khóa ra khỏi lưới) ⟹ `DONE ENDED`; (vii) quá hạn ⟹ `OVERDUE` một lần mỗi người nhận; (viii) đổi người phụ trách ⟹ người mới nhận `OPENED`/`OVERDUE`;
  (ix) K5 ⟹ không tác vụ; (x) lô K4 ⟹ một tác vụ, `dueOn` = ngày LV thứ 5 từ `purchasedOn`; (xi) kỳ có hóa đơn commit giữa lúc đọc và lúc ghi ⟹ không mở (R-18, fake `periodStates` trả `COVERED` ở lần gọi trong tx); (xii) lỗi một tác vụ không chặn tác vụ sau.
- L1a `invoice-task-recipient.service.spec.ts`: 4 nguồn × (dùng được / không dùng được / làm thay tạm); K1 phụ trách dùng được thắng người làm thay.
- L1b `invoice-task-reconcile.service.spec.ts`: nộp cả kỳ ⟹ `DONE INVOICED` cùng `tx` + audit `CLOSED` có `purchaseInvoiceId`; trả lại ⟹ `OPEN` + audit `REOPENED`; `SEAT_PURCHASE` ⟹ không đổi; hóa đơn `REQUEST` của lô `REQUEST` ⟹ đánh giá tác vụ lô.
- L1b controller/query: IT khác `GET /:id` ⟹ **assert `INVOICE_TASK.NOT_FOUND`**; Finance thấy tất cả; `pageSize: 101` ⟹ `VALIDATION_ERROR`; `overdue=true` chỉ `OPEN` quá hạn.
- L1b `purchase-invoice-submission.service.spec.ts`, `purchase-invoice-confirmation.service.spec.ts`: gọi `afterInvoiceChanged(tx, row, actor)` đúng một lần; lỗi ném ra làm hỏng transaction.
- L1b `local-demo-invoice-task.api.spec.ts`: lần hai cùng khóa ⟹ `false`.

### S1.8 Tiêu chí nghiệm thu

| AC | Đo |
| --- | --- |
| AC-1.1 | Thuê bao K2 tháng có ngày thanh toán = hôm nay, chưa hóa đơn ⟹ sau một lượt quét: đúng 1 dòng `OPEN`, `due_on` = ngày LV thứ 5 (tính cả ngày nghỉ sau hôm nay), 1 `INVOICE_TASK_OPENED` cho IT phụ trách; lượt 2 không đổi |
| AC-1.2 | `POST /purchase-invoices` cả kỳ đúng tháng ⟹ cùng request: tác vụ `DONE INVOICED`; `POST /:id/return` ⟹ `OPEN` |
| AC-1.3 | Hóa đơn `SEAT_PURCHASE` cùng tháng ⟹ tác vụ vẫn `OPEN` |
| AC-1.4 | Thuê bao 2 dòng sống, hóa đơn chọn 1 dòng ⟹ `OPEN`; dòng còn lại ⟹ `DONE` |
| AC-1.5 | Figma-kiểu (tháng) kỳ ngày D ⟹ `due_on` = ngày LV thứ 5 từ D + 1 tháng |
| AC-1.6 | Request K1 3 tháng cấp ngày G ⟹ tác vụ kỳ G mở ngày G, người nhận = IT phụ trách phòng |
| AC-1.7 | Lô K4 mới không hóa đơn ⟹ 1 tác vụ; nộp hóa đơn gắn lô ⟹ `DONE INVOICED` |
| AC-1.8 | Super Admin đổi IT phụ trách thuê bao ⟹ `GET /invoice-tasks` của người mới thấy tác vụ, người cũ không; người mới nhận `OPENED` ở lượt quét sau |
| AC-1.9 | IT sửa `renewalDate` làm khóa cũ ra khỏi lưới ⟹ lượt quét sau tác vụ cũ `DONE ENDED`, kỳ mới có tác vụ mới |
| AC-1.10 | OpenAPI chỉ có 2 `GET` dưới `/invoice-tasks` |

---

## S2. Sửa cờ kỳ (L2)

### S2.1 Kỳ "có hóa đơn tính được" — một luật cho cờ và tác vụ

- **`COVERED` — thuê bao:** có hóa đơn **không bị trả**, link `SUBSCRIPTION` đúng thuê bao, **`seatPurchaseId` null** (F-2), tháng nêu thuộc các tháng kỳ phủ (`coveredMonthsOf`), **và** (a) có hóa đơn không chọn dòng, **hoặc** (b) hợp `subscriptionLineIds` chứa **mọi dòng còn sống của kỳ** (F-3).
  *Dòng còn sống của kỳ* = dòng của thuê bao, không `REMOVED`, (`ledgerOpenedOn` null hoặc ≤ ngày thanh toán) và (`closedOn` null hoặc ≥ ngày thanh toán). Thuê bao không dòng ⟹ chỉ cần một hóa đơn kỳ.
- **`COVERED` — Request K1:** như hôm nay. **Lô K4:** hóa đơn không bị trả có `licenseLotId` = lô, hoặc (lô `REQUEST`) hóa đơn link `REQUEST` có `requestId` = `requestId` của lô.
- **`NOT_OWED`** (R-7): thuê bao không còn / Request không còn / lô không còn; thuê bao: `paymentDate` không thuộc lưới hiện hành (`subscriptionPaymentPeriods` với `notBefore = startDate`, `until = paymentDate`), `paymentDate < startDate`, `≥ stopsAt` (không tự gia hạn), hoặc `> endsOn` (S2.2);
  Request K1 (N-3): **chỉ** khi Request không còn, hoặc `lastDay` **đọc được** (seat còn giữ — `lastDayOfSeats`) và `< paymentDate`. Seat đã thu hồi/không còn giữ ⟹ không đọc được `lastDay` ⟹ **không** `NOT_OWED`, chỉ xét `COVERED`/`UNPAID` (kỳ đã tới ngày thanh toán vẫn phải trả; ca R54 nguồn đổi gói). **`UNPAID`** còn lại.
- Repo (L2, file mới `purchase-invoice-coverage.repo.ts` — R-9): tháng + dòng của hóa đơn kỳ thuê bao không bị trả (bỏ `seatPurchaseId`), hóa đơn của lô/Request lô. `openServiceMonths` giữ chữ ký, bỏ hóa đơn lần mua seat.
- Hạn (T-2/T-3) và ngày nghỉ (R-6) tính trong `unpaidPeriods()`; `missing()` dùng đúng các `dueDate` đó.

### S2.2 F-4 — thuê bao đã kết thúc không sinh kỳ sau

`PaymentScheduleFacts` thêm `endsOn: BusinessDate | null` = thuê bao **có ≥ 1 dòng** và **mọi dòng** đóng (`closedOn` khác null) ⟹ `max(closedOn)`; còn lại null. Đọc ở file mới `catalog/subscription/subscription-paid-term.repo.ts` (R-9; `listPaidTerms` chuyển sang đó hoặc gọi sang).
`subscriptionPaymentPeriods` dừng khi `paymentDate > endsOn`. Không sửa `licensing/subscription-renewal/*`.
**Giới hạn (R-21, D-1):** thuê bao **không dòng** (K5/K3/header) hủy vẫn sinh kỳ (cờ) — không có tác vụ vì T-1 chỉ K2; ngày đóng dòng khi hủy giữ như code (`endDate ?? adjustment.end − 1`). Sau demo.

### S2.3 F-7 — hạn theo kỳ kế

`PaymentScheduleFacts.invoicedLater: boolean`; `dueDate` theo T-3 cho cả cờ và tác vụ.

### S2.4 K1 năm cũ không lọt vào kỳ tháng

`runningGrants` loại gói có `referenceCommitmentMonths = 12` (trường đã có trong `CatalogApi.findPlanSeatTargets` — R-13); test cả `K1_TERM_LIMIT_MONTHS` 9 và 12 (HĐ-7).

### S2.5 Lô K4 cho tác vụ

`LicenseLotApi.listLotsPurchasedSince` (S1.4).

### S2.6 Test và AC (S2)

- `purchase-invoice-missing-periods.policy.spec.ts`: `endsOn`; T-3 tháng (mốc 27/11 ⟹ từ 27/12; mốc 31/01 ⟹ từ 28/02), quý, năm (fake 95); ngày nghỉ **sau hôm nay** đẩy `dueDate` (R-6); bảng `COVERED/UNPAID/NOT_OWED` gồm lần mua seat, 2 dòng (1 ⟹ `UNPAID`, 2 ⟹ `COVERED`), dòng đóng trước/mở sau ngày thanh toán, lô `STOCK`, lô `REQUEST`, khóa ra khỏi lưới, `≥ stopsAt`.
- `purchase-invoice-missing-periods-query.service.spec.ts`: giữ mọi ca cũ (fixture thêm `endsOn: null`, `invoicedLater: false`); `missing()` = `unpaidPeriods()` lọc phạm vi + quá hạn; K1 gói 12 ⟹ không kỳ.
- `subscription-paid-term.repo.spec.ts`/`subscription-period.service.spec.ts`: `endsOn` 3 ca. `license-lot.repo.spec.ts`: biên `since`.

| AC | Đo |
| --- | --- |
| AC-2.1 | Hủy ở điểm điều chỉnh (*đúng quyết định*) ⟹ `GET /purchase-invoices/missing-periods` không còn kỳ sau ngày đóng dòng |
| AC-2.2 | Hóa đơn `SEAT_PURCHASE` tháng X không làm mất kỳ tháng X khỏi danh sách cờ |
| AC-2.3 | Figma-kiểu kỳ D: không bị cờ trước ngày LV thứ 5 từ D + 1 tháng |

---

## S3. Luật nộp hóa đơn (L5 phần A — P-12, P-14) và nhắc lần mua seat (L3)

### S3.1 P-12 — chặn hóa đơn cả kỳ thứ hai cùng tháng

`validateLineSelection`: `subscriptionLineIds` rỗng **và** `invoiced.wholePeriodInvoiced` ⟹ `PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: [] })` (422, đúng `SPEC-B3` N7) — áp cho preview, submit, resubmit.
Đổi kỳ vọng spec cũ "F-9 … allows whole-period preview …" (`purchase-invoice-plan.service.spec.ts`) thành từ chối (đổi luật có chủ đích, D-n). `LINE_ALREADY_INVOICED` đã có trong `openapi-example-route-codes-purchase-invoice.ts`.
Test: **assert `reason: 'LINE_ALREADY_INVOICED'`, `details.lineIds = []`**; hóa đơn trước bị trả ⟹ qua; có `seatPurchaseId` ⟹ không xét. **AC-3.1:** hóa đơn cả kỳ thứ hai ⟹ 422 `PURCHASE_INVOICE.LINE_ALREADY_INVOICED`.

### S3.2 P-14 — cờ `OUTSIDE_TERM` cho hóa đơn thuê bao (không chặn)

Tháng `M` (ngày 1) ngoài thời hạn của bản ghi được chọn khi: `M < tháng(startDate)`; hoặc `endExclusive ≠ null` và `M ≥ tháng(endExclusive)`; hoặc `autoRenew = false`, `endDate ≠ null`, `M > tháng(endDate)`. Hóa đơn lần mua seat: không xét.
**D-2:** không xét `endsOn` (thuê bao hủy bằng đóng dòng) — tránh phụ thuộc L2; sau demo.
Thiết kế: hàm thuần `subscriptionMonthOutsideTerm(input: { month; startDate; endDate; endExclusive; autoRenew }): boolean` ở `labels/purchase-invoice-labels.policy.ts`; `LinkFacts.outsideTerm` (`purchase-invoice.types.ts`) tính ở `PurchaseInvoiceSubscriptionLinkService.factsOf` (dữ kiện có sẵn trong `SubscriptionPurchaseFacts`);
`PurchaseInvoicePlanService.read` gộp `period.outsideTerm || facts.outsideTerm` (nếu file vượt 500 dòng code, tách phần đọc cờ sang file mới `purchase-invoice-flags.service.ts` — R-9). Mô tả cờ trong `purchase-invoice.dto.ts`.
Test: bảng biên 5 ca; plan service: tháng ngoài ⟹ `flags` có `OUTSIDE_TERM` và vẫn 201. **AC-3.2:** hóa đơn thuê bao tháng trước `startDate` ⟹ 201, `flags` chứa `OUTSIDE_TERM`.

### S3.3 Nhắc hóa đơn lần mua seat chỉ IT phụ trách thuê bao (L3)

`overduePurchaseInvoiceRecipients` bỏ `recorder`/`recorderUsable` ⟹ IT phụ trách thuê bao nếu dùng được, không thì Super Admin; `SeatPurchaseInvoiceDueService.remindOverdue` bỏ người ghi khỏi `candidateEmployees`; eventKey giữ.
Test: 3 ca + người ghi ≠ IT ⟹ không có trong danh sách. **AC-3.3:** lần mua quá hạn do IT phòng ghi ⟹ đúng 1 thông báo, gửi IT phụ trách thuê bao.

---

## S4. Ba sửa tiền (L3)

### S4.1 I-1 — giá dòng có tháng hiệu lực

- **Hành vi:** sửa giá dòng ⟹ giá mới áp từ **tháng đang mở** (cả tháng); các tháng trước giữ giá cũ cho *Chi phí seat Trống*. Seat-tháng phòng **như cũ** (Q-3: tính lại tháng cũ khi đóng quý vẫn dùng giá hiện tại — sau demo, §9).
- **Dữ liệu** (migration `20261227000100_subscription_line_prices`, model `SubscriptionLinePrice` ở `prisma/models/catalog-line-prices.prisma`, **không** relation/FK để không phải sửa `catalog.prisma`):
  `subscription_line_prices(id UUID PK, line_id UUID NOT NULL, effective_month DATE NOT NULL CHECK (EXTRACT(DAY FROM effective_month) = 1), monthly_unit_price_minor BIGINT NOT NULL CHECK (monthly_unit_price_minor >= 0), created_at TIMESTAMPTZ(3) NOT NULL)`, unique `(line_id, effective_month)`. Không backfill. `PRISMA_MODEL_OWNER` thêm `SubscriptionLinePrice: 'catalog'`.
- **Ghi:** `SubscriptionLineService.updateLineIn` khi giá đổi: dòng chưa có lịch sử ⟹ chèn `(tháng(ledgerOpenedOn ?? createdAt), giá cũ)`; upsert `(tháng hôm nay, giá mới)`. Audit `SUBSCRIPTION_LINE.UPDATED` thêm `after.effectiveMonth`. Cột giá trên dòng vẫn = giá hiện tại.
- **Đọc** (R-12): `SeatLedgerApi.pricesOfMonth(lineIds, month, tx?) → Map<lineId, bigint>` (giá có `effective_month` lớn nhất ≤ tháng; không lịch sử ⟹ giá hiện tại); `SharedPoolLineFactsService` nạp giá theo tháng trước rồi truyền vào `PeriodCostInput`; hàm thuần chọn giá ở file mới `shared-pool-line/line-month-price.ts` (R-9).
- **Test số:** dòng 100.000đ, 2 seat Trống tháng 11 và 12; sửa 120.000đ ngày 05/12 ⟹ tháng 11 = 200.000đ, tháng 12 = 240.000đ; sửa lần hai trong tháng 12 ⟹ 1 dòng lịch sử tháng 12; giá 0 được ghi lịch sử như mọi giá (seat Trống tháng đó = 0đ) — khớp `subscription_lines_price_check >= 0`; giá âm giữ hành vi hiện có, không thêm test mã lỗi mới (PR-2).
- **AC-4.1:** sau khi sửa giá, `yearFigures(Y).idleCostMinor` các tháng đã hết trước tháng sửa không đổi.

### S4.2 I-2 — số kỳ vọng lấy seat ở ngày thanh toán (Q-6 = A: mọi chu kỳ)

- **Hành vi:** số seat của hóa đơn kỳ đọc ở **ngày thanh toán của chu kỳ trong tháng dịch vụ** (`QĐ-116av`) **khi ngày đó đã tới (≤ hôm nay)**; ngày thanh toán còn ở tương lai, không có ngày lưới trong tháng, hoặc thiếu dữ kiện ⟹ như cũ (`serviceMonth`, kẹp ≥ `startDate`) (R-8: sổ cộng cả thay đổi tương lai đã ghi, nên không đọc ngày tương lai).
- **Thiết kế:** `billingDayOf({ anchor: renewalDate ?? endDate ?? startDate, cycleMonths, serviceMonth, startDate, today }): BusinessDate` ở `pool-expectation/purchase-invoice-pool-expectation.policy.ts`; `today` đọc trong service; dùng ở `seatsOfSelectedLines`. **D-3:** xem trước và xác nhận ở hai ngày khác nhau quanh ngày thanh toán có thể cho số kỳ vọng khác nhau — chấp nhận.
- **Test số:** mốc 15, 10 seat ngày 01/11, mua 2 ngày 05/11, hôm nay 20/11 ⟹ hóa đơn tháng 11 dùng **12**; cùng ca hôm nay 10/11 ⟹ dùng 10 (như cũ); quý mốc 15/01 hóa đơn tháng 02 ⟹ 01/02; mốc 31/01 hóa đơn tháng 02 ⟹ 28/02.
  **Hồi quy seed (R-8):** fixture đúng hình seed (sổ mở 01/01, mốc = D0+20 / D0+5, không thay đổi sổ) với D0 = 07/12, 15/12, 28/12 ⟹ số kỳ vọng của hóa đơn kiểu W9-INV-11 (Zoom), W9-INV-12 (GitHub), W9-INV-13 (Google Workspace) **bằng** số theo luật cũ.
- **AC-4.2:** ca mua giữa ngày 1 và ngày thanh toán không mở `SBF-11a` giả; AC-4.2b: sau L3 merge, `seed:reset` ⟹ số kỳ vọng/variance của W9-INV-11/12/13 trên màn hóa đơn một chạm như trước (so ảnh chụp số trước/sau).

### S4.3 I-3 — dòng đối chiếu tổng chi công ty

- **Hành vi:** `FR-5.1`(1): tổng các phòng + *Chưa phân bổ Cost Center* + *Chưa phân bổ — kho dùng chung* + **dòng đối chiếu** = tổng chi công ty.
- **Thiết kế:** `BudgetSummaryWire.spendTimingDifference: MoneyView | null` = `companySpent − (totals[cycleCurrency].spent + seatMonthsWithoutCostCenter + sharedPoolLines.total)` (R-15); null khi thiếu số hoặc tóm tắt có hơn một tiền tệ; **được phép âm**. Mô tả OpenAPI nêu nguồn dương (gói trả trước vắt năm) và âm (Finance xác nhận hóa đơn tháng 12 sang năm sau — variance sang năm sau).
  L3 đọc và ghi vào PROGRESS thành phần `spent` và phạm vi phòng của route tóm tắt; tóm tắt lọc theo phòng người gọi ⟹ null.
- **Test số (từng thành phần):** gói năm vắt năm (hóa đơn 12.000.000 năm Y, phòng chịu 7/12 năm Y) ⟹ +5.000.000; Finance xác nhận khác năm ⟹ âm đúng số variance; hai tiền tệ ⟹ null.
- **AC-4.3:** route tóm tắt năm trả `spendTimingDifference` đúng các bộ số trên.

---

## S5. PDF chính sách (L4)

- **Hành vi:** `GET /v1/policies/{code}/document?format=pdf` trả PDF bản đã xuất bản, nội dung như HTML (tiêu đề, mã, phiên bản, ngày hiệu lực, các mục, checklist từng bước); nháp không bao giờ trả; lỗi như `markdown`/`html`.
- **Audit:** **không** ghi (Q-2 = B) cho mọi định dạng; **sửa chữ mô tả 200** bỏ câu `POLICY.DOCUMENT_DOWNLOADED` (R-14).
- **Thiết kế:** `policyDocumentFormatSchema` thêm `pdf`; `renderPolicyPdf(detail): Promise<Uint8Array>` ở `policies/reading/policy-document-pdf.ts` (A4, lề 48pt, chữ 11pt, tiêu đề 18/14pt, ngắt dòng `widthOfTextAtSize`, sang trang, bỏ `**`/`_`/`` ` ``, link `[t](u)` ⟹ `t (u)`, số trang ở chân).
  Font **Noto Sans Regular**, giấy phép **SIL Open Font License 1.1**: chép `NotoSans-Regular.ttf` + `OFL.txt` từ `src/cli/seed/assets/fonts/` sang `src/infrastructure/pdf/fonts/` (kèm `README.md` nguồn), nạp bằng `src/infrastructure/pdf/pdf-font.ts` (`loadNotoSans(): Uint8Array`, đọc một lần); `nest-cli.json` thêm asset `infrastructure/pdf/fonts/*`.
  Header `Content-Type: application/pdf`, tên tệp `<code>-v<n>.pdf`. OpenAPI: `application/pdf` (`format: binary`) trong 200, mô tả `format`.
- **Test:** `%PDF-`; chính sách dài ⟹ `PDFDocument.load(...).getPageCount() ≥ 2`; chữ Việt (`ỹ`, `ữ`) không ném; `format=docx` ⟹ **assert `VALIDATION_ERROR`**; chưa xuất bản ⟹ **assert `POLICY.NOT_PUBLISHED`** (409). Một lần `pnpm build` kiểm font có trong `dist/infrastructure/pdf/fonts/`.
- **AC-5.1:** tải `POL-MF1` dạng PDF mở được, đúng tiếng Việt, đủ mục như HTML (kiểm tay trên dev sau deploy).

---

## S6. Luật K1 (L4)

| # | Hành vi đúng | Thiết kế | Test |
| --- | --- | --- | --- |
| K-1 | **Bỏ K1 năm mới:** khai/sửa gói `K1` có `referenceCommitmentMonths = 12`, hoặc đổi gói đang 12 sang `K1` ⟹ từ chối | `PLAN.K1_ANNUAL_NOT_OFFERED` (422), luật thuần trong `plan.policy.ts`, gọi ở `PlanService` declare/update; mô tả DTO; mã thêm vào `openapi-example-route-codes-catalog.ts` (route `planDeclare`/`planUpdate`) | 3 ca ⟹ **assert `K1_ANNUAL_NOT_OFFERED`**; K2 + 12 ⟹ qua |
| K-2 | **K1 năm cũ chạy tiếp** (Q-5 = A): `isK1Annual`, `checkK1AnnualTerm`, `splitK1AnnualInvoice` không sửa | Harness `test/support/request-ticket-harness.ts` (và `test/support/builders/catalog.builder.ts` nếu cần) tạo gói K1 năm **bằng SQL** như `k1-annual-allocation.integration-spec.ts` (dữ liệu lịch sử) thay vì `POST /plans` (R-2) | 18 spec tích hợp qua harness xanh trên CI |
| K-3 | **K1 tháng 1–12 tháng** mỗi Request và mỗi lần tiếp tục; không *Dùng lâu dài* | `K1_TERM_LIMIT_MONTHS` 9 ⟹ **12**; sửa **mọi** chữ "1 to 9"/"1–9" về K1 (R-10): `core/term-limit.ts` (chú thích), `app/messages/requests-need.messages.ts`, `access-request.errors.ts`, `access-request.dto.ts`, `request-drafts.controller.ts`, `proposals.controller.ts`, `renewal-request.dto.ts`, `renewal-requests.controller.ts`, `access-requests.controller.ts`, `spend-submission.controller.ts`, `assessment-term-fit.service.ts`, `assessment.errors.ts`, `requests/README.md`, `demo-fixture.types.ts` | `term-limit.spec.ts`: 12 ⟹ null, 13 ⟹ `TERM_MONTHS_OUT_OF_RANGE`; đổi `maxMonths: 9` ⟹ 12 ở `access-request.policy.spec.ts`, `request-ticket-precheck.service.spec.ts`, `request-facts.service.spec.ts` và 3 tích hợp `access-request-new-software`, `proposal-case-b`, `request-amount-term` (D-n) |
| K-4 | Nội dung `POL-MF1` (1–9 tháng) | không sửa code; Super Admin sửa qua nháp ⟹ xuất bản (§8) | — |

AC-6.1: `POST /access-requests` K1 `termMonths: 12` ⟹ 201; 13 ⟹ 422 `TERM_MONTHS_OUT_OF_RANGE`, `maxMonths: 12`. AC-6.2: `POST /plans` K1 + 12 ⟹ 422 `PLAN.K1_ANNUAL_NOT_OFFERED`. AC-6.3: mô tả OpenAPI không còn chữ "1 to 9" cho K1 (`grep` `openapi.json`).

---

## S7. Seed (L5 phần B — bước riêng, file riêng)

### S7.1 Hành vi đúng

Sau `seed:reset` (ngày D0) và **lượt quét đầu của API** (≤ 5 phút sau khi API khởi động lại, hoặc ≤ 60 phút nếu không khởi động lại — ghi vào runbook `seed:reset`), có tập tác vụ cố định, không phụ thuộc ngày chạy (R-5), mỗi trạng thái 2–3; không tạo hồ sơ `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT`; seed chạy lại không đổi số.

### S7.2 Đường kỹ thuật (R-1)

- **Lùi ngày tạo thuê bao:** `CatalogLocalSeedFacadeModule` mới (`src/modules/catalog/catalog-local-seed-facade.module.ts`, `imports: [DatabaseModule]`, providers `SubscriptionBackdateRepo` + `LocalDemoSubscriptionApi`), thêm vào `SeedCliModule.imports`.
  `LocalDemoSubscriptionApi.backdateCreatedAt(tx, { subscriptionId, today, days }) → { previous: Date; current: Date } | { refused: 'NOT_FOUND' | 'NOT_CREATED_TODAY' }`; `days ≤ 0` ⟹ ném `RangeError`.
  `DemoAccountsApi.backdateSubscription(organizationId, subscriptionId, days, attribution)` (một transaction, audit `DEMO_DATASET.SUBSCRIPTION_BACKDATED`, actor `OPERATOR`, before/after `createdAt`); `refused` ⟹ ném `DemoSubscriptionNotBackdatableError(subscriptionId, reason)` (tiền lệ `DemoPlacementNotBackdatableError`).
  **Chạy lại** (R-25): `createdAt` đã ≤ D0 − 80 ⟹ bước coi là `present`, không gọi.
- **`open` trả `false`** (lượt quét API đã mở trước — N-5) ⟹ coi là đã có, đi tiếp nộp/trả; không `conflict`.
- **Mở tác vụ từ seed:** `LocalDemoInvoiceTaskApi.open` (L1b, `RequestsLocalSeedFacadeModule`), nối qua `DemoRunInput.invoiceTasks` (mẫu `stockTasks` ở `seed.command.ts`/`seed-run.ts`). Seed **chỉ** mở các tác vụ nó sắp đóng/trả bằng hóa đơn; khóa `paymentDate`/`dueOn` lấy **từ API** `GET /purchase-invoices/missing-periods` (Finance) — đúng nguồn lưới + hạn của lượt quét, không tự tính.
- **Nộp/trả hóa đơn:** qua HTTP như bước `demo.purchase-invoices` (IT phụ trách nộp, Finance `POST /:id/return`) ⟹ đóng/mở lại đi qua `afterInvoiceChanged` thật trong API (audit `CLOSED`/`REOPENED` thật).
- **Gate:** `module-graph.gate-spec.ts` thêm `'CatalogLocalSeedFacadeModule: LocalDemoSubscriptionApi'` vào allowlist, `CatalogLocalSeedFacadeModule` vào danh sách "không mount ở API/worker" và kiểm "seed graph only"; L1b thêm `'RequestsLocalSeedFacadeModule: LocalDemoInvoiceTaskApi'`.
- Thông báo mở/quá hạn do lượt quét API gửi (T-10); Adobe P3, Canva P2 (mở lại, quá hạn) nhận `INVOICE_TASK_OVERDUE` ở lượt quét đầu (không `OPENED` vì đã quá hạn — N-6) — chấp nhận.

### S7.3 Dữ liệu (file `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts`, bước `demo.invoice-period-tasks` ở `src/cli/seed/steps/demo-invoice-period.steps.ts`, đăng ký sau `demo.purchase-invoices`)

1. Lùi `created_at` **80 ngày** cho **Canva, Adobe, Jira** (không đụng M365, ChatGPT, Slack, Zoom, Google Workspace, GitHub, Figma — dùng ở kịch bản khác hoặc có hóa đơn W9 một chạm/`invoicedLater` làm số giòn).
   Ngày gia hạn D0+20 ⟹ kỳ `P1` = D0+20−1 tháng, `P2` = D0+20−2 tháng (≈ D0−41…−38), `P3` = D0+20−3 tháng (≈ D0−72…−69); `P4` (≤ D0−99) trước ngày tạo ⟹ không có.
   `P2`, `P3` **luôn khác tháng D0** (không bị hóa đơn W8 tháng D0 phủ) và **luôn quá hạn**; `P1` có thể cùng tháng D0 (bị W8 phủ) hoặc trong hạn/quá hạn tùy ngày ⟹ **không** khóa số.
2. Finance đọc `GET /purchase-invoices/missing-periods` (mọi trang), lấy `P2`, `P3` của ba thuê bao (link `SUBSCRIPTION`, tháng khác tháng D0, hai kỳ cũ nhất).
3. `LocalDemoInvoiceTaskApi.open` cho **Canva P3, Jira P3, Adobe P3, Canva P2**.
4. IT phụ trách nộp hóa đơn `W9-INV-<APP>-<YYYYMM>` (`servicePeriodMonth` = tháng của kỳ, `issuedOn` = D0, tệp PDF bằng helper sẵn có): Canva P3, Jira P3 (giữ `SUBMITTED`) ⟹ **đã đóng**; Adobe P3, Canva P2 ⟹ Finance trả lại ⟹ **mở lại**.
5. Lượt quét API sau đó mở: Adobe P2, Jira P2 (**quá hạn, chưa từng có hóa đơn**), lô `m365-office-stock` (K4, mua D0−40, **quá hạn**), Request K1 **R51** và **R54** (cấp D0, chưa có hóa đơn, **trong hạn**) và các `P1` (không khóa).

**Tập khóa nghiệm thu (AC-7.1, khóa `subject + paymentDate`):** `DONE INVOICED` = {Canva P3, Jira P3}; `OPEN` từng mở lại (audit `INVOICE_TASK.REOPENED`) = {Adobe P3, Canva P2}; `OPEN` quá hạn chưa hóa đơn = {Adobe P2, Jira P2, lô `m365-office-stock`};
`OPEN` trong hạn = {R51 kỳ D0, R54 kỳ D0}. Seed chạy lại ⟹ tập không đổi. Số hóa đơn thêm: 2 `SUBMITTED` + 2 `RETURNED` ⟹ cập nhật README `shared-demo-v5` (thêm mục cuối) và `seed-rerun.integration-spec.ts`.
**Chưa xác minh:** seat của R51 (ENG6 nghỉ đột ngột, chưa thu hồi) và R54 (nguồn đổi gói R55, tác vụ thu hồi `PLAN_SWITCH` mở) còn giữ ở D0 — T5.4 kiểm bằng `GET /invoice-tasks`; thiếu ⟹ ghi D-n, báo điều phối (không tự thêm Request).
**Giới hạn (Q-9):** thuê bao seed bắt đầu 01/01 của năm D0 (`catalog.steps.ts` `monthlyDates`) ⟹ D0 từ 01/01 tới khoảng 10/04 thì `P3`/`P2` rơi trước `startDate` ⟹ thiếu tác vụ K2; bước ghi kết quả `partial` kèm lý do, không lỗi.

### S7.4 Test

Spec `demo-invoice-period.steps.ts`: chọn `P2`/`P3` từ danh sách giả của API đúng với D0 = 07/12/2026, 15/12/2026, 28/12/2026 (khác tháng D0, hai kỳ cũ nhất); D0 = 15/02/2027 ⟹ `partial`; chế độ `plan` không gọi API ghi; chạy lại ⟹ `present`.
Spec `local-demo-subscription.api`/repo: chưa tạo hôm nay ⟹ `{ refused: 'NOT_CREATED_TODAY' }`, không ghi; `days: 0` ⟹ `RangeError`. Spec `demo-accounts.api`: `refused` ⟹ **assert `DemoSubscriptionNotBackdatableError`**. `module-graph.gate-spec.ts` xanh. `seed-rerun.integration-spec.ts` (CI).

---

## 8. Tài liệu (liệt kê, không sửa trong gói code)

| Tài liệu | Sửa gì |
| --- | --- |
| Docs `Decisions/project-decisions.md` — **QĐ mới `QĐ-121a…`** (Owner 04/12, chưa GVHD) | (a) Tác vụ nộp hóa đơn K2 mỗi kỳ, K1 mỗi tháng (Request nhóm một tác vụ), K4 mỗi lô: mở ngày thanh toán/mua, hạn ngày LV thứ 5 (**hằng số** — hết mâu thuẫn `QĐ-111x`/`QĐ-115an`), *hãng xuất hóa đơn sau* theo kỳ kế / `SEAT_PURCHASE_LATE_INVOICE_DAYS`, người nhận theo `QĐ-118d`/`118f`, chờ + báo Super Admin, đóng khi nộp, mở lại khi bị trả (không báo lại), đóng khi kỳ không còn phải trả, không đóng tay, bật lần đầu tạo cho kỳ đang thiếu + lô 12 tháng; Finance/Super Admin đọc; 2 ô dashboard; **sửa câu "Gói tháng không có tác vụ gia hạn" của `QĐ-111x`**; thay `QĐ-114am`. (b) Bỏ K1 năm mới, K1 năm cũ là lịch sử; K1 1–12 tháng (sửa `QĐ-111i`, `QĐ-116ad`/`QĐ-116al`). (c) Hóa đơn lần mua seat chỉ IT phụ trách thuê bao nộp và nhận nhắc. (d) Kỳ có hóa đơn: bỏ hóa đơn lần mua seat, nhiều dòng đủ dòng; hủy ⟹ không sinh kỳ sau (giới hạn thuê bao không dòng); cờ `OUTSIDE_TERM` cho thuê bao; chặn hóa đơn cả kỳ trùng. (e) I-1 (giá theo tháng; seat-tháng tính lại tháng cũ vẫn giá hiện tại tới sau demo — Q-3), I-2 (seat ở ngày thanh toán đã tới, mọi chu kỳ), I-3 (dòng *Chênh thời điểm*). (f) `SBF-11a` giữ, thuộc PP-3; nhánh `OUT_OF_PROCESS_SUSPECTED` ⟹ `SBF-08` giữ code tới gói deprecation. (g) Tải chính sách không ghi audit (Q-2 = B) |
| BRD | `FR-1.3`(7), `FR-2.8`, `FR-5.8` (K1 năm lịch sử; tác vụ kỳ), `FR-5.1`(1) (dòng đối chiếu), `FR-5.13`(4) + phụ lục bảo vệ **I-4** (thuế/phí K2 ở kho, Finance thấy riêng), `FR-5.8`(2) + **M-1** (credit chỉ trừ vào hóa đơn sau), **Q-3** (giới hạn tính lại seat-tháng sau sửa giá); bảng thông báo (3 mã); thuật ngữ *tác vụ nộp hóa đơn* |
| Danh mục / tài liệu K1 (R-20) | Ghi rõ **JetBrains gói cá nhân không làm K1** (hãng cấm công ty trả tiền) — Docs danh mục + `giai-thich-thoi-gian-dung.md`; seed danh mục do gói seed/tool-vendor quyết, gói này **không** code |
| `SBF-19*` | dòng 65 *Kỳ chưa có hóa đơn* ⟹ tác vụ + thông báo; người nộp hóa đơn lần mua seat; cờ `OUTSIDE_TERM`; chặn hóa đơn cả kỳ trùng |
| `SBF-20*` | hủy ⟹ không sinh kỳ sau; tác vụ nộp hóa đơn mỗi kỳ; lô K4 mới ⟹ tác vụ |
| `SBF-11a` | thuộc PP-3; nhánh `SBF-08` giữ code, bỏ khỏi sơ đồ khi gói *bỏ Shadow IT* sửa |
| `Requiments/giai-thich-thoi-gian-dung.md` | bỏ "Code hôm nay: 1–9" sau khi L4 merge; thêm JetBrains |
| Chính sách `POL-MF1` | mục 5, 6, checklist: K1 1–12 tháng, không gói năm — Super Admin sửa qua nháp ⟹ xuất bản |
| Runbook `seed:reset` | sau reset khởi động lại API (lượt quét đầu sau 5 phút) trước khi kiểm màn tác vụ |
| FE `Docs/Figma UI-UX/API-Integration` | `flows/purchase-invoice.md`, `flows/license-lots.md`, `flows/subscription-and-stock.md`, `flows/policies-checklist.md` (`format=pdf`), `flows/paid-access-request.md` (K1 1–12), `reference/purchases-reconciliation.md`, `reference/dashboards.md`, `reference/budgets.md` (`spendTimingDifference`), `reference/catalog-plans-subscriptions.md`, `reference/policies-templates.md`, `catalog/errors.md`, `catalog/notifications.md`, `catalog/audit-actions.md`, `roles/it-admin.md`, `roles/finance.md`, `roles/super-admin.md`, `enums.md`, `changes/2026-12-0x-invoice-period.md` + `CHANGELOG.md` |

---

## 9. Sau demo (chỉ ghi)

F-5 (gói năm gia hạn trễ) · P-15 (lô K4 vào danh sách cờ) · P-17 (gói quý kiểm trùng theo cả kỳ; hóa đơn nhiều tháng) · P-14 phần 2 (so tên hãng) và D-2 (`endsOn` trong cờ ngoài thời hạn) ·
I-4 (~2 giờ) · M-1 (~3–4 giờ) · M-2…M-5 · D-1/R-21 (thuê bao không dòng hủy; ngày đóng dòng khi hủy gói tháng có `endDate`) ·
**Q-3:** seat-tháng tính lại tháng cũ (đóng quý gọi `chargeMonth`) dùng giá theo tháng của I-1 — trước demo chỉ lệch khi vừa sửa giá dòng vừa đóng quý (kịch bản demo không có); ghi vào tài liệu bảo vệ ·
giá theo tháng cho số kỳ vọng · Q-9 seed tháng 1–3 · gỡ nhánh `OUT_OF_PROCESS_SUSPECTED` ⟹ `SBF-08`.

## 10. Câu hỏi Owner

Đã chốt (DECISIONS 04/12): Q-1 = A, Q-2 = B, Q-3 = sau demo, Q-4 = A, Q-5 = A, Q-6 = A, Q-7 = A, Q-8 = A; ba điểm SPEC tự thêm: giữ.

| Mã | Câu hỏi | Phương án | Khuyến nghị |
| --- | --- | --- | --- |
| Q-9 | Seed chạy trong khoảng 01/01–10/04 thiếu tác vụ K2 (thuê bao seed bắt đầu 01/01) | A. Chấp nhận, bước ghi `partial` (demo 07/12 không ảnh hưởng). B. Gói seed gọn đổi `startDate` thuê bao tháng thành D0 − 120 ngày (ảnh hưởng seat-tháng năm trước — cần rà). | **A** trước demo; xét B trước bảo vệ chính thức nếu reseed đầu năm |

## 11. Chưa xác minh

- Thành phần `spent` và phạm vi phòng của route tóm tắt năm (S4.3 — L3 đọc trước khi code).
- Seat của R51/R54 còn giữ ở D0 sau seed (S7.3).
- Seed tool-vendor (`seats.ts`) có thêm thay đổi sổ seat cho Zoom/GitHub/Google Workspace không (ảnh hưởng hồi quy W9 của S4.2).
- Tool-vendor có sửa `seed-run.ts`, `seed.command.ts`, `seed-cli.module.ts`, `module-graph.gate-spec.ts`, `catalog.prisma`/`requests.prisma`, README seed không.
- API và worker: job đăng ký ở `requests.module.ts` chạy ở tiến trình nào (theo tiền lệ `PurchaseInvoiceConfirmOverdueJob`, không đổi).
- Lịch ngày nghỉ seed quanh D0−72…D0 (chỉ ảnh hưởng `P1`, không khóa).
- `ledgerOpenedOn` thực tế của dòng thuê bao seed (01/01 hay D0) — kết luận R-8 đúng cho cả hai nếu không có thay đổi sổ giữa ngày 1 và ngày thanh toán.
- Không chạy test, không chạy seed; mọi khẳng định từ đọc code.
