**Readiness SPEC-DOT-5 1.1 §12 + PLAN Phần 2 (L1 → L4)**
Chỉ đọc. Mã đối chiếu: Tool `98e45fe`. Không chạy test hay chương trình nào.

## Kết luận: CHƯA sẵn sàng
Có 2 Critical, 10 Required, 8 Nit. Cả hai Critical đều do lần sửa 1.1 sinh ra: làm đúng chữ PLAN thì VD-51(a) và VD-53(b) không thể xanh. Sửa bằng chữ là đủ, không phải thiết kế lại. Phần 1 không bị ảnh hưởng.

## Mười điểm cũ của egm/10

| Mã | Kết quả | Ở đâu |
| --- | --- | --- |
| LX-1 bỏ tự gửi phải qua cổng | Đã sửa | SPEC 447, VD-52b; PLAN 377, 381. Còn sót ca biên: RD-N1 |
| LX-2 lời đồng ý của lượt tự gửi | **Sửa một nửa** | SPEC 437–439 và PLAN 399 đúng cho ba nơi trước khi chạy. PLAN 418 dùng lại đúng hàm đó trước mỗi lô thì sinh RD-1 |
| LX-3 gộp yêu cầu | **Sửa một nửa** | Ô riêng cho lượt tự gửi đã có (SPEC 443, PLAN 414). Lượt hỏi riêng cho Claude vẫn không có chỗ chứa: RD-2, RD-3 |
| LX-4 đường mang dấu, tự duyệt, tệp trạng thái, tạo lại | Đã sửa trong PLAN 413–416 | Tạo lại sinh vòng lặp (RD-5). Nghĩa của `scheduled` chưa rõ (RD-6) |
| LX-5 `_ready()` đòi mọi công cụ | **Sửa một nửa** | SPEC 442, PLAN 415 chỉ nêu `accounts_ready`, còn một điều kiện khác: RD-10 |
| LX-6 tập công cụ của lượt | Đã sửa chữ | SPEC 435, 450–453; PLAN 417. Còn lỗ ở lần hỏi phiên đầu tiên: RD-1(b) |
| LX-7 hợp hay ghi đè | Đã sửa | SPEC 440, VD-53(b); PLAN 376 |
| LX-8 `rebind_required` | **Sửa một nửa** | SPEC 450, VD-53e; PLAN 404. PLAN gọi phép so _bằng_, SPEC khoản 6 cho phép _ít hơn_: RD-1(c) |
| LX-9 ngày chưa gửi, mã 6 | Đã sửa | SPEC 464, VD-54; PLAN 427, 430. Còn ca bị từ chối rồi dựng lại: RD-9 |
| LX-10 email lưu tại máy, màn ghi danh | Đã sửa | SPEC khoản 9; PLAN L4 có `desktop_panel.py` |

## Phát hiện mới

### RD-1 — Critical — Kiểm lại lời đồng ý trước mỗi lô làm hỏng mọi lần dựng lại
**Vị trí:** PLAN 399, 404, 418; SPEC §12.1 khoản 1 và khoản 6.

**Kịch bản**
- **(a) Sau 409.** Mốc A → B thì `epoch` đổi (`collection_policy.py:717-728`). `consent_still_valid` theo khoản 1 đòi `epoch` như cũ, PLAN 418 gọi nó trước mỗi lô. Lô đầu sau khi dựng lại bị dừng `consent_missing`, trái VD-51(a), VD-51(c). Ở Phần 3, ca cờ email đổi giữa lượt hỏng y vậy.
- **(b) Trước lần thu đầu.** Worker nhận quyền chạy xong, `upload()` mới gọi `verify_now()` (`be_uploader.py:456-489`).
  - Phiên vừa đổi thì `epoch` đổi ngay tại đó, sau cả ba nơi kiểm. SPEC không có luật cho ca này.
  - `initial_keys` lấy từ phiên vừa hỏi, không từ tập đã đồng ý (dòng 489). PLAN 417 lại truyền tập _người dùng đã chọn_. Phiên vừa thêm Claude ⟹ Claude nằm trong `initial_keys`, phép so sau 409 không bắt được, Claude vào request khi chưa ai đồng ý.
