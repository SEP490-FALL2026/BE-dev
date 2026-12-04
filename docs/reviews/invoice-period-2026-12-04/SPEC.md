# SPEC 1.0 — Hóa đơn từng kỳ: tác vụ nộp hóa đơn (K2 · K1 · K4), sửa cờ kỳ, luật K1, ba sửa tiền, PDF chính sách, seed

> **Skill Preflight (đã đọc đủ `SKILL.md` trong lượt này):** `superpowers:writing-plans` (khung PLAN: file sở hữu, interface giữa task, review focus),
> `agent-skills:spec-driven-development` (mục tiêu, hành vi đúng, contract, ranh giới, AC đo được, câu hỏi mở), `agent-skills:planning-and-task-breakdown`
> (task S/M, phụ thuộc, checkpoint, lane không trùng file), `superpowers:verification-before-completion` (mọi khẳng định code có `file:line`/tên hàm đã đọc;
> chưa đọc ⟹ **chưa xác minh**). Chỉ đọc tĩnh: không sửa code, không chạy test/DB, không commit.
>
> **Gốc code:** `origin/dev` `a179d5670` (= `origin/main` `86d075778` về code). Đọc qua worktree `coord-1204` (HEAD `8ab301c18`, chỉ khác `origin/dev` ở tài liệu điều
> phối và 14 file AI hóa đơn của #164 — không file nào trong phạm vi gói này). **Neo theo tên** (hàm, khóa, mục); số dòng chỉ để tham khảo, có thể lệch.
>
> **Luật nguồn:** quyết định Owner `docs/reviews/coordinator-2026-12-04b/DECISIONS.md` các mục *Đi qua luồng hóa đơn từng kỳ* (P-1…P-18, SBF-11a), *Verify K1/K2/K4*,
> *Đối soát thành viên giữ lại* (K1 1–12, giữ *Dùng lâu dài* K2/K5), *Chính sách*, *Review tiền K2/K1/K4*; walkthrough `FLOWS-WALKTHROUGH.md` (F-1…F-17);
> `VERIFY-K1-K2-K4.md`; `REVIEW-MONEY-K2-K1-K4.md` (I-1…I-4, M-1); Docs `Requiments/giai-thich-thoi-gian-dung.md`, `Research-AI/vendors/k1-goi-ca-nhan-nam-2026-12-04.md`;
> `QĐ-103l`, `QĐ-103w`, `QĐ-104k`(2), `QĐ-111i`, `QĐ-111x`, `QĐ-114am`, `QĐ-115an`, `QĐ-115p`, `QĐ-116av`, `QĐ-117m`, `QĐ-118d`, `QĐ-118e`, `QĐ-118f`; `SBF-19`, `SBF-20`; BRD `FR-5.1`(1).

| Mục | Giá trị |
| --- | --- |
| Phạm vi | S1–S7 dưới đây. **Không** thêm gì ngoài các quyết định đã dẫn. F-5, P-15, P-17, so tên hãng (P-14 phần 2), I-4/M-1 (code), M-2…M-5: **sau demo** (§9) |
| Nhánh | 5 lane, mỗi lane một nhánh từ `origin/dev` (PLAN 1.0); **không** PR, không push `dev`/`main` |
| Migration | Mốc `20261227*` (tool-vendor giữ `20261226*`): L1 `20261227000100_invoice_tasks`, L3 `20261227000200_subscription_line_prices` |
| Hạn | Code xong 05/12, merge + seed 06/12, `seed:reset` sáng 07/12 |
| Câu hỏi | §10 — mỗi câu có khuyến nghị; **PLAN code theo khuyến nghị**, Owner đổi thì sửa task tương ứng |

---

## 0. Hiện trạng ngắn (đã kiểm)

- **Kỳ không lưu.** Kỳ thanh toán và cờ *kỳ này chưa có hóa đơn* được **tính mỗi lần đọc**: `PurchaseInvoiceMissingPeriodsQueryService.missing` (`requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts`),
  lưới ngày `subscriptionPaymentPeriods` / `requestPaymentPeriods`, hạn `invoiceDueDate` = ngày làm việc thứ 5 (`INVOICE_DUE_WORKING_DAYS = 5`, `purchase-invoice-missing-periods.policy.ts`).
  Thuê bao lấy từ `SubscriptionRepo.listPaidTerms` (`kind TERM, status ACTIVE, renewedBy null`, chu kỳ tháng/quý/năm), chỉ tính kỳ từ **ngày tạo bản ghi** (`scheduleOf` `recordedAt: row.createdAt`).
- **Tháng đã có hóa đơn** = `PurchaseInvoiceRepo.openServiceMonths` (mọi hóa đơn không bị trả, **kể cả hóa đơn lần mua seat**, không xét dòng) — F-2, F-3.
- **Không có thông báo/tác vụ** cho kỳ thiếu hóa đơn (F-8; `notifications.types.ts` chỉ có `PURCHASE_INVOICE_*`, `SEAT_PURCHASE_INVOICE_OVERDUE`).
- **Hủy ở điểm điều chỉnh** chỉ đóng dòng (`RenewalOutcomeService.closeLinesIfCancelled` → `closeExpiredLines`), thuê bao vẫn sinh kỳ (F-4).
- **Hóa đơn cả kỳ thứ hai** cùng tháng qua được (`PurchaseInvoiceSubscriptionLinkService.validateLineSelection`, nhánh `subscriptionLineIds.length === 0` không xét `wholePeriodInvoiced`) — F-1/P-12.
- **Hóa đơn thuê bao không bao giờ mang cờ `OUTSIDE_TERM`** (`labelOfPurchaseInvoice`: link `SUBSCRIPTION` ⟹ `outsideTerm: false`) — F-6/P-14.
- **Hãng xuất hóa đơn sau** (`Subscription.invoicedLater`) không dùng cho cờ kỳ, chỉ cho lần mua seat (`seatPurchaseInvoiceDue`) — F-7.
- **K1:** `core/term-limit.ts` `K1_TERM_LIMIT_MONTHS = 9`, K1 năm = gói có `referenceCommitmentMonths = 12` (`isK1Annual`, `checkK1AnnualTerm`); `plan.dto.ts` cho 1 hoặc 12 với mọi kiểu.
  Cờ K1 lấy Request `termMonths ≤ K1_TERM_LIMIT_MONTHS` (`PurchaseInvoiceRepo.completedTermGrants`).
- **Nhắc hóa đơn lần mua seat** gửi người ghi lần mua + IT phụ trách thuê bao (`overduePurchaseInvoiceRecipients`, `SeatPurchaseInvoiceDueService.remindOverdue`), trong khi chỉ IT phụ trách thuê bao nộp được (`requireResponsible`) — VERIFY C-F1.
- **Tiền:** I-1 giá dòng sửa đè, *Chi phí seat Trống* tính sống bằng giá hiện tại cho mọi tháng (`SharedPoolLineFactsService` `evaluateSingleLine` `monthlyPriceMinor: line.monthlyUnitPriceMinor`);
  I-2 `seatsOfSelectedLines` `billingDay = serviceMonth` (ngày 1); I-3 `companySpent` (`SeatMonthRepo.yearTotals`) không nối với tổng phòng + hai dòng chưa phân bổ (`BudgetTableViewService.poolFigures`).
- **Chính sách:** `GET /policies/{code}/document` chỉ `md`/`html` (`policy-reading.controller.ts` `document`); **không ghi audit** — `POLICY.DOCUMENT_DOWNLOADED` chỉ có trong chữ mô tả route, không có trong danh mục audit (grep). Font `NotoSans-Regular.ttf` + `OFL.txt` có sẵn ở `src/cli/seed/assets/fonts/` (`pdf-builders.ts` dùng `pdf-lib` + `@pdf-lib/fontkit`, `package.json` `pdf-lib 1.17.1`, `@pdf-lib/fontkit 1.1.1`).
- **Mẫu tác vụ cùng dáng:** tác vụ tồn kho Trống — bảng `stock_idle_tasks` (`20261224000400_budget_lite_stock_idle_tasks`: `subject_kind`/`subject_id`, `due_on`, `state OPEN|DONE`, unique theo đối tượng),
  `StockIdleTaskOpeningService.openFor` (`insertIfNone` ⟹ thông báo `STOCK_IDLE_TASK_OPENED` + audit `STOCK_IDLE_TASK.OPENED`, actor `SYSTEM`), `remindOverdue` (eventKey theo ngày).
  Job theo mẫu `PurchaseInvoiceConfirmOverdueJob` (`setTimeout`, lượt đầu sau 5 phút, mỗi giờ), đăng ký ở `requests.module.ts`.
- **Ghi lại (giữ code, gỡ sau demo):** `SBF-11a` có kết luận `OUT_OF_PROCESS_SUSPECTED` chuyển hồ sơ sang `SBF-08` (`invoice-discrepancy-closure.policy.ts` `isReferred`,
  `invoice-discrepancy-closure.service.ts` `this.referrals.emit`). Theo quyết định *bỏ Shadow IT*: **giữ code**, seed không dùng kết luận này, gói deprecation sau demo gỡ.

---

## S1. Tác vụ nộp hóa đơn — một cơ chế, ba nguồn

### S1.1 Hành vi đúng

| # | Luật | Căn cứ |
| --- | --- | --- |
| T-1 | Ba nguồn: **(a)** mỗi kỳ thanh toán của thuê bao **K2** (chu kỳ tháng/quý/năm); **(b)** mỗi kỳ tháng của Request **K1** đã cấp xong còn giữ seat; **(c)** mỗi **lô K4** (một lần, không kỳ). Thuê bao K5/K3 có kỳ: giữ cờ, **không** tác vụ | P-1; Verify K1/K4 |
| T-2 | Tác vụ **mở đúng ngày thanh toán** (K2/K1) hoặc **ngày mua lô** (K4), khi kỳ đó chưa có hóa đơn tính được (S2.1). Hạn = **ngày làm việc thứ 5** tính ngày thanh toán/ngày mua là ngày 1 nếu là ngày làm việc — **hằng số** `INVOICE_DUE_WORKING_DAYS` | P-2, P-16, `QĐ-103l`, `QĐ-104k`(2) |
| T-3 | Thuê bao *hãng xuất hóa đơn sau*: hạn = ngày làm việc thứ 5 tính từ **ngày thanh toán kỳ kế**; chu kỳ năm: hạn = ngày thanh toán + **95 ngày lịch** (tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS`, §10 Q-4). Cùng hạn cho cờ (S2.3) | P-8, `QĐ-117m`, `QĐ-115p` |
| T-4 | Người nhận **tính lúc đọc, không lưu**: K2 = IT phụ trách thuê bao **hiện tại**; K1 = IT đang làm cho **phòng của Request** (phụ trách phòng hoặc người làm thay tạm, `QĐ-118e`); K4 lô `STOCK` = IT phụ trách lô; K4 lô `REQUEST` = IT đang làm cho phòng của Request (= người nộp được hóa đơn theo luật hiện hành, §10 Q-7). Đổi người phụ trách ⟹ tác vụ đi theo | P-4, `QĐ-118d`, `QĐ-118f` |
| T-5 | Không có người nhận dùng được ⟹ tác vụ **vẫn mở**, báo **Super Admin** một lần cho mỗi tác vụ | P-4, `QĐ-118f` |
| T-6 | **Đóng (`INVOICED`)** khi kỳ có hóa đơn **đã nộp** (chưa cần Finance ký) gắn đúng đối tượng + tháng thuộc kỳ theo luật S2.1; hóa đơn **bị trả lại** ⟹ tác vụ **mở lại** (hạn giữ nguyên). Hóa đơn lần mua seat **không** đóng. Thuê bao nhiều dòng ⟹ đóng khi **mọi dòng còn sống** của kỳ có hóa đơn | P-3 |
| T-7 | **Đóng (`ENDED`)** chỉ khi kỳ **không còn phải trả**: thuê bao đã kết thúc trước ngày thanh toán (S2.2), quyền K1 kết thúc trước ngày thanh toán. Kỳ đã tới ngày thanh toán của thuê bao còn chạy **giữ** tác vụ | P-5, P-9 |
| T-8 | **Không** đóng tay, không route ghi | P-9 |
| T-9 | Bật lần đầu: lượt quét đầu tạo tác vụ cho **mọi kỳ đang thiếu hóa đơn** (kể cả đã quá hạn — chính là các kỳ đang bị cờ) + kỳ mới. Lô K4: §10 Q-1 | P-6 |
| T-10 | Thông báo **khi mở** và **khi quá hạn** (một lần mỗi tác vụ) cho người nhận; bị trả lại ⟹ không thêm thông báo mở (Finance trả lại đã báo IT bằng `PURCHASE_INVOICE_RETURNED`), nhưng quá hạn vẫn báo nếu chưa báo | P-7 |
| T-11 | Cờ *kỳ này chưa có hóa đơn* và số đếm dashboard **giữ** (sau khi sửa S2) | quyết định 04/12 trưa |

### S1.2 Dữ liệu (L1, migration `20261227000100_invoice_tasks`, model ở `prisma/models/requests.prisma`)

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

Không lưu người nhận, tháng dịch vụ, số tháng của kỳ, tên gói (suy ra; Owner thích trường tối thiểu). Không FK sang bảng module khác (như `stock_idle_tasks`). Không `GRANT`.

### S1.3 Hợp đồng nguồn kỳ (L2 cung cấp, L1 dùng) — **điểm hợp đồng HĐ-1**

Thêm vào `PurchaseInvoiceMissingPeriodsQueryService` (L2 sở hữu file), không thêm provider:

```ts
export type InvoicePeriodKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
export interface InvoicePeriodKey { kind: InvoicePeriodKind; subjectId: string; paymentDate: BusinessDate }
export type InvoicePeriodState = 'COVERED' | 'UNPAID' | 'NOT_OWED';
export interface UnpaidInvoicePeriod extends InvoicePeriodKey {
  kind: 'SUBSCRIPTION' | 'REQUEST'; planId: string; departmentId: string | null;
  serviceMonth: BusinessDate; months: number; dueDate: BusinessDate; // dueDate đã áp T-3
}
/** Mọi kỳ K2/K1 (mọi phạm vi) có ngày thanh toán ≤ hôm nay mà chưa có hóa đơn tính được, quá hạn hay chưa. */
unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]>;
/** Trạng thái từng kỳ theo luật S2.1 (kể cả thuê bao đã bị kỳ sau nối tiếp, lô K4). Khóa map: `${kind}:${subjectId}:${paymentDate}`. */
periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>>;
```

`missing()` (cờ) = `unpaidPeriods()` lọc theo phạm vi người đọc và `today > dueDate` — **một** nguồn luật cho cờ và tác vụ.

### S1.4 Dịch vụ (L1, capability mới `src/modules/requests/invoice-task/`)

| File | Vai trò |
| --- | --- |
| `invoice-task.repo.ts` | `insertIfNone` (`ON CONFLICT DO NOTHING` trên khóa unique ⟹ trả id hoặc null), `markDone(id, reason, at)` / `reopen(id)` có điều kiện trạng thái, `listForSubjects`, `openOrRecentDone` (DONE `INVOICED` có `payment_date ≥ hôm nay − 13 tháng`) |
| `invoice-task.policy.ts` | thuần: `overdue(task, today)`, `nextState(task, periodState)` ⟹ `'KEEP' \| 'CLOSE_INVOICED' \| 'CLOSE_ENDED' \| 'REOPEN'` |
| `invoice-task-recipient.service.ts` | `recipientsOf(tasks) → Map<taskId, employeeId \| null>` theo T-4 (dùng `CatalogApi.getSubscriptionResponsibleItAdmin`, `OrganizationReadApi.itAdminsActingFor`, `IdentityAccessApi.findUsableItAdminEmployeeIds`, `LicenseLotApi.findLotsByIds`, `PurchaseInvoiceRepo.requestFacts` cho phòng của Request) |
| `invoice-task-sweep.service.ts` | `sweep(now?) → { opened, closed, reopened, told }`: (1) mở từ `unpaidPeriods()` (chỉ K2 — lọc kiểu gói qua `CatalogApi.findPlanSeatTargets`, và K1) + lô K4 từ `LicenseLotApi.listLotsPurchasedSince` (mới, L1); (2) `periodStates` cho mọi tác vụ `OPEN` và `DONE INVOICED` gần ⟹ đóng/mở lại; (3) quá hạn ⟹ thông báo. Mỗi tác vụ một transaction ngắn; lỗi một tác vụ không chặn tác vụ khác (log `describeForOperator`) |
| `invoice-task-reconcile.service.ts` | `afterInvoiceChanged(tx, row)` — gọi trong transaction nộp/nộp lại (`PurchaseInvoiceSubmissionService.keep`) và trả lại (`PurchaseInvoiceConfirmationService.giveBack`): đánh giá lại các tác vụ của đối tượng hóa đơn (thuê bao; Request; lô của hóa đơn `LICENSE_LOT` và lô `REQUEST` của Request — `LicenseLotApi.findLotOfRequest`) |
| `invoice-task.job.ts` | `InvoiceTaskJob` theo mẫu `PurchaseInvoiceConfirmOverdueJob` (lượt đầu sau 5 phút, mỗi giờ) |
| `invoice-task-query.service.ts`, `invoice-task.controller.ts`, `invoice-task.dto.ts`, `invoice-task.errors.ts`, `invoice-task.http-errors.ts`, `invoice-task.mapper.ts` | route đọc (S1.5) |
| `public/requests-invoice-task.api.ts` | `RequestsInvoiceTaskApi.sweepNow(): Promise<SweepResult>` cho seed (**HĐ-3**); `countsFor(employeeId)` cho dashboard |

Lô K4 (L1 thêm vào `catalog/public/license-lot.api.ts` + `catalog/license-lot/license-lot.repo.ts`): `listLotsPurchasedSince(since: BusinessDate, tx?) →
{ id, planId, purpose, requestId, responsibleItAdminEmployeeId, purchasedOn }[]`; `since` = hôm nay − 12 tháng (§10 Q-1). Hạn lô = `invoiceDueDate(purchasedOn, nonWorking)`.

### S1.5 Route (L1)

| Route | Vai trò | Hành vi |
| --- | --- | --- |
| `GET /v1/invoice-tasks` (`invoiceTaskList`) | `IT_ADMIN`, `FINANCE`, `SUPER_ADMIN` | IT: tác vụ mà **mình là người nhận** (T-4); Finance, Super Admin: tất cả (chỉ đọc). Lọc `state` (`OPEN`/`DONE`), `overdue` (`true`/`false`), `source` (`SUBSCRIPTION`/`REQUEST`/`LICENSE_LOT`), `page`, `pageSize ≤ 100`. Sắp: `OPEN` trước, `dueOn` tăng dần, `id` |
| `GET /v1/invoice-tasks/{id}` (`invoiceTaskGet`) | như trên | một tác vụ; không thấy ⟹ 404 |

Phần tử: `id`, `source`, `subject { kind, id, planId, planName, applicationName, logoUrl }`, `paymentDate`, `servicePeriodMonth` (`YYYY-MM` của `paymentDate`), `dueOn`, `overdue`, `state`,
`closedReason`, `closedAt`, `assignee { employeeId, fullName } | null` (null = đang chờ Super Admin), `submitHint { link, servicePeriodMonth }` (gợi ý FE mở form nộp: `link` đúng hình dạng
`link` của `POST /purchase-invoices`). Message `INVOICE_TASK.LISTED` / `INVOICE_TASK.FETCHED`.
Mã lỗi: `INVOICE_TASK.NOT_FOUND` (404 — không có hoặc người gọi không được thấy), `VALIDATION_ERROR` (422), `AUTHORIZATION.FORBIDDEN` (403). OpenAPI: mô tả đủ T-2…T-10, ví dụ lỗi.

### S1.6 Thông báo, audit, dashboard (L1)

- Mã thông báo mới (thêm **cuối** danh sách `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, chữ vi/en ở `notification-texts-subscription.types.ts` cuối file):
  `INVOICE_TASK_OPENED` params `taskId, subjectKind, subjectId, paymentDate, dueOn` (eventKey `invoiceTaskOpened:<id>`); `INVOICE_TASK_OVERDUE` cùng params (eventKey `invoiceTaskOverdue:<id>`);
  `INVOICE_TASK_UNASSIGNED` gửi Super Admin, params `taskId, subjectKind, subjectId, dueOn` (eventKey `invoiceTaskUnassigned:<id>`). Đích: `invoiceTaskGet { id: taskId }`.
