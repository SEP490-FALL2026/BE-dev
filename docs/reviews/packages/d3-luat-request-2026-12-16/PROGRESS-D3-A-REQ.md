# PROGRESS — Làn A-req (Đợt 3: R2 + R12)

Nhánh: `feat/d3-a-req` (từ `origin/dev`).

## Tổng hợp từng task

| Task | Commit                                | Lệnh đã chạy (máy)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Kết quả máy | CI                                                                                                                                                                                                                                                                     |
| ---- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R2   | `16288d1b3`, `25e7f11f8`, `f970172ca` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, `pnpm arch:docs:check`, `pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19 suites, 375/375), `prettier` + `eslint` các tệp sửa, `pnpm jest` (`department-tools`, `notification-text`, `inbox.policy.spec.ts`, `shared-demo-v5-notices.spec.ts`)                                                                                                                                                                                                     | Xanh        | Mốc 1: [50085968801](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50085968801) (xanh toàn bộ 8/8 jobs)                                                                                                                                                       |
| R12  | `b579fe1fb`, `329231971`, `b4907a88a` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm format:check`, `pnpm rules:check`, `pnpm rules:format`, `pnpm typecheck`, `eslint` 186 tệp thay đổi + các tệp sửa sau CI, `pnpm arch:check`, `pnpm arch:docs:check`, `pnpm test:gates` (19/19 suites, 375/375), `node --test scripts/verify/targeted-mutation.test.mjs` (9/9), `node --test scripts/verify/capability-graph.test.mjs` (28/28), `pnpm jest src/modules/requests src/modules/notifications src/cli/seed` (332/332 suites, 4039/4039), `pnpm test:http` targeted (`new-software-retired` + `openapi-*`: 4/4 suites, 45/45) | Xanh        | CI cuối: [50123209639](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50123209639) (xanh 8/8 jobs trên `b4907a88a3c19011628e0f4448c9e9e7f421a337`); Nightly: [50129063559](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50129063559) (xanh 6/6 jobs) |

---

## R12 — Bảng liệt kê trước khi xóa / sửa

### 1. Thư mục & tệp xóa

- Thư mục xóa trọn (5 thư mục theo PLAN Task R12 + Sửa 0.4 R12):
  - `src/modules/requests/assessment/`
  - `src/modules/requests/assessment-queue/`
  - `src/modules/requests/proposal-review/`
  - `src/modules/requests/assessment-decision/`
  - `src/modules/requests/catalog-link/`
- Tệp lẻ xóa trong `src/modules/requests/access-request/`:
  - `assessment-read.repo.ts`
  - `assessment-record.types.ts` (sau khi tách `Quote` và `QuoteCycle` sang `quote.types.ts`)
- Tệp test thuần luồng case B xóa (xóa theo lý do gỡ case B R12):
  - `test/http/requests/assessment-decisions.http-spec.ts`
  - `test/http/requests/assessment-queue.http-spec.ts`
  - `test/http/requests/assessment-rejection.http-spec.ts`
  - `test/http/requests/proposal-case-b.http-spec.ts`
  - `test/integration/requests/access-request-assessor-in-charge.integration-spec.ts`
  - `test/integration/requests/access-request-control-gate.integration-spec.ts`
  - `test/integration/requests/access-request-internal-registration.integration-spec.ts`
  - `test/integration/requests/access-request-new-software.integration-spec.ts`
  - `test/integration/requests/assessment-checklist.integration-spec.ts`
  - `test/integration/requests/assessment-collections-query-count.integration-spec.ts`
  - `test/integration/requests/assessment-decisions.integration-spec.ts`
  - `test/integration/requests/assessment-in-charge.integration-spec.ts`
  - `test/integration/requests/assessment-queue.integration-spec.ts`
  - `test/integration/requests/proposal-case-b.integration-spec.ts`
- Unit spec thuần case B xóa:
  - `src/modules/requests/need-decision/need-decision-effects.service.spec.ts`
  - `src/modules/requests/step-routing/step-target.service.spec.ts`

### 2. Tệp sửa

