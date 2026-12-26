# PLAN Đợt 6 lát T — Tool: bảo vệ và dọn dữ liệu trên máy

- **Bản:** 0.4 (25/12/2026), theo [SPEC-D6-T.md](SPEC-D6-T.md) 0.4. **Chưa giao.** Tên hàm lấy từ mã 1.5.11 kèm bản vá R10; kiểm lại sau Đợt 5.
- **Một nhánh** `feat/d6-tool-local-data` ở repo Tool-SEP, tách từ commit cuối Phần 3 của Đợt 5, để ở máy, không push. Điều phối mở PR vào `main` sau khi Đợt 5 đã vào `main`. Thứ tự: T4 → T2a → T2b → T2c → T1 → T3 → T5. T4 đi trước để bớt một nơi có email.
- `A/` = `ai_collector/`. Chỉ thư viện chuẩn. Tệp mới dưới 300 dòng.

## Ràng buộc chung

- Mọi lệnh Python của Tool đặt `CLAUDE_CONFIG_DIR`, `USERPROFILE`, `HOME`, `LOCALAPPDATA`, `APPDATA`, `CODEX_HOME` vào thư mục tạm và chạy trên desktop ẩn, như khối môi trường của PROMPT Đợt 5. Không ghi vào hồ sơ thật, không đụng lịch Windows thật.
- Test ACL chỉ đổi quyền thư mục tạm do test tạo, trả quyền lại trong `addCleanup`.
- Email trong test là giả (`lan@congty.vn`).
- Mỗi task: viết VD đỏ, thấy đỏ đúng lý do, sửa, xanh, đột biến, commit riêng.

## T4 — gỡ Claude Enterprise

**Tệp:** xóa `A/claude_enterprise.py`, `tests/test_claude_enterprise.py`; sửa `A/__main__.py` (nhánh đọc hai biến môi trường), `A/report_html.py` (`_claude_enterprise_filter` và chỗ gọi), `tests/test_account_window.py`, `tests/test_claude_integration.py`, `tests/test_desktop_agent_selection.py`, `tests/test_desktop_frozen.py`, `tests/test_desktop_worker.py`, tài liệu theo SPEC T4.

- [ ] VD-T4: thay test _không gọi khi chưa chọn_ bằng test _không bao giờ gọi_, chặn mọi kết nối ra ngoài `127.0.0.1`.
- [ ] `grep -rni "claude_enterprise\|CLAUDE_ENTERPRISE" A tests` không còn dòng nào ngoài VD-T4.

## T2a — lớp mã hóa

**Tệp:** tạo `A/local_seal.py`, `tests/test_local_seal.py`.

```python
class SealError(OSError): ...                     # mã cố định 'seal_unavailable', không chứa nội dung

def protect(data: bytes) -> bytes: ...             # CryptProtectData, phạm vi người dùng, CRYPTPROTECT_UI_FORBIDDEN
def unprotect(data: bytes) -> bytes: ...
def seal_text(value: str) -> str: ...              # base64
def open_text(value: object) -> str | None: ...    # None khi không giải được hay sai dạng

class LabelStore:                                  # nhãn trong một kết nối SQLite
    def __init__(self, db: sqlite3.Connection) -> None: ...
    def token(self, email: str) -> str: ...        # gọi trong giao dịch ghi của nơi gọi
    def reveal(self, stored: str | None) -> str | None: ...
    def same(self, stored: str | None, email: str | None) -> bool: ...
    def convert(self, columns: Sequence[tuple[str, str]]) -> bool: ...   # (bảng, cột)
```

