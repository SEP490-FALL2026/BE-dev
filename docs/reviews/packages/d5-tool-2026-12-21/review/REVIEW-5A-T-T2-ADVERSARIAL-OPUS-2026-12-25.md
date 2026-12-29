# Phản biện đối kháng gói T2 (Tool-SEP `02791cf..52abe45`)

**Kết luận: chưa đạt.** Có 1 Critical và 7 Required. Nặng nhất: thử lại sau 409 chỉ chạy khi test gọi thẳng `upload()`. Qua worker thật (app khay và `scheduled-run`) nó luôn hỏng.

Script nằm ở `D:/FPT/FALL2026/.dev/tool-r8-review/scripts/`, chạy bằng `SRC=t2 one.sh`. "Chạy" = tôi đã tái hiện; "đọc" = chỉ đọc mã.

## Bảng lỗi

| ID | Mức | Vị trí (52abe45) | Kịch bản ⟹ kết quả sai | Trái SPEC | Bằng chứng | Hướng sửa |
|---|---|---|---|---|---|---|
| F1 | **Critical** | `desktop_worker.py:857-865`, `895-897`, `844-846`, `933-951`; `be_uploader.py:484`, `609-616` | BE trả 409, uploader gọi `collect` lần hai. `_collect_only` gọi lại `reserve_generated_report` với **cùng tên**, tên đã có trong sổ nên trả False ⟹ `_ProvenanceFailed`. Lượt dừng mã 2, không gửi lại, không HTML. Nếu lô 1 đã được nhận thì `days` cũng mất.<br>**Rào thứ hai:** `before_collect` chỉ chạy một lần nên `active_ticket` của worker giữ `epoch` cũ. Vô hiệu rào thứ nhất thì gửi được, nhưng `guarded_write` từ chối ⟹ `report: null`, mã 0; đọc `_completed` (`:279-289`) thì app khay sẽ báo `invalid_report_result`. `_post_refresh_setup_tasks` cũng nhận vé cũ. | §3.4 "`verify_now()` rồi dựng và gửi lại **một** lần"; VD-12f(a); §3.1 A (gửi xong ⟹ ghi HTML) | **Chạy.** `adv_a.py` S1: `(2, reportExit 2, uploadExit null)`, 1 POST, 1 lần thu. `adv_d.py` D1: 2 POST, `COMPLETE`, `report: null`. D2: 7 ngày đã nhận nhưng đầu ra không có `days`. | Chỉ giữ chỗ báo cáo một lần mỗi lượt; uploader trả vé mới cho worker sau dựng lại. Thêm test 409 qua `upload_main`. |
| F2 | Required | `be_uploader.py:613` | Lô 1 nhận 7 ngày, lô 2 gặp 409, GET phiên gặp 503. `UploadStop` ném **bên trong** khối `except _AcceptWindowChanged` nên nhánh `except UploadStop` cùng cấp không gắn `days` / `missing`. | §3.4 "Lượt dừng vì lỗi… vẫn liệt kê các ngày đã nhận" | **Chạy.** `adv_b.py` S2: `retry_later`, `days: []`, đã POST 7 rồi 6 ngày. | Bọc cả vòng lặp, gắn `days` / `missing` cho mọi `UploadStop`. |
| F3 | Required | `be_uploader.py:521`, `564` | Lô 1 có 3 ngày thiếu log, lô 2 gặp 409. Lần dựng lại bỏ các ngày đã gửi rồi **ghi đè** `missing_list` ⟹ `COMPLETE`, `missing: []`. | §3.4 "`missing`… luôn được hiện" | **Chạy.** S3: lô 1 có 10, 11, 12/12 `PARTIAL` 0; kết quả `missing: []`. | Gộp `missing` của các ngày đã gửi vào danh sách mới. |
| F4 | Required | `be_batch.py:105-121`; `desktop_worker.py` `prepare_refresh_config` (chỉ thêm kho khi `is_dir()`); `setup.py:48` | Phiên cho Codex và Claude, kho Claude không tồn tại. Cấu hình tự sinh không có nguồn Claude ⟹ không có mục `missing-store`, nên Claude không được gửi **và** không vào `missing`; lượt vẫn `COMPLETE`. Chỉ khi tệp cấu hình đã khai sẵn nguồn đó mới có `missing-store`. | §3.4 "kho không tồn tại ⟹ mọi ngày của công cụ đó"; VD-16c(c) "kể cả khi công cụ khác gửi được" | **Chạy.** `adv_a.py` S5: chỉ gửi `CODEX`, `missing` chỉ có CODEX. | Trong `build_days_with_missing`: khóa thuộc `keys` mà không có mục nào ⟹ đưa mọi cặp cần gửi vào `missing`. |
| F5 | Required | `validation.py:559-561` | `_note_older_file` chỉ chạy cho tệp bị bỏ qua do **ngày sửa** cũ. Phiên Codex ở `sessions/2026/12/01/` được dùng tiếp ngày 21/12 thì ngày trong tên bị bỏ. Kết quả: 09–20/12 thành `PARTIAL` 0, bị báo thiếu log, gửi lại mọi lượt. | §3.4 P14 "từ **tên hoặc** ngày sửa của tệp phiên cũ hơn cửa sổ" | **Chạy.** S6: 12 ngày báo thiếu oan. | Xét ngày trong tên cho mọi tệp, trước nhánh `continue`. |
| F6 | Required (hỏi Owner) | `be_uploader.py:529-537`; `desktop_worker.py:940` | HTML dùng ảnh chụp thu từ ngày sớm nhất còn cần gửi. Lượt 1 có 14 ngày; lượt 2 cùng ngày chỉ còn **hôm nay**. Trước T2 luôn là 7 ngày. App khay có thể mở chính tệp này vì là bản mới nhất. | §3.4 "Thu một lần từ ngày sớm nhất" và §3.1 A "từ cùng ảnh chụp" dẫn tới điều này, nhưng nhân viên mất lịch sử trên báo cáo. Coder không ghi GAP. | **Chạy.** S4: HTML lượt 1 có 09–22/12, lượt 2 chỉ có 22/12. | Owner chọn: thu đủ cửa sổ cho HTML nhưng chỉ gửi cặp cần gửi, hoặc chấp nhận. |
| F7 | Required | `desktop.py:412-417`, `927-944`; `_TrayFiles.release` | (a) *Gỡ ghi danh* không xóa `_last_upload_summary` ⟹ ngày và tên công cụ của người trước còn trong bộ nhớ khay, `_render` hiện tiếp cho người sau tới lượt có kết quả mới.<br>(b) Lượt sau gặp 503 trước lô đầu ⟹ vẫn còn "Đã gửi đủ N ngày" cạnh dòng lỗi.<br>(c) Dừng giữa lượt (có `days`, không có `result`) ⟹ `_render` không có nhánh nào hiện ngày đã nhận. | §3.3 (xóa trạng thái trong bộ nhớ khi đổi người giữ), P10; §3.4 | (a), (b): **Chạy** `adv_c.py`, tóm tắt cũ còn nguyên sau `release()` và sau lượt lỗi. Phần hiển thị và (c): đọc. | Đặt lại ở `release()` và đầu mỗi lượt gửi; thêm nhánh cho lượt dừng giữa chừng. |
| F8 | Required | `__main__.py:576-578` | `be-upload` dừng sau khi có lô được nhận chỉ in `{"error": …}`, bỏ `stop.days` / `stop.missing`. | §3.4 "kết quả vẫn liệt kê các ngày đã nhận" | **Chạy.** S10b (giả `upload` ném lỗi có `days`): stderr chỉ có `{"error": "retry_later"}`. | In thêm `days` và `missing`. |
| F9 | Optional | `be_uploader.py:324-330`, `598` | Lỗi `OSError` khi ghi checkpoint **sau** khi BE đã nhận thoát khỏi `upload()` ⟹ worker mã 2, mất `days`. `_write_atomic` có thử lại nên hiếm. Ngược lại `StateBusy` bị nuốt: POST vẫn chạy dù `counted` chưa ghi, trái "`counted`… **trước** POST đầu tiên". | §3.4 Checkpoint | OSError: **chạy** S9 (giả lỗi ghi). StateBusy: đọc. | OSError ⟹ `UploadStop` kèm `days`; `counted` không ghi được ⟹ dừng trước POST. |
| F10 | Optional | `be_uploader.py:276` | `outcome` là list / dict ⟹ `TypeError`, không phải `bad_receipt`. | "lạ ⟹ `bad_receipt`" | **Chạy.** S8. | Kiểm `isinstance(outcome, str)`. |
| F11 | Optional | `be_uploader.py:597` | Lô 2 gặp 503 nhưng checkpoint vẫn ghi `lastResult: COMPLETE`. | `lastResult` là kết quả lượt | **Chạy.** S10. | Ghi kết quả khi lượt kết thúc. |
| F12 | Optional (hỏi Owner) | `be_batch.py:156` | Ngày 0 response bị hiện "Ngày thiếu log nguồn" dù không mất log: ngày ghi danh giữa ngày; và theo mã, mọi ngày 0 của nguồn có `day_coverage` luôn `partial` (Claude có workflow, Antigravity có khoảng hụt). Gửi lại tới hết 14 ngày. | Đúng chữ P14(1), nhưng câu hiển thị sai sự thật | Ngày ghi danh: **chạy** (S0, 18/12). Phần còn lại: đọc. | Đổi câu hiển thị hoặc loại ngày biên. |
| F13 | Nit | `desktop.py` `_render` | Màn hình hiện mã nội bộ `CLAUDE_CODE` / `CODEX`. | — | Đọc | Dùng tên hiển thị. |

