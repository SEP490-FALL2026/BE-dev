# SPEC — Tài khoản quản trị khẩn cấp chiếm seat: trừ sức chứa — bản 0.9.4 — 24/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.9.4 — lượt sửa R2 sau review mã `89bfe4d97`: luật mới ở §5.5 (`D24-51` → `D24-53`).** Bản trước: **0.9.3 — lượt sửa R1 sau review mã `7f6e2b273`: luật mới gom ở §5.4; ô nào ghi "§5.4" thì theo §5.4 (`D23-10` → `D23-13`).** Bản 0.9.2: Owner duyệt thiết kế (`D22-44`). PLAN 1.2 đã qua EGM đủ 7 vai và hai lượt đọc xác nhận: 0 Critical, mọi Required đã sửa (`egm/14` → `18`). Phần seed §8 đã chạy thử, ghép cả gói `seed-vps-timing-2026-12-22`: `seed-rerun` 20/20. Lý do thiết kế ở `research/DESIGN-0.6-2026-12-22.md` (khác nhau thì theo SPEC này). |
| Căn cứ | `QĐ-77d`; Owner `D21-10`, `D21-13`, `D21-14`, `D21-15`, `D22-5`, `D22-6`, `D22-7`, `D22-8`, `D22-9`, `D22-13`, `D22-17` → `D22-20`, `D22-22` → `D22-24` (BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md`); đóng backlog 131, 144, 147 |
| Bản đồ code | `research/CODE-MAP-OCCUPANCY-opus-2026-12-22.md` (mã `T1`…`T11`) |
| Mã đối chiếu | BE `origin/dev` `657c21167` (đã có làn S Đợt 4, #296). Coder kiểm lại mọi trigger / hàm được nêu trên `dev` lúc bắt đầu — lệch ⟹ GAP (d) |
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
| Chuỗi kỳ | Kỳ `P0` và các kỳ kế đã ghi nối tiếp qua `renewedById` (`P0` → `P1` → …); kỳ cuối chưa có kỳ kế |
| Đoạn | Một khoảng do một lần ghi tạo ra khi chỗ giữ seat trải qua nhiều kỳ của chuỗi: mỗi kỳ một đoạn, nối liền nhau |
| Quyền đổi tại chỗ `N` | Quyền có `switch_source_assignment_id` khác `NULL` (Đợt 4 làn S); `granted_on` = ngày cấp thật |
| Ngày mang sang | Ngày một quyền bắt đầu ở kỳ kế: `max(startDate, granted_on)` với quyền đổi tại chỗ; `startDate` với quyền khác |
| `seatState` | Suy ra: `NOT_OCCUPYING` (không tài khoản hoặc `occupiesSeat = false`); `OCCUPYING` (`occupiesSeat = true` và có khoảng còn hiệu lực); `LINE_NOT_CHOSEN` (`occupiesSeat = true`, không khoảng còn hiệu lực) |
| Dòng phục vụ | Dòng chưa đóng (`closed_on IS NULL` hoặc `closed_on ≥ hôm nay`) của kỳ `ACTIVE`, `kind = TERM`, gói `K2`, cùng workspace `W`, `isLineServingOn(hôm nay)` (`seat-target.service.ts`) |
| Thông báo | Bản ghi thông báo trong app (`NotificationsApi`) |
| Tiền kho | Dòng _Chưa phân bổ — kho_ (`budgets/shared-pool-line`); dòng con mới `emergencySeat` cạnh `roleRight` |
| GH-1 / GH-4 | Giới hạn gửi Request theo người thụ hưởng (`QĐ-140b`, `QĐ-127a`): GH-1 chặn trùng gói đang giữ / đang xin; GH-4 giới hạn một gói trả phí mỗi ứng dụng |

## 1. Hành vi đã chốt

| # | Hành vi | Nguồn |
| --- | --- | --- |
| H1 | IT Admin phụ trách workspace chọn một dòng phục vụ của workspace; khoảng mở từ hôm nay; seat _Trống_ của dòng giảm 1 | `D21-10` |
| H2 | Thiếu seat ở **bất kỳ ngày nào** của **bất kỳ đoạn nào** ⟹ 409 `WORKSPACE.EMERGENCY_LINE_FULL`, không ghi gì; không tự mua thêm seat | `D22-5`, `D22-17` |
| H3 | Tắt chiếm seat, đổi dòng, bỏ chọn dòng, xóa tài khoản ⟹ khoảng kết thúc khi ghi (§3.3); không tác vụ thu hồi | `D21-13` |
| H4 | Ghi kỳ kế ⟹ phần khoảng từ ngày bắt đầu kỳ kế chuyển sang dòng cùng gói của kỳ kế; kỳ kế không có dòng cùng gói hoặc là `DRAFT` ⟹ khoảng kết thúc, thông báo. Chọn dòng khi kỳ kế **đã ghi** ⟹ giữ seat ở kỳ hiện tại rồi tiếp sang dòng cùng gói của kỳ kế, cho kết quả như chọn trước khi ghi. Kỳ cũ đã bị đánh dấu hết hạn rồi mới ghi kỳ kế ⟹ chỗ giữ seat được **nối lại** ở kỳ kế (§5.4-B) | `D21-14`, `D22-17`, `D23-11` |
| H5 | Kỳ kế có dòng cùng gói nhưng thiếu seat cho (quyền mang sang + khoảng) ở **một ngày nào đó** ⟹ chặn ghi kỳ kế `EXCESS_NOT_REVOKED`, `details.emergencySeats`; đủ ở mọi ngày ⟹ cho ghi | `D22-9`, `D22-18` |
| H6 | Dòng đóng (hủy, hết hạn không gia hạn, gỡ dòng), thuê bao đổi workspace ⟹ khoảng kết thúc, `LINE_NOT_CHOSEN`, thông báo. Khoảng **không chặn** việc hủy hay bỏ dòng khi dòng không còn nhu cầu nào khác (§5.4-A) | `D21-14`, `D23-10` |
| H7 | Dữ liệu cũ `emergency_occupies_seat = true` chưa có khoảng ⟹ `LINE_NOT_CHOSEN`, chưa trừ | `D21-15` |
| H8 | `PUT /plans/{id}/workspace-profile` không nhận dòng; khai chiếm seat qua route này ⟹ `LINE_NOT_CHOSEN`; đã có khoảng ⟹ giữ | `D22-7` |
| H9 | Người giữ tài khoản khẩn cấp nghỉ việc / bị chặn / mất vai IT Admin ⟹ giữ khoảng; cờ `EMERGENCY_HOLDER_NOT_WORKING` ở workspace (cả ba ca); hồ sơ nghỉ việc và thông báo thêm vai `EMERGENCY_ACCOUNT_HOLDER`; không chặn đóng hồ sơ | `D22-6`, `D22-24`, `QĐ-110j` |
| H10 | Tiền: seat-ngày khoảng × giá tháng của dòng / số ngày tháng, vào tiền kho dòng con `emergencySeat`; không tính cho phòng, không cam kết, không Request. Số liệu nền ngân sách năm tách riêng seat này, không gọi là seat trống (§5.4-E) | `D21-10`, `D23-12` |
| H11 | Chỉ `K2`; kỳ không có dòng không chọn được | `QĐ-77d`, `D21-10` |
| H12 | Ghi kỳ kế hồi tố khi có quyền đổi tại chỗ được cấp sau ngày bắt đầu kỳ kế ⟹ quyền đó sang kỳ kế từ **ngày cấp thật**, ghi được bình thường | `D22-23` |
| H13 | Ghi kỳ kế chạy song song với bàn giao IT Admin, điều chuyển hoặc nghỉ việc ⟹ không vòng chờ khóa; kỳ cũ và kỳ kế cùng gắn người phụ trách mới | `D22-19` |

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
- **Ràng buộc cờ ↔ khoảng — lưới an toàn, kiểm trạng thái cuối giao dịch:** hai `CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED` (AFTER UPDATE trên `workspaces`; AFTER INSERT trên `workspace_emergency_seats`) gọi cùng một hàm, **không khóa**: workspace có **khoảng mở** (`valid_until IS NULL`) thì phải `emergency_occupies_seat IS TRUE` và `emergency_identity IS NOT NULL`; sai ⟹ `23514` `workspace_emergency_seat_flag`. Hàm bắt lỗi trong **một** giao dịch (SQL tay, đường ghi quên writer). Khi **một bên là SQL tay** chạy song song với bên khác, lưới này không bảo đảm; không route hay job nào tạo ra lịch đó. Không cho guard khóa workspace: việc đó tạo vòng chờ với ghi kỳ kế. Các đường ghi của ứng dụng được tuần tự hóa bằng khóa §3.2: writer giữ workspace (5b) và đọc khoảng **dưới khóa 7a sau khi đã giữ kỳ (6)**, nên luôn thấy khoảng mà giao dịch ghi kỳ kế vừa commit (lịch chạy ở VD-27).
- Người ghi nằm ở audit `WORKSPACE.UPDATED`; bảng không có cột người ghi (không thêm FK tới `employees` phải khóa muộn).
- Quyền runtime DML mặc định. Không thêm cột vào `workspaces`.

### 2.2. Đếm sức chứa trong DB

Ba hàm `STABLE` do migration catalog tạo, ghi vào README module `catalog` (gate raw SQL chỉ quét tên bảng). Hai hàm đầu là hợp đồng DB công khai cho licensing; hàm thứ ba chỉ `catalog` dùng:

- `emergency_seats_on(p_subscription_id uuid, p_plan_id uuid, p_day date) RETURNS bigint` — số khoảng không rỗng của cặp, `valid_from <= p_day AND (valid_until IS NULL OR p_day < valid_until)`.
- `emergency_seat_start_days(p_subscription_ids uuid[], p_from date) RETURNS TABLE(subscription_id uuid, plan_id uuid, day date)` — `GREATEST(valid_from, p_from)` của các khoảng không rỗng chưa kết thúc trước `p_from`.
- `emergency_seat_line_fits(p_line_id uuid, p_from date, p_until date, p_extra integer) RETURNS boolean` — một phép tính cho cả S3 và H2. Tập ngày = `p_from` ∪ `valid_from` của quyền, `valid_from` của khoảng `effective_on` của `seat_changes` cùng dòng và `ledger_opened_on` của dòng (`D23-13`), lấy các ngày nằm trong `(p_from, p_until)` (`p_until` `NULL` ⟹ không giới hạn). Trả `true` khi ở **mọi** ngày `d`: `seats(d)` biết được và `quyền(d) + emergency_seats_on(d) + p_extra ≤ seats(d)`; `seats(d)` cùng CASE sổ / `period_seats` với S1. Hàm không khóa: bên gọi đã giữ dòng. Lý do đặt ở DB: `license_assignments` thuộc licensing, mã `catalog` không được đọc bảng đó.

| # | Trigger | Đổi (chép nguyên văn bản mới nhất, chỉ thêm phần ghi) |
| --- | --- | --- |
| S1 | `license_assignment_check_capacity()` (tại mốc: `20261203000200_w3_license_lots/migration.sql:321`) | Giữ nhánh bỏ qua `K4`, nhánh không dòng, nhánh `unknown`. **Nhánh có dòng:** (1) `occupied(d)` cộng `emergency_seats_on(NEW.subscription_id, NEW.plan_id, d)`; (2) tập ngày thêm `valid_from` các khoảng cùng cặp với `valid_from > NEW.valid_from` và (`NEW.valid_until IS NULL` hoặc `< NEW.valid_until`); (3) `seats(d)` giữ nguyên CASE sổ / `period_seats` |
| S2 | `seat_changes_check_capacity()` (`20261203000100_w3_subscription_lines_seat_ledger/migration.sql:371`) | (1) `taken(d)` cộng `emergency_seats_on(line.subscription_id, line.plan_id, d)`; (2) tập ngày thêm `valid_from` các khoảng của dòng với `valid_from > NEW.effective_on` và (`line.closed_on IS NULL` hoặc `valid_from <= line.closed_on`) |
| S3 | **Mới** `workspace_emergency_seat_check_capacity()` **AFTER INSERT**, bỏ qua khoảng rỗng (dòng đã khóa ở guard BEFORE INSERT) | `NOT emergency_seat_line_fits(NEW.subscription_line_id, NEW.valid_from, NEW.valid_until, 0)` ⟹ `23514` `workspace_emergency_seats_capacity`. `p_extra = 0` vì `NEW` đã nằm trong bảng |

**Migration** (skill `create-migration` của repo, `.claude/skills/create-migration/SKILL.md`):

1. `<ts>_catalog_workspace_emergency_seats_enum` — chỉ `CREATE TYPE`.
2. `<ts>_catalog_workspace_emergency_seats` — bảng, CHECK, EXCLUDE, ba guard, hai constraint trigger, ba hàm, S3, rồi `CREATE OR REPLACE` S1, S2.

Kiểm trên Postgres 17 cục bộ (`prisma migrate deploy` bản `dev` rồi áp hai migration mới): diff `pg_get_functiondef` S1, S2 chỉ khác phần §2.2; DB rỗng, DB cũ có `emergency_occupies_seat = true`; `prisma migrate diff` không drift (EXCLUDE, constraint trigger khai trong SQL như EXCLUDE hiện có).

## 3. Đường ghi

### 3.1. API

| Route | Đổi |
| --- | --- |
| `PATCH /workspaces/{id}` | `emergencyAccount` thay cả object như hiện nay (gồm `expectedUpdatedAt` ở body như hiện có). Thêm `subscriptionLineId` tùy chọn: **vắng** ⟹ giữ dòng; **`null`** ⟹ bỏ chọn; **uuid** ⟹ chọn / đổi |
| `PUT /plans/{id}/workspace-profile` | Không thêm trường; qua cùng writer, "dòng vắng". Ba ca: (a) khai `occupiesSeat = true` ⟹ như hàng "vắng" §3.3; (b) gửi lại hồ sơ giống hệt ⟹ nhánh trả sớm hiện có, không đụng khoảng; (c) thiếu `emergencyAccount` (hợp đồng replace ⟹ `null`) ⟹ như "xóa tài khoản" |
| Đọc workspace | `emergencyAccount` (khác `null`) thêm `seatState`, `subscriptionLine` = { `id`, `subscriptionId`, `planId`, `planName`, `occupiedFrom`, `occupiedThrough` } hoặc `null`; `occupiedThrough` = ngày cuối còn giữ seat tính hết các đoạn nối tiếp, `null` khi đoạn cuối mở (IT thấy ngay khi chỗ giữ seat sẽ hết ở cuối kỳ); chọn khoảng: (1) phủ hôm nay; (2) còn hiệu lực bắt đầu sớm nhất sau hôm nay; (3) `null` |
| Danh sách workspace | Mảng cờ hiện có (cùng `ADMINS_BELOW_MINIMUM`, bộ lọc cờ) thêm `EMERGENCY_LINE_NOT_CHOSEN` và `EMERGENCY_HOLDER_NOT_WORKING` (có tài khoản khẩn cấp mà người giữ không còn là IT Admin đang làm việc, theo `PlanFactsService.workingAdminsAmong`). `WorkspaceViewService.contexts` hiện chỉ hỏi danh sách admin ⟹ thêm người giữ vào tập hỏi. Hai cờ có ở `WorkspaceFlag`, DTO, bộ lọc `WorkspaceFlagFilter` và truy vấn lọc; `WORKSPACE_FLAGS_MAX` 3 ⟹ **5** (năm cờ có thể cùng đúng) |

**Lỗi mới** (kiểm theo thứ tự, dừng ở lỗi đầu): (1) 422 `WORKSPACE.EMERGENCY_LINE_WITHOUT_SEAT` — `occupiesSeat = false` mà gửi uuid; (2) 404 `WORKSPACE.EMERGENCY_LINE_NOT_FOUND`; (3) 422 `WORKSPACE.EMERGENCY_LINE_NOT_SERVING` — không phải dòng phục vụ của workspace; (4) 409 `WORKSPACE.EMERGENCY_LINE_FULL` — H2, kiểm **từng đoạn** dưới khóa dòng bằng hàm DB `emergency_seat_line_fits(…, p_extra = 1)` (§2.2), gọi từ repo của nhóm trong cùng giao dịch, **trước** khi chèn; `workspace_emergency_seats_capacity` hoặc `workspace_emergency_seats_no_overlap` từ DB ⟹ cùng mã. OpenAPI: ba `seatState`, ba cách gửi `subscriptionLineId`, bốn mã; `openapi.json` sinh lại.

### 3.2. Tầng khóa

Tầng mới **7a** = `workspace_emergency_seats` `FOR UPDATE` (theo `id` tăng): sau `7` (`plans`) và `6c`, trước `7b`/`8`. Ghi vào bảng tầng của `docs/rules/database-business.md`, cùng các luật dưới đây.

**(L1) Tầng 5b dùng `FOR NO KEY UPDATE` ở mọi nơi khóa workspace:** `WorkspaceRepo.lock`, `WorkspaceRepo.reassignResponsible`, và khóa N5 `resolveAndLock` / `lockWorkspaces` (`workspace-for-subscription.service.ts`). Lý do: ghi kỳ kế giữ kỳ (6) rồi chèn kỳ / dòng / khoảng có FK tới `workspaces` (cần `KEY SHARE`); `FOR UPDATE` chặn `KEY SHARE` ⟹ vòng chờ. `FOR NO KEY UPDATE` vẫn loại trừ mọi bên khóa 5b khác. UPDATE đổi `normalized_name` (cột unique) nâng khóa tại câu UPDATE: writer khoảng chạy **trước** `repo.update`, nên lúc đó giao dịch đã giữ kỳ (6) và ghi kỳ kế đang chờ ở tầng 6 — không vòng.

**(L2) Ghi kỳ kế khóa người ở tầng 1 trước (`D22-19`, đóng backlog 147).** Lỗi hiện có: bàn giao IT Admin (`it-handover.service.ts:62`) và điều chuyển / nghỉ việc (`lockEmployeeForUpdate`) giữ `employees(E)` `FOR UPDATE` rồi chờ kỳ; ghi kỳ kế giữ kỳ rồi chèn `subscriptions` / `license_assignments` có FK tới chính `E` ⟹ `40P01`. Sửa ở **ba** điểm vào: `RenewalOutcomeService.record`, `RenewalRecordService.record`, `SubscriptionRenewalAutoService.handlePassedRenewalDay` (nhánh tự gia hạn), dùng chung một helper trong `licensing/subscription-renewal/`:

1. Đọc **không khóa**: kỳ (qua id hồ sơ hoặc id thuê bao); tập người = IT Admin phụ trách kỳ ∪ người giữ mọi quyền của kỳ **chưa kết thúc tại `min(hôm nay, nextPeriod.startDate)`** (ghi hồi tố vẫn mang sang quyền đã hết trước hôm nay) ∪ người ghi (bỏ nếu là hệ thống).
2. Khóa cả tập bằng **một** câu `SELECT id FROM employees WHERE id = ANY($1) ORDER BY id FOR KEY SHARE` (hàm mới ở `OrganizationReadApi`). `KEY SHARE` chỉ đụng `FOR UPDATE`, không cản cập nhật hồ sơ thường.
3. Khóa hồ sơ gia hạn (nếu có), rồi kỳ (6), như hiện nay.
4. Đọc lại tập người dưới khóa kỳ. Có người **ngoài** tập đã khóa ⟹ rollback, chạy lại cả giao dịch, tối đa 3 lần thử lại; hết lượt ⟹ `RenewalError('PERIOD_REFUSED', { reason: 'PERIOD_CHANGED' })` với route, và để lượt quét sau làm lại với job tự động.

Không đổi khóa của bàn giao sang `FOR NO KEY UPDATE`: khi đó câu đổi người phụ trách bỏ sót kỳ kế vừa chèn, kỳ kế còn gắn người cũ.

**(L3) Dòng trước gói:** `recordNext` khóa **mọi** dòng của kỳ cũ (một câu `lockMany`, theo id) ngay sau khi giữ kỳ và **trước** `lockPlansOfPeriod`; `lockForChange` khi đổi `workspaceId` khóa mọi dòng của kỳ trước khi khóa gói. Nhờ đó hai luồng theo đúng 6 → 6c → 7 → 7a, không cần ngoại lệ trong quy tắc.

**(L4) Nhiều kỳ: luồng cấp quyền và luồng PATCH / PUT khóa cả tập theo `id`, trong một câu, trước dòng / gói / INSERT** (vòng thu hồi giữ cách khóa từng quyền hiện có, xem §12 bản 0.9). Giữ thứ tự `ORDER BY id` hiện có của tầng 6 — vòng thu hồi nhiều quyền cũng giữ khóa theo `(subscriptionId, assignmentId)` (`src/core/seat-lock-order.ts`), nên không đổi sang thứ tự theo ngày. Chỗ phải sửa là **cấp quyền K2 khi kỳ kế đã ghi**: hiện giữ `S`, rồi mới chạm `S'` (chèn quyền mang sang, hoặc `lockSeatTarget(S')` khi mua thêm). Trên `dev` 22/12, `carryToNextPeriod` chỉ được `AssignmentService.createFromRequest` gọi (`assignment.service.ts:308`), tức cấp theo Request cá nhân và từng dòng Request nhóm. Cấp theo vai chèn thẳng, không mang sang; đổi gói tại chỗ bị từ chối khi kỳ kế đã ghi (`NEXT_PERIOD_RECORDED`). Luật mới cho mọi luồng gọi hàm này:
  1. đọc không khóa `S` và các kỳ kế đã ghi mà quyền sẽ mang sang;
  2. khóa cả tập bằng một câu `ORDER BY id FOR UPDATE` (hàm nhiều kỳ sẵn có ở `subscription-line.repo.ts:228`), ở `ProvisioningGrantWriter.write`, ngay sau khi có `subscriptionId` và **trước** `lockGrantTarget` (đặt trong `AssignmentService` là quá muộn: `createFromRequest` chạy sau `lockGrantTarget` và `reserveSeat`); các lần `lockSeatTarget` sau đó chỉ lấy lại khóa đã giữ;
  3. đọc lại liên kết kỳ kế dưới khóa; tập đổi ⟹ rollback, chạy lại cả giao dịch, tối đa 3 lần, hết lượt ⟹ lỗi tạm thời hiện có của luồng.

  Thuê bao chưa có kỳ kế ⟹ tập một phần tử, hành vi như cũ. **Ngoài phạm vi gói (backlog 150):** luồng cấp và luồng mở thu hồi chèn tác vụ có FK tới IT Admin phụ trách trong lúc giữ kỳ, còn bàn giao giữ người đó `FOR UPDATE` rồi chờ kỳ ⟹ có thể `40P01`. Lỗi này có sẵn trên `dev`, không liên quan khoảng chiếm seat; `D22-19` chỉ gộp phần ghi kỳ kế. Coder liệt kê mọi nơi gọi `carryToNextPeriod` trong PROGRESS; có nơi không thể khóa trước ⟹ GAP, dừng.

| Luồng | Dãy khóa |
| --- | --- |
| PATCH / PUT (writer §3.3) | 1 (người giữ `FOR SHARE`) → 5b → 6 **mọi kỳ của chuỗi** chứa dòng cũ và dòng được chọn (một câu, theo `id`) → 6c các dòng liên quan trong chuỗi (một câu, theo id) → 7a khoảng của workspace → ghi khoảng → `repo.update` |
| Ghi kỳ kế | 1 (L2) → hồ sơ gia hạn → 6 kỳ cũ → 6c mọi dòng (L3) → 7 → 7a khoảng của các dòng cũ → rút ngắn → chèn |
| Đóng dòng (`closeLines` lý do `ENDED`, `REMOVED`) | 6c (đã có) → 7a |
| Đổi workspace (`changeIn`) | 5b cũ + mới (N5) → 6 → 6c (L3) → 7 → UPDATE kỳ → 7a khoảng của các dòng kỳ |
| Cấp quyền K2 có kỳ kế (L4) | tầng trước 6 như hiện nay → 6 `S` và các kỳ kế (một câu, theo `id`) → 6c dòng của `S` → 7 → 8 → 6c dòng của `S'` (đã giữ kỳ `S'` nên không ai tranh) → chèn quyền mang sang |
| INSERT khoảng bằng SQL tay | guard khóa dòng (6c) → FK workspace `KEY SHARE` |

Kỳ cuối của chuỗi đã khóa thì không ai ghi thêm kỳ kế được, vì `recordNext` cần khóa chính kỳ đó. Mỗi lịch song song ở VD-27…27d, VD-34d, VD-37, VD-38 chạy hai connection có barrier, **cả hai thứ tự**, và kiểm **dữ liệu sau commit**, không chỉ kiểm không `40P01`.

### 3.3. Writer

Lớp `EmergencySeatWriter` (`catalog/workspace/emergency-seat/emergency-seat-writer.service.ts`), gọi trong `updateInTx` sau `assertWithinLimits`, trước `repo.update`.

**Bước chung:**

1. Đọc không khóa: các khoảng còn hiệu lực của workspace, dòng được chọn, chuỗi kỳ của các dòng đó.
2. Khóa theo §3.2, đọc lại chuỗi. Có kỳ kế **chưa khóa** ⟹ ném lỗi nội bộ `EmergencySeatChainMovedError`; hai điểm mở giao dịch (`WorkspaceService.update` và luồng `PUT /plans/{id}/workspace-profile`) chạy lại cả giao dịch, tối đa 3 lần (mẫu `retryOnSubscriptionMove`), hết lượt ⟹ `WorkspaceStaleError` hiện có.
3. Kết thúc trước, mở sau, theo bảng chuyển trạng thái.

**Kết thúc khoảng** (mọi nơi): với **mọi** khoảng còn hiệu lực của workspace (gồm các đoạn ở kỳ kế): khoảng **mở** ⟹ `valid_until = max(valid_from, mốc)`, `end_reason` mới, `ended_at = now()`; khoảng **đã có `valid_until`** lớn hơn mốc ⟹ chỉ rút ngắn `valid_until = max(valid_from, mốc)`, **giữ** `end_reason`, `ended_at`. Mốc writer = hôm nay. Khoảng bắt đầu sau hôm nay ⟹ thành rỗng.

**Mở chỗ giữ seat** trên dòng `L`, bắt đầu `f = hôm nay` (`D22-17`). Lặp:

Kỳ kế của `L` **đã bắt đầu** (`s ≤ hôm nay`, đọc dưới khóa) ⟹ 422 `WORKSPACE.EMERGENCY_LINE_NOT_SERVING`, không ghi gì, kể cả khi `closed_on` của `L` bị chặn ở ngày mở sổ nên phép kiểm theo ngày vẫn thấy dòng phục vụ.

Gọi `e` = ngày sau ngày đóng dòng: `closed_on + 1`, hoặc `NULL` khi dòng chưa đóng. **Không** xét `end_date` của kỳ: khi kỳ kế bắt đầu muộn hơn ngày sau `end_date`, quyền thường vẫn nằm ở kỳ cũ tới `s` rồi sang kỳ kế (`AssignmentCarryRepo.carry`), và khoảng đi đúng như quyền thường (`D22-17`). Nhờ vậy chọn dòng trước hay sau khi ghi kỳ kế cho cùng kết quả với §5.1. Ghi kỳ kế đóng dòng cũ ở `s − 1` nên khi đó `e = s`; `e < s` chỉ xảy ra khi dòng đã đóng từ trước. Kỳ kế *tiếp được* khi `ACTIVE`, bắt đầu ngày `s`, và có dòng `L'` cùng gói, **thuộc cùng workspace**, phục vụ ở ngày `s` (`isLineServingOn(s)`).

