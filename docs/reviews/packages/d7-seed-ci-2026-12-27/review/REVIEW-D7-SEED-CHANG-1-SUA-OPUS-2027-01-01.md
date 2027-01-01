# Review phần sửa gói 7A chặng 1 (Opus, 01/01/2027, lượt 2)

Nhánh `fix/d7-seed`, `git diff 058d1b0e4 cdf4b89c2`, SHA `cdf4b89c22bc6c9304320d329d748537da16fb3a`, 18 tệp, không tệp nào trong `src/modules/` hay `prisma/`.

## 1. Kết luận

**Mã và workflow đạt. Hướng dẫn nạp còn hai chỗ Required, chỉ sửa chữ trong `docs/guides/seed.md`.** Không có Critical.

- R1: lệnh tạo lại container `api` thiếu `API_IMAGE`, chạy đúng nguyên văn sẽ đổi image của API sang `latest`.
- R2: bảng _Thư nhận khi diễn_ hứa những thư hệ thống không bao giờ gửi cho Người duyệt chi, Super Admin và phần lớn cho IT Admin.
- PDF: 16/17 hóa đơn **giống từng byte** với bản trước phần sửa. Chỉ `W9-INV-12` đổi, và mọi số trên tệp khớp hệ thống lẫn dấu hiệu AI giả lập.
- `F1-05`: thêm `termMonths: 1` không che lỗi. `STOPPED` ở tháng 1 là luật trần 20 % chạy đúng. Kịch bản `MF-1` trong bảng demo chạy được ở tháng 1, nhưng ngân sách của phòng Kỹ thuật và Thiết kế hẹp cho Request 12 tháng gửi thêm (mục 6).

## 2. Lỗi

### Required

| # | Chỗ | Lỗi, cách thấy | Đề xuất sửa |
| --- | --- | --- | --- |
| R1 | `docs/guides/seed.md`, mục _Bốn hộp thư thật_, gạch đầu dòng _Trên VPS_ | Lệnh mẫu `docker compose --project-directory … up -d --force-recreate api` **không đặt `API_IMAGE`**. `docker-compose.prod.yml:74` khi đó lấy `ghcr.io/sep490-fall2026/be-dev:latest`, không phải image ở `releases/current-image`. `latest` chỉ dời khi workflow deploy chạy xong, deploy tay không dời; bản `latest` đã có sẵn trên máy thì Compose dùng luôn, không kéo lại. Hậu quả: API chạy mã khác với `worker`, với lệnh seed và với schema; hoặc không kéo được image và lệnh lỗi. Nạp mới và reset qua `seed.sh` tự chữa vì script tạo lại `api`, `worker` với đúng image; **`--continue` thì không**, API ở lại image sai. `containers.md:305` ghi rõ _none uses `latest`_, và `seed.md:166` cũng `export API_IMAGE` trước khi gọi Compose. **Bước này còn thừa**: bốn biến chỉ được đọc ở `src/cli/seed/seed-run.ts` và `seed.command.ts`; `seed.sh` chạy seed bằng `compose run --rm … api`, tức container mới đọc lại `.env.app` mỗi lần. Yêu cầu _phải tạo lại `api`_ đến từ đề bài A2, không phải coder tự thêm | **Bỏ bước tạo lại container**, ghi: _sửa xong `.env.app` thì chạy `seed.sh` ngay; lệnh seed mở container mới nên đọc được giá trị mới_. Nếu vẫn giữ, phải viết `API_IMAGE="$(head -n 1 /opt/slm/backend/releases/current-image)" docker compose …` |
| R2 | `docs/guides/seed.md`, bảng bốn biến, cột _Thư nhận khi diễn_ | Hệ thống chỉ có bảy mẫu email (`notifications.types.ts:1-8`): lời mời, ba mẫu về mật khẩu và email đăng nhập, mã ký hóa đơn, biên nhận ký, mã xác nhận. _Thông báo lô chờ duyệt chi_, _phiên bản ngân sách gửi duyệt_, _cấp/thu hồi_, _cảnh báo rà soát_, _vận hành/nhân sự_ đều chỉ là **thông báo trong ứng dụng**. Đếm DB sau một lượt nạp thật: Finance 44 thư (17 mã ký, 17 biên nhận, 10 mã xác nhận), `NV-ITA2` 6 thư (đều là biên nhận), **`NV-CEO` 0, `NV-SA` 0**, trong khi `NV-CEO` có 28 `SPEND_BATCH_SUBMITTED` và 9 `BUDGET_VERSION_AWAITING_DECISION` trong hộp thông báo. Người đặt hộp thư thật cho CEO rồi chờ thư trước hội đồng sẽ không thấy gì. Bảng viết từ chặng 1, lượt này chỉ dời chỗ | Finance: mã ký, biên nhận, mã xác nhận ngân sách. IT: biên nhận hóa đơn mình gửi. Người duyệt chi, Super Admin: chỉ thư tài khoản (đặt lại mật khẩu…), còn lại xem ở chuông thông báo. Dòng _Lưu ý_: nêu khoảng 44 thư vào Finance và 6 thư vào IT trong lượt nạp |

