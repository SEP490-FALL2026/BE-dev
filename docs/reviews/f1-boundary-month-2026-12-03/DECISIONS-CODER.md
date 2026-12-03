# Quyết định triển khai F-1

- Nền hai worktree là `origin/dev` tại `88a57068`. SPEC/PLAN đã nằm trong nhánh này.
- `RenewalBoundaryService` đặt trong `repricing/` và được export qua `RequestsRoutingFacadeModule`. Đường kiểm ngân sách của API và worker cùng dùng service này. Đặt ở capability `renewal-request/` làm phát sinh vòng phụ thuộc với `spend/`.
- Phép đọc lát giá nằm trong `BudgetFactsRepo` và đi qua `BudgetsReadApi`. Phép truy Request theo chuỗi đi qua `LicensingSeatMonthApi`. Hai facade chỉ đọc đã có trong đồ thị worker nên có thể dùng cùng logic với API.
- Hai repo đọc lịch sử ghế và spec cạnh repo chuyển sang `licensing/seat-history/`. Các nhóm test dài dùng fixture ở `test/support/` để đáp ứng giới hạn cấu trúc.
- Kiểm cục bộ theo phạm vi thay đổi và static gates. PLAN nhắc `pnpm check` tại CK-2, trong khi tệp giao việc yêu cầu dành full suite cho CI.

## Cách đọc giá đã lưu của một Request tiếp tục trong năm kế tiếp

Với chuỗi R1 → R2 → R3 được duyệt trong tháng 12, R2 có thể bắt đầu tính tiền từ tháng 2. Khi lượt 01/01 chưa tạo lát, `nextYearAmountMinor / monthlyPriceMinor` cho biết số tháng của R2. Tháng cuối lấy từ ngày kết thúc đã lưu của R2 hữu hạn, giới hạn trong năm đang xét. Cách này áp dụng tháng đã tính theo SPEC §4.1 và dùng khoảng giá đã lưu của Request tiếp tục theo §4.3. Cách tính từ tháng 1 trong §4.2 tiếp tục áp dụng cho Request cấp ban đầu. Ca hồi quy `renewal-boundary.service.spec.ts` kiểm R2 giữ tháng 2 và R3 bắt đầu tính từ 01/03.