| Kỳ của `L` | Chèn | Tiếp |
| --- | --- | --- |
| có kỳ kế tiếp được (`s > f`), và `e` là `NULL` hoặc `e ≥ s` | `[f, s)` trên `L`, `MOVED_TO_NEXT_PERIOD`, `ended_at = now()` | `L = L'`, `f = s` |
| có kỳ kế nhưng không tiếp được, và `e` là `NULL` hoặc `e ≥ s` | `[f, s)`, `NO_NEXT_LINE`, `ended_at = now()` | dừng |
| `e` khác `NULL` (không kỳ kế, hoặc `e < s`) | `[f, e)`, `LINE_CLOSED`, `ended_at = now()` | dừng |
| không kỳ kế, `e` là `NULL` | `[f, NULL)` | dừng |

Kiểm sức chứa **mọi** đoạn trước khi chèn đoạn đầu tiên; một đoạn thiếu ⟹ 409, rollback toàn bộ. Không gửi thông báo cho đoạn hữu hạn do chính người ghi vừa tạo: phản hồi có `occupiedThrough`.

| Trước | Gửi | Việc |
| --- | --- | --- |
| `NOT_OCCUPYING` / `LINE_NOT_CHOSEN` | `occupiesSeat = true`, uuid | kiểm lỗi §3.1; mở từ hôm nay |
| `NOT_OCCUPYING` / `LINE_NOT_CHOSEN` | `occupiesSeat = true`, vắng / `null` | không ghi khoảng |
| `LINE_NOT_CHOSEN` | `occupiesSeat = false` / `emergencyAccount = null` | không ghi khoảng |
| `OCCUPYING` `L` | `occupiesSeat = true`, vắng / `L` | giữ (đổi `identity`, `holderEmployeeId`, `lastReviewedOn` không kết thúc) |
| `OCCUPYING` `L` | `occupiesSeat = true`, `L'` | kết thúc `LINE_CHANGED`, mở `L'` từ hôm nay |
| `OCCUPYING` | `occupiesSeat = true`, `null` | kết thúc `TURNED_OFF` |
| `OCCUPYING` | `occupiesSeat = false` | kết thúc `TURNED_OFF` |
| `OCCUPYING` | `emergencyAccount = null` | kết thúc `ACCOUNT_REMOVED` |

`L` trong cột "Trước" là dòng của khoảng mà view đang trả (§3.1).

Audit: `WORKSPACE.UPDATED` thêm `emergencySeatLineId` vào `before`/`after`; hệ thống chuyển / kết thúc (§5) ghi `WORKSPACE.EMERGENCY_SEAT_CHANGED` `{ fromLineId, toLineId, endReason, onDate }` (danh mục hành động + chữ "Hệ thống chuyển / kết thúc seat của tài khoản quản trị khẩn cấp").

## 4. Nơi đọc sức chứa

Facade: thêm vào `CatalogApi` (`catalog/public/catalog.api.ts` — thư mục `public` đã đủ 25 tệp, không tạo tệp mới), ủy quyền cho service trong `catalog/workspace/emergency-seat/`:

- `emergencySeatsOn(subscriptionIds, day, tx?)` — số khoảng phủ ngày `day` mỗi cặp (thuê bao, gói);
- `emergencySeatsNotEnded(subscriptionIds, day, tx?)` — số khoảng còn hiệu lực tại `day` (gồm khoảng bắt đầu sau `day`) mỗi cặp;
- `emergencySeatsToCarry(subscriptionIds, tx?)` (đổi tên từ `emergencySeatsOpen`) — số khoảng **mở** cộng số khoảng **nối lại được** (§5.4-B) mỗi cặp, dùng cho T6; đoạn hữu hạn khác không tính;
- `emergencySeatIntervals(subscriptionIds | 'ALL', from, untilExclusive, tx?)` — các khoảng không rỗng giao `[from, untilExclusive)`, kèm `subscriptionLineId`, `subscriptionId`, `planId`.

Ba hàm đếm nhận id thuê bao, không nhận cặp: cặp chỉ có khoảng, chưa có quyền nào, vẫn phải có trong kết quả.

**Nhóm A — cộng khoảng, đúng ngữ nghĩa đếm của từng nơi:**

| Mã | Nơi | Ngữ nghĩa đếm hiện có ⟹ cộng | VD |
| --- | --- | --- | --- |
| T1a | `AssignmentSeatOccupancy.occupiedBySubscription` (`countHolding`) | chưa kết thúc ⟹ `emergencySeatsNotEnded` | VD-19 |
| T1b | `AssignmentSeatOccupancy.occupiedBySubscriptionPlans` (ra `assignedToday` của dòng) | đúng ngày hỏi ⟹ `emergencySeatsOn(day)` | VD-19 |
| T1 | `seatsOfSubscriptions`, `seatsAndPlansOfSubscriptions` (qua T2) | như T2 | VD-1(c) |
| T2 | `SharedPoolCapacityRepo` `occupancyOf*`, `occupancyWithPlansOfMany`, `occupancyOfPlan*` | **đỉnh từ hôm nay**: SQL thêm ngày từ `emergency_seat_start_days(...)` vào CTE `days` và cộng `emergency_seats_on(s, p, d)` vào đếm từng ngày — đỉnh tổng, không cộng hai đỉnh; phần "hôm nay theo cặp" cộng `emergency_seats_on(s, p, today)`; tập cặp là **hợp** của cặp có quyền và cặp có khoảng; đỉnh của cả thuê bao cộng mọi gói **cùng ngày** rồi mới lấy lớn nhất; `in_revocation` không cộng | VD-1(b), VD-28 |
| T3 | `AssignmentRepo.countOccupying` ⟹ `/seat-usage` (`seat-usage-occupancy.service.ts`) | theo `asOf` ⟹ `emergencySeatsOn(asOf)` | VD-1(a) |
| T6 | Nơi gọi `seatsNeededFactsByPlan` (`renewal-seats-needed.service.ts`, `subscription-renewal-lines-facts.service.ts`) | `heldPastRenewal` cộng `emergencySeatsToCarry`; gói chỉ có khoảng cũng có trong kết quả; kỳ không có dòng không đổi; khi hủy / bỏ dòng theo §5.4-A | VD-19b, VD-40, VD-41(g) |
| T7 | `assertCarryCapacity`, `assertPerLineCarryCapacity` | §5.1 | VD-14 |
| T9 | `shared-pool-line.policy` `countHeldOnDay`, `trailingVacantDays`; `vacancyOf` | khoảng vào `held` (§7) | VD-10 |
| T11 | `seat-baseline-rows.policy.ts` `occupiedOn` | `emergencySeatsOn` | VD-25 |
| BL | `budgets/cycle/baseline.service.ts` `poolRowOf`, `sharedPoolLineOf` | §5.4-E | VD-44 |
| KPI-4 | `kpi-missed-adjustment.service.ts` (`idleToday = seatsToday − heldToday`) | service ghép khoảng theo kỳ / gói vào `held` | VD-29 |

`T4` `countSeatsOfSubscriptions`: không có bên gọi tại mốc ⟹ không đổi; có bên gọi mới sau rebase ⟹ GAP.

**Nhóm B — không đổi** (khoảng không nằm trong `license_assignments`): `openHolderCount`, `openAssignmentsOfPlans`, `subscriptionsWithOpenSeats`, `countHoldingByHolder`, `getSeatsOfMonth` (T8, giữ cho quyền), seat-tháng phòng, `running-uncommitted`, GH-1, GH-4, My Software, Request tiếp tục / hoàn trả, thu hồi, ghost seat, `NO_ASSIGNMENT`. Hồi quy VD-20.

Nơi khác đếm seat _Trống_ `K2` theo `(subscription_id, plan_id)` không có trong bảng ⟹ GAP vùng nhạy cảm, dừng.

## 5. Ghi kỳ kế, đóng dòng, đổi workspace

### 5.1. Ghi kỳ kế — kể cả gia hạn tự động và ghi hồi tố

