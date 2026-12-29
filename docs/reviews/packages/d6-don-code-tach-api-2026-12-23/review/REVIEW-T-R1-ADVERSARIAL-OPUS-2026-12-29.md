# Review đối kháng, Đợt 6 lát T, lượt sửa R1 (Tool-SEP)

## Checklist 16 dòng

Báo cáo này là đầu vào phản biện, **không** kết luận Đạt. Dòng `[-]` ghi "điều phối làm" là phần tôi không được giao hoặc bị cấm chạy.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [-] | Chỉ đọc `doubt-driven-development`; các skill còn lại điều phối đọc |
| 2 | Nhánh, base, SHA cuối | [x] | `feat/d6-tool-local-data`, `be2790c` tới `f4ae070406c5538faf7acf86a447cf374eefa1ca`; `git diff --stat --ignore-space-at-eol`: 14 tệp, +836/-59 |
| 3 | Đọc toàn bộ diff mã | [x] | Hết diff `ai_collector/` của lượt R1; đọc thêm mã quanh các hàm bị đổi |
| 4 | Diff test, kỳ vọng bị sửa | [x] | Hết diff `tests/`. Chỉ VD-T2 bỏ hai phép tìm chuỗi `600`, `125`, thay bằng so trong thẻ (C4 yêu cầu) |
| 5 | Đối chiếu SPEC, PLAN, GAP | [x] | Bảng "Kiểm theo mục C"; chỗ thiếu GAP ở R1, R3, R5 |
| 6 | Kiến trúc | [-] | Chỉ xét chiều phụ thuộc module (N8); chưa đọc `ARCHITECTURE.md` của Tool |
| 7 | Migration | [-] | Không có |
| 8 | Production wiring | [x] | `git grep` nơi gọi `seal_stores`, `purge_unselected`, `lock_runtime`: app, worker, `local-report` |
| 9 | Bảo mật, dữ liệu | [x] | Log, tệp tạm, HTML, ACL: R4, F1, F2 |
| 10 | Tự chạy từ 5 đột biến | [-] | Bị cấm chạy mã; đề nghị 6 đột biến ở cuối, điều phối làm |
| 11 | CI, nightly | [-] | Tool không push, chưa có CI; điều phối làm |
| 12 | Phản biện độc lập | [x] | Chính báo cáo này (1 subagent Opus); chưa chạy chéo khác hãng |
| 13 | Tra mã đúng SHA | [x] | `git show`, `git grep` trên `f4ae070` |
| 14 | Lưu nguyên văn | [-] | Đã ở `.dev/docs`; chép vào `packages/` do điều phối làm |
| 15 | Báo cáo trung thực | [x] | Mục "Chưa kiểm được" |
| 16 | Sau merge | [-] | Chưa merge |

- **SHA:** `f4ae070`, so với `be2790c` (lượt trước) và `c498ea6` (base).
- **Cách làm:** chỉ đọc bằng `git show` / `git diff`. Không chạy Python, test, EXE hay đột biến. Câu "sống / đỏ" về đột biến là suy từ đọc mã, trừ chỗ trích PROGRESS.
- **Skill đã đọc:** `doubt-driven-development`. Không có phản biện khác hãng (phiên không tương tác).
- **Kết quả:** 0 Critical, 5 Required, 9 Nit, 5 FYI.

## Required

### R1. C7: vế đầu của MUT-T2g không phải đột biến của SPEC, nhưng PROGRESS ghi "đúng chữ"

- **Chỗ:** `be-integration/PROGRESS-D6-T.md`, bảng MUT, dòng _so tài khoản trước và sau bằng chuỗi nhãn_. Mã: `ai_collector/agy_invocation.py:262-270`.
- **SPEC:** so tài khoản trước và sau bằng **chuỗi nhãn**, test phải bắt là **VD-T2m**.
- **PROGRESS ghi:** VD-T2m **không** bắt; VD-T2i đỏ `40 != 100`, VD-T2 đỏ `0 != 1`.
- **Vì sao sai:** mã hiện nay là `before_email = reveal(before)` rồi `before_email == who['email']`. Đột biến đúng chữ là so hai nhãn, `before == after_tok`:

  | Test | `before` | `after_tok` | Đột biến đúng chữ | PROGRESS ghi |
  | --- | --- | --- | --- | --- |
  | VD-T2m | `lan@congty.vn` (dạng cũ) | `v1:…` | khác nhau ⟹ **đỏ** | xanh |
  | VD-T2i, VD-T2 | `v1:X` | `v1:X` (cùng sổ, cùng khóa) | bằng nhau ⟹ **xanh** | đỏ |

  Kết quả ngược hẳn. Nó chỉ khớp với một đột biến khác: so nhãn thô với email thường, `before == who['email']`.
