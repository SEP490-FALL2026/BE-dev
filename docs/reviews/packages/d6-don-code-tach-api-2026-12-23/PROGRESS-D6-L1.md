# Tiến độ Đợt 6 L-1 — ngày trong test (#141)

| Mốc                                                 | Kết quả                                                                                                                                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nền `origin/dev` và `origin/int/d6-dev` lúc bắt đầu | `2052da16e9c7fc1cdc611ebe23ce8da4bc04bf7e`                                                                                                                                                                     |
| Tái hiện                                            | Nhánh `mut/clock-2027`, SHA `1920326f8`, [CI 51879158487](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51879158487)                                                                                  |
| Đồng hồ                                             | Cả bốn job integration đặt runner sang `2027-01-02T05:00:00Z`. [Log in-band](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51879158487/job/160394323507) xác nhận container PostgreSQL đọc cùng ngày. |
| Chạy lại có chọn lọc                                | SHA `c8461e59d`, [CI 51883360744](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51883360744), 167/171 test xanh; sửa tiếp ba suite còn đỏ do đồng hồ của harness và năm hồ sơ trùng nhau.             |
| Chạy lại sau khi sửa ba suite còn đỏ                | SHA `16518d5db`, [CI 51883958926](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51883958926), cùng 19 suite ở ngày 02/01/2027.                                                                        |
| Nhánh bàn giao                                      | `test-d6-l1-test-dates`. GitHub đã có nhánh `test` nên không tạo được ref `test/d6-l1-test-dates`.                                                                                                             |
| Bảng VD                                             | L-1 kiểm bằng lượt chạy đổi đồng hồ của PLAN-D6-KL. VD-L1 của SPEC-D6-JKL thuộc phần seed L-3.                                                                                                                 |

## GAP

| Mã    | Mục và tệp                                                                         | Kết quả quan sát                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Xử lý                                                                                                                                                                                                                                                                           |
| ----- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | L-1, `test/integration/_serial/seed-check-runtime.integration-spec.ts`             | Lượt seed thực ở ngày 02/01 trả mã `4`, kỳ vọng `0`. Báo cáo có sáu bước xung đột, bốn bước bị chặn và bước hóa đơn `partial` do thiếu kỳ P2/P3.                                                                                                                                                                                                                                                                                                                      | Giữ nguyên kỳ vọng seed. L-3 đã có nợ #102 cho kỳ hóa đơn đầu năm. Shard 1 cũng đỏ ở seed-bootstrap vì lượt đầu không ra 0. Shard 2 đỏ ở seed-rerun, seed.integration và seed-emergency-seat. Các xung đột còn lại cần truy theo từng bước seed trước khi kết luận nguyên nhân. |
| GAP-2 | L-1, `prisma/migrations/20261231003000_requests_term_until_year_end/migration.sql` | Migration đã vào `dev` chủ động ném `P0001` khi có tổ chức và ngày nghiệp vụ sau năm 2026. Shard 3 đỏ ở `budget-lifecycle-upgrade`, `finance-invoices-upgrade` và `year-start-commitments-migration`. Shard 1 gặp cùng guard khi chạy `contract-fields-migration`, `direct-roles-preflight`, `final-release-upgrade` và `one-step-routing-migration`. Shard 2 gặp guard ở `devices-register-schema`, `cost-center-link-preflight` và `term-until-year-end-migration`. | Điều phối cần chốt cách phát hành hoặc chạy lại migration lịch sử trên DB có dữ liệu. Đề xuất giữ migration đã áp nguyên trạng và kiểm cơ chế chạy lại lịch sử riêng với fixture tái hiện dữ liệu tại mốc phát hành.                                                            |
| GAP-3 | L-1, `test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts`    | D-87 ghi trả `32258` thay vì `11935484` ngày 02/01. Fixture dự kiến cam kết đủ tháng đến hết năm, trong khi đường tính trả đọc các lát tháng đã lưu khi chúng tồn tại.                                                                                                                                                                                                                                                                                                | Cần xác định D-87 mô phỏng cam kết cũ không có lát tháng hay cam kết mới đủ lát tháng. Đề xuất dùng dữ liệu cam kết cũ nếu mục tiêu là tái hiện ca trước triển khai. Giữ kỳ vọng và chuyển phần phân tích nghiệp vụ sang lát F.                                                 |

| GAP-4 | L-1, `test/integration/requests/access-request-preview.integration-spec.ts` | Ngày 02/01, API tính 7 tháng cho yêu cầu 6 tháng và 11 tháng cho yêu cầu 10 tháng, kéo theo sai khác tiền và thuế. | Kỳ vọng hiện kiểm theo số tháng bắt đầu trong năm. Đề xuất kiểm lại chính sách về phần tháng đầu và tháng cuối trong lát F trước khi sửa số tiền hoặc cách đếm. |

