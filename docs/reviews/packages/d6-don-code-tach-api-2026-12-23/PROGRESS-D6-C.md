# Tiến độ Đợt 6 — lát C

- C1 dùng `lines[]` cho khai báo thuê bao. Đối chiếu bốn ca PostgreSQL trên commit trước thay đổi, kiểm lại một dòng, bản nháp thiếu giá hoặc giá bằng 0 và trường bắt buộc cho nhiều dòng.
- C2 chuyển workspace bằng `POST /subscriptions/{id}/workspace-change`. Kiểm phiên bản, quyền, ngày có hiệu lực, thao tác lặp và trạng thái chỗ ngồi khẩn cấp.
- C3 dùng `POST /subscription-renewals/cancellations`. Hủy nhiều dòng dựng số lượng 0 cho toàn bộ dòng dưới khóa. Giữ thứ tự kiểm hạn chót và kiểm nhu cầu từng dòng.
- C4 chuyển kiểm thử ghế khẩn cấp, chuyển gói hồi tố, chi phí đầu năm và quyền mang sang kỳ tiếp theo qua route ghi kết quả mới. VD-22 kiểm route `outcome` cũ trả 404. OpenAPI còn 512 operation trên nền hiện tại của nhánh C.

Các ca route cũ trùng với bộ `subscription-renewal-outcome`, `subscription-renewal-record` và `emergency-seat-cancel` được bỏ. Các bộ hiện hành kiểm chuỗi kỳ, quyền mang sang, tiết kiệm ghi khi xác nhận hóa đơn, audit, cạnh tranh ghi và quyền của IT Admin. Ca kiểm vai trò lưu trong PostgreSQL được chuyển sang bộ outcome. Hình cũ lược hẳn một dòng đã được thay bằng đề xuất đủ các dòng và đặt 0 cho dòng bỏ. Hai ca hồ sơ `DECIDED` lịch sử vẫn kiểm `ALREADY_PROPOSED`.
