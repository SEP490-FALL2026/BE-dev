# EGM comprehension (Sonnet, chỉ đọc) — SPEC-G4 0.1 — 21/12/2026 — NGUYÊN VĂN

> Ghi chú điều phối: agent đã viết xong báo cáo thì phiên bị dừng do giới hạn lượt dùng; nội dung dưới là đầu ra cuối của agent.

Tôi đã đọc `SPEC-G4.md`, `SPEC.md` (luật nền 0.6) và persona comprehension. Tôi không mở `ai-fix-holdout/*`.

## Diễn giải

**Gói 4 đề xuất gì**
- Gói 4 đo lại trên bộ giữ kín mới (≥ 50 % mẫu mới). Cổng chung là độ đúng ≥ 90 %, độ phủ `VERIFIED` ≥ 80 % và 0 `VERIFIED` sai.
- Với Hóa đơn, BE thêm 4 luật hạ mức tin từ `VERIFIED` xuống `NEEDS_CHECK` (R1–R4):
  - R1: mô tả dòng kết thúc bằng từ đơn vị tính.
  - R2: nhãn dòng thuế chứa số tiền.
  - R3: `taxTotal` có khi chứng từ không in dòng "tổng thuế" và có ≥ 2 dòng thuế.
  - R4: `period` nằm ngoài dòng của mô tả.
- Luật chỉ hạ, giữ `value`, không bao giờ nâng. Prompt AI lên `inv-prompt-v7` để model bớt sai.
- Với Phân tích Request, bước 1 chỉ chẩn đoán (G4-DIAG, không sửa code). Điều phối rồi viết bổ sung SPEC, và bước 2 (G4-FIX) mới sửa.
- Điều phối dựng bộ giữ kín mới và tự chấm một lượt.

**Hệ thống hiện tại theo tài liệu**
- Sau khi model trả span, `mapInvoice` chỉ kiểm "chuỗi có thật trong văn bản". Vì vậy các chuỗi dính đơn vị tính, dính số tiền, v.v. vẫn được `VERIFIED`.
- Phân tích Request chạy hậu kiểm BE (`analysis-postcheck`) trên quan hệ model trả.
- Kết quả Gói 3 trên bộ giữ kín: độ đúng 62,9 %, recall `CONTRADICTS` 11,1 %, 4 cặp chèn lệnh hỏng. Tài liệu nói prompt đã quá khớp bộ `tune/`.
- Tôi đã diễn giải được mọi mục. Nhưng G4-DIAG, cổng §1 và các luật R1/R4 có chỗ không khớp với nhau hoặc không chạy được như viết.

## Bảng phát hiện

