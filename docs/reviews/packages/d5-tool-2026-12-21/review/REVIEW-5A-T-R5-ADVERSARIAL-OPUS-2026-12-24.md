# REVIEW ĐỐI KHÁNG — Tool-SEP R5 @ `f7ed757f1b18c768f3eed526f25f3c22dab82fa2`

**Cách làm.** Tôi chỉ đọc qua `git show`, `git diff`, `git grep`. Không chạy Python hay mã Tool, không sửa repo.
- **Thử ngoài mã Tool:** một script PowerShell gọi thẳng `MoveFileExW(p,p,REPLACE_EXISTING)` và `DeleteFileW` trên tệp giả ở thư mục nháp (Windows 10.0.26300).
- **Đọc thêm:** `.runtime/be-binding.json` của worktree coder (chỉ có đường dẫn và ID), nguồn stdlib Python 3.13, `credential-enrollment.service.ts` ở BE `origin/dev`.

**Nhãn.** **[LẦN HẾT]** là đã đi theo mã tới kết quả. **[NGHI]** là chưa đi hết. Tôi chưa chạy test hay đột biến nào, nên mọi kết luận về test là từ đọc mã.

**Kết quả:** 0 Critical, 8 Required, 7 Optional, 6 Nit.

---

## A. REQUIRED

### F-1. Test VD-73(b) không kiểm gì; PROGRESS ghi PASS là sai [LẦN HẾT]
- **Chỗ:** `tests/test_r5c_missing_vd73_and_mut68_69.py:102-142`. SPEC §10.6(6), VD-73(b).
- **Nguyên nhân gốc:** test đặt `env["AI_COLLECTOR_ROOT"]` (dòng 114), nhưng không mã nào đọc biến này. `git grep AI_COLLECTOR_ROOT f7ed757` chỉ ra đúng dòng test đó. `runtime.py::application_root()` lấy `Path(__file__).parents[1]`, nên hai tiến trình con chạy trên `.runtime` của **repo**, không phải `rt` tạm.
- **Nhánh `scheduled-run`:** test chỉ đòi `returncode != 0`. Trong worktree của coder, `be-binding.json` đang trỏ `…\temp\tmpfmz8q8q3`, khác `st`. `__main__.py:330-335` vì vậy trả `state_mismatch`, mã 2, trước khi nhìn tới `.closed`. Ở checkout không có binding thì ra `not_enrolled`, cũng mã 2.
- **Nhánh hook:** `if db_path.exists():` xét `rt` tạm, nơi hook không bao giờ ghi, nên `assertEqual(rows, 0)` không chạy. Mã thoát và stdout của hook không được kiểm.
- **Dù trỏ đúng `rt` vẫn không chứng minh được,** vì:
  - `verifiedAt = DEFAULT_NOW` (22/12), còn tiến trình con dùng đồng hồ thật, nên ra `verification_stale`;
  - payload không đúng dạng Antigravity (`session_id`, `model`, `cwd`);
  - không có ca đối chứng "không có `.closed` thì ghi được".
- **Rủi ro phá dữ liệu:** chạy bộ test ở `Code/Tool-SEP` (không có binding) với một đột biến MUT-58 kiểu "`.closed` đọc ra trạng thái cũ" thì:
  - `desktop_worker.py:777-781`: `needs_rebind(st, .runtime của repo)` trả True, rồi `_rebind_standalone` gọi `wipe_runtime(.runtime của repo)`;
  - thư mục đó đang có `antigravity-invocation-usage.db` 3,6 MB của Owner;
  - worktree của coder thoát nạn chỉ nhờ binding cũ gây `state_mismatch`.
- **Sửa:**
  - chép `ai_collector/` và `scripts/` vào `root` tạm rồi chạy từ đó;
  - dùng `verified_at=time.time()`, `verified_tick=monotonic_tick()`, payload đúng dạng;
  - có ca đối chứng dương;
  - so đúng `enrollment_closed`, và BE giả nhận 0 request.

