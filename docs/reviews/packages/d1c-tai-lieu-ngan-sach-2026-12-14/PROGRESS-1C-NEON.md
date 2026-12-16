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

**Trạng thái:** Xong N1, đã dừng chờ điều phối review và merge (chưa mở PR, chưa làm N2).
