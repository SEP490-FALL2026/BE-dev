# Phản biện đối kháng R2 (`28cbb93..8c4eb7a`): lời đồng ý, im lặng, lịch và gỡ

**Kết luận: CHƯA ĐẠT.** Có 6 Required về mã và 1 Required về test. Không thấy đường nào gửi dữ liệu khi chưa đồng ý (không có Critical). Lỗi nặng nhất: ô _Từ nay tự gửi_ bị mất âm thầm; câu trả lời _Có_ cho lịch bị ghi thay người mới; nhận diện lịch hỏng với tên người dùng Windows có dấu.

"Đã chạy" nghĩa là tái hiện trong `D:/FPT/FALL2026/.dev/tool-r9-review/r2opA`, hồ sơ giả và desktop ẩn, bằng `tests/test_zz_opA.py`, `test_zz_opA2.py`, `test_zz_opA3.py` (tệp của tôi, chỉ có trong bản sao). `desktop.py` và `install_schedule.ps1` tôi đột biến xong đã trả lại, so khớp `8c4eb7a`.

---

## 1. Các điểm

### A-1 · Required · Mất ô _Từ nay tự gửi hằng ngày_ khi có câu hỏi riêng đang chờ (lỗi mới của R2)
- **Chỗ:** `ai_collector/desktop.py:1213-1214`, ngay trước chỗ dùng ở `:1238`.
- **Chuyện xảy ra:**
  1. `autoSend` {Codex}, câu hỏi riêng {Claude} đang chờ.
  2. Nhân viên chạy `desktop-upload` (có trong `WINDOWS-APP-VI.md:123`), câu thường lên chỗ hiện.
  3. Tick Codex, Claude và ô tự gửi, bấm đồng ý.
  4. `gate.approve` đưa câu riêng lên. `_reset_pending_consent(rotate=False)` đặt `_auto_send_opt_in=False` **trước khi** mã đọc nó.
- **Hậu quả:** lượt vẫn chạy, `autoSend` không lưu, màn không báo gì. R1 gọi `_stamp_pending_snapshot()`, hàm này không đụng ô tự gửi.
- **Đã chạy, bằng nút thật:**
  - không có câu chờ: `autoSend after= ['claude','codex']`
  - có câu chờ: `running= True autoSend after= ['codex'] enroll_status=` (rỗng)
- **Vi phạm:** §12.1 khoản 2; khoản 1 §14.1 chỉ cho bỏ ô khi thông tin lệch.
- **Sửa nhỏ nhất:** chép `opt_in = self._auto_send_opt_in` vào biến cục bộ trước `gate.approve`, dùng biến đó ở `:1238`.

### A-2 · Required · Bấm nút thật thì không hiện _Thông tin vừa thay đổi…_ khi tập công cụ đổi ngay trước cú bấm
- **Chỗ:** `ai_collector/desktop_panel.py:1080-1082`.
- **Chuyện xảy ra:**
  1. Nút _Đồng ý_ gửi `auto_send_check` trước.
  2. `panel_action` gọi `_render()`, rồi `_sync_effective_agents()` đổi `consent_id`, bỏ tick, chụp lại.
  3. `panel.update` ghi `request_id` mới.
  4. Sau đó dòng 1082 mới đọc `self.checks()` và `self.request_id`: tick trống và **mã mới**.
  5. `_approve` thấy "không lệch", xóa câu báo rồi thoát im lặng.
- **Đã chạy**, câu {Codex, Claude} đã tick, Claude bị rút trước cú bấm:
  - nút thật: `STATUS= Chờ bạn xác nhận tài khoản…`
  - gọi thẳng `_approve`: `STATUS= Thông tin vừa thay đổi…`
- Chỉ `epoch` đổi thì vẫn báo đúng (đã chạy). Kết quả an toàn, không chạy lượt. Nhưng nhân viên bấm mà tick biến mất, không lời giải thích.
- **Vi phạm:** khoản 1, "giữ `consent_id` và bản chụp của câu **đang hiển thị** trước, rồi mới tính lại".
- **Sửa nhỏ nhất:** đọc `checks`, `request_id`, `auto_send_checked()` vào một dict **trước**, gửi một action `approve` duy nhất, bỏ action `auto_send_check` ở dòng 1081.

