# PLAN — Tài khoản quản trị khẩn cấp chiếm seat — bản 1.0 — 22/12/2026

> Đi cùng `SPEC.md` 0.9.1. **SPEC thắng PLAN** về hành vi; PLAN chốt tệp, chữ ký, nơi đặt test và thứ tự. Đường dẫn và số dòng đo trên `dev` `657c21167884de49c31ec08663d165c5287da033` (đã có làn S).

**Mục tiêu:** seat của tài khoản khẩn cấp trừ đúng sức chứa, đi theo khi gia hạn, tính tiền vào kho dùng chung.

**Cách làm:** bảng khoảng riêng `workspace_emergency_seats` do `catalog` sở hữu; trigger DB giữ sức chứa; module khác đọc qua `CatalogApi`; ghi kỳ kế khóa người trước rồi mới khóa kỳ.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
- Cần sửa tệp ngoài cột "Tệp" của task ⟹ GAP. Tệp khai provider (`*.module.ts`), `README.md` của module, `docs/generated/*`, `openapi.json` được sửa ở mọi task khi cần.
- Trần của gate: 25 tệp mỗi thư mục (tính cả spec), 500 dòng mỗi tệp `src` (bỏ dòng trống, chú thích), 60 dòng mỗi hàm, 8 tham số constructor, 800 dòng mỗi tệp test DB / HTTP.
- Đổi DTO, mô tả, mã lỗi ⟹ `pnpm openapi:export` cùng commit. Đổi import giữa module ⟹ `pnpm arch:graph`.
- Migration theo skill `create-migration`; tên sau `20261231010600`.

### Chỗ sát trần, đã chốt cách xử lý

| Chỗ                                                                                                                                                        | Hiện tại     | Cách làm                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `licensing/assignment/assignment.repo.ts`                                                                                                                  | 498/500 dòng | Không thêm gì vào đây. T3 cộng khoảng ở `SubscriptionSeatUsageService`, không ở `countOccupying`                                                               |
| `budgets/shared-pool-line/shared-pool-line-facts.service.ts`                                                                                               | 489/500 dòng | Đầu E6, commit riêng chỉ di chuyển `evaluatePeriodCosts`, `vacancyOf` và kiểu đầu vào sang `shared-pool-line-cost.policy.ts`; test cũ xanh rồi mới thêm khoảng |
| `licensing/assignment/`, `licensing/subscription-renewal/`, `licensing/provisioning/tasks/`, `catalog/public/`, `catalog/subscription/`, `budgets/budget/` | đủ 25 tệp    | Không tạo tệp mới, kể cả spec. Unit test mới đặt ở thư mục nêu trong từng task                                                                                 |
| `SubscriptionPeriodService`, `SubscriptionChangeService`                                                                                                   | 8 dependency | Gọi phần khẩn cấp qua `SubscriptionPeriodLinesService` (đang 3 dependency)                                                                                     |
| `RenewalOutcomeService`, `RenewalRecordService`, `SubscriptionRenewalAutoService`                                                                          | 8 dependency | `RenewalPeopleLock` **thay** `TransactionRunner` trong constructor                                                                                             |
| `ProvisioningGrantWriter`                                                                                                                                  | 8 dependency | Khóa tập kỳ qua `AssignmentService` (đã có `SubscriptionPeriodApi`, `SeatLedgerApi`)                                                                           |

## 2. Tệp mới

