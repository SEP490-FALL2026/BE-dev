# PROGRESS sửa gói 7B — CI nhanh hơn (`ci/d7-speed-d6`, 01/01/2027)

- **Worktree:** `D:/FPT/FALL2026/worktrees/be-ci-d7-speed-d6`
- **Nhánh:** `ci/d7-speed-d6` (tách từ `origin/merge/d7-dev-vao-d6` tại `cd4c4c1b1`, gộp `origin/ci/d7-speed` `71216ae7a` bằng `git merge --no-ff` → `e5b8b311d`, không xung đột)
- **Skill đã đọc và áp dụng:** `ci-cd-and-automation`, `test-driven-development`, `verification-before-completion`, `executing-plans`, `ponytail` (full)
- **Trạng thái hiện tại:** Đã hoàn tất **B1 → B6** và **1 lượt CI đo trước** (`53079211760`, xanh 11/11 job test). **Chưa** chạy 3 lượt CI nghiệm thu và nightly — đang dừng chờ Owner báo Đợt 6 đã vào `int/d6` để gộp `origin/int/d6` rồi mới chạy nghiệm thu.

## 1. Bảng việc ⟹ commit ⟹ test

| # | Việc | Commit | Test / Kiểm chứng | Kết quả |
| --- | --- | --- | --- | --- |
| Gộp nền | Tách từ `cd4c4c1b1` + `merge --no-ff origin/ci/d7-speed` | `e5b8b311d` | Không xung đột, giữ nguyên không chạm `src/` và thư mục test nghiệp vụ | Đạt |
| B1 | `select-suites.mjs`: `.md` dưới `src/cli/seed/fixture/` trả `ALL` (`D01-2`) | `4e39cc198` | `node --test scripts/verify/select-suites.test.mjs` (TDD RED → GREEN: 10/10 pass; gồm `DEMO-DATA-MAP.md` → `ALL`, `README.md` dưới fixture → `ALL`, `docs/x.md` và `src/modules/finance/README.md` → `NONE`, cả unit và CLI) | Đạt |
| B2 | Siết `check-script-order.test.mjs` trên bản đã bỏ chú thích cho cả hai workflow (a)–(h) | `6e15b5379`, `a19374000` | `node --test scripts/verify/check-script-order.test.mjs` (9/9 pass) + 10 đột biến ở mục 3 (10/10 KILLED) | Đạt |
| B3 | Sinh lại `test/config/suite-seconds.json` từ lượt CI xanh `53068730056` (`cd4c4c1b1`, 3 shard) | `ed6fcf67a` | `pnpm ci:suite-seconds <scratch>/run-53068730056 --shards 3` → `795 suite(s)`, `Unmeasured suites: 0`; mô phỏng 4 shard (`assignShards`): `[3079.7, 3079.6, 3079.5, 3079.6] s`, chênh dự kiến `0.2 s` | Đạt |
| B4 | Đặt lại `timeout-minutes` theo `max + 50%` (tính 3 lượt cũ, nightly `52989464096`, lượt đo `53079211760`) + kiểm khớp `test/README.md` với cả hai workflow | `6e15b5379`, `a19374000` | `node --test scripts/verify/check-script-order.test.mjs`: `quality=28`, `http-contract=11`, `integration=29`, `integration-inband=8 (10 nightly)`, `integration-release-clock=31`, `e2e-smoke=5`, `flows=9` khớp 100% `ci.yml`, `nightly.yml` và `test/README.md` | Đạt |
| B5 | Cập nhật `test/README.md` (bỏ _chênh dưới 1 phút_, ghi chênh dự kiến `0,2 s` và chênh thực đo tới `6,8` phút, mốc đo lại lệch `> 60 s` dự kiến hoặc còn unmeasured, ghi rõ RAM từ lượt `52970542993`, đồng bộ bảng timeout B4) | `a19374000` | `pnpm rules:check`, `pnpm rules:format`, kiểm khớp bảng tự động trong `check-script-order.test.mjs` | Đạt |
| B6 | Bỏ `--passWithNoTests` ở `test:integration:timing`; `update-suite-seconds.mjs` từ chối báo cáo `failed > 0` giữ nguyên tệp cũ; `push.paths` thêm `Caddyfile`, `eslint-suppressions.json` | `48fdabee6`, `6e15b5379` | `check-script-order.test.mjs` (`test:integration:timing`, `push.paths`) + `update-suite-seconds.test.mjs` (TDD RED → GREEN, giữ nguyên bytes `outFile` khi `row.failed > 0` hoặc `failedTests > 0`) | Đạt |

## 2. Lượt CI đo trước và tính `timeout-minutes` (B4)

