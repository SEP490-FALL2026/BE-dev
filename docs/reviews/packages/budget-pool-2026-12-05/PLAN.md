# Dự phòng kho dùng chung — Implementation Plan

> **Cho coder (Neon):** làm tuần tự Task 1 → 5, TDD từng task (test `VD-n` đỏ trước ⟹ code ⟹ xanh), commit mỗi task. Đọc kèm `SPEC.md` cùng thư mục —
> kỳ vọng `VD-n` không được sửa. Không tạo agent con/fork. Nhánh `fix/budget-pool` từ `origin/dev` (sau khi seed v6 merge thì rebase).

**Goal:** Finance sửa được dự phòng kho sau khóa kỳ tới khi mọi phòng được duyệt, *Chuyển* hai chiều phòng ↔ kho, ngưỡng % dự phòng/Trần.

**Architecture:** Dự phòng **hiệu lực** = số nhập ở kỳ + Σ *Chuyển* kho đã duyệt, tính khi đọc (không ghi đè `budget_cycles`). Hai `kind` mới trên
`budget_adjustments` dùng nguyên luồng mã email của `TRANSFER`. Luật thuần ở `cycle.policy.ts` / `budget-adjustment.policy.ts`; service chỉ đọc số và ném lỗi.

**Tech Stack:** NestJS 11, Prisma 7 + migration SQL tay theo skill repo `/create-migration`, Zod DTO, Jest (unit `*.spec.ts`, integration `*.integration-spec.ts`).

**Spec:** `docs/reviews/packages/budget-pool-2026-12-05/SPEC.md`

## Global Constraints

- Tiền là `bigint` minor (VND scale theo `facts.parserOf`); không dùng `number` cho tiền.
- Mã lỗi mới, đúng chữ: `BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP` (422), `BUDGET_CYCLE.RESERVE_OVER_ALLOCATION` (409), `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING` (422).
- Tham số: `SHARED_POOL_RESERVE_WARN_PERCENT` (int 1..50, mặc định 10), `SHARED_POOL_RESERVE_CAP_PERCENT` (int 5..100, mặc định 25), nhóm `BUDGET`, nguồn `QĐ` mới (ghi tạm `budget-pool O-3`).
- `kind` mới: `TO_SHARED_POOL`, `FROM_SHARED_POOL`. `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` vẫn `KIND_RETIRED`.
- Thứ tự khóa giữ như module: kỳ (`cycles.lockByYear ... 'UPDATE'`) trước, rồi năm của Cost Center.
- Không đụng `src/cli/seed/**`, FE, Mobile. Kiểm local bằng skill `be-quick-check`; suite đầy đủ chạy trên CI.

## Review Focus

1. Kỳ chưa nhập dự phòng (null) rồi có `FROM_SHARED_POOL` ⟹ hiệu lực âm? Phải bị chặn bởi `OVER_POOL_REMAINING` (null coi là 0) — test ở Task 4.
2. Sửa dự phòng sau khóa đồng thời với Finance gửi phiên bản ⟹ cả hai khóa kỳ trước, không vượt Trần — test integration song song 2 lời gọi ở Task 2.
3. Năm không có phòng hoạt động nào ⟹ "mọi phòng đã duyệt" là đúng ⟹ khóa (không mở vô hạn) — test unit Task 2.
4. Phòng có phiên bản `CHANGES_REQUESTED` hoặc `SENT` sau khi phiên bản cũ đã `APPROVED` (phiên bản thay) ⟹ phòng đó tính là **đã duyệt** chỉ theo phiên bản mới nhất chưa tách (`detachedAt` null); chọn: một phòng "đã duyệt" khi có **bất kỳ** phiên bản `APPROVED_AWAITING_ISSUE`/`APPROVED` chưa tách — test unit Task 2.
5. `overReserve` trong ảnh chụp rà soát quý đã ký không được đổi khi có *Chuyển* kho sau đó (trigger DB cấm sửa) — Task 3 chỉ đổi số khi **tạo** ảnh chụp.

---

### Task 1: Ngưỡng % dự phòng/Trần

