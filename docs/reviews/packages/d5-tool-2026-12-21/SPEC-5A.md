# SPEC Đợt 5A — Tool ↔ BE chạy đầu–cuối cho MF-5 bằng dữ liệu theo máy — bản 0.9.21 — 25/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.9.21 — §10.11: ngày không đếm được cắt theo cửa sổ (VD-115f), ca phiên dài bản mới (VD-115e), lỗi lạ không do 409 có mã riêng.** Trước đó: **0.9.20 — sửa §10.11 khoản 1, 5, 7 sau lượt soát độc lập (egm/13 của gói `d5b`).** Trước đó: **0.9.19 — sửa §10.11 sau khi thử lại bản vá R10: công cụ không dùng, tệp đang ghi, `missing` sau 409.** Trước đó: **0.9.18 — thêm §10.11 cho lượt sửa R10 làn T, sau review R9.** Trước đó: **0.9.17 — thêm §10.10 cho lượt sửa R9 làn T, sau review T2 (`D25-12`, `D25-13`).** Trước đó: **0.9.16 — thêm §10.9 cho lượt sửa R8 làn T.** Trước đó: **0.9.15 — thêm §10.8 cho lượt sửa R7 làn T (`D25-1`).** Trước đó: **0.9.14 — thêm §10.7 cho lượt sửa R6 làn T (`D24-54`).** Trước đó: **0.9.12 — thêm §10.5 cho lượt sửa R4 làn T.** Trước đó: **0.9.11 — thêm §10.4 cho lượt sửa R3 làn T.** Trước đó: **0.9.10 — thêm §10.3 cho lượt sửa R2 làn T (`D23-7` → `D23-9`).** Trước đó: **0.9.9 — sau review mã làn B và T1c, thêm §10 (làm rõ và ví dụ cho lượt sửa R1); hành vi A1–A12 không đổi.** Trước đó: **0.9.8 — thiết kế Owner đã duyệt (`D22-44`), thêm P21 (`D22-47`), tắt lệnh theo dõi cũ (`D22-50`).** Kế hoạch code: `PLAN-5A.md` 1.7. Các bản 0.9.4 → 0.9.8 sửa cơ chế xóa dữ liệu và phạm vi đọc theo `egm/11` → `egm/15`; hành vi A1–A12 đã duyệt giữ nguyên. **Làn B (§4) không đổi từ 0.9.7. Làn T (§3) sẵn sàng giao** sau readiness lượt 4 (`egm/15`: 0 Critical, 5 Required đã sửa). Coder: **Neon**, cả hai làn (`D22-45`). |
| Phạm vi | `D21-16`: 5A = kênh theo máy; 5B (kênh theo tài khoản AI) chỉ nghiên cứu. **Hợp đồng API chỉ đổi một chỗ** (`D22-36`): `POST /ai-usage-batches` thêm trường bắt buộc `acceptFromAt` và mã 409 `DEVICE.ACCEPT_WINDOW_CHANGED` (§4.3); các route sau giữ nguyên (`POST /device-enrollments`, `GET /device-session`, `POST /device-session/rotations`, `POST /ai-usage-batches`, `POST /ai-tool-status-snapshots`); không thêm email / workspace / creator / session vào payload. Không migration DB |
| Căn cứ | Owner `D21-9`, `D22-15`, `D22-16`, `D22-25`, `D22-26`; `QĐ-101c`, `QĐ-119b`, `QĐ-74`, `QĐ-131h`, `QĐ-131i`, `QĐ-131l`; nghiên cứu `research/01-research-astra.md`, `research/02-tool-flows-astra.md` |
| Mã đối chiếu | Tool-SEP `origin/main` `8d6283879917bfb5762a82c20b37335b99b05891`; BE `origin/dev` `b254d92d6ec6ecceeecc7bb10ae0ea92dcb847d4` |
| Repo | Làn **T** (Tool-SEP, Python; repo **không có CI**, kiểm bằng lệnh ở §7) và làn **B** (BE: `usage`, `optimization`) |
| Vùng nhạy cảm | Quyền thu dữ liệu nhân viên, credential, xóa dữ liệu, kết luận thu hồi seat (MF-5). SPEC đọc được hai nghĩa ⟹ ghi GAP, dừng task đó |

## 1. Hành vi đã chốt

| # | Vấn đề | Luật 5A | Nguồn |
| --- | --- | --- | --- |
| P1 | Phạm vi | 5A làm; 5B chỉ nghiên cứu | `D21-9`, `D21-16` |
| P2 | Máy bị dừng | Dừng **cả thu và gửi**, mọi đường qua một cổng quyền thu | `D21-9` |
| P3 | Mất BE | Không thu khi không xác minh được phiên; có mạng thì gửi bù tối đa **14 ngày**, mỗi request **≤ 7 ngày** (gồm cả câu P8 cũ) | `D21-9` |
| P4 | Hook Antigravity, OTel Claude | Giữ, thêm cổng **trước khi ghi** | `D21-9` |
| P5 | `codex logout` | Hỏi trước; không tự logout | `D21-9` |
| P6 | Lịch sử chung CLI / extension / Desktop | Thu lịch sử mà CLI, extension và Desktop ghi vào **các kho dùng chung Tool đang đọc**; ghi rõ trong thông báo. App chat riêng không ghi vào các kho này thì Tool không thấy | `D21-9` |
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
| P20 | Nhiều bản gửi cho cùng một ngày | BE giữ **mức lớn nhất từng nhận** của mỗi (đăng ký máy, công cụ, ngày), không giữ "bản dựng sau cùng". Thay vế tương ứng của `QĐ-101a`, `QĐ-131l` | `D22-36` |
| P21 | Nhiều tài khoản Windows trên một máy | **Một thư mục cài cho một tài khoản Windows.** Tài khoản khác mở cùng thư mục ⟹ Tool từ chối, không đọc, không ghi, không xóa gì; hướng dẫn cài bản riêng. Đổi người giữ mà đổi cả tài khoản Windows ⟹ IT gỡ bản cũ trước | `D22-47` |

## 2. Thuật ngữ

| Tên | Nghĩa |
| --- | --- |
| `R` | Thư mục `.runtime` của bản cài (`runtime.runtime_root()`) |
| `B` | Thư mục `--state` chứa credential BE. Mỗi bản cài gắn với đúng một `B`; nhiều bản cài có thể chung một `B` |
| Cổng quyền thu | Module mới `ai_collector/collection_policy.py`. Mọi đường đọc lịch sử AI, đọc tài khoản, ghi ledger hay tạo báo cáo từ dữ liệu thật phải hỏi cổng **trước** |
| Lần ghi danh | Mã ngẫu nhiên `enrollmentId` (uuid4 hex) Tool tạo khi ghi danh thành công. Xoay token giữ nguyên |
| Công cụ được phép | Các mục `kind = AI_TOOL` trong `allowlist` của phiên, đổi sang nguồn Tool: `CLAUDE_CODE` → `claude`; `CODEX` → `codex`; `ANTIGRAVITY_CLI` → `antigravity` store `agy-cli` (`be_batch.BE_TOOL_KEYS`) |
| Dữ liệu dẫn xuất | Mọi thứ trong `R` ngoài **danh sách giữ** (§3.3). **Không** gồm lịch sử gốc do ứng dụng AI quản lý |
| Mốc ghi danh | `acceptFromAt` của phiên: thời điểm sớm nhất dữ liệu của người giữ hiện tại được phép đọc |
| `epoch` | Mã ngẫu nhiên trong tệp trạng thái, **sinh mới** mỗi khi ghi danh, kết thúc ghi danh, chuyển sang trạng thái cấm, hoặc phiên trả `allowedTools` / `acceptFromAt` khác bản đang lưu. **Ngoại lệ:** `acceptFromAt` đổi mà cả giá trị cũ và mới đều cũ hơn 31 ngày (dài hơn mọi cửa sổ đọc) ⟹ chỉ cập nhật trường, **không** sinh `epoch` mới; máy đăng ký quá 6 tháng có mốc trôi theo từng lần GET. Không dùng số đếm: tệp bị xóa rồi tạo lại sẽ trùng số cũ |

## 3. Làn T — Tool-SEP

### 3.1. Cổng quyền thu (gói T1a)

**Hai tệp trạng thái** (tệp chủ thư mục `R/owner.json` ở cuối mục này):

| Tệp | Nội dung |
| --- | --- |
| `B/collection-state.json` — **trạng thái duy nhất**, chung cho mọi bản cài dùng `B` | `{schema: 1, epoch, enrollmentId, state, verifiedAt, verifiedTick, askSeq, appliedSeq, allowedTools, timezone, acceptFromAt, kindConfirmed, autoSend, runtimes}`; `runtimes` = đường dẫn tuyệt đối của mọi `R` đã gắn với `B` |
| `R/be-binding.json` — bản cài này gắn với `B` nào, dữ liệu trong `R` thuộc lần ghi danh nào | `{schema: 1, stateDir, enrollmentId, uninstalling?}`; `stateDir` là đường dẫn tuyệt đối đã chuẩn hóa, không nằm trong `R` |

Ghi nguyên tử (mẫu `be_credential._write_atomic`). **Một khóa cho cả `B`:** `B/state.lock` (khóa tệp, chờ tối đa 5 giây, hết giờ ⟹ `DENY`) bao mọi lần đọc-sửa-ghi trạng thái, credential, `autoSend` và checkpoint. Kết quả của mọi lời gọi BE (GET phiên, xoay token, POST) mang `epoch` lúc bắt đầu; dưới khóa thấy `epoch` hoặc `enrollmentId` đã đổi ⟹ **bỏ**, không ghi gì. Kết quả GET chỉ đổi các trường của phiên (`state`, `verified*`, `appliedSeq`, `allowedTools`, `timezone`, `acceptFromAt`); `autoSend`, `kindConfirmed`, `runtimes` giữ theo bản **đang có** trong tệp. **Xoay token** chỉ chạy khi đang giữ `.Refresh`; `be-upload` và `be-session` gọi từ dòng lệnh cũng lấy `.Refresh` (hiện không lấy, `__main__.py:143–151`). Mọi kết quả (GET, gửi thử, POST, xoay token), **kể cả 401**, chỉ được áp khi token trong tệp vẫn là token đã gửi đi; khác ⟹ bỏ, hỏi lại một lần bằng token hiện có (nếu không, lời gọi cũ nhận 401 sau khi token đã xoay sẽ xóa nhầm credential tốt). Bộ ghi nền và bước ghi HTML giữ khóa này trong lúc *kiểm vé rồi ghi* (ghi ngắn, một giao dịch SQLite hoặc một lần thay tệp), nên không có khe giữa kiểm và ghi. Thứ tự khóa: khóa app khay (`SingleInstance`, mỗi người dùng Windows một) → `.Setup` → `.Refresh` → `state.lock`. Ghi danh, gỡ ghi danh và gỡ cài đặt lấy **cả** `.Setup` và `.Refresh` (gỡ cài đặt đã làm vậy, `desktop_uninstall.py:93–105`) trước khi đổi gì; không lấy được trong 10 giây ⟹ `collector_busy`, không đổi gì. Cả ba việc này, cùng việc gắn lại bản cài, **chỉ chạy trong tiến trình đang giữ khóa app khay** (§3.3). `verify_now()` không lấy `.Refresh`; **nhả** `state.lock` trước khi chờ tiến trình khác. Lệnh nhận `--state` khác `stateDir` đã gắn ⟹ `state_mismatch`, mã 2. Credential ở `B` thêm trường `enrollment_id`. Thiếu tệp, đọc lỗi, sai `schema`, hoặc `enrollmentId` ở ba nơi (`R`, `B`, credential) không trùng ⟹ `DENY`. `be_credential.load` phải phân biệt bốn ca: không có tệp; đang chờ token (có `install_key`, chưa token); hỏng hoặc sai kiểu; lỗi đọc — hiện gộp chung. Ở T1a, `enroll` ghi hai tệp này và lệch `enrollmentId` chỉ `DENY`; tự xóa khi lệch thuộc T1c.

**Chọn `B`:** sau khi kiểm chủ thư mục, lệnh **không** có `--state` (app khay, `local-report`, `desktop-setup`, hook, bộ nhận) lấy `B` từ `be-binding.json`; lệnh **có** `--state` so đường dẫn đã chuẩn hóa với binding, khác ⟹ `state_mismatch`. `R` chưa gắn ⟹ `not_enrolled`; `B` mặc định của lịch chỉ dùng khi bắt đầu ghi danh hoặc nâng cấp một `R` chưa gắn.

**Trạng thái**

| `state` | Khi | Cổng |
| --- | --- | --- |
| `NOT_ENROLLED` | không credential; hoặc đang ghi danh dở (chưa có token, hay có token mà chưa `verify_now()`) | `DENY` |
| `CLOSED` | `close_enrollment` đã chạy: lần ghi danh này **đã kết thúc**, chỉ còn việc dọn | `DENY`; không bao giờ quay lại `ACTIVE`; lần chạy sau chỉ được dọn tiếp |
| `AWAITING_ACKNOWLEDGEMENT` | phiên trả giá trị này, hoặc 403 `DEVICE.NOT_ACKNOWLEDGED` | `DENY` |
| `ACTIVE` | `GET /device-session` trả `ACTIVE` | `ALLOW` cho công cụ được phép |
| `STOPPED` | phiên trả `COLLECTION_STOPPED`, hoặc 403 `DEVICE.COLLECTION_STOPPED` | `DENY`; giữ credential; còn nguyên sau khởi động lại |
| `REVOKED` | 401 `DEVICE.CREDENTIAL_REVOKED` / `_EXPIRED` | `DENY`; xóa credential và checkpoint như `failure_of` hiện nay; yêu cầu ghi danh lại |
| `INVALID` | 401 khác, 403 `DEVICE.WRONG_COLLECTOR_KIND`, hoặc tệp credential hỏng | `DENY`; **không** xóa gì; hướng dẫn gọi IT; mã thoát 2 |

`OFFLINE` **không** là trạng thái lưu: hỏi BE lỗi mạng / 429 / 5xx ⟹ giữ nguyên tệp. Vì vậy `STOPPED` không mất khi mất mạng, và `ACTIVE` tự hết hiệu lực sau 15 phút. Một lần hỏi lỗi không khóa bộ ghi nền ngay (`D22-25`); BE trả trạng thái cấm thì khóa ngay.

**Hai mức kiểm**

| Mức | Dùng ở | Quy tắc |
| --- | --- | --- |
| **Trực tiếp** `verify_now()` | đầu mọi lượt chạy | Đọc `epoch`, gọi `GET /device-session`, rồi dưới `state.lock` đọc lại: `epoch` đã đổi ⟹ **bỏ** kết quả, hỏi lại một lần. Hai lần hỏi chồng nhau: trước khi gửi, dưới khóa tăng `askSeq` và nhớ số đó; câu trả lời `ACTIVE` chỉ áp khi số của nó lớn hơn `appliedSeq`, không thì bỏ và hỏi lại một lần; câu trả lời **cấm** luôn áp dụng. Dùng số đếm, không dùng tick: tick về 0 sau khi khởi động lại. `ALLOW` chỉ khi chính lần gọi này trả `ACTIVE` **và** `kindConfirmed = true` cho `enrollmentId` hiện hành **và** `R` có trong `runtimes`; lỗi mạng ⟹ `DENY` lượt này (P3). Trả về "vé" `{epoch, enrollmentId, allowedTools, acceptFromAt}` |
| **Nhanh** `check_cached(tools, consent_group=None)` | bộ ghi nền; và ngay trước mỗi lần ghi hoặc gửi của một lượt | `ALLOW` khi `state = ACTIVE`, `kindConfirmed = true`, `R` có trong `runtimes`, **mọi** công cụ hỏi tới thuộc `allowedTools`, **cả** `giờ hiện tại − verifiedAt` **và** `tick hiện tại − verifiedTick` (`GetTickCount64`, dùng chung giữa các tiến trình) nằm trong `[0, 15 phút]` **và lệch nhau không quá 5 giây**, chưa quá hạn token, và nhóm hỏi (§3.2) được trả lời "có" khi có truyền `consent_group`. Lượt chạy truyền thêm vé: `epoch` khác vé ⟹ `DENY` |

Khởi động lại máy hoặc chỉnh giờ làm hai hiệu số lệch nhau: sau khi khởi động lại, giờ máy đã trôi ít nhất bằng tick mới, nên hiệu giờ lớn hơn hiệu tick một khoảng bằng `verifiedTick` cũ trở lên. Xác minh ngay sau khi bật máy (khoảng đó dưới 5 giây) thì hiệu giờ vẫn đúng và vẫn bị giới hạn 15 phút, nên không nới quyền. Vì vậy **không** cần đọc mã lần khởi động (`current_boot_identity` phải chạy PowerShell, quá chậm cho hook). App khay gọi `verify_now()` khi mở và mỗi **5 phút** với `state` ∈ {`ACTIVE`, `AWAITING_ACKNOWLEDGEMENT`, `STOPPED`}. Không có biến môi trường hay cờ nào để bỏ qua cổng; test truyền phụ thuộc giả qua tham số hàm.

**Cổng đứng trước lần mở tệp đầu tiên:** trước mọi thao tác mở lịch sử, mở hoặc tạo SQLite, chạy `auth status` / `login status`, tìm tài khoản, dọn theo hạn lưu. Chỉ kiểm phiên bản CLI là được chạy khi `DENY`.

| Đường | Chỗ | Việc |
| --- | --- | --- |
| A | `desktop_worker.upload_main` | Tách ba bước: **thu** → **gửi** → **ghi HTML** (hiện `_refresh_once` thu và ghi HTML trong callback, trước POST). HTML ghi **sau** kết quả gửi, từ cùng ảnh chụp: gửi xong hoặc 429 / 5xx / mất mạng sau khi thu ⟹ ghi, với câu ở §3.5; 401 / 403 ⟹ bỏ ảnh chụp, không HTML. Bị chặn trước khi thu ⟹ không thu, không HTML, `reportExit = 0`, `report = null`, `uploadExit` = mã uploader. `empty_window` ⟹ vẫn cập nhật báo cáo tại máy |
| B | `desktop_setup` `_probe` trước `_login`; `check_accounts`; `desktop_accounts.guarded_accounts_check` | `verify_now()` một lần đầu `setup_main` (kể cả `--check-only`). `DENY` ⟹ chỉ kiểm phiên bản, kết quả `accountsSkipped: true` kèm lý do, không coi là lỗi cài đặt. `ALLOW` ⟹ chỉ `_login` / đọc tài khoản của công cụ được phép ∩ được chọn. `setup_main` giữ **một** lần `.Setup` từ `verify_now()` tới sau lần ghi `desktop-setup.json` cuối cùng (hiện `ensure_clis` nhả khóa rồi mới đọc tài khoản và ghi, nên một lượt cũ có thể ghi dữ liệu của người trước sau khi đã xóa); ngay trước lần ghi cuối `check_cached` với vé, `DENY` ⟹ ghi bản không có tài khoản |
| C | `desktop_worker.refresh_main` | `verify_now()` trước `_account_block` |
| D | `scripts/scheduled_upload.ps1`, cả nhánh EXE lẫn bản nguồn | Script chỉ còn gọi **một** lệnh mới `scheduled-run --state DIR` và trả mã thoát của nó, không tự tạo hay ghi gì trong `R`. Lệnh này chạy cùng ba bước của A (nhánh EXE: chuyển cho app khay như `desktop-upload` hiện nay) và **tự ghi** `scheduled-upload-status.json` |
| E | `scripts/agy_invocation_hook.py` | `check_cached(["antigravity"], "AGY_HOOKS")` trước khi đọc transcript hay mở ledger; `DENY` ⟹ thoát 0, không ghi ledger hay `hook.log`. Kiểm lại ngay trước `COMMIT` |
| F | `scripts/agy_cli_statusline.py` | Như E cho phần ghi; **vẫn chạy** statusLine cũ của người dùng (`--previous`) và trả đúng đầu ra của nó |
| G | `antigravity-account-watch` | **Tắt** như hàng L (`D22-50`): trả `command_disabled` trước cả bước kiểm chủ thư mục. Đây là cách theo dõi cũ, đã được hook thay; câu gợi ý chạy lệnh này trong báo cáo HTML đổi thành gợi ý bật hook. Ledger cũ `antigravity-account-usage.db` vẫn được đọc khi làm báo cáo, theo mốc |
| H | `claude_otel` | Không mở DB, không tạo thư mục khi khởi động bộ nhận; mở ở lần ghi đầu tiên được phép. Áp cho cả bộ nhận trong app khay lẫn `claude-telemetry serve` chạy riêng. `do_POST`: đọc xong thân request và xác thực token cục bộ, rồi **dưới một lần giữ `state.lock`**: kiểm `enrollmentId` còn là lần ghi danh lúc bộ nhận nạp cấu hình, `check_cached(["claude"], "CLAUDE_TELEMETRY")` → mở ledger → ghi → đóng; `DENY` ⟹ đọc bỏ thân request, trả **200** rỗng, không ghi (trả lỗi sẽ khiến Claude gửi lại sau) |
| I | `local-report`: dọn theo hạn lưu, ảnh chụp tài khoản, Claude Enterprise | `verify_now()` trước tất cả; chỉ chạy cho công cụ được phép ∩ được chọn |
| J | `provider-status`, `doctor`, `hooks-check`, `hooks-install` / sửa hook (hiện mở ledger ở `install_agy_invocation_hooks.py:227–229`), `--self-test` của hook | `verify_now()` trước; `DENY` ⟹ mã thoát theo bảng mã `be_uploader` (chưa ghi danh: 2), không tạo tệp DB. Kiểm nằm **trong** `install_agy_invocation_hooks.main`, trước lần đọc đầu tiên trong `R`, nên gọi thẳng script, `hooks-check --repair` và bước chuẩn bị hook của worker đều qua cổng; `--uninstall` không qua cổng. Phần ghi của lượt cài (ledger, cấu hình hook) chạy dưới `state.lock` sau `check_cached` với vé. `hooks-check` giữ `.Setup` → `.Refresh` suốt lượt như hiện nay (`check_main`); `--self-test` là tiến trình con của nó nên chỉ dùng `state.lock` quanh lần mở ledger. `setup.ps1` gặp `DENY` ở bước hook hoặc `doctor` ⟹ in *chưa ghi danh, bỏ qua bước này* rồi đi tiếp, không coi là lỗi cài đặt |
| K | Trước mỗi lô gửi và trước ghi HTML | `check_cached` với vé của lượt; `DENY` ⟹ bỏ ảnh chụp |
| L | Lệnh thử nghiệm đọc dữ liệu thật: `run`, `once`, `canary`, `validate`, `agy-census`, `receiver`, `receiver-report`, `status`, `cleanup` (kho prototype), `scripts/schema_probe.py` | **Tắt**: trả `command_disabled`, mã thoát 2, không đọc gì. Hàm bên trong giữ cho test dùng dữ liệu tổng hợp |

Coder liệt kê trong PROGRESS **mọi** lệnh con của `__main__.py`, `desktop_cli.py` và tệp chạy được trong `scripts/`, với nhãn "qua cổng / tắt / không đọc dữ liệu thật". Có đường đọc ngoài bảng ⟹ thêm cổng và ghi GAP.

**Lọc nguồn trước khi đọc:** chỉ giữ nguồn thuộc *công cụ được phép ∩ công cụ người dùng chọn*, lọc **trước** mọi bước tìm kho, tìm tài khoản, dọn hạn lưu. Antigravity: chỉ store `agy-cli`; `agy-app` không được duyệt, kể cả ở callback và `_discover_accounts`. Nguồn BE không quản lý (Gemini, Command Code, OpenCode) không được mở khi chạy dữ liệu thật; lớp đọc và test của chúng giữ nguyên. Luật này áp cả cho chỗ **tự dò và tự thêm nguồn** ở `setup.py` (`discover`, `write_setup_config`, `complete_agy_profile_sources`) và cho tệp cấu hình đã có từ bản cũ: cấu hình thô được lọc **trước lần kiểm thư mục kho đầu tiên** (`load_report_config` và `prepare_refresh_config` gọi `is_dir()` ngay khi nạp), bước tự thêm chỉ thêm từ tập được phép, và lọc lại lần cuối trước khi đọc. Nguồn khai bằng `root` (không có `store`): so đường dẫn **theo chữ**, chưa chạm đĩa, với các kho được phép; không nằm trong kho nào ⟹ bỏ nguồn, báo `source_not_allowed`; nằm trong ⟹ mới kiểm thư mục và `narrow_root`, và **đích sau khi resolve phải vẫn nằm trong đúng kho đó** (junction ở thư mục cha dẫn ra ngoài ⟹ bỏ nguồn, cùng mã). Cả lúc nạp cấu hình lẫn lúc đọc (`validate` gọi lại `narrow_root`) chỉ xét đúng kho đã chọn, không resolve kho khác. Bỏ một nguồn không làm hỏng các nguồn hợp lệ còn lại.

**Chặn theo mốc ghi danh:** mọi đường đọc dữ liệu thật dùng `since = max(since của cấu hình, acceptFromAt)`: báo cáo tại máy (hiện đọc 30 ngày), bản xem hội thoại (3 ngày), callback, sự kiện OTel đến trễ (bỏ sự kiện trước mốc). Nhờ vậy lịch sử gốc của người giữ trước, dù còn trên cùng hồ sơ Windows, không vào báo cáo của người sau. Bản ghi **không có** thời điểm ⟹ bỏ. Áp cả cho số theo **tài khoản** trong báo cáo (Claude Enterprise, ảnh chụp tài khoản Codex, ledger Claude, ledger Antigravity, kiểm hook): số đã gộp mà không tách được phần trước mốc thì **không hiện** — ngày chứa mốc trong bảng theo ngày của nhà cung cấp, và tổng cả đời `lifetimeTokens` của Codex. Các bộ đọc này không có `since` trong cấu hình: ngưỡng là `max(hạn lưu của bộ đọc, acceptFromAt)`, truyền tới cả bộ đọc lồng bên trong (`report_snapshot` → `check` → `_usage`). Một tệp lịch sử có thể chứa cả dòng trước và sau mốc: được giải mã dòng cũ để biết thời điểm hoặc loại bước, nhưng không lưu, không đếm, không hiện.

**Loại credential:** phiên không cho biết loại. Sau khi ghi danh, trước lần đọc đầu tiên, Tool gửi một `POST /ai-usage-batches` thân `{}`, sau khi token đã lưu: guard kiểm loại **trước** khi kiểm thân. 403 `DEVICE.WRONG_COLLECTOR_KIND` ⟹ `INVALID`. **Chỉ** 422 `VALIDATION_ERROR` ⟹ đúng loại, ghi `kindConfirmed = true` cho `enrollmentId` này. 401 áp theo bảng trạng thái ở trên. Lỗi mạng, 429, 5xx, mã khác ⟹ chưa kết luận, `DENY`, thử lại trước lần đọc đầu tiên của lượt sau. Credential nâng cấp từ bản cũ (chưa có `kindConfirmed`) cũng phải qua bước này. Lần gửi thử không ghi dữ liệu usage; BE có thể ghi dấu lần đầu dùng secret (`credential-verifier.service.ts`), nên chỉ gửi sau khi token đã lưu bền.

**Hiển thị:** báo cáo thật cũ chỉ mở được khi `state` là `ACTIVE` hoặc `STOPPED` **và** `enrollmentId` ba nơi trùng; trạng thái khác ⟹ nút xem báo cáo mở bản mẫu (`local-report --demo`).

**Chủ của thư mục cài (P21):** `R/owner.json` = `{schema: 1, ownerKey}`, `ownerKey` = 24 ký tự hex đầu của SHA-256 SID Windows (cách `_instance_name` đang tính). Mọi điểm vào — app khay, `__main__.py`, `desktop_cli.py`, `install_agy_invocation_hooks.main` — kiểm tệp này **trước mọi thao tác khác với `R`**, kể cả mở `desktop.log`:

| `R/owner.json` | Việc |
| --- | --- |
| chưa có | tạo bằng tệp tạm rồi đổi tên **không ghi đè** (mẫu `report.write_report`); hai tài khoản cùng tạo thì chỉ một bên thắng, bên thua đọc lại. Tạo dưới khóa `.Uninstall` mà bộ gỡ đang có sẵn, không chờ; đang gỡ ⟹ `uninstalling`, mã 2, không tạo gì |
| trùng người đang chạy | đi tiếp |
| của người khác, hoặc tệp hỏng / không đọc được | `runtime_other_user`, mã 2: không đọc, ghi hay xóa gì trong `R`; app khay hiện *Thư mục này đang dùng cho tài khoản Windows khác. Hãy giải nén một bản riêng cho bạn.* |

`--help` và `--version` không cần kiểm. Script PowerShell không đụng `R` trước khi Python kiểm chủ: `run_local_report.ps1` gọi lệnh `runtime-check` (chỉ kiểm chủ) ngay sau khi tìm được Python. Khi dọn nhiều `R`, `R` nào có chủ khác thì bỏ khỏi `runtimes`, không xóa. Bộ ghi nền (E–H) và cả hai mức của cổng chỉ **kiểm**, không tạo; không trùng ⟹ `DENY`. Bộ gỡ cũng kiểm và từ chối như trên. `R` từ bản cũ chưa có tệp này: người mở đầu tiên thành chủ; dữ liệu cũ trong đó vẫn bị cổng chặn và bị xóa khi ghi danh hoặc nâng cấp. Tệp thuộc danh sách giữ, còn nguyên sau *Gỡ ghi danh*; gỡ cài đặt xóa nó sau cùng, sau `be-binding.json`. Kiểm này không thay quyền truy cập tệp của Windows: `docs/RUNBOOK-IT.md` khuyên giải nén vào thư mục trong hồ sơ của nhân viên.

### 3.2. Hỏi trước khi thay đổi máy (gói T1b)

- **`codex logout` (P5):** `check_codex` không tự gọi. Thiếu cửa sổ quota ⟹ app khay hỏi *Đăng xuất Codex để đăng nhập lại?*. "Có" ⟹ logout một lần như hiện nay. "Không" ⟹ cảnh báo. `--check-only` và lịch nền: không hỏi, không logout, chỉ trả mã `codex_quota_missing`. Riêng lỗi `codex_quota_missing` **không** chặn cập nhật báo cáo và gửi usage, ở cả app khay (`_ready`) lẫn worker (`_account_block`); lỗi tài khoản khác giữ như cũ.
- **Nhóm hỏi (P16)**, lưu `R/desktop-consents.json` `{groups: {<nhóm>: {answer, at}}}`:

| Nhóm | Nội dung | Hỏi khi |
| --- | --- | --- |
| `INSTALL_CLI` | cài CLI còn thiếu (tách khỏi cờ `install` đang gộp cả telemetry ở `desktop_setup.py:511–528`) | cần cài |
| `STARTUP` | khởi động cùng Windows | mở app lần đầu |
| `AGY_HOOKS` | hook + statusLine Antigravity | `ACTIVE` và có chọn Antigravity |
| `CLAUDE_TELEMETRY` | telemetry Claude | `ACTIVE` và có chọn Claude |
| `SCHEDULE` | tạo lịch 17:00 (chỉ là lịch nhắc; **không** phải đồng ý gửi, xem §3.5) | sau ghi danh |

  Mỗi nhóm hỏi **một lần**; ghi danh mới xóa tệp này nên hỏi lại từ đầu, kể cả nhóm đã trả lời trước khi ghi danh; đổi được ở màn điều khiển. Chưa trả lời ⟹ coi là "không". "Không" với hook hoặc telemetry **đã cài từ bản cũ** ⟹ gỡ bằng hàm gỡ sẵn có. Tự sửa hook (`_tick_hooks`, `initialize_packaged_hooks`) chỉ chạy khi `AGY_HOOKS = có`.
- **Bản nguồn:** `setup.ps1` hỏi có / không cho nhóm nó thực hiện; chạy không tương tác ⟹ coi là "không", trừ khi truyền cờ rõ ràng cho nhóm đó. `-SkipSchedule` giữ nguyên nghĩa.

### 3.3. Ghi danh, đổi người giữ, gỡ (gói T1c)

**Hai thao tác tách rời.** Dọn bản cài cũ không được đụng tới lần ghi danh mới ở `B`.

| Hàm | Việc |
| --- | --- |
| `close_enrollment(B, enrollmentId)` | Dưới `state.lock`, chỉ khi `enrollmentId` ở `B` đúng là lần được chỉ định: `state = CLOSED`, `epoch` mới. Mọi callback, vé, yêu cầu chờ mất hiệu lực. Bộ ghi kiểm và ghi dưới cùng khóa này, nên khi hàm trả về không còn lần ghi nào đang dở. Khác ⟹ không đổi gì |
| `wipe_runtime(R, lease)` | Chỉ đổi `R`. Bên gọi đã giữ khóa app khay, `.Setup` và `.Refresh` nên không còn tiến trình cài đặt, worker hay app khay khác đang chạy. Hủy yêu cầu chờ / grant của broker; app khay đóng bộ nhận OTel và `desktop.log` của chính nó (mở lại sau khi xong); xóa trạng thái tài khoản trong bộ nhớ; gỡ hook / statusLine và telemetry bằng hàm gỡ sẵn có; xóa **mọi thứ trong `R` trừ danh sách giữ** (tệp đang bị giữ tạm, WinError 5 / 32, thử lại tối đa 2 giây); liệt kê lại, còn sót ⟹ `wipe_incomplete` kèm tên tệp |

**Tiến trình khác đụng `R` lúc xóa:** điều phải chặn là **ghi hoặc tạo lại** tệp sau khi xóa. Mọi đường ghi thuộc đúng một loại dưới đây, nên khi bên xóa đã giữ đủ khóa và cổng đã `DENY` thì không còn đường nào ghi được.

