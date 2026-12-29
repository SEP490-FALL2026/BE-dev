# Phản biện đối kháng — Tool R1, phần gắn tài khoản (§13.1 khoản 17–25, VD-79 → 84, A4)

Phạm vi `dcd3aa9..28cbb93`, mã `73ad456`. Chỉ đọc, không chạy gì. Số dòng theo `28cbb93`.

**Kết quả:** 0 Critical, 6 Required, 10 Optional, 4 Nit. Trong 6 Required có 1 điểm ở mã, cần chốt nghĩa SPEC (A-01), và 5 điểm về test, bằng chứng. Tôi không tìm được đường nào **thường gặp** làm lượt bị gắn sai người hay email rời máy khi cờ tắt. Có một đường hiếm gắn sai tạm thời (A-07). Điểm yếu chính: test VD-79 và A4 vẫn thay đúng khúc nối cần chứng minh.

---

## A. Bảng lỗi

| Mã | Mức | Chuyện gì xảy ra | Khoản / VD | Vị trí | Đường mã đã lần | Đề xuất sửa | Độ chắc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **A-01** | Required (chốt nghĩa) | Sổ Claude hỏng, tệp không còn là CSDL. 13 ngày trước đã gửi xong, mỗi ngày 5 lượt của R, chưa gắn 0. Lượt kế dựng ra chưa gắn 5 > 0 nên gửi lại cả 13 ngày với `accounts: []`. Máy chủ giữ mức chưa gắn lớn nhất, nên 13 ngày thành `UNKNOWN` vĩnh viễn. An toàn cho nhân viên, nhưng một tệp hỏng tại máy xóa kết quả gắn đã có. Antigravity cũng vậy | 20; VD-81(e) | `claude_usage.py:480`, `agy_invocation.py` (`return {}` khi không phải lỗi tạm thời), `validation.py:1002-1003`, `be_uploader.py:815-820` | Lỗi "not a database" ⟹ trả rỗng, **không** đặt `account_transient_error` ⟹ công cụ không vào `run_transient_tools` ⟹ `cur_unattr > prev_unattr` ⟹ gửi lại. SPEC viết _"Ở khoản 19 và 20, lỗi được báo tới bước chọn ngày"_: đọc được là **mọi** lỗi ở khoản 20, hoặc chỉ lỗi tạm thời. Coder chọn nghĩa hai, không ghi GAP. VD-81(e) không dựng ngày đã xong nên không lộ | Hỏi Owner. Khuyến nghị: sổ Claude, Antigravity hỏng cũng báo tới bước chọn ngày, không gửi lại ngày đã xong; thêm ca đó vào VD-81(e) | Hành vi: chắc chắn. Nghĩa SPEC: cần chốt |
| **A-02** | Required (test) | Xóa hai dòng `provider_status.py:1033-1034` (chuyển `observe_codex` vào `_codex`): `be-upload` và `scheduled-run` bản nguồn không còn ghi lần đọc nào ở bước trạng thái, lỗi F-13 quay lại, mà **không test nào đỏ** | 17, 18; VD-79, A4 _nối dây_ | `test_r1_a1_a3.py:115-120, 143-144`; `test_r1_a4_backfill.py:430-434, 459, 467, 473, 481` | `git grep observe_codex -- tests` chỉ ra ba chỗ, cả ba là `collect_status` **giả** tự gọi `obs(...)`. `_codex(observe=…)` chỉ được gọi thẳng ở `test_account_refs.py`. Khúc `collect()` → `_codex()` không có test. SPEC và prompt đòi B đến từ **CLI giả** | Giả ở `jsonrpc_session` / `_version` / `run_once` (đã có `_FakeSession`), để `report.collect_status` chạy thật, cho ít nhất hai đường `be-upload` và `scheduled-run` | chắc chắn |
| **A-03** | Required (test) | Đường thứ ba của VD-79 (EXE có bước kiểm tài khoản) không chạy mã sản phẩm: test tự tạo observer trong `fake_account_check` rồi tự ghi B. Phần khoản 19 cho bước kiểm trước khi thu cũng không có test: bỏ `on_codex_write_error` thì mọi test vẫn xanh. Khi đó nếu cả hai bước đọc đều không ghi được mà chỉ bước đầu báo lỗi thì lượt của B thành của A | 17, 19; VD-79, VD-81(c) | `test_r1_a1_a3.py:122-130`; `real_pipe_worker_driver.py:74-95`; mã không được phủ: `desktop_accounts.py:318-319`, `desktop_worker.py:706-707, 993-996` | `git grep codex_observe_write_failed\|transient_error_tools\|pre_transient -- tests`: không kết quả. Driver kênh thật thay `guarded_accounts_check` bằng hàm không ghi sổ. Test nối dây gọi thẳng `check_accounts`, bỏ qua `guarded_accounts_check` | Đường 3 dùng `guarded_accounts_check` thật với `_FakeSession`. Thêm một ca khóa bận ngay ở bước kiểm, kỳ vọng Codex chưa gắn và ngày đã xong không bị gửi lại | chắc chắn |
| **A-04** | Required (test) | A4 đòi _"VD-33d, 33j, 33l: dựng đủ dữ kiện cột Cho"_. Cả ba vẫn thiếu, PROGRESS lại ghi đã dựng đủ (chi tiết ở mục B). Đây là lỗi T3 của lượt trước, và là phạm lại luật "không đổi dữ liệu của ví dụ" mà không ghi GAP | A4 | `test_r1_a4_backfill.py:160-187, 189-224, 226-256` | So từng chữ với §8.2 | Dựng đúng bảng. 33j làm được: xen (A, w1) với (A, thiếu workspace), vì khoảng của chính A thiếu workspace được bỏ qua khi xét | chắc chắn |
| **A-05** | Required (test) | Bảng A4 Phần 2 ghi bù đủ, nhưng nhiều dòng chưa bù: 52b(a), 53, 53f, 53b, 53e(b), 53g(a)(b)(d), 53k(b), 54(d)(e). Rõ nhất là 54(d)(e): chỉ gọi hàm ghép câu `send_statement` với danh sách viết tay, không đi qua lượt gửi nào | A4 Phần 2 | `test_r1_a4_p2_backfill.py:246-266, 323-359, 416-421` và mục B | Đọc từng dòng, so cột _Cho / Khi / Thì_ §12.2 | Bù đúng, hoặc ghi rõ "chưa bù" trong PROGRESS | chắc chắn, trừ ô ghi "chưa xác nhận" |
| **A-06** | Required (bằng chứng) | PROGRESS không dùng làm chứng cứ được ở ba chỗ. (1) Dòng `MUT-48(2)`: tên test đỏ ghi `mode='be-upload'`, câu lỗi ghi `(scheduled-run)`. Câu lỗi in đúng `path_mode` nên hai mảnh không thể từ một lần chạy. (2) `MUT-51(2)` (_gửi tiếp bản bỏ email_): dòng đỏ là "mở sổ", không phải hành vi bị đột biến. (3) Prompt đòi dán dòng đỏ trước khi sửa; chỉ K1 có, A1–A3 chỉ có một câu "đã đỏ". Ngoài ra bảng VD Phần 3 vẫn ghi VD-41 là _CLI Antigravity thật_, trong khi hướng dẫn cuối tệp đã sửa đúng thành Codex + Gmail | Prompt, _Kiểm và báo xong_ 2, 4 | `PROGRESS-DOT-5-TOOL.md`: bảng MUT R1, mục _Bằng chứng TDD đỏ_, bảng VD Phần 3 | So chữ trong bảng với `test_r1_a1_a3.py:205` và `:325` | Phiên chính tự chạy lại MUT-48(2), 51(2) và đột biến ở A-02, A-03 | chắc chắn về chỗ lệch; vì sao lệch là suy luận |
| A-07 | Optional | **Hiếm, nhưng hướng sai là gắn nhầm người.** Giữa lúc lấy vé và lúc CLI trả lời, `epoch` đổi mà cờ, mốc, công cụ của lượt như cũ, hoặc vé quá 15 phút (máy ngủ). CLI trả B, cổng trả `verification_stale`, observer **bỏ lần đọc B, không báo**. Lúc mở sổ, `_check_live_gate` hỏi lại phiên, thấy như cũ nên dựng tiếp với sổ không có B: lượt chiều của B thành của A. Lượt sau thấy B thì tự sửa | 21 (_"vé chỉ quá 15 phút ⟹ hỏi lại phiên… rồi tiếp"_, áp cho mỗi lần mở sổ) | `account_refs.py:345-348`; `be_uploader.py:679-702` | `_observe` → `return` không gọi `on_write_error`. `get_codex_book` → `_check_live_gate(for_account=True)` → nhánh `epoch_changed or stale` → `return` → nạp sổ, `codex_cut` trả `None`. Bản EXE đọc hai lần nên gần như không gặp; bản nguồn chỉ đọc một lần | Observer của `upload()` gọi `_check_live_gate` rồi ghi lại bằng vé mới; hoặc đơn giản nhất: bị từ chối mà lượt vẫn chạy tiếp thì coi Codex là chưa gắn | Đường mã: chắc chắn. Tần suất: suy luận, rất thấp |
| A-08 | Optional | Lượt tự gửi {Codex}, công ty và app đang cho cả Claude. Giữa lượt `desktop-agents.json` mất Claude, dù Codex không đổi ⟹ cả lượt dừng `tool_not_allowed`. Vé chứa **mọi** công cụ được phép nên cổng từ chối, nhưng `cur_keys == keys`, `epoch` như cũ ⟹ rơi xuống dòng cuối và dừng | 21 (_"chỉ mất một phần công cụ… không dừng cả lượt"_) | `be_uploader.py:674-677, 704-705`; `collection_policy.py:1190` | App khóa chọn công cụ khi đang chạy (`desktop.py:1882`) nên giao diện không tạo ra được. Công ty rút Claude thì `epoch` đổi, đi nhánh khác, chạy đúng | Từ chối vì `tool_not_allowed` mà tập của lượt không đổi ⟹ lấy vé mới rồi tiếp | Mã: chắc chắn. Tới được: chỉ khi tệp bị đổi ngoài app |
| A-09 | Optional | Một lần ghi bị khóa bận tốn 3 × 5 giây, không phải "ngắn". Thăm dò hạn mức chỉ có tổng 20 giây, nên câu hỏi hạn mức có thể hết giờ ⟹ lỗi tài khoản ⟹ **không gửi gì**, thay vì gửi với Codex chưa gắn. Test giả `state_lock` ném lỗi tức thì nên không thấy | 19; VD-81(c) | `account_refs.py:334-344`; `collection_policy.py:1217`; `desktop_codex_status.py:51` | `guarded_write` không truyền `timeout`, mặc định 5 | Truyền `timeout` khoảng 0,5 giây cho observer | Mã: chắc chắn. Có hết giờ hay không: suy luận |
| A-10 | Optional | Chọn lỗi tạm thời theo **chuỗi thông báo**, và mọi `OperationalError` còn lại là tạm thời, kể cả "no such column", "unsupported file format", "could not decode". Các lỗi này không tự hết, nên công cụ đó chưa gắn mãi và không ai biết. Khóa, bận, lỗi đọc ghi, không phải CSDL, malformed: phân loại đúng | 20 | `account_refs.py:26-37` | Suy từ lớp lỗi của `sqlite3` | Dùng `sqlite_errorcode` với danh sách BUSY, LOCKED, IOERR, CANTOPEN, READONLY; còn lại là hỏng | Mã: chắc chắn. Loại lỗi SQLite trả ra: theo hiểu biết, chưa chạy |
| A-11 | Optional | Khóa mới `account_emails_by_day` chứa email, nhưng danh sách bỏ trước khi dựng HTML chỉ có `account_emails`. Hôm nay không lộ vì `render_html` không đọc khóa này. Lớp chặn cũ đã hở với khóa mới | An toàn email | `__main__.py:672`; `report.py:656-657` | `collected_snapshot` → `local-report` → `render_html(aggregate)` | Thêm khóa vào danh sách bỏ, kèm test "aggregate không có email" | chắc chắn là chưa lộ |
| A-12 | Optional | Nguồn chung cho quyết định "tập công cụ của lượt" bị viết hai lần, và ba lần kiểm sau khi hỏi lại phiên. `upload()` từ 395 lên 504 dòng, tệp 891 lên 1008 | Cấu trúc | `be_uploader.py:573-582` và `654-669`; `684-691`; `967-975` | Đếm trên hai SHA | Tách `_check_live_gate` và phần chọn ngày ra khỏi `upload()`; dùng một hàm tính tập | chắc chắn |
| A-13 | Optional | Mã chết hoặc chỉ test dùng: nhánh `else` không có `gate_check`; `mark_history_lost`; `accounts_by_match_key` (mô-đun và lớp) — lượt này còn thêm vòng thử lại vào hàm không ai gọi; ngữ cảnh `codex_book` và thuộc tính `codex_account_book`; nhánh tự tạo observer ở `_collect_only`; `account_emails` phẳng của Claude | Cấu trúc | `be_uploader.py:416-438`; `account_refs.py:204-215`; `claude_usage.py:342, 484`; `validation.py:458, 481`; `desktop_worker.py:1022-1025`; `validation.py:1028-1036` | `git grep` nơi gọi | Xóa. Test `test_account_consent.py:135` đang giữ nhánh `else` sống nên MUT-20(4) kiểm nhánh sản phẩm không dùng: đổi sang đi qua `upload()` | chắc chắn |
| A-14 | Optional | VD-80(b) đòi giữ `days` đã nhận. Test không có lô nào được nhận trước (0 POST), không kiểm `days`. Ca (c) không kiểm số POST. Cả ba chỉ theo dõi `AccountBook`, không theo dõi sổ Claude, Antigravity. Chưa có test "vé chỉ quá 15 phút ⟹ hỏi lại phiên rồi tiếp" lúc tra sổ | 21; VD-80 | `test_r1_a1_a3.py:226-347` | Đọc assertion | Bù ba assertion và một ca vé quá hạn | chắc chắn |
| A-15 | Optional | VD-84 gom ba lần gửi (sáng 20/12, trưa, sáng 21/12) thành một lượt với checkpoint viết sẵn. Bước "ngày đang mở, gửi khi cờ tắt" không chạy. Không ghi GAP | 25; VD-84 | `test_r1_a1_a3.py:774-828` | So cột _Cho_ | Chạy đủ ba lượt | chắc chắn |
| A-16 | Optional | Harness kênh thật ghi sổ Claude vào `claude-usage.sqlite`, sản phẩm đọc `claude-account-usage.db`. Bật cờ email trong harness thì Claude luôn chưa gắn mà không ai biết. Hiện chưa test nào vướng | Test | `real_pipe_harness.py:240`; `claude_otel.py:17` | `git grep DB_NAME` | Dùng `DB_NAME` | chắc chắn |
| A-17 | Nit | Chuỗi docstring thứ hai nằm sau `__init__` của `_AcceptWindowChanged` | — | `be_uploader.py:291` | — | Xóa | chắc chắn |
| A-18 | Nit | Test VD-30 cũ chặn `accounts_by_match_key`, hàm sản phẩm không còn gọi, nên chốt chặn này luôn xanh. Test A4 mới đã phủ | VD-30 | `test_accounts_upload.py:133` | — | Đổi sang `accounts_with_day_conflicts` | chắc chắn |
| A-19 | Nit | `finish_rebind_history_lost` lỗi thì bỏ qua, dấu _đang gắn lại dở_ còn lại. Đã lần: vô hại, vì lần ghi B đầu tiên tự bỏ dấu; chưa có lần ghi nào thì cũng chưa mất gì | 22 | `account_refs.py:261-262` | — | Ghi log | chắc chắn |
| A-20 | Nit | Ngay trong lô vừa hỏi lại phiên, `_post_batch` vẫn dùng `credential` và `epoch` cũ. Máy chủ trả `COLLECTION_STOPPED` đúng lúc đó thì trạng thái dừng không được lưu | 21 | `be_uploader.py:415, 440-444`; `collection_policy.py:676` | `apply_session` so `asked_epoch` | Cho cổng trả vé và credential đang có hiệu lực | Mã: chắc chắn. Rất hiếm |

