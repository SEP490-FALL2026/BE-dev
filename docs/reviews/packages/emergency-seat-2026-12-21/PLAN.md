# PLAN — Tài khoản quản trị khẩn cấp chiếm seat — bản 1.3 — 23/12/2026

> Đi cùng `SPEC.md` 0.9.3. **Lượt sửa R1: mục 7**, thay phần trước khi khác nhau. **SPEC thắng PLAN** về hành vi; PLAN chốt tệp, chữ ký, nơi đặt test và thứ tự. Đo trên `dev` `657c21167884de49c31ec08663d165c5287da033` (đã có làn S).

**Mục tiêu:** seat của tài khoản khẩn cấp trừ đúng sức chứa, đi theo khi gia hạn, tính tiền vào kho dùng chung.

**Cách làm:** bảng khoảng riêng `workspace_emergency_seats` do `catalog` sở hữu; trigger DB giữ sức chứa; module khác đọc qua `CatalogApi`; ghi kỳ kế khóa người trước rồi mới khóa kỳ.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
- Cần sửa tệp ngoài cột "Tệp" của task ⟹ GAP. Riêng `*.module.ts`, `README.md` của module, `docs/generated/*`, `openapi.json` được sửa ở mọi task khi cần.
- Trần của gate: 25 tệp mỗi thư mục (tính cả spec), 500 dòng mỗi tệp `src` (bỏ dòng trống, chú thích), 60 dòng mỗi hàm, 8 tham số constructor, 800 dòng mỗi tệp test DB / HTTP, **400 dòng vật lý** mỗi unit spec trong `src/modules` và mỗi tệp `test/support`.
- Đổi DTO, mô tả, mã lỗi ⟹ `pnpm openapi:export` cùng commit. Đổi import giữa module ⟹ `pnpm arch:graph`. Mỗi commit chạy `pnpm arch:check` và `pnpm test:gates`.
- Migration theo skill `create-migration`; tên sau `20261231010600`.
- Đổi mã lỗi hoặc DTO ⟹ chạy `pnpm test:http` cùng commit.
- Trong PLAN này, `SPEC §n` là mục của `SPEC.md`; `mục n` là mục của chính PLAN.
- Test tranh khóa dùng `test/support/lock-wait.ts`, không tự viết truy vấn `pg_locks`.

### 1.1. Chỗ sát trần

| Chỗ                                                                                                                                                                                                                                    | Hiện tại                        | Cách làm                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `licensing/assignment/assignment.repo.ts`                                                                                                                                                                                              | 498/500 dòng                    | Không thêm gì. T3 cộng khoảng ở `SubscriptionSeatUsageService`, không ở `countOccupying`                                                                                                                                                                                                       |
| `budgets/shared-pool-line/shared-pool-line-facts.service.ts`                                                                                                                                                                           | 489/500 dòng                    | Đầu E6, commit riêng chỉ di chuyển **cả cụm hàm thuần** từ `lineEndExclusiveOf` tới hết `evaluatePeriodCosts` (gồm `PeriodCostInput`, `resolveLineQNext`, `effectiveMinimumOf`, `vacancyLineOf`, `vacancyOf`, `evaluateSingleLine`) sang `shared-pool-line-cost.policy.ts`; service import lại |
| `organization/employee/employee.repo.ts`                                                                                                                                                                                               | 500/500 dòng; thư mục đủ 25 tệp | Đầu E4, commit riêng chỉ di chuyển `workEmailDomains` sang `import-lookup.repo.ts` (94 dòng, `EmployeeRecordService` đã có sẵn dependency này); rồi thêm câu khóa tập cạnh `lockEmployee`                                                                                                      |
| Unit spec sát 400: `renewal-record.service.spec` 391, `provisioning-grant-take-seat.service.spec` 394, `shared-pool-line.policy.spec` 390, `shared-pool-line-facts.service.spec` 388, `shared-pool-line-facts-ledger.service.spec` 380 | —                               | Chỉ sửa tại chỗ cho khớp chữ ký; ca mới đặt ở spec mới nêu trong task                                                                                                                                                                                                                          |
| `licensing/assignment/`, `licensing/subscription-renewal/`, `licensing/provisioning/tasks/`, `catalog/public/`, `catalog/subscription/`, `budgets/budget/`                                                                             | đủ 25 tệp                       | Không tạo tệp mới ngay trong thư mục đó, kể cả spec                                                                                                                                                                                                                                            |
| `test/integration/installation/seed-rerun.integration-spec.ts`                                                                                                                                                                         | 798/800 dòng                    | Chỉ sửa số có sẵn; ca mới sang tệp riêng (E7)                                                                                                                                                                                                                                                  |
| `SubscriptionPeriodService`, `SubscriptionChangeService`                                                                                                                                                                               | 8 dependency                    | Gọi phần khẩn cấp qua `SubscriptionPeriodLinesService` (3 dependency)                                                                                                                                                                                                                          |
| `RenewalOutcomeService`, `RenewalRecordService`, `SubscriptionRenewalAutoService`                                                                                                                                                      | 8 dependency                    | `RenewalPeopleLock` **thay** `TransactionRunner`                                                                                                                                                                                                                                               |
| `ProvisioningGrantWriter`                                                                                                                                                                                                              | 8 dependency                    | Khóa tập kỳ qua `AssignmentService`                                                                                                                                                                                                                                                            |
| `AssignmentSeatOccupancy`                                                                                                                                                                                                              | 7 dependency                    | Thêm đúng `CatalogApi`, hết chỗ; vì vậy facade nhận id thuê bao, không nhận cặp (mục 3)                                                                                                                                                                                                        |

### 1.2. Gate import, đã chốt đường đi