- **(c) Chạy lại sau `rebind_required`.** PLAN 404 dùng phép so bằng: công cụ bị rút thì hủy. SPEC khoản 6 bảo bỏ công cụ đó rồi gửi tiếp.
- **(d) Lượt tự gửi cũng có thể rộng hơn.** `autoSend.tools` = {Codex, Claude}, lúc xếp hàng phiên chỉ cho Codex, sau 409 cho cả hai. Câu ở SPEC 453 (_Lượt tự gửi không bao giờ có thêm công cụ_) sai. `be_uploader.py:621` sẽ ra `consent_missing` dù Lan đã đồng ý cả hai.

**Chữ thay, SPEC cuối khoản 1:**
> Ba nơi trên là **trước khi lượt bắt đầu**. Từ lúc worker nhận quyền chạy, kể cả lần hỏi phiên đầu tiên của worker, `epoch` đổi **không** hủy lời đồng ý; áp khoản 6. Tập để so luôn là tập **đã đồng ý** (`RunConsent.tools`), không phải tập của lần hỏi phiên đầu. Trước mỗi lô chỉ kiểm: `enrollmentId` như cũ, tập công cụ đang gửi nằm trong tập đã đồng ý, và với lượt tự gửi: `autoSend` còn, không tạm dừng.

**SPEC khoản 6, thay hai câu cuối của gạch _nhiều hơn_:**
> Lượt tự gửi: tập đã đồng ý là `autoSend.tools`, nên công cụ được phép trở lại mà có trong đó thì gửi tiếp, không hỏi.

**PLAN L2, thêm hàm thứ hai:**
> `def run_may_continue(root, consent, tools) -> str | None: ...` trả lý do dừng. `consent_still_valid` chỉ dùng ở ba nơi trước khi chạy. `_post_batch`, lần hỏi phiên đầu của worker, dựng lại sau 409 và chạy lại sau `rebind_required` dùng `run_may_continue`.

**VD mới, VD-51(d), mức C:** đồng ý {Codex}, ngay sau khi worker nhận quyền thì phiên cho thêm Claude ⟹ không mở lịch sử Claude, không gửi Claude.
- Lượt hỏi có chọn Claude: `consent_missing`.
- Lượt tự gửi {Codex}: gửi Codex.

### RD-2 — Critical — Lượt hỏi _riêng_ cho Claude luôn tự hủy
**Vị trí:** SPEC 435, 438, 444; PLAN 398, 417.

**Kịch bản:** tập của lượt hỏi = được phép ∩ đã chọn = {Codex, Claude}. Lượt hỏi riêng phải là {Claude}. Tính lại theo `tools_of_run(scheduled=False)` ra {Codex, Claude} ≠ {Claude} ⟹ hủy ngay lúc bấm. Nếu coder bỏ phép so thì PLAN 417 truyền {Codex, Claude} cho `upload`, và sau 409 lại thành _nhiều hơn_. VD-53 (a), (b) không đạt được.

**Chữ thay, SPEC _Tập công cụ của lượt_, thêm:**
> Lượt hỏi có thể mang **phạm vi hỏi** (`scope`): lượt hỏi riêng cho công cụ mới có `scope` = các công cụ đó; lượt hỏi thường không có. Có `scope` thì mọi lần tính tập, kể cả khi dựng lại, đều ∩ thêm `scope`.

**PLAN L2:** `RunConsent` thêm `scope: frozenset[str] | None`; `tools_of_run(root, *, scheduled, scope=None)`. PLAN 417: _truyền công cụ người dùng đã chọn, ∩ `scope` nếu có_.

### RD-3 — Required — Không có chỗ cho ba yêu cầu cùng lúc
**Vị trí:** SPEC 443–444, VD-53; PLAN 414.

**Kịch bản:** VD-53 đòi đồng thời: yêu cầu cập nhật cũ _vẫn chờ_, lượt tự gửi, và lượt hỏi riêng cho Claude. `RunGate` chỉ có một `pending`. Tạo lượt hỏi `upload` cho Claude sẽ biến yêu cầu `refresh` đang chờ thành `upload` và đổi `consent_id` (`desktop_requests.py:37-39`). SPEC cũng không nói hôm sau lịch chạy lần nữa mà câu hỏi Claude hôm qua còn đó thì sao.

**Chữ thay, SPEC 444 và PLAN 414:**
> App giữ ba ô: lượt tự gửi, yêu cầu hỏi đang hiện, **hàng chờ** một lượt hỏi có `scope`. Lượt hỏi có `scope` không gộp với yêu cầu khác; hiện sau khi yêu cầu đang hiện được đồng ý hoặc bỏ qua. Đã có lượt hỏi cùng `scope` thì không tạo thêm. Yêu cầu lịch thứ hai đến khi ô tự gửi còn đầy thì ghép vào `clients` của ô đó.