## Đối chứng migration tại mốc phát hành

CI thử nghiệm ở SHA `3600f2439` dùng cùng mã test và cùng các tệp migration với `cca6af558`. Lượt chạy đặt runner và PostgreSQL vào 31/12/2026, xác nhận ngày nghiệp vụ `Asia/Ho_Chi_Minh` từ PostgreSQL, và triển khai lịch sử bằng `prisma migrate deploy`. Cả 10 suite nâng cấp xanh, 78/78 test. [CI 51888852499](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51888852499)

Giữ nguyên guard `P0001` cùng checksum của migration đã phát hành. Kết quả này kiểm chứng nâng cấp tại mốc phát hành. Lượt kiểm thử ngày 02/01/2027 vẫn còn các GAP về seed và tính tiền ghi ở trên.

CI chính của `cca6af558` xanh toàn bộ job kiểm thử. [CI 51884152579](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51884152579)

## Đối chứng cục bộ

Đối chứng ngày 26/12/2026 trên PostgreSQL 17 và Redis cục bộ. Lệnh `pnpm test:integration:serial --runTestsByPath test/integration/_serial/seed-check-runtime.integration-spec.ts` xanh 3/3 test, gồm mã thoát `0` khi seed lần đầu và `2` khi chạy lại.

## Phạm vi sửa

Các suite phụ thuộc đồng hồ dùng năm của fixture cho lịch nghiệp vụ, hoặc dùng ngày tương đối khi mục đích là một mốc trong tương lai. Kỳ vọng trạng thái, số tiền và số đếm được giữ theo cùng kịch bản.

## R1 theo D27-7 đến D27-9

- Gộp `origin/dev` tại `c58fd1aa1`. Bản `dev` có thêm mã Đợt 5B và AI sau khi prompt R1 được chốt, nên số suite được đếm lại trên nền mới.
- GAP-3: reset số tiền đã hoàn trên các dòng cam kết theo tháng trong fixture D-87. Kỳ vọng hoàn tiền giữ nguyên.
- GAP-4: các ca xem trước K2 dùng số tháng lịch có giao với kỳ sử dụng trong năm ngân sách.
- GAP-2 và GAP-1: CI và nightly chạy riêng 10 suite nâng cấp và 5 suite seed tại 05:00 UTC ngày 26/12/2026. Nightly `flows` dùng cùng ngày. GAP-1 còn nợ sửa seed ở Đợt 7.

| GAP mới | Mục và tệp                                                                 | Kết quả quan sát                                                                                                                                                                                              | Xử lý                                                                                |
| ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| GAP-5   | T4, `test/e2e/paid-request-to-seat.e2e-spec.ts`                            | Ngày ghim 01/06/2026 lệch năm chu kỳ của runner. Lượt 02/01 báo chu kỳ 2026 chưa mở, rồi ba bước sau thất bại. [Log E2E](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52505100845/job/162436798254) | Dùng 01/06 của năm ngân sách khi test chạy.                                          |
| GAP-6   | T4, `test/integration/requests/access-request-preview.integration-spec.ts` | Với 11.000.000 đ, `net * 1.15` cho chuỗi `12649999.999999998`.                                                                                                                                                | Cộng các khoản thuế nguyên theo từng nhóm để giữ tổng tiền 12.650.000 đ theo VD-L1c. |

Số suite theo `jest --listTests` với toàn bộ module, trước và sau `TEST_SKIP_RELEASE_CLOCK=1`:

| Job / runner              | Trước | Sau |
| ------------------------- | ----: | --: |
| Integration shard 1       |   257 | 252 |
| Integration shard 2       |   256 | 252 |
| Integration shard 3       |   256 | 251 |
| In-band timing            |     8 |   8 |
| In-band serial            |    14 |  13 |
| Integration release clock |     0 |  15 |
| Tổng                      |   791 | 791 |

### Các lượt kiểm chứng R1

GAP-11 phát sinh ở ca V-1 trong `test/integration/licensing/subscription-renewal-record.integration-spec.ts`: cộng
30 ngày vào đầu kỳ tháng 2 lệch lịch thanh toán một tháng, khiến lượt 29/01 báo điểm điều chỉnh kỳ mới. Fixture dùng
tháng lịch cho cả kỳ cũ và kỳ mới. Giữ kỳ vọng hai lượt quét đầu không phát cảnh báo. [Log shard 2 ngày 29/01](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508864134/job/162452066169)

