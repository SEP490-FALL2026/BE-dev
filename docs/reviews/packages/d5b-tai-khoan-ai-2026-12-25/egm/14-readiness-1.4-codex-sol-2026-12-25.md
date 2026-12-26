## Kết luận: chưa sẵn sàng giao Neon

PROMPT hiện dừng ngay ở điều kiện đầu vào. `origin/dev` cục bộ tại `f40d30661` có mã BE đúng revision, nhưng thiếu gói Đợt 5 bản 1.4 và `PATCH-R10.diff`. Ngay cả khi cấp đúng bộ tài liệu, hai điểm **Critical** vẫn cần đóng trước khi chạy test hoặc triển khai: đường test EXE chạm Task Scheduler thật, và đường tạm dừng có thể để mất dấu dừng đã ghi hoặc tiếp tục gửi khi ghi lỗi.

Tôi đã đối chiếu `src/`, `prisma/`, `test/` với `origin/dev` cục bộ và xác nhận worktree `tool-5a` sạch tại `98e45fe`. Trong dẫn chứng bên dưới, `SPEC`, `PLAN`, `PROMPT` là ba tệp `*-DOT-5.md`; `A/` là `fix11/ai_collector/`; `T/` là `r9/tests/`. Hai cây Tool đều thuộc `D:/FPT/FALL2026/.dev/tool-r9-review/`.

## 1. Đối chiếu S-1 → S-18 của báo cáo 13

| Điểm | Kết quả trên 1.4 |
|---|---|
| S-1 | **Đóng phần JSON.** Có `excluded`, danh sách đã sắp xếp và từ chối payload sai kiểu. Còn hai nghĩa về tập đồng ý và thứ tự loại công cụ. S2-1. |
| S-2 | **Đóng lỗi `latest_upload` của `scope`.** L3a đã giữ cách ghi cũ cho lượt gửi thường. Còn phụ thuộc ngược ở test chạy worker và một test cũ bị đổi chữ ký RPC. S2-2. |
| S-3 | **Đóng nhánh tự xếp lại khi đổi người ghi danh.** Kết quả mới vẫn vướng cổng ghi trạng thái của ghi danh cũ. S2-3. |
| S-4 | **Đóng lựa chọn hàm cho bản nguồn.** Luật `check_cached` và nhánh xác minh lại đã rõ hơn. Còn thiếu cách nối lý do cổng trên EXE và cách kiểm sẵn sàng trên bản nguồn. S2-4. |
| S-5 | **Đóng ca nạp tệp hỏng thông thường.** Còn đường ghi lỗi khi bấm dừng và đường xóa trước, khôi phục sau khi gắn lại. S2-5. |
| S-6 | **Đóng điều kiện `previous_root` của `install`.** PLAN chưa giao bước gọi hàm lúc mở app và cập nhật hai tệp sau kết quả. S2-6. |
| S-7 | **Đóng.** L3b giới hạn nhánh mới cho `consent != None`; U1 chỉ rõ ngoại lệ khi cờ email đổi với `consent=None`. `PLAN:520,618`. |
| S-8 | **Đóng.** Từ chối ở `authorized_worker_main`, giữ kiểm tra cũ ở broker khi payload thiếu `RunConsent`, chỉ bổ sung payload cho test được nêu. `PLAN:513`. |
| S-9 | **Đóng.** F6 thống nhất cách ghi hai đầu khoảng và cho chuyển các test cũ sang ô tóm tắt. `PLAN:67–70`, `SPEC-5A:1107`. |
| S-10 | **Đóng phần không tự tạo yêu cầu cập nhật khi app đang dừng.** Đường khởi động lạnh vẫn chủ động hiện cửa sổ. S2-7. |
| S-11 | **Đóng điều kiện `selection_pending`.** Cách khởi chạy setup vẫn có thể kiểm hoặc cài công cụ ngoài tập của lượt. S2-8. |
| S-12 | **Đóng kịch bản nâng cấp ở giữa cửa sổ.** `fix11` đã xét theo tệp, kể cả khi nguồn là `ready`. Còn lỗi biên với tệp cũ kéo dài. S2-11. |
| S-13 | **Đóng.** Tiêu đề, trạng thái và lịch sử của SPEC-5A đều ghi 0.9.20. `SPEC-5A:1,5,498`. |
| S-14 | **Đóng.** VD-116b(b) đã chốt xóa sau lúc liệt kê và trước khi đến lượt đọc. `SPEC-5A:1119`. |
| S-15 | **Đóng ba điểm triển khai.** Có ngoại lệ chạy xóa cùng thao tác gỡ ghi danh, có hàm rỗng khi uninstaller đã xóa lịch, và giữ `_SCHEDULE_OWNER`. Ngoại lệ cho test EXE vẫn mở đường tới lịch thật. S2-13. |
| S-16 | **Đóng về kỳ vọng test.** Hai tệp được phép sửa ở `PLAN:571`; đưa chúng vào dòng **Tệp** tại `PLAN:563` để danh sách tệp khớp bước làm. |
| S-17 | **Đóng ca 409 ở lô đầu.** Bản vá xét `window_retries` và có VD-119(b2). Phạm vi bắt lỗi vẫn rộng hơn tên lỗi được trả. S2-12. |
| S-18 | **Đóng việc chỉ đích danh hai chỗ ghi thiếu `error`.** Còn chỗ kết quả bị rơi trước khi tới broker, cùng phép kiểm chữ ký ở test cũ. S2-2, S2-10. |

