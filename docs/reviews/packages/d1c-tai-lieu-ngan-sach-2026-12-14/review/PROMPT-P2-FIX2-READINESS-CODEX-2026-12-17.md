# Readiness Codex (`gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet) — `PROMPT-P2-FIX2-NEON.md` bản đầu (Y1–Y2), code `f02fca649` — nguyên văn

## Blocker

1. **Y1 vẫn cho `VERIFIED` khi span bị cắt và số tiền sai bậc.** Hai ca gốc của Critical 1 đã được chặn, nhưng luật mới vẫn cho qua các đầu vào dưới đây. `\n` là xuống dòng và `\u202F` là khoảng trắng hẹp không ngắt dòng. Cần chốt ranh giới cho các dạng này và thêm kỳ vọng `null` / `NEEDS_CHECK` cho span bị cắt trước khi giao coder. `PROMPT-P2-FIX2-NEON.md:17–21`, `ceiling-span.policy.ts:7–11,21–44,65–84`, `REVIEW-P2-FIX-CROSS-CODEX-2026-12-17.md:5`.

   | `sourceText`                                                       | Span                    | Kết quả theo Y1 và parser                                                                            | Số tiền trong nguồn |
   | ------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------------- | ------------------- |
   | `Trần: 1.200.\n000.000 đồng` hoặc `Trần: 1.200.\u202F000.000 đồng` | `1.200`                 | `"1200"` / `VERIFIED`. Dấu `.` đầu `after` đứng sát ký tự trắng.                                     | 1.200.000.000 đồng  |
   | `Trần: 1 tỷ + 200 triệu đồng`                                      | `1 tỷ` hoặc `200 triệu` | `"1000000000"` hoặc `"200000000"` / `VERIFIED`. Dấu `+` che chữ số ở `after` và chữ `tỷ` ở `before`. | 1.200.000.000 đồng  |
   | `Trần: 1 triệu 200.000 đồng`                                       | `200.000 đồng`          | `"200000"` / `VERIFIED`. `before` kết thúc bằng `triệu`.                                             | 1.200.000 đồng      |
   | `Trần: 1.200 (triệu VNĐ)`                                          | `1.200`                 | `"1200"` / `VERIFIED`. `after` bắt đầu bằng `(`.                                                     | 1.200.000.000 đồng  |

2. **Khối Luật cứng chưa chép nguyên văn.** Dòng 51 đổi `Làm đúng <SPEC x.y>.` thành `Làm đúng prompt này (căn cứ SPEC 1.5).`. Các dòng còn lại của khối khớp mẫu. Khôi phục `Làm đúng SPEC 1.5.` và giữ thứ tự ưu tiên ở dòng 3. Mẫu chỉ cho thay hai placeholder và yêu cầu kiểm khối trước khi giao. `PROMPT-P2-FIX2-NEON.md:3,51–61`, `PROMPT-CODER-LUAT-CUNG.md:3,6–16`.

## Major

1. **Y1-g chưa kiểm được yêu cầu xét mọi vị trí.** Coder chỉ dùng `indexOf` một lần vẫn qua Y1-g vì lần đầu hợp lệ. Giữ Y1-g và thêm ca đảo thứ tự `Tổng 1.200 tỷ, mức 200 tỷ`, span `200 tỷ`, kỳ vọng `"200000000000"` / `VERIFIED`. Luật "có ít nhất một vị trí hợp lệ" cũng có giới hạn nghiệp vụ cụ thể. Với `Dự phòng: 200 tỷ\nTrần ngân sách: 12.200 tỷ`, cùng span đó vẫn cho `"200000000000"` / `VERIFIED` nhờ dòng dự phòng. Cần ghi rõ Y1 chỉ xác minh ranh giới ở một vị trí xuất hiện, vì Y1-g đang yêu cầu chính hành vi này. `PROMPT-P2-FIX2-NEON.md:17–21,34,46`, `ceiling-document-reading.service.ts:107–113`.

2. **Y1 còn để coder tự chọn cách nhận diện ranh giới.** Cần ghi rõ dùng `trimEnd()` / `trimStart()` hay tập ký tự trắng khác, dùng `[0-9]` hay mọi chữ số Unicode, và so tiền tố/hậu tố đơn vị theo chuỗi hay theo từ. Với `trimStart()`, `Trần: 1,2 tỷ\n2. Ký duyệt` và span `1,2 tỷ` bị `NEEDS_CHECK` vì số thứ tự ở dòng sau thành ký tự đầu của `after`. Cùng phép trim đó xử lý được `1 tỷ\n200 triệu` và `1 tỷ\u202F200 triệu` khi ký tự trắng nằm ngay mép span bị cắt. Cần chốt cách phân biệt dòng tiếp nối số tiền với dòng bắt đầu mục mới. `PROMPT-P2-FIX2-NEON.md:17–21`, `ceiling-span.policy.ts:7–11,18–24`.

