# Audit dữ liệu cá nhân của Tool collector (04/12/2026)

Reviewer độc lập (Opus), chỉ đọc. Không chạy Tool, không sửa code, không commit.

**Skill đã đọc và dùng:**

| Skill | Mục đích |
| --- | --- |
| `agent-skills:security-and-hardening` | Vẽ ranh giới tin cậy (máy ↔ BE ↔ hãng AI), kiểm lưu bí mật ở máy, log, quyền file, lệnh mạng |
| `agent-skills:code-review-and-quality` | Xếp mức Critical/Important/Minor, đề xuất cách sửa cụ thể |
| `agent-skills:source-driven-development` | Căn cứ luật lấy từ nguồn chính thức (hoặc ghi rõ là chưa xác minh) |
| `superpowers:verification-before-completion` | Mọi khẳng định có `file:line` hoặc lệnh grep đã chạy |

**Nguồn đã đọc:**

- Tool `Tool-SEP` nhánh `main` @ `7a436aa71fd0` (30/11/2026). Không có nhánh `feat/be-send-v2`, nên T-1/T-2/T-3 mới chỉ có trong SPEC.
- BE `coord-1204` `origin/main` @ `86d075778de8` (04/12/2026, sau `git fetch`).
- BRD (Phụ lục D, §5.4.4b, §7.5, §7.7.7), `project-decisions.md`, `SBF-05*.md`, `coordinator/2026-12-04b/DECISIONS.md`, `v2/SPEC.md` §6, §8.

Đường dẫn Tool ghi tắt `ai_collector/…` = `D:/FPT/FALL2026/Code/Tool-SEP/ai_collector/…`. Đường dẫn BE ghi theo `origin/main`.

---

## 0. Kết luận ngắn

1. **Phần gửi lên BE đúng mức tối thiểu và có kiểm chặt ở cả hai đầu.**
   - Tool chỉ gửi hai body:
     - `POST /ai-usage-batches`: `{generatedAt, days[{date, tools[{tool, coverage, responses, totalTokens}]}]}` (`ai_collector/be_batch.py:82-85`, `be_uploader.py:132`).
     - `POST /ai-tool-status-snapshots`: `{tool, observedAt, auth.status, quota.status, windows[{code, usedPercent, resetsAt}]}` (`be_status.py:172-173`).
   - BE nhận bằng `z.strictObject`, nên trường lạ bị từ chối (`src/modules/usage/ai-usage/ai-usage.dto.ts:9-39`, `tool-status/tool-status.dto.ts:18-38`).
   - Bảng BE không có email, tên máy, IP hay nội dung (`prisma/models/usage.prisma:91-156`).
   - Hàm dựng body chỉ đọc `model["histories"]`/`model["providers"]` do `collect_report_data(..., include_conversations=False)` tạo (`be_uploader.py:197-199`). Các khối có email gắn vào model **sau** bước đó, trong `__main__.py:198-236`, và đi theo đường khác.
2. **Phần thu và lưu ở máy rộng hơn nhiều so với nhu cầu của MF-5.** Đây là thứ Owner thấy trong báo cáo.
   - Tool giữ 30 ngày, dạng chữ thường, các dữ liệu sau:
     - email tài khoản AI;
     - `organization_id` Claude;
     - từng request Claude có mốc thời gian tới micro giây;
     - từng sự kiện agy kèm email;
     - usage **toàn tài khoản** Codex (mọi thiết bị).
   - Báo cáo HTML hiện email và bộ lọc theo email.
   - Các dữ liệu này nằm trong thư mục cài đặt và kế thừa quyền ghi của mọi người dùng đã đăng nhập máy.
   - Văn bản minh bạch (thông báo BE, Phụ lục D) không nói tới phần đọc và lưu cục bộ này.
3. **BE không có job xóa nào cho dữ liệu collector.**
   - Không bảng nào trong `ai_usage_days`, `tool_status_snapshots`, `tool_status_windows`, `intake_rejections` có job xóa.
   - Điều này trái BRD §7.5, `FR-10.6`, `ĐK-08` và câu "6 tháng / 30 ngày sau ngày làm việc cuối" của Phụ lục D.
   - SPEC v2 dòng 373 ghi "chưa xác minh". Nay đã xác minh: **không có**.
4. **T-3 (chưa code) có lỗ thiết kế dữ liệu.** Số Codex lấy từ `account/usage/read` là token **toàn tài khoản** (`Tool-SEP/spec.md:390`). Gửi số này dưới tên người giữ máy công ty nghĩa là gửi cả usage trên máy khác hoặc trên web. Điều này trái "chỉ thu trên máy này" (Phụ lục D.2 §2, `FR-4.21`(2), `ĐK-01`).

**Số phát hiện:** Critical 2 · Important 7 · Minor 7.

---

## 1. Bản đồ dữ liệu

Chú thích:

- "Máy" = thư mục `.runtime` cạnh `.exe` (`ai_collector/runtime.py:16-17`). Bản desktop thường đặt ở `D:\Apps\AICollector` (`WINDOWS-APP-VI.md:55`).
- "State" = thư mục `--state` chứa credential, theo hướng dẫn là `%LOCALAPPDATA%\ai-collector-test` (`WINDOWS-APP-VI.md:122`).
- **Không mã hóa** = mọi file của Tool là JSON/SQLite/HTML dạng rõ. `os.chmod(0o600)` không có tác dụng trên Windows (`be_credential.py:308-311`).
- "BE" = bảng trên `origin/main`. Người xem ở BE:
  - IT_ADMIN theo phạm vi phòng: `GET /devices/:id/usage`, `/tool-status`, `@RequireRoles('IT_ADMIN')` (`ai-usage.controller.ts:91-92`, `tool-status.controller.ts:104-105`).
  - Người giữ máy: `GET /me/devices/:id/...`.
  - Màn tổng hợp IT_ADMIN (`usage-overview.controller.ts:40`, `usage-employee.controller.ts:55`).
- **Lưu ở BE: vô thời hạn.** Đã grep `DELETE FROM ai_usage_days|tool_status_snapshots|intake_rejections` trên `src`, `prisma`, `scripts`: 0 kết quả. Danh sách file `*retention*|*purge*|*sweep*` không có job nào cho các bảng này.

