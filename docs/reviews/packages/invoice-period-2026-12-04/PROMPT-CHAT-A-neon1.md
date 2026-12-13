Người làm: ____ (Owner điền) — dự kiến **Neon chat 1**

# PROMPT CHAT-A — gói *hóa đơn từng kỳ*: L2 → L5A → L5B (~20 giờ)

## 0. Vai trò và bối cảnh

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Gói *hóa đơn từng kỳ* (demo 07/12/2026) chia 7 lane cho **3 chat** chạy song song:
CHAT-A (Neon 1) L2 → L5A → L5B · CHAT-B (Neon 2) L1a → L1b · CHAT-C (Codex) L3 → L4. Gói *tool-vendor* (MF-5) do người khác làm song song — vùng file của họ **cấm** đụng.
Chat này làm **L2 → L5A → L5B**, **tuần tự**, **mỗi lane một nhánh riêng** (điều phối merge theo thứ tự **L3 → L2 → L5A → L1a → L1b → L4 → L5B** (chốt 04/12 khuya); mốc migration giữ L3 `20261227000100`, L1a `20261227000200`; điều phối đổi gì sẽ báo).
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

## 5. Báo cáo — ghi thêm vào `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-A.txt` (sau mỗi lane và khi phải chờ)

1. Skill đã đọc + mục đích; bản SPEC/PLAN đã dùng.
2. Mỗi lane: nhánh, `git log --oneline origin/dev..HEAD` (sha từng task), task xong / còn / đang chờ gì.
3. D-n (từ `PROGRESS-<lane>.md`) và OVERNIGHT-DECISIONS.
4. Quick check từng bước (lệnh + kết quả), jest đã chạy.
5. CI: run id + kết quả từng job. Ghi rõ: "pnpm check và full test chỉ chạy trên CI".
6. Điều chưa xác minh.
7. Khi chờ merge của chat khác: dòng `WAITING <lane> for <điều kiện> since <giờ>` — điều phối đọc log để báo lại.

---

**Lịch chờ của chat này:** Chat này **không** phải chờ ai để bắt đầu. Chờ duy nhất: L5B T5B.3 (sau khi L1a, L1b, L2 vào `dev`).

---

## Lane L2 — kỳ thanh toán: một luật phủ kỳ cho cờ và tác vụ (HĐ-1), F-2, F-3, F-4, F-7, R-6, R-7 (~10 giờ, **đường găng — làm đầu tiên**)

**Worktree:** thư mục `invoice-l2`, nhánh `feat/invoice-period-rules`, gốc `origin/dev`.
**Push sớm:** xong T2.1 ⟹ push ngay, ghi `HD1-READY sha=<sha>` vào log chat (CHAT-B đối chiếu chữ ký; không cần chờ ai).

| Task | Nội dung (SPEC S1.3, S2) | Giờ |
| --- | --- | --- |
| T2.1 | Luật phủ kỳ S2.1 (`COVERED`): bỏ hóa đơn lần mua seat (F-2), nhiều dòng phải đủ dòng còn sống (F-3), lô K4 (hóa đơn `licenseLotId`, hoặc hóa đơn `REQUEST` của Request của lô `REQUEST`); `unpaidPeriods`, `periodStates` (HĐ-1); `missing()` = `unpaidPeriods()` lọc phạm vi + `today > dueDate`; repo mới `purchase-invoice-coverage.repo.ts`; `openServiceMonths` bỏ hóa đơn có `seatPurchaseId`; hàm thuần `periodCoverage({ months, invoices: { serviceMonth, subscriptionLineIds }[], liveLineIds }): boolean`. **Giữ `MissingInvoicePeriod` như cũ** (`link`, `label`, `periodIndex`, `periodCount`…); kiểu trung gian giàu trường đặt trong query service; được **thêm** trường vào `UnpaidInvoicePeriod` (không bớt/đổi trường HĐ-1); **không** sửa `purchase-invoice.types.ts` (PR-6) | 4 |
| T2.2 | F-4: `PaymentScheduleFacts.endsOn` (thuê bao ≥ 1 dòng và mọi dòng đóng ⟹ `max(closedOn)`), repo mới `catalog/subscription/subscription-paid-term.repo.ts`; `subscriptionPaymentPeriods` dừng khi `paymentDate > endsOn` | 2 |
| T2.3 | F-7 (`PaymentScheduleFacts.invoicedLater`: tháng/quý ⟹ ngày LV thứ 5 từ ngày thanh toán **kỳ kế**; năm ⟹ `+ SEAT_PURCHASE_LATE_INVOICE_DAYS` ngày lịch) + R-6 (ngày nghỉ đọc tới `addDays(today, max(SEAT_PURCHASE_LATE_INVOICE_DAYS, 92) + 40)`) | 1,5 |
| T2.4 | R-7 `NOT_OWED`: khóa không còn trên lưới hiện hành (`subscriptionPaymentPeriods` với `notBefore = startDate`, `until = paymentDate`), `< startDate`, `≥ stopsAt`, `> endsOn`, đối tượng không còn. **K1 (N-3): chỉ** khi Request không còn, hoặc `lastDay` **đọc được** (seat còn giữ — `lastDayOfSeats`) và `< paymentDate`; seat đã thu hồi sau ngày thanh toán (không đọc được `lastDay`) ⟹ **không** `NOT_OWED` (kỳ vẫn phải trả) | 1 |
| T2.5 | Loại gói K1 `referenceCommitmentMonths = 12` khỏi `runningGrants` (trường có sẵn trong `CatalogApi.findPlanSeatTargets`) | 0,5 |
| T2.6 | `LicenseLotApi.listLotsPurchasedSince(since, tx?)` + repo | 1 |

