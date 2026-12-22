# PROMPT Neon — gỡ hẳn `mysql2` khỏi cây phụ thuộc (GHSA-f763-mv98-7rv9) — 22/12/2026

> Bản 2 (`D22-21`): Owner chọn **gỡ hẳn** thay cho nâng bản ghim lên 3.27.0. Đã nhận bản 1 thì bỏ, làm theo bản này.

**Vì sao:** dự án chỉ dùng PostgreSQL. `mysql2` vào cây phụ thuộc vì gói `prisma` 7.9.1 (CLI) kéo theo; mã của ta không gọi nó. Bước `pnpm audit --prod --audit-level high` của CI báo lỗ hổng mức high cho `mysql2` ≤ 3.24.6, nên mọi PR vào `dev` đang đỏ. Trong bản dựng của `prisma` 7.9.1, `mysql2` chỉ được nạp động khi mở Prisma Studio trên cơ sở dữ liệu MySQL, nên gỡ được.

**Điều phối đã thử trên worktree tạm từ `b254d92d6` (Windows, PostgreSQL 17.7):** `pnpm audit --prod --audit-level high`, `pnpm install --frozen-lockfile`, `prisma:generate`, `prisma:validate`, `typecheck`, `build`, `prisma migrate deploy` trên DB trống và `prisma migrate diff --exit-code` đều thoát mã 0. Chưa chạy: `pnpm check` đầy đủ, dựng image Docker, CI.

## Việc

1. Làm trong **worktree riêng**, không chuyển nhánh ở thư mục đang mở `feat/d4-doi-goi` (đang có thay đổi chưa commit). Từ thư mục đó: `git fetch origin`, rồi `git worktree add -b fix/deps-mysql2 D:/FPT/FALL2026/Code/be-deps-mysql2 origin/dev` (`origin/dev` lúc viết: `b254d92d6ec6ecceeecc7bb10ae0ea92dcb847d4`). Mọi lệnh dưới chạy trong `D:/FPT/FALL2026/Code/be-deps-mysql2`.
2. `pnpm-workspace.yaml`, mục `overrides`: `mysql2: 3.23.1` ⟹ `mysql2: '-'` (cú pháp pnpm để bỏ hẳn một phụ thuộc). Thêm ngay trên dòng đó một dòng chú thích tiếng Anh nêu lý do: PostgreSQL only; prisma loads mysql2 only for Studio on MySQL. Không đổi dòng nào khác.
3. `pnpm install` (lệnh sinh lại `pnpm-lock.yaml`; không sửa tay). Diff chỉ được có `pnpm-workspace.yaml` và `pnpm-lock.yaml`; trong lockfile chỉ mất `mysql2` và sáu gói chỉ nó dùng (`aws-ssl-profiles`, `generate-function`, `is-property`, `lru.min`, `named-placeholders`, `sql-escaper`), cộng khóa của `prisma` / `@prisma/client` / `@nestjs/terminus` bỏ hậu tố `(@types/node@…)`. Khác ⟹ dừng, báo.
4. Kiểm trên máy, chạy đủ và ghi mã thoát:
   - `pnpm audit --prod --audit-level high` ⟹ 0;
   - `pnpm why mysql2 --prod` ⟹ không còn kết quả; `pnpm-lock.yaml` chỉ còn chữ `mysql2` ở mục `overrides`;
   - `pnpm install --frozen-lockfile`, `pnpm prisma:generate`, `pnpm check`, `pnpm build`.
5. Commit `fix(deps): drop unused mysql2 pulled in by prisma (GHSA-f763-mv98-7rv9)`, push `fix/deps-mysql2`, chạy `gh workflow run ci.yml --ref fix/deps-mysql2`, đối chiếu `headSha`, chờ tới khi xong.

## Luật cứng

1. Làm đúng prompt này. Gặp ca prompt chưa nói, đọc được hai nghĩa, hoặc lệch mã thật ⟹ ghi `GAP-n` (mục, tệp, việc thấy, đề xuất) vào tin báo cáo; ca làm đổi hành vi ⟹ dừng và báo.
2. Không nâng gói nào khác, không thêm ngoại lệ cho `pnpm audit`, không sửa CI, test hay mã sản phẩm.
3. Không mở PR, không merge. Không merge `fix/deps-mysql2` vào `feat/d4-doi-goi`: chờ Owner merge vào `dev`, rồi mới `git merge origin/dev` một lần vào nhánh làn S trước CI mốc 2 (SPEC-S 2.0.10). Commit không ghi công AI. Không `git stash`.

## Báo cáo

Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt` và tin nhắn cuối: SHA 40 ký tự, run ID CI, kết quả từng lệnh ở bước 4, bảng GAP ("Không có" nếu đúng là không có).
