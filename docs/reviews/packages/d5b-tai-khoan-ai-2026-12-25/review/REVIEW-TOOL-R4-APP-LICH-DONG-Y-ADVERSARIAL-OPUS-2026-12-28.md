# Báo cáo phản biện o1: W1, W2, W3, W4 (§16.1 khoản 1, 2, 3, 4, 5, 8a, 8c)

Skill đã đọc: `doubt-driven-development`. Mọi lần chạy Python đi qua `khung/chay.sh` với hồ sơ `o1a`, bản sao `o1`. `ai_collector/` trong `o1` đã khôi phục, so với bản gốc không khác.

**Kết luận:** không có lỗi Critical. Có một lỗi sản phẩm trái chữ khoản 5 (P-1), sáu điểm Optional, và bốn lỗ test mức Required (T-1 → T-4): phá mã mà các test liên quan tôi chạy vẫn xanh. Với T-1 → T-4, mã hiện tại chạy đúng ở ca tôi thử; chỉ thiếu test giữ nó.

---

## A. Lỗi trong mã sản phẩm

### P-1. Gỡ ghi danh hoặc gắn lại làm mất `days` của lượt đang chờ chạy lại
- **Mức:** Required theo chữ của khoản 5; tác động thực tế nhỏ.
- **Chỗ:** `ai_collector/desktop.py:163-165` (`_TrayFiles.release`).
- **Chuyện xảy ra:** lịch 17:00 đã được máy chủ nhận 7 ngày, lô 2 gặp 409, app chờ kiểm lại tài khoản. Bộ kiểm trả `setup_busy` nên app đợi 10 giây. Trong 10 giây đó nút _Gỡ ghi danh_ không bị khóa. Bấm vào thì người gọi nhận `enrollment_closed`, không có ngày nào. Đường này gọi `gate.cancel_all()` rồi `broker.finish(...)`, không qua `_finalize_upload_result`.
- **Nhánh thứ hai cùng hàm:** một lượt **khác** gặp `rebind_required` cũng gọi `release()`. Lượt tự gửi đang chờ bị kết thúc `enrollment_closed` dù máy vẫn `ACTIVE`.
- **Khoản:** §16 khoản 5 (_giữ ở mọi đường kết thúc_). Khoản này ghi "hai chỗ còn sót"; đây là chỗ thứ ba.
- **Xác nhận:** chạy thật nhánh gỡ ghi danh:
  - `PROBE forget: auto_pending days 7 setup.busy False locked False`
  - `PROBE forget caller {'state': 'done', 'result': {'code': 2, 'error': 'enrollment_closed'}}`
  - Nhánh gắn lại: `PROBE rebind release -> auto caller {... 'code': 2, 'error': 'enrollment_closed'} state ACTIVE`. Ở nhánh này tôi giả `rebind_if_needed` để chỉ gọi `release()` / `reopen()`, và tự đặt `gate.current`. Chưa dựng được cả chuỗi bằng gắn lại thật.
- **Mới hay cũ:** có từ trước, lượt R4 không sửa.
- **Sửa nhỏ nhất:** trong `release()`, chốt từng ô bằng `_finalize_upload_result(slot, res, is_error=True, allow_awaiting=False)` như `close()` đang làm. Khi gắn lại thì không dùng mã `enrollment_closed`.

### P-2. Khóa trạng thái bận lúc ghi HTML: không có báo cáo mới, không câu báo, không dòng nhật ký
- **Mức:** Optional, cần Owner chọn nghĩa vì SPEC đọc được hai cách.
- **Chỗ:** `ai_collector/desktop_worker.py`, hai chỗ `html_err[0] in collection_policy.PUBLIC_REASONS` (nhánh `_refresh_once` và nhánh `_write_collected_report`, khoảng dòng 1462 và 1494), cùng nhánh `allowed = decision.allowed` ở dòng 1469.
- **Chuyện xảy ra:** gửi xong đủ ngày, nhưng một tiến trình khác giữ khóa trạng thái quá 5 giây đúng lúc ghi HTML. `guarded_write` trả `state_busy`. Mã này nằm trong `PUBLIC_REASONS` nên bị coi như cổng từ chối, ra `reportExit` 0. Nhân viên thấy _Đã gửi đủ…_, mở báo cáo thì ra bản cũ và không biết vì sao. `PUBLIC_REASONS` còn chứa `state_write_failed`, cũng là lỗi máy chứ không phải lỗi quyền; tôi chưa dựng ca cho mã này.
- **Khoản:** §16 khoản 1. `reportExit` 0 dành cho _cổng không cho đọc thêm (tạm dừng, đổi mốc, hết quyền thu…)_; `reportExit` 2 dành cho báo cáo _bị hỏng_. Khóa bận không rõ thuộc bên nào. Trong tài liệu tôi được giao, tôi không thấy GAP cho ca này.
- **Xác nhận:** chạy thật `upload_main`, một luồng giữ khóa 7 giây từ lúc dựng HTML:
  - `PROBE lock-busy 0 {"reportExit": 0, "uploadExit": 0, "report": null, ... "result": "COMPLETE" ...}`
  - `PROBE lock-busy log None`
