# PLAN Đợt 6 lát T — Tool: bảo vệ và dọn dữ liệu trên máy

- **Bản:** 0.1 (25/12/2026), theo [SPEC-D6-T.md](SPEC-D6-T.md) 0.1. **Chưa giao.** Tên hàm lấy từ mã 1.5.11 kèm bản vá R10; kiểm lại sau Đợt 5.
- **Một nhánh** `feat/d6-tool-local-data` ở repo Tool-SEP, PR vào `main`. Thứ tự: T4 → T2a → T2b → T2c → T1 → T3 → T5. T4 đi trước để bớt một nơi có email.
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
- `convert`: `PRAGMA secure_delete=ON`, một giao dịch `BEGIN IMMEDIATE`, chuyển từng giá trị khác nhau; sau đó `VACUUM` và `PRAGMA wal_checkpoint(TRUNCATE)`. Trả `False` khi còn việc. Lưu ở `label_key` cột `compacted`, chỉ đặt 1 khi cả hai lệnh cuối xong. **Không** dùng `reclaim_space`, vì hàm đó bỏ qua khi ít trang trống.
- Hàm DPAPI bọc ở một chỗ để test thay bằng bản giả. Hệ không phải Windows ⟹ `SealError`.

- [ ] VD-T2b; tạo khóa từ hai kết nối cùng lúc chỉ ra một khóa. MUT-T2b.

## T2b — ba sổ SQLite

**Tệp:** sửa `A/claude_usage.py`, `A/agy_account_usage.py`, `A/agy_invocation.py`, `A/agy_cli_account.py`, `A/usage_retention.py`, `A/report_html.py`; tạo `tests/test_sealed_ledgers.py`.

| Chỗ | Đổi |
| --- | --- |
| `UsageLedger._store_request` | ghi `token(email)`; so `prior` theo từng trường, riêng email dùng `same` |
| `_aggregate` | nhận `reveal`; `account['email']` chỉ thay khi giải được; khóa gộp vẫn là `account_key` |
| `Ledger.record` | ghi `token`; lỗi ⟹ `NULL`, lý do `label_unavailable` |
| `Ledger._summary` | gộp theo email đã giải; giải không được ⟹ nhánh chưa gắn |
| `report_snapshot` của Antigravity | giải ở vòng đọc từng tệp, **trước** `INSERT` vào sổ trộn; sổ trộn nằm trong bộ nhớ và giữ email thường |
| `InvocationLedger.handle`, `_reconcile` | `email_before`, `email_after` là nhãn; so `before` với email hiện tại bằng nhãn; nhãn được chép thẳng sang `events` |
| `CliStatusStore.record`, `status_account` | mở giao dịch `BEGIN IMMEDIATE`; ghi nhãn; đọc thì giải rồi mới kiểm dạng email |
| `maintain_usage` | sau khi dọn hạn, gọi `convert` cho **cả ba** sổ, không lọc theo `providers`; việc dọn hạn vẫn lọc như cũ |

- `view = object.__new__(InvocationLedger)` ở `report_snapshot` bỏ qua `__init__`: đối tượng nhãn phải tạo lười, không tạo trong `__init__`.
- `agy_hook_health.py` chỉ dùng `email IS NOT NULL`: giữ nguyên.
- Báo cáo HTML: tài khoản Claude có `email = None` hiện _Tài khoản chưa đọc được email_ thay vì bị bộ lọc `isinstance(..., str)` bỏ mất.

- [ ] VD-T2c → T2i. Sổ dạng cũ trong test dựng bằng câu SQL của bản 1.5.11 chép vào test, không dựng bằng mã mới.
- [ ] MUT-T2 cho từng cột, T2c, T2d, T2e, T2f.

> **Điểm dừng 1:** trọn bộ test; so báo cáo của cùng dữ liệu giả trước và sau T2b, chỉ khác giờ chạy.

## T2c — hai tệp JSON

**Tệp:** sửa `A/codex_account_snapshots.py` (`_read_snapshots`, `_write_snapshots`), `A/account_refs.py` (5B), `A/usage_retention.py`; thêm ca vào test của từng tệp.

