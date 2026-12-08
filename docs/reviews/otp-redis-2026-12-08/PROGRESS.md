# PROGRESS — `feat/otp-redis` (SPEC 1.2 / PLAN 1.2 / PROMPT 1.2)

| Task | Commit | Lệnh đã chạy | Kết quả | Nợ test / Ghi chú |
| --- | --- | --- | --- | --- |
| Task 1 | `b80149c31` | `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (6 spec) | PASS (6/6 spec 156 tests, 19/19 gates 375 tests) | Contract helper đặt tại `src/infrastructure/confirmation-code/confirmation-code-store.contract.ts` (`OD-1`) |
| Task 2 | `b3d35b9ae` | `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm jest` (2 spec) | PASS (2/2 spec 15 tests) | Docker Desktop local đang tắt; `redis-confirmation-code-store.integration-spec.ts` chạy trên CI (`OD-2`) |
| Task 3 | `2b24785cc` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (5 spec) | PASS (5/5 spec 79 tests, 19/19 gates 375 tests) | Full integration + seed chạy trên CI |
| Task 4 | `5c0de9c2d` | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `pnpm exec eslint <files>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest` (5 spec) | PASS (5/5 spec 29 tests, 19/19 gates 375 tests) | Migration 2 (`VD-20`/`VD-20b`) + Redis invoice integration chạy trên CI |
| Task 5 | pending | `pnpm openapi:export`, `pnpm rules:check`, 17 `MUT-n`, push + CI + nightly | Đang đẩy nhánh & chạy CI | Full test chỉ chạy trên CI GitHub |

## D-n cần Owner

- Không phát sinh câu hỏi nghiệp vụ mới ngoài SPEC 1.2.
- Ghi chú vận hành (SPEC §10): sao lưu DB trước `migrate deploy`, chạy `ops:db-roles` reconcile cho bảng mới `confirmation_uses`, đảm bảo `.env` VPS có Redis (`CONFIRMATION_CODE_STORE=redis` mặc định).
