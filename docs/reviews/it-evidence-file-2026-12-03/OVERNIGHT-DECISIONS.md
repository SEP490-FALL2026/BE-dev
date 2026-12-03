# Quyết định khi triển khai

- T1 giữ lớp lỗi riêng của provisioning bằng cách truyền hàm tạo lỗi cho chính sách chuẩn hóa danh sách tệp chung. Các nơi đang bắt `ProvisioningEvidenceFileInvalidError` tiếp tục trả mã lỗi được quy định ở SPEC §5.2.
- T2 đặt dịch vụ và spec trong nhóm chức năng `catalog/contract/evidence/`. Thư mục `catalog/contract/` đã đủ 25 file theo gate bố trí module.
- M3 giữ các kiểm tra `btrim` đã chặn ghi chú chỉ có khoảng trắng, đồng thời cho phép `NULL` ở trạng thái kết thúc. Hai CHECK thiết bị `retired_complete` và `void_complete` giữ đúng biểu thức đích của SPEC §6.1. Dữ liệu cũ của hai cột lý do này được giữ nguyên.
- R1 chọn điều kiện chấp nhận tệp theo trạng thái của tác vụ đã khóa. Request tiếp tục có thể vẫn ở `AWAITING_EXECUTION` sau khi IT nhận `EXTEND`. Khi đó quy tắc hủy và yêu cầu tệp áp theo `grantCancelAction`. Với dòng nhóm, `GroupLineClosureService` xét `EXECUTING` theo SPEC.
- Route tệp trên phiếu SaaS dùng chung quyền đọc với `saasIssueGet` theo §5.4. Route chung dùng quyền phụ trách chủ như TC-13. Ca kiểm quyền của người báo dùng một nhân viên khác làm đối chứng.
- Các ca tích hợp dùng lại spec nghiệp vụ khi đã có fixture phù hợp. Với test cạnh tranh, mỗi tác vụ nhận một tệp của đúng người thao tác trước khi vào hàng rào đồng bộ. Tệp được tạo bằng helper kiểm thử dùng chung.
- Seed v5b bổ sung `S06` để ghi một phiếu SaaS `DUPLICATE` có tệp. Bộ kiểm seed lặp lại đối chiếu số phiếu theo trạng thái và kiểm tính ổn định của dữ liệu sau khi chạy lại.
