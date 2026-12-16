# SPEC Đợt 3b — Quyền theo vai cho Người duyệt chi (R8) — bản 0.1 nháp — 16/12/2026

> **Trạng thái:** bản nháp đầu, **chưa** tự review sâu, **chưa** EGM. Không giao code.
>
> - **Nguồn:** SPEC Đợt 3 §3 R8, §11.4, §12.3–§12.13 (giữ nguyên văn ở `../d3-luat-request-2026-12-16/SPEC.md`), phát hiện readiness `../d3-luat-request-2026-12-16/egm/07…11`, backlog mục 105.
> - **Quyết định đã chốt:** `D16-I` (không cho Super Admin / người không giữ vai), `D16-P` (làm đầy đủ: K2 + K4 + tệp bằng chứng + danh sách), `D16-U` (K2 chỉ thuê bao mua cố định), `D16-Z` (K4 chỉ lô không giữ cho Request), `D16-AD` (tự gia hạn; thôi vai thu hồi bằng job quét từng hàng), `D16-AG` (rủi ro có sẵn của cổng mở thu hồi chấp nhận, BL-D3-1), `D16-AH` (tách khỏi Đợt 3).
> - **Nền code:** `origin/dev` `30852d362`. Đợt 3b bắt đầu **sau khi Đợt 3 merge hết** (cùng vùng `licensing`, migration xếp sau Đợt 3).
> - **Luật cứng của coder:** khối `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md` (D16-AC, D16-AF). Vùng của gói này là vùng **nhạy cảm** (quyền, thu hồi, khóa, migration).

## 0. Thuật ngữ

| Từ             | Nghĩa                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Quyền theo vai | Assignment `PERSONAL` do IT ghi thẳng cho người đang giữ `SPENDING_APPROVER`, không qua Request; cột `role_right = true`. |
| Nguồn K2       | Một dòng thuê bao (`subscription_lines`) của thuê bao **mua cố định** (`seat_counting = 'FIXED'`).                        |
| Nguồn K4       | Một lô khóa license (`license_lots`) có `purpose ≠ 'REQUEST'`.                                                            |
| Hàng gia hạn   | Hàng `RENEWAL_CARRY` do `AssignmentCarryRepo.carry` chép sang kỳ mới.                                                     |

## 1. Phạm vi

| #    | Việc                                                                               | Ghi chú                      |
| ---- | ---------------------------------------------------------------------------------- | ---------------------------- |
| 3b-1 | `POST /api/v1/role-rights` — IT ghi quyền theo vai (K2 hoặc K4) kèm tệp bằng chứng | §3.1                         |
| 3b-2 | `GET /api/v1/role-rights` — danh sách                                              | §3.2                         |
| 3b-3 | Đọc tệp bằng chứng qua route chung `/api/v1/evidence-files`                        | §3.3, không thêm route riêng |
| 3b-4 | Gia hạn chép cờ `role_right`                                                       | §3.4                         |
| 3b-5 | Thôi vai ⟹ job quét mở thu hồi `ROLE_ENDED`                                        | §3.5                         |
| 3b-6 | Seat-tháng của quyền theo vai vào _Chưa phân bổ_                                   | §3.6                         |

Không làm: listener đổi vai trong giao dịch đổi vai; `takeBack` khi thôi vai; sửa cổng mở thu hồi dùng chung (BL-D3-1); dùng lô `REQUEST`; thuê bao tính theo thành viên; cấp cho Super Admin.

## 2. Hiện trạng đã kiểm (`30852d362`)

