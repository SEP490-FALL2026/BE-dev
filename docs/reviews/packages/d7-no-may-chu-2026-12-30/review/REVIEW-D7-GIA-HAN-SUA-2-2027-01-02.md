# Review lượt sửa hai gói gia hạn (7C, Bảo), 02/01/2027, chiều

**Kết luận: CHƯA ĐẠT, còn một lỗi tiền do gói sinh ra.** Bảy việc của tin sửa đều làm đúng. Lỗi còn lại nằm ở ca SPEC chưa nói: bản nháp chưa có giá VND.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                  |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                           |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-gia-han` `b6428dec2af00762e941e89cff8bbba00a3d84d3`; phần sửa `a8ce38842..b6428dec2`, 15 tệp; đã gộp `dev` `167b668ad`, không xung đột                           |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết phần sửa và các tệp giá, dòng, kỳ, rà kho; subagent đọc hết tệp `src/` của trọn gói, trừ một tệp khai báo nhật ký chỉ đọc phần đổi. `prisma/` không đổi |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Không kỳ vọng nào bị sửa; so tên ca với `dev`: không mất, thêm 37                                                                                                           |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Bảy việc của tin sửa đều đã làm. GAP-9, GAP-10 duyệt; GAP-11 duyệt phần chu kỳ _Khác_, phần còn lại thay bằng `D02-11`                                                      |
| 6   | Kiến trúc, khóa                 | [x]        | Bỏ khóa `SHARE` không còn nơi gọi; thứ tự khóa giữ nguyên                                                                                                                   |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                    |
| 8   | Production wiring               | [x]        | Cả hai đường đưa bản nháp vào dùng (`PATCH`, `completions`) qua cùng một hàm                                                                                                |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới, không đổi quyền                                                                                                                                            |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 8 cái khác với bảy cái của coder: đỏ 4, sống 4. Mục 3                                                                                                                       |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53231063596` 11/11, nightly `53239088719` 11/11, gồm ba ngày nạp                                                                                                        |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`, chỉ đọc; phiên chính dựng lại cả hai lỗi trên Postgres thật, trên nhánh và trên `dev`. Không chạy chéo hãng                                       |
| 13  | Tra chéo                        | [x]        | Gộp thử với dữ liệu demo hai năm: lượt nạp thật xanh, 2 ca chạy, 2 ca chỉ dành cho 08/01 bỏ qua. Ba nhánh khác: không xung đột mã                                           |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-GIA-HAN-SUA-2-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                                                                        |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                                                       |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                                    |

## 1. Phải sửa

Chạy qua API thật, Postgres thật. Bản nháp GitHub 8 ghế, 4 USD:

| Ca  | Việc làm                                                           | `dev`     | Nhánh     | Đúng (`D02-11`) |
| --- | ------------------------------------------------------------------ | --------- | --------- | --------------- |
| A   | Điền một lần: trả tháng, ngày bắt đầu, giá 100.000 đ               | còn 4 USD | **mất**   | giữ             |
| B   | Đã có trả tháng, điền giá 100.000 đ                                | còn 4 USD | **mất**   | giữ             |
| C   | Ghi giá kỳ 100.000 đ và 4 USD, rồi điền trả tháng                  | còn 4 USD | **mất**   | giữ             |
| D   | Điền giá trước, chu kỳ sau                                         | còn 4 USD | còn 4 USD | giữ             |
| E   | Ghi 100.000 đ và 4 USD, sửa giá thành 130.000 đ khi chưa có chu kỳ | còn 4 USD | còn 4 USD | xóa             |

A và D là cùng dữ liệu, khác mỗi cách bấm lưu, mà ra hai kết quả. Mất 4 USD thì hóa đơn 4,2 USD không sinh phiếu lệch đơn giá, và mọi kỳ gia hạn sau cũng không có giá để so.

**Lỗi có sẵn, Owner chọn sửa luôn (`D02-12`):** đặt tối thiểu 5 ghế cho dòng nháp, sửa _tự gia hạn_ thì số 5 mất. `dev` cũng bị.

## 2. Đã thử cách sửa

Bản nháp chạy trên mã thật rồi trả worktree về sạch: năm ca A → E và số ghế tối thiểu đều đúng; 16 ca gia hạn, 459 ca unit của thuê bao vẫn xanh. Bản nháp vượt giới hạn độ phức tạp của ESLint nên không giao kèm.

## 3. Đột biến

| Đột biến                                                                   | Kết quả                        |
| -------------------------------------------------------------------------- | ------------------------------ |
| Điền lần đầu so giá kỳ thay cho giá tháng                                  | Đỏ `VD-N11i`                   |
| Khóa hợp đồng trước kỳ                                                     | Đỏ `VD-N12d`                   |
| Mang giá gốc dù đổi chu kỳ                                                 | Đỏ `VD-N11e`                   |
| Kỳ nháp thì nhảy qua, lấy người trống                                      | Đỏ `VD-N8g`                    |
| Dòng giá 0 không được điền giá, lúc sửa nháp và lúc đưa vào dùng (hai cái) | Sống ở unit: thiếu ca          |
| Bỏ số ghế tối thiểu khi sửa nháp                                           | Sống ở unit; `VD-N19b` sẽ bắt  |
| Điền lần đầu áp cho cả thuê bao đang dùng                                  | Sống; không dựng được bằng API |

## 4. Phạm vi

- **Tự chạy:** 26 ca của hai suite, 28 unit, 8 đột biến, sáu ca thử qua API trên hai bản, lượt nạp dữ liệu hai năm trên bản gộp.
- **Dựa vào subagent:** bảng mọi nơi đọc giá chung thay cho giá dòng. Không nơi nào tính sai tiền; chỉ màn thuê bao hiện giá chung 100.000 đ cạnh dòng 130.000 đ, như hành vi có sẵn.
- **Chưa làm:** lượt nạp ở mốc 08/01 trên bản gộp; chạy lại `seed-dates` sau khi gộp (C3b).
