# EGM — egm-zoom-out (Sonnet) — SPEC/PLAN 0.2 sửa AI — 18/12/2026 — nguyên văn

# Review zoom-out SPEC 0.2 và PLAN 0.2 (`ai-fix-2026-12-18`)

Phạm vi kiểm: tôi đọc SPEC và PLAN. Không có Bash nên không chạy được `git show`. Tôi đọc working tree của AI-module và BE, có thể lệch `origin/main` hoặc `origin/dev` ở mức chi tiết. Tôi chưa mở các file BE `ceiling-document-reading.service.ts`, `provider-breaker.policy.ts`, `analysis-run.job.ts`. Vì vậy #10, #11, #12 chỉ được đánh giá theo mô tả trong SPEC.

Đã kiểm trong `ai/app_v2.py`: route Trần đã truyền `busy_is_unavailable=True` (dòng 199). Route hóa đơn (dòng 158) chưa truyền. #13 đúng là thiếu sót, chỉ cần sửa một dòng.

## Critical

1. **PLAN không có mốc thời gian.** Vị trí: PLAN "Làn và thứ tự", cột "Bắt đầu".
   - Vấn đề: hạn là 30/12, hôm nay là 18/12. Làn AI chỉ có điều kiện "sau Y4 A-cat". Kiểm định lại phải chờ "hai làn code xong + review đạt" (gồm EGM 7 vòng). Phải gói code, dựng dữ liệu, chỉnh prompt, 9 lượt chạy và review vào chưa đầy 12 ngày. Không có hạn cho từng làn. Không có phương án dự phòng nếu một lượt không đạt cổng.
   - Đề xuất: thêm bảng ngày cho từng làn. Thêm một dòng quyết định trước cho trường hợp đến ngày X cổng chưa đạt. Ví dụ: không bật tính năng đó, giữ `CEILING_AI_TRUSTED` tắt, Phân tích chạy ở chế độ giám sát. Giới hạn số vòng chỉnh prompt (tối đa 2 vòng trên bộ chỉnh). Hiện "được chạy thêm lượt khi chỉnh prompt" là không giới hạn.

## Required

2. **Luật tiêu đề số hóa đơn có vế thừa.** Vị trí: SPEC §3.1 (`D18-I`), ý đầu.
   - Vấn đề: vế hai là "bắt đầu bằng `hoa don`, `invoice`, … **và không chứa chữ số**". Nó là tập con của vế một "không có chữ số nào". Danh sách tiền tố và phần `fold` không bao giờ cho kết quả khác. Review Focus 1 của PLAN cũng dựng ra một rủi ro không có thật: `Hóa đơn số 0000123` có chữ số nên vẫn `VERIFIED`.
   - Đề xuất: chỉ giữ luật "không có chữ số ⟹ `NEEDS_CHECK`". Bỏ danh sách tiền tố. Thêm một VD cho `Hóa đơn số 0000123`.

3. **#14 PDF lai có thể đổi hành vi của Trần.** Vị trí: SPEC §3.3 #14.
   - Vấn đề: route Trần gọi `allow_ocr=False`, route hóa đơn cho phép OCR. #14 sửa `ai/pdf_text.py`, một hàm dùng chung. Chưa có test nào khẳng định Trần vẫn không OCR.
   - Đề xuất: thêm một ca P (pytest) cho Trần với PDF lai, kết quả giữ như hiện tại.

4. **Phần câu hỏi của cổng Phân tích đã lỗi thời.** Vị trí: SPEC §1 (cổng Phân tích), `D18-K`, PLAN A4.
   - Vấn đề: sau `D18-K` BE bỏ qua `parsed.questions`. Dòng "0 câu hỏi mang dữ kiện ngoài căn cứ" luôn đạt và không đo được gì. Không cần chỉnh phần câu hỏi trong `ara-prompt-v3`.
   - Đề xuất: ghi dòng này là "đạt theo thiết kế, có test U". Cấm chỉnh prompt cho phần câu hỏi. Đưa việc bỏ `questions` khỏi schema vào backlog.

5. **Chỉnh prompt (A4) có thể thừa.** Vị trí: PLAN A4, SPEC §5 `ara-prompt-v3` và §3.3 `inv-prompt-v5`.
   - Vấn đề: con số 73–74 % đo trên đầu ra thô. Chính SPEC §2 nói hậu kiểm hiện có đã chặn phần lớn lỗi. Sau B4 (SILENT thay cho bỏ hẳn quan hệ, đọc `replyNote`) con số đầu ra cuối có thể đã đạt. Chỉnh prompt cộng hậu kiểm là hai cơ chế cho một vấn đề, tốn lượt Modal và làm sai lệch phép so trước/sau.
   - Đề xuất: sau B4, chạy bộ chỉnh một lượt để lấy mốc đầu ra cuối. Chỉ làm `ara-prompt-v3` nếu enum đầu ra cuối < 90 % hoặc cặp chèn lệnh A ≠ B. Chỉ làm `inv-prompt-v5` nếu VD-1 và VD-3 còn lỗi sau luật BE.

6. **Review Focus 3 là câu hỏi thiết kế bị để lửng.** Vị trí: PLAN Review Focus 3, SPEC §4 #2.
   - Vấn đề: văn bản chỉ có một ngày `15/01/2027`, giao Trần 2027. Theo luật, năm chỉ xuất hiện trong cụm ngày ⟹ `year` bị `NEEDS_CHECK`, dù đúng nghiệp vụ. Câu "ghi VD bổ sung nếu Owner muốn khác" đẩy quyết định cho reviewer.
   - Đề xuất: chốt ngay trong SPEC. Có thể coi "trong cụm ngày" chỉ là nghi ngờ khi văn bản có từ hai ngày trở lên. Hoặc chấp nhận `NEEDS_CHECK` và thêm VD ghi rõ. Không để mở.

