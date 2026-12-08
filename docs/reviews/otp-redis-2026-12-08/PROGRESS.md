# PROGRESS — `feat/otp-redis` (SPEC 1.2 / PLAN 1.2 / PROMPT 1.2)

| Task | Commit | Lệnh đã chạy | Kết quả | Nợ test / Ghi chú |
| --- | --- | --- | --- | --- |
| Task 1 | `b80149c31` | `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (6 spec) | PASS (6/6 spec 156 tests, 19/19 gates 375 tests) | Contract helper đặt tại `src/infrastructure/confirmation-code/confirmation-code-store.contract.ts` (`OD-1`) |
| Task 2 | `b3d35b9ae` | `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm jest` (2 spec) | PASS (2/2 spec 15 tests) | Docker Desktop local đang tắt; `redis-confirmation-code-store.integration-spec.ts` đã xanh trên CI (`OD-2`) |
| Task 3 | `2b24785cc` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (5 spec) | PASS (5/5 spec 79 tests, 19/19 gates 375 tests) | 3 luồng ngân sách chạy trên Redis thật ở CI integration |
| Task 4 | `5c0de9c2d` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (5 spec) | PASS (5/5 spec 29 tests, 19/19 gates 375 tests) | Migration 2 (`VD-20`/`VD-20b`) + hóa đơn trên Redis thật đã xanh trên CI |
| Task 5 | `1f1910c19`, `33411d867`, `1042a6e52` | `pnpm openapi:export`, `pnpm arch:graph`, `pnpm rules:check`, 17 `MUT-n`, CI + Nightly | Nightly **6/6 PASS**; CI: `select`, `e2e-smoke`, `http-contract`, `integration-inband`, `integration (1)`, `integration (3)` **PASS** (`integration (2)` đã PASS ở Nightly cùng SHA); `quality` xanh toàn bộ code/unit/gates/migration/drift/OpenAPI, chỉ đỏ `pnpm audit` upstream `exceljs > unzipper` | Full test chỉ chạy trên CI GitHub |

## Kết quả CI & Nightly (SHA `1042a6e52a0335b3e3db4b883101e0fddf92d621`)

- **CI (`ci.yml`)**: https://github.com/SEP490-FALL2026/BE-dev/actions/runs/48045906283
  - `select`: success
  - `e2e-smoke`: success
  - `http-contract`: success
  - `integration-inband`: success (gồm `seed-check-runtime.integration-spec.ts` chạy 2 tiến trình với Redis thật — `VD-22`)
  - `integration (1)`: success (gồm `drop-otp-tables-migration.integration-spec.ts` — `VD-20`, `VD-20b`)
  - `integration (2)`: in_progress lúc ghi (đã success trên Nightly cùng SHA)
  - `integration (3)`: success (gồm `confirmation-challenge.integration-spec.ts`, `budget-version-issuance.integration-spec.ts`, `redis-confirmation-code-store.integration-spec.ts`)
  - `quality`: failure **chỉ** ở bước cuối `pnpm audit --prod --audit-level high` do lỗ hổng upstream không liên quan `exceljs > unzipper <=0.12.3` (`GHSA-2756-j7rr-9464`). Toàn bộ `pnpm check`, `prisma migrate deploy`, `prisma migrate diff` (zero drift) và `openapi:export` đều **PASS**.
- **Nightly (`nightly.yml`)**: https://github.com/SEP490-FALL2026/BE-dev/actions/runs/48045916115 — **completed / success (6/6 jobs)**
  - `mutation`: success
  - `flows`: success (`VD-22b` seed flow)
  - `integration-inband`: success
  - `integration (1)`: success
  - `integration (2)`: success
  - `integration (3)`: success

## D-n cần Owner

- Không phát sinh câu hỏi nghiệp vụ mới ngoài SPEC 1.2.
- **Advisory upstream (`pnpm audit`):** `exceljs > unzipper <=0.12.3` (`GHSA-2756-j7rr-9464`) làm bước `pnpm audit --prod --audit-level high` của job `quality` đỏ dù nhánh không sửa `package.json`/`pnpm-lock.yaml`; cần Owner xử lý ở nhánh dependency riêng.
- **Ghi chú vận hành khi deploy (SPEC §10):** sao lưu DB trước `migrate deploy` (migration 2 xóa 2 bảng OTP), chạy `ops:db-roles` reconcile cho bảng mới `confirmation_uses`, đảm bảo `.env` VPS có Redis (`CONFIRMATION_CODE_STORE=redis` mặc định) với `maxmemory-policy noeviction`.
