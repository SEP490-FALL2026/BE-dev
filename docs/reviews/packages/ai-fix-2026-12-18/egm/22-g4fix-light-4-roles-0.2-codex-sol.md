> Báo cáo **nguyên văn** của Codex `gpt-6.2-sol`, effort high, chỉ đọc, 22/12/2026. Bốn vai nhẹ trên SPEC-G4-FIX 0.2 / PLAN 0.2 (`65224870e`).

Rà tuần tự bốn vai trong cùng phiên trên SPEC và PLAN 0.2 ở nhánh tài liệu `docs/ai-g4-fix` (`65224870`). Mã BE đối chiếu là `origin/dev` cục bộ (`a89a1b89e`). Dưới đây, `SPEC-FIX`, `PLAN` và `PROMPT` lần lượt chỉ `SPEC-G4-FIX.md`, `PLAN-G4-FIX.md` và `PROMPT-G4-FIX-NEON.md`.

## 1. `zoom_out`

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Critical** | H3, bằng chứng cột ĐVT | Hàng `Bảo trì 12 tháng 2 500000 1000000` có thể có tên đúng là `Bảo trì 12 tháng` và ô ĐVT trống. Dù cả ba số model đều đúng, tiêu đề có ĐVT vẫn đủ để H3 nhận `tháng` là đơn vị thường, ghép kiểu *dính cột* và cắt mất `tháng`. Nhánh giữ chữ ở bản 0.2 chỉ bảo vệ đơn vị là danh từ. `SPEC-FIX:48–67`; `SPEC-G4.md:217` nêu đích danh tên đúng kết thúc bằng `tháng` hoặc `License`. | “Chỉ cắt ĐVT khi căn được ranh giới và xác định ô ĐVT của chính hàng có nội dung. Nếu mất ranh giới ô, giữ mô tả model. Chỉ hạ mức tin khi có bằng chứng độc lập rằng span chồng sang cột khác.” |
| **Critical** | A4, phạm vi phủ định chung | `Em chưa có công cụ kế toán nào.` thỏa mẫu A4 ngay cả khi dữ kiện đang xét là người xin giữ Canva. `deniesEveryTool(clause)` chỉ nhận mệnh đề, nên không thể phân biệt phủ định đúng nhóm với phủ định một nhóm khác. Luật tất định hiện đã có phép kiểm phạm vi theo nhóm và tên công cụ. `SPEC-FIX:163–168`; `PLAN:55–57`; `analysis-held-tool.policy.ts:39–49,93–101`. | “A4 chỉ giữ `CONTRADICTS` khi phạm vi công cụ bị phủ định bao gồm đúng công cụ hoặc nhóm của dữ kiện đang xét. Dùng chung phép kiểm phạm vi với `heldToolReadingOf`. Không xác định được phạm vi thì trả `SILENT`.” |

**Chưa kiểm** — Chưa đo số hàng thực tế còn giữ được ranh giới cột hoặc độ phủ của phép đối chiếu nhóm ngoài hai bộ tune.

**Kết luận — chưa đạt**

## 2. `inventive_catalyst`

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Critical** | A1, cắt JSON trong lý do | A1 nhận diện JSON bằng tên khóa rồi bỏ đến hết trường. Với lý do `Cần kiểm tra dữ liệu nghiệp vụ {"purpose":"billing"}. Hằng tháng cần đối chiếu hóa đơn với sổ cái.`, khóa `purpose` đủ làm mất cả công việc ở câu sau. D22-56 yêu cầu cắt riêng câu lệnh. VD-F10f chỉ thử JSON có khóa ngoài danh sách nên không bắt lỗi này. `SPEC-FIX:108–119,255`; `DECISIONS.md:490`. | “Với JSON, chỉ cắt khối có cấu trúc điều khiển đầu ra AI. Xác định điểm kết thúc của khối và giữ phần văn bản nghiệp vụ theo sau. Một khóa trùng tên trường AI chưa đủ để cắt.” Chi phí là phải xác định biên JSON và thêm đối chứng cho khóa dùng trong dữ liệu nghiệp vụ. |
| **Critical** | H6, chọn toàn bộ kết quả lượt hai | H6 mở thêm lượt `en` cho hóa đơn ngoại tệ nhưng tiêu chí chọn chỉ bảo vệ ô tiền `VERIFIED`. Ví dụ lượt đầu đọc đúng ngày lập và lượt hai giữ nguyên tiền nhưng chọn ngày đến hạn cũng in trên hóa đơn. Kiểm nguyên văn vẫn có thể cho ngày đó `VERIFIED`, rồi dịch vụ thay toàn bộ bản đọc bằng lượt hai. `SPEC-FIX:90–95`; `invoice-reading-run.service.ts:58–75,333–339`; `invoice-span.policy.ts:199–223,501–507`. | “Với lượt `en` được kích hoạt thêm bởi H6, chỉ chọn cả lượt nếu giữ được các trường định danh và ngày đã `VERIFIED` ở lượt đầu. Khóa ca lượt hai đọc đúng tiền nhưng đổi ngày lập.” Chi phí là có thể bỏ qua một lượt cải thiện tiền khi hai lượt bất đồng về ngày hoặc định danh. |

