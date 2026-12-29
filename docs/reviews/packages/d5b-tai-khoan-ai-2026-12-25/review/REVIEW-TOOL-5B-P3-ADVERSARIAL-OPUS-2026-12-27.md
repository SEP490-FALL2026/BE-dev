# Phản biện đối kháng: Tool Phần 3, `1269c1f90..122b74428`

**Kết quả:** 0 Critical, 7 Required trong mã, 4 Required về test và bằng chứng, 9 Optional/Nit. Chỉ đọc, không chạy gì. "Đã lần" = theo mã tới kết quả cuối. "Nghi" = suy luận, chưa chứng minh.

**Phạm vi ảnh hưởng của R1, R2:** chủ yếu là bản nguồn (`run.cmd`, `scheduled_upload.ps1` không có EXE). Bản EXE đi qua `authorized_worker_main` có `account_check`, nên đã đọc tài khoản trước khi mở sổ. EXE không hỗ trợ `be-upload`.

---

## A. Lỗi trong mã

### R1 (Required). `be-upload` đọc `account/read` nhưng không ghi lần đọc nào — đã lần
**Vị trí:** `ai_collector/__main__.py:378`, `ai_collector/be_uploader.py:687-692`

**Chuỗi gọi:**
- `be_uploader.upload(...)` chạy với `collect=None` ⟹ `collect_report_data(config, account_context=…)`, không có `observe_codex`.
- `local-report.json` do `setup.py` sinh có `status_providers` gồm `codex` ⟹ `collect_status("codex")` ⟹ `provider_status._codex` gọi `account/read` với `observe=None`.
- Đường này cũng không có `before_collect`.

**Ca hỏng:**
- A (Gmail riêng) mở phiên 09:00. 14:00 đổi sang B (công ty) rồi tiếp tục phiên đó.
- Máy chỉ dùng `be-upload`: mỗi lần chạy đều đọc thấy B nhưng bỏ đi, `codex_cut` trả `None`, mọi lượt của B gắn cho A.
- Ngày đó chỉ còn `OTHER`, nên có thể bị đề nghị thu hồi seat oan. Các lần `be-upload` sau không tự sửa.
- Email Codex qua đường này luôn `null`, trừ khi lệnh khác đã ghi sổ.

**Cùng loại, nhẹ hơn:** `desktop_worker.py:625-630` + `__main__.py:557`. Khi có `send_receipt` (mốc mới đóng cửa sổ), `report_collector(...)` được gọi không kèm `observe_codex`. Ngay sau đó `collect_snapshot` có ghi hai lần đọc nên hậu quả nhỏ.

**SPEC §6 bị vi phạm:** "mỗi lời gọi `account/read` trả được mã người dùng là một lần đọc… Có ba đường".

**Sửa:** tạo observer ngay trong `upload()` từ `active_ticket` và truyền `observe_codex` khi `collect` nhận được. `__main__` truyền observer cho cả nhánh `report_collector`.

### R2 (Required). Sổ Codex nạp trước khi thu nên không thấy lần đọc của chính lượt đó — đã lần
**Vị trí:** `be_uploader.py:681`, `reader.py:241`, `validation.py:457` và `:953`

**Chuỗi gọi:**
- `AccountBook(...)` nạp tệp một lần trước `collect`.
- Trong `collect`, vòng trạng thái chạy trước vòng lịch sử. Observer ghi B bằng một `AccountBook` **khác** (`account_refs.py:255`).
- `codex_cut` và `email_of` sau đó dùng `_spans`, `_emails` cũ trong bộ nhớ. Không chỗ nào nạp lại.

**Ca hỏng:**
- `scheduled-run` bản nguồn gọi `upload_main(worker_args, consent=consent)`, không có `account_check`. Lần đọc duy nhất trước khi gắn chính là lần này.
- 17:00 lượt lịch đọc thấy B, nhưng lượt đó vẫn gửi toàn bộ lượt chiều của B cho A.
- Hôm sau mới tự gửi lại. Nếu MF-5 quét ở giữa, hoặc máy tắt lâu, ngày đó là `OTHER` sai.
- Trái cột _Thì_ của VD-33f ("lượt gửi chiều 21/12 gửi lại"): lượt đọc thấy B lại không gửi lại. Email vừa học cũng trễ một lượt.

