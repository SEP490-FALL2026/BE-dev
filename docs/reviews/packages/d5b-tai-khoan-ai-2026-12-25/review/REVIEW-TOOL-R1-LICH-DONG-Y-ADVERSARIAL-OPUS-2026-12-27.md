# Review đối kháng Tool-SEP, lượt R1, phần lịch / tự gửi / đồng ý / tạm dừng / app / gỡ / màn ghi danh

- **Phạm vi:** `dcd3aa9..28cbb93` (mã ở `73ad456`), SPEC 1.10 §13.1 khoản 3–16, VD-63→78, 85, MUT-41→47, MUT-51 vế 1.
- **Cách làm:** chỉ đọc bằng `git show/diff/grep`. **Không** chạy test, Python của Tool hay EXE. Tôi có đo chiều cao chữ của thông báo ghi danh bằng `TextRenderer` của Windows, không mở cửa sổ.
- `tệp:dòng` tính ở `28cbb93`.

**Kết luận: chưa đạt.** Có 0 Critical, 8 Required, 11 Optional, 3 Nit.

- Hai lỗi Critical cũ (C-1 `frozenset`, C-2 bản nguồn gửi khi không có lời đồng ý) đã sửa ở mọi đường tôi lần được.
- Tôi không tìm thấy đường nào **gửi lên máy chủ** một công cụ mà nhân viên chưa đồng ý hoặc công ty đã rút.
- Có một đường **đọc tại máy** công cụ chưa đồng ý (K-04).

---

## A. Phát hiện

