# Kiểm định AI — Codex review tĩnh toàn bộ phần AI (`gpt-6.2-sol` high, chỉ đọc; BE `dev` `bddfa0aa1`, AI `main` `587aa1241`) — nguyên văn

## Critical

Không có.

## Required

Các vị trí `BE` thuộc SHA `bddfa0aa18fca9bec7df075fe323917b5c3dfa51`. Đường dẫn BE bắt đầu bằng tên capability được tính từ `src/modules/ai-assist/`. Các vị trí `AI` thuộc SHA `587aa12417fc07989886751ca9ebf461986af69b`.

1. **Hóa đơn âm có thể thành số phải trả dương và được đánh dấu `VERIFIED`.** Với chứng từ VND in `Cộng tiền hàng: -100000` và `Tổng thanh toán: -100000`, nếu model bỏ dấu âm ở cả hai span, `numberPattern` vẫn khớp `100000` ngay sau `-`. Khi thiếu dòng hàng và thuế, các phép đối chiếu bỏ qua ca này. Prefill nhận `netAmount = 100000`, `review = OK`, qua luôn nhánh chặn credit note. **Ảnh hưởng cao** vì IT có thể nhận số tiền đảo dấu và Finance có thể thấy số đó như căn cứ từ tệp.  
   BE `invoice-reading/invoice-money-role.policy.ts:7`, `invoice-reading/invoice-span.policy.ts:211`, `:315`, `:322`, `:479`, `invoice-reading/prefill/invoice-prefill.policy.ts:212`, `:240`, `:258`, `invoice-reconciliation/reconciliation.policy.ts:22`.

2. **Năm ký hoặc ngày dẫn chiếu được xác minh nhầm thành trường của văn bản Trần.** Quyết định ký `15/01/2026` giao Trần năm `2027`, đồng thời dẫn chiếu công văn ngày `21/12/2025`. Nếu model chọn `2026` cho `year` và `21/12/2025` cho `signedOn`, cả hai đều `VERIFIED`. `verifyField` chỉ kiểm chuỗi con và định dạng. **Ảnh hưởng cao với cổng D17-D** vì sai cả hai trường dù đầu ra đúng schema. Khi `CEILING_AI_TRUSTED=ON`, năm sai còn sinh cảnh báo lệch kỳ.  
   BE `ceiling-document/ceiling-span.policy.ts:21`, `:57`, `:73`, `:168`, `src/modules/budgets/cycle/ceiling-document.policy.ts:40`. AI `src/ai_service/prompts/ceiling_prompt.py:14`.

3. **Hậu kiểm cho phép câu hỏi AI mang dữ kiện bịa lên thẻ duyệt.** Với một Request có finding `DUP_HELD_UNUSED`, câu model trả về như “Vì sao phòng đã hủy gói đang dùng?” qua `allowedQuestion` dù căn cứ chỉ nói gói chưa được sử dụng. Bộ lọc kiểm hình thức và một số từ cấm, còn thẻ thay câu hỏi mẫu bằng nguyên văn đầu ra model. Cùng khoảng trống này cho phép nội dung trong `reason` hoặc `replyNote` định hướng câu hỏi mà vẫn giữ đúng schema. **Ảnh hưởng cao với cổng 0 dữ kiện bịa**, vì người giữ bước có thể hỏi lại dựa trên một sự kiện chưa được xác nhận.  
   AI `src/ai_service/prompts/access_request_analysis_v2.py:14`, `:47`, `:64`. BE `decision-analysis-model/analysis-postcheck.policy.ts:72`, `:223`, `decision-analysis/decision-analysis.service.ts:111`.

4. **Căn cứ hợp lệ trong `replyNote` bị hậu kiểm loại bỏ.** Người xin ghi lý do ban đầu về công việc cần làm, sau đó trả lời rằng họ đã dùng công cụ tương đương của phòng. Prompt cho phép model dùng câu trả lời bổ sung để đối chiếu. Nếu model trích đúng `replyNote`, BE chỉ tìm quote trong `reason` và loại quan hệ. Các ô khác vẫn có thể đủ để invocation thành `COMPLETED`. **Ảnh hưởng trung bình** vì thẻ có thể bỏ sót căn cứ mới nhất dù lịch sử báo hoàn tất.  
   AI `src/ai_service/prompts/access_request_analysis_v2.py:31`. BE `decision-analysis-model/analysis-context.policy.ts:59`, `analysis-postcheck.policy.ts:86` và `:201` trong cùng thư mục, `decision-analysis-model/analysis-run.job.ts:215`.

