# Review đối kháng Tool R2: phần gửi, tài khoản, worker (`28cbb93..8c4eb7a`)

**Kết luận: chưa đạt.** Có 4 Required trong mã và 1 Required về test. Lỗi nặng nhất là F1: lượt của người B vẫn bị gửi thành của người A.

- Ca tái hiện: `D:/FPT/FALL2026/.dev/tool-r9-review/r2opB/tests/test_opb.py`. Bản gốc `28cbb93` để so nằm ở `r2opB/_base`.
- Mọi lượt chạy đi qua `t.sh`. Mã trong `r2opB` đã trả về đúng `8c4eb7a` sau khi đột biến (đã so các tệp bị đột biến). Worktree sạch.
- Skill đã đọc: `doubt-driven-development`. Không chạy phản biện chéo model và không tạo subagent.

## 1. Lỗi trong mã

### F1. Required (gắn nhầm người). Ghi bù lần đọc Codex bị từ chối thì mất luôn, không báo lỗi
- **Chỗ:** `ai_collector/account_refs.py`, `flush_codex_observations`: `pending_queue.clear()` ngay đầu hàm, rồi `if not dec.allowed: … return False`. Nơi gọi `_flush_queued_codex` trong `be_uploader.py` bỏ qua giá trị trả về.
- **Ca cụ thể (như VD-95a):**
  1. `epoch` đổi lúc CLI trả B, nên lần đọc B vào hàng chờ. Cổng lấy vé mới.
  2. Đúng lúc ghi bù, `epoch` đổi thêm lần nữa. `guarded_write` trả `verification_stale`, hàng chờ đã bị xóa, và `on_write_error` không được gọi.
  3. Cổng kế tiếp lấy vé mới nhưng hàng đã rỗng. Sổ nạp không có B.
- **Kết quả chạy:** thân gửi có `responses: 2`, cả hai của A, trong khi lượt 09:30 nằm sau lần đọc A cuối lúc 09:00. Sổ chỉ có 1 khoảng.
- **Khả năng gặp:** cửa sổ hẹp, nhưng mỗi lần ghi bù chờ khóa tới 0,5 giây × 3. Khóa bận thường chính là lúc app xác minh nền, tức lúc `epoch` có thể đổi. Hàng có hai lần đọc mà lần sau bị từ chối thì cũng mất (chỉ đọc mã).
- **Vi phạm:** khoản 12, khoản 19 §13.
- **Sửa nhỏ nhất:** chỉ bỏ khỏi hàng những mục đã ghi xong. Bị từ chối vì vé cũ thì giữ phần còn lại và qua cổng lại, có giới hạn số lần. Vẫn không ghi được thì gọi `on_write_error()` để Codex của lần dựng này là chưa gắn. Thêm test cho ca này.
- **Đã chạy:** `test_t1_flush_race_epoch` đỏ.

### F2. Required (đọc khi không còn quyền). Lượt `refresh` vẫn đọc Claude sau khi Claude bị rút hoặc bỏ chọn
- **Chỗ:** `ai_collector/desktop_worker.py`, `refresh_main`. `run_agents` tính trước `_account_block`, rồi `_refresh_once` dùng lại nguyên. Diff R2 không sửa hàm này.
- **Ca cụ thể:** lượt hỏi {Codex, Claude}. Trong lúc kiểm tài khoản (gọi CLI, có thể khá lâu):
  - nhân viên bỏ chọn Claude: worker vẫn mở lịch sử Claude **và** sổ Claude, rồi mới trả `tool_not_allowed`;
  - công ty rút Claude (`epoch` đổi): như trên, rồi trả `verification_stale`.
