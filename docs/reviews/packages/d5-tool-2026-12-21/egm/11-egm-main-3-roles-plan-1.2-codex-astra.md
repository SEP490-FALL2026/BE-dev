> Báo cáo **nguyên văn** của Codex `gpt-6.3-astra`, effort high, chỉ đọc, 22/12/2026. EGM ba vai chính trên PLAN-5A 1.2. Job `task-mxyop0ao-x61t3f`.

# Review EGM — PLAN-5A 1.2

**Kết luận chung: chưa đạt.** Còn 5 Critical, 10 Required và 1 Nit.

Đã đối chiếu `SPEC-5A.md` 0.9.3, `egm/10` và mã tại hai mốc:

- BE `657c21167`. Checkout hiện tại ở `f2533c43d`, `origin/dev` cục bộ ở `9cc84ef36`. Mã `src`, test và Prisma không khác mốc yêu cầu.
- Tool-SEP `origin/main` `8d6283879`, đọc bằng `git show`.

Không lặp lại các phát hiện của `egm/10` đã được xử lý đầy đủ.

Quy ước đường dẫn trong báo cáo: `A/` là `ai_collector/` của Tool-SEP. Các số dòng PLAN và SPEC đều thuộc gói `d5-tool-2026-12-21`.

---

## 1. Design Critic

| ID | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| DC-01 | **Critical** | §3 T1a, T1c, dòng 94–96, 110–113 | **Tiến trình setup có thể ghi dữ liệu tài khoản cũ sau khi đổi người giữ.** `A/desktop_setup.py:503–537` chỉ giữ `.Setup` trong `ensure_clis`. Sau khi nhả khóa, `setup_main` mới gọi `check_accounts` và ghi `desktop-setup.json` tại dòng 554–571. Nếu ghi danh mới chen vào khoảng này, việc giữ cả hai khóa khi wipe vẫn không bảo đảm setup cũ đã kết thúc. Trái giả định SPEC:135 và VD-8. | “T1a giữ `.Setup` xuyên suốt lượt setup, gồm kiểm tài khoản và ghi trạng thái cuối. Kiểm lại vé trước khi ghi. T1c thêm barrier giữa `ensure_clis` và `check_accounts`, xác nhận không có dữ liệu lần cũ xuất hiện sau wipe.” |
| DC-02 | **Critical** | §3 T1c, dòng 85, 96 | **Danh sách giữ có thể giữ nguyên báo cáo của người cũ.** SPEC:142 giữ `desktop-setup-downloads/` vì giả định chỉ chứa tệp cài CLI. Tuy nhiên `A/report.py:611–619,815–838` cho phép `output_dir` là bất kỳ thư mục con nào trong `R`. Báo cáo tổng hợp và bản xem hội thoại đều có thể nằm trong `desktop-setup-downloads/`. VD-8 đã yêu cầu xóa báo cáo tùy chỉnh. | “T1a cấm đặt `output_dir` trong thư mục dành cho bộ cài. T1c kiểm cả dữ liệu tồn tại từ bản cũ trong `desktop-setup-downloads/`, chỉ giữ thành phần bộ cài đã xác minh. Thêm biến thể VD-8 có HTML và `.partial` trong thư mục này.” |
| DC-03 | **Critical** | §3 T1b–T1c, dòng 95–96 | **Watcher có thể giữ tệp khóa khiến việc xóa không hoàn tất.** `A/agy_account_usage.py:307–336` giữ `antigravity-account-usage.lock` trong toàn bộ vòng đời watcher. `_watch` tại dòng 339–366 chạy vòng lặp dài hạn. Chỉ đóng ledger khi `DENY` theo SPEC:95 vẫn để tệp khóa mở. PLAN chưa giao cơ chế dừng watcher của tiến trình khác khi wipe theo SPEC:135. | “T1b/T1c bổ sung cơ chế yêu cầu watcher dừng khi lần ghi danh đóng, nhả cả ledger và `watcher_lock`, xác nhận đã nhả trước khi xóa. Không dừng được thì `wipe_incomplete`, không POST ghi danh. Kiểm bằng watcher chạy ở tiến trình riêng.” |
| DC-04 | **Required** | §3 T1c và §4, dòng 96, 125 | **Hai Windows user có thể dùng chung `R` dù có hai `B`.** `A/runtime.py:10–17` đặt runtime cạnh chương trình. `A/desktop_windows.py:87–88` tạo mutex theo SID. Hai người chạy cùng thư mục cài có thể ghi, dọn hoặc thay binding của cùng một `R` dưới hai bộ khóa độc lập. Ca kiểm dòng 125 mới yêu cầu mỗi người một `B`. | “VD bổ sung phải dùng hai SID, hai `B` và cùng thư mục chương trình. Chốt cách bảo đảm `R` riêng theo người dùng hoặc từ chối dùng chung `R` trước mọi thao tác đọc, ghi và xóa. Đưa `runtime.py` vào phạm vi nếu thay cách xác định `R`.” |
| DC-05 | **Required** | §3 T1a–T2, dòng 94–97 | **PR-T1 có thể gửi trạng thái đăng nhập và quota lên BE.** `A/be_uploader.py:195–215` mặc định dựng và POST snapshots. PLAN đưa `acceptFromAt` vào T1a để ghép B0, nhưng đến T2 mới bỏ gửi trạng thái. SPEC P12 và §3.4 yêu cầu 5A chỉ gửi usage. | “Đưa việc ngừng dựng và gửi `ai-tool-status-snapshots` vào T1a trước khi ghép với B0. Giữ xử lý checkpoint và biên nhận ở T2. Thêm kiểm tra không POST snapshots ngay tại mốc PR-T1.” |

