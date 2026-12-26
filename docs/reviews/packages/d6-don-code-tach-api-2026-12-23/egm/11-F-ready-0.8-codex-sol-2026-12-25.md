**Chưa giao SPEC/PLAN D6-F 0.8 cho coder.** Tôi đối chiếu riêng phần đổi từ 0.7 sang 0.8 và xác nhận `src/`, `prisma/`, `test/` khớp `origin/dev` tại `f40d30661`. Còn bốn điểm Critical và ba điểm Required.

### Critical

**R-19 · VD-F14s làm lượt quét vi phạm CHECK**  
**Vị trí** `SPEC-D6-F.md:160,246`, `PLAN-D6-F.md:92,101,142`.

VD-F14s có `T = 4`, `N = 1`, `S = 1`, `L = 2`. Công thức mới cho đúng một tháng, nhưng `extraMonths = months − L` cho `−1`. CHECK `extra_months >= 0` từ chối bản ghi, làm hoàn tác cả cam kết 300.000 đ trong cùng batch. Ngoài ra, `T` lấy theo số đã duyệt có thể thấp hơn `N` nếu hợp đồng ban đầu cắt số tháng được duyệt rồi được gia hạn trước khi cấp. Bằng chứng `spend-effects.service.ts:190–220`, `provisioning-grant-writer.service.ts:472–486`, `year-start-commitments-batch.service.ts:133–153`.

**Chữ thay** — “Số tháng tính ra là `max(0, min(T − N, S))`. Sau khi áp giới hạn của lượt quét, `extra_months = max(0, số tháng thực giữ − L)`. VD-F14s kiểm cam kết 300.000 đ, đúng một dòng tháng 1 và snapshot có `months = 1`, `extra_months = 0`.”

**R-20 · Khóa ngoại mới đảo thứ tự khóa với luồng nghỉ việc**  
**Vị trí** `PLAN-D6-F.md:92,142`.

Lượt quét giữ `FOR UPDATE` trên Request rồi chèn `year_start_seat_holds`. Khóa ngoại trực tiếp tới `employees` yêu cầu `KEY SHARE` trên người hưởng. Luồng chặn truy cập khi nghỉ việc giữ `FOR UPDATE` trên chính nhân viên đó rồi xin khóa Request để hủy dòng. Hai giao dịch chờ nhau. Bằng chứng `year-start-commitments.repo.ts:175–182`, `employee.repo.ts:276–288`, `block-announcement.service.ts:70–86`, `block-moment-effects.service.ts:40–50`, `beneficiary-gone-cancellation.service.ts:325–339`.

**Chữ thay** — “Dùng FK ghép `(request_id, employee_id)` tới `access_request_beneficiaries(request_id, employee_id)`. Bảng người hưởng đã có FK tới Request và nhân viên. Ghi snapshot sau `holdYearStart` trong cùng giao dịch, chỉ cho `held.created`.” Cặp khóa đích có sẵn tại `prisma/models/requests.prisma:295–308`.

**R-21 · Tổng cam kết, dòng tháng và snapshot vẫn có thể đếm ba tập khác nhau**  
**Vị trí** `PLAN-D6-F.md:142–143,150`.

Request `K2` duyệt 15/10, xin hai tháng, được định giá ba tháng lịch 10–12, `L = 0`. Đến 01/01 vẫn chưa cấp và hợp đồng còn hạn. F14 tính ba tháng, nhưng `unclaimedSeatsOf` hiện dựng hạn 28/02 từ `termMonths` khi số cũ trống. Nếu coder giữ hạn dựng này rồi chỉ thay `savedMinor` và `yearStartMonthsOf` theo PLAN, tổng là 900.000 đ còn tập tháng chỉ có tháng 1–2. Writer dồn 300.000 đ chênh lệch vào tháng 2. Bằng chứng `pricing.policy.ts:192–195,227–232`, `year-start-commitments-batch.service.ts:431–454`, `year-start-commitments.policy.ts:211–230,410–424`, `commitment-month.policy.ts:77–89`.

**Chữ thay** — “Với F14, bỏ hạn suy từ `termMonths` của nhánh cũ khi chưa có quyền. Dựng một lần tập tháng thực giữ của từng người từ `settled.months`, cắt theo hạn đã ghi trên quyền, ngày đóng thực tế hoặc ranh giới bàn giao. Dùng chính tập đó để tính tổng tiền, ghi dòng tháng và snapshot, rồi tính `extraMonths` cho `lateGrantCarries`.”

**R-22 · Đọc snapshot trước khi khóa có thể trả tiền của người khác**  
**Vị trí** `PLAN-D6-F.md:128–129,147`.

Batch đã tính A giữ tháng 1 và B giữ tháng 1–3. Thu hồi A đọc `heldOf` trước khi batch commit nên thấy rỗng. Nếu batch commit trước câu khóa cam kết, đường thu hồi thấy cam kết mới nhưng vẫn dùng giới hạn cũ, có thể trả cả 600.000 đ của B ở tháng 2–3. Listener chạy bù sau đó gặp cùng `reference` nên bỏ qua khoản đã trả. Ghi snapshot và cam kết cùng giao dịch vẫn cho phép lịch này ở `Read Committed`. Bằng chứng `transaction-runner.ts:109–133`, `seat-release.service.ts:63–89,279–303`, `seat-release.policy.ts:180–206`, `commitment.service.ts:76–95`.