### Optional

| # | Chỗ | Nội dung |
| --- | --- | --- |
| O1 | `seed.md`, cùng mục | Chưa nói **đổi hộp thư trên DB đã nạp thì `--continue` báo xung đột** (`local-demo-account.api.ts:56`, `ACCOUNT_DIFFERS`, mã 4); phải đặt trước lượt nạp mới hoặc reset. Chưa nói `SEED_DEMO_SUPER_ADMIN_EMAIL` thắng `SEED_SUPER_ADMIN_EMAIL` (`seed.command.ts:34-36`). Cũng nên nhắc: nạp xong Finance đã dùng 17 trong 20 mã ký mỗi giờ (SPEC dòng 71), nên chờ hơn một giờ rồi mới diễn ký |
| O2 | `seed.md`, _Bước kiểm tra cuối_ | Lệnh `PUT` đúng (route, khóa, `value`, `reason`, quyền Super Admin, không khởi động lại). Thiếu: muốn nạp tiếp bằng `--continue` thì trả về `SIMULATED` trước, vì `ai-analysis.steps.ts:75,131` báo xung đột khi đang `MODEL`. Nếu phải thêm `AI_SERVICE_*` vào `.env.app` thì lần này mới cần tạo lại `api`, `worker`, và phải kèm `API_IMAGE` như R1. Thông báo thật của script là `refused:` chữ thường, hướng dẫn in `REFUSED:` |
| O3 | `check-script-order.test.mjs` | Thêm `needs: integration` vào `seed-dates` thì test vẫn xanh (W17). Khi bấm `seed_dates_only`, `integration` bị bỏ qua nên `seed-dates` cũng bị bỏ qua, và lượt chạy **xanh mà không kiểm ngày nào**. Một dòng `assert.doesNotMatch(seedDatesJob, /^    needs:/m)` là đủ |
| O4 | `demo-data-map.ts`, `demo-data-map.spec.ts` | Hai nhánh của phép so mới không có unit giữ: bỏ vòng _missing in map_ (P6) và bỏ sàn `declared.length < 2` (P7) đều sống. Phép kiểm gộp theo **gói**, không theo lô: ghi hai khóa Visio thuộc `m365-visio-stock` vẫn xanh |
| O5 | `DEMO-DATA-MAP.md` dòng kho | Coder đúng, **đề bài A3 và báo cáo review lượt trước (R3) sai**: DB cho thấy hai khóa `ASSIGNED` nằm ở hai lô mục đích `REQUEST` của `R56`, `R57`; lô `m365-visio-stock` có 3 suất, 0 khóa. Nhưng coder lệch đề bài mà không ghi GAP (luật cứng 1d) |
| O6 | `pdf-builders.ts` `taxTotals` | Ngoại tệ tính bằng số thực rồi `toFixed(2)`: `10.05 USD` ra thuế `1.00` (đúng `1.01`); `32.05 USD` ra thuế `3.21` nhưng tổng `35.25`, không cộng khớp. JPY in `.00`. Bộ dữ liệu hiện chỉ có `32.00 USD` nên chưa lộ. Tính theo xu nguyên rồi cộng số đã làm tròn là hết |
| O7 | `W8-INV-01` (có từ trước) | Tệp và hệ thống ghi kỳ `2026-12` (`serviceMonthOffset: -1`), dấu hiệu AI giả lập ghi kỳ `2027-01` (`period: '{month}'`, `documents.ts:38`). Đây đúng là bản đọc mà bảng demo bảo IT Admin mở, nên tháng đọc ra lệch tệp |
| O8 | `integration-release-clock` | Sau khi bỏ năm suite seed, job chỉ còn 188 giây nhưng giữ `timeout-minutes: 31`; theo quy tắc _lớn nhất cộng 50 %_ là 5 phút. Sàn 31 trong test có từ gói 7B |
| O9 | Lịch hằng tuần | Xem mục 5: trước khi lên `main`, lịch Chủ nhật không có `seed-dates` |

