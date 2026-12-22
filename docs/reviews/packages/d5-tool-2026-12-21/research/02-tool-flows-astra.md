**Quy trình đã dùng:** `Docs/rules/skill-workflow.md:24–39` và `Tool-SEP/AGENTS.md:1–29` cho research, đối chiếu mã nguồn, kiểm chứng tĩnh. Không mở `SKILL.md` dưới `~/.codex` để tuân thủ giới hạn đọc hồ sơ bạn đặt ra.

# Nghiên cứu lượt 2 — Kiến trúc Tool-SEP cho Đợt 5A

## Phạm vi và nguồn kiểm chứng

| Nguồn                            | Phiên bản đã kiểm                                          |
| -------------------------------- | ---------------------------------------------------------- |
| Tool-SEP                         | `origin/main` — `8d6283879917bfb5762a82c20b37335b99b05891` |
| Backend                          | `origin/dev` — `4fc6f0cdcfb51dc011299778df23e8a7132f2076`  |
| Báo cáo lượt 1                   | `.dev/docs/d5-research-2026-12-21/01-research-astra.md`    |
| Phiên bản Desktop trong mã nguồn | `1.5.11` — `runtime.py:6–7`                                |

Đã kiểm tra lại SHA khi kết thúc. Hai SHA trùng với báo cáo lượt 1. Đã lập danh mục 69 module Python của Tool, các script vận hành và 104 tệp `test_*.py`, tìm điểm gọi trên nội dung lấy bằng `git show` tại đúng remote-tracking ref.

**Quy ước dẫn chứng** trong báo cáo:

- Tệp Python không có tiền tố nằm trong `Code/Tool-SEP/ai_collector/`.
- `S/` = `Code/Tool-SEP/scripts/`.
- `T/` = `Code/Tool-SEP/tests/`.
- `D/` = BE `src/modules/devices/`.
- `U/` = BE `src/modules/usage/`.
- `IT/` = BE `test/integration/`.
- `R1` = `01-research-astra.md`.

Đây là nghiên cứu kiến trúc trên mã hiện hành, chưa phải SPEC được phê duyệt hay báo cáo nghiệm thu code.

---

# Kết luận điều phối

**Phát hiện quan trọng nhất của lượt 2 là Tool chưa có một trạng thái cho phép thu thập dùng chung cho toàn ứng dụng.**

Hiện có nhiều thành phần có thể tự quyết định đọc dữ liệu, ghi dữ liệu hoặc khởi chạy chương trình của hãng AI. Chỉ một phần trong số đó kiểm tra phiên thiết bị với BE.

| Mức | Phát hiện mới hoặc cần điều chỉnh từ lượt 1                                                                     | Bằng chứng                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| P0  | Desktop kiểm tra tài khoản, có thể gọi quota và logout **trước khi hỏi BE**                                     | `desktop_worker.py:545–558`, `desktop_accounts.py:174–202`                                                                 |
| P0  | Desktop vẫn tạo báo cáo sau khi phiên bị dừng, bị thu hồi, chưa xác nhận hoặc mất mạng trước bước thu           | `desktop_worker.py:558–568`                                                                                                |
| P0  | Lịch chạy bản nguồn tạo báo cáo trước rồi mới hỏi BE, kể cả khi chưa ghi danh                                   | `S/scheduled_upload.ps1:39–44`                                                                                             |
| P0  | Hook, statusLine, watcher và Claude OTel có thể ghi dữ liệu độc lập với phiên BE                                | `S/agy_invocation_hook.py:30–72`, `S/agy_cli_statusline.py:34–52`, `claude_otel.py:87–116`, `agy_account_usage.py:339–364` |
| P0  | Allowlist BE hiện được áp khi dựng payload. Nguồn ngoài allowlist vẫn có thể đã được đọc                        | `be_uploader.py:179–199`, `report.py:759–791`, `be_batch.py:68–71`                                                         |
| P0  | Desktop có thể tự cấu hình Claude OTel và sửa hook agy trước khi người dùng xác nhận lượt thu                   | `desktop_setup.py:510–526`, `desktop.py:367–411`                                                                           |
| P0  | Gỡ ứng dụng và `be-forget` là hai thao tác độc lập. Credential ngoài `.runtime` có thể còn nguyên sau khi gỡ    | `desktop_uninstall.py:280–359`, `be_credential.py:75–88`, `S/install_schedule.ps1:1`                                       |
| P1  | Một lượt gửi có thể báo thành công khi BE từ chối ngày, khi phản hồi thiếu ngày, thậm chí không gửi payload nào | `be_uploader.py:144–153,204–217`, `T/test_be_uploader.py:65–67,124–135,272–278`                                            |
| P1  | Báo cáo HTML đi kèm upload vẫn tuyên bố dữ liệu không được gửi đi                                               | `report_html.py:1920–1921,1945`, `desktop_worker.py:532–544,558–559`                                                       |
| P1  | SPEC tích hợp cũ ghi cửa sổ 14 ngày, implementation hiện chạy 7 ngày                                            | `be-integration/spec.md:88–90`, `be_batch.py:10–30`                                                                        |

**Khuyến nghị kiến trúc:** ưu tiên kiểm soát vòng đời thu thập, quyền đọc nguồn và cô lập dữ liệu khi đổi người giữ trước khi mở rộng gửi bù hay tự động hóa. Các lựa chọn nghiệp vụ cần Owner quyết định được tách riêng tại §7.

---

# 1. Bản đồ thành phần Tool

## 1.1. Các cửa vào và tiến trình

```text
                        WINDOWS
                           │
            ┌──────────────┴──────────────┐
            │                             │
      Windows Startup             Task Scheduler 17:00
            │                             │
      AICollector.exe            scheduled_upload.ps1
            │                       │             │
       TrayApplication              │ EXE         │ Source
            │                       │             │
      Dashboard ← ControlBroker ← desktop-upload  run.cmd -NoOpen
            │                                     │
         RunGate                              local-report
            │                                     │
      desktop-worker                           be-upload
            │
       ┌────┴───────────┐
       │                │
  refresh_main      upload_main
       │                │
       │           be_uploader.upload ──────── BE
       │                │
       └───────┬────────┘
               │
          local-report
               │
     collect_report_data
               │
       Reader + Validation
               │
         HTML + local state

     Các đường chạy độc lập

     agy client ── hook ─────────────── SQLite
     agy client ── statusLine ───────── SQLite
     agy watcher ── polling hub ─────── SQLite
     Claude Code ── OTel localhost ──── SQLite
     Source run/once ── outbox ──────── prototype receiver
```

Sơ đồ suy ra từ `desktop.py:22–58,367–411,477–506`, `desktop_cli.py:42–75`, `desktop_requests.py:286–362`, `desktop_worker.py:435–576`, `__main__.py:119–306`, `S/scheduled_upload.ps1:12–49`.

| Tiến trình                          | Ai khởi chạy                          | Vòng đời                                                                         |
| ----------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------- |
| `AICollector.exe`                   | Người dùng hoặc Windows Startup       | Chạy nền ở system tray, một instance theo người dùng Windows. Đóng cửa sổ chỉ ẩn | `desktop.py:477–506`, `desktop_panel.py:486–487`, `desktop_windows.py:87–135` |
| `AICollector.Cli.exe desktop-setup` | `SetupTask`                           | Tiến trình con kiểm tra/cài CLI, đọc readiness, kết thúc sau khi hoàn thành      | `desktop_jobs.py:14–74`, `desktop_setup.py:540–573`                           |
| `desktop-worker`                    | Tray sau khi cấp grant                | Một lượt refresh hoặc upload, timeout mặc định 600 giây                          | `desktop.py:109–119`, `desktop_worker.py:80–94,210–265`                       |
| `hooks-check`                       | `HookTask`                            | Tiến trình kiểm tra hoặc sửa hook, được tray kiểm tra định kỳ                    | `desktop_hook_job.py:11–59`, `desktop.py:390–411`                             |
| Login CLI                           | Người dùng nhấn Đăng nhập             | Tiến trình đăng nhập của từng hãng do `LoginTask` theo dõi                       | `desktop.py:268–298`, `desktop_jobs.py:80–175`                                |
| Claude OTel                         | Tray hoặc `claude-telemetry serve`    | Thread HTTP nền trong tray hoặc tiến trình CLI riêng                             | `claude_otel.py:189–269`                                                      |
| agy hook/statusLine                 | Chính client Antigravity gọi          | Tiến trình ngắn theo callback, không cần tray đang mở                            | `agy_invocation.py:362–369`, `S/agy_cli_statusline.py:20–54`                  |
| agy watcher                         | CLI nguồn `antigravity-account-watch` | Polling mặc định 2 giây, chạy liên tục trừ `--once`                              | `__main__.py:84–86,171–179`, `agy_account_usage.py:334–365`                   |
| Prototype collector                 | CLI nguồn `run` hoặc `once`           | `run` lặp scan/upload, mặc định 10/30 giây                                       | `__main__.py:283–305`, `config.py:41–45`                                      |
| Prototype receiver                  | CLI `receiver`                        | HTTP server cục bộ, mặc định cổng 8765                                           | `__main__.py:48–51,275–282`, `receiver.py:202–208`                            |

Không thấy cơ chế cài Windows Service trong đường triển khai được kiểm. Tài liệu tích hợp cũng đặt việc cài như dịch vụ ngoài phạm vi. `be-integration/spec.md:155–158`.

## 1.2. Bản đồ module và quan hệ gọi

Bảng dưới bao phủ các module theo nhóm trách nhiệm, bao gồm cả thành phần phụ không tham gia trực tiếp upload.

### A. Khởi động, Desktop và điều phối

| Module                                                                             | Trách nhiệm và quan hệ gọi                                                        | Dòng                                                                                                            |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `__init__.py`, `runtime.py`                                                        | Khai báo package, version, xác định thư mục nguồn hoặc EXE, tạo lệnh CLI          | `__init__.py:1`, `runtime.py:6–23`                                                                              |
| `__main__.py`                                                                      | Dispatcher CLI nguồn, gọi setup, report, BE, watcher, prototype, diagnostics      | `__main__.py:40–115,119–324`                                                                                    |
| `desktop.py`                                                                       | Điều phối tray, dashboard, lựa chọn agent, startup, cấp quyền chạy, đóng ứng dụng | `desktop.py:22–138,229–298,367–474`                                                                             |
| `desktop_cli.py`                                                                   | Dispatcher đóng gói, giới hạn lệnh được phép, chuyển yêu cầu thu vào UI           | `desktop_cli.py:10–75`                                                                                          |
| `desktop_windows.py`                                                               | Registry startup, singleton, Windows event, notification icon                     | `desktop_windows.py:18–50,87–135,149–332`                                                                       |
| `desktop_panel.py`                                                                 | UI native, checkbox, OK, bỏ qua, login, pause, điều khiển hook                    | `desktop_panel.py:209–245,330–346,486–503`                                                                      |
| `desktop_agents.py`                                                                | Chuẩn hóa, lưu và đọc danh sách Codex, Claude, agy                                | `desktop_agents.py:6–32`                                                                                        |
| `desktop_requests.py`                                                              | `RunGate`, hàng đợi IPC, grant dùng một lần, trả trạng thái cho CLI               | `desktop_requests.py:17–68,87–214,286–362`                                                                      |
| `desktop_jobs.py`                                                                  | Quản lý tiến trình setup và login                                                 | `desktop_jobs.py:14–175`                                                                                        |
| `desktop_worker.py`                                                                | `RefreshController`, chuẩn bị config tạm, thu và gọi uploader                     | `desktop_worker.py:80–265,342–390,435–576`                                                                      |
| `desktop_coordination.py`                                                          | Mutex theo người dùng, khóa refresh/setup và chặn khi dọn tiến trình lỗi          | `desktop_coordination.py:14–31,66–125`                                                                          |
| `desktop_errors.py`                                                                | Lọc mã lỗi được phép hiển thị                                                     | `desktop_errors.py:4–35`                                                                                        |
| `desktop_cleanup.py`                                                               | Ghi nhận quyền sở hữu báo cáo, dọn báo cáo và file tạm                            | `desktop_cleanup.py:150–200,223–259,341–382`                                                                    |
| `desktop_setup.py`                                                                 | Tìm CLI native, kiểm tra executable, tải/cài bản thiếu, chuẩn bị Claude telemetry | `desktop_setup.py:105–191,351–437,441–573`                                                                      |
| `desktop_accounts.py`                                                              | Kiểm tra readiness của agent, chính sách logout Codex, tái kiểm trước thu         | `desktop_accounts.py:76–121,151–264`                                                                            |
| `desktop_codex_status.py`, `desktop_terminal.py`                                   | Đọc quota Codex bằng RPC. Terminal là đường tương thích/chẩn đoán                 | `desktop_codex_status.py:49–78`, `desktop_accounts.py:82–93`, `desktop_terminal.py:318`                         |
| `desktop_agy.py`, `desktop_hook_job.py`                                            | Xác minh agy qua `/usage`, quản lý tiến trình kiểm tra hook                       | `desktop_agy.py:49–79`, `desktop_hook_job.py:11–59`                                                             |
| `desktop_uninstall_launcher.py`, `desktop_uninstall_ui.py`, `desktop_uninstall.py` | Chọn bản cần gỡ, xác nhận, worker tạm, dừng tiến trình, dọn cấu hình và file      | `desktop_uninstall_launcher.py:72–102,168–205`, `desktop_uninstall_ui.py:74–93`, `desktop_uninstall.py:280–363` |

### B. Thu thập và báo cáo

| Module                                                    | Trách nhiệm và quan hệ gọi                                                              | Dòng                                                                                                 |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `setup.py`                                                | Phát hiện CLI/kho lịch sử, tạo config báo cáo                                           | `setup.py:33–66,69–136`                                                                              |
| `report.py`                                               | Kiểm config, gọi status collector và validator, dựng model, ghi HTML                    | `report.py:365–473,551–563,579–677,726–846`                                                          |
| `validation.py`                                           | Xác minh nguồn, scan file, tạo ledger bộ nhớ, tổng hợp ngày và chất lượng dữ liệu       | `validation.py:371–419,422–553,720–799`                                                              |
| `reader.py`                                               | Liệt kê file, checkpoint, đọc từng record, gọi `parse_record`                           | `reader.py:54–109,118–163,167–254`                                                                   |
| `adapters.py`                                             | Parser Gemini, agy, Codex, Claude, chuyển Command Code cho adapter riêng                | `adapters.py:26–90,115–168,193–343`                                                                  |
| `contract.py`                                             | Version, timestamp, metric, envelope và kiểm tra schema                                 | `contract.py:85–177,177–233`                                                                         |
| `commandcode.py`, `opencode.py`                           | Parser và phát hiện version hai nguồn bổ sung. OpenCode dùng bản sao SQLite             | `commandcode.py:57–140,264–344`, `opencode.py:97–159,238–340`                                        |
| `provider_status.py`                                      | Probe auth/quota, nhận diện phiên bản, chặn phiên bản lỗi, gọi chương trình hãng        | `provider_status.py:219–274,628–656,731–771,864–904,992–1029`                                        |
| `probes.py`, `context.py`                                 | Giới hạn subprocess, timeout, dọn cây tiến trình, JSON-RPC và nhận biết môi trường      | `probes.py:56–131,354–449`, `context.py:15–22,71–100`                                                |
| `account_status.py`                                       | Quy tắc gán tài khoản lịch sử. Chưa thấy production caller sử dụng hàm này để lập batch | `account_status.py:10–26`, `validation.py:720–799`, `be_batch.py:61–86`                              |
| `capabilities.py`, `report_html.py`                       | Danh mục khả năng và hiển thị dashboard                                                 | `capabilities.py:58–113`, `report_html.py:15,456,620–644,1862–1945`                                  |
| `conversations.py`, `content_filter.py`, `viewer_html.py` | Tách và lọc hội thoại khi bật chế độ nhạy cảm, dựng viewer riêng                        | `conversations.py:164–239,443–565,715–814`, `content_filter.py:75–125,171–273`, `viewer_html.py:156` |
| `usage_retention.py`                                      | Xóa usage quá hạn, duy trì cutoff và thu gọn SQLite                                     | `usage_retention.py:8–43,46–63,73–110`                                                               |
| `doctor.py`, `canary.py`                                  | Chẩn đoán CLI và đối chiếu hai phương thức thu                                          | `doctor.py:24–68`, `canary.py:57–81,105–147,219–298`                                                 |
| `demo.py`, `report_demo.py`                               | Dữ liệu synthetic cho prototype và HTML                                                 | `demo.py:26–67`, `report_demo.py:326–350`                                                            |

