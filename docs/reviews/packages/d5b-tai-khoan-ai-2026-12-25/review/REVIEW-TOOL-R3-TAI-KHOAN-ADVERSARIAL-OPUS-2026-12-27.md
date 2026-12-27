# Review đối kháng Tool R3: phần gửi, tài khoản, worker (`a116338..c37e32d`)

**Kết luận: chưa đạt.** Có 1 Required trong mã và 1 Required về test.
- **Mã (B-1):** worker đã giữ đúng kết quả gửi, nhưng app khay biến nó thành lỗi `invalid_report_result`. Vậy `D27-23` chưa đạt trên bản EXE.
- **Test (T-1):** VD-81(d) ca một ghi PASS "chứng minh có thử lại", nhưng bỏ hẳn phần thử lại thì test vẫn xanh.
- **Không thấy:** đường gắn nhầm người mới, đường gửi hay đọc công cụ đã rút, hay tự khóa mình ở hàng lần đọc.

Skill đã đọc: `doubt-driven-development`. Không chạy phản biện chéo model, không tạo subagent. Ca thử mới nằm ở `D:/FPT/FALL2026/.dev/tool-r9-review/r3opB/tests/test_zz_r3b*.py`, bản gốc `a116338` để so ở `r3opB/_base`. Mã sản phẩm trong bản sao đã trả về đúng `c37e32d` sau đột biến (đã so tệp). Worktree sạch.

## 1. Lỗi trong mã

### B-1. Required. Gửi xong mà không có HTML thì app báo lỗi, `COMPLETE` thành mã 2
- **Chỗ:** `ai_collector/desktop_worker.py`, `_completed()` (khoảng dòng 301–312). Hàm này đòi `report` là tệp hợp lệ; `report: null` ⟹ `_failure('invalid_report_result')`. Sau đó `desktop.py`, `_finish_run` (dòng 1322–1340) lấy `last_error` làm `error` và đặt mã 2.
- **Ca đã chạy** (app thật, pipe thật, worker thật; bấm _Tạm dừng_ bằng `command(3)` khi lô cuối đang chờ trả lời):

| Ca | SPEC đòi | Bản này trả | `a116338` trả |
| --- | --- | --- | --- |
| mọi ngày được nhận, bấm Tạm dừng | mã 0, `COMPLETE`, không `error` | **mã 2**, `COMPLETE`, `error: invalid_report_result` | như bản này |
| một ngày `REJECTED`, bấm Tạm dừng | mã 7, `PARTIAL`, không `error` | mã 7, `PARTIAL`, **`error: invalid_report_result`** | mã 2, `paused` |
| gửi xong, không ghi được HTML | mã 0, `COMPLETE` | **mã 2**, `COMPLETE`, `error: invalid_report_result` | mã 2, `collector_exit_2` |

- `scheduled-upload-status.json` cũng ghi `error` này.
- **Chỉ đọc mã:**
  - Mọi nhánh "không HTML mới" khác (đổi mốc, đổi cờ, bỏ chọn công cụ, hết quyền thu) đi cùng đường.
  - Vì `error` khác rỗng, `_finalize_upload_result` không tính lại `result` từ danh sách đã gộp. Lần thử đầu có ngày `REJECTED`, lần cuối xong mà không có HTML ⟹ vẫn `COMPLETE`, trái khoản 11.
- **Vi phạm:** khoản 10 §15.1, `D27-23`, VD-109(b), khoản 6 §13.
- **Sửa nhỏ nhất:** trong `_completed()`, khi `reportExit == 0`, `uploadExit` là 0 hoặc 7 và `report` là `None` ⟹ coi là xong, giữ `self.report` cũ, không đặt `last_error`. Thêm ca VD-109(b) đi qua app.
- **Nguồn:** có từ trước. R3 sửa phía worker mà không sửa phía app.
- **Đã chạy:** `test_zz_r3b_app`, 3 ca đỏ, ca đối chứng xanh.

### B-2. Optional. Ngoại lệ sau bước HTML vẫn đổi kết quả gửi
- **Chỗ:** `desktop_worker.py`, `except (TimeoutError, OSError, ValueError): if report_exit == 0: upload_exit = 2` và lời gọi `_post_refresh_setup_tasks` sau đó.
- **Ca:**
  - `cleanup_after_success` ném `PermissionError` ⟹ mã 2, `uploadExit` 2, trong khi `result` là `COMPLETE` và HTML đã có.
  - `cleanup_setup_after_refresh` ném lỗi ⟹ ngoại lệ thoát khỏi `upload_main`, mất cả `days`. Ở EXE, `authorized_worker_main` sẽ trả `fresh_account_confirmation_required` (phần EXE chỉ đọc mã).
