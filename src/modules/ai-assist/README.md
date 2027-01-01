# ai-assist

Module đọc căn cứ hỗ trợ người duyệt Request, đọc PDF hóa đơn và trình bày phiếu đối chiếu cho Finance. Các route được gắn bởi `AiAssistHttpModule`. Vòng đọc model chạy trong tiến trình API và lấy việc từ PostgreSQL.

## Phân tích Request

- `GET /access-requests/{id}/decision-analysis` trả thẻ của người đang giữ bước. Request nhóm cần `employeeId`.
- `GET /request-tickets/{id}/decision-analysis` gom căn cứ của các mục người gọi đang phụ trách.
- `GET /decision-analyses` trả hàng chờ theo mức và theo dòng người. `POST /access-requests/{id}/decision-analysis/feedback` nhận phản hồi cho thẻ cùng phạm vi quyền.
- Luật dùng nguồn hệ thống qua facade Requests, Licensing và Budgets. Lý do và ghi chú phản hồi được cắt câu lệnh trước khi gửi model và trước khi dựng cảnh báo quy tắc (`analysis-context-v7`); giao diện và bản ghi gốc vẫn giữ nguyên văn. Hậu kiểm xét mệnh đề giữ/chưa có/đánh giá phần mềm theo chủ ngữ (cá nhân, phòng, người khác), hỗ trợ phủ định chung không nêu tên, tên viết đảo, câu trích khớp nhãn khi là trọn câu khẳng định, nâng `NO_TASK` khi câu có mục đích cụ thể, giữ trích dẫn nguyên văn trong bản gốc khi lưu và không cho model hạ mức.

## Hóa đơn

- IT Admin gọi `POST /purchase-invoice-readings` cho PDF của mình, sau đó đọc trạng thái qua `GET /purchase-invoice-readings/{id}`. Mỗi tài khoản có 20 lần xếp việc mới mỗi giờ. Nhóm `invoice-reading/repair/` xác minh ngày tiếng Việt, số tiền một nhóm nghìn theo dấu phân cách chứng minh được, số âm có ký hiệu tiền trong ngoặc, ký hiệu tiền duy nhất, sửa dòng hàng/dòng thuế từ hàng chữ chứng minh được, tách số thứ tự/đơn vị lạ lặp/tháng trong ngoặc/kỳ bị chép sai, đổi dấu số tiền trong ngoặc khi toàn bộ phép tính khép kín trên dòng sạch không còn số tiền dương ngoài ngoặc, giữ bản gốc trong `repairs` (xóa ở `fieldsOf` trước khi trả API); giấy hoàn tiền in số dương gắn cờ `creditPaper` (cũng xóa ở `fieldsOf` trước khi trả API) để điền sẵn chặn tiền, thuế và đơn giá với lý do `CREDIT_NOTE` (có thể xuất hiện ở `netAmount`, `unitPriceOriginal`, `deductibleTax`, `nonDeductibleTax`); ô bị sửa bởi Gói 4/luật 1/4 hạ tối đa `NEEDS_CHECK` (`AMBIGUOUS`), luật 2/3 hạ `NEEDS_CHECK` không kèm lý do, luật 5 giữ nguyên mức tin (`VERIFIED` trên PDF, `OCR` trên OCR), và truyền cờ kiểm cho điền sẵn số lượng. Lượt tiếng Anh xét cột tiền ngoại tệ trước, giữ lượt đầu nếu ngày lập hoặc số hóa đơn `VERIFIED` khác nhau; nếu đọc lại câu trả lời lượt đầu theo kiểu số tiếng Anh có `signConflict` mà lượt hai không gỡ được (phải có ít nhất một ô tiền âm và điền đủ các ô `AMBIGUOUS` của lượt đầu) thì giữ bản đọc tiếng Anh đó. Khi có đủ hai lượt cùng `textSource`, tên hãng `VERIFIED` được giữ hai chiều cho lượt được chọn. Khi thuế âm mà thiếu tạm tính, điền sẵn để trống `netAmount` với lý do `AMBIGUOUS`.
- Finance gọi `GET /purchase-invoices/{id}/reconciliation`. Cột PDF dùng bản đọc hoàn tất của tệp có thứ tự nhỏ nhất và chỉ tô lệch ở giá trị đã xác minh.
- Cả hai nhánh dùng cùng vòng nhận việc, ưu tiên PDF. Lần gọi V2 đến dịch vụ model nằm ngoài giao dịch và kết quả chỉ ghi nếu dòng vẫn đang chạy. Văn bản giao Trần trả `signedOn` = `NOT_FOUND` khi cả `year` và `ceilingAmountMinor` đều `NOT_FOUND`.

## Lịch sử

`GET /ai/invocations/{invocationId}/content` vẫn cho Super Admin đọc nội dung lần gọi cũ và mới còn được lưu. Dữ liệu V1 được giải mã bằng [invocation-legacy-v1.types.ts](invocation/invocation-legacy-v1.types.ts). Audit chỉ lưu siêu dữ liệu, còn prompt và nội dung trả lời nằm trong `ai_invocation_contents`.

## Công tắc và demo

Vòng việc nền (`analysis-run.job.ts`, phân tích và đọc hóa đơn) bật mặc định ở mọi `NODE_ENV`; đặt `AI_ANALYSIS_LOOP_ENABLED=0` (hoặc `false`) để tắt, các suite test tự tắt. Timeout một lần gọi đọc từ `AI_SERVICE_TIMEOUT_MS` (mặc định 120000 ms).

AI_ENABLED điều khiển việc gọi dịch vụ. AI_APPROVER_ASSIST_ENABLED bật thẻ model, AI_INVOICE_READING_ENABLED bật đọc PDF và AI_FINANCE_RECONCILIATION_ENABLED bật cột đối chiếu PDF khi công tắc tổng bật. Thẻ luật vẫn hiển thị nếu model tắt.

Seed demo chỉ gọi API phân tích ở chế độ SIMULATED. Bước ai.policy dùng API Super Admin để bổ sung 1.2-08 và 1.7-08 vào POL-MF1 nếu phiên bản đang áp chưa có. Bước ai.short-reason tạo một Request mẫu chờ duyệt với lý do ngắn. Bước ai.analysis-levels ghi tỷ lệ ASK_MORE trên các hồ sơ demo, tính mỗi dòng người một lần.
