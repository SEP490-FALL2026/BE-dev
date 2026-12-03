# PLAN 1.1 — Gói ngân sách gọn (budget-lite) — Implementation Plan theo lane

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (mỗi chat Neon làm tuần tự lane của mình). Mỗi task: `superpowers:test-driven-development` +
> `agent-skills:incremental-implementation`; kiểm nhanh BE: skill repo `be-quick-check`; migration: skill repo `create-migration` (+ agent `prisma-migration-reviewer` nếu có);
> API: `agent-skills:api-and-interface-design`; đỏ lạ: `superpowers:systematic-debugging`; cuối lane: `superpowers:verification-before-completion`. Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`,
> `superpowers:receiving-code-review` (áp `REVIEW-opus.md` — `REVIEW-APPLIED.md`), `superpowers:verification-before-completion`.

**Goal:** 5 hạng mục SPEC 1.1 (H1…H5), không cắt khối lượng, 3 chat Neon song song.

**Architecture:** H2 = hàm thuần `src/core/reserve-draw.ts` + `checkBudget(applyReserveCap)` (trần chỉ ở trigger `SUBMISSION` — Owner Q-9 = B), lưu `reserve_draw_minor`, CHECK DB.
H1 gỡ mặc định/lý do trong `budgets/budget` + `budgets/version`. H3 thêm lượt báo trong `BudgetReviewReminderService` + capability `budgets/adjustment-request/`. H4/H5: hàm
thuần `trailingVacantDays`, capability `budgets/stock-review/` (đọc) và `budgets/stock-idle-task/` (việc), mở việc trong `SharedPoolLineAlertService` thay cảnh báo IT. Không sửa
module `licensing`.

**Tech Stack:** NestJS + Prisma + PostgreSQL, Zod DTO, Jest (unit local; integration/http/flows trên CI GitHub).

**Spec:** `SPEC.md` 1.1 (mọi §, AC-n dưới đây là của SPEC). Q-9 Owner chốt B. **Q-10 mở** — A-T2 code theo Q-10 = B (mặc định điều phối); Owner chọn A thì điều phối báo sửa. Lượt 2 review: `REVIEW-APPLIED.md` "Lượt 2".

## Global Constraints

- **Repo gốc:** `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Nhánh tích hợp **`feat/budget-lite`** (điều phối tạo từ `origin/dev` và đẩy lên trước CP-1). Lane:
  `feat/budget-lite-b` (chat 1: B1), `feat/budget-lite-b2` (chat 1: B2 — tạo từ `feat/budget-lite-b` ngay sau khi push B1, **không chờ CP-1**:
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-b2 D:/FPT/FALL2026/Code/budget-lite-b2 feat/budget-lite-b`),
  `feat/budget-lite-a` (chat 2), `feat/budget-lite-c` (chat 3); worktree `D:/FPT/FALL2026/Code/budget-lite-<b|b2|a|c>` (b, a, c từ `origin/dev`). Bước J (chat 1) dùng worktree
  `D:/FPT/FALL2026/Code/budget-lite-j` trên `feat/budget-lite`.
- Lane push **nhánh của mình**; không PR (điều phối review + mở PR lane → `feat/budget-lite`, Owner merge); không push `dev`/`main`/`feat/budget-lite` — trừ chat 1 ở bước J.
  Đồng bộ nhánh tích hợp vào lane bằng `git merge --no-edit origin/feat/budget-lite` (không rebase nhánh đã push, không force push).
- Commit `feat(budgets|requests): … (budget-lite <lane>-Tn)` · `test(...)` · `docs: …`. Không dòng co-author/AI.
- Mã đúng chữ: lý do `RESERVE_DRAW_OVER_CAP`; lỗi `BUDGET_ADJUSTMENT_REQUEST.{NOT_HEAD,OPEN_EXISTS,NOT_FOUND,NOT_OPEN,MISMATCH}`, `STOCK_IDLE_TASK.{NOT_FOUND,NOT_ASSIGNEE,ALREADY_DONE}`;
  thông báo `BUDGET_MONTHLY_REVIEW_HEAD`, `BUDGET_ADJUSTMENT_REQUEST_SUBMITTED`, `BUDGET_ADJUSTMENT_REQUEST_ANSWERED`, `STOCK_IDLE_TASK_OPENED`, `STOCK_IDLE_TASK_OVERDUE`; kết quả
  `REASSIGN`, `REDUCE_AT_NEXT_ADJUSTMENT`; operationId `budgetAdjustmentRequestCreate/List/Decline`, `stockReviewList`, `stockIdleTaskList`, `stockIdleTaskOutcome`.
- Migration (SPEC §7): B1 `20261224000100`, A `…000200`, B2 `…000300`, C `…000400`. **Không** đổi số giữa các lane (gate `migration-order` chỉ so với
  `scripts/verify/merged-migrations.txt`); chỉ J đổi tên khi `dev` đã có migration lớn hơn.
- **File sinh** (`openapi.json`, `docs/generated/*`): mỗi lane **sinh và commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần:
  `git fetch origin && git merge --no-edit origin/feat/budget-lite`; xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh,
  `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột file khác ⟹ dừng, báo điều phối. CI của lane phải **xanh mọi job**. J chỉ sinh lại khi `dev`
  đã đi tiếp.
- **Neo trong file đăng ký chung:** mỗi lane chỉ chèn dòng ngay sau mục neo của mình (bảng §Neo), không sắp lại, không sửa dòng lane khác.
- Ranh giới ADR-0019: `ai-assist` chỉ import `src/core/reserve-draw.ts`; budgets đọc licensing chỉ qua API public đang dùng.
- Error test assert `error.code`. Luật tiền H2 có integration DB thật. Không xóa test — sửa theo SPEC §11. Máy: chỉ `be-quick-check`.
- Song song ngoài gói: `feat/plan-switch` (Neon), `fix/pre-demo-pass1` (seed hóa đơn + listener ghost seat) — SPEC §12.

## Neo

| File                                                                     | Lane B2                                                  | Lane C                                                                                                                                                                                  | Lane A                                                  |
| ------------------------------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `src/modules/notifications/public/notifications.types.ts`                | sau `'BUDGET_ADJUSTMENT_DECIDED'`                        | sau `'LICENSE_LOT_IDLE_COST_HIGH'` (:145)                                                                                                                                               | —                                                       |
| `src/modules/notifications/inbox/inbox.policy.ts`                        | sau `BUDGET_ADJUSTMENT_DECIDED` (khối điều chỉnh)        | sau `LICENSE_LOT_IDLE_COST_HIGH` (:163)                                                                                                                                                 | —                                                       |
| `src/modules/notifications/inbox/notification-target.policy.ts`          | sau `BUDGET_ADJUSTMENT_DECIDED` (:81)                    | **cuối** map                                                                                                                                                                            | —                                                       |
| chữ thông báo                                                            | `notification-texts-budget.types.ts`                     | `notification-texts-subscription.types.ts` (sau :280)                                                                                                                                   | `notification-labels.types.ts` (sau `OVER_RESERVE` :30) |
| `src/modules/budgets/budgets.module.ts` `providers`                      | sau provider `BudgetAdjustment*`                         | sau `SharedPoolLineAlertService`                                                                                                                                                        | —                                                       |
| `src/modules/budgets/budgets.module.ts` `controllers` (:164-175)         | sau `BudgetAdjustmentController`                         | sau `SeatMonthChargesController`                                                                                                                                                        | —                                                       |
| `test/support/openapi-example-manifest.ts`                               | `SUCCESS_MESSAGES` sau `budgetAdjustmentList` (:120-125) | chỉ 1 import + 1 spread `SUCCESS_MESSAGES_BUDGET_LITE_STOCK` sau `SUCCESS_MESSAGES_USAGE` (:27, :52) và `ROUTE_ERROR_CODES_BUDGET_LITE_STOCK` sau `ROUTE_ERROR_CODES_USAGE` (:39, :393) | —                                                       |
| `test/support/openapi-example-route-codes-budgets.ts`                    | thêm mã sau `budgetAdjustmentCreate` (:65)               | không sửa (file riêng `openapi-example-route-codes-budget-lite-stock.ts`)                                                                                                               | — (B1 sửa :278)                                         |
| `test/support/openapi-example-messages-*.ts` (mới)                       | —                                                        | `openapi-example-messages-budget-lite-stock.ts`                                                                                                                                         | —                                                       |
| `test/support/api-collection-registry*.ts`                               | file đang chứa `budgetAdjustmentList`, chèn sau nó       | file mới `api-collection-registry-nested-budget-lite-stock.ts` + 1 import/spread ở file gộp `api-collection-registry-nested.ts` sau mục cuối hiện có                                    | —                                                       |
| `src/cli/seed/steps/budget-targets.ts`                                   | —                                                        | —                                                                                                                                                                                       | không sửa :24-25 (B1 sửa: export + comment)             |
| `src/cli/seed/steps/budget.steps.spec.ts`                                | —                                                        | —                                                                                                                                                                                       | chỉ :20-35 (B1 chỉ :70-85)                              |
| `src/modules/audit/action-catalog/audit-action-catalog-budgets.types.ts` | sau khối `BUDGET_ADJUSTMENT.*`                           | **cuối** file                                                                                                                                                                           | —                                                       |
| `src/cli/seed/steps/budget.steps.ts`                                     | —                                                        | —                                                                                                                                                                                       | chỉ :280-322 (B1 chỉ :130-141)                          |
| `src/cli/seed/fixture/shared-demo-v5/index.ts`                           | không sửa (J đăng ký)                                    | không sửa                                                                                                                                                                               | không sửa                                               |

## Thứ tự, checkpoint

| Chat | Lane | Task                                                       | Cỡ  | AC                      |
| ---- | ---- | ---------------------------------------------------------- | --- | ----------------------- |
| 1    | B1   | B1-T1 H1 dự phòng nhập số + migration + seed gửi `reserve` | M   | AC-1, AC-2, AC-3        |
| 2    | A    | A-T1 hàm thuần trần                                        | S   | AC-4                    |
| 2    | A    | A-T2 dây kiểm (lần đầu/lần lại), migration, integration    | M   | AC-5…AC-8, AC-19, AC-20 |
| 2    | A    | A-T3 contract, nhãn, AI                                    | M   | AC-9                    |
| 2    | A    | A-T4 seed trần (sau khi B1 vào `feat/budget-lite`)         | M   | một phần AC-18          |
| 1    | B2   | B2-T1 báo trưởng phòng hằng tháng                          | S   | AC-10                   |
| 1    | B2   | B2-T2 đề nghị điều chỉnh + seed                            | M   | AC-11, AC-12            |
| 3    | C    | C-T1 `trailingVacantDays` + trường mới của dòng kho        | S   | AC-14                   |
| 3    | C    | C-T2 rà soát kho (đọc)                                     | M   | AC-13                   |
| 3    | C    | C-T3 việc kho (bảng, mở việc, ghi kết quả, nhắc quá hạn)   | M   | AC-15, AC-16, AC-17     |
| 3    | C    | C-T4 seed kho                                              | S   | một phần AC-18          |
| 1    | J    | J join: đăng ký seed, file sinh, README, CI toàn bộ        | S   | AC-18                   |

- **CP-1 (cuối ngày 1):** B1 push + CI xanh ⟹ PR `feat/budget-lite-b` → `feat/budget-lite`, review, merge. Chat 1 sang B2 ngay trên `feat/budget-lite-b2`. A xong A-T1 + đang A-T2.
  C xong C-T1.
- **CP-2 (cuối ngày 2):** A làm A-T4 (merge `origin/feat/budget-lite`; nếu B1 chưa vào thì merge `origin/feat/budget-lite-b`, ghi D-n), CI xanh ⟹ PR A (review Opus riêng — lane
  tiền) ⟹ merge. B2 và C mở PR.
- **CP-3 (ngày 3, trưa):** B2 và C merge (thứ tự nào cũng được, không đổi số migration). Chat 1 làm J ⟹ CI toàn bộ trên `feat/budget-lite` ⟹ điều phối mở PR `feat/budget-lite` → `dev`.

---

## Lane B (chat 1) — B1 rồi B2

### B1-T1: H1 dự phòng nhập số (M)

**Files:**

- Create: `prisma/migrations/20261224000100_budget_lite_drop_reserve_default_parameter/migration.sql`
- Modify: `src/modules/budgets/budget/budget.policy.ts:177-220` (gỡ `defaultReserveOf`, `reserveReasonMissing`; `versionFiguresOf` không nhận `reservePercent`/`defaultPercent`,
  không nhập ⟹ `0n`, trả `reservePercent: null`), `budget/budget.dto.ts:65-125` (gỡ `reservePercent` input + `oneReserve`; mô tả `reserve`: "An amount; left out, 0 — the department
  then has no reserve and a request over its base is blocked"; `reserveReason` "optional note") và `:230-232` (bỏ `defaultReserve`), `budget/version-view.service.ts:76,94-96`,
  `budget/budget-facts.service.ts:117-118`, `budget/version.repo.ts:34,63,76,99,173,405` (kiểu: input không còn `reservePercent`, cột đọc giữ), `version/version-figures.service.ts`
  (gỡ `defaultPercent`, `shareOf`, khối kéo theo :85-89), `version/version.service.ts:66,82`, `version/version-creation.service.ts:49,68`, `version/version-baseline-creation.service.ts:43,58`,
  `budget/budget.errors.ts:147-152` (`what: 'ADJUSTMENT'`), `budget/budget.http-errors.ts:335`, `version/budget-versions.controller.ts:109,220,268-272`,
  `operating-parameters/parameter-definitions-budget.types.ts:14-24`, `operating-parameters/README.md:66`, `test/support/budget-harness.ts:43`,
  `test/support/openapi-example-route-codes-budgets.ts:278`; seed `src/cli/seed/steps/budget-files.ts:5-12,76,128`, `file-builders.ts:62,177`, `budget.steps.ts:130-141`
  (gửi `reserve` số), `budget-targets.ts:24-25` (chỉ: `export` hằng % nội bộ + sửa comment, vì không còn tham số), `src/cli/seed/fixture/shared-demo-v5/finance.ts`
- Test: `budget/budget.policy.spec.ts`, `budget/budget.http-errors.spec.ts`, `operating-parameters/parameter-definitions.policy.spec.ts`, `parameter-change.service.spec.ts`,
  `test/integration/requests/budget-versions.integration-spec.ts`, `test/integration/budgets/budget-baseline-version.integration-spec.ts`, `budget-cycle-lifecycle.integration-spec.ts`,
  `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts`, `test/flows/mf4-budget.flow-spec.ts`, seed `budget-files.spec.ts`, `file-builders.spec.ts`,
  `budget.steps.spec.ts` **chỉ :70-85** (lane A sửa :20-35) — **sửa ca, không xóa**

- [ ] **Bước 1 test đỏ:** `versionFiguresOf({ carriedOverMinor: 200n })` ⟹ `{ reserveMinor: 0n, reservePercent: null }`; `{ reserveMinor: 30n }` ⟹ 30n. Integration AC-1, AC-2, AC-3.
- [ ] **Bước 2 migration** (chép mẫu `20261117100000_drop_zbb_parameters`):

```sql
-- Finance types the reserve of a department as an amount (budget-lite H1, Owner 03/12): the default share no longer exists and nothing reads it.
-- Every open value is closed, not deleted. Only data changes. Running it again closes nothing more.
DO $$
DECLARE other_than_default INTEGER;
BEGIN
    SELECT count(*) INTO other_than_default FROM "parameter_values"
     WHERE "valid_to" IS NULL AND "key" = 'BUDGET_RESERVE_DEFAULT_PERCENT' AND "value" <> '10'::jsonb;
    IF other_than_default > 0 THEN
        RAISE NOTICE 'BUDGET_RESERVE_DEFAULT_PERCENT: % open value(s) other than the default are closed.', other_than_default;
    END IF;
END $$;
UPDATE "parameter_values" SET "valid_to" = GREATEST(CURRENT_TIMESTAMP, "valid_from")
 WHERE "key" = 'BUDGET_RESERVE_DEFAULT_PERCENT' AND "valid_to" IS NULL;
```

- [ ] **Bước 3 code** theo danh sách; sau đó `grep -rn "reservePercent\|defaultReserve\|RESERVE_REASON_REQUIRED\|reserveDefaultPercent\|BUDGET_RESERVE_DEFAULT_PERCENT" src test`
      ⟹ chỉ còn cột/đọc `reservePercent` của phiên bản cũ.
- [ ] **Bước 4 seed:** phiên bản gửi `reserve` = `Math.round(base × % nội bộ seed / 100)`; `finance.ts` thêm 2 phòng dự phòng khác 10 % (một số lẻ, một 0 — phòng 0 không nằm
      trong kịch bản _dùng dự phòng_).
- [ ] **Bước 5:** `be-quick-check`; sinh + commit file sinh (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`); commit `feat(budgets): Finance types the reserve as
  an amount (budget-lite B1-T1)`; đồng bộ `origin/feat/budget-lite` theo Global Constraints; push `feat/budget-lite-b`; `gh workflow run ci.yml --ref feat/budget-lite-b`
      (mọi job xanh); báo điều phối (CP-1).

### B2-T1: báo trưởng phòng hằng tháng (S)

Ngay sau khi push B1 (không chờ CP-1): `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-b2 D:/FPT/FALL2026/Code/budget-lite-b2
feat/budget-lite-b`; B2 làm ở worktree đó.

**Files:** Modify `src/modules/budgets/review/reminder/budget-review-reminder.service.ts:36-68` (thêm `askHeadsToReview(due)` gọi ngay sau `askToClose`, không phụ thuộc kết quả của
nó), repo đọc "Cost Center có phiên bản đã duyệt của năm" (dùng hàm có sẵn của `VersionRepo` nếu có; không có thì thêm `approvedCostCenterIdsOf(year)` vào
`budgets/budget/version.repo.ts`), 4 file thông báo (neo B2) với `BUDGET_MONTHLY_REVIEW_HEAD: ['costCenterId','year','month']`, đích `route('budgetMine')`, chữ vi/en (không số
tiền). Test: `reminder/budget-review-reminder.service.spec.ts`.

- [ ] Test đỏ AC-10 (2 CC có phiên bản, 1 có trưởng phòng ⟹ 1 + `BUDGET_REVIEW_DUE`; tháng đã chốt ⟹ Finance 0, trưởng phòng 1; chạy lại ⟹ 0).
- [ ] Code: mỗi CC `departmentsOf` → `currentHeadOf(departmentId, today)` (mẫu `threshold/threshold-notifier.service.ts:19-38`), `eventKey` `budgetMonthlyReviewHead:<cc>:<yyyy-mm>`.
- [ ] `be-quick-check` + jest theo file; commit `feat(budgets): tell each head to review the month (budget-lite B2-T1)`.

### B2-T2: đề nghị điều chỉnh + seed (M)

**Files:**

- Create: `prisma/migrations/20261224000300_budget_lite_adjustment_requests/migration.sql`; `src/modules/budgets/adjustment-request/budget-adjustment-request.{controller,service,repo,dto,errors,http-errors,policy}.ts`
  - spec cạnh file; `test/integration/budgets/budget-adjustment-request.integration-spec.ts`; `test/http/budgets/budget-adjustment-requests.http-spec.ts`;
    `src/cli/seed/steps/budget-lite-adjustment.steps.ts` (+ spec)
- Modify: `prisma/models/budgets.prisma` (model `BudgetAdjustmentRequest` + quan hệ ngược ở `BudgetAdjustment`), `budgets/budgets.module.ts` (neo B2),
  `adjustment/budget-adjustment.dto.ts:14-37` (+ `adjustmentRequestId?: z.uuid()`; view + `adjustmentRequestId`), `adjustment/budget-adjustment-create.service.ts:34-70`,
  `adjustment/budget-adjustment.controller.ts` (mô tả + lỗi), `adjustment/budget-adjustment-query.service.ts` (join ngược), thông báo (neo B2: 2 mã), catalog audit (neo B2),
  `budgets.module.ts` `controllers` (sau `BudgetAdjustmentController`), test đăng ký (neo B2): `test/support/openapi-example-manifest.ts` (`SUCCESS_MESSAGES` sau
  `budgetAdjustmentList` :120-125: `budgetAdjustmentRequestCreate/List/Decline`), `test/support/openapi-example-route-codes-budgets.ts` (mã mới sau `budgetAdjustmentCreate` :65),
  file `test/support/api-collection-registry*.ts` đang chứa `budgetAdjustmentList` (chèn sau nó)

- [ ] **Migration** theo SPEC §7 mục 3 (CHECK trạng thái ⇔ cột; unique một `SUBMITTED`/(CC, năm); unique `adjustment_id`; FK). `pnpm prisma:validate`.
- [ ] **Test đỏ policy** `matchOf(request, shape)`: khớp ⟹ null; `SUPPLEMENT` khác `toCostCenterId` ⟹ `'costCenterId'`; `RETURN` so `fromCostCenterId`; khác năm ⟹ `'year'`;
      `TRANSFER` ⟹ `'kind'`.
- [ ] **Code gửi:** `@RequireRoles('MANAGER')`; CC thuộc `facts.headedUnitsFor(actor.employeeId, today, year)` ⟹ không thì 403 `NOT_HEAD`; `yearHasEnded` ⟹ `BudgetYearEndedError`;
      kỳ khóa + có phiên bản đã duyệt: dùng lại kiểm của `BudgetAdjustmentJudgeService`/locks (mã `BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED` 409, `BUDGET_ADJUSTMENT.NO_BUDGET` **422**);
      insert gặp unique `SUBMITTED` ⟹ 409 `OPEN_EXISTS` (`details.requestId`) — insert là lệnh cuối của transaction gửi, nên bắt `23505` ở đây an toàn.
- [ ] **Code lập từ đề nghị:** thứ tự khóa kỳ `FOR UPDATE` → năm theo id (như hiện có) → hàng đề nghị `FOR UPDATE`; `NOT_OPEN`/`MISMATCH`; insert điều chỉnh; đề nghị
      `ADJUSTMENT_CREATED` + `adjustment_id`; báo trưởng phòng; Audit. **Từ chối:** `FINANCE`, khóa hàng đề nghị, `DECLINED`, báo, Audit.
- [ ] **Integration + http:** AC-11, AC-12 (mọi lỗi assert `error.code`; 15 tr ≠ 18 tr vẫn 201).
- [ ] **Seed:** `budget-lite-adjustment.steps.ts` — 2 `SUBMITTED`, 2 `ADJUSTMENT_CREATED` (1 điều chỉnh `PENDING`, 1 `APPROVED`), 2 `DECLINED`; `noticeDue(now)` với `now` = ngày làm
      việc thứ 5 của tháng này nếu đã qua, không thì tháng trước (S-5). Không đăng ký vào `index.ts` (J làm).
- [ ] `be-quick-check` + jest theo file; sinh + commit file sinh; đồng bộ `origin/feat/budget-lite` (Global Constraints); push `feat/budget-lite-b2`;
      `gh workflow run ci.yml --ref feat/budget-lite-b2` (mọi job xanh); báo điều phối (CP-2/CP-3). Không đổi số migration.

### J — join (chat 1, sau khi B1, A, B2, C đã merge vào `feat/budget-lite`)

- [ ] `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` ;
      `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/budget-lite-j feat/budget-lite` (đã có thì `git -C …/budget-lite-j pull --ff-only`).
      Kiểm `git log --oneline origin/dev..HEAD` có đủ commit của B1, A, B2, C.
- [ ] Nếu `origin/dev` đã đi tiếp (plan-switch, pre-demo-pass1, F-1…): `git merge --no-edit origin/dev`. Xung đột: file thông báo/README ⟹ giữ cả hai phía; `openapi.json`,
      `docs/generated/*` ⟹ lấy bản `origin/dev` rồi sinh lại (bước dưới); migration `20261224…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` đổi tên lên lớn hơn, giữ thứ tự
      B1 < A < B2 < C; `scripts/verify/merged-migrations.txt` không sửa (điều phối sửa khi merge vào `dev`).
- [ ] Đăng ký 3 bước seed mới (`budget-lite-cap`, `budget-lite-adjustment`, `budget-lite-stock`) ở `src/cli/seed/fixture/shared-demo-v5/index.ts` (đúng thứ tự phụ thuộc: sau bước ngân
      sách/Request hiện có); cập nhật `shared-demo-v5/README.md` §5 + spec seed assert số bản ghi SPEC §9.
- [ ] Chỉ khi bước merge `origin/dev` ở trên có thay đổi: `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm
      SPEC §6. Cập nhật `src/modules/budgets/README.md` (B1, B2, C),
      kiểm `requests/README.md` (A đã sửa), `operating-parameters/README.md` (B1).
- [ ] Viết `docs/reviews/budget-lite-2026-12-03/DOCS-CHANGES.md` (SPEC §14 + ca §11, ghi theo code thật) và `PROGRESS.md` (lane, hash, CI từng lane).
- [ ] `be-quick-check` đủ 7 bước; commit `docs: budget-lite join — seed registry, openapi, module docs (budget-lite J)`; push `feat/budget-lite`;
      `gh workflow run ci.yml --ref feat/budget-lite`; chờ **mọi job xanh** (unit, integration, http, flows, gates, seed v5). Đỏ ⟹ `superpowers:systematic-debugging`, sửa tối thiểu
      trên `feat/budget-lite` (đỏ thuộc lane nào ghi rõ lane), chạy lại. Báo điều phối mở PR vào `dev`.

---

## Lane A (chat 2) — H2 trần 20 % (lane tiền)

### A-T1: hàm thuần (S)

**Files:** Create `src/core/reserve-draw.ts`, `src/core/reserve-draw.spec.ts`. Modify `src/modules/requests/spend/budget-check.policy.ts` (`:26`, `:73-77`, `:100-111`, `:174-207`),
`spend/budget-check.service.ts` (chỉ truyền `applyReserveCap: false` tạm để typecheck xanh — S-2). Test `budget-check.policy.spec.ts`.

- [ ] **Test đỏ:** `reserveDrawOf(12n, 2n) = 2n` (cost, overBase); `reserveDrawOf(15n, 5n) = 5n` (ca g: 2 + 13, overBase 5); `reserveDrawCapOf(20_000_003n) = 4_000_000n`;
      `isOverReserveDrawCap(4_000_000n, 20_000_003n) = false`, `(4_000_001n, 20_000_003n) = true`, `(1n, 0n) = true`. Policy: ca a–g SPEC §3.2 với `applyReserveCap: true`; ca c với
      `false` ⟹ `USES_RESERVE`, `reserveDrawMinor null`; dự phòng 0 ⟹ chỉ `OVER_RESERVE`; `priceExpired` + trần ⟹ `['PRICE_EXPIRED','RESERVE_DRAW_OVER_CAP']`; số tiền 0 ⟹ không draw.
- [ ] **Code:**

```ts
// src/core/reserve-draw.ts
/** 20 % of the reserve Finance set: the most a request (with the earlier items of its ticket that passed) may take from it, judged on the first check only (Owner 03/12, Q-9 = B). */
export const RESERVE_DRAW_CAP_PERCENT = 20n;

/** What a request takes from the reserve: how far it (with the earlier passed items of its ticket) is over the base, never more than their cost. */
export const reserveDrawOf = (costWithEarlierMinor: bigint, overBaseMinor: bigint): bigint =>
  costWithEarlierMinor < overBaseMinor ? costWithEarlierMinor : overBaseMinor;

/** The cap, rounded down to the minor unit: comparing a whole draw with it is the same as comparing with the exact 20 %. */
export const reserveDrawCapOf = (reserveMinor: bigint): bigint => (reserveMinor * RESERVE_DRAW_CAP_PERCENT) / 100n;

export const isOverReserveDrawCap = (drawMinor: bigint, reserveMinor: bigint): boolean =>
  drawMinor > reserveDrawCapOf(reserveMinor);
```

```ts
// budget-check.policy.ts (phần đổi)
export type BlockReason = 'PRICE_EXPIRED' | 'NO_APPROVED_BUDGET' | 'OVER_RESERVE' | 'RESERVE_DRAW_OVER_CAP';
export interface CheckInput {
  slice: YearSlice;
  priceExpired: boolean;
  /** The first check of a request (trigger SUBMISSION) judges the cap of the reserve; a check made again never does (Owner 03/12, Q-9 = B). */
  applyReserveCap: boolean;
  /** What the earlier items of the same ticket that passed cost in the year; 0 outside a ticket. */
  earlierTicketCostMinor?: bigint;
}
// CheckResult thêm: reserveDrawMinor: bigint | null;

export function checkBudget(input: CheckInput): CheckResult {
  const { slice } = input;
  const year = slice.budget ? judgeYear(slice, slice.budget) : withoutBudget(slice);
  const overBase = over(slice.costMinor, year.remainingBaseMinor);
  const draw =
    input.applyReserveCap && overBase !== null && year.code === 'BUDGET_OK'
      ? reserveDrawOf(slice.costMinor + (input.earlierTicketCostMinor ?? 0n), overBase)
      : null;
  const overCap = draw !== null && year.reserveMinor !== null && isOverReserveDrawCap(draw, year.reserveMinor);
  const blockReasons = blockReasonsOf(year, input.priceExpired, overCap);
  const outcome: BudgetOutcome =
    blockReasons.length > 0 ? 'BLOCKED' : overBase !== null ? 'USES_RESERVE' : 'WITHIN_BASE';

  return {
    years: [year],
    outcome,
    blockReasons,
    overBaseByMinor: overBase,
    overByMinor: blockReasons.includes('OVER_RESERVE') ? over(slice.costMinor, year.remainingWithReserveMinor) : null,
    reserveDrawMinor: outcome === 'USES_RESERVE' || overCap ? draw : null,
    staleCostEvidence: input.priceExpired,
    route: outcome === 'BLOCKED' ? 'BLOCKED' : 'SPEND_APPROVAL',
  };
}

function blockReasonsOf(year: YearResult, priceExpired: boolean, overCap: boolean): BlockReason[] {
  const reasons: BlockReason[] = [];
  if (priceExpired) reasons.push('PRICE_EXPIRED');
  if (year.code === 'NO_ACTIVE_BUDGET') reasons.push('NO_APPROVED_BUDGET');
  if (year.code === 'INSUFFICIENT_BUDGET') reasons.push('OVER_RESERVE');
  else if (overCap) reasons.push('RESERVE_DRAW_OVER_CAP');
  return reasons;
}
```

- [ ] `pnpm jest src/core/reserve-draw.spec.ts src/modules/requests/spend/budget-check.policy.spec.ts`; `pnpm typecheck` xanh; commit `feat(requests): reserve draw cap (budget-lite A-T1)`.

### A-T2: dây kiểm lần đầu/lần lại, migration, integration (M)

**Files:** Create `prisma/migrations/20261224000200_budget_lite_reserve_draw_cap/migration.sql`, `test/integration/requests/spend-budget-check-reserve-cap.integration-spec.ts`.
Modify `prisma/models/requests.prisma` (`RequestBudgetCheck` + `reserveDrawMinor`, comment `blockReasons` :715), `spend/budget-check.repo.ts` (`insert`, `toRecord`, `CheckRecord`,
mới `earlierTicketCost`, mới `latestSubmissionDraws(requestIds)`), `spend/budget-check.service.ts` (`computeOn` nhận `trigger`; `run` :109, `compute` :151 truyền trigger; ghi
`reserveDrawMinor`).

- [ ] **Migration:**

```sql
-- Owner 03/12 (budget-lite H2, Q-9 = B): on its first check a request, with the earlier items of its ticket that passed, never takes more than 20 % of the reserve.
-- The part it takes is kept on that first check only; a check made again never judges the cap.
ALTER TABLE "request_budget_checks" ADD COLUMN IF NOT EXISTS "reserve_draw_minor" BIGINT;
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_check"
    CHECK ("reserve_draw_minor" IS NULL OR "reserve_draw_minor" > 0);
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_block_reasons_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_block_reasons_check"
    CHECK ("block_reasons" <@ ARRAY['OVER_RESERVE', 'NO_APPROVED_BUDGET', 'PRICE_EXPIRED', 'RESERVE_DRAW_OVER_CAP']::TEXT[]);
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_cap_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_cap_check" CHECK (
    NOT ('RESERVE_DRAW_OVER_CAP' = ANY ("block_reasons"))
    OR ("reserve_draw_minor" IS NOT NULL AND NOT ('OVER_RESERVE' = ANY ("block_reasons"))));
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_first_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_first_check" CHECK (
    ("reserve_draw_minor" IS NULL AND NOT ('RESERVE_DRAW_OVER_CAP' = ANY ("block_reasons"))) OR "trigger" = 'SUBMISSION');
