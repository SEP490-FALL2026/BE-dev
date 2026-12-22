# Codex (gpt-6.3-astra, high, chỉ đọc) — EGM 3 vòng chính (bản tổng hợp), SPEC-5A 0.3 — 22/12/2026 — NGUYÊN VĂN

> Báo cáo gốc của ba phiên con: `02a`, `02b`, `02c`.

**Skill đã đọc và dùng:** `egm-review`, `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion`. Ba reviewer EGM chạy trong ba ngữ cảnh độc lập, sử dụng persona và document standard tương ứng.

# EGM — SPEC-5A 0.3 — Ba vòng chính

**Kết luận chung: Chưa giao Neon cả hai làn.** Làn T còn đường đọc lọt cổng, nguy cơ lẫn dữ liệu khi bàn giao máy và mất số liệu đã gửi. Làn B còn vấn đề thứ tự khóa, cạnh tranh với lượt quét tuần và một đột biến không được VD hiện tại bắt.

## Phạm vi kiểm chứng

| Nguồn | Kết quả |
|---|---|
| `SPEC-5A.md` | Đọc đủ 337 dòng, bản 0.3 |
| `PROMPT-NEON-T.md`, `PROMPT-NEON-B.md` | Đọc đủ hai prompt |
| `egm/01-light-4-roles-0.2-codex-sol.md` | Đã đối chiếu các phát hiện vòng trước |
| `DECISIONS.md` | D21-9, D21-16, D22-13, D22-15, D22-16, D22-25, D22-26 tại dòng 427, 434, 447, 449–450, 459–460 |
| Tool `origin/main` | `8d6283879917bfb5762a82c20b37335b99b05891` |
| BE `origin/dev` | `b254d92d6ec6ecceeecc7bb10ae0ea92dcb847d4` |
| Bảng nghiệm thu | 43 VD, 33 MUT, không có tham chiếu VD bị thiếu trong bảng MUT |

Hai SHA được xác minh bằng `git rev-parse`. Mã được đọc từ Git object bằng `git show` và `git grep`, bỏ qua working tree.

Quy ước trong báo cáo:

- **Mã** — hành vi hoặc cấu trúc đã xác minh trực tiếp trên SHA được giao.
- **Suy luận** — hậu quả khi triển khai theo SPEC hoặc khi các tiến trình chạy xen kẽ, chưa tái hiện bằng runtime.
- Số dòng `SPEC` thuộc bản 0.3 trong scratchpad. Đường dẫn Python mặc định thuộc `ai_collector/`, đường dẫn BE mặc định thuộc `src/modules/`.

---

# Vai 1 — Design

## 1.1. Làn T — Kiến trúc quyền thu và vòng đời dữ liệu

| ID | Mức | Mục, tệp:dòng | Vấn đề và bằng chứng | Câu sửa cụ thể |
|---|---|---|---|---|
| D-01 | **Critical** | §3.1, §3.3, §3.4, VD-25. SPEC:94,116–125,157,269 | **Mã:** `setup.py:21–22,50–65` mặc định lịch sử 30 ngày, hội thoại 3 ngày. `report.py:685–690,719,793–803` dựng dữ liệu từ cửa sổ này. **Suy luận:** dọn sạch R rồi ghi danh người B trên cùng hồ sơ Windows vẫn cho phép dựng lại báo cáo và hội thoại của A từ log gốc. SPEC mới giới hạn cửa sổ gửi. | “Mọi đường dựng báo cáo thật, viewer, snapshot, ledger và sự kiện tới trễ phải áp dụng mốc bắt đầu được phép của lần ghi danh hiện hành. Khi không tách được dữ liệu hai người, đóng nguồn đó và hướng dẫn IT tách hồ sơ. VD-25 dựng lại báo cáo sau bàn giao khi log A vẫn còn.” |
| D-02 | **Critical** | §2, §3.1, §3.3. SPEC:39–42,50–52,72,129–152 | **Mã:** R gắn với bản cài, B do `--state` chỉ định. `runtime.py:10–17`, `__main__.py:100–114`. **Suy luận:** R1 và R2 có thể dùng chung B. Khi R2 đổi người hoặc xóa credential, callback R1 vẫn tin cache `ACTIVE`. Ngược lại, `verify_now` tại R1 có thể gọi wipe xóa checkpoint hợp lệ của B mới. | “Lưu liên kết bền vững giữa bản cài, R, B và `enrollmentId`. Cả `verify_now` và `check_cached` phải đối chiếu liên kết hiện hành. Tách dọn dữ liệu R cũ khỏi xóa checkpoint B. Chỉ xóa checkpoint thuộc lần ghi danh đang kết thúc.” |
| D-03 | **Critical** | §3.1, §3.3. SPEC:65–74,90,116,134–141 | **Mã:** `_write_atomic` chỉ bảo đảm thay một tệp tại `be_credential.py:36–52`. **Suy luận:** poll cũ trả `ACTIVE` sau một lần đã ghi `STOPPED`, hoặc sau khi đổi người, có thể mở lại cổng. Hai tiến trình cập nhật đồng thời cũng có thể ghi đè `autoSend`, quyền công cụ hoặc checkpoint. | “Tuần tự hóa cập nhật trạng thái, credential và checkpoint. Mỗi kết quả xác minh phải mang phiên bản trạng thái và lần ghi danh lúc bắt đầu. Bỏ phản hồi đã lỗi thời. Cập nhật `autoSend` bằng đọc–sửa–ghi dưới cùng cơ chế đồng bộ.” |
| D-04 | **Critical** | §3.3. SPEC:116,134,141,143 | **Mã:** `desktop_worker.py:502,546` đã giữ `.Refresh`. `desktop_coordination.py:15–32` và `desktop_windows.py:101–110` từ chối lấy lại mutex đã tồn tại, chờ tối đa 600 giây. **Suy luận:** worker gọi `verify_now → wipe_derived_data` khi lệch ID có thể tự chờ khóa của chính mình. | “Chỉ lấy lease một lần tại điểm vào. Hàm dọn nội bộ nhận bằng chứng caller đang giữ lease. Quy định thứ tự `.Setup → .Refresh` phù hợp `desktop_uninstall.py:92–105` và `agy_hook_health.py:416`. VD-8e phải chạy thêm từ worker đang giữ lease.” |
| D-05 | **Critical** | §3.1 E–K, §3.3. SPEC:84–90,116–123 | **Mã:** watcher giữ SQLite và `.lock` suốt vòng lặp tại `agy_account_usage.py:334–366`. Tray giữ `desktop.log` tại `desktop_worker.py:112–115`. Setup và broker còn có thể ghi trạng thái. **Suy luận:** dừng riêng OTel chưa đủ để xóa được dữ liệu trên Windows. Hook đã qua cổng có thể ghi lại sau wipe. | “Đóng cổng trước, hủy yêu cầu và grant cũ, ngăn writer mới, chờ writer đang chạy kết thúc, đóng watcher, receiver, log handler và setup worker rồi mới xóa. Các callback đối chiếu lại quyền ngay trước giao dịch ghi. Không hoàn tất wipe nếu còn writer.” |
| D-06 | **Critical** | §3.3, VD-9. SPEC:135–152,245 | **Mã:** `desktop_uninstall.py:327–339` xóa R trước bước `files`. SPEC đặt bước credential trước `files` nhưng chưa buộc giữ metadata tới khi xóa credential thành công. **Suy luận:** mất điện sau khi lưu token nhưng trước cập nhật R, hoặc xóa R thành công rồi xóa B thất bại, khiến lần gỡ kế tiếp đi vào dòng 150 và báo hoàn tất sai. | “Ghi bền vững liên kết với B và trạng thái thao tác đang dang dở trước khi lưu token. Xử lý credential trước khi xóa metadata cuối cùng trong R. Khi mất liên kết mà chưa chứng minh đã xử lý credential, trả `credential_failed` và giữ khả năng phục hồi. Thử lại sau từng điểm mất điện.” |
| D-07 | **Required** | §3.1, VD-5b, VD-25. SPEC:51,65–74,233,269 | **Suy luận:** kiểm `0 ≤ now − verifiedAt ≤ 15 phút` bằng đồng hồ tường vẫn cho phép cache sống quá hạn nếu máy lùi giờ nhưng chưa lùi quá `verifiedAt`. Cache cũng chưa xét `expiresAt` mà BE trả tại `device-session.controller.ts:41–47`. | “Kiểm tuổi cache bằng đồng hồ đơn điệu có nhận diện lần khởi động, cùng thời gian UTC và hạn credential. Không chứng minh được tuổi cache thì DENY cho tới khi xác minh lại. Đúng 15 phút vẫn cho phép theo D22-25.” |
| D-08 | **Required** | §3.2, §3.5. SPEC:101–112,188–189 | `INSTALL_CLI` và `STARTUP` có thể được hỏi trước khi có `enrollmentId`, sau đó consent lại bị wipe. `desktop_requests.py:27–53,181–205` còn giữ yêu cầu chờ và grant trong bộ nhớ. SPEC chưa quy định hiệu lực khi liên kết hoặc lựa chọn thay đổi. | “Phân biệt consent chuẩn bị máy trước ghi danh và consent thuộc lần ghi danh. Gắn grant với `enrollmentId`, phạm vi công cụ và mục đích. Khi đổi người, rút consent hoặc đổi phạm vi, vô hiệu hóa yêu cầu cũ và kiểm lại quyền trước khi chạy.” |