| Loại | Đường ghi | Luật |
| --- | --- | --- |
| Lượt chạy và báo cáo | worker, `scheduled-run`, `be-upload`, `provider-status`, `local-report` kể cả `--demo` | giữ `.Refresh` từ trước lần mở đầu tiên tới sau lần ghi cuối. Dòng lệnh chờ tối đa 10 giây, hết giờ ⟹ `collector_busy`; worker chờ như hiện nay. Dưới khóa, đường dữ liệu thật kiểm lại binding. Worker gọi `local-report` thì dùng khóa đang giữ, không lấy lại. Thiếu cấu hình thì tạo ngay dưới `.Refresh`, không xin `.Setup`. `local-report --open` mở HTML / viewer **trước khi nhả khóa**, sau khi Python đã kiểm cả hai tệp đúng như launcher đang kiểm (chế độ thường / nhạy cảm, mẫu tên, nằm trong `R/reports`); sai một tệp ⟹ không mở tệp nào. `run_local_report.ps1` dùng cờ này, không tự mở |
| Cài đặt | `desktop-setup`, `setup`, `hooks-check`, **mọi** lượt cài / sửa / gỡ hook, `claude-telemetry install` / `uninstall` | giữ `.Setup`, chờ như trên (`desktop-setup` và `hooks-check` không chờ, như hiện nay). `hooks-check --repair`, `desktop-setup` và `wipe_runtime` truyền khóa đang giữ xuống, không lấy lại. Worker **không** cài hook khi đang giữ `.Refresh`: làm sau khi nhả, lấy `.Setup`, hỏi lại cổng **bằng vé của chính lượt vừa chạy** (đã đổi lần ghi danh ⟹ bỏ cả bước, không ghi trạng thái), truyền khóa xuống bộ cài và giữ tới sau lần ghi tệp trạng thái hook cuối cùng. `setup_main` lấy `.Setup` **trước** khi gọi `WindowsCleanupGuard.is_blocked()`, vì hàm này có nhánh ghi lại `desktop-state.json` |
| Ghi nền | hook, statusLine, bộ nhận OTel, `--self-test` | giữ `state.lock` từ lúc kiểm cổng tới khi đóng tệp; mỗi lần giữ là một giao dịch ngắn |
| Kết quả lượt | `scheduled-upload-status.json`, `desktop-requests/*.json` (broker và `scheduled-run`) | mỗi yêu cầu nhớ `enrollmentId` lúc được tạo. Ghi dưới `state.lock`, chỉ khi ID đó còn trùng cả binding lẫn trạng thái ở `B`, `state` khác `CLOSED`, không `uninstalling`; khác ⟹ bỏ, không ghi. Yêu cầu tạo khi chưa ghi danh ⟹ trả lỗi ngay, không ghi tệp |

Không cần khóa:
- **Đường chỉ đọc** (`run_local_report.ps1` đọc tệp cấu hình, `claude-telemetry status`, bộ nhận đọc cấu hình của nó, lựa chọn công cụ, đọc binding trước khi lấy khóa): đang mở đúng lúc xóa thì tệp đó không xóa được ⟹ thử lại, hết hạn ⟹ `wipe_incomplete`, chưa gửi mã, làm lại được. Đường đọc **dữ liệu thật** vẫn phải qua cổng và thuộc loại một.
- `owner.json`: thuộc danh sách giữ, không có dữ liệu nhân viên, tạo dưới khóa `.Uninstall` (P21). `usage-blocked.json` cũng thuộc danh sách giữ; mọi lần ghi nằm trong lượt đang giữ `.Refresh` hoặc `.Setup`, không tự tạo thư mục `R`.
- Tệp của chính app khay (`desktop-state.json`, `desktop-preferences.json`, lựa chọn công cụ, `desktop-account-policy.json`, `login/`): bên xóa đang giữ khóa app khay nên không có app khay nào khác.
- Công cụ dựng gói và chuẩn bị demo cho lập trình viên (`build_desktop.py`, `build_package.py`, `prepare_demo.py`): không có trong gói giao cho nhân viên. `setup.ps1 -VenvDir` có trong gói bản nguồn: đích trùng `R` hoặc nằm trong `R`, kể cả qua junction ⟹ từ chối trước khi đọc, xóa hay tạo gì.
- Kết quả lượt trả qua IPC cho đúng tiến trình đã gửi yêu cầu: chỉ có mã, giờ và đường dẫn, không có số liệu.

`close_enrollment` nhả `state.lock` trước khi bên xóa chờ bất cứ tiến trình nào, và trước khi hủy hàng chờ của broker.

**Ai được xóa:** `desktop.log` do app khay mở suốt đời tiến trình, nên tiến trình khác không xóa được. Vì vậy:

- Ghi danh, gỡ ghi danh trong app khay: chạy ngay trong app khay, chỉ khi không có lượt cài CLI, đăng nhập, kiểm hook hay cập nhật nào đang chạy; có ⟹ `collector_busy`.
- `be-enroll`, `be-forget` từ dòng lệnh: lấy khóa app khay; app đang mở ⟹ `app_running`, mã 2, không đổi gì, hướng dẫn làm trong cửa sổ điều khiển hoặc thoát app.
- Gắn lại và *Nâng cấp từ bản cũ*: app khay tự làm lúc khởi động, **trước** khi mở `desktop.log`. Worker do app khay gọi không tự xóa: thoát hẳn, nhả `.Refresh`, trả `rebind_required`; app khay gắn lại rồi chạy lại lượt đó đúng một lần. Lượt chạy không có app khay (`scheduled-run`, dòng lệnh) tự lấy khóa app khay.

`wipe_runtime` **nhận** khóa `refresh_lease` từ bên gọi, không tự lấy: khóa này không lấy lại được trong cùng tiến trình (`desktop_coordination.py:15–32`), tự lấy sẽ tự chờ 600 giây. Không theo symlink / junction (kiểm sẵn có `desktop_cleanup.py:34–90`).

| Giữ lại trong `R` | Vì sao |
| --- | --- |
| `owner.json`, `be-binding.json` | chủ của thư mục cài; nhớ `B` và bước đang dở |
| `desktop-setup-selected.json` | đường dẫn CLI đã chọn, không có dữ liệu nhân viên |
| `desktop-preferences.json`, `usage-blocked.json` | tùy chọn khởi động, phiên bản CLI bị chặn |
| `antigravity-invocation-install.json`, `claude-telemetry.json` và bản sao lưu cấu hình | chỉ khi bước gỡ hook / telemetry **không** gỡ được; khi đó hàm trả `wipe_incomplete` |

`desktop-setup-downloads/`, `desktop-setup-owned.json` và `desktop-git/` **cũng bị xóa**: chỉ là bộ cài, tải lại được, mà `output_dir` của báo cáo có thể trỏ vào bất kỳ thư mục con nào của `R` nên không được tin là sạch.

**Không** xóa lịch sử gốc của ứng dụng AI (đã bị chặn bằng mốc ghi danh, §3.1).

**Ghi danh** (`be_uploader.enroll`; app khay hiện **chưa có** màn này — T1c thêm ô địa chỉ máy chủ, ô mã, nút *Ghi danh* và *Gỡ ghi danh*, `B` mặc định của lịch), giữ khóa app khay, `.Setup` và `.Refresh` từ đầu tới cuối:

1. **Phân loại**, không ghi hay xóa gì (không dùng `failure_of` ở bước này):

| `B` đang có | Việc |
| --- | --- |
| không credential | sang bước 2 |
| `state = CLOSED` (lần trước dọn dở) | sang bước 2 |
| credential **chưa** token (đang chờ), cùng máy chủ | sang bước 3 với đúng `install_key` và `enrollment_id` đó; binding của `R` không mang ID này ⟹ `wipe_runtime(R)` trước |
| credential **chưa** token, **khác** máy chủ | dừng `pending_other_server`, giữ nguyên; muốn đổi máy chủ thì *Gỡ ghi danh* trước |
| token, credential **chưa có** `enrollment_id` (bản cũ) | chạy *Nâng cấp từ bản cũ* bên dưới, rồi phân loại lại |
| token, `enrollmentId` ba nơi trùng, `kindConfirmed` **chưa** `true` — bất kể `state` là `NOT_ENROLLED` hay một lượt khác đã GET và ghi `ACTIVE` (mất điện sau khi lưu token hoặc sau nâng cấp) | sang bước 5, không cần mã |
| token, `kindConfirmed = true`, GET trả được phiên | từ chối `already_enrolled`; muốn ghi danh lại phải *Gỡ ghi danh* trước |
| token, GET lỗi mạng / 429 / 5xx | dừng `retry_later` |
| token, GET 401 `REVOKED` / `EXPIRED` | sang bước 2 |
| token, GET 401 khác; hoặc tệp hỏng | dừng `credential_invalid`; IT kiểm rồi dùng *Gỡ ghi danh*. (GET không kiểm loại; sai loại do lần gửi thử ở bước 5 phát hiện) |
| lỗi đọc tệp | dừng `credential_unreadable`, không ghi hay xóa gì |

2. `close_enrollment` lần cũ, rồi `wipe_runtime` cho `R` này **và mọi `R` trong `runtimes`** còn tồn tại (khóa `.Refresh` theo người dùng Windows, dùng chung mọi bản cài). Đường dẫn không còn ⟹ bỏ khỏi danh sách. Lỗi ⟹ dừng, **không** gửi mã; lần sau làm lại từ bước 1.
3. Dưới `state.lock`, ghi theo thứ tự: credential **không** token (`base_url`, `install_key`, `enrollment_id`; ghi danh dở thì dùng lại giá trị cũ); `collection-state.json` `NOT_ENROLLED` cùng `enrollmentId`, `epoch` mới, `runtimes = [R]`, không `autoSend`, không `kindConfirmed`; `be-binding.json`; rồi xóa `be-upload-state.json` và `.be-*.tmp`. Bước này chạy lại bao nhiêu lần cũng ra cùng kết quả, nên mất điện giữa chừng chỉ cần làm lại từ bước 1.
4. `POST /device-enrollments`. Mã sai ⟹ báo lỗi, giữ nguyên trạng thái chờ.
5. Lưu token dưới `state.lock`; gọi GET phiên và áp trạng thái; rồi gửi thử để kiểm loại credential (§3.1). Ghi `kindConfirmed = true` là lần ghi **cuối cùng** và là điểm hoàn tất ghi danh: trước nó, chạy lại luôn vào bước 5; sau nó, lần ghi danh đã xong.

**Bản cài khác hoặc bản cũ:** mọi lượt chạy đọc binding **trước** khi lấy `.Refresh`; cần gắn lại thì tiến trình giữ khóa app khay lấy `.Setup` → `.Refresh` (chờ tối đa 10 giây, hết giờ ⟹ `collector_busy`), kiểm lại binding và ID dưới hai khóa, dọn và gắn, nhả cả hai, rồi mới vào lượt chạy bình thường. Đã giữ `.Refresh` mới thấy lệch ⟹ dừng lượt `rebind_required`, nhả khóa, gắn lại rồi làm lại từ đầu **một** lần; không lấy `.Setup` khi đang giữ `.Refresh`. `wipe_runtime` trả `wipe_incomplete` ⟹ dừng: giữ binding cũ, **không** thêm `R` vào `runtimes`, không ghi binding mới, cổng vẫn `DENY`. Điều kiện gắn lại: `enrollmentId` trong `be-binding.json` thiếu hoặc khác `B` ⟹ **chỉ** `wipe_runtime(R, lease)`, rồi dưới `state.lock` đối chiếu lại ID, thêm `R` vào `runtimes` **trước**, ghi binding **sau** (mất điện ở giữa ⟹ `R` có trong danh sách dọn mà cổng vẫn `DENY`); ngoài `runtimes`, `B` không đổi. **Nâng cấp từ bản cũ** (credential có token, chưa có `enrollment_id`): `wipe_runtime(R)`, rồi dưới `state.lock`: tạo ID mới; ghi `collection-state.json` `NOT_ENROLLED` (có `runtimes = [R]`); ghi binding; xóa checkpoint cũ; ghi `enrollment_id` vào credential **cuối cùng**; sau đó như bước 5. Mất điện trước lần ghi cuối ⟹ credential vẫn thiếu `enrollment_id` nên lượt sau nhận ra và làm lại từ đầu với ID mới; sau lần ghi cuối ⟹ ba nơi trùng, `NOT_ENROLLED`, đi tiếp bước 5. Chủ ý dọn cả khi có thể vẫn là người cũ: bản cũ không ghi dữ liệu thuộc lần ghi danh nào, và số gửi BE dựng lại được từ lịch sử gốc. Bộ ghi nền không tự dọn, chỉ `DENY`. Bản cài từ trước 5A chưa từng chạy lại thì không có trong `runtimes`; runbook IT nêu bước tìm và gỡ các bản này khi đổi người giữ.

**Gỡ ghi danh** (`be-forget`): binding phải trùng `enrollmentId` trong tệp trạng thái của `B`, kể cả khi credential đã mất và `state = CLOSED` (lần trước dở); không trùng ⟹ chỉ `wipe_runtime`; `close_enrollment` → `wipe_runtime` cho mọi `R` trong `runtimes` → dưới `state.lock` xóa credential, checkpoint, `.be-*.tmp`, rồi `collection-state.json` **cuối cùng**. Mất điện giữa chừng ⟹ `state` còn `CLOSED`: gỡ lại thì dọn tiếp, nhập mã mới thì vào bước 2; **không** đường nào nối lại lần ghi danh cũ. Màn hình nhắc IT thu hồi trên hệ thống, vì credential phía BE còn hiệu lực tới khi IT thu hồi.

**Gỡ cài đặt (P15):** `desktop_uninstall.uninstall` luôn xóa dữ liệu; sau bước `stop`, ba khóa lấy bằng cùng một hàm với ghi danh (thay `_idle`) và được truyền xuống `wipe_runtime`; bỏ lựa chọn giữ dữ liệu ở giao diện. Trước lần xóa đầu tiên ghi `uninstalling: true` vào `be-binding.json`; tệp này xóa sau mọi mục khác, khi đã kiểm chúng vắng mặt; chỉ `owner.json` xóa sau nó.

| Tình huống | Bước `credential` (chạy **trước** bước `data`) |
| --- | --- |
| binding trùng `B`; hoặc `uninstalling`, `B` không còn credential, và `enrollmentId` trong tệp trạng thái trùng binding hoặc tệp đó đã mất (lần trước dở) | **đúng** các bước *Gỡ ghi danh*, gồm `wipe_runtime` cho chính `R` này: `CLOSED` và `runtimes` ở `B` chỉ mất sau khi mọi `R` đã sạch. Bước `data` sau đó xóa phần còn lại của `R`. **Giữ** `state.lock`: tệp rỗng, xóa nó làm hai tiến trình có thể khóa hai tệp khác nhau |
| `B` đã thuộc lần ghi danh khác (theo credential hoặc tệp trạng thái) | giữ `B`, bỏ `R` khỏi `runtimes`, báo `credential_of_other_installation`, đi tiếp |
| không có binding **và** `R` không có tệp dữ liệu nào **và** `B` mặc định của lịch không có credential | chưa từng ghi danh, đi tiếp |
| còn lại (binding hỏng, mất binding, xóa lỗi) | `credential_failed`, dừng như lỗi các bước hiện có, chương trình còn nguyên để chạy lại; **không** báo gỡ xong |

### 3.4. Gửi, biên nhận, gửi bù (gói T2)

- **Chỉ usage (P12, làm ngay ở T1a** để không mốc nào của gói 5A gửi trạng thái đăng nhập**):** `upload()` không dựng, không gửi `ai-tool-status-snapshots`; không có cờ nào bật lại. Cờ `--no-status` vẫn được nhận và không có tác dụng. `be_status.py` và test giữ nguyên cho đợt sau. Báo cáo HTML tại máy vẫn hiện quota như cũ.
- **Cửa sổ** `[since, until)`: `since = max(acceptFromAt, 00:00 của (hôm nay − 13))`, `until = min(giờ hiện tại, acceptUntilAt)`, theo múi giờ của phiên; `acceptFromAt = null` hoặc `since ≥ until` ⟹ `empty_window`. **Cặp cần gửi** = mỗi (công cụ được chọn, ngày trong cửa sổ) chưa *đã xong*; hôm nay luôn cần gửi. Biên phải mở: sự kiện đúng `since` được đếm, đúng `until` không (đổi so sánh ở `store.py:83`, `validation.py:388`). Thu **một** lần cho trọn cửa sổ (sửa ở §10.10 khoản 4, `D25-12`); request chỉ chứa các cặp cần gửi; chia lô ≤ 7 ngày theo thứ tự ngày tăng, gửi tuần tự, cùng `generatedAt`.
- **Ngày biên:** chỉ gửi `COVERED` khi **trọn** ngày địa phương nằm trong cửa sổ; ngày đầu bắt đầu giữa ngày và ngày cuối chưa hết ⟹ hạ `COVERED` xuống `PARTIAL`, chỉ đếm sự kiện trong cửa sổ. BE từ chối cả ngày nếu sai (`ai-usage-day.policy.ts`, `INVALID_COVERAGE`).
- **Biên nhận:** mỗi lô phải nhận đúng một kết quả cho mỗi ngày đã gửi, `outcome` thuộc ba giá trị của hợp đồng, `reasonCode` là một trong **năm** mã khi `REJECTED` và `null` ở hai kết quả còn lại: bốn mã hiện có (`OUTSIDE_WINDOW`, `NOT_IN_ALLOWLIST`, `FUTURE_GENERATED_AT`, `INVALID_COVERAGE`) và `VALUE_OUT_OF_RANGE`, BE sẽ trả từ Đợt 6 khi số vượt trần (`D24-41`); Tool phải biết mã này **trước** khi BE phát hành. Thiếu, thừa, trùng hoặc lạ ⟹ dừng lượt `bad_receipt`; `done` của lô đó không đổi. Lô bị 413 chia đôi: mỗi nửa là một lô riêng, tự kiểm biên nhận và tự lưu checkpoint.
- **Checkpoint** `B/be-upload-state.json`: `{enrollmentId, done: { <công cụ>: [ngày…] }, counted: { <công cụ>: { <ngày>: {responses, totalTokens} } }, lastRunAt, lastResult}`, ghi nguyên tử dưới `state.lock`: `counted` ngay sau khi dựng số, **trước** POST đầu tiên của lượt, kể cả khi lượt không gửi được; `done`, `lastRunAt`, `lastResult` **sau** biên nhận hợp lệ của từng lô; bỏ ngày cũ hơn 14 ngày. Một cặp (công cụ, ngày) *đã xong* khi ngày đó **trước hôm nay**, cặp có trong lô, và:
  - ngày được `ACCEPTED` / `UNCHANGED`, công cụ đó không phải `NOT_OBSERVABLE` và cặp **không** nằm trong `missing`; hoặc
  - ngày bị `REJECTED` với `OUTSIDE_WINDOW` / `NOT_IN_ALLOWLIST` / `VALUE_OUT_OF_RANGE` (gửi lại cũng không khác).

  `FUTURE_GENERATED_AT`, `INVALID_COVERAGE`, công cụ `NOT_OBSERVABLE` ⟹ chưa xong, lượt sau gửi lại **đúng cặp đó**. Ghi theo từng công cụ vì một lượt có thể chỉ gồm một phần công cụ (tự gửi §3.5, người dùng chọn lại). Cặp trong `missing` còn được thử lại tới hết 14 ngày: log phục hồi thì gửi số đủ. Cặp đã xong không gửi lại. `enrollmentId` khác hiện tại ⟹ bỏ checkpoint. *Đã xong* nghĩa là BE đã xác nhận **ngày** đó; BE có thể bỏ riêng một công cụ ngoài danh sách của ngày cũ mà không báo, nên màn hình không nói "đã lưu từng công cụ".
- **Gửi số vừa dựng.** Tool gửi đúng số đếm được từ log trong cửa sổ, không nhớ số cũ để gửi thay. BE giữ mức lớn nhất (P20, §4.3), nên gửi lại, gửi trễ, mất biên nhận, log vơi đi, nâng cấp Tool hay ghi danh lại đều không hạ số đang có; `ACCEPTED` / `UNCHANGED` nghĩa là BE đang giữ **ít nhất** số vừa gửi. `counted` = mức lớn nhất Tool từng dựng, **chỉ** để báo log đã vơi: số vừa dựng thấp hơn `counted` ở một trường, trừ ngày mà `since` rơi vào **giữa** ngày ⟹ gửi số vừa dựng với `COVERED` hạ xuống `PARTIAL`, ghi cặp vào `missing`. Bỏ mục cũ hơn 14 ngày.
- **Mốc được phép thu:** mỗi lô gửi kèm `acceptFromAt` lấy từ **vé** của lượt, là mốc đã dùng để dựng số; gửi **nguyên chuỗi** GET đã trả, không định dạng lại (mất mili giây sẽ bị 409 mãi). BE trả 409 `DEVICE.ACCEPT_WINDOW_CHANGED` ⟹ không ghi `done` cho lô đó, bỏ ảnh chụp của lượt, `verify_now()` rồi dựng và gửi lại **một** lần; vẫn 409 ⟹ dừng lượt `retry_later`. Lô đã được nhận trước đó trong lượt giữ nguyên. **Đồng ý của lượt** được kiểm một lần khi lượt bắt đầu (`D22-39`): lần dựng lại sau 409 thuộc cùng lượt nên **không** hỏi lại, miễn `enrollmentId` không đổi và tập công cụ **của lượt** (công cụ được phép ∩ công cụ người dùng chọn, hoặc ∩ `autoSend.tools`) không rộng hơn; khác ⟹ dừng lượt, hỏi lại. `check_cached` từ chối trước khi gửi chỉ vì `acceptFromAt` đổi ⟹ xử lý như 409; hai trường hợp tính chung **một** lần dựng lại. Đồng ý còn **đang chờ** (lượt chưa bắt đầu) vẫn theo §3.5: `epoch` đổi là hủy.
- Ngày không còn công cụ nào ⟹ bỏ ngày; không còn ngày nào ⟹ `NOTHING_TO_SEND`.
- **Gộp nhiều kho của một công cụ trong ngày (P13)** ở `be_batch.build_days`:

| Các nguồn trong ngày | Kết quả |
| --- | --- |
| mọi nguồn đọc được | cộng số; `coverage` yếu nhất (như hiện nay) |
| có nguồn lỗi, tổng số nguồn đọc được > 0 (response hoặc token) | cộng số đọc được, `PARTIAL` |
| có nguồn lỗi (`refused`, `error`, `deferred`, hoặc thiếu tổng token), nguồn đọc được đều bằng 0 | `NOT_OBSERVABLE`, 0, 0 |
| mọi nguồn lỗi | `NOT_OBSERVABLE`, 0, 0 |

- **Phần thiếu (P14):** `missing: [{date, tools}]` — gồm (1) cặp cần gửi của ngày trước hôm nay mà công cụ đó không `COVERED` và không có số dương; (2) cặp của **mọi** ngày, kể cả hôm nay, có số vừa dựng thấp hơn `counted` (luật ở trên); tính lại ở **mỗi** lượt; kho không tồn tại ⟹ mọi ngày của công cụ đó. Ngày đứng trước bản ghi sớm nhất còn lại trong kho ⟹ không được coi `COVERED`. Mốc này lấy từ sự kiện sớm nhất đọc được trong cửa sổ, và từ **tên hoặc ngày sửa** của tệp phiên cũ hơn cửa sổ (chỉ xem thông tin tệp, không mở nội dung trước `acceptFromAt`); `day_coverage` của báo cáo suy từ cửa sổ nên không dùng làm bằng chứng. Một ngày bị xóa sạch ở **giữa** kho thì Tool không phân biệt được với ngày không dùng; khi đó gửi 0, và BE không bao giờ kết luận "không dùng" từ collector (`canConcludeAbsence = false`). `missing` nói về **nguồn trên máy**, độc lập với `result`, và luôn được hiện.
- **Kết quả lượt:** `{result, days: [{date, outcome, reasonCode}], missing}`:

| `result` | Khi | Mã thoát `be-upload` |
| --- | --- | --- |
| `COMPLETE` | có gửi, mọi ngày `ACCEPTED` / `UNCHANGED` | 0 |
| `PARTIAL` | có ít nhất một `REJECTED` | **7** (mới) |
| `NOTHING_TO_SEND` | không có ngày nào để gửi | 0 |

  `uploaded: true` chỉ khi `COMPLETE`. `result`, `days`, `missing` và mã thoát gốc (gồm 6, 7) đi nguyên qua worker → app khay → broker → `scheduled-upload-status.json`; hiện `desktop_worker.py:243–255`, `desktop.py:125–131`, `desktop_requests.py:139–142, 279–282` coi mọi mã khác 0 là lỗi và bỏ mảng. `scheduled-run` ghi đủ `result`, `days`, `missing` và mã thoát gốc cho cả nhánh EXE lẫn bản nguồn (§3.1 D). Khi app khay nhận việc và lệnh của lịch đã tách ra, broker ghi kết quả cuối vào cùng tệp đó. Màn điều khiển hiện ba trường hợp khác nhau, liệt kê ngày bị từ chối kèm lý do và `missing`. Dọn báo cáo sau lượt chạy ở mã 0 và 7.
- **Bị dừng giữa lượt:** 403 / 401 ở lô nào ⟹ ghi trạng thái §3.1, không gửi lô sau; `STOPPED` ⟹ checkpoint của lô đã nhận giữ nguyên; `REVOKED` ⟹ checkpoint bị xóa, kết quả lượt vẫn liệt kê ngày đã nhận. Lượt dừng vì lỗi (4, 5, 6…) sau khi đã có lô được nhận ⟹ kết quả vẫn liệt kê các ngày đã nhận. Với `STOPPED`, bỏ lời gọi `forget_upload_state` hiện nay: `acceptFromAt` mới của phiên đã giới hạn cửa sổ khi bật lại.

### 3.5. Lịch, xác nhận, hiển thị (gói T3)

- **Tự gửi (P9):** hộp xác nhận lượt gửi hiện **trước** mọi thao tác đọc phục vụ lượt đó và gắn với (`enrollmentId`, `epoch`, tập công cụ); một giá trị đổi trong lúc hộp còn mở hoặc yêu cầu còn chờ ⟹ đồng ý đó bị hủy, hỏi lại. Hộp có ô *Từ nay tự gửi hằng ngày*. Không chọn ⟹ chỉ đồng ý **lượt này**, `autoSend` không đổi. Chọn ⟹ lưu `autoSend = {agreedAt, tools}` trong `B/collection-state.json`, `tools` = công cụ gửi ở lượt đó. Lịch chạy mà `autoSend` có ⟹ tự gửi, chỉ các công cụ trong `tools`; có công cụ mới được phép ⟹ hỏi riêng cho công cụ mới; chỉ khi chọn lại ô tự gửi thì công cụ đó mới vào `tools`. Công cụ bị rút khỏi phạm vi được phép ⟹ không gửi, vẫn giữ trong `tools`. Bỏ được ở màn điều khiển. Ghi danh mới ⟹ mất (§3.3).
- **Bản nguồn** không có giao diện: lệnh `auto-send on|off --state DIR`; lịch chạy khi chưa bật ⟹ không đọc, không gửi, ghi `awaiting_consent` vào `scheduled-upload-status.json`.
- **Báo cáo HTML:** sửa hai câu ở `report_html.py` (dòng 1921, 1945). Bản tạo trong lượt gửi ghi phạm vi thực: *Đã gửi lên máy chủ công ty: số phản hồi, tổng token và mức bao phủ theo ngày của <công cụ>, từ <ngày> đến <ngày>. Không gửi nội dung hội thoại, email hay hạn mức.* Bản chỉ cập nhật tại máy: *Báo cáo này chưa được gửi đi*. Câu này dựng từ biên nhận đã xác thực, ghi vào HTML **sau** khi lượt gửi kết thúc:

| Biên nhận trong lượt | Câu |
| --- | --- |
| mọi ngày được nhận | *Đã gửi lên máy chủ công ty…* |
| có ngày được nhận, phần còn lại bị từ chối hoặc lỗi | *Đã gửi một phần*, liệt kê ngày đã nhận và ngày chưa; công cụ ghi là "đã gửi trong yêu cầu", không nói BE đã lưu từng công cụ |
| chưa có ngày nào được nhận | *Báo cáo này chưa được gửi đi* |
- **Thông báo cho nhân viên:** màn ghi danh, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md` nêu: từng kho lịch sử Tool đọc và ứng dụng nào ghi vào đó (P6); trường được gửi và không gửi; **email tài khoản AI được đọc và lưu tại máy, không gửi** (`QĐ-131i`); thay đổi cấu hình Claude / Antigravity; dừng, gỡ ghi danh, gỡ cài đặt làm gì.
- **Runbook IT** `docs/RUNBOOK-IT.md` (Tool-SEP): đổi người giữ, gồm ca đổi cả tài khoản Windows (gỡ bản cũ bằng tài khoản cũ; không vào được tài khoản đó thì xóa cả thư mục cài, xóa `%LOCALAPPDATA%\ai-collector-test` của hồ sơ cũ và thu hồi credential trên hệ thống); nhân viên bị khóa tạm rồi mở lại ⟹ cấp mã ghi danh mới (P17), BE không đổi `acceptFromAt` khi cấp lại mã cho cùng đăng ký, nên usage trong lúc khóa vẫn được gửi bù như lúc mất mạng (tối đa 14 ngày); IT không muốn thu khoảng đó thì dừng thu rồi cho nhân viên xác nhận lại để có mốc mới; dừng thu; gỡ.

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
- `AiUsageBatchService.process`, sau `recordAccepted`, trong cùng giao dịch:
  1. tập ứng dụng = `applicationId` của các dòng **đã được chấp nhận** (`verdict.rows`) mà `changed` có và `responses > 0`, không trùng, tăng dần; rỗng ⟹ không làm gì;
  2. người giữ của đăng ký qua `DevicesApi.registrationHolders([registrationId], tx)`; rỗng ⟹ không làm gì;
  3. phát **một** sự kiện `{ applicationIds, employeeIds }`.
- `optimization/usage-rules/collector/usage-collector.listener.ts` (mới, có `binds`, khai trong `OptimizationModule`; đặt ở thư mục con vì `usage-rules/` đã đủ 25 tệp; `UsageModule` khai và export điểm mở rộng):
  1. **ngoài** savepoint: lấy `pg_advisory_xact_lock` cho từng khóa `usage-evidence:<applicationId>:<employeeId>`, theo chuỗi tăng dần. Khóa sống tới khi giao dịch batch kết thúc, kể cả khi phần luật bị hoàn tác;
  2. **trong** một `rules.fenced`: `UsageNegationService.negateForPeople(tx, { applicationIds, employeeIds }, now)`.
- `negateForPeople` (mới): `employeeIds` hoặc `applicationIds` rỗng ⟹ trả 0, không truy vấn. Lấy id mọi khuyến nghị `G3`/`G4` chưa đóng của những người này ở các ứng dụng đó, trong tổ chức hiện hành (lọc trong truy vấn); khóa **một** lần bằng `GhostSeatRepo.lockMany` (theo id trên toàn tập — khóa lần lượt theo ứng dụng có thể ngược thứ tự với duyệt lô và leo thang); dùng bản ghi `lockMany` trả về, bỏ bản ghi đã đóng, không còn đúng tổ chức / người / ứng dụng / nhóm, hoặc không có `seatChainId` hay `usableOn`; đọc bằng chứng theo từng ứng dụng, lọc ngày từ `usableOn` của đúng chuỗi, gọi `react`. Lỗi luật ⟹ hoàn tác toàn bộ phần này, ghi log như `UsageImportListener`, batch vẫn commit; lượt quét tuần bù. `negateForApplication` không đổi.
- **Chạy song song với lượt quét tuần.** Lượt tuần đọc bằng chứng của cả ứng dụng **trước** giao dịch từng seat, nên có thể kết luận từ dữ liệu cũ. Sửa ở `UsageRulesSeatService`:
  1. mở đầu giao dịch của từng seat, **trước `judge`** và trước mọi khóa khuyến nghị, lấy cùng khóa `usage-evidence:<ứng dụng>:<người>`. Lấy muộn hơn (ở bước tạo) sẽ vòng chờ: lượt tuần giữ khuyến nghị chờ khóa này, batch giữ khóa này chờ khuyến nghị;
  2. **sau khi có khóa**, luôn đọc lại `evidenceFor({ applicationId, employeeIds: [người giữ seat], asOf: run.today }, tx)` (Read Committed), dựng lại `verdictOfSources` (giữ phép lọc nguồn của `K1` trong `judge`), và dùng bản mới cho **toàn bộ** phần còn lại: cổng, đánh giá, `react`, trạng thái seat, bằng chứng lưu. `evidenceFor` thu hẹp một người vẫn trả vùng phủ, nguồn và danh tính chưa khớp của cả ứng dụng. Không đặt điều kiện để bỏ lần đọc này: `received_at` là giờ **bắt đầu** giao dịch nên không cho biết dữ liệu mới, và người chưa có dòng collector vẫn chịu ảnh hưởng khi máy khác thêm nguồn collector đầu tiên của ứng dụng. Job chạy tuần một lần, chi phí thêm chấp nhận được.
- Thứ tự khóa của batch: đăng ký `FOR SHARE` → dòng `ai_usage_days` → credential → `usage-evidence` → khuyến nghị. Lượt tuần: `usage-evidence` → khuyến nghị → trạng thái seat; lượt tuần không khóa ba thứ đầu nên không có vòng. Khóa `usage-evidence` **không** thuộc tầng 0: ghi vào `docs/rules/database-business.md` theo vị trí của từng luồng như trên, giữ tới hết giao dịch ngoài.
- **Hết giờ chờ khóa `usage-evidence`** (ngoài savepoint) ⟹ cả giao dịch nhận dữ liệu rollback, trả lỗi tạm thời 503 như hiện có, không biên nhận; Tool gửi lại ở lượt sau. Khác với lỗi luật bên trong savepoint: batch vẫn commit.
- Chỉ phủ định hoặc gắn cờ; không sinh khuyến nghị mới (`US-10-03` AC-12).

### 4.3. Nhận lô: giữ mức lớn nhất, kiểm mốc thu (P20)

1. **Gộp khi trùng (đăng ký, công cụ, ngày)** ở `AiUsageRepo.upsertDays`, giữ hai câu trong cùng giao dịch. Câu (1) `INSERT … ON CONFLICT DO UPDATE … WHERE` số hoặc mức bao phủ đổi, có `RETURNING`, bỏ điều kiện theo `generated_at`. Câu (2) là câu `UPDATE` thứ hai hiện có, **bỏ** điều kiện `content_hash`: tăng `generated_at` cho mọi cặp trong lô đang có giờ nhỏ hơn. Câu (1) đã khóa mọi hàng nên câu (2) không thêm vòng chờ. Luật gộp:

| Số gửi so với số đang có | Lưu |
| --- | --- |
| lớn hơn ở ít nhất một trường, không thấp hơn ở trường nào | số và mức bao phủ của bản gửi |
| bằng nhau cả hai trường | giữ số; mức bao phủ lấy mức mạnh hơn: `COVERED` > `PARTIAL` > `NOT_OBSERVABLE` (enum khai theo đúng thứ tự này nên trong SQL là `LEAST`, không phải `GREATEST`) |
| một trường lớn hơn, một trường thấp hơn | từng trường lấy số lớn hơn, `PARTIAL` |
| còn lại (thấp hơn, không trường nào lớn hơn) | giữ nguyên hàng |

   Chỉ `RETURNING` hàng có số hoặc mức bao phủ đổi ⟹ `ACCEPTED`; không đổi ⟹ `UNCHANGED`. `credential_id`, `application_id`, `received_at` chỉ đổi khi hàng đổi. `generated_at` luôn là mức lớn hơn, giờ chỉ để hiển thị lần dựng gần nhất và cho `FUTURE_GENERATED_AT`. `content_hash` tính trong SQL từ giá trị **được lưu**, cùng công thức `contentHashOf`. Không migration. Sửa chú thích của `ai-usage-batch.service.ts`, `ai-usage.repo.ts` và mô tả OpenAPI đang ghi "the later one wins"; sinh lại `openapi.json`, README module.

2. **Kiểm mốc:** thân request thêm `acceptFromAt` (thời điểm có múi giờ, **bắt buộc**), là giá trị `GET /device-session` đã trả. Trong giao dịch nhận lô, sau khi đăng ký đã khóa `FOR SHARE` (`intakeContext`) và sau kiểm trạng thái: `acknowledged_from` > `acceptFromAt` gửi lên ⟹ 409 `DEVICE.ACCEPT_WINDOW_CHANGED`, không ghi gì. So với `acknowledged_from` gốc, thêm vào `DeviceIntakeContext`; không so với mốc đã tính mức sàn 6 tháng, vì mốc đó trôi theo giờ hiện tại. Xác nhận lại và dừng thu ghi cùng hàng đăng ký nên phải chờ khóa này. Không thêm dòng `intake_rejections` (tránh migration enum). Khai mã ở `intake-gate.errors.ts`, `intake-gate.http-errors.ts`, `ai-usage.controller.ts`, `openapi-example-route-codes-devices.ts`.
3. Sửa mọi nơi dựng thân `ai-usage-batches`: seed (`collector.steps.ts`, `collector-history.policy.ts`), `devices-harness.ts`, `usage-routes.http-spec.ts`, thân viết tay ở `usage-intake.integration-spec.ts` và `devices-stop-request.integration-spec.ts`, phiên giả ở `collector.steps.spec.ts`. Seed và harness lấy mốc từ `GET /device-session`, không dùng giờ hiện tại (`usage-intake` dựng lô trước khi xác nhận rồi gửi lại sau). Sửa luôn câu "build made last wins" ở `prisma/models/usage.prisma` và luật cũ ở `be-integration/spec.md` của Tool-SEP (làn T). Test cũ khẳng định "bản dựng sau thắng" đổi kỳ vọng theo P20. Bản Tool trước 5A nhận 422 và phải nâng cấp; bản đó chưa có cổng quyền thu nên không được tiếp tục gửi.

## 5. Ví dụ nghiệp vụ (`VD-n`)

**Đồng hồ các VD của Tool:** 22/12/2026 15:00, múi `Asia/Bangkok`; "hôm nay" = 22/12. **Các VD làn B:** ngày đánh giá 15/12/2026, múi `Asia/Ho_Chi_Minh`; `usableOn` = ngày đầu seat dùng được trong chuỗi đang xét; `G3` = chưa từng dùng, `G4` = lâu không dùng (định nghĩa và ngưỡng: `research/01-research-astra.md` §3.2–3.5); nguồn hãng loại kết luận được "không dùng", báo cáo phủ 01/09–14/12. VD-22 → VD-22d: đăng ký `ACTIVE` đã xác nhận, công cụ có trong allowlist của ngày gửi, ngày gửi nằm trong cửa sổ nhận, chuỗi seat còn hiệu lực.

Fixture Tool: `tests/be_fake.py` mở rộng để dựng biên nhận từ chính các ngày trong request; dữ liệu lịch sử tổng hợp, thư mục hồ sơ tạm. "Không đọc" luôn được kiểm bằng **spy trên hàm mở tệp / gọi tiến trình**, không chỉ bằng mã thoát. Mức: U unit, C contract (FakeBe), W Windows (lịch / EXE, máy Owner), I integration BE (Postgres 17), E đầu–cuối.

| VD | Gói | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- | --- |
| VD-1 | T1a | phiên `AWAITING_ACKNOWLEDGEMENT` | bấm cập nhật; bấm gửi; chạy `desktop-setup` và `desktop-setup --check-only` | cả bốn: chỉ có lệnh kiểm phiên bản CLI; không `auth status` / `login status`, không mở tệp lịch sử, không tạo hay mở SQLite, không HTML. Thêm: gọi thẳng `refresh_main` với phiên `ACTIVE` giả ⟹ `verify_now` chạy **trước** lần đọc tài khoản đầu tiên | C |
| VD-1b | T1a | chưa ghi danh | `local-report --config`; `local-report --demo`; từng lệnh ở hàng L | lệnh đầu mã thoát 2, không mở tệp; lệnh hai tạo báo cáo mẫu; hàng L: `command_disabled`, mã 2 | U |
| VD-1c | T1a | `ACTIVE`, `allowedTools` chỉ `CODEX`, người dùng chọn cả ba | cập nhật báo cáo | chỉ mở kho Codex; không dọn hạn lưu của ledger khác, không duyệt `agy-app`, không gọi Claude Enterprise. Biến thể, cho thêm `ANTIGRAVITY_CLI`: (a) lần đầu chưa có `local-report.json`; (b) có sẵn tệp cấu hình bản cũ mang `agy-app`, Command Code, OpenCode; kho của cả ba đều tồn tại ⟹ không mở và không dò (`is_dir`) kho nào trong ba kho đó; (c) cấu hình khai `root`: một thư mục hội thoại của Antigravity CLI (có `experimental: true`) ⟹ được đọc; một thư mục của `agy-app` ⟹ bỏ, `source_not_allowed`, không chạm đĩa (spy ở `_dir`, `narrow_root`); một thư mục theo chữ nằm trong kho nhưng thư mục cha là junction dẫn ra ngoài ⟹ bỏ, cùng mã, không duyệt đích, nguồn Codex bên cạnh vẫn được đọc | C |
| VD-1d | T1a (báo cáo, hội thoại), T1b (OTel) | `acceptFromAt` 20/12 09:00; kho Codex và Claude có phiên 10/12 và 21/12; OTel nhận sự kiện 19/12 đến trễ | cập nhật báo cáo; dựng bản xem hội thoại; ở T1b gửi một export OTel tổng hợp mang sự kiện 19/12 tới bộ nhận | chỉ có dữ liệu từ 20/12 09:00; sự kiện 19/12 không vào ledger. Báo cáo tài khoản, dữ liệu giả có số ngày 10, 20 và 21/12: Claude Enterprise được hỏi từ `starting_at` 21/12 00:00Z; ảnh chụp Codex chỉ có ngày 21/12, `lifetime_tokens` = `null`; ledger Claude và Antigravity chỉ có sự kiện từ mốc; số đếm của kiểm hook cũng vậy (khẳng định riêng từng bộ đọc) | C |
| VD-1e | T1a | `verify_now()` đã gửi GET; trước khi có trả lời, luồng khác ghi `STOPPED` (`epoch` mới) | GET cũ trả `ACTIVE` | kết quả bị bỏ, hỏi lại; `state` không quay về `ACTIVE` nếu lần hỏi lại trả `COLLECTION_STOPPED` | U |
| VD-1g | T1a | `ACTIVE`, `autoSend` có; (a) `verify_now()` đã gửi GET, người dùng tắt tự gửi, rồi GET trả `ACTIVE`; (b) vé đã cấp, GET mới trả `allowedTools` bớt Claude; (c) token trên đĩa đã đổi, rồi áp kết quả của lời gọi dùng token cũ: xoay token / GET 401 `REVOKED`; (d) tệp trạng thái ghi trước khi khởi động lại, tick mới nhỏ hơn mọi tick cũ, GET trả `ACTIVE`; (e) `kindConfirmed` chưa có; (f) `R` không có trong `runtimes`; (g) xác nhận cách đây 8 tháng, hai lần GET cách nhau 5 phút trả hai `acceptFromAt` khác nhau; (h) vé mang mốc 20/12, GET mới trả mốc 22/12 09:00 | áp kết quả; hỏi cổng | (a) `autoSend` vẫn tắt; (b) `epoch` mới, vé cũ `DENY`; (c) không ghi, credential còn nguyên; (d) được áp, `ALLOW`; (e), (f) cả hai mức `DENY`; (g) `epoch` không đổi, vé cũ vẫn `ALLOW`; (h) `epoch` mới, vé cũ `DENY` | U |
| VD-2 | T1 | `STOPPED` đã lưu; tạo tiến trình mới; BE không gọi được | lượt gửi chạy | không đọc, không gửi; `state` vẫn `STOPPED`; credential còn | C |
| VD-3 | T1a, T2 | (T1a) uploader giả trả 403 dừng thu **sau** khi thu xong; (T2) 12 ngày cần gửi, FakeBe trả 403 `COLLECTION_STOPPED` cho lô 1 | `desktop_worker.upload_main` chạy | không HTML mới, ảnh chụp bị bỏ; `state = STOPPED`; lượt sau `DENY`, không thu; ở T2 không gửi lô 2 | C |
| VD-4 | T1 | `STOPPED` | hook và statusLine được gọi, có `--previous` | ledger và `hook.log` không đổi; đầu ra statusLine cũ vẫn trả đúng | U |
| VD-5 | T1 | `STOPPED`, token telemetry đúng | Claude gửi một export | HTTP 200, SQLite không đổi | U |
| VD-5b | T1b | `ACTIVE`, `allowedTools` có `ANTIGRAVITY_CLI`, `AGY_HOOKS` = có; đúng 15 phút / 15 phút 1 giây / `verifiedAt` ở tương lai 1 phút / giờ máy chỉnh lùi 10 phút nhưng tick đã qua 16 phút / khởi động lại rồi giờ máy bị chỉnh lùi: hiệu giờ 3 phút, hiệu tick 1 phút / hiệu giờ 10 phút, hiệu tick lệch đúng 5 giây / lệch 5 giây 1 ms / 10 phút nhưng token đã hết hạn | hook được gọi | ghi / không / không / không / không / ghi / không / không | U |
| VD-5c | T1b | (a) `ACTIVE`, `allowedTools` chỉ `CODEX`; (b) đủ quyền nhưng `AGY_HOOKS` = không; (c) `R/be-binding.json` mang `enrollmentId` cũ | hook Antigravity được gọi | cả ba: không ghi; (d) hook đã qua kiểm, `epoch` đổi trước khi ghi ⟹ không ghi | U |
| VD-6 | T1a, T3 | `ACTIVE` xác minh 2 phút trước, BE không gọi được; (T3) lịch đã bật tự gửi | `desktop_worker.upload_main`; ở T3 qua `scheduled-run` | không thu, không HTML mới, mã thoát 6 từ worker (T3: tới tận `scheduled-upload-status.json`); tệp trạng thái không đổi | C |
| VD-6b | T1 | app khay mở, `STOPPED` | BE đổi lại `ACTIVE`; qua một nhịp 5 phút (đồng hồ giả) | `state = ACTIVE`, bộ ghi nền được phép | U |
| VD-7 | T1 | Codex thiếu cửa sổ quota | `--check-only`; app khay chọn "không"; chọn "có" | không logout; không logout, lượt gửi vẫn chạy; logout đúng một lần | U |
| VD-7b | T1b | chưa trả lời nhóm nào; `ACTIVE`; đã chọn Antigravity và Claude; thiếu một CLI | app chạy 10 nhịp; rồi chỉ trả lời "có" cho `INSTALL_CLI` | lúc đầu không ghi `hooks.json`, `settings.json` của hai hãng, không khóa Run, không cài gì; sau đó chỉ cài CLI, **không** cấu hình telemetry | U |
| VD-7c | T1 | hook đã cài từ bản cũ | trả lời "không" cho `AGY_HOOKS` | hook và statusLine được gỡ, statusLine cũ khôi phục | U |
| VD-8 | T1c | máy có ghi danh của A; `R` có đủ loại tệp Tool từng ghi, thêm một báo cáo ở `output_dir` tùy chỉnh, một `.tmp-x.partial`, một tệp tên lạ, và một báo cáo HTML cùng `.partial` đặt trong `desktop-setup-downloads/`; BE trả 401 `REVOKED` cho token A | B nhập mã mới; app chạy thêm một nhịp | tại lúc FakeBe nhận `POST /device-enrollments` và sau nhịp đó: `R` chỉ còn danh sách giữ (và tệp mới của B); `install_key`, `enrollment_id` mới; lịch sử gốc còn nguyên | C |
| VD-8b | T1c | (a) token A còn hợp lệ; (b) BE trả 401 `DEVICE.CREDENTIAL_INVALID`; (c) BE không gọi được | nhập một mã bất kỳ | `already_enrolled` / `credential_invalid` / `retry_later`; cả ba: **không** gọi `POST /device-enrollments`, không dọn `R`, credential và dữ liệu còn nguyên | C |
| VD-8c | T1c | như VD-8, (a) một tệp SQLite bị khóa không xóa được; (b) tiến trình của bản cũ giữ `antigravity-account-usage.lock`; (c) một tiến trình chỉ đọc đang mở `local-report.json` quá hạn thử lại | B nhập mã | cả ba: `wipe_incomplete`, nêu đúng tệp; không gửi mã; nhả tệp rồi nhập lại thì ghi danh xong | U |
| VD-8j | T1a (từ chối), T1c (gỡ) | `R/owner.json` của tài khoản Windows A, `R` có báo cáo của A; biến thể (a) tệp chưa có, hai tiến trình của A và B cùng tạo; (b) tệp hỏng | B mở app khay, chạy `local-report --demo`, `desktop-setup`, `be-enroll`, `hooks-install`; T1c: chạy bộ gỡ | mọi lệnh `runtime_other_user`, mã 2; không tệp nào trong `R` bị mở (trừ `owner.json`), tạo, sửa hay xóa; không gọi BE; (a) đúng một bên thành chủ, bên kia bị từ chối; (b) từ chối như trên | U + W |
| VD-8k | T1c | (a) app khay đang mở, chạy `be-enroll` ở dòng lệnh; (b) app khay bản mới khởi động trên `R` của bản cũ, `desktop.log` cũ có nội dung; (c) app khay đang mở, worker trả `rebind_required`; (d) trong app khay, đang có lượt kiểm hook, bấm *Ghi danh*; (e) worker của A dừng ở barrier ngay sau khi nhả `.Refresh`, B ghi danh và đồng ý `AGY_HOOKS`, rồi thả barrier | như cột trước | (a) `app_running`, không đổi gì, không POST; (b), (c) `R` chỉ còn danh sách giữ và tệp mới, kể cả `desktop.log` cũ đã mất, lượt chạy lại đúng một lần; (d) `collector_busy`, không đổi gì; (e) bước chuẩn bị hook của A bị bỏ, không ghi tệp nào | U + W |
| VD-8l | T1a (khóa), T1c (ghi danh) | `setup_main` của A đã xong phần CLI, dừng ở barrier trước `check_accounts` | B ghi danh | T1a: `.Setup` vẫn đang bị giữ tại barrier; T1c: ghi danh trả `collector_busy`, không xóa, không POST; thả barrier, A xong, B ghi danh lại ⟹ `desktop-setup.json` không còn dữ liệu của A | U |
| VD-8m | T1a (a)(c), T1b (b), T1c (d) và ghi danh của (a)–(c) | một tiến trình **riêng** dừng ở barrier: (a) `local-report`, và biến thể `--demo`, đang mở tệp trong `R`; (b) `claude-telemetry serve` đang trong giao dịch ghi một export; (c) `hooks-check`; (d) lượt lịch của A, và biến thể kết quả broker của A, đã chạy xong nhưng chưa ghi kết quả, **cùng một `B`** | B ghi danh (ở (d): ghi danh xong rồi mới thả barrier) | (a), (c) `collector_busy`, không đổi gì, không POST; thả barrier rồi ghi danh lại thì `R` sạch; (b) ghi danh chờ giao dịch đó xong rồi mới xóa; export tới khi cổng đã `DENY` mà bộ nhận còn nghe nhận 200 rỗng, không ghi; request đã xác thực dưới lần ghi danh A, tới lượt ghi khi B đã ghi danh và đồng ý telemetry ⟹ 200 rỗng, không ghi; sau khi cấu hình telemetry bị gỡ thì bộ nhận dừng, không tạo lại tệp nào; (d) `enrollmentId` khác ⟹ không ghi tệp nào. T1a, T1b kiểm riêng: khóa đúng loại đang được giữ tại barrier | U + W |
| VD-8d | T1 | BE nhận mã nhưng mất phản hồi | nhập lại cùng mã, cùng máy chủ, mã còn hạn, secret chưa dùng lần nào | dùng lại đúng `Idempotency-Key`; ghi danh thành công. Biến thể mã đã hết hạn (24 giờ) ⟹ báo mã không hợp lệ, vẫn `NOT_ENROLLED` | C |
| VD-8e | T1c | `R/be-binding.json` mang `enrollmentId` cũ, `B` có `enrollment_id` mới; (a) không ai giữ khóa; (b) một lượt ghi danh đang giữ `.Setup` và chờ `.Refresh`; (c) binding đổi giữa lần đọc nhanh và lúc worker lấy được `.Refresh`; (d) `R` có một tệp bị khóa | lượt cập nhật chạy | (a) xong trong vài giây; (b) không bên nào chờ nhau tới hết giờ; (c) phát hiện lệch sau khi có khóa, `rebind_required` rồi làm lại đúng một lần; (d) `wipe_incomplete`, binding và `runtimes` không đổi, `DENY`; mọi ca: `wipe_runtime` chỉ chạy khi giữ cả hai khóa, dữ liệu cũ bị xóa trước lần đọc đầu tiên; `B` (trạng thái, `epoch`, checkpoint) **không đổi**, trừ `runtimes` có thêm `R` | U |
| VD-8f | T1c | tiến trình bị giết sau **từng** lần ghi / xóa của bước 2–5 và của *Nâng cấp từ bản cũ*, gồm: ngay sau khi ghi credential chưa token, trước khi ghi trạng thái và binding; sau khi BE đã commit POST nhưng chưa có phản hồi; sau khi lưu token; sau khi áp GET phiên; sau khi BE trả lời lần gửi thử nhưng chưa ghi `kindConfirmed` | chạy lại (nhập cùng mã khi còn cần) | luôn tới được ghi danh xong; trước POST, ba nơi mang cùng `enrollmentId` và checkpoint cũ đã xóa; ca token đã lưu không đòi mã mới và không báo `already_enrolled`; không lúc nào cổng `ALLOW` khi `R` còn dữ liệu của người cũ; biến thể: giữa lần khởi động lại và lần nhập lại có một `be-session` nhận `ACTIVE` ⟹ cổng vẫn `DENY`, ghi danh vẫn đi tiếp bước 5 | U |
| VD-8g | T1c | *Gỡ ghi danh* bị giết sau `close_enrollment`, credential còn token hợp lệ | bị giết lần lượt sau **từng** lần xóa; (a) gỡ lại; (b) nhập mã mới; (c) chỉ mở app, chạy một nhịp | (a) dọn xong; (b) dọn rồi ghi danh mới; (c) vẫn `CLOSED`, `DENY`; không ca nào quay lại `ACTIVE` với credential cũ | C |
| VD-8h | T1c | hai bản cài `R1`, `R2` cùng `B`, cả hai có báo cáo của A; biến thể (i) `R2` có tệp bị khóa; (ii) `R2` vừa gắn lại với `B` thì bị giết giữa lần ghi `runtimes` và lần ghi binding | B nhập mã trên `R1` | lúc FakeBe nhận POST, cả `R1` và `R2` chỉ còn danh sách giữ; (i) `wipe_incomplete` nêu tệp ở `R2`, không POST; (ii) `R2` bị `DENY` và có trong danh sách dọn | C |
| VD-8i | T1c | (a) credential chờ của máy chủ X, nhập mã với máy chủ Y; (b) đọc credential báo lỗi I/O; (c) lần gửi thử trả 500, rồi 403 sai loại | ghi danh | (a) `pending_other_server`; (b) `credential_unreadable`; cả hai không ghi, không xóa, không POST; (c) 500 ⟹ `DENY`, chưa đọc lịch sử; 403 ⟹ `INVALID` | C |
| VD-9 | T1c | đã cài; (a) credential khớp; (b) `enrollment_id` khác; (c) `be-binding.json` hỏng, còn credential ở `B` mặc định; (d) như (a), lần đầu lỗi lần lượt ở: `wipe_runtime`, xóa credential, xóa checkpoint sau khi credential đã mất, xóa `R`; chạy lại; (e) `B` có `.be-credential.json.x.tmp`; (f) `uninstalling`, `B` không còn credential nhưng tệp trạng thái mang `enrollmentId` khác; (g) lúc bộ gỡ đang giữ khóa, một tiến trình khác chạy `provider-status`, một tiến trình khác mở app lần đầu | gỡ cài đặt | (a) `R` và credential đã xóa, thư mục lịch sử AI còn; (b) `B` giữ, báo `credential_of_other_installation`; (c) `credential_failed`, chương trình còn, `ok = false`; (d) binding còn sau từng lần lỗi; (d1) không ghi danh lại ở giữa: lần hai xóa hết, `B` (trừ `state.lock`) và `R` sạch, mới báo xong; (d2) giữa hai lần có bản cài khác cùng `B` ghi danh xong: `R` đã được dọn trước POST, lần hai xóa phần còn lại của `R`, **giữ** credential, checkpoint và trạng thái của lần mới, chỉ bỏ `R` khỏi `runtimes`; (e) tệp tạm cũng bị xóa; (f) giữ `B`; (g) `collector_busy` và `uninstalling`, không tệp nào được tạo lại trong `R` | U + W |
| VD-10 | T2 | ghi danh 22/11; Codex đã xong tới 10/12, lịch sử còn | có mạng lại | gửi 12 ngày 11/12–22/12 thành hai lô 11–17/12 và 18–22/12; ngày 22/12 `PARTIAL` dù model nguồn trong fixture báo `full` | C |
| VD-11 | T2 | chưa ngày nào xong; (a) `acceptFromAt` 01/12 00:00; (b) `acceptFromAt` 17/12 07:00, có sự kiện 06:59:59, 07:00:00 và đúng 22/12 15:00:00 | gửi | (a) 09/12–22/12, hai lô 7 + 7; (b) 17/12–22/12, một lô 6 ngày, ngày 17/12 `PARTIAL` dù nguồn báo đủ; chỉ sự kiện 07:00:00 được đếm | C |
| VD-12 | T2 | như VD-10 | lô 1 nhận, lô 2 gặp 503; chạy lại (a) cùng ngày, (b) ngày 23/12 | sau lượt đầu: xong tới 17/12, kết quả liệt kê 7 ngày đã nhận; (a) gửi 18–22/12; (b) gửi 18–23/12 | C |
| VD-12b | T2 | 21/12 tự gửi chỉ Codex, xong tới 20/12; Claude chưa gửi ngày nào | 22/12 người dùng gửi cả hai | request có Claude 09–22/12 và Codex **chỉ** 21–22/12 | C |
| VD-12c | T2 | hôm nay đã gửi Codex 5 response / 500 token; (a) đã nhận, log bị xóa còn 0; (b) FakeBe lưu 5 rồi ngắt trước biên nhận, log còn 3; (c) FakeBe ngắt **trước** khi lưu, log còn 3; (d) 21/12 lúc 17:00 đã gửi 5 / 500 `PARTIAL` và được nhận, sang 22/12 log của 21/12 còn 3 / 300, nguồn báo đủ ngày; FakeBe áp luật giữ mức lớn nhất của §4.3 | gửi lại | (a)–(c) Tool gửi đúng 0 / 3 / 3 với `PARTIAL`, cặp có trong `missing`; FakeBe giữ 5, 5, 3; kết quả lượt `COMPLETE`; (d) ngày 21/12 gửi `PARTIAL` 3 / 300, có trong `missing`, **không** vào `done`; FakeBe giữ 5 / 500 | C |
| VD-12e | T2 | đã đếm Codex 5 / 500 lúc sáng; dừng thu, bật lại **cùng ngày**, `acceptFromAt` mới; lần gửi 5 trước đó (a) BE đã lưu, (b) BE chưa lưu | dựng lại được 1 / 100, gửi | request mang mốc mới và 1 / 100, không chứa 5; FakeBe giữ (a) 5 / 500, (b) 1 / 100; cặp không vào `missing` vì ngày chứa `since` | C |
| VD-12f | T2 (a)(b), T3 (c)(d)(e) | vé mang mốc A, đã dựng 5; A và B **đều** có mili giây khác 0 (`.123Z`, `.456Z`); FakeBe đổi mốc sang B cùng ngày **ngay sau khi thu xong**, trước mọi lời gọi tiếp theo | gửi | (a) 409, Tool hỏi lại phiên, dựng lại theo B, gửi một lần nữa và được nhận; số trước B không bao giờ được lưu; (b) mốc lại đổi ở lần hai ⟹ `retry_later`, đúng hai POST; (c) như (a), người dùng đồng ý một lượt ⟹ không hỏi lại; (d) người dùng đã chọn cả Codex và Claude, lúc đồng ý phiên chỉ cho Codex, phiên mới cho thêm Claude ⟹ dừng lượt, không gửi, hỏi lại; (e) như (d) nhưng tự gửi chỉ có Codex ⟹ gửi tiếp Codex, không hỏi, không gửi Claude | C |
| VD-12g | T2 | bản Tool cũ đã gửi 5 / 500, nâng cấp xóa checkpoint, log còn 1 / 100; và đồng hồ máy lùi 10 phút sau lần gửi trước | gửi | gửi 1 / 100; FakeBe vẫn giữ 5 / 500; không lỗi | C |
| VD-12d | T2 | lô 7 ngày, tất cả trước hôm nay, bị 413; nửa đầu nhận, nửa sau 503 | chạy lại | lượt sau chỉ gửi nửa sau | C |
| VD-13 | T2 | gửi 3 ngày | BE trả 2 ngày; 4 ngày; **3 kết quả** nhưng một ngày hai lần và thiếu một ngày; `ACCEPTED` kèm `reasonCode`; `REJECTED` với mã lạ | cả năm: `bad_receipt`; `done` không đổi, `counted` giữ mức đã ghi trước POST | C |
| VD-14 | T2 | đồng hồ 22/12 đúng 00:00:00, `acceptFromAt` 19/12 00:00, `acceptUntilAt = null` ⟹ cần gửi 19, 20, 21/12 | FakeBe **cố ý** trả (BE thật không trả mã này cho cửa sổ trên; ca này thử xử lý biên nhận): `ACCEPTED`, `REJECTED OUTSIDE_WINDOW`, `ACCEPTED` | `PARTIAL`, mã thoát 7 tới tận trạng thái app khay, liệt kê ngày + lý do, `uploaded` không phải `true`; cả ba ngày đã xong | C |
| VD-14b | T2 | như VD-14, ngày 20/12 `REJECTED INVALID_COVERAGE` | kết thúc; chạy lại, BE nhận | 19 và 21/12 đã xong; lượt sau chỉ gửi **20/12** | C |
| VD-14c | T2 | như VD-14, ngày 20/12 `REJECTED VALUE_OUT_OF_RANGE` | kết thúc; chạy lại | `PARTIAL`, mã thoát 7, màn hình nêu ngày 20/12 và lý do; lượt sau **không** gửi lại 20/12, không `bad_receipt` | C |
| VD-15 | T2 | phiên chỉ cho Codex; người dùng chọn ba công cụ | một lượt gửi | chỉ mở lịch sử Codex | C |
| VD-15b | T1a | phiên cho cả ba | một lượt gửi | FakeBe không nhận `POST /ai-tool-status-snapshots`; HTML vẫn có quota | C |
| VD-16 | T2 | kho Codex có phiên CLI, phiên extension và phiên Desktop; kho Claude có phiên CLI và phiên extension | một lượt | mỗi công cụ đếm đủ các phiên, không trùng. Không dựng được fixture đúng định dạng cho một ứng dụng ⟹ GAP, không đoán | U |
| VD-16b | T2 | hai kho của một công cụ: một đọc được 5 response, một lỗi; biến thể đọc được 0 | dựng ngày | `PARTIAL` 5; `NOT_OBSERVABLE` 0 / 0 | U |
| VD-16c | T2 | đồng hồ và cửa sổ như VD-14; kho Codex tổng hợp đọc qua **hàm đọc thật**: (a) log sớm nhất còn lại là 21/12 (19 và 20/12 đã bị xóa); (b) còn log 19 và 21/12, không có sự kiện 20/12; (c) cả kho không tồn tại (`missing-store`) | kết thúc | (a) 19 và 20/12 gửi `PARTIAL` 0, `missing` = hai ngày đó, hiện trên màn hình; (b) 20/12 gửi `COVERED` 0, `missing` rỗng; ở (a) chạy thêm một lượt sau biên nhận: hai ngày vẫn trong `missing`; phục hồi log rồi chạy nữa: gửi số đủ, hết `missing`; (c) cả ba ngày trong `missing`, kể cả khi công cụ khác gửi được; chỉ có công cụ này ⟹ `NOTHING_TO_SEND` | U |
| VD-17 | T3 | chưa chọn tự gửi | lịch 17:00 chạy; người dùng "không" | hỏi; không đọc, không gửi. Bản nguồn: ghi `awaiting_consent` | U + W |
| VD-18 | T3 | đã chọn tự gửi với Codex; phiên vừa cho thêm Claude | lịch kế; người dùng đồng ý Claude **một lượt**; lịch kế nữa | gửi Codex không hỏi; hỏi riêng Claude, chưa mở lịch sử Claude trước khi đồng ý; lần sau **vẫn hỏi** Claude | U |
| VD-18b | T3 | đồng ý đang chờ (hộp đang mở hoặc yêu cầu ở broker), kiểm tại chỗ dùng đồng ý, ba fixture riêng: (a) chỉ `enrollmentId` khác; (b) chỉ `epoch` khác; (c) chỉ tập công cụ khác | bấm đồng ý / tới lượt | cả ba: không đọc, không gửi; hỏi lại | U |
| VD-19 | T3 | (a) mọi ngày được nhận; (b) lô 1 nhận, lô 2 lỗi 503; (c) lỗi 503 ngay lô 1 | mở HTML | ba câu ở bảng §3.5; (b) liệt kê đúng 7 ngày đã nhận | U |
| VD-20 | B | seat của `E` `usableOn` 01/09; collector có ngày của `E` 01–10/12 `COVERED` 0 response; `E` không có trong báo cáo hãng; không danh tính `OPEN` | (a) `evidenceFor`; (b) quét tuần | (a) nguồn `COLLECTOR` có mặt với vùng phủ 01–10/12, `employees` **không** chứa `E`; (b) khuyến nghị `G3` | U + I |
| VD-20b | B | `E` hoạt động trên collector tới 01/10, seat thu hồi, cấp lại `usableOn` 01/11; từ đó collector có ngày 0 response của `E` và ngày dương của người khác tới 10/12 (vùng phủ của ứng dụng vượt `usableOn`) | dựng bằng chứng của chuỗi mới | `appeared = false`, `inCollector = false` | U |
| VD-20c | B | nguồn hãng `MEMBER_LIST` có `E`, không ngày hoạt động | dựng bằng chứng | `appeared = true` (không đổi) | U |
| VD-21 | B | như VD-20, ứng dụng còn một danh tính `OPEN` với `candidateEmployeeIds = []` | quét | chặn `UNMATCHED_IDENTITY`, không khuyến nghị | U |
| VD-22 | B | khuyến nghị `G4` chưa quyết của `E` và của `F` cùng ứng dụng, seat `usableOn` 01/09, ngày hoạt động cuối 01/10; connection thứ hai đang giữ khóa khuyến nghị của `F` | máy của `E` gửi ngày 10/12 có 3 response | batch xong **trong lúc** khóa của `F` còn giữ; `E` đã `CLOSED` / `NEGATED` **trước khi** thả khóa `F`; tập id truyền vào `lockMany` chỉ có của `E`; `F` không đổi | I |
| VD-22b | B | khuyến nghị của `E` ở `RECLAIM_DECIDED`, quyết 05/12 | như trên | vẫn mở, gắn cờ hoạt động ngày 10/12 | I |
| VD-22c | B | `E` có khuyến nghị ở hai ứng dụng `P < Q`, id khuyến nghị ngược thứ tự; barrier hai connection với duyệt lô cả hai khuyến nghị | batch của `E` có response dương ở cả hai ứng dụng | đúng **một** lần gọi `lockMany` với cả hai id; cả hai thứ tự: không `40P01`, không log lỗi luật, cả hai khuyến nghị ở trạng thái đúng | I |
| VD-22d | B | ở (a)–(d) và (g), batch của `E` có một dòng collector **mới**: 3 response ngày 10/12, trong cửa sổ nhận, nên có phát sự kiện; ở (e), batch của `F` có 3 response cùng ngày. Lượt tuần đã đọc bằng chứng "không dùng" của `E`; barrier ở đầu giao dịch seat, **trước** khi lấy khóa; (a) `E` chưa có khuyến nghị; (b) có khuyến nghị `MONITOR`; (c) như (a) nhưng phần luật của listener bị hoàn tác, batch dừng ở barrier **sau** khi hoàn tác savepoint và **trước** COMMIT; (d) như (a) nhưng giao dịch batch **bắt đầu trước** `run.now` và commit sau lần đọc đầu của lượt tuần; (e) `E` không có dòng collector, máy của `F` ghi dòng collector đầu tiên của ứng dụng; (g) khóa `usage-evidence` bị giữ quá `lock_timeout` | (a), (b), (d), (e): batch commit trước, rồi lượt tuần lấy khóa. (c): cho lượt tuần thử lấy khóa **trong lúc** batch dừng ở barrier, xác nhận nó đang chờ và chưa vào `judge`, rồi mới cho batch COMMIT. Ở (c), (g) kiểm listener **đã tới** chỗ lấy khóa. (g): batch gửi trong lúc khóa bị giữ, rồi gửi lại sau khi nhả. Chiều ngược của (a), (b): lượt tuần giữ khóa trước | (a)–(d): không tạo, không nâng bậc, trạng thái seat ghi theo bằng chứng mới; spy xác nhận lấy khóa xảy ra trước `judge` ở **cả** (a) và (b); (e) bằng chứng lưu có nguồn collector và vùng phủ mới; (g) 503, không ngày nào được ghi, lần sau nhận đủ. Chiều ngược: khuyến nghị được tạo rồi batch phủ định nó. Mọi ca không `40P01` | I |
| VD-23 | B | (a) ngày mới, 0 response (`changed` có dòng); (b) gửi lại y hệt ngày 3 response (`UNCHANGED`); (c) batch trộn: Codex 3 response đổi, Claude 0 response đổi, Antigravity 2 response không đổi | ghi | (a), (b) không phát; (c) phát **một** sự kiện, chỉ ứng dụng của Codex, đúng người giữ máy; (d) `registrationHolders` trả rỗng ⟹ không phát, không truy vấn khuyến nghị; gọi thẳng `negateForPeople` với `employeeIds = []` ⟹ trả 0, không truy vấn | U + I |
| VD-24 | B | `E` có khuyến nghị ở hai ứng dụng; luật ném lỗi ở ứng dụng thứ hai, sau khi đã đóng khuyến nghị thứ nhất | batch ghi | batch commit đủ ngày; **cả hai** khuyến nghị như trước; có log lỗi | I |
| VD-26 | B | hàng `ai_usage_days` đang có (5, 500); gửi lần lượt vào bản sao của hàng đó, `generatedAt` **cũ hơn** và **mới hơn** hàng: (a) `COVERED` có sẵn, gửi (3, 300) `PARTIAL`; (b) gửi (7, 700) `PARTIAL`; (c) gửi (6, 400) `COVERED`; (d) có sẵn `PARTIAL`, gửi (5, 500) `COVERED`; (e) có sẵn `COVERED`, gửi (5, 500) `PARTIAL`; (g) có sẵn `NOT_OBSERVABLE` (0, 0), gửi `PARTIAL` (0, 0) | `POST /ai-usage-batches` | cả hai `generatedAt` cho cùng kết quả: (a) giữ (5, 500) `COVERED`, `UNCHANGED`; (b) (7, 700) `PARTIAL`, `ACCEPTED`; (c) (6, 500) `PARTIAL`, `ACCEPTED`; (d) `COVERED`, `ACCEPTED`; (e) giữ `COVERED`, `UNCHANGED`; (g) `PARTIAL`, `ACCEPTED`; `generated_at` = mức lớn hơn; `content_hash` khớp giá trị đang lưu | I |
| VD-26b | B | hai lô của một máy, cùng ngày, (5, 500) và (7, 700) `COVERED` | gửi song song, cả hai thứ tự commit | hàng cuối (7, 700), không `40P01` | I |
| VD-26c | B | (a), (c) của VD-26 với người đang có khuyến nghị thu hồi | gửi | sự kiện §4.2 phát ở (c), không phát ở (a) | I |
| VD-27e | B | `acknowledged_from` = A; (a) lô mang A; (b) dừng, xác nhận lại ở B, lô mang A; (c) như (b), lô mang B; (d) `acknowledged_from` cách đây 8 tháng, lô mang mốc 6 tháng mà GET trả **một giờ trước**; (e) thiếu `acceptFromAt`; (g) hàng đăng ký đang `ACTIVE` ở mốc A; connection thứ hai mở giao dịch, đổi `acknowledged_from` thành B bằng SQL, chưa COMMIT; (h) lô mang A giữ khóa đăng ký trước (connection khác giữ khóa hàng `ai_usage_days` của ngày đó để lô đứng lại sau khi đã khóa đăng ký), rồi lệnh dừng thu tới | gửi; ở (g) xác nhận lô **đang chờ** khóa đăng ký rồi mới COMMIT | (a), (c), (d) nhận; (b) 409 `DEVICE.ACCEPT_WINDOW_CHANGED`, không hàng usage nào được ghi, không `recordAccepted`; (e) 422; (g) 409, không hàng usage nào được ghi; (h) lệnh dừng phải chờ, lô được nhận. Lô tới lúc đăng ký đang dừng hoặc chờ xác nhận nhận 403 như hiện nay | I + H |
| VD-25 | E | máy thử, một ứng dụng, dữ liệu tổng hợp biết trước; `E` và `F` có khuyến nghị `G4` từ dữ liệu hãng đủ bao phủ | ghi danh → xác nhận → gửi → gửi lại → dừng → bật lại → đổi người giữ (lịch sử gốc của người cũ **còn** trên máy) → người mới cập nhật báo cáo → gỡ | số BE khớp Tool từng ngày; khuyến nghị của `E` đổi ngay khi gửi, của `F` còn nguyên; gửi lại không tăng; dừng: app khay đang mở và có mạng ⟹ chặn trong 5 phút; app khay tắt hoặc mất mạng ⟹ chậm nhất 15 phút từ lần xác minh cuối; lượt chủ động không xác minh được ⟹ dừng ngay; báo cáo của người mới không có ngày nào trước mốc ghi danh của họ; gỡ không để lại credential | E |

## 6. Đột biến (`MUT-n`)

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | Bỏ `verify_now()` ở `refresh_main` | VD-1 (spy thứ tự `verify_now` → đọc tài khoản tại `refresh_main`) |
| MUT-1b | Bỏ `max` với `acceptFromAt` ở báo cáo tại máy | VD-1d |
| MUT-1c | Bỏ so `epoch` khi ghi kết quả GET | VD-1e |
| MUT-1d | Lọc công cụ sau bước dọn hạn lưu | VD-1c |
| MUT-1e | Áp GET ghi đè `autoSend` / không sinh `epoch` khi `allowedTools` đổi / áp kết quả không so token đã gửi / so thứ tự bằng tick / bỏ `kindConfirmed` / bỏ kiểm `runtimes` / không sinh `epoch` khi `acceptFromAt` đổi / bỏ ngoại lệ 31 ngày | VD-1g (a) / (b) / (c) / (d) / (e) / (f) / VD-1g(h) / VD-1g(g) |
| MUT-1f | Bỏ lần lọc cuối cấu hình của lượt chạy / để `complete_agy_profile_sources` thêm `agy-app` | VD-1c (b) / (a) |
| MUT-1g | Một bộ đọc tài khoản dùng lại cửa sổ 30 ngày của nó (làm lần lượt cho từng bộ) / giữ `lifetimeTokens` | VD-1d |
| MUT-2 | Ghi HTML trước khi có kết quả gửi | VD-3 |
| MUT-3 | Gọi `_login` trước cổng | VD-1 |
| MUT-4 | Lỗi mạng ghi đè `STOPPED` | VD-2 |
| MUT-5 | Hook không hỏi cổng | VD-4 |
| MUT-5b | Bỏ giới hạn 15 phút; bỏ kiểm hai hiệu số lệch nhau | VD-5b |
| MUT-5c | Bỏ kiểm `allowedTools` / nhóm hỏi / `enrollmentId` ở mức nhanh | VD-5c (a) / (b) / (c) |
| MUT-6 | OTel ghi trước khi hỏi cổng | VD-5 |
| MUT-6b | `verify_now()` lỗi mạng ⟹ dùng kết quả đã lưu | VD-6 |
| MUT-7 | Tự logout khi thiếu quota | VD-7 |
| MUT-7b | Chưa trả lời ⟹ coi là "có" | VD-7b |
| MUT-8 | Gửi mã trước khi xóa | VD-8 |
| MUT-8b | Bỏ bước 1 của ghi danh | VD-8b(a), (c) |
| MUT-8b2 | Coi `CREDENTIAL_INVALID` là đã thu hồi | VD-8b(b) |
| MUT-8c | Nuốt lỗi xóa | VD-8c |
| MUT-8d | Luôn tạo `install_key` mới | VD-8d |
| MUT-8e | `wipe_runtime` tự lấy `refresh_lease` | VD-8e |
| MUT-8f | Đổi "xóa trừ danh sách giữ" thành danh sách xóa | VD-8 (tệp tên lạ) |
| MUT-8g | Gỡ cài đặt xóa `be-binding.json` trước credential | VD-9(d) |
| MUT-8h | Dọn bản cài cũ gọi `close_enrollment` với `enrollmentId` **hiện hành** của `B` | VD-8e |
| MUT-8i | Bỏ hàng "token đã lưu, `NOT_ENROLLED`" ở bước 1; hoặc ghi danh dở nhảy thẳng tới bước 4 | VD-8f |
| MUT-8j | Hook ghi mà không kiểm lại `epoch` dưới `state.lock` | VD-5c(d) |
| MUT-8k | `close_enrollment` ghi `NOT_ENROLLED` thay `CLOSED` | VD-8g |
| MUT-8l | Bước 2 chỉ dọn `R` hiện tại | VD-8h |
| MUT-8m | Coi mọi 4xx của lần gửi thử là đúng loại | VD-8i(c) |
| MUT-8n | Ghi binding trước `runtimes` / nâng cấp ghi `enrollment_id` vào credential trước / gỡ cài đặt bỏ `wipe_runtime` cho chính `R` | VD-8h(ii) / VD-8f / VD-9(d) |
| MUT-8o | `setup_main` nhả `.Setup` trước `check_accounts` | VD-8l |
| MUT-8p | `local-report` không lấy `.Refresh` / bộ nhận ghi ledger ngoài `state.lock` / `hooks-check` nhả khóa trước khi xong / ghi kết quả lượt chỉ so đường dẫn `B`, không so `enrollmentId` | VD-8m (a) / (b) / (c) / (d) |
| MUT-8q | Bỏ kiểm `owner.json` ở app khay / dòng lệnh / bộ gỡ; hoặc coi tệp hỏng là chưa có | VD-8j; VD-8j(b) |
| MUT-8r | `be-enroll` không lấy khóa app khay / worker tự xóa thay vì trả `rebind_required` / bước chuẩn bị hook hỏi cổng không kèm vé của lượt | VD-8k (a) / (c) / (e) |
| MUT-8s | Đưa `desktop-setup-downloads/` trở lại danh sách giữ | VD-8 |
| MUT-9 | Bỏ chia lô 7 ngày | VD-10, VD-11(a) |
| MUT-10 | Ghi `done` trước biên nhận | VD-12, VD-13 |
| MUT-10b | Một mốc chung cho mọi công cụ | VD-12b |
| MUT-10c | Chỉ lưu ngày liên tục cuối cùng thay cho từng ngày | VD-14b |
| MUT-10d | Bỏ hạ `COVERED` ở ngày biên | VD-10, VD-11(b) |
| MUT-10e | Tool gửi `counted` thay số vừa dựng / không hạ `COVERED` khi log vơi / ghi `counted` sau biên nhận | VD-12c, VD-12e / VD-12c(d) / VD-12c(b), (c) |
| MUT-10f | So `counted` ở cả ngày mà `since` rơi vào giữa ngày | VD-12e |
| MUT-10i | GET lại phiên ngay trước POST và gửi mốc mới với số cũ / gửi lại quá một lần sau 409 / định dạng lại mốc tới giây / hỏi lại sau mọi 409 / không kiểm tập công cụ sau 409 / so tập công cụ của phiên thay cho của lượt | VD-12f (a) / (b) / (a) / (c) / (d) / (e) |
| MUT-19 | Upsert ghi đè theo `generatedAt` như cũ / `GREATEST` chung một trường / luôn lấy mức bao phủ của bản mới / trả `ACCEPTED` khi hàng không đổi | VD-26 (a) / (c) / (e) / (a) |
| MUT-20 | Bỏ kiểm mốc / so với `acceptFromAt` đã tính mức sàn 6 tháng thay cho `acknowledged_from` / kiểm ngoài khóa đăng ký | VD-27e (b) / (d) / (g) |
| MUT-10g | Gộp biên nhận hai nửa 413 | VD-12d |
| MUT-10h | Đánh dấu xong cặp đang trong `missing` | VD-16c(a) |
| MUT-13c | Gửi lại trạng thái đăng nhập / quota | VD-15b |
| MUT-11 | Chỉ kiểm số lượng kết quả, không so tập ngày | VD-13 (ca trùng ngày) |
| MUT-12 | HTTP 200 có `REJECTED` ⟹ `COMPLETE` | VD-14 |
| MUT-12b | Coi `INVALID_COVERAGE` là đã xong | VD-14b |
| MUT-13 | Lọc công cụ chỉ lúc dựng payload | VD-15 |
| MUT-13b | Gộp kho lỗi thành `NOT_OBSERVABLE` kèm số dương | VD-16b |
| MUT-14 | BE `appeared = observed.length > 0` | VD-20(a) |
| MUT-14b | `chainEvidenceOf` giữ `since.appeared` cho collector | VD-20b |
| MUT-14c | `inCollector` lấy ngày hoạt động của toàn lịch sử | VD-20b |
| MUT-15 | BE không phát sự kiện sau batch | VD-22 |
| MUT-15b | Truy vấn khuyến nghị không lọc `employeeIds` | VD-22 |
| MUT-15c | Khóa lần lượt theo ứng dụng | VD-22c |
| MUT-15d | Lượt tuần: bỏ khóa / bỏ đọc lại / lấy khóa sau `judge` / chỉ đọc lại khi người đó có dòng collector | VD-22d (chiều ngược) / (a), (d) / spy ở (a), (b) / (e) |
| MUT-15e | Listener lấy khóa **trong** savepoint | VD-22d(c) |
| MUT-15f | `employeeIds` rỗng coi là mọi người | VD-23(d) |
| MUT-16 | Phát sự kiện cả khi 0 response | VD-23 |
| MUT-17 | Bỏ `rules.fenced`, hoặc mỗi ứng dụng một savepoint | VD-24 |
| MUT-18 | Đồng ý một lượt cũng thêm công cụ vào `autoSend` | VD-18 |
| MUT-18b | Bỏ so `enrollmentId` / `epoch` / tập công cụ của đồng ý đang chờ | VD-18b (a) / (b) / (c) |

## 7. Task, thứ tự, lệnh kiểm

| Gói | Nội dung | VD | Phụ thuộc |
| --- | --- | --- | --- |
| T0 | Fixture, **giữ nguyên hành vi** (luật gộp và 409 của §4.3 trong `FakeBe` thêm ở T2): `FakeBe` có tùy chọn dựng biên nhận từ request (`callable(request)` sẵn có); nguồn, model và allowlist của `test_desktop_integration.py` cùng là Codex. Kỳ vọng cũ bị SPEC đổi thì sửa ở gói làm đổi hành vi: báo cáo khi BE từ chối (T1a), tự logout (T1b), biên nhận thiếu và mã thoát (T2); mỗi chỗ ghi `SPEC <mục>: <cũ> ⟹ <mới>` | — | — |
| T1a | `collection_policy.py`, hai tệp trạng thái, đường A–D, I–L, chủ thư mục cài, lọc nguồn, chặn theo mốc, chỉ gửi usage, tách thu / gửi / ghi HTML, hiển thị | 1 → 1g, 2, 3 (T1a), 6 (T1a), 6b, 8j (T1a), 8l (T1a), 8m (T1a), 15b | T0 |
| T1b | Hook, statusLine, OTel; hỏi theo nhóm; logout | 1d (OTel), 4, 5, 5b, 5c, 7, 7b, 7c, 8m (T1b) | T1a |
| T1c | Xóa dữ liệu, ghi danh, gỡ ghi danh, gỡ cài đặt | 8 → 8m, 9 | T1b |
| T2 | Gửi bù, biên nhận, checkpoint, gộp kho, đưa kết quả qua các tầng | 3 (T2), 10 → 16c (trừ 15b; 12f chỉ (a)(b)) | T1c |
| T3 | Tự gửi, `scheduled-run` của lịch, HTML, thông báo, runbook | 6 (T3), 12f (T3), 17 → 19 | T2 |
| B | §4 (4.3 làm **trước**, T2 cần để ghép thử) | 20 → 24, 26 → 26c, 27e | nhánh BE riêng từ `dev`; không chờ làn S (`D22-41`) |
| E | Đầu–cuối trên máy thử (Owner mô phỏng máy công ty, BE chạy cục bộ) | 25 | T3, B |

**Ba PR:** PR-T1 (T0, T1a, T1b, T1c), PR-T2 (T2, T3), PR-B. Mỗi gói T là một mốc trong PR: toàn bộ test xanh rồi mới sang mốc sau. Làn S merge trước PR-B ⟹ rebase, sinh lại `openapi.json` và `docs/generated/`, không sửa tay. Ghép thử Tool với BE cục bộ ngay khi có PR-T2 bản đầu và §4.3 (chỉ phần ghi danh, gửi, gửi lại, dừng, bật lại; chưa kiểm khuyến nghị `G4` vì cần §4.2), chạy **trọn** VD-25 trên bản cuối. PROGRESS ghi SHA 40 ký tự, kết quả test, bảng MUT, bảng GAP.

- **Tool-SEP:** `python -m unittest discover -s tests -v` (toàn bộ, trước mỗi PR); tên test dạng `test_VD_5b_…` để `unittest` tìm thấy; ghi số `skipped` (`test_desktop_frozen.py` cần `AI_COLLECTOR_DESKTOP_ZIP`, Owner chạy trên ZIP ở T1c và T3); đóng gói thử `python scripts/build_desktop.py` ở T1c và T3. Không có CI ⟹ dán số test, số lỗi và mã thoát vào PROGRESS; người review tự chạy lại.
- **BE:** `pnpm check`; integration `usage`, `optimization`, `devices` trên Postgres 17; CI đúng SHA cuối.

## 8. Ngoài phạm vi 5A

Kênh usage theo tài khoản AI, xác định tài khoản thuộc workspace công ty, đưa định danh tài khoản vào G3/G4 (5B); nhiều workspace mỗi ứng dụng (backlog #22); đổi hợp đồng API ngoài §4.3; gửi trạng thái đăng nhập / quota (P12).

## 9. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.9.11 | 23/12 | Sau review mã `49111f1` (`review/REVIEW-5A-T-R2-2026-12-23.md`): thêm §10.4, VD-63 → VD-72, MUT-48 → MUT-57 |
| 0.9.13 | 24/12 | Sau review mã `fdceac02` (`review/REVIEW-5A-T-R4-2026-12-24.md`): thêm §10.6, VD-82 → VD-85, MUT-67 → MUT-69; §3.4 nhận thêm `VALUE_OUT_OF_RANGE` cho T2, VD-14c. Khoản 1 → 3 của §10.6 đã chạy thử trên bản sửa của điều phối, chưa có lượt soát độc lập |
| 0.9.14 | 24/12 | Sau review mã `f7ed757f` và phản biện Opus: thêm §10.7 (ba luật kiểm cuối), VD-86 → VD-94, MUT-70 → MUT-75; bác lý do `GAP-25` |
| 0.9.18 | 25/12 | Sau review mã `98e45fe` và phản biện Opus (`review/REVIEW-5A-T-R9-2026-12-25.md`): thêm §10.11, VD-115 → VD-121, MUT-92 → MUT-98; bác cách xử lý ở `GAP-38` |
| 0.9.19 | 25/12 | Thử lại bản vá R10 bằng test phản biện: khoản 1 cũ làm Codex bản cũ và tệp cụt đuôi của ngày cũ thành _0 lượt, đủ dữ liệu_. Sửa khoản 1, 3, 4, 5; VD-106, 107, 115 → 119; MUT-92, 95, 96; thêm VD-115c, 116b, 117b, 118d, MUT-99. `PATCH-R10.diff` thay bản mới |
| 0.9.21 | 25/12 | VD-115e, 115f, 119(d); `desktop_refresh_failed` cho lỗi lạ khi chưa gặp 409 |
| 0.9.20 | 25/12 | Ngày dùng bằng bản Codex cũ không còn là `COVERED` 0 dù kho có lượt khác đếm được (VD-115d); thu lại lỗi ở lô 1 cũng ra `rebuild_failed`; một kiểu ghi khoảng ngày |
| 0.9.15 | 25/12 | Sau review mã `a72b91d3` và phản biện Opus: thêm §10.8 (đóng cổng bằng cờ trong binding trước tiên, không đọc được thì không coi là của máy khác, test quét tổ hợp) |
| 0.9.16 | 25/12 | Sau review mã `db6d883a`: thêm §10.9 (không đụng bản cài khác, dấu cũ không quyết định chủ thư mục) |
| 0.9.17 | 25/12 | Sau review mã `52abe45` (T2) và phản biện Opus: thêm §10.10 (dựng lại sau 409 qua worker thật, đọc trọn cửa sổ, giữ `days` và `missing`, truyền kết quả tới khay và lịch) |
| 0.9.12 | 24/12 | Sau review mã `4b75612c` (`review/REVIEW-5A-T-R3-2026-12-24.md`): thêm §10.5, VD-73 → VD-81, MUT-58 → MUT-66. Đã sửa theo readiness `egm/21` (2 Critical, 11 Required): dấu đóng thắng mọi tệp cùng lần ghi danh, xét trước khi nâng cấp token cũ. Sửa tiếp theo `egm/22` (1 Critical, 4 nhóm Required về luật, 7 về bảng ví dụ): dấu đóng hỏng thì từ chối, thứ tự dọn, hủy vé ngay khi đóng, `be-session` chọn nhánh dưới khóa, điều kiện đổi `agy-app`. Sửa theo lượt cuối `egm/23` (5 Required, không còn Critical): nhả khóa trước khi gọi broker, cách nhận ID khi dấu đóng hỏng, ba ca kiểm. Rà lại trước khi giao: dấu hỏng thì nhập mã mới luôn được, để người dùng không bị kẹt (r2, r3). Các sửa sau `egm/23` do điều phối tự kiểm trên mã, chưa có lượt soát nào nữa |
| 0.9.10 | 23/12 | Sau review mã `68adb17` (`review/REVIEW-5A-T-R1-2026-12-23.md`): `egm/18`, `egm/19`: thêm §10.3, VD-49 → VD-62, MUT-38 → MUT-47; `D23-7` → `D23-9`; sửa câu về hộp đăng xuất Codex ở §10.1 khoản 1 |
| 0.9.9 | 23/12 | Sau review mã, `egm/16`, `egm/17` (`review/REVIEW-5A-B-2026-12-23.md`, `review/REVIEW-5A-T-2026-12-23.md`): §10 làm rõ màn đồng ý, thử lại bước kiểm loại credential, *tệp dữ liệu* khi gỡ, `INVALID` được hỏi lại, đăng nhập và telemetry qua cổng; thêm VD-30 → VD-48, VD-B1 → B3 |
| 0.9.8 | 22/12 | Theo `egm/15`, chỉ §3: kiểm tệp trước khi `--open`; `narrow_root` chỉ xét kho đã chọn; chuẩn bị hook kèm vé của lượt; tạo chủ dưới khóa `.Uninstall`, `provider-status` dưới `.Refresh`; `-VenvDir` không được nằm trong `R`; VD-8k(e), VD-9(g) |
| 0.9.7 | 22/12 | Theo `egm/14`: bộ nhận nhớ `enrollmentId`; đích của `root` sau resolve; mở báo cáo trước khi nhả khóa; guard và chuẩn bị hook nằm trong `.Setup`; không dựng lại `R` sau khi gỡ. **Không nhận:** chặn trả kết quả lượt qua IPC (không có số liệu); luật cho công cụ dựng gói (không chạy trên máy nhân viên) |
| 0.9.6 | 22/12 | Theo `egm/13`: luật khóa chỉ cho đường **ghi**, đường chỉ đọc an toàn nhờ `wipe_incomplete`; kết quả lượt gắn `enrollmentId`; mọi thao tác hook dùng chung `.Setup`; nguồn khai bằng `root` lọc theo chữ trước khi chạm đĩa; VD-1c(c), 8c, 8m |
| 0.9.5 | 22/12 | Theo `egm/12` và `D22-50`: tắt `antigravity-account-watch`; ba loại khóa cho mọi đường mở `R`; bộ nhận OTel mở–ghi–đóng dưới `state.lock`; Python ghi trạng thái lịch thay PowerShell; cách chọn `B`; lọc cấu hình trước lần dò kho đầu tiên; VD-8m, MUT-8p viết lại. **Không nhận:** bỏ hiệu chỉnh theo đoạn trước mốc ở `agy_invocation_steps.py` (chỉ xem loại bước, không lưu) |
| 0.9.4 | 22/12 | Theo `egm/11` và `D22-47`: P21 `owner.json`; ai được xóa `R` (khóa app khay, `desktop.log`); `.Setup` giữ suốt lượt cài; watcher nhả tệp khóa; bộ cài tải về không còn trong danh sách giữ; lọc nguồn ở `setup.py` và cấu hình cũ; mốc ghi danh cho số theo tài khoản; ngừng gửi trạng thái đăng nhập ngay ở T1a; VD-8j → 8m, MUT-1f, 1g, 8o → 8s |
| 0.9.3 | 22/12 | Thêm `PLAN-5A.md`; đổi nơi đặt listener vì thư mục cũ chạm trần gate. Không đổi hành vi |
| 0.9.2 | 22/12 | Theo `egm/09` (0 Critical, 3 Required, 3 Nit): tập công cụ **của lượt**; VD-1g(h) và MUT-1e giữ luật `epoch`; mili giây ở cả hai mốc của VD-12f; VD-12f (c)–(e) thuộc T3; mốc đổi bị chặn sớm xử lý như 409 |
| 0.9.1 | 22/12 | Theo `egm/08` (0 Critical, 6 Required, 7 Nit): `counted` ghi trước POST; mốc trôi của máy quá 6 tháng không sinh `epoch` mới; đồng ý của lượt sau 409; hai câu SQL ở §4.3; VD-1g(g), 12c(d), 12f, 27e(g)(h); nơi phải sửa ở BE |
| 0.9 | 22/12 | `D22-36`, theo `egm/07`: BE giữ mức lớn nhất và kiểm mốc thu trong giao dịch nhận lô (§4.3); bỏ `max` / `sent` / `mark` / `lastGeneratedAt` / `NOT_SENT` của 0.8; `kindConfirmed` là điểm hoàn tất ghi danh; dừng khi dọn lỗi lúc gắn lại; VD-12c, 12e–12g viết lại; thêm VD-26, 26b, 26c, 27e, MUT-19, MUT-20 |
| 0.8 | 22/12 | Theo `egm/06`: thay `received` bằng `sent` (mức có thể đang ở BE) và luật "chỉ gửi khi `max` ≥ `sent`"; `mark` trong checkpoint; `generatedAt` không lùi; tách `NOT_SENT`; ghi danh dở nhận theo `kindConfirmed`; gắn lại lấy `.Setup` trước `.Refresh`; tách VD-9(d); dữ kiện batch ở VD-22d. **Không nhận:** kiểm `details.issues` của lần gửi thử (guard kiểm loại chạy trước pipe kiểm thân ở route này, nên mọi 422 `VALIDATION_ERROR` đều chứng tỏ đúng loại) |
| 0.7 | 22/12 | Theo `egm/05`: thứ tự hỏi phiên bằng số đếm; mọi kết quả BE chỉ áp khi token chưa đổi; cổng đòi `kindConfirmed` và `runtimes`; ghi danh / gỡ giữ cả `.Setup` và `.Refresh`; nâng cấp ghi credential cuối cùng; `runtimes` trước binding; gỡ cài đặt dọn chính `R` trước khi xóa dấu ở `B`; thay `confirmed` / `pending` bằng một mốc `max` luôn được gửi; cặp thiếu không bị đánh dấu xong; lượt tuần luôn đọc lại sau khóa; nêu kết quả khi hết giờ khóa. **Không nhận:** định danh vòng đời kernel (ca nêu ra có tuổi thật dưới 15 phút nên không nới quyền; phần tick về 0 đã sửa bằng số đếm); lưu nguyên lô để phát lại (`max` đã đủ dữ liệu để gửi lại); tệp dấu nâng cấp và dấu dọn riêng (thứ tự ghi mới đã tự nhận ra chỗ dở) |
| 0.6 | 22/12 | Theo `egm/04`: trạng thái `CLOSED` tách lần ghi danh đã kết thúc khỏi lần đang dở; ghi danh dở làm lại từ bước 3; `runtimes` để dọn mọi bản cài trước khi gửi mã; quy trình nâng cấp credential cũ; GET không đụng `autoSend`; xoay token dưới `.Refresh`; `epoch` mới khi phạm vi đổi; gửi thử chỉ nhận 422 `VALIDATION_ERROR`; giữ `state.lock`; hai mốc `confirmed` / `pending`; làn B luôn đọc lại sau khóa khi người đó có dữ liệu collector, bỏ điều kiện `received_at`. **Không nhận:** kiểm mã lần khởi động (hai đồng hồ đã chặn, đọc mã phải chạy PowerShell mỗi lần hook); tệp dấu phục hồi riêng `PENDING_ENROLLMENT` / dấu gỡ (`CLOSED` cùng bước 3 làm lại được là đủ, ít tệp hơn); đòi phát hiện log bị xóa ở giữa kho (không có dấu vết để phân biệt với ngày không dùng; BE không bao giờ kết luận "không dùng" từ collector) |
| 0.5 | 22/12 | Theo `egm/03`: tách `close_enrollment(B)` khỏi `wipe_runtime(R)`; một khóa cho cả `B`, kiểm vé và ghi dưới cùng khóa; `epoch` ngẫu nhiên; hai đồng hồ phải khớp nhau; bảng phân loại ghi danh có ca dở dang; `uninstalling`; kiểm loại credential bằng thân rỗng; `lastSent` có `confirmed`; `missing` theo công cụ; làn B: khóa ngoài savepoint, lượt tuần lấy khóa trước `judge` và đọc lại khi có dữ liệu mới; T2 sau T1c |
| 0.4 | 22/12 | Theo `egm/02`, `02a–c` (astra, 3 vai): một trạng thái ở `B` + liên kết ở `R`, `epoch`, khóa tệp, hai đồng hồ; chặn mọi đường đọc theo mốc ghi danh; cổng trước `_login`, trước mở SQLite; tắt lệnh thử nghiệm; xóa mọi thứ trừ danh sách giữ, khóa truyền vào; gỡ cài đặt xóa credential trước; tách thu / gửi / ghi HTML; `lastSent`; 413 tách lô; kết quả đi hết các tầng; làn B khóa một lần theo id, khóa chung với lượt quét tuần. **Phương án khác đã xét:** trạng thái ở từng `R` (mỗi bản cài một sự thật, bản kia còn `ACTIVE` sau khi đổi người); liệt kê tệp phải xóa (đã sót năm loại tệp khi rà); hàng đợi lô gửi lưu bền (thừa khi đã có `lastSent` và BE nhận lại không cộng trùng). Không nhận: đổi biên ngày của người giữ ở `employeeOfCollector` (số liệu gắn theo đăng ký, ngày bàn giao của đăng ký cũ đúng là của người cũ); savepoint riêng từng ứng dụng; ngân sách thời gian riêng cho listener (không đọc bằng chứng khi tập khuyến nghị đích rỗng) |
| 0.3 | 22/12 | Theo `egm/01`: checkpoint theo từng công cụ và ngày; hạ `COVERED` ở ngày biên; chỉ 401 `REVOKED` / `EXPIRED` mới cho xóa; gỡ cài đặt có bước `credential`; ba câu HTML theo biên nhận; đồng ý một lượt khác tự gửi; ngày thiếu khác ngày 0; khóa đồng hồ và fixture các VD; VD-25 kiểm MF-5; ba PR. Không nhận: khóa bộ ghi nền ngay khi một lần hỏi lỗi (trái `D22-25`); hủy batch khi luật phủ định lỗi (lượt quét tuần bù) |
| 0.2 | 22/12 | `D22-15`, `D22-25`, `D22-26` vào thân; bỏ mục câu hỏi. Cổng hai mức + tệp trạng thái; `OFFLINE` không lưu; bảng điểm gọi A–K; hỏi theo nhóm; ghi danh năm bước, xóa trước khi gửi mã, không mất ghi danh khi gõ nhầm; checkpoint `completeThrough`; bảng gộp kho; mã thoát 7; tự gửi theo công cụ; BE: sửa `chainEvidenceOf` cho collector, điểm mở rộng `CollectorUsageListeners`, giới hạn theo người giữ máy; tách T0, T1a–c |
| 0.1 | 22/12 | Nháp từ nghiên cứu `01`, `02` §7 và `D21-9` |

## 10. Lượt sửa R1 (23/12/2026)

Phần này làm rõ §3 và §4, không đổi hành vi Owner đã duyệt. Khác chữ với §3 thì theo mục này.

### 10.1. Làn T

**Tập hiệu lực** dùng ở mọi khoản dưới = `allowedTools` của vé ∩ công cụ người dùng đã chọn. `desktop-agents.json` **chưa có** ⟹ chỉ `allowedTools`; đã lưu lựa chọn rỗng ⟹ tập rỗng; tệp hỏng hoặc không đọc được ⟹ tập rỗng. `load_agents()` hiện trả `()` cho cả ba ca, phải tách ra. Hook, statusLine và bộ nhận OTel cũng kiểm tập này mỗi lần ghi, nên bỏ chọn công cụ có hiệu lực ngay cả với bộ nhận chạy riêng.

1. **Màn đồng ý (§3.2).** App khay phải có chỗ để người dùng trả lời và đổi, nối thật từ `panel_action` tới `answer_consent`. Panel, menu khay và bản nguồn dùng chung **một** hàm ghi câu trả lời.
   - Màn điều khiển có mục *Quyền thay đổi máy*, mỗi nhóm một dòng: nội dung ngắn, trạng thái *Có / Không / Chưa trả lời*, nút *Có* và *Không*. Nhóm chưa đủ điều kiện ở cột *Hỏi khi* ⟹ dòng mờ, kèm lý do. Lần đầu nhóm đủ điều kiện mà chưa có câu trả lời ⟹ hiện hộp hỏi; đóng hộp mà không chọn ⟹ vẫn là chưa trả lời, không hỏi lại trong lần mở app đó.
   - Tác dụng:

   | Nhóm | *Có* | *Không* |
   | --- | --- | --- |
   | `INSTALL_CLI` | lượt chuẩn bị kế tiếp được cài CLI thiếu | không cài |
   | `STARTUP` | ghi Run key; mục *Khởi động cùng Windows* ở menu khay là cùng câu trả lời này | xóa Run key |
   | `AGY_HOOKS` | bật lại bước chuẩn bị hook (`hook_prepare`), cài ở nhịp kế tiếp nếu qua cổng | gỡ hook, statusLine |
   | `CLAUDE_TELEMETRY` | bỏ dấu tắt `claude-telemetry-disabled.json` rồi cài nếu qua cổng | gỡ, đóng bộ nhận |
   | `SCHEDULE` | **R1 chưa hiện dòng này.** Việc tạo và xóa lịch làm ở T3 | — |

   *Không* rồi *Có* phải đưa về đúng trạng thái như trả lời *Có* ngay từ đầu.
   - **Đăng xuất Codex:** `codex_quota_missing` ⟹ hộp *Đăng xuất Codex để đăng nhập lại?*, nối tới `respond_codex_logout`. Hộp gắn với lần kiểm tài khoản đó, `enrollmentId` và `epoch`; một giá trị đổi, có lần kiểm mới, bỏ chọn Codex, hoặc bắt đầu ghi danh / gỡ ⟹ hủy hộp; mỗi hộp nhận một câu trả lời. Hộp **còn hiệu lực**, bấm *Có* ⟹ logout đúng một lần; hộp **đã bị hủy** thì không gọi logout. *Không* ⟹ cảnh báo, không hỏi lại cho tới lần kiểm sau.
   - **Bản nguồn:** `setup.ps1` ghi câu trả lời qua lệnh con mới `consent set <NHÓM> yes|no` của `__main__.py` (giữ `.Setup`, kiểm chủ thư mục, không cần `ACTIVE`), rồi mới cài. Ba kết quả khác nhau: cổng từ chối ⟹ báo lý do, đi tiếp, mã 0; không ghi được câu trả lời hoặc cài lỗi ⟹ báo lỗi như hiện nay.
2. **Thử lại bước kiểm loại credential (§3.1).** `verify_now()` đã áp phiên `ACTIVE` mà `kindConfirmed` chưa `true` ⟹ gọi `confirm_credential_kind` ngoài `state.lock`, **một** lần. Dưới `state.lock`, **chỉ ghi `kindConfirmed = true` và chỉ cấp vé** khi token, `enrollmentId`, binding và `epoch` vẫn là của lượt GET vừa rồi và trạng thái vẫn `ACTIVE`. `NOT_ENROLLED` **có token** nằm trong danh sách app khay hỏi mỗi 5 phút. Kỳ vọng `DENY` ở VD-1g(e), VD-8f giữ nguyên cho tới khi nhận 422 `VALIDATION_ERROR` của đúng lần ghi danh.
3. **`INVALID` được hỏi lại.** Vẫn `DENY`, không xóa gì. Khi mở app, khi có lượt chạy chủ động và khi bấm *Ghi danh*: credential đọc được, có token, ID khớp ⟹ `verify_now()` gọi `GET /device-session` với đủ `epoch`, `askSeq`, token như thường. `ACTIVE` ⟹ ghi `ACTIVE`, `kindConfirmed = false` và `epoch` mới trong **cùng một lần ghi** (không có khoảng nào hook thấy `ACTIVE` với xác nhận cũ), rồi kiểm loại như khoản 2. `REVOKED` / `EXPIRED` ⟹ theo bảng §3.1. 401 khác hoặc 403 sai loại ⟹ giữ `INVALID`. Nhịp 5 phút **không** hỏi `INVALID`. Bước phân loại của ghi danh vẫn chỉ đọc: nó gọi phép kiểm này trước, rồi phân loại theo kết quả.
4. **Bản cài khác trong `runtimes` (P21).** Với mỗi `R` lấy từ `runtimes`, không phải bản đang thao tác, xét theo thứ tự:

   | Tình huống | Việc |
   | --- | --- |
   | duyệt từng thành phần từ gốc bằng `lstat`: có symlink / junction, hoặc `resolve()` khác đường dẫn đã ghi | `wipe_incomplete`, không đọc gì bên trong, không xóa |
   | đường dẫn không còn | bỏ khỏi danh sách |
   | thư mục không tên `.runtime`; `owner.json` thiếu, hỏng hoặc của người khác | bỏ khỏi danh sách, không xóa, cảnh báo `runtime_skipped` |
   | binding thiếu, hỏng, hoặc trỏ `B` **khác** (cùng người đã cài lại ở đường dẫn cũ) | như trên |
   | binding hợp lệ trỏ đúng `B` này | dọn như §3.3 |

   Bỏ qua `R` thiếu binding là an toàn: `R` chỉ vào `runtimes` **sau khi** đã dọn sạch, và cổng `DENY` mọi lần ghi khi chưa có binding. VD-8h (ii) đọc lại thành: `R2` bị bỏ khỏi danh sách và vẫn chỉ còn danh sách giữ.

   Áp cho ghi danh, gỡ ghi danh và gỡ cài đặt.
5. **Bản đang thao tác** cũng kiểm đường dẫn như hàng 1 trước khi đọc `owner.json`; chủ khác ⟹ `runtime_other_user` như cũ.
6. **`--state` của ghi danh và gỡ.** `be-enroll`, `be-forget`, bản nguồn lẫn EXE: kiểm chủ ở chế độ **chỉ đọc**; lấy khóa app khay → `.Setup` → `.Refresh`; đọc binding; `R` đã gắn mà `--state` khác `stateDir` ⟹ `state_mismatch`, mã 2, không tạo cả `owner.json`. Chỉ tạo `owner.json` sau khi qua bước này. Kiểm nằm trong `enroll_device` / `forget_device`.
7. **Phân loại trước khi gỡ cài đặt.** Ngay sau `stop` và khi đã giữ đủ khóa, **trước** `startup`, `schedule`, `telemetry`, `hooks`: đọc cờ `uninstalling` đang có, đọc credential, xét bảng §3.3. Bị từ chối ⟹ `credential_failed`, chưa đổi gì trên máy. Được đi tiếp ⟹ ghi `uninstalling: true` (khi có binding) rồi mới làm các bước. Nhánh *lần trước dở* chỉ xét theo cờ **đọc được lúc đầu lượt**, không theo cờ vừa ghi.
   - *Tệp dữ liệu* (hàng không có binding) là mọi tệp **trừ** tệp app tự tạo khi mở: `desktop.log` và các bản xoay, `desktop-state.json`, `desktop-agents.json`, `desktop-account-policy.json`, `desktop-consents.json`, `claude-telemetry-disabled.json`; bộ cài CLI tải về (`desktop-setup-downloads/`, `desktop-setup-owned.json`, `desktop-git/`); `desktop-setup.json` khi có `accountsSkipped: true`; và danh sách giữ ở §3.3. Tệp khớp mẫu tên báo cáo (`usage-report-*`) ở **bất kỳ** thư mục con nào của `R`, kể cả trong thư mục bộ cài, luôn là dữ liệu. Bước `data` vẫn xóa hết.
8. **Hook và telemetry khi gỡ cài đặt.** Bỏ qua hàm gỡ **chỉ** cho `R` chính và chỉ khi bước tương ứng đã thành công. `R` khác chạy hàm gỡ thật. Dọn `R` khác lỗi ⟹ bộ gỡ trả `wipe_incomplete` kèm tên mục còn lại (không đổi thành `credential_failed`).
9. **Bản sao lưu cấu hình.** Tên thật là `antigravity-hooks-backup-*.json` và `antigravity-cli-settings-backup-*.json`. Gỡ hook lỗi ⟹ giữ cả hai; gỡ telemetry lỗi ⟹ giữ `claude-telemetry.json` và bản sao lưu của nó.
10. **Chỉ được phép một phần công cụ.** `_ready`, ô xác nhận, grant của broker, kiểm CLI và tài khoản ở worker đều dùng tập hiệu lực. CLI ngoài tập chưa cài hoặc lỗi **không** chặn lượt. Tập đổi ⟹ hủy ô đã xác nhận. Tập rỗng ⟹ `tool_not_allowed`. Công cụ đã chọn mà chưa được phép hiện *Chưa được phép thu*.
11. **`provider-status`, `doctor`.** Lọc theo tập hiệu lực **trước** khi gọi bất kỳ lệnh dò nào; `all` = cả tập hiệu lực. Cả hai giữ `.Refresh` suốt lượt. Bản EXE giữ như nay: chỉ có `provider-status --help`.
12. **Đăng nhập, telemetry.** *Đăng nhập*: kiểm cổng đúng công cụ đó trước khi dò tài khoản, và kiểm lại vé ngay trước khi mở tiến trình (`LoginTask.tick`). Telemetry: lệnh `claude-telemetry install` **và** đường tự chuẩn bị đều qua `check_cached(["claude"], "CLAUDE_TELEMETRY")` sau khi có `.Setup`, ngay trước khi sửa cấu hình. `status`, `uninstall` không qua cổng.
13. **Bộ nhớ của app khay.** `release()` đặt lại cả trạng thái hook, bằng chứng đăng nhập và đầu ra lượt chạy gần nhất.
14. **Hook, statusLine của bản EXE.** `desktop_cli.py` chuyển hai lệnh này tới script **trước** `claim_runtime`. Script kiểm chủ ở chế độ chỉ đọc trước khi đọc binding, không tạo `R` hay `owner.json`. Mọi ca từ chối: hook in đúng `{}` và thoát 0, như khi chạy bình thường; statusLine gọi lệnh `--previous` đúng một lần, kể cả khi đầu vào quá giới hạn. `--self-test` theo hàng J.
15. **Tổng số tệp hội thoại.** Báo cáo dữ liệu thật không gọi `local-history-inventory`; `history_inventory` vắng cả trong model lẫn HTML. `--demo` giữ như cũ.
16. **Ghi trạng thái lỗi, tệp chỉ đọc.** `verify_now()` gặp `OSError` khi ghi trạng thái ⟹ `DENY` `state_write_failed`, không ném lỗi ra ngoài; app khay vẫn mở được.
    - **BE trả trạng thái cấm mà không ghi được** ⟹ dưới `state.lock`, đổi tên `collection-state.json` thành `collection-state.blocked.json` (đổi tên không cần thêm chỗ trên đĩa). Cổng nhanh thấy thiếu tệp trạng thái thì đã `DENY`, nên hook ở mọi tiến trình dừng ngay. `verify_now()`, ghi danh, gỡ ghi danh và gỡ cài đặt đọc tệp `.blocked` khi tệp chính vắng; lần ghi trạng thái thành công kế tiếp xóa nó. Tệp này tính như tệp trạng thái ở mọi luật dọn.
    - Đổi tên cũng lỗi ⟹ báo `state_write_failed`; giới hạn còn lại là 15 phút của lần xác minh trước.
    - Tệp thường có thuộc tính chỉ đọc ⟹ bỏ thuộc tính ngay trước khi thay hoặc xóa: ở `wipe_runtime`, ở `_delete_runtime_ordered` (gồm binding và `owner.json` khi tới lượt), khi ghi cờ `uninstalling`, và khi `be-forget` xóa binding. Không đổi thuộc tính của tệp được giữ.
17. **Lý do hiện đúng.** `setup`, `local-report` khi `DENY` trả đúng `reason` của cổng, không trả `no_ai_client_found`. Bộ nhận OTel nạp cấu hình khi chưa có `enrollmentId` ⟹ trả 200 rỗng, không ghi; áp cho cả `TelemetryReceiver.start` lẫn `serve`. Ghi danh xong thì xóa ô mã. Màn hình hiện câu tiếng Việt cho mọi mã lý do.
18. **Kiểm phiên định kỳ không làm đơ cửa sổ.** Chỉ `_tick_verify` chạy ở luồng nền, mỗi lúc một lượt; luồng giao diện nhận kết quả rồi mới cập nhật màn hình. Ghi danh, gỡ ghi danh, gắn lại **vẫn chạy ở luồng giao diện** như §3.3: đang có lượt kiểm nền thì **ghi nhận một thao tác chờ**, hiện *Đang xử lý…*, khóa nút, tạm ngưng các nhịp khác và trả quyền cho vòng thông điệp (cửa sổ vẫn vẽ lại); nhận được kết quả kiểm mới chạy thao tác đó, đúng một lần. Không chuyển chúng sang luồng nền.
19. **Giữ `state.lock` thật ngắn.** `local-report` dựng xong HTML **và** bản xem hội thoại trước, rồi mới lấy khóa; trong khóa chỉ kiểm vé và ghi tệp. Vé đổi trong lúc dựng ⟹ không ghi tệp nào. `guarded_write`: hết giờ lấy khóa ⟹ một kết quả `DENY` `state_busy`; `StateBusy` do thân `with` ném ra ⟹ ném nguyên ra ngoài và nhả khóa.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-30 | U | app khay `ACTIVE`; đi từ `panel_action` cho `INSTALL_CLI`, `STARTUP`, `AGY_HOOKS`, `CLAUDE_TELEMETRY`: *Có*; *Không*; *Không* rồi *Có* | `desktop-consents.json` đúng và **tác dụng** đúng bảng khoản 1; đổi ở menu khay cho cùng kết quả với `STARTUP`; không có dòng `SCHEDULE` |
| VD-31 | U | `codex_quota_missing`; bấm *Có*; *Không*; *Có* sau khi đã kiểm tài khoản lại; *Có* sau khi `epoch` đổi; *Có* sau khi bỏ chọn Codex | logout đúng một lần; 0 lần, có cảnh báo; ba ca sau 0 lần |
| VD-32 | U | `setup.ps1`, trả lời "có" cho hook và telemetry, chưa ghi danh | câu trả lời đã ghi trước bước cài; cổng từ chối ⟹ in lý do, mã 0. Ghi danh mới xóa câu trả lời (§3.2): khi `ACTIVE`, hook vẫn bị chặn cho tới khi trả lời *Có* lại |
| VD-33 | U | (a) gửi thử gặp 500 sau GET `ACTIVE`; (b) GET gặp 500 sau khi đã lưu token; lượt sau BE khỏe; (c) `epoch` đổi trong lúc gửi thử | (a), (b) lượt sau gửi thử đúng một lần, `ALLOW`; (b) app khay tự phục hồi ở nhịp 5 phút; (c) không cấp vé, `kindConfirmed` không thành `true` |
| VD-34 | U | `INVALID` do 401 lạ; rồi BE trả `ACTIVE` / vẫn 401 lạ / `REVOKED` | về `ACTIVE` sau khi kiểm loại lại, trong lúc chờ kiểm loại hook bị `DENY` / giữ `INVALID`, không xóa gì / theo bảng §3.1; nhịp 5 phút không gọi GET |
| VD-35 | U | `R2` trong `runtimes`: chủ khác / `owner.json` hỏng / thiếu / không tên `.runtime` / binding hợp lệ trỏ `B2` / binding thiếu hoặc hỏng mà `R2` có dữ liệu; lần lượt ghi danh, gỡ ghi danh, gỡ cài đặt | cả ba xong; tệp trong `R2` còn nguyên; `runtimes` không còn `R2`; có cảnh báo |
| VD-36 | U | thư mục cha của `R2` là junction; thư mục cha của `R` chính là junction | `wipe_incomplete`; tệp ở đích còn nguyên, không bị đọc |
| VD-37 | U | `be-enroll` / `be-forget` với `--state` khác binding, bản nguồn và EXE; biến thể `R` có binding nhưng thiếu `owner.json` | `state_mismatch`, mã 2; binding, `R`, cả hai `B` không đổi; không tạo `owner.json` |
| VD-38 | U | gọi `uninstall()` với hàm gỡ thật trên hồ sơ giả: (a) chưa ghi danh, mở app một lần; (b) ghi danh rồi gỡ ghi danh trong app; (c) như (a), thêm một tệp ledger; (c2) như (a), thêm một báo cáo nằm trong `desktop-setup-downloads/`; (d) binding còn, credential và trạng thái đều mất, đầu lượt **có** cờ `uninstalling`; (e) như (d) nhưng **không** có cờ | (a), (b), (d) `ok`, xóa hết; (c), (c2), (e) `credential_failed`, lịch, Run key, hook, telemetry, tệp còn nguyên |
| VD-39 | U | gỡ cài đặt `R1`, `R2` có hook và telemetry; (a) bình thường; (b) gỡ hook của `R2` lỗi; (c) gỡ telemetry của `R2` lỗi | (a) hàm gỡ của `R2` chạy trước khi xóa; (b), (c) `wipe_incomplete`; (b) hai bản sao lưu Antigravity còn; (c) tệp phục hồi telemetry còn |
| VD-40 | U | BE chỉ cho CODEX, người dùng chọn cả ba, Claude và Antigravity **chưa cài**, đi qua grant thật; thêm ca BE cho CODEX và CLAUDE, người dùng chỉ chọn Codex | duyệt và chạy được; chỉ mở kho Codex; `provider-status all`, `doctor` không gọi lệnh nào của công cụ khác |
| VD-41 | U | *Đăng nhập*, `claude-telemetry install`, đường tự chuẩn bị telemetry: chưa ghi danh / công cụ không được phép / `epoch` đổi sau khi bấm, trước khi mở tiến trình / được phép nhưng chưa đồng ý telemetry | không tiến trình nào mở, `~/.claude` giả không đổi, có lý do |
| VD-42 | U | A có số hook trên màn hình, B ghi danh | màn hình không còn số của A ngay sau ghi danh |
| VD-43 | U | bản EXE; `owner.json` hỏng / của người khác / `R` đã bị xóa / đầu vào statusLine quá giới hạn | hook in `{}`, thoát 0; statusLine chạy lệnh cũ đúng một lần; không tạo `R` |
| VD-44 | U | 5 tệp hội thoại trước mốc, báo cáo thật với kho giả | hàm đếm tệp được gọi 0 lần; model và HTML không có `history_inventory` |
| VD-45 | U | (a) `OSError` 28 khi ghi kết quả GET `ACTIVE`; (a2) `OSError` 28 khi ghi kết quả `STOPPED`, `R` ở ổ khác còn chỗ; (b) tệp chỉ đọc trong `R`; (c) `desktop.log`, `owner.json` chỉ đọc khi gỡ bản chưa ghi danh; (d) `be-binding.json` chỉ đọc, gỡ cài đặt và `be-forget` | (a) `DENY` `state_write_failed`, app khay mở được; (a2) hook ở **tiến trình khác** không ghi được ngay sau đó, lượt sau đĩa có chỗ thì trạng thái là `STOPPED`; (b), (c), (d) xong |
| VD-46 | U | GET phiên mất 20 giây ở nhịp định kỳ; bấm *Gỡ ghi danh* hai lần trong lúc đó | vòng thông điệp vẫn chạy; gỡ bắt đầu sau khi lượt kiểm xong, đúng một lần; kết quả GET cũ không được áp sau khi `CLOSED` |
| VD-47 | U | dựng HTML, rồi dựng bản xem hội thoại, mỗi bước 6 giây (hàm giả); cùng lúc hook ghi một sự kiện; biến thể vé đổi trong lúc dựng; biến thể thân `with` ném `StateBusy` | hook ghi được ở cả hai bước; không ghi tệp nào; đúng ngoại lệ đó thoát ra, khóa đã nhả |
| VD-48 | U | bộ nhận OTel khởi động khi chưa có binding, qua `TelemetryReceiver.start` và qua `serve`; sau đó B ghi danh đủ quyền; ca hai: khởi động dưới A, export ghi được cho A, rồi chuyển sang B; ca ba: bỏ chọn Claude trong lúc `serve` đang chạy | cả ba ca: export sau đó nhận 200 rỗng, không ghi gì |

**Bảng MUT của PROGRESS phải chạy lại hết.** Mười dòng ở T1a, T1b đang ghi tên test không có trong mã, nên chưa chứng minh được gì. Mỗi dòng ghi: đột biến, lệnh, tên test đỏ **chép từ đầu ra**, và dòng `FAIL:` / `ERROR:` của đúng test đó. Lỗi nạp test không tính là đỏ.

| MUT    | Đột biến                                                                                                                                                                                                                                                                                                                                                                                  | Phải đỏ                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| MUT-30 | bỏ nối `panel_action` tới `answer_consent` / tới `respond_codex_logout`                                                                                                                                                                                                                                                                                                                   | VD-30 / VD-31                                                                  |
| MUT-31 | `verify_now()` không thử lại kiểm loại / `INVALID` trả ngay không hỏi                                                                                                                                                                                                                                                                                                                     | VD-33 / VD-34                                                                  |
| MUT-32 | bỏ qua chủ của `R` khác / bỏ kiểm binding trỏ `B` khác / đi theo junction cha | VD-35 / VD-35 / VD-36 |
| MUT-33 | bỏ kiểm `state_mismatch`                                                                                                                                                                                                                                                                                                                                                                  | VD-37                                                                          |
| MUT-34 | mọi tệp đều là dữ liệu / không tệp nào là dữ liệu / dùng cờ `uninstalling` vừa ghi | VD-38 (a) / (c) / (e) |
| MUT-35 | bộ gỡ bỏ qua hàm gỡ cho mọi `R`                                                                                                                                                                                                                                                                                                                                                           | VD-39                                                                          |
| MUT-36 | `_ready` dùng công cụ đã chọn, không giao với công cụ được phép / `doctor` không lọc                                                                                                                                                                                                                                                                                                      | VD-40                                                                          |
| MUT-37 | bỏ kiểm cổng trước lần ghi `desktop-setup.json` cuối / `scheduled-run` bỏ `may_record` / bộ gỡ không ghi `uninstalling` / cổng hoặc `may_record` bỏ từ chối `uninstalling` / bỏ so `askSeq` với `appliedSeq` / `local-report` truyền `since = None` / bộ nhận OTel không truyền `enrollment_id` (thử riêng ở `start` và `serve`) / `be-upload` không lấy `.Refresh` / `forget` xóa trạng thái trước credential / bước 3 không xóa checkpoint / tệp lựa chọn hỏng coi là chưa chọn / ghi `kindConfirmed` khi `epoch` đã đổi / không đổi tên tệp trạng thái khi ghi `STOPPED` lỗi | mỗi đột biến có ít nhất một test đỏ; chưa có thì viết thêm theo VD sẵn có ở §5 |

### 10.2. Làn B

Mã đúng SPEC; ba nhánh chưa có test giữ. Thêm:

| VD    | Mức | Cho                                                                                                                                  | Thì                                                                            |
| ----- | --- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| VD-B1 | I | hai hàng ban đầu **độc lập** (5, 500) `COVERED`; gửi (4, 600) `COVERED`, một hàng với `generatedAt` cũ hơn, một hàng mới hơn | cả hai: `ACCEPTED`, lưu (5, 600) `PARTIAL`, `generated_at` lớn hơn, `content_hash` khớp giá trị đã lưu |
| VD-B2 | I | seat được cấp lại: chuỗi mới có gốc riêng, `usableOn` 10/12; khuyến nghị của chuỗi mới `G3`, `OPEN`, chưa có ngày dùng; đăng ký máy và danh sách công cụ hiệu lực từ trước 08/12; lô ngày 08/12 có response > 0, rồi lô ngày 11/12 | cả hai lô `ACCEPTED`; sau lô đầu khuyến nghị còn `OPEN`, không cờ, không lý do đóng; sau lô sau đóng `NEGATED` |
| VD-B3 | U | seat `K2`, gọi `assess` thật; trước khóa `sources = []` (`NO_DATA`); đọc lại sau khóa có nguồn hãng tươi đủ kết luận và nguồn collector, người giữ seat chưa có ngày dùng | khóa lấy trước khi đọc; trạng thái seat `INACTIVE`, tạo khuyến nghị `G3`, bằng chứng lưu có cả hai nguồn |

| MUT    | Đột biến                                                             | Phải đỏ |
| ------ | -------------------------------------------------------------------- | ------- |
| MUT-B1 | bỏ nhánh _response thấp hơn, token cao hơn_ khỏi điều kiện `PARTIAL`, ở cả câu `coverage` lẫn câu dựng `content_hash` | VD-B1 |
| MUT-B2 | `reactLockedForApplication` bỏ `daysOfChain`, giữ phần tra `usableOn` | VD-B2 |
| MUT-B3 | lượt tuần dùng bằng chứng mới nhưng giữ `app.verdict` cũ | VD-B3 |

`usageBatchBody` (`src/cli/seed/steps/collector.steps.ts`) bỏ giá trị mặc định `acceptFromAt = now`: §4.3 khoản 3 nói seed lấy mốc từ `GET /device-session`. Nơi gọi trong test truyền giá trị rõ ràng.

### 10.3. Làn T, lượt sửa R2

Khác chữ với §3 hoặc §10.1 thì theo mục này.

**Quyền thu**

1. **Vé mang tập hiệu lực.** Tệp trạng thái vẫn lưu `allowedTools` của BE. `Ticket.allowed_tools` do cổng cấp = `allowedTools` ∩ công cụ người dùng chọn (`effective_tools`); tập rỗng ⟹ `DENY` `tool_not_allowed`.
   - `local-report`, `scheduled-run`, `be-upload`, app khay và worker lấy cả nguồn đọc lẫn danh sách công cụ của lô gửi (`build_days`) từ vé. Lựa chọn đã duyệt của lượt (grant, `active_providers`) chỉ được **thu hẹp thêm** vé.
   - `check_cached` có vé, kể cả khi danh sách công cụ hỏi tới là rỗng: tập hiệu lực lúc đó không còn chứa đủ `allowed_tools` của vé ⟹ `DENY` `tool_not_allowed`.
   - Lưu lựa chọn công cụ dưới `state.lock` của `B` đã gắn, nên không xen vào giữa lúc kiểm và lúc ghi. Chỉ giữ khóa lúc kiểm binding và ghi tệp; nhả trước khi vẽ lại hoặc dừng bộ nhận telemetry. Khóa bận ⟹ báo `state_busy`, giữ lựa chọn cũ.
   - Tệp lựa chọn **vắng** giữ nghĩa ở §10.1: cổng dùng tập của BE. Riêng app khay coi là chưa chọn công cụ nào và chưa tự chạy lượt; `load_agents()` vẫn trả `()`.
2. **`.blocked` đọc ra là đã dừng.** `read_state(allow_blocked=True)` đọc từ `collection-state.blocked.json` thì đổi **trong bộ nhớ** trước khi trả: `state` là `ACTIVE` ⟹ `STOPPED`; `epoch` ⟹ `<epoch cũ>-blocked` (đọc lại nhiều lần vẫn một giá trị); `kindConfirmed` ⟹ `false`. `state` khác `ACTIVE` giữ nguyên. Hệ quả, không cần luật riêng cho từng nơi ghi:
   - lần ghi kế tiếp, ở bất kỳ đường nào, dựng tệp chính ở trạng thái **cấm** rồi mới xóa `.blocked`; mất mạng sau đó vẫn cấm;
   - câu trả lời `ACTIVE` của lượt hỏi bắt đầu trước lúc bị chặn, và vé cũ, bị bỏ vì lệch `epoch`;
   - muốn thu lại phải có câu trả lời `ACTIVE` mới và gửi thử loại credential lại.

   **Câu trả lời cấm** (từ GET lẫn từ lần gửi thử loại, gồm 403 `DEVICE.COLLECTION_STOPPED`, `DEVICE.NOT_ACKNOWLEDGED`) áp theo bảng §3.1, trọn trong **một** lần giữ `state.lock`: kiểm ID, `epoch`, token; ghi trạng thái cấm, ghi lỗi thì đổi tên ngay; **sau đó** mới xóa credential nếu là `REVOKED`. Xóa credential lỗi ⟹ trạng thái vẫn `REVOKED`, thử xóa lại ở lần kiểm sau.

   Đổi tên thành `.blocked` chỉ khi câu trả lời của BE là trạng thái **cấm**, còn khớp `epoch` và token, mà ghi thất bại. Mất mạng, 429, 5xx ⟹ giữ nguyên tệp, dù trước đó không ghi được `askSeq`.
3. **`INVALID` luôn kéo theo kiểm loại lại.** Mọi lần ghi có trạng thái cũ **hoặc** mới là `INVALID` đều đặt `kindConfirmed = false`. Áp cả đường `INVALID` → `STOPPED` → `ACTIVE`. Kết quả gửi thử 422 chỉ được ghi khi trạng thái lúc đó là `ACTIVE`, cùng ID, token, `epoch`; áp cho cả bước 5 của ghi danh. Máy đã gắn, `kindConfirmed = false` vì vừa ra khỏi `.blocked` ⟹ chạy tiếp bước 5 bằng URL đã lưu, không dọn `R`.
4. **Bấm *Ghi danh* khi `INVALID`.** `enroll_device` gọi `verify_now()`, đọc lại trạng thái rồi phân loại; bỏ đoạn GET và POST viết riêng. Chỉ làm khi binding, credential và trạng thái cùng `enrollmentId` và `R` có trong `runtimes`; thiếu một điều ⟹ `credential_invalid` như hiện nay. Gọi **ngoài** `state.lock`, dùng URL đã lưu, truyền cùng `client`, `clock`, `tick`, `owner_key` và cờ localhost. URL và mã người dùng nhập chỉ được kiểm khi thật sự ghi danh mới.

   | Kết quả `verify_now()` | Ghi danh trả |
   | --- | --- |
   | cho phép; hoặc `tool_not_allowed` sau khi đã xác nhận loại | `already_enrolled`; trạng thái là `ACTIVE` |
   | mất mạng, 429, 5xx; hoặc chưa xác nhận được loại | `retry_later` |
   | `STOPPED`, `AWAITING_ACKNOWLEDGEMENT` | `already_enrolled` |
   | `REVOKED` | ghi danh mới như bước 2 của §3.3 |
   | vẫn `INVALID` | `credential_invalid` |
   | `state_busy`, `state_write_failed` | đúng mã đó |

5. **Giữ lựa chọn công cụ (`D23-9`).** `desktop-agents.json` vào danh sách giữ ở §3.3: ghi danh và gỡ ghi danh không xóa. Gỡ cài đặt vẫn xóa.

**Màn hình**

6. **Cửa sổ vừa màn hình (`D23-7`).** Chiều cao = nhỏ hơn giữa thiết kế và vùng làm việc của màn hình đang chứa cửa sổ. Nội dung cao hơn ⟹ có thanh cuộn dọc, cuộn được bằng chuột; chuyển tới một nút đang khuất bằng phím `Tab` ⟹ tự cuộn tới nút đó. Nền các ô cuộn cùng nút và chữ.
7. **Hộp hỏi thật (`D23-7`).** Câu hỏi lần đầu của mỗi nhóm và câu *Đăng xuất Codex để đăng nhập lại?* hiện bằng cửa sổ con riêng, nằm trọn trong vùng làm việc. Nhóm: *Có*, *Không*, *Để sau* (đóng hộp = *Để sau*). Codex: *Đăng xuất*, *Giữ lại* (đóng hộp = *Giữ lại*). Mỗi lúc tối đa một hộp. Hộp mở không làm dừng nhịp của app. Hộp tự đóng khi nhóm đã được trả lời ở chỗ khác (menu khay, panel) hoặc hộp Codex bị hủy. `INSTALL_CLI` chỉ hỏi sau khi lượt kiểm CLI đầu tiên xong. Bốn dòng trên panel giữ nguyên để đổi câu trả lời.
8. **Ghi danh mới thì hỏi lại.** `release()` xóa thêm danh sách nhóm đã hỏi, hộp đang mở và cảnh báo Codex.
9. **Nút khi đang kiểm nền.** Lượt kiểm 5 phút **không** khóa nút *Ghi danh*, *Gỡ ghi danh* và các nút trả lời. Bấm *Ghi danh* hoặc *Gỡ* lúc đó ⟹ ghi nhận một thao tác chờ, hiện *Đang xử lý…*, khóa hai nút, như §10.1 khoản 18. Nút trả lời chạy ngay khi chỉ có lượt kiểm nền; đã có thao tác chờ thì khóa cho tới khi thao tác xong hoặc bị hủy. Khi có thao tác chờ, app chỉ nhận kết quả kiểm, xét tín hiệu dừng và vẽ lại; không chạy chuẩn bị CLI, đăng nhập, hook, telemetry hay yêu cầu mới. Tín hiệu dừng của bộ gỡ được xét **trước** khi nhận kết quả kiểm và ngay trước khi chạy thao tác chờ ⟹ hủy thao tác, thoát.
10. **Nói rõ lý do.** Ô trạng thái ghi danh hiện theo trạng thái thật ngay khi mở app: chưa ghi danh, chờ xác nhận, đang tạm dừng, đã bị thu hồi, không hợp lệ. Dòng quyền bị mờ ghi đúng lý do đó, không ghi chung *Chưa ghi danh*. Mọi mã lên màn hình đều qua `reason_label`; mã chưa có câu ⟹ *Lỗi chưa rõ (mã)*. Thêm câu cho `retry_later`, `runtime_skipped`, `command_disabled`, `contract_error:*` và mọi mã trong `SETUP_ERRORS`. Cảnh báo `runtime_skipped` nối vào câu kết quả ghi danh và gỡ.
11. **Lỗi tệp khi ghi danh, gỡ trong app.** Không đọc được credential ⟹ `credential_unreadable`; `OSError` khác ⟹ `state_write_failed`. Nếu lần ghi danh đã `CLOSED` mà chưa dọn xong thì hiện *Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa.* thay cho hai câu trên.
12. **Trả lời *Không* mà gỡ hook hoặc telemetry lỗi** ⟹ vẫn lưu *Không* (cổng đã chặn ghi), hiện lỗi, và thử gỡ lại ở nhịp kiểm kế tiếp, kể cả sau khi mở lại app, chừng nào câu trả lời vẫn là *Không* và mục của bản cài này còn trong cấu hình.

**Lệnh và bộ gỡ**

13. `be-enroll`, `be-forget` nằm trong khối bắt lỗi chung của `main()`: `credential_unreadable` giữ mã riêng, `OSError` khác ⟹ `local_runtime_failure`; đều là JSON, mã 2, không in đường dẫn hay traceback.
14. **Gỡ hook, telemetry không cần tạo chủ.** Áp cho `install_agy_invocation_hooks --uninstall`, `claude-telemetry uninstall`, bản nguồn lẫn EXE: rẽ nhánh **trước** `claim_runtime`, kiểm đường dẫn và chủ ở chế độ chỉ đọc. Của người khác hoặc `owner.json` hỏng ⟹ từ chối. Không xin khóa `.Uninstall`.
    - **Có `R`:** như hiện nay, gồm bản sao lưu ở §10.1 khoản 9.
    - **Thiếu `R`:** không tạo `R` hay tệp nào trong `R`. Hook: gỡ mục khi toàn bộ định nghĩa trùng dạng nguồn hoặc EXE của bản cài này; không chắc (ví dụ venv khác) ⟹ để nguyên, cảnh báo `hooks_left`. statusLine: lệnh hiện tại trỏ tới bản cài này (`_collector_bridge`) ⟹ khôi phục cả mục cũ nằm trong `--previous`; không có tham số thì bỏ mục; tham số hỏng thì để nguyên, cảnh báo `hooks_left`. Telemetry: thông tin khôi phục đã mất theo `R` ⟹ không sửa cấu hình Claude, cảnh báo `telemetry_left` nếu cấu hình còn trỏ về localhost của app. Không có gì để gỡ ⟹ thành công.
    - Dấu tắt `claude-telemetry-disabled.json` vẫn ghi khi người dùng tự gỡ telemetry và `R` có sẵn; bộ gỡ cài đặt không ghi.
    - Chạy lại sau lần gỡ dở, `R` đã mất, `B` mặc định còn credential: credential và trạng thái cùng `enrollmentId`, `runtimes` không có `R` này và còn bản cài khác ⟹ đi tiếp, giữ nguyên credential, cảnh báo `credential_of_other_installation`. Trường hợp khác giữ `credential_failed`.
15. **Báo cáo mẫu (`D23-8`).** Tệp trong `reports/` có tên đúng dạng app tự sinh cho bản mẫu (`usage-report-demo-<giờ UTC>.html`) không phải tệp dữ liệu; thư mục `reports` chỉ chứa tệp đó cũng vậy. Mọi `usage-report-*` khác giữ luật §10.1 khoản 7. Báo cáo thật không được đặt tên mẫu: `output_name` bắt đầu bằng `usage-report-demo-` ⟹ `invalid_output_name`.
16. `uninstall()` gặp `.runtime` là junction hoặc symlink ⟹ `wipe_incomplete`, trước khi đọc `owner.json`.
17. `setup.ps1` phân biệt ba trường hợp: người dùng **tự gõ** câu trả lời ⟹ ghi `yes` hoặc `no`; truyền cờ rõ ràng (`-EnableClaudeTelemetry`…) ⟹ ghi `yes` như §3.2; chạy không tương tác, không cờ ⟹ không ghi gì. Trả lời `no` khi mục đang cài ⟹ lưu `no` trước, rồi gỡ bằng lệnh gỡ sẵn có; `consent set` chỉ lưu, không tự gỡ. Cờ bỏ qua (`-SkipAntigravityHooks`) giữ câu trả lời cũ.
18. **Bộ nhận OTel.** Từ chối sớm (sai token, sai đường dẫn…) ⟹ gửi câu trả lời trước, rồi mới đọc bỏ tối đa 4096 byte, **tổng cộng** tối đa 0,2 giây.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-49 | U | BE cho cả ba. (a) người dùng chỉ chọn Codex; chạy `local-report`, `scheduled-run`, `be-upload` với kho giả; (b) lựa chọn rỗng; (c) vé đang có `{Codex, Claude}`, bỏ chọn Claude trước lúc ghi, giữ Codex | (a) vé chỉ có `codex`; chỉ mở kho Codex; lô gửi chỉ có Codex; (b) `tool_not_allowed`, không mở kho; (c) `check_cached` với vé cũ và danh sách rỗng ⟹ `DENY`; không ghi HTML, không POST |
| VD-50 | U | bắt đầu `ACTIVE`, hook đang `ALLOW`; BE trả `STOPPED` đúng lúc đĩa đầy; sau đó đĩa có chỗ và (a) mất mạng, (b) GET mới đang bay, (c) BE trả `STOPPED`, (d) BE trả `ACTIVE`, (e) một GET bắt đầu **trước** lúc bị chặn nay mới trả `ACTIVE` | (a), (b), (e) hook ở tiến trình khác `DENY`; (a) tệp chính là `STOPPED` với `epoch` mới; (e) kết quả cũ không được áp; (c) `STOPPED`; (d) gửi thử loại một lần rồi `ALLOW`, `.blocked` không còn, vé cấp trước lúc bị chặn vẫn `DENY` |
| VD-50b | U | BE trả `DEVICE.CREDENTIAL_REVOKED`, tệp credential đang bị khóa | trạng thái `REVOKED`, hook `DENY` ngay; lần kiểm sau xóa được credential |
| VD-51 | U | bắt đầu `ACTIVE`; không ghi được `askSeq`; chạy riêng ba ca: mất mạng, 429, 500 | cả ba: trạng thái giữ `ACTIVE`, không có `.blocked`; lượt đó `DENY` |
| VD-52 | U | `INVALID` với `kindConfirmed = true` (dữ liệu bản R1 để lại) → BE trả `COLLECTION_STOPPED` → BE trả `ACTIVE` | `kindConfirmed` là `false` ngay ở `STOPPED`; hook `DENY` khi chờ 422; gửi thử đúng một lần trước khi cấp vé |
| VD-53 | U | `INVALID`, bấm *Ghi danh*, BE theo từng hàng của bảng khoản 4; thêm ca `R` thiếu binding | đúng bảng; hàng đầu: tệp có `ACTIVE`, `epoch` mới, `kindConfirmed = true`, hook có đủ điều kiện thì `ALLOW` ngay sau đó |
| VD-54 | U | cùng `R`, BE cho cả ba; chọn chỉ Codex, ghi danh; gỡ ghi danh; người khác ghi danh; **không** chọn lại lần nào | tệp lựa chọn còn sau mỗi bước, màn hình luôn chỉ Codex; vé sau hai lần ghi danh chỉ có `codex`; sau khi gỡ thì cổng `DENY` |
| VD-55 | U | vùng làm việc cao 728, 816, 1040; mở cửa sổ thật; cuộn bằng chuột; chuyển bằng `Tab` tới nút đang khuất | khung ngoài nằm trong vùng làm việc; ở cuối thanh cuộn thấy đủ bốn dòng quyền và nút Codex; nền ô dịch cùng nút |
| VD-56 | U | mở app khi nhóm đủ điều kiện; trả lời bằng cách bấm nút của hộp (`WM_COMMAND`): *Có*, *Không*, *Để sau*, đóng hộp; trả lời `STARTUP` ở menu khay khi hộp đang mở | tác dụng đúng bảng §10.1 khoản 1; *Để sau* và đóng hộp không ghi gì; trả lời ở menu ⟹ hộp đóng, nhóm sau được hỏi |
| VD-57 | U | đã trả lời hết, ghi danh lần mới | các nhóm đủ điều kiện được hỏi lại trong cùng lần mở app; ô mã trống |
| VD-58 | U | GET phiên đang treo; (a) bấm nút *Gỡ ghi danh* **trên cửa sổ thật** hai lần; (b) tín hiệu dừng tới lúc đang chờ; (c) tín hiệu dừng tới khi GET vừa xong mà app chưa nhận kết quả | (a) trước lần bấm đầu, hai nút và nút trả lời đều bật; trong lúc chờ không có lượt chuẩn bị, đăng nhập, hook, telemetry hay yêu cầu mới nào chạy; gỡ đúng một lần sau khi GET xong; (b), (c) app thoát, không gỡ |
| VD-59 | U | mở app ở `STOPPED`, `REVOKED`, `INVALID`, `AWAITING_ACKNOWLEDGEMENT`; ghi danh khi mất mạng; đĩa đầy; không đọc được credential; không xóa được credential khi gỡ | mỗi ca một câu tiếng Việt đúng lý do; ca cuối hiện câu gỡ dở; test duyệt mọi mã của cổng, ghi danh, `SETUP_ERRORS` đều có câu |
| VD-60 | U | `be-enroll`, `be-forget` khi credential không đọc được / không xóa được / đĩa đầy | JSON, mã 2; đầu ra không có đường dẫn hay traceback |
| VD-61 | U | dùng **hàm gỡ hook và telemetry thật**, hồ sơ giả, đang giữ khóa `.Uninstall`: (a) chưa mở app lần nào; (b) lần trước lỗi ở bước `files`, `R` đã mất; (b2) như (b), `B` mặc định đang thuộc bản cài khác; (c) chưa ghi danh, đã xem báo cáo mẫu; (d) như (c), thêm một báo cáo thật; (e) người dùng tự xóa `R` khi hook và statusLine còn trong cấu hình; (f) như (e) nhưng hook do Python khác cài, `--previous` hỏng | (a), (b), (b2), (c) `ok`; (b2) credential của bản kia còn nguyên; (d) `credential_failed`, không đổi gì; (e) hook mất, statusLine cũ trở lại; (f) cấu hình giữ nguyên, có cảnh báo `hooks_left`. Gọi riêng từng hàm gỡ khi thiếu `R` ⟹ `R` không được tạo lại |
| VD-62 | U | OTel: sai token, khai độ dài mà không gửi thân; gửi nhỏ giọt từng byte; sai token có gửi thân nhỏ | đều nhận 401 trước khi bên nhận đọc thân; giữ kết nối không quá 1 giây; ca cuối thân được đọc hết, bên gửi không gặp lỗi ngắt kết nối |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-38 | vé mang `allowedTools` của BE, không giao với lựa chọn / `check_cached` không so tập hiệu lực với vé | VD-49 (a) / (c) |
| MUT-39 | đọc `.blocked` không đổi `state` / không đổi `epoch` / không đặt lại `kindConfirmed` / mất mạng cũng đổi tên thành `.blocked` / xóa credential trước khi ghi trạng thái | VD-50 (a) / (e) / (d) / VD-51 / VD-50b |
| MUT-40 | chỉ đặt lại `kindConfirmed` ở `INVALID` → `ACTIVE` | VD-52 |
| MUT-41 | ghi danh khi `INVALID` không gọi `verify_now()` | VD-53 |
| MUT-42 | bỏ `desktop-agents.json` khỏi danh sách giữ | VD-54 |
| MUT-43 | bỏ giới hạn chiều cao / bỏ cuộn / nền ô không dịch theo | VD-55 |
| MUT-44 | kiểm nền khóa hai nút / có thao tác chờ mà các nhịp khác vẫn chạy / bỏ qua tín hiệu dừng | VD-58 (a) / (a) / (b), (c) |
| MUT-45 | gỡ hook gọi `claim_runtime` / tệp mẫu là dữ liệu / mọi `usage-report-*` không là dữ liệu | VD-61 (a) / (c) / (d) |
| MUT-47 | thiếu `R` thì vẫn tạo `R` / không khôi phục statusLine từ `--previous` / không xét `runtimes` khi `B` thuộc bản khác | VD-61 gọi riêng / (e) / (b2) |
| MUT-46 | `forget_device` không xóa `.blocked` / gỡ cài đặt bỏ qua credential của chính mình còn ở `B` mặc định / nhịp 5 phút hỏi cả `INVALID` / dòng chưa đủ điều kiện vẫn nhận `WM_COMMAND` / không xóa ô mã sau ghi danh / `may_record` bỏ so `enrollmentId` với trạng thái ở `B` | mỗi đột biến một test riêng; hiện cả sáu đều **lọt**. Test nhịp 5 phút phải đợi luồng nền xong rồi mới kết luận; test xóa `.blocked` phải dựng ca tệp này còn tới bước xóa cuối (ghi `CLOSED` lỗi) |

### 10.4. Làn T, lượt sửa R3

Khác chữ với §3, §10.1 hoặc §10.3 thì theo mục này.

**Quyền thu**

1. **Đã bấm gỡ thì không tự thu lại (B-01, thay cách xử lý GAP-17).** Không thêm loại tệp mới. `close_enrollment` không ghi được `CLOSED` ⟹ làm hai việc trong **cùng** lần giữ `state.lock`: đổi tên tệp trạng thái thành `.blocked` (đã là `.blocked` thì giữ), rồi **xóa tệp credential và tệp tiến độ gửi** (`be_credential.forget`). Xóa tệp không cần chỗ trống.
   - Mất credential thì mọi cổng hiện có đã trả `not_enrolled`, nhịp kiểm không có gì để hỏi BE, và ghi danh đi từ bước 2 với mã mới. Bản cài R2 khác dùng chung thư mục trạng thái cũng bị chặn theo.
   - Còn tệp trạng thái khác `CLOSED`, cùng `enrollmentId` với binding, mà credential **vắng** ⟹ màn hình hiện _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._ Bấm _Gỡ_ lần nữa, hoặc gỡ cài đặt, phải đi hết được.
   - Đổi tên được mà xóa credential lỗi ⟹ báo `state_write_failed`; tiến trình app nhớ yêu cầu gỡ, không kiểm và không thu cho tới khi gỡ xong hoặc app tắt.
   - Cả đổi tên lẫn xóa đều lỗi ⟹ như trên, kèm câu _Chưa khóa được việc thu trên máy này. Hãy thoát ứng dụng và báo IT._ Không coi là đã đóng.
2. **Nói thật khi mã vừa nhập chưa dùng (B-02).** Ghi danh đi vào nhánh _chạy tiếp bước 5_ (§10.3 khoản 3) là hoàn tất lần ghi danh **trước đó**, không gửi mã. Xong thì kết quả vẫn là `enrolled`, thêm `resumed: true`; app **giữ** ô mã và hiện _Đã hoàn tất lần ghi danh trước đó trên máy này. Muốn đổi người dùng thì bấm Gỡ ghi danh trước._ CLI in cùng trường `resumed`. Không cần phân biệt lần trước dở ở bước nào.
3. **Câu trả lời cấm khi không đọc được credential (B-08).** `REVOKED`, `STOPPED`, `AWAITING_ACKNOWLEDGEMENT` từ BE, `epoch` lúc hỏi còn khớp, mà lúc áp thì đọc credential ra đúng lỗi `credential_unreadable` ⟹ vẫn ghi trạng thái cấm. `epoch` là giá trị ngẫu nhiên, đổi ở mọi lần ghi danh, nên khớp `epoch` là cùng lần ghi danh. Mọi nơi gọi `apply_session` phải truyền `epoch` **chụp lúc gửi**; bỏ cách lấy `epoch` hiện tại khi thiếu ở `be_uploader.py`. Credential vắng, hoặc đọc được mà token khác ⟹ bỏ câu trả lời như cũ. `ACTIVE` luôn đòi token khớp.
4. **Xóa nốt credential đã bị thu hồi (B-07).** Trạng thái `REVOKED` mà tệp credential cùng `enrollmentId` còn, hoặc không đọc được ⟹ app thử `be_credential.forget` (cả credential và tiến độ gửi, như hiện nay) dưới `state.lock` lúc mở app và ở nhịp 5 phút, không gọi mạng.
5. **Lượt lịch thu đủ công cụ của vé (B-11).** `scheduled-run` dùng **cùng hàm** chuẩn bị cấu hình với app khay, với danh sách công cụ là `allowed_tools` của vé: công cụ có trong vé mà cấu hình chưa có nguồn nào ⟹ thêm nguồn mặc định cho lượt đó; nguồn đang ghi rõ thì giữ, kể cả phạm vi hẹp; không bao giờ thêm nguồn ngoài vé. Muốn không thu một công cụ thì **bỏ chọn công cụ**, không phải xóa nguồn trong tệp.

**Màn hình**

6. **Menu khay khi có thao tác chờ (B-04).** `command()` chặn như `panel_action`: chỉ còn _Dashboard điều khiển_, _Mở thư mục nhật ký_, _Thoát_ và mã lỗi nội bộ 8. Mục khác không làm gì.
7. **Trả lời _Không_ thì gỡ một lần (B-03).** App chỉ thử gỡ lại khi mục **của bản cài này còn thật** trong cấu hình: hook là `hooks.json` còn định nghĩa của app, hoặc statusLine trỏ tới bản cài này; telemetry là còn tệp đánh dấu cài. Sự tồn tại của `antigravity-invocation-install.json` không phải bằng chứng, vì gỡ xong tệp này vẫn được ghi. Sau mỗi lần thử, dù được hay không, lần sau cách ít nhất 10 giây. Hai hàm gỡ nhận thêm thời gian chờ khóa; đường này truyền 0,5 giây, các nơi khác giữ 10 giây. Khóa bận ⟹ coi là chưa gỡ được, thử lại sau (B-19).
8. **Hộp hỏi không nhấp nháy (B-05).** Hộp chỉ đóng khi nhóm đã được trả lời, không còn đủ điều kiện, hoặc bị hủy. App đang bận ⟹ giữ hộp, khóa nút. `Tab`, `Shift+Tab`, `Enter`, `Esc` dùng được trong hộp; `Esc` = _Để sau_ hoặc _Giữ lại_ (B-18).
9. **Câu trạng thái không bị kẹt (B-06).** Câu kết quả của một thao tác hết hiệu lực khi `enrollmentId` hoặc `state` đổi, hoặc khi việc nó nói tới đã xong (_Chưa gỡ được hook…_ mất đi sau khi gỡ được) ⟹ ô hiện lại câu theo trạng thái thật.
10. **Cửa sổ theo màn hình hiện tại (B-09).** Tính lại chiều cao, vị trí và thanh cuộn khi hiện cửa sổ, khi độ phân giải hoặc vùng làm việc đổi (`WM_DISPLAYCHANGE`, `WM_SETTINGCHANGE`) và khi kéo xong sang màn hình khác (`WM_EXITSIZEMOVE`). Dùng chung một hàm tính lại.
11. **Vừa ghi danh xong thì kiểm CLI ngay (B-12):** đặt `needs_setup`, không chờ lượt 15 phút.
12. **Đĩa đầy khi trả lời (B-13).** Không lưu được câu trả lời ⟹ hiện `state_write_failed`, coi như chưa hỏi, không chạy tác dụng phụ.
13. **Chữ (B-17).** Thêm câu cho `hooks_uninstall_failed`, `collector_launch_failed`, `invalid_report_result`. Dòng quyền dài hơn ô ⟹ xuống dòng hoặc rút gọn, không bị cắt giữa chữ.

**Lệnh và bộ gỡ**

14. **Có `R` nhưng thiếu tệp đánh dấu cài (B-10)** (người dùng xóa `R` rồi mở lại app): xử lý như _thiếu `R`_ ở §10.3 khoản 14. Áp cho mọi đường gỡ: bộ gỡ, lệnh gọi trực tiếp, và `wipe_runtime` (hiện bỏ qua khi thiếu tệp đánh dấu).
    - Hook, statusLine: trỏ thư mục cài **khác** ⟹ không đụng, không cảnh báo; trỏ thư mục này và khớp định nghĩa ⟹ gỡ; trỏ thư mục này mà không khớp ⟹ để nguyên, `hooks_left`.
    - Telemetry: mất thông tin khôi phục nên không sửa cấu hình Claude; còn trỏ localhost ⟹ `telemetry_left`. Không biết chắc là của bản nào nên câu cảnh báo chỉ nhắc kiểm tra lại.
15. **`setup.ps1` (B-15).** Chỉ bấm `Enter` là chưa trả lời: không ghi gì, không gỡ gì. Trả lời _không_ mà gỡ lỗi ⟹ câu trả lời đã lưu, in cảnh báo và đi tiếp, không dừng cả bộ cài.
16. **JSON lỗi (B-16).** `wipe_incomplete` ở `be-enroll`, `be-forget` chỉ in tên (`.runtime`), không in đường dẫn.

**Test**

17. **Chốt an toàn cho bộ test.** Trong lúc review, một script gọi hàm cài telemetry đã ghi vào `settings.json` **thật** của Claude Code, vì app tìm hồ sơ bằng API Windows chứ không theo `USERPROFILE`. Thêm chốt dùng chung trong `tests/`: trong lúc chạy test, `context.windows_profile_dir` trả thư mục tạm, và `CLAUDE_CONFIG_DIR` trỏ vào đó; đường nào tính ra hồ sơ thật ⟹ test lỗi ngay. Hiện ba test đang chạm hồ sơ thật (chỉ đọc): `test_VD_40_…`, `test_VD_44_real_report_…`, `test_cli_never_executes_gemini_…`.
18. **Hàm giả phải cư xử như hàm thật.** VD-56 thay hàm gỡ bằng hàm giả _xóa_ tệp đánh dấu, trong khi hàm thật _ghi lại_ tệp đó, nên B-03 không lộ. Dùng hàm gỡ thật trên hồ sơ tạm.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-63 | U | hook đang cài; mọi lần **ghi** tệp lỗi hết chỗ, xóa và đổi tên vẫn được; bấm nút _Gỡ ghi danh_ thật (hàm gỡ hook thật, nên dừng giữa chừng); sau đó ghi được lại. Mỗi ca dựng riêng: (a) nhịp 5 phút, BE sẵn sàng trả `ACTIVE`; (b) `scheduled-run`, và hook ở tiến trình khác; (c) mở lại app; (d) bấm _Gỡ_ lần nữa; (e) người khác nhập mã mới; (f) như (a) nhưng trước đó đã là `.blocked`; (g) gỡ cài đặt; (h) xóa credential cũng lỗi | ngay sau lần bấm: credential và tiến độ gửi không còn. (a), (b), (f) `DENY`, không gọi `GET /device-session`; (c) _Chưa gỡ xong…_; (d) sạch, không còn tệp nào trong thư mục trạng thái trừ tệp khóa; (e) có `POST /device-enrollments` với mã mới, `enrollmentId` mới, cổng cấp vé cho người mới, `.blocked` không còn; (g) `ok`; (h) `state_write_failed`, app không kiểm, không thu cho tới khi tắt |
| VD-64 | U | (a) `.blocked` do BE dừng lúc đĩa đầy, nay BE trả `ACTIVE`; nhập `MA-MOI`, bấm _Ghi danh_; (b) lần ghi danh trước dở sau GET, trước 422 (`ACTIVE`, `kindConfirmed = false`), bấm _Ghi danh_ | cả hai: `enrolled`, `resumed = true`, không `POST /device-enrollments`, `enrollmentId` cũ, ô mã còn nguyên, câu ở khoản 2 |
| VD-65 | U | hook đang `ALLOW`; **sau khi** GET đã gửi, tệp credential bị giữ không cho đọc; BE trả (a) `STOPPED`, (b) `DEVICE.CREDENTIAL_REVOKED` và lần xóa đầu cũng lỗi, (c) `ACTIVE`; (d) như (a) nhưng trong lúc chờ đã có lần ghi danh mới (`epoch` khác) | (a), (b) trạng thái cấm được ghi, hook `DENY` cả sau khi tệp đọc lại được; (b) credential mất ở nhịp 5 phút sau, không phát sinh GET; (c), (d) trạng thái và `epoch` không đổi |
| VD-66 | U | GET phiên đang treo, bấm _Gỡ ghi danh_ trên cửa sổ, rồi chọn _Cập nhật ngay_ và _Khởi động cùng Windows_ ở menu khay | không lượt chuẩn bị nào chạy, không ghi câu trả lời; GET xong thì gỡ đúng một lần |
| VD-67 | U | hook cài thật trên hồ sơ tạm; bấm _Không_; chạy 30 nhịp, đồng hồ điều khiển được, tiến quá 10 giây; (b) khóa cài đặt đang bị giữ lúc bấm, nhả ở giây 15 | hàm gỡ chạy đúng một lần, tệp đánh dấu **vẫn còn**, `hooks.json` sạch, statusLine cũ trở lại; (b) lần bấm và mỗi nhịp không quá 1 giây, lần thử đầu tiên sau giây 15 gỡ được |
| VD-68 | U | hộp hỏi đang mở; app bận rồi rảnh ba lần; `Tab`, `Esc` trong hộp | cùng một cửa sổ (`hwnd` không đổi), nút khóa khi bận; `Tab` chuyển nút; `Esc` = _Để sau_ |
| VD-69 | U | mở cửa sổ ở vùng 1040; vùng còn 728; bốn ca riêng: gửi `WM_SETTINGCHANGE`, gửi `WM_DISPLAYCHANGE`, gửi `WM_EXITSIZEMOVE`, ẩn rồi hiện lại; thêm một màn hình có tọa độ âm; cuộn hết | cửa sổ nằm trong vùng mới, thấy đủ bốn dòng quyền và nút Codex |
| VD-70 | U | (a) vừa ghi danh, BE trả `STOPPED` ở nhịp sau; (b) gỡ hook lỗi rồi gỡ được; (c) đĩa đầy khi bấm _Không_; (d) vừa ghi danh xong | (a), (b) câu cũ mất; (c) hiện lỗi ghi, nhóm được hỏi lại; (d) lượt kiểm CLI chạy ngay |
| VD-71 | U | hook, statusLine, telemetry đã cài; xóa `R`; mở lại app (`R` mới, không tệp đánh dấu); gỡ cài đặt | hook mất, statusLine cũ trở lại, `telemetry_left` có trong kết quả của bộ gỡ. Hai ca riêng, không cài telemetry: `hooks.json` có mục của bản cài khác ⟹ giữ nguyên, không cảnh báo; mục trỏ bản này nhưng do venv khác cài ⟹ giữ nguyên, `hooks_left`. Chạy qua bộ gỡ và qua `wipe_runtime` |
| VD-72 | U | lần đầu chỉ chọn Codex, `local-report.json` chỉ có Codex; chọn thêm Claude, có kho Claude giả; `scheduled-run`; sau đó bỏ chọn Claude; (b) nguồn Codex trong tệp có phạm vi hẹp | lượt đầu mở kho cả hai và gửi cả hai; lượt sau chỉ Codex; (b) phạm vi hẹp được giữ |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-48 | ghi `CLOSED` lỗi mà không xóa credential (như R2) / đang `.blocked` thì không xóa credential / xóa credential lỗi mà báo **gỡ xong** | VD-63 (a) / (f) / (h) |
| MUT-49 | chạy tiếp bước 5 không báo `resumed` / xóa ô mã | VD-64 (a) |
| MUT-50 | không đọc được credential thì bỏ câu trả lời cấm / áp cả `ACTIVE` / không xóa lại ở nhịp sau / lấy `epoch` hiện tại thay vì lúc gửi | VD-65 (a) / (c) / (b) / (d) |
| MUT-51 | menu khay không bị chặn | VD-66 |
| MUT-52 | xét còn hook bằng tệp đánh dấu | VD-67 |
| MUT-53 | bận thì đóng hộp | VD-68 |
| MUT-54 | bỏ từng đường trong bốn đường tính lại vùng làm việc | VD-69, ca tương ứng |
| MUT-55 | không đặt `needs_setup` / câu thao tác không hết hiệu lực | VD-70 (d) / (a), (b) |
| MUT-56 | có `R` thiếu đánh dấu thì báo thành công / lượt lịch không thêm nguồn | VD-71 / VD-72 |
| MUT-57 | các đột biến **đã lọt** ở lượt review này, mỗi cái một test: gỡ hook, gỡ telemetry không kiểm chủ `R`; ca (b2) bỏ so `enrollmentId`, bỏ điều kiện còn bản cài khác; grant không thu hẹp danh sách công cụ của lô gửi; `INVALID` → 403 `STOPPED` giữ `kindConfirmed`; `panel_action` chạy khi có thao tác chờ; ghi `ACTIVE` lỗi cũng đổi tên `.blocked`; ghi danh `INVALID` không đòi `R` trong `runtimes`; kết quả của `enrollmentId` khác vẫn được áp; báo cáo mẫu ở thư mục khác `reports/`; bộ gỡ ghi dấu tắt telemetry; mở lại app không thử gỡ hook, telemetry còn sót; `Tab` ngược lên không cuộn; `state_busy` khi lưu lựa chọn không báo | mỗi cái một test riêng. Test MUT-46 (1) phải dựng `.blocked` thật còn tới lần xóa cuối, vì cách cũ (ghi `CLOSED` lỗi) nay đi đường khác |

### 10.5. Làn T, lượt sửa R4

Khác chữ với các mục trước thì theo mục này.

**Quyền thu**

1. **Gỡ mà đĩa đầy thì đóng bằng cách đổi tên (thay khoản 1 của §10.4; kỳ vọng của VD-63 theo VD-73, VD-74).** `close_enrollment` không ghi được `CLOSED` ⟹ trong cùng lần giữ `state.lock`, đổi tên tệp trạng thái (tệp thường; không có thì `.blocked`) thành **`collection-state.closed.json`**. Đổi tên cũng lỗi ⟹ thử xóa ngay credential và tệp tiến độ gửi trong lần giữ khóa đó, rồi xét theo bảng ở khoản 2.
   - **Dấu đóng thắng mọi tệp khác cùng `enrollmentId`.** `read_state(allow_blocked=True)` đọc `.closed` trước: cùng `enrollmentId` với tệp thường hoặc `.blocked`, hay chỉ có mình nó ⟹ trả `CLOSED`, giữ `enrollmentId` và `runtimes`, `epoch` = bản cũ + `-closed`. Khác `enrollmentId` ⟹ là dấu cũ, bỏ qua.
   - **Có `.closed` mà đọc hoặc kiểm lược đồ lỗi** ⟹ mọi cổng từ chối, kể cả khi còn tệp thường hoặc `.blocked`. Đây là _dấu đóng hỏng_, khác với _chưa từng có trạng thái_: không gọi BE để kiểm phiên, không nâng cấp token cũ, không ghi đè dấu. Đọc lại được thì theo luật trên. Có hai lối ra:
     - **Nhập mã mới luôn được**, kể cả khi bản này không có binding hay các tệp lệch nhau: đi bước 2 như `CLOSED`, không thử lại lần ghi danh cũ. Hủy yêu cầu, vé của mọi `enrollmentId` còn đọc được; dọn hết thư mục trạng thái; bước 3 ghi lần ghi danh mới rồi mới xóa `.closed`. Thư mục này của riêng một tài khoản Windows, và mã mới do IT cấp.
     - **Bấm _Gỡ_:** dưới `state.lock`, lấy các `enrollmentId` còn đọc được từ tệp thường, `.blocked`, credential, rồi theo bốn ca dưới.
     - Cùng một ID, trùng binding ⟹ dọn theo thứ tự dưới.
     - Cùng một ID nhưng **khác** binding, hoặc bản này không có binding ⟹ chỉ dọn `R` của bản này, giữ nguyên thư mục trạng thái.
     - Các ID khác nhau ⟹ giữ nguyên thư mục trạng thái, báo `state_write_failed`.
     - Không còn ID nào ⟹ dùng ID của binding hợp lệ đang trỏ đúng thư mục này.
   - **Đường nhanh cũng xét dấu đóng.** `check_cached`, `may_record`, `verify_now`, `apply_session`, `confirm_credential_kind`: có `.closed` cùng `enrollmentId`, hoặc dấu đóng hỏng ⟹ từ chối, không ghi lại, không gọi BE.
   - **Ghi bảo trì giữ nguyên dấu đóng** (thêm, bớt `runtimes`; tăng `askSeq`). Chỉ bước 3 của lần ghi danh **mới**, đang giữ `state.lock`, và bước xóa cuối của lần gỡ đúng `enrollmentId` mới được xóa `.closed`. Gỡ xong thì cả ba tên tệp đều mất, chỉ còn tệp khóa.
   - **Ba bước khi gỡ:** (1) dưới `state.lock`, ghi `CLOSED` hoặc đổi tên thành `.closed`; (2) **nhả** `state.lock`, rồi gọi `cancel_enrollment(enrollmentId)` ở broker; (3) lấy lại `state.lock` để dọn. Không gọi broker khi đang giữ `state.lock`: broker giữ khóa của nó rồi mới xin `state.lock`, nên làm ngược thứ tự sẽ khóa chéo.
   - **Thứ tự dọn, kể cả khi lần gỡ bắt đầu lúc đã có `.closed`:** kiểm lại `enrollmentId` (nay đã là lần ghi danh khác ⟹ dừng dọn), rồi credential → tệp tiến độ gửi → `.blocked` → tệp thường → `.closed` **sau cùng**. Bước nào lỗi thì vẫn thử các bước khác nhưng giữ `.closed`, báo `state_write_failed`. Chính `.closed` không xóa được ⟹ cũng báo `state_write_failed`; lần ghi danh vẫn đã đóng.
   - **Vé của lần ghi danh cũ mất hiệu lực ngay khi đóng,** kể cả khi dọn lỗi. `consume` chỉ duyệt vé khi `enrollment_id` trong vé còn trùng lần ghi danh đang hiệu lực; vé không có `enrollment_id` giữ luật cũ.
   - **Token cũ chưa có `enrollment_id`:** `needs_rebind`, `rebind_if_needed` xét dấu đóng **trước** nhánh nâng cấp, và xét lại dưới `state.lock` trước khi ghi. Đã đóng ⟹ không nâng cấp, không gọi BE.
   - **`be-session`** chọn nhánh **dưới `state.lock`**, trước mọi GET, ở cả hai lối GET của `read_session`: `CLOSED` hoặc dấu đóng hỏng ⟹ `enrollment_closed`, kể cả khi credential đọc lỗi; khóa bận ⟹ `state_busy`. Không có trạng thái: credential **có** `enrollment_id` ⟹ `not_enrolled`; token cũ chưa có `enrollment_id` và không có tệp nào trong ba tên ⟹ giữ nhánh cũ.
   - **Ghi danh khi đã đóng** đi bước 2, xét `CLOSED` **trước** lỗi đọc credential. Bước 2 thử xóa credential cũ; vẫn bị giữ ⟹ `state_write_failed`, không gọi BE.
   - Đổi tên được là **đã đóng**, kể cả khi xóa credential lỗi. Xóa lỗi ⟹ báo `state_write_failed`; bấm _Gỡ_ lần nữa phải đi hết được.
   - `.blocked` do bản R3 để lại xử lý như `.blocked` do BE dừng: R3 chưa phát hành. Chỉ hỗ trợ dùng chung thư mục trạng thái giữa các bản có mã R4 trở đi.
2. **Cờ nhớ yêu cầu gỡ: ba kết quả của một lần gỡ.**

   | Kết quả | Cờ | Màn hình |
   | --- | --- | --- |
   | Ghi được `CLOSED`, hoặc đổi tên được | tắt | theo khoản 1, 3; việc dọn sau đó lỗi thì báo như nay |
   | Đổi tên lỗi, xóa credential được | tắt; cổng đã trả `not_enrolled`; vẫn hủy yêu cầu và vé ở broker như khoản 1 | `state_write_failed` |
   | Đổi tên lỗi, credential còn | **bật** | _Chưa khóa được việc thu trên máy này. Hãy thoát ứng dụng và báo IT._ |

   Cờ bật ⟹ đóng bộ nhận telemetry; hủy yêu cầu và vé đang chờ ở broker, từ chối yêu cầu và vé mới; `tick()` chỉ xét tín hiệu dừng, lệnh _mở cửa sổ_ rồi vẽ màn hình. Lệnh `show` từ broker vẫn mở được cửa sổ: lấy riêng lệnh này, không lấy yêu cầu thu nào khỏi hàng đợi. Panel, hộp hỏi và menu khay chỉ còn: mở cửa sổ, mở thư mục nhật ký, _Gỡ ghi danh_, thoát. Bấm _Ghi danh_ ⟹ không gọi BE, hiện _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._ Lần gỡ sau đóng được ⟹ xóa cờ, mọi việc chạy lại.

   Cờ chỉ giữ được trong phiên app này. Hook và lượt lịch ở tiến trình khác vẫn thu cho tới khi đóng được, nên câu trên màn hình là **chưa khóa được**, không được nói đã dừng.
3. **Binding còn trỏ đúng `enrollmentId` mà trạng thái là `CLOSED`** ⟹ màn hình hiện _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._
4. **Thiếu tệp đánh dấu thì không được chặn (AG-05).** Gỡ hook hoặc telemetry khi **thiếu** tệp đánh dấu cài mà lỗi ở bất kỳ bước nào của việc xác định đường dẫn, đọc hay hiểu cấu hình (JSON hỏng, có chú thích, đường dẫn là liên kết) ⟹ cảnh báo `hooks_left` hoặc `telemetry_left`, ghi danh và gỡ vẫn đi tiếp. Hook và `statusLine` xét **riêng**: một tệp hỏng thì giữ nguyên tệp đó, tệp kia vẫn dọn. Không đổi: **có** tệp đánh dấu mà đọc lỗi, tệp chủ `R` sai, khóa bận ⟹ lỗi như nay.
   - Mọi đường gọi phải chuyển cảnh báo tới người dùng, kể cả khi mã thoát là 0: app khay, `setup.ps1`, bộ gỡ, CLI, và nhánh chỉ dọn `R` khi binding không khớp. `R` đã mất vẫn chạy bước tìm hook theo §10.3 khoản 14.
5. **Gỡ mà không sửa cấu hình thì không tạo tệp đánh dấu cài (AG-06, AG-14).** Tính theo hai tệp cấu hình của Antigravity, tệp đánh dấu là `antigravity-invocation-install.json`. Tệp ghi nhớ đã tắt telemetry (`claude-telemetry-disabled.json`) giữ luật cũ. Có tệp đánh dấu mà mục cùng bản không khớp định nghĩa ⟹ giữ mục, giữ thông tin khôi phục trong tệp đánh dấu, trả `hooks_left`.
6. **Nguồn ghi rõ thì không bao giờ bị thay bằng cả kho (AG-11, làm rõ §10.4 khoản 5).** _Đã có nguồn_ xét trên cấu hình **gốc**, trước khi lọc. Bỏ nguồn không hợp lệ, giữ nguồn hợp lệ; chỉ thêm kho mặc định cho công cụ mà cấu hình gốc **không khai nguồn nào**. Mọi nguồn của một công cụ bị loại ⟹ lượt này không đọc lịch sử của công cụ đó, ghi `source_outside_store` vào nhật ký của app (lượt lịch cũng ghi vào tệp đó). Áp cho cả app khay và lượt lịch.
   - Đây là đổi hành vi có chủ đích: máy khai nguồn ngoài kho đang được app khay thu bằng kho mặc định sẽ thôi được thu, cho tới khi xóa nguồn đó.
   - Ngoại lệ duy nhất là khai báo Antigravity đời cũ: `scope = profile`, `store` là `agy-app` hoặc `agy-ide`, `experimental = true`, `days` 1–31, `max_files` 1–5000. Đổi sang `agy-cli` bằng `complete_agy_profile_sources` **trước** bước lọc, giữ `days` và `max_files` nhỏ nhất như hàm đó đang làm. Không đủ điều kiện ⟹ là nguồn bị loại, không thêm kho mặc định.
   - `source_outside_store` chỉ ghi khi `root` nằm ngoài kho của công cụ. Nguồn bị loại vì công cụ không được phép giữ mã `source_not_allowed`.
   - Kiểm trạng thái là việc riêng: `status_providers` gồm mọi công cụ của lượt, tức là vé **sau khi** thu hẹp theo grant và lựa chọn công cụ; không mở lại công cụ ngoài lượt.

**Màn hình**

7. **Một cửa cho câu trạng thái (AG-01, AG-02).** Mọi chỗ đặt câu ở ô ghi danh đi qua cùng một hàm, gọi **sau khi** trạng thái đã đổi; hàm nhớ (`enrollmentId`, `state`) lúc đó. Câu chỉ mất khi cặp này đổi **sau đó**, hoặc việc nó nói đã xong. Không còn chỗ gán thẳng.
8. **Còn hook, statusLine của bản này (AG-03, AG-04, AG-10; thay chữ ở §10.4 khoản 7).** Đọc đúng chỗ bộ cài ghi: `statusLine` ở **cấp 1** của `antigravity-cli/settings.json`; đọc cả tệp có BOM. Mục trong `hooks.json` chỉ tính khi lệnh của nó trỏ **thư mục cài này**.
   - Bộ dò và bộ gỡ dùng **chung một hàm** nhận diện: tách lệnh bằng `command_parts` (gồm dạng PowerShell mã hóa), dạng cũ bằng quy tắc nháy kép của `subprocess.list2cmdline`. Lệnh hook có `--event <tên>`, lệnh `statusLine` có thể có `--previous <giá trị>`. Dò chỉ để biết _còn hay không_; bộ gỡ vẫn so **toàn bộ định nghĩa** trước khi xóa như nay; chỉ so **tệp script hook hoặc tệp EXE** của app, không so Python hay `--previous`.
   - Trỏ thư mục này = nằm trong thư mục, so theo từng đoạn đường dẫn, không phân biệt hoa thường (`App` không khớp `App2`).
   - Ba kết quả: có, không, _không xác định được_ (đọc lỗi). Chỉ _có_ mới thử gỡ lại.
   - Bộ gỡ trả `hooks_left` ⟹ hiện câu cảnh báo, không thử lại nữa trong phiên app đó. Khóa bận ⟹ vẫn thử lại sau ít nhất 10 giây.
9. **`Enter` khi không nút nào đang được chọn thì không làm gì (AG-09).** Chỉ nút đang được chọn mới nhận `Enter`.
10. **Cửa sổ đang thu nhỏ (AG-13).** `show()` khôi phục cửa sổ trước rồi mới tính lại vùng; không tính lại khi cửa sổ đang thu nhỏ.

**Test**

11. **Dữ liệu giả đúng cấu trúc thật.** Hồ sơ giả của hook dựng bằng **bộ cài thật** trên hồ sơ tạm, không gõ tay; sửa VD-67, VD-71, VD-56 (`statusLine` cấp 1, mục hook cấp 1). MUT-57 (1), (2) dùng tệp chủ `R` đúng lược đồ (`schema`, `ownerKey` của người khác). VD-72 (b) dùng nguồn đúng lược đồ `load_report_config` nhận: `provider`, `root`, `since`, `until`, không `scope`, `root` là một thư mục `.codex/sessions/YYYY/MM/DD`, chạy qua loader và bộ thu.
12. **Chốt hồ sơ thật phủ mọi cách chạy.** Phần chốt nằm ở một module riêng trong `tests/`; mọi tệp test nhập module đó ở dòng nhập đầu tiên, và một test kiểm không tệp nào thiếu. Chạy `python -m unittest test_x` với `PYTHONPATH=tests` cũng có chốt. Chốt đặt thêm `USERPROFILE`, `HOME`, `LOCALAPPDATA`, `APPDATA` sang thư mục tạm, để `Path.home()` và tiến trình con không ra hồ sơ thật; bỏ `CLAUDE_CONFIG_DIR`, `CODEX_HOME` của máy khỏi môi trường test, hoặc trỏ vào thư mục tạm. Một test chạy trực tiếp và một test chạy tiến trình con (có bản EXE thì thêm EXE) kiểm đường dẫn đích thật sự nằm trong thư mục tạm, kể cả đường lấy thư mục người dùng bằng Windows API.
13. **Vòng tin nhắn thật.** Phím trong hộp hỏi kiểm qua vòng lặp của `Win32Tray` bằng `PostMessageW`, không gọi thẳng `IsDialogMessageW`.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-73 | U | đĩa đầy, credential bị chương trình khác giữ (đọc được, không xóa được); bấm _Gỡ_; ghi được lại. Ca riêng: (a) ba nhịp 5 phút, BE sẵn sàng trả `ACTIVE`; (b) `scheduled-run` và cổng hook ở tiến trình khác; (c) thoát và mở lại app; (d) nhập mã của người khác, bấm _Ghi danh_, credential đã được nhả; (e) nhả credential rồi bấm _Gỡ_ lần nữa; (f) như (a) nhưng trước đó đang `.blocked`; (g) cả ba tệp cùng `enrollmentId` cùng tồn tại; (h) credential là token cũ chưa có `enrollment_id`, mở lại app; (i) `be-session` bị chặn ngay trước khi lấy `state.lock`, tiến trình khác tạo `.closed` dưới khóa rồi mới cho chạy tiếp; làm với trạng thái `ACTIVE`, và với token cũ chưa có tệp trạng thái; (k) **tiến trình khác** đã gửi GET, chờ tới khi có `.closed` rồi BE mới trả `ACTIVE`; (l) nhả credential rồi gỡ cài đặt; (m) `.closed` bị cắt cụt, còn tệp thường `ACTIVE`; kiểm cổng, rồi nhả credential và bấm _Gỡ_; (n) đã có `.closed`, bấm _Gỡ_ mà xóa `.blocked` lỗi; (o) vé xin trước khi gỡ, dọn lỗi; (o2) broker còn giữ một vé cũ hợp lệ, đúng `root`, chưa hết hạn, trong khi ID mới đã có hiệu lực; (p) hai thư mục cài R4 dùng chung thư mục trạng thái, một bản gỡ như trên, bản kia bớt `runtimes`; (q) `.closed` hỏng, chỉ còn binding; (r) `.closed` hỏng, credential của ID khác binding, bấm _Gỡ_; (r2) như (r), không bấm _Gỡ_ mà nhập mã mới; (r3) `.closed` hỏng, app vừa giải nén lại nên không có binding, nhập mã mới; (s) chặn `enqueue` ngay trước `_persist`, bấm _Gỡ_, thả `enqueue` khi `cancel_enrollment` đã được gọi. Từ (q) tới (r3) credential không bị giữ. (b) chạy `scheduled-run` và lệnh hook `--event` thật | có `collection-state.closed.json`; trừ (g), (m), (n) thì không còn tệp thường và `.blocked`. (a), (b), (c), (f), (g), (h), (i), (m), (p) `DENY`, không gọi `GET /device-session`; (k) câu trả lời bị bỏ, vẫn đóng; (l) `ok`; (c) hiện _Chưa gỡ xong…_; (d) có `POST /device-enrollments`, `enrollmentId` mới, `ACTIVE`, `.closed` không còn, vé mới qua, vé cũ bị từ chối; (e) thư mục trạng thái chỉ còn tệp khóa; (m) dấu không bị ghi đè, bấm _Gỡ_ thì sạch; (n) `state_write_failed`, `.closed` còn, vẫn `DENY`; (i) cả hai `enrollment_closed`; (o) broker đã hủy vé; (o2) `consume` vé cũ bị từ chối, vé cùng điều kiện mang ID mới thì qua; (p) `.closed` còn nguyên; (q) gỡ sạch, và nhập mã mới cũng được; (r) `R` được dọn, thư mục trạng thái không đổi; (r2), (r3) có `POST /device-enrollments`, ID mới `ACTIVE`, `.closed` không còn; (s) cả hai xong trong 2 giây (gọi broker khi còn giữ `state.lock` thì mất ít nhất 5 giây vì chờ khóa) |
| VD-74 | U | đổi tên **và** xóa đều lỗi; telemetry Claude đang chạy thật trên localhost; gửi thêm một bản ghi; chọn _Cập nhật ngay_ ở menu khay, bấm _OK — chạy lượt này_, trả lời một hộp hỏi. Broker: có sẵn một yêu cầu chờ và một vé hợp lệ từ trước khi bật cờ; sau khi bật thì gửi RPC `request`, `consume` vé cũ, gọi `issue_grant`, rồi RPC `show`. Bấm _Ghi danh_ với mã mới; sau đó mọi thứ ghi được, bấm _Gỡ_ | bản ghi mới không được lưu; không lượt nào chạy, không câu trả lời nào được ghi, không lần chuẩn bị CLI nào khởi động, broker từ chối cả ba, `show` vẫn mở cửa sổ; _Ghi danh_ không gọi BE; _Gỡ_ xong thì cờ mất, ghi danh mới chạy bình thường |
| VD-75 | U | máy chưa từng cài hook, telemetry. Bốn ca riêng: `hooks.json` hỏng; `antigravity-cli/settings.json` có `//`; `.claude/settings.json` thừa dấu phẩy; `.gemini/config` là junction. Mỗi ca: ghi danh mới, và gỡ | đều thành công, kèm cảnh báo tương ứng; các tệp cấu hình không đổi một byte. Cùng bốn ca nhưng **có** tệp đánh dấu ⟹ lỗi như nay. Thêm: `hooks.json` hỏng mà `statusLine` trỏ bản này ⟹ `statusLine` được dọn, `hooks.json` giữ nguyên, có `hooks_left`; `R` đã mất mà hook còn ⟹ hook được dọn. Cảnh báo tới được người dùng dù mã thoát 0, mỗi đường một ca: app khay, `setup.ps1`, CLI, bộ gỡ, nhánh binding không khớp |
| VD-76 | U | (a) đĩa đầy, chưa từng cài hook, bấm _Gỡ_; (b) thiếu tệp đánh dấu, mục hook trỏ bản này nhưng do venv khác cài: bấm _Không_, tiến đồng hồ qua ba mốc 10 giây, rồi gỡ; (c) có tệp đánh dấu, mục cùng bản đã bị sửa tay | (a) _Đã gỡ ghi danh…_; (b) `hooks_left` có ở cả hai lần, không tệp đánh dấu nào được tạo, bộ gỡ không tự chạy lại ở mốc nào (đếm riêng lần người dùng bấm); (c) mục và tệp đánh dấu giữ nguyên, `hooks_left` |
| VD-77 | U | cấu hình có Codex với `root` ngoài kho (đúng lược đồ thô), vé có Codex và Claude; kho Codex mặc định **có dữ liệu**; cấu hình sau lọc đi qua `load_report_config`; chạy `scheduled-run` trực tiếp, `scheduled-run` qua vé của app, và lượt của app khay; (b) Codex có một nguồn ngoài kho và một thư mục ngày hợp lệ trong kho; (c) grant chỉ có Claude; (d) hai ca riêng, vé và grant có Antigravity, kho `agy-cli` có dữ liệu, cấu hình gốc chỉ khai một nguồn `agy-app`: đủ điều kiện, và thiếu `experimental` | cả ba: không mở kho Codex, Claude mở kho mặc định, trạng thái kiểm đủ hai công cụ; nhật ký có `source_outside_store`; (b) chỉ đọc thư mục ngày đó; (c) không đọc lịch sử, không kiểm trạng thái Codex; (d) đọc `agy-cli` với đúng `days`, `max_files`; ca thiếu thì không đọc lịch sử Antigravity; cả hai vẫn kiểm trạng thái Antigravity |
| VD-78 | U | cùng một phiên app: ghi danh ⟹ gỡ; ghi danh ⟹ gỡ có cảnh báo `hooks_left`; ghi danh ⟹ gỡ lỗi; ghi danh: POST thành công, GET mất mạng, rồi nhịp sau `ACTIVE`; đang `STOPPED`, credential còn hợp lệ, cùng ID với trạng thái và binding, `kindConfirmed = true`, bấm _Ghi danh_ (GET lúc bấm vẫn `STOPPED`), nhịp sau BE trả `ACTIVE`. Ngay trước mỗi ca, đặt một câu cũ qua hàm đặt câu với cặp **khác** cặp lúc thao tác kết thúc | lần lượt: _Đã gỡ ghi danh…_; câu đó kèm cảnh báo; đúng câu lỗi gỡ; câu mất mạng biến mất; câu _đã được ghi danh trước đó_ biến mất. Ca `STOPPED` không có POST. Mỗi câu còn nguyên qua 10 nhịp khi cặp chưa đổi, và mất đúng ở nhịp cặp đổi |
| VD-79 | U | cài thật bằng bộ cài trên hồ sơ tạm, đã trả lời _Không_: (a) `hooks.json` sạch, `statusLine` còn trỏ bản này; (a2) ngược lại, chỉ `hooks.json` còn mục của bản này, `statusLine` là của người dùng; mở lại app; (b) chỉ có mục hook của bản cài khác, `statusLine` không trỏ bản nào; (c) hai thư mục `App` và `App2`, gồm ca Python nằm trong `App` chạy script của `App2`; (d) lệnh dạng PowerShell mã hóa, dạng cũ, có `--previous`, dạng EXE, tệp có BOM | (a) gỡ một lần, `statusLine` cũ trở lại; (a2) gỡ một lần, `statusLine` của người dùng giữ nguyên; (b) không lần gỡ nào, mục đó còn nguyên; (c) không nhầm nhau; (d) nhận đúng |
| VD-80 | U | qua vòng tin nhắn thật: hộp hỏi được kích hoạt, không nút nào được chọn, `Enter`; `Tab` tới _Không_, `Enter`; hộp Codex: `Enter` không chọn nút, `Esc` | không ghi câu trả lời; ghi _Không_; không đăng xuất ở cả hai; `Esc` đóng hộp và ghi nhận _Giữ lại_ |
| VD-81 | U | thu nhỏ cửa sổ, vùng làm việc từ 1040 còn 728, `show()` một lần; vùng dò được lúc thu nhỏ khác lúc đã khôi phục | khôi phục chạy trước lần dò vùng; cửa sổ nằm trong vùng mới |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-58 | đổi tên thành `.blocked` như R3 / `.closed` đọc ra trạng thái cũ / không xóa `.closed` khi ghi danh mới / `.blocked` đọc trước `.closed` / nâng cấp token cũ trước khi xét dấu đóng / ghi bảo trì xóa dấu đóng / dấu hỏng thì đọc tệp thường / xóa `.closed` trước các tệp khác / `consume` không so `enrollmentId` / `be-session` chọn nhánh ngoài khóa / dọn lỗi thì không hủy vé / gọi broker khi còn giữ `state.lock` / dấu hỏng thì luôn tin binding / dấu hỏng thì chặn cả mã mới | VD-73 (a) / (c) / (d) / (g) / (h) / (p) / (m) / (n) / (o2) / (i) / (o) / (s) / (r) / (r2), (r3) |
| MUT-59 | cờ làm mất lệnh `show` / cờ không chặn telemetry / không chặn chuẩn bị CLI / không chặn _Ghi danh_ / không xóa khi gỡ xong / menu khay, nút xác nhận thu, hộp hỏi hoặc broker không bị chặn | VD-74 |
| MUT-60 | thiếu tệp đánh dấu mà lỗi đọc vẫn chặn / có tệp đánh dấu mà bỏ qua lỗi đọc | VD-75 |
| MUT-61 | luôn ghi tệp đánh dấu / `hooks_left` vẫn thử lại | VD-76 (a) / (b) |
| MUT-62 | xét _đã có nguồn_ sau khi lọc / `status_providers` lấy từ vé chưa thu hẹp / đổi `agy-app` sau bước lọc | VD-77 / (c) / (d) |
| MUT-63 | một chỗ gán thẳng câu trạng thái ở gỡ / ở ghi danh lỗi | VD-78 |
| MUT-64 | đọc `ui.statusLine` / không nhìn `hooks.json` / không so thư mục cài của mục hook / so chuỗi con / so cả đường dẫn Python | VD-79 (a) / (a2) / (b) / (c) / (c) |
| MUT-65 | `Enter` mặc định là _Có_ / `Esc` ở hộp Codex là đăng xuất / vòng lặp không chuyển phím cho hộp / tính lại vùng trước khi khôi phục | VD-80 / VD-80 / VD-80 / VD-81 |
| MUT-66 | các đột biến **đã lọt** ở lượt review R3, mỗi cái một test: `AWAITING_ACKNOWLEDGEMENT` không tính là câu cấm; credential **vắng** vẫn áp câu cấm; `cleanup_revoked_credential` không so `enrollmentId`; tệp không đọc được thì không xóa; `_apply_be_error` bỏ qua `.blocked`; gỡ telemetry vẫn chờ khóa 10 giây; bỏ khoảng cách 10 giây khi gỡ hook; hộp mở lúc bận không khóa nút; gỡ hook, gỡ telemetry không so chủ `R` | mỗi cái một test riêng, **xanh** trên `4b75612c` và đỏ trên bản đột biến; ghi dòng mã đã sửa cho từng cái |