- **Mới hay cũ:** phép lọc theo `PUBLIC_REASONS` là mới trong lượt này.
- **Sửa nhỏ nhất:** loại `state_busy` và `state_write_failed` khỏi nhóm "cổng từ chối", trả `reportExit` 2 và ghi nhật ký. Nếu Owner chọn giữ 0 thì ít nhất ghi một dòng nhật ký.

### P-3. Thoát app ngay sau khi worker xong thì mất trọn kết quả gửi
- **Mức:** Optional.
- **Chỗ:** `ai_collector/desktop.py:2860` (`close()` gọi `controller.close()` mà không nhận kết quả của worker đã kết thúc).
- **Chuyện xảy ra:** worker gửi xong và thoát mã 0. Nhịp app là 500 ms (`desktop_windows.py:187`). Nhân viên bấm _Thoát_ trước nhịp kế thì người gọi nhận mã 3 `application_closed`, không có `days`, dù máy chủ đã nhận. Đường _Tạm dừng_ lưu lỗi đã xử đúng tình huống này (§14 khoản 14a, `command(3)` gọi `controller.tick()` trước); `close()` thì không.
- **Khoản:** §16 khoản 5 (_thoát app khi lượt … đang chạy_, _`days` của chính nó_).
- **Xác nhận:** chạy qua `RealPipeAppHarness`:
  - `PROBE close-unreaped worker exit 0 posts 2`
  - `PROBE close-unreaped caller {'state': 'done', 'result': {'code': 3, 'error': 'application_closed'}}`
- **Mới hay cũ:** có từ trước.
- **Sửa nhỏ nhất:** đầu `close()`, nếu worker đang ghi là chạy nhưng đã kết thúc thì gọi `controller.tick()` rồi `_finish_run()`, như `command(3)`.

### P-4. Màn của lần ghi danh mới hiện số ngày của lần ghi danh cũ
- **Mức:** Optional.
- **Chỗ:** `ai_collector/desktop.py:547` (`_drain_requests` gọi `_finalize_upload_result(stale_auto, …)`).
- **Chuyện xảy ra:** `_finalize_upload_result` luôn ghi `_last_upload_summary`. Khi yêu cầu của lần ghi danh B làm lượt của A kết thúc, màn của B hiện _Lượt gửi dừng giữa chừng; máy chủ đã nhận 7 ngày_, là số của A. Câu này còn tới khi có lượt khác kết thúc. Chỉ gặp khi ghi danh đổi từ ngoài app, vì đổi trong app thì `release()` đã hủy lượt cũ.
- **Khoản:** §16 khoản 5 (_mỗi lượt chốt riêng_) và ý của VD-135(b) là không lẫn sang lần ghi danh mới.
- **Xác nhận:** `PROBE leak screen of new enrollment {... 'summary': 'Lượt gửi dừng giữa chừng; máy chủ đã nhận 7 ngày.' ...}`
- **Mới hay cũ:** mới ở đường này; trước đó đường này chỉ gọi `broker.finish`. Đường `_auto_finish_slot` với `binding_mismatch` (dòng 826-829) có sẵn cùng kiểu, chỉ đọc mã.
- **Sửa nhỏ nhất:** khi lý do là `binding_mismatch` thì không cập nhật `_last_upload_summary`.