### Nhận định về D22-25

Cổng hai mức phù hợp quyết định Owner nếu bổ sung đồng bộ và kiểm tuổi cache.

Tôi **không đề nghị khóa ngay bộ ghi nền chỉ vì một lần poll lỗi mạng**. Lượt chủ động phải dừng khi xác minh thất bại. Hook, watcher và OTel tiếp tục dùng kết quả hợp lệ gần nhất trong giới hạn 15 phút. Khi nhận trạng thái cấm từ BE thì phải đóng ngay.

## 1.2. Làn T — Checkpoint và tính toàn vẹn dữ liệu

| ID | Mức | Mục, tệp:dòng | Vấn đề và bằng chứng | Câu sửa cụ thể |
|---|---|---|---|---|
| D-09 | **Critical** | §3.4. SPEC:157–164,184 | **Mã:** `ai-usage.repo.ts:77–82` thay số cũ khi nội dung khác và `generatedAt` bằng hoặc mới hơn. **Suy luận:** hôm nay đã gửi 5 response, sau đó log bị xóa, lượt tiếp gửi 0 hoặc `NOT_OBSERVABLE` có thể xóa bằng chứng dương. Tương tự khi BE đã commit nhưng Tool mất phản hồi. | “Lưu bền vững payload đang gửi và số liệu đã biết theo từng cặp trước POST. Khi chưa rõ kết quả, phát lại đúng payload. Không thay số dương đã biết bằng số thấp hơn chỉ vì nguồn bị mất hoặc suy giảm. Bổ sung VD gửi hôm nay, mất log, gửi lại và qua nửa đêm.” |
| D-10 | **Critical** | §3.4. SPEC:159–164,184 | **Mã:** `_post_days` tại `be_uploader.py:129–141` gửi hai nửa tuần tự sau 413. Nửa đầu có thể đã commit độc lập. SPEC yêu cầu gộp rồi mới kiểm, nên khi nửa sau lỗi thì mất dấu phần đầu. | “Mỗi request con sau 413 là một đơn vị xác nhận. Kiểm biên nhận và cập nhật checkpoint riêng ngay sau từng request con thành công. Nếu phần sau lỗi, giữ kết quả phần đầu và chỉ thử lại phần chưa xác nhận.” |
| D-11 | **Required** | §3.4–3.5. SPEC:159–164,190–196 | **Mã:** `ai-usage-day.policy.ts:73–75,86–96` bỏ riêng công cụ ngoài allowlist của ngày. `ai-usage-batch.service.ts:108–114` chỉ trả kết quả theo ngày. Một ngày hai công cụ có thể `ACCEPTED` dù chỉ một công cụ được lưu. | “Checkpoint biểu thị cặp không cần thử lại theo chính sách. Biên nhận chỉ xác nhận kết quả cấp ngày. HTML phân biệt công cụ đã gửi trong request với ngày BE xác nhận. Không khẳng định BE đã lưu từng công cụ khi hợp đồng không cung cấp bằng chứng đó.” |
| D-12 | **Required** | §3.4. SPEC:165–174 | **Mã:** `report.py:276–288,439–457` suy ra coverage từ cửa sổ và tín hiệu lỗi. Xóa hoàn toàn một tệp lịch sử giữa kỳ có thể không tạo tín hiệu lỗi. `be_batch.py:70` bỏ `missing-store`. Vì vậy P14 chưa bảo đảm phát hiện được ngày mất log. | “Quy định bằng chứng nào đủ để kết luận ngày 0 được quan sát và cách nhận biết kho hoặc log bị mất. Khi bằng chứng không đủ, ghi thiếu theo P14. Thêm fixture xóa log thực trong thư mục tổng hợp thay vì chỉ truyền sẵn `day_coverage=partial`.” |

## 1.3. Làn B — Điểm mở rộng và khóa DB