### 10.6. Làn T, lượt sửa R5

Khác chữ với §10.5 thì theo mục này.

1. **Không xóa tệp đang mang dấu "đã đóng" khi còn thứ chưa dọn được (BG-01; thay câu thứ tự dọn ở §10.5 khoản 1).** Dấu đóng là `collection-state.closed.json`, **hoặc** tệp thường có `state = CLOSED`. Credential, tệp tiến độ gửi hay `.blocked` xóa lỗi ⟹ giữ **cả** tệp thường và `.closed`, báo `state_write_failed`. Chỉ khi ba thứ kia đã hết mới xóa tệp thường, rồi `.closed` sau cùng.
   - Lý do: đĩa ghi được thì `CLOSED` nằm ở tệp thường. R4 xóa tệp này khi credential còn bị giữ, nên mất dấu đã gỡ.
2. **Dấu `.closed` cũ không chặn việc dọn (BG-02).** Khi kiểm lại trước lúc dọn, chỉ tệp thường và `.blocked` mang ID khác mới nghĩa là đã có lần ghi danh khác. `.closed` đọc được mà ID khác là dấu cũ: bỏ qua, và xóa cùng ở bước cuối.
3. **Dấu hỏng, hai chỗ còn hở (BG-03, BG-04).**
   - Nhập mã mới khi `.closed` hỏng: kiểm tệp này đổi tên được không (đổi tên thành chính nó) **trước** khi gọi BE. Đang bị giữ ⟹ `state_write_failed`, không gọi BE, để không mất mã ghi danh.
   - Bộ gỡ cài đặt: `.closed` hỏng, credential đã mất, binding còn trỏ đúng thư mục ⟹ coi là khớp và dọn, như nút _Gỡ_.
