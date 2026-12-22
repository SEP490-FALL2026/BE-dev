# EGM structural + style (Sonnet, chỉ đọc) — SPEC-G4 0.1 — 21/12/2026 — NGUYÊN VĂN

**Cấu trúc tài liệu** (đã đọc `SPEC-G4.md`, `SPEC.md` và persona `structural.md`, `style.md`; không có tiêu chuẩn bố cục riêng nên lấy `SPEC.md` làm khuôn)

| Mức | Mục | Vấn đề | Đề xuất |
| --- | --- | --- | --- |
| Major | §9 so với `SPEC.md` đầu trang | Luật nền ghi "người làm, nhánh, thứ tự, ngày chỉ ở PLAN". §9 G4 có cột "Ai" và dòng "Thứ tự", nên lệch quy ước và không có chỗ thắng-thua rõ. | Chuyển cột "Ai" và thứ tự sang PLAN của gói. §9 chỉ giữ task, nội dung, tệp. Hoặc ghi một câu "G4 ngoại lệ vì …". |
| Major | §9 dòng "Thứ tự" | `G4-A ‖ G4-B ‖ G4-H ‖ G4-DIAG` chạy song song, nhưng §5 đòi công bố hash holdout-2 "trước khi coder nhận việc". G4-DIAG chạy trên "BE ứng viên", tức đầu ra của G4-A/B. Việc "điều phối viết bổ sung §4.x" và việc điều phối chép `ai-fix-tune-2/` không có dòng task. | Vẽ lại thứ tự phụ thuộc (H khóa hash → coder nhận việc; A, B → DIAG hay DIAG trên nền cũ). Thêm hai task cho điều phối: G4-SPEC (§4.x) và G4-T (chép tune-2). |
| Major | §1, §6 so với `SPEC.md` §1, §8.2, §8.3 | G4 chấm "một lượt", còn luật nền đòi PASS = 3 lượt và FAIL chốt ở lượt đầu dưới cổng. Câu "mục nào nói khác thì mục này thắng" (dòng 5) quá rộng. Bảng cổng bỏ cổng (d) mẫu OCR không `VERIFIED` của Hóa đơn, cổng (a) và (e) của Phân tích, hàng "Ngoại lệ AI-module" và hàng "Test". Không rõ các cổng đó còn hiệu lực hay không. | Thêm bảng "G4 thay thế / giữ nguyên": nêu điều khoản nền bị thay (§8.2 3 lượt → 1 lượt, kèm lý do) và liệt kê cổng nền vẫn áp dụng. |
| Major | §1 cột "Lỗi gọi AI = 0" so với đoạn "Ca lỗi" | Ca lỗi gồm "mạng AI lỗi (mô phỏng)" với kết quả đúng là "lỗi gọi được báo đúng", mâu thuẫn với "Lỗi gọi AI = 0". | Định nghĩa "lỗi gọi AI" là lỗi ngoài ca mô phỏng, hoặc tách cột. |
| Major | §7, §8 so với §3 và §4 | Không có VD/MUT cho §3 (`inv-prompt-v7`, `/healthz`, test khóa version). Không có VD cho `servicePeriodMonth` theo `lines[0].period` (dòng 35). `G4-VD-4`, `-9`, `-12`, `-13` không có MUT tương ứng. | Thêm VD mức P cho §3 và VD cho `servicePeriodMonth`. Thêm MUT cho các VD chưa được khóa (ví dụ R1 đổi "kết thúc" thành "chứa"; R4 bỏ nhánh cùng dòng văn bản). |
| Major | §7, §8 | Bảng VD và MUT không có cột "Mức" (U/H/I/P/E) như `SPEC.md` §10–§11. Không có bảng truy vết kiểu §9 nối R1–R4 ↔ VD ↔ MUT. | Thêm cột Mức và bảng truy vết R1–R4 ↔ VD ↔ MUT. |
| Major | Dòng 3–6 (blockquote) | Dùng `D21-5`, `D21-16` mà không có bảng mã quyết định (luật nền có bảng mã kèm cột Nguồn). Các từ "bộ chỉnh", "bộ giữ kín", "tune-2", "holdout-2", "ứng viên" không được định nghĩa ở G4, chỉ trỏ ngầm về `SPEC.md` §0. | Thêm bảng mã nhỏ và một câu "thuật ngữ theo `SPEC.md` §0". |
| Nit | Dòng 3–6 | Tiêu đề phiên bản dùng blockquote gạch đầu dòng, không theo bảng "Trạng thái / Đường dẫn / Code đối chiếu" của luật nền; thiếu dòng trạng thái. | Đổi sang bảng tiêu đề cùng mẫu, thêm ô "Trạng thái". |
| Nit | §4 | Hứa hẹn "§4.x" chưa tồn tại; §4 là mục duy nhất không có VD/MUT. | Ghi "§4.x sẽ thêm ở 0.2" ở Lịch sử hoặc đánh dấu `TBD`. |
| Nit | §2 dòng 33; §9 G4-A | `invoice-tax-label.policy.ts` ở §9 không xuất hiện trong §2. | Nêu tên tệp ở R2, hoặc bỏ khỏi §9. |
| Nit | Dòng 5, 47, 105 | Đường dẫn `review/HOLDOUT-G3-…`, `review/DIAG-G4-<ngày>.md` không nói repo nào. | Thêm tiền tố repo như `SPEC.md` dòng 7. |
| Nit | Cấp tiêu đề | H1 → H2 đúng, không nhảy cấp; bảng không vỡ; Lịch sử ở cuối đúng. | Giữ nguyên. |

