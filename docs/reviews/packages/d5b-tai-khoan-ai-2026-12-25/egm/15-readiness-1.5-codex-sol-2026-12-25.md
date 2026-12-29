## Kết luận — Chưa giao được

Bản 1.5 còn hai lỗi **Critical**. Khi ghi tạm dừng thất bại, PLAN dùng đường đóng worker nhưng VD vẫn cần biên nhận từ worker đó. Bộ test EXE vẫn có thể truy cập hồ sơ và Task Scheduler thật. Ngoài ra, các đoạn được soát còn cách hiểu khác nhau về tập được phép đọc, gửi và dùng khi cấp lại quyền chạy.

`SPEC`, `PLAN` và `PROMPT` dưới đây là các tệp `*-DOT-5.md`. `fix11/` là cây Tool sau bản vá.

## S2-1 → S2-16

| Điểm | Kết quả trên 1.5 |
|---|---|
| S2-1 | **Chưa đóng hết.** Đã tách tập lưu trong `autoSend` và tập lúc xếp hàng. Đường cấp lại quyền vẫn có thể xét tập rộng hơn lời đồng ý. S3-3. |
| S2-2 | **Đóng.** L3a dùng worker giả, L3b chạy đường gửi thật, hai hàm giả cũ được cập nhật chữ ký. `PLAN:496–497,518`. |
| S2-3 | **Đóng.** `binding_mismatch` trả cho người gọi, giữ cổng `may_record` và tệp của ghi danh mới. `SPEC:478,540`. |
| S2-4 | **Chưa đóng hết.** Đã chốt bản nguồn giữ hành vi kiểm tài khoản hiện tại. EXE vẫn có nhánh làm mất lý do từ chối trước khi xếp hàng. S3-5. |
| S2-5 | **Chưa đóng hết.** Đã giữ dấu dừng qua dọn `.runtime`. Ca ghi lỗi giữa lượt và mã kết thúc của VD-53j còn vướng. S3-1, S3-6. |
| S2-6 | **Đóng.** L3d giao bước chuyển lịch khi mở app, kiểm chủ lịch cũ và cập nhật câu trả lời cùng `schedule_root`. `PLAN:557–560`. |
| S2-7 | **Đóng.** Có `--scheduled`, bỏ yêu cầu mặc định và chỉ hiện bảng khi có lượt cần hỏi. `PLAN:499,506`, `SPEC:467,536`. |
| S2-8 | **Chưa đóng hết.** Đã bỏ cổng sẵn sàng chung cho lượt `scope` và dùng `check_only` cho lịch. PLAN vẫn yêu cầu kiểm ngoài tập của lượt. S3-4. |
| S2-9 | **Đóng theo hợp đồng 1.5.** Đồng hồ app giữ số đã đếm qua ghép và xếp lại. CLI được phép tách ở phút 20, app vẫn ghi kết quả cuối. `SPEC:463,532`, `PLAN:503`. |
| S2-10 | **Đóng trên đường worker trả kết quả.** App ghép `skippedTools`, worker điền `result`. Ca cưỡng chế dừng vẫn vướng S3-1. `PLAN:508,522`. |
| S2-11 | **Chưa đóng hết.** VD-115f đã xử lý đầu cửa sổ. Bản vá còn thiếu chặn ở cuối cửa sổ. S3-7. |
| S2-12 | **Chưa đóng hết.** VD-119(d) đã có mã riêng. Sau 409, bản vá vẫn gán `rebuild_failed` cho lỗi ngoài bước dựng lại. S3-8. |
| S2-13 | **Chưa đóng.** Biến môi trường và phép so mã băm chưa cô lập EXE. S3-2. |
| S2-14 | **Chưa đóng trên ref bàn giao cục bộ.** SHA mã đã sửa, nhưng điều kiện đầu vào vẫn dừng. S3-9. |
| S2-15 | **Đóng.** PROMPT chỉ rõ merge nội bộ được phép, cách xử lý VD mức W/E và đường dẫn skill migration. `PROMPT:20,26,54,75`. |
| S2-16 | **Đóng cho hai ca 409 của VD-51c.** Claude vào lượt lịch kế, nên không cần gửi bù cặp ngày–công cụ trong lượt đang chạy. Đường cấp lại quyền sau gắn bản cài vẫn vướng S3-3. `SPEC:495,526`, `PLAN:519`. |