## 2. Phát hiện và chữ thay

### S2-1 — Required — Tập được đồng ý và tập được chạy vẫn dùng chung một nghĩa

**Vị trí và ca.** VD-53i(a) bắt đầu với `autoSend={Codex, Claude}`, ảnh chụp cho biết Claude chưa sẵn sàng. `PLAN:458,469,500–501` cho lưu `RunConsent.tools={Codex}` và trừ `excluded`, nhưng `SPEC:441,447` gọi `autoSend.tools` là tập đã đồng ý và đòi so với “tập lúc xếp hàng”. Nếu so trước khi loại Claude, hoặc tạo lại cả `epoch` khi loại Claude, coder lần lượt có thể hủy nhầm lượt hoặc bỏ qua lần kiểm lại quyền. `A/desktop_requests.py:299–319,466–470` cho thấy broker và worker chỉ có payload được cấp để phân biệt hai việc.

**Chữ thay — SPEC khoản 1 và PLAN L3a.**

> Với lượt tự gửi, `autoSend.tools` đang lưu là tập được phép theo lời đồng ý. `RunConsent.tools` là tập dự kiến chạy, sau khi giao với lựa chọn và quyền hiện tại, rồi trừ `excluded`. Khi phép kiểm sẵn sàng loại thêm công cụ, chỉ thu hẹp `tools` và thêm vào `excluded`. Giữ `enrollment_id`, `epoch` và loại lượt. Nếu kiểm lại thấy `epoch` đã đổi, dùng đúng nhánh xếp lại một lần của khoản 1.

### S2-2 — Required — L3a chưa thể xanh độc lập, và đổi chữ ký làm đỏ test cũ

**Vị trí và ca.** `PLAN:495` giao VD-53i và VD-53k ở L3a qua đường lịch và worker thật. Worker hiện chỉ truyền `agents=names`; `upload_main` chưa nhận `consent`. Phần nối quyền và tập thu nằm ở L3b (`PLAN:511–519`, `A/desktop_requests.py:469–494`, `A/desktop_worker.py:757`). Nếu thêm từ khóa `from_schedule` vào `request_main`, hai hàm giả còn nhận đúng hai tham số tại `T/test_schedule.py:121–129` và `T/test_r1_mut37_coverage.py:85–93` cũng sẽ đỏ. Riêng test đóng ghi danh giữa lượt có thể xanh giả nếu worker chưa từng được gọi (`T/test_r1_mut37_coverage.py:69–78`).

