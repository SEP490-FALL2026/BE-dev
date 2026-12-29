# Review đối kháng — Tool-SEP R1 (`41bc95d..68adb17`), 23/12/2026

**Kết luận: chưa đạt.** 1 Nghiêm trọng, 10 Phải sửa, 1 cần Owner chốt, 10 Nhỏ. Không thấy lỗi F-02, F-04, F-05, F-07, F-08, F-09 quay lại ở các đường đã xem. Lỗi còn lại chủ yếu ở màn hình thật, tệp `.blocked`, lựa chọn công cụ và bộ gỡ.

- **Cách kiểm:** chạy mã thật trong worktree `adv-tool`, hồ sơ giả `adv-home`, tên mutex riêng (trừ `r10.py`). Script: `C:/Users/Asus/AppData/Local/Temp/claude/s/037726465747/scratchpad/adv-repro/` (`r1.py` … `r12.py`, `mut.py`). Bản so sánh `41bc95d` ở `scratchpad/adv-base`.
- **[TH]** = đã tái hiện; **[SL]** = suy luận từ mã. Worktree sạch ở `68adb17` sau khi kiểm.

## 1. Phát hiện

| Mã | Mức | Khoản | Tệp:dòng | Người dùng gặp | Tái hiện và đầu ra | Sửa đề xuất |
| --- | --- | --- | --- | --- | --- | --- |
| A-01 [TH] | **Nghiêm trọng** | 1 | `desktop_panel.py:87`, `:185-187`, `:267-283` | Cửa sổ cao cố định 1114, không cuộn, không đổi cỡ được. Trên máy này (màn hình logic 1536×864) cả bốn dòng *Quyền thay đổi máy*, hộp Codex, nút *Để sau* nằm ngoài cửa sổ. Người dùng không trả lời được bằng chuột ⟹ hook và telemetry vẫn không bao giờ bật (F-01 còn nguyên về tác dụng; chỉ `STARTUP` đổi được ở menu khay) | `r2.py` U2: `window [278,0,1258,884]`, `workarea [0,0,1536,816]`; `consent_INSTALL_CLI_yes` y=893-917, `codex_logout_yes` y=1009-1035. Manifest EXE đã dựng không có khai báo DPI ⟹ EXE cũng bị thu theo tỉ lệ. Test VD-30 gửi `WM_COMMAND` thẳng nên không thấy | Cuộn được, hoặc chia tab / cửa sổ riêng cho phần 4; test: mọi nút nằm trong vùng làm việc ở 1366×768 và 1280×720 |
| A-02 [TH] | **Phải sửa** (quyền thu) | 16, VD-45 (a2) | `collection_policy.py:400-420`, `:718-743`, `:1066` | BE trả `STOPPED` lúc đĩa đầy ⟹ `.blocked`. Tệp này còn nội dung `ACTIVE`. Lượt sau ghi `askSeq` **trước** GET nên dựng lại tệp chính `ACTIVE` và xóa `.blocked`. Hook ghi được trong lúc GET bay; nếu mất mạng thì tới hết 15 phút của lần xác minh cũ | `r1.py` A: `verify offline: retry_later ; SAU DO hook: (True, None) … state= ACTIVE`; ca B, GET đang bay: `hook: (True, None)` rồi mới `collection_stopped` | Nguồn là `.blocked` ⟹ không ghi tệp chính trước khi có câu trả lời của BE; `ACTIVE` từ `.blocked` phải kèm `epoch` mới. Kiểm cả nhánh `confirm_credential_kind` và các chỗ `enrollment.py` đọc `.blocked` rồi ghi lại |
| A-03 [TH] | **Phải sửa** (quyền thu) | Tập hiệu lực; §3.1 hàng I và *Lọc nguồn trước khi đọc* | `__main__.py:305-330`, `:403-409`; `desktop_worker.py` `upload_main` | Người dùng chỉ chọn Codex, BE cho cả ba. Ở bản nguồn, `scheduled-run`, `be-upload`, `local-report` vẫn lấy Claude. Bỏ chọn hết cũng vậy | `r5.py`, cả ba lệnh: `chon= ['codex'] hieu luc= ['codex'] -> nguon thuc doc: [(['claude','codex'], ['antigravity','claude','codex'])]`. Đo ở cấu hình đưa vào bộ thu, chưa đo tới POST. Có từ trước R1 | Dùng `effective_tools(RUNTIME_ROOT, …)` ở cả ba lệnh; tập rỗng ⟹ `tool_not_allowed` |
| A-04 [TH] | **Phải sửa** | 7, 16; §3.3 | `desktop_uninstall.py:86-91` + `scripts/install_agy_invocation_hooks.py` `main` (gọi `claim_runtime`) | (a) Giải nén, chưa mở lần nào, chạy bộ gỡ ⟹ `hooks_failed`, lần nào cũng vậy. (b) Gỡ lỗi ở bước `files` (tệp EXE bị khóa) thì `.runtime` đã mất; chạy lại bao nhiêu lần cũng `hooks_failed`. Lý do: bộ gỡ giữ khóa `.Uninstall`, hàm gỡ hook lại xin khóa đó để tạo `owner.json` | `r3.py` N1, N3 và `r10.py` (tên khóa thật): `{"error": "uninstalling"} ['hooks_failed']`. Có từ trước R1; test không thấy vì thay cả `hooks`, `telemetry` bằng hàm rỗng | `--uninstall` chỉ kiểm chủ, không tạo; `R` vắng ⟹ coi như xong hoặc vẫn gỡ cấu hình mà không ghi vào `R`. Thêm test với hàm gỡ thật |
| A-05 [TH] | **Phải sửa** | 18, VD-46 | `desktop.py:406-414`, `desktop_panel.py` (`_set_enabled(… 'forget', not enr_busy)`) | Kiểm nền đang chạy thì nút *Ghi danh*, *Gỡ ghi danh* bị khóa ngay cuối nhịp đó. Bấm không có tác dụng, không ghi nhận thao tác chờ, không hiện *Đang xử lý…*. Phần thao tác chờ gần như không tới được từ cửa sổ thật | `r2.py` U1: `forget enabled: False … status text: ''`; sau click 212: `pending= None`, `forget_device goi: 0` | Tách "đang kiểm nền" khỏi "bận": kiểm nền không khóa hai nút; chỉ khóa khi đã có thao tác chờ. Test bấm qua `WM_COMMAND` |
| A-06 [TH] | **Phải sửa** | 3 | `enrollment.py:686-724` | `INVALID`, BE đã khỏe, bấm *Ghi danh* ⟹ báo *đã ghi danh trước đó*, nhưng trạng thái vẫn `INVALID` và máy không thu. SPEC: bấm *Ghi danh* thì `verify_now()` ghi `ACTIVE` | `r2.py` U6: `{'ok': False, 'error': 'already_enrolled'} INVALID`. Mở lại app hoặc *Kiểm tra / cài CLI* có gọi `verify_now()`. VD-34 mục 4 không kiểm trạng thái sau đó | Gọi `verify_now()` trước rồi phân loại theo kết quả, bỏ đoạn GET/POST viết riêng |
| A-07 [TH] | **Phải sửa** | 17 | `desktop.py:602`, `:812`, `:558-592`; `desktop_errors.py:41` | App mở ở `STOPPED`, `REVOKED`, `INVALID` không nói lý do; dòng đồng ý còn ghi sai *Chưa ghi danh*. Mã thô vẫn hiện ở nhiều chỗ. `retry_later` (mất mạng lúc ghi danh) không có câu tiếng Việt | `r6.py`: cả ba trạng thái hiện dòng *Lưu ý* mặc định và `(not_enrolled)`. `r7.py`: `Lượt trước thất bại: collection_stopped`; `login … -> 'not_enrolled'`; `mat mang khi ghi danh -> retry_later`; thiếu nhãn `retry_later, runtime_skipped, command_disabled` | Lấy lý do từ trạng thái / kết quả `verify_now` để hiện; mọi chỗ qua `reason_label`; test duyệt hết `PUBLIC_REASONS` |
| A-08 [TH] | **Phải sửa** | 1, 13; §3.2 | `desktop.py:32-62` (`release`), `:558-592` | Ghi danh mới xóa câu trả lời nhưng app không hỏi lại trong lần mở đó (`_prompted_consents` không được xóa). `desktop-agents.json` cũng bị xóa trong khi màn hình vẫn giữ lựa chọn cũ ⟹ màn hình ghi "chỉ Codex", cổng cho cả ba | `r2.py` U4: sau ghi danh `{} prompt hien: None`, cảnh báo Codex của A còn. `r6.py` S1: `UI: ('codex',) cong: ['antigravity','claude','codex'] file con: False` | `release()` xóa `_prompted_consents`, `_active_consent_prompt`, `_codex_logout_warning`; lựa chọn công cụ phải khớp giữa màn hình và tệp (giữ cả hai hay xóa cả hai: Owner chọn) |
| A-09 [TH] | **Phải sửa** (R1 gây ra) | 6 | `__main__.py:232-266` | `be-enroll`, `be-forget` đã ra ngoài khối `try` chung. Credential bị khóa hoặc đĩa đầy ⟹ ngoại lệ thoát khỏi `main()`, in traceback có đường dẫn hồ sơ, thay cho JSON mã 2 | `r4.py`: `NEM RA NGOAI main(): PermissionError [WinError 32]`, `OSError [Errno 28]`; ở `41bc95d` cùng ca: `{"error":"local_runtime_failure"}`, `rc= 2` | Đưa hai lệnh vào lại khối bắt lỗi chung |
| A-10 [TH] | **Phải sửa** | 16, 17 | `desktop.py:416-469`, `:471-510`; `desktop_panel.py:613` | Bấm *Ghi danh* / *Gỡ ghi danh* lúc đĩa đầy hoặc credential bị khóa: không có gì hiện ra. Gỡ dở để lại `CLOSED` | `r6.py` U5b: `status … ''`, gọi thẳng thì `OSError [Errno 28]`; U5c: `'' CLOSED` | Bắt `OSError` ⟹ `state_write_failed` / *chưa gỡ xong, thử lại* |
| A-11 [TH] | **Phải sửa** | 2, 3 | `collection_policy.py:612-660` | `INVALID` → BE trả `COLLECTION_STOPPED` → sau đó `ACTIVE`: `kindConfirmed` cũ vẫn `true`, cấp vé mà không kiểm loại lại | `r1.py` C: `True None [('GET','/device-session'), ('GET','/device-session')]`, không có POST | Rời `INVALID` sang bất kỳ trạng thái nào đều đặt `kindConfirmed = false` |
| A-12 [TH] | **Cần Owner chốt** | 7 | `desktop.py` `_open_demo_report`, `desktop_uninstall.py` `_has_runtime_data` | Chưa ghi danh, bấm *Xem báo cáo* (mở bản mẫu), rồi gỡ ⟹ `credential_failed` mãi. Mã theo đúng chữ SPEC (`usage-report-*` luôn là dữ liệu), nhưng tệp do app tự tạo, không có số thật | `r8.py` F2: `reports/usage-report-demo-….html` → `False ['credential_failed']` | Coi `usage-report-demo-*` không là dữ liệu, hoặc xóa bản mẫu khi đóng app |
| A-13 [TH] | Nhỏ | 1 | `desktop.py:590-591`, `:1068` | Trả lời `STARTUP` ở menu khay ⟹ hộp hỏi kẹt, các nhóm sau không được hỏi cho tới khi bấm *Để sau* | `r2.py` U3: đã trả lời `True`, `prompt: STARTUP Hỏi lần đầu…` | Xóa hộp trong `answer_consent` hoặc khi nhóm đã có câu trả lời |
| A-14 [TH] | Nhỏ | 1 | `desktop.py:918` | *Không* với hook mà hàm gỡ lỗi: bỏ qua mã trả về, màn hình ghi *Không*, hook còn trong cấu hình | `r2.py` U8 (hàm gỡ trả 2): không có câu lỗi nào | Kiểm mã trả về, hiện lỗi, thử lại |
| A-15 [SL] | Nhỏ | 1 | `setup.ps1:294-306`, `:339-345` | Chỉ ghi `yes`. Đã *Có*, chạy lại và trả lời *không* ⟹ câu cũ vẫn là *Có* | Đọc mã: không có lời gọi `consent set … no` | Ghi `no` khi người dùng thật sự trả lời; chạy không tương tác thì không ghi đè |
| A-16 [TH] | Nhỏ | 1 | `desktop.py:564` | Hỏi `INSTALL_CLI` trước khi kiểm xong CLI, dù có thể đã đủ | `r2.py` U9: `prompt: INSTALL_CLI` khi `clis: []` | Chỉ xét sau lượt kiểm đầu |
| A-17 [TH] | Nhỏ | 4 | `desktop.py:457`, `:504` | Cảnh báo `runtime_skipped` không lên màn hình | `r7.py`: `warnings: ['runtime_skipped']`, màn hình chỉ *Đã gỡ ghi danh…* | Nối cảnh báo vào câu trạng thái |
| A-18 [TH] | Nhỏ | 5 | `desktop_uninstall.py` đầu `uninstall()` | `.runtime` là junction: bộ gỡ đọc `owner.json` xuyên junction rồi trả `validate_failed`, không phải `wipe_incomplete`. Tệp ở đích còn nguyên | `r8.py` F4 | Gọi `_inspect_path_no_reparse` trước |
| A-19 [TH] | Nhỏ | 18 | `desktop.py:984-990` | Có thao tác chờ thì app bỏ qua tín hiệu Stop; bộ gỡ chỉ đợi 20 giây, một GET cũng tới 20 giây ⟹ có thể `stop_failed` | `r11.py` P1: `closed= False` sau 5 nhịp, `forget` vẫn chạy sau Stop | Xét Stop trước khi thoát sớm, hủy thao tác chờ |
| A-20 [TH] | Nhỏ | GAP-12 | `claude_otel.py` `_drain_small_body` | Request sai token, khai độ dài mà không gửi thân: giữ bộ nhận (một luồng) 3 giây và không nhận được 401 | `r12.py`: R1 `tra sau 3.0s b''`, kết nối hợp lệ kế tiếp chờ 2.8s; `41bc95d`: 0.0s, có 401 | Trả 401 trước rồi mới xả, thời hạn ngắn (vd. 0,2 giây) |
| A-21 [TH] | Nhỏ | R1e | `tests/test_r1_ui_and_consents.py` `test_coverage_write_cli_table…` | Test phụ thuộc bảng mã console | Đỏ cả 2 lần tôi chạy: `'chưa cài' not found in … chua c�i` | Đặt `[Console]::OutputEncoding` UTF-8 trong script test |
| A-22 [TH] | Nhỏ | VD-34, 38, 39, 46 | các tệp `test_r1_*` | Test không giữ được luật, xem mục 3 và 4 | — | Sửa test cùng lượt |

