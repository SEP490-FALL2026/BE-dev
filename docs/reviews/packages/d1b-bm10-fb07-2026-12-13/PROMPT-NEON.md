# PROMPT cho Neon — Đợt 1b `feat/d1b-bm10-fb07` (SPEC 1.0, PLAN 1.0)

Bạn code Đợt 1b cho BE SaaS-Sentry: đọc tệp BM-10 khi trưởng phòng nộp đề nghị ngân sách, và sàn đệm khi Finance gửi/ký ban hành phiên bản ngân sách.

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "Đợt 1 đã merge dev".** Không có câu đó ⟹ không làm gì, ghi một dòng `logs.txt` rồi dừng.

## Đọc trước

1. SPEC 1.0 + PLAN 1.0: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1b-bm10-fb07-2026-12-13/` (đọc trên đĩa, không sửa `coord-1204`).
2. SPEC Đợt 1 1.3 `…/packages/d1-so-lieu-2026-12-12/SPEC.md` §8 (lệnh, MUT máy/CI) và §9 (mục bỏ, dừng phiên, CI đỏ) — áp nguyên.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md` (tầng module).

## Nhánh

`git fetch origin && git switch -c feat/d1b-bm10-fb07 origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự U1 → U7.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (mỗi task); U4 migration: `.claude/skills/create-migration/SKILL.md` — SPEC thắng skill (SQL tay,
không `db:migrate:dev`), agent `prisma-migration-reviewer` được gọi; lệnh kiểm SPEC Đợt 1 §8 thắng `be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Làm đúng SPEC 1.0; điều SPEC chưa nói ⟹ mục bỏ, `D-n`, làm tiếp; **không** tự chọn phương án.
2. `budgets` không import `data-import` (`pnpm arch:check` phải xanh); hạ tầng chung ở `src/infrastructure/spreadsheet/`.
3. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng; test import nhân sự hiện có giữ kỳ vọng.
4. Một migration `20261231004000_budgets_proposal_form_lines`; không sửa migration có sẵn, không sửa `merged-migrations.txt`.
5. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy.
6. Mốc CI 1 sau U5; cuối U7: `gh workflow run ci.yml --ref feat/d1b-bm10-fb07` và `gh workflow run nightly.yml --ref feat/d1b-bm10-fb07 -f ref=$(git rev-parse HEAD)` (push trước).
7. Push chỉ `feat/d1b-bm10-fb07` và nhánh tạm `mut/d1b-*` (xóa sau khi ghi). Không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI.

## Báo cáo

`docs/reviews/packages/d1b-bm10-fb07-2026-12-13/PROGRESS.md` trên nhánh: mỗi task một dòng, bảng 8 `MUT-n`, bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d1b-bm10-fb07 <SHA 7> <CI xanh|đỏ> <số D-n>`.
