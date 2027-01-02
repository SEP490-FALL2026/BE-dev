# Tests

Unit test nằm cạnh source; `test/` chứa các tầng còn lại và helper của chúng. Thiết kế:
[be-test-architecture-redesign](../docs/workspace/items/be-test-architecture-redesign/spec.md). Danh mục harness và cơ
chế database dùng riêng: [test/support/README.md](support/README.md).

## Năm tầng, mỗi tầng một mục đích

| Tầng                           | Ở đâu                                               | Chứng minh                                                                               | Không làm                             | Lệnh                                  |
| ------------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------- |
| Unit                           | `src/**/*.spec.ts`                                  | policy thuần, mapper, schema DTO, guard/pipe riêng lẻ                                    | không Nest app, không DB              | `pnpm test`                           |
| Gate tĩnh                      | `test/gates/*.gate-spec.ts`                         | kiến trúc, OpenAPI, lệnh vận hành, migration, compose                                    | không chạy app                        | `pnpm test:gates`                     |
| HTTP contract                  | `test/http/<module>/*.http-spec.ts`                 | guard, khai quyền, validate, mã lỗi, envelope, OpenAPI                                   | không DB (repo/port giả khi cần)      | `pnpm test:http`                      |
| Integration                    | `test/integration/<module>/*.integration-spec.ts`   | ràng buộc DB, SQL của repo, transaction, khóa, đồng thời, role H7, CLI                   | không đi qua HTTP chỉ để dựng dữ liệu | `pnpm test:integration`               |
| Integration theo mốc phát hành | [10 suite đã chọn](config/release-clock-suites.cjs) | phát lại lịch sử nâng cấp trên runner ngày 26/12/2026                                    |                                       | `pnpm test:integration:release-clock` |
| E2E smoke                      | `test/e2e/*.e2e-spec.ts`                            | vài hành trình nghiệp vụ qua HTTP + PostgreSQL thật                                      | không kiểm từng nhánh lỗi             | `pnpm test:e2e`                       |
| Main flows                     | `test/flows/*.flow-spec.ts`                         | 5 main flow qua API thật, đăng nhập thật theo vai, dataset seed, đồng hồ điều khiển được | không mock bước                       | `pnpm test:flows`                     |

Script trong `scripts/**/*.test.mjs` chạy bằng `pnpm rules:test` và `pnpm test:scripts`. Chưa có browser suite.

**Chọn tầng:** quyết định thuần → unit. Ai được gọi route, input nào bị từ chối, lỗi map ra mã nào → HTTP contract. Điều
chỉ PostgreSQL chứng minh được (ràng buộc, khóa, transaction hoàn tác, quyền role) → integration. Một luồng nghiệp vụ
nối nhiều module chạy được từ đầu tới cuối → một bước trong E2E smoke, không thêm file mới cho mỗi nhánh.

## Main flows (`pnpm test:flows`)

Runner riêng cho suite E2E của 5 main flow ([spec](../docs/workspace/items/e2e-main-flows-suite/spec.md)): cần `TEST_DATABASE_ADMIN_URL` như integration; global setup migrate một mẫu, **seed đầy đủ bằng `runSeed` qua HTTP** thành mẫu thứ hai, mỗi file flow clone mẫu seed và dựng app với mọi `*Sweeper` tắt. Đăng nhập thật theo mã người trong dataset (`NV-DEV3`, `NV-ENGH`, `NV-CEO`…, `NV-SA`), `Date` giả riêng trong tiến trình (`FlowClock`, chỉ tiến), job chạy tay (`clock.sweep(tên)`). Thay thế duy nhất ngoài BE: `FakeObjectStorage` cho bytes tệp. Không thuộc `pnpm check`; chạy ở job `flows` của `ci.yml` (mọi PR/push có tệp khác `.md`, `main`, `workflow_dispatch`) và `nightly.yml` (Chủ nhật 02:00 VN, hoặc `workflow_dispatch`), đo local khoảng 1 phút 40 giây cả lượt và ~5 phút trên CI. Dataset là `shared-demo-v5`: mỗi flow chọn người, phòng và thuê bao của nó theo [bảng của fixture](../src/cli/seed/fixture/shared-demo-v5/README.md), không đếm toàn bảng (dataset đã có sẵn Request, tác vụ thu hồi, hồ sơ nghỉ việc của riêng nó) và một file chỉ dựng một app. Harness: [support/flows](support/flows).

