# PROMPT — #141, lượt R1: CI phải xanh khi sang năm 2027 — coder: Bảo

**Bối cảnh:** nhánh `test-d6-l1-test-dates` xanh ở ngày hôm nay nhưng còn đỏ với đồng hồ 02/01/2027, vì bốn GAP trong `PROGRESS-D6-L1.md`. Điều phối đã truy nguyên nhân, Owner đã chốt (`D27-7` → `D27-9`). Việc này **gấp, xong trước 01/01/2027**: tạm dừng lát F ở điểm commit gần nhất, làm xong rồi quay lại F.

**Thứ tự ưu tiên khi hai tài liệu khác nhau:** prompt này; `PLAN-D6-KL.md` mục L-1; `PROMPT-D6-BAO.md`; skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- Nhánh `test-d6-l1-test-dates` từ `6bbaf61c7`. Gộp `origin/dev` vào trước khi sửa (`dev` chỉ thêm tài liệu).
- `DECISIONS.md` ngày 2026-12-13 trên `origin/dev` có `D27-7`, `D27-8`, `D27-9`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Bốn GAP: nguyên nhân và cách xử lý

| GAP | Nguyên nhân | Quyết định |
| --- | --- | --- |
| 3, hoàn tiền D-87 | Test giả lập _chưa hoàn lần nào_: xóa dòng ở `budget_commitment_releases`, đưa `budget_commitments.released_minor` về 0, nhưng quên `budget_commitment_months.released_minor`. Lần hoàn đầu đã lấy 967.742 đ của tháng 1, nên tháng 1 chỉ còn 32.258 đ | Mã đúng. Sửa **dữ kiện** của test, giữ kỳ vọng (`D27-7`) |
| 4, số tháng 6 ⟹ 7 | Gói `K2` tính theo **tháng lịch** (`QĐ-104k`(1), T-1 của SPEC đợt 3): 02/01 → 01/07 chạm 7 tháng. Test đếm tháng cuốn. Từ tháng 7 tới tháng 12 hai cách ra cùng số nên không lộ | Mã đúng. Sửa **cách test tính kỳ vọng** (`D27-7`) |
| 2, migration `20261231003000` | Cố ý từ chối chạy sau năm 2026 khi DB có tổ chức. VPS đã chạy ngày 25/12 | Không sửa migration. Mười suite chạy ở job riêng, đồng hồ 2026 (`D27-8`) |
| 1, seed | Lỗi thật của seed trong tháng 1 | Năm suite seed và job `flows` tạm chạy ở đồng hồ 2026 (`D27-9`). Seed và CI sẽ được làm lại ở **Đợt 7**; **không** sửa `src/cli/seed/` ở lượt này |

## Việc

Mỗi task một commit.

### T1. D-87

`test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts`, ca `D-87 end to end`: trong giao dịch đang dựng lại sổ cũ, cạnh câu `UPDATE budget_commitments SET released_minor = 0`, thêm câu đưa `released_minor` của **mọi** dòng `budget_commitment_months` thuộc cam kết của `requestId` về 0. Không xóa dòng: trigger của bảng cấm xóa. Không đổi `shareFrom`, không đổi kỳ vọng.

### T2. Số tháng của `K2` ở màn xem trước

`test/integration/requests/access-request-preview.integration-spec.ts`: ba ca đỏ (`shows the amount…`, `with no tax profile…`, `with a tax profile…`) lấy số tháng bằng `calendarMonthsIn({ start: today, lastHeldOn: <ngày cuối của kỳ>, year })` ở `src/core/term-limit.ts`; ngày cuối của kỳ 10 tháng lấy bằng `termEndOf`. Sửa chú thích `months that begin` và `months left of the year` cho khớp. **Không** sửa `monthsOf` ở `request-harness.ts`: nhiều suite khác đang dùng đúng.

Con số viết tay đã có ở unit `pricing.policy.spec.ts` (`K2 31/01->15/03 calendar 3m`), không cần thêm.

### T3. Job đồng hồ 2026

Đợt 7 sẽ làm lại CI cho nhanh hơn, nên ở đây chỉ làm đúng các mục dưới, không tối ưu hay sắp xếp lại gì thêm.