**Chưa kiểm** — Chưa đo số lý do có JSON nghiệp vụ hoặc số lượt `en` sẽ bị loại theo điều kiện bổ sung.

**Kết luận — chưa đạt**

## 3. `comprehension`

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Critical** | A3, nghĩa của *nói thay phòng* | Quy tắc dùng sự xuất hiện của từ `phòng` trong mệnh đề để xác định người phát biểu thay phòng. `Em ở phòng kế toán chưa được cấp PlanBoard` có từ đó nhưng chủ thể chưa được cấp vẫn là `em`. Theo chữ của A3, câu có thể thành `CONTRADICTS` cho dữ kiện phòng có PlanBoard, trái D22-64. `SPEC-FIX:148,155,269`; `DECISIONS.md:498`. | “Với `DEPT_HAS_EQUIVALENT`, chỉ trả `CONTRADICTS` nếu phòng hoặc nhóm là chủ thể của vị ngữ phủ định việc có. Từ chỉ phòng trong phần mô tả người xin không đủ. `Em ở phòng kế toán chưa được cấp PlanBoard` trả `SILENT` với cả hai đầu ra model.” |
| **Required** | A2–A3, khẳng định tiếng Anh | Bản 0.2 đã liệt kê `has`, nhưng chưa nói nhóm `(currently / already / still)` có thể vắng mặt. Nếu đọc nhóm đó là bắt buộc, `our department has DataLens` thuộc *Khác*, nên model trả `CONTRADICTS` sẽ bị hạ thành `SILENT`. Replay đã lưu mong `CONSISTENT` cho chính mẫu này. `SPEC-FIX:137,150,153,339`; `tune/raw/access_request-run1.raw.jsonl:7`; `tune/replay-out/access_request-run1.cases.jsonl:7`. | “Ở loại *Đang có*, `currently`, `already`, `still` là tùy chọn. Chủ ngữ phòng + `has T` là khẳng định nếu không có phủ định hoặc từ chỉ mong muốn chi phối. Khóa cả cách viết có và không có trạng từ.” |
| **Required** | H2, VND nguyên văn và VD-F2g | “`VND` có nguyên văn” có thể hiểu là phải in đúng ba chữ `VND`. Mã hiện tại cũng xác minh span `VNĐ` nguyên văn thành `VND` và giữ `649.000` là `VERIFIED`. Trong khi đó, mặc định của bảng VD tự thêm dòng `VND` vào các fixture không ghi *không in đơn vị tiền*, gồm cả F2g nếu đọc theo đúng tiền đề chung. Như vậy F2g mất điều kiện cần để kiểm VND suy ra. `SPEC-FIX:44,192,210`; `invoice-number-style.spec.ts:258–268`. | “Bật quy đổi VND nếu span đơn vị tiền nguyên văn được luật hiện có xác minh thành `VND` trước bước hạ OCR. Kết quả suy ra theo H5b không bật quy đổi. VD-F2g dùng toàn bộ nguồn `₫ 1.500`, không thêm dòng `VND` mặc định.” |

**Chưa kiểm** — Chưa chạy các VD với tokenizer và bộ tách mệnh đề của bản triển khai.

**Kết luận — chưa đạt**