| Lượt                               | SHA kiểm thử | GitHub Actions                                                                    |
| ---------------------------------- | ------------ | --------------------------------------------------------------------------------- |
| CI ngày thật                       | `84a8c1c19`  | [52508850444](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508850444) |
| CI ngày 02/01/2027                 | `7e048d000`  | [52508858998](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508858998) |
| CI ngày 29/01/2027                 | `7e048d000`  | [52508864134](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508864134) |
| Nightly ngày 02/01/2027            | `7e048d000`  | [52508868368](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508868368) |
| MUT-L1a và MUT-L1b ngày 02/01/2027 | `7e048d000`  | [52508854590](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52508854590) |

Log nightly xác nhận PostgreSQL dùng ngày 26/12/2026 cho job riêng, chạy đủ 15 suite với 113 test qua. Hai đối chứng tiền
xác nhận cả ba ca kiểm thử qua ở bản chuẩn và đỏ khi đưa hồi quy vào bản sao dùng một lần. Đối chứng cục bộ MUT-L1c và
MUT-L1d đều đỏ đúng assertion khi bỏ chốt `deploy` hoặc khi loại nhầm `seed-calendar`.

### Đối chiếu nhánh tích hợp

Shard 2 phát hiện thêm ba fixture phụ thuộc đồng hồ. [Log shard 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52509002806/job/162451861775)

| GAP mới | Mục và tệp                                                                   | Kết quả quan sát                                                                                                                                                                                                                                                                                  | Xử lý                                                                                                  |
| ------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GAP-7   | T5, `test/integration/requests/request-amount-term.integration-spec.ts`      | Preview bắt đầu kỳ ở 01/06 của fixture, còn yêu cầu lưu `submitted_at` theo ngày runner. Ngày 02/01, hợp đồng kết thúc sau kỳ 9 tháng tính từ ngày gửi, nên chi tiết trả về `termCutAt: null`. [Log shard 1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52509002806/job/162451861878) | Đặt ngày hết hợp đồng trong cả hai kỳ 9 tháng và sau kỳ preview 1 tháng. Giữ các kỳ vọng của ca T-R38. |
| GAP-8   | T5, `test/integration/budgets/shared-pool-line-identity.integration-spec.ts` | VD-F7 và VD-F2d đọc tổng quan lịch sử năm 2026. Harness năm 2027 không dựng chu kỳ 2026 nên các số liệu trả về `null`.                                                                                                                                                                            | Dựng chu kỳ 2026 cho fixture lịch sử.                                                                  |
| GAP-9   | T5, `test/integration/dashboards/super-admin-kpi1.integration-spec.ts`       | VD-I6 dựng chi phí kho tháng 11, nhưng đọc tổng quan vào tháng 1 của cùng năm. Tháng 11 chưa kết thúc theo đồng hồ báo cáo nên `poolMinor` bằng 0.                                                                                                                                                | Đọc hai báo cáo tại 01/12 của năm fixture, sau khi tháng 11 kết thúc.                                  |
| GAP-10  | T5, `test/integration/requests/year-start-carried-over.integration-spec.ts`  | F14 dựng sẵn ba tháng chuyển năm và dự kiến một tháng cũ đã duyệt. Số tháng duyệt thực tế còn phụ thuộc ngày chạy test, làm số giữ tăng từ 124 lên 125 triệu đồng.                                                                                                                                | Ghi rõ một tháng đã duyệt của năm cũ cùng số tiền tương ứng khi dựng fixture.                          |

### Kiểm chứng sau khi sửa fixture gia hạn cuối tháng

Tất cả các lượt dưới đây đều xanh. Các lượt CI đầy đủ gồm quality, HTTP, E2E và toàn bộ integration. Nightly 02/01 chạy
thêm mutation và `flows`. Lượt tích hợp 02/01 kiểm chứng bốn fixture phụ thuộc ngày chỉ có trên nhánh tích hợp. Lượt ngày
thật trên `int/d6-dev` kiểm luôn bản sửa gia hạn sau cùng.

| Lượt                          | SHA kiểm thử | GitHub Actions                                                                    |
| ----------------------------- | ------------ | --------------------------------------------------------------------------------- |
| CI ngày thật                  | `61abb5729`  | [52521161175](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52521161175) |
| CI ngày 02/01/2027            | `6b63513cd`  | [52521166412](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52521166412) |
| CI ngày 29/01/2027            | `6b63513cd`  | [52521156767](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52521156767) |
| Nightly ngày 02/01/2027       | `6b63513cd`  | [52521170915](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52521170915) |
| CI tích hợp ngày 02/01/2027   | `73fe6aa9e`  | [52518978891](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52518978891) |
| CI ngày thật của `int/d6-dev` | `4ead34e86`  | [52522171792](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52522171792) |
