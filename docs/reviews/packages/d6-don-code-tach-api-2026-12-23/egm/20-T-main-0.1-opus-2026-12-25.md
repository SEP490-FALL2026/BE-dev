# Báo cáo EGM ba vai chính — lát T, bản 0.1 (Opus, chỉ đọc)

Mã đối chiếu: `fix12` (Tool 1.5.11 kèm R10). Đường dẫn mã tính từ `ai_collector/` nếu không ghi khác. Không chạy lệnh Python hay test nào.

**Kết luận: CHƯA sẵn sàng giao.** 2 Critical, 14 Required, 6 Nit. Hướng thiết kế (nhãn HMAC, DPAPI, ACL theo SID, lưu lựa chọn trước rồi mới xóa) đúng và làm được trên mã thật. Vấn đề nằm ở chỗ gọi, nhánh lỗi, tranh chấp với tiến trình CLI và vài VD trái nhau.

---

## Vai 1 — Thiết kế

### D-1 · Critical · VD-T2c trái với T3 khoản 6
- **Vị trí:** SPEC VD-T2c; T3 khoản 6; VD-T3e(c).
- **Kịch bản:** VD-T2c ghi _lượt chỉ chọn Codex_, mở app, cả ba nơi phải sang dạng mới và tổng bằng trước. Nhưng T3 khoản 6 bắt lần mở app xóa sổ của mọi công cụ không được chọn. Làm đúng T3 thì sổ Claude và Antigravity mất, VD-T2c đỏ. Coder dễ nới `purge_unselected` để VD này xanh.
- **Bằng chứng:** tập được chọn đọc từ `desktop-agents.json` (`desktop_agents.py:18`), khác với tập được phép thu (`collection_policy.py:184`).
- **Chữ thay** (cột _Cho_ của VD-T2c): _sổ của bản cũ: 200 dòng Claude, 50 dòng Antigravity, 1 ảnh chụp Codex; người dùng **vẫn chọn cả ba**, công ty chỉ cho thu Codex_. Thêm vào T2 khoản 3: _Công cụ không được **chọn** thì xóa theo T3, không chuyển. "Công cụ không nằm trong lượt" là công cụ vẫn được chọn nhưng công ty chưa cho thu._

### D-2 · Required · Bước xóa chỉ giữ khóa trạng thái, không chặn được lượt CLI đang chạy
- **Vị trí:** SPEC T3 khoản 5; PLAN T3 gạch 2, 3.
- **Kịch bản:** app mở, bản nguồn đang chạy `local-report` hoặc `scheduled-run` ở tiến trình khác. `_select_agents` chỉ xét lượt do app tạo. Người dùng bỏ Claude, chọn _Có_ đúng lúc CLI vừa ghi xong HTML nhưng chưa ghi dấu vân tay. Bản ghi còn `pending`, nên bước xóa theo mẫu `_prune_reports` bỏ qua, và HTML có email Claude nằm lại. SPEC nói báo cáo không được xóa ở lần sau, nên nó ở lại lâu dài. Hai tiến trình còn có thể ghi đè `desktop-report-owned.json` của nhau. Với Codex, CLI ghi lại `codex-account-snapshots.json` sau khi đã xóa.
- **Bằng chứng:** `desktop.py:1039`; `desktop_cleanup.py:177-197` (đọc, sửa, ghi không khóa), `:241-242` (bỏ qua `pending`); `desktop_worker.py` `_refresh_once` gọi `record_generated_report` sau khi HTML đã ghi; `__main__.py:468` gọi `save_snapshot` không qua `guarded_write`. Mọi lượt đều giữ khóa `.Refresh` (`desktop_worker.py:719`, `:819`; `__main__.py:408`).
- **Chữ thay** (T3 khoản 5): _Thứ tự: lấy khóa `.Refresh` (`refresh_lease(timeout=5)`) → lưu lựa chọn → đóng bộ nhận Claude → lấy khóa trạng thái → xóa → nhả cả hai. Không lấy được `.Refresh` ⟹ không lưu, không xóa, màn báo `collector_busy`. Luôn lấy `.Refresh` trước khóa trạng thái. Chưa ghi danh thì không có khóa trạng thái, chỉ giữ `.Refresh`._