### Đã đọc kỹ, không thấy lỗi

- **Khoản 18:** không còn `AccountBook` nào nạp trước bước trạng thái. Thứ tự đọc trạng thái → ghi B → nạp sổ → gắn là đúng ở `be-upload`, `scheduled-run` và worker của EXE.
- **Cờ tắt:** `make_codex_observer` trả `None`, `acct_ctx` là `None`; không đường nào mở hay ghi sổ.
- **`report.py` nuốt tín hiệu:** `RunControlSignal` được ném lại trước cả hai `except Exception`. `validation.py:655` chỉ bắt `OSError`, `UnicodeError`.
- **Thân cũ sau khi bị từ chối:** không gửi. Cổng hỏi trước từng POST, kể cả hai nửa khi gặp 413.
- **Bộ đếm dựng lại:** một biến `window_retries` chung cho 409, 403 và cổng.
- **Khoản 23:** xét theo (ngày, `ref`), gồm dòng không ghép; bỏ khoảng trắng, đổi chữ thường trước khi kiểm mẫu; qua nửa đêm thì chưa gắn; loại trước khi cắt 20. Email theo ngày tới đúng thân request. Đọc được giờ 9 chữ số do sổ thật ghi.
- **Khoản 24, 25:** đúng chữ. Không có vòng gửi lại vô hạn sau khi được nhận.
- **Khoản 22:** ghi giờ trước khi xóa, lần xóa chừa tệp, lần sau giữ giờ cũ.
- **Lỗi tạm thời ở sổ Codex:** không ghi đè tệp; dựng lại mà không lưu được thì coi là tạm thời.
- **Hồi quy khi cờ tắt:** khóa checkpoint không đổi; số gửi không đổi. Khác duy nhất là chỉ `epoch` đổi, hoặc quá 15 phút, thì nay hỏi lại phiên rồi gửi tiếp, đúng khoản 21.

