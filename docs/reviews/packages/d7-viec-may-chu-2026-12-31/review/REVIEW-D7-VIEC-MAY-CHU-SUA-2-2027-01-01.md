# Review lượt sửa hai gói 7D, việc máy chủ (Neon, 01/01/2027, đêm)

**Kết luận: ĐẠT.** Hai việc bắt buộc và sáu việc nhỏ đều làm đúng. Owner đồng ý gộp vào `dev`. Một điểm nhỏ về cách nhận kỳ ngắn chuyển sang gói câu chữ AI (`D01-22`).

| #   | Bước                               | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                           |
| --- | ---------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                       | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                                                    |
| 2   | Nhánh, base, SHA                   | [x]        | `fix/d7-viec-may-chu` `e81b11a4648c7df63fd8964171d49f2e07bc2184`. Phần sửa `545d5dd2a..1a02adecc`: 4 commit, 17 tệp, +538 −274. Phần gộp `dev` chỉ giải xung đột `suite-seconds.json`, không đổi tệp nào của phần sửa. Gộp thử với `dev` `718eb705e`: không xung đột |
| 3   | Đọc toàn bộ diff `src/`, `prisma/` | [x]        | Đọc hết phần sửa. Phần còn lại của gói đã đọc ở hai lượt trước                                                                                                                                                                                                       |
| 4   | Diff test, kỳ vọng bị sửa          | [x]        | So tên từng ca với CI của `dev`: 1.035 tệp, 10.901 ca, thêm 67, mất 2 tên. Cả hai được thay theo luật mới: ca _j_ thành `VD-S6d` (`D31-29`), khóa ngày vào làm thành hai ca S12. Các ca S11 chuyển sang tệp mới nguyên vẹn                                           |
| 5   | Đối chiếu SPEC, GAP                | [x]        | Bảng ở dưới. GAP-9 → GAP-13 duyệt                                                                                                                                                                                                                                    |
| 6   | Kiến trúc                          | [x]        | `requests` đọc lô qua API công khai của `catalog`; không đổi thứ tự khóa                                                                                                                                                                                             |
| 7   | Migration                          | [x]        | `20270101000100_purchase_invoice_tax_reclassify` không đổi từ lượt một, đã kiểm trên Postgres thật ở lượt đó; đứng sau migration mới nhất của `dev`                                                                                                                  |
| 8   | Chạy thật ngoài test               | [x]        | Hàm cũ `getLotIdsForRequests`, `requestIdsInDepartments` không còn ai gọi và đã xóa. Trường `partialPeriodMonth` có trong `openapi.json`                                                                                                                             |
| 9   | Bảo mật, quyền                     | [x]        | IT chỉ thấy hóa đơn lô của Request thuộc phòng mình; phòng khác nhận 404. Người bị từ chối trong test có phòng và Request riêng                                                                                                                                      |
| 10  | Ít nhất 5 đột biến tự chạy         | [x]        | 11 đột biến, bắt được cả 11                                                                                                                                                                                                                                          |
| 11  | CI, nightly đúng SHA               | [x]        | CI `53149295660` 11/11; nightly `53151935054` 11/11, nhật ký checkout ghi đúng `e81b11a46`, gồm ba ngày nạp dữ liệu demo                                                                                                                                             |
| 12  | Phản biện độc lập                  | [x]        | Hai lượt trước có Opus. Lượt này phần sửa nhỏ, điều phối tự phản biện; đã hỏi Owner có thêm Opus không, Owner chọn gộp                                                                                                                                               |
| 13  | Tra chéo module                    | [x]        | `git grep` đúng SHA cho mọi hàm đổi tên và mọi nơi dùng kỳ ngắn                                                                                                                                                                                                      |
| 14  | Báo cáo reviewer phụ               | [-]        | Lượt này không dùng                                                                                                                                                                                                                                                  |
| 15  | Báo cáo trung thực                 | [x]        | Mục _Phạm vi_                                                                                                                                                                                                                                                        |
| 16  | Sau khi gộp                        | [-]        | Làm ngay sau khi gộp: so nội dung `dev`, mở PR ghi `merged-migrations.txt`. Kết quả ghi ở `DECISIONS`, `D01-23`                                                                                                                                                      |

## Đối chiếu

| Việc                               | Kết quả                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| 1. Ô tháng của kỳ ngắn             | Đúng. Kiểm trên 85.752 chuỗi ngày, 9 dạng, bằng một cách tính độc lập: không ô tháng nào sai |
| 2. Ca `VD-S16i`                    | Giữ được luật: bỏ lọc phòng, hoặc bỏ lọc Request, đều đỏ                                     |
| 3. Hai ca `VD-S6n`                 | Đúng, chặn ở 30 triệu và cho qua ở 15 triệu                                                  |
| 4. Mẫu ngày dạng chữ               | Hai ví dụ trong đề đúng. Còn một chỗ hở, mục dưới                                            |
| 5. Không đọc hết Request của phòng | Đúng, kết quả quyền không đổi                                                                |
| 6, 7. Mô tả API, câu thông báo     | Đúng                                                                                         |
| 8. Năm ca cho năm nhánh            | Có đủ                                                                                        |

## Chuyển sang gói câu chữ AI

Kỳ dạng chữ có số đứng sau: _Dec 15 – Dec 31, 2026 50.000_ bản trước nhận là kỳ ngắn, bản này không. Lý do: mẫu mới coi hai chữ số đứng sau là năm viết tắt, kể cả khi năm đã in đủ. Không nhận thì dòng đó được coi là dòng gói, như `dev` hiện nay. Không gặp lần nào trong 178 lượt đọc AI đã lưu. Ví dụ `VD-S11n`.

## Đột biến tự chạy

| Đột biến                                          | Ca bắt               |
| ------------------------------------------------- | -------------------- |
| Lấy tháng đầu khi khoảng vắt hai tháng            | `VD-S11m`            |
| Bỏ điều kiện có in năm                            | `VD-S11m`            |
| Đọc hai cách ra hai tháng mà vẫn lấy              | `VD-S11m`            |
| Hai tháng khác nhau thì lấy dòng đầu              | `VD-S11m`            |
| Không dùng tháng của khoảng                       | `VD-S11k`, `VD-S11m` |
| Bỏ điều kiện chép đúng từ tệp                     | `VD-S11d`            |
| Mượn tháng khi còn dòng gói                       | ca của việc 8        |
| Bỏ lọc phòng                                      | `VD-S16i`            |
| Bỏ lọc Request của lô                             | `VD-S16i`            |
| Tính mục đang chờ duyệt chi theo năm của lần kiểm | `VD-S6n`             |
| Bỏ mục đã xong khỏi nhóm đó                       | `VD-S6n`             |

## Phạm vi

- **Tự chạy trên đúng SHA:** 25 ca unit, 32 ca tích hợp, 11 đột biến, 85.752 chuỗi ngày, 18.000 hóa đơn sinh tự động và 178 lượt đọc AI đã lưu. Hai bộ sau giống hệt `dev`, nhưng **không có kỳ ngắn nào** nên chỉ chứng minh phần khác không bị ảnh hưởng.
- **Dựa vào CI:** kiểm kiểu, lint, gate, phần test còn lại.
- **Chưa làm:** gọi AI thật với hóa đơn mua ghế giữa kỳ; làm khi đo lại AI sau gói câu chữ.
