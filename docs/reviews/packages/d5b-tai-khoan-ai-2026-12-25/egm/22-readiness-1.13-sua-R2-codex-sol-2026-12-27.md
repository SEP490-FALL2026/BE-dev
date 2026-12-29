**Chưa giao R2.** SPEC 1.13 và prompt còn để coder tự quyết ở ba chỗ ảnh hưởng trực tiếp đến dữ liệu: kho nào được đọc khi dựng lại, lần đọc Codex nào phải giữ để gắn đúng người, và thư mục nào được phép thay lịch. Tôi soát bản trên đĩa và dẫn số dòng mã Tool tại `28cbb93`.

### Kiểm lại lượt trước

| Mã | Trạng thái | Điểm kiểm |
| --- | --- | --- |
| R-01 | Còn | Có tập đọc và hai ca VD-99(a), còn thiếu cách xử lý khi quyền của lượt hết hiệu lực ngay trước lần đọc bổ sung. |
| R-02 | Còn | Đã chốt thứ tự hàng đợi, còn thiếu đường nối và trường hợp vé bị từ chối vì công cụ ngoài lượt. |
| R-04 | Đóng | VD-99(b) tách thay đổi quyền công ty khỏi thay đổi lựa chọn tại máy. |
| R-05 | Còn | Ngoại lệ hiển thị tại máy vẫn có thể bị áp nhầm cho observer ghi sổ gắn lượt. |
| R-06 | Còn | Đã đưa script vào R3, còn thiếu cách truyền thư mục cũ vào lần kiểm cuối. |
| R-09 | Đóng | VD-92 buộc chạy gắn lại thật và gây lỗi đúng lần ghi. |
| R-10 | Còn | Có mốc chốt lần ghi danh, còn thiếu quy tắc khi chưa có liên kết hoặc gắn lại gặp lần ghi danh khác. |
| R-11 | Đóng | §14.2 bao cả hộp lỗi khởi động và lỗi chủ Windows. |
| R-13 | Còn | Đã có tên công cụ từ biên nhận, còn thiếu cách giữ qua lần xếp lại. |
| R-14 | Còn | Cổng cấp và nhận quyền hiện vẫn so với tập đầy đủ, có thể từ chối lượt xếp lại đúng luật mới. |
| R-15 | Còn | VD-98(c) vẫn có thể bắt coder bảo đảm `paused` sau khi mở lại dù dấu chưa ghi được. |
| R-17 | Đóng | VD-96(e) đã cố định thứ tự mở phiên, đọc A và đọc B. |
| R-18 | Đóng | Đã giao hai ca khóa SQLite và ca không xác định được chủ lịch. |
| R-19 | Còn | Chốt qua nửa đêm đã sửa, MUT-51(2) vẫn vướng cổng POST độc lập. |
| R-23 | Đóng | §14.11 đã buộc tính lại trước POST dù vé còn hạn. Phạm vi **đọc** khi dựng lại là R-25. |
| R-24 | Đóng | MUT-52 vế 4 đã thay cả ID lẫn bản chụp của cú bấm. |

### Điểm cần sửa trước khi giao

- **R-01 · Critical.** §14.10 viết “tập của lượt tính ngay trước lần đọc đó”. Hai nhánh dựng HTML truyền vé vào `local-report`, nơi còn có thể mở ảnh chụp Codex và sổ Claude, kể cả khi dùng lại dữ liệu đã thu. Chỉ tính lại danh sách công cụ sẽ bỏ sót ca đổi lần ghi danh, tạm dừng hoặc bỏ tự gửi. `desktop_worker.py:604–636,663–677,1081–1122`, `__main__.py:577–665`.  
  **Chữ thay đề xuất** — “Trước mọi lần đọc bổ sung để dựng HTML, kể cả khi dùng lại ảnh đã thu, kiểm lại cùng lần ghi danh, quyền thu và điều kiện tự gửi còn hiệu lực rồi mới đọc theo tập của lượt.”