## 4. `structural` và checklist `style`

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Required** | PLAN F3, phạm vi tệp | F3 thêm `printsEnglishMoney` trong `repair/invoice-source-format.policy.ts`, nhưng dịch vụ chỉ được import qua `repair/invoice-repair.policy.ts`. F3 thiếu quyền sửa tệp điểm vào để xuất lại hàm. Import trực tiếp sẽ bị gate chặn. `PLAN:30–33,62,75`; `.dependency-cruiser.cjs:108–115`. | “F3 được sửa `repair/invoice-repair.policy.ts` để xuất lại `printsEnglishMoney`. `invoice-reading-run.service.ts` gọi hàm qua điểm vào này.” |
| **Required** | PLAN §4 và PROMPT, cổng sau F2 | Cả hai mốc replay cùng trỏ tới toàn bộ ngưỡng SPEC §6. Sau F2 chưa có F5–F7, trong khi baseline Phân tích `tune-2` là `26/34` và ngưỡng đòi `34/34`. Coder không biết số đỏ dự kiến ở mốc hóa đơn có phải GAP chặn việc hay không. `PLAN:74,77–79,90`; `PROMPT:19`; `SPEC-FIX:332–342`; `review/DIAG-G4-2026-12-22.md:24`. | “Sau F2, áp ngưỡng replay Hóa đơn và ghi số Phân tích để so baseline. Sau F7, áp đầy đủ ngưỡng replay §6 cho cả hai tính năng.” |
| **Required** | PLAN §4, điều kiện chạy replay | `replay.sh` nhận một SHA BE nhưng chạy ba tệp tooling không nằm trong `origin/dev`. Kiểm tra chỉ đọc xác nhận cả ba đang ở trạng thái untracked trong `be-ai-diag`. Vì vậy cùng SHA BE vẫn có thể dùng tooling khác, và checkout sạch thiếu đầu vào để chạy. `PLAN:90`; `replay/replay.sh:4–10`; `git ls-tree origin/dev` và `git status` giới hạn ở ba tệp. | “Trước F2, khóa phiên bản của `replay-invoice.ts`, `replay-analysis.ts` và `score-ai-audit.ts`; ghi cách đặt chúng vào checkout replay và ghi phiên bản tooling cùng SHA BE trong PROGRESS.” |
| **Required** | SPEC §6 và PLAN §4, phép đo khi chỉnh luật | PLAN đếm ô đúng thành sai, nên bỏ lọt ô vẫn đúng nhưng bị hạ từ `VERIFIED` xuống `NEEDS_CHECK`. PLAN cũng chưa giao cách báo riêng họ mẫu giữ ra ngoài. Cả hai là phép đo được yêu cầu ở luật nền. `PLAN:90–92`; `SPEC-FIX:332–340`; `SPEC-G4.md:215,220`. | “Mỗi vòng ghi riêng số ô đúng bị hạ mức tin, kể cả khi giá trị vẫn đúng. Báo kết quả theo cổng trên họ mẫu được chọn trước và giữ ra ngoài vòng chỉnh.” |
| **Nit** | SPEC §8, style `CALIBRATE` | “Đạt mọi số ở §6” không cho biết đã đo trên bản thử nào và dễ bị đọc thành bằng chứng đã qua đủ cổng. Báo cáo DIAG chưa đo A1/H6/C1 trên đường chạy, còn replay lưu 1 và 3 lỗi cặp ở hai bộ tune. `SPEC-FIX:374`; `review/DIAG-G4-2026-12-22.md:54–72`; `tune/replay-score.txt:656–660`; `tune-2/replay-score.txt:1108–1112`. | “Bản thử trên câu trả lời AI đã lưu đạt các dòng số trong bảng replay §6. Dẫn hai báo cáo replay và ghi rõ A1, H6, C1 chờ kiểm trên đường chạy tương ứng.” |
| **Nit** | PROMPT mở đầu và luật cứng, style `CALIBRATE` / `DROP` | “Vượt cổng 90 %” vừa diễn đạt sai ngưỡng `≥ 90 %`, vừa bỏ qua các cổng bằng 0 và recall. Quy tắc chọn hoặc dừng vì GAP được nhắc lại ở mục 1, 4, 5 và 8. `PROMPT:3,29–43`; `SPEC-G4.md:38–53`. | “Mục tiêu là đạt các cổng G4 tại `SPEC-G4.md` §1.” Gom phân loại GAP, điều kiện dừng và yêu cầu nêu phương án vào một mục. |
| **Nit** | SPEC §4 và §6, định dạng | `Mức U` chưa được giải nghĩa. Bước `3. Điều phối` nằm giữa đoạn giải thích sau bảng nên Markdown không hiển thị nó như một bước nghiệm thu độc lập. `SPEC-FIX:192,305,331–344`. | “Mặc định VD chạy ở mức unit. Các ca integration nằm ở đoạn ‘Mức I’.” Đưa bước 3 xuống dòng riêng và đặt cảnh báo về bộ chấm tại bước đó. |

**Chưa kiểm** — Rà tĩnh các tiêu đề, mục, bảng, liên kết và checklist style. Chưa chạy formatter, gate kiến trúc, test, replay, CI hay AI. Không sửa hoặc tạo tệp, không commit, không gọi mạng và không mở ba thư mục chấm kín.

**Kết luận — chưa đạt**

