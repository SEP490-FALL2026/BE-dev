# PLAN — Đợt 5A (làn B và làn T) — bản 1.2 — 22/12/2026

> Đi cùng `SPEC-5A.md` 0.9.3. **SPEC thắng PLAN** về hành vi; PLAN chốt tệp, chữ ký, nơi đặt test và thứ tự. Đo trên BE `dev` `657c21167884de49c31ec08663d165c5287da033` và Tool-SEP `main` `8d6283879917bfb5762a82c20b37335b99b05891`.

**Mục tiêu:** Tool chỉ thu khi được phép, gửi bù đúng, không lẫn dữ liệu giữa hai người giữ máy; BE giữ số lớn nhất từng nhận và xét lại khuyến nghị thu hồi ngay khi có số mới.

**Thứ tự:** B0 làm trước (chốt hợp đồng gửi số liệu). B1, B2 và T0 → T1c chạy song song. T2 → T3 sau review T1c. VD-25 (đầu–cuối) khi cả hai làn xong.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Không sửa kỳ vọng VD. Sửa tệp ngoài cột "Tệp" ⟹ GAP.
- BE: 25 tệp mỗi thư mục (tính cả spec), 500 dòng mỗi tệp `src`, 60 dòng mỗi hàm, 8 tham số constructor, 800 dòng mỗi tệp test DB / HTTP, **400 dòng vật lý** mỗi unit spec trong `src/modules` và mỗi tệp `test/support`. Không migration. Đổi DTO / mã lỗi ⟹ `pnpm openapi:export` cùng commit; thêm import giữa module ⟹ `pnpm arch:graph`.
- Tool: chỉ thư viện chuẩn đang dùng; mọi test dùng thư mục hồ sơ tạm; không đọc `~/.claude`, `~/.codex`, `~/.gemini` thật.

## 2. Làn B (BE)

### Chỗ sát trần, đã chốt cách xử lý

| Chỗ                                     | Hiện tại         | Cách làm                                                                                                                                                                                                                                                   |
| --------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/modules/optimization/usage-rules/` | đủ 25 tệp        | Listener mới và spec của nó đặt ở `usage-rules/collector/`. Không thêm tệp nào vào `usage-rules/`; unit test của `negateForPeople` cũng ở `collector/`                                                                                                     |
| `test/support/devices-harness.ts`       | **400/400 dòng** | Đầu B0, commit riêng chỉ di chuyển năm interface `…Wire` (dòng 8–107) sang `test/support/devices-harness.types.ts`, harness xuất lại nguyên tên nên 16 tệp dùng nó không đổi. Rồi `usageBatch` nhận thêm `acceptFromAt`; bên gọi lấy từ `h.session(token)` |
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
| **B0** Nhận lô (§4.3)         | `U/ai-usage/ai-usage.{repo,dto,controller}.ts`, `ai-usage-batch.service.ts`; `U/intake-gate/intake-gate.{errors,http-errors}.ts`; `src/modules/devices/public/devices.types.ts`, `devices/credential/session/credential-session.service.ts` (`lockIntakeFacts` đã trả `acknowledgedFrom`, không sửa repo); seed `src/cli/seed/steps/collector.steps.ts`, `collector-history.policy.ts`; `prisma/models/usage.prisma` (chú thích); `test/support/devices-harness.ts`, `devices-harness.types.ts` (mới), `openapi-example-route-codes-devices.ts` | mới `TI/usage/usage-intake-merge.integration-spec.ts` (VD-26, 26b), `TI/usage/usage-intake-window.integration-spec.ts` (VD-27e); sửa `TI/usage/usage-intake`, `TI/devices/devices-stop-request`, `test/http/usage/usage-routes.http-spec.ts`, `collector.steps.spec.ts`, `ai-usage-batch.service.spec.ts`                                                                                                                                                                                                                                                                                      | 26, 26b, 27e     | 19, 20           |
| **B1** Ngày 0 response (§4.1) | `U/usage-evidence/usage-evidence.service.ts`, `O/usage-rules/usage-assessment.policy.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `usage-assessment.policy.spec.ts`, `usage-gates.policy.spec.ts`; `TI/usage/usage-evidence.integration-spec.ts`; quét tuần của VD-20(b) ở tệp mới `TI/optimization/ghost-seat-collector-zero.integration-spec.ts` (`ghost-seat-g3-g4` đã 799/800 dòng, không thêm vào đó)                                                                                                                                                                                                                                                                                                                       | 20, 20b, 20c, 21 | 14, 14b, 14c     |
| **B2** Xét lại ngay (§4.2)    | `U/public/usage.extension-points.ts`, `U/ai-usage/ai-usage-batch.service.ts`, `U/usage.module.ts`; `O/usage-rules/collector/usage-collector.listener.ts` (mới), `O/usage-rules/usage-negation.service.ts`, `usage-rules.repo.ts`, `usage-rules-seat.service.ts`, `O/ghost-seat/ghost-seat.repo.ts`, `O/optimization.module.ts`; `docs/rules/database-business.md`; README hai module                                                                                                                                                            | mới `O/usage-rules/collector/usage-collector.listener.spec.ts` (thứ tự khóa trước savepoint, 23(d) phần `employeeIds = []` gọi thẳng `negateForPeople`); sửa `U/ai-usage/ai-usage-batch.service.spec.ts` (VD-23(a)–(c), 23(d) phần holder rỗng: quyết định phát nằm ở batch), `O/usage-rules/usage-rules-seat.service.spec.ts` (constructor, đọc lại bằng chứng sau khóa); mới `TI/optimization/ghost-seat-collector-negation.integration-spec.ts` (VD-22, 22b, 22c, 23, 24, 26c), `TI/optimization/ghost-seat-collector-races.integration-spec.ts` (VD-22d, dùng `test/support/lock-wait.ts`) | 22 → 24, 26c     | 15 → 15f, 16, 17 |