**Files:**
- Modify: `src/modules/operating-parameters/parameter-definitions-budget.types.ts` (+ spec đếm định nghĩa nếu có)
- Modify: `src/modules/budgets/cycle/cycle.policy.ts`, `cycle.policy.spec.ts`
- Modify: `src/modules/budgets/cycle/cycle.service.ts` (create + update + `view`), `cycle.dto.ts`, `budget/budget.errors.ts`, `budget/budget.http-errors.ts`, `budget-cycles.controller.ts` (mô tả lỗi)

**Interfaces:**
- Produces: `reserveShareOf(input: { annualCeilingMinor: bigint; reserveMinor: bigint | null; warnPercent: number; capPercent: number }): 'OK' | 'WARN' | 'OVER_CAP'` (null ⟹ `OK`; `reserve*100 > ceiling*pct`, bằng là không vượt).
- Produces: `BudgetCycleReserveOverShareCapError(percent: number, capPercent: number)`; wire `reserveShareWarning: boolean`.

- [ ] Test unit `reserveShareOf`: VD-6 bốn mức (200/220/500/520 tr trên 2 tỷ ⟹ OK/WARN/WARN/OVER_CAP); null ⟹ OK.
- [ ] Test integration tạo kỳ VD-6 (201 + `reserveShareWarning`, 422 mã + details).
- [ ] Code: đọc 2 tham số bằng `OperatingParametersApi.getValue` trong transaction; áp ở create và mọi update có `sharedPoolReserve`.
- [ ] Xanh ⟹ commit `feat(budgets): cap the shared-pool reserve share of the annual ceiling`.

### Task 2: Sửa dự phòng sau khóa tới khi mọi phòng được duyệt

**Files:**
- Modify: `src/modules/budgets/cycle/cycle.policy.ts` (`planCycleChange`), `cycle.policy.spec.ts`, `cycle.service.ts` (`updateIn`, `view`), `cycle.dto.ts`, `budget/budget.errors.ts`, `budget/budget.http-errors.ts`
- Modify: `src/modules/budgets/budget/version.repo.ts` (đếm phòng đã duyệt)
- Test: `test/integration/budgets/budget-cycle-reserve-after-lock.integration-spec.ts` (mới)

**Interfaces:**
- Consumes: `OrganizationReadApi.getActiveDepartmentIds(year, tx)`, `getUnitCostCenterIds(ids, tx)`; `BudgetFactsRepo.allocatedOfYear(orgId, year, tx)`; Task 3 `effectiveReserveOf`.
- Produces: `planCycleChange(state, update, stored, today, locked: { allDepartmentsApproved: boolean })` — `LOCKED` chỉ trả `CHANGE` khi **chỉ** `sharedPoolReserve` đổi, `!allDepartmentsApproved`, có `reason`; còn lại `LOCKED` / `REASON_REQUIRED`.
- Produces: `VersionRepo.costCentersApprovedInYear(orgId, year, tx): Promise<Set<string>>` (state `APPROVED_AWAITING_ISSUE`|`APPROVED`, `detachedAt` null).
- Produces: `BudgetCycleReserveOverAllocationError(allocatedMinor, availableMinor)`; wire `reserveEditable: boolean`.

- [ ] Test unit `planCycleChange` khóa: chỉ dự phòng + lý do + chưa duyệt hết ⟹ CHANGE; thiếu lý do ⟹ REASON_REQUIRED; kèm Trần/hạn/ưu tiên ⟹ LOCKED; duyệt hết ⟹ LOCKED; 0 phòng ⟹ LOCKED (Review Focus 3).
- [ ] Test integration VD-1…VD-5, VD-15 (403) và Review Focus 2 (PATCH dự phòng ‖ gửi phiên bản, `Promise.all`, tổng sau cùng ≤ Trần − dự phòng hiệu lực) + Review Focus 4.
- [ ] Code: trong `updateIn` sau `lockByYear`, khi `state === 'LOCKED'` tính `allDepartmentsApproved`; khi `reserveChanged` (mọi trạng thái đã mở) kiểm `allocatedOfYear ≤ ceiling − effectiveReserveOf(newEntered, poolDelta)` ⟹ `RESERVE_OVER_ALLOCATION`. Audit giữ `BUDGET_CYCLE.UPDATED`.
- [ ] Sửa test cũ khóa dự phòng (`cycle.policy.spec.ts:55-59`, integration `budget-cycle-*`, flow `mf4-budget` nếu có) theo QĐ mới — không xóa ca, đổi kỳ vọng + tên ca ghi `budget-pool O-1`.
- [ ] Xanh ⟹ commit `feat(budgets): let Finance move the shared-pool reserve after the lock until every department is approved`.

