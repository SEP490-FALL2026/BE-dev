| Vai EGM | Kết luận | Critical | Required | Nit |
|---|---|---:|---:|---:|
| egm-design | **CHƯA ĐẠT** | 2 | 3 | 0 |
| egm-codebase-details | **CHƯA ĐẠT** | 2 | 3 | 1 |
| egm-implementation-readiness | **CHƯA ĐẠT** | 2 | 4 | 0 |
| **Tổng cộng** | **CHƯA GIAO CODE** | **6** | **10** | **1** |

# Báo cáo EGM gói 7B — CI nhanh hơn

**Kết luận chung:** Phương án chia nhóm theo thời gian và tăng lên bốn worker khả thi về mặt kỹ thuật. Tuy nhiên, PLAN 0.2 còn những chỗ có thể khiến CI xanh dù thiếu test, đo sai số lượng test hoặc nghiệm thu trên SHA chưa chứa thay đổi cuối cùng.

Cần sửa tài liệu trước khi giao code. Giữ nguyên quyết định của Owner tại `D27-8`, `D27-9`, `D27-17` và `D31-1`.

## Phạm vi đã đọc

| Nội dung | Nguồn |
|---|---|
| Brief | `BRIEF-01-main.md`, đủ 14 dòng |
| PLAN | `PLAN-CI.md` bản 0.2, đủ 75 dòng |
| SPEC | `SPEC.md` bản 1.0, mục B1–B5, VD-7B1–VD-7B3, bảng MUT và các đoạn liên quan |
| Quyết định | `DECISIONS.md`, nhóm D27, D30, D31 |
| Tài liệu | Worktree `be-docs-coordinator`, HEAD `d0f76d322` |
| Mã đối chiếu | `origin/int/d6` tại `e0a3368d0a20276954b8f552d0a8de3721586752` |
| Persona | Đọc đủ `design_critic.md`, `codebase_details.md`, `implementation_readiness.md` |
| Quy tắc | `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, quy tắc tài liệu, sizing, hướng dẫn script, test và quy trình code AI |

Mã nguồn được đọc từ Git bằng `git show`, `git grep`, `git ls-tree`. Tôi không dùng mã nguồn của cây làm việc hiện tại để thay cho revision được giao.

---

# 1. egm-design — CHƯA ĐẠT

## D-01 | Critical | PR vào `dev` vẫn có thể không chạy CI

**Chỗ trong tài liệu:** PLAN dòng 58–62. SPEC dòng 128, B4.

Task 3 bỏ bước chọn module nhưng chưa bỏ bộ lọc đường dẫn của sự kiện PR.

**Bằng chứng**

- `.github/workflows/ci.yml:13–50` khai báo `pull_request.paths`.
- `.github/workflows/ci.yml:51–53` dùng lại danh sách đó cho `push`.
- `scripts/ci/affected-modules.mjs:23` coi `nest-cli.json` là thay đổi cần chạy toàn bộ.
- `git ls-tree` xác nhận `nest-cli.json` tồn tại, nhưng danh sách `paths` của CI không có tệp này.

Ví dụ, một PR vào `dev` chỉ sửa `nest-cli.json` có thể không khởi động workflow. Khi đó, job `select` không có cơ hội trả `ALL`.

GitHub xác nhận bộ lọc nhánh và đường dẫn phải cùng thỏa mãn thì workflow mới chạy. [GitHub Actions — Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onpushpull_requestpull_request_targetpathspaths-ignore).

**Chữ thay đề nghị**

> Task 3 bỏ `paths` của `pull_request` vào `dev`. Giữ danh sách đường dẫn của `push` bằng cách chuyển khai báo danh sách sang chính sự kiện `push`. Thêm test xác nhận PR chỉ đổi `nest-cli.json`, `.editorconfig` hoặc tài liệu vẫn khởi động CI đầy đủ. Giữ nguyên ngoại lệ `SKIP_DEPLOY_DEV` của sự kiện push.

---

## D-02 | Critical | PR vẫn thiếu E2E và chưa bảo đảm chạy đủ các luồng

**Chỗ trong tài liệu:** PLAN dòng 6, 58–62, 66–69. SPEC B1, B4, `VD-7B2`.

**Bằng chứng**

`.github/workflows/ci.yml:387–409` có điều kiện hiện hành của `e2e-smoke`.

```yaml
if: needs.select.outputs.run == 'true' && (github.ref == 'refs/heads/main' || github.event_name == 'workflow_dispatch')
```

Task 3 chưa yêu cầu sửa điều kiện này.

Ngoài ra:

- `nightly.yml:185–228` chạy `pnpm test:flows`.
- `nightly.yml:230–253` chạy `pnpm test:mutation`.
- `docs/guides/quy-trinh-code-ai.md:87–93` xác định CI đầy đủ bao gồm E2E.
- `DECISIONS.md:636,703` yêu cầu PR chạy trọn bộ, giữ mọi test và luồng.

Đếm từ revision được giao có **10 tệp E2E và 12 tệp flow**.

Ví dụ, sau khi thực hiện nguyên văn Task 3, PR vẫn có thể xanh dù toàn bộ 10 tệp E2E không chạy.

**Chữ thay đề nghị**

> PR vào `dev` chạy đầy đủ `quality`, `http-contract`, `integration`, `integration-inband`, `integration-release-clock`, `e2e-smoke` và các luồng nghiệp vụ theo `D31-1`. Sửa điều kiện `e2e-smoke` để nhận cả PR vào `dev`. Bổ sung bước chạy `test:flows` với đồng hồ phù hợp trước khi phần A hoàn thành. Giữ `mutation` trong nightly và ghi riêng bằng chứng các mutant bị bắt. Kiểm chứng bằng một PR thật ngoài ba lượt CI chạy tay.

Cần lập bảng sự kiện × job để người làm biết chính xác job nào phải chạy.

---

## D-03 | Required | Chưa chứng minh đủ tài nguyên cho bốn worker

**Chỗ trong tài liệu:** PLAN dòng 8–9, 55–56. SPEC B3 việc 2 và B5.

PLAN có phương án xử lý khi chạm trần nhưng chưa hướng dẫn cách phát hiện nguyên nhân.

### PostgreSQL

| Thành phần | Bằng chứng | Ảnh hưởng |
|---|---|---|
| Pool của Prisma | `src/infrastructure/database/prisma.service.ts:30–53` | Không truyền `max` |
| Pool PostgreSQL | `src/infrastructure/database/pg-pool.ts:123–130` | Dùng `new Pool(...)` |
| `pg-pool@3.14.0` | `pnpm-lock.yaml:8427`, thư viện `pg-pool/index.js:89` | Mặc định tối đa 10 kết nối mỗi pool |
| SQL riêng của fixture | `test/support/http-test-app.ts:90–91` | Thêm một kết nối |
| Test tranh chấp | `test/support/concurrency-harness.ts:47–49,112–125` | Thêm observer và các session giữ khóa |
| Cấu hình CI | `.github/actions/test-database/action.yml:14–22` | Chỉ điều chỉnh độ bền ghi, chưa điều chỉnh `max_connections` |

Ví dụ, bốn worker, mỗi worker có một app, một pool và một SQL client riêng, có thể đạt **44 kết nối** nếu các pool sử dụng hết giới hạn.

Đây chưa phải trần thực tế. Suite dựng nhiều app hoặc giữ nhiều session có thể dùng nhiều hơn. Pool cũng không nhất thiết mở đủ 10 kết nối ngay từ đầu.

### Redis

- `test/support/redis-harness.ts:41–67` mở admin client cho fixture.
- `src/infrastructure/queue/queue-producers.ts:27–36` tạo client của producer.
- `src/infrastructure/queue/queue-worker-factory.ts:22–33` tạo client cho worker.
- `test/integration/notifications/email-queue-delivery.integration-spec.ts:362–395` tạo thêm hai client phục vụ tình huống phục hồi worker.

Không thể suy ra số kết nối Redis tối đa chỉ từ số worker Jest.

### Bộ nhớ

- `ci.yml:144–147` đặt `--max-old-space-size=6144` riêng cho `quality`.
- Job integration và HTTP chưa có phép đo bộ nhớ trong workflow.
- `test/config/integration-setup.cjs:4–5` vẫn dùng tham số hash thật cho nhóm identity-access.
- `password-hasher.service.ts:16` đặt `memoryCost: 19_456`.

GitHub công bố runner Linux tiêu chuẩn của repo public có 4 CPU, 16 GB RAM, còn repo private có 2 CPU, 8 GB RAM. Cần xác nhận cấu hình thực của repo chạy thử. [GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).

**Chữ thay đề nghị**

> Trong lượt thử bốn worker, ghi số CPU khả dụng, RAM tổng, RAM còn thấp nhất, RSS cao nhất của các tiến trình Jest, mức sử dụng bộ nhớ container, số kết nối PostgreSQL cao nhất cùng `max_connections`, số Redis `connected_clients` cao nhất cùng `maxclients`. Ghi lỗi OOM, lỗi kết nối và timeout theo từng shard. Đo cả HTTP. Nếu chạm giới hạn, ghi nguyên nhân và kết quả thử lại vào GAP trước khi thay cấu hình.

---

## D-04 | Required | Phương án dự phòng trái điều kiện nghiệm thu

**Chỗ trong tài liệu:** PLAN dòng 56, 66. SPEC dòng 130.

PLAN cho phép hạ xuống ba worker, năm nhóm khi chạm giới hạn. SPEC B5 yêu cầu ba lượt liên tiếp ở bốn worker. `D31-1` cũng đã chốt dùng đủ bốn nhân.

Ví dụ, ba lượt chạy ở cấu hình `5 × 3` đều đạt 22 phút. Theo hướng dẫn dự phòng, người làm có thể tưởng đã hoàn thành. Theo B5, cấu hình này chưa đạt.

**Chữ thay đề nghị**

> Cấu hình nghiệm thu là bốn nhóm, bốn worker. Cấu hình năm nhóm, ba worker chỉ dùng để chẩn đoán tài nguyên và so sánh. Nếu cấu hình nghiệm thu không ổn định, ghi GAP và dừng nghiệm thu. Không tự đổi tiêu chí B5.

---

## D-05 | Required | Thiếu cách tính tổng phút máy

**Chỗ trong tài liệu:** PLAN dòng 7–9, 67. SPEC B4.

Ước tính thời gian của PLAN hợp lý về số học:

| Phép tính | Kết quả |
|---|---:|
| `12.678 × 1,37 ÷ 16 ÷ 60` | 18,09 phút test mỗi nhóm |
| Cộng cài đặt 2–3 phút | 20,09–21,09 phút |
| Khoảng còn lại đến mục tiêu | 3,91–4,91 phút |
| Tổng phút chạy test của bốn nhóm theo ước tính | 72,37 phút máy |

Tuy nhiên, tính tổng phút máy còn phải cộng chi phí setup, build, khởi tạo DB và các job khác. Mỗi shard mới có một lần setup và build riêng tại `ci.yml:250–264`.

PLAN chưa xác định mốc so sánh. PR trước đây chỉ chạy một phần thì không thể dùng trực tiếp làm mốc cho PR sau này chạy toàn bộ.

**Chữ thay đề nghị**

> Lấy ba lượt CI đầy đủ trước tối ưu làm mốc, ghi run ID và SHA. Với mỗi lượt, tính thời gian chờ từ job đầu bắt đầu đến job cuối kết thúc. Tính phút máy bằng tổng thời lượng từng job, gồm từng shard, setup và build. So sánh cùng danh sách job và cùng bộ test. Ghi riêng chi phí tăng do chuyển PR từ chạy chọn lọc sang chạy trọn bộ. Không dùng thời gian của shard lâu nhất thay cho tổng phút máy.

### Những điểm thiết kế đã kiểm và đúng

- Chia tệp dài trước vào nhóm nhẹ nhất là phương án hợp lý.
- Không cần sửa mã sản phẩm hoặc tăng timeout của từng test để thực hiện thuật toán.
- PostgreSQL và Redis được tạo riêng theo job. Bốn shard không cùng dùng một container PostgreSQL.
- Tách `_serial` và `*.timing-spec.ts` là cần thiết. `test/gates/parallel-safety.gate-spec.ts:4–13,81–95` đã bảo vệ một phần các điều kiện này.
- Hoãn cache biên dịch và không gộp suite seed phù hợp với phạm vi đã chốt.

---

# 2. egm-codebase-details — CHƯA ĐẠT

## C-01 | Critical | Số suite của nhánh bắt đầu khác số suite dùng để nghiệm thu

**Chỗ trong tài liệu:** PLAN dòng 7–10, 14, 67. SPEC dòng 5, 119.

Đã chạy:

```text
git rev-parse origin/int/d6
git rev-parse origin/int/d6-dev
git rev-list --left-right --count origin/int/d6-dev...origin/int/d6
git ls-tree -r --name-only origin/int/d6
git ls-tree -r --name-only origin/int/d6-dev
git diff --name-status --diff-filter=AD origin/int/d6-dev origin/int/d6 -- test/integration
```

Kết quả hai nhánh lệch **130 commit** theo `git rev-list`.

| Nhóm suite | `int/d6` `e0a3368d0` | `int/d6-dev` `698f2c6c0` |
|---|---:|---:|
| Integration song song trước khi loại release-clock | 806 | 800 |
| Integration thực sự chia shard | **792** | **786** |
| `_serial` thông thường | 13 | 13 |
| Timing | 8 | 8 |
| Release-clock song song | 14 | 14 |
| Release-clock tuần tự | 1 | 1 |
| **Tổng integration** | **828** | **822** |
| Unit | 1.281 | 1.280 |
| Gate | 20 | 19 |
| HTTP | 152 | 152 |
| E2E | 10 | 10 |
| Flows | 12 | 12 |
| **Tổng tệp Jest** | **2.303** | **2.295** |

Ví dụ, `test/integration/catalog/subscription-declaration-parity.integration-spec.ts` có ở `int/d6` nhưng chưa có ở revision `int/d6-dev` được kiểm.

Con số 792 trong PLAN đúng với mã đối chiếu. Nó không dùng được làm mốc bắt buộc cho mọi nhánh.

**Chữ thay đề nghị**

> Trước Task 1, ghi SHA gốc của `ci/d7-speed` và lập danh sách suite theo từng runner tại chính SHA đó. So sánh trước và sau trên cùng nền mã. Khi chuyển thay đổi sang `int/d6`, lập lại danh sách và nghiệm thu trên SHA tích hợp. Mốc `e0a3368d0` có 792 suite chia shard và 828 suite integration toàn bộ. Không dùng số cố định này cho revision khác.

---

## C-02 | Critical | Release-clock hiện vẫn có 15 suite

**Chỗ trong tài liệu:** PLAN dòng 14, 55.

PLAN viết:

> `integration-release-clock` giữ hai luồng, vì chỉ còn mười suite nâng cấp.

Khẳng định này sai với mã được giao và thứ tự triển khai của chính PLAN.

**Bằng chứng**

- `test/config/release-clock-suites.cjs:2–17` có 10 suite nâng cấp và 4 suite seed.
- `test/config/release-clock-suites.cjs:19` có thêm `seed-check-runtime` thuộc `_serial`.
- `test/config/run-release-clock.cjs:5–12` chạy 14 suite bằng hai worker, sau đó chạy một suite bằng `--runInBand`.
- `test/README.md:166–169` ghi đúng 15 suite.
- `PLAN-SEED.md:111–119` giao việc chuyển năm suite seed về đồng hồ thật cho Task 6 của phần A.
- PLAN-CI dòng 14 yêu cầu triển khai trước phần seed.

Đã kiểm tra cả 15 đường dẫn đều tồn tại trong Git.

**Chữ thay đề nghị**

> `integration-release-clock` giữ nguyên runner hiện hành. Trước khi phần A hoàn thành, chạy 10 suite nâng cấp và 4 suite seed với hai worker, sau đó chạy `seed-check-runtime` bằng `--runInBand`. Sau Task 6 của PLAN-SEED mới còn 10 suite nâng cấp. Gói 7B không thay đổi danh sách release-clock.

---

## C-03 | Required | Tổng số test hiện tại có thể bao gồm test bị bỏ qua

**Chỗ trong tài liệu:** PLAN dòng 9, 49, 67. SPEC B1, B5, `VD-7B1`, `VD-7B2`.

`test/config/timing-reporter.cjs:45–49` tính số test của mỗi tệp bằng:

```js
tests: suite.numPassingTests + suite.numFailingTests + suite.numPendingTests
```

Dòng 65 còn sử dụng `results.numTotalTests`.

Như vậy, tổng số test bằng nhau chưa chứng minh tất cả test đã chạy.

### Các trường hợp thực tế tìm thấy

| Tệp | Dòng | Hiện trạng |
|---|---|---|
| `test/integration/budgets/budget-cycle-deadline.integration-spec.ts` | 138–150 | Một `it.skip` cho BR-MF4-09 |
| `test/integration/platform/object-storage-real.integration-spec.ts` | 10–13, 45, 63, 97, 123 | Bốn test bị bỏ qua khi thiếu `TEST_OBJECT_STORAGE_ENDPOINT` |
| `test/flows/mf2-abrupt-departure.flow-spec.ts` | 44, 95, 126, 139, 165 | Năm `it.skip` |
| `test/flows/mf3-transfer.flow-spec.ts` | 69, 81, 99, 111 | Bốn `it.skip` |
| `test/http/platform/security-upgrade-regression.http-spec.ts` | 373, 437 | Một test phụ thuộc khả năng hỗ trợ Zstd của Node |

Không tìm thấy `TEST_OBJECT_STORAGE_ENDPOINT` trong các workflow hiện hành.

Đặc biệt, cả bốn ca trong `mf3-transfer.flow-spec.ts` đều đang `skip`. `D30-22` đã ghi nhận phần việc test MF-3 và nghỉ đột ngột thuộc gói 7C.

Đây là nợ có sẵn. Không quy lỗi cho 7B và không đề nghị sửa các tệp nghiệp vụ trong gói này.

**Chữ thay đề nghị**

> Ghi riêng `passed`, `failed`, `pending`, `todo` và danh sách test bị bỏ qua theo từng runner. Không phát sinh test bị bỏ qua mới. Đối chiếu các trường hợp có sẵn với revision gốc và ghi nợ đang thuộc gói khác. Không dùng riêng `numTotalTests` hoặc số tệp để kết luận mọi test đã chạy.

---

## C-04 | Required | Xóa `affected-modules.test.mjs` làm mất sáu test hiện hành

**Chỗ trong tài liệu:** PLAN dòng 6, 29, 62, 67. SPEC B2 và `VD-7B1`.

Đã xác nhận tệp này có sáu test tại `scripts/verify/affected-modules.test.mjs:9,17,22,37,51,56`.

Chúng được chạy bởi:

- `package.json:63` — `pnpm test:scripts`.
- `package.json:65` — `pnpm check`.
- `ci.yml:144–147` — job `quality`.

Trong đó có một test khẳng định thay đổi tài liệu không chạy integration. Kỳ vọng này sẽ hết hiệu lực sau `D27-17`.

Nếu chỉ xóa cả tệp, số lượng test Jest vẫn có thể giữ nguyên. Sáu test Node vẫn biến mất khỏi CI.

**Chữ thay đề nghị**

> Gỡ `affected-modules.mjs` khỏi CI. Chuyển sáu tình huống trong `affected-modules.test.mjs` thành sáu ca kiểm tra chính sách chạy đầy đủ mới. Giữ riêng từng tình huống và ghi bảng đối chiếu cũ → mới trong PROGRESS. Không xóa cả sáu ca khỏi mẫu số. Tách số lượng test Node khỏi số lượng test Jest.

---

## C-05 | Required | Thiếu chi tiết bắt buộc để nạp sequencer và chuẩn hóa đường dẫn

**Chỗ trong tài liệu:** PLAN dòng 36–38, 48–49.

### Kết quả kiểm tra phiên bản thực tế

| Thành phần | Phiên bản | Bằng chứng |
|---|---|---|
| Jest | 30.4.2 | `pnpm-lock.yaml:8003–8005` |
| `@jest/core` | 30.4.2 | `pnpm-lock.yaml:5247` |
| `jest-config` | 30.4.2 | `pnpm-lock.yaml:7749` |
| `@jest/test-sequencer` | **30.4.1** | `pnpm-lock.yaml:7754` |
| pnpm | 11.1.3 | `package.json:8`, `.github/actions/setup/action.yml:9` |

Đã kiểm bằng Node trực tiếp trên thư viện cài đặt:

- Resolve `@jest/test-sequencer` từ gốc trả `MODULE_NOT_FOUND`.
- Chuỗi `jest → @jest/core → @jest/test-sequencer` của PLAN resolve được.
- Module trả về đối tượng có khóa `default`.
- `default.prototype.shard` và `default.prototype.sort` đều là hàm.
- Chuỗi qua `jest-config` cũng resolve tới cùng thư viện.

`@jest/core` không khai báo trực tiếp `@jest/test-sequencer` trong lockfile. `jest-config` mới là dependency trực tiếp của nó.

### Chữ ký đúng

Theo `@jest/test-sequencer/build/index.d.ts:19–22,39–41,66–84,90–95`:

```ts
shard(
  tests: Array<Test>,
  options: { shardIndex: number; shardCount: number }
): Array<Test> | Promise<Array<Test>>;