### A-3 · Required · Mở lại app thì tự ghi _Có_ cho lịch còn sót, kể cả với người ghi danh mới
- **Chỗ:** `ai_collector/desktop_schedule.py:306-309`, `ai_collector/desktop.py:2270`.
- **Nguyên nhân:** SPEC chỉ cho ghi khi "`schedule_root` **thiếu hoặc còn là thư mục cũ**". Mã trả `adopt_yes` mỗi lần mở app, cả khi `schedule_root` đã là thư mục hiện tại.
- **Ca 1 (đã chạy):**
  1. Người A gỡ ghi danh, xóa lịch lỗi, `schedule_root` được giữ đúng luật.
  2. Người B ghi danh cùng thư mục trạng thái mặc định: `consents = {}`.
  3. Mở lại app: `{'SCHEDULE': {'answer': True, …}}`. B chưa trả lời lần nào. Phần B ghi danh tôi dựng bằng `setup_gate`, không qua máy chủ.
- **Ca 2 (đã chạy):** câu trả lời đang là _Không_ (`at` 1970), `schedule_root` hiện tại, lịch còn. Mở app: thành _Có_, `at` là giờ mở app. Theo mã thì giờ trả lời _Có_ gốc cũng bị ghi đè mỗi lần mở app.
- Lịch không tự thành đồng ý gửi, vì `autoSend` riêng. Nhưng đây là bản ghi đồng ý không có thật.
- **Vi phạm:** khoản 5 gạch 2; khoản 15 §13.
- **Sửa nhỏ nhất:** `current` + `exe` mà `schedule_root` trên đĩa đã bằng thư mục hiện tại thì trả `noop`.
- **Cần hỏi Owner:** lịch dạng PowerShell cũ (hoặc của thư mục cũ) còn sót từ lần ghi danh trước cũng bị trả `migrated`, tức ghi _Có_ và trỏ sang thư mục trạng thái mới. SPEC đọc được hai nghĩa ở đây, coder không ghi GAP (chỉ đọc mã).

### A-4 · Required · Nhận diện lịch hỏng khi thư mục trạng thái có dấu tiếng Việt (lỗi mới của R2)
- **Chỗ:** `_OWNER_SCRIPT` in thêm `$st` (`desktop_schedule.py:67` và các dòng tương tự); `run_powershell` dùng `text=True` (`:145`).
- **Nguyên nhân:** PowerShell in bằng bảng mã OEM, Python đọc bằng ANSI. R1 chỉ in chữ ASCII nên không gặp.
- **Đã chạy** bằng PowerShell thật với hành động giả (không chạm lịch), Python không bật UTF-8, ANSI cp1252:

| Thư mục trạng thái | Kết quả |
| --- | --- |
| `C:\Users\Asus\st` | đúng |
| `C:\Users\Trần Văn Bình\st`, `C:\Users\Mì\st` | `UnicodeDecodeError` ở luồng đọc ⟹ `schedule_owner_unknown` |
| `C:\Users\Hải\st`, `Lê`, `Hùng` | đọc ra `H?i`, `Lˆ`, `H—ng`, so thư mục **sai** |

- **Hậu quả:**
  - Tên có `ì`: mỗi lần mở app báo _Không xác định được chủ sở hữu_; chuyển thư mục, đổi dạng, bấm _Có_ lại đều lỗi mãi.
  - Tên có dấu khác: VD-90(f) rơi vào nhánh "còn sót", không ghi _Có_.
  - Xóa lịch không in đường dẫn nên không bị.
- Chưa thử trên EXE thật. `build_desktop.py` không thấy bật UTF-8 mode.
- **Vi phạm:** khoản 5.
- **Sửa nhỏ nhất:** đặt `[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)` ở đầu script và `encoding='utf-8'` ở `subprocess.run`; hoặc in `$st` dạng base64. Thêm test với thư mục `Trần Văn Bình`.

