# SPEC — Tài khoản quản trị khẩn cấp chiếm seat: trừ sức chứa — bản 0.3 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.3 — chờ EGM Codex (design + codebase-details + implementation-readiness).** Đã qua 4 vòng Sonnet trên 0.2 (`egm/02`…`egm/05`, đều ĐẠT SAU KHI SỬA). Thay `DESIGN-0.1.md`. |
| Căn cứ | `QĐ-77d` (tài khoản quản trị khẩn cấp chiếm seat thì trừ sức chứa); Owner: `D21-10` (IT chọn dòng K2, tiền vào kho), `D21-13` (tắt / đổi dòng / xóa ⟹ trả seat ngay), `D21-14` (tự chuyển sang dòng cùng gói kỳ kế), `D21-15` (dữ liệu cũ chưa có dòng ⟹ chưa trừ), `D22-5` (dòng hết seat ⟹ 409), `D22-6` (người giữ rời ⟹ giữ khoảng, cảnh báo), `D22-7` (route cũ không nhận dòng), `D22-8` (Bảo, sau làn S), `D22-9` (kỳ kế thiếu seat ⟹ chặn ghi gia hạn) — BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md`. Backlog 131 |
| Bản đồ code | `research/CODE-MAP-OCCUPANCY-opus-2026-12-22.md` (mã `T1`…`T11`, `D1`, `D2` dùng ở §4 là mã của bản đồ này) |
| Mã đối chiếu | BE `origin/dev` `39410673f`. Coder rebase lên `dev` sau khi làn S Đợt 4 merge; **mọi tên hàm / trigger kiểm lại trên `dev` lúc đó** (làn S có thể đã đổi) — lệch ⟹ GAP (d) |
| Coder | Bảo, nhánh `feat/emergency-seat`, sau khi `feat/d4-doi-goi` merge `dev` (`D22-8`) |
| Vùng nhạy cảm | Sức chứa (trigger DB), tiền kho, khóa, migration, hợp đồng API. SPEC hiểu được hai cách ở các vùng này ⟹ GAP, **dừng task đó** |

## 0. Thuật ngữ

| Tên | Nghĩa (bảng / cột) |
| --- | --- |
| Hôm nay | `organizationReads.businessToday(now, tx)` — ngày nghiệp vụ của tổ chức |
| Kỳ | Một hàng `subscriptions` (thuê bao của một kỳ). Ghi kỳ kế = **tạo hàng `subscriptions` mới**, cùng `workspace_id` với kỳ trước (`subscription-period.service.ts` `buildNextState`) |
| Dòng | Một hàng `subscription_lines` của một kỳ: một gói (`plan_id`), số seat mua. Một kỳ có tối đa một dòng mỗi gói (trigger `D1` tìm dòng theo `(subscription_id, plan_id)`). `workspace_id` của dòng đi theo kỳ (trigger `subscriptions_lines_follow_workspace`) |
| Sổ số seat | `seat_changes` của dòng (tổng `delta` tới ngày `d`); trước ngày `ledger_opened_on` dùng `subscriptions.purchased_quantity` |
| `K2` | `plans.provisioning_type = 'K2'`: seat trong workspace dùng chung. `K4` = lô khóa — ngoài phạm vi |
| Quyền | Một hàng `license_assignments` |
| Seat _Trống_ | Seat mua của dòng trừ quyền đang giữ và khoảng chiếm seat |
| Tài khoản khẩn cấp | `emergencyAccount` của workspace (`workspaces.emergency_identity`, `emergency_occupies_seat`, `emergency_holder_employee_id`, `emergency_last_reviewed_on`). Credential ngoài hệ thống |
| IT Admin phụ trách workspace | `workspaces.responsible_it_admin_employee_id` — người duy nhất được sửa hồ sơ workspace (`assertResponsible`) và nhận thông báo §6 |
| Người giữ tài khoản khẩn cấp | `emergency_holder_employee_id` (một IT Admin) |
| Khoảng chiếm seat | Một hàng bảng mới `workspace_emergency_seats` (§2.1): tài khoản khẩn cấp của workspace `W` giữ **1 seat** của dòng `L` trong `[valid_from, valid_until)` |
| Khoảng rỗng | `valid_until = valid_from`: không chiếm ngày nào, không tốn tiền (bật rồi tắt cùng ngày, hoặc khoảng tương lai bị hủy) |
| Khoảng còn hiệu lực | Khoảng **không rỗng** và `valid_until IS NULL OR valid_until > hôm nay` (phủ hôm nay hoặc bắt đầu sau hôm nay) |
| Trạng thái seat khẩn cấp (`seatState`) | Suy ra, không lưu: `NOT_OCCUPYING` (không tài khoản, hoặc `occupiesSeat = false`); `OCCUPYING` (`occupiesSeat = true` và có khoảng còn hiệu lực); `LINE_NOT_CHOSEN` (`occupiesSeat = true`, không có khoảng còn hiệu lực) |
| Dòng phục vụ | Dòng chưa đóng (`closed_on IS NULL` hoặc `≥ hôm nay`) của một kỳ `ACTIVE`, `kind = TERM`, gói `K2`, thuộc đúng workspace `W`, phục vụ hôm nay (`seat-target.service.ts` `isLineServingOn`) |
| Màn hình cảnh báo | Cờ trên dữ liệu đọc workspace (`seatState`, cờ danh sách §6) |
| Thông báo | Một bản ghi thông báo trong app (`NotificationsApi`) |
| Tiền kho | Dòng _Chưa phân bổ — kho_ của tháng (`budgets/shared-pool-line`); dòng con = một khoản cấu thành (`roleRight`, mới: `emergencySeat`) |

## 1. Hành vi đã chốt

| # | Hành vi | Nguồn |
| --- | --- | --- |
| H1 | IT Admin phụ trách workspace chọn **một dòng phục vụ** của chính workspace cho tài khoản khẩn cấp chiếm seat; khoảng mở từ hôm nay; seat _Trống_ của dòng giảm 1 | `D21-10` |
| H2 | Dòng hết seat _Trống_ (quyền + khoảng, mọi ngày từ hôm nay) ⟹ 409 `WORKSPACE.EMERGENCY_LINE_FULL`, không ghi gì | `D22-5` |
| H3 | Tắt chiếm seat, đổi dòng, bỏ chọn dòng, xóa tài khoản khẩn cấp ⟹ khoảng kết thúc khi ghi (§3.3); đổi dòng mở khoảng mới cùng giao dịch; không tác vụ thu hồi | `D21-13` |
| H4 | Ghi kỳ kế ⟹ khoảng tự chuyển sang dòng cùng `plan_id` của kỳ kế từ ngày bắt đầu kỳ kế. Kỳ kế không có dòng cùng gói, hoặc kỳ kế `DRAFT` ⟹ khoảng kết thúc, workspace về `LINE_NOT_CHOSEN`, **thông báo** §6 | `D21-14` |
| H5 | Kỳ kế có dòng cùng gói nhưng thiếu seat cho (quyền mang sang + khoảng) ⟹ **chặn** ghi kỳ kế: `EXCESS_NOT_REVOKED`, `details.emergencySeats = 1` | `D22-9` |
| H6 | Dòng đóng (hủy thuê bao, kỳ hết hạn không gia hạn, gỡ dòng), thuê bao đổi workspace ⟹ khoảng kết thúc, `LINE_NOT_CHOSEN`, thông báo §6 | `D21-14` |
| H7 | Dữ liệu cũ `emergency_occupies_seat = true` chưa có khoảng ⟹ `LINE_NOT_CHOSEN`: **chưa trừ**; migration không đoán dòng | `D21-15` |
| H8 | `PUT /plans/{id}/workspace-profile` không nhận dòng. Khai chiếm seat qua route này ⟹ `LINE_NOT_CHOSEN`. Nếu workspace đã có khoảng còn hiệu lực ⟹ giữ nguyên khoảng | `D22-7` |
| H9 | Người giữ tài khoản khẩn cấp nghỉ việc / bị chặn / mất vai IT Admin ⟹ **giữ khoảng**; người đó hiện trong cảnh báo vai trò nghỉ việc (§6); không chặn đóng hồ sơ nghỉ việc | `D22-6`, `QĐ-110j` |
| H10 | Tiền: seat-ngày của khoảng × giá tháng của dòng / số ngày của tháng, vào tiền kho dòng con `emergencySeat`; không tính cho phòng nào, không cam kết ngân sách, không Request | `D21-10` |
| H11 | Chỉ `K2`; kỳ không có dòng (dữ liệu trước sổ số seat) không chọn được | `QĐ-77d`, `D21-10` |

## 2. Dữ liệu (model thuộc `catalog`)

### 2.1. Bảng `workspace_emergency_seats`

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | `uuid` | PK, `DEFAULT gen_random_uuid()` |
| `organization_id` | `uuid` | NOT NULL, FK `organizations` |
| `workspace_id` | `uuid` | NOT NULL, FK `workspaces` `RESTRICT` |
| `subscription_line_id` | `uuid` | NOT NULL, FK `subscription_lines` `RESTRICT` |
| `subscription_id`, `plan_id` | `uuid` | NOT NULL. Chép từ dòng **để trigger sức chứa lọc cùng khóa `(subscription_id, plan_id)` như `license_assignments`**; guard BEFORE INSERT bắt khớp với `subscription_lines` và bắt `workspace_id` = workspace của dòng |
| `valid_from` | `date` | NOT NULL |
| `valid_until` | `date` | NULL. `CHECK (valid_until IS NULL OR valid_until >= valid_from)` |
| `end_reason` | enum mới `EmergencySeatEndReason` | NULL. `CHECK ((valid_until IS NULL) = (end_reason IS NULL))` |
| `created_by_employee_id` | `uuid` | NULL (hệ thống chuyển kỳ ⟹ `NULL`) |
| `created_at` | `timestamptz` | NOT NULL `DEFAULT now()` |
| `ended_at` | `timestamptz` | NULL; `CHECK ((ended_at IS NULL) = (valid_until IS NULL))` |

- `EmergencySeatEndReason`: `TURNED_OFF` (tắt hoặc bỏ chọn dòng), `ACCOUNT_REMOVED`, `LINE_CHANGED`, `MOVED_TO_NEXT_PERIOD`, `NO_NEXT_LINE`, `LINE_CLOSED`, `WORKSPACE_CHANGED`.
- **Không chồng khoảng:** `EXCLUDE USING gist (workspace_id WITH =, daterange(valid_from, valid_until, '[)') WITH &&)`. Extension `btree_gist` đã có (`20261012092159_organization_foundation/migration.sql:177`). Prisma không mô tả được EXCLUDE: khai trong SQL migration như các EXCLUDE hiện có. Lỗi `23P01` khi ghi ⟹ 409 `WORKSPACE.EMERGENCY_LINE_FULL`.
- **Guard bất biến (BEFORE UPDATE, BEFORE DELETE):** chỉ được đổi `valid_until` từ `NULL` sang một ngày, hoặc **giảm** một ngày đã có (không nhỏ hơn `valid_from`); `end_reason`, `ended_at` chỉ đặt cùng lúc với `valid_until`; mọi cột khác không đổi; cấm DELETE (lịch sử là căn cứ tiền). Hệ quả: khoảng không bao giờ dài ra.
- **Ràng buộc với cờ (AFTER UPDATE trên `workspaces`):** `emergency_occupies_seat IS NOT TRUE` hoặc `emergency_identity IS NULL` mà workspace còn khoảng còn hiệu lực ⟹ `23514` `workspace_emergency_seat_flag`. Bảo đảm mọi đường ghi cờ đi qua writer §3.3 (ghi khoảng trước, cờ sau trong cùng giao dịch).
- Quyền runtime: DML mặc định (cần UPDATE); không thêm vào `RUNTIME_TABLE_EXCEPTIONS`.
- Không thêm cột vào `workspaces`: dòng hiện tại = dòng của khoảng còn hiệu lực.

### 2.2. Đếm sức chứa trong DB

Hàm mới `emergency_seats_on(p_subscription_id uuid, p_plan_id uuid, p_day date) RETURNS bigint` = số khoảng **không rỗng** có `subscription_id = p_subscription_id`, `plan_id = p_plan_id`, `valid_from <= p_day`, `valid_until IS NULL OR p_day < valid_until`. Ba trigger dùng chung hàm này.

| # | Trigger | Đổi |
| --- | --- | --- |
| S1 | `license_assignment_check_capacity()` (bản mới nhất ở `dev` lúc rebase; tại `39410673f`: `20261203000200_w3_license_lots/migration.sql:321`) | Chép nguyên văn bản mới nhất. Chỉ **nhánh có dòng** đổi: (1) `occupied` ngày `d` cộng `emergency_seats_on(NEW.subscription_id, NEW.plan_id, d)`; (2) tập ngày xét thêm `valid_from` của các khoảng cùng `(subscription_id, plan_id)` lớn hơn `NEW.valid_from` và nhỏ hơn `NEW.valid_until` (`NEW.valid_until IS NULL` ⟹ không giới hạn trên). Nhánh không dòng không đổi |
| S2 | `seat_changes_check_capacity()` (`20261203000100_w3_subscription_lines_seat_ledger/migration.sql:371`) | Chép nguyên văn. (1) `taken` ngày `d` cộng `emergency_seats_on(line.subscription_id, line.plan_id, d)`; (2) tập ngày thêm `valid_from` các khoảng của dòng trong `(NEW.effective_on, line.closed_on]` |
| S3 | **Mới** `workspace_emergency_seat_check_capacity()`, **chỉ AFTER INSERT** trên `workspace_emergency_seats`, bỏ qua khoảng rỗng | (1) Isolation khác `READ COMMITTED` ⟹ `55000` `workspace_emergency_seats_capacity_isolation` (như S1). (2) Gói của dòng không phải `K2` ⟹ `23514` `workspace_emergency_seats_k2_only`. (3) Khóa dòng `FOR UPDATE`. (4) Tập ngày = `NEW.valid_from` ∪ `valid_from` của quyền, khoảng, `effective_on` của `seat_changes` cùng dòng nằm trong `(NEW.valid_from, NEW.valid_until)` (`NULL` ⟹ không giới hạn). (5) Với mỗi ngày `d`: `quyền(d) + emergency_seats_on(d)` (đã gồm `NEW`) **`>`** `seats(d)` (sổ số seat, hoặc `purchased_quantity` trước khi sổ mở) ⟹ `23514` `workspace_emergency_seats_capacity`; `seats(d)` không biết ⟹ cùng mã |

**Migration** (skill `create-migration`; kiểm trên Postgres 17 cục bộ theo AGENTS.md §4 bước 6a2):

1. `<ts>_catalog_workspace_emergency_seats_enum` — chỉ `CREATE TYPE "EmergencySeatEndReason"`.
2. `<ts>_catalog_workspace_emergency_seats` — bảng, CHECK, EXCLUDE, guard bất biến, ràng buộc cờ, hàm `emergency_seats_on`, S3, rồi `CREATE OR REPLACE` S1, S2.

So `pg_get_functiondef` của S1, S2 trước–sau: khác đúng phần §2.2, không mất literal nào.

## 3. Đường ghi

### 3.1. API

| Route | Đổi |
| --- | --- |
| `PATCH /workspaces/{id}` | `emergencyAccount` là thay **cả object** như hiện nay (`occupiesSeat` bắt buộc trong object). Thêm `subscriptionLineId` tùy chọn: **vắng** ⟹ giữ dòng hiện tại; **`null`** ⟹ bỏ chọn dòng; **uuid** ⟹ chọn / đổi dòng |
| `PUT /plans/{id}/workspace-profile` | Không thêm trường; đi qua cùng writer với "dòng vắng" (H8) |
| Đọc workspace | `emergencyAccount` (khi khác `null`) thêm `seatState` và `subscriptionLine`. `emergencyAccount = null` ⟹ coi `NOT_OCCUPYING`, không có trường |

`subscriptionLine` = { `id`, `subscriptionId`, `planId`, `planName`, `occupiedFrom` (= `valid_from` của khoảng) } hoặc `null`. Chọn khoảng theo thứ tự: (1) khoảng phủ hôm nay; (2) không có ⟹ khoảng còn hiệu lực bắt đầu sớm nhất sau hôm nay; (3) không có ⟹ `null`.

Ví dụ: `{"identity":"breakglass@co","occupiesSeat":true,"seatState":"OCCUPYING","subscriptionLine":{"id":"…","subscriptionId":"…","planId":"…","planName":"Team","occupiedFrom":"2027-01-10"},…}`; `{"occupiesSeat":true,"seatState":"LINE_NOT_CHOSEN","subscriptionLine":null,…}`; `{"occupiesSeat":false,"seatState":"NOT_OCCUPYING","subscriptionLine":null,…}`.

**Lỗi mới** (thứ tự kiểm như bảng; dừng ở lỗi đầu):

| # | Mã | HTTP | Khi |
| --- | --- | --- | --- |
| 1 | `WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT` | 422 | `occupiesSeat = false` mà `subscriptionLineId` là uuid |
| 2 | `WORKSPACE.EMERGENCY_LINE_NOT_FOUND` | 404 | uuid không phải dòng nào |
| 3 | `WORKSPACE.EMERGENCY_LINE_NOT_SERVING` | 422 | dòng không phải dòng phục vụ của workspace (khác workspace, đóng, kỳ không `ACTIVE`, gói không `K2`, không phục vụ hôm nay) |
| 4 | `WORKSPACE.EMERGENCY_LINE_FULL` | 409 | H2: kiểm bằng `EmergencySeatApi.countBySubscriptionPlansOn` dưới khóa dòng; S3 (`workspace_emergency_seats_capacity`) hoặc EXCLUDE (`23P01`) vẫn phát ⟹ ánh xạ cùng mã |

OpenAPI mô tả tiếng Việt: ba giá trị `seatState`; ba cách gửi `subscriptionLineId`; bốn mã lỗi trên; `openapi.json` sinh lại. Quyền gọi không đổi (IT Admin phụ trách workspace; người khác ⟹ lỗi hiện có `WORKSPACE.NOT_RESPONSIBLE`).

### 3.2. Tầng khóa

| Tầng | Đối tượng (`docs/rules/database-business.md`) |
| --- | --- |
| 1 | `employees` |
| 5b | `workspaces` `FOR UPDATE` |
| 6 | `subscriptions` (kỳ) |
| 6c | `subscription_lines` `FOR UPDATE`, nhiều dòng một câu `ANY … ORDER BY id` |
| **6e (mới)** | `workspace_emergency_seats` `FOR UPDATE` của workspace / dòng liên quan, theo `id` tăng |
| 7 | `plans` |
| 8 | `license_assignments` |

Ghi tầng 6e vào `docs/rules/database-business.md`.

| Luồng | Dãy khóa |
| --- | --- |
| PATCH / PUT workspace (writer §3.3) | 1 (người giữ, `FOR SHARE`, đã có) → 5b (đã có) → 6 kỳ của dòng cũ và mới (theo id) → 6c dòng cũ và mới → 6e → INSERT (S3 khóa lại dòng, đã giữ) |
| `recordNext` (§5) | 6 (kỳ cũ, đã giữ) → 7 (`plans FOR SHARE`, đã có — bất thường đã biết của luồng này, không đổi) → 6c (`closeLines`, đã có) → 6e → INSERT khoảng mới (S3) → carry (8). Không khóa 5b: kỳ kế cùng `workspace_id` với kỳ cũ (§0), workspace không đổi trong luồng |
| Đóng dòng (`closeLines`, `closeExpiredLines`) | 6c (đã có) → 6e |
| `changeIn` (đổi workspace) | 5b cũ + mới (đã có, N5) → 6 → 6c các dòng của kỳ → 6e |

### 3.3. Writer trong `WorkspaceService.updateInTx`

Lớp mới `EmergencySeatWriter` (`catalog/workspace/emergency-seat/emergency-seat-writer.service.ts`), gọi sau `assertWithinLimits`, **trước** `repo.update` (khoảng đổi trước, cờ sau — ràng buộc §2.1).

**Kết thúc khoảng** (mọi nơi trong SPEC): mỗi khoảng còn hiệu lực được đặt `valid_until = max(valid_from, mốc)`, `end_reason`, `ended_at = now()`. Mốc của writer = hôm nay.

| Trước | Gửi | Việc |
| --- | --- | --- |
| `NOT_OCCUPYING` hoặc `LINE_NOT_CHOSEN` | `occupiesSeat = true`, uuid | Kiểm lỗi §3.1; mở khoảng `[hôm nay, NULL)` |
| `NOT_OCCUPYING` hoặc `LINE_NOT_CHOSEN` | `occupiesSeat = true`, vắng / `null` | Không ghi khoảng ⟹ `LINE_NOT_CHOSEN` |
| `LINE_NOT_CHOSEN` | `occupiesSeat = false` hoặc `emergencyAccount = null` | Không ghi khoảng |
| `OCCUPYING` dòng `L` | `occupiesSeat = true`, vắng hoặc `= L` | Giữ nguyên. Đổi `identity`, `holderEmployeeId`, `lastReviewedOn` **không** kết thúc khoảng (cùng một seat ở hãng) |
| `OCCUPYING` dòng `L` | `occupiesSeat = true`, uuid `L'` ≠ `L` | Kết thúc (`LINE_CHANGED`), mở khoảng `L'` từ hôm nay; `L'` lỗi ⟹ rollback cả hai |
| `OCCUPYING` | `occupiesSeat = true`, `null` | Kết thúc (`TURNED_OFF`) ⟹ `LINE_NOT_CHOSEN` |
| `OCCUPYING` | `occupiesSeat = false` | Kết thúc (`TURNED_OFF`) |
| `OCCUPYING` | `emergencyAccount = null` | Kết thúc (`ACCOUNT_REMOVED`) |