### Task 3: Dự phòng kho hiệu lực ở mọi nơi đọc

**Files:**
- Modify: `src/modules/budgets/budget/budget-facts.repo.ts`, `budget/budget.policy.ts` (+ spec)
- Modify (thay đọc `cycle.sharedPoolReserveMinor` để tính): `version/version-access.service.ts:113`, `adjustment/budget-adjustment-judge.service.ts:43`, `review/budget-review-pool-watch.service.ts:42`, `budget-view/budget-table-view.service.ts:83,90`, `cycle/package.service.ts:115,146`, `cycle/cycle.service.ts:323,330` (`view`)

**Interfaces:**
- Produces: `BudgetFactsRepo.sharedPoolDeltaOfYear(organizationId: string, year: number, tx?: DbTx): Promise<bigint>` = Σ `TO_SHARED_POOL` − Σ `FROM_SHARED_POOL`, `state = 'APPROVED'`.
- Produces: `effectiveReserveOf(enteredMinor: bigint | null, deltaMinor: bigint): bigint | null` (null + 0 ⟹ null; null coi 0 khi delta ≠ 0).
- Produces: wire kỳ `sharedPoolReserveEffective`, `sharedPoolTransferred`; `available` = Trần − hiệu lực.

- [ ] Test unit `effectiveReserveOf` (null/0, null/+30, 200/+30, 200/−120).
- [ ] Code: thay từng nơi đọc; `adjustmentDeltasOf` không cần đổi (bên null đã bị bỏ qua) — thêm test unit chứng minh `TO_SHARED_POOL` trừ phòng nguồn, `FROM_SHARED_POOL` cộng phòng nhận.
- [ ] Xanh ⟹ commit `feat(budgets): read the shared-pool reserve with its approved transfers`.

### Task 4: *Chuyển* phòng ↔ kho

**Files:**
- Create: `prisma/migrations/<timestamp>_budget_pool_transfers/migration.sql` — `DROP`/`ADD CONSTRAINT budget_adjustments_kind_check` thêm hai nhánh: `('TO_SHARED_POOL', from NOT NULL, to NULL)`, `('FROM_SHARED_POOL', from NULL, to NOT NULL)`; giữ 4 nhánh cũ; `transfer_reason_check` giữ nguyên.
- Modify: `adjustment/budget-adjustment.types.ts`, `budget-adjustment.dto.ts`, `budget-adjustment.policy.ts` (+ spec), `budget-adjustment-judge.service.ts`, `budget-transfer-confirmation.service.ts` (`shapeOf`), `budget-adjustment-create.service.ts`, `budget-adjustment-apply.service.ts`, `budget-adjustment-notifier.service.ts`, `budget-adjustment.errors.ts`, `budget-adjustment.http-errors.ts`, `budget-adjustment.controller.ts` (mô tả)
- Test: `test/integration/budgets/budget-pool-transfer.integration-spec.ts` (mới)

