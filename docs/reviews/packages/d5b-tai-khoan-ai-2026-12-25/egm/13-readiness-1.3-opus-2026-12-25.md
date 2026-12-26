# Soát độc lập bản 1.3: SPEC-5A §10.11, SPEC-DOT-5 §12, PLAN, PROMPT, PATCH-R10

Chỉ đọc. Tôi không chạy test, EXE hay mutation nào. "Đạt" nghĩa là dữ kiện dựng được trên mã và làm đúng PLAN thì ra đúng cột _Thì_.

Viết tắt:
- `A/` = `D:/FPT/FALL2026/.dev/tool-r9-review/fix11/ai_collector/`
- `T/` = `D:/FPT/FALL2026/worktrees/tool-5a/tests/`

## Kết luận: CHƯA sẵn sàng giao trọn gói

**0 Critical, 12 Required, 6 Nit.** Mọi điểm đều sửa được bằng chữ.

- **Phần 0:** F1 → F5 giao được ngay. F6 cần sửa S-09 trước. Ngoài S-12, tôi không thấy lỗi nào khác trong bản vá.
- **Phần 2:** chưa giao được. Nên sửa trước S-01, S-02, S-04, S-05, S-06. PROMPT xếp lời đồng ý và quyền gửi vào vùng nhạy cảm, nên gặp hai nghĩa ở đó Neon phải dừng task.
- **Phần 3, U1 và U2:** đạt. U1 chỉ vướng chung chỗ với S-07.

## 1. 27 điểm của egm/12

| Mã | Kết quả |
| --- | --- |
| N-01 | Đóng |
| N-02 | Đóng (`vd4.py` N7 đi qua `desktop-agents.json`) |
| N-03, N-04 | Đóng |
| N-05 | Đóng |
| N-06 | Đóng |
| N-07 | Đóng phần `epoch`. Ca `enrollmentId` đổi còn hở: S-03 |
| N-08, N-09 | Đóng |
| N-10 | **Đóng một nửa.** Đường gắn lại đã có, đường nạp thường vẫn mất _tạm dừng_: S-05 |
| N-11 | **Chưa đóng hẳn.** Hàm `install` như PLAN tả sẽ từ chối đúng ca này: S-06 |
| N-12 | Đóng cho test trong tiến trình. Test bản EXE vẫn đọc lịch thật: S-15 |
| N-13 | **Chưa đóng hẳn.** Có thứ tự nhưng chưa nói dùng hàm nào: S-04 |
| N-14, N-15 | Đóng |
| N-16 | Đóng về luật, nhưng đụng một test cũ: S-07 |
| N-17 | Đóng |
| N-18 | Đã tách bốn task, còn một phụ thuộc ngược: S-02 |
| N-19 | Đóng |
| N-20 → N-24 | Đóng |
| N-25 | Đóng cho dòng `SCHEDULE`. Gỡ ghi danh vẫn chạy trên luồng giao diện: S-15 |
| N-26 | Đóng về luật (`D25-34`). Đường mở app vẫn hỏi: S-10 |
| N-27 | Đóng về luật (`D25-33`). Kiểu dữ liệu chưa chở được: S-01 |

## 2. Từng VD

