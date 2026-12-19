# Codex (gpt-6.2-sol, high, chỉ đọc) — readiness xác nhận SPEC 1.3 §22 — 18/12/2026 — NGUYÊN VĂN

**Skill đã dùng:** EGM `implementation-readiness` và `verification-before-completion`. Tôi đọc bản 1.3 trực tiếp từ worktree và đối chiếu code, thiết kế Đợt 3b và template tại `origin/dev` `b3879371e85790173b6ac4513e4a11a4973b2c3f`. Khối GAP khoản 1–4 của cả hai prompt khớp nguyên văn sau khi thay hai placeholder.

1. **Blocker · VD-32 không qua được cổng quyền của Đợt 3b.** `SPEC.md:789–792`, `PLAN.md:61`, Đợt 3b `SPEC.md:93–122`. `roleRightGrant` yêu cầu **người gọi là IT Admin phụ trách dòng đích**, còn **người nhận là Người duyệt chi**. VD-32 đảo hai vai. Hai tài khoản giống hệt nhau cũng để lọt cách triển khai so chuỗi thô. “Gói khác” chưa loại được trường hợp `personalOfPlan` trả lỗi trước E3.

   **Thay §22.3 phần VD/MUT bằng**

   > **VD-32(a,b) (I)** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`, S2. Cho A có `L` với tài khoản `a@corp.example`, mở `N` theo VD-1 rồi thu hồi xong `L` theo ca §4.4(ii), không có quyền kế nhiệm. A và B đều là Người duyệt chi hợp lệ. X là IT Admin phụ trách dòng K2 thứ ba trong cùng kỳ, khác dòng của `L` và `N`, còn seat trống. Mỗi ca dùng fixture riêng và bằng chứng hợp lệ do X tải. Khi X gọi `roleRightGrant` cho B với `A@corp.example`, trả 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`. Khi X gọi cho A với cùng body ngoài người nhận, trả 409 `ROLE_RIGHT.ALREADY_HELD`, kể cả khi cả hai phép kiểm đều khớp. Mỗi ca xác nhận không có Assignment mới và hoàn tất `N` trả 200. **MUT-17:** bỏ hai phép đọc E3 cho K2, giữ `personalOfPlan` và mapper lỗi insert. `VD-32(a)` và `(b)` đỏ ở assertion 409 vì grant trả 201.

   **Thay câu mã lỗi và allowlist bằng**

   > Dùng lại hai lỗi miền và hai mapping 409 của Đợt 3b SPEC §3.1 bước 9 và §4 cho các từ chối trước `INSERT`. Cho phép sửa `src/modules/licensing/role-right/role-right-grant.service.ts`, `src/modules/licensing/assignment/assignment.repo.ts` và tệp integration của VD-32. Nếu SHA S thiếu mapping 3b, ghi `CHƯA-BẮT-ĐẦU`. Giữ `personalOfPlan` theo Đợt 3b, kể cả kết quả hiện hành nếu chính truy vấn này gặp `N` cùng gói. `currentOfRoleRightChain`, `listRoleRights`, `openRoleRights` giữ tập quyền theo vai hiện hành.