- **Hậu quả:** không có lỗ hổng test (VD-T2m nhiều khả năng bắt được), nhưng bảng C7 lại báo sai đúng điều lượt này phải sửa. Ghi chú _"VD-T2m đơn lẻ không bắt"_ cũng sai. Nếu coder tin là đúng thì luật cứng 8 đòi bổ sung test và luật cứng 1 đòi ghi GAP; cả hai đều không có.
- **Sửa:** chạy lại đột biến Đ1 ở cuối báo cáo, sửa dòng bảng.
- **Độ chắc:** cao.

### R2. C6: dòng `tool_data_left` không tự xóa khi lượt thu đã dọn xong, và bị xóa nhầm khi vẫn còn sót

- **Chỗ:** `ai_collector/desktop.py:283, 2344-2348`.
- **Bằng chứng:** cả tệp chỉ có một nơi xóa loại `tool_data_left`:

  ```python
  elif getattr(self, '_enrollment_status_kind', None) == 'tool_data_left':
      self._set_enrollment_status('')
  ```

  Nơi này nằm trong `if purge_targets or purge_reports:` của `_commit_agent_selection`.
- **Kịch bản a, không tự xóa:** sổ Claude đang bị giữ. Lan bỏ Claude, chọn _Có_ ⟹ hiện `tool_data_left`. Lượt thu kế tiếp (tiến trình con) gọi `purge_unselected` và xóa được tệp. App không biết, vẫn hiện _"Còn dữ liệu cũ chưa xóa được…"_ tới khi khởi động lại, đổi ghi danh, có trạng thái khác ghi đè, hoặc bỏ thêm một công cụ còn dữ liệu. Lượt review trước đã nêu đúng ca này ở O1; C6 yêu cầu _"tự xóa khi lần sau làm được"_. Bỏ công cụ không có dữ liệu cũng không xóa, vì `purge_targets=()`.
- **Kịch bản b, xóa nhầm:** Claude còn sót và đang hiện `tool_data_left`. Lan bỏ tiếp Antigravity, chọn _Có_, xóa sạch. `purge_targets` chỉ có `agy`, `leftovers` rỗng ⟹ dòng trạng thái mất, trong khi `claude-account-usage.db` vẫn còn. Trái SPEC T3 khoản 6.
- **Kịch bản c:** đang hiện `tool_data_left`, lần sau bận ⟹ `collector_busy` ghi đè; lần sau nữa thành công ⟹ xóa luôn, mất dấu phần còn sót.
- **Test không bắt:** `test_c6_1…` chỉ bỏ lại **cùng** một công cụ và vá `purge_tools`.
- **Sửa:** sau mỗi lượt (`_finish_run`) và sau mỗi lần commit, tính lại từ thực tế: còn công cụ không được chọn mà `has_data(...)` đúng thì giữ, không còn thì xóa. Báo cáo HTML còn sót phải theo dõi riêng, vì `has_data` không tính HTML. Thêm test cho a và b.
- **Độ chắc:** cao.

### R3. C6: bấm _Có_ trong lúc app tự kiểm hook thì bị bỏ qua, không lưu, không báo

- **Chỗ:** `ai_collector/desktop.py:2360-2364`; nhịp kiểm hook ở `_tick_hooks`, `desktop.py:2907-2946`.
- **Bằng chứng:**

  ```python
  self._tool_purge_prompt = None
  if (self.controller.snapshot()['running'] or self.setup.busy or self.login.busy
          or getattr(getattr(self, 'hooks', None), 'busy', False) ...):
      return
  ```

  `_tick_hooks` tự chạy `self.hooks.start()` khoảng 10 giây sau mỗi lần kiểm xong (`hook_next_check = time.monotonic()+10`) khi Antigravity được chọn và đã đồng ý hook. `HookTask.busy` đúng suốt lúc tiến trình con chạy, hạn tối đa 90 giây.