## Phát hiện

### S3-1 — Critical — Ghi tạm dừng lỗi có thể làm mất biên nhận

**Kịch bản.** Lô 1 đã được nhận, app ghi `paused` thất bại ngay trước lô 2. L2 bảo dùng đường đóng `RefreshController`. Đường này đóng cây tiến trình và đánh dấu controller đã đóng. App lấy `days` từ JSON cuối của worker, nên có thể mất biên nhận khi worker bị đóng trước lúc ghi JSON. Nếu worker tiếp tục dựa vào tệp chưa ghi được, nó vẫn thấy `paused=false`. VD-53d(c) đòi đồng thời chặn lô 2, giữ `days` và trả `paused`. `SPEC:451–452,482,539`, `PLAN:476,522`, `fix11/ai_collector/desktop_worker.py:323–345`, `fix11/ai_collector/desktop.py:398–412`.

**Chữ thay — SPEC khoản 1 và PLAN L2**

> Khi bấm tạm dừng, app khóa duyệt và thu hồi quyền tự gửi chưa dùng ngay trong bộ nhớ. Worker đã nhận quyền phải kiểm tín hiệu dừng từ app trước mỗi lần thu và mỗi POST, kể cả khi ghi tệp thất bại. Worker kết thúc qua `UploadStop` với `result=paused`, giữ `days` và `missing` của các lô đã nhận. App giữ controller hoạt động, báo chưa lưu được và thử ghi lại ở mỗi `tick()`.

### S3-2 — Critical — Phép so mã băm phát hiện thay đổi sau khi EXE đã chạm hồ sơ thật

**Kịch bản.** EXE chạy dưới tài khoản Owner. `SHGetKnownFolderPath` vẫn trả hồ sơ Owner. Bộ gỡ kết nối Task Scheduler rồi liệt kê tác vụ trước khi kiểm thư mục sở hữu. Bộ lọc giới hạn việc xóa, nhưng lần đọc Scheduler thật đã xảy ra. Phép so mã băm cũng không phát hiện việc đọc và chỉ phát hiện thay đổi sau lượt test. Điểm dừng 0 gọi bộ EXE trước khi L3d thêm guard. `PROMPT:42–54`, `PLAN:73,555`, `fix11/ai_collector/context.py:13–46`, `fix11/ai_collector/desktop_uninstall.py:163–183`.

**Chữ thay — PROMPT mục An toàn**

> Áp khối hồ sơ giả cho mọi tiến trình con và đặt cả `GEMINI_CLI_HOME` vào hồ sơ thử. Chạy các bộ EXE có đường Known Folder hoặc Task Scheduler trong máy Windows thử cô lập, bằng tài khoản thử có hồ sơ riêng. Trước khi chạy, xác nhận Known Folder, kho hãng, `.runtime`, StateDir và lịch đều thuộc môi trường thử. So mã băm cấu hình thử trước và sau mỗi lượt EXE. Thiếu môi trường cô lập thì ghi gate EXE đang chờ. Áp điều kiện này từ Điểm dừng 0.

### S3-3 — Required — Cấp lại quyền có thể hủy nhầm lượt hoặc dùng tập đã hết hiệu lực

**Kịch bản.** Sau `rebind_required`, lượt tự gửi đã chốt `{Codex}`, nhưng phiên mới vừa cho Claude và Claude đã có trong `autoSend.tools`. L2 bảo đưa tập tính lại vào `run_may_continue`. Nếu tập đó là `{Codex, Claude}`, hàm có thể trả `consent_missing`, dù khoản 6 yêu cầu bỏ qua Claude và tiếp tục. Ở bản nguồn, `auto-send on` có thể thay tập đã lưu. Nếu worker chỉ kiểm `autoSend` còn tồn tại, lượt cũ vẫn có thể gửi Codex sau khi tập đã lưu được thay thành `{Claude}`. `SPEC:441,449–451,468,492–495`, `PLAN:463–469,475,519,522`.