2. **Blocker · Khóa Request chưa có cổng triển khai và VD-30(c) chưa có lịch làm MUT-19 đỏ.** `SPEC.md:387–396,808`, `PLAN.md:38,61–63`, `PROMPT-NEON.md:74`. §8.1 vẫn đặt Request sau Assignment. Prompt vẫn cấm thêm khóa. “Tệp liên quan, ghi tên vào PROGRESS” không mở được allowlist. Lịch “cho hoàn tất xếp hàng rồi nhả lô” còn có thể làm MUT-19 thất bại ở barrier vì bản đột biến không xếp hàng.

   **Thay dòng hoàn tất tại chỗ ở §8.1 và phần triển khai §22.6 bằng**

   > Hoàn tất tại chỗ đi theo `employees` (1) → tác vụ cấp (3a) → authorization và kiểm tác vụ hiện hành → bằng chứng (3c) → Request (4) → kỳ, dòng, plan (6, 6c, 7) → `L`, `N` (8) → cam kết và dòng tháng (9, 9b). Không khóa 3b. Sau bằng chứng và trước `InPlaceSwitchCompletion` khóa kỳ, gọi `GrantRequestGate.lockForInPlaceCompletion(tx, requestId, source)` qua hook hiện có. Requests lấy tập id từ `SeatReleaseRepo.coverageOf` theo chuỗi nguồn của `L`, hợp với `RQ-B`, khóa `access_requests` trong một câu `ORDER BY id FOR UPDATE`, rồi đọc lại phạm vi. Nếu tập id thay đổi, rollback và chạy lại từ đầu giao dịch. `reportOutcome` dùng lại khóa của `RQ-B`. Cho phép S2 sửa `src/modules/licensing/public/licensing.extension-points.ts`, `src/modules/licensing/provisioning/tasks/provisioning-grant-completion.service.ts`, `src/modules/licensing/provisioning/tasks/in-place-switch-completion.service.ts`, `src/modules/requests/grant/access-request-grant.listener.ts`, `src/modules/requests/grant/seat-release.repo.ts` và `src/modules/requests/access-request/access-request.repo.ts`, cùng các spec của completion và listener. Luật khóa số 6 của prompt dẫn §8.1 sau sửa đổi này.

   **Thay VD-30(c) và MUT-19 bằng**

   > **VD-30(c) (I, 2C)** — `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts`, S4. Dùng tiền và ngày của VD-30. Dựng batch chứa `RQ-A` mà không chứa `RQ-B`. Giữ batch bằng barrier test sau khi đã khóa `RQ-A` và đọc `L` còn mở, trước khi ghi cam kết. Gửi hoàn tất `N`. Chờ một trong hai trạng thái có hạn: hoàn tất chờ PID của batch, hoặc hoàn tất đã trả 200 trong lúc batch còn giữ barrier. Nhả barrier trong `finally`, đợi cả hai giao dịch thành công. Assert cam kết năm `Y+1` của `RQ-A` đã giữ `1.860.000`, hoàn đúng `1.820.000` với `reason_text = planSwitchInPlace:<grantTaskId>`, còn `40.000` VND. **MUT-19:** bỏ riêng cổng khóa Request sớm, giữ khóa `RQ-B` hiện hành ở `reportOutcome`. Fixture và barrier vẫn hợp lệ, assertion số dư đỏ vì batch ghi `1.860.000` sau khi hoàn tất đã bỏ qua khoản chưa tồn tại.

3. **Major · VD-34 chưa buộc năm nghiệp vụ đi qua cả hai chỗ dùng tiền.** `SPEC.md:745,802–804`, `PLAN.md:36,63`. `give` dùng năm để chọn cam kết qua `lockSeatCommitments` và để tính `revocationBreakdown`. VD chưa ghim cam kết theo tháng, hai đồng hồ, tệp test hoặc khóa tham chiếu để nhận diện khoản hoàn.

   **Thay §22.5 phần VD/MUT bằng**

   > **VD-34 (I), S2** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. Cho `L` còn mở, `N` chờ và cam kết HELD của `RQ-A` năm `Y` có đúng lát `Y-12`, giá và số dư `310.000` VND. Khi hoàn tất `N`, kiểm `L.valid_until = 31/12/Y`. Điều khiển đồng hồ để listener ghi sổ vào `01/01/Y+1`. Assert cam kết `RQ-A/Y` có đúng một `REVOKED` `10.000` VND, `reason_text = planSwitchInPlace:<grantTaskId>`, và số dư `300.000` VND. `give` dùng `fiscalYearOf(endedOn)` cho cả `lockSeatCommitments` và `revocationBreakdown`. `now` dùng ghi timestamp. **MUT-18:** thay năm truyền vào `give` bằng năm nghiệp vụ của `now`. `VD-34` đỏ ở assertion đúng một khoản hoàn trên cam kết `RQ-A/Y`.

