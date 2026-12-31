# EGM gói 7B (CI nhanh hơn), PLAN-CI 0.3: bốn vai nhẹ và readiness

Reviewer: subagent Opus (thay Codex theo `D25-24` và yêu cầu của Owner ngày 31/12). Mã đọc ở `origin/int/d6` `e0a3368d0`. Tài liệu đọc ở `be-docs-coordinator`, bản 0.3 chưa commit.

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | ---: | ---: | ---: |
| egm-zoom-out | **ĐẠT** | 0 | 0 | 2 |
| egm-inventive-catalyst | **ĐẠT** (không có đánh đổi giả) | 0 | 0 | 0 |
| egm-comprehension | **CHƯA ĐẠT** | 0 | 1 | 1 |
| egm-structural + egm-style | **CHƯA ĐẠT** | 0 | 1 | 3 |
| egm-implementation-readiness | **CHƯA ĐẠT** | 1 | 9 | 4 |
| **Tổng** | **Chưa giao code** | **1** | **11** | **10** |

Hướng làm đúng: chia theo thời gian, bốn nhóm, bốn luồng. Tính lại trên số đo thật ra 18,1 phút test mỗi nhóm, khớp PLAN. Lỗi còn lại nằm ở cách lấy bằng chứng và vài chỗ coder phải đoán, sửa được bằng chữ.

---

## 1. egm-zoom-out: ĐẠT

Không thấy việc thừa lớn. PLAN dùng lại bộ xếp của Jest, `timing-reporter.cjs`, mẫu gọi Jest thật có sẵn. Tìm trong `scripts/`, `test/config/`: chưa có công cụ nào chia theo thời gian.

- **Z-1 | Nit | Task 3 bước 2.** Sau khi bỏ chọn module, ba đầu ra `paths`, `serial`, `timing` luôn cùng giá trị (`ALL/SERIAL/TIMING` hoặc `NONE/NO-SERIAL/NO-TIMING`). Giữ cả ba để đỡ sửa `if` là chấp nhận được. Chữ thêm: _"Giữ ba đầu ra để không đổi `if` của các job; vòng dò `*.timing-spec.ts` ở `ci.yml:107–115` thì bỏ."_ (Hiện PLAN không nói vòng này còn hay mất.)
- **Z-2 | Nit | Task 3 bước 3.** Danh sách `push` "giữ như nay" vẫn thiếu `nest-cli.json` (`ci.yml:16–50`). Push `main` chỉ đổi tệp này thì không chạy CI và không deploy. PR đã được che. Chữ thay: _"`push` giữ danh sách như nay, thêm `nest-cli.json`."_

## 2. egm-inventive-catalyst: ĐẠT

**No false compromise detected.** Nhanh hơn mà không bỏ test được giải bằng chia đều việc và dùng hết nhân máy, không đổi lấy độ phủ. Cái giá (số đo cũ dần, phải chạy `ci:suite-seconds`) đã được ghi ở Task 4 bước 1.

## 3. egm-comprehension: CHƯA ĐẠT

**What this proposes.** CI chia 792 tệp test tích hợp cho bốn máy theo số giây đã đo, mỗi máy chạy bốn tiến trình. PR vào `dev` luôn chạy trọn bộ, thêm `e2e-smoke` và `flows`. PR chỉ sửa `.md` thì không chạy tích hợp. Nghiệm thu bằng ba lượt xanh dưới 25 phút trên cùng một SHA.

**How the existing system works.** Jest chia ba nhóm theo mã băm tên tệp, mỗi máy hai tiến trình. PR chỉ chạy module bị ảnh hưởng. Suite tuần tự, suite đo giờ và suite đồng hồ 2026 có job riêng.