- **R-02 · Critical.** §14.12 viết “bị từ chối ghi vì vé cũ”. Cổng có thể trả `tool_not_allowed` khi chỉ Claude bị bỏ chọn dù Codex vẫn thuộc lượt. Nếu coder chỉ giữ lần đọc khi gặp `verification_stale`, lần đọc B vẫn mất và lượt có thể bị gắn cho A. R5 cũng thiếu tệp chứa lời gọi nối bước kiểm EXE với worker. `account_refs.py:334–351`, `collection_policy.py:1187–1195`, `desktop_requests.py:710–714`.  
  **Chữ thay đề xuất** — “R5 sửa cả `desktop_requests.py` để dùng chung hàng lần đọc Codex và giữ lần đọc khi cổng từ chối vé, kể cả `tool_not_allowed` do công cụ ngoài lượt, rồi áp điều kiện phát lại của khoản 12.”

- **R-05 · Required.** §14.10 viết “cờ email chỉ chặn việc mở, ghi sổ để gắn tài khoản cho lượt gửi”. `local-report` vừa đọc dữ liệu hiển thị vừa gọi observer có thể ghi chính sổ dùng để gắn lượt ở lần gửi sau. Phân loại theo tên lệnh sẽ mở chốt ghi mà §6 và §13.17 yêu cầu giữ. `__main__.py:594–605,633–665`, `account_refs.py:326–351`.  
  **Chữ thay đề xuất** — “Giữ đọc hạn mức và ảnh chụp để hiển thị theo §6, còn observer ghi sổ gắn lượt luôn cần vé có cờ và cổng cho ghi, kể cả khi được gọi từ `local-report`.”

- **R-06 · Critical.** §14.5 yêu cầu script “kiểm bằng cùng khuôn ngay trước khi đăng ký”. Hiện `install()` nhận `previous_root`, còn script chỉ nhận `-StateDir`. Nếu script kiểm theo thư mục của chính nó, VD-90(d) và chuyển lịch từ thư mục cũ sẽ bị từ chối. Nếu chỉ tin kết quả kiểm trước đó của Python, `-Force` vẫn có thể đè lịch vừa bị thay. `desktop_schedule.py:99–124`, `scripts/install_schedule.ps1:1–5,27–28`, `setup.ps1:537–540`.  
  **Chữ thay đề xuất** — “Đường Python truyền `schedule_root` cũ đã đọc được vào script, đường gọi trực tiếp chỉ xét thư mục hiện tại, và script kiểm cùng khuôn ngay trước khi đăng ký, chỉ dùng ghi đè khi lịch khớp một trong các thư mục được truyền.”

- **R-10 · Required.** §14.9 viết “lần ghi danh chốt lúc nhận yêu cầu, trước bước gắn lại”. Chuyển nguyên chỗ đọc binding lên trước sẽ lấy EID rỗng khi bản nguồn chuyển thư mục hợp lệ. Ngược lại, lấy lại EID sau khi gắn có thể nhận nhầm lần ghi danh mới vì `rebind_if_needed()` lấy EID từ thư mục trạng thái. `__main__.py:389–417,466–498`, `enrollment.py:1431–1443,1480–1526`.  
  **Chữ thay đề xuất** — “Bản nguồn chốt thư mục trạng thái và EID từ binding hợp lệ hoặc trạng thái đã xác minh ở `--state` khi thiếu binding, rồi trả `binding_mismatch` trước khi gọi worker nếu sau gắn lại EID khác.”

- **R-13 · Required.** §14.4 viết “lượt tự gửi cùng lần ghi danh kết thúc thì bỏ các công cụ đó khỏi câu”. App có nhánh xếp lại rồi trả sớm. Nếu Claude đã được nhận ở lần chạy đầu nhưng lần chạy lại không còn ngày Claude để gửi, lấy danh sách chỉ từ worker cuối sẽ giữ nhầm câu hỏi. Câu hỏi mới cũng có thể bị gắn EID mới nếu dùng `enqueue()` hiện tại. `desktop.py:1215–1259`, `desktop_requests.py:204–248`.  
  **Chữ thay đề xuất** — “Giữ hợp tên công cụ đã được nhận qua mọi lần thử của cùng lượt và giữ EID gốc khi xếp câu hỏi lại, rồi trừ các tên đó khỏi các câu hỏi còn chờ trước khi tạo câu mới.”

