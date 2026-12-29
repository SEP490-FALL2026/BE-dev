# Báo cáo phản biện đối kháng: Tool `57ca743..70d26e3` và BE `286bcfc9f..80b79028f`, `66b9b4bfc..da12508d5`

Chỉ đọc bằng `git show/diff/grep/log`. Tôi không chạy test, không chạy Tool, không ghi tệp nào trong repo. "Xác nhận" dưới đây là đọc code ở đúng SHA, chưa tái hiện bằng máy.

**Kết luận**

- **Tool: chưa đạt.** C2 còn 3 lỗi Required (T-1, T-2, T-3), C4/C7 còn 1 (T-4), C1 còn 1 (T-5).
- **BE: không có Critical/Required.** Chỉ có Optional/Nit.

---

## REQUIRED (Tool)

### T-1. `_report_data_left` là cờ trong bộ nhớ, không tính từ thực tế; HTML sót không bao giờ được thử xóa lại

`ai_collector/desktop.py:255, 2298-2310, 2353-2358`; `ai_collector/tool_data.py:259-260` (`purge_unselected` luôn gọi `reports=False`).

Cờ chỉ được gán ở một chỗ: `_commit_agent_selection` khi `purge_reports=True`, tức là khi người dùng bấm Có ở hộp xóa. Không nơi nào khác kiểm tra HTML trên đĩa.

Các tình huống sai:

- **(a) Dòng treo dù đã sạch.** `state_lock` bận quá 1 giây ⟹ `leftovers=['state_lock']` ⟹ cờ `True`, kể cả khi máy không có báo cáo HTML nào. Lượt sau worker xóa sạch DB, nhưng dòng vẫn còn tới khi thoát app. Kết quả tương tự khi HTML bị khóa tạm rồi người dùng tự xóa, hoặc `prune_desktop_reports` dọn mất.
- **(b) Dòng biến mất dù HTML còn.** Mở lại app ⟹ cờ về `False`. `purge_unselected` lúc mở app không xét HTML ⟹ không có cảnh báo, trong khi HTML chứa email tài khoản vẫn nằm trên máy.
- **(c) Câu hiển thị sai sự thật.** `desktop_errors.py:77` ghi "ứng dụng sẽ thử lại lần sau", nhưng không đường tự động nào thử xóa lại HTML. Chỉ thử lại nếu người dùng bỏ chọn thêm một công cụ còn dữ liệu.
- **(d) Dòng còn dù không còn công cụ nào bị bỏ chọn.** Chọn lại đủ 3 công cụ thì cờ vẫn `True`.
- **(e) Cờ sống qua gỡ ghi danh / rebind.** Hai luồng này wipe `.runtime/reports` (`KEEP_IN_RUNTIME` không giữ `reports`), nhưng `_TrayFiles.release()` không đặt lại cờ. Lượt sau có thể báo còn dữ liệu cũ khi thư mục đã sạch.

Trái C2: "recomputed from REALITY", "when nothing is left the line disappears", "leftover HTML still exists → the line stays".

Sửa nhỏ nhất:

- Lưu bền danh sách HTML cần xóa, ví dụ thêm `"purge": true` vào bản ghi trong `desktop-report-owned.json`. Phải có dấu riêng vì các lượt sau vẫn sinh HTML hợp lệ mới, nên không thể coi mọi HTML là sót.
- `purge_unselected` thử xóa lại các mục có dấu.
- `_recompute_tool_data_left` tính từ các mục có dấu **và** tệp còn trên đĩa, bỏ cờ bộ nhớ.
- Ca `state_lock`: vẫn phải ghi được dấu "chờ xóa" cho các báo cáo hiện có.
- Test cần thêm: mở lại app; tệp tự biến mất; `state_lock` bận khi không có HTML; lượt thu sau tự xóa được HTML.

### T-2. Dữ liệu sót bị giấu khi ô trạng thái đang có câu khác (lùi so với `57ca743`)

`ai_collector/desktop.py:2306-2308`. Khi `left=True` mà `_enrollment_status` khác rỗng và `kind` không thuộc `('tool_data_left','collector_busy')`, hàm không làm gì. Phía người dùng không có dấu hiệu nào, chỉ có `log.warning`.

