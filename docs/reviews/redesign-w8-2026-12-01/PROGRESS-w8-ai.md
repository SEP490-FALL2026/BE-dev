# Tiến độ W8 · làn AI

Worktree `w8-ai` trên `feat/w8-ai`, bắt đầu từ `11d9ec70`. Bảng ghi thay đổi theo thứ tự của tài liệu giao việc.

| Gói       | Thay đổi                                                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A0        | Kiểm harness tắt vòng mặc định ngay cả khi ambient env bật và cho phép `options.env` bật lại. Jest runner cũng tắt vòng cho các test khởi tạo AppModule trực tiếp. |
| A3S       | Export codec và hàm ghi marker PDF. SIMULATED diễn giải marker cho ba kết quả theo W8-SEED-09.                                                                     |
| A1        | Dùng chung SQL hàng đợi với hai tên bảng cố định. Giữ khóa, thứ tự claim, điều kiện release và hết hạn.                                                            |
| A2        | Kiểm cấu hình MODEL, ngắt mạch chung và hoãn việc khi nhà cung cấp từ chối cấu hình hoặc database gián đoạn.                                                       |
| A3a       | Tách quota khỏi giao dịch, hỗ trợ đọc lại sau lỗi và đổi ngữ cảnh thuê bao trên reading hiện có.                                                                   |
| A3b       | Trả `Retry-After` trên 429. Invocation đọc hóa đơn mới lưu định danh, hash và kích thước PDF.                                                                      |
| A4        | Chuẩn hóa mốc ngày, kỳ, tiền tệ và nhóm nghìn VND.                                                                                                                 |
| A6a       | Lưu id/tên gói xung đột theo người vào audit và câu trả lời checklist.                                                                                             |
| A6b1a     | Migration `20261216000000_w8_invoice_reconciliation_snapshot` và codec JSON nullable.                                                                              |
| A6b1b     | Hook chụp F5 trong giao dịch xác nhận của Finance.                                                                                                                 |
| A6b2      | Trả `AT_CONFIRMATION` nếu có bản chụp. Hóa đơn cũ và hóa đơn chưa xác nhận dùng `CURRENT`.                                                                         |
| A7a1/A7a2 | Bản dịch vi/en cho AI, thẻ phân tích, đọc hóa đơn, thư viện chính sách, xác thực và lỗi nội bộ.                                                                    |
| A7b       | Expose hai header qua CORS và trả yêu cầu theo vị trí trong lô.                                                                                                    |
| A5a       | TERM do backend tính kể cả khi AI tắt. Khuôn `relations` lưu kết quả để đo.                                                                                        |
| A5b       | Hậu kiểm purpose, kiểm chứng chữ số trong tên công cụ, ghép cặp và khử fact trùng.                                                                                 |
| A8        | Trình bày thẻ, nhãn mức và câu mẫu theo `Accept-Language`. Model vẫn nhận `locale: 'vi'`.                                                                          |
| D1        | Hướng dẫn chạy local trong docs và script tạo bucket MinIO trong repo.                                                                                             |

Chi tiết các lựa chọn và kỳ vọng test cập nhật nằm ở [OVERNIGHT-DECISIONS-w8-ai.md](OVERNIGHT-DECISIONS-w8-ai.md) và [FIX-TEST-w8-ai.md](FIX-TEST-w8-ai.md).

## Kiểm chứng local

- 577 unit test và 89 HTTP contract test trong các nhóm liên quan đã qua. Sau chỉnh sửa cuối, chạy lại 34 unit test của worker và đối chiếu gói, tất cả đều qua. Chín suite integration liên quan đã qua, gồm hai suite được chạy lại sau khi sửa ánh xạ gói xung đột và chạy riêng test hàng đợi. E2E smoke qua đủ 48 test trên PostgreSQL 18 tạm.
- Đã sinh lại OpenAPI với Node 22, cập nhật sơ đồ module và chạy gate hợp đồng collection. Migration F5 áp được lên database riêng. `prisma migrate diff` xác nhận schema khớp.
- Typecheck, kiểm quy tắc và kiểm tài liệu kiến trúc đã qua. Lint toàn repo trên `03950fc7` đã qua với `NODE_OPTIONS=--max-old-space-size=10240`.
- Gate kiến trúc R7 còn đỏ ở `src/core/simulated-invoice-marker.ts` vì mới có `ai-assist` dùng. Theo ERRATA, S4 sẽ dùng hàm ghi từ `src/cli/seed/**` và cung cấp khu vực thứ hai mà gate yêu cầu. Cần kiểm lại gate trên cây tích hợp có cả A3S và S4.
- **A4 chưa kiểm với bộ gốc.** Bộ 24 PDF và bảng 423 ô chuẩn chưa có trong workspace.
- **D1 đã kiểm trên MinIO.** Build đúng phiên bản ghim từ `infra/minio/Dockerfile` rồi chạy container tạm trên loopback. Script tạo bucket thành công ở lần đầu và báo bucket đã tồn tại ở lần hai. Kiểm cú pháp, `--help`, `--check` và từ chối endpoint ngoài loopback cũng đã qua.
- Đã kích hoạt Backend CI thủ công trên `03950fc7`. Điều phối phụ trách đối chiếu tên test với baseline `46116992628`. [Lần chạy 46578711400](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46578711400)

## Vòng R4

Tiếp tục trên `fix/w8-ai-r3` từ `8056b4d7`. [CI R3 đã qua](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46648206320).

- R4-1 đến R4-5 cập nhật hậu kiểm tên, cách xử lý câu hỏi và luật phủ định. Các probe lấy từ handoff R4 đã được kiểm bằng unit test.
- R4-6 nhận PDF/PNG/JPEG, lưu nguồn trích xuất và trả `textSource`. Unit test kiểm ô OCR; integration kiểm PNG, GIF và dữ liệu trả về. Đánh giá với hóa đơn thật và Modal thuộc lượt nghiệm thu của điều phối.