sort(tests: Array<Test>): Array<Test> | Promise<Array<Test>>;
```

Jest truyền mảng đối tượng `Test`. Hàm `assignShards` trong PLAN nhận chuỗi. Người làm cần biết cách chuyển đổi và trả lại đúng đối tượng.

### Windows và Linux

`timing-reporter.cjs:46` dùng đường dẫn tương đối tính từ repo và đổi dấu phân cách thành `/`.

Đã thử trong bộ nhớ:

| Đầu vào | Khóa đúng |
|---|---|
| `D:\repo\test\integration\x.integration-spec.ts` | `test/integration/x.integration-spec.ts` |
| `/opt/repo/test/integration/x.integration-spec.ts` | `test/integration/x.integration-spec.ts` |

Tôi cũng đã gọi sequencer mặc định của Jest với danh sách 806 tệp lấy từ Git, mô phỏng hai hệ đường dẫn. Kết quả bốn nhóm giống nhau, lần lượt 202, 202, 201, 201 tệp. Không thiếu hoặc trùng đường dẫn.

Phép thử này xác nhận cách xử lý của thư viện hiện tại. Sequencer mới chưa tồn tại.

**Chữ thay đề nghị**

> Dùng `createRequire` theo chuỗi dependency `jest → @jest/core → jest-config → @jest/test-sequencer`, lấy `.default` làm lớp cha. Trong `shard` và `sort`, lấy khóa bằng `path.relative(test.context.config.rootDir, test.path).split(path.sep).join('/')`. Ánh xạ khóa về chính đối tượng `Test` đầu vào. `shardIndex` bắt đầu từ 1 nên lấy nhóm `[shardIndex - 1]`. Không trả mảng chuỗi cho Jest. Test cả đường dẫn Windows và Linux.

---

## C-06 | Nit | Tài liệu vận hành còn thiếu nơi cần cập nhật

**Chỗ trong tài liệu:** PLAN dòng 15, 21–30, 62.

Đã xác nhận:

- `ARCHITECTURE.md:132–133` vẫn mô tả `dev` chỉ chạy module bị ảnh hưởng.
- `docs/guides/quy-trinh-code-ai.md:92` vẫn nói PR vào `dev` chỉ chạy module bị ảnh hưởng.
- `scripts/README.md:72–82` yêu cầu ghi lệnh, đầu vào, đầu ra và test của script mới.
- `scripts/arch/graph.mjs:7` vẫn import `moduleEdges`.
- `scripts/arch/module-edges.mjs:35–53` có `dependentsOf`, hiện chỉ được bộ chọn module sử dụng.
- `test/config/jest.integration.cjs:23` còn chú thích CI chạy hai worker.
- `nightly.yml:29` còn chú thích ba shard.

**Chữ thay đề nghị**

> Bổ sung `scripts/README.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md` và `scripts/arch/module-edges.mjs` vào bảng tệp sửa. Cập nhật phần mô tả CI và lệnh mới. Giữ `moduleEdges`, kiểm tra nơi dùng rồi bỏ `dependentsOf` nếu không còn người gọi. Sửa chú thích số shard và worker ở cả hai workflow và cấu hình Jest.

### Những điểm codebase đã kiểm và đúng

| Khẳng định | Kết quả |
|---|---|
| Jest đang chia theo mã băm đường dẫn | **Đúng.** `@jest/test-sequencer/build/index.js:144–161` sử dụng SHA-1 của đường dẫn tương đối. |
| Có thể kế thừa sequencer mà không thêm dependency | **Đúng** với bộ dependency hiện tại. |
| `--listTests` có áp `--shard` | **Đúng**, khi truyền `--shard`. |
| `--listTests` không có `--shard` trả danh sách chưa chia | **Đúng.** |
| `pnpm test:scripts` nhận `suite-shards.test.mjs` | **Đúng.** `package.json:63`. |
| `ci.yml` hiện có ba shard, hai worker | **Đúng.** Dòng 237, 273. |
| `nightly.yml` hiện có ba shard, hai worker | **Đúng.** Dòng 27, 73. |
| HTTP hiện chạy hai worker | **Đúng.** `ci.yml:219`. |
| `_serial` và timing chạy một luồng | **Đúng.** `package.json:59–61`. |
| `test-timings-integration-*` là mẫu tên artifact hiện có | **Đúng**, nhưng mẫu này còn bắt cả inband và release-clock. |
| `seed-emergency-seat` có VD-26 | **Đúng.** `seed-emergency-seat.integration-spec.ts:18,88–172`. |
| Mốc SPEC cũ có 770 tệp integration song song trước khi loại release-clock | **Đúng** theo cây Git của `fa267af21`. |
| Run `52713959741` tương ứng `e0a3368d0` | **Có bằng chứng tài liệu** tại `REVIEW-D6-SUA-R1-2026-12-30.md:17`. Chưa đọc trực tiếp GitHub. |

---

# 3. egm-implementation-readiness — CHƯA ĐẠT

## R-01 | Critical | Bước kiểm đủ chưa chứng minh Jest thật đang chia đúng

**Chỗ trong tài liệu:** PLAN dòng 42–50. SPEC `VD-7B2`, `VD-7B3`.

PLAN yêu cầu so danh sách `--listTests` với hợp của bốn lần gọi trực tiếp `shard()`.

Cách này chưa đủ.

**Bằng chứng**

Trong `@jest/core/build/index.js:3380–3384,3408–3428`, thứ tự xử lý là:

1. Nạp sequencer từ cấu hình.
2. Gọi `shard()` nếu có `globalConfig.shard`.
3. Gọi `sort()`.
4. Nếu có `--listTests`, xuất danh sách.

Dòng 3423 còn dùng `new Set(...)` để loại đường dẫn trùng trong kết quả liệt kê.

Ví dụ, người làm viết đúng `TimedSequencer` nhưng quên khai báo `testSequencer` trong `jest.integration.cjs`. Bốn lần gọi trực tiếp vẫn đúng. Jest thật vẫn có thể dùng thuật toán cũ.

Repo đã có mẫu gọi Jest thật trong `scripts/verify/check-script-order.test.mjs:132–163`.

**Chữ thay đề nghị**

> Bước 4 chạy Jest thật bằng `execFileSync`, tái sử dụng cách gọi ở `check-script-order.test.mjs`. Đặt `TEST_SKIP_RELEASE_CLOCK=1`. Lấy một danh sách không có `--shard`, rồi lấy bốn danh sách với `--shard=1/4` đến `--shard=4/4`, đều có `--listTests --json --runInBand`. So từng nhóm với kết quả mong đợi của `assignShards`. Kiểm tổng độ dài, hợp, giao từng cặp và thứ tự. Kiểm trực tiếp mảng `Test` trước khi Jest loại trùng. Bỏ khai báo `testSequencer` phải khiến test đỏ.

Cần giữ phép kiểm trực tiếp thuật toán cho mọi `shardCount` từ 1 đến 6 như PLAN đã ghi.

---

## R-02 | Critical | Thứ tự nghiệm thu có thể xác nhận nhầm SHA

**Chỗ trong tài liệu:** PLAN dòng 64–69, 75.

Hiện Task 4 yêu cầu:

1. Chạy ba lượt CI cùng SHA.
2. So số test.
3. Sửa timeout và README.
4. Chạy nightly rồi commit.

Có hai vấn đề.

Thứ nhất, thay đổi timeout sau ba lượt CI làm cho SHA cuối khác SHA đã được nghiệm thu.

Thứ hai, `nightly.yml:11–15,51–54,92–95,143–146,194–197,236–239` có input `ref` mặc định là `dev`. Chỉ chọn nhánh chứa workflow chưa bảo đảm các job checkout đúng mã cần thử.

`PLAN-SEED.md:52` đã xử lý đúng tình huống tương tự.

**Chữ thay đề nghị**

> Dùng lượt đo thử để đặt timeout và hoàn thành tài liệu. Commit toàn bộ thay đổi cần nghiệm thu trước khi chạy ba lượt chính thức. Ghi SHA cuối. Chạy ba lượt CI đầy đủ liên tiếp trên SHA đó. Chạy nightly bằng `gh workflow run nightly.yml --ref ci/d7-speed -f ref=<SHA-cuối>`. Kiểm SHA workflow và SHA checkout của từng job. Nếu thay đổi workflow, sequencer, dữ liệu thời gian hoặc cấu hình sau nghiệm thu thì chạy lại ba lượt. Ghi bằng chứng vào báo cáo của điều phối.

Lệnh chạy tay của CI cần ghi rõ trong PLAN:

```bash
gh workflow run ci.yml --ref ci/d7-speed
```

GitHub cũng xác nhận `--ref` dùng để chọn nhánh chứa workflow khi chạy thủ công. [Running a workflow manually](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

---

## R-03 | Required | Chưa có hợp đồng đủ rõ cho script cập nhật thời gian

**Chỗ trong tài liệu:** PLAN dòng 38, 48, 68.

**Bằng chứng**

Artifact của CI hiện có:

| Artifact | Nguồn |
|---|---|
| `test-timings-integration-1` đến `-3` | `ci.yml:275–281` |
| `test-timings-integration-inband` | `ci.yml:330–336` |
| `test-timings-integration-release-clock` | `ci.yml:379–385` |

`run-release-clock.cjs:5–12` sử dụng lại `jest.integration.cjs`. Vì vậy báo cáo song song của release-clock cũng có `runner: "integration"`.

Lọc theo `runner` chưa đủ để lấy đúng 792 suite dùng cho chia nhóm.

Ngoài ra, `timing-reporter.cjs:46–49,60–67,84–87` xác nhận dữ liệu cần đọc nằm trong `rows[].file`, `rows[].seconds`.

Đã kiểm `gh run download --help`. CLI hỗ trợ run ID, `--pattern` và `--dir`.

**Chữ thay đề nghị**

> Chỉ nhập artifact có tên khớp `^test-timings-integration-[0-9]+$` của cùng một run CI đầy đủ và xanh. Kiểm đủ các shard theo cấu hình của run nguồn. Đọc `integration.json`, xác nhận `runner === 'integration'`, duyệt `rows[].file` và `rows[].seconds`. Chỉ nhận đường dẫn tương đối hợp lệ thuộc danh sách integration song song của revision đích. Số giây phải hữu hạn và không âm. Bỏ tệp đã xóa. Trùng đường dẫn, thiếu artifact, JSON hỏng hoặc không có dữ liệu hợp lệ thì báo lỗi và giữ nguyên JSON cũ. Sắp khóa theo tên và làm tròn một chữ số thập phân.

**Lệnh mẫu cần bổ sung vào PLAN**

```bash
gh run download <run-id> \
  --pattern 'test-timings-integration-*' \
  --dir <thu-muc-bao-cao>

