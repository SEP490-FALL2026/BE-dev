# Phản biện đối kháng Opus — Đợt 3b P2-Bảo (`feat/d3b-role-right-2` @ `f5da6d1d1`) — 19/12/2026

> Nguyên văn báo cáo subagent Opus. Điều phối kiểm từng điểm ở `REVIEW-D3B-P2-BAO-2026-12-19.md`.

## Phản biện đối kháng — feat/d3b-role-right-2 (61860dbd3..f5da6d1d1), đọc qua git trên đúng SHA

Tôi không tìm ra lỗi Critical nào trong mã sản phẩm của làn. Câu SQL `openRoleRights` khớp đúng hành vi của cổng (`RevocationOpeningQuery.lock`). Tôi không thấy vòng khóa chết nào giữa job quét với ghi quyền, đổi vai hay nghỉ việc. Listener không có lỗ hổng quyền rõ ràng. Còn 2 điểm Required: một lỗ hổng mức SPEC cần Owner chốt, và một chỗ lệch quy ước bắt buộc của repo. Sau đó là vài điểm Optional / Nit.

### Required

**R-1 (SPEC / hỏi Owner) — Sau khi IT đóng tay tác vụ (D16-AJ E4), lần thôi vai sau sẽ không bao giờ bị thu hồi**
- Chỗ trong mã: `src/modules/licensing/assignment/assignment.repo.ts:174-178`, cùng cổng `provisioning-revocation-opening-query.service.ts:38-45` và `revocation-read.repo.ts findClosedFailedRevocationFor`.
- Ca hỏng:
  1. A thôi vai, job mở `ROLE_ENDED` trên hàng H.
  2. A được cấp lại vai. Theo E4, IT đóng tay tác vụ. Cách duy nhất là `CLOSED_FAILED`, vì lý do `ROLE_ENDED` không có đường rút nên không thể `CANCELLED` (`cancelRevocation` yêu cầu không còn lý do nào).
  3. Vài tháng sau A thôi vai lần nữa. Hàng H có tác vụ `CLOSED_FAILED` mang lý do `ROLE_ENDED` còn đứng với `reference_id = H`, nên `openRoleRights` loại H. Nếu không loại, cổng cũng trả lại tác vụ cũ vì `noReopenAfterFailure`.
  4. Kết quả: ghế của người đã thôi vai được giữ vĩnh viễn, không báo gì, và chi phí vẫn cộng vào khoản _Quyền theo vai_ của dòng kho.
- Mã làm đúng SPEC §3.5 / §11.5, nên đây là lỗ hổng thiết kế. Hai cách khắc phục:
  - Thêm khóa thời gian vào `reference_id`, ví dụ mỗi lần thôi vai là một tham chiếu riêng (id grant `SPENDING_APPROVER` đã bị thu hồi).
  - Hoặc chỉ loại theo `CLOSED_FAILED` khi tác vụ đóng **sau** lần gỡ vai gần nhất (`role_grants.revoked_at`).
- Cần Owner chốt trước merge, hoặc ghi backlog kèm quyết định rõ.

**R-2 (quy ước repo) — `RoleRightEndSweeper` chưa đăng ký ở các chỗ bắt buộc cho sweeper mới**
- `docs/rules/security-jobs.md` liệt kê từng sweeper chạy ở API ("The API also runs X…", ví dụ dòng 103 cho `ExpiryRevocationSweeper`). Diff không thêm dòng nào cho `RoleRightEndSweeper`.
- `test/support/flows/flow-template.ts:53-71` (`SWEEPER_OVERRIDES`) ghi "Every timer of the API graph … each is replaced by an empty provider". Sweeper mới không có trong danh sách. Mọi sweeper mới trước đây đều được thêm vào đây (ghi ở A2-DONE D-20, XY-1-R1).
- Ca hỏng: flows giả `Date` nhưng giữ timer thật (`flow-clock.ts`). Một flow-spec chạy quá 5 phút sẽ có lượt quét thật với `new Date()` đã bị nhảy ngày, chạy song song với kịch bản, nên kết quả không tất định nếu seed hoặc flow có quyền theo vai hay đổi vai. Ngoài ra `seed-calendar.integration-spec.ts:39` cũng dùng danh sách này.
- Đề xuất: thêm `RoleRightEndSweeper` vào `SWEEPER_OVERRIDES` và thêm một đoạn vào `security-jobs.md`. `licensing/README.md` cũng chưa nhắc job hay listener. Không cần migration.

