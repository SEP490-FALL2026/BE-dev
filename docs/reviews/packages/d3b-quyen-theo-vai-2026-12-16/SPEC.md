# SPEC Đợt 3b — Quyền theo vai cho Người duyệt chi — bản 0.2 — 16/12/2026

> **Trạng thái:** bản 0.2 viết lại sau EGM 7 vòng trên bản 0.1 (`egm/01…07`). Các quyết định nghiệp vụ đã chốt (§0.2). **Chưa giao code** cho tới khi lượt readiness hẹp trên bản 0.2 đạt.
>
> - **Nền code:** `origin/dev` `30852d362`. Số dòng trong tài liệu chỉ để tra nhanh; coder tìm lại theo **tên hàm** trên SHA bắt đầu làm.
> - **Điều kiện bắt đầu code:** Đợt 3 (`../d3-luat-request-2026-12-16/`, làn A-cat, A-req, B) đã merge hết vào `dev`. Điều phối ghi SHA bắt đầu và tên migration chính thức vào mục "Bắt đầu" của PLAN trước khi giao.
> - **Luật cứng của coder:** khối `../../templates/PROMPT-CODER-LUAT-CUNG.md`. Gói này thuộc **vùng nhạy cảm** (quyền, thu hồi, khóa DB, migration, hợp đồng API): SPEC đọc được hai nghĩa ⟹ ghi `GAP-n`, dừng task đó, hỏi điều phối.

## 0. Thuật ngữ, quyết định, quy ước

### 0.1. Thuật ngữ

| Từ                 | Nghĩa                                                                                                                                                                                                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Người duyệt chi    | Người giữ vai `SPENDING_APPROVER`. Mỗi tài khoản chỉ có một vai hiệu lực, nên Super Admin không bao giờ đồng thời là Người duyệt chi.                                                                                                                                               |
| Quyền theo vai     | Assignment `PERSONAL` do IT ghi thẳng cho Người duyệt chi, không qua Request; có cờ `role_right = true`.                                                                                                                                                                            |
| Hàng gốc           | Assignment có `source = 'ROLE_RIGHT'` — hàng IT ghi. Mỗi hàng gốc có `role_right_origin_id` = chính id của nó.                                                                                                                                                                      |
| Hàng gia hạn       | Assignment `source = 'RENEWAL_CARRY'` mà gia hạn thuê bao chép từ hàng trước (`AssignmentCarryRepo.carry`). Hàng gia hạn của quyền theo vai giữ `role_right = true` và cùng `role_right_origin_id` với hàng gốc. Cần cả `source` lẫn cờ vì carry đổi `source`, còn cờ phải đi theo. |
| Nguồn K2           | Một dòng thuê bao (`subscription_lines`) của thuê bao **mua cố định** (`seat_counting = 'FIXED'`): cấp = chiếm một ghế _Trống_ của dòng.                                                                                                                                            |
| Nguồn K4           | Một lô license key (`license_lots`) có plan K4 gắn theo tài khoản (`keyBinding = 'ACCOUNT'`) và `purpose ≠ 'REQUEST'`: cấp = gắn một license key còn trong kho của lô.                                                                                                              |
| "Khóa"             | Luôn là **lock** DB. License key gọi là "key".                                                                                                                                                                                                                                      |
| IT phụ trách nguồn | K2: `responsibleItAdminEmployeeId` của đích thuê bao đã khóa (`lockSeatTarget`). K4: `responsibleItAdminEmployeeId` của lô đã khóa (`lockLot`).                                                                                                                                     |
| Thôi vai           | Kết quả: người giữ quyền theo vai **không còn** giữ `SPENDING_APPROVER` (do gỡ vai, đổi vai sang người khác…). Job quét phát hiện và mở thu hồi.                                                                                                                                    |
| Tác vụ sống        | Tác vụ `REVOKE` có trạng thái khác `COMPLETED`, `CLOSED_FAILED`, `CANCELLED`.                                                                                                                                                                                                       |
| Lý do còn đứng     | Lý do của tác vụ chưa bị rút (`withdrawn_at IS NULL`). Hủy nghỉ việc rút lý do `DEPARTURE`.                                                                                                                                                                                         |
| _Chưa phân bổ_     | Seat-tháng có `costCenterId = null`: không tính cho phòng nào, rơi vào dòng **kho dùng chung** và trừ vào dự phòng kho (`sharedPoolUnallocated` ở `budget-table-view.service.ts`).                                                                                                  |
| Seat-tháng         | Khoản chi phí theo tháng của một ghế K2, chia theo ngày giữ (`budgets/seat-month/`). K4 không có seat-tháng (chi phí lô tính theo hóa đơn lô).                                                                                                                                      |
| Kỳ kế              | Kỳ thuê bao tiếp theo đã được ghi trước (`renewedById`) mà chưa tới ngày bắt đầu.                                                                                                                                                                                                   |

### 0.2. Quyết định đã chốt (`../../coordinator/2026-12-13/DECISIONS.md`)

