# PROMPT làn Bảo — Đợt 1c `feat/d1c-tai-lieu` (SPEC 1.4, PLAN 1.5 phân công)

Bạn code làn Bảo của Đợt 1c: Finance nộp BM-12 (mẫu hệ thống sinh) khi gửi phiên bản ngân sách phòng — đọc, đối chiếu, chặn / cảnh báo; tệp kỳ (BM-12 chung, BM-13). Neon làm
migration, khóa dự phòng kho và `ASK` ở làn riêng (PLAN "Phân công 1.5").

**Điều kiện bắt đầu:** sau `git fetch origin`: `git ls-tree origin/dev prisma/migrations/20261231006300_personnel_system_marks_left` và `git ls-tree origin/dev prisma/migrations/20261231007100_budgets_form_documents` đều có kết
quả (Đợt 2 nhánh B và PR migration của Neon đã merge) **và**
`git show origin/dev:docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md | head -1` chứa `SPEC 1.4`. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d1c-tai-lieu CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước (mâu thuẫn: SPEC 1.4 > PLAN 1.4 > skill > tài liệu repo)

`docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0 → §3, §5 (C-1 → C-27, C-38 → C-57), §6, §7, **§10 (thắng mục trên khi khác)**; `PLAN.md` phần pha 1 + "Phân công 1.5" (làn Bảo, tệp chung). Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`,
`docs/rules/module-structure.md`, `docs/rules/database-business.md`, `docs/rules/api-contract.md`.

## Nhánh và thứ tự

`git switch -c feat/d1c-tai-lieu origin/dev`. Tuần tự P1-2 → P1-5, P1-6b (trừ §3.4b), P1-7 phần làn Bảo — **không** làm P1-1, P1-6, §3.4b. Mốc CI 1 sau P1-5: push, `gh workflow run ci.yml --ref feat/d1c-tai-lieu`; đỏ ⟹ sửa theo SPEC §7 trước P1-6.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; `superpowers:verification-before-completion` cuối làn.

## LUẬT CỨNG

1. Làm đúng SPEC 1.4. Điều SPEC chưa nói: giữ hành vi hiện có, ghi `D-n` vào `PROGRESS-1C-P1.md`, làm tiếp. Không đổi hành vi nghiệp vụ ngoài SPEC; không đổi hành vi BM-10 (C-27).
2. Đọc tệp Excel **ngoài** giao dịch gửi (SPEC §3.3 thứ tự gửi); trong giao dịch chỉ kiểm lại tệp và chạy hàm thuần.
3. Mỗi `VD-n` ≥ 1 test đúng mức; không sửa kỳ vọng; test lỗi kiểm mã lỗi; unit spec cạnh tệp.
4. Không tạo / sửa migration (Neon đã làm `…7000`, `…7100`); không sửa `merged-migrations.txt`.
5. Chỉ sửa / tạo tệp trong danh sách task PLAN. Cần tệp khác ⟹ dừng phiên. Không nới test / gate / manifest.
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy. Trước khi xin review: rebase lên `origin/dev` (đã có làn Neon N2), giải xung đột tệp chung theo PLAN "Phân công 1.5", sinh lại tệp sinh. Cuối: push commit cuối, CI + nightly với SHA 40 ký tự; MUT CI nhánh tạm `mut/d1c-<MUT>`
   (xóa sau khi ghi); commit `PROGRESS-1C-P1.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d1c-tai-lieu` và `mut/d1c-*`. Không PR, không merge. Không `git stash`. Commit không attribution AI.
8. Không agent con khác, không chạy song song.

## Báo cáo

`PROGRESS-1C-P1.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT, bảng `D-n`, link CI + nightly; dòng log cuối tệp
`<dd/mm hh:mm giờ VN> feat/d1c-tai-lieu <SHA 7> <CI xanh|đỏ> <số D-n>`.