### D-3 · Required · Đọc không được email thì mất ảnh chụp Codex của tài khoản khác
- **Vị trí:** SPEC T2 khoản 4 (Codex); PLAN T2c.
- **Kịch bản:** tệp có ảnh chụp của A và B, DPAPI không giải được. Bộ đọc bỏ cả hai mục. Lượt sau đăng nhập A, `save_snapshot` ghi lại tệp chỉ còn A. Ảnh chụp của B mất hẳn, trái câu _không xóa số liệu_ ở cùng khoản. _Lượt sau chụp lại_ chỉ đúng với tài khoản đang đăng nhập.
- **Bằng chứng:** `codex_account_snapshots.py:252-256`, `:267-270` ghi đè toàn tệp bằng danh sách vừa đọc.
- **Chữ thay:** _Codex: mục đó không vào báo cáo nhưng **giữ nguyên văn trong tệp** qua mọi lần ghi, tới khi hết hạn 30 ngày hoặc được thay bằng ảnh chụp mới cùng `key`._ PLAN T2c thêm: _`_read_snapshots` trả `(rows, unreadable, legacy)`; `_write_snapshots` ghi `rows + unreadable`. `save_snapshot` bỏ mục `unreadable` trùng `key` với mục mới; cả hai hàm ghi bỏ mục quá hạn theo `observed_at`._

### D-4 · Required · Sau 5B, email cũ không đọc được làm cả `ref` Claude bị bỏ
- **Vị trí:** SPEC T2 khoản 2, 4; PLAN T2b (bảng thiếu các hàm của 5B).
- **Kịch bản:** 5B có luật _một `ref` mang hai email khác nhau thì bỏ `ref` đó_. Dòng cũ đọc ra `None`, dòng mới đọc ra `lan@congty.vn`. Nếu coi `None` là một email khác, toàn bộ lượt Claude thành chưa gắn, trái với _dùng email của dòng mới_. Ngoài ra, nếu bộ đọc Antigravity của 5B lấy thẳng `events.email` thì `ref` được băm từ nhãn chứ không từ email.
- **Bằng chứng:** SPEC-DOT-5 §6 (`ref` Antigravity = email đã chuẩn hóa); PLAN-DOT-5 U3, U4 (`accounts_by_match_key` trả `ref`, email), U5 (đọc `events.email`).
- **Chữ thay** (thêm dòng vào bảng PLAN T2b): _`UsageLedger.accounts_by_match_key` (5B): trả email **đã giải**, kiểu `str | None`; luật "hai email khác nhau" chỉ so các email khác `None`; mọi dòng đều `None` thì giữ `ref`, `email = null`._ | _Bộ đọc Antigravity của 5B (U5): giải nhãn **trước** khi tính `ref`; không giải được ⟹ chưa gắn._ | _`AccountBook.email_of`: trả email đã giải._ Thêm VD-T2k (U): _sổ Claude có một dòng email không giải được và một dòng mới đọc được, cùng `ref`, 5 lượt ⟹ `accounts` có đúng `ref` đó, 5 lượt, kèm email._

### D-5 · Required · Tệp tạm còn email dạng đọc được không ai dọn
- **Vị trí:** SPEC _Xong khi_, T2 khoản 3, bảng T3 khoản 2.
- **Kịch bản:** bản cũ bị tắt giữa lúc ghi ảnh chụp Codex để lại `.codex-account-snapshots.json-<hex>.tmp` có email. Bảng T2, bảng T3 và bước dọn hiện có đều không đụng tới tệp này, nên tiêu chí _không tệp nào trong `R`_ sai.
- **Bằng chứng:** `codex_account_snapshots.py:234`; `tests/test_desktop_cleanup.py:158` khẳng định `cleanup_after_success` **không** xóa tệp này, nên phải xóa ở chỗ khác.
- **Chữ thay** (T2 khoản 3, thêm): _Bước chuyển cũng xóa tệp tạm sót lại, tên đúng mẫu `.codex-account-snapshots.json-<16 hex>.tmp` khi đang giữ khóa ảnh chụp Codex, và `.ai-accounts.json.<hex>.tmp` khi đang giữ khóa trạng thái._ Dòng Codex của bảng T3 thêm: _và tệp tạm cùng hai mẫu trên_. Không sửa `cleanup_after_success`.

