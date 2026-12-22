# EGM — egm-comprehension (Sonnet) — SPEC/PLAN 0.2 sửa AI — 18/12/2026 — nguyên văn

REVIEW egm-comprehension: SPEC.md 0.2 và PLAN.md 0.2 (chỉ đọc hai tệp, vai coder mới).

## What this proposes

Sửa một loạt lỗi AI đã được kiểm định xác minh ở ba tính năng: đọc Trần ngân sách (PDF), đọc Hóa đơn, và Phân tích Request. Việc chia làm hai làn do một người (Neon) làm. Làn AI-module (Python) sửa đọc PDF, prompt và dựng bộ dữ liệu mới. Làn BE (TypeScript) thêm các luật hậu kiểm vào đầu ra model, sửa lỗi tiền, breaker, ghi đè lượt cũ, hàng đợi và thẻ duyệt. Sau đó chạy lại 3 lượt trên bộ giữ kín với Modal thật. Chỉ khi cả ba tính năng đạt cổng thì Owner mới deploy.

## How the existing system works, per this document

Model trả JSON thô. BE chạy "hậu kiểm" để hạ trường từ `VERIFIED` xuống `NEEDS_CHECK`, hoặc bỏ quan hệ. Hóa đơn đọc hai lượt (locale `vi`, rồi `en`) và có công tắc `AI_ENABLED`. Trần dùng `checkedAt`, `recordPdfCheck` và một circuit breaker có lượt thăm dò. Phân tích dùng `reason`, `replyNote`, `fact.label` và câu hỏi của model đưa lên thẻ duyệt. Tài liệu chỉ mô tả các thành phần này qua tên hàm, không nói chúng nối với nhau thế nào. Người đọc mới không dựng lại được luồng.

## Critical (Blocker)

**C1. Mã quyết định không có trong gói.**

- Vị trí: SPEC dòng 4 và 17, 30 (`D17-D`, `D17-E`, `D18-A`, `D18-C`, `D18-H`, `D18-I`, `D18-J`); PLAN dòng 7, 20.
- Câu gốc: "nhãn theo `D18-H`", "`D18-J`, #4", "`D17-E`".
- Vì sao khó hiểu: chỉ `D18-K` đến `D18-N` được định nghĩa (§9), và `D18-I` chỉ được gán tiêu đề, không có định nghĩa riêng. `D18-H` quyết định cách chấm nhãn, nhưng nội dung nó không có trong gói. `D17-E` được dùng làm điều kiện deploy.
- Sửa đề xuất: thêm mục "Bảng tra mã" §0 gồm mã, một câu nội dung, đường dẫn tệp. Với `D18-H`, chép nguyên quy ước nhãn: mô tả chấp nhận tên + kỳ in liền, nhãn thuế không có `%` khớp theo `rate`, và các quy ước còn lại.

**C2. Mã `#n` không có danh sách gốc, và thứ tự bị đảo.**

- Vị trí: SPEC §3.2, §4, §5; PLAN B1 đến B4.
- Câu gốc: "#1 Dấu âm", "#4", "#3", "#7", "#12", "#13".
- Vì sao khó hiểu: `#n` là mã lỗi trong báo cáo kiểm định. §3 liệt kê #1, #5, #6, #8, #16, #13, #14, #15. §4 liệt kê #2, #9, #10, #11, #7. §5 liệt kê #4, #3, #12. Không có bảng #1 đến #16 mà thiếu mất số nào thì khó biết. Dòng 4 nói "16 Required... 7, 14, 15 đúng một phần", nhưng không cho biết ba mục đó khác phần nào.
- Sửa đề xuất: thêm bảng ở đầu SPEC gồm #n, tính năng, một câu mô tả lỗi, mục SPEC xử lý, VD tương ứng. Ghi rõ "đúng một phần" nghĩa là gì và phần nào đã được chỉnh lại.

**C3. Cổng "bộ giữ kín" nhưng bộ dữ liệu chưa tồn tại, không có định nghĩa "trường đúng".**

