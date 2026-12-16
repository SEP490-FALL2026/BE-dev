# PROMPT làn Bảo — Đợt 1c `feat/d1c-tai-lieu` — SPEC 1.5, PLAN 1.6

Thứ tự ưu tiên khi tài liệu khác nhau: **SPEC 1.5 > PLAN 1.6 > prompt này > skill > tài liệu repo.** Bạn code làn Bảo của Đợt 1c: Finance nộp BM-12 (mẫu hệ thống sinh) khi gửi
phiên bản ngân sách phòng — đọc, đối chiếu, chặn / cảnh báo; tệp kỳ (BM-12 chung, BM-13). Neon làm migration (N1), khóa dự phòng kho và `ASK` (N2) ở làn riêng.

**Điều kiện bắt đầu:** sau `git fetch origin`: `git ls-tree origin/dev prisma/migrations/20261231005600_budgets_form_documents` có kết quả (N1 đã merge) **và**
`git show origin/dev:docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md | head -1` chứa `SPEC 1.5`. Thiếu ⟹ không tạo nhánh, thêm một dòng cuối
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-tai-lieu CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước

`docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0 → §4 (trừ §4.6, §4.9 — của Neon; đọc §4.9 chỉ để biết test `budget-cycle-reserve-after-lock`), §6 (cột Làn = B),
§7 (Làn = B), §8; `PLAN.md` mục "Làn", "Task — làn Bảo", "VD → tệp test", "Tệp chung giữa làn Neon N2 và Bảo". Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`,
`docs/rules/module-structure.md`, `docs/rules/database-business.md`, `docs/rules/api-contract.md`, `docs/rules/security-jobs.md` (đọc tệp người dùng tải lên).

## Nhánh và thứ tự

`git switch -c feat/d1c-tai-lieu origin/dev`. Tuần tự P1-2 → P1-3 → P1-4 → P1-5 → P1-6b → P1-7; **không** làm T-N1, T-N2a, T-N2b. Mốc CI 1 sau P1-5: push,
`gh workflow run ci.yml --ref feat/d1c-tai-lieu`; đỏ ⟹ sửa theo SPEC §8 trước P1-6b. Trước khi xin review: chờ `origin/dev` có nhánh N2 (`git log origin/dev --oneline --grep "d1c-n2"`
hoặc tệp `src/modules/budgets/proposal/ask-form.service.ts` có trên `origin/dev`); chưa có ⟹ ghi `logs.txt` `… feat/d1c-tai-lieu CHỜ-N2`, dừng. Có ⟹ rebase lên `origin/dev`, giải tệp chung theo
bảng PLAN (giữ cả hai phía), sinh lại tệp sinh, CI + nightly trên SHA sau rebase.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` mỗi task; `superpowers:verification-before-completion` cuối làn.

## LUẬT CỨNG

1. Làm đúng SPEC 1.5. Điều SPEC chưa nói: giữ hành vi code hiện có, ghi `GAP-n` vào `PROGRESS-1C-P1.md`, làm tiếp. Không đổi hành vi BM-10 (C-27).
2. Đọc tệp Excel **ngoài** giao dịch (SPEC §4.4, §4.8); trong giao dịch chỉ đọc lại tệp và chạy hàm thuần. Vị trí tệp và cách nối đúng SPEC §3 (capability `budget-forms`, tiêm thuộc tính,
   không thêm tệp vào `budget/`, `version/`).
3. Mỗi `C-n` cột Làn = B ≥ 1 test ở tệp ghi trong PLAN "VD → tệp test"; không sửa kỳ vọng; test lỗi kiểm mã lỗi; unit spec cạnh tệp.
4. Không tạo / sửa migration; không sửa `scripts/verify/merged-migrations.txt`.
5. Chỉ sửa / tạo tệp trong danh sách task của làn (PLAN 1.6). Tệp chung với Neon: chỉ phần ở cột Bảo. Cần tệp khác ⟹ dừng phiên. Không nới test / gate / manifest. Đổi route / DTO ⟹ cùng
   commit sinh lại `openapi.json`, `docs/generated/*`, cập nhật manifest và số route ghim (SPEC §8).
6. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy. CI: `gh workflow run ci.yml --ref feat/d1c-tai-lieu`; nightly: `gh workflow run nightly.yml
--ref feat/d1c-tai-lieu`; ghi SHA 40 ký tự. MUT CI: nhánh tạm `mut/d1c-<MUT>` từ SHA xanh cuối, một thay đổi duy nhất, CI phải đỏ đúng ở test ghi trong SPEC §7; ghi link rồi xóa
   nhánh. Commit `PROGRESS-1C-P1.md` sau cùng chỉ sửa tệp đó.
7. Push chỉ `feat/d1c-tai-lieu` và `mut/d1c-*`. Không mở PR, không merge. Không `git stash`. Commit không attribution AI.
8. Không agent con khác, không chạy hai phiên song song.

## Báo cáo

`PROGRESS-1C-P1.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT, bảng `GAP-n`, link CI + nightly. Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`:
`<dd/mm hh:mm giờ VN> feat/d1c-tai-lieu <SHA 7> <CI xanh|đỏ> <số GAP>`.