- `prisma/models/{requests,catalog,finance,organization}.prisma` (gỡ 2 bảng cũ, 4 enum riêng, 4 giá trị enum bỏ) + Migration M4 `prisma/migrations/20261231010100_requests_drop_new_software/migration.sql`
- `src/modules/requests/requests.module.ts`, `src/modules/requests/requests-http.module.ts` (gỡ provider & controller của 5 thư mục)
- `src/modules/requests/access-request/quote.types.ts` (tạo mới cho `Quote` / `QuoteCycle` dùng ở case A `repricing/`)
- Các tệp trong `src/` theo `R12-INVENTORY.md` và `pnpm typecheck` sau khi xóa (gồm `renewal-apply/renewal-request.repo.ts`, `need-decision/need-decision-effects.service.ts`, `need-decision-queue/*`, `spend-approval-view/*`, `spend/*`, `request-view/*`, `request-intake/*`, `request-submission/*`, `request-reply/*`, `status/*`, `cancellation/*`, `grant/*`, `grant-stage/*`, `my-requests/*`, `reassignment/*`, `repricing/*`, `sla/*`, `step-routing/*`, `timing/*`, `year-start-commitments/*`, `notifications/*`, `audit/action-catalog/*`, `app/messages/*`, `requests/README.md`, `policies/README.md`, kèm các unit `*.spec.ts` tương ứng). **Giữ nguyên** `NEW_APPLICATION` (R2) và `CatalogApi.findCatalogEntryOfSoftware`.
- `test/gates/lint-debt.gate-spec.ts` + `eslint-suppressions.json`: gỡ 2 suppression của `assessment/proposal.service.ts` đã xóa và hạ trần (`max-lines-per-function` `32 → 30`, `complexityAndLines` `73 → 71`, `requests` `20 → 18`); `scripts/verify/capability-graph.test.mjs`: cập nhật `56 → 51` capability ở `requests`.
- Seed: `src/cli/seed/steps/request.steps.ts`, `src/cli/seed/steps/request-actions.ts`, `src/cli/seed/steps/request-actions.spec.ts`, `src/cli/seed/fixture/shared-demo-v5/requests.ts`, `src/cli/seed/fixture/shared-demo-v5/README.md`, `src/cli/seed/fixture/shared-demo-v5-requests.spec.ts`, `src/cli/seed/steps/scenario-path.ts`, `src/cli/seed/steps/scenario-path.spec.ts`, `src/cli/seed/fixture/demo-fixture.types.ts` (gỡ `R03`, `R10`, `R11`, `R12`, `R13`; tổng đơn lẻ `53 → 48`).
- Test hỗn hợp case A + B (chỉ gỡ phần case B, giữ nguyên case A) và support/manifests:
  - Các tệp trong `R12-INVENTORY.md` mục `test/` và PLAN Sửa 0.4 R12 mục "Test ngoài inventory", cộng thêm `test/http/catalog/plan-declaration.http-spec.ts`, `test/integration/notifications/{in-app-notifications,name-sources}.integration-spec.ts`, `test/integration/personnel/departure-block-moment.integration-spec.ts`, `test/integration/installation/{seed,seed-calendar,seed-rerun}.integration-spec.ts`, `test/integration/requests/{access-request-withdrawal,commitment-request-facts,controlled-wait,department-head-loss,employee-not-started,one-step-proposal-group,open-grant-request,request-device-bound-plan,requester-became-head-edges,spend-approval,spend-batches,spend-budget-check,spend-need-decision,spend-review-flows,spending-approver-party,step-reassignment-paid,term-until-year-end}.integration-spec.ts`, `test/gates/user-messages.gate-spec.ts`.
  - `test/support/seed-demo-v5-states.ts`, `test/support/{api-coverage-manifest,openapi-example-manifest,openapi-example-route-codes-requests,openapi-example-messages-w4-c-view,request-harness,decision-checklist,spend-harness,next-year-budget-harness}.ts`, `test/support/flows/flow-calls.ts`.
  - `test/http/platform/openapi-presentation.http-spec.ts` (giảm số route ghim `517 → 507`).
