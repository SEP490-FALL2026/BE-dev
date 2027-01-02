# Seed demo local và VPS

Một lệnh Nest `seed` dùng [fixture shared-demo-v5](../../src/cli/seed/fixture/shared-demo-v5/README.md). Nó có thể bootstrap tổ chức demo rồi ghi dữ liệu qua HTTP API bằng đúng vai. Reset chỉ nằm ở hai wrapper; không có endpoint seed và CI/CD không tự seed.

**Nạp trong ngày demo.** Màn số liệu dùng của bộ thu thập (collector) chỉ báo đủ (`HAS_DATA`) khi mọi ngày trong khoảng 30 ngày mặc định đều có số liệu; vì vậy hãy **nạp trong ngày demo** (hoặc chọn khoảng kết thúc ở ngày nạp). Mốc kiểm trên ba ngày tháng 1 (`2027-01-02`, `2027-01-08`, `2027-01-31`) do job `seed-dates` trong `nightly.yml` xác minh.

Các lệnh cũ `dev-seed`, `demo-dataset` và alias đã bỏ theo OD-S3. Cài đặt thật cho khách hàng vẫn dùng [bootstrap](bootstrap-installation.md).

## Hợp đồng CLI

```text
node dist/cli.js seed <check|plan|apply> --environment LOCAL_TEST|SHARED
  [--fixture shared-demo-v5] [--api-url <origin>]
  [--operator-reference <reference>] [--allow-bootstrap] [--super-admin-email <email>] [--secrets-stdin] [--json]
```

`--help` bắt đầu bằng `SEED_PROTOCOL 1`. Không có cờ xóa database trong CLI.

- `check` không cần API URL hay mật khẩu. Khi có `--secrets-stdin`, kiểm hai mật khẩu trước mọi đọc DB; không băm và không ghi. Dùng graph chỉ đọc, không đọc `_prisma_migrations`, nên chạy được bằng runtime role production.
- `plan` cần API URL, operator reference và stdin; đọc hiện trạng, có đăng nhập/đăng xuất nên có audit phiên.
- `apply` lấy khóa `seed:<fixture>:apply` trước khi đọc trạng thái. DB `EMPTY` chỉ được bootstrap khi có `--allow-bootstrap`, và chỉ sau khi `GET <api-url>/api/v1/health/ready` trả lời được: API không sẵn sàng thì exit 3, chưa ghi gì. Một từ chối **sau** khi bootstrap đã ghi tổ chức trả exit 1 (không phải 3) vì database đã đổi. Tổ chức hoàn chỉnh đúng fixture thì chạy tiếp; tổ chức khác hoặc dở dang bị từ chối. Không ghi đè bản ghi đã bị sửa khác fixture.

Stdin gồm đúng hai dòng, UTF-8 và LF:

```text
SUPER_ADMIN_PASSWORD=<mật khẩu do Owner chọn>
DEMO_ACCOUNT_PASSWORD=<mật khẩu do Owner chọn>
```

Không đưa mật khẩu vào argv. Chính sách Super Admin là policy credential hiện hành: 12–128 ký tự sau NFC, không trùng email đăng nhập. Mật khẩu demo dài 12–128 ký tự. Sai mật khẩu/định dạng trả `REFUSED<TAB>SECRETS<TAB><lý do>`, exit 3 và không có dòng `STATE`.

`check` trả giao thức TAB cố định. Dòng `SECRETS` in **trước** khi mở graph, nên vẫn có khi graph lỗi (exit 1); wrapper chỉ cho
reset sau một `check` exit 1 khi dòng này là `ok`:

```text
SECRETS<TAB>ok|not-checked
STATE<TAB>NOT_MIGRATED|EMPTY|INSTALLED|INCOMPLETE
ORGANIZATION<TAB><tên hoặc ->
FIXTURE_ORGANIZATION<TAB>yes|no
ENVIRONMENT<TAB>SHARED|LOCAL_TEST|UNKNOWN
COUNTS<TAB>departments=<n><TAB>accounts=<n>
```

Tên tổ chức được loại TAB/CR/LF khi in. `ENVIRONMENT` đọc từ audit bootstrap cũ nhất; thiếu/không nhận diện được thì `UNKNOWN`. Số phòng là số phòng active, không đếm nhân viên.

| Mã thoát | Ý nghĩa                                                          |
| -------- | ---------------------------------------------------------------- |
| 0        | `check`: EMPTY; `plan`: đã lập kế hoạch; `apply`: đã ghi         |
| 2        | `check`: INSTALLED/INCOMPLETE; `apply`: không còn gì cần ghi     |
| 3        | Bị từ chối trước khi ghi; `check` cũng dùng 3 cho NOT_MIGRATED   |
| 4        | Dataset xung đột hoặc có bước bị chặn                            |
| 1        | Lỗi, hoặc từ chối sau khi bootstrap đã ghi; xem các bước đã xong |

## Local trên Windows, Linux hoặc macOS