| ID | Mức | Mục, tệp:dòng | Vấn đề và bằng chứng | Câu sửa cụ thể |
|---|---|---|---|---|
| D-13 | **Required** | §4.2, VD-22. SPEC:214–216,265 | **Mã:** `usage-negation.service.ts:65–77` khóa từng khuyến nghị. `ghost-seat.repo.ts:314–324` sắp ID trong từng ứng dụng. `decision.service.ts:94` và `escalation.service.ts:80` dùng `lockMany`, sắp toàn cục tại `ghost-seat.repo.ts:204–210`. **Suy luận:** hai ứng dụng có ID khuyến nghị ngược thứ tự ứng dụng tạo vòng chờ với quyết định hàng loạt. | “Gom tập ID khuyến nghị đúng người trên toàn bộ ứng dụng của sự kiện. Khóa một lần bằng `lockMany` theo ID tăng toàn cục, dùng lại bản ghi đã khóa khi xử lý từng ứng dụng. Bổ sung VD hai ứng dụng có thứ tự ID nghịch và giao dịch quyết định đồng thời.” |
| D-14 | **Required** | §4.2, P11. SPEC:214–217 | **Mã:** `usage-rules-context.service.ts:78` đọc evidence trước giao dịch từng seat. `usage-rules-seat.service.ts:121–125,304–306,335,346–350` chỉ kiểm lại khuyến nghị đã tồn tại đầu lượt. **Suy luận:** tuần đọc dữ liệu cũ, listener thấy chưa có khuyến nghị, batch commit, tuần tạo G4 lỗi thời ngay sau đó. | “Đồng bộ lượt kiểm collector và bước tạo khuyến nghị theo ứng dụng và người giữ, kể cả khi chưa có dòng khuyến nghị. Đọc lại bằng chứng sau khi đồng bộ trong giao dịch trước tạo. Kiểm hai connection theo thứ tự tuần đọc → collector commit → tuần định tạo.” |
| D-15 | **Required** | §4.2, VD-24. SPEC:215–216,268 | `usage-rules.repo.ts:24–35` hoàn tác công việc trong savepoint. SPEC chưa xác định khi ứng dụng A thành công, ứng dụng B lỗi và C còn chờ thì kết quả A, C thế nào. `usage-evidence.service.ts:122–131` còn lấy registration toàn ứng dụng trước khi lọc người. | “Mỗi ứng dụng có phạm vi hoàn tác riêng. Lỗi luật tại B chỉ hoàn tác phần B, ghi log và tiếp tục C. Phân biệt lỗi luật với lỗi hạ tầng làm giao dịch không thể tiếp tục. Giới hạn truy vấn theo người giữ từ đầu và kiểm thời gian xử lý batch nhiều ứng dụng.” |

**Kết luận Design:** T chưa sẵn sàng, B chưa sẵn sàng. Kiến trúc listener riêng phù hợp kiến trúc module hiện hành. Cần xử lý đầy đủ các trường hợp đồng thời trước khi giao.

---

# Vai 2 — Codebase-details

## 2.1. Đối chiếu từng đường A–K

| Đường | Kết quả kiểm trên mã | Phát hiện và câu sửa |
|---|---|---|
| A | `desktop_worker.upload_main:516–576` có `_account_block:549`, callback `collect_once:532–544` và fallback `_refresh_once:566–568`. | **Critical — SPEC:80.** Chỉ bỏ fallback vẫn đọc tài khoản trước khi uploader xác minh và vẫn có thể ghi HTML trước POST. Sửa thành “Xác minh trước `_account_block`, giữ snapshot trong bộ nhớ, chỉ render sau kết quả gửi.” |
| B | `desktop_setup.setup_main:554,567` gọi `ensure_clis` rồi `check_accounts`. `_probe:426` đã gọi `_login` từ `doctor.py:54–64`. | **Critical — SPEC:81.** `_login` chạy trước vị trí cổng được chỉ ra, kể cả `--check-only`. Sửa thành “Tách kiểm version khỏi kiểm login. DENY không gọi `_login`, `check_accounts` hay `guarded_accounts_check`.” |
| C | `desktop_worker.refresh_main:498–510` đúng tên và đúng vị trí `_account_block`. | **Required — SPEC:82.** Hàm hiện không nhận B. Sửa thành “Lấy B đã xác lập từ liên kết bản cài, xác minh trước account check, truyền cùng ngữ cảnh quyền cho `_refresh_once`.” |
| D | `scripts/scheduled_upload.ps1:39–42` gọi `run.cmd -NoOpen` rồi `be-upload`. | **Required — SPEC:83,157,189.** Thêm `collection-check` vẫn còn hai lượt quét và có thể quét phạm vi rộng hơn `autoSend.tools`. Sửa thành “Kiểm consent trước, dùng cùng phạm vi và một lượt thu cho báo cáo và gửi.” |
| E | `scripts/agy_invocation_hook.py:25–29,35–44,68–72` có nonce self-test, mở ledger và ghi log trong `finally`. | **Critical — SPEC:84.** Gate cần đứng trước self-test dùng ledger thật và trước khối `try/finally`. Sửa thành “DENY trả `{}` và 0 ngay, không mở ledger, không vào nhánh ghi log. Chỉ nhận store `agy-cli`.” |
| F | `scripts/agy_cli_statusline.py:26–52` có self-test, `CliStatusStore`, `record_statusline` và `previous_output`. | **Required — SPEC:85.** Sửa thành “DENY bỏ cả ghi health receipt và SQLite, vẫn chuyển đầu vào giới hạn hợp lệ tới `--previous` và trả đầu ra cũ.” |
| G | `agy_account_usage.watch:334–336`, `_watch:339–366` mở ledger trước vòng lặp. `STORES:25` có `agy-app`. | **Critical — SPEC:86.** Sửa thành “Kiểm trước tạo ledger, trước discovery và từng vòng. Khi DENY đóng ledger, bỏ trạng thái quan sát cũ, chỉ khởi tạo lại baseline khi được phép.” |
| H | `claude_otel.py:87–125` đúng handler. `make_server:139–142` mở `UsageLedger` ngay khi tạo server. | **Critical — SPEC:87.** Gate tại `do_POST` chưa ngăn khởi tạo SQLite. Sửa thành “Chỉ mở ledger khi được phép. Khi DENY vẫn kiểm giới hạn request, đọc bỏ body hợp lệ và trả HTTP 200 với `{}` như nhánh thành công hiện có.” |
| I | `__main__.py:193–238` gọi retention, snapshot, Enterprise và quota. `usage_retention.py:82–109` mở từng ledger. | **Critical — SPEC:88,94.** `active_providers=None` có thể mở mọi nguồn, kể cả Claude Enterprise. Sửa thành “Truyền tập provider hiệu lực bắt buộc cho retention, snapshot, Enterprise, quota và collector trước mọi I/O dữ liệu.” |
| J | Các lệnh nêu tại SPEC:89 đều tồn tại trong `__main__.py:43–114,264–305`. | **Critical — SPEC:89–92.** `run` lặp vô hạn, `scripts/schema_probe.py:17–51,67–73` đọc log ngoài CLI chính. Sửa thành “Kiểm từng `cycle`, từng lần gửi outbox, mọi lệnh đọc SQLite và `schema_probe`; mở rộng bảng kiểm sang desktop CLI và scripts.” |
| K | `__main__.py:218–254` ghi snapshot Codex trước khi ghi HTML. `be_uploader.py:129–141` có nhiều POST sau 413. | **Critical — SPEC:90.** Sửa thành “Đối chiếu phiên bản quyền, công cụ và `enrollmentId` tại từng lần ghi snapshot, ledger, HTML, viewer, checkpoint và từng request kể cả request con.” |

