# SPEC — Tài khoản quản trị khẩn cấp _chiếm seat_ trừ sức chứa — bản 0.2 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.2 — chờ EGM.** Thay `DESIGN-0.1.md` (mô hình `license_assignments` bị loại theo `egm/01`). |
| Căn cứ | `QĐ-77d` (tài khoản khẩn cấp chiếm seat thì trừ sức chứa), `INV-01`; Owner `D21-7`, `D21-10`, `D21-13`, `D21-14`, `D21-15`, `D22-5`, `D22-6`, `D22-7`, `D22-8` (BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md`); backlog 131 |
| Bản đồ code | `research/CODE-MAP-OCCUPANCY-opus-2026-12-22.md` (trên `8e28d5dc8`; từ đó tới `39410673f` không đổi tệp nào trong bản đồ, trừ `catalog/public/catalog.api.ts` +5 dòng) |
| Mã đối chiếu | BE `origin/dev` `39410673f` |
| Coder, lúc | Bảo, **sau khi làn S Đợt 4 (`feat/d4-doi-goi`) merge `dev`** (`D22-8`); rebase lên `dev` lúc đó, mọi số dòng trong SPEC kiểm lại |
| Vùng nhạy cảm | Sức chứa (trigger DB), tiền kho, khóa, migration, hợp đồng API. SPEC hiểu được hai cách ở các vùng này ⟹ ghi GAP và **dừng task đó** |

## 0. Thuật ngữ

| Tên | Nghĩa |
| --- | --- |
| Tài khoản khẩn cấp | Hồ sơ `emergencyAccount` của một workspace (`identity`, `occupiesSeat`, `holderEmployeeId`, `lastReviewedOn` — `workspaces.emergency_*`). Credential nằm ngoài hệ thống |
| Khoảng chiếm chỗ | Một hàng bảng mới `workspace_emergency_seats`: tài khoản khẩn cấp của workspace `W` giữ **1 seat** của dòng `K2` `L` trong `[valid_from, valid_until)` |
| Khoảng đang chạy | Khoảng có `valid_until IS NULL` hoặc `valid_until > hôm nay` |
| Trạng thái seat khẩn cấp | Suy ra, không lưu: `NOT_OCCUPYING` (không có tài khoản hoặc `occupiesSeat = false`), `OCCUPYING` (`occupiesSeat = true` và có khoảng phủ hôm nay hoặc bắt đầu sau hôm nay), `LINE_NOT_CHOSEN` (`occupiesSeat = true`, không có khoảng đang chạy) |
| Dòng phục vụ | Dòng `subscription_lines` chưa đóng của một kỳ `ACTIVE`, `K2`, `TERM`, thuộc đúng workspace `W`, phục vụ hôm nay (`seat-target.service.ts` `isLineServingOn`) |

## 1. Hành vi đã chốt

| # | Hành vi | Nguồn |
| --- | --- | --- |
| H1 | IT Admin phụ trách workspace chọn **một dòng phục vụ** của chính workspace đó cho tài khoản khẩn cấp _chiếm seat_; hệ thống mở khoảng từ **hôm nay**; seat _Trống_ của dòng giảm 1 | `D21-10` |
| H2 | Dòng hết seat _Trống_ (tính cả quyền và khoảng khác, từ hôm nay trở đi) ⟹ **409**, không ghi gì | `D22-5` |
| H3 | Tắt _chiếm seat_, đổi dòng, xóa tài khoản khẩn cấp ⟹ khoảng cũ kết thúc **ngay khi ghi** (`valid_until = hôm nay`); đổi dòng mở khoảng mới cùng giao dịch; không có tác vụ thu hồi | `D21-13` |
| H4 | Ghi kỳ kế của thuê bao ⟹ khoảng **tự chuyển** sang dòng cùng `plan_id` của kỳ kế từ ngày bắt đầu kỳ kế; kỳ kế không có dòng cùng gói, hoặc kỳ kế thuộc workspace khác ⟹ khoảng kết thúc, workspace về `LINE_NOT_CHOSEN`, **cảnh báo** IT phụ trách | `D21-14` |
| H5 | Dòng đóng (hủy thuê bao, kỳ hết hạn không gia hạn, dòng bị gỡ), hoặc thuê bao đổi workspace ⟹ khoảng kết thúc, `LINE_NOT_CHOSEN`, cảnh báo như H4 | `D21-14` |
| H6 | Dữ liệu cũ `emergency_occupies_seat = true` chưa có khoảng ⟹ `LINE_NOT_CHOSEN`: **chưa trừ**, màn workspace cảnh báo "chưa chọn dòng". Migration không đoán dòng | `D21-15` |
| H7 | `PUT /plans/{id}/workspace-profile` không nhận dòng: khai _chiếm seat_ qua route này để `LINE_NOT_CHOSEN` (hoặc giữ nguyên khoảng đang chạy nếu đã có); chọn dòng chỉ qua `PATCH /workspaces/{id}` | `D22-7` |
| H8 | Người chịu trách nhiệm nghỉ việc / bị chặn / mất vai IT Admin ⟹ **giữ khoảng**, cảnh báo giao lại; không chặn đóng hồ sơ nghỉ việc | `D22-6`, `QĐ-110j` |
| H9 | Tiền: seat-ngày của khoảng × giá tháng của dòng / số ngày của tháng, vào **_Chưa phân bổ — kho_** dưới dòng con mới `emergencySeat`; không tính cho phòng nào, không cam kết ngân sách, không Request | `D21-10` |
| H10 | Chỉ `K2`. Lô `K4` (khóa theo máy) ngoài phạm vi; kỳ không có dòng (dữ liệu trước sổ số seat) không chọn được | `QĐ-77d`, `DESIGN-0.1` §4 |

## 2. Dữ liệu (model thuộc `catalog`)

### 2.1. Bảng `workspace_emergency_seats`

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `organization_id` | `uuid` NOT NULL | FK `organizations`, như các bảng catalog khác |
| `workspace_id` | `uuid` NOT NULL | FK `workspaces` `RESTRICT` |
| `subscription_line_id` | `uuid` NOT NULL | FK `subscription_lines` `RESTRICT` |
| `subscription_id`, `plan_id` | `uuid` NOT NULL | chép từ dòng; trigger BEFORE INSERT/UPDATE bắt khớp với `subscription_lines` (như `subscription_lines_guard`) — để trigger sức chứa lọc theo `(subscription_id, plan_id)` như `license_assignments` |
| `valid_from` | `date` NOT NULL | |
| `valid_until` | `date` NULL | `CHECK (valid_until IS NULL OR valid_until >= valid_from)` — bằng nhau = khoảng rỗng (bật rồi tắt cùng ngày), không chiếm ngày nào, không tốn tiền |
| `end_reason` | enum mới `EmergencySeatEndReason` NULL | `TURNED_OFF`, `ACCOUNT_REMOVED`, `LINE_CHANGED`, `MOVED_TO_NEXT_PERIOD`, `NO_NEXT_LINE`, `LINE_CLOSED`, `WORKSPACE_CHANGED`; `CHECK ((valid_until IS NULL) = (end_reason IS NULL))` |
| `created_by_employee_id` | `uuid` NULL | IT ghi; `NULL` khi hệ thống chuyển kỳ |
| `created_at`, `ended_at` | `timestamptz` | |

- **Không chồng khoảng:** `EXCLUDE USING gist (workspace_id WITH =, daterange(valid_from, valid_until, '[)') WITH &&)` (khoảng rỗng không chồng gì). Một workspace tại mỗi ngày chiếm tối đa 1 seat.
- **Bất biến:** trigger BEFORE UPDATE: chỉ được đổi `valid_until` (chỉ **giảm** hoặc từ `NULL` sang ngày, không nhỏ hơn `valid_from`), `end_reason`, `ended_at`; cấm DELETE (lịch sử là căn cứ tiền).
- **Quyền runtime:** DML mặc định (cần UPDATE `valid_until`) — không thêm vào `RUNTIME_TABLE_EXCEPTIONS`.
- **Không thêm cột vào `workspaces`.** Dòng hiện tại = dòng của khoảng đang chạy (tránh hai nguồn sự thật và tránh khóa `workspaces` khi chuyển kỳ, xem §5).
- Đăng ký model `WorkspaceEmergencySeat` cho `catalog` ở `test/gates/architecture-boundaries.gate-spec.ts` `PRISMA_MODEL_OWNER`.

### 2.2. Trigger sức chứa

| # | Trigger | Đổi |
| --- | --- | --- |
| S1 | `license_assignment_check_capacity()` (bản mới nhất `20261203000200_w3_license_lots/migration.sql:321`) | **Nhánh có dòng:** `occupied` của mỗi ngày `d` cộng `count(workspace_emergency_seats e WHERE e.subscription_id = NEW.subscription_id AND e.plan_id = NEW.plan_id AND e.valid_from <= d AND (e.valid_until IS NULL OR d < e.valid_until))`; tập ngày xét thêm `e.valid_from` trong `(NEW.valid_from, NEW.valid_until)`. Nhánh không dòng (kỳ trước sổ số seat) **không đổi** (không có khoảng nào trên kỳ không dòng). Phần còn lại chép nguyên văn bản mới nhất |
| S2 | `seat_changes_check_capacity()` (`20261203000100_w3_subscription_lines_seat_ledger/migration.sql:371`) | `taken` cộng số khoảng phủ ngày `d` của cùng `(subscription_id, plan_id)`; tập ngày thêm `e.valid_from` trong phạm vi như dòng `license_assignments`. Giảm seat dưới (quyền + khoảng) ⟹ `seat_changes_below_occupancy` như cũ |
| S3 | **Mới** `workspace_emergency_seat_check_capacity()` AFTER INSERT và AFTER UPDATE OF `valid_until` khi khoảng **dài ra** (như `license_assignments_capacity_on_extend`) | Cùng phép tính S1 nhánh có dòng cho khoảng mới: khóa dòng `FOR UPDATE`, đếm quyền + khoảng mỗi ngày từ `NEW.valid_from` (ngày bắt đầu của quyền, khoảng, `seat_changes` trong phạm vi), so với sổ số seat (hoặc `purchased_quantity` trước khi sổ mở); vượt ⟹ `23514` constraint **`workspace_emergency_seats_capacity`**; dòng thuộc kỳ không phải `K2` ⟹ `23514` `workspace_emergency_seats_k2_only`. Chỉ chạy dưới `READ COMMITTED` như S1 |

Migration theo `create-migration`: một migration `catalog_workspace_emergency_seats` (bảng, enum, guard, S3) rồi `CREATE OR REPLACE` S1, S2 chép đủ bản mới nhất, chỉ thêm phần khoảng. So `pg_get_functiondef` trước–sau trên Postgres 17 cục bộ (AGENTS.md §4 bước 6a2).

## 3. Đường ghi

### 3.1. API

| Route | Đổi |
| --- | --- |
| `PATCH /workspaces/{id}` (`workspace.dto.ts:24-29,47`) | `emergencyAccount` thêm `subscriptionLineId` (tùy chọn; uuid hoặc `null`). Vắng ⟹ giữ dòng hiện tại; `null` ⟹ bỏ chọn (kết thúc khoảng, `LINE_NOT_CHOSEN`); uuid ⟹ chọn / đổi dòng. `occupiesSeat = false` kèm `subscriptionLineId` khác `null` ⟹ 422 `WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT` |
| `PUT /plans/{id}/workspace-profile` (`plan.dto.ts:85-92`) | **Không** thêm trường. Đi qua cùng `updateInTx` với "dòng vắng" (H7) |
| Đọc workspace (`workspace.mapper.ts:56-61`) | `emergencyAccount` thêm `seatState` (`NOT_OCCUPYING`, `OCCUPYING` hoặc `LINE_NOT_CHOSEN`) và `subscriptionLine` ({ `id`, `subscriptionId`, `planId`, `planName`, `validFrom` } hoặc `null`) (khoảng đang chạy; khoảng bắt đầu sau hôm nay — sau chuyển kỳ — thì lấy khoảng phủ hôm nay, không có thì khoảng tương lai sớm nhất) |
| Lỗi mới (`workspace.errors.ts`, http-errors) | 404 `WORKSPACE.EMERGENCY_LINE_NOT_FOUND` (không có dòng); 422 `WORKSPACE.EMERGENCY_LINE_NOT_SERVING` (dòng khác workspace / đã đóng / kỳ không `ACTIVE` / không `K2` / không phục vụ hôm nay); 409 `WORKSPACE.EMERGENCY_LINE_FULL` (H2: bắt trước bằng đếm §4 nhóm A dưới khóa dòng; nếu S3 vẫn bắn `workspace_emergency_seats_capacity` thì ánh xạ cùng mã, không để lỗi DB thô); 422 `WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT` |
| OpenAPI | Mô tả tiếng Việt đủ: ý nghĩa `seatState`, vắng / `null` / uuid, ba mã lỗi; `openapi.json` sinh lại |

### 3.2. Luật trong `WorkspaceService.updateInTx` (`workspace.service.ts:173`)

Gọi tới service mới `catalog/workspace/emergency-seat/emergency-seat-writer.service.ts` **sau** `assertWithinLimits` và **trước** `repo.update`:

| Trước → Sau | Việc |
| --- | --- |
| Không chiếm (hoặc không tài khoản) → `occupiesSeat = true`, có `subscriptionLineId` | Kiểm dòng (§3.1 lỗi), mở khoảng `[hôm nay, NULL)` |
| Không chiếm → `occupiesSeat = true`, dòng vắng / `null` | Không ghi khoảng ⟹ `LINE_NOT_CHOSEN` |
| `OCCUPYING` dòng `L` → `occupiesSeat = true`, dòng vắng | Giữ nguyên (đổi `identity`, `holderEmployeeId`, `lastReviewedOn` **không** kết thúc khoảng — cùng một seat ở hãng) |
| `OCCUPYING` `L` → `occupiesSeat = true`, `subscriptionLineId = L` | Giữ nguyên |
| `OCCUPYING` `L` → `occupiesSeat = true`, `subscriptionLineId = L'` ≠ `L` | Kết thúc khoảng `L` (`LINE_CHANGED`), mở khoảng `L'` từ hôm nay; `L'` đầy ⟹ 409, rollback cả hai |
| `OCCUPYING` → `subscriptionLineId = null` | Kết thúc (`TURNED_OFF`) ⟹ `LINE_NOT_CHOSEN` |
| `OCCUPYING` → `occupiesSeat = false` | Kết thúc (`TURNED_OFF`) |
| `OCCUPYING` → `emergencyAccount = null` | Kết thúc (`ACCOUNT_REMOVED`) |
| Có khoảng **tương lai** (sau chuyển kỳ, chưa tới ngày) | "Kết thúc" áp cho mọi khoảng chưa xong: khoảng phủ hôm nay ⟹ `valid_until = hôm nay`; khoảng chưa bắt đầu ⟹ `valid_until = valid_from` (rỗng) cùng lý do |

- **Kết thúc** = `UPDATE … SET valid_until = hôm nay` (khoảng bắt đầu hôm nay ⟹ rỗng). Hôm nay = `organizationReads.businessToday(now, tx)`.
- **Khóa (đọc lại dưới khóa):** nhân viên `FOR SHARE` (1, đã có) → workspace `FOR UPDATE` (5b, đã có) → kỳ của dòng cũ và mới (6, theo id tăng) → dòng cũ và mới `FOR UPDATE` (6c, một câu `ANY … ORDER BY id`) → `workspace_emergency_seats` của workspace `FOR UPDATE` (**tầng mới 6e**) → S3 chạy khi insert. Ghi tầng 6e vào `docs/rules/database-business.md` (sau 6c, trước 7). Đọc lại `workspace_id`, trạng thái dòng sau khi khóa; lệch ⟹ 422 `EMERGENCY_LINE_NOT_SERVING`.
- **Audit:** `WORKSPACE.UPDATED` hiện có thêm `emergencySeat` ({ `from`, `to` }: id dòng hoặc `null`) vào `before`/`after` (`profileOf`); khoảng do hệ thống đóng/chuyển ghi `WORKSPACE.EMERGENCY_SEAT_MOVED` / `WORKSPACE.EMERGENCY_SEAT_ENDED` (danh mục hành động audit + chữ tiếng Việt).

## 4. Nơi đọc sức chứa — phân loại bắt buộc

Mọi nơi trong bảng phải xử lý đúng cột "Khoảng". Đọc thêm khoảng **qua public API mới của catalog** `EmergencySeatApi` (`catalog/public/emergency-seat.api.ts`): `countBySubscriptionPlansOn(pairs, day, tx?)` (đỉnh từ `day` trở đi, cùng phép tính S1), `intervalsOfSubscriptions(subscriptionIds, from, untilExclusive, tx?)`. Licensing, budgets đã được import catalog (`scripts/arch/tiers.cjs`).

| Nhóm | Nơi (bản đồ code §1) | Khoảng |
| --- | --- | --- |
| A — chỗ trống, cấp, giảm | T1 `AssignmentSeatOccupancy`: `occupiedBySubscription`, `occupiedBySubscriptionPlans`, `seatsOfSubscriptions`, `seatsAndPlansOfSubscriptions` (phần `occupied`; `inRevocation` **không** cộng); T2 `SharedPoolCapacityRepo` (`occupancyOf*`, `occupancyOfPlan*`) ⟹ cấp từ kho, `freeSeatsOfPlans`, `licensing-pool-stock.api.ts`, G1 vacancy, stock summary; T3 `countOccupying` (`/seat-usage`); T4 `countHoldingOfSubscriptions` khi bên đọc tính chỗ trống; T6 `seatsNeededFacts(ByPlan)` (mục tiêu dòng kỳ sau, nhãn `REDUCIBLE`); T7 `assertCarryCapacity` / `assertPerLineCarryCapacity` (cộng khoảng sẽ chuyển sang kỳ kế theo §5); T9 `countHeldOnDay`, `trailingVacantDays`, `vacancyOf`; T11 nhập baseline seat | **Cộng** |
| B — người, tiền phòng | `openHolderCount`, `openAssignmentsOfPlans`, `subscriptionsWithOpenSeats`; T5 `countHoldingByHolder` (baseline ngân sách phòng); seat-tháng phòng `seat-month-seat-facts.service.ts`; `running-uncommitted-facts.service.ts`; GH-1/GH-4; My Software; Request tiếp tục / hoàn trả; thu hồi nghỉ việc / điều chuyển; ghost seat; hồ sơ `NO_ASSIGNMENT` | **Không** cộng, không đổi code (khoảng không nằm trong `license_assignments` nên tự đúng). `subscriptionsWithOpenSeats` **không** cộng để khoảng không chặn đóng thuê bao (H5 tự kết thúc) |
| C — tiền kho | `shared-pool-line-facts.service.ts` (`reviewLinesOfMonth` `:345+`, gộp theo dòng `:242-259`, `buildLineDetail` `:298`, `yearFigures` `:477-521`, `emptyYearFigures` `:544`); `collectCandidateIds` thêm thuê bao chỉ có khoảng | Lấy `intervalsOfSubscriptions`, đưa vào `seats` của đúng dòng dưới dạng `HeldSeatInterval` có `emergencySeat: true` (không qua `getSeatsOfMonth`) |

Đường đọc khác lọc chỗ trống của `K2` theo `(subscription_id, plan_id)` mà không có trong bảng ⟹ GAP vùng nhạy cảm, dừng task.

## 5. Chuyển kỳ, đóng dòng, đổi workspace

| Sự kiện | Nơi | Việc (cùng giao dịch) |
| --- | --- | --- |
| Ghi kỳ kế (`recordNext`, `subscription-period.service.ts:256`) — kể cả gia hạn tự động và ghi hồi tố | ngay sau `createRenewedLines` (`:327`), **trước** `assignments.carry` | Với mỗi khoảng chưa xong trên dòng của kỳ cũ: kỳ kế có dòng cùng `plan_id` **và** cùng `workspace_id` ⟹ kết thúc khoảng cũ tại `startDate` (`MOVED_TO_NEXT_PERIOD`; khoảng bắt đầu từ `startDate` trở đi ⟹ rỗng) và mở khoảng trên dòng mới từ `max(valid_from, startDate)`; không có ⟹ kết thúc tại `startDate` (`NO_NEXT_LINE`) + cảnh báo (§6). Khóa: đã giữ kỳ (6), dòng (6c) ⟹ khóa khoảng (6e); **không** khóa `workspaces`. Kỳ kế `DRAFT` (`:345`) ⟹ coi như không có dòng (`NO_NEXT_LINE`) |
| Hủy (`renewal-outcome.service.ts:213-215`, `closeLinesIfCancelled` `:183`), kỳ hết hạn (`subscription-renewal-auto.service.ts:93,104` → `closeExpiredLines`), gỡ dòng (`closeLines`, `subscription-period-lines.service.ts:71`) | trong `closeLines` / `closeExpiredLines`, cùng câu khóa dòng | Kết thúc khoảng tại `closed_on + 1` (`LINE_CLOSED`) + cảnh báo. `assertAllTakenBack` **không** đếm khoảng |
| Thuê bao đổi workspace (`subscription-change.service.ts:120` `changeIn`) | sau `lockMove` (`:269`, đã giữ 5b cũ và mới) | Kết thúc khoảng của các dòng kỳ đó tại hôm nay (`WORKSPACE_CHANGED`) + cảnh báo. `assertNotBelowOccupied` (`:139`) dùng T1 đã cộng khoảng ⟹ giảm `purchasedQuantity` dưới (quyền + khoảng) bị chặn |

## 6. Cảnh báo

| Trường hợp | Kênh |
| --- | --- |
| `LINE_NOT_CHOSEN` (H4, H5, H6, H7) | Màn workspace: `seatState`; danh sách workspace thêm cờ `EMERGENCY_LINE_NOT_CHOSEN` cạnh `ADMINS_BELOW_MINIMUM` |
| Khoảng do hệ thống kết thúc (H4, H5) | Thông báo trong app cho IT Admin phụ trách workspace, loại mới `WORKSPACE_EMERGENCY_SEAT_ENDED` (tên ứng dụng, gói, ngày kết thúc, lý do; chữ dùng "seat", không "chỗ"/"ghế") — qua `NotificationsApi` như `seat-purchase.service.ts` |
| Người chịu trách nhiệm rời (H8) | `WorkspaceDuty.role` thêm `'EMERGENCY_HOLDER'` (`catalog.types.ts:198`): người giữ tài khoản khẩn cấp hiện trong cảnh báo nghỉ việc / mất vai (`role-duties.listener.ts:95`) như admin; không thêm điều kiện đóng hồ sơ |

## 7. Tiền kho (H9)

- `HeldSeatInterval` (`shared-pool-line.policy.ts:16`) thêm `emergencySeat?: true`; `PoolPeriodMonthCost` thêm `emergencySeatMinor`, `emergencySeatSeatDays` tính như `roleRight` (`:182-216`, `roundHalfAway(seatDays × monthly, daysInMonth)`); cờ `NO_PRICE` / `NO_QUANTITY` ⟹ `null` như `roleRightMinor`.
- `unallocatedMinorOf` (`:241`) cộng `emergencySeatMinor`. Khoảng nằm trong `held` ⟹ **không** thành seat trống (`idleSeatDays` tự giảm). Tổng kho không đổi so với trước khi có khoảng (chỉ chuyển từ `idle` sang `emergencySeat`), trừ khi khoảng làm seat-ngày vượt seat mua — S1/S3 không cho.
- `endedSeats` (`vacancyOf`) **không** liệt kê khoảng.
- DTO: `sharedPoolLinesSummarySchema` (`budget.dto.ts:414-424`) thêm `emergencySeat` cạnh `roleRight` (bắt buộc, cùng kiểu); `budget.dto.ts` đã 501 dòng ⟹ tách schema con ra tệp mới cùng thư mục. Map `budget-table-view.service.ts:136`. Mô tả OpenAPI: "Tiền seat của tài khoản quản trị khẩn cấp chiếm seat của kho".

## 8. Migration dữ liệu, recovery, gate, seed

- Dữ liệu cũ: không chèn khoảng nào (H6). Preflight `migration-preflight.repo.ts:61` thêm dạng dữ liệu `WORKSPACE_EMERGENCY_SEAT` (probe: bảng có hàng; `hasColumn` mẫu `:89` cho DB cũ); `recovery-target.policy.ts:26` `DATA_REPRESENTATIONS` và `Dockerfile:36` label `data-reads` cùng danh sách (spec `recovery-target.policy.spec.ts`).
- Gate: model owner (§2.1); bố cục ≤ 25 tệp mỗi thư mục (`catalog/workspace` 23 ⟹ thư mục con `emergency-seat/`); `max-lines` 500, hàm ≤ 60 dòng; tệp gần trần (`subscription-period.service.ts` 518, `shared-pool-line-facts.service.ts` 551) ⟹ đặt logic mới ở tệp mới, chỉ thêm lời gọi.
- Seed `shared-demo-v5`: bước mới **sau** khi có kỳ/dòng (bước `catalog.workspace-profiles` chạy trước dòng, `catalog.steps.ts:219-245`), gọi `PATCH /workspaces/{id}` chọn một dòng còn seat _Trống_ (gws hoặc m365, `seats.ts:17-18`) ⟹ seat _Trống_ giảm 1, dòng con `emergencySeat` có tiền; thêm 1 workspace `LINE_NOT_CHOSEN` cho màn cảnh báo. Cập nhật `DEMO-DATA-MAP.md`, `shared-demo-v5-catalog.spec.ts`, `shared-demo-v5-seats.spec.ts`. Reseed chạy lại được (`seed:reset`).

## 9. Ví dụ nghiệp vụ (`VD-n`) — mỗi VD ≥ 1 test, coder không đổi kỳ vọng

Fixture chung: workspace `W` (IT phụ trách `A`), thuê bao `S` kỳ `ACTIVE` 01/01/Y–31/12/Y, dòng `L1` gói `P1` mua **3** seat, giá tháng **310.000** VND; dòng `L2` gói `P2` mua 2 seat cùng workspace; hôm nay **10/01/Y** (tháng 31 ngày). Mức test: U = unit, I = integration Postgres, H = http.

| VD | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- |
| VD-1 | `L1` có 2 quyền đang chạy | `A` PATCH `occupiesSeat = true`, `subscriptionLineId = L1` | 200; khoảng `[10/01, NULL)` trên `L1`; `seatState = OCCUPYING`; `/seat-usage` của `L1`: mua 3, dùng 3, trống 0; `freeSeatsOfPlans([P1]) = 0` | I + H |
| VD-2 | Như VD-1 sau khi ghi | cấp thêm một quyền `P1` (tác vụ cấp) | DB từ chối `license_assignments_seat_capacity`; luồng cấp báo hết seat như hiện có | I |
| VD-3 | `L1` có 3 quyền | PATCH chọn `L1` | 409 `WORKSPACE.EMERGENCY_LINE_FULL`; không có khoảng; `seatState` giữ nguyên | I + H |
| VD-4 | Dòng của thuê bao thuộc workspace `W2`; dòng `L1` đã đóng; dòng của kỳ `DRAFT`; id không tồn tại | PATCH chọn từng dòng | 422 `EMERGENCY_LINE_NOT_SERVING` ×3; 404 `EMERGENCY_LINE_NOT_FOUND` | H |
| VD-5 | VD-1 | PATCH `subscriptionLineId = L2` | khoảng `L1` `valid_until = 10/01` (rỗng, `LINE_CHANGED`); khoảng `L2` `[10/01, NULL)`; trống `L1` = 1 | I |
| VD-6 | VD-1, hôm nay đổi sang **20/01** | PATCH `occupiesSeat = false`; ca (b) `emergencyAccount = null`; ca (c) `subscriptionLineId = null` | khoảng `[10/01, 20/01)`, lý do (a) `TURNED_OFF`, (b) `ACCOUNT_REMOVED`, (c) `TURNED_OFF` + `LINE_NOT_CHOSEN`; không tác vụ thu hồi nào | I |
| VD-7 | VD-1 | PATCH đổi `identity` và `holderEmployeeId`, dòng vắng | khoảng giữ nguyên (cùng id, `valid_until NULL`) | I |
| VD-8 | Workspace chưa chiếm | `PUT /plans/{id}/workspace-profile` `occupiesSeat = true`; ca (b) đã `OCCUPYING` `L1` rồi PUT `occupiesSeat = true` | (a) `LINE_NOT_CHOSEN`, không khoảng; (b) khoảng `L1` giữ nguyên | H |
| VD-9 | `occupiesSeat = false` | PATCH kèm `subscriptionLineId = L1` | 422 `EMERGENCY_LINE_WITHOUT_SEAT` | H |
| VD-10 | VD-1, giá `L1` 310.000, không quyền nào khác thay đổi trong tháng | đọc dòng kho tháng 01/Y | `emergencySeatSeatDays = 22`, `emergencySeatMinor = 220.000`; `idleSeatDays` giảm đúng 22 so với khi chưa có khoảng; tổng `unallocated` không đổi; seat-tháng mọi phòng không đổi | U + I |
| VD-11 | VD-6(a) (khoảng `[10/01, 20/01)`) | đọc dòng kho tháng 01/Y | `emergencySeatSeatDays = 10`, `emergencySeatMinor = 100.000` | U |
| VD-12 | Bật rồi tắt cùng 10/01 | đọc kho | khoảng rỗng; `emergencySeatMinor = 0`; seat trống như chưa bật | U + I |
| VD-13 | VD-1; kỳ kế 01/01/Y+1 có dòng `L1'` gói `P1` cùng `W`, mua 3, ghi trên 05/12/Y | ghi kết quả gia hạn (`recordNext`) | khoảng `L1` `valid_until = 01/01/Y+1` (`MOVED_TO_NEXT_PERIOD`); khoảng `L1'` `[01/01/Y+1, NULL)`; carry 2 quyền thành công | I |
| VD-14 | VD-13 nhưng kỳ kế chỉ mua 2 seat ở `L1'` | ghi kết quả | `EXCESS_NOT_REVOKED` `seatsInUse = 3`, `quantity = 2` (khoảng tính là chỗ đang dùng); không ghi gì | I |
| VD-15 | VD-1; kỳ kế không có dòng `P1` (chỉ `P2`) | ghi kết quả | khoảng `L1` kết thúc `01/01/Y+1` (`NO_NEXT_LINE`); `seatState` từ 01/01/Y+1 = `LINE_NOT_CHOSEN`; một thông báo `WORKSPACE_EMERGENCY_SEAT_ENDED` cho `A` | I |
| VD-16 | VD-1 | hủy thuê bao (`CANCEL`, `AS_DECIDED`, mọi quyền đã thu hồi), `closed_on = 31/12/Y` | ghi kết quả thành công (khoảng **không** chặn `assertAllTakenBack`); khoảng `valid_until = 01/01/Y+1` (`LINE_CLOSED`); thông báo cho `A` | I |
| VD-17 | VD-1 | `changeIn` chuyển `S` sang `W2` | khoảng kết thúc hôm nay (`WORKSPACE_CHANGED`); `W` về `LINE_NOT_CHOSEN`; thông báo | I |
| VD-18 | VD-1 (`L1` 2 quyền + khoảng) | ghi `seat_changes` giảm `L1` về 2 từ 15/01 | DB từ chối `seat_changes_below_occupancy`; ca đối chứng giảm về 3 ⟹ chèn được | I |
| VD-19 | VD-1 | đọc mục tiêu dòng kỳ sau (`seatsNeeded` của `L1`) | 3 (2 quyền + 1 khoảng); `L1` không mang nhãn `REDUCIBLE` khi mua 3 | I |
| VD-20 | VD-1 | GH-1, GH-4, My Software, danh sách quyền của người giữ, thu hồi nghỉ việc của người giữ | không thấy khoảng ở đâu cả; người giữ gửi Request cấp `P1` cho mình qua được GH-1 | I |
| VD-21 | VD-1; người giữ bị ghi nghỉ việc | sinh cảnh báo vai trò | cảnh báo có `role = EMERGENCY_HOLDER` cho `W`; khoảng giữ nguyên; hồ sơ nghỉ việc đóng được khi các điều kiện khác đủ | I |
| VD-22 | Dữ liệu cũ: `emergency_occupies_seat = true`, không khoảng | `migrate deploy` rồi đọc workspace | `seatState = LINE_NOT_CHOSEN`; seat trống không đổi so với trước migration; danh sách có cờ `EMERGENCY_LINE_NOT_CHOSEN` | I |
| VD-23 | Hai giao dịch song song cùng chọn `L1` còn **1** seat trống (một là PATCH workspace `W`, một là cấp quyền `P1`) | cùng commit | đúng một thành công; bên kia 409 / lỗi sức chứa như hiện có; DB không vượt 3 | I |
| VD-24 | Khoảng `[10/01, NULL)` | `UPDATE` `valid_from`; `UPDATE` `valid_until` lên muộn hơn khi đã có ngày; `DELETE` | DB từ chối cả ba (guard bất biến) | I |

## 10. Đột biến bắt buộc (`MUT-n`)

| MUT | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-1 | S1 bỏ phần cộng khoảng | VD-2 |
| MUT-2 | S2 bỏ phần cộng khoảng | VD-18 |
| MUT-3 | S3 không gọi / so `>=` thay `>` | VD-3 (bản DB, bỏ kiểm TS), VD-1 |
| MUT-4 | `SharedPoolCapacityRepo` không cộng khoảng | VD-1 (`freeSeatsOfPlans`) |
| MUT-5 | `emergencySeatMinor` tính trên tổng seat-ngày thay seat-ngày của khoảng | VD-10, VD-11 |
| MUT-6 | Kết thúc đặt `valid_until = hôm nay + 1` | VD-6, VD-12 |
| MUT-7 | `recordNext` chuyển khoảng **sau** carry | VD-13 (carry phải tính khoảng) hoặc VD-14 |
| MUT-8 | `recordNext` chuyển sang dòng cùng gói nhưng khác workspace | VD-15 biến thể khác workspace |
| MUT-9 | `assertAllTakenBack` đếm khoảng | VD-16 |
| MUT-10 | Đổi `identity` kết thúc khoảng | VD-7 |
| MUT-11 | Khoảng vào `getSeatsOfMonth` (seat-tháng phòng) | VD-10 (seat-tháng phòng không đổi) |
| MUT-12 | Bỏ kiểm `workspace_id` của dòng khi chọn | VD-4 |

## 11. Task

| Task | Nội dung | VD |
| --- | --- | --- |
| E1 | Migration §2 (bảng, enum, guard, S3, S1, S2) + model + gate owner + preflight/recovery/Dockerfile | VD-2, VD-3, VD-18, VD-22, VD-24 |
| E2 | Ghi: DTO, lỗi, `EmergencySeatWriter` trong `updateInTx`, tầng khóa 6e (`database-business.md`), audit, mapper `seatState` | VD-1, VD-3…VD-9, VD-23 |
| E3 | Đọc nhóm A qua `EmergencySeatApi` | VD-1, VD-14, VD-19 |
| E4 | Chuyển kỳ / đóng dòng / đổi workspace + cảnh báo §6 | VD-13, VD-15…VD-17, VD-21 |
| E5 | Tiền kho §7 + DTO + OpenAPI | VD-10…VD-12 |
| E6 | Seed §8 + hồi quy nhóm B | VD-20 |

Chạy MUT-1…12 trước khi báo xong; ghi `PROGRESS-EMERGENCY-SEAT.md` (CI, nightly, MUT, GAP).

## 12. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | `DESIGN-0.1.md`: ghi seat khẩn cấp thành một `license_assignments` |
| 0.2 | 22/12 | Theo `egm/01` + `D21-13`…`D21-15`, `D22-5`…`D22-8`: bảng khoảng chiếm chỗ thuộc `catalog`, ba trigger sức chứa, phân loại nơi đọc A/B/C, chuyển kỳ trong `recordNext` trước carry, dòng con `emergencySeat`, cảnh báo, VD-1…24, MUT-1…12 |