**Phần chưa kiểm:** Tranh chấp tiến trình Windows thực, quyền ACL của thư mục cài dùng chung, khả năng xóa khi SQLite và watcher còn mở, các điểm mất điện thực tế.

**Kết luận vai Design Critic: chưa đạt.**

---

## 2. Codebase Details

### 2.1. Các đường đọc dữ liệu Tool chưa được giao đủ

**Cột Tệp hiện chưa phủ hết các đường đọc có ảnh hưởng đến quyền thu.** Có những đường đã có tệp gọi bên ngoài nhưng bộ đọc bên trong vẫn tự mở rộng phạm vi hoặc tự chọn cửa sổ thời gian.

| ID | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| CB-01 | **Critical** | §3 T1a, dòng 94, 101 | **Thiếu `A/setup.py`.** `setup.py:23,33–46,105–116` dò toàn bộ kho, gồm `agy-app`, Command Code và OpenCode. `setup.py:84–102` còn tự bổ sung `agy-app` khi đã chọn Antigravity. Đường gọi gồm `A/__main__.py:158–165`, `A/desktop_worker.py:353–370,444–446,554–556` và lần đầu chạy `scripts/run_local_report.ps1:117–126`. SPEC:104 yêu cầu lọc trước bước tìm kho. | “Thêm `A/setup.py` vào T1a. Truyền tập công cụ và store được phép xuống `discover`, `write_setup_config`, `complete_agy_profile_sources`. Khi chạy thật, không dò hoặc tự bổ sung `agy-app`. VD-1c kiểm cả lần đầu chưa có config và config cũ.” |
| CB-02 | **Critical** | §3 T1a–T1b, dòng 94–95, 109 | **Các bộ đọc tài khoản không nhận mốc ghi danh.** `A/claude_enterprise.py:34–46` luôn truy vấn 30 ngày. `A/codex_account_snapshots.py:29–47,66–82,206–219` lấy cả `lifetimeTokens`, danh sách ngày và snapshot cũ. `A/claude_usage.py:238–263,319–351` lọc theo hạn lưu khi ingest và đọc ledger. `A/agy_account_usage.py:369–390` gọi `_discover_accounts` và đọc ledger trước khi gọi `check` ở dòng 424. Tệp AGY này chỉ được giao T1b. SPEC:106 yêu cầu mọi đường đọc thật tuân thủ `acceptFromAt`. | “Thêm `claude_enterprise.py`, `codex_account_snapshots.py`, `claude_usage.py`, `agy_account_usage.py` vào T1a theo phần đọc báo cáo. T1b thêm `claude_usage.py` cho ingest. Truyền mốc ghi danh tới bộ đọc và truy vấn thực, loại số tổng hợp không tách được phần trước mốc. Kiểm báo cáo từ các nguồn này trong VD-1d.” |
| CB-03 | **Required** | §3 T1a, dòng 94, 101 | **`hooks-install` gọi trực tiếp script vẫn mở SQLite trước mốc T1b.** `A/desktop_cli.py:51–53` gọi installer, nhưng `setup.ps1:188–192` còn chạy trực tiếp script. `scripts/install_agy_invocation_hooks.py:227–230` mở hai ledger. PLAN chỉ cho sửa installer ở T1b, trong khi SPEC:98,421 giao đường J cho T1a. | “Cho phép sửa `scripts/install_agy_invocation_hooks.py` từ T1a. Kiểm trực tiếp trước nhánh cài đặt mở ledger, kể cả gọi script độc lập. Giữ đường `--uninstall` hoạt động khi `CLOSED` để dọn dữ liệu. T1b bổ sung kiểm nhóm đồng ý.” |
| CB-04 | **Required** | §3 T1a–T1b, dòng 94–95 | **Chưa giao các bộ đọc phụ có cửa sổ riêng.** `A/agy_invocation_steps.py:12–35` mở và đọc phần transcript trước offset. `A/agy_cli_account.py:95–106` đọc email trong SQLite theo tuổi snapshot. `A/agy_hook_health.py:209–228` truy vấn cả `agy-app` trong 30 ngày. `A/context.py:71–97` mặc định dò mọi provider, và `A/provider_status.py:996` gọi nó không truyền tập đã lọc. | “T1a giới hạn `execution_context` theo tập đã lọc, giới hạn `_usage` theo mốc và `agy-cli`. T1b giao `agy_invocation_steps.py`, `agy_cli_account.py` để kiểm mốc đối với transcript phụ và snapshot danh tính. Bổ sung spy trước thao tác mở hoặc dò nguồn.” |
| CB-05 | **Required** | §3 T1a–T1c, dòng 94–96 | **Thiếu đường truyền mã lỗi mới.** `A/desktop_errors.py:4–30,33–37,76–86` lọc mã theo danh sách cố định. `A/desktop_jobs.py:58–64` và `A/desktop_worker.py:243–253` dùng các bộ lọc đó. `codex_quota_missing`, `rebind_required` và `wipe_incomplete` chưa có trong danh sách. | “Thêm `desktop_errors.py` vào các task phát sinh mã mới. Giữ mã công khai và lý do bỏ qua tài khoản qua setup, worker và UI. Kiểm riêng VD-7, VD-8e và lỗi wipe qua ranh giới tiến trình.” |

