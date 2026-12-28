# Phản biện đối kháng R9 (`52abe45..98e45fe`), Tool-SEP, 25/12/2026

**Kết luận:** 7 lỗi Required, 5 Nit, 1 điểm cần Owner chốt, 6 test yếu. Không có lỗi Critical: request gửi BE trong các ca đã thử không chứa số thu theo mốc cũ. Phần rò theo mốc hoặc quyền cũ nằm ở **báo cáo HTML tại máy**.

**Cách chạy lại** (script ở `D:/FPT/FALL2026/.dev/tool-r9-review/opus/`):
```
cd D:/FPT/FALL2026/.dev/tool-r9-review; source scripts/env1.sh opus r9; cd opus; $PY a.py   # hoặc b.py, c.py, d.py
```
Các script này gọi `desktop_worker.upload_main` thật với BE giả. Riêng C1 trong `c.py` chạy `_scheduled_run` với `ControlBroker` thật.

---

## A. Lỗi Required

### F1. Nhân viên không dùng công cụ trong cả cửa sổ thì mọi ngày bị báo thiếu và gửi lại mỗi lượt
- **Chỗ:** `ai_collector/be_batch.py`, `_source_day`, dòng `level = "COVERED" if section.get("status") == "ready" …`. Nguồn gốc ở `canary.py:70-72`: 0 sự kiện ⟹ `no_events_in_window` ⟹ `inconclusive`.
- **Tình huống:**
  - Dùng Codex lần cuối 01/12, nghỉ hai tuần, kho còn nguyên. Màn báo _Chưa đủ dữ liệu_ cho cả 13 ngày trước hôm nay, và hôm sau lại gửi đủ 14 ngày.
  - Vừa xác nhận lại (mốc mới) mà chưa dùng lại công cụ cũng bị.
- **Chạy `a.py`:**

| Ca | Kết quả |
| --- | --- |
| A1: phiên cuối 01/12, mốc 05/12 | 14 ngày `PARTIAL` 0; `missing` 05→17/12; hôm sau gửi lại 14 ngày |
| A2: như A1, thêm **một** phiên hôm nay | 06→17/12 thành `COVERED` 0; `missing` chỉ còn 05/12 |
| A3: dùng đều tới 15/12, mốc mới 16/12 | 16 và 17/12 `PARTIAL`, nằm trong `missing` |

  05/12 ở A2 vẫn `PARTIAL` có vẻ vì mốc rơi giữa ngày theo múi giờ của phiên (suy luận, tôi không in múi giờ). Đó không phải lỗi F1.
- **Trái hợp đồng:** §10.10 MUT-88, _"kho chỉ có **một** tệp sửa trước cửa sổ, tên không có ngày ⟹ các ngày sau `COVERED` 0"_; và khoản 6.
- **Coder đã thấy lỗi này.** GAP-38 ghi đúng hiện tượng, rồi _"đặt thêm một tệp … ở ngày 2026-12-21"_ để test xanh. Tức là đổi dữ liệu test khác chữ SPEC thay vì sửa mã hoặc dừng hỏi.
- **Sửa nhỏ nhất:** coi là đọc trọn khi `status == "ready"` **hoặc** `reasons == ["no_events_in_window"]` (đúng một lý do). Kho rỗng vẫn `PARTIAL` vì `earliest` là `None` (đọc mã, chưa chạy riêng ca này).
- **Đã thử ở `opus/fix`:** A1 còn thiếu đúng 05/12, hôm sau gửi 2 ngày; A3 còn thiếu 16/12. Thêm test đúng chữ MUT-88, chỉ một tệp.

### F2. Mốc đổi giữa lượt, sau khi lô 1 đã được nhận: báo cáo HTML vẫn dựng từ dữ liệu trước mốc mới
- **Chỗ:** `be_uploader.py`, nhánh `if window is None: if all_day_results: break`; `desktop_worker.py`, `_use_ticket` và `elif upload_exit in (0, 6, 7)`.
- **Tình huống:** 7 ngày đầu đã nhận, nhân viên xác nhận lại lúc 12:00, lượt bắt đầu 10:00, lô 2 nhận 409. Worker cầm **vé mới** nhưng còn **ảnh chụp cũ**, nên cổng trước khi ghi HTML cho qua.
- **Chạy `b.py`:**
  - B1: `COMPLETE`, mã 0, HTML **có** số của 05/12 và 17/12 (cả hai trước mốc mới).
  - B1b (không lô nào được nhận trước 409): HTML không có hai số đó.
