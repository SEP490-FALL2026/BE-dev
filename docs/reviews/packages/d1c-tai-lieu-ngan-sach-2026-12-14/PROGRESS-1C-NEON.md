# PROGRESS — Đợt 1c làn Neon (`SPEC 1.5`, `PLAN 1.6`)

## N1 — `feat/d1c-n1-migration`

- **Nhánh:** `feat/d1c-n1-migration` (từ `origin/dev` có `20261231005400_personnel_system_marks_left` và `SPEC 1.5`)
- **SHA code cuối (40 ký tự):** `5079c733049453560684610e547dad731341a652`
- **CI (`ci.yml`):** [49719548708](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49719548708) — **xanh 8/8 job** (`select`, `quality` gồm DB-16 `prisma migrate diff` & `Verify OpenAPI export`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)`).
- **CI trước đó (đã sửa):** [49711144229](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49711144229) trên `4f666ea146dff369dca5e631d2a441b8c2f0ac51` — xanh 6/8, đỏ 2 ca test (`insertProposal('RETURNED')` thiếu cột trả về ở `C-26c` và `TRUNCATE` ở `budget-adjustment-table.integration-spec.ts` do FK mới `budget_attachments.adjustment_request_id`, đã được Owner & điều phối duyệt sửa ở commit `5079c7330`).
- **Nightly:** không yêu cầu cho N1 (theo `PROMPT-1C-NEON.md`, chạy cuối nhánh N2).

### Tiến độ từng task

| Task                                                                                                                                                                     | Commit                   | Lệnh đã chạy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Kết quả                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **T-N1** — Migration `…5500` + `…5600`, Prisma, kiểu đích (5 giá trị), `BudgetAttachmentRecord` (`cycleId`, `adjustmentRequestId`), `C-26a/b/c`, sinh lại `openapi.json` | `4f666ea14`, `5079c7330` | Máy: `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, `pnpm typecheck`, `eslint` + `prettier --check` các tệp chạm, `pnpm exec jest src/modules/budgets/attachment/` (3/3 suites, 27/27 tests), `pnpm arch:check`, `pnpm rules:check` (567 files, 0 errors), `pnpm test:gates` (19/19 suites, 375/375 tests); `prisma-migration-reviewer` (0 blocker, đã chỉnh 1 nit nhánh `ADJUSTMENT_REQUEST`). CI: `gh workflow run ci.yml --ref feat/d1c-n1-migration` | **Xanh** (máy PASS, CI [49719548708](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49719548708) xanh 8/8) |

### Bảng MUT (N1)

| MUT | Phạm vi                          | Môi trường | Link / Kết quả |
| --- | -------------------------------- | ---------- | -------------- |
| —   | T-N1 không có `MUT-n` (PLAN 1.6) | —          | —              |

### Bảng `GAP-n`

| GAP | Mục      | Tệp | Việc thấy | Đề xuất |
| --- | -------- | --- | --------- | ------- |
| —   | Không có | —   | —         | —       |

**Trạng thái:** Xong N1 (đã merge vào `origin/dev`, có `20261231005600_budgets_form_documents`).

---

## N2 — `feat/d1c-n2-kho-ask`

- **Nhánh:** `feat/d1c-n2-kho-ask` (từ `origin/dev` `c7c48d0b6` có `20261231005600_budgets_form_documents`)
- **SHA code cuối (40 ký tự):** `f5d2bbe6ae374263422c8ead0a7535a02ab30672`
- **CI mốc 1 (T-N2a, `4f8c3525d424d15dcb46cc8b13d4a2a688d7c629`):** [49740348456](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49740348456) — **xanh 8/8 job** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)`).
- **CI cuối (`ci.yml` trên `f5d2bbe6ae374263422c8ead0a7535a02ab30672`):** [49753251388](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49753251388) — **xanh 8/8 job** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)`).
- **Nightly cuối (`nightly.yml -f ref=feat/d1c-n2-kho-ask` trên `f5d2bbe6ae374263422c8ead0a7535a02ab30672`):** [49753257618](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49753257618) — **xanh 6/6 job** (`integration-inband`, `flows`, `mutation`, `integration (1/2/3)`).
- **CI trước đó (đã sửa):** [49747768150](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49747768150) trên `faf8140560c653ae568db9ba600dc14f1c2192c8` — đỏ 2 chỗ (`prettier` ở `docs/rules/database-business.md` và đường dẫn `/link` → `/links` ở test `C-25`, đã sửa ở commit `f5d2bbe6a`).

### Tiến độ từng task (N2)