### Các đường ngoài bảng A–K phải bổ sung

| Mức | Tệp:dòng | Vấn đề và câu sửa |
|---|---|---|
| **Critical** | `desktop_cli.py:45–53`, `agy_hook_health.py:209–223,240–258,334–335,407–419` | `hooks-check`, `--probe`, `--repair` và self-test có thể đọc hoặc mở ledger thật. Bổ sung gate trước thao tác dữ liệu, dùng kho thử tách biệt cho self-test khi chưa được phép. |
| **Critical** | `scripts/install_agy_invocation_hooks.py:227–229`, `desktop_worker.py:393–409,452–453` | Cài hoặc tự sửa hook cũng khởi tạo ledger. Tách thao tác cấu hình khỏi thao tác mở dữ liệu và yêu cầu đúng consent. |
| **Required** | `desktop.py:369–371,390–409`, `desktop_setup.py:513–526` | Tray tự khởi động telemetry và chạy kiểm hook. Setup tự gọi `prepare` khi có Claude. Kiểm quyền và consent trước cả ba đường, kể cả cấu hình đã tồn tại. |
| **Required** | `__main__.py:275–305`, `store.py:22–35`, `transport.py:88–100` | `receiver`, `receiver-report`, `status`, `cleanup`, `once`, `run` có SQLite hoặc outbox riêng. Phải phân loại rõ đường xử lý dữ liệu thật, đường synthetic và cách xóa dữ liệu thuộc Tool. |
| **Required** | `desktop.py:229–247`, `desktop_panel.py:234–245`, `desktop_cli.py:66–73` | Hiện chưa có nút ghi danh/gỡ ghi danh trên panel. `be-enroll`, `be-forget` đang được chuyển tiếp sang CLI nguồn. Ghi rõ đây là UI mới của T1c, kèm đường xác định B và máy chủ. |

## 2.2. Danh sách tệp phải xóa

Danh sách §3.3 đã bao quát ba ledger chính, snapshot Codex, log hook và phần lớn báo cáo mặc định. **Vẫn thiếu dữ liệu thực tế Tool ghi.**

| ID | Mức | Tệp và bằng chứng | Câu sửa cụ thể |
|---|---|---|---|
| C-01 | **Critical** | `R/desktop-setup.json`. `desktop_setup.py:22,566–571`, `desktop_accounts.py:95–98,225–241` ghi kết quả tài khoản, login, cửa sổ quota. | “Xóa `desktop-setup.json` và tệp tạm tương ứng. Xóa trạng thái setup còn giữ trong bộ nhớ của tray.” |
| C-02 | **Critical** | `report.py:612–619,815–846` cho phép `output_dir` tùy chọn dưới R, tạo `.tmp-*.partial`. `desktop_cleanup.py:21–26,374–377` chỉ nhận một số mẫu desktop. | “Xóa mọi báo cáo aggregate và sensitive do Tool sở hữu trong các thư mục đầu ra hợp lệ, gồm viewer và tệp `.partial`. Không chỉ quét `reports/*.html`.” |
| C-03 | **Critical** | `be_credential.py:36–52`, `codex_account_snapshots.py:196` tạo tệp tạm có thể chứa token hoặc lịch sử tài khoản trước khi thay tệp chính. | “Dọn `.be-credential.json.*.tmp`, `.be-upload-state.json.*.tmp`, `.codex-account-snapshots.json-*.tmp` và tệp tạm của state/consent mới thuộc lần ghi danh cũ.” |
| C-04 | **Critical** | `__main__.py:44–54,275–305`, `store.py:22–35` tạo SQLite prototype tại đường dẫn `--state`, có `events`, `outbox`, `checkpoints`. | “Theo dõi đường dẫn SQLite dữ liệu thật do Tool sở hữu để wipe. Không đồng nhất `--state` của prototype với thư mục credential B. Bổ sung ca SQLite nằm ngoài R.” |
| C-05 | **Required** | `agy_account_usage.py:335` dùng `with_suffix('.lock')`. `desktop_requests.py:159–168`, `desktop_worker.py:155–158` tạo tệp trạng thái tạm. | “Ghi rõ `antigravity-account-usage.lock`, `desktop-request-*.tmp`, `desktop-state-*.tmp` và các trạng thái tạm có dữ liệu lượt chạy.” |
| C-06 | **Required** | `scripts/install_agy_invocation_hooks.py:231–237` sao lưu cả `hooks.json` và `settings.json` khi sửa, kể cả lúc gỡ. `claude_otel_setup.py:411–445` xử lý marker và ghi trạng thái disabled. | “Phân loại rõ bản sao cấu hình chứa dữ liệu người cũ, bản sao cần cho khôi phục và marker sau gỡ. Không để người mới truy cập bản sao chứa thông tin người cũ. Sau khi gỡ thành công phải kiểm lại marker và quyền cài lại.” |

**Ràng buộc an toàn khi xóa:** giữ nguyên lịch sử gốc của ứng dụng AI. Việc bổ sung danh sách xóa phải kiểm tra quyền sở hữu, đường dẫn đã resolve, symlink và junction. Có thể tận dụng kiểm tra sẵn có tại `desktop_cleanup.py:34–90` và `desktop_uninstall.py:212–222`.

## 2.3. Hợp đồng BE và mã lỗi

| ID | Mức | Mục, tệp:dòng | Vấn đề và câu sửa |
|---|---|---|---|
| C-07 | **Critical** | P17, §3.3, §3.5. SPEC:132,198 | `credential-verifier.service.ts:34–39` và `credential.policy.ts:116–125` trả `REVOKED` khi holder bị khóa, `EXPIRED` khi credential hết hạn. Hai trường hợp này không chứng minh registration đã kết thúc. `credential-enrollment.service.ts:149–169` cấp credential mới trên cùng registration mà không đặt lại `acknowledgedFrom`. Sửa thành “Ghi danh lại theo P17. Runbook phải bảo đảm dừng thu và xác nhận lại để tạo mốc mới, kiểm `acceptFromAt` trước gửi và kiểm không gửi usage trong kỳ khóa.” |
| C-08 | **Required** | §3.1. SPEC:58–65 | `credential.dto.ts:14` có cả `AI_COLLECTOR` và `BROWSER_EXTENSION`. `device-session.controller.ts:25` không kiểm loại. `ai-usage.controller.ts:49–70` và `device-authentication.guard.ts:64–65` trả `403 DEVICE.WRONG_COLLECTOR_KIND`. Sửa thành “Xử lý sai loại credential bằng DENY, mã 2, giữ credential để IT kiểm tra. Quy định cách xác nhận mã dành cho AI trước khi cấp quyền đọc vì DTO phiên không trả loại.” |
| C-09 | **Required** | §3.1, §3.3. SPEC:52,58,63,129–133 | `be_credential.load:59–68` đang gộp lỗi đọc/JSON thành `credential_missing` và chuyển token sai kiểu thành chuỗi rỗng. Sửa thành “Phân biệt tệp không tồn tại, credential đang chờ nhận token, tệp sai schema và lỗi I/O. Chỉ trường hợp chờ hợp lệ được phép dùng lại `install_key`.” |
| C-10 | **Required** | §3.4. SPEC:159 | `ai-usage.dto.ts:43–54` yêu cầu `reasonCode` thuộc enum bốn giá trị hoặc `null`. Kiểm `isinstance(..., str)` chưa đủ. Sửa thành “`REJECTED` bắt buộc một trong `OUTSIDE_WINDOW`, `NOT_IN_ALLOWLIST`, `FUTURE_GENERATED_AT`, `INVALID_COVERAGE`. Hai outcome còn lại bắt buộc có trường `reasonCode = null`.” |
| C-11 | **Required** | §3.4. SPEC:157–158 | `be_batch.py:33–39` lấy cả ngày chứa `until`. `validation.py:385–389,402–403` và `store.py:82–85` nhận sự kiện đúng `until`. Sửa thành “Áp dụng `[since, until)` xuyên bộ đọc và dựng ngày. Không tạo ngày mới khi `until` đúng 00:00. Kiểm cả sự kiện bằng `since` và bằng `until`.” |
| C-12 | **Required** | §3.4. SPEC:62,184 | `failure_of:27–40` gọi `be_credential.forget`, tại `be_credential.py:75–81` xóa cả credential và checkpoint. Dòng 184 lại giữ checkpoint lô trước cho 401. Sửa thành “Phân biệt giữ kết quả trong bộ nhớ để báo người dùng với checkpoint bền vững. Chốt riêng hành vi checkpoint khi `REVOKED/EXPIRED`, bảo đảm lần ghi danh mới không dùng lại.” |

