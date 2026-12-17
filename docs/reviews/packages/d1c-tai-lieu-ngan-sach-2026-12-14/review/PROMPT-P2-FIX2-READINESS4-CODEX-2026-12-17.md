# Readiness Codex lượt 4 (`gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet) — `PROMPT-P2-FIX2-NEON.md` bản 4 — nguyên văn

## Blocker

- **Y1 vẫn xác minh được span bị cắt với số tiền sai.** Với `Trần: 1.200 tỉ đồng` và span `1.200`, NFKC giữ nguyên `tỉ`. Bước 2 dừng trước `tỉ` vì danh sách chỉ có `tỷ`. Hai vế `norm` cùng là `1.200`, nên parser trả `"1200"` / `VERIFIED` cho cụm 1.200.000.000.000 VND. Với `Trần: 10 tỷ − 200 triệu đồng` và span `200 triệu`, NFKC giữ nguyên dấu trừ U+2212. Cửa sổ dừng tại dấu trừ, nên parser trả `"200000000"` / `VERIFIED` cho một phần của biểu thức 9,8 tỷ. Kết quả xác minh được lưu vào phần PDF ngay cả khi `CEILING_AI_TRUSTED=OFF`. Bổ sung `tỉ` và U+2212 vào luật mở rộng, rồi chốt cả hai ca thành `null` / `NEEDS_CHECK`. PROMPT-P2-FIX2-NEON.md:19, ceiling-span.policy.ts:34, ceiling-document-reading.service.ts:107, ceiling-document.policy.ts:40

## Major

Không có.

## Minor

Không có.

**Xác nhận lượt 3.** Blocker cũ đã xử lý vì Y1-u gộp được `triệuVND`. Major cũ đã xử lý vì Y1-v dùng `P.length` và cắt trên `S`, còn parser nhận span gốc. Khối Luật cứng khớp mẫu. PROMPT-P2-FIX2-NEON.md:19, PROMPT-CODER-LUAT-CUNG.md:6

- **Y1-a–v** đều khớp bảng. Y1-e/f/h/p trả `"1200000000"` / `VERIFIED`, Y1-g/j trả `"200000000000"` / `VERIFIED`. 16 ca còn lại trả `null` / `NEEDS_CHECK`. Việc bỏ điều kiện trọn từ giữ nguyên cả sáu ca `VERIFIED`. **Y2-a–d** lần lượt trả `null`, `"1200000000"`, `null`, `"1200000000000"`. PROMPT-P2-FIX2-NEON.md:39
- **C-37 và C-X1** giữ toàn bộ kỳ vọng. Ca `1,2 tỷ. Ký…` vẫn trả `"1200000000"` / `VERIFIED` vì cửa sổ dừng trước `Ký` và `norm` bỏ dấu chấm cuối. ceiling-span.policy.spec.ts:3
- **Đột biến** đều làm đỏ các ca được chỉ định theo đối chiếu tĩnh. MUT-Y1a → Y1-a/n, MUT-Y1b → Y1-b/c/k, MUT-Y1c → Y1-j, MUT-Y1d → Y1-r/s/t, MUT-Y1e → Y1-v, MUT-Y1f → Y1-u, MUT-Y2 → Y2-a/c. PROMPT-P2-FIX2-NEON.md:78

Phạm vi là review tĩnh prompt bản 4 chưa commit, báo cáo lượt 3, phản biện chéo, mẫu Luật cứng và mã BE qua `git show f02fca649:<path>`. Mã và test đã đối chiếu khớp SHA `dev` được nêu. Không đọc working tree BE, sửa tệp hay chạy test, build hoặc CI.

Chưa giao code được