3. **Ba ví dụ Y2 cần cùng một chỉ dẫn gọi hàm.** Tiêu đề dòng 24 yêu cầu toàn bảng gọi `verifyCeilingSpans` và kiểm `value` lẫn `status`, còn Y2-a chỉ định `parseCeilingAmount` và Y2-b/c bỏ trống đầu vào nguồn. Ghi rõ Y1 kiểm cặp `value` / `status`, cả ba ca Y2 kiểm giá trị trả về của parser, và các giá trị tiền là chuỗi. Theo cách đọc đó, ba đột biến đã nêu đều làm đỏ đúng ca. Bỏ `before` làm Y1-a và Y1-d đỏ. Bỏ `after` làm Y1-b và Y1-c đỏ. Regex cũ làm Y2-a trả `"1234567000000"`. `PROMPT-P2-FIX2-NEON.md:22–24,37–46`, `ceiling-span.policy.ts:9,18–44`.

**Đối chiếu từng ví dụ.** `i` tính từ 0. Cột ranh giới ghi phần quyết định của `before` hoặc `after` sau trim. Cả 12 kết quả khớp bảng theo cách gọi hàm nêu trên. `PROMPT-P2-FIX2-NEON.md:17–39`, `ceiling-span.policy.ts:7–11,18–46`.

| Ca   | Vị trí và ranh giới                                                                                          | Kết quả                       |
| ---- | ------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Y1-a | `i=18`, `before` kết thúc bằng `1.`                                                                          | `null` / `NEEDS_CHECK`        |
| Y1-b | `i=16`, `after` bắt đầu bằng `tỷ`                                                                            | `null` / `NEEDS_CHECK`        |
| Y1-c | `i=16`, `after` bắt đầu bằng `200`                                                                           | `null` / `NEEDS_CHECK`        |
| Y1-d | `i=21`, `before` kết thúc bằng `tỷ`                                                                          | `null` / `NEEDS_CHECK`        |
| Y1-e | `i=16`, `before` kết thúc bằng `:`, `after` là `đồng`                                                        | `"1200000000"` / `VERIFIED`   |
| Y1-f | `i=16`, `after` chỉ có `.`                                                                                   | `"1200000000"` / `VERIFIED`   |
| Y1-g | `i=4` hợp lệ vì `before` là `Mức`, `after` bắt đầu bằng `cho`. `i=27` bị chặn vì `before` kết thúc bằng `1.` | `"200000000000"` / `VERIFIED` |
| Y1-h | `i=16`, `before` kết thúc bằng `:`, `after` là `đồng`                                                        | `"1200000000"` / `VERIFIED`   |
| Y1-i | `i=16`, ranh giới hợp lệ. Parser từ chối ba chữ số sau dấu `.` của dạng `tỷ`                                 | `null` / `NEEDS_CHECK`        |
| Y2-a | `1.234,567` trộn hai dấu                                                                                     | `null`                        |
| Y2-b | `1.200` khớp nhóm ba chữ số dùng dấu `.`                                                                     | `"1200000000"`                |
| Y2-c | `1,200` khớp nhóm ba chữ số dùng dấu `,`                                                                     | `"1200000000"`                |

**C-37 và C-X1 giữ nguyên kỳ vọng.** C-37 vẫn nhận `1.200 triệu`, còn các dạng tiền, năm và ngày trong test cũ giữ kết quả. C-X1 vẫn trả `null` cho `1.200 tỷ` và `2,500 tỷ`, trả `"1250000000"` cho `1,25 tỷ`. Ca xác minh hiện có với `1,2 tỷ. Ký…` vẫn qua vì ký tự ngay sau dấu `.` là khoảng trắng. Y1-i bổ sung kiểm trạng thái ở tầng xác minh mà C-X1 cũ còn thiếu. `ceiling-span.policy.spec.ts:3–71`, `REVIEW-P2-FIX-CROSS-CODEX-2026-12-17.md:10–11`.

## Minor

- **Chốt cách kiểm SHA trước khi tạo nhánh.** Điều kiện chờ squash merge và SHA điều phối báo đã rõ. Lệnh lại lấy `origin/dev`, một ref có thể tiến thêm. Ghi rõ tạo từ đúng SHA đã báo hay cho phép `origin/dev` mới hơn nếu chứa SHA đó. `PROMPT-P2-FIX2-NEON.md:7–11`.
- **Allowlist hai tệp đủ cho code và unit test.** Ghi rõ ngoại lệ bàn giao cho `PROGRESS-1C-P2-FIX2.md` trong gói và `D:/FPT/FALL2026/NOTE MD/logs.txt` để coder thực hiện được cả dòng 47 lẫn dòng 63. Dòng 45 cũng nên ghi CI chạy bằng dispatch trên nhánh fix và đối chiếu `headSha`, vì push lên nhánh fix không tự kích hoạt CI. `PROMPT-P2-FIX2-NEON.md:15,45–47,63`, `PROMPT-P2-NEON.md:55`, `.github/workflows/ci.yml:51–54`.

Phạm vi là review tĩnh prompt chưa commit, hai phát hiện được chỉ định, mẫu Luật cứng và mã đọc qua Git tại `f02fca649`. Service lưu phần PDF với kết quả xác minh, và khi bật `CEILING_AI_TRUSTED`, tầng cảnh báo dùng số `VERIFIED` để đối chiếu trần. Tôi không đọc working tree của repo BE, không sửa tệp, không chạy test/build và chưa xác minh SHA squash trên `dev`. `ceiling-document-reading.service.ts:107–113`, `ceiling-document.policy.ts:40–54`.

Chưa giao code được
