# Phản biện đối kháng R3 (`a116338..c37e32d`): lời đồng ý, hỏi lại, lịch, gộp kết quả

**Kết luận: CHƯA ĐẠT.** Còn 3 Required: B-1, B-2, B-3. B-2 và B-3 do R3 tạo ra. B-1 có một nửa từ trước, nửa kia do R3 đổi.

Tôi không thấy đường nào gửi hoặc đọc công cụ chưa được đồng ý, nên không có Critical. Các lỗi lượt trước thuộc phần tôi đều đã đóng ở đúng ca đã nêu. Riêng U-10 còn hai đường kết thúc làm mất `days` (B-4).

- "Đã chạy" là tái hiện trong `D:/FPT/FALL2026/.dev/tool-r9-review/r3opA`, hồ sơ giả, desktop ẩn.
- Ca thử mới: `tests/test_zz_n1.py`, `test_zz_n2.py`, `test_zz_n3.py`. Kịch bản đột biến: `_mut.py`.
- Tôi đã thử bản sửa cho cả ba Required (`_fix.py`), rồi trả mã về đúng `c37e32d` và so từng byte.

---

## 1. Các điểm

### B-1 · Required · Tạm dừng sau khi gửi xong: app vẫn báo lượt thất bại, đúng ca `D27-23`
- **Chỗ:** `ai_collector/desktop_worker.py:302-311` (`RefreshController._completed`), gọi từ `:270` và `:282`.
- **Ca cụ thể:**
  1. Lịch tự gửi, lô cuối đang chờ máy chủ trả lời.
  2. Nhân viên bấm _Tạm dừng_ và lưu được. Máy chủ nhận xong.
  3. Worker làm đúng: `COMPLETE` hoặc `PARTIAL`, `report: null`, không `error`.
  4. App coi `report` rỗng là hỏng và tự gắn `invalid_report_result`.

| Ca | Kết quả app trả và ghi vào tệp trạng thái | Đúng ra |
| --- | --- | --- |
| Mọi ngày được nhận | `COMPLETE`, `uploadExit` 0, **mã 2**, `error: invalid_report_result` | mã 0, không `error` |
| Một ngày bị từ chối | `PARTIAL`, mã 7, **`error: invalid_report_result`** | mã 7, không `error` |

- **Trên màn:** _Lượt trước thất bại: Kết quả tạo báo cáo không hợp lệ_, ngay cạnh _Đã gửi đủ 5 ngày_.
- **Theo mã, còn gặp ở:** mọi nhánh khác không có HTML (mốc hoặc cờ đổi, hết quyền thu, dựng HTML lỗi). Vì có `error`, `_finalize_upload_result` cũng bỏ qua bước tính lại `result` từ danh sách đã gộp (khoản 11).
- **Vi phạm:** khoản 10; VD-109(b) ghi "không `error`". Nút _Tạm dừng_ chỉ có ở app, nên ca Owner chốt chưa được sửa ở nơi nó xảy ra.
- **Vì sao test xanh:** VD-109 gọi thẳng `desktop_worker.upload_main` (`tests/test_r3_s5_worker.py:276`), không qua app.
- **Từ trước hay R3** (đã chạy cả bản `a116338`): ca `COMPLETE` có từ trước. Ca `PARTIAL` do R3 đổi từ `paused` sang lỗi này.
- **Sửa nhỏ nhất:** trong `_completed`, coi là xong bình thường khi `report` là `None`, `uploadExit` là 0 hoặc 7, không `error`, `result` thuộc {`COMPLETE`, `PARTIAL`, `NOTHING_TO_SEND`}, `sensitive` False, `viewer` None. Khi đó không đổi `self.report`. Thêm test bấm _Tạm dừng_ qua `RealPipeAppHarness`.
- **Đã chạy.** Đã thử bản sửa: mã 0 và 7, không `error`, màn hiện _Đã tạm dừng lịch_.

### B-2 · Required · Đã ghi `autoSend` rồi lượt không chạy; câu hỏi riêng bị mất lần nữa (lỗi mới của R3)
- **Chỗ:** `ai_collector/desktop.py:1266` và `:1310`.
- **Nguyên nhân:** `gate.approve(self._ready(), …)` gọi `_ready()` lần hai, **sau** khi `autoSend` đã ghi. `_ready()` gọi `_sync_effective_agents()`. Danh sách được phép vừa đổi thì hàm này đổi `consent_id` và bỏ tick, nên `approve` trả `None` và `_approve` thoát im lặng.
- **Ca 1, câu riêng {Claude}, `autoSend` {Codex}, có tick tự gửi:**
  1. Ngay sau lúc ghi `autoSend`, công ty rút Antigravity, là công cụ **không liên quan**.
  2. Lượt không chạy, `autoSend` thành {Codex, Claude}, không câu báo.
  3. Nhịp sau, câu {Claude} bị trừ `autoSend.tools` nên thành rỗng và **bị bỏ**.
  4. Claude chờ tới 17:00. Đây đúng là hậu quả `D27-21` muốn tránh.
