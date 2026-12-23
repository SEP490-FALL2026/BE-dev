# Review đối kháng — Tool-SEP `41bc95d` (T0 → T1c)

**Kết luận: chưa đạt, không nên merge.** Có 2 Critical, 14 Required, 8 Optional/Nit. Phần lõi cổng (`check_cached`, epoch, token, đồng hồ kép) và clamp theo mốc: tôi chưa tìm được đường vượt cho báo cáo và hội thoại. Các lỗi nặng nằm ở đấu nối thật, ở vòng ghi danh/gỡ, và ở bằng chứng MUT.

- **Cách kiểm:** chạy trên thư mục tạm, `USERPROFILE`/`LOCALAPPDATA` đã chuyển sang scratch. Worktree `rv-tool` vẫn sạch ở `41bc95d`.
- **Script tái hiện:** `C:/Users/Asus/AppData/Local/Temp/claude/s/993573848613/scratchpad/agent-tool/` gồm `repro1.py`, `repro2.py`, `repro3.py`, `repro4.py`, `mutrun.py`.
- **Nhãn:** **[TH]** = đã tái hiện bằng chạy thật; **[SL]** = suy luận từ code đã mở.

## A. Critical

**F-01. Không có chỗ nào trong sản phẩm để trả lời 5 nhóm đồng ý, và cũng không có câu hỏi logout Codex. [TH]**
- **Chỗ:** `desktop.py:585` `answer_consent`, `desktop.py:607` `respond_codex_logout`, `collection_policy.py:727` `set_consent`.
- **Bằng chứng:** grep toàn repo, `set_consent` chỉ được gọi ở `desktop.py:588`; hai hàm kia chỉ test gọi. `panel_action` (`desktop.py:461`) không có action nào cho đồng ý hay logout. `desktop_panel.py` không chứa `AGY_HOOKS`, `CLAUDE_TELEMETRY`, `INSTALL_CLI`, `STARTUP`, `SCHEDULE`.
- **Hậu quả:**
  - Trên máy thật không nhóm nào thành "có", nên hook, statusLine, OTel không bao giờ ghi; app không cài CLI, không tự khởi động.
  - Hook từ bản cũ không gỡ được bằng câu trả lời "không".
  - Ở bản nguồn, `setup.ps1` hỏi rồi cài hook/telemetry nhưng không ghi câu trả lời. Hook cài xong vẫn bị `consent_missing`.
- **SPEC:** §3.2 P5, P16 ("app khay hỏi", "đổi được ở màn điều khiển"); VD-7, VD-7b, VD-7c. PROGRESS không ghi GAP hay "chưa làm", còn ghi "5 nhóm hỏi" là xong.
- **Sửa nhỏ nhất:** thêm hộp hỏi/dòng cài đặt trong panel gọi hai hàm này; `setup.ps1` ghi câu trả lời qua một lệnh con; test đi từ `panel_action`.

**F-02. Lần gửi thử kiểm loại credential không bao giờ được thử lại. [TH]**
- **Chỗ:** `confirm_credential_kind` chỉ được gọi trong `enrollment._finish_step5` (`enrollment.py:360`), tức chỉ từ ghi danh hoặc lần nâng cấp đầu. `verify_now` (`collection_policy.py:600`) chỉ trả `kind_unconfirmed`.
- **Kịch bản 1:** lần gửi thử gặp 500 lúc ghi danh, sau đó BE khỏe lại. Ba lần `verify_now`, `refresh_main`, `upload_main` đều `kind_unconfirmed`; số POST gửi thử thêm = 0.
- **Kịch bản 2, dễ gặp hơn:** nâng cấp từ bản cũ khi app khởi động mà BE chưa liên lạc được. `rebind_if_needed` nuốt lỗi (`enrollment.py:946`), state = `NOT_ENROLLED`, `needs_rebind` = False, app khay không poll trạng thái này. Máy ngừng thu cho tới khi có người bấm *Ghi danh* lại; giao diện chỉ hiện mã thô.
- **SPEC:** §3.1 "chưa kết luận ⟹ `DENY`, thử lại trước lần đọc đầu tiên của lượt sau"; "credential nâng cấp… cũng phải qua bước này".
- **Sửa:** trong `verify_now`, khi GET trả `ACTIVE` mà `kindConfirmed` chưa có thì gọi `confirm_credential_kind` rồi đọc lại. Thêm `NOT_ENROLLED` có token vào danh sách poll.