- Audit (danh mục `audit-action-catalog-requests.types.ts`, cuối): `INVOICE_TASK.OPENED`, `INVOICE_TASK.CLOSED` (after: `closedReason`, `purchaseInvoiceId` nếu do nộp), `INVOICE_TASK.REOPENED` (after: `purchaseInvoiceId` bị trả); `resourceType` `INVOICE_TASK`;
  actor `SYSTEM` trong lượt quét, actor người nộp/Finance khi do `afterInvoiceChanged`.
- Dashboard IT (`dashboards/it-admin/*`): hai ô `invoiceTasksOpen`, `invoiceTasksOverdue` (đếm theo người nhận = người gọi), dẫn `invoiceTaskList`. Ô `missingInvoicePeriods` giữ nguyên.

### S1.7 Test bắt buộc (spec cạnh file)

- `invoice-task.policy.spec.ts`: bảng `nextState` đủ 4 kết quả; `overdue` đúng mốc (hôm nay = `dueOn` ⟹ chưa quá hạn; `dueOn + 1` ⟹ quá hạn).
- `invoice-task-sweep.service.spec.ts`: (i) chạy hai lần không tạo trùng, không báo trùng; (ii) kỳ `UNPAID` ⟹ mở + `INVOICE_TASK_OPENED` cho đúng người nhận; (iii) không người nhận ⟹ `INVOICE_TASK_UNASSIGNED` cho Super Admin, tác vụ vẫn `OPEN`;
  (iv) `COVERED` ⟹ `DONE INVOICED`; (v) `DONE INVOICED` + `UNPAID` ⟹ `OPEN`, **không** gửi lại `INVOICE_TASK_OPENED`; (vi) `NOT_OWED` ⟹ `DONE ENDED`; (vii) quá hạn ⟹ `INVOICE_TASK_OVERDUE` một lần;
  (viii) thuê bao K5 có kỳ ⟹ không tác vụ; (ix) lô K4 không hóa đơn ⟹ một tác vụ hạn = ngày LV thứ 5 từ `purchasedOn`; (x) lỗi một tác vụ không chặn tác vụ sau.