**Chữ thay — PLAN L3a/L3b.**

> L3a kiểm broker, ba chỗ chờ, tập trong quyền chạy và số lần cấp quyền với worker giả. L3b chạy đủ các ca C của L3a qua `authorized_worker_main` và `upload_main` trước Điểm dừng 2.0. Khi đổi chữ ký `request_main`, cập nhật hai hàm giả ở `test_schedule.py` và `test_r1_mut37_coverage.py`, giữ kỳ vọng. Ca đóng ghi danh giữa lượt phải xác nhận hàm giả đã chạy.

### S2-3 — Required — `binding_mismatch` có thể trả cho người gọi nhưng không vào tệp

**Vị trí và ca.** VD-53e(c) đổi từ ghi danh E1 sang E2 trước khi nhận quyền cấp lại. `SPEC:477` yêu cầu ghi `binding_mismatch` kèm `days` nếu có. Broker vẫn giữ `_meta` của E1 và gọi `may_record` trước khi ghi (`A/desktop_requests.py:145–146,201–234`). Cổng từ chối ngay khi binding thuộc E2 (`A/collection_policy.py:1152–1167`). Đổi `_meta` sang E2 để ghi được sẽ đưa kết quả của E1 vào trạng thái E2.

**Chữ thay — dòng `binding_mismatch` của bảng và VD-53e(c).**

> Trả `binding_mismatch`, mã 2 qua kết quả của yêu cầu cũ, giữ `days` đã nhận trong kết quả đó. Sau khi binding đổi sang ghi danh khác, giữ nguyên cổng `may_record`. Không ghi kết quả của ghi danh cũ vào `scheduled-upload-status.json` của ghi danh mới. VD-53e(c) kiểm phản hồi terminal của broker và tệp của ghi danh mới không bị ghi đè.

### S2-4 — Required — Hai đường lịch chưa có đủ bước kiểm cổng và sẵn sàng

**Vị trí và ca.** `SPEC:454–467,484`, `PLAN:530–532`. Bản nguồn có `autoSend={Codex, Claude}` và Claude đăng xuất. Làm đúng L3c chỉ đưa thêm `consent` vào `upload_main`; đường nguồn chưa truyền `account_check`, và `_account_block(None)` cho qua. Trên EXE, nếu broker từ chối trước khi xếp hàng, `request_main` thay lý do bằng `control_ui_unavailable_or_request_rejected`. Chỉ thêm chép `error` vẫn ghi sai lý do ở đường đó. `A/__main__.py:340–346`, `A/desktop_worker.py:663–671`, `A/desktop_requests.py:111–131,433–456`.

**Chữ thay — PLAN L3c.**

> Chốt đường bản nguồn dùng cùng kiểm sẵn sàng theo từng công cụ ở khoản 3. Sau vé mới và trước khi mở kho, chạy kiểm CLI/tài khoản trên tập của lượt, áp một lần kiểm lại và truyền tập còn lại cùng `skippedTools`. Với EXE, lỗi từ cổng trước khi xếp hàng phải đi nguyên mã lý do và mã thoát qua RPC/CLI. Khi máy không `ACTIVE`, dùng kết quả xác minh nền trước khi tạo yêu cầu hỏi. Test riêng bản nguồn có một tài khoản đăng xuất và EXE bị từ chối trước khi xếp hàng.

### S2-5 — Critical — Ghi tạm dừng thất bại vẫn để lại đường gửi

**Vị trí và ca.** `SPEC:452,488`, `PLAN:476,533`. Lan bấm dừng giữa hai lô; `desktop-state.json` đang bị giữ. `_save()` chỉ ghi log, `set_paused()` vẫn đổi bộ nhớ, còn worker kiểm đĩa vẫn thấy `false`. Khi chuyển thư mục, PLAN bảo xóa tệp rồi ghi lại sau khi gắn xong. Nếu lần ghi lại lỗi hoặc gắn lại dừng giữa chừng, lần mở sau sẽ đọc “không có tệp” thành không dừng. `A/desktop.py:1447–1449`, `A/desktop_worker.py:151–174`, `A/enrollment.py:1472–1494`.

