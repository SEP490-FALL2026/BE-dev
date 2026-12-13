# PROGRESS A1 — Dọn code thừa (`chore/don-code-a1`)

> Theo SPEC 3.0 & PLAN 3.0 (`D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md`).
> Không có migration trong A1. Full test (`test:http`, `test:integration`, `test:e2e`) chỉ chạy trên CI GitHub.

## Tiến độ từng task (R1 → R11)

| Task | Commit | Thứ đã xóa / thay đổi | Lệnh đã chạy (máy) | Kết quả |
| --- | --- | --- | --- | --- |
| R1 (X-3) | `fb1d369a3` | Xóa `AI.NO_ASSIGNED_STEPS` trong `src/app/messages/ai-assist.messages.ts` | `pnpm prisma:generate`, `pnpm typecheck`, `eslint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` | Xanh (19/19 gates, 375/375; 6 câu `SPEND.SUPPLEMENT_*` còn — VD-9) |
| R2 (X-2) | `f18a20fe1` | Xóa 4 hành động audit (`BUDGET_ADJUSTMENT.APPROVED/.PENDING/.REJECTED`, `PURCHASE_INVOICE.SIGNING_CODE_REJECTED`); thêm test VD-7 | `pnpm typecheck`, `eslint`, `jest audit-action-catalog.policy.spec.ts`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` | Xanh (10/10 unit, 19/19 gates; `BUDGET_VERSION.APPROVED` & `APP_USER.PASSWORD_CHANGED` còn — VD-7) |
| R3 (X-1) | `32a207d8d` | Xóa 17 loại thông báo chết + nhãn `ADJUSTMENT_KIND` + điểm chạm/README; giữ `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`; thêm test VD-8; sinh lại `openapi.json` | `pnpm typecheck`, `eslint`, `jest src/modules/notifications/inbox/`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm openapi:export` | Xanh (23/23 suites 992/992 unit, 19/19 gates — VD-8) |
| R4 (X-4, X-5) | `4b047da32` | Xóa route `POST /budget-adjustments/{id}/decision` (`budgetAdjustmentDecide`), `BudgetAdjustmentDecisionService` (+ spec), `BudgetAdjustmentDecisionRetiredError`, `DecideAdjustmentBodyDto`, `AdjustmentIdParamDto`; thu hẹp `AdjustmentKind`, xóa `unallocatedOf`, `OVER_UNALLOCATED`, `BudgetAdjustmentOverUnallocatedError`, `lowerCeiling`; thêm test VD-1 (404); sinh lại `openapi.json` | `pnpm typecheck`, `eslint`, `jest src/modules/budgets/adjustment/`, `pnpm arch:check`, `pnpm rules:check`, `pnpm openapi:export`, `pnpm test:gates` | Xanh (5/5 suites 45/45 unit, 19/19 gates — VD-1..VD-3) |
| R5 (X-6) | `2eaf24dd9` | Xóa `DEBT_AFTER_DAYS`, `isDebt`, query + trường `debt` ở `assignment-expiry-queue`; thêm test VD-4 (`?debt=true` → 422) & VD-5 (không có `debt`); sinh lại `openapi.json` | `pnpm typecheck`, `eslint`, `jest src/modules/licensing/expiry/`, `pnpm arch:check`, `pnpm rules:check`, `pnpm openapi:export`, `pnpm test:gates` | Xanh (4/4 suites 31/31 unit, 19/19 gates — VD-4, VD-5) |
| R6 (X-7) | `5f97c69e0` | Xóa `loginEmail` khỏi `POST /app-users` DTO/service và `LoginEmailNotWorkEmailError`; giữ tệp `account-creation-http.integration-spec.ts` (§2) và thêm test VD-6 (`422 VALIDATION_ERROR`); sinh lại `openapi.json` | `pnpm typecheck`, `eslint`, `jest src/modules/identity-access/accounts/app-users/`, `pnpm arch:check`, `pnpm rules:check`, `pnpm openapi:export`, `pnpm test:gates` | Xanh (7/7 suites 67/67 unit, 19/19 gates — VD-6) |
| R7 (X-10, X-11, X-13) | `e286ff0cb` | Xóa 4 lớp lỗi chết (`LicenseLotFixedError`, `RevocationHookRefusedError`, `ReportingCurrencyNotSupportedError`, `GroupRequestLineNotFoundError`) + 2 file mồ côi (`invocation-error-codes.types.ts`, `seat-month-pool.policy.ts` + spec) | `pnpm typecheck`, `eslint`, `jest money-errors.spec.ts`, `pnpm arch:check`, `pnpm rules:check`, `pnpm openapi:export`, `pnpm test:gates` | Xanh (18/18 unit, 19/19 gates — VD-10) |
| R8 (X-14) | `d16771773` | Xóa 4 tham số (`ACTIVITY_WINDOW_MINUTES`, `FORECAST_ERROR_THRESHOLD_PERCENT`, `INVITATION_REMINDER_DAYS`, `INVITATION_WITHDRAW_DAYS`) và nhóm `ACCOUNT` trống; đổi `budget-cycle-lifecycle.integration-spec.ts` sang `SHARED_POOL_RESERVE_CAP_PERCENT`; thêm kiểm tra VD-14; sinh lại `openapi.json` | `pnpm typecheck`, `eslint`, `jest src/modules/operating-parameters/`, `pnpm arch:check`, `pnpm rules:check`, `pnpm openapi:export`, `pnpm test:gates` | Xanh (6/6 suites 55/55 unit, 19/19 gates — VD-14) |
| R9 (X-9) | `7cb4cc431` | Xóa 35 export `DEAD` (§3.1) + 6 export `TEST-ONLY` (§3.2); giữ nguyên 22 hàm nhóm Giữ | `pnpm typecheck`, `eslint`, `jest` 6 spec sửa, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` | Xanh (6/6 suites 164/164 unit, 19/19 gates — VD-10) |
| Mốc CI 1 fix | `46a7148e0` | Sinh lại `docs/generated/module-graph.md`, `docs/generated/routes.md` (504 ops); cập nhật số đếm test cũ (`505→504`, `40→36`, bỏ `ACCOUNT` khỏi `operating-parameters.http-spec.ts`) | `pnpm arch:graph`, `pnpm arch:routes`, `eslint`, `pnpm rules:check` | Xanh (local) |
| R10 (§5) | `abd9e10f3` | Thêm `@ignore` cho 28 cột còn lại (2 cột `department_transfers` đã `@ignore`; tổng 30 cột) + 4 quan hệ hai phía (`BudgetCycle.publishedBy`, `Application.businessOwner`, `Application.retirementConfirmation`, `AccessRequestAssessment.proposedOwner`); gỡ đọc/ghi `retirementConfirmationId` ở `application.repo.ts`, `application-retirement.service.ts`, `application-retirement.repo.ts`; không tạo migration | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `eslint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm openapi:export` | Xanh (19/19 gates — VD-15) |
| R11 (§7) | `39e20d1d9` | Commit `PROGRESS-A1.md`, push `chore/don-code-a1`, chạy `ci.yml` + `nightly.yml -f ref=39e20d1d9d465b486f60c82a52652fb8f90e27d9`, cập nhật báo cáo & `logs.txt` | `pnpm rules:check`, `gh workflow run ci.yml`, `gh workflow run nightly.yml` | CI 7/8 xanh, Nightly 5/6 xanh — chỉ đỏ `integration (2)` do 2 bài lỗi có sẵn trên `origin/dev` (0 lỗi A1) |

## Mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |

_Không có mục bỏ (`0` `D-n`)._

## CI & Nightly (GitHub Actions)

- **Mốc CI 1** (`7cb4cc4311fba23046a2a785a83035d26c0678b1`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49056317136
  - `integration-inband`, `integration (1)`, `integration (3)`, `e2e-smoke`: **xanh**.
  - Đỏ do A1 (đã sửa ở `46a7148e0`): `quality` (`docs/generated/module-graph.md` + `routes.md`), `http-contract` (`openapi-presentation` 505→504, `operating-parameters` nhóm `ACCOUNT`), `integration (2)` (`operating-parameters-http` 40→36).
  - Đỏ **có sẵn trên `origin/dev`** (xác minh y hệt ở run `dev` https://github.com/SEP490-FALL2026/BE-dev/actions/runs/48989312790 ngày 12/12, ngoài phạm vi A1, không sửa): `test/integration/installation/seed-rerun.integration-spec.ts` (`invoiceTasks: {}` thay vì `DONE:INVOICED: 1`, `purchaseInvoices.SUBMITTED: 8` thay vì `9`) và `test/integration/finance/exchange-rate-sync.integration-spec.ts` (timeout 30s).
- **CI cuối (R11)** (`39e20d1d9d465b486f60c82a52652fb8f90e27d9`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49059556934
  - **Xanh (7/8):** `select`, `quality` (14m39s), `http-contract` (8m38s), `integration-inband` (8m37s), `integration (1)` (32m22s), `integration (3)` (25m41s), `e2e-smoke` (1m53s).
  - **Đỏ (1/8):** `integration (2)` (231/233 suites pass, 2256/2259 tests pass) — chỉ fail đúng 2 bài lỗi có sẵn trên `origin/dev` (`seed-rerun.integration-spec.ts` và `exchange-rate-sync.integration-spec.ts`, trùng khớp `dev` run `48989312790`). **0 lỗi do A1.**
- **Nightly cuối (R11)** (`39e20d1d9d465b486f60c82a52652fb8f90e27d9`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49059559639
  - **Xanh (5/6):** `integration (1)` (28m5s), `integration (3)` (24m23s), `integration-inband` (8m44s), `flows` (4m20s), `mutation` (2m23s).
  - **Đỏ (1/6):** `integration (2)` (231/233 suites pass, 2256/2259 tests pass) — chỉ fail đúng 2 bài lỗi có sẵn trên `origin/dev` như trên. **0 lỗi do A1.**