### D-6 · Required · _Còn số liệu_ chưa định nghĩa
- **Vị trí:** SPEC T3 khoản 1, 4, 6; PLAN `has_data`.
- **Kịch bản:** xóa phần Codex xong, `ai-accounts.json` vẫn tồn tại vì giữ `historyLostAt`. Nếu `has_data` chỉ xét tệp có tồn tại thì lần bỏ chọn sau vẫn hiện hộp hỏi dù không còn gì, và mỗi lần mở app lại dời `historyLostAt`. Tên công cụ cũng có hai bộ: app dùng `agy`, sổ và cổng dùng `antigravity`.
- **Bằng chứng:** `desktop_agents.py:6-7`; PLAN-DOT-5 U2 (sổ chỉ có giờ, không có tài khoản).
- **Chữ thay** (PLAN T3): _`tool` dùng tên của `AGENTS` (`codex`, `claude`, `agy`). `has_data` là `True` khi có ít nhất một tệp ở bảng của công cụ đó, kể cả sổ rỗng. Riêng `ai-accounts.json` chỉ tính khi có ít nhất một khoảng hoặc một email. Chỉ đặt `historyLostAt` khi lần đó thật sự bỏ một khoảng hoặc một email._

---

## Vai 2 — Chi tiết mã

### C-1 · Required · Bộ lọc email Claude nằm ở `claude_accounts.py`, PLAN chỉ sai tệp
- **Vị trí:** PLAN T2b, danh sách tệp và gạch _Báo cáo HTML_.
- **Kịch bản:** coder tìm bộ lọc trong `report_html.py`, không thấy cho Claude. Tài khoản không rõ email biến mất, VD-T2f đỏ. Chỉ nới bộ lọc thì vỡ ngay ở chỗ ghép hạn mức vì gọi `row['email'].lower()` với `None`.
- **Bằng chứng:** `claude_accounts.py:137-138` (lọc), `:143` (`.lower()`), `:153` (nhãn). Bộ lọc `isinstance` trong `report_html.py` là của Codex (`:620`), Antigravity (`:729`, `:732`) và Enterprise (`:775`).
- **Chữ thay:** thêm `A/claude_accounts.py` vào _Tệp_, và: _`claude_accounts.render_accounts`: nhận dòng có `email` là `str` **hoặc** `None`; khi ghép hạn mức bỏ qua dòng `None`; nhãn của dòng `None` là "Tài khoản chưa đọc được email · ‹organization_id›"._

### C-2 · Critical · Mã hóa lỗi ở hook Antigravity làm mất cả lượt
- **Vị trí:** PLAN T2b, dòng `Ledger.record` và dòng `InvocationLedger.handle`; SPEC T2 khoản 6; VD-T2h.
- **Kịch bản:** PLAN chỉ ghi nhánh lỗi cho `Ledger.record`, nhưng hàm này **không có nơi gọi nào ngoài test**. Đường thật là hook → `InvocationLedger.handle`, nơi PLAN không nói gì. `token` ném `SealError`, giao dịch bị hủy, hook ghi `hook_local_failure`, không có dòng `invocations` nào. Lượt không được đếm, trái VD-T2h. Ở statusline, lỗi giữa chừng để lại dòng email **cũ** của lần trước, trái chủ ý ghi cả lần mất hiệu lực.
- **Bằng chứng:** `scripts/agy_invocation_hook.py:62-75`; `agy_invocation.py:241-246`, `:257-259`; `agy_cli_account.py:84-91`; `scripts/agy_cli_statusline.py:69-73`. Tìm `.record(` trong `ai_collector/`, `scripts/` chỉ ra `CliStatusStore`.
- **Chữ thay:** dòng `handle` thêm _`token` lỗi ⟹ cột email là `NULL`, **vẫn** ghi dòng `invocations`. Lỗi ở `PreInvocation`: `reason = 'label_unavailable'` thay cho `'pending'` (chồng nhau thì vẫn `'overlapping-invocations'`). Lỗi ở `PostInvocation`: không ổn định, `reason` đang là `'pending'` thì thành `'label_unavailable'`. `events` chép `reason` đó, email `NULL`, số token giữ nguyên._ Dòng `CliStatusStore.record` thêm _`token` lỗi ⟹ vẫn ghi dòng, `email = NULL`, `auth_valid = 0`, trả `False`._ Dòng `_store_request` thêm _`token` lỗi ⟹ `v0:unknown`._ Thêm: _`agy_hook_health.MESSAGES` có mã `label_unavailable`: "Không mã hóa được email trên máy; lượt này chưa gắn tài khoản."_ (chưa có trong `MESSAGES` thì báo cáo hiện `hook_local_failure`).

