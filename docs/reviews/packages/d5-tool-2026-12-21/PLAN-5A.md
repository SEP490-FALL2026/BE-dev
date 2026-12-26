# PLAN — Đợt 5A (làn B và làn T) — bản 1.7 — 22/12/2026

> Đi cùng `SPEC-5A.md` 0.9.8. **SPEC thắng PLAN** về hành vi; PLAN chốt tệp, chữ ký, nơi đặt test và thứ tự. Đo trên BE `dev` `657c21167884de49c31ec08663d165c5287da033` và Tool-SEP `main` `8d6283879917bfb5762a82c20b37335b99b05891`.

**Mục tiêu:** Tool chỉ thu khi được phép, gửi bù đúng, không lẫn dữ liệu giữa hai người giữ máy; BE giữ số lớn nhất từng nhận và xét lại khuyến nghị thu hồi ngay khi có số mới.

**Thứ tự:** B0 làm trước (chốt hợp đồng gửi số liệu). B1, B2 và T0 → T1c chạy song song. T2 → T3 sau review T1c. Task E (đầu–cuối) ở mục 3.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Không sửa kỳ vọng VD. Phạm vi được sửa của một task = cột **Tệp** + cột **Test** + tệp do lệnh sinh ra (`openapi.json`, `docs/generated/`); ngoài đó ⟹ GAP. Tệp không ghi "mới" là tệp đang có. Tên trong cột nối với tiền tố ghi ngay trước nó; test BE thiếu đuôi nghĩa là `.integration-spec.ts`; test Tool ghi `test_x` nghĩa là `tests/test_x.py`.
- BE: 25 tệp mỗi thư mục (tính cả spec), 500 dòng mỗi tệp `src`, 60 dòng mỗi hàm, 8 tham số constructor, 800 dòng mỗi tệp test DB / HTTP, **400 dòng vật lý** mỗi unit spec trong `src/modules` và mỗi tệp `test/support`. Không migration. Đổi DTO / mã lỗi ⟹ `pnpm openapi:export` cùng commit; thêm import giữa module ⟹ `pnpm arch:graph`.
- Tool: chỉ thư viện chuẩn đang dùng; mọi test dùng thư mục hồ sơ tạm; không đọc `~/.claude`, `~/.codex`, `~/.gemini` thật.

## 2. Làn B (BE)

### Chỗ sát trần, đã chốt cách xử lý

| Chỗ                                     | Hiện tại         | Cách làm                                                                                                                                                                                                                                                   |
| --------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/modules/optimization/usage-rules/` | đủ 25 tệp        | Listener mới và spec của nó đặt ở `usage-rules/collector/`. Không thêm tệp nào vào `usage-rules/`; unit test của `negateForPeople` cũng ở `collector/`                                                                                                     |
| `test/support/devices-harness.ts`       | **400/400 dòng** | Đầu B0, commit riêng chỉ di chuyển sáu interface `…Wire` (dòng 8–107) sang `test/support/devices-harness.types.ts`, harness xuất lại nguyên tên nên 16 tệp dùng nó không đổi. Rồi `usageBatch` nhận thêm `acceptFromAt`; bên gọi lấy từ `h.session(token)` |
| `UsageRulesSeatService`                 | 6 dependency     | Thêm `UsageRulesRepo`, `UsageEvidenceApi` thành 8, hết chỗ                                                                                                                                                                                                 |

### Giao diện

```ts
// usage/public/usage.extension-points.ts
export interface CollectorUsageAcceptedEvent { applicationIds: readonly string[]; employeeIds: readonly string[] }
export class CollectorUsageListeners extends Listeners<CollectorUsageAcceptedEvent, DbTx> // 'usage.collector-accepted'

// optimization/usage-rules/usage-rules.repo.ts — sắp và bỏ trùng bên trong; khóa `usage-evidence:<applicationId>:<employeeId>`
lockUsageEvidence(tx: DbTx, pairs: readonly { applicationId: string; employeeId: string }[]): Promise<void>;

// optimization/usage-rules/usage-negation.service.ts — trả số khuyến nghị đã đóng
negateForPeople(tx: DbTx, input: { applicationIds: readonly string[]; employeeIds: readonly string[] }, now: Date): Promise<number>;

// optimization/ghost-seat/ghost-seat.repo.ts — id khuyến nghị G3/G4 chưa đóng, chưa khóa
// `usableOn` không có trên bản ghi: negateForPeople lấy từ LicensingUsageApi.listAssignmentIntervals trong cùng tx, ghép chainRootId với seatChainId
unclosedUsageIdsOfPeople(organizationId: string, input: { applicationIds: readonly string[]; employeeIds: readonly string[] }, tx: DbTx): Promise<string[]>;

// devices/public/devices.types.ts — DeviceIntakeContext thêm
acknowledgedFrom: Date | null; // `acknowledged_from` gốc, không áp mức sàn 6 tháng