- **Ghi Assignment thô:** `AssignmentRepo.insert` (`licensing/assignment/assignment.repo.ts`). Lỗi DB ánh xạ bằng `toAssignmentFailure` (`assignment-conflicts.repo.ts:12-30`): hết ghế (`CHECK 'seats of the subscription'`) ⟹ `SEAT_CAPACITY`; thiếu hạn hợp đồng (`'needs an expected end date'`) ⟹ `EXPECTED_END_REQUIRED`; trùng định danh / chồng ngày ⟹ `IDENTIFIER_IN_USE` / `OVERLAP`.
- **Sức chứa K2 do DB giữ** (trigger đếm Assignment so với ghế đã mua, INV-01) — không cần đếm lại ở app.
- **Hạn hợp đồng:** trigger chặn insert Assignment có `expected_end_date` rỗng khi `employment_type ∈ {CONTRACTOR, FREELANCER, INTERN}` (`20261204000200_w3_final2_handover_and_multiline_guards/migration.sql:81-90`).
- **Khóa đích K2:** `CatalogApi.lockSeatTarget(tx, { subscriptionId, planId, servingOn })` (`catalog.api.ts:388`). Đọc dòng: `SeatLedgerApi.findWithPurchaseContext(lineId, tx)` (`seat-ledger.api.ts:187`). `subscriptions.seat_counting` (`catalog.prisma:374`).
- **Lô K4:** `LicenseLotApi.lockLot` khóa lô `6a` rồi plan `7`; `LicenseLotStockApi.accountLotCandidates(planId, undefined, tx)` trả `purpose`, `grantable` (đã trừ tác vụ cấp chưa có khóa, `license-lot-stock.service.ts:239-263`). Khóa khóa license: `LicenseKeyRepo.lock(tx, id)` (`license-key.repo.ts:325`). Gắn: `LicenseKeyAssignmentService.assign`.
- **Vai:** `IdentityAccessApi.lockSpendingApproverAmong(tx, employeeIds)` — khóa `app_users` `FOR SHARE` theo id rồi đọc grant (`account-record.service.ts:66-76`). Cấp / gỡ vai giữ `app_users` `FOR UPDATE`; đổi vai lấy `employees` `FOR SHARE` trước (`account-status.service.ts:112-135`).
- **Bằng chứng:** `CatalogApi.attachEvidence({ owner, purpose, documentIds })`; đọc qua route chung `evidence-files.controller.ts` (`GET /evidence-files`, `POST /evidence-files/:fileId/links`, `IT_ADMIN`/`SUPER_ADMIN`) ⟹ `EvidenceFileQueryService` hỏi `EvidenceReadAccess` theo `owner.kind` (mẫu `license-key/license-key-evidence-read.listener.ts`).
- **Gia hạn:** `AssignmentCarryRepo.carry` (`assignment-carry.repo.ts:18-47`) chép các cột liệt kê, đóng hàng cũ ngày bắt đầu kỳ mới; ghế có tác vụ mở ⟹ `SEATS_HAVE_OPEN_TASKS` (`renewal-outcome.service.ts:314`).
- **Thu hồi:** `RevocationService.open` ⟹ `RevocationOpeningQuery.lock` (cổng duy nhất tạo tác vụ `REVOKE`). Mẫu job: `licensing/expiry/expiry-revocation.{job,service}.ts`, đăng ký ở `licensing.module.ts:310`.
- **Seat-tháng:** `seat-history/assignment-seat-month.repo.ts`, `budgets/seat-month/seat-month-seat-facts.service.ts`, `seat-month-plan.policy.ts`.

## 3. Luật nghiệp vụ

### 3.1. Ghi quyền theo vai — `POST /api/v1/role-rights` (`roleRightGrant`, `IT_ADMIN`)

**Body:** `beneficiaryEmployeeId`; `source` = `{ kind: 'SUBSCRIPTION_LINE', subscriptionLineId }` (K2) **hoặc** `{ kind: 'LICENSE_LOT', licenseLotId }` (K4) — đúng một; `accountIdentifier`; `expectedEndDate?` (ngày, xem Q2); `evidenceDocumentIds` (1–3); `note?` (≤ 500).

**Một giao dịch, thứ tự khóa cố định** (trên xuống theo `docs/rules/database-business.md`):

