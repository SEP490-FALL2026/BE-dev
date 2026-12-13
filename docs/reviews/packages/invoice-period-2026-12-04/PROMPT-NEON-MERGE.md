Người làm: **một chat Neon** (Owner dán) — ghép và hoàn thiện cả 7 lane gói _hóa đơn từng kỳ_ trên **một nhánh tích hợp**

# PROMPT NEON-MERGE — nhánh tích hợp `feat/invoice-period-all`: đưa 7 lane vào theo thứ tự, sửa theo review, làm nốt T1a.7 / T1b.6 / T5B.3 (05/12/2026, bản 2 — luồng Owner 05/12)

## 0. Bối cảnh

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL), repo BE chính `D:/FPT/FALL2026/Code/BE-dev-software-license-management`.
Gói _hóa đơn từng kỳ_ đã code xong 7 lane trên 7 nhánh `origin/feat/invoice-period-*`. Hai review độc lập vừa xong, **đọc cả hai trước khi làm**:
`docs/reviews/packages/invoice-period-2026-12-04/REVIEW-CODE-R1-opus.md` (L3, L2, L5A; việc sửa ở §4) và `REVIEW-CODE-R2-opus.md` (L1a, L1b, L4, L5B; việc sửa ở §3, bảng phát hiện ở §2).

**Cách ghép (Owner 05/12):** bạn làm **hết cả gói trên một nhánh tích hợp** `feat/invoice-period-all` tách từ `origin/dev`. Không có merge từng lane, không có PR từng lane.
Đưa lane vào **đúng thứ tự** **L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L4 ⟹ L5B**. Với mỗi lane: rebase commit của lane lên đầu nhánh tích hợp (giữ commit của lane, giải xung đột theo §5), fast-forward nhánh tích hợp,
rồi sửa theo review của lane đó **ngay trên nhánh tích hợp** (commit riêng, message có tên lane). Xong cả gói: ghi `PACKAGE READY`, **điều phối** review rồi mở **một** PR `feat/invoice-period-all` ⟹ `dev`; **Owner** merge.
Demo hội đồng 07/12; mục tiêu `PACKAGE READY` trong ngày 05–06/12.

| Lane | Nhánh nguồn (chỉ đọc, **không** push/force-push) | Sha lúc review | Việc trong nhánh tích hợp |
| --- | --- | --- | --- |
| L3 tiền | `origin/feat/invoice-period-money` | `b488dc76a` | đưa vào, không sửa |
| L2 kỳ | `origin/feat/invoice-period-rules` | `61c262b71` | M-L2-1…4 (M-L2-5 tùy chọn) |
| L5A nộp | `origin/feat/invoice-period-submit` | `b15ddedfb` | P-14 tự gia hạn (Owner 05/12), M-L5A-2 |
| L1a tác vụ | `origin/feat/invoice-period-task` | `d5ba9cbbc` | T1a.7 (F-4), F-7, F-3 |
| L1b đọc tác vụ | `origin/feat/invoice-period-task-read` | `0d225e910` | **2 Critical** F-1, F-2 (+T1b.6), F-5, F-3, F-14 |
| L4 K1 + PDF | `origin/feat/invoice-period-k1-pdf` | `16e8d8f34` | F-6, F-12 |
| L5B seed | `origin/feat/invoice-period-seed` | `6728bc130` | T5B.3, F-9, F-10 |

Nếu `git rev-parse --short=9 origin/feat/invoice-period-<x>` khác sha trên ⟹ nhánh lane đã có commit mới sau review: **dừng**, ghi `WAITING <lane> branch moved`, báo điều phối.

Tài liệu: SPEC/PLAN 1.3a (`docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`, `PLAN.md`), prompt lane cũ `PROMPT-CHAT-{A,B,C}*.md` (chi tiết T1a.7, T1b.6, T5B.3 — **chỗ đặt file T1a.7 trong prompt cũ đã sai, theo F-4 ở dưới**),
`docs/reviews/coordinator/2026-12-04b/DECISIONS.md` (mục "Gói hóa đơn kỳ — Owner chốt trong chat coder L3": D-2/D-3 của L3, P-14 tự gia hạn; mục "Nợ sau demo" — **không** làm các việc trong bảng đó).

## 1. Skill Preflight (đầu chat; ghi tên + mục đích ở đầu log)