// usage/intake-gate/intake-gate.errors.ts
export class DeviceAcceptWindowChangedError extends Error // HTTP 409 DEVICE.ACCEPT_WINDOW_CHANGED

// ai-usage.dto.ts: `acceptFromAt` bắt buộc, thời điểm có múi giờ; AiUsageBatchService.process nhận input.acceptFromAt: Date
```

`AiUsageRepo.upsertDays` giữ nguyên chữ ký; chỉ hai câu SQL đổi.

### Task

`U/` = `src/modules/usage/`, `O/` = `src/modules/optimization/`, `TI/` = `test/integration/`.

| Task                          | Tệp                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | VD               | MUT              |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------- |
| **B0** Nhận lô (§4.3)         | `U/ai-usage/ai-usage.{repo,dto,controller}.ts`, `ai-usage-batch.service.ts`; `U/intake-gate/intake-gate.{errors,http-errors}.ts`; `src/modules/devices/public/devices.types.ts`, `devices/credential/session/credential-session.service.ts` (`lockIntakeFacts` đã trả `acknowledgedFrom`, không sửa repo); `U/README.md` (luật giữ mức lớn nhất); seed `src/cli/seed/steps/collector.steps.ts`, `collector-history.policy.ts`; `prisma/models/usage.prisma` (chú thích); `test/support/devices-harness.ts`, `devices-harness.types.ts` (mới), `openapi-example-route-codes-devices.ts` | mới `TI/usage/usage-intake-merge.integration-spec.ts` (VD-26, 26b), `TI/usage/usage-intake-window.integration-spec.ts` (VD-27e); sửa `TI/usage/usage-intake`, `TI/devices/devices-stop-request`, `test/http/usage/usage-routes.http-spec.ts`, `collector.steps.spec.ts`, `src/cli/seed/steps/collector-history.policy.spec.ts` (gọi thẳng `historyUsageBody`), `ai-usage-batch.service.spec.ts`                                                                                                                                                                                                                                                                                      | 26, 26b, 27e     | 19, 20           |
| **B1** Ngày 0 response (§4.1) | `U/usage-evidence/usage-evidence.service.ts`, `O/usage-rules/usage-assessment.policy.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `usage-assessment.policy.spec.ts`, `usage-gates.policy.spec.ts`; `TI/usage/usage-evidence.integration-spec.ts`; quét tuần của VD-20(b) ở tệp mới `TI/optimization/ghost-seat-collector-zero.integration-spec.ts` (`ghost-seat-g3-g4` đã 799/800 dòng, không thêm vào đó)                                                                                                                                                                                                                                                                                                                       | 20, 20b, 20c, 21 | 14, 14b, 14c     |
| **B2** Xét lại ngay (§4.2)    | `U/public/usage.extension-points.ts`, `U/ai-usage/ai-usage-batch.service.ts`, `U/usage.module.ts`; `O/usage-rules/collector/usage-collector.listener.ts` (mới), `O/usage-rules/usage-negation.service.ts`, `usage-rules.repo.ts`, `usage-rules-seat.service.ts`, `O/ghost-seat/ghost-seat.repo.ts`, `O/optimization.module.ts`; `docs/rules/database-business.md`; README hai module                                                                                                                                                            | mới `O/usage-rules/collector/usage-collector.listener.spec.ts` (thứ tự khóa trước savepoint, 23(d) phần `employeeIds = []` gọi thẳng `negateForPeople`); sửa `U/ai-usage/ai-usage-batch.service.spec.ts` (VD-23(a)–(c), 23(d) phần holder rỗng: quyết định phát nằm ở batch), `O/usage-rules/usage-rules-seat.service.spec.ts` (constructor, đọc lại bằng chứng sau khóa); mới `TI/optimization/ghost-seat-collector-negation.integration-spec.ts` (VD-22, 22b, 22c, 23, 24, 26c), `TI/optimization/ghost-seat-collector-races.integration-spec.ts` (VD-22d, dùng `test/support/lock-wait.ts`) | 22 → 24, 26c     | 15 → 15f, 16, 17 |

- **B0, mốc trong fixture:** phiên đang dừng hoặc chờ xác nhận trả `acceptFromAt = null`, nên không lấy `null` đó dựng thân request (sẽ nhận 422 thay vì 403).
  - `usage-intake` ca chưa xác nhận: thân mang một thời điểm hợp lệ cố định để kiểm 403; xác nhận xong thì GET lại phiên và dựng thân mới.
  - `devices-stop-request` và ca dừng của `usage-intake`: dùng mốc của phiên `ACTIVE` lấy **trước** khi dừng.
  - Thiếu trường ⟹ 422 kiểm riêng ở VD-27e(e).
