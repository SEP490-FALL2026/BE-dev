# Phản biện 5A-T R3 — subagent Opus, effort high — 24/12/2026

Báo cáo nguyên văn, hai phần. Mã `4b75612c95b2201561a0e34d215f0e5bd3db3fe3`. Phiên chính đã chạy lại các lỗi; kết luận ở [REVIEW-5A-T-R3-2026-12-24](REVIEW-5A-T-R3-2026-12-24.md).

---

# Review đối kháng Tool-SEP R3 (49111f12 → 4b75612c): DỪNG GIỮA CHỪNG

## 0. Vì sao dừng: cần bạn quyết
**SHA256 của `C:/Users/Asus/.claude/settings.json` đã đổi, nên tôi dừng chạy mã Tool theo đúng lệnh.**

- Lúc bắt đầu phiên: `b3fd6f8b…d36f8b`. Sau lần chạy Python đầu tiên và duy nhất: `b089a83f…52476e`. Đo lại lúc cuối vẫn là `b089…`.
- **Bằng chứng không phải do tôi:** tệp thật có mtime 09:08:17. `c.py` và `a1_status.py` của tôi tạo lúc 09:09:08, và trước đó tôi chưa chạy lệnh Python nào.
- Tệp hiện không có biến `OTEL_*` hay `CLAUDE_CODE_ENABLE_TELEMETRY`, không có chuỗi `ai_collector` / `aicollector`. Tôi chỉ in tên khóa, không in giá trị.
- `hooks.json`, `settings.json` của Antigravity và `config.toml` của Codex trên hồ sơ thật có mtime từ 23/12 trở về trước.
- **Chưa rõ ai ghi.** Có thể là Claude Code tự lưu cài đặt, hoặc phiên chính đang chạy test. Hãy kiểm phiên chính làm gì lúc 09:08:17.
- **Cần bạn:** nếu nguồn ghi vô hại, xác nhận và lấy mốc hash mới `b089…`, rồi cho tôi chạy tiếp mục 2 và phần đột biến.

Vì dừng sớm, **chỉ mục 1 được tái hiện bằng cách chạy mã**. Mục 2 và 3 là đọc mã, chưa chạy. Chưa đủ căn cứ để kết luận "Đạt".

## 1. Lỗi đã tái hiện
Script: `D:/FPT/FALL2026/.dev/tool-r3-review/agent-scripts/a1_status.py` (dùng `c.py`, `iso.py`, `env.sh` cùng thư mục). App và cửa sổ thật, bấm nút bằng WM_COMMAND, BE giả.

### AG-01 (Required, hồi quy): câu kết quả bị xóa ngay nếu trong phiên đã có câu trước
**Nguyên nhân:** `_set_enrollment_status` lưu khóa `(enrollmentId, state)`, nhưng `forget()` và mọi nhánh lỗi của `enroll()` gán thẳng `_enrollment_status` mà không cập nhật khóa. `_render` thấy khóa cũ lệch nên xóa luôn câu vừa đặt.

| Chuỗi thao tác | Màn hình thật | Mong đợi |
| --- | --- | --- |
| Ghi danh → Gỡ, cùng phiên | `Chưa ghi danh thiết bị với máy chủ. (not_enrolled)` | _Đã gỡ ghi danh. Nhắc IT thu hồi thiết bị…_ |
| Đối chứng: app mới mở → Gỡ | _Đã gỡ ghi danh. Nhắc IT…_ | đúng |
| Ghi danh → Gỡ, đĩa đầy và xóa credential lỗi (VD-63 h) | `Quản trị viên đang tạm dừng thu thập dữ liệu. (collection_stopped)` | câu `state_write_failed` (khoản 1) |
| Ghi danh → Gỡ, gỡ hook lỗi | _Chưa gỡ xong. Bấm Gỡ…_, mất tên phần còn lại | `wipe_incomplete: …` |

- Ca thứ ba nặng nhất: người dùng vừa bấm gỡ mà app nói quản trị viên tạm dừng.
- **Vị trí:** `ai_collector/desktop.py` 473-489 (đặt, xóa); gán thẳng ở 608, 615, 622-626, 631-639 (gỡ), 552-569 (ghi danh), 918, 949, 958.
- **Hồi quy:** 49111f12 chưa có cơ chế xóa câu này (theo diff; chưa chạy bản cũ).
- **Vì sao test lọt:** VD-63 (h) chỉ xem mã trả về và `_forget_halted`, dùng app chưa ghi danh trong phiên.
- **Sửa:** mọi chỗ gán đi qua `_set_enrollment_status`, gọi sau khi trạng thái đã đổi.