| id | Mức | Chuyện xảy ra với người dùng | Khoản / VD | Vị trí | Bằng chứng | Sửa | Độ chắc |
|---|---|---|---|---|---|---|---|
| **K-01** | Required (hồi quy) | Nhân viên mới mở app khi chưa chọn công cụ nào, hộp hỏi đang chờ. Họ tick _Sử dụng Codex_, kiểm tra, tick xác nhận, bấm OK. Mọi ô tick **bị xóa, không có câu giải thích**, lượt không chạy. Phải tick và bấm lần hai. Cũng xảy ra mỗi khi đổi lựa chọn công cụ, phiên thêm hoặc bớt công cụ, hay máy vừa thành `ACTIVE` lúc hộp đang mở. | 5; VD-66 _"tick và bấm lại thì chạy"_ | `desktop.py:951-959`, `:1881-1902`, `:1044-1056` | `_sync_effective_agents` và `_select_agents` đổi `consent_id`, bỏ tick nhưng **không** gọi `_stamp_pending_snapshot`. `_drain_requests` chỉ chụp lại khi `consent_id` đổi trong chính lần gọi đó (`:515`, `:560-562`). Lần bấm hợp lệ đầu tiên so với bản chụp cũ nên lệch và bị xóa. Ở `dcd3aa9` không có bước này. VD-66(b) gọi `_tick_verify` rồi `_approve` ngay, không có `tick()` ở giữa. App thật tick mỗi 500 ms nên test không thấy. | Chụp lại ở mọi chỗ đổi tập công cụ và đã bỏ tick. Thêm câu báo khi bản chụp lệch lúc bấm. | chắc chắn |
| **K-02** | Required | Có yêu cầu cập nhật đang hiện và câu hỏi Claude ở chỗ chờ. Nhân viên bấm _Bỏ qua_, câu hỏi Claude lên. `epoch` đổi ở nền. Nhân viên bấm đồng ý, lượt **chạy luôn** với `epoch` mới. Đây là lỗi R-1 cũ, còn nguyên ở đường này. | 5; MUT-43 vế 1 | `desktop.py:1823`; `desktop_requests.py:97-103`, `:134-140`; `desktop.py:1046` | `gate.cancel()` gọi `promote_scoped()` nhưng không ai chụp. Yêu cầu tạo thẳng vào chỗ chờ không có `_shown_snapshot`. Dòng 1046 có `shown_snap is not None and …` nên thiếu bản chụp thì **bỏ qua phép so** (mở khi hỏng). | Chụp ngay sau `cancel`. Thiếu bản chụp ⟹ coi là lệch. Thêm test cho đường bỏ qua. | chắc chắn |
| **K-03** | Required | 17:00 lịch mở app. Nhân viên từng bấm _Để sau_ ở câu _Khởi động cùng Windows_, hoặc Codex thiếu hạn mức. Một **hộp thoại bật lên giữa màn hình**, dù bảng điều khiển ẩn. | 7, 14; VD-68, VD-75 W _"không thấy cửa sổ nào"_ | `desktop.py:1674-1681`, `:1775`, `:1800-1801`; `desktop_panel.py:866-888`, `:273` | `tick()` → `_render()` → `_consent_view` đặt `_active_consent_prompt='STARTUP'` → `_sync_prompt_dialog` tạo `PromptDialog` và gọi `ShowWindow(hwnd,4)`. Không chỗ nào xét `_scheduled_silent`. `_prompted_consents` chỉ nằm trong bộ nhớ nên lần mở sau hỏi lại. VD-75 C để `STARTUP` chưa trả lời (GAP-52 tự ghi) nên rất có thể đã bật hộp này trong lúc test. Test chỉ tìm lớp cửa sổ `PANEL_CLASS`. VD-68 chỉ vá `panel.show`. | Khi `_scheduled_silent` thì không truyền `active_consent_prompt` và `codex_logout_prompt` cho bảng. Test kiểm `panel.prompt_dialog is None`. | mã: chắc chắn; hộp hiện khi cửa sổ chủ ẩn: suy luận theo Win32 |
| **K-04** | Required | Bản nguồn, `autoSend` {Codex}. Công ty cho thêm Claude và đặt mốc thu muộn hơn giờ chạy. Lịch chạy: Tool **đọc lịch sử Claude** để dựng HTML tại máy, dù nhân viên chưa đồng ý Claude. Không gửi. | 13 _"Chưa đồng ý thì không mở lịch sử"_; §12.1 khoản 4 | `__main__.py:506`; `desktop_worker.py:1081-1095`, `:604-636` | `scheduled-run` gọi `upload_main(consent=…)` không có `agents`. Nhánh `empty_window`, hoặc 409 mà mốc mới đóng cửa sổ, gọi `_refresh_once(ticket=…)` không kèm `agents`, cũng không kèm `consent`. `prepare_refresh_config(agents=None)` lấy toàn bộ `ticket.allowed_tools`. Có từ trước R1. Bản EXE không bị vì luôn truyền `agents`. | Trong `upload_main`, tính `agents` từ `consent.tools − consent.excluded` khi `agents is None`. Thêm VD cửa sổ rỗng ở bản nguồn. | chắc chắn |
| **K-05** | Required | Chuyển thư mục cài, mở app. PowerShell chậm nên dòng lịch và hai nút khóa tới khoảng **50 giây**, SPEC ghi tổng 25. | 14 _"Kiểm chủ và tạo lịch nằm trong **tổng** 25 giây"_ | `desktop.py:2024-2030`, `:2038-2040` | `owner(old_root)` hoặc `owner_detail` dùng 25 giây riêng. Sau đó `install(...)` mở ngân sách 25 giây mới, và còn kiểm chủ lại một, hai lần. VD-75 chỉ đo `install()`. | Truyền một hạn chung vào cả hai bước. Bỏ lần kiểm chủ thừa. | chắc chắn |
| **K-06** | Required | Chuyển thư mục, bước chuyển lịch bị lỗi. Nhân viên bấm _Không_ hoặc _Gỡ ghi danh_. Màn báo xong, hai nút mờ, nhưng **lịch cũ còn nguyên** và không còn cách xóa từ app. Nếu thư mục cũ được chép chứ không dời, lịch vẫn chạy bản cũ mỗi ngày. Bấm _Có_ thì báo _"thuộc bản cài đặt khác"_. | 14 _"một hàm… xóa, chuyển thư mục, gỡ ghi danh"_, 15 | `desktop_schedule.py:190-193`, `:182-185`; `enrollment.py:257-267`; `desktop.py:2220-2223` | `remove()` chỉ so với thư mục hiện tại nên trả `other`. `other` làm bỏ `schedule_root`, tức mất dấu thư mục cũ. Tham số `previous_root` của `set_schedule_consent` không nơi nào truyền (mã chết). | Khi `schedule_root` khác thư mục hiện tại: xóa theo cả hai gốc, tạo thì truyền `previous_root`. Chỉ bỏ khóa khi cả hai gốc cho ba kết quả đầu. | chắc chắn |
| **K-07** | Required | Bản nguồn: đang _Tạm dừng_, chuyển thư mục, tệp trạng thái bị giữ. Lịch chạy ra `state_busy`, mã 6. SPEC đòi `paused`, mã 3. Tệp trạng thái không được ghi nên IT vẫn thấy kết quả hôm trước. | §12.1 khoản 1 _"vẫn ra `paused`, không ra `state_busy`"_; VD-53j ca năm | `__main__.py:391-399`; `enrollment.py:1494-1498` | R1 đặt gắn lại **trước** cổng. Lỗi gắn lại thì trả ngay, không gọi `read_paused`, không `_record_status`. VD-53j ca năm chỉ kiểm `rebind_if_needed`, không đi qua `scheduled-run`. | Gắn lại lỗi ⟹ xét `read_paused` trước rồi trả `paused`. Ghi tệp trạng thái ở mọi đường ra. | chắc chắn |
| **K-08** | Required | Vừa ghi danh, máy đang chờ xác nhận thông báo **có** cờ email. Màn ghi _"hiện KHÔNG gửi… vì thông báo hiện hành đang tắt cờ gửi email"_. Nhân viên xác nhận, từ đó email được gửi. Câu cam kết sai đúng lúc họ cần đọc. | 16 _"đổi theo cờ"_; VD-85 | `desktop.py:1568-1576`; `desktop_panel.py:138-142` | Mọi trạng thái khác `NOT_ENROLLED`/`CLOSED` đều trả `effective_account_identity(doc)`. Khi `AWAITING_ACKNOWLEDGEMENT` hàm này là `False` vì **chưa xác nhận**, không phải vì thông báo tắt cờ. | Chỉ dùng câu bật/tắt khi `ACTIVE`. Trạng thái khác dùng câu trung tính. | chắc chắn |
| K-09 | Optional | Bản nguồn, công ty đổi hẳn Codex sang Claude. Ngày nào cũng `tool_not_allowed`, tệp trạng thái không nói Claude đang chờ `auto-send on`. Bản app cũng thiếu `awaitingTools` và câu hỏi ở hai đường: cấp quyền chạy lỗi, và gắn lại lỗi hoặc dừng sau `rebind_required`. | 13 _"sau **mọi** kết cục… kể cả tập rỗng"_ | `__main__.py:483-487`; `desktop.py:682-686`, `:1153-1184` | Nhánh tập rỗng trả về trước đoạn gắn `awaitingTools` (`:528-535`). Hai đường của app gọi thẳng `broker.finish`. | Gắn ở một hàm kết thúc chung. | chắc chắn |
| K-10 | Optional | Bấm _Tạm dừng_ mà ghi tệp lỗi, đúng lúc worker đã gửi xong hết nhưng app chưa kịp nhìn. Kết quả ghi `paused` 0/2, mã 2, dù mọi ngày đã gửi. | 6 _"đã kết thúc trước… thì giữ kết quả"_; VD-67(e) | `desktop.py:2455-2457`, `:1129-1131` | `snapshot()['running']` chỉ xét `tree is not None`, không `poll()`. VD-67(e) tự gán ba cờ rồi `tick()`, **không** bấm `command(3)`, nên tránh đúng đường lỗi. Cửa sổ dưới 500 ms. | Trước khi đóng worker, xét `process.poll()`. Đã xong thì đi đường kết thúc thường. | chắc chắn, hiếm |
| K-11 | Optional | Câu hỏi có `scope` {Claude, Antigravity} đã tick. Antigravity bị rút giữa hai nhịp 500 ms, nhân viên bấm OK. Lượt chạy với {Claude} bằng **tick cũ**. Không gửi thừa. | 13 _"đổi thì bỏ tick"_, 5 | `desktop.py:1040-1060` | `_reconcile_scoped_slots()` thu hẹp, bỏ tick và **chụp lại**. Phép so ngay sau luôn khớp, rồi `set_checks(checks)` đặt lại tick của cú bấm. | `consent_id` đổi trong `_approve` ⟹ dừng, vẽ lại. | chắc chắn, hiếm |
| K-12 | Optional | App đang khởi động dở (vd. vừa đăng nhập Windows) thì lịch chạy. Kênh chưa mở nên lệnh mở thêm một `AICollector.exe --scheduled`. Tiến trình này gặp bản đang chạy nên **gọi `show`**, bảng bật lên và app mất chế độ im lặng. | 14 _"không bao giờ gọi `show`"_ | `desktop.py:2543-2547`; `desktop_requests.py:590-592` | Nhánh `not instance.acquired` gọi `show` bất kể `args.scheduled`. Có từ trước. | `if not args.scheduled:` trước lời gọi `show`. | mã: chắc chắn; tần suất: suy luận |
| K-13 | Optional | Lịch gọi lần hai khi lượt tự gửi đầu đang chạy, lượt đầu phải kiểm lại hoặc xếp lại. Yêu cầu thứ hai **bị ghi đè**: người gọi chờ hết 20 phút, tệp trạng thái kẹt ở `awaiting_confirmation`. | §12.1 khoản 3 (ghép lượt); lỗi cũ Optional 2, chưa sửa | `desktop.py:1220`, `:1244` | Gán thẳng `gate.auto_pending`, không xét đã có yêu cầu khác. `latest_upload` là mã của yêu cầu bị mất. | Ghép `clients`. | chắc chắn |
| K-14 | Optional | Tạm dừng chỉ mới có trong bộ nhớ (ghi lỗi) lúc một lượt **hỏi** gặp `rebind_required`. App nạp `False` từ đĩa, nhịp sau lưu _không dừng_. Lịch hôm sau vẫn gửi. | §12.1 khoản 1; lỗi cũ Optional 3 | `desktop.py:1159-1161`, `:2362-2366` | `controller.paused = disk_paused` trong khi `_pause_save_pending` vẫn `True`. | `paused = disk_paused or _pause_save_pending`. | chắc chắn, hiếm |
| K-15 | Optional | Kiểm chủ lịch hết giờ. Màn hiện _"Chưa cập nhật được lịch Windows (Command '['C:\Windows\…powershell.exe'… function Test-Collector…"_, tức cả đoạn script. | §12.1 khoản 7 _"báo trên màn"_ | `desktop.py:2003`, `:2072`, `:2094`; `__main__.py:323` | `str(TimeoutExpired)` và `str(CalledProcessError)` chứa nguyên lệnh. | Đổi thành mã `schedule_timeout`, `schedule_failed` kèm câu tiếng Việt. | chắc chắn |
| K-16 | Optional | Phần cuối thông báo ghi danh bị cắt: dòng 6 (Gỡ ghi danh, Gỡ cài đặt) mất phần đáy chữ, dòng 7 không thấy. | 16 | `desktop_panel.py:556-557` | Đo cùng phông 13 px, rộng 884: cả ba bản cần **119 px**, ô cao **96 px**. VD-85 chỉ đọc chuỗi. | Tăng ô lên ít nhất 120 px, dời phần dưới. | phép đo: chắc chắn; hình thật: chưa xem |
| K-17 | Optional | Nhân viên tick _Từ nay tự gửi_ và đồng ý Claude, worker trả `claude_login_required`. Câu hỏi lại **biến mất**, hôm nay không gửi Claude. | 12 đọc cùng 13, hai nghĩa | `desktop.py:1098-1106`, `:1259`, `:522-526` | `autoSend` đã có Claude trước khi chạy ⟹ công cụ mới rỗng ⟹ bỏ câu hỏi. | Owner chọn. Đề xuất: vẫn hỏi lại đúng `scope` đã chốt. | chắc chắn |
| K-18 | Optional | Trình cài CLI giữ khóa vài phút. Lượt tự gửi bật lại tiến trình `desktop-setup` ở **mỗi nhịp**, tới 10 phút. | 8 | `desktop.py:809-816`, `:828-832`, `:838-842` | `setup_busy` ⟹ thử lại ngay nhịp sau, không giãn. | Giãn 10–15 giây. | chắc chắn |
| K-19 | Optional | Bấm _Có_ rồi _Thoát_ ngay, hoặc PowerShell hết giờ sau khi đã đăng ký. Lịch có thật nhưng dòng ghi _Chưa trả lời_, không có `schedule_root`. Mở lại không tự sửa, chuyển thư mục sau đó thì lịch hỏng. | 14 | `desktop.py:2037-2042` | `owner_detail == 'ours_exe'` trả `noop`. | `ours_exe` mà thiếu `schedule_root` ⟹ ghi lại khóa. | suy luận (thời điểm) |
| K-20 | Nit | `main('--scheduled-run')` chỉ bắt `RuntimeOwned`, `UninstallingError`. `OSError` khác (ổ đầy) làm bản không console hiện hộp lỗi của PyInstaller lúc 17:00. | 14 | `desktop.py:2515-2520`; `build_desktop.py:98` | Không có `except` bao ngoài. | Bắt `OSError`, trả 2. | suy luận |
| K-21 | Nit | `_scheduled_run` gặp `state_mismatch` thì chỉ `print`. Bản không `stdout` không để lại dấu vết. Bảng §12.1 khoản 4 ghi ca này có `error`, 2/null. | 14 | `desktop_cli.py:32-35` | Trả về trước khi đọc liên kết. | Ghi tệp trạng thái của bản cài hiện tại. | chắc chắn |
| K-22 | Nit | Bỏ tự gửi lỗi vẫn hiện câu của `state_busy`, SPEC ghi _"Chưa bỏ được, thử lại"_. | §12.1 khoản 5 | `desktop.py:996` | — | Đổi câu. | chắc chắn |

