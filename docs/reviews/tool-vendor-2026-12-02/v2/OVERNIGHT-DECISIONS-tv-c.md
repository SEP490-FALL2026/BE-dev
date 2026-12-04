# Quyết định TV-C

- D-1. Dùng worktree cạnh clone `BE-dev` và log trong worktree theo §0a của `PROMPT-TV-BAO.md` đã lên `origin/dev` ở PR #167.
- D-2. Dùng cách L3 do Owner cung cấp để chuẩn bị `template1` của container `tv-c`. Các migration nền vẫn theo `origin/dev`.
- D-3. Ca `ghost-seat-g3-g4.integration-spec.ts` giữ G4 ở `PAUSED` khi người giữ nghỉ dài. Quy tắc `LEFT_TO_EXPIRE` vẫn áp khi ghế sắp hết hạn.
- D-4. Đặt `REVOCATION_DUE_WORKING_DAYS` cuối nhóm `PROVISIONING` theo M-7 để giữ thứ tự các nhóm trong danh mục tham số.
- D-5. Khi một tác vụ cũ được mở lại mà ngày bắt đầu thu hồi chưa được lưu, lấy hôm nay làm mốc bắt đầu tính hạn.
- D-6. Dùng IT phụ trách phòng sở hữu ghế hiện tại cho nhắc quá hạn. Tác vụ cũ thiếu phòng sở hữu dùng người phụ trách được lưu trên tác vụ trước khi xét fallback tất cả IT Admin dùng được.
