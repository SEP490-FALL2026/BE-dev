# Stage 9 — Implementation Readiness — Đợt 2 SPEC 0.3 (13/12/2026)

DetailedRange 245-326. Reviewer Sonnet: `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`.

## egm-style

Không Blocker; 6 Major, 8 Minor, 10 Nit.

- **M1 — "không agent con" (luật 8) mâu thuẫn "agent `prisma-migration-reviewer` được gọi":** ghi rõ ngoại lệ duy nhất (T2, T7, T8).
- **M2 — thứ tự ưu tiên:** dòng 253 gửi tới "SPEC §7", dòng 299/310 tới "SPEC Đợt 1 §8"; gom một luật ưu tiên.
- **M3 — "test trước, thấy đỏ"** không áp được cho T2 (test migration chỉ chạy CI) và T9 (khóa hành vi có sẵn, xanh ngay).
- **M4 — SHA của CI cuối:** commit `PROGRESS.md` sau CI đổi HEAD; ghi rõ CI chạy với commit T9, commit `PROGRESS.md` cuối chỉ sửa tệp đó; Mốc CI 1 chạy workflow nào, đỏ thì làm gì.
- **M5 — `PROGRESS.md` ở đâu:** tạo ở gốc repo BE của coder, không phải `coord-1204`.
- **M6 — thứ tự migration:** T7 (`…5200`, `…5300`) làm trước T8 (`…5100`) trên cùng nhánh; nói rõ gate `migration-order` chỉ so với migration đã merge (`scripts/verify/merged-migrations.txt`).
- **Minor:** "mục bỏ" định nghĩa ở chỗ khác; luật 2 không nói áp khi nào; cổng bắt đầu "không làm gì … ghi" tự mâu thuẫn, giờ Việt Nam, nối dòng cuối; nói rõ "Neon không merge; điều phối kiểm Đợt 1b trước merge"; `D-n` dễ lẫn `D13-n`; "đủ cho FE" không đo được; luật 8 viết lại "không dùng `git stash`, cần thì commit tạm"; cột "Tệp chính" lẫn skill + wildcard + tiền tố đường dẫn không đồng nhất; T6 không nêu tên tệp; T1 "sửa mô tả" không nói thành gì.
- **Nit:** bảng 7 cột quá rộng; FB-23/BL-#99/bảng G2 không chú thích; "7 lý do" vs "tác vụ"; câu giảm rủi ro mơ hồ; `:id` vs `{id}`; tên migration cắt cụt; cấp tiêu đề do ghép tệp; "SPEC Đợt 1 bản 1.5"; mục 4 "Kết thúc gói" là việc điều phối — tách tiêu đề; đường dẫn checkout.

Đã kiểm khớp: 16 MUT; VD-1…33 đều có task; tên migration khớp giữa bảng, luật 4, bảng rủi ro; tên nhánh thống nhất.

## egm-implementation-readiness

Kết luận: **CHƯA SẴN SÀNG (Major, không Blocker cứng)**. T1, T2, T9 gần đủ; T3–T8 cần khối hợp đồng + danh sách tệp. Luật dừng "phải đụng tệp ngoài phạm vi" biến chỗ thiếu tệp thành dừng phiên (cột "Tệp chính" là danh sách đọc, không phải danh sách được sửa).

Đã kiểm khớp: mọi tệp/hàm được nêu đều có (`RevocationService.open:52`, `nthWorkingDayFrom:46`, repo nhắc dòng 10/19, `TransferSettlementService.record:43`, `markLeftRefusal` `offboarding.policy.ts:240`, `departure-closure.service.ts:72,77,90`, `DevicesApi.openReturnTasksForDeparture:53`, `migrationEndingWith`/`deployMigrations` ở `test/support/migration-history.ts`); 33 VD và 16 MUT đều gán task; tên migration khớp; điều kiện bắt đầu đúng (`carriedOverRowsOf` chưa có trong `src`).

