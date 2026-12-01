# Quyết định triển khai W8 · làn AI

- **D-1 · A3S.** Ghi `PDFString` vào Info dictionary qua API `PDFDocument.context`. pdf-lib khai báo `getInfoDict()` là private. Seed gọi `withSimInvoiceMarker(doc, payload)` trước khi lưu với `useObjectStreams: false`.
- **D-2 · A3a.** Dùng một reading đang sống cho cùng tài liệu và provider, theo unique index hiện có. POST chọn ngữ cảnh mới nhất. Worker đọc lại ngữ cảnh dưới khóa tài liệu khi ghi kết quả. Với reading hoàn tất, tính lại gợi ý từ fields đã lưu.
- **D-3 · A6b.** Ghi hai cột bản chụp trong chính lệnh chuyển `SUBMITTED` sang `CONFIRMED` vì trigger khóa mọi cập nhật hóa đơn sau khi xác nhận. F5 ưu tiên bản đọc MODEL của tệp đã chọn và dùng SIMULATED khi mode hiện tại cho phép mô phỏng.
- **D-4 · A5a/A5b.** Khuôn lưu W5 dùng mảng `relations` cho các mục `factCode`, kể cả TERM do backend tính. Khử fact trùng theo mã và nhãn, giữ khóa Request của fact ghép cặp và khóa gói của quyền chưa dùng để giữ các quan hệ riêng biệt.
- **D-5 · A8.** Thêm `levelLabel` vào response thẻ và hàng đợi. Giữ mã `level` để lọc và giữ nguyên câu hỏi của model. Việc bỏ TERM khỏi lời gọi model ở A5a đổi dấu vân tay một lần.
- **D-6 · D1.** Thư mục nguồn bên ngoài ghi trong ERRATA không có trong workspace. Script dùng dependency AWS SDK và biến môi trường có sẵn của repo, giới hạn endpoint loopback. Hướng dẫn đối chiếu với `compose.yaml` và hướng dẫn seed hiện có.
- **D-7 · A6a/A6b.** DTO, bước đối chiếu và sổ hợp đồng API cùng dùng mức tối đa 499 gói đang giữ, dựa trên ngưỡng ứng viên hiện có. Hook F5 được lấy ở controller xác nhận Finance. Các lệnh CLI dùng service xác nhận vẫn khởi tạo được khi thiếu module AI.
- **D-8 · A3S.** gate R7 đỏ có chủ đích, chờ S4, điều phối đã duyệt.
- **D-9 · R1-F3.** Giữ `AI.PROVIDER_CONFIGURATION_EXPIRED` trong cơ sở dữ liệu để nhận biết việc hoãn do cấu hình đã hết hạn. GET tiếp tục trả `AI.PROVIDER_UNAVAILABLE` theo hợp đồng công khai.
- **D-10 · R1-F4.** Quy tắc W8-AI-03 mở mạch sau năm lỗi trong cửa sổ mười phút, nghỉ năm phút rồi cho đúng một lần thử. Nếu cả sáu lần đều lỗi và năm lần đầu xảy ra liên tiếp nhanh, cửa sổ mười phút có năm lần gọi ban đầu và một lần thử nửa mở. Lần thử lỗi bắt đầu chu kỳ nghỉ năm phút mới.
- **D-11 · R3-2.** Hậu kiểm neo trích dẫn vào tên công cụ hoặc bí danh theo bảng cố định. Ngữ cảnh gắn bí danh vào nhãn fact của hợp đồng v2 để dịch vụ Modal nhận cùng cấu trúc. Cập nhật phiên bản dấu vân tay để đọc lại kết quả cũ theo luật mới.
- **D-12 · R3-3.** Lý do phủ định dùng hoặc sở hữu công cụ được đối chiếu với fact đang giữ gói cùng nhóm, kể cả khi AI tắt. Lưu trích dẫn gốc vào `relations` và ưu tiên kết luận tất định cho cùng người và fact.
- **D-13 · R4-1/M-8.** Chỉ tự nâng SILENT khi người xin xác nhận trực tiếp đang dùng hoặc sở hữu công cụ. Trích dẫn lấy nguyên văn từ lý do.
- **D-14 · R4-2/M-7.** Neo vào tên công cụ, tên gói, dạng rút gọn từ hậu tố chung và bảng bí danh. Tên gói chứa chữ số dùng được trong câu hỏi hợp lệ.
- **D-15 · M-3.** Mỗi gói đang giữ là một fact. Khi model chỉ giải thích được một phần các gói đang giữ, thẻ vẫn hỏi thêm.
- **D-16 · M-5.** Mạch ngắt thuộc tiến trình worker. Khi mở, mọi F4 MODEL ở trạng thái PENDING được kết thúc ngay cả khi `not_before` còn ở tương lai. F4 SIMULATED vẫn chạy.
- **D-17 · R4-6.** Lưu `textSource` cùng JSON bản đọc. Ô có giá trị từ OCR dùng `NEEDS_CHECK`; F5 vẫn chỉ lấy ô `VERIFIED`, nên OCR không tạo lệch từ tệp. PDF từ phiên bản AI cũ vẫn dùng lớp chữ như trước.
