# Tiến độ W5a làn -ai

| Gói        | Commit / nền                          | Trạng thái                 | Bằng chứng                                                                                                               | Quyết định        |
| ---------- | ------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| B8 hai cột | `708f8170` / `430f8fd6`               | Đã push                    | 14 unit, 349 gate qua. OpenAPI 480 operation. Bảng route qua arch:docs:check theo D-3. HTTP/integration đã viết, chờ CI. | D-1, D-2, D-3     |
| Gộp B2     | `c80eeaab` / đầu nhánh nền `113d32a9` | Đã gộp vào làn -ai         | Sinh lại module graph, xung đột duy nhất. Typecheck, kiểm tài liệu kiến trúc và 46 unit B8/B2 qua.                       | Thứ tự Owner giao |
| B6         | `fc08461d` / `0bfc2f48`               | Hoàn tất bộ kiểm §2        | 44 unit, 349 gate qua. Không đổi OpenAPI (480 operation). Integration inventory đã viết, chờ CI.                         | D-4, D-5          |
| B7         | `ea0e7ee9` / `da60a47d`               | Hoàn tất bộ kiểm §2        | 92 unit, 349 gate qua. OpenAPI 483 (+3). HTTP và integration đã viết, chờ CI.                                            | D-6               |
| B9         | nền `d9efe029`                        | Hoàn tất bộ kiểm cục bộ §2 | 73 unit, 349 gate qua. OpenAPI 484 (+1). Integration chờ CI. Đã bổ sung ca GPU lạnh và chạy đột biến N3/H2 (D-11).       | D-7               |
| B11        | nền 63fa7c29                          | Hoàn tất bộ kiểm cục bộ §2 | 14 unit, 349 gate qua. OpenAPI 486 (+2). HTTP, PostgreSQL và Redis chờ CI.                                               | D-8               |
| B8 cột F4  | nền 6bcb27f6                          | Hoàn tất bộ kiểm cục bộ §2 | 21 unit, 349 gate qua. OpenAPI 486. Chọn tệp theo vị trí, đối chiếu VERIFIED.                                            | D-9               |
| B13        | nền 847d66cb                          | Hoàn tất bộ kiểm cục bộ §2 | 39 unit, 349 gate qua. OpenAPI 486. Integration dòng nhóm chờ CI lần 2.                                                  | D-10              |
| T6         | nền 0a62e268                          | Hoàn tất bộ kiểm cục bộ §2 | 170 unit, 349 gate qua. OpenAPI 483 (−3). Hợp đồng HTTP cũ và lịch sử V1/V2 chờ CI.                                      | D-15              |
| B10        | nền 6098d4b0                          | Hoàn tất bộ kiểm cục bộ §2 | 46 unit, 349 gate qua. OpenAPI 483. Seed có báo cáo ASK_MORE, số đo demo thật còn chờ.                                   | D-16              |

## CI lần 3 trên commit 6fc3851b

Backend CI run 46367134708 qua quality, 10.642 unit, 349 gate, 2.870 HTTP test, E2E smoke và integration in-band. HTTP kiểm đủ ba route trả 404. Các test tích hợp W5a về quyền thẻ, dữ liệu nhóm, hàng chờ và GPU lạnh, PDF, Redis, lịch sử V1/V2 và khóa vận hành đều qua.

CI toàn kho vẫn đỏ ở các shard tích hợp do các ca ngoài làn W5a-ai. Tỷ lệ ASK_MORE từ seed thực trên demo vẫn chờ đo.

[Backend CI lần 3](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46367134708)

## FIX-W5A-AI-R1 — 30/11/2026

Sửa thẻ phiếu, hàng chờ phân tích, locale và ngày nghiệp vụ F4, đăng ký lại tệp sau lỗi vĩnh viễn và cột đọc MODEL của F5. TDD đỏ trước sửa cho chọn bước, chia sẻ subject phiếu, P2002, locale/ngày F4, đăng ký lại, truy vấn MODEL và minorUnit. Ca giữ kết quả retry của bản cũ đỏ riêng trước khi sửa. Bổ sung kiểm thuộc tính mức phân tích và ca PostgreSQL qua route.

OpenAPI vẫn có 483 operation. FIX-TEST và xác nhận lại D-12/D-13/D-14 được ghi trong D-18.

Bộ kiểm §2 qua typecheck, ESLint/Prettier, kiến trúc module và capability ai-assist/requests, rules, 349 gate, OpenAPI/routes và 32 unit test trong 10 suite. Ca integration chạy trên CI. Kiểm thêm 203 unit test của ai-assist và facade đọc hóa đơn. Ca quyền SPEND kiểm riêng VIA_HEAD và ONE_STEP, ca đầu ra sai kiểm cả trạng thái của invocation.

### CI trên commit 47e63e05

Backend CI run 46383812543 qua quality với 10.652 unit test và 349 gate, 2.870 HTTP test, E2E smoke, integration in-band và cả 14 suite PostgreSQL của ai-assist. Đã xác nhận thẻ phiếu dùng cùng bản phân tích với vòng quét, danh sách #3 dùng chủ thể TICKET, cả hai luồng SPEND, S1, NO_VALID_OUTPUT, dừng sau attempt 2, và đối chiếu F4/F5 qua route. Hai lượt đầu phát hiện mã nhân viên trong fixture attempt 2 dài hơn giới hạn, đã sửa ở 47e63e05.

CI toàn kho báo lỗi ở ba shard tích hợp. Đối chiếu với run 46367134708 cho cùng 109 suite đỏ và cùng 638 tên báo lỗi trong log.

[Backend CI của FIX-W5A-AI-R1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46383812543)

## FIX-W5A-AI-R2

TDD tái hiện lỗi log, P2002 không đúng bảng, chủ thể của route #1, số phiếu xử lý đồng thời và gọi model khi chưa có ngày nghiệp vụ. Thêm kiểm target phải khớp chính xác. Bộ kiểm §2 và OpenAPI 483 operation, quyết định ghi ở D-19.

CI 46394840067 trên 4d4e8ffe qua 10.662 unit test, 349 gate, 2.870 HTTP test, E2E smoke, integration in-band và 14 suite PostgreSQL của ai-assist. Ca thẻ phiếu xác nhận route #1 trả cùng analysisId với route phiếu cho cả VIA_HEAD và ONE_STEP. CI toàn kho có đúng 109 suite đỏ và 638 tên lỗi trùng lượt nền 46367134708.

[Backend CI của FIX-W5A-AI-R2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46394840067)