## B. Required

**F-03. Gỡ cài đặt luôn hỏng nếu app khay từng mở mà không còn binding. [TH]**
- **Chỗ:** `desktop_uninstall.py:265–285`.
- **(a)** Chưa từng ghi danh, mở app một lần: `R` có `desktop.log` và `desktop-state.json` ⟹ `ok=False ['credential_failed']`.
- **(b)** Ghi danh → *Gỡ ghi danh* trong app → gỡ cài đặt: cùng lỗi, vì `reopen()` tạo lại `desktop.log`. Đây đúng là luồng GAP-4 nói đã xử lý.
- **SPEC:** §3.3 hàng "chưa từng ghi danh", P15. "Tệp dữ liệu" đọc được hai nghĩa, coder không ghi GAP.
- **Sửa:** không có binding và `B` mặc định không có credential ⟹ `wipe_runtime` rồi đi tiếp, hoặc loại log/state của app khỏi "tệp dữ liệu". Cần Owner chốt nghĩa.

**F-04. Một `R` có chủ khác trong `runtimes` chặn cả ghi danh lẫn gỡ ghi danh, mãi mãi. [TH]**
- **Chỗ:** `_wipe_all_runtimes` (`enrollment.py:459`) → `wipe_runtime` ném `runtime_other_user` (`:246`).
- **Kết quả:** ghi danh hai lần đều `runtime_other_user`, state kẹt `CLOSED`, `runtimes` vẫn 2; `forget` cũng lỗi, credential còn trên đĩa.
- **SPEC:** P21 "`R` nào có chủ khác thì bỏ khỏi `runtimes`, không xóa".
- **Sửa:** kiểm chủ trong vòng lặp với `R` không phải `R` chính; khác chủ hoặc tệp hỏng ⟹ loại khỏi danh sách.

**F-05. `be-enroll` và `be-forget` không kiểm `state_mismatch`. [TH]**
- **Chỗ:** `__main__.py:248`, `:293`; các lệnh `be-session`, `be-upload`, `scheduled-run` có kiểm.
- **`be-forget --state <khác>`:** mã 0, `{"forgotten": true}`, `R` bị xóa, binding mất, nhưng credential ở `B` thật còn nguyên và vẫn `ACTIVE`.
- **`be-enroll --state <khác>`:** ghi danh xong ở `B` mới; `B` cũ vẫn `ACTIVE` với token của người cũ. P10 bị vỡ.
- **Sửa:** gọi `resolve_state(RUNTIME_ROOT, arguments.state)` như các lệnh kia, hoặc đặt trong `enroll_device`/`forget_device`.

**F-06. Gỡ cài đặt `R1` xóa `R2` nhưng bỏ qua bước gỡ hook/telemetry của `R2`. [TH]**
- **Chỗ:** `desktop_uninstall.py:330` truyền `remove_hooks=lambda r: None` xuống mọi `runtimes`.
- **Kết quả:** `ok: True`, số lần gọi hàm gỡ = 0; `antigravity-invocation-install.json` và `claude-telemetry.json` của `R2` bị xóa. Cấu hình ở `~/.gemini`, `~/.claude` vẫn trỏ vào `R2` và mất dữ liệu để khôi phục.
- **SPEC:** §3.3 `wipe_runtime`. **Sửa:** chỉ no-op cho `R` chính.

