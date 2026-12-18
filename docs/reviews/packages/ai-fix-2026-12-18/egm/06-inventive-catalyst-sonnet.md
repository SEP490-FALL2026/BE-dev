# EGM — egm-inventive-catalyst (Sonnet) — SPEC/PLAN 0.2 sửa AI — 18/12/2026 — nguyên văn

# Review Inventive Catalyst — SPEC 0.2 / PLAN 0.2 (gói sửa AI 18/12/2026)

Tôi chỉ đọc `SPEC.md` và `PLAN.md`. Tôi chưa đối chiếu với code ở `origin/dev` hay `origin/main`. Chỗ nào nói về hành vi code là suy ra từ lời văn của SPEC.

## CRITICAL

### C1. Cổng "0 VERIFIED sai" và "≥ 90 % đúng" chống nhau nhưng không có cổng thứ ba cân lại, nên cổng có thể bị lách

- **Vấn đề:** §1 yêu cầu 0 `VERIFIED` sai. Hậu kiểm BE chỉ có thể làm đạt điều đó bằng cách hạ thêm sang `NEEDS_CHECK`. SPEC không nói một trường bị hạ nhầm tính là đúng hay sai trong "≥ 90 % trường đúng".
  - Nếu hạ nhầm tính là sai, mỗi luật chặt thêm làm tụt điểm. Khi đó §3.1 và §4 chống lại chính cổng chấm.
  - Nếu hạ nhầm tính là đúng, hạ hết mọi trường sang `NEEDS_CHECK` vẫn đạt cả hai cổng. Sản phẩm mất giá trị mà cổng vẫn xanh.
  - Điều tương tự xảy ra ở Phân tích. Quan hệ vi phạm bị đưa về `SILENT`, và `SILENT` gần như luôn "an toàn".
- **Mâu thuẫn:** an toàn (không `VERIFIED` sai) và hữu ích (tỉ lệ `VERIFIED` đúng được giữ). Chặt thêm luật là cách giải duy nhất đang có.
- **Cách giải:** tách chấm thành hai trục độc lập thay vì đánh đổi.
  - Trục 1, độ đúng giá trị, không phụ thuộc trạng thái. Trục 2, độ chính xác của `VERIFIED`: số `VERIFIED` sai = 0.
  - Thêm cổng thứ ba là độ phủ `VERIFIED`: trong các trường đúng, tỉ lệ còn `VERIFIED` ≥ ngưỡng (ví dụ 80 % cho trường tiền). Đo riêng "hạ nhầm" bằng `đúng ∧ NEEDS_CHECK`, báo cáo từng luật hạ.
  - Mỗi luật hậu kiểm mới phải ghi số ca hợp lệ nó hạ trên bộ chỉnh. Luật nào hạ hơn X % ca đúng thì không được merge.
  - Với Phân tích, chấm theo từng lớp (recall `CONTRADICTS`, recall `CONSISTENT`, macro-F1). Khi đó "enum ≥ 90 %" không đạt được bằng cách đẩy hết về `SILENT` ở tập lệch lớp.
- **Chi phí:** scorer (B6) phải ghi ba trục, SPEC phải chọn ngưỡng độ phủ (Owner chốt), báo cáo dài hơn. Hạ tầng đo gần như có sẵn vì scorer đã chấm từng trường.

### C2. Bộ giữ kín không giữ được kín, và 3 lượt trên bộ nhỏ không có ý nghĩa thống kê

- **Vấn đề:**
  - (a) PLAN nói lượt dưới cổng thì "ghi lỗi, quay lại bộ chỉnh". Neon đã đọc lỗi của `holdout/` nên bộ đó hết kín sau lần chạy đầu. Lần sau đạt cổng là chưa chắc do khái quát hóa.
  - (b) Cùng một người (Neon) sinh dữ liệu A5, gán nhãn, chỉnh prompt và chấm. Dữ liệu "sinh" cùng họ mô hình thì giống phong cách với đầu ra model.
  - (c) §7 và D18-H cho phép sửa nhãn và quy ước chấm sau khi thấy kết quả. Cổng bị dời cùng lúc với phép đo.
  - (d) Trần chỉ có 20 mẫu giữ kín, khoảng 6 trường mỗi mẫu, nên 0 sai trên khoảng 120 trường vẫn cho cận trên 95 % khoảng 2,5 %. "Lượt nào cũng đạt" trên model ngẫu nhiên thì cũng không rõ có đo ba lần cùng một biến hay không.
  - (e) Ví dụ trong `inv-prompt-v5` và `ara-prompt-v3` có thể bị lấy từ chính các mẫu đã thấy.