**Vì sao test không bắt:** VD-33f ghi B thẳng vào sổ trước khi chạy.

**Sửa:** nạp sổ sau vòng trạng thái, vd. `account_context` mang hàm mở sổ và `validate` gọi khi bắt đầu đọc Codex.

### R3 (Required). Tra email không hỏi lại cổng sau bước thu dài — đã lần
**Vị trí:** `be_uploader.py:673-684` (hỏi một lần), `validation.py:953`, `:963`, `:1006` (tra)

**Ca hỏng:** cờ tắt, hoặc bản 5A dời `appliedSeq`, trong lúc quét trạng thái và log. Tool vẫn tra email Codex, mở sổ Claude và sổ Antigravity. Thân request sau đó bị `_post_batch` chặn đúng, nên chỉ vi phạm phần "không đọc sớm".

**SPEC §6 bị vi phạm:** "Mỗi lần ghi sổ hay **tra email** cũng qua cổng này với vé của lượt, vì một lượt đọc có thể kéo dài qua lúc cờ đổi".

**Sửa:** đưa hàm `gate()` vào `account_context`, gọi trước mỗi nguồn tra; bị từ chối thì trả rỗng. Thêm test đổi cờ giữa vòng trạng thái và lúc tra.

### R4 (Required). Lỗi đọc tệp tạm thời bị coi là "sổ hỏng", xóa cả email lẫn lịch sử — mã đã lần, tần suất là nghi
**Vị trí:** `account_refs.py:106-110`, `:146-154`

**Ca hỏng:**
- `PermissionError` (chống virus, hoặc `os.replace` của tiến trình khác đang chạy) đi vào `except (OSError, ValueError): _rebuild_corrupt()`, rồi `_save()` **ghi đè** sổ tốt bằng sổ rỗng.
- Constructor trong `upload` không giữ `state_lock`. `desktop_setup` ghi sổ dưới lease `.Setup`, khác lease `.Refresh` của lượt gửi, nên hai bên có thể chạm nhau.

**Hậu quả:**
- Email của tài khoản không còn đăng nhập mất hẳn.
- Mọi phiên cũ thành chưa gắn ⟹ `cur_unattr > prev` ⟹ gửi lại tới 14 ngày. Máy chủ giữ mức chưa gắn lớn nhất nên các ngày đó `UNKNOWN` vĩnh viễn.
- Hướng này an toàn cho nhân viên nhưng làm hỏng mục đích gói.

**SPEC §6 bị vi phạm:** chỉ dựng lại khi "tệp sổ bị **hỏng**".

**Sửa:** `OSError` thì thử lại ngắn. Vẫn lỗi thì lượt này coi Codex là chưa gắn, không ghi tệp và không coi phần tăng là lý do gửi lại ngày đã xong. Chỉ dựng lại khi nội dung sai.

**Cùng loại, Optional:** `sqlite3.Error` khi đọc sổ Claude/Antigravity (`validation.py:967`, `:1009`) biến mọi lượt thành chưa gắn và cũng gây gửi lại 14 ngày.

### R5 (Required). Gắn lại bản cài: lỗi ghi giờ mất lịch sử bị nuốt — đã lần, xác suất thấp
**Vị trí:** `enrollment.py:1511-1514` (`except OSError: pass`)

**Ca hỏng:** ghi `ai-accounts.json` lỗi sau khi đã xóa `.runtime`, hàm vẫn ghi binding. Lần mở sau không có tệp ⟹ "sổ mới tinh, chưa mất gì". Phiên A mở 09:00 mà đã thấy B trước lúc gắn lại sẽ được gắn trọn cho A.

**SPEC §6 bị vi phạm:** "sổ mới **phải** có giờ mất lịch sử bằng giờ gắn lại".

**Sửa:** `raise EnrollmentError(6, "state_busy")` trước khi ghi binding, giống cách ngay phía trên xử `desktop-state.json`.