4. **Major · VD-33 thiếu điều kiện đi tới đúng nhánh và thiếu tệp OpenAPI.** `SPEC.md:796–798`, `PLAN.md:62`. Mã `LICENSE_ASSIGNMENT.NOT_OPEN` và ví dụ 409 đã có. Controller giữ mô tả route. “Người hưởng là IT Admin bật cờ” chưa ghim người hưởng có quyền IT đang hoạt động, người gọi hợp lệ và body có `note`. Ca sau hoàn tất cũng cần kiểm giá trị ghi thật.

   **Thay §22.4 phần triển khai và VD bằng**

   > S3 mở rộng helper trong `src/modules/licensing/assignment/pending-in-place-switch.ts` để policy nhận diện `switchSourceAssignmentId != null && grantedOn == null && validUntil == null` trên hàng đã khóa. Tại bước kiểm `NOT_OPEN`, trước kiểm người giữ và trước nhánh no-op, trả `MachineAccountRefusedError('NOT_OPEN')` qua mapping hiện hành. S3 sửa `src/modules/licensing/machine-account/machine-account.policy.ts`, `machine-account.policy.spec.ts`, `machine-account.controller.ts` và sinh `openapi.json`. **VD-33 (I)** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. Cho người hưởng của VD-1 là IT Admin đang hoạt động và người gọi có vai IT Admin. Khi gọi `licenseAssignmentSetMachineAccount` với `isMachineAccount: true` và `note` hợp lệ trên `N` chờ, assert 409 `LICENSE_ASSIGNMENT.NOT_OPEN` và DB vẫn `false`. Sau khi hoàn tất `N`, gửi lại cùng body, assert 200 và cả response lẫn DB là `true`.

5. **Major · VD-35 chưa chỉ ra đường gọi nào phải chịu từng assertion.** `SPEC.md:814–816`, `PLAN.md:63`. Dẫn `egm/26 #7` đủ để tìm khối, nhưng một nhãn VD đang gộp mở, hoàn tất, task thiếu và hủy. Một test chỉ kiểm 403 khi hoàn tất có thể bỏ lọt đường mở và đường hủy.

   **Thay đoạn `#7` bằng**

   > **VD-35(a–e) (I), S2** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. (a) Với Request có đích hợp lệ và `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskGrant`: 403 `PROVISIONING.NOT_IN_CHARGE`. (b) Với `N` chờ và `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskComplete`: cùng 403. (c) IT hợp lệ hoàn tất task id không tồn tại: 404 `PROVISIONING_TASK.NOT_FOUND`. Cả ba response vắng `details.sourceAssignmentId` và `details.revocationTaskId`, DB không đổi. (d) Gọi `accessRequestCancelForDeparture` với body hợp lệ: người thiếu vai nhận 403, IT Admin với Request id không tồn tại nhận 404 `ACCESS_REQUEST.NOT_FOUND`. (e) Dùng fixture nghỉ việc và bằng chứng của VD-15, IT Admin hủy hợp lệ: assert `N.cancelled_at` có giá trị, trạng thái `RQ-B` là `CANCELLED`, toàn bộ hàng `L` giữ nguyên so với ngay trước khi hủy. Giữ cổng acting IT, substitute/designee và cổng cancellation hiện hành. `beforeLock` của hoàn tất tại chỗ chỉ khóa nhân viên.

