# SPEC Đợt 3b — Quyền theo vai cho Người duyệt chi — bản 1.0 — 20/12/2026

> **Trạng thái:** bản 1.0 = 0.9 + §17 (thôi vai lần nữa, `D20-2`; §17 thắng §3.5, §11.5 ở điểm nó nêu). Bản 0.9 = 0.8 + §16 (sau review P1, `D19-1`…`D19-3`; §16 thắng mọi mục trên). Bản 0.8 = 0.7 + §15 (`egm/13`). Bản 0.7 = 0.6 + §14 (`egm/12`; §14 thắng §13). Bản 0.6 = 0.5 + §13 (`egm/11`; §13 thắng §12). Bản 0.5 = 0.4 + §12 (sửa theo readiness 0.4, `egm/10`; §12 thắng mọi mục trên). Bản 0.4 = 0.3 + §11 (sửa theo readiness 0.3, `egm/09`; §11 thắng mọi mục trên). Bản 0.3 sửa theo readiness trên 0.2 (`egm/08`) và quyết định chi phí `D16-AL`. Các quyết định nghiệp vụ đã chốt (§0.2). Readiness 0.8 đạt (`egm/14`): **giao code được** khi Đợt 3 đã merge hết.
>
> - **Nền code:** `origin/dev` `30852d362`. Số dòng trong tài liệu chỉ để tra nhanh; coder tìm lại theo **tên hàm** trên SHA bắt đầu làm.
> - **Điều kiện bắt đầu code:** Đợt 3 (`../d3-luat-request-2026-12-16/`, làn A-cat, A-req, B) đã merge hết vào `dev`. Điều phối ghi SHA bắt đầu và tên migration chính thức vào mục "Bắt đầu" của PLAN trước khi giao.
> - **Luật cứng của coder:** khối `../../templates/PROMPT-CODER-LUAT-CUNG.md`. Gói này thuộc **vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng API): SPEC đọc được hai nghĩa ⟹ ghi `GAP-n`, dừng task đó, hỏi điều phối.

## 0. Thuật ngữ, quyết định, quy ước

### 0.1. Thuật ngữ

| Từ                      | Nghĩa                                                                                                                                                                                                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Người duyệt chi         | Người giữ vai `SPENDING_APPROVER`. Mỗi tài khoản chỉ có một vai hiệu lực, nên Super Admin không bao giờ đồng thời là Người duyệt chi. Người duyệt chi **không thuộc phòng nào** về chi phí (Owner 16/12); dữ liệu có thể vẫn có placement (seed `NV-CEO` ở FIN — backlog 107).      |
| Quyền theo vai          | Assignment `PERSONAL` do IT ghi thẳng cho Người duyệt chi, không qua Request; có cờ `role_right = true`.                                                                                                                                                                            |
| Hàng gốc                | Assignment có `source = 'ROLE_RIGHT'` — hàng IT ghi. Mỗi hàng gốc có `role_right_origin_id` = chính id của nó.                                                                                                                                                                      |
| Hàng gia hạn            | Assignment `source = 'RENEWAL_CARRY'` mà gia hạn thuê bao chép từ hàng trước (`AssignmentCarryRepo.carry`). Hàng gia hạn của quyền theo vai giữ `role_right = true` và cùng `role_right_origin_id` với hàng gốc. Cần cả `source` lẫn cờ vì carry đổi `source`, còn cờ phải đi theo. |
| Chuỗi                   | Mọi hàng cùng `role_right_origin_id` (hàng gốc + các hàng gia hạn).                                                                                                                                                                                                                 |
| Hàng hiện tại của chuỗi | Trong chuỗi, bỏ hàng có `failed_at` hoặc `cancelled_at`; lấy hàng có `valid_from ≤ hôm nay` lớn nhất (trùng ⟹ `id` lớn nhất). Không có hàng nào `valid_from ≤ hôm nay` ⟹ hàng có `valid_from` nhỏ nhất (trùng ⟹ `id` nhỏ nhất).                                                     |
| Nguồn K2                | Một dòng thuê bao (`subscription_lines`) của thuê bao **mua cố định** (`seat_counting = 'FIXED'`): cấp = chiếm một ghế _Trống_ của dòng.                                                                                                                                            |
| Nguồn K4                | Một lô license key (`license_lots`) có plan K4 gắn theo tài khoản (`keyBinding = 'ACCOUNT'`) và `purpose ≠ 'REQUEST'`: cấp = gắn một license key còn trong kho của lô.                                                                                                              |
| "Khóa"                  | Luôn là **lock** DB. License key gọi là "key".                                                                                                                                                                                                                                      |
| IT phụ trách nguồn      | K2: `responsibleItAdminEmployeeId` của đích thuê bao đã khóa (`lockSeatTarget`). K4: `responsibleItAdminEmployeeId` của lô đã khóa (`lockLot`).                                                                                                                                     |
| Thôi vai                | Kết quả: người giữ quyền theo vai **không còn** giữ `SPENDING_APPROVER` (do gỡ vai, đổi vai sang người khác…). Job quét phát hiện và mở thu hồi.                                                                                                                                    |
| Tác vụ sống             | Tác vụ `REVOKE` có trạng thái khác `COMPLETED`, `CLOSED_FAILED`, `CANCELLED`.                                                                                                                                                                                                       |
| Lý do còn đứng          | Dòng `provisioning_task_reasons` chưa bị rút (`withdrawn_at IS NULL`). Hủy nghỉ việc rút lý do `DEPARTURE`.                                                                                                                                                                         |
| Khoản _Quyền theo vai_  | Khoản mới của **dòng kho dùng chung** (`D16-AL`): seat-ngày giữ của ghế K2 quyền theo vai × giá tháng ÷ số ngày tháng. Cộng vào `unallocatedMinor` của dòng kho ⟹ trừ vào dự phòng kho và vào "quỹ đã tiêu" khi xét điều chỉnh. Không tính cho phòng nào, không ghi seat-tháng.     |
| Seat-tháng              | Khoản chi phí theo tháng của một ghế K2, chia theo ngày giữ và phòng (`budgets/seat-month/`). Ghế quyền theo vai **không** có seat-tháng. K4 không có seat-tháng (chi phí lô tính theo hóa đơn lô).                                                                                 |
| Kỳ kế                   | Kỳ thuê bao tiếp theo đã được ghi trước (`renewedById`) mà chưa tới ngày bắt đầu.                                                                                                                                                                                                   |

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
| `D16-AL` | Chi phí ghế K2 quyền theo vai = khoản _Quyền theo vai_ của dòng kho dùng chung (M1′); không ghi seat-tháng, không tính cho phòng, không vào dự báo chạy của phòng.                                                                                                                                                                          |

### 0.3. Quy ước

- Mã lỗi viết đầy đủ (`ROLE_RIGHT.NO_FREE_SEAT`); lý do ở `details.reason`.
- `⟹` = "thì"; `→` = thứ tự khóa / bước.
- "Hôm nay" = ngày của tổ chức, lấy như các luồng cấp hiện có (`BudgetFacts`/`BusinessDate`).
- Tiền làm tròn bằng `roundHalfAway` (`core/seat-month-cost.ts`), như seat-tháng và dòng kho.

## 1. Phạm vi

| #   | Việc                                                                  | Mục  | Task PLAN |
| --- | --------------------------------------------------------------------- | ---- | --------- |
| 1   | `POST /api/v1/role-rights` (`roleRightGrant`) — IT ghi quyền theo vai | §3.1 | T2        |
| 2   | `GET /api/v1/role-rights` (`roleRightList`)                           | §3.2 | T2        |
| 3   | Đọc tệp bằng chứng qua route chung `/api/v1/evidence-files`           | §3.3 | T3        |
| 4   | Gia hạn chép cờ và gốc                                                | §3.4 | T4        |
| 5   | Job quét thôi vai                                                     | §3.5 | T4        |
| 6   | Chi phí vào khoản _Quyền theo vai_ của dòng kho                       | §3.6 | T5        |
| —   | Migration, enum, kiểu công khai                                       | §5   | T1        |

**Không làm:** xử lý trong giao dịch đổi vai (khóa ngược thứ tự — dùng job, `D16-AD`); gỡ hàng gia hạn khi thôi vai; sửa cổng mở thu hồi (`D16-AG`); lô mua cho Request (`D16-Z`); thuê bao tính theo thành viên (`D16-U`); thông báo (`D16-AJ` E1); tự rút `ROLE_ENDED` khi được cấp lại vai (E4); sửa seed `NV-CEO` (backlog 107); dự báo chạy của dòng kho (dòng kho chỉ tính tháng đã hết, như seat trống).

## 2. Hiện trạng đã kiểm (`30852d362`)

- **CHECK nguồn:** `license_assignments_handover_names_predecessor` (bản mới nhất `20261113000600_licensing_machine_account_flag/migration.sql`) chỉ cho `HANDOVER`, `REQUEST`, `BASELINE`, `RENEWAL_CARRY`, `MACHINE_ACCOUNT_CONVERSION` ⟹ phải mở cho `ROLE_RIGHT` (§5).
- **Chồng lấn:** `license_assignments_personal_no_overlap` so theo `COALESCE(subscription_id, plan_id)` ⟹ hai quyền cùng gói trên **hai thuê bao khác nhau** không bị DB chặn; `ALREADY_HELD` chỉ do khóa `employees` + `personalOfPlan` giữ (VD-13, MUT-4).
- **Guard bất biến** `license_assignment_reject_change()` bản mới nhất ở `20261231005200_personnel_drop_transfer_grace/migration.sql`.
- **Ngày:** CHECK `license_assignments_expected_end_order` (`expected_end_date >= valid_from`); trigger bắt `expected_end_date` với `employment_type ∈ {CONTRACTOR, FREELANCER, INTERN}` (`20261204000200_…`). Mapper lỗi DB `toAssignmentFailure` (`assignment-conflicts.repo.ts`): `SEAT_CAPACITY`, `EXPECTED_END_REQUIRED`, `IDENTIFIER_IN_USE`, `OVERLAP` — **không** có ca `expected_end_order` (nên kiểm trước insert).
- **Lỗi validation phía service:** mẫu `policy-checklist.http-errors.ts`: `{ ...VALIDATION_ERROR_BODY, details: { issues: [{ code: 'custom', path: '<trường>' }] } }`.
- **Sức chứa K2** do trigger DB giữ (đếm Assignment so với ghế mua). Thuê bao đã có quyết định hủy: `SharedPoolCapacityRepo.endingAmong` (dùng ở `SharedPoolService.grantableOf`).
- **Ghi Assignment:** `AssignmentRepo.insert` (nhận `effectiveFrom`, `effectiveFromBasis`); kiểu `AssignmentRecord` (`licensing/public/licensing.types.ts`); `toRecord` / `RECORD_SELECT` ở `assignment-record.mapper.ts`; predicate `HOLDING(day)` ở `assignment.repo.ts`; chuẩn hóa định danh `normalizeAccountIdentifier` (`licensing/public/account-identifier.policy.ts`).
- **Kiểu nguồn viết tay:** `AssignmentSource` (`licensing/public/licensing.types.ts`), `SeatInForceSource` (`licensing/public/licensing-seat-month.types.ts`), `source` trong `budgets/running-uncommitted/running-uncommitted.policy.ts`, `REVOCATION_SOURCES` (`licensing/public/licensing.types.ts`, dùng trong `provisioning.dto.ts` — enum lên OpenAPI; `ProvisioningTaskReasonRepo.toRecord` gán `row.source` Prisma vào `RevocationSource`).
- **Khóa:** `OrganizationApi.lockEmployeeForUpdate(tx, employeeId)`, `OrganizationReadApi.lockEmployeeForShare(tx, employeeId)`; `IdentityAccessApi.lockSpendingApproverAmong(tx, ids)` (khóa `app_users` `FOR SHARE` rồi đọc grant; trả id người giữ vai hoặc `null`); `CatalogApi.lockSeatTarget(tx, { subscriptionId, planId, servingOn })`; `LicenseLotApi.lockLot(tx, lotId)` trả `LicenseLotView` gồm `responsibleItAdminEmployeeId`, `purpose`, `planId`, `planProvisioningType`, `keyBinding`, `applicationStatus`. Đổi vai (`account-status.service.ts` `changeRole`): khóa vai duyệt → `employees FOR SHARE` → `app_users`.
- **Đọc nguồn K2:** `SeatLedgerApi.findWithPurchaseContext(lineId, tx)`. Kỳ kế: như `AssignmentService.carryToNextPeriod` (`periods.getPeriods`, `renewedById`, `nextPeriodStart` — chỉ kỳ kế `ACTIVE`, có `startDate`, bắt đầu sau hôm nay).
- **K4:** `LicenseLotStockApi.accountLotCandidates(planId, undefined, tx)` (`grantable` đã trừ tác vụ cấp chưa có key); `LicenseKeyRepo.lock(tx, id)`; `LicenseKeyAssignmentService.assign(tx, actor, { organizationId, licenseKeyId, assignmentId, subscriptionId: null, licenseLotId })`.
- **Bằng chứng:** `CatalogApi.attachRequiredEvidence(tx, actor, { owner, purpose, documentIds })` gọi `OwnerEvidenceService.attachRequired` (`catalog/contract/contract-evidence.service.ts`): khóa từng tệp (tầng 3c), kiểm người tải / purpose / trạng thái, gắn — trong cùng lời gọi; lỗi đã biết ném **`EvidenceFileInvalidError`** (`core/evidence/evidence.errors.ts`, trường `problem` ∈ `NOT_FOUND`, `ALREADY_ATTACHED`, `NOT_READY_TO_ATTACH`, `PURPOSE_MISMATCH`). Tệp do người khác tải ⟹ `NOT_FOUND`. Kiểu công khai `EVIDENCE_OWNER_KINDS`, `IT_EVIDENCE_PURPOSES` (`catalog/public/catalog.types.ts`); luật purpose / cặp owner ở `catalog/contract/contract.policy.ts`. Route chung `evidence-files.controller.ts`: `GET /evidence-files?ownerKind&ownerId`, `POST /evidence-files/{fileId}/links?ownerKind&ownerId`, `IT_ADMIN`/`SUPER_ADMIN`, hỏi `EvidenceReadAccess` theo `ownerKind`; không được đọc ⟹ 404 `EVIDENCE_FILE.NOT_FOUND`.
- **Gia hạn:** `AssignmentCarryRepo.carry` chép các cột liệt kê, ghi `valid_from` = ngày đầu kỳ mới (`RECORDED`), **không** chép `granted_on`; đóng hàng cũ (`valid_until` = ngày đầu kỳ mới). `seatHeldRange` (`core/seat-month-cost.ts`) lấy `grantedOn ?? validFrom` làm ngày bắt đầu giữ ⟹ chép `granted_on` sẽ tính trùng ngày của kỳ cũ. Ghế có tác vụ mở ⟹ `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` (kiểm **sau** sức chứa).
- **Thu hồi:** `RevocationService.open` → `RevocationOpeningQuery.lock` (cổng duy nhất tạo tác vụ `REVOKE`); có tác vụ sống ⟹ thêm lý do vào tác vụ đó; không có tác vụ sống và `noReopenAfterFailure` ⟹ trả tác vụ `CLOSED_FAILED` có lý do cùng `source` + `referenceId` còn đứng (`revocation-read.repo.ts`). Mẫu job: `licensing/expiry/expiry-revocation.{job,service,repo}.ts` (5 phút, rồi 60 phút sau lượt trước; phân trang keyset; mỗi quyền một giao dịch).
- **Chi phí:**
  - Seat-tháng: `splitSeatMonth` (`seat-month.policy.ts`) chia ngày giữ theo placement, bỏ ngày không có placement; `seat_month_charges.department_id` `NOT NULL`. Ghế được đọc qua `LicensingSeatMonthApi.getSeatsOfMonth` (kiểu `SeatOfMonth`).
  - Dòng kho: `SharedPoolLineFactsService` (`budgets/shared-pool-line/`) đọc cùng `getSeatsOfMonth`; `poolPeriodMonthCost` (`shared-pool-line.policy.ts`) tính seat trống = seat-ngày đã trả − seat-ngày có người giữ; `unallocatedMinorOf` cộng seat trống + chênh lệch hóa đơn + lô thiết bị + key thay; `YearSharedPoolFigures` mang từng khoản. Người dùng: `budget-table-view.service.ts` (`sharedPoolUnallocated`, `sharedPoolLines.{idleCost,…,total}` — hợp đồng trong `budgets/budget/budget.dto.ts`), `budget-adjustment-judge.service.ts` (quỹ đã tiêu = `unallocatedMinor`), `budget-review-pool-watch.service.ts`.
  - Ghế quyền theo vai có người giữ ⟹ không là seat trống; người giữ không có placement ⟹ không có seat-tháng ⟹ **hiện nay tiền mất** — gói này đưa vào khoản _Quyền theo vai_.
  - Dự báo chạy: `running-uncommitted-facts.service.ts` đọc `getSeatsInForceOn` (kiểu `SeatInForce`) rồi gán Cost Center người giữ.
