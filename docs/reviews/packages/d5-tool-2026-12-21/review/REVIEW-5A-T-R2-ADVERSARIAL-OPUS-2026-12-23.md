# Review đối kháng — Tool-SEP R2 (`68adb17..49111f1`), 23/12/2026

## 0. Việc cần xử lý ngay: tệp cấu hình Claude thật trên máy Owner

**Tôi đã vi phạm ràng buộc "không đụng cấu hình thật".**

- **18:24:53:** script `n7.py` của tôi gọi `claude_otel_setup.install()` thật. Hàm này tìm hồ sơ bằng API Windows (`SHGetKnownFolderPath`), không theo `USERPROFILE`. Nó ghi 15 khóa telemetry (`CLAUDE_CODE_ENABLE_TELEMETRY`, `OTEL_*`, trỏ `http://127.0.0.1:4319/v1/logs`) vào `C:/Users/Asus/.claude/settings.json` và nén tệp về một dòng.
- **18:26:01:** tôi gỡ đúng 15 khóa đó, trả lại định dạng thụt 2 dấu cách (đoán theo tệp `.bak`), các khóa còn lại không đổi. Tôi có đọc tệp này và hai tệp `.bak` để đối chiếu; không in token.
- **18:28:54:** tệp lại bị ghi. Hiện nó **vẫn chứa 15 khóa**, dạng nén của công cụ, 8238 byte.
- **Chưa biết ai ghi lần hai.** Sau 18:26 mọi script tái hiện của tôi đều có chốt chặn; hai lượt `unittest` thường của tôi quanh giờ đó chỉ đặt `CLAUDE_CONFIG_DIR` về hồ sơ giả. Tôi dò 16 tệp test (chặn tiến trình con): không test nào ghi ra hồ sơ mặc định. Lúc đó `mutt2.py` của phiên chính cũng đang chạy. Tôi không loại trừ được bên nào.
- **Tôi không sửa lần nữa**, vì không chứng minh được lần ghi này là của tôi.

**Ảnh hưởng:** phiên Claude Code mở mới có thể gửi số liệu usage tới cổng 4319 của chính máy này; các cờ ghi nội dung prompt đều bằng 0. App thật cài telemetry sẽ báo `existing_telemetry_configuration`.

**Cần Owner quyết:** nếu Owner không tự bật telemetry thì xóa 15 khóa này trong `env`. Trước đó `env` chỉ có ba khóa `ANTHROPIC_CUSTOM_MODEL_OPTION*`. Hook và statusLine Antigravity thật không đổi (ngày sửa 08/12 và 16/12).

Ngoài ra, khoảng 18:27–18:29 tôi chạy vài nhóm test bằng tên mutex thật, có thể đã làm đỏ giả lượt chạy song song của phiên chính.

## 1. Kết luận

**Chưa đạt.** 4 Phải sửa, 10 Nên sửa, 5 Nhỏ. Phần lớn A-01 → A-22 đã sửa đúng.

Nặng nhất là B-01 và B-02, đều quanh tệp `.blocked`:

- Người dùng bấm *Gỡ ghi danh* lúc đĩa đầy, vài phút sau máy tự thu lại.
- Người sau nhập mã của mình thì app bỏ qua mã đó, báo *Đã ghi danh*, và máy vẫn mang lần ghi danh của người trước.

Cách kiểm: mã thật, hồ sơ giả `adv-home2`, tên mutex riêng. Script ở `scratchpad/adv2/` (`n1.py` … `n30.py`, `mut2.py`, `mut3.py`).

## 2. Phát hiện

"Chạy" = đã chạy và thấy kết quả. Dòng ở SHA `49111f1`.

### Phải sửa

