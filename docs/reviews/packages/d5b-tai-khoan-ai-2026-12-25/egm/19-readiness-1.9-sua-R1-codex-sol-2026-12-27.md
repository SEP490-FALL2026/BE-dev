### Năm điểm sửa ở 1.9

- **Khoản 13 — ĐÓNG · K4, A4.** Chốt `scope` trước khi lưu `autoSend`, nên việc bật tự gửi cho Claude không hủy chính lượt Claude vừa duyệt.
- **Khoản 14 — ĐÓNG · K5.** Bản nguồn gắn lại trước cổng thu và trước khi tạo lịch, lưu câu trả lời `SCHEDULE yes`.
- **Khoản 21 — ĐÓNG · A1.** Phân loại lại ngay trước POST. Rút hoặc bỏ chọn riêng Claude thì dựng lại cho Codex.
- **VD-83(a) — ĐÓNG · A3, A4.** Năm lượt log ghép với năm dòng sổ cùng ngày mang email A. Dòng B không ghép lượt nào vẫn làm `R` bị loại khi dựng lại.
- **VD-51b(b) — ĐÓNG · K4, A4.** Codex gửi xong rồi app mới tạo một câu hỏi riêng cho Claude nếu còn đủ điều kiện.

### Phản chứng VD-83(a) · A3, A4, M1

**Không có.** Máy chủ giữ email A và ghi thêm 5 lượt chưa gắn. Lan vẫn có ngày dùng, Minh có thể được tính thêm ngày dùng, còn email B không lên máy chủ. Email A vẫn chỉ hiện cho người giữ đăng ký và IT trong phạm vi. Phép gộp không mở rộng quyền xem.

### Lỗi mới

- **Required · K2 — Khoản 6 bỏ lọt lúc lô cuối đang chờ phản hồi.** Nhân viên bấm tạm dừng, máy chủ nhận lô cuối, rồi worker chốt `COMPLETE` vì đã hết lô để kiểm. **Câu sửa:** “Sau khi xử lý biên nhận lô cuối, kiểm lại tạm dừng và tự gửi trước khi ghi HTML hoặc chốt kết quả. Nếu đã dừng, trả `paused` hoặc `auto_send_off`, giữ `days`, mã 2.”
- **Required · K3, K5 — Khoản 14 và VD-75 xung đột với khoản 4.** Tạo lịch EXE lần đầu khi chưa có `autoSend` thì app phải hiện hộp hỏi. Câu “không tạo cửa sổ nào” và kỳ vọng “có gửi” không phân biệt ca này. **Câu sửa:** “Tiến trình lịch không hiện cửa sổ dòng lệnh. App hiện hộp đồng ý khi cần. Hai ca VD-75 C kỳ vọng gửi phải có `autoSend` và công cụ sẵn sàng.”
- **Required · K5 — VD-75 C có thể đọc lịch Windows thật.** EXE mở app để dò lịch cũ ngay cả khi thiếu `schedule_root`. Bản vá `_profile_guard.py` trong tiến trình unittest không chặn được EXE con. **Câu sửa:** “VD-75 C phải dùng Task Scheduler giả cả trong EXE và app con, đồng thời kiểm bộ chặn trước khi chạy ca đóng gói.”

Đối chiếu tĩnh tại `411692ff5` và `dcd3aa9`. Chưa chạy Tool hay kiểm trên Windows.

**CHƯA SẴN SÀNG**