### F-2. Phép thử `os.replace(p,p)` không bảo vệ được mã: tệp chỉ đọc lọt qua, có TOCTOU, và bước 3 nuốt lỗi xóa `.closed` rồi vẫn POST [LẦN HẾT; hành vi Windows đã đo]
- **Chỗ:** `enrollment.py:944-951` (thử), `:997-1008` (bước 3), `collection_policy.py:503-509` (`_write_state(clear_closed=True)` có `except OSError: pass`). SPEC §10.6(3), "để không mất mã ghi danh".
- **Kết quả đo:**

| Tình trạng tệp | đổi tên thành chính nó | xóa |
|---|---|---|
| đang mở, share None / Read / ReadWrite | lỗi 32 | lỗi 32 |
| đang mở, có share Delete (cả ba tổ hợp) | OK | OK, tên mất ngay |
| đang mở qua memory-map | lỗi 32 | lỗi 32 |
| **thuộc tính ReadOnly** | **OK** | **lỗi 5** |

  Vậy phép thử đúng với tệp đang bị mở, nhưng **sai với tệp chỉ đọc**.
- **Kịch bản A (chắc chắn xảy ra khi đủ điều kiện):**
  1. `.closed` hỏng và có thuộc tính ReadOnly; người dùng nhập mã mới.
  2. Bước 2 thử đổi tên: qua.
  3. Bước 3 ghi trạng thái mới; `unlink(.closed)` lỗi 5 bị nuốt.
  4. Bước 4 **POST**, BE tiêu một lượt mã.
  5. Bước 5: `_finish_step5` (`:494-496`) thấy `read_state` là None, ném `enrollment_closed`.
  6. Nhập lại cùng mã: bước 2 xóa token vừa nhận, sinh `install_key` mới, và vẫn kẹt.
  - Phía BE, khóa mới đi vào `consumeUse`; mã một lượt bị từ chối. Mã mất, còn BE có một credential sống mà máy không giữ.
- **Kịch bản B (TOCTOU):** bước 2 nhả `state.lock` ở `:960`, bước 3 lấy lại ở `:999`. Trình quét mở tệp trong khe này thì đi đúng các bước 3–6.
- **Vì sao test không bắt:** VD-84 giữ tệp suốt cả lần gọi, nên chỉ chứng minh phép thử, không chứng minh "không POST khi `.closed` còn".
- **Sửa:** trong bước 3, dưới khóa, sau khi ghi trạng thái mới thì bỏ ReadOnly, xóa `.closed`, và **bắt buộc** nó đã mất. Còn thì `state_write_failed`, không POST. Lúc đó `install_key` chưa gửi đi nên nhập lại an toàn. Phép đổi tên có thể giữ làm kiểm sớm.

### F-3. `.blocked` cũ khác ID làm _Gỡ_ bỏ qua toàn bộ việc dọn mà vẫn báo "Đã gỡ ghi danh", credential còn nguyên token [LẦN HẾT] — SPEC §10.6(2) sai
- **Chỗ:** `enrollment.py:1177-1183` (`switched`), `:1223-1230`; `desktop.py:630`.
- **SPEC** viết "chỉ tệp thường và `.blocked` mang ID khác mới nghĩa là đã có lần ghi danh khác". `.blocked` cũng có thể là tệp sót, vì `_write_state` (`collection_policy.py:497-502`) nuốt lỗi xóa nó.
- **Kịch bản:**
  1. Tệp trạng thái của A có thuộc tính ReadOnly. BE trả `STOPPED`; ghi đè lỗi nên `_block_state_on_disk_full` đổi tên nó thành `.blocked`, vẫn ReadOnly. (Cách khác: `.blocked` bị một chương trình giữ.)
  2. Máy chuyển sang B bằng mã mới. Mọi lần xóa `.blocked` của A đều lỗi và bị nuốt. B `ACTIVE`, `.blocked` của A còn.
  3. B bấm _Gỡ_: tệp thường ghi `CLOSED`. Lúc kiểm lại, `.blocked` mang ID A khác `target_eid`, nên `switched = True`. **Không xóa gì trong thư mục trạng thái.**
  4. Mã vẫn xóa binding và trả `clearedState: True`; màn hình hiện _Đã gỡ ghi danh…_.
