# Review đối kháng, Đợt 6 lát T (Tool-SEP)

- **SHA:** `be2790c2dee266c1739c9dcb983be70b460b710f`, base `c498ea6fbc230a83f43250e29c3a2f8c3e1532bb`.
- **Cách làm:** chỉ đọc. Đọc hết `T-src.diff`, `T-test.diff`, SPEC, PLAN, PROGRESS và code quanh các hàm bị đổi. Không chạy Python, test hay EXE. Tôi chưa chạy đột biến nào; mọi câu "đột biến sống/chết" dưới đây là suy từ đọc code.
- **Kết quả:** 0 Critical, 5 Required (1 lỗi logic, 1 lỗi tài liệu minh bạch, 3 lỗi test / quy trình / tệp), 10 Optional, 4 Nit, 4 FYI.

## Required

### R1. Claude: dòng không giải được che mất email đã biết, lô gửi đi có `email = null`

- **Chỗ:** `ai_collector/validation.py:1026-1042`, dùng tiếp ở `ai_collector/be_batch.py:142` và `ai_collector/report.py:606-628`.
- **Độ chắc:** chứng minh bằng đọc code.
- **Tình huống:**
  1. Admin đặt lại mật khẩu Windows của Lan sáng thứ Hai. Dòng Claude của thứ Sáu thành không giải được. Hôm nay Lan có dòng mới đọc được, cùng `ref`.
  2. Lượt gửi bù dựng lô cho thứ Sáu. `day_emails_by_day` = `{T6: {ref: None}, T2: {ref: 'lan@…'}}`.
  3. `_merge_accounts_for_day` lấy `day_emails[ref] if ref in day_emails else emails.get(ref)`. Khóa `ref` có mặt với giá trị `None`, nên thứ Sáu gửi `email: null` dù Tool đã biết email.
  4. `be_uploader` thêm `ref` vào `pending_sets` của ngày đó. Các lượt sau dựng lại vẫn ra `None`, nên `ref` chờ mãi. Bảng "đã gửi" trong HTML ghi _Chưa biết email_.
- **Cùng ngày cũng dính:** event khớp chỉ trúng dòng không giải được, còn dòng đọc được cùng `ref` không khớp event nào. Email có trong `raw_set` nhưng không được dùng.
- **`flat_emails` không cứu được:** `report.build_model` gặp `account_emails_by_day` thì `continue`, không gộp `account_emails` của Claude.
- **Câu SPEC bị vi phạm:** T2 khoản 4, _"Tài khoản có dòng mới hơn đọc được thì dùng email của dòng đó"_; VD-T2k _"đúng `ref` đó, 5 lượt, kèm email"_.
- **Vì sao test không bắt:** VD-T2k đặt cả 5 dòng trong cùng một ngày và gọi thẳng `_account_breakdown`.
- **Sửa:**
  - Sau vòng lặp, điền các ô `None` bằng email của dòng đọc được mới nhất cùng `ref`. `day_ref_raw_emails` đã chứa mọi ngày của `ref` đó; chỉ lấy ngày có đúng 1 email.
  - Chọn theo ngày lớn nhất, không theo thứ tự duyệt: `rows` sắp theo `id` là mã băm (`validation.py:872`).
  - Thêm VD hai ngày, đi qua `build_model` rồi `build_days_with_missing`.

### R2. `USER_GUIDE_VI.md:43` bỏ mất câu báo nhân viên rằng email được gửi lên máy chủ

