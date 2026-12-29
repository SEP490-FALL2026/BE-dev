# PROMPT — Đợt 5, lượt sửa R5 sau review R4 ngày 28/12/2026 — coder: subagent Sonnet 5.6 (`D28-4`)

**Bối cảnh:** các lỗi của R3 đã đóng ở ca đã nêu. Còn vài ca biên và nhiều chỗ mã đúng mà không test nào giữ. Lượt này nhỏ: **không đổi gì ngoài danh sách dưới**. Bảng lỗi: [review/REVIEW-DOT-5-R4-2026-12-28.md](review/REVIEW-DOT-5-R4-2026-12-28.md).

**Thứ tự ưu tiên:** `SPEC-DOT-5.md` **1.24 §17** > §16 > §15 > các mục khác > prompt này > skill.

## Nơi làm

- Tool: worktree `D:/FPT/FALL2026/worktrees/tool-5a-r5`, nhánh `fix/5b-t-r5`, từ `aab2b665fae5af05842c2e1dfcbf537df433d808`. Chỉ sửa trong worktree này.
- Không commit, không push, không `git stash`, không đụng `worktrees/tool-5a`. Điều phối xem diff rồi mới commit khi Owner cho.

## Skill (đọc trước khi làm)

`test-driven-development`, `systematic-debugging`, `security-and-hardening`, `verification-before-completion`.

## Việc

Làm lần lượt. Mỗi task: test **trước**. Lỗi mã (X1 → X4) thì phải thấy test đỏ vì đúng lý do rồi mới sửa, dán dòng đỏ vào báo cáo. Chỗ mã đã đúng thì chứng minh test bằng đột biến.

| Task | Việc | Khoản §17 | VD | MUT |
| --- | --- | --- | --- | --- |
| X1 | `account_refs.py`, `__main__.py`, `desktop_worker.py`: thay cờ `allow_local_retry` bằng **một** tham số hàm trả lời _lượt còn được ghi Codex không_; không truyền ⟹ không ghi lại. Chỉ `upload_main` truyền. Trả `account_refs.py` về LF | 1, 8 | 139 | 69 |
| X2 | `desktop_worker.py`: tách `state_busy`, `state_write_failed` khỏi nhóm từ chối ở cả ba chỗ của bước HTML (`_decide_html_render`, nhánh `_refresh_once`, nhánh `_write_collected_report` gồm lần `guarded_write` trước nó). Bỏ dòng nhật ký trùng phía app. Bộ lọc `executables`, dòng thừa | 2, 8 | 140, 145 | 70, 72 vế cuối |
| X3 | `desktop.py`: `_TrayFiles.release`, `close`, `_finalize_upload_result`, `_drain_requests` | 3, 4 | 141, 142 | 71, 72 vế đầu |
| X4 | `desktop.py`: dòng lịch khi `CLOSED`, câu nhắc IT, `_format_upload_summary` | 5, 6 | 143, 144 | 72 |
| X5 | Test: VD-108(e) bắt đầu với máy chủ **chỉ** cho Codex, lời đồng ý {Codex, Claude}, rồi trong bước kiểm máy chủ mở thêm Claude và đổi `epoch`, **không** đụng `save_agents`. VD-107: thêm ca qua `upload_main`, A ghi lỗi ba lần rồi có lần đọc B ở cùng lần dựng ⟹ số lần ghi vẫn 3, B không vào sổ. VD-134(b): dựng máy ở `CLOSED`, còn liên kết. VD-132: mỗi ca kiểm đúng tên lỗi của nó | — | — | 73 |
| X6 | `tests/_profile_guard.py`: chặn thêm chuỗi `cmd /c …`, `cmd /c call …`, `powershell -Command` có đường dẫn CLI, tham số `executable`, `node` chạy tệp trong thư mục `@anthropic-ai` hay `@openai`. Mỗi lần chặn ghi vào một danh sách; còn mục **không được test đó chờ đợi** khi module test kết thúc ⟹ tiến trình thoát mã khác 0, kể cả khi lỗi xảy ra ở luồng phụ. Không chặn driver, fixture, Python của repo | — | — | — |
| X8 | **Thêm khi review R5.** `collection_policy.py`, `be_credential.py`: một hàm đọc dùng chung, thử lại khi `PermissionError`. Không đổi gì khác ở hai tệp này | 9 | 146 | 74 |
| X9 | **Thêm khi review R5.** Hai test còn thiếu: (a) như VD-141(d) nhưng lần thử đầu có một ngày `REJECTED`, lần chạy lại nhận hết ⟹ mã 7, `PARTIAL`, đủ ngày của cả hai lần; (b) màn đang có câu báo cáo hỏng, gỡ ghi danh ⟹ câu đó mất | 3, 4 | 141, 142 | — |
| X11 | **Thêm khi review toàn bộ.** `_apply_forget_halted` chốt các ô đang chờ như `release` | 3 | 141(f) | 71 |
| X10 | **Thêm khi review R5.** Các hàm đọc còn lại cùng kiểu dùng chung hàm của X8 | 9 | 146 | 74 |
| X7 | `be-integration/PROGRESS-DOT-5-TOOL.md`: mục _R5_ (bảng VD với mức thật, GAP từ `GAP-66`); sửa mục R4: lớp test đúng là `R3aProfileGuardTests`, và lời của GAP-64 (đường ghi lại khi đó mở cho **mọi** lệnh `local-report`) | — | — | — |