5. **Phép loại dòng tổng thuế có thể xóa một dòng thuế thật.** Hóa đơn có ba khoản thuế riêng `50.000`, `30.000`, `20.000`, không in tổng thuế. Model trích đúng ba dòng. `removeAggregateTaxLine` xóa `50.000` vì bằng tổng hai khoản kia, dù tên dòng thể hiện đây là một sắc thuế riêng. Nếu hóa đơn chỉ in tổng thanh toán `1.100.000`, prefill suy ra thuế `50.000` và tiền trước thuế `1.050.000` thay vì `100.000` và `1.000.000`. **Ảnh hưởng cao đến số tiền đề xuất**, kể cả khi người dùng vẫn thấy nhãn cần kiểm.  
   BE `invoice-reading/invoice-span.policy.ts:451`, `:495`, `invoice-reading/prefill/invoice-prefill.policy.ts:169`, `:212`, `:312`.

6. **Lượt gọi lại cho ngoại tệ có thể loại bỏ số tiền đã đọc đúng.** Hóa đơn EUR viết `1.234,56`. Lượt `vi` đọc đúng chuỗi này, nhưng chỉ cần nhận ra `EUR` thì BE chọn `en` cho lượt sau. Grammar `en` không nhận cách viết đó. BE dùng toàn bộ câu trả lời lượt hai, kể cả khi các ô tiền đã thành `null`. **Ảnh hưởng trung bình** vì mất dữ liệu tiền của hóa đơn ngoại tệ hợp lệ và có thể vẫn ghi `COMPLETED`.  
   BE `invoice-reading/invoice-reading-run.service.ts:41`, `:82`, `:258`. AI `src/ai_service/schema_v2.py:70`, `:83`, `src/ai_service/prompts/invoice_extraction_v4.py:24`.

7. **Kết quả mô phỏng mất nhãn khi ra khỏi invocation.** Finance chạy kiểm Trần ở `SIMULATED`, sau đó Super Admin chuyển sang `MODEL`. Phần `pdf` đã lưu chỉ có kết quả các trường và thời điểm kiểm. Route đọc kỳ vẫn dùng các giá trị đó để so Trần khi `CEILING_AI_TRUSTED=ON`, người xem không thấy nguồn mô phỏng. Phiếu đối chiếu hóa đơn cũng có thể đưa bản đọc `SIMULATED` vào snapshot mà schema snapshot không có nguồn đọc. **Ảnh hưởng cao đến khả năng phân biệt số mẫu với số dùng để đối chiếu tiền.**  
   BE `src/modules/operating-parameters/parameter-definitions.policy.ts:372`, `ceiling-document/ceiling-document-reading.service.ts:107`, `src/modules/budgets/cycle/ceiling-document-check.json.ts:22`, `src/modules/budgets/cycle/ceiling-document.policy.ts:40`, `invoice-reconciliation/invoice-reconciliation.service.ts:35`, `:50`, `src/modules/requests/public/requests-invoice-reconciliation.types.ts:13`.

8. **Tắt AI giữa hai lượt đọc hóa đơn vẫn phát sinh lượt gọi mới.** Bản đọc bắt đầu khi các công tắc bật. Trong lúc lượt `vi` chạy, Super Admin tắt `AI_ENABLED` hoặc `AI_INVOICE_READING_ENABLED`. Khi lượt đầu trả về hóa đơn USD, worker vẫn gửi lượt `en` vì công tắc chỉ được đọc trước khi chuẩn bị nguồn. **Ảnh hưởng cao về kiểm soát dữ liệu** vì chứng từ tiếp tục được gửi ra dịch vụ sau khi thao tác tắt đã có hiệu lực.  
   BE `invoice-reading/invoice-reading-run.service.ts:142`, `:191`, `:258`, `src/modules/operating-parameters/parameter-definitions.policy.ts:359`.