### Optional

**O-1 — Gia hạn quyền có hạn qua Request làm mất cờ `role_right`**
- Chỗ trong mã: `src/modules/licensing/assignment/renewal/assignment-renewal.service.ts:66-89` (không thuộc diff, nhưng là lỗ hổng của luật "cờ phải đi theo chuỗi").
- Ca hỏng:
  1. Quyền theo vai của CONTRACTOR có `expectedEndDate` (D16-AI Q2).
  2. Gia hạn qua Request: `renewal-request.policy.ts:69` chỉ chặn `NOT_COMPLETED`. Quyền theo vai không có tác vụ cấp nên `grant = 'NONE'` và được phép.
  3. `AssignmentRenewalService.renew` kết thúc hàng cũ và chèn hàng mới `source: 'REQUEST'`, không truyền `roleRight` / `roleRightOriginId` / `roleRightLotId`.
- Hậu quả:
  - Job quét không bao giờ thấy hàng mới.
  - Listener và danh sách dừng ở hàng cũ đã hết.
  - Hàng mới vào seat-tháng của phòng (FIN) thay vì dòng kho.
- Đề xuất: hỏi Owner chọn một trong hai — chặn gia hạn Request cho hàng `role_right`, hoặc chép cờ như carry. Ghi backlog nếu để sau.

**O-2 — Job xử lý lỗi kém hơn mẫu expiry, gây log lỗi lặp mỗi giờ**
- Chỗ trong mã: `src/modules/licensing/role-right/role-right-end.service.ts:61-70`.
- `ExpiryRevocationService.ask` bắt êm `RevocationRefusedError` (plan K3) và `EmployeeNotStartedError` (chỉ cảnh báo một lần). Service mới chỉ bỏ qua `AssignmentNotOpenError`, mọi lỗi khác đều `logger.error` mỗi giờ, mãi mãi.
- Ca có thể xảy ra:
  - Nguồn K2 không kiểm `plan.provisioningType` (`role-right-source.service.ts` chỉ kiểm `seatCounting = FIXED`). Plan K3 cũ có thuê bao FIXED dẫn tới `assertRevocable` ném `TYPE_NOT_SUPPORTED` mỗi giờ, và quyền không bao giờ bị thu hồi.
  - Người duyệt chi có placement bắt đầu sau ngày hiện tại dẫn tới `EmployeeNotStartedError` mỗi giờ.
- Đề xuất: làm theo mẫu expiry. Nếu không thì ghi rõ trong SPEC rằng đây là chủ ý.

**O-3 — Lý do `ROLE_ENDED` xóa mốc "không trước ngày" của tác vụ nghỉ việc (VD-22, VD-25(b))**
- Chỗ trong mã: `revocation-open.policy.ts effectiveTiming` (dòng 45-56).
- Thêm một lý do không có `notBefore` thì `notBefore` hiệu lực của tác vụ thành `null`. Tác vụ `DEPARTURE` loại `WITH_LAST_DAY` (đáng lẽ chờ hết ngày làm cuối) có thể bị IT làm ngay. `holderNoticeDay` cũng đổi theo.
- Hành vi này đúng thiết kế BR-MF5-04, nhưng SPEC 3b không nhắc và không VD nào assert. Đề xuất: Owner xác nhận, hoặc thêm một assert ở VD-22 cho `not_before` / `due_on` sau khi thêm lý do.

**O-4 — Một tác vụ `ROLE_ENDED` sống chặn gia hạn tự động của cả thuê bao**
- Chỗ trong mã: `renewal-outcome.service.ts:314-315`.
- `continueInto` cũng chạy cho gia hạn tự động (`handlePassedRenewalDay`). Một ghế có tác vụ `ROLE_ENDED` sống làm gia hạn tự động lỗi `SEATS_HAVE_OPEN_TASKS` mỗi giờ, kéo theo ghế của mọi người khác trên thuê bao.
- Đây là hành vi có sẵn cho mọi tác vụ thu hồi (SPEC §3.4 chấp nhận cho gia hạn tay), nhưng job mới thêm một nguồn tác vụ tự động. Nên ghi vào phần rủi ro hoặc backlog.

