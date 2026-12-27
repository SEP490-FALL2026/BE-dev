# PROMPT — Đợt 5, lượt sửa R3 sau review R2 ngày 27/12/2026 — coder: Neon

**Bối cảnh:** các lỗi T-01 → T-16 của lượt trước đã sửa, trừ vài ca biên nêu ở §15; ba ca thử cũ của điều phối đều xanh. Còn các lỗi vừa và nhỏ, trong đó sáu lỗi xuất hiện từ R2, và một số test xanh mà không đi qua đúng đoạn cần chứng minh. Máy chủ **không sửa gì**. Bảng lỗi: [review/REVIEW-DOT-5-R2-2026-12-27.md](review/REVIEW-DOT-5-R2-2026-12-27.md).

**Thứ tự ưu tiên:** `SPEC-DOT-5.md` **1.19 §15** > §14 > §13 > các mục khác của SPEC > prompt này > `PLAN-DOT-5.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-DOT-5.md` ghi bản **1.19**, có §15, và prompt này đều có trên `origin/dev` của repo BE sau `git fetch`. Đọc bằng `git show origin/dev:…`, ghi SHA đã đọc vào PROGRESS.
- Tool: `feat/5b-t-account-usage` từ `a116338176b8fb5738a727c404fa583c339e4a88`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, sạch.
- Máy không có lịch `AICollector-Daily-1700-UTC7` và khóa khởi động `AICollector`.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `systematic-debugging`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. S1 → S6: test đỏ **trước**, dán dòng đỏ thật vào PROGRESS cho **từng** task (R2 thiếu dòng đỏ của hai task đầu).

| Task | Việc | Khoản §15 | VD | MUT |
| --- | --- | --- | --- | --- |
| S1 | `desktop_panel.py`, `desktop.py`, `collection_policy.py` (`enable_auto_send`): một cú bấm một thông điệp; kiểm xong mới rời chỗ hiện; ô tự gửi không mất; ghi `autoSend` có so lại bản chụp | 1 | 100, 101 | 58 |
| S2 | `desktop.py`: một đường hỏi lại chung; câu báo; `--scheduled` gặp `OSError` | 2, 3, 4 | 102, 103, 113 | 59 |
| S3 | `desktop_schedule.py`, `desktop.py`, `enrollment.py`, `scripts/install_schedule.ps1`, `setup.ps1`, `desktop_cli.py`: lịch còn sót, UTF-8, mã thoát, `state_mismatch`. **Mở rộng bộ chặn ở `tests/_profile_guard.py` trước.** Gồm cả việc sửa test VD-89, VD-90(f), VD-90(i) | 5, 6, 7, 13 | 89, 90(f), 90(i), 104, 105, 106, 112 | 60 |
| S4 | `account_refs.py`, `be_uploader.py`: hàng lần đọc | 8 | 107 | 61 |
| S5 | `desktop_worker.py`: `refresh`, bước HTML | 9, 10 | 108, 109 | 62 vế 1 → 3 |
| S6 | `desktop.py`, `__main__.py`: gộp `days`, suy lại `result`, gộp `sentTools`; `awaitingTools` khi thiếu liên kết | 11, 12 | 110, 111 | 62 vế 4, 5 |
| S7 | Sửa test, danh sách dưới. Test sửa xong mà đỏ ⟹ sửa mã và ghi GAP | — | — | 63 |
| S8 | Dọn: `_AccountBlocked` và `except` của nó; `_stamp_pending_snapshot`; nhánh `hasattr(book, "codex_cut_with_reason")` ở `reader.py` | — | — | — |
| Z | Kiểm cuối | — | — | — |

**S7, sửa test.** Mỗi dòng là một chỗ điều phối đã phá mã mà test **vẫn xanh**:

1. **VD-90(i)** (làm ở S3, chung đồ giả với VD-106): đồ giả đặt ở biến `$script:` nên `install_schedule.ps1` không thấy, script lỗi ở bước đọc và thoát vì lý do khác. Dùng `$global:`, kiểm đúng mã 3 và đúng chữ `schedule_owned_by_other`.
2. **VD-86, VD-87:** bấm bằng nút thật của `ControlPanel`, không gọi `_approve`. Ít nhất một ca chỉ đỏ khi bỏ phép so `consent_id`.
3. **VD-95(d):** lần đọc A đi qua `authorized_worker_main` và `guarded_accounts_check` thật, gồm cả `check_accounts`, chỉ giả CLI ở `jsonrpc_session`; `epoch` đổi lúc CLI sắp trả A. Kiểm sổ có A đúng giờ đọc gốc, rồi B. Ca này phải đỏ khi lần đọc mới ghi vượt hàng chờ.
4. **VD-80:** thêm hai ca độc lập cho sổ Claude và sổ Antigravity. Mỗi ca để các cổng trước đó cho qua, tắt cờ **ngay trước** cổng của đúng sổ đang thử, kiểm sổ đó mở 0 lần. Ca Antigravity dùng lượt nguồn `agy-cli` nối được với sổ, nếu không thì không vào tới nhánh này. Tắt cờ sớm hơn thì lần dựng dừng trước và test xanh oan.
5. **VD-99(b):** thêm ca _do công ty_ rút Claude, `epoch` đổi, cờ và mốc giữ nguyên. **VD-99(d):** chạy qua worker của app có bước kiểm tài khoản (bản nguồn không có bước này), kiểm tập truyền vào bước kiểm tài khoản và `status_providers` của lần dựng lại.
6. **Khoản 12 §14:** thêm ca vé bị từ chối `tool_not_allowed` vì công cụ ngoài lượt.
7. **VD-96(e):** kiểm tổng 5 lượt của ngày đó, không chỉ 4 lượt của A.
8. **VD-81(d) ca một:** khóa giữ lâu hơn thời gian chờ sẵn của SQLite rồi mới nhả, để chứng minh có thử lại.
9. **VD-91:** mọi lần ghi `desktop-preferences.json` đều lỗi, không chỉ hàm của app; bấm _Không_ thật; đếm POST của `scheduled-run` sau đó.
10. **VD-98(c):** mở lại app rồi chạy lịch, ra `paused`. **VD-98(b) ca hai:** yêu cầu thứ hai do lần ghi danh thật tạo ra; tệp trạng thái mới không đổi.
11. **Nối dây `local-report`:** phân biệt lần đọc của `collect_snapshot` với lần đọc của `collect_status` (mỗi đường trả một tài khoản).

## Chỗ dễ sai nhất

1. **Khoản 1:** `on_action` của bảng gọi `_render()`. Đọc hết giá trị từ bảng vào biến rồi mới gọi `on_action`. `gate.approve` đẩy câu chờ lên ngay, nên lời đồng ý và ô tự gửi phải chốt trước lời gọi đó.
2. **Khoản 5:** thư mục trạng thái mặc định của hai người trên cùng tài khoản Windows là **một**, nên so thư mục không phân biệt được A với B. `schedule_root` đã đúng cũng không phải bằng chứng.
3. **Khoản 6:** PowerShell in theo bảng mã OEM, Python đọc theo ANSI. Khung test của điều phối và của bạn đặt `PYTHONUTF8=1`, nên lỗi **không** hiện: ca VD-105 chạy ở tiến trình con không có biến này, và kiểm bảng mã mặc định khác UTF-8. Giữ đường nhận lỗi: `stderr` cũng cần UTF-8.
4. **Khoản 7:** `&` gọi script có `exit 3` thì không ném lỗi, kể cả khi `$ErrorActionPreference = 'Stop'`. Đường thành công không gọi `exit`, nên đặt `$global:LASTEXITCODE = 0` trước lời gọi.
5. **Khoản 8:** cổng hỏi phiên cũng lấy khóa trạng thái, nên hỏi lại cổng khi còn đang giữ `guarded_write` là tự khóa mình. Khóa bận thường chính là lúc app xác minh nền đang đổi `epoch`, nên ca này không hiếm như nhìn thoáng qua. Không giải quyết bằng cách tăng thời gian chờ.
6. **Khoản 10:** đừng xử riêng từng `result`. Một chỗ quyết _có dựng HTML không_, và chỗ đó không ghi vào biến kết quả.

## An toàn

Giữ nguyên mục _An toàn_ và chỗ dễ sai số 5 của [PROMPT-DOT-5-FIX-R1.md](PROMPT-DOT-5-FIX-R1.md). Test chạy PowerShell thật thì **chỉ** với `Schedule.Service` và `Register-ScheduledTask` giả; trước lượt đó mở rộng bộ chặn ở `tests/_profile_guard.py`. Tool không push. Không mở PR, không merge, không gọi máy chủ hay tài khoản thật.

## Kiểm và báo xong

1. **Toàn bộ** unittest trên SHA cuối, `compileall`, `demo`, đóng gói EXE, đủ test bản EXE. Sửa thêm gì ⟹ chạy lại. Test bản EXE dùng tên desktop ẩn **riêng**: chung desktop với lượt test khác thì bảng của lượt kia làm VD-75 đỏ oan.
2. MUT-58 → MUT-63, từng vế một. Chạy lại MUT-52 → MUT-57.
3. PROGRESS: mục _R3_ có SHA 40 ký tự, bảng VD với mức **thật**, GAP từ `GAP-59`. `git grep` từng tên test. Ca nào của một VD chưa có test thì ghi rõ ca đó, không ghi PASS cho cả VD (R2: VD-99(b), VD-80, VD-95(d)).
4. Xong thì dừng, báo Owner. **Chưa sang Đợt 6.**

## Luật cứng

Áp nguyên mục _Luật cứng_ của [PROMPT-DOT-5.md](PROMPT-DOT-5.md), thay _SPEC-DOT-5 1.5_ bằng **1.19**; tên test bắt đầu `test_5B_VD_…`. R2 bị phạm lại một điều: test VD-88(b) đòi mã 0 trong khi SPEC ghi _mã lỗi như hiện nay_, và khoản 10 §14 không nói về `PARTIAL`, cả hai không có GAP. Gặp lại ⟹ ghi GAP; vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị.