| VD | Kết quả |
| --- | --- |
| 106, 107 | Đạt, cả ba mốc của 107 |
| 115, 115b, 115c | Đạt. Ca trộn _Codex cũ rồi nâng cấp_ không có VD: S-12 |
| 116 | Đạt |
| 116b | (a), (c) đạt. (b) ra ba kết quả tùy lúc xóa tệp: S-14 |
| 117, 117b | Đạt |
| 118, 118b, 118c, 118d | Đạt |
| 119 | Đạt cả (a), (b), (c) |
| 33l | Đạt: `rebind_if_needed` có `clock` và là chỗ duy nhất xóa `.runtime` mà giữ nguyên lần ghi danh |
| 51b(c) | Đạt |
| 51c | Đạt. `prepare_refresh_config` luôn tự sinh tên (`desktop_worker.py:482-484`), coder phải thêm tham số giữ tên; PLAN đã nêu yêu cầu này |
| 51d | Đạt. Test cũ ngược kỳ vọng: S-07 |
| 53d | Đạt |
| 53e | (a), (b) đạt. **(c) có thể vẫn gửi:** S-03 |
| 53g | Đạt cả bốn ca |
| 53h | (a) đạt khi app đã mở, chưa đạt khi app đóng: S-10. (e) bản nguồn: S-04. Còn lại đạt |
| 53i | **Không đạt theo khối Giao:** S-01 |
| 53j | Đạt. Ca tệp hỏng mà _không_ chuyển thư mục: S-05 |
| 53k | Đạt |
| 54(f) | Đạt |
| 55b | **(a) không đạt theo khối Giao:** S-06. (b) đạt |

## 3. MUT

| MUT | Bị đúng VD bắt? |
| --- | --- |
| 92 | Có, cả sáu vế. Vế 2 chỉ đỏ nhờ ca _dòng cụt không xuống dòng_ của VD-115b(b). Hai ca kia đã bị `report.py:459-463` hạ `partial` nên vẫn xanh: **phải giữ đủ ba ca** |
| 93, 94, 95, 96, 97, 98, 99 | Có, đúng từng vế |
| 35, 36, 38 | Có, đúng từng vế |
| 37 | Có, sau khi sửa S-01. Trước đó vế 1 không có nền xanh vì VD-53i đỏ sẵn |

## 4. Phát hiện mới

### S-01. Required. `RunConsent` không mang công cụ đã bị loại, nên VD-53i tự hủy
- **Vị trí:** PLAN L2 (khối Giao), L3a (_Một lần kiểm lại_), L3b (_Tập công cụ khi dựng lại_).
- **Kịch bản:**
  1. `autoSend` là {Codex, Claude}, Claude bị đăng xuất. App đặt `consent.tools` = {Codex}.
  2. Worker nhận quyền chạy, `consent_still_valid(root, consent)` tính lại bằng `tools_of_run(root, auto=True)` ra {Codex, Claude}, khác {Codex}.
  3. Kết quả `consent_changed`, xếp lại, lần hai kết thúc `retry_later` mã 6. Codex không được gửi, trái `D25-33`.
- **Bằng chứng:** khối Giao không có trường hay tham số nào chứa công cụ đã loại. PLAN chỉ viết _nhớ công cụ đã loại_. Worker là tiến trình khác, chỉ nhận payload của quyền chạy (`desktop_requests.py:466-470`).
- **Liên quan:** payload đi qua `json.dumps` (`desktop_requests.py:335`). `frozenset` gây `TypeError`, bị nuốt ở dòng 336, worker chỉ thấy mất kết nối.
- **Chữ thay, khối Giao L2:**
  > `RunConsent` thêm `excluded: frozenset[str] = frozenset()`: công cụ bị loại ở lượt này vì chưa sẵn sàng. `tools_of_run(root, *, auto, scope=None, excluded=frozenset())` trừ tập này. `consent_still_valid`, `run_may_continue` và tập truyền cho `upload` đều dùng `consent.excluded`. Trong quyền chạy, `RunConsent` là object JSON, tập viết thành danh sách đã sắp xếp. Đọc thiếu khóa hay sai kiểu ⟹ từ chối.

### S-02. Required. Test của L3a cần thứ chỉ làm ở L3c, và câu ở L3c đụng Phần 0
- **Phụ thuộc ngược:** VD-53, 53f (L3a) đọc kết quả Codex trong tệp trạng thái sau khi app đã tạo lượt hỏi cho Claude.
  - `enqueue('upload')` đặt `latest_upload` sang lượt mới và ghi đè tệp bằng `queued` (`desktop_requests.py:147-149`, `:234`).
  - Chỗ sửa lại nằm ở L3c, nên L3a không thể xanh.