9. **Lần kiểm Trần bắt đầu trước có thể ghi đè lần kiểm bắt đầu sau.** Finance chạy lượt A rồi chạy lượt B trên cùng attachment. B trả kết quả có đủ trường và lưu trước. A trả muộn với `INVALID_JSON`, được chuyển thành bản có các trường `NOT_FOUND` rồi ghi đè B. Khóa trên kỳ chỉ tuần tự hóa thao tác ghi. Điều kiện ghi chỉ so attachment, còn `checkedAt` lấy lúc kết thúc nên A cũng trông mới hơn. **Ảnh hưởng cao** vì kết quả mới và cảnh báo của Finance có thể bị thay bằng dữ liệu của lượt cũ.  
   BE `ceiling-document/ceiling-document-reading.service.ts:93`, `:107`, `:136`, `ceiling-document/ceiling-span.policy.ts:168`, `src/modules/budgets/budget-forms/ceiling-form.service.ts:97`.

10. **Circuit breaker đọc Trần có thể kẹt mở tới khi tiến trình khởi động lại.** Sau thời gian nghỉ của breaker, yêu cầu Finance đầu tiên được dành lượt thăm dò. Nếu kỳ đó chưa gắn PDF, service trả `MISSING` trước khi gọi provider và không giải phóng lượt thăm dò. `allows()` từ đó tiếp tục từ chối các kỳ có PDF hợp lệ. **Ảnh hưởng cao về tính sẵn sàng** trên replica đang giữ breaker.  
    BE `ai-service/provider-breaker.policy.ts:20`, `:55`, `ceiling-document/ceiling-document-reading.service.ts:53`, `:68`. Vòng nền có `finally` giải phóng lượt thăm dò tại `decision-analysis-model/analysis-run.job.ts:122`.

11. **Invocation Trần vừa mất nội dung đối soát, vừa có thể treo `RUNNING` vĩnh viễn.** Một lượt thành công dựng `outcome.content` nhưng `finish` chỉ ghi trạng thái và audit. Super Admin đọc lại chỉ có context ban đầu, thiếu prompt, đáp án và kết quả hậu kiểm. Nếu tiến trình dừng sau khi ghi phần PDF và trước khi finish, kỳ đã đổi nhưng invocation vẫn `RUNNING`. Hai sweep chỉ đi từ bảng việc phân tích và hóa đơn, còn purge bỏ qua invocation đang chạy. **Ảnh hưởng cao đến truy vết D17-D và vòng đời dữ liệu.**  
    BE `ceiling-document/ceiling-document-reading.service.ts:113`, `:154`, `:234`, `invocation/invocation.repo.ts:155`, `invocation/invocation-content.repo.ts:8`, `:32`, `decision-analysis-model/analysis-invocation.service.ts:134`, `invoice-reading/invoice-reading-invocation.service.ts:143`.

12. **Hàng đợi phân tích có thể ở `PENDING` vô thời hạn dù worker còn chạy.** Khi hóa đơn liên tục có việc sẵn, mỗi lượt `consume()` xử lý hóa đơn rồi trả về trước khi claim phân tích. Sau 15 phút, điều kiện hết hạn cũng bỏ qua việc phân tích vì vẫn thấy hóa đơn mới được bắt đầu trong 150 giây gần nhất. **Ảnh hưởng cao về tính sẵn sàng** khi tồn đọng hóa đơn kéo dài, kể cả với provider khỏe.  
    BE `decision-analysis-model/analysis-run.job.ts:122`, `invocation/ai-job-queue.repo.ts:61`, `invocation/ai-job-queue.types.ts:5`.