**GAP-10:** chấp nhận được; chỉ bật đếm tệp ở `demo*` và `test`. **GAP-12 phần `os.replace`:** chấp nhận được; thử tối đa 5 lần, chờ tổng khoảng 40 ms, chỉ với `PermissionError`, lần cuối vẫn ném lỗi. Phần xả thân OTel: xem A-20.

## 2. Khoản 1 → 19

| Khoản | Kết quả | Ghi chú |
| --- | --- | --- |
| 1 | **Lệch** | A-01, A-08, A-13 → A-16. Nối `panel_action` → tác dụng đúng; Codex logout đúng một lần (`desktop.py:744` trở đi) |
| 2 | Đúng ở luồng chính | `collection_policy.py:804-850`, `:1060-1085`; hở qua A-02, A-11 |
| 3 | **Lệch** | A-06, A-11; `verify_now()` với `INVALID` thì đúng |
| 4 | Đúng | `enrollment.py:512-545`; thiếu hiển thị (A-17) |
| 5 | Đúng ở ghi danh, gỡ ghi danh | bộ gỡ lệch mã (A-18) |
| 6 | Đúng về `state_mismatch` | hỏng xử lý lỗi (A-09) |
| 7 | Đúng thứ tự và cờ | A-04, A-12 |
| 8 | Đúng | `r8.py` F3: hook thật của `R2` được gỡ, `statusLine` gốc trở lại. Telemetry của `R2` chỉ đọc mã |
| 9 | Đúng (đọc mã) | `enrollment.py:170-187` |
| 10 | Đúng ở app khay | lệnh bản nguồn lệch (A-03) |
| 11 | Đúng (đọc mã) | `__main__.py:519-548` |
| 12 | Đúng | thiếu lý do khi bị chặn ở `LoginTask.tick` |
| 13 | **Lệch một phần** | A-08; số hook, đăng nhập, đầu ra lượt chạy thì đã xóa |
| 14 | Đúng (đọc mã + VD-43) | `desktop_cli.py:104-115` |
| 15 | Đúng (đọc mã + VD-44) | `report.py:558`, `:799-806` |
| 16 | **Lệch** | A-02, A-10; tệp chỉ đọc đúng |
| 17 | **Lệch** | A-07, A-10; OTel khi chưa ghi danh và xóa ô mã đúng |
| 18 | **Lệch** | A-05, A-19; `_tick_verify` chạy nền đúng |
| 19 | Đúng (đọc mã + VD-47) | `__main__.py:480-497`; `guarded_write` nhả khóa và ném `StateBusy` đúng |

