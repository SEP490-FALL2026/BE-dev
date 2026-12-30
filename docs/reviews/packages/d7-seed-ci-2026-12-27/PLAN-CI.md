# PLAN Đợt 7, phần B — CI nhanh hơn, không bỏ test

> **Cho người làm:** làm lần lượt từng task bằng skill `executing-plans`, đánh dấu từng ô. Đọc [SPEC.md](SPEC.md) mục 3 (B1 → B5) cùng lúc.

- **Bản:** 0.2 (31/12/2026), bản nháp. Owner chốt làm (`D31-1`): nhanh hơn, vẫn chạy đủ mọi test. Làm **sớm**, không chờ dữ liệu demo; bỏ Task 4 vì task đó sửa test. Chưa EGM, chưa giao code.
- **Mục tiêu:** một lượt CI đầy đủ dưới 25 phút, không bỏ và không gộp mất test nào.
- **Hiện nay** (ba lượt đầy đủ ngày 30/12 trên `int/d6` `e0a3368d0`): ba nhóm tích hợp 25 đến 42 phút, lệch nhau tới 16 phút; `integration-release-clock` 15 đến 19; `quality` 14 đến 17; `http-contract` 6 đến 8.
- **Cách làm:** chia tệp test theo thời gian đã đo thay cho mã băm tên tệp; bốn nhóm, mỗi nhóm bốn luồng (máy CI có bốn nhân, nay dùng hai).
- **Ước tính** từ số đo của lượt `52713959741` (792 tệp, 6.975 test, 12.678 giây): bốn nhóm bốn luồng còn khoảng 18 phút test mỗi nhóm, cộng 2 đến 3 phút cài đặt; nay nhóm lâu nhất 41 phút. Đã tính việc mỗi test chậm đi 1,37 lần khi chạy bốn luồng (đo ngày 27/12 trên một phần năm bộ test). Sau đó `quality` 14 đến 17 phút không còn là chỗ chờ lâu nhất.
- **Mã đối chiếu:** `origin/int/d6` `e0a3368d0`.

## Ràng buộc chung

- Nhánh `ci/d7-speed` tách từ `origin/int/d6-dev`, bắt đầu được ngay, song song với lượt R2: hai bên không chung tệp. Điều phối review rồi mới gộp vào `int/d6-dev`, và đưa sang `int/d6`. [PLAN-SEED](PLAN-SEED.md) tách nhánh sau thì có sẵn cách chia mới.
- Chỉ sửa `.github/`, `test/config/`, `scripts/`, `test/README.md`. Không sửa `src/`, không sửa tệp test nào trong `test/integration`, `test/http`, `test/flows`.
- Không đổi thời gian chờ của từng test, không thêm thử lại, không `continue-on-error`. Test chập chờn thì tìm nguyên nhân (B5).
- Giữ nguyên `permissions`, `concurrency`, mọi cổng và danh sách `needs` của `deploy`.
- Suite `_serial` và `*.timing-spec.ts` vẫn chạy một luồng.
- Mỗi task một commit; test đỏ đúng lý do trước khi sửa. Ghi run ID và số phút vào `PROGRESS-D7-CI.md`.

## Tệp

| Tệp                                                                                     | Việc        |
| --------------------------------------------------------------------------------------- | ----------- |
| `test/config/suite-shards.cjs`, `timed-sequencer.cjs`, `suite-seconds.json` (mới)       | Task 1      |
| `scripts/ci/update-suite-seconds.mjs`, `scripts/verify/suite-shards.test.mjs` (mới)     | Task 1      |
| `test/config/jest.integration.cjs`, `package.json`                                      | Task 1      |
| `.github/workflows/ci.yml`, `nightly.yml`, `scripts/verify/check-script-order.test.mjs` | Task 2, 3   |
| `scripts/ci/affected-modules.mjs`, `scripts/verify/affected-modules.test.mjs`           | Task 3: xóa |
| `test/README.md`                                                                        | Task 3, 4   |

### Task 1: chia nhóm theo thời gian

**Tạo ra:**

- `suite-shards.cjs`: `assignShards(files: string[], seconds: Record<string, number>, shardCount: number): string[][]`. Tệp chưa có số đo lấy trung vị của các số đang có (không có số nào thì 1). Xếp dài trước, bằng nhau thì theo tên; mỗi tệp vào nhóm đang nhẹ nhất. Đường dẫn so với gốc repo, dấu `/`.
- `timed-sequencer.cjs`: lớp kế thừa `@jest/test-sequencer`, ghi đè `shard(tests, { shardIndex, shardCount })` bằng `assignShards`, và `sort(tests)` để tệp dài chạy trước. Gói này không nằm ở `node_modules` gốc; lấy qua chuỗi `jest` → `@jest/core` → `@jest/test-sequencer` bằng `createRequire`, không thêm phụ thuộc. Đã thử trên máy với Jest 30.4.2: lấy được, đủ hai hàm.
- `update-suite-seconds.mjs <thư mục>`: đọc mọi tệp báo cáo có `runner` bằng `integration`, ghi `suite-seconds.json` xếp theo tên, làm tròn một số lẻ. Tệp test không còn trong repo thì bỏ. Script package `ci:suite-seconds`.