## Chạy

```bash
pnpm test                                    # unit, song song
pnpm test -- src/modules/budgets             # một thư mục / một file
pnpm test:gates
pnpm test:http                               # song song, một app Nest mỗi file
pnpm test:http -- test/http/organization     # một module
pnpm test:integration                        # song song, mỗi file một database riêng
pnpm test:integration -- test/integration/requests --maxWorkers=4
pnpm test:integration:serial                 # test/integration/_serial: role cluster, chạy tuần tự
pnpm test:integration:timing                 # *.timing-spec.ts: giới hạn thời gian thực, chạy tuần tự
pnpm test:integration:release-clock          # trên runner đồng hồ 26/12/2026, 10 suite nâng cấp
pnpm test:e2e                                # tuần tự
pnpm test:flows                              # 5 main flow: dataset seed 1 lần/lượt, tuần tự
pnpm test:flows -- -t "@D1"                  # chỉ kịch bản thuộc Đợt 1 (tag trong tên describe/it)
pnpm test:flows -- test/flows/mf4-budget     # một flow
pnpm test:discovery                          # mọi spec thuộc đúng một runner
```

Mỗi runner ghi `reports/test-timings/<runner>.json` (thời gian từng file, số test) và in 10 file chậm nhất. Runner
integration (cả timing, `_serial`) và E2E ghi thêm `beforeAll` dài nhất của mỗi file (`beforeAllSeconds`) và tóm tắt
p50/p90/p99/max, đo theo sự kiện hook của Jest (`test/config/timing-environment.cjs`). File chậm là dữ liệu để sửa, không
đoán.

## Database cho integration và E2E

Cần một PostgreSQL 17 **riêng cho test** ở `localhost`, một role thường `LOGIN CREATEDB` (không superuser), và biến môi
trường của tiến trình (test không đọc `.env`):

```powershell
docker run --name slm-test-db -d -p 127.0.0.1:55432:5432 -e POSTGRES_USER=ci_bootstrap -e POSTGRES_PASSWORD=ci-bootstrap-only -e POSTGRES_DB=postgres postgres:17-alpine -c fsync=off -c synchronous_commit=off -c full_page_writes=off
docker exec slm-test-db pg_isready -U ci_bootstrap -d postgres   # chờ tới khi exit 0
docker exec slm-test-db psql -X -U ci_bootstrap -d postgres -v ON_ERROR_STOP=1 -c "CREATE ROLE ci_integration LOGIN NOSUPERUSER CREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD 'ci-integration-only';"
$env:TEST_DATABASE_ADMIN_URL = 'postgresql://ci_integration:ci-integration-only@127.0.0.1:55432/postgres'
$env:TEST_DATABASE_BOOTSTRAP_URL = 'postgresql://ci_bootstrap:ci-bootstrap-only@127.0.0.1:55432/postgres'   # chỉ _serial cần
pnpm build; $env:TEST_CLI_RUNTIME = 'dist'   # tùy chọn: suite CLI chạy dist/cli.js thay vì ts-node (như CI)
pnpm test:integration; pnpm test:integration:timing; pnpm test:integration:serial
docker rm -f slm-test-db
```

`fsync`/`full_page_writes` tắt vì server dùng một lần: mỗi file sao và xóa một database, ghi đĩa từng trang chỉ làm
chậm; hành vi SQL không đổi. CI làm tương tự trong `.github/actions/test-database`. Không đặt `TEST_CLI_RUNTIME` thì
suite CLI biên dịch mã nguồn bằng ts-node mỗi lần gọi (luôn đúng code đang sửa, nhưng chậm); đặt `dist` thì phải
`pnpm build` trước.

Các integration test Redis dùng container riêng với tiền tố khóa riêng cho từng fixture:

```powershell
docker run --name slm-test-redis -d -p 127.0.0.1:56379:6379 redis:8-alpine --maxmemory-policy noeviction
docker exec slm-test-redis redis-cli ping
$env:TEST_REDIS_URL = 'redis://127.0.0.1:56379'
pnpm test:integration --runInBand test/integration/platform/redis-harness.integration-spec.ts
```

Trên CI, thiếu `TEST_REDIS_URL` làm các test Redis báo lỗi. Fixture chỉ xóa khóa theo tiền tố của chính nó.