### C-3 · Required · So tài khoản trước và sau bằng nhãn cho kết quả sai
- **Vị trí:** PLAN T2b: _so `before` với email hiện tại bằng nhãn_.
- **Kịch bản:** `PreInvocation` ghi bởi bản cũ (email thường) hoặc trước khi thay khóa; `PostInvocation` tính nhãn mới. Hai chuỗi khác nhau dù cùng email, lượt thành chưa gắn, trái luật _số liệu không đổi_. Dùng `same` cũng sai, vì `same` coi email không đọc được là khớp.
- **Bằng chứng:** `agy_invocation.py:254` (`before == who['email']`).
- **Chữ thay:** _so `reveal(email_before)` với `who['email']`; `reveal` ra `None` ⟹ không ổn định. Không so chuỗi nhãn, không dùng `same` ở đây (`same` chỉ dùng cho `UsageLedger._store_request`)._

### C-4 · Required · `ai-accounts.json` chuyển dạng không khóa có thể mất lần đọc tài khoản
- **Vị trí:** PLAN T2c, gạch 3.
- **Kịch bản:** bước chuyển đọc tệp; app ở tiến trình khác vừa ghi một lần đọc tài khoản; bước chuyển ghi đè bản cũ. Mất đúng mốc đổi tài khoản nên lượt có thể gán nhầm.
- **Bằng chứng:** 5B ghi sổ trong `guarded_write`, tức giữ khóa trạng thái (PLAN-DOT-5 U2). `maintain_usage` không nhận thư mục trạng thái và không giữ khóa đó (`usage_retention.py:73`).
- **Chữ thay:** _chuyển `ai-accounts.json` trong `state_lock(resolve_state(runtime), create=False)`, đọc lại tệp **sau** khi có khóa; khóa bận ⟹ để lần sau. Chưa ghi danh thì không có ai ghi song song, chuyển không cần khóa._

### C-5 · Required · `convert` thiếu ba điều kiện
- **Vị trí:** PLAN T2a, `convert`.
- **Kịch bản:** (a) `cli_account_status` do statusline tạo, sổ chưa có bảng này thì `convert` ném lỗi mỗi lần. (b) Sổ không còn dòng nào có email nhưng trang trống còn email cũ: không có dòng `label_key` để đặt `compacted`. (c) `wal_checkpoint` khi bận **không ném lỗi**, chỉ trả cột `busy = 1`, nên `compacted` có thể bị đặt sai.
- **Bằng chứng:** `agy_cli_account.py:67`; `agy_invocation.py:191` (mã hiện có phải tự kiểm bảng tồn tại); `usage_retention.py:56-57` (không đọc kết quả).
- **Chữ thay:** _Bỏ qua bảng hay cột không tồn tại. Luôn tạo dòng `label_key`, kể cả khi không có email nào. Mỗi lần gọi đều tìm giá trị khác `NULL` không bắt đầu bằng `v1:` hay `v0:`, không chỉ dựa vào `compacted`; vừa chuyển thêm dòng nào thì đặt lại `compacted = 0`. `wal_checkpoint(TRUNCATE)` chỉ tính là xong khi cột đầu trả về bằng 0._