- **Ca 2, câu thường {Codex, Claude}, công ty rút Claude cùng lúc:** lượt không chạy, `autoSend` đã lưu cả hai, tick biến mất, không câu báo. Nhân viên bấm _Bỏ qua_ thì tự gửi vẫn đang bật.
- **Biến thể ở `:1266`** (đổi trước lần gọi `_ready()` đầu): `autoSend` không bị ghi, nhưng tick mất mà không có câu báo. Biến thể này có từ trước.
- **Vi phạm:** khoản 1 ("lệch ở bất kỳ lần kiểm nào ⟹ … có câu báo"), `D27-21`.
- **Tần suất:** khe rất hẹp. Tôi chèn thay đổi đúng lúc để tái hiện. Chạy 40 lần với luồng hỏi phiên thật song song thì không trúng lần nào.
- **Sửa nhỏ nhất:** gọi `ready = self._ready()` **một** lần trước `can_approve`. Sau đó `pending` hay `consent_id` đã đổi thì gọi `_reject_stale_approve()`. Dùng lại `ready` cho `approve`. Lượt lúc này chạy với lời đồng ý cũ, worker từ chối và đường hỏi lại sẵn có lo phần còn lại.
- **Đã chạy.** Đã thử bản sửa: câu {Claude} hiện lại, mang loại _hỏi lại_.

### B-3 · Required · Báo _Máy còn lịch 17:00 cũ_ khi không có lịch nào (lỗi mới của R3)
- **Chỗ:** `ai_collector/desktop_schedule.py:333-334`; `ai_collector/desktop.py:1926-1928` (`disk_other_leftover`).
- **Ca 1:**
  1. A gỡ ghi danh, xóa lịch lỗi. Màn hướng dẫn xóa tay trong Task Scheduler, và A làm theo.
  2. B ghi danh rồi mở app. App đọc thấy không có lịch, nhưng trả `noop` vì `schedule_root` là thư mục hiện tại.
  3. `schedule_root` không bị bỏ. Mọi lần mở sau vẫn hiện _Máy còn lịch 17:00 cũ. Bấm Có để dùng tiếp, Không để xóa._
- **Ca 2, không liên quan người khác:** nhân viên chưa từng tạo lịch bấm _Gỡ ghi danh_ và bước gỡ thất bại (giả lập bằng `EnrollmentError`). `forget()` đã ghi `schedule_root` trước đó, nên dòng này hiện ngay và còn sau khi mở lại.
- **Vi phạm:** khoản 5 §15 (câu này chỉ dành cho khi "thấy lịch"); khoản 5 §14 ("Bỏ `schedule_root` sau khi … không có lịch hoặc lịch của bản khác").
- **Từ trước hay R3:** việc giữ `schedule_root` có từ trước. Câu báo sai là của R3.
- **Sửa nhỏ nhất, hai chỗ:**
  1. Đọc được là không có lịch hay lịch của bản khác mà `schedule_root` còn trên đĩa thì bỏ `schedule_root` và `schedule_enrollment`, giữ nguyên câu trả lời.
  2. `disk_other_leftover` đòi thêm `saved_seid` có giá trị. Ca không có dấu đã có `_schedule_leftover_detected` lo.
- **Đã chạy.** Đã thử bản sửa: câu sai biến mất, VD-104 và các test lịch cũ vẫn xanh.

### B-4 · Optional · Hai đường kết thúc vẫn mất `days` đã gộp
- **Chỗ:** `ai_collector/desktop.py:2816-2817` (`close`) và `:543` (`stale_auto` trong `_drain_requests`).
- **Ca thoát app:** lần thử 1 đã gửi được ngày, đang chờ kiểm lại tài khoản thì nhân viên thoát app. Tệp trạng thái chỉ còn `{code: 3, error: application_closed}`, không có `days`.
- **Ca ghi danh khác:** yêu cầu của lần ghi danh khác tới thì lượt cũ kết thúc `binding_mismatch`, cũng không có `days`.
- **Vi phạm:** khoản 11, "ở mọi đường kết thúc". Checkpoint vẫn đủ, không gửi lặp.
- **Sửa:** gọi `_finalize_upload_result(..., is_error=True, allow_awaiting=False)` ở hai chỗ này. `close()` phải kết thúc riêng `auto_pending` và `current`.
- **Đã chạy** cả hai, bằng đầu ra worker dựng sẵn. Có từ trước, R3 sửa chưa hết.

