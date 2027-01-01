# Readiness xác nhận gói 7B, PLAN-CI 0.4: CHƯA ĐẠT

Reviewer: subagent Opus, vai egm-implementation-readiness. Mã: `origin/int/d6-dev` `698f2c6c0` (`.github`, `test/config`, `scripts`, `package.json` giống hệt `origin/int/d6` `e0a3368d0`). Tài liệu: bản 0.4 chưa commit ở `be-docs-coordinator`.

| Critical | Required | Nit |
| ---: | ---: | ---: |
| 0 | 7 | 7 |

Hướng làm và các quyết định đều đúng. Bảy lỗi Required đều sửa bằng chữ, không đổi thiết kế. Ba lỗi đầu nguy hiểm nhất vì CI vẫn xanh trong khi chạy sai mã hoặc thiếu test.

## 1. Lỗi Required

### Q-1 | Task 3 bước 4: chép job `flows` nguyên văn thì mọi PR test nhầm nhánh `dev`

- Job `flows` ở `nightly.yml:194–197` checkout `ref: ${{ inputs.ref || 'dev' }}`. Ở `ci.yml` không có input này, nên biểu thức luôn ra `dev`.
- Ví dụ: PR làm hỏng luồng mua; `flows` chạy mã `dev` cũ, vẫn xanh. Ở `main` cũng vậy, nên cổng phát hành `D31-15` mất tác dụng.
- PLAN cũng chưa nói tên artifact; Task 4 bước 3 cần artifact này.
- **Chữ thay** (sau _"chép cách chạy của `nightly.yml` (đồng hồ, seed) cho tới khi PLAN-SEED đổi"_): _"; **bỏ** `with: ref` ở bước checkout (nightly mặc định `dev`), dùng lại neo `*postgres`, artifact tên `test-timings-flows`, `timeout-minutes: 20`. Ca kiểm: thân job `flows` ở `ci.yml` không chứa `inputs.ref`."_

### Q-2 | Task 0 bước 2: nightly không ghi `ref` thì mốc trước là của `dev`

- `nightly.yml:14` mặc định `dev`. Chạy `gh workflow run nightly.yml --ref ci/d7-speed` vẫn test `dev`, và reporter ở đó chưa ghi `cases`. Mốc `flows` chỉ có ở nightly, nên sẽ thiếu tên test.
- **Chữ thay:** _"Chạy `gh workflow run ci.yml --ref ci/d7-speed` và `gh workflow run nightly.yml --ref ci/d7-speed -f ref=<SHA commit này>`; kiểm dòng checkout của nightly."_

### Q-3 | Task 3 bước 2: bỏ `ci.yml:107–115` làm mất biến `TIMING`

- Đoạn 107–115 không chỉ là vòng dò. Nó có cả `TIMING=NO-TIMING` và nhánh `ALL` ⟹ `TIMING`. Script cũ chỉ in **hai** dòng (`paths`, `serial`). Xóa theo chữ hiện tại thì `timing` rỗng, bước `test:integration:timing` (điều kiện ở `ci.yml:312`) bị bỏ qua mà job vẫn xanh.
- PLAN cũng chưa ghi chữ ký hàm và dạng in ra, dù egm/05 R-13 đã yêu cầu.
- **Chữ thay** (câu _"Giữ ba đầu ra … `ci.yml:107–115`"_): _"`select-suites.mjs` xuất `selectSuites(changed: string[]): 'ALL' | 'NONE'` (danh sách trống là `ALL`). Chạy trực tiếp thì in ba dòng: `ALL`, `SERIAL`, `TIMING` hoặc `NONE`, `NO-SERIAL`, `NO-TIMING`. `ci.yml` đọc cả ba dòng bằng `sed -n 1p/2p/3p`; nhánh `main` và chạy tay đặt thẳng `PATHS=ALL SERIAL=SERIAL TIMING=TIMING`; thay cả đoạn 107–115. Ca kiểm: hai nhánh đều gán `TIMING`."_

### Q-4 | Task 4 bước 5: PR nháp chỉ sửa `.md` không chứng minh được `NONE`

