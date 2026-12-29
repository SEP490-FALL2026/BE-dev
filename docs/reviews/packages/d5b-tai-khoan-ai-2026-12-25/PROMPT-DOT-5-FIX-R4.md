# PROMPT — Đợt 5, lượt sửa R4 sau review R3 ngày 27/12/2026 — coder: Neon

**Bối cảnh:** 14 lỗi của lượt trước đã đóng ở worker và ở đúng ca đã nêu. Còn ba lỗi phải sửa, vài ca biên, và một số test. Lượt này nhỏ: **không đổi gì ngoài danh sách dưới**. Máy chủ không sửa. Bảng lỗi: [review/REVIEW-DOT-5-R3-2026-12-27.md](review/REVIEW-DOT-5-R3-2026-12-27.md).

**Thứ tự ưu tiên:** `SPEC-DOT-5.md` **1.22 §16** > §15 > §14 > các mục khác của SPEC > prompt này > `PLAN-DOT-5.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-DOT-5.md` ghi bản **1.22**, có §16, và prompt này đều có trên `origin/dev` của repo BE sau `git fetch`. Đọc bằng `git show origin/dev:…`, ghi SHA đã đọc vào PROGRESS.
- Tool: `feat/5b-t-account-usage` từ `056298de600edbe76264b7dc625192765d55759f`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, sạch.
- Máy không có lịch `AICollector-Daily-1700-UTC7` và khóa khởi động `AICollector`.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `systematic-debugging`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. W1 → W5: test đỏ **trước**, dán dòng đỏ thật vào PROGRESS cho từng task.

| Task | Việc | Khoản §16 | VD | MUT |
| --- | --- | --- | --- | --- |
| W0 | **Làm trước mọi việc khác.** `tests/_profile_guard.py`: chặn test mở CLI thật của máy (`codex`, `claude`, `agy`): `subprocess.run`, `Popen`, đường ConPTY ở `desktop_terminal.py` (gọi thẳng `CreateProcessW`), và worker con của khung test. CLI giả chỉ được nằm trong thư mục tạm của test. Không chặn driver, fixture và Python của repo. Test nào đỏ vì bị chặn thì giả thêm đúng chỗ gọi, không nới bộ chặn | — | — | — |
| W1 | `desktop_worker.py` (`_completed`, `tick`, bước HTML của `upload_main`), `desktop.py` (`_finish_run`, `_format_upload_summary`, dòng trạng thái), `__main__.py` (`scheduled-run`), `desktop_cli.py`; điểm chèn lỗi HTML ở `tests/real_pipe_worker_driver.py` | 1, 2 | 130, 131, 132 | 64, 65 vế 1 |
| W2 | `desktop.py` (`_approve`) | 3 | 133 | 65 vế 2, 3 |
| W3 | `desktop_schedule.py`, `desktop.py` | 4, 8a, 8c | 134, 138(a), 138(c) | 66 |
| W4 | `desktop.py` (`close`, `_drain_requests`) | 5 | 135 | 67 |
| W5 | `desktop_worker.py`, `be_uploader.py`, `__main__.py`, `account_refs.py`. Làm **sau** W1 vì cùng chạm bước HTML: W1 giữ phần kết quả và lỗi, W5 giữ phần cổng, tập đọc và sổ | 6, 7, 8b | 136, 137, 138(b) | 68 |
| W6 | Sửa test, danh sách dưới. Test sửa xong mà đỏ ⟹ sửa mã và ghi GAP | — | — | — |
| Z | Kiểm cuối | — | — | — |

**W0, vì sao:** VD-107, 108, 109 không giả `codex_account_snapshots`, nên bước HTML mở `codex.EXE` thật trên `PATH` 9 lần, trên hồ sơ giả. Kết quả test phụ thuộc máy, và luật an toàn không cho gọi CLI thật.

**W6, sửa test.** Mỗi dòng là một chỗ reviewer phá mã mà test vẫn xanh:

1. **VD-81(d) ca một:** bỏ hẳn phần thử lại vẫn xanh. Khóa 0,32 giây nhả ngay trong lần thử đầu (đo được một lần thử chờ khoảng 0,67 giây). Chỉ nhả khóa **sau khi** thấy lần thử đầu đã ném lỗi, không dựa vào số giây.
2. **VD-104:** ca _Không_ kèm dấu làm ở W3 (VD-134(d)). Ở đây thêm phép kiểm `schedule_root` được ghi khi thấy lịch còn sót, và `schedule_enrollment` bị bỏ khi hết lịch.
3. **VD-106:** thêm hai ca cho `setup.ps1`: script thoát mã 4; và `$LASTEXITCODE` đang khác 0 từ lệnh trước mà script chạy tốt.
4. **VD-110:** thêm ca **riêng** có một ngày ở cả hai lần thử với `outcome` khác nhau, lấy lần sau (MUT-67 vế 3). Không sửa ca 7 + 3 ngày đang có.
5. **Khoản 1 §15:** ghi `autoSend` lỗi vì ổ đầy ⟹ lượt vẫn chạy, có câu _Chưa bật được tự gửi hằng ngày_.
6. **VD-107(c):** hàng có **cả** A và B cùng lúc rồi mới ghi. Thêm ca bị từ chối `tool_not_allowed` lúc ghi bù; ca hết ba lần rồi có lần đọc mới ở cùng lần dựng; ca lỗi ghi ở lần dựng trước không dính sang lần dựng lại.
7. **VD-108:** thêm bốn ca: tập rộng ra sau khi lấy vé mới; tạm dừng; dừng thu; máy chủ lỗi. Cả bốn kiểm số lần mở kho.
8. **VD-99(d):** đi qua `authorized_worker_main`, kiểm tập tới `guarded_accounts_check`.
9. **VD-109(d):** kiểm đúng mã lỗi, và ngày `REJECTED` của lô đầu còn trong `days`.