| # | Loại dữ liệu | Nguồn | Thu? | Lưu ở máy (đâu · bao lâu) | Hiện ở báo cáo/app (ai xem) | Gửi BE (route · field) | BE lưu |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Nội dung prompt/response/tool I/O** | Transcript `~/.codex/sessions`, `~/.claude/projects`, agy `brain/*/transcript.jsonl`, OpenCode DB | Desktop: **đọc dòng để lấy số token, không giữ chữ**. Bản source: giữ chữ khi bật chế độ nhạy cảm (hai lần opt-in + câu xác nhận) (`conversations.py:1-31`, `__main__.py:182-196`) | Desktop: không. Viewer nhạy cảm (bản source): `.runtime/reports/usage-conversations-sensitive-*.html` ≤ 12 MiB, không tự xóa | Viewer HTML riêng, chỉ ở máy (bản source). Desktop chặn: `include_conversations=False` bắt buộc (`desktop_worker.py:351-352,372`); validator từ chối `usage-report-sensitive-*` (`desktop_worker.py:50`) | Không | Không |
| 2 | Nội dung reasoning | Transcript | Bị bỏ trước khi thành message (`conversations.py:11-13`) | Không | Không | Không | Không |
| 3 | Đường dẫn file, tên project, cwd | Tên thư mục project Claude, `transcriptPath` của hook agy | Đọc để tìm file. Model báo cáo là allowlist, không có path (`report.py:1-7`) | Hook agy lưu `source_name` (tên file `transcript.jsonl`) và `anchor` (sha256 128 byte đầu/cuối), không lưu path đầy đủ (`agy_invocation.py:136-143,160-165`) · 30 ngày | Không (viewer bản source có thể lộ path trong tham số tool — `USER_GUIDE_VI.md:185`) | Không | Không |
| 4 | Mã phiên / hội thoại | Transcript, OTel `session.id`, hook agy `conversationId` | Có | Claude: `session_key` = digest (`claude_usage.py:198`). **agy: `conversation` thô** trong `invocations` (`agy_invocation.py:161,240-243`) · 30 ngày | Mã nhóm Codex dạng băm (`report_html.py:1490`) | Không | Không |
| 5 | Model, client, nhà cung cấp model | Transcript | Có | Chỉ trong báo cáo HTML | Dashboard nhóm theo client/model (`README.md:114`) | Không | Không |
| 6 | Token theo lượt/phiên | Transcript, OTel | Có | Claude OTel: **mỗi request một dòng** gồm 4 bộ đếm + `event_at` tới µs (`claude_usage.py:32-45,131`). agy: mỗi sự kiện (`agy_account_usage.py:202`) · 30 ngày | Dashboard: theo ngày, client, phiên | Không theo lượt/phiên | Không |
| 7 | **Token và số lượt theo ngày theo công cụ** | Gộp từ #6 | Có | Không lưu riêng, tính lại mỗi lượt | Dashboard | `POST /ai-usage-batches` · `days[].tools[].{tool, coverage, responses, totalTokens}`, ≤ 7 ngày (`be_batch.py:11,82`) | `ai_usage_days` (`usage.prisma:91-110`) · **vô thời hạn** · IT_ADMIN (phạm vi phòng), người giữ máy; dùng làm bằng chứng G3/G4 dạng "ngày" (README usage dòng 15-21) |
| 8 | **Email tài khoản AI** | Claude OTel `user.email`, `claude auth status`; Codex `account/read`; agy `GetUserStatus` (RPC localhost) và statusLine | **Có** | `claude-account-usage.db` cột `email` **trên mỗi request** (`claude_usage.py:35,199`). `antigravity-account-usage.db` `events.email` mỗi sự kiện (`agy_account_usage.py:202,262`). `invocations.email_before/after` (`agy_invocation.py:163`). `cli_account_status.email` (24 h, `agy_cli_account.py:68,91`). `codex-account-snapshots.json` (`codex_account_snapshots.py:80`) · 30 ngày khi có ghi mới hoặc báo cáo, **không có timer** (`README.md:34`), **không dọn kho của agent đang bỏ chọn** (`usage_retention.py:87-88`) | **Có**: bộ lọc "Lọc usage … theo email" cho Codex, agy, Claude (`report_html.py:620-644,701-767`; `claude_accounts.py:153`). HTML lưu `.runtime/reports`, desktop giữ 16 bản/30 ngày (`WINDOWS-APP-VI.md:106`); báo cáo thủ công giữ mãi. Ai mở được thư mục đều xem được | **Không** (main). T-3 sẽ gửi email COMPANY (SPEC §8.3) | Chưa có. T-3: `collector_account_days` |
| 9 | ID người dùng ở hãng | Claude `user.account_uuid`, Codex `userId`, `chatgptAccountId` | Có | Chỉ lưu digest (`claude_usage.py:197`, `codex_account_snapshots.py:80`) | Không | Không (T-3 sẽ gửi `user_ref`) | Chưa có |
| 10 | **Org/workspace id** | Claude `organization.id`, `claude auth status` `orgId`; Codex workspace | Có | Claude: **`organization_id` thô** mỗi request (`claude_usage.py:36`). Codex: chỉ `workspace_known` (bool) | Claude: "email · org id" (`claude_accounts.py:153`) | Không (T-3: `tenantRef`) | Chưa có |
| 11 | Tên gói (plan) | Codex `planType`, Claude `subscriptionType` | Có, theo allowlist giá trị (`provider_status.py:103,130,182`) | Chỉ trong HTML | Dashboard "Gói" (`report_html.py:456`) | **Không** (`be_status.py:3`) | Không |
| 12 | Hạn mức % và thời điểm đặt lại | Codex `account/rateLimits/read`, Claude/agy `-p "/usage"` | Có | HTML | Dashboard | `POST /ai-tool-status-snapshots` · `windows[].{code, usedPercent, resetsAt}`; bản CLI chưa kiểm ⟹ `NOT_SUPPORTED` (`be_status.py:141-150`) | `tool_status_snapshots` + `tool_status_windows` (`usage.prisma:112-141`) · vô thời hạn · IT_ADMIN, người giữ máy |
| 13 | Trạng thái đăng nhập | `auth status` / app-server | Có | `desktop-state.json`, HTML | Dashboard, khay | `auth.status` (`be_status.py:133-138`) | `tool_status_snapshots.auth_status` |
| 14 | **Usage toàn tài khoản Codex** (lifetime, ô theo ngày) | `account/usage/read` = "token toàn account" (`spec.md:390`) | Có | `codex-account-snapshots.json`: email + `lifetime_tokens` + `daily` ≤ 62 ô (`codex_account_snapshots.py:66-81`) · 30 ngày | Lọc Codex theo email (ghi "không cộng với lịch sử trên máy") | Không (T-3 sẽ gửi, xem C-1) | Chưa có |
| 15 | Phiên bản CLI | `--version`, `package.json` | Có | `usage-blocked.json`, HTML | Dashboard | **Không** (`be_status.py:3`) | Không |
| 16 | Tên máy / user Windows | — | **Không thu**. Grep `gethostname|getuser|COMPUTERNAME|platform.node|getlogin`: chỉ `probes.py:26` (truyền biến môi trường cho tiến trình con) và `scripts/build_package.py:51` (chặn lộ tên user trong gói) | — | — | — | `managed_devices.hostname` do **IT nhập tay** (`devices.prisma:79`), không từ Tool |
| 17 | IP | — | Tool không thu | — | — | Lộ tự nhiên ở tầng TCP | DB không lưu. Throttler dùng `request.ip` làm khóa đếm tạm, có TTL (`credential-throttler.guard.ts:17`, Redis/memory). Log proxy VPS: **chưa kiểm** |
| 18 | Mốc thời gian từng request | OTel `event.timestamp`, hook | Có | Claude µs/request, agy `began/ended` mỗi lời gọi · 30 ngày | Chỉ hiện theo ngày (lịch nhiệt theo ngày, `report_html.py:1139-1147`) | Không | Không |
| 19 | Credential thiết bị BE + install key | `POST /device-enrollments`, `/rotations` | — | `<state>/be-credential.json` dạng rõ, không DPAPI (`be_credential.py:290-319`) · tới khi bị thu hồi hoặc `be-forget` | Không | Header `Authorization`, `Idempotency-Key` | Chỉ hash (`devices.prisma:309-311`, `291`) |
| 20 | Token bộ nhận OTel cục bộ | Tool tự sinh | — | `.runtime/claude-telemetry.json` + `~/.claude/settings.json` env `OTEL_EXPORTER_OTLP_LOGS_HEADERS` (`claude_otel_setup.py:38,371`) | Không | Không | Không |
| 21 | CSRF token language server agy | `~/.gemini/*/daemon/hub_*.json` | **Đọc** để gọi RPC localhost (`agy_account_usage.py:113-131`) | Không lưu, chỉ trong digest (`:133`) | Không | Không | Không |
| 22 | Email đồng nghiệp (Claude Enterprise Analytics) | `api.anthropic.com/v1/organizations/analytics/usage` với Admin key | **Opt-in** qua `CLAUDE_ENTERPRISE_ANALYTICS_KEY` / `…_ACTOR_IDS` (`__main__.py:205-215`) | Chỉ trong HTML | "Lọc usage Claude Enterprise theo email" ≤ 20 người (`claude_enterprise.py:35-60`, `report_html.py:773-791`) | Không | Không |
| 23 | Gemini CLI, Command Code, OpenCode | Kho của từng công cụ | Bản source: có nếu đã cài (`setup.py:23,46`). Desktop: **không** (chỉ codex/claude/agy — `desktop_agents.py:7`, `desktop_worker.py:355-361`) | HTML | Dashboard (bản source) | **Không bao giờ** (`be_batch.py:17-20`) | Không |
| 24 | agy hub IDE (`agy-app`) | `~/.gemini/antigravity` | Có | Ledger agy | Dashboard | **Không** (`be_batch.py:18`) | Không |
| 25 | Nhật ký desktop | — | — | `.runtime/desktop.log` 128 KiB × 3, chỉ mã lỗi cố định (`desktop_worker.py:112-115,272`). Grep `log.(info|error)(` với biến: chỉ `log.error(code)` | Nút "Nhật ký" | Không | Không |
| 26 | `display_label` tự khai | Người dùng gõ | Tùy chọn | Config | Dashboard | Không (`README.md:114`) | Không |