### B-5 · Optional · PowerShell báo lỗi **trước** khi đặt bảng mã thì mất `stderr`
- **Chỗ:** `ai_collector/desktop_schedule.py:141-150`.
- Tệp `install_schedule.ps1` thiếu, trong thư mục có dấu: PowerShell in lỗi bằng bảng mã OEM. Luồng đọc `stderr` văng `UnicodeDecodeError`, `stderr` thành rỗng.
- Kết quả vẫn là `schedule_failed`, không treo. Lỗi **sau** khi đặt bảng mã (chuỗi `Lỗi kết nối Mì Trần Hải`) đọc đúng.
- **Sửa:** thêm `errors='replace'` vào `subprocess.run`.
- **Đã chạy.** R3 đổi từ ANSI sang UTF-8 nên lỗi đổi dạng.

### B-6 · Nit (chỉ đọc mã)
- `desktop.py:1786-1792`: gỡ ghi danh có nhiều cảnh báo (vd. hook còn sót **và** lịch lỗi) thì cả câu mang loại `schedule`. Bấm _Không_ xóa được lịch là mất luôn cảnh báo hook.
- `tests/_profile_guard.py`: bộ chặn chỉ xét dòng lệnh. Lệnh `-File tệp.ps1` mà nội dung tệp chạm Task Scheduler thì lọt. Tiến trình Python con của VD-105 cũng không nạp bộ chặn, chỉ dựa vào đồ giả.

---

## 2. Lỗi lượt trước

| Lỗi | Trạng thái | Bằng chứng |
| --- | --- | --- |
| U-01, A-1 | đóng | đã chạy bằng nút thật: `autoSend` lưu đủ hai công cụ |
| U-02, A-2 | đóng ở ca đã nêu | đã chạy; khe hẹp còn lại ở B-2 |
| U-03, A-4 | đóng | đã chạy với `Trần Văn Bình`, `Mì`, `Hải`, `Lê`, `Hùng`, bảng mã cp1252; chưa thử EXE |
| U-04, A-3 | đóng | đã chạy: B không bị ghi _Có_, _Không_ giữ nguyên. Ma trận 144 tổ hợp (chủ × dạng × trả lời × dấu × thư mục × ghi danh) không lệch luật. Câu báo thì sai ở B-3 |
| U-05, A-5 | đóng | đã chạy phần cuối thật của `setup.ps1` trên PowerShell 5.1: bản khác mã 3, không đọc được mã 4, không có lịch mã 0, đăng ký lỗi mã 3 |
| U-06, A-6 | đóng ở ca đã nêu | đã chạy cả `consent_changed` lẫn `consent_missing`; còn đường mất câu ở B-2 |
| U-10 | đóng phần chính | đã chạy: 13/13 ngày ở kết quả và tệp trạng thái; còn B-4 |
| U-12, A-8, A-9 | đóng | đã chạy |
| U-13, A-10 | đóng | đã chạy: mã 1, không ngoại lệ |
| U-13, A-11 | đóng | VD-101(c), (e) xanh; khe kế tiếp ở B-2 |
| U-14 | đóng | chỉ đọc mã và VD-112 |
| A-7 | đóng | đã chạy: mã 3, `schedule_owned_by_other` |
| A-12 | hai ý đầu đóng | hàm thừa đã xóa; cấp lại quyền lỗi có bỏ công cụ đã gửi. Ý ba (`_tick_schedule_verifying` không đổi `consent_id`) còn nguyên, vẫn chưa dựng được ca hại |

**Ca thử cũ:** chạy lại đủ năm tệp. Hai chỗ đỏ là do ca thử cũ, không phải lỗi mã:
- `test_p1_adopt` đòi `noop`, nay luật mới trả lịch còn sót.
- `test_script` bị bộ chặn mới từ chối vì không nhận dạng đồ giả của tôi.

Riêng `test_p6` in mã 0 vì nó chỉ cắt hai dòng của `setup.ps1`. Tôi thay bằng ca chạy trọn phần cuối của tệp đó.

---

## 3. Test không chứng minh được điều đã nêu

