# PROMPT làn Neon — Đợt 1c: migration (`feat/d1c-n1-migration`) rồi khóa kho + `ASK` (`feat/d1c-n2-kho-ask`) (SPEC 1.4, PLAN 1.5 phân công)

Bạn code làn Neon của Đợt 1c (phần AI là `PROMPT-P2-NEON.md`, làm sau). Hai nhánh nối tiếp: (1) PR nhỏ chỉ migration + Prisma để Bảo bắt đầu; (2) khóa sửa dự phòng kho khi có phiên bản
đang chờ duyệt và đề nghị _Chuyển_ `ASK` kèm BM-10.

**Điều kiện bắt đầu:** sau `git fetch origin`: `git ls-tree origin/dev prisma/migrations/20261231006300_personnel_system_marks_left` có kết quả (Đợt 2 nhánh B đã merge) **và**
`git show origin/dev:docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/PLAN.md | grep -c "Phân công 1.5"` ≥ 1. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-n1-migration CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước (mâu thuẫn: SPEC 1.4 > PLAN 1.5 > skill > tài liệu repo)

`docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0 → §2, §3.4, §3.4b, §3.5, §5 (C-21 → C-26, C-44 → C-46, C-46b), §6 (MUT-8, 9, 14, 19), §7, **§10 (thắng mục
trên khi khác)**; `PLAN.md` P1-1, P1-6, phần §3.4b của P1-6b, "Phân công 1.5". Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`,
`docs/rules/database-business.md`, `docs/rules/api-contract.md`.

## Nhánh và thứ tự

1. `git switch -c feat/d1c-n1-migration origin/dev`: P1-1 (2 migration `20261231007000_budgets_attachment_target_values`, `20261231007100_budgets_form_documents`, Prisma, test
   C-26). Push, `gh workflow run ci.yml --ref feat/d1c-n1-migration`, ghi `logs.txt`, **dừng chờ điều phối review + merge**.
2. Sau khi N1 merge: `git switch -c feat/d1c-n2-kho-ask origin/dev`: §3.4b (C-44 → C-46b, viết lại `budget-cycle-reserve-after-lock` theo SPEC §3.4b) ⟹ P1-6 `ASK` (C-21 → C-25;
   helper `test/support/budget-ask-form.ts`) ⟹ đăng ký OpenAPI / registry / chữ vi-en của các route, mã mới thuộc làn này. Mốc CI sau §3.4b.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; N1: `.claude/skills/create-migration/SKILL.md` + agent `prisma-migration-reviewer` trước commit (ngoại lệ
duy nhất của luật 8); `superpowers:verification-before-completion` cuối mỗi nhánh.

## LUẬT CỨNG

1. Làm đúng SPEC 1.4. Điều SPEC chưa nói: giữ hành vi hiện có, ghi `D-n` vào `PROGRESS-1C-NEON.md`, làm tiếp. Không đổi hành vi BM-10 (C-27).
2. Đọc tệp BM-10 của `ASK` **ngoài** giao dịch (SPEC §3.4); trong giao dịch chỉ khóa, gắn tệp, ghi.
3. Mỗi `VD-n` ≥ 1 test đúng mức; không sửa kỳ vọng; test lỗi kiểm mã lỗi; unit spec cạnh tệp.
4. 2 migration đúng tên; không sửa migration có sẵn, không `down`, không sửa `merged-migrations.txt`.
5. Chỉ sửa / tạo tệp trong danh sách task PLAN (+ SPEC §10.5) thuộc làn Neon. Tệp chung với làn Bảo (PLAN "Phân công 1.5"): chỉ thêm nhánh `ADJUSTMENT_REQUEST`, không làm phần
   `CYCLE` / `CYCLE_FORM` / BM-12. Cần tệp khác ⟹ dừng phiên. Không nới test / gate / manifest.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy. Cuối mỗi nhánh: push, CI + nightly với SHA 40 ký tự; MUT CI nhánh tạm `mut/d1c-<MUT>`
   (xóa sau khi ghi); commit `PROGRESS-1C-NEON.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d1c-n1-migration`, `feat/d1c-n2-kho-ask`, `mut/d1c-*`. Không PR, không merge. Không `git stash`. Commit không attribution AI.
8. Không agent con khác, không chạy song song.

## Báo cáo

`PROGRESS-1C-NEON.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT, bảng `D-n`, link CI + nightly. Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> <nhánh> <SHA 7> <CI xanh|đỏ> <số D-n>`.