**Mâu thuẫn P17 đặc biệt quan trọng.** `credential-session.policy.ts:25–35` tính `acceptFromAt` từ `acknowledgedFrom` của registration và giới hạn sáu tháng. `registry.repo.ts:330–345` cho thấy chính thao tác dừng thu rồi xác nhận lại mới tạo được mốc mới. Chỉ cấp mã ghi danh mới không tự tạo mốc này.

### Những chi tiết đã xác minh đúng

| Nội dung | Bằng chứng |
|---|---|
| Ba tool key và chỉ Antigravity `agy-cli` được gửi | `be_batch.py:10–20`, `allowlist.policy.ts:4–9` |
| Cấu trúc phiên gồm `timezone`, `acceptFromAt`, `acceptUntilAt`, `allowlist.entries` | `credential-session.dto.ts:9–24` |
| Mã thoát hiện tại `0, 2, 3, 4, 5, 6` | `be_uploader.py:3–15,27–40` |
| Mã 401 revoked, expired, invalid và hai mã 403 stopped, not acknowledged | `credential.http-errors.ts:52–58`, `intake-gate.http-errors.ts:28–37` |
| BE cho tối đa 14 ngày mỗi request, mỗi ngày 1–10 công cụ, không trùng | `ai-usage.dto.ts:16–39`. Giới hạn 7 ngày của SPEC phù hợp D21-9 |
| BE từ chối ngày có `COVERED` ngoài cửa sổ trọn ngày hoặc `NOT_OBSERVABLE` kèm số dương | `ai-usage-day.policy.ts:65–84` |
| `generatedAt` vượt đồng hồ BE hơn 5 phút bị từ chối | `ai-usage-day.policy.ts:8,64–71` |
| Hai câu HTML cần thay đúng tại dòng đã chỉ | `report_html.py:1921,1945` |
| `FakeBe` đã hỗ trợ callback nhận request | `tests/be_fake.py:16,29–39` |
| Các tệp hướng dẫn và `scripts/build_desktop.py` tồn tại | Đã kiểm cây Git Tool tại SHA yêu cầu |

## 2.4. Làn B — `appeared`, `inCollector`, `chainEvidenceOf`

Đã đối chiếu các nơi sử dụng trong mã production.

| Vị trí | Hành vi đã kiểm |
|---|---|
| `usage-evidence.repo.ts:200–218` | Chỉ đọc `COVERED/PARTIAL`, `active = responses > 0` |
| `usage-evidence.repo.ts:223–234` | Coverage collector là khoảng min–max của cả ứng dụng |
| `usage-evidence.service.ts:149–173` | Lọc nhân viên theo `appeared`, hiện đặt `observed.length > 0` |
| `usage-evidence.service.ts:93–111` | Vendor giữ `appeared = own.length > 0`, `MEMBER_LIST` không tạo `lastAuthOnlyDate` |
| `usage-assessment.policy.ts:175–190` | `personEvidenceOf` gộp `appeared`, `inCollector`, ngày hoạt động và tín hiệu khác |
| `usage-assessment.policy.ts:199–219` | `chainEvidenceOf` hiện dùng `since.appeared` và `since.inCollector`, đúng lỗi SPEC mô tả |
| `usage-rules-seat.service.ts:121–138,239–246` | Dùng `appeared` cho gate và phân loại G3/G4 |
| `usage-gates.policy.ts:119–131` | `OPEN` có hai nhánh chặn độc lập, gồm cả nhánh candidate |
| `confidence.policy.ts:41,105` | `inCollector` được chuyển thành `usesCollector` để hạ confidence |
| `usage-negation.service.ts:69–82` | Phủ định dựa trên `activeDates` đã lọc theo `usableOn` |

**Hai thay đổi tại §4.1 đúng hướng và đều cần thiết.** Chỉ thay `employeeOfCollector` sẽ không xử lý đầy đủ trường hợp đã thu hồi rồi cấp lại seat.

| ID | Mức | Mục, tệp:dòng | Vấn đề và câu sửa |
|---|---|---|---|
| C-13 | **Required** | §4.1. SPEC:204–208 | `devices.api.ts:123–131` và `registry.policy.ts:30–37` quy định `validUntil` loại trừ ngày kết thúc. `usage-evidence.service.ts:165–166` hiện dùng `<=`. Đây là lệch có sẵn ngay tại hàm 5A sửa, ảnh hưởng bằng chứng ngày đổi người. Sửa thành “Đối chiếu và thống nhất biên ngày holder với `[validFrom, validUntil)`. Thêm VD bàn giao cùng ngày và kiểm dữ liệu trước/sau mốc trên đúng registration.” |
| C-14 | **Required** | §4.2. SPEC:213–216 | `usage.module.ts:140,161,180`, `optimization.module.ts:51,123` và `ai-usage-batch.service.spec.ts:29–49` cho thấy cần provider, export và sửa constructor giả đồng thời. Sửa thành “Đăng ký và export `CollectorUsageListeners` tại `UsageModule`, inject vào `AiUsageBatchService`, đăng ký listener có `binds` tại `OptimizationModule`, cập nhật fixture trong cùng mốc.” |
| C-15 | **Required** | §4.2. SPEC:214–216 | `ghost-seat.repo.ts:314–324` hiện lấy toàn ứng dụng. `DevicesApi.registrationHolders` có thể trả danh sách rỗng. Sửa thành “Không truyền `employeeIds` thì giữ hành vi vendor. Truyền `[]` thì không xét và không khóa ai. Lọc employee ngay trong truy vấn trước khi xây dựng tập ID cần khóa.” |