**Chữ thay — PLAN L2/L3c.**

> Khi ghi tạm dừng lỗi, trả lỗi về app, khóa duyệt lượt lịch trong bộ nhớ, dừng tiến trình tự gửi đang chạy và thử ghi lại ở nhịp kế. Với gắn lại cùng lần ghi danh, bảo toàn dấu dừng qua bước dọn runtime, kể cả khi gắn lại thất bại. Chỉ cho lịch chạy tiếp khi đã xác nhận đọc được trạng thái sau gắn lại. VD-53d và VD-53j kiểm thêm lỗi ghi ở hai điểm này.

### S2-6 — Required — `schedule_root` mới có bước nạp, chưa có bước chuyển lịch

**Vị trí và ca.** VD-55b(a) chuyển nguyên thư mục cài, kèm `.runtime`. Gắn lại giữ `desktop-preferences.json` nhưng xóa câu trả lời `SCHEDULE`. `PLAN:539,554–558` cho nạp `schedule_root` và cho `install` nhận `previous_root`, song chưa giao ai nối hai việc và ghi lại _Có_. VD-55b(b) còn cần xóa câu trả lời cũ nếu phép kiểm ra `other`, kể cả khi việc gắn lại chưa xóa tệp đó. `SPEC:499,541`, `A/enrollment.py:13–23,1472–1491`, `A/desktop.py:118–158,1120–1139`.

**Chữ thay — PLAN L3d.**

> Sau khi gắn lại và nạp preferences, nếu có `schedule_root` khác gốc hiện tại, đưa việc kiểm chủ lịch và chuyển lịch vào cùng đường nền của `SCHEDULE`. `owner(old)==ours` thì gọi `install(new, bound_state, previous_root=old)`. Chỉ sau thành công mới ghi lại `SCHEDULE=yes` và `schedule_root=new`. `owner(old)` là `none` hoặc `other` thì đưa câu trả lời về chưa trả lời và bỏ khóa gốc cũ. Lỗi thao tác thì báo và giữ gốc cũ để thử lại. VD-55b dựng bằng cách chuyển cả `.runtime` và nạp lại hai tệp từ đĩa.

### S2-7 — Required — App đóng, lịch chạy lúc tạm dừng vẫn bật cửa sổ

**Vị trí và ca.** `PLAN:503` bỏ `_request()` lúc tạm dừng. Đường lịch khi app đóng vẫn vào `_start_ui()`, truyền `--show`, và constructor vẫn gọi `panel.show()` riêng. VD-53h(a) có thể xanh nếu chỉ đo số yêu cầu chờ, dù người dùng vẫn thấy cửa sổ. `SPEC:488,534`, `A/desktop_requests.py:363–369,421–425`, `A/desktop.py:152–158`.

**Chữ thay — PLAN L3a và VD-53h(a).**

> Truyền dấu khởi động từ lịch tới app. Khi app được mở từ lịch và đang tạm dừng, bỏ cả yêu cầu cập nhật mặc định và thao tác hiện bảng điều khiển, nhưng vẫn trả `paused` cho yêu cầu lịch. Ca app đóng kiểm cả hai: không có yêu cầu chờ hỏi và bảng không được hiện.

### S2-8 — Required — Setup ngoài tập vẫn chặn lượt có `scope` hoặc lượt tự gửi

**Vị trí và ca.** VD-53k(a) hỏi riêng Claude, Codex chưa đăng nhập. `_ready()` vẫn đòi `setup.ready` chung và đúng toàn bộ `self.agents`; L3a chỉ bỏ hai điều kiện đó một cách rõ ràng cho lượt tự gửi. Khi lượt tự gửi cần kiểm lại dù `selection_pending`, `_start_setup()` vẫn cấp `self.agents` và gọi `start()` mặc định, có thể cài CLI ngoài tập. `PLAN:499–502`, `A/desktop.py:336–341,371–379`, `A/desktop_jobs.py:27–35`, `A/desktop_setup.py:632–640`.