- Test mới thêm: `test/integration/requests/new-software-drop-migration.integration-spec.ts` (VD-19 từng cột/bảng precheck + VD-20 DB trống), `test/http/requests/new-software-retired.http-spec.ts` (VD-17: 10 route 404; VD-18: kiểm tra OpenAPI schema).

### 3. Bảng Seed v5 trước / sau R12

| Trạng thái                    | Trước R12 | Sau R12 | Thay đổi                                                                                                                  |
| ----------------------------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `AWAITING_REQUESTER_REVISION` | 3         | 2       | Gỡ `R03` (`Linear`, `returnAt: ASSESSMENT`)                                                                               |
| `AWAITING_IT_ASSESSMENT`      | 2         | 0       | Gỡ `R10` (`Miro`), `R11` (`Notion`)                                                                                       |
| `IT_REJECTED`                 | 2         | 0       | Gỡ `R12` (`Whimsical`), `R13` (`Penpot`)                                                                                  |
| **Tổng đơn lẻ**               | **53**    | **48**  | **-5 kịch bản case B; giữ nguyên toàn bộ case A & 2 đề xuất R2 `NEW_APPLICATION` (`PENDING` Miro, `ACCEPTED` HR Portal)** |

### 4. Schema đích của 3 test migration lịch sử