**O-5 — Kỳ cũ P1 sau carry vẫn chạy tới đầu P2 dù đã thôi vai**
- Chỗ trong mã: `assignment.repo.ts:165` (`valid_until IS NULL`).
- Job chỉ mở tác vụ trên hàng P2 chưa bắt đầu. Hàng P1 (`valid_until` = đầu P2) không có tác vụ, nên quyền thật vẫn còn tới đầu P2 trừ khi IT làm tác vụ P2 sớm.
- SPEC §3.5 chấp nhận ("tự hết theo kỳ"). Chỉ nêu để Owner biết khoảng hở có thể dài tới gần một kỳ khi gia hạn ghi sớm.

### Nit

- **N-1:** `openRoleRights` (`assignment.repo.ts:171`) có hai điều kiện không test nào bắt: `reason.withdrawn_at IS NULL` và `reason.reference_id = seat.id`. Bỏ chúng sẽ không có test nào đỏ. Hiện vô hại vì lý do `ROLE_ENDED` không rút được và `reference_id` luôn bằng id hàng. Có thể thêm một assert phụ ở VD-25 với lý do `ROLE_ENDED` có `reference_id` khác.
- **N-2:** Dòng `1a` trong `docs/rules/database-business.md:118` chỉ liệt kê `role-right-grant` / `role-right-end`. Các luồng khác cũng khóa `app_users` sau `employees` (`changeRole`, `account-status`, `recovery-targets`) nhưng không có ở đây. Không sai, chỉ chưa đầy đủ.
- **N-3:** `role-right-end.service.ts:27` dùng một `now` cho cả lượt quét, nên lượt chạy qua nửa đêm sẽ tính hạn theo ngày cũ. Không đáng kể.
- **N-4:** Các test integration gọi `sweep()` toàn bộ DB của suite (`role-right.integration-spec.ts`, `role-right-concurrency.integration-spec.ts:233`). Mỗi lần bỏ vai `approver` sẽ mở tác vụ trên mọi quyền còn lại của `approver` từ test trước. Assert hiện chỉ xem hàng của chính test nên vẫn xanh, nhưng phụ thuộc thứ tự test. Ở VD-20, assert "ghế Slack không có tác vụ" là hiển nhiên: job lọc `role_right` nên không bao giờ chạm ghế đó.

### Các điểm đã soi và không thấy lỗi

1. **`openRoleRights` so với cổng:**
   - `L` = `NOT IN (CLOSED_FAILED, CANCELLED)`, kể cả `COMPLETED`, khớp `lockLiveRevocation` và SPEC §11.5 (§11.5 thắng định nghĩa "tác vụ sống" ở §0.1).
   - Lọc lý do còn đứng theo `source` + `reference_id` khớp `reasons.find` (có `withdrawnAt: null`) và `findClosedFailedRevocationFor`.
   - Tác vụ `CANCELLED` mang lý do `ROLE_ENDED` còn đứng là không thể xảy ra (`cancelRevocation` đòi không còn lý do; ROLE_ENDED không có nguồn rút).
   - Index unique một phần (`WHERE withdrawn_at IS NULL`) cho phép thêm lại lý do đã rút.
   - Hàng carry `valid_until NULL` chưa bắt đầu là ứng viên (VD-21).
2. **Thứ tự khóa:**
   - Job: `employees SHARE` → `app_users SHARE` (`lockAppUsersOfEmployees`) → cổng (`tasks FOR UPDATE` → `lockSeatTarget` → assignment).
   - Ghi quyền: `employees UPDATE`, xung đột với job ngay ở `employees` nên tuần tự hóa.
   - Đổi vai: advisory → `employees SHARE` → `app_users UPDATE`, rồi chỉ ghi `role_grants`; không chờ lại khóa của job.
   - IT làm tác vụ: `tasks` → `employees SHARE`, tương thích với SHARE của job.
   - Recorder / factory của cổng không khóa `app_users`, nên không có nâng cấp SHARE→UPDATE.
   - Không tìm thấy vòng chờ nào.
3. **Listener:**
   - Chỉ hàng `source = 'ROLE_RIGHT'`; SUPER_ADMIN true; IT so với hàng hiện tại (`currentOfRoleRightChain`, bỏ hàng failed/cancelled, cùng biểu thức xếp hạng với danh sách); K4 theo `role_right_lot_id`; K2 theo `getSubscriptionResponsibleItAdmin`, cùng nguồn với `lockSeatTarget`.
   - `responsibleItAdminEmployeeId` null không thể bằng `actor.employeeId` (kiểu `string`).
   - `ownerId` được zod kiểm là uuid; route `RequireRoles('IT_ADMIN','SUPER_ADMIN')`.
   - Chỉ `ROLE_RIGHT_EVIDENCE` trỏ tới owner `LICENSE_ASSIGNMENT` (`contract.policy.ts:87`), nên reader mới không mở tệp loại khác.
   - Không có ngoại lệ IT làm thay, đúng D16-AI Q3.
   - `tx` được truyền xuống mọi lần đọc.