- **Mâu thuẫn:** L3c viết _tệp trạng thái luôn là của yêu cầu từ lịch_. Hiểu đúng chữ thì yêu cầu gửi từ app khay không ghi tệp nữa. Khi đó đỏ:
  - VD-119(b) và VD-120 phần _qua app khay_;
  - `T/test_desktop_requests.py:117-129` và `:152-159`.
- **Chữ thay:** chuyển ô `latest_upload` từ L3c sang **L3a**, viết lại:
  > Lượt hỏi có `scope` không bao giờ đổi `latest_upload`. Mọi yêu cầu gửi khác (từ lịch, `desktop-upload`, app khay) giữ như hiện nay.

### S-03. Required. `enrollmentId` đổi mà lượt tự gửi vẫn có thể được xếp lại rồi gửi
- **Vị trí:** SPEC §12.1 khoản 1 (_Sau khi hủy_), VD-53e(c); PLAN L2 (`consume`, `run_may_continue`).
- **Kịch bản:** `rebind_required`; thư mục trạng thái nay thuộc lần ghi danh khác, lần đó cũng có `autoSend`.
  1. `consume` từ chối. PLAN chỉ có ba lý do nên ra `consent_changed`.
  2. Luật ghi _lượt tự gửi ⟹ xếp lại một lần với giá trị mới_, nên lượt gửi dưới lần ghi danh mới. VD-53e(c) đòi _hủy, không gửi_.
- **Thêm:** `run_may_continue` phải kiểm `enrollmentId` nhưng ba mã trả về không có mã nào cho ca này.
- **Chữ thay, SPEC khoản 1:**
  > Lượt tự gửi mà `autoSend` còn, không tạm dừng **và `enrollmentId` như cũ** ⟹ xếp lại một lần. `enrollmentId` khác ⟹ kết thúc `binding_mismatch`, mã 2, không xếp lại, không hỏi; lượt hỏi thì hỏi lại.

  PLAN L2: `run_may_continue` và `reason` của `consume` thêm `binding_mismatch`. Mã này đã có trong `PUBLIC_REASONS`.

### S-04. Required. Bản nguồn: _cổng quyền thu_ là hàm nào thì chưa nói, và cả hai hàm sẵn có đều sai
- **Vị trí:** SPEC §12.1 khoản 4, PLAN L3c.
- **Chọn `check_cached`:**
  - quá 15 phút là `verification_stale` (`collection_policy.py:1088-1093`). Bản nguồn không có app hỏi nền, nên 17:00 nào cũng dừng, không bao giờ gửi;
  - máy từng `STOPPED` thì không còn ai hỏi lại phiên, dừng mãi sau khi công ty mở lại.
- **Chọn `verify_now`:** `T/test_schedule.py:89-98` không giả mạng (`base_url` là `127.0.0.1:9`) nên ra `retry_later`. PLAN chỉ cho thêm `auto_send` và tham số `consent`, không cho đổi kỳ vọng. Mất mạng mà chưa bật tự gửi cũng ghi sai lý do thay vì `awaiting_consent`.
- **Chữ thay, SPEC khoản 4:**
  > Cổng ở bước này là `check_cached` không vé. `verification_stale` ⟹ coi như qua, `upload_main` tự hỏi phiên. `collection_stopped`, `not_acknowledged`, `credential_invalid` ⟹ gọi `verify_now` một lần rồi theo kết quả đó. Lý do khác ⟹ trả ngay. Bản EXE dùng cùng thứ tự: máy không `ACTIVE` → tạm dừng → `autoSend`.
- **PLAN L3c:** thêm `T/test_r1_mut37_coverage.py:62-78` vào danh sách test được thêm `auto_send` và `consent`. Hàm giả ở đó chỉ nhận `argv`.