### C-6 · Required · Test cũ sẽ đỏ nếu bước chuyển nằm trong `maintain_usage`
- **Vị trí:** PLAN T2b, dòng `maintain_usage`.
- **Kịch bản:** `test_maintain_usage_empty_providers_prunes_nothing` đặt một tệp Codex sai cấu trúc, gọi với `providers=[]`, đòi `errors == 0` và tệp không đổi. Bước chuyển chạy cho cả công cụ ngoài `providers` sẽ đọc tệp đó, ném `invalid_account_snapshot_store`, `errors = 1`.
- **Bằng chứng:** `tests/test_source_restriction.py:421-437`; `usage_retention.py:88-89`, `:113-114`; `codex_account_snapshots.py:165`.
- **Chữ thay:** giải chung ở I-1.

### C-7 · Required · Mẫu hộp đăng xuất Codex không dùng thẳng được
- **Vị trí:** PLAN T3, `A/desktop_panel.py`.
- **Kịch bản:** `PromptDialog` chỉ có hai loại, mọi loại khác rơi vào nhánh `else` và gửi hành động `codex_logout`. Ô chữ cao 56 trong hộp cao 176, câu của SPEC dài nên bị cắt. Hộp không có nút mặc định: Enter chỉ chạy khi một nút đang có tiêu điểm.
- **Bằng chứng:** `desktop_panel.py:210-231`, `:281-329`, `:804-826`; mở bằng `SW_SHOWNOACTIVATE`.
- **Chữ thay:** _Thêm loại `tool_purge` cho `PromptDialog`: tiêu đề "AI Collector — Bỏ chọn công cụ", nút "Có" và "Không", đặt tiêu điểm vào "Không". Tăng chiều cao để đủ câu dài nhất (ba công cụ). Esc và đóng hộp là "Không". Mọi nhánh `else` theo loại phải ghi rõ ba loại. Hành động `tool_purge` mang `prompt_id` và `confirm`, sai `prompt_id` thì bỏ qua. `_sync_prompt_dialog` xếp loại này trước hai loại kia. `_buttons_locked_for_enrollment` khóa nút như hai loại cũ._