### A-5 · Required · `setup.ps1` báo cài lịch xong dù script đã từ chối
- **Chỗ:** `setup.ps1:539-540`; `scripts/install_schedule.ps1:47,59`.
- **Chuyện xảy ra:** script từ chối bằng `exit 3` hoặc `exit 4`. Gọi bằng `&` thì `exit` không ném lỗi, nên `setup.ps1` in tiếp câu thành công và thoát 0.
- **Đã chạy**, đúng hai dòng của `setup.ps1`, lịch giả của bản khác: `exit 0`, stdout `Lich se gui sau khi may da duoc dang ky voi BE…`, stderr `schedule_owned_by_other`.
- **Vi phạm:** khoản 5, vốn thêm phép kiểm này **vì** `setup.ps1` gọi thẳng script.
- **Sửa nhỏ nhất:** đặt `$global:LASTEXITCODE = 0` trước lời gọi (đường thành công không `exit`). Sau lời gọi, khác 0 thì in câu tiếng Việt và đặt `$exitCode`.

### A-6 · Required · Câu _hỏi lại_ mất loại khi `consent_changed` hoặc `consent_missing`, rồi bị bỏ hẳn
- **Chỗ:** `ai_collector/desktop.py:1392` và `:1413` (cả `:1382`) gọi `_request(..., scope=…)` mà không truyền `retry_scope`.
- **Đã chạy:**
  - Câu hỏi lại {Claude}, `autoSend` {Codex, Claude}, đồng ý, `epoch` đổi trước khi worker nhận quyền: `result= consent_changed`, `question after= None None`. Với `consent_missing` cũng vậy.
  - Câu hỏi riêng **lần đầu** có tick tự gửi, `epoch` đổi đúng lúc đó: `autoSend` đã lưu {Claude, Codex}, lượt không chạy, câu biến mất.
- **Nguyên nhân:** câu mới bị trừ `autoSend.tools` nên rỗng. Đây là lỗi D27-20 định sửa, chỉ khác mã kết thúc.
- **Vi phạm:** khoản 4, "giữ qua mọi chỗ"; §12.1 khoản 1, "lượt hỏi ⟹ hỏi lại". Riêng câu lần đầu: chữ khoản 4 chỉ nói lỗi tài khoản/CLI, nên xác nhận với Owner.
- **Sửa nhỏ nhất:** lượt có `scope` thì cả các nhánh hỏi lại dùng chung đoạn `:1441-1449`, kèm `retry_scope=True` và đủ bốn điều kiện.

### A-7 · Required (test) · VD-90(i) xanh vì lý do khác
- **Chỗ:** `tests/test_r2_r3.py:328-370`.
- **Chuyện xảy ra:** đồ giả dùng biến `$script:`, gọi từ trong `install_schedule.ps1` thì không thấy, lỗi, và script thoát với `schedule_owner_unknown`. Test chỉ kiểm mã thoát khác 0 nên vẫn xanh. **Nhánh "lịch của bản khác" chưa bao giờ chạy.**
- **Đã chạy:**
  - In stderr của chính test: `rc= 1 stderr= schedule_owner_unknown`.
  - Đột biến `if (-not $owned)` thành `if ($false)` (đè mọi lịch): test **vẫn xanh**.
- **Mã sản phẩm đúng**, tôi thử lại bằng đồ giả `$global:`. Script, `_OWNER_SCRIPT`, `_REMOVE_SCRIPT` đều đúng với lịch của bản khác, của mình, của thư mục cũ, và lịch lẫn hai thư mục.
- **Sửa:** đổi sang `$global:`, kiểm stderr là `schedule_owned_by_other`, thêm ca của mình và ca `-PreviousRoot`.

### A-8 · Optional · Câu báo _Thông tin vừa thay đổi…_ dính mãi
- **Chỗ:** `desktop.py:1190, 1891`.
- Câu riêng bị bỏ như VD-86(e) thì không còn gì để xác nhận. Nhưng sau một lượt lịch `COMPLETE` và sau khi bấm _Tạm dừng_, màn vẫn ghi câu này, che cả _Đã tạm dừng lịch_ (**đã chạy**). Theo mã còn che _Lượt trước thất bại_.
- **Sửa:** chỉ hiện khi còn `pending`, hoặc xóa khi có lượt mới bắt đầu.

