# Review kỹ thuật tạm thời — W5a

Skill: `ponytail` full, `ponytail-review`, `code-review-and-quality`, `verification-before-completion`. Tự review theo yêu cầu làm một mình; chưa có reviewer độc lập.

Ref đọc: `f7995cba..61fe8b16833fa53eab9239e10e07507f10ff68bf`. Code tracked sạch lúc review; file `pkg/B1.md` là ghi chú chưa commit, không phải code đang kiểm.

Các gói C0/T1/T2/T4/T3 thêm bộ vàng, client v2 giả lập/HTTP, hạn mức tài khoản dùng storage hiện có, bảng hàng việc PostgreSQL và phần lịch sử dùng chung. Chưa có route phân tích/đọc hóa đơn mới, chưa có vòng chạy B9, chưa có thay đổi luồng quyết định nghiệp vụ.

Đã đối chiếu caller của client, codec/history store, mapper audit, lỗi dùng chung và phần tóm tắt cũ. Giữ công tắc trước đọc nguồn, mode và configured guard, unique race/rollback, owner guard; hàm NFKC/Cf/confusable giữ đúng body cũ. SQL mới dùng bind parameter, claim một câu SKIP LOCKED tự commit, finish có điều kiện RUNNING, không FK sang module khác. Rate limiter dùng ThrottlerStorage bắt buộc, giữ fallback hiện có; không thêm cache riêng hay dependency.

Chưa thấy lỗi code hồi quy đã xác nhận trong phạm vi đọc này. CI `46294459075` đã kết thúc **failure**: 637 tên đỏ nền + hai test cũ lỗi thời C0/T4; không đạt cổng 0 đỏ mới. Quality 10691 unit / 349 gates xanh; schema drift/OpenAPI xanh; 14/14 integration mới T4 và 2/2 Redis T2 xanh. Phân loại từng test ở [CI-CLASSIFICATION-46294459075.md](CI-CLASSIFICATION-46294459075.md). Các codec job chỉ giữ object JSON đã hậu kiểm; hậu kiểm ngữ nghĩa feature phải có ở B9/B11, hiện hai gói đó chưa làm. Không kết luận toàn nhánh sẵn sàng.

Đột biến T1/T2/T4 có kết quả đỏ→restore xanh ở các báo cáo gói; đột biến bỏ SKIP LOCKED mới chứng minh kiểm SQL unit, chưa chứng minh tình huống hai runner hỏng trên PostgreSQL. Không đổi assertion/gate để xanh.

Không có quyền mở rộng phạm vi B1 từ câu trả lời người dùng tại thời điểm viết ghi chú này. Patch test B1 đã lưu ngoài repo và restore. B8 đầy đủ phụ thuộc B11; phương án hai cột của PLAN §1.1 là một phần triển khai riêng, chưa thay thế hoàn tất B8 theo thứ tự một người ở §1.2. Không tự ghi B8 hoặc các gói phụ thuộc đã xong.