**Kiểm sức chứa theo từng ngày (trong catalog, sau khi biết dòng đích thật — `D22-18`):** licensing truyền vào `recordNextPeriod` thêm `carrySeats: { planId, from, untilExclusive | null }[]`, mỗi quyền sẽ mang sang một phần tử: `from` = ngày mang sang (§0); `untilExclusive` = `valid_until` khi lớn hơn `from`, còn lại `null` (đúng giá trị `AssignmentCarryRepo.carry` ghi). Trong `recordNext`, sau `createRenewedLines` (biết trạng thái kỳ kế, dòng đích, số lượng thật; dòng `quantity = 0` không tạo), với mỗi dòng đích **có khoảng sẽ chuyển sang**: tập ngày = `startDate` ∪ các `from` cùng gói ∪ `max(valid_from, startDate)` của khoảng; mỗi ngày `d`: `quyền(d) + khoảng(d) ≤ quantity`. Vi phạm ⟹ ném `EmergencySeatCarryRefusedError { planId, seatsInUse, quantity, emergencySeats }`, các số lấy **tại ngày vi phạm đầu tiên**. Licensing ánh xạ `EXCESS_NOT_REVOKED` HTTP 409 như hiện có, thêm `details.emergencySeats`. Gói không có dòng kỳ kế, kỳ kế `DRAFT` ⟹ không kiểm (khoảng kết thúc `NO_NEXT_LINE`). Dòng đích không có khoảng: chỉ kiểm của licensing (§5.3).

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
| `changeIn` | sau UPDATE kỳ | kết thúc khoảng của các dòng **kỳ bị chuyển** tại hôm nay (đoạn bắt đầu sau hôm nay thành rỗng), `WORKSPACE_CHANGED` + thông báo. Đoạn ở kỳ khác của chuỗi còn thuộc workspace cũ thì giữ; `occupiedThrough` cho thấy ngày hết |

### 5.3. Quyền đổi tại chỗ khi ghi kỳ kế hồi tố (`D22-23`, đóng backlog 144)

**Lỗi hiện có sau làn S:** `N.valid_from = 05/01`, `N.granted_on = 08/01`; ghi hồi tố kỳ kế từ 06/01. `carry` hạ `N.valid_until` xuống 06/01 < `granted_on` ⟹ vi phạm `license_assignments_switch_source_check`. Chỉ nới CHECK cũng không đủ: quyền mới của `N` từ 06/01 sẽ chồng ngày với quyền mang sang của nguồn `L` `[06/01, 08/01)` (cùng người, cùng tài khoản).

**Luật:** mỗi quyền sang kỳ kế từ **ngày mang sang** (§0).

- `HeldSeat` / `notEndedBy` thêm `switchSourceAssignmentId`, `grantedOn`; hàm thuần `carryStartOf(seat, startDate)` trong `assignment.policy.ts`. `seatsToCarry` thêm điều kiện: `validUntil` `null` hoặc lớn hơn `carryStartOf` (quyền đã kết thúc đúng ngày cấp thì ở lại kỳ cũ), và so `expectedEndDate` với `carryStartOf` thay cho `startDate` (CHECK của `license_assignments` đòi ngày hết dự kiến không trước `valid_from` mới).
- `AssignmentCarryRepo.carry`: trong cả hai câu, thay `startDate` bằng `GREATEST(startDate, granted_on)` với hàng có `switch_source_assignment_id` khác `NULL`; hàng khác giữ `startDate`. Mốc cắt `valid_until` của `N` ở kỳ cũ, `valid_from` của bản mang sang và mốc so `expectedEndDate` **đều** là `carryStartOf` (`granted_on` khi cấp sau `startDate`; `startDate` khi cấp trước đó).
- `N` còn đang chờ (`granted_on IS NULL`): ngày mang sang = `startDate`, đi qua các kiểm theo đúng thứ tự: (1) sức chứa của **quyền** ở licensing (`EXCESS_NOT_REVOKED`), (2) tác vụ mở (`SEATS_HAVE_OPEN_TASKS`), (3) sức chứa gồm khoảng khẩn cấp ở catalog (§5.1). Ca chỉ thiếu seat khi cộng thêm khoảng ⟹ dừng ở (2); quyền chỉ được xét ở (1), (2) khi còn trong tập sau `seatsToCarry` và `carriedPast`; khi đó không tới bước chèn vì tác vụ cấp của nó còn mở. `N.valid_from = startDate` nằm ngoài tập mang sang như hiện nay.
- `assertCarryCapacity` và `assertPerLineCarryCapacity` đếm **đỉnh theo ngày** từ các `[from, untilExclusive)` của `carrySeats` (tập ngày `startDate` ∪ các `from`), thay cho đếm số phần tử. Không có `N` ⟹ mọi `from = startDate` ⟹ kết quả như cũ.
- Tiền, với `N` đã cấp và mang sang: bản ở kỳ cũ tính `[granted_on, carryStartOf)`, bản ở kỳ kế tính từ `carryStartOf`. Cấp sau `startDate` ⟹ hai mốc trùng nhau, kỳ cũ 0 seat-ngày. `L` mang sang chỉ khi còn hiệu lực tại `startDate`, tính `[startDate, granted_on)`.

Không đổi: quyền cấp muộn thường (không phải đổi tại chỗ) và quyền bắt đầu từ `startDate` trở đi — hai điểm riêng của luồng gia hạn hồi tố, ghi backlog 148, 149.

### 5.4. Lượt sửa R1 (23/12/2026)

Review mã `7f6e2b273` tìm ra các ca dưới đây. Mục này thắng §3–§5 khi khác nhau.

**A. Khoảng không chặn hủy hay bỏ dòng (`D23-10`).** Lỗi: thuê bao chỉ còn khoảng khẩn cấp ⟹ `target = 1` ⟹ hủy một bước nhận 409, bỏ dòng nhận 422, trái H6.

- *Nhu cầu khác* của một dòng = `heldPastRenewal` (chưa cộng khoảng) + `pendingContinuations` + `approvedAwaitingGrant`, **đọc lúc ghi**, không lấy từ bản mục tiêu đã khóa.
- **Hủy** (`cancelProblem`): cho khi tổng nhu cầu khác của các dòng = 0, `activeSeatsToday = 0`, `openRequests = 0`. Không xét `target`. `canCancel` ở API đọc theo cùng luật.
- **Dòng gửi `quantity = 0`** (`validateProposeLines`, nhánh trước hạn): chấp nhận khi nhu cầu khác của dòng = 0 **và** `need` của dòng (kể cả `need` đã khóa) ≤ số khoảng của dòng. Khi đó, trước khi tính `shortfall` và so số lượng, coi dòng có `need = 0`, `target = 0`; `shortfall` tính lại từ các `target` mới. Một bộ mục tiêu đã chỉnh này dùng ở **cả ba** chỗ: so số lượng, lưu quyết định, đòi bằng chứng mức tối thiểu; `validateProposeLines` nhận `minimumSeatsTotal` thay cho `shortfall` tính sẵn. Dòng lưu `recordedQuantity = 0`; bản mục tiêu đã khóa trước đó giữ nguyên, chưa khóa thì khóa 0 / 0. Dòng gửi số khác 0 ⟹ như hiện nay. Nhánh trễ hạn theo năm (`REDUCTION_AFTER_DEADLINE`) không đổi; dòng có `target` đã khóa bằng 0 giữ hành vi hiện nay. `nextPeriod.lines` vẫn phải nêu cả dòng 0 như hiện nay.
- Quyền kết thúc đúng ngày gia hạn không phải nhu cầu của kỳ kế (như hiện nay): bỏ dòng được, quyền ở lại dòng cũ tới hết ngày. Hủy vẫn đòi `activeSeatsToday = 0`.
- **Muốn giữ seat khẩn cấp thì vẫn gia hạn được**: `target` khi gia hạn vẫn cộng khoảng, nên thuê bao chỉ còn khoảng có thể ghi kỳ kế 1 seat. `suggestedChoice` không đổi. Tự gia hạn không đổi.
- Ghi xong, khoảng kết thúc theo §5.1, §5.2 (`LINE_CLOSED` khi hủy, `NO_NEXT_LINE` khi bỏ dòng) kèm thông báo.
- API: `seatsNeeded.emergencySeats` (số nguyên ≥ 0, phần đã nằm trong `heldPastRenewal`) ở phản hồi đọc số seat cần; `emergencySeats` ở từng dòng cạnh `need`; `details.emergencySeats` ở `CANCEL_NOT_ALLOWED`.

**B. Gia hạn trễ nối lại chỗ giữ seat (`D23-11`).** Lỗi: job đánh dấu hết hạn kết thúc khoảng `LINE_CLOSED`; IT ghi kỳ kế trễ thì quyền thường sang kỳ kế, khoảng thì mất.

- **Khoảng nối lại được** của dòng `L`, workspace `W` — đủ mọi điều kiện (truy theo id dòng; không xét kỳ đã có kỳ kế hay chưa, vì hàng kỳ kế đã được chèn trước khi chuyển khoảng):
  1. không rỗng, `end_reason = LINE_CLOSED`, `L.closed_reason = 'ENDED'`, `valid_until = L.closed_on + 1`;
  2. `L.workspace_id = W`;
  3. `W.emergency_occupies_seat = true` và `W.emergency_identity` khác `NULL`;
  4. `W` không có khoảng nào khác, **kể cả rỗng**, có `valid_from ≥ valid_until` của khoảng này **và** `created_at` sau `created_at` của khoảng này (khoảng rỗng còn lại từ một lựa chọn cũ hơn không tính; người quản lý đã chọn lại sau đó thì theo lựa chọn mới).

  Một truy vấn ở `EmergencySeatRepo` cho cả ghi kỳ kế, writer, `changeIn` và T6. Riêng T6 chỉ đếm khi kỳ của `L` **chưa có kỳ kế**: kỳ kế đã ghi mà bỏ dòng thì khoảng cũ không còn là nhu cầu.
- **Dấu bỏ chọn.** Sau khi hết hạn, workspace không còn khoảng nào để kết thúc, nên việc người quản lý bỏ chọn không để lại dấu và chỗ giữ seat cũ có thể sống lại. Vì vậy, khi `W` đang có khoảng nối lại được mà người dùng gửi `occupiesSeat = false`, xóa tài khoản (kể cả qua PUT hồ sơ) hoặc `subscriptionLineId = null`: writer chèn một khoảng **rỗng** trên chính dòng `L`, `valid_from = valid_until` = `valid_until` của khoảng cũ, `ended_at = now()`, lý do `ACCOUNT_REMOVED` khi xóa tài khoản, còn lại `TURNED_OFF`. Điều kiện 4 khi đó sai vĩnh viễn, kể cả khi bật lại cờ sau này. Khoảng rỗng không chiếm seat ở mọi nơi đếm. Dòng **vắng** trong request và cờ vẫn bật ⟹ không ghi dấu; tắt cờ hoặc xóa tài khoản thì luôn ghi, dù dòng vắng. Đã có dấu ⟹ không còn khoảng nối lại được nên không ghi lần hai. `changeIn` cũng ghi dấu (`WORKSPACE_CHANGED`) cho khoảng nối lại được của các dòng bị chuyển, **trước** khi cập nhật workspace của kỳ: chuyển đi rồi chuyển về không nối lại. Chọn dòng khác ⟹ khoảng mới tự làm dấu.
- **Ghi kỳ kế** (§5.1): đọc tập khoảng nối lại được **trước** khi rút ngắn hay chèn gì, gộp theo `id` với tập ở §5.1 bước 1 (một khoảng có thể thuộc cả hai khi `startDate` < `valid_until`; khi đó xử lý theo mục này). Nó đi như khoảng **mở**: vào phép kiểm sức chứa từ `max(valid_from, startDate)`; có dòng kỳ kế `ACTIVE` cùng gói ⟹ rút khoảng cũ trước, rồi chèn khoảng **mở** từ ngày đó trên dòng kỳ kế (`valid_until`, `end_reason`, `ended_at` đều `NULL`, không chép từ khoảng cũ). Khoảng cũ: `valid_until > startDate` thì rút về `startDate`; còn lại không đổi; **giữ** `LINE_CLOSED` và `ended_at`. Audit `WORKSPACE.EMERGENCY_SEAT_CHANGED` ghi `MOVED_TO_NEXT_PERIOD`, `fromLineId`, `toLineId`; không thông báo. Kỳ kế `DRAFT` hoặc không có dòng cùng gói ⟹ không làm gì thêm, không thông báo lần hai.
- Kỳ kế bắt đầu sau `valid_until` (ví dụ hết 31/12, kỳ kế từ 02/01) ⟹ mở từ `startDate`; ngày ở giữa không giữ seat.
- Thiếu seat ⟹ `EXCESS_NOT_REVOKED` như H5; người quản lý tắt chiếm seat rồi ghi lại được, vì điều kiện 3 không còn đúng.
- **Khóa:** writer (§3.3 bước 1, 2) thêm kỳ và dòng của khoảng nối lại được vào **tập khóa** ở tầng 6 và 6c (cùng câu, theo `id`), rồi đọc lại tập đó dưới khóa; ngoài dấu bỏ chọn, không ghi gì lên chúng. Ghi kỳ kế đọc cờ của `W` và các khoảng **sau khi** đã giữ kỳ cũ. Nhờ vậy hai luồng luôn xếp hàng ở kỳ đó; không thêm khóa workspace vào luồng ghi kỳ kế (thứ tự 5b → 6 giữ nguyên). Writer chờ xong thấy kỳ kế mới ⟹ `EmergencySeatChainMovedError`, chạy lại như §3.3.

**C. Khoảng của workspace cũ khi ghi kỳ kế (sửa lỗi 500).** Khoảng có `workspace_id` khác `workspace_id` **hiện tại của dòng cũ** (thuê bao đã đổi workspace) được tách ra **trước** mọi nhánh khác, kể cả kỳ kế `DRAFT` hoặc dòng bị bỏ. `changeIn` đã kết thúc nó nên nó luôn hữu hạn: chỉ rút ngắn về `max(valid_from, startDate)`, giữ `end_reason`, `ended_at`; **không** chèn sang dòng kỳ kế, **không** tính vào kiểm sức chứa, không thông báo. Seat-ngày từ `startDate` trở đi về phần trống của dòng kỳ kế; tổng `idle + emergencySeat` không đổi.

**D. Chi tiết điều chuyển đọc theo chuỗi gia hạn (bổ sung GAP-4).** `TransferOldRightsService.of` lấy chuỗi `RENEWAL_CARRY` của từng quyền trong ảnh chụp bằng `LicensingApi.renewalCarryChainsOf`, như `transfer-revocation` và `transfer-closure`. Trạng thái của quyền: có mắt xích chưa kết thúc đang có tác vụ thu hồi mở ⟹ `REVOKING` kèm `taskId`, `status` của tác vụ đó, **kể cả** mắt xích chưa tới ngày bắt đầu; không có tác vụ mà còn mắt xích giữ hôm nay ⟹ `HELD`; còn lại `ENDED`. Dùng dữ liệu `listPersonalSeatsOf` đang đọc (đã gồm quyền chưa tới ngày bắt đầu và tác vụ thu hồi của nó); "giữ hôm nay" là đã bắt đầu và chưa kết thúc. Nhiều mắt xích có tác vụ ⟹ lấy mắt xích bắt đầu muộn nhất. `renewalCarryChainsOf` nhận `tx` tùy chọn để đường chỉ đọc gọi được. Hồ sơ đã đóng và hồ sơ không có ảnh chụp giữ hành vi hiện nay. `assignmentId` trả về vẫn là quyền trong ảnh chụp. Số câu lệnh cố định, không theo số quyền.

**E. Số liệu nền ngân sách năm (`D23-12`).** `GET` baseline, dòng `sharedPoolUnallocated`:

- Đếm khoảng bằng `CatalogApi.emergencySeatsOn(ids, today)`, cùng ngày với quyền. `seatsIdle` của gói = `max(0, mua − quyền − khoảng)`. `seatsEmergency` = `max(0, mua − quyền) − seatsIdle`. Gói có một trong hai số lớn hơn 0 thì có hàng, kể cả khi `seatsIdle = 0`.
- Thêm vào từng hàng và vào tổng: `seatsEmergency` (số nguyên), `emergencyAnnualCost` (tiền; ở hàng là `null` khi không biết giá). Tổng `seatsEmergency` bỏ kỳ có kỳ kế đã ghi, như `seatsIdle` hiện nay. Tổng `emergencyAnnualCost` cộng cùng tập hàng, cùng số tháng với `estimatedAnnualCost`, chỉ cộng phần biết giá; phần thiếu giá báo qua `hasUnknownCost`.
- `estimatedAnnualCost` **vẫn gồm cả hai** (seat trống + seat khẩn cấp), bằng đúng số khi chưa có khoảng: Finance đọc số này để đặt dự phòng kho. `seatsAssigned` chỉ đếm quyền. Mô tả OpenAPI nói rõ `emergencyAnnualCost` là phần nằm trong `estimatedAnnualCost`.
- `K4` không có khoảng nên không đổi. Số của từng phòng không đổi.

**F. Gửi lại đúng dòng đang giữ.** Writer kiểm "giữ dòng" (§3.3, hàng `OCCUPYING L` gửi `L`) **trước** phép kiểm dòng phục vụ; "dòng đang giữ" là dòng đọc lại dưới khóa. Kỳ đã qua ngày hết mà chưa ai ghi kết quả thì đổi `identity`, `holderEmployeeId` kèm `subscriptionLineId` cũ vẫn 200.

**G. Tài liệu.** `docs/rules/database-business.md`: viết lại hàng `7a` và đoạn luật bằng tiếng Việt có dấu (UTF-8), đủ L1, L2, L3, L4 và phần khóa ở mục B. Sửa chú thích còn ghi `FOR UPDATE` cho tầng 5b ở `workspace-responsible.service.ts`, `workspace-admins.service.ts`. `src/modules/catalog/README.md`: đưa đoạn mô tả bảng khoảng ra khỏi mục "Test". Mô tả lỗi 409 `EMERGENCY_LINE_FULL` ở OpenAPI thêm câu: thuê bao đếm theo số thành viên phải ghi tăng seat trước khi chọn dòng.