### P-5. Đang gỡ dở (`CLOSED`), màn vẫn nói _Máy còn lịch 17:00 cũ_ trước khi đọc xong, dù dấu trùng lần ghi danh hiện tại
- **Mức:** Optional.
- **Chỗ:** `ai_collector/desktop.py:1959`, vế `bool(saved_sroot and saved_seid)` không so với `eid_cur`.
- **Chuyện xảy ra:** người từng bật lịch, gỡ ghi danh lỗi giữa chừng, tự xóa lịch trong Task Scheduler, mở lại app. Màn báo còn lịch và mời _Bấm Có để dùng tiếp_, trong khi nút _Có_ đang mờ. Đọc xong thì câu mất.
- **Khoản:** §16 khoản 4: dòng suy từ đĩa _chỉ hiện khi `schedule_enrollment` có giá trị **và khác** lần ghi danh hiện tại_.
- **Xác nhận:** `PROBE closed-banner key ('enroll-B', …, 'CLOSED') {… 'eligible': False, … 'reason': 'Máy còn lịch 17:00 cũ. Bấm Có để dùng tiếp, Không để xóa.', 'busy': True}`, dấu trên đĩa là `enroll-B`.
- **Mới hay cũ:** có từ trước, lượt này mới sửa một nửa.
- **Sửa nhỏ nhất:** `bool(saved_sroot and saved_seid and saved_seid != eid_cur)`.

### P-6. Xóa được lịch thì mất luôn câu nhắc IT thu hồi thiết bị
- **Mức:** Optional.
- **Chỗ:** `ai_collector/desktop.py:2403` (`else: self._set_enrollment_status('')`).
- **Chuyện xảy ra:** gỡ ghi danh chỉ có một cảnh báo là lịch. Bấm _Không_, xóa được. Câu gốc _Đã gỡ ghi danh. Nhắc IT thu hồi thiết bị trên hệ thống nếu cần_ biến mất cùng câu về lịch. Khi có thêm cảnh báo hook thì câu gốc lại được giữ, nên hai ca không nhất quán.
- **Khoản:** §16 khoản 8c (_chỉ câu về lịch mất_). Khoản này mở đầu bằng _có nhiều cảnh báo_, nên ca một cảnh báo là chỗ SPEC chưa nói rõ.
- **Xác nhận:** trước: `Đã gỡ ghi danh. Nhắc IT thu hồi … Chưa xóa được lịch …`; sau: `PROBE warn after Chưa ghi danh thiết bị với máy chủ. (not_enrolled)`.
- **Mới hay cũ:** có từ trước.
- **Sửa nhỏ nhất:** điều kiện đổi từ `if remaining and base_msg` thành `if base_msg`.

### P-7. Hai điểm nhỏ, có từ trước
- **Optional: yêu cầu chưa được app lấy ra thì không được chốt khi thoát.** Lịch gửi yêu cầu, app thoát trước nhịp kế. Tệp trạng thái đứng ở `queued` cho tới lượt sau: `PROBE close-undrained {'state': 'queued'} file {'request': …, 'state': 'queued', …}`. `close()` cũng không xét `_schedule_verifying` (chỉ đọc mã). Sửa: chốt các mục trong hàng của broker và `_schedule_verifying` bằng `application_closed`.
- **Nit: câu _máy chủ đã nhận 7 ngày_ tính cả ngày `REJECTED`.** `_format_upload_summary` đếm `len(u_days)`. Thử mã 6 với 7 ngày trong đó 1 ngày bị từ chối vẫn ra _đã nhận 7 ngày_, và màn không nói có ngày bị từ chối.

---

## B. Test vẫn xanh khi mã bị phá

### T-1. Required: cổng từ chối ở **lần ghi cuối** không có test
- PROMPT-R4 "Chỗ dễ sai nhất" điểm 1 nêu đích danh ca này: phải ra `reportExit` 0.
- Tôi bỏ phép phân biệt đó để mọi thất bại đều ra `reportExit` 2 (m02). Các test liên quan vẫn xanh: `test_r4_w1`, `test_r4_w5`, `test_r3_s5`, `test_desktop_worker` (*), `test_collection_gate_paths`, `test_r2_r4`, `test_r2_r6`, `test_r1_k3_k4`, `test_r1_mut37_coverage`, `test_r9_delivery_and_ui`.
- Mã hiện tại đúng: chuyển trạng thái sang `STOPPED` ngay lúc dựng HTML ra `PROBE stopped-at-write 0 {"reportExit": 0, "uploadExit": 0, "report": null, … "COMPLETE" …}`.
- Sửa: thêm ca này vào VD-131 hoặc VD-130.

### T-2. Required: mã 6 kèm HTML hỏng không có test qua app
- Khoản 1 ghi rõ _`uploadExit` 0, 6 hoặc 7_ và _kể cả mã 6 và lý do của nó_. VD-130 và VD-131 chỉ có 0 và 7.
- Đổi `u_exit in (6, 7)` thành `(7,)` (m04) thì mã 6 kèm HTML hỏng ra mã 2 mà test vẫn xanh. Bỏ 6 khỏi điều kiện hiện _Chưa tạo được báo cáo mới._ (m06) cũng xanh.
- Mã hiện tại đúng: `PROBE exit6 html_err True {'code': 6, 'report': None, … 'error': 'retry_later', 'reportExit': 2, 'uploadExit': 6, 'days': 7}`, màn có đủ hai câu.

