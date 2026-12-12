# TV-A — Tiến độ

- Nhánh **feat/tv-chatgpt-window**, gốc **origin/dev** tại **bfb8901d**.
- Yêu cầu: SPEC 2.2, PLAN 2.2 và ERRATA 2.3 tại bfb8901d, cùng hướng dẫn xử lý P3006 của L3 do Owner cung cấp.
- PostgreSQL project **tv-a**, cổng **55441**. Deploy xác nhận 338 migration nền đã được áp.
- P3006 do 20261029100800 JOIN _prisma_migrations; tạo bảng metadata rỗng trong template1 của container tv-a; không đổi migration cũ.
- A1: đã tạo bằng create-only, đổi đúng tên và áp lần lượt **20261228000000_tv_usage_window_enum** và **20261228000100_tv_usage_window_roster**. Prisma validate, Prisma generate và 6 ca gate thứ tự migration đều qua.
- Ca integration A1 đã thêm vào vendor-usage-migration.integration-spec.ts và chờ CI theo quy trình của lane.
- A1: commit `126b2932`. Bộ gate chạy sau A1 qua 19 suite, 371 ca.
- A2: nguồn Leaderboard có amount, threshold và row meaning. Thay đổi row meaning hoặc chiều bằng chứng theo quy tắc IN_USE khi nguồn đã có import xác nhận. 25 ca unit qua, typecheck và lint các tệp A2 qua. Ca HTTP integration chờ CI.
- A3: đọc CSV Leaderboard thành bản ghi hoạt động theo khoảng, giữ ngày bắt đầu trong preview, kiểm tra định dạng số và bắt buộc CSV. 39 ca unit parse và codec qua. Lint các tệp A3 qua.
- A4: ghi `window_from`, chỉ thay cửa sổ cũ được chứa trọn, xét ca không có quyền trên cả khoảng. 12 ca unit confirmation qua. Các ca integration về thay cửa sổ và ghế chồng khoảng chờ CI.
- A5: thêm `rosterImportId`, kiểm tra ở preview và kiểm tra lại trong transaction confirm. 21 ca unit confirmation qua và lint các tệp A5 qua. Ca HTTP về thiếu roster, sai ngày và roster bị hủy chờ CI.
- A2–A5 lần lượt là `09faedb0`, `64d5a61b`, `855e13ed` và `972c2017`.
- A6: hợp đồng HĐ-1 và ca integration đã viết. Owner duyệt cập nhật hai fixture ở D-6. Typecheck và 47 ca unit liên quan đều qua. Ca integration chờ CI.
- Đã push mốc `HD1-READY` tại `8b2dd362`.
- A7 ở `2adcb0e0` hiển thị cửa sổ riêng, giữ số ngày hoạt động cho dữ liệu có ngày cụ thể.
- A8 ở `563acbb3` lưu finding thành viên và bỏ đúng dòng GitHub ENG2 theo E-2.
- A9 ở `61541371` kiểm tra IT phụ trách ứng dụng hoặc thuê bao còn cấp ghế.
- A10 đã sinh OpenAPI và kiểm tra diff theo các operation của SPEC 2.2. `usageNoAssignmentFindingList` giữ nguyên. CI và các ca integration chờ lượt workflow đầy đủ.

- `WAITING TV-A for seed-rerun` (D-11). CI báo `NO_ASSIGNMENT:OPEN` kỳ vọng 1, nhận 2 sau khi đã bỏ dòng GitHub ENG2. Cần Owner quyết định phần dữ liệu demo.
- Owner đã duyệt bỏ riêng DES2 khỏi roster Jira (D-12). Chờ lượt CI xác nhận lại kết quả seed-rerun.
- CI `47356202231` đã qua toàn bộ job kiểm tra, gồm `seed-rerun.integration-spec.ts`. `LANE TV-A DONE sha=2647a170bbdd9cf8fc213ff0e7b46508e417f2e1 ci=47356202231`.