- **Độ chắc:** chứng minh bằng diff.
- **Trước:** _"Email … được đọc và lưu tại máy trong mọi trường hợp, và chỉ được gửi lên máy chủ khi nhân viên đã xác nhận thông báo có nêu rõ điều đó"_.
- **Sau:** _"chỉ gửi **phần tổng hợp theo tài khoản** lên máy chủ khi … bật cờ gửi **định danh tài khoản**"_. Không còn chữ nào nói email được gửi.
- **Hậu quả:** đây là mục "Thông báo minh bạch cho nhân viên". Nhân viên đọc sẽ hiểu email không rời máy. `desktop_panel.py:132-146`, `QUICKSTART-TEST.md` và `WINDOWS-APP-VI.md` vẫn nói có, nên tài liệu mâu thuẫn nhau.
- **SPEC:** mục "Tài liệu" ghi _"**thêm** email được mã hóa thế nào"_, không phải thay câu cũ. Coder không ghi GAP.
- **Sửa:** trả lại nguyên câu cũ rồi nối phần mã hóa. Thêm một ý: báo cáo HTML trong `.runtime\reports` vẫn hiện email dạng thường.

### R3. Phần nối `purge_unselected`, `seal_stores`, `lock_runtime` vào app và worker gần như không có test

- **Độ chắc:** chứng minh bằng `grep` toàn bộ `tests/`.
- **`purge_unselected`:** production gọi ở 4 chỗ (`desktop.py:282`, `desktop_worker.py:903`, `desktop_worker.py:1186`, `__main__.py:618`). Test chỉ gọi thẳng hàm (`test_tool_data.py:265, 283`). Xóa cả 4 chỗ gọi thì không test nào khẳng định điều đó sẽ đỏ.
- **`seal_stores` ở app (`desktop.py:287`):** không test nào dựng `TrayApplication` với dữ liệu cũ rồi kiểm. Chỉ chỗ gọi ở `local-report` được che, và chỉ phần SQLite.
- **`lock_runtime`:** test chỉ kiểm nhánh `failed` (giả) ở app và CLI. Đổi thứ tự `lock_runtime` lên trước `claim_runtime` trong `TrayApplication.__init__` sẽ không bị bắt, vì VD-T1b thay `TrayApplication` bằng mock.
- **Các VD ghi "mở app" hoặc mức C nhưng chỉ chạy hàm bên trong:** VD-T1, T1d, T2c, T2d, T3d (vế hai), T3e.
- **Kịch bản EXE trong PROGRESS** chạy tay một lần, không phải test trong repo.
- **Sửa:** thêm một test dựng `TrayApplication` thật (mẫu có ở `tests/test_desktop_app.py:69`) với dữ liệu cũ, một công cụ đã bỏ chọn và quyền kế thừa. Thêm một test cho `refresh_main` và một cho `upload_main`.

### R4. Nhiều VD không chứng minh đúng kỳ vọng ghi trong SPEC, và PROGRESS không báo

- **VD-T2j:** SPEC đòi _"dựng lô, `accounts` giống hệt, kể cả `ref`"_, mức C. Test (`test_account_refs.py:334`) `import be_batch` nhưng không dùng, không dựng lô nào.
- **VD-T1b:** SPEC đòi _"không có tệp nào được tạo"_. Tên test có `without_creating_files` nhưng không có phép liệt kê tệp nào (`test_runtime_acl.py:124-175`).
- **VD-T1e:** thiếu ca một, gỡ cài đặt khi `R` đã khóa quyền. Bộ `test_desktop_uninstall_frozen.py` không nhắc tới quyền NTFS và bị bỏ qua khi thiếu ZIP.
- **VD-T2f:** SPEC đòi _"lượt kết thúc mã 0"_, mức C. Test không chạy lượt nào.
- **VD-T2h:** thiếu _"báo cáo ghi `snapshot_save_failed`"_; test chỉ kiểm `SealError` được ném. Vế "qua hook thật" gọi `InvocationLedger.handle`, không gọi `scripts.agy_invocation_hook.main`.
- **VD-T2:** `assertIn('600', html_text)` (`test_sealed_ledgers.py:649`) luôn đúng, vì CSS của báo cáo có `font-weight:600` (`report_html.py:1744` và nhiều dòng khác). Không có phép so "số tài khoản như trước khi mã hóa".
- **VD-T3k:** không có lượt CLI nào giữ khóa; test vá `refresh_lease` để ném `TimeoutError`. Đột biến "giữ khóa lúc lưu, nhả trước khi xóa" sẽ sống.
- **VD-T3b:** thiếu vế "đóng hộp" (`WM_CLOSE`).
- **Sửa:** bổ sung đúng các kỳ vọng trên. Với VD-T2, so số trong đúng thẻ tài khoản, không tìm chuỗi trong cả trang.

