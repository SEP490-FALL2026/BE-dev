# Plan: grant-sla-overdue (r2)

[Spec](spec.md). Nhánh `feat/grant-sla-overdue` từ `origin/dev`. Một PR vào `dev`, không merge.
Luồng tạo tác vụ hiện có: `ProvisioningGrantService.grant` → `ProvisioningGrantWriter` (gọi `claimForGrant` ~dòng 112) →
`ProvisioningGrantTaskService.insertAndClaim` → `ProvisioningTaskRepo.insert`; tác vụ sinh ra là `IN_PROGRESS` ngay, nên phần trễ
trước khi IT bấm cấp chỉ lời nhắc bắt được.

## Thứ tự

1. **Tham số** — `operating-parameters/parameter-definitions.policy.ts`: `GRANT_SLA_WORKING_DAYS` cạnh `APPROVAL_SLA_WORKING_DAYS`.
   Chỉ code (không seed/migration). Sửa `parameter-definitions.policy.spec.ts`: `EXPECTED_KEYS` (~145) và bảng label (~235). (T12)
2. **Policy thuần** — `requests/timing/request-timing.policy.ts`: export `approvedAtOf`. File mới `requests/sla/grant-sla.policy.ts` + spec
   cạnh nó: `grantStartOf(facts)` (approvedAt ?? submittedAt), `grantDueOn(startDay, n, nonWorking)` (`addWorkingDays`),
   `grantStanding(dueOn, today, nonWorking)` (`today > dueOn`, `workingDaysBetween`), `isGrantSubject(state, type)`. (T1–T4)
3. **Migration** — theo quy trình `/create-migration`: `ALTER TYPE "SlaSubjectKind" ADD VALUE 'GRANT'`; `prisma/models/requests.prisma`
   enum thêm `GRANT`. Check `step_sla_reminders_kind_check` đã cho `step_kind` null khi khác `STEP` — không đổi. Không thêm `SlaReminderRole`.
4. **Thông báo + audit** — `notifications/public/notifications.types.ts`, `notifications/inbox/inbox.policy.ts` (params mục 6 spec),
   `inbox/notification-text/notification-texts-mf1-sla.types.ts` (gộp ở `inbox-notification-text.policy.ts`, có `satisfies` nên thiếu là lỗi
   typecheck), `notification-text.absent.spec.ts` (khai `cause`), `notification-text.domains.spec.ts` nếu text rẽ theo `cause`,
   `notification-text.table.spec.ts`. Audit: `audit-action-catalog-requests-steps.types.ts` thêm `ACCESS_REQUEST.GRANT_SLA_REMINDED`.
5. **Nối dây lời nhắc** — `requests/sla/step-sla.policy.ts`: `SlaSubjectKind` thêm `'GRANT'`, `ReminderNoticeCode`, `noticeCodeOf`,
   `noticeParamsOf`, `ReminderNoticeFacts` cho GRANT. `reminder-writer.service.ts`: `ReminderToWrite` nhận params GRANT
   (`dueOn`, `departmentId`, `beneficiaryCount`) và action audit mới; `due_at` = cuối ngày `dueOn` (`wallClockAt`).
6. **Ứng viên + quét** — `sla-subject.repo.ts`: trang ứng viên GRANT (state/type mục 4 spec, chưa có nhắc `GRANT` hôm nay), cursor
   `(submitted_at, id)`, đọc steps để tính `approvedAt`; khóa Request `FOR UPDATE SKIP LOCKED` như `lockQueuedRequest` (~140).
   `sla-recipient-facts.service.ts`: người nhận GRANT theo mẫu `grantItAdminsOf` (`requests/status/request-status-recipients.service.ts`
   ~91-104). `step-sla.service.ts`: `sweepGrants(context)` sau `sweepQueue`; tham số qua `getValuesAt(key, [mốc], tx)`;
   `SlaSweepResult.grantsReminded`; `public/step-sla-sweep.api.ts` thêm `grantsReminded` (cả object fallback trong `catch`).
7. **Hạn tác vụ qua gate** — `licensing/public/licensing.types.ts`: nhánh `GRANTABLE` của `GrantRequestAnswer` thêm `grantDueOn: BusinessDate`.
   `requests/grant/access-request-grant.listener.ts` (`AccessRequestGrantGate.claimForGrant` ~83): tính `grantDueOn` bằng policy bước 2
   (cùng tham số tại mốc). `ProvisioningGrantWriter` → `insertAndClaim` → `ProvisioningTaskRepo.insert` nhận `dueOn?` (`toDateColumn`),
   chỉ GRANT. Sửa comment "every grant" ở `provisioning-task.repo.ts` (~20, ~35). Cập nhật `test/support/grant-gate-stand-in.ts`,
   `test/support/provisioning-harness.ts`, 4 file `provisioning-grant-*.service.spec.ts`. Licensing không import requests.
8. **Integration test** — file mới `test/integration/requests/step-sla-grant.integration-spec.ts` theo mẫu
   `step-sla-queue.integration-spec.ts`, giả ngày bằng `test/support/pretend-today.ts` với năm tương đối (`h.next`), không ghi cứng năm (T5–T11).

## Verify trước khi push

- `pnpm typecheck`, `pnpm exec eslint` các file sửa, unit các file sửa, kiểm migration theo quy trình repo, `pnpm deps:check`
  (hoặc lệnh dependency-cruiser của repo).
- 1–2 integration chính (T5, T11) nếu máy chạy được Postgres; còn lại để CI.
- `git diff --stat origin/dev` chỉ gồm file của hạng mục + 2 file spec/plan này.

## Done

- CI của PR xanh toàn bộ job; T1–T12 có test và pass.
- Mô tả PR: bảng T-n → file › tên test; D-n nếu lệch spec; output các lệnh đã chạy.
