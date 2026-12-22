# Đọc duyệt thiết kế: Đợt 5A và tài khoản khẩn cấp

Dành cho Owner. Đọc bài này trước, chỗ nào thấy sai thì mở đúng mục SPEC ở cột cuối. Muốn sửa: ghi số dòng (A3, K5…) và ý muốn đổi, gửi chat 24; SPEC sửa xong mới giao code.

**Mức tin cậy:** hai SPEC đã qua đủ vòng EGM và nhiều lượt đọc, lượt cuối đều 0 Critical. Phần sửa sau lượt cuối chỉ có điều phối soát lại. Chưa có dòng nào chạy thử, nên lúc code vẫn có thể phát sinh GAP.

## A. Đợt 5A — Tool gửi số lần dùng AI về hệ thống

SPEC: `packages/d5-tool-2026-12-21/SPEC-5A.md` bản 0.9.3. **5B** (đo theo tài khoản AI thay vì theo máy) chỉ nghiên cứu, không code (`D21-16`), nên Đợt 5 phải code đúng một gói là 5A.

| # | Hành vi sau khi làm xong | Mục |
| --- | --- | --- |
| A1 | Máy bị dừng thì Tool dừng **cả thu lẫn gửi**. Không hỏi được hệ thống thì không thu. | §1 P2, P3; §3.1 |
| A2 | Máy chưa ghi danh hoặc nhân viên chưa xác nhận: không đọc lịch sử thật, chỉ xem báo cáo mẫu. | P19 |
| A3 | Dừng thu có hiệu lực ngay ở lượt chạy mới; bộ ghi chạy nền dừng chậm nhất 15 phút. | P18 |
| A4 | Đổi người giữ máy: dữ liệu và credential của người cũ trong Tool phải xóa xong thì người mới mới ghi danh được. Lịch sử gốc của ứng dụng AI không bị xóa, nhưng không được đếm cho người mới. | P10; §3.3 |
| A5 | Lịch 17:00 hỏi từng lượt; nhân viên chọn "từ nay tự gửi" thì các ngày sau tự gửi, chỉ với công cụ đã chọn. | P9; §3.5 |
| A6 | Mất mạng: gửi bù tối đa 14 ngày. Log đã mất thì dựng từ phần còn lại và báo rõ ngày thiếu. | P3, P14; §3.4 |
| A7 | Hệ thống giữ **số lớn nhất từng nhận** của mỗi ngày. Ví dụ đã nhận 5 lần dùng, gửi lại 3 ⟹ vẫn 5. Đổi lại, nếu Tool từng đếm dư thì không sửa xuống được. | P20; §4.3 |
| A8 | Máy dừng rồi xác nhận lại: số đếm trước mốc mới không được nhận. Đang gửi dở mà mốc đổi thì Tool đếm lại một lần, không hỏi lại nhân viên. | §3.4, `D22-39` |
| A9 | Ngày có dữ liệu nhưng 0 lần dùng không tính là "đã dùng". | P7; §4.1 |
| A10 | Nhân viên dùng lại phần mềm sau khi có khuyến nghị thu hồi: hệ thống xét lại ngay khi máy gửi số mới. | P11; §4.2 |
| A11 | Gỡ cài đặt xóa credential và dữ liệu của Tool. | P15 |
| A12 | Tool bản cũ không gửi được nữa cho tới khi nâng cấp. | §4.3 mục 3 |

**Nên đọc kỹ:** §1 (hai mươi luật), bảng trạng thái ở §3.1, §3.5 (hộp hỏi nhân viên), §4.3.

## B. Tài khoản quản trị khẩn cấp chiếm seat

SPEC: `packages/emergency-seat-2026-12-21/SPEC.md` bản 0.9.2.

| # | Hành vi sau khi làm xong | Mục |
| --- | --- | --- |
| K1 | Tài khoản khẩn cấp có chiếm seat thì IT Admin phụ trách chọn thuê bao; seat *Trống* giảm 1 từ hôm nay. | §1 H1 |
| K2 | Thiếu seat ở bất kỳ ngày nào: từ chối, không tự mua thêm. | H2 |
| K3 | Tắt, đổi thuê bao hoặc xóa tài khoản: trả seat ngay, không cần tác vụ thu hồi. | H3 |
| K4 | Gia hạn: seat khẩn cấp đi theo sang kỳ mới cùng gói. Kỳ mới không có gói đó: kết thúc và báo IT. | H4 |
| K5 | Gia hạn mà kỳ mới thiếu seat cho người dùng cộng seat khẩn cấp: **chặn** ghi kỳ mới. | H5 |
| K6 | Dữ liệu cũ đã bật "chiếm seat" nhưng chưa chọn thuê bao: hiện nhắc chọn, **chưa** trừ seat. | H7 |
| K7 | Người giữ tài khoản nghỉ việc, bị chặn hoặc mất vai: vẫn giữ seat, hiện cảnh báo ở workspace và hồ sơ nghỉ việc; không chặn đóng hồ sơ. | H9 |
| K8 | Tiền tính vào kho dùng chung, không tính cho phòng nào. | H10; §7 |
| K9 | Sửa kèm: gia hạn hồi tố khi có người vừa đổi gói; treo khóa giữa gia hạn và bàn giao IT. | H12, H13 |
| K10 | Seed demo: thêm trưởng phòng IT, phòng nhỏ HCN không trưởng, hai Request của IT Admin; hai ca chờ trưởng phòng của MF-5 chuyển từ `NV-ITA2` sang hai người của HCN (`D22-43`). | §8 |

**Nên đọc kỹ:** §1 (H1–H13), §8 (seed, vì hiện ở buổi demo).
