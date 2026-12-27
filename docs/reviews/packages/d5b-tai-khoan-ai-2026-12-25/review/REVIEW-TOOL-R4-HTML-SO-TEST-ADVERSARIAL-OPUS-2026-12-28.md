# Phản biện đối kháng R4: W0, W5, W6 (khoản 6, 7, 8b, bộ chặn test, chín mục W6)

Bản soi: `D:/FPT/FALL2026/.dev/tool-r9-review/o2` (head `cb402af`). Số dòng dưới đây theo bản này. Mọi test chạy qua `chay.sh`. Mã đã đột biến đều trả lại nguyên trạng, kiểm bằng `cmp`. Test dò `test_zz_o2_*` đã xóa.

**Tóm tắt:** không có Critical. Có 3 Required: 1 lỗi mã và 2 test W6 không bắt được đúng chỗ bị phá. Có 6 Optional và 4 Nit. Phần lọc HTML không để lọt gì của công cụ đã rút ra HTML trong các ca đã thử.

---

## Required

### R-1. Ghi lại sổ Codex ở bước HTML không kiểm "Codex còn trong tập" của lượt
- **Chỗ:** `ai_collector/account_refs.py:396-415`. Mới trong diff này.
- **Chuyện gì xảy ra:** khi lần đọc Codex ở bước HTML bị từ chối vì vé cũ, mã lấy vé mới tại máy rồi chỉ so với `lt.allowed_tools`, tức tập công ty cho phép giao lựa chọn trên máy. Nó không xét `autoSend.tools`, `autoSend` đã tắt, hay _Tạm dừng_.
- **Ví dụ:** Lan tự gửi {Codex}. Gửi xong, tool đang mở Codex để dựng HTML. Lan bấm tắt tự gửi hoặc _Tạm dừng_, hoặc đổi tập còn {Claude}. Cùng lúc `epoch` đổi. Tool vẫn lấy vé mới và ghi email Codex vừa đọc vào sổ.
- **Khoản vi phạm:** §16.1 khoản 7, _"chỉ khi vé đó cùng lần ghi danh, cùng cờ email, cùng mốc thu, **Codex còn trong tập** và cổng cho ghi"_. "Tập" theo khoản 6 là `autoSend.tools`.
- **Đã chạy dò:** VD-137(b), thêm một thay đổi đúng lúc `epoch` đổi. Dòng thật:
  - `PROBE autosend_drops_codex C_in_book= html-c@congty.vn guarded 2 note 1 … auto AutoSend(… tools=frozenset({'claude'}))`
  - `PROBE autosend_off C_in_book= html-c@congty.vn guarded 2 note 1 … auto None`
  - `PROBE paused C_in_book= html-c@congty.vn guarded 2 note 1 … paused True`
  - Đối chứng đúng: `accept_from_changed` và `flag_off` đều `C_in_book= None note 0`.
- **Mức xảy ra:** hiếm, vì cần `epoch` đổi trùng lúc trong vài giây đọc Codex. Dữ liệu chỉ nằm tại máy. Lần ghi **đầu** (vé chưa cũ) cũng không xét `autoSend`; chỗ đó có từ trước.
- **Sửa nhỏ nhất:** thêm tham số hàm `still_in_run` cho `make_codex_observer`, truyền từ `upload_main` qua `cli.main`. Hàm này gọi lại `tools_of_run` và `run_may_continue` với `consent` của lượt. Gọi ngay trước khi gán `cur_ticket = lt`. Thêm ca test {Codex} bị rút, tắt tự gửi, tạm dừng.

### R-2. W6 mục 7, ca "tập rộng ra sau khi lấy vé mới": test xanh dù bỏ hẳn luật chỉ hẹp đi
- **Chỗ:** `tests/test_r3_s5_worker.py:120` và `:207`, mã được canh ở `desktop_worker.py:970` và `:1000`. Test mới trong diff.
- **Vì sao yếu:** ca `e_widen_after_new_ticket` bỏ chọn Claude **tại máy** bằng `save_agents(("codex",))`. Claude vì thế đã bị `effective_tools` loại, nên `& initial_run_tools` không có việc gì để làm.
- **Đã chạy đột biến:** bỏ `& initial_run_tools` ở **cả hai** chỗ ⟹ `Ran 2 tests … OK`, sống.
- **Hậu quả nếu mã hỏng sau này:** lúc bắt đầu công ty chỉ cho Codex. Trong lúc kiểm tài khoản, công ty mở thêm Claude. `refresh` đọc lịch sử Claude dù bước kiểm tài khoản của lượt chưa hề xét Claude.
- **Ca đúng, đã thử:** bắt đầu với máy chủ chỉ cho `CODEX`, lời đồng ý {codex, claude}, rồi trong bước kiểm máy chủ mở thêm Claude và đổi `epoch`, không đụng `save_agents`. Mã hiện tại xanh. Bỏ chỉ một chỗ ở dòng 1000 đã đỏ: `Lists differ: ['codex', 'claude'] != ['codex']`.
- **Khoản vi phạm:** PROMPT-R4 W6 mục 7; §15 khoản 9 (_chỉ hẹp đi_).
- **Sửa nhỏ nhất:** đổi dữ kiện ca (e) như trên.