### C. Theo dõi tài khoản

| Module                                         | Trách nhiệm và quan hệ gọi                                                   | Dòng                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `codex_account_snapshots.py`                   | Đọc account và usage, xác minh danh tính hai phía, lưu snapshot theo account | `codex_account_snapshots.py:50–88,157–170,206–230`                       |
| `claude_accounts.py`                           | Đọc danh tính Claude, quota gắn với email và tổ chức                         | `claude_accounts.py:30–43,50–105`                                        |
| `claude_enterprise.py`                         | Truy vấn Analytics API theo actor và ngày UTC                                | `claude_enterprise.py:19–51`                                             |
| `claude_otel_setup.py`                         | Cài, kiểm tra, gỡ cấu hình telemetry của Claude                              | `claude_otel_setup.py:30–47,316–446`                                     |
| `claude_otel.py`                               | Receiver HTTP loopback, xác thực, nhận export                                | `claude_otel.py:63–120,139–146,197–269`                                  |
| `claude_usage.py`                              | Parser OTel, ledger request, xử lý trùng và xung đột                         | `claude_usage.py:163–199,217–325`                                        |
| `agy_local.py`                                 | Đọc cài đặt slash command, thống kê kho, chẩn đoán cấu trúc SQLite           | `agy_local.py:85–145,178–253`                                            |
| `agy_account_usage.py`                         | Tìm hub, đọc tài khoản, polling transcript, ghép kết quả hook                | `agy_account_usage.py:30–41,88–164,241–263,334–425`                      |
| `agy_invocation.py`, `agy_invocation_steps.py` | Gắn sự kiện với lần gọi model và đối chiếu transcript                        | `agy_invocation.py:76–133,211–327`, `agy_invocation_steps.py:5–12`       |
| `agy_cli_account.py`                           | Ghi và kiểm tra identity của CLI theo tiến trình, nối statusLine cũ          | `agy_cli_account.py:55–106,110–139`                                      |
| `agy_hook_config.py`, `agy_hook_health.py`     | Kiểm cấu trúc hook, tình trạng cài đặt, callback, self-test và sửa           | `agy_hook_config.py:16–35`, `agy_hook_health.py:127–165,240–338,407–427` |
| `agy_hook_registration.py`, `agy_shell.py`     | Thử đăng ký hook qua CLI và chuẩn hóa lệnh Windows                           | `agy_hook_registration.py:104–146`, `agy_shell.py:17–74`                 |

### D. Giao tiếp BE và prototype

| Module                        | Trách nhiệm và quan hệ gọi                                                    | Dòng                                               |
| ----------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------- |
| `be_credential.py`            | Lưu, đọc, xóa credential và kết quả gửi gần nhất                              | `be_credential.py:18–92`                           |
| `be_client.py`                | HTTPS JSON, Bearer, Idempotency-Key, timeout và phân loại lỗi                 | `be_client.py:32–89`                               |
| `be_uploader.py`              | Enrollment, session, rotation, điều phối thu và POST                          | `be_uploader.py:27–217`                            |
| `be_batch.py`                 | Cửa sổ 7 ngày, mapping nguồn thành usage theo ngày                            | `be_batch.py:10–86`                                |
| `be_status.py`                | Mapping auth và quota thành snapshot                                          | `be_status.py:14–88`                               |
| `config.py`, `store.py`       | Chính sách prototype, ledger SQLite, checkpoint, outbox và trạng thái revoked | `config.py:14–75`, `store.py:16–65,126–162`        |
| `transport.py`, `receiver.py` | Gửi/nhận từng event trên localhost, ACK revision và retry                     | `transport.py:24–37,88–115`, `receiver.py:122–202` |

### E. Script ngoài package

- `S/build_desktop.py:20–76,81–124` đóng gói ba EXE và manifest. `S/build_package.py:34–76` đóng gói bản nguồn.
- `S/desktop.py:8–11`, `S/desktop_cli.py:9–13`, `S/desktop_uninstall.py:8–11` là các entry point đóng gói.
- `setup.cmd:1–5`, `setup.ps1:136–240,295–301` chuẩn bị bản nguồn. `run.cmd:8–23`, `S/run_local_report.cmd:1–5`, `S/run_local_report.ps1:110–170` là launcher.
- `S/install_schedule.ps1:1–21`, `S/scheduled_upload.ps1:12–49` quản lý lịch gửi.
- `S/install_agy_invocation_hooks.py:122–268`, `S/agy_invocation_hook.py:19–77`, `S/agy_cli_statusline.py:20–54` quản lý tích hợp Antigravity.
- `S/schema_probe.py:13–17`, `S/prepare_demo.py:19–40` phục vụ chẩn đoán và chuẩn bị dữ liệu thử.

## 1.3. Tệp trạng thái, nơi ghi và người đọc

Đặt `R = <thư mục chứa EXE hoặc gốc Tool>/.runtime`, `B = --state DIR`. Hai thư mục này có thể hoàn toàn khác nhau. Lịch mặc định dùng `%LOCALAPPDATA%\ai-collector-test` cho `B`. `runtime.py:10–17`, `__main__.py:100–114`, `S/install_schedule.ps1:1`.

| Tệp/trạng thái                                                                                          | Ai ghi → ai đọc                                                 | Nội dung và vòng đời                                                  |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| `B/be-credential.json`                                                                                  | enroll/rotate → session/upload                                  | Base URL, token, hạn, install key. Ghi JSON nguyên tử                 | `be_credential.py:18–68`, `be_uploader.py:53–94,112–126`                |
| `B/be-upload-state.json`                                                                                | uploader → phục vụ tra cứu, chưa thấy uploader đọc lại để retry | `lastRunAt`, tổng số kết quả usage. Không có payload chờ gửi          | `be_credential.py:84–92`, `be_uploader.py:204–217`                      |
| `R/local-report.json`                                                                                   | setup → report, Desktop, uploader                               | Nguồn, timezone, số ngày, status providers. Mặc định 30 ngày          | `setup.py:19–23,50–66,105–136`, `report.py:579–662`                     |
| `R/local-report-sensitive.json`                                                                         | setup khi đồng ý → source local-report                          | Config hội thoại, mặc định 3 ngày                                     | `setup.py:19–22,62–65,105–111`                                          |
| `R/.desktop-report-*.json`                                                                              | worker → CLI report                                             | Config tạm theo lượt, xóa khi kết thúc hoặc dọn sau lỗi               | `desktop_worker.py:331–390`                                             |
| `R/desktop-agents.json`                                                                                 | UI → tray                                                       | Agent được chọn, thiếu hoặc lỗi trả danh sách rỗng                    | `desktop_agents.py:18–32`                                               |
| `R/desktop-preferences.json`                                                                            | Tray → tray                                                     | Startup và lệnh đã đăng ký                                            | `desktop.py:47–48,300–342`                                              |
| `R/desktop-state.json`                                                                                  | RefreshController → tray, cleanup guard                         | Pause, report, lần thành công, lỗi dọn tiến trình                     | `desktop_worker.py:110–177`, `desktop_coordination.py:99–119`           |
| `R/desktop.log`                                                                                         | RefreshController → người vận hành                              | Log xoay vòng 128 KiB và hai bản dự phòng                             | `desktop_worker.py:110–115`                                             |
| `R/desktop-setup.json`                                                                                  | Setup → SetupTask                                               | Trạng thái cài đặt, CLI, readiness                                    | `desktop_setup.py:441–455,554–573`, `desktop_jobs.py:43–71`             |
| `R/desktop-setup-selected.json`                                                                         | Setup → resolver, worker                                        | Đường dẫn và identity executable đã kiểm                              | `desktop_setup.py:159–191,503–531`                                      |
| `R/desktop-setup-owned.json`, `desktop-setup-downloads/`                                                | Installer → cleanup                                             | Theo dõi file tải về thuộc ứng dụng                                   | `desktop_setup.py:22–26,301–321,351–389`, `desktop_cleanup.py:268–310`  |
| `R/desktop-account-policy.json`                                                                         | Kiểm Codex → kiểm Codex                                         | Cờ đã thử logout, reminder và context                                 | `desktop_accounts.py:13,51–114`                                         |
| `R/desktop-requests/<id>.json`                                                                          | Broker → CLI                                                    | Đang chờ, đang chạy, kết quả cuối. Dọn có giới hạn theo phiên broker  | `desktop_requests.py:139–179,258–282`                                   |
| `R/scheduled-upload-status.json`                                                                        | Broker hoặc PowerShell → người vận hành                         | Trạng thái yêu cầu upload mới nhất                                    | `desktop_requests.py:165–176`, `S/scheduled_upload.ps1:9–49`            |
| `R/reports/usage-report-*.html`                                                                         | Report → tray, trình duyệt                                      | Tổng hợp có thể chứa email, plan, lifetime                            | `__main__.py:216–256`, `report_html.py:456,634–636,749,801`             |
| `R/reports/usage-conversations-sensitive-*.html`                                                        | CLI nhạy cảm → trình duyệt                                      | Hội thoại đã trích xuất                                               | `__main__.py:245–255`, `S/run_local_report.ps1:163–165,187–201`         |
| `R/desktop-report-owned.json`, `desktop-cleanup.json`                                                   | Cleanup → worker, tray                                          | Quyền sở hữu báo cáo và kết quả dọn                                   | `desktop_cleanup.py:29–30,150–200,350–382`                              |
| `R/usage-blocked.json`                                                                                  | Provider probe → version gate                                   | Phiên bản từng thất bại khi kiểm tra `/usage`                         | `provider_status.py:219–265`                                            |
| `R/codex-account-snapshots.json`                                                                        | Snapshot collector → báo cáo/retention                          | Email, khóa account, daily và lifetime token                          | `__main__.py:218–226`, `codex_account_snapshots.py:79–88,206–230`       |
| `R/claude-account-usage.db`                                                                             | OTel → báo cáo/retention                                        | Email, organization, khóa session, thời gian và token request         | `claude_otel.py:16,115–116`, `claude_usage.py:197–199,285–325`          |
| `R/claude-telemetry.json`                                                                               | OTel setup → receiver/uninstall                                 | Token localhost, port, đường dẫn settings, cấu hình ban đầu           | `claude_otel_setup.py:388–407`                                          |
| `R/claude-telemetry-disabled.json`                                                                      | Uninstall telemetry → auto setup                                | Ghi nhận lựa chọn đã tắt                                              | `claude_otel_setup.py:340–359,411–419`                                  |
| `R/antigravity-account-usage.db` và `.lock`                                                             | Watcher → báo cáo                                               | Event, email, token, nguyên nhân không gán được                       | `agy_account_usage.py:198–203,241–263,334–381`                          |
| `R/antigravity-invocation-usage.db`                                                                     | Hook/statusLine → report, health                                | Invocation, conversation ID, email trước/sau, event và trạng thái CLI | `agy_invocation.py:156–176,239–258`, `agy_cli_account.py:65–91`         |
| `R/antigravity-invocation-hook.log`                                                                     | Hook → health                                                   | Metadata callback, mã lỗi                                             | `S/agy_invocation_hook.py:46–73`, `agy_hook_health.py:187–203`          |
| `R/antigravity-invocation-install.json`, backup và proposed JSON                                        | Hook installer → repair/uninstall                               | Cấu hình cũ, lệnh đã cài, đường dẫn bản cài                           | `S/install_agy_invocation_hooks.py:122–167,223–252`                     |
| `R/desktop-hooks.json`, `desktop-hook-status.json`, `agy-hook-check.json`, `agy-statusline-health.json` | Worker/health → tray, báo cáo                                   | Marker, kết quả kiểm tra, callback và chẩn đoán                       | `desktop_worker.py:393–432`, `agy_hook_health.py:21–24,232–236,314–335` |
| SQLite prototype tại `--state`                                                                          | Store → reader/transport                                        | Binding, revoked, checkpoints, events, aliases, outbox                | `store.py:16–65`, `transport.py:88–115`                                 |
| Registry `HKCU\Software\AICollector\CleanupBoot`                                                        | Cleanup guard → Desktop                                         | Chặn tiếp tục khi dọn tiến trình không hoàn tất, kiểm lại sau reboot  | `desktop_coordination.py:66–125`                                        |
| Registry `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\AICollector`                               | Tray → Windows                                                  | Startup theo người dùng                                               | `desktop_windows.py:9,28–47`                                            |

**Giới hạn retention:** 30 ngày được áp cho bốn kho usage định danh cụ thể. Báo cáo Desktop giữ tối đa 16 bản theo chính sách cleanup và có ngoại lệ bảo vệ báo cáo đang dùng. Không có bằng chứng mọi backup, log, báo cáo thủ công hoặc credential đều bị xóa sau 30 ngày. `usage_retention.py:73–110`, `desktop_cleanup.py:223–259,341–382`, `WINDOWS-APP-VI.md:104–106`.

---

# 2. Từng luồng hiện có và nhánh lỗi

## F01 — Cài đặt

### F01a. Bản nguồn

1. `setup.cmd` gọi `setup.ps1`.
2. Tìm Python 3.12/3.13. Nếu thiếu, thử cài bằng winget.
3. Kiểm `.venv`, có thể xóa và dựng lại môi trường hỏng, cài requirements.
4. Mặc định cài hook Antigravity, trừ khi có `-SkipAntigravityHooks`.
5. Chỉ cài Claude telemetry nếu có `-EnableClaudeTelemetry`.
6. Chạy `doctor` trừ khi bỏ qua.
7. Đăng ký lịch 17:00 nếu không đặt `-SkipSchedule` và không dùng `-VenvDir` tùy chỉnh.

**Nhánh lỗi:** thiếu Python và không cài được trả 2, lỗi môi trường/pip trả 3, lỗi hook hoặc telemetry trả 4. Lỗi đọc bảng `doctor` chỉ cảnh báo. Những thay đổi trước bước lỗi có thể đã được thực hiện.

