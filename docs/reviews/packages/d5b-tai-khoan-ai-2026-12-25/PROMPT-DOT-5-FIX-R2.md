# PROMPT — Đợt 5, lượt sửa R2 sau review R1 ngày 27/12/2026 — coder: Neon

**Bối cảnh:** máy chủ đã đạt, **không sửa gì ở repo BE**. Tool đã hết hai lỗi nặng của lượt trước. Còn khoảng mười lỗi vừa và nhỏ, một lỗi do R1 tạo ra (tick bị xóa oan), và một số test vẫn thay đúng đoạn cần chứng minh bằng hàm giả. Bảng lỗi: [review/REVIEW-DOT-5-R1-2026-12-27.md](review/REVIEW-DOT-5-R1-2026-12-27.md).

**Thứ tự ưu tiên:** `SPEC-DOT-5.md` **1.14 §14** > §13 > các mục khác của SPEC > prompt này > `PLAN-DOT-5.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-DOT-5.md` ghi bản **1.14**, có §14, và prompt này đều có trên `origin/dev` của repo BE sau `git fetch`. Đọc bằng `git show origin/dev:…`, ghi SHA đã đọc vào PROGRESS.
- Tool: `feat/5b-t-account-usage` từ `28cbb93c8e91a452b3fd63ebf038d07ddbbc8c09`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, sạch.
- Máy không có lịch `AICollector-Daily-1700-UTC7` và khóa khởi động `AICollector`.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `systematic-debugging`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. Task đổi hành vi (R1 → R6): test đỏ **trước**, dán dòng đỏ thật vào PROGRESS cho **từng** task. R8 không cần test đỏ, chỉ cần chứng minh hết nơi gọi và trọn bộ vẫn xanh.

| Task | Việc | Khoản §14 | VD | MUT |
| --- | --- | --- | --- | --- |
| R1 | `desktop.py`, `desktop_requests.py`, `desktop_panel.py`: bản chụp lúc hỏi, cú bấm mang `consent_id` của câu đang hiện, lời đồng ý dựng từ đúng bản chụp | 1 | 86, 87 | 52 |
| R2 | `desktop.py`, `desktop_panel.py`: im lặng khi do lịch mở; câu email theo trạng thái; ô thông báo đủ cao | 2, 3, 14f | 88, 93 | 53 |
| R3 | `desktop_schedule.py`, `desktop.py`, `enrollment.py`, `desktop_uninstall.py`, `__main__.py` (`consent set`), `scripts/install_schedule.ps1`: một phép nhận diện, một hạn 25 giây, gỡ khi ổ đầy, câu lỗi. **Mở rộng bộ chặn ở `tests/_profile_guard.py` trước** khi đổi cách gọi lịch | 5, 6, 7, 14d | 89, 90, 91, 98e | 54 |
| R4 | `__main__.py`, `desktop.py`, `desktop_cli.py`, `desktop_worker.py`: gắn lại lỗi khi tạm dừng, ghi trạng thái, `awaitingTools` ở một điểm kết thúc, HTML theo lời đồng ý | 8, 9, 10 | 92, 94, 99(a) | 55 |
| R5 | `be_uploader.py`, `account_refs.py`, `desktop_accounts.py`, `desktop_requests.py`, `desktop_worker.py`, `reader.py`, `validation.py`, `claude_usage.py`, `agy_invocation.py`, `report.py`, `__main__.py`: vé cũ, giữ lần đọc, chỉ gửi lại khi có bằng chứng | 11, 12, 13, 14g, 14i | 95, 96, 99(b), 99(c), 99(d) | 56 vế 1 → 3 |
| R6 | `desktop.py`, `desktop_requests.py`, `desktop_worker.py`, `be_uploader.py`, `enrollment.py`, `collection_policy.py`: hỏi lại sau `scope` hỏng; các mục sửa kèm còn lại | 4, 14a, b, c, e, h | 97, 98 | 56 vế 4 |
| R7 | Bù test, danh sách dưới. Test mới mà đỏ ⟹ sửa mã và ghi GAP | — | — | 57 |
| R8 | Dọn mã thừa, danh sách dưới | — | — | — |
| Z | Kiểm cuối | — | — | — |

**R8, dọn mã.** Chuyển nơi đang dùng trước, rồi mới xóa, cùng một commit:

- nhánh `else` không có `gate_check` ở `_post_batch`: chuyển `test_account_consent.py` sang gọi `upload()`, giữ MUT-20(4) bắt được;
- `codex_book`, thuộc tính `codex_account_book` và nhánh đọc nó ở `reader.py`: chuyển `test_accounts_codex.py` sang `codex_runtime_dir` với sổ thật;
- `accounts_by_match_key` (mô-đun và lớp): chuyển chỗ chặn ở `test_accounts_upload.py`, `test_r1_a4_backfill.py` sang `accounts_with_day_conflicts`;
- `mark_history_lost`, nhánh tự tạo observer ở `_collect_only`, tham số không ai truyền, docstring thừa ở `_AcceptWindowChanged`;
- hai `getattr(…)` thêm ở `73ad456` (`preferences`, `controller.paused`): thêm thuộc tính vào đồ giả của test. Các `getattr` khác giữ nguyên.

**R7, bù test:**

1. **CLI giả thật sự.** VD-79 ba đường và test nối dây: giả ở `jsonrpc_session` (đã có `_FakeSession`), không giả `collect_status` và không tự gọi observer. Đường EXE dùng `guarded_accounts_check` thật. Hai đột biến của điều phối đang sống: bỏ `observe=observe_codex` khi `provider_status.collect` gọi `_codex`; bỏ truyền `on_codex_write_error` ở lời gọi `_account_block` trong `upload_main`. Cả hai phải đỏ. Nối dây có thêm `local-report` với `collect_snapshot` chạy thật; cờ tắt thì **đặt sẵn sổ** và đếm cả lần mở, không chỉ lần tạo.
2. **VD-81(c):** thêm khóa bận ngay ở bước kiểm tài khoản; có ngày đã xong và kiểm không gửi lại. VD-81(b) ca hai, (d): thêm ngày đã xong; (d) khóa sổ thật bằng một kết nối SQLite khác, hai ca: thả trước lần thử lại thì vẫn gắn đúng; giữ hết lượt thì không gửi lại, tệp giữ từng byte.
3. **VD-83(d):** thêm ngày 21/12 có lượt riêng; cùng `ref`, email B. Thân gửi ngày 21/12 có `ref` đó với đúng một lượt và đúng token; lượt 23:59 chưa gắn ở ngày 20/12.
4. **VD-33d, 33j, 33l:** dựng **đúng từng dữ kiện** của SPEC §8.2, kể cả giờ, số phiên, số lần quét.
5. **VD-80:** (b) có một lô đã nhận, kiểm `days`; (c) đếm POST; cả ba theo dõi việc mở sổ Claude và Antigravity. Thêm ca vé chỉ quá 15 phút lúc tra sổ ⟹ hỏi lại phiên rồi gửi tiếp.
6. **VD-84:** chạy đủ ba lượt gửi rồi lượt thứ tư với cờ bật lại, không viết sẵn checkpoint.
7. **VD-63 ca hai:** gắn lại thật (`needs_rebind` là `True`), không giả mã `rebind_required`.
8. **VD-67:** (b) kiểm tiến trình bị đóng và số POST; (e), (f) bấm bằng `command(3)`, kiểm chữ _Đang dừng lượt gửi_ và nút khóa.
9. **VD-74(b):** dùng mã sản phẩm trả thật và **kiểm mã**. SPEC bản cũ ghi `codex_login_required`, mã này không có trong sản phẩm; từ 1.14 là `codex_quota_missing_signed_out`. Sửa cả test của VD-53g(c) đang dựng mã không có thật. (a), (b) kiểm không mở kho Claude; (d) có chọn Antigravity.
10. **VD-76:** đi qua hàm gỡ cài đặt, gỡ ghi danh, chuyển thư mục thật, chỉ giả PowerShell. Thêm lịch đúng chương trình nhưng sai **riêng** thư mục làm việc, đi qua hàm PowerShell nhận diện thật với dữ liệu giả.
11. **VD-72, VD-65:** kiểm bảng không hiện, tệp trạng thái đúng; VD-65 ở app kiểm không mở kho nào. **VD-77(b):** gỡ xong không còn lịch. **VD-30:** transcript Antigravity đặt đúng chỗ, kiểm cả ba công cụ có lượt. **VD-39:** `desktop.log` do app thật ghi, không được thì ghi _chưa bù_.
12. **Phần 2:** các dòng còn thiếu ở bảng _A4 Phần 2_ của báo cáo phụ [phần tài khoản](review/REVIEW-TOOL-R1-TAI-KHOAN-ADVERSARIAL-OPUS-2026-12-27.md): 51c, 52b(a), 50, 53, 53f, 53b, 53d(b), 53e(b), 53g(a)(b)(d), 53i, 53k, 54(d)(e). VD-53b tách lượt hỏi (hỏi lại) khỏi lượt tự gửi (đổi lần ghi danh ⟹ `binding_mismatch`, không hỏi), theo §12.1 khoản 1. Dòng nào không bù được thì ghi _chưa bù_ kèm lý do, không ghi PASS.
13. `real_pipe_harness.py` ghi sổ Claude bằng `DB_NAME`. Đổi tên test `…is_blocked_if_epoch_rotates…` cho đúng nghĩa mới.