1. Copy [.env.seed.local.example](../../.env.seed.local.example) thành `.env.seed.local` ở gốc repo. Điền `DATABASE_URL` của DB local do bạn sở hữu, hai mật khẩu seed và mọi secret development bắt buộc của API/worker được liệt kê trong template. Không commit file này.
2. Bắt buộc `NODE_ENV=development`; không nhận `test` vì ứng dụng có cơ chế chọn DB test riêng. URL phải parse ra `localhost`, IPv4 127.0.0.0/8 hoặc `::1`; query ghi đè host bị từ chối. `PORT` mặc định 3000, timeout ready mặc định 120 giây.
3. Dừng `pnpm start:dev` và `pnpm start:worker`. Wrapper từ chối nếu cổng API đang trả lời, để watch không xóa/ghi lại `dist` trong lúc seed.
4. Chạy:

```powershell
pnpm seed:local
```

Wrapper build khi `dist/cli.js` thiếu/cũ hơn `src` hoặc `prisma`, chạy `check` với hai mật khẩu qua pipe, rồi hiện tên database, host, cổng, tổ chức, môi trường và số đếm nếu đã có dữ liệu:

- Enter: thoát 0, không đổi dữ liệu.
- Gõ đúng tên database: reset schema bằng Prisma, áp migration rồi seed lại.
- `c`: chạy tiếp, chỉ khi `INSTALLED` và đúng tổ chức fixture.
- Database đã cài (`INSTALLED`/`INCOMPLETE`) mà `ENVIRONMENT` khác `LOCAL_TEST` (`SHARED` hay `UNKNOWN`): từ chối cả reset lẫn chạy
  tiếp, exit 3. URL loopback vẫn có thể là tunnel SSH tới database dùng chung.
- Check lỗi không đọc được schema (exit 1): chỉ cho reset có xác nhận, và chỉ khi dòng `SECRETS` là `ok`; không cho chạy tiếp.
- Mật khẩu sai/định dạng sai: in dòng `REFUSED` của `check` (không chứa mật khẩu), exit 3.
- EMPTY/NOT_MIGRATED: không cần reset; luôn áp migration trước apply.

Tự động hóa có thể dùng `--continue` hoặc `--confirm-reset <tên database>` (nhận cả `pnpm seed:local -- --continue`); không có cờ bỏ qua các chốt. Wrapper khởi động API/worker riêng, chờ ready, gọi `seed apply --allow-bootstrap`, rồi dừng các tiến trình của nó cả khi lỗi hoặc nhận tín hiệu (Ctrl+C: exit 130). Lệnh con nào lỗi thì wrapper in tên bước và mã thoát; stderr của tiến trình con hiện thẳng ra terminal. Môi trường con dùng file cấu hình tường minh và `DOTENV_CONFIG_PATH`; biến consent Prisma, hai mật khẩu seed và `SEED_READY_TIMEOUT_SECONDS` bị loại khỏi môi trường con (mật khẩu chỉ đi qua stdin).

**Reset một bước (`pnpm seed:reset`).** `pnpm seed:reset -- --fixture shared-demo-v5` xóa rồi seed lại database của `.env.seed.local`, không hỏi, nhưng **chỉ** khi tệp đó có `ENVIRONMENT=LOCAL_TEST` và mọi chốt cũ vẫn đúng (`NODE_ENV=development`, host loopback, cổng API không trả lời, bản cài đặt đã ghi `LOCAL_TEST`, mật khẩu qua stdin). Tên database lấy từ chính tệp đó; `--reset` và `--confirm-reset` loại trừ nhau. Lệnh in tên database rồi chờ 3 giây (Ctrl+C để dừng) trước khi xóa, và **từ chối** khi bước kiểm (`check`) báo lỗi (exit 1, ví dụ schema hỏng, hoặc địa chỉ loopback là đường hầm tới DB dùng chung): khi đó phải gõ tay `pnpm seed:local -- --confirm-reset <tên database>`. Đã chạy thật trên DB tạm trống (exit 0, 123 s). Nhánh reset DB đang có dữ liệu bị `prisma migrate reset` từ chối khi gọi bởi tác nhân AI (cần biến đồng ý của người dùng, wrapper không đặt biến này).