| Tệp test                                                                         | Schema đích đang dùng                                                                                                             | Cách xử lý trong R12                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/integration/catalog/fx-prices-to-vnd-migration.integration-spec.ts`        | Schema hiện hành (`h.start()`, sau M4) rồi chạy lại SQL `20261113002900_fx_prices_to_vnd`                                         | Giữ khả năng kiểm migration lịch sử: khôi phục bảng tối thiểu `access_request_assessments` trong `beforeAll` (giống mẫu dòng 50 khôi phục `before_expected_spend_on`), và đổi `assessmentWithQuote` sang `branch = 'PAID_IN_CATALOG', state = 'PENDING'` kèm `plan_id` |
| `test/integration/requests/term-until-year-end-migration.integration-spec.ts`    | `migrationBefore('20261231003000_requests_term_until_year_end')` (tới `20261231002000_drop_dead_columns`, **trước M4**)           | Giữ nguyên: schema lịch sử vẫn còn `NEW_SOFTWARE`                                                                                                                                                                                                                      |
| `test/integration/requests/year-start-commitments-migration.integration-spec.ts` | `migrationBefore('20261109170000_year_start_commitments')` rồi replay toàn bộ migration tới HEAD (qua `_drop_dead_columns` và M4) | Đổi request mẫu sang `PAID_IN_CATALOG` kèm vendor/application/`K2` plan (không dùng `NEW_SOFTWARE`) và set `applications.business_owner_employee_id = NULL` trước bước replay `_drop_dead_columns`                                                                     |

---

## Kiểm định Migration M4 & Đột biến bắt buộc (`b4907a88a3c19011628e0f4448c9e9e7f421a337`)

- **Review M4 (`prisma-migration-reviewer` / research subagent):** 0 Required findings. Bỏ `BEGIN;`/`COMMIT;` tường minh trong `migration.sql` (giữ `SET LOCAL lock_timeout = '5s';` và `LOCK TABLE ... IN ACCESS EXCLUSIVE MODE;`) để chạy trọn trong giao dịch mặc định của `prisma migrate deploy` và báo nguyên vẹn lỗi `P0001` kèm số đếm thay vì bị đè `current transaction is aborted`.
- **MUT-1 (máy, worktree tạm trên `b4907a88a`, đã dọn):** bỏ kiểm `securityOpinion` cho `SENSITIVE` → `src/modules/licensing/department-tools/department-software.policy.spec.ts` fail 1/36 test (`VD-9`).
- **MUT-3 (máy, worktree tạm trên `b4907a88a`, đã dọn):** bỏ kiểm `internalSoftware <=> K5` → `src/modules/licensing/department-tools/department-software.policy.spec.ts` fail 1/36 test (`VD-12`).
- **MUT-2 (CI, nhánh `mut/d3-mut-2` — đã xóa cả remote & local):** [50129100250](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50129100250) (`quality` xanh, [integration (1)](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50129100250/job/154571447821) fail 1/239 suites tại `department-software-new-application.integration-spec.ts` — `VD-11a & VD-11b`: `expected 422, got 200`).
- **MUT-16 (CI, nhánh `mut/d3-mut-16` — đã xóa cả remote & local):** [50129136412](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50129136412) (`quality` xanh, [integration (2)](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50129136412/job/154571689196) fail 1/238 suites / 8 tests `VD-19` trong `new-software-drop-migration.integration-spec.ts` với `P3018` thay vì `P0001`).

---

## Sửa sau review (18/12)

- **SHA code cuối:** `e853b3ec578e4457b2c2a6c9cbb11f5f473eb4e9`
- **Commits:**
  - `dc9679921` (**X1**): chỉnh `POST /api/v1/department-software-proposals/{id}/acceptance` có `requestBody.required = false` trong OpenAPI với schema `newApplicationAcceptanceBodySchema` (`applicationId`, `planId`, `review` bắt buộc; bỏ nhánh `z.record`) và mô tả `"Chỉ dùng cho đề xuất \`NEW_APPLICATION\`; đề xuất \`CATALOG\` không cần body, mọi body gửi kèm bị bỏ qua."`; runtime `CATALOG`bỏ qua mọi JSON body,`NEW_APPLICATION`vẫn validate trả`422 VALIDATION_ERROR`; thêm test `X1-a..d`; xuất lại `openapi.json` (`pnpm openapi:export`).
  - `e853b3ec5` (**X2**): gỡ các cửa case B còn sót trong `catalog` (`CatalogApi.adoptPlanQuotePrice`, `PlanFactsService.adoptQuotePrice`, `PlanQuotePriceService`, `canAdoptQuotePrice`, `CatalogApi.registerInternalSoftware`, `src/modules/catalog/internal-software-registration/`, test riêng và ghi chú ở `src/modules/catalog/README.md`), giữ `CatalogApi.findCatalogEntryOfSoftware` và `getVendorName`; cập nhật `docs/generated/module-graph.md` (`pnpm arch:graph`).
- **Bằng chứng `git grep` trước khi xóa (X2, trên `897c90ad2`):** `0` caller ngoài định nghĩa, module wiring, test riêng và tài liệu lịch sử `docs/workspace/items/*` cho toàn bộ 7 ký hiệu (`adoptPlanQuotePrice`, `adoptQuotePrice`, `registerInternalSoftware`, `internal-software-registration`, `InternalSoftwareRegistration`, `PlanQuotePriceService`, `canAdoptQuotePrice`).
- **Kiểm tra trên máy:**
  - Sau X1 (`dc9679921`): `prettier`, `eslint`, `tsc --noEmit`, 8 suite OpenAPI/HTTP (`department-software-proposals`, `openapi-presentation`, `openapi-request-rules`, `openapi-response-examples`, `openapi-dialect`, `openapi-input-enums`, `openapi-runtime-responses`, `api-inventory`) — **8/8 suites, 106/106 tests**.
  - Sau X2 (`e853b3ec5`): `pnpm rules:check` (`0 errors`), `pnpm rules:format`, `pnpm format:check`, `eslint` trên các tệp sửa, `pnpm typecheck`, `pnpm arch:check` (`3834 modules, 20578 dependencies`, `0 violations`), `pnpm arch:docs:check`, `pnpm jest src/modules/catalog src/modules/licensing/department-tools` (**122/122 suites, 1267/1267 tests**), `pnpm test:gates` (**19/19 suites, 375/375 tests**), `node --test scripts/verify/capability-graph.test.mjs` (**28/28 tests**).
- **Đột biến trên máy (trên `e853b3ec5`, đã hoàn tác sạch bằng `git checkout --`, không dùng `git stash`):**
  - `MUT-X1a` (đổi `required: false` → `required: true` tại `src/modules/licensing/department-tools/department-software-proposals.controller.ts`): `test/http/licensing/department-software-proposals.http-spec.ts` fail 1/44 (`X1-d`: `Expected: false, Received: true`).
  - `MUT-X1b` (parse `parseAcceptanceBody(rawBody)` trước nhánh `NEW_APPLICATION` tại `src/modules/licensing/department-tools/department-software-proposal.service.ts`): `test/http/licensing/department-software-proposals.http-spec.ts` fail 2/44 (`X1-a` & `X1-b`: `expected 200 "OK", got 422 "Unprocessable Entity"`).
- **CI & Nightly trên SHA `e853b3ec578e4457b2c2a6c9cbb11f5f473eb4e9`:**
  - Backend CI: [50183904347](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50183904347) — xanh **8/8 jobs** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1..3)`).
  - Backend nightly: [50183911232](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50183911232) — xanh **6/6 jobs** (`integration (1..3)`, `integration-inband`, `mutation`, `flows`).

---

## Rebase sau A-cat (18/12)

- **`origin/dev` base:** `3263bdb5aea246b3dc965af7c7d76cdf5534414e` (`3263bdb5a` = PR #259 đăng ký `merged-migrations.txt` ngay sau A-cat squash merge `9ee0ed600`, PR #258).
- **SHA trước rebase (`origin/feat/d3-a-req`):** `c93041c45fa012272126b3101b6f79115ff7d131` (`c93041c45`).
- **SHA code sau rebase (+ sinh lại tệp sinh & fix fixture R3):** `4e8c2ddb437aa464b947692656f9bc588c19f8e2` (`4e8c2ddb4`), gồm 10 commit rebased + `7e6b520f3` (sinh lại `openapi.json` và `docs/generated/module-graph.md`) + `4e8c2ddb4` (bổ sung `tier: 'Team'` cho plan `K2` trong fixture `department-software-new-application.integration-spec.ts` do luật R3 từ A-cat).
- **Thứ tự migration:** `20261231005800_catalog_drop_data_loss` (M1) → `20261231005900_catalog_plan_tier` (M2) → `20261231010000_licensing_proposal_new_application` (M3) → `20261231010100_requests_drop_new_software` (M4). Không xung đột `migration.sql`, không đổi tên hay sửa nội dung M3/M4.

### Danh sách tệp xung đột & cách giải

| Commit            | Tệp xung đột                                                   | Loại          | Cách giải & lý do                                                                                                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R12 (`b579fe1fb`) | `src/modules/requests/assessment/proposal.service.ts`          | modify/delete | **Xóa (`git rm`)**: A-cat (`9ee0ed600`) chỉ gỡ lời gọi GH-2 (`this.limits.settings()` / `requireForOne`) theo R1; A-req gỡ trọn luồng `accessRequestPropose` theo R12 (thay bằng `NEW_APPLICATION` R2 vốn không có GH-2), không có logic cần chuyển sang chỗ khác. |
| R12 (`b579fe1fb`) | `src/modules/requests/proposal-review/proposals.controller.ts` | modify/delete | **Xóa (`git rm`)**: A-cat chỉ gỡ mô tả và example `ACCESS_REQUEST.OPEN_LIMIT_REACHED` khỏi endpoint đã bị R12 gỡ hoàn toàn.                                                                                                                                        |
| R12 (`b579fe1fb`) | `test/support/openapi-example-route-codes-requests.ts`         | content       | **Gỡ mục `accessRequestPropose`**: A-cat chỉ gỡ `ACCESS_REQUEST.OPEN_LIMIT_REACHED` trong `accessRequestPropose['422']`; R12 gỡ toàn bộ route `accessRequestPropose`.                                                                                              |
| R12 (`b579fe1fb`) | `test/integration/requests/request-limits.integration-spec.ts` | content       | **Giữ bản `HEAD` (A-cat)**: A-cat bỏ hẳn khối `describe` GH-2 theo R1 và thay bằng test `VD-1`; A-req trước đó chỉ chỉnh test GH-2 `QĐ-104b` để không gọi `h.propose(...)`.                                                                                        |
| R12 (`b579fe1fb`) | `openapi.json`                                                 | content       | **Sinh lại bằng `pnpm openapi:export`** (commit `7e6b520f3`): xác minh so với `origin/dev` chỉ gỡ 9 path (10 operation R12) và cập nhật 2 path R2/X1 (`department-software-proposals`), không drift route ngoài A-req.                                             |
| R12 (`b579fe1fb`) | `docs/generated/module-graph.md`                               | content       | **Sinh lại bằng `pnpm arch:graph`** (commit `7e6b520f3`).                                                                                                                                                                                                          |
| X2 (`e853b3ec5`)  | `src/modules/catalog/plan/plan-quote-price.service.spec.ts`    | modify/delete | **Xóa (`git rm`)**: A-cat chỉ bỏ trường fixture `dataLossOnRemoval: false` theo R4; X2 gỡ trọn `PlanQuotePriceService` và spec đi kèm do case B đã gỡ ở R12.                                                                                                       |

### Lệnh đã chạy & kết quả

- **Sinh tệp & kiểm nhanh trên máy:**
  - `pnpm prisma generate`, `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes` (`507 operations`) — **PASS**.
  - `pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check` (`567 files, 4248 links, 0 errors`), `pnpm arch:docs:check`, `pnpm test:gates` (`19/19 suites, 376/376 tests`) — **PASS**.
  - Test HTTP cho tệp xung đột OpenAPI: `pnpm jest --config ./test/config/jest.http.cjs test/http/platform/openapi-response-examples.http-spec.ts test/http/platform/openapi-presentation.http-spec.ts test/http/requests/new-software-retired.http-spec.ts` (`3/3 suites, 35/35 tests`) — **PASS**.
  - `prettier --check` & `eslint` cho các tệp sửa (`department-software-new-application.integration-spec.ts`, `openapi-example-route-codes-requests.ts`, `request-limits.integration-spec.ts`, `openapi.json`, `docs/generated/module-graph.md`) — **PASS**.
- **CI & Nightly trên SHA `4e8c2ddb437aa464b947692656f9bc588c19f8e2`:**
  - Backend CI: [50236613807](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50236613807) — xanh **8/8 jobs** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1..3)`).
  - Backend nightly: [50236619757](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50236619757) — xanh **6/6 jobs** (`integration-inband`, `flows`, `mutation`, `integration (1..3)`).
  - _(Lần chạy đầu trên `7e6b520f3`: CI [50233043005](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50233043005) / nightly [50233046312](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50233046312) fail 1/240 suite ở `department-software-new-application.integration-spec.ts:140` do thiếu `tier` cho plan `K2` sau R3; đã sửa ở `4e8c2ddb4` và chạy lại xanh hoàn toàn)._
- **GAP mới:** Không phát sinh GAP mới thuộc các nhóm (a)–(d) (`GAP-1`, `GAP-2` giữ nguyên ở bảng dưới).

---

## Bảng GAP

| Mã    | Task | Tệp                                                                         | Việc thấy                                                                                                                                                             | Đề xuất                                                                                                            |
| ----- | ---- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| GAP-1 | R2   | `department-software.http-errors.ts`                                        | SPEC §3 R2.3 & §5 VD-7 ghi mã lỗi `DEPARTMENT_SOFTWARE.PROPOSAL_OPEN (mã có sẵn)`, trong khi mã thật có sẵn trong repo là `DEPARTMENT_SOFTWARE.PROPOSAL_ALREADY_OPEN` | Giữ nguyên mã có sẵn `DEPARTMENT_SOFTWARE.PROPOSAL_ALREADY_OPEN` để giữ tương thích test/OpenAPI `CATALOG` hiện có |
| GAP-2 | R12  | `prisma/migrations/20261231010100_requests_drop_new_software/migration.sql` | Migration M4 không ghi `BEGIN;`/`COMMIT;` tường minh để chạy trọn trong giao dịch mặc định của `prisma migrate deploy` và báo nguyên vẹn lỗi `P0001`                  | Đã chốt `D18-B` — giữ nguyên M4, không chỉnh sửa lại migration                                                     |