### S-05. Required. Tệp _tạm dừng_ hỏng: app tự xóa trạng thái dừng rồi gửi lại
- **Vị trí:** SPEC §12.1 khoản 1 gạch cuối; PLAN L2 và L3c đều không nhắc `RefreshController`.
- **Kịch bản:** Lan đang tạm dừng, `desktop-state.json` hỏng, không chuyển thư mục.
  1. Mở app: `_load` nuốt lỗi, `paused` giữ `False` (`desktop_worker.py:105`, `:129-149`).
  2. 17:00 hôm đó đọc đĩa thấy hỏng nên vẫn dừng, đúng luật.
  3. Lan thoát app hoặc bấm _Cập nhật ngay_: `_save()` ghi `paused: false` đè lên (`:151-159`, gọi từ `:277`, `:296`, `:340`).
  4. Lịch kế tự gửi dù Lan chưa bấm _Tiếp tục_.

  Cùng lỗi khi gắn lại giữa lúc app đang mở: tệp được ghi là đang dừng, bộ nhớ của app vẫn `False` rồi ghi đè.
- **Chữ thêm, PLAN L2** (thêm `A/desktop_worker.py` vào danh sách tệp):
  > `RefreshController._load`: tệp có mà không đọc được, quá cỡ hoặc sai kiểu ⟹ `paused = True`. Sau `rebind_if_needed` trong `_finish_run`, nạp lại `paused` từ đĩa vào `controller` và `gate` trước lần `_save()` kế. Dùng chung một hàm đọc với `run_may_continue`.

  VD-53j thêm ca ba: tệp hỏng, không chuyển thư mục, mở app, thoát, mở lại, lịch chạy ⟹ `paused`.

### S-06. Required. `install` như PLAN tả sẽ từ chối đúng ca VD-55b(a)
- **Vị trí:** PLAN L3d, khối Giao và ô _`install` hỏi `owner` trước, `other` ⟹ không đè_.
- **Kịch bản:** chuyển từ thư mục cũ sang mới. `owner(gốc cũ)` ra `ours`, app gọi `install(gốc mới)`. Trong đó `owner(gốc mới)` so với lịch còn trỏ gốc cũ, ra `other`, không đè. Lịch không bao giờ được chuyển.
- **Bằng chứng:** `Test-CollectorAction` đòi `WorkingDirectory` và đường dẫn script đúng bằng gốc truyền vào (`desktop_uninstall.py:154-161`).
- **Chữ thay:**
  > `install(root, state_dir, *, previous_root=None, runner=None)`: được đè khi `owner(root)` là `none` hoặc `ours`, hoặc `previous_root` khác rỗng và `owner(previous_root)` là `ours`. Còn lại không đè. Đè bằng một lệnh `-Force`, không xóa trước, để lỗi giữa chừng không làm mất lịch.

### S-07. Required. Nhánh _`epoch` khác vé ⟹ dựng lại_ làm đỏ một test cũ
- **Vị trí:** PLAN L3b (_Xác minh nền đổi phiên_), Điểm dừng 2.0.
- **Bằng chứng:** `T/test_be_uploader.py:273-299` đổi đúng một thứ là `epoch` giữa hai nửa lô, máy vẫn `ACTIVE`, và đòi `(2, "verification_stale")` với hai POST. Theo L3b lượt này dựng lại và gửi xong.
- **Vì sao vướng:** Điểm dừng 2.0 đòi toàn bộ `unittest` xanh; test này gọi `upload` không có `consent`. Cùng PLAN lại viết `None` thì _hành vi như hiện nay_, nên đọc được hai nghĩa.
- **Chữ thêm L3b:**
  > Nhánh này chỉ áp khi `consent` khác `None`. `consent=None` giữ hành vi hiện nay (chỉ `acceptFromAt` đổi mới dựng lại).

  U1 ghi rõ ca cờ email đổi áp cho cả `consent=None`.

