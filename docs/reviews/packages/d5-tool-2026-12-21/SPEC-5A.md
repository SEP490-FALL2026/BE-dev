# SPEC Đợt 5A — Tool ↔ BE chạy đầu–cuối cho MF-5 bằng dữ liệu theo máy — bản 0.2 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.2 — mọi câu hỏi nghiệp vụ đã chốt; chờ EGM (`D22-10`).** Chưa giao coder. Coder: **Neon**, sau làn S Đợt 4 (`D22-16`). |
| Phạm vi | `D21-16`: 5A = kênh theo máy; 5B (kênh theo tài khoản AI) chỉ nghiên cứu. **Giữ nguyên hợp đồng API** (`POST /device-enrollments`, `GET /device-session`, `POST /device-session/rotations`, `POST /ai-usage-batches`, `POST /ai-tool-status-snapshots`); không thêm email / workspace / creator / session vào payload. Không migration DB |
| Căn cứ | Owner `D21-9`, `D22-15`, `D22-16`, `D22-25`, `D22-26`; `QĐ-101c`, `QĐ-119b`, `QĐ-74`, `QĐ-131h`, `QĐ-131i`, `QĐ-131l`; nghiên cứu `research/01-research-astra.md`, `research/02-tool-flows-astra.md` |
| Mã đối chiếu | Tool-SEP `origin/main` `8d6283879917bfb5762a82c20b37335b99b05891`; BE `origin/dev` `b254d92d6ec6ecceeecc7bb10ae0ea92dcb847d4` |
| Repo | Làn **T** (Tool-SEP, Python; repo **không có CI**, kiểm bằng lệnh ở §7) và làn **B** (BE: `usage`, `optimization`) |
| Vùng nhạy cảm | Quyền thu dữ liệu nhân viên, credential, xóa dữ liệu, kết luận thu hồi seat (MF-5). SPEC đọc được hai nghĩa ⟹ ghi GAP, dừng task đó |

## 1. Hành vi đã chốt

| # | Vấn đề | Luật 5A | Nguồn |
| --- | --- | --- | --- |
| P1 | Phạm vi | 5A + 5B nghiên cứu | `D21-9` |
| P2 | Máy bị dừng | Dừng **cả thu và gửi**, mọi đường qua một cổng quyền thu | `D21-9` |
| P3 | Mất BE | Không thu khi không xác minh được phiên; có mạng thì gửi bù tối đa **14 ngày**, mỗi request **≤ 7 ngày** | `D21-9` |
| P4 | Hook Antigravity, OTel Claude | Giữ, thêm cổng **trước khi ghi** | `D21-9` |
| P5 | `codex logout` | Hỏi trước; không tự logout | `D21-9` |
| P6 | Lịch sử chung CLI / extension / Desktop | Thu cả, ghi rõ trong thông báo | `D21-9` |
| P7 | Ngày 0 response | Không tính "đã xuất hiện" | `D21-9` |
| P9 | Lịch 17:00 | Hỏi từng lượt; người dùng chọn tự gửi một lần ⟹ từ đó tự gửi | `D21-9` |
| P10 | Đổi người giữ máy | Bắt buộc xóa credential + dữ liệu của người cũ trong Tool **trước khi** người mới ghi danh | `D21-9` |
| P11 | Dùng lại sau khuyến nghị thu hồi | BE kiểm lại ngay khi nhận dữ liệu collector mới | `D21-9` |
| P12 | Trạng thái đăng nhập / quota | **Không gửi** ở 5A; chỉ gửi usage | `D22-15` Q6 |
| P13 | Một công cụ có nguồn tốt và nguồn lỗi cùng ngày | Giữ số dương, ngày `PARTIAL` | `D22-15` Q7 |
| P14 | Log gốc đã mất | Dựng lại từ log còn lại; báo rõ ngày thiếu | `D22-15` Q8 |
| P15 | Gỡ cài đặt | Xóa credential + dữ liệu Tool | `D22-15` Q10b |
| P16 | Tool tự cài CLI / startup / hook / OTel / lịch | Hỏi theo **từng nhóm** | `D22-15` Q11 |
| P17 | BE trả `REVOKED` khi khóa nhân sự tạm | Ghi danh lại; có runbook IT | `D22-15` Q12 |
| P18 | Độ trễ dừng của bộ ghi chạy nền | Hỏi BE **mỗi 5 phút**; kết quả tin **tối đa 15 phút** | `D22-25` |
| P19 | Máy chưa ghi danh / chưa xác nhận | **Chặn mọi đường đọc lịch sử thật**; chỉ chuẩn bị, ghi danh, xem báo cáo mẫu (dữ liệu giả) | `D22-26` |

## 2. Thuật ngữ

| Tên | Nghĩa |
| --- | --- |
| `R` | Thư mục `.runtime` của bản cài (`runtime.runtime_root()`) |
| `B` | Thư mục `--state` chứa credential BE. `R` và `B` có thể ở hai nơi |
| Cổng quyền thu | Module mới `ai_collector/collection_policy.py`. Mọi đường đọc lịch sử AI, đọc tài khoản, ghi ledger hay tạo báo cáo từ dữ liệu thật phải hỏi cổng **trước** |
| Lần ghi danh | Mã ngẫu nhiên `enrollmentId` (uuid4 hex) Tool tạo khi ghi danh thành công. Xoay token giữ nguyên |
| Công cụ được phép | Các mục `kind = AI_TOOL` trong `allowlist` của phiên, đổi sang nguồn Tool: `CLAUDE_CODE` → `claude`; `CODEX` → `codex`; `ANTIGRAVITY_CLI` → `antigravity` store `agy-cli` (`be_batch.BE_TOOL_KEYS`) |
| Dữ liệu dẫn xuất | Mọi tệp Tool tạo từ dữ liệu nhân viên (danh sách §3.3). **Không** gồm lịch sử gốc do ứng dụng AI quản lý |