| Tệp                                                                                         | Trách nhiệm                                                                                  |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `prisma/migrations/20261231010700_personnel_offboarding_emergency_role_value/migration.sql` | Chỉ `ALTER TYPE "OffboardingRoleFlag" ADD VALUE`                                             |
| `prisma/migrations/20261231010800_catalog_workspace_emergency_seats_enum/migration.sql`     | Chỉ `CREATE TYPE "EmergencySeatEndReason"`                                                   |
| `prisma/migrations/20261231010900_catalog_workspace_emergency_seats/migration.sql`          | Bảng, CHECK, EXCLUDE, guard, trigger, hai hàm, S1, S2                                        |
| `src/modules/catalog/workspace/emergency-seat/emergency-seat.repo.ts`                       | Mọi câu SQL trên bảng khoảng                                                                 |
| `…/emergency-seat/emergency-seat-facts.service.ts`                                          | Bốn hàm đọc của facade                                                                       |
| `…/emergency-seat/emergency-seat.policy.ts`                                                 | Hàm thuần: chia đoạn theo chuỗi kỳ (§3.3), mốc kết thúc, chọn khoảng để hiển thị             |
| `…/emergency-seat/emergency-seat-writer.service.ts`                                         | Bảng chuyển trạng thái §3.3                                                                  |
| `…/emergency-seat/emergency-seat-renewal.service.ts`                                        | Chuyển khoảng khi ghi kỳ kế (§5.1), kết thúc khi đóng dòng / đổi workspace (§5.2), thông báo |
| `…/emergency-seat/emergency-seat.errors.ts`                                                 | `EmergencySeatChainMovedError`, `EmergencySeatCarryRefusedError`, bốn lỗi §3.1               |
| `src/modules/licensing/subscription-renewal/record/renewal-people-lock.service.ts`          | Khóa người ở tầng 1, đọc lại, thử lại (L2)                                                   |
| `src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.ts`                      | Phần tính tiền tách ra ở E6                                                                  |
| `src/modules/budgets/shared-pool-line/shared-pool-line.dto.ts`                              | Schema `emergencySeat`                                                                       |

## 3. Giao diện giữa các task

```ts
// catalog/public/catalog.types.ts (E2)
export interface SubscriptionPlanPair { subscriptionId: string; planId: string }
export interface EmergencySeatInterval {
  id: string; workspaceId: string; subscriptionLineId: string; subscriptionId: string; planId: string;
  validFrom: BusinessDate; validUntil: BusinessDate | null;
}
// CatalogApi (E2) — khóa Map là `${subscriptionId}|${planId}`, cặp không có khoảng ⟹ 0
emergencySeatsOn(pairs: readonly SubscriptionPlanPair[], day: BusinessDate, tx?: DbTx): Promise<Map<string, number>>;
emergencySeatsNotEnded(pairs: readonly SubscriptionPlanPair[], day: BusinessDate, tx?: DbTx): Promise<Map<string, number>>;
emergencySeatIntervals(subscriptionIds: readonly string[] | 'ALL', from: BusinessDate, untilExclusive: BusinessDate, tx?: DbTx): Promise<EmergencySeatInterval[]>;
emergencySeatFitsFrom(subscriptionLineId: string, from: BusinessDate, untilExclusive: BusinessDate | null, tx?: DbTx): Promise<boolean>;
// CatalogApi (E5)
getEmergencyAccountsHeldBy(employeeIds: readonly string[], tx?: DbTx): Promise<{ employeeId: string; workspaceId: string; workspaceName: string }[]>;

// EmergencySeatWriter (E3), gọi trong WorkspaceService.updateInTx sau assertWithinLimits, trước repo.update
apply(tx: DbTx, input: { current: WorkspaceRecord; next: WorkspaceEmergencyAccount | null | undefined; subscriptionLineId: string | null | undefined; today: BusinessDate }): Promise<{ beforeLineId: string | null; afterLineId: string | null }>;

// AssignmentService (E3, L4): khóa kỳ và mọi kỳ kế đã ghi bằng một câu; tập đổi sau khi khóa ⟹ ForwardPeriodsMovedError
lockForwardPeriods(tx: DbTx, subscriptionId: string): Promise<void>;

// OrganizationReadApi (E4)
lockEmployeesForKeyShare(tx: DbTx, employeeIds: readonly string[]): Promise<void>;

// RenewalPeopleLock (E4). `recheck` gọi ngay sau khi giữ khóa kỳ; lệch ⟹ rollback và chạy lại, tối đa 3 lần
run<T>(subject: RenewalLockSubject, work: (tx: DbTx, recheck: () => Promise<void>) => Promise<T>): Promise<T>;
plain<T>(work: (tx: DbTx) => Promise<T>): Promise<T>; // chuyển tiếp TransactionRunner cho giao dịch không ghi kỳ kế
type RenewalLockSubject = ({ renewalId: string } | { subscriptionId: string }) & { today: BusinessDate; nextStartDate: BusinessDate | null; recorderEmployeeId: string | null };

// assignment.policy.ts (E4, §5.3)
carryStartOf(seat: { switchSourceAssignmentId: string | null; grantedOn: BusinessDate | null }, startDate: BusinessDate): BusinessDate;

// SubscriptionPeriodLinesService (E4, E5), ủy quyền EmergencySeatRenewalService
carryEmergencySeats(tx: DbTx, input: { previousLineIds: readonly string[]; nextSubscriptionId: string; startDate: BusinessDate; carrySeats: readonly CarrySeat[] }): Promise<void>;
endEmergencySeats(tx: DbTx, input: { lineIds: readonly string[]; on: BusinessDate; reason: 'LINE_CLOSED' | 'WORKSPACE_CHANGED' }): Promise<void>;
export interface CarrySeat { planId: string; from: BusinessDate; untilExclusive: BusinessDate | null }
```