### AG-02 (Required, B-06 chưa sửa hết): câu lỗi không bao giờ hết hiệu lực
Cùng gốc với AG-01, chiều ngược lại: khóa là `None` thì `_clear_stale_enrollment_status` bỏ qua.

- Ghi danh, GET mất mạng ⟹ hiện `retry_later`. Nhịp 5 phút sau thành công (`ACTIVE`, `kindConfirmed = True`), màn hình **vẫn** báo _Không kết nối được máy chủ…_
- `STOPPED`, bấm Ghi danh ⟹ `already_enrolled`. BE trả lại `ACTIVE`, câu cũ vẫn còn.
- **Trái khoản 9** (hết hiệu lực khi `enrollmentId` hoặc `state` đổi). **Vị trí:** `desktop.py` 479-489 và các chỗ gán ở AG-01. Có vẻ có từ trước, không phải hồi quy.

## 2. Nghi vấn từ đọc mã, CHƯA CHẠY (mức là tạm)

**AG-03 (Required). Phát hiện statusLine đọc sai cấu trúc tệp.** `hooks_present_for_install` đọc `ui.statusLine` (`install_agy_invocation_hooks.py:182-183`), còn bộ cài ghi `statusLine` ở **cấp 1** (dòng 266, 302). `agy_hook_health.py:141, 338` cũng đọc cấp 1. Hệ quả dự kiến: `hooks.json` sạch mà statusLine còn trỏ bản này thì app coi là đã gỡ, mở lại không thử nữa. Trái khoản 7.

**AG-04 (Required). Mục hook của bản cài khác vẫn tính là của mình.** Dòng 171 trả `True` khi có `HOOK_NAME`, không xét `root`. Bấm _Không_ mà mục thuộc bản khác, hoặc cùng bản nhưng venv khác: bộ gỡ trả 0, không xóa gì, `_tick_hooks` gỡ lại mỗi 10 giây, mỗi lần ghi lại tệp đánh dấu (dòng 422). Trái "gỡ một lần" và "của bản cài này".

**AG-05 (Required, nghi hồi quy). Cấu hình bên thứ ba hỏng có thể chặn ghi danh và gỡ.** Ở 49111f12, `_default_remove_hooks` và `_default_remove_telemetry` thoát sớm khi thiếu tệp đánh dấu. Nay luôn chạy (`enrollment.py:153, 173`). Chưa từng cài hook hay telemetry, nhưng `hooks.json`, `settings.json` của Antigravity hoặc Claude hỏng JSON hay là liên kết ⟹ hàm gỡ lỗi ⟹ `WipeIncomplete`. Gợi ý: thiếu tệp đánh dấu và không đọc được cấu hình thì cảnh báo, không chặn.

**AG-06 (Required, nghi hồi quy). Đĩa đầy, chưa từng cài hook, bấm Gỡ.** Bộ gỡ luôn ghi tệp đánh dấu khi có `R` (dòng 422) nên lỗi hết chỗ ⟹ `hooks_uninstall_failed`. Bản cũ bỏ qua bước này.

**AG-07 (Required). `_forget_halted` chỉ xóa khi gỡ thành công** (`desktop.py:607`), không xóa khi ghi danh thành công. Chuỗi dự kiến: gỡ lỗi (halted) → gỡ lại, ghi được `CLOSED` nhưng hook gỡ lỗi (`WipeIncomplete`, halted còn) → người khác ghi danh thành công. App báo _Đã ghi danh_ nhưng không kiểm, không thu cho tới khi mở lại. Ngoài ra, đang halted mà bấm Ghi danh thì `.blocked` cộng credential còn sót đi vào nhánh bước 5, có thể đưa lần ghi danh vừa yêu cầu gỡ về `ACTIVE`, và lượt lịch thu lại.