Việc tách `CollectorUsageListeners` khỏi `UsageImportListeners` là hợp lý. `vendor-account-review-import.listener.ts:15–26` thực sự đăng ký trên điểm mở rộng của import hãng.

**Kết luận Codebase-details:** T chưa sẵn sàng, B chưa sẵn sàng.

---

# Vai 3 — Implementation readiness

## 3.1. Khả năng giao từng gói

| Gói | Kết luận | Mức và bằng chứng | Nội dung cần bổ sung |
|---|---|---|---|
| T0 | Chưa sẵn sàng | **Required.** SPEC:313. `tests/test_be_uploader.py:65–67,124–133,169–174` đang kỳ vọng một biên nhận cho ba ngày. `tests/test_desktop_integration.py:164,174–178` cấu hình Claude, allowlist Codex và trả `results=[]`. | Dùng helper receipt động dưới dạng tùy chọn. Sửa fixture nguồn khớp allowlist tại T0. Chuyển kỳ vọng số biên nhận và ca thành công sang hợp đồng đầy đủ cùng T2. |
| T1a | Chưa sẵn sàng | **Critical.** SPEC:52,71–94,314. Thiếu cách xác định B trên các lệnh không có `--state`. `_login` xảy ra trước điểm B. `verify_now` cần xử lý lệch ID nhưng wipe thuộc T1c. | Đưa hợp đồng liên kết R/B, kiểm ID và hành vi DENY khi chưa dọn được vào T1a. Tách kiểm login khỏi kiểm version và tách thu khỏi render ngay tại T1a. |
| T1b | Chưa sẵn sàng | **Required.** SPEC:100–112,315. `desktop_accounts.py:151–171,217–241`, `desktop.py:100–114` vẫn yêu cầu account ready. `desktop_errors.py:4–26` chưa nhận `codex_quota_missing`. | Tách thiếu quota với lỗi xác thực. Cho qua riêng tình huống thiếu quota ở UI và worker, đăng ký mã mới vào danh sách lỗi an toàn, giữ chặn các lỗi khác. Tách consent cài CLI khỏi telemetry. |
| T1c | Chưa sẵn sàng | **Critical.** SPEC:116–152,316. Các lỗi D-02 đến D-06 và C-01 đến C-07. | Hoàn thiện vòng đời dọn, phục hồi sau lỗi, xử lý credential cũ và UI ghi danh/gỡ ghi danh. Kiểm lại từ cả CLI lẫn tray. |
| T2 | Chưa sẵn sàng | **Critical.** SPEC:157–184,317. Chưa giải quyết ghi đè số dương, retry 413, mất biên nhận, biên `until` và đường truyền mã 7. | Đặt checkpoint, retry, kết quả và render sau POST trong cùng hợp đồng lượt gửi. Ghi phụ thuộc T1c cho vòng đời `enrollmentId` và checkpoint. |
| T3 | Chưa sẵn sàng | **Critical.** SPEC:188–198,318. `desktop.py:67–81,95–114` chạy setup khi còn pending. `desktop_requests.py:27–53` cho phép gộp refresh và upload. | Xác định thứ tự xác nhận trước mọi đọc tài khoản, tập công cụ thực tế của từng lượt, xử lý yêu cầu được gộp, hủy grant và lưu kết quả cuối. |
| B | Chưa sẵn sàng | **Required.** SPEC:204–217,319. Cần đóng D-13 đến D-15, C-13 đến C-15 và bổ sung VD/MUT dưới đây. | Hoàn thiện khóa toàn cục, đồng bộ với quét tuần, wiring, fixture và kiểm đột biến theo đúng tầng. |

## 3.2. VD chưa dựng đúng hoặc chưa chứng minh được kỳ vọng

| ID | Mức | VD, tệp:dòng | Vấn đề | Câu sửa cụ thể |
|---|---|---|---|---|
| R-01 | **Critical** | VD-3, VD-6, VD-19. SPEC:80,190–196,230,235,260 | `desktop_worker.py:532–544` gọi `_refresh_once` trong callback thu, trước POST tại `be_uploader.py:197,206`. Nếu chờ T3 mới sửa render, VD-3 tại T2 sẽ đỏ. | “T1a tách đặt chỗ báo cáo, thu snapshot và render. T2 chỉ render sau khi có kết quả. Lỗi trước thu không HTML. 401/403 bỏ snapshot. 503 sau thu có thể render từ snapshot khi quyền vẫn hợp lệ theo VD-19.” |
| R-02 | **Required** | VD-5b, VD-6b, VD-25. SPEC:72–74,233,236,269 | Chưa kiểm cache đúng tuổi thực sau lùi giờ, khởi động lại hoặc tray không chạy. Không có tray thì không có poll 5 phút. | “VD-25 kiểm riêng tray hoạt động và BE phản hồi trong nhịp 5 phút, tray không hoạt động hoặc offline thì cache hết hiệu lực tối đa 15 phút. Thêm ca lùi giờ, khởi động lại và phản hồi cũ.” |
| R-03 | **Required** | VD-8d. SPEC:243 | `credential-enrollment.service.ts:108–110,141–147` chỉ cho phát lại khi mã còn hạn, credential chưa bị thu hồi và secret chưa dùng. `credential.policy.ts:5` cho mã 24 giờ. | “VD-8d nhập lại cùng mã, cùng máy chủ, cùng key trước khi mã hết hạn và chưa sử dụng credential. Kiểm cùng credential được cấp lại secret. Thêm biến thể mã đã hết hạn.” |
| R-04 | **Required** | VD-14, VD-14b, VD-16c. SPEC:251–252,257 | `credential-session.policy.ts:25–35` chỉ trả `acceptUntilAt` khác null khi `COLLECTION_STOPPED`. Fixture đang dùng một phiên ACTIVE không xảy ra trên BE thật. | “Đặt đồng hồ riêng 22/12 00:00, `acceptFromAt=19/12 00:00`, `acceptUntilAt=null`, cửa sổ chỉ gồm 19–21/12. Ca biên khác null để kiểm hàm thuần riêng.” |
| R-05 | **Required** | VD-15, VD-17, VD-18. SPEC:253,258–259 | Tray có thể chạy kiểm tài khoản cho toàn bộ `self.agents` trước khi người dùng đồng ý gửi. Lọc `sources` sẽ không bắt được quá trình này. | “Spy cả `_login`, `check_codex`, `check_claude`, `check_agy`, retention, snapshot, Enterprise và thao tác mở lịch sử. Chưa đồng ý Claude thì không chạy bất kỳ probe Claude nào phục vụ lượt gửi đó.” |
| R-06 | **Required** | VD-16b, VD-16c. SPEC:256–257 | `be_batch.py:42–58,70–81` phân biệt nguồn lỗi và bỏ `missing-store`. Bảng P13 chưa nói kho không tồn tại hoặc mọi nguồn biến mất. | “Nêu kết quả riêng cho `missing-store`, `refused`, `error`, `deferred`, thiếu tổng token và trường hợp không còn nguồn nào. Kiểm `missingDays` ngay cả khi không dựng được `days[]` để POST.” |
| R-07 | **Required** | VD-6, VD-14, VD-16c, VD-19. SPEC:175–184 | `__main__.py:150–153` trả 0 nếu uploader trả bình thường. `desktop_worker.py:243–255` coi mọi mã khác 0 là thất bại. `desktop.py:125–131` quy kết quả về 0/2. `desktop_requests.py:139–142,279–282` bỏ mảng ngày. | “Quy định hợp đồng kết quả xuyên CLI → worker → tray → broker → lịch, giữ mã 6 và 7, truyền `result`, `days`, `missingDays` đã kiểm. Kiểm cả trường hợp client ngừng chờ và đọc lại kết quả đã lưu.” |
| R-08 | **Required** | VD-20, VD-21. SPEC:221,261–264 | `usage-gates.policy.ts:124–131` chặn độc lập khi E có trong `candidateEmployeeIds`. `usage-rules-seat.service.ts:237–246` còn có coverage gate. | “Fixture đặt seat PERSONAL, không gate loại trừ, ngưỡng 30/60/90 và nguồn hãng đủ khả năng kết luận. VD-21 dùng danh tính OPEN có `candidateEmployeeIds=[]` để buộc đi qua nhánh `!appeared`.” |
| R-09 | **Required** | VD-22, VD-22b. SPEC:265–266 | `usage-negation.service.ts:47–55` đóng với lý do `NEGATED` hoặc gắn cờ. Fixture chưa đặt rõ nguồn mapping, registration, thời điểm xác nhận và trạng thái cụ thể. | “Dựng registration của E, `acceptFromAt` trước 10/12, allowlist đúng ứng dụng, khóa thời gian BE. VD-22 kiểm `state=CLOSED`, `closeReason=NEGATED` trước khi thả khóa F. VD-22b kiểm giữ `RECLAIM_DECIDED` và cờ ngày 10/12.” |
| R-10 | **Required** | VD-23, VD-24. SPEC:267–268 | `ai-usage-batch.service.spec.ts:31` mặc định `changed` rỗng. VD-24 chưa phân biệt lỗi trong một ứng dụng và lỗi sau khi xử lý nhiều ứng dụng. | “VD-23 tách batch có `changed` thật nhưng 0 response và batch dương gửi lại `UNCHANGED`. VD-24 gây lỗi sau một lần ghi DB thật bên trong savepoint, kiểm rollback chính xác và kiểm các ứng dụng còn lại.” |