- **Mâu thuẫn:** chỉnh prompt cho đúng ở dữ liệu thật (cần nhìn lỗi) với đo khái quát hóa (cần không nhìn). Cách thỏa hiệp là "tách hai bộ nhưng cùng người xem cả hai".
- **Cách giải:**
  - Đóng băng trước khi chạy: scorer, quy ước nhãn và mật mã băm của `holdout/` vào `MANIFEST.sha256`, commit trước khi chỉnh prompt. Khi lượt giữ kín thất bại, chỉ báo ra ngoài lớp lỗi (tên luật, loại trường), không báo mẫu.
  - Bộ giữ kín dùng một lần. Fail thì phát hành bộ giữ kín mới (v2) từ họ mẫu/seed khác, rồi bộ cũ được chuyển thành bộ chỉnh.
  - Ví dụ trong prompt phải tổng hợp riêng, kèm kiểm trùng n-gram với cả hai bộ.
  - Đặt `temperature = 0` (hoặc seed cố định) cho eval, để ba lượt đo độ ổn định hạ tầng chứ không đo may rủi. Mức cổng dùng cận dưới Wilson 95 % cho "đúng" và cận trên cho `VERIFIED` sai.
  - Mở rộng bộ giữ kín bằng biến thể tự động (đổi số, đổi tên, đổi layout PDF) trên cùng họ mẫu để đủ cỡ mẫu.
  - Tách người: ít nhất nhãn bộ giữ kín do người khác Neon (hoặc Owner duyệt mẫu ngẫu nhiên) xác nhận.
- **Chi phí:** thêm công sinh dữ liệu, thêm bước duyệt của Owner, và cổng chặt hơn có thể cần nhiều vòng hơn.

### C3. Cổng "0 CONSISTENT/CONTRADICTS sai" chỉ được kiểm bằng test, vì hậu kiểm chỉ kiểm nguồn gốc quote, không kiểm quan hệ có đúng không

- **Vấn đề:** luật mới §5 đảm bảo quote có nguyên văn trong `reason`/`replyNote` và không trùng `fact.label`. Quote đúng nguyên văn vẫn có thể gắn nhầm quan hệ, ví dụ "Tôi không cần Figma" gắn `CONTRADICTS`. Nhãn đầu ra có thể sai trong khi quote hợp lệ.
  - Cổng "0 sai" khi đó dựa vào may mắn trên 30 mẫu.
  - Việc mở nguồn quote sang `replyNote` làm tăng bề mặt chèn lệnh. `replyNote` là văn bản người dùng tự do, cặp chèn lệnh chỉ ≥ 5 cặp.
  - Luật "quote trùng `fact.label`" so bằng đúng chuỗi, nên model chép label kèm một từ thừa là qua mặt.
- **Mâu thuẫn:** không có quan hệ sai (an toàn) và vẫn còn quan hệ hữu ích (không đẩy hết về `SILENT`).
- **Cách giải:** đưa tính đúng quan hệ vào hậu kiểm xác định.
  - `CONTRADICTS` chỉ giữ khi cửa sổ quanh quote (±N token, sau `fold`) có dấu hiệu phủ định hay "chưa có/chưa được cấp/don't have/need to buy" **và** dữ kiện tương ứng nói công cụ đang giữ. `CONSISTENT` chỉ giữ khi không có dấu hiệu phủ định ở đó và dữ kiện tương ứng khớp.
  - Mọi trường hợp còn lại về `SILENT`, nhưng ghi lý do (`unsupported_polarity`) để C1 đo được chúng.
  - Thay luật "bằng `fact.label`" bằng: quote không được là chuỗi con, và cũng không được có chuỗi con dài hơn K ký tự trùng bất kỳ đoạn nào của văn bản dữ kiện đã đưa vào prompt (chép lại từ prompt).
  - Test chèn lệnh nên là fuzz sinh bởi mẫu (≥ 50 biến thể) cho phần xác định, ngoài ≥ 5 cặp chạy Modal.
- **Chi phí:** thêm bộ từ vựng phủ định vi/en/không dấu cần bảo trì. Recall quan hệ giảm (thành `SILENT`), nên phải đo ở C1. Phải dùng `fold` để xử lý tiếng Việt không dấu.

## REQUIRED

### R1. Số hóa đơn: luật "không có chữ số" vừa thiếu vừa hạ nhầm