`superpowers:executing-plans` (quy trình), `superpowers:test-driven-development` + `agent-skills:incremental-implementation` (chuyên đề), repo `be-quick-check` (`.claude/skills/be-quick-check/SKILL.md`), `superpowers:verification-before-completion`. Đọc đủ `SKILL.md` trước khi làm.

## 2. LUẬT CỨNG

Áp nguyên **LUẬT CỨNG 1–11 của `PLAN.md`** (mục "LUẬT CỨNG"), với các điểm thay/thêm sau:

- **Thay LUẬT CỨNG 6:** chỉ push **`feat/invoice-period-all`**. **Không** push/force-push 7 nhánh lane (giữ làm bằng chứng), **không** mở PR, **không** push `dev`/`main`, **không** merge. Nhánh tích hợp **chỉ thêm commit** — không rebase lại commit đã push, không `--force`/`--force-with-lease` trên nó.
- **Thay `PROGRESS-<lane>.md` ở LUẬT CỨNG 1/8:** mọi D-n và quyết định tự chọn ghi vào `docs/reviews/packages/invoice-period-2026-12-04/OVERNIGHT-DECISIONS-MERGE.md` trong nhánh tích hợp (D-n ghi lane + tên test nếu đổi kỳ vọng).
- Chỉ sửa theo review (R1 §4, R2 §3) và DECISIONS. Sửa nghiệp vụ ngoài đó ⟹ không làm, ghi D-n. Đổi kỳ vọng test cũ chỉ khi đúng luật mới, ghi D-n kèm tên test.
- **Trần 25 file/thư mục** (`module-layout.gate-spec.ts`, chỉ áp cho `src/modules/**`): `requests/purchase-invoice/` và `catalog/public/` **đã đủ 25** ⟹ **không tạo file mới** ở hai thư mục này (test mới thêm vào spec sẵn có, hoặc đặt file ở thư mục con đã nêu trong việc).
- `test:http` / `test:integration` / e2e **không** chạy trên máy (LUẬT CỨNG 5): spec HTTP/integration mới (M-L5A-2, F-14, T5B.3) chỉ kiểm bằng CI ở §6.

## 3. Chuẩn bị và cách đưa một lane vào

7 nhánh lane đang checkout ở worktree cũ `D:/FPT/FALL2026/Code/invoice-l{1a,1b,2,3,4,5a,5b}` ⟹ **không** dùng, **không** sửa các worktree đó; chỉ đọc nhánh lane qua `origin/…`.

**Một lần, đầu chat** (PowerShell hay Git Bash đều được; đường dẫn tuyệt đối):

```bash
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add --no-track -b feat/invoice-period-all D:/FPT/FALL2026/Code/invoice-all origin/dev
cd D:/FPT/FALL2026/Code/invoice-all
```

Rồi: chép `.env` từ repo BE chính sang `D:/FPT/FALL2026/Code/invoice-all/.env` (không mở/in nội dung), `git check-ignore .env` phải in ra `.env`; `pnpm install --frozen-lockfile`; ghi `START base=<sha origin/dev>` vào log.

**Mỗi lane `<x>`** (trong `D:/FPT/FALL2026/Code/invoice-all`, đang ở `feat/invoice-period-all`, cây sạch):

```bash
git fetch origin
git switch -c tmp/<x> origin/feat/invoice-period-<x>
git rebase feat/invoice-period-all
#   L1b thay dòng trên bằng:  git rebase --onto feat/invoice-period-all f5186e5f2
#   xung đột ⟹ giải theo §5, git add <file>, git rebase --continue
git switch feat/invoice-period-all
git merge --ff-only tmp/<x>
git branch -D tmp/<x>
```

- `f5186e5f2` = commit **chung cuối cùng** của L1a và L1b (L1b tách từ đây; đã kiểm `git merge-base origin/feat/invoice-period-task origin/feat/invoice-period-task-read` = `f5186e5f2`). `--onto` chỉ chép **5 commit riêng của L1b** (`1ab079f3a … 0d225e910`) lên nhánh tích hợp đã có L1a; các commit L1a cũ không bị chép lại.
- Sau fast-forward: L3 và L1a có model Prisma mới ⟹ `pnpm prisma:validate && pnpm prisma:generate` (không `migrate`, không chạm DB). Mọi lane: `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes`; có diff thì commit `chore(<lane>): regenerate openapi and architecture docs` (không sửa tay, không ghép số bằng tay).
- Rồi làm việc sửa của lane ở §4 (commit riêng, tiếng Anh, có tên lane, vd `fix(invoice-period): L2 review M-L2-1 next grid payment date`), regenerate lại nếu code đổi route/module.
- Kiểm theo §6, `git push` (lần đầu `git push -u origin feat/invoice-period-all`), ghi log `LANE <x> IN sha=<HEAD> fixes=<mã> quick=<kết quả>`.