- Đang `OCCUPYING` với hai khoảng (một phủ hôm nay, một tương lai sau chuyển kỳ): "kết thúc" áp cho cả hai (khoảng tương lai thành rỗng).
- **Audit:** `WORKSPACE.UPDATED` (đã có) thêm vào `before`/`after` trường `emergencySeatLineId` (id dòng hoặc `null`). Khoảng do hệ thống chuyển / kết thúc (§5) ghi một hành động mới `WORKSPACE.EMERGENCY_SEAT_CHANGED`, payload `{ fromLineId, toLineId, endReason, onDate }`, chữ tiếng Việt: "Hệ thống chuyển / kết thúc seat của tài khoản quản trị khẩn cấp" (danh mục hành động audit + bộ chữ).

## 4. Nơi đọc sức chứa

Đọc khoảng qua public API mới của catalog `EmergencySeatApi` (`catalog/public/emergency-seat.api.ts`): `countBySubscriptionPlansOn(pairs, day, tx?)` trả, mỗi cặp `(subscriptionId, planId)`, số khoảng lớn nhất trên mọi ngày từ `day` trở đi (cùng cách đếm của S1); `intervalsOfSubscriptions(subscriptionIds, from, untilExclusive, tx?)`. Licensing và budgets được import `catalog` (`scripts/arch/tiers.cjs`).