- **Danh sách:** phạm vi IT qua `SubscriptionPeriodApi.getResponsibleSubscriptionIds`, `LicenseLotApi.getResponsibleLotIds`; danh tính qua `OrganizationReadApi.getEmployees`; người phụ trách thuê bao qua `CatalogApi.getSubscriptionResponsibleItAdmin`.

## 3. Luật nghiệp vụ

### 3.1. Ghi quyền theo vai — `POST /api/v1/role-rights` (`roleRightGrant`, `RequireRoles('IT_ADMIN')`)

**Body** (strict): `beneficiaryEmployeeId` (uuid); `source` = `{ kind: 'SUBSCRIPTION_LINE', subscriptionLineId }` **hoặc** `{ kind: 'LICENSE_LOT', licenseLotId }`; `accountIdentifier` (chuỗi 1–320 ký tự); `expectedEndDate?` (ngày `YYYY-MM-DD`); `evidenceDocumentIds` (1–3 uuid, không trùng). Sai hình ⟹ 422 `VALIDATION_ERROR` (pipe Zod).

**Một giao dịch, theo thứ tự (khóa từ trên xuống, §8):**

1. **Đọc nguồn (không khóa)** để biết `planId`, `subscriptionId`: K2 qua `findWithPurchaseContext`; K4 qua `LicenseLotApi.findLot`. Không thấy ⟹ 404 `ROLE_RIGHT.SOURCE_NOT_FOUND`.
2. **`employees` của người nhận `FOR UPDATE`** (`OrganizationApi.lockEmployeeForUpdate`). Không tồn tại ⟹ 404 `ROLE_RIGHT.BENEFICIARY_NOT_FOUND`. Khóa này tuần tự hóa hai lượt ghi cho cùng người (kiểm `ALREADY_HELD`) và giữ thứ tự `employees → app_users` như đổi vai.
3. **Vai:** `lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])` không trả người nhận ⟹ 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER` (kể cả Super Admin — `D16-AJ` E3).
4. **Ngày:** `expectedEndDate` có mặt và < hôm nay ⟹ 422 `{ code: 'VALIDATION_ERROR', details: { issues: [{ code: 'custom', path: 'expectedEndDate' }] } }` (mẫu §2). Thiếu với CONTRACTOR/FREELANCER/INTERN do DB bắt ở bước 9. Không giới hạn trên theo hạn hợp đồng.
5. **Bằng chứng (tầng 3c):** sinh `assignmentId = randomUUID()`; gọi `CatalogApi.attachRequiredEvidence(tx, actor, { owner: { kind: 'LICENSE_ASSIGNMENT', id: assignmentId }, purpose: 'ROLE_RIGHT_EVIDENCE', documentIds: evidenceDocumentIds })`. Bắt **`EvidenceFileInvalidError`** ⟹ ném lỗi miền `RoleRightEvidenceInvalidError` (thoát giao dịch ⟹ rollback) ⟹ 422 `ROLE_RIGHT.EVIDENCE_INVALID`, `details.reason` = `problem` của lỗi gốc. Owner đa hình, không FK; lỗi ở bước sau rollback cả việc gắn.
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
   - Key: hàm mới `LicenseKeyRepo.lockFreeOfLot(tx, lotId)` = `SELECT … WHERE license_lot_id = $1 AND status = 'IN_STORE' AND withdrawn_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE` (cùng cột trả như `lock`); `null` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_KEY'`. (Mọi đường lấy key của lô đều đã giữ lock lô nên không cần `SKIP LOCKED`.)
8. **`ALREADY_HELD`:** người nhận có Assignment `PERSONAL` theo `HOLDING(hôm nay)` **hoặc** chưa bắt đầu (`valid_from > hôm nay`, chưa kết thúc / thất bại / hủy) cùng `planId`, mọi nguồn ⟹ 409 `ROLE_RIGHT.ALREADY_HELD` (`D16-AJ` E2). Hàm mới `AssignmentRepo.personalOfPlan(tx, employeeId, planId, today)`.
9. **Insert** (`AssignmentRepo.insert` mở rộng, id = `assignmentId` bước 5): `kind PERSONAL`, `source ROLE_RIGHT`, `role_right = true`, `role_right_origin_id = assignmentId`, `role_right_lot_id` = lô (K4) / `null` (K2), `planId`, `subscriptionId` (K2) / `null` (K4), `accountIdentifier` + `normalizeAccountIdentifier`, `costCenterId null`, `owningDepartmentId null`, `effectiveFrom = grantedOn = hôm nay`, `effectiveFromBasis ACTUAL`, `validUntil null`, `expectedEndDate` = body. Lỗi DB qua `toAssignmentFailure`: `SEAT_CAPACITY` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason = 'NO_FREE_SEAT'`; `EXPECTED_END_REQUIRED` ⟹ 422 `ROLE_RIGHT.EXPECTED_END_REQUIRED` (`details.path = 'expectedEndDate'`); `IDENTIFIER_IN_USE` ⟹ 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`; `OVERLAP` ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`.
10. **K4 gắn key:** `LicenseKeyAssignmentService.assign(tx, actor, { organizationId, licenseKeyId, assignmentId, subscriptionId: null, licenseLotId })`. Không đổi `cost_borne` của key.
11. **Audit** `ROLE_RIGHT.GRANTED` (actor IT; `after`: `assignmentId`, `source.kind`, nguồn id, `planId`, `beneficiaryEmployeeId`). Không thông báo.

**Trả 201** `ApiSuccessResponse` message `ROLE_RIGHT.GRANTED`, data = phần tử danh sách §3.2.

### 3.2. Danh sách — `GET /api/v1/role-rights` (`roleRightList`, `RequireRoles('IT_ADMIN', 'SUPER_ADMIN')`)

- **Một phần tử cho mỗi chuỗi** còn chưa kết thúc: chuỗi có ít nhất một hàng không `failed_at`, không `cancelled_at`, `valid_until` rỗng hoặc > hôm nay. Phần tử lấy theo **hàng hiện tại của chuỗi** (§0.1).
- `SUPER_ADMIN`: cả công ty. `IT_ADMIN`: hàng hiện tại K2 có `subscription_id ∈ getResponsibleSubscriptionIds(me)`, K4 có `role_right_lot_id ∈ getResponsibleLotIds(me)` — lọc **trước** phân trang, trong repo của `licensing` (chỉ bảng `licensing`).
- Phân trang chuẩn (`page`, `pageSize`), sắp `grantedOn DESC, assignmentId ASC`; message `ROLE_RIGHT.LISTED`.
- Phần tử: `assignmentId` (hàng hiện tại), `evidenceOwnerAssignmentId` (= `role_right_origin_id`), `holder: { employeeId, employeeCode, fullName }`, `application: { id, name }`, `plan: { id, name }`, `source: { kind: 'SUBSCRIPTION_LINE', subscriptionId } | { kind: 'LICENSE_LOT', licenseLotId }` (của hàng hiện tại), `accountIdentifier`, `grantedOn` (= `granted_on` của **hàng gốc**), `validFrom`, `validUntil` (nullable, của hàng hiện tại).

### 3.3. Đọc tệp bằng chứng (route chung, `D16-AI` Q3)

- Dùng `GET /api/v1/evidence-files?ownerKind=LICENSE_ASSIGNMENT&ownerId={evidenceOwnerAssignmentId}` và `POST /api/v1/evidence-files/{fileId}/links?ownerKind=LICENSE_ASSIGNMENT&ownerId=…`. Không thêm route.
- Listener mới `licensing/role-right/role-right-evidence-read.listener.ts` (`kind = 'LICENSE_ASSIGNMENT'`, theo `license-key-evidence-read.listener.ts`):
  - owner phải là **hàng gốc** (`source = 'ROLE_RIGHT'`); không phải ⟹ `false`.
  - `SUPER_ADMIN` ⟹ `true`.
  - `IT_ADMIN`: lấy **hàng hiện tại của chuỗi** (§0.1) bằng hàm mới `AssignmentRepo.currentOfRoleRightChain(originId, today, tx?)`; K2 ⟹ `CatalogApi.getSubscriptionResponsibleItAdmin(subscriptionId của hàng đó)` = người gọi; K4 ⟹ `responsibleItAdminEmployeeId` của lô `role_right_lot_id` (đọc qua `LicenseLotApi`) = người gọi. Khác ⟹ `false` (route trả 404 `EVIDENCE_FILE.NOT_FOUND`).
- Danh sách §3.2 và listener dùng **cùng** hàm chọn hàng hiện tại.

### 3.4. Gia hạn

- `AssignmentCarryRepo.carry` chép thêm `role_right`, `role_right_origin_id`, `role_right_lot_id`. **Không** chép `granted_on` (giữ như hiện có: hàng mới bắt đầu giữ từ `valid_from` = đầu kỳ mới, nên mỗi ngày chỉ tính một lần). Ngày cấp gốc đọc từ hàng gốc (§3.2). Không đọc vai, không khóa tài khoản.
- Ghế có tác vụ thu hồi sống (kể cả `ROLE_ENDED`) ⟹ gia hạn 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` như hiện có; IT xử lý tác vụ rồi gia hạn.

### 3.5. Thôi vai — job quét (`D16-AD`)

- `licensing/role-right/role-right-end.job.ts` (`RoleRightEndSweeper`) và `role-right-end.service.ts` (`RoleRightEndService.sweep(now)`): dùng lại **timer** (5 phút; lượt kế 60 phút sau lượt trước), **phân trang keyset** và **mỗi hàng một giao dịch** của mẫu expiry; đăng ký provider ở `licensing.module.ts` cạnh `ExpiryRevocationSweeper` (chạy ở API).
- **Ứng viên** (đọc, không khóa) `AssignmentRepo.openRoleRights(afterId, take)`: `role_right = true`, `kind PERSONAL`, `failed_at`/`cancelled_at` rỗng, `valid_until IS NULL` (gồm hàng gia hạn chưa bắt đầu), sắp `id`, **trừ** hàng thỏa điều kiện loại dưới. Điều kiện loại **mô phỏng đúng cổng** (gọi `L` = có tác vụ `REVOKE` sống trên hàng, nguồn bất kỳ):
  - `L` và tác vụ sống đó có lý do `ROLE_ENDED` còn đứng với `reference_id = assignment id` ⟹ loại (đã mở);
  - không `L` và có tác vụ `REVOKE` `CLOSED_FAILED` trên hàng có lý do `ROLE_ENDED` còn đứng với `reference_id = assignment id` ⟹ loại (IT đã đóng lỗi; cổng sẽ trả lại tác vụ đó);
  - các ca khác ⟹ là ứng viên (kể cả `L` mà tác vụ sống chưa có lý do `ROLE_ENDED` — VD-25 (b)).
  - Lọc theo **bảng lý do**, không theo nguồn của tác vụ.