## 4. Việc theo lane (đúng thứ tự)

### L3 — không sửa

Đưa vào theo §3, regenerate, kiểm §6, `LANE L3 IN`.

### L2 — R1 §4 "L2"

1. **M-L2-1:** `purchase-invoice-missing-periods.policy.ts`: thêm `nextPaymentDate: BusinessDate | null` vào `PaymentPeriod` do `subscriptionPaymentPeriods` sinh (`addMonths(anchor, (at + 1) * months)`; null cho Request); `periodDueDate` dùng `nextPaymentDate` thay cho `addMonths(paymentDate, 1|3)` ở nhánh tháng/quý; truyền qua `RichUnpaidPeriod` ở `unpaidOfSubscription`. Test (spec sẵn có): tháng, mốc 31/01, kỳ 28/02 ⟹ hạn = ngày làm việc thứ 5 tính từ 31/03; giữ 2 ca cũ (27/11 ⟹ 27/12; 31/01 ⟹ 28/02).
2. **M-L2-2:** `purchase-invoice-missing-periods-query.service.ts`: truyền `tx` vào `organizationReads.getOrganization(tx)`, `organizationReads.businessToday(new Date(), tx)`, `grants.listHeldSeatsOfRequests(roots, today, tx)` (2 chỗ), `catalog.findPlanSeatTargets(ids, tx)`; `getNonWorkingDates` không nhận `tx` thì giữ. Spec: assert `listHeldSeatsOfRequests` trong `periodStates` nhận đúng `tx`.
3. **M-L2-3:** bỏ dòng `closedReason === 'REMOVED'` trước khi tính `endsOn` (cả `endsOnOfPaidTermLines` ở `catalog/subscription/period/subscription-period.service.ts` lẫn khối `endsOn` trong `stateOfSubscriptionPeriod` của query service; `PaidTermRow.lines`/`PeriodLine` cần `closedReason`). Gộp thành **một** hàm thuần dùng chung, không viết luật hai lần; đặt ở **file sẵn có** mà cả catalog và requests import được (gợi ý: `catalog/public/subscription-line-price.policy.ts`, spec theo tiền lệ D-8 của L3) — **không** tạo file mới ở `catalog/public/` hay `purchase-invoice/`. Test: chỉ toàn dòng `REMOVED` ⟹ `null`; có dòng sống ⟹ `null`; mọi dòng không-REMOVED đã đóng ⟹ max `closedOn`.
4. **M-L2-4:** sửa `OVERNIGHT-DECISIONS-L2.md` mục 1, 3 cho đúng code (không có `subscription-paid-term.repo.ts`; code ở `subscription.repo.ts` và `subscription-period.service.ts`).
5. (Tùy chọn, < 30 phút) **M-L2-5:** assert `completedTermGrants` được gọi với `maxTermMonths: K1_TERM_LIMIT_MONTHS`.

### L5A — P-14 tự gia hạn + M-L5A-2