6. **Major · Recovery và migration còn thiếu đường dẫn và tiêu chí chạy.** `SPEC.md:812,816`, `PLAN.md:42,60`, `PROMPT-NEON.md:35–39,54`. “Hai spec recovery, mục runbook” chưa đủ cho allowlist. Prompt vẫn gọi skill có bước `migrate dev`, dù §22.8 đã chọn viết SQL trực tiếp.

   **Thay phần S1 tương ứng bằng**

   > Viết trực tiếp `prisma/migrations/<MIGRATION_D4>/migration.sql` theo §6 và §22.2. Áp DB-05/15/16, chạy `prisma migrate deploy` và `prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` trên DB sạch tại mốc CI S1. S1 được sửa `Dockerfile`, `src/modules/installation/public/recovery-target.policy.ts`, `src/modules/installation/migration-preflight/migration-preflight.repo.ts`, `src/modules/installation/public/recovery-target.policy.spec.ts`, `test/integration/installation/recovery-target-facts.integration-spec.ts` và mục recovery của `docs/guides/containers.md`. Dùng cùng bộ nhãn baseline có đủ các dạng dữ liệu cũ. Kiểm cột chưa tồn tại trả count 0, có cột nhưng chưa có hàng D4 thì image cũ vẫn `COMPATIBLE`, có một hàng D4 thì `INCOMPATIBLE` với count 1, thêm nhãn D4 thì `COMPATIBLE`. Runbook chỉ cho khôi phục bằng image tương thích sau khi đã ghi hàng D4.

7. **Major · D18-AI đã đổi thứ tự, nhưng chưa có một gate thực thi duy nhất.** `SPEC.md:4,820–821`, `PLAN.md:1–14,56`, `PROMPT-NEON.md:5–9`. T và S đã chờ đủ Đợt 3b trong điều kiện mới. Tuy nhiên, các dòng cũ vẫn bảo Neon rebase sau T, và “xong phần code Gói 2” chưa liệt kê C1, C2, C6, chấm thử như quyết định Owner. Hai prompt kiểm số operation nhưng chưa ghim tập operation để phát hiện trường hợp bỏ một route và thêm một route khác.

   **Dùng cùng quy tắc này ở đầu SPEC, bảng Bắt đầu của PLAN và phần Điều kiện bắt đầu của hai prompt**

   > T bắt đầu ngay sau khi `dev` tích hợp P1, P2-Bảo, P2-Neon và PR ledger M1/M2 của Đợt 3b, song song gói sửa AI. S bắt đầu sau các mốc đó, sau khi T merge và Neon hoàn tất C1, C2, C6, chấm thử của Gói 2. Điều phối giao SHA 40 ký tự của làn, danh sách SHA tích hợp cần có và `<N_OPENAPI>`. Xác nhận các SHA tích hợp là tổ tiên của SHA giao, SHA giao là tổ tiên của `origin/dev`, và M1/M2 có trong cây lẫn ledger. S kiểm thêm ba dấu hiệu 3b ở §22.9 và `<MIGRATION_D4>` lớn hơn migration cuối trong cây và ledger. Ghi tập `(method, path, operationId)` từ `openapi.json` trên SHA giao và kiểm tập cuối làn bằng đúng tập này. Thiếu điều kiện thì ghi `CHƯA-BẮT-ĐẦU`. Tạo nhánh từ SHA giao.

8. **Major · Roster MUT và bằng chứng cuối làn chưa thống nhất.** `SPEC.md:823`, `PLAN.md:40,63–64`, `PROMPT-NEON.md:29,49`. Roster thực thi của Neon dừng ở MUT-16, còn bảng dẫn từ `egm/26 #13` cũng dừng ở MUT-16. Hướng dẫn “push mỗi nhánh” và “integration ưu tiên chạy máy” đang cùng có hiệu lực. Khoản 5 của cả hai prompt cũng chưa nói allowlist gồm phần bổ sung 1.3.

   **Thay roster và quy tắc kiểm bằng**

   > T chạy MUT-10, 11. S chạy MUT-1, 2, 3, 5, 6, 8, 12, 13, 14, 15, 16, 17, 18, 19. Bảng `egm/26 #13` áp cho các MUT cũ. Thêm ba dòng `MUT-17 → VD-32(a,b): 409`, `MUT-18 → VD-34: đúng một REVOKED 10.000 VND`, `MUT-19 → VD-30(c): còn 40.000 VND`. Integration chạy trên PostgreSQL 17 cô lập theo D18-AL. Với MUT integration chạy local, ghi SHA gốc, lệnh, tên test, assertion đỏ và kết quả hoàn tác. Nếu chuyển sang CI, ghi T0, `headSha`, run ID và job trước khi xóa nhánh. CI và nightly của làn dùng SHA bàn giao. Sau rebase được điều phối cho phép, chạy lại CI, nightly và MUT có đường mã hoặc assertion thay đổi. Allowlist là hai cột tệp và test của task, cộng các đường dẫn cụ thể trong PLAN Sửa 1.3.