- **H-1 | Required | Bảng ba điểm Owner chọn, dòng 1 và 2; Task 3 bước 4, 5.** Không biết PR chỉ sửa tài liệu có chạy `flows` không, và push `dev` có chạy `e2e-smoke`, `flows` không.
  - Dòng 1 (`D31-7`): chỉ `quality`, HTTP, E2E. Dòng 2 (`D31-8`): cả hai _vào mọi PR_.
  - Bước 4 chỉ nói "PR vào `dev`"; bước 5 đòi "đúng tập job" nhưng không có bảng để so.
  - "Như nay" cũng sai: PR tài liệu hiện **không** chạy E2E. Lượt `52800136545` (PR `docs/d7-seed-plan`): `e2e-smoke` _skipped_; điều kiện ở `ci.yml:389`.
  - **Chữ thay** (thêm vào Task 3 bước 5, sửa dòng 1 thành _"chỉ chạy `quality`, HTTP và (mới) E2E"_):

    | Sự kiện | `quality`, `http-contract`, `e2e-smoke` | `integration` ×4, `-inband`, `-release-clock` | `flows` | `deploy` |
    | --- | --- | --- | --- | --- |
    | PR vào `dev`, có tệp khác `.md` | có | có | có | không |
    | PR vào `dev`, chỉ `.md` | có | không | không (`D31-7`) | không |
    | Push `dev`, repo phát triển | như PR | như PR | như PR | không |
    | Push `dev`, repo `WDP301-FA26-GR8/BE` | không | không | không | không |
    | Push `main` | có | có | có | có |
    | Chạy tay | có | có | có | không |

    `e2e-smoke`: `if: needs.select.outputs.run == 'true'`. `flows`: `needs: select`, `if: needs.select.outputs.run == 'true' && needs.select.outputs.paths != 'NONE'`. Thêm `flows` vào danh sách job ở `check-script-order.test.mjs:105–112`.
  - Hai ô "PR chỉ `.md` × `flows`" và "Push `dev`" là cách đọc của reviewer. Điều phối xác nhận trước khi giao.
- **H-2 | Nit | Toàn PLAN.** "Luồng" mang hai nghĩa: tiến trình test ("bốn luồng") và luồng nghiệp vụ ("năm luồng", "chín ca luồng"). Chữ thay: ghi _"bốn tiến trình (`--maxWorkers=4`)"_ cho nghĩa đầu. Thêm một câu: _"release-clock: các suite phải chạy ở đồng hồ 26/12/2026"_.

## 4. egm-structural gộp egm-style: CHƯA ĐẠT

Cấu trúc tiêu đề, bảng, liên kết của PLAN đều đúng. Bảy mã `MUT-7B1` → `7B7` có đủ trong SPEC:198–204.

- **S-1 | Required | SPEC mục 3 lệch PLAN 0.3.** PLAN dặn coder đọc hai tệp cùng lúc, nhưng:
  - SPEC:128 còn ghi _"(chờ Owner chọn)"_, trong khi `D31-7` đã chốt.
  - SPEC:124 ước tính _"12 đến 15 phút test"_; PLAN ghi 18. Số đúng là 18 (kiểm ở mục 6).
  - SPEC:4 không liệt kê `D31-1`, `D31-6` → `D31-9`.
  - **Chữ thay:** SPEC:128 _"PR chỉ sửa tệp `.md` không chạy tích hợp (`D31-7`)."_ SPEC:124 _"bốn nhóm, mỗi nhóm khoảng 18 phút test, cộng 2 đến 3 phút cài đặt (tính trên 792 tệp của lượt `52713959741`)."_ SPEC:4 thêm các mã trên.
- **S-2 | Nit | SPEC:199, MUT-7B2.** Ca `{a:10,b:9,c:2,d:1}` không bắt được đột biến "bỏ bước xếp" nếu đầu vào đã theo thứ tự a, b, c, d: vẫn ra `[a,d]`, `[b,c]`. Chỉ ca đảo thứ tự bắt. Chữ thay cột test: _"Ca đảo thứ tự"_. SPEC:200 nhắc "ca nhóm rỗng" nhưng PLAN không có ca tên này; bỏ hoặc thêm.
- **S-3 | Nit (CALIBRATE) | PLAN:18.** `flows` "khoảng 2 phút" là số đo máy dev (`nightly.yml:187`). Trên GitHub là **5 phút 7 giây** (nightly `52779437575`). Vẫn chạy song song nên không đổi quyết định.
- **S-4 | Nit (CALIBRATE) | PLAN:112.** `dev` không chỉ có luật _squash only_: còn cấm xóa, cấm đẩy đè, bắt buộc qua PR. Kết luận "không có check bắt buộc" **đúng** ở cả `dev`, `main` của cả hai repo (`gh api …/rules/branches/…`).