- `token`: khóa đọc từ `label_key`; chưa có, hoặc giải không được ⟹ tạo khóa mới và thay dòng cũ. Gọi ngoài giao dịch ghi ⟹ `RuntimeError`, để không có hai tiến trình cùng tạo khóa.
- `reveal`: `None` ⟹ `None`; bắt đầu bằng `v1:` ⟹ giải từ `sealed_label`, lỗi ⟹ `None`; `v0:unknown` ⟹ `None`; còn lại là dạng cũ ⟹ trả nguyên. Nhớ kết quả trong đối tượng, vì một sổ có hàng nghìn dòng mà chỉ vài email. Chạy được trên kết nối chỉ đọc và khi hai bảng chưa có.
- `same`: `reveal(stored)` là `None` mà `stored` khác `None` ⟹ `True` (SPEC T2 khoản 5).
- `convert`: `PRAGMA secure_delete=ON`, một giao dịch `BEGIN IMMEDIATE`, chuyển từng giá trị khác nhau; sau đó `VACUUM` và `PRAGMA wal_checkpoint(TRUNCATE)`. Trả `False` khi còn việc. Bỏ qua bảng hay cột không tồn tại (`cli_account_status` do statusline tạo). Luôn tạo dòng `label_key`, kể cả khi không có email nào. Mỗi lần gọi đều tìm giá trị khác `NULL` không bắt đầu bằng `v1:` hay `v0:`, không chỉ dựa vào `compacted`; vừa chuyển thêm dòng nào thì đặt lại `compacted = 0`. `wal_checkpoint(TRUNCATE)` bận thì **không ném lỗi**, chỉ tính là xong khi cột đầu trả về bằng 0. Trong cùng giao dịch, xóa dòng `sealed_label` có `token` không còn ở cột nào trong `columns`; `columns` phải đủ mọi cột email của tệp đó. Lưu ở `label_key` cột `compacted`, chỉ đặt 1 khi cả hai lệnh cuối xong. **Không** dùng `reclaim_space`, vì hàm đó bỏ qua khi ít trang trống.
- Hàm DPAPI bọc ở một chỗ để test thay bằng bản giả. Hệ không phải Windows ⟹ `SealError`.

- [ ] VD-T2b; tạo khóa từ hai kết nối cùng lúc chỉ ra một khóa. MUT-T2b.

## T2b — ba sổ SQLite

**Tệp:** sửa `A/claude_usage.py`, `A/claude_accounts.py`, `A/agy_account_usage.py`, `A/agy_invocation.py`, `A/agy_cli_account.py`, `A/agy_hook_health.py`, `A/usage_retention.py`, `A/desktop.py`, `A/__main__.py`; tạo `tests/test_sealed_ledgers.py`.

| Chỗ | Đổi |
| --- | --- |
| `UsageLedger._store_request` | ghi `token(email)`; so `prior` theo từng trường, riêng email dùng `same`; `token` lỗi ⟹ `v0:unknown` |
| `_aggregate` | nhận `reveal`; `account['email']` chỉ thay khi giải được; khóa gộp vẫn là `account_key` |
| `Ledger.record` | ghi `token`; lỗi ⟹ `NULL`, lý do `label_unavailable` |
| `Ledger._summary` | gộp theo email đã giải; giải không được ⟹ nhánh chưa gắn |
| `report_snapshot` của Antigravity | giải ở vòng đọc từng tệp, **trước** `INSERT` vào sổ trộn; sổ trộn nằm trong bộ nhớ và giữ email thường |
| `InvocationLedger.handle`, `_reconcile` | Đây là đường ghi thật của hook (`Ledger.record` chỉ còn test gọi). `email_before`, `email_after` là nhãn; `_reconcile` chép sang `events` khi giá trị bắt đầu bằng `v1:`, còn ở dạng cũ thì ghi `token(email_before)` (lỗi ⟹ `NULL`, `reason = 'label_unavailable'`). **So tài khoản** bằng `reveal(email_before)` với `who['email']`; `reveal` ra `None` ⟹ không ổn định; không so chuỗi nhãn, không dùng `same`. `token` lỗi ⟹ cột email `NULL`, **vẫn** ghi dòng `invocations`: lỗi ở `PreInvocation` thì `reason = 'label_unavailable'` thay cho `'pending'` (chồng nhau vẫn `'overlapping-invocations'`); lỗi ở `PostInvocation` thì không ổn định, `reason` đang `'pending'` thành `'label_unavailable'`. `events` chép `reason` đó, token giữ nguyên |
| `CliStatusStore.record`, `status_account` | mở giao dịch `BEGIN IMMEDIATE`; ghi nhãn; `token` lỗi ⟹ vẫn ghi dòng, `email = NULL`, `auth_valid = 0`, trả `False`; đọc thì giải rồi mới kiểm dạng email |
| `seal_stores(runtime: Path) -> list[str]` (mới, ở `usage_retention.py`) | Trả tên tệp chưa xong, không ném lỗi. Mở từng sổ bằng `sqlite3.connect(path, timeout=1)`, không qua lớp `Ledger` (lớp đó chờ 5–10 giây), gọi `convert`; rồi chuyển hai tệp JSON và xóa tệp tạm. Dùng `_owned_file` cho mọi tệp. Không dọn hạn, không cần vé. Gọi ở hai chỗ: `TrayApplication.__init__` sau bước gắn lại bản cài và **sau** `purge_unselected`; `local-report` ngay **sau** `maintain_usage`, để dòng vừa hết hạn được dọn trong cùng lượt. Mọi khóa trong hàm này chờ tối đa 1 giây, vì app gọi nó trước khi có biểu tượng khay: `state_lock(…, timeout=1, create=False)`; `_snapshot_lease` nhận thêm tham số `timeout`, mặc định 3, ở đây truyền 1; quá giờ ⟹ tên tệp vào danh sách trả về. T2b viết phần ba sổ, T2c thêm hai tệp JSON và tệp tạm; T3 chèn `purge_unselected` lên trước chỗ gọi này. `maintain_usage` giữ nguyên hành vi và cách đếm `errors` (`test_maintain_usage_empty_providers_prunes_nothing` phải xanh mà không sửa) |
| `claude_accounts.render_accounts` | nhận dòng có `email` là `str` **hoặc** `None`; khi ghép hạn mức bỏ qua dòng `None`; nhãn của dòng `None` là _Tài khoản chưa đọc được email · ‹organization_id›_ |
| `agy_hook_health.MESSAGES` | thêm `label_unavailable`: _Không mã hóa được email trên máy; lượt này chưa gắn tài khoản._ |
| `UsageLedger.accounts_by_match_key` (5B) | trả email **đã giải**, `str` hoặc `None`; luật _hai email khác nhau_ chỉ so các email khác `None`; mọi dòng đều `None` thì giữ `ref`, `email = null` |
| Bộ đọc Antigravity của 5B | giải nhãn **trước** khi tính `ref`; không giải được ⟹ chưa gắn |
| `AccountBook.email_of` (5B) | trả email đã giải |