pnpm ci:suite-seconds <thu-muc-bao-cao>
```

Bổ sung test cho script nhập dữ liệu. Hiện Task 1 mới mô tả test của thuật toán chia nhóm.

---

## R-04 | Required | Thiếu quy tắc xác định kết quả khi bằng nhau và khi thiếu số đo

**Chỗ trong tài liệu:** PLAN dòng 36–37, 42–50.

Thuật toán đã đủ ý chính nhưng còn các trường hợp người làm phải tự quyết định.

| Tình huống | Điểm chưa rõ |
|---|---|
| Hai nhóm cùng tổng thời gian | Chọn nhóm nào |
| Hai tệp cùng số giây | So tên theo thứ tự nào |
| Số mẫu chẵn | Trung vị là trung bình hai số giữa hay lấy số phía trên |
| Tệp đã xóa có số đo lớn | Có được tham gia tính trung vị không |
| Tệp có số đo bằng 0 | Có coi là chưa có số đo không |
| `sort()` gặp tệp mới | Có sử dụng cùng trọng số với `shard()` không |
| Jest chạy `_serial`, timing hoặc `--runTestsByPath` | Có thay đổi thứ tự ngoài ý muốn không |

`jest.integration-serial.cjs:1–13` và `jest.integration-timing.cjs:1–9` cùng kế thừa cấu hình integration qua `...integration`.

Do đó, khai báo `testSequencer` ở cấu hình cha cũng tác động tới hai runner này.

**Chữ thay đề nghị**

> Chỉ lấy số đo hợp lệ của các tệp thuộc danh sách đầu vào để tính trung vị. Mẫu chẵn lấy trung bình hai số giữa. Không có mẫu dùng 1 giây. Số đo 0 vẫn hợp lệ. Tệp cùng trọng số xếp theo thứ tự mã ký tự của đường dẫn đã chuẩn hóa. Nhóm cùng tải chọn nhóm có chỉ số nhỏ nhất. `sort()` và `shard()` dùng cùng quy tắc trọng số. Chỉ áp dụng cách xếp mới cho lần chạy có shard. Khi không chia shard, giữ hành vi sắp xếp cũ của Jest. Thêm test cho từng trường hợp.

Ví dụ cần bổ sung:

```text
a=10, b=10, c=5, d=5
2 nhóm
Kết quả cố định [a,c] và [b,d]
```

Chạy lại sau khi đảo danh sách đầu vào phải ra đúng kết quả đó.

---

## R-05 | Required | Chưa đủ test bảo vệ workflow, deploy và luật nhánh

**Chỗ trong tài liệu:** PLAN dòng 17, 54–62.

### Phần đã kiểm và đúng

`ci.yml:411–418` hiện có:

```yaml
needs: [quality, http-contract, integration, integration-inband, integration-release-clock, e2e-smoke]
```

Giữ nguyên job ID `integration` và đổi ma trận từ ba lên bốn phần tử vẫn giữ được quan hệ phụ thuộc của `deploy`.

Không cần thêm bốn tên shard vào `needs`.

`test/gates/deployment-roles.gate-spec.ts:312–314` còn kiểm tra workflow tiếp tục gọi `deploy.yml` với `mode: deploy`.

### Phần còn thiếu

`scripts/verify/check-script-order.test.mjs:76–97` hiện kiểm cả:

- Mẫu số của shard.
- `fail-fast: false`.
- `--passWithNoTests`.
- Điều kiện `paths != 'NONE'`.
- Tên artifact.
- Danh sách `deploy.needs`.

Task 2 và Task 3 chưa nói rõ xử lý những phép kiểm này sau khi bỏ chọn module.

Đặc biệt, giữ `--passWithNoTests` có thể khiến một shard rỗng vẫn xanh.

Về bảo vệ nhánh, `docs/workspace/items/ci-integration-shards/spec.md:70–74` có bằng chứng lịch sử rằng hai repo chưa có luật bảo vệ nhánh ở thời điểm kiểm trước đây. Không đủ căn cứ để coi tình trạng đó vẫn còn đúng.

GitHub cảnh báo tên job trùng giữa các workflow có thể gây mơ hồ khi sử dụng required status checks. [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

**Chữ thay đề nghị**

> Kiểm riêng `ci.yml` và `nightly.yml`. Bắt buộc ma trận chứa đúng `[1,2,3,4]`, mẫu số là 4, integration có `--maxWorkers=4`, `fail-fast: false`, đúng tên artifact và đúng biến release-clock. HTTP của CI có bốn worker. Sau khi bỏ chạy chọn lọc, bỏ `--passWithNoTests` của integration song song hoặc có cổng tương đương phát hiện shard rỗng. Giữ nguyên `deploy.needs`, điều kiện deploy, permissions và concurrency. Kiểm required checks và rulesets của `dev`, `main` trên cả repo phát triển và repo deploy. Ghi tên check thực tế trước và sau đổi ma trận. Không tự sửa luật nhánh.

Các đột biến workflow nên làm đỏ test:

- Bỏ shard 4 nhưng giữ mẫu số 4.
- Đổi mẫu số thành 3.
- Đổi riêng nightly về hai worker.
- Bỏ `integration-release-clock` khỏi `deploy.needs`.
- Bỏ điều kiện `run` của một job.
- Đưa điều kiện chỉ chạy E2E trên `main` trở lại.
- Bỏ `TEST_SKIP_RELEASE_CLOCK=1`.

---

## R-06 | Required | PLAN tự mâu thuẫn về Task 4, phạm vi tệp và bằng chứng VD/MUT

**Chỗ trong tài liệu:** PLAN dòng 5, 15, 19, 21–30, 50, 64–75. SPEC dòng 113–122, 174–192.

Có bốn điểm cần chốt trong câu chữ.

### a. Task 4 vừa bị bỏ vừa là điều kiện hoàn thành

Dòng 5 yêu cầu bỏ Task 4 vì sửa test. Dòng 64–69 lại định nghĩa Task 4 là nghiệm thu. Dòng 75 yêu cầu ba run ID của Task 4.

**Chữ thay**

> Bỏ việc gộp suite seed tại B3 việc 3 và việc thêm cache tại B3 việc 4. Giữ Task 4 của PLAN-CI để nghiệm thu.

### b. Danh sách tệp được sửa thiếu `package.json`

Dòng 15 giới hạn bốn vị trí. Dòng 27 và 38 yêu cầu sửa `package.json` để thêm lệnh.

**Chữ thay**

> Được sửa `.github/`, `test/config/`, `scripts/`, `package.json`, `test/README.md` và tài liệu hướng dẫn CI được liệt kê trong bảng tệp. Không sửa `src/` hoặc các tệp test nghiệp vụ. Bảng tệp ghi rõ từng tệp Tạo mới, Sửa hoặc Xóa. Báo cáo PROGRESS thuộc phần bàn giao tài liệu.

### c. `VD-7B1` chưa có bước kiểm thực hiện được

`VD-7B1` yêu cầu danh sách test trước và sau, test thay thế và bằng chứng đột biến. Task 4 chỉ so tổng số.

**Chữ thay**

> `VD-7B1`: xuất và đối chiếu danh sách theo runner, đường dẫn và tên đầy đủ từng test. Kiểm test thiếu, chạy lặp và thay đổi trạng thái bỏ qua. Ghi riêng sáu ca của bộ chọn module được chuyển sang chính sách mới. Đính kèm kết quả đối chiếu và bằng chứng mutant vào PROGRESS.

### d. Chưa định danh các mutant của gói 7B

Bảng `SPEC.md:178–192` có các MUT của phần A và dữ liệu lịch sử. Không có `MUT-7B`.

PLAN dòng 50 có ba đột biến nhưng chưa có mã và chưa chỉ rõ ca bắt từng đột biến.

Repo hiện có ba mutant cố định trong `scripts/verify/targeted-mutation.mjs:9–43`:

- `n1-disposal`
- `authorization`
- `invitation-invalidation`

Ba mutant này không kiểm tra thuật toán chia shard.

**Chữ thay đề nghị bổ sung vào SPEC**

| Mã đề nghị | Đột biến | Ca phải bắt |
|---|---|---|
| MUT-7B1 | Bỏ tệp chưa có trọng số | VD-7B3 |
| MUT-7B2 | Duyệt theo thứ tự đầu vào | Ca đảo thứ tự và ca cân bằng 11–11 |
| MUT-7B3 | Luôn đưa tệp vào nhóm đầu | Ca cân bằng và kiểm shard rỗng |
| MUT-7B4 | Bỏ cấu hình sequencer mới | Ca Jest thật so từng nhóm |
| MUT-7B5 | Bỏ một shard hoặc đổi mẫu số | Ca kiểm ma trận CI và nightly |
| MUT-7B6 | Bỏ một runner bắt buộc khỏi PR | Ca kiểm sự kiện × job |

> Giữ bằng chứng ba mutant hiện hành của `pnpm test:mutation` đều `KILLED`. Ghi riêng bằng chứng các mutant của 7B. Lỗi setup hoặc Jest thoát mã 1 chưa đủ chứng minh mutant bị bắt.

Điều này phù hợp với cách phân loại tại `targeted-mutation.mjs:118–129,244–246,277–278`.

---

# 4. Kiểm tra riêng mẫu số và nguy cơ rơi test

## 4.1. Mẫu số integration chuẩn tại `e0a3368d0`

| Nhóm | Số tệp | Cách chạy hiện tại |
|---|---:|---|
| Integration thường | 792 | Ba shard, hai worker |
| Timing | 8 | `--runInBand` |
| `_serial` thường | 13 | `--runInBand` |
| Release-clock nâng cấp | 10 | Hai worker |
| Release-clock seed song song | 4 | Hai worker |
| Release-clock seed tuần tự | 1 | `--runInBand` |
| **Tổng** | **828** | |

Phép đối chiếu:

```text
806 - 14 = 792
14 - 1   = 13