### R-3. W6 mục 6, ca "hết ba lần rồi có lần đọc mới ở cùng lần dựng": test không chạm mã thật của lượt gửi
- **Chỗ:** `tests/test_r3_s4_codex_queue.py:432` trở đi, mã ở `be_uploader.py:640` và `:825`. Test mới trong diff.
- **Vì sao yếu:** test tự dựng `make_codex_observer` với `is_disabled` và `on_write_error` do test viết. Chỗ nối thật trong `be_uploader.upload()` không được kiểm.
- **Đã chạy đột biến, trên hai test VD-107:**
  - bỏ `is_disabled` ở dòng 825: `Ran 2 tests … OK`, sống;
  - bỏ kiểm trong `_flush_queued_codex` và `is_disabled` ở dòng 640: sống;
  - bỏ cả hai, chạy thêm `test_r1_a1_a3` và `test_r2_r5`: không có phép kiểm nào đỏ. Chỉ có `PermissionError` lúc dọn thư mục tạm, xem N-4.
- **Hậu quả nếu mã hỏng sau này:** A ghi hỏng ba lần, rồi người dùng đổi sang B và B được ghi vào sổ. Lượt sau đọc sổ có thể gắn phần của A cho B.
- **Khoản vi phạm:** PROMPT-R4 W6 mục 6; §15 khoản 8 (_không ghi thêm ở các cổng sau của lần dựng đó_).
- **Sửa nhỏ nhất:** thêm một ca qua `upload_main`. `note_codex` ném lỗi ba lần cho A, rồi `observe_codex` nhận B trong cùng lần dựng. Kiểm số lần ghi vẫn là 3 và B không vào sổ.

---

## Optional

### O-1. Ba nhánh của khoản 6 và 7 không có test canh (mã hiện tại đúng)
Mới trong diff. Đột biến đều **sống**:
- `account_refs.py`: bỏ so `accept_from_at` (_cùng mốc thu_). VD-137 không có ca đổi mốc.
- `desktop_worker.py:1398` và `allow_narrow=False`: cho dựng HTML khi vé cũ **và** tập đã hẹp. Khoản 6 câu cuối cấm. Vẫn xanh trên `test_r4_w5`, `test_r3_s5`, `test_r2_r4`, `test_r4_w1`.
- `desktop_worker.py:1454`: không truyền `skip_codex_observe` vào nhánh `_refresh_once` (không có ngày để gửi, hoặc 409 đã hủy số liệu). VD-137(a) chỉ đi nhánh `_write_collected_report`.

**Sửa:** thêm ba ca nhỏ vào `test_r4_w5_html_codex`.

### O-2. `refresh` đang gỡ trả `uninstalling`, còn cổng trả `enrollment_closed`
- **Chỗ:** `desktop_worker.py`, khối 8b sau `_account_block`; test VD-138(b) cũng đóng đinh `uninstalling`. Mới trong diff.
- **Khoản 8b** ghi _trả lý do của cổng_. Dò thật: `GATE uninstalling -> Decision(allowed=False, reason='enrollment_closed', ticket=None)`.
- Người dùng thấy _Ứng dụng đang trong quá trình gỡ cài đặt._ thay vì _Phiên ghi danh đã đóng._ Câu hiện nay có thể còn rõ hơn, nhưng lệch chữ SPEC và không có GAP.
- **Sửa:** ghi GAP để Owner chốt, hoặc dùng lý do của `check_cached`.

### O-3. Đường ghi lại bằng vé tại máy mở rộng ra ngoài bước HTML
- **Chỗ:** `__main__.py:640`, `allow_local_retry=True` cho mọi lệnh `local-report`. Mới trong diff. Soi mã, chưa chạy.
- `refresh` (qua `_refresh_once`) và lệnh `local-report` bản nguồn cũng đi đường này. Khoản 7 chỉ nói _bước HTML của lượt đó_. GAP-64 ghi "đúng phạm vi bước HTML" là chưa đúng.
- Các điều kiện so vé vẫn áp, nên rủi ro thấp.
- **Sửa:** truyền cờ từ `upload_main`, hoặc sửa lời GAP-64.