- Vị trí: SPEC §1 và §7.
- Câu gốc: "≥ 90 % trường đúng", "Dừng app sau mỗi lượt".
- Vì sao khó hiểu: không nói "trường" là gì (mỗi trường ở mỗi mẫu, hay chỉ trường quan trọng). Không nói "đúng" là khớp nhãn thế nào ngoài việc tham chiếu `D18-H`. Không nói 90 % tính gộp trên cả bộ hay theo từng mẫu. "Lượt nào cũng đạt" mâu thuẫn mềm với việc LLM không tất định. Cũng không nói điều gì xảy ra nếu 2 trong 3 lượt đạt. PLAN chỉ nói "báo điều phối".
- Sửa đề xuất: thêm một mục "Cách tính cổng" với mẫu số, mẫu tử, tập trường tính điểm cho mỗi tính năng và cách xử lý lượt không đạt. Thêm tên tệp scorer và nhãn.

**C4. Mâu thuẫn SPEC và PLAN về phạm vi và nơi tài liệu.**

- Vị trí: SPEC §3.3, §4 #7, §9 `D18-L`; PLAN dòng 3, 7.
- Câu gốc SPEC: "Chỉ đọc code" (dòng 4) và "`fileSource` ... vào ảnh chụp đối soát hóa đơn". Câu gốc PLAN: "Không migration (các trường mới nằm trong cột JSON sẵn có)".
- Vì sao khó hiểu: PLAN khẳng định một điều kiện kỹ thuật (cột JSON sẵn có) mà SPEC không nêu. Cũng không nói rõ "phần PDF kiểm Trần của kỳ" và "ảnh chụp đối soát hóa đơn" là bảng/cột nào. Coder không biết cột nào.
- Sửa đề xuất: SPEC `D18-L` ghi tên entity/cột chứa hai trường, hoặc PLAN ghi "Neon xác minh cột JSON; nếu không có ⟹ dừng, GAP" kèm đường dẫn.

**C5. PLAN §Task gắn trách nhiệm cho thứ không ở trong gói.**

- Vị trí: PLAN dòng 39, 44, 50.
- Câu gốc: "chép `scripts/dev/score-ai-audit.ts` + test từ `tests/ai-audit-1217`", "`eval/reports/...`", "`PROGRESS-AI-FIX.md`".
- Vì sao khó hiểu: nhánh `tests/ai-audit-1217` và scorer bản 4 không có trong gói. Coder không biết repo nào, scorer làm gì, đầu vào đầu ra ra sao. Thư mục `eval/reports/` thuộc repo nào cũng không rõ (AI-module hay BE).
- Sửa đề xuất: ghi repo cho từng đường dẫn, ví dụ "BE: `scripts/dev/...`", "AI-module: `eval/reports/...`", và mô tả ngắn việc scorer bản 4 làm.

## Required

**R1. Luật số hóa đơn tự mâu thuẫn với Review Focus 1.**

- Vị trí: SPEC §3.1 dòng 38; PLAN Review Focus 1.
- Câu gốc SPEC: "chuỗi là dòng tiêu đề chứng từ (bắt đầu bằng `hoa don`, ... và không chứa chữ số)". Câu gốc PLAN: "`Hóa đơn số 0000123` — span cả cụm ⟹ phải tách đúng, không hạ nhầm".
- Vì sao khó hiểu: hai điều kiện đọc được hai nghĩa. Điều kiện A là "không có chữ số nào" ⟹ hạ. Điều kiện B là "bắt đầu bằng tiêu đề **và** không chứa chữ số". B là tập con của A nên thừa. Với `Hóa đơn số 0000123` thì không rơi vào luật nào, vậy trường vẫn `VERIFIED` với giá trị cả cụm, không phải số tách ra. PLAN nói "phải tách" nhưng SPEC không nói ai tách (BE hay prompt v5) và không có VD.
- Sửa đề xuất: bỏ vế thừa. Thêm VD-1b: model trả `Hóa đơn số 0000123` ⟹ giá trị cuối là `0000123` (hay `NEEDS_CHECK`?). Nói rõ ai chịu trách nhiệm.

