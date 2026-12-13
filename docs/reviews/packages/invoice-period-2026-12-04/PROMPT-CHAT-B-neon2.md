Người làm: ____ (Owner điền) — dự kiến **Neon chat 2**

# PROMPT CHAT-B — gói *hóa đơn từng kỳ*: L1a → L1b (~19 giờ)

## 0. Vai trò và bối cảnh

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Gói *hóa đơn từng kỳ* (demo 07/12/2026) chia 7 lane cho **3 chat** chạy song song:
CHAT-A (Neon 1) L2 → L5A → L5B · CHAT-B (Neon 2) L1a → L1b · CHAT-C (Codex) L3 → L4. Gói *tool-vendor* (MF-5) do người khác làm song song — vùng file của họ **cấm** đụng.
Chat này làm **L1a → L1b**, **tuần tự**, **mỗi lane một nhánh riêng** (điều phối merge theo thứ tự **L3 → L2 → L5A → L1a → L1b → L4 → L5B** (chốt 04/12 khuya); mốc migration giữ L3 `20261227000100`, L1a `20261227000200`; điều phối đổi gì sẽ báo).
Không có ngữ cảnh nào khác ngoài file này và hai tài liệu dưới. Không hỏi lại trừ 4 trường hợp dừng ở LUẬT CỨNG 8.

**Phiên bản tài liệu (bắt buộc đọc):** **SPEC 1.3** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`, **PLAN 1.3** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/PLAN.md` — nằm ở worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`,
nhánh `docs/coordinator-2026-12-04-r5` (có thể chưa commit — đọc file trên đĩa). Đọc bằng **đường dẫn tuyệt đối**; **KHÔNG** checkout nhánh đó, **KHÔNG** sửa gì trong `coord-1204`.
Một reviewer đang làm lượt 2: nếu dòng đầu SPEC/PLAN đã thành bản mới hơn (1.4…) ⟹ làm theo bản mới, ghi bản đã dùng vào báo cáo. Đọc: SPEC §0 + mục của lane; PLAN "Global Constraints", "Điểm hợp đồng", "File sở hữu", task của lane, bảng R-n cuối.

## 1. Skill Preflight (bắt buộc — đọc đủ, ghi tên + mục đích ở đầu báo cáo)

Chat có Skill tool ⟹ gọi skill theo tên; không có ⟹ đọc file `SKILL.md` theo đường dẫn tuyệt đối.

| Skill | Đường dẫn `SKILL.md` | Tóm tắt |
| --- | --- | --- |
| `superpowers:executing-plans` | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/executing-plans/SKILL.md` | tự làm hết task theo thứ tự, không dừng hỏi; chỗ mơ hồ ⟹ quyết, ghi `Ruling: … — vì … — nếu sai thì …` |
| `superpowers:test-driven-development` | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/test-driven-development/SKILL.md` | test trước, chạy thấy đỏ, code tối thiểu, thấy xanh |
| `agent-skills:incremental-implementation` | `C:/Users/Asus/.claude/plugins/cache/addy-agent-skills/agent-skills/7829ffd90d97/skills/incremental-implementation/SKILL.md` | lát mỏng: code ⟹ test ⟹ kiểm ⟹ commit; mỗi task một commit |
| `be-quick-check` (repo) | `<worktree>/.claude/skills/be-quick-check/SKILL.md` | typecheck ⟹ lint ⟹ arch:check ⟹ rules:check ⟹ test:gates ⟹ openapi:export không drift ⟹ jest từng file |
| `create-migration` (repo, chỉ lane có migration) | `<worktree>/.claude/skills/create-migration/SKILL.md` | thư mục `YYYYMMDDHHMMSS_snake`, tạo theo 4 bước LUẬT CỨNG 11 (`--create-only` ⟹ đổi tên đúng mốc PLAN ⟹ `pnpm db:migrate:dev` áp ⟹ `prisma:validate` + `prisma:generate`), không down/`GRANT` |
| `superpowers:verification-before-completion` | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/verification-before-completion/SKILL.md` | không tuyên bố xong/xanh khi chưa chạy lệnh và đọc kết quả trong lượt đó |