### 2.2. Sai lệch ở BE và danh sách tệp

| ID | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| CB-06 | **Required** | §2 B0, dòng 59 | `src/cli/seed/steps/collector-history.policy.spec.ts:58` gọi trực tiếp `historyUsageBody` với bốn tham số. PLAN giao sửa hàm dựng body ở `collector-history.policy.ts:48–51` nhưng bỏ sót caller này khi thêm mốc bắt buộc. README usage theo SPEC:273 cũng chỉ được giao ở B2. | “B0 thêm `collector-history.policy.spec.ts` và `U/README.md`. Khi thay chữ ký `historyUsageBody`, cập nhật cả test gọi trực tiếp, dùng mốc cố định hợp lệ. Đồng bộ luật P20 trong commit B0.” |
| CB-07 | **Required** | §1 và §2–3, dòng 11–12, 59–61, 93–98 | Quy tắc sửa ngoài cột **Tệp** là GAP xung đột với chính bảng task. Phần lớn test được giao ở cột **Test**, không có trong cột **Tệp**. `openapi.json` cũng bắt buộc sinh ở B0 theo SPEC:273. | “Phạm vi được sửa của task là hợp hai cột Tệp và Test, cộng đầu ra bắt buộc từ generator đã ghi rõ. Đánh dấu tạo mới, sửa hoặc xóa và ghi đường dẫn đầy đủ cho từng tệp.” |
| CB-08 | **Nit** | §2, dòng 22 | `test/support/devices-harness.ts:8–107` chứa **sáu** interface gồm `DeviceWire`, `NoticeWire`, `MyDeviceWire`, `StopRequestWire`, `CredentialWire`, `SessionWire`. PLAN ghi năm. | “Di chuyển sáu interface `…Wire` ở dòng 8–107 sang `devices-harness.types.ts`, import và xuất lại nguyên tên.” |

### 2.3. Những bộ đọc ngoài cột Tệp cần có kiểm chứng tại caller

Các tệp sau có thể giữ nguyên mã nếu task tương ứng chứng minh cổng chặn được trước khi gọi chúng. Nên ghi rõ vào bảng kiểm đường đọc để tránh bỏ sót.

