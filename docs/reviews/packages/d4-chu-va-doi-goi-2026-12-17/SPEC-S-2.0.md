# SPEC Đợt 4 — làn S: đổi gói tại chỗ trong cùng kỳ thuê bao (R9) — bản 2.0.12 — 22/12/2026

> - **Bản này thay toàn bộ phần làn S** của `SPEC.md` 1.5 (§0–§24) và của `PLAN.md` 1.4 ("Làn S", "Sửa 1.3", "Sửa 1.4", "Sửa 1.5"). Làn T đã merge (#281), không thuộc bản này. Không còn mục "sửa chồng": mỗi luật chỉ ghi một lần, ở đây. `SPEC.md` 1.5 và các `egm/` cũ là **lịch sử**, chỉ dùng để truy nguồn quyết định.
> - **Thẩm quyền:** `QĐ` → BRD → SPEC này → prompt. Quyết định nghiệp vụ không đổi so với 1.5: `D16-AW`, `D16-AY` (D4-11 → D4-19), `D16-AZ` (E1–E5), `D16-BA` (D4-20), `D17-B`, `D17-C`, `D18-AI` → `D18-AL`. Bảng §13.
> - **Nền đã kiểm:** mã `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e` (`origin/dev` 21/12, sau #278–#282). Mốc `tệp:dòng` trong bản này là trên SHA đó; coder khớp theo **tệp + tên hàm/chuỗi** bằng `git grep` trên SHA bắt đầu, lệch ⟹ GAP (d).
> - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng lỗi): SPEC đọc được hai nghĩa ⟹ ghi GAP và dừng task đó (khối luật cứng ở prompt).
> - Readiness còn mở của 1.5 (`egm/29`) được xử lý ở: Critical 1 → §9 VD-32; Critical 2 → §5.3, §8; Critical 3 → §9 VD-30(c), VD-34; Required → §5.5 (`personalHoldingsIn`), §6 (mã lỗi, chuỗi), §11 (allowlist), §12 (mốc).

## 0. Thuật ngữ

| Từ / ký hiệu | Nghĩa |
| --- | --- |
| K2 | Loại cấp phát `provisioning_type = 'K2'`: seat lấy từ một dòng của kỳ thuê bao có kho. Chỉ K2 dùng đổi tại chỗ. |
| Kỳ `S` | Một hàng `subscriptions` (một kỳ thuê bao). Gia hạn tạo kỳ sau và chép quyền sang (`RENEWAL_CARRY`). Khác năm ngân sách. |
| Dòng | Một hàng `subscription_lines`: một gói trong kỳ `S`. Ví dụ `D-Collab`, `D-Full`. |
| Đổi gói | Request `GRANT` cá nhân có `switchFromAssignmentId` (`QĐ-127b`). |
| **`L`** | Quyền cũ. Lúc mở tác vụ: id = `RevocationViewService.liveSuccessorOf(tx, switchFromAssignmentId, employeeId)` (id hàng sâu nhất còn `valid_until IS NULL` của chuỗi, hoặc `null`). Id này ghi vào cột `switch_source_assignment_id` của `N`. |
| **`N`** | Quyền mới, ghi lúc **mở** tác vụ cấp (như mọi lần cấp), `granted_on` rỗng tới khi hoàn tất. Đổi tại chỗ: `N.switch_source_assignment_id = L.id`. |
| **`N` đang chờ** | `switch_source_assignment_id IS NOT NULL AND granted_on IS NULL AND valid_until IS NULL`. |
| Đổi tại chỗ | Gói mới nằm trên **cùng kỳ `S`** với `L` (dòng khác). Đổi xảy ra **lúc hoàn tất** tác vụ cấp. |
| Đổi khác kỳ | Gói mới ở kỳ khác: cấp xong mở thu hồi `L`, hạn ngày cấp + 2 ngày làm việc (`QĐ-127d`) — **giữ nguyên**. |
| Ngày bắt đầu hiệu lực | `granted_on ?? valid_from` của một hàng. |
| `REVOKE` sống của `L` | `provisioning_tasks` `kind = 'REVOKE'`, `assignment_id = L.id`, `status NOT IN ('CLOSED_FAILED','CANCELLED')` — predicate của `ProvisioningTaskRepo.hasLiveRevocation` (`provisioning-task.repo.ts:463`). |
| `completedOn` | Ngày nghiệp vụ của giao dịch hoàn tất, tính **một lần** ở đầu bước ghi (§5.2 bước 4). |
| Chuỗi nguồn | `RightChain` của `L` (`licensing.types.ts:517`): `grantRequestId` (Request của tác vụ `GRANT` hoàn tất gần nhất trong chuỗi — `assignment-chain.repo.ts` `grantOfChain`; gọi tắt "Request cấp") và `chainAssignmentIds` (các hàng tổ tiên của `L`, gồm `L`, truy ngược theo `predecessor_id` không giới hạn độ sâu). Cả hai không đổi khi `L` còn mở. |
| **Phạm vi tiền của `L`** | Tập id Request = khóa của `SeatReleaseRepo.coverageOf(tx, inPlaceCoverageInput(source))` (§5.4), hợp với id Request của `N`. Một hàm dựng đầu vào dùng chung cho khóa (§5.3) và hoàn tiền (§5.4). |
| Tầng khóa | Theo `docs/rules/database-business.md` "Thứ tự khóa chuẩn": `1` employees · `3a` tác vụ cấp · `3b` tác vụ thu hồi · `3c` tệp bằng chứng · `4` access_requests · `6` subscriptions · `6c` subscription_lines · `7` plans · `8` license_assignments · `9` budget_commitments · `9b` budget_commitment_months. |
| Mức test | `U` unit · `I` integration (DB thật, route thật hoặc service thật) · `2C` integration hai kết nối · `D` SQL trực tiếp. |
| SQLSTATE | `23P01` EXCLUDE · `23505` unique · `23514` CHECK / sức chứa · `55000` guard bất biến. |

## 1. Mục tiêu và phạm vi

**Vì sao.** Đổi gói sang gói khác **cùng kỳ** hiện bị chặn 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (`ProvisioningReplacementService.assertNotSameSwitchSubscriptionForClaim`, `provisioning-replacement.service.ts:21`, gọi ở `provisioning-grant-writer.service.ts:109`), vì hai EXCLUDE (`license_assignments_personal_no_overlap`, `license_assignments_identifier_no_overlap`, bản `20261113000600_licensing_machine_account_flag/migration.sql:34–54`) cấm hai quyền trùng ngày cùng người / cùng tài khoản trên một kỳ. Nghiệp vụ cần đổi loại seat trong cùng thuê bao (BACKLOG 108, `QĐ-127e`).

**Ví dụ một câu.** E giữ "Figma Org – Collab" từ 01/12; ngày 17/12 IT mở tác vụ đổi sang "Org – Full" (cùng kỳ) ⟹ dòng Full bớt 1 seat trống từ 17/12, E vẫn dùng Collab. Ngày 20/12 IT đổi xong trên Figma và hoàn tất ⟹ Collab của E kết thúc 20/12 (tính tiền 01–19/12), Full tính từ 20/12, dòng Collab thêm 1 seat trống từ 20/12, ngân sách gói Collab còn giữ cho 20–31/12 được trả lại.

**Trong phạm vi:** migration cột `switch_source_assignment_id`; mở tác vụ đổi tại chỗ; hoàn tất đổi tại chỗ; hoàn cam kết gói cũ; `N` đang chờ trong các đường đọc; cấp chen (E3) ở cấp K2 thường và cấp quyền theo vai; cờ tài khoản máy trên `N`; hiển thị; mã lỗi; khôi phục deploy.

**Ngoài phạm vi:** đổi khác kỳ (giữ nguyên); kỳ đếm `MEMBERS` (từ chối); K1, K4, K5; thông báo mới (D4-15); luồng thất bại / hủy (không đổi code, §5.6); làn T.

**Không đổi luật nghiệp vụ** so với SPEC 1.5. Bản 2.0 chỉ gộp, sửa các điểm kỹ thuật `egm/29` còn mở, và ghim chi tiết thực thi.

## 2. Hiện trạng đã kiểm trên `8e28d5dc8`

- **Mở tác vụ cấp:** `ProvisioningGrantWriter.write` (`provisioning-grant-writer.service.ts:50–96`): nhân viên `FOR SHARE` → claim Request (`claimForGrant`: khóa Request, sang `EXECUTING`) → khóa đích (kỳ → dòng → plan) → giữ seat (`reserveSeat`) → tạo Assignment (`createGrantAssignment`, `effectiveFrom = today`, `valid_from_basis = ACTUAL`) → `insertAndClaim` (chèn tác vụ cấp rồi nhận, `IN_PROGRESS`; `provisioning-grant-task.service.ts:40,60`).
- **Hoàn tất:** `ProvisioningService.complete` (`provisioning.service.ts:165+`) → `frame.work` với `beforeLock = ProvisioningHolderService.lockPlanSwitchSource` (`provisioning-holder.service.ts:53`: nhân viên `FOR SHARE` → khóa `REVOKE` sống của quyền nguồn) → khóa tác vụ (3a) → authorization, kiểm tác vụ → `ProvisioningGrantCompletion.write` (`provisioning-grant-completion.service.ts`): gắn bằng chứng (3c) → `markCompleted` → `completedOn = organizationReads.businessToday(now, tx)` → khóa key K4 → `recordGranted` → `notifyGrantedOutcome` → `gate.reportOutcome` (Requests: `AccessRequestGrantGate`, khóa Request `RQ-B` bằng `repo.lockById`, rồi `seats.afterGrant` — khoản `LATE_GRANT` — rồi `settlement.settleOutcomeEffects` → `PlanSwitchRevocationService.afterGrantCompleted`).
- `ProvisioningGrantCompletion` và `AccessRequestGrantGate` đều có **8 dependency** (trần `eslint.config.mjs`).
- **Guard bất biến:** bản mới nhất ở M2 `20261231010500_licensing_role_right_flag/migration.sql` (từ dòng 35; có ba cột `role_right*`). `valid_from` không đổi được, `granted_on` ghi một lần.
- **Sức chứa:** trigger `license_assignment_check_capacity` (`20261203000200_w3_license_lots/migration.sql:321+`) đếm mọi hàng cùng `(subscription_id, plan_id)` có `valid_from ≤ ngày < valid_until`, không xét `granted_on` ⟹ `N` giữ một seat dòng đích từ ngày mở. Hàng thất bại / hủy có `valid_until = valid_from` ⟹ không chiếm ngày nào.
- **Tiền seat-tháng:** `seatHeldRange` tính từ `granted_on ?? valid_from` và đã bỏ hàng Request chưa cấp (`assignment-seat-month.repo.ts:149`) ⟹ `N` chỉ tốn tiền từ `completedOn`.
- **Hoàn cam kết khi thu hồi:** `SeatReleaseService.afterRevocation` (`seat-release.service.ts:57–86`): `coverageOf({ requestIds: [grantRequestId], assignmentIds: chainAssignmentIds, grant })` → `give` (khóa cam kết qua `BudgetsApi.lockSeatCommitments`, năm hiện tại = `fiscalYearOf(businessToday(now))`). `coverageOf` (`seat-release.repo.ts:68–88`) trả Request gốc **và** mọi Request gia hạn mà `access_request_renewals.assignment_id` hoặc `successor_assignment_id` thuộc chuỗi.
- **Khóa cam kết:** `CommitmentRepo.lockSeatCommitmentsWithIds` (`commitment.repo.ts:159`) (`:147,159`) khóa **mọi** hàng cam kết của các Request theo `(requestId, year)` trước (lọc `HELD` và năm sau khi khóa), rồi `CommitmentService.lockSeatCommitments` (`commitment.service.ts:157`) mới khóa lát tháng (9b) của từng hàng đã chọn — hai pha. Mọi caller hiện có (thu hồi, điều chuyển, cấp muộn) đi qua cùng hàm này.
- **Tạo Request gia hạn** khóa Assignment trước khi chèn (`RenewalSeatFactsService.lockedFactsOf`, `renewal-seat-facts.service.ts:54`, `getAssignmentFacts(..., { lock: true })`).
- **Cấp quyền theo vai:** `RoleRightGrantService.grant` (`role-right-grant.service.ts`): khóa người nhận (`employees FOR UPDATE`, rồi `lockSpendingApproverAmong`: người nhận phải đang giữ `SPENDING_APPROVER`) → bằng chứng → `sources.lock` (khóa đích) → `personalOfPlan` ⟹ `ALREADY_HELD` → `insert` (lỗi `OVERLAP` / `IDENTIFIER_IN_USE` của EXCLUDE ánh xạ thành `ROLE_RIGHT.ALREADY_HELD` / `ROLE_RIGHT.IDENTIFIER_IN_USE`, `role-right.http-errors.ts:57–60`).
- **Gán vai Người duyệt chi** bị từ chối khi người đó còn Request mở mà họ là người gửi hoặc người hưởng (`SpendingApproverGrantService.check` → `APP_USER.SPENDING_APPROVER_HAS_OPEN_WORK`; `spending-approver-work.repo.ts` `sentBy`, `forPerson`). Người duyệt chi không được làm người gửi / người hưởng Request (`request-party.policy.ts`). Hệ quả: **một Người duyệt chi không thể có `N` đang chờ của chính mình** qua luồng nghiệp vụ (§9 VD-32(b)).
- **Lô cam kết đầu năm:** `YearStartCommitmentsBatchService.commitBatch(tx, pass, afterId)` (`year-start-commitments-batch.service.ts:133`): `lockBatch` khóa Request `FOR UPDATE` theo id tăng sau `afterId` (`year-start-commitments.repo.ts:181`) → đọc ghế (không khóa) → `BudgetsApi.holdYearStart` ghi cam kết.
- **Đồng hồ nghiệp vụ trong test:** `pretendBusinessToday` (`test/support/pretend-today.ts`) spy `OrganizationContextService.businessToday` và trả **một ngày cố định cho mọi lời gọi**. Listener lấy `now = new Date()` (`access-request-grant.listener.ts:109`).
- **Timeout DB trong test:** `DB_LOCK_TIMEOUT_MS = 3000`, `DB_STATEMENT_TIMEOUT_MS = 5000`, `DB_TRANSACTION_TIMEOUT_MS = 10000` (`test/support/test-config.ts:13–15`).
- **Lỗi tạm thời:** `TransientDatabaseError` (`transaction-runner.ts:18`) ⟹ HTTP 503 `SERVICE_UNAVAILABLE` (`service-unavailable.ts`); `TransactionRunner.run` chạy **một lượt**, không tự thử lại.
- Các cổng đã có giữ nguyên: `RevocationOpeningQuery.lock` (`provisioning-revocation-opening-query.service.ts:29–49`, nhánh `CLOSED_FAILED` của #282), `RoleRightEndService`, `AssignmentRepo.openRoleRights`, `currentOfRoleRightChain`, `listRoleRights`.

## 3. Migration (S1)

Tên: **`20261231010600_licensing_in_place_plan_switch`** (sau M2 `20261231010500_licensing_role_right_flag`). **Viết SQL trực tiếp** vào `prisma/migrations/20261231010600_licensing_in_place_plan_switch/migration.sql`; skill `create-migration` chỉ làm checklist, **không** chạy `pnpm db:migrate:dev`. Một giao dịch: `BEGIN` → `SET LOCAL lock_timeout = '5s'` → toàn bộ DDL → `COMMIT`.

1. `ALTER TABLE license_assignments ADD COLUMN switch_source_assignment_id uuid NULL`; FK `license_assignments_switch_source_assignment_id_fkey REFERENCES license_assignments(id) ON DELETE RESTRICT ON UPDATE CASCADE`; chỉ mục `license_assignments_switch_source_assignment_id_idx`.
2. `CHECK license_assignments_switch_source_check`: `switch_source_assignment_id IS NULL OR (kind = 'PERSONAL' AND source = 'REQUEST' AND subscription_id IS NOT NULL AND switch_source_assignment_id <> id AND (granted_on IS NULL OR granted_on >= valid_from) AND (granted_on IS NULL OR valid_until IS NULL OR valid_until >= granted_on))`.
3. Chỉ mục duy nhất `license_assignments_one_pending_switch` trên `(switch_source_assignment_id)` `WHERE switch_source_assignment_id IS NOT NULL AND granted_on IS NULL AND valid_until IS NULL`.
4. `CREATE OR REPLACE FUNCTION license_assignment_reject_change()`: chép **nguyên văn bản M2** (`20261231010500`), chỉ thêm `switch_source_assignment_id` vào bộ cột bất biến; giữ ba trường `role_right*` và mọi nhánh khác.
5. Dựng lại `license_assignments_personal_no_overlap` **rồi** `license_assignments_identifier_no_overlap` (giữ thứ tự tạo để mã lỗi không đổi), cùng tên, chép bản `20261113000600:34–54`, chỉ đổi hai chỗ:
   - khoảng ngày: `daterange(CASE WHEN switch_source_assignment_id IS NULL THEN valid_from ELSE granted_on END, valid_until, '[)')`;
   - điều kiện: thêm `AND (switch_source_assignment_id IS NULL OR granted_on IS NOT NULL)`; `identifier_no_overlap` chưa có điều kiện ⟹ `WHERE (switch_source_assignment_id IS NULL OR granted_on IS NOT NULL)`.
6. `prisma/models/licensing.prisma` model `LicenseAssignment`: `switchSourceAssignmentId String? @map("switch_source_assignment_id") @db.Uuid`, quan hệ tự trỏ hai đầu (`onDelete: Restrict, onUpdate: Cascade`), `@@index([switchSourceAssignmentId])`.
7. Bảng mới **`license_assignment_in_place_switches`** — dấu vết lưu bền của mỗi lần đổi tại chỗ đã hoàn tất (ca (i) §5.2), **chỉ chèn**: `grant_task_id uuid PRIMARY KEY REFERENCES provisioning_tasks(id) ON DELETE RESTRICT`, `organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT`, `source_assignment_id uuid NOT NULL REFERENCES license_assignments(id) ON DELETE RESTRICT`, `new_assignment_id uuid NOT NULL UNIQUE REFERENCES license_assignments(id) ON DELETE RESTRICT`, `ended_on date NOT NULL`, `created_at timestamptz NOT NULL DEFAULT now()`; chỉ mục `license_assignment_in_place_switches_org_ended_idx` trên `(organization_id, ended_on)`. Prisma model `LicenseAssignmentInPlaceSwitch` trong `prisma/models/licensing.prisma` (tên bảng `@@map`). Không có đường sửa / xóa trong mã. Khôi phục deploy: không thêm dạng dữ liệu riêng — mỗi hàng của bảng luôn đi cùng một hàng `switch_source_assignment_id IS NOT NULL` đã được đếm.
8. Không backfill. `AssignmentCarryRepo.carry` không đổi (hàng chép có cột `NULL`).

Kiểm: `pnpm exec prisma migrate deploy` + `pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` trên DB sạch (như `ci.yml:166–167`). PROGRESS có diff định nghĩa `license_assignment_reject_change()` (M2 ⟹ mới) và hai EXCLUDE cũ / mới.

**Khôi phục deploy:** dạng dữ liệu tên **`license-assignment-in-place-switch`**:

- `Dockerfile`: **thêm** (append) tên này vào ba nhãn runtime hiện có, không thay giá trị cũ.
- `src/modules/installation/public/recovery-target.policy.ts`: đăng ký dạng dữ liệu.
- `src/modules/installation/migration-preflight/migration-preflight.repo.ts`: `hasColumn('license_assignments', 'switch_source_assignment_id')` trước; cột chưa có ⟹ 0; có ⟹ đếm **mọi** hàng `switch_source_assignment_id IS NOT NULL`.
- Bốn ca phải kiểm (§9 VD-36): cột chưa có ⟹ count 0; có cột, chưa có hàng ⟹ image cũ `COMPATIBLE`; một hàng ⟹ image cũ `INCOMPATIBLE`, count 1; image có nhãn D4 ⟹ `COMPATIBLE`.
- `docs/guides/containers.md` (mục khôi phục tự động và làm tay): sau khi đã có hàng D4 chỉ khôi phục bằng image có nhãn `license-assignment-in-place-switch`.

## 4. Kiểu và wire (S1)

- `AssignmentRecord` (`licensing.types.ts:13`) thêm **hai** trường: `switchSourceAssignmentId: string | null` và `grantedOn: BusinessDate | null` (đọc từ cột `granted_on`). Mapper `assignment-record.mapper.ts`: thêm cả hai cột vào `RECORD_SELECT` (`:6`) và `toRecord` (`:35`), giữ ba trường `role_right*`. Chạy `pnpm prisma:generate` trước typecheck S1 (`be-quick-check` bắt đầu bằng typecheck).
- `AssignmentView = Omit<AssignmentRecord, 'switchSourceAssignmentId'> & { … }` (`licensing.types.ts:47`); `toAssignmentView` (`assignment.policy.ts`) bỏ trường **bằng phép biến đổi object thật** (`const { switchSourceAssignmentId: _omit, ...rest } = record`), vì `Omit` chỉ là kiểu và mapper đang spread cả record; `toAssignmentWire` (`assignment.mapper.ts:4`) nhận `AssignmentView` nên không thể lộ trường. Không wire nào trả `switchSourceAssignmentId`.
- Fixture dựng `AssignmentRecord` bằng literal phải thêm `switchSourceAssignmentId: null` **và** `grantedOn` (giá trị phù hợp fixture): `src/modules/licensing/assignment/assignment.policy.spec.ts`, `src/modules/licensing/machine-account/machine-account.policy.spec.ts`.
- `ProvisioningTaskRecord.assignment` thêm `switchSourceAssignmentId: string | null`: `ASSIGNMENT_SELECT` (`provisioning-task.types.ts:71`) và `toRecord` (`provisioning-task.types.ts:125`) — S2.

## 5. Luật làn S

### 5.1. Mở tác vụ cấp — khi nào là đổi tại chỗ (S2)

**Áp khi:** Request `GRANT`, ghế `PERSONAL`, có `switchFromAssignmentId`, và kỳ đích `target.subscriptionId` thuộc `forwardSubscriptionsHeldFrom(tx, switchFrom, employeeId, today)` — đúng chỗ hiện ném `SWITCH_SAME_SUBSCRIPTION`. Mọi ca khác giữ luồng hiện có (gồm đổi khác kỳ).

**Thứ tự trong `ProvisioningGrantWriter.write`:** khóa đích (kỳ → dòng → plan) → **phân loại** (đổi tại chỗ hay không). Chỉ ở **hai nhánh** — đổi tại chỗ, và mọi cấp ghế `PERSONAL` K2 khác (Request cá nhân **và** từng dòng Request nhóm — `groupAnswerFor` cũng trả `seat: 'PERSONAL'`, `grant.policy.ts:127–142`; cần E3) — dựng holder sớm: nếu đổi tại chỗ: 9 kiểm dưới đây **trên body gốc** → **dựng holder một lần** → E3 (§5.5) → `reserveSeat` → `createGrantAssignment` với chính holder đó → `insertAndClaim`; cấp `PERSONAL` K2 khác: dựng holder (`holderOf` hiện có) → E3 → `reserveSeat` → `createGrantAssignment` với holder đó → `insertAndClaim`. Mọi nhánh khác (K1, K4, K5, tài khoản dịch vụ) giữ **nguyên thứ tự hiện có** và thứ tự lỗi hiện có.

`lId = liveSuccessorOf(tx, switchFrom, employeeId)`; `L` đọc bằng `AssignmentRepo.find(lId, tx)` (không khóa). Kiểm theo thứ tự 1 → 9, điều đầu tiên sai quyết định mã; sai ⟹ 409, không ghi gì:

| # | Phải đúng | Nếu sai |
| --- | --- | --- |
| 1 | `target.provisioningType = 'K2'` | `SWITCH_SAME_SUBSCRIPTION` `reason = NOT_K2` |
| 2 | `lId ≠ null` và `L.subscriptionId = target.subscriptionId` | `SWITCH_SAME_SUBSCRIPTION` `reason = SOURCE_ON_OTHER_PERIOD` |
| 3 | Kỳ `S` chưa có kỳ sau ghi trước: `SubscriptionPeriodApi.getPeriods([S], tx)[0].renewedById` rỗng | `SWITCH_SAME_SUBSCRIPTION` `reason = NEXT_PERIOD_RECORDED` |
| 4 | `(L.grantedOn ?? L.effectiveFrom) < today` | `SWITCH_SAME_SUBSCRIPTION` `reason = SOURCE_NOT_STARTED` |
| 5 | `L.roleRight = false` | `SWITCH_SAME_SUBSCRIPTION` `reason = ROLE_RIGHT` |
| 6 | `L.isMachineAccount = false` | `SWITCH_SAME_SUBSCRIPTION` `reason = MACHINE_ACCOUNT` |
| 7 | `target.seatCounting = 'FIXED'` | `SWITCH_SAME_SUBSCRIPTION` `reason = MEMBERS_COUNTING` |
| 8 | Body **không có trường** `accountIdentifier`, hoặc `normalizeAccountIdentifier(body.accountIdentifier) = normalizeAccountIdentifier(L.accountIdentifier)`. Gửi `""` hay toàn khoảng trắng ⟹ so sau chuẩn hóa ⟹ khác | `SWITCH_SAME_SUBSCRIPTION` `reason = ACCOUNT_DIFFERS` |
| 9 | `ProvisioningTaskRepo.findLiveRevocationId(tx, L.id)` trả `null` | `SWITCH_SOURCE_BUSY` `reason = REVOCATION_OPEN`, `details.revocationTaskId` = id trả về |

- `findLiveRevocationId(tx, assignmentId): Promise<string | null>` (mới, `provisioning-task.repo.ts`): đọc **không khóa**, dùng chung predicate với `hasLiveRevocation` (tính cả `COMPLETED`); trả id nhỏ nhất.
- **Holder của đổi tại chỗ:** tái dùng `ProvisioningHolderService.personal` (`provisioning-holder.service.ts:123`) với đầu vào tài khoản kế thừa riêng: `accountIdentifier = L.accountIdentifier` (D4-19), **không** gọi `chooseAccount` (không kiểm lại miền công ty — D4-20, `D16-BA`), vẫn chạy mọi kiểm người hưởng còn lại của `ProvisioningHolderService.personal` (đã nghỉ, bị chặn, chưa bắt đầu, hết hợp đồng, IT tự cấp `selfExecuted`). Cấp thường giữ nguyên (`holderOf`, `chooseAccount` coi rỗng như vắng).
- `createFromRequest` ghi `switchSourceAssignmentId = L.id` vào `N`. Không khóa, không đổi `L`. Không thêm action audit.
- Lưới an toàn: lỗi trùng chỉ mục khi chèn `N` — `isUniqueViolation(error, 'license_assignments_one_pending_switch', 'switch_source_assignment_id')` (`unique-violation.ts:5`) ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = SWITCH_PENDING`, `revocationTaskId: null`; giao dịch rollback.
- `provisioning.dto.ts` mô tả `accountIdentifier`: "Bỏ trống: cấp thường dùng email công việc; đổi tại chỗ dùng tài khoản của quyền cũ. Gửi kèm khi đổi tại chỗ phải trùng tài khoản của quyền cũ; gửi chuỗi rỗng khi đổi tại chỗ bị từ chối."

### 5.2. Hoàn tất tác vụ cấp có `N.switch_source_assignment_id` (S2)

**Bước 1 — `beforeLock`:** với tác vụ có `task.assignment.switchSourceAssignmentId ≠ null`, `lockPlanSwitchSource` **chỉ** khóa nhân viên `FOR SHARE`, **không** khóa tác vụ `REVOKE` (tránh vòng chờ với lô thu hồi seat ít dùng). Đổi khác kỳ giữ hành vi hiện có.

**Bước 2 — authorization, kiểm tác vụ, khóa tác vụ (3a):** như hiện có. Actor ngoài phạm vi ⟹ 403 `PROVISIONING.NOT_IN_CHARGE`; tác vụ không có ⟹ 404 `PROVISIONING_TASK.NOT_FOUND`; cả hai **trước** mọi chi tiết R9 (VD-35).

**Bước 3 — trong `ProvisioningGrantCompletion.write`, sau gắn bằng chứng (3c), trước mọi khóa tầng 6:**

1. `source = await inPlace.readSource(tx, task)` — `RightChain` của `L` hoặc `null` (§5.7).
2. `source ≠ null` ⟹ thu hẹp `requestId: string = task.requestId` (`task.requestId` có kiểu `string | null`, `provisioning-task.types.ts:15`; `null` ⟹ lỗi nội bộ — tác vụ đổi gói luôn có Request), rồi `lockedRequestIds = await this.gate.get().lockForInPlaceCompletion(tx, { requestId, source })` (§5.3). `requestId` đã thu hẹp này được truyền tiếp vào `prepare` và `confirmInPlaceScope`.

Nhánh `EXTEND` (`provisioning-grant-completion.service.ts:78`) giữ nguyên, thoát trước bước 3.

**Bước 4 — chỉ khi `source ≠ null`:** `{ completedOn, inPlaceSwitch } = await inPlace.prepare(tx, actor, { task, now, organizationId, source, requestId })` với `source: RightChain`, `requestId: string` (đã thu hẹp ở bước 3), chạy ngay sau bước 3, **trước** `provisioningTypeOf` / checklist / `markCompleted`. Tác vụ **không có nguồn**: không gọi `prepare`; giữ nguyên thứ tự hiện có, lấy ngày ở **đúng vị trí cũ** (sau `markCompleted`, `:94`) bằng `completedOn = await inPlace.businessToday(now, tx)` (helper chuyển tiếp `OrganizationReadApi.businessToday`, vì `OrganizationReadApi` rời constructor của `ProvisioningGrantCompletion`). Trong `prepare`, đầu tiên `completedOn = await organizationReads.businessToday(now, tx)` (một lần), rồi:
- **Khóa (tầng 6 → 8):** `L = AssignmentRepo.find(source.assignmentId, tx)` (`null` ⟹ `AssignmentNotFoundError`). `S = N.subscriptionId` (CHECK §3 bước 2 bảo đảm khác `null`); `L.subscriptionId ≠ S` ⟹ lỗi nội bộ (mở đã kiểm). `ctxL = await SeatLedgerApi.findLineWithPeriodByPlan(S, L.planId, tx)`, `ctxN = await SeatLedgerApi.findLineWithPeriodByPlan(S, N.planId, tx)` (`seat-ledger.api.ts:192`; trả context hoặc `null`; `null` ⟹ lỗi nội bộ). `SeatLedgerApi.lockPeriodsAndLines(tx, [S], [ctxL.line.id, ctxN.line.id])` (`:200`; nhận **mảng id**; kỳ, rồi hai dòng một câu theo id). Rồi `CatalogApi.lockSeatTarget(tx, { subscriptionId: S, planId, servingOn: completedOn })` cho hai plan **theo `planId` tăng**, giữ kết quả theo plan: kết quả `null` hoặc `planId` khác plan hỏi ⟹ lỗi nội bộ; đúng plan nhưng `subscriptionLineId` **vắng hoặc `null`** ⟹ dòng không phục vụ ngày `completedOn` (dùng ở ca (vi), chỉ xét cho plan của `N`). `AssignmentRepo.lock(tx, id)` cho `L` và `N` **theo id tăng**; giá trị trả về là bản dùng để kiểm; `null` ⟹ `AssignmentNotFoundError`.
- **Kiểm dưới khóa**, với `successorId = RevocationViewService.liveSuccessorOf(tx, L.id, N.employeeId)`, theo thứ tự:

| Thứ tự | Ca | Điều kiện | Xử lý |
| --- | --- | --- | --- |
| 1 | (iii) | `renewedById` của `S` khác rỗng | 409 `SWITCH_SOURCE_CHANGED` `reason = NEXT_PERIOD_RECORDED` |
| 2 | (vi) | `lockSeatTarget` cho plan của `N` trả đúng plan nhưng `subscriptionLineId` vắng / `null` (dòng không phục vụ ngày `completedOn`) | 409 `SWITCH_SOURCE_CHANGED` `reason = TARGET_NOT_SERVING` |
| 3 | (iv) | `L.isMachineAccount = true` | 409 `SWITCH_SOURCE_CHANGED` `reason = MACHINE_ACCOUNT` |
| 4 | (i) | `L.validUntil IS NULL`, `successorId = L.id` | Kiểm `findLiveRevocationId(tx, L.id)`: khác `null` ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = REVOCATION_OPEN` (kèm `revocationTaskId`); không thì đổi tại chỗ (dưới) |
| 5 | (ii) | `L.validUntil ≤ completedOn` và `successorId IS NULL` | Cấp thường: không đổi `L`; `inPlaceSwitch = null`; kết quả đổi gói theo nhánh hiện có (`NOTHING_TO_REVOKE`) |
| 6 | (v) | Mọi ca còn lại | 409 `SWITCH_SOURCE_CHANGED`: `reason = CARRIED` khi `successorId ≠ null` và `≠ L.id`; không thì `ENDS_LATER` |

- **Đổi tại chỗ (ca i):** `AssignmentEndService.end(tx, actor, { organizationId, assignment: L, until: completedOn, cause: { kind: 'IN_PLACE_SWITCH', grantTaskId: task.id, requestId, newAssignmentId: N.id } })`; audit `LICENSE_ASSIGNMENT.ENDED` `after: { validUntil: completedOn, inPlaceSwitch: { grantTaskId, requestId, newAssignmentId } }` (không có `revocationTaskId`). Rồi chèn dấu vết `license_assignment_in_place_switches` `{ grant_task_id: task.id, organization_id, source_assignment_id: L.id, new_assignment_id: N.id, ended_on: completedOn }` qua method mới `AssignmentRepo.recordInPlaceSwitch(tx, …)` — **chỉ** ở ca (i), không bao giờ ở ca (ii). Trả `inPlaceSwitch = { grantTaskId: task.id, source, endedOn: completedOn }`.
- Kiểu (`assignment-end.service.ts:12`): **giữ** `EndInput` hiện có (`taskId: string` bắt buộc) cho `shorten` và cho caller thu hồi (`revocation-completion.service.ts:87,160` — không sửa). Thêm `InPlaceSwitchEndInput = { organizationId; assignment; until; cause: { kind: 'IN_PLACE_SWITCH'; grantTaskId: string; requestId: string; newAssignmentId: string } }`. `end(tx, actor, input: EndInput | InPlaceSwitchEndInput)` và hàm audit riêng của `end` nhận hợp hai kiểu (phân biệt bằng có `cause`); `shorten` chỉ nhận `EndInput`. Audit thu hồi giữ `revocationTaskId`. Unit `assignment-end.service.spec.ts` (tệp mới) kiểm cả hai dạng audit.

**Bước 5 — `inPlaceSwitch ≠ null` ⟹ `await this.gate.get().confirmInPlaceScope(tx, { requestId, source, lockedRequestIds })`** (§5.3). Ca (ii) không gọi.

**Bước 6 — phần hoàn tất hiện có**, với `completedOn` từ bước 4: `provisioningTypeOf`, checklist K1, `markCompleted(tx, id, appUserId, evidence, now)` (timestamp `now`), khóa key K4, `recordGranted(N, completedOn)`, `notifyGrantedOutcome` thêm `facts.inPlaceSwitch` khi khác `null`. Lỗi `23P01` của `recordGranted(N)` ⟹ 409 `SWITCH_SOURCE_CHANGED` `reason = SUPERSEDED` (lưới an toàn E3), rollback. Seat: `FIXED` không ghi sổ seat; seat của `L` ở dòng cũ trống từ `completedOn`. Hóa đơn chênh của hãng (`REDUCE` / `TOP_UP`) giữ `QĐ-115j`.

**Ngày nghiệp vụ dùng `completedOn`:** `until` của `L`, `servingOn`, `recordGranted`, `endedOn`, `reportOutcome` `grantedOn`. `markCompleted` dùng `now`.

### 5.3. Cổng khóa Request lúc hoàn tất tại chỗ (S2)

`GrantRequestGate` (`licensing.extension-points.ts`) thêm hai method; `AccessRequestGrantGate` cài đặt; `test/support/grant-gate-stand-in.ts` (`GATE_THAT_KNOWS_NO_REQUEST`, `FakeGrantGate`) thêm hai method tương ứng (stand-in: `lockForInPlaceCompletion` trả `[requestId]`, `confirmInPlaceScope` không làm gì).

```ts
// licensing/public/licensing.extension-points.ts — trong GrantRequestGate
/** Hoàn tất đổi tại chỗ: khóa mọi Request của phạm vi tiền của L cùng Request của N, một câu theo id tăng. Trả tập id đã khóa (tăng dần). */
lockForInPlaceCompletion(tx: DbTx, input: { requestId: string; source: RightChain }): Promise<string[]>;
/** Sau khi Licensing đã khóa L (tầng 8): đọc lại phạm vi; khác tập đã khóa ⟹ TransientDatabaseError. */
confirmInPlaceScope(tx: DbTx, input: { requestId: string; source: RightChain; lockedRequestIds: readonly string[] }): Promise<void>;
```

Cài đặt trong `AccessRequestGrantGate` (dùng `repo` và `seats` đã có — **không** thêm dependency):

1. `scope = await this.seats.requestIdsCovering(tx, source)` — method mới của `SeatReleaseService`: `[...(await repo.coverageOf(tx, inPlaceCoverageInput(source))).keys()]`.
2. `ids = sort(unique([...scope, requestId]))`.
3. `await this.repo.lockIdsInOrder(tx, ids)` — method mới của `AccessRequestRepo`: **một câu** `SELECT "id" FROM "access_requests" WHERE "id" = ANY($1::uuid[]) ORDER BY "id" FOR UPDATE` (cùng câu đã có ở `step-routing/step-reassignment.repo.ts:125`; không sửa tệp đó). Trả `ids`.
4. `confirmInPlaceScope`: tính lại `sort(unique([...requestIdsCovering(source), requestId]))`; khác `lockedRequestIds` (so phần tử) ⟹ `throw new TransientDatabaseError(undefined, new Error('IN_PLACE_SCOPE_CHANGED'))` ⟹ rollback toàn giao dịch, HTTP 503 `SERVICE_UNAVAILABLE`; **không** tự thử lại trong server (IT gửi lại).

**Vì sao đủ:** tổ tiên của `L` (`chainAssignmentIds`) không đổi; `grantRequestId` là Request của tác vụ `GRANT` hoàn tất gần nhất trong chuỗi (`assignment-chain.repo.ts` `grantOfChain`), không đổi khi `L` còn mở. Phạm vi `coverageOf` chỉ lớn thêm khi có hàng `access_request_renewals` mới có `assignment_id` **hoặc** `successor_assignment_id` thuộc chuỗi. Request gia hạn chỉ được tạo cho hàng đang giữ — trong chuỗi chỉ còn `L` mở — và luồng tạo khóa Assignment trước khi chèn (`renewal-seat-facts.service.ts:54`), rồi kiểm Request đổi gói đang mở (`RENEWAL_REQUEST.SWITCH_PENDING`, `renewal-request.service.ts:98–108`) — khi `RQ-B` đang `EXECUTING` thì Request gia hạn mới cho `L` đã bị chặn. `successor_assignment_id` chỉ được ghi khi áp gia hạn (tạo hàng kế tiếp của `L`), ca đó `L` có kế nhiệm ⟹ hoàn tất trả (v) `CARRIED`. `confirmInPlaceScope` chạy **sau** khi `L` đã bị khóa ở tầng 8, nên mọi thay đổi đã commit trước đều thấy được; thay đổi tới sau phải chờ khóa `L`. Hai lớp này làm `503` gần như không xảy ra; `confirmInPlaceScope` vẫn giữ làm lưới an toàn (VD-37(b)).

`reportOutcome` khóa lại `RQ-B` (đã khóa ở bước 3 của §5.2) là no-op.

### 5.4. Requests — kết quả, hoàn cam kết, thứ tự khóa tiền (S2)

`inPlaceCoverageInput(source)` (hàm thuần mới, `requests/grant/seat-release.policy.ts`): `{ requestIds: source.grantRequestId === null ? [] : [source.grantRequestId], assignmentIds: source.chainAssignmentIds, grant: { requestId: source.grantRequestId, startDate: source.grantedStartDate, endDate: source.grantedEndDate } }` — **đúng đầu vào `afterRevocation` dùng**. `requestIdsCovering` (§5.3) và `afterInPlaceSwitch` (dưới) đều gọi hàm này.

Trong `AccessRequestGrantGate.reportOutcome`, khi `outcome = 'COMPLETED'` và `facts.inPlaceSwitch` có:

1. **Trước** `seats.afterGrant`: `await this.seats.lockInPlaceCommitments(tx, request.id, facts.inPlaceSwitch, now)` — method mới của `SeatReleaseService`: `today = await organizationReads.businessToday(now, tx)`; `BudgetsApi.lockSeatCommitments(tx, sort(unique([...requestIdsCovering(source), request.id])), min(fiscalYearOf(endedOn), fiscalYearOf(today)))`. Khóa này có **hai pha** (đúng như mã hiện có): `CommitmentRepo.lockSeatCommitmentsWithIds` (`commitment.repo.ts:147,159`) khóa **mọi** hàng cam kết của các Request theo `(requestId, year)` trước, rồi `CommitmentService.lockSeatCommitments` (`commitment.service.ts:157`) mới khóa lát tháng (9b) của các hàng `HELD` từ năm yêu cầu. Mục đích: mọi hàng tầng 9 của giao dịch được giữ trong một lượt trước bất kỳ 9b nào; các lần `lockSeatCommitments` sau (trong `afterGrant`, `afterInPlaceSwitch`) chỉ khóa lại hàng đã giữ.
2. `seats.afterGrant` (khoản `LATE_GRANT` của `RQ-B`) như hiện có.
3. `settlement.settleOutcomeEffects` (`grant-settlement.service.ts:97`) truyền `facts.inPlaceSwitch` → `PlanSwitchRevocationService.afterGrantCompleted(tx, request, grantedOn, now, inPlaceSwitch?: InPlaceSwitchFacts)` (`plan-switch-revocation.service.ts:48`); có `inPlaceSwitch` ⟹ **trước** nhánh `liveSuccessorOf`: ghi `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` bằng `recordApplied` hiện có (`:217`, giữ `switchFromAssignmentId` trong audit) với `mode: 'IN_PLACE'`, `revokedAssignmentId: source.assignmentId`, `revocationTaskId: null`, `addedToExisting: null`, `reason: null`; trả `{ mode: 'IN_PLACE', revocationTaskId: null, reason: null }`; không mở tác vụ thu hồi; không gửi `PLAN_SWITCH_OLD_PLAN_REVOKING` (D4-15). `PlanSwitchRevocationResult['mode']` (`:27`) thêm `'IN_PLACE'`. `PlanSwitchRevocationService` **không** gọi `SeatReleaseService` (capability `plan-switch` không được phụ thuộc `grant`: `grant-settlement` đã phụ thuộc `plan-switch`; gate `test/gates/capability-graph.gate-spec.ts` cấm vòng).
4. **Sau** `settleOutcomeEffects`, trong `AccessRequestGrantGate.reportOutcome` (đã có `seats`): `SeatReleaseService.afterInPlaceSwitch(tx, { source, endedOn, grantTaskId }, now)`: `coverages = coverageOf(tx, inPlaceCoverageInput(source))` → `give` với `reason: 'REVOKED'`, `reference: 'planSwitchInPlace:<grantTaskId>'` (D4-16; chạy lại không trả hai lần), `breakdownOf` = như `afterRevocation`: bỏ cam kết đã trả lúc điều chuyển (`givenAtTransfer(commitment, source.chainAssignmentIds)`), còn lại `revocationBreakdown({ commitment, coverage, endsOn: endedOn, currentYear })`. **Năm:** `give` nhận thêm tham số tùy chọn `currentYear`; `afterInPlaceSwitch` truyền `fiscalYearOf(endedOn)` cho cả `lockSeatCommitments` và `revocationBreakdown`; caller khác không truyền ⟹ giữ `fiscalYearOf(businessToday(now))` như hiện có. Nhánh K1 của `afterRevocation` không áp (chỉ K2). Dựng `coverageOf` dùng chung đầu vào với `afterRevocation` (cùng shape `{ grantRequestId, chainAssignmentIds, grantedStartDate, grantedEndDate }`).
5. Ngân sách của `RQ-B`: như hiện có (`releaseOnLateGrant`, `QĐ-127c`).

`GrantOutcomeFacts` (`licensing.types.ts`) thêm `inPlaceSwitch?: InPlaceSwitchFacts` với `InPlaceSwitchFacts = { grantTaskId: string; source: RightChain; endedOn: BusinessDate }`.

### 5.5. E3 — chặn cấp chen khi `N` đang chờ (S2)

EXCLUDE bỏ qua `N` đang chờ, nên các phép kiểm dưới đây chạy **dưới khóa kỳ đã giữ, trước khi chèn**. Mọi truy vấn trả **id nhỏ nhất** khớp. "Hàng sống" = `failed_at IS NULL AND cancelled_at IS NULL AND (valid_until IS NULL OR valid_until > today)`. Các truy vấn mới đặt ở `AssignmentRepo` và dùng predicate `N` đang chờ của §5.6.

1. **Mở đổi tại chỗ** (sau 9 kiểm §5.1, trước `reserveSeat`):
   - có `N` đang chờ với `switch_source_assignment_id = L.id` ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = SWITCH_PENDING`, `revocationTaskId: null`;
   - có hàng sống **khác `L`** trên `S` cùng `employee_id` (`kind = 'PERSONAL'`, không cờ máy) ⟹ 422 `LICENSE_ASSIGNMENT.OVERLAP`; không có, nhưng có hàng sống khác `L` trên `S` cùng tài khoản chuẩn hóa của `L` ⟹ 422 `LICENSE_ASSIGNMENT.IDENTIFIER_IN_USE`. `details.conflictingAssignmentId` = id hàng chặn.
2. **Mở mọi cấp ghế `PERSONAL` K2 không phải đổi tại chỗ** (Request cá nhân và từng dòng Request nhóm; trước `reserveSeat`): có `N` đang chờ trên `S` cùng `employee_id` của holder ⟹ `AssignmentConflictError('OVERLAP', …, conflictingAssignmentId = N.id)` (422); không có, nhưng có `N` đang chờ trên `S` cùng tài khoản chuẩn hóa của holder ⟹ `IDENTIFIER_IN_USE` (422). Hàng sống thường khác đã do EXCLUDE chặn như hiện có.
3. **Cấp quyền theo vai K2** (`RoleRightGrantService.grant`, chỉ khi `source.subscriptionId ≠ null`): sau `sources.lock` và sau `personalOfPlan`, trước `insert`: có `N` đang chờ trên `source.subscriptionId` cùng `beneficiaryEmployeeId` ⟹ `RoleRightError({ code: 'ALREADY_HELD' })`; không có, nhưng có `N` đang chờ trên kỳ đó cùng tài khoản chuẩn hóa ⟹ `RoleRightError({ code: 'IDENTIFIER_IN_USE' })`. Hai mapping 409 đã có (`role-right.http-errors.ts:57–60`) ⟹ **không** sửa tệp đó. Giữ `personalOfPlan` và mapper lỗi `insert`.

Thứ tự trong mỗi đường: kiểm theo **người** trước, theo **tài khoản** sau.

### 5.6. `N` đang chờ trong các đường đọc (E1) (S2 tạo định nghĩa, S3 áp)

Định nghĩa dùng chung, **tạo ở S2**: `src/modules/licensing/assignment/pending-in-place-switch.ts` gồm Prisma fragment `NOT_PENDING_IN_PLACE = { NOT: { switchSourceAssignmentId: { not: null }, grantedOn: null, validUntil: null } }`, SQL fragment `NOT (a.switch_source_assignment_id IS NOT NULL AND a.granted_on IS NULL AND a.valid_until IS NULL)` và hàm `isPendingInPlace(record)` cho hàng đã đọc.

Nguyên tắc: `N` đang chờ xử lý như mọi quyền đang chờ cấp khác, **trừ** chỗ một người bị tính hai lần cho cùng một quyền (`L` + `N`) hoặc `N` có thể thành quyền nguồn / quyền đang giữ.

**Loại `N` đang chờ** (thêm fragment, cả trang và tổng):

| Đường đọc | Dùng bởi |
| --- | --- |
| `RevocationReadRepo.personalSeatsOf` (`revocation-read.repo.ts:53`), `countPersonalSeats` (`:176`), `countPersonalSeatsWithoutCompletedTask` (`:198`), `countPersonalSeatsOfKindWithoutCompletedTask` (`:225`) | danh sách và số quyền cần thu hồi khi nghỉ việc, chụp quyền điều chuyển, đóng hồ sơ |
| `RevocationReadRepo.heldPage` (`:108`) ⟹ `RevocationViewService.heldSoftwareOf` (`revocation-view.service.ts:73`) / `LicensingApi.pageHeldSoftwareOf` | phần mềm đang giữ của thành viên phòng, người giữ thiết bị |
| `RuleSeatsRepo.listOpen` (`rule-seats.repo.ts:43`) | xét seat ít dùng |
| `AssignmentRepo.countHoldingByHolder` (`assignment.repo.ts:390`) | dự toán baseline |
| `AssignmentRepo.personalHoldingsIn` (`:572`) | dữ kiện quyền đang giữ cho `PolicyCrossCheckService` |
| `AssignmentRepo.pageHeldOfPlans` (`:457`) ⟹ `LicensingApi.getSeatsHeldInPlans` | quyền nguồn đổi gói, duyệt / yêu cầu nhóm |
| `AssignmentRepo.openHolders` (`:502`) | hàng rà nhập nhân viên |
| `ExpiryQueueRepo.expired` (`expiry-queue.repo.ts:37`), `ExpiryReminderRepo.candidates` (`expiry-reminder.repo.ts:67`), `ExpiryRenewalWindowRepo.candidates` (`expiry-renewal-window.repo.ts:35`), `ExpiryRevocationRepo.rightsToAsk` (`expiry-revocation.repo.ts:31`) | hết hạn |
| `subscription-renewal-seat.repo.ts` `countHeldOn`, `seatsNeededFacts`, `seatsNeededFactsByPlan` | số seat cần cho kỳ sau |

**Từ chối trên `N` đang chờ:**

- `RevocationService.open` (`revocation.service.ts:64`): trên Assignment đã khóa, `isPendingInPlace` ⟹ `AssignmentNotOpenError` (như hàng không mở). Đặt sau khóa Assignment, không đổi thứ tự khóa của `RevocationOpeningQuery.lock`.
- Cờ tài khoản máy: `machine-account.policy.ts`, tại bước kiểm `NOT_OPEN`, trước kiểm người giữ và trước nhánh no-op: `isPendingInPlace` ⟹ `MachineAccountRefusedError('NOT_OPEN')` ⟹ 409 `LICENSE_ASSIGNMENT.NOT_OPEN` (mapping đã có, `machine-account.http-errors.ts:15`). Mô tả OpenAPI route `licenseAssignmentSetMachineAccount` (`machine-account.controller.ts`) thêm: "Quyền mới của đổi gói tại chỗ chưa cấp xong trả 409 `LICENSE_ASSIGNMENT.NOT_OPEN`."

**Từ chối (không đổi code):** `PlanSwitchFactsService.classifyInvalidSwitchSource` (`plan-switch-facts.service.ts:236`): Request đổi gói khác chỉ định thẳng `N` đang chờ làm nguồn — `N` không nằm trong `eligibleIds` (vì `pageHeldOfPlans` đã loại) nên đi nhánh đọc theo id hiện có, nhánh này trả `NOT_GRANTED`; ID của người khác vẫn `NOT_HELD`. **Không** sửa thứ tự phân loại và **không** sửa thứ tự kiểm của `judgeGh4` (`plan-switch.policy.ts`): Request đổi gói khác còn mở (409 `OTHER_PLAN_REQUEST_OPEN`) xét **trước** nguồn sai (422 `SWITCH_SOURCE_INVALID`), như GH-4 đã merge và `plan-switch.policy.spec.ts` khóa. Khi `N` đang chờ thì `RQ-B` luôn còn mở, nên qua HTTP người giữ `N` nhận 409 chỉ tới `RQ-B` (việc họ cần làm là đợi hoặc rút `RQ-B`); lý do `NOT_GRANTED` chỉ quan sát được ở `PlanSwitchFactsService.otherPlanFacts` (`D22-11`, GAP-1). VD-40 là test hồi quy, không đổi mã sản phẩm.

**Giữ (không đổi code):** `AssignmentRepo.existingOf` (`assignment.repo.ts:298`, kiểm nhập baseline qua `LicensingSeatBaselineApi`) — chỉ chạy ở pha khởi tạo trước mọi Request, không có `N`; `OpenGrantTaskRepo.pageOf` (`open-grant-task.repo.ts:132,157`, danh sách tác vụ cấp đang mở theo `assignment.employeeId`, trang và tổng; caller gián tiếp `open-requests.service.ts` của Personnel) — tác vụ của `N` là tác vụ cấp mở như mọi cấp khác; trigger sức chứa; `AssignmentRepo` khối sức chứa (`:328–386`), `subscriptionIdsHolding` (`:418`), `holdingOfPlans` (`:430`); `shared-pool-capacity.repo.ts` (chọn dòng còn trống); `subscription-renewal-seat.repo.ts` `notEndedBy` (`:37`) cho cả ba consumer: chặn `SEATS_HAVE_OPEN_TASKS`, xếp hạng seat khi gia hạn (`subscription-renewal-ranking.service.ts:41`) và kiểm hủy kỳ (`renewal-outcome.service.ts:251,308`) — `N` chiếm một seat dòng đích và có tác vụ mở, như mọi cấp đang chờ; hiển thị `my-software.repo.ts`, `dashboard-facts.repo.ts`, `assignment-department.repo.ts`; `assignment-list.service.ts` → `AssignmentRepo.page` (cả `holdingOn`, `D17-B`); `open-grant-task.repo.ts` `heldSeatsOfRequests` (tiền, `D17-C` b); `provisioning-task.repo.ts` `findOpenGrantTasksForItems`, `countPendingGrantTasksOfPlan`, các hàm đọc / khóa tác vụ; `saas-issue-*`; `open-requests.service.ts`; `provisioning-department-use.repo.ts`; `PlanSwitchBriefsService` (đọc Assignment theo id nguồn đã ghi); `AssignmentRepo.personalOfPlan`, `openRoleRights`, `currentOfRoleRightChain`, `listRoleRights` (predicate Đợt 3b); `usage-facts.repo.ts`, `assignment-chain.repo.ts`; guard `20261023110000_time_limited_staff_open_assignment_end`.

**Không áp dụng cho `N` (tự loại):** `countHoldersOfPlans` (K1); `ownedServiceAccounts`, `migration-preflight.repo.ts` phần `SERVICE`; `assignment-seat-month.repo.ts`; `open-grant-task.repo.ts` phần K1; `provisioning-k1-checklist.*`; `revocation-read.repo.ts` `terminatingOf`, `listTransferIdsWithFailedRevocation`, `findClosedFailedRevocationFor`; `dashboard-facts.repo.ts` phần `REVOKE`; `assignment-facts.repo.ts` + cổng trả / gia hạn (`GRANT_NOT_COMPLETED`); `device-activation.repo.ts`; K4; `assignment-carry.repo.ts`; SQL migration cũ.

Đường đọc khác lọc `license_assignments` theo người–kỳ hoặc tài khoản mà không có trong ba nhóm trên ⟹ GAP vùng nhạy cảm, dừng task.

### 5.7. `InPlaceSwitchCompletion` (S2)

Tệp mới `src/modules/licensing/provisioning/tasks/in-place-switch-completion.service.ts`, provider khai trong `licensing.module.ts`. Thay `OrganizationReadApi` trong constructor `ProvisioningGrantCompletion` (giữ 8 dependency). Dependency của helper (8): `AssignmentRepo`, `AssignmentEndService`, `RevocationViewService`, `ProvisioningTaskRepo`, `SeatLedgerApi`, `CatalogApi`, `SubscriptionPeriodApi`, `OrganizationReadApi`. Nội bộ Licensing: dùng `RevocationViewService.liveSuccessorOf` / `rightChainsOf`, **không** gọi facade `LicensingApi`.

```ts
readSource(tx: DbTx, task: ProvisioningTaskRecord): Promise<RightChain | null>;
// null khi task.kind ≠ 'GRANT' hoặc task.assignment.switchSourceAssignmentId = null; không thì chain = (await RevocationViewService.rightChainsOf(tx, [L.id]))[0].
// rightChainsOf trả một phần tử cho mỗi id kể cả khi không có hàng ⟹ phải kiểm chain.assignmentId === L.id và chain.chainAssignmentIds chứa L.id; sai ⟹ AssignmentNotFoundError. Đọc không khóa.
prepare(
  tx: DbTx,
  actor: AuthenticatedPrincipal,
  input: { task: ProvisioningTaskRecord; now: Date; organizationId: string; source: RightChain; requestId: string },
): Promise<{ completedOn: BusinessDate; inPlaceSwitch: InPlaceSwitchFacts | null }>; // null ở ca (ii)
businessToday(now: Date, tx: DbTx): Promise<BusinessDate>; // chuyển tiếp OrganizationReadApi cho tác vụ không có nguồn
```

### 5.8. Thất bại, hủy, nghỉ việc, điều chuyển, gia hạn trong lúc chờ

- `reportFailure`: không đổi (tác vụ `FAILED`, `N` còn giữ seat để thử lại).
- `closeFailed` và mọi đường hủy: không đổi code — `N` nhận `failed_at` / `cancelled_at`, `valid_until = valid_from`, nhả seat dòng đích; `L` không bị chạm.
- Nghỉ việc / điều chuyển: `L` vào danh sách thu hồi; `N` **không** vào (§5.6); tác vụ cấp đi theo luồng hiện có của Request `EXECUTING` (IT kiểm rồi hủy có bằng chứng qua cổng cancellation hiện hành; giữ cổng acting IT, người làm thay).
- Gia hạn kỳ `S` trong lúc chờ: luồng gia hạn không đổi; hoàn tất trả ca (iii).

### 5.9. Hiển thị (E4) (S2)

- Ngày cấp: hàng có `switchSourceAssignmentId` ⟹ `grantedOn` của Assignment view và My Software = cột `granted_on` (rỗng khi chờ, `completedOn` sau cấp). Hàng khác giữ nguyên. `my-software.repo.ts` select thêm `grantedOn`, `switchSourceAssignmentId`; `my-software.service.ts` áp luật.
- `IN_PLACE` chỉ thêm vào `PlanSwitchOutcome` và `parseSwitchOutcome` (`access-request-view-facts.service.ts:13,25`) và `planSwitchViewSchema` (`access-request.dto.ts:202`). Giữ các schema brief. Mô tả OpenAPI của `outcome`: "IN_PLACE: gói mới thay gói cũ ngay trong cùng kỳ thuê bao lúc hoàn tất cấp; không có tác vụ thu hồi."
- `pnpm openapi:export`. Tập `(method, path, operationId)` **không đổi** (511).

### 5.10. Lượt cam kết đầu năm: hoàn bù cho đổi tại chỗ đã hoàn tất trước khi lượt ghi cam kết (S3; Owner `D21-12` = B, thiết kế lại sau `egm/32`)

**Vấn đề.** Đổi tại chỗ hoàn tất ngày `d ≥ 01/01/Y+1` **trước** khi lượt 01/01 (`YearStartCommitmentsService.run`, sweeper mỗi giờ) ghi cam kết Y+1 cho `RQ-A` / `RQ-B` ⟹ lúc hoàn tất chưa có cam kết Y+1 nên `afterInPlaceSwitch` và `afterGrant` (`LATE_GRANT`) không hoàn gì; lượt chạy sau giữ cho `RQ-A` theo luật quyền đóng trong năm mới (`keptAmountOf`, `year-start-commitments.policy.ts:211`) và cho `RQ-B` từ 01/01 ⟹ giữ thừa. Chỉ sửa cho **đổi tại chỗ**; thu hồi thường / cấp muộn thường cùng hiện tượng ⟹ backlog.

**Luật.** Trong **giao dịch của bước cuối** của lượt (`YearStartCommitmentsService.step`, nhánh `batch.lastId === null`, ngay sau `repo.complete` trả khác `null` và sau audit `BUDGET_COMMITMENT.YEAR_START_RUN`), phát sự kiện `YearStartPassCompleted = { organizationId: pass.organizationId, year: pass.year, now: pass.now }`. Listener của capability `grant` xử lý **mọi** lần đổi tại chỗ đã hoàn tất có `endedOn ≥ year-01-01` (**không** có mốc trên: lượt có thể chạy qua nửa đêm, và mọi lần hoàn tất đã commit trước bước cuối đều thấy được), theo `grantTaskId` tăng:

0. **Khóa tiền một lượt trước mọi lời gọi dưới:** `union = sort(unique(⋃ requestIdsCovering(tx, source) ∪ { grantRequestId }))` trên mọi lần đổi tìm được; `await BudgetsApi.lockSeatCommitments(tx, union, year)` qua method mới `SeatReleaseService.lockForYearStartCatchUp(tx, union, year)` — khóa **mọi** hàng cam kết (tầng 9) của cả tập theo `requestId` tăng, rồi mới khóa lát tháng (9b). Seat-month (`seat-month-subscription.service.ts` `lockCommitments`) cũng khóa cam kết theo `requestId` tăng ⟹ cùng thứ tự; lời gọi ở bước 1, 2 chỉ khóa lại hàng đã giữ.

1. `SeatReleaseService.afterInPlaceSwitch(tx, { source, endedOn, grantTaskId }, now)` — **nguyên hàm §5.4** (cùng `reason: 'REVOKED'`, `reference: 'planSwitchInPlace:<grantTaskId>'`, `currentYear = fiscalYearOf(endedOn)`).
2. `SeatReleaseService.afterGrant(tx, grantRequestId, facts, now)` — **nguyên hàm hiện có** (cùng `reason: 'LATE_GRANT'`, `reference: 'grantAssignment:<N.id>'`), với `facts` là `GrantOutcomeFacts` dựng từ dữ kiện lưu bền: `{ taskId: grantTaskId, fromPool: grantFromPool, provisioningType: 'K2', grantedOn: N.grantedOn, assignmentId: N.id, effectiveFrom: N.effectiveFrom, expectedEndDate: N.expectedEndDate }` (`grantFromPool` = tác vụ cấp không có `purchase`, như `notifyGrantedOutcome`).

**Vì sao đúng và an toàn:**

- **Chạy lại không trả hai lần:** budgets bỏ qua cam kết đã có khoản cùng `reference` (`commitment.service.ts:73–93`). Lần đổi hoàn tất **sau** khi cam kết đã có thì đã được hoàn lúc hoàn tất ⟹ lượt gọi lại là no-op.
- **Không thiếu:** bước cuối chạy sau mọi lô của lượt; mọi cam kết Y+1 do lượt tạo đã commit. Bước cuối và đánh dấu `completed` cùng một giao dịch ⟹ không có khe "đã xong lượt mà chưa hoàn bù". Lần đổi hoàn tất sau bước cuối thấy cam kết và hoàn lúc hoàn tất.
- **Khóa:** giao dịch bước cuối chỉ giữ advisory của lượt (tầng 0) trước khi listener chạy; listener khóa toàn bộ tầng 9 của mọi Request liên quan **một lượt** (bước 0) rồi mới tới 9b và ghi khoản trả — không có ca giữ 9/9b của `RQ-A` rồi mới đợi tầng 9 của `RQ-B`. Không giữ CC-year trước tầng 9. Phần lệch có sẵn (seat-month khóa thêm cam kết lần tính trước theo `commitmentId`) thuộc backlog 143.
- **Không vòng capability:** sự kiện khai trong capability `year-start-commitments` — token và kiểu sự kiện khai trong `src/modules/requests/public/requests.extension-points.ts` theo mẫu `RequestOutcomeListeners` (`:45`): `export interface YearStartPassCompleted { organizationId: string; year: number; now: Date }`, `@Injectable() export class YearStartPassCompletedListeners extends Listeners<YearStartPassCompleted, DbTx> { constructor() { super('requests.year-start-pass-completed'); } }` (thư mục `year-start-commitments` đã 25 tệp, chạm trần `MAX_FILES_PER_DIRECTORY` của `test/gates/module-layout.gate-spec.ts`, nên **không** thêm tệp vào đó); listener mới ở `grant` (`src/modules/requests/grant/in-place-switch-year-start.listener.ts`, `implements OnModuleInit`, `static readonly binds = [YearStartPassCompletedListeners] as const`, `onModuleInit` gọi `add('in-place-switch-catch-up', …)`); `grant` và `year-start-commitments` chỉ import `public`, không import nhau. Hai provider (`YearStartPassCompletedListeners`, `InPlaceSwitchYearStartListener`) khai trong `requests.module.ts`. `YearStartCommitmentsService` thêm dependency `YearStartPassCompletedListeners` (5 ⟹ 6). `YearStartCommitmentsBatchService` **không đổi**.
- **Giới hạn đã biết (backlog 144, không thuộc gói):** ghi kỳ kế **hồi tố** bắt đầu trước ngày cấp của một `N` đã hoàn tất mà `N.valid_from` cũng trước ngày đó ⟹ carry chọn `N` và hạ `valid_until` của `N` xuống dưới `granted_on` ⟹ vi phạm CHECK §3 bước 2, giao dịch ghi kết quả gia hạn rollback (lỗi DB). Ca này cần kỳ `S` còn phục vụ ngày hoàn tất (không thì hoàn tất đã bị `TARGET_NOT_SERVING`) đồng thời kỳ kế bắt đầu trước đó — chỉ xảy ra khi ghi kỳ kế chồng lùi ngày.
- **Không ảnh hưởng VD-30(c) / MUT-19:** VD-30(c) gọi thẳng `commitBatch`, không đi bước cuối, nên không có hoàn bù trong lịch đó; MUT-19 vẫn đỏ đúng assertion số dư.

**Nhận diện "đổi tại chỗ đã hoàn tất"** (`LicensingOpenGrantsApi.listInPlaceSwitchesCompletedFrom(tx, organizationId, fromDate): Promise<CompletedInPlaceSwitch[]>`, mới; đọc không khóa): **chỉ** đọc bảng `license_assignment_in_place_switches` của tổ chức với `ended_on ≥ fromDate` (dấu vết ghi đúng lúc kết thúc `L` ở ca (i), nên không phụ thuộc trạng thái `L` về sau — carry / ghi kỳ kế hồi tố có đổi `L.valid_until` hay tạo hàng kế nhiệm cũng không làm mất; ca (ii) không có dấu vết nên không bao giờ được tính). Nối `new_assignment_id` → `N` (`granted_on`, `valid_from` làm `effectiveFrom`, `expected_end_date`), `grant_task_id` → tác vụ (`request_id` làm `grantRequestId`, `purchase` rỗng ⟹ `grantFromPool = true`). Trả `CompletedInPlaceSwitch = { grantTaskId: string; grantRequestId: string; grantFromPool: boolean; source: RightChain; endedOn: BusinessDate; newAssignment: { id: string; grantedOn: BusinessDate; effectiveFrom: BusinessDate; expectedEndDate: BusinessDate | null } }`, `endedOn = ended_on`, `source = RevocationViewService.rightChainsOf(tx, [source_assignment_id])[0]` (kiểm như §5.7), sắp theo `grantTaskId`. `LicensingOpenGrantsApi` thêm dependency `RevocationViewService` (1 ⟹ 2); truy vấn ở `OpenGrantTaskRepo` (mới `inPlaceSwitchesCompletedFrom`).

## 6. Mã lỗi (S2)

| Mã | HTTP | Route (operationId) | `details` |
| --- | --- | --- | --- |
| `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (cũ, thêm `reason`) | 409 | `provisioningTaskGrant` | `subscriptionId`, `switchFromAssignmentId`, `reason`: `NOT_K2` \| `SOURCE_ON_OTHER_PERIOD` \| `NEXT_PERIOD_RECORDED` \| `SOURCE_NOT_STARTED` \| `ROLE_RIGHT` \| `MACHINE_ACCOUNT` \| `MEMBERS_COUNTING` \| `ACCOUNT_DIFFERS` |
| `PROVISIONING.SWITCH_SOURCE_BUSY` (mới) | 409 | `provisioningTaskGrant`, `provisioningTaskComplete` | `sourceAssignmentId`, `reason`: `REVOCATION_OPEN` (kèm `revocationTaskId`) \| `SWITCH_PENDING` (`revocationTaskId: null`, chỉ lúc mở) |
| `PROVISIONING.SWITCH_SOURCE_CHANGED` (mới) | 409 | `provisioningTaskComplete` | `sourceAssignmentId`, `reason`: `NEXT_PERIOD_RECORDED` \| `TARGET_NOT_SERVING` \| `MACHINE_ACCOUNT` \| `CARRIED` \| `ENDS_LATER` \| `SUPERSEDED` |
| `LICENSE_ASSIGNMENT.OVERLAP` / `IDENTIFIER_IN_USE` (cũ) | 422 | `provisioningTaskGrant` | `conflictingAssignmentId` = id hàng chặn |
| `ROLE_RIGHT.ALREADY_HELD` / `ROLE_RIGHT.IDENTIFIER_IN_USE` (cũ) | 409 | `roleRightGrant` | như hiện có |
| `LICENSE_ASSIGNMENT.NOT_OPEN` (cũ) | 409 | `licenseAssignmentSetMachineAccount` | như hiện có |
| `SERVICE_UNAVAILABLE` (cũ) | 503 | `provisioningTaskComplete` (phạm vi tiền đổi giữa chừng, §5.3) | như hiện có |

- `ProvisioningSwitchSameSubscriptionError` (`licensing.errors.ts:160`) nhận thêm `reason`; hai lớp lỗi mới cho `SWITCH_SOURCE_BUSY`, `SWITCH_SOURCE_CHANGED` ở cùng tệp. Mapping ở `provisioning.http-errors.ts`; `ApiErrorResponses` + ví dụ ở `provisioning-tasks.controller.ts` (grant, complete); `test/support/openapi-example-route-codes-licensing.ts` (grant), `test/support/openapi-example-route-codes-provisioning-evidence.ts` (complete).
- **Mô tả 409 trong OpenAPI** (2.0.11): `provisioningTaskGrant` nêu `SWITCH_SAME_SUBSCRIPTION` chỉ còn cho các ca không đổi tại chỗ được, kèm đủ tám giá trị `details.reason`, và `SWITCH_SOURCE_BUSY` với hai giá trị `reason` + `revocationTaskId`; `provisioningTaskComplete` nêu `SWITCH_SOURCE_BUSY` (`REVOCATION_OPEN`) và `SWITCH_SOURCE_CHANGED` với đủ sáu giá trị `reason`.
- Khác `ACCESS_REQUEST.SWITCH_SOURCE_BUSY` (Requests) — không gộp. Không route Requests nào trả mã mới.
- **Chuỗi nguyên văn** trong `src/app/messages/requests-spend.messages.ts` (giữ khóa `RENEWAL_REQUEST.WINDOW_NOT_OPEN` của làn T ngay cạnh; không thêm `rawEnDefaults`, như mục `SWITCH_SAME_SUBSCRIPTION` hiện có):

| Khóa | `vi` | `en` |
| --- | --- | --- |
| `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` | `Chưa đổi gói tại chỗ được trong cùng thuê bao cho trường hợp này; xem lý do trong chi tiết lỗi.` | `An in-place plan switch within the same subscription is unavailable for this case. See the reason in the error details.` |
| `PROVISIONING.SWITCH_SOURCE_BUSY` | `Quyền sử dụng cũ đang có tác vụ thu hồi hoặc một lần đổi gói khác đang chờ; xem lý do trong chi tiết lỗi.` | `The old seat has an open revocation or another pending plan switch. See the reason in the error details.` |
| `PROVISIONING.SWITCH_SOURCE_CHANGED` | `Quyền sử dụng cũ hoặc gói mới đã thay đổi sau khi mở tác vụ nên không đổi gói tại chỗ được; hãy đóng tác vụ này. Xem lý do trong chi tiết lỗi.` | `The old seat or the new plan changed after the task was opened, so the in-place switch cannot be completed; close this task. See the reason in the error details.` |

- Câu tiếng Anh mặc định của các lớp lỗi (message trong `licensing.errors.ts`) dùng đúng chuỗi `en` ở bảng. Ngoại lệ (GAP-4, Owner duyệt 22/12): `ProvisioningSwitchSourceChangedError` dùng câu ngắn 123 ký tự vì gate `OPENAPI-EXAMPLE.1` giới hạn 160; chuỗi `en` ở bảng giữ nguyên trong danh mục thông báo.
- `src/app/messages/requests-spend.messages.spec.ts` kiểm ba khóa có đúng chuỗi trên.

## 7. Thứ tự khóa

| Đường | Thứ tự |
| --- | --- |
| Mở tác vụ cấp (tại chỗ và thường) | nhân viên `FOR SHARE` (1) → claim Request (4) → kỳ `S` (6) → dòng đích (6c) → plan đích (7) → kiểm §5.1, E3 → giữ seat → chèn `N` (8; FK lấy `FOR KEY SHARE` ngầm trên `L`) → chèn tác vụ (`insertAndClaim`, 3a chèn, không chờ khóa). `L` chỉ đọc. |
| Hoàn tất tác vụ có `N` tại chỗ | nhân viên `FOR SHARE` (1) → tác vụ cấp (3a) → authorization, kiểm tác vụ → bằng chứng (3c) → **Request: phạm vi tiền của `L` ∪ `RQ-B`, một câu theo id (4)** → kỳ `S` (6) → hai dòng một câu theo id (6c) → `lockSeatTarget` hai plan theo `planId` tăng (6/6c khóa lại, 7) → `L`, `N` theo id (8) → `confirmInPlaceScope` (chỉ đọc) → ghi → `reportOutcome`: `RQ-B` (4, đã giữ) → **cam kết của phạm vi ∪ `RQ-B` một lượt** (9, kèm 9b từng cam kết) (9 mọi hàng trước, rồi 9b) → `afterGrant` → `settleOutcomeEffects` → `afterInPlaceSwitch` (khóa lại, no-op). **Không** khóa 3b. |
| Hoàn tất đổi khác kỳ | Không đổi. |
| Thất bại / hủy | Không đổi. |
| Cấp quyền theo vai | Không đổi thứ tự; E3 chỉ đọc dưới khóa đã giữ. |

Các caller khác cùng khóa Request của một Request `GRANT` có tác vụ cấp (rút, hủy do nghỉ việc / điều chuyển) đều khóa tác vụ cấp (3a) trước Request (4). Lô cam kết đầu năm khóa Request (4) rồi ghi cam kết mới, không khóa 3a / 6 / 8 ⟹ không vòng chờ với hoàn tất (VD-30(c)).

## 8. Đồng thời — tóm tắt các cuộc đua đã chốt

| Đua | Kết quả bắt buộc | VD |
| --- | --- | --- |
| Hoàn tất ‖ mở `RETURN` trên `L` | Ai qua khóa kỳ `S` trước thắng; bên thua: `RETURN` 409 `RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE` `details.reason = NOT_OPEN`, hoặc hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN` | VD-17(a) |
| Hoàn tất ‖ người gửi rút `RQ-B` | Ai qua khóa tác vụ cấp trước thắng; rút thua: `WITHDRAWAL_AFTER_DECISION` hoặc `GRANT_COMPLETED` | VD-17(b) |
| Hoàn tất ‖ lô thu hồi seat ít dùng có `L` | Không `40P01`; lô thắng ⟹ hoàn tất 409 `SWITCH_SOURCE_BUSY`; hoàn tất thắng ⟹ lô 409 `GHOST_SEAT.SEAT_NOT_REVOCABLE`, rollback cả lô | VD-17(c) |
| Hoàn tất ‖ lô cam kết đầu năm giữ Request gốc (lô tới trước) | Hoàn tất chờ ở tầng 4; tiền đúng (còn 40.000 VND) | VD-30(c) |
| Hoàn tất **trước** khi lượt đầu năm ghi cam kết (cam kết Y+1 chưa có) | Bước cuối của lượt hoàn bù theo ngày cho `RQ-A` (`REVOKED`) và `RQ-B` (`LATE_GRANT`) (§5.10, `D21-12` = B) | VD-39, VD-41 |
| Hoàn tất ‖ tạo Request gia hạn cho `L` | Gia hạn đã commit trước khi khóa `L` ⟹ 503, IT gửi lại; gia hạn tới sau ⟹ thấy `L` đã kết thúc | §5.3 (U: VD-37) |

## 9. Ví dụ nghiệp vụ (`VD-n`)

**Fixture mặc định** (mỗi VD dựng dữ liệu mới, theo mẫu AC-11 `plan-switch-provisioning.integration-spec.ts:169–244`): thuê bao Figma kỳ `S` 01/01–31/12/2026, `FIXED`; dòng `D-Collab` (gói "Org – Collab") và `D-Full` (gói "Org – Full"), đều K2, **cùng `tier`** sau chuẩn hóa (`catalog.builder.ts` mặc định `'Team'`), giá 310.000 VND/seat/tháng (VD-11, VD-30 nói giá khác thì theo VD đó), IT X phụ trách. E giữ `L` trên `D-Collab` do `RQ-A` cấp (tác vụ cấp `COMPLETED`, `granted_on = 01/12/2026`), tài khoản `e.figma@corp.example`, email công việc `e.work@corp.example`; `RQ-A` có cam kết VND năm 2026 phủ 01/12–31/12, chưa có khoản trả. `RQ-B` đổi gói sang "Org – Full" thay cho `L`, đã duyệt, dựng tại biên cấp. Request `PAID_IN_CATALOG`. Hôm nay 17/12/2026 (`pretendBusinessToday`, trừ VD-34). Seat trống đọc **theo từng dòng** (`freeToday` của dòng). Hóa đơn `TOP_UP` K2 link `SUBSCRIPTION` + `seatPurchaseId`. Không dùng `dataLossOnRemoval`.

| VD | Cho | Khi | Thì | Mức | Task |
| --- | --- | --- | --- | --- | --- |
| VD-1 | `D-Full` còn 1 seat trống | X mở tác vụ cấp `RQ-B` (body không có `accountIdentifier`) | 201; `N` trên `D-Full`, `valid_from = 17/12`, `granted_on` rỗng, `switch_source_assignment_id = L.id`, tài khoản `e.figma@corp.example`; `L.valid_until` rỗng; `D-Full` trống −1, `D-Collab` không đổi; không tác vụ `REVOKE`; `GET` Assignment `N`: `grantedOn = null`, không có `switchSourceAssignmentId`; My Software của E, mục `N.id`: `grantedOn = null` | I | S2 |
| VD-2 | sau VD-1, hôm nay 20/12 | X hoàn tất | 200; `L.valid_until = 20/12`; `N.granted_on = 20/12`; `D-Collab` trống +1 từ 20/12; audit `LICENSE_ASSIGNMENT.ENDED` của `L` có `inPlaceSwitch.grantTaskId`; `PLAN_SWITCH_APPLIED.after.mode = IN_PLACE`; `GET` Request: `planSwitch.outcome = IN_PLACE`; `GET` Assignment `N` và My Software mục `N.id`: `grantedOn = 20/12`; không tác vụ `REVOKE` | I | S2 |
| VD-3 | `D-Full` có 0 seat trống | X mở với `purchase: {}` | 201; seat mua và seat giữ của `D-Full` cùng +1, `freeToday` vẫn 0; đúng một `TOP_UP` trên `D-Full`; `L` vẫn mở | I | S2 |
| VD-4 | `RETURN` của `L` mở sau khi `RQ-B` được duyệt | X mở tác vụ | 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`, `details.revocationTaskId` = id tác vụ đó; không `N` | I | S2 |
| VD-5 | (a) `L.valid_from = granted_on = 17/12`; (b) `L` là quyền theo vai (fixture Đợt 3b); (c) kỳ `S` đếm `MEMBERS` (dựng kỳ `MEMBERS`, cam kết tháng, ngày thanh toán); (d) body `accountIdentifier` khác tài khoản `L`, và biến thể `accountIdentifier: ""` | X mở tác vụ | 409 `SWITCH_SAME_SUBSCRIPTION`, `reason` lần lượt `SOURCE_NOT_STARTED`, `ROLE_RIGHT`, `MEMBERS_COUNTING`, `ACCOUNT_DIFFERS` (cả hai biến thể); không `N` | I | S2 |
| VD-5(e) | `ProvisioningReplacementService` với `SeatTarget` tổng hợp `provisioningType = 'K4'` | gọi kiểm đổi tại chỗ | `reason = NOT_K2` | U | S2 |
| VD-6 | sau VD-1, `RETURN` của `L` mở ngày 19/12 | 19/12 X hoàn tất | 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`; `L`, `N`, tác vụ cấp không đổi | I | S2 |
| VD-7 | sau VD-1, `RETURN` của `L` mở rồi hoàn tất 18/12 (`L.valid_until = 18/12`) | 19/12 X hoàn tất tác vụ cấp | 200 ca (ii): `N.granted_on = 19/12`, `outcome = NOTHING_TO_REVOKE`; cam kết `RQ-A` chỉ có khoản `revocationTask:<id>`, không có `planSwitchInPlace:*` | I | S2 |
| VD-8 | sau VD-1 | X `report-failure` → `close-failed` | `N.failed_at` có, `N.valid_until = N.valid_from`; `L` không đổi; `D-Full` trống về như trước VD-1 | I | S2 |
| VD-10 | sau VD-2 | `LicensingSeatMonthApi.getSeatsOfMonth` tháng 12/2026 (ngày đọc 02/01/2027) | raw: `L` `heldFrom = 01/12`, `heldUntil = 20/12`; `N` `heldFrom = 20/12`, `heldUntil = null`; sau cắt tháng: `L` 19 ngày trên `D-Collab`, `N` 12 ngày trên `D-Full`; tổng 31, không ngày trùng | I | S2 |
| VD-11 | Cam kết 2026 của `RQ-A` (Collab, 310.000/tháng) và của `RQ-B` (Full, 620.000/tháng), id khác nhau; sau VD-2 | đọc `budget_commitment_releases` | cam kết `RQ-A`: đúng một khoản `REVOKED`, `reason_text = planSwitchInPlace:<id tác vụ cấp>`, **120.000** VND (12 ngày 20–31/12 của 310.000/31); cam kết `RQ-B`: không có khoản `REVOKED`; gọi lại `afterInPlaceSwitch` cùng dữ kiện không thêm khoản | I | S2 |
| VD-12 | đổi gói sang gói ở kỳ khác `S-khác` | X mở rồi hoàn tất | như hiện có: `REVOKE` `PLAN_SWITCH` hạn ngày cấp + 2 ngày làm việc; `N.switch_source_assignment_id` rỗng | I | S2 |
| VD-13 | `L` đã được chép sang kỳ sau `S′`, đích là `S` | X mở | 409 `SWITCH_SAME_SUBSCRIPTION` `SOURCE_ON_OTHER_PERIOD` | I | S2 |
| VD-14 | (a) `S` đã có kỳ sau ghi trước, `L` không được chép (`L.expected_end_date` trước ngày đầu kỳ sau); (b) kỳ `S` gói năm có `adjustment.point ≤ 19/12/2026 ≤ deadline`, kỳ sau `S′` bắt đầu 01/01/2027; mỗi dòng cũ 2 seat; thêm `P` (người F) trên `D-Collab`, `Q` (người G) trên `D-Full`, `expected_end_date` rỗng; `L.expected_end_date = N.expected_end_date = 31/12/2026`; sau VD-1, ngày 19/12 gọi `POST /api/v1/subscription-renewals` `outcome: 'AS_DECIDED'`, `lines` / `nextPeriod.lines` theo id dòng kỳ cũ = 1 + 1 ⟹ 2xx, `S.renewedById` có, chỉ chép `P′`, `Q′`; (c) sau VD-1, `L.valid_until = 31/12/2026` bằng SQL; (d) sau VD-1, chèn bằng SQL `L′` `RENEWAL_CARRY` `predecessor_id = L.id` trên kỳ khác, `valid_until` rỗng, `renewedById` của `S` vẫn rỗng | (a) X mở; (b), (c), (d) 20/12 X hoàn tất | (a) 409 `SWITCH_SAME_SUBSCRIPTION` `NEXT_PERIOD_RECORDED`, không `N`; (b) 409 `SWITCH_SOURCE_CHANGED` `NEXT_PERIOD_RECORDED`; (c) `ENDS_LATER`; (d) `CARRIED`; `L`, `N` không đổi | I | S2 |
| VD-15 | sau VD-1 (tác vụ `IN_PROGRESS`); ghi nghỉ việc E `BLOCK_NOW` ngày nghiệp vụ 18/12 (mẫu AC-17 `provisioning-grant-http.integration-spec.ts:342`), E `TERMINATED` | `GET /api/v1/offboarding-cases/{id}/rights`; `POST /api/v1/offboarding-cases/{id}/revocations` với `[L.id]` + `ACCOUNT_LOCK_EVIDENCE`; rồi `POST /api/v1/access-requests/{id}/cancellation` `cause: 'BENEFICIARY_LEFT'` + `CANCELLATION_EVIDENCE` riêng | tập `assignmentId` của `/rights` = `[L.id]`; revocations 200, đúng một `REVOKE` trên `L`; trước khi hủy `RQ-B` `EXECUTING`, `N` còn giữ seat; sau hủy `N.cancelled_at` có, `D-Full` trống về như trước | I | S3 |
| VD-16 | bảng sạch | SQL trực tiếp: (a) chèn `N` chờ trùng ngày `L` (cùng người, cùng tài khoản); (b) `L` (E, `a@`) kết thúc 10/12; `N` chờ (`switch_source = L.id`, `a@`, `valid_from = 05/12`); `K` cùng E, cùng kỳ, tài khoản `b@`, `valid_from = 11/12`, mở: `UPDATE N SET granted_on = 12/12`; (c) như (b) nhưng `K` **người khác**, cùng tài khoản chuẩn hóa `a@` (assert chèn `K` thành công): `UPDATE N SET granted_on = 12/12`; (d) chèn `N2` chờ thứ hai cùng `L` (kỳ đủ seat); (e) `UPDATE` đổi `switch_source_assignment_id` | (a) được; (b) `23P01` constraint `license_assignments_personal_no_overlap`; (c) `23P01` constraint `license_assignments_identifier_no_overlap`; (d) `23505` index `license_assignments_one_pending_switch`; (e) `55000` `license_assignments_immutable`. Assert cả SQLSTATE và tên constraint | D | S1 |
| VD-17 | hai giao dịch | lịch §9.1 | không `40P01`; kết quả từng lượt ở §9.1 | 2C | S4 |
| VD-21 | — | đọc `openapi.json` (`test/http/requests/access-request-get.http-spec.ts`) | schema `planSwitch.outcome` của `accessRequestGet` có enum `IN_PLACE` và mô tả §5.9; các schema brief không đổi; outcome runtime do VD-2 kiểm | U | S2 |
| VD-22 | sau VD-1; `L` thu hồi xong; (a) E có Request cấp thường `RQ-C` đã duyệt cho gói thứ ba trên `S`; (b) E là một dòng của Request nhóm `RQ-G` đã duyệt cho gói thứ ba trên `S` | X mở tác vụ cấp `RQ-C` / dòng E của `RQ-G` | 422 `LICENSE_ASSIGNMENT.OVERLAP`, `details.conflictingAssignmentId = N.id`; không hàng mới | I | S2 |
| VD-23 | sau VD-1; `RQ-B2` đổi sang gói khác cũng thay cho `L`, đã duyệt, dòng đích còn seat | X mở tác vụ cấp `RQ-B2` | 409 `SWITCH_SOURCE_BUSY` `SWITCH_PENDING`, `revocationTaskId: null`; đúng một `N`; `RQ-B2` không đổi trạng thái | I | S2 |
| VD-24 | sau VD-1; E là IT Admin (đủ điều kiện bật cờ máy, `machine-account.policy.ts`), X là IT Admin khác phụ trách thuê bao; bật cờ máy cho `L` qua route (assert 2xx) | 20/12 X hoàn tất | 409 `SWITCH_SOURCE_CHANGED` `MACHINE_ACCOUNT`; `L`, `N` không đổi | I | S2 |
| VD-25 | sau VD-1 | đọc `countHoldingByHolder` / `seatsNeededFacts` của `S` | chỉ tính `L`, không tính `N`; sức chứa `D-Full` vẫn trừ 1 | I | S3 |
| VD-26 | sau VD-1 | gọi thẳng `LicensingApi.openRevocation` trong `TransactionRunner` (mẫu `commitment-release-ledger-rule.integration-spec.ts:101–109`) trên `N` | `AssignmentNotOpenError`; không có `REVOKE(N)` | I | S3 |
| VD-27 | sau VD-1; SQL `UPDATE subscription_lines SET closed_on = '2026-12-18', closed_reason = 'ENDED'` cho `D-Full` | 20/12 X hoàn tất | 409 `SWITCH_SOURCE_CHANGED` `TARGET_NOT_SERVING`; `L`, `N` không đổi | I | S2 |
| VD-28 | E điều chuyển phòng hiệu lực **15/12/2026**, ghi trước khi dựng `RQ-B`; cam kết 2026 của `RQ-A` tháng 12 = 310.000 | sau hiệu lực; rồi dựng `RQ-B`, mở 17/12, hoàn tất 20/12 | sau hiệu lực: đúng một `TRANSFER_EFFECTIVE` 170.000 (`reason_text = transfer:<transferId>:assignment:<L.id>`), tháng 12 còn 140.000; sau hoàn tất: cam kết `RQ-A` **không** thêm khoản nào | I | S2 |
| VD-29 | (a) `L` có tài khoản `e@old-domain.vn`, miền `old-domain.vn` **không** trong danh sách miền công ty (assert trước); (b) fixture riêng: `RQ-B` ở `AWAITING_EXECUTION`, E đặt `TERMINATED` theo mẫu AC-17 | X mở tác vụ (body không có `accountIdentifier`) | (a) 201, `N.account_identifier = e@old-domain.vn`; (b) 409 `PROVISIONING.BENEFICIARY_DEPARTED`, không `N` | I | S2 |
| VD-30 | Kỳ `S` trả theo năm phục vụ 01/07/Y → 30/06/Y+1 (không ghi kỳ kế), `D-Collab` 310.000/tháng, `D-Full` 620.000/tháng; `L` (`RQ-A`, Collab) `expected_end_date = 30/06/Y+1`, `valid_until` rỗng; `RQ-B` (Full) không có ngày kết thúc trước 30/06/Y+1; cùng Cost Center, đã có ngân sách Y+1 ban hành; `N` mở 30/12/Y | (a) chạy lô cam kết đầu năm Y+1; (b) hoàn tất 05/01/Y+1 | (a) cam kết Y+1 của `RQ-A` và `RQ-B` đều có; **assert trước** `months` của cam kết Y+1 `RQ-A` = `Y+1-01 … Y+1-06` (lệch ⟹ GAP (d), dừng); (b) cam kết Y+1 `RQ-A`: đúng một `REVOKED` `planSwitchInPlace:<id tác vụ cấp>` = **1.820.000** (`270.000` cho 05–31/01 + `5 × 310.000`); cam kết Y+1 `RQ-B`: không có `REVOKED`, đúng một `LATE_GRANT` **80.000** (01–04/01 của 620.000/31) | I | S3 |
| VD-30(c) | Fixture VD-30 tới trước bước (a) | lịch §9.2 | cam kết `RQ-A/Y+1` giữ 1.860.000, **còn 40.000** VND; đúng một `REVOKED` 1.820.000 `planSwitchInPlace:<grantTaskId>` | 2C | S4 |
| VD-31 | E chỉ có `L`, `N` | đọc khi `N` chờ, rồi sau hoàn tất | `getSeatsHeldInPlans(E, [gói đích])`: `[]`, `0` khi chờ; `[N]`, `1` sau hoàn tất. `pageHeldSoftwareOf(E)`: `[L]`, `1` khi chờ; `[N]`, `1` sau. `openHolders(ngày)`: dòng của E `seats = 1` cả hai lúc | I | S3 |
| VD-32(a) | Fixture VD-7 tới trước bước hoàn tất (`N` chờ, `L` đã thu hồi xong, không quyền kế nhiệm), tài khoản `a@corp.example` cho `L`; B (không có việc mở) được gán `SPENDING_APPROVER` qua `PUT /api/v1/app-users/{id}/role` như `test/integration/licensing/role-right.integration-spec.ts`; X phụ trách dòng K2 thứ ba cùng kỳ, còn seat, tải bằng chứng hợp lệ | X gọi `roleRightGrant` cho B với `accountIdentifier = A@corp.example` | 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`; không Assignment mới; rồi hoàn tất `N` ⟹ 200 | I | S2 |
| VD-32(b) | `RoleRightGrantService` với mock: người nhận A là Người duyệt chi, nguồn K2 kỳ `S`, `personalOfPlan` trả `false`; truy vấn `N` đang chờ theo người trả một id, theo tài khoản trả một id | `grant` | `RoleRightError` `ALREADY_HELD` (kiểm theo người trước); `insert` không được gọi. Biến thể chỉ khớp tài khoản ⟹ `IDENTIFIER_IN_USE` | U | S2 |
| VD-33 | sau VD-1; người hưởng là IT Admin đang hoạt động, người gọi có vai IT Admin | `licenseAssignmentSetMachineAccount` `isMachineAccount: true` + `note` hợp lệ trên `N`; rồi hoàn tất `N`; gửi lại cùng body | lần 1: 409 `LICENSE_ASSIGNMENT.NOT_OPEN`, DB vẫn `false`; sau hoàn tất: 200, response và DB `true` | I | S3 |
| VD-34 | `L` mở, `N` chờ; cam kết HELD của `RQ-A` năm Y có đúng lát `Y-12`, số dư 310.000; đồng hồ §9.3 | hoàn tất `N` | `L.valid_until = 31/12/Y`; cam kết `RQ-A/Y`: đúng một `REVOKED` **10.000** VND, `reason_text = planSwitchInPlace:<grantTaskId>`, số dư **300.000** | I | S2 |
| VD-35 | (a) Request đích hợp lệ, `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskGrant`; (b) `N` chờ, `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskComplete`; (c) IT hợp lệ hoàn tất task id không tồn tại; (d) `accessRequestCancelForDeparture` body hợp lệ: người thiếu vai, rồi IT Admin với Request id không tồn tại; (e) fixture VD-15, IT Admin hủy hợp lệ | gọi | (a), (b) 403 `PROVISIONING.NOT_IN_CHARGE`; (c) 404 `PROVISIONING_TASK.NOT_FOUND`; (a)–(c) vắng `details.sourceAssignmentId`, `details.revocationTaskId`, DB không đổi; (d) 403, rồi 404 `ACCESS_REQUEST.NOT_FOUND`; (e) `N.cancelled_at` có, `RQ-B` `CANCELLED`, hàng `L` giữ nguyên | I | S2 |
| VD-39 | `test/integration/requests/year-start-in-place-switch.integration-spec.ts`. Fixture VD-30 (giá 310.000 / 620.000, `budgetYear` và số duyệt lưu cho năm sau như VD-30), nhưng ngày nghiệp vụ **05/01/Y+1** cho cả hoàn tất và lượt; **hoàn tất `N` trước** (assert lúc đó chưa có cam kết Y+1 nào, không có khoản trả nào) rồi chạy **lượt** `YearStartCommitmentsService.run(now)` tới `COMPLETED` | đọc cam kết Y+1 | `RQ-A`: số giữ lúc tạo **310.000** (lát `Y+1-01`, theo `keptAmountOf`; lệch ⟹ GAP (d), dừng); assert theo **thứ tự**: số dư **40.000** trước; rồi đúng một khoản `REVOKED` **270.000** `planSwitchInPlace:<grantTaskId>`. `RQ-B`: đúng một khoản `LATE_GRANT` **80.000** `grantAssignment:<N.id>`. Gọi `run` lần hai (trả `ALREADY_DONE`) và gọi lại listener bằng tay với cùng sự kiện: số khoản trả của hai cam kết không đổi | I | S3 |
| VD-41 | Đối chứng VD-39, `test/integration/requests/year-start-in-place-switch.integration-spec.ts`: (a) `RETURN` của `L` mở rồi **hoàn tất** 05/01/Y+1 (`L.valid_until = 05/01`), rồi cùng ngày hoàn tất `N` (ca (ii)), rồi chạy lượt; (b) như VD-39 (ca (i) ngày 05/01) nhưng `N` mở ngày **03/01/Y+1** (không phải 30/12, để carry ngày 03/01 không chọn `N` — điều kiện carry `validFrom < startDate`), và **sau** hoàn tất và trước khi chạy lượt, ghi kỳ kế **hồi tố** của `S` bắt đầu **03/01/Y+1** qua route ghi kết quả gia hạn hiện có (`POST /api/v1/subscription-renewals/:id/outcome`, `renewal-outcome.service.ts`), để carry tạo hàng kế nhiệm `L′` (`predecessor_id = L.id`, `valid_from = 03/01`, `valid_until = 05/01`) và lùi `L.valid_until` về **03/01**; assert ba mốc này trước (không dựng được qua route ⟹ GAP (d), dừng) | đọc bảng dấu vết, rồi cam kết Y+1 `RQ-A` | (a) bảng dấu vết **không** có hàng của tác vụ cấp; assert theo **thứ tự**: cam kết `RQ-A/Y+1` đã giữ **310.000**; **vắng** khoản `planSwitchInPlace:*`. (b) bảng dấu vết có đúng một hàng; số dư cam kết `RQ-A/Y+1` **40.000**, đúng một `REVOKED` 270.000 | I | S3 |
| VD-42 | `InPlaceSwitchYearStartListener` với mock: hai lần đổi, phạm vi `{RQ-A1}`, `{RQ-A2}`, Request đích `RQ-B1`, `RQ-B2` | listener chạy | `lockForYearStartCatchUp` gọi **một lần**, trước mọi `afterInPlaceSwitch` / `afterGrant`, với tập `[RQ-A1, RQ-A2, RQ-B1, RQ-B2]` sắp tăng và `year` của sự kiện | U | S3 |
| VD-40 | sau VD-1; (a) E gửi `POST /api/v1/access-requests` đổi gói sang gói thứ ba với `switchFromAssignmentId = N.id`; (b) đối chứng: F gửi với `switchFromAssignmentId = N.id` (quyền của người khác) | gửi | (a) HTTP 409 `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`, chi tiết chỉ `RQ-B`; **và** gọi thẳng `PlanSwitchFactsService.otherPlanFacts` cùng đầu vào ⟹ `invalidSource = NOT_GRANTED`, `facts.openOtherPlanRequest.requestId = RQ-B.id`; (b) 422 `ACCESS_REQUEST.SWITCH_SOURCE_INVALID`, `details.reason = NOT_HELD`; cả hai không tạo Request | I | S3 |
| VD-43 | sau VD-1 | đọc `RuleSeatsRepo.listOpen` (`employeeIds = [E]`), `ExpiryRevocationRepo.rightsToAsk`, `ExpiryQueueRepo.expired`, `ExpiryReminderRepo.candidates`, `ExpiryRenewalWindowRepo.candidates`, `RevocationReadRepo.countPersonalSeats`, `countPersonalSeatsWithoutCompletedTask`; chọn ngày đọc để `N.expected_end_date` rơi vào điều kiện của từng câu (assert trước `N.expected_end_date` khác rỗng) | `listOpen` = `[L.id]`; bốn câu hết hạn không có `N`; hai câu đếm = 1 | I | S3 |
| VD-44 | sau VD-1; `L` thu hồi xong; F (người khác) có Request cấp thường đã duyệt cho gói thứ ba trên `S` | X mở tác vụ cấp cho F với `accountIdentifier` = tài khoản của `N` viết hoa | 422 `LICENSE_ASSIGNMENT.IDENTIFIER_IN_USE`, `details.conflictingAssignmentId = N.id`; không hàng mới | I | S2 |
| VD-45 | sau VD-1; `L` thu hồi xong; chèn bằng SQL `K` cùng E trên `S`, tài khoản khác, đang mở | X hoàn tất `N` | 409 `SWITCH_SOURCE_CHANGED` `SUPERSEDED`; tác vụ vẫn `IN_PROGRESS`, `N.granted_on` rỗng | I | S2 |
| VD-36 | khôi phục deploy | bốn ca §3 "Khôi phục deploy" | đúng count và `COMPATIBLE` / `INCOMPATIBLE` từng ca | U + I (`recovery-target.policy.spec.ts`, `recovery-target-facts.integration-spec.ts`) | S1 |
| VD-37 | `AccessRequestGrantGate` với repo / seats mock | (a) `lockForInPlaceCompletion` với phạm vi `{RQ-A, RQ-R}` và `requestId = RQ-B`; (b) `confirmInPlaceScope` khi phạm vi đọc lại thêm `RQ-R2`; (c) `reportOutcome` `COMPLETED` có `inPlaceSwitch` | (a) `lockIdsInOrder` gọi **một lần** với id tăng dần gồm cả ba; (b) `TransientDatabaseError`; (c) thứ tự gọi: `seats.lockInPlaceCommitments` → `seats.afterGrant` → `settlement.settleOutcomeEffects` (nhận `facts.inPlaceSwitch`) → `seats.afterInPlaceSwitch` | U | S2 |
| VD-38 | `ProvisioningGrantCompletion` với mock | `write` cho tác vụ có `switchSourceAssignmentId` | thứ tự gọi: gắn bằng chứng → `readSource` → `lockForInPlaceCompletion` → `prepare` → `confirmInPlaceScope` → `markCompleted`; tác vụ không có nguồn: không gọi hai method cổng | U | S2 |

### 9.1. Lịch hai kết nối VD-17 (S4)

Dùng `readLockWaits` / `waitForLockShape` (`test/support/lock-wait.ts`). `holder` giữ khóa hàng thật trên session riêng; observer riêng. Mỗi lượt: gửi request thứ nhất; chờ cạnh `PID₁ → holder`; rồi mới gửi request thứ hai; chờ cạnh `PID₂ → holder` **hoặc** `PID₂ → PID₁` (lần poll thứ hai gọi với `excludePids = [observer, holder, PID₁]`, chấp nhận `blockedBy` chứa `holder` hoặc `PID₁`). Barrier ≤ 2.500 ms tính tới lúc nhả `holder`; sau `ROLLBACK` chờ hai HTTP xong ≤ 10.000 ms; `finally` rollback và đợi hai HTTP. Không thêm điểm móc vào mã sản phẩm. Cần mở rộng `lock-wait.ts` để đo cạnh `PID₂ → PID₁` ⟹ được (allowlist S4).

- **(a) hoàn tất ‖ mở `RETURN` trên `L`.** `holder` khóa kỳ `S` `FOR UPDATE`. Lượt 1: hoàn tất trước, `RETURN` sau ⟹ hoàn tất 200, `RETURN` 409 `RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE` `NOT_OPEN`. Lượt 2 (dữ liệu mới): đảo ⟹ `RETURN` 201, hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`.
- **(b) hoàn tất ‖ người gửi rút `RQ-B`.** `holder` khóa tác vụ cấp `FOR UPDATE`. Lượt 1: rút trước ⟹ rút 409 `ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION`, hoàn tất 200. Lượt 2: hoàn tất trước ⟹ hoàn tất 200, rút 409 `ACCESS_REQUEST.GRANT_COMPLETED`. Cả hai: đúng một lần đổi.
- **(c) hoàn tất ‖ lô thu hồi seat ít dùng.** Seat `A` đứng trước `L` theo `compareSeatLockOrder` (kiểm trước barrier); `expectedEndDate` của `A`, `L` là `null`; khuyến nghị `A`, `L` ở `AWAITING_DECISION`, trưởng phòng quyết thu hồi cả lô; `holder` khóa kỳ `S`.
  - Lượt 1 — lô thắng, không có `REVOKE(L)` trước: gửi lô, rồi hoàn tất ⟹ lô 2xx (`REVOKE(A)`, `REVOKE(L)`), hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`.
  - Lượt 2 — bắt khóa 3b (MUT-14): `L` có `REVOKE` nguồn `RETURN` `QUEUED` mở sau `N`; gửi lô trước, rồi hoàn tất ⟹ không `40P01`, xong trong hạn; lô 2xx (thêm lý do vào `REVOKE(L)`), hoàn tất 409 `SWITCH_SOURCE_BUSY`.
  - Lượt 3 — hoàn tất thắng: không có `REVOKE(L)`; hoàn tất trước, rồi lô ⟹ hoàn tất 200; lô 409 `GHOST_SEAT.SEAT_NOT_REVOCABLE`, rollback cả lô (không có `REVOKE(A)`).

### 9.2. Lịch VD-30(c) (S4, `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts`)

1. Fixture VD-30, ghim `RQ-B.id < RQ-A.id` (UUID cố định khi tạo); không có Request nào khác của tổ chức có id lớn hơn `RQ-B.id` mà lô cam kết chọn (assert trước).
2. Barrier: `jest.spyOn(app.get(BudgetsApi), 'holdYearStart')` bọc hàm gốc: ghi lại `items` của lời gọi, báo "đã tới barrier", rồi chờ một promise test **trước khi** gọi hàm gốc.
3. Kết nối lô: chạy `TransactionRunner.run(async (tx) => { batchPid = (SELECT pg_backend_pid()); return YearStartCommitmentsBatchService.commitBatch(tx, pass, RQ-B.id) })` với `pass = { organizationId, year: Y+1, now, today: 'Y+1-01-05' }` (mẫu `test/integration/budgets/k1-annual-allocation.integration-spec.ts:230`); giữ promise của lô. Chờ **đua** giữa "đã tới barrier" và promise của lô, deadline **2.000 ms** từ lúc khởi chạy lô: lô kết thúc trước barrier (vd. `judged === null`) hoặc hết hạn ⟹ test lỗi pha dựng (không phải kết quả nghiệp vụ). Tới barrier ⟹ assert `items` có `RQ-A`, không có `RQ-B`.
4. Tại barrier, trên kết nối observer (giao dịch riêng, rollback ngay): `SELECT 1 FROM access_requests WHERE id = RQ-A FOR UPDATE NOWAIT` ⟹ phải lỗi `55P03` (lô đang giữ `RQ-A`); `... WHERE id = RQ-B FOR UPDATE NOWAIT` ⟹ phải thành công (lô không giữ `RQ-B`). Ngày nghiệp vụ 05/01/Y+1; gửi hoàn tất `N` (HTTP). Chờ, deadline **2.000 ms** từ lúc gửi (dưới `DB_LOCK_TIMEOUT_MS = 3000`), **một trong hai**: (i) `waitForLockShape(observer, excludePids = [observerPid, batchPid], null, (w) => w.blockedBy.includes(batchPid), …)` thấy một backend (của database test này, `readLockWaits` đã lọc `current_database()`) chờ `batchPid` — đó là giao dịch hoàn tất, dù Prisma dùng lại kết nối nào trong pool; (ii) HTTP hoàn tất đã trả. Nhả barrier trong `finally` ngay khi một trong hai xảy ra hoặc hết hạn; đợi promise lô và HTTP đều xong (thu cả lỗi). Bước 3 và 4 chung một khối `try/finally` (nhả barrier, rollback observer, chờ mọi promise đã khởi chạy).
5. Bản chuẩn: (i) xảy ra; lô commit; hoàn tất trả **200** (assert trước). Rồi assert theo **thứ tự**: số dư cam kết `RQ-A/Y+1` = **40.000**; giữ 1.860.000; đúng một `REVOKED` 1.820.000 `planSwitchInPlace:<grantTaskId>`.
6. MUT-19 (§10): (ii) xảy ra (hoàn tất không chờ, cam kết Y+1 chưa tồn tại nên không hoàn), hoàn tất vẫn **200**; lô ghi 1.860.000 sau ⟹ assertion số dư (bước 5) đỏ: 1.860.000 thay 40.000.

### 9.3. Đồng hồ VD-34 (S2)

Không dùng `pretendBusinessToday` (nó cố định mọi lời gọi). Dựng hai pha bằng một spy:

- `day = 'Y-12-31'`; `jest.spyOn(app.get(OrganizationContextService, { strict: false }), 'businessToday').mockImplementation(async () => day)`.
- `const gate = app.get(AccessRequestGrantGate); const original = gate.reportOutcome.bind(gate); jest.spyOn(gate, 'reportOutcome').mockImplementation(async (...args) => { day = 'Y+1-01-01'; return original(...args); })`.
- Hoàn tất `N`: `completedOn` (tính ở `prepare`, trước `reportOutcome`) = 31/12/Y; mọi lời gọi ngày trong listener = 01/01/Y+1.
- Khôi phục spy trong `finally`. Assert: `L.valid_until = 31/12/Y`; cam kết `RQ-A/Y` số dư **300.000** trước; rồi đúng một `REVOKED` 10.000.
- MUT-18 (năm của `afterInPlaceSwitch` lấy `fiscalYearOf(businessToday(now))`): `lockSeatCommitments` từ Y+1 bỏ cam kết năm Y ⟹ số dư vẫn 310.000 ⟹ đỏ.

## 10. Đột biến bắt buộc (`MUT-n`)

Chạy trên máy (PostgreSQL 17 cô lập, `test/README.md`), hoàn tác ngay; chỉ đạt khi đỏ **đúng assertion đích** sau khi fixture / barrier hợp lệ. Máy không chạy được ⟹ nhánh `mut/d4-<n>` + `gh workflow run ci.yml --ref mut/d4-<n>` (ghi T0, `headSha`, run ID, job trước khi xóa nhánh).

| MUT | Đột biến | Test phải đỏ — assertion |
| --- | --- | --- |
| MUT-1 | Hoàn tất bỏ kiểm `REVOKE` sống | VD-6 — 409 `SWITCH_SOURCE_BUSY` (nhận 200) |
| MUT-2 | Hoàn tất không kết thúc `L` | VD-2 — 200 (nhận 409 `SUPERSEDED` / lỗi) |
| MUT-3 | Kết thúc `L` ở ngày mở thay `completedOn` | VD-10 — `L` 19 ngày (nhận 16) |
| MUT-5 | `afterInPlaceSwitch` không được gọi | VD-11 — khoản `REVOKED` 120.000 (không có) |
| MUT-6 | Hoàn tất coi ca (v) như ca (i) | VD-14(c) — 409 `ENDS_LATER` |
| MUT-8 | Migration: `personal_no_overlap` chỉ còn `switch_source_assignment_id IS NULL` (bỏ vế `granted_on IS NOT NULL`) | VD-16(b) — `23P01` đúng tên constraint |
| MUT-12 | `personalSeatsOf` bỏ lọc `N` đang chờ | VD-15 — tập `/rights` = `[L.id]` |
| MUT-13 | Bỏ E3 ở đường cấp K2 thường (§5.5 điểm 2) | VD-22 — 422, `conflictingAssignmentId = N.id` |
| MUT-14 | `beforeLock` giữ khóa `REVOKE(L)` cho tác vụ tại chỗ | VD-17(c) lượt 2 — cả hai trả trong hạn, lô 2xx, hoàn tất 409 BUSY |
| MUT-15 | Bỏ `givenAtTransfer` trong `afterInPlaceSwitch` | VD-28 — vắng khoản `planSwitchInPlace:*` |
| MUT-16 | Bỏ lọc `N` ở `pageHeldOfPlans` | VD-31 — `[]`, `0` khi chờ |
| MUT-17 | Bỏ hai phép đọc E3 ở đường cấp quyền theo vai (§5.5 điểm 3) | VD-32(a) — 409 (nhận 201); VD-32(b) — `ALREADY_HELD` (insert được gọi) |
| MUT-18 | Năm của `afterInPlaceSwitch` = `fiscalYearOf(businessToday(now))` | VD-34 — số dư 300.000 |
| MUT-20 | Xóa đúng một câu `await this.completedListeners.emit(tx, pass)` trong `YearStartCommitmentsService.step`; giữ fixture, lô, `holdYearStart` | VD-39 — số dư `RQ-A` 40.000 (nhận 310.000) |
| MUT-21 | Ghi dấu vết `license_assignment_in_place_switches` cả ở ca (ii) (bỏ điều kiện "chỉ ca (i)") | VD-41(a) — bảng dấu vết không có hàng (assertion đầu) |
| MUT-19 | Trong `AccessRequestGrantGate.lockForInPlaceCompletion` chỉ bỏ câu `await this.repo.lockIdsInOrder(tx, ids)`; giữ phép tính và giá trị trả về `ids`, `confirmInPlaceScope`, khóa `RQ-B` ở `reportOutcome` | VD-30(c) — hoàn tất 200 rồi số dư 40.000 (nhận 1.860.000) |

MUT-4, 7, 9 (bỏ theo E5), MUT-10, 11 (làn T) không thuộc bản này.

## 11. Task và allowlist (đường dẫn repo-relative)

Thứ tự S1 → S2 → S3 → S4. Mốc CI: sau S1; **một mốc chung sau S3** (không chạy CI giữa S2 và S3); cuối làn sau S4. Cần sửa tệp ngoài danh sách của task ⟹ GAP, dừng task đó.

**S1 — migration, cột, wire, khôi phục deploy** (VD-16, VD-36; assertion wire `GET /api/v1/license-assignments` không có `switchSourceAssignmentId`):

- `prisma/migrations/20261231010600_licensing_in_place_plan_switch/migration.sql` (mới), `prisma/models/licensing.prisma`, `prisma/models/organization.prisma` (quan hệ ngược của `Organization` tới `LicenseAssignmentInPlaceSwitch`), `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER`: `LicenseAssignmentInPlaceSwitch → licensing`), `src/infrastructure/database/database-role-judgement.ts` (`RUNTIME_TABLE_EXCEPTIONS`: `license_assignment_in_place_switches` chỉ `SELECT, INSERT` — bảng chỉ chèn, H7 `database-business.md:59–63`)
- `src/modules/licensing/public/licensing.types.ts`, `src/modules/licensing/assignment/assignment-record.mapper.ts`, `src/modules/licensing/assignment/assignment.policy.ts`, `src/modules/licensing/assignment/assignment.mapper.ts`
- fixture: `src/modules/licensing/assignment/assignment.policy.spec.ts`, `src/modules/licensing/machine-account/machine-account.policy.spec.ts`
- `Dockerfile`, `src/modules/installation/public/recovery-target.policy.ts`, `src/modules/installation/public/recovery-target.policy.spec.ts`, `src/modules/installation/migration-preflight/migration-preflight.repo.ts`, `test/integration/installation/recovery-target-facts.integration-spec.ts`, `docs/guides/containers.md`
- test mới: `test/integration/licensing/plan-switch-in-place-db.integration-spec.ts`

**S2 — mở, hoàn tất, tiền, E3, mã lỗi, hiển thị** (VD-1 → VD-8, VD-5(e), VD-10 → VD-14, VD-21, VD-22 → VD-24, VD-27 → VD-29, VD-32, VD-34, VD-35, VD-37, VD-38):

- Licensing: `src/modules/licensing/provisioning/tasks/provisioning-replacement.service.ts`, `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.ts`, `src/modules/licensing/provisioning/tasks/provisioning-holder.service.ts`, `src/modules/licensing/provisioning/tasks/provisioning-grant-completion.service.ts`, `src/modules/licensing/provisioning/tasks/in-place-switch-completion.service.ts` (mới) + `in-place-switch-completion.service.spec.ts` (mới), `src/modules/licensing/provisioning/provisioning-task.repo.ts`, `src/modules/licensing/provisioning/provisioning-task.types.ts`, `src/modules/licensing/provisioning/provisioning.dto.ts`, `src/modules/licensing/provisioning/provisioning.http-errors.ts`, `src/modules/licensing/provisioning/tasks/provisioning-tasks.controller.ts`, `src/modules/licensing/assignment/assignment.service.ts`, `src/modules/licensing/assignment/assignment.repo.ts` (`NewAssignment`, `insert`, truy vấn E3, `recordInPlaceSwitch` mới), `src/modules/licensing/assignment/assignment-end.service.ts` + `assignment-end.service.spec.ts` (mới), `src/modules/licensing/assignment/assignment.policy.ts`, `src/modules/licensing/assignment/pending-in-place-switch.ts` (mới), `src/modules/licensing/my-software/my-software.repo.ts`, `src/modules/licensing/my-software/my-software.service.ts`, `src/modules/licensing/role-right/role-right-grant.service.ts`, `src/modules/licensing/licensing.module.ts`, `src/modules/licensing/public/licensing.types.ts`, `src/modules/licensing/public/licensing.errors.ts`, `src/modules/licensing/public/licensing.extension-points.ts`
- Requests: `src/modules/requests/grant/access-request-grant.listener.ts`, `src/modules/requests/grant/seat-release.service.ts`, `src/modules/requests/grant/seat-release.policy.ts`, `src/modules/requests/grant/grant-settlement.service.ts`, `src/modules/requests/plan-switch/plan-switch-revocation.service.ts`, `src/modules/requests/access-request/access-request.repo.ts`, `src/modules/requests/request-view/access-request-view-facts.service.ts`, `src/modules/requests/access-request/access-request.dto.ts`
- Chung: `src/app/messages/requests-spend.messages.ts`, `src/app/messages/requests-spend.messages.spec.ts`, `test/support/grant-gate-stand-in.ts`, `test/support/openapi-example-route-codes-licensing.ts`, `test/support/openapi-example-route-codes-provisioning-evidence.ts`, `openapi.json`
- Spec bị ảnh hưởng: `src/modules/licensing/provisioning/tasks/provisioning-grant-completion.service.spec.ts`, `provisioning-switch-same-sub.service.spec.ts`, `provisioning-grant-writer.service.spec.ts`, `provisioning-complete-lock.service.spec.ts` (hai probe cũ `switchSourceAssignmentId: null`, giữ assertion khóa 3b cho đổi khác kỳ), `provisioning-grant-members.service.spec.ts` (mock hai phép đọc E3 trả không xung đột; giữ `recordMember` trước `createFromRequest`), `provisioning-grant-take-seat.service.spec.ts` (dữ kiện `FIXED`, holder, mock E3; giữ `buyForItems`, `notifySeatsBought`, lỗi thiếu dòng) — cùng thư mục `src/modules/licensing/provisioning/tasks/`; `src/modules/licensing/my-software/my-software.service.spec.ts`; `src/modules/licensing/assignment/assignment.policy.spec.ts`; `src/modules/requests/plan-switch/plan-switch-revocation.service.spec.ts`; `src/modules/requests/grant/access-request-grant.listener.spec.ts`; `src/modules/licensing/role-right/role-right-grant.service.spec.ts` (mới, VD-32(b))
- Test: `test/integration/licensing/plan-switch-in-place.integration-spec.ts` (mới), `test/http/requests/access-request-get.http-spec.ts`, `test/integration/licensing/plan-switch-provisioning.integration-spec.ts` (AC-11: 409 ⟹ 201 theo VD-1, thân commit `SPEC-S 2.0 §5.1: 409 ⟹ 201`)
- Tài liệu sinh / module card: `docs/generated/module-graph.md` (`pnpm arch:graph`), `src/modules/licensing/README.md`, `src/modules/requests/README.md` (hành vi đổi cùng kỳ, hai method hook mới).
- **Không** sửa `src/modules/licensing/role-right/role-right.http-errors.ts`, `src/modules/requests/step-routing/step-reassignment.repo.ts`, `src/modules/licensing/provisioning/revocation-completion.service.ts`.

**S3 — `N` đang chờ trong đường đọc, cổng thu hồi, cờ máy, lô đầu năm** (VD-15, VD-25, VD-26, VD-30, VD-31, VD-33, VD-40 ở `test/integration/licensing/plan-switch-in-place-reads.integration-spec.ts` (mới, tách vì giới hạn dòng), **mỗi VD một `it` riêng**; VD-39, VD-41 ở `test/integration/requests/year-start-in-place-switch.integration-spec.ts`; VD-42 ở `src/modules/requests/grant/in-place-switch-year-start.listener.spec.ts`):

- `src/modules/licensing/provisioning/revocation-read.repo.ts`, `src/modules/licensing/provisioning/revocation.service.ts`, `src/modules/licensing/assignment/rule-seats.repo.ts`, `src/modules/licensing/assignment/assignment.repo.ts` (`countHoldingByHolder`, `personalHoldingsIn`, `pageHeldOfPlans`, `openHolders`), `src/modules/licensing/expiry/expiry-queue.repo.ts`, `src/modules/licensing/expiry/expiry-reminder.repo.ts`, `src/modules/licensing/expiry/expiry-renewal-window.repo.ts`, `src/modules/licensing/expiry/expiry-revocation.repo.ts`, `src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo.ts`, `src/modules/licensing/machine-account/machine-account.policy.ts`, `src/modules/licensing/machine-account/machine-account.policy.spec.ts`, `src/modules/licensing/machine-account/machine-account.controller.ts`, `openapi.json`, `docs/generated/module-graph.md`, `src/modules/licensing/README.md`, `src/modules/requests/README.md`; §5.10: `src/modules/requests/year-start-commitments/year-start-commitments.service.ts` + `year-start-commitments.service.spec.ts` (constructor, phát sự kiện), `src/modules/requests/public/requests.extension-points.ts` (token + kiểu sự kiện), `src/modules/requests/grant/in-place-switch-year-start.listener.ts` (mới) + `.spec.ts` (mới), `src/modules/requests/grant/seat-release.service.ts` (`lockForYearStartCatchUp`), `src/modules/requests/requests.module.ts` (provider), `src/modules/licensing/public/licensing-open-grants.api.ts`, `src/modules/licensing/public/licensing.types.ts` (`CompletedInPlaceSwitch`), `src/modules/licensing/provisioning/open-grants/open-grant-task.service.ts`, `src/modules/licensing/provisioning/open-grants/open-grant-task.repo.ts`, test `test/integration/requests/year-start-in-place-switch.integration-spec.ts` (mới, VD-39, VD-41), `test/integration/licensing/plan-switch-in-place-reads.integration-spec.ts` (mới), `src/modules/licensing/assignment/pending-in-place-switch.ts`, `src/modules/licensing/assignment/in-place-switch.repo.ts`
- Tách tệp: `isPendingInPlace`, `NOT_PENDING_IN_PLACE`, `SQL_NOT_PENDING_IN_PLACE` nằm ở `pending-in-place-switch.ts` (không truy vấn DB); `in-place-switch.repo.ts` chỉ giữ câu đọc / ghi. Policy không import từ tệp `.repo`.

**S4 — đồng thời** (VD-17, VD-30(c)): `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts` (mới), `test/support/lock-wait.ts`. Không sửa mã sản phẩm.

**Giữ nguyên hành vi #282:** `RevocationOpeningQuery.lock` (REVOKE → Assignment → đọc / khóa lại REVOKE; nhánh `CLOSED_FAILED` với `{ id, closedAt }` và `reopenFailedClosedUntil`), `RevocationReadRepo.findClosedFailedRevocationFor`, `AssignmentRepo.openRoleRights`, `RoleRightEndService` (đọc mốc thôi vai sau `employees → app_users`). Sửa `assignment.repo.ts` / `revocation-read.repo.ts` chỉ ở các hàm nêu trên. Hồi quy chạy theo **tệp + tên đầy đủ**: `test/integration/licensing/role-right-end-again.integration-spec.ts` (VD-29 … 29h của Đợt 3b), `test/integration/licensing/role-right.integration-spec.ts`, `src/modules/licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.spec.ts` (VD-29e/f của Đợt 3b).

## 12. Bộ giao, kiểm, dừng

**Bộ giao (đã kiểm):**

| Giá trị | Đã kiểm |
| --- | --- |
| SHA bắt đầu | `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e` (tổ tiên của `origin/dev`; sau nó chỉ có commit tài liệu #283, #284) |
| SHA tích hợp phải là tổ tiên | P1 `40584f259`, ledger M1/M2 `61860dbd3`, P2-Bảo `8dae2b7a2`, P2-Neon `efe5e9587`, T5 test `8ece91aa7`, làn T `ae8d5b0cd`, #282 `8e28d5dc8` |
| OpenAPI | **511** operation; ghi tập `(method, path, operationId)` vào PROGRESS ở đầu làn, cuối làn so **bằng đúng** tập này |
| Migration | `20261231010600_licensing_in_place_plan_switch`; M1/M2 có trong cây và `scripts/verify/merged-migrations.txt` |

Nhánh: `git switch -c feat/d4-doi-goi 8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`. Không rebase giữa làn; `dev` có commit mã mới ⟹ hỏi điều phối. **Được phép đúng một lần** `git merge origin/dev` trước khi push mốc 2, sau khi PR nâng `mysql2` đã merge (bước `pnpm audit` của CI chặn nếu thiếu); sau merge chạy `pnpm install --frozen-lockfile`, sinh lại `openapi.json` / `module-graph.md` nếu lệch. Kiểm khi bắt đầu: các SHA trên là tổ tiên; `AssignmentRecord.roleRight` có; `hasStandardDeadline` nhận `ROLE_ENDED`; DTO có `sharedPoolLines.roleRight`. Thiếu ⟹ ghi `CHƯA-BẮT-ĐẦU` và dừng.

**Kiểm mỗi mốc:** `be-quick-check`; `pnpm test:integration -- <tệp test của task>` trên PostgreSQL 17 cô lập (`D18-AL`); S1: `pnpm prisma:generate` trước typecheck; `pnpm openapi:export` khi đổi DTO / mô tả / mã lỗi; S2, S3: `pnpm arch:graph` (sinh lại `docs/generated/module-graph.md` — generator đếm số câu import) và `pnpm arch:docs:check`; `pnpm arch:routes` chỉ khi đổi method / path / handler / service controller gọi; `pnpm arch:check`; `pnpm check` (CI kiểm drift tài liệu sinh). CI: `gh workflow run ci.yml --ref feat/d4-doi-goi` (push không tự chạy CI); ghi T0 trước dispatch, lấy run ID mới theo workflow + nhánh + `workflow_dispatch`, đối chiếu `headSha`, `gh run watch <ID> --exit-status -i 30`, một run mỗi lần. Nightly trên SHA cuối: `gh workflow run nightly.yml --ref feat/d4-doi-goi -f ref=<SHA 40 ký tự>`.

**Test và kỳ vọng:** mỗi VD ≥ 1 test, tên `it` bắt đầu bằng mã VD (kể cả hậu tố ca, vd. `VD-14(c)`); không sửa kỳ vọng VD. Test cũ đổi kỳ vọng chỉ khi SPEC đổi đúng hành vi đó; thân commit `SPEC-S 2.0 §<mục>: <cũ> ⟹ <mới>`. Đã biết phải đổi: AC-11 và `provisioning-switch-same-sub.service.spec.ts` (kiểm ca từ chối cụ thể có `reason`, mapping 409 có `details.reason`, hồi quy khác kỳ vẫn qua; constructor theo chữ ký mới).

**Ngoại lệ allowlist ở mọi task:** `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PROGRESS-D4-S.md` và `D:/FPT/FALL2026/NOTE MD/logs.txt` (tệp bàn giao). Bước integration cục bộ theo §12 (lệnh `pnpm test:integration -- <tệp>`), ưu tiên hơn hướng dẫn của `be-quick-check`.

**Bàn giao:** `PROGRESS-D4-S.md` trong gói (mỗi task một dòng: commit, lệnh, kết quả; link CI / nightly; bảng MUT; bảng `GAP-n`; tập operation đầu / cuối), một dòng `NOTE MD/logs.txt`. Dừng chờ điều phối review. Không mở PR, không merge.

## 13. Quyết định

| D | Nội dung | Nguồn |
| --- | --- | --- |
| D4-7 | `L` có tác vụ thu hồi khác (mọi nguồn) ⟹ 409, ở mở (báo sớm) và hoàn tất (có hiệu lực) | `D16-AU` |
| D4-11 | Giữ seat đích bằng hàng chờ `N` + cột `switch_source_assignment_id` | `D16-AY` |
| D4-12 | Chỉ kỳ `FIXED` | `D16-AY` |
| D4-13 | Giữ mã `SWITCH_SAME_SUBSCRIPTION` + `details.reason` | `D16-AY` |
| D4-14 | Hoàn tất khi `L` đã đổi ⟹ 409 `SWITCH_SOURCE_CHANGED`, IT đóng tác vụ | `D16-AY` |
| D4-15 | Không thêm thông báo | `D16-AY` |
| D4-16 | Hoàn cam kết lý do `REVOKED`, tham chiếu `planSwitchInPlace:<task>` | `D16-AY` |
| D4-17 | `L` bắt đầu hôm nay / chưa bắt đầu ⟹ từ chối lúc mở | `D16-AY`, `D16-AZ` E5 |
| D4-18 | `REVOKE` sống lúc hoàn tất ⟹ 409 | `D16-AY` |
| D4-19 | Tài khoản = của `L` | `D16-AY` |
| D4-20 | Không kiểm lại miền công ty cho tài khoản `L` | `D16-BA` |
| E1–E5 | `N` chờ không là quyền đang giữ; kiểm kỳ sau lúc hoàn tất; chặn cấp chen; ngày cấp hiển thị; gộp lý do | `D16-AZ` |
| — | `GET /license-assignments` giữ `N` | `D17-B` |
| — | Đường đọc Loại / Giữ của §5.6 | `D17-C` |
| — | E3 ở cấp quyền theo vai; cờ máy trên `N` | `D18-AJ`, `D18-AK` |
| — | Integration chạy máy | `D18-AL` |
| D21-12 | (Dấu vết lưu bền bảng `license_assignment_in_place_switches`, `egm/34`.) Đổi tại chỗ hoàn tất trước khi lượt cam kết đầu năm ghi cam kết ⟹ hoàn bù theo ngày ở bước cuối của lượt (chỉ đổi tại chỗ; thu hồi / cấp muộn thường ⟹ backlog). Owner giữ B sau khi biết 4 lỗi của thiết kế đầu (`egm/32`), chọn thiết kế lại | Owner B, 21/12 |

**Lựa chọn kỹ thuật của bản 2.0** (không đổi nghiệp vụ, ghi để EGM soát):

- T-1. Phạm vi khóa Request = phạm vi tiền của `L` (Request gốc + gia hạn của cả chuỗi) ∪ `RQ-B`, dựng từ một hàm `inPlaceCoverageInput` dùng chung với hoàn tiền; kiểm lại **sau** khóa `L` (tầng 8); lệch ⟹ 503, không tự thử lại (§5.3). Loại phương án "chỉ khóa `RQ-B`" vì VD-30(c) cho thấy lô đầu năm ghi cam kết của Request gốc trong lúc hoàn tất bỏ qua khoản hoàn (sai tiền). Chi phí: số Request bị khóa = 1 Request cấp + số Request gia hạn gắn chuỗi (thường một mỗi kỳ đã gia hạn) + `RQ-B`; số hàng cam kết bị khóa ở tầng 9 = tổng số năm có cam kết của các Request đó (khóa hai pha lấy mọi năm của từng Request). `chainOf` truy ngược không giới hạn độ sâu; chuỗi trong demo ≤ vài hàng. `coverageOf` đọc lại một câu. Không truyền tập id từ cổng sang bước khóa tiền vì `afterInPlaceSwitch` phải dùng cùng hàm với `afterRevocation`.
- T-2. Khóa tầng 9 một lượt bằng `lockSeatCommitments` có sẵn trước `afterGrant` (§5.4). Lập luận đúng trong phạm vi API dùng chung (khóa hàng cam kết theo `(requestId, year)` rồi mới khóa lát tháng). Giới hạn đã biết, **không thuộc gói này** (đưa backlog): bảng tầng 9 của `database-business.md` ghi "năm, rồi id" nhưng `lockSeatCommitmentsWithIds` khóa theo `requestId` rồi năm cho mọi caller; seat-month (`seat-month-subscription.service.ts:188,210`) khóa thêm cam kết của lần tính trước theo `commitmentId` sau tập hiện tại — giả thuyết đảo thứ tầng 9 khi hai tập giao nhau chưa tái hiện, tồn tại từ trước, không do làn S thêm. **Điều phối quyết hoãn** kiểm giao tập này tới gói backlog riêng (không chặn làn S).
- T-3. VD-32(b) kiểm ở mức unit: qua route không dựng được Người duyệt chi có `N` đang chờ của chính mình (§2). Phép kiểm theo người vẫn giữ để phòng dữ liệu sai.
- T-4. VD-34 tách hai pha ngày bằng spy `businessToday` + spy `reportOutcome`, không giả `Date` toàn cục (tránh làm hỏng xác thực token).

## 14. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 → 1.5 | 17–21/12 | Xem `SPEC.md` (lịch sử): R9 hướng C, EGM 7 vòng, readiness `egm/15` → `egm/29` |
| 2.0 | 21/12 | Viết lại một bản cho làn S trên `8e28d5dc8`: gộp §4–§24; cổng khóa Request theo phạm vi tiền của cả chuỗi + kiểm lại sau tầng 8 (`egm/29` C2); khóa tầng 9 một lượt; VD-32(b) chuyển unit (`egm/29` C1); lịch VD-30(c) theo PID lô và thứ tự assertion (C3); VD-34 hai pha ngày; `personalHoldingsIn` Loại `N`; `TARGET_NOT_SERVING` thuộc `SWITCH_SOURCE_CHANGED`; chuỗi `vi`/`en` nguyên văn; allowlist repo-relative một bản; thêm VD-36 → VD-38 |
| 2.0.1 | 21/12 | Sửa theo EGM design `egm/30`: MUT-19 chỉ bỏ câu khóa trong cổng; lịch VD-30(c) có deadline từ lúc khởi chạy lô, định danh backend mới, assert 200 trước số dư; `EndInput` kiểu hợp loại trừ; `readSource` kiểm chuỗi; T-1/T-2 ghi lý do, chi phí, giới hạn; ca hoàn tất trước lô đầu năm chờ Owner (`D21-12`) |
| 2.0.2 | 21/12 | Owner `D21-12` = B: §5.10 lô đầu năm hoàn bù cho đổi tại chỗ đã hoàn tất trước lô; VD-39, MUT-20; allowlist S3 |
| 2.0.3 | 21/12 | Sửa theo EGM codebase-details `egm/31`: `afterInPlaceSwitch` gọi từ `AccessRequestGrantGate` sau `settleOutcomeEffects` (tránh vòng capability); `IN_PLACE` vào `PlanSwitchRevocationResult`; thu hẹp `requestId`; `findLineWithPeriodByPlan` / `lockPeriodsAndLines` đúng kiểu; `EndInput` giữ cho `shorten`; khóa cam kết hai pha; lập luận phạm vi có `SWITCH_PENDING`, `successor_assignment_id`; holder sớm chỉ hai nhánh; §5.6 thêm `existingOf`, `pageOf`, ba consumer `notEndedBy`, nguồn `N` ở `PlanSwitchFactsService` (VD-40); `module-graph.md`, README, `prisma:generate`; VD-30(c) định danh chờ theo `batchPid` + kiểm `NOWAIT`; mốc |
| 2.0.4 | 21/12 | Sửa theo readiness `egm/32` (phần ngoài §5.10): chữ ký `prepare` có nhánh theo nguồn, tác vụ không nguồn giữ vị trí lấy ngày cũ; E3 áp cả dòng Request nhóm (VD-22(b)); VD-40 không đổi code, mã 422 `SWITCH_SOURCE_INVALID` + đối chứng; §0/T-1 theo `grantOfChain`/`chainOf`; T-2 hoãn có quyết định; allowlist README S3, tệp bàn giao, lệnh `pnpm exec prisma`. §5.10 chờ Owner (4 Critical) |
| 2.0.5 | 21/12 | §5.10 thiết kế lại (Owner giữ B): hoàn bù ở bước cuối của lượt qua sự kiện `YearStartPassCompletedListeners` (không vòng capability, không giữ CC-year trước tầng 9, không đổi `commitBatch` nên MUT-19 giữ nguyên); nhận diện bằng "`L` không có `REVOKE` `COMPLETED`"; VD-39 viết lại, VD-41, MUT-20 định nghĩa lại, MUT-21 |
| 2.0.6 | 21/12 | Sửa theo `egm/33`: listener khóa tầng 9 của mọi Request một lượt (VD-42); bỏ mốc trên ngày; token sự kiện ở `requests/public/requests.extension-points.ts` (trần 25 tệp); nhận diện thêm điều kiện không có hàng kế nhiệm (VD-41(b)); thứ tự assertion VD-39/41, MUT-21 một điều kiện |
| 2.0.7 | 21/12 | Sửa theo `egm/34`: nhận diện lần đổi bằng dấu vết lưu bền mới `license_assignment_in_place_switches` (ghi ở ca (i), migration S1) thay ba điều kiện suy luận — không bỏ sót khi ghi kỳ kế hồi tố; VD-41(b) mới, MUT-21 định nghĩa lại; §11 chốt tệp test của VD-39/41/42 |
| 2.0.8 | 21/12 | Sửa theo `egm/35`: allowlist S1 thêm `organization.prisma`, gate sở hữu model, ngoại lệ quyền runtime `SELECT, INSERT`; S2 ghi rõ `recordInPlaceSwitch`; VD-41(b) dựng ghi kỳ kế hồi tố bắt đầu 03/01 qua route, ghim ba mốc ngày |
| 2.0.9 | 21/12 | Sửa theo `egm/36`: VD-41(b) mở `N` ngày 03/01/Y+1 để carry hồi tố chỉ chọn `L`; ghi giới hạn đã biết (backlog 144) |
| 2.0.10 | 22/12 | GAP-1 của Neon, Owner chọn A (`D22-11`): VD-40(a) = HTTP 409 `OTHER_PLAN_REQUEST_OPEN` + kiểm `NOT_GRANTED` ở service, không đổi mã `judgeGh4`; allowlist S3 thêm tệp test tách; tách định nghĩa thuần khỏi `.repo`; cho merge `dev` một lần lấy bản vá `mysql2` |
| 2.0.11 | 22/12 | Sau review vòng 1 (`review/REVIEW-D4-S-2026-12-22.md`): thêm VD-43 → VD-45 cho luật đã có ở §5.2, §5.5, §5.6 mà chưa có test; §6 ghi rõ mô tả 409 trong OpenAPI. Không đổi hành vi |
| 2.0.12 | 22/12 | Ghi ngoại lệ GAP-4 ở §6 (câu mặc định của `SWITCH_SOURCE_CHANGED`). Không đổi hành vi |