4. **Carry:** chép đủ 3 cột, không chép `granted_on`. `carryBehindSavepoint` / `takeBack` không ảnh hưởng.
5. **Đi dây production:**
   - `RoleRightEndService`, `RoleRightEndSweeper`, `RoleRightEvidenceReadListener` khai trong `licensing.module.ts`; listener tự đăng ký ở `onModuleInit`.
   - Job theo đúng mẫu expiry: 5 phút, rồi 60 phút sau lượt trước, timer `unref`, lỗi lượt chỉ ghi log, mỗi hàng một giao dịch, phân trang keyset theo `id`, không dừng sớm khi một hàng lỗi.
   - `WorkerModule` không import `LicensingModule`.
   - CLI / seed không tắt sweeper, giống mọi sweeper hiện có (thời gian chờ 5 phút + `unref` giảm rủi ro).
6. **Test:**
   - VD-18 (lô đổi IT sang `otherIt`, `h.it1` mong 404) bắt được đột biến "listener cho mọi IT" trên mã thật.
   - VD-21 bắt đột biến "dùng hàng gốc" hoặc "dùng hàng `valid_until IS NULL`".
   - VD-25 (a)/(b) bắt các đột biến: bỏ nhánh CLOSED_FAILED, bỏ `NOT EXISTS live`, lọc theo nguồn tác vụ.
   - Bỏ `valid_until IS NULL` bị VD-21 bắt (`tasksOf(origin) = []`).
   - Không lặp lại 6 đột biến điều phối đã chạy.

### Phần đã đọc (git, SHA f5da6d1d1)

- Diff `src/` và `docs/rules/`; diff 2 tệp integration spec.
- Listener / job / service / spec mới.
- Cổng thu hồi: `revocation.service.ts`, `provisioning-revocation-opening-query.service.ts`, `provisioning-task.repo.ts` (`lockLiveRevocation`), `provisioning-task-reason.repo.ts` (`find`), `revocation-read.repo.ts`, `revocation-open.policy.ts`, `revocation.policy.ts`, `provisioning-revocation-open.service.ts` (factory), `revocation-withdrawal.*`, `provisioning-decision.service.ts` (cancel), `provisioning-holder.service.ts`, `assignment-end.service.ts`.
- Mẫu expiry: `expiry-revocation.job.ts`, `expiry-revocation.service.ts`.
- `assignment.repo.ts` (`currentOfRoleRightChain`, `currentRoleRightOrder`, `listRoleRights`), `assignment-carry.repo.ts`, `assignment.service.ts` (carry), `renewal-outcome.service.ts` (`continueInto`), `assignment-renewal.service.ts`, `assignment-facts.repo.ts`, `renewal-request.policy.ts`.
- Phía bằng chứng: `catalog.extension-points.ts`, `contract-evidence-query.service.ts`, `contract.policy.ts`, `catalog.types.ts`, `contract-evidence.dto.ts`, `evidence-files.controller.ts`, hai listener cùng loại.
- Phía tài khoản / vai: `account-record.service.ts` (`lockSpendingApproverAmong`), `role-grant.repo.ts` (`listHoldersAmong`), `account-status.service.ts` (`changeRole`), `organization-read.api.ts` (`lockEmployeeForShare`), `offboarding-handover.service.ts`.
- `worker.module.ts`, `test/support/flows/flow-template.ts`, `flow-clock.ts`, `docs/rules/security-jobs.md` (danh sách sweeper).
- SPEC 0.9 §0.1, §0.2, §3.3–3.5, §6, §7, §8, §11.4, §11.5, §11.7, §12.2, §12.4; PLAN T3/T4/T6 và "Sửa 1.0" mục 7.

### Phần chưa làm

- Không chạy test hay đột biến; dựa vào 6 đột biến điều phối đã chạy.
- Không kiểm CI, nightly.
- Không kiểm `RequestsWorkFacadeModule` có kéo `LicensingModule` vào worker một cách gián tiếp hay không.
- Không soi sâu đường `setDepartureBlock` (khóa `app_users` của nghỉ việc). Lý do: luồng tạo hồ sơ nghỉ việc khóa `employees` trước, nên đã tuần tự hóa với job.

