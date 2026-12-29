# Codex (gpt-6.2-sol, high, chỉ đọc) — readiness lượt 3, SPEC-5A 0.6 — 22/12/2026 — NGUYÊN VĂN

**EGM Implementation Readiness — lượt 3, SPEC-5A 0.6.** Đã dùng `egm-review`, rubric Implementation Readiness, `code-review-and-quality` và `verification-before-completion`. Đối chiếu diff 0.5 → 0.6, hai prompt và `egm/04` với Tool-SEP `origin/main` tại `8d6283879917bfb5762a82c20b37335b99b05891` và BE `origin/dev` tại `271531186dfdc0e81185dfaa1c7960952bac2844`. Số dòng `SPEC` dưới đây thuộc bản 0.6 trong scratchpad.

### Xác nhận từng phát hiện `egm/04`

| Dòng `egm/04` | Phát hiện | Trạng thái |
|---|---|---|
| 11 | Dọn bản cài cũ và nâng cấp credential | **MỘT PHẦN** — T1, T2 |
| 12 | Khóa, epoch và I/O đang chạy | **MỘT PHẦN** — T4 |
| 13 | Ghi danh dở dang | **MỘT PHẦN** — T1 |
| 14 | Gỡ và phục hồi bước xóa | **MỘT PHẦN** — T3. **TỪ CHỐI CÓ LÝ DO SAI** với nhận định `CLOSED` đủ thay dấu phục hồi trong mọi nhánh gỡ |
| 15 | Hai đồng hồ và hết hạn | **TỪ CHỐI CÓ LÝ DO SAI** — T5 |
| 16, 20 | Probe loại credential | **MỘT PHẦN** — T6 |
| 17 | `lastSent` và checkpoint | **MỘT PHẦN** — T7 |
| 18 | `missing`, grant và kết quả lịch | **MỘT PHẦN** — T8 |
| 26 | Thứ tự khóa lượt tuần | **ĐÃ** |
| 27 | Advisory ngoài savepoint và thứ tự trong prompt B | **ĐÃ** |
| 28 | Đọc lại bằng chứng sau khóa | **MỘT PHẦN** — B1 |
| 29 | Phạm vi sự kiện và bản ghi sau khóa | **ĐÃ** |
| 35 | VD-12c, 14/14b, 16c | **MỘT PHẦN** — T7, T8 |
| 36 | VD-8d/8f/9 và MUT-8g/8h | **MỘT PHẦN** — T1–T3 |
| 37 | VD-20b/20c, VD-21–24 và MUT làn B | **MỘT PHẦN** — B3 |
| 38 | MUT-1, MUT-8b, MUT-10e và các đột biến còn thiếu | **MỘT PHẦN** — T7, T9 |
| 39 | Thứ tự gói, VD-1d/6/25 | **ĐÃ** |
| 40 | Prompt T | **ĐÃ** |
| 41 | Prompt B và bản chính thức | **MỘT PHẦN** cho prompt, **CHƯA** cho bản chính thức — G1 |
| 45 | Các quyết định đã từ chối ở `egm/03` | **TỪ CHỐI CÓ LÝ DO ĐÚNG**. VD bàn giao trong cùng ngày vẫn thiếu |
| 46 | Bỏ hàng đợi bền dựa vào `lastSent` | **TỪ CHỐI CÓ LÝ DO SAI** — T7 |
| 47 | Giữ timeout giao dịch hiện hành | **TỪ CHỐI CÓ LÝ DO ĐÚNG**. Cần chốt kết quả khi khóa mới hết giờ — B2 |

### Làn T

**T1 — Critical · §3.1, §3.3, VD-8f. Nâng cấp dở có thể kẹt ở `already_enrolled`.** Sau `wipe_runtime`, mất điện ngay sau khi ghi `enrollment_id` vào credential cũ để lại token hợp lệ, state và binding chưa khớp. Lượt sau đã mất dấu nhận diện credential cũ, chưa đủ điều kiện vào bước 5, và GET thành công dẫn tới `already_enrolled`. Mất điện sau khi ghi state nhưng trước binding hoặc sau binding nhưng trước xóa checkpoint cũng thiếu một điểm tiếp tục xác định được. Vì vậy VD-8f hiện bao phủ các bước của ghi danh mới nhưng chưa dựng ca hỏng riêng của nâng cấp. `SPEC:153–169,287`, `be_credential.py:36–56`, `be_uploader.py:79–94`.