---

## 2. Phần thu, lưu hoặc hiện quá mức MF-5

MF-5 cần: theo ngày, theo công cụ trong allowlist, có dùng hay không, cộng số lượt/token; trạng thái hạn mức để demo. Phần gửi BE đạt đúng mức này. Các phát hiện dưới đây nằm ở **máy**, ở **văn bản minh bạch**, ở **lưu giữ BE** và ở **thiết kế T-3**.

### Critical

**C-1 · T-3 sẽ gửi usage Codex toàn tài khoản (mọi thiết bị, web) như thể là usage trên máy công ty.**

- **Bằng chứng:**
  - SPEC v2 §8.3 dòng 335: Codex lấy `daily` của snapshot.
  - Snapshot đến từ `account/usage/read` (`codex_account_snapshots.py:68-81`), là "token toàn account" (`Tool-SEP/spec.md:390`).
  - Báo cáo tự ghi "không cộng với lịch sử trên máy" (`report_html.py:622`).
- **Rủi ro:**
  - Usage trên máy cá nhân, điện thoại hoặc chatgpt.com của cùng tài khoản workspace bị ghi vào bằng chứng của máy công ty.
  - Trái Phụ lục D.2 §1-2 ("không thu dữ liệu trên máy cá nhân", "Dữ liệu được thu trên máy này"), `FR-4.21`(2), `ĐK-01`.
  - Câu minh bạch §8.4 không nói điều này. Hội đồng hỏi "có thu ngoài máy công ty không?" thì không trả lời được.
- **Đề xuất (Owner chọn, trước khi viết prompt coder T-3):**
  - (A) Codex trong T-3 chỉ gửi **có dùng hay không theo ngày**, gắn nhãn `basis PROVIDER_REPORTED_ACCOUNT_WIDE`, và câu minh bạch nói rõ "tổng của cả tài khoản, mọi nơi dùng". Đây là một QĐ mới sửa D.2.
  - (B) Bỏ Codex khỏi T-3, chỉ giữ Claude (đếm trên máy, `DEVICE_OBSERVED`).
  - (C) Lấy tài khoản Codex từ ledger cục bộ theo phiên. Hiện chưa làm được: ledger Codex chỉ có mã băm người tạo phiên.
- **Ước:** 0,5 giờ SPEC 2.1 + QĐ; code đổi theo phương án (A ≈ 1 giờ, B ≈ −2 giờ).
- **Thời điểm:** **trước khi code T-3** (Owner đã chọn T-3 trước demo).

**C-2 · BE không xóa dữ liệu collector.**

- **Bằng chứng:**
  - Grep `DELETE FROM (ai_usage_days|tool_status_snapshots|intake_rejections)` trên `origin/main` (`src`, `prisma`, `scripts`): 0 kết quả.
  - Danh sách `*retention*|*purge*|*sweep*` chỉ có `vendor-account-evidence-retention` (24 tháng), profile purge, sweep tác vụ.
  - Migration `20261107000300_usage_ai_intake` không có TTL.
  - `credential-session.policy.ts:3` chỉ chặn **nhận** dữ liệu cũ hơn 6 tháng, không xóa.