- **B0 xong:** commit riêng, push, CI xanh, báo SHA. Làn T dùng SHA này để ghép thử.
- **B2, listener:** lấy khóa `usage-evidence` trước savepoint; trong savepoint gọi `await negateForPeople(...)`, callback của `rules.fenced` trả `void` nên bỏ số trả về.
- **B1, B2:** mỗi task một commit. Cuối làn: CI rồi nightly đúng SHA cuối.
- Chạy lại sau B2: `TI/optimization/ghost-seat-g3-g4`, `ghost-seat-leave-pause`, `TI/usage/vendor-import-confirm`, gate `extension-wiring`.

## 3. Làn T (Tool-SEP)

### Giao diện của `ai_collector/collection_policy.py` (mới, T1a)

```python
@dataclass(frozen=True)
class Ticket: epoch: str; enrollment_id: str; allowed_tools: frozenset[str]; accept_from_at: str  # nguyên chuỗi BE trả
@dataclass(frozen=True)
class Decision: allowed: bool; reason: str; ticket: Ticket | None

def verify_now(state_dir, runtime_dir, *, client=None, clock=None, tick=None) -> Decision
def check_cached(state_dir, runtime_dir, tools, consent_group=None, *, ticket=None, clock=None, tick=None) -> Decision
def state_lock(state_dir, timeout=5)            # context manager; hết giờ => StateBusy
def read_state(state_dir) -> dict | None        # hỏng / sai schema => None
def apply_session(state_dir, *, asked_epoch, ask_seq, token_used, session) -> bool   # False: kết quả bị bỏ
```

T1c thêm `ai_collector/enrollment.py`: `close_enrollment(state_dir, enrollment_id)`, `wipe_runtime(runtime_dir, lease)`, `enroll_device(...)`, `forget_device(...)`, `rebind_if_needed(...)`. `be_uploader.enroll` chỉ còn gọi sang đây.

### Task

`A/` = `ai_collector/`. Test mới đặt tên `test_VD_…`.