## 3. Việc A, B ⟹ mã ⟹ test

| Việc | Mã | Test, kết quả | Đánh giá |
| --- | --- | --- | --- |
| A1 | `seed.md` _Bước kiểm tra cuối_ | So `operating-parameters.controller.ts`, `parameter-definitions.policy.ts:360`, `ai-features-usage.md` §3 | Đúng |
| A2 | `seed.md`, hai mục đã nằm sau khối lệnh và phần reset | So `seed.sh:56`, `seed-local.mjs`, `docker-compose.prod.yml` | Nơi đặt biến đúng; lệnh tạo lại container **sai** (R1) |
| A3 | `DEMO-DATA-MAP.md:17`, `demo-data-map.ts`, `seed-v6-queries.ts:230` | `VD-7A5`; sửa bảng rồi so với DB thật (mục 4.3) | Đúng, xem O4, O5 |
| A4 | `seed-v6-queries.ts` `expectedSeller`; `seed-demo-people` `VD-7A15` | Đọc ca test: so chữ in, không chỉ so cờ | Đúng |
| A5 | `demo-documents.steps.ts` `buildInvoicePdf`, `pdf-builders.ts` `taxTotals` | Dựng thật 17 PDF; P1, P2, P3 đỏ | Đúng, xem O6 |
| A6 | `finance.steps.spec.ts` | Ca gọi bước thật, so thân `POST` hai năm | Đúng |
| A7 | `seed-demo-people` `VD-7A11` | `quantity` 12, `netAmount` `3756000`; thiếu phần điền sẵn thì `undefined` khác 12. Không chạy đột biến này | Đúng theo đọc mã |
| A8 | `demo-data-map.spec.ts` | Sai người, sai trạng thái, mỗi ca đòi đúng một lỗi có tên trường | Đúng |
| A9 | `seed-rerun` `VD-3`, `VD-12`; `poolSpentAmount` giữ `null` | Đòi đúng `'0'` ở tháng 1, đòi khác `null` ở tháng khác | Đúng |
| B1 | `nightly.yml`, `ci.yml` | Mục 4.1, mục 5 | Đúng |
| B2 | `check-script-order.test.mjs` | Mục 4.1 | Không nới lỏng so với `645413adf`, xem O3 |
| B3 | 1122, 1193, 495, 605 giây ⟹ 29, 30, 13, 16 phút | Tự tính lại từ số đo trong README | Đúng quy tắc, xem O8 |
| B4 | `suite-seconds.json` 801 suite | So khóa: thêm đúng 6 suite seed, không mất suite nào, mọi đường dẫn đều tồn tại | Đúng |

**GAP.** `GAP-6` nêu đúng nguyên nhân. Thiếu một GAP cho O5.

## 4. Đột biến tự chạy

### 4.1 Workflow (`node --test --test-name-pattern ^CI …check-script-order.test.mjs`; bản gốc xanh)

| Mã | Đột biến | Kết quả, dòng đỏ |
| --- | --- | --- |
| W1 | `default: true` | Đỏ: `must declare seed_dates_only boolean … defaulting to false` |
| W2 | Bỏ dấu `!` ở `integration-inband` | Đỏ: `integration-inband job if mismatch` |
| W4 | `continue-on-error` cấp job ở `seed-dates` | Đỏ: `must not use continue-on-error` |
| W5 | `fail-fast: true` | Đỏ: `seed-dates strategy block mismatch` |
| W6 | Bỏ bước `Build` | Đỏ: `seed-dates run commands mismatch` |
| W7 | Thêm `\|\| true` | Đỏ: `seed-dates run commands mismatch` |
| W8 | `if: false` ở bước chạy | Đỏ: `seed-dates: step if list mismatch` |
| W12 | `ref` mặc định `main` | Đỏ: `checkout must pin ref` |
| W16 | `if: >-` nhiều dòng, đảo nghĩa | Đỏ: `mutation job if mismatch` |
| W17 | `needs: integration` ở `seed-dates` | **Sống**, đáng sửa (O3) |
| W3, W9, W10, W11 | Bỏ service `redis`, `TEST_REDIS_URL`, `TEST_CLI_RUNTIME`, `test-database` của `seed-dates` | Sống. Test không khóa các phần này; `services` và hai biến môi trường cũng không được khóa ở job `integration` từ trước. Thiếu role database thì job đỏ khi chạy; ba chỗ còn lại tôi chưa chạy thử trên GitHub |
| W13, W14, W15, W18 | `FAKETIME` trong env, bỏ `cron`, viết đường dẫn `test-clock/`, `shell` nuốt lỗi | Sống. Là kiểu lách cố ý, hoặc chỗ bản `645413adf` cũng không khóa |