### A-9 · Optional · Hai câu lỗi không mất sau khi đã làm được
- **Bỏ tự gửi:** lỗi một lần, bấm lại được, màn hiện cùng lúc _Chưa bỏ được, thử lại._ và _Tự gửi hằng ngày: đang tắt_ (`desktop.py:1110-1118`).
- **Lịch còn sót:** gỡ ghi danh lỗi xóa lịch, bấm _Không_ xóa được, màn vẫn ghi _Chưa xóa được lịch…_. Câu này mang loại `general`, còn `_poll_schedule_task` chỉ xóa loại `schedule`.
- Cả hai **đã chạy**.

### A-10 · Optional · `--scheduled` gặp `OSError` ở `claim_runtime` thì ngoại lệ thoát ra ngoài
- **Chỗ:** `desktop.py:2742`, ngoài khối `try`.
- **Đã chạy:** `desktop.main(['--scheduled'])` ném `OSError 28`. Bản EXE dựng `console=False, disable_windowed_traceback=True`; theo hiểu biết của tôi, PyInstaller vẫn hiện một hộp trong trường hợp này (chưa thử).
- Hiếm: phải mất `owner.json` và đúng lúc ổ đầy.
- **Sửa:** thêm `except OSError`, trả 1, không hộp khi `--scheduled`.

### A-11 · Optional · Lệch trong khe rất hẹp thì câu hỏi bị hủy (chỉ đọc mã)
- **Chỗ:** `desktop.py:1229-1236`.
- `epoch` đổi giữa lần so bản chụp và `consent_still_valid` thì yêu cầu kết thúc `consent_changed`, câu biến mất, trong khi màn bảo "xác nhận lại". Khoản 5 §13 nói giữ yêu cầu.

### A-12 · Nit (chỉ đọc mã)
- `_stamp_pending_snapshot` (`desktop.py:1144`) không còn ai gọi.
- `_launch_with_grant` hỏng ở lần chạy lại không bỏ các công cụ lần trước đã gửi khỏi câu hỏi lại (khoản 4, "gộp mọi lần thử").
- `_tick_schedule_verifying:503` bỏ tick và chụp lại mà không đổi `consent_id`, nên tick trên bảng có thể còn. Tôi không dựng được ca chạy nhầm.

---

## 2. Test không chứng minh được điều đã nêu

| Dòng PASS | Thiếu gì |
| --- | --- |
| VD-90(i) | Xem A-7. Đột biến bỏ hẳn phép kiểm chủ vẫn xanh. |
| VD-86, VD-87 | Mọi cú bấm đều gọi thẳng `_approve(...)`, không qua nút, nên không thấy A-2. Không truyền `consent_id`: đột biến bỏ hẳn phép so mã, `test_r2_r1_r2` và `test_r2_r6` **vẫn xanh** (đã chạy). |
| VD-90(f) | Chỉ có `schedule_root` cũ; thiếu ca đã là thư mục hiện tại (A-3) và đường dẫn có dấu (A-4). Đầu ra PowerShell do test tự viết. |
| VD-90(a)–(h) | Chủ lịch do hàm giả trả. Không test nào chạy phần chính của `_OWNER_SCRIPT`, `_REMOVE_SCRIPT` với `AIC_SCHEDULE_PREVIOUS_ROOT`. |
| VD-91 | Chỉ giả `app._save_preferences`; các lần ghi khác vẫn thành công. Không bấm thử _Không_. "Không gửi" chỉ kiểm mã khác 0, không đếm POST. Tôi chạy ca mọi lần ghi đều lỗi: **mã đúng**. |
| VD-98(c) | SPEC: "mới mở lại app, lịch ra `paused`". Test không mở lại app, không chạy lịch, chỉ đọc cờ trên đĩa. `rebind_required` là mã ép vào. |
| VD-98(b) ca hai | Yêu cầu của lần ghi danh mới là dict tự dựng. Không kiểm tệp trạng thái mới không bị ghi đè. |
| VD-88(c) | Giả `SingleInstance`, `rpc`, `claim_runtime`; không có app im lặng thật đang chạy. |
| R7 mục 11, "0 lần mở kho ở app" | Chỉ ca (a) kiểm, và kiểm bằng "không chạy worker". |
| R7 mục 12, 54(d)(e) "exact ranges" | Chỉ tìm chuỗi `13/12` và `14/12` trong HTML. |