| Task                              | Tệp                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Test                                                                                                                                                                                                                                                                                                                     | VD                                 | MUT                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ----------------------- |
| **T0** Fixture                    | `tests/be_fake.py`, `tests/test_desktop_integration.py`                                                                                                                                                                                                                                                                                                                                                                                                                | toàn bộ test cũ xanh như mốc, không đổi kỳ vọng nào                                                                                                                                                                                                                                                                      | —                                  | —                       |
| **T1a** Cổng quyền thu            | `A/collection_policy.py` (mới); `A/be_credential.py`, `be_uploader.py`, `desktop_worker.py` (tách thu / gửi / ghi HTML), `desktop_setup.py`, `desktop_accounts.py`, `desktop.py`, `desktop_requests.py`, `__main__.py`, `desktop_cli.py`, `report.py`, `store.py`, `validation.py`, `conversations.py`, `usage_retention.py`, `provider_status.py`, `doctor.py`, `agy_hook_health.py`, `desktop_cleanup.py`; `scripts/scheduled_upload.ps1`, `scripts/schema_probe.py` | mới `tests/test_collection_policy.py`, `tests/test_collection_gate_paths.py`; sửa `test_desktop_worker`, `test_be_uploader`, `test_desktop_setup`, `test_desktop_accounts`, `test_desktop_integration` (lỗi trước khi thu: không HTML, `report = null`), `test_schedule`, `test_agy_hook_health`, `test_desktop_cleanup` | 1 → 1g, 2, 3 (T1a), 6 (T1a), 6b    | 1 → 1e, 2, 3, 4, 6b     |
| **T1b** Bộ ghi nền, hỏi theo nhóm | `scripts/agy_invocation_hook.py`, `agy_cli_statusline.py`, `install_agy_invocation_hooks.py`; `A/agy_account_usage.py`, `agy_invocation.py`, `claude_otel.py`, `claude_otel_setup.py`, `desktop_hook_job.py`, `desktop_setup.py`, `desktop_accounts.py`, `desktop.py`, `desktop_panel.py`, `desktop_worker.py` (`try_initialize_hooks`), `agy_hook_health.py`; `setup.ps1`                                                                                             | mới `tests/test_background_writers_gate.py`, `tests/test_consent_groups.py`; sửa `test_claude_otel`, `test_agy_invocation`, `test_desktop_codex_status`, `test_desktop_frozen`                                                                                                                                           | 1d (OTel), 4, 5, 5b, 5c, 7, 7b, 7c | 5, 5b, 5c, 6, 7, 7b, 8j |
| **T1c** Ghi danh, xóa, gỡ         | `A/enrollment.py` (mới); `A/be_uploader.py`, `be_credential.py`, `desktop_coordination.py`, `desktop_uninstall.py`, `desktop_uninstall_ui.py`, `desktop_cleanup.py`, `desktop_worker.py`, `desktop_requests.py`, `desktop.py`, `desktop_panel.py`, `__main__.py`                                                                                                                                                                                                       | mới `tests/test_enrollment.py`, `tests/test_enrollment_crash.py` (giết tiến trình sau từng bước), `tests/test_wipe_runtime.py`; sửa `test_desktop_worker`, `test_desktop_requests`, `test_desktop_uninstall`, `test_desktop_uninstall_frozen`                                                                            | 8 → 8i, 9                          | 8 → 8n (trừ 8j)         |
| **T2** Gửi bù, biên nhận          | `A/be_uploader.py`, `be_batch.py`, `be_client.py`, `report.py`, `store.py`, `validation.py`, `desktop_worker.py`, `desktop.py`, `desktop_requests.py`, `desktop_panel.py`, `__main__.py`; `scripts/scheduled_upload.ps1`; `tests/be_fake.py` (luật §4.3); `be-integration/spec.md`                                                                                                                                                                                     | mới `tests/test_upload_window.py`, `tests/test_upload_receipt.py`, `tests/test_upload_missing.py`; sửa `test_be_uploader`, `test_be_batch`, `test_be_status`, `test_report`, `test_desktop_requests`                                                                                                                     | 3 (T2), 10 → 16c                   | 9 → 13c                 |
| **T3** Tự gửi, hiển thị           | `A/__main__.py` (`auto-send`, phần hỏi / tự gửi của `scheduled-run`), `desktop.py`, `desktop_requests.py`, `desktop_panel.py`, `report_html.py`; `scripts/scheduled_upload.ps1`, `install_schedule.ps1`; `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md`, `docs/RUNBOOK-IT.md` (mới)                                                                                                                                                                     | mới `tests/test_auto_send.py`; sửa `test_schedule`, `test_report`                                                                                                                                                                                                                                                        | 6 (T3), 12f (T3), 17 → 19          | 18, 18b                 |

- Mỗi gói T kết thúc bằng toàn bộ `python -m unittest discover -s tests` xanh. Dừng chờ review sau **T1c** và sau **T3**.
- T1a mở rộng nhiều tệp vì phải chặn mọi đường đọc. Làm theo thứ tự: `collection_policy.py` cùng unit test → bảng đường A–L của SPEC §3.1, mỗi đường một commit → tách ba bước thu / gửi / ghi HTML cuối cùng.