---

## B. Test so với VD

### VD-79 → VD-84

| VD | Test | Mức thật | Thiếu gì | Đột biến có đỏ đúng chỗ không |
| --- | --- | --- | --- | --- |
| 79 | `test_5B_VD_79_C_same_run_codex_switch_…` | C ở `be-upload` và `scheduled-run`, nhưng giả từ `collect_status`, không phải CLI. Đường EXE: observer do test tạo | Không ghi B trước: **đạt**. Dữ kiện 5 lượt, 3 + 2, lần đọc 09:00: đúng. Xem A-02, A-03. Cờ tắt chỉ thử `be-upload`, chỉ so byte của sổ, không theo dõi việc mở | 48(1): có. 48(2): theo mã thì đỏ, nhưng dòng chứng cứ bị lệch (A-06) |
| 80 | `test_5B_VD_80_C_flag_dropped_after_status_…` | C | (a) đủ, có HTML. (b) không có `days` đã nhận. (c) không đếm POST. Xem A-14 | 49(1), 51(3), 51(4): có. 51(2): đỏ ở "mở sổ", không ở "gửi tiếp" |
| 81 | `test_5B_VD_81_U_C_transient_vs_corrupt_…` | (a) một lần U, mãi C; (b) **chỉ U**; (c), (d), (e) C | (b) ca hai không kiểm ngày đã xong không bị gửi lại. (c) khóa giả, không có ngày đã xong. (d) giả `sqlite3.connect`, không khóa thật; không so byte tệp; không có ca "một lần". (e) xem A-01 | 49(2), 49(3): có |
| 82 | `test_5B_VD_82_U_rebind_history_lost_…` | U | Xóa dở dang giả bằng cách thay cả `wipe_runtime`; lượt sau chạy hàm thật nên vẫn chứng minh được việc chừa tệp. Đủ cột _Thì_ | 49(4): có |
| 83 | `test_5B_VD_83_C_claude_per_day_conflict_…` | C | (a) **đúng nguyên văn**: 5 lượt, dòng thêm không ghép, gửi lại còn 5 chưa gắn. (b), (c), (d) đúng. Dòng sổ chèn thẳng SQL; `test_5B_VD_32ca` đi qua bộ nhận thật và bù phần này | 50(1) → 50(4): có |
| 84 | `test_5B_VD_84_C_sent_unattributed_…` | C, gom bước | Xem A-15 | 50(5): có |