| Dòng PASS | Thiếu gì |
| --- | --- |
| VD-109(b), (c) | Không qua app, nên không thấy B-1. |
| VD-101 | Không có ca đổi **sau** khi ghi `autoSend`, nên không thấy B-2. |
| VD-104 | Đột biến bỏ hẳn lệnh ghi `schedule_root` khi thấy lịch còn sót: **vẫn xanh**. Ca (b) không có `schedule_enrollment` trên đĩa như phần _Cho_: đột biến coi _Không_ kèm dấu đúng là lịch của mình **vẫn xanh**. Không có ca đọc ra "không có lịch". |
| VD-106 | `setup.ps1` chỉ thử ca bản khác. Đột biến bỏ `$global:LASTEXITCODE = 0`, và đột biến coi mã 4 là thành công: **đều xanh**. |
| VD-105 | Chỉ `inspect` và `remove`, đúng chữ SPEC. Đột biến bỏ dòng UTF-8 đầu tệp ở `install_schedule.ps1` **vẫn xanh**. |
| VD-110 | Hai lần thử không trùng ngày nào. Đột biến "ngày trùng lấy lần **trước**" **vẫn xanh**. |
| Khoản 1, lỗi ghi `autoSend` | Đột biến bỏ câu _Chưa bật được tự gửi hằng ngày_: **vẫn xanh** (chạy `test_r3_s1_consent`, `test_auto_send`, `test_r2_r6`). Không test nào nhắc tới câu này. |
| `cleared` bỏ `schedule_enrollment` | Đột biến bỏ dòng này **vẫn xanh**. |
| VD-103(c) | Giả cả hàm xóa lịch lẫn `set_schedule_consent`; chỉ chứng minh câu chữ mất. |
| VD-103(a), phần _Tạm dừng_ | Test tự gán câu báo vào biến rồi mới bấm. Ca thử `test_p10` của tôi đi đường thật và đúng. |

**Đột biến tôi tự chạy:** 12 vế. Bốn vế đỏ:
- bỏ so thư mục trạng thái;
- bật nút _Có_ khi chưa ghi danh;
- bỏ điều kiện còn `autoSend` khi hỏi lại;
- gắn câu báo vào sai mã câu.

Tám vế sống nằm trong bảng trên.

## 4. Kỳ vọng cũ bị đổi

| Test | Đổi | Căn cứ |
| --- | --- | --- |
| VD-75, 76, 77(a) ở `test_r1_k5_k6`; VD-55b ở `test_schedule_consent` | đồ giả trả thêm thư mục trạng thái; VD-75 thêm câu trả lời _Có_, VD-55b thêm `schedule_enrollment` | khoản 5 §15, GAP-59: đúng |
| VD-89(a), (b), VD-90 | thêm `schedule_enrollment` | §15 cho phép rõ: đúng |
| VD-90(i) | từ "khác 0" thành đúng mã 3 và đúng chữ | chặt hơn |
| VD-86, VD-87 | bấm nút thật; bỏ một nhịp `tick` trước cú bấm ở ca `epoch` đổi | prompt S7 mục 2: đúng, vẫn đỏ đúng chỗ |
| VD-91, VD-98(b), (c) | siết thêm | S7 mục 9, 10: đúng |

Không thấy kỳ vọng nào bị nới để xanh. Không thấy ca hai nghĩa nào thiếu GAP trong phần của tôi.

## 5. Đã đọc, đã chạy, chưa làm

- **Đọc trọn diff:** `desktop.py`, `desktop_requests.py`, `desktop_panel.py`, `collection_policy.py`, `desktop_schedule.py`, `desktop_cli.py`, `setup.ps1`, `install_schedule.ps1` và các test được giao. Đọc thêm diff `__main__.py`, `setup.py`.
- **Đọc mã quanh:**
  - `desktop.py`: gần trọn từ dòng 90 tới cuối;
  - trọn `desktop_requests.py`, `desktop_schedule.py`;
  - `RefreshController` và phần gửi, dựng HTML của `desktop_worker.py`;
  - các đoạn liên quan của `enrollment.py`, `collection_policy.py`, `desktop_panel.py`.
- **Tài liệu:** §15, §14.1, một phần §13.1 và §12.1; prompt R3; PROGRESS từ dòng 704; hai báo cáo R2.
- **Chạy xanh trên mã gốc:** `test_r3_s1_consent`, `test_r3_s2_retry_banners`, `test_r3_s3_schedule`, `test_r2_r1_r2`, `test_schedule_consent`, `test_r1_k5_k6`; `test_r2_r3` (lớp của nó chạy kèm `test_zz_opA`) và `test_r2_r6` (kèm `test_zz_r2a`).
- **VD-110:** chỉ chạy lúc có đột biến 3 (xanh). VD-111 tôi không chạy.
- **Đo chữ:** dòng _Máy còn lịch 17:00 cũ…_ dài 614 trên ô 720 điểm, không bị cắt.
- **Chưa làm:** bản EXE, Task Scheduler thật, trọn bộ test, chạy lại bảng MUT của Neon, khoản 8 và 9, `test_r2_r5`.
- **An toàn:** không sửa gì trong `worktrees/`, `tool-5a` sạch. Không chạm lịch thật hay hồ sơ thật. Khung test có sẵn tạo và xóa khóa tạm `HKCU\Software\AICollectorTests`.