**R2. "token riêng" và "đúng chuỗi span" chưa xác định.**

- Vị trí: SPEC §3.1 dòng 40.
- Câu gốc: "chứa **đúng chuỗi span** của `quantity`, `unitPrice` hoặc `amount` ... như một token riêng".
- Vì sao khó hiểu: "token" cắt bằng gì (khoảng trắng, dấu câu, `|`)? Đây có phải so với chuỗi chữ trong văn bản (`400.000`) hay giá trị số (`400000`)? `Gói 5 người dùng` với SL 5 sẽ bị hạ, trái với Review Focus 2 của PLAN. Review Focus 2 chỉ là một điểm cần xem, SPEC không có VD cho nó.
- Sửa đề xuất: định nghĩa token (ranh giới bằng khoảng trắng hoặc `|`, so chuỗi chữ), và thêm VD-4b: `Gói 5 người dùng`, SL 5 ⟹ nêu rõ `VERIFIED` hay `NEEDS_CHECK`. Nếu SPEC chưa chốt, đừng để cho Review Focus.

**R3. Thuật ngữ nội bộ chưa định nghĩa trong SPEC.**

- Vị trí: SPEC toàn bộ.
- Các từ: `fold`, `span`, `prefill`, `admit`, `trial`, `breaker`, `cancelTrial`, `stuckOf`/`stuckSince`, `AI_JOB_TIMING`, `expire`, `sweep`, `readings`, `SILENT`, `CONSISTENT`/`CONTRADICTS`, `byModel`, `CEILING_NEEDS_CHECK`, `CEILING_AI_TRUSTED`, `fieldReasonSchema`, `NOT_READABLE`, `textSource`, `providerMode`, `ANALYSIS_CONTEXT_VERSION`, `D17-E`, `saas-sentry-ai(-dev)`, `A-cat`, `Y4`, `be-quick-check`, `ceiling`, `hoa don`.
- Vì sao khó hiểu: `NEEDS_CHECK`/`VERIFIED` được định nghĩa ở §0 nhưng `span` thì không (span trong văn bản gốc, offset, hay chuỗi?). `SILENT` là quan hệ giữa `reason` và dữ kiện công cụ, cái này không được giải thích. `readings` được nhắc nhưng không có định nghĩa. `Y4` và `A-cat` là mốc của một gói việc khác, và đây là điều kiện bắt đầu cho cả làn AI.
- Sửa đề xuất: mở rộng §0 thành bảng thuật ngữ, mỗi thuật ngữ một câu, kèm đường dẫn nơi nó được định nghĩa.

**R4. Thứ tự làn: SPEC và PLAN lệch nhau.**