- Lỗi do tôi chèn. Tôi không tìm được đường tự nhiên, vì hai hàm này tự nuốt phần lớn `OSError`.
- **Sửa:** phần gửi đã kết thúc thì hai lời gọi dọn có `try` riêng, không chạm `upload_exit`.
- **Đã chạy:** `test_09`, `test_10`. Có từ trước.

### B-3. Optional, cần chốt cách đọc. `autoSend.tools` hẹp đi trước HTML, vé còn hạn, thì mất HTML
- **Chỗ:** `_five_conditions_hold`, dòng `base_tools and live_t != base_tools`. Nó chạy **trước** khi hỏi cổng, nên áp cả khi cổng còn cho qua.
- **Ca:** `autoSend` {Codex, Claude}, gửi xong, còn {Codex}, `epoch` như cũ. `a116338` có HTML của Codex. Bản này không có HTML.
- Gạch đầu khoản 10 ghi _cổng cho qua ⟹ dựng như khoản 10 §14_, tức tính tập ngay trước khi đọc. Gạch cuối (_mọi trường hợp còn lại_) thì có thể đọc ngược lại. Coder không ghi GAP.
- **Sửa:** chỉ so tập khi vé cũ; cổng cho qua thì dựng với tập hẹp.
- **Đã chạy:** `test_03`. Do R3.

### B-4. Optional. Hết ba lần rồi vẫn ghi sổ ở bước HTML
- **Chỗ:** `__main__.py`, nhánh `local-report` (khoảng dòng 660–681). Observer được tạo mới, không biết Codex đã lỗi trong lượt.
- **Ca:** B bị từ chối đủ ba lần, rồi bước HTML đọc thấy A ⟹ ghi thêm hai lần, khoảng của A kéo dài qua giờ đọc B.
- Trái câu _không ghi thêm ở các cổng sau của lần dựng đó_. Hậu quả thực tế thấp vì hai lần đọc cách nhau vài giây.
- **Sửa:** truyền trạng thái lỗi Codex của lượt vào bước HTML để không tạo observer.
- **Đã chạy:** `test_zz_r3b_q.test_1`. Có từ trước.

### B-5. Optional. Lần đọc Codex ở `local-report` bị từ chối vì vé thì mất im lặng
- **Chỗ:** `make_codex_observer(state_dir, RUNTIME_ROOT, active_ticket)` không có hàng chờ và không có `on_write_error`.
- **Ca:** bước HTML đọc thấy C đúng lúc `epoch` đổi ⟹ sổ không có C, không báo gì. Lượt gửi lúc đó đã xong nên thân gửi không sai. Lần sau đọc A thì khoảng của A nối liền qua C.
- Khoản 8 nói về hàng của lần dựng gửi, nên có thể xếp ngoài phạm vi.
- **Đã chạy:** `test_zz_r3b_q.test_2`. Có từ trước.

### B-6. Nit. `refresh` mất liên kết giữa chừng trả `binding_mismatch` thay vì lý do của cổng
- `desktop_worker.py`, đầu khối kiểm lại của `refresh_main`. Cổng trả `not_enrolled` khi thiếu liên kết, `enrollment_closed` khi đang gỡ. Mã vẫn là 2 và không đọc gì.
- **Sửa:** gọi `check_cached` trước rồi trả lý do của nó.
- **Đã chạy** (thiếu liên kết): bản cũ ra `not_enrolled`. Do R3.

## 2. Test không chứng minh được điều đã nêu

Mỗi đột biến dưới đây tôi đã chạy, test **vẫn xanh** trong các mô-đun nêu ở cột cuối. Tôi không chạy trọn bộ.