- **Thư mục nhóm chỉ vào được qua tệp cửa** tên `<…>-<nhóm>.service.ts` (`.dependency-cruiser.cjs`, `group-entry-*`, `group-is-private`). Cửa của nhóm mới là `workspace/emergency-seat/workspace-emergency-seat.service.ts`; tệp khác trong nhóm chỉ dùng nội bộ. `catalog/public/` được import thẳng tệp trong nhóm.
- **`subscription-line` và `subscription` đã phụ thuộc `workspace`**, nên nhóm `emergency-seat` (thuộc `workspace`) **không** được import hai capability đó, trực tiếp hay qua `catalog/public/`: gate `capability-graph` cấm vòng. Nhóm tự đọc `subscriptions`, `subscription_lines`, `seat_changes` trong `emergency-seat.repo.ts` (cùng module `catalog` nên được phép).
- **`isLineServingOn`** cùng hai kiểu đầu vào chuyển sang capability lá mới `catalog/line-serving/line-serving.policy.ts`; `subscription-line.policy.ts` xuất lại nguyên tên nên nơi gọi cũ không đổi. Không chép hàm thành bản thứ hai.
- **`SubscriptionPeriodLinesService` tới nhóm khẩn cấp** qua `workspace/workspace-for-subscription.service.ts` (tệp ở gốc capability, `subscription-line` đang dùng sẵn); lớp này chuyển tiếp cùng `tx` sang cửa của nhóm.
- **Quyền (`license_assignments`) thuộc licensing**, mã `catalog` không được đọc. Kiểm sức chứa của H2 đi qua hàm DB `emergency_seat_line_fits` (SPEC §2.2), gọi từ `emergency-seat.repo.ts` trong cùng `tx`. Không có hàm facade cho việc này: chỉ writer dùng.
- **Trường `emergencySeat`** khai thẳng trong `budget.dto.ts` cạnh `roleRight`. `shared-pool-line` đã import `budget`; chiều ngược lại là vòng.
- **`RenewalPeopleLock`** đặt ở nhóm riêng `subscription-renewal/people-lock/`, tệp `renewal-people-lock.service.ts` chính là cửa; `outcome/`, `record/`, `lines/` đều import được.

## 2. Tệp mới

`ES/` = `src/modules/catalog/workspace/emergency-seat/`.

| Tệp                                                                                         | Trách nhiệm                                                                                            |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `prisma/migrations/20261231010700_personnel_offboarding_emergency_role_value/migration.sql` | Chỉ `ALTER TYPE "OffboardingRoleFlag" ADD VALUE`                                                       |
| `prisma/migrations/20261231010800_catalog_workspace_emergency_seats_enum/migration.sql`     | Chỉ `CREATE TYPE "EmergencySeatEndReason"`                                                             |
| `prisma/migrations/20261231010900_catalog_workspace_emergency_seats/migration.sql`          | Bảng, CHECK, EXCLUDE, guard, trigger, ba hàm, S1, S2                                                   |
| `ES/workspace-emergency-seat.service.ts`                                                    | **Cửa** của nhóm: chuyển tiếp ghi, đọc cho view, chuyển kỳ, kết thúc                                   |
| `ES/emergency-seat.repo.ts`                                                                 | Mọi câu SQL trên bảng khoảng; đọc kỳ, dòng, sổ seat cho phần này                                       |
| `ES/emergency-seat-facts.service.ts`                                                        | Các hàm đọc của facade, `getEmergencyAccountsHeldBy`                                                   |
| `ES/emergency-seat.policy.ts`                                                               | Hàm thuần: chia đoạn theo chuỗi kỳ (SPEC §3.3), mốc kết thúc, chọn khoảng để hiển thị                  |
| `ES/emergency-seat-writer.service.ts`                                                       | Bảng chuyển trạng thái SPEC §3.3                                                                       |
| `ES/emergency-seat-renewal.service.ts`                                                      | Chuyển khoảng khi ghi kỳ kế (SPEC §5.1), kết thúc khi đóng dòng / đổi workspace (SPEC §5.2), thông báo |
| `ES/emergency-seat.errors.ts`                                                               | `EmergencySeatChainMovedError`, bốn lỗi SPEC §3.1                                                      |
| `src/modules/catalog/line-serving/line-serving.policy.ts`                                   | `isLineServingOn`, `ServingLineInput`, `ServingPeriodInput` (di chuyển)                                |
| `src/modules/licensing/subscription-renewal/people-lock/renewal-people-lock.service.ts`     | Khóa người ở tầng 1, xác nhận lại, chạy lại giao dịch (L2)                                             |
| `src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.ts`                      | Phần tính tiền tách ra ở E6                                                                            |

`EmergencySeatCarryRefusedError` đặt ở `catalog/public/subscription-period.errors.ts`, cạnh `SubscriptionPeriodRefusedError`, vì licensing phải bắt được nó.

## 3. Giao diện giữa các task