`setup.cmd:1–5`, `setup.ps1:112–134,136–175,185–239,295–311`.

### F01b. Bản Desktop đóng gói

1. Giải nén ZIP, mở `AICollector.exe`.
2. Kiểm Windows và singleton. Nếu đã có bản chạy, yêu cầu mở dashboard của bản đó.
3. Khởi tạo tray, preferences, broker, telemetry receiver và yêu cầu refresh đầu tiên.
4. Lần đầu chưa có lựa chọn agent thì danh sách rỗng.
5. Người dùng chọn agent và bấm kiểm tra/cài CLI.
6. Setup tìm executable native. Bản thiếu hoặc không hợp lệ có thể được tải và cài.
7. Kiểm readiness tài khoản, tự chuẩn bị telemetry Claude và kiểm tra hook agy theo điều kiện.
8. Dashboard chờ xác nhận.

**Nhánh lỗi:** không có agent, CLI chưa sẵn sàng, tải thất bại, login chưa xác minh, telemetry xung đột hoặc cleanup chưa hoàn tất đều có thể chặn OK. Lỗi hook tùy chọn có thể chỉ tạo cảnh báo.

`desktop.py:22–107,250–266,477–512`, `desktop_agents.py:18–26`, `desktop_setup.py:441–573`, `desktop_worker.py:416–432`.

**Hai bản cài có điểm khác nhau quan trọng:** bản nguồn mặc định đăng ký lịch trong setup. Bản Desktop đăng ký startup khi mở lần đầu, nhưng tài liệu yêu cầu cài lịch upload riêng. `setup.ps1:295–301`, `desktop.py:321–342`, `WINDOWS-APP-VI.md:119–137`.

## F02 — Ghi danh máy

1. IT chuẩn bị registration còn mở, ghi nhận collector đã cài và bản ký.
2. IT tạo enrollment code.
3. Tool nhận mã qua stdin, nhận `--base-url` và `--state`.
4. Tool kiểm URL, kiểm độ dài mã.
5. Tải credential cũ hoặc sinh install key 43 ký tự.
6. Lưu install key trước khi gọi mạng.
7. POST `/device-enrollments`, body chứa `enrollmentCode`, header `Idempotency-Key`.
8. BE kiểm mã và lượt sử dụng, trả `token`, `expiresAt`.
9. Tool ghi credential mới.

`D/credential/enrollment/credential-enrollment.service.ts:52–91,103–159`, `__main__.py:100–103,142–145`, `be_uploader.py:53–83`, `be_credential.py:31–56`.

**Nhánh lỗi và tình huống chạy lại**

| Trường hợp                                      | Hành vi                                                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| URL không hợp lệ, mã rỗng hoặc dài hơn 32 ký tự | Thoát 2 trước khi gọi BE                                                                                   |
| 404                                             | Thoát 2, giữ install key để thử lại                                                                        |
| Mã sai nhưng đã có credential cùng server       | Giữ credential cũ                                                                                          |
| Đổi server rồi enrollment thất bại              | File lưu trước cuộc gọi đã dùng server mới và token trống                                                  |
| Mất phản hồi                                    | Có thể dùng lại key với mã còn hiệu lực. BE chỉ phát lại khi credential trước chưa sử dụng và chưa revoked |
| Ghi danh AI collector mới cho cùng registration | BE thu hồi credential AI collector cũ                                                                      |

`be_uploader.py:55–82`, `D/credential/enrollment/credential-enrollment.service.ts:140–185`.

**Điểm còn thiếu:** enrollment thành công chưa xóa upload state cũ, chưa phân vùng báo cáo/ledger theo lần ghi danh, chưa có cơ chế chuyển trạng thái toàn Desktop. `be_uploader.py:63–83`, `be_credential.py:18–28`.

## F03 — Xác nhận

Có ba thao tác riêng biệt.

| Thao tác        | Ai thực hiện                | Hiệu lực                                   |
| --------------- | --------------------------- | ------------------------------------------ |
| Xác nhận notice | Người giữ máy trên hệ thống | Cho phép BE chuyển sang ACTIVE             |
| Chọn agent      | Người dùng Desktop          | Chọn nguồn cần kiểm tra trong lượt Desktop |
| Tick và OK      | Người dùng Desktop          | Cho phép thực hiện một lượt cụ thể         |

`D/acknowledgement/acknowledgement.service.ts:54–94`, `desktop.py:109–119,250–266`, `desktop_panel.py:219–237`.

### Xác nhận trên BE

BE kiểm người giữ, registration, collector, bản ký, notice hiện hành và tình trạng đã xác nhận. Sau khi thành công, ghi acknowledgement và cập nhật registration.

`D/acknowledgement/acknowledgement.policy.ts:27–34`, `D/acknowledgement/acknowledgement.service.ts:54–94`.

### Xác nhận trên Desktop

1. Broker tạo request.
2. `RunGate` tạo consent ID, xóa checkbox cũ.
3. Nếu yêu cầu refresh được nâng thành upload, tạo consent ID mới.
4. Kiểm readiness các agent được chọn.
5. Chỉ khi người dùng tick đủ và nhấn OK mới phát grant.
6. Grant tồn tại tối đa 60 giây và chỉ tiêu thụ một lần.
7. Worker kiểm lại executable và tài khoản dưới khóa thu trước khi tiếp tục.

`desktop_requests.py:27–68,181–205,333–362`, `desktop.py:100–119`, `desktop_accounts.py:245–264`.

Nếu người dùng bỏ qua, request kết thúc mà không chạy worker. Nếu đổi agent, checkbox bị xóa. Nếu readiness thay đổi sau cấp grant, worker có thể từ chối và UI yêu cầu xác nhận lại. `desktop.py:121–138,229–266`.

**Giới hạn:** Tool không có lệnh gọi API xác nhận notice. `be-session` chỉ đọc và in tóm tắt phiên. `__main__.py:100–114,142–157`, `D/acknowledgement/acknowledgement.controller.ts:22–26`.

## F04 — Một lượt thu thập

### F04a. Thu báo cáo cục bộ

1. Nếu chưa có config, phát hiện nguồn và tạo `local-report.json`.
2. Desktop lọc theo agent, có thể bổ sung kho mới xuất hiện.
3. Tạo config tạm với tên báo cáo duy nhất.
4. Đặt trước quyền sở hữu file báo cáo.
5. Có thể khởi tạo lại hook agy.
6. Gọi CLI `local-report`.
7. Chạy retention.
8. Thu status provider, sau đó đọc lịch sử từng nguồn.
9. Mỗi nguồn dùng `_CountingStore` SQLite trong bộ nhớ.
10. Tổng hợp ngày, token, loại agent, phiên bản và chẩn đoán.
11. Bổ sung snapshot tài khoản Codex, Claude/agy ledger và Enterprise nếu đủ điều kiện.
12. Dựng HTML, ghi nguyên tử và cập nhật kết quả Desktop.

`desktop_worker.py:342–390,435–484`, `__main__.py:189–259`, `report.py:726–806`, `validation.py:392–419,473–553,720–799`.

### F04b. Cách mỗi nguồn tham gia

| Nguồn                              | Cách đọc                                                     | Có vào usage BE                      |
| ---------------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| Codex                              | JSONL session, `token_usage_record`, kiểm metadata và thread | Có, không tách client ở bước mapping |
| Claude Code                        | JSONL assistant usage, session, subagent, workflow           | Có, trừ phần workflow                |
| agy CLI                            | Transcript, bước model hợp lệ                                | Có khi `store=agy-cli`               |
| agy IDE/hub                        | Transcript và kiểm tra kho client                            | Không                                |
| Gemini                             | Parser riêng và version gate                                 | Không                                |
| Command Code                       | Parser transcript theo package version                       | Không                                |
| OpenCode                           | Đọc bản sao SQLite                                           | Không                                |
| Account snapshot, OTel, Enterprise | Nguồn tài khoản bổ sung cho báo cáo                          | Không có trường đưa vào batch        |

`validation.py:91–107,478–550,560–573`, `adapters.py:115–168,232–270,284–343`, `be_batch.py:10–20,42–85`, `be_status.py:75–88`.

### F04c. Nhánh lỗi và coverage đáng chú ý

| Điều kiện                                 | Kết quả                                 |
| ----------------------------------------- | --------------------------------------- |
| Kho không tồn tại                         | `missing-store`, bỏ tool khi dựng usage |
| Nguồn bị từ chối hoặc lỗi                 | `NOT_OBSERVABLE`, 0/0                   |
| Không xác định được tổng token            | `NOT_OBSERVABLE`, 0/0                   |
| Nguồn `ready`, đủ nguyên ngày             | `COVERED`                               |
| Ngày biên, trạng thái không chắc chắn     | `PARTIAL`                               |
| Lỗi một provider                          | Có thể tiếp tục thu provider khác       |
| Không đặt trước được file báo cáo Desktop | Worker có thể dừng trước khi thu        |

`report.py:365–385,439–473,759–791`, `be_batch.py:42–71`, `desktop_worker.py:446–453`.

**Phát hiện mới về ngày không hoạt động.**

`canary.assess_a()` đặt `inconclusive` khi **toàn bộ cửa sổ không có event**. Vì vậy, trong điều kiện bình thường:

- Một ngày trống nằm trong cửa sổ có event khác và nguồn `ready` có thể được gửi `COVERED,0,0`.
- Cả cửa sổ đều trống có thể thành `PARTIAL,0,0`.
- Kho biến mất lại bị bỏ khỏi payload.

`canary.py:57–73`, `report.py:382–394`, `be_batch.py:42–58,68–71`.

Điểm này cần đưa vào SPEC Đợt 5A vì cách dựng ca demo không hoạt động có thể tạo mức bằng chứng khác với dự kiến.

## F05 — Một lượt gửi

### Đường CLI nguồn

```text
__main__.main
  → be_uploader.upload
  → read_session
  → GET /device-session
  → kiểm state, allowlist, timezone
  → rotate nếu cần
  → window_of
  → load_report_config
  → collect_report_data
  → build_days + build_snapshots
  → POST /ai-usage-batches
  → POST /ai-tool-status-snapshots
  → write_upload_state
```

`__main__.py:150–153`, `be_uploader.py:163–217`.

### Đường Desktop

Desktop cung cấp callback `collect_once` cho uploader. Callback chạy `_refresh_once`, chuyển một hàm thu đặc biệt vào CLI và tái sử dụng cùng model cho HTML và mapping BE.

`desktop_worker.py:532–544,553–570`.

Khi ACTIVE và thu thành công, kiến trúc này tránh quét lại lịch sử lần thứ hai cho upload. Tuy nhiên các probe bổ sung theo tài khoản vẫn có thể chạy trong `local-report`. `__main__.py:196–238`.

### Phiên và cửa sổ

BE trả trạng thái, timezone, thời hạn credential, `acceptFromAt`, `acceptUntilAt`, allowlist. Không trả `registrationId`, `holderId`, `toolStatusAcknowledged` hoặc phiên bản notice.

`D/credential/session/device-session.controller.ts:37–48`, `D/credential/session/credential-session.dto.ts:9–24`.

Tool hiện tính:

```text
since = max(acceptFromAt, 00:00 địa phương của hôm nay − 6 ngày)
until = min(now, acceptUntilAt nếu có)
```

`be_batch.py:23–39`.

**Điểm cần sửa về phạm vi nguồn:** code chỉ lấy allowlist keys trước bước thu. Sau đó ghi đè thời gian của **mọi source** trong config và gọi collector. Việc loại nguồn ngoài allowlist diễn ra sau khi có model. `be_uploader.py:179–199`, `be_batch.py:68–71`, `be_status.py:75–84`.

### Kết quả gửi và mã thoát

| Kết quả                          |                 `be-upload` | Tác động local                   |
| -------------------------------- | --------------------------: | -------------------------------- |
| HTTP thành công                  |                           0 | Ghi tổng kết usage               |
| Không còn cửa sổ                 |                           0 | Trả `uploaded:false`             |
| Không có ngày và snapshot        |                           0 | Vẫn có thể trả `uploaded:true`   |
| Có ngày REJECTED                 |                           0 | Đếm theo reason                  |
| 401 REVOKED/EXPIRED              |                           3 | Xóa credential và upload state   |
| 401 INVALID                      |                           2 | Giữ credential                   |
| 403 COLLECTION_STOPPED           |                           4 | Xóa upload state, giữ credential |
| 403 NOT_ACKNOWLEDGED             |                           5 | Dừng lượt                        |
| 403 TOOL_STATUS_NOT_ACKNOWLEDGED | 0 nếu phần usage thành công | Bỏ status                        |
| 413                              |            Chia đôi một lần | Lỗi tiếp trả 2                   |
| Network, 429, 5xx                |                           6 | Giữ credential                   |
| Contract/config khác             |                           2 | Tùy vị trí lỗi                   |

`be_uploader.py:27–40,129–153,170–217`.

**Hai giới hạn bổ sung:**

1. `_tally()` chỉ đếm outcome, không đối chiếu đầy đủ ngày đã gửi với ngày BE phản hồi. Fixture gửi ba ngày nhưng trả một kết quả vẫn được test chấp nhận. `be_uploader.py:144–153`, `T/test_be_uploader.py:65–67,124–135`.
2. Desktop bỏ giá trị summary do `upload()` trả về, rồi tự đặt `upload_exit=0`. UI chủ yếu nhận `reportExit`, `uploadExit`, trạng thái report. `desktop_worker.py:558–576`, `desktop.py:121–133`.

Do đó cần định nghĩa kết quả nghiệp vụ riêng cho upload trước khi dùng màu xanh hoặc exit code làm tiêu chí nghiệm thu.

## F06 — Mất mạng và gửi lại

Có hai cơ chế rất khác nhau.

### Đường BE hiện hành

1. `be_client.request` gọi HTTP một lần, timeout 20 giây.
2. Lỗi mạng thành `BeError(0, NETWORK)`.
3. Uploader trả exit 6.
4. Lượt kế tiếp tự tính cửa sổ mới, dựng lại toàn bộ dữ liệu còn đọc được.
5. BE upsert theo registration, tool và ngày.
6. Nội dung trùng được xử lý theo `UNCHANGED`, bản cũ không ghi đè bản mới hơn.

`be_client.py:13–15,52–73`, `be_uploader.py:38–39,163–217`, `U/ai-usage/ai-usage.repo.ts:65–95`.

### Đường prototype

`Store` giữ event chưa ACK, retry với backoff tối đa 300 giây, kiểm revision và duy trì revoked qua restart.

`store.py:27–36,126–150`, `transport.py:88–114`.

### Các ca chưa được giải quyết ở đường BE

| Ca                                        | Hậu quả hiện tại                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| Mất mạng 12 ngày                          | Có thể mất cơ hội gửi các ngày nằm ngoài cửa sổ 7 ngày                                |
| Usage thành công, status gặp 503          | Lượt kết thúc lỗi trước khi ghi summary cuối                                          |
| Chia 413, nửa đầu thành công, nửa sau lỗi | Không lưu checkpoint riêng cho nửa đầu                                                |
| BE từ chối một ngày                       | Chỉ giữ số lượng theo reason                                                          |
| Hai lượt dựng trong cùng giây             | Có thể cùng `generatedAt`, SQL cho phép cập nhật khi timestamp bằng nhau và hash khác |