### 5.5. Lượt sửa R2 (24/12/2026)

Review mã `89bfe4d97` (`review/REVIEW-EMERGENCY-SEAT-R1-2026-12-24.md`). Mục này thắng §5.4 khi khác nhau.

**A. Quyền đã thu hồi xong nhưng còn hiệu lực (`D24-51`; thay câu về trạng thái ở §5.4-D).** Lỗi: IT hoàn tất thu hồi `K1` kiểu dùng tới hết kỳ đã trả tiền, hồ sơ chưa đóng vì còn quyền khác ⟹ chi tiết ghi `HELD`, không có tác vụ. Xét các mắt xích **chưa kết thúc** của chuỗi, theo đúng thứ tự:

1. có tác vụ thu hồi mở ⟹ `REVOKING`, `taskId`, `status` của tác vụ;
2. không có tác vụ mở, có tác vụ `COMPLETED` ⟹ `REVOKING`, `taskId`, `COMPLETED`;
3. không có hai loại trên, còn mắt xích giữ hôm nay ⟹ `HELD`, `revocation = null`;
4. còn lại ⟹ `ENDED`.

Nhiều mắt xích cùng loại ⟹ lấy mắt xích bắt đầu muộn nhất. Tác vụ `CLOSED_FAILED`, `CANCELLED` không tính, như hiện nay. Áp cho cả màn của chính nhân viên (`MyTransferService`).

**B. Hủy cả thuê bao khi số seat cần đã khóa (`D24-52`).** Lỗi: thuê bao cam kết tháng, hai dòng, job đã khóa `need = 3`, sau đó thu hồi hết ⟹ API trả `canCancel = true` nhưng ghi hủy nhận 422, và dạng header bị `LINES_REQUIRED` ⟹ không còn đường hủy.

- **Mọi** dòng gửi `quantity = 0` và nhu cầu khác đọc lúc ghi của **mọi** dòng = 0 ⟹ bỏ điều kiện `need` ≤ số khoảng, coi mọi dòng có `need = 0`, `target = 0`; rồi xét điều kiện hủy như §5.4-A (quyền hôm nay = 0, Request mở = 0).
- Bản mục tiêu đã khóa giữ nguyên, chỉ ghi `recorded_quantity = 0`. Không đòi bằng chứng mức tối thiểu.
- Chỉ bỏ một số dòng ⟹ như §5.4-A. Nhánh trễ hạn theo năm không đổi.
- VD-40(i) làm rõ: ca này có `L2` còn seat, không phải mọi dòng bằng 0. Test unit hiện chỉ có một dòng ⟹ thêm `L2`.

**C. Hủy bằng header lưu cùng số với hủy bằng dòng.** Chưa khóa ⟹ khóa 0 / 0 ở cả hai dạng. Nay dạng header khóa 1 / 1 khi chỉ còn khoảng, làm `KPI-4` của kỳ kế lệch một seat nếu hãng từ chối hủy.

**D. Duyệt GAP-7, GAP-8 (`D24-53`)** thành luật: hủy ở nhánh trễ hạn theo năm qua kiểm sàn rồi vẫn xét điều kiện hủy; lựa chọn khác `CANCEL` mà mọi dòng bằng 0 ⟹ 422 `QUANTITY_INVALID`, không lưu gì.

**E. Bỏ nhánh chết:** phạm vi `{ subscriptionIds }` của `EmergencySeatRepo.resumableSeats` không nơi nào gọi.

## 6. Thông báo và cảnh báo vai trò

- **Thông báo** `WORKSPACE_EMERGENCY_SEAT_ENDED`: đăng ký kiểu ở `notifications.types.ts`, dữ liệu inbox (`inbox.policy.ts`), chữ tiếng Việt (tên ứng dụng, gói, ngày kết thúc, lý do; dùng "seat"). Người nhận: IT Admin phụ trách workspace; `NULL` ⟹ không gửi (cờ danh sách vẫn hiện). Mỗi khoảng kết thúc một thông báo; khóa chống trùng = id khoảng.
- **Người giữ không còn làm việc (H9, `D22-24`)** — hai nơi:
  1. **Workspace:** cờ `EMERGENCY_HOLDER_NOT_WORKING` tính khi đọc (§3.1). Phủ cả nghỉ việc, bị chặn, mất vai; không cần sự kiện.
  2. **Hồ sơ nghỉ việc:** thêm `EMERGENCY_ACCOUNT_HOLDER` vào **cuối** `ROLE_FLAGS` (`personnel.types.ts`) và enum DB `OffboardingRoleFlag` (migration riêng chỉ `ALTER TYPE … ADD VALUE`). `RoleFacts` thêm `emergencyAccounts: number`, đọc trong `RoleDutiesService.rolesOf` và ánh xạ ở `flagsOf` (`> 0`), bằng hàm mới `CatalogApi.getEmergencyAccountsHeldBy(employeeIds, tx)` theo `workspaces.emergency_holder_employee_id` (không qua `workspace_admins`, không đổi `getWorkspaceDutiesOf`). `isHighPriority` và `workspacesLoseOwner` **không** đổi. Bộ lọc `roleFlag`, `roleFlags` của hồ sơ, DTO thông báo và `openapi.json` theo `ROLE_FLAGS` nên có thêm giá trị mới. Audit `OFFBOARDING_CASE.ROLE_HOLDER_FLAGGED` thêm `emergencyAccounts: [{ workspaceId, workspaceName }]`. Nhãn `notification-labels.types.ts` `roleFlag`: vi "người giữ tài khoản quản trị khẩn cấp", en "emergency admin account holder". `role-duties.listener.ts` chỉ chạy cho hồ sơ nghỉ việc (`RECORDED`, `DUE_CHANGED`, `LEFT`); **không** có sự kiện mất vai — ca đó do cờ workspace phủ.

## 7. Tiền kho (H10)

- Nguồn khoảng: `CatalogApi.emergencySeatIntervals` theo tháng (gồm cả `only` khi lọc một thuê bao); thuê bao chỉ có khoảng được thêm vào `candidateIds`. Ghép vào `HeldSeatInterval` (`emergencySeat: true`) theo `subscriptionLineId`; **không** đi qua `SeatOfMonth` / `getSeatsOfMonth`. `endedSeats` chỉ dùng quyền.
- Giá: `lineMonthPrice(line, prices)` (giá snapshot của tháng, cùng nguồn `roleRight`).
- `PoolPeriodMonthCost` thêm `emergencySeatSeatDays: bigint`, `emergencySeatMinor: bigint | null`:
  - khoảng nằm trong `held`, nên `idleSeatDays` và `idleCostMinor` giữ **nguyên công thức hiện có**;
  - `idleBase` = seat-ngày trống khi **bỏ** khoảng khỏi `held` (cùng phép chặn 0); `emergencySeatSeatDays = idleBase − idleSeatDays`;
  - `emergencySeatMinor = roundHalfAway(idleBase × giá, số ngày) − idleCostMinor`. Tổng hai khoản bằng đúng tiền trống khi chưa có khoảng, không lệch do làm tròn; `idleCostByLabel` không phải sửa vì vẫn chia đúng `idleCostMinor`;
  - cờ `NO_PRICE` / `NO_QUANTITY` ⟹ `emergencySeatMinor = null`.
- Gộp nhiều dòng (`evaluatePeriodCosts`): một dòng `null` ⟹ cả thuê bao `null`, đúng mẫu `roleRightMinor`; `unallocatedMinorOf` coi `null` là 0.
- `unallocatedMinorOf` cộng `emergencySeatMinor`.
- Tổng năm: `emergencySeatMinor` đi xuyên suốt `yearFigures` cả nhánh `only` và nhánh toàn tổ chức, vào `unallocatedMinor` của năm, mapper `budget-table-view.service.ts` và test tổng năm (VD-10d).
- DTO: `sharedPoolLinesSummarySchema` thêm `emergencySeat` cùng kiểu `roleRight` (`{ amount: string, currency: string }`, bắt buộc, `"0"` khi không có); đặt ngay trong `budget.dto.ts`, một dòng `emergencySeat: moneyView` cạnh `roleRight`. Không tạo DTO ở `shared-pool-line`: `shared-pool-line` đã import `budget`, chiều ngược lại tạo vòng capability. Map ở `budget-table-view.service.ts`. Thêm trường ⟹ ghi trong mô tả PR cho FE.

## 8. Migration dữ liệu, recovery, gate, seed

- Dữ liệu cũ không chèn khoảng (H7).
- Recovery: **hai** dạng dữ liệu ở `recovery-target.policy.ts` `DATA_REPRESENTATIONS`, probe trong `migration-preflight.repo.ts`, tên có trong label `data-reads` của `Dockerfile`:
  - `workspace-emergency-seat` — có hàng trong `workspace_emergency_seats`; bảng chưa có ⟹ 0.
  - `offboarding-role-flag-emergency-account-holder` — hồ sơ có `EMERGENCY_ACCOUNT_HOLDER` trong `offboarding_cases.role_flags`; so dạng text (`role_flags::text[]`) để chạy được trên DB chưa có giá trị enum; cột chưa có ⟹ 0. Cần riêng dạng này vì vai được ghi cả khi workspace chưa chọn dòng (`LINE_NOT_CHOSEN`), lúc đó bảng khoảng rỗng mà image cũ vẫn không đọc được hồ sơ.
- Gate: model owner `catalog` (`PRISMA_MODEL_OWNER`); thư mục mới `catalog/workspace/emergency-seat/`; `max-lines` 500, hàm ≤ 60 dòng.
- Seed `shared-demo-v5` (`D21-11`, `D22-20`, `D22-22`). Số dưới đã đo bằng bản seed thử trên `657c21167` (chưa có phần khoảng khẩn cấp). Tích hợp gói `seed-vps-timing-2026-12-22` **trước** E7: giữ mức sàn `annualCeiling = 150000000` và ca chèn job nền của gói đó, cập nhật `EXPECTED_COUNTS` theo bảng này, rồi kiểm lại VD-3 và VD-12 của `seed-rerun`; chạy thật ra khác ⟹ GAP (c), không tự đổi:

| Phần | Trước | Sau |
| --- | --- | --- |
| Phòng | 4 (ENG, DES, FIN, ITO không trưởng) | thêm `HCN` "Phòng Hành chính - Nhân sự", `head: null`, IT phụ trách `NV-ITA2`, `CC-HCN`; ITO `head: 'NV-ITOH'` |
| Người | 25 | 28: `NV-ITOH` (ITO, `MANAGER`, "Trưởng phòng Công nghệ thông tin"), `NV-HCN1`, `NV-HCN2` (HCN, `EMPLOYEE`); email giả, có `jobTitle`, ngày vào làm không quá 3 người một ngày (VD-11 của `seed-rerun`); `NV-HCN1`, `NV-HCN2` vào làm từ 200 ngày trước trở lên, sớm hơn mốc đầu cửa sổ usage 120 ngày |
| `seed-rerun` | `departments` 5, `activeDepartments` 4, `employees` 26, Request đơn `COMPLETED` 13 | 6, 5, 29, 15 |
| `seed-rerun`, số kéo theo | `overrides` 13; `seatStates` `NO_DATA` 4, `EXCLUDED` 26; `purchaseInvoices` `CONFIRMED` 8, `invoicesWithSnapshot` 8 | 15 (R58: `NV-ITA1` đang giữ Microsoft 365 nên hai lần duyệt đều kèm xác nhận đối chiếu); 2, 28 (hai seat Google của admin thành seat cấp trong ngày); 9 và 9 (hóa đơn dưới đây) |
| Hóa đơn lịch sử | `historicalInvoiceSpecs`: GitHub tháng −1, ChatGPT tháng −2 | thêm Google Workspace tháng −2, đủ số seat đã mua. Lý do: hai seat admin không còn trong seat nền nên seat trống các tháng đã qua tăng khoảng 3,3 triệu; thiếu hóa đơn này thì VD-3 của `seed-rerun` đỏ (chênh 3.331.333, trần 1.349.850) |
| Dự phòng kho năm Y | `sharedPoolReserve` 32.000.000 | 34.000.000. Tiền seat trống lên 30.328.333; giữ 32 triệu thì tỷ lệ 94,8%, sát trần 95% của VD-12 nên seed ngày khác dễ đỏ; 34 triệu cho khoảng 89% |
| Fixture Request | `WAITING_CONTROLLED` 4, `PENDING` 3, `COMPLETED` 13; 24 người có tài khoản | 3, 4, 15; 27. Trong DB, R53 vẫn đếm ở `CANCELLED` |
| R07, R08 | `NV-ITA1`, `NV-ITA2` · `claude-team-standard` | `NV-HCN1`, `NV-HCN2`, cùng gói; lý do viết lại theo việc hành chính |
| R09 | `NV-ITA3` · `claude-team-premium` | `NV-HCN1` · `canva-teams` (khác ứng dụng với R07 để không vướng GH-4). Cả ba vẫn `WAITING_CONTROLLED` |
| R53 (`NV-ITO1` · Jira) | `WAITING_CONTROLLED` trước điều chuyển | `PENDING` trước điều chuyển; vẫn đóng `SYSTEM_BENEFICIARY_TRANSFERRED` |
| Hai ca `WAITING_FOR_HEAD` (chốt 22/12, theo tinh thần `D22-22`) | `NV-ITA2` (ITO): seat nền Microsoft 365 chưa từng dùng (G3), Figma nghỉ 93 ngày (G4) | seat nền Microsoft 365 sang `NV-HCN1`, Figma sang `NV-HCN2`; hai dòng usage tương ứng (`m365` ngày trống, `figma` 93) đổi theo người. Số khuyến nghị theo trạng thái **không đổi**. `NV-ITA2` không còn hai seat này |
| Google Workspace (mua 10) | baseline `ITA3, ITA1, ITA2, CEO, ENG6`, trống 5 | baseline `ITA3, CEO, ENG6`, `freeAfterBaseline` 7 |
| Request admin mới `R58`, `R59` | — | `NV-ITA1`, `NV-ITA2` · `gws-business-standard`, `NV-ITOH` duyệt nhu cầu, `NV-CEO` duyệt chi, `NV-ITA3` cấp từ kho, `CC-ITO`, `termMonths: null` (hết 31/12/Y), `COMPLETED`; hoàn tất **trước** bước nghỉ việc của `NV-ITA3` |
| Khoảng khẩn cấp | — | sau khi có dòng, IT Admin phụ trách workspace `PATCH` chọn dòng `gws-business-standard`; workspace của `canva-teams` khai qua `PUT /plans/{id}/workspace-profile` không dòng ⟹ `LINE_NOT_CHOSEN`. Bước này chạy sau khi R58, R59 hoàn tất và trước khi `NV-ITA3` nghỉ. Khi `--continue`: tra workspace theo khóa fixture; `present` chỉ khi tài khoản khớp **và** (Google) dòng đang chiếm đúng là `gws-business-standard`, (Canva) `LINE_NOT_CHOSEN` |
| Cuối seed, dòng `gws-business-standard` | — | quyền 3 + 2 (G01) + 2 (R58, R59) − 1 (T03 của ITA3) = **6**, khoảng 1, trống **3**. `shared-demo-v5-seats.spec.ts`: `completed` 4, `held` 6, `free` 4, rồi kiểm riêng trống 3 sau khoảng |
| Ngân sách năm Y | ITO đi nhánh "từ baseline" vì không trưởng | mục `budgets` của ITO **không đổi**, tự đi nhánh `BM-10` (base do `baseFor` tính theo đèn `GREEN`, dự phòng 0 %). HCN thêm `{ base: '12000000', reserve 0 % }`, không `light`, đi nhánh "từ baseline"; hai seat nền tốn tối đa 9.756.000 một năm. `budgetLines` thêm khóa `HCN` (một dòng Microsoft 365, 1 seat, 313.000 × 12 tháng) vì gate đòi mỗi phòng có ngân sách đều có dòng. Trần do `currentYearCeilingFor` tự tính, không sửa tay. `budgetVersionsOfTheYear.APPROVED` 4 ⟹ 5 |
| Năm Y+1 | `SENT` 2, `DRAFT` 1, `CHANGES_REQUESTED` 1 (ITO); đề xuất `REVIEWED` 2, `SUBMITTED` 1 | 5 phiên bản: ITO `SENT`, HCN `CHANGES_REQUESTED` ⟹ `SENT` 3, `DRAFT` 1, `CHANGES_REQUESTED` 1; đề xuất `REVIEWED` 3, `SUBMITTED` 1. Cả năm phòng dùng `fromBaselineSeats`. Chi phí năm từ seat và đề xuất: ITO 54.636.000 ⟹ 44.880.000, đề xuất 49.368.000; HCN 9.756.000, đề xuất 10.732.000 |

  Tệp gate phải chạy lại và sửa theo bảng: `shared-demo-v5-organization/finance/requests/usage/seats.spec.ts`, `shared-demo-v5-mapping.spec.ts`, `vendor-files.spec.ts` (người có ngày trống là `mai.ta@` hoặc email đã đặt cho `NV-HCN1`), `budget-targets.spec.ts`, `budget.steps.spec.ts` (API giả thêm `cc-HCN`, ITO có trưởng), `seed-rerun.integration-spec.ts` (gồm hai VD "all 4 departments" ⟹ 5), `seed.integration-spec.ts` và `seed-calendar.integration-spec.ts` qua `test/support/seed-demo-v5-states.ts` (thêm R58, R59 `COMPLETED`; R53 vẫn `CANCELLED`), `test/flows/mf1-request-contract.flow-spec.ts` (dùng `NV-ITOH` có sẵn, không tự bổ nhiệm trưởng ITO nữa), `test/flows/mf5-rightsizing-no-head.flow-spec.ts` (đầu flow, `NV-SA` gọi `POST /departments/{ITO}/head-vacancies` từ hôm nay rồi giữ nguyên mọi kỳ vọng). `mf4-budget.flow-spec.ts` chạy được nguyên trạng, chỉ sửa câu chú thích "IT has no head". Lý do Request trong seed không được chứa các chữ gate cấm (`dự phòng`, `ngân sách`, `trưởng phòng`…, `scenario-path.spec.ts`); `endDatesBeforeTheFloor` `14 : 0` ⟹ `16 : 0`. Google Workspace không có nguồn usage trong fixture, giữ nguyên như vậy; sau seed kiểm lại oracle `NO_ASSIGNMENT` hiện có của `seed-rerun`. Cập nhật `README.md`, `DEMO-DATA-MAP.md`, `V4-V5-MAPPING.md`, chú thích đầu `organization.ts`. `seed:reset` rồi `--continue` trên cùng DB thoát mã `2`, không thêm bản ghi. Assert riêng theo khóa fixture: R58 và R59 đều có `expectedEndDate = 31/12/Y`.