- Không gửi gì và không ghi HTML, nhưng dữ liệu đã bị đọc.
- **Vi phạm:** khoản 10 (_mọi_ lần dựng HTML trong lượt có lời đồng ý, tính tập _ngay trước lần đọc_).
- **Sửa nhỏ nhất:** sau `_account_block`, dùng chung phép tính và kiểm của `_html_agents_and_guard`, rồi mới gọi `_refresh_once`.
- **Đã chạy:** `test_t5_…`, cả hai nhánh đỏ. Bản `28cbb93` cũng vậy, nên đây là khoản chưa làm, không phải lỗi mới.

### F3. Required (R2 tạo ra). Lượt `PARTIAL` thành lỗi `verification_stale`, mã 2, chỉ vì vé cũ
- **Chỗ:** `desktop_worker.py`, nhánh `elif upload_exit in (0, 6, 7)`: mọi `guard_err` đều ghi đè `upload_exit` khi `upload_result != 'COMPLETE'`.
- **Ca cụ thể:** lượt tự gửi, máy chủ nhận hết, một ngày bị `REJECTED`. `epoch` đổi sau POST cuối, tập công cụ không đổi.
  - Bản `28cbb93`: mã 7, `PARTIAL`.
  - Bản này: mã 2, `uploadExit: 2`, `result: "PARTIAL"` đi cùng `error: "verification_stale"`, tức kết quả tự mâu thuẫn.
- Cùng đường mã này (chỉ đọc mã):
  - lượt mã 6 (`retry_later`) cũng bị đổi thành mã 2;
  - máy vừa chuyển sang chờ xác nhận hoặc dừng thu thì ra `tool_not_allowed` mã 2, thay vì mã 5 hoặc 4, vì `live_tools` rỗng được xét trước lý do của cổng.
- **Vi phạm:** khoản 11 (vé cũ, tập không đổi thì lấy vé mới rồi tiếp); khoản 10 chỉ cho đổi kết cục khi lần ghi danh, quyền thu hoặc điều kiện tự gửi sai.
- **Sửa nhỏ nhất:** `verification_stale` mà tập không đổi thì lấy vé mới rồi dựng HTML; không lấy được thì bỏ HTML và giữ kết quả gửi.
- **Đã chạy:** `test_t3_partial_epoch` đỏ ở `8c4eb7a`, xanh ở `28cbb93`.

### F4. Required (nhẹ). Bản nguồn thiếu liên kết mà gắn lại lỗi thì mất `awaitingTools`
- **Chỗ:** `ai_collector/__main__.py`, `_finish_source`: đòi `cur_bstatus == "ok"`, dù `initial_eid` và `initial_state` đã lấy đúng từ `--state`.
- **Ca cụ thể:** `autoSend` {Codex}, được phép cả Claude, `.runtime` không có liên kết, ghi giờ mất lịch sử lỗi.
  - Có liên kết: `state_busy` kèm `awaitingTools: ["claude"]`.
  - Không có liên kết: `state_busy`, không có khóa này.
- **Vi phạm:** khoản 9 (_mọi_ kết cục; thiếu liên kết thì lấy từ `--state`).
- **Sửa nhỏ nhất:** liên kết `missing` thì xét điều kiện trên `initial_state`. Vẫn không ghi tệp trạng thái, đúng VD-92(b).
- **Đã chạy:** `test_t4_…` (has=False) đỏ.

### F5. Optional, cần Owner chọn. `PARTIAL` rồi mới thấy dấu tạm dừng thì thành `paused`, mã 2
- Mọi lô đã gửi xong, nhưng kết quả `PARTIAL` mã 7 bị thay bằng `paused` mã 2 (`days` còn). Khoản 10 và tin bổ sung số 2 chỉ nói `COMPLETE`, nên đọc được hai nghĩa mà coder không ghi GAP.
- Khuyến nghị: giữ `PARTIAL`, vì không còn lô nào để dừng.
- **Đã chạy:** `test_t3_partial_paused`. Bản cũ cũng vậy.