| Mã | Mức | Test | Đột biến hoặc thiếu sót | Đã chạy với |
| --- | --- | --- | --- | --- |
| **T-1** | **Required** | VD-81(d) ca một (S7 mục 8), PROGRESS ghi PASS | Claude chỉ thử **một** lần. Đo thật: với `timeout=0.2`, một lần thử chờ khoảng 0,67 giây trên máy này, nên khóa 0,32 giây nhả ngay trong lần đầu (khóa 0,6 giây cũng vậy). Sửa: chỉ nhả khóa sau khi thấy lần thử đầu đã ném lỗi | chính test đó |
| T-2 | Optional | Khoản 10, _kể cả ngoại lệ_ | bỏ `except Exception` của bước HTML; HTML lỗi thì đổi `reportExit` | S4, S5, 86 test ở 5 mô-đun worker |
| T-3 | Optional | VD-109(b), mức C, "bấm Tạm dừng" | test ghi thẳng `desktop-state.json` và gọi `upload_main`, không qua app. Vì vậy không thấy B-1 | đọc, cộng `test_zz_r3b_app` |
| T-4 | Optional | Lỗi ghi không dính sang lần dựng sau | bỏ `pre_transient_tools.clear()` | S4, S5, `test_r2_r5`, `test_r1_a1_a3` |
| T-5 | Optional | Hết ba lần thì không ghi tiếp | bỏ kiểm `is_disabled` ở `_observe` | như T-4 |
| T-6 | Optional | Khoản 9, bốn nhánh | bỏ chặn tập rộng ra; bỏ xét tạm dừng; bỏ trả lý do của cổng; máy chủ lỗi mà vẫn đọc | S4, S5, 86 test worker |
| T-7 | Optional | VD-99(d) (S7 mục 5), _qua worker của app_ | `authorized_worker_main` không thu hẹp `check_names`. Test gọi thẳng `upload_main` với bước kiểm giả | `test_r2_r5` |
| T-8 | Optional | VD-107(c), _hàng có A rồi B_ | hàng không bao giờ có cả hai: các lần ghi thấy [A], rồi [B]. Chú thích trong test sai. Tôi thử hàng [A, B] thật: mã đúng | `test_zz_r3b_q2` |
| T-9 | Optional | Hàng bị từ chối `tool_not_allowed` lúc **ghi bù** | coi như lý do khác, bỏ hàng im lặng | S4, `test_r2_r5` |
| T-10 | Nit | VD-109(d) | SPEC ghi lỗi mạng, test dùng 503; `error` chỉ kiểm khác rỗng; không kiểm ngày `REJECTED` còn trong `days` | đọc |
| T-11 | Optional | VD-107, 108, 109 | không giả `codex_account_snapshots`, nên bước HTML gọi `codex.EXE` **thật** trên `PATH` (9 lần gọi trong ba test), chạy trên hồ sơ giả. Kết quả phụ thuộc máy | `test_zz_r3b_spawn` |

Đột biến bị bắt đúng: đặt lại số lần thử khi vào hàng (VD-107); bỏ lấy vé mới trước HTML (VD-109); bỏ `observe` ở `collect_snapshot` (S7 mục 11). Bỏ riêng phép so cờ, mốc hoặc tập trong `_five_conditions_hold` cũng xanh; với cờ và mốc, có phép so thứ hai trên vé mới nên tôi không tính là lỗ hổng.

**PROGRESS sai số liệu:**
- Ghi _1975 PASS_, nhưng 1977 − 22 bỏ qua − 2 hỏng = **1953**.
- GAP-60 ghi `setup.py::discover_codex_cli`, còn diff đổi `write_setup_config`.
- `test_VD_16c` hỏng khi chạy trọn bộ. Tôi chưa tìm nguyên nhân.

## 3. Lỗi lượt trước đã đóng chưa

| Lỗi | Trạng thái | Bằng chứng |
| --- | --- | --- |
| U-07 / F1 (ghi bù mất) | Đóng | `test_t1` xanh |
| U-07 / F6 (không có phiên Codex) | Đóng | `test_t7` xanh, sổ có 2 khoảng |
| U-08 / F2 (`refresh` đọc Claude) | Đóng | ca thử mới, 7 cách đổi, không mở Claude lần nào |
| U-09 / F3 (`PARTIAL` thành `verification_stale`) | Đóng | `test_t3_partial_epoch` xanh, có HTML |
| U-09 / F5 (`PARTIAL` rồi tạm dừng) | **Đóng ở worker, chưa đóng ở app** | worker mã 7; app thêm `error` (B-1) |
| U-11 / F4 (`awaitingTools`) | Đóng | `test_t4` xanh cả hai ca |
| U-15 / T1a (hàng chờ của EXE) | Đóng | đọc test: VD-95(d) đi qua mã EXE thật. Kết quả MUT-63 vế 1, 2 lấy từ PROGRESS |
| U-15 / T1b (cổng sổ Claude, Antigravity) | Đóng | đọc test; MUT-63 vế 3, 4 lấy từ PROGRESS |
| U-15 / VD-81(d) | **Chưa đóng** | T-1 |
| U-15 / VD-99(d) | Đóng một phần | T-7 |
| F7 (`state_mismatch`) | Không soi | thuộc khoản 13, phần của reviewer kia |
| F8 (mã thừa) | Đóng | grep không còn tên nào |

