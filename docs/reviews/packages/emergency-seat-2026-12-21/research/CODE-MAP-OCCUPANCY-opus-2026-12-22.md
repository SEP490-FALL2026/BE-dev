# Bản đồ code cho bảng khoảng chiếm chỗ tài khoản khẩn cấp — subagent Opus (chỉ đọc) — `8e28d5dc8` — 22/12/2026 — NGUYÊN VĂN

Bản đồ code cho bảng khoảng chiếm chỗ của tài khoản khẩn cấp, trên worktree `be-code` @ `8e28d5dc8`. Tôi chỉ đọc, không sửa gì, không chạy test hay seed.

**Kết luận nhanh:**
- Chỉ có 2 trigger DB đếm sức chứa, và cả hai phải đọc thêm bảng mới.
- Phía TS có một cửa tập trung là `SeatOccupancyHook` (licensing cài, catalog gọi). Ngoài cửa đó còn khoảng 8 nơi đếm thẳng `license_assignments`.
- Khi ghi kỳ sau, `recordNext` của catalog là điểm hợp lý để chuyển khoảng sang dòng kế. Nhưng lúc đó đã giữ kỳ (6) nên không được khóa `workspaces` (5b) nữa.

## 1. Nơi đếm seat của dòng/kỳ K2

| # | Nơi (tệp:dòng, hàm) | Đếm gì | Phải cộng khoảng chiếm chỗ? |
|---|---|---|---|
| D1 | `prisma/migrations/20261203000200_w3_license_lots/migration.sql:321` `license_assignment_check_capacity()` (bản mới nhất). Trigger `license_assignments_capacity_on_insert` / `_on_extend` ở `20261020190100_licensing_assignments/migration.sql:226,232` | Đỉnh `count(license_assignments)` theo (sub, plan) mỗi ngày từ `valid_from`, so với `sum(seat_changes.delta)` (dòng có sổ) hoặc `purchased_quantity`. Khóa `subscription_lines FOR UPDATE` ở dòng ~355, bỏ qua K4 | **Có**: cộng số khoảng phủ ngày `d` và thêm `valid_from` của khoảng vào tập ngày xét |
| D2 | `20261203000100_w3_subscription_lines_seat_ledger/migration.sql:371` `seat_changes_check_capacity()`, trigger dòng 415 (AFTER INSERT `seat_changes`), lỗi `seat_changes_below_occupancy` | Khi giảm seat đã mua: `seats < taken` trên từng ngày từ `effective_on` tới `closed_on` | **Có**: chặn giảm dưới số quyền cộng chỗ khẩn cấp |
| D3 | Ngoài D1/D2 không có trigger nào khác kiểm số seat của kỳ/dòng K2. Các guard sức chứa còn lại (`device_activations_check_lot_capacity`, `license_lots_capacity`) là của K4 | — | Không |
| T1 | `licensing/assignment/occupancy/assignment-seat-occupancy.listener.ts:40` `occupiedBySubscription` (`countHolding`), `:47` `occupiedBySubscriptionPlans`, `:95` `seatsOfSubscriptions`, `:106` `seatsAndPlansOfSubscriptions`, `:83` `subscriptionsWithOpenSeats` | Hiện thực `SeatOccupancyReader` (`catalog/public/catalog.extension-points.ts:37`) | **Có**: một chỗ sửa là phủ cả các bên gọi phía catalog ở hàng dưới |
| T1a | Bên gọi phía catalog: `subscription-line.mapper.ts:66` và `subscription-line.service.ts:297` (`freeToday` của dòng); `subscription-view.service.ts:59-64` (`free` của kỳ), `:395-404` (`freeToday` từng dòng); `subscription-change-guard.service.ts:59` `assertNotBelowOccupied` (giảm `purchasedQuantity` khi kỳ không có dòng); `license-lot-*` (K4, không áp dụng) | | Có, qua T1 |
| T2 | `licensing/shared-pool/shared-pool-capacity.repo.ts:47` `occupancyOf`/`occupancyOfMany`, `:67` `occupancyWithPlansOfMany`, `:~140` `occupancyOfPlan`, `occupancyOfPlanPairs` | Đỉnh từ hôm nay trở đi kèm `in_revocation` (SQL thô trên `license_assignments`) | **Có**: cộng vào `occupied`. `in_revocation` thì không |
| T2a | Bên gọi của T2: `shared-pool.service.ts:186` (cấp từ kho), `:207` `stockOfPlans` → `LicensingApi.freeSeatsOfPlans` (`licensing.api.ts:344`, AI `analysis-facts.service.ts:192`) và `licensing-pool-stock.api.ts:36`; `shared-pool-vacancy.service.ts:25` → ghost seat G1 (`optimization/internal-rules/internal-rules-g1.service.ts:31`); `stock-summary/stock-summary-query.service.ts:56` | | Có, qua T2 |
| T3 | `licensing/assignment/assignment.repo.ts:328` `countOccupying` → `occupancy/seat-usage-occupancy.service.ts:36` (bought/taken/free của `/seat-usage`) | | **Có** |
| T4 | `assignment.repo.ts:371` `countHoldingOfSubscriptions` → `LicensingApi.countSeatsOfSubscriptions` (`licensing.api.ts:126`) | Số seat kho đếm | Có, nếu bên đọc dùng để tính chỗ trống |
| T5 | `assignment.repo.ts:390` `countHoldingByHolder` → `budgets/cycle/baseline.service.ts:349` | Seat theo người giữ, tính tiền cho phòng | **Không**: phải loại khỏi tiền phòng. Bảng riêng nên tự đúng |
| T6 | `subscription-renewal/subscription-renewal-seat.repo.ts:89/120` `seatsNeededFacts(ByPlan)` → `seats-needed/renewal-seats-needed.service.ts:54,117` và `lines/subscription-renewal-lines-facts.service.ts:99` `computeForPeriod` (mục tiêu dòng, nhãn `REDUCIBLE` ở `subscription-renewal-lines.policy.ts:30`) | Số seat cần ở kỳ sau | **Có**: chỗ khẩn cấp là nhu cầu cố định |
| T7 | `subscription-renewal-seat.repo.ts:37` `notEndedBy` → `renewal-outcome.service.ts:253` (`assertAllTakenBack`), `:309` (carry), `subscription-renewal-ranking.service.ts:47` | Từng quyền cụ thể | Carry: kiểm sức chứa kỳ sau phải cộng chỗ khẩn cấp (`assertCarryCapacity` `:257`, `assertPerLineCarryCapacity` `:272`). Ranking: không |
| T8 | `seat-history/assignment-seat-month.repo.ts:64` `seatsOfPlans` → `LicensingSeatMonthApi.getSeatsOfMonth` (`licensing-seat-month.api.ts:51`), dùng bởi `shared-pool-line-facts.service.ts:349`, `seat-month-seat-facts.service.ts:24`, `kpi/kpi-missed-adjustment.service.ts:63`; `getSeatsInForceOn` → `running-uncommitted-facts.service.ts:64` | Khoảng giữ seat theo tháng | Kho: **có**, dưới dạng khoảng cờ `emergencySeat` để không thành seat trống. Seat-tháng phòng / running-uncommitted: **không** |
| T9 | `budgets/shared-pool-line/shared-pool-line.policy.ts:88` `countHeldOnDay`, `:107` `trailingVacantDays`; `shared-pool-line-facts.service.ts:156,178` `vacancyOf` (`vacantSeatsAtMonthEnd`); `shared-pool-line-label.policy.ts:99,103,133` (`REDUCIBLE`, tức "Giảm được") | | **Có**: khoảng khẩn cấp phải nằm trong `held` |
| T10 | `seat-target.service.ts:197-226` `resolveK2Line`/`seatsForLineOn` | Chỉ trả số seat mua, không đếm chỗ dùng | Không đổi. Nhưng cần nó để kiểm "dòng đang phục vụ" (`isLineServingOn`) khi IT chọn dòng |
| T11 | `data-import/seat-baseline-import/seat-baseline-rows.policy.ts:300` `occupiedOn` (+ `seat-baseline-import.service.ts:278,307`) | | Nên cộng, cần quyết định |
| — | Ghost seat G3/G4 / `NO_ASSIGNMENT` (`usage-gates.policy.ts:66`, `escalation.policy.ts:26`, `vendor-import-preview.service.ts:83`) | Đã loại theo `emergency_identity` | Bảng riêng không làm sai thêm. Cần xem lại phần định danh lịch sử ở `usage-facts.repo.ts:123` |

