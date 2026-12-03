# Tiến độ gói bằng chứng IT Admin

Nhánh `feat/it-evidence-file-required` bắt đầu từ `88a57068c1243191d324f3e9a7e9d61fcbe97971`. Ba migration cuối ở bản gốc là
`20261215000100_w5a_ai_analysis_tables`, `20261215000200_w5a_commitment_flags` và `20261216000000_w8_invoice_reconciliation_snapshot`.

- Bước 0 đã chạy `pnpm.cmd install --frozen-lockfile`, `pnpm.cmd prisma:generate` và `pnpm.cmd typecheck` thành công trên bản gốc.
- Hai mẫu `rg` của PLAN tìm thấy 189 lời gọi harness trong 74 file spec và 27 kết quả cho mẫu route trực tiếp trong 20 file thuộc thư mục test. Các số này đếm kết quả tìm kiếm, chưa đo số test lỗi trên CI.
- T1 đã chạy đỏ hai spec mới khi thiếu module. Sau khi thêm helper và mapper, 16 test thuộc 3 spec chạy xanh, gồm cả spec kiểm hợp đồng lỗi provisioning cũ.
- T1 tại `e7166431` đã qua typecheck, eslint theo file, arch và rules.
- T2 đã lấy văn bản thật của 14 CHECK từ PostgreSQL 17 cô lập mạng, sau khi áp migration gốc. M1, M2 và M3 đã áp thành công. Trong một giao dịch thử rồi rollback, PostgreSQL trả `23514` khi gắn `DEVICE_EVIDENCE` vào `SAAS_ISSUE` và cho gắn vào `MANAGED_DEVICE`.
- T2 có 9 test policy đỏ trước khi thêm 8 mục đích và một spec service đỏ khi còn thiếu module. Sau khi triển khai, 108 test thuộc 4 spec catalog chạy xanh. Prisma validate và generate chạy thành công. Spec integration mới dành cho CI.
- T2 qua typecheck, eslint theo file, rules, arch và toàn bộ 371 kiểm tra trong 19 gate. Bộ xuất OpenAPI của repo chạy thành công bằng Node 22.15.0. Node 24.0.2 trên Windows gặp lỗi phân giải module khi khởi tạo toàn bộ ứng dụng.

## Đối chiếu phần còn lại của PLAN 2.3

| Task | Commit                                         | Bằng chứng chính                                                                                                                      |
| ---- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| T1   | `e7166431`                                     | Helper, mã lỗi và bộ chuyển lỗi dùng chung.                                                                                           |
| T2   | `cb48ec15`                                     | Migration M1–M3 và ràng buộc cặp chủ–mục đích.                                                                                        |
| T3   | `5a29692e`                                     | Route đọc chung và điểm mở để mỗi module xác định người đọc.                                                                          |
| T4   | `0b7c3fb0`                                     | Hoàn tất cấp quyền và kiểm checklist K1.                                                                                              |
| T5   | `0b7c3fb0`                                     | Hoàn tất thu hồi và ghi nhận cắt truy cập.                                                                                            |
| T6   | `0b7c3fb0`                                     | Mã lỗi và OpenAPI của ba route provisioning.                                                                                          |
| T7   | `e7ad8fb8`, `6f569ac1`                         | Đóng Request hoặc dòng theo trạng thái tác vụ cấp.                                                                                    |
| T8   | `e7ad8fb8`, `6f569ac1`                         | Tệp chứng từ và audit khi ca ngoài quy trình ghi thu hồi.                                                                             |
| T9   | `6b697f04`                                     | Khóa tài khoản và hộp thư khi nghỉ việc.                                                                                              |
| T10  | `445578b6`, `6f569ac1`                         | Ngoại lệ gia hạn, mức ghế tối thiểu và audit của đề xuất.                                                                             |
| T11  | `db0a50d6`                                     | Hoàn tất nhận lại máy, tác vụ trả máy và thay máy.                                                                                    |
| T12  | `db0a50d6`                                     | Loại máy, bàn giao, đổi tình trạng và hủy bản ghi nhập sai.                                                                           |
| T13  | `db0a50d6`, `6f569ac1`                         | Giải quyết phiếu SaaS, đánh dấu trùng, đọc tệp theo quyền và audit.                                                                   |
| T14  | `db0a50d6`                                     | Nâng trần key, hoàn ghế, mua ghế, sửa số ghế. Tệp được gắn trong giao dịch nghiệp vụ.                                                 |
| T15  | `96b19b7a`                                     | Kho tệp cho harness và ca cấp quyền qua HTTP.                                                                                         |
| T16  | `96b19b7a`, `faaf214f`                         | Fixture cho các lời gọi provisioning trực tiếp từ integration và flow.                                                                |
| T17  | `96b19b7a`, `2dc14481`, `64572303`             | Kỳ vọng và fixture cho provisioning, đóng Request và ca ngoài quy trình.                                                              |
| T18  | `96b19b7a`, `faaf214f`, `64572303`             | Kỳ vọng và fixture cho nghỉ việc, gia hạn.                                                                                            |
| T19  | `96b19b7a`, `faaf214f`, `64572303`, `2df6b51c` | Kỳ vọng và fixture cho thiết bị, SaaS, key, ghế và sửa nhập sai.                                                                      |
| T20  | `96b19b7a`, `7727286c`                         | Ca tích hợp cho cấp, thu hồi, cắt truy cập và đóng Request. Có kiểm mã lỗi thiếu tệp, quá số lượng, sai chủ và không tìm thấy tác vụ. |
| T21  | `96b19b7a`, `7727286c`                         | Ca kiểm tệp trên tài khoản, gia hạn, thiết bị, SaaS, key và ghế. Có kiểm quyền người báo, phạm vi IT khác phòng và sai mục đích.      |
| T22  | `4f2c61fc`, `64572303`                         | Seed tải PDF qua API và bổ sung SaaS S06 cho DUPLICATE. Seed thật và đọc lại tệp đã qua.                                              |
| T23  | `45aa81b4`, `f0d0dd7b`                         | [Hợp đồng API cho FE và phát hành](API-CHANGES-FE.md) cùng các quyết định chuyển cho điều phối.                                       |