- `view = object.__new__(InvocationLedger)` ở `report_snapshot` bỏ qua `__init__`: đối tượng nhãn phải tạo lười, không tạo trong `__init__`.
- `agy_hook_health.py` chỉ dùng `email IS NOT NULL`: giữ nguyên.

- [ ] VD-T2d, T2e, T2g, T2i, T2k, T2m, T2n; phần SQLite của VD-T2c, T2f, T2h. Sổ dạng cũ trong test dựng bằng câu SQL của bản 1.5.11 chép vào test, không dựng bằng mã mới.
- [ ] MUT-T2b nếu chưa chạy ở T2a; MUT-T2c, T2e, T2f; MUT-T2d phần SQLite; MUT-T2g trừ vế Codex.


## T2c — hai tệp JSON

**Tệp:** sửa `A/codex_account_snapshots.py` (`_read_snapshots`, `_write_snapshots`, `save_snapshot`), `A/account_refs.py` (5B), `A/usage_retention.py` (`seal_stores`); thêm ca vào test của từng tệp.

- Chỉ đổi ở lớp đọc và ghi tệp; dạng trong bộ nhớ giữ nguyên.
- Tệp còn dạng cũ thì phải ghi lại dù nội dung không đổi: phép `rows != previous` không đủ, `_read_snapshots` trả `(rows, unreadable, legacy)`; `_write_snapshots` ghi `rows + unreadable`. `save_snapshot` bỏ mục `unreadable` trùng `key` với mục mới; cả hai hàm ghi bỏ mục quá hạn theo `observed_at`.
- `ai-accounts.json` chuyển trong `state_lock(resolve_state(runtime), create=False)`, đọc lại tệp **sau** khi có khóa; khóa bận ⟹ để lần sau. Chưa ghi danh thì không ai ghi song song, chuyển không cần khóa. Không cần vé có `account_identity`, vì chỉ đổi dạng lưu.

- [ ] VD-T2 (quét byte toàn `R`), VD-T2j, T2l; phần Codex và `ai-accounts.json` của VD-T2c, T2f, T2h.
- [ ] MUT-T2 cho từng nơi trong bảng T2 (năm cột SQLite và hai tệp JSON); MUT-T2d phần JSON; vế Codex của MUT-T2g.
- Test cũ phải đổi: chỉ hàm `read_rows()` trong `tests/test_codex_retention.py`, thành đọc JSON rồi với mục có `email_sealed` thì thay bằng `email = open_text(email_sealed)`. Ba test dùng nó giữ nguyên kỳ vọng. Thêm một ca khẳng định tệp trên đĩa không có khóa `email`. Test cũ khác đỏ vì đổi dạng lưu ⟹ ghi GAP, không tự sửa kỳ vọng.