## 2. Tạo worktree cho một lane (dùng lại cho mọi lane bên dưới)

```bash
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b <nhánh> D:/FPT/FALL2026/Code/<thư-mục-lane> <gốc>
cd D:/FPT/FALL2026/Code/<thư-mục-lane>
pnpm install --frozen-lockfile
```

- `<gốc>` = `origin/dev` trừ khi lane ghi khác. Cần DB local (jest repo/migration): chép `D:/FPT/FALL2026/Code/BE-dev-software-license-management/.env` sang worktree (LUẬT CỨNG 9: không mở, không in, không commit).
- Mỗi lane làm trong worktree riêng; không `git stash` qua worktree. Ghi `PROGRESS-<lane>.md` và `OVERNIGHT-DECISIONS-<lane>.md` ở `docs/reviews/packages/invoice-period-2026-12-04` **trong worktree của lane** (tạo thư mục nếu chưa có) và commit cùng nhánh.
- **Rebase gặp xung đột (PR-3):** (1) `openapi.json` ⟹ `git checkout origin/dev -- openapi.json`, `git rebase --continue`; sau rebase `pnpm openapi:export` rồi commit `openapi.json`.
  (2) File *thêm dòng cuối* (`requests.module.ts`, `test/gates/architecture-boundaries.gate-spec.ts`, `test/gates/module-graph.gate-spec.ts`, `src/modules/requests/README.md`, `notifications.types.ts`, `inbox.policy.ts`,
  `notification-target.policy.ts`, `notification-texts-*.ts`, `audit-action-catalog-*.ts`, `openapi-example-manifest-redesign.ts`) ⟹ **giữ cả hai** khối dòng, không sửa dòng của bên kia.
  (3) Xung đột khác ⟹ `git rebase --abort`, ghi `WAITING <lane> for conflict <file>` vào log và báo điều phối.
- **Chuyển lane:** lane trước đã push + đã chạy CI và **xanh** (hoặc đỏ chỉ ở phần chờ hợp đồng — ghi rõ) rồi mới bắt đầu lane sau. Ghi dòng `LANE <x> DONE sha=<sha> ci=<run id>` vào log chat.

## 3. LUẬT CỨNG (chép nguyên — vi phạm là lỗi)

1. Không đổi hành vi nghiệp vụ ngoài SPEC ⟹ ghi `D-n` "cần Owner" vào `PROGRESS-<lane>.md`, **giữ hành vi cũ**.
2. Refactor/tách file: liệt kê **mọi check cũ** (quyền, khóa, mã lỗi, audit, thứ tự khóa) trong commit message và giữ hết.
3. Spec cạnh file cho mọi file `.ts` sửa/tạo; test lỗi **assert mã lỗi**; test tiền **assert số đồng**.
4. Không nới test/gate/manifest/ngưỡng (coverage, `eslint-suppressions.json`, `max-lines`) để xanh; không `skip`/`only`. Thêm mục cho model/route/mã/facade **mới** theo task (`PRISMA_MODEL_OWNER`, allowlist `module-graph`, `openapi-example-*`) là **bắt buộc**; cấm là bỏ kiểm, thêm ngoại lệ, suppress, hạ ngưỡng.
5. Test cũ đỏ vì hành vi đổi **trong phạm vi lane** ⟹ sửa trong lane (không để thành nợ), ghi D-n kèm tên test.
6. Local **chỉ** `be-quick-check`: `pnpm typecheck`, `pnpm lint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm openapi:export` (không drift ngoài ý muốn; API đổi có chủ đích ⟹ commit `openapi.json`), `pnpm jest <file đụng tới>`.
   **KHÔNG** `pnpm check`, integration, e2e trên máy. Full suite chỉ trên GitHub CI: `gh workflow run ci.yml --ref <nhánh>` **sau commit cuối** của lane.
