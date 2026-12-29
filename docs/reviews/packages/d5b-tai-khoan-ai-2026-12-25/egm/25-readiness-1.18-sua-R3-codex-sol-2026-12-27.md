**Chưa giao được.** Còn các điểm **Required** dưới đây. Bản `origin/dev` cục bộ vẫn là SPEC 1.16 và chưa có prompt R3, nên điều kiện bắt đầu ở `PROMPT:9` chưa đạt theo dữ liệu hiện có.

### R-1 → R-9

| Mục | Kết luận |
|---|---|
| R-1 | Luật đã đóng. VD-101(c), (d) còn có thể xanh oan. |
| R-2 | Đóng. VD-102(c), (e) dùng mức C và phân biệt hai kết cục. |
| R-3 | Đóng điểm cũ. Điều kiện mới làm fixture VD-89(a), (b) thiếu dữ kiện. |
| R-4 | Đóng. VD-113 kiểm cả mở theo lịch và mở tay. |
| R-5 | Đóng. S3 sở hữu fixture chung và VD-105 kiểm đúng giao diện của từng hàm. |
| R-6 | Đóng ngân sách và thứ tự nhả khóa. VD-107(a) chưa bắt chắc thao tác lấy mục ra sớm. |
| R-7 | Đóng hai nhánh vé của lượt HTML. Thứ tự trả lỗi ở `refresh` còn hở. |
| R-8 | Chưa đóng. `uploadExit` sau gộp và mức của VD-110(c) còn hở. |
| R-9 | Đóng bốn vế đầu của MUT-63. VD-99(d) vẫn ghi bản nguồn. |

### Luật và bàn giao

- **Required — “Sửa VD-90(f)”** (`SPEC:745–746,774`). VD-89(a), (b) vẫn đòi tới bước đăng ký, nhưng fixture thiếu cả câu _Có_ lẫn dấu cùng lần ghi danh (`tests/test_r2_r3.py:67–132`). **Thay:** “Bổ sung bằng chứng cùng lần ghi danh cho VD-89(a), VD-89(b) và VD-90(f).”
- **Required — “Tập rỗng ⟹ `tool_not_allowed`, mã 2”** (`SPEC:760`). `tools_of_run` cũng trả rỗng khi liên kết sai hoặc máy hết quyền thu, nên xét rỗng trước sẽ che mã của cổng theo §14 khoản 10 (`SPEC:686`, `collection_policy.py:1353–1362`). **Thay:** “Sau bước kiểm tài khoản, trả lý do của cổng nếu lần ghi danh hoặc quyền thu đã đổi, và chỉ trả `tool_not_allowed` khi cổng còn cho thu nhưng tập của lượt rỗng.”
- **Required — “lần kiểm trước HTML chỉ quyết có đọc thêm”** (`SPEC:763`). Sửa riêng lần kiểm vẫn để nhánh bắt lỗi quanh bước HTML ghi đè `uploadExit` thành 2 (`desktop_worker.py:1205–1207`). **Thay:** “Sau khi chốt phần gửi, mọi nhánh của bước HTML, kể cả ngoại lệ, giữ nguyên `result`, `error`, `uploadExit` và `days` của phần gửi.”
- **Required — “`result` và mã thoát suy từ danh sách đã gộp”** (`SPEC:769`). App có thể trả mã 7 nhưng lưu `uploadExit: 0` từ lần cuối, vì broker ghi hai trường riêng (`desktop.py:1261–1267`, `desktop_requests.py:325–334,379–382`). **Thay:** “Khi lần cuối xong bình thường, tính lại `result`, `uploadExit` và mã thoát từ cùng danh sách `days` đã gộp, với `PARTIAL` là 7 và hai kết quả thành công là 0.”
- **Required — “VD-110 | C* … cấp lại quyền chạy bị lỗi”** (`SPEC:610,792`). Với grant hợp lệ và broker còn hoạt động, `issue_grant` luôn cấp vé; giả lỗi tại điểm này vượt mức C* (`desktop.py:774–795`, `desktop_requests.py:395–408`). **Thay:** “VD-110(a), (b) giữ C*; VD-110(c) dùng mức C, giữ app và broker thật, chèn lỗi đúng lúc cấp lại grant.”
- **Required — “bỏ phần R2 thêm ở `desktop_cli.py`”** (`SPEC:772`). Xóa nhánh đầu vẫn để đường ghi dự phòng ghi tệp nếu app trả `state_mismatch` sau kiểm tra ban đầu (`desktop_requests.py:224–225,649–654`, `desktop_cli.py:63–90`). **Thay:** “Bản EXE bỏ ghi trạng thái khi `state_mismatch` xuất hiện ở kiểm tra ban đầu hoặc được app trả về.”

### MUT-58 → MUT-63

`✓` nghĩa là VD được chỉ định bắt đúng vế khi đối chiếu tĩnh, theo thứ tự trong SPEC.

| MUT | Từng vế |
|---|---|
| 58 | ✓ / hở / hở / ✓ / ✓ |
| 59 | ✓ / ✓ |
| 60 | ✓ / ✓ / ✓ / ✓ / ✓ |
| 61 | hở / ✓ / ✓ / ✓ |
| 62 | ✓ / ✓ / ✓ / ✓ / ✓, nhưng S6 bỏ sót giao vế 5 |
| 63 | ✓ / ✓ / ✓ / ✓ / hở |

- **Required — MUT-58, “sau khi câu đang hiện đã đổi `consent_id`” và “câu còn ở chỗ hiện”** (`SPEC:783,801`). Ca (d) có thể bị từ chối do bản chụp cũng lệch. Ca (c) có thể xanh nếu câu bị lấy ra rồi đặt lại trước khi test kiểm (`desktop.py:1173–1187,1205–1234`). **Thay:** “VD-101(d) giao thông điệp cũ khi bản chụp của câu hiện vẫn hợp lệ và chỉ ID thông điệp lệch, còn VD-101(c) kiểm ngay tại lần so trên đĩa rằng câu vẫn ở chỗ hiện.”
- **Required — MUT-61, “xóa mục khỏi hàng trước khi ghi xong”** (`SPEC:789,804`). VD-107(a) chỉ kiểm sổ cuối, nên lấy B ra sớm rồi giữ trong biến để thử lại vẫn xanh (`account_refs.py:385–413`). **Thay:** “VD-107(a) kiểm B vẫn ở đầu hàng khi lần ghi bị từ chối và chỉ rời hàng sau khi ghi thành công.”
- **Required — MUT-62, “S6 … 62 vế 4”** (`PROMPT:28`). VD-110(b) bắt đúng vế 5, nhưng hàng giao việc chỉ ghi vế 4 (`SPEC:792,805`). **Thay:** “S6 phụ trách MUT-62 vế 4 và 5, lần lượt bằng VD-110(a) và (b).”
- **Required — MUT-63, “VD-99(d) … kiểm tập truyền vào bước kiểm tài khoản”** (`PROMPT:39`). VD-99 vẫn ghi bản nguồn, vốn không truyền `account_check`; test hiện tại cũng bỏ tham số này (`SPEC:456,714`, `__main__.py:550–555`, `tests/test_r2_r5.py:721–727`). **Thay:** “Chạy VD-99(d) qua worker của app và kiểm cả tập tới bước kiểm tài khoản lẫn `status_providers` của lần dựng lại.”

Chỉ đối chiếu tĩnh tại `8c4eb7a`. Chưa chạy test, đột biến, Python hay PowerShell của Tool, hoặc xác minh remote qua mạng.

