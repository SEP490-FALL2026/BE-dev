# Làn AI đợt 8 — vòng sửa R4 sau Opus review R3 (02/12/2026), giao Bảo

Nhánh `fix/w8-ai-r3` (HEAD `8056b4d73`, CI 46648206320 xanh). Review: `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/REVIEW-R3-opus.md` (có probe).
R3-1, R3-4, R3-6, R3-7 đạt; R3-2, R3-3 đúng hướng nhưng còn lỗ; R3-5 không chạm nguồn lỗi. Làm tiếp **trên cùng nhánh**, mỗi mục một commit
`fix(ai-assist): … (redesign W8 R4-n)`, spec đỏ trước (dùng đúng câu trong bảng), bộ kiểm nhanh, push, CI.

## Bắt buộc (mục tiêu "0 kết quả sai mà chắc chắn")

| #          | Lỗi (probe thật)                                                                                                                                                                                                           | Vị trí                                                                                                                | Sửa                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R4-1 (I-1) | Hậu kiểm **tự nâng SILENT lên CONSISTENT** khi lý do nhắc tên công cụ đang giữ, kể cả câu phủ định / nói về người khác: "Em chưa dùng Canva bao giờ, cần Figma" (giữ Canva) ⟹ CONSISTENT, DUP_HELD tụt ASK_MORE → CONSIDER | `ai-assist/decision-analysis-model/analysis-postcheck.policy.ts:83-85`                                                | Không tự nâng khi trong ≤ 3 từ trước tên có phủ định (`chưa`, `không`, `chẳng`, `never`, `not`, `no`) hoặc chủ ngữ không phải người xin (`khách hàng`, `đối tác`, `họ`, `customer`, `partner`); an toàn hơn: chỉ nâng khi có động từ sở hữu/dùng của người xin (`em/tôi/mình (đã                                                                                                                                                              | đang) (có | dùng | giữ)`, `I (have | use)`). Ca âm + ca dương |
| R4-2 (I-2) | Neo tên quá hẹp: trích dẫn hợp lệ bị hạ SILENT — "đã có Copilot", "đã có Adobe", "Photoshop", "Jira" (app "Jira Software"), "Zoom" (app "Zoom Workplace"), "Gói Professional", "Office365", "MS365", "G-Suite"             | `analysis-tool-names.policy.ts:3-6,39-49`                                                                             | Anchor gồm: tên app, **tên gói**, **từ đầu có nghĩa của tên app** (bỏ hậu tố chung `Software`, `Workplace`, `Business`, `Teams`, `Pro`…), chuẩn hóa khoảng trắng/gạch nối/hoa thường (`Office 365` = `Office365` = `O365`); thêm bí danh: Microsoft 365 ↔ M365/MS365/O365/Office 365; Google Workspace ↔ G Suite/GSuite/G-Suite/GWS; Adobe Creative Cloud ↔ Adobe/Photoshop/Illustrator; GitHub Copilot ↔ Copilot. Ca dương cho từng câu trên |
| R4-3 (I-3) | Câu "… đang chờ duyệt?" của T03 là **câu model viết**, không phải câu dự phòng                                                                                                                                             | prompt `D:/FPT/FALL2026/Code/AI-module-SEP/src/ai_service/prompts/access_request_analysis_v1.py:51` (repo AI-SERVICE) | Sửa ví dụ/hướng dẫn trong prompt: không dùng "duyệt/chờ duyệt", dùng "đang có yêu cầu khác cùng nhóm"; bump phiên bản prompt; test của repo AI. **Thêm** hậu kiểm BE: câu hỏi chứa "duyệt" ở nghĩa trạng thái thì thay bằng câu mẫu (không loại cả thẻ). Cần `modal deploy` sau merge (Owner)                                                                                                                                                 |
| R4-4 (M-1) | Luật phủ định R3-3 bắn oan: "Khách hàng không có công cụ thiết kế…", "Đối tác chưa từng dùng…", "Không phải em chưa dùng…", "không có công cụ để vẽ…" (giữ Canva) ⟹ CONTRADICTS                                            | `analysis-held-tool.policy.ts:7-12,48-55`                                                                             | Chỉ nhận khi chủ ngữ là người xin (đầu câu hoặc sau `em/tôi/mình/I`) và không có phủ định kép (`không phải`, `not that`); "không có công cụ để …" (mục đích) không tính. Ca âm cho 4 câu                                                                                                                                                                                                                                                      |
| R4-5 (M-2) | Bỏ sót "chưa bao giờ dùng…" và chuỗi NFD                                                                                                                                                                                   | `analysis-held-tool.policy.ts:5-8`                                                                                    | thêm mẫu `chưa (bao giờ\|từng) dùng`; `normalize('NFC')` trước khi so                                                                                                                                                                                                                                                                                                                                                                         |

## Nên làm cùng lượt

- **M-3:** mỗi gói đang giữ thành một fact `SAME_GROUP_HELD` (giữ 2 mà nhắc 1 ⟹ ASK_MORE) — ghi `D-n` (hành vi chấp nhận) + spec khóa.
- **M-5:** F4 fail-fast cả bản đọc đang hoãn `not_before` tương lai; breaker theo tiến trình — ghi `D-n`.
- **M-6:** thêm dòng `FIX-TEST-w8-ai.md` (vd. `analysis-context.policy.spec.ts:28`), cập nhật `PROGRESS-w8-ai.md`.
- **M-7:** tên gói đang giữ có chữ số ("Office Home & Business 2024") vẫn được phép trong câu hỏi.
- **M-8:** quote của nhánh nâng hạng trả **nguyên văn** trong lý do, không trả dạng chuẩn ("M365").