- Workflow `pull_request` lấy từ commit gộp của PR. Nhánh tách từ `dev` mà chỉ có một tệp `.md` thì chạy `ci.yml` **cũ**: cũng ra `NONE` nhưng do script cũ, và `e2e-smoke` bị bỏ qua. Nếu nhánh có commit 7B thì diff so với `dev` không còn chỉ `.md`, nên ra `ALL`. `branches: [dev]` cũng không cho đổi đích.
- Chữ này do egm/05 R-5 đề xuất, đề xuất đó sai.
- **Chữ thay** (câu _"thêm một PR nháp chỉ sửa một tệp `.md` để thấy `NONE`"_): _"Ca chỉ `.md` trước khi gộp: trên nhánh tạm từ SHA nghiệm thu, commit một tệp `.md` rồi chạy `node scripts/ci/select-suites.mjs <SHA nghiệm thu> HEAD`, phải ra `NONE`. Bằng chứng trên GitHub lấy từ PR tài liệu đầu tiên sau khi 7B đã vào `dev`: `quality`, `http-contract`, `e2e-smoke` chạy; các job tích hợp và `flows` bị bỏ qua. Việc này không chặn nghiệm thu gói."_

### Q-5 | Task 1 bước 4: lệnh thiếu `--shards`, và nguồn số đo ghi cứng

- Lệnh ghi `pnpm ci:suite-seconds <thư mục>`, trong khi phần mô tả nói `--shards <n>` bắt buộc. Chạy đúng chữ thì lỗi.
- Run `52713289676` chỉ đúng khi SHA gốc còn là `698f2c6c0`. `fix/d6-bao-r2` đang thêm hai tệp test tích hợp; nếu gộp trước thì hai tệp đó thiếu số đo.
- **Chữ thay:** _"rồi `pnpm ci:suite-seconds <thư mục> --shards 3`, từ **lượt `ci.yml` xanh của Task 0** (cùng bộ tệp với SHA gốc); `52713289676` chỉ dùng để thử script khi SHA gốc còn là `698f2c6c0`."_

### Q-6 | "Danh sách tệp chưa có số đo phải rỗng" không thể đạt nếu không định nghĩa tập tệp

- PLAN không nói script so với tập nào. So với mọi `*.integration-spec.ts` thì luôn còn ít nhất 14 suite release-clock, cộng `_serial`: chúng không bao giờ có trong artifact của nhóm. Đã kiểm trên artifact `52713289676`: ba nhóm có đúng 786 tệp, không có tệp nào của release-clock.
- **Chữ thay** (câu _"In ra các tệp test chưa có số đo"_): _"In ra các tệp chưa có số đo, so với danh sách của `jest --config test/config/jest.integration.cjs --listTests --json` khi `TEST_SKIP_RELEASE_CLOCK=1` (đúng tập được chia nhóm, 786 ở `698f2c6c0`). Lấy cùng danh sách này để bỏ tệp không còn trong repo."_ Hàm lõi nhận danh sách làm tham số để test không phải chạy Jest.

### Q-7 | Task 2 bước 3: "RAM trống dưới 1 GB" dễ dừng nhầm

- `free -m` có hai cột: `free` và `available`. Cột `free` thấp là bình thường vì Linux dùng RAM rảnh làm bộ nhớ đệm đĩa. Đọc nhầm cột thì coder dừng cả gói (`D31-9`) dù máy còn RAM.
- **Chữ thay:** _"cột `available` của `free -m` dưới 1 GB (không dùng cột `free`)"_.

## 2. Nit