- **Kết quả sai:** `be-credential.json` của B còn token. Cổng vẫn đóng nhờ `CLOSED`, nên không thu tiếp. Nhưng:
  - bấm _Gỡ_ lần nữa: không còn binding nên không bao giờ dọn;
  - gỡ cài đặt: mất binding mà `B` mặc định còn credential, ra `credential_failed` mãi, trừ khi ghi danh mới.
- **Tái hiện:** `setup_gate(B)`; ghi `.blocked` với `enrollmentId` A; đặt ReadOnly hoặc giữ mở; gọi `forget_device`.
- **Sửa SPEC và mã:** tệp thường đọc được và trùng ID thì `.blocked` khác ID là sót, dọn luôn. Chỉ xét `.blocked` khi không có tệp thường. `switched = True` không được trả `clearedState: True` hay hiện "Đã gỡ".

### F-4. `.closed` cũ bị giữ: R5 xóa tệp thường trước, nên lần _Gỡ_ hai không dọn nổi mà vẫn báo xong; bộ gỡ báo nhầm "bản cài khác" [LẦN HẾT] — thứ tự trong §10.6(2) tự gây lỗi
- **Chỗ:** `enrollment.py:1210-1218`, `:1107-1120`; `desktop_uninstall.py:404-413`. VD-83.
- **Kịch bản:** B `ACTIVE`, còn `.closed` của A, đang bị giữ.
  1. _Gỡ_ lần 1: credential và tệp thường xóa xong; `.closed` lỗi, ra `state_write_failed`. Màn hình _Chưa gỡ xong. Bấm… lần nữa_.
  2. Giờ chỉ còn `.closed` của A, nên `read_state` trả `CLOSED` với ID **A**, trong khi binding là B.
  3. _Gỡ_ lần 2 (tệp đã nhả): `matches_state = False`, chỉ dọn `R`, báo _Đã gỡ_, `.closed` ở lại. Trái VD-83 ("chỉ còn tệp khóa").
  4. Nếu gỡ cài đặt thay vì bấm lần 2: `other_by_state` đúng, ra cảnh báo sai `credential_of_other_installation`, và `.closed` ở lại.
  - Mất điện giữa hai lần xóa cũng ra trạng thái ở bước 2.
- **Hậu quả:** không lộ dữ liệu; mã mới vẫn vào được.
- **Sửa:** `.closed` **khác** ID thì xóa **trước** tệp thường. Chỉ `.closed` cùng ID mới xóa sau cùng.

### F-5. `forget_device` đi dọn khi chưa có dấu đóng bền; hoặc báo thành công khi không xác định được [LẦN HẾT theo mã; xác suất thấp vì cần tệp bị mở độc quyền không cho đọc]
Ba đường, cùng gốc: lỗi đọc tạm thời bị coi như kết luận.
- **(a)** `enrollment.py:1151-1153`: dấu hỏng thì bỏ hẳn `close_enrollment`.
  - Cho `.closed` cũ của A đọc được nhưng đang bị giữ độc quyền; tệp thường B `ACTIVE`; credential bị giữ.
  - _Gỡ_ ra `state_write_failed`, tệp thường vẫn `ACTIVE`, chưa ai ghi `CLOSED`.
  - Tệp được nhả: `.closed` của A thành dấu cũ và bị bỏ qua, **cổng mở lại, máy thu tiếp** sau khi người dùng đã bấm _Gỡ_.
- **(b)** `:1155` bỏ qua giá trị trả về của `close_enrollment`.
  - Tệp thường không đọc được lúc đó, credential đọc được và trùng ID: `matches_state = True`.
  - `close_enrollment` thấy `doc is None`, trả `False` (`:291-293`), không đóng và **không hủy vé ở broker**.
  - Credential bị giữ: `state_write_failed`, `lock_failed=False`, cờ không bật. Nhả ra thì `ACTIVE` lại.
- **(c)** `:1072-1148`: binding không đọc được lúc bấm (`read_binding` trả `invalid` cả khi `OSError`).
  - `matches_state = False`, chỉ dọn `R`, trả `forgotten: True`. `desktop.py:630` hiện _Đã gỡ ghi danh_ vì không xét `clearedState`.
  - `B` vẫn `ACTIVE`, credential còn. Đọc lại được, hoặc mở lại app (`needs_rebind`), thì thu tiếp.