Chữ ký phải đổi khi viết thật (thiếu dữ kiện) ⟹ đổi, ghi GAP (d) một dòng; không cần dừng, trừ khi đổi hành vi.

## 4. Task

Đường dẫn viết gọn: `C/` = `src/modules/catalog/`, `L/` = `src/modules/licensing/`, `TI/` = `test/integration/`.

### E1 — Migration, model, khôi phục deploy (chỉ kiểm bằng SQL)

|      |                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | ba migration ở mục 2; `prisma/models/catalog.prisma`, `prisma/models/personnel.prisma`, `prisma/models/organization.prisma` (quan hệ ngược); `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER`); `src/modules/installation/public/recovery-target.policy.ts` + spec; `src/modules/installation/migration-preflight/migration-preflight.repo.ts`; `Dockerfile`; `docs/guides/containers.md` |
| Test | mới `TI/catalog/emergency-seat-db.integration-spec.ts`, `TI/catalog/emergency-seat-db-races.integration-spec.ts` (VD-30, 30b); sửa `TI/installation/recovery-target-facts.integration-spec.ts`                                                                                                                                                                                                                   |
| MUT  | 1, 2, 3a, 3b, 19, 28, 29, 30, 42                                                                                                                                                                                                                                                                                                                                                                                 |

Bước: viết test VD của E1 → đỏ vì chưa có bảng → ba migration → `pnpm prisma:generate` → xanh → so `pg_get_functiondef` S1, S2 trước và sau, dán PROGRESS → `prisma migrate diff` không lệch → commit → **CI lần 1**.

### E2 — Facade và các nơi đọc sức chứa

|      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | `C/workspace/emergency-seat/emergency-seat.repo.ts`, `…-facts.service.ts` (mới); `C/public/catalog.api.ts` (thêm 1 dependency, thành 8), `C/public/catalog.types.ts`; `L/assignment/occupancy/assignment-seat-occupancy.listener.ts` (T1a, T1b); `L/shared-pool/shared-pool-capacity.repo.ts` (T2, chỉ gọi hai hàm DB); `L/assignment/occupancy/seat-usage-occupancy.service.ts` (T3); `src/modules/data-import/seat-baseline-import/` nơi gọi `occupiedOn` (T11) |
| Test | mới `TI/licensing/emergency-seat-occupancy.integration-spec.ts` (VD-1(a)–(c), 19, 25, 28); unit cạnh `emergency-seat-facts.service.ts`                                                                                                                                                                                                                                                                                                                            |
| MUT  | 4, 4b, 5, 6, 6b, 20                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### E3 — Chọn dòng, khóa, API