**AG-08 (cần kiểm). `_forget_halted` có thể chưa chặn hết đường thu.** Cờ chỉ được xét ở `_tick_verify`, `_approve`, `command` 1-4 (dòng 212, 371, 1273). `tick()` vẫn gọi `telemetry.start()` (1205), `setup.tick()`, `_tick_hooks()`. Khi đổi tên và xóa đều lỗi, trạng thái trên đĩa còn `ACTIVE`, nên bộ nhận telemetry có thể ghi tiếp tới khi bộ đệm 15 phút hết hạn. Trái "không thu".

**AG-09 (Required). `Enter` trong hộp hỏi có thể thành _Có_.** `desktop_panel.py:304-311`: không nút nào giữ tiêu điểm thì mặc định 1501 (_Có_) hoặc 1511 (_Đăng xuất_ Codex). Hộp mở bằng `SW_SHOWNOACTIVATE` (241), không đặt tiêu điểm vào nút. Bấm vào nền hộp rồi Enter có thể thành đồng ý. Gợi ý: không có nút được chọn thì không làm gì.

**AG-10 (Optional). Hai bản cài tên gần giống.** `target_norm in …` (dòng 142) so chuỗi con: `C:\x\App` khớp `C:\x\App2\…` ⟹ cảnh báo `hooks_left` sai (khoản 14).

**AG-11 (cần kiểm). Nguồn ghi rõ nhưng bị loại.** `restrict_config` loại nguồn có `root` ngoài kho cho phép **trước** khi tính `existing` (`desktop_worker.py:428`) ⟹ lượt lịch có thể thêm kho mặc định, rộng hơn ý người dùng (khoản 5). App khay vốn đã như vậy.

**AG-12 (Optional). `status_providers` của lượt lịch không thêm công cụ mới** (dòng 423 chỉ lọc), khác app khay (421).

**AG-13 (cần kiểm). Cửa sổ đang thu nhỏ.** `show()` tính lại kích thước **trước** `ShowWindow(9)`, nên khôi phục có thể về kích thước cũ (khoản 10).

**AG-14 (Optional). Mất cảnh báo `hooks_left`.** Bấm _Không_ khi thiếu tệp đánh dấu sẽ tạo tệp đó, nên lần gỡ sau đi nhánh "có đánh dấu", không còn cảnh báo.

## 3. Test (đọc mã, chưa chạy đột biến nào)
- **Dữ liệu giả sai cấu trúc, che AG-03:** `test_r3c…:74, 183` và `test_r3d…:40, 92` đặt statusLine cũ ở `ui.statusLine`, chỗ bộ cài không đụng. Khẳng định "statusLine cũ trở lại" luôn đúng, kể cả khi không khôi phục gì. VD-67 và VD-71 chưa chứng minh phần này.
- **Khẳng định luôn đúng:** `test_r3c…:181, 230` và `test_r2b…:317` tìm mục hook trong `hooks_data.get("hooks", {})`, trong khi mục nằm ở cấp 1. `test_r3d` kiểm đúng cấp.
- **MUT-57 (1), (2):** `test_r3e…:38, 51` ghi `{"owner": …}`, sai lược đồ (`schema`, `ownerKey`), nên chỉ thử nhánh "hỏng". Bỏ điều kiện `ofound != current_owner_key()` nhiều khả năng vẫn xanh.
- **VD-68:** chỉ kiểm `IsDialogMessageW` trả `True`, không kiểm tiêu điểm có chuyển; không có ca `Enter`.
- **VD-72:** gọi thẳng `prepare_refresh_config`, không chạy `scheduled-run`, không kiểm có gửi cả hai công cụ.
- **VD-65:** gọi thẳng `apply_session` với `load` giả, không qua GET đang treo.

**Chốt hồ sơ thật (`tests/__init__.py`), theo đọc mã:**
- `PYTHONPATH=tests python -m unittest test_x` không nạp `tests/__init__.py`, nên không có chốt, trừ khi tệp test tự import `tests.…`.
- Chốt không bọc `Path.home()`. Bộ cài hook dùng nó (dòng 166, 178, 256, 304), nên test quên vá sẽ ghi vào `.gemini` thật mà không báo lỗi. Trái "đường nào tính ra hồ sơ thật ⟹ test lỗi ngay".
- Tiến trình con do test mở không có chốt.

