# Review lượt sửa một gói gia hạn (7C, Bảo), 02/01/2027

**Kết luận: CHƯA ĐẠT, còn một lỗi do gói sinh ra và hai việc Owner chọn làm cùng.** Mọi việc trong tin sửa lượt một đều làm đúng.

| #   | Bước                       | Trạng thái | Bằng chứng                                                                                                                                           |
| --- | -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc               | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                    |
| 2   | Nhánh, base, SHA           | [x]        | `fix/d7-no-gia-han` `f3d4248bd82160ffda78f5c61a55af9cd2c7558b`. Phần sửa: 3 commit sau `7fbad4411`, cộng một lượt gộp `dev` chỉ xung đột ở `PLAN.md` |
| 3   | Đọc toàn bộ diff `src/`    | [x]        | Đọc hết phần sửa; một tệp mã đổi: `shared-pool-line-alert.service.ts`. Không có `prisma/`                                                            |
| 4   | Diff test, kỳ vọng bị sửa  | [x]        | So tên ca với CI của `dev`: không mất ca nào, thêm 20. `GAP-1` đổi tên thành `VD-N11h`, giữ kỳ vọng                                                  |
| 5   | Đối chiếu SPEC, GAP        | [x]        | SPEC 0.8 đủ. GAP-6 → GAP-8 duyệt. Ba ca SPEC thiếu đã hỏi Owner: `D02-1` → `D02-3`                                                                   |
| 6   | Kiến trúc, khóa            | [x]        | Không thêm phụ thuộc. Opus liệt kê mọi nơi khóa kỳ, dòng, hợp đồng: không thấy vòng khóa chéo                                                        |
| 7   | Migration                  | [-]        | Không có                                                                                                                                             |
| 8   | Chạy thật ngoài test       | [x]        | Một hàm dùng chung cho lúc mở và lúc soát, đều nằm trong lượt giờ                                                                                    |
| 9   | Bảo mật, quyền             | [x]        | Không route mới, không đổi quyền                                                                                                                     |
| 10  | Ít nhất 5 đột biến tự chạy | [x]        | 8 đột biến: 7 bị bắt; _chỉ đi một bậc_ sống ⟹ `VD-N8h`                                                                                               |
| 11  | CI, nightly đúng SHA       | [x]        | CI `53159481506` 11/11, nightly `53162096218` 11/11; nhật ký checkout ghi đúng SHA. Phải chạy lại sau lượt sửa                                       |
| 12  | Phản biện độc lập          | [x]        | Một subagent Opus, chỉ đọc (`D01-21`). Owner không chọn chạy chéo khác hãng                                                                          |
| 13  | Tra chéo module            | [x]        | `git grep` đúng SHA; gộp thử với `dev` `167b668ad`                                                                                                   |
| 14  | Báo cáo reviewer phụ       | [x]        | `REVIEW-D7-GIA-HAN-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                                                       |
| 15  | Báo cáo trung thực         | [x]        | Mục _Phạm vi_                                                                                                                                        |
| 16  | Sau khi gộp                | [-]        | Chưa gộp                                                                                                                                             |

## Phải sửa

| #   | Chuyện gì                                                                | Tự kiểm trên Postgres thật                                                                                     |
| --- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 1   | Bản nháp 4 USD chưa có chu kỳ trả; điền _trả tháng_ thì mất 4 USD        | Nhánh: `usd 400` ⟹ trống. `dev` `167b668ad`: vẫn 400. **Do gói này sinh ra**, vì SPEC chưa nói ca điền lần đầu |
| 2   | Sửa giá dòng bản nháp thành 130.000 đ rồi đưa vào dùng, giá về 100.000 đ | Cả nhánh và `dev` đều bị: **lỗi có sẵn**. Owner chọn sửa luôn                                                  |
| 3   | Kỳ sau còn nháp vẫn được tính là kỳ đang phụ trách                       | Đọc mã, chưa dựng ca. Chỉ xảy ra khi thuê bao không có ai giữ ghế                                              |

## Xử lý các điểm của báo cáo Opus

| Điểm             | Xử lý                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| PH-1, CH-1, CH-3 | Việc bắt buộc 2, 1, 3                                                                                                    |
| PH-2             | Mã đúng hơn câu SPEC; đã sửa câu ở SPEC 0.9                                                                              |
| PH-3             | Đúng: lượt trước điều phối ghi _không dựng được ca sai_ là thiếu; có ca ba giao dịch. Thêm `VD-N12d`                     |
| PH-4, PH-5, PH-7 | Việc nhỏ 6, 7                                                                                                            |
| PH-6             | Không làm: máy chủ sẽ xóa sạch và nạp lại, không còn bản ghi cũ                                                          |
| CH-2             | Không đổi mã. Nhắc khi review dữ liệu demo chặng 2: GitHub giá USD mà hóa đơn ghi VND thì nay mọi kỳ đều sinh phiếu lệch |
| CH-4             | Không đường nào sinh ra; bỏ                                                                                              |

## Phạm vi

- **Tự chạy trên đúng SHA:** 9 unit, 20 ca tích hợp, 8 đột biến, ba ca thử riêng (chuỗi nhiều kỳ: đúng; hai ca còn lại ở bảng trên).
- **Bản gộp thử với `dev`:** 45/45 ca của năm suite giá, hóa đơn, hợp đồng, rà kho; kiểm kiểu sạch.
- **Dựa vào subagent:** danh sách mọi nơi khóa và các cặp khóa chéo. Điều phối chưa dựng lại từng cặp trên Postgres.