### R5. PROGRESS báo sai về đột biến; một kỳ vọng cũ bị xóa không ghi GAP; 7 tệp bị đổi kiểu xuống dòng

**a) Bảng MUT không phải bảng của SPEC.** PROGRESS ghi _"mọi đột biến đều chạy nguyên văn"_, nhưng nội dung đã khác:

| MUT | SPEC yêu cầu | PROGRESS ghi đã chạy |
| --- | --- | --- |
| T1 | giữ kế thừa / thêm quyền đọc cho `Users` | xóa lệnh `SetNamedSecurityInfoW`; bỏ kiểm `claim_runtime` |
| T2d | mã hóa lỗi thì ghi email thường | lỗi `convert` làm hỏng bước đọc |
| T2e | gộp theo nhãn / trộn trước khi giải nhãn | `open_text`, `reveal` văng `SealError` |
| T2f | coi là mâu thuẫn / coi là email khác khi tính `ref` | `SealError` chặn đếm lượt |
| T2g | bốn vế (so chuỗi nhãn, bỏ mục Codex, chép email cũ sang `events`, không dọn `sealed_label`) | dedup không coi bản không mở được là trùng |

Đọc code thì các test hiện có có vẻ bắt được phần lớn đột biến gốc, nhưng chưa ai chạy. Cần chạy lại đúng bảng SPEC.

**b) Kỳ vọng bị xóa.** Test cũ trong `test_desktop_agent_selection.py` có `assertEqual(set(retention.call_args.kwargs['providers']), {'antigravity'})`. Dòng này kiểm dọn hạn chỉ chạy theo công cụ của lượt, không liên quan Enterprise. Coder xóa nó và đổi `active_providers` từ `antigravity` sang `claude`. Tôi không thấy test nào khác kiểm `local-report` truyền đúng `providers`. SPEC T4 khoản 2: _"Test chung chỉ bỏ ca Enterprise, các ca khác giữ nguyên kỳ vọng"_. Sửa: đưa phép kiểm này trở lại thành test riêng.

**c) Đổi LF thành CRLF cả tệp.** Đếm byte `\r` trên blob ở hai SHA: base bằng 0, head bằng số dòng, ở:
- `ai_collector/__main__.py`
- `ai_collector/account_refs.py`
- `ai_collector/agy_account_usage.py`
- `ai_collector/agy_cli_account.py`
- `ai_collector/agy_invocation.py`
- `ai_collector/claude_usage.py`
- `ai_collector/codex_account_snapshots.py`

Tệp mới `ai_collector/runtime_acl.py` cũng là CRLF, trong khi `local_seal.py` và `tool_data.py` là LF. `.gitattributes` có `* -text`, ghi chú _"Keep files as committed (LF)"_. Hậu quả: `git blame` mất và dễ xung đột khi gộp với Đợt 5. Sửa: trả LF cho 8 tệp trước khi mở PR. (`validation.py` vốn đã CRLF ở base, không tính.)

## Optional (nên sửa)

**O1. Dòng trạng thái cũ không được xóa sau khi làm được.** `desktop.py:2306, 2342, 2346`. Đã chứng minh.
- Lần một Lan bấm _Có_ khi CLI đang chạy, hiện `collector_busy`. Lần hai thành công, nhưng dòng trạng thái vẫn báo bận.
- Tương tự, worker đã xóa nốt mà app vẫn hiện _"Còn dữ liệu cũ chưa xóa được"_ tới khi khởi động lại hoặc đổi trạng thái ghi danh.
- Sửa: truyền `kind='tool_data'` cho `_set_enrollment_status`, và xóa khi lần sau thành công, như `pause_save`, `hooks_uninstall`.