**Khoản đọc kỹ mà không thấy lỗi:**
- Khoản 3: năm khóa, đổi JSON trước `running`, nhả chỗ. Áp đủ bốn loại lượt.
- Khoản 4, trừ phần nêu ở K-04 và K-09.
- Khoản 8: `accountsSkipped` và lý do đi trọn từ tiến trình con lên app.
- Khoản 9, 10, 11.
- Khoản 12, trừ câu hai nghĩa ở K-17.
- Trích dẫn tham số và nhận diện chủ lịch: không thấy đường nào xóa hay đè lịch của bản khác.

---

## B. VD so với test thật

| VD | Mức thật | Phép kiểm còn thiếu |
|---|---|---|
| 63 | C* ca một, ba. **Ca hai không đạt** | `rebind_required` do hàm kiểm tài khoản giả trả về (`real_pipe_worker_driver.py:77-80`). `needs_rebind` là `False` nên app **không gắn lại gì**: không xóa `.runtime`, không gọi `_TrayFiles.release`. |
| 64 | C* | Đạt cột _Thì_. |
| 65 | C | Không đọc `scheduled-upload-status.json`. Ở app không kiểm "không mở kho nào". |
| 66 | C | Không có `tick()` giữa lúc đổi và lúc bấm (che K-01). Không có đường _bỏ qua_ rồi câu hỏi chờ lên (che K-02). |
| 67 | C* | (b) không kiểm worker bị đóng, cũng không đếm POST. Nếu không đóng worker, nhịp sau `_save` thật chạy được và kết quả vẫn là `paused` 0/2, tức có thể xanh vì lý do khác. (e) không bấm nút (che K-10), không kiểm đủ hai lô. (f) không kiểm nút khóa hay chữ _Đang dừng lượt gửi_; không test nào có chuỗi này. |
| 68 | C | Chỉ vá `panel.show`, không thấy hộp thoại con (che K-03). |
| 69 | C | Kết quả kiểm là ảnh chụp dựng sẵn, không qua `desktop-setup`. Số lần kiểm có xét. |
| 70 | C* | Đạt. CLI đổi được giả bằng xóa tệp, không đi qua phép so định danh tệp thật. |
| 71 | C | Đạt với mức C (dựng `RunConsent` tay, gọi `upload_main`). |
| 72 | U + C | Ghi "không hiện bảng" trong mô tả nhưng **không có phép kiểm**. Chỉ mở app kiểu `scheduled=True`. |
| 73 | C | Đạt. Không kiểm bản chụp giữa lượt. |
| 74 | C | (b) SPEC đòi `codex_login_required`; test dùng `codex_quota_missing_signed_out` và **không kiểm mã lỗi**. (a), (b) không kiểm "không mở kho Claude". (d) Antigravity không nằm trong công cụ đang chọn. |
| 75 | U + C, W chờ Owner | U: chỉ đo 25 giây ở `install()` (che K-05). Không có ca "không đọc được chủ" lúc mở app. C: chỉ nhìn `PANEL_CLASS` và chỉ sau khi lệnh xong (che K-03). Không có ca app đang khởi động dở (K-12). |
| 76 | **thấp hơn U đã nêu** | Chỉ chạy hàm nhận diện trên bảng băm. **Không gọi** gỡ cài đặt, gỡ ghi danh hay chuyển thư mục, nên không ca nào trong sáu ca được đi qua. |
| 77 | U + C | (a) chép thư mục, không dời; không có `AICollector.exe`. (b) thiếu nửa sau _"gỡ xong không còn lịch"_. (c) đạt. |
| 78 | U | Đạt phần lớn. (c) _"lịch kia còn nguyên"_ chỉ do hàm giả trả chữ `other`. |
| 85 | U | Chỉ đọc chuỗi: không thấy chữ bị cắt (K-16), không có trạng thái chờ xác nhận (K-08). |