**Câu sửa:** “Trước khi đổi credential cũ, lưu dấu nâng cấp gồm `stateDir`, `R` và `enrollmentId` đích. Khi có dấu này, tiếp tục theo cùng ID qua các bước dọn R, ghi credential, state và binding, xóa checkpoint và tệp tạm, probe loại rồi xác minh phiên. Chỉ kết thúc dấu khi các bước nội bộ đã hoàn tất. Lượt thường giữ `DENY` trong thời gian phục hồi. VD-8f tiêm lỗi sau từng bước ghi và xóa của cả ghi danh mới lẫn nâng cấp.”

**T2 — Critical · §3.3, VD-8e/8h. Có thể cấp `ALLOW` cho R chưa có trong `runtimes`.** Dọn xong R2 rồi ghi binding cho R2 trước khi thêm đường dẫn vào `runtimes`. Nếu mất điện giữa hai lần ghi, cổng thấy ba ID khớp, R2 có thể ghi dữ liệu của A. Khi B nhập mã ở R1, danh sách dọn bỏ sót R2 và POST vẫn chạy. Cùng vấn đề xảy ra nếu `runtimes` thay đổi ngoài khóa trong lúc GET đang cập nhật state. `SPEC:56–59,164–169,286–289`, `desktop_coordination.py:15–32`.

**Câu sửa:** “Sau khi dọn R và dưới `state.lock`, kiểm lại ID đích, ghi bền R vào `runtimes` trước rồi mới ghi binding. Mọi cổng yêu cầu R có trong `runtimes`. VD-8h cắt tiến trình giữa hai lần ghi, khởi động lại, rồi đổi người ở R1 và kiểm R2 đã sạch tại thời điểm FakeBe nhận POST.”

**T3 — Critical · §3.3, VD-8g/9. Gỡ cài đặt xóa dấu dọn trước khi xóa dữ liệu của chính R.** Bước `credential` được phép bỏ qua `wipe_runtime(R)` rồi xóa state chứa `CLOSED` và `runtimes`. Nếu mất điện trước bước `data`, bản cài khác có thể mở B, thấy thiếu credential và ghi danh mới trong khi R cũ còn báo cáo. `uninstalling` chỉ nằm ở R cũ. Với `be-forget`, bảng cũng chưa nói rõ cách tiếp tục khi credential đã mất nhưng `CLOSED` vẫn còn, hoặc khi binding đã mang ID cũ còn credential và state đang lệch giữa hai bước ghi. `SPEC:171–180,288,291`, `desktop_uninstall.py:309–340`, `be_credential.py:75–81`.

**Câu sửa:** “Cả hai thao tác ghi dấu dọn theo B và ID đích trước lần xóa đầu. Giữ `CLOSED` và danh sách R của lần đích tại B đến khi mọi R liên quan, kể cả R đang gỡ cài đặt, đã được kiểm là sạch. Khi chạy lại, đối chiếu credential, state và dấu dọn dưới `state.lock`. Credential vắng nhưng state vẫn `CLOSED` đúng ID thì tiếp tục dọn. B đã chuyển ID thì chỉ dọn R cũ. VD-8g và VD-9 cắt tiến trình sau từng lần xóa và thử ghi danh từ R khác trước khi dọn hoàn tất.”

**T4 — Required · §3.1, §3.3. Thứ tự khóa và thao tác wipe còn hai cách triển khai.** Ghi danh giữ `.Refresh` từ đầu rồi `wipe_runtime` đợi setup kết thúc. SPEC đồng thời quy định `.Setup → .Refresh` và kiểm phiên trong setup. Nếu coder tuần tự hóa kiểm phiên bằng `.Refresh`, setup có thể giữ `.Setup` đợi `.Refresh` trong lúc ghi danh giữ `.Refresh` đợi setup. Kiểm vé dưới `state.lock` chỉ chứng minh đoạn ghi ngắn đã kết thúc. Nó chưa chứng minh callback đang đọc hoặc đang chuẩn bị POST đã thoát. `SPEC:59,79,133–136,147,164`, `desktop_setup.py:503`, `desktop_worker.py:499–502,523–546`, `desktop_uninstall.py:93–105`.

