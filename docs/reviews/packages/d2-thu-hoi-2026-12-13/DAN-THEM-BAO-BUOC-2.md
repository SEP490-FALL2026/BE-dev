# Dặn thêm Bảo — bước 2 nhánh B (`feat/d2b-thu-hoi`) — D15-21 (Owner 15/12/2026)

Trong bước 2 (rebase lên `origin/dev`), đổi tên 2 migration của nhánh B cho đúng quy ước DB-15
(`docs/rules/database-business.md`: phút/giây 00–59; `…006200`, `…006300` có phút 62, 63 — gate CI không bắt):

| Cũ                                                                       | Mới                                                                      |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `prisma/migrations/20261231006200_personnel_marked_left_by_system_value` | `prisma/migrations/20261231005300_personnel_marked_left_by_system_value` |
| `prisma/migrations/20261231006300_personnel_system_marks_left`           | `prisma/migrations/20261231005400_personnel_system_marks_left`           |

- Dùng `git mv` thư mục; **không đổi nội dung** `migration.sql`. Hai tên mới đứng sau migration cuối đã merge `20261231005200_personnel_drop_transfer_grace` (thứ tự áp giữ nguyên: `…5300` thêm giá trị enum trước `…5400`).
- Sửa mọi chỗ nhắc tên cũ trong code / test của nhánh (`git grep -nE "006200|006300"` phải 0 kết quả ngoài thư mục `docs/reviews/packages/`). Không sửa SPEC/PLAN/PROMPT trong `docs/reviews/packages/` — điều phối sửa.
- Ghi vào `PROGRESS-B.md`: D-2 đóng theo D15-21 (đổi tên trước merge).
- Kiểm: `pnpm prisma:validate`, `pnpm test:gates` (gate `migration-order` xanh), rồi CI + nightly như bước 2.