**Đột biến (đọc PROGRESS, không chạy lại):**
- Các dòng MUT-41→47 và MUT-51(1) khớp test và hành vi nêu.
- MUT-47(5) SPEC giao cho VD-75 C, coder bắt bằng VD-75 U.
- MUT-47(3) và MUT-51(1) là `ERROR`, không phải `FAIL`, nhưng nổ đúng chỗ bị đột biến.

---

## C. Kỳ vọng test cũ bị sửa

| Test | Đổi gì | Kết luận |
|---|---|---|
| `test_r2a` VD-49 (GAP-53) | Bỏ chọn một phần giữa lượt: từ 0 POST thành dựng lại chỉ gửi Codex. Thêm ca rỗng. | **Có cơ sở**, khoản 21. Ca rỗng giữ ý cũ. |
| `test_be_uploader` 413 đổi `epoch` (GAP-54) | Từ dừng thành gửi tiếp. Thêm ca `STOPPED`. | **Có cơ sở**, khoản 21. Tên test còn ghi `is_blocked_if_epoch_rotates`, nay sai nghĩa. |
| `test_r3b`, `test_r4b` (GAP-55) | Ghi sẵn `schedule_root` trước khi giả lỗi ổ đầy. | **Đúng chữ SPEC nhưng che một hồi quy**, xem D. |
| `test_schedule_consent` | Hàm giả trả `removed` thay cho chuỗi rỗng. | **Có cơ sở**, khoản 15 đòi bốn kết quả. |
| `test_desktop_uninstall` | Nhập hàm từ `desktop_schedule`. | **Có cơ sở**, prompt yêu cầu. |
| `_profile_guard` | Hàm giả nay bỏ luôn `schedule_root`. | Chấp nhận được, chỉ là khung test. |

