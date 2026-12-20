# Tiến độ Đợt 4 — Làn T (chữ phía BE, R1–R5) — `feat/d4-chu`

- **SPEC / PLAN:** SPEC 1.4, PLAN 1.4 (`docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/`)
- **Worktree:** `d:\FPT\FALL2026\Code\be-d4-chu` (nhánh `feat/d4-chu`)
- **SHA bắt đầu (`<SHA_T>`):** `4fc6f0cdcfb51dc011299778df23e8a7132f2076`
- **SHA code cuối (CI / Nightly / MUT):** `664573c16f664b65f146629a9b64ffb587e28be9`

## Điều kiện bắt đầu (đã kiểm trên `<SHA_T>`)

- `<SHA_T>` là tổ tiên của `origin/dev`: Đạt (`True`).
- Các SHA Đợt 3b (`40584f259`, `61860dbd3`, `8dae2b7a2`, `efe5e9587`) là tổ tiên của `<SHA_T>`: Đạt (4/4 `True`).
- Migration M1/M2 (`20261231010400_licensing_role_right_values`, `20261231010500_licensing_role_right_flag`) có trong cây và trong `scripts/verify/merged-migrations.txt`: Đạt.
- OpenAPI baseline: `511` operation dưới `paths` (`<N_OPENAPI> = 511`); kiểm tập `(method, path, operationId)` cuối làn: `511` operation, `EQUAL=true` (delta = 0).
- Tham số vận hành: `33` khóa (`25` + `5` budget + `3` AI switches, gồm `CEILING_AI_TRUSTED`, đã bỏ `REQUEST_OPEN_NEW_LIMIT`).
- `hasStandardDeadline` (`revocation-open.policy.ts`): đã có `ROLE_ENDED` ⟹ áp biến thể mô tả `REVOCATION_DUE_WORKING_DAYS` có "người giữ thôi giữ vai được cấp quyền theo vai" (SPEC §22.1).

## Từng task (T1 → T5)

| Task | Commit | Lệnh kiểm đã chạy | Kết quả |
| --- | --- | --- | --- |
| T1 | `d2608f105` | `pnpm test -- src/modules/audit/action-catalog/audit-action-catalog.policy.spec.ts`; `prettier --check`; `eslint` | PASS (11/11 unit tests, gồm `VD-20` 6 nhãn R1) |
| T2 | `8dac8a353` | `pnpm test -- src/modules/notifications/inbox/notification-text src/modules/audit/action-catalog/audit-action-catalog.policy.spec.ts src/app/messages/requests-spend.messages.spec.ts`; `git grep -n -i "chỗ\|ghế" -- 'src/modules/notifications/inbox/notification-text/*.types.ts'` | PASS (16/16 suites, 851/851 tests, gồm `VD-20` R2); grep chỉ còn đúng 2 dòng `notification-texts-mf1.types.ts:187,189` ("ngân sách giữ chỗ") |
| T3 | `fb3ccfe99` | `pnpm test -- src/modules/operating-parameters/parameter-definitions.policy.spec.ts`; `pnpm test:integration -- test/integration/operating-parameters/operating-parameters-http.integration-spec.ts` (PostgreSQL 17 cô lập) | PASS (33/33 unit tests gồm `VD-20` đủ 33 khóa; 26/26 integration tests) |
| T4 | `00947121b` | `pnpm openapi:export`; `pnpm test:http -- test/http/platform/openapi-descriptions-d4.http-spec.ts` | PASS (16/16 HTTP contract tests `VD-21`: 11 operation `groundsNote` + 5 operation `budgetCycle*`) |
| T5 | `c37ecce26` | `pnpm openapi:export`; `pnpm test -- src/modules/usage/usage-overview/usage-overview.policy.spec.ts`; `pnpm test:integration -- test/integration/usage/usage-overview.integration-spec.ts` (PostgreSQL 17 cô lập) | PASS (24/24 unit tests gồm `VD-18(a)`–`(h)`; 18/18 integration tests gồm `VD-19`) |
| Fix gate local | `15ee02bab` | `eslint` (changed files), `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:gates`, `pnpm arch:check`, `pnpm arch:docs:check`, `pnpm test:discovery`, `pnpm build` | PASS (1229/1229 unit suites = 12,870 tests; 19/19 gate suites; 0 lỗi build) |
| Fix F01 (`from`/`to`) | `664573c16` | `pnpm openapi:export`; `pnpm test:http -- test/http/platform/openapi-request-rules.http-spec.ts test/http/platform/openapi-descriptions-d4.http-spec.ts` | PASS (27/27 tests; giữ câu gốc `must exist` của `businessDate` + câu R5) |

## CI, Nightly và MUT (trên SHA code `664573c16f664b65f146629a9b64ffb587e28be9`)

- **CI (`ci.yml`, lần 1 trên `15ee02bab`):** [Run 50660449385](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50660449385) — phát hiện `openapi-request-rules.http-spec.ts` đỏ do ghi đè mô tả `businessDate` trên `from`/`to` (đã sửa ở `664573c16`).
- **CI (`ci.yml`, SHA cuối `664573c16f664b65f146629a9b64ffb587e28be9`):**
  - `T0 = 2026-12-20T18:32:17Z`, `headSha = 664573c16f664b65f146629a9b64ffb587e28be9`
  - [Run 50663691486](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50663691486):
    - `select`: PASS
    - `quality`: PASS (12m35s — toàn bộ `pnpm check`, OpenAPI export, Prisma migrations, compose, audit)
    - `http-contract`: PASS (8m8s — toàn bộ 147 HTTP contract specs)
    - `e2e-smoke`: PASS (1m49s)
    - `integration (3)`: PASS (18m45s)
    - `integration-inband`: PASS (7m1s)
    - `integration (1)` & `integration (2)`: 722/725 integration suites PASS; chỉ 3 spec ngoài phạm vi làn T đỏ do lỗi ngày 21/12 (`GAP-1`).