## 2. Các đường ghi hồ sơ khẩn cấp

| Đường | Tệp:dòng | Thứ tự khóa hiện tại | DTO / kiểm tra |
|---|---|---|---|
| `POST /workspaces` | `workspace.service.ts:112` `create` | không khóa (insert) | `createWorkspaceBodySchema` (`workspace.dto.ts:40`) **không** có `emergencyAccount`. Không cần đổi |
| `PATCH /workspaces/:id` | controller `:145` → `workspace.service.ts:155` `update` → `updateInTx` `:173` | `requireItAdmin` holder (1, FOR SHARE, `:181`) → `repo.lock` workspace (5b, `:185`) | `updateWorkspaceBodySchema` `workspace.dto.ts:47`, `emergencyAccount` ở `:24-29` {identity ≤1000, occupiesSeat, holderEmployeeId, lastReviewedOn}, nullable (null = xóa). Kiểm: `assertResponsible`, `expectedUpdatedAt` (`WorkspaceStaleError`), `assertWithinLimits`, `cleanedEmergency` `:243`. Audit `WORKSPACE.UPDATED` |
| `PUT /plans/:id/workspace-profile` | `plans.controller.ts:200` → `plan-workspace.service.ts:93` `set` → `writeToWorkspace` `:148` | `requireItAdmins` các người theo id tăng dần (1) → `forSubscription.resolveAndLock` workspace (5b, `:167`) → `workspaceAdmins.setInTx` → `workspaces.updateInTx(..., {employeeChecked:true})` `:192` | `plan.dto.ts:85-92` `emergencyAccount` {identity, occupiesSeat, holderEmployeeId, lastReviewedOn}, nullable. `assertWorkspaceShape`, `assertVendorAdminsEnough`. Đọc lại `plan.repo.ts:82-87` |