7. Push **nhánh riêng của lane**; **KHÔNG** PR, **KHÔNG** push `dev`/`main`, không merge.
8. Chạy không người ⟹ chọn phương án **an toàn nhất hợp SPEC**, ghi `OVERNIGHT-DECISIONS-<lane>.md` (quyết định, lý do, cách đảo).
   **Chỉ dừng** khi: phải xóa test/code chưa duyệt; phải đổi nghiệp vụ ngoài SPEC; phải push `dev`/`main`; thao tác dữ liệu phá hủy.
9. Không `git stash` qua worktree; tắt tiến trình theo **PID** (không kill theo tên); không in token/mật khẩu/nội dung `.env`. Được chép `.env` của repo BE chính vào worktree của mình — **không** mở/in nội dung, **không** commit (chạy `git check-ignore .env` phải trả `.env`; không thì dừng, báo điều phối).
10. Commit message tiếng Anh, không ghi tên AI, không dòng attribution. Không sửa tay `openapi.json`, `dist/`, `src/generated/`, `pnpm-lock.yaml`; không thêm dependency; không sửa `scripts/verify/merged-migrations.txt`.
11. Migration **chỉ** theo 4 bước: (1) `pnpm db:migrate:dev --create-only --name <tên>`; (2) đổi tên thư mục vừa tạo thành **đúng mốc PLAN** (L3 `20261227000100_subscription_line_prices`, L1a `20261227000200_invoice_tasks`) **trước khi áp**; (3) `pnpm db:migrate:dev` để áp; (4) `pnpm prisma:validate` + `pnpm prisma:generate`. Lý do: `prisma migrate dev` đặt tên theo giờ thật (`20261204…`) đứng trước migration cuối trên dev `20261225000400` ⟹ gate thứ tự đỏ; đổi tên **sau** khi đã áp làm lệch `_prisma_migrations` của DB local. Chỉ trên DB local loopback; **cấm** `prisma migrate reset`, `prisma db push`, hay trỏ vào DB không phải Docker local của chính bạn; nghi DB không phải local ⟹ **dừng** (thao tác dữ liệu phá hủy).

**Vùng cấm chung (mọi lane):** gói tool-vendor `src/modules/usage/**`, `src/modules/devices/**`, `src/modules/optimization/**`, `src/modules/onboarding/**`, `src/modules/licensing/provisioning/**`,
`src/modules/operating-parameters/**`, `src/cli/seed/fixture/shared-demo-v5/{usage,devices,catalog,seats}.ts`, mọi migration `20261228*` (tool-vendor — điều phối quyết, N-8); theo SPEC: `src/modules/licensing/subscription-renewal/**`;
và mọi file của lane khác (bảng "File sở hữu" PLAN 1.3). Cần đổi file cấm ⟹ không đổi, ghi D-n. **File chung** (danh sách, gate, catalog audit/notification): **chỉ thêm dòng cuối**; xung đột khi merge do điều phối giải.

## 4. Kiểm cuối mỗi lane

- [ ] Đủ 7 bước `be-quick-check` (ghi kết quả từng bước + danh sách `pnpm jest <file>`).
- [ ] `git push -u origin <nhánh>`; `gh workflow run ci.yml --ref <nhánh>`; `gh run list --workflow=ci.yml --branch <nhánh> --limit 1` lấy run id; chờ xong; `gh run view <id> --json jobs` ghi từng job.
  Job đỏ trong phạm vi lane ⟹ sửa, commit, chạy lại.
- [ ] Mọi AC của lane có test tương ứng xanh.

## 5. Báo cáo — ghi thêm vào `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-B.txt` (sau mỗi lane và khi phải chờ)

1. Skill đã đọc + mục đích; bản SPEC/PLAN đã dùng.
2. Mỗi lane: nhánh, `git log --oneline origin/dev..HEAD` (sha từng task), task xong / còn / đang chờ gì.
3. D-n (từ `PROGRESS-<lane>.md`) và OVERNIGHT-DECISIONS.
4. Quick check từng bước (lệnh + kết quả), jest đã chạy.
5. CI: run id + kết quả từng job. Ghi rõ: "pnpm check và full test chỉ chạy trên CI".
6. Điều chưa xác minh.
7. Khi chờ merge của chat khác: dòng `WAITING <lane> for <điều kiện> since <giờ>` — điều phối đọc log để báo lại.