### C-8 · Nit · Tài liệu Enterprise
- `README.md`, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md` không có chữ _Enterprise_. Chỗ thật là `docs/usage-explained/AI-Collector-1.5.2-Cach-thu-thap-usage.md:381-383`, `:424`, và tệp ZIP cùng thư mục chứa bản sao. `verify-and-package.py` đòi đủ S01 → S19 và `VERSION` đúng `1.5.2`, nên hiện đã không chạy được với 1.5.11.
- **Chữ thay** (SPEC T4 khoản 3): _Bỏ mục Enterprise và dòng S19 trong `docs/usage-explained/AI-Collector-1.5.2-…md`, sửa chỗ nhắc "[S19]", dựng lại ZIP từ tệp đã sửa; trong `verify-and-package.py` đổi số nguồn thành 18 và bỏ phép kiểm `VERSION`. README và USER_GUIDE không có mục này, không cần sửa cho T4._

### C-9 · Nit · Phép _đang đúng_ của ACL quá lỏng
- **Vị trí:** PLAN T1. DACL có đúng ba SID nhưng chỉ quyền đọc, thiếu cờ truyền xuống, hoặc là dòng từ chối vẫn bị coi là đúng.
- **Chữ thay:** _Đang đúng = DACL được bảo vệ và có đúng ba dòng `ACCESS_ALLOWED`, mỗi SID một dòng, quyền `FILE_ALL_ACCESS`, cờ `OI` và `CI`._

### C-10 · Nit · Hai tệp trạng thái hook chưa xếp loại
- `agy-hook-check.json` và `agy-statusline-health.json` (`agy_hook_health.py:23-24`) nằm trong `R`, không chứa email, nhưng không có ở cả bảng xóa lẫn danh sách giữ.
- **Chữ thay** (T3 khoản 3, thêm): _hai tệp chẩn đoán hook `agy-hook-check.json`, `agy-statusline-health.json` (không có email, không có số liệu)_.

---

## Vai 3 — Sẵn sàng triển khai

### I-1 · Required · Không có chỗ nào chuyển dữ liệu _lúc mở app_
- **Vị trí:** SPEC T2 khoản 3; VD-T2c, T2d; PLAN T2b (tệp sửa không có `desktop.py`).
- **Kịch bản:** `maintain_usage` chỉ được gọi trong `local-report`, sau khi máy đã được phép thu. Làm đúng PLAN thì mở app không chuyển gì; máy đang dừng thu thì không bao giờ chuyển. Nếu coder gọi thẳng `maintain_usage` lúc mở app thì nó còn dọn hạn cho cả công cụ không được phép. Mở sổ bằng `UsageLedger`, `Ledger` lại chờ 5 và 10 giây trên luồng giao diện khi tệp bận.
- **Bằng chứng:** nơi gọi duy nhất `__main__.py:432`; `desktop.py:88-161`; `claude_usage.py:223`; `agy_account_usage.py:213`.
- **Chữ thay** (thay dòng `maintain_usage` trong bảng, và gạch 3 của T2c): _Thêm `seal_stores(runtime: Path) -> list[str]` ở `A/usage_retention.py`, trả tên tệp chưa xong, không ném lỗi. Hàm mở từng sổ bằng `sqlite3.connect(path, timeout=1)`, không qua lớp `Ledger`, gọi `convert`; rồi chuyển hai tệp JSON và xóa tệp tạm (D-5). Dùng `_owned_file` cho mọi tệp. Không dọn hạn, không cần vé, chạy ở mọi trạng thái ghi danh. Gọi ở hai chỗ: `TrayApplication.__init__` sau bước gắn lại bản cài và sau `purge_unselected`; `local-report` ngay trước `maintain_usage`. `maintain_usage` giữ nguyên hành vi và cách đếm `errors`._ Sửa SPEC T2 khoản 3: _"Đầu mỗi lượt thu và lúc mở app…"_. PLAN T2b thêm `A/desktop.py`, `A/__main__.py` vào _Tệp_.

### I-2 · Required · Mã `runtime_acl_not_applied` không có chỗ ghi khi chạy lượt
- **Vị trí:** SPEC T1 khoản 4; VD-T1c; PLAN T1.
- **Kịch bản:** chỉ `RefreshController` của app mở `desktop.log`. Worker và CLI không có tệp log. In thêm JSON ra stdout làm app không đọc được kết quả và báo `invalid_report_result`.
- **Bằng chứng:** `desktop_worker.py:301-309`; `_completed` đọc toàn bộ stdout bằng một `json.loads`.
- **Chữ thay:** _App ghi mã này vào `desktop.log`. Worker và CLI in một dòng `{"warning":"runtime_acl_not_applied"}` ra **stderr**; stdout và mã thoát không đổi._ VD-T1c tách: _(a) mở app: `desktop.log` có mã; (b) chạy `local-report`: stderr có mã, stdout vẫn là một JSON, mã 0._

### I-3 · Required · VD-T2 không bắt được đột biến ở hai trong năm nơi SQLite
- **Vị trí:** VD-T2; MUT-T2.
- **Kịch bản:** (a) `antigravity-account-usage.db` không còn nơi ghi nào trong mã chạy thật (xem C-2), nên _chạy đủ một lượt_ không ghi vào đó; bỏ mã hóa ở `Ledger.record` vẫn xanh. (b) `cli_account_status.email` chỉ được ghi khi qua statusline; test dựng tài khoản từ hub thì bỏ mã hóa ở đó vẫn xanh.
- **Bằng chứng:** `agy_invocation.py:84-99`; `scripts/agy_cli_statusline.py:57-59`.
- **Chữ thay** (cột _Cho_ của VD-T2): _…Antigravity 2 lượt nguồn `agy-cli`, tài khoản nhận qua **chính lệnh statusline**, có đủ `PreInvocation` và `PostInvocation`; thêm 1 lượt ghi thẳng bằng `Ledger.record` vào `antigravity-account-usage.db`; …_

### I-4 · Required · MUT-T2c có thể sống
- **Vị trí:** VD-T2c; MUT-T2c; PLAN `convert`.
- **Kịch bản:** `secure_delete=ON` đã ghi đè nội dung cũ khi cập nhật, nên bỏ `VACUUM` vẫn không còn byte nào của 200 dòng đó. Phần còn sót chỉ là dòng bị xóa **trước** khi chuyển, mà VD không có. Vế _WAL_ cũng không bắt được: mã không bật WAL ở đâu, và SQLite tự gộp, xóa `-wal` khi kết nối cuối đóng.
- **Bằng chứng:** không có `journal_mode` trong `ai_collector/`, `scripts/`; `claude_usage.py:259` xóa dòng không có `secure_delete`.
- **Chữ thay:** VD-T2c thêm vào _Cho_: _mỗi sổ đã có 100 dòng với email `cu@congty.vn` bị xóa trước đó khi `PRAGMA secure_delete=OFF`; test xác nhận byte `cu@congty.vn` có trong tệp trước khi mở app_; _Thì_: _không còn byte của cả hai email_. MUT-T2c: bỏ chữ _và WAL_.

### I-5 · Required · VD-T2d có hai nghĩa của _đang giữ tệp_
- **Kịch bản:** tiến trình khác giữ khóa ghi (`BEGIN IMMEDIATE`) thì vẫn đọc được, _báo cáo vẫn đúng_. Nếu giữ `BEGIN EXCLUSIVE` hoặc mở tệp không chia sẻ thì báo cáo không đọc được sổ và ra `claude_account_error`; làm đúng PLAN vẫn đỏ. VD-T3d lại cần kiểu giữ khác: chỉ cần còn một kết nối mở là Windows không xóa được.
- **Bằng chứng:** `claude_usage.py:339`; `__main__.py:485-486`.
- **Chữ thay:** VD-T2d: _tiến trình khác đang giữ `BEGIN IMMEDIATE` trên sổ Claude_. VD-T3d: _tiến trình khác đang mở một kết nối SQLite tới sổ Claude_.

### I-6 · Required · Thứ tự xóa tệp SQLite và câu báo xóa sót
- **Vị trí:** SPEC T3 khoản 2, 6; VD-T3d; PLAN T3.
- **Kịch bản:** xóa `-journal` trước, tệp chính đang bị giữ nên xóa không được. Người dùng chọn lại Claude: sổ còn lại thiếu nhật ký khôi phục và có thể hỏng. Ngoài ra VD-T3d đòi _app báo chưa xóa hết_ nhưng chưa có mã, câu chữ hay chỗ hiện; PLAN T3 không liệt kê `desktop_errors.py`.
- **Chữ thay:** _Mỗi sổ: xóa tệp chính trước; xóa được mới xóa `-wal`, `-shm`, `-journal`. Tệp chính không xóa được ⟹ để nguyên cả bốn. Tệp chính không còn mà tệp kèm còn ⟹ xóa tệp kèm. Còn tệp sót ⟹ dòng trạng thái hiện mã `tool_data_left`: "Đã bỏ chọn công cụ. Còn dữ liệu cũ chưa xóa được, ứng dụng sẽ thử lại lần sau."_ Thêm `A/desktop_errors.py` vào _Tệp_ của T3.

### I-7 · Nit · Đưa `state['report']` về rỗng phải qua bộ điều khiển
- Báo cáo đang hiện nằm ở `RefreshController.report` trong bộ nhớ và được `_save` ghi lại (`desktop_worker.py:106`, `:295`). Chỉ sửa `desktop-state.json` thì lần lưu kế ghi đường dẫn cũ trở lại.
- **Chữ thay:** _Thêm `RefreshController.forget_report()`: đặt `report` và `last_success` về `None` rồi `_save()`; `_select_agents` gọi sau khi xóa HTML. Dấu `paused` giữ nguyên._

### I-8 · Nit · VD-T2h thiếu nhánh lỗi của hai tệp JSON
- SPEC T2 khoản 6 nêu bốn nơi, VD-T2h chỉ thử Claude và Antigravity.
- **Chữ thay** (thêm vào VD-T2h): _và một ảnh chụp Codex, một lần đọc tài khoản vào `ai-accounts.json`_; _Thì_ thêm: _tệp ảnh chụp không đổi, báo cáo ghi `snapshot_save_failed`; khoảng dùng và `ref` vẫn được ghi, `email = null`_.

### I-9 · Nit · Mục _Kiểm cuối_ thiếu biến cho test EXE
- Hai bộ test EXE tự bỏ qua khi thiếu `AI_COLLECTOR_DESKTOP_ZIP` mà vẫn xanh (PLAN-DOT-5 U9).
- **Chữ thay** (PLAN T5): _Dựng EXE trước, đặt `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới ZIP vừa dựng, chạy `test_desktop_frozen.py` và `test_desktop_uninstall_frozen.py`; ghi số test bị bỏ qua._