```ts
// catalog/public/catalog.types.ts (E2)
export interface EmergencySeatInterval {
  id: string; workspaceId: string; subscriptionLineId: string; subscriptionId: string; planId: string;
  validFrom: BusinessDate; validUntil: BusinessDate | null;
}

// CatalogApi (E2). Map chỉ có cặp đang có khoảng, khóa `${subscriptionId}:${planId}`, cùng dạng với
// countOccupyingBySubscriptionPlans. Nhận id thuê bao nên không sót dòng chưa có quyền nào.
emergencySeatsOn(subscriptionIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<ReadonlyMap<string, number>>;
emergencySeatsNotEnded(subscriptionIds: readonly string[], day: BusinessDate, tx?: DbTx): Promise<ReadonlyMap<string, number>>;
emergencySeatIntervals(subscriptionIds: readonly string[] | 'ALL', from: BusinessDate, untilExclusive: BusinessDate, tx?: DbTx): Promise<EmergencySeatInterval[]>;
// CatalogApi (E4), cho T6: chỉ khoảng mở (valid_until IS NULL), cùng khóa Map
emergencySeatsOpen(subscriptionIds: readonly string[], tx?: DbTx): Promise<ReadonlyMap<string, number>>;
// CatalogApi (E5)
getEmergencyAccountsHeldBy(employeeIds: readonly string[], tx?: DbTx): Promise<{ employeeId: string; workspaceId: string; workspaceName: string }[]>;

// emergency-seat.repo.ts, nội bộ nhóm (E3): SELECT emergency_seat_line_fits(line, from, until, 1)
lineFits(tx: DbTx, input: { lineId: string; from: BusinessDate; untilExclusive: BusinessDate | null }): Promise<boolean>;

// WorkspaceEmergencySeatService — cửa của nhóm
applyChange(tx: DbTx, input: { current: WorkspaceRecord; next: WorkspaceEmergencyAccount | null | undefined; subscriptionLineId: string | null | undefined; today: BusinessDate }): Promise<{ beforeLineId: string | null; afterLineId: string | null }>; // E3
viewsOf(workspaceIds: readonly string[], today: BusinessDate, tx?: DbTx): Promise<ReadonlyMap<string, EmergencySeatView>>; // E3
carryToNextPeriod(tx: DbTx, input: EmergencySeatCarryInput): Promise<void>; // E4
endForLines(tx: DbTx, ends: readonly { lineId: string; endOn: BusinessDate }[], reason: 'LINE_CLOSED' | 'WORKSPACE_CHANGED'): Promise<void>; // E5

// catalog/public/subscription-period.types.ts (E4 bước 2)
export interface CarrySeat { planId: string; from: BusinessDate; untilExclusive: BusinessDate | null }
// NextPeriodInput thêm: carrySeats: readonly CarrySeat[];  — bắt buộc
// RecordOutcomeNextPeriodInput (licensing) thêm 'carrySeats' vào Omit: route không nhận trường này

export interface EmergencySeatCarryInput {
  previousLineIds: readonly string[];
  nextStatus: 'DRAFT' | 'ACTIVE';                 // trạng thái thật của kỳ vừa tạo
  nextLines: readonly RenewedLine[];              // chỉ dòng thật sự được tạo (quantity > 0)
  startDate: BusinessDate;
  carrySeats: readonly CarrySeat[];
}
export interface RenewedLine { lineId: string; renewedFromLineId: string; planId: string; quantity: number }

// SubscriptionPeriodLinesService (E4)
lockLinesOf(tx: DbTx, subscriptionId: string): Promise<SubscriptionLineRecord[]>;   // L3: khóa mọi dòng, trước khóa gói
createRenewedLines(...): Promise<RenewedLine[]>;                                    // đang trả void; trả mảng rỗng khi không tạo dòng
carryEmergencySeats(tx: DbTx, input: EmergencySeatCarryInput): Promise<void>;

// AssignmentService (E3, L4): đọc chuỗi, SeatLedgerApi.lockPeriodsAndLines(tx, ids, []) (một câu, ORDER BY id, chỉ khóa kỳ),
// đọc lại chuỗi; tập đổi ⟹ ForwardPeriodsMovedError. Chỉ gọi khi cấp K2 và đã có subscriptionId
lockForwardPeriods(tx: DbTx, subscriptionId: string): Promise<void>;

// OrganizationReadApi ⟶ EmployeeRecordService ⟶ EmployeeRepo (E4), cùng đường với lockEmployeeForShare
lockEmployeesForKeyShare(tx: DbTx, employeeIds: readonly string[]): Promise<void>;

// renewal-seats-needed.policy.ts (E4 bước 3, T6): cộng khoảng mở vào heldPastRenewal; gói chỉ có khoảng ⟹ thêm phần tử
// { heldPastRenewal: n, endingAssignmentIds: [], activeSeatsToday: 0 }
withOpenEmergencySeats(factsByPlan: ReadonlyMap<string, SeatsNeededFacts>, subscriptionId: string, openByPair: ReadonlyMap<string, number>): Map<string, SeatsNeededFacts>;

// assignment.policy.ts (E4, SPEC §5.3)
carryStartOf(seat: { switchSourceAssignmentId: string | null; grantedOn: BusinessDate | null }, startDate: BusinessDate): BusinessDate;

// RenewalPeopleLock (E4)
run<T>(subject: RenewalLockSubject, work: (tx: DbTx, confirm: (locked: RenewalPeriodFacts) => Promise<void>) => Promise<T>): Promise<T>;
plain<T>(work: (tx: DbTx) => Promise<T>): Promise<T>; // chuyển tiếp TransactionRunner cho giao dịch không ghi kỳ kế
export interface RenewalLockSubject {
  subscriptionIdOf: (tx: DbTx) => Promise<string | null>;                        // từ id hồ sơ hoặc id thuê bao, đọc không khóa
  nextStartOf: (period: RenewalPeriodFacts, today: BusinessDate) => BusinessDate | null; // null = lượt này không ghi kỳ kế
  recorderEmployeeId: string | null;                                              // null khi hệ thống ghi
  now: Date;
}
```

**`RenewalPeopleLock.run` chạy mỗi lần thử, trong một giao dịch mới:**

1. Đọc không khóa kỳ và ngày nghiệp vụ; `start = nextStartOf(period, today)`. `start = null` ⟹ không khóa ai.
2. Tập người theo SPEC §3.2 L2 tại mốc `min(today, start)`; khóa bằng `lockEmployeesForKeyShare`.
3. Gọi `work`. `work` khóa hồ sơ, khóa kỳ, rồi gọi ngay `confirm(locked)`.
4. `confirm` tính lại `start` từ **kỳ đã khóa** bằng cùng `nextStartOf`, đọc lại tập người. Có người ngoài tập đã khóa ⟹ ném lỗi nội bộ, rollback, thử lại (tối đa 3 lần thử lại).
5. Hết lượt: route nhận `RenewalError('PERIOD_REFUSED', { reason: 'PERIOD_CHANGED' })`; `handlePassedRenewalDay` bắt lỗi này, trả `false`, lượt quét sau làm lại.

**Job tự gia hạn dùng mốc của kỳ đã khóa.** `subject.adjustment` được đọc trước khi khóa. Sau `lockPeriod`: `locked.adjustment` là `null`, hoặc `locked.adjustment.end` còn sau `subject.today` ⟹ trả `false`, không ghi gì. Ngược lại dùng `locked.adjustment` cho **mọi** bước sau đó: `confirm`, `markExpired`, chụp số seat, kỳ kế, sự kiện, thông báo. `locked.autoRenew` sai ⟹ đi nhánh hết hạn, không cần tập người.

**Dữ kiện `carrySeats`** dựng ở E4 bước 2, trong `continueInto`, từ đúng tập quyền còn lại sau `seatsToCarry` và `carriedPast`. `assertCarryCapacity` và `assertPerLineCarryCapacity` tính đỉnh theo ngày trên tập này; thứ tự kiểm giữ như cũ (sức chứa quyền, rồi tác vụ mở). Bước 3 truyền chính tập đó vào `recordNextPeriod`.