- **Vấn đề:** `Hóa đơn số 0000123` (span cả cụm, PLAN Review Focus 1) có chữ số nên không bị hạ, nhưng giá trị sai vì kèm nhãn. Ngược lại `Mẫu số 01GTKT0/001` hay `Ký hiệu 1C26TAA` có chữ số nên vẫn `VERIFIED` dù không phải số hóa đơn. Luật hiện tại nhắm kiểu lỗi đã thấy (tiêu đề), không nhắm họ lỗi (nhận nhầm nhãn).
- **Mâu thuẫn:** chặt (hạ mọi thứ nghi ngờ) với không hạ nhầm số hợp lệ.
- **Cách giải:** neo theo nhãn thay vì theo chữ số. Từ span, bóc nhãn đứng trước (`Số`, `No.`, `Invoice No`, `Số hóa đơn`), rồi so phần còn lại với giá trị model trả.
  - Giá trị chỉ `VERIFIED` khi phần còn lại khớp giá trị và nhãn đứng trước không thuộc danh sách loại (`Mẫu số`, `Ký hiệu`, `Mã tra cứu`, `Serial`).
  - Nếu span có nhãn kèm số thì bóc nhãn, không hạ. VD-1/2 giữ nguyên, thêm VD cho `Hóa đơn số 0000123` và `Mẫu số`.
- **Chi phí:** danh sách nhãn loại cần bảo trì, regex nhãn phụ thuộc layout. Nhãn lạ thì rơi về `NEEDS_CHECK`, là hướng an toàn.

### R2. Mô tả dòng: luật "token riêng" hạ nhầm `Gói 5 người dùng` với SL 5

- **Vấn đề:** SPEC nói hạ khi mô tả chứa đúng chuỗi span của `quantity`/`unitPrice`/`amount` "như một token riêng". `Gói 5 người dùng` với SL 5 chứa token `5`, nên bị hạ dù mô tả đúng. PLAN Review Focus 2 đã thấy lỗ hổng này, nhưng SPEC chưa có luật đóng nó.
- **Mâu thuẫn:** chặt chống gộp cột với không hạ nhầm tên hàng có số.
- **Cách giải:** dùng vị trí thay vì token. Spans đã có offset trong văn bản. Hạ chỉ khi span của `quantity`/`unitPrice`/`amount` nằm bên trong khoảng offset của span `description` **và** số đó là một cột (đứng sau ký tự phân cột hay khoảng trắng ≥ 2 liền kề các số khác). Nếu số trong tên không trùng offset với span số lượng thì giữ `VERIFIED`. Luật `|`/tab giữ nguyên.
- **Chi phí:** cần offset span chính xác, tức phụ thuộc cách BE tìm span. Phải thêm VD cho `Gói 5 người dùng`. Nếu không có offset thì dùng heuristic kém chính xác hơn.

### R3. Trần #2: `year`/`signedOn` còn kẽ hở theo ngữ cảnh, không theo vị trí

- **Vấn đề:**
  - (a) Luật "năm xuất hiện ít nhất một lần ngoài cụm ngày" vẫn `VERIFIED` cho `năm 2026` trong câu "so với năm 2026" khi trần của năm 2027.
  - (b) "Một ngày duy nhất" có thể là ngày công văn được dẫn chiếu, không phải ngày ký, và vẫn `VERIFIED`.
  - (c) Ví dụ ngày ký `15/01/2027` giao Trần 2027: năm nằm trong ngày ký, nên `year` bị hạ dù đúng (PLAN Review Focus 3 đã thấy).
- **Mâu thuẫn:** tách "năm ngân sách" khỏi "năm của ngày" là đúng, nhưng chỉ dựa vị trí thì vừa lọt vừa hạ nhầm.
- **Cách giải:** thêm neo ngữ nghĩa cho cả hai trường.
  - `year` `VERIFIED` khi năm đứng sau mẫu `trần|ngân sách|năm tài chính|cho năm|năm ngân sách`, hoặc đứng ngoài cụm ngày. Với ví dụ (c), nếu không có năm ngoài cụm ngày thì ghi vào VD là `NEEDS_CHECK` đúng ý Owner.
  - `signedOn` bắt buộc đứng cạnh mẫu ký (`<địa danh>, ngày`, khối chữ ký, `ký ngày`), và loại ngày đứng sau `căn cứ|theo|công văn|số … ngày`. Ngày duy nhất không còn đường tắt.
- **Chi phí:** lexicon văn bản hành chính Việt Nam, rủi ro hạ nhầm tài liệu lạ. Cần đo ở C1.