ALTER TABLE "spend_batch_items" DROP CONSTRAINT IF EXISTS "spend_batch_items_stop_check";
ALTER TABLE "spend_batch_items" ADD CONSTRAINT "spend_batch_items_stop_check" CHECK (
    ("outcome" = 'STOPPED' AND "stop_reason" IS NOT NULL
        AND "stop_reason" IN ('PLAN_LINE_REQUIRED', 'STALE_COST_EVIDENCE', 'CLOSED_OR_EXPIRED_BUDGET_PERIOD', 'PRICE_MISSING', 'RATE_MISSING',
                              'OVER_RESERVE', 'NO_APPROVED_BUDGET', 'PRICE_EXPIRED', 'REPLY_NOTE_REQUIRED', 'RESERVE_DRAW_OVER_CAP'))
    OR ("outcome" IN ('SENT_TO_APPROVER', 'SENT_TO_FINANCE', 'AWAITING_RESERVE_CONFIRMATION') AND "stop_reason" IS NULL));
```

- [ ] **Repo `earlierTicketCost`** (C-1 — không đọc `over_base_by_minor`):

```ts
/** What the earlier items of the ticket that passed cost in the year (`QĐ-117k`(1)): whatever their outcome, they are already in what is left of the base of this one. */
async earlierTicketCost(
  tx: DbTx,
  input: { requestId: string; ticketId: string; position: number; costCenterId: string; year: number; currentYear: number },
): Promise<bigint> {
  // The year the same way `queryPending` reads it: an item still waiting from an earlier year is carried into the current one.
  const [row] = await tx.$queryRaw<{ total: bigint }[]>`
    SELECT COALESCE(SUM(y.cost_minor), 0)::bigint AS total
      FROM access_requests r
      JOIN LATERAL (
        SELECT c.id, c.outcome, c.cost_center_id FROM request_budget_checks c WHERE c.request_id = r.id ORDER BY c.number DESC LIMIT 1
      ) latest ON true
      JOIN request_budget_check_years y ON y.check_id = latest.id
     WHERE r.ticket_id = ${input.ticketId}::uuid AND r.ticket_position < ${input.position}::int AND r.id <> ${input.requestId}::uuid
       AND r.state IN ('AWAITING_SPEND_DECISION', 'EXECUTING', 'COMPLETED')
       AND latest.outcome IN ('WITHIN_BASE', 'USES_RESERVE')
       AND COALESCE(latest.cost_center_id, r.cost_center_id) = ${input.costCenterId}::uuid
       AND GREATEST(y.year, ${input.currentYear}::int) = ${input.year}::int`;
  return row?.total ?? 0n;
}