`nextStartOf` của hai route trả `input.nextPeriod?.startDate ?? null`. Của job: `autoRenew` sai ⟹ `null`; đúng ⟹ `nextPeriodDatesForAutoRenewal(period, adjustment).startDate`, cùng hàm mà bên ghi dùng. **Không** dùng thẳng `adjustment.end`: kỳ không có `renewalDate` bắt đầu ở `endDate + 1`.

Chữ ký phải đổi khi viết thật ⟹ đổi, ghi GAP (d) một dòng; không cần dừng, trừ khi đổi hành vi.

## 4. Task

`C/` = `src/modules/catalog/`, `L/` = `src/modules/licensing/`, `R/` = `L/subscription-renewal/`, `TI/` = `test/integration/`.

### E1 — Migration, model, khôi phục deploy (chỉ kiểm bằng SQL)

**Tệp:** ba migration ở mục 2; `prisma/models/catalog.prisma`, `prisma/models/personnel.prisma`, `prisma/models/organization.prisma` (quan hệ ngược); `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER`); `src/modules/installation/public/recovery-target.policy.ts`; `src/modules/installation/migration-preflight/migration-preflight.repo.ts`; `Dockerfile`; `docs/guides/containers.md`.

| Tệp test                                                                                          | VD                                           | MUT                   |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------- |
| mới `TI/catalog/emergency-seat-db.integration-spec.ts`                                            | 2(b), 3(b), 3b, 4b, 4c, 9, 24, 31, 32, 33(a) | 1, 3a, 3b, 19, 29, 30 |
| mới `TI/catalog/emergency-seat-db-capacity.integration-spec.ts`                                   | 18, 22 (DB), 30, 30b                         | 2, 28, 42             |
| sửa `TI/installation/recovery-target-facts.integration-spec.ts`, `recovery-target.policy.spec.ts` | 22b (a)–(c)                                  | 49                    |

Mọi dữ kiện dựng bằng SQL. VD-4b: tắt `subscription_lines_guard` trong bước dựng, chèn dòng `K4`, bật lại, kiểm `pg_trigger.tgenabled = 'O'` rồi mới `INSERT` khoảng. Hồ sơ của VD-22b(b) chèn bằng SQL. VD-22b(c) và ca "chưa có bảng" của (a) chạy trên một DB disposable **ngoài** template của Jest (template đã áp mọi migration): tạo DB bằng `test/support/disposable-database.ts`, chạy `prisma migrate deploy --config <config tạm>` với `migrations.path` trỏ tới bản sao `prisma/migrations` tới hết `20261231010600` và datasource trỏ vào DB đó; gọi `MigrationPreflightRepo.recoveryTargetFacts` trong giao dịch nối thẳng DB đó, không qua `RequestHarness`; dọn DB trong teardown. Các ca còn lại chạy trên DB đã áp E1. Không giả lập bằng cách xóa bảng.

Bước: viết test → đỏ vì chưa có bảng → migration → `pnpm prisma:generate` → xanh → so `pg_get_functiondef` S1, S2 trước và sau, dán PROGRESS → `prisma migrate diff` không lệch → commit → **CI lần 1**.

### E2 — Facade và các nơi đọc sức chứa

**Tệp:** `ES/emergency-seat.repo.ts`, `ES/emergency-seat-facts.service.ts` (mới); `C/public/catalog.api.ts` (dependency thứ 8), `C/public/catalog.types.ts`; `L/assignment/occupancy/assignment-seat-occupancy.listener.ts` (T1a, T1b); `L/shared-pool/shared-pool-capacity.repo.ts` (T2, chỉ gọi hai hàm DB công khai); `L/assignment/occupancy/seat-usage-occupancy.service.ts` (T3); `src/modules/data-import/seat-baseline-import/seat-baseline-import.service.ts`, `seat-baseline-rows.policy.ts` (T11).

- T1a: `countHolding` cộng tổng mọi cặp của thuê bao trong `emergencySeatsNotEnded`; giữ nhánh thoát sớm của lô `K4`.
- T1b: hợp của hai Map. Cặp chỉ có khoảng, chưa có quyền, vẫn phải có trong kết quả.
- T2: tập cặp là hợp của cặp có quyền và cặp từ `emergency_seat_start_days`. Nhánh "hôm nay theo cặp" đi từ tập này, không từ `open`. Đỉnh của thuê bao: mỗi ngày cộng quyền và khoảng của **mọi** gói, rồi lấy `MAX`.

| Tệp test                                                                                                                                                                                                                | VD                     | MUT                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------- |
| mới `TI/licensing/emergency-seat-occupancy.integration-spec.ts`                                                                                                                                                         | 1(a)–(c), 19, 28(a)(b) | 4, 4b, 5, 6, 6b, 50 |
| mới `TI/data-import/emergency-seat-baseline.integration-spec.ts`                                                                                                                                                        | 25                     | 20                  |
| sửa vì đổi constructor: `C/public/specs/catalog-duplicate.policy.spec.ts`, `L/assignment/occupancy/assignment-seat-occupancy.listener.spec.ts`, `seat-usage-k2.service.spec.ts`, `seat-usage-occupancy.service.spec.ts` | —                      | —                   |

### E3 — Chọn dòng, khóa, API

**Tệp:**

- `C/line-serving/line-serving.policy.ts` (mới), `C/subscription-line/subscription-line.policy.ts` (xuất lại): commit đầu, chỉ di chuyển.
- `ES/`: cửa, policy, writer, errors (mới), repo.
- `C/workspace/workspace.{service,repo,dto,types,policy,mapper,errors,http-errors}.ts` (`workspaceFlags` ở policy tính cả năm cờ, dùng chung cho danh sách, chi tiết và bộ lọc trước phân trang), `workspace-view.service.ts`, `workspace-for-subscription.service.ts`, `workspaces.controller.ts`.
- `C/plan/plan-workspace.service.ts`, `C/plan/plans.controller.ts` (chỉ mô tả).
- `L/assignment/assignment.service.ts` (`lockForwardPeriods`); `L/provisioning/tasks/provisioning-grant-writer.service.ts` (gọi ngay trước `lockGrantTarget`, chỉ khi cấp K2 có `subscriptionId`); `L/provisioning/tasks/provisioning-grant.service.ts` (chạy lại giao dịch khi `ForwardPeriodsMovedError`, tối đa 3 lần, rồi `TransientDatabaseError`); `L/public/licensing.errors.ts`.
- `src/modules/audit/action-catalog/audit-action-catalog-catalog.types.ts`; `docs/rules/database-business.md` (tầng 5b, 7a, L1–L4); `test/support/openapi-example-route-codes-*.ts`.