| Mã       | Nội dung                                                                                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `D16-I`  | Không cấp quyền theo vai cho Super Admin hay người không giữ `SPENDING_APPROVER`.                                                                                                                                                                                                                                                           |
| `D16-P`  | Làm đầy đủ: K2 + K4 + tệp bằng chứng + danh sách.                                                                                                                                                                                                                                                                                           |
| `D16-U`  | K2 chỉ thuê bao mua cố định; thuê bao tính theo thành viên ⟹ từ chối.                                                                                                                                                                                                                                                                       |
| `D16-Z`  | K4 chỉ lô không mua cho Request.                                                                                                                                                                                                                                                                                                            |
| `D16-AD` | Quyền theo vai tự gia hạn; thôi vai ⟹ job quét mở thu hồi từng hàng còn mở qua cổng mở thu hồi có sẵn.                                                                                                                                                                                                                                      |
| `D16-AG` | Rủi ro có sẵn của cổng mở thu hồi (BL-D3-1, backlog 101) chấp nhận; không sửa cổng.                                                                                                                                                                                                                                                         |
| `D16-AH` | R8 tách khỏi Đợt 3 thành gói này.                                                                                                                                                                                                                                                                                                           |
| `D16-AI` | Q1: thuê bao đã ghi kỳ kế ⟹ từ chối, cấp sau khi kỳ mới bắt đầu. Q2: CONTRACTOR / FREELANCER / INTERN phải gửi `expectedEndDate`. Q3: tệp bằng chứng đọc bởi Super Admin + IT phụ trách nguồn.                                                                                                                                              |
| `D16-AJ` | E1: không thông báo, chỉ audit. E2: giữ "mỗi người một quyền cho cùng một gói" (`ALREADY_HELD`). E3: một mã `NOT_SPENDING_APPROVER` cho cả Super Admin. E4: được cấp lại vai sau khi đã mở `ROLE_ENDED` ⟹ không tự rút, IT đóng tay. E5: danh sách chỉ quyền chưa kết thúc, bỏ `note`, bỏ cột trạng thái vai và tác vụ. E6: thu gọn VD/MUT. |

### 0.3. Quy ước

- Mã lỗi viết đầy đủ (`ROLE_RIGHT.NO_FREE_SEAT`); chi tiết lý do luôn ở `details.reason`.
- `⟹` = "thì"; `→` = thứ tự khóa / bước.
- "Hôm nay" = ngày của tổ chức, lấy như các luồng cấp hiện có (`BudgetFacts`/`BusinessDate`).

## 1. Phạm vi

| #   | Việc                                                                  | Mục  | Task PLAN |
| --- | --------------------------------------------------------------------- | ---- | --------- |
| 1   | `POST /api/v1/role-rights` (`roleRightGrant`) — IT ghi quyền theo vai | §3.1 | T2        |
| 2   | `GET /api/v1/role-rights` (`roleRightList`)                           | §3.2 | T2        |
| 3   | Đọc tệp bằng chứng qua route chung `/api/v1/evidence-files`           | §3.3 | T3        |
| 4   | Gia hạn chép cờ, gốc, ngày cấp                                        | §3.4 | T4        |
| 5   | Job quét thôi vai                                                     | §3.5 | T4        |
| 6   | Seat-tháng vào _Chưa phân bổ_                                         | §3.6 | T5        |
| —   | Migration                                                             | §5   | T1        |

**Không làm:** xử lý trong giao dịch đổi vai (khóa ngược thứ tự — dùng job, `D16-AD`); gỡ hàng gia hạn khi thôi vai; sửa cổng mở thu hồi (`D16-AG`); lô mua cho Request (`D16-Z`); thuê bao tính theo thành viên (`D16-U`); thông báo (`D16-AJ` E1); tự rút `ROLE_ENDED` khi được cấp lại vai (E4).

## 2. Hiện trạng đã kiểm (`30852d362`)