- **Rủi ro:**
  - Trái BRD §7.5 (bảng lưu giữ, dòng "Bản ghi từ bộ thu thập… 6 tháng hoặc 30 ngày sau ngày làm việc cuối"), `FR-10.6` (BRD dòng 1819), `ĐK-08` (dòng 1966), D.1 §5 (dòng 2451), D.2 §5.
  - Căn cứ pháp lý BRD trích: Điều 25 khoản 2 điểm c Luật 91/2025/QH15, "phải xóa, hủy dữ liệu cá nhân của người lao động khi chấm dứt hợp đồng".
  - Thông báo seed còn né: "lưu theo chính sách lưu giữ của công ty" (`src/cli/seed/fixture/shared-demo-v5/devices.ts:86`). Câu này cũng thiếu "thời hạn lưu", một nội dung tối thiểu theo BRD §7.7.7 (dòng 1953).
  - T-3 thêm `collector_account_days` (có email) "theo cùng chính sách `ai_usage_days`" (SPEC v2 dòng 373), tức là cũng vô thời hạn.
- **Đề xuất:**
  - Job hằng ngày xóa `ai_usage_days`/`tool_status_snapshots` (cascade windows)/`intake_rejections` (+ `collector_account_days`) có `usage_date`/`observed_at` quá 6 tháng.
  - Xóa theo người giữ khi đăng ký kết thúc do nghỉ việc + 30 ngày (`FR-10.6`).
  - Ghi số dòng đã xóa vào Audit.
  - Sửa câu `retention` của seed thành "6 tháng, hoặc 30 ngày sau ngày làm việc cuối".
- **Ước:** job 6 tháng ≈ 3 giờ (+ spec), nhánh nghỉ việc ≈ 3 giờ, câu seed 0,2 giờ.
- **Thời điểm:** câu seed và job 6 tháng **trước demo** (vì T-3 thêm email vào BE). Nhánh nghỉ việc có thể sau demo nếu ghi là lỗ đã biết.

### Important

**I-1 · Ledger cục bộ giữ quá chi tiết: email và org id thô trên từng request, mốc µs.**

- **Bằng chứng:**
  - `claude_usage.py:32-45` (bảng `usage_request`: `email`, `organization_id`, `event_at`, 4 bộ đếm mỗi request).
  - `agy_account_usage.py:202` (`events(..., email, ...)`).
  - `agy_invocation.py:160-165` (`email_before`, `email_after`, `conversation` thô).
  - `codex_account_snapshots.py:80`.
- **Rủi ro:**
  - Đây là dòng thời gian hoạt động theo từng lượt, gắn email.
  - MF-5 và báo cáo chỉ dùng tổng theo ngày (`claude_usage.py:355-375` gộp theo ngày).
  - Lưu "30 ngày" chỉ chạy khi có ghi mới hoặc khi tạo báo cáo, và **bỏ qua kho của agent đang bỏ chọn** (`usage_retention.py:87-88`). Bỏ chọn Claude thì email nằm lại vô hạn.
  - Không có trong văn bản minh bạch (I-3).
- **Đề xuất:**
  - (a) Tách bảng `accounts(account_key, email, org_hash)` một dòng mỗi tài khoản; bảng usage chỉ giữ `(account_key, ngày địa phương, bộ đếm)`. Request key chỉ cần để chống trùng trong cửa sổ ngắn (giữ digest ≤ 2 ngày).
  - (b) Lưu `organization_id` dạng digest (T-3 so tenant bằng digest).
  - (c) Bỏ `conversation` thô trong `invocations`, thay bằng digest.
  - (d) `maintain_usage` dọn mọi kho, kể cả agent đang bỏ chọn.
- **Ước:** 5-7 giờ + test.
- **Thời điểm:** (d) ≈ 0,5 giờ, nên làm trước demo. (a)-(c) sau demo, hoặc làm cùng T-3 nếu T-3 đụng ledger Claude.

**I-2 · Báo cáo HTML hiện email của mọi tài khoản AI từng dùng trên máy, kể cả tài khoản cá nhân, và nằm trong thư mục ai cũng đọc được (xem I-4).**

- **Bằng chứng:**
  - `report_html.py:620-644` (Codex), `701-767` (agy), `883-889` + `claude_accounts.py:153` (Claude "email · org id").
  - `__main__.py:198-236` gắn các khối có email sau khi model allowlist đã dựng. Docstring `report.py:1-7` nói "allowlist… không email" nên dễ hiểu nhầm.
- **Rủi ro:** lộ email/tổ chức cá nhân cho người khác dùng chung máy hoặc khi chia sẻ báo cáo. Owner đã thấy "Tool thu/gửi rất nhiều dữ liệu".
- **Đề xuất:**
  - Mặc định **che email** trong HTML (`a***@domain`). Nút "hiện đầy đủ" chỉ dùng khi tạo báo cáo thủ công.
  - Thêm dòng đầu báo cáo: "Chỉ trên máy này, không gửi BE".
  - Sửa docstring `report.py`.
- **Ước:** 2 giờ. **Thời điểm:** trước demo (thấy được ngay trên màn hình demo).

**I-3 · Văn bản minh bạch thiếu phần đọc/lưu cục bộ và lệch chu kỳ gửi.**

- **Bằng chứng:**
  - Thông báo BE seed `collected`/`notCollected` (`devices.ts:81-84`) chỉ nói kết quả gửi lên.
  - BRD §7.7.7 (dòng 1953) yêu cầu nêu "dữ liệu đọc cục bộ và kết quả tối thiểu gửi lên".
  - D.2 §2 nói "gửi mỗi tuần một lần", trong khi lịch Tool là **hằng ngày 17:00** (`scripts/install_schedule.ps1:20` `AICollector-Daily-1700-UTC7`; F-10 giữ 17:00).
  - Chuỗi `collected` seed có tiền tố `[W8]` hiện cho nhân viên.
- **Văn bản chưa nói tới:**
  - Tool đọc transcript (chỉ lấy số).
  - Lưu email/tổ chức tài khoản AI ở máy 30 ngày.
  - Gọi `auth status`/`/usage`/`account/read` (các lệnh này liên lạc với hãng).
  - Sửa `~/.claude/settings.json` (bật OTel về 127.0.0.1) và `~/.gemini/config/hooks.json`.
  - Tự `codex logout` một lần khi thiếu hạn mức (M-3).
- **Đề xuất:** thêm vào `collected` (seed) và D.2 §2 một câu "đọc tại máy: …; lưu tại máy 30 ngày: email tài khoản AI, số theo ngày; không gửi lên", và sửa "mỗi tuần" thành "hằng ngày (bản tổng hợp tối đa 7/14 ngày gần nhất)". Đây là thay **câu chữ**, không thêm loại dữ liệu gửi đi, nên theo `QĐ-62q` chỉ cần thông báo, không bắt xác nhận lại.
- **Ước:** 1 giờ (seed + BRD D.2 + QĐ ghi). **Thời điểm:** trước demo.

**I-4 · Bảo mật lưu trữ ở máy: thư mục `.runtime` kế thừa quyền Modify của mọi người dùng đã đăng nhập; credential không mã hóa.**