| Tệp test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | VD                                                                                                                   | MUT                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| mới `ES/emergency-seat.policy.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | phần chia đoạn của VD-34 không cần DB                                                                                | —                                 |
| mới `ES/emergency-seat-writer.service.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 33(b); 4(d) với repo giả trả dòng `K4`; spy "không INSERT" của 28b, 34(b)                                            | 17, 32 phần spy                   |
| sửa `test/http/catalog/plan-declaration.http-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 8(a)–(d)                                                                                                             | —                                 |
| mới `TI/licensing/emergency-seat-grant-full.integration-spec.ts`, gọi HTTP thật như `provisioning-grant-http`                                                                                                                                                                                                                                                                                                                                                                                                                               | 2(a): sau PATCH của VD-1, cấp quyền thứ ba không mua thêm ⟹ mã hết seat hiện có, không thêm quyền, không thêm tác vụ | —                                 |
| mới `TI/catalog/emergency-seat-writer.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 1, 1b, 3(a), 5–7, 6b, 22 (API), 28b                                                                                  | 11, 14, 24, 26                    |
| mới `TI/catalog/emergency-seat-chain.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 34 (a)–(i), (l); (k) **chỉ chiều ghi kỳ kế trước**; 34b, 34c                                                         | 31, 32, 33; 44 phần (g), (i), (l) |
| mới `TI/licensing/emergency-seat-grant-races.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 23, 34d, 34e                                                                                                         | 43, 46                            |
| sửa `test/http/catalog/workspaces.http-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 4 (a)–(c), (e), (f); 21(b)(c), 39                                                                                    | 16, 40                            |
| sửa vì đổi constructor / thêm bước khóa: `workspace.service.spec.ts`, `workspace-view.service.spec.ts`, `workspace-for-subscription.service.spec.ts`, `workspace.mapper.spec.ts`, `workspace.policy.spec.ts`, `plan-workspace.service.spec.ts`, `assignment-tx.spec.ts`, `provisioning-grant-writer.service.spec.ts`, `provisioning-grant-members.service.spec.ts`, `provisioning-grant-take-seat.service.spec.ts`. Ca "`lockForwardPeriods` đứng trước khóa đích, không gọi với K1 / K4" đặt ở `provisioning-grant-writer.service.spec.ts` | —                                                                                                                    | —                                 |

Bước: di chuyển `isLineServingOn` → khóa L1, L4, rồi chạy lại `workspace-admins-handover-lock-order`, `revocation-renewal-lock-order`, `plan-switch-in-place-race` xanh → policy → writer → DTO / lỗi / cờ; mỗi phần một commit.

### E4 — Ghi kỳ kế

**Tệp:**

- `R/people-lock/renewal-people-lock.service.ts` (mới); `R/outcome/renewal-outcome.service.ts`, `R/record/renewal-record.service.ts`, `R/lines/subscription-renewal-auto.service.ts` (`lockCutoffIfDue`, `closeExpiredPeriod` dùng `plain`); `R/subscription-renewal-seat.repo.ts` (chỉ `notEndedBy` thêm hai trường, vẫn chỉ trả quyền; `HeldSeat.planId` đổi thành **bắt buộc**, SQL đã lấy từ cột `NOT NULL`, nên `carrySeats` dựng được từ toàn bộ tập, không bỏ hàng nào), `R/subscription-renewal.{types,errors,http-errors}.ts`.
- T6: `R/seats-needed/renewal-seats-needed.policy.ts` (hàm thuần `withOpenEmergencySeats`), `R/seats-needed/renewal-seats-needed.service.ts` (thêm `CatalogApi`, dependency thứ 5), `R/lines/subscription-renewal-lines-facts.service.ts` (đã có `CatalogApi`). Hai nơi này gọi hàm ngay sau `seatsNeededFactsByPlan`. `countLegacy` không đổi: kỳ không có dòng thì không có khoảng. Sửa constructor ở `renewal-seats-needed.service.spec.ts`.
- `L/assignment/assignment.policy.ts`, `L/assignment/assignment-carry.repo.ts`.
- `src/modules/organization/public/organization-read.api.ts`, `src/modules/organization/employee/{employee.repo,employee-record.service,import-lookup.repo}.ts`.
- `C/public/catalog.api.ts`, `ES/emergency-seat-facts.service.ts` (`emergencySeatsOpen`).
- `ES/emergency-seat-renewal.service.ts` (mới), cửa, repo; `C/workspace/workspace-for-subscription.service.ts` (chuyển tiếp), `C/workspace/workspace.repo.ts` (`reassignResponsible`).
- `C/subscription-line/subscription-period-lines.service.ts`; `C/subscription/period/subscription-period.service.ts`: `lockLinesOf` trước `lockPlansOfPeriod`, `carryEmergencySeats` ngay sau `createRenewedLines`, cùng `tx`.
- `C/public/subscription-period.types.ts` (`CarrySeat`, `NextPeriodInput.carrySeats`), `C/public/subscription-period.errors.ts`.
- `src/modules/notifications/public/notifications.types.ts`, `notifications/inbox/inbox.policy.ts`, `notifications/inbox/notification-text/`.

| Bước                                                 | Tệp test                                                                                                                           | VD                                                                                                       | MUT                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1. L2, L3, `reassignResponsible`, mốc của kỳ đã khóa | mới `R/people-lock/renewal-people-lock.service.spec.ts`; mới `TI/licensing/renewal-people-lock-races.integration-spec.ts`          | 37b, ba ca của mục 5; 37, 37c, 38                                                                        | 35, 36; 22 phần `reassignResponsible`                                        |
| 2. SPEC §5.3                                         | `assignment.policy.spec.ts`; mới `TI/licensing/in-place-switch-retro-renewal.integration-spec.ts`                                  | 36c; 36, 36b, 36d, 36e                                                                                   | 37, 38, 39, 47, 48                                                           |
| 3. SPEC §5.1, T6, T7, thông báo                      | mới `TI/licensing/emergency-seat-renewal.integration-spec.ts`; mới `TI/licensing/emergency-seat-renewal-races.integration-spec.ts` | 13, 13b, 14, 14b, 15, 15c–15e, 19b(a)–(c), 35; 27, 27b, 27d, 34(k) chiều chọn dòng trước và so hai chiều | 7, 8, 12, 12b, 23, 25, 34, 45; 22 phần writer, `resolveAndLock`; 44 phần (k) |

Thêm ở bước 3: mới `ES/emergency-seat-renewal.service.spec.ts` (VD-15b: gọi `carryToNextPeriod` với `nextStatus: 'DRAFT'` và `nextLines` có một dòng cùng gói, để test bắt riêng nhánh `DRAFT`); sửa `test/http/licensing/subscription-renewals.http-spec.ts` (709/800 dòng) cho phần body 409 của VD-14, gồm `details.emergencySeats`.

Sửa vì `carrySeats` bắt buộc: `subscription-period.service.spec.ts`; `TI/catalog/subscription-{tier,renewal-vendor-admins,payment-schedules,audit-lines}.integration-spec.ts`; `TI/licensing/shared-pool-next-period.integration-spec.ts`; `TI/requests/renewal-boundary-month.integration-spec.ts`. Fixture không có quyền mang sang ⟹ `[]`; có ⟹ khai đúng quyền đó.

Sửa vì đổi chữ ký: `renewal-outcome.service.spec.ts`, `renewal-record.service.spec.ts`, `subscription-renewal-auto.service.spec.ts`, `subscription-renewal-ranking.policy.spec.ts` (fixture `HeldSeat`), `subscription-period-record-next.service.spec.ts`, `subscription-period-multi-line.service.spec.ts`, `subscription-period-lines.service.spec.ts`, `assignment-carry.repo.spec.ts`, `test/support/subscription-period-service-harness.ts`.

Chạy lại mọi tệp `TI/licensing/subscription-renewal-*`, `renewal-*`, `machine-account-renewal`, `TI/requests/year-start-in-place-switch`. **CI lần 2.**

### E5 — Đóng dòng, đổi workspace, hồ sơ nghỉ việc

**Tệp:** `C/subscription-line/subscription-period-lines.service.ts`, `C/subscription/subscription-change.service.ts`, `ES/emergency-seat-renewal.service.ts`, `ES/emergency-seat-facts.service.ts`, `ES/emergency-seat.repo.ts` (đọc người giữ theo `workspaces.emergency_holder_employee_id`), cửa, `C/workspace/workspace-for-subscription.service.ts`, `C/public/catalog.api.ts`; `src/modules/personnel/public/personnel.types.ts`, `personnel/role-duties/role-duties.{policy,service,listener}.ts`; `notifications/inbox/notification-text/notification-labels.types.ts`.

- `closeLines` với `ENDED`, `REMOVED`: chỉ các dòng **vừa chuyển** sang đóng trong lời gọi, mỗi dòng một mốc `effectiveClosedOn + 1`. Mảng `closeLines` trả về gồm cả dòng đã đóng từ trước nên không dùng làm danh sách này.
- `changeIn`: khóa mọi dòng bằng `lockLinesOf` trước khóa gói khi đổi `workspaceId`; sau UPDATE kỳ, kết thúc khoảng của các dòng kỳ đó tại hôm nay.

| Tệp test                                                                                                                                               | VD          | MUT    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------ |
| mới `TI/catalog/emergency-seat-close.integration-spec.ts`                                                                                              | 16, 17, 27c | 13, 18 |
| sửa `TI/personnel/role-duties.integration-spec.ts`, `role-duties.policy.spec.ts`, `role-duties-view.service.spec.ts`                                   | 21(a)       | 41     |
| sửa vì đổi luồng: `subscription-primary-lock`, `subscription-workspace-flows`, `subscription-change`, `subscription-no-owner` (đều `.service.spec.ts`) | —           | —      |

### E6 — Tiền kho và KPI-4

**Tệp:** `src/modules/budgets/shared-pool-line/shared-pool-line{.policy,-facts.service,-cost.policy}.ts`; `budgets/budget/budget.dto.ts` (một dòng); `budgets/budget-view/budget-table-view.service.ts`; `R/kpi/kpi-missed-adjustment.service.ts`.

| Tệp test                                                                                                                                                                                                                                                                                                                                                                                       | VD                                          | MUT       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------- |
| `shared-pool-line.policy.spec.ts`, mới `shared-pool-line-cost.policy.spec.ts`                                                                                                                                                                                                                                                                                                                  | 10 phần tính, 10b, 10c, 11, 10d phần `null` | 10, 10b   |
| `R/kpi/kpi-missed-adjustment.service.spec.ts`                                                                                                                                                                                                                                                                                                                                                  | 29                                          | 21        |
| mới `TI/budgets/emergency-seat-cost.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                       | 10, 10d, 12                                 | 9, 15, 27 |
| sửa: `shared-pool-line-facts.service.spec.ts`, `…-facts-ledger.service.spec.ts`, `…-facts-vacancy.spec.ts` (thêm facade giả); `shared-pool-line-alert.service.spec.ts`; `budget-table-view.service.spec.ts`, `budget-view.service.spec.ts` (`emergencySeatMinor: 0n` ở mọi `yearFigures`, và một ca khác 0); `test/http/budgets/budget-summary.http-spec.ts` (trường `emergencySeat` bắt buộc) | —                                           | —         |