Danh sách lỗi của CI lần đầu được ghi ở CK-2 bên dưới. Backend CI và seed v5b của CK-3 đã qua. Review Opus độc lập và duyệt PR thuộc bước bàn giao Owner.

## Kết quả kiểm chứng trong worktree

- `pnpm typecheck`, `pnpm arch:check`, `pnpm arch:docs:check` và `pnpm rules:check` đã qua. OpenAPI đã xuất bằng Node 22 và đối chiếu được cả 24 `operationId` trong ghi chú FE.
- Lượt unit theo phạm vi qua 844 test ở 91 suite, gồm unit seed. Chạy lại 6 suite liên quan đến các lần chỉnh cấu trúc và import sau đó qua 79 test. Hai suite HTTP thiết bị và SaaS chạy lại qua 159 test. Chín suite HTTP còn lại đã qua trong lượt đối chiếu đầu.
- Sau khi sửa các phát hiện rà soát, 86 unit test thuộc 7 suite và 150 HTTP test thuộc 4 suite đã qua. Hai nhóm kiểm tra có thể trùng với các lượt trước.
- Chạy lại toàn bộ 19 static gate trên `45aa81b4` qua 371 test.
- Seed v5b ngày 03/12/2026 trên PostgreSQL, Redis và MinIO của project Docker cô lập `slm-itevidence-verify` báo mã 0, 107 bước ghi và 6 bước đã có. Đọc lại qua API 18 tệp trạng thái `READY`: 12 provisioning, 1 khóa tài khoản, 2 thiết bị, 2 SaaS và 1 gia hạn. Fixture hiện tại không có `changeTo`, nên lượt chạy xác minh loại máy và đổi tình trạng.
- Hai lượt đo trên cùng máy và các cổng loopback riêng dùng khoảng 445 giây trên nhánh F-1 với seed chưa yêu cầu tệp của gói IT, và 502 giây trên nhánh IT với `S06`. Cả hai CLI seed trả mã 0. Mốc đo gồm build và thời gian đợi job nền nên ghi nhận thời gian toàn lượt. Lượt IT thứ hai cũng ghi 18 tệp `READY`. Đã dọn các tài nguyên Docker, cấu hình và tiến trình tạm.

## Rà soát

- Các sửa đổi sau rà soát nằm trong `6f569ac1`.
- Đường hủy Request kiểm tra tác vụ cấp hoặc `EXTEND` đã khóa. `AWAITING_EXECUTION` vẫn có thể đi cùng tác vụ đang thực hiện, vì vậy xét tác vụ thực tế để chấp nhận tệp. Quy tắc đòi tệp theo trạng thái tác vụ giữ theo `grantCancelAction`.
- Bổ sung ID tệp đã sắp xếp vào `OUT_OF_PROCESS_CASE.CLOSED` khi thu hồi, `SUBSCRIPTION_RENEWAL.PROPOSED` và `SAAS_ISSUE.TRANSITIONED` khi giải quyết phiếu.

## Kết quả CK-2