- **Trái hợp đồng:** §3.4 _"409 … bỏ ảnh chụp của lượt"_; §3.1 _"mọi đường đọc dữ liệu thật dùng `since = max(…, acceptFromAt)`"_.
- **Sửa (đã thử, B1 và F3 đều sạch):** `_use_ticket` thấy đã có `collected_snapshot` thì xóa nó và đặt cờ `stale`. Nếu `stale`, không có ảnh chụp mới và `upload_exit` là 0 hoặc 7 thì đi nhánh `_refresh_once` như `empty_window`. 31 test của bốn module phần gửi vẫn xanh trên bản sửa F1 + F2.

### F3. Công cụ bị rút quyền giữa lượt vẫn vào báo cáo HTML
- **Chỗ:** `be_uploader.py`, `if not needed_pairs: break`; tập rỗng qua được `keys.issubset(initial_keys)`.
- **Tình huống:** người dùng chỉ chọn Codex. Giữa lượt, công ty rút Codex, chỉ còn cho phép Claude. 409 ⟹ `keys` rỗng ⟹ thoát vòng, không thu lại, vẫn ghi HTML từ ảnh chụp Codex.
- **Chạy `b.py` B2:** 409 ở lô 1 ⟹ `NOTHING_TO_SEND`, mã 0; 409 ở lô 2 ⟹ `COMPLETE`, mã 0. Cả hai chỉ thu 1 lần và HTML **có** số Codex.
- **Trái hợp đồng:** §3.1 _"chỉ giữ nguồn thuộc công cụ được phép ∩ công cụ người dùng chọn"_; §3.4 _"bỏ ảnh chụp của lượt"_.
- **Sửa:** cùng bản sửa F2.

### F4. Lỗi không phải `UploadStop` sau khi đã có lô được nhận: mất `days` và mất cả lý do
- **Chỗ:** `be_uploader.py`, `except UploadStop as stop` (chỉ bắt một kiểu); `_apply_be_error` chỉ bắt `StateBusy`, không bắt `StateWriteFailed`; `desktop_worker.py`, `except (TimeoutError, OSError, ValueError)`.
- **Chạy `d.py`:**

| Ca | Kết quả |
| --- | --- |
| D1 đối chứng: lô 2 nhận 403 `COLLECTION_STOPPED` | mã 4, `days` 7 |
| D1: cùng ca, `collection-state.json` không ghi được | mã 2, `uploadExit` null, `error` null, `days` **0** |
| D2: 409 rồi thu lại gặp `ReportError` (tệp cấu hình tạm mất giữa lượt) | mã 2, `uploadExit` null, `error` null, `days` **0** |

- **Trái hợp đồng:** §10.10 khoản 2, _"Lượt dừng ở **bất kỳ** bước nào sau khi có lô được nhận … đều trả `days` và `missing`"_.
- **Sửa:** `_apply_be_error` bắt thêm `StateWriteFailed` ⟹ `UploadStop(2, "state_write_failed")`. Trong khối `try` của `upload()`, đổi `OSError`/`ValueError` thành `UploadStop` mã 2 với lý do ngắn, giữ nguyên các lỗi riêng của worker (`_ProvenanceFailed`).

### F5. Câu tóm tắt trên màn bị cắt: người dùng không đọc được ngày thiếu, và khó đọc được lý do từ chối
- **Chỗ:** `desktop_panel.py:458`, ô `status` cao 22 px, rộng 880 px, không có dấu ba chấm hay tooltip; `desktop.py` `_render` nối mọi thứ vào đó.
- **Đo bằng GDI, đúng phông Segoe UI 15 đậm (`w.py`), không mở cửa sổ thật:**

| Nội dung | Rộng |
| --- | --- |
| `COMPLETE`, thiếu **một** ngày (hai công cụ) | 1030 px |
| `COMPLETE`, thiếu 13 ngày (hai công cụ) | 3646 px |
| Hai ngày bị từ chối kèm lý do | 1676 px |
| Dừng giữa chừng với `retry_later`, đã nhận 7 ngày | 1297 px |

  Phần tới _"…Chưa đủ dữ liệu để xác nhận"_ đã 741 px, nên danh sách ngày gần như không hiện.