### T-3. Required: VD-135(a) chỉ thử lượt đang chờ, không thử lượt **đang chạy**
- Khoản 5 ghi _đang chờ chạy lại **hay đang chạy**_.
- Bỏ `self.gate.current` khỏi danh sách ô trong `close()` (m07): người gọi của lượt đang chạy không được trả lời gì, test vẫn xanh.
- Mã hiện tại đúng: `PROBE close-running-retry {'code': 3, 'error': 'application_closed', 'days': 7}`.

### T-4. Required: VD-134(b) thử sai trạng thái
- SPEC tả ca _gỡ ghi danh lỗi giữa chừng_, tức máy đang `CLOSED`. Test dựng máy `ACTIVE` rồi chỉ ghi `schedule_root`, nên không đi vào nhánh chưa ghi danh hoặc `CLOSED`.
- Đổi điều kiện ở dòng 1959 thành chỉ `bool(saved_sroot)` (m12), đúng lỗi MUT-66 vế 2 cho nhánh đó: `test_r4_w3` và `test_r3_s3` vẫn xanh.
- Sửa: dựng ca (b) với trạng thái `CLOSED`, còn liên kết, có `schedule_root`, không có `schedule_enrollment`.

### T-5. Optional: các chỗ khác không có test giữ
- **m05:** lượt có `reportExit` 0 và `report` rỗng xóa luôn cảnh báo báo cáo đang có. Trái khoản 1 (_cũng không xóa cảnh báo đang có_), test vẫn xanh.
- **m03:** đường không có ngày nào để gửi (`_refresh_once`), HTML hỏng mà báo `reportExit` 0: vẫn xanh. Mã hiện tại đúng: `PROBE empty-window html fail {… 'reportExit': 2, 'uploadExit': 0, 'result': 'NOTHING_TO_SEND'}`.
- **m23:** nhánh `except Exception` ngoài cùng của bước HTML trả `reportExit` 0: vẫn xanh. Ở VD-131(b), `OSError` đã bị `cli.main` bắt bên trong nên không tới nhánh này.
- **m13:** _Không_ lỗi lần đầu rồi lần sau được: bỏ `keep_warnings` ở nhánh lỗi vẫn xanh. Mã hiện tại đúng (đã thử, câu hook còn).
- **m10:** không xóa dấu còn sót trong bộ nhớ khi đọc thấy không có lịch: vẫn xanh.
- **m09:** tập công cụ rỗng lúc bấm mà im lặng, không báo: vẫn xanh.
- **m01:** bỏ dòng nhật ký `report_write_failed` phía app: vẫn xanh vì worker cũng ghi cùng chữ đó. Hệ quả phụ (Nit): mỗi lần hỏng ở mã 0 hoặc 7, nhật ký có hai dòng giống nhau.
- **Nit:** VD-132 chấp nhận **một trong hai** dòng nhật ký cho cả hai ca, nên ghi nhầm tên lỗi vẫn qua.

### T-6. Optional: khung test hay đỏ giả khi máy bận
- `RealPipeAppHarness` và một số test dùng `TemporaryDirectory` không bỏ qua lỗi dọn. Lúc máy đang chạy bộ test khác, tôi gặp nhiều lần `PermissionError: [WinError 32]` ở bước xóa thư mục tạm, không có `AssertionError` nào.
- Nếu lượt chạy trọn bộ có đỏ kiểu này thì xem dòng lỗi trước khi kết luận. Lỗi ở cuối một `with` còn làm các ca sau trong cùng test không chạy.

---

## C. Bảng đột biến

