# Seat admin workspace — câu hỏi lại cho Owner (21/12/2026)

Ba vòng kiểm (EGM) cho thấy hướng A1 (thêm ô "hãng tính seat cho admin") khó làm đúng: hệ thống chưa biết tệp thành viên thuộc workspace nào, và Request không chọn được workspace. Điều phối đề xuất đổi sang phương án đơn giản hơn.

|                                                    | **S — không đổi code (khuyến nghị)**                                                                                           | **A1 — thêm ô ở workspace**                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Admin bị hãng tính seat                            | Admin gửi Request như nhân viên, phòng IT chịu tiền. Khi cấp, IT chọn đúng thuê bao của workspace (API đã có `subscriptionId`) | Như S, thêm cờ cảnh báo "admin chưa có quyền"                                                |
| Admin có tên trong tệp thành viên mà chưa có quyền | Hệ thống **mở hồ sơ** như mọi người — chính hồ sơ này là cảnh báo seat đang mất tiền                                           | Không mở hồ sơ nếu workspace khai _Không_ (dễ bỏ sót, xem điểm 2 trong `egm/00-TONG-HOP.md`) |
| Hãng không tính seat admin (vd. Figma View)        | IT khác (không phải chính admin đó, `QĐ-130e`) đóng hồ sơ **Báo nhầm** kèm lý do. Lần nhập sau hồ sơ có thể mở lại             | Không mở hồ sơ                                                                               |
| Số seat _Trống_ sai trong lúc chờ                  | Có, IT thấy qua hồ sơ đang mở                                                                                                  | Có, IT thấy qua cờ                                                                           |
| Việc phải làm                                      | Chỉ sửa Docs: bỏ phần seat admin ở `QĐ-121b`, chỉnh `QĐ-77d`, US-07-14 AC-3, US-13-08, SBF-08; đóng backlog #129               | Migration, API, FE, cờ, miễn trừ; còn 4 điểm chặn chưa giải                                  |
| Kịp 30/12                                          | Có                                                                                                                             | Khó                                                                                          |

Câu hỏi:

1. Chọn **S** thay A1? Khuyến nghị: **S**.
2. Tài khoản khẩn cấp có ô "chiếm seat" nhưng code không trừ (luật `QĐ-77d` nói trừ). Khuyến nghị: **giữ luật, ghi backlog**, IT đối chiếu số seat với hãng trước khi cấp. Phương án khác: đổi luật thành chỉ ghi nhận.
3. (Nếu S) có cần FE cho IT chọn thuê bao khi cấp không? Điều phối sẽ kiểm màn cấp của FE trước khi soạn việc cho FE.
