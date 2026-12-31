# PLAN Đợt 7, phần B — CI nhanh hơn, không bỏ test

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) mục 3 (B1 → B5), `VD-7B*`, `MUT-7B*` cùng lúc.

- **Bản:** 0.3 (31/12/2026), bản nháp chờ Owner đọc. Sửa theo lượt soát 1 ([egm/04](egm/04-ci-main-0.2-codex-astra-2026-12-31.md): 6 Critical, 10 Required). Còn: bốn vòng nhẹ và readiness. Chưa giao code.
- **Owner đã chốt (`D31-1`):** nhanh hơn, vẫn chạy đủ mọi test và luồng; làm sớm, không chờ dữ liệu demo.
- **Mục tiêu:** một lượt CI đầy đủ dưới 25 phút.
- **Hiện nay**, lượt `52713959741` (`int/d6` `e0a3368d0`): ba nhóm tích hợp 32, 37 và **43 phút**; `integration-release-clock` 16; `quality` 15; `http-contract` 8; `integration-inband` 5; `e2e-smoke` 2.
- **Cách làm:** chia tệp test theo thời gian đã đo thay cho mã băm tên tệp; bốn nhóm, mỗi nhóm bốn luồng. Repo công khai nên máy GitHub có bốn nhân, 16 GB; nay chỉ dùng hai luồng.
- **Ước tính** (792 tệp, 12.678 giây test, chậm thêm 1,37 lần khi chạy bốn luồng): mỗi nhóm khoảng 18 phút test cộng 2 → 3 phút cài đặt, tức 20 → 21 phút.
- **Không làm:** gộp suite seed (B3 việc 3), bộ nhớ đệm biên dịch của Jest (B3 việc 4).

## Ba điểm chờ Owner chọn

| # | Chuyện gì | PLAN đang viết theo |
| --- | --- | --- |
| 1 | PR **chỉ sửa tài liệu** có phải chạy trọn 21 phút không | **Không:** như nay, chỉ chạy `quality`, HTTP, E2E. Mọi PR đụng thứ khác thì chạy trọn bộ |
| 2 | Test đi trọn năm luồng (`pnpm test:flows`, khoảng 2 phút) nay chỉ chạy ở nightly, `e2e-smoke` chỉ chạy ở `main` và chạy tay | **Đưa cả hai vào mọi PR**, chạy song song nên không làm lâu hơn |
| 3 | Bốn luồng không ổn định sau khi đo thật | Dừng, báo Owner số đo. **Không** tự hạ xuống ba luồng |

## Ràng buộc chung

- Nhánh `ci/d7-speed` tách từ `origin/int/d6-dev`, làm được ngay, không chung tệp với R2 của Bảo. Điều phối review rồi mới gộp vào `int/d6-dev`, đưa sang `int/d6`.
- **Ghi SHA gốc và danh sách suite của từng loại chạy tại chính SHA đó trước Task 1.** Hai nhánh khác số tệp (`int/d6`: 792 tệp chia nhóm, 828 tệp tích hợp tất cả; `int/d6-dev` `698f2c6c0`: 786 và 822). So trước, sau luôn trên **cùng** nền mã; đưa sang `int/d6` thì lập lại danh sách.
- Được sửa: các tệp ở bảng dưới. Không sửa `src/`, không sửa tệp test nào trong `test/integration`, `test/http`, `test/flows`, `test/e2e`.
- Không đổi thời gian chờ của từng test, không thêm thử lại, không `continue-on-error`. Test chập chờn thì tìm nguyên nhân.
- Giữ nguyên `permissions`, `concurrency`, danh sách `needs` và điều kiện của `deploy`, ngoại lệ `SKIP_DEPLOY_DEV`, tên các job.
- `_serial`, `*.timing-spec.ts` và phần tuần tự của release-clock vẫn chạy một luồng. **Không** đổi danh sách release-clock: hiện 15 suite (10 nâng cấp, 4 seed, 1 seed tuần tự); [PLAN-SEED](PLAN-SEED.md) Task 6 mới giảm xuống.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Ghi run ID và số phút vào `PROGRESS-D7-CI.md`.