**File sở hữu:** `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods.policy.ts`, `…/purchase-invoice-missing-periods-query.service.ts`, `…/purchase-invoice.repo.ts` (chỉ `openServiceMonths`),
`…/purchase-invoice-coverage.repo.ts` (mới), `src/modules/catalog/subscription/subscription.repo.ts`, `…/subscription/subscription-paid-term.repo.ts` (mới), `…/subscription/period/subscription-period.service.ts`,
`src/modules/catalog/public/subscription-period.types.ts`, `…/public/subscription-period.api.ts` (chú thích), `…/public/license-lot.api.ts`, `src/modules/catalog/license-lot/license-lot.repo.ts`, `src/modules/catalog/catalog.module.ts` (chỉ nếu repo mới cần provider — thêm cuối). Mỗi file kèm spec.
`src/modules/requests/requests.module.ts`: **một dòng provider** cho `purchase-invoice-coverage.repo.ts`, thêm cuối danh sách (HĐ-10; trình tự L2 ⟹ L5A ⟹ L1a rebase giữ cả hai).
**Cấm thêm:** `subscription-link/*`, `labels/*`, `purchase-invoice-plan.service.ts`, `purchase-invoice.types.ts`, `purchase-invoice.dto.ts` (L5A — chính bạn làm sau, nhưng **khác nhánh**); `pool-expectation/*`, `subscription-line/**`, `seat-ledger.api.ts` (L3); `invoice-task/**` (L1a/L1b).

**HĐ-1 (bạn cấp — chữ ký chính xác, CHAT-B đã viết port theo đúng chữ ký này):** export từ `purchase-invoice-missing-periods-query.service.ts`:
```ts
export type InvoicePeriodKind = 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT';
export interface InvoicePeriodKey { kind: InvoicePeriodKind; subjectId: string; paymentDate: BusinessDate }
export type InvoicePeriodState = 'COVERED' | 'UNPAID' | 'NOT_OWED';
export interface UnpaidInvoicePeriod extends InvoicePeriodKey { kind: 'SUBSCRIPTION' | 'REQUEST'; planId: string; departmentId: string | null; serviceMonth: BusinessDate; months: number; dueDate: BusinessDate }
// PurchaseInvoiceMissingPeriodsQueryService
unpaidPeriods(tx?: DbTx): Promise<UnpaidInvoicePeriod[]>;
periodStates(keys: readonly InvoicePeriodKey[], tx?: DbTx): Promise<Map<string, InvoicePeriodState>>; // khóa `${kind}:${subjectId}:${paymentDate}`
// LicenseLotApi
listLotsPurchasedSince(since: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; planId: string; purpose: string; requestId: string | null; responsibleItAdminEmployeeId: string | null; purchasedOn: BusinessDate }>>;
```
**HĐ-4 (nội bộ):** `PaymentScheduleFacts.endsOn: BusinessDate | null`, `.invoicedLater: boolean`. **HĐ-7:** CHAT-C (L4) đổi `K1_TERM_LIMIT_MONTHS` 9 ⟹ 12 nhưng L4 merge **sau** bạn ⟹ khi L2 merge hằng số vẫn là 9 — test T2.5 phải đúng với **cả** 9 và 12.
**Test cũ đổi trong lane:** `purchase-invoice-missing-periods-query.service.spec.ts`, `…-missing-periods.policy.spec.ts` (fixture thêm `endsOn: null`, `invoicedLater: false`), `purchase-invoice.repo.spec.ts`, `subscription.repo.spec.ts`, `subscription-period.service.spec.ts` nếu assert hình `where/select`.