**O2. Bấm _Có_ không kiểm lại setup / login / hook đang bận.** `desktop.py:2357` chỉ kiểm `running`; `_select_agents` kiểm cả bốn. Hiện chỉ dựa vào nút bị mờ ở lần vẽ gần nhất. Khả năng thấp. Sửa: dùng chung một phép kiểm.

**O3. Lỗi mã hóa làm mất email của tài khoản khác.** `account_refs.py:239-243`. Đã chứng minh theo code; điều kiện hiếm.
- `_save` mã hóa lại mọi email mỗi lần ghi. Giải được nhưng mã hóa lỗi (ví dụ Windows không tạo được khóa chính mới) thì email của B, đang nằm yên dạng đã mã hóa, bị ghi đè thành `null` chỉ vì vừa đọc thấy A.
- SPEC T2 khoản 6 chỉ nói cho email đang ghi. Đây là chỗ đọc được hai nghĩa mà coder không ghi GAP.
- Sửa: giữ nguyên chuỗi `email_sealed` cũ của các `ref` không đổi.

**O4. `seal_stores` ghi "never raises" nhưng có thể ném lỗi.** `usage_retention.py:151, 169, 183`: `resolve()`, `exists()`, `iterdir()` nằm ngoài `try`. `TrayApplication.__init__` gọi trần, nên lỗi ở đây làm app không mở được. PLAN: _"không ném lỗi"_. Khả năng thấp.

**O5. Kết quả `seal_stores` bị bỏ qua, và tệp Codex hỏng giữ email mãi.** `desktop.py:287`, `__main__.py:651`. Đã chứng minh.
- `codex-account-snapshots.json` dạng cũ mà có một mục hỏng: `_read_snapshots` ném `ValueError` ở mọi lần. Email trong tệp nằm lại vĩnh viễn, tệp tạm `.tmp` cũng không bị xóa vì lệnh xóa đứng sau, và không có dòng log nào.
- Trái với "Xong khi: không tệp nào trong `R` … chứa email".
- Sửa: ghi tên tệp chưa xong vào `desktop.log`; đưa bước xóa tệp tạm lên trước hoặc vào `try` riêng; chốt cách xử lý tệp hỏng.

**O6. Báo cáo HTML còn sót mà không báo.** `tool_data.py:185-191`. Đã chứng minh. Tệp HTML đang bị giữ độc quyền làm `_fingerprint` trả `None`: không xóa, không vào `leftovers`, app vẫn gọi `forget_report()` và không hiện `tool_data_left`. SPEC T3 khoản 6: _"Còn tệp sót … ⟹ hiện mã `tool_data_left`"_. Sửa: `fp is None` khi tệp còn tồn tại thì thêm vào `leftovers`; làm tương tự với `info is None`.

**O7. Lưu ảnh chụp có thể bỏ mục Codex không giải được mà không có bản thay.** `codex_account_snapshots.py:302`. Khi ảnh chụp mới bị lọc vì cũ hơn `since` (`incoming` rỗng), mục cũ cùng `key` vẫn bị xóa. SPEC T2 khoản 4: _"tới khi … được thay bằng ảnh chụp mới"_. Rất hiếm. Sửa: chỉ loại khi `incoming` có phần tử.

**O8. `lock_runtime` không đọc lại quyền sau khi đặt.** `runtime_acl.py`, sau `_set_dacl`. Nghi ngờ, chưa kiểm. Nếu hệ tệp trả thành công mà không lưu quyền thì hàm trả `changed` ở mọi lần và không bao giờ cảnh báo, trái T1 khoản 4. Ngoài ra `ok` chỉ xét thư mục gốc `R`: nếu lần truyền quyền đầu bị ngắt giữa chừng thì tệp con có thể còn quyền cũ mà không được sửa lại. Sửa: gọi lại `_is_expected_dacl` sau khi đặt.