- `invoice-task-recipient.service.spec.ts`: 4 nguồn × (có người / người không dùng được / làm thay tạm phòng).
- `invoice-task-reconcile.service.spec.ts`: nộp hóa đơn cả kỳ ⟹ đóng ngay trong cùng `tx`; trả lại ⟹ mở lại; hóa đơn lần mua seat ⟹ không đổi.
- `invoice-task.controller`/query spec: IT chỉ thấy tác vụ mình nhận; IT khác đọc chi tiết ⟹ **assert `INVOICE_TASK.NOT_FOUND`**; Finance thấy tất cả; `pageSize 101` ⟹ `VALIDATION_ERROR`.
- `purchase-invoice-submission.service.spec.ts`, `purchase-invoice-confirmation.service.spec.ts`: có gọi `afterInvoiceChanged(tx, row)` đúng một lần.

### S1.8 Tiêu chí nghiệm thu đo được

| AC | Đo |
| --- | --- |
| AC-1.1 | Thuê bao K2 tháng có ngày thanh toán = hôm nay, chưa hóa đơn ⟹ sau một lượt quét có đúng **1** dòng `invoice_tasks` `OPEN`, `due_on` = ngày LV thứ 5, **1** thông báo `INVOICE_TASK_OPENED` cho IT phụ trách; lượt quét thứ hai: vẫn 1 dòng, vẫn 1 thông báo |
| AC-1.2 | `POST /purchase-invoices` cả kỳ đúng tháng ⟹ cùng request: tác vụ `DONE INVOICED`; Finance `POST /:id/return` ⟹ tác vụ `OPEN` |
| AC-1.3 | Hóa đơn `SEAT_PURCHASE` cùng tháng ⟹ tác vụ vẫn `OPEN` |
| AC-1.4 | Thuê bao 2 dòng sống, nộp hóa đơn chọn 1 dòng ⟹ `OPEN`; nộp dòng còn lại ⟹ `DONE` |
| AC-1.5 | Figma (*hãng xuất hóa đơn sau*, tháng) kỳ ngày D ⟹ `due_on` = ngày LV thứ 5 từ D + 1 tháng |
| AC-1.6 | Request K1 3 tháng cấp ngày G ⟹ tác vụ kỳ G mở ngày G, người nhận = IT đang làm cho phòng |
| AC-1.7 | Lô K4 mới không hóa đơn ⟹ 1 tác vụ; nộp hóa đơn gắn lô ⟹ `DONE INVOICED` |
| AC-1.8 | Super Admin đổi IT phụ trách thuê bao ⟹ `GET /invoice-tasks` của người mới thấy tác vụ, người cũ không |
| AC-1.9 | Không route nào đổi trạng thái tác vụ (OpenAPI chỉ có 2 `GET` dưới `/invoice-tasks`) |