1. **Đọc nguồn (không khóa)** để biết thuê bao / plan / IT phụ trách: K2 qua `findWithPurchaseContext`; K4 qua `LicenseLotApi.findLot`. Không thấy ⟹ 404 `ROLE_RIGHT.SOURCE_NOT_FOUND`. Người gọi không phải IT phụ trách nguồn ⟹ 403 `AUTHORIZATION.FORBIDDEN`.
2. **Tầng 1 — `employees` của người nhận `FOR UPDATE`** bằng `OrganizationApi.lockEmployeeForUpdate(tx, beneficiaryEmployeeId)` (`organization.api.ts:66`). Lý do: tuần tự hóa hai lượt ghi cho cùng người (kiểm `ALREADY_HELD` theo gói) và giữ thứ tự `employees → app_users` như đổi vai, tránh vòng chờ với sửa hồ sơ nhân viên (phát hiện `egm/11` mục 1, 4).
3. **`app_users` `FOR SHARE`:** `lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])` ≠ người đó ⟹ 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`. Người nhận giữ `SUPER_ADMIN` ⟹ 422 `ROLE_RIGHT.NOT_ALLOWED` (`D16-I`).
4. **Tệp bằng chứng** (tầng tệp `3c`): khóa và kiểm như hoàn tất cấp; sai ⟹ 422 `ROLE_RIGHT.EVIDENCE_INVALID`.
5. **Nguồn:**
   - **K2:** thuê bao `seat_counting ≠ 'FIXED'` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL`. `lockSeatTarget(tx, { subscriptionId, planId, servingOn: hôm nay })`; đích trả về khác `subscriptionLineId` đã gửi hoặc không `ACTIVE` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL`. Kiểm lại IT phụ trách trên đích đã khóa.
   - **K4:** `lockLot` (lô `6a` ⟹ plan `7`). `accountLotCandidates`: không thấy lô ⟹ 409 `NO_FREE_SEAT`; `purpose = 'REQUEST'` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `details.reason = 'LOT_RESERVED_FOR_REQUEST'` (`D16-Z`); `grantable ≤ 0` ⟹ 409 `NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`. Chọn khóa `LicenseKeyRepo.lockFreeOfLot(tx, lotId)` (mới: `license_lot_id = $1 AND status = 'IN_STORE' AND withdrawn_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE`), không có ⟹ 409 `NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`.
6. **Kỳ gia hạn đã ghi trước (Q1):** thuê bao K2 có `renewedById` (kỳ kế đã ghi) và ngày bắt đầu kỳ kế > hôm nay — đọc như `AssignmentService.carryToNextPeriod` (`assignment.service.ts:382-397`: `periods.getPeriods`, `nextPeriodStart`) ⟹ 409 `ROLE_RIGHT.NEXT_PERIOD_RECORDED`. (K4 không có kỳ.)
7. **`ALREADY_HELD`:** người nhận đã có Assignment `PERSONAL` còn hiệu lực hoặc tương lai (`failed_at`, `cancelled_at` rỗng; `valid_until` rỗng hoặc > hôm nay) **cùng `planId`**, mọi nguồn ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`. Đọc dưới khóa bước 2.
8. **Insert Assignment** (`AssignmentRepo.insert`, mở rộng `NewAssignment` với `grantedOn`, `roleRight`, `roleRightLotId`): `kind PERSONAL`, `source ROLE_RIGHT`, `role_right = true`, `planId`, `subscriptionId` (K2) / `null` (K4), `role_right_lot_id` = lô (K4) / `null` (K2), `accountIdentifier` chuẩn hóa như `createFromRequest`, `costCenterId null`, `owningDepartmentId` = phòng hiện tại của người nhận hoặc `null`, `validFrom = grantedOn = hôm nay` (ngày tổ chức), `validFromBasis ACTUAL`, `validUntil null`, `expectedEndDate` = body. Lỗi DB qua `toAssignmentFailure`: `SEAT_CAPACITY` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_SEAT'`; `EXPECTED_END_REQUIRED` ⟹ 422 `ROLE_RIGHT.EXPECTED_END_REQUIRED` (`path expectedEndDate`); `IDENTIFIER_IN_USE` ⟹ 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`; `OVERLAP` ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`.
9. **K4:** `LicenseKeyAssignmentService.assign(tx, { licenseKeyId, assignmentId, licenseLotId, subscriptionId: null, … })`.
10. **Gắn bằng chứng:** `attachEvidence({ owner: { kind: 'LICENSE_ASSIGNMENT', id }, purpose: 'ROLE_RIGHT_EVIDENCE', documentIds })`.
11. **Audit** `ROLE_RIGHT.GRANTED` (actor IT; `after`: `source.kind`, nguồn id, `planId`, `beneficiaryEmployeeId`). **Thông báo** `ROLE_RIGHT_GRANTED` cho Super Admin.