- **Kịch bản:** Lan chọn cả ba, bỏ dấu Claude, hộp hỏi mở. App bắt đầu kiểm hook nền; hộp vẫn mở và nút vẫn bấm được, vì `_render` chỉ hủy hộp khi `running` (`desktop.py:2164`) và `_sync_prompt_dialog` chỉ khóa nút theo `enr_busy`. Lan bấm _Có_ ⟹ hộp đóng, không lưu, không xóa, không có dòng báo hay log. Ô Claude hiện lại dấu chọn.
- **Đây là hành vi mới của R1:** ở `be2790c` chỉ kiểm `running`, nên ca này trước đây lưu và xóa được. SPEC T3 khoản 1: _Có_ ⟹ lưu lựa chọn, rồi xóa.
- **Lưu ý:** prompt C6 đòi đủ bốn điều kiện, nên coder làm đúng câu chữ. Phần thiếu là xử lý khi bận; đây là chỗ nên ghi GAP. `test_c6_5…` chỉ kiểm không lưu, không kiểm có báo.
- **Sửa (khuyến nghị):** `_tick_hooks` không bắt đầu kiểm nền khi hộp `tool_purge` đang mở. Vẫn bận lúc bấm _Có_ thì giữ hộp, hoặc hiện `collector_busy` với `kind` riêng.
- **Độ chắc:** cao về đường mã. Tần suất chưa đo, tùy thời gian một lần kiểm hook.

### R4. C6: hai số đo "Kiểm khi làm" chưa trả lời câu hỏi, và PROGRESS chứa định danh máy thật

- **Chỗ:** `be-integration/PROGRESS-D6-T.md:152-160`.
- **Đo khóa quyền sai đối tượng.** SPEC hỏi _"khi `R` có Git kèm theo (rất nhiều tệp)"_, tức bản Portable Git mà app giải nén vào `.runtime/desktop-git` (`desktop_setup.py:28-30`, `_bootstrap_git`). Coder đo trên một **kho Git giả** (`git init`, 50 tệp commit, tổng 76 tệp / 16 thư mục) và ghi `11.11 ms`. `lock_runtime` chạy đồng bộ trong `TrayApplication.__init__`, trước khi có biểu tượng khay, nên con số thật có ý nghĩa.
- **Tài khoản chạy hook là suy luận.** Phần "đo được" là tài khoản của phiên test, không phải của một hook do Antigravity gọi. Nên ghi rõ là chưa kiểm.
- **Định danh thật:** cùng đoạn ghi tên máy, tên người dùng Windows và SID đầy đủ. Luật cứng 7: không ghi dữ liệu thật vào tệp.
- **Sửa:** giải nén Portable Git, hoặc dựng cây có số tệp tương đương, vào `.runtime` tạm rồi đo lại. Xóa tên máy và SID; nhánh chưa push nên còn sửa được trong lịch sử trước khi mở PR.
- **Độ chắc:** cao.

### R5. Phiên bản và hồ sơ không nhất quán ở 1.5.13

- `ai_collector/runtime.py:7` là `1.5.13`, nhưng `docs/ghi-chu-thay-doi.md` **không có** mục 1.5.13; tệp này không đổi từ `be2790c`. Mục đầu vẫn ghi _"Windows 1.5.12"_ và _"Bản mới (`1.5.12`)"_. SPEC đòi ghi chú phát hành nêu rõ việc cài lùi cho bản được phát hành.
- Phần đầu `PROGRESS-D6-T.md` vẫn ghi _SHA code cuối_ `113d0cf`, `VERSION = "1.5.12"` và ZIP 1.5.12. Bảng commit dừng ở `113d0cf`.
- Bảng VD không có các test mới: `VD_T2k2`, `VD_T1b_real_tray…`, `VD_T1e_uninstall…`, `VD_T3k_real_child_process…`.
- Bảng GAP không thêm dòng nào cho R1, dù có R1, R3 ở trên.
- **Sửa:** thêm mục 1.5.13, cập nhật phần đầu, bảng commit, bảng VD, bảng GAP.
- **Độ chắc:** cao.

## Nit