- **B0 xong:** commit riêng, push, CI xanh, báo SHA. Làn T dùng SHA này để ghép thử.
- **B2, listener:** lấy khóa `usage-evidence` trước savepoint; trong savepoint gọi `await negateForPeople(...)`, callback của `rules.fenced` trả `void` nên bỏ số trả về.
- **B1, B2:** mỗi task một commit. Cuối làn: CI rồi nightly đúng SHA cuối.
- Chạy lại sau B2: `TI/optimization/ghost-seat-g3-g4`, `ghost-seat-leave-pause`, `TI/usage/vendor-import-confirm`, gate `extension-wiring`.

## 3. Làn T (Tool-SEP)

### Giao diện

`ai_collector/collection_policy.py` (mới, T1a):

```python
@dataclass(frozen=True)
class Ticket: epoch: str; enrollment_id: str; allowed_tools: frozenset[str]; accept_from_at: str  # nguyên chuỗi BE trả
    # thuộc tính since: float — epoch giây của accept_from_at, dùng cho mọi bộ đọc
@dataclass(frozen=True)
class Decision: allowed: bool; reason: str | None; ticket: Ticket | None

def verify_now(state_dir, runtime_dir, *, client=None, clock=None, tick=None, owner_key=None) -> Decision
def check_cached(state_dir, runtime_dir, tools, consent_group=None, *, ticket=None, clock=None, tick=None, owner_key=None) -> Decision
def state_lock(state_dir, timeout=5)            # context manager; hết giờ => StateBusy
def read_state(state_dir) -> dict | None        # hỏng / sai schema => None
def apply_session(state_dir, *, asked_epoch, ask_seq, token_used, session) -> bool   # False: kết quả bị bỏ
def claim_runtime(runtime_dir, *, owner_key=None) -> None        # điểm vào gọi; của người khác => RuntimeOwned("runtime_other_user")
def owns_runtime(runtime_dir, *, owner_key=None) -> bool         # chỉ kiểm, không tạo
def resolve_state(runtime_dir, state_arg=None) -> Path | None    # binding thắng; khác binding => StateMismatch; chưa gắn => None
def guarded_write(state_dir, runtime_dir, tools, consent_group=None, *, ticket=None)   # context manager: state_lock + check_cached, trả Decision; mở–ghi–đóng tệp nằm trong khối này
def allowed_stores(tools) -> tuple[str, ...]    # claude → claude-projects; codex → codex-sessions; antigravity → agy-cli
def restrict_config(value, ticket, selected=None, home=None) -> dict   # cấu hình THÔ, không chạm đĩa: bỏ provider / store ngoài phạm vi;
    # nguồn khai `root`: so đường dẫn đã chuẩn hóa theo chữ với kho được phép, ngoài kho => bỏ, ghi "source_not_allowed"
def inside_store(path, store, home=None) -> bool                  # gọi trong _dir sau resolve: đích thật còn trong đúng kho
# validation.narrow_root(root, home=None, provider=None, *, store=None): có store thì chỉ xét kho đó; _dir và validate đều truyền
def may_record(state_dir, runtime_dir, enrollment_id) -> bool     # gọi dưới state_lock, cho kết quả lượt: ID trùng binding và B, không CLOSED, không uninstalling
def apply_window(config, ticket) -> dict                          # cấu hình đã nạp: since = max(since, ticket.since); hết cửa sổ => bỏ nguồn
```

`owner_key=None` ⟹ tính từ SID Windows; test truyền giá trị giả. `reason` là một trong: `not_enrolled`, `enrollment_closed`, `not_acknowledged`, `collection_stopped`, `credential_revoked`, `credential_invalid`, `retry_later`, `binding_mismatch`, `state_mismatch`, `kind_unconfirmed`, `tool_not_allowed`, `source_not_allowed`, `consent_missing`, `verification_stale`, `state_busy`, `runtime_other_user`. Mã thoát theo `be_uploader`: `not_acknowledged` 5, `collection_stopped` 4, `credential_revoked` 3, `retry_later` và `state_busy` 6, còn lại 2.

`report.load_report_config(..., *, ticket=None, selected=None)`: có `ticket` thì gọi `restrict_config` ngay sau khi giải mã JSON (trước `_profile_source`, chỗ gọi `is_dir()`), gọi `apply_window` ở cuối. `prepare_refresh_config` cũng lọc trước vòng dò kho của nó. `__main__.main(..., lease_held=False)`: worker truyền `True` khi gọi `local-report`.

Bộ đọc nhận mốc (T1a, tham số mới đều là từ khóa, mặc định `None` = hành vi cũ cho test tổng hợp; đường thật **luôn** truyền `ticket.since`):