9. **Major · Một số yêu cầu T và VD-3 vẫn nằm ngoài chỉ dẫn thực thi.** `SPEC.md:358,772,779–781`, `PLAN.md:23–24,61`, `PROMPT-BAO.md:17,33`. Ghi chú T3 vẫn nói 34 khóa. Dẫn chung `egm/26 #12` dưới “VD-20 / VD-21” không chỉ rõ VD-3 được thay. T5 vẫn liệt kê VD-18(a–g). Test HTTP cho `IN_PLACE` ở S2 chưa có tên tệp.

   **Thay các dòng tương ứng bằng**

   > T3 áp §22.1. Baseline có 33 khóa, dịch 27 và giữ sáu khóa AI. Bỏ hàng `REQUEST_OPEN_NEW_LIMIT` và kỳ vọng cũ về `calendar week`. Giữ assertion khóa vắng và cập nhật trả `404 PARAMETER.NOT_FOUND`. T2 áp nguyên văn đoạn “Thêm vào prompt T” của `egm/25 #3`. T4 kiểm `groundsNote` trên body nghỉ dài, nghỉ việc và điều chuyển, gồm preview, cùng ba property R4 trên `budgetCycleCreate/List/Get/Update/Open` trong `test/http/platform/openapi-descriptions-d4.http-spec.ts`. S2 kiểm enum và mô tả `IN_PLACE` của `accessRequestGet` trong `test/http/requests/access-request-get.http-spec.ts`, giữ test integration kiểm outcome runtime. T5 thêm VD-18(h) vào `usage-overview.policy.spec.ts`.  
   > **VD-3 (I)** — cho dòng đích có 0 seat trống. Khi mở với `purchase: {}`, trả 201, seat mua và seat giữ cùng tăng một, `freeToday` vẫn 0, có đúng một `TOP_UP` trên dòng đích và `L` vẫn mở.

10. **Minor · Dẫn chiếu tổng quát làm hai báo cáo cũ trông như nguồn điều kiện hiện hành.** `SPEC.md:772,785`, `PROMPT-BAO.md:3,13–17`, `PROMPT-NEON.md:3,13–17,45`. §22.2 chỉ rõ các khối của `egm/25`. Câu mở đầu §22 lại nhập mọi khối “Thay … bằng”, trong đó có gate D18-V cũ và phương án CI-only trước D18-AL. Neon còn giới hạn bảng đường đọc ở §4.7, §20.4, §21, nên có thể tự dừng khi gặp đường đọc Đợt 3b đã được §22 xử lý.

    **Thay câu nhập báo cáo và các dẫn chiếu ở prompt bằng**

    > Hai báo cáo EGM là bằng chứng đối chiếu. Coder thực hiện các chỉ dẫn được nêu đích danh trong §22 và PLAN Sửa 1.3. Điều kiện giao, integration và roster MUT áp §22.9. Bảo đọc thêm §20.1–§20.3 theo các thay thế của §22.1. Neon đối chiếu bảng đường đọc theo §4.7, §20.4, §21 và các bổ sung §22.2–§22.4. SPEC §22 có ưu tiên cao nhất trong gói 1.3.

Đây là đối chiếu tĩnh. Tôi không chạy build, PostgreSQL, CI hoặc mutation. SHA sau tích hợp Đợt 3b vẫn cần kiểm khi điền điều kiện giao.

**Chưa sẵn sàng — sửa VD-32, cổng khóa Request và lịch VD-30(c), rồi chốt allowlist, assertion và gate bàn giao trong cả hai prompt.**