- **Bằng chứng:**
  - Hướng dẫn giải nén vào `D:\Apps\AICollector` (`WINDOWS-APP-VI.md:55`).
  - `.runtime` cạnh `.exe` (`runtime.py:16-17`; `WINDOWS-APP-VI.md:96`).
  - `icacls D:\` trên máy review: `NT AUTHORITY\Authenticated Users:(OI)(CI)(IO)(M)`, nên thư mục con kế thừa quyền Modify.
  - `be_credential.py:308-311` bỏ qua `chmod` trên Windows. Credential dạng rõ.
  - Token OTel dạng rõ (`claude_otel_setup.py:38,371`).
- **Rủi ro:**
  - Người dùng Windows khác trên máy đọc được email, ledger, báo cáo.
  - Họ cũng **sửa được `.exe`/`_internal`**. Hook agy và tác vụ lịch chạy exe này dưới quyền nhân viên, nên có nguy cơ leo quyền ngang giữa các tài khoản.
  - Credential BE thường nằm ở `%LOCALAPPDATA%` (đã an toàn theo hồ sơ người dùng), nhưng `--state` do người dùng chọn.
- **Đề xuất:**
  - Đổi hướng dẫn và mặc định sang `%LOCALAPPDATA%\Programs\AICollector`.
  - Khi khởi động, nếu `.runtime` có ACE ghi/đọc cho nhóm rộng thì đặt ACL chỉ người dùng hiện tại + SYSTEM (ví dụ gọi `icacls` một lần, hoặc Win32 `SetNamedSecurityInfo`).
  - Mã hóa `be-credential.json` bằng DPAPI (`CryptProtectData`, phạm vi user).
- **Ước:** hướng dẫn 0,3 giờ; ACL 2-3 giờ; DPAPI 2 giờ.
- **Thời điểm:** hướng dẫn trước demo; ACL/DPAPI sau demo.

**I-5 · Sau "dừng thu thập", Tool vẫn thu và lưu cục bộ theo tài khoản.**

- **Bằng chứng:**
  - `be_uploader.py:33-35,174-176` chỉ xóa `be-upload-state.json`.
  - Bộ nhận OTel chạy theo khay (`claude_otel.py:187-223`). Hook agy vẫn ghi.
  - Grep `collection_stopped|EXIT_STOPPED` trong `desktop*.py`: không có xử lý.
- **Rủi ro:** D.2 §6 hứa "bộ thu thập xóa dữ liệu chờ gửi". Lời hứa này đúng theo nghĩa hẹp (Tool không có hàng đợi), nhưng nhân viên hiểu "dừng thu thập" là dừng hẳn. Ledger email tiếp tục chạy.
- **Đề xuất:** khi gặp exit 4, khay hiện "Thu thập đã dừng theo yêu cầu", tạm dừng bộ nhận OTel và hook (hoặc đánh dấu bỏ qua) tới khi phiên `ACTIVE` lại. Hoặc ghi rõ trong D.2 §6 rằng dữ liệu cục bộ do nhân viên xóa bằng Uninstall có chọn "xóa dữ liệu".
- **Ước:** 2-3 giờ, hoặc 0,2 giờ nếu chỉ sửa câu. **Thời điểm:** câu trước demo, code sau.

**I-6 · Claude Enterprise Analytics kéo email của đồng nghiệp về máy nhân viên (opt-in).**

- **Bằng chứng:** `claude_enterprise.py:19-60` (Admin key, `group_by[]=actor`, nhận `email_address` của ≤ 20 `user_…`); `__main__.py:205-215`; hiện ở `report_html.py:773-791`.
- **Rủi ro:**
  - Dữ liệu của **bên thứ ba** (người khác) nằm trên máy một nhân viên, hoàn toàn ngoài thông báo và ngoài MF-5.
  - Admin key nằm trong biến môi trường của máy nhân viên.
  - Bản desktop vẫn chạy nhánh này nếu có biến môi trường.
- **Đề xuất:** gỡ khỏi bản desktop (gate `not frozen`), hoặc xóa hẳn. MF-5 lấy usage hãng qua import CSV ở BE.
- **Ước:** 0,5 giờ. **Thời điểm:** trước demo (rẻ, bớt câu hỏi khó).

**I-7 · Câu minh bạch T-3 (SPEC v2 §8.4) chưa đủ và mâu thuẫn.**

- **Bằng chứng:** SPEC dòng 348-350.
- **Các điểm lệch:**
  - (1) Dùng "Đồng ý" / "bấm Đồng ý", trái `QĐ-58f` và Q-V5 = A ("Xác nhận tự gửi", `DECISIONS.md:187`).
  - (2) Câu nói tài khoản ngoài công ty "chỉ gửi _có dùng_ theo ngày", nhưng §8.3 dòng 336 gộp OTHER **và cộng token**.
  - (3) Không nêu `user_ref` (mã người dùng hãng) và `tenantRef`/org Claude cũng được gửi.
  - (4) Không nêu số Codex là toàn tài khoản (C-1).
  - (5) Không nêu ai xem (IT Admin phạm vi phòng + chính mình; trưởng phòng không) và thời hạn lưu.
- **Đề xuất câu (thay §8.4 ý 1):**

  > "Thông báo theo dõi phiên bản {n} thêm một loại dữ liệu: với tài khoản AI thuộc workspace công ty, công cụ gửi email, mã người dùng của hãng và số lượt/token theo ngày (với Codex là tổng của cả tài khoản ở mọi nơi dùng). Tài khoản ngoài công ty chỉ gửi {có dùng | số token} theo ngày, không có email hay mã. Chỉ bạn và IT Admin phụ trách xem; lưu 6 tháng hoặc 30 ngày sau ngày làm việc cuối. Hãy xác nhận thông báo trong mục Thiết bị của tôi trên web rồi bấm **Xác nhận tự gửi**."

  Ý 2 đổi thành: "Phát hiện tài khoản {agent} mới trên máy ({email che}). Bấm **Xác nhận tự gửi** để tiếp tục."

  Owner chọn {có dùng | số token} cho OTHER cho khớp §8.3.
- **Ước:** 0,5 giờ. **Thời điểm:** trước prompt coder T-3.

### Minor

**M-1 · Viewer hội thoại thô (bản source).** Opt-in kép, chỉ cục bộ, desktop chặn (`desktop_worker.py:351`, `desktop_cli.py:20-27`). Khi demo, chỉ dùng bản desktop và không để viewer nhạy cảm cũ trong `.runtime/reports`. 0 giờ, chỉ ghi runbook.

**M-2 · Tên gói và `lifetime_tokens` hiện cục bộ** (`report_html.py:456`; `report.py:167-170`). Không cần cho MF-5. Có thể ẩn khỏi dashboard desktop. 0,5 giờ, sau demo.

**M-3 · Tool tự `codex logout` một lần** khi không đọc đủ hai cửa sổ hạn mức (`desktop_accounts.py:101-110`). Đây là tác động lên credential của người dùng; chỉ nói một phần ở `WINDOWS-APP-VI.md:74`. Đề xuất hỏi trước khi logout, hoặc ghi vào văn bản (I-3). 1 giờ, sau demo.

**M-4 · `totalTokens` gửi lên BE nhưng MF-5/G3/G4 không dùng.** Bằng chứng: README usage dòng 21 "Chỉ ngày và siêu dữ liệu nguồn: không khối lượng, token"; `QĐ-101c` "Tổng token chỉ để hiển thị". Xét nguyên tắc tối thiểu thì đây là trường thừa. `QĐ-101c` đã chọn giữ nên không phải lỗi; ghi để Owner có câu trả lời khi hội đồng hỏi. Phương án bỏ: 1 giờ (Tool + BE), sau demo.

**M-5 · IP trong khóa throttle tạm** (`credential-throttler.guard.ts:17`, Redis/memory TTL). DB không lưu, nên câu "không lưu IP" (BRD §7.5) đúng ở tầng DB. Log nginx VPS **chưa kiểm**. Ghi runbook: tắt hoặc giới hạn access log của `/api/v1/ai-*`.

**M-6 · Installer hãng tải không ghim hash** (`desktop_setup.py:32-36`: `chatgpt.com/codex/install.ps1`, `claude.ai/install.cmd`, `antigravity.google/cli/install.cmd`). Portable Git có SHA-256 (`:29`). Đây là thực hành chuẩn của hãng, chỉ ghi FYI.

**M-7 · Tài liệu Tool lệch code.** Nâng lên Important nếu tài liệu này được đưa cho hội đồng hoặc nhân viên.

- `USER_GUIDE_VI.md:38` "Tool **không upload gì**". Lệnh `be-upload` và lịch 17:00 có upload.
- `USER_GUIDE_VI.md:68,328` và `README.md:75` "agy chưa gửi lên server", trong khi code gửi `ANTIGRAVITY_CLI`:
  - usage: `be_batch.py:10,17-20`, test `tests/test_be_batch.py:72`;
  - snapshot: `be_status.py:165`.
- `README.md:40` "credentials are never read", trong khi Tool đọc `csrfToken` agy (`agy_account_usage.py:113`).
- Sửa ≈ 1 giờ, trước demo.

---

## 3. Văn bản minh bạch có khớp Tool thật không

| Câu trong văn bản | Nguồn | Tool / BE thật | Khớp? |
| --- | --- | --- | --- |
| Gửi "số lượt phản hồi, tổng token theo công cụ AI và ngày" | seed `devices.ts:81-82`; D.2 §2 | `be_batch.py:82` | **Khớp** |
| Gửi "trạng thái đăng nhập, hạn mức và cửa sổ" (không tên gói) | seed; D.1 §2; D.2 §2; `QĐ-101e` | `be_status.py:172-173`, không plan (`:3`) | **Khớp**. `resetsAt` có trong D.1/D.2 |
| "Không thu nội dung prompt, câu trả lời, mã nguồn…" | seed `devices.ts:83-84`; D.1 §3 | Desktop: không giữ chữ. Bản source: có viewer opt-in, chỉ cục bộ | **Khớp với "không gửi"**, **thừa chữ "không thu"**: Tool có *đọc* transcript. Nên viết "không gửi khỏi máy; Tool chỉ đọc tại máy để đếm" |
| "Không… IP" | D.1 §3, D.2 §3 | Tool không gửi. DB không lưu | **Khớp** (M-5) |
| "Dữ liệu không bao giờ gửi khỏi máy: … vị trí, ảnh màn hình…" | D.2 §3 | Không có mã nào thu các loại này (grep §4) | **Khớp** |
| "Gửi mỗi tuần một lần" | D.2 §2; `QĐ-101a` | Lịch hằng ngày 17:00 (`install_schedule.ps1:20`), mỗi lượt ≤ 7 ngày (`be_batch.py:11`) | **Lệch** (I-3) |
| "Lưu 6 tháng hoặc 30 ngày sau ngày làm việc cuối" | D.1 §5; D.2 §5 | BE không xóa | **Lệch** (C-2). Seed nói "theo chính sách công ty" nên **thiếu thời hạn** |
| "Chỉ bạn và IT Admin xem ảnh chụp trạng thái" | D.1 §2; D.2 §5 | `tool-status.controller.ts:104-105,134` | **Khớp** |
| "Bộ thu thập xóa dữ liệu chờ gửi trên máy" khi dừng | D.2 §6 | Xóa `be-upload-state.json`; ledger vẫn chạy | **Khớp hẹp, thiếu ý** (I-5) |
| "Công ty không… thu dữ liệu trên máy cá nhân" | D.2 §1 | Đúng với main. **T-3 Codex vi phạm** | Lệch tương lai (C-1) |
| (không có câu) Đọc và lưu email/tổ chức tài khoản AI tại máy 30 ngày | — | `claude_usage.py:35-36`, `agy_account_usage.py:202`, `codex_account_snapshots.py:80` | **Thiếu** (I-1, I-3) |
| (không có câu) Sửa cấu hình CLI (`~/.claude/settings.json`, `~/.gemini/config/hooks.json`), tự `codex logout` | — | `claude_otel_setup.py:30-47,199-200`; `README.md:77`; `desktop_accounts.py:101-110` | **Thiếu** (I-3, M-3) |
| (không có câu) Kéo email đồng nghiệp qua Enterprise Analytics | — | `claude_enterprise.py` (opt-in) | **Thiếu**, nên gỡ (I-6) |

**Câu T-3 có đủ không:** **chưa đủ**. Xem I-7: thiếu `user_ref`/`tenantRef`, phạm vi "toàn tài khoản" của Codex, người xem, thời hạn lưu; dùng chữ "Đồng ý"; mâu thuẫn với §8.3 về token của OTHER. Lưu ý thêm:

- Theo `QĐ-62q`, T-3 là **thêm loại dữ liệu gửi đi**, nên bản thông báo BE phải `requiresReacknowledgement = true`. SPEC AC-B9 (dòng 589) đã có luật này.
- Text `collected` của bản thông báo mới cũng phải có câu về email (hiện seed chưa có).

---

## 4. Gửi đi đâu ngoài BE

Đã grep `urllib|http.client|requests|socket|HTTPServer|urlopen|webbrowser|https?://` và `subprocess|Popen|powershell` trên `ai_collector/` và `scripts/`. Bảng dưới là **mọi** kết nối mạng:

| # | Đích | Khi nào | Mã | Dữ liệu đi ra |
| --- | --- | --- | --- | --- |
| 1 | **BE** `https://…/api/v1` (`/device-enrollments`, `/device-session`, `/device-session/rotations`, `/ai-usage-batches`, `/ai-tool-status-snapshots`) | `be-enroll`, `be-upload`, lịch 17:00 | `be_client.py:206-247` (chỉ https, http chỉ cho localhost khi có cờ; không proxy, không redirect `:218-223`) | Như §1 #7, #12, #13, #19. Header `User-Agent` mặc định `Python-urllib/3.x` |
| 2 | **127.0.0.1** bộ nhận OTel (Claude Code đẩy log về) | Khay chạy và Claude được chọn | `claude_otel.py:139` (bind loopback, bearer, chặn `Origin`), env `claude_otel_setup.py:32-46` (`OTEL_LOG_USER_PROMPTS=0`, `…RESPONSES=0`, `…TOOL_DETAILS=0`, `…RAW_API_BODIES=0`, metrics/traces `none`) | Không ra ngoài máy |
| 3 | **127.0.0.1** language server agy (`GetUserStatus`, `GetAuthStatus`) | Báo cáo/hook agy | `agy_account_usage.py:126-131` | Không ra ngoài |
| 4 | **127.0.0.1** receiver prototype (`once`/`run`/`demo`/`canary`) | Chỉ lệnh dev | `transport.py:24-33` (chặn mọi host khác 127.0.0.1) | Không ra ngoài |
| 5 | **Hãng AI, gián tiếp qua CLI chính thức**: Codex app-server (`account/read`, `account/rateLimits/read`, `account/usage/read`), `codex login status`, `codex logout`; `claude auth status`, `claude -p "/usage"`; `agy -p "/usage"` | Mỗi lượt kiểm tra/báo cáo | `provider_status.py`, `codex_account_snapshots.py:157-166`, `claude_accounts.py:49-110`, `desktop_accounts.py:101-110` | Chính CLI gọi backend của hãng bằng credential của người dùng (README `:149` "gọi backend của provider; có thể refresh credential"). Tool không gửi gì thêm. Telemetry riêng của từng CLI (nếu có) **không do Tool điều khiển**, chưa xác minh |
| 6 | **api.anthropic.com** Enterprise Analytics | **Opt-in** bằng biến môi trường | `claude_enterprise.py:22-32` | Admin key + `actor_ids` |
| 7 | Tải installer: `chatgpt.com/codex/install.ps1`, `claude.ai/install.cmd`, `antigravity.google/cli/install.cmd`, GitHub Portable Git | Bấm "Kiểm tra / cài CLI" khi thiếu CLI | `desktop_setup.py:28-36,254-260` (`curl.exe`) | Request tải bình thường |
| 8 | Setup bản source: `winget` (Python), `pip install -r requirements.txt` (PyPI `tzdata`) | `setup.cmd` | `setup.ps1`, `README.md:75` | Request tải bình thường |