| Đường | Bộ đọc thực trên `origin/main` | Task cần kiểm |
|---|---|---|
| Đọc quota và danh tính Codex | `A/desktop_codex_status.py:57–73` | T1a, T1b |
| Đọc trạng thái Antigravity | `A/desktop_agy.py:49–73` | T1a |
| Đọc tài khoản và quota Claude | `A/claude_accounts.py:50–72` | T1a |
| Kiểm kê lịch sử Antigravity | `A/agy_local.py:106–145` | T1a |
| Đọc nội dung JSONL và metadata người tạo | `A/reader.py:194–235` | T1a, T2 |
| Ghi email từ statusLine | `A/agy_cli_account.py:64–92` | T1b |
| Đăng nhập và giữ bằng chứng đăng nhập trong bộ nhớ | `A/desktop_jobs.py:102–115,146–175` | T1a, T1c |
| Truyền lựa chọn giữ/xóa dữ liệu sang worker gỡ | `A/desktop_uninstall_launcher.py:72–91,177–183,198–200` | T1c |

**Phần chưa kiểm:** Không chạy TypeScript compiler, architecture gate, OpenAPI generator, Python hay EXE. Chưa xác minh động rằng các caller sau khi sửa thực sự chặn hết bộ đọc phụ.

**Kết luận vai Codebase Details: chưa đạt.**

---

## 3. Implementation Readiness

| ID | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| IR-01 | **Required** | §2 B0, dòng 22, 59 | **Fixture chưa xác nhận không lấy được mốc hợp lệ từ phiên.** `credential-session.policy.ts:27–29` trả `acceptFromAt: null` khi dừng hoặc chưa xác nhận. `test/integration/usage/usage-intake.integration-spec.ts:125–142` dựng một batch trước xác nhận rồi dùng lại sau xác nhận. `devices-stop-request.integration-spec.ts:102–107` dựng batch sau khi dừng. Nếu lấy nguyên `null` từ GET, DTO bắt buộc sẽ trả 422 trước khi kiểm trạng thái 403. | “Ca chưa xác nhận dùng body có thời điểm hợp lệ cố định để kiểm 403, sau xác nhận GET lại và dựng body mới. Ca dừng giữ mốc của phiên ACTIVE trước khi dừng. Kiểm riêng thiếu trường nhận 422. VD-27e không dùng body `null` để chứng minh 403.” |
| IR-02 | **Required** | §3 T1a, dòng 94, 100–101 | **Không thể giữ toàn bộ suite xanh khi tắt các lệnh hàng L với danh sách test hiện tại.** `tests/test_runner.py:127–139` đòi `once` thành công và `run` thực sự chạy. `test_canary.py:244–251`, `test_gemini_report.py:158–164`, `test_gemini_audit.py:227–234`, `test_agy_local.py:407–423` đều đòi hành vi CLI cũ. `test_doctor.py:91–99` đòi mã 0 khi chưa có phiên. SPEC:98–100 đổi các hành vi này. | “T1a nhận các suite CLI trên và `test_agy_transcript.py:304–312`. Chuyển kiểm thuật toán dữ liệu tổng hợp xuống hàm bên trong, kiểm CLI thật theo `command_disabled` hoặc `DENY`, giữ kiểm không tạo DB và không đọc hồ sơ.” |
| IR-03 | **Required** | §3 T1a–T1c, dòng 94–96, 100 | **Một số test cũ vẫn bắt buộc hành vi mà SPEC đã bỏ, hoặc được giao sai mốc.** Bảng dưới liệt kê các ca xác định được. | “Bổ sung các test bên dưới vào đúng task thay đổi hành vi. Dựng state, binding, credential và consent giả trong hồ sơ tạm cho ca được phép. Không tạo cờ bỏ qua cổng để giữ test xanh.” |
| IR-04 | **Required** | §3 T2–T3, dòng 97–98 | **`MUT-10i` được giao toàn bộ cho T2 nhưng ba biến thể cần T3.** SPEC:319,391 giao VD-12f(c)(d)(e) cho T3. Cột Tệp T3 cũng thiếu `be_uploader.py` và `desktop_worker.py`, nơi xử lý lượt gửi, dựng lại và nhận tập công cụ. | “T2 nhận MUT-10i tương ứng VD-12f(a)(b). T3 nhận phần (c)(d)(e), được sửa `be_uploader.py`, `desktop_worker.py` và test retry liên quan. Chốt giao diện truyền đồng ý của lượt qua lần dựng lại.” |
| IR-05 | **Required** | Thứ tự dòng 7, §3 dòng 100, cuối PLAN | **VD-25 chưa có task E chính thức.** Dòng 7 chỉ nêu thời điểm cuối. SPEC:427–431 còn yêu cầu ghép thử ngay khi có PR-T2 bản đầu, chạy lại VD-25 trên bản cuối, đóng gói tại T1c/T3 và ghi số test bị skip. | “Thêm task E nhận VD-25, người thực hiện, fixture, hai SHA, bằng chứng và tiêu chí dừng. Ghi hai mốc ghép thử theo SPEC §7. T1c và T3 ghi riêng kết quả build ZIP, test Windows và số skipped.” |