1. **P-14 (Owner 05/12, DECISIONS):** thuê bao `autoRenew = true` đã qua `endDate` mà **chưa có bản ghi kỳ kế** ⟹ tháng sau `endDate` coi là **trong kỳ**, **không** gắn `OUTSIDE_TERM`.
   - Dữ kiện "có kỳ kế" **đã được đọc sẵn**: `CatalogPricingApi.getPurchaseFacts` (và `SubscriptionPeriodApi.getPurchaseFacts` ⟹ `SubscriptionPeriodService.purchaseFacts`) gọi `SubscriptionPeriodRepo.successorPoolFactsOf` (bản ghi có `renewedFromId` = thuê bao) rồi truyền vào `toSubscriptionPurchaseFacts(record, successor)`; chỉ chưa xuất ra. **Không** thêm hàm/query mới ở facade, **không** query bảng catalog từ requests.
   - Catalog: thêm trường **tùy chọn** `hasSuccessor?: boolean` vào `SubscriptionPurchaseFacts` (`catalog/public/subscription-period.types.ts`, có JSDoc); `catalog/subscription/period/subscription-purchase-facts.mapper.ts` gán `hasSuccessor: successor !== undefined`; spec mới cạnh mapper `subscription-purchase-facts.mapper.spec.ts` (có/không kỳ kế; `endExclusive` giữ nguyên như cũ). Để **tùy chọn** để không phải sửa fixture ở `licensing/subscription-renewal/*` (vùng cấm PLAN) và `budgets/*`.
   - Requests: `subscriptionMonthOutsideTerm` (`labels/purchase-invoice-labels.policy.ts`) nhận thêm `hasSuccessor: boolean`; dòng `endExclusive` chỉ áp khi `!autoRenew || hasSuccessor`; dòng `startDate` và dòng `!autoRenew && month > endDate` giữ nguyên. `outsideTermOf` (`subscription-link/purchase-invoice-subscription-link.service.ts`) truyền `hasSuccessor: period.hasSuccessor === true`. **Không** sửa lưới L2.
   - Test (spec sẵn có): autoRenew + không kỳ kế (`endExclusive = endDate + 1`), tháng sau `endDate` ⟹ `false`; autoRenew + có kỳ kế (`endExclusive` = ngày bắt đầu kỳ kế) ⟹ tháng ≥ tháng đó `true`, tháng trước `false`; `autoRenew = false` ⟹ như cũ (`true`). Spec subscription-link assert truyền `hasSuccessor`. Ghi D-n trỏ DECISIONS 05/12 (đổi chữ SPEC S3.2).
2. **M-L5A-2:** thêm ca integration AC-3.1 vào `test/integration/requests/purchase-invoice.integration-spec.ts`: nộp hóa đơn cả kỳ tháng X, rồi preview/nộp lần hai tháng X ⟹ 422, `code = PURCHASE_INVOICE.LINE_ALREADY_INVOICED`, `details.lineIds = []` (chạy ở CI, §6).

### L1a — T1a.7, F-7, F-3

- Xung đột rebase dự kiến: `requests.module.ts` (giữ khối L2 + thêm khối L1a cuối), `architecture-boundaries.gate-spec.ts` (giữ cả `SubscriptionLinePrice` và `InvoiceTask`).
- **T1a.7 theo F-4:** tạo `src/modules/requests/purchase-invoice/period-coverage/invoice-period-source.service.ts` (`InvoicePeriodSourceService implements InvoicePeriodSource`) + spec cạnh file: `unpaidPeriods(tx)`, `periodStates(keys, tx)` chuyển tiếp sang `PurchaseInvoiceMissingPeriodsQueryService`; `listLotsPurchasedSince(since, tx)` sang `LicenseLotApi`; khóa map dùng `invoicePeriodKeyOf` của L2; spec assert chuyển tiếp đúng tham số **và** `tx`. Trong `requests.module.ts`: thêm provider và bind `{ provide: INVOICE_PERIOD_SOURCE, useExisting: InvoicePeriodSourceService }`; **xóa** `UNWIRED_INVOICE_PERIOD_SOURCE`. **Không** đặt ở `invoice-task/`, **không** hậu tố `.adapter.ts`.
- **F-7:** chuyển `INVOICE_DUE_WORKING_DAYS` + `invoiceDueDate` sang `src/core/` (vd `src/core/invoice-due.ts` + spec); `purchase-invoice-missing-periods.policy.ts` và `invoice-task.policy.ts` cùng import; xóa `INVOICE_TASK_DUE_WORKING_DAYS`/`invoiceTaskDueDate` trùng (spec cũ chạy lại xanh, không đổi số).
- **F-3 (bước 1):** chạy `pnpm test:scripts`; sửa `scripts/verify/capability-graph.test.mjs` theo **kết quả thật** (dự kiến 52 ⟹ 53; danh sách cô lập giữ `['status']` nếu `invoice-task` đã được `purchase-invoice` import qua T1a.7, nếu vẫn cô lập thì tạm `['invoice-task', 'status']`, ghi D-n), thêm một dòng chú thích lịch sử như các dòng trên.

### L1b — F-1, F-2 + T1b.6, F-5, F-3, F-14 (rebase bằng `--onto f5186e5f2`, xem §3)