### A4 Phần 3

| Mục | Test | Mức | Thiếu gì |
| --- | --- | --- | --- |
| VD-30 | `test_5B_VD_30_C_all_three_tools_…` | C | Đếm lời gọi, không bị `except` nuốt: đạt. Transcript Antigravity đặt sai chỗ (`brain/conv-1/transcript.jsonl`, đúng phải ở `.system_generated/logs/`) nên có 0 lượt Antigravity. Không assertion nào chứng minh cả ba nguồn được đọc |
| VD-33h | `test_5B_VD_33h_U_desktop_codex_status_…` | U | Đạt |
| VD-33d | `…33d_33j_33l_C_full_cho_…` | C ở `validate` | SPEC: lượt 14/12, quét 14/12 và 20/12. Test: lượt 20/12, quét một lần |
| VD-33j | như trên | C ở `validate` | SPEC: khoảng còn lại đều của A; ba phiên 09:15, 09:30, 09:45; lượt lúc 09:50; xét cả sau khi tải lại. Test: xen wA/wA2, hai phiên, lượt 09:20 và 09:35 |
| VD-33l | như trên | C ở `validate` | Không có sổ A 10:00, B 10:05 trước khi gắn lại; không có lần đọc A sau đó; giờ gắn lại là 12:00 thay vì 11:00 |
| VD-34 | `test_5B_VD_34_U_all_eight_cases_…` | U | Đạt: giờ dạng `Z`, sự kiện có trong tổng 6 |
| VD-35 | `test_5B_VD_35_C_prior_accepted_batch_…` | C | Đạt: `days` 9 / 7 / 7, HTML ở (a) |
| VD-39 | `test_5B_VD_39_C_cli_dry_run_…` | C | (1) lệnh thật: đạt. (2) `desktop.log` do test tạo rỗng, không có app nào ghi vào, nên phần đó luôn xanh |
| Nối dây 5 chỗ | `test_5B_A4_five_account_read_wiring_…` | C, giả `collect_status` ở 4/5 chỗ | A-02. Cờ tắt chỉ kiểm tệp không được **tạo**, không kiểm sổ không được **mở**. `local-report` thay `collect_snapshot` bằng hàm rỗng, nên đường ảnh chụp tài khoản không có test nối dây |
| VD-32c(a) | `test_5B_VD_32ca_C_…` | C | Đạt |

