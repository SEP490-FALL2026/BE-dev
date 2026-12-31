# PLAN Đợt 7, phần B — CI nhanh hơn, không bỏ test

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) mục 3 (B1 → B5), `VD-7B*`, `MUT-7B*` cùng lúc.

- **Bản:** 0.5 (31/12/2026). Sửa theo ba lượt soát: [egm/04](egm/04-ci-main-0.2-codex-astra-2026-12-31.md), [egm/05](egm/05-ci-light-readiness-0.3-opus-2026-12-31.md), [egm/07](egm/07-ci-readiness-0.4-opus-2026-12-31.md) (0 Critical, 7 Required, đều sửa bằng chữ).
- **Owner đã chốt (`D31-1`):** nhanh hơn, vẫn chạy đủ mọi test và luồng; làm sớm, không chờ dữ liệu demo.
- **Mục tiêu:** một lượt CI đầy đủ dưới 25 phút.
- **Hiện nay**, lượt `52713959741` (`int/d6` `e0a3368d0`): ba nhóm tích hợp 32, 37 và **43 phút**; `integration-release-clock` 16; `quality` 15; `http-contract` 8; `integration-inband` 5; `e2e-smoke` 2.
- **Cách làm:** chia tệp test theo thời gian đã đo thay cho mã băm tên tệp; bốn nhóm, mỗi nhóm bốn luồng. Repo công khai nên máy GitHub có bốn nhân, 16 GB; nay chỉ dùng hai luồng.
- **Ước tính** (792 tệp, 12.678 giây test, chậm thêm 1,37 lần khi chạy bốn luồng): mỗi nhóm khoảng 18 phút test cộng 2 → 3 phút cài đặt, tức 20 → 21 phút.
- **Không làm:** gộp suite seed (B3 việc 3), bộ nhớ đệm biên dịch của Jest (B3 việc 4).

## Ba điểm Owner đã chọn (`D31-7` → `D31-9`, `D31-15`)

| # | Chuyện gì | Đã chốt |
| --- | --- | --- |
| 1 | PR **chỉ sửa tài liệu** có phải chạy trọn 21 phút không | **Không:** chỉ chạy `quality`, HTTP và (mới) E2E; không chạy tích hợp, không chạy năm luồng. Mọi PR đụng thứ khác thì chạy trọn bộ |
| 2 | Test đi trọn năm luồng (`pnpm test:flows`, khoảng 5 phút trên GitHub) nay chỉ chạy ở nightly, `e2e-smoke` chỉ chạy ở `main` và chạy tay | **Đưa cả hai vào mọi PR** có tệp khác `.md`, chạy song song. Ở `main`, `flows` đỏ thì **không phát hành** (`D31-15`) |
| 3 | Bốn luồng không ổn định sau khi đo thật | Dừng, báo Owner số đo. **Không** tự hạ xuống ba luồng |

## Ràng buộc chung

- Nhánh `ci/d7-speed` tách từ `origin/int/d6-dev`, làm được ngay, không chung tệp với R2 của Bảo. Điều phối review rồi mới gộp vào `int/d6-dev`, đưa sang `int/d6`.
- _Luồng_ trong PLAN này có hai nghĩa: **tiến trình** (`--maxWorkers=4`) và **luồng nghiệp vụ** (`flows`). _Release-clock_: các suite phải chạy ở đồng hồ 26/12/2026.
- **SHA gốc phải xanh ở đúng ngày chạy.** Chạy ngày 31/12 (giờ Việt Nam) thì bốn suite đỏ vì ngày: `budget-review-explanation`, `year-start-commitments`, `commitment-release-ledger-rule`, `transfer-grace-sweep-ledger`. Đỏ do ngày thì không sửa ở gói này, không coi là chập chờn: báo điều phối, chạy sang ngày khác.
- **Chung tệp với PLAN-SEED** (`nightly.yml`, `test/README.md`): gói gộp sau rebase và chạy lại nghiệm thu. Ca kiểm chỉ đọc phần thân job `integration`, không đọc cả tệp, vì job `seed-dates` của 7A dùng hai tiến trình.
- **Ghi SHA gốc và danh sách suite của từng loại chạy tại chính SHA đó trước Task 1.** Hai nhánh khác số tệp (`int/d6`: 792 tệp chia nhóm, 828 tệp tích hợp tất cả; `int/d6-dev` `698f2c6c0`: 786 và 822). So trước, sau luôn trên **cùng** nền mã; đưa sang `int/d6` thì lập lại danh sách.
- Được sửa: các tệp ở bảng dưới. Không sửa `src/`, không sửa tệp test nào trong `test/integration`, `test/http`, `test/flows`, `test/e2e`.
- Không đổi thời gian chờ của từng test, không thêm thử lại, không `continue-on-error`. Test chập chờn thì tìm nguyên nhân.
- Giữ nguyên `permissions`, `concurrency`, điều kiện của `deploy` và danh sách `needs` (**chỉ thêm `flows`**, `D31-15`), ngoại lệ `SKIP_DEPLOY_DEV`, tên các job.
- `_serial`, `*.timing-spec.ts` và phần tuần tự của release-clock vẫn chạy một luồng. **Không** đổi danh sách release-clock: hiện 15 suite (10 nâng cấp, 4 seed, 1 seed tuần tự); [PLAN-SEED](PLAN-SEED.md) Task 6 mới giảm xuống.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Ghi run ID và số phút vào `PROGRESS-D7-CI.md`.