> **Điểm dừng 1:** trọn bộ test; so báo cáo của cùng dữ liệu giả trước và sau T2, chỉ khác giờ chạy.

## T1 — khóa quyền `R`

**Tệp:** tạo `A/runtime_acl.py`, `tests/test_runtime_acl.py`; sửa `A/desktop.py` (lúc mở app, sau `claim_runtime`), `A/__main__.py` và `A/desktop_worker.py` (đầu lượt thu, sau khi xác nhận chủ), `A/desktop_errors.py`.

```python
def lock_runtime(runtime_dir: Path) -> Literal['ok', 'changed', 'skipped', 'failed']: ...
```

- Dùng `advapi32`: `GetNamedSecurityInfoW` để đọc, `ConvertStringSecurityDescriptorToSecurityDescriptorW` với `D:P(A;OICI;FA;;;<SID>)(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)` để dựng, `SetNamedSecurityInfoW` để đặt. SID lấy từ `desktop_windows._user_sid()`. Không gọi `icacls`, vì chữ hiển thị theo ngôn ngữ máy.
- _Đang đúng_ = DACL được bảo vệ và có đúng ba dòng `ACCESS_ALLOWED`, mỗi SID một dòng, quyền `FILE_ALL_ACCESS`, cờ `OI` và `CI`. So theo SID, không so chuỗi.
- `_read_owner_file` đã đổi `OSError` thành `invalid`, và `claim_runtime` đổi `invalid` thành `runtime_other_user`: giữ nguyên. Soát các chỗ đọc `R` **trước** `claim_runtime` (tệp trạng thái, khóa, log) để `PermissionError` không thoát ra ngoài.

- App giữ kết quả của `lock_runtime` rồi ghi `runtime_acl_not_applied` ngay sau khi tạo `RefreshController`; không mở `desktop.log` sớm hơn.

- [ ] VD-T1 → T1e. MUT-T1, T1b. Thử trước: `SetNamedSecurityInfoW` trên junction tác động vào liên kết hay thư mục đích; vào liên kết thì vế _đi theo junction_ của MUT-T1b phải viết lại ⟹ GAP.

## T3 — dọn khi bỏ chọn

**Tệp:** tạo `A/tool_data.py`, `tests/test_tool_data.py`; sửa `A/desktop.py` (`_select_agents`), `A/desktop_panel.py` (hộp hỏi; mẫu: hộp đăng xuất Codex), `A/desktop_cleanup.py`, `A/desktop_worker.py`, `A/desktop_errors.py`, `A/account_refs.py`, `A/__main__.py`.

```python
def has_data(runtime: Path, tool: str) -> bool: ...
def purge_tools(runtime: Path, tools: Iterable[str], *, reports: bool) -> list[str]: ...   # tên tệp chưa xóa được
def purge_unselected(root: Path) -> list[str]: ...   # chỉ khi load_agent_selection trả 'ok'
```