---

## S2. Sửa cờ kỳ và luật nộp hóa đơn (L2, trừ I-2 ở S4)

### S2.1 Kỳ "có hóa đơn tính được" (F-2, F-3, K4) — một luật cho cờ và tác vụ

Kỳ (đối tượng, ngày thanh toán, số tháng) là `COVERED` khi:

- **Thuê bao:** có hóa đơn **không bị trả**, link `SUBSCRIPTION` đúng `subscriptionId`, **`seatPurchaseId` null** (F-2), tháng nêu thuộc các tháng kỳ phủ (`coveredMonthsOf`), **và**
  (a) hóa đơn đó không chọn dòng (cả kỳ), **hoặc** (b) hợp các `subscriptionLineIds` của các hóa đơn như vậy chứa **mọi dòng còn sống của kỳ** (F-3).
  *Dòng còn sống của kỳ* = dòng của thuê bao có `ledgerOpenedOn ≤ ngày thanh toán` (hoặc null nhưng dòng không đóng) và (`closedOn` null hoặc `closedOn ≥ ngày thanh toán`), không tính `REMOVED`.
  Thuê bao không có dòng nào ⟹ chỉ cần một hóa đơn kỳ.
- **Request K1:** như hôm nay (hóa đơn không bị trả của Request nêu tháng của kỳ).
- **Lô K4:** có hóa đơn không bị trả với `licenseLotId` = lô, **hoặc** (lô `REQUEST`) hóa đơn link `REQUEST` với `requestId` = `requestId` của lô.

`NOT_OWED` khi: thuê bao có `endsOn` (S2.2) < ngày thanh toán; Request K1 có ngày cuối seat (`lastDayOfSeats`) < ngày thanh toán. Còn lại `UNPAID`.
Repo (L2): `PurchaseInvoiceRepo.openServiceMonths` bỏ hóa đơn có `seatPurchaseId`, trả thêm `subscriptionLineIds` theo tháng; thêm `openLotInvoices(lotIds, requestIds)`.

### S2.2 F-4 — thuê bao đã kết thúc không sinh kỳ sau

- `PaymentScheduleFacts` thêm `endsOn: BusinessDate | null` = khi thuê bao **có ít nhất một dòng** và **mọi dòng** đã đóng (`closedReason` `ENDED`/`REMOVED`, `closedOn` khác null) ⟹ `max(closedOn)`; còn lại null.
  Tính ở `SubscriptionRepo.listPaidTerms` (thêm `lines: { select: { closedOn, closedReason } }`) + `scheduleOf`.
- `subscriptionPaymentPeriods` dừng khi `paymentDate > endsOn`. Không đổi gì ở luồng gia hạn/hủy (`licensing/subscription-renewal/*` **không sửa**).
- Áp cho cả ca hệ thống đánh dấu hết hạn (`markExpired` đóng dòng `ENDED`) — cùng kết quả mong muốn.
- **D-1:** ngày đóng dòng khi hủy giữ như code (`period.endDate ?? adjustment.end − 1`); với gói tháng có `endDate` cuối năm, kỳ giữa ngày hủy và `endDate` vẫn tính — ghi lại, không sửa (sau demo nếu Owner muốn).

### S2.3 F-7 — cờ theo kỳ kế cho *hãng xuất hóa đơn sau*

`PaymentScheduleFacts` thêm `invoicedLater: boolean`; `UnpaidInvoicePeriod.dueDate` và cờ dùng T-3: tháng/quý ⟹ `invoiceDueDate(addMonths(paymentDate, months))`; năm ⟹ `addDays(paymentDate, SEAT_PURCHASE_LATE_INVOICE_DAYS)` (đọc `OperatingParametersApi`).

### S2.4 K1 năm cũ không lọt vào kỳ tháng

Sau S6 (`K1_TERM_LIMIT_MONTHS` = 12), `completedTermGrants` sẽ trả cả Request K1 năm (12 tháng). `runningGrants` **loại gói có `referenceCommitmentMonths = 12`** (đọc qua `CatalogApi`; nếu `findPlanSeatTargets` chưa có trường này thì L2 thêm vào public type — **chưa xác minh** trường hiện có).

### S2.5 P-12 — chặn hóa đơn cả kỳ thứ hai cùng tháng