**Chữ thay** — “Sau khi khóa và đọc các cam kết dùng để trả, nạp `heldOf` theo `commitment.year` và `employeeId` trong cùng giao dịch. Chỉ dùng fallback khi cam kết vừa đọc không có snapshot F14. Có snapshot của Request nhưng thiếu người đó thì giới hạn bằng 0. Dùng thứ tự này cho cả bốn đường ghi.”

### Required

**R-23 · VD-F14p vẫn có thể bị khoản năm cũ chặn**  
**Vị trí** `SPEC-D6-F.md:243`, `PLAN-D6-F.md:148,179`.

Đường hủy hệ thống đã đúng. Nếu chốt tháng 12 và dọn năm cũ xong trước 05/01, cam kết 2026 có thể đã `RELEASED` trong khi dòng tiền duyệt của người đó vẫn có `held = true`, `released_at = null`. `GroupGrantService.release` vẫn gửi khoản 2026. `planRelease` trả `NOT_HELD` và hủy cả lệnh, nên cam kết 2027 còn 1.800.000 đ. Bằng chứng `beneficiary-gone-closing.service.ts:99–110`, `group-grant.service.ts:93–110`, `line-allocation.policy.ts:98–103`, `commitment-month-settlement.service.ts:217–236`, `commitment-release.policy.ts:43–59,76–85`.

**Chữ thay** — “Trong hai đường trả theo người, đối chiếu khoản chỉ định với cam kết đã khóa và chỉ gửi khoản còn giữ dương. Gửi đúng một phần tử `amounts` mỗi năm. Với `YEAR_START`, cộng các mục cùng tháng vào `months[]` của năm đó và lấy tổng tháng làm `amountMinor`. Chạy VD-F14p cả khi khoản 2026 còn giữ và khi đã `RELEASED`. Cả hai ca còn 900.000 đ ở 2027.”

**R-24 · Nhánh đổi gói trong VD-F9e thiếu `employeeId` của quyền mới**  
**Vị trí** `PLAN-D6-F.md:147,165–176`, `SPEC-D6-F.md:222`.

PLAN đổi chữ ký `afterGrant` và thêm `employeeId` cho danh sách cấp thường, nhưng loại đổi gói khỏi danh sách đó. Nhánh đổi gói dùng `CompletedInPlaceSwitch.newAssignment`, hiện không có `employeeId`. Coder làm đúng các thay đổi được liệt kê vẫn thiếu đối số khi trả cấp trễ cho R3. Bằng chứng `licensing.types.ts:626–639`, `open-grant-task.repo.ts:457–487`, `in-place-switch-year-start.listener.ts:38–57`.

**Chữ thay** — “Thêm `newAssignment.employeeId` vào `CompletedInPlaceSwitch`, đọc từ `n.employee_id` trong `inPlaceSwitchesCompletedFrom` và truyền cho `afterGrant` của R3. `source.employeeId` dùng cho khoản trả của R1. Trong VD-F9e, kiểm riêng bút toán cấp trễ của R3 sau lời gọi khóa hợp R1, R2, R3.”

**R-25 · `lateGrantCarries` có thể mất dòng đúng lúc chuyển nguồn**  
**Vị trí** `SPEC-D6-F.md:189`, `PLAN-D6-F.md:150`.

Nếu API đọc snapshot trước khi batch commit rồi chạy `judgeBatch` sau commit, nguồn đầu chưa thấy snapshot, còn nguồn sau bỏ Request vì đã có cam kết. Ví dụ VD-F14 mất dòng tăng 300.000 đ trong lần đọc đó. Chiều ngược lại có thể giữ dòng chạy thử bên cạnh dòng đã ghi nếu chỉ nối hai danh sách. Bằng chứng `transaction-runner.ts:109–133`, `year-start-commitments-batch.service.ts:199–208,326–338`, `commitment.repo.ts:218–226`.

**Chữ thay** — “Sau phép kiểm quyền, chạy bản quét thử trước rồi đọc snapshot cùng Cost Center cam kết. Với mỗi Request có snapshot, thay toàn bộ kết quả chạy thử của Request bằng snapshot, kể cả khi không có dòng tăng dương. Sau đó lọc `extraMonths > 0` và Cost Center đang hỏi. Kiểm ca batch commit giữa hai lần đọc.”

**Xác nhận sau sửa.** VD-F9e đã có thứ tự R1 < R2 < R3 phù hợp để bắt đột biến khóa theo loại. VD-F14p đã chuyển sang đúng đường hủy hệ thống. VD-F14r cho đúng kết quả khi đọc snapshot đã ghi của A, và VD-F14t cho mảng rỗng ở hai lần đọc với dữ kiện đã nêu. VD-F14s tính đúng một tháng nhưng chưa ghi được vì R-19. Các phát hiện trên là phần còn hở trong phạm vi đổi của 0.8.

**Phần chưa kiểm.** Lượt này chỉ đọc và tính tay. Chưa chạy migration, integration, mutation, gate kiến trúc hoặc lịch khóa trên hai kết nối PostgreSQL.