- **CHECK nguồn:** `license_assignments_handover_names_predecessor` (bản mới nhất `20261113000600_licensing_machine_account_flag/migration.sql`) chỉ cho `HANDOVER`, `REQUEST`, `BASELINE`, `RENEWAL_CARRY`, `MACHINE_ACCOUNT_CONVERSION` ⟹ phải mở cho `ROLE_RIGHT` (§5).
- **Guard bất biến** `license_assignment_reject_change()` bản mới nhất ở `20261231005200_personnel_drop_transfer_grace/migration.sql`.
- **Ngày:** CHECK `license_assignments_expected_end_order` (`expected_end_date >= valid_from`); trigger bắt `expected_end_date` với `employment_type ∈ {CONTRACTOR, FREELANCER, INTERN}` (`20261204000200_…`). Mapper lỗi DB `toAssignmentFailure` (`assignment-conflicts.repo.ts`): `SEAT_CAPACITY`, `EXPECTED_END_REQUIRED`, `IDENTIFIER_IN_USE`, `OVERLAP` — **không** có ca `expected_end_order` (nên kiểm trước insert).
- **Sức chứa K2** do trigger DB giữ (đếm Assignment so với ghế mua). Thuê bao đã có quyết định hủy: `SharedPoolCapacityRepo.endingAmong` (dùng ở `SharedPoolService.grantableOf`).
- **Ghi Assignment:** `AssignmentRepo.insert` (nhận `effectiveFrom`, `effectiveFromBasis`); `toRecord` / `RECORD_SELECT` ở `assignment-record.mapper.ts`; predicate `HOLDING(day)` ở `assignment.repo.ts`; chuẩn hóa định danh `normalizeAccountIdentifier` (`licensing/public/account-identifier.policy.ts`).
- **Kiểu nguồn viết tay:** `AssignmentSource` (`licensing/public/licensing.types.ts`), `SeatInForceSource` (`licensing/public/licensing-seat-month.types.ts`), `source` trong `budgets/running-uncommitted/running-uncommitted.policy.ts`.
- **Khóa:** `OrganizationApi.lockEmployeeForUpdate(tx, employeeId)`, `OrganizationReadApi.lockEmployeeForShare(tx, employeeId)`; `IdentityAccessApi.lockSpendingApproverAmong(tx, ids)` (khóa `app_users` `FOR SHARE` rồi đọc grant; trả id người giữ vai hoặc `null`); `CatalogApi.lockSeatTarget(tx, { subscriptionId, planId, servingOn })`; `LicenseLotApi.lockLot(tx, lotId)` trả `LicenseLotView` gồm `responsibleItAdminEmployeeId`, `purpose`, `planId`, `planProvisioningType`, `keyBinding`, `applicationStatus`.
- **Đọc nguồn K2:** `SeatLedgerApi.findWithPurchaseContext(lineId, tx)`. Kỳ kế: như `AssignmentService.carryToNextPeriod` (`periods.getPeriods`, `renewedById`, `nextPeriodStart` — chỉ kỳ kế `ACTIVE`, có `startDate`, bắt đầu sau hôm nay).
- **K4:** `LicenseLotStockApi.accountLotCandidates(planId, undefined, tx)` (`grantable` đã trừ tác vụ cấp chưa có key); `LicenseKeyRepo.lock(tx, id)`; `LicenseKeyAssignmentService.assign(tx, actor, { organizationId, licenseKeyId, assignmentId, subscriptionId: null, licenseLotId })`.
- **Bằng chứng:** `CatalogApi.attachRequiredEvidence(tx, actor, { owner, purpose, documentIds })` khóa từng tệp (tầng 3c), kiểm người tải / purpose / trạng thái, rồi gắn — **trong cùng lời gọi**; lỗi đã biết ⟹ `DocumentAttachRefusedError`. Kiểu công khai `EVIDENCE_OWNER_KINDS`, `IT_EVIDENCE_PURPOSES` (`catalog/public/catalog.types.ts`); luật purpose / cặp owner ở `catalog/contract/contract.policy.ts`. Route chung `evidence-files.controller.ts`: `GET /evidence-files?ownerKind&ownerId`, `POST /evidence-files/{fileId}/links?ownerKind&ownerId`, `IT_ADMIN`/`SUPER_ADMIN`, hỏi `EvidenceReadAccess` theo `ownerKind`; không được đọc ⟹ 404 `EVIDENCE_FILE.NOT_FOUND`.
- **Gia hạn:** `AssignmentCarryRepo.carry` chép các cột liệt kê, ghi `valid_from` = ngày đầu kỳ mới (`RECORDED`), **không** chép `granted_on`; đóng hàng cũ. Ghế có tác vụ mở ⟹ `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` (kiểm **sau** sức chứa).
- **Thu hồi:** `RevocationService.open` → `RevocationOpeningQuery.lock` (cổng duy nhất tạo tác vụ `REVOKE`); `AssignmentEndService.lock` khóa đích chỉ khi có `subscriptionId`. Mẫu job: `licensing/expiry/expiry-revocation.{job,service,repo}.ts` (5 phút, rồi 60 phút sau lượt trước; phân trang keyset; mỗi quyền một giao dịch).
- **Seat-tháng:** `splitSeatMonth` (`seat-month.policy.ts`) bỏ ngày không có placement; khoảng tính `[heldFrom, heldUntil)`.
- **Danh sách:** phạm vi IT qua `SubscriptionPeriodApi.getResponsibleSubscriptionIds`, `LicenseLotApi.getResponsibleLotIds`; danh tính qua `OrganizationReadApi.getEmployees`.

## 3. Luật nghiệp vụ

### 3.1. Ghi quyền theo vai — `POST /api/v1/role-rights` (`roleRightGrant`, `RequireRoles('IT_ADMIN')`)

**Body** (strict): `beneficiaryEmployeeId` (uuid); `source` = `{ kind: 'SUBSCRIPTION_LINE', subscriptionLineId }` **hoặc** `{ kind: 'LICENSE_LOT', licenseLotId }`; `accountIdentifier` (chuỗi 1–320 ký tự); `expectedEndDate?` (ngày `YYYY-MM-DD`); `evidenceDocumentIds` (1–3 uuid, không trùng). Sai hình ⟹ 422 `VALIDATION_ERROR`.

**Một giao dịch, theo thứ tự (khóa từ trên xuống, §8):**

1. **Đọc nguồn (không khóa)** để biết `planId`, `subscriptionId`: K2 qua `findWithPurchaseContext`; K4 qua `LicenseLotApi.findLot`. Không thấy ⟹ 404 `ROLE_RIGHT.SOURCE_NOT_FOUND`.
2. **`employees` của người nhận `FOR UPDATE`** (`OrganizationApi.lockEmployeeForUpdate`). Không tồn tại ⟹ 404 `ROLE_RIGHT.BENEFICIARY_NOT_FOUND`. Khóa này tuần tự hóa hai lượt ghi cho cùng người (kiểm `ALREADY_HELD`) và giữ thứ tự `employees → app_users` như đổi vai.
3. **Vai:** `lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])` không trả người nhận ⟹ 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER` (kể cả Super Admin — `D16-AJ` E3).
4. **Ngày:** `expectedEndDate` có mặt và < hôm nay ⟹ 422 `VALIDATION_ERROR` `path expectedEndDate`. (Thiếu với CONTRACTOR/FREELANCER/INTERN do DB bắt ở bước 9.) Không giới hạn trên theo hạn hợp đồng.
5. **Bằng chứng (tầng 3c):** sinh `assignmentId = randomUUID()`; gọi `CatalogApi.attachRequiredEvidence(tx, actor, { owner: { kind: 'LICENSE_ASSIGNMENT', id: assignmentId }, purpose: 'ROLE_RIGHT_EVIDENCE', documentIds: evidenceDocumentIds })`. `DocumentAttachRefusedError` ⟹ 422 `ROLE_RIGHT.EVIDENCE_INVALID`. (Owner đa hình, không FK; lỗi ở bước sau rollback cả việc gắn.)
6. **Nguồn — K2:**
   - `lockSeatTarget(tx, { subscriptionId, planId, servingOn: hôm nay })`. Đích `null`, khác `subscriptionLineId` đã gửi, hoặc không `ACTIVE` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason = 'LINE_NOT_SERVING'`.
   - Người gọi ≠ IT phụ trách trên đích đã khóa ⟹ 403 `AUTHORIZATION.FORBIDDEN`.
   - `seatCounting` của đích ≠ `FIXED` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason = 'MEMBER_COUNTED'`.
   - Thuê bao có quyết định hủy (hàm mới `SharedPoolService.isEnding(tx, subscriptionId)` bọc `endingAmong`) ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason = 'SUBSCRIPTION_ENDING'`.
   - Có kỳ kế (§2) ⟹ 409 `ROLE_RIGHT.NEXT_PERIOD_RECORDED` `details.nextPeriodStart`.