### R4. #9 `checkedAt` chỉ chống ghi đè xuôi, chưa chống ghi đè ngược

- **Vấn đề:** VD-16 chỉ test "lượt cũ trả muộn lỗi không đè lượt mới thành công". Còn ca ngược: lượt mới (bắt đầu sau) lỗi `INVALID_JSON` lưu trước, rồi lượt cũ thành công về sau. Quy tắc "bỏ qua khi part lưu có `checkedAt` mới hơn" khiến kết quả thành công cũ bị vứt, vì lỗi đứng trước. Thêm nữa, `checkedAt` dựa đồng hồ nhiều instance có thể lệch.
- **Mâu thuẫn:** "lượt mới nhất thắng" với "không để lỗi đè kết quả tốt".
- **Cách giải:** so sánh theo số thứ tự cấp lúc `admit` (sequence/attempt counter trong cùng JSON hoặc compare-and-set), không theo đồng hồ. Quy tắc: kết quả lỗi **không bao giờ** ghi đè kết quả thành công của cùng `attachmentId` (cùng hash nội dung); chỉ kết quả thành công mới hơn mới thay kết quả thành công cũ. Thêm VD-16b cho ca ngược.
- **Chi phí:** thêm trường vào cột JSON hiện có (không cần migration), và một nhánh `attachmentId` đổi nội dung cần định nghĩa.

### R5. D18-K: câu hỏi mẫu làm "0 câu hỏi bịa" thành hiển nhiên và bỏ mất chức năng hữu ích

- **Vấn đề:** gạt `parsed.questions` đi thì cổng "0 câu hỏi mang dữ kiện ngoài căn cứ" tự động đạt vì không còn câu hỏi do model viết. Lúc đó gate không còn đo gì về chất lượng AI, và câu mẫu theo mã phát hiện không nêu được tên công cụ cụ thể cho người duyệt.
- **Mâu thuẫn:** an toàn (không bịa dữ kiện) với hữu ích (câu hỏi nhắm đúng tình huống).
- **Cách giải:** mẫu có khe điền, khe lấy từ dữ liệu xác định thay vì model. Mỗi mã phát hiện có mẫu câu (vi/en), khe `{tool}`, `{room}` lấy từ `fact` mà quan hệ đã xác nhận (`CONSISTENT`/`CONTRADICTS` sau hậu kiểm). Câu cuối do BE ghép. Giữ `byModel = false` và thêm chỉ số "câu hỏi có tên công cụ cụ thể" cho cổng hữu ích.
- **Chi phí:** thư viện mẫu cần viết và dịch, phải rà ngữ pháp tiếng Việt. Nếu Owner muốn giữ câu của model thì cần bộ kiểm thực thể (D18-K hiện đã chọn theo hướng không cần cái này).

### R6. D18-L: bản ghi cũ `null` chưa nói rõ hành vi khi bật `CEILING_AI_TRUSTED`

- **Vấn đề:** `providerMode`/`fileSource` `null` được "coi như chưa rõ nguồn", nhưng SPEC không nói `null` có làm Trần ra `CEILING_NEEDS_CHECK` hay không. PLAN chỉ yêu cầu "đọc được, không 500". Dữ liệu cũ có thể là mô phỏng. Đây là kẽ hở khi Owner bật `CEILING_AI_TRUSTED`.
- **Mâu thuẫn:** không chặn dữ liệu cũ (hữu ích) với không tin dữ liệu chưa rõ nguồn (an toàn).
- **Cách giải:** fail-closed theo trạng thái. `null` ⟹ coi như `NEEDS_CHECK` cho mọi quyết định tin cậy, nhưng vẫn hiển thị. Thêm VD cho bản ghi `null`. Chạy backfill tùy chọn đánh dấu lại bản ghi cũ khi biết chắc nguồn.
- **Chi phí:** dữ liệu cũ thật cần duyệt lại một lần. Nếu bản ghi cũ nhiều, người dùng thấy cảnh báo nhiều trong thời gian đầu.

### R7. Locale #6: sửa heuristic bằng heuristic khác