## 5. egm-implementation-readiness: CHƯA ĐẠT

### R-1 | Critical | Task 4 bước 3 (`VD-7B1`) không làm được: không nơi nào lưu tên từng test

- PLAN đòi so _tên đầy đủ từng test_ và trạng thái, trước và sau. `timing-reporter.cjs:45–50` chỉ ghi tên tệp, số giây, số test. Log của Jest nhiều tệp cũng không in tên test xanh. `e2e-smoke` không có bước lưu artifact (`ci.yml:387–409`).
- PLAN:24 chỉ bảo ghi **danh sách suite** trước Task 1. Tới Task 4 mới biết thiếu thì phải quay lại dựng mốc.
- Ví dụ: một ca chuyển từ xanh sang `skip` thì `tests` của tệp không đổi (cộng cả `numPendingTests`), không ai thấy.
- **Chữ thay, thêm Task 0:** _"Commit đầu tiên của nhánh: `timing-reporter.cjs` thêm vào mỗi dòng `cases: suite.testResults.map((t) => ({ name: t.fullName, status: t.status }))`; thêm bước `Keep test timings` (tên `test-timings-e2e`) cho `e2e-smoke`. Chạy `ci.yml` và `nightly.yml` ở commit này: đó là **mốc trước**, ghi SHA và run ID. Task 4 bước 3 so `(runner, file, name, status)` của mốc với lượt nghiệm thu, tính cả tên trùng trong một tệp. Test Node (`pnpm test:scripts`) đối chiếu riêng bằng bảng sáu tình huống."_ Thêm `timing-reporter.cjs` vào bảng tệp.

### R-2 | Required | Task 1 bước 4: nguồn số đo cũ làm một nhóm vượt 25 phút

- Ba suite `seed-calendar-january`, `-day-28`, `seed-calendar` dài 506, 481, 365 giây; tệp chưa có số đo chỉ được tính trung vị. "Một lượt CI đầy đủ, xanh" không đòi lượt đó có đủ tệp.
- Tôi chạy thử thuật toán của PLAN trên artifact thật, bốn nhóm, nhân 1,37, chấm bằng lượt `52713959741`:

  | Số đo lấy từ | Tệp có số đo | Phút test của bốn nhóm |
  | --- | ---: | --- |
  | `52713289676` (`698f2c6c0`, chính `int/d6-dev`) | 786 | 18,1 / 17,6 / 18,1 / **18,6** |
  | `52777752093` (`feat/ai-90`) | 769 | 17,6 / 16,5 / **22,6** / 21,6 |

  22,6 cộng 2 → 3 phút cài đặt là 24,6 → 25,6 phút.
- **Chữ thay:** _"Lấy số đo từ lượt chạy trên đúng SHA gốc (`698f2c6c0`: `52713289676`). Script in ra các tệp chưa có số đo; ở lượt nghiệm thu danh sách này phải rỗng. Đưa sang `int/d6` thì lấy lại số đo từ lượt của `int/d6`."_

### R-3 | Required | Task 4 bước 2: "từ job đầu tới job cuối" gồm cả thời gian chờ máy

- Lượt `52713959741`: `select` xong 08:41:47, `quality` tới 08:49:46 mới bắt đầu, `integration (2)` 08:47:20. Lúc đó bốn lượt được bấm trong bảy phút. Chờ 5 → 8 phút cộng 21 phút test là quá 25.
- Gói này tăng số job một lượt, nên chờ dễ gặp hơn.
- **Chữ thay:** _"Ba lượt chạy **nối tiếp**, lượt sau bấm khi lượt trước xong, không có lượt CI nào khác của tổ chức đang chạy. Đo từ lúc `select` bắt đầu tới job cuối xong. Ghi riêng thời gian chờ máy của từng job; lượt nào có job chờ quá một phút thì chạy lại, không tính đạt hay trượt."_ (Ngưỡng một phút là đề xuất.)

### R-4 | Required | Nền mã đang đỏ khi chạy ngày 31/12