### O-4. Khóa bận ở lần ghi cuối bị coi là "cổng không cho đọc thêm"
- **Chỗ:** `desktop_worker.py:1462` và `:1494`, cùng `if allowed:` trước đó. `PUBLIC_REASONS` chứa `state_busy`. Soi mã, chưa chạy.
- **Ví dụ:** tiến trình khác giữ khóa trạng thái quá 5 giây đúng lúc ghi HTML. Kết quả là `reportExit` 0, không báo cáo, không câu _Chưa tạo được báo cáo mới._, không nhật ký.
- Khoản 1 liệt kê tạm dừng, đổi mốc, hết quyền thu cho `reportExit` 0. Khóa bận gần với _bị hỏng_ hơn. SPEC đọc được hai nghĩa và coder không ghi GAP.
- **Sửa:** loại `state_busy` và `state_write_failed` khỏi tập coi là từ chối, hoặc hỏi Owner.

### O-5. Bộ chặn W0 còn đường lọt và có thể bị nuốt trong luồng phụ
- **Chỗ:** `tests/_profile_guard.py:169`. Mới trong diff. Đã dò bằng đường dẫn không tồn tại:

| Dạng gọi | Kết quả |
| --- | --- |
| chuỗi `cmd.exe /c …\codex.exe` | KHÔNG chặn |
| chuỗi `cmd.exe /d /s /c "…\codex.exe"` | KHÔNG chặn |
| `["cmd.exe","/c","call","…\codex.cmd"]` | KHÔNG chặn |
| `powershell -Command "& '…\codex.exe'"` | KHÔNG chặn |
| `node …\claude-code\cli.js` | KHÔNG chặn (tên tệp là `cli`) |
| `executable=…\codex.exe` | KHÔNG chặn |
| `shell=True` với `set A=1&& …\codex.exe` | KHÔNG chặn |
| danh sách `cmd /c ""…\codex.cmd" …"`, và `shell=True` thẳng | chặn đúng |

- Gọi trong `threading.Thread`: lỗi chỉ in ra màn, test vẫn xanh (`THREAD test still green after blocked spawn`). CLI thật không chạy, nhưng chỗ thiếu giả không lộ.
- Tôi không thấy mã sản phẩm dùng các dạng lọt này cho ba CLI (`resolve_command` trả thẳng tệp), nên chưa phải lỗi đang xảy ra.
- **Sửa:** xét mọi từ trong phần lệnh của `cmd` và `powershell -Command`, xét `executable`, nhận `@anthropic-ai` trong đường dẫn `node`. Ghi lại mọi lần chặn vào một danh sách và báo đỏ khi kết thúc.

### O-6. `codex-account-snapshots.json` được ghi không qua cổng ở bước HTML
- **Chỗ:** `__main__.py:691`. Có từ trước.
- VD-137(c) nói lần đọc của A _không vào sổ nào_. Test giả `collect_snapshot` trả `(None, None)` nên không chạm kho này.
- Dò với ảnh chụp thật: `PROBE binding now bbbbbb book_email None snapshot file: [{… "email":"leak-a@congty.vn" …}]`, và báo cáo của B sẽ nạp đúng dòng đó.
- Trên Windows, ghi danh lại phải lấy khóa `.Refresh` mà worker đang giữ (`enrollment.runtime_lease`). Vì vậy ca này khó xảy ra thật.
- **Sửa:** bọc `save_snapshot` trong `guarded_write` với vé của lượt, hoặc ghi rõ kho này nằm ngoài khoản 7.

---

## Nit

- **N-1.** `desktop_worker.py:735`: bộ lọc xét `executables` là **list**, nhưng `report._executables` trả **dict**, nên nhánh này không bao giờ chạy. Dò: lọc còn `('codex',)` mà `exe` vẫn đủ `['codex','claude','gemini',…]`. HTML không lộ, vì công cụ `not-requested` chỉ hiện _Không yêu cầu_; so HTML trước và sau khi dọn `executables` giống hệt. Test che lỗi vì giả `"executables": []`. Bỏ cả hai nhánh `executables` và `execution_context` vẫn xanh. Sửa: lọc theo khóa dict.
- **N-2.** `desktop_worker.py:757` trở đi: các `out.pop('claude_telemetry'…)` là mã chết. `local-report` chỉ thêm các khóa này **sau**, theo tập đã hẹp. Đột biến bỏ hết vẫn xanh.
- **N-3.** `account_refs.py` đổi LF sang CRLF: `git diff --stat` báo 983 dòng, trong khi `.gitattributes` ghi `* -text` để giữ nguyên byte. Mất lịch sử `blame`. Sửa: trả về LF.
- **N-4.** Test chập chờn trên bản **chưa đột biến**: `test_r2_r5` VD-96 chạy hai lần, một lần đỏ vì `PermissionError: [WinError 32] … \home\.codex\sessions` lúc xóa thư mục tạm. Một lần khác lỗi cùng kiểu hiện ở VD-79 (khi đang đột biến). Có thể do máy đang tải nặng; chưa rõ có từ trước hay không.

