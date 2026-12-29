# Tiến độ Đợt 3b — P1

## Bắt đầu

- Nhánh `feat/d3b-role-right` từ `b3879371e85790173b6ac4513e4a11a4973b2c3f`. Sau `git fetch origin`, SHA này trùng `origin/dev`.
- `git merge-base --is-ancestor` trả 0 cho cả ba SHA tích hợp Đợt 3 (`9ee0ed60060563a5539d62e26452b855f2f55cd6`, `0bdd1be5fc1508dec5daf34ac1e45a40019ec8f5`, `04e4229044717aae890fd57864701f113af71936`).
- Sổ có `20261231010200_budgets_review_target_value` và kết thúc ở `20261231010300_budgets_review_explanation_files`, đứng trước M1 `20261231010400_licensing_role_right_values` và M2 `20261231010500_licensing_role_right_flag`.
- OpenAPI tại SHA bàn giao có 509 operation. SPEC bản 0.8, PLAN có Sửa 0.9 và Sửa 1.0.

## Triển khai và kiểm tra

- T1 M1 `62dabb8ce`. Prisma validate, generate và typecheck đạt. Ba unit suite revocation, K1 checklist và contract policy đạt 209/209. OpenAPI sinh thành công với Node 22.15.0 sau lỗi phân giải module trên Node 24.0.2.
- T1 M2 `732bf6dfb`. PostgreSQL 17.12 cô lập áp được toàn bộ migration. `prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` trả 0, không có drift. Integration kiểm tra hai loại hàng gốc, hàng gia hạn, ràng buộc bất biến và cặp tệp bằng chứng. Unit kiểm tra ba trường nội bộ vắng trên wire.
- T2. OpenAPI, danh sách route và sơ đồ module được sinh lại. Kiểm đếm được 511 operation (`509 + 2`). Ca VD-12 ban đầu bị chặn ở fixture do người dùng đã có ghế mở. Đã chuyển thiết lập ca này đến trước các lượt cấp ghế của cùng fixture, giữ nguyên kỳ vọng VD.
- Ba suite integration P1 trên PostgreSQL 17.12 đạt 19/19, gồm VD-1–15, VD-17 và migration. Tám suite unit của phần thay đổi đạt 247/247. Typecheck, rules và architecture đạt.
- Lượt `test:gates` đầu đạt 375/376. Test mới làm spec của SharedPool vượt giới hạn 400 dòng. Sau khi tách ca mới thành spec riêng, gate module layout đạt 43/43 và test đã tách đạt 1/1.
- Lint toàn repo với heap mặc định bị hết bộ nhớ. Lượt dùng Node 22 và heap 6 GB báo một lỗi Prettier ở `licensing-seat-month.types.ts`. Đã sửa định dạng và lint lại tệp đó thành công.

## CI, nightly và mutation

- Nightly chưa chạy. Workflow hiện chứa bước tạo biến thể vô hiệu hóa kiểm soát truy cập.
- MUT-1 đến MUT-5 chưa chạy. Các test nghiệp vụ và đồng thời ở trên chạy với kiểm soát truy cập và ràng buộc cấp quyền được giữ nguyên.

| Mục   | Ca kiểm thử trên mã P1 | Kết quả ca gốc | Kết quả mutation |
| ----- | ---------------------- | -------------- | ---------------- |
| MUT-1 | VD-8                   | Đạt            | Chưa chạy        |
| MUT-2 | VD-6                   | Đạt            | Chưa chạy        |
| MUT-3 | VD-11                  | Đạt            | Chưa chạy        |
| MUT-4 | VD-13                  | Đạt            | Chưa chạy        |
| MUT-5 | VD-5                   | Đạt            | Chưa chạy        |

## GAP

Không có GAP nghiệp vụ được xác nhận.