- **Mỗi hàng:** `OrganizationReadApi.lockEmployeeForShare(tx, employeeId)` → `lockSpendingApproverAmong(tx, [employeeId])`: còn giữ vai ⟹ bỏ qua. Không ⟹ `RevocationService.open(tx, system, { assignmentId, source: 'ROLE_ENDED', decision: { decidedByEmployeeId: null, decidedRole: 'SYSTEM', referenceKind: 'ROLE_RIGHT', referenceId: assignmentId }, noReopenAfterFailure: true })` với `now` của lượt.
  - `system`: actor hệ thống như `ExpiryRevocationService`.
  - Hàng đã có tác vụ sống nguồn khác (ví dụ `DEPARTURE`) ⟹ cổng **thêm lý do** `ROLE_ENDED` vào tác vụ đó.
  - `referenceKind` là chuỗi tự do (không phải enum).
  - `AssignmentNotOpenError` ⟹ bỏ qua hàng; lỗi khác ⟹ ghi log, sang hàng sau.
- `ROLE_ENDED` vào `hasStandardDeadline` (`licensing/provisioning/revocation-open.policy.ts`): hạn `REVOCATION_DUE_WORKING_DAYS`. (`REVOCATION_SOURCES` đã mở ở T1 — §5.)
- Hàng kỳ cũ đã có `valid_until` (do carry) không xử lý: tự hết theo kỳ. Được cấp lại vai sau khi đã mở tác vụ ⟹ không tự rút (`D16-AJ` E4).

### 3.6. Chi phí — khoản _Quyền theo vai_ của dòng kho (`D16-AL`)

- **Nguồn cờ (licensing):** `AssignmentSeatMonthRepo` và truy vấn của `getSeatsInForceOn` chọn thêm `role_right`; `SeatOfMonth.roleRight?: true` và `SeatInForce.roleRight?: true` (**tùy chọn**; vắng = `false`; chỉ đặt khi `role_right = true`) — fixture / harness cũ không phải sửa.
- **Seat-tháng:** ghế `roleRight` ⟹ **không** sinh đoạn nào (`seat-month-plan.policy.ts` hoặc `seat-month-seat-facts.service.ts` bỏ ghế trước khi chia), kể cả khi người giữ có placement. Không đổi schema `seat_month_charges`.
- **Dòng kho (`shared-pool-line.policy.ts`):**
  - `poolPeriodMonthCost` trả thêm `roleRightSeatDays` (seat-ngày của ghế `roleRight`, cùng cách đếm và cùng khoảng ngày đã trả như `heldSeatDays`) và `roleRightMinor = roundHalfAway(roleRightSeatDays × giá tháng, số ngày tháng)`; khi có cờ `NO_PRICE`/`NO_QUANTITY` ⟹ `roleRightMinor = null` như `idleCostMinor`.
  - Ghế `roleRight` **vẫn tính là có người giữ** trong `heldSeatDays` (không phải seat trống; nhãn và ngưỡng seat trống không đổi).
  - `evaluatePeriodCosts` cộng `roleRightMinor` qua các dòng như `idleCostMinor`; `unallocatedMinorOf` nhận thêm `roleRightMinor` (null ⟹ 0) và cộng vào.
  - `SharedPoolLineFacts`/`YearSharedPoolFigures` thêm `roleRightMinor`; `SeatMonthPoolService.PoolLineFigures` giữ 6 trường (không đổi).
- **Hiển thị:** `budget-table-view.service.ts` thêm `sharedPoolLines.roleRight` (tiền); `budgets/budget/budget.dto.ts` thêm trường (bắt buộc, cùng kiểu tiền như `idleCost`); sinh lại `openapi.json`.
- **Tự đi theo, không sửa:** `budget-adjustment-judge.service.ts` (quỹ đã tiêu), `budget-review-pool-watch.service.ts`, `budget-review-period-writer.service.ts` đọc `unallocatedMinor`.
- **Dự báo chạy:** `running-uncommitted-facts.service.ts` bỏ ghế `roleRight` trước khi gán Cost Center (không vào dự báo của phòng nào).
- **K4:** không đổi (chi phí lô theo hóa đơn lô).
- `assignment.dto.ts`, `department-tools.controller.ts` mở thêm `ROLE_RIGHT` trong enum nguồn (đường dẫn đúng theo `git grep` trên SHA bắt đầu); sinh lại `openapi.json`.

## 4. Bảng mã lỗi

| HTTP | Mã                                 | `details`                                                                                    | Khi                                                             |
| ---- | ---------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 422  | `VALIDATION_ERROR`                 | `issues[]` (`path`); ngày quá khứ: `[{ code: 'custom', path: 'expectedEndDate' }]`           | Body sai hình; `expectedEndDate` < hôm nay                      |
| 404  | `ROLE_RIGHT.SOURCE_NOT_FOUND`      | —                                                                                            | Dòng / lô không tồn tại                                         |
| 404  | `ROLE_RIGHT.BENEFICIARY_NOT_FOUND` | —                                                                                            | Nhân viên không tồn tại                                         |
| 403  | `AUTHORIZATION.FORBIDDEN`          | —                                                                                            | Người gọi không phải IT phụ trách nguồn (kiểm trên bản đã khóa) |
| 422  | `ROLE_RIGHT.NOT_SPENDING_APPROVER` | —                                                                                            | Người nhận không giữ `SPENDING_APPROVER` (gồm Super Admin)      |
| 422  | `ROLE_RIGHT.EVIDENCE_INVALID`      | `reason` = `NOT_FOUND` / `ALREADY_ATTACHED` / `NOT_READY_TO_ATTACH` / `PURPOSE_MISMATCH`     | Tệp bằng chứng không gắn được                                   |
| 409  | `ROLE_RIGHT.SOURCE_NOT_POOL`       | `reason` = `LINE_NOT_SERVING` / `MEMBER_COUNTED` / `SUBSCRIPTION_ENDING` / `NOT_ACCOUNT_KEY` | Nguồn không dùng được                                           |
| 409  | `ROLE_RIGHT.NEXT_PERIOD_RECORDED`  | `nextPeriodStart`                                                                            | K2 đã ghi kỳ kế                                                 |
| 409  | `ROLE_RIGHT.NO_FREE_SEAT`          | `reason` = `NO_FREE_SEAT` / `NO_FREE_KEY` / `LOT_RESERVED_FOR_REQUEST`                       | Hết chỗ / lô giữ cho Request                                    |
| 409  | `ROLE_RIGHT.ALREADY_HELD`          | —                                                                                            | Đã có quyền cùng gói                                            |
| 409  | `ROLE_RIGHT.IDENTIFIER_IN_USE`     | —                                                                                            | Định danh tài khoản đang dùng                                   |
| 422  | `ROLE_RIGHT.EXPECTED_END_REQUIRED` | `path = 'expectedEndDate'`                                                                   | Người làm hữu hạn thiếu `expectedEndDate`                       |

Thứ tự ưu tiên = thứ tự bước §3.1.

## 5. Migration và enum (T1)

Hai tệp, tên chính thức do điều phối chốt sau khi Đợt 3 merge (mặc định `20261231010400_licensing_role_right_values`, `20261231010500_licensing_role_right_flag`). Mỗi tệp một commit; M2 sau M1.