```python
# setup.py — đường thật truyền allowed_stores(...); kho ngoài danh sách không được is_dir()
discover(home=None, resolve=resolve_command, *, stores=STORE_ORDER, providers=PROVIDERS)
write_setup_config(..., *, stores=None, providers=None)
complete_agy_profile_sources(value, home=None, *, stores=("agy-cli",))   # không còn thêm agy-app, bỏ agy-app có sẵn
# claude_enterprise.py — start = 00:00Z đầu tiên >= since; start >= end => không gọi API, trả kết quả rỗng cùng hình dạng
collect(actor_ids, now, fetch, *, since=None)
# codex_account_snapshots.py — có since: chỉ giữ ngày có 00:00Z >= since, lifetime_tokens = None, bỏ ảnh chụp observed_at < since
collect_snapshot(now, ..., since=None); load_snapshots(path, now=None, *, since=None); save_snapshot(path, snapshot, *, now=None, since=None)
# claude_usage.py, agy_account_usage.py — ngưỡng = max(hạn lưu, since)
report_snapshot(..., now=None, *, since=None)          # cả hai tệp
_discover_accounts(home=None, pids=None, *, stores=tuple(STORES))   # đường thật truyền ("agy-cli",)
# agy_hook_health.py — by_store vẫn đủ hai khóa, agy-app = 0
check(root, now=None, *, since=None, stores=("agy-cli",)) -> _usage(root, now, *, since, stores)
    # agy_account_usage.report_snapshot truyền since xuống check
# provider_status.py — chỉ dò hồ sơ của provider đang hỏi
collect(...): execution_context(providers=<tập đang hỏi>)
```

`desktop_setup.ensure_clis(..., lease_held=False)`: `setup_main` tự lấy `.Setup` (timeout 0, không được ⟹ `setup_busy` như hiện nay), gọi với `lease_held=True`, giữ khóa qua `check_accounts` tới sau lần ghi `STATUS_FILE` cuối.

`ai_collector/enrollment.py` (mới, T1c); `be_uploader.enroll` chỉ còn gọi sang đây:

```python
@contextmanager
def runtime_lease(*, instance=None, timeout=10)   # khóa app khay → .Setup → .Refresh
    # app khay truyền đúng đối tượng SingleInstance đang mở: tạo lần hai cùng tên trong một tiến trình cũng không lấy được
    # app khay ở tiến trình khác => AppRunning("app_running"); hết giờ => CollectorBusy("collector_busy")
def close_enrollment(state_dir, enrollment_id) -> bool
def wipe_runtime(runtime_dir, lease, *, hooks=None) -> None       # còn sót => WipeIncomplete(names); hooks: TrayFiles của app khay
def enroll_device(..., lease), forget_device(..., lease), rebind_if_needed(..., lease)

class TrayFiles(Protocol):            # desktop.py hiện thực; dòng lệnh truyền None
    def release(self) -> None         # hủy yêu cầu / grant, đóng TelemetryReceiver, đóng handler desktop.log, xóa trạng thái tài khoản
    def reopen(self) -> None          # luôn chạy trong finally, sau lần kiểm tệp còn sót; gắn đúng một handler
```

`RefreshController` thêm `release_log()` / `reopen_log()`, tách khỏi `close()` (hàm này còn ghi `desktop-state.json`). Dọn nhiều `R` thì chỉ `R` của app khay đang mở mới cần `TrayFiles`. `desktop_uninstall._idle` bỏ, thay bằng `runtime_lease()` sau bước `stop`.

### Task

`A/` = `ai_collector/`, `S/` = `scripts/`. Test mới đặt tên `test_VD_…`.