**F-07. Bản sao lưu cấu hình của người dùng bị xóa khi gỡ hook thất bại. [TH]**
- **Chỗ:** `enrollment.py:145` giữ mẫu `antigravity-invocation-*backup*`; tên thật là `antigravity-hooks-backup-*` và `antigravity-cli-settings-backup-*` (`install_agy_invocation_hooks.py:284, 287`).
- **Kết quả:** cả hai tệp biến mất sau `wipe_incomplete`.
- **SPEC:** danh sách giữ §3.3. **Sửa:** đúng tiền tố, thêm test dùng tên thật.

**F-08. `wipe_runtime` đi xuyên junction ở thư mục cha. [TH]**
- **Chỗ:** `enrollment.py:230` chỉ `lstat` thành phần cuối. `runtimes` trỏ `i2\.runtime` với `i2` là junction ⟹ tệp ở thư mục đích bị xóa.
- **SPEC:** §3.3 yêu cầu kiểm như `desktop_cleanup.py:34–90` (có `path.resolve() == path`).
- **Kèm theo [TH]:** mục trong `runtimes` không có `owner.json` vẫn bị xóa sạch; thử với một thư mục `Documents` giả, tệp bên trong mất.
- **Sửa:** dùng `_info`/`resolve()==path`. Đòi tên `.runtime` và có `owner.json` là đề xuất thêm của tôi, SPEC chưa nói.

**F-09. Chỉ được phép một phần công cụ thì app khay không bao giờ cho duyệt lượt chạy. [TH]**
- **Chỗ:** `desktop.py:227–232` gọi `accounts_ready(accounts, self.agents)`, trong khi `check_accounts` chỉ trả tài khoản của công cụ được phép.
- **Kịch bản:** BE chỉ cho CODEX, người dùng chọn cả ba. JSON setup `ready: True`, `accounts: ['codex']`, nhưng `_ready()` = False.
- **SPEC:** VD-1c mong lượt cập nhật vẫn chạy, chỉ mở kho Codex.
- **Sửa:** `_ready` và các ô xác nhận dùng `agents ∩ allowedTools`.

**F-10. `provider-status` (mặc định `all`) và `doctor` không lọc theo `allowedTools`. [TH]**
- **Chỗ:** `__main__.py:525`, `:512`; `doctor.py:70`.
- **Kết quả:** chỉ cho CODEX, `collect_status` vẫn nhận `"all"` (gồm Claude, Gemini, Antigravity, Command Code, OpenCode). `doctor` chạy `claude auth status`.
- **SPEC:** §3.1 "Lọc nguồn trước khi đọc". PROGRESS ghi "chỉ dò provider được phép" là sai; ghi `doctor` giữ `.Refresh` cũng sai (`__main__.py:507` không lấy khóa).
- **Sửa:** lặp trên tập được phép; truyền `providers` vào `doctor.check`.

**F-11. Nút *Đăng nhập* không qua cổng. [TH]**
- **Chỗ:** `desktop.py:504`. Chưa ghi danh, bấm đăng nhập Codex ⟹ `LoginTask.start` được gọi.
- **PLAN §3:** `desktop_jobs.py` (đăng nhập) phải được chứng minh bị chặn từ chỗ gọi, bằng spy ở `test_collection_gate_paths`; test đó không có.
- **Sửa:** `check_cached` với đúng công cụ trước `login.start`. Nếu Owner muốn cho đăng nhập trước khi xác nhận thì phải ghi vào SPEC.

**F-12. Số liệu hook của người cũ còn trên màn hình sau khi người mới ghi danh. [TH]**
- **Chỗ:** `_TrayFiles.release` (`desktop.py`) xóa `setup.state` và báo cáo, không xóa `HookTask.state`.
- **Kết quả:** sau khi B ghi danh, panel vẫn hiện `30 ngày CLI 41/7`. Hook chỉ kiểm lại khi có đồng ý, mà F-01 làm điều đó không xảy ra, nên số nằm đó tới khi khởi động lại app.
- **SPEC:** §3.3 "xóa trạng thái tài khoản trong bộ nhớ". **Sửa:** đặt lại `hooks.state`, `login.evidence`, `controller.out`.