- Lượt chạy migrate **một lần** vào database mẫu; mỗi file sao một database riêng từ mẫu, nên các file chạy song song
  được. File đụng tài nguyên chung của cả cluster (tạo role H7, dùng superuser) nằm ở `test/integration/_serial/`.
- File mà kết quả phụ thuộc giới hạn thời gian ngắn (một lời gọi kết thúc trong timeout đã cấu hình, vài giây) đặt cạnh
  module với đuôi `*.timing-spec.ts` và chạy tuần tự sau lượt song song: bên cạnh worker khác, phép đo đo tải của máy
  chứ không đo code. Gate `parallel-safety` chặn `expect(elapsed).toBeLessThan(...)` ở file khác.
- `afterAll` đóng app/pool rồi mới xóa database của file; một lượt sạch không để lại `slm_<random>_test` nào.
- Một file trong `test/integration`, `test/http`, `test/e2e` tối đa **800 dòng** (gate `test-size`, không có danh sách ngoại lệ). Dài hơn
  thì tách theo use case: phần dựng chung (kiểu wire, lịch, app, tài khoản, các lời gọi) thành lớp harness ở `test/support/`
  (`department-harness.ts`, `account-management-http-harness.ts`...), mỗi file mới có `beforeAll` riêng và tự dựng harness; kiểm
  tra số `it`/`test` trước và sau để không mất ca nào.
- Không trỏ tới database dùng chung hay dữ liệu thật. Cơ chế và chẩn đoán khi dọn lỗi:
  [support guide](support/README.md).

## Viết test HTTP contract

```ts
let app: INestApplication<App>;
beforeAll(async () => {
  app = await createHttpContractApp(); // test/support/http-contract-app.ts
});
afterAll(() => app.close());

it('refuses an employee with 403', async () => {
  const caller = bearer(principal(['EMPLOYEE']));
  await request(app.getHttpServer()).get('/api/v1/cost-centers').set('Authorization', caller).expect(403);
});
```

- Danh tính nằm trong token (`bearer(principal(...))`), nên một app phục vụ mọi vai. **Không** dựng app trong `it`,
  `test`, `beforeEach`, `afterEach` — `pnpm test:discovery` chặn. Cần provider khác:
  `createHttpContractApp({ overrides })` trong một `describe` riêng với `beforeAll` riêng.
- `UNAVAILABLE_TOKEN` cho ca xác thực không sẵn sàng (503). Đọc body bằng `bodyOf(response)` (`support/api-body.ts`).
- Thêm API: cập nhật `support/api-coverage-manifest.ts`; `test/http/platform/api-inventory.http-spec.ts` kiểm danh sách
  operation, summary và ví dụ OpenAPI; `openapi-export.http-spec.ts` so đúng byte `openapi.json`.

## Viết test integration

- `createHttpTestApp()` (`support/http-test-app.ts`) dựng toàn bộ app trên database riêng của file, trả
  `{ app, sql, close }`. Dùng HTTP khi chính ánh xạ HTTP ↔ DB là điều cần chứng minh; dựng dữ liệu nền bằng harness hoặc
  SQL đúng ràng buộc, không bằng chuỗi request dài.
- Mật khẩu: ngoài `test/integration/identity-access/`, app test băm bằng Argon2id tham số rẻ nhất
  (`support/fast-password-hasher.ts`, chọn bởi `config/integration-setup.cjs`); suite identity-access giữ tham số
  production. Ép một lựa chọn: `createHttpTestApp({ passwordHasher: 'production' })`.
- Thời gian chờ: app test chờ mở kết nối và chờ bắt đầu transaction tối đa 15 s, chờ trả lời một truy vấn 30 s
  (`config/integration-setup.cjs`); kết nối của harness 15 s — máy bận có thể mất vài giây cho kết nối đầu tới database
  vừa clone. Suite chứng minh giới hạn production (`*.timing-spec.ts`) tự truyền giá trị của nó
  (`createHttpTestApp({ env })`, `testConfig(...)`).
- Đồng hồ: thời điểm app ghi (Prisma `@default(now())`, `new Date()`) theo đồng hồ của tiến trình Node; PostgreSQL trong
  Docker Desktop có đồng hồ riêng, chậm hơn vài ms khi máy bận. SQL viết thẳng không đặt `now()` cạnh cột app đã ghi
  (`GREATEST(now(), held_from)`), và mốc "mọi thứ đã commit" lấy đồng hồ muộn hơn trong hai.