- Ghi chú: model `Workspace` ở `prisma/models/catalog.prisma:558-591`, các cột emergency ở `:570-573`. Bảng cũ `PlanWorkspaceProfile` (`:280`) còn cột emergency nhưng không còn được ghi.
- Không có route xóa workspace. "Xóa tài khoản khẩn cấp" nghĩa là `emergencyAccount: null`.
- Seed ghi qua `PUT /plans/{id}/workspace-profile` (`src/cli/seed/steps/catalog.steps.ts:240`).
- `catalog/public/catalog.types.ts:200` (`emergencyAccountDeclared`, dùng ở `personnel/role-duties/role-duties.listener.ts:95`) chỉ đọc.
- **Thứ tự khóa đích:** nhân viên (1) → workspace (5b) → kỳ (6) → dòng (6c) → bảng mới → `license_assignments` (8) khi D1 kích hoạt. Cả hai cửa ghi đều đi qua `updateInTx`, nên đặt logic khoảng ở đó (hoặc ở service mới gọi từ đó).

## 3. Gia hạn / kỳ / đổi workspace / đóng dòng

| Đường | Tệp:dòng | Ghi chú cho thiết kế |
|---|---|---|
| Ghi kỳ sau | `licensing/subscription-renewal/outcome/renewal-outcome.service.ts:150` `recordIn` → `:301` `continueInto` → `periods.recordNextPeriod` → `catalog/subscription/period/subscription-period.service.ts:256` `recordNext` | Thứ tự trong `recordNext`: kỳ cũ đã khóa (6, `awaitingOutcome` `:240-246`) → `lockPlansOfPeriod` plans FOR SHARE (7, `:297`) → `closeLines(..., startDate-1, 'RENEWED')` khóa nhiều dòng (6c, `:272`; `subscription-period-lines.service.ts:71`) → insert kỳ mới → `createRenewedLines` (`:327`). Sau đó `assignments.carry` (`assignment-carry.repo.ts:18`, liệt kê cột). Chỗ hợp lý để chuyển khoảng: ngay sau `createRenewedLines` (đóng khoảng cũ tại `startDate`, mở khoảng trên dòng cùng `plan_id` của kỳ mới), và **trước** `carry` để D1 tính đúng. Không khóa workspace ở đây (đã giữ 6). Kỳ mới có thể là DRAFT (`:345`); line có `quantity=0` thì không được tạo |
| Kiểm chỗ khi carry | `renewal-outcome.service.ts:257` `assertCarryCapacity`, `:272` theo dòng | Phải cộng chỗ khẩn cấp, nếu không D1 sẽ báo lỗi DB thô |
| Gia hạn tự động | `lines/subscription-renewal-auto.service.ts` `autoRenewPeriod` (đi qua `recordIn`) | Như trên |
| Hủy (CANCEL, AS_DECIDED) | `renewal-outcome.service.ts:213-215` → `assertAllTakenBack` `:252` (**bắt buộc** `notEndedBy` rỗng, lỗi `EXCESS_NOT_REVOKED`); `closeLinesIfCancelled` `:183` → `closeExpiredLines` | Khoảng khẩn cấp không phải assignment nên không chặn. Cần quyết định kết thúc khoảng tại `closedOn` trong cùng giao dịch, hoặc cảnh báo |
| Kỳ hết hạn không gia hạn | `subscription-renewal-auto.service.ts:93` `closeExpiredPeriod`, `:104` `markExpired` → `subscription-period.service.ts:357` `closeExpiredLines('ENDED')` | Kết thúc khoảng tại `closedOn` |
| Đổi workspace của kỳ | `catalog/subscription/subscription-change.service.ts:120` `changeIn`; khóa `lockForChange` `:245` → `lockMove` `:269` (workspace cũ và mới 5b theo id, N5) → kỳ (6) / plan (7); `assertLinesFitWorkspace` `:182`; trigger DB `subscriptions_lines_follow_workspace` (`20261203000100...:290-299`) tự chuyển dòng | Kết thúc khoảng trong cùng giao dịch: đã giữ 5b nên an toàn. `assertNotBelowOccupied` `:139` dùng T1 |
| Đóng dòng khác | `subscription-line.service.ts:211` (dòng đổi workspace khi thêm/sửa); không có route `REMOVED` riêng ngoài `closeLines` | `closeLines` là nơi tập trung (`subscription-period-lines.service.ts:71`) |