## 3. Đột biến tôi tự chạy

Mỗi dòng chỉ chạy nhóm test liên quan, không phải cả 1666. "Sống" nghĩa là sống trong nhóm đó. Nền xanh, trừ A-21.

| Mã | Đột biến | Kết quả |
| --- | --- | --- |
| X1 | `confirm_credential_kind` bỏ kiểm `ACTIVE` và `epoch` | Bị bắt, VD-33 |
| X2 | `_write_state` không xóa `.blocked` | Bị bắt, VD-45 |
| X3 | `forget_device` không xóa `.blocked` | **Sống** |
| X4 | Gỡ cài đặt: không binding nhưng `B` mặc định còn credential vẫn đi tiếp | **Sống** |
| X5 | Nhịp 5 phút hỏi cả `INVALID` | **Sống**: VD-34 kiểm `called == []` ngay khi luồng nền vừa chạy |
| X6 | Khóa hộp Codex bỏ `epoch`, `enrollmentId` | Bị bắt, VD-31 |
| X7 | `LoginTask` không kiểm lại vé | Bị bắt, VD-41 |
| X8 | Worker không lọc grant theo tập hiệu lực | Sống; còn lớp lọc ở grant và vé |
| X9 | Dòng `AGY_HOOKS` luôn đủ điều kiện dù chưa `ACTIVE` | **Sống**: không test nào giữ *dòng mờ, kèm lý do* |
| X10 | EXE `be-enroll` / `be-forget` chạy sau `claim_runtime` | Bị bắt, VD-37 |
| X11 | `INVALID` → `ACTIVE` giữ `kindConfirmed` cũ | Bị bắt, VD-34 |
| X12 | Bỏ xả thân OTel (GAP-12) | **Sống** |
| X13 | Có thao tác chờ vẫn chạy các nhịp khác | **Sống** |
| X14 | `_is_busy_for_enrollment` bỏ kiểm nền | Sống (chính là hướng sửa A-05) |
| X15 | Không xóa ô mã sau ghi danh | **Sống** |
| X16 | `may_record` bỏ so ID với trạng thái ở `B` | **Sống** |

## 4. Bằng chứng test

- 59 tên test trong bảng MUT §7.4 đều có trong mã; tôi không chạy lại 73 dòng đó.
- VD-38 yêu cầu *hàm gỡ thật*, test thay cả năm bước bằng hàm ghi tên ⟹ che A-04.
- VD-39 thay chính `_default_remove_hooks` / `_default_remove_telemetry`. Tôi chạy thật phần hook và thấy đúng.
- VD-46 gọi `panel_action("forget")`, không bấm nút ⟹ che A-05.
- VD-45 (a2) không thử mất mạng ở lượt sau ⟹ che A-02.

## 5. Chưa kiểm

- Toàn bộ 1666 test, 18 test frozen, bản EXE chạy thật, `build_desktop.py` (chỉ đọc manifest của EXE coder đã dựng).
- Lịch Windows, Run key thật, hai tài khoản Windows, đăng nhập / logout hãng.
- Đĩa đầy thật và hai tiến trình thật tranh `state.lock`: chỉ giả lập trong một tiến trình.
- Gỡ telemetry thật của `R2`. `scheduled-run` tới POST thật.
- Giao diện ở màn hình khác máy này.