`be_uploader.py:129–153,198–217`, `U/ai-usage/ai-usage.repo.ts:77–93`.

Đặc biệt, receipt BE hiện ở cấp **ngày**. BE có thể bỏ riêng một tool không hợp lệ với allowlist ngày đó và vẫn trả `ACCEPTED` cho ngày.

`U/ai-usage/ai-usage-day.policy.ts:55–85`, `U/ai-usage/ai-usage-batch.service.ts:108–118`.

Vì vậy một checkpoint theo ngày không thể tự chứng minh từng tool đã được lưu đầy đủ.

## F07 — Xoay token

1. Upload đọc phiên thành công.
2. Chỉ xoay trong lượt thực, không xoay khi dry-run.
3. So sánh `credential.expires_at` lưu local với đồng hồ hiện tại.
4. Nếu còn dưới 7 ngày, POST `/device-session/rotations` với `{}`.
5. Kiểm token và expiresAt có kiểu chuỗi.
6. Ghi credential mới trước khi dùng để POST tiếp.
7. Giữ nguyên install key.

`be_uploader.py:112–126,170–184`.

BE cấp credential 90 ngày. Secret cũ được phép dùng trong khoảng grace 24 giờ hoặc đến khi secret mới được sử dụng. Xoay bằng secret cũ không kéo dài grace ban đầu.

`D/credential/credential.policy.ts:5–8,60–68,86–97`, `D/credential/session/credential-session.service.ts:64–99`, `D/credential/credential-verifier.service.ts:40–46`.

**Ca biên cần đưa vào SPEC:**

- Hạn local không parse được thì Tool bỏ qua rotation.
- Quyết định xoay dựa vào hạn lưu local, dù session cũng trả `expiresAt`.
- Mất phản hồi 503 được test, nhưng chưa chứng minh trường hợp BE đã commit rotation rồi kết nối đứt.
- Chưa thấy khóa chung cho enroll, rotation và `be-forget` khi gọi raw CLI đồng thời.

`be_uploader.py:86–94,112–126`, `T/test_be_uploader.py:194–198`, `desktop_coordination.py:14–31`.

## F08 — Đổi tài khoản AI

Đây là luồng độc lập với đổi người giữ máy.

| Tình huống                                               | Hành vi                                                                      |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Codex đổi tài khoản trong lúc kiểm readiness             | `account/read` trước và sau khác nhau, từ chối kết quả                       | `desktop_codex_status.py:66–77`                 |
| Codex đổi tài khoản trong lúc thu snapshot account       | Bỏ snapshot                                                                  | `codex_account_snapshots.py:66–82`              |
| Codex đăng nhập account khác giữa hai lượt               | Lưu snapshot mới theo khóa account khác, giữ snapshot cũ còn hạn             | `codex_account_snapshots.py:85–88,206–219`      |
| Codex đổi account giữa phiên lịch sử                     | Creator vẫn là gợi ý từ metadata đầu phiên                                   | `reader.py:220–235`, `validation.py:405–411`    |
| Claude đổi email/org trong lúc lấy quota account         | Bỏ snapshot có định danh                                                     | `claude_accounts.py:70–105`                     |
| Claude đổi account trong đường probe status thông thường | `_claude()` đọc auth rồi quota, không thấy kiểm identity lần hai ở đường này | `provider_status.py:731–771`                    |
| agy đổi account giữa Pre/Post                            | Không gán chắc chắn cho invocation đó                                        | `agy_invocation.py:246–258`                     |
| agy đổi A → B → A giữa hai lần polling                   | Có thể không phát hiện                                                       | `agy_account_usage.py:241–263,344–364`          |
| Người dùng chọn đăng nhập từ Dashboard                   | Chạy lệnh login của hãng, reset xác nhận đang chờ và kiểm tra lại            | `desktop.py:268–298`, `desktop_jobs.py:102–132` |

**Giới hạn chung:** batch BE chỉ gồm số theo tool/ngày. Việc đổi account AI chưa chia lại usage theo từng identity. `be_batch.py:61–86`, `U/ai-usage/ai-usage.dto.ts:9–39`.

Ngoài ra, `account_context()` của Desktop băm command, identity executable và môi trường profile. Nó không phải khóa định danh tài khoản đang đăng nhập. `desktop_accounts.py:22–28`.

## F09 — Người dùng yêu cầu dừng

Có bốn hành động dễ bị nhầm với nhau.

| Hành động                  | Hiệu lực hiện tại                  |
| -------------------------- | ---------------------------------- |
| Bỏ qua lượt                | Hủy request đang chờ               |
| Tạm dừng tự cập nhật       | Chặn yêu cầu định kỳ của RunGate   |
| Thoát ứng dụng             | Dừng tray và các tác vụ thuộc tray |
| Yêu cầu dừng trên hệ thống | Tạo yêu cầu nghiệp vụ để IT xử lý  |

`desktop.py:229–246,413–474`, `desktop_requests.py:56–68`, `D/stop-request/stop-request.controller.ts:44,107`.

### Luồng nghiệp vụ BE

1. Người giữ gửi `POST /me/device-registrations/:id/stop-requests`.
2. BE xác nhận đúng người giữ và registration còn hiệu lực.
3. Nếu đã dừng hoặc có yêu cầu đang mở, xử lý theo trạng thái invalid tương ứng.
4. Yêu cầu hợp lệ có hạn hai ngày làm việc.
5. IT phụ trách hoàn tất bằng `POST /device-stop-requests/:id/completion`.
6. BE đặt `collection_stopped_at`, xóa `acknowledged_from`.
7. Credential được giữ.

`D/stop-request/stop-request.service.ts:42–58,71–110`, `D/stop-request/stop-request.policy.ts:7–38`, `D/stop-request/stop-request-completion.service.ts:41–94`, `D/registry/registry.repo.ts:341–345`.

Trong thời gian yêu cầu còn OPEN, collection có thể tiếp tục. Quá hạn, sweeper gửi thông báo. Không thấy sweeper tự chuyển thành COMPLETED. `D/stop-request/stop-request-sweep.service.ts:26–42`, `IT/devices/devices-stop-request.integration-spec.ts:54–82`.

Tool chưa có giao diện hoặc lệnh gửi yêu cầu nghiệp vụ này. `desktop_panel.py:219–245`, `desktop_cli.py:10–75`, `__main__.py:100–114`.

## F10 — BE trả dừng thu

### Dừng trước khi thu

`GET /device-session` trả `COLLECTION_STOPPED`:

- `be_uploader` xóa upload state.
- Giữ credential.
- Ném `UploadStop(4, collection_stopped)`.
- Không gọi collector của chính uploader.

`be_uploader.py:170–178`.

### Dừng giữa lượt

POST usage hoặc status trả `403 DEVICE.COLLECTION_STOPPED`:

- `failure_of()` xóa upload state.
- Dừng những bước gửi còn lại.
- Không có cơ chế hoàn tác dữ liệu local đã tạo trước đó.

`be_uploader.py:27–50,204–215`, `desktop_worker.py:532–544`.

### Bật lại

BE cho phép người giữ xác nhận mới sau khi dừng. `acknowledged_from` được thiết lập lại. Ngày nằm trước mốc mới bị từ chối.

`D/registry/registry.repo.ts:330–345`, `IT/devices/devices-stop-request.integration-spec.ts:258–302`.

**Khoảng trống Desktop:** fallback vẫn có thể thực hiện F04a. Chi tiết tại §4.

## F11 — IT thu hồi credential hoặc máy

1. IT thu hồi credential bằng `POST /device-credentials/:id/revocations`.
2. BE khóa registration và credential, ghi thu hồi cùng audit.
3. Request thiết bị tiếp theo được kiểm token.
4. BE trả 401 REVOKED, EXPIRED hoặc INVALID tùy nguyên nhân.
5. Tool chỉ tự xóa credential với REVOKED và EXPIRED.

`D/credential/credential.controller.ts:130`, `D/credential/credential-revocation.service.ts:49–84`, `D/credential/credential.policy.ts:113–125`, `be_uploader.py:27–40`.

Một trường hợp đáng chú ý là BE có thể trả REVOKED do người giữ bị khóa truy cập, dù việc bỏ khóa sau đó cho phép token cũ được BE chấp nhận trở lại. Tool đã xóa token khi nhận REVOKED, nên trên máy có thể phải ghi danh lại.

`D/credential/credential-verifier.service.ts:29–46`, `IT/devices/devices-credential-lifecycle.integration-spec.ts:152–177`, `be_uploader.py:30–32`.

Đây là hệ quả vận hành cần Owner xác nhận có chấp nhận hay không.

## F12 — Đổi người giữ máy

### BE

1. Kiểm người nhận, trạng thái máy, quyền IT và yêu cầu xử lý phần mềm.
2. Kết thúc registration cũ.
3. Đóng yêu cầu dừng còn mở theo lý do registration ended.
4. Thu hồi credential của registration cũ.
5. Tạo registration mới.
6. Người giữ mới đi qua quy trình bản ký, ghi danh và xác nhận.

`D/lifecycle/holder-change.service.ts:62–100,178–215`, `D/registry/registration-end.service.ts:40–77`, `D/registry/registry.repo.ts:352–357`.

### Tool

Hiện chưa thấy một luồng bàn giao hoàn chỉnh.

- Credential cũ bị xóa khi Tool nhận 401 tương ứng hoặc chạy `be-forget`.
- Enrollment mới ghi credential vào thư mục state.
- Báo cáo HTML, ledger account, hook, agent selection và trạng thái Desktop cũ có thể còn nguyên.
- `acceptFromAt` giới hạn event được đếm trong đường upload. Nó không ngăn mọi lần mở hoặc đọc file lịch sử chứa record cũ.
- Không có registration ID trong session để Tool tự nhận biết đầy đủ sự thay đổi người giữ.

`be_credential.py:75–88`, `be_uploader.py:53–83,184–199`, `reader.py:167–235`, `store.py:82–85`, `D/credential/session/credential-session.dto.ts:9–24`.

**Phân biệt cần giữ trong SPEC:** dữ liệu cũ xuất hiện trên Dashboard local là rủi ro đã có căn cứ. Việc payload BE hiện tại chắc chắn gửi event trước mốc xác nhận mới chưa được chứng minh, vì validator và Store có lọc timestamp.

## F13 — Gỡ cài đặt

### Desktop đóng gói

1. `AICollector.Uninstall.exe` tìm đúng installation, kể cả bản đang chạy ở thư mục khác.
2. UI hỏi xác nhận, mặc định giữ dữ liệu.
3. Tạo bản worker trong thư mục tạm và handoff có nonce.
4. Kiểm `BUILD.json`, manifest và đường dẫn.
5. Dừng đúng tray đang chạy, chiếm khóa setup/refresh.
6. Tắt startup của installation.
7. Gỡ task nếu action khớp installation.
8. Gỡ Claude telemetry và hook/statusLine agy.
9. Nếu người dùng chọn xóa dữ liệu, dọn `.runtime`.
10. Xóa file phát hành đã xác minh, giữ file bị thay đổi hoặc file ngoài manifest.

`desktop_uninstall_launcher.py:72–102,168–205`, `desktop_uninstall_ui.py:74–93`, `desktop_uninstall.py:51–105,108–209,280–363`.

**Nhánh lỗi**

- Không xác định đúng tray hoặc không dừng được thì dừng quy trình.
- Nếu startup, schedule, telemetry hoặc hook cleanup lỗi, có thể đã thực hiện một số bước trước đó nhưng dừng trước khi xóa bộ file cài.
- File bị sửa được giữ lại.
- Không có cơ chế rollback toàn bộ các thay đổi máy đã thực hiện.

`desktop_uninstall.py:309–359`.

### Những gì có thể còn lại

- CLI của nhà cung cấp.
- Credential BE bên ngoài `.runtime`.
- Dữ liệu ứng dụng khi không tick xóa.
- Credential vẫn hiệu lực trên BE nếu IT chưa thu hồi.
- Watcher hoặc tiến trình CLI được chạy độc lập cần được kiểm riêng.

`WINDOWS-APP-VI.md:145–154`, `desktop_uninstall.py:280–359`, `be_credential.py:75–88`, `__main__.py:171–179`.

Bản nguồn có các lệnh gỡ từng tích hợp nhưng chưa thấy trình gỡ toàn bộ tương đương EXE. `desktop_uninstall_launcher.py:195–200`, `__main__.py:119–132,154–157`.

---

# 3. Ma trận kiểm thử theo luồng

Quy ước:

- **Có test:** có mã test với kỳ vọng kiểm tra hành vi.
- **Fixture:** có dữ liệu hoặc thành phần thay thế, chưa chứng minh được tích hợp thật tương ứng.
- **Chưa thấy:** chưa tìm thấy test trực tiếp bảo vệ bước đó trong phạm vi đã rà.

Không có mục nào dưới đây được hiểu là test đã chạy xanh trong lượt này.