## Tệp

| Tệp | Việc | Task |
| --- | --- | --- |
| `test/config/suite-shards.cjs`, `timed-sequencer.cjs`, `suite-seconds.json` | Tạo | 1 |
| `scripts/ci/update-suite-seconds.mjs`; `scripts/verify/suite-shards.test.mjs`, `update-suite-seconds.test.mjs` | Tạo | 1 |
| `test/config/jest.integration.cjs`, `package.json` | Sửa | 1 |
| `.github/workflows/ci.yml`, `nightly.yml`; `scripts/verify/check-script-order.test.mjs` | Sửa | 2, 3 |
| `scripts/ci/affected-modules.mjs` ⟹ `scripts/ci/select-suites.mjs`; `scripts/verify/affected-modules.test.mjs` ⟹ `select-suites.test.mjs` | Đổi tên, viết gọn | 3 |
| `scripts/arch/module-edges.mjs` | Bỏ `dependentsOf` khi không còn ai gọi; giữ `moduleEdges` | 3 |
| `test/README.md`, `scripts/README.md`, `ARCHITECTURE.md` (dòng 132–133), `docs/guides/quy-trinh-code-ai.md` (dòng 92) | Sửa phần tả CI | 4 |

### Task 1: chia nhóm theo thời gian

**`suite-shards.cjs`** — `assignShards(files: string[], seconds: Record<string, number>, shardCount: number): string[][]`, hàm thuần, quy tắc cố định:

- Trọng số là số giây đã đo; `0` là số đo hợp lệ. Tệp chưa có số đo lấy **trung vị** của số đo thuộc các tệp có trong `files` (mẫu chẵn lấy trung bình hai số giữa); không có số nào thì 1. Số đo của tệp không có trong `files` không được dùng.
- Xếp nặng trước; bằng nhau thì theo thứ tự mã ký tự của đường dẫn. Mỗi tệp vào nhóm đang nhẹ nhất; bằng nhau thì nhóm có chỉ số nhỏ nhất.
- Đường dẫn so với gốc repo, dấu `/`.

**`timed-sequencer.cjs`** — lớp kế thừa `Sequencer`:

- Lấy bằng `createRequire` theo chuỗi `jest` → `@jest/core` → `jest-config` → `@jest/test-sequencer`, dùng `.default`. Gói này không có ở `node_modules` gốc; không thêm phụ thuộc.
- `shard(tests, { shardIndex, shardCount })`: khóa của mỗi `Test` là `path.relative(test.context.config.rootDir, test.path)` đổi sang `/`; trả về **chính các đối tượng `Test`** của nhóm `shardIndex - 1`.
- `sort(tests)`: khi chạy có chia nhóm thì tệp nặng trước, cùng quy tắc trọng số. Không chia nhóm thì gọi `super.sort`. Lý do: cấu hình `_serial` và `timing` kế thừa cấu hình tích hợp, thứ tự của chúng không được đổi.

**`update-suite-seconds.mjs <thư mục>`**, lệnh `pnpm ci:suite-seconds`:

- Chỉ đọc artifact có tên khớp `^test-timings-integration-[0-9]+$` (mẫu `*` còn dính `inband` và `release-clock`), tệp `integration.json`, `runner === 'integration'`, lấy `rows[].file` và `rows[].seconds`.
- Báo lỗi và **giữ nguyên** tệp cũ khi: thiếu nhóm, JSON hỏng, tệp lặp ở hai nhóm, số giây âm hoặc không hữu hạn, không có dòng nào. Tệp test không còn trong repo thì bỏ qua.
- Ghi khóa theo thứ tự tên, làm tròn một số lẻ.

Các bước:

- [ ] **Bước 1.** `suite-shards.test.mjs` (`node --test`, nằm trong `pnpm test:scripts`):
  - `VD-7B3`: tệp chưa có số đo có mặt đúng một lần; số đo của tệp đã xóa, dù rất lớn, không đổi trung vị và không sinh tệp lạ.
  - Mọi `shardCount` từ 1 tới 6: hợp các nhóm bằng danh sách vào, không trùng.
  - `{ a: 10, b: 9, c: 2, d: 1 }`, hai nhóm ⟹ `[a, d]`, `[b, c]`. `{ a: 10, b: 10, c: 5, d: 5 }` ⟹ `[a, c]`, `[b, d]`.
  - Đảo thứ tự vào ⟹ cùng kết quả: bốn máy phải tự tính ra cùng một cách chia.
  - Đường dẫn Windows (`D:\repo\test\…`) và Linux ra cùng khóa.
- [ ] **Bước 2.** Đỏ vì chưa có tệp. Viết `assignShards`. Xanh.
- [ ] **Bước 3.** Viết `timed-sequencer.cjs`; khai `testSequencer` trong `jest.integration.cjs`.
- [ ] **Bước 4.** Viết `update-suite-seconds.mjs` và test cho từng trường hợp lỗi ở trên. Lấy số đo: `gh run download <run-id> --pattern 'test-timings-integration-*' --dir <thư mục>` rồi `pnpm ci:suite-seconds <thư mục>`, từ một lượt CI đầy đủ, xanh; ghi run ID vào PROGRESS.
- [ ] **Bước 5. Kiểm bằng Jest thật**, theo mẫu `scripts/verify/check-script-order.test.mjs:132–163`: `TEST_SKIP_RELEASE_CLOCK=1`, một lần `--listTests --json` không chia, bốn lần với `--shard=1/4` → `4/4`. Từng nhóm bằng đúng kết quả của `assignShards`; tổng độ dài bằng danh sách không chia; giao từng cặp rỗng. Chỉ gọi thẳng `shard()` là chưa đủ: quên khai `testSequencer` vẫn xanh.
- [ ] **Bước 6.** Đột biến `MUT-7B1` → `7B4` đỏ. Commit.

### Task 2: bốn nhóm, bốn luồng

- [ ] **Bước 1.** Sửa ca _CI shard matrix…_ ở `check-script-order.test.mjs`, kiểm **riêng** `ci.yml` và `nightly.yml`: ma trận đúng `[1, 2, 3, 4]`, mẫu số 4, `--maxWorkers=4`, `fail-fast: false`, tên artifact, `TEST_SKIP_RELEASE_CLOCK` như nay ở từng tệp; HTTP của `ci.yml` bốn luồng. Đỏ.
- [ ] **Bước 2.** Sửa hai workflow. Bỏ `--passWithNoTests` khỏi nhóm tích hợp chạy trọn bộ: nhóm rỗng phải đỏ. `integration-release-clock` giữ nguyên.
- [ ] **Bước 3. Đo tài nguyên**, một lượt chạy tay `gh workflow run ci.yml --ref ci/d7-speed`, với một bước đo chạy nền chỉ có ở nhánh thử (gỡ trước nghiệm thu): số nhân, RAM còn trống thấp nhất, số kết nối PostgreSQL cao nhất so với `max_connections`, `connected_clients` của Redis cao nhất. Bốn luồng, mỗi luồng một nhóm kết nối tối đa 10 và một kết nối riêng, tức khoảng 44, dưới mức 100 mặc định, nhưng suite mở nhiều app thì hơn.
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
- [ ] **Bước 2.** `select-suites.mjs`: tài liệu là tệp có đuôi `.md`; mọi tệp thay đổi đều là tài liệu ⟹ `NONE`, còn lại ⟹ `ALL`. Job `select` giữ `fetch-depth: 0`, `BASE`, nhánh `SKIP_DEPLOY_DEV`, tên và các đầu ra; `main` và chạy tay luôn `ALL`. Các job tích hợp bỏ nhánh chạy theo `$PATHS`.
- [ ] **Bước 3. Không để lọt PR.** `pull_request.paths` thiếu tệp thì cả workflow không chạy, ví dụ PR chỉ sửa `nest-cli.json`. Bỏ `paths` của `pull_request`; `push` giữ danh sách như nay (khai thẳng, không còn `*watched`).
- [ ] **Bước 4.** `e2e-smoke` chạy cả ở PR vào `dev`. Thêm job `flows` vào `ci.yml`, chép cách chạy của `nightly.yml` (đồng hồ, seed) cho tới khi PLAN-SEED đổi. `deploy.needs` **không** đổi.
- [ ] **Bước 5.** Ca kiểm sự kiện × job: PR vào `dev`, push `dev`, push `main`, chạy tay ⟹ đúng tập job. `git grep -n affected-modules` chỉ còn tài liệu lịch sử. `MUT-7B5` → `7B7` đỏ. Commit.

