# Review đối kháng Tool-SEP `98e45fe..7aab91527` (Phần 0 "R10" + Phần 2)

Chỉ đọc bằng `git show/diff/grep`; không chạy test, Python hay EXE. Mọi `tệp:dòng` tính ở `7aab91527`. Mục ghi **[Đã lần]** là đã lần hết đường code. Mục ghi **[Nghi]** là chưa chắc.
C-1 và C-2 **vẫn còn ở HEAD hiện tại** (`dcd3aa9`): tôi đã đối chiếu hai đoạn này. Các mục khác chưa đối chiếu với HEAD.

**Kết luận: chưa đạt.** 2 Critical, 14 Required.
- Đường tự gửi của bản có app hiện không gửi được lượt nào.
- Bản nguồn có đường gửi công cụ mà nhân viên chưa đồng ý.
- Phần 0 không có lỗi Critical/Required.

---

## CRITICAL

### C-1. Quyền chạy của lượt tự gửi và lượt hỏi có `scope` không bao giờ tới worker (`frozenset` trong payload) [Đã lần]
- **Vị trí:** `desktop_requests.py:42` (`'excluded':frozenset()`), `:55-64` (`'scope':scope_set`), `:447`, `:463-465`; `desktop.py:700-707`, `:852`.
- **Kịch bản:**
  1. Đã bật tự gửi {Codex}, mọi thứ sẵn sàng, 17:00 lịch chạy.
  2. `_tick_auto_send` tạo `run_item = dict(auto_item)`. Chỉ khóa `consent` được đổi bằng `to_dict()`; khóa `excluded` cấp ngoài vẫn là `frozenset`. `issue_grant` giữ nguyên.
  3. Worker gọi `consume`: `_dispatch` **xóa grant** rồi trả payload. `_connection` gọi `json.dumps(reply)`, ném `TypeError`, bị nuốt ở `except (OSError,EOFError,ValueError,TypeError): pass`, kết nối đóng.
  4. Worker nhận `EOFError`, in `fresh_account_confirmation_required`, mã 2.
- **Kết quả sai:** mọi lượt tự gửi của bản có app hỏng, ngày nào cũng vậy. Lượt hỏi riêng cho công cụ mới hỏng y hệt vì `scope` là `frozenset`. Lỗi đóng an toàn (không gửi lén), nhưng tính năng chính của Phần 2 không chạy.
- **Trái:** §12.1 khoản 3; PLAN L2 đã cảnh báo đúng lỗi này (_"`frozenset` để nguyên sẽ ném `TypeError` bị nuốt"_).
- **Vì sao test xanh:** test chỉ gọi `broker._dispatch(...)` trực tiếp (không qua `json.dumps`) với payload tự dựng, hoặc giả `rpc`. Không test nào đưa grant của `_tick_auto_send` qua pipe thật.
- **Sửa:** `issue_grant` chỉ nhận danh sách khóa trắng đã đổi kiểu (`kind,state,enrollment_id,enabled_agents,consent`), và gọi `json.dumps` ngay lúc cấp để lỗi nổ ở app. Thêm test: lịch → `_tick_auto_send` → `authorized_worker_main` qua pipe thật, cho cả `auto` lẫn `scope`.

### C-2. Bản nguồn: tập tự gửi rỗng + phiên cũ quá 15 phút ⟹ chạy với `consent=None` và gửi công cụ chưa đồng ý [Đã lần]
- **Vị trí:** `__main__.py` ~`439-461`: `if dec.allowed and not run_tools: … return 2`, rồi `consent = None; if doc_now is not None and run_tools: consent = RunConsent(...)`, rồi `upload_main(worker_args, consent=consent)`.
- **Kịch bản:** `autoSend` {codex}. Codex bị rút phép từ hôm trước (cache còn {claude}), hoặc nhân viên bỏ chọn Codex và chọn Claude. Lịch chạy mỗi ngày một lần nên `check_cached` gần như luôn trả `verification_stale`.
  1. `dec.allowed=False`, nhánh `tool_not_allowed` bị bỏ qua.
  2. `run_tools=∅` ⟹ `consent=None` ⟹ `upload()` chạy như `be-upload` gõ tay, `keys` = mọi công cụ được phép.
  3. Tool **đọc và gửi Claude**, mã 0. Vì không có `consent` nên cũng không kiểm tạm dừng hay bỏ tự gửi giữa lượt.