---

**Lịch chờ của chat này:** Bắt đầu ngay với port giả cho HĐ-1. Chờ: L1a T1a.7 (sau khi L2 của CHAT-A vào `dev`), L1b T1b.6 (sau khi L1a vào `dev`).

---

## Lane L1a — lõi tác vụ nộp hóa đơn (~10,5 giờ; T1a.7 chờ L2 merge)

**Worktree:** thư mục `invoice-l1a`, nhánh `feat/invoice-period-task`, gốc `origin/dev`.
**Thứ tự:** T1a.1 ⟹ T1a.2 ⟹ T1a.3 ⟹ **push**, ghi `HD8 sha=<sha commit T1a.3>` vào log (HĐ-8 — điểm tách L1b, ~4 giờ) ⟹ T1a.4 ⟹ T1a.5 ⟹ T1a.6 ⟹ push + CI ⟹ `LANE L1a PART DONE` ⟹ **sang L1b** (không chờ). Khi điều phối báo L2 đã vào `dev`:
quay lại worktree `invoice-l1a`, `git fetch origin && git rebase origin/dev` (`requests.module.ts` đã có dòng provider của L2/L5A — HĐ-10 — **giữ**), làm T1a.7, quick check + CI, `git push --force-with-lease`, ghi `LANE L1a DONE`.
CI trước T1a.7 có thể đỏ chỗ cần HĐ-1 thật — ghi rõ job nào; port giả chỉ ném lỗi khi **gọi** nên app vẫn khởi động.