**Chữ thay — SPEC khoản 6 và PLAN L2/L3b**

> Sau khi worker nhận quyền, giữ `RunConsent.tools` làm dấu của lời đồng ý. Với lượt tự gửi, tập dùng cho lần thu, lần gửi và quyền cấp lại bằng tập còn lại của lượt giao với lựa chọn, quyền thu và `autoSend.tools` hiện hành, rồi trừ `excluded`. Dùng chính tập đã thu hẹp khi gọi `run_may_continue`. Công cụ rơi khỏi tập trong lượt chỉ được xét lại ở lượt sau. Với lượt hỏi, kiểm tập ứng viên mới trước khi thu. Nếu có công cụ ngoài `RunConsent.tools` thì trả `consent_missing` và hỏi lại. `refresh` chỉ đọc trong tập đã đồng ý.

### S3-4 — Required — `check_only` vẫn kiểm công cụ ngoài tập

**Kịch bản.** `autoSend={Codex}`, người dùng chọn cả Codex và Claude, Codex cần kiểm lại. PLAN truyền `self.agents` cho setup, nên setup vẫn gọi kiểm CLI và tài khoản Claude nếu phiên cho Claude. `check_only` tắt cài CLI, còn phép dò vẫn chạy. Ngoài ra, VD-53g(c) có Codex đã cài nhưng đăng xuất. Chỉ kiểm “không cài gì” trong ca đó có thể để MUT-39 vế 5 sống, vì đường cài chỉ nhận CLI thiếu hoặc không hợp lệ. `SPEC:455–459,532,557`, `PLAN:502–505`, `fix11/ai_collector/desktop_setup.py:482–489,533–540,632–640`.

**Chữ thay — PLAN L3a**

> Lần kiểm lại do lịch chỉ truyền công cụ của lượt cho `SetupTask.start(check_only=True)`. Ghép kết quả theo từng công cụ vào ảnh chụp chung, giữ các hàng ngoài tập. Trong VD-53g(c), khẳng định lần kiểm đi qua setup với `check_only=True` và đường cài nhận `install=False`.

### S3-5 — Required — EXE vẫn có thể trả sai lý do trước khi xếp hàng

**Kịch bản.** Broker trả `control_queue_full` khi hết chỗ, hoặc `different_installation_running` ở `ping` khi app đang chạy từ thư mục khác. Cả hai mã nằm ngoài hai danh sách của L3a. Riêng nhánh `ping` còn ném lỗi trước RPC `request`. Coder làm đúng bước 498 vẫn có thể trả mã chung, trái dòng kết quả trong SPEC. `SPEC:479`, `PLAN:498`, `fix11/ai_collector/desktop_requests.py:133–143,320–323,421–456`, `fix11/ai_collector/collection_policy.py:62–83`, `fix11/ai_collector/desktop_errors.py:4–11`.

**Chữ thay — PLAN L3a**

> Ở cả RPC `ping` và `request`, giữ nguyên mã từ chối công khai đã được khai báo cho chính RPC đó, gồm `different_installation_running`, `invalid_request` và `control_queue_full`. Trả mã thoát 2 và cặp `reportExit=2`, `uploadExit=null` theo bảng khoản 4. Dùng mã chung cho lỗi kết nối hoặc phản hồi sai dạng.

### S3-6 — Required — VD-53j ca năm chưa tách lỗi gắn lại và kết quả của lịch

**Kịch bản.** App mở ở thư mục mới và không ghi được bản thay của `desktop-state.json`. L3c yêu cầu `EnrollmentError(6, 'state_busy')`, còn VD-53j yêu cầu `paused` ở cả năm ca. Đường mở app hiện bắt lỗi gắn lại rồi nạp controller. Đường gắn lại từ `_finish_run` lại đưa thẳng mã lỗi vào kết quả broker. Hai đường có thể trả hai kết quả khác nhau cho cùng trạng thái dừng. `SPEC:452,474,534`, `PLAN:533–536`, `fix11/ai_collector/desktop.py:118–129,416–433`.

**Chữ thay — VD-53j ca năm và PLAN L3c**