**Câu sửa:** “Đường ghi danh hoặc dọn cần cả hai lease lấy `.Setup` trước `.Refresh`. Nếu phải đợi tiến trình còn cần một lease để thoát, đóng cổng và vô hiệu vé trước, nhả lease đó, đợi tiến trình thoát rồi lấy lại theo thứ tự và đối chiếu ID/epoch trước wipe. Áp kết quả GET, probe và xoay token chỉ cho phiên bản credential đã dùng để gửi.”

**T5 — Required · §3.1, §9, VD-5b. Hai hiệu số có thể khớp qua cold boot.** Ví dụ xác minh ở tick 2 giây, 1 giây sau khởi động lại, hook chạy ở tick mới 120 giây. Hiệu giờ là 121 giây, hiệu tick là 118 giây, lệch 3 giây dù đồng hồ máy không đổi. Chiều ngược lại, `verifyStartedTick` cũ bằng 10 ngày có thể khiến GET `ACTIVE` mới bị bỏ đến khi uptime mới vượt mốc đó. `GetTickCount64` tính cả thời gian ngủ và ngủ đông. Fast Startup giữ kernel session, nên cần kiểm theo vòng đời kernel và tuổi cache. VD-5b hiện dùng độ lệch 2 phút, do đó không bắt được lỗi cold boot. `SPEC:79–82,275,409`, `desktop_coordination.py:35–47`. [Windows Interrupt Time](https://learn.microsoft.com/en-us/windows/win32/sysinfo/interrupt-time), [Windows Fast Startup](https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/distinguishing-fast-startup-from-wake-from-hibernation).

**Câu sửa:** “Lưu định danh vòng đời kernel cùng `verifiedTick` và `verifyStartedTick`. Cổng nhanh yêu cầu xác định được danh tính hiện tại và thấy trùng, cả hai tuổi trong `[0, 15 phút]`, độ lệch tối đa 5 giây và token còn hạn. GET ở vòng đời mới bỏ mốc thứ tự của vòng đời cũ. VD-5b thêm cold boot với hai hiệu số lệch 3 giây, GET đầu tiên sau reboot khi tick cũ lớn hơn tick mới, cùng các ca resume từ ngủ, ngủ đông và Fast Startup.”

**T6 — Required · §3.1, §3.3. Điều kiện cấp quyền chưa buộc probe đúng credential và xử lý hết kết quả.** Bảng `verify_now` và `check_cached` cho phép dựa trên `ACTIVE` nhưng không ghi `kindConfirmed` vào điều kiện. Mục probe nhận mọi 422 `VALIDATION_ERROR` và gom cả 401 thu hồi/hết hạn vào “lượt sau thử lại”. Ca token vừa lưu, bị thu hồi trước probe có thể lặp bước 5 nếu mỗi lượt chỉ thử lại. `SPEC:68–71,79–80,107,157,167`, `device-authentication.guard.ts:60–68`, `ai-usage.dto.ts:30–38`, `credential-verifier.service.ts:39–46`.

**Câu sửa:** “Cả hai cổng chỉ cấp quyền khi `kindConfirmed` đã được ghi cho lần ghi danh và phiên bản credential hiện hành. Probe `{}` chỉ xác nhận loại với 422 `VALIDATION_ERROR` của DTO thiếu `generatedAt` và `days`. Áp 401 thu hồi/hết hạn và 403 sai loại theo bảng trạng thái. Với lỗi tạm thời, giữ luồng đang hoàn tất và thử lại trước lần đọc đầu tiên.”

**T7 — Critical · §3.4, VD-12c/13. Lần bị từ chối có thể xóa mốc của lần đã tới BE.** Đã xác nhận 5. Lô 6 được BE lưu nhưng mất biên nhận. Lượt sau dựng 7, ghi đè `pending`, rồi nhận `REJECTED`. Theo câu hiện tại, đặt `pending = null` làm mất mốc 6. Lần tiếp theo dựng 5 và có thể ghi đè số 6 trên BE. Ngoài ra, “checkpoint không đổi” ở VD-13 mâu thuẫn với lần ghi `pending` bắt buộc trước POST. Nếu mất điện giữa ghi `pending` và POST rồi log giảm, chỉ giữ hai con số cũng không đủ để phát lại bản dựng đang chờ. `SPEC:187–193,296–298,356–361`, `ai-usage.repo.ts:77–95`, `ai-usage-batch.service.ts:108–116`.

**Câu sửa:** “Trong checkpoint, lưu lô đang chờ với payload và `generatedAt` để có thể phát lại sau khi kết quả chưa rõ. Giữ riêng mốc chưa rõ của các yêu cầu trước đó. Từ chối xác định, kể cả 413 trước khi chia lô, chỉ loại phần của chính yêu cầu bị từ chối. Biên nhận sai giữ `confirmed`, `done` và lô đang chờ. `ACCEPTED`/`UNCHANGED` xác nhận kết quả theo ngày, còn tổng theo cặp là mốc cục bộ đã gửi. VD-12c thêm chuỗi 5 xác nhận → 6 mất biên nhận → 7 bị từ chối → dựng lại 5 và kiểm cặp bị bỏ.”

**T8 — Required · §3.4, VD-16c. `missing` có thể mất khỏi lượt sau dù nguồn chưa phục hồi.** Ngày 19/12 gửi `PARTIAL 0` và có trong `missing`. Nếu BE nhận ngày đó, §3.4 đánh dấu `done` vì công cụ khác `NOT_OBSERVABLE`. Lượt sau cặp biến mất khỏi `missing` và cũng không được gửi nếu log trở lại. Fixture đọc thật mới chỉ kiểm lượt đầu. Để dựng ca mất đầu kho, cần chỉ rõ nơi lấy mốc của bản ghi còn lại, vì `day_coverage` hiện suy `full` từ cửa sổ. `SPEC:188–203,305`, `report.py:276–288,439–457`, `be_batch.py:42–58`.

**Câu sửa:** “Cặp có mặt trong `missing` vì nguồn thiếu chưa được đánh dấu `done` khi ngày được nhận. Tính lại `missing` ở lượt sau trong cửa sổ gửi bù. Lấy ngày sớm nhất từ bản ghi còn đọc được của kho thật và hạ coverage cho ngày trước mốc đó. VD-16c(a) chạy thêm một lượt sau biên nhận rồi phục hồi log, kiểm cặp còn thiếu ở lượt thứ hai và được gửi khi phục hồi.”

**T9 — Required · §5–§6. Hai phép kiểm chưa bắt được đột biến nêu tên.** VD-1g(c) yêu cầu hai phản hồi xoay token chồng nhau, trong khi `.Refresh` tuần tự hóa gọi và lưu. VD-18b đổi ID đồng thời đổi epoch, nên mutant chỉ bỏ so ID vẫn có thể xanh vì kiểm epoch chặn. `SPEC:46,59,270,308,330,381`, `desktop_coordination.py:15–32`, `be_uploader.py:112–126`.

**Câu sửa:** “VD-1g(c) tiêm kết quả cũ tại biên áp kết quả, với token trên đĩa đã đổi, rồi assert từ chối ghi. Test qua entry point kiểm riêng việc hai lần xoay không chồng nhau. VD-18b kiểm sai `enrollmentId` và sai `epoch` bằng hai fixture độc lập tại biên xác thực grant, mỗi mutant bỏ một phép so phải đỏ ở fixture tương ứng.”

### Làn B

**B1 — Required · §4.2. Nhánh bỏ đọc lại có thể lưu vùng phủ cũ của cả ứng dụng.** `evidenceFor({employeeIds: [E]})` hiện vẫn lấy vùng phủ và danh tính chưa khớp theo ứng dụng. Lỗi nằm ở nhánh E không có dòng collector. Sau lần đọc sơ bộ, batch của F có thể thêm nguồn collector đầu tiên cho ứng dụng. Khi lượt tuần xét E, nhánh đó vẫn giữ `NO_DATA` nếu ứng dụng chưa có nguồn hãng, dù dữ liệu hiện tại phải cho `INSUFFICIENT_EVIDENCE`. Nếu có nguồn hãng đủ điều kiện, snapshot của E vẫn có thể thiếu nguồn collector và vùng phủ mới. Điều kiện “một câu nhẹ” cũng chưa chỉ được đường lấy đăng ký theo người qua API hiện hành. `SPEC:251–253`, `usage-evidence.service.ts:35–55,116–151`, `devices.api.ts:123–131`, `usage-gates.policy.ts:97–112,146–159`, `usage-evidence-snapshot.policy.ts:26–40,54–69`.

**Câu sửa:** “Sau khi lấy `usage-evidence` trên `tx` Read Committed, gọi `evidenceFor({applicationId, employeeIds: [seat.employeeId], asOf: run.today}, tx)` cho seat đang xét. Giữ vùng phủ, nguồn và `unmatchedIdentities` theo ứng dụng, giữ lọc nguồn K1 tại `judge`, và dùng cùng bằng chứng mới cho đánh giá, seat-state và snapshot. VD-22d thêm ca F ghi dòng collector đầu tiên sau lần đọc sơ bộ, còn E chưa có dòng collector.”

**B2 — Required · §4.2. Hết giờ lấy advisory có thể hủy intake bên ngoài savepoint.** Lượt tuần đã lấy advisory rồi đợi khuyến nghị mà một giao dịch khác đang giữ. Batch chờ cùng advisory có thể chạm `DB_LOCK_TIMEOUT_MS` trước khi vào `rules.fenced`. Lỗi này rollback cả intake và `recordAccepted`. Câu “lỗi luật […] batch vẫn commit” chưa phân biệt kết quả đó với lỗi `negateForPeople` bên trong savepoint. `SPEC:247–254`, `usage-rules-seat.service.ts:205–210`, `transaction-runner.ts:109–135`, `database-environment.ts:45`, `usage-rules.repo.ts:24–35`.

**Câu sửa:** “Lỗi phần luật trong `rules.fenced` chỉ hoàn tác phần luật. Hết giờ lấy advisory ngoài savepoint rollback giao dịch intake và đi qua đường lỗi tạm thời của BE để Tool giữ lô chưa rõ và thử lại. VD-22d thêm ca giữ khóa quá `lock_timeout`, kiểm không có biên nhận thành công hay ngày đã ghi, rồi gửi lại sau khi nhả khóa.”

**B3 — Required · VD-22d(c), MUT-15d/e. Trình tự ghi trong VD tự loại điểm quan sát cần thiết.** Cột *Khi* cho batch commit trước khi lượt tuần đi tiếp, trong khi cột *Thì* yêu cầu lượt tuần đã thử khóa và bị chặn trước commit. Prompt B mô tả đúng barrier nhưng bảng SPEC vẫn cho phép dựng test theo thứ tự khiến MUT-15e xanh. Với mutant dời khóa tới `create`, chỉ kiểm `40P01` ở nhánh có `MONITOR` cũng chưa đủ vì nhánh đó có thể đi qua `keepExisting` và không vào `create`. `SPEC:317,375–376`, `PROMPT-NEON-B.md:21`, `usage-rules-seat.service.ts:118–141,164–169,273–304`.

**Câu sửa:** “VD-22d(c) dừng batch sau rollback savepoint và trước COMMIT, cho lượt tuần thử advisory, xác nhận đang chờ và chưa vào `judge`, rồi mới cho batch COMMIT. Kiểm trực tiếp `acquire → judge` ở cả ca chưa có khuyến nghị và ca `MONITOR`. Sau COMMIT kiểm lượt tuần dùng bằng chứng mới và ghi seat-state đúng.”

### Điều kiện giao

**G1 — Required · §7 và hai prompt.** `git show origin/dev:…/SPEC-5A.md` vẫn trả bản 0.5. Hai prompt yêu cầu “0.6 trở lên”, nên chưa ràng buộc coder vào chính nội dung được duyệt. `SPEC:5,396`, `PROMPT-NEON-T.md:5,9–10`, `PROMPT-NEON-B.md:5,9`.

**Câu sửa:** “Chỉ giao từng làn khi đạt mốc làn S tương ứng và `origin/dev` chứa đúng commit tài liệu đã duyệt. Hai prompt ghi cùng phiên bản SPEC và SHA commit tài liệu. Coder đối chiếu cả hai trước khi bắt đầu.”

**Phần chưa kiểm.** Chưa chạy unittest, build ZIP/EXE, các chế độ nguồn điện Windows, integration PostgreSQL, CI, mutation hoặc VD-25. Chưa xác minh mốc bàn giao làn S. Kết luận dựa trên Git objects, diff tài liệu và mô phỏng trong bộ nhớ. Phiên này chỉ đọc.

LÀN T: CHƯA SẴN SÀNG; LÀN B: CHƯA SẴN SÀNG