### A4 Phần 2 (`test_r1_a4_p2_backfill.py`, trừ khi ghi khác)

| VD | Kết luận | Thiếu gì |
| --- | --- | --- |
| 50 | gần đủ | không kiểm "không HTML mới" |
| 51(b) | đạt | — |
| 51b | đạt | không mở lịch sử Claude: kiểm bằng `validate` thật |
| 51c | một phần | chỉ ca lô 2. Claude chỉ có một ngày, SPEC đòi mọi ngày trong cửa sổ |
| 52 | đạt | — |
| 52b | một phần | thiếu (a) mất mạng quá 15 phút |
| 53, 53f | một phần | Claude "chưa đăng nhập" không được dựng. Hai lịch chạy cùng một ngày. Không kiểm lượt duyệt chỉ gửi {Claude}. Sau (b) không chạy lịch kế để thấy gửi cả hai mà không hỏi |
| 53b | chưa bù | "Bao trùm bởi VD-66" không đúng hết: VD-66 chỉ có hộp đang mở, với `epoch` và tập công cụ. Ca `enrollmentId` vẫn là test cũ sửa lời đồng ý thay vì đổi trạng thái, đúng điều lượt trước đã nêu |
| 53c | đạt | — |
| 53d | đạt nhờ VD-67 | (b) không đếm GET |
| 53e | chưa bù (b) | VD-63 ca 2 chỉ là ca (a), và app chỉ chọn Codex, không chọn cả Codex và Claude |
| 53g | một phần | có (c) hai ngày. (a), (b) theo lỗi **tài khoản** chưa đếm worker qua hai ngày. (d) một ngày, lượt kia giả bằng cách gán `gate.current` |
| 53h | chưa xác nhận | dựa vào VD-65, 68, 72, 75 thuộc phần người khác |
| 53i | một phần | có (a), không kiểm "không mở lịch sử Claude" và câu trên màn. (b) không có |
| 53j ca bốn | đạt | gọi hàm gắn lại và CLI, không mở app |
| 53k | một phần | (a) không kiểm Codex vắng mặt. (b) không có trong tệp này |
| 54(d)(e) | chưa bù | xem A-05. Test cũ `test_send_statement.py` không đổi |
| 55, 55b | đạt | — |