4. **Câu trên màn hình khi đã đóng nhưng chưa dọn xong (BG-05):** _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._ Chỉ hiện _Không ghi được tệp trạng thái…_ khi thật sự chưa đóng được mà credential đã xóa.
5. **Kết thúc dòng (BG-06).** 108 tệp test bị đổi từ LF sang CRLF, trái `.gitattributes`. Trả về LF trong **một commit riêng**, không đổi nội dung nào khác.
6. **Test còn thiếu (BG-07).** Các ca của VD-73 chưa có hoặc chưa đúng cách dựng ở §10.5: (b) chạy `scheduled-run` và lệnh hook `--event` thật ở tiến trình khác; (i) chặn ngay trước khi lấy khóa rồi mới tạo `.closed`; (l); (o) nút _Gỡ_ thật, dọn lỗi; (q); (r2). Mỗi ca một hàm test riêng, tên có chữ của ca.
7. **Bản EXE (BG-08).** Test trên bản đóng gói phải dựng ghi danh bằng `tests/gate_fixture.py`, BE giả trên localhost. `test_cancel_preserves_installation` so với `None` hoặc 0. Ca nào không dựng được vì EXE không cho địa chỉ localhost ⟹ GAP, nêu rõ lý do, không bỏ qua im lặng.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-82 | U | đĩa ghi được; credential bị chương trình khác giữ thật (mở tệp, không giả lập); bấm _Gỡ_; nhả ra. Bốn ca: (a) người khác nhập mã mới; (b) mở lại app, ba nhịp 5 phút; (c) như (b) nhưng credential là token cũ chưa có `enrollment_id`; (d) bấm _Gỡ_ lần nữa | ngay sau lần bấm: tệp thường còn, đọc ra `CLOSED`, màn hình _Chưa gỡ xong…_; (a) lời gọi BE đầu tiên là `POST /device-enrollments`, không lời gọi nào dùng token cũ, `ACTIVE` với ID mới; (b), (c) không lời gọi BE nào, cổng đóng, màn hình _Chưa gỡ xong…_; (d) chỉ còn tệp khóa |
| VD-83 | U | lần ghi danh đang `ACTIVE`, còn sót `.closed` đọc được của ID cũ; bấm _Gỡ_ | _Đã gỡ ghi danh…_, thư mục trạng thái chỉ còn tệp khóa |
| VD-84 | U | `.closed` hỏng và đang bị giữ; nhập mã mới; nhả ra; nhập lại mã đó | lần đầu `state_write_failed`, không gọi BE; lần sau `ACTIVE` |
| VD-85 | U | `.closed` hỏng, credential đã mất, còn binding; gỡ cài đặt | `ok`, thư mục trạng thái chỉ còn tệp khóa |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-67 | xóa tệp thường `CLOSED` dù credential còn / ID của `.closed` cũ chặn việc dọn / không kiểm `.closed` trước khi gọi BE / bộ gỡ cài đặt không nhận dấu hỏng | VD-82 (a), (b), (c) / VD-83 / VD-84 / VD-85 |
| MUT-68 | các đột biến điều phối chạy ở lượt này và **đã lọt**, mỗi cái một test: `be-session` đọc dấu đóng ngoài khóa; dấu hỏng còn ID khác thì chặn mã mới; dấu hỏng, không còn ID thì không dùng binding; bước 2 credential còn bị giữ vẫn gọi BE; các ID khác nhau vẫn dọn; bật cờ mà không xóa vé ở broker (kiểm thẳng kho vé); cờ bật mà hộp hỏi vẫn ghi câu trả lời (gọi `answer_consent` trực tiếp); dọn mà không kiểm lại ID | mỗi cái một test |
| MUT-69 | có tệp đánh dấu, `statusLine` bị sửa tay: không giữ thông tin khôi phục / bộ gỡ cài đặt nhánh binding lệch bỏ mất cảnh báo | mỗi cái một test |