Không làm: M-4 (biên bậc thời lượng, đúng chữ spec).

## Sau khi xong

Báo sha + CI id. Điều phối: Opus soát nhanh R4 ⟹ chạy lại E2E nhóm B và E bằng MODEL thật (harness map lại sang seed v5; ca N10 dựng lại vì v5 không có
Cursor/Copilot) ⟹ đạt ≥ 90 % mọi nhóm thì PR `fix/w8-ai-r3` → `dev` (và PR repo AI-SERVICE cho R4-3).

## R4-6 — Đọc hóa đơn từ **ảnh** (PNG/JPEG) và **PDF scan** bằng OCR (Owner 02/12: gộp vào R4, làm đầy đủ, không gấp cho demo)

Hiện trạng: BE chỉ cho đọc `application/pdf` (`catalog/contract/document.service.ts:401` trong `readPurchaseDocument`; ảnh ⟹ 404
`INVOICE_READING.DOCUMENT_NOT_FOUND`), BE gửi cứng `mediaType: 'application/pdf'` (`ai-assist/invoice-reading/invoice-reading-run.service.ts:205`);
dịch vụ AI đọc lớp chữ bằng `pypdf` (`AI-module-SEP/src/ai_service/pdf_text.py`), PDF scan ⟹ `DOCUMENT_UNREADABLE` ⟹ BE `NOT_READABLE`.

**Thiết kế (an toàn, giữ "0 ô VERIFIED sai"):**

1. **Dịch vụ AI (repo AI-SERVICE):** thêm bước OCR ở front CPU, **không** đổi model:
   - Ảnh `image/png`, `image/jpeg` (≤ 5 MiB, cạnh dài ≤ 4000 px, 1 ảnh = 1 trang) ⟹ OCR.
   - PDF không có lớp chữ (hiện đang `DOCUMENT_UNREADABLE`) ⟹ raster tối đa 3 trang (`pypdfium2`, ~200 dpi) ⟹ OCR.
   - OCR: Tesseract `vie+eng` (`apt_install("tesseract-ocr", "tesseract-ocr-vie")` trong `front_image` của `modal_app.py`) qua tiến trình cách ly có
     deadline như `pdf_isolated`; text sau OCR dùng đúng prompt trích xuất hiện có; giới hạn 12 000 ký tự giữ nguyên.
   - Hợp đồng v2: `document.mediaType` nhận thêm `image/png`, `image/jpeg`; kết quả thêm `textSource: "PDF_TEXT" | "OCR"`. OCR ra trống ⟹
     `DOCUMENT_UNREADABLE` như cũ. Bump phiên bản hợp đồng/prompt nếu repo yêu cầu; test `python -m unittest` với ảnh/PDF scan mẫu
     (`D:/FPT/FALL2026/NOTE MD/e2e-w5/real-invoices/` có 2 bản quét).
2. **BE:**
   - `readPurchaseDocument` cho đọc AI chấp nhận `application/pdf`, `image/png`, `image/jpeg` (kho tài liệu đã nhận 3 loại này — `contract.policy.ts:59-63`);
     gửi đúng `mediaType` thật thay vì cứng PDF.
   - **Ô lấy từ OCR tối đa `NEEDS_CHECK`, không bao giờ `VERIFIED`** (OCR có thể đọc sai số; luật "VERIFIED = span là chuỗi con của nguồn" không đủ
     khi nguồn là OCR). Lưu `textSource` vào bản đọc; GET trả `textSource` để FE ghi "Đọc từ ảnh — kiểm lại từng ô".
   - Lỗi/hạn mức/quota/Retry-After giữ nguyên; mô tả OpenAPI `purchaseInvoiceReadingCreate` sửa "PDF" thành "PDF hoặc ảnh PNG/JPEG".
   - F5 đối chiếu: chỉ so ô `VERIFIED` như hiện tại ⟹ bản đọc OCR không tô lệch (đúng an toàn); ghi `D-n`.
3. **Test:** BE unit + integration (ảnh PNG ⟹ 202; GIF ⟹ 404/422 đúng mã; ô OCR luôn `NEEDS_CHECK`); E2E thêm nhóm **C-OCR** (2 PDF scan +
   3–5 ảnh chụp hóa đơn, kỳ vọng: không ô nào `VERIFIED`, các ô đọc được điền sẵn `NEEDS_CHECK`, ảnh hỏng ⟹ `NOT_READABLE`).
4. **Thứ tự:** R4-1, R4-2, R4-4, R4-5 (BE) ⟹ R4-6 BE ⟹ R4-6 AI-SERVICE + R4-3 prompt (một PR repo AI) ⟹ Owner `modal deploy` ⟹ E2E đủ nhóm
   (B, C, C-OCR, E). Nghiệm thu: mọi nhóm ≥ 90 %, 0 ô `VERIFIED` sai; C-OCR: điền sẵn đúng ≥ 90 % ô đọc được (mức `NEEDS_CHECK`).
   Không gấp cho demo 03/12: làm kỹ, có thể kéo sang ngày sau.
