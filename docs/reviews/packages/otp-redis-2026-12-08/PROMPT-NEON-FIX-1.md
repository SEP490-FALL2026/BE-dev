# PROMPT cho Neon — FIX-1 sau review `feat/otp-redis` (08/12/2026)

Đọc `docs/reviews/packages/otp-redis-2026-12-08/REVIEW-CODE.md` (nhánh `docs/otp-redis-2026-12-08`). Hai phần độc lập, làm A trước.
**Dùng worktree riêng** (ví dụ `git worktree add ../neon-otp-fix <nhánh>`), **không** làm trong `D:/FPT/FALL2026/Code/coord-1204`.

## Phần A — PR riêng `fix/unzipper-audit` (từ `origin/dev`)

Vấn đề: CI job `quality` đỏ ở `pnpm audit --prod --audit-level high`: `unzipper` 0.10.14 (Zip Slip, `GHSA-2756-j7rr-9464`) đi vào qua
`exceljs` 4.4.0. Mọi PR vào `dev` đều đỏ vì advisory này.

1. `git fetch origin && git switch -c fix/unzipper-audit origin/dev`.
2. Kiểm `exceljs` có bản mới hơn 4.4.0 dùng `unzipper` ≥ 0.12.4 không (`pnpm view exceljs versions`, `pnpm view exceljs@<bản> dependencies`).
   Có ⟹ nâng `exceljs`. Không ⟹ thêm vào `overrides` của `pnpm-workspace.yaml` (cùng chỗ đã có `"exceljs>uuid": 11.1.1`) dòng
   `"exceljs>unzipper": 0.12.5`, `pnpm install`, commit lockfile.
3. Kiểm nhanh: `pnpm audit --prod --audit-level high` sạch; `pnpm typecheck`; `pnpm jest` các spec dùng `exceljs`:
   `src/modules/data-import/employee-import/preview/*.spec.ts`, `src/modules/policies/import-template/*.spec.ts`,
   `src/cli/seed/steps/file-builders.spec.ts`.
4. Push, `gh workflow run ci.yml --ref fix/unzipper-audit`, ghi link + kết quả. Không mở PR, không merge.

## Phần B — 3 điểm nhỏ trên `feat/otp-redis`

| Mã | Sửa |
| --- | --- |
| N-1 | `tsconfig.build.json`: thêm `"**/*.contract.ts"` vào `exclude`; kiểm `pnpm build` không còn `dist/infrastructure/confirmation-code/confirmation-code-store.contract.js` |
| N-2 | `src/infrastructure/confirmation-code/confirmation-code-store.module.ts`: khi cấu hình đầy đủ (graph API/worker) dùng `redisSettingsFrom(config)` có sẵn; chỉ graph seed (cấu hình cài đặt không kiểm biến Redis) mới đọc biến thô — tách thành hàm riêng có comment nói rõ vì sao, giữ đúng mặc định hiện tại (`6379`, `slm`). Không đổi hành vi; test `seed-check-runtime` và spec module phải vẫn xanh |
| N-3 | `src/modules/identity-access/public/confirmation-challenges.api.ts`: thêm doc comment cho `issue` (ném `RATE_LIMITED`, `NO_LOGIN_EMAIL`; 503 khi kho mã không truy cập được), `verify` (OK dùng mã trong transaction, `WRONG` được **trả về** để người gọi commit lần sai rồi ném `refusalOf`), `settle` (gọi trong `finally` sau `runner.run`, `committed` chỉ true khi transaction thành công), `wasUsed` |

Kiểm nhanh (`be-quick-check`), commit `fix(otp-redis): …`, push `feat/otp-redis`, `gh workflow run ci.yml --ref feat/otp-redis`.

## LUẬT CỨNG

1. Không đổi hành vi nghiệp vụ; N-2 là refactor thuần.
2. Không nới test/gate/ngưỡng; không tắt `pnpm audit` hay hạ `--audit-level`.
3. Không đọc/in/commit secret. Commit bằng identity của bạn, không dòng attribution AI.
4. Push chỉ `fix/unzipper-audit` và `feat/otp-redis`; không PR, không push/merge `dev`/`main`.
5. Không chạy full suite trên máy; full test chạy trên CI GitHub. Báo cáo: commit, lệnh đã chạy, link CI + kết quả từng job.