**Nhóm A — cộng khoảng** (mỗi hàng một VD bắt đột biến):

| Mã | Nơi | VD |
| --- | --- | --- |
| T1 | `AssignmentSeatOccupancy` — `occupiedBySubscription`, `occupiedBySubscriptionPlans`, `seatsOfSubscriptions`, `seatsAndPlansOfSubscriptions` (phần `occupied`; `inRevocation` **không** cộng) | VD-1(c), VD-19 |
| T2 | `SharedPoolCapacityRepo` (`occupancyOf*`, `occupancyOfPlan*`) ⟹ cấp từ kho, `LicensingApi.freeSeatsOfPlans`, `licensing-pool-stock.api.ts`, G1 vacancy, stock summary | VD-1(b) |
| T3 | `AssignmentRepo.countOccupying` ⟹ `/seat-usage` | VD-1(a) |
| T4 | `AssignmentRepo.countHoldingOfSubscriptions` ⟹ `LicensingApi.countSeatsOfSubscriptions` — chỉ bên đọc dùng để tính seat _Trống_ (liệt kê bên đọc trong PROGRESS; bên đọc đếm người ⟹ không cộng, ghi GAP vùng thường) | VD-1(d) |
| T6 | `seatsNeededFacts(ByPlan)` ⟹ mục tiêu dòng kỳ sau, nhãn `REDUCIBLE` | VD-14(b) |
| T7 | `assertCarryCapacity`, `assertPerLineCarryCapacity` — xem §5 bước 3 | VD-14 |
| T9 | `shared-pool-line.policy.ts` `countHeldOnDay`, `trailingVacantDays`; `vacancyOf` — qua `held` có khoảng (§7) | VD-10(b) |
| T11 | nhập baseline seat (`seat-baseline-rows.policy.ts` `occupiedOn`) | VD-25 |