- **Nightly (`nightly.yml`, `-f ref=664573c16f664b65f146629a9b64ffb587e28be9`):**
  - `T0 = 2026-12-20T19:10:12Z`, `headSha = 664573c16f664b65f146629a9b64ffb587e28be9`
  - [Run 50667743356](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50667743356):
    - `flows`: PASS (4m35s)
    - `mutation`: PASS (2m42s)
    - `integration-inband`: PASS (9m50s)
    - `integration (3)`: PASS (27m27s)
    - `integration (1)` & `integration (2)`: chỉ đúng 3 spec ngày 21/12 như CI (`GAP-1`).
- **MUT-10 (`mut/d4-10`, đã xóa local & remote):**
  - `T0 = 2026-12-20T19:41:11Z`, `headSha = 75edda23e3ba95da0ec377ee0537a6ba6cd00492`
  - Run: [50671051896](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50671051896) · Job đỏ `quality`: [156355067574](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50671051896/job/156355067574)
  - Test đỏ (`Test Suites: 1 failed, 1228 passed, 1229 total`):
    - `resolveRange › VD-18(b): rejects 2026-01-01 to 2027-01-01 with RANGE_TOO_LONG`
    - `resolveRange › VD-18(g): rejects 2025-11-15 to 2026-11-15 with RANGE_TOO_LONG`
- **MUT-11 (`mut/d4-11`, đã xóa local & remote):**
  - `T0 = 2026-12-20T19:58:16Z`, `headSha = 2a65e12604d22fc3c55a00873163b8da6e291cc9`
  - Run: [50672750212](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50672750212) · Job đỏ `quality`: [156360462717](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50672750212/job/156360462717)
  - Test đỏ (`Test Suites: 1 failed, 1228 passed, 1229 total`):
    - `resolveRange › VD-18(d): accepts 2028-02-29 to 2029-02-28 (leap day start)`

## Bảng GAP

| Mã | Mục / Loại | Tệp | Việc thấy | Cách chọn / Đề xuất |
| --- | --- | --- | --- | --- |
| GAP-1 | Lỗi nền từ 21/12 ngoài phạm vi làn T | `test/integration/budgets/budget-harness-december.integration-spec.ts`, `test/integration/budgets/budget-table.integration-spec.ts`, `test/integration/requests/spend-budget-check-years.integration-spec.ts` | Cả CI (`50663691486`) và Nightly (`50667743356`) đều đỏ đúng 3 spec này (`BudgetNotYourCostCenterError` ngày 20/12 và `409 EMPLOYEE.NOT_STARTED` khi sang 21/12/2026). Không liên quan đến thay đổi làn T. | Giữ nguyên, không tự sửa theo đúng chỉ dẫn Owner & allowlist PLAN. Đề xuất điều phối xử lý riêng ở nhánh fix ngày 21/12. |
| GAP-2 | SPEC §3.5 điểm 4 vs gate F01 (`openapi-request-rules`) — vùng thường | `src/modules/usage/usage-overview/usage-overview.dto.ts`, `src/modules/usage/usage-overview/usage-employee.dto.ts` | Gắn `.meta({ description: '<câu R5>' })` trực tiếp lên `businessDate.optional()` làm mất chuỗi `must exist` của `businessDate`, khiến `test/http/platform/openapi-request-rules.http-spec.ts` đỏ. | Chọn ghép nguyên câu gốc `A calendar date as YYYY-MM-DD; it must exist (2026-02-30 is refused). ` trước câu R5 của SPEC §3.5 để vừa đủ câu tiếng Việt R5 vừa giữ quy tắc ngày F01 (`http-contract` PASS 100%). |
| GAP-3 | Gate `module-layout` 400 dòng cho unit spec — vùng thường | `src/modules/operating-parameters/parameter-definitions.policy.spec.ts` | Thêm `VD-20` kiểm đầy đủ 27 mô tả mới làm file tăng từ 361 lên 430 dòng, vượt trần 400 dòng của `test/gates/module-layout.gate-spec.ts`. | Rút gọn khai báo danh sách khóa hằng (`EXPECTED_KEYS`, `enums`, `keys`) bằng `.split(' ')` để giữ nguyên 100% assertion mà file còn dưới 400 dòng. |

## Phần chưa kiểm

- `pnpm lint` toàn repo trên Windows chạm giới hạn heap 4 GB (`exit 134`) nên trên máy chạy `eslint` trên toàn bộ tệp `.ts` đã sửa; `pnpm lint` toàn repo đã chạy và **PASS** trên CI Linux trong job `quality` của run `50663691486`.
- `pnpm test:scripts` toàn bộ trên Git Bash Windows chậm nên dừng giữa chừng trên máy; toàn bộ `test:scripts` đã chạy và **PASS** trên CI Linux trong job `quality` của run `50663691486`.
- Không chạy lại CI/nightly cho commit tài liệu `PROGRESS-D4-T.md` (chỉ thêm file tiến độ trong `docs/reviews/packages/`, đã kiểm `pnpm rules:check`).