- **R-14 · Required.** §14.14(b) viết “tập đã duyệt giữ riêng với vé và `epoch` cấp lại”. Sửa riêng hàng đợi vẫn có thể làm lượt {Codex} bị `consent_changed` khi Claude vừa được cấp lại và đã có trong `autoSend`: cổng hiện tính tập đầy đủ rồi đòi bằng tập cũ, cả khi app cấp quyền lẫn khi worker nhận quyền. `desktop.py:778,893–912`, `collection_policy.py:1387–1392`, `desktop_requests.py:456`.  
  **Chữ thay đề xuất** — “Ở lượt tự gửi xếp lại, R6 sửa cả cổng cấp và nhận quyền để chỉ so sau khi chặn tập hiện hành bằng tập đã duyệt của lượt cũ.”

- **R-15 · Required.** VD-98(c) viết “lưu lỗi thì không gắn lại; mở lại app, lịch ra `paused`”. Nếu đĩa vẫn ghi `false`, đóng app sau lần lưu lỗi sẽ làm mất dấu trong RAM. Ở ca (d), đường gắn lại hiện nạp lại `true` từ đĩa và có thể làm lần lưu kế tiếp ghi `true` thay cho yêu cầu _Tiếp tục_. `desktop.py:1159–1161,2362–2366,2444–2449`, `enrollment.py:1491–1499`.  
  **Chữ thay đề xuất** — “VD-98(c) chỉ mở lại sau khi đã ghi được `paused=true`, còn ca (d) giữ yêu cầu ghi `false` qua bước gắn lại và cho lịch chạy sau khi ghi thành công.”

- **R-19 · Required.** Prompt dòng 73 viết MUT-51(2) “phải đỏ ở số POST hoặc thân POST”. Đột biến tại bước tra sổ có thể làm lần dựng cũ đi tiếp, rồi vẫn bị cổng POST độc lập chặn. Ép đỏ ở POST buộc coder đổi thêm cổng khác. `be_uploader.py:414–444,627–677,943–950`.  
  **Chữ thay đề xuất** — “MUT-51(2) phải đỏ khi lần dựng cũ tiếp tục sau khi cổng tra sổ từ chối, kể cả khi cổng POST vẫn chặn.”

- **R-25 · Critical.** §14.11 viết “bỏ thân cũ, dựng lại”; VD-99(d) chỉ đòi “lô kế chỉ có Codex” và hàng R5 thiếu chính ca (d). `upload()` có thể thu hẹp danh sách dùng để chọn ngày và dựng lô, trong khi cấu hình đọc vẫn lấy vé và `selected` cũ. Như vậy lô kế đúng nhưng kho Claude vẫn bị đọc. `be_uploader.py:490–502,573–582,739–791`, `desktop_worker.py:952–1012`.  
  **Chữ thay đề xuất** — “R5 gồm VD-99(d), và tập vừa thu hẹp phải lọc cả bước kiểm tài khoản, nguồn lịch sử, đọc trạng thái và thân POST trước khi dựng lại.”

- **R-26 · Required.** §14.5 viết thấy EXE trỏ đúng thư mục thì “ghi `schedule_root` hiện tại và câu trả lời _Có_”. Điều kiện này cũng đúng khi vừa gỡ ghi danh, xóa lịch thất bại và mở app lại. Khi đó §13.15 và VD-78 cần giữ đường bấm _Không_ để xử lý lịch sót, thay vì khôi phục câu trả lời _Có_. `desktop.py:1657–1667,2010–2043`, `enrollment.py:1354–1359`.  
  **Chữ thay đề xuất** — “Chỉ khôi phục câu trả lời _Có_ khi lịch EXE trỏ đúng thư mục cài và thư mục trạng thái của liên kết ghi danh hiện tại.”

- **R-27 · Required.** VD-74(b) đòi `codex_login_required`, còn Prompt R7.9 đòi `codex_quota_missing_signed_out` và đặt SPEC cao hơn prompt. Coder theo luật cứng phải dừng hỏi hoặc sửa mã sản phẩm để tạo một mã lỗi mới. `desktop_accounts.py:14,306`, `desktop_errors.py:20,31,119`.  
  **Chữ thay đề xuất** — “Trong cột _Thì_ của VD-74(b), dùng `codex_quota_missing_signed_out`.”

**Phần chưa đọc hoặc chưa xác minh** — Chưa rà toàn bộ mã BE, PLAN và toàn bộ bộ test Tool. Kết luận về VD và MUT dựa trên đọc tĩnh. Không chạy test, Python, EXE hay Task Scheduler, không sửa tệp và không đổi trạng thái Git.