- **Sửa:**
  - Nhánh dấu hỏng: vẫn thử ghi `CLOSED` vào tệp thường dưới khóa, để nguyên `.closed`.
  - `close_enrollment` trả False mà credential còn: coi là chưa khóa được, theo bảng §10.5(2).
  - Binding `invalid`: lỗi, không báo thành công.
  - `clearedState: False` mà thư mục còn credential: không dùng câu "Đã gỡ ghi danh".

### F-6. Cờ `_forget_halted` không tắt khi lần gỡ sau đã đóng được nhưng dọn lỗi [LẦN HẾT; có từ R4]
- **Chỗ:** `desktop.py:627` là chỗ duy nhất tắt cờ, chỉ trên đường thành công; `:640-654` không tắt. SPEC §10.5(2): hàng 1 của bảng "Ghi được `CLOSED`… ⟹ tắt", và "Lần gỡ sau đóng được ⟹ xóa cờ, mọi việc chạy lại".
- **Kịch bản:** lần 1 không ghi, không đổi tên, không xóa được: cờ bật. Đĩa ghi được lại, credential vẫn bị giữ. Lần 2 ghi được `CLOSED`, credential xóa lỗi: `lock_failed=False`, vào nhánh `elif`, cờ **vẫn bật**.
- **Kết quả sai:** credential được nhả, người mới nhập mã, `enroll()` (`:517`) từ chối ngay. `_default_enrollment_status` (`:455`) vẫn sẵn câu _Chưa khóa được việc thu…_ dù đã khóa. `WipeIncomplete` sau khi đã đóng cũng vậy.
- VD-74 chỉ thử lần hai thành công hoàn toàn, nên không bắt.

### F-7. Câu trên màn hình: BG-05 chỉ sửa ở `forget()`, không sửa ở `enroll()` [LẦN HẾT]
- **Chỗ:** `desktop.py:575-578` (`reason_label(err.reason)`). SPEC §10.6(4): **chỉ** hiện _Không ghi được tệp trạng thái…_ khi thật sự chưa đóng được mà credential đã xóa.
- **Kịch bản:** đúng tiền đề VD-82(a), nhưng credential **chưa** nhả. Trạng thái `CLOSED`, nhập mã mới: bước 2 ném `state_write_failed`, màn hình hiện _Không ghi được tệp trạng thái (có thể đĩa đầy…)_. Lần đầu của VD-84 cũng vậy. Phải là _Chưa gỡ xong…_.
- **Cùng loại, bên `forget()`:**
  - `StateBusy` ở lần lấy khóa thứ ba (`enrollment.py:1221`), khi đã `CLOSED`, ra câu "bận".
  - Upload state bị giữ: `close_enrollment:312-320` đặt `lock_failed=True` cả khi credential **đã xóa** và chỉ `be-upload-state.json` còn. Màn hình nói _Chưa khóa được việc thu_ và bật cờ. Bảng §10.5(2) hàng 2 xét theo credential, nên phải **tắt** cờ.
- **Test:** không test nào kiểm câu _Không ghi được…_ (nửa sau khoản 4). `git grep "Không ghi được" -- tests` rỗng.

### F-8. GAP-25 kết luận sai; 10 ca EXE vẫn đỏ dù dựng được mà không nới HTTPS [LẦN HẾT theo stdlib; chưa chạy trên EXE]
- PROGRESS viết "không thể nối BE giả" và "chứng chỉ tự ký bị `urllib` từ chối". Ý sau chỉ đúng khi chứng chỉ **không được tin**.
- **Hai điểm sai:**
  - `be_client.py:52` dùng `build_opener(...)` không truyền context, nên là context mặc định. `ssl.load_default_certs` trên Windows nạp kho `CA` và `ROOT`, **rồi** gọi `set_default_verify_paths()`, hàm này theo `SSL_CERT_FILE`.
  - `check_base_url` nhận `https://127.0.0.1:<cổng>/api/v1`; không cần sửa mã sản phẩm.
  - Ngoài ra EXE vẫn nhận `--allow-insecure-localhost` cho `be-enroll`, `be-session` (`desktop_cli.py` chuyển thẳng sang `__main__`), nên hai đường này kiểm được ngay bằng HTTP.