13. **Hết chỗ đọc PDF hoặc OCR có thể biến một hóa đơn hợp lệ thành `NOT_READABLE` lâu dài.** Một hóa đơn bình thường chờ quá 20 giây vì hai slot trên cùng front đang bận. AI-module trả `422 DOCUMENT_UNREADABLE` do route hóa đơn dùng mặc định. BE lưu `NOT_READABLE`, trạng thái giữ chỗ trong unique index. Khi tải đã hạ, gửi lại cùng tệp và cùng chế độ vẫn trả bản cũ. **Ảnh hưởng cao về phục hồi**, vì quá tải nhất thời làm mất khả năng đọc lại tệp qua luồng thường.  
    AI `src/ai_service/app_v2.py:157`, `src/ai_service/pdf_isolated.py:25`, `:83`. BE `invoice-reading/invoice-reading-run.service.ts:113`, `invoice-reading/invoice-reading.service.ts:101`, `prisma/migrations/20261215000100_w5a_ai_analysis_tables/migration.sql:92`.

14. **PDF lai có thể xác minh nhầm thông tin chỉ xuất hiện ở lớp chữ.** Với hóa đơn scan hai trang, trang đầu có lớp chữ của thư bìa hoặc bản OCR cũ, trang sau là ảnh chứa số tiền chính thức. Chỉ cần trích được chút chữ, worker bỏ OCR toàn bộ và trả `PDF_TEXT`. Nếu model chọn số trên lớp chữ cũ, BE có thể đánh `VERIFIED` vì cơ chế hạ xuống `NEEDS_CHECK` chỉ nhìn nhãn `OCR`. **Ảnh hưởng cao đến độ tin cậy của tiền và nguồn bằng chứng.**  
    AI `src/ai_service/pdf_text.py:57`, `:69`, `src/ai_service/pdf_worker.py:35`. BE `invoice-reading/invoice-span.policy.ts:467`, `:479`.

15. **Hạn mức bộ nhớ của worker PDF vượt ngân sách dùng chung của front.** Front Modal có `memory=1024`, mỗi front có thể chạy hai subprocess xử lý tài liệu cùng lúc, và mỗi subprocess được đặt `RLIMIT_AS` riêng tới 1 GiB. Hai tài liệu hợp lệ nhưng nặng có thể tạo đỉnh bộ nhớ cùng lúc khi giải nén hoặc render, trước khi cắt phần chữ hay chạm deadline. **Ảnh hưởng cao về tính sẵn sàng** nếu front bị dừng do thiếu bộ nhớ, vì các request khác cùng container cũng có thể mất.  
    AI `modal_app.py:231`, `src/ai_service/pdf_isolated.py:25`, `:44`, `src/ai_service/pdf_worker.py:13`, `:18`, `src/ai_service/pdf_text.py:73`.

16. **BE chấp nhận `inv-schema-v2` thiếu `textSource` rồi mặc định sang `PDF_TEXT`.** Python yêu cầu trường này. Nếu một bản provider triển khai lệch trả `200`, `inv-schema-v2` và `parsed` hợp lệ cho PDF scan nhưng thiếu `textSource`, Zod vẫn nhận. BE chỉ bắt buộc `OCR` cho PNG/JPEG và rơi về `PDF_TEXT` với PDF. **Ảnh hưởng cao khi hợp đồng triển khai lệch**, vì dữ liệu OCR có thể mất yêu cầu kiểm thủ công.  
    AI `src/ai_service/contract_v2.py:305`, `:316`. BE `ai-service/ai-contract-v2.types.ts:194`, `invoice-reading/invoice-reading-run.service.ts:63`, `:75`.

## Nit

Không có.

**Phạm vi đã đọc.** Các luồng AI trong hai Git snapshot, gồm ba tính năng và các lớp controller, provider, hậu kiểm, prefill, đối chiếu, hàng đợi, lịch sử, migration liên quan, cổng Budgets, công tắc và đường PDF/OCR trên Modal. Tôi đối chiếu D17-D, backlog 109, các mục spec liên quan và một số test dưới dạng mã nguồn.

**Phần chưa đọc hoặc kiểm chứng.** Toàn bộ test, fixture, eval, mã FE, mã nội bộ của thư viện PDF/Modal và cấu hình triển khai đang chạy. `git fetch` bị chặn ghi `FETCH_HEAD`, còn `fetch --dry-run --no-write-fetch-head` bị chặn SSH. Hai ref cục bộ khớp chính xác SHA yêu cầu. Review dùng Git object, không đọc working tree, không chỉnh tệp và không chạy test, build hay deploy.