- **Trái:** §12.1 _"lượt tự gửi thì ∩ thêm `autoSend.tools`"_, _"Tập của lượt rỗng ⟹ không đọc, không gửi"_; VD-53h(b); PLAN L3b _"`scheduled-run` luôn truyền"_ consent.
- **Vì sao test xanh:** VD-53h(b) ghim đồng hồ đúng bằng `verified_at` nên `dec.allowed=True`, ca không xảy ra ngoài đời.
- **Sửa:** `not run_tools` ⟹ luôn `tool_not_allowed`, bỏ điều kiện `dec.allowed`. `scheduled-run` không bao giờ được gọi `upload_main` với `consent=None`. Thêm test với phiên cũ 24 giờ.

---

## REQUIRED

### R-1. Kiểm lời đồng ý "lúc bấm" là kiểm rỗng: `epoch` đổi khi hộp đang mở không bị phát hiện [Đã lần]
- **Vị trí:** `desktop.py:816-837`. `RunConsent` dựng từ trạng thái đĩa **tại lúc bấm**, rồi so ngay với chính trạng thái đó. Yêu cầu chờ không lưu `epoch`/tập lúc hiện hộp.
- **Kịch bản:** hộp mở từ sáng ở epoch A. Lượt xác minh nền nhận `acceptFromAt` mới, epoch B, công cụ như cũ (`_sync_effective_agents` chỉ để ý công cụ). Nhân viên bấm OK, lượt chạy với B.
- **Thêm:** tập co lại giữa hai nhịp thì `:801` xóa dấu tick nhưng `:804` đặt lại dấu tick cũ.
- **Thêm:** nhánh sai (`:832-837`) chỉ đóng yêu cầu, không hỏi lại.
- **Trái:** khoản 1 (_"`enrollmentId`, `epoch` như cũ… bằng tập lúc hỏi"_, _"lượt hỏi ⟹ hỏi lại"_), VD-53b "hộp đang mở".
- **Sửa:** chụp (`enrollmentId`, `epoch`, tập) khi yêu cầu lên chỗ hiện và mỗi lần đổi `consent_id`; lúc bấm so với bản chụp; lệch ⟹ đổi `consent_id`, bỏ tick, giữ yêu cầu.

### R-2. Tạm dừng khi đang gửi (ghi tệp **thành công**) giết worker, mất `days` [Đã lần]
- **Vị trí:** `desktop.py:2070-2072`.
- **Kịch bản:** lô 1 đã nhận, bấm _Tạm dừng_, ghi được. Ngay nhịp kế, `tick()` thấy `controller.paused` và lượt `auto` đang chạy ⟹ `stop_active_run()` + `_finish_run(forced_error='paused')`. Tệp trạng thái không có `days`, không có `result`, mã 3. Worker vừa xong đúng nhịp đó cũng bị báo `paused`.
- **Trái:** khoản 1 (chỉ đóng tiến trình khi _"ghi lỗi"_), khoản 5 (_"dừng trước lô kế"_), VD-53d(c) (_"`days` có ngày của lô 1"_), bảng khoản 4 (0/2, mã 2).
- **Sửa:** chỉ giết khi `_pause_save_pending`; ghi được thì để worker tự dừng qua `run_may_continue`.

### R-3. `result` bị thiếu ở nhiều kết cục `paused`/`auto_send_off` [Đã lần]
- **Vị trí:** `desktop_requests.py:624-628` (worker chỉ in `{'error': reason}`), `desktop.py:874-876`, `:918-925`, `:938-946`.
- **Kịch bản:** bỏ tự gửi sau khi cấp quyền, trước khi worker nhận ⟹ tệp trạng thái có `error:auto_send_off` nhưng không có `result`, `reportExit`, `uploadExit`.
- **Trái:** bảng khoản 4 (`result` là `auto_send_off`/`paused`, 0/null), VD-53d.
- **Sửa:** một hàm chuẩn hóa kết quả cho hai mã này, dùng ở cả bốn chỗ.

### R-4. App do lịch mở vẫn tự tạo yêu cầu cập nhật và bật bảng lên màn hình [Đã lần]
- **Vị trí:** `desktop.py:291-294` chỉ chặn trong `__init__`; `:2079` `if self.gate.due():self._request()`; `RunGate` `initial_delay=30`, `interval=900`.
- **Kịch bản:** app đóng, lịch mở `--scheduled`.
  - Máy `STOPPED` hoặc không công cụ nào sẵn sàng: `_auto_finish_slot` không dời `next_due` ⟹ quá 30 giây sau khi mở, chỗ tự gửi trống là `_request()` ⟹ `panel.show()`.
  - Lượt chạy xong bình thường: bảng bật lên 15 phút sau.