## 4. Tiền seat / dòng con kho

- **Tính `roleRight`:** `shared-pool-line.policy.ts:16-20` `HeldSeatInterval.roleRight?`; `:22-33` `PoolPeriodMonthCost.roleRightMinor/SeatDays`; `:182-216` `poolPeriodMonthCost` (`roleRightSeatDays × monthly / daysInMonth`); `:241-259` `unallocatedMinorOf`.
- **Gộp:** `shared-pool-line-facts.service.ts:43,72` (kiểu); `:242,252-259` (gộp theo dòng); `:298,306` `buildLineDetail`; `:477-521` `yearFigures`; `:544` `emptyYearFigures`.
- **Nguồn khoảng:** `assignment-seat-month.repo.ts:85,110,132` gắn `roleRight` vào `SeatOfMonth` (`licensing-seat-month.types.ts:26,52`).
- **Cách thêm `emergencySeat`:** thêm cờ `emergencySeat?: true` vào `HeldSeatInterval`/`SeatOfMonth`; lấy khoảng từ bảng catalog qua `CatalogApi`/`SubscriptionPeriodApi` mà budgets đã import, hoặc licensing gộp vào `getSeatsOfMonth`; thêm `emergencySeatMinor/SeatDays` song song `roleRight` ở mọi chỗ trên.
- **Không tính cho phòng:** `seat-month-seat-facts.service.ts:37` và `running-uncommitted-facts.service.ts:269` đang lọc `!roleRight`; phải lọc thêm `emergencySeat` nếu khoảng đi chung luồng `getSeatsOfMonth`. Baseline (`baseline.service.ts:349`) không bị ảnh hưởng vì dùng assignment.
- **DTO/OpenAPI:** `budgets/budget/budget.dto.ts:414-424` `sharedPoolLinesSummarySchema.roleRight`. Tệp đã 501 dòng, sát giới hạn `max-lines` 500 (tính bỏ dòng trống và chú thích). Map ở `budget-view/budget-table-view.service.ts:136`. `openapi.json:144299,144346` (`roleRight` nằm trong `required`). Dòng chi tiết `stock-review.dto.ts:39`, `seat-month.dto.ts:54`, `review/budget-review.dto.ts:97` có `idleCost` nhưng không có `roleRight`.

## 5. Migration, recovery và các gate

