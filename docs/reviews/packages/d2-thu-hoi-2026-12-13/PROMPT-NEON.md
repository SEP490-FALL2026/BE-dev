# PROMPT cho Neon — Đợt 2 `feat/d2-thu-hoi` (SPEC 0.3, PLAN 0.3)

Bạn code Đợt 2 cho BE SaaS-Sentry: mọi tác vụ thu hồi có hạn và được nhắc khi quá hạn, hai ngày "ân hạn" / "hạn thu hồi" tách bạch, route ứng viên kế nhiệm,
job tự chuyển hồ sơ sang _đã nghỉ việc_, việc thu máy `PC` khi điều chuyển.

**Chỉ bắt đầu khi** Owner ghi trong tin nhắn giao việc "Đợt 1 đã merge dev" **và** sau `git fetch origin`, lệnh `git grep -n "carriedOverRowsOf" origin/dev -- src`
có kết quả. Thiếu một trong hai ⟹ không làm gì, ghi `"D:/FPT/FALL2026/NOTE MD/logs.txt"` dòng `<dd/mm hh:mm> feat/d2-thu-hoi CHƯA-BẮT-ĐẦU <lý do>` rồi dừng.

## Đọc trước

1. SPEC 0.3 + PLAN 0.3: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d2-thu-hoi-2026-12-13/` (đọc trên đĩa, không sửa `coord-1204`).
2. SPEC Đợt 1 **1.5** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8 (lệnh kiểm mỗi task, test không chạy trên máy, MUT máy/CI —
   nhánh tạm `mut/d2-<MUT>`). SPEC Đợt 2 §8 (mục bỏ, dừng phiên, CI đỏ) thắng.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md` (tầng module: `licensing` không import `optimization`).

## Nhánh

`git fetch origin && git switch -c feat/d2-thu-hoi origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự T1 → T9.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (mỗi task); T2, T7, T8 migration: `.claude/skills/create-migration/SKILL.md` — SPEC thắng skill
(SQL tay, không `db:migrate:dev`), agent `prisma-migration-reviewer` được gọi; lệnh kiểm SPEC Đợt 1 §8 thắng `be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Làm đúng SPEC 0.3; điều SPEC chưa nói ⟹ mục bỏ, `D-n`, làm tiếp; **không** tự chọn phương án. Không đổi hành vi nghiệp vụ ngoài SPEC.
2. Gộp/tách service: liệt kê mọi kiểm của code cũ (guard, đọc lại sau khóa, mã lỗi) trong thân commit và giữ đủ.
3. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng; test lỗi kiểm mã lỗi, không chỉ HTTP status; unit spec cạnh tệp được test.
4. 4 migration đúng tên SPEC (`20261231005000`, `…5100`, `…5200`, `…5300`); không sửa migration có sẵn, không sửa `merged-migrations.txt`; không `down`.
5. Không nới test/gate/manifest để xanh. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy.
6. Mốc CI 1 sau T4; cuối T9: `gh workflow run ci.yml --ref feat/d2-thu-hoi` và `gh workflow run nightly.yml --ref feat/d2-thu-hoi -f ref=$(git rev-parse HEAD)` (push trước).
7. Push chỉ `feat/d2-thu-hoi` và nhánh tạm `mut/d2-*` (xóa sau khi ghi). Không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI.
8. Không dùng agent con, không chạy song song. Không `git stash` qua worktree.

## Báo cáo

`docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS.md` trên nhánh: mỗi task một dòng (commit, lệnh, kết quả), bảng 16 `MUT-n` (máy/CI), bảng `D-n`, link CI +
nightly. Một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d2-thu-hoi <SHA 7> <CI xanh|đỏ> <số D-n>`.