## 9. Ví dụ nghiệp vụ (`VD-n`)

Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD; coder không đổi kỳ vọng. Mỗi ca chữ cái chạy trên fixture riêng (reset).

**Fixture chung:** năm `Y` cố định, đồng hồ đặt bằng helper ngày nghiệp vụ của test integration. Workspace `W` (IT Admin phụ trách `A`; người giữ tài khoản khẩn cấp `H`, IT Admin đang làm việc; `emergencyAccount` có `identity = "breakglass@co"`, `occupiesSeat = false`). Thuê bao `S` kỳ `ACTIVE` `TERM` 01/01/Y–31/12/Y, sổ số seat mở 01/01/Y; dòng `L1` gói `P1` (`K2`) mua **3**, giá tháng **310.000**; dòng `L2` gói `P2` (`K2`) mua 2; `L1` có 2 quyền `[01/01/Y, NULL)` của `E1`, `E2`. Hôm nay **10/01/Y** (tháng 31 ngày). **Biến thể một dòng `S1`:** như `S` nhưng chỉ có `L1`. **Ghi hồi tố** (VD-13b, 35, 36, 36b): qua `RenewalOutcomeService.record` với hồ sơ `DECIDED` dựng sẵn như VD-41(b) của SPEC-S, **không** có `lineTargets` đã ghi số (nếu có, `assertLineQuantitiesFit` chặn trước), người ghi là `A`, `nextPeriod.lines` nêu **mọi** dòng kèm giá. `outcome = DIFFERENT` luôn kèm một tệp bằng chứng. VD-15, 15c, 15d cũng dùng đường này, khoảng trên `L1` dựng sẵn. **Fixture ở E1/E2** ("sau VD-1") dựng bằng SQL: cờ `true` và khoảng trong cùng giao dịch. HTTP gửi đủ object `emergencyAccount` + `expectedUpdatedAt` (helper dựng payload). Mức: U, I (Postgres 17), H.