792 + 8 + 13 + 10 + 4 + 1 = 828
```

Tất cả đường dẫn thuộc danh sách release-clock đều tồn tại. Không tìm thấy tệp timing nằm dưới `_serial`.

**Kết luận:** Cách phân nhóm hiện hành bao phủ đủ 828 tệp integration theo cấu trúc tĩnh. Chưa có bằng chứng chạy thực tế của sequencer mới.

## 4.2. Những chỗ có thể làm mẫu số sai

| Tình huống | Hậu quả |
|---|---|
| Chỉ so 792 tệp | Bỏ ngoài phép kiểm 36 tệp integration khác |
| Dùng 792 cho nhánh `int/d6-dev` | Sai mốc gốc 6 tệp |
| Chỉ so `numTotalTests` | Không phát hiện một số trường hợp chuyển sang skip |
| Chỉ so tổng số tệp | Thiếu một tệp và chạy lặp một tệp khác vẫn có thể bằng tổng |
| Chỉ gọi `shard()` trực tiếp | Không phát hiện cấu hình Jest chưa sử dụng sequencer mới |
| Dùng glob artifact quá rộng | Trộn báo cáo release-clock vào dữ liệu chia shard |
| Chỉ nghiệm thu bằng `workflow_dispatch` | Không phát hiện PR thiếu E2E hoặc bị lọc đường dẫn |
| Xóa test của `affected-modules` | Mất sáu test Node ngoài mẫu số Jest |
| Nightly checkout mặc định | Có thể kiểm mã của `dev` thay cho nhánh mới |

## 4.3. Cổng kiểm tra sẵn có nên tái sử dụng

- `scripts/verify/runners.mjs:5–91` phân loại tám runner Jest.
- `scripts/verify/verify-test-discovery.mjs:25–58` đối chiếu danh sách tệp với Jest thật.
- `scripts/verify/test-layout.mjs:52–63` tìm tệp bị thiếu và tệp bị nhận sai runner.
- `scripts/verify/check-script-order.test.mjs:132–163` kiểm danh sách trước và sau khi loại release-clock.
- `test/config/timing-reporter.cjs:42–87` cung cấp dữ liệu thời gian theo tệp.

Có thể mở rộng các cổng này. Không cần xây thêm một hệ thống discovery riêng.

---

# 5. Đối chiếu từng tiêu chí SPEC

| Tiêu chí | Kết luận | Lý do |
|---|---|---|
| B1 — Giữ test quan trọng và luồng | **CHƯA ĐẠT** | PR thiếu E2E, chưa bảo đảm flows, thiếu kiểm trạng thái skip |
| B2 — Không bỏ hoặc gộp mất test | **CHƯA ĐẠT** | Có kế hoạch xóa sáu test Node mà chưa có bảng chuyển đổi |
| B3.1 — Chia nhóm theo thời gian | **ĐẠT về hướng thiết kế** | API Jest hỗ trợ, thuật toán phù hợp |
| B3.2 — Bốn worker | **CHƯA ĐẠT về bằng chứng** | Chưa có số đo trọn bộ và tài nguyên |
| B3.3 — Gộp seed | **Đúng khi loại khỏi phạm vi** | Phù hợp D31-1 |
| B3.4 — Cache | **Đúng khi loại khỏi phạm vi** | Không cần cho lượt này |
| B4 — PR chạy đầy đủ, dưới 25 phút | **CHƯA ĐẠT** | Còn bộ lọc sự kiện, điều kiện job và thiếu cách đo phút máy |
| B5 — Ba lượt ổn định | **CHƯA ĐẠT** | Phương án dự phòng và thứ tự nghiệm thu chưa nhất quán |
| VD-7B1 | **CHƯA ĐẠT** | Thiếu đối chiếu danh sách test và bằng chứng mutation |
| VD-7B2 | **CHƯA ĐẠT** | Chưa khóa mẫu số theo SHA và từng runner |
| VD-7B3 | **ĐẠT một phần** | Đã có ca tệp mới và tệp xóa, thiếu test script nhập dữ liệu và Jest thật |
| MUT liên quan 7B | **CHƯA ĐẠT** | Chưa có mã và ánh xạ mutant → test |

---

# 6. Thứ tự sửa trước khi giao code

| Ưu tiên | Việc |
|---|---|
| P0 | Sửa D-01, D-02 để PR thực sự chạy trọn bộ |
| P0 | Sửa C-01, C-02 để khóa đúng SHA, mẫu số và 15 suite release-clock |
| P0 | Sửa R-01, R-02 để kiểm đúng Jest thật và nghiệm thu đúng SHA cuối |
| P1 | Chốt cách đo tài nguyên, phút máy và điều kiện dự phòng |
| P1 | Chốt hợp đồng sequencer, script cập nhật thời gian và chuẩn hóa đường dẫn |
| P1 | Giữ đủ test Node, thêm đối chiếu VD/MUT, kiểm workflow và luật nhánh |
| P2 | Đồng bộ bảng tệp, chú thích và tài liệu hướng dẫn |

**Đề nghị bản PLAN 0.3:** Giữ bốn task hiện tại. Sửa nội dung và điều kiện nghiệm thu của từng task theo các phát hiện trên. Sau đó thực hiện một lượt readiness xác nhận lại.

Không cần đưa phần sửa seed, sửa test nghiệp vụ hoặc cache trở lại gói 7B.

---

# 7. Phần chưa kiểm được

| Hạng mục | Trạng thái và giới hạn |
|---|---|
| Run `52713959741` | Có tài liệu xác nhận thành công tại SHA được giao. Chưa đọc trực tiếp artifact và log GitHub. |
| Ba lượt CI ngày 30/12 | Chưa xác minh độc lập đủ ba run ID, thời gian từng job và độ lệch từng shard. |
| 6.975 test, 12.678 giây | Chưa xác minh từ báo cáo gốc. Đã xác nhận riêng số 792 tệp bằng Git. |
| Hệ số chậm 1,37, mẫu 154 tệp, 1.448 test | Chưa đọc artifact của lượt thử tốc độ. |
| Chi phí cache 83 MB, lợi 13–17 giây | Chưa xác minh độc lập từ log hoặc artifact. |
| CPU, RAM runner thực tế | Chưa xác nhận cấu hình tại thời điểm chạy từng workflow. |
| PostgreSQL, Redis, bộ nhớ bốn worker | Đã kiểm cấu trúc pool và fixture. Chưa đo đỉnh sử dụng trên runner thật. |
| Branch protection và rulesets | Đã thử `gh api` cho nhánh `dev`, rulesets và run CI. Mạng của phiên đọc bị chặn. Chưa xác minh được cấu hình hiện hành của hai repo. |
| Sequencer mới trên Windows và Linux | Đã kiểm chữ ký, module resolution và mô phỏng đường dẫn bằng thư viện Jest hiện có. Chưa có mã mới để chạy kiểm chứng. |
| Ba lượt CI, nightly và mutation sau tối ưu | Chưa thực hiện. Đây là bằng chứng thuộc giai đoạn triển khai. |

**Kết luận cuối cùng:** Gói 7B **CHƯA ĐẠT cả ba vòng chính**. Rủi ro lớn nhất là nghiệm thu CI xanh nhưng thiếu test hoặc dùng sai mẫu số.

Đã kiểm tra lại trạng thái hai worktree. Không sửa, tạo tệp, commit, tải artifact, chạy test nặng hoặc kích hoạt workflow.


Codex session ID: 01a2c800-33d1-7e22-aaa2-d99cce1de08b
Resume in Codex: codex resume 01a2c800-33d1-7e22-aaa2-d99cce1de08b
