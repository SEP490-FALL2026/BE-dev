# Seat admin workspace — tổng hợp EGM vòng 1 (21/12/2026)

Ba vòng Codex `gpt-6.2-sol` high trên SPEC/PLAN 0.1 (`01-design`, `02-codebase-details`, `03-implementation-readiness`). Lượt đầu 02:28 hỏng do đề bài cấm chạy lệnh, đã chạy lại. Kết luận cả ba: **chưa giao code được**.

## Điểm chặn (điều phối đã kiểm trên code `origin/dev` `4fc6f0cdc`)

| #   | Điểm                                                                                                                                                                                           | Kiểm                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | Request chỉ chọn gói; một gói có dòng ở nhiều workspace ⟹ seat admin có thể được cấp vào workspace khác, cờ vẫn còn. Admin đã giữ gói khác của cùng ứng dụng thì vướng GH-4                    | Đúng: `provisioning.dto.ts` `subscriptionId` tùy chọn; kho tự chọn dòng khi bỏ trống |
| 2   | Nguồn danh sách thành viên chỉ biết ứng dụng, không biết workspace ⟹ miễn trừ "mọi workspace của admin đều Không" có thể bỏ sót người là thành viên thường ở workspace khác (trái `QĐ-130c/d`) | Đúng: `SourceRecord` không có `workspaceId` (backlog #22)                            |
| 3   | Điều kiện tắt cờ ("thuê bao K2 đang phục vụ", "quyền gói bất kỳ") đọc được nhiều cách; workspace nhiều ứng dụng (M365 + Visio) làm ô một bit mơ hồ                                             | Đúng                                                                                 |
| 4   | Bộ lọc cờ mới ở danh sách workspace đọc toàn tập rồi cắt trang, trái luật API                                                                                                                  | Đúng: `workspace.service.ts` `list`                                                  |
| 5   | SPEC gọi sai tên trigger sức chứa; PLAN chưa có danh sách tệp, checkpoint, thứ tự migration                                                                                                    | Đúng                                                                                 |

## Đề xuất của điều phối

Thay A1 bằng **phương án S — không đổi code**, xem `CAU-HOI-OWNER.md`. Lý do: điểm 1, 2, 3 đều đến từ chỗ hệ thống chưa biết workspace của nguồn dữ liệu; sửa tận gốc là việc lớn (backlog #22), không kịp 30/12.