| Luồng             | Có test                                                                                                                                                                                | Chỉ fixture/mô phỏng                                                                                        | Chưa thấy test trực tiếp                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| F01 Cài nguồn     | Tạo lại venv, kiểm Python, launcher. `T/test_setup_script.py:58–108,143–164`                                                                                                           | CLI giả và môi trường tạm                                                                                   | Winget thật, cài hoàn chỉnh rồi enrollment và gửi BE                                       |
| F01 Cài Desktop   | Native installer, selection, cleanup failure. `T/test_desktop_setup.py:94–136,275–343`, `T/test_desktop_agent_selection.py:22–58`                                                      | Smoke EXE yêu cầu ZIP, profile synthetic. `T/test_desktop_frozen.py:1–35,339–402`                           | Ba installer hãng thật trên máy mới và rollback sau lỗi giữa chừng                         |
| F02 Ghi danh      | Ghi key trước, mã sai, lưu credential. `T/test_be_uploader.py:71–104`, `T/test_be_client.py:81–105`                                                                                    | FakeBe. BE có test riêng `IT/devices/devices-credential-enrollment.integration-spec.ts:31–120`              | Tool thật mất phản hồi sau khi BE commit, đổi server thất bại, enrollment đồng thời        |
| F03 Xác nhận      | Checkbox, grant, timeout, đổi agent, từ chối readiness. `T/test_desktop_requests.py:14–108`, `T/test_desktop_agent_selection.py:113–170`                                               | Session giả ACTIVE/AWAITING. `T/test_be_uploader.py:18–20,200–203`                                          | Notice thay đổi giữa xác nhận UI và thu thực, kết nối xuyên Tool–BE                        |
| F04 Thu           | Oracle tính tay Claude/Codex, lọc thời gian, parser và báo cáo. `T/test_accuracy.py:31–74`, `T/test_report.py:62–121`                                                                  | Fixture Command Code, một số version agy và dữ liệu synthetic. `report.py:228–245`                          | Đối chiếu toàn bộ nguồn theo account trên máy công ty, cấm đọc nguồn ngoài allowlist       |
| F05 Gửi           | Mapping, allowlist đầu ra, dry-run, snapshot, lỗi HTTP. `T/test_be_batch.py:23–86`, `T/test_be_status.py:29–105`, `T/test_be_uploader.py:124–176`                                      | `T/be_fake.py:15–49`; Desktop patch collector, HTTP và renderer tại `T/test_desktop_integration.py:151–189` | Phản hồi thiếu ngày/trùng ngày, UI báo partial failure, request thật tới NestJS            |
| F06 Retry         | 413, 429, 5xx, mất mạng. `T/test_be_uploader.py:157–178,236–255`                                                                                                                       | FakeBe lập trình sẵn kết quả `UNCHANGED`                                                                    | Offline 12–14 ngày, restart giữa hai lô, receipt từng ngày, crash sau ACK                  |
| F07 Rotation      | Gần hết hạn, còn hạn, lỗi 503, dùng token mới. `T/test_be_uploader.py:180–198`                                                                                                         | BE kiểm grace riêng. `IT/devices/devices-credential-enrollment.integration-spec.ts:165–205`                 | Mất phản hồi sau commit thật, hạn local sai, hai worker xoay đồng thời                     |
| F08 Đổi account   | Codex, Claude, agy, ABA và conflict. `T/test_codex_account_snapshots.py:49–81`, `T/test_claude_accounts.py:44–93`, `T/test_agy_invocation.py:44–97`, `T/test_agy_cli_account.py:31–69` | RPC và callback synthetic                                                                                   | Đổi account cùng phiên đang chạy rồi kiểm batch BE, account cá nhân/công ty                |
| F09 Yêu cầu dừng  | BE kiểm OPEN, hoàn tất, trùng, sai người, quá hạn. `IT/devices/devices-stop-request.integration-spec.ts:54–175,450–474`                                                                | Desktop test pause thủ công. `T/test_desktop_worker.py:135–146`                                             | Tool gửi yêu cầu dừng nghiệp vụ, phản ánh OPEN, phối hợp tray/hook/OTel                    |
| F10 BE dừng       | Uploader kiểm STOPPED, 403 giữa lượt. `T/test_be_uploader.py:205–221`                                                                                                                  | Desktop fallback mô phỏng 503 và empty window. `T/test_desktop_integration.py:142–146,171–178`              | Desktop gặp STOPPED thật không đọc nguồn, restart vẫn dừng, hook và OTel không ghi         |
| F11 IT thu hồi    | Uploader xóa file, INVALID giữ file. `T/test_be_uploader.py:223–234,282–302`                                                                                                           | BE kiểm revoked riêng. `IT/devices/devices-credential-lifecycle.integration-spec.ts:43–152`                 | Desktop sau revoke, dừng tác vụ độc lập, khóa truy cập tạm thời rồi mở lại                 |
| F12 Đổi người giữ | BE kết thúc registration, cấp lại máy. `IT/devices/devices-lifecycle.integration-spec.ts:66–140`, `IT/devices/devices-credential-lifecycle.integration-spec.ts:76–135`                 | Prototype kiểm binding riêng. `T/test_storage.py:152–168`, `T/test_transport.py:129–138`                    | Cùng Windows profile A → B, cùng ngày, tái sử dụng `.runtime`, checkpoint cũ, dashboard cũ |
| F13 Gỡ            | Bảo vệ file, xác nhận xóa, dừng tray, đúng task. `T/test_desktop_uninstall.py:39–64,96–164`, `T/test_desktop_uninstall_ui.py:140–152`                                                  | Smoke gỡ EXE có điều kiện. `T/test_desktop_uninstall_frozen.py:17–19,85–191`                                | Xử lý credential ngoài `.runtime`, revoke BE, watcher đang chạy, cài lại với state cũ      |

## Ba test hiện tại đặc biệt cần chú ý khi viết SPEC

### 3.1. Test đang bảo vệ hành vi tự logout

`T/test_desktop_accounts.py:58–71` yêu cầu thiếu một hoặc hai cửa sổ quota thì phải gọi logout đúng một lần.

`T/test_desktop_frozen.py:571–589` còn kiểm tra ứng dụng đóng gói mở lên tự logout CLI giả.

Nếu Owner chọn bỏ logout tự động, cần thay kỳ vọng nghiệp vụ tương ứng qua SPEC. Chỉ sửa implementation sẽ làm các test này thất bại.

### 3.2. Test đang bảo vệ việc tạo báo cáo khi BE lỗi

`T/test_desktop_integration.py:142–146,171–201` yêu cầu có một lần collect và một HTML sau lỗi trước thu hoặc cửa sổ rỗng.

`T/test_desktop_worker.py:330–344` yêu cầu dọn báo cáo cũ ngay cả khi upload trả retry_later.

Cần phân loại rõ lỗi mạng, dừng nghiệp vụ và thu hồi trước khi thay đổi nhóm test này.

### 3.3. Test upload đang chấp nhận phản hồi thiếu

`T/test_be_uploader.py:65–67,124–135` gửi ba ngày nhưng kiểm tổng `ACCEPTED=1`.

`T/test_desktop_integration.py:171–178,197–209` còn dùng `results=[]` cho đường giả lập POST thành công.

Đây là khoảng trống cần xử lý trước khi triển khai checkpoint.

---

# 4. Những đường vẫn đọc hoặc lưu dữ liệu sau khi dừng

## 4.1. Đường A — Desktop fallback sau khi BE từ chối

**Mức P0, xác nhận trực tiếp bằng cấu trúc mã nguồn.**

```text
desktop_cli.main("desktop-upload")
 → desktop_requests.request_main
 → ControlBroker.enqueue
 → TrayApplication._approve
 → authorized_worker_main
 → desktop_worker.upload_main
 → be_uploader.upload
 → read_session
 → COLLECTION_STOPPED / AWAITING / 401 / lỗi mạng
 → UploadStop
 → upload_main bắt exception
 → observed vẫn False
 → _refresh_once(cleanup=False)
 → __main__.main("local-report")
 → maintain_usage
 → collect_report_data
 → provider_status.collect
 → validation.validate
 → reader._scan_file
 → snapshot tài khoản / ledger
 → write_report
```

`desktop_cli.py:57–62`, `desktop_requests.py:286–358`, `desktop.py:109–119`, `desktop_worker.py:532–568`, `be_uploader.py:170–178`, `__main__.py:189–250`.

Điều kiện cốt lõi:

```python
if not observed:
    report_exit, report, cleanup_errors = _refresh_once(...)
```

`desktop_worker.py:564–568`.

Nhánh này kiểm việc đã thu hay chưa, không phân biệt nguyên nhân khiến uploader dừng.

Điều đáng lưu ý là fallback dùng config báo cáo thông thường. Nó có thể đọc cửa sổ local 30 ngày, rộng hơn cửa sổ BE 7 ngày. `setup.py:21–23,50–61`, `T/test_desktop_integration.py:199–204`.

## 4.2. Đường B — Probe trước khi BE được hỏi

```text
TrayApplication.__init__ / yêu cầu mới
 → _request
 → _drain_requests
 → _start_setup
 → SetupTask.start
 → desktop-setup
 → ensure_clis
 → check_accounts
    ├─ check_codex → app-server → account/read + rateLimits
    ├─ check_claude → claude auth status
    └─ check_agy → agy /usage
```

`desktop.py:54–80,95–98`, `desktop_jobs.py:27–38`, `desktop_setup.py:554–571`, `desktop_accounts.py:174–202`.

Sau khi người dùng bấm OK còn một lần kiểm tra nữa.

```text
authorized_worker_main
 → guarded_accounts_check
 → check_accounts
 → upload_main
 → be_uploader.upload
 → GET /device-session
```

`desktop_requests.py:345–358`, `desktop_accounts.py:245–264`, `desktop_worker.py:545–558`.

Do đó chỉ xóa fallback ở dòng 566 chưa giải quyết hết việc đọc dữ liệu khi máy bị dừng.

## 4.3. Đường C — Refresh cục bộ độc lập

```text
Tray startup / hết chu kỳ / yêu cầu thủ công
 → RunGate
 → người dùng OK
 → refresh_main
 → _refresh_once
 → local-report
```

`desktop.py:57,367–386,417–425`, `desktop_requests.py:63–68,357–358`, `desktop_worker.py:498–510`.

`refresh_main` không gọi `read_session`.

Ngoài ra, khi mở tray, `_request()` được gọi trực tiếp. Pause được dùng trong `RunGate.due()`, nên không đủ để chặn mọi yêu cầu thủ công hoặc yêu cầu đầu phiên. `desktop.py:31–32,57,63–80`, `desktop_requests.py:27–43,67–68`.

## 4.4. Đường D — Scheduler bản nguồn

```text
Task Scheduler
 → scheduled_upload.ps1
 → run.cmd -NoOpen
 → run_local_report.ps1
 → setup nếu chưa có config
 → local-report
 → ghi HTML
 → run.cmd tool be-upload
 → GET /device-session
```

`S/scheduled_upload.ps1:39–44`, `run.cmd:13–22`, `S/run_local_report.ps1:110–128,158–170`.

Đường này có thể tạo báo cáo khi chưa ghi danh, credential bị xóa hoặc máy bị dừng từ trước.

## 4.5. Đường E — Hook Antigravity

```text
Antigravity CLI hoặc hub IDE
 → PreInvocation / PostInvocation / Stop
 → S/agy_invocation_hook.py
 → source_of
 → InvocationLedger
 → invocation_account
 → tìm hub hoặc statusLine
 → handle
 → _reconcile
 → đọc transcript
 → INSERT/UPDATE SQLite
 → append hook.log
```

`S/agy_invocation_hook.py:30–73`, `agy_invocation.py:76–133,211–258,260–327`.

Hook không nhận `--state` của BE và không kiểm `device-session`.

**Đặc biệt:** `Stop` trong hook là sự kiện vòng đời của client AI. Nó có thể kích hoạt `_reconcile()` để tiếp tục đọc transcript. `agy_invocation.py:224–226`.

## 4.6. Đường F — Antigravity statusLine

```text
agy CLI
 → statusLine command
 → S/agy_cli_statusline.py
 → đọc JSON stdin
 → statusline_caller
 → CliStatusStore.record
 → ghi email/trạng thái CLI
 → record_statusline
 → gọi statusLine cũ nếu có
```

`S/agy_cli_statusline.py:31–53`, `agy_cli_account.py:75–106,131–139`.

Cửa sổ 5 giây chỉ giới hạn khả năng sử dụng mẫu để gán account. Dòng SQLite có thể tồn tại lâu hơn và được dọn theo mốc 24 giờ trong lần ghi tiếp theo. `agy_cli_account.py:21,85–104`.

## 4.7. Đường G — Antigravity watcher

```text
antigravity-account-watch
 → watcher_lock
 → _watch
 → current_accounts
 → transcript_events
 → current_accounts
 → ledger.record
 → sleep
 → lặp lại
```

`__main__.py:171–179`, `agy_account_usage.py:334–365`.

Watcher có khóa riêng, không thấy kiểm trạng thái Desktop hoặc BE trong vòng lặp.

## 4.8. Đường H — Claude OTel

```text
Claude Code
 → POST localhost /v1/logs
 → Handler.authorized
 → kiểm token telemetry và cấu hình cục bộ
 → do_POST
 → UsageLedger.ingest
 → _parse_request
 → _store_request
 → SQLite
```

`claude_otel.py:63–75,87–116`, `claude_usage.py:163–199,238–275,285–311`.

Receiver do tray được gọi `start()` định kỳ khoảng 10 giây khi Claude được chọn. Có thể chạy thêm đường `claude-telemetry serve` riêng. `desktop.py:367–371`, `claude_otel.py:197–224,252–269`.

Việc BE dừng thu không tự thay đổi marker telemetry hoặc settings của Claude.

## 4.9. Đường I — Snapshot bổ sung và Enterprise

Sau khi `local-report` bắt đầu:

- agy đọc lại hai ledger và có thể truy vấn hub.
- Codex gọi `account/usage/read`, lưu snapshot account.
- Claude đọc ledger và có thể chạy thêm `/usage`.
- Nếu có cấu hình Enterprise, có thể gọi API Anthropic với actor IDs.

`__main__.py:198–238`, `agy_account_usage.py:369–385`, `codex_account_snapshots.py:157–170,206–219`, `claude_enterprise.py:19–46`.

Đây là các bước nằm ngoài việc dựng usage batch. Một vòng `collect_report_data` không đồng nghĩa chỉ có một lần gọi hãng.

## 4.10. Đường J — CLI nguồn và prototype

Các lệnh `local-report`, `provider-status`, `validate`, `canary`, `agy-census` có entry point riêng. Prototype `run/once` kiểm chính sách và SQLite binding riêng.

`__main__.py:137–141,180–196,261–305`, `reader.py:118–132`, `store.py:54–63`.

Prototype có revoked latch thực sự khi receiver trả 401/403. Tuy nhiên nó không dùng chung trạng thái với credential SaaS-Sentry. `transport.py:104–114`, `config.py:19–27`.

## 4.11. Đường K — Cửa sổ đã dừng giữa lúc scan

Nếu Tool đã nhận ACTIVE và bắt đầu đọc file, code validation dùng `_CountingStore` cùng config có `check_policy()` rỗng. Vòng đọc record không thực hiện một GET session mới.

`validation.py:371–394`, `reader.py:197–201,248–251`.

BE còn cổng kiểm tra độc lập tại thời điểm nhận POST. `D/credential/session/credential-session.service.ts:106–122`, `U/intake-gate/intake-gate.policy.ts:11–19`.

**Hệ quả thiết kế:** với hợp đồng polling hiện tại, cần Owner xác định độ trễ dừng chấp nhận được. Không thể cam kết lập tức biết BE vừa chuyển trạng thái trong khi Tool mất kết nối hoặc đang scan dài.

---

# 5. Tác dụng phụ lên máy người dùng