## Chỗ dễ sai nhất

1. **VD-86:** phải gọi `tick()` nhiều nhịp giữa lúc đổi và lúc bấm. App thật chạy nhịp 500 ms; test cũ bỏ nhịp nên không thấy lỗi.
2. **VD-88:** dùng `ControlPanel` thật trên desktop ẩn, duyệt mọi cửa sổ cấp cao của tiến trình. Chỉ tìm `PANEL_CLASS` thì không thấy hộp con.
3. **Khoản 12:** `provider_status.collect` nuốt mọi `Exception`, nên observer không được ném tín hiệu dừng ở trong đó; giữ lần đọc lại rồi xử lý sau khi hàm này trả về. Đường kiểm tài khoản của EXE tự tạo observer ở `desktop_accounts.py`, nối vào worker ở `desktop_requests.py`: hai đường dùng chung một hàng lần đọc.
4. **Khoản 13:** dấu bằng chứng tính theo **từng cặp (công cụ, ngày)**. `codex_cut` đang trả `−inf` cho cả mất lịch sử lẫn lỗi đọc, nên phải tách lý do ra, không suy từ con số. Trong một cặp có bằng chứng thì vẫn gửi lại, dù cặp đó còn lượt chưa gắn vì lý do khác.
5. **Khoản 5:** không bao giờ đụng lịch mà chương trình, thư mục làm việc và khuôn tham số không cùng khớp **một** thư mục.

## An toàn

Giữ nguyên mục _An toàn_ và chỗ dễ sai số 5 của [PROMPT-DOT-5-FIX-R1.md](PROMPT-DOT-5-FIX-R1.md): hồ sơ giả, `hid.py`, kiểm lịch và khóa khởi động bằng lệnh riêng trước và sau mỗi lượt lớn. Tool không push. Không mở PR, không merge, không gọi máy chủ hay tài khoản thật.

## Kiểm và báo xong

1. **Toàn bộ** unittest trên SHA cuối, `compileall`, `demo`, đóng gói EXE, đủ test bản EXE. Sửa thêm gì ⟹ chạy lại.
2. MUT-52 → MUT-57 đúng chữ, từng vế một. Chạy lại MUT-41 → MUT-51.
3. **Bằng chứng phải từ cùng một lần chạy.** Dòng `MUT-48(2)` của R1 ghi tên test ở `be-upload` nhưng câu lỗi ở `scheduled-run`: chép lại từ log. MUT-51(2) phải đỏ vì **lần dựng cũ vẫn đi tiếp** sau khi cổng tra sổ từ chối, kể cả khi cổng trước POST còn chặn. Vế nào đỏ ở hành vi khác hành vi bị đột biến thì nói rõ.
4. PROGRESS: mục _R2_ có SHA 40 ký tự, bảng VD với mức **thật**, GAP từ `GAP-56`. Sửa dòng VD-41 ở bảng Phần 3 (là Codex với Gmail riêng, không phải Antigravity). `git grep` từng tên test.
5. Xong thì dừng, báo Owner. **Chưa sang Đợt 6.**

## Luật cứng

Áp nguyên mục _Luật cứng_ của [PROMPT-DOT-5.md](PROMPT-DOT-5.md), thay _SPEC-DOT-5 1.5_ bằng **1.14**; tên test bắt đầu `test_5B_VD_…`. Ba điều bị phạm lại ở R1: đổi dữ liệu của ví dụ mà không ghi GAP (VD-33d, 33j, 33l, 84); SPEC đọc được hai nghĩa ở vùng nhạy cảm mà tự chọn (sổ hỏng); ghi PASS cho dòng chưa bù. Gặp lại ⟹ ghi GAP; vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị.