**F-13. Bản EXE: `hook`/`statusline` trả lỗi thay vì im lặng. [TH]**
- **Chỗ:** `desktop_cli.py:106` gọi `claim_runtime` trước hai lệnh này.
- **Kết quả:** `owner.json` hỏng hoặc của người khác ⟹ hook in JSON lỗi và thoát 2; statusLine thoát 2 và không chạy `--previous`. Hook gọi vào thư mục đã gỡ thì tạo lại `R/owner.json`.
- **SPEC:** đường E (thoát 0), F (vẫn chạy lệnh cũ), P21 "bộ ghi nền chỉ kiểm, không tạo".
- **Sửa:** chuyển hai lệnh lên trước `claim_runtime`.

**F-14. Báo cáo vẫn hiện tổng số hội thoại Antigravity trước mốc. [TH hàm, SL đường tới HTML]**
- **Chỗ:** `provider_status.py:1017` → `report.py:163` → `report_html.py:1598`. Hàm đếm mọi tệp, không có tham số `since`: 5 tệp năm 2023 vẫn ra `conversation_stores: 5`.
- **SPEC:** §3.1 "số đã gộp mà không tách được phần trước mốc thì không hiện".
- **Sửa:** bỏ `history_inventory` khi có vé.

**F-15. Đĩa đầy làm `verify_now` ném `OSError` thay vì `DENY`. [TH]**
- `collection_policy.py:600`: `_write_state` lỗi ⟹ `OSError [Errno 28]`. Nhịp poll và constructor của app khay không bắt, app có thể không mở được. Vẫn fail-closed về quyền.
- **PLAN §4:** "Ổ đĩa đầy ⟹ cổng `DENY`". Test hiện có chỉ kiểm tệp cũ còn nguyên.

**F-16. Bằng chứng MUT của PROGRESS không dùng được. [TH]**
- 10/26 dòng ghi "CAUGHT (RED)" trỏ tới tên test **không tồn tại**: MUT-1b, 1c, 1e, 1f, 1g, 8q (owner), 5b, 5c, 6, 7b, tức toàn bộ dòng T1a/T1b. `unittest` với tên sai cũng thoát khác 0, nên "RED" có thể chỉ là lỗi nạp test.
- Tôi không khẳng định coder cố ý; cần chạy lại bằng tên đúng. Bảng (c) cho thấy nhiều chỗ thật sự không có test giữ.

## C. Optional / Nit

- **O-1 [TH]:** `INVALID` dính vĩnh viễn. Sau một lần 401 `CREDENTIAL_INVALID`, `verify_now` và `enroll` không hỏi BE nữa dù BE đã khỏe. SPEC chưa nói rõ, không có GAP; nên hỏi Owner.
- **O-2 [TH]:** tệp read-only trong `R` làm `wipe_incomplete` mãi mãi. Bỏ thuộc tính read-only rồi thử lại.
- **O-3 [TH]:** `setup` khi chưa ghi danh hoặc mất mạng trả `no_ai_client_found`, sai nguyên nhân; `run_local_report.ps1` lần đầu cũng gặp. Nên trả `decision.reason`.
- **O-4 [SL]:** app khay gọi mạng trên luồng giao diện (`_tick_verify`, `enroll`), mỗi lời gọi timeout 20 giây ⟹ có thể đơ cửa sổ.
- **O-5 [SL]:** `local-report` dựng HTML trong lúc giữ `state.lock`; báo cáo lớn hơn 5 giây thì hook bị `state_busy` và mất sự kiện.
- **O-6 [SL]:** bộ nhận OTel chỉ so `enrollmentId` khi giá trị khác `None` (`claude_otel.py`); khởi động lúc chưa có binding thì bỏ kiểm.
- **O-7 [SL]:** thân OTel sai định dạng khi `DENY` trả 400 thay vì 200.
- **O-8 [SL]:** ô mã ghi danh không được xóa sau khi ghi danh; trạng thái hiện mã thô.
- **Thứ tự triển khai:** body hiện ở BE `origin/dev` (`d8efbccec`) là `strictObject` và chưa có `acceptFromAt`. Phát hành Tool trước khi có BE §4.3 thì mọi lần gửi thật bị 422.