### 10.7. Làn T, lượt sửa R6

Review mã `f7ed757f` (`review/REVIEW-5A-T-R5-2026-12-24.md`), `D24-54`. Khác chữ với §10.5, §10.6 thì theo mục này. Khoản 1 → 3 đã chạy thử trên bản sửa của điều phối: bảy ca đúng, mười hai tệp test liên quan vẫn xanh.

Các lượt trước vá từng tổ hợp tệp. Lượt này đặt **ba luật kiểm cuối**, đúng với mọi tổ hợp.

1. **Chỉ báo _Đã gỡ_ khi thật sự đã gỡ.** Trong lần giữ `state.lock` cuối cùng, `forget_device` ở nhánh khớp chỉ thành công khi thư mục trạng thái không còn credential, tệp tạm của credential, tệp tiến độ gửi, và cả ba tên tệp trạng thái. Còn thứ nào ⟹ `state_write_failed`, **giữ binding** để bấm _Gỡ_ lần nữa còn tìm được.
   - **Xóa tệp nào cũng bỏ thuộc tính chỉ đọc trước** (`_clear_readonly_file`, không đi qua liên kết).
   - **Lần ghi danh khác** xác định theo tệp thường. Tệp thường đọc được và trùng ID ⟹ `.blocked`, `.closed` khác ID là tệp sót, dọn luôn. Chỉ xét ID của `.blocked` khi không có tệp thường (thay câu ở §10.6 khoản 2).
   - **Thứ tự xóa:** credential, tệp tiến độ, `.blocked`; rồi `.closed` **khác** ID; rồi tệp thường; rồi `.closed` cùng ID hoặc hỏng.
   - **Phải có dấu đóng trước khi dọn.** `.closed` hỏng hoặc không đọc được mà tệp thường đọc được ⟹ vẫn ghi `CLOSED` vào tệp thường, để nguyên `.closed`. `close_enrollment` không đóng được mà credential còn ⟹ xử như hàng ba của bảng §10.5 khoản 2 (bật cờ).
   - **Binding không đọc được** ⟹ tệp trạng thái đọc được và có ghi `R` này thì theo ID của nó; không có mà credential còn thì xử như hàng ba. Không bao giờ coi là đã gỡ.