| Task | AC đo được (test) |
| --- | --- |
| T2.1 | lần mua seat không phủ; 2 dòng — hóa đơn 1 dòng ⟹ `UNPAID`, đủ 2 ⟹ `COVERED`; dòng đóng trước / mở sau ngày thanh toán không bắt buộc; lô `STOCK`, lô `REQUEST` qua hóa đơn Request ⟹ `COVERED`; mọi ca cũ của `missing()` giữ nguyên |
| T2.2 | mọi dòng đóng 30/11 ⟹ không kỳ 27/12; còn một dòng sống ⟹ có; không dòng ⟹ `endsOn` null (AC-2.1) |
| T2.3 | mốc 27/11 ⟹ hạn = ngày LV thứ 5 từ 27/12; mốc 31/01 ⟹ từ 28/02; quý ⟹ từ mốc + 3 tháng; năm ⟹ mốc + 95 (fake tham số); ngày nghỉ sau hôm nay đẩy `dueDate` (AC-2.3) |
| T2.4 | sửa `renewalDate` ⟹ khóa cũ `NOT_OWED`; `< startDate`, `≥ stopsAt`, đối tượng mất ⟹ `NOT_OWED`; K1 `lastDay` đọc được < ngày thanh toán ⟹ `NOT_OWED`; **ca R54**: seat thu hồi sau ngày thanh toán, không còn giữ ⟹ `UNPAID` (không `NOT_OWED`) |
| T2.5 | gói K1 12 + Request 12 tháng ⟹ 0 kỳ (hằng số 9 và 12); gói K1 tháng, Request 12 tháng ⟹ 12 kỳ |
| T2.6 | biên `since`; sắp `purchasedOn`, `id`; AC-2.2 (hóa đơn `SEAT_PURCHASE` không làm mất cờ) |

**Chuyển lane:** push + CI xanh ⟹ ghi `LANE L2 DONE` ⟹ sang L5A.

---

## Lane L5A — luật nộp hóa đơn: P-12, P-14 (~3,5 giờ)

**Worktree:** thư mục `invoice-l5a`, nhánh `feat/invoice-period-submit`, gốc `origin/dev` (**không** từ nhánh L2).

| Task | Nội dung (SPEC S3.1, S3.2) | Giờ |
| --- | --- | --- |
| T5A.1 | P-12: `validateLineSelection` — `subscriptionLineIds` rỗng **và** `wholePeriodInvoiced` ⟹ `PurchaseInvoiceRefusedError('LINE_ALREADY_INVOICED', undefined, { lineIds: [] })` (preview, submit, resubmit). Đổi kỳ vọng ca "F-9 … allows whole-period preview when `wholePeriodInvoiced` has no split lines" (`purchase-invoice-plan.service.spec.ts`) thành từ chối (D-n). Mô tả 422 ở `purchase-invoices.controller.ts`. `LINE_ALREADY_INVOICED` đã có trong `openapi-example-route-codes-purchase-invoice.ts` | 1 |
| T5A.2 | P-14: `subscriptionMonthOutsideTerm({ month, startDate, endDate, endExclusive, autoRenew }): boolean` ở `labels/purchase-invoice-labels.policy.ts` — ngoài khi `month < tháng(startDate)`; hoặc `endExclusive ≠ null` và `month ≥ tháng(endExclusive)`; hoặc `autoRenew = false`, `endDate ≠ null`, `month > tháng(endDate)`. `LinkFacts.outsideTerm` (`purchase-invoice.types.ts`) tính ở `PurchaseInvoiceSubscriptionLinkService.factsOf` (dữ kiện có sẵn trong `SubscriptionPurchaseFacts`; hóa đơn lần mua seat ⟹ false); `PurchaseInvoicePlanService.read` gộp `period.outsideTerm \|\| facts.outsideTerm` vào `flagsOfPurchaseInvoice`; tách `purchase-invoice-flags.service.ts` nếu `plan.service` vượt 500 dòng code; mô tả cờ ở `purchase-invoice.dto.ts`. **Không** xét `endsOn` (D-2) | 2,5 |