## Chỗ dễ sai nhất

1. **Khoản 1:** sửa cả hai đầu. Ở app: `RefreshController._completed` đòi `report` là tệp hợp lệ, `tick` xử mã 6 và 7 riêng, `_finish_run` lấy `last_error` làm `error` và chỉ nhận mã gửi khi `reportExit` là 0 hoặc rỗng. Ở worker: bước HTML đang nuốt lỗi thành `reportExit` 0, và dòng `return` cuối ưu tiên `report_exit`, nên đổi sang 2 mà không sửa dòng đó thì mã thoát thành 2. `local-report` và `_refresh_once` trả cùng mã 2 cho hai việc khác nhau: cổng từ chối ở lần ghi cuối (phải thành `reportExit` 0) và dựng hay ghi HTML hỏng (`reportExit` 2). Truyền riêng lý do ra tới `upload_main`, đừng đoán từ mã. Test gọi thẳng `upload_main` thì **không** thấy lỗi này. VD-130 và VD-131(a) → (c) phải qua `RealPipeAppHarness`.
2. **Khoản 1:** đừng nới `_completed` cho mọi `report` rỗng. Lượt `refresh` và lượt hỏng trước khi gửi mà không có báo cáo vẫn là lỗi như hiện nay.
3. **Khoản 3:** `_ready()` có tác dụng phụ (`_sync_effective_agents` đổi `consent_id`, bỏ tick). Gọi một lần, giữ kết quả vào biến, dùng lại cho cả `can_approve` và `approve`.
4. **Khoản 6:** chỉ bỏ đòi hỏi tập **bằng nhau** ở nhánh cổng cho qua; mọi phép kiểm khác giữ ở cả hai nhánh. Truyền `agents` hẹp vào hàm ghi là chưa đủ: ảnh chụp đã thu vẫn mang số liệu Claude vào HTML, phải lọc.
5. **Khoản 7:** vé lấy lại có thể thuộc lần ghi danh **khác**; không so thì ghi tài khoản của người này vào sổ của người kia. Cờ Codex lỗi nằm ở `run_transient_tools` trong `be_uploader.upload()`, worker không thấy, nên phải truyền ra.
6. **Đừng sửa thêm.** Thấy chỗ khác muốn sửa ⟹ ghi GAP, không sửa trong lượt này.

## An toàn

Giữ nguyên mục _An toàn_ và chỗ dễ sai số 5 của [PROMPT-DOT-5-FIX-R1.md](PROMPT-DOT-5-FIX-R1.md), và đoạn về PowerShell giả ở [PROMPT-DOT-5-FIX-R3.md](PROMPT-DOT-5-FIX-R3.md). Tool không push. Không mở PR, không merge, không gọi máy chủ hay tài khoản thật.

## Kiểm và báo xong

1. **Toàn bộ** unittest trên SHA cuối, `compileall`, `demo`, đóng gói EXE, đủ test bản EXE trên desktop ẩn riêng. Sửa thêm gì ⟹ chạy lại. Chạy mỗi tệp test một tiến trình, bốn đến năm tiến trình song song, thì hết khoảng 16 phút và không gặp lỗi do chạy gộp (`test_VD_16c` ở R3).
2. MUT-64 → MUT-68, từng vế một. Chạy lại MUT-58 → MUT-63.
3. PROGRESS: mục _R4_ có SHA 40 ký tự, bảng VD với mức **thật**, GAP từ `GAP-63`. Sửa hai chỗ sai của mục R3: số test đạt là 1953 (1977 trừ 22 bỏ qua trừ 2 hỏng), không phải 1975; GAP-60 đổi `write_setup_config`, không phải `discover_codex_cli`.
4. Xong thì dừng, báo Owner. **Chưa sang Đợt 6.**

## Luật cứng

Áp nguyên mục _Luật cứng_ của [PROMPT-DOT-5.md](PROMPT-DOT-5.md), thay _SPEC-DOT-5 1.5_ bằng **1.22**; tên test bắt đầu `test_5B_VD_…`. Mức ghi trong bảng VD phải là mức thật: test không đi qua app thì không ghi C*.