**PLAN thêm danh sách nơi phải xử ô mới:** `RunGate.cancel` và `due` (`:58`, `:69`); `_TrayFiles.release` (`desktop.py:34`, `:41`); `_apply_forget_halted` (`:498`); `close()` (`:1490`, hiện chỉ kết thúc `pending` và `current`). `panel_action('cancel')` (`:980`) dùng chung `RunGate.cancel` với gỡ ghi danh, nhưng nút _bỏ qua_ không được hủy lượt tự gửi.

### RD-4 — Required — Bỏ tự gửi hoặc tạm dừng giữa lúc gửi lại làm bật hộp hỏi
**Vị trí:** PLAN 417 (_`consent_missing` ⟹ `_finish_run` tạo lượt hỏi mới_) và PLAN 418 (bỏ hoặc tạm dừng ⟹ `consent_missing`); SPEC 439, 447–448.

**Kịch bản:** Lan bấm _Tạm dừng lịch_ lúc đang gửi lô 2. Lượt dừng `consent_missing`, app lập tức hiện hộp xin gửi. VD-53d nói lịch **kế** mới hỏi. Tương tự, khoản 1 nói sai một điều thì _hỏi lại_, kể cả khi điều sai là người dùng vừa bỏ. Ngoài ra câu hiện có của `consent_missing` là _Bạn chưa đồng ý cấp quyền thay đổi máy cho mục này_ (`desktop_errors.py:63`), sai nghĩa.

**Chữ thay:**
> Lý do dừng: `auto_send_off`, `paused` ⟹ không tạo lượt hỏi, chờ lịch kế. `consent_missing` ⟹ tạo lượt hỏi. Lượt tự gửi bị hủy trước khi chạy vì `epoch` đổi, `autoSend` còn ⟹ xếp lại **một** lần với giá trị mới, không hỏi.

Thêm hai mã và câu tiếng Việt vào `desktop_errors.py`, vì `WORKER_ERRORS` lọc bỏ mã lạ.

### RD-5 — Required — Vòng lặp tự duyệt vô hạn khi tài khoản lỗi
**Vị trí:** PLAN 415, 416.

**Kịch bản:** ảnh chụp `setup` trong app còn ghi sẵn sàng nhưng Codex vừa đăng xuất. Worker trả lỗi tài khoản, `_finish_run` tạo lại yêu cầu (`desktop.py:446-449`), `tick()` tự duyệt lại. Hôm nay vòng này đứng vì phải có người tick và `consent_id` mới đặt `needs_setup` (`:315-317`). Ô riêng không đi qua chỗ đó.

**Chữ thay, PLAN 416:**
> Lượt tự gửi được tạo lại tối đa **một** lần cho mỗi lần lịch chạy, và phải đặt `needs_setup=True`, chỉ duyệt sau khi kiểm xong. Lần hai vẫn lỗi ⟹ kết thúc yêu cầu với mã lỗi đó, chờ lịch kế.

Thêm VD mức C: lỗi tài khoản hai lần ⟹ worker chạy đúng hai lần. Thêm câu SPEC: lịch chạy phải kiểm lại CLI nếu ảnh chụp ghi chưa sẵn sàng, nếu không yêu cầu chờ mãi.

### RD-6 — Required — `scheduled` mang hai nghĩa
**Vị trí:** PLAN 396 (`True: lượt tự gửi`), 413 (dấu đi từ `_scheduled_run`), 416; SPEC 435; VD-52.

**Kịch bản:** lịch chạy khi chưa có `autoSend`. Yêu cầu **từ lịch** nhưng là **lượt hỏi**. Theo PLAN 413 nó có `scheduled=True`, `consent_still_valid` thấy không có `autoSend` nên hủy. VD-52 đòi _có hỏi_. Theo nghĩa kia thì tệp trạng thái không biết đây là yêu cầu của lịch.

**Chữ thay:**
> Hai trường: `from_schedule` (đi từ `scheduled-run`, dùng cho tệp trạng thái) và `auto` (quyết một lần lúc app nhận yêu cầu: `from_schedule` và đang có `autoSend`). Chỉ `auto` mới vào ô tự gửi, tự duyệt và nằm trong `RunConsent`. Bật tự gửi sau đó không đổi loại của yêu cầu đang chờ.