---

## D. GAP

**GAP đã ghi, phần của tôi:**
- **GAP-52:** đúng về an toàn. Nhưng để `STARTUP` chưa trả lời đã tạo đúng điều kiện của K-03 mà test không nhìn.
- **GAP-53, GAP-54:** đúng.
- **GAP-55: cần đưa Owner xem lại hệ quả.** Ổ đầy và chưa từng tạo lịch: bấm _Gỡ ghi danh_ thì dừng ở bước lưu `schedule_root` (`desktop.py:1504-1512`), máy **vẫn ghi danh và vẫn tự gửi**. Trước R1, 5A đóng được bằng cách riêng cho ổ đầy, nay không tới được. Mã đúng chữ khoản 15, lỗi nằm ở luật. Đề xuất: lưu lỗi thì vẫn gỡ ghi danh và báo lịch có thể còn sót.
- GAP-49, 50, 51 thuộc phần tài khoản, tôi không xét.

**GAP coder không ghi:**
1. `codex_login_required` ở VD-74(b) **không có trong mã sản phẩm** (`ACCOUNT_ERRORS`, `SETUP_ERRORS`). Đây là SPEC lệch code thật, bắt buộc ghi. Test A4 của VD-53g(c) còn dựng ảnh chụp giả mang mã này.
2. Khoản 12 với 13 khi lượt vừa duyệt có tick tự gửi (K-17).
3. Khoản 16 không nói câu email khi máy chờ xác nhận hoặc đang dừng (K-08).
4. Khoản 13 có áp `awaitingTools` cho bản nguồn khi tập rỗng hay không (K-09).
5. Khoản 15: thư mục nào được dùng để xóa khi `schedule_root` khác thư mục hiện tại (K-06).