## Tệp

| Tệp | Việc | Task |
| --- | --- | --- |
| `test/config/suite-shards.cjs`, `timed-sequencer.cjs`, `suite-seconds.json` | Tạo | 1 |
| `scripts/ci/update-suite-seconds.mjs`; `scripts/verify/suite-shards.test.mjs`, `update-suite-seconds.test.mjs` | Tạo | 1 |
| `test/config/timing-reporter.cjs`; `scripts/verify/timing-reporter.test.mjs` (mới) | Ghi tên và trạng thái từng test | 0 |
| `test/config/jest.integration.cjs`, `package.json` | Sửa | 1 |
| `.github/workflows/ci.yml`, `nightly.yml`; `scripts/verify/check-script-order.test.mjs` | Sửa | 0, 2, 3, 4 |
| `scripts/ci/affected-modules.mjs` ⟹ `scripts/ci/select-suites.mjs`; `scripts/verify/affected-modules.test.mjs` ⟹ `select-suites.test.mjs` | Đổi tên, viết gọn | 3 |
| `scripts/arch/module-edges.mjs` | Bỏ `dependentsOf` khi không còn ai gọi; giữ `moduleEdges` | 3 |
| `test/README.md`, `scripts/README.md`, `ARCHITECTURE.md` (dòng 132–133), `docs/guides/quy-trinh-code-ai.md` (dòng 92–95) | Sửa phần tả CI; cả chú thích ở `test/config/jest.flows.cjs:5`, `ci.yml:1–11`, `nightly.yml:3, 29`, `scripts/arch/module-edges.mjs:2` | 4 |

### Task 0: mốc trước

Hiện không nơi nào lưu tên từng test, nên không so được trước và sau.

- [ ] **Bước 1.** `timing-reporter.cjs`: tách `buildRow(rootDir, suite)`, xuất như `hookTimingsFile`; mỗi dòng thêm `cases: suite.testResults.map((t) => ({ name: t.fullName, status: t.status }))`. Thêm bước lưu artifact `test-timings-e2e` cho `e2e-smoke`. Test ở `timing-reporter.test.mjs`. Commit đầu tiên của nhánh.
- [ ] **Bước 2.** Chạy `gh workflow run ci.yml --ref ci/d7-speed` và `gh workflow run nightly.yml --ref ci/d7-speed -f ref=<SHA commit này>`; kiểm dòng checkout của nightly, vì thiếu `ref` thì nó test `dev`. Đó là **mốc trước**. Ghi SHA, run ID, và tải artifact về một thư mục ngoài repo vì GitHub sẽ xóa sau thời hạn.

### Task 1: chia nhóm theo thời gian

**`suite-shards.cjs`** — `assignShards(files: string[], seconds: Record<string, number>, shardCount: number): string[][]`, hàm thuần, quy tắc cố định:

- Trọng số là số giây đã đo; `0` là số đo hợp lệ. Tệp chưa có số đo lấy **trung vị** của số đo thuộc các tệp có trong `files` (mẫu chẵn lấy trung bình hai số giữa); không có số nào thì 1. Số đo của tệp không có trong `files` không được dùng.
- Xếp nặng trước; bằng nhau thì theo thứ tự mã ký tự của đường dẫn. Mỗi tệp vào nhóm đang nhẹ nhất; bằng nhau thì nhóm có chỉ số nhỏ nhất.
- Đường dẫn so với gốc repo, dấu `/`: xuất `suiteKey(rootDir, file, pathApi = path)`, trả `pathApi.relative(rootDir, file).split(pathApi.sep).join('/')`. Test gọi với `path.win32` và `path.posix`; bộ xếp dùng chính hàm này.

**`timed-sequencer.cjs`** — lớp kế thừa `Sequencer`:

- Lấy bằng `createRequire` theo chuỗi `jest` → `@jest/core` → `jest-config` → `@jest/test-sequencer`, dùng `.default`. Gói này không có ở `node_modules` gốc; không thêm phụ thuộc.
- `shard(tests, { shardIndex, shardCount })`: khóa của mỗi `Test` là `suiteKey(test.context.config.rootDir, test.path)`; đặt `this.sharded = true`; trả về **chính các đối tượng `Test`** của nhóm `shardIndex - 1`.
- `sort(tests)`: khi chạy có chia nhóm thì tệp nặng trước, cùng quy tắc trọng số. Không chia nhóm (`this.sharded` chưa đặt) thì gọi `super.sort`; Jest gọi `shard()` rồi `sort()` trên cùng một đối tượng. Test gọi cả hai trường hợp. Lý do: cấu hình `_serial` và `timing` kế thừa cấu hình tích hợp, thứ tự của chúng không được đổi.

**`update-suite-seconds.mjs <thư mục> --shards <n>`**, lệnh `pnpm ci:suite-seconds`. `n` bắt buộc, là số nhóm của lượt nguồn (lượt đầu là 3); phải có đúng artifact 1 → n:

- Chỉ đọc artifact có tên khớp `^test-timings-integration-[0-9]+$` (mẫu `*` còn dính `inband` và `release-clock`), tệp `integration.json`, `runner === 'integration'`, lấy `rows[].file` và `rows[].seconds`.
- Báo lỗi và **giữ nguyên** tệp cũ khi: thiếu nhóm, JSON hỏng, tệp lặp ở hai nhóm, số giây âm hoặc không hữu hạn, không có dòng nào. Tệp test không còn trong repo thì bỏ qua.
- Ghi khóa theo thứ tự tên, làm tròn một số lẻ. In ra các tệp chưa có số đo, so với danh sách của `jest --config test/config/jest.integration.cjs --listTests --json` khi `TEST_SKIP_RELEASE_CLOCK=1` (đúng tập được chia nhóm, 786 ở `698f2c6c0`); dùng cùng danh sách này để bỏ tệp không còn trong repo. So với mọi tệp tích hợp thì không bao giờ rỗng.

Các bước:

- [ ] **Bước 1.** `suite-shards.test.mjs` (`node --test`, nằm trong `pnpm test:scripts`):
  - `VD-7B3`: tệp chưa có số đo có mặt đúng một lần; số đo của tệp đã xóa, dù rất lớn, không đổi trung vị và không sinh tệp lạ.
  - Mọi `shardCount` từ 1 tới 6: hợp các nhóm bằng danh sách vào, không trùng.
  - `{ a: 10, b: 9, c: 2, d: 1 }`, hai nhóm ⟹ `[a, d]`, `[b, c]`. `{ a: 10, b: 10, c: 5, d: 5 }` ⟹ `[a, c]`, `[b, d]`.
  - Đảo thứ tự vào ⟹ cùng kết quả: bốn máy phải tự tính ra cùng một cách chia.
  - Đường dẫn Windows (`D:\repo\test\…`) và Linux ra cùng khóa.