- **Ca 1 (dễ gặp):** ghi danh xong, `enroll()` đặt "Đã ghi danh." với `kind='general'`. Câu này chỉ mất khi khóa `(enrollmentId, state)` đổi, nên nằm suốt phiên. Người dùng bỏ chọn Claude, bấm Có, DB đang bị khóa ⟹ không hiện gì, và các lượt sau cũng không hiện.
- **Ca 2:** `save_agents` gặp `StateBusy` ⟹ dòng 2322 đặt `state_busy` với `kind='general'`. Lần lưu thành công sau chỉ xóa `kind='collector_busy'` (dòng 2331), nên câu "đang bận" nằm lại và che luôn `tool_data_left`.
- **Ca 3:** đang hiện `tool_data_left` mà trạng thái ghi danh đổi (ACTIVE → STOPPED) ⟹ `_clear_stale_enrollment_status` xóa dòng. Máy STOPPED không còn lượt thu nên dòng không trở lại.

Bản `57ca743` ghi đè nên người dùng còn thấy. Bản mới tránh ghi đè bằng cách giấu.

Chiều ngược lại vẫn còn: lúc mở app, dòng 284 ghi đè vô điều kiện câu lỗi rebind vừa đặt ở dòng 278 (có từ trước diff).

Sửa nhỏ nhất: tách `tool_data_left` khỏi ô dùng chung. Giữ `self._tool_data_left: bool`; ở `_render` (dòng 2179) nối câu này vào sau `enrollment_status`. Khi đó không ghi đè và không giấu. Thêm test với status `'general'` có sẵn. Đổi `state_busy` ở dòng 2322 sang `kind='collector_busy'` để lần lưu sau xóa được.

### T-3. `ai-accounts.json` không đọc được: `purge_tools` báo sót nhưng `has_data` trả `False`

`ai_collector/tool_data.py:61-71` (`_book_has_data` trả `False` khi `OSError`, JSON hỏng, sai UTF-8) so với `:125-133` (`_purge_codex_book` thêm `BOOK_FILE` vào `leftovers` ở đúng các ca đó).

Tình huống: bỏ chọn Codex, `codex-account-snapshots.json` xóa được, `ai-accounts.json` đang bị phần mềm khác giữ hoặc hỏng ⟹ `leftovers=['ai-accounts.json']` ⟹ `_recompute` hỏi `has_data('codex')` = `False` ⟹ không hiện dòng nào, hoặc xóa dòng đang có. Bản `57ca743` có hiện. `purge_unselected` cũng dùng `has_data` làm cổng (dòng 253) nên cũng trả `[]`.

Đối chiếu từng loại `leftovers`:

| Loại                                                        | Được che bởi                                         |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| DB chính, `-wal/-shm/-journal`, snapshot, hook log, tệp tạm | `has_data`, đúng                                     |
| `state_lock`                                                | `has_data` cho phần công cụ; phần HTML theo cờ (T-1) |
| `*.html`, `desktop-report-owned.json`                       | chỉ cờ bộ nhớ (T-1)                                  |
| `ai-accounts.json` không đọc được                           | **không gì che**                                     |

Mức ảnh hưởng: thường ngắn, vì `seal_stores` lúc mở app dựng lại tệp hỏng, và tệp hết khóa thì lượt sau dọn được. Vẫn trái câu "No leftover may be silently hidden".

Sửa nhỏ nhất: trong `_book_has_data`, tệp tồn tại nhưng đọc hoặc parse lỗi thì trả `True` (chỉ `FileNotFoundError` mới `False`). Kiểm thêm: hộp hỏi xóa sẽ hiện cho Codex khi sổ hỏng, điều này hợp lý. Thêm test sổ hỏng và sổ bị khóa.

### T-4. Tên user Windows thật còn trong lịch sử nhánh và ở SHA cuối

`be-integration/PROGRESS-D6-T.md:83` ở `70d26e3` có 6 đường dẫn dạng `C:\Users\<user>\...` ghi tên user thật. Chuỗi vào từ commit `be2790c`, nên có trong mọi commit từ đó tới `70d26e3` (15 commit).

- Cùng tệp, dòng 44 ghi đã "Xóa tên máy, tên user Windows và SID thật", nên câu này sai. Dòng 48 chỉ nói kiểm SID và tên máy, không kiểm tên user.
- Xác nhận: `git log -S 'Users\<user>' 9b06623..70d26e3` trả `be2790c`; `git grep` ở SHA cuối trúng dòng 83.
- Tên máy, SID đầy đủ và tiền tố SID: không có trong khoảng này.
- Không có nhánh remote nào **ở bản local** chứa `be2790c`, nên nhiều khả năng chưa push và viết lại lịch sử lúc này còn rẻ.

Sửa: thay bằng `%USERPROFILE%` từ chính `be2790c` rồi dựng lại các commit sau, cập nhật bảng SHA. Ngoài phạm vi khoảng này: `PROGRESS-5A-T.md` và `PROGRESS-DOT-5-TOOL.md` cũng có chuỗi tương tự từ lịch sử đã merge, cần Owner quyết riêng.