- Các lượt chạy sau 17:00 UTC ngày 30/12 (tức 31/12 giờ Việt Nam) đỏ vì ngày, không vì CI: `52815089892`, `52812468178`. Tệp đỏ: `budget-review-explanation`, `year-start-commitments`, `commitment-release-ledger-rule`, `transfer-grace-sweep-ledger`. Ví dụ `budget-review-explanation…:176` đặt `valid_to` bằng 31/12 đúng hôm nay nên vi phạm `department_head_periods_valid_range_check`.
- PLAN cấm sửa test nên coder gặp đỏ là kẹt, hoặc tưởng do bốn luồng.
- **Chữ thay (Ràng buộc chung):** _"Trước Task 1, SHA gốc phải xanh ở đúng ngày chạy. Đỏ do ngày thì không sửa ở gói này: báo điều phối, đợi bản sửa vào `int/d6-dev` hoặc chạy sang ngày khác. Không tính đó là chập chờn của bốn tiến trình."_

### R-5 | Required | Task 4 bước 5: PR vào `dev` sẽ không chạy CI

- Nhánh tách từ `int/d6-dev`. `git merge-tree --write-tree origin/dev origin/int/d6-dev` báo **4 tệp xung đột** (ví dụ `access-request-preview.integration-spec.ts`); `origin/int/d6` 5 tệp. GitHub không chạy workflow `pull_request` khi PR còn xung đột.
- PR đó còn mang theo cả Đợt 6 (189 commit chưa có ở `dev`).
- **Chữ thay:** _"Bằng chứng PR lấy từ chính PR đưa Đợt 6 vào `dev`, sau khi đã giải xung đột và có 7B. Cần thử sớm hơn thì điều phối tách nhánh từ `origin/dev`, `cherry-pick` các commit 7B, mở PR nháp, xem đủ job rồi đóng, không gộp. Thêm một PR nháp chỉ sửa một tệp `.md` để thấy `NONE`."_

### R-6 | Required | Task 1 bước 1: ca đường dẫn Windows không viết được theo chữ hiện tại

- PLAN dùng `path.relative(...)`. CI chạy Linux: `path.posix.relative('D:\\repo','D:\\repo\\test\\a.ts')` ra `../D:\repo\test\a.ts` (đã chạy). Hàm tạo khóa lại nằm trong `timed-sequencer.cjs`, viết ở bước 3, sau test ở bước 1.
- **Chữ thay:** _"`suite-shards.cjs` xuất thêm `suiteKey(rootDir, file, pathApi = path)`, trả `pathApi.relative(rootDir, file).split(pathApi.sep).join('/')`. Test gọi với `path.win32` và `path.posix`. `timed-sequencer.cjs` dùng chính hàm này."_

### R-7 | Required | `update-suite-seconds`: "thiếu nhóm" chưa biết so với số nào

- Lượt nguồn có **ba** nhóm, lượt sau có bốn. Thiếu nhóm cuối (có 1, 2, thiếu 3) thì script không tự nhận ra.
- **Chữ thay:** _"`pnpm ci:suite-seconds <thư mục> --shards <n>`, `n` bắt buộc và là số nhóm của lượt nguồn (lượt đầu: 3). Phải có đúng các artifact 1 → n."_

### R-8 | Required | Chung tệp với gói 7A

- PLAN:23 chỉ xét Bảo. [PLAN-SEED] Task 0 và Task 6 cũng sửa `nightly.yml`, `test/README.md`; Task 0 thêm job `seed-dates` chạy `pnpm test:integration --maxWorkers=2 --runTestsByPath …`; Task 6 bỏ đồng hồ của `flows`.
- Nếu ca kiểm nightly của 7B tìm `--maxWorkers=4` trên cả tệp thì job đó làm đỏ. Nếu 7A gộp trước, job `flows` mới ở `ci.yml` vẫn giữ đồng hồ cũ.
- **Chữ thay:** _"Chung `nightly.yml`, `test/README.md` với PLAN-SEED: gói gộp sau rebase và chạy lại nghiệm thu. Ca kiểm chỉ đọc phần thân job `integration`, không đọc cả tệp. PLAN-SEED Task 6 bước 3 bỏ đồng hồ `flows` ở **cả** `ci.yml` lẫn `nightly.yml`."_ (Câu cuối sửa ở PLAN-SEED.)