- [ ] **Bước 2.** Đỏ vì chưa có tệp. Viết `assignShards`. Xanh.
- [ ] **Bước 3.** Viết `timed-sequencer.cjs`; khai `testSequencer` trong `jest.integration.cjs`.
- [ ] **Bước 4.** Viết `update-suite-seconds.mjs` và test cho từng trường hợp lỗi ở trên. Lấy số đo: `gh run download <run-id> --pattern 'test-timings-integration-*' --dir <thư mục>` rồi `pnpm ci:suite-seconds <thư mục> --shards 3`, từ **lượt `ci.yml` xanh của Task 0**, không lấy từ nhánh khác: ba suite `seed-calendar*` dài 365 → 506 giây, thiếu số đo của chúng thì một nhóm lên 25 phút. Lượt `52713289676` chỉ dùng để thử script khi SHA gốc còn là `698f2c6c0`. Đưa sang `int/d6` thì lấy lại. Ghi run ID vào PROGRESS.
- [ ] **Bước 5. Kiểm bằng Jest thật**, đặt trong `suite-shards.test.mjs`, theo mẫu `scripts/verify/check-script-order.test.mjs:132–163`: `TEST_SKIP_RELEASE_CLOCK=1`, một lần `--listTests --json` không chia, bốn lần với `--shard=1/4` → `4/4`. Từng nhóm bằng đúng kết quả của `assignShards`; tổng độ dài bằng danh sách không chia; giao từng cặp rỗng. Chỉ gọi thẳng `shard()` là chưa đủ: quên khai `testSequencer` vẫn xanh.
- [ ] **Bước 6.** Đột biến `MUT-7B1` → `7B4` đỏ. Commit.

### Task 2: bốn nhóm, bốn luồng

- [ ] **Bước 1.** (`MUT-7B5` thuộc task này.) Sửa ca _CI shard matrix…_ ở `check-script-order.test.mjs`, kiểm **riêng** `ci.yml` và `nightly.yml`: ma trận đúng `[1, 2, 3, 4]`, mẫu số 4, `--maxWorkers=4`, `fail-fast: false`, tên artifact, `TEST_SKIP_RELEASE_CLOCK` như nay ở từng tệp; HTTP của `ci.yml` bốn luồng. Đỏ.
- [ ] **Bước 2.** Sửa hai workflow. Bỏ `--passWithNoTests` khỏi nhóm tích hợp chạy trọn bộ: nhóm rỗng phải đỏ. `integration-release-clock` giữ nguyên.
- [ ] **Bước 3. Đo tài nguyên**, một lượt chạy tay `gh workflow run ci.yml --ref ci/d7-speed`. Ở nhánh thử, trước bước test chạy nền một vòng 5 giây ghi vào `reports/test-timings/resources.log` (gỡ trước nghiệm thu): `nproc`; `free -m`; `docker exec <postgres> psql -U ci_bootstrap -d postgres -XAtc "SELECT count(*), current_setting('max_connections') FROM pg_stat_activity"`; `docker exec <redis> redis-cli info clients`. Đo cả `integration` và `http-contract` (HTTP chỉ CPU, RAM).
  **Chạm trần** là một trong ba: cột `available` của `free -m` dưới 1 GB (không dùng cột `free`, vốn luôn thấp vì Linux dùng làm bộ nhớ đệm); kết nối PostgreSQL từ 90 trở lên; log có `too many clients`, `heap out of memory` hoặc tiến trình bị kill.
- [ ] **Bước 4.** Chạm trần hoặc chập chờn ⟹ ghi nguyên nhân và số đo vào GAP, **dừng**, báo điều phối. Được chạy thử năm nhóm ba luồng để so, không được nghiệm thu bằng cấu hình đó (`B5` đòi bốn luồng). Commit.

### Task 3: PR vào `dev` luôn chạy trọn bộ (`D27-17`)

- [ ] **Bước 1.** `select-suites.test.mjs`: giữ **đủ sáu tình huống** của `affected-modules.test.mjs`, đổi kỳ vọng theo luật mới, và ghi bảng cũ ⟹ mới vào PROGRESS:

| Tình huống | Nay | Mới |
| --- | --- | --- |
| Sửa một module | module đó và nơi dùng nó | `ALL`, `SERIAL`, `TIMING` |
| Sửa một test tích hợp; sửa `_serial` | thư mục đó; `SERIAL` | như trên |
| Sửa `src/core`, `prisma`, `test/support`, lockfile | tất cả | như trên |
| Sửa `.github/actions`, `scripts/build`, `nest-cli.json`, `src/cli` | tất cả | như trên |
| Một tệp loại trên lẫn trong thay đổi thường | tất cả | như trên |
| Chỉ sửa tài liệu | không chạy tích hợp | **giữ nguyên** |

  Thêm: danh sách trống, SHA gốc không tìm thấy ⟹ `ALL`; tệp `.md` ở bất kỳ đâu là tài liệu; tệp khác trong `docs/` (ví dụ mẫu JSON ở `docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/` mà test đọc) và `openapi.json` **không** phải tài liệu ⟹ `ALL`.