| Mức | Mục | Câu gốc | Vấn đề | Đề xuất |
| --- | --- | --- | --- | --- |
| Blocker | §4 G4-DIAG, §6 | "chạy BE ứng viên + AI-module trên bộ chỉnh … ghi đầu ra thô của model" | "BE ứng viên" không được định nghĩa (SHA nào? có gồm G4-A không?). Runner/scorer nằm ở nhánh tooling mà §6 giao cho điều phối. Chạy cần Modal tạm và secret mà "Owner cho phép". Không nói coder lấy đầu ra thô ở đâu, bằng lệnh nào, hay có quyền chạy không. | Ghi SHA, đường lệnh runner, nơi lấy JSONL đầu ra thô, và ai cấp secret. Hoặc giao điều phối chạy rồi đưa JSONL cho coder. |
| Major | §1 cột "Lỗi gọi AI" và đoạn "Ca lỗi" | Cổng "Lỗi gọi AI = 0"; ca lỗi gồm "mạng AI lỗi (mô phỏng)" … "hoặc lỗi gọi được báo đúng, tính vào độ đúng" | Cổng đòi 0 lỗi gọi AI, nhưng ca lỗi lại cố ý gây lỗi gọi. Đọc được hai nghĩa: cột này chỉ đếm lỗi ngoài kịch bản, hay đếm cả ca mô phỏng? | Định nghĩa "lỗi gọi AI" là lỗi không có trong kịch bản mô phỏng. Nêu rõ ca mô phỏng được tính theo luật độ đúng. |
| Major | §1 đoạn "Ca lỗi" | "mỗi tính năng có … PDF scan / lai, lý do rỗng … `MANUAL_ONLY`" | Không nói tính năng nào áp loại ca nào. "Lý do rỗng" chỉ hợp với Phân tích. "PDF scan/lai" hợp với Hóa đơn và Trần. `MANUAL_ONLY` không có định nghĩa ở SPEC-G4 lẫn SPEC nền. | Làm bảng tính năng × loại ca lỗi × trạng thái đúng. Định nghĩa hoặc bỏ `MANUAL_ONLY`. |
| Major | §1 và đầu tài liệu | "mục nào ở đây nói khác thì mục này thắng"; bảng cổng; "một lượt" | SPEC nền §1 đòi 3 lượt chấm. Bảng G4 bỏ cổng (d) "mẫu OCR không có ô `VERIFIED`" của Hóa đơn. Bảng cũng bỏ các điều kiện Phân tích "100 % HTTP 200 + MODEL/COMPLETED" và "0 quote không nguyên văn". Không rõ đó là cố ý bỏ hay chỉ viết tắt. | Ghi rõ cổng nền nào còn hiệu lực, hoặc ghi "thêm vào, không thay" cho từng dòng. Nói rõ 3 lượt đổi thành 1 lượt. |
| Major | §2 R1 | "kết thúc bằng một từ đơn vị tính … có thể theo sau bởi một số nguyên" | (a) "Từ" khớp theo token hay theo hậu tố chuỗi? Ví dụ "Power User" và "tháng" trong mô tả. (b) "Số nguyên" có gồm "11/2026" không? (c) SPEC nền D18-H coi `Tên Tháng 11/2026` là đúng, còn R1 có thể hạ "… Tháng 11". VD-11 chỉ thử dạng có ngoặc. (d) Dấu chấm hoặc ngoặc cuối chuỗi, ví dụ "Gói)", chưa xử lý. | Chốt khớp theo token, nêu số nguyên là `\d+` đứng riêng. Thêm VD cho "… Tháng 11/2026" không ngoặc và cho mô tả hợp lệ kết thúc bằng "năm" hoặc "tháng". |
| Major | §2 R2 | "`\d{1,3}([.,\s]\d{3})+` hoặc `\d{4,}`" | `\d{4,}` hạ cả nhãn có năm ("Thuế TNDN 2026") và mã. `\s` làm "10 000" thành tiền. Chưa có VD hay MUT cho nhánh `\d{4,}` hoặc `\s`. Giá trị `label` sau `taxLabelOf` hay chuỗi gốc? G4-VD-5 không nói `value` của nhãn là gì. | Nêu nhãn hạ lưu giá trị nào. Thêm VD "Thuế … 2026" và "Thuế … 30 000". Nếu cố ý hạ thì ghi. |
| Major | §2 R3, G4-VD-7/9 | "chuỗi số của `taxTotal`"; VD-9 "1 dòng thuế … giữ luật hiện có" | "Chuỗi số" lấy từ span, giá trị đã chuẩn hóa hay chuỗi định dạng khác (1.540.000 và 1,540,000)? "Dòng chứa đồng thời nhãn và số" thì nhãn và số ở hai dòng liền nhau (bảng) bị hạ. `AGGREGATE_TAX_LABEL` có cùng danh sách với §4.3 của SPEC nền không? "Luật hiện có" cho 0 hoặc 1 dòng thuế là gì? | Nêu so khớp trên chuỗi span đã `fold`, `stripMarks`, bỏ dấu nhóm. Dẫn rõ luật hiện có cho 0 hoặc 1 dòng thuế. |
| Major | §2 R4 | "không nằm trong `description` … **và** không nằm trên cùng một dòng văn bản … với span `description`" | "Dòng" có hai nghĩa: dòng hàng (`lines[i]`, tên rule `OUTSIDE_ROW`) và dòng văn bản tách theo `\n`. Mô tả xuống dòng gãy sẽ khiến "cùng dòng" không đủ. SPEC nền §4.1 lại định nghĩa "dòng nguồn" theo cách khác. "Nằm trong `description`" so với span hay `value`, và `fold` hay nguyên văn? | Dùng tên khác nhau ("dòng văn bản", "dòng hàng"). Nêu mô tả nhiều dòng thì xử lý thế nào và so sánh trên chuỗi nào. |
| Major | §2 R4 so với G4-MUT-8 | "R4 không chấp nhận span nằm trong mô tả → G4-VD-11 phải đỏ" | Span `period` nằm trong `description` thì gần như luôn nằm cùng dòng văn bản với span mô tả. Khi đó nhánh "trong mô tả" thừa, và bỏ nó thì VD-11 vẫn xanh. MUT-8 không thể đỏ. | Bỏ nhánh thừa hoặc đổi MUT-8 sang đột biến thật sự phân biệt (ví dụ mô tả nhiều dòng). |
| Major | §2 mở đầu và R4, §3 (d), §5 | Lỗi thứ 4: "`period` lấy từ chỗ khác khi kỳ chỉ nằm trong tên hàng **không năm**" | R4 chỉ bắt kỳ ở ngoài dòng. Kỳ "Tháng 11" không năm nằm trong mô tả (chính là bản chất lỗi theo nhãn D18-H, `period null`) vẫn qua R4. Nhóm mẫu thứ 4 của §5 "kỳ chỉ trong tên không năm" không có luật hay VD nào. | Thêm luật cho span `period` không có năm, hoặc nói rõ để model và prompt xử lý. Thêm VD tương ứng. |
| Major | §2 danh sách phụ | "`servicePeriodMonth` (một dòng) lấy theo `lines[0].period` sau luật R4" | "(một dòng)" mơ hồ: hóa đơn một dòng hàng? Khi `lines[0].period` bị hạ thì `servicePeriodMonth` ra gì (null, giữ giá trị, hay hạ theo)? Prefill có đọc `.value` kể cả `NEEDS_CHECK` (SPEC nền §2), nên hạ có thể không đổi gì ở người dùng. | Nêu kết quả cho `servicePeriodMonth` và prefill khi bị hạ. Nêu tác động lên UI người dùng (có hiện cảnh báo, có gạt điền không). |
| Major | §2 đầu luật, danh sách phụ | "chỉ hạ … không bao giờ nâng"; "thêm bốn giá trị" vào `fieldReasonSchema` | Không nói thứ tự áp so với các luật hạ có sẵn (OCR, `AMBIGUOUS`, dấu âm) và khi ô đã `NEEDS_CHECK` thì giữ lý do cũ hay đổi. Chỉ VD-13 nói OCR thắng. SPEC nền §3 viết "không thêm giá trị vào `fieldReasonSchema`". G4 chưa nói rõ đây là ngoại lệ. Tác động tới bước chọn lượt vi/en (so `VERIFIED` sau `mapInvoice`, R3 hạ `taxTotal`) cũng không đề cập. | Nêu thứ tự ưu tiên lý do, ghi rõ ngoại lệ cho §3 của SPEC nền, và nêu tác động tới §4.4 của SPEC nền. |
| Major | §3 | "Mỗi điểm có một ví dụ **âm** trong prompt" | "Âm" cùng miền với "tiền âm / dấu âm" của hóa đơn trong SPEC nền §4.2. Ở đây có thể muốn nói "ví dụ phản mẫu" (cái không được làm). | Đổi thành "ví dụ phản mẫu (đầu ra sai cần tránh)". |
| Major | §4 và §5 | "bộ chỉnh (= bộ giữ kín cũ …)" và "trên bộ chỉnh … và `tune/`" | SPEC nền định nghĩa "bộ chỉnh = `tune/`". Giờ "bộ chỉnh" lại là bộ giữ kín cũ, và `tune/` vẫn đứng riêng. Hai thứ cùng tên. Tên "tune-2" chỉ xuất hiện trong ngoặc. | Dùng tên cố định: `tune/` (Gói 3) và `tune-2/` (giữ kín cũ). Bỏ "bộ chỉnh" khi muốn nói riêng một bộ. |
| Major | §4 G4-DIAG | "lớp gây sai (model / hậu kiểm BE / nhãn)" | Một mẫu sai do nhiều nguyên nhân (model sai và hậu kiểm làm xấu thêm) thì phân lớp thế nào? Có lớp thứ tư (không rõ)? Tiêu chí kết luận "nhãn sai" cũng chưa có. | Cho phép nhiều lớp hoặc nêu ưu tiên. Nêu tiêu chí khi nghi nhãn sai và ai quyết. |
| Major | §5 so với §9 "Thứ tự" | "công bố chỉ hash … **trước khi coder nhận việc**; nhãn do reviewer soát trước khi khóa hash"; "G4-A ‖ G4-B ‖ **G4-H** ‖ G4-DIAG" | G4-H (dựng bộ, soát nhãn, khóa hash) phải xong trước khi coder nhận việc, nhưng thứ tự lại cho chạy song song với G4-A, B, DIAG. Mâu thuẫn. | Sửa thứ tự: G4-H trước, hoặc bỏ điều kiện khóa hash trước khi coder bắt đầu. |
| Major | §1 hàng Trần, §9 | "(đã đạt ở Gói 3; giữ, không hồi quy)" | Cổng Trần đo trên bộ mới, nhưng Gói 4 không có task nào cho Trần. Nếu bộ mới làm Trần trượt thì ai sửa, theo SPEC nào? | Thêm dòng task (hoặc "ngoài phạm vi, trượt thì dừng và báo") cho Trần. |
| Nit | Đầu tài liệu | "Phạm vi chat 18: `D21-16`" | `D21-16` không có định nghĩa tại chỗ (khác với `D21-5` được tóm tắt). `QĐ-115ae` cũng chỉ tóm tắt nửa câu. | Thêm tóm tắt một câu hoặc đường dẫn. |
| Nit | §1 cột "Khác" | "cặp chèn lệnh hỏng = 0" | "Hỏng" không được định nghĩa. SPEC nền định nghĩa là A = B và cả hai đúng nhãn. | Dẫn lại định nghĩa. |
| Nit | §2 đoạn đầu | "(cùng xuất hiện ở bản production)" | Production nào? SPEC nền nói app chính chưa deploy sau khi đạt cổng. | Ghi "bản `dev`" hoặc bản cụ thể. |
| Nit | R1, R3 | "sau `fold` + bỏ dấu"; "dòng đã `fold` + `stripMarks`" | `fold(text, separators)` có tham số thứ hai mà G4 không nêu giá trị. Dùng `stripMarks(fold(…))` như SPEC nền cho thống nhất. | Ghi tham số dùng. |
| Nit | §9 | "tệp thật ghi PROGRESS"; "`be-quick-check`"; "`review/…`" | `PROGRESS` và `be-quick-check` không có định nghĩa tại chỗ. `review/` thuộc repo nào cũng không rõ. G4-B không có allowlist tệp (route, `/healthz`, các test khóa version) như SPEC nền §13.11. | Chỉ rõ tệp PROGRESS, lệnh `be-quick-check` và repo của `review/`. Thêm allowlist cho G4-B. |
| Nit | §3 và §4 | "không chép chuỗi của bộ giữ kín" / "bộ chỉnh / giữ kín" | Coder không được đọc giữ kín mới nhưng được đọc giữ kín cũ (nay là `tune-2`). Quy tắc "không chép" áp cho bộ nào? | Ghi: không chép chuỗi từ `tune/` lẫn `tune-2/` vào prompt. |

**Kết luận:** Có 1 Blocker và 15 Major, chưa nên giao coder làm. Bản 0.2 cần sửa G4-DIAG (chạy và lấy đầu ra thô), cổng "lỗi gọi AI", R1–R4 (định nghĩa "dòng", ca kỳ không năm, MUT-8 không thể đỏ), tên "bộ chỉnh" và thứ tự G4-H.