**Hai ca thử cũ phải sửa hoặc thay vì dữ kiện sai:**
- `test_t3_partial_paused`: tạm dừng ở lô đầu khi còn lô hai, nên ra `paused` là đúng. Đã sửa thành tạm dừng ở lô cuối, nay xanh.
- `test_t5` nhánh _công ty_: máy chủ giả vẫn cho Claude, nên vé mới có lại Claude và vẫn đỏ. Tôi giữ nguyên, thay bằng `test_20` ca `company` (máy chủ thật sự rút), xanh.

`test_zz_probe3`: 2/2 xanh.

## 4. Kỳ vọng cũ bị đổi

| Test | Đổi | Căn cứ |
| --- | --- | --- |
| VD-81(d) ca một | giữ khóa 0,12 → 0,32 giây | S7 mục 8, chưa đạt mục đích (T-1) |
| VD-95(d) | bước kiểm giả thành đường EXE thật | S7 mục 3, chặt hơn |
| `_FakeCodexRpcSession` | thêm `limitId`, `windowDurationMins` | cần cho bước kiểm hạn mức thật |
| VD-96(e) | thêm tổng 5 lượt | S7 mục 7 |
| VD-99(b), VD-99(d) | thêm ca công ty rút; (d) thêm bước kiểm tài khoản, `under_tray` thành `True` | S7 mục 5 |
| VD-80 | thêm hai ca sổ Claude, Antigravity | S7 mục 4 |
| Nối dây `local-report` | hai tài khoản khác nhau | S7 mục 11 |

Không thấy kỳ vọng nào bị nới để xanh.

## 5. Đã soi, không thấy lỗi thêm
- **Hàng lần đọc:** số lần thử tính chung khóa bận, lỗi ghi và từ chối; hỏi lại cổng sau khi nhả khóa; bỏ hàng khi dựng lại hoặc dừng. Bước đọc trạng thái luôn chạy trước khi mở lịch sử, nên không có ca "ghi sau khi lượt đã gắn" khi có phiên Codex.
- **Bước HTML ở worker:** `epoch` đổi, có và không có lời đồng ý; công ty rút công cụ ngoài lượt; bỏ chọn; dừng thu; HTML ném lỗi. Kết quả gửi đều giữ nguyên.
- **`refresh`:** tập rộng ra không được đọc thêm; máy chủ lỗi ra mã 6; tạm dừng ra mã 3.
- **`resolve=None`:** hành vi mặc định như cũ (chỉ đọc mã).

## 6. Phạm vi và điều cần biết
- **Đọc trọn:** diff của 8 tệp được giao và 6 tệp test (phần cuối VD-111 chỉ lướt); `upload()`, `refresh_main`, `upload_main`, `authorized_worker_main`, `guarded_accounts_check`, `check_accounts`, các hàm cổng ở `collection_policy`, phần `scheduled-run` và `local-report`, `_finish_run`.
- **Chạy xanh:** `test_r3_s4`, `test_r3_s5`, VD-111, `test_r2_r5`, `test_r1_a1_a3`, `test_r1_a4_backfill`.
- **Chưa đọc hoặc chưa chạy:** phần gộp `days` ở `desktop.py` (chỉ xem chỗ chạm B-1), VD-110, bản EXE đóng gói, trọn bộ test, các bảng MUT trong PROGRESS. Đột biến "lỗi ghi không tính vào số lần thử" quá giờ nên không có kết luận.
- **Hai điều lệch yêu cầu an toàn:**
  - `test_r1_a4_backfill` có dùng `RealPipeAppHarness`, nên lượt chạy đó tạo rồi xóa một khóa thử dưới `HKCU\Software\AICollectorTests`. Các ca app của tôi thì giả registry.
  - Trước khi phát hiện T-11, các lượt test đã mở `codex.EXE` thật trên hồ sơ giả chưa đăng nhập. Tôi không theo dõi mạng của các lần mở đó.