| Mã | Đột biến | Test chạy | Kết quả |
| --- | --- | --- | --- |
| m01 | bỏ nhật ký `report_write_failed` ở app | w1 | **sống** |
| m02 | cổng từ chối lần ghi cuối thành `reportExit` 2 | w1, w5, s5 và 7 module nêu ở T-1 (*) | **sống** |
| m03 | `_refresh_once` hỏng thành `reportExit` 0 | như m02 (*) | **sống** |
| m04 | mã 6 + `reportExit` 2 không giữ mã 6 | w1, s6 và nhóm B (*) | **sống** |
| m05 | `reportExit` 0 xóa cảnh báo | w1 | **sống** |
| m06 | mã 6 không hiện câu báo cáo hỏng | w1 và nhóm B (*) | **sống** |
| m07 | `close()` bỏ lượt đang chạy | w4 và nhóm B (*) | **sống** |
| m08 | gọi `_ready()` lần hai khi `approve` | w2 | bị bắt: VD-133(a) |
| m09 | tập rỗng thì im lặng | w2, s1 và nhóm B (*) | **sống** |
| m10 | không xóa dấu trong bộ nhớ | w3 | **sống** |
| m11 | luôn xóa câu trả lời khi không còn lịch | w3 | bị bắt: VD-134(c), bằng `KeyError` |
| m12 | chưa ghi danh / `CLOSED`: chỉ cần `schedule_root` là hiện câu | w3 và nhóm B (*) | **sống** |
| m13 | bỏ `keep_warnings` ở nhánh lỗi | w3 và nhóm B (*) | **sống** |
| m14 | lỗi `cleanup_after_success` đổi `uploadExit` | w1 | bị bắt: VD-132 |
| m15 | bỏ `code` ở bản nguồn | w1 | bị bắt: VD-131(d) |
| m16 | bỏ `code` ở `desktop_cli` | w1 | bị bắt: phần cuối test VD-131 |
| m19 | app giữ `report` cũ khi worker trả rỗng | w1 | bị bắt: VD-130, 131 |
| m20 | bỏ `errors='replace'` | w3 | bị bắt: VD-138(a) |
| m21 | trước khi đọc xong, không đòi `schedule_enrollment` có giá trị (nhánh `ACTIVE`) | w3 | bị bắt: VD-134(b) |
| m22 | không có lịch mà không trả `cleared_current` | w3 | bị bắt: VD-134 |
| m23 | ngoại lệ ngoài cùng thành `reportExit` 0 | như m02 (*) | **sống** |

- Nhóm B: `test_desktop_integration`, `test_auto_send`, `test_r1_real_pipe`, `test_desktop_requests`, `test_schedule`, `test_r3_s3_schedule`, `test_r9_delivery_and_ui`.
- (*) Ở 7 module nêu ở T-1 (từ `test_desktop_worker` trở đi) và ở nhóm B, tôi áp nhiều đột biến **cùng lúc** (m02 + m03 + m23, và m04 + m06 + m07 + m09 + m12 + m13). Hai test đỏ ở đó, `test_paired_upload_protects_its_report_after_clock_rollback` và `test_5B_L1_save_read_merge_replace_and_normalize_tools`, chỉ có `PermissionError` khi dọn thư mục tạm; tôi chưa chạy lại hai test này.
- m03 ở w1 cũng có một `PermissionError` loại đó trong VD-132, không có `AssertionError`.
- m04, m05, m07, m09 lần đầu đỏ vì `PermissionError`. Tôi thêm `ignore_cleanup_errors=True` vào `real_pipe_harness.py` **trong bản sao `o1`** rồi chạy lại, cả bốn xanh. Dòng này vẫn còn trong `o1`.

---

## D. Chưa kiểm

- **Trọn bộ test:** không chạy, theo giới hạn được giao. "Sống" nghĩa là sống ở các module đã ghi, không phải toàn bộ.
- **Bản EXE đóng gói**, Task Scheduler thật, `setup.ps1` và `install_schedule.ps1` chạy thật.
- **`state_busy` lúc ghi HTML qua app thật:** mới chạy ở mức `upload_main`.
- **Gắn lại thật** cùng lúc có lượt tự gửi đang chờ (nhánh thứ hai của P-1).
- **MUT-64 → MUT-67 đủ từng vế:** tôi chỉ chạy các biến thể trong bảng. MUT-58 → MUT-63 không chạy.
- **Các test sửa ở `test_r3_s1`, `test_r3_s3`, `test_r3_s6`:** đọc phần thay đổi, chạy chúng cùng một số đột biến, không phá riêng từng phép kiểm mới.
- **W0, W5 và phần còn lại của W6:** thuộc reviewer khác. Đổi LF sang CRLF ở `account_refs.py` không xét.

Tệp thử của tôi: `D:/FPT/FALL2026/.dev/tool-r9-review/o1/tests/test_zz_o1_probe.py`, `test_zz_o1_probe2.py`, `test_zz_o1_probe3.py`, `test_zz_o1_probe4.py`. Nhật ký: `D:/FPT/FALL2026/.dev/adv-home-agent/o1-*.txt`, `o1-run*.out`, thư mục `o1-mut/`.