**Không có** update check, crash report hay telemetry của chính Tool. OTel chỉ về 127.0.0.1.

---

## 5. Bảo mật lưu trữ ở máy

| Mục | Hiện trạng | Đánh giá |
| --- | --- | --- |
| Credential BE | `<state>/be-credential.json` ghi atomic, JSON rõ; `repr` ẩn token; lỗi không chứa token (`be_credential.py:1-4,287-312`; `be_client.py:1-6`) | Tốt về không lộ qua log. **Không DPAPI**, `chmod` vô hiệu trên Windows (I-4) |
| Trạng thái upload | `be-upload-state.json`: `{lastRunAt, results}` (`be_uploader.py:215`) | Không có dữ liệu cá nhân |
| Ledger/snapshot | `.runtime/*.db`, `codex-account-snapshots.json` có email (§1 #8) | Dạng rõ; ACL kế thừa (I-4); 30 ngày có điều kiện (I-1) |
| Báo cáo HTML | `.runtime/reports/*.html` có email; CSP offline (`README.md:133`) | Dạng rõ; desktop giữ 16 bản/30 ngày, bản thủ công giữ mãi |
| Token OTel cục bộ | `.runtime/claude-telemetry.json`, `~/.claude/settings.json` | Rủi ro thấp (chỉ ghi được vào ledger cục bộ), vẫn dạng rõ |
| Log | `desktop.log` chỉ mã cố định (`desktop_worker.py:272`); `log_message` của server OTel tắt (`claude_otel.py:51-52`), `handle_error` nuốt chi tiết (`:135-137`); CLI in `{"error": code}` (`__main__.py:309-323`); `UploadStop` không chứa body BE (`be_uploader.py:3-4`) | **Không thấy email hay nội dung trong log.** Đã grep `log.(info|error)(` có biến: chỉ `log.error(code)` |
| `--dry-run` | In nguyên body sẽ gửi (`be_uploader.py:201-203`) | Body không có email. T-3 phải che email như SPEC đã ghi |
| Quyền file `.exe`/`_internal` | Kế thừa Modify cho Authenticated Users (I-4) | Hook agy và tác vụ lịch chạy exe này, nên có nguy cơ một người dùng khác trên máy chèn mã |

---

## 6. Câu hội đồng có thể hỏi

| # | Câu hỏi | Trả lời (có bằng chứng) | Trạng thái |
| --- | --- | --- | --- |
| H1 | Tool có đọc prompt/câu trả lời của nhân viên không? | Tool có đọc file transcript tại máy **để đếm token**. Bản desktop không giữ chữ và không gửi (`desktop_worker.py:351,372`). Reasoning bị bỏ. Viewer chữ thô chỉ có ở bản dev, cần hai lần opt-in | Trả lời được. Văn bản nên viết "không gửi" thay vì "không thu" |
| H2 | Server nhận chính xác những trường nào? | Hai body ở §0. DTO strict, bảng §1 #7/#12 | Trả lời được |
| H3 | Dữ liệu ở server lưu bao lâu, ai xóa, nghỉ việc thì sao? | Không có job xóa | **Chưa trả lời được** (C-2) |
| H4 | Email tài khoản AI có rời máy không? | Bản hiện tại: không. T-3: có, với tài khoản workspace công ty, sau thông báo mới và xác nhận lại | Trả lời được một phần. Codex toàn tài khoản thì **chưa** (C-1) |
| H5 | Nhân viên dùng tài khoản cá nhân trên máy công ty thì sao? | Không gửi danh tính. **Nhưng** Tool lưu email cá nhân 30 ngày tại máy và hiện trong HTML; văn bản không nói | **Lỗ hổng** (I-1, I-2, I-3) |
| H6 | Dữ liệu trên máy được bảo vệ thế nào? | File rõ, ACL kế thừa, credential không mã hóa | **Lỗ hổng** (I-4) |
| H7 | Nhân viên bấm "dừng thu thập" thì Tool dừng gì? | BE từ chối, Tool xóa trạng thái gửi. Ledger cục bộ vẫn chạy | Trả lời được một phần (I-5) |
| H8 | Tool có gửi dữ liệu cho bên thứ ba hay về hãng AI không? | Tool không. Các lệnh trạng thái chạy qua CLI chính thức nên hãng thấy chính credential của người dùng. OTel chỉ về 127.0.0.1. Enterprise Analytics opt-in kéo email đồng nghiệp | Trả lời được sau khi gỡ I-6 |
| H9 | Có thu IP, tên máy, user Windows không? | Không (grep §1 #16-17). Tên máy do IT nhập vào sổ tài sản | Trả lời được. Log nginx chưa kiểm (M-5) |
| H10 | Vì sao cần token nếu MF-5 chỉ cần có/không? | `QĐ-101c`: token chỉ để hiển thị, không là ngưỡng; bằng chứng G3/G4 chỉ dùng ngày | Trả lời được, nhưng lập luận "tối thiểu" yếu (M-4) |
| H11 | Căn cứ pháp lý? | BRD trích nguyên văn Điều 25 khoản 3 và khoản 2 điểm c Luật 91/2025/QH15 (Công báo 971+972). Nguyên tắc "chỉ thu thập… đúng phạm vi, mục đích cụ thể, rõ ràng" và "lưu trữ trong khoảng thời gian phù hợp với mục đích" (tài liệu giới thiệu Luật của Bộ Tư pháp, mục I.3, bên dưới). **Không** được nói "đã tuân thủ" (`QĐ-58f`, `OQ-16`, `OQ-23`) | Trả lời được ở mức "đối chiếu", không kết luận |

**Nguồn pháp lý:**

- **Văn bản luật (theo BRD):**
  - BRD §7.7.7 (dòng 1943-1949) trích Điều 25 khoản 3 Luật 91/2025/QH15 và ghi "PDF Công báo số 971 + 972".
  - BRD §7.5 trích Điều 25 khoản 2 điểm c.
  - Reviewer **không tự mở** Công báo.
- **Nguyên tắc (Điều 3):**
  - Nguồn: Bộ Tư pháp (Vụ Phổ biến, giáo dục pháp luật), *Tài liệu giới thiệu nội dung cơ bản của Luật Bảo vệ dữ liệu cá nhân*, đăng tại [sbv.gov.vn](https://sbv.gov.vn/documents/20117/1445080/Tài%20liệu%20giới%20thiệu%20Luật%20Bảo%20vệ%20dữ%20liệu%20cá%20nhân.docx.docx/1334c638-924f-58e2-f754-998f8ba38e5d), mục I.3.
  - Trích: *"Chỉ được thu thập, xử lý dữ liệu cá nhân đúng phạm vi, mục đích cụ thể, rõ ràng"*; *"được lưu trữ trong khoảng thời gian phù hợp với mục đích xử lý dữ liệu cá nhân"*.
  - Mục II.2 của tài liệu này (người lao động) khớp nội dung BRD trích Điều 25.
  - Đây là tài liệu giới thiệu chính thức, **không phải** văn bản luật. **Chưa đối chiếu nguyên văn Điều 3** tại Công báo hoặc vbpl.vn.
- **Nghị định 13/2023/NĐ-CP:** Luật 91/2025 có hiệu lực 01/01/2026 (cùng tài liệu trên). Chưa xác minh quan hệ thay thế hay hiệu lực của NĐ 13. Không dùng NĐ 13 làm căn cứ trong báo cáo.

---

## 7. Đề xuất cắt giảm trước demo (07/12)

Tổng ≈ 9-10 giờ. Không thêm loại dữ liệu gửi đi, không đổi wire hiện tại.

| Thứ tự | Việc | Mã | Ước |
| --- | --- | --- | --- |
| 1 | Chốt phương án T-3 Codex (A/B/C) và sửa câu §8.4 trong SPEC 2.1 **trước** prompt coder | C-1, I-7 | 1 giờ |
| 2 | BE job xóa dữ liệu collector quá 6 tháng + câu `retention` seed "6 tháng hoặc 30 ngày sau ngày làm việc cuối" | C-2 | 3,5 giờ |
| 3 | Che email trong HTML mặc định + dòng "chỉ trên máy này" + sửa docstring `report.py` | I-2 | 2 giờ |
| 4 | `maintain_usage` dọn cả kho của agent bỏ chọn | I-1(d) | 0,5 giờ |
| 5 | Gỡ Enterprise Analytics khỏi bản desktop | I-6 | 0,5 giờ |
| 6 | Câu chữ: `collected` seed (đọc/lưu cục bộ, bỏ `[W8]`), D.2 "hằng ngày", D.2 §6 về dữ liệu cục bộ khi dừng | I-3, I-5 | 1 giờ |
| 7 | Sửa `USER_GUIDE_VI.md`/`README.md` (upload, agy đã gửi, csrfToken) + hướng dẫn cài vào `%LOCALAPPDATA%` | M-7, I-4 | 1,3 giờ |

**Sau demo:** I-1(a-c) gộp ledger theo ngày ≈ 6 giờ; I-4 ACL + DPAPI ≈ 4-5 giờ; I-5 dừng ledger khi `COLLECTION_STOPPED` ≈ 2-3 giờ; `FR-10.6` nhánh nghỉ việc ≈ 3 giờ; M-2, M-3, M-4.

---

## 8. Chưa xác minh

- **Không chạy Tool**, không mở `.runtime` thật. Mọi khẳng định về file ở máy dựa trên code.
- ACL thật ở thư mục cài trên máy nhân viên: chỉ kiểm `icacls D:\` trên máy review.
- Ngữ nghĩa "toàn tài khoản" của Codex `account/usage/read` lấy từ `Tool-SEP/spec.md:390` và `report_html.py:622`, **chưa** đối chiếu tài liệu OpenAI.
- Telemetry riêng của Claude Code / Codex / agy CLI gửi về hãng: ngoài phạm vi Tool, chưa kiểm.
- Log access của nginx/proxy trên VPS (IP): chưa kiểm.
- T-1/T-2/T-3 chưa có code (`Tool-SEP` không có nhánh `feat/be-send-v2`). Đánh giá T-3 dựa trên SPEC v2.
- Nguyên văn Điều 3 Luật 91/2025/QH15 và hiệu lực của NĐ 13/2023 chưa đọc tại Công báo hoặc vbpl.vn.
- Văn bản thông báo **thật** trên VPS (Super Admin nhập) có thể khác seed. Chỉ đọc seed `shared-demo-v5/devices.ts:80-91`.