## 4. Phạm vi
**Đã đọc:** SPEC §10.4 và một phần bảng MUT §10.3; diff `ai_collector/`, `scripts/`, `setup.ps1`, `tests/__init__.py`; các phần liên quan của `collection_policy`, `enrollment`, `desktop`, `desktop_panel`, `be_uploader`, `desktop_worker`, `claude_otel_setup`, bộ cài hook; test r3a, r3b, r3c, r3d; r3e tới khoảng ca 9-10.

**Đã chạy:** duy nhất `a1_status.py`, một lần.

**Chưa làm:**
- Tái hiện AG-03 → AG-14.
- 10 đột biến riêng: **0/10**.
- Chuỗi trả lời Không/Có xen kẽ, đổi màn hình, bàn phím trên cửa sổ thật.
- Chạy `setup.ps1`; đối chiếu bằng cách chạy 49111f12.
- Đọc §10.1, §3, báo cáo vòng trước B-01 → B-19 (chỉ xem script tái hiện cũ), phần cuối r3e, `PROGRESS-5A-T.md`, `desktop_uninstall.py`.

**Dấu vết:** chỉ ghi trong `.dev/tool-r3-review/agent-scripts/`, `.dev/adv-home-agent/` và thư mục tạm bên trong nó. Không sửa worktree của coder hay bản `agent/`. Script đã chạy xong và thoát.

**Khi chạy tiếp, nên theo thứ tự:** AG-07/08, AG-05/06, AG-03/04, AG-09, rồi đột biến.

---

# Review đối kháng Tool-SEP R3 (49111f12 → 4b75612c): PHẦN 2

**Kết luận: chưa đạt.** Có 6 lỗi Required, trong đó 3 lỗi là hồi quy. Nặng nhất là AG-05: máy chưa từng cài hook hay telemetry mà có một tệp cấu hình bên thứ ba hỏng thì không ghi danh và không gỡ được.

Mục 1 đã tái hiện bằng mã. Script ở `D:/FPT/FALL2026/.dev/tool-r3-review/agent-scripts/`, dùng app và cửa sổ thật, BE giả. "Bản cũ" là 49111f12, giải nén ở `.dev/tool-r3-review/agent-old/`.

## 1. Lỗi đã tái hiện

### AG-05 (Required, đề nghị sửa đầu tiên; HỒI QUY): cấu hình bên thứ ba hỏng chặn cả ghi danh lẫn gỡ
Script `b56.py`, chạy trên cả hai bản. Máy **chưa từng** cài hook hay telemetry.

| Đầu vào | R3: bấm Gỡ | R3: bấm Ghi danh | Bản cũ |
| --- | --- | --- | --- |
| `~/.gemini/config/hooks.json` hỏng JSON | `wipe_incomplete: hooks_uninstall_failed` | như bên trái, **không gọi BE** | cả hai thành công |
| `~/.gemini/antigravity-cli/settings.json` có chú thích `//` | như trên | như trên | thành công |
| `~/.claude/settings.json` thừa dấu phẩy | `wipe_incomplete: telemetry_uninstall_failed` | như trên | thành công |
| `~/.gemini/config` là junction (kiểu dotfiles) | `hooks_uninstall_failed` | như trên | thành công |

- Khi Gỡ lỗi, credential và trạng thái `CLOSED` còn lại. Câu trên màn hình ("kiểm tra tệp đang bị khóa") chỉ sai hướng.
- **Mong đợi:** khoản 14 coi thiếu tệp đánh dấu như thiếu `R`, tức cảnh báo chứ không chặn.
- **Vị trí:** `enrollment.py:153-183` bỏ bước thoát sớm khi thiếu tệp đánh dấu.
- **Sửa:** thiếu tệp đánh dấu mà không đọc được cấu hình ⟹ trả cảnh báo và đi tiếp. Có tệp đánh dấu thì giữ như hiện nay.

### AG-06 (Required, HỒI QUY): đĩa đầy, chưa từng cài hook, bấm Gỡ thì báo lỗi
- **Script** `b56.py`. R3 báo `wipe_incomplete: hooks_uninstall_failed`; bản cũ báo _Đã gỡ ghi danh_. Credential đã xóa ở cả hai bản, nên không thu lại.
- **Nguyên nhân:** bộ gỡ luôn ghi tệp đánh dấu khi có `R` (`install_agy_invocation_hooks.py:422`).
- **Sửa:** gỡ mà không đổi gì và chưa có tệp đánh dấu ⟹ không ghi.