1. **Một danh sách duy nhất:** `test/config/release-clock-suites.cjs`, xuất hai mảng đường dẫn. Đầu tệp ghi vì sao: nhóm nâng cấp ở lại lâu dài; nhóm seed là **tạm**, gỡ khi Đợt 7 làm lại seed.
   - `parallel`, mười suite nâng cấp: `budgets/budget-lifecycle-upgrade`, `catalog/contract-fields-migration`, `devices/devices-register-schema`, `identity-access/direct-roles-preflight`, `organization/cost-center-link-preflight`, `platform/final-release-upgrade`, `platform/finance-invoices-upgrade`, `requests/one-step-routing-migration`, `requests/term-until-year-end-migration`, `requests/year-start-commitments-migration`; bốn suite seed: `installation/seed`, `installation/seed-bootstrap`, `installation/seed-rerun`, `installation/seed-emergency-seat`.
   - `serial`: `_serial/seed-check-runtime`.
   - Không đưa `installation/seed-calendar` vào: suite này tự giả ngày và đã xanh ở 02/01/2027.
2. **Cấu hình Jest:** `jest.integration.cjs` và `jest.integration-serial.cjs` thêm các tệp đó vào `testPathIgnorePatterns` **chỉ khi** `TEST_SKIP_RELEASE_CLOCK=1`. Không có biến thì như cũ, để `pnpm test:discovery` và lệnh chạy tay không đổi. Mẫu loại trừ phải khớp **đúng một tệp**: `seed.integration-spec.ts` không được kéo theo `seed-calendar`.
3. **Lệnh:** `pnpm test:integration:release-clock` chạy nhóm `parallel` với `--maxWorkers=2`, rồi nhóm `serial` tuần tự. Một nhóm đỏ thì lệnh đỏ, nhưng vẫn chạy nốt nhóm kia.
4. **`ci.yml`:** job mới `integration-release-clock`, chạy khi `run == 'true'` và (`paths != 'NONE'` hoặc `serial == 'SERIAL'`); luôn chạy đủ danh sách. Có `postgres`, `redis`, và đủ biến môi trường của `integration-inband` (kể cả `TEST_DATABASE_BOOTSTRAP_URL`, `TEST_CLI_RUNTIME`). Hai job `integration`, `integration-inband` đặt `TEST_SKIP_RELEASE_CLOCK: '1'`. Job `deploy` **phải** chờ job mới trong `needs`.
5. **Đặt đồng hồ:** dùng lại bước của `mut/clock-2027`, ngày `2026-12-26 05:00:00` UTC. Đây là ngày cả 15 suite đã xanh thật ở run `51889678452`. Đặt **sau** checkout, cài gói, build; trả lại giờ thật bằng bước `if: always()` **trước** khi tải artifact, vì lệch giờ làm hỏng kết nối mạng. Kiểm cả ngày trong PostgreSQL. Bước này dùng ở nhiều job nên đặt thành composite action ở `.github/actions/`.
6. **`nightly.yml`:** thêm job tương tự, đặt `TEST_SKIP_RELEASE_CLOCK: '1'` ở hai job integration, và cho job `flows` chạy ở cùng đồng hồ 2026: `pnpm test:flows` nạp seed demo theo ngày thật nên cũng sẽ đỏ từ 01/01.
7. **Test của CI:** `scripts/verify/check-script-order.test.mjs` đang kiểm đúng danh sách job và dòng `needs` của `deploy` ⟹ cập nhật theo job mới. Thêm một test: mọi đường dẫn trong danh sách có tệp thật; đặt biến thì `jest --listTests` mất **đúng** các tệp đó, không hơn không kém.
8. **Tài liệu:** `test/README.md` (bảng runner, bảng CI) ghi job mới, và nói rõ: từ 01/01/2027 chạy tay 15 suite này trên máy sẽ đỏ, xem kết quả ở job. `docs/guides/seed.md` ghi: từ 01/01/2027 tới khi Đợt 7 làm lại seed, không chạy `seed:reset`.

### T4. Chạy với đồng hồ 2027, đủ mọi loại test

Lượt trước chỉ bốn job integration đổi giờ; unit, gates, HTTP và E2E **chưa** từng chạy ở năm 2027. Trên nhánh `mut/clock-2027` (không merge), dựng từ SHA cuối của nhánh bàn giao:

- Đặt đồng hồ 2027 cho **mọi** job có chạy test: `quality` (chỉ quanh `pnpm check`), `http-contract`, ba shard `integration`, `integration-inband`, `e2e-smoke`. Job `integration-release-clock` giữ đồng hồ 2026.
- Chạy **trọn bộ**, không chọn lọc, hai ngày: `2027-01-02 05:00` UTC (thứ Bảy, đầu năm) và `2027-01-29 05:00` UTC (thứ Sáu, cuối tháng).
- Chạy thêm `nightly.yml` với ngày 02/01 cho các job integration và `mutation`; `flows` giữ đồng hồ 2026.