| Thao tác                           | Điều kiện kích hoạt                                                              | Có hỏi riêng?                                               | Hoàn lại được?                              | Bằng chứng                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Cài Python bằng winget             | Thiếu Python phù hợp                                                             | Setup thông báo, dùng cờ chấp nhận thỏa thuận               | Không có bước tự gỡ Python                  | `setup.ps1:112–133`                                                                            |
| Xóa và dựng lại venv               | Môi trường không hợp lệ                                                          | Không thấy xác nhận riêng                                   | Không khôi phục venv cũ                     | `setup.ps1:149–163`                                                                            |
| Cài CLI hãng                       | Agent được chọn, CLI thiếu hoặc invalid                                          | Người dùng chọn agent/cài, không có xác nhận từng installer | Uninstaller giữ CLI                         | `desktop_setup.py:351–389,502–512`, `WINDOWS-APP-VI.md:154`                                    |
| Khởi động cùng Windows             | Lần đầu mở tray nếu không `--no-startup`                                         | Tự bật                                                      | Có toggle và gỡ đúng lệnh                   | `desktop.py:321–342`, `desktop_windows.py:37–47`                                               |
| Tạo/thay lịch gửi                  | Setup nguồn mặc định hoặc chạy script cài lịch                                   | Không hỏi ở `Register-ScheduledTask -Force`                 | Gỡ nếu task khớp installation               | `setup.ps1:298–300`, `S/install_schedule.ps1:19–20`, `desktop_uninstall.py:168–189`            |
| Đăng nhập tài khoản                | Người dùng nhấn Login                                                            | Có hành động trực tiếp                                      | Theo cơ chế hãng                            | `desktop.py:268–298`, `desktop_jobs.py:102–132`                                                |
| **Tự `codex logout`**              | Có kết quả quota hợp lệ nhưng thiếu một hoặc cả hai cửa sổ yêu cầu               | **Không**                                                   | Người dùng phải đăng nhập lại               | `desktop_accounts.py:95–115`                                                                   |
| Đọc quota Codex/Claude/agy         | Setup, recheck, trước thu hoặc report                                            | Không hỏi riêng mỗi lệnh                                    | Không hoàn tác cuộc gọi hãng                | `provider_status.py:114–116,353–354,517–518,628–656`                                           |
| Ghi blocklist version              | Probe phiên bản chưa xác minh gặp lỗi theo policy                                | Không                                                       | Không thấy UI xóa blocklist                 | `provider_status.py:219–274,765–770,890–898`                                                   |
| Cài/sửa hook agy                   | Setup nguồn mặc định, tray tự repair, refresh đóng gói, hoặc người dùng chọn sửa | Có đường tự động                                            | Có backup và uninstall có điều kiện         | `desktop.py:390–411`, `desktop_worker.py:393–413`, `S/install_agy_invocation_hooks.py:223–265` |
| Thay statusLine agy                | Cài hook                                                                         | Không hỏi riêng                                             | Khôi phục nếu xác định đúng sở hữu          | `S/install_agy_invocation_hooks.py:147–167,183–217`                                            |
| Gọi statusLine cũ                  | Callback có `--previous`                                                         | Không                                                       | Chương trình cũ tự quyết định tác dụng phụ  | `S/agy_cli_statusline.py:50–53`, `agy_cli_account.py:131–139`                                  |
| Cấu hình Claude OTel               | Desktop xác minh được Claude, hoặc CLI install tường minh                        | Desktop có đường tự động                                    | Gỡ và khôi phục giá trị còn thuộc collector | `desktop_setup.py:513–526`, `claude_otel_setup.py:340–446`                                     |
| Mở HTTP localhost                  | Có cấu hình telemetry hợp lệ                                                     | Không hỏi riêng khi tray chạy                               | Có khi đóng receiver hoặc gỡ telemetry      | `claude_otel.py:139–146,197–269`                                                               |
| Gọi Claude Enterprise              | Có biến cấu hình actor/key và phạm vi cho phép                                   | Không thấy xác nhận riêng khi dựng report                   | Không hoàn tác truy vấn đã gửi              | `__main__.py:205–215`, `claude_enterprise.py:19–46`                                            |
| Sao chép DB client vào thư mục tạm | Kiểm generation agy hoặc đọc OpenCode                                            | Không                                                       | Có cleanup, có nhánh cleanup lỗi            | `validation.py:633–662`, `opencode.py:97–159`                                                  |
| Dọn dữ liệu lịch sử                | Ghi ledger, tạo báo cáo, cleanup thành công                                      | Không hỏi từng lần                                          | Không có hoàn tác tự động                   | `usage_retention.py:37–63,73–110`, `desktop_cleanup.py:223–259`                                |

## 5.1. Phân tích sâu `codex logout`

Đường thực thi production dùng:

```text
account/read
 → account/rateLimits/read
 → account/read
 → xác minh cùng identity
 → đọc hai cửa sổ 300 và 10080 phút
 → kiểm len(windows) == 2
```

`desktop_codex_status.py:28–46,49–78`.

| Trường hợp                                                      | Logout?                              |
| --------------------------------------------------------------- | ------------------------------------ |
| Đủ hai cửa sổ, kể cả quota còn 0%                               | Không                                |
| Thiếu riêng cửa sổ tuần                                         | Có thể có                            |
| Thiếu riêng cửa sổ 5 giờ                                        | Có thể có                            |
| Kết quả có cấu trúc hợp lệ nhưng không có cửa sổ nhận diện được | Có thể có                            |
| RPC lỗi, quota malformed, identity đổi trong probe              | Không, chặn readiness                |
| Đã thử logout trước đó cùng context                             | Không tự lặp lại                     |
| Login mới hoặc kiểm tra thành công                              | Reset cờ, lần sau có thể logout tiếp |

`desktop_accounts.py:65–121`, `T/test_desktop_accounts.py:46–81,107–127`, `T/test_desktop_codex_status.py:67–115`.

**Phát hiện đáng chú ý:** `desktop-setup --check-only` vô hiệu hóa cài đặt khi gọi `ensure_clis`, nhưng sau đó vẫn gọi `check_accounts`. Đường này có thể đi đến `check_codex()` và logout nếu đủ điều kiện.

`desktop_setup.py:540–567`, `desktop_accounts.py:174–185,95–115`.

Không nên mô tả toàn bộ `--check-only` là chế độ không thay đổi trạng thái tài khoản.

## 5.2. Hook agy có thể thay đổi cấu trúc cấu hình của người dùng

Installer tác động lên hai tệp được khai báo trong source:

- `~/.gemini/config/hooks.json`
- `~/.gemini/antigravity-cli/settings.json`

`S/install_agy_invocation_hooks.py:137–168`.

`normalize_hook_roots()` còn chuyển cấu hình legacy hoặc cấu trúc không hợp lệ thành định nghĩa lưu trữ disabled. Khi uninstall, code xóa định nghĩa thuộc collector và khôi phục statusLine theo ownership. Không thấy khôi phục toàn bộ cấu trúc legacy về nguyên trạng ban đầu.

`agy_invocation.py:372–406`, `S/install_agy_invocation_hooks.py:183–217`, `T/test_agy_hook_health.py:102–145`.

Installer có sao lưu và cố rollback khi ghi lỗi. Rollback cũng có nhánh thất bại riêng. `S/install_agy_invocation_hooks.py:231–265`.

## 5.3. Claude OTel tự cấu hình

Setup Desktop ghi các biến telemetry vào settings của Claude, gồm endpoint localhost, header xác thực, bật trường account/session và tắt các trường ghi nội dung theo cấu hình được định nghĩa.

`claude_otel_setup.py:30–47,175–200,388–407`.

Khi gỡ:

- Ghi marker disabled.
- Khôi phục giá trị cũ nếu giá trị hiện tại vẫn khớp với collector.
- Giữ thay đổi của người dùng.
- Xóa marker cấu hình.

`claude_otel_setup.py:411–446`.

Bỏ chọn Claude trên Dashboard chỉ gọi `telemetry.close()`. Chưa thấy gọi `uninstall()` tại thao tác đó. `desktop.py:250–266`.

Tương tự, bỏ chọn agy không tự gỡ hook đã cài. `desktop.py:250–266,390–391`.

---

# 6. Kiểm lại 15 khẳng định quan trọng nhất của lượt 1

| #   | Khẳng định lượt 1                                                                       | Kết luận                                                       | Đối chiếu                                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Có hai pipeline event và BE riêng. `R1:317–330`                                         | **Đúng**                                                       | Prototype dùng Store/outbox, BE dựng report rồi mapping. `store.py:27–36`, `be_uploader.py:163–199`                                                                                                          |
| 2   | Usage BE chỉ có ba tool, agy chỉ nhận CLI. `R1:80–107`                                  | **Đúng**                                                       | `be_batch.py:10–20,68–71`                                                                                                                                                                                    |
| 3   | Codex/Claude không lọc riêng extension trong batch. `R1:101–107`                        | **Đúng**                                                       | Có metadata client nhưng mapping theo provider. `adapters.py:241–244,337–343`, `be_batch.py:68–85`                                                                                                           |
| 4   | Có thể dùng creator Codex làm gợi ý, chưa đủ quy về account từng response. `R1:131–146` | **Đúng**                                                       | `reader.py:220–235`, `validation.py:405–411`, `codex_account_snapshots.py:79–82`                                                                                                                             |
| 5   | Codex snapshot kiểm identity trước/sau và thay snapshot cùng account. `R1:148–180`      | **Đúng**                                                       | `codex_account_snapshots.py:66–88,206–219`                                                                                                                                                                   |
| 6   | Tool kiểm lại danh tính Claude trước và sau `/usage`. `R1:208–214`                      | **Sai nếu áp dụng cho mọi đường**                              | Có ở `claude_accounts.py:70–92`. Đường `provider_status._claude` dùng cho status BE không có lần đọc identity thứ hai. `provider_status.py:743–771`                                                          |
| 7   | Claude OTel có receiver xác thực và chống replay. `R1:216–237`                          | **Đúng**                                                       | `claude_otel.py:63–75,87–116`, `claude_usage.py:285–311`, `T/test_claude_usage.py:95–110`                                                                                                                    |
| 8   | agy có polling, invocation và statusLine. `R1:277–290`                                  | **Đúng**                                                       | `agy_account_usage.py:339–364`, `agy_invocation.py:76–110,246–258`, `agy_cli_account.py:75–106`                                                                                                              |
| 9   | Tool có enrollment, xác nhận và dừng ở hai phía. `R1:34,379–387`                        | **Chưa đủ bằng chứng nếu hiểu là Tool tự thực hiện nghiệp vụ** | Tool enroll và phản ứng session. API xác nhận, tạo stop request nằm ở BE. `__main__.py:100–114`, `D/acknowledgement/acknowledgement.controller.ts:22–26`, `D/stop-request/stop-request.controller.ts:44–107` |
| 10  | Uploader chặn trước thu khi phiên không ACTIVE. `R1:412–423,683`                        | **Đúng trong phạm vi `be_uploader.upload`**                    | `be_uploader.py:170–178`. Desktop đã có probe trước đó. `desktop_worker.py:545–558`                                                                                                                          |
| 11  | Rotation dưới 7 ngày, credential 90 ngày, grace 24 giờ. `R1:425–438`                    | **Đúng**                                                       | `be_uploader.py:112–126`, `D/credential/credential.policy.ts:5–8,60–68`                                                                                                                                      |
| 12  | Cửa sổ hiện chỉ 7 ngày và thiếu checkpoint 14 ngày. `R1:621–625`                        | **Đúng**                                                       | `be_batch.py:10–30`, `be_uploader.py:198–217`. SPEC cũ lại ghi 14 ngày tại `be-integration/spec.md:88–90`                                                                                                    |
| 13  | Fixture ngày đầu có thể bị BE thật từ chối vì COVERED không đủ ngày. `R1:496–500`       | **Đúng với điều kiện ngày/tool hợp lệ ở các cổng trước**       | `T/test_be_uploader.py:18–30`, `U/ai-usage/ai-usage-day.policy.ts:63–84`                                                                                                                                     |
| 14  | HTTP thành công có thể chứa ngày REJECTED và Desktop vẫn báo thành công. `R1:633–639`   | **Đúng**                                                       | `be_uploader.py:144–153,204–217`, `desktop_worker.py:558–559`, `desktop.py:121–133`                                                                                                                          |
| 15  | Desktop còn refresh khi BE từ chối và đã có test chủ động. `R1:675–685`                 | **Đúng về code, chưa đủ bằng chứng test riêng cho STOPPED**    | Fallback tồn tại tại `desktop_worker.py:560–568`. Test được dẫn dùng 503 tại `T/test_desktop_integration.py:171–178`, không trực tiếp giả lập 401 hoặc COLLECTION_STOPPED                                    |

### Đánh giá tổng thể báo cáo lượt 1

Các kết luận về hai pipeline, payload, cửa sổ 7 ngày và những khoảng trống vòng đời vẫn có thể sử dụng làm nền.

Ba điểm cần bổ sung vào đầu vào SPEC:

1. Phân biệt kiểm account trong báo cáo account với probe tạo status BE.
2. Phân biệt việc BE từ chối nhận dữ liệu với khả năng Tool tiếp tục đọc và ghi local.
3. Phân biệt test sử dụng fixture lỗi mạng với test bảo vệ dừng nghiệp vụ.

---

# 7. Thiết kế đề xuất phần Tool cho Đợt 5A

**Trạng thái toàn bộ phần này là đề xuất để Owner xem xét. Chưa có quyết định nghiệp vụ mới.**

## 7.1. Mục tiêu phạm vi

Đề xuất giữ các hợp đồng hiện có:

| API                              | Mục đích                           |
| -------------------------------- | ---------------------------------- |
| `POST /device-enrollments`       | Ghi danh                           |
| `GET /device-session`            | Trạng thái và phạm vi nhận dữ liệu |
| `POST /device-session/rotations` | Xoay credential                    |
| `POST /ai-usage-batches`         | Usage theo máy, tool và ngày       |
| `POST /ai-tool-status-snapshots` | Trạng thái và quota khi được phép  |

`D/credential/enrollment/device-enrollment.controller.ts:21–25`, `D/credential/session/device-session.controller.ts:24–54`, `U/ai-usage/ai-usage.controller.ts:49–81`, `U/tool-status/tool-status.controller.ts:48–98`.

Đề xuất chưa mở kênh account trong D5A. Không thêm email, workspace, creator ID hoặc session ID vào payload. Các DTO hiện tại không chứa các trường đó. `U/ai-usage/ai-usage.dto.ts:9–39`, `U/tool-status/tool-status.dto.ts:20–37`.

## 7.2. Cấu trúc nên hướng tới

```text
Desktop / Scheduled upload / Source BE CLI
                   │
          Kiểm trạng thái thu chung
                   │
          Đọc credential + session
                   │
            Quyết định được phép
                   │
         Giới hạn nguồn trước khi đọc
                   │
       Thu dữ liệu đúng cửa sổ thời gian
                   │
        Dựng model tổng hợp một lần
                   │
        ┌──────────┴──────────┐
        │                     │
  Báo cáo theo phạm vi   Payload hợp đồng cũ
                              │
                    Gửi và kiểm receipt
                              │
                    Checkpoint + kết quả
```

Module hiện có có thể tái sử dụng phần lớn. Đề xuất chỉ thêm hai module nhỏ nếu cần chia trách nhiệm:

- `collection_policy.py` — quyết định có được bắt đầu/tiếp tục thu hay không.
- `be_delivery_state.py` — lưu tiến độ gửi theo phạm vi ghi danh.

Các phần còn lại ưu tiên chỉnh ngay trong `be_uploader`, `desktop_worker`, `report`, `be_batch` và entry point liên quan.

Căn cứ là hiện tại chỉ `be_uploader.py:163–199` sở hữu session gate, còn `desktop_worker.py:498–568` có đường thu độc lập và fallback.

## 7.3. Trạng thái điều khiển đề xuất

