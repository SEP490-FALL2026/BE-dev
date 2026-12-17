# Readiness Codex lượt 2 (`gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet) — `PROMPT-P2-FIX2-NEON.md` bản 2, code `f02fca649` — nguyên văn

## Blocker

**Y1 vẫn có thể lưu số tiền bị cắt với trạng thái `VERIFIED`.** Cả ba đầu vào dưới đây chỉ có một cụm tiền. Cửa sổ dừng giữa cụm, `norm` vẫn bằng span và parser trả về số sai. Đây là lỗi ngay tại ranh giới span. `PROMPT-P2-FIX2-NEON.md:19–28`, `ceiling-span.policy.ts:7–11,18–44,70–73`.

| `sourceText`                     | Span        | Kết quả theo bản 2                                                                                                                     | Số tiền trong nguồn |
| -------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `Trần: 1.200.\u200B000.000 đồng` | `1.200`     | `"1200"` / `VERIFIED`. U+200B nằm ngoài `\s`, cửa sổ dừng sau dấu chấm và `norm` bỏ dấu chấm đó.                                       | 1.200.000.000 đồng  |
| `Trần: 1 tỷ ＋ 200 triệu đồng`   | `200 triệu` | `"200000000"` / `VERIFIED`. Dấu cộng toàn chiều rộng U+FF0B nằm ngoài `C`, nên cửa sổ trái dừng trước nó. `norm` bỏ `đồng` ở mép phải. | 1.200.000.000 đồng  |
| `Trần: 1.200 trie\u0323\u0302u`  | `1.200`     | `"1200"` / `VERIFIED`. Đơn vị `triệu` viết bằng dấu tổ hợp, còn so khớp không phân biệt hoa thường vẫn phân biệt hai dạng Unicode này. | 1.200.000.000 đồng  |

Trước khi giao, chốt cách xử lý các ký tự và dạng đơn vị trên ở bước xác minh ranh giới, rồi thêm kỳ vọng `null` / `NEEDS_CHECK` cho span bị cắt. Có thể giữ đối chiếu span nguyên văn và tiếp tục đưa `span.text` gốc vào parser. Kết quả xác minh được lưu vào phần PDF ngay cả khi `CEILING_AI_TRUSTED=OFF`. Khi bật cờ, tầng cảnh báo dùng số `VERIFIED` để đối chiếu với trần. `ceiling-document-reading.service.ts:107–113`, `ceiling-document.policy.ts:40–54`.

## Major

**Y2 vẫn có thể sai 1.000 lần khi văn bản quy định rõ dấu phẩy là dấu thập phân.** Với nguồn `Quy ước: dấu phẩy là dấu thập phân. Trần: 1,200 triệu đồng` và span `1,200 triệu`, cửa sổ chuẩn hóa thành `1,200 triệu`. Parser trả `"1200000000"` / `VERIFIED`, trong khi quy ước ghi trong nguồn cho 1.200.000 đồng. Y2-c đã chốt cách đọc của parser khi gọi trực tiếp. Cần chốt thêm kỳ vọng ở tầng xác minh cho nguồn có quy ước tường minh, giữ nguyên kỳ vọng parser của Y2-c. `PROMPT-P2-FIX2-NEON.md:24–32,58–64`, `ceiling-span.policy.ts:34–37,70–73`.

## Minor

Không có.

(Phần đối chiếu bảy điểm lượt trước: đều đã xử lý — Blocker 2 luật cứng khớp mẫu, Major 1–3 và Minor 1–2 đã sửa. Tính lại 20 ví dụ bản 2: tất cả khớp kỳ vọng. C-37, C-X1, ca `1,2 tỷ. Ký…` giữ kỳ vọng. Bốn đột biến suy ra làm đỏ đúng ca. Bảng chi tiết nằm trong báo cáo gốc của agent, tóm lược ở đây do điều phối chép; kết luận nguyên văn:)

Phạm vi là review tĩnh, chỉ đọc prompt bản 2 chưa commit, hai báo cáo liên quan, mẫu Luật cứng và mã BE qua `git show f02fca649:<path>`. Không đọc working tree BE, sửa tệp, chạy test/build hay dispatch CI. Kết quả đột biến là suy diễn từ luật và mã. SHA squash thực tế trên `dev` chưa được xác minh.

Chưa giao code được