| Task | Tệp | Test | VD | MUT |
| --- | --- | --- | --- | --- |
| **T0** Fixture | — | `tests/be_fake.py`, `tests/test_desktop_integration.py`; toàn bộ test cũ xanh như mốc, không đổi kỳ vọng nào | — | — |
| **T1a** Cổng quyền thu | Cổng: `A/collection_policy.py` (mới), `be_credential.py`, `be_uploader.py`, `desktop_errors.py`. Lượt chạy: `desktop_worker.py` (tách thu / gửi / ghi HTML), `desktop_setup.py`, `desktop_accounts.py`, `desktop.py`, `desktop_requests.py`, `__main__.py`, `desktop_cli.py`, `desktop_cleanup.py`, `desktop_coordination.py` (`WindowsCleanupGuard`), `desktop_uninstall_launcher.py` và `desktop_uninstall_ui.py` (chỉ kiểm chủ thư mục), `claude_otel_setup.py` (khóa `.Setup`), `report_html.py` (bỏ câu gợi ý lệnh theo dõi cũ). Nguồn: `setup.py`, `report.py`, `store.py`, `validation.py`, `conversations.py`, `usage_retention.py`, `provider_status.py`, `context.py`, `doctor.py`. Số theo tài khoản: `claude_enterprise.py`, `codex_account_snapshots.py`, `claude_usage.py` (`report_snapshot`), `agy_account_usage.py` (`report_snapshot`, `_discover_accounts`), `agy_hook_health.py`. Script: `S/scheduled_upload.ps1`, `S/run_local_report.ps1`, `S/schema_probe.py`, `S/install_agy_invocation_hooks.py`, `setup.ps1` | mới `tests/test_collection_policy.py`, `test_collection_gate_paths.py`, `test_runtime_owner.py`, `test_account_window.py`, `gate_fixture.py` (dựng phiên giả dùng chung); sửa: bảng *Test cũ phải đổi* | 1 → 1g, 2, 3 (T1a), 6 (T1a), 6b, 8j (T1a), 8l (T1a), 8m (a)(c), 15b | 1 → 1g, 2, 3, 4, 6b, 8o, 8p (a)(c), 8q (app khay, dòng lệnh), 13c |
| **T1b** Bộ ghi nền, hỏi theo nhóm | `S/agy_invocation_hook.py`, `S/agy_cli_statusline.py`, `S/install_agy_invocation_hooks.py`; `A/agy_invocation.py`, `agy_cli_account.py`, `claude_otel.py`, `claude_otel_setup.py`, `claude_usage.py` (`ingest`), `desktop_hook_job.py`, `desktop_setup.py`, `desktop_accounts.py`, `desktop.py`, `desktop_panel.py`, `desktop_worker.py` (`try_initialize_hooks`), `desktop_errors.py`, `agy_hook_health.py`; `setup.ps1` | mới `tests/test_background_writers_gate.py`, `test_consent_groups.py`; sửa: bảng dưới | 1d (OTel), 4, 5, 5b, 5c, 7, 7b, 7c, 8m (b) | 5, 5b, 5c, 6, 7, 7b, 8j, 8p (b) |
| **T1c** Ghi danh, xóa, gỡ | `A/enrollment.py` (mới); `A/be_uploader.py`, `be_credential.py`, `desktop_coordination.py`, `desktop_uninstall.py`, `desktop_uninstall_ui.py`, `desktop_uninstall_launcher.py` (bỏ lựa chọn giữ dữ liệu), `desktop_cleanup.py`, `desktop_worker.py` (`rebind_required`; đóng / mở lại `desktop.log`), `desktop_requests.py`, `desktop.py`, `desktop_panel.py`, `desktop_errors.py`, `__main__.py` | mới `tests/test_enrollment.py`, `test_enrollment_crash.py` (giết tiến trình sau từng bước), `test_wipe_runtime.py`; sửa: bảng dưới | 8 → 8i, 8j (bộ gỡ), 8k, 8l (T1c), 8m (d) và phần ghi danh của (a)–(c), 9 | 8 → 8n (trừ 8j), 8p (d), 8q (bộ gỡ), 8r, 8s |
| **T2** Gửi bù, biên nhận | `A/be_uploader.py`, `be_batch.py`, `be_client.py`, `report.py`, `reader.py`, `store.py`, `validation.py`, `desktop_worker.py`, `desktop.py`, `desktop_requests.py`, `desktop_panel.py`, `__main__.py`; `S/scheduled_upload.ps1`; `be-integration/spec.md` | mới `tests/test_upload_window.py`, `test_upload_receipt.py`, `test_upload_missing.py`; sửa `tests/be_fake.py` (luật §4.3), `test_be_uploader`, `test_be_batch`, `test_report`, `test_desktop_requests` | 3 (T2), 10 → 16c (trừ 15b; 12f chỉ (a)(b)) | 9, 10 → 10h, 10i ba biến thể đầu, 11, 12, 12b, 13, 13b |
| **T3** Tự gửi, hiển thị (**đã chuyển** sang `d5b-tai-khoan-ai-2026-12-25/PLAN-DOT-5.md` Phần 2) | `A/__main__.py` (`auto-send`, phần hỏi / tự gửi của `scheduled-run`), `be_uploader.py` và `desktop_worker.py` (tập công cụ của lượt qua lần dựng lại), `desktop.py`, `desktop_requests.py`, `desktop_panel.py`, `report_html.py`; `S/scheduled_upload.ps1`, `S/install_schedule.ps1`; `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md`, `docs/RUNBOOK-IT.md` (mới) | mới `tests/test_auto_send.py`; sửa `test_be_uploader`, `test_schedule`, `test_report` | 6 (T3), 12f (c)(d)(e), 17 → 19 | 10i ba biến thể cuối, 18, 18b |
| **E** Đầu–cuối | — | kịch bản VD-25 trên máy thử, dữ liệu tổng hợp, BE chạy cục bộ. **Lần 1** khi có bản đầu của T2 và B0: chỉ ghi danh, gửi, gửi lại, dừng, bật lại; ghi các bước còn chờ. **Lần 2** trên SHA cuối của cả hai làn: trọn VD-25, gồm khuyến nghị `G4` (cần B2) và gỡ cài đặt. Neon viết các bước, Owner chạy | 25 | — |