- **Trái:** khoản 3 _"không tự tạo yêu cầu cập nhật, không hiện bảng điều khiển"_; VD-53h(e) "không hộp hỏi".
- **Sửa:** lưu cờ `scheduled`, chặn `due()` tới khi người dùng tự mở bảng (RPC `show` hoặc menu khay).

### R-5. App mở lúc mất mạng: lặp kiểm CLI suốt 10 phút rồi ra `collector_busy`, không phải mã 6 [Đã lần]
- **Vị trí:** `desktop.py:646-653`; `desktop_setup.py:637-657` (`verify_now` bị từ chối ⟹ kết quả không có `accounts`).
- **Kịch bản:** app do lịch mở, chưa có ảnh chụp, máy chủ không gọi được. `accounts` thiếu ⟹ `_start_auto_check()`; kiểm xong vẫn thiếu ⟹ kiểm lại ngay, lặp tới 600 giây. Mỗi vòng khởi chạy các CLI. Kết cục `collector_busy`, mã 2.
- **Trái:** VD-50 (mã 6 ra tới tệp trạng thái), khoản 3 (_"Kiểm lại đúng một lần"_).
- **Sửa:** ảnh chụp có `accountsSkipped` ⟹ kết thúc theo lý do cổng (`retry_later` ⟹ 6); đếm cả lần kiểm đầu.

### R-6. Mọi công cụ bị rút **giữa** lượt tự gửi ⟹ báo thành công mã 0 kèm HTML rỗng [Đã lần]
- **Vị trí:** `be_uploader.py:503-532`, `:581-584`; `desktop_worker.py:1025-1040`.
- **Kịch bản:** người dùng chọn {Codex, Claude}, `autoSend` {Codex}; gặp 409, phiên mới chỉ còn Claude. `verify_now` vẫn cho qua ({claude} khác rỗng), `keys=∅`, `_check_consent([])` qua, vòng lặp `break`. Kết quả `NOTHING_TO_SEND`/`COMPLETE`, mã 0, và `_refresh_once` dựng HTML không có nguồn nào, thay báo cáo cũ.
- **Biến thể:** bị rút ngay ở lần hỏi phiên đầu của worker ⟹ mã 0 không HTML, app ghi `invalid_report_result`.
- **Trái:** khoản 4 (_"rỗng giữa lượt thì theo SPEC-5A §10.11 khoản 3"_ ⟹ `tool_not_allowed`, mã 2, không HTML mới).
- **Sửa:** sau mỗi `_verify_and_extract`, có `consent` mà `keys` rỗng ⟹ `UploadStop(2,'tool_not_allowed')`.

### R-7. `read_paused` không bắt `UnicodeDecodeError`: tệp hỏng byte ⟹ app không mở được [Đã lần]
- **Vị trí:** `collection_policy.py:1296-1303` (`read_text` chỉ bắt `FileNotFoundError`, `OSError`; `UnicodeDecodeError` là `ValueError`). Gọi ở `desktop_worker.py:132`, `enrollment.py:1491`, `__main__.py` (~427), `run_may_continue`.
- **Kịch bản:** `desktop-state.json` có byte `0xFF` ⟹ `RefreshController._load` ném ra `TrayApplication.__init__` ⟹ hộp lỗi _Không khởi động được_, lần nào mở cũng vậy. Đây là hồi quy: bản cũ bắt `ValueError`.
- **Trái:** khoản 1 _"tệp có mà không đọc được ⟹ coi là đang dừng"_, VD-53j ca ba.
- **Sửa:** gộp `read_text` vào khối `try` bắt `ValueError`. Test hiện chỉ dùng JSON sai cú pháp.

### R-8. Một CLI bị gỡ hoặc cập nhật ⟹ hỏng cả lượt tự gửi, kể cả công cụ tốt [Đã lần]
- **Vị trí:** `desktop_requests.py:676-680` trả `cli_readiness_changed_recheck_required`; `desktop.py:980` chỉ kiểm lại với `account_readiness_changed…` và `ACCOUNT_ERRORS`.
- **Kịch bản:** `autoSend` {Codex, Claude}, app mở nhiều ngày với ảnh chụp cũ "sẵn sàng", `claude.exe` tự cập nhật (định danh tệp đổi ⟹ `_selected_path` trả `None`). Cả lượt kết thúc mã 2, Codex không được gửi. Hôm sau lặp lại, tới khi có gì đó kích hoạt kiểm CLI.
- **Trái:** khoản 3 _"Sẵn sàng xét từng công cụ… CLI của nó đã cài xong"_, tinh thần MUT-37 vế 1.
- **Sửa:** coi mã này như lỗi tài khoản ở nhánh `auto`.