### AG-07 (Required, lỗi mới của R3): cờ `_forget_halted` sống qua lần ghi danh mới
Script `b7.py`. Credential bị một chương trình giữ thật, nên xóa lỗi thật.

**(a) Người mới không được thu và không được kiểm**
1. Gỡ lỗi ⟹ halted.
2. Gỡ lại: ghi được `CLOSED` nhưng gỡ hook lỗi ⟹ vẫn halted.
3. Người B ghi danh ⟹ `ACTIVE`, màn hình _Đã ghi danh._, **vẫn halted**.
4. BE chuyển sang `STOPPED`, qua ba nhịp 5 phút: **0 lời gọi BE**, trạng thái vẫn `ACTIVE`, cổng cho thu vẫn mở. Xác nhận thu: 0 lượt chạy. Mở lại app mới nhận `STOPPED`.

**(b) Yêu cầu gỡ bị đảo ngược**
- Gỡ lỗi (halted) → nhập mã của B, bấm Ghi danh ⟹ đi nhánh `resumed`, lần ghi danh của A trở lại `ACTIVE`.
- `verify_now` và cổng `antigravity` ở tiến trình khác đều cho phép, nên lượt lịch sẽ thu tiếp cho A.

- **Mong đợi:** khoản 1, "đã bấm gỡ thì không tự thu lại".
- **Vị trí:** `desktop.py:607` là chỗ duy nhất xóa cờ; `enroll()` (từ dòng 493) không xét cờ.
- **Sửa:** đang halted mà bấm Ghi danh ⟹ đòi gỡ xong trước. Ghi danh mới thành công ⟹ xóa cờ.

**Ghi nhận, không tính lỗi:** gỡ lỗi rồi thoát và mở lại app ⟹ tự về `ACTIVE`. SPEC cho phép ("hoặc app tắt"), nhưng trái tinh thần tiêu đề khoản 1. Nên hỏi Owner.

### AG-08 (Required): đang halted mà telemetry Claude vẫn được ghi
Script `b8.py`, `b8b.py`, bộ nhận localhost thật.

| Ca | Bản ghi usage trước → sau khi gỡ | Bộ nhận còn chạy | `SetupTask.start` |
| --- | --- | --- | --- |
| Chỉ xóa credential lỗi | 1 → 1 | có | vẫn gọi |
| Đổi tên **và** xóa đều lỗi | **1 → 2** | có | vẫn gọi |

- **Mong đợi:** khoản 1, "tiến trình app… không kiểm và không thu".
- **Vị trí:** cờ chỉ xét ở `desktop.py:212, 371, 1273`; `tick()` vẫn gọi `telemetry.start()` (1205), `setup`, `_tick_hooks`.
- **Sửa:** khi đặt cờ thì đóng bộ nhận; trong `tick()`, đang halted thì chỉ vẽ màn hình và nghe tín hiệu dừng.

### AG-09 (Required, lỗi mới của R3): `Enter` khi không nút nào được chọn = đồng ý
Script `b9.py`. Chỉ kích hoạt cửa sổ hộp (như bấm vào tiêu đề), không đặt tiêu điểm vào nút.
- Hộp `STARTUP` + Enter ⟹ lưu câu trả lời **Có** và bật khởi động cùng Windows (Run key giả).
- Hộp đăng xuất Codex + Enter ⟹ `respond_codex_logout(True)`.
- `Tab` chạy đúng (`yes → no → later → yes`); Enter trên _Không_ lưu đúng _Không_.
- **Vị trí:** `desktop_panel.py:304-311`. **Sửa:** không có nút được chọn ⟹ không làm gì.

### AG-11 (Required, HỒI QUY ở lượt lịch): nguồn ghi rõ nhưng bị loại thì mở cả kho
Script `b1112.py`. Cấu hình có Codex với `root` là một thư mục ngoài kho.
- R3, lượt lịch: nguồn thành **toàn bộ kho Codex, 30 ngày**. Bản cũ: không có nguồn nào.
- App khay cho kết quả này ở cả hai bản.
- **Mong đợi:** khoản 5, "nguồn đang ghi rõ thì giữ"; chỉ thêm khi "chưa có nguồn nào".
- **Vị trí:** `desktop_worker.py:428` tính `existing` **sau** khi `restrict_config` đã loại nguồn.
- **Sửa:** tính `existing` từ cấu hình gốc. Nguồn hẹp nằm trong kho được giữ đúng.