### Kiểm lại số ngày và lô

Đã tính lại trong bộ nhớ với mốc thời gian của SPEC.

| VD | Kết quả | Đánh giá |
|---|---|---|
| VD-10 | 11–17/12 và 18–22/12 | Đúng, 7 + 5 |
| VD-11(a) | 09–15/12 và 16–22/12 | Đúng, 7 + 7 |
| VD-11(b) | 17–22/12 | Đúng, 6 ngày, cần kiểm cận dưới 07:00 |
| VD-12(a) | 18–22/12 | Đúng, 5 ngày |
| VD-12(b) | 18–23/12 | Đúng, 6 ngày |
| VD-12b | Claude 09–22/12, Codex 21–22/12 | Đúng nếu checkpoint tách từng công cụ và ngày |
| VD-14/14b | 19–21/12 | Số học đúng, fixture phiên cần sửa |

## 3.3. Đột biến mà VD hiện tại có thể không bắt

Đây là đánh giá sức phân biệt của VD bằng phân tích tĩnh và mô phỏng logic trong bộ nhớ. Chưa chạy mutation test trên implementation.

| MUT | Mức | Vấn đề và bằng chứng | Câu sửa cụ thể |
|---|---|---|---|
| **MUT-14 → VD-20** | **Critical** | SPEC:204–207,261,301. Sau khi sửa đúng `chainEvidenceOf`, khôi phục riêng `employeeOfCollector.appeared = observed.length > 0` vẫn cho chuỗi `appeared=false`, `activeDates=[]` và vẫn G3. Đã kiểm lại logic này. | “VD-20 phải kiểm trực tiếp `UsageEvidenceService.evidenceFor`: nguồn COLLECTOR còn coverage nhưng `employees` không có E, sau đó mới kiểm G3.” |
| MUT-1 → VD-1 | Required | SPEC:275. Nếu `_account_block`, `guarded_accounts_check` hoặc `local-report` vẫn còn cổng riêng, bỏ cổng `refresh_main` có thể không thay đổi kết quả cuối. | “Kiểm `verify_now` được gọi tại `refresh_main` trước mọi account callback. Dùng callback giả có spy, không để cổng tầng sau che đột biến.” |
| MUT-2 → VD-3, VD-6 | Required | SPEC:276. Nếu “khôi phục khi BE từ chối” chỉ tác động 403 thì VD-6 lỗi mạng không nhất thiết đỏ. | “Tách đột biến khôi phục fallback khi 403 và khi lỗi mạng, hoặc mô tả rõ khôi phục toàn bộ nhánh `if not observed`.” |
| MUT-8b → VD-8b | Required | SPEC:287. Bỏ bước 1 và coi mọi 401 là thu hồi là hai đột biến khác nhau. Đột biến thứ hai không tác động phiên hợp lệ. | “Tách MUT-8b1 bỏ bước kiểm token, MUT-8b2 coi INVALID là REVOKED. Gắn VD-8b(a), (b), (c) theo đúng từng đột biến.” |
| MUT-10d → VD-10, VD-11(b) | Required | `report.py:276–288` tự hạ coverage khi cửa sổ không trọn ngày. Bỏ bước hạ ở `build_days` có thể vẫn qua VD-10 nếu fixture đã trả `partial`. | “Tiêm model nguồn báo `full` ở cả ngày đầu giữa ngày và hôm nay chưa kết thúc. Assert payload thực tế bị hạ `PARTIAL`.” |
| MUT-11 → VD-13 | Required | SPEC:250,296. Ca trùng ngày nhưng tổng số phần tử cũng sai sẽ bị bộ kiểm số lượng bắt. | “Gửi ba ngày A/B/C, trả ba kết quả A/A/C. Kiểm `bad_receipt` và checkpoint không đổi. Thêm A/B/D để kiểm ngày lạ.” |
| MUT-15b → VD-22 | Required | SPEC:265,305. Kiểm trạng thái cuối F chỉ chứng minh không sửa F. Cần chứng minh không lấy khóa F và không nuốt lỗi khóa trong savepoint. | “Giữ khóa F bằng giao dịch thứ hai, kiểm batch hoàn tất và E bị đóng trước khi thả F, đồng thời kiểm tập ID truyền vào thao tác khóa.” |
| MUT-16 → VD-23 | Required | Nếu mock `changed` luôn rỗng, bỏ điều kiện `responses > 0` vẫn không phát sự kiện. | “Thiết lập `changed` chứa đúng `CODEX\|2026-12-10` với 0 response. Thêm ca `UNCHANGED` có số dương.” |
| MUT-17 → VD-24 | Required | Nếu lỗi xảy ra trước khi luật thực hiện bất kỳ ghi DB nào thì khó chứng minh savepoint có hoàn tác. | “Tạo thay đổi thật trong luật rồi ném lỗi. Kiểm batch commit, phần thay đổi của luật biến mất và logger được gọi.” |

