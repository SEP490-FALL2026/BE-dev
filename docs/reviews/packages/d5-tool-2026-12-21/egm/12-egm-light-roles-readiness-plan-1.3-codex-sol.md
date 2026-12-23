> Báo cáo **nguyên văn** của Codex `gpt-6.2-sol`, effort high, chỉ đọc, 22/12/2026. EGM bốn vai nhẹ + readiness xác nhận (lượt 1) trên PLAN-5A 1.3 / SPEC-5A 0.9.4. Job `task-mxyplde5-hm8hny`.

**Chưa đạt để giao code.** PLAN 1.3 còn thiếu đường đồng bộ cho các lệnh có thể mở hoặc ghi tệp trong `R` lúc xóa. Bảng phân công đã có đủ 67 VD, nhưng chưa ghi rõ `MUT-13b` và chưa bao phủ hết các đường đọc của Tool-SEP.

Đã đối chiếu [PLAN-5A 1.3](</D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d5-tool-2026-12-21/PLAN-5A.md>), [SPEC-5A 0.9.4](</D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md>) và diff `f2533c43d` → `0439bb20c`. Mã BE trên `origin/dev` `e291f7126` khớp mốc `657c21167` của PLAN trong `src`, `test`, `prisma` và `openapi.json`. Tool-SEP được đọc tại `origin/main` `8d6283879`. Trong báo cáo, `A/` là `ai_collector/` của Tool-SEP.

## 1. Zoom Out

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Critical** | PLAN §3 T1c, SPEC §3.3 | **Khóa app khay xác định ai được xóa, nhưng chưa bảo đảm các đường khác đã nhả `R`.** `local-report` chạy trực tiếp qua `A/__main__.py:180–254`, đọc SQLite và sinh HTML mà không đi qua `.Refresh` của worker. Cả nhánh `--demo` cũng ghi vào `R/reports`. Vì vậy câu “không còn […] worker” ở SPEC:146 chưa đủ để kết luận `R` đã rảnh. | “Dùng chung `.Refresh` cho các đường báo cáo độc lập có mở hoặc ghi `R`, kể cả `--demo`. Worker truyền lease đang giữ vào hàm báo cáo. Sau khi nắm lease, đường đọc dữ liệu thật kiểm lại binding và vé. Thêm ca báo cáo độc lập chạy đồng thời với wipe.” |
| **Required** | PLAN §3, `runtime_lease`, T1c | **Bộ gỡ đã có chỗ lấy đúng ba khóa.** `A/desktop_uninstall.py:93–105,309–324` dừng app rồi gọi `_idle()` để giữ `SingleInstance` → `.Setup` → `.Refresh`. Nếu thêm `runtime_lease()` bên trong `_idle()`, bộ gỡ gặp chính tên khóa nó đang giữ. | “Chuyển phần lấy ba khóa của `_idle()` sang cùng một đường dùng `runtime_lease()` sau bước `stop`. Truyền lease đó đến `wipe_runtime`; dùng cùng hạn chờ 10 giây của SPEC.” |

**Chưa kiểm:** Tranh chấp tiến trình trên Windows và khả năng xóa tệp do trình duyệt giữ.  
**Kết luận: chưa đạt.**

## 2. Inventive Catalyst

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Required** | SPEC §3.1 G, §3.3, PLAN T1b–T1c | **Watcher chỉ kiểm ở đầu vòng thì chưa có giới hạn nhả khóa như SPEC yêu cầu.** `A/agy_account_usage.py:88–142,339–364` có hai lượt dò tài khoản, nhiều lời gọi cục bộ với timeout 2 giây **mỗi lời gọi**, một lượt đọc transcript, rồi mới ngủ. Giảm `sleep` xuống 2 giây vẫn có thể làm watcher bản mới giữ tệp quá 10 giây. | “Chia lượt watcher thành các bước có hạn chung. Kiểm lại cổng giữa các bước và trước ghi; hết hạn hoặc `DENY` thì đóng ledger và nhả tệp khóa. VD-8m thêm ca dò nhiều hub chậm.” Chi phí là một lượt có thể bỏ dở và thu lại ở vòng sau. |
| **Critical** | SPEC §3.3, PLAN T1b–T1c, `TrayFiles.release()` | **Đóng receiver của app khay chưa dừng receiver chạy độc lập.** `A/__main__.py:119–128` gọi `serve(root)` trực tiếp. `A/claude_otel.py:87–116,252–264` cho tiến trình đó xử lý request và mở ledger trong `R`. Nó không nằm trong đối tượng `TelemetryReceiver` mà app khay đóng. | “Đăng ký rõ `claude-telemetry serve` như một bộ ghi nền. Mọi tiến trình receiver kiểm cổng trước khi mở SQLite và giữ `state.lock` xuyên suốt bước kiểm lại → mở → ghi → đóng. `close_enrollment` nhả `state.lock` trước khi app khay chờ receiver dừng.” Chi phí là thao tác đóng lần ghi danh có thể chờ một giao dịch ghi đang hoàn tất. |