- [ ] **Bước 2.** `select-suites.mjs`: tài liệu là tệp có đuôi `.md`; mọi tệp thay đổi đều là tài liệu ⟹ `NONE`, còn lại ⟹ `ALL`. Đọc bằng `git diff --no-renames -z --name-only`: mặc định git gộp đổi tên (`src/x.ts` thành `docs/x.md` chỉ in tên sau) và bọc ngoặc kép tên có dấu. Script xuất `selectSuites(changed: string[]): 'ALL' | 'NONE'` (danh sách trống là `ALL`). Chạy trực tiếp thì in **ba** dòng: `ALL`, `SERIAL`, `TIMING` hoặc `NONE`, `NO-SERIAL`, `NO-TIMING`. `ci.yml` đọc cả ba bằng `sed -n 1p/2p/3p`; nhánh `main` và chạy tay đặt thẳng `PATHS=ALL SERIAL=SERIAL TIMING=TIMING`; thay cả đoạn `ci.yml:107–115`, vì chỗ đó đang gán `TIMING`, xóa mà không thay thì test đo giờ bị bỏ qua trong khi job vẫn xanh. Ca kiểm: hai nhánh đều gán `TIMING`. Job `select` giữ `fetch-depth: 0`, `BASE`, nhánh `SKIP_DEPLOY_DEV`, tên và các đầu ra; `main` và chạy tay luôn `ALL`. Các job tích hợp bỏ nhánh chạy theo `$PATHS`.
- [ ] **Bước 3. Không để lọt PR.** `pull_request.paths` thiếu tệp thì cả workflow không chạy, ví dụ PR chỉ sửa `nest-cli.json`. Bỏ `paths` của `pull_request`; `push` giữ danh sách như nay (khai thẳng, không còn `*watched`), thêm `nest-cli.json`.
- [ ] **Bước 4.** `e2e-smoke`: `if: needs.select.outputs.run == 'true'`. Thêm job `flows` vào `ci.yml`, chép cách chạy của `nightly.yml` (đồng hồ, seed) cho tới khi PLAN-SEED đổi, nhưng **bỏ** `with: ref` ở bước checkout: chép nguyên thì mọi PR và cả `main` đều test mã `dev`. Dùng lại neo `*postgres`, artifact tên `test-timings-flows`, `timeout-minutes: 20`. Ca kiểm: thân job `flows` ở `ci.yml` không chứa `inputs.ref`. `needs: select`, `if: needs.select.outputs.run == 'true' && needs.select.outputs.paths != 'NONE'`. `deploy.needs` thêm `flows`; ở `main`, `select` luôn trả `ALL` nên job này không bao giờ bị bỏ qua. Sửa ca ở `check-script-order.test.mjs:95` và danh sách job ở `:105–112`.
- [ ] **Bước 5.** Ca kiểm sự kiện × job đặt ở `check-script-order.test.mjs`: so nguyên văn dòng `if:` của từng job, và kiểm khối `pull_request` không có `paths`. Đúng bảng này:

| Sự kiện | `quality`, `http-contract`, `e2e-smoke` | `integration` ×4, `-inband`, `-release-clock` | `flows` | `deploy` |
| --- | --- | --- | --- | --- |
| PR vào `dev`, có tệp khác `.md` | có | có | có | không |
| PR vào `dev`, chỉ `.md` | có | không | không | không |
| Push `dev`, repo phát triển | như PR | như PR | như PR | không |
| Push `dev`, repo có `SKIP_DEPLOY_DEV` | không | không | không | không |
| Push `main` | có | có | có | có, khi mọi job xanh |
| Chạy tay | có | có | có | không |

  `git grep -n affected-modules` chỉ còn tài liệu lịch sử. `MUT-7B6`, `7B7` đỏ. Commit.

### Task 4: tài liệu, rồi nghiệm thu trên SHA cuối