**Chữ thay — PLAN L3a.**

> Dùng kết quả `ready_tools` trên đúng tập của lượt cho cả lượt có `scope` và lượt tự gửi. Hai loại này bỏ `setup.ready` tổng và phép so với toàn bộ `self.agents`. Lần kiểm lại dành cho lịch chỉ chạy kiểm trên tập của lượt, không cài CLI. Lượt hỏi thường giữ điều kiện hiện tại. VD-53k(a) dựng `setup.ready=False` vì Codex, với hàng CLI và tài khoản Claude sẵn sàng.

### S2-9 — Required — Hạn 10 phút chưa có cách tính và có thể thua hạn của CLI

**Vị trí và ca.** Một lượt khác chạy 15 phút. Sau đó lượt lịch chờ đăng nhập thêm 10 phút. Theo `SPEC:463`, 15 phút đầu không tính. Nhưng `request_main` mặc định chỉ đợi 1.200 giây rồi trả 3 và tách khỏi broker. Lượt lịch có thể kết thúc đúng trong app nhưng người gọi đã nhận mã khác. PLAN cũng chưa nói lần ghép lịch hoặc xếp lại có đặt lại đồng hồ không. `PLAN:496–506`, `A/desktop_requests.py:417,439–448`.

**Chữ thay — SPEC khoản 3 và PLAN L3a.**

> Tính 600 giây bằng đồng hồ đơn điệu của app, cộng thời gian lượt tự gửi ở hàng đợi mà không có lượt khác đang chạy. Ghép thêm người gọi hoặc xếp lại cùng yêu cầu giữ số giây đã chờ. Mặc định đường lịch chờ kết quả terminal của broker. Nếu người gọi đặt `--wait-seconds` ngắn hơn, CLI được tách với mã 3 như hiện tại và broker vẫn ghi kết quả cuối. VD-53g(d) dùng đồng hồ giả, có ca chờ qua một lượt khác rồi mới bắt đầu tính 600 giây.

### S2-10 — Required — Một số trường kết quả rơi trước broker

**Vị trí và ca.** Trong VD-53i, `_finish_run` chỉ lấy `reportExit`, `uploadExit`, `result`, `days`, `missing` từ JSON worker. Thêm `skippedTools` ở `finish` và `_persisted_terminal` không đưa trường đó lên ô tóm tắt, vì chính `_last_upload_summary` cũng chỉ giữ ba khóa. VD-53d(c) cần `result=paused` hoặc `auto_send_off`; `UploadStop` hiện chỉ điền `error`, và không tự điền `result`. `PLAN:505,519,531`, `A/desktop.py:398–415`, `A/desktop_worker.py:911–915,988–998`.

**Chữ thay — PLAN L3a/L3b.**

> App ghép `skippedTools` của yêu cầu vào kết quả terminal trước khi gọi broker và trước khi dựng ô tóm tắt. Chép `awaitingTools` nếu đường tương ứng trả trường đó. Với `UploadStop` do `paused` hoặc `auto_send_off`, điền `result` theo bảng khoản 4, giữ `days` đã nhận và mã thoát. VD-53i và VD-53d(c) phải đọc tệp do broker ghi và nội dung màn điều khiển.

### S2-11 — Required — Giới hạn 400 ngày có thể làm mất chính 14 ngày cần bảo vệ

**Vị trí và ca.** Theo `SPEC-5A:1097`, một tệp Codex cũ mở hơn 400 ngày trước rồi dùng lại hôm nay, chỉ chứa lượt bị bỏ qua, phải làm các ngày giao với cửa sổ thành `PARTIAL` nếu có 0 lượt. `fix11` đi từ ngày tên tệp về phía ngày sửa và dừng sau 400 ngày. Tệp mới khác có lượt đếm được làm nguồn `ready`; các ngày gần hôm nay bị bỏ ngoài `uncounted_days` và có thể thành `COVERED` 0. `A/validation.py:627–634`, `A/be_batch.py:63–64,88–96`, `PATCH-R10.diff:304–311`.