Commit đầu chỉ di chuyển mã (mục 1.1), không đổi hành vi, ba spec facts xanh trước khi thêm khoảng. Ca mới của `policy` đặt ở `shared-pool-line-cost.policy.spec.ts`. Chạy lại `TI/licensing/role-right-cost`.

### E7 — Seed, hồi quy, báo xong

**Tệp:**

- `src/cli/seed/fixture/shared-demo-v5/` (`organization`, `requests`, `requests-extra`, `seats`, `finance`, `usage`, `catalog`) và tài liệu nêu ở SPEC §8.
- `src/cli/seed/seed-steps.ts`; bước mới `src/cli/seed/steps/emergency-seat.steps.ts`; `src/cli/seed/steps/demo-documents.steps.ts` (`historicalInvoiceSpecs` thêm Google Workspace, SPEC §8).
- Spec và gate liệt kê ở SPEC §8, gồm `test/support/seed-demo-v5-states.ts`, `mf1-request-contract` và `mf5-rightsizing-no-head`.

E7 chỉ bắt đầu khi `dev` đã có gói `seed-vps-timing-2026-12-22`; chưa có ⟹ làm xong E6 rồi báo. Giữ nguyên mức sàn `annualCeiling` và ca chèn job của gói đó trong lượt `apply` đầu tiên.