## D. Điểm vào và cổng

| Điểm vào | Cổng |
| --- | --- |
| App khay mở, poll 5 phút | `desktop.py:136`; đăng nhập **thiếu** (F-11) |
| Worker refresh / upload | `desktop_worker.py:679` / `be_uploader.py:313` |
| `local-report --config` | `__main__.py:354`→`:386`, kiểm lại `:476` |
| `be-upload`, `scheduled-run` | `be_uploader.py:313` |
| `be-session` | chỉ GET phiên, không đọc lịch sử |
| `setup` | `__main__.py:354` |
| `provider-status`, `doctor` | `:516`, `:507`, có cổng nhưng **không lọc công cụ** (F-10) |
| `desktop-setup` | `desktop_setup.py:619`, kiểm lại `:653` |
| `hooks-check` / `--self-test` | `agy_hook_health.py:482` / `:266` |
| `hooks-install` | `install_agy_invocation_hooks.py:161–163, 262, 271` |
| Hook / statusLine | `agy_invocation_hook.py:33, 50` / `agy_cli_statusline.py:35, 42` |
| OTel (app khay, `serve`) | `claude_otel.py:121` |
| `claude-telemetry install` | **không có cổng**, chỉ giữ `.Setup`; ghi `~/.claude/settings.json` khi chưa ghi danh. SPEC không xếp vào J, nên hỏi Owner |
| Hàng L, `schema_probe` | tắt, mã 2 |
| `setup.ps1`, `run_local_report.ps1`, `scheduled_upload.ps1` | `runtime-check` rồi gọi Python có cổng |

## (a) Kỳ vọng test bị đổi hoặc bỏ

**SPEC cho phép:** hàng L trả `command_disabled`; `agy-app` = 0; bỏ khóa watcher; bỏ `ai-tool-status-snapshots`; mã sai khi còn credential ⟹ `already_enrolled`; `STOPPED` giữ checkpoint; tự logout; tự bật telemetry; bỏ ô giữ dữ liệu; lịch PowerShell không tự ghi trạng thái.

**Mất độ phủ, nên bù:**
- `test_setup_script`: bỏ `test_a_missing_cli_is_listed…` và phần bảng CLI cần đăng nhập. `Write-CliTable` không còn test nào tôi tìm thấy.
- `test_portable_agy_package`: bỏ khẳng định chạy `setup.ps1` lần hai vẫn giữ hook; đường cài hook **thành công** qua `setup.ps1` không còn kiểm đầu–cuối.
- `test_runner`: bỏ khẳng định hết hạn policy làm dừng vòng `run` (lệnh đã tắt, chấp nhận được).
- `test_VD_1_…` thay hẳn `ensure_clis` bằng mock, nên không chứng minh "chỉ gọi lệnh phiên bản".
- `test_VD_8m_a…` có docstring "demo and real" nhưng chỉ chạy `--demo`.
- `test_VD_7b` không có 10 nhịp app như SPEC. VD-9(d) dựng sẵn trạng thái dở, không tiêm lỗi từng bước.

Không thấy `skip` mới để né lỗi, ngoài điều kiện Windows.

## (b) Chỗ coder tự chọn mà không ghi GAP

1. Nghĩa "tệp dữ liệu" ở bộ gỡ (F-03).
2. `R` khác chủ thì dừng thay vì bỏ qua (F-04).
3. Không thử lại lần gửi thử (F-02).
4. Chưa làm giao diện đồng ý và logout (F-01).
5. `INVALID` không hỏi lại BE (O-1).
6. Gỡ `R1` không gỡ hook của `R2` (F-06).
7. `forget` không khớp vẫn xóa binding và báo `forgotten: true`.
8. `setup` khi `DENY` chạy với danh sách rỗng (O-3).
9. Bộ gỡ tự ghi `uninstalling` trước khi phân loại, nên điều kiện "lần trước dở" luôn đúng.