2. **Chỉ gửi mã ghi danh khi dấu cũ đã mất.** Bước 3 của `enroll_device`, dưới `state.lock`, sau khi ghi trạng thái mới: xóa `.blocked`, `.closed` và **bắt buộc** cả hai đã mất. Còn ⟹ `state_write_failed`, không gọi BE; nhập lại đúng mã đó phải vào được. Phép thử đổi tên ở §10.6 khoản 3 giữ làm kiểm sớm; một mình nó không đủ vì tệp chỉ đọc vẫn đổi tên được, và tệp có thể bị mở sau phép thử.
3. **Một nơi quyết định câu trên màn hình và cờ,** dùng chung cho `enroll()` và `forget()`, tính từ tệp thật sau khi thao tác lỗi vì `state_write_failed` hoặc `state_busy`:

   | Tình trạng sau thao tác | Cờ | Câu |
   | --- | --- | --- |
   | Đã đóng (tệp thường `CLOSED`, hoặc có `.closed` cùng ID, hoặc `.closed` hỏng), hoặc chỉ còn binding chưa xóa được | tắt | _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._ |
   | Chưa đóng, credential đã mất | tắt | _Không ghi được tệp trạng thái…_ |
   | Chưa đóng, credential còn | bật | _Chưa khóa được việc thu trên máy này…_ |

   - Chỉ xét **credential**, không xét tệp tiến độ gửi. `WipeIncomplete` sau khi đã đóng cũng tắt cờ, giữ câu nêu tên tệp.
   - Hàng ba chỉ áp cho `forget()`. `enroll()` gặp tình trạng này giữ câu và cờ như hiện nay.
   - Thư mục có credential hoặc trạng thái của hai ID khác nhau và `.closed` hỏng (§10.5: giữ nguyên thư mục) ⟹ _Máy có dữ liệu của hai lần ghi danh. Nhập mã ghi danh mới hoặc báo IT._ Câu cũ bảo bấm _Gỡ_ lại, bấm bao nhiêu cũng không xong.
4. **Bộ gỡ cài đặt, `.closed` hỏng:** chỉ xếp _khớp_ khi credential **đã mất** hoặc đọc được và trùng ID. Credential còn mà không đọc được ⟹ `credential_failed` (sửa chỗ rộng hơn §10.6 khoản 3).
5. **VD-73(b) làm lại.** Test R5 đặt biến `AI_COLLECTOR_ROOT` mà không mã nào đọc: tiến trình con chạy trên `.runtime` của **repo**, và phép kiểm số bản ghi không bao giờ chạy. Chép `ai_collector/`, `scripts/` vào thư mục tạm rồi chạy từ đó; ghi danh dùng giờ thật; payload đúng dạng Antigravity; có ca đối chứng (không có `.closed` thì ghi được một bản ghi). Không test nào được chạy tiến trình con trên `.runtime` của repo.
6. **Bản EXE, trả lời `GAP-25`: không nhận lý do.** Kiểm được mà không nới HTTPS: BE giả chạy HTTPS trên `127.0.0.1`, chứng chỉ ký bởi CA thử sinh lúc chạy, và đặt `SSL_CERT_FILE` cho riêng tiến trình EXE **trước** khi khởi động. Điều phối đã thử với `be_client` chạy bằng Python: có biến thì nối được, không có thì `NETWORK`. **Chưa** thử trên EXE ⟹ làm một ca trước; EXE không nhận biến này ⟹ GAP, dừng task.
   - CA có `basicConstraints=critical,CA:TRUE`, `keyUsage=critical,keyCertSign`; chứng chỉ máy chủ có SAN `IP:127.0.0.1`, `serverAuth`, AKI. Không commit khóa, **không** cài CA vào kho chứng chỉ Windows, không sửa `be_client.py`.
   - Hai ca âm bắt buộc: bỏ `SSL_CERT_FILE`; SAN sai tên. Cả hai: EXE không nối, BE giả nhận 0 yêu cầu.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-86 | U | `ACTIVE` B, còn `.blocked` của A: (a) chỉ đọc; (b) bị giữ thật. Bấm _Gỡ_; (b) nhả rồi bấm lại | (a) _Đã gỡ_, chỉ còn tệp khóa; (b) lần đầu _Chưa gỡ xong…_, binding còn, cổng đóng; lần sau chỉ còn tệp khóa |
| VD-87 | U | `ACTIVE` B, `.closed` của A bị giữ. Bấm _Gỡ_, nhả: (a) bấm lại; (b) gỡ cài đặt | sau lần đầu tệp thường còn `CLOSED` của B; (a), (b) chỉ còn tệp khóa; (b) không có cảnh báo `credential_of_other_installation` |
| VD-88 | U | `.closed` hỏng, nhập mã mới: (a) tệp chỉ đọc; (b) bị mở thật ngay sau phép thử đổi tên, trước bước 3; nhả, nhập lại mã đó | (a) `ACTIVE`; (b) lần đầu `state_write_failed`, **0** lời gọi BE, lần sau `ACTIVE` với đúng một `POST /device-enrollments` |
| VD-89 | U | `ACTIVE` B; `.closed` của A bị mở độc quyền (không cho đọc); credential bị giữ. Bấm _Gỡ_, nhả cả hai, ba nhịp 5 phút | trạng thái `CLOSED`, cổng đóng, không lời gọi BE nào |
| VD-90 | U | binding hỏng: (a) trạng thái còn, có ghi `R`; (b) không có trạng thái, credential còn. Bấm _Gỡ_ | (a) _Đã gỡ_, chỉ còn tệp khóa; (b) cờ bật, _Chưa khóa được…_ |
| VD-91 | U | lần một không ghi, không đổi tên, không xóa được; đĩa ghi được lại, credential vẫn bị giữ, bấm _Gỡ_; nhả; người khác nhập mã | sau lần hai cờ tắt, _Chưa gỡ xong…_; mã mới vào được, `ACTIVE` |
| VD-92 | U | (a) đã đóng, credential còn bị giữ, nhập mã mới; (b) đĩa đầy, đổi tên lỗi, credential xóa được, chỉ tệp tiến độ bị giữ, bấm _Gỡ_; (c) `.closed` hỏng, hai ID khác nhau, bấm _Gỡ_ | (a) _Chưa gỡ xong…_; (b) cờ tắt, _Không ghi được tệp trạng thái…_; (c) câu về hai lần ghi danh |
| VD-93 | U | `.closed` hỏng, credential còn nhưng không đọc được; gỡ cài đặt | `credential_failed`, thư mục trạng thái nguyên vẹn |
| VD-94 | EXE | mười ca `GAP-25` và hai ca âm ở khoản 6 | mười ca đạt; hai ca âm không nối được |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-70 | `.blocked` khác ID vẫn chặn dọn / không bỏ thuộc tính chỉ đọc / trả thành công khi còn tệp | VD-86(a) / VD-86(a), VD-88(a) / VD-86(b) |
| MUT-71 | xóa tệp thường trước `.closed` khác ID | VD-87 |
| MUT-72 | bước 3 nuốt lỗi xóa `.closed` | VD-88(b) |
| MUT-73 | dấu hỏng thì không ghi `CLOSED` / binding hỏng coi là đã gỡ | VD-89 / VD-90 |
| MUT-74 | cờ không tắt khi đã đóng / xét cả tệp tiến độ / `enroll()` dùng câu cũ | VD-91 / VD-92(b) / VD-92(a) |
| MUT-75 | `be-session` đọc dấu đóng **hỏng** ngoài khóa (lọt ở review R5) | test mới cạnh MUT-68(1) |

### 10.8. Làn T, lượt sửa R7

Review mã `a72b91d3` (`review/REVIEW-5A-T-R6-2026-12-25.md`, U-01 → U-07), `D25-1`. Khác chữ với §10.5 → §10.7 thì theo mục này.

**Vì sao đổi cách:** tới R6, việc đóng cổng dựa vào ghi hoặc xóa bốn tệp trong thư mục trạng thái. Tệp nào bị giữ hoặc hỏng là có đường hở mới. Binding của app đã có sẵn cờ `uninstalling`; mọi cổng thu, vé, lượt xác minh và tự gắn lại đều đã từ chối khi thấy cờ này. R7 dùng chính cờ đó.