Trả 201: Assignment theo hình phần tử danh sách §3.2.

### 3.2. Danh sách — `GET /api/v1/role-rights` (`roleRightList`)

- `SUPER_ADMIN`: cả công ty. `IT_ADMIN`: quyền có nguồn mình phụ trách (K2: IT phụ trách thuê bao; K4: IT phụ trách lô `role_right_lot_id`).
- Lọc `status = ACTIVE | ENDED | ALL` (mặc định `ACTIVE`: chưa kết thúc), phân trang chuẩn, sắp `grantedOn DESC, id ASC`.
- Phần tử: `assignmentId`, người giữ (`employeeId`, mã, tên), phần mềm, gói, nguồn (`kind`, id, tên dòng/lô), `accountIdentifier`, `grantedOn`, `validUntil`, `holderStillApprover` (đọc lúc trả), tác vụ thu hồi đang mở (`taskId`, `dueOn`) nếu có.

### 3.3. Đọc tệp bằng chứng (route chung, Q3)

- Dùng route có sẵn `GET /api/v1/evidence-files?ownerKind=LICENSE_ASSIGNMENT&ownerId=…` và `POST /api/v1/evidence-files/{fileId}/links`. **Không** thêm route `role-rights/{id}/evidence`.
- Listener mới `licensing/role-right/role-right-evidence-read.listener.ts` (`kind = 'LICENSE_ASSIGNMENT'`, mẫu `license-key-evidence-read.listener.ts`): chỉ Assignment `role_right = true`; `SUPER_ADMIN` đọc; `IT_ADMIN` đọc khi phụ trách nguồn (K2 qua `getSubscriptionResponsibleItAdmin(subscriptionId)`; K4 qua `LicenseLotApi.findLot(role_right_lot_id).responsibleItAdminEmployeeId`) — dùng `role_right_lot_id` nên vẫn đúng sau khi khóa đã về kho. Khác ⟹ 404 như route chung.

### 3.4. Gia hạn

