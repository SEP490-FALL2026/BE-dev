# PROGRESS — Seat admin workspace, phương án S (backlog 129) — SPEC 1.3

- **Nhánh:** `fix/seat-admin-s`
- **Nền (`origin/dev`):** `d5adfd6479508a2292abea14d90d8c6ef81f672e` (đã kiểm dòng tiêu đề `docs/reviews/packages/seat-admin-2026-12-21/SPEC.md` ghi `1.3`)
- **Log máy:** `C:\Users\Asus\AppData\Local\Temp\seat-admin-s\`
- **Commits code (đã push `origin/fix/seat-admin-s`, không mở PR, không merge):**
  1. `62a5ce974` — `fix(usage,catalog): skip MEMBER findings for working declared workspace admins (SPEC 1.3 T1)`
  2. `91be18cfea70fc8287b93cf3ba7899e793c7bf83` — `chore(seed): replace ChatGPT MEMBER demo case NV-ITA2 with NV-ENG3 (SPEC 1.3 T2)`

## Điều kiện "đang phục vụ hôm nay" (SPEC §2.1)

- Helper sẵn có trong catalog là `isLineServingOn` (`src/modules/catalog/subscription-line/subscription-line.policy.ts`), nhưng nằm ở capability tầng cao hơn `plan/` (`capability-graph` cấm `plan/` import `subscription-line/`) và là hàm lọc JS thuần, không phải Prisma `where`.
- `PlanUsageRepo.findDeclaredAdminEmployeeIdsOfApplication(applicationId, today, tx?)` dùng trực tiếp điều kiện Prisma `where` tương đương trên `subscriptions`: `status: 'ACTIVE'`, `closedAt: null`, `startDate IS NULL OR startDate <= today`, `endDate IS NULL OR endDate >= today` — kết hợp hai nhánh: (a) `subscriptionLines` có `closedOn: null` và `plan.applicationId = applicationId`; (b) `subscriptions` có `lines: { none: {} }` và `plan.applicationId = applicationId`.
- `PlanFactsService.workingDeclaredAdminsOfApplication(applicationId, tx?)` lấy `today` qua `OrganizationReadApi.businessToday(new Date(), tx)`, gọi `PlanUsageRepo` rồi giao qua `workingAdminsAmong(employeeIds, tx)` trong cùng `DbTx`.

## Kết quả kiểm chứng trên máy (trên SHA `91be18cfea70fc8287b93cf3ba7899e793c7bf83`)

| Hạng mục | Lệnh | Kết quả |
| --- | --- | --- |
| Rules & links | `pnpm rules:check` | PASS — `BE: 567 files, 4250 links, 0 errors` |
| Format | `pnpm rules:format` | PASS — `All matched files use Prettier code style!` |
| Architecture | `pnpm arch:check` | PASS — `0 dependency violations (3876 modules, 20803 dependencies)` |
| Arch docs | `pnpm arch:docs:check` | PASS — không drift `docs/generated/*` |
| Typecheck | `pnpm typecheck` | PASS — 0 lỗi |
| Gates tĩnh | `pnpm test:gates` | PASS — `19/19 suites, 376/376 tests` (gồm `test-size.gate-spec.ts` giữ `seed-rerun.integration-spec.ts <= 800` dòng) |
| ESLint (file sửa) | `pnpm exec eslint <11 files .ts đã sửa>` | PASS — 0 lỗi, 0 cảnh báo (full `eslint` chạy xanh trong job `quality` của CI) |
| Build | `pnpm build` | PASS — `prisma generate` + `nest build` + `9 CLI aliases` |
| Unit (`catalog`, `usage`, `seed/fixture`) | `pnpm exec jest src/modules/catalog src/modules/usage src/cli/seed/fixture --no-coverage` | PASS — `179/179 suites, 1584/1584 tests` |
| Integration T1 (VD-1..VD-6) | `pnpm test:integration -- test/integration/usage/vendor-import-declared-admin.integration-spec.ts` (PG 17 cô lập) | PASS — `7/7 tests` (`VD-1`, `VD-1b`, `VD-2`, `VD-3`, `VD-4`, `VD-5`, `VD-6`) |
| Integration `vendor-import-confirm` | `pnpm test:integration -- test/integration/usage/vendor-import-confirm.integration-spec.ts` (PG 17 cô lập) | PASS — `15/15 tests` |
| Integration T2 (`seed-rerun` / VD-7 & `--continue`) | `pnpm test:integration -- test/integration/installation/seed-rerun.integration-spec.ts` (PG 17 cô lập, `TEST_CLI_RUNTIME=dist`) | PASS — `20/20 tests` (seed mới + chạy lại `--continue` exit `2`, số bản ghi giữ nguyên, `NV-ENG3` có evidence `MEMBER` ChatGPT, `NV-ITA2` trong roster nhưng 0 evidence `MEMBER`) |

## Kết quả đột biến MUT-1 → MUT-6 (chạy máy, đã hoàn tác ngay sau mỗi lượt)

| MUT | Đột biến | Lệnh kiểm | Kết quả & assertion đỏ |
| --- | --- | --- | --- |
| MUT-1 | `memberFindingOf` bỏ `input.declaredAdmin` (`false`) | `pnpm exec jest src/modules/usage/vendor-import/confirmation/vendor-import-people.policy.spec.ts --no-coverage` | ĐỎ (`exit=1`) — `VD-1`: `expect(received).toBeNull()`, received `{"kind": "MEMBER", "memberOn": "2026-12-03"}` (`vendor-import-people.policy.spec.ts:17`) |
| MUT-2 | `openMemberFindings` truyền `declaredAdmin: true` cho mọi người | `pnpm exec jest --config ./test/config/jest.integration.cjs test/integration/usage/vendor-import-declared-admin.integration-spec.ts -t VD-3` | ĐỎ (`exit=1`) — `VD-3`: `expect(await findingsOf(applicationId, personId)).toEqual([...])`, received `[]` (`vendor-import-declared-admin.integration-spec.ts:133`) |
| MUT-3 | `PlanUsageRepo` bỏ `plan: { applicationId }` | `pnpm exec jest --config ./test/config/jest.integration.cjs test/integration/usage/vendor-import-declared-admin.integration-spec.ts -t VD-4` | ĐỎ (`exit=1`) — `VD-4`: `expect(await findingsOf(appTarget, adminOther.employeeId)).toEqual([...])`, received `[]` (`vendor-import-declared-admin.integration-spec.ts:200`) |
| MUT-4 | `PlanUsageRepo` bỏ nhánh thuê bao không dòng (`lines: { none: {} }`) | `pnpm exec jest --config ./test/config/jest.integration.cjs test/integration/usage/vendor-import-declared-admin.integration-spec.ts -t VD-5` | ĐỎ (`exit=1`) — `VD-5 (b)`: `expect(ids).toHaveLength(2)` — `Expected length: 2, Received length: 1` (`vendor-import-declared-admin.integration-spec.ts:331`) |
| MUT-5 | `PlanUsageRepo` bỏ `closedOn: null` | `pnpm exec jest --config ./test/config/jest.integration.cjs test/integration/usage/vendor-import-declared-admin.integration-spec.ts -t VD-5` | ĐỎ (`exit=1`) — `VD-5 (c)`: `expect(ids).toHaveLength(2)` — `Expected length: 2, Received length: 3` (`vendor-import-declared-admin.integration-spec.ts:331`) |
| MUT-6 | `PlanFactsService.workingDeclaredAdminsOfApplication` bỏ `workingAdminsAmong` | `pnpm exec jest --config ./test/config/jest.integration.cjs test/integration/usage/vendor-import-declared-admin.integration-spec.ts -t VD-6` | ĐỎ (`exit=1`) — `VD-6`: `expect(await findingsOf(applicationId, blockedAdmin.employeeId)).toEqual([...])`, received `[]` (`vendor-import-declared-admin.integration-spec.ts:380`) |

## GitHub Actions (đối chiếu `headSha` = `91be18cfea70fc8287b93cf3ba7899e793c7bf83`)

- **Backend CI (`ci.yml`):** Run [`50806648948`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50806648948) — `headSha` khớp `91be18cfea70fc8287b93cf3ba7899e793c7bf83`, **8/8 XANH** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`; `Deploy to VPS` skipped).
- **Backend nightly (`nightly.yml`):** Run [`50806654820`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50806654820) — `headSha` khớp `91be18cfea70fc8287b93cf3ba7899e793c7bf83`, **6/6 XANH** (`flows`, `mutation`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`).

## Bảng GAP (Luật cứng)

| Mã | Mục SPEC | Tệp | Việc thấy | Cách xử lý & Đề xuất |
| --- | --- | --- | --- | --- |
| GAP-1 | §2.1 & §3 (vùng thường: đọc/lọc dữ liệu) | `src/modules/catalog/plan/plan-usage.repo.ts`, `src/modules/catalog/plan/plan-facts.service.ts` | SPEC §3 ghi chữ ký `PlanUsageRepo.findDeclaredAdminEmployeeIdsOfApplication(applicationId: string, tx?: DbTx)` nhưng §2.1 & VD-5(d) đòi lọc kỳ đang phục vụ ngày hôm nay (`today`), trong khi `PlanUsageRepo` chỉ nhận `PrismaService` (không inject `OrganizationReadApi`); đồng thời helper `isLineServingOn` nằm ở `subscription-line/` (tầng cao hơn `plan/`, cấm import ngược theo `capability-graph`). | Truyền `today: BusinessDate` từ `PlanFactsService` (đọc qua `OrganizationReadApi.businessToday`) vào `findDeclaredAdminEmployeeIdsOfApplication(applicationId, today, tx?)` và viết điều kiện Prisma `where` tương đương (`status: 'ACTIVE'`, `closedAt: null`, `startDate <= today`, `endDate >= today`). Điều phối duyệt khi review. |
| GAP-2 | §4.1 (vùng thường: dữ liệu seed demo) | `src/cli/seed/fixture/shared-demo-v5/usage.ts` | SPEC §4.1 yêu cầu chọn "một nhân viên thường đã có trong fixture (không phải admin đã khai, không seat ChatGPT, không hoạt động)" thêm vào cả bốn lượt Members ChatGPT (`Tokens=0`) mà không chỉ đích danh mã NV. | Đã khảo sát 25 người trong `ORGANIZATION_V5` và chọn `NV-ENG3` (`giang.vu@saoviet.example`, `EMPLOYEE` phòng `ENG`, đang làm việc, không phải admin workspace, không seat/Request/collector ChatGPT, không `OFFBOARDING`/`LONG_LEAVE`), giữ nguyên `NV-ITA2` trong 4 lượt Members & Leaderboard (`Tokens=0`). Điều phối duyệt khi review. |
| GAP-3 | §5 VD-7 (test có kỳ vọng bổ sung ngoài bảng VD) | `test/integration/installation/seed-rerun.integration-spec.ts` | Trong test gộp `VD-7 & VD-9`, ngoài kỳ vọng bảng VD-7 (`NV-ENG3` có `MEMBER`, `NV-ITA2` trong roster ≥ 4 dòng và không có finding), test cũng khóa thêm `NV-ENG1` có `{ code: 'NV-ENG1', act: true, mem: true }` vì `NV-ENG1` vừa có mặt trong `CHATGPT_MEMBERS` vừa có `Tokens=1000`. | Ghi nhận rõ kỳ vọng bổ sung cho `NV-ENG1` để điều phối duyệt khi review (không coi là luật mới ngoài SPEC). |