## 3. Kỳ vọng cũ bị đổi

| Test | Đổi | Căn cứ |
| --- | --- | --- |
| `test_r1_k5_k6`, lưu `schedule_root` lỗi | từ "dừng, chưa gỡ" sang "vẫn gỡ" | Khoản 7, D27-19: đúng |
| VD-69(d) | đồng hồ nhảy 10,5 giây | 14e, có GAP-57: đúng |
| VD-74(b), VD-53g(c) | `codex_login_required` thành `codex_quota_missing_signed_out` | R7 mục 9: đúng |
| `test_schedule_consent`, VD-77 | giả trả `previous_exe`, thêm `AICollector.exe` | Khoản 5 (tự chuyển chỉ ở EXE): đúng, chưa ghi GAP |
| `test_auto_send`, `test_desktop_accounts_ui` | bổ sung đồ giả | GAP-56: đúng |
| **VD-88(b)** | SPEC ghi "mã lỗi như hiện nay", test đòi **mã 0, `error` None** | Hợp với mã (`codex_quota_missing` chỉ cảnh báo) nhưng lệch chữ SPEC và **không có GAP**. Cần Owner hoặc điều phối sửa chữ. |

Không thấy kỳ vọng nào bị nới chỉ để xanh.

## 4. Khoản không thấy lỗi

- **Khoản 1, phần an toàn:** đường nào lên chỗ hiện cũng chụp lại; lời đồng ý dựng từ đúng bản chụp; thiếu bản chụp thì chặn.
- **Khoản 2:** hộp quyền máy, hộp đăng xuất, bảng, `--scheduled` thứ hai, máy của người khác. Ngoài A-10.
- **Khoản 3:** cả bốn trạng thái và chiều cao ô.
- **Khoản 5:** phép khớp ở ba script. Ngoài A-3, A-4, A-5.
- **Khoản 6:** hạn chung ở tạo, chuyển, đổi dạng; xóa chỉ có một bước.
- **Khoản 7:** đã chạy với ổ đầy toàn phần; `desktop-preferences.json` còn khi đọc `schedule_root`; gỡ cài đặt xóa lịch trước `.runtime`.
- **14a:** nút và nhịp đều thu worker trước khi đóng.
- **14b:** `approvedTools` chặn trước khi so ở cả hai cổng. Không thử nhiều hơn hai yêu cầu.
- **14c, 14e:** soi đủ nhánh.
- **14d:** màn và `consent set`.
- **14f:** `--scheduled-run` với `OSError`.
- **14h:** đúng chữ, trừ A-9.

## 5. Đã đọc, đã chạy, chưa làm

- **Đọc trọn diff:** mọi tệp mã được giao và các test được giao. `install_schedule.ps1` đọc toàn văn; `setup.ps1` chỉ đoạn gọi lịch.
- **Đọc mã quanh:**
  - gần trọn `desktop.py` và `desktop_requests.py`; phần chính của `desktop_schedule.py`;
  - từ dòng 560 của `desktop_panel.py`; các đoạn liên quan của `enrollment.py`, `collection_policy.py`, `desktop_uninstall.py`;
  - `desktop_accounts.py`; `RefreshController`; `consent set`.
- **Tài liệu:** SPEC §12.1, §13.1, §14; PROMPT R2; PROGRESS từ dòng 501.
- **Chạy lại, đều xanh:** `test_r2_r1_r2` và `test_r2_r6` (khi đang có đột biến bỏ so `consent_id`), `test_r2_r3`, `test_r1_k5_k6`, `test_r1_real_pipe`, `test_schedule_consent`. Không chạy riêng `test_r1_k3_k4` và `test_r1_a4_p2_backfill`.
- **Chưa làm:** bản EXE; Task Scheduler thật; trọn bộ test; chạy lại bảng MUT của coder; khoản 8 → 13, 14g, 14i (ngoài phần giao; khoản 9 chỉ soi nhánh app trong `desktop.py`).
- Không sửa gì trong `worktrees/`; `git status` của `tool-5a` sạch.