### Các test bị bỏ sót thuộc IR-03

| Gói | Bằng chứng | Điều phải sửa trong PLAN |
|---|---|---|
| T1a | `tests/test_claude_integration.py:28–40`, `test_desktop_agent_selection.py:175–189` | Hai ca gọi `local-report` với runtime tạm chưa có phiên nhưng vẫn đòi thành công. Thêm fixture được phép và giữ kiểm lọc nguồn. |
| T1a | `tests/test_desktop_runtime.py:94–114,128–141` | `hooks-install` phải thành công và tạo ledger trong hồ sơ chưa ghi danh. Thêm fixture phiên hợp lệ cho nhánh cài, giữ ca gỡ khi bị cấm. |
| T1b | `tests/test_desktop_accounts.py:66–88,107–116` | Test tự logout hiện được giao sửa tại T1a, trong khi SPEC:420 giao thay đổi hành vi ở T1b. |
| T1b | `tests/test_desktop_app.py:63–71,107–120`, `test_desktop_claude_telemetry.py:32–46,54–68` | Đang đòi tự bật startup, tự chuẩn bị hook và tự cài telemetry. Bổ sung fixture đồng ý riêng từng nhóm. |
| T1b | `tests/test_portable_agy_package.py:108–116`, `test_agy_windows_attribution.py:59–66,103–107`, `test_setup_script.py:47–68` | Setup không tương tác vẫn được kỳ vọng cài hook hoặc kiểm đăng nhập. Cần sửa theo P16 và cổng quyền thu. |
| T1c | `tests/test_be_uploader.py:86–94` | Credential còn hoạt động nhưng nhập mã khác vẫn được kỳ vọng gọi BE rồi nhận `enrollment_code_invalid`. VD-8b(a) yêu cầu `already_enrolled`, không POST. |
| T1c | `tests/test_desktop_uninstall_ui.py:140–150` | Test Windows yêu cầu checkbox xóa mặc định bỏ chọn và lấy lựa chọn người dùng. SPEC:175 đã bỏ lựa chọn giữ dữ liệu. |

### Kiểm độ phủ VD và MUT

Đếm trực tiếp các hàng tại SPEC:286–348 và 354–414. Các khoảng trong PLAN được hiểu theo mã thực sự tồn tại trong SPEC, bao gồm hậu tố chữ và `8b2`.

| Task | VD nhận chính | Số VD | Số MUT |
|---|---|---:|---:|
| T1a | 1–1g, 2, 3, 6, 6b | 10 | 9 |
| T1b | 4, 5, 5b, 5c, 7, 7b, 7c | 7 | 7 |
| T1c | 8–8i, 9 | 10 | 14 |
| T2 | 10–16c | 17 | 16 |
| T3 | 17, 18, 18b, 19 | 4 | 2 |
| B0 | 26, 26b, 27e | 3 | 2 |
| B1 | 20, 20b, 20c, 21 | 4 | 3 |
| B2 | 22–24, 26c | 7 | 8 |
| E | 25 — thiếu hàng task trong PLAN | 1 | 0 |
| **Tổng duy nhất** | | **63** | **61** |

- **VD: 62/63** có hàng task chính thức trong PLAN. VD-25 được nhắc ở dòng 7. Các VD chia nhiều gói gồm 1d, 3, 6 và 12f đã tính một lần.
- **MUT: 61/61** có mã thuộc phạm vi một task. `MUT-10i` chưa được chia đúng mốc thực hiện theo IR-04.
- Số liệu trên phản ánh độ phủ phân công. Chưa có bằng chứng thực thi mutation.

**Phần chưa kiểm:** Chưa chạy suite, mutation, PostgreSQL 17, race/barrier, crash recovery, Windows ZIP, CI hoặc VD-25.

**Kết luận vai Implementation Readiness: chưa đạt.**

---

**Verdict giao code: chưa đạt.** Cần xử lý trước các Critical về giới hạn nguồn, mốc ghi danh, khóa setup, watcher và phạm vi xóa dữ liệu. Sau đó chốt lại danh sách test từng gói để điều kiện toàn bộ suite xanh có thể thực hiện được.

Toàn bộ review chỉ đọc cục bộ. Không sửa hoặc tạo tệp, không commit, không chạy test và không gọi mạng.