### R6 (Required nhỏ, hoặc điều phối duyệt lại GAP-47). Gửi lại không `accounts` mà HTML không ghi câu SPEC đòi — đã lần
**Vị trí:** `desktop_worker.py:912-918`, `report_html.py:1950-1953`

**Ca hỏng:** VD-35(a): lô đầu bị 403, dựng lại, gửi bản không `accounts` và được nhận. `any_accounts=False` ⟹ không có bảng, không có câu _không gửi thông tin tài khoản_.

**SPEC §6, dòng 4 bảng HTML:** "gửi lại bản không có `accounts` | ghi _không gửi thông tin tài khoản_ cho các ngày của lần gửi lại".

GAP-47 chỉ biện minh cho lượt 5A thuần. Nó cũng không nêu rằng ở chế độ 5B, bảng vẫn in token của lô 1 sau 409, trái VD-118 của SPEC-5A. Hai SPEC lệch nhau, coder chọn một bên mà không ghi.

**Sửa:** thêm dấu "đã dựng lại vì cờ" vào biên nhận và in bảng khi có dấu đó. Hỏi điều phối phần VD-118.

### R7 (Required nhỏ). `sentUnattributed` không ghi khi gửi không có `accounts` — đã lần
**Vị trí:** `be_uploader.py:790-794`, so ở `:711-714`

**SPEC §6 bị vi phạm:** "Lần gửi không có `accounts` ghi số chưa gắn bằng **toàn bộ** lượt".

**Ca hỏng:** sáng gửi có `accounts`, chưa gắn 1. Trưa cờ tắt, gửi 10 lượt không `accounts` (máy chủ giữ 10). Hôm sau cờ bật, dựng ra chưa gắn 2 > 1 ⟹ gửi lại vô ích một lần.

Không lặp vô hạn, không mất thông tin quan trọng. GAP-46 chỉ cần bỏ khóa rỗng; lý do đó không giải thích việc bỏ câu này.

**Sửa:** khi cặp đã có số cũ, hoặc lượt có dùng 5B, thì ghi `max(cũ, responses)`.

---

## B. Test và bằng chứng (Required)

### T1. VD-32c(a) bị đổi dữ liệu và kỳ vọng, không ghi GAP
**Vị trí:** `tests/test_accounts_backfill.py:278-324`

- SPEC cho 5 lượt, chỉ **sổ** có thêm dòng, kết quả "5 lượt chưa gắn". Test thêm **một lượt log thứ 6** và assert `responses == 6`.
- Theo mã, nếu dòng mới chỉ có trong sổ thì `accounts_by_match_key` chỉ tra khóa có trong log ⟹ không thấy email B ⟹ không mâu thuẫn, không gửi lại. Đúng nguyên văn VD thì mã **không** ra cột _Thì_.
- Đây là ca hai nghĩa: "các lượt mang hai email" là lượt trong log hay dòng trong sổ. PROMPT mục 0 cấm đổi dữ liệu ví dụ.
- **Cần điều phối chốt nghĩa.**

### T2. PROGRESS ghi 5 tên test không tồn tại ở `122b74428`
Đã so bằng `git grep`:
- `…VD_32b_U_quarantined_conflicted_and_workflow_excluded`
- `…VD_35b_C_mid_run_flag_off_rebuilds_remaining_batch`
- `…VD_37_C_top20_tiebreak_and_not_observable_empty_accounts`
- `…VD_38_U_book_wiped_on_forget_and_holder_change`
- `…VD_39_C_dry_run_masks_emails_and_no_email_leaks`

Bốn ca đầu có test tên khác. VD-39 `--dry-run` thì không có test đường thật (xem T3). Bảng "PASS" vì vậy không phải chép từ kết quả chạy; nên tự chạy lại các MUT.

Thêm nữa: sau commit cuối chỉ chạy lại 7 suite, không chạy trọn bộ như Điểm dừng 3.3 đòi.

### T3. VD thiếu assertion thật