| VD | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- |
| VD-1 | fixture | `A` PATCH `occupiesSeat = true`, `subscriptionLineId = L1` | 200, khoảng `[10/01, NULL)` trên `L1`, `seatState = OCCUPYING`; (a) `/seat-usage` của `S`: mua 5, dùng 3, trống 2; view dòng `L1`: trống 0; (b) `freeSeatsOfPlans([P1]) = 0`; (c) `seatsOfSubscriptions([S]).occupied = 3` | I + H |
| VD-1b | `occupiesSeat = true`, `LINE_NOT_CHOSEN` (khai qua PUT) | PATCH `subscriptionLineId = L1` | như VD-1 | H |
| VD-2 | sau VD-1 | (a) cấp quyền `P1` thứ ba qua HTTP; (b) `INSERT` thẳng một quyền `P1` hợp lệ mọi điều kiện khác | (a) lỗi hết seat hiện có của luồng cấp; (b) `23514` `license_assignments_seat_capacity` | I + H |
| VD-3 | `L1` có 3 quyền; cờ `occupiesSeat = true` | (a) PATCH chọn `L1`; (b) `INSERT` thẳng khoảng `[10/01, NULL)` trên `L1` | (a) 409 `EMERGENCY_LINE_FULL`; (b) `23514` `workspace_emergency_seats_capacity` | I + H |
| VD-3b | `L1` 2 quyền; cờ hợp lệ | `INSERT` thẳng một khoảng | chèn được (`>` chứ không `>=`) | I |
| VD-4 | (a) dòng thuộc workspace `W2`; (b) `L1` `closed_on = 09/01`; (c) dòng của kỳ `DRAFT` của `W`; (d) dòng gói `K4` của `W`; (e) uuid không tồn tại; (f) `occupiesSeat = false` + `L1` | PATCH | (a)(b)(c)(d) 422 `EMERGENCY_LINE_NOT_SERVING`; (e) 404; (f) 422 `EMERGENCY_LINE_WITHOUT_SEAT`; không khoảng | H |
| VD-4b | dòng gói `K4` (DB vốn chặn bằng `subscription_lines_guard`: tắt trigger này trong bước dựng, chèn dòng, bật lại, kiểm trigger đang bật rồi mới thử); cờ hợp lệ | `INSERT` thẳng khoảng | `23514` `workspace_emergency_seats_k2_only` | I |
| VD-4c | khoảng chèn thẳng có `workspace_id` khác workspace của dòng | `INSERT` | `23514` `workspace_emergency_seats_line_mismatch` | I |
| VD-5 | sau VD-1 | PATCH `subscriptionLineId = L2` cùng 10/01 | khoảng `L1` rỗng (`LINE_CHANGED`); `L2` `[10/01, NULL)`; view `L1` trống 1 | I |
| VD-6 | sau VD-1, hôm nay **20/01/Y** | (a) `occupiesSeat = false`; (b) `emergencyAccount = null`; (c) `occupiesSeat = true`, `subscriptionLineId = null` | khoảng `[10/01, 20/01)`; lý do (a) `TURNED_OFF` (b) `ACCOUNT_REMOVED` (c) `TURNED_OFF` + `LINE_NOT_CHOSEN`; không tác vụ thu hồi | I |
| VD-6b | dựng bằng SQL trạng thái như sau VD-13 (đoạn kỳ cũ `[10/01/Y, 01/01/Y+1)` `MOVED_TO_NEXT_PERIOD`, đoạn kỳ kế `[01/01/Y+1, NULL)`), hôm nay 10/12/Y | PATCH `occupiesSeat = false` | đoạn kỳ cũ `valid_until = 10/12/Y`, **giữ** `MOVED_TO_NEXT_PERIOD` và `ended_at` cũ; đoạn kỳ kế rỗng, `TURNED_OFF`; `seatState = NOT_OCCUPYING` | I |
| VD-7 | sau VD-1 | PATCH đổi `identity`, `holderEmployeeId`, dòng vắng | cùng khoảng, `valid_until NULL` | I |
| VD-8 | (a) `NOT_OCCUPYING`; (b) `OCCUPYING` `L1`; (c) `OCCUPYING`, PUT hồ sơ giống hệt; (d) `OCCUPYING`, PUT không có `emergencyAccount` | `PUT /plans/{id}/workspace-profile` | (a) `LINE_NOT_CHOSEN`; (b), (c) khoảng giữ; (d) khoảng kết thúc `ACCOUNT_REMOVED` | H |
| VD-9 | (a) sau VD-1, `UPDATE workspaces SET emergency_occupies_seat = false` rồi `COMMIT`; (b) cờ `false`, `INSERT` khoảng mở rồi `COMMIT`; (c) đối chứng: writer kết thúc khoảng rồi tắt cờ cùng giao dịch | commit | (a)(b) `23514` `workspace_emergency_seat_flag` lúc commit; (c) thành công | I |
| VD-10 | thuê bao `S1`, sau khi chọn `L1`; tháng 01/Y | đọc tiền kho `L1` | `emergencySeatSeatDays = 22`, `emergencySeatMinor = 220.000`; `idleSeatDays` 31 → **9**, `idleCostMinor` 310.000 → **90.000**; tổng hai khoản 310.000 (không đổi); `vacantSeatsAtMonthEnd` 1 → 0; `trailingVacantDays` 31 → 0; `endedSeats` không có khoảng; seat-tháng mọi phòng không đổi | U + I |
| VD-10b | hai dòng giá 10.001, tháng 30 ngày, mỗi dòng 15 seat-ngày idle + 15 seat-ngày khoảng | tính | mỗi dòng `idle + emergencySeat` = `roundHalfAway(30 × 10.001, 30)` = 10.001; tổng hai dòng 20.002 | U |
| VD-10c | tháng có giá snapshot 300.000 khác giá hiện tại 310.000 | tính | dùng 300.000 | U |
| VD-11 | khoảng `[10/01, 20/01)` | tính tháng 01/Y | 10 seat-ngày, 100.000 | U |
| VD-12 | bật rồi tắt cùng 10/01 | đọc kho, view `L1` | khoảng rỗng; `emergencySeatMinor = 0`; `L1` trống 1 | I |
| VD-13 | sau VD-1; hôm nay **05/12/Y**; kỳ kế `S'` từ 01/01/Y+1, dòng `L1'` gói `P1` mua 3 | ghi kết quả gia hạn | khoảng `L1` `valid_until = 01/01/Y+1` (`MOVED_TO_NEXT_PERIOD`); khoảng `L1'` `[01/01/Y+1, NULL)`; 2 quyền carry; view hôm nay vẫn trả `L1` | I |
| VD-13b | khoảng `[10/01, 20/01)` `TURNED_OFF`, `ended_at = T0`; hôm nay 25/01; ghi **hồi tố** kỳ kế từ 15/01 | ghi kết quả | khoảng cũ `[10/01, 15/01)`, `TURNED_OFF`, `ended_at = T0`; khoảng mới `[15/01, 20/01)` trên dòng kỳ kế, `TURNED_OFF`, `ended_at = T0`; tổng 10 seat-ngày (5 + 5); không khoảng mở; thứ tự rút ngắn trước chèn (không `23P01`) | I |
| VD-14 | thuê bao `S1`, sau khi chọn `L1`; kỳ năm, ngày gia hạn 31/12/Y, điểm điều chỉnh đã tới; hôm nay 05/12/Y | ghi gia hạn một bước, `choice = RENEW`, `proposedQuantity = 3`, kỳ mới từ 01/01/Y+1 đủ giá, không `lines`, `outcome = DIFFERENT` kèm tệp bằng chứng, `nextPeriod.purchasedQuantity = 2` (hãng chỉ cấp 2) | 409 `EXCESS_NOT_REVOKED`, `seatsInUse = 3`, `quantity = 2`, `details.emergencySeats = 1`; không kỳ kế; khoảng không đổi | I + H |
| VD-14b | thuê bao `S` hai dòng, sau VD-1, hôm nay 05/12/Y, trước hạn | ghi gia hạn một bước, `lines` đề xuất `L1` = 2 | `LINE_QUANTITY_NOT_TARGET` (mục tiêu `L1` là 3 vì T6 đã cộng khoảng); không ghi gì | I |
| VD-15 | thuê bao `S`; 2 quyền `P1` có `valid_until = 31/12/Y`; một quyền `P2` mở; kỳ kế `ACTIVE` chỉ có dòng `P2` | ghi kết quả | khoảng `L1` kết thúc 01/01/Y+1 (`NO_NEXT_LINE`); 1 thông báo cho `A`; đồng hồ 02/01/Y+1 ⟹ `LINE_NOT_CHOSEN` | I |
| VD-15b | unit service chuyển khoảng, đầu vào `nextStatus = 'DRAFT'`, một khoảng mở | chạy bước 1–2 | khoảng cũ kết thúc `NO_NEXT_LINE`; không kiểm sức chứa; không chèn khoảng kỳ kế | U |
| VD-15c | `S1`; kỳ kế không gửi `nextPeriod.lines`; 1 quyền và khoảng; `nextPeriod.purchasedQuantity = 2`, `outcome = DIFFERENT` | ghi kết quả | ghi được: catalog tự tạo `L1'` số lượng 2, đủ cho 1 quyền + khoảng; khoảng chuyển sang `L1'` | I |
| VD-15d | như VD-15; kỳ kế khai `P2` 2 seat và `P1` `quantity = 0` (catalog không tạo) | ghi kết quả | khoảng kết thúc `NO_NEXT_LINE`; không 409 | I |
| VD-15e | gia hạn tự động (`autoRenewPeriod`) có khoảng mở, dòng kỳ kế đủ seat | job chạy | khoảng chuyển như VD-13 | I |
| VD-16 | sau VD-1; hôm nay **20/12/Y**; mọi quyền đã thu hồi | (a) ghi hủy `CANCEL`, `AS_DECIDED`, `closed_on = 31/12/Y`; (b) job tự động kết thúc kỳ hết hạn không gia hạn chạy ngày 01/01/Y+1 | ghi thành công; khoảng `valid_until = 01/01/Y+1` (`LINE_CLOSED`); thông báo | I |
| VD-17 | sau VD-1 | `changeIn` chuyển `S` sang `W2` | khoảng kết thúc hôm nay (`WORKSPACE_CHANGED`); `W` về `LINE_NOT_CHOSEN`; thông báo | I |
| VD-18 | sau VD-1 | (a) chèn `seat_changes` giảm `L1` về 2 từ 15/01; (b) đối chứng: mua thêm 1 (4) rồi giảm về 3 từ 15/01; (c) khoảng chỉ bắt đầu **20/01** (SQL), 2 quyền: giảm `L1` về 2 từ 12/01; (d) như (c), chèn quyền thứ ba `[10/01, NULL)` rồi thử lại với `[10/01, 20/01)` | (a) `seat_changes_below_occupancy`; (b) chèn được; (c) `seat_changes_below_occupancy` (chỉ thiếu từ 20/01); (d) lần đầu `license_assignments_seat_capacity`, lần sau chèn được | I |
| VD-19 | (a) sau VD-1; (b) khoảng duy nhất bắt đầu **ngày mai** (SQL) | đọc `occupiedBySubscription(S)`, `occupiedBySubscriptionPlans([S], hôm nay)` | (a) 3 và `S/P1 = 3`; (b) 3 và `S/P1 = 2` | I |
| VD-19b | (a) sau VD-1, **trước** ghi kết quả gia hạn; (b) khoảng duy nhất trên `L1` là đoạn hữu hạn `[10/01, 20/01)`; (c) `S1` không có quyền nào, một khoảng mở | đọc `seatsNeeded` của `L1` | (a) 3; `L1` không nhãn `REDUCIBLE` khi kỳ kế đề xuất 3; (b) 2: đoạn hữu hạn không làm tăng nhu cầu kỳ kế; (c) 1, và cặp `S1`/`P1` có trong kết quả theo gói | I |
| VD-20 | sau VD-1; `H` không có quyền `P1` | (a) `H` gửi Request cấp `P1`; (b) My Software của `H`; (c) ghi nghỉ việc `H`, đọc danh sách thu hồi của `H`; (d) quét ghost seat `P1`; (e) nhập Members có `breakglass@co`; (f) `H` gửi Request tiếp tục và Request hoàn trả với `assignmentId` = id của khoảng | (a) GH-1, GH-4 cho phép; (b) không có `P1`; (c) không mục nào của khoảng; (d) không khuyến nghị cho khoảng; (e) không hồ sơ `NO_ASSIGNMENT` cho `breakglass@co`; (f) lần lượt `RENEWAL_REQUEST.ASSIGNMENT_NOT_FOUND`, `RETURN_REQUEST.ASSIGNMENT_NOT_FOUND` | I |
| VD-21 | sau VD-1; `H` giữ tài khoản khẩn cấp, không có trong danh sách admin workspace | (a) ghi nghỉ việc `H`; (b) `H` mất vai IT Admin; (c) `H` bị chặn đăng nhập | (a) `role_flags` có `EMERGENCY_ACCOUNT_HOLDER`, không có `WORKSPACE_OWNER`; một thông báo `ROLE_HOLDER_LEAVING` cho vai đó; ưu tiên `NORMAL`; **fixture riêng (a2):** `H` thôi giữ tài khoản rồi đổi ngày nghỉ ⟹ `role_flags` bỏ vai; **fixture riêng (a3):** `H` vẫn giữ, chỉ có vai này, tới mốc `LEFT` ⟹ giữ vai, không cảnh báo `HIGH`; tới ngày nghỉ, workspace có cờ `EMERGENCY_HOLDER_NOT_WORKING`; (b), (c) workspace có cờ ngay, không hồ sơ nghỉ việc nào sinh ra; đối chứng: `H` còn làm việc ⟹ **không** cờ; cả ba: khoảng giữ nguyên | I + H |
| VD-22 | DB ở mốc trước migration, `emergency_occupies_seat = true` | `migrate deploy`, đọc workspace + danh sách | (DB) không khoảng nào, cột cũ không đổi; (API) `LINE_NOT_CHOSEN`, cờ `EMERGENCY_LINE_NOT_CHOSEN`; seat _Trống_ không đổi | I |
| VD-22b | preflight recovery | (a) DB không bảng / bảng rỗng / bảng có khoảng; image thiếu / đủ label; (b) bảng khoảng **rỗng**, một hồ sơ nghỉ việc có `EMERGENCY_ACCOUNT_HOLDER` trong `role_flags`; (c) DB chưa có giá trị enum này | (a) `workspace-emergency-seat` được báo đúng theo từng ca như các dạng hiện có; (b) image thiếu `offboarding-role-flag-emergency-account-holder` ⟹ `INCOMPATIBLE`, đủ ⟹ `COMPATIBLE`; (c) đếm 0, không lỗi SQL | U + I |
| VD-23 | `L1` 2 quyền (còn 1) | song song: (a) PATCH chọn `L1` và cấp quyền `P1`; (b) PATCH chọn `L1` và chèn `seat_changes` giảm `L1` về 2 | đúng một bên thành công, bên kia nhận lỗi của chính luồng đó (test chấp nhận cả hai thứ tự); DB không vượt | I |
| VD-24 | `K1 = [10/01, NULL)`; `K2 = [01/01, 05/01)` đã kết thúc | (a) `UPDATE K1.valid_from`; (b) `UPDATE K2.valid_until = 08/01`; (c) `DELETE K1`; (d) `UPDATE K2.valid_until = 03/01` (giảm); (e) UPDATE không đổi giá trị | (a)(b)(c) `23514` `workspace_emergency_seats_immutable`; (d), (e) cho qua, `end_reason` không đổi | I |
| VD-25 | nhập baseline thêm 1 hàng `L1` khi đã có 2 quyền + 1 khoảng (không trùng người, không trùng định danh) | nhập | lỗi vượt sức chứa của baseline hiện có | I |
| VD-26 | seed DB sạch, rồi `--continue` | `seed:reset`, `--continue` | đúng bảng §8: `gws-business-standard` 6 quyền, `OCCUPYING`, trống 3; một workspace `LINE_NOT_CHOSEN`; `NV-ITOH` vai `MANAGER`; R58, R59 `COMPLETED`; R07–R09 `WAITING_CONTROLLED` ở phòng HCN; `--continue` thoát 2, không thêm bản ghi | I |
| VD-27 | sau VD-1; hôm nay 05/12/Y | song song: PATCH `occupiesSeat = false` và ghi kết quả gia hạn (VD-13) | cả hai thành công, không `40P01`. Cả hai thứ tự: cờ tắt, **không** khoảng nào còn hiệu lực ở kỳ cũ lẫn kỳ kế; kỳ kế có đủ 2 quyền | I |
| VD-28 | (a) `L1` mua 3; quyền `E3` `[10/01, 15/01)` + 2 quyền thường (đỉnh 3 tới 15/01); khoảng chèn từ 15/01; (b) `S1` không quyền nào, một khoảng `[10/01, NULL)` | (a) đọc `occupancyOf([S], 10/01)`; (b) đọc `occupancyWithPlansOfMany([S1], 10/01)` | (a) `occupied = 3` (đỉnh tổng cùng ngày), không phải 4; (b) `bySubscription` của `S1` `occupied = 1`, `bySubscriptionPlan` có `S1`/`P1` = 1 | I |
| VD-28b | `L1` mua 3, 2 quyền; `seat_changes` giảm `L1` về 2 từ 20/01 (đã lên lịch) | PATCH chọn `L1` ngày 10/01 | 409 `EMERGENCY_LINE_FULL`; **không câu INSERT nào** vào `workspace_emergency_seats` được chạy (spy ở repo): writer từ chối, không dựa vào S3 | I + H |
| VD-29 | kỳ `FIXED` có dòng tiền nhiệm, mục tiêu dòng đã khóa 2, số mua 3, giá 310.000; 2 quyền cả tháng; khoảng `[10/01, NULL)`; KPI-4 tháng 01/Y | gọi **service** `kpi-missed-adjustment` với facade giả trả khoảng | seat-ngày idle bị bỏ lỡ 31 → **9**; tiền 310.000 → **90.000** | U |
| VD-10d | sau VD-1; đồng hồ **01/02/Y** (`yearFigures` chỉ cộng tháng đã kết thúc, `throughMonth = 1`); `L2` giá 200.000, trống 2 | đọc tổng năm Y (nhánh `only = S` và nhánh toàn tổ chức) | `emergencySeat` năm = 220.000; tiền trống năm = 90.000 (`L1`) + 400.000 (`L2`); `unallocated` năm bằng giá trị khi chưa có khoảng. Tổng `unallocated` = 710.000. Đối chứng `null` là unit: `evaluatePeriodCosts` với kết quả một dòng `null` ⟹ `emergencySeatMinor` của thuê bao `null`, `unallocatedMinorOf` coi là 0 | I + U |
| VD-27b | như VD-27 | song song: PUT `workspace-profile` không `emergencyAccount` và ghi kết quả gia hạn | như VD-27, lý do `ACCOUNT_REMOVED` ở đoạn mở bị kết thúc | I |
| VD-27c | `W` có khoảng đã kết thúc `[01/01, 05/01)`; cờ `true` | song song: `changeIn` chuyển `S` sang `W2` và INSERT SQL khoảng `[10/01, NULL)` trên `L2` | không `40P01`. INSERT trước ⟹ thành công, rồi `changeIn` kết thúc khoảng `WORKSPACE_CHANGED`; `changeIn` trước ⟹ INSERT nhận `workspace_emergency_seats_line_mismatch` | I |
| VD-27d | sau VD-1; kỳ kế ghi cho cả `L1'` (3), `L2'` (2) | song song: PATCH đổi tên workspace + đổi dòng sang `L2`, và ghi kết quả gia hạn | không `40P01`. Cả hai thứ tự: tên mới; chỗ giữ seat cuối cùng là `L2` tới hết kỳ rồi `L2'` mở; `L1'` không có khoảng còn hiệu lực | I |
| VD-30 | `L1` còn 1 seat; cờ hợp lệ | hai connection: A `INSERT` khoảng trên `L1` (chưa commit); B `INSERT` quyền `P1` trên `L1` | B **chờ** khóa dòng tới khi A commit, rồi nhận `license_assignments_seat_capacity`. Đảo thứ tự ⟹ A nhận `workspace_emergency_seats_capacity` | I |
| VD-30b | cờ hợp lệ | connection B giữ `subscription_lines(L1)` `FOR UPDATE`; A `INSERT` khoảng với `workspace_id` sai | A **chờ** (guard khóa dòng trước mọi kiểm khác); B nhả ⟹ `line_mismatch` | I |
| VD-31 | `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ`; INSERT khoảng | chèn | `55000` `workspace_emergency_seats_capacity_isolation` | I |
| VD-32 | (a) `ledger_opened_on IS NULL`, `purchased_quantity` 3, 3 quyền; (b) sổ mở 15/01 với 4 seat, `purchased_quantity` 3, 3 quyền: chèn khoảng `[14/01, 15/01)`; (c) như (b), khoảng `[15/01, NULL)` | INSERT khoảng SQL | (a), (b) `workspace_emergency_seats_capacity`; (c) chèn được | I |
| VD-33 | hai khoảng chồng nhau cùng workspace | (a) SQL `INSERT` thứ hai; (b) unit: mapper lỗi của writer nhận `23P01` đúng tên constraint, rồi `23P01` tên khác | (a) `23P01` `workspace_emergency_seats_no_overlap`; (b) 409 `EMERGENCY_LINE_FULL`; lỗi tên khác ném nguyên | I + U |
| VD-34 | cờ `occupiesSeat = true`, chưa có khoảng; kỳ kế `S'` từ 01/01/Y+1 **đã ghi**, 2 quyền `P1` đã mang sang; hôm nay 10/12/Y | PATCH chọn `L1`: (a) `L1'` mua 3; (b) `L1'` mua 2; (c) `S'` không có dòng `P1`, 2 quyền `P1` đã hết trước đó; (d) không kỳ kế, `L1` có `closed_on = 31/12/Y`, không quyền; (e) chuỗi hai kỳ kế (SQL) đều đủ seat; (g) `S'` đã được `changeIn` sang `W2`; (h) `L` đóng 20/12/Y, `S'` từ 01/01/Y+1; (i) `L'` cùng gói, cùng workspace nhưng sổ mở từ 02/01/Y+1; (k) kỳ `S` hết 20/12/Y, `S'` từ 01/01/Y+1 (khoảng trống giữa hai kỳ), `L1'` mua 3; chạy **cả hai thứ tự**: ghi kỳ kế trước rồi chọn dòng, và chọn dòng trước rồi ghi kỳ kế; (l) `S'` ghi hồi tố, bắt đầu đúng hôm nay / trước hôm nay, `closed_on` của `L1` bị chặn ở ngày mở sổ = hôm nay | (a) hai đoạn `[10/12/Y, 01/01/Y+1)` `MOVED_TO_NEXT_PERIOD` trên `L1` và `[01/01/Y+1, NULL)` trên `L1'`; `occupiedThrough = null`; `L1'` trống 0; (b) 409, không khoảng nào ở cả hai dòng; (c) một đoạn, `NO_NEXT_LINE`, `occupiedThrough = 31/12/Y`; (d) `LINE_CLOSED`, `occupiedThrough = 31/12/Y`; (e) ba đoạn nối liền, đoạn cuối mở; (g) một đoạn tới 01/01/Y+1, `NO_NEXT_LINE`; (h) một đoạn `[10/12, 21/12)`, `LINE_CLOSED`; (k) cả hai thứ tự cho cùng hai đoạn như (a); (l) cả hai ca 422 `EMERGENCY_LINE_NOT_SERVING`, không khoảng nào; (i) một đoạn tới 01/01/Y+1, `NO_NEXT_LINE` | I + H |
| VD-34b | sau VD-34(a) | PATCH chọn `L2` (đã có `L2'`) | mọi đoạn ở `L1`, `L1'` kết thúc hôm nay / thành rỗng; hai đoạn mới ở `L2`, `L2'` | I |
| VD-34c | như VD-34(a), kỳ kế được ghi bởi connection khác **sau** khi writer đọc chuỗi, **trước** khi nó khóa kỳ | PATCH chọn `L1` | writer chạy lại; kết quả như VD-34(a) | I |
| VD-34d | kỳ kế `S'` đã ghi; `S'` `ACTIVE`, còn ở tương lai; Request cấp có ngày hết dự kiến sau ngày gia hạn (chắc chắn mang sang); chạy cả hai chiều `id` (`S' < S` và `S' > S`); chạy cả chiều cấp trước và chiều PATCH trước. Chiều cấp trước: dừng luồng cấp ngay sau lần khóa kỳ đầu tiên; chỉ thả khi connection quan sát thấy PATCH đang chờ **đúng trong câu khóa tập kỳ** (`pg_stat_activity` + `pg_blocking_pids`), và ghi lại kỳ mỗi bên đang giữ, kỳ PATCH đang chờ. Chiều PATCH trước: đối xứng; (a) `L1` và `L1'` đều trống ≥ 2; (b) `L1` trống 2, `L1'` hết seat nhưng mua bù được | song song: PATCH chọn `L1` và cấp quyền `P1` | không `40P01`, cả hai thứ tự. (a) cả hai thành công, quyền có bản mang sang ở `S'`; kiểm sau commit: quyền nguồn, bản mang sang, số lần mua, khoảng; (b) đúng một `TOP_UP` 1 seat ở `S'`, đúng một bản mang sang dùng seat đó, PATCH nhận 409, không khoảng nào được chèn | I |
| VD-34e | `S' < S` theo `id`; người `E1` đang có hồ sơ nghỉ việc bị chặn và **đã ghi nhận khóa tài khoản** (thiếu thì API dừng ở `ACCOUNT_LOCK_NOT_RECORDED`), giữ hai quyền cá nhân thu hồi được, chưa có tác vụ thu hồi, `valid_until` rỗng, ở hai kỳ và hai ứng dụng khác nhau; người `E2` có Request cấp `P1` ở `S` sẽ mang sang `S'` | song song: mở thu hồi cả hai quyền của `E1` và cấp quyền cho `E2`; **không** dùng barrier đối xứng (cả hai cùng bắt đầu từ `S'` nên bên sau không bao giờ báo đã giữ khóa). Chiều thu hồi trước: dừng thu hồi sau khi giữ `S'`, xác nhận luồng cấp đang chờ ở câu khóa tập kỳ, rồi thả thu hồi. Chiều cấp trước: dừng cấp sau câu khóa tập kỳ, xác nhận thu hồi đang chờ, rồi thả cấp | không `40P01`, cả hai thứ tự; sau commit có đủ hai tác vụ thu hồi và một bản mang sang | I |
| VD-35 | hồi tố: kỳ kế từ 15/01, `L1'` mua 2; hôm nay 25/01; `E1` `[01/01, 18/01)`, `E2` mở; khoảng bắt đầu (a) 20/01, (b) 17/01 | ghi kết quả | (a) ghi được: 2 seat đủ ở mọi ngày; (b) 409, `seatsInUse = 3`, `quantity = 2`, `emergencySeats = 1` | I |
| VD-36 | `E1` giữ `L` trên `L1`, đổi tại chỗ sang `P2`: `N` trên `L2` `valid_from = 05/01`, `granted_on = 08/01`, `L.valid_until = 08/01`; hôm nay 10/01 | ghi hồi tố kỳ kế từ 06/01, `L1'` 3, `L2'` 2 | ghi được. `L` `[01/01, 06/01)`, `L` mang sang `[06/01, 08/01)` trên `L1'`; `N.valid_until = 08/01`, `N` mang sang `[08/01, NULL)` trên `L2'`; `E1` không có ngày nào giữ hai quyền đang dùng | I |
| VD-36b | như VD-36, `L2'` mua **1**; `E3` giữ `P2` (a) `[01/01, 07/01)`, (b) mở | ghi kết quả | (a) ghi được (06/01: 1, 08/01: 1); (b) 409 `EXCESS_NOT_REVOKED`, `seatsInUse = 2`, `quantity = 1` | I |
| VD-36c | hàm thuần `carryStartOf`, `seatsToCarry` với quyền thường có `grantedOn` sau `startDate` | tính | ngày mang sang = `startDate` (không đổi hành vi) | U |
| VD-36d | (a), (b) như VD-36, `N.expected_end_date` = 07/01 / 08/01. (c)–(f) dựng riêng: `L` còn mở; `N` `granted_on`, `valid_until`, `expected_end_date` đều rỗng, có tác vụ `GRANT` đang mở; `E3` giữ `P2` mở; `N.valid_from = 05/01`, riêng (e) `06/01`; `L2'` mua (c) 1, (d) 2, (e) 1, (f) 2 và có khoảng mở trên `L2`; riêng (f) sổ của dòng nguồn `L2` có 3 seat từ trước 05/01 (2 seat thì trigger sức chứa từ chối ngay lúc dựng dữ liệu), bật cờ và chèn khoảng trong cùng giao dịch, kiểm dữ liệu dựng commit được rồi mới ghi kỳ kế | ghi hồi tố kỳ kế từ 06/01 | (a) `N` ở lại kỳ cũ; (b) `N` mang sang từ 08/01; (c) `EXCESS_NOT_REVOKED`; (d), (f) `SEATS_HAVE_OPEN_TASKS`; (e) ghi được, chỉ quyền của `E3` mang sang, không có bản mang sang của `N` | I |
| VD-36e | `N.valid_from = 05/01`, `granted_on = 08/01`; ghi kỳ kế từ **10/01** | ghi kết quả | `N` ở kỳ cũ `valid_until = 10/01`, bản mang sang từ 10/01; không mất ngày nào; `N` tính 2 seat-ngày ở kỳ cũ (08/01, 09/01), từ 10/01 tính ở kỳ kế | I |
| VD-39 | ba workspace, theo thứ tự sắp xếp: `W0` không có hai cờ mới, `W5` đủ năm cờ, `W1` chỉ có `EMERGENCY_LINE_NOT_CHOSEN` | đọc danh sách, chi tiết; lọc theo từng cờ mới, `page = 1`, `pageSize = 1` | `W5` trả đủ năm cờ ở cả danh sách và chi tiết; lọc `EMERGENCY_LINE_NOT_CHOSEN` ⟹ `W5`, tổng 2; lọc `EMERGENCY_HOLDER_NOT_WORKING` ⟹ `W5`, tổng 1 | H |
| VD-37 | IT Admin `A` phụ trách `S`, `W` | song song: Super Admin bàn giao mọi trách nhiệm của `A` cho `B`, và (i) job tự gia hạn `S` (đồng hồ 02/01/Y+1, `autoRenew`), (ii) `A` ghi gia hạn `S` (05/12/Y) | không `40P01`; cả hai thứ tự: `S`, `S'`, `W` đều gắn `B`. Ca (ii), bàn giao trước ⟹ `A` nhận `NOT_RESPONSIBLE`, không kỳ kế | I |
| VD-37b | helper L2 với repo giả: lần đọc đầu trả tập {`A`, `E1`}, đọc lại dưới khóa kỳ trả {`B`, `E1`} | gọi helper | giao dịch thứ nhất rollback; lần hai khóa {`B`, `E1`} **trước** khi khóa kỳ; lệch bốn lần liên tiếp ⟹ `PERIOD_REFUSED` `PERIOD_CHANGED` | U |
| VD-37c | transaction A chạy `WorkspaceRepo.reassignResponsible` chưa commit | transaction B `SELECT … FOR KEY SHARE NOWAIT` trên workspace đó | B lấy được khóa | I |
| VD-38 | `E1` giữ quyền `P1` | song song: mở thu hồi do điều chuyển `E1` (`transfer-revocation.service.ts`) và ghi gia hạn `S` | không `40P01`; thu hồi trước ⟹ ghi gia hạn nhận `SEATS_HAVE_OPEN_TASKS`; gia hạn trước ⟹ tác vụ thu hồi mở trên quyền còn hiệu lực của `E1` | I |
| VD-40 | Người ghi là `A`, phụ trách chính `S`, `S1` và workspace. Thuê bao một dòng dùng dạng header (`proposedQuantity`, `nextPeriod.purchasedQuantity`, không `lines`); hai dòng thì `nextPeriod.lines` nêu mọi dòng, kể cả dòng 0. Hôm nay 05/12/Y, điểm điều chỉnh đã tới, chưa quá hạn; kỳ năm. (a), (b), (f): `S1`, khoảng mở trên `L1`; (a), (b) mọi quyền đã thu hồi; (f) còn 1 quyền. (c), (d), (e), (g): `S`, `L2` có 2 quyền mở; `L1` chỉ có khoảng, riêng (e) thêm 1 quyền; riêng (g) `minimum_seats_total = 3`. (h), (i) unit, bản mục tiêu của `L1` đã khóa: (h) `need = 1`, còn 1 quyền đang dùng, 1 khoảng chọn sau khi khóa; (i) `need = 3`, nay không còn quyền nào, 1 khoảng; (j) `need = target = 1`, nay không còn quyền nào, 1 khoảng | ghi gia hạn **một bước** (`RenewalRecordService.record`): (a) `CANCEL`, `AS_DECIDED`; (b) `REDUCE` còn 1; (c) dòng `L1 = 0`, `L2 = 2`; (d) `L1 = 1`, `L2 = 2`; (e) `L1 = 0`, `L2 = 2`; (f) `CANCEL`; (g) `L1 = 0`, `L2 = 2` không người nhận phần thiếu, rồi `L1 = 0`, `L2 = 3` với `L2` nhận phần thiếu, kèm bằng chứng; (h), (i), (j) `L1 = 0` | (a) ghi được, khoảng `LINE_CLOSED` tới ngày sau ngày đóng, 1 thông báo; trước khi ghi, API trả `canCancel = true`, `seatsNeeded.emergencySeats = 1`; (b) ghi được, khoảng sang kỳ kế; (c) ghi được, khoảng `NO_NEXT_LINE`, 1 thông báo; (d) ghi được, khoảng sang `L1'`; (e) 422 `LINE_QUANTITY_NOT_TARGET`, mục tiêu 2; (f) 409 `CANCEL_NOT_ALLOWED`, `seatsNeeded = 2`, `emergencySeats = 1`; (g) lần đầu `VENDOR_MINIMUM_EVIDENCE_REQUIRED` `shortfall = 1`, lần sau ghi được; (h), (i) `LINE_QUANTITY_NOT_TARGET`; (j) nhận | I + H; (h), (i), (j) U |
| VD-41 | thuê bao `S1`, 2 quyền, khoảng `[10/01, NULL)`, không tự gia hạn; job chạy 02/01/Y+1 đánh dấu hết hạn: khoảng tới 01/01/Y+1, `LINE_CLOSED`. Hôm nay 03/01/Y+1. (b) sau job: (b1) tắt chiếm seat; (b2) tắt rồi bật lại, không chọn dòng; (b3) gửi `subscriptionLineId = null`, cờ vẫn bật; (b4) cờ tắt bằng SQL, không qua writer; (c) sau job, chọn dòng của thuê bao `T` cùng workspace, khác gói, còn seat; (d) sau job, chọn dòng của `T` rồi bỏ chọn (`null`) cùng ngày; (e) sau job, dòng của `S1` thuộc `W2` (dựng bằng SQL nếu route không cho đổi khi đã đóng); (h) `renewalDate = 01/01/Y+1`; (n) khoảng `LINE_CLOSED` do **gỡ dòng** (`REMOVED`), không phải hết hạn; (o) sau job, `S1` sang `W2`, `W` gửi `subscriptionLineId = null`, `S1` về lại `W`; (p) khoảng ở `S1` là lựa chọn mới, `W` còn một khoảng rỗng cũ hơn bắt đầu 01/02/Y+1 trên dòng khác; (q) kỳ kế bỏ dòng có khoảng nối lại được; (l) ngày gia hạn 31/12/Y; (m) cam kết tháng, hết ngày 31/12/Y | ghi gia hạn trễ một bước, dạng header, từ 01/01/Y+1, 3 seat; (f) đề xuất 3, `nextPeriod.purchasedQuantity = 2`, `DIFFERENT` kèm bằng chứng, rồi tắt chiếm seat và ghi lại; (g) đọc số seat cần sau job, rồi sau khi tắt chiếm seat; (e), (n) đọc thêm số seat cần; (h) kỳ kế từ 02/01/Y+1; (l) kỳ kế từ 31/12/Y; (m) kỳ kế từ 31/12/Y, 3 seat (đường này đòi số lượng **đúng bằng** số seat cần) | (a) khoảng **mở** từ 01/01/Y+1 trên `L1'`, `OCCUPYING`, `L1'` trống 0, 2 quyền sang; khoảng cũ giữ nguyên ba cột kết thúc; không thêm thông báo; (b1)–(b4), (d), (e), (o) không khoảng nào ở kỳ kế, ghi được; (p) như (a); (q) sau khi ghi, số seat cần của kỳ cũ không còn cộng khoảng; (b1), (b3) có đúng một khoảng rỗng làm dấu trên `L1`; (e), (n) `seatsNeeded.emergencySeats = 0`; (c) như (b), khoảng ở `T` giữ nguyên, không `23P01`; (f) lần đầu 409 `EXCESS_NOT_REVOKED`, `seatsInUse = 3`, `emergencySeats = 1`, không ghi gì; lần sau ghi được; (g) 3 rồi 2; (h) mở từ 02/01/Y+1; (l) khoảng cũ tới 31/12/Y, giữ `LINE_CLOSED`; khoảng mới mở từ 31/12/Y; (m) ghi được, khoảng sang kỳ kế | I |
| VD-41b | như VD-41(a) | song song, **cả hai thứ tự**, dừng bên giữ kỳ `S1` rồi xác nhận bên kia đang chờ khóa kỳ: ghi gia hạn trễ và (i) PATCH `occupiesSeat = false`; (ii) PATCH chọn dòng của `T`; (iii) PUT hồ sơ workspace không `emergencyAccount`; (iv) job đánh dấu hết hạn (fixture chưa qua job); (v) `changeIn` chuyển `S1` sang `W2` | không `40P01`, không 500; cả hai bên thành công. (i), (iii) cờ tắt, không khoảng nào còn hiệu lực; (ii) đúng một khoảng còn hiệu lực, ở `T`; (iv) khoảng mở ở `L1'`, một thông báo hết hạn khi job đi trước, không thông báo nào khi gia hạn đi trước; (v) chuyển trước ⟹ không khoảng nào ở kỳ kế; gia hạn trước ⟹ khoảng ở `L1'` còn nguyên, thuộc `W` | I |
| VD-42 | `S1` như VD-41 nhưng chưa ai đánh dấu hết hạn; 02/01/Y+1 `changeIn` chuyển `S1` sang `W2`; hôm nay 03/01/Y+1 | ghi gia hạn trễ từ 01/01/Y+1, dạng header, bốn lượt riêng: route một bước và `RenewalOutcomeService.record` (hồ sơ `DECIDED` không có số từng dòng), mỗi đường (a) 3 seat; (b) đề xuất 3, hãng cấp 2, `DIFFERENT`. Thêm (c), chỉ qua `RenewalOutcomeService.record`: thuê bao `S` hai dòng, kỳ kế bỏ dòng có khoảng (`quantity = 0`), các quyền trên dòng đó đã kết thúc trước ngày bắt đầu kỳ kế | đều ghi được. (c) không gọi gửi thông báo, không có audit `NO_NEXT_LINE` (kiểm bằng spy và audit; đếm thông báo trong DB không đủ vì trùng khóa chống trùng với lần đổi workspace). Khoảng `[10/01/Y, 01/01/Y+1)`, giữ `WORKSPACE_CHANGED`; không khoảng nào trên dòng kỳ kế; tiền kho tháng 01/Y+1 của `L1'` ở (a): `idle + emergencySeat` bằng khi chưa từng có khoảng | I |
| VD-43 | `E1` giữ `P1`, điều chuyển phòng có hiệu lực 02/01/Y+1. (a) kỳ kế từ 01/01/Y+1 ghi sau ngày điều chuyển, rồi quét thu hồi; (b) **ghi** ngày 05/12/Y kỳ kế **bắt đầu** 01/01/Y+1, điều chuyển có hiệu lực 06/12/Y, quét thu hồi 07/12/Y; (c) như (a), chưa quét; (d) như (a), IT hoàn tất thu hồi, đọc ngày hôm sau; (e) quyền cũ hết hạn, `E1` có quyền mới từ Request (`source = REQUEST`, `predecessor_id` trỏ quyền cũ, `valid_from` = `valid_until` của quyền cũ, tạo sau ảnh chụp) | đọc chi tiết điều chuyển; (e) quét thu hồi trước khi đọc | (a), (b) quyền cũ `REVOKING` kèm đúng `taskId`; (c) `HELD`; (d) `ENDED`; (e) `ENDED`, và quét **không** mở tác vụ nào trên quyền mới | I |
| VD-44 | sau VD-1; `L2` giá 200.000, không quyền; năm ngân sách đang mở; thuê bao tính đủ 12 tháng | đọc số liệu nền toàn công ty; (b) unit: `priceOf` của `L1` trả `null` | (a) hàng `L1`: `seatsAssigned = 2`, `seatsIdle = 0`, `seatsEmergency = 1`, `emergencyAnnualCost = 3.720.000`, `estimatedAnnualCost = 3.720.000`; hàng `L2`: trống 2, 4.800.000; tổng: `seatsIdle = 2`, `seatsEmergency = 1`, `emergencyAnnualCost = 3.720.000`, `estimatedAnnualCost = 8.520.000`, bằng số khi chưa có khoảng; số của từng phòng không đổi; (b) hai khoản tiền của hàng `L1` là `null`, tổng `emergencyAnnualCost = 0`, `hasUnknownCost = true` | U; (a) thêm H |
| VD-45 | sau VD-1; hôm nay 05/01/Y+1, chưa ai ghi kết quả gia hạn, job chưa chạy | PATCH đổi `identity`, gửi lại `subscriptionLineId = L1` | 200, cùng khoảng, `valid_until NULL` | I |
| VD-46 | (a) `S1` không quyền nào, chỉ có khoảng; (b) unit: hai dòng, một dòng không biết số seat (`dailySeats` vắng, `purchasedQuantity = null`, cờ `NO_QUANTITY`); (c) `S`, khoảng ở `L2`, nhập baseline cho gói `P1` vừa đủ số seat còn lại của `L1`; (d) hai đoạn `[10/01, 12/01)`, `[13/01, NULL)`, hôm nay 10/01; (e) DB ném `23514` `workspace_emergency_seats_capacity` khi chèn; (f) PATCH đổi dòng `L1` sang `L2` | (a) đọc tiền kho tháng 01/Y; (b) `evaluatePeriodCosts`; (c) nhập; (d) đọc `occupiedThrough`; (e) unit lỗi của writer; (f) đọc audit `WORKSPACE.UPDATED` | (a) `emergencySeatMinor = 220.000`; (b) `emergencySeatMinor` của thuê bao `null`, không phải 0; (c) nhập được: khoảng của gói khác không trừ vào `P1`; (d) 11/01; (e) 409 `EMERGENCY_LINE_FULL`; (f) `before.emergencySeatLineId = L1`, `after = L2` | (a) I; (b), (d), (e) U; (c), (f) I |
| VD-47 | nhân viên có hai quyền cũ trong ảnh chụp, điều chuyển đã có hiệu lực. (a) `K1`, IT hoàn tất `RENEWAL_CANCELLED` + `UNTIL_PAID_END`, trả tiền tới sau 30 ngày; quyền kia chưa thu hồi; (b) `K2`, kỳ kế ghi trước như VD-43(b), IT hoàn tất thu hồi bản mang sang trước ngày bắt đầu kỳ kế; quyền kia chưa thu hồi; (c) như (a), sang ngày sau `valid_until`; (d) chuỗi hai lần gia hạn, hai mắt xích đều có tác vụ mở (dựng bằng SQL) | đọc chi tiết điều chuyển ngay sau khi hoàn tất; (a) đọc thêm bằng tài khoản nhân viên | (a), (b) `REVOKING`, đúng `taskId`, `COMPLETED`; (c) `ENDED`; (d) `REVOKING` với tác vụ của mắt xích bắt đầu muộn nhất | I |
| VD-48 | thuê bao hai dòng, `L1` có một khoảng, không quyền nào, không Request. (a) cam kết tháng, `L1` đã khóa `need = 3`; (b) như (a), `L2` còn 2 quyền; (c) chưa khóa dòng nào; (d) thuê bao một dòng, chưa khóa; (e) như (a), có một Request mở | (a), (c), (e) hủy, mọi dòng 0; (b) `L1 = 0`, `L2 = 2`; (d) hủy bằng header | (a) trước khi ghi `canCancel = true`; ghi được; khoảng `LINE_CLOSED`, một thông báo; bản khóa giữ 3 / 3, `recorded_quantity = 0`; (b) 422 `LINE_QUANTITY_NOT_TARGET`; (c), (d) ghi được, mục tiêu lưu 0 / 0; (e) 409 `CANCEL_NOT_ALLOWED` | I |
| VD-49 | khoảng mở ở `S1`, kỳ đã quá hạn, job chưa chạy | job đánh dấu hết hạn giữ khóa kỳ; PATCH `occupiesSeat = false` chờ; job xong trước. Sau đó bật lại cờ, không chọn dòng, rồi ghi gia hạn trễ | có khoảng rỗng `TURNED_OFF`; kỳ kế không có khoảng nào | I |
| VD-50 | `S1` có khoảng và đã ghi kỳ kế, khoảng sang `L1'` từ ngày bắt đầu kỳ kế | đọc số liệu nền khi hôm nay còn ở kỳ cũ | tổng `seatsEmergency` không đếm kỳ đã có kỳ kế, như `seatsIdle` | U |