**Interfaces:**
- Consumes: Task 3 `sharedPoolDeltaOfYear`, `effectiveReserveOf`; `SharedPoolLineFactsService.yearFigures(year).unallocatedMinor` (tháng đã kết thúc).
- Produces: `AdjustmentKind` thêm hai giá trị; `shapeRefusalOf` — `TO_SHARED_POOL`: from bắt buộc, to cấm; `FROM_SHARED_POOL`: to bắt buộc, from cấm; `transferReason` chỉ `TRANSFER`.
- Produces: `judgeAdjustment` input thêm `pool: { remainingMinor: bigint; spentMinor: bigint } | null`; nhánh `FROM_SHARED_POOL` đặt **trước** dòng `if (input.from === null) return NO_BUDGET` (`budget-adjustment.policy.ts:~80`, vì loại này không có phòng nguồn): verdict mới `{ kind: 'OVER_POOL_REMAINING'; remainingMinor; spentMinor }` khi `amount > remaining` (remaining = hiệu lực (null⟹0) − đã tiêu, âm ⟹ 0), còn lại `OK`. `TO_SHARED_POOL` đi nhánh sàn như `TRANSFER` (không cần code mới, test chứng minh). Judge đọc `pool` bằng `sharedPoolDeltaOfYear` + `SharedPoolLineFactsService.yearFigures(year, 12, undefined, tx)` chỉ khi kind là `FROM_SHARED_POOL`.
- Produces: `BudgetAdjustmentOverPoolRemainingError(remainingMinor, spentMinor)`.

- [ ] Test unit policy: shape VD-11; `judgeAdjustment` VD-7 (OK), VD-8 (BELOW_FORECAST_FLOOR), VD-9 (120 tr OK / 120.000.001 OVER_POOL_REMAINING), `FROM_SHARED_POOL` với `from = null` không trả `NO_BUDGET`, Review Focus 1 (null dự phòng ⟹ remaining 0). Test unit `sharedPoolOverReserve` cho VD-13 (210 > 200 true; 210 ≤ 230 false).
- [ ] Test integration qua HTTP + mã email (helper `test/support/adjustment-calls.ts`): VD-7, VD-9, VD-10, VD-11 (`requestId` ⟹ 422 `VALIDATION_ERROR`), VD-12, VD-13, VD-14, VD-15.
- [ ] Code: `shapeOf` (`budget-transfer-confirmation.service.ts:78`, hiện `body.kind !== 'TRANSFER'` ⟹ retired) nhận hai kind mới; challenge và create từ chối `adjustmentRequestId` với loại kho (422 `VALIDATION_ERROR`); apply: `FROM_SHARED_POOL` vào phòng chưa có ngân sách tạo phiên bản `ADJUSTMENT` như `TRANSFER` (code đọc `toCostCenterId` nên chạy sẵn — VD-10 chứng minh); `watchSourceBase` (`budget-adjustment-apply.service.ts:71`) thêm `TO_SHARED_POOL`.
- [ ] Thông báo: notifier gửi `BUDGET_ADJUSTMENT_TO_POOL` / `BUDGET_ADJUSTMENT_FROM_POOL` cho loại kho (giữ `BUDGET_ADJUSTMENT_TRANSFERRED` cho `TRANSFER`); đăng ký mã ở đủ 4 chỗ như mã cũ: `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts` (tham số), `inbox/notification-target.policy.ts` (route `budgetAdjustmentList`), `inbox/notification-text/notification-texts-budget.types.ts` (chữ vi/en đúng SPEC §4). Test unit notifier: loại kho ⟹ đúng mã, đúng người nhận, không ai nhận `null`.
- [ ] `pnpm prisma:validate` + migration chạy trên DB test sạch.
- [ ] Xanh ⟹ commit `feat(budgets): transfers between a department and the shared pool, both ways`.

### Task 5: OpenAPI, mô tả API, đột biến

- [ ] Regen `openapi.json` bằng `pnpm openapi:export`; mô tả field mới + 3 mã lỗi + 2 kind (đủ cho FE tự làm, không chờ FE).
- [ ] Chạy 6 `MUT-n` của SPEC §6 trên worktree tách (mỗi cái: sửa ⟹ test đỏ ⟹ hoàn nguyên); ghi bảng kết quả vào log (`NOTE MD/logs-budget-pool.txt`).
- [ ] `be-quick-check` xanh; push nhánh; ghi `PACKAGE READY` + SHA vào log. Không mở PR (điều phối mở sau review).