**Chữ thay — PLAN F3.**

> Với từng tệp đủ điều kiện, lấy giao của khoảng ngày tên tệp–ngày sửa với cửa sổ báo cáo **trước** khi thêm vào `uncounted_days`. Giới hạn kích thước trên các ngày có thể xuất hiện trong báo cáo. Thêm ca mở tệp hơn 400 ngày trước và dùng lại trong cửa sổ, có một tệp mới đếm được trong cùng kho.

### S2-12 — Required — `rebuild_failed` đang bắt cả lỗi ngoài lần thu lại

**Vị trí và ca.** VD-119(b2) đúng đường: 409 ở lô 1 tăng `window_retries`, rồi lỗi SQLite trong lần thu thứ hai ra `rebuild_failed`. Nhưng điều kiện `if not all_day_results and not window_retries: raise` cũng đổi một ngoại lệ phát sinh sau khi có biên nhận, **chưa từng có 409**, thành `rebuild_failed`. Nó cũng bao cả phần hỏi lại phiên, thay vì chỉ đoạn thu lại. `SPEC-5A:1103–1105`, `A/be_uploader.py:609–652`, `PATCH-R10.diff:76–84`.

**Chữ thay — PLAN F4.**

> Ánh xạ ngoại lệ của bước thu lại sau 409 sang `rebuild_failed`, kể cả khi chưa biên nhận nào. Khoanh `try` ở bước dựng/thu lại. Giữ lý do đã phân loại của cổng, lỗi hỏi phiên và lỗi ghi trạng thái. Mọi kết thúc sau khi có biên nhận vẫn mang `days` và `missing` theo khoản 4–5.

### S2-13 — Critical — Môi trường giả chưa bao được tiến trình con và lịch thật

**Vị trí và ca.** `PROMPT:42`, `PLAN:73,552,576,590,666,733`. Test EXE R10 chạy trước L3d. Bộ gỡ EXE gọi PowerShell đọc thư mục Task Scheduler thật qua COM, kể cả khi sau đó nó bỏ qua lịch khác gốc. Guard Python chạy trong tiến trình cha, còn `hid.py` chỉ tạo desktop ẩn. Đổi `HOME` và `USERPROFILE` cũng chưa đủ cho mọi đường EXE, vì một số đường tìm hồ sơ qua Windows Known Folder. `T/_profile_guard.py:121–135`, `T/test_desktop_uninstall_frozen.py:55–57,102,193`, `A/desktop_uninstall.py:163–183,521,593`, `A/context.py:25–46`, `5a-t-r9/hid.py:12–20`.

**Chữ thay — thay khối An toàn và dẫn chiếu từ mọi Điểm dừng Tool.**

