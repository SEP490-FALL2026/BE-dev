# TV-A — Quyết định khi chạy

- D-1. Dùng bộ tài liệu đã fetch trên origin/dev bfb8901d vì đường dẫn worktree điều phối trong prompt không có trên máy này. Nếu điều phối có bản mới hơn, đối chiếu trước khi tiếp tục.
- D-2. Dùng D:/Đồ án/tv-a và D:/Đồ án/NOTE MD theo bố cục workspace hiện tại. Nhánh và tên log theo prompt.
- D-3. Theo ERRATA E-8, chờ hướng dẫn L3 cho P3006. Log tại đường dẫn được chỉ định, PROGRESS-L3.md và nhánh L3 trên origin đều chưa tìm thấy. Hướng deploy migration viết tay ở nhánh L1a bỏ qua quy trình bốn bước của TV-A.
- D-4. Owner đã cung cấp cách L3 xử lý P3006. Chỉ thêm bảng metadata rỗng vào template1 của container tv-a, sau đó chạy lại quy trình bốn bước, giữ nguyên migration nền.
- D-5. A6 đổi kỳ vọng của `usage-evidence.integration-spec.ts` theo AC A6. Nguồn Members vẫn ghi nhận người xuất hiện và trả `lastAuthOnlyDate: null`. Ca có đăng nhập thật tiếp tục giữ ngày đăng nhập.
- D-6. Owner cho phép TV-A bổ sung `rowMeaning` vào hai fixture `usage-gates.policy.spec.ts` và `usage-evidence-snapshot.policy.spec.ts` để kiểm tra hợp đồng HĐ-1.
- D-7. OpenAPI được sinh bằng script của repo từ ổ `T:` tạm trỏ vào worktree để tránh lỗi phân giải module Windows. Đã gỡ ánh xạ sau khi export.
- D-8. Ca `contract-usage-sources.integration-spec.ts` kiểm tra trường `rowMeaning` theo SPEC §14.1. Nội dung template vẫn nằm ở route chi tiết nguồn.
- D-9. Ca kiểm tra danh sách trường ở `usage-evidence.integration-spec.ts` bổ sung đúng `rowMeaning` theo HĐ-1. Các kiểm tra dữ liệu nhạy cảm vẫn áp dụng.
- D-10. Lưu `rowMeaning` trong bản xem trước mới để từ chối xác nhận khi nguồn đã đổi cách đọc hàng. Trường lưu nội bộ tương thích bản xem trước cũ và không xuất hiện trong API import.
- D-11. CI `47344999561`, shard 2, `seed-rerun.integration-spec.ts` dòng 433: `NO_ASSIGNMENT:OPEN` kỳ vọng 1, nhận 2. Đã đối chiếu A8 xóa GitHub ENG2 đúng E-2. Fixture Jira vẫn có DES2 trong roster nhưng yêu cầu R45 của DES2 là cấp thất bại (`CLOSED_FAILED`), trái với ví dụ ghế cấp thành công trong SPEC §4.1. Cần Owner xác minh và quyết định dữ liệu demo hoặc kỳ vọng. Giữ kiểm tra §4.1 và giữ nguyên seed-rerun.
- D-12. Owner duyệt bỏ riêng dòng DES2 khỏi roster Jira và giữ kỳ vọng một hồ sơ. Đã cập nhật unit fixture để kiểm tra thiếu DES2 và giữ ENG2 có ô ngày trống.