**B-01 — Gỡ ghi danh lúc đĩa đầy, sau đó tự thu lại** (khoản 2, 11; GAP-17). Chạy. Mới (R2e). Lỗi mã và SPEC.
- **Chỗ:** `enrollment.py:234-262` (`close_enrollment`), `collection_policy.py` `read_state`.
- **Tái hiện (`n3.py` N1c, `n1.py`):** hook đang cài, đĩa đầy, bấm *Gỡ ghi danh*. Ghi `CLOSED` lỗi ⟹ `.blocked`; gỡ hook cũng lỗi vì đĩa đầy ⟹ dừng giữa chừng. Đĩa có chỗ lại, tới nhịp 5 phút.
- **Thật:** trạng thái về `ACTIVE`, `verify_now` cho phép, lịch 17 giờ thu và gửi được. Màn hình không nói *Chưa gỡ xong*.
- **Đúng:** vẫn cấm cho tới khi gỡ xong, như khi ghi được `CLOSED` (đối chứng: giữ `CLOSED`, `DENY`).
- **Sửa:** ý định đóng phải còn lại sau khi đổi tên. Ví dụ đổi tên thành `collection-state.closed.json`, luôn đọc ra `CLOSED`. SPEC cần thêm luật này: khoản 2 chỉ cho đổi tên khi BE trả trạng thái cấm, còn MUT-46 lại đòi ca ghi `CLOSED` lỗi.

**B-02 — Mã của người mới bị bỏ qua mà vẫn báo *Đã ghi danh*** (khoản 3). Chạy (`n20.py`). Mới. Lỗi SPEC, và mã theo đúng SPEC.
- **Chỗ:** `enrollment.py:694-698`, `_finish_step5`.
- **Tái hiện:** (a) A gỡ dở như B-01; hoặc (b) BE trả `STOPPED` lúc đĩa đầy rồi cho `ACTIVE` lại. B nhập mã `MA-CUA-B`, bấm *Ghi danh*.
- **Thật:** không có `POST /device-enrollments`; app chạy tiếp bằng credential của A; `enrolled: True`; `enrollmentId` vẫn của A; cổng cho thu. Số liệu của B sẽ tính cho A.
- **Đúng:** (a) ghi danh mới bằng mã của B; (b) không được báo như thể mã đã dùng.
- **Sửa:** B-01 giải quyết ca (a). Ca (b): chạy tiếp bước 5 xong thì trả `already_enrolled`.

**B-03 — Trả lời *Không* với hook ⟹ hàm gỡ chạy lại ở mọi nhịp, mãi mãi** (khoản 12). Chạy (`n2.py`, `n30.py`). Mới (R2b). Lỗi mã.
- **Chỗ:** `desktop.py:992-1004`, `:1006-1019`, `:1168-1176`.
- **Lý do:** hàm gỡ thật **ghi lại** `antigravity-invocation-install.json` với `installed: false`, còn `_hooks_still_installed()` chỉ xét tệp có tồn tại. Gỡ thành công cũng không lùi `hook_next_check`.
- **Thật:** 30 nhịp ⟹ 30 lần gỡ thêm. Nhịp app là 500 ms nên khoảng 2 lần mỗi giây, mỗi lần lấy khóa `.Setup` và ghi đĩa. `hooks.tick` không còn được gọi.
- **Đúng:** gỡ một lần; chỉ thử lại khi mục còn trong cấu hình.
- **Test xanh giả:** VD-56 thay hàm gỡ bằng hàm giả **xóa** tệp này.
- **Sửa:** xét mục thật trong `hooks.json` / statusLine, hoặc `installed` là `true`.

**B-04 — Menu khay vẫn chạy khi có thao tác chờ, làm mất lệnh *Gỡ ghi danh*** (khoản 9). Chạy (`n3.py` N3). Có từ trước, nay trái khoản 9. Lỗi mã.
- **Chỗ:** `desktop.py:1207` (`command`); chỉ `panel_action` bị chặn.
- **Tái hiện:** GET phiên đang treo, không có lượt nào chờ xác nhận, bấm *Gỡ ghi danh* rồi chọn *Cập nhật ngay* ở menu khay.
- **Thật:** lượt chuẩn bị CLI bắt đầu ngay; GET xong thì lệnh gỡ bị trả `collector_busy` và mất; máy vẫn ghi danh. *Khởi động cùng Windows* ở menu cũng ghi câu trả lời ngay.
- **Đúng:** không có yêu cầu mới; gỡ đúng một lần.
- **Sửa:** chặn ở `command()` như `panel_action`, trừ hiện cửa sổ và *Thoát*.

### Nên sửa

