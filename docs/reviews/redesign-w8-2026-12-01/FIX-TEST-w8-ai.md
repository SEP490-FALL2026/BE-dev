# Điều chỉnh test W8 · làn AI

| Gói | Điều chỉnh                                                                                                                    | Lý do                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A5a | Fixture kiểm trần 12 quan hệ nhóm dùng fact công cụ tương đương thay cho TERM, có thêm ca riêng kiểm TERM lưu do backend tính | TERM đã rời danh sách quan hệ hỏi model theo W8-ANL-01                                  |
| A6a | Bổ sung danh sách gói và người vào kỳ vọng lỗi/audit hiện có                                                                  | W8-XCK-01 đưa các trường tùy chọn vào response và bản ghi                               |
| A6b | Cố định thời gian của spec confirmation ở tháng 11/2026                                                                       | Bốn kỳ vọng `varianceMonth` dùng tháng 11 cố định, trong khi service lấy tháng hiện tại |
| A8  | Kiểm tham số locale ở lời gọi từ controller                                                                                   | Controller giờ chuyển ngôn ngữ đã nhận diện vào tầng trình bày                          |