---

## Đột biến đã chạy

| Đột biến | Kết quả | Test bắt |
| --- | --- | --- |
| Khoản 7: bỏ so lần ghi danh | chết | VD-137(c) |
| Khoản 7: bỏ so mốc thu | **sống** | — (O-1) |
| Khoản 7: bỏ so cờ email | sống, coi như tương đương vì còn lớp kiểm `dec.ticket.account_identity` | — |
| Lọc: bỏ lọc `histories` | chết | VD-136 |
| Lọc: bỏ lọc `providers` | chết | VD-136 |
| Lọc: bỏ `executables` và `execution_context` | **sống** | — (N-1) |
| Lọc: bỏ các `pop` khóa ngoài | **sống** | — (N-2) |
| Cổng cho qua thì dùng cả tập cũ | chết | VD-136 |
| Vé cũ vẫn cho tập hẹp | **sống** | — (O-1) |
| Không truyền cờ bỏ Codex vào `_refresh_once` | **sống** | — (O-1) |
| 8b: lỗi tài khoản xét trước cổng | chết | VD-138(b), cả ba ca |
| W6-1: bỏ thử lại ở sổ Claude | chết | VD-81 |
| W6-2: không ghi `schedule_root` | chết | VD-104(a) |
| W6-2: không bỏ `schedule_enrollment` | chết | VD-104 (cleared) |
| W6-3: chỉ xử mã 3, bỏ mã 4 | chết | VD-106(b) |
| W6-3: bỏ câu riêng cho mã 4 | chết | VD-106(b) |
| W6-3: bỏ đặt lại `$LASTEXITCODE` | chết | VD-106(c) |
| W6-4: ngày trùng lấy lần trước | chết | VD-110 mới, cả hai chiều |
| W6-5: bỏ câu báo | chết | VD-101 ổ đầy |
| W6-5: ghi lỗi thì không chạy lượt | chết | VD-101 ổ đầy |
| W6-6: bỏ mục khỏi hàng trước khi ghi xong | chết | VD-107 |
| W6-6: `tool_not_allowed` lúc ghi bù thì bỏ | chết | VD-107 mới (i) |
| W6-6: gỡ `is_disabled` thật (ba biến thể) | **sống** | — (R-3) |
| W6-6: không xóa cờ lỗi giữa hai lần dựng (hai biến thể) | chết | VD-107 mới (iii) |
| W6-7(e): bỏ `& initial_run_tools` | **sống** | — (R-2) |
| W6-7(f): bỏ kiểm tạm dừng | chết | VD-108(f) |
| W6-7(g): bỏ kiểm trạng thái dừng thu | chết | VD-108(g) |
| W6-7(h): bỏ qua lỗi máy chủ | chết | VD-108(h) |
| W6-8: `authorized_worker_main` không truyền tập hẹp | chết | VD-99(d) |
| W6-9: bỏ ngày `REJECTED` khỏi `days` | chết | VD-109 |
| W6-9: đổi mã lỗi | chết | VD-109(d) |

Bảy trên chín mục W6 thật sự bắt được khi phá mã. Mục 6 và mục 7 mỗi mục còn một ca không bắt được.

**Đã dò bộ lọc HTML:** mô hình demo đủ sáu nhà cung cấp, lọc còn {codex}, {claude}, {antigravity}, {codex, claude}. `histories`, thẻ nhà cung cấp và ngữ cảnh chỉ còn công cụ được giữ. Biên nhận vẫn chứa email Claude đã gửi, đúng khoản 6.

---

## Chưa kiểm

- W1 đến W4, theo phân công. Chỉ đọc phần giao với bước HTML.
- Không chạy trọn bộ test, `compileall`, đóng gói EXE, test bản EXE. Bản EXE không nạp bộ chặn W0; chưa xem worker của nó có mở CLI thật không.
- Chưa đột biến phần thử lại của sổ Antigravity (`agy_invocation.py`), chỉ làm sổ Claude.
- O-3 và O-4 chỉ soi mã.
- Chưa thử khoản 6 với dữ liệu Antigravity qua `upload_main`; chỉ gọi thẳng hàm lọc.
- Chưa thử `refresh` khi mất tệp chứng thực nhưng còn liên kết. Theo mã, lỗi tài khoản sẽ thắng, trong khi cổng trả `not_enrolled`.
- Theo mã, sau khi có vé tại máy mà gặp lỗi ổ đĩa thì vòng lặp có thể ghi tới ba lần, còn khoản 7 nói _tối đa một lần_. Chưa dò, nên Owner chốt cách đọc.
- Chưa xác định N-4 có từ trước diff hay không, vì không chạy bản `056298d`.
