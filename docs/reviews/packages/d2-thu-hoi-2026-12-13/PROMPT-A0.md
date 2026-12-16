# PROMPT A0 cho Neon — đổi tên `transfer-grace/` ⟹ `transfer-effect/` (`chore/d2a0-rename-transfer-effect`, SPEC 0.10 §3.1)

Bạn làm một PR nhỏ **chỉ đổi tên** để nhánh A của Đợt 2 đọc đúng nghĩa ("ân hạn" bị bỏ). Không đổi hành vi, không sửa chú thích, không sửa test ngoài đường import.

**Điều kiện bắt đầu:** sau `git fetch origin`, cả hai lệnh có kết quả:
`git show origin/dev:docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md | head -1` chứa `SPEC 0.10`, và
`git ls-tree origin/dev prisma/migrations/20261231004000_budgets_proposal_form_lines` (Đợt 1b đã merge). Thiếu ⟹ không tạo nhánh, thêm một dòng cuối vào
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> chore/d2a0-rename-transfer-effect CHƯA-BẮT-ĐẦU <lý do>`, rồi dừng.

## Đọc trước

SPEC 0.10 §3.1 và PLAN 0.10 task T-A0 trong `docs/reviews/packages/d2-thu-hoi-2026-12-13/` (trên `origin/dev`). Repo BE: `AGENTS.md`, `docs/rules/module-structure.md`.

## Việc

1. `git switch -c chore/d2a0-rename-transfer-effect origin/dev` trong checkout BE của bạn (không dùng `D:/FPT/FALL2026/Code/coord-1204`, `coord-d2`).
2. `git mv` theo bảng SPEC §3.1; đổi tên lớp / hàm / kiểu đúng bảng (`TransferEffectiveService.takeEffect`, `TransferEffectRepo`, `TransferEffectSweeper`, `EffectiveTransferFacts`);
   sửa mọi import (`git grep -l "transfer-grace/" src test`). Tên tệp test integration giữ nguyên.
3. Kiểm: `pnpm typecheck`, `pnpm lint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm exec jest src/modules/personnel` (unit), `pnpm arch:graph`, `pnpm arch:routes`
   (sinh lại `docs/generated/*`). `pnpm openapi:export` phải **không** đổi `openapi.json` (đổi ⟹ dừng: bạn đã đổi hành vi).
4. Commit một lần: `refactor(personnel): rename transfer-grace to transfer-effect (no behaviour change)`. Push nhánh, `gh workflow run ci.yml --ref chore/d2a0-rename-transfer-effect`.

## LUẬT CỨNG

1. Không đổi hành vi, không sửa chuỗi API / mô tả OpenAPI / mã lỗi / mã audit / mã thông báo, không sửa chú thích.
2. Chỉ sửa tệp do đổi tên kéo theo (tệp bị đổi tên, tệp import đường cũ, `personnel.module.ts`, `personnel/README.md` đường dẫn, gate/spec liệt kê tên lớp, tệp sinh). Cần sửa tệp khác ⟹ dừng.
3. Không chạy `test:integration`, `test:http`, `test:e2e`, Docker, seed trên máy. Không nới test / gate.
4. Push chỉ nhánh này. Không mở PR, không merge. Không `git stash`. Commit không attribution AI.

## Báo cáo

Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> chore/d2a0-rename-transfer-effect <SHA 7> <CI xanh|đỏ> openapi-không-đổi`.