**Chốt thêm cho từng gói (theo `egm/10`):**

| Gói | Điều phải làm                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1a | Thêm lệnh `scheduled-run --state DIR` bản tối thiểu: chạy cùng worker đã qua cổng. `scheduled_upload.ps1` nhánh bản nguồn gọi lệnh này thay hai lệnh cũ, `test_schedule` đổi trong cùng commit (`SPEC §3.1 D: hai lệnh ⟹ một lệnh`)                                                                                |
| T1a | Mọi POST `/ai-usage-batches` thật gửi kèm `acceptFromAt` nguyên chuỗi từ vé, **cả hai nửa sau 413**; có test kiểm thân request. BE sau B0 trả 422 nếu thiếu. Xử lý 409, gửi bù, biên nhận vẫn ở T2                                                                                                                 |
| T1a | `agy_hook_health.check`, `self_test`, `--repair` mở ledger thật: hỏi cổng trước khi mở. `agy_account_usage.report_snapshot` cũng gọi `check` nên đi cùng cổng                                                                                                                                                      |
| T1a | `cleanup_after_success` đang xin `.Setup` khi worker giữ `.Refresh`, ngược thứ tự khóa của SPEC §3.1: tách phần cần `.Setup` ra chạy sau khi nhả `.Refresh`                                                                                                                                                        |
| T1b | `_refresh_once` gọi `try_initialize_hooks` mỗi lần làm báo cáo: chỉ gọi khi `AGY_HOOKS` = có                                                                                                                                                                                                                       |
| T1c | Worker kiểm `be-binding.json` trước khi lấy `.Refresh` và kiểm lại ngay sau khi có; lệch ⟹ nhả khóa, `rebind_required`, làm lại một lần                                                                                                                                                                            |
| T1c | `close_enrollment` kèm hủy yêu cầu chờ và grant của `ControlBroker` thuộc lần ghi danh đã đóng                                                                                                                                                                                                                     |
| T2  | `report.py` thêm vào mỗi mục `histories` trường `source_evidence: {"earliest": "YYYY-MM-DD" hoặc null, "store": "present" hoặc "missing"}`, lấy từ bộ đọc thật; `be_batch` dùng trường này cho `missing` và để không coi ngày trước `earliest` là `COVERED`. `day_coverage` giữ nghĩa cũ vì báo cáo HTML đang dùng |

## 4. Review Focus

Ca dễ gặp ngoài đời mà bảng VD nói ít; coder thêm test ở task ghi kèm, kết quả lệch suy đoán ⟹ GAP (c).

| Ca                                                        | Hành vi mong đợi                                         | Task |
| --------------------------------------------------------- | -------------------------------------------------------- | ---- |
| Nhân viên tắt máy lúc 17:00, mở lại hôm sau               | lượt sau gửi bù ngày thiếu, không gửi trùng ngày đã xong | T2   |
| Thư mục hồ sơ Windows có dấu tiếng Việt hoặc khoảng trắng | mọi tệp trạng thái đọc / ghi được                        | T1a  |
| Ổ đĩa đầy khi ghi tệp trạng thái                          | cổng `DENY`, tệp cũ còn nguyên                           | T1a  |
| Hai người dùng Windows trên một máy                       | mỗi người một `B`, không thấy dữ liệu của nhau           | T1c  |
| Lô gửi có hai công cụ cùng thuộc một ứng dụng             | một sự kiện, `applicationIds` không trùng                | B2   |

## 5. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                           |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0 | 22/12 | Bản đầu                                                                                                                                                                                                            |
| 1.1 | 22/12 | Theo `egm/10`: `scheduled-run` tối thiểu và `acceptFromAt` vào T1a; đường mở ledger của kiểm hook; thứ tự khóa khi dọn; worker và broker vào T1c; bằng chứng nguồn ở `report.py`; nguồn `usableOn`; nơi kiểm VD-23 |
| 1.2 | 22/12 | Trần 400 dòng của `test/support`: tách kiểu khỏi `devices-harness.ts` trước khi thêm `acceptFromAt`. Coder cả hai làn là Neon (`D22-45`)                                                                           |