- Cách làm đề xuất ở mục E.

---

## B. OPTIONAL

- **O-1. Nhánh mới của `_classify_credential` rộng hơn SPEC** (`desktop_uninstall.py:383-402`). [LẦN HẾT]
  - Khoản 3 chỉ nói "credential **đã mất**". Mã không dùng `cred`, `cred_err` trong nhánh này, nên credential **không đọc được**, JSON hỏng, hay token cũ không ID đều thành `matching`. Trước R5, credential lỗi đọc và không có trạng thái thì ra `credential_failed`.
  - Giảm nhẹ: `forget_device` đọc lại ID, thấy ID khác thì chỉ dọn `R`. Chỉ xóa nhầm khi tệp không đọc được ở **cả hai** lần mà vẫn xóa được. Nên chỉ cho `matching` khi `credential_missing` hoặc ID trùng; `credential_unreadable` thì `credential_failed`.
  - Khóa trả về **đủ**, giống các nhánh khác. `doc = None` ở `other_installation` được `_credential_step:447` xử lý đúng.
- **O-2. SPEC: ngõ cụt khi các ID khác nhau.** `.closed` hỏng, tệp thường ID A, credential ID B: _Gỡ_ luôn ra `state_write_failed` với câu _Bấm Gỡ ghi danh lần nữa_, bấm bao nhiêu cũng vậy. R5 làm bộ gỡ cũng ra `credential_failed` (`:386-387`); trước đó nó đi nhánh `other_installation`. Lối ra duy nhất là có mã mới. Cần câu riêng ("báo IT") hoặc một lối ra.
- **O-3. Tệp chỉ đọc trong thư mục trạng thái.** `be_credential.forget` và các lần xóa ở `enrollment.py:1190-1218` không bỏ ReadOnly, dù `wipe_runtime` và binding có làm. Credential, `.blocked` hay `.closed` ReadOnly thì _Gỡ_ không bao giờ xong.
- **O-4. Tệp tạm có thể chứa token.** `enrollment.py:1204-1207` nuốt lỗi của `_remove_be_temps`. `.be-credential.json.*.tmp` sót sau mất điện chứa token; nếu bị giữ thì vẫn báo "Đã gỡ". Nên tính vào `cleanup_failed`.
- **O-5. Binding xóa lỗi sau khi đã dọn sạch** (`:1223-1229`). `OSError` ra câu _Không ghi được tệp trạng thái_ dù đã đóng và dọn xong. Gỡ cài đặt lúc này ra `credential_failed` (đúng VD-38(e)), phải bấm _Gỡ_ thêm lần nữa.
- **O-6. _Gỡ_ ở `R` không khớp binding rồi mở lại app.** Binding bị xóa, `needs_rebind` thấy `B` mặc định `ACTIVE` nên tự gắn lại và thu tiếp. Đúng chữ §3.3, nhưng ngược nguyên tắc "bấm Gỡ là thôi thu". App thường tự gắn lại lúc mở, nên chủ yếu gặp qua `be-forget` hoặc khi lần gắn lại trước lỗi.
- **O-7. Test để rác vào `.runtime` của worktree.** Hiện có binding trỏ thư mục tạm, và `desktop-consents.json` ghi lúc 05:53:46Z ngày 24/12. Chính binding rác này che F-1. [NGHI: chưa lần ra test nào ghi]

## C. NIT