### R-9 | Required | `flows` chạy ở `main` nhưng không chặn deploy

- PLAN giữ nguyên `deploy.needs`. Khi `flows` chạy cả ở push `main` mà đỏ, deploy vẫn đi. Trái `ci.yml:10` _"only when every test job above passed"_, `ARCHITECTURE.md:132–133`, `test/README.md:156,163–164` _"deploy đợi tất cả xanh"_.
- **Khuyến nghị:** thêm `flows` vào `deploy.needs`. Ở `main`, `select` luôn trả `ALL` nên `flows` không bao giờ bị bỏ qua, không làm kẹt deploy. Chữ thay: _"`deploy.needs` thêm `flows`, các phần khác giữ nguyên"_ (sửa cả PLAN:27, 100 và ca `check-script-order.test.mjs:95`). Đây là cổng deploy: điều phối hỏi Owner. Nếu Owner giữ `needs` như cũ thì phải ghi ngoại lệ ở ba chỗ trên.

### R-10 | Required | Task 2 bước 3, 4: chưa có lệnh đo và ngưỡng "chạm trần"

- Coder phải tự nghĩ cách đo và tự quyết thế nào là chạm trần, mà kết quả quyết định dừng hay đi tiếp. PLAN cũng không nói đo HTTP.
- **Chữ thay (ngưỡng là đề xuất):** _"Trước bước test, chạy nền một vòng 5 giây ghi vào `reports/test-timings/resources.log`: `nproc`; `free -m`; `docker exec <postgres> psql -U ci_bootstrap -d postgres -XAtc "SELECT count(*), current_setting('max_connections') FROM pg_stat_activity"`; `docker exec <redis> redis-cli info clients`. Đo cả `integration` và `http-contract` (HTTP chỉ CPU, RAM). Chạm trần là một trong ba: RAM trống dưới 1 GB; kết nối PostgreSQL từ 90 trở lên; log có `too many clients`, `heap out of memory` hoặc tiến trình bị kill."_

### Nit

- **R-11 | Task 1, `sort`.** Không nói `sort(tests)` biết có chia nhóm bằng cách nào, và không có test cho hai nhánh. Đã kiểm: Jest gọi `shard()` rồi `sort()` trên **cùng một đối tượng**. Chữ thêm: _"`shard()` đặt `this.sharded = true`; test gọi cả hai trường hợp."_
- **R-12 | Task 1 bước 5.** Không nói ca này nằm tệp nào. Chữ thêm: _"đặt trong `suite-shards.test.mjs`"_.
- **R-13 | Task 3 bước 2.** `git diff --name-only` mặc định gộp đổi tên: đổi `src/x.ts` thành `docs/x.md` chỉ in `docs/x.md` (đã thử), tức thành `NONE`. Tên có dấu bị in trong ngoặc kép nên không khớp đuôi `.md`. Chữ thêm: _"dùng `git diff --no-renames -z --name-only`; `selectSuites(changed)` trả `ALL` hoặc `NONE`; in hai dòng như script cũ; danh sách trống là `ALL`."_
- **R-14 | Bảng tệp.** Thiếu chú thích sẽ sai ở `test/config/jest.flows.cjs:5` ("not run on every PR"). `ci.yml:1–11` và `nightly.yml:3,29` cũng cần sửa. `MUT-7B5` thuộc Task 2, đừng để tới Task 3 mới chạy.

---

## 6. Lỗi lượt 1 đã sửa tới đâu

| Lỗi | Bản 0.3 | Còn thiếu |
| --- | --- | --- |
| D-01 | Đủ | |
| D-02 | **Một phần** | Thiếu bảng sự kiện × job: H-1 |
| D-03 | **Một phần** | Thiếu cách đo, ngưỡng, HTTP: R-10 |
| D-04 | Đủ | |
| D-05 | **Một phần** | Phút máy đủ; thời gian chờ chưa định nghĩa: R-3 |
| C-01, C-02, C-04 | Đủ | |
| C-03 | **Một phần** | Đúng yêu cầu, chưa có dữ liệu để làm: R-1 |
| C-05 | **Một phần** | Chuỗi nạp và chữ ký đúng; test Windows chưa viết được: R-6 |
| C-06 | Gần đủ | R-14 |
| R-01, R-02, R-04 | Đủ | |
| R-03 | **Một phần** | Số nhóm, nguồn số đo: R-2, R-7 |
| R-05 | Đủ | Phạm vi ca nightly: R-8 |
| R-06 | **Một phần** | a, b, d đủ; c (`VD-7B1`) còn: R-1 |

