**Chưa giao được.** Bản 1.21 còn hai chỗ có thể làm sai khi triển khai HTML, một đường kiểm lịch có thể bị bỏ qua, và ba vế MUT chưa được cô lập. Đối chiếu mã Tool tại `c37e32d`.

| Mục | Đã đóng? | Lý do |
|---|---|---|
| R-2 | Một phần | Đã chốt mã 6 và lỗi HTML, nhưng W1 chưa giao rõ đường ghi cuối và luật bỏ qua HTML thiếu ca VD-118c. |
| R-3 | Có | W1 bắt buộc sửa cả bản nguồn lẫn bản ghi dự phòng EXE, giữ quyền ghi của broker. |
| R-4 | Một phần | Đã chốt điểm chèn lỗi và oracle dọn dẹp. MUT-64 vế 3 vẫn trỏ vào đầu ra app. |
| R-5 | Một phần | Đã chốt bản chụp và thời điểm đổi quyền. VD-133(c) có thể xanh nhờ phép so khác. |
| R-6 | Một phần | Đã tách hai loại dọn dấu. Chưa chốt việc kiểm lịch khi chưa ghi danh mà còn dấu cùng thư mục. |
| R-7 | Có | Chốt riêng `days` của từng slot trước khi đóng kênh, có oracle cho caller cũ và tệp trạng thái. |
| R-8 | Có | Giữ nhánh xin lại vé cũ và yêu cầu lọc cả snapshot đưa vào HTML. |
| R-9 | Một phần | Luật đã ràng buộc lần ghi danh gốc. VD-137(c) vẫn có thể xanh nhờ cổng từ chối sớm. |
| R-10 | Có | Đã chỉ rõ byte lỗi, thứ tự trả lý do của `refresh` và hai cảnh báo cần đối chiếu. |
| R-11 | Có | Đã giao ConPTY, worker con và phân quyền W1/W5, W3/W6. |

**Các câu cần sửa**

1. **Required** — “`__main__.py` (`scheduled-run`)” (`PROMPT-DOT-5-FIX-R4.md:24`). Lần từ chối ghi cuối nằm trong `local-report`. Mã 2 có thể là cổng từ chối hoặc lỗi dựng/ghi, còn hai hàm bọc bỏ mất thông tin phân biệt (`__main__.py:729–735,808–818`, `desktop_worker.py:636–660,667–693`). **Thay:** “W1 truyền riêng kết quả cổng từ chối ở lần ghi cuối của `local-report` tới `upload_main`, kể cả qua `_refresh_once`, để giữ `reportExit=0` cho ca bị chặn và dùng `2` cho lỗi dựng hoặc ghi HTML.”
2. **Required** — “không tạo báo cáo vì cổng không cho đọc thêm” và “app không báo gì về báo cáo” (`SPEC-DOT-5.md:815–816`). VD-118c cũng bỏ HTML khi 409 đã hủy snapshot rồi lượt kết thúc mã 6. Câu sau còn có thể làm xóa cảnh báo cũ trước khi có báo cáo mới (`desktop_worker.py:1282–1289,1331–1333`, `test_r10_quiet_tool_and_rebuild.py:516–517`). **Thay:** “`reportExit=0`, `report` rỗng khi bước HTML được bỏ qua theo cổng hoặc theo VD-118c, không phát cảnh báo mới và chỉ xóa cảnh báo cũ khi tạo được báo cáo.”
3. **Required** — “Mở app đọc được là không có lịch” (`SPEC-DOT-5.md:822,826`). App thoát khỏi bước kiểm khi chưa ghi danh và `schedule_root` cùng thư mục, nên banner suy từ dấu cũ có thể hiện mãi dù lịch đã bị xóa (`desktop.py:1920–1936,2317–2325`). **Thay:** “Khi mở bản EXE mà còn `schedule_root` hoặc `schedule_enrollment`, kiểm lịch cả khi chưa ghi danh và áp quy tắc dọn dấu theo kết quả đọc.”
4. **Required** — MUT-64 vế 3 trỏ `VD-131(a)` (`SPEC-DOT-5.md:852`). App có thể tính lại `code=0` từ payload dù worker thoát 2, còn bản nguồn chuyển nguyên mã worker (`desktop.py:682–701`, `__main__.py:561–576`). **Thay:** “MUT-64 vế 3 phải đỏ ở VD-131(d) khi `scheduled-run` bản nguồn trả mã tiến trình 2.”
5. **Required** — “rút Claude bên trong lần tính sẵn sàng” (`SPEC-DOT-5.md:841,853`). Nếu bỏ phép so sau `_ready()`, phép so consent trên đĩa vẫn có thể từ chối và hiện đúng câu báo (`desktop.py:1266–1285`, `collection_policy.py:1417–1424`). **Thay:** “Ở VD-133(c), chỉ xoay `consent_id` bên trong lần `_ready()` sau phép so đầu, giữ nguyên readiness và dữ liệu trên đĩa, rồi kiểm cú bấm bị từ chối có báo.”
6. **Required** — “như (b) nhưng lần ghi danh cũng đổi” (`SPEC-DOT-5.md:845,856`). Nếu fixture đổi cả thư mục trạng thái, cổng trả `state_mismatch` trước khi kiểm vé, nên bỏ phép so lần ghi danh vẫn có thể xanh (`collection_policy.py:838–850,1168–1174,1229–1232`). **Thay:** “Ở VD-137(c), thay A bằng B hợp lệ trong cùng thư mục trạng thái, giữ cờ và mốc, để cổng có thể cấp vé ghi cho B nhưng lần đọc C của A vẫn bị bỏ.”

**Đối chiếu MUT:** 64 đúng vế 1, 2, 4. 65 đúng vế 1, 2. 66 và 67 đúng cả ba vế. 68 đúng vế 1, 2, 3, 5. Ba vế còn lại có câu thay ở trên.

Chỉ xác nhận tĩnh, chưa chạy test hay đột biến.

