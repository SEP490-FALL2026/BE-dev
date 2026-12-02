# Quyết định khi triển khai

- T1 giữ lớp lỗi riêng của provisioning bằng cách truyền hàm tạo lỗi cho chính sách chuẩn hóa danh sách tệp chung. Các nơi đang bắt `ProvisioningEvidenceFileInvalidError` tiếp tục trả mã lỗi được quy định ở SPEC §5.2.
- T2 đặt dịch vụ và spec trong nhóm chức năng `catalog/contract/evidence/`. Thư mục `catalog/contract/` đã đủ 25 file theo gate bố trí module.
- M3 giữ các kiểm tra `btrim` đã chặn ghi chú chỉ có khoảng trắng, đồng thời cho phép `NULL` ở trạng thái kết thúc. Hai CHECK thiết bị `retired_complete` và `void_complete` giữ đúng biểu thức đích của SPEC §6.1. Dữ liệu cũ của hai cột lý do này được giữ nguyên.