- **M1** — chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS`: `AssignmentSource.ROLE_RIGHT`, `RevocationSource.ROLE_ENDED` (`prisma/models/licensing.prisma`), `EvidenceOwnerKind.LICENSE_ASSIGNMENT`, `DocumentPurpose.ROLE_RIGHT_EVIDENCE` (`prisma/models/catalog.prisma`). Không câu lệnh nào trong M1 dùng giá trị mới (giới hạn PostgreSQL).
  - **Cùng commit M1** (để typecheck xanh sau khi sinh Prisma client): `REVOCATION_SOURCES` thêm `ROLE_ENDED` (`licensing/public/licensing.types.ts`) + spec ghim danh sách (`revocation.policy.spec.ts`: 15 phần tử); `AssignmentSource`, `SeatInForceSource`, `source` của `running-uncommitted.policy.ts` thêm `ROLE_RIGHT`; `EVIDENCE_OWNER_KINDS`, `IT_EVIDENCE_PURPOSES` (`catalog/public/catalog.types.ts`); `contract.policy.ts` (purpose khai được, cặp `LICENSE_ASSIGNMENT`/`ROLE_RIGHT_EVIDENCE`) + spec; sinh lại `openapi.json` (enum `source` của `provisioning.dto.ts`).
- **M2** — `SET LOCAL lock_timeout = '5s'`, chỉ tiến:
  1. Cột `license_assignments.role_right BOOLEAN NOT NULL DEFAULT false`; `role_right_origin_id UUID NULL REFERENCES license_assignments(id) ON DELETE RESTRICT ON UPDATE CASCADE`; `role_right_lot_id UUID NULL REFERENCES license_lots(id) ON DELETE RESTRICT ON UPDATE CASCADE`. Prisma: quan hệ tự tham chiếu (`LicenseAssignment.roleRightOrigin` / `roleRightChain`) và quan hệ lô, cả hai `onDelete: Restrict, onUpdate: Cascade`; đầu ngược của lô khai ở `model LicenseLot` (`prisma/models/catalog.prisma`). `prisma migrate diff` không còn lệch.
  2. Thay `license_assignments_handover_names_predecessor` (định nghĩa mới nhất ở `20261113000600`) thêm nhánh `("source" = 'ROLE_RIGHT' AND "predecessor_id" IS NULL)`, giữ các nhánh cũ.
  3. CHECK `license_assignments_role_right_shape`: `role_right = false` ⟹ `role_right_origin_id IS NULL AND role_right_lot_id IS NULL`; `role_right = true` ⟹ `kind = 'PERSONAL' AND source IN ('ROLE_RIGHT','RENEWAL_CARRY') AND role_right_origin_id IS NOT NULL AND ((subscription_id IS NOT NULL AND role_right_lot_id IS NULL) OR (subscription_id IS NULL AND role_right_lot_id IS NOT NULL))`; `source = 'ROLE_RIGHT'` ⟹ `role_right AND role_right_origin_id = id`.
  4. Tạo lại `license_assignment_reject_change()` từ bản `20261231005200_personnel_drop_transfer_grace`, thêm `role_right`, `role_right_origin_id`, `role_right_lot_id` vào các cột không đổi.
  5. Thay `document_attachments_evidence_purpose` và `document_attachments_purpose_fits_owner` (định nghĩa mới nhất ở `20261222000100_it_evidence_owner`), thêm `ROLE_RIGHT_EVIDENCE` và cặp (`LICENSE_ASSIGNMENT`, `ROLE_RIGHT_EVIDENCE`); giữ các nhánh cũ.
  - Test migration: hàng gốc K2 và K4 chèn bằng **một** `INSERT` với `id` và `role_right_origin_id` cùng UUID sinh trước; một hàng gia hạn; từng CHECK âm; đổi từng cột bất biến bị chặn; gắn tệp đúng cặp được, sai cặp bị chặn.

## 6. Ví dụ nghiệp vụ (`VD-n`; tất cả integration, chạy CI)

Mặc định: ngày test cố định; A giữ `SPENDING_APPROVER`; dòng M365 thuê bao `FIXED`, `ACTIVE`, phục vụ hôm nay, IT X phụ trách; tệp bằng chứng `ROLE_RIGHT_EVIDENCE` do **người gọi** tải và hoàn tất. VD chỉ ghi phần khác mặc định.

| VD    | Cho                                                                                                                                                                                                                      | Khi                                                                                                                                          | Thì                                                                                                                                                                                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| VD-1  | Dòng còn 1 ghế                                                                                                                                                                                                           | X `POST` K2 cho A                                                                                                                            | 201; Assignment `ROLE_RIGHT`, `role_right = true`, `role_right_origin_id = id`, `costCenterId null`; dòng còn 0 ghế; tệp gắn owner = id; audit `ROLE_RIGHT.GRANTED`                                                                                                                                    |
| VD-2  | Dòng hết ghế                                                                                                                                                                                                             | `POST` K2                                                                                                                                    | 409 `ROLE_RIGHT.NO_FREE_SEAT` `reason NO_FREE_SEAT`; tệp vẫn chưa gắn                                                                                                                                                                                                                                  |
| VD-3  | (a) thuê bao `MEMBERS`; (b) thuê bao `FIXED` còn ghế nhưng đã có quyết định hủy                                                                                                                                          | `POST` K2                                                                                                                                    | (a) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `MEMBER_COUNTED`; (b) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `SUBSCRIPTION_ENDING`                                                                                                                                                                                      |
| VD-4  | Thuê bao đã ghi kỳ kế bắt đầu sau hôm nay                                                                                                                                                                                | `POST` K2                                                                                                                                    | 409 `ROLE_RIGHT.NEXT_PERIOD_RECORDED`, `details.nextPeriodStart`                                                                                                                                                                                                                                       |
| VD-5  | Lô K4 `ACCOUNT` thường, 2 key `IN_STORE`, key id nhỏ hơn đã rút                                                                                                                                                          | X (phụ trách lô) `POST` K4                                                                                                                   | 201; gắn key **chưa rút**; `role_right_lot_id` = lô                                                                                                                                                                                                                                                    |
| VD-6  | Lô `purpose = REQUEST` của Request khác, `grantable > 0`                                                                                                                                                                 | `POST` K4                                                                                                                                    | 409 `ROLE_RIGHT.NO_FREE_SEAT` `LOT_RESERVED_FOR_REQUEST`; key vẫn `IN_STORE`                                                                                                                                                                                                                           |
| VD-7  | (a) lô thường 1 key, 1 tác vụ cấp K4 chưa gắn key của lô (`grantable = 0`); (b) lô của plan `DEVICE_KEY`                                                                                                                 | `POST` K4                                                                                                                                    | (a) 409 `ROLE_RIGHT.NO_FREE_SEAT` `NO_FREE_KEY`; (b) 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `NOT_ACCOUNT_KEY`                                                                                                                                                                                                |
| VD-8  | (a) E không giữ vai; (b) S là Super Admin                                                                                                                                                                                | `POST` cho E / S                                                                                                                             | 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER` cả hai                                                                                                                                                                                                                                                          |
| VD-9  | IT Y không phụ trách nguồn; tệp hợp lệ do **Y** tải                                                                                                                                                                      | Y `POST`                                                                                                                                     | 403 `AUTHORIZATION.FORBIDDEN`; không Assignment; tệp Y chưa gắn                                                                                                                                                                                                                                        |
| VD-10 | Tệp bằng chứng do Y tải                                                                                                                                                                                                  | X `POST` với tệp đó                                                                                                                          | 422 `ROLE_RIGHT.EVIDENCE_INVALID` `reason NOT_FOUND`; không Assignment; tệp không đổi                                                                                                                                                                                                                  |
| VD-11 | A đã giữ gói M365 (Request) trên thuê bao S1; S2 cùng gói còn ghế                                                                                                                                                        | `POST` K2 trên S2                                                                                                                            | 409 `ROLE_RIGHT.ALREADY_HELD`                                                                                                                                                                                                                                                                          |
| VD-12 | A là CONTRACTOR                                                                                                                                                                                                          | (a) không gửi `expectedEndDate`; (b) gửi ngày hôm qua                                                                                        | (a) 422 `ROLE_RIGHT.EXPECTED_END_REQUIRED`; (b) 422 `VALIDATION_ERROR`, `details.issues = [{ code: 'custom', path: 'expectedEndDate' }]`                                                                                                                                                               |
| VD-13 | S1, S2 cùng gói, mỗi thuê bao còn ghế; hai tệp hợp lệ riêng                                                                                                                                                              | Hai `POST` K2 cho A (S1, S2) song song theo lịch §8                                                                                          | Một 201, một 409 `ROLE_RIGHT.ALREADY_HELD`; đúng 1 Assignment của A cho gói                                                                                                                                                                                                                            |
| VD-14 | Dòng còn đúng 1 ghế; Request đã duyệt của E cùng dòng                                                                                                                                                                    | `POST` quyền theo vai cho A và `POST /provisioning-tasks` mở cấp cho E (không `purchase`), lịch §8, cả hai thứ tự                            | Đúng một 201; quyền theo vai thua ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`; Request thua ⟹ 409 `LICENSE_ASSIGNMENT.SEAT_CAPACITY`; dòng 0 ghế                                                                                                                                                                   |
| VD-15 | —                                                                                                                                                                                                                        | `POST` cho A song song `PATCH` hồ sơ A đổi email công việc, lịch §8, cả hai thứ tự                                                           | Không SQLSTATE `40P01`; cả hai 2xx                                                                                                                                                                                                                                                                     |
| VD-16 | —                                                                                                                                                                                                                        | `POST` cho A song song gỡ `SPENDING_APPROVER` của A (`PUT /app-users/{id}/role`), lịch §8, cả hai thứ tự                                     | Gỡ trước ⟹ 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`, không Assignment; ghi trước ⟹ 201, sau đó `sweep` ⟹ đúng 1 tác vụ `ROLE_ENDED`                                                                                                                                                                      |
| VD-17 | VD-1 và VD-5 đã ghi; IT Z không phụ trách                                                                                                                                                                                | `GET /role-rights` bởi X, Z, Super Admin                                                                                                     | X thấy cả hai; Z không thấy; Super Admin thấy cả hai                                                                                                                                                                                                                                                   |
| VD-18 | VD-5 đã ghi rồi thu hồi xong (key về kho); IT phụ trách lô đổi sang W                                                                                                                                                    | `GET /evidence-files` + `POST …/links` owner = hàng gốc bởi W, X, Super Admin                                                                | W: 200; X: 404 `EVIDENCE_FILE.NOT_FOUND`; Super Admin: 200                                                                                                                                                                                                                                             |
| VD-19 | A giữ quyền VD-1; A bị gỡ vai                                                                                                                                                                                            | `sweep` hai lần                                                                                                                              | Lần 1: một tác vụ `REVOKE` nguồn `ROLE_ENDED`, `referenceKind ROLE_RIGHT`, hạn `REVOCATION_DUE_WORKING_DAYS`; lần 2 không thêm tác vụ / lý do                                                                                                                                                          |
| VD-20 | A thôi vai rồi được cấp lại trước lượt quét; A có thêm ghế baseline Slack                                                                                                                                                | `sweep`                                                                                                                                      | Không tác vụ nào (cả quyền theo vai lẫn ghế Slack)                                                                                                                                                                                                                                                     |
| VD-21 | Quyền VD-1 trên kỳ P1 (IT X phụ trách) đã gia hạn sang kỳ P2 (IT V phụ trách); hàng cũ có `valid_until` = đầu P2, hàng mới chưa bắt đầu; A thôi vai                                                                      | Trước ngày đầu P2: `GET /role-rights` (X, V), `GET /evidence-files` + `POST …/links` owner gốc (X, V); `sweep`. Sau ngày đầu P2: lặp lại đọc | Hàng mới `role_right = true`, cùng `role_right_origin_id`, `granted_on` rỗng. Trước P2: danh sách 1 phần tử = hàng cũ, `grantedOn` = ngày cấp gốc, X thấy / V không; tệp: X 200, V 404. `sweep`: tác vụ chỉ trên hàng mới. Sau P2: danh sách 1 phần tử = hàng mới, V thấy / X không; tệp: V 200, X 404 |
| VD-22 | Như VD-21 nhưng hàng mới đã có tác vụ `DEPARTURE` (hồ sơ nghỉ việc đã hiệu lực)                                                                                                                                          | `sweep`, rồi hủy nghỉ việc                                                                                                                   | Sau `sweep`: cùng tác vụ thêm lý do `ROLE_ENDED`; sau hủy: lý do `DEPARTURE` rút, tác vụ còn sống                                                                                                                                                                                                      |
| VD-23 | `sweep` đã mở `ROLE_ENDED` trên ghế A thuộc tập carry; kỳ mới đủ chỗ (theo dòng và tổng)                                                                                                                                 | Ghi gia hạn                                                                                                                                  | 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS`; không hàng mới                                                                                                                                                                                                                                       |
| VD-24 | Dòng M365 trả 2 ghế cả tháng 12/2026, giá tháng 3.100.000 đồng; E (phòng ENG, có Cost Center) giữ 1 ghế cả tháng; A (có placement FIN cả tháng) giữ quyền theo vai từ 01/12, thôi vai 20/12, thu hồi hoàn tất 26/12/2026 | (a) Chốt seat-tháng 12/2026 và đọc tổng quan ngân sách 2026; (b) đọc dự báo chạy ngày 15/12                                                  | (a) Seat-tháng: chỉ dòng của E (ENG, 3.100.000); **không** dòng nào của A. Dòng kho tháng 12: `roleRight` = 3.100.000 × 25 / 31 = **2.500.000**; `idleCost` = 3.100.000 × 6 / 31 = **600.000**; `total`/`sharedPoolUnallocated` = **3.100.000**. (b) Dự báo của Cost Center FIN không gồm ghế của A    |
| VD-25 | A thôi vai; (a) hàng của A có tác vụ `ROLE_ENDED` đã `CLOSED_FAILED`, không tác vụ sống; (b) sau (a), hồ sơ nghỉ việc của A hiệu lực ⟹ tác vụ `DEPARTURE` sống mới                                                       | `sweep` sau (a); `sweep` sau (b)                                                                                                             | Sau (a): không tác vụ / lý do mới. Sau (b): tác vụ `DEPARTURE` sống được thêm lý do `ROLE_ENDED`; không mở tác vụ mới                                                                                                                                                                                  |

## 7. Đột biến (`MUT-n`, CI; nhánh `mut/d3b-mut-<n>`, xóa sau khi ghi link)

| MUT    | Đột biến                                                           | VD phải đỏ (assertion đích)                         |
| ------ | ------------------------------------------------------------------ | --------------------------------------------------- |
| MUT-1  | Bỏ kiểm vai (§3.1 bước 3)                                          | VD-8                                                |
| MUT-2  | Bỏ chặn lô `REQUEST`                                               | VD-6                                                |
| MUT-3  | `ALREADY_HELD` theo thuê bao thay vì gói                           | VD-11                                               |
| MUT-4  | Bỏ khóa `employees` (§3.1 bước 2)                                  | VD-13 (số Assignment = 2)                           |
| MUT-5  | `lockFreeOfLot` bỏ `withdrawn_at IS NULL`                          | VD-5                                                |
| MUT-6  | Job bỏ kiểm vai                                                    | VD-20                                               |
| MUT-7  | Carry không chép `role_right`                                      | VD-21                                               |
| MUT-8  | Seat-tháng không bỏ ghế quyền theo vai                             | VD-24 (a) (có dòng seat-tháng của A ở FIN)          |
| MUT-9  | Listener bằng chứng cho mọi IT                                     | VD-18                                               |
| MUT-10 | Ghế quyền theo vai không tính là có người giữ (rơi vào seat trống) | VD-24 (a) (`idleCost` = 3.100.000, `roleRight` = 0) |

## 8. Thứ tự khóa và lịch test 2 connection

**Tầng dùng trong gói** (`docs/rules/database-business.md`): `1` `employees`; `app_users` (ngay sau `employees`, trước `2`; gói thêm dòng này vào bảng tầng); `3b` tác vụ thu hồi; `3c` tệp bằng chứng; `6` thuê bao / `6a` lô; `6c` dòng thuê bao; `7` plan; `7b` license key; `8` Assignment.

- **Ghi:** `employees` (1, `FOR UPDATE`) → `app_users` (`FOR SHARE`) → tệp (3c) → K2: đích thuê bao (6 → 6c → 7) · K4: lô (6a) → plan (7) → key (7b) → Assignment (8, insert).
- **Job (mỗi hàng):** `employees` (1, `FOR SHARE`) → `app_users` (`FOR SHARE`) → cổng mở thu hồi: tác vụ (3b) → K2: đích thuê bao → Assignment (8) · K4: Assignment (8) (cổng không khóa lô). Rủi ro có sẵn của cổng: `D16-AG`.

**Lịch 2 connection** — theo mẫu `license-key-import-plan-race.integration-spec.ts`: một connection **giữ chỗ** (`holder`, client `pg` riêng) mở giao dịch giữ một khóa hàng thật; các request HTTP thật xếp hàng sau nó; `waitForLockWaiters(sql, n)` (`test/support/lock-wait.ts`) chờ đủ `n` phiên đang chờ khóa; `holder` `ROLLBACK`; rồi **luôn** kiểm mã HTTP và số hàng. Thứ tự xếp hàng = thứ tự gửi (gửi request sau chỉ khi request trước đã được thấy đang chờ). Không thêm điểm móc nào vào mã sản phẩm. Mỗi test dọn `holder` và mọi đối tượng test tạo trong `afterEach`/`finally`.

- **VD-13:** test tạo **trigger chỉ cho test** `BEFORE INSERT ON license_assignments FOR EACH ROW` gọi `pg_advisory_xact_lock(<khóa test>)` khi `NEW.role_right`; `holder` giữ advisory đó. Gửi `POST` S1, rồi `POST` S2, chờ **2** phiên chờ. Mã đúng: một request chờ advisory (đã qua bước 8), request kia chờ khóa `employees`. Mã MUT-4: cả hai chờ advisory (đều đã qua bước 8 với kết quả rỗng). Nhả ⟹ mã đúng: 201 + 409 `ALREADY_HELD`, 1 Assignment; MUT-4: 2 Assignment (assertion đỏ, không treo). `DROP TRIGGER`/`DROP FUNCTION` trong `finally`.
- **VD-14:** `holder` khóa hàng `subscription_lines` của dòng `FOR UPDATE`. Lượt 1: gửi quyền theo vai, chờ 1; gửi mở cấp Request, chờ 2; nhả ⟹ quyền theo vai 201, Request 409. Lượt 2 (dữ liệu mới): đảo thứ tự gửi ⟹ Request 201, quyền theo vai 409. Mỗi lượt kiểm số Assignment trên dòng.
- **VD-15:** `holder` khóa hàng `employees` của A `FOR UPDATE`. Lượt 1: gửi `PATCH` hồ sơ, chờ 1; gửi `POST`, chờ 2; nhả. Lượt 2: đảo. Cả hai lượt: hai 2xx, không lỗi `40P01`.
- **VD-16:** `holder` khóa hàng `employees` của A `FOR UPDATE`. Lượt 1: gửi gỡ vai (đi tới chờ `employees FOR SHARE`), chờ 1; gửi `POST`, chờ 2; nhả ⟹ gỡ vai 2xx, `POST` 422 `NOT_SPENDING_APPROVER`, không Assignment. Lượt 2 (A được cấp lại vai, dữ liệu mới): gửi `POST` trước rồi gỡ vai; nhả ⟹ `POST` 201, gỡ vai 2xx; `sweep` ⟹ đúng 1 tác vụ `ROLE_ENDED`.

## 9. Kiểm, dừng

- Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD; không sửa kỳ vọng VD.
- Validation body (thiếu nguồn, hai nguồn, `evidenceDocumentIds` ngoài 1–3 / trùng) kiểm ở `test/http/licensing/role-right.http-spec.ts` (không cần VD).
- Migration: `create-migration` + `prisma-migration-reviewer`.
- Luật GAP: `PROMPT-CODER-LUAT-CUNG.md`.

## 11. Sửa 0.4 sau readiness 0.3 (`egm/09`; thắng mọi mục trên)

### 11.1. Fixture `AssignmentRecord` (Blocker 1)

- Commit M2 thêm `roleRight: false`, `roleRightOriginId: null`, `roleRightLotId: null` vào object `AssignmentRecord` dựng tay ở `licensing/assignment/assignment.policy.spec.ts` (`bot`) và `licensing/machine-account/machine-account.policy.spec.ts` (`seat()`); hai tệp vào allowlist M2. Mọi chỗ khác dựng `AssignmentRecord` bằng literal (tìm bằng `pnpm typecheck` sau khi thêm trường) ⟹ sửa cùng commit, ghi tên tệp ở PROGRESS; tệp ngoài `src/modules/licensing/**` và `test/**` ⟹ `GAP`, dừng.

### 11.2. Chi phí — điểm lọc và điểm cộng (Major 2, thay phần tương ứng của §3.6)

- **Cờ:** chọn `role_right` một lần ở `AssignmentSeatMonthRepo.loadHeldSeats` (dùng chung cho `getSeatsOfMonth` và `getSeatsInForceOn`); hai mapper chỉ đặt `roleRight: true` khi cờ DB bật.
- **Lọc:** (1) `budgets/seat-month/seat-month-seat-facts.service.ts` bỏ ghế `roleRight` trước khi tạo đầu vào chia tiền; (2) `budgets/running-uncommitted/running-uncommitted-facts.service.ts` bỏ ghế `roleRight` trước khi tìm Cost Center. **Không** lọc ở tập ghế dòng kho dùng để đếm seat-ngày.
- **Cộng:** `roleRightMinor` đi qua `poolPeriodMonthCost` → `evaluatePeriodCosts` → `buildLineDetail` (chi tiết dòng) → `unallocatedMinorOf`, và **cả hai nhánh** của `yearFigures` (có `only` và toàn công ty) cộng `roleRightMinor` vào tổng năm và vào `unallocatedMinor` năm. `SeatMonthPoolService.PoolLineFigures` giữ 6 trường.
- **Fixture phải sửa theo trường mới (allowlist T5):** `shared-pool-line-alert.service.spec.ts`, `budget-table-view.service.spec.ts`, `test/http/budgets/budget-summary.http-spec.ts`, cùng các spec của tệp đã sửa.

### 11.3. VD-24 — mốc đọc và đối chứng (Major 1, Major 3; thay VD-24, MUT-8, MUT-10)

- **VD-24 (a):** dữ liệu như §6, thuê bao M365 bắt đầu **01/12/2026** (không có tháng nào khác trong năm 2026); kỳ ngân sách 2026 tiền VND, dự phòng kho 5.000.000. Ngày tổ chức **01/01/2027**: chốt seat-tháng 12/2026, rồi (i) `SharedPoolLineFactsService.linesOfMonth(2026-12)` dòng M365: `roleRightMinor = 2.500.000`, `idleCostMinor = 600.000`, `unallocatedMinor = 3.100.000`; (ii) tổng quan ngân sách 2026: `sharedPoolLines.roleRight = 2.500.000`, `sharedPoolLines.idleCost = 600.000`, `sharedPoolUnallocated = 3.100.000`, `sharedPoolOverReserve = false`; (iii) bảng seat-tháng 12/2026 không có hàng nào `assignmentId` = quyền của A, có hàng của E (ENG, 3.100.000).
- **VD-24 (b):** **bộ dữ liệu riêng** (không dùng chung với (a)): ngày tổ chức **15/12/2026**, chưa chốt tháng 12; FIN có Cost Center thật; thuê bao trả 3 ghế; A giữ quyền theo vai, F (FIN) giữ một ghế thường; dự báo chạy của Cost Center FIN **gồm** ghế của F và **không** gồm ghế của A.
- **MUT-8:** bỏ bộ lọc ở `seat-month-seat-facts.service.ts` ⟹ VD-24 (a)(iii) đỏ (có hàng của A ở FIN).
- **MUT-10:** bỏ ghế `roleRight` khỏi **đầu vào** của `poolPeriodMonthCost` (trước cả hai phép đếm) ⟹ VD-24 (a)(i) đỏ ở `idleCostMinor` (3.100.000) và `roleRightMinor` (0). Test kiểm **riêng** từng khoản, không chỉ tổng.
- **MUT-11 (mới):** bỏ bộ lọc ở `running-uncommitted-facts.service.ts` ⟹ VD-24 (b) đỏ.

### 11.4. Lịch 2 connection (Major 4; bổ sung §8)

- **Chờ đúng khóa:** thêm helper test `waitUntilBlockedBy(sql, { blockerPid, count })` ở `test/support/lock-wait.ts` dùng `pg_blocking_pids(pid)` (theo mẫu `super-admin-recovery-harness.ts`): chờ đến khi đúng `count` backend **khác nhau** đang bị `blockerPid` (hoặc backend đã đăng ký) chặn. Gửi request thứ hai chỉ sau khi request thứ nhất được thấy chờ đúng blocker. Ngân sách chờ của suite ≤ 2.500 ms mỗi bước (nhỏ hơn `DB_LOCK_TIMEOUT_MS` 3.000 ms của test), lỗi ghi rõ bước. `holder` nhả trong `finally`; đợi **cả hai** request trả về rồi mới `DROP TRIGGER`/`DROP FUNCTION`.
- **VD-13:** dùng **hai workspace** (hai thuê bao, mỗi thuê bao một dòng cùng plan) để fixture qua ràng buộc K2. Mã đúng: request 1 bị advisory của `holder` chặn; request 2 bị request 1 chặn ở `employees`. Mã MUT-4: cả hai bị `holder` chặn. Bước chờ thứ hai chấp nhận **một trong hai** hình (đếm phiên bị chặn trực tiếp hoặc gián tiếp bởi `holder`, tổng 2). Sau khi nhả: kiểm **số Assignment của A cho gói = 1 trước**, rồi mới kiểm mã HTTP (201 + 409).
- **VD-14:** cả hai luồng khóa thuê bao trước dòng; `holder` khóa dòng ⟹ request 1 chờ `holder` ở dòng, request 2 chờ request 1 ở thuê bao. Request mở cấp gửi đích `subscriptionId`, người nhận E ≠ A. Kiểm đúng quan hệ chờ đó, rồi kết quả; writer của Request tự kiểm lại sức chứa sau khóa.
- **VD-15 / VD-16:** `holder` trên `employees` của A cho cả hai lượt; người sửa hồ sơ / đổi vai là một Super Admin khác A. `changeRole` lấy advisory nhóm vai → `employees FOR SHARE` → `app_users`.

### 11.5. VD-25 — fixture bắt lọc nhầm nguồn tác vụ (Major 5; thay VD-25)

- **(a):** hàng của A có tác vụ **`DEPARTURE`** đã `CLOSED_FAILED`, trên đó có lý do `ROLE_ENDED` còn đứng `reference_id` = hàng (dựng bằng fixture SQL); không tác vụ sống. Kiểm **trực tiếp** `AssignmentRepo.openRoleRights` không trả hàng của A; `sweep` không thêm tác vụ / lý do.
- **(b):** sau (a), hồ sơ nghỉ việc của A hiệu lực và IT **mở thu hồi** theo luồng nghỉ việc hiện có ⟹ tác vụ `DEPARTURE` sống mới; `openRoleRights` **trả** hàng của A; `sweep` thêm lý do `ROLE_ENDED` vào tác vụ đó, không mở tác vụ mới.
- `L` (§3.5) = có tác vụ `REVOKE` của hàng thỏa predicate của `ProvisioningTaskRepo.lockLiveRevocation` (đọc, không khóa).

### 11.6. T2 — phân rã và tệp hợp đồng (Major 6)

- `licensing/role-right/`: `role-right-grant.service.ts` (giao dịch ghi §3.1), `role-right-source.service.ts` (kiểm và khóa nguồn K2/K4, bước 6–7), `role-right-query.service.ts` (danh sách §3.2), `role-right.controller.ts`, `role-right.dto.ts`, `role-right.errors.ts`, `role-right.http-errors.ts`. Mỗi service ≤ 8 dependency (`docs/rules/module-structure.md`).
- Danh sách: một truy vấn SQL xếp hạng hàng hiện tại của mọi chuỗi (cùng biểu thức với `currentOfRoleRightChain`), chọn hàng **trước** khi lọc phạm vi IT và phân trang; tên ứng dụng / gói qua `CatalogApi.getPlanSummaries`, danh tính qua `OrganizationReadApi.getEmployees` (theo lô); "hôm nay" qua `OrganizationReadApi.businessToday`.
- Listener T3 đăng ký qua `EvidenceReadAccess` công khai của Catalog (`catalog/public/catalog.extension-points.ts`).
- Thêm vào allowlist T2: `test/support/openapi-example-manifest.ts` (hoặc tệp phân mảnh mà manifest đó nạp — ghi tên ở PROGRESS) cho `ROLE_RIGHT.GRANTED`, `ROLE_RIGHT.LISTED`.

### 11.7. Minor

- Chữ ký job: `AssignmentRepo.openRoleRights(afterId, take)` (không `today`).
- Bước 2 §3.1: bắt `EmployeeNotFoundError` (repo nhân viên ném khi thiếu hàng) ⟹ 404 `ROLE_RIGHT.BENEFICIARY_NOT_FOUND`.
- Insert bước 9: `isMachineAccount: false`, `machineAccountNote: null`, `reason: null`, `predecessorId: null`, `baselineImportId: null`, `createdByAppUserId` = actor.
- VD-21: tạo carry qua luồng gia hạn thật (chép IT phụ trách P1 sang P2), rồi đặt IT phụ trách của P2 thành V bằng fixture, giữ X ở P1; danh sách, `GET /evidence-files` và `POST …/links` dùng id hàng gốc và cùng ngày tổ chức ở mỗi mốc. **Không** dùng `liveSuccessorOf` cho listener (chọn hàng `valid_until IS NULL` quá sớm).

## 12. Sửa 0.5 sau readiness 0.4 (`egm/10`; thắng mọi mục trên)

Điều phối đã kiểm từng điểm trên `787e8af0f` (`assignment.mapper.ts:4-15` trải mọi trường của `AssignmentView`; `assignment.dto.ts:14,27` và `department-tools.controller.ts:48` có enum nguồn đóng; `test/support/super-admin-recovery-harness.ts:19` có `waitUntilBlockedBy` một PID; `BudgetsReadApi.runningUncommittedOfYear` ở `budgets/public/budgets-read.api.ts:59`).

### 12.1. Ba cột M2 không ra API Assignment hiện có (Blocker; thay §11.1 phần allowlist và §3.6 dòng cuối)

- `AssignmentRecord` mang `roleRight`, `roleRightOriginId`, `roleRightLotId` (nội bộ). **Không** thêm vào hợp đồng wire của Assignment: commit M2 sửa `licensing/assignment/assignment.mapper.ts` (`toAssignmentWire`) xóa ba trường như đang xóa `personalCommitmentMonths`, `billingAnchorOn`. `AssignmentView` giữ nguyên các trường wire; ba trường không xuất hiện ở `GET /license-assignments`, route tài khoản máy, công cụ phòng.
- Fixture kiểm khóa wire (`assignment.policy.spec.ts`, spec của `assignment.mapper.ts` nếu có, test http Assignment hiện có kiểm strict) thêm ba trường vào **đầu vào** và assert chúng **vắng** ở đầu ra. Tệp: `licensing/assignment/assignment.mapper.ts` (+ spec) vào allowlist M2.
- Enum nguồn mở `ROLE_RIGHT` ở `licensing/assignment/assignment.dto.ts` (query và response) và `licensing/department-tools/department-tools.controller.ts` chuyển từ T5 lên **T2** (cùng commit route ghi — từ lúc đó mới có hàng `ROLE_RIGHT`); sinh lại `openapi.json` ở T2. T5 không còn việc enum này.

### 12.2. Lịch chờ khóa: PID và cạnh chờ, một deadline (Major 1; thay §11.4 dòng helper và VD-13)

- Helper mới ở `test/support/lock-wait.ts`: `readLockWaits(observer, pids: number[]): Promise<{ pid: number; blockedBy: number[] }[]>` — một câu `SELECT pid, pg_blocking_pids(pid) FROM pg_stat_activity WHERE pid = ANY($1)`; và `waitForLockShape(observer, pids, accept: (waits) => boolean, deadline: number, step: string)` lặp tới khi `accept` đúng hoặc quá `deadline` (ném `Error` ghi `step` và ảnh chụp cạnh chờ cuối). PID của request HTTP lấy bằng `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND pid <> ALL($known) AND wait_event_type = 'Lock'` sau khi gửi (phiên mới xuất hiện).
- **Một deadline 2.500 ms** tính từ lúc gửi request đầu tới lúc bắt đầu nhả `holder` (thấp hơn `DB_LOCK_TIMEOUT_MS` 3.000 ms của test); không cộng dồn từng bước.
- **VD-13:** bước 1: request 1 có `blockedBy` chứa PID `holder` (advisory). Bước 2 chấp nhận **một trong hai** hình của request 2: `blockedBy` chứa PID request 1 (chờ `employees`) **hoặc** chứa PID `holder` (chờ cùng advisory — PostgreSQL có thể xếp như vậy). Nhả `holder`; `await Promise.allSettled` cả hai request; kiểm **số Assignment của A cho gói = 1 trước**, rồi mã HTTP (201 + 409 `ALREADY_HELD`). MUT-4 vẫn đỏ ở assertion đếm (2).
- **VD-14:** bước 2 yêu cầu đúng chuỗi: request 2 bị request 1 chặn (ở thuê bao). VD-15, VD-16 dùng cùng helper (request 2 bị `holder` hoặc request 1 chặn).
- `DROP TRIGGER`/`DROP FUNCTION` chỉ sau khi cả hai request đã xong.

### 12.3. VD-24 (b) assert trên giá trị code trả (Major 2; thay §11.3 VD-24 (b) và MUT-11)

- Dữ liệu riêng: ngày tổ chức **15/12/2026** (`pretendBusinessToday`), chưa chốt tháng 12; A (quyền theo vai) và F (ghế thường) **đều** có placement FIN hiệu lực ngày 15/12; thuê bao K2 `ACTIVE`, `TERM`, bắt đầu 01/12/2026, giá **3.100.000** VND/ghế/tháng, hai ghế; A và F giữ từ 01/12; không commitment, không run tháng 12, không khoản FIN khác.
- Gọi `BudgetsReadApi.runningUncommittedOfYear([finCostCenterId], 2026)`; assert phần của FIN = **`3_100_000n`**.
- **MUT-11:** bỏ bộ lọc `roleRight` ở `running-uncommitted-facts.service.ts` ⟹ cùng assertion nhận `6_200_000n` (đỏ).

### 12.4. VD-25 (b) đi đúng nhánh `DEPARTURE` (Major 3; thay §11.5 (b))

- A đã thôi vai ở cả (a) và (b); quyền K2 của A vẫn mở.
- (b): hồ sơ nghỉ việc của A loại `WITH_LAST_DAY`, đang **bị chặn** (blocked), chưa đóng. IT phụ trách mở thu hồi đúng `assignmentId` của A theo luồng nghỉ việc hiện có, gửi kèm `accountLock` (và tệp `ACCOUNT_LOCK_EVIDENCE` nếu hồ sơ chưa ghi khóa); assert `created = 1`, giữ id tác vụ mới. (Luồng nghỉ việc không truyền `noReopenAfterFailure` nên tạo được tác vụ mới sau `CLOSED_FAILED` của (a).)
- Sau `sweep`: tác vụ có id đã giữ được thêm lý do `ROLE_ENDED` (`reference_id` = hàng A); số tác vụ `REVOKE` sống của hàng = 1.

### 12.5. T2 — bảng dependency (Major 4; thay §11.6 dòng service)

| Service                  | Việc                                                                                                            | Dependency (≤ 8)                                                                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RoleRightGrantService`  | Giao dịch §3.1: bước 2, 3, 4, 5, 8, 9, 11; gọi source cho 1, 6–7, 10; gọi query cho "hôm nay" và phần tử trả về | `TransactionRunner`, `OrganizationApi`, `IdentityAccessApi`, `CatalogApi`, `RoleRightSourceService`, `RoleRightQueryService`, `AssignmentRepo`, `AuditApi` (8)          |
| `RoleRightSourceService` | Bước 1 (đọc nguồn), 6 (K2), 7 (K4), 10 (gắn key)                                                                | `CatalogApi`, `SeatLedgerApi`, `SubscriptionPeriodApi`, `SharedPoolService`, `LicenseLotApi`, `LicenseLotStockApi`, `LicenseKeyRepo`, `LicenseKeyAssignmentService` (8) |
| `RoleRightQueryService`  | Danh sách §3.2; `today(tx)`; `itemOf(tx, assignmentId)` dựng `RoleRightItem` trong cùng giao dịch               | `AssignmentRepo`, `CatalogApi`, `OrganizationReadApi`, `SubscriptionPeriodApi`, `LicenseLotApi` (5)                                                                     |

Cạnh qua `public/` và listener qua `EvidenceReadAccess` theo ADR-0019. Cần dependency thứ 9 ⟹ `GAP`, dừng.

### 12.6. Allowlist T2 / T5 (Major 5; thay §11.6 dòng manifest và bổ sung §11.2)

- **T2:** `test/support/api-coverage-manifest.ts`, `test/support/openapi-example-route-codes-licensing.ts`, `test/support/openapi-example-manifest.ts` (đúng ba tệp, không "hoặc") cho `roleRightGrant`, `roleRightList`, `ROLE_RIGHT.GRANTED`, `ROLE_RIGHT.LISTED`.
- **T5:** thêm `budgets/shared-pool-line/shared-pool-line-facts.service.spec.ts` — bổ sung `roleRightMinor` vào mock `linesOfMonth` và vào object kỳ vọng của `yearFigures`.

### 12.7. Minor — VD-24 (a)

- Gọi `linesOfMonth('2026-12-01', subscriptionId)` (ngày đầy đủ, không `2026-12`).
- Tổng quan ngân sách HTTP trả `MoneyView`: assert `sharedPoolLines.roleRight = { amount: '2500000', currency: 'VND' }`, `idleCost = { amount: '600000', currency: 'VND' }`, `sharedPoolUnallocated = { amount: '3100000', currency: 'VND' }`.
- Dùng `pretendBusinessToday('2027-01-01')` cho cả bước chốt tháng và bước đọc năm.

## 13. Sửa 0.6 sau readiness 0.5 (`egm/11`; thắng §12)

### 13.1. Định danh PID trong lịch chờ khóa (Major 1; thay §12.2 dòng lấy PID)

- Không loại theo danh sách "PID đã thấy" (pool Prisma tái dùng backend). Mỗi lượt poll đọc **một** câu `SELECT pid, pg_blocking_pids(pid) AS blocked_by, wait_event_type FROM pg_stat_activity WHERE datname = current_database() AND pid NOT IN ($observer, $holder, …PID request đã chốt)`.
- Bước k chốt PID của request k là backend **đầu tiên** thỏa cạnh của bước đó (bước 1: `blocked_by` chứa `holder`; bước 2: hình chấp nhận ở §12.2) trong cùng lượt đọc; mọi bước dùng chung deadline 2.500 ms của §12.2.
- VD-13 bước 1 phải thấy request 1 chờ **advisory** của `holder` (`wait_event_type = 'Lock'` và `pg_locks.locktype = 'advisory'` của PID đó) — tức đã tới trigger insert.
- Barrier lỗi: vẫn nhả `holder`, `await Promise.allSettled` các request đã gửi, rồi `DROP TRIGGER`/`DROP FUNCTION` trong `finally`.

### 13.2. VD-13 hai workspace (Major 2; bổ sung §12.2)

- S1 và S2 thuộc **hai workspace khác nhau**, mỗi workspace một dòng đang phục vụ cùng `planId` (chỉ mục `subscription_lines_workspace_plan_live` cấm hai dòng sống cùng plan trong một workspace). Assertion đếm Assignment vẫn đứng trước assertion HTTP.

### 13.3. `accountIdentifier` rỗng sau chuẩn hóa (Major 3; bổ sung §3.1 Body)

- DTO (`role-right.dto.ts`) thêm `refine`: `normalizeAccountIdentifier(accountIdentifier) === ''` ⟹ 422 `VALIDATION_ERROR`, `details.issues[0].path = ['accountIdentifier']`, trước giao dịch.
- `test/http/licensing/role-right.http-spec.ts` thêm ca chuỗi toàn khoảng trắng (`"   "`).

## 14. Sửa 0.7 sau readiness 0.6 (`egm/12`; thắng §13)

- **Câu poll (thay §13.1 câu SQL và dòng VD-13 bước 1):** mỗi lượt đọc
  `SELECT a.pid, pg_blocking_pids(a.pid) AS blocked_by, EXISTS (SELECT 1 FROM pg_locks l WHERE l.pid = a.pid AND NOT l.granted AND l.locktype = 'advisory' AND l.objid = $testKey) AS waits_test_advisory FROM pg_stat_activity a WHERE a.datname = current_database() AND a.pid NOT IN (…)`
  với `$testKey` = khóa advisory một tham số `bigint` mà trigger test dùng (`pg_advisory_xact_lock(<khóa>)`, khóa nhỏ hơn 2^31 để nằm trọn trong `objid`). VD-13 bước 1 chốt request 1 khi `waits_test_advisory` đúng **và** `blocked_by` chứa `holder`.
- **Đường dẫn lỗi (thay §13.3 dòng 1):** pipe Zod trả `path` là chuỗi nối bằng `.` (`zod-validation.pipe.ts:12`). Ca HTTP kiểm `details.issues` chứa `{ code: 'custom', path: 'accountIdentifier' }`. Trong DTO, `refine` khai `path: ['accountIdentifier']` (cú pháp Zod).

## 15. Sửa 0.8 sau readiness 0.7 (`egm/13`; thắng §14 phần câu poll)

- **Điều kiện khóa test chính xác:** khóa test `testKey` cố định trong khoảng `0 ≤ testKey < 2^31`; `waits_test_advisory` = tồn tại hàng `pg_locks` của PID với `NOT granted AND locktype = 'advisory' AND classid = 0 AND objid = $testKey AND objsubid = 1` (khóa một tham số `bigint`).
- **Hợp đồng helper (thay chữ ký §12.2):** `readLockWaits(observer, excludePids: number[], testKey: number | null): Promise<{ pid: number; blockedBy: number[]; waitsTestAdvisory: boolean }[]>` — `testKey = null` ⟹ `waitsTestAdvisory = false` (SQL dùng `$testKey::bigint IS NOT NULL AND …`); `waitForLockShape(observer, excludePids, testKey, accept, deadline, step)`. VD-13 truyền khóa fixture; VD-14, VD-15, VD-16 truyền `null`.

## 16. Sửa 0.9 sau review P1 (19/12/2026, `D19-1`, `D19-2`, `D19-3`; thắng mọi mục trên)

Nguồn: review P1 `review/REVIEW-D3B-P1-2026-12-19.md` (R-1, R-2, O-1, O-2, O-5, O-6, O-7) và phản biện Opus cùng thư mục. Điều phối đã kiểm từng điểm trên `2b78c3d63`. Mục này sửa **trên nhánh P1** `feat/d3b-role-right` (P1 chưa merge).

### 16.1. Người nhận phải còn được cấp (`D19-1`; như luồng cấp qua Request — `QĐ-77f`, `QĐ-110d`, `INV-07`/R-38)

- **Bước 3b** (ngay sau bước 3 §3.1, trước bước 4): đọc hồ sơ người nhận trong cùng giao dịch (`OrganizationReadApi.getEmployee(id, tx)` — hàng đã khóa ở bước 2) rồi kiểm theo thứ tự, ca đầu tiên trúng thì dừng:
  1. `status ≠ 'ACTIVE'` ⟹ 422 `ROLE_RIGHT.BENEFICIARY_NOT_ELIGIBLE` `details.reason = 'LEFT'`;
  2. `IdentityAccessApi.isAccessBlocked(id, tx)` đúng ⟹ cùng mã, `reason = 'ACCESS_BLOCKED'`;
  3. `hireDate > hôm nay` ⟹ cùng mã, `reason = 'NOT_STARTED'`;
  4. `employmentType ≠ 'STAFF'` và `contractEndDate` có và `< hôm nay` ⟹ cùng mã, `reason = 'CONTRACT_ENDED'` (ngày hết hợp đồng = hôm nay vẫn được).
- Dùng lại `beneficiaryGrantRefusal` (`licensing/provisioning/tasks/provisioning-grant.policy.ts`) cho ca 1–2 (`'LEFT' | 'ACCESS_BLOCKED'`). "Hôm nay" lấy như bước 4 (một lần đọc dùng chung cho bước 3b, 4, 4b).
- Dependency: `RoleRightGrantService` đã đủ 8 ⟹ thêm hàm `RoleRightQueryService.beneficiaryOf(tx, employeeId)` trả `{ employee: EmployeeRecord | null; companyDomains: string[] }` (`OrganizationReadApi.getEmployee` + `getCompanyEmailDomains`, cùng `tx`); `isAccessBlocked` gọi qua `IdentityAccessApi` đã có. Không thêm dependency thứ 9. `employee = null` ⟹ 404 `ROLE_RIGHT.BENEFICIARY_NOT_FOUND`.

### 16.2. Tài khoản nhận quyền (`D19-2`; `FR-2.9`, `US-07-01` AC-9)

- **Bước 4b** (sau bước 4, trước bước 5): `account = accountIdentifier.trim()`; `isCompanyAccount(account, companyDomains)` (`licensing/public/account-identifier.policy.ts`) sai ⟹ 422 `ROLE_RIGHT.PERSONAL_ACCOUNT` (không `details`). Không lấy email công việc thay cho ô trống (DTO đã bắt không rỗng).
- Bước 9 ghi `accountIdentifier = account` (đã trim) và `normalizedAccountIdentifier = normalizeAccountIdentifier(account)`.

### 16.3. K2 — ứng dụng đã ngừng (`D19-3`)

- Bước 6 (K2), ngay sau kiểm IT phụ trách: `target.applicationStatus = 'RETIRED'` ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason = 'APPLICATION_RETIRED'`.
- Bước 7 (K4): tách ca `applicationStatus ≠ 'APPROVED'` khỏi `NOT_ACCOUNT_KEY` ⟹ cùng `reason = 'APPLICATION_RETIRED'`, kiểm **trước** `planProvisioningType`/`keyBinding`. `SOURCE_NOT_POOL` thêm giá trị `reason` này ở §4, kiểu lỗi và ví dụ OpenAPI.

### 16.4. Bảng mã lỗi (bổ sung §4; thứ tự ưu tiên = thứ tự bước)

| HTTP | Mã                                    | `details`                                                               | Khi        |
| ---- | ------------------------------------- | ----------------------------------------------------------------------- | ---------- |
| 422  | `ROLE_RIGHT.BENEFICIARY_NOT_ELIGIBLE` | `reason` = `LEFT` / `ACCESS_BLOCKED` / `NOT_STARTED` / `CONTRACT_ENDED` | Bước 3b    |
| 422  | `ROLE_RIGHT.PERSONAL_ACCOUNT`         | —                                                                       | Bước 4b    |
| 409  | `ROLE_RIGHT.SOURCE_NOT_POOL`          | thêm `reason = APPLICATION_RETIRED`                                     | Bước 6 / 7 |

### 16.5. Ví dụ nghiệp vụ mới (integration, roster P1)

| VD    | Cho                                                                                                                                                                                                                                                                      | Khi                                                               | Thì                                                                                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-26 | A giữ `SPENDING_APPROVER`; bốn bộ dữ liệu riêng: (a) `status = LEFT` (grant vai còn); (b) A có hồ sơ nghỉ việc đã chặn truy cập (`isAccessBlocked = true`); (c) `hireDate` = ngày mai; (d) A `CONTRACTOR`, `contractEndDate` = hôm qua, gửi `expectedEndDate` = ngày mai | X `POST` K2                                                       | 422 `ROLE_RIGHT.BENEFICIARY_NOT_ELIGIBLE` `reason` lần lượt `LEFT`, `ACCESS_BLOCKED`, `NOT_STARTED`, `CONTRACT_ENDED`; không Assignment; tệp bằng chứng chưa gắn |
| VD-27 | Miền công ty `acme.vn`                                                                                                                                                                                                                                                   | (a) `accountIdentifier = "a@gmail.com"`; (b) `"  a.ceo@acme.vn "` | (a) 422 `ROLE_RIGHT.PERSONAL_ACCOUNT`, không Assignment; (b) 201, `account_identifier = 'a.ceo@acme.vn'` (đã trim)                                               |
| VD-28 | (a) dòng K2 `FIXED` còn ghế của ứng dụng `RETIRED`; (b) lô K4 `ACCOUNT` của ứng dụng `RETIRED`                                                                                                                                                                           | `POST`                                                            | 409 `ROLE_RIGHT.SOURCE_NOT_POOL` `reason APPLICATION_RETIRED` cả hai                                                                                             |
| VD-9b | IT Y không phụ trách **lô** K4; tệp do Y tải                                                                                                                                                                                                                             | Y `POST` K4                                                       | 403 `AUTHORIZATION.FORBIDDEN`; key vẫn `IN_STORE`; tệp Y chưa gắn                                                                                                |

Ghi chú fixture: VD-26 (b) dựng bằng luồng nghỉ việc có sẵn hoặc fixture SQL đặt cờ chặn mà `isAccessBlocked` đọc — coder chọn cách đã có trong `test/support` và ghi tên helper vào PROGRESS.

### 16.6. Đột biến mới (chạy máy, Postgres 17 cô lập)

| MUT    | Đột biến                             | VD phải đỏ        |
| ------ | ------------------------------------ | ----------------- |
| MUT-12 | Bỏ bước 3b (không kiểm người nhận)   | VD-26 (cả bốn ca) |
| MUT-13 | Bỏ kiểm `isCompanyAccount` ở bước 4b | VD-27 (a)         |
| MUT-14 | Bỏ kiểm IT phụ trách lô K4           | VD-9b             |

### 16.7. Bổ sung test (không đổi kỳ vọng VD cũ)

- VD-1: thêm assertion `after` của audit `ROLE_RIGHT.GRANTED` có `assignmentId`, `source` (`kind` + id nguồn), `planId`, `beneficiaryEmployeeId` (§3.1 bước 11).
- `role-right-migration.integration-spec.ts`: thêm ca CHECK âm `role_right = true` với `kind = 'SERVICE'` bị chặn.
- `test/http/licensing/role-right.http-spec.ts`: thêm ca thiếu `source` và ca `evidenceDocumentIds` 4 phần tử ⟹ 422 `VALIDATION_ERROR` (§9).
- Sinh lại `openapi.json` (mã + `reason` mới, ví dụ lỗi); số operation vẫn `N + 2` = 511.

### 16.8. Không làm trong 0.9

- "Không biết số ghế" vẫn map `NO_FREE_SEAT` (mapper dùng chung có từ trước) — ghi backlog.
- Không thêm index cho `role_right_origin_id`, `role_right_lot_id`.
- Vận hành: không release `dev` → `main` và không ghi gia hạn thật trong khoảng P1 đã merge mà P2 chưa merge (carry chưa chép cờ — T4).

### 16.9. Sửa sau readiness 0.9 (`egm/17`; thắng §16.1–§16.8)

- **Hàm từ chối dùng chung (Blocker 1):** chuyển nguyên hàm thuần `beneficiaryGrantRefusal` từ `licensing/provisioning/tasks/provisioning-grant.policy.ts` sang `licensing/assignment/assignment.policy.ts` (không đổi thân hàm), sửa import ở `provisioning-holder.service.ts`, `provisioning-grant.policy.spec.ts` (chuyển ca test sang `assignment.policy.spec.ts` hoặc giữ spec cũ import từ chỗ mới) và mọi chỗ import khác (`git grep beneficiaryGrantRefusal`). Lý do: rule `group-is-private` cấm `role-right` import nhóm `provisioning/tasks`.
- **Một ngày nghiệp vụ (Blocker 2):** bước 3b **không** gọi `isAccessBlocked`; dùng `IdentityAccessApi.findDepartureBlock(employeeId, tx)` và coi là bị chặn khi có bản ghi và `blockedFrom <= hôm nay`, với đúng "hôm nay" mà luồng ghi đã lấy (một lần đọc dùng cho 3b, 4, 4b). Chỉ đọc block khi `status = 'ACTIVE'`; đọc sau khóa `employees` (bước 2) và `app_users` (bước 3). Lượt đọc không khóa — thứ tự khóa §8 không đổi.
- **VD-26 (Major 1):** (a) `status = 'TERMINATED'` (enum `EmployeeStatus`; `LEFT` chỉ là `reason`), grant `SPENDING_APPROVER` vẫn hiệu lực; (b) giữ `ACTIVE`, chèn fixture `employee_access_blocks` với `blocked_from` = hôm nay của test, `cause = 'DEPARTURE_BLOCK_NOW'`, `source_case_id = NULL`. Mỗi ca dùng người và nguồn riêng.
- **Email fixture (Major 2):** trong `role-right.integration-spec.ts` và `role-right-concurrency.integration-spec.ts`, đổi `accountIdentifier` mặc định của helper `post` sang địa chỉ ngẫu nhiên `@acme.vn` (miền công ty của fixture `h.person`), thêm tùy chọn `accountIdentifier`; VD-27 (b) truyền nguyên `"  a.ceo@acme.vn "` và kiểm cột `account_identifier` đã trim. Không đổi kỳ vọng VD cũ (đổi dữ liệu mặc định để qua bước 4b mới — ghi lý do trong thân commit `SPEC 0.9 §16.9`).
- **MUT (Major 3):** mỗi MUT ghi kết quả **bản chuẩn và bản đột biến trên cùng fixture**: MUT-12 bỏ riêng nhánh từ chối 3b ⟹ bốn ca VD-26 thành 201; MUT-13 bỏ riêng `isCompanyAccount` (giữ trim) ⟹ VD-27 (a) thành 201; MUT-14 bỏ riêng kiểm IT phụ trách lô ⟹ VD-9b thành 201 và key `ASSIGNED` (fixture VD-9b: lô `STOCK`, plan K4 `ACCOUNT`, ứng dụng `APPROVED`, một key khả dụng, tệp do Y tải). Đỏ vì `NO_FREE_KEY` / `EVIDENCE_INVALID` không tính.
- **OpenAPI (Major 4):** sửa `role-right.errors.ts`, `role-right.http-errors.ts`, danh sách ví dụ 422 trong `role-right.controller.ts` (thêm `BENEFICIARY_NOT_ELIGIBLE`, `PERSONAL_ACCOUNT`), hai mã 422 trong `test/support/openapi-example-route-codes-licensing.ts`. 409 `SOURCE_NOT_POOL` giữ **một** ví dụ (không thêm ví dụ thứ hai cùng mã). Sinh lại `openapi.json` (511 operation); chạy `pnpm test:http -- test/http/platform/openapi-response-examples.http-spec.ts` và `test/http/licensing/role-right.http-spec.ts`.
- **Thứ tự ưu tiên (Minor):** DTO/guard trước giao dịch; nguồn không thấy ⟹ người không thấy ⟹ sai vai ⟹ 3b ⟹ ngày quá khứ ⟹ 4b ⟹ bằng chứng ⟹ kiểm nguồn dưới khóa. K2: `LINE_NOT_SERVING` ⟹ `FORBIDDEN` ⟹ `APPLICATION_RETIRED` ⟹ `MEMBER_COUNTED` …; K4: `FORBIDDEN` ⟹ `APPLICATION_RETIRED` ⟹ `NOT_ACCOUNT_KEY` ⟹ … . VD-7 (b) (plan `DEVICE_KEY`, ứng dụng `APPROVED`) giữ kỳ vọng `NOT_ACCOUNT_KEY`. VD-28 dựng nguồn xong rồi mới đặt `catalog_status = 'RETIRED'` + `retired_at`.
- **Kiểu (Minor):** `EmployeeRecord` import từ `organization/public/organization.types.ts`.
- **CHECK `SERVICE` (Minor):** fixture thỏa các CHECK cũ của hàng `SERVICE` (`reason`, `cost_center_id`…) rồi assert SQLSTATE `23514` với `constraint = 'license_assignments_role_right_shape'`.
- **VD-26 / MUT-12 — người giữ vai duy nhất (readiness lượt 2, `egm/18`):** mỗi tổ chức chỉ có **một** grant `SPENDING_APPROVER` (unique index). Bốn ca VD-26 dùng **chính người giữ vai của suite** (`P1-APPROVER`), mỗi ca một nguồn riêng; trước ca đặt trạng thái cần thử (`status = 'TERMINATED'` / dòng `employee_access_blocks` / `hire_date` ngày mai / `employment_type = 'CONTRACTOR'` + `contract_end_date` hôm qua) và **khôi phục trong `finally`** (xóa dòng block, trả `status`, `hire_date`, `employment_type`, `contract_end_date` cũ). Không tạo người giữ vai thứ hai.
- **Ví dụ 409 duy nhất của `SOURCE_NOT_POOL`** trong `role-right.http-errors.ts` đổi sang `reason = 'APPLICATION_RETIRED'` (thay `LINE_NOT_SERVING`).

## 17. Sửa 1.0 sau review P2 — thôi vai lần nữa (20/12/2026, `D20-2`; thắng §3.5, §11.5 ở các điểm dưới)

**Vấn đề.** Người duyệt chi thôi vai, job mở `ROLE_ENDED`; người đó được cấp lại vai, IT đóng lỗi tác vụ; sau này thôi vai lần nữa thì job không mở thu hồi, vì tác vụ `CLOSED_FAILED` cũ vẫn chặn. Ghế giữ mãi, kho vẫn chịu tiền.

**Luật.** Một lần IT đóng lỗi chỉ có giá trị cho lần thôi vai **trước đó**. Lần thôi vai xảy ra từ lúc đóng trở đi ⟹ mở tác vụ mới. Thứ tự tính theo **mốc thời gian đã lưu** (`role_grants.revoked_at` so với `provisioning_tasks.closed_at`), không theo thứ tự ghi xuống DB; hai mốc **bằng nhau** ⟹ mở (thừa một tác vụ tốt hơn giữ ghế mãi).

1. **`IdentityAccessApi.lastSpendingApproverEndedAt(tx, employeeId): Promise<Date | null>`** (mới; đi theo đường `AccountRecordService` → `RoleGrantService` → `RoleGrantRepo`): `revoked_at` lớn nhất trong `role_grants` vai `SPENDING_APPROVER` của tài khoản thuộc nhân viên đó; không có ⟹ `null`. Đọc trong `tx`, sau `lockSpendingApproverAmong`. Không khóa thêm.
2. **`OpenRevocationInput.reopenFailedClosedUntil?: Date | null`** (mới, tùy chọn): chỉ có nghĩa khi `noReopenAfterFailure: true`. Vắng hoặc `null` ⟹ như hiện có.
3. **`RevocationReadRepo.findClosedFailedRevocationFor`** trả thêm `closedAt` (giữ sắp `closedAt` giảm dần: lần đóng lỗi **mới nhất**).
4. **Cổng `RevocationOpeningQuery.lock`**: sau khi đã khóa và không có tác vụ sống, tìm được tác vụ đóng lỗi thì trả `existing` như cũ, **trừ khi** `reopenFailedClosedUntil` có giá trị và `failed.closedAt <= reopenFailedClosedUntil` ⟹ đi tiếp nhánh `pending` (mở tác vụ mới). So sánh nằm **sau khóa**, nên hai lượt quét cùng lúc chỉ mở một tác vụ, kể cả khi IT đóng lỗi xen giữa. Tác vụ sống luôn được ưu tiên như cũ. Nguồn khác không truyền trường này, hành vi không đổi.
5. **`AssignmentRepo.openRoleRights`**: bỏ vế loại theo `CLOSED_FAILED`; chỉ loại hàng có tác vụ sống `L` mang lý do `ROLE_ENDED` còn đứng (`reference_id` = id hàng). Hàng chỉ có tác vụ đóng lỗi **là** ứng viên; cổng quyết.
6. **`RoleRightEndService`**: sau khi xác nhận không còn giữ vai, đọc `lastSpendingApproverEndedAt` rồi gọi `RevocationService.open` như §3.5, vẫn `noReopenAfterFailure: true`, thêm `reopenFailedClosedUntil`.
7. **Phạm vi theo hàng** (như §3.5 đang có): lần đóng lỗi gắn với **hàng**, không với chuỗi. Gia hạn tạo hàng kỳ mới ⟹ hàng đó được mở thu hồi riêng.
8. Không đổi: `referenceKind`/`referenceId`, thứ tự khóa, hạn, migration, hợp đồng API. E4 (`D16-AJ`) giữ: cấp lại vai không tự rút tác vụ đang mở.

**Đổi kỳ vọng VD-25 (a)** (`SPEC §17`): `openRoleRights` ở ca (a) nay **trả** hàng của A. Kỳ vọng còn lại giữ nguyên: `sweep` không thêm tác vụ, không thêm lý do. Fixture: `revoked_at` của A phải **trước** `closed_at` của tác vụ đóng lỗi.

| VD                  | Cho                                                                                                       | Khi                                                                                                                     | Thì                                                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-29               | A giữ quyền theo vai K2; thôi vai ⟹ `sweep` mở T1; A được cấp lại vai; IT đóng lỗi T1; A thôi vai lần nữa | `sweep` hai lần                                                                                                         | Lần 1: tác vụ `REVOKE` mới T2 nguồn `ROLE_ENDED`, hạn `REVOCATION_DUE_WORKING_DAYS`; T1 giữ `CLOSED_FAILED`, lý do không đổi. Lần 2: không thêm gì |
| VD-29b              | A thôi vai ⟹ T1; IT đóng lỗi T1; A vẫn không giữ vai                                                      | `sweep`                                                                                                                 | Không tác vụ / lý do mới                                                                                                                           |
| VD-29c              | Tiếp VD-29 (T2 đã có): IT đóng lỗi T2, A vẫn không giữ vai                                                | `sweep`                                                                                                                 | Không tác vụ / lý do mới                                                                                                                           |
| VD-29d              | Như VD-29 nhưng dừng sau khi đóng lỗi T1, A **đang giữ** vai                                              | `sweep`                                                                                                                 | Không tác vụ mới                                                                                                                                   |
| VD-29e (unit, cổng) | Không tác vụ sống, có tác vụ đóng lỗi `closedAt = t`                                                      | `lock` với `noReopenAfterFailure: true` và `reopenFailedClosedUntil` lần lượt vắng, `null`, `t − 1 ms`, `t`, `t + 1 ms` | `existing`, `existing`, `existing`, `pending`, `pending`                                                                                           |
| VD-29f (unit, cổng) | Có tác vụ sống nguồn khác và tác vụ đóng lỗi `closedAt = t`                                               | `lock` với `noReopenAfterFailure: true`, `reopenFailedClosedUntil = t − 1 ms`                                           | `pending` kèm tác vụ sống đó (thêm lý do, không mở tác vụ mới) — tác vụ sống xét trước lần đóng lỗi                                                |
| VD-29g              | Như VD-29, sau khi A thôi vai lần nữa                                                                     | Hai `sweep` chạy song song (`Promise.all`)                                                                              | Đúng một tác vụ `REVOKE` sống (T2) với một lý do `ROLE_ENDED`                                                                                      |
| VD-29h              | T1 trên hàng kỳ P1 đã `CLOSED_FAILED`, A vẫn không giữ vai; ghi gia hạn sang kỳ P2 (ngày như VD-23)       | `sweep`                                                                                                                 | Hàng P2 có tác vụ `ROLE_ENDED` riêng; hàng P1 không có tác vụ / lý do mới (§17 mục 7)                                                              |

VD-29 đỏ trên mã cũ ở assertion "có T2". VD-29b, VD-29d xanh sẵn trên mã cũ: chúng giữ hành vi, không phải bước đỏ.

| MUT    | Đột biến                                       | VD phải đỏ      |
| ------ | ---------------------------------------------- | --------------- |
| MUT-18 | Service không truyền `reopenFailedClosedUntil` | VD-29           |
| MUT-19 | Cổng bỏ so thời gian (có trường là mở)         | VD-29b, VD-29e  |
| MUT-20 | `<=` thành `<`                                 | VD-29e (ca `t`) |

**Dựng VD-29 → VD-29d, VD-29g, VD-29h** ở tệp mới `test/integration/licensing/role-right-end-again.integration-spec.ts`: đổi vai bằng `PUT /api/v1/app-users/{id}/role`; đóng lỗi bằng chuỗi HTTP nhận việc → báo lỗi → đóng lỗi (`h.claim`, `h.fail`, `h.closeFailed`); không sửa bằng SQL. Trước mỗi `sweep` quyết định, assert thứ tự `revoked_at` và `closed_at` đã lưu. Đồng hồ ứng dụng là đồng hồ thật, các bước là các request nối tiếp.

## 18. Sửa 1.1 — test vùng thu hồi sau review `fix/d3b-role-right-end` (21/12/2026; chỉ thêm test, không đổi hành vi)

Review `review/REVIEW-D3B-ROLE-RIGHT-END-2026-12-21.md` chạy đột biến thấy 4 đột biến sống trên đường thu hồi (code đúng). Bảng dưới là **hành vi đã có** (§3.5, §17) viết thành ví dụ; không luật mới. Dựng bằng HTTP như VD-29; chỉ VD-32, VD-33 chèn lý do bằng SQL như VD-25.

| VD    | Cho                                                                                                                                                                                                                    | Khi                                                                                                                                                     | Thì                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-30 | A từng giữ `SPENDING_APPROVER`, có 1 quyền theo vai K2 và 1 ghế `PERSONAL` thường (không `role_right`); B **chưa từng** giữ vai, có 1 ghế `PERSONAL` thường; A đã thôi vai                                             | `openRoleRights(null, 200)` rồi `sweep`                                                                                                                 | Ứng viên chỉ có hàng quyền theo vai của A; sau `sweep`: đúng 1 tác vụ `REVOKE` nguồn `ROLE_ENDED` trên hàng đó; ghế thường của A và của B **không** có tác vụ / lý do nào |
| VD-31 | A thôi vai ⟹ `sweep` mở T1; IT đóng lỗi T1; **sau đó** A đổi từ `EMPLOYEE` sang một vai khác `SPENDING_APPROVER` mà fixture cho phép (vd. `IT_ADMIN`)                                                                  | Trước `sweep` assert: `max(revoked_at)` của vai `SPENDING_APPROVER` < `closed_at` của T1, và `max(revoked_at)` mọi vai của A ≥ `closed_at`; rồi `sweep` | Không tác vụ / lý do mới (mốc chỉ tính vai `SPENDING_APPROVER`)                                                                                                           |
| VD-32 | Hàng X (quyền theo vai của A, A đã thôi vai, `revoked_at` < `closed_at`): một tác vụ `DEPARTURE` của X đã `CLOSED_FAILED` mang lý do `ROLE_ENDED` còn đứng nhưng `reference_id` là **id khác** X; không có tác vụ sống | `sweep`                                                                                                                                                 | Mở **mới** một tác vụ `REVOKE` nguồn `ROLE_ENDED`, lý do `reference_id` = X (lần đóng lỗi kia không phải của `(ROLE_ENDED, X)`)                                           |
| VD-33 | Như VD-32 nhưng lý do `ROLE_ENDED` trỏ đúng X và **đã rút** (`withdrawn_at` có giá trị)                                                                                                                                | `sweep`                                                                                                                                                 | Như VD-32: mở mới một tác vụ `ROLE_ENDED` cho X. Nếu ràng buộc DB không cho dựng dữ liệu này ⟹ ghi GAP, bỏ VD-33 và MUT-24                                                |
| VD-34 | A thôi vai ⟹ T1; IT đóng lỗi T1; A được cấp lại vai rồi thôi vai lần 2 (`revoked_at` ≥ `closed_at`); A **được cấp lại vai lần nữa** trước `sweep`                                                                      | `sweep`                                                                                                                                                 | Không tác vụ mới (người đang giữ vai thì không thu hồi, dù mốc thời gian cho phép mở)                                                                                     |

| MUT    | Đột biến                                                                                          | Test phải đỏ            |
| ------ | ------------------------------------------------------------------------------------------------- | ----------------------- |
| MUT-21 | `AssignmentRepo.openRoleRights` bỏ `seat.role_right AND`                                          | VD-30                   |
| MUT-22 | `RoleGrantRepo.lastSpendingApproverEndedAt` bỏ `role: 'SPENDING_APPROVER'`                        | VD-31                   |
| MUT-23 | `RevocationReadRepo.findClosedFailedRevocationFor` bỏ `referenceId` trong `reasons.some`          | VD-32                   |
| MUT-24 | Như trên nhưng bỏ `withdrawnAt: null`                                                             | VD-33                   |
| MUT-25 | `RoleRightEndService` bỏ dòng `if (await this.identity.lockSpendingApproverAmong(...)) return 0;` | VD-34 (và VD-20 sẵn có) |

## 10. Lịch sử

- 1.1 (21/12/2026): §18 — VD-30 → VD-34, MUT-21 → MUT-25 (chỉ test, sau review `fix/d3b-role-right-end`).
- 0.9 (19/12/2026): §16 sau review P1: bước 3b người nhận còn được cấp (`BENEFICIARY_NOT_ELIGIBLE`), bước 4b tài khoản miền công ty + trim (`PERSONAL_ACCOUNT`), `APPLICATION_RETIRED` cho K2/K4; VD-26, VD-27, VD-28, VD-9b; MUT-12 → MUT-14; bổ sung test audit, CHECK `kind`, HTTP; §16.9 sau readiness `egm/17` (hàm từ chối chuyển sang `assignment.policy.ts`, `findDepartureBlock` + một ngày, enum `TERMINATED`, email fixture `@acme.vn`, MUT bản chuẩn/đột biến, OpenAPI).
- 0.1 (16/12/2026): bản nháp từ SPEC Đợt 3 R8.
- 0.2 (16/12/2026): sau EGM 7 vòng (`egm/01…07`): mở CHECK nguồn; thêm `role_right_origin_id`; bằng chứng gắn sớm với id sinh trước; K4 kiểm `keyBinding`, IT phụ trách trên bản đã khóa; K2 chặn thuê bao đang hủy; chặn `expectedEndDate` quá khứ; carry giữ `granted_on`; seat-tháng một đoạn không dựa placement; bảng mã lỗi; bảng tầng khóa và lịch 2 connection; E1–E6 (`D16-AJ`).
- 0.3 (16/12/2026): sau readiness `egm/08` và `D16-AL`: bắt `EvidenceFileInvalidError` (`reason` = `problem`), VD-9 dùng tệp của Y; `REVOCATION_SOURCES` + OpenAPI về M1; chi phí chuyển sang khoản _Quyền theo vai_ của dòng kho (bỏ seat-tháng cho ghế này, không đổi schema seat-tháng, bỏ khỏi dự báo phòng); carry **không** chép `granted_on`, `grantedOn` đọc từ hàng gốc; điều kiện loại ứng viên của job theo bảng lý do (VD-25); "hàng hiện tại của chuỗi" dùng chung cho danh sách và listener, VD-21 hai IT; lịch 2 connection bằng `holder` + trigger chỉ cho test (VD-13); FK `ON DELETE RESTRICT ON UPDATE CASCADE` hai phía; envelope `VALIDATION_ERROR`, mã đầy đủ bước 7; 25 VD / 10 MUT.
- 0.8 (17/12/2026): §15 sau readiness `egm/13`: so khóa advisory đủ `classid/objid/objsubid`; chữ ký helper nhận `testKey` và trả `waitsTestAdvisory`.
- 0.7 (17/12/2026): §14 sau readiness `egm/12`: câu poll xác nhận chờ đúng khóa advisory test; `path` lỗi là chuỗi.
- 0.6 (17/12/2026): §13 sau readiness `egm/11`: PID theo cạnh chờ trong cùng lượt poll, VD-13 advisory + hai workspace, `accountIdentifier` rỗng sau chuẩn hóa ⟹ 422.
- 0.5 (17/12/2026): §12 sau readiness `egm/10`: ba cột M2 giữ nội bộ, enum nguồn lên T2; helper cạnh chờ + một deadline; VD-24 (b) assert `3_100_000n`; VD-25 (b) nhánh `DEPARTURE` thật; bảng dependency T2; allowlist T2/T5 đúng tệp; Minor VD-24 (a).
- 0.4 (16/12/2026): §11 sau readiness `egm/09`: fixture `AssignmentRecord`; điểm lọc / cộng chi phí và hai nhánh tổng năm; VD-24 mốc 01/01/2027 + đối chứng dự báo, MUT-10 rõ, MUT-11 mới; helper chờ đúng khóa và lịch VD-13–16; VD-25 fixture `DEPARTURE`; T2 tách ba service; các Minor. 25 VD / 11 MUT.