- Mỗi gói T kết thúc bằng toàn bộ `python -m unittest discover -s tests` xanh. Dừng chờ review sau **T1c** và sau **T3**.
- T1c và T3: thêm `python scripts/build_desktop.py`; ghi vào PROGRESS kết quả đóng gói, số test bị `skipped` và lệnh để Owner chạy ca W trên ZIP.
- E: ghi hai SHA, số từng ngày ở Tool và BE, kết quả từng bước. Số lệch, người mới thấy ngày trước mốc của họ, hoặc gỡ còn credential ⟹ dừng, không merge.
- T1a rất rộng, làm theo thứ tự, mỗi dòng ít nhất một commit: (1) `collection_policy.py` cùng unit test và `owner.json`; (2) `restrict_config`, `setup.py`; (3) bảng đường A–L của SPEC §3.1, mỗi đường một commit; (4) mốc cho số theo tài khoản, mỗi bộ đọc một commit; (5) tách ba bước thu / gửi / ghi HTML cuối cùng.

**Chốt thêm cho từng gói (theo `egm/10`, `egm/11`):**

| Gói | Điều phải làm |
| --- | --- |
| T1a | Lệnh `scheduled-run --state DIR` bản tối thiểu: chạy cùng worker đã qua cổng. `desktop_cli` cũng nhận lệnh này (chuyển cho app khay như `desktop-upload`). `scheduled_upload.ps1` cả hai nhánh chỉ gọi nó và trả mã thoát; việc ghi `scheduled-upload-status.json`, kể cả trường hợp app khay ghi tiếp kết quả cuối, chuyển sang Python. `test_schedule` đổi trong cùng commit (`SPEC §3.1 D: script tự ghi trạng thái ⟹ Python ghi`) |
| T1a | Mọi POST `/ai-usage-batches` thật gửi kèm `acceptFromAt` nguyên chuỗi từ vé, **cả hai nửa sau 413**; có test kiểm thân request. BE sau B0 trả 422 nếu thiếu. Xử lý 409, gửi bù, biên nhận vẫn ở T2 |
| T1a | Trong cùng commit với dòng trên: bỏ dựng và gửi `ai-tool-status-snapshots` (VD-15b). `be_status.py` và test của nó giữ nguyên |
| T1a | Bảng khóa ở SPEC §3.3 làm ngay từ T1a cho `local-report` (kể cả `--demo`), `be-upload`, `setup`, cài / sửa / gỡ hook, `claude-telemetry install` / `uninstall`, và kết quả lượt (`may_record`). `install_agy_invocation_hooks.main(..., lease_held=False)`: `check(repair=True)` truyền `True` vì `check_main` đã giữ `.Setup`; `try_initialize_hooks` → `initialize_packaged_hooks` cũng truyền `True` sau khi tự lấy `.Setup`, và nhận `ticket` của lượt để hỏi lại cổng. `try_initialize_hooks` chuyển ra khỏi `_refresh_once`, chạy sau khi worker nhả `.Refresh`; không lấy được `.Setup` ngay thì bỏ qua, lượt sau làm |
| T1a | `agy_hook_health.check`, `self_test`, `--repair` mở ledger thật: hỏi cổng trước khi mở. `agy_account_usage.report_snapshot` cũng gọi `check` nên đi cùng cổng. App khay chỉ khởi `HookTask` khi cổng `ALLOW`, để máy chưa ghi danh không hiện lỗi hook |
| T1a | `cleanup_after_success` đang xin `.Setup` khi worker giữ `.Refresh`, ngược thứ tự khóa của SPEC §3.1: tách phần cần `.Setup` ra chạy sau khi nhả `.Refresh` |
| T1a | `desktop_errors.py`: thêm mọi `reason` ở mục Giao diện vào danh sách mã công khai của cả setup lẫn worker; giữ `accountsSkipped` khi đi qua `setup_failure_state`. T1b thêm `codex_quota_missing`; T1c thêm `rebind_required`, `wipe_incomplete`, `app_running`, `collector_busy` và các mã ghi danh của SPEC §3.3. Mỗi gói có test đưa mã từ tiến trình con tới trạng thái app khay |
| T1b | Bước chuẩn bị hook sau lượt chạy: chỉ gọi khi `AGY_HOOKS` = có |
| T1a | `setup.ps1`, `run_local_report.ps1`: lệnh `runtime-check` ngay sau khi có Python; trả `runtime_other_user` ⟹ dừng, in câu ở SPEC P21. `run_local_report.ps1` bỏ `Invoke-Item`, truyền `--open` trừ khi có `-NoOpen`; các kiểm tra ở dòng 175–190 chuyển sang Python, chạy trước lần mở đầu tiên. `setup.ps1` từ chối `-VenvDir` trùng hoặc nằm trong `.runtime` |
| T1b | `agy_cli_account.status_account` nhận `since`, bỏ ảnh chụp cũ hơn mốc. `agy_invocation_steps.py` **không sửa**: chỉ xem loại bước để tính chỉ số, không lưu nội dung, và chỉ chạy khi hook đã qua cổng (SPEC §3.1, đoạn mốc ghi danh) |
| T1c | Worker kiểm `be-binding.json` trước khi lấy `.Refresh` và kiểm lại ngay sau khi có; lệch ⟹ nhả khóa, `rebind_required`, làm lại một lần. App khay gắn lại **trước** khi dựng `RefreshController`, vì lớp này mở `desktop.log` |
| T1c | `close_enrollment` kèm hủy yêu cầu chờ và grant của `ControlBroker` thuộc lần ghi danh đã đóng |
| T2 | `report.py` thêm vào mỗi mục `histories` trường `source_evidence: {"earliest": "YYYY-MM-DD" hoặc null, "store": "present" hoặc "missing"}`, lấy từ bộ đọc thật; `be_batch` dùng trường này cho `missing` và để không coi ngày trước `earliest` là `COVERED`. `day_coverage` giữ nghĩa cũ vì báo cáo HTML đang dùng |

