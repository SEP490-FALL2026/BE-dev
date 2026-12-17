# Kiểm định AI — 03-readiness `PROMPT-NEON.md` bản 3 (Codex `gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet; AI `main` `587aa1241`, BE `dev` `c4546856a`) — nguyên văn

## Blocker

- **Cổng Request có thể đạt dù câu hỏi chứa dữ kiện bịa.** Một câu có tiền đề hợp lệ `F1` và thêm tiền đề "khách hàng đã duyệt dự án" vẫn có thể được ghi `{F1}` vì tiền đề bịa không có mã để phép kiểm phát hiện. AU-14 cũng có thể qua với `questionSlots=[]`, do schema cho phép danh sách rỗng. Cần quy định mọi tiền đề được nêu hoặc ngầm khẳng định đều phải có bằng chứng ở đúng slot, và mỗi cặp AU-14 phải có ít nhất hai slot với tập tiền đề phân biệt. `PROMPT-NEON.md:65,68–70` · `DECISIONS.md:359` · AI `src/ai_service/contract_v2.py:132–137,186–190`.

## Major

- **Mục E chưa chốt trạng thái đạt cho từng mẫu MODEL.** Bản ghi đọc hóa đơn có thể là `COMPLETED` trong khi invocation là `NO_VALID_OUTPUT`. `runOnce() = true` cũng chỉ xác nhận worker đã xử lý một việc. Cần chốt trước ít nhất ba mẫu thành công cho mỗi tính năng, rồi assert invocation của đúng mẫu có `providerMode=MODEL`, `status=COMPLETED` và kết quả nghiệp vụ tương ứng. `PROMPT-NEON.md:106` · BE `src/modules/ai-assist/invoice-reading/invoice-reading-run.service.ts:88–99` · `src/modules/ai-assist/decision-analysis-model/analysis-run.job.ts:111–131`.

## Minor

Không có.

**Xác nhận `egm/02`.** Đã xử lý bốn Blocker về test discovery, vòng đời Modal, GAP và cách chấm tài liệu (`PROMPT-NEON.md:12,46,50–56,102,110–115`). Blocker Request đã xử lý phần đối chiếu theo slot và `STATES_TASK` thiếu quote. Quy tắc trích dẫn vẫn hở ở `NO_TASK` và `SILENT`: quote nguyên văn từ đúng nguồn có thể qua cổng dù prompt model yêu cầu `null` (`PROMPT-NEON.md:68–70` · AI `src/ai_service/prompts/access_request_analysis_v2.py:25–45`). Major AU-25 đã chỉ đúng semaphore và yêu cầu xác nhận model runner chưa được gọi. AU-38 đã bắt buộc assert invocation `FAILED` (`PROMPT-NEON.md:80,99`).

Phạm vi là xác nhận tĩnh PROMPT bản 3 chưa commit, báo cáo `egm/02`, D17-D/E và mẫu luật cứng. Mã nguồn chỉ đọc qua `git show` tại AI `origin/main=587aa1241` và BE `origin/dev=c4546856a`. Không sửa tệp, chạy test/build, dispatch CI hay deploy.

Chưa giao code được