- [ ] **Bước 1.** Từ lượt đo ở Task 2 và 3: `timeout-minutes` mỗi job bằng số đo lớn nhất cộng 50 %. Cập nhật bốn tệp tài liệu ở bảng tệp, chú thích số nhóm ở hai workflow và `jest.integration.cjs`; `test/README.md` ghi bảng số đo, cách chạy `ci:suite-seconds`, khi nào chạy lại (các nhóm lệch nhau quá năm phút). Gỡ bước đo tài nguyên. **Commit hết. SHA này là SHA nghiệm thu.**
- [ ] **Bước 2.** `VD-7B2`: ba lượt CI đầy đủ liền nhau trên **đúng SHA đó**, đều xanh, mỗi lượt dưới 25 phút tính từ lúc `select` bắt đầu tới job cuối xong. Ba lượt chạy **nối tiếp**, lượt sau bấm khi lượt trước xong, không có lượt CI nào khác của tổ chức đang chạy. Ghi riêng thời gian chờ máy của từng job (`startedAt` của job trừ `completedAt` của `select`); lượt nào có job chờ quá một phút thì chạy lại, không tính đạt hay trượt. Danh sách tệp chưa có số đo phải rỗng. Đỏ rồi tự xanh là chập chờn: tìm nguyên nhân, làm lại từ lượt đầu. Sửa bất kỳ tệp nào ở bảng tệp sau đó ⟹ chạy lại cả ba.
- [ ] **Bước 3.** `VD-7B1`: so `(runner, file, name, status)` của mốc ở Task 0 với lượt nghiệm thu, tính cả tên trùng trong một tệp. So `ci.yml` với `ci.yml`; riêng `flows` so nightly của Task 0 với job `flows` ở `ci.yml`. Test Node không qua reporter: đối chiếu bằng bảng sáu tình huống ở Task 3. Kết quả tách `passed`, `failed`, `pending`, `todo`. Không test nào mất, chạy hai lần hay mới bị bỏ qua. Tổng số bằng nhau là chưa đủ: `numTotalTests` tính cả test bị bỏ qua. Các test đang bị bỏ qua sẵn (một ở ngân sách, bốn ở kho đối tượng, chín ở `MF-2`, `MF-3`, một theo phiên bản Node) ghi lại, không sửa ở gói này; chín ca luồng thuộc gói 7C.
- [ ] **Bước 4.** Nightly đúng SHA: `gh workflow run nightly.yml --ref ci/d7-speed -f ref=<SHA>`; kiểm dòng checkout của **từng** job. Ba đột biến của `pnpm test:mutation` vẫn `KILLED`.
- [ ] **Bước 5.** Bằng chứng PR. `int/d6-dev` đang xung đột với `dev`, mà PR còn xung đột thì GitHub không chạy workflow. Điều phối tách nhánh từ `origin/dev`, `cherry-pick` các commit của gói, mở PR nháp, xem đủ job rồi đóng, không gộp. Ca chỉ `.md` trước khi gộp: trên nhánh tạm từ SHA nghiệm thu, commit một tệp `.md` rồi chạy `node scripts/ci/select-suites.mjs <SHA nghiệm thu> HEAD`, phải ra `NONE`; bằng chứng trên GitHub lấy từ PR tài liệu đầu tiên sau khi 7B đã vào `dev` (`quality`, `http-contract`, `e2e-smoke` chạy; các job tích hợp và `flows` bị bỏ qua), không chặn nghiệm thu gói.
- [ ] **Bước 6.** Phút máy: tổng thời lượng mọi job, so với ba lượt đầy đủ trước tối ưu, **cùng danh sách job**; ghi riêng phần tăng do `flows`, `e2e-smoke` và do PR nay chạy trọn bộ.

Nhánh `dev` hiện không có luật bắt buộc check nào (luật hiện có: _squash only_, bắt buộc qua PR, cấm xóa, cấm đẩy đè; kiểm 31/12), nên thêm nhóm thứ tư không làm kẹt PR. Không tự sửa luật nhánh.

## Xong khi

`VD-7B1` → `VD-7B3` có bằng chứng; bảy `MUT-7B` đỏ đúng test; ba run ID cùng một SHA; nightly đúng SHA; bảng GAP đã được trả lời; điều phối review đủ 16 dòng.
