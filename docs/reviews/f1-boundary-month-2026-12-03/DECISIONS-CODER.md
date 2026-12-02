# Quyết định triển khai F-1

- Nền hai worktree là `origin/dev` tại `88a57068`. SPEC/PLAN đã nằm trong nhánh này.
- `RenewalBoundaryService` đặt trong `repricing/` và được export qua `RequestsRoutingFacadeModule`. Đường kiểm ngân sách của API và worker cùng dùng service này. Đặt ở capability `renewal-request/` làm phát sinh vòng phụ thuộc với `spend/`.
- Phép đọc lát giá nằm trong `BudgetFactsRepo` và đi qua `BudgetsReadApi`. Phép truy Request theo chuỗi đi qua `LicensingSeatMonthApi`. Hai facade chỉ đọc đã có trong đồ thị worker nên có thể dùng cùng logic với API.
- Hai repo đọc lịch sử ghế và spec cạnh repo chuyển sang `licensing/seat-history/`. Các nhóm test dài dùng fixture ở `test/support/` để đáp ứng giới hạn cấu trúc.
- Kiểm cục bộ theo phạm vi thay đổi và static gates. PLAN nhắc `pnpm check` tại CK-2, trong khi tệp giao việc yêu cầu dành full suite cho CI.