> Áp môi trường giả từ F1 cho test, demo và mọi tiến trình con. Mỗi tiến trình dùng gốc cài, `.runtime`, StateDir và kho hãng tạm, cùng FakeBe hoặc loopback. Đặt rõ `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `HOME`, `USERPROFILE`, `LOCALAPPDATA`, `APPDATA` và gốc Antigravity giả. Các ca gọi Known Folder phải chạy bằng tài khoản Windows thử có hồ sơ riêng. Ca test lịch trong tiến trình dùng runner giả và có phép kiểm fail-fast. Bộ EXE có đường truy cập Task Scheduler chỉ chạy trong máy Windows thử cô lập khỏi lịch và hồ sơ Owner. Nếu chưa có môi trường đó, ghi gate EXE đang chờ. Desktop ẩn chỉ dùng để ẩn cửa sổ. Thay bước “kiểm hồ sơ Claude thật không đổi” bằng kiểm các đích truy cập đã được cô lập trong môi trường thử.

### S2-14 — Required — PROMPT trỏ tới bộ hồ sơ chưa có trên ref bắt buộc

**Vị trí và ca.** `PROMPT:10–16` bắt đọc 1.4 và 0.9.20 từ `origin/dev`. Cây tại `f40d30661` chỉ có bộ `SPEC-5B`/`PLAN-5B*` cũ trong thư mục gói, SPEC-5A trên ref đó là 0.9.17 và không có `PATCH-R10.diff`. `SPEC:8` còn ghi BE `369d98dcb`. Hai đường helper ở `PROMPT:42` và `PLAN:24` có trên máy đang soát.

**Chữ thay — Điều kiện bắt đầu và dòng Mã đối chiếu.**

> Đọc PROMPT, SPEC, PLAN và PATCH từ cùng một snapshot bàn giao đã ghi SHA hoặc đường dẫn tuyệt đối. Kiểm chính xác SPEC-DOT-5 và PLAN-DOT-5 1.4, SPEC-5A 0.9.20 §10.11 và PATCH-R10 trong snapshot đó. Mã BE đối chiếu là `f40d30661`, mã Tool là `98e45fe`. Ghi riêng SHA mã và SHA tài liệu nếu hai nguồn khác nhau.

### S2-15 — Required — Luật cứng và điểm dừng cho coder hai chỉ dẫn trái nhau

**Vị trí và ca.** `PROMPT:26` yêu cầu merge bản sửa Phần 0/2 vào nhánh Tool 5B, `PROMPT:42` cấm merge. `PROMPT:63` buộc mỗi VD có test, trong khi `PROMPT:50`, `PLAN:73,553,735` giao các ca W/E cho Owner và cho đi tiếp. `PROMPT:20` và `PLAN:116` bắt đọc `create-migration`, nhưng skill đó không có trong danh mục phiên này và prompt không cấp đường dẫn. B1 có quy tắc repo làm căn cứ tại `docs/rules/database-business.md:13–24`.

**Chữ thay — PROMPT và B1.**

> Được merge nội bộ từ `feat/5a-t2-delivery` sang `feat/5b-t-account-usage` đúng ca nhận bản sửa đã mô tả. Cấm merge vào nhánh chung. VD mức U/C có test tự động theo tên quy định. VD mức W/E có kịch bản và bằng chứng, ghi “chờ Owner” khi chưa chạy; các ca đó không chặn coder sang phần kế. B1 theo quy tắc migration của repo và lệnh kiểm trong PLAN; chỉ bắt buộc `create-migration` nếu hồ sơ bàn giao cấp đường dẫn skill.

### S2-16 — Required — VD-51c chỉ có thể xanh với fixture hẹp

**Vị trí và ca.** Codex đã gửi lô 1, lô 2 nhận 409, phiên mới cho thêm Claude vốn có trong `autoSend`. PLAN yêu cầu dựng lại cấu hình, nhưng `sent_ok_dates` bỏ qua **cả ngày** đã gửi Codex, do đó không xét Claude cho các ngày lô 1. Nếu chỉ đặt 409 ở POST đầu tiên, test không thấy lỗi này. Ngoài ra `before_collect` hiện chỉ chạy trước lần thu đầu; sau 409, Claude có thể được mở kho dù lượt chưa kiểm sẵn sàng của Claude. `SPEC:456,490–493,524`, `PLAN:516–520`, `A/be_uploader.py:489–494,527–545,586–603,618–628`.

**Chữ thay — PLAN L3b và VD-51c.**

> Sau mỗi lần dựng lại, xét sẵn sàng đối với công cụ mới vào tập trước khi mở kho. Công cụ trong `excluded` vẫn bị loại. Khi tập công cụ mở rộng, bỏ qua các cặp `(ngày, công cụ)` đã xử lý trong lượt; tiếp tục xét các cặp của công cụ mới cho cùng ngày. VD-51c có ca 409 ở lô đầu và ca đã nhận lô Codex trước 409, với dữ liệu Claude ở ngày của lô đã nhận. Kiểm rằng chỉ cặp còn thiếu được gửi bù và lý do bỏ qua được ghi nếu Claude chưa sẵn sàng.

## 3. Đối chiếu ví dụ và các bước mới

| Ví dụ hoặc bước | Dựng được và ra đúng cột _Thì_ theo tài liệu hiện tại? |
|---|---|
| **VD-115c/d/e** | **Có, với fixture đúng dạng.** `session_meta` đầu tệp và `token_count` tạo chẩn đoán ở parser thật; `token_usage_record` hợp lệ làm tệp bản mới có lượt đếm được. Đặt tên và mtime theo ngày của phiên. `fix11` hạ các ngày cũ trong c/d, giữ 0 `COVERED` ở e. Lỗi khoảng dài là S2-11. `A/adapters.py:230–256`, `A/validation.py:576–589,614–634`, `A/be_batch.py:88–96`, `vd4.py:53–71`. |
| **VD-116b(b), VD-119(b2)** | **Có.** Xóa sau liệt kê và trước `stat/open` đi vào nhánh unavailable. 409 ở lô 1 trước lỗi thu lại làm `window_retries` khác 0 dù chưa có `days`. `A/validation.py:596–620`, `A/be_uploader.py:618–652`. |
| **VD-51b(c), VD-51d, VD-54(f)** | **Dựng được.** Có đường giữ tập đã đồng ý cho `refresh`, đổi `epoch` bằng xác minh nền và đưa biên nhận vào đường HTML khi cửa sổ đóng. Kỳ vọng cần L3b/L4 thực hiện đúng các bước đã giao. `PLAN:517–520,565–572`, `A/be_uploader.py:342–355,517–520`, `A/desktop_worker.py:923–937`. |
| **VD-51c, 52 bản nguồn, 53, 53f/g/i/k** | **Dựng được.** Chưa thể cam kết đúng kết quả theo PLAN hiện tại. VD-53/53f đã có quy tắc giữ `latest_upload`; các ca cần worker thật, kiểm theo tập, báo kết quả và tính giờ còn vướng S2-1/2/4/8/9/10/16. |
| **VD-53h(a–e), 53d, 53e, 53j** | **Dựng được.** Ca `auto-send on` trên EXE có chỉ dẫn từ chối rõ. Các ca khởi động lạnh, mất quyền ghi, đổi binding, hủy giữa lượt và gắn lại cần các sửa tương ứng ở S2-3/4/5/7/10. |
| **VD-55/55b** | **Dựng được với runner giả.** Cần kiểm cả đối số `-StateDir` lấy từ binding và kết quả sau khi nạp lại tệp. `previous_root` cho phép chuyển lịch đúng gốc. App chưa có bước gọi và hoàn tất như S2-6. `PLAN:545–557`, `r9/scripts/install_schedule.ps1:1,16,20`. |
| **F2b** | **Hai cặp test dựng được.** Cleanup nên đăng ký trong `setUp` sau khi import `provider_status`; hai import sớm đặt sau `_profile_guard` và trước các `patch` vào `runtime_root`. Đọc mã xác nhận điểm thay đổi biến toàn cục và đường import trong ca sau; kết quả đỏ trước, xanh sau chưa được chạy. `T/test_desktop_agent_selection.py:16–25,151–165`, `T/test_desktop_worker.py:254–256`, `T/test_gemini_audit.py:164–165`. |

**Thứ tự sửa để bàn giao:** chốt snapshot và môi trường cô lập trước. Sau đó đóng các nhánh tạm dừng, quyền chạy và ghi trạng thái, rồi đặt lại ranh giới kiểm L3a/L3b. Với chữ hiện tại, coder làm đúng khối luật cứng sẽ phải dừng ở các ca nhạy cảm nêu trên.

**Phần chưa kiểm:** đây là soát tĩnh. Tôi không sửa tệp, commit, gọi mạng, đọc `.env`, chạy Python, áp patch, chạy test/đột biến hay mở EXE. Chưa xác minh CI, bố cục cửa sổ thật, Task Scheduler thật, hoặc soát lại toàn bộ nghiệp vụ B1–B15 và U3–U9.