## 3. Làn T — Tool-SEP

### 3.1. Cổng quyền thu (gói T1)

**Tệp trạng thái** `R/collection-state.json`, ghi nguyên tử (mẫu `be_credential._write_atomic`):
`{schema: 1, stateDir, enrollmentId, state, verifiedAt, allowedTools: [...], timezone, acceptFromAt, autoSend}`.
Credential ở `B` thêm trường `enrollment_id`. Thiếu tệp, đọc lỗi, sai `schema` ⟹ `DENY`.

**Trạng thái**

| `state` | Khi | Cổng |
| --- | --- | --- |
| `NOT_ENROLLED` | không credential, hoặc không có token | `DENY` |
| `AWAITING_ACKNOWLEDGEMENT` | phiên trả giá trị này, hoặc 403 `DEVICE.NOT_ACKNOWLEDGED` | `DENY` |
| `ACTIVE` | `GET /device-session` trả `ACTIVE` | `ALLOW` cho công cụ được phép |
| `STOPPED` | phiên trả `COLLECTION_STOPPED`, hoặc 403 `DEVICE.COLLECTION_STOPPED` | `DENY`; giữ credential; còn nguyên sau khởi động lại |
| `REVOKED` | 401 `DEVICE.CREDENTIAL_REVOKED` / `_EXPIRED` | `DENY`; xóa credential như `failure_of` hiện nay; yêu cầu ghi danh lại |
| `INVALID` | 401 khác, hoặc tệp credential hỏng | `DENY`; hướng dẫn gọi IT |

`OFFLINE` **không** là trạng thái lưu: khi hỏi BE lỗi mạng / 429 / 5xx, giữ nguyên `state` và `verifiedAt` cũ. Vì vậy `STOPPED` không bao giờ mất khi mất mạng, và `ACTIVE` tự hết hiệu lực sau 15 phút.

**Hai mức kiểm**

| Mức | Dùng ở | Quy tắc |
| --- | --- | --- |
| **Trực tiếp** `verify_now()` | đầu mọi lượt chạy: đọc tài khoản, cập nhật báo cáo, gửi, lệnh CLI đọc dữ liệu thật | Gọi `GET /device-session` rồi ghi tệp trạng thái. `ALLOW` chỉ khi **chính lần gọi này** trả `ACTIVE`; lỗi mạng ⟹ `DENY` lượt này (P3) |
| **Nhanh** `check_cached(tool)` | callback hook, statusLine, watcher, bộ nhận OTel; và ngay trước khi ghi HTML | Chỉ đọc tệp. `ALLOW` khi `state = ACTIVE`, `tool` thuộc `allowedTools`, và `0 ≤ giờ hiện tại − verifiedAt ≤ 15 phút`. `verifiedAt` ở tương lai ⟹ `DENY` |

App khay gọi `verify_now()` khi mở và mỗi **5 phút** với `state` ∈ {`ACTIVE`, `AWAITING_ACKNOWLEDGEMENT`, `STOPPED`}; ba trạng thái còn lại không gọi định kỳ. Không có biến môi trường hay cờ nào để bỏ qua cổng; test truyền phụ thuộc giả qua tham số hàm.

**Điểm gọi bắt buộc** (nghiên cứu `02` §4)

| Đường | Chỗ | Việc |
| --- | --- | --- |
| A | `desktop_worker.upload_main` | Bỏ `_refresh_once` sau khi BE từ chối hay lỗi mạng. Chỉ giữ khi `upload()` trả bình thường với `empty_window` (phiên vẫn `ACTIVE`). Khi bị từ chối: `reportExit = 0`, `report = null`, `uploadExit` = mã của uploader, không tệp HTML mới |
| B | `desktop_setup.setup_main` → `check_accounts`; `desktop_accounts.guarded_accounts_check` | `verify_now()` trước. `DENY` ⟹ bỏ qua đọc tài khoản, kết quả `accountsSkipped: true` kèm lý do, không coi là lỗi cài đặt |
| C | `desktop_worker.refresh_main` | `verify_now()` trước `_account_block` |
| D | `scripts/scheduled_upload.ps1` nhánh bản nguồn | Gọi lệnh mới `collection-check --state DIR` **trước** `run.cmd -NoOpen`; mã thoát khác 0 ⟹ dừng, không báo cáo |
| E | `scripts/agy_invocation_hook.py` | `check_cached("antigravity")` trước khi đọc transcript hay mở ledger; `DENY` ⟹ thoát 0, không ghi ledger, không ghi `hook.log` |
| F | `scripts/agy_cli_statusline.py` | Như E cho phần ghi; **vẫn chạy** statusLine cũ của người dùng (`--previous`) và trả đúng đầu ra của nó |
| G | `agy_account_usage._watch` | Kiểm mỗi vòng; `DENY` ⟹ không đọc tài khoản / transcript, chờ vòng sau |
| H | `claude_otel` `do_POST` | Sau khi xác thực token cục bộ và **trước** `ingest`: `DENY` ⟹ đọc bỏ thân request, trả **200** rỗng như khi thành công, không ghi SQLite (trả lỗi sẽ khiến Claude giữ lại và gửi lại sau) |
| I | `local-report` (ảnh chụp tài khoản, Claude Enterprise) | Nằm trong lượt đã qua `verify_now()`; chỉ chạy cho công cụ được phép |
| J | Lệnh CLI đọc dữ liệu thật: `local-report --config`, `provider-status`, `validate`, `canary`, `agy-census`, `antigravity-account-watch`, `run`, `once`, `doctor` phần đăng nhập | `verify_now()` trước; `DENY` ⟹ mã thoát theo bảng mã của `be_uploader` (chưa ghi danh: 2). `--demo` và lệnh gỡ cấu hình không cần cổng |
| K | Giữa lượt quét dài | `check_cached` ngay trước khi ghi HTML và trước mỗi lô gửi; `DENY` ⟹ bỏ kết quả đã quét, không ghi tệp |

