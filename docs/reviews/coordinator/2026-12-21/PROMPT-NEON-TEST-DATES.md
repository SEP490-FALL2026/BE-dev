# PROMPT — sửa 3 test ghim ngày 20/12 (chỉ test, không `src/`)

Từ 21/12 tới 31/12 ba test integration đỏ trên mọi nhánh: test giả ngày `<năm>-12-20` trong khi nhân viên và trưởng phòng được tạo vào ngày chạy thật, nên họ "chưa vào làm" ở ngày giả. Bằng chứng: nightly `50654629156`.

Nhánh `fix/test-dates-dec` từ `origin/dev` mới nhất, worktree riêng. Chỉ đổi `${h.year}-12-20` thành `${h.year}-12-31` ở đúng ba chỗ (31/12 không bao giờ đứng trước ngày chạy trong năm):

1. `test/integration/budgets/budget-harness-december.integration-spec.ts` (đổi cả tên test "on the 20th of December" thành "on the last day of December")
2. `test/integration/budgets/budget-table.integration-spec.ts` (ca `Q3 = A`)
3. `test/integration/requests/spend-budget-check-years.integration-spec.ts` (ca "pending spend carried across the new year")

Đổi tên biến `dec20` thành `dec31` ở hai tệp sau. Không đổi kỳ vọng nào. Chạy ba tệp trên PostgreSQL 17 riêng, push, chạy CI. Không mở PR, không merge, dừng chờ review. Thân commit ghi lý do. Gặp gì ngoài ba chỗ này ⟹ ghi GAP, không sửa.