7. **Nguồn — K4:**
   - `lockLot(tx, licenseLotId)` (lô `6a` → plan `7`); `null` ⟹ 404 `ROLE_RIGHT.SOURCE_NOT_FOUND`.
   - Người gọi ≠ `responsibleItAdminEmployeeId` của lô đã khóa ⟹ 403 `AUTHORIZATION.FORBIDDEN`.
   - `planProvisioningType ≠ 'K4'`, `keyBinding ≠ 'ACCOUNT'` hoặc ứng dụng không ở trạng thái dùng được của catalog ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason = 'NOT_ACCOUNT_KEY'`.
   - `purpose = 'REQUEST'` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'LOT_RESERVED_FOR_REQUEST'` (`D16-Z`).
   - `accountLotCandidates(planId, undefined, tx)` không có lô này, hoặc `grantable ≤ 0` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`.
   - Key: hàm mới `LicenseKeyRepo.lockFreeOfLot(tx, lotId)` = `SELECT … WHERE license_lot_id = $1 AND status = 'IN_STORE' AND withdrawn_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE` (cùng cột trả như `lock`); `null` ⟹ 409 `NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`. (Mọi đường lấy key của lô đều đã giữ lock lô nên không cần `SKIP LOCKED`.)
8. **`ALREADY_HELD`:** người nhận có Assignment `PERSONAL` theo `HOLDING(hôm nay)` **hoặc** chưa bắt đầu (`valid_from > hôm nay`, chưa kết thúc / thất bại / hủy) cùng `planId`, mọi nguồn ⟹ 409 `ROLE_RIGHT.ALREADY_HELD` (`D16-AJ` E2). Hàm mới `AssignmentRepo.personalOfPlan(tx, employeeId, planId, today)`.
9. **Insert** (`AssignmentRepo.insert` mở rộng, id = `assignmentId` bước 5): `kind PERSONAL`, `source ROLE_RIGHT`, `role_right = true`, `role_right_origin_id = assignmentId`, `role_right_lot_id` = lô (K4) / `null` (K2), `planId`, `subscriptionId` (K2) / `null` (K4), `accountIdentifier` + `normalizeAccountIdentifier`, `costCenterId null`, `owningDepartmentId null`, `effectiveFrom = grantedOn = hôm nay`, `effectiveFromBasis ACTUAL`, `validUntil null`, `expectedEndDate` = body. Lỗi DB qua `toAssignmentFailure`: `SEAT_CAPACITY` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_SEAT'`; `EXPECTED_END_REQUIRED` ⟹ 422 `ROLE_RIGHT.EXPECTED_END_REQUIRED` (`details.path = 'expectedEndDate'`); `IDENTIFIER_IN_USE` ⟹ 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`; `OVERLAP` ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`.
10. **K4 gắn key:** `LicenseKeyAssignmentService.assign(tx, actor, { organizationId, licenseKeyId, assignmentId, subscriptionId: null, licenseLotId })`. Không đổi `cost_borne` của key.
11. **Audit** `ROLE_RIGHT.GRANTED` (actor IT; `after`: `assignmentId`, `source.kind`, nguồn id, `planId`, `beneficiaryEmployeeId`). Không thông báo.

**Trả 201** `ApiSuccessResponse` message `ROLE_RIGHT.GRANTED`, data = phần tử danh sách §3.2.

### 3.2. Danh sách — `GET /api/v1/role-rights` (`roleRightList`, `RequireRoles('IT_ADMIN', 'SUPER_ADMIN')`)

- Chỉ quyền theo vai **chưa kết thúc**: `role_right = true`, `failed_at`, `cancelled_at` rỗng, `valid_until` rỗng hoặc > hôm nay (gồm hàng gia hạn chưa bắt đầu).
- `SUPER_ADMIN`: cả công ty. `IT_ADMIN`: K2 có `subscription_id ∈ getResponsibleSubscriptionIds(me)`, K4 có `role_right_lot_id ∈ getResponsibleLotIds(me)` — lọc **trước** phân trang, trong `AssignmentRepo` (chỉ bảng `licensing`).
- Phân trang chuẩn (`page`, `pageSize`), sắp `grantedOn DESC, id ASC`; message `ROLE_RIGHT.LISTED`.
- Phần tử: `assignmentId`, `evidenceOwnerAssignmentId` (= `role_right_origin_id`), `holder: { employeeId, employeeCode, fullName }`, `application: { id, name }`, `plan: { id, name }`, `source: { kind: 'SUBSCRIPTION_LINE', subscriptionId } | { kind: 'LICENSE_LOT', licenseLotId }`, `accountIdentifier`, `grantedOn`, `validFrom`, `validUntil` (nullable).

### 3.3. Đọc tệp bằng chứng (route chung, `D16-AI` Q3)