Đỏ thì phân loại:

- Ngày viết cứng trong test ⟹ sửa như PLAN L-1.
- Liên quan tiền, quyền, thu hồi mà chưa rõ mã hay test sai ⟹ GAP, dừng ca đó, báo.
- **Không** thêm suite vào danh sách đồng hồ 2026 để cho xanh. Thấy cần thêm ⟹ GAP, hỏi.

### T5. Gộp

1. CI trên nhánh `test-d6-l1-test-dates` ở ngày thật, đúng SHA cuối: xanh.
2. Cập nhật `PROGRESS-D6-L1.md`, rồi **báo Owner ngay**. Không mở PR; điều phối review rồi mới đưa vào `dev`.
3. Gộp vào `int/d6-dev`, chạy CI. Lát G trên nhánh đó có test mới chưa thử với năm 2027 ⟹ chạy thêm một lượt đồng hồ 02/01/2027 trên `int/d6-dev`, sửa test của G nếu đỏ vì ngày. Bước này không chặn việc báo xong ở mục 2.
4. Từ nay test mới của mọi lát phải chạy được ở cả 2026 và 2027.

## Bảng kiểm

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-L1a | Ngày 02/01/2027; cam kết 12.000.000 đ, 1.000.000 đ mỗi tháng; điều chuyển cũ chưa hoàn lần nào; quyền kết thúc 03/01 | Hoàn tất thu hồi | Hoàn đúng một lần **11.935.484 đ** (12.000.000 trừ hai ngày đầu tháng 1) | `D-87 end to end…`, đồng hồ 02/01 |
| VD-L1b | Ngày 02/01/2027; `K2` 1.000.000 đ/tháng, xin 6 tháng | Xem trước | 7 tháng, 7.000.000 đ | `shows the amount…`, đồng hồ 02/01 |
| VD-L1c | Như trên, xin 10 tháng, thuế 10 % khấu trừ, 5 % không | Xem trước | 11 tháng: trước thuế 11.000.000, thuế 1.650.000, tổng trả 12.650.000 đ | `with a tax profile…`, đồng hồ 02/01 |
| VD-L1d | Đồng hồ 02/01/2027 | Chạy trọn bộ | Mọi job xanh; job đồng hồ 2026 chạy đủ 15 suite | run CI |

Các tên test trên đã có sẵn, **không** đổi tên.

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-L1a | Bỏ câu đặt lại `budget_commitment_months` ở T1 | VD-L1a, ra 32.258 |
| MUT-L1b | `pricedMonthsInYear` dùng `monthsBeginningIn` cho `K2` | VD-L1b, VD-L1c |
| MUT-L1c | Bỏ `integration-release-clock` khỏi `needs` của `deploy` | `check-script-order.test.mjs` |
| MUT-L1d | Mẫu loại trừ của `seed` khớp cả `seed-calendar` | test danh sách ở T3 mục 7 |

MUT-L1a, L1b chạy trên nhánh `mut/` với đồng hồ 02/01.

## Chỗ dễ sai nhất

1. Quên `needs` của `deploy`: 15 suite đỏ mà vẫn deploy được.
2. Loại 15 suite khỏi hai job cũ nhưng job mới không chạy đủ: CI xanh vì **không chạy**. Dán vào PROGRESS số suite của ba shard, in-band và job mới, trước và sau; tổng phải bằng nhau.
3. Trả giờ thật sau bước tải artifact: tải lên lỗi.
4. Báo xanh ở lượt chỉ chạy vài suite. Lượt nghiệm thu phải là trọn bộ.

## An toàn

Không mở PR vào `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Không đổi giờ máy của bạn, chỉ đổi giờ runner trên GitHub. Không sửa mã trong `src/`, không sửa migration.

## Báo xong

SHA cuối; run ID của CI ngày thật, CI 02/01, CI 29/01, nightly; bảng số suite; GAP còn mở. Xong thì quay lại lát F và làm tiếp Đợt 6 theo thứ tự cũ.

## Luật cứng

1. Làm đúng prompt này và PLAN-D6-KL mục L-1. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D6-L1.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD, trừ các test có sẵn đã nêu tên ở bảng trên. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. Không `git stash` trần, không ghi công AI trong commit. Không ghi token, email thật, dữ liệu thật vào tệp, test hay log.