**Nhóm B — không cộng, không đổi code** (khoảng không nằm trong `license_assignments`): `openHolderCount`, `openAssignmentsOfPlans`, `subscriptionsWithOpenSeats` (khoảng không chặn đóng thuê bao — H6 tự kết thúc), T5 `countHoldingByHolder` (baseline ngân sách phòng), seat-tháng phòng, `running-uncommitted`, GH-1 / GH-4 (giới hạn gửi Request theo người), My Software, Request tiếp tục / hoàn trả, thu hồi nghỉ việc / điều chuyển, ghost seat, hồ sơ `NO_ASSIGNMENT`. Hồi quy: VD-20(a)…(d).

**Nhóm C — tiền kho:** §7.

`T8` (`getSeatsOfMonth`) thuộc nhóm B: khoảng **không** đi qua hàm này (tiền kho đọc riêng §7). `T10` (`resolveK2Line`) không đếm chỗ, chỉ dùng để kiểm dòng phục vụ.

Đường đọc khác đếm seat _Trống_ của `K2` theo `(subscription_id, plan_id)` mà không có trong bảng ⟹ GAP vùng nhạy cảm, dừng task.

## 5. Ghi kỳ kế, đóng dòng, đổi workspace

### 5.1. `recordNext` (`subscription-period.service.ts`) — kể cả gia hạn tự động và ghi hồi tố