| Trạng thái nội bộ đề xuất  | Điều kiện                 | Hành vi đề xuất cho chế độ doanh nghiệp    |
| -------------------------- | ------------------------- | ------------------------------------------ |
| `NOT_ENROLLED`             | Thiếu credential          | Chỉ cho phép chuẩn bị và ghi danh          |
| `AWAITING_ACKNOWLEDGEMENT` | BE yêu cầu xác nhận       | Không đọc lịch sử hoặc quota               |
| `ACTIVE`                   | Phiên hợp lệ              | Chỉ đọc nguồn được phép                    |
| `OFFLINE_UNVERIFIED`       | Không xác minh được phiên | Áp chính sách offline Owner chọn           |
| `STOPPED`                  | BE thông báo dừng         | Dừng thu/gửi, giữ credential theo hợp đồng |
| `REVOKED`                  | BE trả revoked/expired    | Khóa thu và yêu cầu ghi danh lại           |
| `INVALID`                  | Credential không hợp lệ   | Dừng và hướng dẫn IT                       |
| `LOCAL_PAUSED`             | Người dùng tạm dừng       | Phạm vi dừng do Owner quyết định           |
| `CLEANUP_BLOCKED`          | Không dọn được tiến trình | Giữ cơ chế bảo vệ hiện có                  |

`be_uploader.py:27–40,170–178`, `desktop_coordination.py:75–125`, `D/credential/session/credential-session.policy.ts:25–35`.

Không dùng `CleanupBoot` thay cho trạng thái dừng nghiệp vụ. Cơ chế này cho phép phục hồi sau reboot, trong khi quyền thu phụ thuộc vào phiên BE.

## 7.4. Danh sách công việc, thứ tự và phụ thuộc

| ID  | Ưu tiên       | Việc                                                                            | Tệp chính                                                                                                 | Phụ thuộc và căn cứ                                                   |
| --- | ------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| A01 | P0            | Chuẩn hóa fixture hợp đồng và kết quả trả về                                    | `T/be_fake.py`, `T/test_be_uploader.py`, `T/test_be_batch.py`, `T/test_be_status.py`                      | Làm đầu tiên. Fixture thiếu receipt tại `T/test_be_uploader.py:65–67` |
| A02 | P0            | Bảo vệ credential, định danh lần ghi danh local, điều phối enroll/rotate/forget | `be_credential.py`, `be_uploader.py`, `desktop_coordination.py`                                           | A01. `be_credential.py:18–68`                                         |
| A03 | P0            | Tạo cổng kiểm tra quyền thu dùng chung và trạng thái dừng bền vững              | `collection_policy.py` mới nếu cần, `be_uploader.py`, `desktop_worker.py`, `desktop_requests.py`          | A02, Owner Q1/Q2. `desktop_worker.py:545–568`                         |
| A04 | P0            | Chặn các đường ghi độc lập khi nằm trong phạm vi doanh nghiệp                   | `desktop.py`, `desktop_setup.py`, `claude_otel.py`, `agy_account_usage.py`, hai script callback           | A03, Owner Q3. `desktop.py:367–411`                                   |
| A05 | P0            | Loại tự logout và kiểm soát tác dụng phụ cài đặt                                | `desktop_accounts.py`, `desktop_setup.py`, `desktop_panel.py`, `desktop.py`, `setup.ps1`                  | Owner Q4. Có thể làm cùng A02. `desktop_accounts.py:95–115`           |
| A06 | P0            | Lọc nguồn trước đọc, kiểm phạm vi status, tách phần account bổ sung             | `report.py`, `setup.py`, `desktop_worker.py`, `__main__.py`, `provider_status.py`, `be_uploader.py`       | A03–A04, Owner Q5/Q6. `be_uploader.py:191–199`                        |
| A07 | P0            | Kiểm coverage và tổng hợp đúng hợp đồng                                         | `be_batch.py`, `report.py`, `validation.py`, `T/test_be_batch.py`                                         | A01, A06, Owner Q7. `be_batch.py:42–85`                               |
| A08 | P1            | Kiểm receipt, phân biệt thành công, một phần, bỏ qua, thất bại                  | `be_uploader.py`, `desktop_worker.py`, `desktop.py`, `desktop_requests.py`                                | A01, A07. `desktop_worker.py:558–576`                                 |
| A09 | P1            | Gửi bù có giới hạn, checkpoint và phục hồi sau lỗi                              | `be_batch.py`, `be_uploader.py`, `be_delivery_state.py`, `be_credential.py`                               | A02, A03, A07–A08, Owner Q8. `be_batch.py:23–39`                      |
| A10 | P1            | Thống nhất lịch và xác nhận Desktop/Source                                      | `S/scheduled_upload.ps1`, `S/install_schedule.ps1`, `desktop_requests.py`, `desktop.py`, `desktop_cli.py` | A03–A09, Owner Q9. `S/scheduled_upload.ps1:15–44`                     |
| A11 | P0            | Bàn giao máy, thu hồi, gỡ và ngăn tái sử dụng dữ liệu cũ                        | `be_credential.py`, `desktop_cleanup.py`, `desktop_uninstall.py`, `desktop_uninstall_ui.py`, `desktop.py` | A02–A04, Owner Q10. `desktop_uninstall.py:280–359`                    |
| A12 | P1            | Dashboard và hướng dẫn đúng dữ liệu đã đọc/gửi                                  | `report_html.py`, `desktop_panel.py`, `WINDOWS-APP-VI.md`, `USER_GUIDE_VI.md`, `be-integration/spec.md`   | A05–A11. `report_html.py:1920–1921`                                   |
| A13 | P0 nghiệm thu | Kiểm chứng đầu–cuối trên bộ dữ liệu được duyệt                                  | `tests/` và tài liệu kiểm chứng, phối hợp BE                                                              | Tất cả việc thuộc phạm vi pilot. `R1:1481–1497`                       |

### Thứ tự triển khai đề xuất

```text
Chốt các câu hỏi ảnh hưởng quyền đọc và dữ liệu
                  │
                 A01
                  │
            A02 ──┴── A05
             │
            A03
             │
        ┌────┴────┐
       A04       A11
        │
       A06
        │
       A07
        │
       A08
        │
       A09
        │
       A10
        │
       A12
        │
       A13
```

A11 phải hoàn tất trước nghiệm thu bàn giao. Nếu pilot được giới hạn ở upload thủ công có người thao tác, Owner có thể tách phần gửi tự động của A10 sang sau.

## 7.5. Ví dụ nghiệp vụ VD-n

Các VD dưới đây dùng **phương án khuyến nghị tạm thời**. Những VD phụ thuộc chính sách chưa duyệt cần cập nhật sau khi Owner chốt §7.8.

| ID    | Việc | Cho                                                                  | Khi                                                        | Thì                                                                                    | Mức test            |
| ----- | ---- | -------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------- |
| VD-01 | A01  | Phiên Bangkok mở lúc 07:00 ngày D                                    | Dựng batch cho ngày D                                      | Ngày D không được gửi COVERED                                                          | Contract            |
| VD-02 | A01  | Gửi ba ngày hợp lệ                                                   | BE trả kết quả một ngày                                    | Client phát hiện phản hồi thiếu, không xác nhận đủ ba ngày                             | Unit + contract     |
| VD-03 | A02  | Máy đã ghi danh, token còn hiệu lực                                  | Người dùng nhập sai mã cùng BE                             | Credential còn dùng được và không lộ trong log                                         | Unit                |
| VD-04 | A02  | BE đã phát credential, phản hồi bị mất                               | Tool khởi động lại và gửi lại cùng key                     | Phục hồi theo hợp đồng idempotency, không cấp thừa credential đang dùng                | Integration         |
| VD-05 | A02  | Credential còn đúng 7 ngày                                           | Bắt đầu gửi                                                | Không xoay sớm, dưới 7 ngày mới xoay                                                   | Unit                |
| VD-06 | A03  | Phiên AWAITING                                                       | Người dùng chọn OK                                         | Không probe tài khoản, không mở lịch sử, không ghi usage                               | Integration         |
| VD-07 | A03  | Phiên STOPPED                                                        | Scheduler kích hoạt rồi máy khởi động lại                  | Không phát sinh collection, credential được giữ                                        | Integration Windows |
| VD-08 | A03  | Phiên ACTIVE khi bắt đầu                                             | BE trả 403 STOPPED lúc gửi                                 | Không gửi phần còn lại, khóa lượt tiếp theo, xử lý dữ liệu đang giữ theo chính sách    | Integration         |
| VD-09 | A04  | Máy đã dừng và callback agy đến                                      | Hook hoặc statusLine được gọi                              | Không thêm bản ghi usage hoặc identity                                                 | Integration         |
| VD-10 | A04  | Máy đã dừng và OTel còn nhận request                                 | Claude gửi export                                          | Không ghi thêm request vào ledger                                                      | Integration HTTP    |
| VD-11 | A05  | Codex thiếu quota tuần                                               | Setup hoặc `--check-only` chạy                             | Báo chưa đủ điều kiện, không thực hiện logout                                          | Unit + EXE          |
| VD-12 | A05  | Máy chưa đồng ý tích hợp account                                     | Mở Desktop hoặc cài bản nguồn                              | Không tự thay settings hook/OTel ngoài phạm vi đã duyệt                                | Integration Windows |
| VD-13 | A06  | Người dùng chọn ba agent, BE chỉ cho Codex                           | Chạy một lượt                                              | Chỉ mở lịch sử Codex trong phạm vi thu được duyệt                                      | Integration         |
| VD-14 | A06  | Status chưa có căn cứ cho phép                                       | Chạy lượt usage                                            | Không thực hiện probe status ngoài phạm vi, usage vẫn theo chính sách đã chọn          | Integration         |
| VD-15 | A07  | Một nguồn có usage, nguồn khác cùng tool bị lỗi                      | Gộp một ngày                                               | Không sinh NOT_OBSERVABLE với số dương, giữ bằng chứng hợp lệ theo quy tắc Owner duyệt | Unit                |
| VD-16 | A07  | Không có kho hoặc toàn cửa sổ thiếu bằng chứng                       | Dựng batch                                                 | Không biến thiếu bằng chứng thành ngày COVERED không hoạt động                         | Unit + fixture      |
| VD-17 | A08  | Một batch có hai ngày nhận và một ngày từ chối                       | Dashboard nhận kết quả                                     | Hiển thị kết quả một phần, ngày và lý do từ chối                                       | Unit + UI           |
| VD-18 | A08  | Không có ngày và snapshot hợp lệ                                     | Kết thúc lượt                                              | Báo không có dữ liệu đủ điều kiện gửi                                                  | Unit                |
| VD-19 | A09  | Offline 12 ngày, lịch sử vẫn tồn tại                                 | Kết nối lại trong phạm vi được phép                        | Gửi bù tối đa phạm vi đã duyệt, mỗi request không quá 7 ngày                           | Integration         |
| VD-20 | A09  | Lô đầu được nhận, lô hai gặp 503                                     | Khởi động lại                                              | Giữ tiến độ hợp lệ và không cộng trùng kết quả đã có                                   | Integration         |
| VD-21 | A09  | Một ngày chứa hai tool, một tool không hợp lệ theo allowlist lịch sử | BE nhận ngày và bỏ một tool                                | Không suy diễn cả hai tool đã được BE lưu                                              | Contract            |
| VD-22 | A10  | Лịch 17:00 được kích hoạt khi chưa ghi danh                          | Chạy bản nguồn hoặc EXE                                    | Không tạo báo cáo từ lịch sử thật trước khi kiểm điều kiện thu                         | Windows             |
| VD-23 | A10  | Người dùng đã xác nhận tự gửi theo phạm vi được phê duyệt            | Lịch tiếp theo đến hạn                                     | Chỉ tự gửi khi đủ điều kiện của chính sách đã chọn                                     | Windows             |
| VD-24 | A11  | Người giữ A bàn giao cho B trong cùng ngày                           | B ghi danh và xác nhận mới                                 | Không hiển thị account/report A cho B, không gửi event trước mốc mới                   | E2E                 |
| VD-25 | A11  | Credential nằm ngoài `.runtime`                                      | Người dùng gỡ Tool                                         | Xử lý credential theo lựa chọn đã thông báo, không xóa nhầm dữ liệu installation khác  | Windows             |
| VD-26 | A12  | Báo cáo đi kèm upload BE                                             | Người dùng mở HTML                                         | Thể hiện đúng phạm vi dữ liệu được gửi và giới hạn bằng chứng                          | UI                  |
| VD-27 | A13  | Máy thử có dữ liệu synthetic biết trước                              | Ghi danh, xác nhận, upload, gửi lại, dừng và đổi người giữ | BE và Tool khớp số, không cộng trùng, chặn đúng các bước                               | E2E                 |

## 7.6. Bảng đột biến MUT-n bắt buộc dự kiến

Đây là danh sách thiết kế test. Chưa thực hiện đột biến.

| MUT    | Thay đổi sai giả định                                   | Test phải bắt |
| ------ | ------------------------------------------------------- | ------------- |
| MUT-01 | Bỏ điều kiện ACTIVE trước collection                    | VD-06, VD-07  |
| MUT-02 | Khôi phục `_refresh_once()` khi nhận STOPPED            | VD-07         |
| MUT-03 | Đưa `check_accounts` lên trước kiểm quyền thu           | VD-06         |
| MUT-04 | Xóa trạng thái dừng khi restart                         | VD-07         |
| MUT-05 | Vẫn cho hook ghi sau khi dừng                           | VD-09         |
| MUT-06 | Bỏ gate OTel trước khi ghi SQLite                       | VD-10         |
| MUT-07 | Gọi logout khi thiếu quota tuần                         | VD-11         |
| MUT-08 | Cho setup tự cài lại telemetry khi đã opt-out           | VD-12         |
| MUT-09 | Chỉ lọc allowlist lúc gửi, vẫn mở nguồn ngoài danh sách | VD-13         |
| MUT-10 | Cho probe quota chạy khi không có quyền status          | VD-14         |
| MUT-11 | Đổi `max(acceptFromAt, ...)` thành `min(...)`           | VD-01, VD-24  |
| MUT-12 | Đổi ngày biên thành COVERED                             | VD-01         |
| MUT-13 | Cộng cả Claude Workflow hoặc agy IDE                    | VD-13, VD-27  |
| MUT-14 | Trộn NOT_OBSERVABLE với số đếm dương                    | VD-15         |
| MUT-15 | Biến kho thiếu thành COVERED 0/0                        | VD-16         |
| MUT-16 | Chấp nhận `results` thiếu hoặc trùng ngày               | VD-02         |
| MUT-17 | Coi HTTP 200 có REJECTED là thành công toàn bộ          | VD-17         |
| MUT-18 | Cập nhật checkpoint trước ACK                           | VD-20         |
| MUT-19 | Gửi tất cả 14 ngày trong một request                    | VD-19         |
| MUT-20 | Đánh dấu mọi tool thành công từ receipt cấp ngày        | VD-21         |
| MUT-21 | Tạo install key mới sau lỗi mạng enrollment             | VD-04         |
| MUT-22 | Dùng credential cũ cho POST sau rotation                | VD-05, VD-27  |
| MUT-23 | Dùng chung checkpoint sau đổi registration              | VD-24         |
| MUT-24 | Gỡ ứng dụng xóa credential thuộc bản cài khác           | VD-25         |
| MUT-25 | HTML upload vẫn ghi không có dữ liệu được gửi           | VD-26         |

Test dừng cần kiểm cả lời gọi và thay đổi dữ liệu. Chỉ kiểm exit code sẽ bỏ sót chính hành vi fallback hiện có. `desktop_worker.py:560–576`, `T/test_desktop_integration.py:197–205`.