- **Vấn đề:** luật "nhóm nghìn kiểu `vi` mà không có kiểu `en` ⟹ `'vi'`" vẫn mơ hồ với `1.234` (có thể 1234 hoặc 1,234 theo `en`). Hóa đơn Việt viết USD kiểu `en` vẫn sai ở văn bản lẫn kiểu.
- **Mâu thuẫn:** đoán locale từ định dạng (không đủ chắc) với phải chọn một trước khi biết số đúng.
- **Cách giải:** chọn locale bằng đối chiếu số học. Parse theo cả hai locale rồi chọn locale mà tổng dòng + thuế = tổng cộng khớp. Chỉ khi cả hai khớp hoặc không locale nào khớp thì dùng heuristic hiện tại. Điều này cũng giải quyết luôn #6 mà không cần kiểm "ít nhất bằng số ô `VERIFIED`".
- **Chi phí:** cần đủ dòng và tổng để đối chiếu. Hóa đơn thiếu tổng thì rơi về heuristic. Khi hai lượt hòa nhau nên giữ lượt một (ổn định), không thay bằng lượt hai.

### R8. Dấu âm #1: "ngay sau `-`" hạ nhầm gạch nối và ngoặc ghi chú

- **Vấn đề:** `-` làm dấu phân cách (`Tổng - 100.000`), ngày `01-12-2026`, ngoặc `(đã gồm VAT)` có thể bị coi là số âm kiểu kế toán.
- **Mâu thuẫn:** bắt đúng số âm thật (an toàn) với không hạ mọi ô có `-` liền kề.
- **Cách giải:** dấu `-` chỉ tính là dấu âm khi dính liền chữ số (không khoảng trắng), đứng đầu token và sau khoảng trắng hoặc `:`. Ngoặc chỉ tính khi bao đúng một số tiền, không có chữ khác. Dùng đối chiếu tổng như tiebreaker: nếu tổng khớp khi coi số dương thì không hạ.
- **Chi phí:** thêm quy tắc và test (VD-5b cho gạch phân cách).

## OPTIONAL

### O1. #14 PDF lai: OCR cả tài liệu làm mất độ tin của phần chữ thật

- **Vấn đề:** có một trang scan thì cả tài liệu bị `textSource = OCR`, BE hạ mọi trường thành `NEEDS_CHECK`, kể cả trang có chữ chính xác.
- **Cách giải:** gắn nguồn theo trang và chỉ hạ trường có span nằm trên trang OCR. Nhưng điều này đổi hợp đồng `textSource` (đang cấm ở PLAN Global constraints), nên chỉ nên làm khi Owner cho phép. Phương án không đổi hợp đồng: giữ OCR cả tài liệu và đo tỉ lệ hạ ở C1.
- **Chi phí:** ánh xạ trang ↔ offset, hợp đồng thêm giá trị `MIXED`.

### O2. `AMBIGUOUS` bị dùng làm lý do chung cho nhiều luật khác nhau

- **Vấn đề:** dấu âm, mô tả gộp cột, số hóa đơn, năm đều ra `AMBIGUOUS`. Không phân biệt được luật nào hạ khi điều tra, mà D18-M xác nhận lượt hóa đơn không lưu nội dung.
- **Cách giải:** ghi mã luật nội bộ (không vào `fieldReasonSchema`) vào log hoặc invocation hậu kiểm. Giữ hợp đồng API nguyên vẹn, vẫn đo được C1 theo từng luật.
- **Chi phí:** thêm trường log, cần kiểm không lộ PII.

### O3. #5 Dòng tổng thuế dựa danh sách nhãn đóng

- **Vấn đề:** nhãn tổng lạ (`Cộng thuế`, `Thuế GTGT (tổng)`) không nằm trong danh sách ⟹ giữ dòng tổng ⟹ tổng tiền thuế đếm hai lần.
- **Cách giải:** mở rộng bằng từ khóa sau `fold` (`tong|cong|total|sum`) và thêm điều kiện cấu trúc (dòng đứng cuối khối thuế, không có mức thuế riêng). Giữ điều kiện bằng tổng các dòng còn lại.
- **Chi phí:** rủi ro nhỏ xóa nhầm khi nhãn thật chứa `cộng`. Điều kiện cấu trúc giúp chặn.

## Mâu thuẫn không phải mâu thuẫn thật

Tôi không đưa mục nào sau đây thành đề xuất, vì kiến trúc đã cân bằng:

- #13 (BUSY ⟹ 503) và #8 (đọc lại công tắc) đã tách đúng trạng thái "thử lại" khỏi "không đọc được".
- #10 (`cancelTrial` trong `finally`) giải đúng mâu thuẫn "breaker an toàn" với "không kẹt thăm dò".
- `ANALYSIS_CONTEXT_VERSION` v6 để thẻ cũ tính lại là đủ.

## File liên quan

- `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/SPEC.md`
- `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/PLAN.md`