### S-08. Required. _Quyền chạy thiếu `RunConsent` ⟹ từ chối_ làm đỏ ba test, PLAN không nêu
- **Vị trí:** PLAN L3b (khối Giao). Cũng chưa nói từ chối ở `consume` hay ở `authorized_worker_main`.
- **Bằng chứng:** các test cấp quyền không có `RunConsent` mà đòi được duyệt:
  - `T/test_desktop_requests.py:97-102`
  - `T/test_r4b_closed_state_and_halt.py:280-284`
  - `T/test_desktop_agent_selection.py:151-165` (đi thẳng `authorized_worker_main`, đòi mã 0)
- **Chữ thêm L3b:**
  > Từ chối ở `authorized_worker_main`, `error` là `fresh_account_confirmation_required`. `consume` chỉ kiểm lời đồng ý khi payload có `RunConsent`. `test_worker_grant_rechecks_and_collects_only_approved_agents` được thêm `RunConsent` vào payload giả, không đổi kỳ vọng.

  Làm vậy thì hai test đầu giữ nguyên.

### S-09. Required. F6: hai kiểu ghi ngày, và test cũ đòi ngày dạng ISO ở ô cũ
- **Vị trí:** SPEC-5A §10.11 khoản 7; PLAN F6.
- **Mâu thuẫn:** SPEC ghi khoảng là _05/12–17/12_, PLAN đòi `day_ranges` ra `05–06/12`. Khoảng vắt tháng chưa nói.
- **Test cũ:** `T/test_upload_receipt.py:223-224` (không có trong F6) đòi `Gửi một phần` và `2026-12-20` trong ô trạng thái. `T/test_r9_delivery_and_ui.py:817` đòi `2026-12-10`. Chuyển ô và gộp khoảng thì cả hai đỏ, trong khi F6 dặn _giữ nguyên câu chữ_.
- **Chữ thay F6:**
  > `day_ranges` luôn ghi đủ hai đầu: `05/12–06/12, 08/12`; vắt tháng `30/11–02/12`; khác năm thì ghi cả năm ở hai đầu. VD-14 (`test_upload_receipt.py`), VD-112, 112b đọc ô tóm tắt. Câu giữ nguyên, riêng ngày đổi từ `2026-12-20` sang `20/12`; ghi lý do `SPEC §10.11 khoản 7` trong commit.

### S-10. Required. Đang tạm dừng, app đóng: 17:00 vẫn bật cửa sổ và hỏi
- **Vị trí:** SPEC §12.1 khoản 5 (`D25-34`: im lặng), VD-53h(a).
- **Kịch bản:** Lan tạm dừng rồi thoát app. Lịch chạy, `request_main` không thấy app nên mở app (`desktop_requests.py:421-425`). `TrayApplication.__init__` luôn gọi `self._request()` (`desktop.py:157`), không xem `paused`. Yêu cầu này kéo theo kiểm tài khoản và hiện bảng chờ tick (`:316-321`).
- **Vì sao test không thấy:** VD-53h(a) dựng app đã mở sẵn thì yêu cầu đó bị coi là _có từ trước_.
- **Chữ thêm L3a:**
  > `__init__` không gọi `_request()` khi đang tạm dừng. Người dùng bấm _Cập nhật ngay_ thì vẫn hỏi như thường.

  VD-53h(a) thêm: _app khởi động lúc đang tạm dừng ⟹ không yêu cầu nào chờ hỏi_.

### S-11. Required. Đổi lựa chọn công cụ mà chưa bấm _Kiểm tra_: lượt tự gửi hết giờ mỗi ngày
- **Vị trí:** SPEC §12.1 khoản 3 (_Chờ có hạn_), PLAN L3a (_Tự duyệt_).
- **Kịch bản:** `autoSend` {Codex}. Lan tick thêm Claude rồi để đó.
  1. `_select_agents` đặt `needs_setup=True`, `selection_pending=True` (`desktop.py:1058-1059`).
  2. `_drain_requests` không kiểm khi còn `selection_pending` (`:319-321`).
  3. Lượt tự gửi đòi _không đang kiểm_ và chờ kiểm lại, nên đủ 10 phút thì `collector_busy`. Ngày nào cũng vậy tới khi Lan bấm nút hoặc mở lại app.
