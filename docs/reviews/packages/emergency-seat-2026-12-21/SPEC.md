# SPEC — Tài khoản quản trị khẩn cấp chiếm seat: trừ sức chứa — bản 0.5 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.5 — CHƯA SẴN SÀNG (`egm/08`, readiness lượt 3), không giao coder.** Bản 0.6 viết theo `research/DESIGN-0.6-2026-12-22.md` (`D22-13`, `D22-17` → `D22-20`), rồi readiness lượt 4 (`D22-14`). 0.4 qua `egm/07` (CHƯA SẴN SÀNG — 7 Critical, 3 Required, xử lý ở bản này). Lịch sử EGM: 0.2 qua 4 vòng Sonnet (`egm/02`…`05`); 0.3 qua Codex 3 vai (`egm/06`, CHƯA SẴN SÀNG — 6 Critical, 13 Required, xử lý ở bản này). Thay `DESIGN-0.1.md`. |
| Căn cứ | `QĐ-77d`; Owner `D21-10`, `D21-13`, `D21-14`, `D21-15`, `D22-5`, `D22-6`, `D22-7`, `D22-8`, `D22-9` (BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md`); backlog 131 |
| Bản đồ code | `research/CODE-MAP-OCCUPANCY-opus-2026-12-22.md` (mã `T1`…`T11`) |
| Mã đối chiếu | BE `origin/dev` `ba9b0165d` (mã giống `39410673f`). Coder rebase lên `dev` sau khi làn S Đợt 4 merge; kiểm lại mọi trigger / hàm được nêu trên `dev` lúc đó — lệch ⟹ GAP (d) |
| Coder | Bảo, nhánh `feat/emergency-seat`, chỉ bắt đầu sau khi `feat/d4-doi-goi` merge `dev` (`D22-8`) |
| Vùng nhạy cảm | Sức chứa (trigger DB), tiền kho, khóa, migration, hợp đồng API. SPEC hiểu được hai cách ở các vùng này ⟹ GAP, **dừng task đó** |

## 0. Thuật ngữ

| Tên | Nghĩa (bảng / cột) |
| --- | --- |
| Hôm nay | `organizationReads.businessToday(now, tx)` |
| Kỳ | Một hàng `subscriptions`. Ghi kỳ kế = tạo hàng `subscriptions` mới cùng `workspace_id` với kỳ trước (`buildNextState`, `createRenewedLines`) |
| Dòng | Một hàng `subscription_lines` của một kỳ: một gói, số seat mua; một kỳ có tối đa một dòng mỗi gói (unique index) |
| Sổ số seat | `seat_changes` của dòng (tổng `delta` tới ngày `d`) từ `ledger_opened_on`; trước đó (hoặc `ledger_opened_on IS NULL`) dùng `subscriptions.purchased_quantity` |
| `K2` | `plans.provisioning_type = 'K2'`. `K4` ngoài phạm vi |
| Quyền | Một hàng `license_assignments` |
| Seat _Trống_ | Seat mua trừ quyền và khoảng chiếm seat |
| Tài khoản khẩn cấp | `emergencyAccount` của workspace (`workspaces.emergency_identity`, `emergency_occupies_seat`, `emergency_holder_employee_id`, `emergency_last_reviewed_on`) |
| IT Admin phụ trách workspace | `workspaces.responsible_it_admin_employee_id` (có thể `NULL`) |
| Người giữ tài khoản khẩn cấp | `emergency_holder_employee_id` |
| Khoảng chiếm seat | Một hàng `workspace_emergency_seats` (§2.1): giữ **1 seat** của dòng `L` trong `[valid_from, valid_until)` |
| Khoảng rỗng | `valid_until = valid_from` |
| Khoảng mở | `valid_until IS NULL` |
| Khoảng còn hiệu lực | Không rỗng và (`valid_until IS NULL` hoặc `valid_until > hôm nay`) |
| `seatState` | Suy ra: `NOT_OCCUPYING` (không tài khoản hoặc `occupiesSeat = false`); `OCCUPYING` (`occupiesSeat = true` và có khoảng còn hiệu lực); `LINE_NOT_CHOSEN` (`occupiesSeat = true`, không khoảng còn hiệu lực) |
| Dòng phục vụ | Dòng chưa đóng (`closed_on IS NULL` hoặc `closed_on ≥ hôm nay`) của kỳ `ACTIVE`, `kind = TERM`, gói `K2`, cùng workspace `W`, `isLineServingOn(hôm nay)` (`seat-target.service.ts`) |
| Thông báo | Bản ghi thông báo trong app (`NotificationsApi`) |
| Tiền kho | Dòng _Chưa phân bổ — kho_ (`budgets/shared-pool-line`); dòng con mới `emergencySeat` cạnh `roleRight` |
| GH-1 / GH-4 | Giới hạn gửi Request theo người thụ hưởng (`QĐ-140b`, `QĐ-127a`): GH-1 chặn trùng gói đang giữ / đang xin; GH-4 giới hạn một gói trả phí mỗi ứng dụng |

## 1. Hành vi đã chốt

| # | Hành vi | Nguồn |
| --- | --- | --- |
| H1 | IT Admin phụ trách workspace chọn một dòng phục vụ của workspace; khoảng mở từ hôm nay; seat _Trống_ của dòng giảm 1 | `D21-10` |
| H2 | Dòng hết seat _Trống_ (mọi ngày từ hôm nay) ⟹ 409 `WORKSPACE.EMERGENCY_LINE_FULL`, không ghi gì | `D22-5` |
| H3 | Tắt chiếm seat, đổi dòng, bỏ chọn dòng, xóa tài khoản ⟹ khoảng kết thúc khi ghi (§3.3); không tác vụ thu hồi | `D21-13` |
| H4 | Ghi kỳ kế ⟹ phần khoảng từ ngày bắt đầu kỳ kế chuyển sang dòng cùng gói của kỳ kế; kỳ kế không có dòng cùng gói hoặc là `DRAFT` ⟹ khoảng kết thúc, `LINE_NOT_CHOSEN`, thông báo | `D21-14` |
| H5 | Kỳ kế có dòng cùng gói nhưng thiếu seat cho (quyền mang sang + khoảng) ⟹ chặn ghi kỳ kế `EXCESS_NOT_REVOKED`, `details.emergencySeats` | `D22-9` |
| H6 | Dòng đóng (hủy, hết hạn không gia hạn, gỡ dòng), thuê bao đổi workspace ⟹ khoảng kết thúc, `LINE_NOT_CHOSEN`, thông báo | `D21-14` |
| H7 | Dữ liệu cũ `emergency_occupies_seat = true` chưa có khoảng ⟹ `LINE_NOT_CHOSEN`, chưa trừ | `D21-15` |
| H8 | `PUT /plans/{id}/workspace-profile` không nhận dòng; khai chiếm seat qua route này ⟹ `LINE_NOT_CHOSEN`; đã có khoảng ⟹ giữ | `D22-7` |
| H9 | Người giữ tài khoản khẩn cấp nghỉ việc / bị chặn / mất vai IT Admin ⟹ giữ khoảng, người đó hiện trong cảnh báo vai trò; không chặn đóng hồ sơ nghỉ việc | `D22-6`, `QĐ-110j` |
| H10 | Tiền: seat-ngày khoảng × giá tháng của dòng / số ngày tháng, vào tiền kho dòng con `emergencySeat`; không tính cho phòng, không cam kết, không Request | `D21-10` |
| H11 | Chỉ `K2`; kỳ không có dòng không chọn được | `QĐ-77d`, `D21-10` |

## 2. Dữ liệu (model `WorkspaceEmergencySeat`, owner `catalog`)

### 2.1. Bảng `workspace_emergency_seats`

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | `uuid` | PK `DEFAULT gen_random_uuid()` |
| `organization_id` | `uuid` | NOT NULL, FK `organizations` |
| `workspace_id` | `uuid` | NOT NULL, FK `workspaces` `RESTRICT` |
| `subscription_line_id` | `uuid` | NOT NULL, FK `subscription_lines` `RESTRICT` |
| `subscription_id`, `plan_id` | `uuid` | NOT NULL; chép từ dòng để trigger lọc theo `(subscription_id, plan_id)` như quyền |
| `valid_from` | `date` | NOT NULL |
| `valid_until` | `date` | NULL; `CHECK (valid_until IS NULL OR valid_until >= valid_from)` |
| `end_reason` | enum `EmergencySeatEndReason` | NULL; `CHECK ((valid_until IS NULL) = (end_reason IS NULL))` |
| `created_by_employee_id` | `uuid` | NULL (hệ thống ⟹ `NULL`) |
| `created_at` | `timestamptz` | NOT NULL `DEFAULT now()` |
| `ended_at` | `timestamptz` | NULL; `CHECK ((ended_at IS NULL) = (valid_until IS NULL))` |

- `EmergencySeatEndReason`: `TURNED_OFF`, `ACCOUNT_REMOVED`, `LINE_CHANGED`, `MOVED_TO_NEXT_PERIOD`, `NO_NEXT_LINE`, `LINE_CLOSED`, `WORKSPACE_CHANGED`.
- **EXCLUDE** `workspace_emergency_seats_no_overlap` `USING gist (workspace_id WITH =, daterange(valid_from, valid_until, '[)') WITH &&)` (`btree_gist` đã có — `20261012092159_organization_foundation/migration.sql:177`). Chỉ lỗi `23P01` của **đúng constraint này** ánh xạ 409 `EMERGENCY_LINE_FULL`.
- **Guard BEFORE INSERT** `workspace_emergency_seats_before_insert` (khóa trước FK để tránh nâng khóa — `egm/06` §2):
  1. isolation khác `READ COMMITTED` ⟹ `55000` `workspace_emergency_seats_capacity_isolation`;
  2. `SELECT … FROM subscription_lines WHERE id = NEW.subscription_line_id FOR UPDATE`; không có ⟹ để FK báo;
  3. bắt khớp với dòng vừa khóa: `subscription_id`, `plan_id`, `organization_id`, và `workspace_id` = workspace của dòng; lệch ⟹ `23514` `workspace_emergency_seats_line_mismatch`;
  4. gói không `K2` ⟹ `23514` `workspace_emergency_seats_k2_only`.
- **Guard BEFORE UPDATE / DELETE** `workspace_emergency_seats_immutable` (lỗi `23514` `workspace_emergency_seats_immutable`): cấm DELETE; mọi cột khác `valid_until`, `end_reason`, `ended_at` không đổi; `valid_until`: `NULL` → ngày (khi đó `end_reason`, `ended_at` đặt cùng lúc), hoặc **giảm** một ngày đã có (không nhỏ hơn `valid_from`, `end_reason` và `ended_at` **giữ nguyên**); UPDATE không đổi giá trị nào ⟹ cho qua.
- **Ràng buộc cờ ↔ khoảng — lưới an toàn, kiểm trạng thái cuối giao dịch:** hai `CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED` (AFTER UPDATE trên `workspaces`; AFTER INSERT trên `workspace_emergency_seats`) gọi cùng một hàm, **không khóa**: workspace có **khoảng mở** (`valid_until IS NULL`) thì phải `emergency_occupies_seat IS TRUE` và `emergency_identity IS NOT NULL`; sai ⟹ `23514` `workspace_emergency_seat_flag`. Hàm bắt lỗi trong **một** giao dịch (SQL tay, đường ghi quên writer). Hai giao dịch SQL tay chạy song song (một tắt cờ, một chèn khoảng mở) **không** được bảo đảm — ngoài phạm vi. Các đường ghi của ứng dụng được tuần tự hóa bằng khóa §3.2: writer giữ workspace (5b) và đọc khoảng **dưới khóa 7a sau khi đã giữ kỳ (6)**, nên luôn thấy khoảng mà giao dịch ghi kỳ kế vừa commit (lịch chạy ở VD-27).
- Quyền runtime DML mặc định. Không thêm cột vào `workspaces`.

### 2.2. Đếm sức chứa trong DB

Hai hàm `STABLE` do migration catalog tạo, là hợp đồng DB công khai cho licensing (gate raw SQL chỉ quét tên bảng; ghi hai hàm vào README module `catalog`):

- `emergency_seats_on(p_subscription_id uuid, p_plan_id uuid, p_day date) RETURNS bigint` — số khoảng không rỗng của cặp, `valid_from <= p_day AND (valid_until IS NULL OR p_day < valid_until)`.
- `emergency_seat_start_days(p_subscription_ids uuid[], p_from date) RETURNS TABLE(subscription_id uuid, plan_id uuid, day date)` — `GREATEST(valid_from, p_from)` của các khoảng không rỗng chưa kết thúc trước `p_from`.

| # | Trigger | Đổi (chép nguyên văn bản mới nhất, chỉ thêm phần ghi) |
| --- | --- | --- |
| S1 | `license_assignment_check_capacity()` (tại mốc: `20261203000200_w3_license_lots/migration.sql:321`) | Giữ nhánh bỏ qua `K4`, nhánh không dòng, nhánh `unknown`. **Nhánh có dòng:** (1) `occupied(d)` cộng `emergency_seats_on(NEW.subscription_id, NEW.plan_id, d)`; (2) tập ngày thêm `valid_from` các khoảng cùng cặp với `valid_from > NEW.valid_from` và (`NEW.valid_until IS NULL` hoặc `< NEW.valid_until`); (3) `seats(d)` giữ nguyên CASE sổ / `period_seats` |
| S2 | `seat_changes_check_capacity()` (`20261203000100_w3_subscription_lines_seat_ledger/migration.sql:371`) | (1) `taken(d)` cộng `emergency_seats_on(line.subscription_id, line.plan_id, d)`; (2) tập ngày thêm `valid_from` các khoảng của dòng với `valid_from > NEW.effective_on` và (`line.closed_on IS NULL` hoặc `valid_from <= line.closed_on`) |
| S3 | **Mới** `workspace_emergency_seat_check_capacity()` **AFTER INSERT**, bỏ qua khoảng rỗng (dòng đã khóa ở guard BEFORE INSERT) | Tập ngày = `NEW.valid_from` ∪ `valid_from` của quyền, khoảng và `effective_on` của `seat_changes` cùng dòng nằm trong `(NEW.valid_from, NEW.valid_until)` (`NULL` ⟹ không giới hạn). Mỗi ngày `d`: `quyền(d) + emergency_seats_on(d)` (đã gồm `NEW`) **`>`** `seats(d)` ⟹ `23514` `workspace_emergency_seats_capacity`; `seats(d)` không biết ⟹ cùng mã. `seats(d)` cùng CASE với S1 |

**Migration** (skill `create-migration` của repo, `.claude/skills/create-migration/SKILL.md`):

1. `<ts>_catalog_workspace_emergency_seats_enum` — chỉ `CREATE TYPE`.
2. `<ts>_catalog_workspace_emergency_seats` — bảng, CHECK, EXCLUDE, ba guard, hai constraint trigger, hai hàm, S3, rồi `CREATE OR REPLACE` S1, S2.

Kiểm trên Postgres 17 cục bộ (`prisma migrate deploy` bản `dev` rồi áp hai migration mới): diff `pg_get_functiondef` S1, S2 chỉ khác phần §2.2; DB rỗng, DB cũ có `emergency_occupies_seat = true`; `prisma migrate diff` không drift (EXCLUDE, constraint trigger khai trong SQL như EXCLUDE hiện có).

## 3. Đường ghi

### 3.1. API

| Route | Đổi |
| --- | --- |
| `PATCH /workspaces/{id}` | `emergencyAccount` thay cả object như hiện nay (gồm `expectedUpdatedAt` ở body như hiện có). Thêm `subscriptionLineId` tùy chọn: **vắng** ⟹ giữ dòng; **`null`** ⟹ bỏ chọn; **uuid** ⟹ chọn / đổi |
| `PUT /plans/{id}/workspace-profile` | Không thêm trường; qua cùng writer, "dòng vắng". Ba ca: (a) khai `occupiesSeat = true` ⟹ như hàng "vắng" §3.3; (b) gửi lại hồ sơ giống hệt ⟹ nhánh trả sớm hiện có, không đụng khoảng; (c) thiếu `emergencyAccount` (hợp đồng replace ⟹ `null`) ⟹ như "xóa tài khoản" |
| Đọc workspace | `emergencyAccount` (khác `null`) thêm `seatState`, `subscriptionLine` = { `id`, `subscriptionId`, `planId`, `planName`, `occupiedFrom` } hoặc `null`; chọn khoảng: (1) phủ hôm nay; (2) còn hiệu lực bắt đầu sớm nhất sau hôm nay; (3) `null` |
| Danh sách workspace | Mảng cờ hiện có (cùng `ADMINS_BELOW_MINIMUM`, bộ lọc cờ và giới hạn mảng hiện có) thêm `EMERGENCY_LINE_NOT_CHOSEN` |

**Lỗi mới** (kiểm theo thứ tự, dừng ở lỗi đầu): (1) 422 `WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT` — `occupiesSeat = false` mà gửi uuid; (2) 404 `WORKSPACE.EMERGENCY_LINE_NOT_FOUND`; (3) 422 `WORKSPACE.EMERGENCY_LINE_NOT_SERVING` — không phải dòng phục vụ của workspace; (4) 409 `WORKSPACE.EMERGENCY_LINE_FULL` — H2, kiểm dưới khóa dòng bằng `CatalogApi.emergencySeatFitsFrom`(§4); `workspace_emergency_seats_capacity` hoặc `workspace_emergency_seats_no_overlap` từ DB ⟹ cùng mã. OpenAPI: ba `seatState`, ba cách gửi `subscriptionLineId`, bốn mã; `openapi.json` sinh lại.

### 3.2. Tầng khóa

Tầng mới **7a** = `workspace_emergency_seats` `FOR UPDATE` (theo `id` tăng): sau `7` (`plans`) và `6c`, trước `7b`/`8`. Ghi vào `docs/rules/database-business.md`.

**Tầng 5b dùng `FOR NO KEY UPDATE` ở mọi nơi khóa workspace:** `WorkspaceRepo.lock` và khóa N5 `resolveAndLock` (`workspace-for-subscription.service.ts`, dùng bởi `PUT /plans/{id}/workspace-profile`, đổi workspace, thêm dòng) đổi từ `FOR UPDATE` sang `FOR NO KEY UPDATE`. Lý do: giao dịch ghi kỳ kế giữ kỳ (6) rồi chèn kỳ / dòng / khoảng có FK tới `workspaces` (cần `KEY SHARE`); `FOR UPDATE` chặn `KEY SHARE` ⟹ vòng chờ (`egm/06`, `egm/07`). `FOR NO KEY UPDATE` vẫn loại trừ mọi bên khóa 5b khác. UPDATE đổi cột thuộc unique index (đổi tên ⟹ `normalized_name`) nâng khóa tại câu UPDATE: writer khoảng chạy **trước** `repo.update`, nên lúc nâng khóa giao dịch đã giữ kỳ (6) — giao dịch ghi kỳ kế khi đó chờ ở tầng 6, không tạo vòng.

| Luồng | Dãy khóa |
| --- | --- |
| PATCH / PUT (writer §3.3) | 1 (người giữ `FOR SHARE`) → 5b workspace `FOR NO KEY UPDATE` (PUT: tại `resolveAndLock`, điểm lấy đầu tiên) → 6 kỳ của dòng cũ, mới (theo id) → 6c dòng cũ, mới (một câu `ANY … ORDER BY id`) → 7a khoảng của workspace → INSERT (guard khóa lại dòng — đã giữ; FK workspace `KEY SHARE` tương thích 5b của chính nó) → `repo.update` |
| Ghi kỳ kế (`recordNext`) | 6 kỳ cũ (đã giữ) → 7 plans (đã có, bất thường 7 → 6c sẵn có của luồng, không đổi) → 6c `closeLines` (đã có) → 7a khoảng của các dòng cũ → UPDATE rút ngắn → INSERT khoảng mới (FK workspace `KEY SHARE` — tương thích `FOR NO KEY UPDATE` của PATCH / PUT / N5) |
| Đóng dòng (`closeLines` lý do `ENDED`, `REMOVED`) | 6c (đã có) → 7a |
| Đổi workspace (`changeIn`) | 5b cũ + mới `FOR NO KEY UPDATE` (N5) → 6 → 7 (`lockForChange`, đã có) → UPDATE kỳ (trigger đổi `workspace_id` dòng) → 7a khoảng của các dòng kỳ |
| INSERT khoảng bằng SQL tay | guard khóa dòng (6c) → FK workspace `KEY SHARE`. Không đảo với `changeIn` vì `changeIn` chỉ giữ `FOR NO KEY UPDATE` trên workspace |

VD-27 kiểm PATCH ↔ ghi kỳ kế, VD-27b PUT ↔ ghi kỳ kế, VD-27c `changeIn` ↔ INSERT khoảng SQL, VD-27d PATCH đổi tên + đổi dòng ↔ ghi kỳ kế — mỗi ca hai connection có barrier, không `40P01`.

### 3.3. Writer

Lớp `EmergencySeatWriter` (`catalog/workspace/emergency-seat/emergency-seat-writer.service.ts`), gọi trong `updateInTx` sau `assertWithinLimits`, trước `repo.update`.

**Kết thúc khoảng** (mọi nơi): với **mọi** khoảng còn hiệu lực của workspace (gồm đoạn kỳ cũ đã có ngày kết thúc tương lai sau chuyển kỳ và đoạn kỳ kế): khoảng **mở** ⟹ `valid_until = max(valid_from, mốc)`, `end_reason` mới, `ended_at = now()`; khoảng **đã có `valid_until`** lớn hơn mốc ⟹ chỉ rút ngắn `valid_until = max(valid_from, mốc)`, **giữ** `end_reason`, `ended_at` (guard). Mốc writer = hôm nay. Khoảng bắt đầu sau hôm nay ⟹ thành rỗng.

| Trước | Gửi | Việc |
| --- | --- | --- |
| `NOT_OCCUPYING` / `LINE_NOT_CHOSEN` | `occupiesSeat = true`, uuid | kiểm lỗi §3.1; mở `[hôm nay, NULL)` |
| `NOT_OCCUPYING` / `LINE_NOT_CHOSEN` | `occupiesSeat = true`, vắng / `null` | không ghi khoảng |
| `LINE_NOT_CHOSEN` | `occupiesSeat = false` / `emergencyAccount = null` | không ghi khoảng |
| `OCCUPYING` `L` | `occupiesSeat = true`, vắng / `L` | giữ (đổi `identity`, `holderEmployeeId`, `lastReviewedOn` không kết thúc) |
| `OCCUPYING` `L` | `occupiesSeat = true`, `L'` | kết thúc `LINE_CHANGED`, mở `L'` từ hôm nay |
| `OCCUPYING` | `occupiesSeat = true`, `null` | kết thúc `TURNED_OFF` |
| `OCCUPYING` | `occupiesSeat = false` | kết thúc `TURNED_OFF` |
| `OCCUPYING` | `emergencyAccount = null` | kết thúc `ACCOUNT_REMOVED` |

Audit: `WORKSPACE.UPDATED` thêm `emergencySeatLineId` vào `before`/`after`; hệ thống chuyển / kết thúc (§5) ghi `WORKSPACE.EMERGENCY_SEAT_CHANGED` `{ fromLineId, toLineId, endReason, onDate }` (danh mục hành động + chữ "Hệ thống chuyển / kết thúc seat của tài khoản quản trị khẩn cấp").

## 4. Nơi đọc sức chứa

Facade: thêm vào `CatalogApi` (`catalog/public/catalog.api.ts` — thư mục `public` đã đủ 25 tệp, không tạo tệp mới), ủy quyền cho service trong `catalog/workspace/emergency-seat/`:

- `emergencySeatsOn(pairs, day, tx?)` — số khoảng phủ ngày `day` mỗi cặp;
- `emergencySeatsNotEnded(pairs, day, tx?)` — số khoảng còn hiệu lực tại `day` (gồm khoảng bắt đầu sau `day`) mỗi cặp;
- `emergencySeatIntervals(subscriptionIds | 'ALL', from, untilExclusive, tx?)` — các khoảng không rỗng giao `[from, untilExclusive)`, kèm `subscriptionLineId`, `subscriptionId`, `planId`.
- `emergencySeatFitsFrom(subscriptionLineId, day, tx?)` — `true` khi **mọi mốc** từ `day` (ngày bắt đầu của quyền, khoảng, `effective_on` của `seat_changes` của dòng) thỏa `quyền(d) + khoảng(d) + 1 ≤ seats(d)` — cùng phép tính S3; dùng cho H2 dưới khóa dòng.

**Nhóm A — cộng khoảng, đúng ngữ nghĩa đếm của từng nơi:**

| Mã | Nơi | Ngữ nghĩa đếm hiện có ⟹ cộng | VD |
| --- | --- | --- | --- |
| T1 | `AssignmentSeatOccupancy.occupiedBySubscription` (`countHolding`), `occupiedBySubscriptionPlans` | chưa kết thúc ⟹ `emergencySeatsNotEnded` | VD-19 |
| T1 | `seatsOfSubscriptions`, `seatsAndPlansOfSubscriptions` (qua T2) | như T2 | VD-1(c) |
| T2 | `SharedPoolCapacityRepo` `occupancyOf*`, `occupancyWithPlansOfMany`, `occupancyOfPlan*` | **đỉnh từ hôm nay**: SQL thêm ngày từ `emergency_seat_start_days(...)` vào CTE `days` và cộng `emergency_seats_on(s, p, d)` vào đếm từng ngày — đỉnh tổng, không cộng hai đỉnh; phần "hôm nay theo cặp" cộng `emergency_seats_on(s, p, today)`; `in_revocation` không cộng | VD-1(b), VD-28 |
| T3 | `AssignmentRepo.countOccupying` ⟹ `/seat-usage` | như ngữ nghĩa hiện có của hàm (đọc ở PROGRESS) | VD-1(a) |
| T6 | `seatsNeededFacts(ByPlan)` | cộng số khoảng mở của dòng | VD-19b |
| T7 | `assertCarryCapacity`, `assertPerLineCarryCapacity` | §5.1 | VD-14 |
| T9 | `shared-pool-line.policy` `countHeldOnDay`, `trailingVacantDays`; `vacancyOf` | khoảng vào `held` (§7) | VD-10 |
| T11 | `seat-baseline-rows.policy.ts` `occupiedOn` | `emergencySeatsOn` | VD-25 |
| KPI-4 | `kpi-missed-adjustment.service.ts` (`idleToday = seatsToday − heldToday`) | ghép khoảng theo kỳ / gói vào `held` | VD-29 |

`T4` `countSeatsOfSubscriptions`: không có bên gọi tại mốc ⟹ không đổi; có bên gọi mới sau rebase ⟹ GAP.

**Nhóm B — không đổi** (khoảng không nằm trong `license_assignments`): `openHolderCount`, `openAssignmentsOfPlans`, `subscriptionsWithOpenSeats`, `countHoldingByHolder`, `getSeatsOfMonth` (T8, giữ cho quyền), seat-tháng phòng, `running-uncommitted`, GH-1, GH-4, My Software, Request tiếp tục / hoàn trả, thu hồi, ghost seat, `NO_ASSIGNMENT`. Hồi quy VD-20.

Nơi khác đếm seat _Trống_ `K2` theo `(subscription_id, plan_id)` không có trong bảng ⟹ GAP vùng nhạy cảm, dừng.

## 5. Ghi kỳ kế, đóng dòng, đổi workspace

### 5.1. Ghi kỳ kế — kể cả gia hạn tự động và ghi hồi tố

**Kiểm sức chứa (trong catalog, sau khi biết dòng đích thật):** licensing truyền vào `recordNextPeriod` thêm `carrySeatsByPlan` (số quyền sẽ carry của từng gói — đỉnh theo ngày từ `startDate`, cùng cách đếm `assertCarryCapacity` hiện có). Trong `recordNext`, sau `createRenewedLines` (biết trạng thái kỳ kế, dòng đích thật, số lượng thật, dòng `quantity = 0` không tạo), service chuyển khoảng tính với mỗi dòng đích: `emergency = 1` nếu có khoảng sẽ chuyển sang dòng đó (EXCLUDE bảo đảm tối đa 1 khoảng mỗi ngày mỗi workspace), `need = carrySeatsByPlan[plan] + emergency`; `need > quantity` của dòng ⟹ ném `EmergencySeatCarryRefusedError { planId, seatsInUse: need, quantity, emergencySeats: emergency }` (lỗi kiểu catalog). Licensing bắt lỗi này, ánh xạ `EXCESS_NOT_REVOKED` HTTP 409 như hiện có với `details.emergencySeats`; carry chỉ chạy khi không lỗi. Gói không có dòng kỳ kế, kỳ kế `DRAFT` ⟹ không kiểm (khoảng kết thúc `NO_NEXT_LINE`). `assertCarryCapacity` hiện có của licensing giữ nguyên cho phần quyền.

**Chuyển khoảng (catalog, service `emergency-seat-renewal.service.ts`, gọi trong `recordNext` sau `createRenewedLines`, trước khi trả về — trước carry của licensing):**

1. Lấy (khóa 7a) mọi khoảng không rỗng của các dòng kỳ cũ có `valid_until IS NULL` hoặc `valid_until > startDate`; kiểm sức chứa như trên (ném lỗi ⟹ rollback toàn bộ).
2. Kỳ kế `DRAFT` hoặc không có dòng cùng gói ⟹ kết thúc tại mốc `startDate` (`NO_NEXT_LINE`; khoảng đã kết thúc trước đó chỉ giảm `valid_until`, giữ lý do) + thông báo.
3. Có dòng ⟹ theo **đúng thứ tự**: (a) ghi nhớ `valid_until`, `end_reason`, `ended_at` cũ; (b) **rút ngắn khoảng cũ trước**: `valid_until = max(valid_from, startDate)`; khoảng mở ⟹ lý do `MOVED_TO_NEXT_PERIOD`, `ended_at = now()`; khoảng đã có lý do ⟹ giữ; (c) **rồi** chèn khoảng mới trên dòng kỳ kế `[max(valid_from, startDate), valid_until cũ)` mang `end_reason`, `ended_at` cũ (khoảng cũ mở ⟹ khoảng mới mở); khoảng kết quả rỗng ⟹ không chèn. Đảo thứ tự ⟹ EXCLUDE `23P01`.
4. S3 kiểm khoảng mới (đã kiểm ở bước 1; lỗi DB ở đây là lỗi lập trình).

Ghi hồi tố: như carry hồi tố của quyền, seat-ngày giữ nguyên, chỉ đổi dòng (và giá) từ `startDate`; tiền kho tính lại khi đọc (không có số đã chốt riêng cho kho).

### 5.2. Đóng dòng và đổi workspace

| Sự kiện | Nơi | Việc |
| --- | --- | --- |
| `closeLines` lý do `ENDED` (kỳ hết hạn, hủy `AS_DECIDED`) hoặc `REMOVED` | `subscription-period-lines.service.ts`, chỉ các dòng **vừa chuyển** sang đóng trong lời gọi | kết thúc tại mốc `closed_on` **thực ghi** + 1 (`LINE_CLOSED`) + thông báo. `RENEWED` do §5.1 xử lý, không đụng ở đây. `assertAllTakenBack` không đếm khoảng |
| `changeIn` | sau UPDATE kỳ | kết thúc khoảng của các dòng kỳ tại hôm nay (`WORKSPACE_CHANGED`) + thông báo |

## 6. Thông báo và cảnh báo vai trò

- **Thông báo** `WORKSPACE_EMERGENCY_SEAT_ENDED`: đăng ký kiểu ở `notifications.types.ts`, dữ liệu inbox (`inbox.policy.ts`), chữ tiếng Việt (tên ứng dụng, gói, ngày kết thúc, lý do; dùng "seat"). Người nhận: IT Admin phụ trách workspace; `NULL` ⟹ không gửi (cờ danh sách vẫn hiện). Mỗi khoảng kết thúc một thông báo; khóa chống trùng = id khoảng.
- **Người giữ rời (H9):** truy vấn mới theo `workspaces.emergency_holder_employee_id` (không qua `workspace_admins`), mapper vào `WorkspaceDuty` với `role = 'EMERGENCY_HOLDER'`; **không** bật `workspacesLoseOwner`; áp cho cả ba sự kiện nghỉ việc / bị chặn / mất vai mà `role-duties.listener.ts` đang xử lý. Giá trị enum mới ghi vào mô tả OpenAPI.

## 7. Tiền kho (H10)

- Nguồn khoảng: `CatalogApi.emergencySeatIntervals` theo tháng (gồm cả `only` khi lọc một thuê bao); thuê bao chỉ có khoảng được thêm vào `candidateIds`. Ghép vào `HeldSeatInterval` (`emergencySeat: true`) theo `subscriptionLineId`; **không** đi qua `SeatOfMonth` / `getSeatsOfMonth`. `endedSeats` chỉ dùng quyền.
- Giá: `lineMonthPrice(line, prices)` (giá snapshot của tháng, cùng nguồn `roleRight`).
- `PoolPeriodMonthCost` thêm `emergencySeatSeatDays: bigint`, `emergencySeatMinor: bigint | null`:
  - `emergencySeatMinor = roundHalfAway(emergencySeatSeatDays × giá, số ngày tháng)`;
  - **bảo toàn tổng mỗi dòng-tháng:** `idleCostMinor = roundHalfAway((idleSeatDays + emergencySeatSeatDays) × giá, số ngày) − emergencySeatMinor` (tổng `idle + emergencySeat` bằng đúng idle khi chưa có khoảng);
  - cờ `NO_PRICE` / `NO_QUANTITY` ⟹ `emergencySeatMinor = null`; tổng coi `null` là 0 như `roleRightMinor`.
- `unallocatedMinorOf` cộng `emergencySeatMinor`.
- Tổng năm: `emergencySeatMinor` đi xuyên suốt `yearFigures` cả nhánh `only` và nhánh toàn tổ chức, vào `unallocatedMinor` của năm, mapper `budget-table-view.service.ts` và test tổng năm (VD-10d).
- DTO: `sharedPoolLinesSummarySchema` thêm `emergencySeat` cùng kiểu `roleRight` (`{ amount: string, currency: string }`, bắt buộc, `"0"` khi không có); `budgets/budget` đã 25 tệp và `budget.dto.ts` 501 dòng ⟹ đặt schema mới ở `budgets/shared-pool-line/shared-pool-line.dto.ts` (thư mục 19 tệp) và import vào `budget.dto.ts`. Map ở `budget-table-view.service.ts`. Thêm trường ⟹ ghi trong mô tả PR cho FE.

## 8. Migration dữ liệu, recovery, gate, seed

- Dữ liệu cũ không chèn khoảng (H7).
- Recovery: dạng dữ liệu `WORKSPACE_EMERGENCY_SEAT` (key, label và slug theo registry hiện có) ở `recovery-target.policy.ts` `DATA_REPRESENTATIONS`, probe trong `migration-preflight.repo.ts` (bảng chưa có ⟹ mẫu kiểm bảng / `hasColumn`), label `data-reads` của `Dockerfile`. Kiểm: DB không có bảng, bảng rỗng, bảng có khoảng; image thiếu / đủ label (VD-22b).
- Gate: model owner `catalog` (`PRISMA_MODEL_OWNER`); thư mục mới `catalog/workspace/emergency-seat/`; `max-lines` 500, hàm ≤ 60 dòng.
- Seed `shared-demo-v5` (bước mới **sau** khi có dòng):
  - `google-workspace` dòng `gws-business-standard` (mua 10, còn 5 sau baseline): `PATCH` chọn dòng **trước** bước Request admin ⟹ seat _Trống_ 5 → 4;
  - một workspace khác khai chiếm seat qua `PUT` không dòng ⟹ `LINE_NOT_CHOSEN`;
  - dời từ seat admin (`seat-admin-2026-12-21/SPEC.md` 1.3 §4.3, `D21-11`): trưởng phòng phòng IT (`MANAGER`); chuyển ca không-trưởng-phòng R07–R09/R53 sang phòng không trưởng phòng khác; 2 Request admin của hai IT Admin trên dòng `gws-business-standard`, cấp từ kho, chi phí `CC-ITO`, tác vụ cấp hoàn tất ⟹ seat _Trống_ cuối seed 4 → 2. Ghi trước / sau của R53, các số gate tổ chức, BM-10, snapshot năm sau vào PROGRESS (kỳ vọng mới phải khớp `seat-admin-2026-12-21/egm/05`);
  - cập nhật `DEMO-DATA-MAP.md`, các spec seed liên quan; `seed:reset` rồi `--continue` trên cùng DB thoát mã `2`, không thêm bản ghi.

## 9. Ví dụ nghiệp vụ (`VD-n`)

Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD; coder không đổi kỳ vọng. Mỗi ca chữ cái chạy trên fixture riêng (reset).

**Fixture chung:** năm `Y` cố định, đồng hồ đặt bằng helper ngày nghiệp vụ của test integration. Workspace `W` (IT Admin phụ trách `A`; người giữ tài khoản khẩn cấp `H`, IT Admin đang làm việc; `emergencyAccount` có `identity = "breakglass@co"`, `occupiesSeat = false`). Thuê bao `S` kỳ `ACTIVE` `TERM` 01/01/Y–31/12/Y, sổ số seat mở 01/01/Y; dòng `L1` gói `P1` (`K2`) mua **3**, giá tháng **310.000**; dòng `L2` gói `P2` (`K2`) mua 2; `L1` có 2 quyền `[01/01/Y, NULL)` của `E1`, `E2`. Hôm nay **10/01/Y** (tháng 31 ngày). HTTP gửi đủ object `emergencyAccount` + `expectedUpdatedAt` (helper dựng payload). Mức: U, I (Postgres 17), H.

| VD | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- |
| VD-1 | fixture | `A` PATCH `occupiesSeat = true`, `subscriptionLineId = L1` | 200, khoảng `[10/01, NULL)` trên `L1`, `seatState = OCCUPYING`; (a) `/seat-usage` của `S`: mua 5, dùng 3, trống 2; view dòng `L1`: trống 0; (b) `freeSeatsOfPlans([P1]) = 0`; (c) `seatsOfSubscriptions([S]).occupied = 3` | I + H |
| VD-1b | `occupiesSeat = true`, `LINE_NOT_CHOSEN` (khai qua PUT) | PATCH `subscriptionLineId = L1` | như VD-1 | H |
| VD-2 | sau VD-1 | (a) cấp quyền `P1` thứ ba qua HTTP; (b) `INSERT` thẳng một quyền `P1` hợp lệ mọi điều kiện khác | (a) lỗi hết seat hiện có của luồng cấp; (b) `23514` `license_assignments_seat_capacity` | I + H |
| VD-3 | `L1` có 3 quyền; cờ `occupiesSeat = true` | (a) PATCH chọn `L1`; (b) `INSERT` thẳng khoảng `[10/01, NULL)` trên `L1` | (a) 409 `EMERGENCY_LINE_FULL`; (b) `23514` `workspace_emergency_seats_capacity` | I + H |
| VD-3b | `L1` 2 quyền; cờ hợp lệ | `INSERT` thẳng một khoảng | chèn được (`>` chứ không `>=`) | I |
| VD-4 | (a) dòng thuộc workspace `W2`; (b) `L1` `closed_on = 09/01`; (c) dòng của kỳ `DRAFT` của `W`; (d) dòng gói `K4` của `W`; (e) uuid không tồn tại; (f) `occupiesSeat = false` + `L1` | PATCH | (a)(b)(c)(d) 422 `EMERGENCY_LINE_NOT_SERVING`; (e) 404; (f) 422 `EMERGENCY_LINE_WITHOUT_SEAT`; không khoảng | H |
| VD-4b | dòng gói `K4`; cờ hợp lệ | `INSERT` thẳng khoảng | `23514` `workspace_emergency_seats_k2_only` | I |
| VD-4c | khoảng chèn thẳng có `workspace_id` khác workspace của dòng | `INSERT` | `23514` `workspace_emergency_seats_line_mismatch` | I |
| VD-5 | sau VD-1 | PATCH `subscriptionLineId = L2` cùng 10/01 | khoảng `L1` rỗng (`LINE_CHANGED`); `L2` `[10/01, NULL)`; view `L1` trống 1 | I |
| VD-6 | sau VD-1, hôm nay **20/01/Y** | (a) `occupiesSeat = false`; (b) `emergencyAccount = null`; (c) `occupiesSeat = true`, `subscriptionLineId = null` | khoảng `[10/01, 20/01)`; lý do (a) `TURNED_OFF` (b) `ACCOUNT_REMOVED` (c) `TURNED_OFF` + `LINE_NOT_CHOSEN`; không tác vụ thu hồi | I |
| VD-6b | sau VD-13 (đoạn kỳ cũ `[10/01/Y, 01/01/Y+1)` `MOVED_TO_NEXT_PERIOD`, đoạn kỳ kế `[01/01/Y+1, NULL)`), hôm nay 10/12/Y | PATCH `occupiesSeat = false` | đoạn kỳ cũ `valid_until = 10/12/Y`, **giữ** `MOVED_TO_NEXT_PERIOD` và `ended_at` cũ; đoạn kỳ kế rỗng `[01/01/Y+1, 01/01/Y+1)`, `TURNED_OFF`; `seatState = NOT_OCCUPYING` | I |
| VD-7 | sau VD-1 | PATCH đổi `identity`, `holderEmployeeId`, dòng vắng | cùng khoảng, `valid_until NULL` | I |
| VD-8 | (a) `NOT_OCCUPYING`; (b) `OCCUPYING` `L1`; (c) `OCCUPYING`, PUT hồ sơ giống hệt; (d) `OCCUPYING`, PUT không có `emergencyAccount` | `PUT /plans/{id}/workspace-profile` | (a) `LINE_NOT_CHOSEN`; (b), (c) khoảng giữ; (d) khoảng kết thúc `ACCOUNT_REMOVED` | H |
| VD-9 | (a) sau VD-1, `UPDATE workspaces SET emergency_occupies_seat = false` rồi `COMMIT`; (b) cờ `false`, `INSERT` khoảng mở rồi `COMMIT`; (c) đối chứng: writer kết thúc khoảng rồi tắt cờ cùng giao dịch | commit | (a)(b) `23514` `workspace_emergency_seat_flag` lúc commit; (c) thành công | I |
| VD-10 | sau VD-1; tháng 01/Y | đọc tiền kho `L1` | `emergencySeatSeatDays = 22`, `emergencySeatMinor = 220.000`; `idleSeatDays` 31 → **9**, `idleCostMinor` 310.000 → **90.000**; tổng hai khoản 310.000 (không đổi); `vacantSeatsAtMonthEnd` 1 → 0; `trailingVacantDays` 31 → 0; `endedSeats` không có khoảng; seat-tháng mọi phòng không đổi | U + I |
| VD-10b | hai dòng giá 10.001, tháng 30 ngày, mỗi dòng 15 seat-ngày idle + 15 seat-ngày khoảng | tính | mỗi dòng `idle + emergencySeat` = `roundHalfAway(30 × 10.001, 30)` = 10.001; tổng hai dòng 20.002 | U |
| VD-10c | tháng có giá snapshot 300.000 khác giá hiện tại 310.000 | tính | dùng 300.000 | U |
| VD-11 | khoảng `[10/01, 20/01)` | tính tháng 01/Y | 10 seat-ngày, 100.000 | U |
| VD-12 | bật rồi tắt cùng 10/01 | đọc kho, view `L1` | khoảng rỗng; `emergencySeatMinor = 0`; `L1` trống 1 | I |
| VD-13 | sau VD-1; hôm nay **05/12/Y**; kỳ kế `S'` từ 01/01/Y+1, dòng `L1'` gói `P1` mua 3 | ghi kết quả gia hạn | khoảng `L1` `valid_until = 01/01/Y+1` (`MOVED_TO_NEXT_PERIOD`); khoảng `L1'` `[01/01/Y+1, NULL)`; 2 quyền carry; view hôm nay vẫn trả `L1` | I |
| VD-13b | khoảng `[10/01, 20/01)` `TURNED_OFF`, `ended_at = T0`; hôm nay 25/01; ghi **hồi tố** kỳ kế từ 15/01 | ghi kết quả | khoảng cũ `[10/01, 15/01)`, `TURNED_OFF`, `ended_at = T0`; khoảng mới `[15/01, 20/01)` trên dòng kỳ kế, `TURNED_OFF`, `ended_at = T0`; tổng 10 seat-ngày (5 + 5); không khoảng mở; thứ tự rút ngắn trước chèn (không `23P01`) | I |
| VD-14 | như VD-13, `L1'` mua **2** | ghi kết quả | 409 `EXCESS_NOT_REVOKED`, `seatsInUse = 3`, `quantity = 2`, `details.emergencySeats = 1`; không kỳ kế; khoảng không đổi | I + H |
| VD-15 | như VD-13 nhưng 2 quyền `P1` kết thúc 31/12/Y (`valid_until = 31/12/Y`); kỳ kế chỉ có dòng `P2` | ghi kết quả | khoảng `L1` kết thúc 01/01/Y+1 (`NO_NEXT_LINE`); 1 thông báo cho `A`; đồng hồ 02/01/Y+1 ⟹ `LINE_NOT_CHOSEN` | I |
| VD-15b | unit service chuyển khoảng với trạng thái kỳ kế `DRAFT` (giả lập kết quả `subscriptionStatusOf`) | chạy bước 1–2 | khoảng kết thúc `NO_NEXT_LINE`; không kiểm sức chứa | U |
| VD-15c | kỳ cũ một dòng `L1`, gia hạn **không** gửi `nextPeriod.lines` (đường legacy) — catalog tạo `L1'` từ kỳ cũ với số lượng 2 | ghi kết quả | 409 `EXCESS_NOT_REVOKED`, `details.emergencySeats = 1` (kiểm trên dòng đích thật) | I |
| VD-15d | kỳ kế khai dòng `P1` `quantity = 0` (catalog không tạo) | ghi kết quả | khoảng kết thúc `NO_NEXT_LINE`; không 409 vì khoảng | I |
| VD-15e | gia hạn tự động (`autoRenewPeriod`) có khoảng mở, dòng kỳ kế đủ seat | job chạy | khoảng chuyển như VD-13 | I |
| VD-16 | sau VD-1; hôm nay **20/12/Y**; mọi quyền đã thu hồi | (a) ghi hủy `CANCEL`, `AS_DECIDED`, `closed_on = 31/12/Y`; (b) job tự động kết thúc kỳ hết hạn không gia hạn chạy ngày 01/01/Y+1 | ghi thành công; khoảng `valid_until = 01/01/Y+1` (`LINE_CLOSED`); thông báo | I |
| VD-17 | sau VD-1 | `changeIn` chuyển `S` sang `W2` | khoảng kết thúc hôm nay (`WORKSPACE_CHANGED`); `W` về `LINE_NOT_CHOSEN`; thông báo | I |
| VD-18 | sau VD-1 | (a) chèn `seat_changes` giảm `L1` về 2 từ 15/01; (b) đối chứng: `L1` mua thêm 1 (4) rồi giảm về 3 từ 15/01 | (a) `seat_changes_below_occupancy`; (b) chèn được | I |
| VD-19 | sau VD-1 | `occupiedBySubscriptionPlans([S])` | `S/P1 = 3` | I |
| VD-19b | sau VD-1, **trước** ghi kết quả gia hạn | đọc `seatsNeeded` của `L1` | 3; `L1` không nhãn `REDUCIBLE` khi kỳ kế đề xuất 3 | I |
| VD-20 | sau VD-1; `H` không có quyền `P1` | (a) `H` gửi Request cấp `P1`; (b) My Software của `H`; (c) ghi nghỉ việc `H`, đọc danh sách thu hồi của `H`; (d) quét ghost seat `P1`; (e) nhập Members có `breakglass@co`; (f) `H` gửi Request tiếp tục / hoàn trả với `assignmentId` bất kỳ — không có `assignmentId` nào trỏ khoảng (khoảng không phải quyền) | (a) GH-1, GH-4 cho phép; (b) không có `P1`; (c) không mục nào của khoảng; (d) không khuyến nghị cho khoảng; (e) không hồ sơ `NO_ASSIGNMENT` cho `breakglass@co`; (f) danh sách quyền gia hạn / hoàn trả của `H` không có mục nào từ khoảng | I |
| VD-21 | sau VD-1; (a) ghi nghỉ việc `H`; (b) `H` mất vai IT Admin; (c) `H` bị chặn đăng nhập do nghỉ việc chặn ngay | sinh cảnh báo vai trò | có `role = EMERGENCY_HOLDER` cho `W`; `workspacesLoseOwner` không bật vì dòng này; khoảng giữ | I |
| VD-22 | DB ở mốc trước migration, `emergency_occupies_seat = true` | `migrate deploy`, đọc workspace + danh sách | `LINE_NOT_CHOSEN`; cờ `EMERGENCY_LINE_NOT_CHOSEN`; seat _Trống_ không đổi | I |
| VD-22b | preflight recovery | DB không bảng / bảng rỗng / bảng có khoảng; image thiếu / đủ label | dạng `WORKSPACE_EMERGENCY_SEAT` được báo đúng theo từng ca như các dạng hiện có | U + I |
| VD-23 | `L1` 2 quyền (còn 1) | song song: (a) PATCH chọn `L1` và cấp quyền `P1`; (b) PATCH chọn `L1` và chèn `seat_changes` giảm `L1` về 2 | đúng một bên thành công, bên kia nhận lỗi của chính luồng đó (test chấp nhận cả hai thứ tự); DB không vượt | I |
| VD-24 | `K1 = [10/01, NULL)`; `K2 = [01/01, 05/01)` đã kết thúc | (a) `UPDATE K1.valid_from`; (b) `UPDATE K2.valid_until = 08/01`; (c) `DELETE K1`; (d) `UPDATE K2.valid_until = 03/01` (giảm); (e) UPDATE không đổi giá trị | (a)(b)(c) `23514` `workspace_emergency_seats_immutable`; (d), (e) cho qua, `end_reason` không đổi | I |
| VD-25 | nhập baseline thêm 1 hàng `L1` khi đã có 2 quyền + 1 khoảng (không trùng người, không trùng định danh) | nhập | lỗi vượt sức chứa của baseline hiện có | I |
| VD-26 | seed DB sạch, rồi `--continue` | `seed:reset`, `--continue` | `gws-business-standard`: `OCCUPYING`, seat _Trống_ 2; một workspace `LINE_NOT_CHOSEN`; trưởng phòng IT vai `MANAGER`; 2 Request admin hoàn tất; `--continue` thoát 2, không thêm bản ghi | I |
| VD-27 | sau VD-1; hôm nay 05/12/Y | song song: PATCH `occupiesSeat = false` và ghi kết quả gia hạn (VD-13) | cả hai kết thúc (một chờ bên kia), không `40P01` | I |
| VD-28 | `L1` mua 3; quyền `E3` `[10/01, 15/01)` + 2 quyền thường (đỉnh 3 tới 15/01); khoảng chèn từ 15/01 | đọc `occupancyOf([S], 10/01)` | `occupied = 3` (đỉnh tổng cùng ngày), không phải 4 | I |
| VD-28b | `L1` mua 3, 2 quyền; `seat_changes` giảm `L1` về 2 từ 20/01 (đã lên lịch) | PATCH chọn `L1` ngày 10/01 | 409 `EMERGENCY_LINE_FULL` (đủ hôm nay nhưng thiếu từ 20/01) | I + H |
| VD-29 | kỳ `FIXED` có dòng tiền nhiệm, mục tiêu dòng đã khóa 2, số mua 3, giá 310.000; 2 quyền cả tháng; khoảng `[10/01, NULL)`; KPI-4 tháng 01/Y | tính KPI-4 bỏ lỡ điều chỉnh | seat-ngày idle bị bỏ lỡ 31 → **9**; tiền 310.000 → **90.000** | U |
| VD-10d | sau VD-1; đồng hồ 31/01/Y; năm Y chỉ tính tới tháng 01 | đọc tổng năm Y (nhánh `only = S` và nhánh toàn tổ chức) | `emergencySeat` năm = 220.000; idle năm của `L1` = 90.000; `unallocated` năm bằng giá trị khi chưa có khoảng (chỉ chuyển 220.000 từ idle sang `emergencySeat`) | I |
| VD-27b | như VD-27 | song song: PUT `workspace-profile` (tắt hồ sơ) và ghi kết quả gia hạn | không `40P01`, kết quả nhất quán | I |
| VD-27c | sau VD-1 | song song: `changeIn` chuyển `S` sang `W2` và INSERT khoảng SQL trên dòng khác của `S` | không `40P01`; bên sau nhận lỗi của chính nó hoặc thành công đúng trạng thái | I |
| VD-27d | sau VD-1 | song song: PATCH đổi tên workspace + đổi dòng sang `L2`, và ghi kết quả gia hạn | không `40P01` | I |
| VD-30 | hai INSERT khoảng SQL song song trên cùng `L1` (workspace khác nhau, còn 1 seat) | commit | đúng một thành công, bên kia `workspace_emergency_seats_capacity` | I |
| VD-31 | `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ`; INSERT khoảng | chèn | `55000` `workspace_emergency_seats_capacity_isolation` | I |
| VD-32 | dòng `ledger_opened_on IS NULL`, `purchased_quantity` 3, 3 quyền | INSERT khoảng SQL | `workspace_emergency_seats_capacity` (dùng `period_seats`) | I |
| VD-33 | hai khoảng chồng nhau cùng workspace (SQL) | INSERT thứ hai | `23P01` `workspace_emergency_seats_no_overlap`; qua writer ⟹ 409 `EMERGENCY_LINE_FULL` | I |

## 10. Đột biến bắt buộc (`MUT-n`) — mỗi MUT chạy trên fixture chỉ đổi một hành vi; assert đúng tầng sinh lỗi

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | S1 bỏ `emergency_seats_on` | VD-2(b) |
| MUT-2 | S2 bỏ `emergency_seats_on` | VD-18(a) |
| MUT-3a | Bỏ trigger S3 | VD-3(b) |
| MUT-3b | S3 `>=` thay `>` | VD-3b |
| MUT-4 | T2 không cộng khoảng | VD-1(b) |
| MUT-4b | T2 cộng đỉnh riêng của khoảng thay đỉnh tổng | VD-28 |
| MUT-5 | T3 không cộng | VD-1(a) |
| MUT-6 | T1 `occupiedBySubscriptionPlans` không cộng | VD-19 |
| MUT-7 | Kiểm carry không cộng khoảng | VD-14 (assert 409 + `details.emergencySeats`) |
| MUT-8 | T6 không cộng | VD-19b |
| MUT-9 | Khoảng không vào `held` | VD-10 (`vacantSeatsAtMonthEnd`) |
| MUT-10 | `emergencySeatMinor` tính trên tổng seat-ngày | VD-10, VD-11 |
| MUT-10b | Bỏ bảo toàn tổng (làm tròn riêng idle) | VD-10b |
| MUT-11 | Kết thúc `valid_until = hôm nay + 1` | VD-6, VD-12 |
| MUT-12 | `recordNext` không chuyển khoảng | VD-13 |
| MUT-12b | Chuyển hồi tố mở khoảng mới đến `NULL` | VD-13b |
| MUT-13 | `assertAllTakenBack` đếm khoảng | VD-16(a) |
| MUT-14 | Đổi `identity` kết thúc khoảng | VD-7 |
| MUT-15 | `getSeatsOfMonth` trả cả khoảng | test hợp đồng `getSeatsOfMonth` (VD-10 phần seat-tháng phòng) |
| MUT-16 | Writer bỏ kiểm `workspace_id` | VD-4(a) (assert mã HTTP 422 từ writer, không phải lỗi DB) |
| MUT-17 | Writer bỏ kiểm `K2` | VD-4(d) (như trên) |
| MUT-18 | `closeLines` `ENDED` không kết thúc khoảng | VD-16(b) |
| MUT-19 | Bỏ constraint trigger cờ | VD-9(a) |
| MUT-20 | T11 không cộng | VD-25 |
| MUT-21 | KPI-4 không ghép khoảng | VD-29 |
| MUT-22 | Khóa 5b `FOR UPDATE` (writer hoặc `resolveAndLock`) | VD-27, VD-27b |
| MUT-23 | §5.1 chèn khoảng mới trước khi rút ngắn khoảng cũ | VD-13b |
| MUT-24 | Writer đặt lý do mới cho khoảng đã có lý do | VD-6b |
| MUT-25 | Kiểm carry khoảng dựa trên `nextPeriod.lines` thay dòng đích thật | VD-15c |
| MUT-26 | H2 chỉ so đỉnh hôm nay (không xét mốc sổ seat) | VD-28b |
| MUT-27 | `yearFigures` bỏ `emergencySeatMinor` | VD-10d |
| MUT-28 | Guard BEFORE INSERT bỏ khóa dòng | VD-30 |
| MUT-29 | Bỏ kiểm isolation ở S3 | VD-31 |
| MUT-30 | S3 bỏ nhánh `period_seats` khi sổ chưa mở | VD-32 |

## 11. Task và thứ tự

Một nhánh `feat/emergency-seat`, một PR, commit theo task. E1 → E2 → E3 → E4 → E5 → E6 → E7; mỗi task chạy unit + integration liên quan trước khi sang task sau.

| Task | Nội dung | VD |
| --- | --- | --- |
| E1 | Migration §2 + model + gate + recovery / Dockerfile — **chỉ kiểm bằng SQL / DB** (VD-9(c) làm bằng SQL: đóng khoảng rồi tắt cờ trong một giao dịch; VD-22 kiểm cột DB, phần đọc API chuyển sang E3) | VD-2(b), VD-3(b), VD-3b, VD-4b, VD-4c, VD-9 (SQL), VD-18, VD-22 (DB), VD-22b, VD-24, VD-30…VD-33 |
| E2 | Facade `CatalogApi` + nhóm A (T1, T2, T3, T11); fixture chèn khoảng bằng SQL **kèm** đặt cờ `occupiesSeat = true` trong cùng giao dịch dựng fixture | VD-1(a)–(c) (khoảng chèn bằng SQL), VD-19, VD-25, VD-28 |
| E3 | Writer §3.3, khóa §3.2, DTO, lỗi, audit, mapper, cờ danh sách | VD-1, VD-1b, VD-3(a), VD-4, VD-5…VD-8, VD-6b, VD-23 |
| E4 | Ghi kỳ kế §5.1 (T6, T7) + thông báo + khóa 5b `FOR NO KEY UPDATE` ở `resolveAndLock` | VD-13, VD-13b, VD-14, VD-15, VD-15b…VD-15e, VD-19b, VD-27, VD-27b…VD-27d |
| E5 | Đóng dòng, đổi workspace §5.2 + cảnh báo vai trò §6 | VD-16, VD-17, VD-21 |
| E6 | Tiền kho §7 + KPI-4 + DTO + OpenAPI | VD-10, VD-10b, VD-10c, VD-10d, VD-11, VD-12, VD-29 |
| E7 | Seed §8 + hồi quy nhóm B | VD-20, VD-26 |

Chạy MUT-1…30 trước khi báo xong (integration trên Postgres 17 cục bộ). Ghi `docs/reviews/packages/emergency-seat-2026-12-21/PROGRESS-EMERGENCY-SEAT.md` trên nhánh: SHA cuối, CI, nightly, bảng MUT, bảng GAP. Sau rebase lên `dev` có làn S: thêm một ca quyền đổi gói tại chỗ đang chờ (`N`) và khoảng cùng tranh seat dòng đích — ghi kết quả vào PROGRESS (GAP nếu hành vi lệch §2.2).

## 12. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | `DESIGN-0.1.md` (một `license_assignments`) |
| 0.2 | 22/12 | Bảng khoảng, 3 trigger, nhóm đọc A/B/C, chuyển kỳ, VD-1…24 |
| 0.3 | 22/12 | Theo `egm/02`…`05` + `D22-9` |
| 0.4 | 22/12 | Theo `egm/06`: khóa dòng ở guard BEFORE INSERT; workspace `FOR NO KEY UPDATE` ở writer (bỏ vòng chờ với gia hạn); tầng 7a; ràng buộc cờ ↔ khoảng kiểm cuối giao dịch hai chiều, không dùng ngày; hồi tố giữ điểm kết thúc hữu hạn; kiểm carry ở licensing đọc khoảng qua `CatalogApi`; `closeLines` chỉ `ENDED`/`REMOVED` với `closed_on` thực ghi; đỉnh tổng cùng ngày qua hai hàm DB; T4 không bên gọi, thêm KPI-4; tiền dùng `lineMonthPrice` và bảo toàn tổng dòng-tháng; facade trong `CatalogApi`, DTO ở `shared-pool-line`; người giữ rời qua truy vấn riêng; sửa VD-1, VD-10, VD-15, VD-17; thêm VD-4c, 6b, 10b, 10c, 13b, 15b, 19b, 22b, 27, 28, 29; MUT-1…22 |
| 0.5 | 22/12 | Theo `egm/07`: 5b `FOR NO KEY UPDATE` mọi nơi (gồm `resolveAndLock` của PUT / N5) và lý do không vòng chờ khi đổi tên; ràng buộc cờ là lưới an toàn một giao dịch, tuần tự hóa ứng dụng bằng khóa; writer rút ngắn đoạn hữu hạn giữ metadata; §5.1 rút ngắn trước chèn; kiểm carry khoảng trong catalog trên dòng đích thật (`carrySeatsByPlan`, lỗi catalog ánh xạ 409); H2 kiểm từng mốc gồm sổ seat; tổng năm; fixture KPI-4; thêm VD-10d, 15c–15e, 27b–27d, 28b, 30–33; MUT-23…30; E1 chỉ kiểm SQL, E2 đặt cờ |