/** Whether the request already passed a first check (Owner Q-10 = B, default): a request sent again after a return is not judged on the cap again. */
async hasPassedSubmission(tx: DbTx, requestId: string): Promise<boolean> {
  const [row] = await tx.$queryRaw<{ passed: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM request_budget_checks c
       WHERE c.request_id = ${requestId}::uuid AND c."trigger" = 'SUBMISSION' AND c.outcome IN ('WITHIN_BASE', 'USES_RESERVE')
    ) AS passed`;
  return row?.passed ?? false;
}
```

- [ ] **Service (code theo Q-10 = B; nếu Owner chọn A, điều phối báo sửa — bỏ `hasPassedSubmission`):** `computeOn(tx, request, today, costCenter, trigger, scope?)`:
      `const applyReserveCap = trigger === 'SUBMISSION' && !(await this.checks.hasPassedSubmission(tx, request.id))`; nếu `applyReserveCap && request.ticket &&
  costCenter.id !== null` ⟹ `earlierTicketCostMinor = await this.checks.earlierTicketCost(tx, { …, year, currentYear: fiscalYearOf(today) })`. `run` ghi `reserveDrawMinor: result.reserveDrawMinor`. **Không** thêm khóa:
      `run` đã `lockBudgetYears` (:108, `pg_advisory_xact_lock`, `budget-check.repo.ts:158-165`) trước khi đọc ⟹ hai lần đầu cùng (CC, năm) tuần tự (AC-20).
      `latestSubmissionDraws(requestIds): Map<requestId, bigint | null>` = `reserve_draw_minor` của kiểm `trigger = 'SUBMISSION'` mới nhất **có** `reserve_draw_minor` (A-T3 dùng
      cho `reserveDraw`).
- [ ] **Integration (CI):** AC-5 (trình lô 15 tr / 12 tr), AC-6 (ca g, ca j, Q-10 (1) Request bị chặn trần trình lại sau khi giảm còn 13 tr ⟹ qua / 14,5 tr ⟹ vẫn chặn; Q-10 (2)
      Request đã qua bị _Trả về_ rồi trình lại khi phần vượt 7 tr ⟹ không kiểm trần, `USES_RESERVE`), AC-7 (ca h: duyệt A thành công, hàng kiểm
      `SPEND_DECISION` có `reserve_draw_minor` null; ca i: fixture thêm cam kết 19 tr ⟹ 409 `SPEND.RECHECKED_RETURNED_TO_HEAD` `reasons ['OVER_RESERVE']`), AC-8 (chèn thẳng 3 hàng vi
      phạm ⟹ `23514`), AC-19 (Request một bước của trưởng phòng), AC-20 (hai transaction song song `Promise.all` × 10 lần, mỗi lần đúng một `USES_RESERVE` + một
      `RESERVE_DRAW_OVER_CAP`, không `40P01`; mẫu đồng thời ở test integration hiện có của requests).
- [ ] `pnpm typecheck`, `pnpm jest src/modules/requests/spend/budget-check.policy.spec.ts src/modules/requests/spend/budget-check.service.spec.ts` (nếu có), `pnpm test:gates`; commit
      `feat(requests): first-check reserve cap, ticket items, kept draw (budget-lite A-T2)`.

### A-T3: contract, nhãn, AI (M)

**Files:** `requests/budget-check/budget-check.dto.ts:57` (+ `reserveDraw`, `reserveDrawCap`), `spend-approval-view/spend-approval.dto.ts:100` + `spend-approval.mapper.ts`,
`spend/spend-submission.dto.ts:107,160,188`, `access-request/access-request.dto.ts:300`, `spend/spend-submission.policy.ts:15-23` (`StopReason`), `spend/spend-status.service.ts:10-16`
(kiểu `blockedReasons`; `reserveDraw` từ `latestSubmissionDraws`, `reserveDrawCap` = `reserveDrawCapOf(years[0].reserveMinor)`), `group-request/group-request.http-errors.ts:143`,
mô tả lỗi `spend-approval/spend-approvals.controller.ts:148`, `group-line-decisions/group-lines.controller.ts:197`, `spend/spend.http-errors.ts:90-95` (doc),
`notifications/inbox/notification-text/notification-labels.types.ts` (neo A), `ai-assist/decision-analysis/facts/analysis-facts.service.ts:15-21` (chỉ `estimate`),
`requests/README.md:149`. Chỉ đọc, không sửa: `status/rules/status-rules-budget-check.policy.ts`. Test: spec DTO/mapper hiện có (thêm ca lý do mới), `analysis-facts.service.spec.ts`.

- [ ] Test đỏ AC-9; DTO parse `['RESERVE_DRAW_OVER_CAP']`; view có `reserveDraw` của kiểm lần đầu khi kiểm mới nhất là `SPEND_DECISION`.
- [ ] Code AI (bước nhu cầu là lúc trước lần kiểm đầu ⟹ áp trần đúng Q-9 = B; bước chi đọc kết quả thật — `:115` không đổi):

```ts
function estimate(row: RequestSource, balance: Balance | undefined): string | undefined {
  if (!balance || row.amountMinor === null || row.amountCurrency !== balance.currency) return undefined;
  const remainingBase = balance.baseMinor - balance.spentMinor - balance.heldMinor - balance.runningUncommittedMinor;
  if (row.amountMinor <= remainingBase) return 'WITHIN_BASE';
  if (row.amountMinor > remainingBase + balance.reserveMinor) return 'BLOCKED';
  // An estimate before the first check: the earlier items of a ticket are not summed here (the real check does).
  return isOverReserveDrawCap(reserveDrawOf(row.amountMinor, row.amountMinor - remainingBase), balance.reserveMinor)
    ? 'BLOCKED'
    : 'USES_RESERVE';
}
```

- [ ] Nhãn `RESERVE_DRAW_OVER_CAP: { vi: 'phần lấy từ dự phòng vượt 20 % dự phòng của phòng', en: 'the part taken from the reserve is over 20 % of the department reserve' }`.
      Mô tả API enum: "only on the first check of a request (submission, batch; sent again after a return only if it never passed one); never on a decision or a
      confirmation".
- [ ] `be-quick-check` + jest theo file; commit `feat(requests): reserve draw cap on the wire and in AI (budget-lite A-T3)`.

### A-T4: seed trần (M — sau khi B1 vào `feat/budget-lite`)

- [ ] `git fetch origin && git merge --no-edit origin/feat/budget-lite`; nếu B1 chưa vào `feat/budget-lite` ⟹ `git merge --no-edit origin/feat/budget-lite-b`, ghi D-n.
- [ ] `budget.steps.ts:280-322` + `budget-targets.ts` (**không** sửa :24-25 — của B1) + `budget.steps.spec.ts` **chỉ :20-35**: phòng "chặt" — mọi Request `USES_RESERVE` có `draw` ≤ trần **lúc trình** (duyệt không kiểm trần); giữ ≥ 2 `USES_RESERVE`, ≥ 2
      `OVER_RESERVE`. Bước mới `src/cli/seed/steps/budget-lite-cap.steps.ts` (+ spec): 2 Request `RESERVE_DRAW_OVER_CAP` (1 cá nhân trình lô, 1 mục 2 phiếu có mục 1 đã qua). Không đăng ký
      `index.ts`.
- [ ] jest các spec seed; sinh + commit file sinh; đồng bộ `origin/feat/budget-lite` (Global Constraints); push `feat/budget-lite-a`; `gh workflow run ci.yml --ref
  feat/budget-lite-a` (mọi job xanh); báo điều phối (CP-2; review Opus riêng PR A).

---

## Lane C (chat 3) — H4 rà soát kho + H5 việc kho

### C-T1: `trailingVacantDays` + trường mới của dòng kho (S)

**Files:** Modify `budgets/shared-pool-line/shared-pool-line.policy.ts` (+ `trailingVacantDays`), `shared-pool-line-label.policy.ts` (export `countHeldOnDay` nếu cần),
`shared-pool-line-facts.service.ts:29-46,116-225` (`SharedPoolLineDetail` + `vacantSeatsAtMonthEnd`, `trailingVacantDays`, `vendorMinimumSeats`, `nextAdjustmentOn`, `endedSeats:
{ assignmentId, endedOn }[]`). Create `shared-pool-line-facts-vacancy.spec.ts` (file mới — không sửa spec F-1 đang đổi). Test `shared-pool-line.policy.spec.ts` (AC-14).

- [ ] Test đỏ AC-14 (30 ngày trọn Trống ⟹ 30; chỉ trong tối thiểu ⟹ 0; hai dòng: dòng A dư 1 seat từ 21/04 tới 30/04, dòng B đủ ⟹ 10).
- [ ] Code (tính theo dòng gói — N-6):

```ts
/** One line of a subscription on the days of a month: what it bought each day, its vendor minimum, and the seats held on its plan. */
export interface VacancyLine {
  purchasedOn: (day: BusinessDate) => number | null;
  minimumSeats: number | null;
  held: readonly HeldSeatInterval[];
}

/** Days in a row up to the last day of the month with at least one seat free beyond the vendor minimum, over every line (budget-lite H4). `days` ascending. */
export function trailingVacantDays(days: readonly BusinessDate[], lines: readonly VacancyLine[]): number {
  let count = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i] as BusinessDate;
    let free = 0;
    for (const line of lines) {
      const bought = line.purchasedOn(day);
      if (bought === null) continue;
      free += Math.max(0, bought - Math.max(countHeldOnDay(line.held, day), line.minimumSeats ?? 0));
    }
    if (free < 1) break;
    count += 1;
  }
  return count;
}
```

- [ ] jest theo file; commit `feat(budgets): vacant days of a pool line (budget-lite C-T1)`.

### C-T2: rà soát kho (M)

**Files:** Create `src/modules/budgets/stock-review/stock-review.{controller,service,dto}.ts` + spec; `test/http/budgets/stock-reviews.http-spec.ts`. Modify
`budgets/seat-month/seat-month.repo.ts` (+ `lastDepartmentOfAssignments(assignmentIds)`), `budgets/budgets.module.ts` (neo C: `providers` sau `SharedPoolLineAlertService`,
`controllers` sau `SeatMonthChargesController`). Test đăng ký — file **riêng** của C: create `test/support/openapi-example-messages-budget-lite-stock.ts`
(`SUCCESS_MESSAGES_BUDGET_LITE_STOCK`), `test/support/openapi-example-route-codes-budget-lite-stock.ts` (`ROUTE_ERROR_CODES_BUDGET_LITE_STOCK`),
`test/support/api-collection-registry-nested-budget-lite-stock.ts`; ở file gộp chỉ thêm 1 import + 1 spread: `openapi-example-manifest.ts` sau `SUCCESS_MESSAGES_USAGE` (:27, :52) và
sau `ROUTE_ERROR_CODES_USAGE` (:39, :393), `api-collection-registry-nested.ts` sau mục cuối hiện có (C-T3 thêm 2 route việc kho vào cùng 3 file riêng).

- [ ] Test đỏ AC-13 (unit service với facts giả; http: vai, tháng chưa hết 422).
- [ ] Code: `@RequireRoles('FINANCE','IT_ADMIN')`, operationId `stockReviewList`; `linesOfMonth(month, undefined, 500)` rồi phân trang trong bộ nhớ; `vacatedFrom` = `endedSeats` có
      `endedOn` ≥ cuối tháng − `vacantDays`, mới nhất trước, cắt `vacantSeatsAtMonthEnd`, phòng qua `lastDepartmentOfAssignments` + `organizationReads.getDepartmentBriefs`; lô:
      `LicenseLotStockApi.listAccountVacancies(lastDay)` + `LicenseLotApi.findLotsByIds` (đơn giá), `ratioPercent` từ luật lô hiện có; `task` = `null` tới C-T3. Sắp SPEC §3.4.
- [ ] `be-quick-check` + jest theo file; sinh + commit file sinh; commit `feat(budgets): stock review of an ended month (budget-lite C-T2)`.

### C-T3: việc kho (M)

**Files:** Create `prisma/models/budgets-stock.prisma` (model `StockIdleTask`, không quan hệ), `prisma/migrations/20261224000400_budget_lite_stock_idle_tasks/migration.sql`,
`src/modules/budgets/stock-idle-task/stock-idle-task.{controller,service,repo,policy,dto,errors,http-errors}.ts`, `stock-idle-task-opening.service.ts` + spec;
`test/integration/budgets/stock-idle-task.integration-spec.ts`; `test/http/budgets/stock-idle-tasks.http-spec.ts`. Modify `shared-pool-line/shared-pool-line-alert.service.ts:28-121`
(thay `notifyInApp(IDLE_…)` bằng `opening.openFor(month, subDeliveries, lotDeliveries)`; giữ `resolveRecipient`; thêm `remindOverdue(today)` gọi trong `warnIdleRatioForMonth` — **không**
sửa `budget-review-reminder.service.ts`), `stock-review/stock-review.service.ts` (gắn `task`), `budgets.module.ts`, thông báo (neo C), catalog audit (neo C). Test sửa ca (không
xóa): `shared-pool-line-alert.service.spec.ts`, `test/integration/budgets/license-lot-charges.integration-spec.ts`.

- [ ] Migration SPEC §7 mục 4; `pnpm prisma:validate`.
- [ ] Test đỏ policy `overdueReminderDue(today, dueOn, isMonday)`: hôm sau `dueOn` ⟹ true; thứ Hai sau đó ⟹ true; ngày thường khác ⟹ false (eventKey theo ngày chặn gửi lặp).
- [ ] Code mở việc (N-2):

```sql
INSERT INTO stock_idle_tasks (id, organization_id, subject_kind, subject_id, month, ratio_percent, assignee_employee_id, due_on, state, created_at)
SELECT ${id}::uuid, ${org}::uuid, ${kind}, ${subjectId}::uuid, ${month}::date, ${ratio}::numeric, ${assignee}::uuid, ${dueOn}::date, 'OPEN', now()
 WHERE NOT EXISTS (SELECT 1 FROM stock_idle_tasks WHERE subject_kind = ${kind} AND subject_id = ${subjectId}::uuid AND state = 'OPEN')
ON CONFLICT DO NOTHING
RETURNING id
```

Có `id` trả về ⟹ báo `STOCK_IDLE_TASK_OPENED` (`eventKey stockIdleTaskOpened:<taskId>`) + Audit `STOCK_IDLE_TASK.OPENED`. `dueOn = addWorkingDays(today, 5, nonWorkingDates)`
(`src/core/working-days.ts:29`; lịch nghỉ qua `OperatingParametersApi.getNonWorkingDates`). Ghi kết quả: khóa hàng `FOR UPDATE`; người khác ⟹ 403; `DONE` ⟹ 409; Audit `.DONE`.
Nhắc quá hạn: `eventKey stockIdleTaskOverdue:<taskId>:<today>`.

- [ ] Integration + http: AC-15 (gồm: đối tượng còn việc `OPEN` + đối tượng khác cùng lượt vẫn được tạo), AC-16, AC-17.
- [ ] `be-quick-check` + jest theo file; commit `feat(budgets): stock idle task for the IT Admin (budget-lite C-T3)`.

### C-T4: seed kho (S)

- [ ] Bước mới `src/cli/seed/steps/budget-lite-stock.steps.ts` (+ spec): ≥ 3 thuê bao có seat Trống tháng vừa hết (2 > 10 %, 1 dưới); việc 2 `OPEN` (1 quá hạn — `dueOn` trước hôm nay)
  - 2 `DONE` (`REASSIGN`, `REDUCE_AT_NEXT_ADJUSTMENT`), tạo qua service mở việc. Không đăng ký `index.ts`.
- [ ] jest spec seed; sinh + commit file sinh; đồng bộ `origin/feat/budget-lite` (Global Constraints); push `feat/budget-lite-c`; `gh workflow run ci.yml --ref
  feat/budget-lite-c` (mọi job xanh); báo điều phối (CP-2/CP-3). Không đổi số migration.

---

## Self-review (writing-plans)

- **Phủ SPEC:** H1 → B1-T1; H2 → A-T1…A-T4 (Q-9 = B ở A-T1/A-T2: `applyReserveCap`, CHECK `reserve_draw_first_check`, AC-7, AC-20); H3 → B2-T1, B2-T2; H4 → C-T1, C-T2; H5 → C-T3;
  seed §9 → B1-T1, A-T4, B2-T2, C-T4, J; API §6 + docs §14 → các lane + J; migration §7 → B1-T1, A-T2, B2-T2, C-T3; thông báo §8 → B2, C (neo). AC-1…AC-20 có task.
- **Tên nhất quán:** `reserveDrawOf(costWithEarlier, overBase)`, `reserveDrawCapOf`, `isOverReserveDrawCap`, `applyReserveCap`, `earlierTicketCostMinor`/`earlierTicketCost`,
  `reserveDrawMinor`/`reserve_draw_minor`, `latestSubmissionDraws`, `trailingVacantDays(days, lines)`, `VacancyLine`.
- **Chưa xác minh (đọc tĩnh):** hàm đọc "CC có phiên bản đã duyệt" trong `VersionRepo` (B2-T1 ghi hai đường); mẫu test đồng thời trong `test/integration/requests` (A-T2: coder tìm
  `Promise.all` trong integration spec hiện có); `spend-approval.mapper.ts` đúng tên file (A-T3: `grep -rn "overBaseByMinor" src/modules/requests`).
