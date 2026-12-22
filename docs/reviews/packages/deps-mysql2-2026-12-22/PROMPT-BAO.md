# PROMPT Bảo — nâng bản ghim `mysql2` 3.23.1 → 3.27.0 (GHSA-f763-mv98-7rv9) — 22/12/2026

**Vì sao:** dự án chỉ dùng PostgreSQL. `mysql2` vào cây phụ thuộc vì gói `prisma` 7.9.1 (CLI) kéo theo; mã của ta không gọi nó. Bước `pnpm audit --prod --audit-level high` của CI báo lỗ hổng mức high cho `mysql2` ≤ 3.24.6, nên mọi PR vào `dev` đang đỏ. PR này chỉ nâng bản ghim, như #195 đã làm với `unzipper`.

## Việc

1. `git fetch origin`; tạo worktree hoặc nhánh `fix/deps-mysql2` từ `origin/dev` (`ba9b0165d01192c91372b73c06489594ae581b9d`). Không đụng thư mục đang mở nhánh `feat/d4-doi-goi` của Neon.
2. `pnpm-workspace.yaml`, mục `overrides`: `mysql2: 3.23.1` ⟹ `mysql2: 3.27.0`. Không đổi dòng nào khác.
3. `pnpm install` (lệnh sinh lại `pnpm-lock.yaml`; không sửa tay). Diff chỉ được có `pnpm-workspace.yaml` và `pnpm-lock.yaml`; trong lockfile chỉ `mysql2` và phụ thuộc của nó đổi. Khác ⟹ dừng, báo.
4. Kiểm trên máy, chạy đủ và ghi mã thoát:
   - `pnpm audit --prod --audit-level high` ⟹ 0;
   - `pnpm why mysql2 --prod` ⟹ chỉ 3.27.0, chỉ đi qua `prisma`;
   - `pnpm prisma:generate`, `pnpm check`, `pnpm build`.
5. Commit `fix(deps): pin mysql2 to 3.27.0 for GHSA-f763-mv98-7rv9`, push `fix/deps-mysql2`, chạy `gh workflow run ci.yml --ref fix/deps-mysql2`, đối chiếu `headSha`, chờ tới khi xong.

## Luật cứng

1. Làm đúng prompt này. Gặp ca prompt chưa nói, đọc được hai nghĩa, hoặc lệch mã thật ⟹ ghi `GAP-n` (mục, tệp, việc thấy, đề xuất) vào tin báo cáo; ca làm đổi hành vi ⟹ dừng và báo.
2. Không nâng gói nào khác, không thêm ngoại lệ cho `pnpm audit`, không sửa CI, test hay mã sản phẩm.
3. Không mở PR, không merge. Commit không ghi công AI. Không `git stash`.

## Báo cáo

Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt` và tin nhắn cuối: SHA 40 ký tự, run ID CI, kết quả từng lệnh ở bước 4, bảng GAP ("Không có" nếu đúng là không có).
