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