### R-9. Hỏi lại sau khi lượt có `scope` hỏng làm mất `scope` và đè tệp trạng thái của lịch [Đã lần; hiện bị C-1 che]
- **Vị trí:** `desktop.py:953, 959, 977, 1000`: `_request(kind, state, open_after)` không truyền `scope`.
- **Kịch bản:** đồng ý câu hỏi riêng cho Claude, worker trả `claude_login_required`. App tạo yêu cầu **đủ công cụ**, đòi cả tick và sẵn sàng của Codex. `enqueue` không có `scope` nên đổi `latest_upload` và ghi `queued` đè kết quả lịch.
- **Trái:** khoản 6 _"giữ nguyên… `scope`"_, khoản 3; PLAN L3a _"không bao giờ đổi khóa này"_.
- **Sửa:** `_request` nhận `scope`.

### R-10. Bấm _Có_ (lịch) rồi _Gỡ ghi danh_ ngay ⟹ lịch còn lại sau khi gỡ [Đã lần phần khóa nút; thứ tự hai lệnh là suy luận]
- **Vị trí:** `desktop.py:1016-1027` không xét `_schedule_busy()`; `:1906-1931`.
- **Kịch bản:** luồng nền đang chạy `owner()` rồi `install`. _Gỡ ghi danh_ vẫn bấm được, lệnh xóa chạy xong trước, sau đó `install` mới đăng ký lịch. `_poll_schedule_task` còn ghi câu _Có_ vào `.runtime` vừa xóa.
- **Trái:** khoản 7 _"Gỡ ghi danh cũng xóa lịch"_ (`D25-29`).
- **Sửa:** thêm `_schedule_busy()` vào điều kiện bận; kiểm lại binding ngay trước `install`.

### R-11. Gỡ ghi danh mà xóa lịch lỗi ⟹ không còn cách bấm _Không_ [Đã lần]
- **Vị trí:** `desktop.py:1385-1387`: hết ghi danh thì cả hai nút mờ. `schedule_remove_failed` (`enrollment.py:264`) không có trong `REASON_LABELS_VI`, màn hiện _Lỗi chưa rõ_.
- **Trái:** khoản 7 _"xóa không được thì vẫn gỡ, màn báo và dòng này bấm Không được"_. Câu này đọc ngược với _"Dòng này chỉ mờ khi chưa ghi danh"_; coder tự chọn, không ghi GAP.
- **Sửa:** giữ nút _Không_ bật khi còn `schedule_root` hoặc vừa có cảnh báo đó; thêm câu tiếng Việt.

### R-12. `consent set SCHEDULE yes` không ghi `schedule_root` [Đã lần]
- **Vị trí:** `__main__.py` ~`308-327`.
- **Kịch bản:** bật lịch bằng lệnh, chuyển thư mục cài, mở app. Không có `schedule_root` nên không chuyển lịch; lịch trỏ vào thư mục đã mất và không báo gì.
- **Trái:** khoản 7 _"tạo lịch xong thì ghi `schedule_root`"_.
- **Sửa:** đưa phần tạo/xóa + ghi khóa vào một hàm chung ở `desktop_schedule.py`.

### R-13. Màn ghi danh không có thông báo cho nhân viên [Đã lần]
- **Vị trí:** `desktop_panel.py`: diff chỉ đổi `step2_hint`; không có chữ nào về kho được đọc, trường được gửi, email. Hai tệp `USER_GUIDE_VI.md`, `QUICKSTART-TEST.md` cũng thiếu danh sách kho. Phần thêm mới không nêu ứng dụng nào ghi vào kho.
- **Trái:** khoản 9 (_"ở màn ghi danh, …"_), PLAN L4. Không ghi GAP.

### R-14. Test không đi đường thật nên hai lỗi Critical lọt
Xem bảng cuối. PROGRESS ghi PASS cho VD-50 → VD-55b (VD-56 chờ Owner) là quá mức thật. "44/44 MUT CAUGHT" không chứng minh luồng chạy được.