| VD | Thiếu gì |
| --- | --- |
| VD-30 | Chỉ chạy `codex`; sổ Claude và Antigravity không bao giờ tới. Hàm chặn của hai sổ ném `AssertionError`, nhưng `collect_report_data` có `except Exception` (`report.py:920`) nên bị nuốt. "Từng đường đọc" chưa được kiểm |
| VD-33h | Đòi cả ba đường đọc. `desktop_codex_status.read_status` chỉ có ca đủ email (33c), không có ca thiếu email |
| Nối dây ba đường | Mọi test truyền thẳng `observe=book.note_codex`. Không test nào chứng minh `check_accounts`, `upload_main`, `local-report`, `be-upload` thật sự truyền observer. Vì vậy R1, R2 lọt |
| VD-33j | Khoảng còn lại xen `wsA-0`/`wsA-1`, không phải "đều của A". Phiên 09:30 chỉ `assertNotEqual(-inf)`; không có phiên 09:45, không có lượt 09:50 |
| VD-33d | Không có lượt 14/12, không quét hai lần; chỉ so `codex_cut` sau một lần dọn |
| VD-33l | Bản cài thứ hai trống, không có sổ VD-33 trước khi gắn lại |
| VD-35(b)(c) | Chỉ một lô; không assert `days` giữ ngày của lô đã nhận. (a) không kiểm HTML |
| VD-34, "chỉ có số của sổ cũ" | **Rỗng:** `legacy_ev_id` băm giờ `…+00:00`, còn `adapters` dùng `iso()` ra `…Z`. Dòng không bao giờ khớp nên bỏ `JOIN invocation_events` test vẫn xanh. `app_ev_id` (dòng 155) sai cùng kiểu |
| VD-39 | `redact_dry_run_outcome` chỉ gọi với dict dựng tay, không chạy `main(["be-upload","--dry-run"])`. Không kiểm `desktop.log`, `scheduled-upload-status.json` |

### T4. Hướng dẫn cho Owner sai so với SPEC
- **VD-41:** SPEC là người có seat ChatGPT chỉ dùng Codex bằng Gmail, nhập báo cáo hãng, chạy MF-5, trưởng phòng thấy số ngày. PROGRESS viết thành kiểm Antigravity. Ca nghiệp vụ chính sẽ không được chạy.
- **VD-40:** thiếu "đăng ký mới, lần gửi đầu tiên". Còn chỉ chạy `AICollector.Cli.exe be-upload`, trong khi EXE trả `unsupported_desktop_command_use_control_window`.

---

## C. Optional / Nit

1. **Optional, `be_uploader.py:685-686`.** `recheck` bị từ chối ⟹ `include_accounts=False` rồi chạy tiếp. Nếu từ chối chỉ tạm thời (nghi: đọc trạng thái lỗi thoáng qua), `_post_batch` lại cho qua và gửi thân không `accounts` dù phiên đã xác nhận ⟹ ngày đó chưa gắn vĩnh viễn. Nên đi nhánh dựng lại.
2. **Optional, `account_refs.py:253-257`.** Lần đọc bị bỏ im lặng khi `state_busy` hoặc lỗi ghi. Mất lần đọc B thì lượt B về A. Nên thử lại, hoặc coi Codex của lượt này là chưa gắn.
3. **Optional, `report_html.py:1932`.** Câu "Có gửi email tài khoản AI" hiện cả khi mọi `email` là `null` hoặc `accounts: []`. SPEC §12.1 khoản 8 nói theo "cờ bật" nên không sai chữ, nhưng sai sự thật với nhân viên.
4. **Optional.** Màn ghi danh (`desktop_panel.py:517-524`) không có câu nào về email. SPEC §6, §12.1 khoản 9 và PLAN U8 đòi câu này đổi theo cờ ở cả ba chỗ. `desktop_panel.py` không có trong diff, cũng không có GAP.
5. **Optional, `validation.py:969-975`.** Một `ref` Claude có email hợp lệ và email lệch mẫu máy chủ được coi là một email, không phải hai. Mâu thuẫn trong một nguồn cũng không loại `ref` đó ở nguồn Claude khác. Hai nghĩa, không ghi GAP.
6. **Optional.** Email Antigravity lệch mẫu ⟹ chưa gắn, trong khi câu chung của SPEC là gửi `email=null`. Chọn vậy an toàn, nhưng không ghi GAP.
7. **Optional, `collection_policy.py:788`.** PLAN: "khác giá trị **đang lưu** ⟹ rotate". Mã so với cờ **hiệu lực**. Hai bản 5A/5B dùng chung trạng thái thì mỗi lần 5B hỏi lại đều đổi `epoch`, làm hỏng lời đồng ý đang chờ. Không ghi GAP.
8. **Nit.** `UsageLedger.accounts_by_match_key` (`claude_usage.py:342`) không ai gọi, kể cả test. `post_hook` trong test VD-35b là mã chết. Dò chữ ký hàm bằng `inspect` ở `be_uploader.py:687` và `desktop_worker.py:699` chỉ phục vụ hàm giả.
9. **Nit, `claude_usage.py:235-241`.** Kiểm cột rồi `ALTER TABLE` ngoài giao dịch: hai tiến trình nâng cấp cùng lúc thì một bên lỗi "duplicate column" một lần.