**O9. Thiếu số liệu ở "Kiểm khi làm".** PROGRESS không có: thời gian khóa quyền lần đầu khi `R` có Git kèm theo, và hook Antigravity có chạy cùng tài khoản Windows với app không. Lệnh khóa quyền chạy đồng bộ trên luồng giao diện, trước khi có biểu tượng khay, nên con số đầu có ý nghĩa.

**O10. Trùng lặp và sai lớp.**
- `_CODEX_TMP_RE`, `_BOOK_TMP_RE` khai báo hai nơi (`tool_data.py:14-15`, `usage_retention.py:132-133`).
- `_is_owned_dir`, `_is_owned_regular` làm lại `desktop_cleanup._directory`, `_regular` và `usage_retention._owned_file`.
- `_purge_codex_book` tự ghi cấu trúc `ai-accounts.json` thay vì qua một phương thức của `AccountBook`. PLAN T3 có `account_refs.py` và `desktop_cleanup.py` trong danh sách tệp sửa; coder dùng hàm riêng (`_report_records`, `_write_object`…) từ ngoài lớp và không ghi GAP.

## Nit

- **N1.** SPEC T1 khoản 4 _"in **một** dòng"_: `refresh_main` in một lần, rồi `local-report` lồng bên trong in thêm một lần (`_refresh_once` chép lại stderr). `be-upload` có thể thêm dòng nữa. Bộ đọc lỗi `_parse_cli_error` bỏ qua dòng này nên không hỏng chức năng.
- **N2.** `_TrayFiles.release` (`desktop.py`) xóa hai loại hộp cũ nhưng không xóa `_tool_purge_prompt`. Gỡ ghi danh khi hộp đang mở thì hộp hiện lại, dù dữ liệu đã bị xóa.
- **N3.** GAP-86 ghi `desktop_requests.run_with_grant`; hàm thật là `authorized_worker_main`.
- **N4.** `test_r2_r1_r2.py:100` dùng `if … is not None`, nên hộp hỏi không hiện thì test vẫn xanh. Nên khẳng định hộp phải có.

## FYI

- **F1. Cài lùi.** EXE cũ so email bằng chuỗi. Claude gửi lại một yêu cầu cũ thì `v1:…` khác email thường, dòng bị `quarantined = 1`, và số đó mất cả sau khi cài lại bản mới. SPEC chỉ nói phần theo tài khoản không dùng được.
- **F2. Hai tiến trình.** App mở lúc CLI đang giữ `.Refresh`: app bỏ qua bước xóa nhưng vẫn chạy `seal_stores` không có `.Refresh`. Nếu CLI xóa ảnh chụp Codex đúng giữa lúc app đọc và ghi lại, tệp hiện lại. Lượt sau xóa nốt.
- **F3. Câu chữ SPEC.** Hộp báo _"sẽ thử lại lần sau"_, nhưng T3 khoản 7 nói báo cáo HTML không được xóa lại ở các lần sau. Nếu chỉ còn sót HTML thì câu này sai. Cần Owner chốt.
- **F4. `_settle_waiting_slots`.** Lát T không gọi hàm này. `_select_agents` ở base cũng không gọi, và T không thêm chỗ nào hủy lượt đang chờ, nên tôi không coi là lỗi.

## Bảng VD

"Đủ" = kỳ vọng SPEC được kiểm. "Một phần" = chỉ hàm trong hoặc thiếu vế.