Các bước:

- [ ] **Bước 1.** `suite-shards.test.mjs` (`node --test`, nằm trong `pnpm test:scripts`):
  - `VD-7B3`: thêm tệp chưa có số đo ⟹ có mặt đúng một lần; số đo của tệp đã xóa không làm lỗi và không sinh tệp lạ.
  - Mọi `shardCount` từ 1 tới 6: hợp của các nhóm bằng danh sách vào, không trùng.
  - `{ a: 10, b: 9, c: 2, d: 1 }`, hai nhóm ⟹ `[a, d]` và `[b, c]`, mỗi nhóm 11.
  - Cùng danh sách nhưng đảo thứ tự vào ⟹ cùng kết quả: bốn máy CI phải tự tính ra cùng một cách chia.
- [ ] **Bước 2.** Chạy, đỏ vì chưa có tệp. Viết `assignShards`. Xanh.
- [ ] **Bước 3.** Viết `timed-sequencer.cjs`; khai `testSequencer` trong `jest.integration.cjs`. `suite-seconds.json` lấy từ artifact `test-timings-integration-*` của lượt CI xanh mới nhất, tải bằng `gh run download`, ghi run ID vào PROGRESS.
- [ ] **Bước 4.** Kiểm đủ bằng Jest thật: `--listTests` không bỏ qua bước chia, nên viết ca so `--listTests` với hợp của bốn lượt gọi `shard()` của lớp trên cùng danh sách. Không sót, không trùng.
- [ ] **Bước 5.** Đột biến phải đỏ: bỏ tệp chưa có số đo; chia theo thứ tự vào thay vì theo thời gian (ca đảo thứ tự); luôn cho vào nhóm đầu. Commit.

### Task 2: bốn nhóm, bốn luồng

- [ ] **Bước 1.** Sửa ca _CI shard matrix covers exactly the denominator…_ để đòi thêm `--maxWorkers=4` và để kiểm cả `nightly.yml`. Đỏ.
- [ ] **Bước 2.** `ci.yml`, `nightly.yml`: `shard: [1, 2, 3, 4]`, `--maxWorkers=4 --shard=${{ matrix.shard }}/4`. `http-contract`: `--maxWorkers=4`. `integration-release-clock` giữ hai luồng, vì chỉ còn mười suite nâng cấp.
- [ ] **Bước 3.** Chạy CI tay trên nhánh. Bộ nhớ, số kết nối PostgreSQL hoặc Redis chạm trần ⟹ ghi số đo, hạ `integration` xuống ba luồng và năm nhóm rồi đo lại; vẫn không ổn ⟹ GAP. Commit.

### Task 3: PR vào `dev` luôn chạy trọn bộ (`D27-17`)

- [ ] **Bước 1.** Sửa ca _CI gates every test job on the selection…_: bước chọn không còn đọc `BASE`, luôn ra `paths=ALL`, `serial=SERIAL`, `timing=TIMING`; giữ nhánh `SKIP_DEPLOY_DEV` ra `run=false`. Đỏ.
- [ ] **Bước 2.** `ci.yml`, job `select`: bỏ phần tính module, `fetch-depth: 0`, `setup-node`, biến `BASE`. Các job tích hợp bỏ nhánh `$PATHS`. Giữ tên job `select` và điều kiện `run == 'true'`.
- [ ] **Bước 3.** Xóa `affected-modules.mjs` và test của nó sau khi `git grep affected-modules` chỉ còn tài liệu lịch sử; `scripts/arch/module-edges.mjs` còn dùng ở nơi khác thì giữ, sửa chú thích đầu tệp. Cập nhật chú thích đầu `ci.yml` và bảng CI của `test/README.md`. Commit.

### Task 4: nghiệm thu

- [ ] **Bước 1.** `VD-7B2`: ba lượt CI đầy đủ liền nhau trên cùng SHA, đều xanh, mỗi lượt dưới 25 phút tính từ job đầu tới job cuối. Test nào đỏ rồi tự xanh là chập chờn: tìm nguyên nhân, làm lại từ lượt đầu.
- [ ] **Bước 2.** So tổng số suite và số test trước, sau: phải **bằng nhau** (nay 792 tệp, 6.975 test ở ba nhóm tích hợp). Tổng phút máy không tăng.
- [ ] **Bước 3.** `timeout-minutes` của mỗi job đổi thành số đo lớn nhất cộng 50 %. `test/README.md`: bảng số đo mới, cách chạy `ci:suite-seconds`, khi nào cần chạy lại (các nhóm lệch nhau quá năm phút).
- [ ] **Bước 4.** Một lượt nightly xanh đúng SHA. Commit.

**Không làm bộ nhớ đệm biên dịch của Jest** (B3 việc 4) trong lượt này: chỉ lợi 13 đến 17 giây mỗi luồng mà thêm 83 MB phải tải về mỗi job.

## Xong khi

`VD-7B1`, `VD-7B2`, `VD-7B3` có bằng chứng; ba run ID của Task 4; bảng GAP đã được trả lời; điều phối review đủ 16 dòng.