- Xung đột: file chung `invoice-task/*` (đã có trong L1a), migration, prisma, `audit-action-catalog-requests.types.ts` ⟹ **lấy bản đang có trên nhánh tích hợp** (bản L1a); **giữ mọi file mới của L1b** (`invoice-task-reconcile.service.ts`, `invoice-task-read/*`, `public/local-demo-invoice-task.api.ts`, …).
- **F-1 (Critical):** bỏ `providers: [InvoiceTaskQueryService]` ở `requests-http.module.ts`; đưa `InvoiceTaskQueryService` vào `HTTP_FACING_SERVICES` của `requests.module.ts`.
- **F-2 (Critical) + T1b.6:** bỏ `@Optional()` và `?.` ở `PurchaseInvoiceSubmissionService` và `PurchaseInvoiceConfirmationService`; giữ **property injection bắt buộc** (để không vượt `max-params: 8`): `@Inject(InvoiceTaskReconcileService) private readonly invoiceTasks!: InvoiceTaskReconcileService;`. Đăng ký `InvoiceTaskReconcileService` trong providers của `requests.module.ts`. Spec: assert `afterInvoiceChanged` được gọi với đúng `tx` (cả nộp, nộp lại, trả lại).
- **F-5:** `notification-target.policy.ts`: `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED: route('invoiceTaskGet', { id: 'taskId' })` trong `TARGET_BY_CODE`; `ROUTE_READERS.invoiceTaskGet = ['IT_ADMIN', 'FINANCE', 'SUPER_ADMIN']`; chạy `notification-target.policy.spec.ts`.
- **F-3 (bước 2):** `invoice-task-read` vào hàng L3 của `src/modules/requests/README.md`; `capability-graph.test.mjs` theo kết quả thật (dự kiến 54, cô lập `['status']`); `pnpm test:scripts` xanh.
- **F-14:** `test/http/requests/invoice-tasks.http-spec.ts`: IT chỉ thấy tác vụ của mình; IT khác `GET /:id` ⟹ 404 `INVOICE_TASK.NOT_FOUND`; Finance thấy hết; `pageSize=101` ⟹ 422 `VALIDATION_ERROR`; `overdue=true`; AC-1.2: `POST /purchase-invoices` ⟹ tác vụ `DONE INVOICED`, `POST /:id/return` ⟹ `OPEN` (cùng request).
- `openapi:export` (chỉ thêm 2 operation `invoiceTaskList`/`invoiceTaskGet` + 2 ô dashboard), `arch:graph`, `arch:routes`.
- **CI mốc giữa** (§6) trên nhánh tích hợp sau L1b; đỏ thì sửa tới xanh rồi mới sang L4. Log `CI MID sha=… run=… jobs=…`.

### L4 — F-6, F-12

- Xung đột dự kiến: `requests/README.md` (khác hunk, giữ dòng của cả hai), `openapi.json` (§5).
- **F-6:** ở update gói (`plan.service.ts` quanh `assertK1MonthlyOnly`), chỉ từ chối khi **chuyển vào** K1 + 12: `next.provisioningType === 'K1' && next.referenceCommitmentMonths === 12 && !(current.provisioningType === 'K1' && current.referenceCommitmentMonths === 12)`; declare giữ nguyên. 3 test: sửa tên/ghi chú/giá gói K1 năm cũ ⟹ 200; K2+12 ⟹ K1 ⟹ 422 `PLAN.K1_ANNUAL_NOT_OFFERED`; K1+1 ⟹ 12 ⟹ 422. (Chặn đổi 12 ⟹ 1 của gói K1 đang có quyền: **không** làm, ghi D-n hỏi Owner.)
- **F-12:** chữ lỗi "Số tháng sử dụng phải là số nguyên từ 1 đến 12." (vi; en tương ứng; `rawEnDefaults` theo).

### L5B — T5B.3, F-9, F-10

- Xung đột dự kiến: `module-graph.gate-spec.ts` (giữ cả `LocalDemoInvoiceTaskApi` và `LocalDemoSubscriptionApi`).
- **T5B.3:** `seed.command.ts` `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)`; README `shared-demo-v5` mục cuối (+2 `SUBMITTED`, +2 `RETURNED`, tập tác vụ, "sau `seed:reset` khởi động lại API và chờ lượt quét đầu ~5 phút"); `test/integration/installation/seed-rerun.integration-spec.ts` `{ CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4 }` + tập khóa tác vụ.
- **F-9:** thiếu writer ⟹ `conflict` (không `present`), theo mẫu `budget-lite-stock.steps.ts`; spec.
- **F-10:** `selectSeedPeriods` ưu tiên tháng của hóa đơn `W9-INV-<APP>-YYYYMM` đã có cho vai trò P3/P2, chỉ chọn từ `missing-periods` cho vai trò còn thiếu; `specInvoicesSatisfied` so theo tháng; ca spec "lần 1 dừng sau Canva P3".
- Seed **không** tạo gói `K1` năm mới (Owner). **Không** chạy `seed:reset` trên VPS/dev: AC-7.1 sau merge + deploy do điều phối kiểm.