| VD | Test (`tests/…`) | Chứng minh thật? |
| --- | --- | --- |
| T1 | `test_runtime_acl.py:94` | Một phần: quyền và lần hai đúng; không mở app |
| T1b | `test_runtime_acl.py:124` | Một phần: thiếu "không tạo tệp"; app bị mock |
| T1c | `test_runtime_acl.py:177` | Đủ (dùng `--demo`) |
| T1d | `test_runtime_acl.py:228` | Một phần: chỉ gọi `lock_runtime` |
| T1e | `test_runtime_acl.py:245` | Một phần: thiếu gỡ cài đặt |
| T2 | `test_sealed_ledgers.py:558` | Một phần: quét byte và statusline tốt; `'600'` luôn đúng; hook không qua script thật |
| T2b | `test_local_seal.py:45` | Đủ |
| T2c | `test_sealed_ledgers.py:164`, `:652` | Một phần: dữ liệu tốt; không mở app; phần JSON không so tổng |
| T2d | `test_sealed_ledgers.py:216` | Một phần: khóa bằng kết nối cùng tiến trình; không mở app |
| T2e | `test_sealed_ledgers.py:239` | Đủ |
| T2f | `test_sealed_ledgers.py:276`, `test_account_refs.py:334`, `test_codex_retention.py:147` | Một phần: không chạy lượt, không kiểm mã 0 |
| T2g | `test_sealed_ledgers.py:311` | Đủ (mức U) |
| T2h | `test_sealed_ledgers.py:346`, `test_codex_retention.py:170`, `test_account_refs.py:334` | Một phần: thiếu `snapshot_save_failed`, hook thật |
| T2i | `test_sealed_ledgers.py:404` | Đủ |
| T2j | `test_account_refs.py:334` | **Không**: không dựng lô |
| T2k | `test_sealed_ledgers.py:437` | Một phần: chỉ một ngày, không dựng lô; lọt R1 |
| T2l | `test_codex_retention.py:147` | Đủ (mức U) |
| T2m | `test_sealed_ledgers.py:495` | Đủ |
| T2n | `test_sealed_ledgers.py:536` | Đủ về kết quả; gọi hai hàm, không chạy lượt |
| T3 | `test_tool_data.py:131` | Gần đủ: khóa và xóa thật; app dựng bằng `__new__`; `antigravity-invocation-usage.db` không được so byte |
| T3b | `test_tool_data.py:183` | Một phần: thiếu đóng hộp |
| T3c | `test_tool_data.py:205` | Đủ |
| T3d | `test_tool_data.py:228` | Một phần: vế một tốt; vế hai không mở lại app |
| T3e | `test_tool_data.py:271` | Một phần: gọi thẳng hàm |
| T3f | `test_tool_data.py:297` | Một phần: có chạy `local-report`; thiếu vế mở app |
| T3g | `test_tool_data.py:321` | Một phần: không có ca đối chứng rằng hook sẽ tạo tệp khi còn chọn |
| T3h | `test_tool_data.py:347` | Gần đủ: đi qua `validate`, không dựng lô |
| T3i | `test_tool_data.py:412` | Đủ |
| T3k | `test_tool_data.py:427` | Một phần: khóa bị giả |
| T4 | `test_desktop_agent_selection.py:186` | Đủ |

## Bảng MUT (theo nội dung gốc của SPEC, suy từ đọc code)

| MUT | Test hiện có bắt được? |
| --- | --- |
| T1 | Có, cả hai vế |
| T1b | Đặt quyền trước khi xác nhận chủ: có ở CLI và `refresh_main`; **không** ở app và `upload_main`. Theo junction: có (dạng `resolve()`) |
| T2 | Có vẻ có, nhờ quét byte trước khi `seal_stores` chạy. `invocations.email_before` và `email_after` nằm chung tệp nên cũng bị quét |
| T2b | Có |
| T2c | Có, cả hai vế (vế "chỉ công cụ của lượt" chỉ với SQLite) |
| T2d | Có |
| T2e | Có, cả hai vế |
| T2f | Có, cả hai vế (trong phạm vi một ngày) |
| T2g | Có, cả bốn vế |
| T3 | Có |
| T3b | Có |
| T3c | Có ở `local-report`; không ở app và worker |
| T3d | Có |
| T3e | Có nếu bỏ hẳn khóa; **không** nếu nhả khóa trước khi xóa |