**Chưa kiểm:** Deadline trên watcher thật và receiver đang xử lý request đồng thời với wipe.  
**Kết luận: chưa đạt.**

## 3. Comprehension

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Critical** | PLAN §3 T1a, dòng 93 và 161 | **“Lọc cuối trước khi đọc” chưa cho biết phải lọc trước hàm nào có dò kho.** `A/report.py:629–656,693–716` đã gọi `is_dir()` khi nạp cấu hình. `A/desktop_worker.py:353–370` cũng dò kho trong bước tự bổ sung nguồn. Lọc mô hình sau các điểm đó vẫn trái SPEC:105 và VD-1c. | “Lọc cấu hình thô theo công cụ và store trước `load_report_config` và trước mọi lần `profile_store(...).is_dir()`. Tự bổ sung chỉ từ tập được phép. Giữ lần lọc cuối trước khi gọi bộ đọc. VD-1c đặt spy tại cả chỗ dò thư mục và chỗ mở tệp.” |
| **Required** | PLAN §3, giao diện cổng và T1c | **Điểm vào không nhận `--state` chưa có chỉ dẫn chọn `B` trước khi gọi cổng.** `local-report` lấy `--config`, `desktop-setup` lấy tùy chọn setup, callback dùng `runtime_root()`, còn lịch có `--state` riêng. SPEC:42,59,61 yêu cầu mỗi `R` dùng `stateDir` đã gắn. Chỉ nói “`B` mặc định của lịch” ở màn ghi danh chưa giải quyết bản cài đã gắn một `B` tùy chỉnh. | “Sau kiểm chủ thư mục, điểm vào không có `--state` lấy `B` từ binding. Điểm vào có `--state` đối chiếu đường dẫn chuẩn hóa với binding. Chỉ dùng mặc định của lịch khi bắt đầu ghi danh bản chưa gắn. Thêm ca cùng một `R` đã gắn `B` tùy chỉnh qua app khay, CLI và callback.” |
| **Required** | PLAN §3 T1a–T1b, dòng 98–115 và 166 | **Tên `since` đang chỉ hai ngưỡng khác nhau.** `Ticket.since` chỉ là `acceptFromAt`, trong khi SPEC:107 yêu cầu `max(since của cấu hình, acceptFromAt)`. Đường gọi lồng từ `A/agy_account_usage.py:384–389,422–424` sang kiểm hook còn có cửa sổ riêng tại `A/agy_hook_health.py:209–218`. | “Tại điểm vào, tính mốc hiệu lực từ cấu hình và vé. Truyền mốc đó xuyên qua các bộ đọc lồng, gồm `report_snapshot` → `check` → `_usage`. Từng truy vấn áp thêm hạn lưu riêng. VD-1d kiểm cả trường hợp mốc cấu hình muộn hơn vé.” |

**Chưa kiểm:** Các lời gọi sau khi code truyền `B`, vé và mốc hiệu lực qua đủ tầng.  
**Kết luận: chưa đạt.**

## 4. Structural và Style