- **N-1 | Bảng tệp.** Task 0 sửa `ci.yml` nhưng dòng `ci.yml` ghi Task "2, 3". Chữ thay: _"0, 2, 3, 4"_. "Test Node cho hàm dựng dòng" chưa có tên tệp, và reporter chưa có hàm riêng (dòng nằm trong `onRunComplete`). Chữ thêm: _"tách `buildRow(rootDir, suite)`, xuất như `hookTimingsFile`; test ở `scripts/verify/timing-reporter.test.mjs`"_, thêm tệp vào bảng.
- **N-2 | Task 4 bước 3.** Chưa nói so lượt nào với lượt nào. `ci.yml` và nightly chạy trùng test, gộp chung thì tưởng là chạy hai lần. Chữ thêm: _"So `ci.yml` với `ci.yml`; riêng `flows` so nightly của Task 0 với job `flows` ở `ci.yml`. Test Node không qua reporter: đối chiếu bằng bảng sáu tình huống ở Task 3."_
- **N-3 | Task 3 bước 5.** Chưa nói ca kiểm làm bằng cách nào. Chữ thêm: _"đặt ở `check-script-order.test.mjs`, so nguyên văn dòng `if:` của từng job, và kiểm khối `pull_request` không có `paths`"_. Đủ bắt `MUT-7B6`.
- **N-4 | Bảng tệp.** `docs/guides/quy-trinh-code-ai.md` dòng 92 là câu cách chạy tay. Câu sai sau gói này là dòng **95** (_"Run của PR vào `dev` chỉ chạy module bị ảnh hưởng"_). Chữ thay: _"(dòng 92–95)"_. Chú thích `scripts/arch/module-edges.mjs:2` cũng nhắc `affected-modules.mjs`.
- **N-5 | Task 4 bước 2.** Cách tính chờ máy: _"`startedAt` của job trừ `completedAt` của `select`"_. Ngưỡng một phút hợp lý: phần lớn lượt gần đây chờ lâu nhất 6 → 22 giây.
- **N-6 | PLAN-SEED Task 6.** Bốn suite seed (656, 218, 206, 200 giây) về lại nhóm thường mà chưa có số đo. Mô phỏng trên `52713289676`: nhóm nặng nhất 17,9 phút, đo lại thì đều 16,0. Không vượt 25 phút, nhưng nên thêm: _"xong thì chạy lại `pnpm ci:suite-seconds`"_. PLAN-SEED:117 còn hai câu lặp về đồng hồ `flows`; giữ câu sau.
- **N-7 | SPEC:4.** Cùng một dòng vừa ghi _"phần B (CI) làm sớm"_ vừa ghi _"phần B (CI) làm sau"_. Chữ thay vế sau: _"phần B (CI) theo PLAN-CI.md, làm sớm (`D31-1`)"_.

## 3. Từng điểm của egm/05

| Điểm | Bản 0.4 | Còn thiếu |
| --- | --- | --- |
| Z-1 | Một phần | Q-3 |
| Z-2 | Đủ | |
| H-1, H-2 | Đủ | |
| S-1 | Đủ | N-7 là lỗi khác cùng dòng |
| S-2, S-3, S-4 | Đủ | |
| R-1 (Critical) | Đúng hướng, **một phần** | Q-1, Q-2, N-1, N-2 |
| R-2 | Một phần | Q-5, Q-6 |
| R-3 | Đủ | N-5 |
| R-4 | Đủ | |
| R-5 | Một phần | Q-4 |
| R-6 | Đủ | |
| R-7 | Một phần | Q-5 |
| R-8 | Đủ, PLAN-SEED đã sửa | N-6 |
| R-9 | Đủ (`D31-15`) | |
| R-10 | Một phần | Q-7 |
| R-11, R-12 | Đủ | |
| R-13 | Một phần | Q-3 |
| R-14 | Gần đủ | N-4 |

## 4. Đã kiểm và đúng

- Bảng sự kiện × job khớp điều kiện `if` hiện có và phần sửa ở bước 4; `deploy` chỉ chạy ở push `main`, nơi `flows` không bao giờ bị bỏ qua.
- Jest 30.4.2 gọi `shard()` rồi `sort()` trên cùng một đối tượng (`@jest/core` `build/index.js:3381–3414`).
- Run `52713289676`: đúng SHA `698f2c6c0`, xanh, đủ ba artifact 262 + 262 + 262 = 786 tệp, hết hạn 30/03/2027. Mô phỏng bốn nhóm với hệ số 1,37: mỗi nhóm 14,2 phút.
- `max_connections` không bị action `test-database` đổi, nên ngưỡng 90 hợp với mặc định 100 của PostgreSQL.
- Tệp CI, script, cấu hình test và tài liệu CI của `dev` giống `int/d6-dev` (chỉ khác `capability-graph.test.mjs`), nên `cherry-pick` lên `dev` khả thi.
- `fix/d6-bao-r2` không sửa tệp nào ở bảng tệp của gói này.
- `module-edges.mjs`: `dependentsOf` chỉ `affected-modules.mjs` dùng; `moduleEdges` còn `graph.mjs` dùng.

## 5. Chưa kiểm được

- Bốn tiến trình chạy trọn bộ trên GitHub; hệ số 1,37 vẫn là ước tính.
- Bốn suite đỏ vì ngày 31/12 có xanh trong tháng 1/2027 không. Không chạy thử ở ngày khác.
- Q-4 dựa trên cách GitHub chọn workflow cho `pull_request`; không mở PR thử.
- Chưa rà hết tên test có phần thay đổi theo ngày; tìm nhanh theo mẫu thì không thấy.
