**CHƯA SẴN SÀNG giao Neon.** SPEC 1.2 tại `8b179df49` còn hai điểm chặn seed và một ca kiểm thiếu dữ kiện.

| Phát hiện cũ                                                                                                   | Xác nhận trên 1.2                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1 trái quyết định Owner                                                                                       | **Đã xử lý.** D21-11 duyệt miễn `MEMBER` cho admin đã khai còn làm việc. `ACTIVITY` và hồ sơ cũ giữ nguyên theo SPEC.                                                 |
| Hai Request kẹt MF-1, trưởng ITO vai `MANAGER`, R07–R09/R53, IT khác cấp ghế từ kho, gate tổ chức và ngân sách | **Đã hoãn theo §4.3.**                                                                                                                                                |
| Mất ca demo `NV-ITA2` và kỳ vọng chạy lại                                                                      | **Một phần.** §4.1 giữ `NV-ITA2` trong roster và chuyển ca `MEMBER` sang nhân viên thường. Prompt đã ghi `--continue` cùng DB, exit `2`. VD-7 vẫn dùng kỳ vọng 1.1.   |
| Phạm vi workspace và kỳ hiệu lực                                                                               | **Một phần.** Đã chốt toàn ứng dụng, hai nhánh liên kết và kỳ đang phục vụ hôm nay. VD-5 nhắc W4 ở kết quả nhưng thiếu đầu vào.                                       |
| Admin nghỉ, bị chặn hoặc mất vai, VD/MUT theo đường ghi, kiểu API, `DbTx`, cổng docs                           | **Đã xử lý.**                                                                                                                                                         |
| Pin tài liệu, allowlist và lệnh kiểm                                                                           | **Một phần.** Đã có log, CI chạy tay, đối chiếu SHA và chốt đọc sau khi PR tài liệu merge. `origin/dev` cục bộ vẫn chứa SPEC 0.1. Allowlist T2 còn thiếu test roster. |

**Sửa tối thiểu**

1. **Blocker · VD-7 (`SPEC.md:54`).** Bỏ kỳ vọng thuộc §4.3 khỏi VD-7. Kiểm nhân viên thường có evidence `MEMBER`, `NV-ITA2` vẫn có tên trong roster, không hoạt động, không có seat ChatGPT và không có evidence `MEMBER`. Chạy `--continue` trên cùng DB, kỳ vọng exit `2` và số bản ghi giữ nguyên.
2. **Blocker · Allowlist T2.** Roster hiện tại chưa có người thay thế thỏa điều kiện. Ghi rõ thêm một nhân viên thường đủ điều kiện vào cả bốn lượt Members, giữ `NV-ITA2`, và cho phép sửa `src/cli/seed/fixture/shared-demo-v5-chatgpt.spec.ts:27`, nơi khóa chính xác danh sách roster.
3. **Major · VD-5 (`SPEC.md:52`).** Khai báo W4 cùng ứng dụng nhưng chỉ nối qua kỳ nháp, chưa bắt đầu hoặc đã hết hạn. Kiểm loại admin tương ứng ở cả nhánh có dòng và nhánh thuê bao không dòng.

Đối chiếu tĩnh trên mã `8e28d5dc8`. Chưa chạy seed, test hoặc CI.