Thêm một lời gọi tới service mới (`catalog/workspace/emergency-seat/emergency-seat-renewal.service.ts`) — không viết logic vào `subscription-period.service.ts` (đã 518 dòng).

1. Sau `createRenewedLines`: với mỗi khoảng còn hiệu lực (hoặc phủ `startDate`) trên dòng của kỳ cũ, tìm dòng của kỳ kế cùng `plan_id`.
2. Kỳ kế `DRAFT` hoặc không có dòng cùng gói ⟹ kết thúc khoảng tại mốc `startDate` (`NO_NEXT_LINE`) + thông báo §6.
3. Có dòng ⟹ trước carry, cộng 1 vào số seat đang dùng của gói đó trong `assertCarryCapacity` / `assertPerLineCarryCapacity` (`renewal-outcome.service.ts`); vượt ⟹ `EXCESS_NOT_REVOKED` với `details.emergencySeats = 1`, rollback toàn bộ (H5). Mã HTTP và hình lỗi như hiện có (`subscription-renewal.http-errors.ts`).
4. Đủ seat ⟹ kết thúc khoảng cũ tại mốc `startDate` (`MOVED_TO_NEXT_PERIOD`), mở khoảng trên dòng kỳ kế từ `max(valid_from cũ, startDate)` (`created_by_employee_id = NULL`); S3 chạy.
5. Rồi carry như hiện có.

Ghi hồi tố (`startDate` trong quá khứ) cắt khoảng về `startDate` như carry đang cắt quyền; seat-ngày không mất, chỉ đổi dòng (và giá) từ `startDate`.

### 5.2. Đóng dòng và đổi workspace

| Sự kiện | Nơi | Việc (cùng giao dịch) |
| --- | --- | --- |
| Hủy (`CANCEL`, `AS_DECIDED`), kỳ hết hạn không gia hạn, gỡ dòng | trong `closeLines` / `closeExpiredLines` (`subscription-period-lines.service.ts`), sau khi khóa dòng | Kết thúc khoảng tại mốc `closed_on + 1` (`LINE_CLOSED`) + thông báo. `assertAllTakenBack` **không** đếm khoảng |
| Thuê bao đổi workspace (`subscription-change.service.ts` `changeIn`) | sau `lockMove` | Kết thúc khoảng của các dòng kỳ đó tại hôm nay (`WORKSPACE_CHANGED`) + thông báo. `assertNotBelowOccupied` dùng T1 (đã cộng khoảng) |

## 6. Thông báo và cảnh báo

| Trường hợp | Kênh |
| --- | --- |
| `LINE_NOT_CHOSEN` | Màn hình cảnh báo: `seatState`; danh sách workspace thêm giá trị `EMERGENCY_LINE_NOT_CHOSEN` vào mảng cờ hiện có (cùng mảng với `ADMINS_BELOW_MINIMUM`) |
| Hệ thống kết thúc khoảng (H4, H6) | **Một** thông báo loại mới `WORKSPACE_EMERGENCY_SEAT_ENDED` cho IT Admin phụ trách workspace, **mỗi khoảng** kết thúc: tên ứng dụng, gói, ngày kết thúc, lý do. Chữ dùng "seat", không "chỗ" / "ghế". Gọi `NotificationsApi` trong giao dịch như `seat-purchase.service.ts` |
| Người giữ tài khoản khẩn cấp rời (H9) | `WorkspaceDuty.role` (`catalog/public/catalog.types.ts`) thêm `'EMERGENCY_HOLDER'`: người giữ hiện trong cảnh báo vai trò nghỉ việc / mất vai (`role-duties.listener.ts`) như admin. Đổi hợp đồng API (giá trị enum mới, thêm vào) — ghi vào mô tả OpenAPI |

## 7. Tiền kho (H10)

- `HeldSeatInterval` (`shared-pool-line.policy.ts`) thêm `emergencySeat?: true`. `PoolPeriodMonthCost` thêm `emergencySeatSeatDays` (bigint) và `emergencySeatMinor` (bigint, VND đồng):
  - `emergencySeatSeatDays` = seat-ngày của các khoảng trong tháng, cắt theo kỳ (như `roleRightSeatDays`);
  - `emergencySeatMinor = roundHalfAway(emergencySeatSeatDays × giá tháng của dòng, số ngày của tháng)`; giá tháng = `monthlyUnitPriceMinor` của dòng (cùng nguồn `roleRight`);
  - cờ `NO_PRICE` / `NO_QUANTITY` ⟹ `emergencySeatMinor = null` (tổng coi `null` là 0, như `roleRightMinor`).
- Khoảng nằm trong `held` ⟹ không thành seat _Trống_: `idleSeatDays` giảm đúng bằng seat-ngày khoảng. `unallocatedMinorOf` cộng `emergencySeatMinor`. Tổng tiền kho của tháng **không đổi** so với khi chưa có khoảng (chuyển từ `idle` sang `emergencySeat`), sai lệch làm tròn ≤ 1 đồng.
- `endedSeats` của `vacancyOf` **không** liệt kê khoảng. `collectCandidateIds` thêm thuê bao chỉ có khoảng.
- Nguồn khoảng: `EmergencySeatApi.intervalsOfSubscriptions` trong `reviewLinesOfMonth` (không qua `getSeatsOfMonth`), gắn vào `seats` của đúng dòng.
- DTO: `sharedPoolLinesSummarySchema` thêm `emergencySeat` (cùng kiểu với `roleRight`, bắt buộc, giá trị `0` khi không có). `budget.dto.ts` 501 dòng ⟹ tách schema dòng kho sang `budget-shared-pool.dto.ts` cùng thư mục. Thêm trường ⟹ báo FE trong mô tả PR.

