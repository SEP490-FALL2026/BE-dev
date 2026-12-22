# Tiến độ tài khoản quản trị khẩn cấp chiếm seat

- Nhánh `feat/emergency-seat`, worktree `be-emergency-seat`.
- Nền `origin/dev` sau fetch là `e291f71262869688ea016f2ea95ccc28fce97b1d`, có làn S tại `657c21167884de49c31ec08663d165c5287da033`.
- SPEC 0.9.2, blob `3ad9cdf01123f4e0394050e3cd6dbdaac393986b`, trạng thái Sẵn sàng giao. PLAN 1.2.

## Tiến độ và kiểm chứng

| Task  | Kết quả                                                                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1    | Tạm dừng trước khi viết migration, chờ quyết định GAP-1. Hai ca unit VD-22b đỏ đúng kỳ vọng vì policy hiện tại chưa nhận diện hai dạng dữ liệu mới. |
| E2–E6 | Chờ E1 và thực hiện đúng thứ tự của PLAN.                                                                                                           |
| E7    | `origin/dev` tại SHA nền chưa tích hợp gói sửa seed `fix/seed-job-timing`.                                                                          |

`prisma migrate deploy` áp thành công 376 migration của nền vào PostgreSQL 17.12 riêng trên loopback. Sau đó, SQL dựng một kỳ `ACTIVE` / `TERM` có `purchased_quantity = 3`, dòng K2 mở sổ 15/01/2027 và bút toán đầu `+3` ngày 20/01/2027. Schema nền chấp nhận dữ liệu này. Với khoảng thử `[10/01/2027, 18/01/2027)`, không có quyền hay khoảng khác, hai cách xét cùng một CASE sức chứa cho kết quả sau.

| Ngày được xét                            | Sức chứa nhỏ nhất | Đủ cho một seat |
| ---------------------------------------- | ----------------- | --------------- |
| Tập ngày liệt kê ở SPEC §2.2 (chỉ 10/01) | 3                 | Có              |
| Từng ngày trong khoảng (bao gồm 15/01)   | 0                 | Không           |

## GAP

| Mã    | Mục và tệp                                                                                                       | Việc thấy                                                                                                                                                                                                                         | Đề xuất                                                                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | E1, SPEC §1 H2 và §2.2, `emergency_seat_line_fits`, migration `20261203000100_w3_subscription_lines_seat_ledger` | Danh sách mốc của §2.2 bỏ `ledger_opened_on` khi ngày đó chưa có bút toán. Theo danh sách, khoảng thử được chấp nhận. Theo H2 và yêu cầu đủ ở mọi ngày của §2.2, khoảng phải bị từ chối vì sức chứa giảm từ 3 xuống 0 ngày 15/01. | Thêm `ledger_opened_on` khi nó nằm trong `(p_from, p_until)` cho hàm dùng chung của S3/H2, giữ phạm vi sửa S1/S2 được chỉ định và dùng ca trên để kiểm thử quyết định. Chờ quyết định. |

## Chưa kiểm

- Migration E1, diff `pg_get_functiondef` của S1/S2 và Prisma drift chưa có kết quả.
- MUT-1 đến MUT-50 chưa chạy.
- Chưa có commit triển khai, push, CI hoặc nightly. Chưa có run ID.