### T-5. Sửa C1 tạo ra test chập chờn theo đồng hồ

`tests/test_claude_otel.py:21-28` cùng `tests/test_desktop_frozen.py`, `test_packaged_claude_telemetry_install_receive_and_uninstall`, vòng `for _ in range(2): ... json.dumps(export())`.

`export()` nay tính `event.timestamp` theo giờ thật **mỗi lần gọi**, cắt tới giây. Vòng lặp gọi `export()` hai lần để giả gửi lại cùng một request. Nếu hai lần gọi rơi vào hai giây khác nhau, cùng `request_id` nhưng khác `event_at` ⟹ `_store_request` coi là mâu thuẫn, đặt `quarantined=1` ⟹ `accounts` rỗng ⟹ đỏ ở kỳ vọng `('a@example.com', 37, 1)`. Trước đây timestamp là hằng nên không có lỗi này. Xác suất mỗi lần chạy xấp xỉ thời gian một request chia 1 giây.

Sửa nhỏ nhất: `payload = json.dumps(export())` một lần trước vòng lặp, hoặc tính timestamp mặc định một lần ở mức module.

---

## OPTIONAL (Tool)

### T-6. Bấm Có khi bận: qua giao diện thật hầu như không tới được `collector_busy`

- `desktop_panel.py`, `_sync_prompt_dialog`: `set_enabled(not enr_busy)` làm mờ nút Có/Không khi `running/setup/login/hooks` bận. `WM_COMMAND` có kiểm `IsWindowEnabled` nên bấm không có gì xảy ra.
- `desktop.py:2166-2168`: khi có lượt chạy (ví dụ tự gửi hằng ngày) trong lúc hộp đang mở, `_render` tự bỏ prompt. Hộp biến mất, không có câu nào, lựa chọn bỏ công cụ mất theo.

Nhánh mới chỉ chạy trong khe giữa hai nhịp vẽ. Test C3 gọi thẳng `_handle_tool_purge_action` nên không thấy điều này. Đề xuất: khi `_render` bỏ prompt vì `state['running']`, đặt `collector_busy`. Nếu muốn đúng chữ hợp đồng thì không làm mờ nút Có của hộp `tool_purge`.

### T-7. `collector_busy` không tự hết

Câu này chỉ được xóa ở lần lưu lựa chọn thành công sau, hoặc bị `tool_data_left` thay. Bấm Có lúc bận rồi thôi ⟹ "Ứng dụng đang bận..." nằm suốt phiên dù app đã rảnh, kể cả sau nhiều lượt chạy xong. Đề xuất: `_finish_run` xóa `kind='collector_busy'` khi không còn bận.

---

## OPTIONAL / NIT (BE)

### B-1 (Optional). A4: tổ chức có tiền báo cáo khác VND và chưa có chu kỳ ⟹ KPI-1 luôn `null` khi có seat-tháng

`src/modules/budgets/budget-view/budget-view.repo.ts:48, 52, 56` gán cứng `'VND'::char(3)` cho các cặp lấy từ `seat_month_charges`, `invoice_allocations`, `license_lot_charges`. Nay `budget-table-view.service.ts:106` so với `facts.reportingCurrency()`. Với tổ chức USD chưa có chu kỳ, dòng seat-tháng mang nhãn VND ⟹ `null` và log sai. Unit test không thấy vì mock `rows` trả sẵn `'USD'`.

Thực tế hẹp: `proposal-form.service.ts:137` và `proposal-sender.service.ts:76` từ chối tiền báo cáo khác VND. Đề xuất: truyền tiền báo cáo vào `figuresQuery`, hoặc ghi rõ hệ thống chỉ hỗ trợ VND.

### B-2 (Nit). A5: `attachedBefore` có thể sớm hơn đầu ngày một giờ ở múi giờ đổi giờ lúc nửa đêm

`src/core/working-days.ts`, `instantAtWallClock` trả `Math.min(settled, second)`. Tính tay với 00:00 không tồn tại (UTC-4 → UTC-3): `settled` = 03:00Z, tức 23:00 ngày hôm trước, còn `second` = 04:00Z mới là đầu ngày. Hàm trả 03:00Z, trái chú thích "reads as the instant after the gap". Khi đó tệp gắn 23:00–24:00 của ngày D bị bộ lọc loại dù bước kiểm chính xác cho xóa; lượt quét ngày sau sẽ dọn. `Asia/Ho_Chi_Minh` không bị. Sửa an toàn: bộ lọc thô dùng `addDays(today, -(RETENTION_DAYS - 2))`, bước chính xác vẫn quyết định.