**Văn phong kỹ thuật** (egm-style)

| Mức | Mục | Vấn đề | Đề xuất |
| --- | --- | --- | --- |
| Major | §4 dòng 43 | "Bản `tune/` đạt 93,94 % ⟹ prompt quá khớp `tune/`" là suy diễn nhân quả không có bằng chứng. Chênh lệch còn có thể do holdout khó hơn hoặc nhãn sai, đúng việc G4-DIAG phải kết luận. (CALIBRATE) | Viết "chênh 93,94 % so với 62,9 %; nguyên nhân chờ G4-DIAG". |
| Major | §1 dòng 10 | "Tất định `temperature 0`, `seed 42`, một lượt" ngầm khẳng định kết quả lặp lại được. Điều này chưa được kiểm chứng, và một lượt không phát hiện được sai khác giữa các lần chạy. (CALIBRATE) | Ghi "cấu hình sinh tham chiếu `temperature 0`, `seed 42`; một lượt không đo độ lặp". |
| Major | §1 hàng Trần | "(đã đạt ở Gói 3; giữ, không hồi quy)" trong khi `HOLDOUT-G3` ghi FAIL lượt 1 và §6 nói bộ cũ đã "lộ". Chưa rõ đạt trên bộ nào. (CALIBRATE) | Nêu số đo và bộ dữ liệu, hoặc bỏ cụm "đã đạt". |
| Major | §2 dòng 22 | "Cùng xuất hiện ở bản production" nhưng luật nền (`D17-E`) nói app chính chưa deploy, nên "production" không rõ nghĩa. Số liệu 11/2/1/1 chưa nói đo trên bộ nào. (CALIBRATE) | Thay bằng "xuất hiện trong kết quả chấm `HOLDOUT-G3`" kèm đường dẫn, hoặc định nghĩa "production". |
| Major | §2 R1–R4 | Không có ước lượng rủi ro hồi quy độ phủ. R1 hạ mọi mô tả kết thúc bằng từ đơn vị (`license`, `seats`, `users`, `unit`…), nên tên hàng hợp lệ như "… License" cũng bị hạ, trong khi §1 có cổng độ phủ `VERIFIED` ≥ 80 %. Văn bản không nêu rủi ro này hay quyết định dành cho người đọc. | Nêu số mẫu `tune/` bị hạ nhầm, hoặc ghi rõ rủi ro chưa đo và sẽ đo ở G4-A. |
| Major | §3 dòng 39 | "Hướng dẫn rõ (a)–(d)" mơ hồ, không có tiêu chí kiểm. | Thay "rõ" bằng điều kiện kiểm tra được (≥ 1 ví dụ âm cho mỗi điểm; test khóa nội dung/version) và liên kết VD §7. |
| Nit | §2 dòng 22 | "Nên các chuỗi này qua" là khẩu ngữ, mơ hồ. | "…nên các chuỗi này vẫn được `VERIFIED`." |
| Nit | §6 dòng 65 | Dấu nháy "lộ" (scare quotes). | Viết "đã công bố chi tiết cho coder" như `SPEC.md` §8.2. |
| Nit | Toàn tài liệu | Thuật ngữ cùng chỉ một thứ bị lẫn: bộ chỉnh / `tune/` / tune-2; Phân tích / Phân tích Request; "điều phối" vừa là vai vừa là chủ thể; nhan đề §4 "chẩn đoán rồi sửa" thông tục. | Thống nhất một tên cho mỗi khái niệm, định nghĩa ở §5. |
| Nit | Dòng 6 | "Hai nghĩa thì dừng" là rút gọn khó hiểu với người mới. | "Khi SPEC hiểu được theo hai cách, coder ghi GAP và dừng." |
| Nit | §4 dòng 47–48 | "Dừng chờ điều phối" và "Không sửa trước khi có bổ sung đó" lặp một ý. | Gộp thành một câu. |
| Nit | Dòng 116 | Dòng Lịch sử 0.1 quá dài, lặp nội dung mục tiêu. | Rút còn ý chính. |
| Nit | Toàn tài liệu | Từ lấp đầy và quảng cáo: không có; giọng văn khô, trực tiếp, đạt. | Giữ nguyên. |

**Kết luận:** chưa duyệt ở bản 0.1 (6 điểm Major về cấu trúc: §9, cổng, lệch luật nền, thiếu VD/MUT và Mức, bảng mã; 5 điểm Major về hiệu chỉnh mệnh đề); cần sửa các Major trước khi giao coder.