- **N1. VD-T2j vẫn yếu** (`tests/test_account_refs.py:356-402`). `accounts_by_local_date` viết tay với `ref_a` cố định, nên vế _"kể cả `ref`"_ luôn đúng; chỉ email đi qua `AccountBook`. Không gọi `validation`, chỉ có Codex. Rủi ro thật nằm ở Antigravity, nơi `ref` tính **từ email đã giải nhãn** (`validation.py`, nhánh `ANTIGRAVITY_CLI`), chưa có phép so trước và sau khi chuyển. SPEC ghi mức C.
- **N2. Bảng MUT còn vế không đúng chữ hoặc thiếu:**
  - T2c vế _chỉ chuyển công cụ của lượt_ chạy bằng `_SEAL_SQLITE_STORES[:1]`, tức luôn chỉ Claude, không phải theo công cụ của lượt.
  - T2 chạy 6 đột biến theo **tệp**. PLAN đòi năm cột SQLite và hai tệp JSON; `events.email`, `email_before`, `email_after` bị gộp trong `agy_invocation.py`.
  - T2d chỉ có `claude_usage.py`; PLAN đòi cả phần SQLite còn lại và JSON.
  - T3b chỉ ghi dòng đỏ của `mode='missing'`, thiếu _hỏng_.
- **N3. Không test nào đổi email của cùng một `ref`** trong `AccountBook`. Phép so `cached[0] == plain` (`account_refs.py:247`) là thứ duy nhất ngăn việc ghi lại email cũ. Mã đúng, nhưng Đ2 sẽ sống.
- **N4. VD-T1b, phép "không tạo tệp" nhìn không tới trong `R`** (`tests/test_runtime_acl.py:135, 178`). Cả hai lần liệt kê đều chạy khi `R` chỉ cho `SYSTEM`, nên `rglob` chỉ thấy `.runtime`. Nên so lại sau khi trả quyền.
- **N5. Khẳng định luôn đúng ở test nối app** (`tests/test_tool_data.py`, `test_wiring_tray_startup…`): `assertNotIn(b'lan@congty.vn', ai-accounts.json)` đúng sẵn, vì `_seed_all_tools` ghi tệp này ở dạng đã mã hóa. Phần có giá trị là ảnh chụp Codex dạng cũ; test không có sổ SQLite dạng cũ.
- **N6. VD-T2 không kiểm số tài khoản** (`tests/test_sealed_ledgers.py:846-858`). `claude_pre`, `agy_pre` lấy `['accounts'][0]` **sau** khi chạy, không so `len(accounts)`. Vế số token trong đúng thẻ thì đã sửa đúng.
- **N7. VD-T2f chạy lượt nhưng chỉ kiểm mã 0 và tệp HTML có tồn tại.** Không kiểm HTML ghi _Tài khoản chưa đọc được email_ với 600; `status_providers` không có `codex`.
- **N8. `usage_retention.seal_stores` nhập `desktop_worker._log_runtime_event`** (`usage_retention.py:149`): tầng lưu trữ gọi ngược lên tầng desktop. Tệp Codex hỏng vĩnh viễn thì mỗi lượt thêm một dòng log.
- **N9. Vế `pending` ở `_purge_reports`** (`tool_data.py:184-185`) là mã mới không có test (Đ5).

## FYI

- **F1. Ảnh chụp Codex dạng cũ bị hỏng vẫn giữ email thường mãi mãi.** Nay có ghi log và dọn tệp tạm, đúng phạm vi C6, nhưng email trong tệp vẫn còn. Trái _"Xong khi: không tệp nào trong `R`… chứa email"_ và câu mới trong `USER_GUIDE_VI.md`. O5 lượt trước đề nghị chốt cách xử lý; chưa ai chốt.
- **F2. Nguồn bù email của C1 không bị giới hạn theo cửa sổ gửi.** `_accounts_with_day_conflicts_db` đọc mọi dòng còn trong sổ (30 ngày), kể cả trước `acceptFromAt`. Vẫn là email của cùng `ref` đang được gửi, nên tôi không coi là lỗi; điều phối nên biết.
- **F3. Sổ `ai-accounts.json` còn dạng cũ mà mã hóa lỗi đúng lúc `note_codex`:** `_save` ghi `null` cho **mọi** email dạng cũ, không chỉ email đang ghi, vì chưa có chuỗi mã hóa để giữ. Rất hiếm.
- **F4. Câu `tool_data_left` hứa _"sẽ thử lại lần sau"_,** nhưng HTML còn sót không được thử lại (SPEC T3 khoản 7). C6 làm ca này dễ gặp hơn. Là F3 của lượt trước, chưa thấy chốt.
- **F5. `README.md:10`** vẫn ghi _Windows desktop app 1.5.11_, có từ trước lượt này.

## Kiểm theo mục C