| Task | Nội dung (SPEC S1.1–S1.4, S1.6, S1.7) | Giờ |
| --- | --- | --- |
| T1a.1 | Model `InvoiceTask` ở `prisma/models/requests-invoice-tasks.prisma` (mới), migration `prisma/migrations/20261227000200_invoice_tasks/` (SQL đúng SPEC S1.2; tạo theo LUẬT CỨNG 11: `pnpm db:migrate:dev --create-only --name invoice_tasks` ⟹ đổi tên thư mục thành `20261227000200_invoice_tasks` ⟹ `pnpm db:migrate:dev` ⟹ `pnpm prisma:validate` + `pnpm prisma:generate`; điều phối đổi mốc sau khi đã áp ⟹ hỏi điều phối, không tự đổi tên), `invoice-task.repo.ts` (gồm `countsForSubjects`), `invoice-task.types.ts`, port `invoice-period-source.port.ts` (**chỉ** interface HĐ-1 + token — có ngay ở commit này, N-1); **2 mục audit** `INVOICE_TASK.CLOSED`, `INVOICE_TASK.REOPENED` (resource `INVOICE_TASK`) cuối `audit-action-catalog-requests.types.ts` — cùng commit HĐ-8 (PR-1) | 2 |
| T1a.2 | `invoice-task.policy.ts`: `nextState(task, state) ⟹ 'KEEP' \| 'CLOSE_INVOICED' \| 'CLOSE_ENDED' \| 'REOPEN'`, `isOverdue(dueOn, today) = today > dueOn` | 0,5 |
| T1a.3 | `invoice-task-recipient.service.ts`: `recipientsOf(tasks, tx?) → Map<taskId, employeeId \| null>`, `subjectsOf(employeeId, tx?) → { kind; id }[]`. Luật T-4: K2 IT phụ trách thuê bao hiện tại (`CatalogApi.getSubscriptionResponsibleItAdmin`); K1 IT phụ trách phòng của Request nếu dùng được, không thì người làm thay tạm (`OrganizationReadApi.itAdminsActingFor` + `IdentityAccessApi.findUsableItAdminEmployeeIds`); lô `STOCK` IT phụ trách lô; lô `REQUEST` IT đang làm cho phòng của Request (`LicenseLotApi.findLotsByIds`) | 1,5 |
| T1a.4 | `INVOICE_TASK_OPENED` (`taskId, subjectKind, subjectId, paymentDate, dueOn`), `INVOICE_TASK_OVERDUE` (cùng), `INVOICE_TASK_UNASSIGNED` (`taskId, subjectKind, subjectId, dueOn`) — thêm **cuối** `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts` (đích `invoiceTaskGet { id: taskId }`), `notification-text/notification-texts-subscription.types.ts` (vi/en, giọng `STOCK_IDLE_TASK_*`); audit `INVOICE_TASK.OPENED` (resource `INVOICE_TASK`) cuối `audit-action-catalog-requests.types.ts` (`CLOSED`/`REOPENED` đã thêm ở T1a.1); mọi chỗ ghi audit dùng chuỗi action **literal**, không helper `action: string`; `InvoiceTask: 'requests'` vào `PRISMA_MODEL_OWNER` (`test/gates/architecture-boundaries.gate-spec.ts`) | 1,5 |
| T1a.5 | `invoice-task-sweep.service.ts` `sweep(now?) → { opened, closed, reopened, told }`: mở từ `unpaidPeriods()` (K2 lọc `findPlanSeatTargets` = K2; K1) + lô `listLotsPurchasedSince(addMonths(today, -12))` có `periodStates` = `UNPAID` (`paymentDate = purchasedOn`, `dueOn = invoiceDueDate(purchasedOn, nonWorking)`, ngày nghỉ tới `addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40)`); **trong transaction mở đọc lại `periodStates([key], tx)` rồi mới `insertIfNone`** + audit `OPENED` actor `SYSTEM`; đối chiếu `listToReconcile(addMonths(today, -13))` ⟹ `markDone`/`reopen` + audit; thông báo: `OPENED` cho người nhận hiện tại của tác vụ `OPEN` chưa quá hạn, `OVERDUE` cho tác vụ `OPEN` quá hạn (khử trùng theo người nhận + eventKey `invoiceTaskOpened:<id>`/`invoiceTaskOverdue:<id>`), không người nhận ⟹ `UNASSIGNED` cho Super Admin (`invoiceTaskUnassigned:<id>`); mỗi tác vụ một transaction, lỗi một tác vụ log `describeForOperator` rồi đi tiếp | 3,5 |
| T1a.6 | `invoice-task.job.ts` (mẫu `PurchaseInvoiceConfirmOverdueJob`: 5 phút rồi mỗi 60 phút); `requests.module.ts`: provider repo, recipient, sweep, job; **export** `InvoiceTaskRepo`, `InvoiceTaskRecipientService`; bind `INVOICE_PERIOD_SOURCE` tạm bằng provider ném lỗi rõ "HĐ-1 chưa nối" khi gọi; `requests/README.md` một dòng capability | 0,5 |
| T1a.7 | (sau L2 merge) `invoice-period-source.adapter.ts` gọi `PurchaseInvoiceMissingPeriodsQueryService.unpaidPeriods/periodStates` + `LicenseLotApi.listLotsPurchasedSince`; bind thay provider tạm | 1 |

**`InvoiceTaskRepo` (T1a.1, HĐ-8 cho L1b):** `insertIfNone(tx, { organizationId, subjectKind, subjectId, paymentDate, dueOn, createdAt }): Promise<string | null>` (`ON CONFLICT DO NOTHING`); `markDone(tx, id, reason: 'INVOICED' | 'ENDED', at): Promise<boolean>` (chỉ khi `OPEN`);
`reopen(tx, id): Promise<boolean>` (chỉ khi `DONE INVOICED`); `listOfSubjects(subjects: { kind; id }[], tx?)`; `listToReconcile(since, tx?)` (`OPEN` + `DONE INVOICED` có `payment_date ≥ since`); `find(id, tx?)`; `countsForSubjects(subjects: { kind; id }[] | null, today, tx?): Promise<{ open: number; overdue: number }>`; `page(filter: { subjects: { kind; id }[] | null; state?; overdueOn?; overdue?; source? }, page, pageSize): Promise<{ rows; total }>` (sắp `OPEN` trước, `dueOn`, `id`).
**Port HĐ-1 (chép đúng — CHAT-A L2 cấp bản thật):**
```ts
export type InvoicePeriodKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
export interface InvoicePeriodKey { kind: InvoicePeriodKind; subjectId: string; paymentDate: BusinessDate }
export type InvoicePeriodState = 'COVERED' | 'UNPAID' | 'NOT_OWED';
export interface UnpaidInvoicePeriod extends InvoicePeriodKey { kind: 'SUBSCRIPTION' | 'REQUEST'; planId: string; departmentId: string | null; serviceMonth: BusinessDate; months: number; dueDate: BusinessDate }
export interface InvoicePeriodSource {
  unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]>;
  periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>>; // khóa `${kind}:${subjectId}:${paymentDate}`
  listLotsPurchasedSince(since: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; planId: string; purpose: string; requestId: string | null; responsibleItAdminEmployeeId: string | null; purchasedOn: BusinessDate }>>;
}
export const INVOICE_PERIOD_SOURCE = Symbol('INVOICE_PERIOD_SOURCE');
```
Nếu log CHAT-A (`D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-A.txt`, dòng `HD1-READY`) cho thấy chữ ký khác ⟹ **không** tự sửa theo, ghi D-n và báo điều phối.