### RD-7 — Required — Thiếu mã thoát và trường của các kết quả mới
**Vị trí:** SPEC 446, 448; PLAN L3.

**Bằng chứng:** `scheduled-run` bản nguồn chỉ chép `reportExit`, `uploadExit`, `result`, `days`, `missing`, bỏ `error` (`__main__.py:352-365`); `desktop_cli.py:49-66` cũng vậy. SPEC nói _ghi `awaiting_consent`_, _ghi `paused`_, _ghi tên công cụ_ nhưng không nói trường nào, mã thoát nào. Đây là hợp đồng của lịch và test.

**Chữ đề xuất:**

| Ca | `result` | `reportExit` / `uploadExit` | Mã thoát |
| --- | --- | --- | --- |
| chưa có `autoSend`, bản nguồn | `awaiting_consent` | 0 / null | 3 |
| tạm dừng | `paused` | 0 / null | 3 |
| tập của lượt rỗng | `tool_not_allowed` | 0 / null | 2 |
| bỏ tự gửi hoặc tạm dừng giữa lượt | `auto_send_off` / `paused`, kèm `days` | 0 / 2 | 2, không HTML mới |
| công cụ mới bị bỏ qua, bản nguồn | như thường, thêm `awaitingTools: [...]` | như thường | như thường |

Mã 3 theo `user_skipped` đang có (`desktop.py:980`). Broker lọc trường ở `finish` (`desktop_requests.py:186`) và `_persisted_terminal` (`:393`), phải thêm `awaitingTools`.

### RD-8 — Required — Lệnh `auto-send` và ô tự gửi chưa đủ dữ kiện
**Vị trí:** SPEC 440, 446–447; PLAN 366, 376, 381, 403.

- **(a) `on` ở bản nguồn gần như luôn thất bại.** Cổng nhanh đòi xác minh trong 15 phút (`collection_policy.py:1090`); không có app thì không ai xác minh. Ghi: _`auto-send on` gọi `verify_now()` trước, dùng vé trả về; bị từ chối thì in `error`, trả `exit_code_for`_.
- **(b) Bản EXE không có lệnh này.** `desktop_cli.py:178-183` chỉ chuyển danh sách cố định, lệnh lạ trả `unsupported_desktop_command_use_control_window`; L1 chỉ sửa `__main__.py`. Ghi: _EXE nhận `auto-send off`, từ chối `on` (phải bật ở hộp)_, thêm `A/desktop_cli.py` vào L1.
- **(c) Vé lúc bấm đồng ý.** `enable_auto_send` đòi `ticket`, nhưng app chưa có vé (worker mới có). Ghi: _app lấy vé bằng `check_cached` ngay trước khi ghi; cổng từ chối ⟹ lượt vẫn chạy, `autoSend` không đổi, màn báo chưa bật được_.
- **(d) Ô hiện ở hộp nào.** App mở lên và mỗi 15 phút đều hỏi lượt `refresh`, chỉ cập nhật tại máy. Tick ô ở đó có bật gửi hằng ngày không? Đề xuất: _ô chỉ hiện ở lượt `upload`; yêu cầu `refresh` nâng lên `upload` thì ô trở về không chọn_.

### RD-9 — Required — Ngày bị từ chối mất khỏi câu khi có dựng lại
**Vị trí:** PLAN 427; SPEC 464.

**Kịch bản:** lô 1 có ngày 12 bị từ chối, lô 2 bị 409. `sent_ok_dates` chứa **mọi** ngày có biên nhận, kể cả bị từ chối (`be_uploader.py:591`), nên lần dựng hai không còn ngày 12. `on_days_planned` gọi lần hai với danh sách mới. Lấy danh sách cuối thì câu thành _Đã gửi lên máy chủ_ dù có ngày bị từ chối. Lấy hợp thì ngày rơi khỏi cửa sổ mới bị ghi là _chưa_.

**Chữ thay:**
> Ngày chưa = (danh sách định gửi **lần cuối** ∪ mọi ngày bị `REJECTED` trong lượt) − ngày được nhận.

Thêm VD-54(e): lô 1 có ngày bị từ chối, lô 2 gặp 409 rồi gửi xong ⟹ _Đã gửi một phần_, nêu ngày đó.

### RD-10 — Required — Lịch Windows và phép kiểm sẵn sàng còn thiếu luật