- Chỉ đổi ở lớp đọc và ghi tệp; dạng trong bộ nhớ giữ nguyên.
- Tệp còn dạng cũ thì phải ghi lại dù nội dung không đổi: phép `rows != previous` không đủ, bộ đọc trả thêm cờ _còn dạng cũ_.
- `ai-accounts.json` chuyển ở cùng bước dọn định kỳ và không cần vé có `account_identity`, vì chỉ đổi dạng lưu, không đọc thêm tài khoản nào.

- [ ] VD-T2 (quét byte toàn `R`), VD-T2c phần Codex, VD-T2j.

## T1 — khóa quyền `R`

**Tệp:** tạo `A/runtime_acl.py`, `tests/test_runtime_acl.py`; sửa `A/desktop.py` (lúc mở app, sau `claim_runtime`), `A/__main__.py` và `A/desktop_worker.py` (đầu lượt thu, sau khi xác nhận chủ), `A/desktop_errors.py`.

```python
def lock_runtime(runtime_dir: Path) -> Literal['ok', 'changed', 'skipped', 'failed']: ...
```

- Dùng `advapi32`: `GetNamedSecurityInfoW` để đọc, `ConvertStringSecurityDescriptorToSecurityDescriptorW` với `D:P(A;OICI;FA;;;<SID>)(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)` để dựng, `SetNamedSecurityInfoW` để đặt. SID lấy từ `desktop_windows._user_sid()`. Không gọi `icacls`, vì chữ hiển thị theo ngôn ngữ máy.
- _Đang đúng_ = DACL được bảo vệ và chỉ có đúng ba chủ thể trên. So theo SID, không so chuỗi.
- `_read_owner_file` đã đổi `OSError` thành `invalid`, và `claim_runtime` đổi `invalid` thành `runtime_other_user`: giữ nguyên. Soát các chỗ đọc `R` **trước** `claim_runtime` (tệp trạng thái, khóa, log) để `PermissionError` không thoát ra ngoài.

- [ ] VD-T1 → T1e. MUT-T1, T1b.

## T3 — dọn khi bỏ chọn

**Tệp:** tạo `A/tool_data.py`, `tests/test_tool_data.py`; sửa `A/desktop.py` (`_select_agents`), `A/desktop_panel.py` (hộp hỏi; mẫu: hộp đăng xuất Codex), `A/desktop_cleanup.py`, `A/desktop_worker.py`, `A/account_refs.py`.

```python
def has_data(runtime: Path, tool: str) -> bool: ...
def purge_tools(runtime: Path, tools: Iterable[str], *, reports: bool) -> list[str]: ...   # tên tệp chưa xóa được
def purge_unselected(root: Path) -> list[str]: ...   # chỉ khi load_agent_selection trả 'ok'
```

- Bảng tệp theo công cụ nằm **một** chỗ ở `tool_data.py`. Xóa theo tên cố định trong `R`, bỏ qua liên kết như `usage_retention._owned_file`.
- `_select_agents`: kiểm bận như hiện nay → có dữ liệu thì mở hộp → `save_agents` → `self.telemetry.close()` → `purge_tools` trong `state_lock`. Hộp đang mở mà lượt thu bắt đầu hoặc lựa chọn đã đổi ⟹ hủy hộp, không lưu.
- `save_agents` tự giữ `state_lock` rồi nhả, nên lấy khóa lần nữa cho bước xóa, không lồng.
- Báo cáo HTML: chỉ xóa tệp có trong sổ `desktop-report-owned.json` và còn đúng dấu vân tay, như `_prune_reports`, nhưng kể cả báo cáo đang hiện; sau đó `state['report']` về rỗng.
- `purge_unselected` gọi lúc mở app và đầu lượt thu, sau khi xác nhận chủ `R`.

- [ ] VD-T3 → T3i. MUT-T3 → T3d.

## T5 — tài liệu, đóng gói, chạy thử

- [ ] `USER_GUIDE_VI.md`, `README.md`, `docs/ghi-chu-thay-doi.md`, số phiên bản ở `A/runtime.py`.
- [ ] Dựng EXE bằng `scripts/build_desktop.py`, chạy VD-T2 và VD-T3 bằng EXE với hồ sơ giả.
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