**Bộ đọc giữ nguyên theo gói, nhưng phải chứng minh bị chặn từ chỗ gọi:**

| Gói | Spy ở | Bộ đọc |
| --- | --- | --- |
| T1a | `test_collection_gate_paths` | `desktop_codex_status.py`, `desktop_agy.py`, `claude_accounts.py`, `agy_local.py`, `reader.py` (sửa ở T2), `desktop_jobs.py` (đăng nhập), `agy_hook_registration.py` |
| T1a | `test_collection_gate_paths` | đường hàng L và nguồn ngoài phạm vi: `config.py`, `canary.py`, `receiver.py`, `commandcode.py`, `opencode.py` và bộ đọc Gemini không được gọi khi chạy thật |
| T1b | `test_background_writers_gate` | `agy_invocation_steps.py` |

`desktop_agents.py` chỉ đọc lựa chọn công cụ trong `R`, không phải dữ liệu nhân viên: chỉ cần kiểm chủ thư mục.

**Test cũ phải đổi.** Không tạo cờ bỏ qua cổng để giữ test xanh; ca được phép dựng trạng thái, binding, credential và đồng ý **giả** trong hồ sơ tạm bằng một hàm dùng chung `tests/gate_fixture.py` (mới, T1a).

| Gói | Test | Đổi gì |
| --- | --- | --- |
| T1a | `test_runner`, `test_canary`, `test_gemini_report`, `test_gemini_audit`, `test_agy_local`, `test_agy_transcript` | lệnh thử nghiệm ở hàng L nay trả `command_disabled`, mã 2, không tạo DB. Phần kiểm thuật toán chuyển sang gọi hàm bên trong với dữ liệu tổng hợp, không bỏ khẳng định nào về số |
| T1a | `test_doctor`, `test_gemini_audit` (`provider-status`) | chưa ghi danh ⟹ mã 2; phần nội dung kiểm bằng hàm `check` / `collect` |
| T1a | `test_claude_integration`, `test_desktop_agent_selection`, `test_desktop_runtime` (`hooks-install`) | thêm phiên giả hợp lệ; thêm ca `--uninstall` vẫn chạy khi `DENY` |
| T1a | `test_desktop_frozen` (`hooks-check`, `hooks-install`) | dựng phiên giả; thêm ca `DENY`; số của `agy-app` nay bằng 0 |
| T1a | `test_agy_account_usage` (khóa của watcher), `test_desktop_integration` (danh sách lệnh) | lệnh theo dõi cũ trả `command_disabled`; xóa `watch`, `_watch`, `watcher_lock` cùng test của chúng, giữ `Ledger` và test |
| T1a | `test_launcher`, `test_desktop_requests` (broker ghi kết quả) | lệnh `runtime-check` trước `local-report`; trình mở giả kiểm thứ tự kiểm rồi mới mở, và ca `-NoOpen`; dựng binding và `enrollmentId` giả; thêm ca ID đổi ⟹ không ghi |
| T1a | `test_desktop_coordination` | guard ghi `desktop-state.json` chỉ khi đang giữ khóa; ca worker đóng gói chuẩn bị hook không xin lại `.Setup`; đổi lần ghi danh giữa hai khóa ⟹ bỏ bước (VD-8k(e), phần không cần `enrollment.py`) |
| T1a | `test_setup_script`, `test_portable_agy_package`, `test_agy_windows_attribution` | chưa ghi danh ⟹ `setup.ps1` bỏ qua bước hook và `doctor`, mã 0; ca có cài hook dùng phiên giả |
| T1a | `test_desktop_worker`, `test_be_uploader` (chỉ usage, `acceptFromAt`), `test_desktop_setup`, `test_desktop_accounts` (`accountsSkipped`), `test_desktop_integration` (lỗi trước khi thu: không HTML, `report = null`), `test_schedule`, `test_agy_hook_health`, `test_desktop_cleanup` | theo SPEC §3.1 |
| T1b | `test_desktop_accounts` (tự logout), `test_desktop_codex_status`, `test_desktop_frozen` | hỏi trước khi logout |
| T1b | `test_desktop_app` (tự bật khởi động, tự chuẩn bị hook), `test_desktop_claude_telemetry` (tự cấu hình) | chỉ làm khi nhóm tương ứng được trả lời "có" |
| T1b | `test_setup_script`, `test_portable_agy_package`, `test_agy_windows_attribution` | chạy không tương tác ⟹ "không", trừ khi truyền cờ của nhóm |
| T1b | `test_claude_otel`, `test_agy_invocation` | cổng trước khi ghi |
| T1c | `test_be_uploader` (credential còn hoạt động mà nhập mã khác) | `already_enrolled`, không POST |
| T1c | `test_desktop_uninstall`, `test_desktop_uninstall_ui`, `test_desktop_uninstall_frozen` | bỏ ô chọn giữ dữ liệu, luôn xóa |
| T1c | `test_desktop_worker`, `test_desktop_requests` (gắn lại, hủy hàng chờ) | `rebind_required`, hủy yêu cầu chờ |