| Mã | Khoản | Chỗ | Tái hiện → kết quả thật | Đúng / cách sửa | Nguồn |
| --- | --- | --- | --- | --- | --- |
| B-05 | 7 | `desktop_panel.py:758` | Hộp hỏi đang mở, `hooks.busy` bật rồi tắt ba lần ⟹ hộp bị đóng và mở lại ba lần (`hwnd` đổi mỗi lần). Kiểm hook chạy mỗi 10 giây, chuẩn bị CLI cũng vậy. Chạy (N4, cờ bận giả) | Hộp chỉ đóng khi đã trả lời hoặc bị hủy. Khi bận thì khóa nút, giữ hộp | Mới, lỗi mã |
| B-06 | 10 | `desktop.py:787` | *Đã ghi danh.* vẫn hiện sau khi máy đã `STOPPED`; *Chưa gỡ được hook…* vẫn hiện sau khi gỡ xong. Chạy (N5) | Câu tạm phải hết hiệu lực khi trạng thái đổi hoặc thao tác thành công | Mã; SPEC chỉ nói *khi mở app* |
| B-07 | 2 | `desktop.py:24` `VERIFY_POLL_STATES` | `REVOKED`, credential bị khóa lúc xóa ⟹ còn nguyên sau 4 nhịp và sau khi mở lại app. Chạy (N6). Phiên chính cũng xác nhận | Hỏi `REVOKED` khi credential còn; nhánh này không gọi mạng | Mới, lỗi mã |
| B-08 | 2, VD-50b | `collection_policy.py:533` | Credential không **đọc** được đúng lúc BE trả `STOPPED` hoặc `REVOKED` ⟹ câu trả lời cấm bị bỏ, trạng thái giữ `ACTIVE`; mở khóa xong hook `ALLOW`, tối đa 15 phút. Chạy (`n16.py` N17) | ID và `epoch` còn khớp thì vẫn áp trạng thái cấm. SPEC cần nói rõ, vì đang đòi so token | Mã và SPEC. VD-50b chỉ giả lập lỗi **xóa** |
| B-09 | 6 | `desktop_panel.py:411`, `:980` | Mở ở vùng làm việc cao, sau đó vùng còn 728 (rút màn hình ngoài) ⟹ cửa sổ vượt 156 px, không đổi cỡ được; cuộn hết vẫn không thấy dòng telemetry và nút Codex. Chạy (N11, vùng làm việc giả) | Tính lại khi `show()`, `WM_DISPLAYCHANGE`, `WM_SETTINGCHANGE`, sau khi kéo cửa sổ. Tạm thời phải thoát app và mở lại | Mới, lỗi mã |
| B-10 | 14 | `install_agy_invocation_hooks.py:206`, `claude_otel_setup.py` `uninstall` | Người dùng xóa `R`, **mở lại app** (`R` được tạo lại), rồi gỡ ⟹ `ok`, không cảnh báo; statusLine còn trỏ tới EXE đã xóa, Claude còn trỏ localhost. Chạy (N8) | `R` có mà thiếu tệp trạng thái cài ⟹ xử lý như thiếu `R` | Thiếu trong SPEC (*Có R: như hiện nay*) |
| B-11 | 1 | `desktop_worker.py:515` | Lần đầu chỉ chọn Codex, `local-report.json` chỉ có Codex. Chọn thêm Claude ⟹ vé có cả hai, app khay thu cả hai, nhưng `scheduled-run` chỉ thu Codex. Chạy (N7) | Lượt lịch cũng phải thêm nguồn theo vé. Hướng này thu thiếu, không thu thừa | Mới do vé bị thu hẹp |
| B-12 | 7, 8 | `desktop.py` `release()`, `enroll()` | Vừa ghi danh xong: `setup.start` không được gọi; dòng CLI ghi *Đang chờ kiểm tra CLI* dù không có gì chạy; lượt tới còn 899 giây. Chạy (N18) | Ghi danh xong thì đặt `needs_setup` | Phần xóa trạng thái có sẵn, dòng mờ là mới |
| B-13 | 11, 12 | `desktop.py:1041` | Đĩa đầy, bấm *Không* với hook ⟹ không lưu, không báo lỗi; nhóm đó không được hỏi lại. Chạy (N10) | Bắt `OSError`, hiện `state_write_failed`, chưa đánh dấu là đã hỏi | Có sẵn, SPEC chưa nói |
| B-14 | — | `tests/` | 16 đột biến lọt, xem mục 5 | Thêm test | Test |