**Bằng chứng seed local.** [Lượt 05/12/2026](../reviews/packages/seed-demo-2026-12-05/SEED-RUN-V6.md) ghi nhận `shared-demo-v5` trên DB rỗng trả mã 0 và `--continue` trả mã 2. AC-7 cần bằng chứng Owner reset DB local đã có dữ liệu. [Review PR #309](../reviews/packages/seed-vps-timing-2026-12-22/review/REVIEW-SEED-R1-2026-12-23.md) còn để ngỏ lần seed VPS thật trên bản đã sửa.

## VPS demo đã có release mới

Owner copy script từ checkout **đúng commit đang deploy**, vì CD chỉ chép Compose, Caddyfile và deploy-release:

```bash
scp scripts/ops/seed.sh .env.seed.example <demo-host>:/opt/slm/backend/
```

Trên VPS, copy template thành `.env.seed`, điền operator reference và hai mật khẩu, đặt quyền 600. `SEED_SUPER_ADMIN_EMAIL`
(tùy chọn, Owner 04/11/2026) là email đăng nhập và email công việc của Super Admin mà lượt bootstrap tạo trên DB trống; để
trống thì dùng `system.admin@saoviet.example` của fixture. Mật khẩu Super Admin phải khác email này. DB đã cài giữ nguyên
Super Admin đang có (đổi email sau đó: `ops:recover reset-credentials --new-login-email`). Wrapper local đọc cùng khóa từ
`.env.seed.local`. `SEED_ALLOW_RESET=false` là mặc định; chỉ đổi thành `true` khi Owner chủ động cho phép reset DB demo. Script đọc file như dữ liệu, không `source` hay thực thi giá trị.

```bash
chmod 600 /opt/slm/backend/.env.seed
bash /opt/slm/backend/seed.sh --app-dir /opt/slm/backend --config /opt/slm/backend/.env.seed
```

`PORT` và `POSTGRES_DB` lấy từ `.env` của app-dir, và `POSTGRES_DB` phải trùng giá trị container `postgres` đang chạy (lệch thì exit 3: tạo lại container trước); image bất biến lấy từ dòng đầu của `releases/current-image` (thiếu/symlink thì exit 3). Mọi Compose call dùng đúng project-directory và Compose file ở app-dir. Mọi `run` có `-T`; lệnh không đọc stdin nhận `</dev/null`; mật khẩu chỉ qua stdin.

Script giữ `flock -n` trên `releases/.deploy.lock` suốt lượt, mở file như [deploy-release.sh](../../scripts/ops/deploy-release.sh) (file thường, không qua symlink, không xóa nội dung) và ghi một dòng người giữ khóa. Seed gặp khóa đang giữ thoát 3 và in dòng người giữ. **Một deploy CI/CD tới trong lúc seed sẽ dừng exit 2 tại khóa deploy của nó**; chờ seed xong rồi chạy lại deploy.

Trước khi hỏi reset, script kiểm protocol và mật khẩu. Quy tắc chọn Enter/database/`c` như local; VPS reset cần cả `SEED_ALLOW_RESET=true` và đúng tên `POSTGRES_DB`; `check` exit 1 chỉ cho reset khi dòng `SECRETS` là `ok`. Chạy tiếp không cần reset opt-in, nhưng không nhận tổ chức khác, INCOMPLETE hay một cài đặt không ghi `ENVIRONMENT=SHARED`. `EMPTY` tạo lại API/worker (`up -d --force-recreate`) và chờ ready trước `apply` (không dump, không DROP; hết giờ chờ ready thì dừng exit 1, chưa ghi gì) để đồng hồ job nền khớp cửa sổ chờ của seed. `NOT_MIGRATED` chạy migrate deploy, reconcile, tạo lại API/worker (`up -d --force-recreate`) và chờ ready trước apply, không đòi reset opt-in.

Thứ tự reset:

1. Dump custom bằng deploy role vào `backups/postgres/slm-pre-reseed-<UTC>.dump.partial`; dump rỗng hoặc `pg_restore --list` lỗi thì dừng, chưa xóa gì. Kiểm đạt mới bỏ hậu tố `.partial`.
2. Dừng API và worker.
3. Dùng cluster account trong container PostgreSQL để DROP/CREATE đúng database.
4. Provision bằng `db-admin`.
5. Áp migration bằng image hiện hành và deploy role.
6. Reconcile PostgreSQL roles.
7. Khởi động API/worker và chờ ready trong container (mặc định 180 giây, đổi bằng `--ready-timeout`).
8. Chạy seed apply bằng runtime role; in/lưu báo cáo trong `seed-reports/<UTC>-apply.txt`, owner-only: dòng đầu ghi giờ, image, database và phase; sau đó stdout lẫn stderr của apply; dòng cuối `exit <mã>`.

Lỗi (kể cả Ctrl+C/`SIGTERM`) sau khi bắt đầu DROP và trước khi API ready: API/worker bị dừng và script in phase đã xong cùng lệnh phục hồi dump; file `.partial` dở dang bị xóa. Reset đã xong (API ready) mà `apply` lỗi thì không in lệnh phục hồi: dịch vụ vẫn chạy, xem báo cáo rồi chạy lại với `--continue` (chỉ chạy tiếp trong cùng ngày; nếu đã sang ngày khác thì xóa database và nạp lại). Không tự thử lại thao tác ghi. Apply giữ mã thoát 0/2/3/4/1. Script không xóa backup nào; retention giữ 10 bản mới nhất **mỗi loại** pre-migrate/pre-reseed và mọi bản dưới 30 ngày, bỏ qua tên lạ và `.partial`.

### Bốn hộp thư thật khi diễn demo (`SEED_DEMO_*_EMAIL`)

Khi cần nhận thư thật lúc diễn demo, có thể đặt tối đa bốn biến môi trường đôi một khác nhau (không dùng `+alias`, không ghi địa chỉ thật vào repo). Đặt **trước** lượt nạp mới hoặc reset: đổi hộp thư trên database đã nạp rồi chạy `--continue` thì báo xung đột (mã thoát 4).

- **Trên VPS:** đặt trong `/opt/slm/backend/.env.app`. Không phải tạo lại container `api`: chỉ lệnh seed đọc bốn biến này, và `seed.sh` mở một container mới cho mỗi lượt nên đọc lại tệp.
- **Trên máy local:** đặt trong `.env.seed.local`.
- **Không đặt trong `/opt/slm/backend/.env.seed`:** `seed.sh` chỉ chấp nhận đúng các khóa cấu hình của wrapper và từ chối khóa lạ (`REFUSED: unknown seed configuration key`, mã thoát 3).

| Biến môi trường                     | Tài khoản demo             | Thư nhận qua email                                                                                                               | Khi để trống                        |
| ----------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `SEED_DEMO_FINANCE_EMAIL`           | `NV-FIN1` (Finance)        | Mã ký hóa đơn, mã xác nhận các bước ngân sách, thư biên nhận khi ký hóa đơn                                                      | Dùng `phuc.trinh@saoviet.example`   |
| `SEED_DEMO_IT_EMAIL`                | `NV-ITA2` (IT Admin)       | Thư biên nhận của hóa đơn do người này nộp hoặc phụ trách thay                                                                   | Dùng `rang.mai@saoviet.example`     |
| `SEED_DEMO_SPENDING_APPROVER_EMAIL` | `NV-CEO` (Người duyệt chi) | Không có thư nghiệp vụ; chỉ thư tài khoản như đặt lại mật khẩu                                                                   | Dùng `an.nguyen@saoviet.example`    |
| `SEED_DEMO_SUPER_ADMIN_EMAIL`       | `NV-SA` (Super Admin)      | Không có thư nghiệp vụ; chỉ thư tài khoản. Cũng là email đăng nhập, và được dùng thay cho `SEED_SUPER_ADMIN_EMAIL` khi có cả hai | Dùng `system.admin@saoviet.example` |

Các việc khác (lô chờ duyệt chi, phiên bản ngân sách gửi duyệt, việc cấp và thu hồi, biến động nhân sự) chỉ báo **trong ứng dụng**, không gửi email.

Lưu ý: trong chính lượt nạp seed, bước ký các hóa đơn mẫu gửi mã ký và thư biên nhận vào hộp thư thật của Finance nếu `SEED_DEMO_FINANCE_EMAIL` được đặt. Đó là hành vi bình thường của lượt nạp qua API thật. Mỗi tài khoản chỉ xin được 20 mã ký một giờ và lượt nạp dùng 17 mã cho các hóa đơn không mang tiền tố `HIST-`, nên chờ hơn một giờ sau khi nạp rồi mới diễn bước ký hóa đơn. Riêng 117 hóa đơn lịch sử `HIST-*` của hai năm cũ lấy mã nội bộ qua `LocalDemoConfirmationChallengeApi.issueQuietly` (ngoài hạn 20 mã/giờ, không gửi email mã ký, và thư biên nhận chỉ gửi tới địa chỉ demo `@saoviet.example`). Nếu lượt nạp dừng vì `RATE_LIMITED` ở bước ký thì chờ 60 giây rồi chạy lại trong cùng ngày.

### Dữ liệu hai năm cũ (`ops:seed` mặc định)

- `ops:seed` mặc định bật dữ liệu hai năm cũ (`Y−2`, `Y−1` — tức 2025 và 2026 khi nạp trong 2027), ghi sổ ghế qua `LocalDemoSeatHistoryApi`, ngân sách đã đóng qua `LocalDemoPastBudgetApi` và 117 hóa đơn `HIST-*` qua API ký thật.
- Dữ liệu hai năm cũ thêm khoảng **860 lời gọi HTTP**; đo thật trên CI (`seed-dates`, 2 worker): lượt nạp có lịch sử (`seed-history`, cả suite `291–328 giây`, riêng lượt `apply` `268–299 giây`) lâu hơn bản chưa có lịch sử (`seed.integration-spec.ts`, `200–238 giây`) khoảng **~90 giây** (~1,5 phút). Hạn mức mặc định 120 yêu cầu/phút của máy chủ tính **theo từng route và IP** (không chia tổng lời gọi); route gọi dày nhất là `POST /notifications/:id/read` (~234 lời gọi) nên trên VPS có thể cộng thêm khoảng 1–2 phút khi chạm hạn.
- **Không `--continue` trên DB đã nạp bằng bản chưa có lịch sử:** bước `history.seats` phát hiện ngày bắt đầu thuê bao muộn hơn mốc lịch sử và trả `conflict` (_Database này nạp bằng bản chưa có lịch sử; phải xóa và nạp lại_); các bước phụ thuộc vào `history.seats` bị bỏ qua, các bước độc lập khác vẫn chạy và lệnh thoát mã **4**. Khi gặp trường hợp này phải reset DB rồi nạp lại từ đầu.

### Bước kiểm tra cuối với AI thật sau khi nạp xong

Lượt nạp seed luôn chạy ở chế độ `AI_PROVIDER_MODE = SIMULATED` để không gọi mô hình ngoài và giữ tốc độ ổn định. `AI_PROVIDER_MODE` là **tham số vận hành trong database** (không phải biến môi trường của API hay worker; xem [Cách dùng các tính năng AI](ai-features-usage.md) mục 3). Sau khi nạp xong lên môi trường demo:

1. **Điều kiện trước:** kiểm tra dịch vụ API/worker đã có đủ biến môi trường `AI_SERVICE_BASE_URL` và `AI_SERVICE_TOKEN`. Phải thêm vào `.env.app` thì tạo lại hai container bằng đúng image đang phát hành: `cd /opt/slm/backend && API_IMAGE="$(head -n 1 releases/current-image)" docker compose -f docker-compose.prod.yml up -d --force-recreate api worker`. Thiếu `API_IMAGE` thì Compose chạy bản `latest`.
2. **Chuyển sang AI thật (không cần khởi động lại API/worker):** Super Admin gọi `PUT /api/v1/operating-parameters/AI_PROVIDER_MODE` với body:

```json
{ "value": "MODEL", "reason": "Bật AI thật sau khi nạp dữ liệu demo" }
```

3. Gọi thử ba tính năng AI: mở thẻ phân tích của trưởng phòng (`NV-ENGH`, `R06`), thẻ phân tích của Người duyệt chi (`NV-CEO`, `R22`), và đọc lại một hóa đơn bằng IT Admin (`NV-ITA1`).
4. Đọc thử một hóa đơn Figma: kiểm tra tên người bán đọc ra có đủ chữ `đại lý Figma` và **không** xuất hiện cảnh báo khác tên hãng (`SELLER_NAME_DIFFERS`).
5. Muốn nạp tiếp bằng `--continue` sau bước này thì đổi `AI_PROVIDER_MODE` về `SIMULATED` trước, nếu không bước phân tích của seed báo xung đột.

## Dựng lại VPS một lần trước release QĐ-95 — Owner thực hiện

DB demo cũ có tài khoản nhiều vai: migration một vai (`20261104120000_identity_one_role_per_account`) dừng lại khi gặp chúng, nên
deploy release QĐ-95 lên DB cũ sẽ đỏ. Thứ tự bắt buộc: **dọn DB bằng image cũ → deploy release mới → seed**. Không dùng `seed.sh`
mới với image cũ (image cũ không có `SEED_PROTOCOL 1`).

### Bước 1 — Dọn DB dưới image cũ đang chạy

Sau khi Owner commit quyết định ở repo Docs. Trên VPS, tại app-dir. `set -euo pipefail` làm một lệnh lỗi đóng luôn phiên SSH
tương tác: đó là chủ đích (dừng ngay khi lỗi). Kiểm tra sau bước này thì mở phiên mới hoặc gõ `set +euo pipefail`.

```bash
set -euo pipefail; umask 077
cd /opt/slm/backend
exec 9<>releases/.deploy.lock; flock -n 9   # giữ khóa deploy tới hết bước 1
export API_IMAGE="$(head -n 1 releases/current-image)"
compose() { docker compose --project-directory "$PWD" -f "$PWD/docker-compose.prod.yml" "$@"; }
```

Tùy chọn, khi cần giữ dữ liệu cũ: dump trước khi xóa (bỏ qua được nếu chủ động bỏ dữ liệu cũ; khi đó không phục hồi được).

```bash
DUMP="$PWD/backups/postgres/slm-pre-reseed-$(date -u +%Y%m%dT%H%M%SZ).dump"
mkdir -p backups/postgres
test ! -e "$DUMP" && test ! -e "$DUMP.partial"
compose run --rm --no-deps -T backup pg_dump --format=custom --no-owner --no-privileges > "$DUMP.partial"
test -s "$DUMP.partial"
compose run --rm --no-deps -T backup pg_restore --list < "$DUMP.partial" > /dev/null
mv -- "$DUMP.partial" "$DUMP"
```

Xóa, dựng lại và khởi động:

```bash
compose stop api worker
compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE \"$POSTGRES_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$POSTGRES_DB\""'
compose run --rm -T db-admin
compose run --rm --no-deps -T migrate node node_modules/prisma/build/index.js migrate deploy
compose run --rm --no-deps -T migrate node dist/database-roles-cli.js reconcile
compose up -d api worker
```

Đầu ra đúng: `DROP DATABASE`, `CREATE DATABASE`; `ops:db-roles provision: DONE` (owner đổi sang deploy role, `findings: none`);
`All migrations have been successfully applied` với migration cuối **không** phải `…_identity_one_role_per_account` (đó là
image cũ); `ops:db-roles reconcile: DONE`, `findings: none`; postgres `Healthy`, api/worker `Started`.

Kiểm ready (container `Started` chưa phải API sẵn sàng) và DB trống, rồi mới nhả khóa:

```bash
compose exec -T api node -e 'fetch("http://127.0.0.1:"+(process.env.PORT||3000)+"/"+(process.env.API_PREFIX||"api")+"/v1/health/ready").then(r=>{console.log(r.status);process.exit(r.ok?0:1)},e=>{console.log(e.message);process.exit(1)})'
compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from organizations"'
flock -u 9; exec 9>&-
```

Mong đợi `200` và `0`. Không ra `200`: xem `compose logs --tail=100 api`, giữ khóa tới khi sửa xong.

### Bước 2 — Deploy release QĐ-95 qua CI/CD

Merge vào `main` như thường lệ, chờ CI xanh và workflow deploy xong. DB trống mang lịch sử migration của release cũ nên preflight
không chặn; deploy áp migration một vai lên DB trống. Deploy gặp khóa đang giữ thì dừng exit 2: nhả khóa ở bước 1 rồi chạy lại.

### Bước 3 — Seed bằng `seed.sh` của release vừa deploy

Trên máy Owner, từ checkout **đúng commit vừa deploy** (CD không chép script này):

```bash
scp scripts/ops/seed.sh .env.seed.example <demo-host>:/opt/slm/backend/
```

Trên VPS (phiên Bash thường, không cần `set -e`):

```bash
cd /opt/slm/backend
cp .env.seed.example .env.seed && chmod 600 .env.seed
# điền SEED_OPERATOR_REFERENCE, SEED_SUPER_ADMIN_PASSWORD, SEED_DEMO_ACCOUNT_PASSWORD (12–128 ký tự);
# SEED_SUPER_ADMIN_EMAIL (tùy chọn) = email đăng nhập Super Admin, trống thì dùng email của fixture;
# SEED_ALLOW_RESET=true nếu muốn các lần sau reset bằng script
bash /opt/slm/backend/seed.sh --app-dir /opt/slm/backend --config /opt/slm/backend/.env.seed
```

DB `EMPTY` nên script không hỏi gì: kiểm protocol và mật khẩu, tạo lại `api`/`worker` (`up -d --force-recreate`) rồi chờ ready (hết giờ chờ ready thì dừng exit 1, chưa ghi gì), sau đó bootstrap tổ chức `Công ty Cổ phần Công nghệ Sao Việt` (phòng khởi đầu `ADMIN` do lệnh cài đặt tạo rồi seed ngừng dùng; Super Admin **không thuộc phòng nào**, ngoại lệ dữ liệu demo — `ops:bootstrap` thật vẫn xếp Super Admin vào phòng khởi đầu; Super Admin
theo `SEED_SUPER_ADMIN_EMAIL`, trống thì `system.admin@saoviet.example`) rồi nạp dataset qua API. Exit `0` là xong; `2` là không còn gì cần ghi; `3` bị từ chối trước khi ghi
(đọc dòng `refused:`); `4` xung đột dataset; `1` lỗi. Báo cáo: `seed-reports/<UTC>-apply.txt` (dòng đầu, toàn bộ output, dòng
`exit <mã>`).

### Bước 4 — Kiểm tra sau seed

- Đăng nhập Super Admin (`SEED_SUPER_ADMIN_EMAIL`, hoặc `system.admin@saoviet.example` khi để trống) bằng
  `SEED_SUPER_ADMIN_PASSWORD`; `/me.roles` = `["SUPER_ADMIN"]`.
- Đăng nhập vài tài khoản demo bằng `SEED_DEMO_ACCOUNT_PASSWORD` (email, vai, phòng ở [README fixture](../../src/cli/seed/fixture/shared-demo-v5/README.md));
  mỗi tài khoản có đúng một vai.
- Chạy lại bước 3 với `--continue`: exit `2` (không ghi thêm).

Lỗi ở bước nào: giữ nguyên trạng thái, gửi output và file trong `seed-reports/`; không tự xóa DB lần nữa trước khi xem nguyên nhân.

### Các lần sau

Chỉ cần bước 3 với `SEED_ALLOW_RESET=true`: script in tên DB và số đếm, hỏi gõ đúng tên database để xóa (`c` chạy tiếp, Enter thoát)
hoặc dùng `--confirm-reset <POSTGRES_DB>` để chạy không hỏi; luôn dump vào `backups/postgres/` trước khi xóa. Bước 1 không cần lặp lại.

### Phục hồi khi có dump

Lỗi sau DROP/CREATE mà có dump: giữ dịch vụ dừng, giữ dump, sửa nguyên nhân trước. Phục hồi theo cùng image/Compose project: dựng
lại database và provision, rồi dùng service backup (deploy role):

```bash
compose run --rm --no-deps -T backup sh -c 'pg_restore --exit-on-error --no-owner --no-privileges --dbname "$PGDATABASE"' < "$DUMP"
compose run --rm --no-deps -T migrate node dist/database-roles-cli.js reconcile
compose up -d api worker
```

Kiểm ready và dữ liệu phục hồi trước khi nhả khóa. Không gọi migrate deploy lên DB rỗng trước khi restore schema từ dump.

## Lịch và giới hạn dataset

Mọi ngày của dataset tính tương đối theo ngày chạy seed, nên chạy hôm nào cũng ra đúng các trạng thái trong [README fixture](../../src/cli/seed/fixture/shared-demo-v5/README.md). Dataset đã nạp ở năm khác bị từ chối; dùng wrapper và chọn reset. Năm ngân sách phải bắt đầu tháng 1.

Thứ tự của lệnh (dataset `shared-demo-v5`): tổ chức, nhập nhân sự và tài khoản → Cost Center → danh mục, thuê bao và lô giấy phép → ghế nền và kho khóa K4 → kỳ và ngân sách năm, năm sau (ngân sách của phòng không có trưởng phòng dựng từ baseline) → Request MF-1 (47 đơn lẻ, 3 nhóm, 3 phiếu, 3 bản nháp; ngân sách chặt của DES và FIN tính lại theo ngày chạy) → hoàn trả, báo lỗi SaaS, gia hạn → sự kiện nhân sự (nghỉ đột ngột, nghỉ có báo trước, điều chuyển), BM-09, danh sách phần mềm, xác nhận chính sách → nguồn usage và quyết định ghế ma → thiết bị, khóa Office, thu hồi. Danh mục, ghế, Request và số đếm thật từng trạng thái nằm ở [README fixture](../../src/cli/seed/fixture/shared-demo-v5/README.md); dữ liệu AI giả lập chờ A3S (xem `PROGRESS-w8-seed.md`).

**Bước cuối chờ job hàng chờ.** `POST /ghost-seat-rule-runs` đã đưa khuyến nghị G3/G4 vào hàng chờ của trưởng phòng ngay (`routeNow`); vòng chờ tối đa 9 phút trong bước `ghost.decisions` chỉ là dự phòng phòng trường hợp khuyến nghị chưa kịp định tuyến. Chạy lại (`--continue`) khi mọi thứ đã có thì không chờ.

**Chạy ngày kế tiếp.** `pnpm seed:local -- --continue` cùng ngày, hoặc sang ngày kế tiếp (D0+1, kể cả qua nửa đêm giữa hai lượt) khi lượt nạp trước **đã xong**, trả exit 2 khi không còn gì cần ghi và không ghi gì: các bước tìm bản ghi theo mã nghiệp vụ hoặc thẻ `[W8-…]`, và bước collector coi usage của ngày bất kỳ là đã có (máy không enroll lại, không gửi thêm usage; máy đã dừng thu thập không enroll lại). Lượt nạp chưa xong mà đã sang ngày khác thì xóa database và nạp lại, không `--continue`; chạy tiếp sẽ ghi sai số ghế trên vài hóa đơn năm cũ. MF-2 và MF-3 demo được **ngay ngày seed** (`NV-ENG6` nghỉ đột ngột chưa ai xử lý; `NV-ITO1` điều chuyển ITO → ENG hiệu lực hôm nay, đã `IN_GRACE`): R53 đã `CANCELLED` với nguyên nhân `SYSTEM_BENEFICIARY_TRANSFERRED` ngay lúc ghi điều chuyển, còn R52 (ENG6) do lượt quét mốc chặn đóng `SYSTEM_BENEFICIARY_LEFT` (lượt đầu 5 phút sau khi API khởi động, sau đó mỗi 60 phút; wrapper local dừng API khi seed xong nên chỉ khi API được bật lại); `--continue` nhận cả hai trạng thái của R52 (cờ `closedBySystem`). Dữ liệu mới **chỉ có sau `seed:reset`**: không `--continue` trên DB đã seed v5 trước 02/12/2026 (Super Admin còn nằm trong `ADMIN`, bước ngừng `ADMIN` báo conflict). Trạng thái cần job chạy sau D0+1 (hết ân hạn, tác vụ thu hồi quyền cũ của `NV-ITO1`; ân hạn của `NV-DES4`) chỉ có sau khi job chạy rồi `--continue`. Không mô phỏng ngày mai trên DB gốc: dùng bản sao DB, đồng hồ ứng dụng và Redis riêng (test `seed-calendar` có ca qua nửa đêm với đồng hồ giả). Seed 31/12 rồi continue 01/01 bị từ chối lịch (exit 3), cần seed mới cho năm mới.

Seed dùng ngày vào làm làm mốc xếp phòng đầu tiên cho nhân viên có phòng. `DemoAccountsApi.backdatePlacement` ghi audit `DEMO_DATASET.PLACEMENT_BACKDATED`. Sau khi tạo ngân sách, seed ghi chi phí seat cho các tháng đã kết thúc để Request đầu tiên dùng đúng thực chi. Điều chuyển `NV-ITO1` hiệu lực ngày seed và điều chuyển `NV-DES4` hiệu lực từ ngày sau seed.

**Hạn chế đã biết.** Một số trạng thái không dựng được qua API và được ghi ở README fixture (R36 một phần, R46, R47, `AWAITING_IT_CLOSE` của Request đơn, `BASELINE_NO_HEAD`, usage Slack/Zoom, `RETRY_SCHEDULED`). Số tiền ngân sách của DES và FIN được tính theo ngày chạy để các Request đạt đúng kết quả kiểm ngân sách.

### Seed lịch sử cho seat _lỡ điểm điều chỉnh_ (`QĐ-115as`, `W3-28`)

API hiện tại không thể tạo trực tiếp một ca seat _lỡ điểm điều chỉnh_ trong quá khứ: `POST /subscriptions` không chấp nhận thuê bao đang chạy có kỳ hạn hoặc ngày gia hạn đã qua nhiều chu kỳ chưa xử lý, `POST /seat-baseline-imports` luôn đối chiếu trên kỳ hiện hành, và `POST /subscription-renewals` / `SubscriptionRenewalSweeper` chặn hoặc tự đánh dấu sự cố theo đồng hồ nghiệp vụ (`today`). Vì vậy, để minh họa/kiểm tra trạng thái _lỡ điểm điều chỉnh_ trên DB thử nghiệm, cần seed lịch sử trực tiếp qua SQL (hoặc chạy trên bản sao DB có đồng hồ ứng dụng lùi ngày trước khi cho job quét chạy):

1. **Tạo dữ liệu nền trước qua seed chuẩn** trên bản sao DB để có sẵn `organizations`, `plans`, `workspaces`, `subscriptions`, `subscription_lines`, và `employees`.
2. **Chèn hoặc cập nhật lịch sử bằng SQL** (trên DB riêng, **tuyệt đối không** sửa thẳng DB production hoặc chạy trên DB khi chưa sao lưu):
   - Đặt `subscriptions.renewal_date` (và `notice_deadline` nếu gói năm) về ngày đã trôi qua so với `today` hiện tại, đảm bảo chưa có bản ghi `subscription_renewals` ở trạng thái `OUTCOME_RECORDED` cho kỳ đó (nếu cần giữ trạng thái _chờ xử lý / lỡ điểm điều chỉnh_, hoặc `auto_renew = true` để `SubscriptionRenewalSweeper` ghi nhận sự cố quá hạn).
   - Bảo đảm `subscription_lines` tương ứng vẫn `closed_on IS NULL` (chưa có kỳ nối tiếp `renewed_from_id`) và chèn các dòng `seat_changes` (`INITIAL` / `TOP_UP`) với `effective_on <= renewal_date` cùng `license_assignments` đang còn hiệu lực (`valid_from <= renewal_date`, `valid_until IS NULL` hoặc `> renewal_date`).
3. **Kích hoạt hoặc quan sát hành vi sau điểm điều chỉnh:** nếu cần sinh bản ghi quá hạn/nhắc nhở theo `QĐ-115as`, cho `SubscriptionRenewalSweeper` (hoặc đồng hồ nghiệp vụ của bản sao DB) chạy sau khi đã đặt mốc lịch sử. Khi kiểm xong, reset bản sao DB trước khi chạy seed sạch lại.

## Bằng chứng và việc Owner còn phải chạy

Script tests dùng Prisma/node/HTTP hoặc Docker giả; chúng kiểm quyết định, thứ tự và bảo mật đầu vào, không chứng minh vận hành VPS thật. Integration (`test/integration/installation/seed*.integration-spec.ts`, `_serial/seed-check-runtime`) chạy `check`/`plan`/`apply` thật trên PostgreSQL và API thật.

Nhật ký vận hành VPS demo tháng 11/2026:

| Ngày       | Bước                    | Kết quả                                                                                                                                                                                                                |
| ---------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 04/11/2026 | 1 — dọn DB, image cũ    | Không dump (Owner bỏ dữ liệu cũ). DROP/CREATE, provision `DONE` (owner → `slm_deploy`, findings none), 140 migration tới `20261103160200_organization_drop_projects`, reconcile `DONE`, api/worker `Started`, nhả khóa |
| 04/11/2026 | 2 — deploy QĐ-95        | Đang chờ CI/CD                                                                                                                                                                                                         |
| —          | 3, 4 — seed và kiểm tra | Chờ                                                                                                                                                                                                                    |

Bằng chứng về seed local và giới hạn xác minh nằm ở mục Local. Task 9 tài liệu demo ở repo Docs vẫn **chờ Owner**.

**Kỳ lập ngân sách (bước `budget.cycles`).** Trước ngân sách năm, Finance mở kỳ của năm hiện tại, năm sau và năm sau nữa, chia Trần năm (`cycle` trong `fixture/shared-demo-v5/finance.ts`: Trần năm, dự phòng kho, Trần mỗi phòng) cho mọi phòng đang hoạt động rồi phát hành (`QĐ-103i`): trưởng phòng chỉ nộp `BM-10` khi kỳ đã từng phát hành. Khi đã có phiên bản cần gửi cho Người duyệt chi (năm hiện tại và năm sau), seed đưa hạn nộp của kỳ đó về ngày hôm trước và để nguyên, vì phiên bản chỉ gửi được cho kỳ đã khóa; lệnh ghi Audit `DEMO_DATASET.BUDGET_CYCLE_LOCKED` cho mỗi kỳ. Kỳ năm sau nữa còn mở, giữ `BM-10` chờ Finance. Chạy lại không ghi thêm khi kỳ đã phát hành. Trên một database đã có đề xuất ngân sách nhưng chưa có kỳ, nộp đề xuất mới bị 409 `BUDGET.CYCLE_NOT_PUBLISHED` cho tới khi chạy seed (hoặc Finance mở và phát hành kỳ bằng API).