### Các đột biến cần bổ sung

Theo yêu cầu bảo vệ quyền thu và thu hồi, nên thêm trực tiếp vào §6.

| Đột biến đề xuất | VD phải bắt |
|---|---|
| Bỏ đối chiếu `enrollmentId` khi callback đã qua cổng nhưng chưa ghi | VD-8e mở rộng với callback chạy xen kẽ |
| Cho poll `ACTIVE` cũ ghi đè `STOPPED` | VD-6b mở rộng với hai phản hồi đảo thứ tự |
| Dùng lại grant của A sau khi B ghi danh | VD-8/VD-25 |
| Bỏ xóa `desktop-setup.json`, báo cáo tùy chỉnh hoặc tệp tạm credential | VD-8/VD-9 |
| Gửi lại số 0 sau khi đã nhận số dương và log bị mất | VD mới cho D-09 |
| Bỏ kiểm checkpoint riêng từng nửa 413 | VD mới cho D-10 |
| Bật lại POST status snapshot | VD-15b |
| Dùng `inCollector` của toàn lịch sử thay cho chuỗi mới | VD-20b |
| Khóa khuyến nghị theo ứng dụng thay vì thứ tự ID toàn cục | VD-22 mở rộng hai ứng dụng |
| Coi `employeeIds=[]` là không giới hạn nhân viên | VD mới của listener |

## 3.4. Hai prompt giao Neon

| ID | Mức | Tệp:dòng | Vấn đề và câu sửa |
|---|---|---|---|
| R-11 | **Required** | `PROMPT-NEON-B.md:5,19,25` | Prompt còn chấp nhận SPEC 0.2. Sửa thành “Đọc đúng bản SPEC đã duyệt từ 0.3 trở lên, gồm §4–7. Chạy CI với `gh workflow run ci.yml --ref feat/5a-b-collector-evidence` và kiểm `headSha` đúng SHA mã cuối.” |
| R-12 | **Required** | `PROMPT-NEON-T.md:19,27–29,42` | Khối luật yêu cầu tên test bắt đầu bằng mã VD. `unittest discover` của Python cần tên method bắt đầu `test`, còn dấu `-` không hợp lệ trong identifier. Giữ nguyên khối luật cứng và thêm quy ước áp dụng “Tên method `test_VD_5b_...`, tên hiển thị hoặc docstring mở bằng `VD-5b`.” |
| R-13 | **Required** | `PROMPT-NEON-T.md:23,27`, `tests/test_desktop_frozen.py:35,363,550–584` | Test EXE bị skip nếu thiếu `AI_COLLECTOR_DESKTOP_ZIP`. Hiện còn kỳ vọng tự bật telemetry, tạo HTML khi upload lỗi và tự logout. Build thành công chưa kiểm được các hành vi này. | 
| | | | Bổ sung “Cập nhật fixture frozen theo từng mốc thay đổi, ghi số test skipped. Chuẩn bị lệnh và ZIP để Owner chạy test EXE tại T1c và T3 trên hồ sơ tổng hợp.” |
| R-14 | **Required** | `PROMPT-NEON-T.md:5,9–11`, `PROMPT-NEON-B.md:5,9` | Trên BE SHA được giao, `docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md:1–5` vẫn là **0.1**. Scratchpad 0.3 cũng đang ghi chưa giao. Giữ điều kiện chặn hiện tại, chỉ giao sau khi bản sửa được duyệt và có trên ref chính thức. |

Khối GAP bắt buộc của cả hai prompt đã đối chiếu với `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md:6–16`, khớp sau khi thay biến theo gói.

**Kết luận Implementation readiness:** Cả hai làn đều chưa đủ điều kiện giao. Riêng làn B, MUT-14 đã đủ để bác bỏ kết luận sẵn sàng ngay cả khi chưa xét tranh chấp khóa.

---

# Tổng hợp điều phối

## Những điểm bản 0.3 đã xử lý được từ vòng nhẹ

- Checkpoint đã chuyển từ một mốc chung sang từng cặp công cụ và ngày.
- Đã tách lỗi mạng của lượt chủ động với thời hạn tin cache của bộ ghi nền.
- Đã phân biệt `INVALID` với `REVOKED/EXPIRED` ở quy trình ghi danh.
- Đã quy định hạ coverage tại biên cửa sổ.
- Đã phân biệt đồng ý một lượt với đồng ý tự gửi.
- Đã đưa kiểm khóa F vào VD-22 và kiểm kết quả MF-5 vào VD-25.
- Đã tách T0 khỏi thay đổi kỳ vọng hành vi và xác định ba PR.

Những thay đổi này nên giữ.

## Thứ tự sửa đề nghị cho bản tiếp theo

| Ưu tiên | Việc cần hoàn tất |
|---|---|
| 1 | Chốt liên kết R/B, quyền sở hữu dữ liệu, khóa liên tiến trình, phục hồi wipe và thời gian hiệu lực của quyền thu. |
| 2 | Bổ sung các đường đọc/ghi còn lọt, danh sách xóa, giới hạn dữ liệu người cũ và mốc `acceptFromAt` sau khóa nhân sự. |
| 3 | Chốt quy trình thu một lần, gửi, xử lý mất phản hồi, 413, checkpoint, render và kết quả xuyên tray/CLI/lịch. |
| 4 | Chốt khóa toàn cục làn B, cạnh tranh với quét tuần, phạm vi savepoint và wiring listener. |
| 5 | Sửa fixture, VD và MUT, đặc biệt MUT-14. Đồng bộ hai prompt rồi chạy readiness xác nhận hẹp. |

Không cần mở lại bảy quyết định Owner đã giao. Các sửa đổi trên nhằm bảo đảm thực hiện trọn những quyết định đó theo D22-13.

## Phần chưa kiểm

- Chưa chạy Tool, Python unittest, build EXE, hook, OTel, lịch Windows, PostgreSQL, Jest, CI hoặc VD-25 thực tế.
- Chưa chạy đột biến trên implementation. Các kết luận về cạnh tranh, mất điện và khả năng MUT sống dựa trên mã, SPEC và mô phỏng logic trong bộ nhớ.
- Không gọi mạng, không chạy reviewer khác hãng, không sử dụng hồ sơ AI thật, không ghi tệp, commit hoặc push.

**LÀN T: CHƯA SẴN SÀNG; LÀN B: CHƯA SẴN SÀNG**