## Chỗ dễ sai nhất

1. **`close()`:** `_finish_run` có nhánh gắn lại, chạy lại và hỏi lại. Lúc thoát app **không** được đi vào nhánh nào trong đó. `controller.tick()` có thể mở lượt kế nếu `pending`: chặn trước. Worker còn chạy thì dừng như hiện nay.
2. **`release()`** dùng chung cho gỡ ghi danh, ghi danh và gắn lại; chỉ gắn lại mới dùng `retry_later`. Chốt từng ô với `days` của chính nó, ô không phải lượt gửi không được dính `days`.
3. **Khoản 4:** so lần ghi danh của lượt với lần hiện tại trong **một** chỗ là `_finalize_upload_result`, đừng thêm cờ ở từng nơi gọi. Lượt không có lần ghi danh thì giữ như nay.
4. **Khoản 2:** `retry_later` (không hỏi được máy chủ) vẫn là cổng từ chối, `reportExit` 0.
5. Test gọi thẳng `upload_main` không thay được test qua app: VD ghi C* phải đi qua `RealPipeAppHarness`.
6. **Đừng sửa thêm.** Thấy chỗ khác muốn sửa ⟹ ghi GAP.

## Chạy test

- **Chỉ** chạy Python của Tool qua: `bash D:/FPT/FALL2026/.dev/docs/review-d5-r4-2026-12-28/chay_r5.sh <hồ-sơ-ngắn> <giây> <module…> [-k mẫu]`. Lệnh này đặt hồ sơ giả và desktop ẩn. Không chạy Python của Tool cách nào khác, không mở cửa sổ, không gọi CLI AI thật, máy chủ thật hay Task Scheduler thật.
- Tối đa hai tiến trình test cùng lúc. Chỉ dừng tiến trình do mình mở, theo PID.
- Đột biến: sửa tạm trong worktree, chạy test đích, rồi trả lại và kiểm bằng `git diff`. Đủ mọi vế MUT-69 → MUT-73.
- **Không** chạy trọn bộ, không đóng gói EXE: điều phối làm. Chạy hết các module có chạm: `test_r4_w1_upload_result`, `test_r4_w2_approve`, `test_r4_w3_schedule`, `test_r4_w4_merge_days`, `test_r4_w5_html_codex`, `test_r3_s1_consent`, `test_r3_s2_retry_banners`, `test_r3_s3_schedule`, `test_r3_s4_codex_queue`, `test_r3_s5_worker`, `test_r3_s6_merge_awaiting`, `test_r2_r4`, `test_r2_r5`, `test_r2_r6`, `test_desktop_integration`, `test_desktop_requests`, `test_r3a_profile_guard`, module test mới, và module nào có chuỗi hay hàm vừa đổi.
- Đỏ sẵn vì khung, không phải do mã: `test_startup_removed_outside_app_is_not_recreated_on_next_launch`, hai test ở `test_runtime_owner`.

## Luật cứng

Áp nguyên mục _Luật cứng_ của [PROMPT-DOT-5.md](PROMPT-DOT-5.md), thay _SPEC-DOT-5 1.5_ bằng **1.24**; tên test bắt đầu `test_5B_VD_…`. Test cũ chỉ đổi kỳ vọng khi §17 đổi đúng hành vi đó, ghi lý do vào báo cáo.

## Báo xong

Trả về: việc từng task kèm tệp:dòng; dòng đỏ trước khi sửa; bảng đột biến (vế, test đỏ, câu lỗi thật); kết quả từng module; mọi kỳ vọng test cũ đã đổi và vì sao; GAP; phần chưa làm. Không viết _đạt_ cho thứ chưa chạy.