---

## Bảng từng VD

| VD | Dựng được | Làm đúng PLAN ra cột _Thì_ | Ghi chú |
| --- | --- | --- | --- |
| T1 | có | có | siết phép kiểm theo C-9 |
| T1b | có | có | `_read_owner_file` đổi lỗi quyền thành `invalid` (`collection_policy.py:229`); hook thoát ở `owns_runtime`. App, CLI mã 2 |
| T1c | có | **không** | I-2 |
| T1d | có | có | |
| T1e | có | có | gỡ đọc `owner.json` bằng chính người giữ |
| T2 | có | có, nhưng thiếu hai nơi | I-3, D-5 |
| T2b | có | có | |
| T2c | có | **không** | D-1, I-1, I-4 |
| T2d | có | **không** | I-1, I-5 |
| T2e | có | có | gộp theo email đã giải |
| T2f | có | **không** | C-1 (Claude biến mất khỏi báo cáo) |
| T2g | có | có | `_aggregate` xếp theo giờ, `same` trả đúng |
| T2h | có | **không** | C-2 |
| T2i | có | có | |
| T2j | có, sau 5B | chưa chắc | D-4, C-4 |
| T3 | có | có, trừ lúc CLI đang chạy | D-2, C-7, I-7 |
| T3b | có | cần loại hộp mới | C-7 |
| T3c | có | có, khi `has_data` rõ | D-6 |
| T3d | có | **không** đủ | I-5, I-6 |
| T3e | có | có | `load_agent_selection` phân biệt đủ ba ca |
| T3f | có | có | |
| T3g | có | có | `check_cached` xét công cụ được chọn |
| T3h | có, sau 5B | có | |
| T3i | có | có | |
| T4 | có | có | |