| Mục | Kết quả đọc mã |
| --- | --- |
| C1 | Đúng. Chọn theo ngày, bỏ ngày có hai email, không đè ngày đã có email |
| C2 | Câu cũ được trả lại nguyên chữ (chỉ thêm in đậm); có ý về HTML |
| C3 | Cả sáu đột biến có test nhắm đúng. T3k dùng tiến trình con giữ khóa thật; test nối app dựng `TrayApplication` thật |
| C4 | T1e, T2h, T3b đủ. T1b, T2, T2f, T2j còn yếu (N1, N4, N6, N7) |
| C5 | Đúng. `22ecefd` chỉ đổi cuối dòng: bỏ `\r` thì cả 8 tệp trùng từng byte. So với `c498ea6` không còn tệp nào đổi cả tệp vì cuối dòng |
| C6 | Trạng thái: R2. Bốn điều kiện bận: R3. Phép đo: R4. `_save`, `seal_stores`, HTML không đọc được: đúng |
| C7 | R1, N2 |

## Đột biến đề nghị điều phối tự chạy

| Mã | Tệp | Chuỗi gốc | Chuỗi thay | Dự đoán |
| --- | --- | --- | --- | --- |
| Đ1 | `agy_invocation.py` | `before_email is not None and before_email == who['email']` | `before is not None and before == after_tok` | VD-T2m **đỏ**, VD-T2i và VD-T2 xanh, ngược với PROGRESS |
| Đ1b | `agy_invocation.py` | như trên | `before is not None and before == who['email']` | Tái hiện đúng kết quả PROGRESS ghi |
| Đ2 | `account_refs.py` | `if cached is not None and cached[0] == plain:` | `if cached is not None:` | **Sống** |
| Đ3 | `desktop_worker.py`, `upload_main` | `lock_runtime` sau `claim_runtime` | chuyển khối `lock_runtime` lên trước khối `try: claim_runtime` | **Sống**; test chỉ che app, CLI, `refresh_main` |
| Đ4 | `desktop.py`, `__init__` | `with refresh_lease(timeout=0):` | `with __import__('contextlib').nullcontext():` | Nhiều khả năng **sống** |
| Đ5 | `tool_data.py`, nhánh `pending` | `else:` + `leftovers.append(name)` (dòng 184-185) | bỏ hai dòng | **Sống** |

R2 và R3 là lỗi mã đang có, không cần đột biến; viết test theo kịch bản là đỏ ngay.

## Đã nghi nhưng bác bỏ

- **C1 đè email của ngày đọc được:** không, chỉ điền khi `em is None`; `test_5B_VD_83…` ca (b) giữ hai ngày hai email.
- **C1 phụ thuộc thứ tự duyệt:** không, có `sorted` theo ngày. VD-T2k2 chèn ngày 21 trước ngày 19, nên bỏ `sorted` là đỏ.
- **C1 lệch chữ hoa thường:** tập email đã `strip().lower()` ở nguồn.
- **C1 không gửi lại ngày đã gửi `null`:** có gửi lại, qua `pendingRefs` ở `be_uploader.py`.
- **Codex, Antigravity cần bù như Claude:** không. Codex lấy email theo `ref` từ một sổ chung; Antigravity không giải được thì chưa gắn, đúng SPEC.
- **`_save` giữ chuỗi cũ khi email đổi:** không, có so `cached[0] == plain`, và `note_codex` đọc lại tệp trước khi ghi.
- **`seal_stores` xóa tệp tạm tiến trình khác đang ghi:** Codex xóa trong khóa ảnh chụp, sổ tài khoản xóa trong khóa trạng thái.
- **Trạng thái tự xóa nhầm loại khác:** không, có so `kind`. Lỗi chỉ là cùng loại nhưng khác công cụ (R2 b).
- **Email rơi vào log mới:** `seal_stores_unfinished` chỉ ghi tên tệp cố định.
- **Kỳ vọng `providers` bị xóa:** đã trở lại thành test riêng, đúng `{'antigravity'}`.
- **Test T3k chỉ khẳng định mock:** không, tiến trình con giữ mutex thật, và có dò khóa còn giữ lúc lưu lẫn lúc xóa.

## Chưa kiểm được

- Chưa chạy test, đột biến hay EXE; các con số 2070 test, 22 test EXE, SHA-256 của ZIP chỉ là lời PROGRESS.
- Chưa đo thời gian một lần kiểm hook (quyết định tần suất R3) và thời gian khóa quyền với Portable Git thật.
- Chưa thử khóa tệp HTML thật; test C6 vá `_fingerprint` và `_file_info`.
- Chưa mở ZIP tài liệu, chưa đối chiếu 23 test bị bỏ qua.