- **Run ID đo trước:** [`53079211760`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/53079211760)
- **SHA đo trước:** `6e15b537911f4dbe2390ae3ed311f9c7c7646550` (`ci/d7-speed-d6`, `workflow_dispatch`)
- **Trạng thái:** `completed` / `success` (11/11 job test xanh, `Deploy to VPS` skipped)
- **Thời gian:** bắt đầu tạo `2027-01-01T02:59:23Z` (`select` chạy `03:00:03Z`), kết thúc `2027-01-01T03:26:16Z` (tổng tường `1613 s` = `26,9` phút; từ `select` bắt đầu = `1572 s` = `26,2` phút).
- **Lượt chạy song song trong tổ chức:** Có 3 lượt chồng lên cùng khung giờ (`53077940487` `docs/d7-seed-plan`, `53079072606` và `53079076527` `merge/d7-dev-vao-d6`), làm `integration (4)` phải chờ runner `424 s` (`7m04s`, từ `03:00:20Z` tới `03:07:24Z`). Thời gian chạy thực từng shard chỉ là `984 s` → `1156 s` (`16m24s` → `19m16s`, chênh `172 s` ≈ `2,9` phút).
- **Nightly / 3 lượt CI nghiệm thu trên SHA cuối:** Chưa chạy (dừng chờ gộp `origin/int/d6` theo yêu cầu Owner).

| Job | `52974538046` (NT1 cũ) | `52977387811` (NT2 cũ) | `52996320743` (NT3 cũ) | `52989464096` (nightly cũ) | `53079211760` (nhánh mới) | Lớn nhất | `ceil(max*1.5/60)` | Sàn B4 | Chốt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `select` | 15 s | 12 s | 12 s | — | 17 s | 17 s | 1 (sàn 5) | — | **5** |
| `quality` | 1026 s | **1092 s** | 879 s | — | 754 s | **1092 s** | 28 | 28 | **28** |
| `http-contract` (`4w`) | 260 s | 413 s | 367 s | — | **419 s** | **419 s** | 11 | 11 | **11** |
| `integration` (`4×4w`) | 1118 s (s4) | 1004 s (s2) | 1088 s (s4) | 1030 s (s3) | **1156 s** (s3) | **1156 s** | 29 | 28 | **29** |
| `integration-inband` | 310 s | 267 s | 246 s | 291 s | 235 s | **314 s** (mốc `52916391985`) | 8 | — | **8** (`10` nightly) |
| `integration-release-clock` | 1170 s | 972 s | 1176 s | **1208 s** | 996 s | **1208 s** | 31 | 31 | **31** |
| `e2e-smoke` | 100 s | 96 s | **110 s** | — | 90 s | **110 s** | 3 (sàn 5) | — | **5** |
| `flows` | 284 s | 327 s | 324 s | **329 s** | 282 s | **329 s** | 9 | 9 | **9** |

## 3. Mười đột biến của B2 (chạy trên bản cuối `a19374000`, 10/10 KILLED)

Chạy trong thư mục tạm ngoài repo bằng `node --test --test-name-pattern '^(?!Jest excludes)' scripts/verify/check-script-order.test.mjs` (`CONTROL: PASS`):