## GAP coder nên ghi mà không ghi

- Xóa kỳ vọng `providers` (R5b).
- Đổi nội dung bảng MUT (R5a).
- VD-T2j, T2f, T2h, T1b, T1e làm thiếu vế (R4).
- Ghi `null` cho mọi email khi mã hóa lỗi, chỗ SPEC đọc được hai nghĩa (O3).
- Không đo thời gian khóa quyền, không trả lời hook chạy dưới tài khoản nào (O9).
- Thay câu minh bạch về gửi email (R2).

## Đã nghi và bác bỏ

- **`account_key` của Claude là băm email không khóa:** không, nó băm `account_uuid` và `organization`.
- **Nhãn đoán ngược được:** không, HMAC với khóa ngẫu nhiên riêng từng tệp.
- **`VACUUM` sót email trong WAL hoặc journal:** các sổ dùng chế độ journal mặc định; chỉ đặt `compacted = 1` sau khi cả `VACUUM` lẫn checkpoint xong; tắt giữa chừng thì lần sau làm lại.
- **Hai tiến trình tạo hai khóa nhãn:** `token` bắt buộc trong giao dịch ghi, các nơi gọi đều `BEGIN IMMEDIATE`.
- **Xóa nhầm công cụ còn chọn, hoặc theo công ty rút quyền:** `purge_unselected` chỉ dùng tệp lựa chọn ở trạng thái `ok`.
- **Xóa ra ngoài `R` qua liên kết:** bị chặn ở `_is_owned_dir`, `_is_owned_regular`.
- **Xóa làm mất dấu "đã gửi":** checkpoint nằm ở thư mục trạng thái, không bị đụng.
- **Khóa quyền chặn `SYSTEM`, tác vụ lịch hoặc trình gỡ:** ba chủ thể đều có toàn quyền; người dùng khác nhận `runtime_other_user`.
- **Bỏ _Có_/_Không_ làm ô chọn hiển thị sai:** `ControlPanel.update` đặt lại ô theo `self.agents` ở mỗi lần vẽ.
- **Câu trong hộp hỏi bị cắt:** ước tính bằng bảng bề rộng chữ, câu dài nhất 5 dòng, khoảng 100 px, khung 112 px. Chưa đo trên màn hình thật.
- **Khóa chéo giữa bộ nhận Claude và bước xóa:** bộ nhận được đóng trước khi lấy khóa trạng thái.
- **Cảnh báo ở stderr làm hỏng bộ đọc lỗi:** `_parse_cli_error` chỉ nhận dòng có `error`.
- **Mã hóa làm tệp vượt giới hạn kích thước:** 50 ảnh chụp và 1000 khoảng dùng còn cách xa 1 MB và 2 MB.
- **`read_while_replaced`:** `tool_data.py` dùng đúng. `_read_snapshots` không dùng nhưng lỗi chỉ khiến lần sau làm lại.
- **Còn sót mã Enterprise:** không còn trong `ai_collector/`. Chữ `enterprise` ở `provider_status.py` là tên gói cước; `spec.md:428` nói về Gemini.

## Chưa kiểm

- Chưa chạy test, đột biến hay EXE; các con số trong PROGRESS (2056 test, thời gian hook, mã SHA-256 của ZIP) chưa đối chiếu.
- Chưa thử quyền NTFS trên máy: ổ `exFAT`, truyền quyền bị ngắt, junction bên trong `R` (GAP-82 là lời coder).
- Chưa thử DPAPI khi đổi mật khẩu, hồ sơ roaming, hay đăng nhập bằng người dùng Windows khác.
- Chưa mở nội dung tệp ZIP tài liệu, chưa đọc `demo` và các test không đổi.
- Chưa kiểm phía máy chủ xử lý `email = null` thế nào ở R1.
- Chưa dò hết mọi nơi ghi trong thư mục trạng thái; chỉ `grep` theo `email` và `accounts`.