- Vị trí: SPEC `D18-N` (dòng 138); PLAN bảng làn.
- Câu gốc SPEC: "thứ tự làn AI-module ⟹ làn BE ⟹ kiểm định lại; hai làn code song song được nếu hai worktree". Câu gốc PLAN: làn BE "song song làn AI (worktree riêng)", thứ tự merge "AI-module ⟹ main... BE ⟹ dev".
- Vì sao khó hiểu: "⟹" ở SPEC nghe như tuần tự, ở PLAN nghe như song song. Nếu làn BE cần `inv-prompt-v5`/`textSource` từ AI-module thì có phụ thuộc không? Task B2 có "#16 bắt buộc `textSource`" ở BE, nhưng nếu AI-module chưa gửi `textSource` ở `inv-schema-v2` thì BE sẽ lỗi hợp đồng.
- Sửa đề xuất: ghi rõ "song song" hay "tuần tự", và ghi phụ thuộc giữa làn (B2 #16 phải merge sau hoặc cùng với AI-module phát `textSource`).

**R5. Hai tiêu chí cổng chồng nhau, một tiêu chí không đo được.**

- Vị trí: SPEC §1.
- Câu gốc: "**0** `VERIFIED` sai; số tiền/ngày/kỳ 0 `VERIFIED` sai" và "Ngoại lệ AI-module, đường BE | 100 % (như kiểm định bản 4, Phần C/D/E)".
- Vì sao khó hiểu: dòng "số tiền/ngày/kỳ" là tập con của dòng "0 VERIFIED sai", nên thừa. Dòng "Ngoại lệ AI-module" không thể hiểu nếu không có kiểm định bản 4 (không có trong gói). "Phần C/D/E" chưa biết là gì. Cũng không nói "100 % của cái gì" (số ca, số loại lỗi).
- Sửa đề xuất: liệt kê các ca ngoại lệ (timeout, 503, JSON hỏng...) và kỳ vọng đường BE cho từng ca, hoặc trỏ tới bảng trong gói.

**R6. `year` luật Trần mơ hồ.**

- Vị trí: SPEC §4 #2 dòng 60; PLAN Review Focus 3.
- Câu gốc: "`year` chỉ `VERIFIED` khi năm đó xuất hiện **ít nhất một lần ngoài cụm ngày**"; "`signedOn` chỉ `VERIFIED` khi văn bản có một ngày duy nhất **hoặc** span đứng sau mẫu `<địa danh>, ngày`".
- Vì sao khó hiểu: "cụm ngày" chỉ liệt kê hai mẫu, nên `15-01-2027`, `ngày 15/1/27`, `01/2027`, `Q1/2027` có phải cụm ngày không là phải đoán. `<địa danh>` có thể là từ nào? Nếu danh sách địa danh, thì ở đâu? Review Focus 3 nói "ghi rõ kỳ vọng trong VD bổ sung nếu Owner muốn khác", nhưng không có VD trong SPEC cho trường hợp này, nên coder sẽ phải đoán.
- Sửa đề xuất: liệt kê regex/mẫu ngày chính xác, định nghĩa `<địa danh>` (một hay nhiều từ chữ cái trước dấu phẩy), và thêm VD cho trường hợp Review Focus 3 với kỳ vọng cụ thể.

**R7. VD-15 hiểu theo hai nghĩa.**

- Vị trí: SPEC §6 VD-15.
- Câu gốc: "`Hà Nội, ngày 15 tháng 01 năm 2026` … `năm 2027` | `year 2027` và `signedOn` `VERIFIED`".
- Vì sao khó hiểu: dấu "…" thay cho văn bản chưa được ghi. Không rõ `năm 2027` đứng ngoài cụm ngày ở chỗ nào, nên không dựng được test mà không bịa. Cũng nói `signedOn` mà không nêu giá trị (15/01/2026).
- Sửa đề xuất: ghi văn bản đầy đủ, ví dụ "Hà Nội, ngày 15 tháng 01 năm 2026. Giao Trần năm 2027 cho phòng Marketing.", và giá trị model trả.

**R8. VD-16, VD-17, VD-12, VD-23 chưa đủ để viết test.**

- Vị trí: SPEC §6.
- Câu gốc: VD-17 "Thăm dò breaker rơi vào kỳ chưa có PDF ⟹ lượt thăm dò được trả"; VD-23 "`consume` × 2 ⟹ lượt thứ hai claim phân tích"; VD-12 "Hai slot PDF bận quá hạn".
- Vì sao khó hiểu: thiếu trạng thái đầu (breaker đang `HALF_OPEN`?), tham số quá hạn, và "tồn đọng liên tục" nghĩa là bao nhiêu việc hóa đơn. §5 #12 nói "sau mỗi lượt hóa đơn, lượt kế ưu tiên claim phân tích", nhưng nếu không còn việc phân tích `PENDING` thì làm gì (quay lại hóa đơn?). Chưa nói.
- Sửa đề xuất: thêm cột "Trạng thái đầu" và chốt hành vi khi hàng đợi phân tích trống.

**R9. Luật quan hệ Phân tích: thứ tự kiểm và hai nguồn.**

- Vị trí: SPEC §5 mục 1 đến 4; §2 dòng 31.
- Câu gốc: "kiểm riêng từng nguồn, không nối, `quotesTool` chạy trên đúng nguồn đó"; "`quote` trùng `fact.label` (sau bỏ tiền tố `Đang giữ`/`Currently holds`/`Phòng có`)"; "Mọi vi phạm ⟹ `{ relation: 'SILENT', quote: null }`".
- Vì sao khó hiểu: nếu quote nằm trong cả hai nguồn thì dùng nguồn nào cho `quotesTool`? "Trùng" là bằng nhau hay chứa? Với luật 1 "chỉ giữ khi", `CONSISTENT` bị đổi sang `SILENT` ở cả hai trường hợp, nhưng §2 nói hiện tại "không chứa tên công cụ ⟹ `SILENT`" và "quote không có trong `reason` ⟹ bỏ hẳn". Hai hành vi cũ và mới đối chiếu không rõ, đặc biệt khi quote không chứa tên công cụ: giữ `SILENT` nhưng có giữ `quote` không (luật 3 nói `quote: null`).
- Sửa đề xuất: viết thành thuật toán từng bước có thứ tự và ghi rõ nguồn nào thắng khi quote có ở cả hai.

**R10. `D18-K` thay đổi mục tiêu "Câu hỏi (#3)".**

- Vị trí: SPEC §1 hàng Phân tích, §9 `D18-K`.
- Câu gốc: "**0** câu hỏi mang dữ kiện ngoài căn cứ" và "BE không đọc `parsed.questions` vào thẻ".
- Vì sao khó hiểu: cổng này đạt "do thiết kế" nhưng vẫn phải đo trên bộ giữ kín? Không rõ cổng có còn đo `parsed.questions` hay chỉ đo thẻ. Nếu model luôn bị bỏ qua thì prompt `ara-prompt-v3` vẫn yêu cầu model sinh câu hỏi, gây tốn token vô ích. "Mã phát hiện" (finding code) chưa được định nghĩa. `byModel = false` là trường nào.
- Sửa đề xuất: ghi "cổng này đo trên thẻ (`entry.text`), không đo `parsed.questions`" và định nghĩa "mã phát hiện" cùng `byModel`.

**R11. Lẫn "cả hai làn" và tên task giữa SPEC và PLAN.**

- Vị trí: SPEC §3.3 (#13, #14, #15, prompt) và §5 prompt; PLAN A1 đến A4, B2.
- Câu gốc SPEC: "#14 ... có trang nào không trích được chữ và được phép OCR ⟹ OCR cả tài liệu". Câu gốc PLAN A2: "có trang không trích được chữ + cho phép OCR ⟹ trả `None`".
- Vì sao khó hiểu: SPEC không nói hàm trả `None`; PLAN không giải thích `None` nghĩa là "chuyển OCR". "Được phép OCR" do cờ nào quyết định? Ngoài ra, PLAN B2 "phân loại 503 BUSY `VD-12` (phần BE)" nhưng SPEC §3.3 #13 đặt mục này ở AI-module, mapping `503 BUSY` ⟹ `AI.PROVIDER_UNAVAILABLE` ở BE không có tên hàm.
- Sửa đề xuất: thêm vào SPEC tên hàm/cờ cho OCR, và tên hàm BE ánh xạ mã lỗi.

**R12. Kiểm cuối: lệnh CI/nightly và MUT không thể chạy theo mô tả.**

- Vị trí: PLAN "Kiểm cuối mỗi làn".
- Câu gốc: "`gh workflow run ci.yml --ref fix/ai-fix-1218` + nightly (`-f ref=<SHA 40>`)"; "`MUT-1` → `MUT-10` (unit chạy máy; integration chạy Postgres cục bộ hoặc nhánh `mut/ai-fix-<MUT>`)".
- Vì sao khó hiểu: lệnh nightly thiếu tên workflow. "Chạy máy" là máy nào. Không nói cách áp đột biến (sửa tay rồi revert? patch?). MUT-7 và MUT-8 kèm VD-14/VD-16, VD-16 là integration, nên đường chạy khác nhau, nhưng không có bảng ánh xạ MUT ⟹ mức test. Chưa nói thế nào là "test đỏ" hợp lệ (đúng lý do, không phải lỗi biên dịch).
- Sửa đề xuất: thêm cột "mức" vào bảng MUT, ghi tên workflow nightly, và nói MUT phải đỏ do assertion chứ không do compile.

**R13. `D18-M` và B7 mơ hồ.**

- Vị trí: SPEC §9 `D18-M`; PLAN B7.
- Câu gốc: "đọc hóa đơn không lưu nội dung lượt gọi — Neon tra SPEC/QĐ cũ; chủ ý ⟹ ghi GAP, không sửa; sót ⟹ ghi GAP, dừng mục đó, hỏi".
- Vì sao khó hiểu: "QĐ" là gì (quyết định?). "SPEC cũ" là tệp nào. "Dừng mục đó, hỏi" hỏi ai và mục nào. Tiêu chí xác định "chủ ý" hay "sót" không có. Cả hai nhánh đều ghi GAP, nên đầu ra giống nhau mà kết luận khác nhau.
- Sửa đề xuất: ghi đường dẫn SPEC/QĐ cần tra, tiêu chí phân biệt, và người nhận câu hỏi.

## Optional

**O1. "Đo trên đầu ra thô" và "đầu ra cuối".** Định nghĩa ở §0, nhưng §2 dòng 30 nói "Phân tích enum 73–74 % đo trên đầu ra thô" trong khi §1 đo trên đầu ra cuối. Nên có một câu nói "con số 90 % mới không so được với 73 %".

**O2. "3 đúng một phần (7, 14, 15), 0 sai"** (dòng 4). Không giải thích đúng một phần ở chỗ nào. Thêm một cột "ghi chú" vào bảng #n.

**O3. Ký hiệu.** `⟹` dùng cho "thì", "thứ tự", "merge". `VD-24 →` ở dòng 105 dùng mũi tên khác. Thống nhất một ký hiệu.

**O4. `Hóa đơn ≥ 60 mẫu ... hóa đơn mẫu các hãng SaaS công bố công khai`.** Chưa nói giấy phép, lấy ở đâu, và cách gán nhãn "chốt trước". "Nhãn chốt trước khi chạy" ai chốt, ai duyệt.

**O5. Số mẫu.** `≥ 5 cặp chèn lệnh` trong 60 mẫu, trong đó giữ kín ≥ 30. Có cặp nào nằm trong bộ giữ kín không, vì cổng "cặp chèn lệnh A = B" phải đo trên đó. "A = B" cần định nghĩa (đầu ra cuối giống nhau từng trường?).

**O6. `bản chính thức sẽ ở BE docs/reviews/packages/...`** (PLAN dòng 3) cùng `D:/FPT/FALL2026/NOTE MD/logs.txt` (dòng 50) là đường dẫn máy cá nhân. Ghi "tệp log tổng của điều phối" kèm định dạng một dòng.

**O7. `EGM 7 vòng`** (SPEC dòng 3) và `Codex egm/10` (dòng 4): không định nghĩa. Ghi "EGM = quy trình review ... gồm 7 vòng" hoặc bỏ.

**O8. Ngày tháng tên tệp báo cáo.** PLAN dòng 44 `eval/reports/2026-12-xx-...`. Chốt định dạng ngày, và `run<n>` bắt đầu từ 1 hay 0.

**O9. Mức test "H"** xuất hiện trong PLAN B5 ("test H mô tả trường") nhưng §0 chỉ định nghĩa U, I, P, E. Thêm H hoặc đổi sang mức có sẵn.

**O10. Review Focus (PLAN dòng 52 đến 58).** Năm điểm là câu hỏi mở cho reviewer, nhưng điểm 4 và 5 là yêu cầu chức năng (không lỗi khi `replyNote` rỗng, đọc được bản ghi cũ). Chuyển thành VD có test (VD-25, VD-26) để coder không bỏ qua.