- Đồng thời/khóa: giữ khóa ở một kết nối `pg` riêng và chờ `pg_locks` thấy người chờ; không dùng `sleep` để ép thứ tự.
- Chạy lệnh vận hành thành tiến trình con qua `support/cli-process.ts` (`runCli`, `stopCliProcesses` trong `afterAll`);
  không import `child_process` ở chỗ khác.

## Quy tắc chung

- Test hành vi và failure case có ý nghĩa, không sao chép implementation; mock không chứng minh JWT, ràng buộc DB,
  storage hay retry của worker.
- Spec nằm đúng thư mục và hậu tố của runner; `test/support` và `test/config` không chứa spec; `test/support` không chứa
  assertion hay hook — gate [test-support-structure](gates/test-support-structure.gate-spec.ts) đọc bằng parser
  TypeScript.
- Spec được import file private của `src` khi cần chứng minh boundary nội bộ (ràng buộc, khóa, provider DI); di chuyển
  file trong `src` phải cập nhật import đó cùng lúc.
- Unit spec dài thì tách theo use case; harness có kiểu đặt ở `test/support/`.

## CI

| Sự kiện                        | Chạy                                                                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR/push `dev` (có tệp ≠ `.md`) | `quality` (`pnpm check`), `http-contract` (`--maxWorkers=4`), 4 shard `integration` đầy đủ (`--maxWorkers=4`), `integration-inband` (timing + `_serial`), `integration-release-clock`, `e2e-smoke`, `flows` |
| PR/push `dev` (chỉ `.md`)      | `quality`, `http-contract`, `e2e-smoke`; bỏ qua các job `integration*` và `flows`                                                                                                                           |
| push `main`                    | bộ đầy đủ như trên; `deploy` chỉ chạy khi mọi job test (kể cả `flows`) xanh                                                                                                                                 |
| `workflow_dispatch`            | bộ đầy đủ (kể cả `e2e-smoke`, `flows` và `integration-release-clock`)                                                                                                                                       |
| Chủ nhật 02:00 VN (`dev`)      | 4 shard `integration` đầy đủ + timing + `_serial` + E2E + `integration-release-clock` + `flows` + mutation + `seed-dates` (`nightly.yml`), lưu báo cáo thời gian                                            |

PR chỉ chạy khi đích là `dev` (khối `pull_request` không đặt `paths` để không bỏ lọt tệp cấu hình như `nest-cli.json`);
push `main` chạy đầy đủ và chặn `deploy` nếu bất kỳ job nào đỏ. Push `dev` ở repo deploy `WDP301-FA26-GR8/BE` chỉ chạy
`select` rồi bỏ qua các job test; repo phát triển vẫn chạy bình thường. Chỉ run PR cũ bị hủy khi có run PR mới; mỗi run
push và `workflow_dispatch` có nhóm `concurrency` riêng nên không bao giờ bị hủy hay bỏ khỏi hàng đợi.

Phát hiện thay đổi chỉ tài liệu: `scripts/ci/select-suites.mjs` (đọc `git diff --no-renames -z --name-only`; mọi tệp
đều kết thúc bằng `.md` ngoài `src/cli/seed/fixture/` ⟹ `NONE`/`NO-SERIAL`/`NO-TIMING`, bất kỳ tệp khác kể cả `.md`
dưới `src/cli/seed/fixture/`, JSON trong `docs/` hay `openapi.json` ⟹ `ALL`/`SERIAL`/`TIMING`). Chạy local không thay
kết quả GitHub Actions.

**Chia 4 shard theo thời gian (`test/config/timed-sequencer.cjs` + `test/config/suite-seconds.json`).** Các suite
integration song song (`TEST_SKIP_RELEASE_CLOCK=1`) được xếp nặng trước vào nhóm nhẹ nhất theo thời gian đã đo, nên
tổng giây **dự kiến** của 4 nhóm cân nhau (`3539,0–3539,1 s` trên 801 suite, chênh dự kiến `0,1 s`; thay vì lệch
`> 12` phút khi chia theo tên tệp). Chênh **thực đo** giữa các nhóm trên GitHub có thể tới **6,8 phút** do tốc độ máy
runner khác nhau (ví dụ lượt `52974538046`: nhanh nhất `710 s`, chậm nhất `1118 s`, lệch `408 s`). Tệp mới chưa có số
đo nhận trung vị của các tệp hiện có và vẫn chạy đúng một lần. Cả `jest.integration.cjs` và `jest.http.cjs` đặt
`workerIdleMemoryLimit: '2048MB'` để 4 worker tái chế bộ nhớ giữa các tệp; ở một lượt đo (`52970542993`) trên runner
16 GB, RAM trống (`available`) luôn trên 3 GB.

