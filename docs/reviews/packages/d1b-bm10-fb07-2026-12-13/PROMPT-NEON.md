# PROMPT cho Neon — Đợt 1b `feat/d1b-bm10-fb07` (SPEC 1.3, PLAN 1.3)

Bạn code Đợt 1b cho BE SaaS-Sentry: đọc tệp BM-10 khi trưởng phòng nộp đề nghị ngân sách, và sàn đệm khi Finance gửi phiên bản ngân sách (ký ban hành chỉ cảnh báo).

**Điều kiện bắt đầu — đủ cả hai:** (a) tin nhắn giao việc của Owner chứa đúng chuỗi `Đợt 1 đã merge dev`; (b) sau `git fetch origin`, `git grep -n "carriedOverRowsOf" origin/dev -- src`
in ra ít nhất một dòng. Thiếu (a) hay (b) ⟹ không chạy lệnh nào khác; thêm một dòng cuối vào `D:/FPT/FALL2026/NOTE MD/logs.txt`:
`<dd/mm hh:mm giờ VN> feat/d1b-bm10-fb07 CHƯA-BẮT-ĐẦU thiếu (a)` (hay `thiếu (b)`), rồi dừng.

## Đọc trước (ưu tiên khi mâu thuẫn: SPEC Đợt 1b 1.3 > PLAN 1.3 > SPEC Đợt 1 bản 1.7 §8, §9 > skill > tài liệu repo BE)

1. SPEC 1.3 + PLAN 1.3: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1b-bm10-fb07-2026-12-13/` — đọc từ đĩa, không ghi gì vào `coord-1204`.
2. SPEC Đợt 1 bản 1.7 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8 (lệnh kiểm, test không chạy trên máy, quy trình MUT máy/CI —
   nhánh tạm `mut/d1b-MUT-<n>`) và §9 (mục bỏ, dừng phiên, CI đỏ).
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md` (codec JSON), `docs/rules/api-contract.md`.

## Nhánh

`git fetch origin && git switch -c feat/d1b-bm10-fb07 origin/dev` trong checkout BE của bạn (thư mục có `AGENTS.md`, không phải `coord-1204`). Tuần tự U1 → U7.

## Skill

- Mọi task: `superpowers:executing-plans`, `superpowers:test-driven-development`; cuối gói `superpowers:verification-before-completion`.
- U3: `.claude/skills/create-migration/SKILL.md` trừ hai điểm: SQL viết tay, không chạy `db:migrate:dev`. Viết xong migration ⟹ gọi agent `prisma-migration-reviewer` (ngoại lệ duy
  nhất của luật 8).
- Lệnh kiểm sau mỗi task: chỉ các lệnh ở SPEC Đợt 1 bản 1.7 §8 + `pnpm format:check`; không dùng `be-quick-check`.

## LUẬT CỨNG

1. Làm đúng SPEC 1.3. Gặp điều SPEC không nói rõ: (1) không tự chọn phương án; (2) ghi một dòng `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`); (3) giữ nguyên
   riêng mục đó (không viết code cho nó); (4) làm tiếp phần còn lại; phần còn lại không xong được nếu thiếu mục đó ⟹ dừng phiên (SPEC Đợt 1 §9).
2. `budgets` không import `data-import` (`pnpm arch:check` xanh); vào nhóm `budgets/proposal/form/` chỉ qua `proposal-form.policy.ts`, `proposal-form.service.ts`, `proposal-form.types.ts`.
3. Mỗi `VD-n` ≥ 1 test đúng mức ở SPEC §6; không sửa kỳ vọng `VD-n`; test import nhân sự giữ kỳ vọng; test thiếu `formAttachmentId` sửa setup (giữ kỳ vọng) theo SPEC §5.
4. Một migration `20261231004000_budgets_proposal_form_lines`; không sửa migration có sẵn, không sửa `merged-migrations.txt`; không `down`.
5. Chỉ tạo/sửa tệp trong danh sách của PLAN; cần tệp khác ⟹ dừng phiên. Không nới test/gate/manifest để xanh.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy. Mốc CI 1 sau U4, Mốc CI 2 sau U6:
   push rồi `gh workflow run ci.yml --ref feat/d1b-bm10-fb07`; đỏ ⟹ sửa theo SPEC Đợt 1 §9 trước khi sang task kế. Cuối U7: push, rồi
   `gh workflow run ci.yml --ref feat/d1b-bm10-fb07` và `gh workflow run nightly.yml --ref feat/d1b-bm10-fb07 -f ref=<SHA 40 ký tự của commit cuối có code>`; commit `PROGRESS.md`
   sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d1b-bm10-fb07` và nhánh tạm `mut/d1b-MUT-<n>` (xóa sau khi ghi kết quả). Không mở PR, không merge, không push `dev`/`main`. Không commit secret. Commit không attribution AI.
8. Không dùng agent con khác, không chạy song song. Không dùng `git stash` — cần cất việc dở thì commit tạm.

## Báo cáo

Tạo `docs/reviews/packages/d1b-bm10-fb07-2026-12-13/PROGRESS.md` **trong repo BE của bạn**, commit trên `feat/d1b-bm10-fb07`: mỗi task một dòng (commit, lệnh, kết quả), bảng 9 `MUT-n`
(máy/CI, sống/chết), bảng `D-n`, link CI + nightly, tên thư mục `docs/workspace/items/` và số `LD-n` đã dùng cho gate `api-collection`. Thêm một dòng cuối vào
`D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm giờ VN> feat/d1b-bm10-fb07 <7 ký tự đầu SHA commit cuối có code> <CI xanh|CI đỏ> <tổng số D-n>`.