---

## OPTIONAL
1. **`_start_auto_check()` trả `False` bị bỏ qua** (`desktop.py:658-661`, `:985-986`): hook agy đang tự kiểm (`hooks.busy`) thì cờ `rechecked` vẫn bật, công cụ bị loại mà chưa hề kiểm lại. [Đã lần]
2. **Xếp lại đè `auto_pending`** (`:966`, `:985`): lịch gọi lần hai lúc lượt đầu đang chạy thì yêu cầu đó bị ghi đè, người gọi chờ hết 20 phút, `latest_upload` kẹt ở yêu cầu mất. Cần ghép `clients`. [Đã lần]
3. **Gắn lại bản cài làm mất _tạm dừng_ chỉ có trong bộ nhớ** (`:901-903`): vừa bấm dừng mà ghi lỗi, một lượt hỏi trả `rebind_required` ⟹ nạp `False` từ đĩa. Ngoài ra `:528` và `:482` chỉ đọc đĩa, không xét `controller.paused`. [Đã lần]
4. **Không tạo câu hỏi công cụ mới, không ghi `awaitingTools`** khi lượt tự gửi kết thúc sớm (`tool_not_allowed`, lỗi tài khoản, quá hạn). Công ty đổi hẳn Codex sang Claude thì lịch không bao giờ hỏi Claude. [Đã lần; SPEC hai nghĩa]
5. **Tạo lịch có thể mất tới 75 giây** (`owner` + `owner` + `install`, mỗi lệnh 25), SPEC ghi tối đa 25. Hết giờ giữa `install` thì lịch có thể đã tạo mà màn báo lỗi. [Đã lần / Nghi vế sau]
6. **Lượt `refresh`** (`desktop_worker.py:772-788`): đồng ý {Codex}, phiên mới chỉ còn Claude ⟹ báo cáo rỗng, mã 0. [Đã lần]
7. **`empty_window`** (`:1025-1039`): không hỏi lại `run_may_continue` sau bước kiểm tài khoản; vừa bỏ tự gửi vẫn đọc tại máy (không gửi). [Đã lần]
8. **Ô tóm tắt cao 46 điểm ảnh** nhưng mỗi loại dòng cho tới 320 ký tự; có đủ kết quả + thiếu ngày + công cụ bị loại thì nhiều khả năng bị cắt. Câu "xem báo cáo" trỏ tới HTML không có lý do từ chối. [Nghi, chờ ảnh VD-121]
9. **Người giữ mới ghi danh đè mà không gỡ trước:** lịch cũ còn chạy trong khi dòng `SCHEDULE` ghi _Chưa trả lời_. [Nghi]

## NIT
- Bỏ tự gửi lỗi thì màn hiện câu của `state_busy`, SPEC ghi _Chưa bỏ được, thử lại_.
- `desktop_panel.py:456` còn nói xác nhận _trước mỗi lượt thu thập_.
- Cùng công cụ: màn ghi _Claude_, HTML ghi _Claude Code_.

---

## Phần 0 (R10)
Không tìm thấy lỗi Critical/Required ở: ngày 0 lượt là `COVERED`, 409 bỏ ảnh chụp, `days` ở mọi điểm dừng, `rebuild_failed`. Đổi kỳ vọng test cũ khớp GAP-40/41. VD-121 còn chờ ảnh.

## Câu SPEC hai nghĩa mà coder tự chọn, không ghi GAP
1. "Kiểm lại đúng một lần" khi chưa có ảnh chụp nào: chọn không giới hạn (R-5).
2. Dòng `SCHEDULE` sau khi gỡ mà xóa lịch lỗi (R-11).
3. "Sau lượt tự gửi, app tạo lượt hỏi riêng" khi lượt đó không chạy được (Optional 4).
4. Tạm dừng ghi lỗi giữa lượt: bảng ghi mã 2, code trả 3.
5. Bản nguồn _"lý do khác ⟹ trả ngay"_: chuyển thư mục bản nguồn thì `check_cached` trả `binding_mismatch`, lịch dừng ở đó. Trước đây `upload_main` tự gắn lại, nay lịch hỏng tới khi có lệnh khác gắn lại. [Đã lần]

Test đổi kỳ vọng mà thiếu lý do SPEC: không thấy.