### 4.2 Unit

| Mã | Đột biến | Kết quả, dòng đỏ |
| --- | --- | --- |
| P1 | Bỏ `netOriginalAmount` | Đỏ: `Expected substring: "32.00 USD"` |
| P2 | Thuế USD làm tròn về số nguyên | Đỏ: `"3.20 USD"` |
| P3 | Tổng USD quên thuế | Đỏ: `"35.20 USD"` |
| P4 | Thuế VND không làm tròn | Sống. Tương đương với dữ liệu hiện có: mọi số tiền demo đều chia hết cho 10 |
| P5 | Tổng VND quên thuế | Đỏ: `"5.544.000"` |
| P6, P7 | Bỏ vòng _missing in map_; bỏ sàn 2 dòng | **Sống** (O4) |
| P8 | Bỏ so số lượng khóa | Đỏ: `Expected: true, Received: false` |

### 4.3 Sửa bảng rồi so với DB đã nạp

Đỏ đúng: `IN_STORE` 8 thành 7, `ASSIGNED` 2 thành 3, đảo hai trạng thái, xóa tên lô ở cột 4. Xanh dù sai: gán hai khóa cho `m365-visio-stock`; cột ghi chú _3 suất_ thành _9 suất_; `OPEN: 2` thành `OPEN: 5`.

**Dòng không có test nào đọc.** Bảng có 32 dòng. Test đọc **từ bảng** 12 dòng: 11 dòng Request và dòng kho. Còn 20 dòng (MF-2, MF-3, MF-4, MF-5, các flow phụ, ba dòng AI) chỉ được kiểm bằng hằng số viết riêng trong `seed-v6-queries.ts` và các suite seed, hoặc chỉ kiểm có chứa mã hay không. DB lệch thì một phần sẽ đỏ, nhưng **bảng ghi sai thì không đỏ**. Câu đầu tệp _mọi bản ghi … được kiểm tự động_ vì vậy rộng hơn sự thật.

## 5. Lượt chạy theo lịch và bấm tay

- `inputs` trống (sự kiện `schedule`): `!inputs.seed_dates_only` thành `true`, cả năm job cũ chạy, `seed-dates` luôn chạy, `ref` rơi về `dev`. Đúng.
- GitHub lấy tệp workflow của lịch từ **nhánh mặc định**, ở repo này là `main` (`refs/remotes/origin/HEAD`). `nightly.yml` trên `main` còn bản cũ: ba shard, không có `seed-dates`, không có `integration-release-clock`. Cho tới khi bản này lên `main`, lịch Chủ nhật chạy tệp cũ trên mã `dev`: không kiểm ba ngày, và 10 suite nâng cấp chạy ở giờ thật 2027 nên sẽ đỏ như `test/README.md` đã ghi.
- Bấm tay: chọn nhánh `dev` (hoặc `gh workflow run nightly.yml --ref dev -f seed_dates_only=true`) thì có ô mới. Chọn `main` thì không có ô này; gửi kèm `seed_dates_only` qua API sẽ bị từ chối vì input lạ. Phần này theo cách GitHub hoạt động, tôi không bấm thử.

## 6. `F1-05` và ngân sách tháng 1

Chạy cấu hình `flows` ở giờ thật 01/01/2027.