Điều phối đã chạy thử phần seed không có khoảng khẩn cấp trên `657c21167`; số ở SPEC §8 lấy từ lượt đó. Coder vẫn phải tự chạy, không chép kết quả.

`seed-steps.ts` không tự suy ra thứ tự này, phải khai: `requests.R58`, `requests.R59` → `demo.emergency-seats` → `personnel.events`.

| Tệp test                                                                                            | VD                  | MUT |
| --------------------------------------------------------------------------------------------------- | ------------------- | --- |
| mới `TI/licensing/emergency-seat-not-a-right.integration-spec.ts`                                   | 20                  | —   |
| mới `TI/installation/seed-emergency-seat.integration-spec.ts`; `seed-rerun` chỉ sửa số theo SPEC §8 | 26                  | —   |
| `src/cli/seed/seed-steps.spec.ts`                                                                   | thứ tự ba bước trên | —   |

Hai ca làm thêm ở cuối SPEC §11 đặt trong `emergency-seat-occupancy` (quyền đổi gói đang chờ tranh seat) và `in-place-switch-retro-renewal` (`N.valid_from = startDate`). Chạy lại đủ MUT-1 → 50, **CI lần 3 rồi nightly**, đúng SHA cuối.

## 5. Review Focus

Ca dễ gặp ngoài đời mà bảng VD nói ít; coder thêm test ở task ghi kèm, kết quả khác cột giữa ⟹ GAP (c).

| Ca                                                                  | Hành vi mong đợi                                                             | Task |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---- |
| Một IT Admin phụ trách gửi hai `PATCH` với cùng `expectedUpdatedAt` | yêu cầu sau nhận 409 bản cũ như hiện có, không khoảng nào đổi                | E3   |
| `PATCH` chỉ đổi tên, không gửi `emergencyAccount`                   | không đụng khoảng, không khóa kỳ                                             | E3   |
| Gửi lại đúng yêu cầu vừa thành công với `expectedUpdatedAt` mới     | không thêm khoảng thứ hai                                                    | E3   |
| Workspace không có IT Admin phụ trách khi khoảng tự kết thúc        | ghi thành công, không gửi thông báo                                          | E5   |
| Job: `autoRenew` đổi `true → false` trước khi khóa kỳ               | đi nhánh hết hạn, không ghi kỳ kế, không thử lại                             | E4   |
| Job: `autoRenew` đổi `false → true` trước khi khóa kỳ               | lần đầu rollback vì có người chưa khóa; lần sau khóa người rồi mới ghi kỳ kế | E4   |
| Job: ngày gia hạn bị dời ra sau hôm nay trước khi khóa kỳ           | trả `false`, không ghi gì                                                    | E4   |

## 6. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0 | 22/12 | Bản đầu                                                                                                                                                                                                                                                                                                                                                                                     |
| 1.1 | 22/12 | Theo `egm/13`: cửa của nhóm import, facade nhận id thuê bao, `RenewalPeopleLock` xác nhận bằng kỳ đã khóa, chữ ký chuyển kỳ / đóng dòng đủ dữ kiện, test cũ phải sửa, tách VD và MUT theo bước. Điều phối thêm: tránh vòng capability `workspace` ↔ `subscription-line`                                                                                                                     |
| 1.2 | 22/12 | Theo `egm/14` → `16` và SPEC 0.9.2. H2 kiểm bằng hàm DB dùng chung với S3; recovery cho `role_flags`; `carrySeats` khai, dựng, truyền ở đâu và bảy tệp gọi; bỏ DTO gây vòng capability; `emergencySeatsOpen` cho T6; T2 lấy hợp cặp; job tự gia hạn dùng mốc của kỳ đã khóa; chỗ cho `employee.repo.ts`; trần 400 dòng; giao lại VD-2(a), 4(d), 8, 10, 14, 15b, 33(b); E7 theo bản seed thử |
| 1.3 | 23/12 | Thêm mục 7 cho lượt sửa R1 theo SPEC 0.9.3 §5.4                                                                                                                                                                                                                                                                                                                                             |
| 1.4 | 24/12 | Thêm mục 8 cho lượt sửa R2 theo SPEC 0.9.4 §5.5 |

## 7. Lượt sửa R1

Đo trên `feat/emergency-seat` `7f6e2b273`. Ký hiệu: `ES` = `src/modules/catalog/workspace/emergency-seat/`; `SR` = `src/modules/licensing/subscription-renewal/`. Không migration mới.

### 7.1. Giao diện

