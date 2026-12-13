# PROGRESS A2 — Dọn code thừa DB (`chore/don-code-a2`)

> Theo SPEC 3.1, PLAN 3.1 & DDL-APPENDIX (`D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/`).
> Bắt đầu sau khi A1 đã merge vào `dev` (`c9a875c00`). 8 migration viết tay, không `down`, không sửa migration đã merge hay `merged-migrations.txt`.

## Tiến độ từng task (M1 → M10)

| Task | Commit | Thứ đã xóa / thay đổi | Lệnh đã chạy (máy) | Kết quả |
| --- | --- | --- | --- | --- |
| M1 (§4 #1) | `5dd9a0d2f` | `20261231001000_budgets_drop_proposal_lines`: DROP 4 bảng (`budget_version_line_changes` → `budget_version_lines` → `budget_proposal_lines` → `budget_department_ceilings`), 2 hàm trigger (`budget_lines_retired_columns_guard`, `budget_version_line_changes_retired`), 2 enum (`BudgetRepeatCycle`, `BudgetLineType`) + bỏ model/quan hệ Prisma | `prisma:validate`, `prisma:generate`, `typecheck`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-11) |
| M2 (§4 #2) | `e244d4cf4` | `20261231001100_catalog_drop_business_owner`: gỡ FK `applications_retirement_confirmation_id_fkey`, DROP 4 bảng (`application_retirement_confirmations`, `application_business_owners`, `plan_term_opinions`, `plan_workspace_admins`), 3 hàm trigger (`application_business_owners_guard`, `application_retirement_confirmation_reject_change`, `plan_term_opinions_reject_change`); giữ `WorkspaceRole` & cột `@ignore` `retirement_confirmation_id` | `prisma:validate`, `prisma:generate`, `typecheck`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-11) |
| M3 (§4 #3) | `5381cd8da` | `20261231001200_licensing_drop_handover_duties`: DROP 2 bảng (`handover_duties`, `service_account_duty_notices`), 2 hàm trigger (`handover_duty_guard`, `service_account_duty_notice_guard`), 3 enum (`HandoverConfirmedRole`, `HandoverValue`, `HandoverConfirmerRole`) + bỏ model/quan hệ Prisma | `prisma:validate`, `prisma:generate`, `typecheck`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-11) |
| M4 (§4 #4) | `3731a5448` | `20261231001300_personnel_drop_transfer_reviews`: DROP 2 bảng (`transfer_review_items` → `transfer_reviews`), 2 hàm trigger (`transfer_review_guard`, `transfer_review_item_guard`), 2 enum (`TransferReviewDecision`, `TransferReviewStatus`); viết test VD-12 (`transfer-reviews-drop-migration.integration-spec.ts`) | `prisma:validate`, `prisma:generate`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-12) |
| M5 (§4 #5) | `444efa4a3` | `20261231001400_requests_drop_finance_review`: DROP 2 bảng (`budget_information_requests` → `request_finance_reviews`), 1 hàm trigger (`budget_information_requests_guard`; giữ `request_budget_records_reject_change`), 5 enum (`FinanceReviewOutcome`, `FinanceDirection`, `BudgetInformationState`, `BudgetInformationAnswer`, `BudgetInformationCloseReason`) | `prisma:validate`, `prisma:generate`, `typecheck`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-11) |
| M6 (§4.3) | `ed1210f5b` | Sửa 26 tệp test/README/comment và xóa 3 tệp test cũ chỉ khóa bảng đã xóa (`application-owners-constraints`, `transfer-grace-backfill`, `service-accounts-converted`); giữ nguyên các tệp dừng ở migration trước A2 | `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates` | Xanh (19/19 gates 375/375); Mốc CI 2 = 0 lỗi A2 |
| M7 (§4 #6) | `d360b109e`, `f7d613188` | `20261231001500_requests_drop_retired_enum_values` (DDL §A, §B): bỏ `AccessRequestState.{AWAITING_FINANCE_REVIEW, AWAITING_BUDGET}`, `ApprovalDeciderRole.FALLBACK_APPROVER` (giữ `CONFLICT_SUBSTITUTE`); xóa `currentStateOf` + 5 chỗ gọi; viết test VD-13 & VD-17 (`retired-enum-values-migration.integration-spec.ts`); sửa setup `one-step-routing-migration.integration-spec.ts` (`f7d613188`); sinh lại `openapi.json` | `prisma:validate`, `prisma:generate`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates`, `openapi:export`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS; Mốc CI 3 VD-13/VD-17 xanh) |
| M8 (§4 #7) | `391c54b78` | `20261231001600_personnel_drop_retired_role_flags` (DDL §C): bỏ `OffboardingRoleFlag.{SUBSTITUTE_APPROVER, FALLBACK_APPROVER}` trên `offboarding_cases.role_flags`; xóa case chèn cờ cũ ở `role-duties.integration-spec.ts` (giữ `it.each` 422) | `prisma:validate`, `prisma:generate`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates`, `prisma-migration-reviewer` | Xanh (19/19 gates 375/375, reviewer PASS — VD-11) |
| M9 (§4 #8) | `df9c3095b` | `20261231001700_licensing_drop_re_execution` (DDL §D): bỏ `RevocationSource.RE_EXECUTION`; bỏ khỏi `REVOCATION_SOURCES` (14 giá trị, VD-18); đổi setup `'RE_EXECUTION'` → `'RETURN'` ở 2 spec; sinh lại `openapi.json` | `prisma:validate`, `prisma:generate`, `typecheck`, `eslint`, `jest revocation.policy.spec.ts`, `arch:check`, `rules:check`, `test:gates`, `openapi:export`, `prisma-migration-reviewer` | Xanh (61/61 unit VD-18, 19/19 gates 375/375, reviewer PASS) |
| M10 (§7) | `9d54f2175` | Commit `PROGRESS-A2.md`, push `chore/don-code-a2`, chạy `ci.yml` + `nightly.yml -f ref=9d54f21752c48ffdf79da48ef796c5c6f6b4d9f8`, cập nhật báo cáo & `logs.txt` | `pnpm rules:check`, `gh workflow run ci.yml`, `gh workflow run nightly.yml` | CI 7/8 xanh, Nightly 5/6 xanh — chỉ đỏ `integration (2)` do 2 bài lỗi có sẵn trên `origin/dev` (0 lỗi A2) |

## Mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |

_Không có mục bỏ (`0` `D-n`)._

## CI & Nightly (GitHub Actions)

- **Mốc CI 2** (`ed1210f5b2c672222040324e2fa98aa129d7283b`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49078479141
  - **Xanh (7/8):** `select`, `quality` (11m24s, gồm VD-11 `schemaDrift`), `http-contract` (6m1s), `integration-inband` (8m9s), `integration (1)` (32m50s), `integration (3)` (36m1s), `e2e-smoke` (1m42s); **VD-12 xanh**.
  - **Đỏ (1/8):** `integration (2)` (230/232 suites pass) — chỉ fail đúng 2 bài lỗi có sẵn trên `origin/dev` (`seed-rerun.integration-spec.ts` và `exchange-rate-sync.integration-spec.ts`, trùng `dev` run `48989312790`). **0 lỗi A2.**
- **Mốc CI 3** (`d360b109e61302fa6d2d5458b30ae25bab350dc6`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49082480594
  - **Xanh (6/8):** `select`, `quality` (16m35s, gồm VD-11 `schemaDrift`), `http-contract` (6m26s), `integration-inband` (6m55s), `integration (3)` (23m41s), `e2e-smoke` (1m47s); **VD-13 & VD-17 xanh**.
  - **Đỏ do M7 (đã sửa ở `f7d613188`):** `integration (1)` fail 1/233 suites (`one-step-routing-migration.integration-spec.ts` `beforeAll` chèn `FALLBACK_APPROVER` trước khi deploy full history).
  - **Đỏ có sẵn trên `origin/dev`:** `integration (2)` (230/232 suites pass, 2 bài `seed-rerun` & `exchange-rate-sync`).
- **CI cuối (M10)** (`9d54f21752c48ffdf79da48ef796c5c6f6b4d9f8`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49086551570
  - **Xanh (7/8):** `select`, `quality` (14m18s, gồm VD-11 `schemaDrift` trên cả 8 migration A2), `http-contract` (6m12s), `integration-inband` (6m55s), `integration (1)` (22m49s, gồm `one-step-routing-migration`, VD-12, VD-13, VD-17), `integration (3)` (24m0s), `e2e-smoke` (1m29s).
  - **Đỏ (1/8):** `integration (2)` (230/232 suites pass, 2241/2244 tests pass) — chỉ fail đúng 2 bài lỗi có sẵn trên `origin/dev` (`seed-rerun.integration-spec.ts` và `exchange-rate-sync.integration-spec.ts`, trùng `dev` run `48989312790`). **0 lỗi A2.**
- **Nightly cuối (M10)** (`9d54f21752c48ffdf79da48ef796c5c6f6b4d9f8`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49086554791
  - **Xanh (5/6):** `flows` (4m15s), `integration-inband` (7m50s), `integration (1)` (23m15s), `integration (3)` (30m45s), `mutation` (2m46s).
  - **Đỏ (1/6):** `integration (2)` (230/232 suites pass, 2241/2244 tests pass) — chỉ fail đúng 2 bài lỗi có sẵn trên `origin/dev` như trên. **0 lỗi A2.**