- **Cập nhật số đo:** tải artifact `test-timings-integration-*` từ một lượt `ci.yml` xanh đầy đủ rồi chạy:
  ```bash
  gh run download <run-id> --pattern 'test-timings-integration-*' --dir <thư-mục-ngoài-repo>
  pnpm ci:suite-seconds <thư-mục-ngoài-repo> --shards 4
  ```
- **Khi nào chạy lại:** khi tổng giây **dự kiến** giữa các nhóm lệch nhau quá **60 giây**, hoặc khi còn bộ test chưa
  có số đo (`Unmeasured suites > 0`).

Job `integration-release-clock` chạy 10 suite nâng cấp ở `2026-12-26 05:00` UTC; 5 suite seed và job `flows` đã chuyển
về đồng hồ thật (Đợt 7A). Từ 01/01/2027, chạy tay 10 suite nâng cấp này với đồng hồ thật sẽ đỏ; xem kết quả ở job riêng
trên GitHub Actions. CI đặt `TEST_SKIP_RELEASE_CLOCK=1` ở `integration` và `integration-inband` để chuyển đúng 10 suite
sang job riêng. Lệnh chạy tay và `pnpm test:discovery` vẫn tìm đủ suite khi biến này chưa đặt. Job `seed-dates` trong
`nightly.yml` nạp và kiểm lại dữ liệu demo ở ba ngày tháng 1 (`2027-01-02`, `2027-01-08`, `2027-01-31`) bằng
`./.github/actions/test-clock`.

**Thời gian và `timeout-minutes`.** Quy tắc: `timeout-minutes` mỗi job = số đo lớn nhất + 50 %, làm tròn lên phút (sàn
tối thiểu 5 phút cho job khởi động ngắn như `select` và `e2e-smoke`). Số đo thực tế trên `ubuntu-latest` (4 vCPU, 16 GB
RAM; tính cả các lượt nghiệm thu 7B `52974538046`, `52977387811`, `52996320743`, nightly `52989464096`, lượt đo
`53079211760`, và các lượt đo Đợt 7A `53124872778`, `53132429714`, `53188882064`, `53222672824`, `53228101091`, nightly
`53228701486` sau khi đưa 5 suite seed về đồng hồ thật):

| Job (`ci.yml`)              | Đo lớn nhất                                      | `timeout-minutes`   |
| --------------------------- | ------------------------------------------------ | ------------------- |
| `quality`                   | `1122 s` (`18m42s`)                              | `29`                |
| `http-contract` (`4w`)      | `430 s` (`7m10s`)                                | `11`                |
| `integration` (`4 × 4w`)    | `1361 s` (`22m41s` / shard)                      | `35`                |
| `integration-inband`        | `581 s` (`9m41s` CI; `697 s` / `11m37s` nightly) | `15` (`18` nightly) |
| `integration-release-clock` | `219 s` (`3m39s` sau 7A)                         | `6`                 |
| `e2e-smoke`                 | `115 s` (`1m55s`)                                | `5`                 |
| `flows`                     | `329 s` (`5m29s`)                                | `9`                 |

Tổng thời gian tường một lượt CI đầy đủ (`select` bắt đầu → job cuối xong, không bị hàng đợi runner): **~18,5–19,9
phút** ở ba lượt nghiệm thu cũ (lượt đo `53079211760` chạy thực tối đa `19m16s`/shard, tổng tường `26m12s` do chờ
runner `7m04s` vì có lượt khác chạy song song; mục tiêu < 25 phút). Số gốc trước khi chia shard nằm ở
[nghiệm thu mục 11](../docs/reviews/foundation-oct/be-architecture-test-acceptance-2026-10-29/README.md#11-bằng-chứng-github-đọc-được-prompt-09-30102026)
và quy tắc ở [spec](../docs/workspace/items/be-test-architecture-redesign/spec.md#ngân-sách-thời-gian-ci-31102026-od-r8--b).