- **Vì sao sai luật:** SPEC nói công cụ ngoài tập không ảnh hưởng lượt tự gửi.
- **Chữ thêm L3a:**
  > Lượt tự gửi cần kiểm lại thì bắt đầu kiểm dù `selection_pending` đang bật. Điều kiện `enabled_agents` của ảnh chụp bằng `self.agents` không áp cho lượt tự gửi, chỉ đòi ảnh chụp có đủ công cụ của lượt.

### S-12. Required. `COVERED` 0 sai còn sót: Codex cũ rồi nâng cấp giữa cửa sổ
- **Vị trí:** SPEC-5A §10.11 khoản 1; `A/be_batch.py:63-64`.
- **Kịch bản:** 05 → 10/12 Lan dùng Codex bản cũ, tệp chỉ có `token_count`. 11/12 nâng cấp, có lượt đếm được.
  1. `legacy_snapshot_ignored` là khoảng trống dự kiến, không thành lý do (`canary.py:31`, `:67-72`). Có ít nhất một lượt nên trạng thái là `ready`.
  2. `_read_whole` trả `True` ngay, không xét `uncounted_usage`.
  3. Mốc sớm nhất lấy từ tên tệp 05/12, nên 05 → 10/12 thành `COVERED` 0, vào `done`, `missing` rỗng.
- **Vì sao nêu dù SPEC ghi `ready` là đọc trọn:** cùng khoản đó viết _có lượt như vậy ⟹ người đó có dùng, không được nói 0 lượt_. Hai câu cho kết quả ngược nhau ở ca này, và VD-115c chỉ phủ ca _cả cửa sổ_ là bản cũ. Claude chỉ có lượt `advisor` hay `sidechain` trong vài ngày cũng vậy.
- **Mức ảnh hưởng:** số ngày dùng ở máy chủ không đổi, vì `PARTIAL` 0 cũng không phải bằng chứng dương. Hỏng ở chỗ báo sai là đủ dữ liệu và không cảnh báo.
- **Chữ thêm khoản 1:**
  > Kể cả khi trạng thái là `ready`: tệp sửa từ `since` trở đi có lượt không đếm mà **không** có lượt nào đếm được ⟹ ngày trong tên tệp và ngày sửa của tệp đó là `PARTIAL` nếu ngày đó 0 lượt.

  Thêm VD-115d đúng kịch bản trên: 05 → 10/12 `PARTIAL` và trong `missing`; từ 11/12 xét như thường. Tệp Codex thật có cả hai loại dòng nên phải xét từng tệp, không dùng cờ chung cả kho. Nếu Owner chấp nhận sai số này thì ghi rõ vào khoản 1.

### Nit
- **S-13.** Tiêu đề `SPEC-5A.md:1` ghi **0.9.18**; dòng 5 và 497 ghi 0.9.19. PROMPT bắt dừng nếu tệp không ghi 0.9.19. Sửa tiêu đề.
- **S-14.** VD-116b(b), _biến mất lúc đang đọc_, ra ba kết quả:
  - xóa trước khi tới lượt đọc ⟹ `PARTIAL` 0, có trong `missing` (đúng VD);
  - xóa ngay sau khi vừa đọc xong tệp đó ⟹ `os.stat` ném lỗi ngoài `try` (`validation.py:621`), cả nguồn thành `NOT_OBSERVABLE`;
  - xóa muộn hơn ⟹ `PARTIAL` có số, không vào `missing`.

  Ghi rõ: _biến mất sau khi Tool liệt kê, **trước** khi đọc tới tệp đó_.
