# Quyết định TV-C

- D-1. Dùng worktree cạnh clone `BE-dev` và log trong worktree theo §0a của `PROMPT-TV-BAO.md` đã lên `origin/dev` ở PR #167.
- D-2. Dùng cách L3 do Owner cung cấp để chuẩn bị `template1` của container `tv-c`. Các migration nền vẫn theo `origin/dev`.
- D-3. Ca `ghost-seat-g3-g4.integration-spec.ts` giữ G4 ở `PAUSED` khi người giữ nghỉ dài. Quy tắc `LEFT_TO_EXPIRE` vẫn áp khi ghế sắp hết hạn.
- D-4. Đặt `REVOCATION_DUE_WORKING_DAYS` cuối nhóm `PROVISIONING` theo M-7 để giữ thứ tự các nhóm trong danh mục tham số.
- D-5. Khi một tác vụ cũ được mở lại mà ngày bắt đầu thu hồi chưa được lưu, lấy hôm nay làm mốc bắt đầu tính hạn.
- D-6. Nhắc người đã nhận tác vụ nếu tài khoản còn dùng được. Sau đó xét IT Admin phụ trách hoặc thay thế ở phòng làm việc hiện tại của người giữ ghế, đồng nhất với cách phân công tác vụ thu hồi. Nếu không tìm được, gửi tất cả IT Admin dùng được.
- D-7. Luồng quyết định chờ khóa khuyến nghị khi kiểm tra nghỉ dài. Job nền vẫn bỏ qua bản ghi đang bị khóa.
- D-8. Ca danh mục trong `operating-parameters-http.integration-spec.ts` bổ sung tham số C5 cuối nhóm `PROVISIONING` và xác nhận mặc định 5 ngày làm việc.
- D-9. Owner yêu cầu hoàn thành C6 và push trước khi xử lý merge trên GitHub. Tích hợp `feat/tv-chatgpt-window` tại `c844214d` vào nhánh TV-C để dùng hợp đồng `EvidenceSource.rowMeaning`. Giữ lịch sử hai nhánh để push thường.