**Mã thừa, trùng:**
- `previous_root` của `set_schedule_consent` không ai truyền.
- Giá trị `'ours'` trong `owner_detail` không script nào trả.
- `_start_background_verify` lặp thân `_tick_verify`.
- `desktop_requests.py:696-701` lọc lại đúng điều đã lọc ở `:671-674`.
- Commit `73ad456` thêm `getattr(self,'preferences',None)` và `getattr(self.controller,'paused',False)` vào mã sản phẩm **chỉ vì test giả thiếu thuộc tính**. Ở app thật nó che lỗi thiếu thuộc tính. Nên sửa đồ giả trong test.

Không thấy cửa sau nào khác cho test trong mã sản phẩm.

---

## E. Chưa đọc hoặc chưa xác nhận được

- Không chạy test, đột biến hay EXE. Mọi "PASS" và "CAUGHT" chỉ là lời PROGRESS.
- Chưa thấy trên màn thật: K-03 (hộp con hiện khi bảng ẩn), K-16 (chữ bị cắt), cửa sổ lúc 17:00 (mức W).
- Task Scheduler thật: chưa kiểm việc đăng ký đè khi chính tác vụ cũ đang chạy, và việc tiến trình con còn sống sau khi lệnh lịch thoát.
- `be_uploader.py`: đọc kỹ `upload()`, `_post_batch`, cổng và lời đồng ý. Không xét phần gắn tài khoản (khoản 17–25). Không đọc `account_refs.py`, `claude_usage.py`, `validation.py`, `report*.py` ngoài chỗ chạm phần này.
- `desktop_uninstall.py` chỉ đọc nửa sau và phần lịch. `enrollment.py` chỉ đọc phần gỡ, gắn lại và lịch.
- `test_auto_send.py` chỉ đọc đoạn VD-53j. `test_r1_a4_backfill.py` không đọc.
- Trong lúc làm, thư mục làm việc `D:/FPT/FALL2026/worktrees/rv-5b-r1` bị gỡ từ bên ngoài. Tôi không đụng tới. Bản trích mã tạm của tôi nằm trong scratchpad và đã xóa. `worktrees/tool-5a` sạch ở `28cbb93`.
- Skill đã đọc: `agent-skills:doubt-driven-development`. Không chạy phản biện chéo model vì là lượt phụ, không tương tác.
