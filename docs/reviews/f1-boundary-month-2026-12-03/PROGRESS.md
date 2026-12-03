# Tiến độ F-1 tháng ranh giới

Nhánh `fix/f1-boundary-month` bắt đầu tại `origin/dev` `88a57068`. SPEC 2.1 ghim mã nguồn tham chiếu `2879dc1a5`. [Các quyết định khi triển khai](DECISIONS-CODER.md) ghi lại vị trí module và cách truy cập dữ liệu đã đổi theo cấu trúc hiện tại.

## Task và commit

| Task     | Commit                                                     | Bằng chứng chính                                                                                                                          |
| -------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| T1       | `49d2e257`                                                 | `src/core/term-limit.spec.ts` kiểm ngày bắt đầu và ranh giới 31/12.                                                                       |
| T2       | `0edaa67b`, `2e3d5457`                                     | `renewal-boundary.service.spec.ts` kiểm lát cam kết, giá đã giữ và trường hợp thiếu dữ liệu. Đã khởi tạo AppModule qua lệnh xuất OpenAPI. |
| T3       | `a158f24f`                                                 | `repricing/renewal-pricing.policy.spec.ts` và `repricing/repricing.service.spec.ts` kiểm giá từ ngày bắt đầu tính tiền.                   |
| T4       | `83a6f485`                                                 | Test lát cam kết theo ngày bắt đầu tính tiền, gồm trường hợp năm hiện tại bằng 0.                                                         |
| T5       | `36bc84e4`                                                 | Test chuỗi bàn giao, Request cấp mới và record do tiếp tục tạo.                                                                           |
| T6       | `10d36b5b`                                                 | Test áp seat-tháng vào lát cũ, giới hạn bởi số dư lát.                                                                                    |
| T7       | `a3b2ea92`                                                 | Test chi phí đang chạy với dữ liệu thiếu cam kết, ghế nền và Cost Center.                                                                 |
| T8a, T8b | `65899262`                                                 | Test lượt 01/01, cam kết bằng 0 và cách tách số của Request đang xét khỏi số của các Request khác.                                        |
| T9       | `3a648e88`, `caf25eb8`, `bcb4b52e`, `c8e894be`, `2a622d5b` | `renewal-boundary-month.integration-spec.ts`, `renewal-request.integration-spec.ts`, `renewal-term-end.integration-spec.ts`.              |
| T10      | `575ba390`                                                 | README ba module, sơ đồ module và [ghi chú hợp đồng API cho điều phối](API-DOCS-CHANGES.md). OpenAPI đã xuất lại và khớp bản gốc.         |
| T11      | CI và seed đã qua                                          | Chờ review Opus độc lập và Owner duyệt PR.                                                                                                |

## Kiểm tra tiêu chí chấp nhận

| Tiêu chí | Kết quả đã kiểm                                                                                                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1     | S1 qua tích hợp. 1.800.000, 3 tháng, lát tháng 4–6.                                                                                                                                            |
| AC-2     | S5 qua tích hợp. Giá 2.400.000, lát tháng 3–6. Lát tháng 3 của Request cấp muộn có giá trị 0.                                                                                                  |
| AC-3     | S2 qua tích hợp sau khi hoàn tất `EXTEND`. 01/01 ghi 600.000 cho Request cũ và 1.800.000 cho Request mới. Cùng kịch bản khi `EXTEND` vẫn mở đã qua CI.                                         |
| AC-4     | Đã kiểm logic phân tách số qua unit. Ca HTTP mới kiểm 600.000 của R1 trong phần đã giữ và 1.800.000 của R2 trên màn duyệt chi đã qua CI.                                                       |
| AC-5     | `renewal-boundary-month.integration-spec.ts` kiểm cam kết năm nay bằng 0, audit `NO_CURRENT_YEAR_COMMITMENT` và chi phí đang chạy tháng 12 trước/sau gia hạn. Các assertion mới chờ CI.        |
| AC-6     | `running-uncommitted-renewal.policy.spec.ts` kiểm S6/S7. `year-start-commitments-batch-boundary.service.spec.ts` kiểm R1 hết 01/04 giữ lát đến tháng 4 dù R2 đã áp.                            |
| AC-6b    | S9 qua tích hợp. 01/01 ghi 600.000 và 1.800.000. Chính sách loại trừ lát cấp nhóm được kiểm bằng unit test.                                                                                    |
| AC-7     | Qua tích hợp. Tháng 3 có 270.968 và 329.032 cùng áp vào R1. Tháng 4 có 600.000 áp vào R2.                                                                                                      |
| AC-8     | Đã kiểm bằng unit test về cam kết của Request có toàn bộ hoặc một phần quyền sử dụng.                                                                                                          |
| AC-9     | Test batch kiểm ba ca mốc tháng cuốn K1 cùng ca R1 đã lưu số khi R2 áp. `year-start-commitments-kept.integration-spec.ts` có ca lượt 01/01 với seat K1 đã cấp của dữ liệu cũ, chờ CI.          |
| AC-10    | Qua hai ca tích hợp. Từ chối hoặc rút R2 giữ nguyên lát tháng 3 của R1 và không tạo cam kết cho R2.                                                                                            |
| AC-11    | Qua unit và tích hợp. Lượt 01/01 hoàn tất và chỉ các Request có giá dương được ghi cam kết.                                                                                                    |
| AC-12    | Qua tích hợp. Tháng 4 có 1 ghế bận, 19 ghế trống và 570 ghế-ngày trống của KPI-4 trên 20 ghế. Lát và ghế được tạo qua nghiệp vụ thật. Mức tối thiểu lịch sử được khóa qua repository sản xuất. |
| AC-13    | Seat nhập nền qua tích hợp. Chuỗi tiếp tục rồi bàn giao qua unit test.                                                                                                                         |
| AC-14    | OpenAPI khớp byte và các kiểm tra local theo phạm vi đã qua. CI toàn nhánh và seed v5b đã qua. Chờ review Opus độc lập.                                                                        |