**MUT:** T1, T1b, T2b, T2d, T2e, T2f, T3, T3b, T3c, T3d đều có test bắt được (T2d và T2f cần C-1, C-2 xong trước). **T2** thiếu hai nơi (I-3). **T2c** có thể sống (I-4).

**Đã kiểm, không thành vấn đề:** `_user_sid`, `_owned_file`, `_prune_reports`, `save_agents`, `reclaim_space`, `object.__new__(InvocationLedger)` đúng như PLAN mô tả; `save_agents` tự nhả khóa trạng thái nên không lồng khóa; `email NOT NULL` nhận được `v0:unknown`; giá trị `v1:` không trùng dạng email hợp lệ; danh sách test Enterprise ở PLAN T4 đủ; bộ nhận Claude ghi trong `guarded_write` nên không ghi thêm sau khi lưu lựa chọn. Trần gate 25 tệp, 500 dòng, 8 tham số là của repo máy chủ, Tool không áp (đã có tệp hơn 1.500 dòng).

## Phần chưa kiểm
- Mã sau Đợt 5 chưa có: `account_refs.py`, `accounts_by_match_key`, bộ đọc U5 chỉ đối chiếu qua SPEC và PLAN Đợt 5.
- Không chạy DPAPI hay ACL thật: thời gian đặt quyền lần đầu khi `R` có Git kèm theo (nhiều tệp), và việc Windows truyền quyền có đi qua junction **bên trong** `R` hay không. Nên thêm hai phép đo này vào mục _Kiểm khi làm_.
- Chưa đo hook với hạn 15 giây và khóa 0,4 giây.
- Chưa đọc hết phần mở đăng nhập (`R/login`) để loại trừ email trong đầu ra CLI; quét byte ở VD-T2 không phủ chỗ này vì lượt giả không đăng nhập.
- C-9, I-6 (hỏng sổ khi mất nhật ký) và kết quả `busy` ở C-5 dựa trên hành vi đã biết của Windows và SQLite, chưa thử tại máy.