7. **Bộ dữ liệu: số lượng cân đối, chất lượng và tính độc lập dễ vỡ.** Vị trí: SPEC §7.
   - Vấn đề: 60/40/60 mẫu (30/20/30 giữ kín), nhãn chốt trước, nhiều PDF scan, lai, ngoại tệ, chứng từ âm, trong khoảng 12 ngày là khối lượng lớn nhất của gói. Nếu Neon vừa sửa lỗi vừa dựng dữ liệu vừa chốt nhãn thì bộ giữ kín không độc lập. SPEC chưa nói ngưỡng ≥ 90 % tính theo trường hay theo tài liệu. Nếu theo tài liệu thì 20 mẫu Trần chỉ cho phép 2 lỗi.
   - Đề xuất: giữ số lượng. Ghi rõ đơn vị tính (trường). Mỗi `VD-n` phải có ít nhất một mẫu trong bộ giữ kín. Dựng và chốt nhãn bộ giữ kín trước khi sửa code, nếu được thì giao người khác chốt nhãn. Cho phép sinh PDF tổng hợp bằng script cho ca khó (lai, scan, âm) thay vì tìm hóa đơn thật.

8. **Nên tách gói.** Vị trí: toàn PLAN.
   - Vấn đề: mỗi repo một nhánh `fix/ai-fix-1218` gộp bản sửa lỗi (có test, merge độc lập được) với dữ liệu, chỉnh prompt, đo RSS và kiểm định. Nếu kiểm định chưa đạt thì các bản sửa đã xong cũng bị giữ.
   - Đề xuất: gói 1 gồm B1–B5, A1, A2 và test, merge được ngay, không phụ thuộc Modal. Gói 2 là dữ liệu, prompt, kiểm định, deploy. Chỉ gói 2 chặn deploy `saas-sentry-ai`.

## Optional (hoãn backlog được, không ảnh hưởng cổng)

9. **#15 đo RSS, chọn `memory`.** Vị trí: SPEC §3.3 #15, PLAN A3. Là tinh chỉnh khi deploy, không nằm trong cổng §1. Chuyển sang checklist deploy app chính.

10. **#12 luân phiên hàng đợi.** Vị trí: SPEC §5 #12, VD-23. Là công bằng lập lịch, không có số liệu bỏ đói thật, không nằm trong cổng. Dấu hiệu tối ưu hóa sớm. Hoãn, trừ khi kiểm định cho thấy bỏ đói.

11. **#6 điều kiện "lượt hai chỉ thay khi giữ ít nhất bằng số ô VERIFIED".** Vị trí: SPEC §3.2 #6. Sau khi sửa `invoiceLocale` theo nhóm nghìn thì lượt hai gần như không còn chọn nhầm locale. Đây là lớp bảo vệ thứ hai tốn thêm một test. Bỏ hoặc hoãn.

12. **`D18-L` (#7) thêm `providerMode` và `fileSource`.** Vị trí: SPEC §9 `D18-L`, PLAN B3 và B5. Đổi hợp đồng API, đụng hai module và `openapi:export`.
    - Việc cần kiểm trước: provider mô phỏng có chạy được ở production không.
    - Nếu không thể (bị chặn bằng cấu hình), mục này thừa.
    - Nếu có thể, chặn `SIMULATED` ở production bằng cấu hình rẻ hơn thêm hai trường.
    - Hoãn đến khi xác nhận có nhu cầu.

13. **#16 bắt buộc `textSource` ở `inv-schema-v2`.** Vị trí: SPEC §3.2 #16. AI-module luôn trả `textSource` (`app_v2.py` dòng 171), nên đây là chặt hợp đồng phòng thủ và là ngoại lệ so với ràng buộc "không đổi hợp đồng". Hoãn nếu cần giảm phạm vi. Rủi ro thấp nếu giữ.

14. **`D18-M` / B7.** Vị trí: SPEC §9 `D18-M`, PLAN B7. Là việc tra cứu và ghi GAP, không phải code. Gộp thành một dòng thay vì một task riêng.

15. **MUT-1 đến MUT-10, nhất là MUT-8.** Vị trí: SPEC §8, PLAN "Kiểm cuối mỗi làn". MUT-8 cần Postgres cục bộ hoặc nhánh `mut/ai-fix-<MUT>`. Giữ MUT cho các mục chạy unit. MUT-8 chạy cục bộ một lần, không cần tạo nhánh riêng.

16. **Ba lượt, "lượt nào cũng đạt".** Vị trí: SPEC §1. Nếu temperature = 0 thì ba lượt gần như giống nhau, ít thêm thông tin. Nếu không thì phương sai dễ làm vỡ "lượt nào cũng đạt". Ghi rõ cấu hình sampling. Chỉ chạy ba lượt một lần cuối.

17. **Dòng cổng Hóa đơn lặp.** Vị trí: SPEC §1. "Số tiền/ngày/kỳ 0 `VERIFIED` sai" nằm trong "0 `VERIFIED` sai". Bỏ hoặc ghi là nhấn mạnh.

## Tóm tắt

- **Giữ vì là lỗi thật có bằng chứng:** #1, #2, #5, #8, #9, #10, #11, #13, #14, D18-J, D18-K.
- **Cắt hoặc hoãn:** #12, #15, #7 (cho đến khi xác nhận nhu cầu). #6 và #16 nếu cần thu nhỏ.
- **Sửa SPEC trước khi giao Neon:** mục 2, 3, 4, 6, cộng mốc thời gian ở mục 1.

File liên quan:

- `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/SPEC.md`
- `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/PLAN.md`
- `D:/FPT/FALL2026/Code/AI-module-SEP/src/ai_service/app_v2.py`
