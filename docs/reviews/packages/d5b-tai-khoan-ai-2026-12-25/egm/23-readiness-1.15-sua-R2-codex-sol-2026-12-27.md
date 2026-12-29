Hai câu mới cần chốt thêm hai ranh giới: lúc **tạo** câu hỏi lại và lúc **worker chưa thoát** dù đã gửi xong. Bản 1.14 còn hai chỗ về dựng lại có thể làm coder xử lý sai dữ liệu.

| Điểm | 1.15 | Lý do |
|---|---|---|
| R-01 | Đóng | §14.10 buộc kiểm lại lần ghi danh, quyền thu và điều kiện tự gửi trước khi đọc thêm. |
| R-02 | Đóng | §14.12 giữ lần đọc khi `tool_not_allowed` do công cụ ngoài lượt. Prompt R5 đã thêm `desktop_requests.py`. |
| R-05 | Đóng | §14.10 giữ cờ và cổng ghi sổ cho observer, kể cả từ `local-report`. |
| R-06 | Đóng | §14.5 truyền `schedule_root` cũ từ Python và buộc script kiểm lại trước khi đăng ký. |
| R-10 | Chưa kín | Đã chốt EID trước khi gắn lại, còn mơ hồ cách xác minh khi thiếu binding. |
| R-13 | Đóng | §14.4 giữ EID gốc và hợp tên công cụ được nhận qua mọi lần thử. |
| R-14 | Đóng | §14.14(b) buộc cả cổng cấp và cổng nhận chặn tập hiện hành bằng tập đã duyệt. |
| R-15 | Đóng | VD-98(c) chỉ mở lại sau khi lưu thành công. §14.14(c) giữ yêu cầu _Tiếp tục_ qua gắn lại. |
| R-19 | Đóng | Prompt dòng 73 xét lần dựng cũ có đi tiếp, kể cả khi cổng POST vẫn chặn. |
| R-25 | Đóng | §14.11 lọc mọi bước dựng lại. Prompt R5 và VD-99(d) bao cả việc mở kho. |
| R-26 | Đóng | §14.5 chỉ khôi phục _Có_ khi lịch khớp thư mục trạng thái của lần ghi danh hiện tại. |
| R-27 | Đóng | VD-74(b) và Prompt R7.9 cùng dùng `codex_quota_missing_signed_out`. |

**Điểm cần sửa**

- **Required · §14.4, câu mới 1.15** — “trong lúc câu còn chờ”. Nếu bỏ tự gửi hoặc tạm dừng khi lượt có `scope` đang chạy, lúc đó chưa có câu để xóa. Worker lỗi sau đó vẫn có thể tạo câu lại, trái điều kiện §13.13. (`SPEC-DOT-5.md:585–586,671`, `desktop.py:1234–1259`). **Thay** “Chỉ tạo, giữ, hiện hoặc cấp quyền từ câu hỏi lại khi vẫn cùng lần ghi danh `ACTIVE`, còn `autoSend` và app không tạm dừng.”
- **Required · §14.10, câu mới 1.15** — “mọi ngày đã gửi xong rồi mới tạm dừng … vẫn `COMPLETE`”. Nếu ghi dấu tạm dừng lỗi sau POST cuối, app vẫn có thể đóng worker trước khi nó in kết quả. §13.6 và §14.14(a) chỉ bảo toàn kết quả đã có. (`SPEC-DOT-5.md:579,686,693`, `desktop.py:2446–2457`, `desktop_worker.py:1149–1159`). **Thay** “Nếu lần kiểm trước HTML chỉ phát hiện dấu tạm dừng hoặc bỏ tự gửi đã lưu sau khi pha gửi chốt `COMPLETE`, giữ kết quả và bỏ phần đọc thêm, còn lỗi lưu xử theo §13.6 và §14.14(a).”
- **Critical · §14.11, bản 1.14** — “công cụ bị rút không thuộc lượt ⟹ lấy vé mới rồi tiếp”. Nếu đồng thời đổi cờ email hoặc mốc thu, câu này cho phép tiếp tục bằng thân cũ trong khi §13.21 buộc dựng lại. (`SPEC-DOT-5.md:602,687`, `be_uploader.py:671–700`). **Thay** “Khi công cụ bị rút nằm ngoài lượt, chỉ lấy vé mới và tiếp tục lần dựng cũ nếu lần ghi danh, quyền thu, cờ email, mốc thu và tập của lượt vẫn hợp lệ và giữ nguyên.”
- **Required · §14.11, bản 1.14** — “tập mới áp cho mọi bước … kiểm tài khoản”. Nếu đưa kiểm tài khoản vào lần dựng lại sau một lô đã nhận, nhánh `account_error` hiện chỉ in mã lỗi, làm mất `days` và tên công cụ đã nhận; §14.4 khi đó có thể giữ nhầm câu hỏi. (`be_uploader.py:610–611,993–1001`, `desktop_worker.py:990–999,1075–1077`). **Thay** “Kiểm tài khoản ở lần dựng lại theo tập mới và nếu kiểm lỗi thì trả mã lỗi cùng `days` và tên công cụ đã được nhận từ các lô trước.”
- **Required · R-10, §14.9** — “trạng thái đã xác minh ở `--state`”. Nếu dùng `verify_now` trước khi gắn, cổng trả `not_enrolled` vì thiếu binding, làm hỏng đường chuyển thư mục hợp lệ của VD-77(c). (`collection_policy.py:828–835,922–934`, `enrollment.py:1389–1403`). **Thay** “Bản nguồn chốt thư mục và EID trước khi gắn lại từ liên kết hợp lệ hoặc từ trạng thái `--state` có EID khớp credential tại chỗ, rồi trả `binding_mismatch` trước khi gọi worker nếu EID sau gắn lại đổi.”

Soát tĩnh trên Tool `28cbb93`. Không sửa tệp, chạy test hay Python, hoặc đổi trạng thái Git.