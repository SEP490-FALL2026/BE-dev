# Software License Management — Backend

Backend dùng NestJS 11, TypeScript và PostgreSQL/Prisma, với 20 module trong `src/modules/`. API dùng kho đối tượng
S3-compatible cho tệp nghiệp vụ, Redis cho mã xác nhận OTP và bộ đếm giới hạn tần suất. Worker mặc định dùng Redis/BullMQ
cho hàng đợi gửi thư và bảo trì hằng đêm. Module mới đặt file theo [module structure](docs/rules/module-structure.md) và
architecture gate, không copy layout của một module cụ thể.

**Đã có trong code:** lệnh khởi tạo `pnpm ops:bootstrap`, đăng nhập/làm mới/đăng xuất, `/me`, tạo tài khoản từ
Employee, mời/kích hoạt, khóa/mở và đổi vai, đổi/đặt lại mật khẩu, tra cứu Audit Trail, danh mục chức vụ/Cost
Center, phòng và trưởng phòng (vai Manager gán trực tiếp), Người duyệt chi, tham số vận hành, import nhân sự CSV, checklist khởi
tạo, lệnh ngoài HTTP đổi người giữ vai Super Admin và khôi phục `pnpm ops:recover --help`, lệnh kiểm trạng thái chỉ đọc
`pnpm ops:inspect`, lệnh tách vai PostgreSQL production `pnpm ops:db-roles`, và `pnpm ops:seed`
([runbook](docs/guides/seed.md)) (các lệnh ngoài HTTP cần
`pnpm build`; rule: [operational commands](docs/rules/operational-commands.md)).
Từ PR #14 (21/10/2026) có thêm route HTTP của G3/G4 ở ba ngữ cảnh `catalog`, `finance`, `licensing`
([ADR-0013](docs/decisions/0013-catalog-finance-licensing-contexts.md)): danh mục ứng dụng, gói, nhà cung cấp, hồ sơ thuế,
thuê bao, hợp đồng, phân bổ chi phí, bộ công cụ chuẩn, hiện trạng seat, Assignment, hàng đợi cấp phát và kho khóa. Một
phần code đã giao lệch baseline Docs `72e1480` (`QĐ-82` → `QĐ-86`) — xem
[ma trận tác động](docs/workspace/items/business-baseline-impact-2026-10-22/spec.md#ma-trận-tác-động-ae). Health là public.
Không có tài khoản mặc định trong repository: tạo Super Admin bằng lệnh khởi tạo trên database mới; tài khoản demo
dùng fixture `shared-demo-v5` và mật khẩu do người vận hành cung cấp qua stdin.

Có trong code không có nghĩa đã review hoặc nghiệm thu; một lát có thể mới phủ một phần Story. Trạng thái từng lát,
revision/PR và kết quả kiểm chứng của các lát cũ nằm ở [roadmap](docs/roadmap.md). Các đợt hiện hành nằm ở
[chỉ mục review](docs/reviews/README.md). Bằng chứng nền tảng ở
[audit nền tảng](docs/reviews/foundation-oct/be-foundation-audit-2026-10-18/README.md) và
[review G0/G1](docs/reviews/foundation-oct/g0-g1-remediation-2026-10-15/README.md). Danh sách operation HTTP: `openapi.json`. Trạng
thái ADR: [chỉ mục tài liệu](docs/README.md).

## Cài mới và bootstrap trên VPS

Sau khi CI/CD deploy image có `--password-stdin`, dùng
[hướng dẫn bootstrap trên VPS](docs/guides/bootstrap-installation.md) để copy wrapper/template, điền `.env.bootstrap`,
tạo tổ chức/phòng đầu tiên/Super Admin và kiểm tra. Hướng dẫn giải thích từng file env, cây thư mục VPS và mã thoát.
Cài đặt hạ tầng, H7 và deploy: [runbook container](docs/guides/containers.md). Giữ database qua các lần deploy thì không bootstrap lại.

## Chạy local

Xem [hướng dẫn chạy local với MinIO và dữ liệu demo](docs/guides/chay-local.md).

Cần Node.js từ 22 đến dưới 25, pnpm 11.1.3 và Docker Compose.

1. Chạy `pnpm install --frozen-lockfile`.
2. Kiểm tra cổng và thông tin kết nối local. Xem mặc định development trong
   [env-schema.ts](src/infrastructure/config/env-schema.ts) và [Compose](compose.yaml). Copy
   [.env.example](.env.example) thành `.env` (không commit), chỉ bỏ comment dòng cần đổi (ví dụ `DATABASE_URL`, `PORT`,
   `CORS_ORIGINS`). Đổi cổng PostgreSQL bằng `POSTGRES_PORT` thì cập nhật `DATABASE_URL`. `REDIS_PORT` đặt cổng Redis trên host
   và cổng API/worker local dùng để kết nối (mặc định `6379`). **Development phải có secret riêng**
   (E3 = C, H6.3): bảy biến đánh dấu `@required-outside-test` (`AUTH_ACCESS_TOKEN_SECRET`, `AUTH_THROTTLE_PEPPER`,
   `OUTBOX_PAYLOAD_KEY`, `OUTBOX_PAYLOAD_KEY_ID`, `LICENSE_KEY_VAULT_KEY`, `LICENSE_KEY_VAULT_KEY_ID`,
   `LICENSE_KEY_FINGERPRINT_PEPPER`) không có giá trị mặc định ngoài `NODE_ENV=test`; tạo bằng lệnh trong
   `.env.example` và đặt vào `.env` (mỗi máy tự sinh, không chép từ máy khác; kiểm theo **tên**, không in giá trị:
   `grep -cE '^(AUTH_ACCESS_TOKEN_SECRET|AUTH_THROTTLE_PEPPER|OUTBOX_PAYLOAD_KEY|OUTBOX_PAYLOAD_KEY_ID|LICENSE_KEY_VAULT_KEY|LICENSE_KEY_VAULT_KEY_ID|LICENSE_KEY_FINGERPRINT_PEPPER)=' .env`
   phải ra `7`). Thiếu thì API, worker và `ops:recover` dừng với danh sách biến thiếu.
   CLI `ops:inspect`, `ops:bootstrap` và `ops:seed` kiểm cấu hình database.
   `ops:seed plan/apply` còn cần API đang chạy. Khi seed dùng OTP qua Redis, CLI và API phải dùng cùng kho Redis.
   Giá trị công khai trong repository (fallback của test, mặc định development cũ) bị từ chối ở development và production. Copy
   `.env.example` **chưa** đủ cho production: validator production còn từ chối thiếu biến `@production-required`. Biến đã bỏ (ví dụ `AUTH_COOKIE_SECURE`, bỏ khi refresh token chuyển sang body) bị bỏ
   qua âm thầm. Có thể bỏ các biến cũ khỏi tệp env.
3. Chạy `docker compose up -d --wait` để khởi động PostgreSQL và Redis. Khi cần thao tác với tệp, thêm profile MinIO:
   `docker compose --profile storage up -d --wait`. Đặt `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` trùng với
   `OBJECT_STORAGE_ACCESS_KEY_ID`/`OBJECT_STORAGE_SECRET_ACCESS_KEY` của API.
4. Với **database mới**, chạy `pnpm db:migrate:deploy`, rồi `pnpm build` để sinh Prisma client và build CLI.
5. Khởi tạo một lần bằng `pnpm ops:bootstrap --help`, điền tham số theo help và nhập mật khẩu ở terminal.
6. Kiểm bằng `pnpm ops:inspect` (chỉ đọc; `--json` cho máy đọc): thoát 0 khi đã cài và nhất quán, 2 khi chưa cài hoặc
   dở dang, 1 khi lỗi. Chỉ in số liệu và email Super Admin đã che.
7. Tùy chọn, dữ liệu demo: xem [seed](docs/guides/seed.md); `pnpm seed:local` đọc .env.seed.local, hỏi xóa/tiếp/thoát và tự dọn API/worker.
8. Chạy `pnpm start:dev`. Chạy `pnpm start:worker` ở terminal riêng để xử lý thư và các tác vụ nền của worker.

CLI khởi tạo chỉ xác thực `NODE_ENV` và cấu hình database; không yêu cầu secret JWT, SMTP hoặc khóa outbox của
API/worker. API và worker xác thực cấu hình Redis. Production bắt buộc `REDIS_HOST` và `REDIS_PASSWORD` cho kho OTP,
kể cả khi worker dùng `BACKGROUND_JOBS_TRANSPORT=poll`. Kho đối tượng do API kết nối (HTTPS endpoint, bucket, khóa truy cập
khi chạy production).
Nếu mất phản hồi khi COMMIT, mã thoát lỗi không chứng minh chưa ghi gì: kiểm trạng thái cài đặt
trước khi chạy lại; không tự retry thao tác ghi.

Log trên terminal local hiển thị gọn và có màu theo mức: INFO xanh lá, WARN vàng,
ERROR/FATAL đỏ, DEBUG xanh dương, VERBOSE xám. Áp dụng cho cả API và worker.
`NO_COLOR` hoặc `TERM=dumb` tắt màu; redirect/pipe và `NODE_ENV=production` giữ JSON thuần.
Mật khẩu/token vẫn được che trước khi xuất log.

Migration baseline chỉ phục vụ DB mới. Không chạy reset hoặc áp baseline lên DB cũ
có migration/schema khác; tạo DB mới hoặc lập migration chuyển đổi riêng.

| Địa chỉ mặc định                          | Mục đích                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| http://localhost:3000/api/v1/health/live  | Process đang chạy                                                              |
| http://localhost:3000/api/v1/health/ready | Kiểm tra kết nối PostgreSQL                                                    |
| http://localhost:3000/api/docs            | Swagger khi SWAGGER_ENABLED=true                                               |
| http://localhost:9001                     | MinIO console (chỉ với `--profile storage`); bucket theo OBJECT_STORAGE_BUCKET |
| http://localhost:8025                     | Mailpit UI (chỉ local với `--profile mail`; SMTP `localhost:1025`)             |

Worker: `pnpm start:worker` mặc định chuyển ID outbox PostgreSQL sang hàng đợi `email-delivery`, gửi thư qua SMTP hoặc
Resend và chạy bảo trì qua `nightly-maintenance`. Với `BACKGROUND_JOBS_TRANSPORT=poll`, `EmailDispatchLoop` thăm dò outbox
PostgreSQL và worker dùng timer cho bảo trì.
Compose có Mailpit cục bộ (`docker compose --profile mail up -d`, SMTP `localhost:1025`, UI `http://localhost:8025`) — chỉ dùng local, không dùng trên VPS.
Cấu hình `MAIL_PROVIDER` trong `env-schema.ts`. SMTP dùng `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`. Resend dùng `RESEND_API_KEY`
và `SMTP_FROM`. Production dùng SMTP cần `SMTP_TLS=true`. Có thể giới hạn người nhận bằng
`MAIL_ALLOWED_RECIPIENTS` hoặc `MAIL_ALLOWED_RECIPIENT_DOMAINS`.
`SMTP_TLS` chỉ điều khiển `requireTLS` (`true` = bắt buộc STARTTLS); TLS ngay khi kết nối chỉ do
`SMTP_PORT=465` quyết định. Với `SMTP_TLS=false`, Nodemailer vẫn có thể nâng lên STARTTLS nếu máy chủ
quảng bá hỗ trợ, và chứng chỉ không tin cậy sẽ làm gửi thất bại. Không dùng cấu hình này để suy ra
thư luôn được gửi plaintext.
`APP_PUBLIC_URL` là địa chỉ FE nhận link kích hoạt (mặc định `http://localhost:5173`).

## Build và kiểm tra

`pnpm check` chạy gate không cần dịch vụ ngoài; `pnpm test:http` kiểm tra hợp đồng HTTP
với boundary thay thế. Integration test cần PostgreSQL riêng: xem [test guide](test/README.md).
`pnpm check` sinh Prisma client trước lint nên chạy được trực tiếp trên checkout sạch.

Pool database do ứng dụng sở hữu: query hết `DB_QUERY_TIMEOUT_MS` làm kết nối bị loại khỏi pool,
không được tái sử dụng transaction còn dở. `DB_IDLE_IN_TRANSACTION_TIMEOUT_MS` là backstop phía
PostgreSQL (mặc định `max(20000, DB_TRANSACTION_TIMEOUT_MS + 10000)`, luôn lớn hơn timeout transaction); `pg`
gửi nó như tham số khởi động của kết nối: pooler (PgBouncer/managed) từ chối tham số này hoặc, nếu liệt kê trong
`ignore_startup_parameters`, âm thầm bỏ nó (mất backstop); sau pooler hãy đặt ở phía server bằng
`ALTER ROLE … SET idle_in_transaction_session_timeout` (xem [ARCHITECTURE](ARCHITECTURE.md), mục Persistence và hạ tầng;
chưa kiểm chứng với pooler nào). Khi mất phản hồi COMMIT, 503 có thể đi cùng kết quả đã commit nguyên tử;
không tự retry thao tác ghi.

`docker build -t slm-api:foundation .` tạo runtime image.
Container chạy với `--env-file` dành riêng cho container; localhost trong container
không phải máy host. Image không tự chạy migration.
Xem [container guide](docs/guides/containers.md).

## Đọc tiếp

- [CONTRIBUTING](CONTRIBUTING.md): workflow, lệnh và tiêu chí bàn giao.
- [ARCHITECTURE](ARCHITECTURE.md): code đang có và ranh giới module.
- [Hướng dẫn dev mới](docs/guides/huong-dan-dev-moi.md).
- [Hướng dẫn AI](docs/guides/ai-tools.md) và [AGENTS](AGENTS.md).
- [Tài liệu](docs/README.md), [scripts](scripts/README.md), [tests](test/README.md).

`package.json` sở hữu lệnh chạy. `openapi.json` sinh bằng `pnpm openapi:export`.

Demo reset and seed: [local/VPS guide](docs/guides/seed.md). VPS reset is Owner-only, requires explicit opt-in, exact database confirmation and a verified dump; CI/CD deploys the VPS without seeding or resetting it. See the guide for recorded local evidence and the current reset hold.