- **(a) Sai thư mục trạng thái.** `install_schedule.ps1` mặc định `-StateDir` là `%LOCALAPPDATA%\ai-collector-test`. Ghi danh ở thư mục khác thì ngày nào lịch cũng `state_mismatch`. PLAN 419 thêm: _truyền `-StateDir` = `stateDir` trong binding_.
- **(b) Tạo hoặc xóa lịch thất bại.** `answer_consent` ghi câu trả lời **trước** khi làm (`desktop.py:1244`). PowerShell bị chặn thì màn ghi _Có_ mà không có lịch. Tên lịch `AICollector-Daily-1700-UTC7` dùng chung cho mọi tài khoản Windows, `-Force` gặp lịch của người khác thì đè hoặc bị từ chối quyền (suy từ mã, chưa thử). Ghi: _lệnh lỗi ⟹ báo ở màn, không lưu Có; có thời hạn, không treo giao diện. Lịch cùng tên không thuộc bản cài này (`Test-CollectorAction`) ⟹ không đè, báo lý do._
- **(c) Gỡ ghi danh.** `desktop-consents.json` bị xóa (không nằm trong `KEEP_IN_RUNTIME`, `enrollment.py:13`) nhưng lịch còn. Dòng `SCHEDULE` lúc đó mờ nên không bấm _Không_ được, và 17:00 hằng ngày app vẫn tự bật lên. Ghi: _gỡ ghi danh xóa lịch của bản cài này_, hoặc _còn lịch thì dòng vẫn bấm Không được_.
- **(d) `_ready()`.** PLAN 415 chỉ nêu `accounts_ready`. Dòng 375 còn đòi `setup.ready is True`, tính trên **mọi** công cụ đã chọn, gồm cả CLI chưa cài (`desktop_accounts.py:264-267`). Ghi rõ: _với tập truyền vào, bỏ `setup.ready`, thay bằng: CLI của từng công cụ trong tập có `state = ready` và `accounts_ready` trên tập đó_.

### RD-11 — Required — Nguồn của _tạm dừng_ mà worker đọc chưa được nêu
**Vị trí:** SPEC 439, 448; PLAN 399.

**Bằng chứng:** trạng thái tạm dừng nằm trong bộ nhớ app và `R/desktop-state.json` (`desktop_worker.py:136`, `:151-157`). `_save()` nuốt lỗi ghi. Tệp này bị xóa khi gắn lại bản cài (không nằm trong `KEEP_IN_RUNTIME`). Worker là tiến trình riêng nên chỉ đọc được đĩa.

**Kịch bản:** Lan bấm tạm dừng mà ghi tệp lỗi, hoặc tệp vừa bị xóa khi gắn lại ⟹ worker thấy _không dừng_ và gửi lô kế.

**Chữ thay, PLAN L2:**
> `consent_still_valid` và `run_may_continue` đọc `paused` từ `.runtime/desktop-state.json`; tệp có mà không đọc được ⟹ coi là đang dừng; không có tệp ⟹ không dừng. Bấm tạm dừng mà ghi lỗi ⟹ báo ở màn, thử lại ở nhịp kế, và app đóng tiến trình đang chạy của lượt tự gửi. Sau `rebind_if_needed`, app ghi lại tệp từ bộ nhớ trước khi cấp quyền chạy.

### RD-12 — Required — VD-50 không test được đúng chữ
**Vị trí:** SPEC 474 (_tệp trạng thái không đổi_).

`verify_now()` tăng `askSeq` và ghi `collection-state.json` **trước** khi gọi mạng (`collection_policy.py:880-886`), nên tệp luôn đổi. Cụm này cũng dễ hiểu nhầm thành `scheduled-upload-status.json`, tệp phải đổi.

**Chữ thay:**
> Trong `collection-state.json`, mọi trường trừ `askSeq` không đổi; `autoSend` còn nguyên.

