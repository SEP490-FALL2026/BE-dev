# Chạy backend trên máy local

Cần Node.js 22 hoặc 24, pnpm 11.1.3 và Docker Compose. Mở terminal tại gốc repository.

1. Chạy `pnpm install --frozen-lockfile`. Tạo `.env` từ [.env.example](../../.env.example) và sinh bảy secret development theo các lệnh trong template.
2. Đặt `MINIO_ROOT_USER` và `MINIO_ROOT_PASSWORD` riêng. Gán cùng cặp giá trị cho `OBJECT_STORAGE_ACCESS_KEY_ID` và `OBJECT_STORAGE_SECRET_ACCESS_KEY`. Mặc định MinIO nghe ở `http://localhost:9000`, bucket là `software-license-files`. Nếu đổi port, cập nhật đồng thời endpoint của API.
3. Khởi động hạ tầng và chuẩn bị backend.

   ```sh
   docker compose --profile storage up -d --wait
   pnpm db:migrate:deploy
   pnpm build
   node scripts/dev/create-local-bucket.mjs
   ```

4. Dùng một trong hai cách chuẩn bị dữ liệu PostgreSQL.
   - Tạo hệ thống mới bằng `pnpm ops:bootstrap --help`, rồi chạy lệnh với thông tin tổ chức của bạn. Kiểm tra trạng thái bằng `pnpm ops:inspect`.
   - Nạp dữ liệu demo bằng `pnpm seed:local` sau khi điền [.env.seed.local.example](../../.env.seed.local.example) vào `.env.seed.local`. Chạy khi API và worker đã dừng. Xem cách đăng nhập và các lựa chọn chạy lại trong [hướng dẫn seed](seed.md).
5. Chạy `pnpm start:dev`. Kiểm tra `http://localhost:3000/api/v1/health/live` và `http://localhost:3000/api/v1/health/ready`. Chạy `pnpm start:worker` ở terminal riêng nếu cần gửi thư qua SMTP (thêm `--profile mail` khi khởi động Compose để mở Mailpit cục bộ tại `localhost:1025` / UI `http://localhost:8025`).

Khi cập nhật code, giữ volume Docker hiện có và chạy `pnpm db:migrate:deploy` nếu có migration mới. `docker compose --profile storage down` dừng hạ tầng và giữ dữ liệu.

## Bật AI

Vòng AI chạy trong API theo mặc định. Trong các tham số vận hành, bật `AI_ENABLED` và công tắc của tính năng cần thử. `AI_PROVIDER_MODE=SIMULATED` dùng dữ liệu mô phỏng. Với `MODEL`, đặt `AI_SERVICE_BASE_URL` và `AI_SERVICE_TOKEN` trong `.env`, khởi động lại API rồi đổi tham số `AI_PROVIDER_MODE`. Đổi mode không tự soạn lại các thẻ đã có. Xem thêm [cấu hình runtime](runtime-details.md).

## Lỗi thường gặp

| Hiện tượng                          | Cách kiểm tra                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Docker không kết nối được           | Mở Docker Desktop, rồi chạy `docker compose ps`.                                                                                  |
| Cổng bị chiếm                       | Kiểm tra `POSTGRES_PORT`, `MINIO_PORT` và `PORT`. Cập nhật `DATABASE_URL` hoặc `OBJECT_STORAGE_ENDPOINT` nếu đã đổi cổng hạ tầng. |
| API báo lỗi bucket                  | Kiểm tra MinIO đã sẵn sàng, cặp credentials khớp với API và chạy lại lệnh tạo bucket.                                             |
| Git Bash báo không tìm thấy script  | Dùng đường dẫn `scripts/dev/create-local-bucket.mjs` với dấu `/`.                                                                 |
| Seed báo API còn trả lời            | Dừng API và worker rồi chạy lại seed.                                                                                             |
| `MODEL` báo provider không khả dụng | Kiểm tra URL/token đã được API đọc và dịch vụ AI có thể nhận yêu cầu.                                                             |

Chi tiết về port, Docker và triển khai nằm trong [runbook container](containers.md).