`validateLineSelection`: `subscriptionLineIds` rỗng **và** `invoiced.wholePeriodInvoiced` ⟹ `PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: [] })` (422, đúng `SPEC-B3` N7). Hóa đơn lần mua seat và hóa đơn bị trả không tính (giữ).
OpenAPI: mô tả lỗi 422 của `purchaseInvoiceSubmit`/`purchaseInvoicePreview`/`purchaseInvoiceResubmit` thêm câu "đã có hóa đơn cả kỳ cùng tháng".

### S2.6 P-14 — cờ `OUTSIDE_TERM` cho hóa đơn thuê bao (không chặn)

Tháng hóa đơn `M` (ngày 1) **ngoài thời hạn** của bản ghi thuê bao được chọn khi: `M < tháng(startDate)`; **hoặc** `endExclusive ≠ null` và `M ≥ tháng(endExclusive)` (đã có kỳ sau nối tiếp / hết hạn);
**hoặc** `autoRenew = false`, `endDate ≠ null` và `M > tháng(endDate)`; **hoặc** thuê bao có `endsOn` (S2.2) và `M > tháng(endsOn)`. Hóa đơn lần mua seat: không xét.
Thiết kế: `LinkFacts` thêm `outsideTerm: boolean` (`purchase-invoice.types.ts`), tính ở `PurchaseInvoiceSubscriptionLinkService.factsOf` (hàm thuần mới `subscriptionMonthOutsideTerm` trong `labels/purchase-invoice-labels.policy.ts`),
`PurchaseInvoicePlanService.read` gộp `period.outsideTerm || facts.outsideTerm` vào `flagsOfPurchaseInvoice`. Không đổi enum cờ; OpenAPI chỉ sửa mô tả cờ.

### S2.7 Test và AC (S2)

- `purchase-invoice-missing-periods.policy.spec.ts`: `subscriptionPaymentPeriods` dừng ở `endsOn`; dueDate T-3 tháng/quý/năm (95 ngày); bảng `COVERED/UNPAID/NOT_OWED` gồm: seat purchase không phủ; 2 dòng — 1 hóa đơn dòng ⟹ `UNPAID`, 2 ⟹ `COVERED`; dòng đóng trước ngày thanh toán không tính; lô `STOCK`, lô `REQUEST` qua hóa đơn Request.
- `purchase-invoice-missing-periods-query.service.spec.ts`: `missing()` = `unpaidPeriods()` lọc phạm vi + quá hạn (giữ các ca cũ); K1 gói `referenceCommitmentMonths 12` không có kỳ.
- `purchase-invoice-subscription-link.service.spec.ts`: hóa đơn cả kỳ thứ hai ⟹ **assert `reason: 'LINE_ALREADY_INVOICED'`** và `details.lineIds = []`; hóa đơn cả kỳ sau khi cái trước bị trả ⟹ qua; `outsideTerm` 5 ca của S2.6.
- `purchase-invoice-labels.policy.spec.ts`: `subscriptionMonthOutsideTerm` bảng biên (tháng đầu, tháng của `endExclusive`, `endDate` khi tự gia hạn ⟹ không ngoài).
- `purchase-invoice-plan.service.spec.ts`: hóa đơn thuê bao tháng ngoài ⟹ `flags` chứa `OUTSIDE_TERM`, vẫn tạo được (không ném).
- `subscription.repo`/`subscription-period.service` spec: `endsOn` = max `closedOn` khi mọi dòng đóng; null khi còn một dòng sống hoặc không dòng.

| AC | Đo |
| --- | --- |
| AC-2.1 | Hủy thuê bao ở điểm điều chỉnh (kết quả *đúng quyết định*) ⟹ `GET /purchase-invoices/missing-periods` không còn kỳ có ngày thanh toán sau ngày đóng dòng |
| AC-2.2 | Hóa đơn `SEAT_PURCHASE` tháng X không làm mất kỳ tháng X khỏi danh sách cờ |
| AC-2.3 | Figma kỳ D chưa hóa đơn: không bị cờ trước ngày LV thứ 5 từ D + 1 tháng |
| AC-2.4 | Hóa đơn cả kỳ thứ hai cùng thuê bao cùng tháng ⟹ 422 `PURCHASE_INVOICE.LINE_ALREADY_INVOICED` |
| AC-2.5 | Hóa đơn thuê bao nêu tháng trước `startDate` ⟹ 201, `flags` chứa `OUTSIDE_TERM` |

---

## S3. Hóa đơn lần mua seat K2 chỉ IT phụ trách thuê bao (L3)

- **Hành vi đúng:** chỉ IT phụ trách thuê bao nộp (đã đúng — `requireResponsible`); nhắc quá hạn `SEAT_PURCHASE_INVOICE_OVERDUE` chỉ gửi **IT phụ trách thuê bao**; không dùng được ⟹ Super Admin. **Bỏ người ghi lần mua** khỏi người nhận. Không đổi API. (Verify C, Owner chọn B.)
- **Thiết kế:** `overduePurchaseInvoiceRecipients` (`catalog/subscription-line/purchase/seat-purchase.policy.ts`, xuất qua `catalog/public/seat-ledger.api.ts`) bỏ tham số `recorder`/`recorderUsable`;
  `SeatPurchaseInvoiceDueService.remindOverdue` (`licensing/shared-pool/seat-purchase-invoice-due.service.ts`) bỏ người ghi khỏi `candidateEmployees`. eventKey giữ `SEAT_PURCHASE_INVOICE_OVERDUE:<purchaseId>`.
- **Test:** `seat-purchase.policy.spec.ts` — 3 ca (IT dùng được ⟹ [IT]; không ⟹ [Super Admin]; không cả hai ⟹ []); người ghi ≠ IT ⟹ **không** có trong danh sách. `seat-purchase-invoice-due.service.spec.ts` sửa kỳ vọng tương ứng.
- **AC-3.1:** lần mua quá hạn do IT phòng ghi ⟹ đúng 1 thông báo, gửi IT phụ trách thuê bao.

---

## S4. Ba sửa tiền (L3)

### S4.1 I-1 — giá dòng có tháng hiệu lực

- **Hành vi đúng:** IT sửa giá dòng ⟹ giá mới áp từ **tháng đang mở** (tháng của hôm nay, cả tháng — đúng như seat-tháng đang làm); các tháng trước giữ giá cũ cho *Chi phí seat Trống*. Seat-tháng phòng **như cũ** (đọc giá trên dòng lúc tính).
- **Dữ liệu (migration `20261227000200_subscription_line_prices`, `prisma/models/catalog.prisma`):**
  `subscription_line_prices(id UUID PK, line_id UUID NOT NULL REFERENCES subscription_lines(id), effective_month DATE NOT NULL CHECK (EXTRACT(DAY FROM effective_month) = 1), monthly_unit_price_minor BIGINT NOT NULL CHECK (> 0), created_at TIMESTAMPTZ(3) NOT NULL)`, unique `(line_id, effective_month)`. Không backfill.
- **Ghi:** `SubscriptionLineService.updateLineIn` khi giá đổi: nếu dòng chưa có lịch sử ⟹ chèn `(tháng bắt đầu của dòng = tháng(ledgerOpenedOn ?? createdAt), giá cũ)`; rồi upsert `(tháng hôm nay, giá mới)`. Audit `SUBSCRIPTION_LINE.UPDATED` thêm `effectiveMonth` vào `after`. Cột `subscription_lines.monthly_unit_price_minor` vẫn = giá hiện tại (mọi chỗ đọc khác không đổi).
- **Đọc:** `SubscriptionLineRepo.pricesOfMonth(lineIds, month)` ⟹ giá của dòng có `effective_month` lớn nhất ≤ `month`; không có lịch sử ⟹ giá hiện tại. Xuất qua facade catalog sẵn có mà `budgets` đang dùng để đọc dòng (L3 chọn đúng facade; **chưa xác minh** tên — `SharedPoolLineFactsService` đọc dòng qua `seatLedger`/`periods`).
  `SharedPoolLineFactsService.evaluateSingleLine` dùng giá của `input.month`.