Coder liệt kê trong PROGRESS **mọi** lệnh con của `__main__.py` và nhãn "qua cổng / không đọc dữ liệu thật". Có đường đọc nào ngoài bảng ⟹ thêm cổng và ghi GAP.

**Lọc nguồn trước khi đọc:** cấu hình báo cáo và cấu hình gửi chỉ giữ nguồn thuộc *công cụ được phép ∩ công cụ người dùng chọn*, lọc **trước** `collect_report_data`. Nguồn BE không quản lý (Gemini, Command Code, OpenCode, hub IDE của Antigravity) vì vậy không được mở khi chạy dữ liệu thật; lớp đọc và test của chúng giữ nguyên.

**Hiển thị:** `state` là `NOT_ENROLLED`, `REVOKED` hoặc `INVALID` ⟹ app khay không mở báo cáo thật cũ; nút xem báo cáo mở bản mẫu (`local-report --demo`).

### 3.2. Hỏi trước khi thay đổi máy (gói T1)

- **`codex logout` (P5):** `check_codex` không tự gọi. Thiếu cửa sổ quota ⟹ app khay hỏi *Đăng xuất Codex để đăng nhập lại?*. "Có" ⟹ logout một lần như hiện nay. "Không" ⟹ cảnh báo. `--check-only` và lịch nền: không hỏi, không logout, chỉ trả mã `codex_quota_missing`. Thiếu quota Codex **không** chặn lượt gửi usage.
- **Nhóm hỏi (P16)**, lưu `R/desktop-consents.json` `{enrollmentId, groups: {<nhóm>: {answer, at}}}`:

| Nhóm | Nội dung | Hỏi khi |
| --- | --- | --- |
| `INSTALL_CLI` | cài CLI còn thiếu | cần cài |
| `STARTUP` | khởi động cùng Windows | mở app lần đầu |
| `AGY_HOOKS` | hook + statusLine Antigravity | `ACTIVE` và có chọn Antigravity |
| `CLAUDE_TELEMETRY` | telemetry Claude | `ACTIVE` và có chọn Claude |
| `SCHEDULE` | lịch 17:00 | sau ghi danh |

  Mỗi nhóm hỏi **một lần** cho mỗi lần ghi danh; đổi được ở màn điều khiển. Chưa trả lời ⟹ coi là "không". "Không" với hook hoặc telemetry **đã cài từ bản cũ** ⟹ gỡ bằng hàm gỡ sẵn có. Tự sửa hook (`_tick_hooks`, `initialize_packaged_hooks`) chỉ chạy khi `AGY_HOOKS = có`.
- **Bản nguồn:** `setup.ps1` hỏi có / không cho nhóm nó thực hiện; chạy không tương tác ⟹ coi là "không", trừ khi truyền cờ rõ ràng cho nhóm đó. `-SkipSchedule` giữ nguyên nghĩa.

### 3.3. Ghi danh, đổi người giữ, gỡ (gói T1)

**Hàm xóa dùng chung** `wipe_derived_data(R)`, xóa trong `R`: `codex-account-snapshots.json`; `claude-account-usage.db`, `antigravity-account-usage.db`, `antigravity-invocation-usage.db` (kèm `-wal`, `-shm`, `-journal`, `.lock`); `antigravity-invocation-hook.log`; mọi `reports/*.html` (gồm bản hội thoại); `desktop-report-owned.json`, `desktop-state.json`, `desktop-requests/`, `scheduled-upload-status.json`, `desktop-account-policy.json`, `desktop-agents.json`, `desktop-consents.json`, `local-report.json`, `local-report-sensitive.json`, `.desktop-report-*.json`, `agy-hook-check.json`, `agy-statusline-health.json`, `desktop-hook-status.json`, `desktop.log*`; và `B/be-upload-state.json`. Giữ thông tin bản cài CLI, `usage-blocked.json`, sao lưu cấu hình hook. Trước khi xóa: giữ khóa `refresh_lease`, dừng bộ nhận OTel, gỡ hook / statusLine và telemetry bằng hàm gỡ sẵn có. **Không** xóa lịch sử gốc của ứng dụng AI.

**Ghi danh** (`be_uploader.enroll` và nút trên app khay):

1. `B` có token ⟹ `GET /device-session`:
   - trả được phiên (mọi `state`) ⟹ **từ chối** `already_enrolled`, không xóa gì: máy còn ghi danh hợp lệ; muốn ghi danh lại phải *Gỡ ghi danh* trước;
   - lỗi mạng / 429 / 5xx ⟹ dừng `retry_later`, không xóa gì;
   - 401 ⟹ đi tiếp (BE đã thu hồi đăng ký cũ, vd. đổi người giữ).
