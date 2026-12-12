Người làm: ____ (Owner điền) — dự kiến **Codex chat 1**

# PROMPT CHAT-C — gói *hóa đơn từng kỳ*: L3 → L4 (~21 giờ)

## 0. Vai trò và bối cảnh

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Gói *hóa đơn từng kỳ* (demo 07/12/2026) chia 7 lane cho **3 chat** chạy song song:
CHAT-A (Neon 1) L2 → L5A → L5B · CHAT-B (Neon 2) L1a → L1b · CHAT-C (Codex) L3 → L4. Gói *tool-vendor* (MF-5) do người khác làm song song — vùng file của họ **cấm** đụng.
Chat này làm **L3 → L4**, **tuần tự**, **mỗi lane một nhánh riêng** (điều phối merge theo thứ tự **L3 → L2 → L5A → L1a → L1b → L4 → L5B** (chốt 04/12 khuya); mốc migration giữ L3 `20261227000100`, L1a `20261227000200`; điều phối đổi gì sẽ báo).
Không có ngữ cảnh nào khác ngoài file này và hai tài liệu dưới. Không hỏi lại trừ 4 trường hợp dừng ở LUẬT CỨNG 8.

**Phiên bản tài liệu (bắt buộc đọc):** **SPEC 1.3** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`, **PLAN 1.3** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/PLAN.md` — nằm ở worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`,
nhánh `docs/coordinator-2026-12-04-r5` (có thể chưa commit — đọc file trên đĩa). Đọc bằng **đường dẫn tuyệt đối**; **KHÔNG** checkout nhánh đó, **KHÔNG** sửa gì trong `coord-1204`.
Một reviewer đang làm lượt 2: nếu dòng đầu SPEC/PLAN đã thành bản mới hơn (1.4…) ⟹ làm theo bản mới, ghi bản đã dùng vào báo cáo. Đọc: SPEC §0 + mục của lane; PLAN "Global Constraints", "Điểm hợp đồng", "File sở hữu", task của lane, bảng R-n cuối.

## 1. Skill Preflight (bắt buộc — đọc đủ, ghi tên + mục đích ở đầu báo cáo)

**Codex không có Skill tool:** với mỗi skill dưới đây, **mở file `SKILL.md` theo đường dẫn tuyệt đối** (đọc hết) rồi làm theo; đọc không được ⟹ làm theo cột *Tóm tắt*. Ghi ở báo cáo: skill nào đọc được từ file, skill nào chỉ theo tóm tắt.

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

## 5. Báo cáo — ghi thêm vào `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-C.txt` (sau mỗi lane và khi phải chờ)

1. Skill đã đọc + mục đích; bản SPEC/PLAN đã dùng.
2. Mỗi lane: nhánh, `git log --oneline origin/dev..HEAD` (sha từng task), task xong / còn / đang chờ gì.
3. D-n (từ `PROGRESS-<lane>.md`) và OVERNIGHT-DECISIONS.
4. Quick check từng bước (lệnh + kết quả), jest đã chạy.
5. CI: run id + kết quả từng job. Ghi rõ: "pnpm check và full test chỉ chạy trên CI".
6. Điều chưa xác minh.
7. Khi chờ merge của chat khác: dòng `WAITING <lane> for <điều kiện> since <giờ>` — điều phối đọc log để báo lại.

---

**Lịch chờ của chat này:** Bắt đầu ngay, không chờ ai. L3 merge **đầu tiên** ⟹ làm L3 trước, xong (push + CI xanh) mới sang L4. L4 merge **sau L1b** ⟹ làm xong thì chờ điều phối báo để rebase (mục Lane L4).

---

## Lane L3 — tiền: I-1, I-2, I-3, nhắc hóa đơn lần mua seat (~11 giờ, **làm đầu tiên — merge đầu tiên**)

**Worktree:** thư mục `invoice-l3`, nhánh `feat/invoice-period-money`, gốc `origin/dev`.

| Task | Nội dung (SPEC S3.3, S4) | Giờ |
| --- | --- | --- |
| T3.1 | I-1: model `SubscriptionLinePrice` ở `prisma/models/catalog-line-prices.prisma` (mới, **không** relation/FK), migration `prisma/migrations/20261227000100_subscription_line_prices/` (SQL SPEC S4.1: `id`, `line_id`, `effective_month` ngày 1, `monthly_unit_price_minor >= 0` (khớp `subscription_lines_price_check` — PR-2), `created_at`, unique `(line_id, effective_month)`; tạo theo LUẬT CỨNG 11: `pnpm db:migrate:dev --create-only --name subscription_line_prices` ⟹ đổi tên thư mục thành `20261227000100_subscription_line_prices` ⟹ `pnpm db:migrate:dev` ⟹ `pnpm prisma:validate` + `pnpm prisma:generate`; điều phối đổi mốc sau khi đã áp ⟹ hỏi điều phối, không tự đổi tên); ghi khi sửa giá ở `SubscriptionLineService.updateLineIn` (chưa có lịch sử ⟹ chèn `(tháng(ledgerOpenedOn ?? createdAt), giá cũ)`; upsert `(tháng hôm nay, giá mới)`; audit `SUBSCRIPTION_LINE.UPDATED` thêm `after.effectiveMonth`; cột giá trên dòng vẫn = giá hiện tại); `SeatLedgerApi.pricesOfMonth(lineIds, month, tx?): Promise<Map<string, bigint>>` (giá `effective_month` lớn nhất ≤ tháng, không lịch sử ⟹ giá hiện tại); `SharedPoolLineFactsService` nạp giá theo tháng trước rồi truyền vào `PeriodCostInput` (hàm thuần ở `shared-pool-line/line-month-price.ts`); `SubscriptionLinePrice: 'catalog'` vào `PRISMA_MODEL_OWNER`. Seat-tháng **không đổi** | 5 |
| T3.2 | I-2: `billingDayOf({ anchor: renewalDate ?? endDate ?? startDate, cycleMonths, serviceMonth, startDate, today }): BusinessDate` ở `pool-expectation/purchase-invoice-pool-expectation.policy.ts` — ngày thanh toán của chu kỳ trong tháng dịch vụ **nếu ≤ hôm nay**; tương lai / không có ngày lưới / thiếu dữ kiện ⟹ như cũ (`serviceMonth`, kẹp ≥ `startDate`); mọi chu kỳ; dùng ở `seatsOfSelectedLines` (sổ seat cộng cả thay đổi tương lai đã ghi — `computeSeatsOnDays` — nên không đọc ngày tương lai) | 2 |
| T3.3 | I-3: `BudgetSummaryWire.spendTimingDifference: MoneyView \| null` = `companySpent − (totals[cycleCurrency].spent + seatMonthsWithoutCostCenter + sharedPoolLines.total)` trong `BudgetTableViewService`; nhiều tiền tệ hoặc thiếu số ⟹ null; cho phép âm; mô tả OpenAPI (dương: gói trả trước vắt năm; âm: Finance xác nhận hóa đơn tháng 12 sang năm sau). **Trước khi code** đọc và ghi vào `PROGRESS-L3.md`: thành phần `spent`, route tóm tắt có lọc phòng theo người gọi không (lọc ⟹ trả null) | 2,5 |
| T3.4 | Nhắc `SEAT_PURCHASE_INVOICE_OVERDUE` chỉ IT phụ trách thuê bao (không dùng được ⟹ Super Admin): `overduePurchaseInvoiceRecipients` bỏ `recorder`/`recorderUsable`; `SeatPurchaseInvoiceDueService.remindOverdue` bỏ người ghi khỏi `candidateEmployees`; eventKey giữ | 1,5 |

**File sở hữu:** `prisma/models/catalog-line-prices.prisma`, migration trên, `src/modules/catalog/subscription-line/subscription-line.service.ts`, `…/subscription-line.repo.ts`, `…/subscription-line/ledger/seat-ledger.service.ts` (nếu `SeatLedgerApi` ủy quyền qua đây),
`src/modules/catalog/public/seat-ledger.api.ts`, `…/subscription-line/purchase/seat-purchase.policy.ts`, `src/modules/licensing/shared-pool/seat-purchase-invoice-due.service.ts`, `src/modules/requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy.ts` + `.service.ts`,
`src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.ts`, `…/shared-pool-line/line-month-price.ts` (mới), `src/modules/budgets/budget-view/budget-table-view.service.ts`, `src/modules/budgets/budget/budget.dto.ts`, `test/gates/architecture-boundaries.gate-spec.ts` (một dòng). Mỗi file kèm spec.
**Cấm:** `catalog/subscription/**`, `license-lot/**` (L2), `catalog/plan/**` (L4 — chính bạn làm sau, khác nhánh), `subscription-period.api.ts` (L2 — đọc giá qua `SeatLedgerApi`), `subscription-link/*` (L5A), `invoice-task/**`, `licensing/subscription-renewal/**` (dù gọi `SeatPurchaseInvoiceDueService`).
**HĐ-6:** CHAT-B L1a cũng thêm một dòng `PRISMA_MODEL_OWNER`; bạn chỉ thêm dòng của mình.
**Test cũ đổi trong lane:** `seat-purchase-invoice-due.service.spec.ts`, spec `seat-purchase.policy`, `purchase-invoice-pool-expectation*.spec.ts`, `shared-pool-line-facts*.spec.ts` (`-ledger`, `-vacancy`, chính — chỉ phần nạp giá).

| Task | AC đo được (test số) |
| --- | --- |
| T3.1 | dòng 100.000đ, 2 seat Trống tháng 11 và 12; sửa 120.000đ ngày 05/12 ⟹ Trống tháng 11 = **200.000đ**, tháng 12 = **240.000đ**; sửa lần hai trong tháng 12 ⟹ 1 dòng lịch sử tháng 12; giá 0 được ghi lịch sử như mọi giá (seat Trống tháng đó = 0đ); giá âm giữ hành vi hiện có (không thêm test mã lỗi mới); `idleCostMinor` các tháng đã hết trước tháng sửa không đổi (AC-4.1) |
| T3.2 | mốc 15, 10 seat ngày 01/11, mua 2 ngày 05/11, hôm nay 20/11 ⟹ dùng **12**; hôm nay 10/11 ⟹ **10**; quý mốc 15/01, hóa đơn tháng 02 ⟹ 01/02; mốc 31/01, hóa đơn tháng 02 ⟹ 28/02; **hồi quy seed**: sổ mở 01/01, mốc D0+20 (và D0+5), không thay đổi sổ, D0 = 07/12, 15/12, 28/12 ⟹ số kỳ vọng kiểu W9-INV-11 (Zoom), W9-INV-12 (GitHub), W9-INV-13 (Google Workspace, 11 seat) **bằng** luật cũ |
| T3.3 | gói năm vắt năm (hóa đơn 12.000.000 năm Y, phòng chịu 7/12) ⟹ **+5.000.000**; Finance xác nhận khác năm ⟹ âm đúng variance; hai tiền tệ ⟹ null (AC-4.3) |
| T3.4 | IT dùng được ⟹ [IT]; không ⟹ [Super Admin]; không cả hai ⟹ []; người ghi ≠ IT ⟹ không trong danh sách (AC-3.3) |

**Chuyển lane:** push + CI xanh ⟹ `LANE L3 DONE` ⟹ sang L4.

---

## Lane L4 — luật K1 (1–12 tháng, bỏ K1 năm mới) + PDF chính sách (~10 giờ, **làm sau L3; merge sau L1b**)

**Worktree:** thư mục `invoice-l4`, nhánh `feat/invoice-period-k1-pdf`, gốc `origin/dev` (không từ nhánh L3).
**Merge muộn:** L4 merge sau L3, L2, L5A, L1a, L1b. Làm xong ⟹ push + CI ⟹ `WAITING L4 for rebase after L1b merged`. **Trong lúc chờ:** không làm việc mới; nếu `dev` có commit mới của lane khác thì **có thể** rebase thử để phát hiện xung đột sớm (`git fetch origin && git rebase origin/dev`), ghi xung đột vào `PROGRESS-L4.md`. Khi điều phối báo L1b đã vào `dev`: `git fetch origin && git rebase origin/dev` (giữ dòng capability L1a trong `requests/README.md`; nhánh L2 đã có test K1 với cả 9 và 12), `pnpm openapi:export` + commit `openapi.json`, quick check, CI, `git push --force-with-lease` ⟹ `LANE L4 DONE`.

| Task | Nội dung (SPEC S5, S6) | Giờ |
| --- | --- | --- |
| T4.1 | `K1_TERM_LIMIT_MONTHS` 9 ⟹ **12** (`src/core/term-limit.ts`); sửa **mọi** chữ "1 to 9"/"1–9"/"1-9" về K1 — chạy `git grep -n -E "1 to 9|1–9|from 1 to 9|1-9 (tháng|months)" -- src test` (chạy được cả PowerShell lẫn Git Bash) để có danh sách, tối thiểu: `src/app/messages/requests-need.messages.ts`, `requests/access-request/access-request.errors.ts`, `requests/access-request/access-request.dto.ts`, `requests/draft/request-drafts.controller.ts`, `proposals.controller.ts`, `renewal-request.dto.ts`, `renewal-requests.controller.ts`, `requests/request-submission/access-requests.controller.ts`, `spend-submission.controller.ts`, `assessment-term-fit.service.ts`, `assessment.errors.ts`, `src/modules/requests/README.md` (2 dòng), chú thích `term-limit.ts`, `src/cli/seed/fixture/demo-fixture.types.ts`; ghi danh sách vào `PROGRESS-L4.md`. Spec `maxMonths: 9` ⟹ 12: `access-request.policy.spec.ts`, `request-ticket-precheck.service.spec.ts`, `request-facts.service.spec.ts`, 3 integration `access-request-new-software`, `proposal-case-b`, `request-amount-term` (D-n) | 2,5 |
| T4.2 | `PLAN.K1_ANNUAL_NOT_OFFERED` (422): `plan.policy.ts` `assertK1MonthlyOnly(provisioningType, referenceCommitmentMonths)`, gọi ở `PlanService` declare + update (gồm đổi gói đang có 12 sang K1); `plan.errors.ts`, `plan.http-errors.ts`, mô tả `plan.dto.ts` ("K1: chỉ 1"); mã vào `test/support/openapi-example-route-codes-catalog.ts` (route plan); harness `test/support/request-ticket-harness.ts` (+ `test/support/builders/catalog.builder.ts` nếu cần) tạo gói K1 năm **bằng SQL** như `test/integration/budgets/k1-annual-allocation.integration-spec.ts` (dữ liệu lịch sử, 18 spec tích hợp dùng harness) | 2 |
| T4.3 | PDF: `policyDocumentFormatSchema` (`policy-reading.dto.ts`) thêm `pdf` (hiện `markdown`/`html`); `src/modules/policies/reading/policy-document-pdf.ts` `renderPolicyPdf(detail): Promise<Uint8Array>` (nội dung như bản HTML: tiêu đề, mã, phiên bản, ngày hiệu lực, các mục, checklist; A4, lề 48pt, chữ 11pt, tiêu đề 18/14pt, ngắt dòng `widthOfTextAtSize`, sang trang, bỏ `**`/`_`/`` ` ``, `[t](u)` ⟹ `t (u)`, số trang ở chân); font: chép `src/cli/seed/assets/fonts/NotoSans-Regular.ttf` + `OFL.txt` sang `src/infrastructure/pdf/fonts/` + `README.md` (Noto Sans Regular, SIL Open Font License 1.1, nguồn như README seed); `src/infrastructure/pdf/pdf-font.ts` `loadNotoSans(): Uint8Array` (đọc một lần); `nest-cli.json` thêm asset `{ "include": "infrastructure/pdf/fonts/*", "outDir": "dist" }`; controller: `Content-Type: application/pdf`, tên `<code>-v<n>.pdf`; **không** ghi audit; **bỏ** câu `POLICY.DOCUMENT_DOWNLOADED` khỏi mô tả 200; OpenAPI thêm `application/pdf` (`format: binary`) | 5,5 |

**File sở hữu:** file trong bảng + `src/app/messages/policies.messages.ts` (nếu cần), `src/modules/policies/reading/*`, `src/infrastructure/pdf/**`, `nest-cli.json`, `src/modules/catalog/plan/{plan.dto,plan.policy,plan.service,plan.errors,plan.http-errors}.ts` (+spec). Mỗi `.ts` kèm spec.
**Cấm:** `isK1Annual`, `checkK1AnnualTerm`, `splitK1AnnualInvoice` (K1 năm cũ chạy tiếp); `src/modules/policies/initial/*` (nội dung chính sách do Super Admin sửa qua luồng nháp); `catalog/subscription/**`, `subscription-line/**`, `license-lot/**`; `requests/purchase-invoice/**`; `invoice-task/**`; seed ngoài chú thích `demo-fixture.types.ts`; trong `requests/README.md` chỉ 2 dòng 1–9.
**HĐ-7:** CHAT-A L2 (merge trước bạn) loại gói K1 năm khỏi kỳ tháng độc lập với hằng số của bạn — không cần làm gì thêm.

| Task | AC đo được (test) |
| --- | --- |
| T4.1 | K1 12 ⟹ null; 13 ⟹ **assert `TERM_MONTHS_OUT_OF_RANGE`** với `maxMonths: 12`; K1 năm cũ vẫn qua `checkK1AnnualTerm`; `openApi` không còn "1 to 9" cho K1 (AC-6.1, AC-6.3) |
| T4.2 | declare K1+12, update K1 thêm 12, update gói 12 sang K1 ⟹ **assert `PLAN.K1_ANNUAL_NOT_OFFERED`**; K2+12 ⟹ qua (AC-6.2); CI: 18 spec tích hợp qua harness xanh |
| T4.3 | `%PDF-`; chính sách dài ⟹ `PDFDocument.load(...).getPageCount() ≥ 2`; `ỹ`, `ữ` không ném; `format=docx` ⟹ **assert `VALIDATION_ERROR`**; chưa xuất bản ⟹ **assert `POLICY.NOT_PUBLISHED`** (409); không gọi audit; `pnpm build` một lần ⟹ có `dist/infrastructure/pdf/fonts/NotoSans-Regular.ttf` (ghi kết quả) |

**Kết thúc:** sau rebase + CI xanh ⟹ `LANE L4 DONE` ⟹ báo cáo cuối chat.