| Task                                                                                                                                                                                                                                                                  | Commit                   | Lệnh đã chạy                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Kết quả                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T-N2a** — Khóa sửa dự phòng kho khi có phiên bản chờ duyệt (`BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW`, `VersionRepo.yearsWithVersionInReview`, `CycleReserveService`, `cycle.policy.ts` D15-27, `C-44`..`C-46b`, `C-60`, `openapi.json`)                              | `4f8c3525d`              | Máy: `pnpm openapi:export`, `pnpm typecheck`, `eslint` + `prettier --check` các tệp chạm, `pnpm exec jest src/modules/budgets/cycle/ src/modules/budgets/budget/` (unit PASS), `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19/19 suites, 375/375 tests). CI mốc 1: `gh workflow run ci.yml --ref feat/d1c-n2-kho-ask`                                                                                                                                              | **Xanh** (máy PASS, CI mốc 1 [49740348456](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49740348456) xanh 8/8)                                                                                               |
| **T-N2b** — Đề nghị _Chuyển_ `ASK` kèm BM-10 (`POST /budget-adjustment-requests/attachments`, `AskFormService` đọc tệp ngoài giao dịch, `AdjustmentRequestAttachmentBinder` tier `11b`, quyền tải `C-25`, `C-21`..`C-25`, seed, OpenAPI 508 ops + manifest + `LD-81`) | `faf814056`, `f5d2bbe6a` | Máy: `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, `pnpm typecheck`, `eslint` + `prettier --check` các tệp chạm, `pnpm exec jest` toàn bộ unit suite (106/106 suites, 911/911 tests), `pnpm arch:check` (0 lỗi), `pnpm rules:check` (567 files, 0 errors), `pnpm test:gates` (19/19 suites, 375/375 tests). CI & Nightly: `gh workflow run ci.yml --ref feat/d1c-n2-kho-ask`, `gh workflow run nightly.yml --ref feat/d1c-n2-kho-ask -f ref=feat/d1c-n2-kho-ask` | **Xanh** (máy PASS, CI [49753251388](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49753251388) xanh 8/8, Nightly [49753257618](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49753257618) xanh 6/6) |

### Bảng MUT (N2 — chạy từ SHA xanh cuối `f5d2bbe6ae374263422c8ead0a7535a02ab30672`)

| MUT        | Đột biến 1 dòng (tệp)                                                                                               | Test đích (SPEC §7)       | Môi trường | Link CI & Kết quả                                                                                                                                                                                                         | Nhánh tạm                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **MUT-8**  | `src/modules/budgets/proposal/ask-form.service.ts:39` — bỏ so `amountMinor` (`this.forms.read(form, null)`)         | `C-22` (`TOTAL_MISMATCH`) | CI         | [49760033038](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49760033038) — **Đỏ đúng C-22** (`budget-adjustment-request-ask-form.integration-spec.ts:126`: expected 422, got 201)                                | `mut/d1c-MUT-8` (đã xóa)  |
| **MUT-9**  | `src/modules/budgets/attachment/budget-attachment-link.service.ts:101` — cho `SPENDING_APPROVER` qua kiểm tra quyền | `C-25`                    | CI         | [49760198279](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49760198279) — **Đỏ đúng C-25** (`budget-adjustment-request-ask-form.integration-spec.ts:154`: expected 404, got 200)                                | `mut/d1c-MUT-9` (đã xóa)  |
| **MUT-14** | `src/modules/budgets/budget/version.repo.ts:181` — bỏ `'SENT'` khỏi `yearsWithVersionInReview`                      | `C-44`                    | CI         | [49760076173](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49760076173) — **Đỏ đúng C-44** (`budget-cycle-reserve-review-lock.integration-spec.ts:51`: expected 409, got 200)                                   | `mut/d1c-MUT-14` (đã xóa) |
| **MUT-19** | `src/modules/budgets/budget/version.repo.ts:181` — thêm `'APPROVED'` vào `yearsWithVersionInReview`                 | `C-46b`                   | CI         | [49760096752](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49760096752) — **Đỏ đúng C-46b** (`budget-cycle-reserve-review-lock.integration-spec.ts:84`: `reserveEditable` Expected `true`, Received `false`)    | `mut/d1c-MUT-19` (đã xóa) |
| **MUT-22** | `src/modules/budgets/cycle/cycle.policy.ts:209-210` — đổi thứ tự `allDepartmentsApproved` lên trước `inReview`      | `C-60`                    | CI         | [49760115975](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49760115975) — **Đỏ đúng C-60** (`budget-cycle-reserve-review-lock.integration-spec.ts:104`: Expected `RESERVE_LOCKED_BY_REVIEW`, Received `LOCKED`) | `mut/d1c-MUT-22` (đã xóa) |

### Bảng `GAP-n` (N2)

| GAP | Mục      | Tệp | Việc thấy | Đề xuất |
| --- | -------- | --- | --------- | ------- |
| —   | Không có | —   | —         | —       |

**Trạng thái:** Xong N2 (`T-N2a` + `T-N2b`, CI 8/8 xanh, Nightly 6/6 xanh, 5/5 MUT CI đỏ đúng test và đã xóa nhánh tạm), dừng chờ điều phối review và merge (chưa mở PR, chưa merge).