| Mã | Đột biến | Trạng thái | Dòng đỏ thật |
| --- | --- | --- | --- |
| M1 | `if: false` ở bước chạy `flows` (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: ci.yml flows: step if list mismatch` |
| M2 | `if: false` ở bước test tích hợp (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: ci.yml integration: step if list mismatch` |
| M3 | `if: false` ở một job của nightly (`nightly.yml` `flows`) | KILLED | `AssertionError [ERR_ASSERTION]: nightly.yml flows must not have a job-level if` |
| M4 | Xóa đầu ra `timing` ở `select.outputs` (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:` (`selectOutputs` thiếu khóa `timing`) |
| M5 | `SKIP_DEPLOY_DEV` mất điều kiện repo (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:` (`skipLines` thiếu `github.repository == 'WDP301-FA26-GR8/BE'`) |
| M6 | Thêm `exclude: - shard: 4` vào ma trận (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: ci.yml: integration strategy block mismatch` |
| M7 | `pnpm check` thành `pnpm lint` ở `quality` (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:` (`qualityRuns` bước `Run local quality gate`) |
| M8 | Nightly mất `ref` ở checkout (`nightly.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: nightly.yml integration: checkout must pin ref to inputs.ref \|\| 'dev'` |
| M9 | `flows` mất đồng hồ `2026-12-26 05:00:00` (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: ci.yml flows: clock step order mismatch` |
| M10 | `TEST_SKIP_RELEASE_CLOCK` chỉ còn trong chú thích (`ci.yml`) | KILLED | `AssertionError [ERR_ASSERTION]: ci.yml: integration must set TEST_SKIP_RELEASE_CLOCK` |

## 4. Bảng GAP

| Mã | Mục | Tệp | Việc thấy | Phân tích & đề xuất / cách xử lý |
| --- | --- | --- | --- | --- |
| GAP-1 | B6 (luật 1b, vùng thường — validation) | `scripts/ci/update-suite-seconds.mjs`, `scripts/verify/update-suite-seconds.test.mjs` | Prompt ghi từ chối báo cáo có `failed > 0`. Báo cáo thật của `timing-reporter.cjs` có **hai** trường thất bại (`data.failedTests` mức summary và `row.failed` từng dòng, trong đó `row.failed` tính cả `testExecError`), còn fixture test cũ không truyền hai trường này. | Hai cách hiểu: (1) chỉ kiểm `row.failed > 0` sẽ lọt trường hợp `failedTests > 0` khi dòng thiếu `failed`; (2) kiểm cả `data.failedTests` và `row.failed` khi có mặt (`!== undefined`), bắt buộc là số hữu hạn `=== 0`, giữ nguyên bytes tệp cũ. Đã chọn cách (2) để chặn đủ mọi báo cáo đỏ mà không phá fixture cũ. |
| GAP-2 | B2, B4, B6 (luật 1c & 3 — test cũ & kỳ vọng bổ sung) | `scripts/verify/check-script-order.test.mjs` | (i) Test cũ có `assert.match(flowsJob, /timeout-minutes: 8/)` xung đột trực tiếp với B4 (`flows >= 9`). (ii) `parseJobs` cũ quét cả tệp nên nhận nhầm khối `push:` trong `on:` là một job. (iii) Bổ sung thêm kỳ vọng ngoài bảng B2: `test:integration:timing runs in band without --passWithNoTests`, kiểm mọi tệp cố định trong `push.paths` tồn tại trên đĩa, kiểm bảng `timeout-minutes` ở `test/README.md` khớp chính xác cả 7 job ở `ci.yml` và `nightly.yml`, và `stripComments` bỏ cả chú thích cuối dòng (inline `# ...` ngoài dấu nháy). | Đã đổi dòng `timeout-minutes: 8` sang kiểm sàn B4 và khớp bảng `test/README.md` (ghi rõ lý do trong thân commit `6e15b5379`), thu hẹp `parseJobs` vào khối `jobs:`, giữ nguyên mọi test `VD-7B*` và kiểm cũ còn hiệu lực. |
| GAP-3 | B4 (luật 1a — phạm vi số đo `53068730056` và `integration-inband`) | `.github/workflows/ci.yml`, `.github/workflows/nightly.yml`, `test/README.md` | Lượt `53068730056` chạy cấu hình cũ (3 shard, 2 worker) nên không dùng cho bảng `timeout-minutes` 4×4 (`integration`) hay 4w (`http-contract`). Với `integration-inband`, 5 lượt mới nhất tối đa `310 s` (`ci.yml`) và `291 s` (`nightly.yml`), trong khi `test/README.md` cũ giữ mốc `52916391985` (`314 s` → `8` phút) và `nightly.yml` giữ `10` phút (từ nền D6 `390 s`). Riêng `integration (3)` ở lượt đo `53079211760` đạt `1156 s` → `ceil(1156*1.5/60) = 29` phút (cao hơn sàn `28`). | Đặt `integration` = `29` ở cả hai workflow; giữ `integration-inband` = `8` (`ci.yml`) và `10` (`nightly.yml`); ghi rõ danh sách run nguồn trong `test/README.md`. |
| GAP-4 | B1 & B5 (luật 1a — đồng bộ câu chữ `select-suites.mjs`) | `test/README.md`, `.github/workflows/ci.yml` | B1 đổi luật bỏ qua chỉ `.md` sang ngoại trừ `src/cli/seed/fixture/`, nhưng B5 không nhắc cập nhật câu mô tả `select-suites.mjs` ở `test/README.md` và chú thích dòng 6 của `ci.yml`. | Đã cập nhật cả hai câu cho khớp hành vi thật của `select-suites.mjs`. |

## 5. Phần chưa kiểm / đang chờ

- **Chưa chạy 3 lượt CI nghiệm thu nối tiếp và 1 lượt nightly trên SHA cuối**, chưa so tên từng test với `53068730056` và `53068733602`: dừng đúng yêu cầu Owner, chờ Đợt 6 vào `int/d6` rồi gộp `origin/int/d6` trước khi chạy nghiệm thu.
- **Chưa chạy lại lượt CI sau commit `a19374000` và commit PROGRESS** (commit `a19374000` chỉ nâng `integration` `28 → 29`, sửa `test/README.md` và bổ sung 1 kiểm khớp bảng trong `check-script-order.test.mjs`; đã kiểm đầy đủ cục bộ bằng `node --test`, `10/10` đột biến, `rules:check`, `rules:format`, `prettier`, `test:discovery`).
- **Chưa mở PR nháp kiểm sự kiện `pull_request`:** theo prompt, do điều phối thực hiện.
- **Full test (`pnpm check`, HTTP, integration, E2E, flows):** trên máy chỉ chạy bộ kiểm script/rules/discovery/đột biến; full test chỉ chạy trên CI GitHub (đã xanh ở lượt đo trước `53079211760` cho SHA `6e15b5379`).