- **Test số** (`shared-pool-line-facts*.spec.ts`, `subscription-line.service.spec.ts`): dòng 100.000đ, 2 seat Trống tháng 11 và 12; sửa giá 120.000đ ngày 05/12 ⟹ seat Trống tháng 11 = 200.000đ (không đổi), tháng 12 = 240.000đ; sửa lần hai trong tháng 12 (130.000đ) ⟹ chỉ một dòng lịch sử tháng 12; giá ≤ 0 ⟹ lỗi validation hiện có.
- **AC-4.1:** sau khi sửa giá, `yearFigures(Y).idleCostMinor` của các tháng đã hết trước tháng sửa **không đổi** (so trước/sau bằng test số).

### S4.2 I-2 — số kỳ vọng hóa đơn kỳ lấy seat ở ngày thanh toán

- **Hành vi đúng:** số seat của hóa đơn kỳ đọc ở **ngày thanh toán của chu kỳ nằm trong tháng dịch vụ** (`QĐ-116av` "số seat theo sổ tại ngày đầu kỳ").
- **Thiết kế:** hàm thuần `billingDayOf({ anchor: renewalDate ?? endDate ?? startDate, cycleMonths, serviceMonth, startDate })` trong `pool-expectation/purchase-invoice-pool-expectation.policy.ts`
  (dùng `firstGridOffsetFrom`/`addMonths` của `core/fiscal-year`): ngày lưới đầu tiên ≥ `serviceMonth` nếu cùng tháng; không có ngày lưới trong tháng (vd. tháng giữa quý) hoặc thiếu dữ kiện ⟹ `serviceMonth` (như cũ); trước `startDate` ⟹ `startDate`.
  `seatsOfSelectedLines` dùng `billingDayOf`. Áp mọi chu kỳ (§10 Q-6).
- **Test số:** mốc 15, sổ 10 seat ngày 01/11, mua 2 seat ngày 05/11 ⟹ hóa đơn kỳ tháng 11: số kỳ vọng dùng **12** seat; mốc ngày 1 ⟹ không đổi; quý mốc 15/01, hóa đơn tháng 02 ⟹ ngày 01/02 (như cũ).
- **AC-4.2:** ca trên không mở hồ sơ `SBF-11a` giả (variance = 0 khi hóa đơn = 12 × giá).

### S4.3 I-3 — dòng đối chiếu tổng chi công ty

- **Hành vi đúng:** `FR-5.1`(1): tổng các phòng + *Chưa phân bổ Cost Center* + *Chưa phân bổ — kho dùng chung* + **dòng đối chiếu** = tổng chi công ty.
- **Thiết kế:** `BudgetSummaryWire` thêm `spendTimingDifference: MoneyView | null` = `companySpent − (totals.spent + seatMonthsWithoutCostCenter + sharedPoolLines.total)`, tính trong `BudgetTableViewService.poolFigures`/`summary` (không lưu);
  null khi một trong các số null. Mô tả OpenAPI: "Chênh thời điểm: phần đã có hóa đơn nhưng chưa tới kỳ (trả trước), hóa đơn Finance xác nhận khác năm kỳ dịch vụ, và phần chi chưa vào phòng nào".
  L3 phải kiểm `totals.spent` là tổng chi thực của **mọi** phòng (route tóm tắt của Finance/Người duyệt chi) — **chưa xác minh** thành phần của `spent`; nếu tóm tắt bị lọc theo phòng của người gọi thì trả null.
- **Test số** (`budget-table-view.service.spec.ts`): company 1.000, phòng 700, không CC 50, kho 150 ⟹ 100; thiếu một số ⟹ null; đẳng thức `phòng + khôngCC + kho + chênh = company` đúng với 3 bộ số.
- **AC-4.3:** route tóm tắt năm trả `spendTimingDifference` và đẳng thức trên đúng tới từng đồng.

### S4.4 Ghi tài liệu bảo vệ I-4, M-1 (không code)

Xem §8 (danh sách sửa Docs).

---

## S5. PDF chính sách (L4)

