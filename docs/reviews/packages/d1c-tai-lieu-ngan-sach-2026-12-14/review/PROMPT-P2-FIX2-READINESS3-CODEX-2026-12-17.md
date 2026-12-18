# Readiness Codex lượt 3 (`gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet) — `PROMPT-P2-FIX2-NEON.md` bản 3, code `f02fca649` (= `dev` `d8fe98702`) — nguyên văn

## Blocker

- **Y1 vẫn có thể lưu số tiền bị cắt khi đơn vị viết liền với ký hiệu tiền tệ.** Với nguồn `Trần: 1.200 triệuVND` và span `1.200`, bước mở rộng dừng trước `triệu` vì ký tự `V` làm từ này trượt điều kiện "trọn từ". Hai vế `norm` đều là `1.200`, nên parser trả `"1200"` / `VERIFIED` cho cụm có giá trị 1.200.000.000 VND. Cần chốt ca này thành `null` / `NEEDS_CHECK` và thêm test kiểm cả hai trường. Kết quả xác minh được lưu vào phần PDF ngay cả khi `CEILING_AI_TRUSTED=OFF`. `PROMPT-P2-FIX2-NEON.md:21–29`, `ceiling-span.policy.ts:40–41,70–73`, `ceiling-document-reading.service.ts:107–113`.

## Major

- **Công thức cửa sổ dùng lẫn chỉ số của chuỗi đã chuẩn hóa và chuỗi gốc.** Bước 0 yêu cầu bước 1–4 chạy trên chuỗi `canon`, nhưng bước 2 ghi `span.text.length` và bước 4 ghi `sourceText.slice(l, r)`. Với nguồn `Trần:` + 9 ký tự `\uFEFF` + ` 1.200.000 đồng` và span `1.200`, cửa sổ canonical `[5,20)` bao trọn số tiền. Cắt chuỗi gốc bằng cùng chỉ số chỉ lấy đến `1.200`, dẫn đến `"1200"` / `VERIFIED` nếu coder chép nguyên công thức. Cần ghi rõ `r = i + canonicalSpan.length` và `norm(canonicalSource.slice(l, r)) === norm(canonicalSpan)`. Parser tiếp tục nhận `span.text` gốc. `PROMPT-P2-FIX2-NEON.md:19–27,83–85`.

## Minor

Không có.

**Đối chiếu lượt 2 và các ca bắt buộc.** Cả ba ca Blocker cũ đã được xử lý. Y1-r nối lại nhóm số sau khi xóa U+200B, Y1-s nhận dấu `+` sau NFKC, Y1-t nhận đơn vị `triệu` sau NFKC. Cả ba trả `null` / `NEEDS_CHECK`. Major cũ cũng đã được xử lý. Với nguồn ghi rõ dấu phẩy là dấu thập phân, span `1,200 triệu` qua bước xác minh ranh giới rồi bị parser từ chối, nên kết quả là `null` / `NEEDS_CHECK`. `PROMPT-P2-FIX2-NEON.md:19–33,58–69`.

- **Y1-a–t:** Y1-e/f/h/p trả `"1200000000"` / `VERIFIED`, Y1-g/j trả `"200000000000"` / `VERIFIED`, 14 ca còn lại trả `null` / `NEEDS_CHECK`. **Y2-a–d:** lần lượt `null`, `"1200000000"`, `null`, `"1200000000000"`. Cả 24 ca khớp bảng khi dùng chỉ số canonical nhất quán. Các đột biến làm đỏ đúng các ca đã nêu, gồm MUT-Y1d với Y1-r/s/t và MUT-Y2 với Y2-a/c. `PROMPT-P2-FIX2-NEON.md:39–76`.
- **Hồi quy:** C-37 và C-X1 giữ kỳ vọng. Ca `1,2 tỷ. Ký…` vẫn trả `"1200000000"` / `VERIFIED` vì cửa sổ dừng trước `Ký` và `norm` bỏ dấu chấm cuối. Y2-c không trùng đầu vào của test cũ. Khối Luật cứng khớp mẫu. `ceiling-span.policy.spec.ts:3–73`, `PROMPT-P2-FIX2-NEON.md:81–93`, `PROMPT-CODER-LUAT-CUNG.md:6–16`.

Phạm vi là review tĩnh prompt bản 3 chưa commit, hai báo cáo review, mẫu Luật cứng và mã BE qua `git show f02fca649:<path>`. Ref `origin/dev` trong bản sao local trỏ tới `d8fe987024dd1036870f380e38f098395ba1fa59` và khớp mã, test, `package.json` với baseline. Không đọc working tree BE, sửa tệp, chạy test/build hay CI. Kết quả đột biến được suy ra từ prompt và mã.

Chưa giao code được