2. Ghi `state = NOT_ENROLLED` (đóng cổng), gọi `wipe_derived_data`. Lỗi ở **bất kỳ** mục nào ⟹ dừng `wipe_incomplete`, liệt kê mục còn lại, **không** gửi mã; lần sau làm lại từ đầu.
3. Lưu `install_key`: đã có credential **không** token ⟹ dùng lại key (lần trước mất phản hồi); ngược lại tạo key mới. Lưu trước khi gọi.
4. `POST /device-enrollments`. Mã sai ⟹ báo lỗi, vẫn `NOT_ENROLLED`, giữ key.
5. Thành công ⟹ lưu token và `enrollment_id` mới, rồi `verify_now()`.

Bước 1 bảo đảm gõ nhầm mã trên máy đang chạy tốt không làm mất ghi danh; bước 2 bảo đảm P10.

**Bản cài khác hoặc bản cũ:** `verify_now()` gặp `enrollmentId` trong `R` thiếu hoặc khác `enrollment_id` trong `B` (kể cả lần đầu chạy bản mới trên máy đã có dữ liệu cũ) ⟹ `wipe_derived_data`, rồi ghi `R/collection-state.json` theo `B`. Credential cũ chưa có `enrollment_id` ⟹ tạo và lưu.

**Gỡ ghi danh** (`be-forget`): `wipe_derived_data` + xóa credential, `state = NOT_ENROLLED`. Màn hình nhắc IT thu hồi trên hệ thống, vì credential phía BE còn hiệu lực tới khi IT thu hồi.

**Gỡ cài đặt (P15):** `desktop_uninstall.uninstall` luôn xóa dữ liệu; bỏ lựa chọn giữ dữ liệu ở giao diện. Đọc `stateDir` từ `R/collection-state.json` **trước** khi xóa `R`; xóa credential ở `B` khi `enrollment_id` khớp. Không khớp hoặc không đọc được ⟹ giữ nguyên và báo trong kết quả.

### 3.4. Gửi, biên nhận, gửi bù (gói T2)

- **Chỉ usage (P12):** `upload()` không dựng, không gửi `ai-tool-status-snapshots`; không có cờ nào bật lại. Cờ `--no-status` vẫn được nhận và không có tác dụng. `be_status.py` và test giữ nguyên cho đợt sau. Báo cáo HTML tại máy vẫn hiện quota như cũ.
- **Cửa sổ:** `since = max(acceptFromAt, 00:00 của (hôm nay − 13), 00:00 của (completeThrough + 1))`, `until = min(giờ hiện tại, acceptUntilAt)`, theo múi giờ của phiên. Thu **một** lần cho cả cửa sổ, chia lô ≤ 7 ngày theo thứ tự ngày tăng, gửi tuần tự, cùng `generatedAt`.
- **Biên nhận:** mỗi lô phải nhận đúng một kết quả cho mỗi ngày đã gửi, `outcome` thuộc ba giá trị của hợp đồng. Thiếu, thừa, trùng hoặc lạ ⟹ dừng lượt `bad_receipt`, checkpoint của lô đó không đổi. Lô bị 413 chia đôi: gộp hai biên nhận rồi kiểm như một lô.
- **Checkpoint** `B/be-upload-state.json`: `{enrollmentId, completeThrough, lastRunAt, lastResult}`, ghi nguyên tử **sau** biên nhận hợp lệ của từng lô. `completeThrough` = ngày lớn nhất `D` **trước hôm nay** sao cho mọi ngày trong cửa sổ tới `D` đều *đã xong*. *Đã xong* = `ACCEPTED`, `UNCHANGED`, hoặc `REJECTED` với `OUTSIDE_WINDOW` / `NOT_IN_ALLOWLIST` (gửi lại cũng không khác), hoặc ngày không có nguồn nào để gửi. **Chưa xong** = `FUTURE_GENERATED_AT`, `INVALID_COVERAGE`, hoặc ngày có công cụ `NOT_OBSERVABLE` do nguồn lỗi. `enrollmentId` khác hiện tại ⟹ bỏ checkpoint. Ngày đã xong không gửi lại, nên log bị xóa sau đó không ghi đè số đã nhận bằng số thấp hơn.
- **Gộp nhiều kho của một công cụ trong ngày (P13)** ở `be_batch.build_days`:

| Các nguồn trong ngày | Kết quả |
| --- | --- |
| mọi nguồn đọc được | cộng số; `coverage` yếu nhất (như hiện nay) |
| có nguồn lỗi, tổng số nguồn đọc được > 0 (response hoặc token) | cộng số đọc được, `PARTIAL` |
| có nguồn lỗi, nguồn đọc được đều bằng 0 | `NOT_OBSERVABLE`, 0, 0 |
| mọi nguồn lỗi | `NOT_OBSERVABLE`, 0, 0 |

- **Ngày thiếu (P14):** ngày trong cửa sổ mà mọi công cụ được chọn đều vắng hoặc `NOT_OBSERVABLE` ⟹ vào `missingDays`.
- **Kết quả lượt:** `{result, days: [{date, outcome, reasonCode}], missingDays}`:

| `result` | Khi | Mã thoát `be-upload` |
| --- | --- | --- |
| `COMPLETE` | có gửi, mọi ngày `ACCEPTED` / `UNCHANGED` | 0 |
| `PARTIAL` | có ít nhất một `REJECTED` | **7** (mới) |
| `NOTHING_TO_SEND` | không có ngày nào để gửi | 0 |

  `uploaded: true` chỉ khi `COMPLETE`. Màn điều khiển hiện ba trường hợp khác nhau, liệt kê ngày bị từ chối kèm lý do và `missingDays`. Dọn báo cáo sau lượt chạy ở mã 0 và 7.
- **Bị dừng giữa lượt:** 403 / 401 ở lô nào ⟹ ghi trạng thái §3.1, không gửi lô sau; checkpoint của lô đã nhận giữ nguyên. Với `STOPPED`, bỏ lời gọi `forget_upload_state` hiện nay: `acceptFromAt` mới của phiên đã giới hạn cửa sổ khi bật lại.

### 3.5. Lịch, xác nhận, hiển thị (gói T3)

- **Tự gửi (P9):** hộp xác nhận lượt gửi có ô *Từ nay tự gửi hằng ngày*. Chọn ⟹ lưu `autoSend = {agreedAt, tools}` trong `R/collection-state.json`, `tools` = công cụ gửi ở lượt đó. Lịch chạy mà `autoSend` có ⟹ tự gửi, chỉ các công cụ trong `tools`; có công cụ mới được phép ⟹ hỏi lại cho công cụ mới. Bỏ được ở màn điều khiển. Ghi danh mới ⟹ mất (§3.3).
- **Bản nguồn** không có giao diện: lệnh `auto-send on|off --state DIR`; lịch chạy khi chưa bật ⟹ không đọc, không gửi, ghi `awaiting_consent` vào `scheduled-upload-status.json`.
- **Báo cáo HTML:** sửa hai câu ở `report_html.py` (dòng 1921, 1945). Bản tạo trong lượt gửi ghi phạm vi thực: *Đã gửi lên máy chủ công ty: số phản hồi, tổng token và mức bao phủ theo ngày của <công cụ>, từ <ngày> đến <ngày>. Không gửi nội dung hội thoại, email hay hạn mức.* Bản chỉ cập nhật tại máy: *Báo cáo này chưa được gửi đi*. Báo cáo dựng trước khi gửi, nên câu "Đã gửi" chỉ ghi vào HTML **sau** biên nhận; gửi không thành công ⟹ câu "chưa được gửi đi".
- **Thông báo cho nhân viên:** màn ghi danh, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md` nêu: thu cả CLI, extension và Desktop của Codex / Claude (P6); trường được gửi và không gửi; dừng, gỡ ghi danh, gỡ cài đặt làm gì.
- **Runbook IT** `docs/RUNBOOK-IT.md` (Tool-SEP): đổi người giữ; nhân viên bị khóa tạm rồi mở lại ⟹ cấp mã ghi danh mới (P17), usage trong lúc khóa không gửi bù trước `acceptFromAt` mới; dừng thu; gỡ.

## 4. Làn B — BE

### 4.1. Ngày 0 response không tính xuất hiện (P7)

1. `UsageEvidenceService.employeeOfCollector`: `appeared = activeDates.length > 0` (thay `observed.length > 0`).
2. `chainEvidenceOf` (`usage-assessment.policy.ts`): với nguồn `COLLECTOR`, chỉ ngày hoạt động **từ `usableOn`** mới tính. Hiện `since.appeared` nhận mọi nguồn có cửa sổ chạm `usableOn`; cửa sổ collector là một khoảng từ ngày đầu tới ngày cuối của **cả ứng dụng**, nên hoạt động trước khi seat được cấp lại vẫn bị tính. Luật mới:
   - `appeared` = (nguồn `VENDOR` chạm `usableOn` có `appeared`) hoặc có ngày hoạt động từ `usableOn` (mọi nguồn) hoặc `lastAuthOnlyDate ≥ usableOn`;
   - `inCollector` = collector có ngày hoạt động từ `usableOn`.
   Hành vi của nguồn `VENDOR` không đổi.
3. Hệ quả đã kiểm trên mã: `usesCollector` (`confidence.policy.ts:41`, "một phần ngày đến từ collector") chỉ hạ độ tin cậy khi collector thật sự có ngày hoạt động; `unmatchedGateOf` chặn người chỉ có ngày 0 response khi ứng dụng còn danh tính chưa khớp.

### 4.2. Kiểm lại ngay khi nhận dữ liệu collector (P11)

- Điểm mở rộng mới trong `usage/public/usage.extension-points.ts`: `CollectorUsageListeners` (`Listeners<CollectorUsageAcceptedEvent, DbTx>`), sự kiện `{ applicationIds: string[]; employeeIds: string[] }`. Không dùng chung `UsageImportListeners`: `vendor-account-review-import.listener.ts` cũng nghe điểm đó và chỉ dành cho báo cáo của hãng.
- `AiUsageBatchService.process`: sau `recordAccepted`, trong cùng giao dịch, nếu có dòng **vừa đổi** (`changed`) với `responses > 0`: `applicationIds` = các ứng dụng của những dòng đó, không trùng, tăng dần; `employeeIds` = người giữ của đăng ký, lấy qua `DevicesApi.registrationHolders([registrationId], tx)`. Phát **một** sự kiện. Không có dòng nào như vậy ⟹ không phát.
- `optimization/usage-rules/usage-collector.listener.ts` (mới, có `binds`, khai trong module): với từng ứng dụng, theo thứ tự nhận, gọi trong `rules.fenced`: `UsageNegationService.negateForApplication(tx, applicationId, now, employeeIds)`. Lỗi luật ⟹ ghi log như `UsageImportListener`, không hủy batch.
- `negateForApplication` thêm tham số tùy chọn `employeeIds`: có ⟹ chỉ xét và khóa khuyến nghị của những người này; không truyền ⟹ như cũ. Một máy gửi không khóa khuyến nghị của người khác.
- Chỉ phủ định hoặc gắn cờ; không sinh khuyến nghị mới (`US-10-03` AC-12).

## 5. Ví dụ nghiệp vụ (`VD-n`)

Fixture Tool: `tests/be_fake.py` mở rộng để dựng biên nhận từ chính các ngày trong request; dữ liệu lịch sử tổng hợp, thư mục hồ sơ tạm. "Không đọc" luôn được kiểm bằng **spy trên hàm mở tệp / gọi tiến trình**, không chỉ bằng mã thoát. Mức: U unit, C contract (FakeBe), W Windows (lịch / EXE, máy Owner), I integration BE (Postgres 17), E đầu–cuối.

| VD | Gói | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- | --- |
| VD-1 | T1 | phiên `AWAITING_ACKNOWLEDGEMENT` | bấm cập nhật; bấm gửi; chạy `desktop-setup` | cả ba: không đọc tài khoản, không mở tệp lịch sử, không ghi ledger, không HTML | C |
| VD-1b | T1 | chưa ghi danh | `local-report --config`; `local-report --demo` | lệnh đầu mã thoát 2, không mở tệp lịch sử; lệnh sau tạo báo cáo mẫu | U |
| VD-2 | T1 | `STOPPED` đã lưu; tạo tiến trình mới; BE không gọi được | lượt gửi chạy | không đọc, không gửi; `state` vẫn `STOPPED`; credential còn | C |
| VD-3 | T1 | phiên `ACTIVE`; 10 ngày cần gửi | BE trả 403 `COLLECTION_STOPPED` ở lô 1 | không gửi lô 2; `state = STOPPED`; lượt sau `DENY`; không HTML mới | C |
| VD-4 | T1 | `STOPPED` | hook và statusLine được gọi, có `--previous` | ledger và `hook.log` không đổi; đầu ra statusLine cũ vẫn trả đúng | U |
| VD-5 | T1 | `STOPPED`, token telemetry đúng | Claude gửi một export | HTTP 200, SQLite không đổi | U |
| VD-5b | T1 | `ACTIVE`, `verifiedAt` cách 14 phút 59 giây / 15 phút 1 giây / ở tương lai 1 phút | hook được gọi | ghi / không ghi / không ghi | U |
| VD-5c | T1 | `ACTIVE`, `allowedTools` chỉ `CODEX` | hook Antigravity được gọi | không ghi | U |
| VD-6 | T1 | `ACTIVE` xác minh 2 phút trước, BE không gọi được | lịch 17:00 chạy | không đọc lịch sử, không HTML mới, mã thoát 6; `state` và `verifiedAt` không đổi | C |
| VD-6b | T1 | app khay mở, `STOPPED` | BE đổi lại `ACTIVE`; qua một nhịp 5 phút (đồng hồ giả) | `state = ACTIVE`, bộ ghi nền được phép | U |
| VD-7 | T1 | Codex thiếu cửa sổ quota | `--check-only`; app khay chọn "không"; chọn "có" | không logout; không logout, lượt gửi vẫn chạy; logout đúng một lần | U |
| VD-7b | T1 | chưa trả lời nhóm nào; `ACTIVE`; đã chọn Antigravity và Claude | app chạy 10 nhịp | không ghi `hooks.json`, `settings.json` của hai hãng, không ghi khóa Run | U |
| VD-7c | T1 | hook đã cài từ bản cũ | trả lời "không" cho `AGY_HOOKS` | hook và statusLine được gỡ, statusLine cũ khôi phục | U |
| VD-8 | T1 | máy có ghi danh của A, đủ tệp dẫn xuất; BE trả 401 `REVOKED` cho token A | B nhập mã mới | mọi tệp ở danh sách §3.3 đã xóa **tại thời điểm** FakeBe nhận `POST /device-enrollments`; `install_key` và `enrollment_id` mới; tệp lịch sử gốc còn nguyên | C |
| VD-8b | T1 | token A còn hợp lệ | nhập một mã bất kỳ | `already_enrolled`; không gửi mã; credential và dữ liệu còn nguyên | C |
| VD-8c | T1 | như VD-8, một tệp SQLite bị khóa không xóa được | B nhập mã | `wipe_incomplete`, nêu tệp; không gửi mã | U |
| VD-8d | T1 | BE nhận mã nhưng mất phản hồi | nhập lại cùng mã | dùng lại đúng `Idempotency-Key`; ghi danh thành công | C |
| VD-8e | T1 | `R` có dữ liệu với `enrollmentId` cũ, `B` có `enrollment_id` mới | `verify_now()` | dữ liệu dẫn xuất trong `R` bị xóa trước khi cho đọc | U |
| VD-9 | T1 | đã cài, có credential khớp `enrollmentId` | gỡ cài đặt | `R` và credential ở `B` đã xóa; thư mục lịch sử AI còn. Biến thể: `enrollment_id` không khớp ⟹ credential giữ nguyên, kết quả có báo | U + W |
| VD-10 | T2 | ghi danh 30 ngày trước, `completeThrough` = 12 ngày trước, lịch sử còn | có mạng lại | gửi 12 ngày (11 ngày trước đến hôm nay) thành hai lô 7 + 5, ngày tăng dần | C |
| VD-11 | T2 | `completeThrough` = 20 ngày trước | có mạng lại | gửi đúng 14 ngày gần nhất; biến thể `acceptFromAt` 5 ngày trước ⟹ 6 ngày | C |
| VD-12 | T2 | như VD-10 | lô 1 nhận, lô 2 gặp 503; chạy lại | `completeThrough` = ngày cuối lô 1; lượt sau chỉ gửi các ngày sau đó | C |
| VD-13 | T2 | gửi 3 ngày | BE trả 2 ngày; trả 4 ngày; trả một ngày hai lần | cả ba: `bad_receipt`, checkpoint không đổi | C |
| VD-14 | T2 | 3 ngày trước hôm nay: `ACCEPTED`, `REJECTED OUTSIDE_WINDOW`, `ACCEPTED` | kết thúc | `PARTIAL`, mã thoát 7, liệt kê ngày + lý do, `uploaded` không phải `true`; `completeThrough` = ngày thứ ba | C |
| VD-14b | T2 | 3 ngày trước hôm nay: `ACCEPTED`, `REJECTED INVALID_COVERAGE`, `ACCEPTED` | kết thúc | `completeThrough` = ngày thứ nhất | U |
| VD-15 | T2 | phiên chỉ cho Codex; người dùng chọn ba công cụ | một lượt gửi | chỉ mở lịch sử Codex | C |
| VD-15b | T2 | phiên cho cả ba | một lượt gửi | FakeBe không nhận `POST /ai-tool-status-snapshots`; HTML vẫn có quota | C |
| VD-16 | T2 | kho Codex có một phiên CLI và một phiên extension VS Code | một lượt | số response gồm cả hai | U |
| VD-16b | T2 | hai kho của một công cụ: một đọc được 5 response, một lỗi; biến thể đọc được 0 | dựng ngày | `PARTIAL` 5; `NOT_OBSERVABLE` 0 / 0 | U |
| VD-16c | T2 | cửa sổ 3 ngày, ngày giữa không còn log | kết thúc | `missingDays` có đúng ngày giữa và hiện trên màn hình | U |
| VD-17 | T3 | chưa chọn tự gửi | lịch 17:00 chạy; người dùng "không" | hỏi; không đọc, không gửi. Bản nguồn: ghi `awaiting_consent` | U + W |
| VD-18 | T3 | đã chọn tự gửi với Codex; phiên vừa cho thêm Claude | lịch kế | gửi Codex không hỏi; hỏi riêng cho Claude, chưa mở lịch sử Claude | U |
| VD-19 | T3 | một lượt gửi thành công; một lượt gửi lỗi 503 sau khi quét | mở HTML | bản đầu ghi phạm vi đã gửi; bản sau ghi "chưa được gửi đi" | U |
| VD-20 | B | `E` có ngày collector `COVERED` 0 response, không ngày hoạt động; nguồn hãng đủ, `E` không có trong báo cáo hãng; không danh tính mở | quét tuần | tạo `G3` (trước sửa: không phải `NEVER_ACTIVE`) | U + I |
| VD-20b | B | `E` hoạt động trên collector tới 01/10, seat thu hồi, cấp lại `usableOn` 01/11; sau đó collector chỉ có ngày 0 response của `E` | dựng bằng chứng của chuỗi mới | `appeared = false`, `inCollector = false` | U |
| VD-20c | B | nguồn hãng `MEMBER_LIST` có `E`, không ngày hoạt động | dựng bằng chứng | `appeared = true` (không đổi) | U |
| VD-21 | B | như VD-20 nhưng còn một danh tính `OPEN` | quét | chặn `UNMATCHED_IDENTITY`, không khuyến nghị | U |
| VD-22 | B | khuyến nghị `G4` chưa quyết của `E` và của `F` cùng ứng dụng, ngày hoạt động cuối 01/12 | máy của `E` gửi ngày 10/12 có 3 response | khuyến nghị của `E` đóng `NEGATED` khi batch trả về; của `F` không đổi và **không bị khóa** | I |
| VD-22b | B | khuyến nghị của `E` ở `RECLAIM_DECIDED`, quyết 05/12 | như trên | vẫn mở, gắn cờ hoạt động ngày 10/12 | I |
| VD-23 | B | batch chỉ có ngày 0 response; batch gửi lại y hệt (`UNCHANGED`) | ghi | không phát sự kiện ở cả hai | U + I |
| VD-24 | B | luật phủ định ném lỗi sau khi đã ghi một phần | batch ghi | batch commit đủ ngày; phần ghi của luật hoàn tác; có log lỗi | I |
| VD-25 | E | máy thử, dữ liệu tổng hợp biết trước | ghi danh → xác nhận → gửi → gửi lại → dừng → bật lại → đổi người giữ → gỡ | số BE khớp Tool từng ngày; gửi lại không tăng; dừng chặn mọi đường trong 5 phút; người mới không thấy dữ liệu cũ; gỡ không để lại credential | E |

## 6. Đột biến (`MUT-n`)

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | Bỏ `verify_now()` ở `refresh_main` | VD-1 |
| MUT-2 | Khôi phục `_refresh_once` khi BE từ chối | VD-3, VD-6 |
| MUT-3 | Đọc tài khoản trước cổng | VD-1 |
| MUT-4 | Lỗi mạng ghi đè `STOPPED` | VD-2 |
| MUT-5 | Hook không hỏi cổng | VD-4 |
| MUT-5b | Bỏ giới hạn 15 phút | VD-5b |
| MUT-5c | Bỏ kiểm `allowedTools` ở mức nhanh | VD-5c |
| MUT-6 | OTel ghi trước khi hỏi cổng | VD-5 |
| MUT-6b | `verify_now()` lỗi mạng ⟹ dùng kết quả đã lưu | VD-6 |
| MUT-7 | Tự logout khi thiếu quota | VD-7 |
| MUT-7b | Chưa trả lời ⟹ coi là "có" | VD-7b |
| MUT-8 | Gửi mã trước khi xóa | VD-8 |
| MUT-8b | Bỏ bước 1 của ghi danh | VD-8b |
| MUT-8c | Nuốt lỗi xóa | VD-8c |
| MUT-8d | Luôn tạo `install_key` mới | VD-8d |
| MUT-8e | Bỏ so `enrollmentId` | VD-8e |
| MUT-9 | Gửi 14 ngày một request | VD-10 |
| MUT-10 | Ghi checkpoint trước biên nhận | VD-12, VD-13 |
| MUT-11 | Chỉ kiểm số lượng kết quả, không so tập ngày | VD-13 (ca trùng ngày) |
| MUT-12 | HTTP 200 có `REJECTED` ⟹ `COMPLETE` | VD-14 |
| MUT-12b | Coi `INVALID_COVERAGE` là đã xong | VD-14b |
| MUT-13 | Lọc công cụ chỉ lúc dựng payload | VD-15 |
| MUT-13b | Gộp kho lỗi thành `NOT_OBSERVABLE` kèm số dương | VD-16b |
| MUT-14 | BE `appeared = observed.length > 0` | VD-20 |
| MUT-14b | `chainEvidenceOf` giữ `since.appeared` cho collector | VD-20b |
| MUT-15 | BE không phát sự kiện sau batch | VD-22 |
| MUT-15b | Listener không truyền `employeeIds` | VD-22 |
| MUT-16 | Phát sự kiện cả khi 0 response | VD-23 |
| MUT-17 | Bỏ `rules.fenced` | VD-24 |
| MUT-18 | Tự gửi mọi công cụ được phép | VD-18 |

## 7. Task, thứ tự, lệnh kiểm

| Gói | Nội dung | VD | Phụ thuộc |
| --- | --- | --- | --- |
| T0 | `FakeBe` dựng biên nhận thật; sửa ba nhóm test đang khóa hành vi cũ (nghiên cứu `02` §3.1–3.3), mỗi chỗ ghi `SPEC <mục>: <cũ> ⟹ <mới>` | — | — |
| T1a | `collection_policy.py`, tệp trạng thái, điểm gọi A–D, I–K, lọc nguồn, hiển thị | 1, 1b, 2, 3, 6, 6b | T0 |
| T1b | Hook, statusLine, watcher, OTel; hỏi theo nhóm; logout | 4, 5, 5b, 5c, 7, 7b, 7c | T1a |
| T1c | Xóa dữ liệu, ghi danh, gỡ ghi danh, gỡ cài đặt | 8 → 8e, 9 | T1b |
| T2 | Gửi bù, biên nhận, checkpoint, gộp kho, chỉ usage | 10 → 16c | T1a |
| T3 | Tự gửi, HTML, thông báo, runbook | 17 → 19 | T1c, T2 |
| B | §4 | 20 → 24 | nhánh BE riêng từ `dev` **sau khi làn S merge** |
| E | Đầu–cuối trên máy thử (Owner mô phỏng máy công ty, BE chạy cục bộ) | 25 | T3, B |

Mỗi gói một PR (T1a, T1b, T1c tách riêng). PROGRESS ghi SHA 40 ký tự, kết quả test, bảng MUT, bảng GAP.

- **Tool-SEP:** `python -m unittest discover -s tests -v` (toàn bộ, trước mỗi PR); đóng gói thử `python scripts/build_desktop.py` ở T1c và T3. Không có CI ⟹ dán số test, số lỗi và mã thoát vào PROGRESS; người review tự chạy lại.
- **BE:** `pnpm check`; integration `usage`, `optimization`, `devices` trên Postgres 17; CI đúng SHA cuối.

## 8. Ngoài phạm vi 5A

Kênh usage theo tài khoản AI, xác định tài khoản thuộc workspace công ty, đưa định danh tài khoản vào G3/G4 (5B); nhiều workspace mỗi ứng dụng (backlog #22); đổi hợp đồng API; gửi trạng thái đăng nhập / quota (P12).

## 9. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.2 | 22/12 | `D22-15`, `D22-25`, `D22-26` vào thân; bỏ mục câu hỏi. Cổng hai mức + tệp trạng thái; `OFFLINE` không lưu; bảng điểm gọi A–K; hỏi theo nhóm; ghi danh năm bước, xóa trước khi gửi mã, không mất ghi danh khi gõ nhầm; checkpoint `completeThrough`; bảng gộp kho; mã thoát 7; tự gửi theo công cụ; BE: sửa `chainEvidenceOf` cho collector, điểm mở rộng `CollectorUsageListeners`, giới hạn theo người giữ máy; tách T0, T1a–c |
| 0.1 | 22/12 | Nháp từ nghiên cứu `01`, `02` §7 và `D21-9` |
