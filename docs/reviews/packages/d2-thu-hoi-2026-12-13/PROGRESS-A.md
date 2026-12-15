# PROGRESS A — Đợt 2 nhánh A (`feat/d2a-bo-an-han`, SPEC 0.10 / PLAN 0.10)

- **Nhánh:** `feat/d2a-bo-an-han` (tách từ `origin/dev` sau PR #235 T-A0)
- **Commit T-A10:** `8075fe5` (`8075fe58285a42fc988f8d0d9658fa69e85b6905`)
- **Commit cuối code (CI + Nightly xanh 100%):** `45c41b2d3` (`45c41b2d33c3d2704237ac70ba024cd241884210`)
- **Mốc CI 1 (sau T-A4):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49478321194 (`quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (3)` xanh; đỏ duy nhất các ca dự kiến của T-A6/T-A7 + VD A-10 `RequestStatusProjection` đã sửa ở `39da4fcb9`)
- **CI cuối (`ci.yml`, `45c41b2d3`):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49522577052 — **XANH** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)` đều `success`)
- **Nightly cuối (`nightly.yml`, `-f ref=45c41b2d33c3d2704237ac70ba024cd241884210`):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49522583262 — **XANH** (`flows`, `mutation`, `integration-inband`, `integration (1/2/3)` đều `success`)

## 1. Bảng tiến độ theo task

| Task | Commit | Lệnh kiểm chứng | Kết quả |
| --- | --- | --- | --- |
| T-A1 | `680f07e51` | `prisma:validate`, `prisma:generate`, `prisma-migration-reviewer` (`…5000`), `typecheck`, `eslint`, `jest` (personnel/notifications/dashboards), `arch:check`, `rules:check`, `test:gates`, MUT-A3 máy | Xanh; migration `20261231005000_personnel_departure_due_on_last_day` PASS 6/6; MUT-A3 chết |
| T-A2 | `be62824a5` | `typecheck`, `eslint`, `jest` (personnel/notifications/audit), `arch:check`, `rules:check`, `openapi:export`, `test:gates`, MUT-A1 & MUT-A2 máy | Xanh; MUT-A1 & MUT-A2 chết |
| T-A3 | `6681ee38a` | `prisma:validate`, `prisma:generate`, `prisma-migration-reviewer` (`…5010`), `typecheck`, `eslint`, `jest` (personnel/requests/licensing), `arch:check`, `rules:check`, `test:gates`, MUT-A4/A5/A13 máy | Xanh; migration `20261231005010_licensing_task_cancelled_by_system` PASS 6/6; MUT-A4/A5/A13 chết trên máy |
| T-A4 | `f4cb8a5b7` (+ sửa mốc CI 1: `3be78820b`, `3384e74f7`, `39da4fcb9`) | `typecheck`, `eslint`, `jest` (requests/licensing/budgets/personnel), `arch:graph`, `arch:check`, `rules:check`, `openapi:export`, `test:gates`, CI Mốc 1 (`49478321194`) | Xanh sau vòng sửa mốc CI 1 (bỏ R-49 & bù trừ `K1` năm) |
| T-A5 | `d79aeded8` | `typecheck`, `eslint`, `jest` (optimization), `rules:check`, `test:gates`, MUT-A10 máy | Xanh; MUT-A10 chết |
| T-A6 | `65795e409` | `prettier`, `typecheck`, `eslint`, `jest` 58/58 suites (674 tests), `arch:graph`, `arch:check`, `rules:check`, `openapi:export`, `test:gates` 19/19 (375 tests) | Xanh (VD A-18a/b, A-23, A-26, A-29) |
| T-A7 | `35fda459f` | `prettier`, `typecheck`, `eslint`, `jest` 17/17 suites (170 tests), `arch:graph`, `arch:check`, `rules:check`, `openapi:export`, `test:gates` 19/19 (375 tests) | Xanh (VD A-8/A-17 SLA, A-21, A-22) |
| T-A8 | `6fa94a0cf` | `prisma:validate`, `prisma:generate`, `prisma-migration-reviewer` (`…5100`), `prettier`, `typecheck`, `eslint`, `jest` 51/51 suites (421 tests), `arch:graph`, `arch:check`, `rules:check`, `openapi:export`, `test:gates`, MUT-A11 máy | Xanh; migration `20261231005100_devices_return_task_transfer` PASS 6/6; MUT-A11 chết (VD A-30..A-36) |
| T-A9 | `f46f6dea3` | `prettier`, `typecheck`, `eslint`, `jest src/cli/seed` 70/70 suites (688 tests), `rules:check`, `test:gates` 19/19 (375 tests) | Xanh (seed 2 điều chuyển/pha, VD A-27) |
| T-A10 | `8075fe582` | `prisma:validate`, `prisma:generate`, `prisma-migration-reviewer` (`…5200`), `prettier`, `typecheck`, `eslint`, `jest` 45/45 suites (310 tests), `arch:graph`, `arch:check`, `rules:check`, `openapi:export`, `test:gates` 19/19 (375 tests), grep điều kiện 0 tham chiếu cột xóa, MUT-A9 máy | Xanh; migration `20261231005200_personnel_drop_transfer_grace` PASS 6/6; MUT-A9 chết (VD A-20, A-24, A-25) |
| Cuối nhánh (tài liệu & sinh tệp) | `b2b5c06a1` | `openapi:export`, `arch:routes` (506 ops), `arch:graph`, `arch:check` (0 violations), `rules:check` (567 files, 4248 links, 0 errors) | Xanh |
| Sửa CI & Nightly cuối | `cf8570a3e`, `145437135` | `prettier`, `typecheck`, `eslint`, `jest src/cli/seed` 70/70 (688 tests), `test:gates` 19/19 (375 tests), `ci.yml` (`49503554014`), `nightly.yml` (`49503560281`) | **XANH 100%** cả CI & Nightly |
| Sửa review điều phối (trước merge) | `45c41b2d3` | `prettier`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `jest src/modules/personnel` 49/49 (616 tests), `test:gates` 19/19 (375 tests), `ci.yml` (`49522577052`), `nightly.yml` (`49522583262`), MUT CI `MUT-A7b` (`49522608790`) | **XANH 100%** cả CI & Nightly; sửa `takeBack`/`transferRightDueOn` (`grantedOn > effectiveOn`), thêm VD A-7b + 4 README; MUT-A7b chết bởi VD A-7b |

## 2. Kết quả `prisma-migration-reviewer` (4/4 migration)

| Migration | Task | Kết quả |
| --- | --- | --- |
| `20261231005000_personnel_departure_due_on_last_day` | T-A1 | PASS 6/6 (0 blocking) |
| `20261231005010_licensing_task_cancelled_by_system` | T-A3 | PASS 6/6 (0 blocking) |
| `20261231005100_devices_return_task_transfer` | T-A8 | PASS 6/6 (0 blocking) |
| `20261231005200_personnel_drop_transfer_grace` | T-A10 | PASS 6/6 (0 blocking) |

## 3. Bảng `MUT-n` (14/14 CHẾT)

| MUT | Đột biến | Chạy | Kết quả | Test bắt / Link CI (nhánh tạm đã xóa) |
| --- | --- | --- | --- | --- |
| MUT-A1 | `transferRevocationDueOn` = ngày hiệu lực + 1 | máy | CHẾT | `transfer-effect.policy.spec.ts` (VD A-28) |
| MUT-A2 | `transferRevocationDueOn` bỏ `max(…, ngày mở)` | máy | CHẾT | `transfer-effect.policy.spec.ts` (VD A-28) |
| MUT-A3 | `revocationDueOn` nghỉ việc = ngày làm việc kế sau ngày cuối | máy | CHẾT | `departure-deadline.policy.spec.ts` (VD A-2, A-3) |
| MUT-A4 | `verdictOf` không hủy `QUEUED` phòng cũ | máy + CI | CHẾT | Máy: `beneficiary-gone-scope.policy.spec.ts` (VD A-15). CI (`mut/d2a-MUT-A4`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504797390 — `transfer-effective-grants.integration-spec.ts` (**VD A-10**), `transfer-impact` (VD A-23), `transfer-effective-concurrency` (VD A-38) |
| MUT-A5 | `verdictOf` hủy cả `IN_PROGRESS` | máy + CI | CHẾT | Máy: `beneficiary-gone-scope.policy.spec.ts` (VD A-15). CI (`mut/d2a-MUT-A5`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504820313 — `transfer-effective-grants.integration-spec.ts` (**VD A-12**), `transfer-impact` (VD A-23), `beneficiary-gone-cancellation`, `beneficiary-gone-renewal` |
| MUT-A6 | Bộ quét thu cả quyền đang cấp (`rightsToTakeBack` bỏ `!isGranting`) | CI | CHẾT | CI (`mut/d2a-MUT-A6`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504841689 — `transfer-effective-grants.integration-spec.ts` (**VD A-12**, **VD A-13 & A-13b**), unit `transfer-sweep.policy.spec.ts` |
| MUT-A7 | `closureDue` bỏ điều kiện `grantingRights === 0` | CI | CHẾT | CI (`mut/d2a-MUT-A7`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504860780 — `transfer-effective-grants.integration-spec.ts` (**VD A-12**, **VD A-13 & A-13b**, **VD A-13c**), unit `transfer-sweep.policy.spec.ts` |
| MUT-A8 | `ALL_OPEN` xử lý `QUEUED` như `PAID_OLD_DEPARTMENT` (`TRANSFER_EFFECTIVE`) | CI | CHẾT | CI (`mut/d2a-MUT-A8`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504880427 — `transfer-effective-grants.integration-spec.ts` (**VD A-14**), unit `beneficiary-gone-scope.policy.spec.ts` |
| MUT-A9 | Mặc định `GHOST_SEAT_REVOCATION_GRACE_DAYS` = 7 | máy | CHẾT | `parameter-definitions.policy.spec.ts` (VD A-25) |
| MUT-A10 | Escalation không bỏ qua khi điều chuyển `REVOKING` | máy | CHẾT | `escalation.policy.spec.ts` (VD A-19) |
| MUT-A11 | Thu máy khi điều chuyển mọi loại máy (bỏ lọc `deviceTypes: ['PC']`) | máy | CHẾT | `device-return-task.service.spec.ts` (lọc `PC`) |
| MUT-A12 | Hạn quyền cấp muộn dùng `effectiveFrom` thay `grantedOn` | CI | CHẾT | CI (`mut/d2a-MUT-A12`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504899387 — `transfer-effective-grants.integration-spec.ts` (**VD A-12**) |
| MUT-A13 | `byLine` bỏ qua `liveTaskStatus` (= `MUT-A11b`) | máy + CI | CHẾT | Máy: `beneficiary-gone-scope.policy.spec.ts` (VD A-15b). CI (`mut/d2a-MUT-A13`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49504929834 — `transfer-effective-grants.integration-spec.ts` (**VD A-11**), unit VD A-15b |
| MUT-A7b | `takeBack` luôn dùng `grantedOn` khi có (bỏ `grantedOn > effectiveOn`) | CI | CHẾT | CI (`mut/d2a-MUT-A7b`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49522608790 — `transfer-grace-sweep.integration-spec.ts` (**VD A-7b**), unit `transfer-effect.policy.spec.ts` (`transferRightDueOn`) |

## 4. Bảng `D-n`

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| *(Không có)* | — | — | Mọi hạng mục nhánh A đều khớp SPEC 0.10 (§1–§14). | — |

## 5. Danh sách test đã xóa (SPEC §9 a — chỉ kiểm ân hạn / R-49 / bù trừ `K1` năm)

1. `src/modules/budgets/invoice/invoice-allocation-transfer.service.spec.ts` — chỉ kiểm `InvoiceAllocationTransferService` (bù trừ hóa đơn `K1` năm khi điều chuyển, bỏ theo D14-26).
2. `src/modules/licensing/provisioning/tasks/provisioning-grant-k1.service.spec.ts` — chỉ kiểm đường cấp lại R-49 cho `K1` trong ân hạn (bỏ theo D14-9).
3. `src/modules/licensing/provisioning/tasks/provisioning-replacement.service.spec.ts` — chỉ kiểm `ProvisioningReplacementService` (R-49, xóa ở T-A4).
4. `src/modules/requests/grant/seat-release-k1-transfer.service.spec.ts` — chỉ kiểm `afterRightReplaced` & tách phân bổ `K1` năm khi điều chuyển (bỏ theo D14-9, D14-26).
5. `test/integration/budgets/k1-annual-transfer-race.integration-spec.ts` — chỉ kiểm race bù trừ phân bổ `K1` năm khi điều chuyển (bỏ theo D14-26).
6. `test/integration/personnel/transfer-grace-regrant.integration-spec.ts` — chỉ kiểm cấp lại R-49 trong ân hạn điều chuyển (bỏ theo D14-5, D14-9).
7. `test/integration/personnel/transfer-grace-rerequest.integration-spec.ts` — chỉ kiểm xin lại trong ân hạn `TRANSFER_GRACE` (bỏ theo D14-5, D14-9).

## 6. Danh sách test ngoài kế hoạch gốc đã sửa theo luật test §13.6 / §9 (a)–(c)

- **T-A1:** `test/integration/personnel/departure-impact.integration-spec.ts` (cập nhật kỳ vọng hạn nghỉ việc = `lastWorkingDay`).
- **T-A2:** `src/modules/notifications/inbox/inbox-mf23.policy.spec.ts`, `src/modules/notifications/inbox/notification-target.policy.spec.ts`, `src/modules/notifications/inbox/notification-text.{domains,absent,clarity-ops}.spec.ts`, `src/modules/notifications/inbox/inbox-view.service.spec.ts`, `test/integration/personnel/personnel-file-hooks.integration-spec.ts` (bỏ 2 mã `TRANSFER_GRACE_*`, cập nhật `TRANSFER_RIGHTS_REVOKING` theo §14.3).
- **T-A3:** `src/modules/personnel/offboarding/offboarding-revocation.service.spec.ts`, `test/integration/requests/beneficiary-gone-renewal.integration-spec.ts`, `test/integration/personnel/transfer-grant-stage.integration-spec.ts` (bổ sung trường/hủy tác vụ `QUEUED`).
- **T-A4:** cắt bỏ các ca chỉ kiểm R-49 / `QĐ-117c` trong `test/integration/budgets/k1-annual-allocation.integration-spec.ts` và `test/integration/personnel/transfer-grace-sweep-ledger.integration-spec.ts`.
- **T-A6:** `src/modules/dashboards/it-admin/it-admin-dashboard.service.spec.ts`, `src/modules/dashboards/super-admin/super-admin-dashboard.service.spec.ts`, `src/modules/dashboards/progress/dashboard-progress.service.spec.ts`, `test/http/dashboards/dashboards.http-spec.ts` (bỏ `inGrace`/`graceEndingSoon`).
- **T-A9:** `src/cli/seed/steps/organization.steps.spec.ts` (`placedDaysAgo`: 5 → 7), `src/cli/seed/steps/budget-targets.spec.ts` (`ENG` Y+1 base theo ghế còn hiệu lực D0 sau khi `NV-ENG9` thu hồi), `test/support/seed-v6-queries.ts` (`VD-16` 6 điều chuyển), `test/integration/installation/seed-rerun.integration-spec.ts` (`employees: 26`, `seatStates: EXCLUDED 26 / NO_DATA 4`).
- **T-A10 & Nightly flows:** `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.spec.ts`, `test/integration/licensing/license-assignment-constraints.integration-spec.ts`, `test/integration/personnel/transfer-effective-grace.integration-spec.ts`, `test/integration/personnel/transfer-grace-constraints.integration-spec.ts` (bỏ tham chiếu 6 cột xóa); `test/integration/optimization/ghost-seat-decision.integration-spec.ts`, `test/integration/optimization/ghost-seat-return.integration-spec.ts`, `test/flows/mf5-ghost-seat.flow-spec.ts` (đặt `GHOST_SEAT_REVOCATION_GRACE_DAYS = 7` rõ ràng cho ca kiểm thử ân hạn 7 ngày / `409 NOT_BEFORE` và khôi phục `0` trong `finally` do D14-12 đổi mặc định về `0`).
