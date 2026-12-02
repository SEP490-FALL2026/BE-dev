# Tiến độ gói bằng chứng IT Admin

Nhánh `feat/it-evidence-file-required` bắt đầu từ `88a57068c1243191d324f3e9a7e9d61fcbe97971`. Ba migration cuối ở bản gốc là
`20261215000100_w5a_ai_analysis_tables`, `20261215000200_w5a_commitment_flags` và `20261216000000_w8_invoice_reconciliation_snapshot`.

- Bước 0 đã chạy `pnpm.cmd install --frozen-lockfile`, `pnpm.cmd prisma:generate` và `pnpm.cmd typecheck` thành công trên bản gốc.
- Hai mẫu `rg` của PLAN tìm thấy 189 lời gọi harness trong 74 file spec và 27 kết quả cho mẫu route trực tiếp trong 20 file thuộc thư mục test. Các số này đếm kết quả tìm kiếm, chưa đo số test lỗi trên CI.
- T1 đã chạy đỏ hai spec mới khi thiếu module. Sau khi thêm helper và mapper, 16 test thuộc 3 spec chạy xanh, gồm cả spec kiểm hợp đồng lỗi provisioning cũ.