## 8. Migration dữ liệu, recovery, gate, seed

- Dữ liệu cũ: không chèn khoảng (H7).
- Recovery: thêm dạng dữ liệu `WORKSPACE_EMERGENCY_SEAT` (probe: bảng có hàng; DB cũ chưa có bảng ⟹ dùng mẫu `hasColumn` / kiểm bảng của `migration-preflight.repo.ts`) vào `recovery-target.policy.ts` `DATA_REPRESENTATIONS` và label `data-reads` của `Dockerfile` (spec `recovery-target.policy.spec.ts` kiểm hai danh sách bằng nhau).
- Gate: đăng ký model `WorkspaceEmergencySeat` cho `catalog` (`test/gates/architecture-boundaries.gate-spec.ts` `PRISMA_MODEL_OWNER`); ≤ 25 tệp mỗi thư mục (`catalog/workspace` 23 ⟹ thư mục con `emergency-seat/`); `max-lines` 500, hàm ≤ 60 dòng.
- Seed `shared-demo-v5` (bước mới **sau** khi có kỳ / dòng; bước `catalog.workspace-profiles` chạy trước dòng):
  - workspace `gws`: `PATCH` chọn dòng gói Team của kỳ hiện tại (mua 10, giữ 5 ⟹ seat _Trống_ 5 → 4); tiền kho tháng có `emergencySeat` > 0;
  - workspace `m365`: khai chiếm seat qua `PUT` không dòng ⟹ `LINE_NOT_CHOSEN`;
  - **dời từ seat admin** (`seat-admin-2026-12-21/SPEC.md` 1.3 §4.3, `D21-11`): trưởng phòng phòng IT (vai `MANAGER`, không phải IT Admin); chuyển ca không-trưởng-phòng R07–R09/R53 sang một phòng không có trưởng phòng khác; 2 Request admin đã cấp (IT Admin gửi Request cá nhân seat `K2` của workspace mình quản trị, tiền vào Cost Center phòng IT); xử lý gate tổ chức, seed ngân sách BM-10, snapshot năm sau, R53 theo `seat-admin-2026-12-21/egm/05`;
  - cập nhật `DEMO-DATA-MAP.md`, `shared-demo-v5-catalog.spec.ts`, `shared-demo-v5-seats.spec.ts` (`gws` Team _Trống_ 4), `shared-demo-v5-organization.spec.ts`; `seed:reset` chạy lại được.

## 9. Ví dụ nghiệp vụ (`VD-n`) — mỗi VD ≥ 1 test, tên test bắt đầu bằng mã VD, coder không đổi kỳ vọng

**Fixture chung** (năm `Y` cố định trong test, đồng hồ đặt bằng helper ngày nghiệp vụ hiện có của test integration): workspace `W` (IT Admin phụ trách `A`; người giữ tài khoản khẩn cấp `H`, IT Admin), thuê bao `S` kỳ `ACTIVE` `TERM` 01/01/Y–31/12/Y; dòng `L1` gói `P1` (`K2`) mua **3** seat, giá tháng **310.000** VND; dòng `L2` gói `P2` (`K2`) mua 2; `L1` có 2 quyền `[01/01/Y, NULL)` của nhân viên `E1`, `E2`. Hôm nay **10/01/Y** (tháng 31 ngày) trừ khi VD ghi khác. Mức: U unit, I integration Postgres 17, H http.