| Mức | Mục | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|
| **Required** | PLAN §3, dòng 142–146 và 171 | Bảng T2 cho sửa `reader.py`, trong khi danh sách “Bộ đọc không sửa” cũng chứa tệp này. Cùng dòng giao spy cho `agy_invocation_steps.py` ở T1b trong `test_collection_gate_paths.py`, nhưng tệp test chỉ được giao ở T1a. Theo ranh giới dòng 11, coder có thể phải ghi GAP ngay khi làm đúng yêu cầu. SPEC:103 yêu cầu kiểm từng đường đọc. | “Đổi tiêu đề thành ‘Bộ đọc giữ nguyên theo gói’. Ghi `reader.py`: giữ ở T1a, sửa ở T2. Giao spy của `agy_invocation_steps.py` cho `tests/test_background_writers_gate.py` ở T1b và ghi thẳng vào hàng T1b.” |
| **Required** | PLAN §3, hàng E và tiêu chí dừng | Lần ghép đầu chỉ đòi T2 và B0, nhưng được ghi là chạy kịch bản VD-25 với tiêu chí dừng chung. VD-25 yêu cầu khuyến nghị của E đổi ngay khi gửi. Hành vi đó thuộc B2 theo SPEC §4.2, nên một lần ghép đúng kế hoạch vẫn có thể thất bại vì thiếu B2. | “E lần 1 chạy phần tương thích T2–B0 và ghi các bước còn chờ B2/T3. Nếu dùng kết quả lần 1 để đánh giá phản ứng G4, phải có B2. E lần 2 chạy trọn VD-25 trên hai SHA cuối.” |
| **Nit** | PLAN §1 và §2–3, cột Tệp/Test | Phạm vi sửa được dùng như danh sách cho phép, nhưng cú pháp trộn đường dẫn đầy đủ, tên trần và tên thiếu đuôi. Chẳng hạn `TI/devices/devices-stop-request` trong B0 là `test/integration/devices/devices-stop-request.integration-spec.ts`, còn `tests/be_fake.py` và `test_be_uploader` dùng hai quy ước khác nhau. SPEC:295 giao chính các caller này. | “Dùng đường dẫn tương đối theo repo trong hai cột Tệp/Test, với tiền tố đã định nghĩa và đủ đuôi tệp. Liệt kê đầu ra sinh tự động theo task gọi generator.” |
| **Nit** | PLAN §4, dòng 192 và 200 | `GAP (c)` chưa có định nghĩa. Câu “vẫn xóa được; không được thì…” cũng không chỉ ra kết quả nào được coi là đạt khi trình duyệt giữ tệp. SPEC:146 và VD-8c đã chốt nhánh lỗi. **Style: CALIBRATE.** | “Nếu Windows cho xóa báo cáo thì tiếp tục. Nếu hết hạn thử lại mà tệp còn bị giữ, trả `wipe_incomplete`, ghi đúng đường dẫn và dừng trước POST. Kết quả khác thì ghi GAP.” |

Đã soát phân cấp tiêu đề, bảng, khối mã, tham chiếu và toàn bộ checklist Style, gồm giọng văn, độ chính xác của tuyên bố, từ đệm, thuật ngữ mơ hồ, nhận xét chủ quan, trùng ý và câu rào trước.

**Chưa kiểm:** Kết quả render Markdown và các gate tài liệu.  
**Kết luận: chưa đạt.**

## 5. Implementation Readiness

### Xác nhận các điểm trong `egm/11`

