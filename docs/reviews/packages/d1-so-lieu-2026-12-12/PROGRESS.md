# PROGRESS — `feat/d1-so-lieu` (Đợt 1 "số liệu khớp giữa các màn", SPEC 1.7)

- **Nhánh:** `feat/d1-so-lieu` (tách từ `origin/dev` `5f995f783`)
- **SPEC / PLAN:** `d1-so-lieu-2026-12-12` bản 1.7 (phạm vi A, B, C, E, F; không làm BM-10 và FB-07)
- **SHA code cuối được kiểm đầy đủ CI + Nightly:** `73ede63da2e408a390b6b01b551b9057c255cdda`
- **Tổng số MUT đã kiểm:** **19/19 chết** (10/10 máy + 9/9 CI; 0 sống)
- **Số mục bỏ (`D-n`):** **3** (`D-1`, `D-2`, `D-3`)

## Bảng thực hiện (T0 → T9)

| Task | Commit | Việc | Lệnh kiểm | Kết quả |
| --- | --- | --- | --- | --- |
| T0 | `40446f825` | Ghi nhận `20261231002000_drop_dead_columns` vào `scripts/verify/merged-migrations.txt` (pha B đã merge + deploy) | `pnpm exec jest test/gates/migration-order.gate-spec.ts` | PASS (6/6) |
| T1 (E) | `980ad60e4` | Nâng mặc định trần dự phòng kho từ 25 % lên 30 % (`VD-42..VD-44`) | `pnpm typecheck`; `eslint` tệp sửa; `jest` specs sửa; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates` | PASS (19/19 gates) |
| T2 (C) | `2a8f853e8` | Bỏ "Dùng lâu dài", thêm cờ `term_until_year_end`, `termRunWithFlagOf`, cắt 31/12 và giữ nhánh vắt năm (`VD-18..VD-26b`, `MUT-11`, `MUT-13`) | `pnpm prisma:validate`; `pnpm prisma:generate`; `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (MUT-11, MUT-13 chết) |
| T3 (C mig) | `c62536b12` | Migration `20261231003000_requests_term_until_year_end` backfill Request/ghế/gia hạn/dòng nhóm chưa kết thúc về 31/12/2026 + `term-until-year-end-migration.integration-spec.ts` (`VD-27..VD-30`, `VD-28e`, `VD-28f`) | `prisma-migration-reviewer`; `pnpm prisma:validate`; `pnpm typecheck`; `eslint`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates` | PASS (`prisma-migration-reviewer` PASS) |
| Mốc CI 1 | `f49c02898`, `ba688ee41` | CI vòng 1 (`49182945821` trên `c62536b12`) & vòng 2 (`49187394019` trên `f49c02898`); sửa truyền `termUntilYearEnd` ở group spend/supplement, tính `submittedOn` theo múi giờ tổ chức ở `grant-settlement.service.ts` (`VD-19d`) và setup test CI 1; xác nhận `seed-rerun` VD-4/VD-5 là `D-1` | `gh workflow run ci.yml --ref feat/d1-so-lieu`; kiểm máy các tệp sửa | Đã sửa đủ 4 lỗi CI 1 vòng 2; còn `D-1` theo Lưu ý #2 |
| T4 (A) | `960932a16` | Hợp nhất 3 dòng tiền trả về `moneyBack` (`cancelledRequests`, `unusedRightMonths`, `total`) gồm dòng nhóm ở xem trước & lịch sử điều chuyển, giữ `commitmentToRelease`/`commitmentsReleased` deprecated (`VD-1..VD-7f`, `MUT-1`, `MUT-2`, `MUT-22`) | `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (MUT-1, MUT-2, MUT-22 chết) |
| T5 (F) | `4e1242d61` | Thêm `grantStage`, `grantSummary`, bảng `GRANT_STAGE_RULES` và `GRANT_QUEUE_STATE_MAP` (`VD-45`, `VD-45u`, `VD-46`, `MUT-20`, `MUT-21`) | `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (MUT-20, MUT-21 chết) |
| T6 (B.1) | `68e8a7d78` | Một nguồn `carriedOverRowsOf` (`APPROVED` từ `judgeBatch` + `PENDING_SPEND` dùng chung `pendingSpendCondition`), xuất `pendingCarriedOver` trên phiên bản và nền kỳ (`VD-8..VD-10`, `VD-16`) | `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (19/19 gates, DAG không vòng) |
| T7 (B.2) | `7e435f085` | Chặn tạo/sửa/điều chỉnh phiên bản dưới `carriedOver` (`422 BUDGET.BELOW_CARRIED_OVER`) + route đối chiếu `GET /api/v1/budget-cycles/{year}/carried-over` (`VD-11..VD-17b`, `MUT-6`, `MUT-7`) | `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (MUT-6, MUT-7 chết) |
| T8 (B.3) | `1fb8114d6` | Cảnh báo mềm trần năm sau (`ceilingRemainingAfter`, `ceilingWarning`) ở `NextYearBudget` + bỏ `keptOfRequests`; cho phép `PATCH /budget-cycles/:year` chỉ nâng trần sau `LOCKED` tới `Σ APPROVED + sharedPoolReserve` (`VD-17c`, `VD-17d`, `MUT-14`) | `pnpm typecheck`; `eslint`; `jest`; `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm openapi:export` | PASS (MUT-14 chết) |
| Mốc CI 2 | `297f279bf`, `c9be1594c`, `eff66a906` | Cập nhật `docs/generated/{module-graph,routes}.md`, `openapi.json`, manifest `api-coverage`/`openapi-presentation` (505 ops), `src/modules/requests/README.md` + `capability-graph.test.mjs` (56 capabilities) và setup spec tích hợp | `pnpm arch:graph`; `pnpm arch:routes`; `pnpm openapi:export`; `pnpm test:gates`; `gh workflow run ci.yml --ref feat/d1-so-lieu` (`49205561394`) | 7/8 job CI xanh (`quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (3)` PASS; `integration (2)` 234/235 PASS, chỉ đỏ `D-1` `seed-rerun`) |
| T9 (CI MUT + Nightly) | `73ede63da` | Chạy đủ 9/9 CI MUT trên nhánh tạm `mut/d1-*` từ `eff66a906` rồi xóa sạch nhánh tạm; cập nhật `test/flows/mf1-group-request.flow-spec.ts` kỳ vọng hạn `31/12` theo SPEC §4.3 (`VD-24a`); chạy CI cuối + Nightly cuối trên `73ede63da` | `gh workflow run ci.yml --ref feat/d1-so-lieu` (`49221437078`); `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=73ede63da2e408a390b6b01b551b9057c255cdda` (`49221441172`) | 9/9 CI MUT chết; CI cuối 7/8 xanh + Nightly cuối 5/6 xanh (`flows`, `mutation`, `integration-inband`, `integration (1)`, `integration (3)` PASS; `integration (2)` chỉ đỏ `D-1` `seed-rerun`) |

## Bảng 19 đột biến (`MUT-n`)

| MUT | Chỗ đột biến | Kết quả | Test bắt | Môi trường / Link run |
| --- | --- | --- | --- | --- |
| MUT-1 | `transfer-release.policy.ts` (dùng `today` thay `effectiveOn`) | **Chết** | `VD-7b service (MUT-1)` (`transfer-release.policy.spec.ts`) | Máy (T4) |
| MUT-2 | `transfer-release.policy.ts` (bỏ loại `K1` 12 tháng) | **Chết** | `VD-5` (`transfer-release.policy.spec.ts`) | Máy (T4) |
| MUT-3 | `transfer-money.policy.ts` (`moneyBack.total` chỉ cộng một dòng) | **Chết** | `VD-1, VD-2, VD-3 (MUT-3)` (`transfer-money-back.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209061015 |
| MUT-4 | `cancel-refund.policy.ts` (bỏ nhánh dòng nhóm) | **Chết** | `VD-1b & VD-7d (MUT-4)` (`transfer-money-back.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209079905 |
| MUT-6 | `budget.policy.ts` (`<` → `<=` ở `belowCarriedOver`) | **Chết** | `VD-12` (`carried-over.service.spec.ts`) | Máy (T7) |
| MUT-7 | `budget.policy.ts` (so `base` thay `base + reserve`) | **Chết** | `VD-12` (`carried-over.service.spec.ts`) | Máy (T7) |
| MUT-8 | `version-adjustment-creation.service.ts` (bỏ `requireCoversCarriedOver`) | **Chết** | `VD-15b (MUT-8)` (`budget-below-carried-over.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209098491 |
| MUT-9 | `year-start-carried-over.service.ts` (Cost Center lúc duyệt thay phòng chịu chi 01/01) | **Chết** | `VD-16 (MUT-9)` (`carried-over-single-source.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209121469 |
| MUT-10 | `carried-over-rows.repo.ts` (`budget_year = year` thay `year - 1`) | **Chết** | `VD-9 & VD-10 (MUT-10)` (`carried-over-single-source.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209142225 |
| MUT-11 | `term-limit.ts` (`12 - tháng` thay `13 - tháng`) | **Chết** | `VD-19, VD-20` (`term-limit.spec.ts`) | Máy (T2) |
| MUT-12 | `term-limit.ts` (`termRunWithFlagOf` bỏ mốc cắt 31/12) | **Chết** | `VD-19 & VD-19b (MUT-12)` (`term-until-year-end.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209167172 |
| MUT-13 | `renewal-request.policy.ts` (ngày bắt đầu = `today` thay `renewalStartOf`) | **Chết** | `VD-26` (`renewal-request.policy.spec.ts`) | Máy (T2) |
| MUT-14 | `next-year-budget.policy.ts` (bỏ trừ `sharedPoolReserveMinor`) | **Chết** | `VD-17c` (`next-year-budget.policy.spec.ts`) | Máy (T8) |
| MUT-15 | `cycle.policy.ts` (bỏ giới hạn trên `newCeiling > requiredFloor`) | **Chết** | `VD-17c & VD-17d (MUT-15, MUT-24)` (`next-year-ceiling-and-lock-raise.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209192628 |
| MUT-20 | `grant-stage.policy.ts` (`WAITING_GRANT` → `GRANTING`) | **Chết** | `VD-45u` + khóa SQL (`grant-stage.policy.spec.ts`) | Máy (T5) |
| MUT-21 | `grant-stage.policy.ts` (bỏ nhánh `RENEWAL`) | **Chết** | `VD-45u` (`grant-stage.policy.spec.ts`) | Máy (T5) |
| MUT-22 | `cancel-refund.policy.ts` (bỏ cổng `holdsMoney`) | **Chết** | `VD-7e` (`cancel-refund.policy.spec.ts`) | Máy (T4) |
| MUT-23 | `term-limit.ts` (bỏ nhánh vắt năm, luôn `13 - tháng(start)`) | **Chết** | `VD-19d (MUT-23)` (`term-until-year-end.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209217365 |
| MUT-24 | `cycle.policy.ts` (bỏ điều kiện "chỉ đổi trần" ở `lockedRefusal`) | **Chết** | `VD-17c & VD-17d (MUT-15, MUT-24)` (`next-year-ceiling-and-lock-raise.integration-spec.ts`) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49209242683 |

## Bảng mục bỏ (`D-n`)

| D-n | mục | tệp | việc thấy | đề xuất |
| --- | --- | --- | --- | --- |
| D-1 | CI / Nightly `integration (2)` | `test/integration/installation/seed-rerun.integration-spec.ts`, `src/cli/seed/steps/pdf-builders.ts` | `VD-4 & VD-5` đỏ với `Received string: ""` (lỗi tách luồng PDF kết thúc bằng `\r` trên `origin/dev`, đã có bản sửa riêng trên nhánh `fix/pdf-text-stream-end`). Theo Lưu ý #2, không trộn vào `feat/d1-so-lieu` và không tính vào luật CI đỏ 3 vòng. | Merge `fix/pdf-text-stream-end` vào `dev` trước hoặc song song khi merge `feat/d1-so-lieu`. |
| D-2 | B / VD-16 | `src/modules/requests/year-start-commitments/year-start-commitments-batch.service.ts`, `src/modules/licensing/provisioning/open-grants/open-grant-task.repo.ts` | `judgeBatch` xác định phòng chịu chi 01/01 qua `seat.owningDepartmentId ?? candidate.departmentId` (chỉ đổi khi chuỗi bàn giao đặt `owning_department_id` sang phòng khác hoặc phòng đổi Cost Center), không tra `employee_placements` cho ghế `PERSONAL` sau điều chuyển (điều chuyển thực tế thu hồi ghế cá nhân qua ân hạn). SPEC §4.2.1 yêu cầu dùng lại `judgeBatch` và cấm tách hàm Cost Center mới nên giữ nguyên `judgeBatch`; test `VD-16` kiểm đúng hợp đồng `judgeBatch` (chuỗi `HANDOVER` có `owning_department_id = FIN` trong khi Request duyệt ở `ENG`) và bắt chết `MUT-9`. | Xác nhận nghiệp vụ nếu muốn ghế `PERSONAL` còn ân hạn vắt qua 01/01 tra theo `employee_placements` ở đợt sau. |
| D-3 | C / VD-28 | `test/integration/requests/term-until-year-end-migration.integration-spec.ts`, `prisma/migrations/20261020230100_licensing_provisioning_failure_handling/migration.sql`, `prisma/migrations/20261024030100_requests_withdrawal/migration.sql` | SPEC VD-28 ghi "quyền `K2` `cancelled_at` khác null và quyền `K2` `failed_at` khác null (cả hai `valid_until` null)", nhưng DB có 2 CHECK `license_assignments_cancelled_is_empty` và `license_assignments_failed_is_empty` bắt buộc `valid_until = valid_from` (không thể NULL). Migration `20261231003000` vẫn lọc đủ cả 3 điều kiện `valid_until IS NULL AND failed_at IS NULL AND cancelled_at IS NULL`; test đặt `valid_until = valid_from` đúng ràng buộc DB. | Cập nhật chú thích VD-28 trong tài liệu SPEC cho khớp CHECK DB. |

## Liên kết CI & Nightly cuối (SHA `73ede63da2e408a390b6b01b551b9057c255cdda`)

| Workflow | SHA (40 ký tự) | Kết luận | Link | Chi tiết |
| --- | --- | --- | --- | --- |
| **Backend CI** | `73ede63da2e408a390b6b01b551b9057c255cdda` | Đỏ chỉ do `D-1` (7/8 job xanh; 234/235 suite shard 2 xanh) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49221437078 | `select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (3)` đều `success`; `integration (2)` chỉ đỏ đúng `seed-rerun.integration-spec.ts` `VD-4 & VD-5` (`Received string: ""` = `D-1`); `Deploy to VPS` `skipped`. |
| **Backend nightly** | `73ede63da2e408a390b6b01b551b9057c255cdda` | Đỏ chỉ do `D-1` (5/6 job xanh; 234/235 suite shard 2 xanh) | https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49221441172 | `flows`, `mutation`, `integration-inband`, `integration (1)`, `integration (3)` đều `success`; `integration (2)` chỉ đỏ đúng `seed-rerun.integration-spec.ts` `VD-4 & VD-5` (`Received string: ""` = `D-1`). |