1. **Major — T3 thiếu tệp:** mã thông báo còn đăng ký ở `notifications/public/notifications.types.ts`, `inbox/notification-target.policy.ts`, `inbox/inbox.policy.ts`; test `notification-text.domains.spec.ts`, `test/integration/optimization/ghost-seat-revocation-overdue.integration-spec.ts`. Nêu tham số thông báo mới dùng lại khung `{ taskId, assignmentId, employeeId, applicationId, dueOn }`.
2. **Major — T3 đổi tên/mở rộng:** giữ tên tệp/lớp hay đổi; repo đang đọc lý do quá hạn sớm nhất chứ không `task.due_on` — chọn một.
3. **Major — T4 đơn vị `TASK`:** chưa định nghĩa `onTime`, `late`, `workingDays`, `id`, giá trị `source` của dòng, `revocationSource` nullable; không lọc `source` thì có gồm `TASK` không (`revocation-sla.dto.ts:23` "both when left out"); hàm mới của `LicensingDashboardApi` (hiện có `revocationTasksOf:47`); `SlaSource` (`revocation-sla.policy.ts:10`). Thêm khối hợp đồng + tệp.
4. **Major — T4 hạn đơn vị `TRANSFER`:** lấy `due_on` sớm nhất của tác vụ trong đơn vị; nói kỳ vọng nào của `revocation-sla.policy.spec.ts`, `revocation-sla-query.service.spec.ts` đổi.
5. **Major — T1 lịch:** licensing đọc ngày mở (`OrganizationReadApi.businessToday`), tham số (`OperatingParametersApi`), ngày nghỉ (`getNonWorkingDates(start, end)` — cần ngày cuối cửa sổ; `calendarEndOf` của optimization không import được); `RevocationService` hiện không inject các API này; chỗ sở hữu (service/factory/recorder).
6. **Major — T5 khối `revocation` ở quyền của người:** không có API licensing; `overdue`, `source` khi nhiều lý do; thêm `department-member.dto.ts`, mapper, service.
7. **Major — T5 `revocationDueOn`:** không API licensing, danh sách cần đọc theo lô; VD-11 sai route (`transfers.controller.ts:75,154` là `department-transfers/:id`).
8. **Major — T6 route ứng viên:** cần liệt kê thành viên phòng (API organization nào), gọi `TransferGuardService.successorFacts` (`transfer-guard.service.ts:61`, một người mỗi lần), tính `required`; tệp dựng ứng viên lúc lưu là `transfer-guard.service.ts`, `offboarding-change-judge.service.ts` (`judgeHeadSuccessor`); thiếu schema query, phản hồi, mã 400/404, đọc không khóa.
9. **Major — T7 job:** tên tệp/lớp, module, chu kỳ (mẫu `departure-closure.job.ts`); kiểu tác nhân hệ thống, cách tách `leaveInTx` (gọi `actorColumns(actor)`, `audit.changed`), biến thể hệ thống của `accountLockReminder`, `hooks.onLeft`; `repo.markLeft` cần `appUserId` nullable; tệp thiếu: `prisma/models/personnel.prisma`, `offboarding.types.ts:19`, `offboarding.dto.ts:291`, `offboarding.repo.ts`, mapper lịch sử, module.
10. **Major — T8 thiếu tệp:** `prisma/models/devices.prisma`; chữ ký `openReturnTasksForTransfer`, lọc `PC`; hàm `DevicesApi` liệt kê đăng ký theo người + loại; VD-25 là hành vi có sẵn — test mới hay đã có.
11. **Major — MUT và mức test:** bảng MUT Đợt 2 thiếu cột Máy/CI (Đợt 1 có); MUT bắt bởi test integration/http (VD-11, 12, 14/17, 23, 32, 33) chỉ chết ở CI; ghi mức test mỗi VD; T2, T7, T8 test migration chỉ CI.
12. **Nit — T2:** nêu tệp mẫu test migration `test/integration/requests/finance-review-retired-migration.integration-spec.ts`.
13. **Nit — T9:** nêu đường dẫn spec (VD-28 ở `board-reclaim.service.spec.ts`).
14. **Nit — điều kiện bắt đầu:** ai kiểm Đợt 1b trước merge; Neon làm gì nếu gate đỏ.
15. **Nit:** câu "16 MUT máy/CI" lặp ba nơi.

## egm-codebase-details

Kết luận: **chưa sẵn sàng** — 1 Blocker, 14 Major, 8 Nit. A1 không làm gãy tên nào PLAN dùng (chỉ lệch số dòng).