|      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | `C/workspace/emergency-seat/` policy, writer, errors (mới); `C/workspace/workspace.{service,repo,dto,types,mapper,http-errors}.ts`, `workspace-view.service.ts`, `workspace-for-subscription.service.ts`, `workspaces.controller.ts`; `C/plan/plan-workspace.service.ts`, `C/plan/plans.controller.ts` (chỉ mô tả); `L/assignment/assignment.service.ts` (`lockForwardPeriods`); `L/provisioning/tasks/provisioning-grant-writer.service.ts` (gọi ngay trước `lockGrantTarget`); `L/provisioning/tasks/provisioning-grant.service.ts` (chạy lại giao dịch khi `ForwardPeriodsMovedError`, tối đa 3 lần, rồi `TransientDatabaseError`); `L/public/licensing.errors.ts`; `src/modules/audit/action-catalog/audit-action-catalog-catalog.types.ts`; `docs/rules/database-business.md` (tầng 5b, 7a, L1–L4); `test/support/openapi-example-route-codes-*.ts` |
| Test | unit policy chia đoạn (mọi ca VD-34 không cần DB) cạnh `emergency-seat.policy.ts`; mới `TI/catalog/emergency-seat-writer.integration-spec.ts` (VD-1b, 3(a), 5–8, 6b, 22 API, 28b, 33(b)), `TI/catalog/emergency-seat-chain.integration-spec.ts` (VD-34, 34b, 34c), `TI/licensing/emergency-seat-grant-races.integration-spec.ts` (VD-23, 34d, 34e); sửa `test/http/catalog/workspaces.http-spec.ts` (VD-4, 21(b)(c), 39)                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| MUT  | 11, 14, 16, 17, 24, 26, 31, 32, 33, 40, 43, 44, 46; 22 (phần writer, `resolveAndLock`) chạy ở E4 vì cần VD-27                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Bước: khóa L1 và L4 trước, chạy lại `TI/catalog/workspace-admins-handover-lock-order`, `TI/licensing/revocation-renewal-lock-order`, `TI/licensing/plan-switch-in-place-race` xanh, commit; rồi policy → writer → DTO / lỗi / cờ, mỗi phần một commit.

### E4 — Ghi kỳ kế

|      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tệp  | `L/subscription-renewal/record/renewal-people-lock.service.ts` (mới); `L/subscription-renewal/outcome/renewal-outcome.service.ts`, `record/renewal-record.service.ts`, `lines/subscription-renewal-auto.service.ts` (`lockCutoffIfDue`, `closeExpiredPeriod` dùng `plain`); `L/subscription-renewal/subscription-renewal-seat.repo.ts` (T6, `notEndedBy` thêm hai trường), `subscription-renewal.types.ts`, `subscription-renewal.errors.ts` + ánh xạ HTTP; `L/assignment/assignment.policy.ts`, `assignment-carry.repo.ts`; `src/modules/organization/public/organization-read.api.ts`, `src/modules/organization/employee/employee.repo.ts`; `C/workspace/emergency-seat/emergency-seat-renewal.service.ts` (mới); `C/subscription-line/subscription-period-lines.service.ts`; `C/subscription/period/subscription-period.service.ts` (L3, gọi `carryEmergencySeats` sau `createRenewedLines`); `C/public/subscription-period.api.ts` + kiểu `NextPeriodInput` (`carrySeats`); `C/workspace/workspace.repo.ts` (`reassignResponsible`); `src/modules/notifications/public/notifications.types.ts`, `notifications/inbox/inbox.policy.ts`, `notifications/inbox/notification-text/` |
| Test | unit `record/renewal-people-lock.service.spec.ts` (VD-37b), `carryStartOf` (VD-36c) thêm vào `assignment.policy.spec.ts`; mới `TI/licensing/emergency-seat-renewal.integration-spec.ts` (VD-13–15e, 19b, 35), `TI/licensing/in-place-switch-retro-renewal.integration-spec.ts` (VD-36, 36b, 36d, 36e), `TI/licensing/emergency-seat-renewal-races.integration-spec.ts` (VD-27, 27b, 27d, 34(k), 37, 37c, 38)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| MUT  | 7, 8, 12, 12b, 22, 23, 25, 34, 35, 36, 37, 38, 39, 45, 47, 48                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Bước: (1) khóa L2, L3, `reassignResponsible` và VD-37, 37b, 37c, 38, commit; (2) §5.3 và VD-36…36e, commit; (3) §5.1 và phần còn lại, commit. Chạy lại mọi tệp `TI/licensing/subscription-renewal-*`, `renewal-*`, `year-start-in-place-switch`. **CI lần 2.**