## Lần chạy kiểm chứng

- 2.587 test ở 242 suite của các module liên quan và 371 static gate đã qua trước các thay đổi cuối về fixture tích hợp.
- Chạy tích hợp chọn lọc trên PostgreSQL 17 dùng riêng ở localhost để xác minh lỗi fixture báo trong vòng CI ban đầu. Suite mới qua 7 ca. Lần chạy lại `renewal-request`, `seat-month` và `year-start-commitments-renewal` qua 36 ca. `renewal-term-end` qua ở lần chạy đầu.
- [CI `46916641437`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46916641437) trên `575ba390` báo lỗi format của `test/support/next-year-budget-harness.ts`. Commit `caf25eb8` sửa format và `bcb4b52e` sửa ngày cấp trước ngày vào làm trong fixture tích hợp cũ.
- [CI `46918542122`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46918542122) trên `bcb4b52e` qua 1.039 suite unit và 19 suite gate. `capability-graph.test.mjs` báo README xếp `renewal-apply` và `repricing` vào sai tầng. Bảng đã cập nhật theo đồ thị, lần chạy lại script qua 28 ca.
- [CI `46921519798`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46921519798) chạy trên `1f7eb37a`, gồm test KPI-4 và từ chối/rút gia hạn qua API.
- Kiểm tra cục bộ qua `pnpm typecheck`, ESLint theo file, `pnpm rules:check`, `pnpm arch:check` và `pnpm arch:docs:check`. `git diff origin/dev...HEAD -- openapi.json` rỗng.
- `65a85573` sửa chuỗi R1 → R2 → R3 có thể tính lại tháng 2 nếu R2 bắt đầu tính từ tháng 2 và lượt 01/01 chưa tạo lát. Test hồi quy thất bại với `2027-02-16` trước khi sửa và qua với `2027-03-01` sau khi sửa. Cả ba suite liên quan qua 72 test. [Quyết định triển khai](DECISIONS-CODER.md).
- `2a622d5b` bổ sung kiểm lượt 01/01 khi `EXTEND` còn mở và ngữ cảnh duyệt chi theo AC-3, AC-4. CI đã qua quality, HTTP, integration ba nhóm, integration tuần tự và E2E. `renewal-boundary-month` và bốn spec seed đã qua. [GitHub CI trên `2a622d5b`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47050488897).
- Seed v5b trên PostgreSQL, Redis và MinIO tạm trả mã 0, 107 bước ghi và 6 bước đã có. Thời gian từ lúc gọi wrapper đến khi CLI in kết quả là khoảng 445 giây, gồm cả build và chờ job nền. Đã dọn tài nguyên tạm sau lượt chạy.

## Test cũ đã cập nhật và lý do

- `renewal-request.integration-spec.ts` bỏ `setPayments` trong hai ca gia hạn để đi qua định giá thật. Kỳ vọng chuyển từ 5.000.000 đ ghi đè bằng SQL sang 3.000.000 đ do nghiệp vụ tính.
- `renewal-term-end.integration-spec.ts` giảm kỳ vọng từ 2.000.000 đ xuống 1.000.000 đ vì Request tiếp tục bỏ tháng ranh giới đã tính cho kỳ cũ.
- `year-start-commitments-batch.service.spec.ts` đặt `previousExpectedEndDate` của ca cũ thành 31/12/2026 để giữ kỳ vọng chỉ Request mới giữ cam kết. Ca F-3 riêng kiểm R1 còn kỳ trong năm kế tiếp.
- `year-start-commitments-batch-boundary.service.spec.ts` thêm năm ca K1, gồm cả hoàn tất `EXTEND` muộn, và ca R1 hết 01/04.
- Fixture `GrantedSeatOfRequest` ở nhóm `year-start-commitments`, `purchase-invoice-missing-periods-query.service.spec.ts` và hai harness ngân sách có thêm `rootValidFrom` theo shape do repository trả về. Các kỳ vọng cũ giữ nguyên.
- `renewal-boundary-month.integration-spec.ts` bổ sung assertion AC-5 và ca S8 kiểm Request thứ ba bắt đầu tính từ tháng 7 khi Request thứ hai đã giữ tháng 6.