| Điểm | Đạt / chưa | Bằng chứng |
|---|---|---|
| DC-01 | **đạt** | PLAN:118 chuyển lease lên `setup_main`. SPEC:91 yêu cầu giữ qua lần ghi cuối và kiểm lại vé. VD-8l có barrier trước `check_accounts`, đúng khe giữa `ensure_clis` và lần ghi cuối ở `A/desktop_setup.py:503–571`. |
| DC-02 | **đạt** | Bỏ cả `desktop-setup-downloads/` khỏi danh sách giữ xử lý được dữ liệu cũ, đồng thời giữ tính năng `output_dir`. `A/report.py:611–619` cho ghi vào thư mục con này. SPEC:163, VD-8 và MUT-8s kiểm đúng trường hợp HTML và `.partial` đã nằm ở đó. |
| DC-03 | **chưa** | Nhả ledger và tệp khóa khi `DENY`, kèm bên xóa chờ tối đa 10 giây, phù hợp hướng đã chọn. Còn thiếu cách bảo đảm watcher bản mới tới được điểm kiểm trong hạn, theo `A/agy_account_usage.py:88–142,339–364`. Áp câu sửa ở báo cáo Inventive Catalyst. |
| DC-04 | **chưa** | Quyết định Owner về `owner.json` xử lý đúng chênh lệch giữa `R` cạnh bản cài và mutex theo SID. Còn đường `S/scheduled_upload.ps1:7–9,46–49` đụng `R` trước hoặc ngoài lệnh đã kiểm chủ. `S/run_local_report.ps1:116–126,140` cũng kiểm tệp trong `R` trước khi gọi Python. **Sửa:** đưa thao tác trên `R` vào điểm vào đã kiểm chủ, gồm cả nhánh lịch đóng gói; thêm spy cho hai wrapper. Khi dọn nhiều `R`, kiểm chủ từng `R` trước khi xóa. |
| DC-05 | **đạt** | PLAN:159–160 bỏ dựng/gửi snapshots trong cùng commit với thân usage mới ở T1a. VD-15b kiểm trực tiếp đường POST bên `A/be_uploader.py:195–215`. |
| CB-01 | **chưa** | T1a đã nhận `setup.py`, nhưng chưa chốt lọc cấu hình thô trước các lần dò kho trong `A/report.py` và `A/desktop_worker.py`. Áp câu sửa ở báo cáo Comprehension. |
| CB-02 | **chưa** | Các bộ đọc đã có trong T1a, còn thiếu việc truyền mốc hiệu lực tới `report_snapshot` → `check` → `_usage`. `A/agy_account_usage.py:422–424` gọi `check` chỉ với `now`. VD-1d cần khẳng định riêng số ở kiểm hook, để MUT-1g đổi cửa sổ của riêng bộ đọc này cũng làm test đỏ. |
| CB-03 | **chưa** | Kiểm trong installer `run()` phủ CLI và script trực tiếp. Hai caller nội bộ vẫn gọi `main()` là `A/agy_hook_health.py:269–273` và `A/desktop_worker.py:406`. **Sửa:** đặt kiểm ở thân cài dùng chung trước thao tác mở `R`/ledger, hoặc chuyển cả hai caller sang entry đã kiểm. Giữ đường `--uninstall` chạy khi cổng thu `DENY` và vẫn kiểm chủ thư mục. |
| CB-04 | **chưa** | Giữ nguyên `agy_invocation_steps.py` chỉ đứng vững nếu caller chứng minh được giới hạn. `A/agy_invocation.py:278–303` gọi `response_step_before` **trước** lọc timestamp của phần sau offset. Helper đọc và giải mã phần trước offset rồi dùng kết quả đổi chỉ số bước. **Sửa:** T1b giữ helper nguyên nhưng chỉ gọi khi caller chứng minh toàn bộ đoạn tiền tố được đọc từ mốc hiệu lực trở đi. Nếu không chứng minh được, bỏ hiệu chỉnh tiền tố cho lượt đó. Kiểm ca transcript cắt qua mốc bằng spy. |
| CB-05 | **đạt** | PLAN:164 giao mã cho từng gói và test qua tiến trình con, đúng chỗ `A/desktop_errors.py:4–37,76–86` và `A/desktop_worker.py:243–253` lọc mã. |
| CB-06 | **đạt** | B0 nhận cả `U/README.md` và `collector-history.policy.spec.ts`, gồm caller gọi trực tiếp ở dòng 58. |
| CB-07 | **chưa** | Quy tắc hợp hai cột và đầu ra generator đã sửa. T1b vẫn tham chiếu một tệp spy chỉ được cấp cho T1a, và một số đường dẫn chưa đủ để áp phạm vi cơ học. Áp hai câu sửa tương ứng ở báo cáo Structural. |
| CB-08 | **đạt** | PLAN:22 ghi sáu interface. `test/support/devices-harness.ts:8–107` có đủ sáu khai báo trên `origin/dev`. |
| IR-01 | **đạt** | PLAN:63–66 tách fixture 403 khỏi ca thiếu trường 422. Cách lấy mốc trước khi dừng khớp `devices-stop-request.integration-spec.ts:102–107,280–284`. |
| IR-02 | **đạt** | PLAN:177–178 đã giao các suite CLI nêu trong `egm/11` cho T1a, gồm `test_agy_transcript` và `test_doctor`. |
| IR-03 | **chưa** | Các suite đã nêu trong `egm/11` đều có chỗ. PLAN:182 chỉ giao `test_desktop_frozen.py` cho T1b với lý do logout, trong khi `tests/test_desktop_frozen.py:142–174,444–482` đòi `hooks-check` và `hooks-install` đọc thật, hành vi đã đổi từ T1a. **Sửa:** giao các ca frozen đó cho T1a để dựng phiên giả và kiểm `DENY`; T1b tiếp tục cập nhật fixture đồng ý theo nhóm. |
| IR-04 | **đạt** | PLAN:145–146 chia VD-12f(a)(b) cho T2 và (c)(d)(e) cho T3, đồng thời cấp `be_uploader.py` và `desktop_worker.py` cho T3. Ba biến thể đầu/cuối của MUT-10i khớp thứ tự tại SPEC:421. |
| IR-05 | **chưa** | Đã có task E, hai mốc, Owner chạy, Neon viết kịch bản, và bằng chứng ZIP/skipped ở T1c/T3. Còn thiếu điều kiện để áp tiêu chí G4 ở mốc E đầu, do VD-25 phụ thuộc B2 cho bước đó. Áp câu sửa ở báo cáo Structural. |

### Hai cơ chế xóa `R`