## 10. Đột biến bắt buộc (`MUT-n`) — mỗi MUT chạy trên fixture chỉ đổi một hành vi; assert đúng tầng sinh lỗi

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | S1 bỏ `emergency_seats_on` | VD-2(b) |
| MUT-2 | S2 bỏ `emergency_seats_on` | VD-18(a) |
| MUT-3a | Bỏ trigger S3 | VD-3(b) |
| MUT-3b | S3 `>=` thay `>` | VD-3b |
| MUT-4 | T2 không cộng khoảng | VD-1(b) |
| MUT-4b | T2 cộng đỉnh riêng của khoảng thay đỉnh tổng | VD-28(a) |
| MUT-5 | T3 không cộng | VD-1(a) |
| MUT-6 | T1b không cộng khoảng | VD-19(a) |
| MUT-6b | T1b dùng `emergencySeatsNotEnded` | VD-19(b) |
| MUT-7 | Kiểm carry không cộng khoảng | VD-14 (assert 409 + `details.emergencySeats`) |
| MUT-8 | T6 không cộng / T6 đếm bằng `emergencySeatsNotEnded` | VD-19b(a) / VD-19b(b) |
| MUT-9 | Khoảng không vào `held` | VD-10 (`vacantSeatsAtMonthEnd`) |
| MUT-10 | `emergencySeatMinor` tính trên tổng seat-ngày đang giữ | VD-10, VD-11 |
| MUT-10b | `emergencySeatMinor` làm tròn riêng (`emergencySeatSeatDays × giá`) thay vì hiệu hai số | VD-10b |
| MUT-11 | Kết thúc `valid_until = hôm nay + 1` | VD-6, VD-12 |
| MUT-12 | `recordNext` không chuyển khoảng | VD-13 |
| MUT-12b | Chuyển hồi tố mở khoảng mới đến `NULL` | VD-13b |
| MUT-13 | `assertAllTakenBack` đếm khoảng | VD-16(a) |
| MUT-14 | Đổi `identity` kết thúc khoảng | VD-7 |
| MUT-15 | `getSeatsOfMonth` trả cả khoảng | test hợp đồng `getSeatsOfMonth` (VD-10 phần seat-tháng phòng) |
| MUT-16 | Writer bỏ kiểm `workspace_id` | VD-4(a) (assert mã HTTP 422 từ writer, không phải lỗi DB) |
| MUT-17 | Writer bỏ kiểm `K2` | VD-4(d) (như trên) |
| MUT-18 | `closeLines` `ENDED` không kết thúc khoảng | VD-16(b) |
| MUT-19 | Bỏ lần lượt trigger cờ phía `workspaces` / phía khoảng | VD-9(a) / VD-9(b) |
| MUT-20 | T11 không cộng | VD-25 |
| MUT-21 | KPI-4 không ghép khoảng | VD-29 |
| MUT-22 | Khóa 5b `FOR UPDATE` (lần lượt: writer, `resolveAndLock`, `reassignResponsible`) | VD-27 / VD-27b / VD-37c |
| MUT-23 | §5.1 chèn khoảng mới trước khi rút ngắn khoảng cũ | VD-13b |
| MUT-24 | Writer đặt lý do mới cho khoảng đã có lý do | VD-6b |
| MUT-25 | Kiểm khoảng dựa trên `nextPeriod.lines` thay dòng đích thật | VD-14 (không gửi `lines`) |
| MUT-26 | H2 chỉ so đỉnh hôm nay (không xét mốc sổ seat) | VD-28b |
| MUT-27 | `yearFigures` bỏ `emergencySeatMinor` | VD-10d |
| MUT-28 | Guard BEFORE INSERT bỏ khóa dòng | VD-30b |
| MUT-29 | Bỏ kiểm isolation ở guard BEFORE INSERT | VD-31 (đúng tên constraint) |
| MUT-30 | S3 bỏ nhánh `period_seats` khi sổ chưa mở | VD-32 |
| MUT-31 | Chỉ mở khoảng trên `L`, bỏ qua kỳ kế đã ghi | VD-34(a) |
| MUT-32 | Chỉ kiểm sức chứa đoạn đầu | VD-34(b) (409 phải đến từ writer, spy không có INSERT) |
| MUT-33 | Bỏ đọc lại chuỗi dưới khóa | VD-34c |
| MUT-34 | Kiểm carry bằng `đỉnh quyền + 1` | VD-35(a) |
| MUT-35 | Bỏ khóa người ở tầng 1 khi ghi kỳ kế | VD-37, VD-38 |
| MUT-36 | Bỏ đọc lại tập người dưới khóa kỳ | VD-37b |
| MUT-37 | `carry` dùng `startDate` cho quyền đổi tại chỗ | VD-36 |
| MUT-38 | `assertPerLineCarryCapacity` đếm số phần tử | VD-36b(a) |
| MUT-39 | Ngày mang sang áp cho mọi quyền có `granted_on` | VD-36c |
| MUT-40 | Người giữ không vào tập hỏi "đang làm việc" | VD-21 (đối chứng không cờ) |
| MUT-41 | `EMERGENCY_ACCOUNT_HOLDER` tính là ưu tiên cao | VD-21(a) |
| MUT-42 | S1 / S2 bỏ mốc bắt đầu khoảng tương lai | VD-18(c), VD-18(d) |
| MUT-43 | Luồng cấp bỏ bước khóa trước cả tập kỳ | VD-34d với `S' < S` |
| MUT-44 | Bỏ điều kiện cùng workspace / bỏ kiểm dòng đích phục vụ ở `s` / tính `e` theo cả `end_date` / bỏ kiểm kỳ kế đã bắt đầu | VD-34(g) / VD-34(i) / VD-34(k) / VD-34(l) |
| MUT-45 | L2 lấy tập người theo hôm nay | VD-35 với spy tập id khóa có `E1` |
| MUT-46 | Khóa nhiều kỳ theo ngày bắt đầu | VD-34e |
| MUT-47 | So `expectedEndDate` với `startDate` | VD-36d(a) |
| MUT-48 | Cắt `N` ở kỳ cũ tại `granted_on` thay `carryStartOf` | VD-36e |
| MUT-49 | Bỏ dạng recovery của `role_flags` | VD-22b(b) |
| MUT-50 | T2 chỉ lấy cặp có quyền | VD-28(b) |
| MUT-51 | `cancelProblem` xét lại `target` | VD-40(a) |
| MUT-52 | Nhu cầu khác lấy từ `need` đã khóa, hoặc bỏ điều kiện nhu cầu khác = 0 / bỏ điều kiện `need` ≤ số khoảng | VD-40(h), (j) / VD-40(i) |
| MUT-53 | Không tính lại `shortfall` sau khi bỏ dòng | VD-40(g) |
| MUT-54 | Bỏ điều kiện 1 (lý do đóng dòng) / 2 / 3 / 4 của khoảng nối lại được; bỏ ghi dấu bỏ chọn | VD-41(n) / (e) / (b4) / (c), (d) / (b2), (b3); bỏ so `created_at`: (p); `changeIn` không ghi dấu: (o); T6 không xét kỳ kế: (q) |
| MUT-55 | T6 chỉ đếm khoảng mở | VD-41(g), (m) |
| MUT-56 | Khoảng nối lại được không vào kiểm sức chứa | VD-41(f): nhận `23514` từ trigger thay 409 |
| MUT-57 | Writer không khóa kỳ của khoảng nối lại được | VD-41b(i) chiều PATCH trước |
| MUT-58 | Bỏ so workspace với dòng kỳ kế ở bước chèn / ở kiểm sức chứa | VD-42(a) / VD-42(b); khi tách sau nhánh bỏ dòng: VD-42(c) |
| MUT-59 | Chi tiết điều chuyển chỉ tra quyền gốc | VD-43(a), (b) |
| MUT-60 | Chuỗi điều chuyển bỏ điều kiện `source = 'RENEWAL_CARRY'` | VD-43(e) |
| MUT-61 | `seatsIdle` không trừ khoảng / `estimatedAnnualCost` bỏ phần khẩn cấp / gói hết seat trống bị bỏ hàng | VD-44(a) |
| MUT-62 | `requireServingLine` chạy trước `keepsSelection` | VD-45 |
| MUT-63 | Bỏ `confirm` (đọc lại người, L2 bước 4) ở `RenewalRecordService.record` / ở tự gia hạn / bỏ kiểm lại ngày dưới khóa ở tự gia hạn | VD-37: chặn ngay sau khi lấy tập người, đổi người phụ trách rồi thả; kiểm lượt hai chạy lại và tập người đã khóa có người mới, ở **từng** service. Ca dời ngày: đổi ngày gia hạn sang tương lai giữa hai lần đọc ⟹ job không ghi gì |
| MUT-64 | Luồng cấp bỏ đọc lại kỳ kế dưới khóa (L4 bước 3) / không chạy lại khi tập đổi | VD-34d, biến thể **chưa** có kỳ kế lúc bắt đầu, kỳ kế được ghi giữa lần đọc và câu khóa; kiểm rollback, chạy lại, lượt hai khóa cả `S`, `S'` |
| MUT-65 | Đóng điều chuyển chỉ xét quyền gốc | VD-38: còn bản mang sang chưa thu hồi ⟹ điều chuyển chưa đóng |
| MUT-66 | Chuyển sang kỳ kế vẫn gửi thông báo | VD-13: đếm thông báo `WORKSPACE_EMERGENCY_SEAT_ENDED` bằng 0 |
| MUT-67 | Bỏ thuê bao chỉ có khoảng khỏi tiền kho / dòng `null` thành 0 / baseline nhập không lọc gói / `occupiedThrough` bỏ kiểm liền nhau / không ánh xạ `23514` / đảo `before`, `after` | VD-46 (a) / (b) / (c) / (d) / (e) / (f) |
| MUT-68 | §5.5-A: tác vụ `COMPLETED` ra `HELD` / đảo thứ tự chọn mắt xích | VD-47(a), (b) / (d) |
| MUT-69 | §5.5-B: vẫn xét `need` đã khóa khi mọi dòng bằng 0 / áp cả khi chỉ bỏ một dòng / bỏ điều kiện quyền hôm nay hoặc Request mở | VD-48(a) / (b) / (e) và unit `cancelProblem` |
| MUT-70 | §5.5-C: header khóa 1 / 1 | VD-48(d) |
| MUT-71 | Writer dùng tập khoảng nối lại đọc **trước** khóa | VD-49 |
| MUT-72 | Tổng `seatsEmergency` cộng cả kỳ đã có kỳ kế | VD-50 |