- Dùng `GET /api/v1/evidence-files?ownerKind=LICENSE_ASSIGNMENT&ownerId={evidenceOwnerAssignmentId}` và `POST /api/v1/evidence-files/{fileId}/links?ownerKind=LICENSE_ASSIGNMENT&ownerId=…`. Không thêm route.
- Listener mới `licensing/role-right/role-right-evidence-read.listener.ts` (`kind = 'LICENSE_ASSIGNMENT'`, theo `license-key-evidence-read.listener.ts`): owner phải là **hàng gốc** (`source = 'ROLE_RIGHT'`); đọc được khi `SUPER_ADMIN`, hoặc `IT_ADMIN` phụ trách nguồn **hiện tại**: K2 = `getSubscriptionResponsibleItAdmin` của thuê bao của hàng **mới nhất chưa kết thúc** cùng `role_right_origin_id` (thuê bao của hàng gốc nếu không còn hàng nào); K4 = `responsibleItAdminEmployeeId` của lô `role_right_lot_id`. Khác ⟹ `false` (route trả 404 `EVIDENCE_FILE.NOT_FOUND`).

### 3.4. Gia hạn

- `AssignmentCarryRepo.carry` chép thêm `role_right`, `role_right_origin_id`, `role_right_lot_id` và, **chỉ với hàng `role_right = true`**, `granted_on` (giữ ngày cấp gốc). Không đọc vai, không khóa tài khoản.
- Ghế có tác vụ thu hồi sống (kể cả `ROLE_ENDED`) ⟹ gia hạn 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` như hiện có; IT xử lý tác vụ rồi gia hạn.

### 3.5. Thôi vai — job quét (`D16-AD`)

- `licensing/role-right/role-right-end.job.ts` (`RoleRightEndSweeper`) và `role-right-end.service.ts` (`RoleRightEndService.sweep(now)`): dùng lại **timer** (5 phút; lượt kế 60 phút sau lượt trước), **phân trang keyset** và **mỗi hàng một giao dịch** của mẫu expiry; đăng ký provider ở `licensing.module.ts` cạnh `ExpiryRevocationSweeper` (chạy ở API).
- **Ứng viên** (đọc, không khóa) `AssignmentRepo.openRoleRights(afterId, take)`: `role_right = true`, `kind PERSONAL`, `failed_at`/`cancelled_at` rỗng, `valid_until IS NULL` (gồm hàng gia hạn chưa bắt đầu), **không** có tác vụ `REVOKE` sống mang lý do `ROLE_ENDED` còn đứng, **và không** có tác vụ `REVOKE` `CLOSED_FAILED` nguồn `ROLE_ENDED` cùng `referenceId = assignmentId` (IT đã đóng lỗi ⟹ không quét lại). Sắp `id`.
- **Mỗi hàng:** `OrganizationReadApi.lockEmployeeForShare(tx, employeeId)` → `lockSpendingApproverAmong(tx, [employeeId])`: còn giữ vai ⟹ bỏ qua. Không ⟹ `RevocationService.open(tx, system, { assignmentId, source: 'ROLE_ENDED', decision: { decidedByEmployeeId: null, decidedRole: 'SYSTEM', referenceKind: 'ROLE_RIGHT', referenceId: assignmentId }, noReopenAfterFailure: true })` với `now` của lượt.
  - `system`: actor hệ thống như `ExpiryRevocationService`.
  - Hàng đã có tác vụ sống nguồn khác (ví dụ `DEPARTURE`) ⟹ cổng **thêm lý do** `ROLE_ENDED` vào tác vụ đó.
  - `noReopenAfterFailure`: chỉ khi không có tác vụ sống, cổng trả lại tác vụ `CLOSED_FAILED` cùng nguồn + `referenceId` thay vì mở mới.
  - `referenceKind` là chuỗi tự do (không phải enum).
  - `AssignmentNotOpenError` ⟹ bỏ qua hàng; lỗi khác ⟹ ghi log, sang hàng sau.
- `ROLE_ENDED` thêm vào `REVOCATION_SOURCES` và `hasStandardDeadline` (`licensing/provisioning/revocation-open.policy.ts`): hạn `REVOCATION_DUE_WORKING_DAYS`.
- Hàng kỳ cũ đã có `valid_until` (do carry) không xử lý: tự hết theo kỳ. Được cấp lại vai sau khi đã mở tác vụ ⟹ không tự rút (`D16-AJ` E4).

### 3.6. Chi phí

- `AssignmentSeatMonthRepo` chọn thêm `role_right`; `SeatToCharge.roleRight`; `seat-month-seat-facts.service.ts` chép cờ.
- `seat-month-plan.policy.ts`: ghế `roleRight` ⟹ **một** đoạn duy nhất cho toàn bộ ngày giữ trong tháng `[max(heldFrom, đầu tháng), min(heldUntil, đầu tháng sau))`, **không** dựa placement, `departmentId = null`, `costCenterId = null`, không áp cam kết. Ngày `heldUntil` (ngày hoàn tất thu hồi) không tính.
- `assignment.dto.ts`, `department-tools.controller.ts` và các kiểu nguồn viết tay (§2) mở thêm `ROLE_RIGHT`.

## 4. Bảng mã lỗi

| HTTP | Mã                                 | `details.reason` / khác                                                           | Khi                                                             |
| ---- | ---------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 422  | `VALIDATION_ERROR`                 | `path`                                                                            | Body sai hình; `expectedEndDate` < hôm nay                      |
| 404  | `ROLE_RIGHT.SOURCE_NOT_FOUND`      | —                                                                                 | Dòng / lô không tồn tại                                         |
| 404  | `ROLE_RIGHT.BENEFICIARY_NOT_FOUND` | —                                                                                 | Nhân viên không tồn tại                                         |
| 403  | `AUTHORIZATION.FORBIDDEN`          | —                                                                                 | Người gọi không phải IT phụ trách nguồn (kiểm trên bản đã khóa) |
| 422  | `ROLE_RIGHT.NOT_SPENDING_APPROVER` | —                                                                                 | Người nhận không giữ `SPENDING_APPROVER` (gồm Super Admin)      |
| 422  | `ROLE_RIGHT.EVIDENCE_INVALID`      | —                                                                                 | Tệp bằng chứng không gắn được                                   |
| 409  | `ROLE_RIGHT.SOURCE_NOT_POOL`       | `LINE_NOT_SERVING` / `MEMBER_COUNTED` / `SUBSCRIPTION_ENDING` / `NOT_ACCOUNT_KEY` | Nguồn không dùng được                                           |
| 409  | `ROLE_RIGHT.NEXT_PERIOD_RECORDED`  | `nextPeriodStart`                                                                 | K2 đã ghi kỳ kế                                                 |
| 409  | `ROLE_RIGHT.NO_FREE_SEAT`          | `NO_FREE_SEAT` / `NO_FREE_KEY` / `LOT_RESERVED_FOR_REQUEST`                       | Hết chỗ / lô giữ cho Request                                    |
| 409  | `ROLE_RIGHT.ALREADY_HELD`          | —                                                                                 | Đã có quyền cùng gói                                            |
| 409  | `ROLE_RIGHT.IDENTIFIER_IN_USE`     | —                                                                                 | Định danh tài khoản đang dùng                                   |
| 422  | `ROLE_RIGHT.EXPECTED_END_REQUIRED` | `path`                                                                            | Người làm hữu hạn thiếu `expectedEndDate`                       |

Thứ tự ưu tiên = thứ tự bước §3.1.

## 5. Migration

Hai tệp, tên chính thức do điều phối chốt sau khi Đợt 3 merge (mặc định `20261231010400_licensing_role_right_values`, `20261231010500_licensing_role_right_flag`). Mỗi tệp một commit; M2 sau M1.

- **M1** — chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS`: `AssignmentSource.ROLE_RIGHT`, `RevocationSource.ROLE_ENDED` (`prisma/models/licensing.prisma`), `EvidenceOwnerKind.LICENSE_ASSIGNMENT`, `DocumentPurpose.ROLE_RIGHT_EVIDENCE` (`prisma/models/catalog.prisma`). Không câu lệnh nào trong M1 dùng giá trị mới (giới hạn PostgreSQL).
- **M2** — `SET LOCAL lock_timeout = '5s'`, chỉ tiến:
  1. Cột `license_assignments.role_right BOOLEAN NOT NULL DEFAULT false`, `role_right_origin_id UUID NULL REFERENCES license_assignments(id) ON DELETE RESTRICT`, `role_right_lot_id UUID NULL REFERENCES license_lots(id) ON DELETE RESTRICT`.
  2. Thay `license_assignments_handover_names_predecessor` (định nghĩa mới nhất ở `20261113000600`) thêm nhánh `("source" = 'ROLE_RIGHT' AND "predecessor_id" IS NULL)`, giữ các nhánh cũ.
  3. CHECK `license_assignments_role_right_shape`: `role_right = false` ⟹ `role_right_origin_id IS NULL AND role_right_lot_id IS NULL`; `role_right = true` ⟹ `kind = 'PERSONAL' AND source IN ('ROLE_RIGHT','RENEWAL_CARRY') AND role_right_origin_id IS NOT NULL AND ((subscription_id IS NOT NULL AND role_right_lot_id IS NULL) OR (subscription_id IS NULL AND role_right_lot_id IS NOT NULL))`; `source = 'ROLE_RIGHT'` ⟹ `role_right AND role_right_origin_id = id`.
  4. Tạo lại `license_assignment_reject_change()` từ bản `20261231005200_personnel_drop_transfer_grace`, thêm `role_right`, `role_right_origin_id`, `role_right_lot_id` vào các cột không đổi.
  5. Thay `document_attachments_evidence_purpose` và `document_attachments_purpose_fits_owner` (định nghĩa mới nhất ở `20261222000100_it_evidence_owner`), thêm `ROLE_RIGHT_EVIDENCE` và cặp (`LICENSE_ASSIGNMENT`, `ROLE_RIGHT_EVIDENCE`); giữ các nhánh cũ.
  - Test migration: insert hợp lệ một hàng gốc K2, một hàng gốc K4, một hàng gia hạn; từng CHECK âm; đổi từng cột bất biến bị chặn; gắn tệp đúng cặp được, sai cặp bị chặn.