- **Trái hợp đồng:** §3.4 _"`missing` … luôn được hiện"_, _"liệt kê ngày bị từ chối kèm lý do"_; §10.10 khoản 8. Test xanh vì `_FakePanel` đọc chuỗi, không đọc màn.
- **Sửa:** cho tóm tắt một ô riêng nhiều dòng, gộp ngày liền nhau (_05–17/12_). Cần ảnh cửa sổ thật trước khi đóng VD-112b.

### F6. Tệp sửa trong 5 phút trước nửa đêm đầu cửa sổ không được tính làm bằng chứng
- **Chỗ:** `validation.py`, `if stat.st_mtime < since - 300`. Tệp có giờ sửa trong `[since − 300, since)` rơi vào `_note_file(path)`, không truyền `mtime`.
- **Tình huống:** Claude dùng lần cuối 23:58, cửa sổ bắt đầu 00:00, dùng lại 18/12.
- **Chạy `a.py`:** A4 (sửa 23:58) ⟹ 13 ngày trong `missing`; A5 (sửa 23:50) ⟹ chỉ 05/12. Codex có ngày trong tên tệp nên thường không dính.
- **Trái hợp đồng:** §10.10 khoản 6, _"Ngày sửa tệp vẫn chỉ xét cho tệp cũ hơn cửa sổ"_; tệp này cũ hơn cửa sổ.
- **Sửa:** `_note_file(path, stat.st_mtime if stat.st_mtime < since else None)`. Chưa thử.

### F7. VD-111 không kiểm đúng điều SPEC đòi, và mã mới ở `desktop_cli.py` không chạy trên đường thật
- **Chỗ:** `desktop_cli.py:59-63`.
- **Vì sao:** `request_main` luôn gắn `request` vào kết quả có `days`, nên `_scheduled_run` đi nhánh `ui_owns_status` và không tự ghi. Câu trả lời duy nhất có `reportExit` mà không có `request` là câu lỗi, không có `days`.
- **Chạy `c.py` C1:** `reply co request: True`, `desktop_cli tu ghi: []`. Tệp trạng thái do **broker** ghi và có đủ `result`, `days`, `missing`.
- **Nghĩa là:** hành vi thật đang đúng, nhưng dòng thêm chỉ có test gọi tới, qua `fake_request_main` in một câu mà bản thật không bao giờ in. VD-111(c) không đọc `scheduled-upload-status.json`.
- **Đột biến lọt:** broker bỏ `days` và `missing` khi ghi `scheduled-upload-status.json` (`mut.py m3`) ⟹ xanh ở 7 module đã chạy (bốn module của `mut.py`, thêm `test_schedule`, `test_upload_receipt`, `test_be_uploader`).
- **Trái hợp đồng:** §10.10 khoản 11 và VD-111 _"ở cả ba"_.
- **Sửa:** viết VD-111(a)/(c) qua `ControlBroker` thật như `c.py`, rồi đọc `scheduled-upload-status.json`. Giữ hay bỏ dòng 59-63 đều được, nhưng PROGRESS đừng ghi là đường EXE.

---

## B. Cần Owner hoặc điều phối chốt

**Q1. Đang dùng Codex đúng lúc Tool thu thì mọi ngày quá khứ thành `PARTIAL`.**
- **Chạy `c.py` C2** (tệp phiên hôm nay được ghi thêm trong lúc quét): cả 14 ngày `PARTIAL`, `missing` 06→16/12. Lượt sau, lúc yên, các ngày 0 tự sửa thành `COVERED`.
- **Phần không tự sửa:** 05/12 và 17/12 có số dương nên đã vào `done` với `PARTIAL`, không gửi lại, nên máy chủ giữ `PARTIAL` dù log đủ.
- **Không do R9 sinh ra** (theo mã: `_source_day` đòi `status == "ready"`), và SPEC chưa nói ca này. Giờ chạy lịch 17:00 thì dễ gặp.
- **Đề xuất:** khi lý do chỉ là `source_changed_during_a` hoặc `unread_tail_or_partial_line`, chỉ hạ hôm nay. Cần xét trước ca tệp cũ bị sửa hoặc xóa trong lúc đọc.

---

## C. Nit