### AG-13 (Optional): thu nhỏ rồi mở lại vẫn tràn màn hình
Script `b1314.py`. Thu nhỏ, vùng làm việc 1040 → 728, `show()` ⟹ cửa sổ cao 884, **vượt đáy 156 px**. Bấm mở lần hai mới vừa. Trái khoản 10. **Vị trí:** `desktop_panel.py:1029`. **Sửa:** gọi `ShowWindow(9)` trước, rồi mới tính lại.

### AG-14 (Optional): bấm _Không_ trước thì mất cảnh báo `hooks_left`
Script `b1314.py`. Thiếu tệp đánh dấu, hook trỏ bản này nhưng do venv khác cài. Gỡ thẳng ⟹ `['hooks_left']`. Chạy lệnh gỡ của nút _Không_ trước ⟹ `[]`, hook vẫn còn. Trái khoản 14.

### AG-12 (Optional): lượt lịch không thêm công cụ mới vào `status_providers`
Vé có Codex và Claude: lượt lịch ra `['codex']`, app khay ra cả hai (`desktop_worker.py:423`). Bản cũ cũng vậy, không phải hồi quy.

## 2. Đột biến riêng
Script `mut.py`, mỗi đột biến chạy trên một bản sao. Bộ chính 57 test: r2a, r2b, r2d, r2e, r3b, r3c, r3d, r3e, enrollment; bản đối chứng xanh.

**17 đột biến ngoài MUT-48 → 57: 16 lọt, 1 bị bắt.**

| Mã | Đột biến | Kết quả |
| --- | --- | --- |
| A1 | `cleanup_revoked` không so `enrollmentId` với binding | LỌT * |
| A2 | `cleanup_revoked` không xóa khi tệp không đọc được | LỌT * |
| A3 | `AWAITING` / `NOT_ACKNOWLEDGED` không tính là câu cấm | LỌT * |
| A4 | credential **vắng** vẫn áp câu cấm | LỌT * |
| A5 | mất câu _Chưa khóa được việc thu… báo IT_ | LỌT |
| A6 | menu khay không chặn khi halted | LỌT * |
| A7 | `_approve` không chặn khi halted | LỌT * |
| A8 | gỡ xong không xóa cờ halted | LỌT * |
| A9 | gỡ telemetry vẫn chờ khóa 10 giây | LỌT ** |
| A10 | bỏ khoảng cách 10 giây khi gỡ hook | LỌT ** |
| A11 | thêm kho mặc định dù đã có nguồn hẹp | BẮT (VD-49, VD-72) |
| A12 | `Esc` ở hộp Codex = đồng ý đăng xuất | LỌT |
| A13 | Enter trên _Không_ thành _Có_ | LỌT |
| A14 | hộp mở lúc bận mà không khóa nút | LỌT |
| A15 | dòng quyền cao 16 px, bị cắt chữ | LỌT |
| A16 | vòng lặp tin nhắn không chuyển phím cho hộp hỏi | LỌT |
| A18 | `_apply_be_error` bỏ qua `.blocked` | LỌT * |

\* Cũng lọt khi chạy thêm: A1-A4, A18 với `be_uploader`, `r1_gate`, `wipe_runtime`, `enrollment_crash`; A6-A8 với `desktop_app`.
\*\* Lượt song song có một test không liên quan đỏ; chạy lại riêng ba lần thì đột biến không bị bắt.

A17 (`WipeIncomplete` mang đường dẫn đầy đủ) cũng lọt. Tôi không tính, vì CLI đã rút gọn tên lần nữa; chỉ câu trên màn hình là chưa có test.

**Đáng lo nhất:** A3, A6, A7, A8 (quyền thu) và A12, A13, A16 (bàn phím). VD-68 gọi thẳng `IsDialogMessageW` nên không thấy vòng lặp thật bị hỏng.

## 3. Kiểm các khẳng định nghi "luôn đúng"