## 7.7. Chi tiết đề xuất cho ba phần khó nhất

### A. Dừng thu và quyền đọc dữ liệu

Đề xuất phân tách hai chế độ rõ ràng nếu Owner vẫn cần tính năng local độc lập.

| Chế độ        | Đề xuất                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Doanh nghiệp  | Kiểm quyền thu trước khi khởi chạy probe, history reader, hook tracking và việc tạo báo cáo mới |
| Local độc lập | Chỉ tồn tại nếu được Owner phê duyệt với thông báo và lựa chọn riêng                            |

Trong chế độ doanh nghiệp, mỗi đường tự khởi chạy phải xác định được installation và phạm vi state mà nó thuộc về.

Bổ sung kiểm tra ở:

- Trước setup có đọc account.
- Trước worker đọc lịch sử.
- Trước mỗi callback hook hoặc ghi telemetry.
- Khi nhận 401/403.
- Trước gửi lô tiếp theo.
- Khi ứng dụng khởi động lại.

Vị trí hiện thiếu: `desktop.py:57–80,367–411`, `desktop_worker.py:545–568`, `S/agy_invocation_hook.py:34–44`, `claude_otel.py:87–116`.

Nếu không cần kênh account trong D5A, phương án ít thay đổi hơn là **không kích hoạt các đường theo dõi account đó trong bản pilot doanh nghiệp**, đồng thời xử lý trường hợp bản cũ đã cài chúng.

### B. Gửi bù theo hợp đồng hiện có

Đề xuất nếu Owner duyệt cửa sổ 14 ngày:

1. Lấy phiên và timezone mới.
2. Tính cửa sổ tối đa 14 ngày địa phương, giới hạn bằng `acceptFromAt`.
3. Thu dữ liệu đúng cửa sổ.
4. Dựng từng nhóm tối đa 7 ngày.
5. Gửi từng nhóm, kiểm đủ receipt theo ngày.
6. Cập nhật tiến độ nguyên tử sau khi nhận kết quả hợp lệ.
7. Ngày hiện tại còn mở phải được xem xét lại ở lượt tiếp theo.
8. Ngày bị từ chối được xử lý theo từng lý do, không tiến checkpoint qua lỗi chưa giải quyết.
9. Status chỉ gửi snapshot hiện tại hợp lệ, không dựng lại trạng thái đăng nhập lịch sử.

Căn cứ: `be_batch.py:23–39,61–86`, `U/ai-usage/ai-usage.dto.ts:30–55`, `U/ai-usage/ai-usage-day.policy.ts:63–85`.

**Giới hạn kỹ thuật cần ghi rõ:** nếu chỉ lưu checkpoint và dựng lại từ lịch sử, khả năng backfill phụ thuộc dữ liệu nguồn còn tồn tại. Nếu bắt buộc không mất số liệu khi log gốc bị xóa lúc offline, phải quyết định cho phép giữ aggregate cục bộ hoặc bổ sung cơ chế lưu khác.

Không nên lấy nguyên outbox prototype để giải quyết vấn đề này. Binding hiện bao gồm cả token, event contract khác batch BE và endpoint chỉ hỗ trợ prototype localhost. `store.py:36–44`, `contract.py:219–233`, `transport.py:24–34`.

### C. Bàn giao và cô lập trạng thái

Đề xuất tạo định danh ngẫu nhiên cho mỗi lần ghi danh thành công ở local, không tự tách credential opaque để suy ra registration.

- Rotation giữ định danh lần ghi danh.
- Enrollment mới bắt đầu phạm vi mới.
- Checkpoint, trạng thái báo cáo và quyền tự gửi phải gắn với phạm vi đó.
- Đổi người giữ cần có quy trình xử lý HTML, ledger và cấu hình callback cũ.
- Dữ liệu local còn lại của chủ cũ phải được tách khỏi Dashboard của chủ mới.
- Không tự động xóa lịch sử gốc do các ứng dụng AI quản lý.

Căn cứ: credential hiện chỉ có bốn trường và session chưa trả registration ID. `be_credential.py:18–28`, `D/credential/session/credential-session.dto.ts:9–24`.

Định danh local giúp cô lập lần cài và lần ghi danh. Nó không chứng minh danh tính người giữ trên BE. Nếu cần ràng buộc trực tiếp registration xuyên nhiều bản cài, phải xem xét thay đổi hợp đồng ở đợt sau.

## 7.8. Các câu hỏi cần Owner chốt

| ID  | Câu hỏi                                                                           | Phương án                                                                                                                        | Khuyến nghị của tôi                                                                                                                                              |
| --- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Máy doanh nghiệp đã dừng có được tiếp tục thu local không?                        | A. Dừng cả thu và gửi. B. Chỉ dừng gửi. C. Local độc lập với quyền riêng                                                         | **A cho pilot**. Cần chốt trước A03. `desktop_worker.py:564–568`                                                                                                 |
| Q2  | Không hỏi được BE thì được thu bao lâu?                                           | A. Không thu cho tới khi xác minh lại. B. Dùng phiên lưu tạm có TTL. C. Thu offline không giới hạn                               | **A cho D5A**, gửi bù từ lịch sử khi kết nối lại. B cần quy định độ trễ dừng. `be_uploader.py:170–197`                                                           |
| Q3  | Hook, OTel, watcher account có thuộc D5A không?                                   | A. Không kích hoạt trong pilot doanh nghiệp. B. Giữ, có gate và quyền riêng                                                      | **A**, giảm số tiến trình phải bảo đảm dừng. `R1:239–241`, `desktop.py:367–411`                                                                                  |
| Q4  | Thiếu quota có cho phép Tool tự logout không?                                     | A. Chỉ cảnh báo và chặn bước liên quan. B. Hỏi trước khi logout. C. Giữ tự động                                                  | **A**. Đồng thời quyết định thiếu quota có chặn usage lịch sử hay chỉ chặn status. `desktop_accounts.py:95–115`                                                  |
| Q5  | Codex/Claude dùng chung lịch sử giữa CLI, IDE và Desktop thì thu thế nào?         | A. Chấp nhận cùng kho đã công bố. B. Chỉ client CLI xác định được                                                                | **A nếu notice và phạm vi được duyệt rõ**, nếu chưa duyệt thì giới hạn pilot bằng nguồn kiểm soát được. `adapters.py:241–244,337–343`                            |
| Q6  | D5A cần bắt buộc gửi status/quota không?                                          | A. Chỉ usage. B. Usage và status trên máy đã xác nhận đúng notice. C. Tự probe rồi chờ BE từ chối                                | **A cho lần chạy đầu**, B sau khi kiểm được phạm vi triển khai. Session hiện thiếu cờ status. `D/credential/session/credential-session.service.ts:42–47,111–121` |
| Q7  | Có usage từ nguồn tốt và nguồn cùng tool không quan sát được thì tổng hợp ra sao? | A. PARTIAL giữ số dương. B. Bỏ tool/ngày. C. Từ chối toàn lượt                                                                   | **A**, cần xác nhận ý nghĩa coverage và ca trùng giữa các kho. `be_batch.py:74–81`, `U/ai-usage/ai-usage-day.policy.ts:79–84`                                    |
| Q8  | Gửi bù 14 ngày có cần bảo đảm khi log gốc đã mất?                                 | A. Dựng lại nếu còn log. B. Giữ aggregate chờ ACK. C. Giữ cửa sổ 7 ngày hiện tại                                                 | **A cho pilot**, báo thiếu minh bạch, chọn B nếu cần cam kết không mất dữ liệu. `be-integration/spec.md:88–97`, `be_batch.py:23–30`                              |
| Q9  | Lịch 17:00 cần người xác nhận mỗi lượt hay tự động?                               | A. Xác nhận một lần cho phạm vi cố định. B. Xác nhận từng lượt. C. Chỉ demo thủ công                                             | **B cho lần E2E đầu**, A khi đã duyệt điều kiện thu hồi quyền và thay đổi phạm vi. `desktop_requests.py:27–68`                                                   |
| Q10 | Gỡ hoặc bàn giao có xóa credential, ledger và báo cáo không?                      | A. Quy trình doanh nghiệp bắt buộc revoke/forget và xử lý dữ liệu cũ. B. Cho người dùng chọn từng loại. C. Giữ mặc định hiện tại | **A khi bàn giao**, gỡ thông thường cần chính sách riêng. `desktop_uninstall.py:280–359`, `be_credential.py:75–88`                                               |
| Q11 | Có cho phép cài tự động CLI, startup, hook hoặc telemetry khi mở app?             | A. Hỏi theo từng nhóm thay đổi. B. IT triển khai theo cấu hình đã phê duyệt. C. Giữ hiện tại                                     | **A cho bản người dùng tự cài**, B nếu có quy trình IT quản trị. `desktop_setup.py:502–526`, `desktop.py:321–342`                                                |
| Q12 | Khi BE trả REVOKED do khóa nhân sự tạm thời, có chấp nhận phải ghi danh lại?      | A. Chấp nhận ghi danh lại. B. BE phân biệt trạng thái tạm thời bằng hợp đồng bổ sung                                             | **A cho D5A** nếu giữ nguyên API, ghi rõ runbook cho IT. `IT/devices/devices-credential-lifecycle.integration-spec.ts:152–177`                                   |

## 7.9. Tiêu chí nghiệm thu đầu–cuối đề xuất

Chỉ dùng môi trường thử được cho phép và bộ dữ liệu đã biết số trước.

| Ca     | Tiêu chí nghiệm thu                                                                           |
| ------ | --------------------------------------------------------------------------------------------- |
| E2E-01 | Máy chưa xác nhận không phát sinh dữ liệu thu ngoài phạm vi được phê duyệt                    |
| E2E-02 | Enrollment, session ACTIVE và upload cho đúng registration                                    |
| E2E-03 | Đối chiếu số response/token theo từng ngày giữa fixture, model Tool và kết quả BE             |
| E2E-04 | Gửi lại cùng dữ liệu không tăng số                                                            |
| E2E-05 | Ngày không hoạt động, ngày thiếu bằng chứng, ngày hoạt động dương được phân biệt              |
| E2E-06 | Mất mạng, kết nối lại, gửi bù đúng cửa sổ                                                     |
| E2E-07 | Rotation thành công và phục hồi sau mất phản hồi                                              |
| E2E-08 | Mở stop request, hoàn tất, khởi động lại Tool và kiểm mọi đường ghi                           |
| E2E-09 | Thu hồi và cấp lại credential không làm sống lại dữ liệu cũ                                   |
| E2E-10 | Đổi A → B cùng máy, cùng ngày, không nhầm người và không lộ Dashboard A                       |
| E2E-11 | Gỡ ứng dụng, kiểm startup, schedule, callback, telemetry, credential và dữ liệu theo lựa chọn |
| E2E-12 | Phối hợp BE chạy MF-5 với dữ liệu đã đối chiếu, ghi lại run ID và kết quả evidence            |

Căn cứ kiểm phía BE gồm `IT/usage/usage-intake.integration-spec.ts:125–349`, `IT/devices/devices-stop-request.integration-spec.ts:54–123,258–308`, `IT/devices/devices-credential-lifecycle.integration-spec.ts:43–135`.

Phần rule và màn trưởng phòng của E2E-12 cần phối hợp với làn BE theo `R1:1481–1518`. Lượt này không đánh giá lại logic MF-5 phía Backend.

---

# 8. Những điều chưa kiểm được

| Nội dung                                                             | Giới hạn                                                                                                         |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| SHA mới nhất trên GitHub                                             | Chỉ kiểm remote-tracking ref hiện có, không fetch                                                                |
| 104 tệp test                                                         | Đã rà tĩnh tên test, điểm gọi và các assertion trọng yếu, chưa thực thi                                          |
| Độ chính xác parser theo version hiện dùng                           | Chỉ đối chiếu mã và bằng chứng repo tự ghi. `report.py:228–245`                                                  |
| EXE thực tế trên máy                                                 | Chưa xác minh build phát hành có đúng SHA source                                                                 |
| Task Scheduler, Registry, ACL thực tế                                | Không đọc trạng thái cài đặt trên máy thật                                                                       |
| Credential được bảo vệ thực tế thế nào                               | Code ghi JSON và thử chmod, chưa kiểm ACL hiệu lực. `be_credential.py:36–49`                                     |
| Hành vi callback khi tắt máy, logoff, crash                          | Chưa chạy thử trên Windows                                                                                       |
| Lệnh AI CLI có thực sự không tạo model turn trên mọi phiên bản       | Có version gate và kiểm hậu nghiệm, chưa thực nghiệm. `provider_status.py:254–274,353–371,517–534`               |
| Tool thật → NestJS thật → PostgreSQL                                 | Chưa chạy tích hợp chung. FakeBe chỉ phát phản hồi theo kịch bản. `T/be_fake.py:15–49`                           |
| Dữ liệu nào thực sự còn sau khi gỡ trên máy đã sử dụng lâu           | Chỉ xác định phạm vi code cleanup và test synthetic                                                              |
| QĐ/BRD áp dụng cuối cùng                                             | Dùng các dẫn chiếu nghiệp vụ của R1 làm đầu vào, không mở rộng sang kiểm lại toàn bộ Docs trong lượt chuyên Tool |
| Chính sách pháp lý, phạm vi agent, thời gian dừng và dữ liệu account | Cần Owner chốt, chưa coi đề xuất §7 là quyết định                                                                |

---

# Đề xuất bàn giao cho chat điều phối

Tôi đề xuất chia SPEC Tool Đợt 5A thành ba gói có thể nghiệm thu độc lập.

| Gói        | Nội dung                                                | Điều kiện hoàn tất                 |
| ---------- | ------------------------------------------------------- | ---------------------------------- |
| **D5A-T1** | Quyền thu, credential, dừng, tác dụng phụ, vòng đời máy | A02–A06 và phần cô lập dữ liệu A11 |
| **D5A-T2** | Mapping, coverage, receipt, gửi bù                      | A01, A07–A09                       |
| **D5A-T3** | Desktop, scheduler, hiển thị và kiểm chứng xuyên suốt   | A10, A12–A13                       |

Tên T1–T3 ở bảng này là cách chia gói đề xuất riêng cho lượt nghiên cứu, cần tránh nhầm với mã T-1/T-2/T-3 của backlog cũ tại `R1:973`.

**Ưu tiên trước khi cho chạy trên máy có dữ liệu người dùng thực là D5A-T1.** Hiện điểm chặn BE chưa bao phủ setup, refresh, hook, OTel và các đường chạy độc lập. Chỉ sửa `be_uploader.py` sẽ để lại nhiều đường đọc và ghi ngoài phạm vi kiểm soát. `desktop_worker.py:498–568`, `desktop.py:367–411`, `S/scheduled_upload.ps1:39–44`, `claude_otel.py:87–116`.

Đã giữ nguyên chế độ chỉ đọc, không chạy collector, test, hook, installer hoặc truy cập `.env` và hồ sơ AI thật. Không sửa file, commit hay push.

**Rủi ro chưa được kiểm chứng thực nghiệm lớn nhất** là máy đã dừng hoặc đổi người giữ nhưng các thành phần local vẫn tiếp tục ghi dữ liệu và hiển thị thông tin của người trước.