| VD | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- |
| VD-1 | fixture | `A` PATCH `occupiesSeat = true`, `subscriptionLineId = L1` | 200; khoảng `[10/01, NULL)` trên `L1`; `seatState = OCCUPYING`; (a) `/seat-usage` `L1`: mua 3, dùng 3, trống 0; (b) `freeSeatsOfPlans([P1]) = 0`; (c) `occupiedBySubscription(S) = 3`; (d) mọi bên đọc T4 tính seat _Trống_ ra 0 cho `L1` | I + H |
| VD-1b | `occupiesSeat = true`, `LINE_NOT_CHOSEN` (khai qua PUT) | PATCH `subscriptionLineId = L1` | như VD-1 | H |
| VD-2 | sau VD-1 | mở tác vụ cấp quyền `P1` thứ ba | DB từ chối `license_assignments_seat_capacity`; luồng cấp trả lỗi hết seat hiện có của luồng cấp | I |
| VD-3 | `L1` có 3 quyền | (a) PATCH chọn `L1`; (b) `INSERT` thẳng khoảng `[10/01, NULL)` trên `L1` bằng SQL | (a) 409 `EMERGENCY_LINE_FULL`, không khoảng; (b) `23514` `workspace_emergency_seats_capacity` | I + H |
| VD-3b | `L1` có 2 quyền (còn 1 seat) | `INSERT` thẳng một khoảng trên `L1` | chèn được (so `>` chứ không `>=`) | I |
| VD-4 | (a) dòng của thuê bao thuộc workspace `W2`; (b) `L1` đóng `closed_on = 09/01`; (c) dòng của một kỳ `DRAFT` của `W`; (d) dòng gói `K4` của `W` (lô); (e) uuid không tồn tại; (f) `occupiesSeat = false` + `L1` | PATCH từng ca | (a)(b)(c)(d) 422 `EMERGENCY_LINE_NOT_SERVING`; (e) 404 `EMERGENCY_LINE_NOT_FOUND`; (f) 422 `EMERGENCY_LINE_WITHOUT_SEAT`; không khoảng nào | H |
| VD-4b | dòng gói `K4` | `INSERT` thẳng khoảng | `23514` `workspace_emergency_seats_k2_only` | I |
| VD-5 | sau VD-1 | PATCH `subscriptionLineId = L2` cùng ngày 10/01 | khoảng `L1` `valid_until = 10/01` (rỗng, `LINE_CHANGED`); khoảng `L2` `[10/01, NULL)`; `/seat-usage` `L1` trống 1 | I |
| VD-6 | sau VD-1, hôm nay **20/01/Y** | (a) PATCH `occupiesSeat = false`; (b) `emergencyAccount = null`; (c) `occupiesSeat = true`, `subscriptionLineId = null` — mỗi ca từ cùng trạng thái đầu | khoảng `[10/01, 20/01)`, lý do (a) `TURNED_OFF`, (b) `ACCOUNT_REMOVED`, (c) `TURNED_OFF` và `seatState = LINE_NOT_CHOSEN`; không tác vụ thu hồi nào | I |
| VD-7 | sau VD-1 | PATCH đổi `identity`, `holderEmployeeId`, dòng vắng | cùng khoảng (cùng `id`), `valid_until NULL` | I |
| VD-8 | (a) `NOT_OCCUPYING`; (b) `OCCUPYING` `L1` | `PUT /plans/{id}/workspace-profile` `occupiesSeat = true` | (a) `LINE_NOT_CHOSEN`, không khoảng; (b) khoảng `L1` giữ nguyên | H |
| VD-9 | sau VD-1 | `UPDATE workspaces SET emergency_occupies_seat = false` bằng SQL (không qua writer) | `23514` `workspace_emergency_seat_flag` | I |
| VD-10 | sau VD-1; tháng 01/Y; không quyền nào đổi trong tháng | đọc tiền kho tháng 01/Y | (a) `emergencySeatSeatDays = 22`, `emergencySeatMinor = 220.000`; (b) `idleSeatDays` = 0 (3 seat × 31 ngày − 2 quyền × 31 − 22 − 9 ngày 01–09/01 trống ⟹ idle = 9 seat-ngày, giảm đúng 22 so với khi chưa có khoảng); (c) tổng `unallocated` lệch ≤ 1 đồng so với khi chưa có khoảng; (d) seat-tháng mọi phòng không đổi | U + I |
| VD-11 | khoảng `[10/01, 20/01)` (VD-6a) | đọc tiền kho tháng 01/Y | `emergencySeatSeatDays = 10`, `emergencySeatMinor = 100.000` | U |
| VD-12 | bật rồi tắt cùng 10/01 | đọc tiền kho, `/seat-usage` | khoảng rỗng; `emergencySeatMinor = 0`; `L1` trống 1 | I |
| VD-13 | sau VD-1; hôm nay **05/12/Y**; kỳ kế `S'` 01/01/Y+1 có dòng `L1'` gói `P1` mua 3 | ghi kết quả gia hạn (`recordNext`) | khoảng `L1` `valid_until = 01/01/Y+1` (`MOVED_TO_NEXT_PERIOD`); khoảng `L1'` `[01/01/Y+1, NULL)`; 2 quyền carry sang `L1'`; đọc workspace hôm nay vẫn trả `L1` | I |
| VD-14 | như VD-13 nhưng `L1'` mua **2** | ghi kết quả | `EXCESS_NOT_REVOKED`, `seatsInUse = 3`, `quantity = 2`, `details.emergencySeats = 1`; không kỳ kế, khoảng không đổi (rollback); (b) đối chứng `L1'` mua 3 ⟹ ghi được và mục tiêu dòng kỳ sau (`seatsNeeded` `L1`) = 3, `L1` không nhãn `REDUCIBLE` | I |
| VD-15 | như VD-13 nhưng kỳ kế chỉ có dòng `P2`; (b) kỳ kế ghi ở trạng thái `DRAFT` | ghi kết quả | khoảng `L1` kết thúc `01/01/Y+1` (`NO_NEXT_LINE`); một thông báo `WORKSPACE_EMERGENCY_SEAT_ENDED` cho `A`; đồng hồ đặt 02/01/Y+1 ⟹ `seatState = LINE_NOT_CHOSEN` | I |
| VD-16 | sau VD-1; hôm nay **20/12/Y**; mọi quyền đã thu hồi | ghi hủy thuê bao (`CANCEL`, `AS_DECIDED`), `closed_on = 31/12/Y`; (b) kỳ hết hạn không gia hạn qua job tự động | ghi thành công (khoảng không chặn `assertAllTakenBack`); khoảng `valid_until = 01/01/Y+1` (`LINE_CLOSED`); thông báo cho `A` | I |
| VD-17 | sau VD-1 | `changeIn` chuyển `S` sang `W2`; (b) đối chứng: giảm `purchased_quantity` của kỳ không dòng dưới (quyền + khoảng) | (a) khoảng kết thúc hôm nay (`WORKSPACE_CHANGED`), `W` về `LINE_NOT_CHOSEN`, thông báo; (b) lỗi `assertNotBelowOccupied` hiện có | I |
| VD-18 | sau VD-1 | (a) chèn `seat_changes` giảm `L1` về 2 từ 15/01; (b) đối chứng: `L1` mua 4 (thêm 1 seat), rồi giảm về 3 từ 15/01 | (a) `23514` `seat_changes_below_occupancy`; (b) chèn được | I |
| VD-19 | sau VD-1 | `occupiedBySubscriptionPlans([S])` | `S/P1 = 3` | I |
| VD-20 | sau VD-1; `H` không có quyền `P1` | (a) `H` gửi Request cấp `P1` cho mình; (b) đọc My Software của `H`; (c) ghi nghỉ việc `H` rồi đọc danh sách thu hồi của `H`; (d) quét ghost seat của `P1` | (a) GH-1 cho phép (không lỗi `ALREADY_HELD` hiện có); (b) không có mục `P1`; (c) không có mục nào của khoảng; (d) không khuyến nghị nào cho khoảng | I |
| VD-21 | sau VD-1; ghi nghỉ việc `H` | sinh cảnh báo vai trò | cảnh báo có `role = EMERGENCY_HOLDER` cho `W`; khoảng giữ nguyên | I |
| VD-22 | DB cũ: `emergency_occupies_seat = true`, không khoảng | `migrate deploy` rồi đọc workspace và danh sách | `seatState = LINE_NOT_CHOSEN`; cờ `EMERGENCY_LINE_NOT_CHOSEN`; seat _Trống_ không đổi so với trước migration | I |
| VD-23 | `L1` có 2 quyền (còn 1 seat) | hai giao dịch song song: PATCH chọn `L1` và cấp quyền `P1` | đúng một thành công; bên kia nhận lỗi của chính luồng đó (PATCH: 409 `EMERGENCY_LINE_FULL`; cấp: lỗi hết seat hiện có) — test chấp nhận một trong hai thứ tự; DB tổng = 3 | I |
| VD-24 | khoảng `K1 = [10/01, NULL)` và khoảng đã kết thúc `K2 = [01/01, 05/01)` của workspace khác | (a) `UPDATE` `valid_from` của `K1`; (b) `UPDATE` `K2.valid_until` = 08/01; (c) `DELETE` `K1` | DB từ chối cả ba (guard bất biến, tên lỗi trong migration ghi ở PROGRESS) | I |
| VD-25 | nhập baseline seat có hàng chiếm `L1` sau khi đã có khoảng (2 quyền + 1 khoảng) | nhập 1 hàng thêm vào `L1` | hàng bị báo vượt sức chứa bằng lỗi baseline hiện có (không lỗi DB chưa ánh xạ) | I |
| VD-26 | seed `shared-demo-v5` DB sạch, rồi `--continue` | `seed:reset` rồi `--continue` | `gws` Team: seat _Trống_ 4, `seatState = OCCUPYING`; `m365`: `LINE_NOT_CHOSEN`; trưởng phòng IT có vai `MANAGER`; 2 Request admin `GRANTED`; lần `--continue` không thêm bản ghi | I |

