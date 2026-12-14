# PROMPT cho Neon — Đợt 1b U7 trên nhánh của Bảo `feat/d1b-bm10-fb07-nac-2` (SPEC 1.4, PLAN 1.4)

Bạn làm **U7** thay Bảo (Owner 14/12): chạy 4 MUT trên CI và nightly cho Đợt 1b, ghi kết quả vào `PROGRESS.md`. **Không sửa code** `src/`, `test/`, `prisma/` (nhánh đã được
điều phối review: CI 8/8 xanh trên `e15cd2f97`, 6 đột biến chạy máy đều chết).

**Điều kiện bắt đầu:** `git fetch origin` và `git log -1 --format=%h origin/feat/d1b-bm10-fb07-nac-2` = `75d413f` (commit cuối của Bảo). Khác ⟹ không làm, thêm một dòng cuối
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1b-bm10-fb07-nac-2 U7-CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước

`docs/reviews/packages/d1b-bm10-fb07-2026-12-13/SPEC.md` §5 (bảng `MUT-n`) + `PLAN.md` dòng U7; quy trình MUT CI: `docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8.

## Việc

1. `git switch -c u7-local origin/feat/d1b-bm10-fb07-nac-2` trong checkout BE của bạn (không dùng `coord-1204`, `coord-d2`, `coord-d1b`).
2. Với mỗi MUT dưới đây: tạo nhánh tạm `mut/d1b-MUT-<n>` từ `75d413f`, sửa **đúng một chỗ** để tạo đột biến, commit `test(mut): MUT-<n> <mô tả>`, push, `gh workflow run ci.yml --ref mut/d1b-MUT-<n>`;
   chờ xong; **kỳ vọng đỏ** ở đúng test ghi trong bảng (đọc log job). Ghi run link + test đỏ. Xóa nhánh tạm (`git push origin --delete mut/d1b-MUT-<n>`).

   | MUT   | Đột biến (SPEC §5)                              | Test phải đỏ |
   | ----- | ----------------------------------------------- | ------------ |
   | MUT-5 | `form-check` bỏ kiểm người tải tệp              | VD-40b       |
   | MUT-7 | Áp sàn gồm khoản chờ ở tạo phiên bản điều chỉnh | VD-51        |
   | MUT-8 | Sàn không lọc Cost Center                       | VD-50        |
   | MUT-9 | Đọc tệp BM-10 trước `precheck`                  | VD-41b       |

   MUT sống (CI xanh) ⟹ **không** sửa test; ghi "sống" + lý do thấy được, báo điều phối.

3. Nightly: `gh workflow run nightly.yml --ref feat/d1b-bm10-fb07-nac-2 -f ref=<SHA 40 ký tự của 75d413f…>` (lấy bằng `git rev-parse origin/feat/d1b-bm10-fb07-nac-2`); chờ xong.
4. Sửa `docs/reviews/packages/d1b-bm10-fb07-2026-12-13/PROGRESS.md`: bảng Đột biến đổi 4 dòng "Chờ U7" thành kết quả (link run, chết/sống, test đỏ); thêm mục "U7 (Neon thay Bảo)" với link
   nightly + kết quả từng job. Commit `docs(budgets): record stage two mutation and nightly results` (chỉ tệp này), push lên `feat/d1b-bm10-fb07-nac-2`.

## LUẬT CỨNG

1. Không sửa `src/`, `test/`, `prisma/`, `openapi.json` trên `feat/d1b-bm10-fb07-nac-2`; chỉ `PROGRESS.md`.
2. Nhánh tạm `mut/d1b-*` chỉ chứa đúng một đột biến; xóa sau khi ghi kết quả.
3. Nightly hoặc CI đỏ ở test **không** liên quan MUT ⟹ chạy lại 1 lần; vẫn đỏ ⟹ ghi vào PROGRESS, báo điều phối, không sửa.
4. Không mở PR, không merge. Không `git stash`. Commit không attribution AI.

## Báo cáo

Một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1b-bm10-fb07-nac-2 U7 <SHA 7 commit PROGRESS> nightly <xanh|đỏ> MUT <số chết>/4`.
