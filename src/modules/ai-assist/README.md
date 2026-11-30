# ai-assist

Module đọc căn cứ hỗ trợ người duyệt Request, đọc PDF hóa đơn và trình bày phiếu đối chiếu cho Finance. Các route được gắn bởi `AiAssistHttpModule`. Vòng đọc model chạy trong tiến trình API và lấy việc từ PostgreSQL.

## Phân tích Request

- `GET /access-requests/{id}/decision-analysis` trả thẻ của người đang giữ bước. Request nhóm cần `employeeId`.
- `GET /request-tickets/{id}/decision-analysis` gom căn cứ của các mục người gọi đang phụ trách.
- `GET /decision-analyses` trả hàng chờ theo mức và theo dòng người. `POST /access-requests/{id}/decision-analysis/feedback` nhận phản hồi cho thẻ cùng phạm vi quyền.
- Luật dùng nguồn hệ thống qua facade Requests, Licensing và Budgets. Model đọc lý do và căn cứ đã lọc theo vai. Hậu kiểm giữ trích dẫn có trong lý do và không cho model hạ mức.

## Hóa đơn

- IT Admin gọi `POST /purchase-invoice-readings` cho PDF của mình, sau đó đọc trạng thái qua `GET /purchase-invoice-readings/{id}`. Mỗi tài khoản có 20 lần xếp việc mới mỗi giờ.
- Finance gọi `GET /purchase-invoices/{id}/reconciliation`. Cột PDF dùng bản đọc hoàn tất của tệp có thứ tự nhỏ nhất và chỉ tô lệch ở giá trị đã xác minh.
- Cả hai nhánh dùng cùng vòng nhận việc, ưu tiên PDF. Lần gọi V2 đến dịch vụ model nằm ngoài giao dịch và kết quả chỉ ghi nếu dòng vẫn đang chạy.

## Lịch sử

`GET /ai/invocations/{invocationId}/content` vẫn cho Super Admin đọc nội dung lần gọi cũ và mới còn được lưu. Dữ liệu V1 được giải mã bằng [invocation-legacy-v1.types.ts](invocation/invocation-legacy-v1.types.ts). Audit chỉ lưu siêu dữ liệu, còn prompt và nội dung trả lời nằm trong `ai_invocation_contents`.