- `AssignmentCarryRepo.carry` chép thêm `role_right` và `role_right_lot_id` **vô điều kiện**, không đọc vai, không khóa tài khoản.
- Ghế có tác vụ thu hồi mở (kể cả `ROLE_ENDED`) ⟹ gia hạn trả 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` như hiện có.

### 3.5. Thôi vai — job quét (`D16-AD`)

- `licensing/role-right/role-right-end.job.ts` (`RoleRightEndSweeper`) + `role-right-end.service.ts` (`RoleRightEndService.sweep(now)`), theo **đúng** mẫu `ExpiryRevocationSweeper` / `ExpiryRevocationService`: đăng ký ở `licensing.module.ts` cạnh `ExpiryRevocationSweeper` (API), chờ 5 phút, lượt kế 60 phút sau khi lượt trước xong; lỗi một hàng ghi log, sang hàng sau.
- **Ứng viên** `AssignmentRepo.openRoleRights()` (đọc, không khóa): `role_right = true`, `kind PERSONAL`, `failed_at`/`cancelled_at` rỗng, `valid_until IS NULL` (gồm hàng gia hạn chưa bắt đầu), không có tác vụ `REVOKE` đang sống mang lý do `ROLE_ENDED` chưa rút; sắp `(subscription_id NULLS LAST, id)`.
- **Mỗi hàng một giao dịch:**
  1. `OrganizationReadApi.lockEmployeeForShare(tx, employeeId)` (`organization-read.api.ts:425`) ⟹ `lockSpendingApproverAmong(tx, [employeeId])`. Còn giữ vai ⟹ bỏ qua.
  2. `RevocationService.open(tx, system, { assignmentId, source: 'ROLE_ENDED', decision: { decidedByEmployeeId: null, decidedRole: 'SYSTEM', referenceKind: 'ROLE_RIGHT', referenceId: assignmentId }, noReopenAfterFailure: true })`, `now` từ `sweep(now)`. Đã có tác vụ sống ⟹ thêm lý do (luật có sẵn). `AssignmentNotOpenError` ⟹ bỏ qua.
- `ROLE_ENDED` thêm vào `REVOCATION_SOURCES` và `hasStandardDeadline` (`revocation-open.policy.ts`): hạn `REVOCATION_DUE_WORKING_DAYS`.
- Hàng kỳ cũ đã có `valid_until` (vì carry) không xử lý: tự hết theo kỳ.

### 3.6. Chi phí

- `AssignmentSeatMonthRepo` chọn thêm `role_right`; facade truyền `roleRight`; `seat-month-seat-facts.service.ts` chép sang `SeatToCharge.roleRight`; `seat-month-plan.policy.ts` gán `costCenterId = null` khi `roleRight` — **mọi** ngày của đoạn, kể cả sau thôi vai chờ thu hồi. Không khoản cam kết. K4 không tính seat-tháng.
- `assignment.dto.ts` và `department-tools.controller.ts` mở danh sách `source` thêm `ROLE_RIGHT`.

### 3.7. Quyết định chờ Owner (bản nháp ghi theo đề xuất; Owner xác nhận trước EGM)

| #   | Câu                                                 | Đề xuất (đã viết vào SPEC)                                        | Phương án khác                                                                                           |
| --- | --------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Q1  | Cấp K2 khi thuê bao đã có kỳ kế tiếp được ghi trước | Từ chối 409 `NEXT_PERIOD_RECORDED`; IT cấp sau khi kỳ mới bắt đầu | Chép sang kỳ kế ngay lúc cấp như đường Request (`carryToNextPeriod`), thêm khóa kỳ kế + mã hết ghế kỳ kế |
| Q2  | Người nhận là CONTRACTOR / FREELANCER / INTERN      | Body `expectedEndDate` (bắt buộc với nhóm này, DB đã chặn)        | Không cấp quyền theo vai cho nhóm này (422)                                                              |
| Q3  | Ai đọc tệp bằng chứng                               | Super Admin + IT phụ trách nguồn (qua route chung)                | Thêm người được cấp quyền (Người duyệt chi)                                                              |

## 4. Migration (sau Đợt 3; giữ tên đã dành)

| #   | Tên                                          | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1  | `20261231010400_licensing_role_right_values` | `ADD VALUE IF NOT EXISTS`: `AssignmentSource.ROLE_RIGHT`, `RevocationSource.ROLE_ENDED`, `EvidenceOwnerKind.LICENSE_ASSIGNMENT`, `DocumentPurpose.ROLE_RIGHT_EVIDENCE` (tệp riêng, không giao dịch dùng giá trị mới)                                                                                                                                                                                                                                                                                                                                                                 |
| M2  | `20261231010500_licensing_role_right_flag`   | `license_assignments.role_right BOOLEAN NOT NULL DEFAULT false`, `role_right_lot_id UUID NULL REFERENCES license_lots(id)`; CHECK `role_right ⟹ source IN ('ROLE_RIGHT','RENEWAL_CARRY')`; CHECK `source = 'ROLE_RIGHT' ⟹ role_right`; CHECK `role_right_lot_id IS NOT NULL ⟹ role_right`; guard bất biến `license_assignments` (bản mới nhất) thêm `role_right`, `role_right_lot_id` vào cột không đổi; mở hai CHECK của `20261222000100_it_evidence_owner` cho `LICENSE_ASSIGNMENT` + `ROLE_RIGHT_EVIDENCE` (chép định nghĩa mới nhất). `SET LOCAL lock_timeout = '5s'`, chỉ tiến. |

Nếu Đợt 3 merge làm `…010400` / `…010500` không còn lớn hơn migration cuối ⟹ đổi tên cho lớn hơn trước khi code (gate `migration-order`).

## 5. Ví dụ nghiệp vụ (`VD-n`; I = integration, U = unit)

| VD    | Cho                                                                                              | Khi                                                        | Thì                                                                                                          | Mức |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --- |
| VD-1  | A giữ `SPENDING_APPROVER`; dòng M365 (thuê bao FIXED) còn 1 ghế _Trống_; IT phụ trách            | `POST` K2                                                  | 201; Assignment `ROLE_RIGHT`, `role_right = true`, `costCenterId null`; dòng còn 0                           | I   |
| VD-2  | Như VD-1, dòng hết ghế                                                                           | `POST`                                                     | 409 `NO_FREE_SEAT`, `reason NO_FREE_SEAT`                                                                    | I   |
| VD-3  | Thuê bao `seat_counting = MEMBERS`                                                               | `POST` K2                                                  | 409 `SOURCE_NOT_POOL`                                                                                        | I   |
| VD-4  | Lô K4 thường còn 2 khóa `IN_STORE`, khóa id nhỏ hơn đã rút                                       | `POST` K4                                                  | 201; gắn khóa **chưa rút**; `role_right_lot_id` = lô                                                         | I   |
| VD-5  | Lô `purpose = REQUEST` còn khóa                                                                  | `POST` K4                                                  | 409 `NO_FREE_SEAT`, `LOT_RESERVED_FOR_REQUEST`; không Assignment                                             | I   |
| VD-6  | Lô thường 1 khóa, 1 tác vụ cấp K4 chưa gắn khóa (`grantable = 0`)                                | `POST` K4                                                  | 409 `NO_FREE_SEAT`, `NO_FREE_KEY`                                                                            | I   |
| VD-7  | E không giữ vai                                                                                  | `POST` cho E                                               | 422 `NOT_SPENDING_APPROVER`                                                                                  | I   |
| VD-8  | IT X không phụ trách nguồn                                                                       | `POST`                                                     | 403                                                                                                          | I   |
| VD-9  | Tệp bằng chứng của người khác                                                                    | `POST`                                                     | 422 `EVIDENCE_INVALID`; không Assignment, kho không đổi                                                      | I   |
| VD-10 | A đã giữ gói M365 qua Request trên thuê bao S1                                                   | `POST` K2 trên thuê bao S2 cùng gói                        | 409 `ALREADY_HELD`                                                                                           | I   |
| VD-11 | Hai `POST` song song cho A, cùng gói, hai thuê bao còn ghế (2 connection, barrier)               | —                                                          | Một 201, một 409 `ALREADY_HELD`                                                                              | I   |
| VD-12 | A là CONTRACTOR, không gửi `expectedEndDate`                                                     | `POST`                                                     | 422 `EXPECTED_END_REQUIRED`                                                                                  | I   |
| VD-13 | Thuê bao đã ghi kỳ kế chưa bắt đầu                                                               | `POST` K2                                                  | 409 `NEXT_PERIOD_RECORDED`                                                                                   | I   |
| VD-14 | `POST` R8 tranh ghế cuối với `POST /provisioning-tasks` mở cấp Request của E cùng dòng (barrier) | —                                                          | Đúng một 201; R8 thua ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`; Request thua ⟹ 409 `LICENSE_ASSIGNMENT.SEAT_CAPACITY` | I   |
| VD-15 | `POST` cho A song song với gỡ vai A (barrier, ép hai thứ tự)                                     | —                                                          | Gỡ trước ⟹ 422 `NOT_SPENDING_APPROVER`; ghi trước ⟹ 201, rồi `sweep` ⟹ đúng 1 tác vụ `ROLE_ENDED`            | I   |
| VD-16 | `POST` cho A song song với sửa email công việc của A (barrier)                                   | —                                                          | Không deadlock (`40P01`), cả hai thành công                                                                  | I   |
| VD-17 | IT phụ trách                                                                                     | `GET /role-rights`                                         | Thấy VD-1; IT khác không thấy                                                                                | I   |
| VD-18 | Sau VD-4, khóa đã thu hồi về kho                                                                 | IT phụ trách lô đọc `GET /evidence-files` owner Assignment | 200; IT khác 404                                                                                             | I   |
| VD-19 | A giữ quyền VD-1, Super Admin chuyển vai sang B                                                  | `sweep`                                                    | Tác vụ `REVOKE` `ROLE_ENDED`, `referenceKind ROLE_RIGHT`; hạn `REVOCATION_DUE_WORKING_DAYS`                  | I   |
| VD-20 | Như VD-19                                                                                        | `sweep` hai lần                                            | Đúng 1 tác vụ, 1 lý do                                                                                       | I   |
| VD-21 | A thôi vai rồi được cấp lại trước lượt quét                                                      | `sweep`                                                    | Không tác vụ                                                                                                 | I   |
| VD-22 | A có ghế baseline Slack                                                                          | `sweep` sau thôi vai                                       | Ghế baseline không có tác vụ                                                                                 | I   |
| VD-23 | Quyền của A gia hạn                                                                              | Đọc                                                        | Hàng mới `role_right = true`, cùng `role_right_lot_id`                                                       | I   |
| VD-24 | A đã carry (hàng cũ có `valid_until`, hàng mới chưa bắt đầu), A thôi vai                         | `sweep`                                                    | Tác vụ chỉ trên hàng mới                                                                                     | I   |
| VD-25 | Như VD-24, hàng mới đã có tác vụ `DEPARTURE`                                                     | `sweep`, rồi hủy nghỉ việc                                 | Cùng tác vụ thêm lý do `ROLE_ENDED`; sau hủy, tác vụ vẫn sống với `ROLE_ENDED`                               | I   |
| VD-26 | Sweep mở `ROLE_ENDED` trên ghế A thuộc tập carry; kỳ mới đủ chỗ                                  | Ghi gia hạn                                                | 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`                                                             | I   |
| VD-27 | A giữ quyền cả tháng 12, thôi vai 20/12, thu hồi xong 26/12                                      | Chốt seat-tháng 12                                         | Mọi ngày tới 26/12 vào _Chưa phân bổ_                                                                        | I   |

## 6. Đột biến bắt buộc (`MUT-n`, CI = nhánh `mut/d3b-<MUT>`)

| MUT    | Đột biến                                     | Test phải đỏ       |
| ------ | -------------------------------------------- | ------------------ |
| MUT-1  | Bỏ kiểm vai (bước 3)                         | VD-7               |
| MUT-2  | Cho lô `REQUEST`                             | VD-5               |
| MUT-3  | `ALREADY_HELD` theo thuê bao thay vì gói     | VD-10              |
| MUT-4  | Bỏ khóa `employees` bước 2                   | VD-11 (hoặc VD-16) |
| MUT-5  | `lockFreeOfLot` bỏ `withdrawn_at IS NULL`    | VD-4               |
| MUT-6  | Job bỏ kiểm vai                              | VD-21              |
| MUT-7  | Ứng viên bỏ hàng chưa bắt đầu                | VD-24              |
| MUT-8  | Ứng viên bỏ điều kiện `role_right`           | VD-22              |
| MUT-9  | Carry không chép cờ                          | VD-23              |
| MUT-10 | Seat-tháng quyền theo vai về phòng người giữ | VD-27              |
| MUT-11 | Listener bằng chứng cho mọi IT               | VD-18              |

## 7. Thứ tự khóa (tóm tắt)

- **Ghi R8:** `employees` (1) `FOR UPDATE` ⟹ `app_users` `FOR SHARE` ⟹ tệp (3c) ⟹ K2: đích thuê bao (6 / 6c / 7) · K4: lô (6a) ⟹ plan (7) ⟹ khóa (7b) ⟹ Assignment insert (8).
- **Job quét (mỗi hàng):** `employees` (1) `FOR SHARE` ⟹ `app_users` `FOR SHARE` ⟹ cổng mở thu hồi có sẵn (3b ⟹ đích ⟹ 8). Rủi ro có sẵn của cổng: BL-D3-1 (`D16-AG`).
- `app_users` chưa có hàng trong bảng tầng của `database-business.md`: gói này thêm ghi chú "`app_users` đứng sau `employees` (1), trước `departments` (2)" (đúng thứ tự đổi vai đang dùng).

## 8. Kiểm, dừng phiên

- Luật cứng GAP: `PROMPT-CODER-LUAT-CUNG.md`. Vùng nhạy cảm ⟹ SPEC hai nghĩa thì dừng task, hỏi.
- Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
- Migration: `create-migration` + `prisma-migration-reviewer`.

## 9. Lịch sử

- 0.1 (16/12/2026): bản nháp đầu từ SPEC Đợt 3 R8 + phát hiện readiness `egm/07…11`; gọn hơn: bỏ route bằng chứng riêng (dùng route chung), bỏ `takeFreeSeat` (sức chứa K2 do DB giữ), thêm `role_right_lot_id`, khóa `employees` trước `app_users`, Q1–Q3 chờ Owner.