- **B1 — migration `…5000` nổ trigger `provisioning_task_reasons_immutable`** (`20261109200200_…:32-46`, trigger `20261024080000_…:140-145`). Tiền lệ vượt trigger: `ALTER TABLE … DISABLE TRIGGER … ENABLE TRIGGER` ở `20261023100000_service_account_owner_on_recorded_day/migration.sql:78`, `20261022120000_cost_centers_unit_only/migration.sql:15`.
- **M1:** PLAN không có danh sách Tạo/Sửa/Xóa — cột hiện là danh sách đọc.
- **M2:** thiếu `prisma/models/devices.prisma:165,186`, `prisma/models/personnel.prisma:284-288` (CI kiểm drift — DB-16), `pnpm prisma:generate`, `pnpm arch:routes`, `pnpm arch:graph`.
- **M3:** `device_return_tasks_guard` (`20261124134500_…:6-9`) phải thêm `transfer_id`; đặt tên CHECK, chỉ mục mới.
- **M4:** `RegistrationRecord` (`registry.repo.ts:240-255`) không có loại máy (ở `managed_devices.device_type`) ⟹ nêu cách lọc `PC`; thiếu `devices/public/devices.types.ts:53-58`, `device-return-task.types.ts:13,29-40`; `correlationId` audit (`device-return-task.service.ts:57`); thứ tự khóa.
- **M5:** bỏ 3 tệp personnel khỏi danh sách đọc `offboardingCaseId` (đọc bảng khác).
- **M6:** T7 chưa chốt kiểu tác nhân hệ thống (`PersonnelActor` = `USER | OPERATOR`, `personnel.types.ts:12-23`), `repo.markLeft` cần `appUserId` nullable (`offboarding.repo.ts:215`); dùng lại `DepartureClosureService.sweep/closeOne`, `DepartureClosureRepo.lockOpen/pageClosable`, `systemChanged`, bộ quét mỗi giờ `departure-closure.job.ts`; mọi job trong repo là `setTimeout` mỗi giờ, không phải "hằng ngày"; chú thích `transfer-guard.service.ts:119-126`.
- **M7:** `personnel/offboarding/` 25/25 ⟹ tệp mới ở `personnel/departure-closure/` (11 tệp); controller T6 cần thư mục năng lực có tên (R5).
- **M8:** T6: `successorFacts` (`transfer-guard.service.ts:61-92`) một người, gọi `inspectEmployeeAccount` khóa `FOR SHARE` (`account-record.service.ts:215-227`); liệt kê thành viên `OrganizationReadApi.getDepartmentMemberIds` (`organization-read.api.ts:367`); `required` như `offboarding-change-judge.service.ts:90`, `offboarding-preconditions.service.ts:82`; `on` trước hôm nay; registry route mới (`api-coverage-manifest-organization.ts:16-20`, `openapi-example-manifest.ts:178-179`, `openapi-example-route-codes-organization.ts:86-89`, `departments.http-spec.ts`).
- **M9:** T3: service nhắc hiện **không** ghi audit; mẫu `personnel/departure-deadline/revocation-overdue.service.ts:100-113`; mục catalog mới ở `audit-action-catalog-licensing.types.ts:221-233`; chữ + tham số `REVOCATION_TASK_OVERDUE` (`notifications.types.ts:260`, `inbox.policy.ts:360`, `notification-target.policy.ts:129`, `notification-texts-licensing.types.ts:334`); trạng thái + mệnh đề loại trừ trái code; ca hỗn hợp `GHOST_SEAT` hạn 20/12 + `RETURN` hạn 11/12.
- **M10:** T4: `rows` là tổng hợp theo IT/phòng (`revocation-sla.dto.ts:62-71`) — **không có dòng theo tác vụ để gắn `revocationSource`**; hạn 1 ngày điều chuyển tính ở `personnel/dashboard-facts/dashboard-facts.service.ts:72-94`, `personnel-dashboard.types.ts:55`; `revocationTasksOf` (`licensing-dashboard.api.ts:47`, `dashboard-facts.repo.ts:112-143`) không trả `dueOn`; điều chuyển chưa có tác vụ ⟹ hạn đơn vị?
- **M11:** T5: `PersonalSeat.revocation` không có `dueOn` (`licensing.types.ts:568`); `HeldSoftware` (`:572-578`) do `revocation-view.service.ts:72-102` cấp, còn dùng ở `devices/activation/*` (đừng lộ sang màn kích hoạt máy); `graceSchema` ở `transfer-grace.dto.ts`.
- **M12:** T1: `RevocationService` chưa inject tham số/lịch, spec dựng theo vị trí (`provisioning-revocation-open.service.spec.ts:57`) gãy; cửa sổ lịch (optimization dùng 120 ngày; plan-switch 14 ngày < tối đa 30 của tham số `parameter-definitions.policy.ts:237`); `notBefore` > hạn tự tính ⟹ kết quả gì.
- **M13:** T7: VD-18 "tài khoản khóa"; chú thích `offboarding-left.service.ts:19-21`, `personnel/README.md`; thông báo có sẵn **"mời Super Admin ghi đã nghỉ việc"** lúc chặn quyền (`block-moment.policy.ts:39-42`, `block-moment-effects.service.ts:79`, `personnel-notifier.service.ts:221-252`) — D13-54 không nói giữ/bỏ; job lọc `last_working_day < today` chặt hơn `markLeftRefusal` (`>=`); `leftOf` (`offboarding.mapper.ts:96-115`) không phân biệt hệ thống; enum ở `offboarding.types.ts:12`, `offboarding.dto.ts:284`.
- **M14:** route `software-rights` là `MANAGER`, mô tả công bố "no reason of the grant" (`department-member.controller.ts:55,78-87`) ⟹ thêm `revocation` đổi hợp đồng, sửa mô tả + DTO.
- **N1:** số dòng lệch (A1): `expiry-queue.service.ts:98`, `plan-switch-revocation.service.ts:95`, `decision-reclaim.service.ts:85`, `devices.prisma:165` ⟹ dẫn tên hàm. **N2:** VD-28 phải nói đường mở lại (`board-reclaim.service.ts:102-113`). **N3:** test FB-23 đã có. **N5:** helper `revocation-harness.ts:120-123`, `offboarding-harness.ts:136-137`. **N6:** README module `licensing`, `devices:82-84`, `personnel:117,140,165-166`. **N7:** mô tả tham số `parameter-definitions.policy.ts:241-242`. **N8:** điều kiện bắt đầu đúng.