## 4. Review Focus

Ca dễ gặp ngoài đời mà bảng VD nói ít; coder thêm test ở task ghi kèm, kết quả khác cột giữa ⟹ ghi GAP loại (c) của prompt.

| Ca                                                        | Hành vi mong đợi                                         | Task |
| --------------------------------------------------------- | -------------------------------------------------------- | ---- |
| Nhân viên tắt máy lúc 17:00, mở lại hôm sau               | lượt sau gửi bù ngày thiếu, không gửi trùng ngày đã xong | T2   |
| Thư mục hồ sơ Windows có dấu tiếng Việt hoặc khoảng trắng | mọi tệp trạng thái đọc / ghi được                        | T1a  |
| Ổ đĩa đầy khi ghi tệp trạng thái                          | cổng `DENY`, tệp cũ còn nguyên                           | T1a  |
| Hai người dùng Windows, mỗi người một thư mục cài | mỗi người một `R` và một `B`, chạy cùng lúc không chờ khóa của nhau | T1c |
| Người dùng mở báo cáo HTML bằng trình duyệt đúng lúc ghi danh lại | Windows cho xóa thì đi tiếp; hết 2 giây thử lại mà tệp còn bị giữ thì `wipe_incomplete`, nêu đúng tệp, không POST | T1c |
| Lô gửi có hai công cụ cùng thuộc một ứng dụng             | một sự kiện, `applicationIds` không trùng                | B2   |

## 5. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                           |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0 | 22/12 | Bản đầu                                                                                                                                                                                                            |
| 1.1 | 22/12 | Theo `egm/10`: `scheduled-run` tối thiểu và `acceptFromAt` vào T1a; đường mở ledger của kiểm hook; thứ tự khóa khi dọn; worker và broker vào T1c; bằng chứng nguồn ở `report.py`; nguồn `usableOn`; nơi kiểm VD-23 |
| 1.2 | 22/12 | Trần 400 dòng của `test/support`: tách kiểu khỏi `devices-harness.ts` trước khi thêm `acceptFromAt`. Coder cả hai làn là Neon (`D22-45`)                                                                           |
| 1.3 | 22/12 | Theo `egm/11` (5 Critical, 10 Required, đã đối chiếu mã Tool-SEP) và `D22-47`: chủ thư mục cài; `setup.py` và bốn bộ đọc số theo tài khoản vào T1a; khóa `.Setup` suốt lượt cài; watcher nhả tệp khóa; ai được xóa `R`; ngừng gửi trạng thái đăng nhập ở T1a; bảng test cũ phải đổi; `MUT-10i` chia T2 / T3; task E; mốc trong fixture B0. Thêm hai điểm điều phối tự thấy: `desktop.log` do app khay giữ, `setup.ps1` chạy trước ghi danh |
| 1.4 | 22/12 | Theo `egm/12` và `D22-50`: ba loại khóa cho mọi đường mở `R`; lọc cấu hình thô trước lần dò kho; cách chọn `B`; tắt lệnh theo dõi cũ; Python ghi trạng thái lịch; tách `release_log`; phân rõ 8j–8m, 8p, 13b; E lần 1 không kiểm `G4` |
| 1.5 | 22/12 | Theo `egm/13`: `may_record` cho kết quả lượt; chuẩn bị hook chạy sau khi nhả `.Refresh`; `restrict_config` xử lý nguồn khai `root`; 8m, 8p chia theo chữ cái; thêm `test_launcher` và phần broker vào T1a |
| 1.6 | 22/12 | Theo `egm/14`: `inside_store`; guard và `test_desktop_coordination` vào T1a; `--open`; truyền khóa qua bước chuẩn bị hook của worker |
| 1.7 | 22/12 | Theo `egm/15`, chỉ làn T: `narrow_root(store=…)`; vé của lượt cho bước chuẩn bị hook; kiểm trước `--open`; `-VenvDir` |