1. **Bấm _Gỡ_ thì ghi cờ dừng vào binding trước mọi việc khác** (`write_binding(…, uninstalling=True)`).
   - Ghi được ⟹ cổng đã đóng, kể cả sau khi mở lại app. Mọi lỗi sau đó: tắt `_forget_halted`, câu _Chưa gỡ xong. Bấm Gỡ ghi danh lần nữa._, giữ binding. `close_enrollment` lỗi ghi thì vẫn đi tiếp phần dọn.
   - Không ghi được (binding bị giữ, đĩa đầy) ⟹ theo đường cũ; chưa **chứng minh** được đã đóng mà credential còn thì bật cờ `_forget_halted`, kể cả khi lỗi là `WipeIncomplete`.
   - Mở lại app khi cờ còn: màn hình ghi _Chưa gỡ xong…_, không gọi BE.
   - Nhập mã mới khi cờ còn: luôn thay lần ghi danh cũ (bước 2), không trả `already_enrolled`.
2. **Không đọc được thì không suy ra là của máy khác.** Một hàm duy nhất trả lời _thư mục này nay thuộc lần ghi danh khác chưa_, dùng ở `forget_device` (cả lúc phân loại lẫn lúc dọn) và bộ gỡ cài đặt:
   - tệp thường đọc được ⟹ theo ID của nó; tệp thường có mặt mà không đọc được ⟹ **chưa**;
   - không có tệp thường ⟹ theo ID của credential; credential có mặt mà không đọc được ⟹ **chưa**;
   - không có cả hai ⟹ **chưa**; `.blocked`, `.closed` còn lại là tệp sót, dọn luôn.

   Giữ một ngoại lệ của §10.7: `.closed` hỏng, tệp thường và credential đọc được mà khác ID ⟹ giữ nguyên thư mục, câu _Máy có dữ liệu của hai lần ghi danh…_ `.blocked` khác ID không tính vào ngoại lệ này.
3. **Chứng minh đã đóng** khi không ghi được cờ: tệp thường đọc được và `CLOSED`; hoặc không có tệp thường mà có `.closed`; hoặc `.closed` cùng ID; hoặc `.closed` **đọc được nhưng sai nội dung**. `.closed` bị giữ không đọc được thì **không** chứng minh gì.
4. **Các chỗ phải làm cùng:**
   - Bỏ thuộc tính chỉ đọc trước khi **ghi đè, đổi tên hay xóa** mọi tệp trạng thái và credential, gồm bước 2 của `enroll_device`.
   - Bước 3 của `enroll_device`: ghi binding **trước** khi xóa dấu cũ. Dấu cũ còn ⟹ xóa credential chờ, `state_write_failed`, không gọi BE.
   - Binding hỏng: có tệp trạng thái ghi `R` ⟹ theo ID của nó. Không có tệp trạng thái nào của lần ghi danh đang dùng ⟹ xóa credential và tệp sót; xóa hết thì _Đã gỡ_, còn thì bật cờ. **VD-90(b) đổi theo:** credential xóa được ⟹ _Đã gỡ_; credential bị giữ ⟹ cờ bật.
   - Binding mất mà trạng thái có ghi `R` ⟹ xử như binding khớp.
5. **Test quét tổ hợp**, thay cho liệt kê từng ca. Dựng bằng tệp thật (giữ thật, chỉ đọc thật), bấm nút thật:
   - tệp thường: tốt, chỉ đọc, bị giữ, bị giữ độc quyền, hỏng, mất;
   - `.blocked`: không có, của lần cũ (thường, chỉ đọc, bị giữ);
   - `.closed`: không có, của lần cũ (thường, chỉ đọc, bị giữ, bị giữ độc quyền), hỏng (thường, chỉ đọc, bị giữ);
   - credential: tốt, chỉ đọc, bị giữ, bị giữ độc quyền, hỏng;
   - binding: tốt, bị giữ, hỏng; đĩa: ghi được, đầy.

   | Mã | Luôn phải đúng, sau khi bấm _Gỡ_ rồi nhả mọi tệp |
   | --- | --- |
   | BB-1 | `_forget_halted` tắt ⟹ mở lại app và chạy lượt xác minh, cổng vẫn đóng |
   | BB-2 | Màn hình báo _Đã gỡ_ ⟹ không còn credential, tệp tiến độ và ba tệp trạng thái |
   | BB-3 | Bấm _Gỡ_ thêm tối đa hai lần ⟹ _Đã gỡ_ và sạch như BB-2 |
   | BB-4 | Nhập mã mới tối đa hai lần (cờ đang bật thì bấm _Gỡ_ trước) ⟹ `ACTIVE`, đúng một `POST /device-enrollments` |

   Bộ test thường: 960 tổ hợp với binding tốt và đĩa ghi được, chọn mẫu 150 theo hạt giống cố định, cộng 75 tổ hợp khác. Chạy đủ mọi tổ hợp bằng một lệnh riêng, ghi kết quả vào PROGRESS.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-95 | U | `ACTIVE`; tệp thường và credential bị mở độc quyền; bấm _Gỡ_; nhả; mở lại app; ba nhịp 5 phút | _Chưa gỡ xong…_ cả trước và sau khi mở lại; cổng đóng; 0 lời gọi BE; bấm _Gỡ_ nữa ⟹ _Đã gỡ_, sạch |
| VD-96 | U | Tệp thường hỏng, `.closed` của lần cũ, credential tốt: (a) bấm _Gỡ_; (b) gỡ cài đặt | (a) _Đã gỡ_, sạch; (b) `ok`, sạch, không cảnh báo `credential_of_other_installation` |
| VD-97 | U | `CLOSED`, `.blocked` cũ bị giữ; nhập mã với địa chỉ sai; nhả; nhập lại địa chỉ đúng | lần một `state_write_failed`, 0 lời gọi BE; lần hai `ACTIVE` |
| VD-98 | U | Binding bị giữ và đĩa đầy, credential bị giữ; bấm _Gỡ_ | cờ bật, _Chưa khóa được…_ |
| VD-99 | U | Đã bấm _Gỡ_ nhưng chưa xong, tệp đã nhả, trạng thái còn `ACTIVE`; nhập mã mới | `ACTIVE` với ID mới, không báo `already_enrolled` |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-76 | không ghi cờ vào binding / ghi sau khi đóng trạng thái và để lỗi đóng chặn lại | VD-95, BB-1 |
| MUT-77 | tệp không đọc được coi là của máy khác | VD-95 / VD-96 |
| MUT-78 | `.closed` bị giữ coi là đã đóng khi không ghi được cờ | BB-1 |
| MUT-79 | bỏ kiểm cuối; bước 3 không đòi `.blocked` đã mất; không xóa được binding vẫn báo _Đã gỡ_ | BB-2 / VD-97 / BB-2 hoặc test riêng |
| MUT-80 | nhập mã khi cờ còn mà vẫn xét lần ghi danh cũ | VD-99 |

### 10.9. Làn T, lượt sửa R8

Review mã `db6d883a` (`review/REVIEW-5A-T-R7-2026-12-25.md`, V-01 → V-05). Khác chữ với §10.8 thì theo mục này.

1. **Không đụng bản cài khác.** Hai thư mục app của cùng tài khoản Windows dùng chung thư mục trạng thái. _Gỡ_ hoặc nhập mã ở app này không được xóa dữ liệu, token hay trạng thái của lần ghi danh đang thuộc app kia.
   - Nhập mã khi cờ dừng còn: chỉ thay lần cũ khi thư mục **chưa** thuộc lần ghi danh khác (hàm ở §10.8 khoản 2). Đã thuộc ⟹ xử như không có cờ.
   - Chỉ dọn `runtimes` ghi trong trạng thái của **chính** lần ghi danh đang gỡ, không lấy từ dấu cũ.
   - Ngoại lệ giữ nguyên §10.5: `.closed` **hỏng** thì cổng của mọi bản cài đã đóng, nhập mã mới vẫn thay toàn bộ thư mục.
2. **Binding hỏng hoặc mất, tệp thường quyết định trước:**
   - tệp thường đọc được ⟹ là của app này khi có ghi `R`, không thì là của app khác;
   - không đọc được tệp thường: `.blocked` chưa đóng, có ghi `runtimes` mà không có `R` ⟹ của app khác. Còn lại là của app này khi binding hỏng, hoặc khi binding mất mà dấu cũ có ghi `R`. ID trong dấu cũ **không** dùng để xét.
3. **`.closed` cùng ID với tệp thường là đã đóng,** kể cả khi không có binding.
4. **Bộ quét:** dấu cũ giữ `runtimes` thật (có `R`), không để rỗng.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-100 | U | binding của `R` còn cờ dừng; thư mục nay `ACTIVE` của `R2`; nhập mã ở `R` | `already_enrolled`; cổng, dữ liệu, token của `R2` nguyên vẹn |
| VD-101 | U | binding hỏng; tệp thường mất; `.closed` cũ có ghi `R`; credential tốt; bấm _Gỡ_ | _Đã gỡ_, thư mục sạch |
| VD-102 | U | binding của `R` (a) hỏng, (b) mất; tệp thường của `R2`; `.closed` cũ có ghi `R`; bấm _Gỡ_ | _Đã gỡ_; cổng, dữ liệu, token của `R2` nguyên vẹn |
| VD-103 | U | binding của `R` hỏng; `R2` đang ở `.blocked`, không có tệp thường; bấm _Gỡ_ | token, `.blocked`, dữ liệu của `R2` nguyên vẹn |
| VD-104 | U | token không ID, tệp thường và `.closed` cùng ID, không binding; mở app | `needs_rebind` trả `False`, không dọn gì |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-81 | bỏ điều kiện "chưa thuộc lần khác" khi nhập mã / lấy ID từ dấu cũ / lấy `runtimes` từ dấu cũ / bỏ xét `.blocked` của app khác | VD-100 / VD-101 / VD-102 / VD-103 |
| MUT-82 | đã ghi cờ mà lỗi đóng trạng thái vẫn chặn việc dọn | test mới: tệp thường bị giữ độc quyền, credential vẫn được xóa ngay lần bấm đầu |
| MUT-83 | `needs_rebind` bỏ qua `.closed` cùng ID khi còn `.blocked` cũ | test mới cho GAP-28 |

### 10.10. Làn T, lượt sửa R9 (sau review T2)

Review mã `52abe45` (`review/REVIEW-5A-T-T2-2026-12-25.md`, T-01 → T-10). Khác chữ với §3.4 thì theo mục này. Owner chốt `D25-12`, `D25-13`.

1. **Dựng lại sau 409 phải chạy được qua worker thật**, không chỉ qua `upload()`:
   - tên báo cáo HTML chỉ giữ chỗ **một** lần cho cả lượt, lần thu thứ hai dùng lại;
   - mọi bước sau của worker (kiểm cổng trước khi ghi HTML, việc sau lượt) dùng **vé mới nhất**, không dùng vé lúc bắt đầu lượt. Không gọi lại bước hỏi hay kiểm tài khoản;
   - mốc mới muộn hơn giờ bắt đầu lượt (ca thường gặp: nhân viên xác nhận lại đúng lúc đang gửi) ⟹ `NOTHING_TO_SEND`, mã 0, báo cáo tại máy vẫn được làm.
2. **Lượt dừng ở bất kỳ bước nào** sau khi có lô được nhận, kể cả lúc hỏi lại phiên sau 409, đều trả `days` và `missing`. Lệnh `be-upload` in hai trường này cùng `error`.
3. **`missing` của các ngày đã gửi trong lượt được giữ** khi dựng lại sau 409.
4. **Đọc trọn cửa sổ (`D25-12`):** mỗi lượt đọc từ `since` tới `until` của cửa sổ 14 ngày để báo cáo HTML luôn đủ. Request vẫn **chỉ** chứa cặp cần gửi. Thay câu _Thu một lần từ ngày sớm nhất còn cặp cần gửi_ ở §3.4; vẫn thu một lần mỗi lần dựng.
5. **Công cụ của lượt mà máy không có kho lịch sử** ⟹ mọi cặp cần gửi của công cụ đó vào `missing`, kể cả khi cấu hình tự sinh không khai nguồn cho nó.
6. **Mốc sớm nhất của kho:** với Codex, ngày trong tên tệp `rollout-YYYY-MM-DD…` được xét cho **mọi** tệp phiên, kể cả tệp còn được ghi trong cửa sổ. Ngày nằm ở chỗ khác của đường dẫn (tên thư mục dự án) không phải bằng chứng. Ngày sửa tệp vẫn chỉ xét cho tệp cũ hơn cửa sổ.
7. **Truyền kết quả:** `scheduled-run` của bản EXE (`desktop_cli.py`) ghi đủ `result`, `days`, `missing` như bản nguồn.
8. **Màn điều khiển:**
   - tóm tắt lượt gửi thuộc đúng **lượt vừa chạy**: lượt sau không có kết quả gửi thì xóa tóm tắt cũ; gỡ ghi danh hoặc nhập mã mới cũng xóa;
   - lượt dừng giữa chừng: _Lượt gửi dừng giữa chừng; máy chủ đã nhận N ngày._;
   - `missing` hiện bằng câu _Chưa đủ dữ liệu để xác nhận các ngày: …_ (`D25-13`), tên công cụ là Codex, Claude, Antigravity. Bỏ câu _Ngày thiếu log nguồn_.
9. **Checkpoint không ghi được:** `counted` không ghi được trước POST ⟹ không gửi, `state_busy` (mã 6) hoặc `state_write_failed` (mã 2). `done` không ghi được sau biên nhận ⟹ dừng lượt cùng lý do, vẫn liệt kê ngày đã nhận; lượt sau gửi lại, máy chủ giữ mức lớn nhất nên không sai số.
10. **Biên nhận có `outcome` không phải chuỗi** ⟹ `bad_receipt`.
11. **Test phải đi đường thật.** VD-3 (T2), VD-12f, VD-14, VD-16c(c) và mọi VD dưới mức C gọi `desktop_worker.upload_main` với `FakeBe`, rồi đọc JSON của worker; phần khay đọc trạng thái broker và câu trên màn. Giả cả `upload()` thì không tính là đã phủ VD.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-105 | C | vé mang mốc A; ngay sau khi thu xong, máy chủ đổi sang mốc B cùng ngày, B **sớm hơn** giờ chạy; qua `upload_main` | hai POST (A rồi B), `COMPLETE`, mã 0, có **một** HTML; thu hai lần |
| VD-105b | C | như trên, B **muộn hơn** giờ bắt đầu lượt | một POST, `NOTHING_TO_SEND`, mã 0, có HTML |
| VD-106 | C | 14 ngày cần gửi; lô 1 được nhận, lô 2 nhận 409, hỏi lại phiên gặp (a) 403 `COLLECTION_STOPPED`, (b) 503 | (a) mã 4, không HTML; (b) mã 6; cả hai: `days` đủ 7 ngày của lô 1 |
| VD-107 | C | như VD-106 nhưng phiên trả mốc mới hợp lệ; lô 1 có 3 ngày nằm trong `missing` | kết quả vẫn có 3 ngày đó trong `missing` |
| VD-108 | C | gửi đủ 14 ngày, chạy lại cùng ngày | HTML lượt hai dựng từ đủ 14 ngày; request chỉ có hôm nay |
| VD-109 | C | phiên cho Codex và Claude, người dùng chọn cả hai, máy không có thư mục lịch sử Claude, cấu hình do `prepare_refresh_config` sinh | Codex được gửi; `missing` có đủ các ngày của `CLAUDE_CODE`; `COMPLETE` |
| VD-110 | U | một phiên Codex mở 01/12, dùng tiếp 21/12, là tệp duy nhất; cửa sổ 09–22/12 | 09–20/12 `COVERED` 0, `missing` rỗng |
| VD-110b | U | tệp Claude trong thư mục dự án tên có `2024-05-01`, chỉ có sự kiện 21/12; cửa sổ từ 19/12 | 19, 20/12 `PARTIAL` 0 và trong `missing` |
| VD-111 | C | lượt có ngày bị từ chối, chạy (a) `scheduled-run` bản EXE, (b) bản nguồn, (c) qua app khay | `scheduled-upload-status.json` ở cả ba có mã 7, `result`, `days`, `missing` |
| VD-112 | C | app khay: lượt 1 `COMPLETE`; lượt 2 gặp 503 trước lô đầu; sau đó gỡ ghi danh | sau lượt 2 màn không còn _Đã gửi đủ_; sau khi gỡ không còn tóm tắt |
| VD-112b | C | app khay: (a) `PARTIAL`, (b) dừng giữa chừng sau 7 ngày, (c) có `missing` | đúng câu ở khoản 8; (a) nêu ngày và lý do |
| VD-113 | C | ghi checkpoint lỗi (a) trước POST, (b) sau biên nhận lô 1 | (a) không POST nào; (b) mã 2, `days` có 7 ngày, lượt sau gửi lại và `COMPLETE` |
| VD-114 | U | biên nhận có `outcome` là `[]` hoặc `{}` | `bad_receipt`, mã 2 |

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-84 | giữ chỗ báo cáo lại ở mỗi lần thu / worker giữ vé cũ sau dựng lại | VD-105 / VD-105, VD-105b |
| MUT-85 | bỏ gắn `days` khi lỗi xảy ra lúc hỏi lại phiên / ghi đè `missing` khi dựng lại | VD-106 / VD-107 |
| MUT-86 | thu từ ngày sớm nhất còn cần gửi / gửi cả cặp đã xong | VD-108 |
| MUT-87 | bỏ `missing` của công cụ không có nguồn khai | VD-109 |
| MUT-88 | bỏ ngày trong tên tệp / lấy ngày ở mọi chỗ trong đường dẫn / **bỏ ngày sửa của tệp cũ** | VD-110 / VD-110b / test mới: kho chỉ có một tệp sửa trước cửa sổ, tên không có ngày ⟹ các ngày sau `COVERED` 0 |
| MUT-89 | worker coi mã 7 là lỗi / trả 0 thay 7 / không ghi HTML ở mã 7; khay bỏ `days`; broker bỏ `days`; `scheduled-run` (EXE, nguồn) bỏ `missing` | VD-111, VD-112b |
| MUT-90 | giữ tóm tắt lượt trước / bỏ câu _Gửi một phần_ | VD-112 / VD-112b |
| MUT-91 | nuốt lỗi ghi checkpoint | VD-113 |

Bảng MUT-9 → MUT-13b của T2 trong `PROGRESS-5A-T.md` ghi nội dung khác SPEC ở năm mã (9, 10, 10g, 10h, 10i) và thiếu 10c. R9 chạy lại **đúng chữ** §6. Riêng ba biến thể cuối của 10i thuộc T3.

### 10.11. Làn T, lượt sửa R10 (sau review R9)

Review mã `98e45fe` (`review/REVIEW-5A-T-R9-2026-12-25.md`, R-01 → R-08). Khác chữ với §3.4 và §10.10 thì theo mục này.

1. **Công cụ không dùng khác với thiếu dữ liệu.** Ngày trọn trước hôm nay, từ mốc sớm nhất của kho trở đi, là `COVERED` kể cả khi 0 lượt, nếu nguồn được **đọc trọn**. Nguồn đọc trọn khi trạng thái là `ready`, hoặc khi **mọi** lý do chưa kết luận đều thuộc hai nhóm sau và đạt điều kiện của nhóm:
   - _không có sự kiện trong cửa sổ_: luôn đạt;
   - _nguồn đổi lúc đọc_, _đuôi tệp chưa ghi xong_: đạt khi thay đổi chỉ nằm ở **tệp hôm nay**: tệp dài thêm hoặc mới tạo trong lúc đọc, hoặc tệp sửa trong hôm nay còn đúng một dòng dở ở cuối. Tệp của ngày cũ bị cụt đuôi, tệp biến mất hoặc ngắn lại lúc đọc, phần chưa đọc còn dòng trọn vẹn ⟹ không đạt.

   Có thêm bất kỳ lý do nào khác (tệp hỏng, không mở được, quá số tệp, dạng dữ liệu lạ, Antigravity có bước đang chạy) ⟹ `PARTIAL`, lượt sau tự gửi lại. Kho rỗng không có mốc sớm nhất ⟹ `PARTIAL`. Hôm nay luôn `PARTIAL`.

   **Có dùng mà không đếm được thì không nói 0 lượt**, kể cả khi trạng thái là `ready`: một tệp sửa từ `since` trở đi mà Tool thấy lượt dùng nhưng cố ý không đếm (vd. Codex bản cũ chỉ ghi `token_count`), và **cả tệp** không có lượt nào đếm được ⟹ mọi ngày **trong cửa sổ** (cắt cả hai đầu) từ ngày trong tên tệp tới ngày sửa của tệp là `PARTIAL` nếu ngày đó 0 lượt. Tệp Codex bản mới có cả hai loại dòng nên không bị luật này.
2. **Mốc sớm nhất:** ngày sửa được xét cho mọi tệp có giờ sửa **trước `since`**, gồm cả tệp nằm trong 5 phút dung sai trước `since`.
3. **409 làm ảnh chụp mất hiệu lực ngay**, dù sau đó lượt đi hướng nào:
   - dựng lại được ⟹ HTML từ ảnh chụp mới;
   - mốc mới muộn hơn giờ chạy, không còn gì để dựng, mà mã là 0 hoặc 7 ⟹ dựng HTML bằng đường cập nhật tại máy với vé mới, như `empty_window`;
   - **mọi** công cụ người dùng chọn đều bị rút ⟹ `tool_not_allowed`, mã 2, **không** có HTML mới. Chỉ bị rút một phần ⟹ dựng lại với công cụ còn được phép;
   - lượt dừng với mã khác trước khi dựng lại xong (hỏi lại phiên gặp 503, 409 lần hai) ⟹ **không** có HTML mới. Câu _mã 6 vẫn ghi HTML_ ở §3.1 chỉ áp khi lượt không gặp 409, hoặc đã dựng lại xong sau 409.
4. **`missing` cũng mất hiệu lực khi gặp 409:** phần của các ngày **đã được nhận** trong lượt giữ lại, phần còn lại bỏ. Dựng lại được thì cộng thêm phần của lần dựng mới. Lượt lỗi mà **không** gặp 409 thì `missing` giữ nguyên, gồm cả ngày chưa gửi.
5. **Mọi lỗi sau khi có lô được nhận đều trả `days`, `missing` và lý do**, kể cả lỗi không phải do máy chủ: không ghi được `collection-state.json` ⟹ `state_write_failed`; thu lại sau 409 mà lỗi, **bất kể kiểu lỗi**, kể cả khi chưa lô nào được nhận ⟹ `rebuild_failed` (mã mới, mã thoát 2). Lỗi lạ ở chỗ khác, khi đã có lô được nhận hoặc đã gặp 409 ⟹ `desktop_refresh_failed` (mã có sẵn), kể cả sau khi dựng lại đã xong: câu của `rebuild_failed` nói _chưa dựng lại được_. `rebuild_failed` phải có ở **cả** `WORKER_ERRORS` và `REASON_LABELS_VI` của `desktop_errors.py`: thiếu ở danh sách đầu thì app đổi nó thành `collector_exit_2` và màn ghi _Lỗi chưa rõ_.
6. **Không ghi checkpoint lần cuối khi đã có lô được nhận:** từng lô đã ghi `lastRunAt`, `lastResult`. Lỗi ở lần ghi thừa này không được biến một lượt gửi đủ thành lượt lỗi.
7. **Tóm tắt lượt gửi phải đọc được trọn trên màn điều khiển.** Ô trạng thái hiện chỉ một dòng, 880 điểm ảnh, nên danh sách ngày bị cắt. Tóm tắt có ô riêng, nhiều dòng; ngày liền nhau gộp thành khoảng, luôn ghi đủ hai đầu (_05/12–17/12_, _30/11–02/12_); công cụ gộp theo khoảng. Vẫn quá dài thì hiện số ngày và chỉ sang báo cáo, không cắt giữa chữ.
8. **Đường thật của `scheduled-run` bản EXE:** kết quả do broker ghi vào `scheduled-upload-status.json`. Phần `desktop_cli.py` tự ghi chỉ dùng khi không có broker trả lời. Test đi qua `ControlBroker` thật rồi đọc tệp.
9. **Xuống dòng:** `validation.py` và `be_batch.py` ở `98e45fe` lẫn hai kiểu xuống dòng. Đưa về đúng kiểu gốc CRLF của hai tệp, trong một commit riêng.

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-115 | C | kho Codex chỉ có **một** tệp, sửa lần cuối 01/12; cửa sổ từ 05/12 00:00 (giờ của phiên) tới 18/12; hai ca: tên tệp có ngày, tên không có ngày | 05 → 17/12 `COVERED` 0, `missing` rỗng, `COMPLETE`; lượt hôm sau chỉ gửi 18 và 19/12 |
| VD-115b | C | (a) thư mục phiên rỗng; (b) kho như VD-115 và thêm một tệp sửa 12/12, ba ca: có dòng không phải JSON, có bản ghi usage sai dạng, chỉ có một dòng cụt không xuống dòng | mọi ngày trước hôm nay `PARTIAL` 0 và trong `missing` |
| VD-115c | C | Codex bản cũ: 05 → 17/12 mỗi ngày một tệp, trong tệp chỉ có `session_meta` và `event_msg` loại `token_count` | không ngày nào `COVERED`; 05 → 17/12 trong `missing` |
| VD-115d | C | Codex: 05 → 10/12 mỗi ngày một tệp bản cũ như VD-115c; 11/12 đã nâng cấp, có lượt đếm được và có cả dòng `token_count` | 05 → 10/12 `PARTIAL` 0, có trong `missing`; 11/12 `COVERED` có lượt; 12 → 17/12 `COVERED` 0 |
| VD-115e | C | Codex bản mới: một tệp mở 05/12, dùng lại và sửa cuối 08/12, có lượt đếm được ngày 05/12, có dòng `token_count` ở 05 và 08/12 | `missing` rỗng; 05/12 `COVERED` có lượt; 06 → 17/12 `COVERED` 0 |
| VD-115f | C | Codex bản cũ: một tệp mở từ 01/10/2025, dùng lại và sửa cuối 16/12/2026; thêm một tệp bản mới có lượt ngày 05/12. Ca hai: giờ sửa của tệp nằm ở năm 2400 (đồng hồ máy từng sai) | 06 → 16/12 `PARTIAL` 0, có trong `missing`; 05/12 có lượt; 17/12 `COVERED` 0. Ca hai: mọi ngày từ ngày mở tới hôm qua `PARTIAL`, không chậm, không lỗi |
| VD-116 | C | 05/12 và 17/12 có lượt; tệp phiên hôm nay được ghi thêm đúng lúc Tool đang đọc, hai ca: thêm một dòng trọn, thêm nửa dòng. Ca ba: tệp của ngày 12/12 được dùng tiếp, ghi thêm lúc đang đọc | 05 → 17/12 `COVERED`, `missing` rỗng; lượt sau không gửi lại các ngày này |
| VD-116b | C | (a) tệp 12/12 cụt đuôi, sửa lần cuối 12/12, đồng thời tệp hôm nay đang được ghi; (b) tệp 12/12 biến mất sau khi Tool chụp danh sách, **trước** khi đọc tới tệp đó; (c) tệp 12/12 bị ghi ngắn lại lúc đang đọc | (a), (b): 12/12 là `PARTIAL`, có trong `missing`. (c): 08/12, ngày không có tệp nào, là `PARTIAL` và trong `missing` |
| VD-117 | C | Claude: tệp cũ sửa lần cuối 23:58 đêm trước `since`, một phiên mới 18/12 | các ngày ở giữa `COVERED` 0, `missing` rỗng |
| VD-117b | C | Codex: tệp duy nhất của ngày 04/12, sửa lần cuối 23:58 đêm trước `since`, có cả bản ghi usage lẫn dòng `token_count` như tệp thật | 05 → 17/12 `COVERED` 0, `missing` rỗng |
| VD-118 | C | lô 1 được nhận, lô 2 nhận 409, mốc mới muộn hơn giờ chạy; số token của ngày trước mốc mới là số nhận biết được | `COMPLETE`, `days` 7 ngày; HTML mới **không** chứa số đó; `missing` không có ngày chưa gửi |
| VD-118b | C | `desktop-agents.json` chỉ có Codex, có lượt Codex 14/12; giữa lượt phiên chỉ còn cho Claude, 409 ở (a) lô 1, (b) lô 2 | mã 2, `tool_not_allowed`, không có HTML mới; (a) `days`, `missing` rỗng; (b) `days` 7 ngày, `missing` đúng 05 → 11/12 |
| VD-118c | C | (a) 409 rồi hỏi lại phiên gặp 503; (b) 409 hai lần, sau khi lô 1 được nhận | mã 6, `days` 7 ngày, không có HTML mới |
| VD-118d | C | người dùng chọn Codex và Claude, cả hai có lượt 05/12; sau lô 1 phiên chỉ còn cho Claude, 409 ở lô 2 | `COMPLETE`, 14 ngày; lô cuối chỉ có Claude; HTML không có số Codex |
| VD-119 | C | lô 1 được nhận, rồi (a) lô 2 nhận 403 `COLLECTION_STOPPED` và `collection-state.json` không ghi được; (b) 409, thu lại gặp lỗi, ba ca: `ReportError`, `sqlite3.OperationalError`, `KeyError`; (b2) 409 ngay ở lô 1 rồi thu lại gặp lỗi; (c) cả hai lô được nhận, lần ghi checkpoint kế tiếp sẽ lỗi; (d) lô 1 được nhận, rồi gặp lỗi lạ (`KeyError`), hai ca: ở lô 2, không có 409; lô 2 gặp 409, dựng lại xong, lô kế gặp lỗi | (a) mã 2 `state_write_failed`, `days` 7; (b) mã 2 `rebuild_failed`, `days` 7, qua app khay thì `scheduled-upload-status.json` ghi đúng `rebuild_failed` và màn hiện câu của mã đó; (b2) mã 2 `rebuild_failed`, `days` rỗng; (c) `COMPLETE`, mã 0, có HTML; (d) mã 2 `desktop_refresh_failed`, `days` 7 |
| VD-120 | C | lượt có ngày bị từ chối và ngày thiếu, chạy `scheduled-run` bản EXE qua `ControlBroker` thật; và qua app khay | đọc `scheduled-upload-status.json` sau mỗi đường: mã 7, `result`, `days` kèm lý do, `missing` |
| VD-121 | W | cửa sổ điều khiển thật với ba lượt: (a) thiếu 13 ngày của hai công cụ, (b) hai ngày bị từ chối, (c) dừng giữa chừng sau 7 ngày | đọc được trọn: khoảng ngày, tên công cụ, **lý do** từ chối. Lưu ảnh chụp vào `PROGRESS` |

Bổ sung cho các VD của §10.10, viết đúng dữ kiện dưới đây:

- **VD-106:** `be-upload`, kho Codex chỉ có lượt 08/12, cửa sổ 05 → 18/12: `missing` in ra đúng 05, 06, 07/12. `missing` rỗng thì khóa này không được in.
- **VD-107:** lượt 08/12, mốc cũ `2026-12-05T00:00:00Z`. Mốc mới `2026-12-11T17:00:00Z` (00:00 ngày 12/12 giờ Việt Nam) ⟹ `missing` **bằng** 05, 06, 07/12. Mốc mới `2026-12-12T00:00:00.123Z` (07:00 sáng 12/12) ⟹ thêm 12/12, vì ngày đó chỉ thu được một phần. Ca ba: mốc mới vẫn trước mọi ngày của lô 1 ⟹ lần dựng lại không gửi lại ngày đã nhận.
- **VD-109:** thêm ca chạy lại khi ngày cũ của công cụ đã xong rồi kho bị xóa ⟹ `missing` chỉ có cặp còn cần gửi.
- **VD-112b (a):** kiểm cả lý do từ chối.
- **VD-113:** thêm ca khóa trạng thái bận: trước POST ⟹ mã 6, không POST; sau lô 1 ⟹ mã 6, `days` 7.

**Bẫy khi viết test:** `desktop_agents.py` giữ `runtime_root` lúc được nạp lần đầu. Nạp nó lần đầu **bên trong** đoạn đang thay `runtime_root` thì mọi ca sau đọc nhầm thư mục của ca đầu, `desktop-agents.json` coi như không có và VD-118b ra sai mà không báo lỗi. Đặt `import ai_collector.desktop_agents` ở đầu tệp test.

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-92 | (1) chỉ coi `ready` là đọc trọn / (2) coi mọi `inconclusive` là đọc trọn / (3) bỏ hai lý do _đang ghi_ / (4) hai lý do đó không xét tệp thuộc ngày nào / (5) bỏ luật _có dùng mà không đếm được_ / (6) luật đó xét cả tệp có lượt đếm được / (7) luật đó chỉ tính ngày sửa cuối của tệp / (8) đếm từ ngày mở tệp với trần số ngày thay vì cắt theo cửa sổ | VD-115 / VD-115b(b), ca dòng cụt / VD-116 / VD-116b / VD-115c, 115d / VD-115e / test mức U: tệp bản cũ mở 05/12, sửa cuối 08/12 ⟹ 05 → 08/12 `PARTIAL` / VD-115f |
| MUT-93 | tệp trong 5 phút trước `since` không được xét ngày sửa | VD-117 |
| MUT-94 | giữ ảnh chụp cũ sau 409 / chỉ bỏ ảnh chụp khi có vé mới | VD-118 / VD-118c |
| MUT-95 | gặp 409 mà `missing` giữ cả ngày chưa gửi | VD-118b(b) |
| MUT-96 | bỏ bắt `StateWriteFailed` / bỏ bắt lỗi khi thu lại / chỉ bắt `OSError` và `ValueError` khi thu lại / chỉ bắt khi đã có lô được nhận / trả lại lần ghi checkpoint cuối / bỏ `rebuild_failed` khỏi `WORKER_ERRORS` / lỗi nào cũng ghi `rebuild_failed` / hễ từng gặp 409 là ghi `rebuild_failed` | VD-119 (a) / (b) / (b) / (b2) / (c) / (b) qua app khay / (d) / (d) ca hai |
| MUT-97 | broker bỏ `days` hoặc `missing` khi ghi `scheduled-upload-status.json` | VD-120 |
| MUT-98 | màn bỏ lý do từ chối / nuốt `StateBusy` khi ghi checkpoint / `be-upload` bỏ `missing` khi dừng / gửi lại ngày đã nhận sau 409 | VD-112b(a) / VD-113 / VD-106 / VD-107 |
| MUT-99 | bỏ nhánh dựng HTML bằng đường cập nhật tại máy khi mốc mới đóng cửa sổ | VD-118 |