```ts
// CatalogApi: đổi tên emergencySeatsOpen; khoảng mở + khoảng nối lại được (SPEC §5.4-B)
emergencySeatsToCarry(subscriptionIds: readonly string[], tx?: DbTx): Promise<ReadonlyMap<string, number>>;

// ES/emergency-seat.repo.ts, nội bộ nhóm: MỘT câu truy vấn giữ đủ bốn điều kiện nối lại; ba nơi dùng chung.
// Module khác không import repo này; T6 đi qua CatalogApi như hiện nay.
resumableSeats(scope: { lineIds: readonly string[] } | { subscriptionIds: readonly string[] } | { workspaceId: string }, tx?: DbTx): Promise<ResumableSeat[]>;
insertReleaseMark(tx: DbTx, seat: ResumableSeat, reason: 'TURNED_OFF' | 'ACCOUNT_REMOVED' | 'WORKSPACE_CHANGED'): Promise<void>; // dấu bỏ chọn: khoảng rỗng

// SR/seats-needed/renewal-seats-needed.policy.ts
// SeatsNeededFacts (ở subscription-renewal.types.ts), SeatsNeededCounts thêm: emergencySeats: number — phần đã nằm trong heldPastRenewal
cancelProblem(counts: Pick<SeatsNeededCounts, 'seatsNeeded' | 'emergencySeats' | 'activeSeatsToday' | 'openRequests'>): SeatsNeededProblem | null;

// SR/lines/subscription-renewal-lines.policy.ts
// validateProposeLines: nhận minimumSeatsTotal: number | null thay cho shortfall
// LineNeedInputs thêm emergencySeats; ComputedLineTarget thêm:
//   emergencySeats: number;  otherNeed: number   — nhu cầu khác đọc lúc ghi, KHÔNG bị bản mục tiêu đã khóa ghi đè
droppedLinesApplied(targets: readonly ComputedLineTarget[], byId: ReadonlyMap<string, number>): ComputedLineTarget[]; // dòng được bỏ ⟹ need = target = 0

// LicensingApi, RevocationViewService, AssignmentChainRepo (R1d): tx thành tùy chọn
renewalCarryChainsOf(tx: DbTx | undefined, assignmentIds: readonly string[], employeeId: string): Promise<Map<string, string[]>>;
```

### 7.2. Task

| Task | Tệp sửa | Test |
| --- | --- | --- |
| R1a | `ES/emergency-seat-renewal.service.ts` (`carryToNextPeriod`, `assertFits`), `ES/emergency-seat-writer.service.ts` (thứ tự `keepsSelection`), `docs/rules/database-business.md`, chú thích `workspace-responsible.service.ts`, `workspace-admins.service.ts`, `catalog/README.md`, mô tả 409 ở controller workspace | VD-42, VD-45 ở `emergency-seat-renewal`, `emergency-seat-writer` (integration) |
| R1b | `SR/seats-needed/renewal-seats-needed.policy.ts`, `.service.ts`; `SR/lines/subscription-renewal-lines.policy.ts`, `…-lines-facts.service.ts`; `SR/record/renewal-record.policy.ts` (`countsRefusal`), `renewal-record.service.ts`; `SR/subscription-renewal.types.ts`, `subscription-renewal-seat.repo.ts` (hai nơi dựng `SeatsNeededFacts`), `subscription-renewal.dto.ts`, `subscription-renewal.mapper.ts`, `subscription-renewal.http-errors.ts` | VD-40: tệp mới `test/integration/licensing/emergency-seat-cancel.integration-spec.ts`; (h), (i) ở `subscription-renewal-lines.policy.spec.ts`; một ca HTTP |
| R1c | `ES/emergency-seat.repo.ts`, `emergency-seat-facts.service.ts`, `emergency-seat-renewal.service.ts`, `emergency-seat-writer.service.ts` (`lockChange`); `catalog/subscription/subscription-change.service.ts` và đường `endSeatsOfMovedLines` (ghi dấu trước khi đổi workspace của kỳ); `catalog/public/catalog.api.ts`; hai nơi gọi ở R1b | VD-41, VD-41b: tệp mới `test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts`; tranh khóa dùng `test/support/lock-wait.ts` |
| R1d | `src/modules/personnel/transfer-effect/transfer-old-rights.service.ts`; `licensing/public/licensing.api.ts`, `licensing/provisioning/revocation-view.service.ts`, `licensing/seat-history/assignment-chain.repo.ts` (chữ ký) | VD-43: cạnh test điều chuyển hiện có |
| R1e | `src/modules/budgets/cycle/baseline.policy.ts`, `baseline.service.ts`, `baseline-catalog-facts.service.ts`, `cycle.dto.ts`, `openapi.json` | VD-44: `baseline.service.spec.ts` và một ca HTTP |
| R1f | Chỉ test; mã sản phẩm không đổi. Kèm bốn dòng "Job" và dòng "không có IT Admin phụ trách" ở mục 5 nếu chưa có test | VD ở bảng R1 của SPEC §11, VD-46, MUT-63 → MUT-67 |

- `renewal-record.service.spec.ts` đã 397/400 dòng: ca mới sang tệp khác.
- Các thư mục `SR` (gốc), `catalog/public`, `budgets/cycle` đủ 25 tệp: không thêm tệp mới ở đó.
- Đổi import giữa capability ⟹ chạy thêm `pnpm arch:capabilities`; `pnpm check` không gọi lệnh này.
- `BaselineService` đủ 8 dependency: đọc khoảng qua `BaselineCatalogFacts`, lớp này đã có `CatalogApi`.
- R1f: VD đỏ trên mã hiện tại ⟹ dừng, ghi GAP, không sửa kỳ vọng.

## 8. Lượt sửa R2

Luật: SPEC 0.9.4 §5.5. Không migration. Không đổi DTO, không đổi `openapi.json`.

| Task | Tệp và hàm | Test |
| --- | --- | --- |
| R2a | `personnel/transfer-effect/transfer-old-rights.service.ts`: `snapshotState` | VD-47 ở `emergency-seat-renewal-people` (integration); ca `K1` dựng như `completeRevocation` ở `transfer-effective-grants.integration-spec.ts` |
| R2b | `SR/lines/subscription-renewal-lines.policy.ts`: `droppedLinesApplied`; `SR/record/renewal-record.service.ts`: `singleLineDecisions` | VD-48 ở `emergency-seat-cancel` (integration); sửa ca VD-40(i) ở `subscription-renewal-lines.policy.spec.ts` theo §5.5-B |
| R2c | Chỉ test | VD-49 ở `emergency-seat-late-renewal` (integration, dùng `overlap` có sẵn); VD-50 ở `baseline.service.spec.ts` |
| R2d | `ES/emergency-seat.repo.ts`: bỏ phạm vi `{ subscriptionIds }` của `ResumableScope` | `tsc`, test sẵn có |
