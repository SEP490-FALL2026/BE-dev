# PROMPT làn Neon — Đợt 1c: N1 migration (`feat/d1c-n1-migration`) rồi N2 khóa kho + `ASK` (`feat/d1c-n2-kho-ask`) — SPEC 1.5, PLAN 1.6

Thứ tự ưu tiên khi tài liệu khác nhau: **SPEC 1.5 > PLAN 1.6 > prompt này > skill > tài liệu repo.** Bạn code làn Neon của Đợt 1c (phần AI là `PROMPT-P2-NEON.md`, làm sau). Hai nhánh
nối tiếp: (1) N1 = migration + Prisma + mở kiểu đích tệp để làn Bảo bắt đầu; (2) N2 = khóa sửa dự phòng kho khi có phiên bản chờ duyệt + đề nghị _Chuyển_ `ASK` kèm BM-10.

**Điều kiện bắt đầu N1:** sau `git fetch origin`: `git ls-tree origin/dev prisma/migrations/20261231005400_personnel_system_marks_left` có kết quả **và**
`git show origin/dev:docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md | head -1` chứa `SPEC 1.5`. **Điều kiện bắt đầu N2:**
`git ls-tree origin/dev prisma/migrations/20261231005600_budgets_form_documents` có kết quả. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> <nhánh> CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước

`docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0 → §3, §4.6, §4.9, §4.10, §4.11, §4.12 (phần làn Neon), §6 (cột Làn = N), §7 (Làn = N), §8; `PLAN.md` mục
"Làn", "Task — làn Neon", "VD → tệp test", "Tệp chung giữa làn Neon N2 và Bảo". Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`,
`docs/rules/database-business.md`, `docs/rules/api-contract.md`.

## Nhánh và thứ tự

1. `git switch -c feat/d1c-n1-migration origin/dev`: T-N1 (một commit). Push, `gh workflow run ci.yml --ref feat/d1c-n1-migration`, ghi `PROGRESS-1C-NEON.md` + `logs.txt`, **dừng chờ
   điều phối review + merge**.
2. Khi điều kiện N2 đạt: `git switch -c feat/d1c-n2-kho-ask origin/dev`: T-N2a (mốc CI 1: push + CI) ⟹ T-N2b. Cuối nhánh: CI + nightly trên SHA cuối.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; T-N1: `.claude/skills/create-migration/SKILL.md` + agent `prisma-migration-reviewer` trước commit (ngoại lệ
duy nhất của luật 8); `superpowers:verification-before-completion` cuối mỗi nhánh.

## LUẬT CỨNG

1. Làm đúng SPEC 1.5. Điều SPEC chưa nói: giữ hành vi code hiện có, ghi `GAP-n` vào `PROGRESS-1C-NEON.md`, làm tiếp. Không đổi hành vi BM-10 Đợt 1b.
2. Đọc tệp BM-10 của `ASK` **ngoài** giao dịch (SPEC §4.6); trong giao dịch chỉ khóa, gắn tệp, ghi. Thêm phụ thuộc vào lớp đã đủ 8 tham số ⟹ tiêm thuộc tính (SPEC §3).
3. Mỗi `C-n` cột Làn = N ≥ 1 test ở tệp ghi trong PLAN "VD → tệp test"; không sửa kỳ vọng; test lỗi kiểm mã lỗi; unit spec cạnh tệp.
4. 2 migration đúng tên SPEC §4.10; không sửa migration có sẵn, không `down`, không sửa `scripts/verify/merged-migrations.txt`.
5. Chỉ sửa / tạo tệp trong danh sách task của làn (PLAN 1.6). Tệp chung với làn Bảo: chỉ phần ghi ở cột N2 của bảng tệp chung. Cần tệp khác ⟹ dừng phiên. Không nới test / gate /
   manifest. Đổi route / DTO ⟹ cùng commit sinh lại `openapi.json`, `docs/generated/*`, cập nhật manifest và số route ghim (SPEC §8).
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy. CI: `gh workflow run ci.yml --ref <nhánh>`; nightly: `gh workflow run nightly.yml --ref <nhánh>`;
   ghi SHA 40 ký tự. MUT CI: nhánh tạm `mut/d1c-<MUT>` từ SHA xanh cuối, một thay đổi duy nhất, CI phải đỏ đúng ở test ghi trong SPEC §7; ghi link rồi xóa nhánh. Commit
   `PROGRESS-1C-NEON.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d1c-n1-migration`, `feat/d1c-n2-kho-ask`, `mut/d1c-*`. Không mở PR, không merge. Không `git stash`. Commit không attribution AI.
8. Không agent con khác, không chạy hai phiên song song.

## Báo cáo

`PROGRESS-1C-NEON.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (máy / CI, link), bảng `GAP-n`, link CI + nightly. Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> <nhánh> <SHA 7> <CI xanh|đỏ> <số GAP>`.