## 6. Ví dụ nghiệp vụ (`VD-n`; tất cả integration, chạy CI)

Mặc định: ngày test cố định; A giữ `SPENDING_APPROVER`; dòng M365 thuê bao `FIXED`, `ACTIVE`, phục vụ hôm nay, IT X phụ trách; tệp bằng chứng `ROLE_RIGHT_EVIDENCE` do X tải và hoàn tất. VD chỉ ghi phần khác mặc định.

| VD    | Cho                                                                                                                               | Khi                                                                                                                    | Thì                                                                                                                                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| VD-1  | Dòng còn 1 ghế                                                                                                                    | X `POST` K2 cho A                                                                                                      | 201; Assignment `ROLE_RIGHT`, `role_right = true`, `role_right_origin_id = id`, `costCenterId null`; dòng còn 0 ghế; tệp gắn owner = id; audit `ROLE_RIGHT.GRANTED`                                          |
| VD-2  | Dòng hết ghế                                                                                                                      | `POST` K2                                                                                                              | 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason NO_FREE_SEAT`; tệp vẫn chưa gắn                                                                                                                                        |
| VD-3  | (a) thuê bao `MEMBERS`; (b) thuê bao `FIXED` còn ghế nhưng đã có quyết định hủy                                                   | `POST` K2                                                                                                              | (a) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `MEMBER_COUNTED`; (b) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `SUBSCRIPTION_ENDING`                                                                                            |
| VD-4  | Thuê bao đã ghi kỳ kế bắt đầu sau hôm nay                                                                                         | `POST` K2                                                                                                              | 409 `ROLE_RIGHT.NEXT_PERIOD_RECORDED`, `details.nextPeriodStart`                                                                                                                                             |
| VD-5  | Lô K4 `ACCOUNT` thường, 2 key `IN_STORE`, key id nhỏ hơn đã rút                                                                   | X (phụ trách lô) `POST` K4                                                                                             | 201; gắn key **chưa rút**; `role_right_lot_id` = lô                                                                                                                                                          |
| VD-6  | Lô `purpose = REQUEST` của Request khác, `grantable > 0`                                                                          | `POST` K4                                                                                                              | 409 `ROLE_RIGHT.NO_FREE_SEAT` `LOT_RESERVED_FOR_REQUEST`; key vẫn `IN_STORE`                                                                                                                                 |
| VD-7  | (a) lô thường 1 key, 1 tác vụ cấp K4 chưa gắn key của lô (`grantable = 0`); (b) lô của plan `DEVICE_KEY`                          | `POST` K4                                                                                                              | (a) 409 `ROLE_RIGHT.NO_FREE_SEAT` `NO_FREE_KEY`; (b) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `NOT_ACCOUNT_KEY`                                                                                                      |
| VD-8  | (a) E không giữ vai; (b) S là Super Admin                                                                                         | `POST` cho E / S                                                                                                       | 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER` cả hai                                                                                                                                                                |
| VD-9  | IT Y không phụ trách nguồn                                                                                                        | Y `POST`                                                                                                               | 403 `AUTHORIZATION.FORBIDDEN`; không Assignment                                                                                                                                                              |
| VD-10 | Tệp bằng chứng do Y tải                                                                                                           | X `POST`                                                                                                               | 422 `ROLE_RIGHT.EVIDENCE_INVALID`; không Assignment; tệp không đổi                                                                                                                                           |
| VD-11 | A đã giữ gói M365 (Request) trên thuê bao S1; S2 cùng gói còn ghế                                                                 | `POST` K2 trên S2                                                                                                      | 409 `ROLE_RIGHT.ALREADY_HELD`                                                                                                                                                                                |
| VD-12 | A là CONTRACTOR                                                                                                                   | (a) không gửi `expectedEndDate`; (b) gửi ngày hôm qua                                                                  | (a) 422 `ROLE_RIGHT.EXPECTED_END_REQUIRED`; (b) 422 `VALIDATION_ERROR` `path expectedEndDate`                                                                                                                |
| VD-13 | S1, S2 cùng gói, mỗi thuê bao còn ghế; hai tệp hợp lệ riêng                                                                       | Hai `POST` K2 cho A (S1, S2) song song (§8)                                                                            | Một 201, một 409 `ROLE_RIGHT.ALREADY_HELD`; đúng 1 Assignment                                                                                                                                                |
| VD-14 | Dòng còn đúng 1 ghế; Request đã duyệt của E cùng dòng                                                                             | `POST` quyền theo vai cho A và `POST /provisioning-tasks` mở cấp cho E (không `purchase`), song song, ép cả hai thứ tự | Đúng một 201; quyền theo vai thua ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`; Request thua ⟹ 409 `LICENSE_ASSIGNMENT.SEAT_CAPACITY`; dòng 0 ghế                                                                         |
| VD-15 | —                                                                                                                                 | `POST` cho A song song `PATCH` hồ sơ A đổi email công việc (§8)                                                        | Không SQLSTATE `40P01`; cả hai 2xx                                                                                                                                                                           |
| VD-16 | —                                                                                                                                 | `POST` cho A song song gỡ `SPENDING_APPROVER` của A (`PUT /app-users/{id}/role`), ép cả hai thứ tự                     | Gỡ trước ⟹ 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`, không Assignment; ghi trước ⟹ 201, sau đó `sweep` ⟹ đúng 1 tác vụ `ROLE_ENDED`                                                                            |
| VD-17 | VD-1 và VD-5 đã ghi; IT Z không phụ trách                                                                                         | `GET /role-rights` bởi X, Z, Super Admin                                                                               | X thấy cả hai; Z không thấy; Super Admin thấy cả hai                                                                                                                                                         |
| VD-18 | VD-5 đã ghi rồi thu hồi xong (key về kho); IT phụ trách lô đổi sang W                                                             | `GET /evidence-files` + `POST …/links` owner = hàng gốc bởi W, X, Super Admin                                          | W: 200; X: 404 `EVIDENCE_FILE.NOT_FOUND`; Super Admin: 200                                                                                                                                                   |
| VD-19 | A giữ quyền VD-1; A bị gỡ vai                                                                                                     | `sweep` hai lần                                                                                                        | Lần 1: một tác vụ `REVOKE` nguồn `ROLE_ENDED`, `referenceKind ROLE_RIGHT`, hạn `REVOCATION_DUE_WORKING_DAYS`; lần 2 không thêm tác vụ / lý do                                                                |
| VD-20 | A thôi vai rồi được cấp lại trước lượt quét; A có thêm ghế baseline Slack                                                         | `sweep`                                                                                                                | Không tác vụ nào (cả quyền theo vai lẫn ghế Slack)                                                                                                                                                           |
| VD-21 | Quyền VD-1 đã gia hạn (hàng cũ có `valid_until`, hàng mới chưa bắt đầu); A thôi vai                                               | Đọc; `sweep`                                                                                                           | Hàng mới `role_right = true`, cùng `role_right_origin_id`, `granted_on` = ngày cấp gốc; tác vụ chỉ trên hàng mới; `GET /role-rights` trả `evidenceOwnerAssignmentId` = hàng gốc và list tệp ra đúng tệp VD-1 |
| VD-22 | Như VD-21 nhưng hàng mới đã có tác vụ `DEPARTURE` (hồ sơ nghỉ việc đã hiệu lực)                                                   | `sweep`, rồi hủy nghỉ việc                                                                                             | Sau `sweep`: cùng tác vụ thêm lý do `ROLE_ENDED`; sau hủy: lý do `DEPARTURE` rút, tác vụ còn sống                                                                                                            |
| VD-23 | `sweep` đã mở `ROLE_ENDED` trên ghế A thuộc tập carry; kỳ mới đủ chỗ (theo dòng và tổng)                                          | Ghi gia hạn                                                                                                            | 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`; không hàng mới                                                                                                                                             |
| VD-24 | A (có Cost Center phòng) giữ quyền VD-1 từ 01/12/2026, thôi vai 20/12/2026, thu hồi hoàn tất 26/12/2026; giá tháng 3.100.000 đồng | Chốt seat-tháng 12/2026                                                                                                | Một dòng `costCenterId = null`, 25 ngày (01–25), số tiền = 3.100.000 × 25 / 31 = 2.500.000 đồng; không dòng nào có Cost Center phòng A; không áp cam kết                                                     |

## 7. Đột biến (`MUT-n`, CI; nhánh `mut/d3b-mut-<n>`, xóa sau khi ghi link)

| MUT   | Đột biến                                        | VD phải đỏ (assertion đích) |
| ----- | ----------------------------------------------- | --------------------------- |
| MUT-1 | Bỏ kiểm vai (§3.1 bước 3)                       | VD-8                        |
| MUT-2 | Bỏ chặn lô `REQUEST`                            | VD-6                        |
| MUT-3 | `ALREADY_HELD` theo thuê bao thay vì gói        | VD-11                       |
| MUT-4 | Bỏ khóa `employees` (§3.1 bước 2)               | VD-13                       |
| MUT-5 | `lockFreeOfLot` bỏ `withdrawn_at IS NULL`       | VD-5                        |
| MUT-6 | Job bỏ kiểm vai                                 | VD-20                       |
| MUT-7 | Carry không chép `role_right`                   | VD-21                       |
| MUT-8 | Seat-tháng quyền theo vai lấy Cost Center phòng | VD-24                       |
| MUT-9 | Listener bằng chứng cho mọi IT                  | VD-18                       |

## 8. Thứ tự khóa và lịch test 2 connection

**Tầng dùng trong gói** (`docs/rules/database-business.md`): `1` `employees`; `app_users` (ngay sau `employees`, trước `2`; gói thêm dòng này vào bảng tầng); `3b` tác vụ thu hồi; `3c` tệp bằng chứng; `6` thuê bao / `6a` lô; `6c` dòng thuê bao; `7` plan; `7b` license key; `8` Assignment.

- **Ghi:** `employees` (1, `FOR UPDATE`) → `app_users` (`FOR SHARE`) → tệp (3c) → K2: đích thuê bao (6 → 6c → 7) · K4: lô (6a) → plan (7) → key (7b) → Assignment (8, insert).
- **Job (mỗi hàng):** `employees` (1, `FOR SHARE`) → `app_users` (`FOR SHARE`) → cổng mở thu hồi: tác vụ (3b) → K2: đích thuê bao → Assignment (8) · K4: Assignment (8) (cổng không khóa lô). Rủi ro có sẵn của cổng: `D16-AG`.
- **Lịch 2 connection** (`test/support/concurrency-harness.ts`; quan sát chờ khóa bằng `waitForLockWaiters` như `license-key-import-plan-race.integration-spec.ts`):
  - **VD-13:** A gửi `POST` S1, dừng A **sau** khi lấy khóa `employees` (seam test: advisory `holdLock` trước bước 8); B gửi `POST` S2 — quan sát B chờ khóa `employees`; nhả A; A 201, B 409.
  - **VD-14:** hai lượt, mỗi lượt cho một bên giữ khóa đích thuê bao trước (quan sát bên kia chờ), nhả, kiểm kết quả và số Assignment.
  - **VD-15:** `PATCH` hồ sơ giữ `employees FOR UPDATE` trước; quan sát `POST` chờ; nhả; cả hai 2xx, không SQLSTATE `40P01`.
  - **VD-16:** hai lượt (gỡ vai giữ `app_users FOR UPDATE` trước / `POST` giữ `employees` trước); kiểm trạng thái sau commit và sau `sweep`.

## 9. Kiểm, dừng

- Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD; không sửa kỳ vọng VD.
- Validation body (thiếu nguồn, hai nguồn, `evidenceDocumentIds` ngoài 1–3 / trùng) kiểm ở `test/http/licensing/role-right.http-spec.ts` (không cần VD).
- Migration: `create-migration` + `prisma-migration-reviewer`.
- Luật GAP: `PROMPT-CODER-LUAT-CUNG.md`.

## 10. Lịch sử

- 0.1 (16/12/2026): bản nháp từ SPEC Đợt 3 R8.
- 0.2 (16/12/2026): sau EGM 7 vòng (`egm/01…07`): mở CHECK nguồn; thêm `role_right_origin_id`; bằng chứng gắn sớm với id sinh trước; K4 kiểm `keyBinding`, IT phụ trách trên bản đã khóa; K2 chặn thuê bao đang hủy; chặn `expectedEndDate` quá khứ; carry giữ `granted_on`; seat-tháng một đoạn không dựa placement; bảng mã lỗi; bảng tầng khóa và lịch 2 connection; E1–E6 (`D16-AJ`): bỏ thông báo, gộp mã Super Admin, danh sách gọn, 24 VD / 9 MUT.