**File sở hữu:** `src/modules/requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `…/labels/purchase-invoice-labels.policy.ts`, `…/purchase-invoice.types.ts`, `…/purchase-invoice-plan.service.ts` (+ `purchase-invoice-flags.service.ts` mới nếu tách), `…/purchase-invoice.dto.ts` (mô tả), `…/purchase-invoices.controller.ts` (mô tả) — kèm spec; nếu tách `purchase-invoice-flags.service.ts` ⟹ **một dòng provider** cuối `src/modules/requests/requests.module.ts` (HĐ-10).
**Cấm:** file của L2 (dù chính bạn làm), `purchase-invoice-submission.service.ts`, `confirmation/*` (L1b), `pool-expectation/*` (L3).

| Task | AC đo được (test) |
| --- | --- |
| T5A.1 | hóa đơn cả kỳ thứ hai ⟹ **assert `reason: 'LINE_ALREADY_INVOICED'`, `details.lineIds = []`**; hóa đơn trước bị trả ⟹ qua; có `seatPurchaseId` ⟹ không xét (AC-3.1) |
| T5A.2 | 5 ca biên `subscriptionMonthOutsideTerm`; tháng trước `startDate` ⟹ `flags` có `OUTSIDE_TERM` và vẫn tạo được (201); `SEAT_PURCHASE` ⟹ không cờ (AC-3.2) |

**Chuyển lane:** push + CI xanh ⟹ `LANE L5A DONE` ⟹ sang L5B.

---

## Lane L5B — seed tác vụ nộp hóa đơn (~6,5 giờ; phần cuối chờ CHAT-B và L2 merge)

**Worktree:** thư mục `invoice-l5b`, nhánh `feat/invoice-period-seed`, gốc `origin/dev`.
**Thứ tự:** T5B.1 ⟹ T5B.2 (không phụ thuộc ai, dùng fake cho HĐ-3) ⟹ push + CI ⟹ ghi `WAITING L5B for L1a+L1b+L2 merged` ⟹ **trong lúc chờ:** rà lại spec bước seed với D0 = 07/12, 15/12, 28/12, 15/02, viết sẵn số dự kiến
cho README/`seed-rerun` vào `PROGRESS-L5B.md`; **không** đụng lane khác. Khi điều phối báo đã merge: `git fetch origin && git rebase origin/dev` ⟹ T5B.3 ⟹ `git push --force-with-lease`. L5B merge sau L4 ⟹ khi điều phối báo L4 đã vào `dev`: rebase lần nữa, `pnpm openapi:export`, quick check, CI lại.

| Task | Nội dung (SPEC S7) | Giờ |
| --- | --- | --- |
| T5B.1 | `src/modules/catalog/catalog-local-seed-facade.module.ts` (mới, `imports: [DatabaseModule]`), `catalog/public/local-demo-subscription.api.ts` `backdateCreatedAt(tx, { subscriptionId, today, days }) → { previous: Date; current: Date } \| { refused: 'NOT_FOUND' \| 'NOT_CREATED_TODAY' }` (`days ≤ 0` ⟹ `RangeError`), `catalog/subscription/local-demo/subscription-backdate.repo.ts`; thêm module vào `SeedCliModule.imports` (`src/modules/installation/seed/seed-cli.module.ts`); `DemoAccountsApi.backdateSubscription(organizationId, subscriptionId, days, attribution)` (một transaction, audit `DEMO_DATASET.SUBSCRIPTION_BACKDATED` actor `OPERATOR`, before/after `createdAt`; `refused` ⟹ `DemoSubscriptionNotBackdatableError` đặt cạnh `DemoPlacementNotBackdatableError`); audit cuối `audit-action-catalog-core.types.ts`; gate `test/gates/module-graph.gate-spec.ts`: allowlist `'CatalogLocalSeedFacadeModule: LocalDemoSubscriptionApi'` + module vào danh sách "không mount ở API/worker" | 2 |
| T5B.2 | Fixture `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts` + bước `demo.invoice-period-tasks` ở `src/cli/seed/steps/demo-invoice-period.steps.ts` (đăng ký sau `demo.purchase-invoices` trong `seed-steps.ts`, thêm cuối); `DemoRunInput.invoiceTasks?` + `accounts.backdateSubscription` (`demo-run.types.ts`, `seed-run.ts`; mẫu `stockTasks`/`openStockIdleTask`). Luồng: lùi **80 ngày** cho **Canva, Adobe, Jira**; Finance đọc `GET /purchase-invoices/missing-periods` (mọi trang) lấy **P2/P3** mỗi thuê bao (link `SUBSCRIPTION`, tháng khác tháng D0, hai kỳ cũ nhất) — **không tự tính lưới**; `invoiceTasks.open` cho Canva P3, Jira P3, Adobe P3, Canva P2 (khóa `paymentDate`, `dueOn` = `dueDate` từ API; trả `false` = lượt quét API đã mở trước ⟹ coi là đã có, **đi tiếp**, không `conflict` — N-5); IT phụ trách nộp hóa đơn `W9-INV-<APP>-<YYYYMM>` (tháng của kỳ, `issuedOn` = D0; PDF bằng helper sẵn có của `demo-documents.steps.ts`/`pdf-builders.ts` — chỉ import) cho Canva P3, Jira P3, Adobe P3, Canva P2; Finance `POST /purchase-invoices/:id/return` cho Adobe P3, Canva P2. D0 trong 01/01–~10/04 thiếu P2/P3 ⟹ `partial` kèm lý do. Chạy lại: `createdAt ≤ D0 − 80` (đọc bằng `GET /subscriptions/:id` — wire đã có `createdAt`; không thêm API) ⟹ `present`; hóa đơn tìm theo số | 3 |
| T5B.3 | (sau L1a, L1b, L2 merge) `seed.command.ts` nối `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)`; README `shared-demo-v5` (mục cuối: +2 `SUBMITTED`, +2 `RETURNED`, tập tác vụ, "sau `seed:reset` khởi động lại API và chờ lượt quét đầu ~5 phút"); `test/integration/installation/seed-rerun.integration-spec.ts` (số hóa đơn theo trạng thái + tác vụ theo khóa); CI | 1,5 |

**File sở hữu:** các file trong bảng + `src/modules/installation/public/demo-accounts.api.ts` (+spec), file lỗi cạnh `DemoPlacementNotBackdatableError`, `src/cli/seed/{seed.command,seed-run,demo-run.types,seed-steps}.ts`, `src/cli/seed/fixture/shared-demo-v5/README.md` (mục cuối), `seed-rerun.integration-spec.ts`, `audit-action-catalog-core.types.ts` (cuối), `module-graph.gate-spec.ts` (dòng của mình).
**Cấm:** `requests-local-seed-facade.module.ts`, `invoice-task/**`, `local-demo-invoice-task.api.ts` (CHAT-B); `shared-demo-v5/{usage,devices,catalog,seats}.ts`, `catalog.steps.ts`, `documents.ts`, `requests*.ts`, `demo-documents.steps.ts` (chỉ import) — không thêm/sửa Request, thuê bao, hóa đơn W8/W9; không tạo hồ sơ `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT`, không gọi route `usage`.
**HĐ-3 (dùng từ CHAT-B L1b):** `LocalDemoInvoiceTaskApi.open(organizationId: string, task: { subjectKind: 'SUBSCRIPTION' | 'REQUEST' | 'LICENSE_LOT'; subjectId: string; paymentDate: string; dueOn: string }): Promise<boolean>` (trong `RequestsLocalSeedFacadeModule`; T5B.2 dùng fake).
**HĐ-9:** CHAT-B thêm dòng `RequestsLocalSeedFacadeModule: LocalDemoInvoiceTaskApi` vào cùng gate; bạn chỉ thêm dòng của mình. Gate seed graph cấm controller, `NotificationsModule`, `CatalogModule` ⟹ chỉ dùng `CatalogLocalSeedFacadeModule`.

| Task | AC đo được (test) |
| --- | --- |
| T5B.1 | `NOT_CREATED_TODAY` không ghi; `days: 0` ⟹ `RangeError`; `refused` ⟹ **assert `DemoSubscriptionNotBackdatableError`**; `pnpm test:gates` (seed graph) xanh |
| T5B.2 | chọn P2/P3 đúng với D0 = 07/12/2026, 15/12/2026, 28/12/2026 (danh sách giả của API); D0 = 15/02/2027 ⟹ `partial`; chế độ `plan` không gọi API ghi; chạy lại ⟹ `present` |
| T5B.3 | CI xanh (gồm `seed-rerun`, `module-graph`); trên dev sau `seed:reset` + khởi động lại API + lượt quét đầu, `GET /invoice-tasks` (Finance) đúng tập AC-7.1: `DONE INVOICED` {Canva P3, Jira P3}; mở lại {Adobe P3, Canva P2}; quá hạn {Adobe P2, Jira P2, lô `m365-office-stock`}; trong hạn {R51, R54} — R51/R54 thiếu ⟹ D-n + báo điều phối, **không** tự thêm Request |