## 11. Task và thứ tự

Một nhánh `feat/emergency-seat`, một PR, commit theo task. E1 → E2 → E3 → E4 → E5 → E6 → E7; mỗi task chạy unit + integration liên quan trước khi sang task sau; task đổi DTO / mã lỗi (E3, E4, E5, E6) chạy `pnpm openapi:export` và `pnpm test:http` trong cùng commit.

| Task | Nội dung | VD |
| --- | --- | --- |
| E1 | Migration §2 + enum `OffboardingRoleFlag` + model + gate + recovery / Dockerfile — **chỉ kiểm bằng SQL / DB** (VD-9(c) làm bằng SQL trong một giao dịch) | VD-2(b), VD-3(b), VD-3b, VD-4b, VD-4c, VD-9, VD-18, VD-22 (DB), VD-22b, VD-24, VD-30, VD-30b, VD-31, VD-32, VD-33(a) |
| E2 | Facade `CatalogApi` + nhóm A (T1a, T1b, T2, T3, T11); fixture chèn khoảng bằng SQL **kèm** đặt cờ `occupiesSeat = true` trong cùng giao dịch dựng fixture | VD-1(a)–(c) (khoảng chèn bằng SQL), VD-19, VD-25, VD-28 |
| E3 | Writer §3.3 (gồm chuỗi kỳ), khóa L1 ở writer / `resolveAndLock`, L4 (gồm luồng cấp quyền), DTO, lỗi, audit, mapper, hai cờ workspace | VD-1, VD-1b, VD-3(a), VD-4, VD-5…VD-8, VD-6b, VD-21(b)(c), VD-22 (API), VD-23, VD-28b, VD-33(b), VD-34 (riêng (k): chỉ chiều ghi kỳ kế trước), VD-34b, VD-34c, VD-34d, VD-34e, VD-39 |
| E4 | Khóa L2, L3 và `reassignResponsible` trước; rồi §5.3; rồi ghi kỳ kế §5.1 (T6, T7) + thông báo | VD-13…VD-15e (gồm 13b, 14b), VD-19b, VD-27, VD-27b, VD-27d, VD-34(k) chiều chọn dòng trước rồi ghi kỳ kế (cần §5.1) và so hai chiều, VD-35…VD-38 |
| E5 | Đóng dòng, đổi workspace §5.2 + vai hồ sơ nghỉ việc §6 | VD-16, VD-17, VD-21(a), VD-27c |
| E6 | Tiền kho §7 + KPI-4 + DTO + OpenAPI | VD-10, VD-10b, VD-10c, VD-10d, VD-11, VD-12, VD-29 |
| E7 | Seed §8 + hồi quy nhóm B | VD-20, VD-26 |

**Lượt sửa R1** (nhánh cũ, sau khi **gộp** `origin/dev`, không rebase), làm theo thứ tự; đột biến phải chạy: MUT-51 → 67 và các mã cũ prompt R1 nêu:

| Task | Nội dung | VD |
| --- | --- | --- |
| R1a | §5.4-C, §5.4-F, §5.4-G | VD-42, VD-45 |
| R1b | §5.4-A | VD-40 |
| R1c | §5.4-B | VD-41, VD-41b |
| R1d | §5.4-D | VD-43 |
| R1e | §5.4-E, `openapi.json` | VD-44 |
| R1f | Test còn thiếu của bản 0.9.2: VD-10c, VD-10d (vế `evaluatePeriodCosts`), VD-14b, VD-15, VD-15b, VD-15d, VD-15e, VD-16(b) qua job, VD-21(a2), VD-21(a3), VD-34(c), VD-34(e), VD-34(k) chiều chọn trước. VD-13b, 15, 15c, 15d, 35 phải đi qua `RenewalOutcomeService.record` như câu mở đầu §9; VD-16(a) chạy **cả** route một bước | các VD đó, VD-46 |

Lượt đầu (0.9.2): chạy MUT-1…50 trước khi báo xong (integration trên Postgres 17 cục bộ). Ghi `docs/reviews/packages/emergency-seat-2026-12-21/PROGRESS-EMERGENCY-SEAT.md` trên nhánh: SHA cuối, CI, nightly, bảng MUT, bảng GAP. VD-36…36c cần mã làn S nên chạy sau rebase. Sau rebase lên `dev` có làn S: thêm một ca quyền đổi gói tại chỗ đang chờ (`N`) và khoảng cùng tranh seat dòng đích — ghi kết quả vào PROGRESS (GAP nếu hành vi lệch §2.2); thêm đối chứng `N.valid_from = startDate` (VD-41(b) của SPEC-S vẫn xanh, không đổi kỳ vọng).

## 12. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | `DESIGN-0.1.md` (một `license_assignments`) |
| 0.2 | 22/12 | Bảng khoảng, 3 trigger, nhóm đọc A/B/C, chuyển kỳ, VD-1…24 |
| 0.3 | 22/12 | Theo `egm/02`…`05` + `D22-9` |
| 0.4 | 22/12 | Theo `egm/06`: khóa dòng ở guard BEFORE INSERT; workspace `FOR NO KEY UPDATE` ở writer (bỏ vòng chờ với gia hạn); tầng 7a; ràng buộc cờ ↔ khoảng kiểm cuối giao dịch hai chiều, không dùng ngày; hồi tố giữ điểm kết thúc hữu hạn; kiểm carry ở licensing đọc khoảng qua `CatalogApi`; `closeLines` chỉ `ENDED`/`REMOVED` với `closed_on` thực ghi; đỉnh tổng cùng ngày qua hai hàm DB; T4 không bên gọi, thêm KPI-4; tiền dùng `lineMonthPrice` và bảo toàn tổng dòng-tháng; facade trong `CatalogApi`, DTO ở `shared-pool-line`; người giữ rời qua truy vấn riêng; sửa VD-1, VD-10, VD-15, VD-17; thêm VD-4c, 6b, 10b, 10c, 13b, 15b, 19b, 22b, 27, 28, 29; MUT-1…22 |
| 0.5 | 22/12 | Theo `egm/07`: 5b `FOR NO KEY UPDATE` mọi nơi (gồm `resolveAndLock` của PUT / N5) và lý do không vòng chờ khi đổi tên; ràng buộc cờ là lưới an toàn một giao dịch, tuần tự hóa ứng dụng bằng khóa; writer rút ngắn đoạn hữu hạn giữ metadata; §5.1 rút ngắn trước chèn; kiểm carry khoảng trong catalog trên dòng đích thật (`carrySeatsByPlan`, lỗi catalog ánh xạ 409); H2 kiểm từng mốc gồm sổ seat; tổng năm; fixture KPI-4; thêm VD-10d, 15c–15e, 27b–27d, 28b, 30–33; MUT-23…30; E1 chỉ kiểm SQL, E2 đặt cờ |
| 0.6 | 22/12 | Theo `egm/08` và `D22-13`, `D22-17` → `D22-24`: mở khoảng theo chuỗi kỳ khi kỳ kế đã ghi; kiểm sức chứa kỳ kế theo từng ngày; ghi kỳ kế khóa người ở tầng 1, `reassignResponsible` `FOR NO KEY UPDATE`, dòng trước gói; gộp backlog 144 (§5.3); bỏ cột người ghi; tách T1a / T1b, chốt T3; cờ `EMERGENCY_HOLDER_NOT_WORKING` + vai `EMERGENCY_ACCOUNT_HOLDER`; `emergencySeatMinor` là hiệu số; bảng seed có số; sửa VD-6b, 10d, 14, 15, 15c, 15d, 18, 19, 20f, 21, 26, 27…27d, 28b, 29, 30, 32, 33; thêm VD-14b, 30b, 34…38; MUT-6b, 31…42 |
| 0.7 | 22/12 | Theo `egm/09`: L4 khóa nhiều kỳ theo ngày bắt đầu; mốc tập người khi hồi tố; kỳ kế phải cùng workspace và còn phục vụ, chặn ở ngày đóng; tối đa 5 cờ; VD-10 dùng `S1`, tổng 710.000; điều kiện dựng ca gia hạn; `expectedEndDate` so với ngày mang sang; bảng seed đủ gate; thêm VD-34(g)(h), 34d, 37c; MUT-43…45. **Không nhận** Critical "SQL tay chạy song song với PATCH": không route hay job nào chèn khoảng ngoài khóa kỳ + workspace; bắt guard khóa workspace sẽ tạo vòng chờ với ghi kỳ kế |
| 0.8 | 22/12 | Theo `egm/10`: L4 trở lại khóa theo `id`, luồng cấp quyền khóa trước cả tập kỳ (thứ tự theo ngày của 0.7 đụng vòng thu hồi nhiều quyền); `e` tính cả `end_date`; điều kiện dựng VD-14, 15; VD-21 tách fixture; VD-34(i)(k), 34e, 36d, 39; MUT-46, 47; oracle seed khi chạy lại |
| 0.8.1 | 22/12 | Điều phối soát L4, `e` / `s`, VD-34 → VD-36d trên mã `dev`: ghi rõ luồng duy nhất gọi `carryToNextPeriod`; không đổi hành vi |
| 0.9 | 22/12 | Theo `egm/11`: L4 khóa tập kỳ ở `ProvisioningGrantWriter` trước `lockGrantTarget`; `e` chỉ theo ngày đóng dòng, khoảng đi như quyền thường qua khoảng trống giữa hai kỳ (bỏ cách tính theo `end_date` của 0.8); chặn dòng có kỳ kế đã bắt đầu; mốc cắt `N` là `carryStartOf`; thứ tự ba kiểm; dựng lại VD-34d, 34e, 36d, 39; thêm VD-34(l), 36e, MUT-48. **Không nhận:** khóa trước cả tập kỳ ở vòng thu hồi (chính bảng lịch khóa của `egm/11` cho thấy không có vòng chờ khi hai bên còn lại khóa theo `id`); vòng chờ cấp / thu hồi ↔ bàn giao (lỗi có sẵn của luồng khác ⟹ backlog 150) |
| 0.9.1 | 22/12 | Theo `egm/12` (0 Critical, 6 Required): VD-34d nêu cách xác nhận PATCH chờ đúng kỳ; VD-34e bỏ barrier đối xứng, thêm khóa tài khoản; VD-36d(f) đủ seat để dựng; tiền của `N` theo `carryStartOf` + oracle VD-36e; VD-34(k) tách E3 / E4; prompt chạy tới MUT-48 |
| 0.9.2 | 22/12 | Theo EGM của PLAN 1.1 (`egm/14` → `16`). Hàm DB `emergency_seat_line_fits` dùng chung cho S3 và H2, bỏ `CatalogApi.emergencySeatFitsFrom` (chỉ writer dùng); facade nhận id thuê bao, thêm `emergencySeatsOpen` cho T6; recovery thêm dạng cho `role_flags`; trường `emergencySeat` đặt trong `budget.dto.ts` (tránh vòng capability); T2 lấy hợp cặp; seed: hai ca `WAITING_FOR_HEAD` chuyển sang HCN (Owner chốt 22/12), ngân sách HCN 12.000.000, số đo bằng bản seed thử. VD-4b, 19b, 22b, 28 thêm ca; MUT-49, 50 |
| 0.9.3 | 23/12 | Sau review mã `7f6e2b273` và phản biện Opus: thêm §5.4 (hủy / bỏ dòng khi chỉ còn khoảng, nối lại khi gia hạn trễ, khoảng của workspace cũ, chi tiết điều chuyển, số liệu nền ngân sách, gửi lại dòng đang giữ, tài liệu); duyệt GAP-1 (`ledger_opened_on`); `emergencySeatsOpen` ⟹ `emergencySeatsToCarry`; VD-40…46, MUT-51…67; bảng task R1. Theo `egm/19`: dấu bỏ chọn, thứ tự đọc khoảng nối lại, tách khoảng khác workspace trước, payload và mốc ngày của VD, barrier của MUT-63, 64. Theo `egm/20`: điều kiện 4 so `created_at`, dấu ở `changeIn`, T6 bỏ kỳ đã có kỳ kế |
| 0.9.4 | 24/12 | Sau review mã `89bfe4d97` và phản biện Opus: thêm §5.5, VD-47 → VD-50, MUT-68 → MUT-72; làm rõ VD-40(i) có `L2` |