## 10. Đột biến bắt buộc (`MUT-n`)

| MUT | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-1 | S1 bỏ `emergency_seats_on` | VD-2 |
| MUT-2 | S2 bỏ `emergency_seats_on` | VD-18(a) |
| MUT-3a | Không tạo trigger S3 | VD-3(b) |
| MUT-3b | S3 so `>=` thay `>` | VD-3b |
| MUT-4 | T2 không cộng khoảng | VD-1(b) |
| MUT-5 | T3 không cộng khoảng | VD-1(a) |
| MUT-6 | T1 không cộng khoảng | VD-19 |
| MUT-7 | T7: không cộng khoảng khi kiểm carry | VD-14 |
| MUT-8 | T6: không cộng khoảng vào `seatsNeeded` | VD-14(b) |
| MUT-9 | T9 / `vacancyOf`: khoảng không vào `held` | VD-10(b) |
| MUT-10 | `emergencySeatMinor` tính trên tổng seat-ngày thay seat-ngày khoảng | VD-10(a), VD-11 |
| MUT-11 | Kết thúc đặt `valid_until = hôm nay + 1` | VD-6, VD-12 |
| MUT-12 | `recordNext` không chuyển khoảng | VD-13 |
| MUT-13 | `assertAllTakenBack` đếm khoảng | VD-16 |
| MUT-14 | Đổi `identity` kết thúc khoảng | VD-7 |
| MUT-15 | Khoảng đi qua `getSeatsOfMonth` (seat-tháng phòng) | VD-10(d) |
| MUT-16 | Bỏ kiểm `workspace_id` khi chọn dòng | VD-4(a) |
| MUT-17 | Bỏ kiểm gói `K2` ở writer | VD-4(d) |
| MUT-18 | `closeExpiredLines` không kết thúc khoảng | VD-16(b) |
| MUT-19 | Bỏ ràng buộc cờ trên `workspaces` | VD-9 |
| MUT-20 | T11 không cộng khoảng | VD-25 |

## 11. Task và thứ tự

Một nhánh `feat/emergency-seat`, **một PR**, commit theo task. Thứ tự: E1 → E2 → E3 → E4 → E5 → E6 → E7 (ghi khoảng E3 chỉ sau khi nhóm A đọc khoảng E2). Mỗi task chạy unit + integration liên quan trước khi sang task sau.

| Task | Nội dung | VD |
| --- | --- | --- |
| E1 | Migration §2 (2 tệp) + model + gate owner + recovery / Dockerfile | VD-3(b), VD-3b, VD-4b, VD-9, VD-18, VD-22, VD-24 |
| E2 | `EmergencySeatApi` + nhóm A T1, T2, T3, T4, T11 | VD-1(a)–(d) (khoảng chèn bằng SQL), VD-19, VD-25 |
| E3 | Writer §3.3 + DTO + lỗi + tầng 6e + audit + mapper `seatState` | VD-1, VD-1b, VD-3(a), VD-4, VD-5…VD-8, VD-23 |
| E4 | `recordNext` §5.1 (T6, T7) + thông báo | VD-13, VD-14, VD-15 |
| E5 | Đóng dòng, đổi workspace §5.2 + `EMERGENCY_HOLDER` §6 | VD-16, VD-17, VD-21 |
| E6 | Tiền kho §7 + DTO + OpenAPI | VD-10, VD-11, VD-12 |
| E7 | Seed §8 + hồi quy nhóm B | VD-20, VD-26 |

Chạy MUT-1…20 (unit trên máy; ca chỉ có integration chạy trên Postgres 17 cục bộ) trước khi báo xong; ghi `docs/reviews/packages/emergency-seat-2026-12-21/PROGRESS-EMERGENCY-SEAT.md` trên nhánh: SHA cuối, CI, nightly, bảng MUT, bảng GAP.

## 12. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | `DESIGN-0.1.md`: ghi seat khẩn cấp thành một `license_assignments` |
| 0.2 | 22/12 | Theo `egm/01` + `D21-13`…`D21-15`, `D22-5`…`D22-8`: bảng khoảng chiếm seat, 3 trigger, nhóm đọc A/B/C, chuyển kỳ, dòng con `emergencySeat`, VD-1…24, MUT-1…12 |
| 0.3 | 22/12 | Theo `egm/02`…`egm/05` + `D22-9`: S3 chỉ AFTER INSERT; hàm `emergency_seats_on` dùng chung; ràng buộc cờ ↔ khoảng; khoảng còn hiệu lực loại khoảng rỗng; kết thúc = `max(valid_from, mốc)`; bảng chuyển trạng thái đủ (từ `LINE_NOT_CHOSEN`); thứ tự lỗi API; bảng tầng khóa theo luồng; `recordNext` 5 bước, kỳ kế thiếu seat ⟹ chặn (`D22-9`); bỏ ca "kỳ kế khác workspace" (kỳ kế luôn cùng workspace); nhóm A từng nơi một VD; thuật ngữ §0; seed dời từ seat admin; VD-1b, 3b, 4b, 9, 25, 26; MUT-1…20; task E1…E7 có thứ tự |