## Code chết, trùng lặp
- `be_uploader.py:589-590` không tới được (`keys` rỗng đã `break` ở `:581`).
- `desktop_uninstall.py:163-175` `_SCHEDULE` không còn ai gọi. `_SCHEDULE_OWNER` có hai bản; `test_desktop_uninstall.py` kiểm bản cũ, bản đang chạy ở `desktop_schedule.py` không được kiểm.
- `report_html._fmt_ranges_vi` chép lại `desktop.day_ranges`, dù PLAN F6 bảo dùng lại.
- `_start_background_verify` lặp thân `_tick_verify`; `desktop_requests.py:670-675` lọc lại lần hai; `desktop.py:651-653` hai nhánh đều `return`.

---

## VD so với test thật (Phần 2)

| VD | Thiếu hoặc giả |
| --- | --- |
| 50 | gọi thẳng `upload_main`; không qua `scheduled-run`, không đọc tệp trạng thái |
| 51 | (b) không kiểm app hiện lượt hỏi mới |
| 51b | (a)(b) gọi `upload()` với `collect`/`load_config` giả; (c) giả `_refresh_once`; không kiểm "không mở lịch sử Claude" |
| 51c | thiếu ca lô 2, thiếu lịch kế gửi bù Claude |
| 52 | chỉ bản nguồn; thiếu app hỏi và chọn _Không_ |
| 52b | chỉ hàm lưu; thiếu "lịch phải hỏi" |
| 53, 53f | không test nào chạm đoạn tạo câu hỏi `scope`/`awaitingTools` trong `_finish_run`; thiếu hai ngày, (a)/(b), "chỉ một câu hỏi" |
| 53b | thiếu "hộp đang mở" và "hỏi lại"; ca `enrollmentId` sửa lời đồng ý thay vì đổi trạng thái |
| 53c | chỉ mức U, SPEC đòi C; thiếu lịch kế |
| 53d | (a) không có; (b) chỉ `auto_send_off`, không kiểm "không GET"; (c) ca ba chỉ kiểm `_save()` trả `False`; bỏ sót R-2 |
| 53e | (b) chỉ `_dispatch`; không ca nào gửi xong |
| 53g | không đếm worker qua hai ngày; (b) tự đặt `rechecked=True`; (d) dùng `setup.busy`, không có lượt 15 phút trước đó |
| 53h | (a)(b)(e) bản EXE không có; (a) app đang đóng chỉ kiểm hàm dựng (bỏ sót R-4); (b) che C-2; (c) giả `upload_main` |
| 53i | chỉ chọn công cụ với controller giả; không gửi thật, không gửi bù |
| 53j | thiếu ca bốn; không ca nào kiểm lịch ra `paused` sau khi mở lại |
| 53k | chỉ `RunGate`; không gửi {Claude} |
| 54 | `report_to_open()` chỉ ở (b); (d)(e) chỉ kiểm có chuỗi `08/12`, không kiểm đủ danh sách nhận/chưa |
| 55 | không có ca script tạo lịch lỗi (chỉ ca lịch của bản khác) |
| 55b | hai ca trong bảng đạt; thiếu nhánh `none` và nhánh lỗi của khoản 7 |

---

## Phạm vi đã đọc
- **Đọc hết:**
  - Hợp đồng: SPEC-DOT-5 §12, SPEC-5A §10.10–10.11, PLAN Phần 0 và 2, luật cứng của PROMPT.
  - Diff `ai_collector/` của `collection_policy`, `be_uploader`, `desktop_worker`, `desktop_requests`, `desktop`, `desktop_schedule`, `desktop_cli`, `__main__`, `enrollment`, `desktop_accounts`, `desktop_errors`, `desktop_uninstall`, `desktop_panel`, `report_html`, `report`, `be_batch`, `validation`; hai script lịch (không đổi trong khoảng này).
  - Test: `test_auto_send`, `test_schedule_consent`, `test_send_statement`, `test_r10_…`, diff các test cũ.
- **Đọc lướt:** phần code cũ quanh diff ở `desktop.py`, `desktop_setup.py`, `desktop_jobs.py`; PROGRESS (bảng VD/MUT/GAP); tài liệu và runbook; SPEC-5A §3.
- **Không kiểm:** không chạy test, đột biến hay EXE; không kiểm lại các dòng MUT "CAUGHT"; Task Scheduler thật và hiện tượng nháy cửa sổ `powershell.exe` lúc 17:00; bố cục màn thật; code Phần 3 (chỉ đối chiếu C-1, C-2 ở HEAD).