### E5 — Đóng dòng, đổi workspace, hồ sơ nghỉ việc

|      |                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | `C/subscription-line/subscription-period-lines.service.ts` (`closeLines`), `C/subscription/subscription-change.service.ts` (`changeIn`, `lockForChange`), `C/workspace/emergency-seat/emergency-seat-renewal.service.ts`, `C/public/catalog.api.ts`; `src/modules/personnel/public/personnel.types.ts`, `personnel/role-duties/role-duties.{policy,service,listener}.ts`; `notifications/inbox/notification-text/notification-labels.types.ts` |
| Test | mới `TI/catalog/emergency-seat-close.integration-spec.ts` (VD-16, 17, 27c); sửa `TI/personnel/role-duties.integration-spec.ts` (VD-21(a)), `role-duties.policy.spec.ts`                                                                                                                                                                                                                                                                        |
| MUT  | 13, 18, 41                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### E6 — Tiền kho và KPI-4

|      |                                                                                                                                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | `src/modules/budgets/shared-pool-line/shared-pool-line{.policy,-facts.service,-cost.policy,.dto}.ts`; `budgets/budget/budget.dto.ts`; `budgets/budget-view/budget-table-view.service.ts`; `L/subscription-renewal/kpi/kpi-missed-adjustment.service.ts` |
| Test | unit cạnh policy (VD-10b, 10c, 11, 10d phần `null`), `kpi/kpi-missed-adjustment.service.spec.ts` (VD-29); mới `TI/budgets/emergency-seat-cost.integration-spec.ts` (VD-10, 10d, 12)                                                                     |
| MUT  | 9, 10, 10b, 15, 21, 27                                                                                                                                                                                                                                  |

Commit đầu chỉ di chuyển mã (mục 1), không đổi hành vi.

### E7 — Seed, hồi quy, báo xong

|      |                                                                                                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tệp  | `src/cli/seed/fixture/shared-demo-v5/` (`organization`, `requests`, `requests-extra`, `seats`, `finance`, `usage`, `catalog`), các bước seed và tài liệu nêu ở SPEC §8; tệp gate liệt kê ở SPEC §8 |
| Test | mới `TI/licensing/emergency-seat-not-a-right.integration-spec.ts` (VD-20); `TI/installation/seed-rerun.integration-spec.ts` (VD-26)                                                                |
| MUT  | chạy lại đủ MUT-1 → 48                                                                                                                                                                             |

Hai ca làm thêm ở cuối SPEC §11 (quyền đổi gói đang chờ và khoảng tranh seat; đối chứng `N.valid_from = startDate`) đặt trong `emergency-seat-occupancy` và `in-place-switch-retro-renewal`. **CI lần 3 rồi nightly**, đúng SHA cuối.

## 5. Review Focus

Ca dễ gặp ngoài đời mà bảng VD nói ít; coder thêm test ở task ghi kèm, kết quả lệch suy đoán ⟹ GAP (c).

| Ca                                                                              | Hành vi mong đợi                                | Task |
| ------------------------------------------------------------------------------- | ----------------------------------------------- | ---- |
| Hai IT Admin cùng sửa một workspace, bản đọc đã cũ                              | 409 bản cũ như hiện có, không khoảng nào đổi    | E3   |
| `PATCH` chỉ đổi tên, không gửi `emergencyAccount`                               | không đụng khoảng, không khóa kỳ                | E3   |
| Gửi lại đúng yêu cầu vừa thành công với `expectedUpdatedAt` mới                 | không thêm khoảng thứ hai                       | E3   |
| Workspace không có IT Admin phụ trách khi khoảng tự kết thúc                    | ghi thành công, không gửi thông báo             | E5   |
| Thuê bao có cả khoảng khẩn cấp và quyền đổi gói tại chỗ đang chờ cùng dòng đích | tổng không vượt số mua, lỗi thuộc luồng tới sau | E7   |