- **N-1.** Commit CRLF đổi **129** tệp, SPEC ghi 108. 21 tệp dư vốn đã CRLF ở `4b75612c`. Không đổi nội dung khi bỏ qua CR; `tests/fixtures` không khác gì so với `4b75612c`.
- **N-2.** `_disk_full_locked_cred_forget` (r5c:73-80) có docstring "click Forget via WM_COMMAND" nhưng gọi thẳng `app.forget()`.
- **N-3.** `tearDownClass` của bộ EXE thêm `ignore_cleanup_errors=True`: che việc tiến trình EXE còn sống giữ tệp. SPEC không yêu cầu.
- **N-4.** VD-82(b), (c) kiểm `_default_enrollment_status()`, không kiểm chữ thật trên panel.
- **N-5.** VD-82(c) gỡ với credential có ID rồi mới đổi sang token cũ; chưa thử bấm _Gỡ_ khi đã là token cũ.
- **N-6.** PROGRESS chỉ ghi VD-82(a) đỏ cho MUT-67(1), SPEC đòi (a), (b), (c). Đọc mã thì (b), (c) cũng sẽ đỏ, nhưng chưa có bằng chứng chạy.

`GetDlgItem in (None, 0)` **không** phải nới kỳ vọng: `restype = HWND` trả `None` cho NULL, và SPEC §10.6(7) cho phép.

---

## D. Đã soi

**Tổ hợp tệp**

| Tình huống | Kết quả |
|---|---|
| Ghi được `CLOSED`, credential / upload / `.blocked` bị giữ | Đúng: tệp thường và `.closed` đều còn |
| Credential xóa xong, tệp thường `CLOSED` bị giữ | Đúng: còn đóng. Nhập mã mới mà tệp vẫn giữ thì bước 3 lỗi **trước** POST |
| Tệp thường xóa xong, `.closed` cùng ID bị giữ | Đúng: đọc ra `CLOSED`, lần 2 dọn được |
| Như trên, `.closed` hỏng | Đúng: lần 2 dùng ID của binding |
| Như trên, `.closed` khác ID | **F-4** |
| Tệp thường `ACTIVE`, `.closed` cùng ID | Đúng: tệp thường xóa trước, `.closed` sau cùng |
| `.closed` hỏng thật, tệp thường `ACTIVE`, credential bị giữ | Đúng: vẫn từ chối; hở khi "hỏng" chỉ là tạm thời (**F-5a**) |
| `.blocked` khác ID | **F-3** |
| Mất điện sau khi dọn sạch, trước khi xóa binding | _Gỡ_ lại được; gỡ cài đặt ra `credential_failed` (O-5) |
| Mất điện giữa bước 3 (credential mới, trạng thái `CLOSED` cũ) | Đúng: chưa POST, lần sau vào bước 2 |

- **`switched` bỏ qua `.closed` có xóa nhầm credential của lần khác không:** không tìm được đường. `forget_device`, `enroll_device`, `rebind` đều giữ khóa toàn người dùng (app khay, `.Setup`, `.Refresh`), và lần phân loại đầu đã chặn `.closed` khác ID. Ca duy nhất credential khác ID bị xóa là credential chờ, chưa POST, nên vô hại.
- **Đường gửi:** `verify_now`, `apply_session`, `confirm_credential_kind`, `read_session`, `_post_days`, hook đều từ chối khi `CLOSED` hoặc dấu hỏng.

**Test R5c còn lại**

| Test | Đánh giá |
|---|---|
| VD-73 (i) | Chặn đúng điểm trước khóa; "tiến trình khác" chỉ là luồng khác |
| VD-73 (l), (q), (r2) | Kiểm đúng ca |
| VD-73 (o) | Nút thật; `_TrayFiles.release` chỉ hủy `active_grant`, nên `assertNotIn` thật sự bắt `cancel_enrollment` |
| MUT-68 (2)–(8), MUT-69 (1), (2) | Kỳ vọng khớp tên. MUT-69(2) phần `uninstall()` dùng hàm rỗng; giá trị nằm ở lần gọi thẳng `_credential_step` |
| MUT-68 (1) | Chỉ thử `.closed` hợp lệ, chưa thử dấu **hỏng** xuất hiện khi đang chờ khóa |
| VD-73 (k), (p), (s) (từ R4, ngoài khoản 6) | Yếu hơn §10.5: gọi thẳng `apply_session`, `_write_state`, `close_enrollment`; không có tiến trình khác, hai bản cài, hay nút _Gỡ_ |

---

## E. Đề xuất cho GAP-25 (không đổi mã sản phẩm)