- `tool` dùng tên của `AGENTS` (`codex`, `claude`, `agy`). `has_data` theo định nghĩa _còn số liệu_ của SPEC T3.
- Hộp hỏi: thêm loại `tool_purge` cho `PromptDialog` (hiện chỉ có hai loại, mọi loại khác rơi vào nhánh `else` và gửi `codex_logout`). Tiêu đề _AI Collector — Bỏ chọn công cụ_, nút _Có_, _Không_, tiêu điểm ở _Không_; tăng chiều cao để đủ câu dài nhất. Esc và đóng hộp là _Không_. Mọi nhánh `else` theo loại phải ghi rõ ba loại. Hành động `tool_purge` mang `prompt_id` và `confirm`, sai `prompt_id` thì bỏ qua. `_sync_prompt_dialog` xếp loại này trước hai loại kia; `_buttons_locked_for_enrollment` khóa nút như hai loại cũ.
- `RefreshController.forget_report()` (mới): đặt `report`, `last_success` về `None` rồi `_save()`; `_select_agents` gọi sau khi xóa HTML. Chỉ sửa `desktop-state.json` thì lần lưu kế ghi đường dẫn cũ trở lại. `paused` giữ nguyên.
- Bảng tệp theo công cụ nằm **một** chỗ ở `tool_data.py`. Xóa theo tên cố định trong `R`, bỏ qua liên kết như `usage_retention._owned_file`.
- `_select_agents`: kiểm bận như hiện nay → có dữ liệu thì mở hộp → `refresh_lease(timeout=5)` (không được ⟹ `collector_busy`, dừng) → `save_agents` → cập nhật ngay trạng thái trong bộ nhớ như mã hiện nay (`self.agents`, `_sync_effective_agents`, hủy hộp đăng xuất Codex, `gate`, `needs_setup`, `selection_pending`) → `self.telemetry.close()` khi `claude` không còn trong lựa chọn → `purge_tools` trong `state_lock` → nhả cả hai. Từ lúc `save_agents` xong thì lựa chọn đã có hiệu lực: mọi lỗi ở bước xóa (`StateBusy`, `OSError`) không trả lựa chọn cũ, không báo `state_busy`, chỉ hiện `tool_data_left`. Thư mục trạng thái không còn ⟹ coi như chưa ghi danh, chỉ giữ `.Refresh`. Hộp đang mở mà lượt thu bắt đầu hoặc lựa chọn đã đổi ⟹ hủy hộp, không lưu.
- `save_agents` tự giữ `state_lock` rồi nhả, nên lấy khóa lần nữa cho bước xóa, không lồng.
- Báo cáo HTML: chỉ xóa tệp có trong sổ `desktop-report-owned.json` và còn đúng dấu vân tay, như `_prune_reports`, nhưng kể cả báo cáo đang hiện; sau đó gọi `forget_report()`. Dòng `pending` trong sổ cũng xóa tệp tương ứng, vì đang giữ `.Refresh` nên không lượt nào còn ghi nó; tệp phải là tệp thường, tên khớp `_REPORT`.
- `purge_unselected` **không** tự lấy `.Refresh` (khóa này không lấy lồng được); nơi gọi phải đang giữ. Ba nơi gọi:
  - `TrayApplication.__init__`, bọc `refresh_lease(timeout=0)`, bận thì bỏ qua lần này;
  - `refresh_main` và `upload_main`, ngay sau khi vào `refresh_lease()` và biết không cần gắn lại bản cài;
  - `local-report` khi `lease_held` là sai và không phải `--demo`, ngay sau khi có khóa.

  Có tệp cần xóa mới lấy khóa trạng thái (`timeout=1`); chưa ghi danh thì không cần khóa này; khóa bận ⟹ để lần sau.

- [ ] VD-T3 → T3k. MUT-T3 → T3e.

## T5 — tài liệu, đóng gói, chạy thử

- [ ] `USER_GUIDE_VI.md`, `docs/ghi-chu-thay-doi.md`, số phiên bản ở `A/runtime.py`.
- [ ] Dựng EXE bằng `scripts/build_desktop.py` **trước**, đặt `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới ZIP vừa dựng, chạy `test_desktop_frozen.py` và `test_desktop_uninstall_frozen.py` (thiếu biến này thì hai bộ tự bỏ qua mà vẫn xanh); ghi số test bị bỏ qua. Rồi chạy VD-T2 và VD-T3 bằng EXE với hồ sơ giả.
- [ ] Đo thời gian một lần hook ghi trước và sau; ghi số vào PROGRESS.

## Kiểm cuối

```powershell
python -m unittest discover -s tests -v
python -m compileall -q ai_collector tests scripts
python -m ai_collector demo
```

## Rủi ro

| Rủi ro | Cách chặn |
| --- | --- |
| Tệp tạm của SQLite giữ email cũ | VD-T2 quét byte mọi tệp, không chỉ đọc bảng |
| Khóa quyền làm app không mở được `R` của chính mình | đọc lại `owner.json` ngay sau khi đặt; không đọc được ⟹ trả quyền cũ, `failed` |
| Xóa nhầm khi tệp lựa chọn hỏng | `purge_unselected` chỉ chạy với trạng thái `ok` (VD-T3e) |
| Hai tiến trình cùng tạo khóa nhãn | `token` bắt buộc nằm trong giao dịch ghi |