**File sở hữu:** file trong bảng + `src/modules/requests/requests.module.ts`, `src/modules/requests/README.md` (một dòng; CHAT-C L4 sửa 2 dòng khác của file này và merge **sau** bạn — họ rebase giữ cả hai). Mỗi `.ts` kèm spec.
**Cấm:** `purchase-invoice-submission.service.ts`, `confirmation/*`, `requests-http.module.ts`, `requests-local-seed-facade.module.ts`, `dashboards/**` (L1b — chính bạn làm sau, **khác nhánh**); `purchase-invoice/*missing-periods*`, `purchase-invoice.repo.ts`, `catalog/**` (L2…).
**HĐ-6:** CHAT-C L3 cũng thêm một dòng vào `PRISMA_MODEL_OWNER`; bạn chỉ thêm dòng của mình.

| Task | AC đo được (test) |
| --- | --- |
| T1a.1 | `insertIfNone` lần 2 ⟹ `null`; `markDone` trên `DONE` ⟹ `false`; `reopen` trên `DONE ENDED` ⟹ `false`; `page` sắp đúng; `pnpm prisma:validate` xanh; migration tạo theo 4 bước LUẬT CỨNG 11, thư mục đúng `20261227000200_invoice_tasks`; `pnpm test:gates` (thứ tự migration) xanh |
| T1a.2 | `nextState` 5 ca (OPEN+COVERED⟹CLOSE_INVOICED; OPEN+NOT_OWED⟹CLOSE_ENDED; DONE INVOICED+UNPAID⟹REOPEN; DONE ENDED+UNPAID⟹KEEP; OPEN+UNPAID⟹KEEP); `isOverdue(d, d)` false, `(d, d+1)` true |
| T1a.3 | 4 nguồn × (dùng được / không dùng được ⟹ `null` / làm thay tạm); K1 phụ trách dùng được thắng người làm thay |
| T1a.4 | `notification-text.*.spec.ts`, `audit-action-catalog.policy.spec.ts`, `pnpm test:gates` xanh; mã cũ không đổi |
| T1a.5 | 12 ca SPEC S1.7 (i)–(xii): chạy 2 lần không trùng; `UNPAID` ⟹ mở + `OPENED`; không người nhận ⟹ `UNASSIGNED`; `COVERED` ⟹ `DONE INVOICED`; mở lại không gửi lại `OPENED` cho cùng người; `NOT_OWED` ⟹ `DONE ENDED`; quá hạn ⟹ `OVERDUE` một lần mỗi người; đổi người phụ trách ⟹ người mới nhận; K5 ⟹ không tác vụ; lô ⟹ một tác vụ, hạn tính ngày nghỉ sau hôm nay; hóa đơn commit giữa lúc đọc và lúc ghi ⟹ không mở; lỗi một tác vụ không chặn tác vụ sau |
| T1a.6 | spec job: lỗi `sweep` được log, lượt sau vẫn hẹn; `pnpm arch:check` xanh |
| T1a.7 | spec adapter chuyển tiếp đúng tham số; AC-1.1 theo SPEC (unit) |