## Khớp với BE thật (`origin/dev`, chỉ đọc)

Không thấy lệch ở:
- Tên trường và biên nhận `{date, outcome, reasonCode|null}`.
- Tối đa 14 ngày mỗi request (Tool gửi 7).
- Mã 409 và mốc so `acknowledged_from > acceptFromAt`. `acceptFromAt` có mili giây và Tool gửi nguyên chuỗi.
- Luật `COVERED` trọn ngày, và lượt chạy đúng 00:00.

`VALUE_OUT_OF_RANGE` chưa có ở BE, đúng kế hoạch Đợt 6. Hiện số vượt trần sẽ bị schema BE từ chối cả lô.

## Test yếu

1. **Truyền kết quả (T2d) không có test mới.** Tìm trong `tests/` không thấy test nào kiểm `result` / `days` / `missing` / mã 7 đi qua worker, `_finish_run`, `_render`, broker, `_persisted_terminal` hay `scheduled-upload-status.json`. PLAN yêu cầu sửa `test_report` và `test_desktop_requests`; cả hai không đổi.
2. **VD-14** đòi mã 7 "tới tận trạng thái app khay". Test chỉ giả `upload` trả sẵn `PARTIAL` rồi kiểm `cli.main` trả 7.
3. **VD-12f** chỉ gọi thẳng `upload()`, một ngày, một lô. Vì vậy lọt F1, F2, F3.
4. **VD-3(T2)** ghi `upload_main` nhưng test gọi `upload()`; không kiểm "không HTML mới" và "lượt sau `DENY`, không thu".
5. **VD-16c(c)** tự đưa `missing: True` vào cấu hình, không qua `prepare_refresh_config`; không có ca "công cụ khác vẫn gửi được". Lọt F4.
6. **VD-16c(a)** không kiểm số gửi sau khi phục hồi log, chỉ kiểm `missing == []`; không kiểm phần hiện trên màn hình.
7. **VD-12(b)** tự ghi lại checkpoint thay vì dùng checkpoint do lượt đầu để lại.
8. **VD-14c** không kiểm mã 7 và lý do trên màn hình. **VD-12g** không kiểm số gửi đi là 1 / 100.
9. **`StatefulUsageBe`** không kiểm `INVALID_COVERAGE`, `OUTSIDE_WINDOW` hay giới hạn ngày như BE thật.
10. **`test_sending_the_same_window_again`** bị nới thành `assertGreaterEqual(UNCHANGED, 1)` dù chú thích ghi đúng 2 ngày. Các kỳ vọng cũ khác tôi đọc đều đổi có lý do theo SPEC.
11. **Bảng "17/17 CAUGHT" không phải bộ MUT của SPEC:**
    - `MUT-9` của SPEC là bỏ chia lô 7 ngày; coder thử "chỉ gửi hôm qua".
    - `MUT-10` là ghi `done` trước biên nhận; coder thử bỏ kiểm biên nhận.
    - `MUT-10g` là gộp biên nhận hai nửa 413; coder thử không lưu checkpoint nửa đầu.
    - `MUT-10h` là đánh dấu xong cặp trong `missing`; coder thử bỏ `source_evidence`.
    - `MUT-10c` không có trong bảng. `MUT-10i` thiếu biến thể "gửi mốc mới với số cũ" và "định dạng lại mốc tới giây".
    - Cần chạy lại đúng bộ của SPEC.

## Chưa kiểm

- Không chạy toàn bộ test, không chạy đột biến, không gọi BE thật, không chạy bản EXE hay cửa sổ khay thật. `adv_c.py` dùng đối tượng giả cho app khay.
- Chưa thử nhiều tiến trình tranh khóa, đổi múi giờ phiên, kho rất lớn chạm `max_files`, hay lượt thu quá 15 phút.
- Chưa soi `report_html.py` và T3.

## An toàn

- Worktree `tool-5a` sạch sau khi chạy. Tôi chỉ thêm `adv_a.py`, `adv_b.py`, `adv_c.py`, `adv_d.py`, `adv_common.py` vào thư mục script.
- **Cần bạn để ý:** hash `C:/Users/Asus/.claude/settings.json` là `713819d0`, khác mốc `cec26c87` trong `env.sh`; tệp được sửa lúc 12:50:41 hôm nay, gần thời gian tôi chạy. Kiểm khóa cho thấy không có `OTEL_*` và không có `ai_collector`. Script của tôi chạy trong hồ sơ giả nên tôi không nghĩ do chúng, nhưng tôi không có hash ngay trước khi chạy để chứng minh.