## (c) Đột biến tôi tự chạy (cây sao chép)

Baseline 379 test liên quan: 0 lỗi. Mỗi đột biến chỉ chạy nhóm test liên quan, **không** chạy đủ 1631 test; "sống" nghĩa là sống trong nhóm đó.

| Đột biến | Kết quả |
| --- | --- |
| Bỏ kiểm cổng trước ghi HTML ở `upload_main` | SỐNG (còn lớp thứ hai ở `local-report`) |
| Bỏ từ chối của `guarded_write` trước ghi HTML ở `local-report` | SỐNG (lần đầu đỏ do test timeout không liên quan, chạy lại xanh) |
| Bỏ `check_cached` trước lần ghi `desktop-setup.json` cuối | SỐNG |
| `scheduled-run` bỏ `may_record` | SỐNG |
| Bộ gỡ không ghi `uninstalling: true` | SỐNG |
| `_report_view_state` luôn `ACTIVE` | SỐNG |
| `_tick_hooks` bỏ nhóm `AGY_HOOKS` | SỐNG |
| `release()` không đóng bộ nhận OTel | SỐNG (cũng có một lần đỏ không liên quan) |
| Bước 3 ghi danh không xóa checkpoint và `.be-*.tmp` | SỐNG |
| Cổng bỏ từ chối khi `uninstalling` | SỐNG |
| Bỏ so `askSeq`/`appliedSeq` | SỐNG |
| `wipe` đi theo junction | SỐNG |
| `local-report` truyền `since=None` cho mọi bộ đọc tài khoản | **SỐNG**: test chỉ kiểm từng hàm, không kiểm chỗ gọi |
| Bộ nhận OTel thật không truyền `enrollment_id` | SỐNG |
| `be-upload` không lấy `.Refresh` | SỐNG |
| `forget` xóa trạng thái trước credential | SỐNG |
| `upload()` bỏ `apply_window` | SỐNG, nhưng tương đương (`window_of` đã clamp) |
| `doctor` bỏ cổng | BỊ BẮT |

## (d) Chưa kiểm

- Toàn bộ 1631 test, 18 test frozen, EXE/ZIP, `build_desktop.py`, lịch Windows, hai tài khoản Windows thật (mức W).
- Không chạy `setup.ps1`, bộ cài/gỡ thật hay CLI hãng; phần PowerShell chỉ đọc.
- Giết tiến trình thật sau từng bước ghi; test hiện có và bản tái hiện của tôi chỉ giả lập.
- Tranh chấp thật giữa hai tiến trình ở `state.lock`.
- `desktop_uninstall_ui.py`, `desktop_uninstall_launcher.py` và phần diff test còn lại chỉ đọc lướt. Diff test lớn được soi qua dòng bị xóa và tên hàm, không đọc từng dòng thêm.
- `test_forced_worker_exit_removes_only_its_owned_temporary_config` đỏ 1 lần ở lượt đầu, chạy lại 3 lần đều xanh: có vẻ chập chờn theo thời gian, tôi chưa tìm nguyên nhân.
- ACL/DPAPI của credential không đổi so với trước (chỉ `chmod`, không tác dụng trên Windows). Không thấy token trong log, argv hay ngoại lệ ở phần đã đọc.

**Ưu tiên sửa:** F-01, F-02, F-03, F-04, F-05, F-06, F-08, F-09, rồi chạy lại toàn bộ bảng MUT bằng tên test đúng. **Cần Owner chốt:** nghĩa "tệp dữ liệu" khi gỡ (F-03), đăng nhập trước khi ghi danh (F-11), `INVALID` có tự hỏi lại không (O-1), `claude-telemetry install` có qua cổng không.