- Bỏ `termMonths: 1`: `STOPPED`, `RESERVE_DRAW_OVER_CAP`. Ca test dồn 12.152.000 đ cơ sở sang dự phòng, thành 24.262.000 đ; trần 20 % là 4.852.400 đ, Figma 12 tháng là 6.000.000 đ. Luật đúng, số đúng. Khẳng định của ca giữ nguyên.
- Trên dữ liệu demo **không dồn số**, `NV-ENG2` xin Figma 12 tháng: `SENT_TO_APPROVER`. Trong demo thật, `NV-ENG2` đã có `R28` cùng gói nên API trả 409 `ACCESS_REQUEST.OPEN_REQUEST_EXISTS`; chọn người khác hoặc gói khác.
- `R06` duyệt nhu cầu, `R06` và `R14` trình lô, duyệt chi: đều 200/201. `R21`, `R22` trả 422 đòi xác nhận đối chiếu, đúng ghi chú của bảng. Không kịch bản `MF-1` nào trong bảng hỏng.
- **Lưu ý khi diễn:** cơ sở còn lại của phòng Kỹ thuật là 18.152.000 đ. Sau một Figma 12 tháng của `NV-ENG2` cùng `R06`, `R14` còn 3.608.000 đ. Figma 12 tháng tiếp theo phải xác nhận dự phòng, Canva 12 tháng sau đó bị `STOPPED`; Canva 1 tháng thì vẫn đi tiếp. Phòng Thiết kế chỉ còn 2.216.000 đ: GitHub 12 tháng qua, Jira hoặc Canva 12 tháng sau đó bị `STOPPED`. Gửi Request ngoài kịch bản thì nên chọn 1 tới 3 tháng.

## 7. PDF đã dựng (ngày giả lập 08/01/2027)

| Hóa đơn | Chữ trên tệp | Hệ thống | Dấu hiệu AI |
| --- | --- | --- | --- |
| `W9-INV-12` | `4.00 USD`, `32.00 USD`, thuế `3.20 USD`, tổng `35.20 USD`, không có dòng quy đổi | `4.00 USD`, `netOriginal` 32.00, `netAmount` 800.000 đ (tỷ giá 25.000) | `USD`, 8, `4.00`, `32.00` |
| `W8-INV-01` (một dòng) | 313.000; 3.756.000; 375.600; 4.131.600 | 12, 313.000, 3.756.000 | Cùng số, lệch kỳ (O7) |
| `W8-INV-04` (hai dòng) | 4.000.000 và 375.000; cộng 4.375.000; 437.500; 4.812.500 | 9, 4.375.000 | 9, 4.375.000 |
| `W9-INV-17` | 212.000; 1.696.000; 169.600; 1.865.600; Bình Minh | 8, 1.696.000 | Cùng số, cùng tên Bình Minh |

So băm SHA-256 tệp dựng bằng mã `058d1b0e4` và `cdf4b89c2`: 16 hóa đơn VND trùng, chỉ `W9-INV-12` khác.

## 8. Sổ tệp

| Tệp | Mức đọc |
| --- | --- |
| `ci.yml`, `nightly.yml` | Diff đọc hết; `nightly.yml` đọc phần đầu và mọi đoạn đổi |
| `seed.md` | Đọc từ đầu tới hết _Dựng lại VPS_ bước 1; phần cuối tệp không đổi, chỉ đọc lướt |
| `check-script-order.test.mjs`, `demo-data-map.ts`, `demo-data-map.spec.ts`, `DEMO-DATA-MAP.md`, `pdf-builders.ts` | Đọc hết |
| `demo-documents.steps.ts` | Đọc hết diff và dòng 90 tới 420 |
| `demo-documents.steps.spec.ts`, `finance.steps.spec.ts`, `pdf-builders.spec.ts`, `mf1-request-contract.flow-spec.ts`, `seed-demo-people…`, `seed-rerun…`, `seed-v6-queries.ts`, `test/README.md` | Đọc hết diff và phần quanh chỗ đổi |
| `suite-seconds.json` | Tệp sinh: so khóa bằng script, không đọc từng số |

Đọc thêm: `seed.sh`, `docker-compose.prod.yml`, `seed-run.ts`, `seed.command.ts`, `seed-local.mjs` (phần chính), `deploy.yml`, `test-clock`, `operating-parameters.controller.ts`, `notifications.types.ts`.

Skill đã đọc: `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`. Phản biện là tự làm, không có reviewer độc lập thứ hai.

## 9. Chưa làm

- Không chạy lệnh Compose nào: Docker trên máy không bật, và không vào VPS. R1 kết luận từ tệp Compose, `seed.sh`, `containers.md`; image thật đang chạy trên VPS chưa xem.
- Không kiểm CI, nightly của coder (phiên chính kiểm). Không chạy lại `seed-rerun`, `seed-demo-people`.
- Chưa chạy đột biến U9, U10 và _bỏ phần điền sẵn_ ở mức integration; chỉ đọc ca test.
- Không gọi AI thật. Worktree đã sạch, các tệp tạm đã xóa.