### Nhỏ

| Mã | Khoản | Nội dung |
| --- | --- | --- |
| B-15 | 17 | `setup.ps1:67-76`: chỉ bấm Enter cũng thành `no`, tức là **gỡ** hook hoặc telemetry đã đồng ý. SPEC ghi *tự gõ*. `hooks.json` hỏng thì trả lời *không* làm setup dừng mã 4 dù chưa cài gì. Câu *không* cho lịch không được ghi (có thể để T3). Mã thoát 2 của hàm gỡ: chạy; phần còn lại: đọc mã |
| B-16 | 13 | `__main__.py:237`: `.runtime` là junction ⟹ JSON in đường dẫn đầy đủ, có tên người dùng Windows. Chạy (N21) |
| B-17 | 10 | Mã thô `hooks_uninstall_failed` lên màn hình; `collector_launch_failed`, `invalid_report_result` chưa có câu riêng. Ở `INVALID`, dòng quyền dài 769–783 px trong ô 720 px nên bị cắt. Chạy |
| B-18 | 7 | `Tab` không chuyển nút trong hộp hỏi, vì vòng thông điệp chỉ xét cửa sổ chính. Chạy; phiên chính đã xác nhận |
| B-19 | 12 | Khóa `.Setup` đang bị giữ ⟹ bấm *Không* làm đơ cửa sổ 10,1 giây, mỗi lần thử lại đơ thêm 10,1 giây. Chạy (N19) |

## 3. Khoản 1 → 18

| Khoản | Kết quả | Chỗ kiểm |
| --- | --- | --- |
| 1 | Đúng về quyền; **thiếu nguồn** ở lịch (B-11) | `r5.py`: ba lệnh chỉ mở Codex; lựa chọn rỗng không mở kho |
| 2 | **Lệch** | B-01, B-07, B-08. Phần `epoch`, cấm khi mất mạng: đúng (`r1.py`) |
| 3 | Đúng chữ, **SPEC sai** ở ca đổi người (B-02) | `r1.py` C, `n20.py` |
| 4 | Đúng | `r1.py` D, `r2.py` U6, đọc mã |
| 5 | Đúng | `r6.py` S1 |
| 6 | **Lệch** khi vùng làm việc đổi | B-09; lúc mở và khi cuộn thì đúng |
| 7 | **Lệch** | B-05, B-12, B-18 |
| 8 | Đúng | `r2.py` U4; xem thêm B-12 |
| 9 | **Lệch** ở menu khay | B-04; nút trên cửa sổ và tín hiệu dừng đúng (`r2.py` U1, `r11.py`) |
| 10 | Đúng lúc mở app; câu bị kẹt sau đó | B-06, B-17 |
| 11 | **Lệch** khi ghi `CLOSED` lỗi | B-01 |
| 12 | **Lệch** | B-03, B-13, B-19 |
| 13 | Đúng, trừ junction | `r4.py`; B-16 |
| 14 | Đúng chữ, SPEC thiếu ca (B-10) | `r3.py`, `n7.py`, đọc mã |
| 15 | Đúng | `r8.py` F2 |
| 16 | Đúng | `r8.py` F4: không đọc `owner.json` |
| 17 | Lệch nhẹ | B-15; chỉ đọc mã, không chạy `setup.ps1` |
| 18 | Đúng | `r12.py`: 401 sau 0,0 giây. 400 và 413 không đọc bỏ thân (có sẵn) |

## 4. A-01 → A-22

| Mã | Kết quả |
| --- | --- |
| A-01 | Đã sửa lúc mở; còn B-09 |
| A-02 | Đã sửa cho câu trả lời của BE; cơ chế này sinh ra B-01, B-02 |
| A-03, A-06, A-11 | Đã sửa |
| A-04 | Đã sửa; còn ca B-10 |
| A-05 | Đã sửa trên cửa sổ; còn B-04 |
| A-07 | Đã sửa lúc mở app; còn B-06, B-17 |
| A-08 | Đã sửa |
| A-09 | Đã sửa; còn B-16 |
| A-10 | Đã sửa cho credential bị khóa; ca đĩa đầy còn B-01 |
| A-12, A-13, A-16, A-17, A-18, A-19, A-20 | Đã sửa |
| A-14 | Có thử lại, nhưng sinh B-03 |
| A-15 | Đã sửa; còn B-15 |
| A-21 | Đã sửa (đọc diff, test xanh) |
| A-22 | Sửa phần lớn; còn mục 5 |