| Cơ chế | Kết quả trên mã hiện tại |
|---|---|
| **Chỉ tiến trình giữ `SingleInstance` được xóa** | Dùng được nếu truyền **đúng instance còn mở** từ `desktop.main` vào app khay, và bộ gỡ dùng đúng một đường lấy lease sau `stop`. `A/desktop_windows.py:101–110,135–144` xác định `acquired` từ sự tồn tại của đối tượng có tên. Tạo lần hai bằng cùng tên trong cùng tiến trình cũng không lấy được. `refresh_lease()` lặp chờ với hạn mặc định 600 giây tại `A/desktop_coordination.py:15–32`. Vì vậy worker phải thoát khỏi `.Refresh` **trước** khi báo tray gắn lại, tray chỉ thử lại sau khi worker kết thúc, và bên xóa phải nhả `state.lock` trước khi chờ watcher/receiver. |
| **Đóng rồi mở `desktop.log`** | Vị trí đóng/mở đã xác định được. `RefreshController` mở log tại `A/desktop_worker.py:110–116`. `RefreshController.close()` còn đánh dấu controller đã đóng và ghi `desktop-state.json` ở dòng 297–319. **Sửa T1c:** tách thao tác tháo và đóng riêng log handler khỏi vòng đời controller. Chặn callback của lượt cũ trước wipe. Chỉ gắn lại một handler sau kiểm tệp còn sót, trong `finally` của thao tác trên tray. Khi app khởi động và chưa dựng controller, thực hiện rebind trước rồi để constructor mở log. Với nhiều `R`, chỉ đóng/mở handler của `R` mà tray hiện giữ. |

Ngoài `desktop.log`, các đường cần kiểm khi xóa gồm SQLite từ `local-report`, receiver chạy độc lập, watcher, và các đường `--self-test`/gỡ hook. `A/agy_hook_health.py:240–257` mở ledger cho self-test; `S/install_agy_invocation_hooks.py:131–135,231–250` đọc metadata và có thể ghi bản sao lưu ngay cả khi gỡ. `S/scheduled_upload.ps1:46–49` còn ghi trạng thái sau khi lệnh con đã trả. PLAN cần chỉ rõ đường nào giữ lease, đường nào phải kết thúc trước wipe, và đường nào được phép chạy bên trong lease đã cấp.

### Độ phủ VD, MUT và đường đọc

| Phạm vi | Kết quả |
|---|---|
| **67 VD** | **67/67 có task.** 60 mã có một task. Bảy mã chia phần theo SPEC là `VD-1d`, `3`, `6`, `8j`, `8l`, `8m`, `12f`. Các mã mới lần lượt là `8j` T1a/T1c, `8k` T1c, `8l` T1a/T1c và `8m` T1b/T1c. Nên ghi rõ phần T1c của `8j`, `8l`, `8m` ngay trong ô đang dùng dải `8 → 8m`. |
| **68 MUT** | **67/68 có phân công rõ** nếu đọc các dải theo mã thực sự có trong SPEC. 65 mã có một task, `MUT-8q` chia theo điểm vào giữa T1a/T1c, `MUT-10i` chia biến thể giữa T2/T3. `MUT-13b` nằm sau `13`, ngoài dải `9 → 13` theo cách đọc literal. Ghi riêng `13b` vào T2; SPEC:431 gắn nó với VD-16b. Các mã mới còn lại đã có chỗ: `1f`, `1g`, `8o` ở T1a; `8p` ở T1b; `8r`, `8s` ở T1c. |
| **Đường đọc Tool-SEP** | **Chưa đủ.** Thiếu trong cả hai danh sách: `S/run_local_report.ps1:116–140` kiểm config trong `R`; `A/desktop_agents.py:16–22` đọc lựa chọn công cụ; `A/agy_hook_registration.py:62–66,104–143` đọc cấu hình hook được gọi từ `A/agy_hook_health.py:315–318`. Thêm hai bộ đọc Python vào danh sách giữ nguyên với caller được kiểm, và giao wrapper PowerShell cho T1a. Ghi rõ `config.py`, `canary.py`, `receiver.py` thuộc đường hàng L bị tắt, cùng các adapter kho ngoài phạm vi bị loại trước khi gọi. `claude_otel.py` đã có trong cột Tệp nhưng cần ghi riêng đường `serve` để kiểm vòng đời bên ngoài tray. |

**Chưa kiểm:** Test, mutation, race hoặc crash trên Windows, ZIP, PostgreSQL, CI và VD-25 thực tế. Rủi ro còn lại là một đường độc lập giữ hoặc tạo lại tệp trong `R` khi ghi danh đang dọn dữ liệu. Toàn bộ review chỉ đọc cục bộ, không sửa hay tạo tệp, không commit và không gọi mạng.  
**Kết luận: chưa đạt.**