### Task 4: tài liệu, rồi nghiệm thu trên SHA cuối

- [ ] **Bước 1.** Từ lượt đo ở Task 2 và 3: `timeout-minutes` mỗi job bằng số đo lớn nhất cộng 50 %. Cập nhật bốn tệp tài liệu ở bảng tệp, chú thích số nhóm ở hai workflow và `jest.integration.cjs`; `test/README.md` ghi bảng số đo, cách chạy `ci:suite-seconds`, khi nào chạy lại (các nhóm lệch nhau quá năm phút). Gỡ bước đo tài nguyên. **Commit hết. SHA này là SHA nghiệm thu.**
- [ ] **Bước 2.** `VD-7B2`: ba lượt CI đầy đủ liền nhau trên **đúng SHA đó**, đều xanh, mỗi lượt dưới 25 phút từ job đầu tới job cuối. Đỏ rồi tự xanh là chập chờn: tìm nguyên nhân, làm lại từ lượt đầu. Sửa bất kỳ tệp nào ở bảng tệp sau đó ⟹ chạy lại cả ba.
- [ ] **Bước 3.** `VD-7B1`: đối chiếu trước, sau theo **loại chạy, đường dẫn, tên đầy đủ từng test**, tách `passed`, `failed`, `pending`, `todo`. Không test nào mất, chạy hai lần hay mới bị bỏ qua. Tổng số bằng nhau là chưa đủ: `numTotalTests` tính cả test bị bỏ qua. Các test đang bị bỏ qua sẵn (một ở ngân sách, bốn ở kho đối tượng, chín ở `MF-2`, `MF-3`, một theo phiên bản Node) ghi lại, không sửa ở gói này; chín ca luồng thuộc gói 7C.
- [ ] **Bước 4.** Nightly đúng SHA: `gh workflow run nightly.yml --ref ci/d7-speed -f ref=<SHA>`; kiểm dòng checkout của **từng** job. Ba đột biến của `pnpm test:mutation` vẫn `KILLED`.
- [ ] **Bước 5.** Một PR thật vào `dev` để thấy đủ job của Task 3 (điều phối mở, sau khi review).
- [ ] **Bước 6.** Phút máy: tổng thời lượng mọi job, so với ba lượt đầy đủ trước tối ưu, **cùng danh sách job**; ghi riêng phần tăng do `flows`, `e2e-smoke` và do PR nay chạy trọn bộ.

Nhánh `dev` hiện không có luật bắt buộc check nào (chỉ có luật _squash only_, kiểm 31/12), nên thêm nhóm thứ tư không làm kẹt PR. Không tự sửa luật nhánh.

## Xong khi

`VD-7B1` → `VD-7B3` có bằng chứng; bảy `MUT-7B` đỏ đúng test; ba run ID cùng một SHA; nightly đúng SHA; bảng GAP đã được trả lời; điều phối review đủ 16 dòng.