### Kết thúc

1. `git fetch origin`; nếu `origin/dev` đã có commit mới sau `START base`: `git merge --no-edit origin/dev` vào nhánh tích hợp (không rebase lại gói), giải xung đột theo §5 (xung đột ngoài bảng ⟹ `git merge --abort`, `WAITING package for dev conflict <file>`, báo điều phối), regenerate, kiểm §6.
2. **CI cuối** (§6) trên nhánh tích hợp; đỏ thì sửa tới xanh.
3. Log `PACKAGE READY sha=<HEAD> ci=<run id>` + danh sách D-n. Dừng; điều phối review và mở PR.

## 5. Xung đột rebase (R1 §5, R2 §4)

Trong `git rebase`, `--ours` = phía nhánh tích hợp (đích), `--theirs` = commit của lane đang chép.

| File | Cách giải |
| --- | --- |
| `openapi.json`, `docs/generated/*` | `git checkout --ours -- <file>`, `git add`, `git rebase --continue`; xong rebase chạy `pnpm openapi:export` / `arch:graph` / `arch:routes` rồi commit (§3) |
| `requests.module.ts` | giữ mọi khối (L2, L1a, L1b); không thêm chú thích dài (sát `max-lines` 500) |
| `architecture-boundaries.gate-spec.ts`, `module-graph.gate-spec.ts` | giữ cả hai dòng |
| `requests/README.md` | giữ dòng của cả hai lane |
| `invoice-task/*`, migration, prisma (L1b) | lấy bản đang có trên nhánh tích hợp (bản L1a); giữ file mới của L1b |
| Khác | `git rebase --abort`, `git switch feat/invoice-period-all`, `git branch -D tmp/<x>`, ghi `WAITING <lane> for conflict <file>`, báo điều phối |

## 6. Kiểm, CI, log

- **Sau mỗi lane** (sau regenerate + việc sửa): đủ 7 bước `be-quick-check` (jest theo từng file đã sửa **và** từng spec của lane vừa vào có file bị xung đột), thêm `pnpm arch:docs:check` và `pnpm test:scripts` (nhanh; chính hai bước này làm CI L1a đỏ trước đây).
- **CI GitHub** chỉ 2 lần: **sau L1b** (mốc giữa) và **sau L5B/kết thúc** (cuối): `git push` ⟹ `gh workflow run ci.yml --ref feat/invoice-period-all` ⟹ lấy run id bằng `gh run list --workflow ci.yml --branch feat/invoice-period-all --limit 1 --json databaseId,headSha` (kiểm `headSha` = `git rev-parse HEAD`) ⟹ `gh run watch <id>` ⟹ `gh run view <id> --json jobs` đọc **từng job** (`quality`, `http-contract`, `integration`, `integration-inband`, `e2e-smoke`). Chỉ ghi xanh khi mọi job `success`; đỏ ⟹ sửa (commit mới, không force), chạy lại.
- Log ghi thêm vào `D:/FPT/FALL2026/NOTE MD/logs-invoice-merge.txt`: Skill, `START base=…`, mỗi lane `LANE <x> IN sha=… fixes=… quick=…`, D-n, `CI MID sha=… run=… jobs=…`, `PACKAGE READY sha=… ci=…`, `WAITING <…> since <giờ>`. Không ghi "full suite xanh" ngoài kết quả CI đã đọc.

## 7. Dừng khi nào

Chỉ khi: nhánh lane khác sha ở §0; phải xóa test/code chưa duyệt; phải đổi nghiệp vụ ngoài review/DECISIONS; phải push `dev`/`main` hay force-push bất kỳ nhánh nào; thao tác dữ liệu phá hủy (mọi DB không phải Docker local của bạn; không `migrate reset`/`db push`); xung đột ngoài bảng §5; CI đỏ vì lỗi ngoài gói không tự sửa được. Còn lại tự quyết phương án an toàn nhất, ghi `OVERNIGHT-DECISIONS-MERGE.md`.