- **S-15.** Lịch Windows và gỡ ghi danh:
  - `test_desktop_uninstall_frozen.py:102` và `:193` chạy EXE gỡ thật, EXE này đọc Task Scheduler thật (`desktop_uninstall.py:178`, `:521`), bộ chặn trong tiến trình không với tới. PROMPT cấm _đọc_ lịch thật nhưng Điểm dừng 2.1 bắt chạy bộ này. Ghi ngoại lệ: _được chạy, vì chỉ xóa lịch trỏ đúng thư mục tạm_.
  - Trình gỡ gọi `forget_device` sau khi đã xóa lịch: truyền `remove_schedule` rỗng như `primary_remove_hooks`, để không gọi PowerShell lần hai.
  - Gỡ ghi danh trong app chạy trên luồng giao diện (`desktop.py:688-698`), trái câu _tạo hoặc xóa chạy ở luồng nền_. Ghi ngoại lệ hoặc cho chạy nền.
  - Giữ tên `_SCHEDULE_OWNER` ở `desktop_uninstall.py`: `T/test_desktop_uninstall.py:157` nạp nó.
- **S-16.** L4 đổi câu _Chỉ lưu trên máy_ nhưng `T/test_dashboard.py:239` và `T/test_report.py:258` đang đòi câu này. Thêm hai tệp vào L4, ghi được đổi kỳ vọng theo khoản 8.
- **S-17.** Khoản 5 viết _thu lại sau 409 mà lỗi, bất kể kiểu lỗi ⟹ `rebuild_failed`_. Bản vá chỉ làm khi đã có lô được nhận (`be_uploader.py:648-652`). 409 ở lô 1 rồi `sqlite3` lỗi thì worker chết không in JSON, màn ghi `collector_exit_1`. Ghi rõ câu này chỉ áp khi đã có lô được nhận, hoặc sửa bản vá.
- **S-18.** L3c chỉ nói bản nguồn chưa ghi `error`. `desktop_cli.py:57-63` cũng không chép `error` khi không có broker trả lời. Thêm cả hai chỗ.

## 5. Đọc hoặc gửi trái ý, và treo
- **Gửi khi đã tạm dừng:** S-05.
- **Gửi dưới lần ghi danh khác:** S-03.
- **Hỏi khi đã tạm dừng:** S-10.
- **Đọc hoặc gửi công cụ chưa đồng ý:** không thấy đường mới. Lượt `refresh`, sau 409 và cửa sổ đóng đều đi qua `run_may_continue` trước khi đọc.
- **Không gửi được mỗi ngày:** S-01, S-04, S-11. Không thấy đường nào treo vô hạn.

## 6. Bản vá
- Ca `COVERED` 0 sai còn thấy: chỉ S-12.
- Tệp cụt đuôi, tệp ngắn lại, tệp cũ dùng tiếp, Antigravity có bước đang chạy và ca chạm trần số tệp đều ra đúng khi đọc mã.

## 7. Thứ tự L3a → L3d
- **L3a → L3c:** một phụ thuộc ngược, S-02.
- **L3b → L3c:** không. L3b chưa sửa `__main__.py` nên `scheduled-run` bản nguồn tạm chạy với `consent=None`, Điểm dừng 2.0 không bị ảnh hưởng.
- **L3c → L3d:** không. Bộ chặn PowerShell đúng là phải làm đầu L3d.

## Chưa kiểm được
- Không chạy test, mutation, EXE, app khay hay Task Scheduler. Tôi đọc `base.py`, `vd1.py` → `vd4.py` nhưng không tự xác nhận chúng xanh.
- `vd1.py` còn giữ kỳ vọng cũ của VD-118b (mã 0, có HTML; `:38-47`). Bản đúng là `vd4.py` N7. Nên bỏ ca cũ để Neon không chép nhầm.
- Không áp thử `PATCH-R10.diff`, không đo kiểu xuống dòng sau khi áp.
- Không kiểm `origin/dev`, trạng thái nhánh hay SHA; tin rằng `worktrees/tool-5a` đang ở `98e45fe` như đề bài.
- Không soát lại Phần 1 và U3 → U9; chỉ xem chỗ nối với Phần 0 và 2.
- Bố cục ô tóm tắt trên cửa sổ thật (VD-121) và hành vi `Register-ScheduledTask` với lịch của tài khoản khác: chưa thử.