### F6. Optional. Hàng chờ không được ghi nếu lần dựng không tra sổ nào
- `_flush_queued_codex` chỉ chạy ở cổng `for_account=True`. Không có phiên Codex trong cửa sổ thì không ai gọi cổng này sau bước đọc trạng thái, nên lần đọc B mất.
- Hậu quả suy từ mã: lần sau CLI trả A thì khoảng của A nối liền, và lượt của B ở giữa có thể bị gắn cho A.
- **Sửa:** sau `collect()`, còn hàng chờ và còn cờ thì qua cổng một lần nữa.
- **Đã chạy:** `test_t7_…` đỏ, sổ chỉ có 1 khoảng. Phần hậu quả chỉ đọc mã.

### F7. Optional. `state_mismatch` ở bản nguồn không đi qua `_finish_source`
- `__main__.py`, `except StateMismatch`: chỉ in `stderr`, không cố ghi tệp trạng thái. Bản EXE (`desktop_cli.py`) thì có ghi. Lệch khoản 8 (_kết cục nào khác_).
- **Chỉ đọc mã**, chưa xác định đường nào tới được nhánh này.

### F8. Nit. R8 còn mã thừa
- `desktop_worker.py`: lớp `_AccountBlocked` và `except _AccountBlocked: pass` không còn ai ném.
- `reader.py`: `hasattr(book, "codex_cut_with_reason")` và nhánh `else` gọi `codex_cut` không tới được, vì sổ luôn là `AccountBook`.
- `mark_history_lost`, `codex_book`, `codex_account_book`, `accounts_by_match_key` đã hết nơi dùng. **Chỉ đọc mã.**

## 2. Test không chứng minh được điều đã nêu

**T1 là Required:** hai chỗ bảo vệ nhạy cảm nhất (hàng chờ của EXE, cổng trước sổ Claude và Antigravity) không có test nào bắt. Các dòng khác là Optional. Mỗi đột biến dưới đây đã chạy và test **vẫn xanh**.

| Nơi | Đột biến vẫn xanh | Vì sao |
| --- | --- | --- |
| **T1a.** VD-95(d), ghi PASS _shared EXE queue_ | bỏ `pending_queue` ở `guarded_accounts_check`; bỏ ở `authorized_worker_main` | test dùng `fake_exe_account_check` tự tạo và tự gọi observer, không đi qua mã EXE |
| **T1b.** VD-80, ghi _theo dõi mở sổ Codex/Claude/Antigravity_ | bỏ `check_gate()` trước sổ Claude **và** Antigravity; 22 test ở 5 mô-đun vẫn xanh | cả năm ca chỉ cho phép và chọn Codex, nên bộ theo dõi Claude và Antigravity không bao giờ chạy |
| Khoản 12, vé bị từ chối `tool_not_allowed` | chỉ giữ lần đọc khi `verification_stale` | không có test |
| Khoản 11, tập mới áp cho kiểm tài khoản | không truyền `tools` vào `before_collect` | `fail_acc_on_rebuild` nhận `tools` nhưng không kiểm |
| VD-99(d), bước đọc trạng thái | không thu hẹp `status_providers` | `collect_status` bị giả, không kiểm tham số |
| Nối dây `local-report` (R7 mục 1) | bỏ `observe` ở `collect_snapshot` | `collect_status` cùng lượt đã ghi cùng tài khoản, không phân biệt được hai đường |
| VD-81(d1), khóa SQLite thật | Claude chỉ thử một lần | thời gian chờ sẵn 0,2 giây của SQLite, hoặc khóa đã nhả (0,12 giây) trước khi mở sổ; không chứng minh có thử lại |

Thiếu so với SPEC:
- **VD-99(b)** ca _do công ty_ không có. Test chỉ có bỏ chọn tại máy, và ca kèm tắt cờ. PROGRESS ghi PASS cho cả VD. Tôi đã chạy ca này (`test_t6_…`): mã đúng, một lần dựng, mã 0. Chỉ cần thêm test.
- **VD-96(e)** kiểm 4 lượt của A nhưng không kiểm `responses == 5`, nên _chưa gắn 1_ chỉ là suy ra.