## 7. Đã kiểm và ĐÚNG

| Khẳng định | Cách kiểm |
| --- | --- |
| 792 và 828 tệp ở `int/d6`; 786 và 822 ở `int/d6-dev` | `git ls-tree`: 806 + 14 + 8 và 800 + 14 + 8, trừ 14 suite release-clock |
| 12.678 giây, 792 tệp | Artifact lượt `52713959741`: 12.677,7 giây, 6.975 test |
| Ba nhóm 32, 37, 43 phút; các job khác 16, 15, 8, 5, 2 | `gh api …/jobs`; đúng SHA `e0a3368d0` |
| 18 phút test mỗi nhóm | Mô phỏng cả bốn luồng: bốn nhóm đều 18,1 phút |
| Repo công khai | `gh api`: `visibility: public` |
| `--listTests` có áp `shard` | Đã chạy Jest thật với bộ xếp thử: 790 không chia, 198 với `1/4`, 0 với nhóm trả rỗng |
| Nhóm rỗng phải đỏ khi bỏ `--passWithNoTests` | Đã chạy: thoát mã 1 |
| Chuỗi `createRequire` và `.default` | Đã chạy trên Windows: ra `@jest/test-sequencer@30.4.1` |
| Hai ví dụ chia nhóm `[a,d]`,`[b,c]` và `[a,c]`,`[b,d]` | Tính tay |
| `_serial`, `timing` kế thừa cấu hình tích hợp, nên `sort` phải giữ hành vi cũ | `jest.integration-serial.cjs:7`, `jest.integration-timing.cjs:7` |
| 15 suite release-clock (10 + 4 + 1) | `release-clock-suites.cjs` |
| Các test bị bỏ qua: 1, 4, 9, 1 | `git grep it.skip` |
| Sáu tình huống của `affected-modules.test.mjs`; `dependentsOf` chỉ một nơi gọi | Đọc tệp, `git grep` |
| Không test tích hợp, HTTP, E2E nào đọc tệp `.md`; test đọc `docs/examples/*.xlsx`, `contract-v2/*.json` | `git grep`. Test đọc `.md` là unit và gate, vẫn chạy trong `quality` |
| Đổi ma trận không làm vỡ `deploy.needs` | `needs` dùng tên job `integration`; không có check bắt buộc theo tên |
| Redis an toàn khi thêm tiến trình | Mỗi suite một tiền tố; lệnh dừng cả máy chủ (`CLIENT PAUSE`) chỉ dùng trong `_serial` |

**Có test nào rơi khỏi mẫu số không:** không, theo cấu trúc tệp. 792 + 8 + 13 + 15 = 828. Chỗ có thể mất mà không ai thấy là trạng thái `skip` của từng ca (R-1).

## 8. Chưa kiểm được

- Bốn tiến trình chạy thật trọn bộ: RAM, kết nối, độ ổn định. Hệ số 1,37 lấy từ lượt thử `52069171913` trên một phần năm bộ test; tôi chỉ kiểm phép tính, không mở lại lượt đó.
- "Không chung tệp với R2 của Bảo": nhánh `fix/d6-bao-r2` chưa có trên `origin`.
- Bốn suite đỏ ngày 31/12 thấy ở `feat/ai-90` và `fix/d6-h2-r2`. Chưa chạy trên chính `int/d6-dev`, nhưng ba tệp đầu ở đó giống hệt `feat/ai-90` (`git diff` rỗng).
- Nguyên nhân chờ máy 5 → 8 phút suy từ bốn lượt bấm gần nhau; chưa xem hạn mức của tổ chức.
- Luật "PR xung đột thì không chạy workflow" dựa trên hiểu biết về GitHub, không mở PR thử.
- Bộ xếp mới chưa có mã nên chưa thử trên Linux.