1. **CA và chứng chỉ thử.** Python 3.13 bật `VERIFY_X509_STRICT`, nên cần đủ phần mở rộng:
   - CA: `basicConstraints=critical,CA:TRUE`, `keyUsage=critical,keyCertSign`, có SKI;
   - máy chủ: SAN `IP:127.0.0.1`, có AKI, `serverAuth`.
   - Sinh lúc chạy bằng `openssl` (Git for Windows có sẵn), không commit khóa.
2. **BE giả:** bọc socket của `FakeBe` bằng `SSLContext(PROTOCOL_TLS_SERVER)`.
3. **Chỉ đặt `SSL_CERT_FILE=<ca.pem>` trong `cls.env`** của tiến trình EXE, **trước** khi khởi động: `_OPENER` tạo context lúc import. Tiến trình con thừa hưởng biến này. **Không** cài CA vào kho Windows của Owner.
4. `_enroll_gate(base_url='https://127.0.0.1:<cổng>/api/v1')`, script đủ `GET /device-session`, `POST /ai-usage-batches`.
5. **Ca âm bắt buộc:** cùng máy chủ, bỏ `SSL_CERT_FILE`, EXE phải `retry_later` và BE giả nhận 0 request; thêm ca SAN sai tên. Hai ca này chứng minh HTTPS không bị nới.

Nên thử nhanh một ca trước khi sửa cả 10: tôi chưa chạy với OpenSSL đóng gói trong EXE, và chưa xác nhận mạng là nguyên nhân duy nhất của cả 10 ca đỏ.

---

## F. Đối chiếu §10.6

| Khoản | Kết luận | Tệp:dòng |
|---|---|---|
| 1. Giữ tệp mang dấu đóng | **Đúng** ở luồng chính; hở khi chưa từng ghi được dấu đóng (F-5) | `enrollment.py:1184-1218` |
| 2. `.closed` cũ không chặn dọn | **Đúng chữ** ở luồng thường (VD-83); **SPEC sai** hai chỗ: thứ tự xóa (F-4), coi `.blocked` là bằng chứng (F-3) | `enrollment.py:1177-1183, 1210-1218` |
| 3a. Kiểm `.closed` trước POST | **Đúng chữ, không đạt mục đích** (F-2) | `enrollment.py:944-951, 997-1008`; `collection_policy.py:503-509` |
| 3b. Bộ gỡ nhận dấu hỏng | **Đúng** ca VD-85; rộng hơn SPEC (O-1); ngõ cụt khi nhiều ID (O-2) | `desktop_uninstall.py:383-402` |
| 4. Câu màn hình | **Lệch**: `enroll()` chưa sửa, upload state bị giữ báo sai (F-7) | `desktop.py:575-578, 648-650`; `enrollment.py:312-320` |
| 5. Kết thúc dòng | **Đúng**, dư 21 tệp (N-1) | commit `9691d76` |
| 6. Test còn thiếu | **Lệch**: (b) không kiểm gì (F-1); (i), (l), (o), (q), (r2) có và đúng ca | `test_r5c…:102-315` |
| 7. Bản EXE | **Đúng một phần**: có fixture và GAP, nhưng lý do GAP sai (F-8) | `test_desktop_frozen.py:141-165` |

## G. Chưa soi

- Chưa chạy test, đột biến, bản EXE. Các con số 1760 test, 7/17 EXE, 28/28 đột biến là lời khai của coder.
- Chưa đọc kỹ `desktop_panel.py`, `claude_otel*.py`, thân `install_agy_invocation_hooks.py`, `desktop_uninstall_launcher.py`, `desktop_uninstall_ui.py`.
- Chưa soi lại các khoản R4 ngoài đường gỡ / ghi danh (§10.5 khoản 4–13).
- Chưa thử hành vi share trên ổ mạng, ReFS hay Windows 10 cũ; phép đo chỉ trên máy này.
- Ngoài repo tôi chỉ tạo tệp nháp: thư mục scratchpad, và ba danh sách tên tệp `/tmp/a`, `/tmp/b`, `/tmp/c` của Git Bash.