## 3. Kỳ vọng cũ bị đổi

| Test | Đổi | Căn cứ |
| --- | --- | --- |
| `test_account_consent` VD-30b | từ `_post_batch` ném `_AcceptWindowChanged` sang chạy `upload()`: dựng 2 lần, 1 POST không `accounts` | R8 yêu cầu; chặt hơn |
| `test_accounts_codex` | `codex_book` thành `codex_runtime_dir` với sổ thật | R8; kỳ vọng số không đổi |
| `test_accounts_upload` | chặn `accounts_with_day_conflicts` | R8; đúng hàm đang dùng |
| `test_be_uploader` 413 | chỉ đổi tên | R7 mục 13 |
| `test_auto_send` | thêm `_reset_pending_consent(rotate=False)` trước `_approve` | GAP-56 |
| VD-80(b) | từ 0 POST thành lô 1 đã nhận, 2 POST, 7 `days`; ca 0 POST cũ giữ ở `b2` | R7 mục 5 |
| VD-81(d) | từ giả `sqlite3.connect` sang khóa thật | R7 mục 2 |

Không thấy kỳ vọng nào bị nới để xanh trong các tệp này.

VD-33d, 33j, 33l và 84 đúng dữ kiện §8.2 và §13.2. VD-79 đã giả ở `jsonrpc_session`, và đường EXE gọi `guarded_accounts_check` thật.

## 4. Khoản đã soi mà không thấy lỗi thêm
- **Khoản 8:** tạm dừng khi gắn lại lỗi, có và không có liên kết.
- **Khoản 11:**
  - rút công cụ ngoài lượt, do công ty hoặc tại máy;
  - cờ hoặc mốc đổi cùng lúc thì dựng lại;
  - nửa sau 413 dùng vé và credential mới;
  - `autoSend.tools` hẹp khi vé còn hạn;
  - kiểm tài khoản lỗi ở lần dựng lại vẫn giữ `days` và `sentTools`.
- **Khoản 13:** bằng chứng theo từng (công cụ, ngày); mất lịch sử, sổ hỏng, qua nửa đêm và lỗi đọc đều không tính là bằng chứng; checkpoint cũ không có số thì không gửi lại.
- **Khoản 14g, 14i:** đúng.
- **Dry-run:** không POST. Có ghi sổ lần đọc như lượt thường khi có cờ.

## 5. Phạm vi
- **Đọc trọn diff và mã quanh chỗ sửa:** `be_uploader`, `account_refs`, `reader`, `validation`, `claude_usage`, `agy_account_usage`, `desktop_accounts`, `desktop_worker`, `report`, phần `scheduled-run`, `be-upload` và `local-report` của `__main__`, `authorized_worker_main`; các hàm cổng ở `collection_policy`; phần đầu `rebind_if_needed`; các đường gọi `account/read` ở `provider_status` và `desktop_codex_status`.
- **Đọc test:** `test_r2_r4`, `test_r2_r5`, `test_r1_a1_a3`, `test_r1_a4_backfill`; phần diff của `test_account_consent`, `test_accounts_codex`, `test_accounts_upload`, `test_be_uploader`; PROGRESS từ dòng 501.
- **Chạy xanh trên mã gốc:** 7 test (VD-95, VD-99bcd, 79, 80, 81, 82, nối dây).
- **Chưa đọc kỹ:** `agy_invocation.py` (chỉ xem nơi gọi), `usage_retention`, phần không đổi của `test_be_uploader`, mã app ở `desktop.py`.
- **Chưa chạy:** bản EXE đóng gói, trọn bộ test, `test_r7_forget_matrix`, và 22 + 40 vế MUT trong PROGRESS (chỉ đọc bảng, không tự xác nhận).