### B-3 (Nit). FE-HANDOFF dòng I4 thiếu hai kết quả của route

`FE-HANDOFF.md:57` không nêu `403 AUTHORIZATION.FORBIDDEN` và `200` với `deletedDays: 0`. Ca đáng nói: IT chỉ phụ trách phòng của chính mình, máy từng qua tay người phòng khác ⟹ nhận `200, deletedDays: 0` dù máy còn số liệu của người kia. FE nên hiện "không có số liệu nào trong phạm vi của bạn", không nên hiện "đã xóa". Phần đã ghi trong dòng này là đúng.

---

## Không tìm thấy lỗi

- **C1, phần còn lại:** các mốc `expiresAt` 2027-01-01 / 2027-02-01 còn lại đều đi với đồng hồ cố định, hoặc ở đường không so hạn (chỉ `check_cached` và `_rotate_if_due` so hạn). Các chỗ dùng retention 30 ngày đều truyền `now`. Không thấy kỳ vọng ngày hiển thị nào gãy khi sang năm 2027.
- **C3, treo kiểm hook:** đóng bằng X, Esc, Không đều xóa prompt. Panel cùng tiến trình với app, nên panel sập là app sập.
- **C6:** đọc 5 test, cả 5 đột biến đều bị bắt theo logic.
- **A1:** `pretendBusinessToday` được mọi chỗ đọc ngày của luồng này dùng; 15/07/2026 là thứ Tư.
- **A2:** spec bắt được việc bỏ lọc đăng ký của chính mình và mọi lời gọi thiếu `tx` trong `applyInTx`. `getOrganization()` ở `apply()` nằm ngoài transaction nhưng chỉ lấy `id`, không dùng để phân quyền, nên an toàn. `UsageOverviewScopeService` cũng truyền `tx` ở mọi lần đọc.
- **A3:** thứ tự kiểm quyền đúng hợp đồng; không có đường xóa số liệu của chính mình hay ngoài phạm vi.
- **A5, phân trang:** đúng.
- **B1:** bỏ `subscriptionLineIds` ở preview hoặc submit thì trần thành 6.500.000 ⟹ mất `OVER_APPROVED` ⟹ test đỏ. Các so sánh `expectedAmount`/`variance` bị xóa là hợp lý vì DTO không có hai ô đó.
- **B3:** không còn nơi đọc `existingIds` của `lotCoverage`; hành vi không đổi.
- **FE-HANDOFF:** các dòng về ẩn email `COLLEAGUE`, trạng thái Request nhóm, giới hạn 366 ngày, lần thứ sáu trong 24 giờ và H2 chưa làm đều khớp code.

## Đã xem

- **Tool:** toàn bộ diff; `tool_data.py`, `desktop_cleanup.py`; các phần liên quan của `desktop.py`, `desktop_panel.py`, `account_refs.py`, `desktop_worker.py`, `__main__.py`, `desktop_agents.py`, `usage_retention.py`, `claude_usage.py`, `collection_policy.py`, `agy_hook_health.py`; mọi nơi đọc/ghi 4 biến được nêu; grep ngày trong toàn bộ `tests/`.
- **BE:** toàn bộ diff hai phần và service, repo, DTO, controller liên quan.

## Chưa xác minh được

- Chưa chạy test hay đột biến nào; T-1 tới T-5 cần test đỏ trước khi sửa.
- C1 dựa trên grep và đọc chọn lọc, chưa chạy bộ test với đồng hồ đẩy tới tháng 02/2027. Đây là cách chắc nhất để chốt.
- Nhánh `_both_older_than_31d` (`collection_policy.py:657`) đổi hành vi từ 01/01/2027 với `acceptFromAt` 2026-12-01 khi dùng giờ thật; tôi không thấy test nào phụ thuộc nhưng chưa rà hết.
- VD-13 dùng tháng `${h.year}-11` với thuê bao kết thúc 04/01/2027, nên từ 01/01/2027 có thể đỏ vì lý do ngày. Có thể trùng việc đang theo dõi ở #141, tôi chưa đối chiếu.
- Chưa kiểm CI, nightly, và remote GitHub của Tool (chỉ xem nhánh remote ở bản local).
- Quét email và token trong lịch sử chỉ bằng regex. Có email dạng `@gmail.com` với tên một chữ cái (dữ liệu giả); tôi chưa soi từng địa chỉ.