---

## D. Đã soi, không thấy lỗi

- **`codex_cut`:** biên, bằng giờ, thiếu workspace, đổi workspace, vượt 1000 khoảng, giờ mất lịch sử.
- **Claude:** hai nơi băm dùng chung một hàm; khóa trùng, cách ly, workflow đều bị loại; token lấy từ log.
- **GAP-45:** công thức `agy_inv_event_id` khớp công thức lúc ghi sổ. Email lấy từ `events.email`; `agy-app` bị loại ở hai lớp.
- **Cờ:** `false`, thiếu, chuỗi, lệch `appliedSeq` đều không mở `AccountBook`.
- **403:** dùng chung bộ đếm một lần với 409; phiên không `ACTIVE` thì dừng; `days` được giữ.
- **Gửi lại:** cắt 20 trước khi chọn ngày; `REJECTED` giữ `ref`; checkpoint cũ đọc được; không có vòng gửi lại vô hạn sau khi được nhận.
- **Payload:** mẫu email và 254 ký tự trùng `openapi.json`; tổng không vượt; `NOT_OBSERVABLE` ra `[]`; ký tự ẩn bị loại.
- **Rò email:** không thấy ở exception, stdout, checkpoint hay trạng thái. `account_emails` bị bỏ trước khi render; HTML có thoát ký tự.
- **HTML mã 0, 6, 7, 401/403/422:** đúng bảng, trừ R6.
- **Test cũ:** không kỳ vọng nào bị sửa hay xóa; chỉ `be_fake.py` và `gate_fixture.py` được mở rộng.

---

## E. Phạm vi đọc

- **Đọc hết:** toàn bộ diff `ai_collector/`; `account_refs.py`; `upload()` và `_post_batch`; `upload_main`, `refresh_main`; `agy_invocation.py` tới hết phần đối soát; `Store.apply`; SPEC-DOT-5 §0, 1–4, 6, 7, 8.2, 8.3, 9–11; PLAN Phần 3; PROMPT; PROGRESS-DOT-5-TOOL; các tệp test 5B, trừ phần helper đầu tệp Claude, Codex, Antigravity và consent.
- **Đọc lướt:** `enrollment.py` (chỉ rebind, wipe, needs_rebind), `desktop_accounts.py`, `desktop_requests.py`, `desktop_setup.py`, `desktop_cli.py`, `report.py` phần cấu hình, `be_batch.py` phần cũ, tài liệu, SPEC-5A (chỉ §10.11 và nhóm VD-118).
- **Chưa kiểm:** không chạy test hay đột biến; bản EXE; `desktop.py` lúc chạy; mã máy chủ ngoài `openapi.json` và mã lỗi; tần suất thật của tranh chấp tệp ở R4; hành vi thật của Codex CLI khi tiếp tục phiên sau đổi tài khoản, hoặc khi đăng nhập bằng API key (khi đó không có `userId` nên không tính là lần đọc, theo đúng chữ SPEC).