| Làm hỏng mã sản phẩm | Kết quả |
| --- | --- |
| B1: **có** đánh dấu, không khôi phục statusLine | VD-67 và cả bộ chính vẫn xanh. Test cũ `test_agy_cli_account` bắt được (2 test đỏ) |
| B2: **thiếu** đánh dấu, không khôi phục statusLine | **VD-71 vẫn xanh**; VD-61 (r2d) bắt |
| B3: có đánh dấu, không xóa mục hook | VD-67 đỏ. Dòng khẳng định sai cấp nhưng phần đếm số lần gỡ bắt được |
| B4: gỡ hook không so chủ `R` khác (owner hợp lệ) | **LỌT**, kể cả `test_agy_cli_account` |
| B5: gỡ telemetry không so chủ `R` khác | **LỌT**, kể cả `test_claude_otel_setup` |
| B6: bỏ `WS_TABSTOP`, Tab không chuyển được | **LỌT** (VD-68) |

- **Đính chính báo cáo trước:** khôi phục statusLine **có** test cũ bảo vệ; VD-67 và VD-71 không tự chứng minh phần này.
- B4, B5: MUT-57 (1), (2) ghi `{"owner": …}` sai lược đồ. Sửa thành `{"schema":1,"ownerKey":"<khác>"}`.
- **VD-72 (b) dùng nguồn sản phẩm không nhận:** `scope: "folder"` ⟹ `load_report_config` báo `invalid_source` (`b72.py`). Bỏ `scope` thì `root` ngoài kho bị loại, tức đúng ca AG-11. Vì vậy test che AG-11.

**Test chập chờn:** VD-62, VD-66, MUT-46 (5), MUT-57 (13) mỗi ca đỏ một lần không do đột biến. Ba ca xảy ra lúc chạy song song; VD-66 xảy ra lúc chạy tuần tự. Lặp 8 lần trên bản gốc (VD-66, r2e, r3e) đều xanh. Chưa rõ nguyên nhân.

## 4. An toàn
- `settings.json` thật đổi thêm nhiều lần trong lúc tôi chạy: `b089…` → `cec26c87` → `0b7f51f5` → `f30a1066` → `7f026510`. Không lần nào có khóa OTEL hay chuỗi `ai_collector`.
- So khóa từ lúc `cec26c87` tới cuối: thêm `permissions.defaultMode` và 5 mục `enabledPlugins.*@synced`, không mất khóa nào. Tệp vẫn thụt dòng, trong khi Tool ghi JSON nén một dòng. Nhiều khả năng là Claude Code tự ghi, nhưng giờ ghi trùng lúc tôi chạy nên tôi chỉ loại trừ được bằng nội dung.
- **Cần báo:** tôi chạy `test_r1_ui_and_consents` mà không để ý ca VD-32 gọi `setup.ps1`. Ca này báo lỗi; tôi **chưa đọc lỗi gốc** nên không khẳng định `setup.ps1` đã chạy hay chưa. Test dùng hồ sơ giả và `-SkipSchedule`. Sau đó `hooks.json`, cấu hình Antigravity và Codex thật không đổi, Run key không có mục của app. Tôi không chạy lại tệp này.
- Máy có sẵn tác vụ `AICollector-Daily-1700-UTC7` (tệp từ 26/11, chạy gần nhất 17:00 ngày 23/12), không phải do tôi tạo.
- Worktree của coder sạch, HEAD `4b75612c`. Bản `agent/` giống hệt SHA. Đã xóa các bản sao đột biến do tôi tạo.

## 5. Chưa làm
- AG-03, AG-04, AG-10: để phiên chính theo phân công.
- Lượt `scheduled-run` trọn vẹn; tôi mới chạy `prepare_refresh_config` và `verify_now`.
- Ma trận trả lời Không/Có xen kẽ cho cả bốn nhóm.
- Đổi màn hình vật lý thật; mới giả lập vùng làm việc.
- Chạy `setup.ps1` có chủ đích.
- Tìm nguyên nhân test chập chờn; chạy đột biến trên trọn bộ test. "Lọt" nghĩa là lọt trong các tệp đã nêu.
- Đọc `desktop_uninstall.py` và `PROGRESS-5A-T.md` đầy đủ.