- CI trên `45aa81b4` báo `offboarding-revocation.e2e-spec.ts` thiếu tệp khóa tài khoản và hai spec HTTP về danh mục API chưa nhận bốn route đọc. `faaf214f` bổ sung fixture nghỉ việc và sửa ghế, `745f2ba3` cập nhật danh mục API. Chạy lại hai spec HTTP theo phạm vi qua 26 test. [Backend CI lần đầu](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47050495673).
- Nightly trên `45aa81b4` tái hiện thiếu tệp cấp quyền trong `mf1-request-contract` và kỳ vọng cũ cho kết quả nhà cung cấp từ chối trong `mf5-rightsizing-edges`. Sau `faaf214f`, nightly còn 7 lỗi ngân sách ở `mf4-budget` và `mf1-request-contract`, trùng với đợt chạy đối chứng trên `88a57068`. Job mutation cũng lỗi trên bản gốc. [Nightly lần đầu](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47050659499) · [Nightly đối chứng](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47051386855) · [Nightly sau khi cập nhật fixture](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47051527105).
- Integration nhóm 3 trên `45aa81b4` báo lỗi fixture ở `transfer-grace-regrant`, `dashboards-progress` và `offboarding-self`, cùng kỳ vọng cũ trong `provisioning-revocation-constraints` và `seat-ledger-constraints`. Các cập nhật nằm trong `faaf214f` và `2dc14481`. `quality`, `integration-inband` đã qua trong lần chạy đầu. [CI trên `a25e60fa`, E2E đã qua](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47052131805).
- Integration nhóm 1 báo lỗi fixture hoặc kỳ vọng ở `role-duties`, `provisioning-revocation-complete`, `transfer-grace-closure`, `provisioning-k1-checklist`, `revocation-sla`, `unplaced-work-designation`, `provisioning-k1-grant-checklist`, `license-lot-request-race`, `seat-guards-http`, `offboarding-integrity`, `offboarding-step-in-charge`, `provisioning-grant-cancellation-transfer`, `saas-issue-integrity`, `cross-check-device-bound`, `seat-ledger-below-occupancy`, `subscription-renewal-pool-fields` và `it-evidence-helper`.
- Integration nhóm 2 báo lỗi ở `departure-closure`, `devices-register-schema`, `saas-issue-handling`, `offboarding-departure`, `seed-rerun`, `device-replacement`, `provisioning-task-constraints`, `usage-device-scope`, `subscription-owner-department`, `revocation-renewal-lock-order`, `offboarding-revocation-existing-task` và `harness-seat-ledger`. Đã cập nhật kỳ vọng dữ liệu lịch sử, số phiếu `DUPLICATE` của seed, tệp trong các vòng cạnh tranh và ca đọc phiếu SaaS theo §5.4.
- `89207e35` chứa các cập nhật từ cả ba nhóm integration. [Backend CI trên `89207e35`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47054760654).
- Trên `89207e35`, integration nhóm 2 và 3 đã qua. Nhóm 1 còn hai ca. `2df6b51c` cập nhật kỳ vọng `evidence: null` khi chỉ có `completionNote` của `ALREADY_GONE` và thêm tệp biên bản trả máy cho IT Admin được chỉ định ở `unplaced-work-designation`. [Backend CI trên `2df6b51c`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47059123142).
- `7727286c` bổ sung kiểm 404 khi thiếu tác vụ và tệp, tệp của IT khác, quá số lượng khi thu hồi hoặc cắt truy cập, sai mục đích khi gia hạn và xử lý phiếu SaaS. [Backend CI trên `f0d0dd7b`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47056653058).
- `seed-rerun` lần chạy thứ hai trên `f0d0dd7b` và trên bản gốc `88a57068` đều trả `EXCLUDED` 22 và `INACTIVE` 3, trong khi spec kỳ vọng 20 và 5. `seed-rerun` đã qua trên `89207e35`. [Log đối chứng trên bản gốc](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47051386855/job/144063915953).

## Kết quả CK-3

- CI trên `2df6b51c` kết thúc thành công. `quality`, HTTP contract, ba nhóm integration, integration tuần tự và E2E đều xanh. Nhóm integration 2 qua 2.170 test, gồm `seed-rerun` và `saas-issue-handling`. [Backend CI trên `2df6b51c`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/47059123142).
- Seed thật thành công và đọc lại 18 tệp bằng API. Checklist T20–T21 dùng các spec tích hợp hiện có để kiểm các tình huống đã ghi trong bảng, cùng các ca bổ sung ở `7727286c`.

## Phát hành và quay lui

Phát hành BE và FE cùng đợt. Nếu tách đợt, áp M1–M2 và mở khả năng gửi/đọc tệp với luật hiện hành trước. Áp M3 và bật yêu cầu tệp sau khi FE đã gửi được. Sau khi dữ liệu có mục đích hoặc chủ mới, quay lui ứng dụng cùng snapshot DB tương ứng hoặc triển khai bản sửa tiến theo SPEC §6.2.