---

## Lane L1b — đóng/mở trong transaction, route đọc, dashboard, API seed (~8,5 giờ; T1b.6 chờ L1a merge)

**Worktree:** thư mục `invoice-l1b`, nhánh `feat/invoice-period-task-read`, gốc = **sha HĐ-8 của L1a** (dòng `HD8 sha=…` trong log chat này — commit có T1a.1–T1a.3 + port; **không** có T1a.4–T1a.6):
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/invoice-period-task-read D:/FPT/FALL2026/Code/invoice-l1b <sha HĐ-8>`.
**Thứ tự:** T1b.1 ⟹ … ⟹ T1b.5 ⟹ **push để lưu** (CI lúc này **không tính** — có thể đỏ DI vì `InvoiceTaskReconcileService` chưa đăng ký và `InvoiceTaskRepo` chưa export ở commit HĐ-8; chỉ ghi run id) ⟹ `WAITING L1b for L1a merged`. **CI của L1b chỉ tính sau khi rebase lên `dev` đã có L1a** (T1b.6). Trong lúc chờ: làm T1a.7 khi L2 đã merge (lane L1a).
Khi điều phối báo L1a đã vào `dev`: `git fetch origin && git rebase --onto origin/dev <sha HĐ-8> feat/invoice-period-task-read` ⟹ T1b.6 ⟹ quick check + CI ⟹ `git push --force-with-lease` ⟹ `LANE L1b DONE`.

| Task | Nội dung (SPEC S1.4 phần L1b, S1.5, S1.6, S1.7) | Giờ |
| --- | --- | --- |
| T1b.1 | `invoice-task-reconcile.service.ts` `afterInvoiceChanged(tx: DbTx, row: PurchaseInvoiceRow, actor: AuthenticatedPrincipal): Promise<void>`: đánh giá lại tác vụ của đối tượng hóa đơn (thuê bao của hóa đơn `SUBSCRIPTION` — tác vụ có tháng hóa đơn thuộc kỳ; Request của hóa đơn `REQUEST`; lô của hóa đơn `LICENSE_LOT`; lô `REQUEST` của Request qua `LicenseLotApi.findLotOfRequest`) bằng `periodStates(…, tx)` (port `INVOICE_PERIOD_SOURCE`) + `nextState`; audit `INVOICE_TASK.CLOSED` (after `closedReason`, `purchaseInvoiceId`) / `.REOPENED` actor = `actor`. Gọi trong `PurchaseInvoiceSubmissionService.keep` (sau `tellFinance`) và `PurchaseInvoiceConfirmationService.giveBack` (sau `markReturned`); lỗi ném ra làm hỏng transaction (không nuốt) | 1,5 |
| T1b.2 | `invoice-task-query.service.ts`, `invoice-task.controller.ts`, `.dto.ts`, `.mapper.ts`, `.errors.ts`, `.http-errors.ts` (mẫu `src/modules/budgets/stock-idle-task/*`). `GET /v1/invoice-tasks` (`invoiceTaskList`) và `GET /v1/invoice-tasks/{id}` (`invoiceTaskGet`), vai `IT_ADMIN`, `FINANCE`, `SUPER_ADMIN`; IT chỉ thấy tác vụ mình là người nhận (`subjectsOf`); Finance/Super Admin thấy tất cả; lọc `state`, `overdue`, `source`, `page`, `pageSize ≤ 100`; phần tử đúng SPEC S1.5 (gồm `assignee`, `submitHint`); lỗi `INVOICE_TASK.NOT_FOUND` (404); message `INVOICE_TASK.LISTED`/`FETCHED`; controller + provider query ở **`requests-http.module.ts`** | 3 |
| T1b.3 | `test/support/openapi-example-messages-invoice-task.ts`, `openapi-example-route-codes-invoice-task.ts` (mới) + 2 dòng `openapi-example-manifest-redesign.ts`; chữ ở `src/app/messages/requests-success.messages.ts` nếu gate `user-messages` đòi | 0,5 |
| T1b.4 | Dashboard IT: ô `invoiceTasksOpen`, `invoiceTasksOverdue` (`src/modules/dashboards/it-admin/*`, dẫn `invoiceTaskList`); `requests-dashboard.api.ts` `invoiceTaskCounts(employeeId) → { open; overdue }` | 1,5 |
| T1b.5 | `src/modules/requests/public/local-demo-invoice-task.api.ts` `LocalDemoInvoiceTaskApi.open(organizationId, { subjectKind, subjectId, paymentDate, dueOn }): Promise<boolean>` (chỉ `insertIfNone`, **không** thông báo, **không** audit — mẫu `budgets/public/local-demo-stock-idle-task.api.ts`); provider `InvoiceTaskRepo` + API + export ở `requests-local-seed-facade.module.ts`; dòng `'RequestsLocalSeedFacadeModule: LocalDemoInvoiceTaskApi'` vào allowlist `test/gates/module-graph.gate-spec.ts` | 1 |
| T1b.6 | (sau L1a merge) đăng ký `InvoiceTaskReconcileService` ở `requests.module.ts` | 1 |

**File sở hữu:** file trong bảng + `purchase-invoice-submission.service.ts` (+spec), `confirmation/purchase-invoice-confirmation.service.ts` (+spec), `requests-http.module.ts`, `requests-local-seed-facade.module.ts`, `requests-dashboard.api.ts`, `dashboards/it-admin/*`; **T1b.6** `requests.module.ts`.
**Cấm:** sửa file của L1a (chỉ dùng — có ở commit HĐ-8: repo gồm `countsForSubjects`, types, port + token, `nextState`/`isOverdue`, `InvoiceTaskRecipientService`); mục audit `INVOICE_TASK.CLOSED`/`REOPENED` **đã có** trong danh mục ở commit HĐ-8 (đừng thêm lại). **Audit (PR-1):** gọi thẳng `this.audit.record(tx, { action: 'INVOICE_TASK.CLOSED', … })` với **chuỗi literal**; **không** viết helper có tham số `action: string` (gate `audit-action-catalog.gate-spec.ts` rule 6 sẽ đòi đăng ký); `pnpm test:gates` phải xanh trên nhánh. Không đụng danh mục audit, file notifications; `purchase-invoice-plan.service.ts`, `subscription-link/*`, `labels/*` (L5A); `*missing-periods*`, `purchase-invoice.repo.ts` (L2); `pool-expectation/*` (L3).
**HĐ cấp:** HĐ-2 (`afterInvoiceChanged` như trên); HĐ-3 cho CHAT-A L5B: `LocalDemoInvoiceTaskApi.open(organizationId: string, task: { subjectKind: 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT'; subjectId: string; paymentDate: string; dueOn: string }): Promise<boolean>`.
**HĐ-9:** CHAT-A L5B sau bạn thêm dòng `CatalogLocalSeedFacadeModule` vào cùng gate; bạn chỉ thêm dòng của mình.

| Task | AC đo được (test) |
| --- | --- |
| T1b.1 | nộp cả kỳ ⟹ `DONE INVOICED` trong cùng `tx` + audit `CLOSED` có `purchaseInvoiceId`; trả lại ⟹ `OPEN` + `REOPENED`; `SEAT_PURCHASE` ⟹ không đổi; hai service gọi đúng 1 lần; lỗi reconcile ⟹ transaction hỏng |
| T1b.2 | IT khác `GET /:id` ⟹ **assert `INVOICE_TASK.NOT_FOUND`**; Finance thấy tất cả; `pageSize: 101` ⟹ `VALIDATION_ERROR`; `overdue=true` chỉ `OPEN` quá hạn; `openapi.json` chỉ thêm 2 operation |
| T1b.3 | `pnpm test:gates` (gồm `user-messages`) xanh |
| T1b.4 | 2 ô đếm theo người nhận = người gọi; `missingInvoicePeriods` không đổi |
| T1b.5 | `open` lần 2 cùng khóa ⟹ `false`; không gọi notifications/audit; gate seed graph (không controller, không `NotificationsModule`) xanh |
| T1b.6 | quick check + CI xanh sau rebase |