> Ca năm kiểm hai kết quả. Thao tác gắn lại báo `state_busy` và chưa xóa gì trong `.runtime`. Yêu cầu lịch nhận `paused`, mã 3, vì dấu dừng cũ vẫn có hiệu lực. App báo lỗi gắn lại riêng và thử lại ở lần mở sau.

### S3-7 — Required — F3 mới cắt đầu khoảng ngày

**Kịch bản.** Tệp Codex cũ có lượt không đếm được trong cửa sổ, nhưng mtime bị đặt rất xa trong tương lai. Bản vá lấy `max(ngày mở, ngày since)` làm đầu rồi lặp tới ngày mtime. Nó có thể tạo một danh sách rất lớn hoặc lỗi khi tăng qua ngày tối đa, dù SPEC chỉ yêu cầu các ngày giao với cửa sổ. VD-115f chốt đầu khoảng, còn VD-115e chốt ngoại lệ cho tệp có lượt đếm được. `SPEC-5A.md:1098,1118–1119`, `PLAN:49–52`, `PATCH-R10.diff:305–314`, `fix11/ai_collector/be_batch.py:37–47`.

**Chữ thay — PLAN F3 và đoạn tương ứng trong bản vá**

> Lấy giao khoảng ngày của tệp với các ngày địa phương thuộc `[since, until)` trước khi duyệt. Cắt cả hai đầu. Nếu `until` đúng 00:00 thì ngày kết thúc là ngày liền trước. Giữ ngoại lệ cho tệp có lượt đếm được như VD-115e.

### S3-8 — Required — F4 vẫn dùng việc từng gặp 409 để đặt tên mọi lỗi sau đó

**Kịch bản.** Lô 1 được nhận, lô 2 gặp 409, lần dựng lại thành công, rồi POST lô kế phát sinh `KeyError`. `window_retries` vẫn khác 0 nên bản vá trả `rebuild_failed`. Câu hiển thị báo dựng lại thất bại dù lần dựng đã xong. VD-119(d) chỉ khóa ca `KeyError` khi chưa có 409. `SPEC-5A.md:1106,1128`, `PLAN:55–57`, `PATCH-R10.diff:76–85`, `fix11/ai_collector/be_uploader.py:609–652`.

**Chữ thay — SPEC-5A khoản 5 và PLAN F4**

> Chỉ đổi ngoại lệ phát sinh trong bước dựng hoặc thu lại sau 409 thành `rebuild_failed`, kể cả khi chưa có biên nhận. Giữ nguyên các lỗi đã phân loại của cổng, hỏi phiên, POST và ghi trạng thái. Lỗi lạ ngoài bước dựng lại sau khi đã có biên nhận trả `desktop_refresh_failed`, kể cả khi lượt từng gặp 409. Giữ `days` và `missing` theo khoản 4.

### S3-9 — Required — `origin/dev` cục bộ chưa chứa bộ hồ sơ mà PROMPT bắt buộc

**Kịch bản.** Coder làm theo Điều kiện bắt đầu sẽ dừng. `git rev-parse origin/dev` trả `f40d30661`. `git ls-tree` trên ref đó thiếu `SPEC-DOT-5.md`, `PLAN-DOT-5.md` và `PATCH-R10.diff`. `git show` cho thấy `SPEC-5A.md` trên ref vẫn là 0.9.17. Bản đang soát nằm trong cây làm việc. `PROMPT:10–16`, `SPEC:8`, `egm/00-TONG-HOP.md:306`.

**Chữ thay — PROMPT mục Điều kiện bắt đầu**

> Đọc PROMPT, SPEC-DOT-5 1.5, PLAN-DOT-5 1.5, SPEC-5A 0.9.21 và PATCH-R10 từ cùng snapshot bàn giao đã ghi SHA tài liệu hoặc đường dẫn tuyệt đối. Kiểm revision mã BE và Tool riêng. Thiếu một tệp hoặc sai phiên bản trong snapshot đã chỉ định thì dừng và báo.

**Phạm vi xác minh.** Soát tĩnh tài liệu, bản vá và mã nguồn. Trạng thái ref chỉ xác minh ở bản cục bộ. Chưa chạy Python, test, đột biến hay EXE.