### Nit
- **RD-N1.** `disable_auto_send` dựa vào `may_record`, hàm này đọc trạng thái không có `allow_blocked` (`collection_policy.py:1164`). Tệp đang `.blocked` (đầy đĩa), khóa bận hoặc binding lệch ⟹ trả `False`, trái câu _bỏ luôn làm được_. Ghi: `False` ⟹ màn báo _Chưa bỏ được, thử lại_, không đổi nút; đọc cả bản `.blocked`.
- **RD-N2.** Tên công cụ có ba bộ: `agy` (app), `antigravity` (trạng thái), `ANTIGRAVITY_CLI` (máy chủ). Ghi rõ `AutoSend.tools` và `RunConsent.tools` dùng `codex` / `claude` / `antigravity`, đổi bằng `normalize_tools`.
- **RD-N3.** Khoản 7 _chỉ hiện sau ghi danh_ trái VD-55 _dòng mờ kèm lý do_. Chọn dòng mờ, như các nhóm khác ở `_consent_view`.
- **RD-N4.** `tests/test_r1_ui_and_consents.py:99-101` khẳng định **không** có dòng `SCHEDULE`. L3 phải sửa kỳ vọng này; ghi sẵn trong PLAN để coder không dừng vì luật cứng 3.
- **RD-N5.** PLAN 405 đặt MUT-31 vế 1 ở L2, nhưng test bắt nó là VD-53(a) ở L3. Dời sang L3 hoặc thêm test U ở L2.
- **RD-N6.** `auto-send on`: khoản 4 nói _lưu tập đang được phép ∩ đang chọn_, hàm lại **hợp** với `tools` cũ. Người bỏ chọn Claude rồi chạy `on` vẫn còn Claude trong `tools`. Chọn một.
- **RD-N7.** Chuyển thư mục cài thì lịch trỏ đường dẫn cũ. `STARTUP` có xử lý (`desktop.py:1155-1158`), `SCHEDULE` chưa. Thêm luật hoặc đưa vào runbook.
- **RD-N8.** Câu `step2_hint` ở `desktop_panel.py:483` (_Mỗi lượt thu thập… đều cần bạn tự xác nhận_) sai khi đã bật tự gửi. Thêm vào danh sách câu phải đổi ở L4.

## Các ca được yêu cầu soát

| Ca | Kết quả |
| --- | --- |
| Tắt máy hoặc ngủ lúc 17:00 | Đủ: lịch có `StartWhenAvailable`; ngày lỡ được gửi bù trong 14 ngày |
| App khay đóng | Đủ: `_start_ui` mở app |
| Đang gửi tay lúc lịch chạy | Đủ sau RD-3: chờ `current` xong, gửi lại cùng ngày không tăng số |
| Hai tài khoản Windows | Khóa app và pipe tách theo người dùng; lịch thì chưa: RD-10(b) |
| Đổi công cụ hoặc `epoch` sau khi bật | Trước khi chạy: RD-4. Trong khi chạy: RD-1 |
| Ghi danh lại | Đủ: `autoSend` về `None` (`enrollment.py:524`); lịch còn lại: RD-10(c) |
| Cờ email đổi khi đang tự gửi | Giữa hai lượt: đủ (VD-53c). Giữa lượt: hỏng vì RD-1 |
| Lượt đầu gặp 409 | Hỏng vì RD-1 |

**Đường có thể gửi khi chưa đồng ý:** RD-1(b), RD-11, và RD-8(d) nếu hiểu ô ở lượt `refresh` là đồng ý gửi.

**VD và MUT**
- Không đạt được theo chữ hiện tại: VD-50, 51(a), 51(c), 52 (nếu `scheduled` hiểu theo PLAN 396), 53(a), 53(b).
- VD-52b, 53b, 53c, 53d, 53e, 54(a–d), 55 test được ở mức đã ghi. VD-53d cần chốt RD-4 để biết sau khi dừng có hộp hay không.
- MUT-30 vế 1, 3 và MUT-31 vế 1, 4 chỉ có nghĩa sau khi sửa RD-1, RD-2. Các MUT còn lại có VD bắt, xét trên giấy.

**Thứ tự task:** L1 → L4 biên dịch được từng commit. Chỉ lệch RD-N5.

**PROMPT:** khớp số bản 1.1 và tên task. Cần merge PR tài liệu trước khi giao: tệp `SPEC-DOT-5.md` **chưa có** ở `origin/dev` theo bản fetch cục bộ, nên điều kiện bắt đầu đầu tiên của PROMPT đang sai.

## Chưa kiểm
- Không chạy test, app khay, Task Scheduler, EXE. Kết luận về hành vi là đọc mã.
- Hành vi `Register-ScheduledTask -Force` với lịch của tài khoản khác: chưa thử.
- Bố cục màn điều khiển khi thêm ô, nút và dòng `SCHEDULE`.
- Phần 1 và Phần 3 chỉ xem chỗ nối với §12. Không đọc mã BE, vì §12 không khẳng định gì mới về BE ngoài hợp đồng 5A.
- Không fetch, nên `origin/dev` là bản cục bộ.