- **Recovery:** `installation/public/recovery-target.policy.ts:26` `DATA_REPRESENTATIONS`; `installation/migration-preflight/migration-preflight.repo.ts:61` `recoveryTargetFacts` (mỗi dạng là một probe; mẫu có `hasColumn` ở `:89` cho DB cũ); `Dockerfile:36` `LABEL io.github.baophipham.slm.data-reads=...` phải bằng đúng danh sách (spec `recovery-target.policy.spec.ts`). Dạng mới đề xuất: hàng trong bảng khoảng. Nếu thêm cột line id vào `workspaces` thì cũng là một dạng.
- **Chủ sở hữu model:** `test/gates/architecture-boundaries.gate-spec.ts:32` `PRISMA_MODEL_OWNER`. `Workspace`/`SubscriptionLine`/`SeatChange` thuộc `catalog` (`:94-98`), `LicenseAssignment` thuộc `licensing` (`:112`). Model mới phải đăng ký, đề xuất `catalog`. Khi đó licensing/budgets đọc qua public API của catalog; trigger DB đọc thẳng.
- **Quyền runtime:** `src/infrastructure/database/database-role-judgement.ts:14` `RUNTIME_TABLE_EXCEPTIONS`. Mặc định DML đầy đủ. Chỉ thêm ngoại lệ nếu bảng là append-only (chỉ INSERT+SELECT, như `seat_changes` `:43`). Bảng khoảng cần UPDATE `valid_until` nên giữ mặc định.
- **Bố cục module:** `test/gates/module-layout.gate-spec.ts:24-26` (tối đa 2 cấp thư mục, tối đa 25 tệp mỗi thư mục, spec ≤400 dòng `:439`); eslint `max-lines` 500, `max-lines-per-function` 60.
- **Số tệp hiện tại:** đã đủ 25: `catalog/subscription`, `catalog/public`, `licensing/public`, `licensing/subscription-renewal`, `budgets/budget`. Gần đầy: `catalog/workspace` 23, `catalog/plan` 23, `licensing/assignment` 24. Còn chỗ: `catalog/subscription-line` 20, `budgets/shared-pool-line` 19, `budgets/seat-month` 20, `licensing/shared-pool` 12, `assignment/occupancy` 5. Gợi ý: tạo thư mục con mới, ví dụ `catalog/workspace/emergency-seat/`.
- **Tệp dài:** `subscription-period.service.ts` 518, `shared-pool-line-facts.service.ts` 551, `subscription-view.service.ts` 503, `shared-pool.service.ts` 480 dòng thô. Cần tách nếu thêm nhiều.

## 6. Tầng khóa (`docs/rules/database-business.md`)

- `:126` **5b** `workspaces FOR UPDATE`, luồng đã biết kỳ thì áp N5. `:127` **6** `subscriptions`. `:129` **6c** `subscription_lines`; nhiều dòng thì khóa bằng một câu `ANY … ORDER BY id`. `:130` **6d** `seat_changes` chỉ chèn. `:131` **7** `plans`. `:133` **8** `license_assignments`. `:142` **N5**: đọc `workspace_id` không khóa → khóa workspace theo id (5b) → khóa kỳ (6) → đọc lại, lệch thì rollback và thử lại (`retryOnWorkspaceMove`).
- Bảng mới cần một tầng riêng. Đề xuất "6e: sau 6c, trước 7/8".
- Bất thường hiện có: `recordNext` đang lấy 7 (plans FOR SHARE) **trước** 6c (`subscription-period.service.ts:259` rồi `:272`), ngược bảng. Nên ghi nhận, không dựa vào đó.

## 7. Seed `shared-demo-v5`

- **Kỳ/dòng:** `src/cli/seed/fixture/shared-demo-v5/catalog.ts:103-141` `SUBSCRIPTIONS`. Ví dụ gws mua 10, giữ 5 (`seats.ts:17-18`). `figma`/`claude` có nhiều dòng nhưng `freeAfterBaseline: 0`, không còn chỗ trống.
- **Workspace:** tạo ngầm qua bước `catalog.workspace-profiles` (`catalog.steps.ts:219-245`, `workspaceProfileBody` `:189`, đăng ký `:472`). Bước này chạy **trước** khi có kỳ/dòng, nên chưa có line id lúc đó.
- **Đề xuất:** một bước mới sau khi có dòng (cần `catalog.subscriptions` và lines), gọi `PATCH /workspaces/{id}` với `emergencyAccount{..., occupiesSeat: true, subscriptionLineId}` trên gws hoặc m365 (còn seat trống). Cập nhật `DEMO-DATA-MAP.md` và các spec `shared-demo-v5-catalog.spec.ts` / `shared-demo-v5-seats.spec.ts` (số Trống giảm 1).
