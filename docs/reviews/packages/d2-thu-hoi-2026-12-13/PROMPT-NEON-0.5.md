> **Cũ (0.5) — KHÔNG dùng.** Prompt mới: `PROMPT-A.md`, `PROMPT-B.md` (viết sau khi SPEC 0.7 được duyệt).

# PROMPT cho Neon — Đợt 2 `feat/d2-thu-hoi` (SPEC 0.5, PLAN 0.5)

Bạn code Đợt 2 cho BE SaaS-Sentry: mọi tác vụ thu hồi có hạn và được nhắc khi quá hạn, hai ngày "ân hạn" / "hạn thu hồi" tách bạch, route ứng viên kế nhiệm,
job tự chuyển hồ sơ sang _đã nghỉ việc_, việc thu máy `PC` khi điều chuyển, báo cáo SLA thêm đơn vị tác vụ.

**Điều kiện bắt đầu:** tin nhắn giao việc của Owner có câu "Đợt 1 đã merge dev" **và** sau `git fetch origin`, `git grep -n "carriedOverRowsOf" origin/dev -- src` có kết quả
(hàm này chỉ có sau khi Đợt 1 merge). Thiếu một trong hai ⟹ không tạo nhánh, không sửa code; chỉ thêm một dòng cuối vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d2-thu-hoi CHƯA-BẮT-ĐẦU <lý do>`, rồi dừng. Đợt 1b chỉ là điều kiện **merge** (điều phối kiểm), không phải điều kiện bắt đầu.

## Đọc trước (thứ tự ưu tiên khi mâu thuẫn: SPEC Đợt 2 0.5 > PLAN 0.5 > SPEC Đợt 1 bản 1.7 §8 > skill > tài liệu repo BE)

1. SPEC 0.5 + PLAN 0.5: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d2-thu-hoi-2026-12-13/` — đọc trên đĩa, không sửa gì ở `coord-1204`.
2. SPEC Đợt 1 bản 1.7 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8: lệnh kiểm mỗi task, test không chạy trên máy, quy trình MUT
   máy/CI (nhánh tạm `mut/d2-<MUT>`).
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md` (tầng module; tối đa 25 tệp mỗi thư mục).

## Nhánh

`git fetch origin && git switch -c feat/d2-thu-hoi origin/dev` trong checkout BE của bạn (không phải `coord-1204`). Tuần tự T1 → T9.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (mỗi task); T2, T7, T8: `.claude/skills/create-migration/SKILL.md` (SQL tay, không `db:migrate:dev`) và gọi
agent `prisma-migration-reviewer` trước commit migration — **ngoại lệ duy nhất** của luật 8; `superpowers:verification-before-completion` cuối gói.

## LUẬT CỨNG

1. Làm đúng SPEC 0.5. Điều SPEC chưa nói: không đoán — giữ hành vi hiện có, ghi `D-n` (mục bỏ, SPEC §8) vào `PROGRESS.md`, làm tiếp. Không đổi hành vi nghiệp vụ ngoài SPEC.
2. Khi một task tách/gộp service (T6 tách đọc không khóa, T7 tách cho `SYSTEM`, T8 tách vòng lặp mở việc thu máy): liệt kê mọi kiểm của code cũ (guard, đọc lại sau khóa,
   mã lỗi) trong thân commit và giữ đủ.
3. Mỗi `VD-n` ≥ 1 test ở đúng mức ghi trong SPEC §5; không sửa kỳ vọng `VD-n`; test lỗi kiểm mã lỗi; unit spec cạnh tệp được test.
4. 4 migration đúng tên trong PLAN; không sửa migration có sẵn, không sửa `merged-migrations.txt`; không `down`. Đổi Prisma ⟹ `pnpm prisma:validate` + `pnpm prisma:generate`.
5. Chỉ sửa/tạo tệp trong danh sách của PLAN; cần tệp khác ⟹ dừng phiên (SPEC §8). Không nới test/gate/manifest để xanh.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy. Mốc CI 1 sau T4: push, `gh workflow run ci.yml --ref feat/d2-thu-hoi`;
   đỏ ⟹ sửa theo SPEC §8 trước khi sang T5. Cuối T9: push commit T9, chạy CI + nightly với SHA đủ 40 ký tự của commit T9; commit `PROGRESS.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d2-thu-hoi` và nhánh tạm `mut/d2-*` (xóa sau khi ghi kết quả). Không mở PR, không merge, không push `dev`/`main`. Không commit secret. Commit không attribution AI.
8. Không dùng agent con khác, không chạy song song. Không dùng `git stash` (stash dùng chung giữa các worktree) — cần cất việc dở thì commit tạm.

## Báo cáo

Tạo `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS.md` **trong repo BE của bạn** (tạo thư mục nếu chưa có), commit trên `feat/d2-thu-hoi`: mỗi task một dòng (commit, lệnh,
kết quả), bảng 19 `MUT-n` (máy/CI, sống/chết), bảng `D-n` (`| D-n | mục | tệp | việc thấy | đề xuất |`), link CI + nightly. Thêm một dòng cuối vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d2-thu-hoi <SHA 7 của commit T9> <CI xanh|đỏ> <số D-n>`.