- **Hành vi đúng:** `GET /v1/policies/{code}/document?format=pdf` trả PDF của bản đã xuất bản (cùng nội dung bản HTML: tiêu đề, mã, phiên bản, ngày hiệu lực, các mục, checklist từng bước); bản nháp không bao giờ trả; lỗi như `md`/`html`.
- **Thiết kế:** `policyDocumentFormatSchema` thêm `pdf`; `renderPolicyPdf(detail): Promise<Uint8Array>` mới ở `policies/reading/policy-document-pdf.ts` (A4, lề 48pt, chữ 11pt, tiêu đề 18/14pt, ngắt dòng theo `widthOfTextAtSize`, sang trang,
  bỏ dấu Markdown `**`, `_`, `` ` ``, link `[t](u)` ⟹ `t (u)`; số trang ở chân). Font: **Noto Sans Regular**, giấy phép **SIL Open Font License 1.1**; chép `NotoSans-Regular.ttf` + `OFL.txt` từ `src/cli/seed/assets/fonts/`
  sang `src/infrastructure/pdf/fonts/` (kèm `README.md` nguồn như bản seed) và nạp bằng `src/infrastructure/pdf/pdf-font.ts` (`loadNotoSans(): Uint8Array`, đọc một lần); `nest-cli.json` thêm asset `infrastructure/pdf/fonts/*`.
  Header: `Content-Type: application/pdf`, `Content-Disposition` `<code>-v<n>.pdf`. OpenAPI: thêm `application/pdf` (`format: binary`) vào response 200, mô tả `format`.
- **Audit:** §10 Q-2 — khuyến nghị ghi `POLICY.DOCUMENT_DOWNLOADED` (resource `POLICY`, after `{ code, versionNumber, format }`) cho **cả ba** định dạng; thêm vào `audit-action-catalog-core.types.ts` (cuối).
- **Test:** `policy-document-pdf.spec.ts`: bytes bắt đầu `%PDF-`; chính sách dài ⟹ `getPageCount() ≥ 2` (đọc lại bằng `PDFDocument.load`); chữ có dấu tiếng Việt và ký tự `ỹ`, `ữ` không ném; `policy-document.policy.spec.ts`/controller: `format=pdf` ⟹ header đúng; `format=docx` ⟹ **assert `VALIDATION_ERROR`**; bản không xuất bản ⟹ **assert `POLICY.NOT_PUBLISHED` (409) hiện có**.
- **AC-5.1:** tải `POL-MF1` dạng PDF mở được bằng trình đọc PDF thường, hiển thị đúng tiếng Việt, đủ các mục như bản HTML (kiểm tay một lần trên môi trường dev sau deploy).

---

## S6. Luật K1 (L4)

| # | Hành vi đúng | Thiết kế | Test |
| --- | --- | --- | --- |
| K-1 | **Bỏ K1 năm:** khai/sửa gói `K1` với `referenceCommitmentMonths = 12`, hoặc đổi gói đang có 12 sang `K1` ⟹ từ chối | `PLAN.K1_ANNUAL_NOT_OFFERED` (422) ở `PlanService` declare/update (luật thuần trong `plan.policy.ts`); DTO mô tả "K1: chỉ 1" | spec plan: 3 ca ⟹ **assert `K1_ANNUAL_NOT_OFFERED`**; K2 với 12 ⟹ qua |
| K-2 | **Dữ liệu K1 năm cũ giữ nguyên** (gói, Request, hóa đơn chia 12 tháng chạy như cũ — `isK1Annual`, `splitK1AnnualInvoice` không sửa); seed không có | không sửa; §10 Q-5 | — |
| K-3 | **K1 tháng 1–12 tháng** mỗi Request và mỗi lần *tiếp tục*; không *Dùng lâu dài* | `K1_TERM_LIMIT_MONTHS` 9 ⟹ **12**; chú thích `termRuleOf`; message `requests-need.messages.ts` (1 tới 12); mô tả `access-request.dto.ts`; mô tả `demo-fixture.types.ts` | `term-limit.spec.ts`: 12 ⟹ null, 13 ⟹ `TERM_MONTHS_OUT_OF_RANGE`; sửa các spec đang assert `maxMonths: 9` thành 12 (đổi luật có chủ đích, ghi D-n trong PROGRESS) |
| K-4 | Nội dung chính sách `POL-MF1` (mục 5, 6, checklist "1–9 tháng") | **không sửa code** (`policies/initial/pol-mf1.types.ts` là nội dung khởi tạo): Super Admin sửa qua luồng nháp ⟹ xuất bản (quyết định *Chính sách*); ghi vào §8 | — |

AC-6.1: `POST /access-requests` K1 `termMonths: 12` ⟹ 201; `13` ⟹ 422 `TERM_MONTHS_OUT_OF_RANGE` với `maxMonths: 12`. AC-6.2: `POST /plans` K1 + `referenceCommitmentMonths: 12` ⟹ 422 `PLAN.K1_ANNUAL_NOT_OFFERED`.

---

## S7. Seed (L5, bước riêng, file riêng)

- **Hành vi đúng:** sau `seed:reset` (ngày D0) có đủ tác vụ ở 4 trạng thái, mỗi trạng thái 2–3, ngày tương đối; có tác vụ K1 và 1 lô K4 có tác vụ; **không** tạo hồ sơ `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT`; seed chạy lại không đổi số.
- **Cơ chế lùi ngày** (tiền lệ `DemoAccountsApi.backdatePlacement`): `DemoAccountsApi.backdateSubscription(organizationId, subscriptionId, days, attribution)` ⟹ gọi `LocalDemoSubscriptionApi.backdateCreatedAt` (mới,
  `catalog/public/local-demo-subscription.api.ts` + `catalog/subscription/local-demo/subscription-backdate.repo.ts`), chỉ cho thuê bao **tạo hôm nay**, lùi `created_at` đúng `days`; audit `DEMO_DATASET.SUBSCRIPTION_BACKDATED`
  (actor `OPERATOR`, before/after `createdAt`); thuê bao không tạo hôm nay ⟹ từ chối, không đổi (giống `DemoPlacementNotBackdatableError`). Không đổi `startDate`, `renewalDate` (seat-tháng, điểm điều chỉnh không đổi).
- **Bước `demo.invoice-period-tasks`** (file `src/cli/seed/steps/demo-invoice-period.steps.ts`, dữ liệu `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts`, đăng ký sau `demo.purchase-invoices`):
  1. Lùi `created_at` 45 ngày cho **Canva, Adobe, GitHub, Jira, Figma** (không đụng M365, ChatGPT, Slack, Zoom, Google Workspace — dùng ở kịch bản khác; danh sách chốt lại khi rebase lên seed tool-vendor).
     Với ngày gia hạn D0+20 ⟹ mỗi thuê bao có 2 kỳ: D0+20−1 tháng (≈ D0−10) và D0+20−2 tháng (≈ D0−41).
  2. Gọi `RequestsInvoiceTaskApi.sweepNow()` (HĐ-3) ⟹ tác vụ mở.
  3. Nộp hóa đơn (IT phụ trách, qua API) cho kỳ ≈D0−41 của **Canva, Jira** ⟹ *đã đóng* (2); nộp rồi Finance trả lại kỳ ≈D0−41 của **Adobe, GitHub** ⟹ *mở lại do bị trả* (2); `sweepNow()` lần nữa.
  4. Kết quả: *quá hạn* = kỳ ≈D0−10 của Canva, Adobe, GitHub, Jira (4) + lô `m365-office-stock` (K4); *trong hạn* = Figma kỳ ≈D0−10 (hạn theo kỳ kế, T-3) + Request K1 R39, R54 (cấp ngày D0) (3).
  Số hóa đơn `W9-INV-<APP>-<YYYYMM>`, `servicePeriodMonth` = tháng của kỳ, `issuedOn` = D0; chạy lại tìm theo số, không tạo trùng.
- **Test:** spec cạnh `demo-invoice-period.steps.ts` (chế độ `plan` không gọi API ghi; tính tháng của kỳ từ ngày tương đối đúng cho D0 = 07/12/2026 và D0 = 31/01/2027); `demo-accounts.api` spec: từ chối thuê bao không tạo hôm nay.
  Cập nhật `seed-rerun.integration-spec.ts` (thêm số `invoiceTasks` theo trạng thái) — chạy trên CI.
- **AC-7.1:** sau seed, `GET /invoice-tasks` của Finance: `OPEN` quá hạn ≥ 4, `OPEN` trong hạn ≥ 3, `DONE INVOICED` = 2, tác vụ từng bị mở lại = 2 (audit `INVOICE_TASK.REOPENED` = 2), K4 = 1; seed chạy lại không đổi các số này.

---

## 8. Tài liệu (liệt kê, không sửa trong gói code)

| Tài liệu | Sửa gì |
| --- | --- |
| Docs `Decisions/project-decisions.md` — **QĐ mới `QĐ-121a…`** (Owner 04/12, chưa GVHD) | (a) Tác vụ nộp hóa đơn mỗi kỳ K2, mỗi tháng K1, mỗi lô K4: mở ngày thanh toán/ngày mua, hạn ngày LV thứ 5 (**hằng số** — hết mâu thuẫn `QĐ-111x`/`QĐ-115an`), *hãng xuất hóa đơn sau* theo kỳ kế / 95 ngày, người nhận theo `QĐ-118d`/`118f`, chờ + báo Super Admin, đóng khi nộp, mở lại khi bị trả, không đóng tay, bật lần đầu tạo cho kỳ đang bị cờ; **sửa câu "Gói tháng không có tác vụ gia hạn" của `QĐ-111x`** (vẫn không có tác vụ *gia hạn*; có tác vụ *nộp hóa đơn*); thay `QĐ-114am` (thông báo ⟹ tác vụ + thông báo). (b) Bỏ K1 năm; K1 1–12 tháng (sửa `QĐ-111i`, `QĐ-116ad`/`QĐ-116al` thành lịch sử, `K1_TERM_LIMIT_MONTHS`). (c) Hóa đơn lần mua seat chỉ IT phụ trách thuê bao nộp và nhận nhắc. (d) Kỳ có hóa đơn: bỏ hóa đơn lần mua seat, nhiều dòng phải đủ dòng; hủy ⟹ không sinh kỳ sau; cờ `OUTSIDE_TERM` cho hóa đơn thuê bao; chặn hóa đơn cả kỳ trùng. (e) Giá dòng có tháng hiệu lực (I-1), seat ở ngày thanh toán (I-2), dòng *Chênh thời điểm* (I-3). (f) `SBF-11a` giữ, thuộc PP-3; nhánh `OUT_OF_PROCESS_SUSPECTED` ⟹ `SBF-08` giữ code tới gói deprecation |
| BRD | `FR-1.3`(7) (K1 chỉ tháng, 1–12), `FR-2.8`, `FR-5.8` (K1 năm thành lịch sử; tác vụ kỳ), `FR-5.1`(1) (dòng đối chiếu), `FR-5.13`(4) + phụ lục bảo vệ I-4 (thuế/phí K2 ở kho, Finance thấy riêng), `FR-5.8`(2) + M-1 (credit chỉ trừ vào hóa đơn sau; credit memo riêng sau demo); bảng thông báo (3 mã mới); thuật ngữ *tác vụ nộp hóa đơn* |
| `Diagrams/supporting-business-flows/SBF-19*.md` + `.drawio` | dòng 65 *Kỳ chưa có hóa đơn* ⟹ tác vụ + thông báo; bước nộp: người nộp hóa đơn lần mua seat; cờ `OUTSIDE_TERM` cho thuê bao; chặn hóa đơn cả kỳ trùng |
| `SBF-20*.md` + `.drawio` | nhánh hủy ⟹ thuê bao không sinh kỳ sau; tác vụ nộp hóa đơn mỗi kỳ; lô K4 mới ⟹ tác vụ |
| `SBF-11a` | ghi thuộc PP-3; nhánh chuyển `SBF-08` khi nghi ngoài quy trình: giữ trong code, bỏ khỏi sơ đồ khi gói *bỏ Shadow IT* sửa |
| `Requiments/giai-thich-thoi-gian-dung.md` | bỏ chữ "Code hôm nay: 1–9" sau khi L4 merge |
| Chính sách `POL-MF1` (nội dung, không code) | mục 5, 6 và checklist: K1 1–12 tháng, không gói năm — Super Admin sửa qua nháp ⟹ xuất bản |
| FE `Docs/Figma UI-UX/API-Integration` | `flows/purchase-invoice.md` (tác vụ, P-12, P-14), `flows/license-lots.md` (tác vụ lô), `flows/subscription-and-stock.md` (hủy ⟹ hết kỳ), `flows/policies-checklist.md` (`format=pdf`), `flows/paid-access-request.md` (K1 1–12), `reference/purchases-reconciliation.md`, `reference/dashboards.md` (2 ô mới), `reference/budgets.md` (`spendTimingDifference`), `reference/catalog-plans-subscriptions.md` (`K1_ANNUAL_NOT_OFFERED`, giá dòng có tháng hiệu lực), `reference/policies-templates.md`, `catalog/errors.md`, `catalog/notifications.md`, `catalog/audit-actions.md`, `roles/it-admin.md`, `roles/finance.md`, `enums.md`, `changes/2026-12-0x-invoice-period.md` + `CHANGELOG.md` |

---

## 9. Sau demo (chỉ ghi)

F-5 (gói năm gia hạn trễ: kỳ mới tính từ `startDate`, kỳ cũ giữ phần chưa hóa đơn) · P-15 (lô K4 vào danh sách cờ) · P-17 (gói quý kiểm trùng theo cả kỳ; hóa đơn nhiều tháng) · P-14 phần 2 (so tên hãng AI đọc với hãng thuê bao) ·
I-4 (dòng thuế/phí ước tính của kho trong số liệu nền, ~2 giờ) · M-1 (credit memo, ~3–4 giờ) · M-2…M-5 · D-1 (ngày đóng dòng khi hủy gói tháng có `endDate`) · dùng giá theo tháng (I-1) cho số kỳ vọng và cho tính lại seat-tháng tháng cũ (§10 Q-3) ·
gỡ nhánh `OUT_OF_PROCESS_SUSPECTED` ⟹ `SBF-08` (deprecation).

---

## 10. Câu hỏi Owner (PLAN code theo khuyến nghị)

| Mã | Câu hỏi | Phương án | Khuyến nghị |
| --- | --- | --- | --- |
| Q-1 | Lô K4 **có sẵn** lúc bật có tác vụ không? | A. Mọi lô mua trong 12 tháng gần nhất chưa có hóa đơn. B. Chỉ lô tạo sau ngày bật. | **A** (cửa sổ 12 tháng = cửa sổ tháng hóa đơn ±12; seed `m365-office-stock` hiện tác vụ) |
| Q-2 | Audit tải chính sách: hôm nay **không** ghi (chỉ có chữ trong mô tả route) | A. Ghi `POLICY.DOCUMENT_DOWNLOADED` cho cả `md`/`html`/`pdf`. B. Không ghi, sửa chữ mô tả. | **A** (đúng lời Owner "cùng audit"; 1 lệnh ghi) |
| Q-3 | Seat-tháng tính lại một tháng cũ (đóng quý gọi `chargeMonth`) sau khi sửa giá dòng | A. Giữ như cũ (giá hiện tại) — đúng lời "seat-tháng phòng như cũ". B. Dùng giá theo tháng. | **A** trước demo; B sau demo |
| Q-4 | Gói năm *hãng xuất hóa đơn sau*: 95 ngày lấy từ đâu | A. Tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS` (mặc định 95, `QĐ-115p`). B. Hằng số 95. | **A** (một con số cho cả lần mua seat và kỳ; không tham số mới) |
| Q-5 | Gói/Request K1 năm cũ | A. Chạy tiếp như cũ (lịch sử). B. Chặn Request mới trên gói K1 năm cũ. | **A** (không có dữ liệu ở seed/dev; ít code) |
| Q-6 | I-2 áp cho chu kỳ nào | A. Mọi chu kỳ có ngày lưới trong tháng dịch vụ. B. Chỉ tháng. | **A** (cùng luật `QĐ-116av`; quý/năm cũng đọc sổ ngày đầu kỳ) |
| Q-7 | Người nhận tác vụ của lô K4 mua cho Request | A. IT đang làm cho phòng của Request (người nộp được hóa đơn hôm nay). B. IT phụ trách lô. | **A** (B sẽ giao việc cho người bị từ chối nộp nếu khác người) |
| Q-8 | Request K1 nhóm | A. Một tác vụ mỗi Request mỗi tháng (như cờ). B. Mỗi người. | **A** |

## 11. Chưa xác minh

- Thành phần `totals.spent` của tóm tắt năm và tóm tắt có bị lọc theo phòng người gọi không (S4.3).
- Facade catalog `budgets` dùng để đọc dòng trong `SharedPoolLineFactsService` (S4.1) và trường `referenceCommitmentMonths` trong kết quả `findPlanSeatTargets` (S2.4).
- `ledgerOpenedOn` null với dòng đã có seat (S2.1 định nghĩa dòng còn sống) — L2 kiểm trên dữ liệu seed.
- Seed tool-vendor có sửa `seed-run.ts`, `demo-run.types.ts`, `seed-steps.ts`, `demo-accounts.api.ts` không (S7) — kiểm khi rebase.
- Tool-vendor có thêm migration sửa `catalog.prisma`/`requests.prisma` không (chỉ biết mốc `20261226*`).
- Ngày nghỉ trong lịch seed quanh D0−41…D0 (số tác vụ quá hạn phụ thuộc lịch).
- Không chạy test, không chạy seed; mọi khẳng định từ đọc code.