Script cũ chạy lại: `r1` → `r8`, `r11`, `r12`. Không chạy `r9` (chỉ đọc EXE) và `r10` (dùng mutex thật; ca này `r3.py` N1 đã phủ).

## 5. Đột biến

24 đột biến, nền xanh. Dòng *Lọt* đã chạy thêm nhóm test cũ liên quan, **chưa** chạy trọn bộ 1688.

| Kết quả | Đột biến |
| --- | --- |
| **Lọt (16)** | Y02 ghi `ACTIVE` lỗi cũng đổi tên `.blocked` · Y03 `INVALID` → 403 `STOPPED` giữ `kindConfirmed` · Y04 ghi danh `INVALID` không đòi `R` trong `runtimes` · Y06 grant không thu hẹp danh sách công cụ của lô gửi · Y07 hộp hỏi vẫn mở khi có thao tác chờ · Y08 `panel_action` chạy khi có thao tác chờ · Y09 mở lại app không thử gỡ hook · Y10 như Y09, telemetry · Y11 báo cáo mẫu ở thư mục khác cũng không là dữ liệu · Y12 ca (b2) bỏ so `enrollmentId` · Y13 ca (b2) bỏ điều kiện còn bản cài khác · Y14 gỡ hook không kiểm chủ · Y15 gỡ telemetry không kiểm chủ · Y17 bộ gỡ ghi dấu tắt telemetry · Y20 `Tab` ngược lên không cuộn · Y21 `state_busy` khi lưu lựa chọn không báo |
| **Đỏ (8)** | Y01 (VD-49) · Y05 (VD-52) · Y16 (VD-61) · Y18 (VD-62) · Y19 (VD-57) · Y22 (VD-59) · Y23 (VD-50b) · Y24 (VD-56) |

- **Ưu tiên thêm test:** Y14, Y15 (đụng cấu hình người khác), Y12, Y13 (credential bản khác), Y06, Y03, Y08.
- **Khác kết quả phiên chính:** phiên chính ghi *bỏ cảnh báo `telemetry_left`* là lọt. Tôi chạy lại riêng thì **đỏ** ở VD-61 (`test_r2d_uninstall_and_cli.py:202`). Có thể do nền của `mutt2.py` lúc đó đã đỏ VD-61 vì tranh mutex, nên bị trừ ra; đây là suy luận.
- *Bỏ cờ thử gỡ hook lại* lọt là hệ quả của B-03: điều kiện kia luôn đúng nên cờ thừa.

## 6. GAP

| GAP | Ý kiến |
| --- | --- |
| 14 | Đồng ý |
| 15 | Đồng ý; bộ nhận localhost của phần mềm khác cũng bị cảnh báo, nhưng không bị sửa |
| 16 | Đồng ý hướng làm; sửa B-05 |
| 17 | **Không đồng ý.** Có tạo đường mở thu lại (B-01) và nhầm người (B-02) |
| 18 | Đồng ý; test `setup.ps1` chỉ tìm chuỗi, chưa chạy nhánh `no` |

## 7. Chưa kiểm

- `setup.ps1` thật, bộ cài, bộ gỡ EXE, 18 test frozen, Task Scheduler, Run key, hai tài khoản Windows, đăng nhập hãng.
- Đĩa đầy thật và rút màn hình thật: chỉ giả lập.
- `scheduled-run` tới POST thật: chỉ đo cấu hình đưa vào bộ thu.
- Trọn bộ 1688 test (phiên chính chạy).
- Không thấy lỗi: bấm nút khuất một phần, hộp hỏi tự hủy 300 lần liên tiếp.

Worktree `adv-tool` sạch ở `49111f12cc1d732ad3fc5a19e333c86e37886264`; không commit, push hay stash.