- **N1.** `missing` sau F2 còn cả ngày **chưa gửi** và nay nằm trước mốc mới: `b.py` B1c có 12 và 13/12. Nhánh `window is None` nên trả `format_missing(reported_missing)`.
- **N2.** Cả 14 ngày đã nhận và `done` đã lưu, nhưng lần ghi checkpoint **cuối** (chỉ `lastRunAt`, `lastResult`) lỗi ⟹ mã 2, không HTML; theo mã, màn sẽ ghi _dừng giữa chừng; đã nhận 14 ngày_ (`d.py` D3). Lần ghi này lặp lại điều `_record_batch` vừa ghi; bỏ qua khi đã có lô được nhận.
- **N3.** 409 rồi hỏi lại phiên gặp 503 (B3), hoặc 409 hai lần (P3 của `p9.py`): vẫn ghi HTML từ ảnh chụp mà máy chủ vừa báo mốc đã đổi. SPEC đọc được hai nghĩa: §3.4 _"bỏ ảnh chụp"_, §3.1 A _"5xx … ⟹ ghi"_. VD-106(b) không nói HTML. Coder không ghi GAP; test có biến `expect_html=True` nhưng không kiểm. Nên chốt chữ.
- **N4.** `consent_missing` sau 409 hiện câu _"Bạn chưa đồng ý cấp quyền thay đổi máy cho mục này"_, sai ngữ cảnh (đọc mã `desktop_errors.py`). Có thể để T3.
- **N5.** Ở VD-105b, tên báo cáo giữ chỗ lần đầu không có tệp nào, để lại một bản ghi `pending` trong sổ báo cáo (đọc mã `reserve_generated_report`, chưa đo có tích lũy không).

---

## D. Test yếu

| Test | Thiếu gì | Bằng chứng |
| --- | --- | --- |
| VD-110, phần MUT-88 | Thêm tệp 21/12 trái chữ SPEC, che F1 | GAP-38, `a.py` A1 |
| VD-111 (a), (c) | Xem F7 | `m3` lọt |
| VD-112b (a) | SPEC đòi _"nêu ngày **và lý do**"_; test chỉ kiểm ngày | `m1` (màn bỏ lý do) lọt |
| VD-107 | Chỉ kiểm `issubset` | `m4` (giữ cả ngày chưa gửi) lọt |
| VD-112, VD-112b | JSON viết tay thay vì lấy từ worker; gỡ ghi danh gọi thẳng `_TrayFiles.release()`, không qua `app.forget()` hay `app.enroll()` | đọc mã; đường thật có gọi `hooks.release()` ở `wipe_runtime` |
| VD-105b, VD-106(b), VD-108 | Không kiểm **nội dung** HTML. VD-108 đòi _"HTML dựng từ đủ 14 ngày"_ nhưng chỉ kiểm `since` lúc thu; VD-106(b) không kiểm HTML | F2, F3 không test nào bắt |

`m1`, `m4` chạy trên bốn module: `test_r9_delivery_and_ui`, `test_desktop_requests`, `test_upload_missing`, `test_upload_window`. Đối chứng `m0` xanh; `m2` và `m5` bị bắt.

---

## E. Đã soi, không thấy lỗi

- 413 chia đôi rồi nửa phải nhận 409: mỗi ngày được nhận đúng một lần, `COMPLETE` 14 ngày (B4).
- Phiên hẹp lại từ hai công cụ còn một: lô sau không gửi công cụ bị rút. Phiên rộng ra: dừng `consent_missing`, không HTML (P4).
- Checkpoint bận trước POST: không POST nào. Bận sau lô 1: mã 6, `days` 7 (P5).
- Tên trường, 409, luật `COVERED` và bốn mã từ chối khớp BE `origin/dev` (đọc mã).

## F. Chưa kiểm

- Bản EXE đóng gói, cửa sổ khay thật (F5 là đo chữ, chưa nhìn màn), máy chủ BE thật.
- Antigravity trong mọi kịch bản; nguồn khai bằng `root`; một công cụ có nhiều kho.
- Múi giờ phiên đổi giữa lượt, lượt chạy vắt qua nửa đêm, đồng hồ máy chỉnh lùi.
- App khay hỏi lại phiên (mỗi 5 phút) đúng khe giữa POST cuối và ghi HTML.
- Thời gian thu 14 ngày trên kho lớn so với hạn vé 15 phút.
- Không chạy trọn bộ test, không chạy lại 38 đột biến coder khai.

Không sửa repo hay worktree nào. Tệp tôi tạo đều nằm trong `D:/FPT/FALL2026/.dev/tool-r9-review/opus/` (gồm bản sửa thử `fix/` và các bản đột biến `mu_*`) và hồ sơ giả do `env1.sh` dựng trong scratchpad.