---

## C. Kỳ vọng cũ bị đổi

| Test | Đổi gì | Kết luận |
| --- | --- | --- |
| `test_accounts_backfill.py` VD-32ca | 6 lượt → 5 lượt, bỏ lượt log thêm | Đúng, trả về nguyên văn SPEC |
| `test_accounts_claude.py` VD-32b | dòng trùng khóa đổi `ref1` → `ref2` (GAP-49) | Chấp nhận. Hai dòng vẫn trùng khóa ghép, ý định giữ nguyên |
| `test_accounts_antigravity.py` VD-34 | giờ `+00:00` → `Z` | Đúng yêu cầu A4 |
| `test_be_uploader.py` 413 | chỉ `epoch` đổi: dừng → gửi đủ 3 POST; thêm ca `STOPPED` | Đúng khoản 21, siết thêm. Tên test `…is_blocked_if_epoch_rotates…` nay sai nghĩa, nên đổi |
| `test_r2a_…` VD-49 | bỏ một phần công cụ: 0 POST → dựng lại chỉ Codex; thêm ca rỗng | Đúng khoản 21 |
| `_profile_guard.py`, `test_schedule_consent.py` | theo bốn kết quả của hàm xóa lịch | Thuộc phần người khác, chỉ xem lướt |

Tôi không thấy kỳ vọng cũ nào bị xóa trong các tệp thuộc phần này.

