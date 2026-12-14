# PROMPT A cho Neon — Đợt 2 nhánh A `feat/d2a-bo-an-han` (SPEC 0.10, PLAN 0.10)

Bạn code nhánh A của Đợt 2 BE SaaS-Sentry: bỏ hẳn ân hạn điều chuyển và nghỉ việc (thu hồi đúng ngày hiệu lực / ngày cuối), hệ thống hủy tác vụ cấp chưa làm của phòng cũ, bộ quét
thu quyền cấp muộn, bỏ R-49 và nhánh `K1` năm, ghost seat mặc định 0, API / bảng điều khiển / SLA theo luật mới, thu máy `PC`, seed, xóa cột.

**Điều kiện bắt đầu:** sau `git fetch origin`, `git ls-tree origin/dev src/modules/personnel/transfer-effect` có kết quả (PR T-A0 đã merge) **và**
`git show origin/dev:docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md | head -1` chứa `SPEC 0.10`. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối vào
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d2a-bo-an-han CHƯA-BẮT-ĐẦU <lý do>`, rồi dừng.

## Đọc trước (mâu thuẫn: SPEC 0.10 > PLAN 0.10 > SPEC-0.5/PLAN-0.5 > SPEC Đợt 1 bản 1.7 §8 > skill > tài liệu repo)

1. `docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md`, `PLAN.md` (0.10) — toàn bộ phần nhánh A, §0, §5, §7.1, §8, §9, **§13, §14 (§14 thắng tất cả; §13 thắng mục trước nó)**; `SPEC-0.5.md`/`PLAN-0.5.md` cho mục "0.5 §x" (§3.7 thu máy,
   §3.8 SLA `TASK`, VD-23 → 26b, 36). Không dùng `PROMPT-NEON-0.5.md`.
2. `docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8: lệnh kiểm mỗi task, test không chạy trên máy, MUT máy/CI.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md`.

## Nhánh và thứ tự

`git switch -c feat/d2a-bo-an-han origin/dev` trong checkout BE của bạn (không dùng `coord-1204`, `coord-d2`). Tuần tự T-A1 → T-A10 (PLAN). Mốc CI 1 sau T-A4 (SPEC §13.4); T-A10 chỉ bắt đầu khi
lệnh grep ở SPEC §3.11 trả 0 kết quả.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; T-A1, T-A3, T-A8, T-A10: `.claude/skills/create-migration/SKILL.md` (SQL tay, không `db:migrate:dev`) và
agent `prisma-migration-reviewer` trước commit migration — **ngoại lệ duy nhất** của luật 8; `superpowers:verification-before-completion` cuối nhánh.

## LUẬT CỨNG

1. Làm đúng SPEC 0.10. Điều SPEC chưa nói: không đoán — giữ hành vi hiện có, ghi `D-n` (SPEC §9) vào `PROGRESS-A.md`, làm tiếp. Không đổi hành vi nghiệp vụ ngoài SPEC.
2. Task tách / gộp / bỏ service (T-A2 bỏ `claim`, T-A3 đường hủy hệ thống, T-A4 cắt `provisioning-replacement.service.ts`): liệt kê mọi kiểm của code cũ (guard, đọc lại sau khóa, mã lỗi)
   trong thân commit, giữ đủ những kiểm không bị SPEC bỏ. Giữ nguyên guard GH-4 (`assertNotSameSwitchSubscription*`).
3. Mỗi `VD-n` ≥ 1 test đúng mức SPEC §7.1; không sửa kỳ vọng `VD-n`; test lỗi kiểm mã lỗi; unit spec cạnh tệp. Xóa test chỉ theo SPEC §9 (a), liệt kê từng tệp trong PROGRESS.
4. 4 migration đúng tên PLAN (`…5000`, `…5010`, `…5100`, `…5200`); không bước dữ liệu; không sửa migration có sẵn, không `down`, không sửa `merged-migrations.txt`. Đổi Prisma ⟹
   `pnpm prisma:validate` + `pnpm prisma:generate`.
5. Chỉ sửa / tạo tệp trong danh sách task (PLAN, kể cả kết quả lệnh `git grep` ghi ở task). Cần tệp khác ⟹ dừng phiên. Không nới test / gate / manifest.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy. Mốc CI 1: push, `gh workflow run ci.yml --ref feat/d2a-bo-an-han`; đỏ ⟹ sửa
   theo SPEC §9 trước khi sang T-A4. Cuối: push commit T-A10, CI + nightly với SHA 40 ký tự; MUT CI (SPEC §8) nhánh tạm `mut/d2a-<MUT>` (xóa sau khi ghi kết quả); commit
   `PROGRESS-A.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d2a-bo-an-han` và `mut/d2a-*`. Không mở PR, không merge, không push `dev`/`main`. Không commit secret. Commit không attribution AI.
8. Không agent con khác, không chạy song song. Không `git stash` — cần cất việc dở thì commit tạm.

## Báo cáo

`docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-A.md` trong repo BE của bạn, commit trên nhánh: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (máy/CI, sống/chết), bảng
`D-n` (`| D-n | mục | tệp | việc thấy | đề xuất |`), danh sách test xóa, link CI + nightly. Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d2a-bo-an-han <SHA 7 commit T-A10> <CI xanh|đỏ> <số D-n>`.
