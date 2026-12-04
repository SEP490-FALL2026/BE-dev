# TV-A — Tiến độ

- Nhánh **feat/tv-chatgpt-window**, gốc **origin/dev** tại **bfb8901d**.
- Yêu cầu: SPEC 2.2, PLAN 2.2 và ERRATA 2.3 tại bfb8901d, cùng hướng dẫn xử lý P3006 của L3 do Owner cung cấp.
- PostgreSQL project **tv-a**, cổng **55441**. Deploy xác nhận 338 migration nền đã được áp.
- P3006 do 20261029100800 JOIN _prisma_migrations; tạo bảng metadata rỗng trong template1 của container tv-a; không đổi migration cũ.
- A1: đã tạo bằng create-only, đổi đúng tên và áp lần lượt **20261228000000_tv_usage_window_enum** và **20261228000100_tv_usage_window_roster**. Prisma validate, Prisma generate và 6 ca gate thứ tự migration đều qua.
- Ca integration A1 đã thêm vào vendor-usage-migration.integration-spec.ts và chờ CI theo quy trình của lane.
- A2–A10 và TV-C chưa bắt đầu.