---

## D. GAP

| GAP | Kết luận |
| --- | --- |
| 49 | duyệt |
| 50 | duyệt. Nhánh dò chữ ký ở `report.py:922-928` chỉ phục vụ hàm giả |
| 51 | duyệt phần bắt `StateBusy`; "ngắn" thì chưa đúng (A-09) |
| 53, 54 | duyệt, khớp khoản 21. PROGRESS ghi "Owner đã chốt": tôi không có nguồn để xác nhận |
| 52, 55 | ngoài phần tôi |

**Chưa ghi GAP:**
1. Sổ Claude, Antigravity hỏng có phải lý do gửi lại ngày đã xong không (A-01). Vùng nhạy cảm, phải hỏi.
2. Cổng từ chối lúc ghi lần đọc thì bỏ luôn lần đọc (A-07). Lý do chỉ nằm ở chú thích mã.
3. Đổi dữ liệu VD-33d, 33j, 33l (A-04).
4. VD-79 dùng `collect_status` giả thay cho CLI giả (A-02, A-03).
5. VD-84 gom bước (A-15).
6. Mọi `OperationalError` khác đều coi là tạm thời (A-10).

---

## E. Chưa đọc, chưa xác nhận

- **Không chạy** test, đột biến hay EXE. Các câu "đột biến có đỏ" và "xóa dòng này test vẫn xanh" là lần theo mã và `git grep`, chưa chạy. Nên tự chạy hai đột biến: bỏ `provider_status.py:1033-1034`, và bỏ `on_codex_write_error` ở `desktop_worker.py:995`.
- **Đọc hết:** diff của các tệp được giao; `account_refs.py`, `be_uploader.py`; `upload_main`, `refresh_main`; phần `local-report`, `be-upload`, `provider-status`; phần gắn tài khoản của `validation.py`, `claude_usage.py`, `be_batch.py`, `report.py`; `test_r1_a1_a3.py`, `test_r1_a4_backfill.py`, `test_r1_a4_p2_backfill.py`; SPEC §1–4, 6–8.2, 12.1–12.3, 13.
- **Đọc một phần:** `report_html.py` (câu gửi, bảng tài khoản, `render_html`), `enrollment.py` (gắn lại, xóa), `agy_invocation.py` (chỉ diff), `desktop.py` (chỉ chỗ chọn công cụ), VD-63 → 70.
- **Không đọc:** phần lịch, lời đồng ý, màn điều khiển; mã máy chủ. Câu "máy chủ giữ mức chưa gắn lớn nhất" dựa vào SPEC §4.
- **Không đo:** tần suất khóa bận, máy ngủ, tệp hỏng; mã lỗi SQLite thật khi sổ bị khóa.
