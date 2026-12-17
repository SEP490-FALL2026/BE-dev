# SPEC Đợt 4 (Đ4) — Chữ hiển thị phía BE và đổi gói tại chỗ trong cùng thuê bao — bản 0.2 (Owner đã chốt §9 — `D16-AU`, `D16-AV`; trước EGM) — 17/12/2026

> - **Nền code:** `origin/dev` `787e8af0f`. **Điều kiện code:** làn T sau khi Đợt 3 làn B merge; làn S sau khi Đợt 3b merge (cùng vùng `licensing/provisioning`).
> - **Thẩm quyền:** `QĐ` → BRD → SPEC này → PLAN. Phạm vi `D16-AS`; R9 theo `D16-AN`, `D16-AT` (đổi tại chỗ, không migration).
> - **Trạng thái:** Owner đã duyệt thiết kế và chốt §9 (17/12). Chưa chạy EGM.
> - Nguồn research: `.dev/docs/d4-2026-12-17/RESEARCH-OPUS-CHU-MAN-HINH.md` (subagent Opus, chỉ đọc) + điều phối tự kiểm R9.

## 0. Thuật ngữ

| Từ                | Nghĩa                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| Đổi gói           | Request `GRANT` cá nhân khai "thay cho" một quyền đang giữ (`switchFromAssignmentId`, `QĐ-127b`).         |
| Quyền nguồn `L`   | Hàng đang sống của chuỗi quyền được khai "thay cho" (`AssignmentChainRepo.liveSuccessorOf`).              |
| Đổi tại chỗ       | Đổi gói mà gói mới được cấp trên **cùng thuê bao** với `L` (hai dòng khác nhau, cùng tier — R3 Đợt 3).    |
| Đổi khác thuê bao | Đổi gói còn lại: cấp gói mới xong mở thu hồi `L`, hạn ngày cấp + 2 ngày làm việc (`QĐ-127d`, giữ nguyên). |
| Làn T / S         | T = chữ (BE), S = đổi tại chỗ.                                                                            |

## 1. Phạm vi

| Mã  | Việc                                                                                                                                                  | Nguồn                  | Làn | Migration |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --- | --------- |
| R1  | Nhãn audit "Mở tác vụ thu hồi…" ⟹ "Tạo tác vụ thu hồi…"                                                                                               | FB-17                  | T   | không     |
| R2  | Chuẩn hóa chữ tiếng Việt dịch máy: chữ thông báo, nhãn audit, nhãn tham số, một message                                                               | FB-18                  | T   | không     |
| R3  | Mô tả tham số tiếng Việt theo một mẫu; mô tả `REVOCATION_DUE_WORKING_DAYS`; bỏ chữ "Ân hạn"                                                           | FB-18, FB-22           | T   | không     |
| R4  | Mô tả OpenAPI: `groundsNote` (mã/số quyết định), `available` (tổng cho mọi phòng), `submissionDeadline` (hạn chót), `openedAt` (ngày mở nhận đề xuất) | FB-18, FB-09, FB-08    | T   | không     |
| R5  | Khoảng ngày màn xem mức sử dụng: tối đa 1 năm **theo lịch** thay 366 ngày cố định                                                                     | FB-14, `D16-AV`        | T   | không     |
| R9  | Đổi gói tại chỗ trong cùng thuê bao                                                                                                                   | BACKLOG 108, `QĐ-127e` | S   | không     |

**Không có phần BE (FE làm, ghi vào tài liệu API cho FE §8):** FB-08 nhãn màn kỳ ngân sách; FB-09 nhãn số 750 triệu; FB-14 câu chữ trên màn ("Chọn ngày bắt đầu và ngày kết thúc, tối đa 1 năm"); FB-17 chữ nút; FB-18 "Xem trước tác động", "Căn cứ có thẩm quyền"; FB-23 nút "Xem chi tiết" (route `GET /department-transfers/{id}` đã có, `transfers.controller.ts:154-172`; ngày hiệu lực đã chặn quá khứ, `transfer.policy.ts:61-68`).

**Ngoài phạm vi:** BUG-09 (dời Đợt 6, D4-6); seed dữ liệu usage Claude (Đợt 7, D4-5); thêm trường "ngày bắt đầu nhận đề xuất" (D4-1 không chọn B); giới hạn 366 ngày của nhập báo cáo hãng và các màn báo cáo khác (`vendor-import.types.ts:18`, `revocation-sla.dto.ts:8`, `board.policy.ts:64`, `request-timing.dto.ts:8`) giữ nguyên.

## 2. Hiện trạng đã kiểm (`787e8af0f`)

### R1–R4

- Nhãn audit "Mở tác vụ thu hồi…": `audit/action-catalog/audit-action-catalog-licensing.types.ts:229`, `-personnel.types.ts:56,177`, `-devices.types.ts:120,138`, `-optimization.types.ts:78`. `audit-action-catalog.policy.spec.ts:12-13` chỉ kiểm nhãn không rỗng, ≤ 120 ký tự.
- Nhãn tham số `operating-parameters/parameter-definitions.policy.ts` (vd. `:199` "Hạn thu hồi thường", `:294` "Ân hạn cho ghế mới cấp", `:318` "Ân hạn trước khi gỡ ghost seat"); mô tả phần lớn tiếng Anh (`:88`, `:100`, …; `parameter-definitions-budget.types.ts:11,24,36,48,59`). Ghim ở `parameter-definitions.policy.spec.ts:102,230-260,327,341-343,352`.
- Chữ thông báo `notifications/inbox/notification-text/notification-texts-*.types.ts`; ghim ở 6 spec chữ thông báo (`notification-text.*.spec.ts`).
- `groundsNoteBodySchema` (`personnel/personnel-grounds.dto.ts:22`) không có `.meta({ description })`.
- `submissionDeadline` là **hạn chót** (`budgets/cycle/cycle.dto.ts:68`, `cycle-deadline.policy.ts:22`); kỳ có `openedAt` (giờ Finance mở kỳ). `available` = Trần − dự phòng hiệu lực (`cycle.dto.ts:59-62`).
- `MAX_RANGE_DAYS = 366` (`usage/usage-overview/usage-overview.types.ts:19`): một báo cáo của hãng phủ tối đa 1 năm tính cả năm nhuận.
- Hạn thu hồi nghỉ việc = ngày làm việc cuối (`departure-deadline.policy.ts:8-10`), điều chuyển = `max(effectiveOn, today)` (`transfer-effect.policy.ts:23-34`); `REVOCATION_DUE_WORKING_DAYS` (mặc định 5) chỉ cho `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` (`revocation-open.policy.ts:6-7`) và thu hồi ghế ít dùng (`decision-reclaim.service.ts:62`).

### R9

- Chặn hiện có: `licensing/provisioning/tasks/provisioning-replacement.service.ts:21-56` ném `ProvisioningSwitchSameSubscriptionError` ⟹ 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` khi thuê bao đích nằm trong `forwardSubscriptionsHeldFrom(switchFrom)`; gọi từ `provisioning-grant-writer.service.ts:108` (`lockGrantTarget`).
- Lý do kỹ thuật của chặn: EXCLUDE `license_assignments_personal_no_overlap` (`20261113000600_licensing_machine_account_flag/migration.sql:36-41`): một người không có hai quyền cá nhân chồng ngày trên **cùng** `COALESCE(subscription_id, plan_id)`. Luồng đổi khác thuê bao cấp mới trước rồi thu hồi cũ sau ⟹ cùng thuê bao sẽ chồng ngày.
- Assignment của tác vụ cấp được ghi **lúc mở tác vụ** (`createGrantAssignment`, `effectiveFrom: today`, `provisioning-grant-writer.service.ts:135-165`); hoàn tất ghi `granted_on`; thất bại / hủy đặt `failed_at` / `cancelled_at` (`assignment.service.ts:344-355`, `grant-cancellation/provisioning-cancellation.service.ts:149`).
- Kết thúc quyền: `AssignmentEndService.end(tx, actor, { assignment, until, taskId })` (`assignment/assignment-end.service.ts:48-55`), audit `LICENSE_ASSIGNMENT.ENDED` mang `revocationTaskId`. Guard DB cho đổi `valid_until` của hàng chưa thất bại / chưa hủy, kể cả đặt lại `NULL` (`20261231005200_personnel_drop_transfer_grace/migration.sql:59-96`).
- Sau khi cấp xong: `PlanSwitchRevocationService.afterGrantCompleted` (`requests/plan-switch/plan-switch-revocation.service.ts`) tìm `liveSuccessorOf`; không có ⟹ ghi `NOTHING_TO_REVOKE`.
- Chi phí K2 tính theo seat-ngày của từng dòng (seat-tháng); ngân sách Request đổi gói kiểm theo toàn bộ gói mới (`QĐ-127c`).

## 3. Luật nghiệp vụ

### R1 — Nhãn audit

Đổi `label` (không đổi mã action) ở 6 vị trí §2: "Mở tác vụ thu hồi …" ⟹ "Tạo tác vụ thu hồi …" (giữ phần đuôi của từng nhãn).

### R2 — Chữ dịch máy

Đổi đúng các chuỗi ở bảng §3.R2 (chuỗi cũ theo research; coder đối chiếu bằng `git grep` trên SHA bắt đầu — lệch ⟹ `GAP` vùng thường). Không đổi mã thông báo, mã audit, khóa tham số, mã lỗi.

| #   | Tệp (dưới `src/modules/`)                                                                                                                        | Cũ                                                       | Mới                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | `notifications/…/notification-texts-subscription.types.ts:35`                                                                                    | "Thuê bao tới điểm điều chỉnh"                           | "Thuê bao đến mốc điều chỉnh số seat"                        |
| 2   | cùng tệp `:8`, `:11`                                                                                                                             | "đã tới điểm điều chỉnh của kỳ"                          | "đã đến mốc điều chỉnh của kỳ"                               |
| 3   | cùng tệp `:64`                                                                                                                                   | "Cảnh báo đỏ (để biết):"                                 | "Cảnh báo khẩn (để theo dõi):"                               |
| 4   | `notification-texts-mf1-it.types.ts:229`; `notification-texts-subscription.types.ts:8,66,378,380,383`                                            | "IT Admin phụ trách dùng được"                           | "IT Admin phụ trách đang làm việc"                           |
| 5   | `notification-texts-licensing.types.ts:219`                                                                                                      | "cửa sổ gửi yêu cầu gia hạn mở từ"                       | "có thể gửi yêu cầu gia hạn từ ngày"                         |
| 6   | `notification-texts-org.types.ts:52,54,56`                                                                                                       | "bị từ chối truy cập từ"                                 | "bị chặn truy cập từ"                                        |
| 7   | `notification-texts-mf1-sla.types.ts:149`                                                                                                        | "Có người đang tồn nhiều bước"                           | "Có người đang tồn đọng nhiều bước duyệt"                    |
| 8   | `notification-texts-ops.types.ts:67`                                                                                                             | "Phiếu tự đóng vì hết thời gian mở lại"                  | "Phiếu tự đóng vì đã quá hạn mở lại"                         |
| 9   | `notification-texts-subscription.types.ts:250`                                                                                                   | "Việc kho mới: chi phí trống vượt 10 %"                  | "Cần xử lý kho: chi phí seat trống vượt 10%"                 |
| 10  | `audit/action-catalog/audit-action-catalog-licensing.types.ts:48`                                                                                | "Mở đầu việc kích hoạt trên thiết bị"                    | "Tạo việc kích hoạt trên thiết bị"                           |
| 11  | cùng tệp `:109`                                                                                                                                  | "Mở cửa sổ gia hạn phân bổ bản quyền"                    | "Bắt đầu thời gian được gửi yêu cầu gia hạn"                 |
| 12  | `audit-action-catalog-requests-steps.types.ts:144`                                                                                               | "Mở sai lệch đối soát hóa đơn…"                          | "Ghi nhận sai lệch đối soát hóa đơn…"                        |
| 13  | `audit-action-catalog-optimization.types.ts:114`                                                                                                 | "Thay thế đề xuất… bởi hồ sơ mới hơn"                    | "Đề xuất… được thay bằng hồ sơ mới hơn"                      |
| 14  | cùng tệp `:30`, `:120`                                                                                                                           | "Leo thang đề xuất…", "Nâng cấp mức cảnh báo"            | "Chuyển cấp trên xử lý đề xuất…", "Nâng mức cảnh báo"        |
| 15  | `audit-action-catalog-devices.types.ts:78`                                                                                                       | "Xoay vòng credential collector"                         | "Đổi khóa truy cập định kỳ của collector"                    |
| 16  | `audit-action-catalog-requests.types.ts:108`                                                                                                     | "Định tuyến các dòng chi tiết…"                          | "Phân luồng duyệt các dòng của yêu cầu nhóm"                 |
| 17  | `audit-action-catalog-personnel.types.ts:24`                                                                                                     | "Mở thời gian ân hạn… sau chuyển phòng ban"              | giữ, thêm hậu tố " (dữ liệu cũ)"                             |
| 18  | `src/app/messages/requests-spend.messages.ts:221`                                                                                                | "Chưa đến cửa sổ thời gian cho phép gửi yêu cầu gia hạn" | "Chưa đến thời gian được gửi yêu cầu gia hạn"                |
| 19  | chữ thông báo dùng lẫn "ghế / chỗ / seat" (`notification-texts-licensing.types.ts:326`, `notification-texts-subscription.types.ts:191-215, 238`) | —                                                        | "seat" (D4-3): "ghế", "chỗ" ⟹ "seat" trong mọi chữ thông báo |

### R3 — Tham số

- Mọi `label` và `description` trong `operating-parameters/parameter-definitions.policy.ts` và `parameter-definitions-budget.types.ts` viết tiếng Việt, mô tả theo mẫu: "<Việc gì> — <đơn vị> — <tính từ mốc nào> — <áp cho ai/luồng nào>." (§9 D4-2).
- `REVOCATION_DUE_WORKING_DAYS`: nhãn "Hạn thu hồi quyền (ngày làm việc)"; mô tả "IT Admin phải thu hồi xong trong vòng X ngày làm việc kể từ ngày tạo tác vụ (ngày tạo là ngày 1), khi người dùng trả lại, trưởng phòng báo không cần, quyền hết thời hạn hoặc trưởng phòng quyết định thu hồi ghế ít dùng. Nghỉ việc và điều chuyển không dùng tham số này: hạn là ngày làm việc cuối / ngày hiệu lực."
- Nhãn `:294` "Ân hạn cho ghế mới cấp" ⟹ "Số ngày chưa xét ghế mới cấp"; `:318` "Ân hạn trước khi gỡ ghost seat" ⟹ "Số ngày báo trước khi thu hồi ghế ít dùng"; `:139` ⟹ "Số ngày trước ngày kết thúc được gửi yêu cầu gia hạn"; `:223`, `:235` ⟹ "Nhắc điều chỉnh gói tháng trước ngày thanh toán", "Nhắc điều chỉnh gói năm trước hạn báo hủy"; `:330`, `:345` ⟹ "Lịch chạy quy tắc phát hiện lãng phí (dữ liệu sử dụng)".
- Không đổi khóa, giá trị mặc định, khoảng cho phép.

### R4 — Mô tả OpenAPI

- `groundsNoteBodySchema.meta({ description: 'Số hoặc mã quyết định / văn bản làm căn cứ (vd. "QĐ nghỉ việc số 12/2026"); không tải văn bản gốc.' })`.
- `cycle.dto.ts`: `submissionDeadline` "Hạn chót nộp đề xuất (ngày cuối; kỳ khóa từ ngày hôm sau)"; `openedAt` "Thời điểm Finance mở kỳ — từ đây phòng bắt đầu nộp đề xuất"; `available` "Tổng ngân sách còn lại cho **tất cả** phòng ban cộng lại (Trần trừ dự phòng hiệu lực); không chia cho từng phòng".
- Sinh lại `openapi.json`.

### R5 — Khoảng ngày tối đa 1 năm theo lịch (`D16-AV`)

1. `usage/usage-overview/usage-overview.policy.ts` `resolveRange`: thay phép so `daysBetween(from, to) + 1 > MAX_RANGE_DAYS` bằng `to > lastDayOfYearSpan(from)`, với `lastDayOfYearSpan(from)` = (ngày cùng tháng–ngày của năm sau; nếu `from` là 29/02 thì 01/03 năm sau) − 1 ngày. Vi phạm ⟹ vẫn `RANGE_TOO_LONG` ⟹ 422 `USAGE_OVERVIEW.RANGE_INVALID` (mã không đổi).
2. Hàm thuần mới đặt cạnh `resolveRange` (cùng tệp policy hoặc `src/core/business-date.ts` nếu dùng chung — chọn tệp policy, không đụng `core`).
3. `MAX_RANGE_DAYS = 366` giữ làm trần số phần tử của mảng trong DTO (`usage-employee.dto.ts:48,69`) — một năm lịch không bao giờ quá 366 ngày.
4. Mô tả lỗi và mô tả query `from`/`to` trong OpenAPI: "Khoảng tối đa 1 năm theo lịch (ngày kết thúc không quá ngày bắt đầu + 1 năm − 1 ngày)". Sinh lại `openapi.json`.
5. Ghi chú comment JSDoc của `resolveRange` cập nhật theo luật mới.

### R9 — Đổi gói tại chỗ trong cùng thuê bao

1. **Khi nào:** tác vụ cấp của Request đổi gói, ghế cá nhân K2, thuê bao đích `S` thuộc `forwardSubscriptionsHeldFrom(switchFrom)` (đúng chỗ hiện đang ném `SWITCH_SAME_SUBSCRIPTION`). Mọi ca khác giữ nguyên luồng hiện có.
2. **Điều kiện** (kiểm trong giao dịch mở tác vụ, sau khóa đích thuê bao, theo thứ tự; vi phạm ⟹ 409, không ghi gì):
   - (a) `L` khóa `FOR UPDATE`; còn mở (`valid_until`, `failed_at`, `cancelled_at` rỗng) và `valid_from < hôm nay` ⟹ ngược lại `PROVISIONING.SWITCH_IN_PLACE_NOT_READY` (`details.reason` = `NOT_OPEN` | `STARTED_TODAY`).
   - (b) `L` không có tác vụ `REVOKE` sống (mọi nguồn) ⟹ ngược lại `PROVISIONING.SWITCH_SOURCE_BUSY` `details.revocationTaskId` (D4-7).
   - (c) `L` không phải quyền theo vai (Đợt 3b, `role_right = false`) ⟹ ngược lại `SWITCH_IN_PLACE_NOT_READY` `reason = ROLE_RIGHT`.
   - (d) Dòng của gói mới khác dòng của `L` (GH-1 đã bảo đảm khác gói).
3. **Ghi** (cùng giao dịch mở tác vụ, thay cho việc ném lỗi): kết thúc `L` ngày `hôm nay` (`AssignmentEndService` mở rộng nhận nguyên nhân `{ planSwitchRequestId }` thay `taskId`; audit `LICENSE_ASSIGNMENT.ENDED` `after: { validUntil, planSwitchRequestId, inPlace: true }`), **rồi** giữ chỗ / mua seat và ghi Assignment mới như hiện có (`valid_from = hôm nay`). Seat của `L` về _Trống_ ở dòng cũ từ hôm nay.
4. **Hoàn tất cấp:** `afterGrantCompleted` nhận biết đổi tại chỗ (quyền nguồn đã kết thúc bởi chính Request này) ⟹ ghi kết quả `mode = 'IN_PLACE'`, không mở tác vụ thu hồi.
5. **Tác vụ cấp thất bại hoặc bị hủy** (trước khi hoàn tất): trong cùng giao dịch, **mở lại `L`** (đặt `valid_until = NULL`, audit `LICENSE_ASSIGNMENT.REOPENED` `after: { planSwitchRequestId }`) — chỉ khi `L.valid_until` vẫn là ngày do bước 3 ghi và audit bước 3 cùng `planSwitchRequestId`. Dòng cũ hết seat (đã cấp cho người khác) ⟹ trigger sức chứa từ chối ⟹ 409 `PROVISIONING.SWITCH_RESTORE_NO_SEAT`, tác vụ giữ nguyên trạng thái; IT giải phóng/mua seat rồi làm lại (D4-8).
6. **Tiền:** không thêm luật — seat-tháng tự tính `L` tới hết hôm qua trên dòng cũ, quyền mới từ hôm nay trên dòng mới; ngân sách Request đã kiểm theo toàn bộ gói mới (`QĐ-127c`). Hóa đơn chênh của hãng (`REDUCE`/`TOP_UP`) giữ `QĐ-115j`.
7. **Thứ tự khóa:** giữ chuỗi hiện có của tác vụ cấp: nhân viên → tác vụ thu hồi sống của `L` (bước (b) cần nó không tồn tại) → Request → thuê bao → dòng → plan → Assignment (`L` rồi Assignment mới). Thất bại / hủy: thuê bao → `L` như `AssignmentEndService.lock`.
8. **Gỡ** `ProvisioningSwitchSameSubscriptionError` và mã `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (D4-9): mọi ca đích nằm trong `forwardSubscriptionsHeldFrom` đi qua §R9.1–R9.3. EGM kiểm có ca cùng thuê bao nào nằm ngoài §R9.1 không (vd. hàng chuỗi chưa bắt đầu, ghế dịch vụ); có ⟹ giữ mã cho ca đó.

## 4. Migration

Không có.

## 5. Ví dụ nghiệp vụ (`VD-n`)

Mặc định R9: thuê bao Figma `S` tier Organization, dòng `L1` (gói "Org – Collab") và `L2` (gói "Org – Full"), IT X phụ trách; nhân viên E giữ `L` trên `L1` từ 01/12; Request đổi gói sang "Org – Full" thay cho `L` đã duyệt; hôm nay 17/12.

| VD    | Cho                                                        | Khi                                                                                                                                                                                                                        | Thì                                                                                                                                                                                                              | Mức                           |
| ----- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| VD-1  | `L2` còn 1 seat _Trống_                                    | X mở tác vụ cấp                                                                                                                                                                                                            | 201; `L.valid_until = 17/12`; Assignment mới trên `L2` `valid_from = 17/12`; `L1` _Trống_ +1, `L2` _Trống_ −1; không tác vụ `REVOKE`; audit `LICENSE_ASSIGNMENT.ENDED` có `planSwitchRequestId`, `inPlace: true` | I                             |
| VD-2  | như VD-1                                                   | X hoàn tất tác vụ                                                                                                                                                                                                          | kết quả đổi gói `mode = IN_PLACE`; không tác vụ thu hồi                                                                                                                                                          | I                             |
| VD-3  | `L2` hết seat, body có `purchase`                          | X mở tác vụ                                                                                                                                                                                                                | 201 như VD-1, lần mua `TOP_UP` trên `L2`                                                                                                                                                                         | I                             |
| VD-4  | `L` có tác vụ `REVOKE` `RETURN` sống                       | X mở tác vụ                                                                                                                                                                                                                | 409 `SWITCH_SOURCE_BUSY`; `L` không đổi                                                                                                                                                                          | I                             |
| VD-5  | `L.valid_from = 17/12`                                     | X mở tác vụ                                                                                                                                                                                                                | 409 `SWITCH_IN_PLACE_NOT_READY` `STARTED_TODAY`                                                                                                                                                                  | I                             |
| VD-6  | sau VD-1                                                   | X ghi tác vụ thất bại                                                                                                                                                                                                      | `L.valid_until = NULL`; Assignment mới `failed_at`; `L1`, `L2` về như trước VD-1; audit `REOPENED`                                                                                                               | I                             |
| VD-7  | sau VD-1                                                   | Request bị hủy khi tác vụ đang mở (luồng hủy hiện có)                                                                                                                                                                      | như VD-6 (`cancelled_at`)                                                                                                                                                                                        | I                             |
| VD-8  | sau VD-1, seat _Trống_ cuối của `L1` đã cấp cho người khác | X ghi thất bại                                                                                                                                                                                                             | 409 `SWITCH_RESTORE_NO_SEAT`; tác vụ, `L`, Assignment mới không đổi                                                                                                                                              | I                             |
| VD-9  | Đổi gói sang gói ở thuê bao khác `S2`                      | X mở rồi hoàn tất                                                                                                                                                                                                          | như hiện có: tác vụ thu hồi `L` `PLAN_SWITCH` hạn ngày cấp + 2 ngày làm việc (hồi quy)                                                                                                                           | I                             |
| VD-10 | sau VD-2, chốt seat-tháng 12/2026                          | đọc seat-tháng                                                                                                                                                                                                             | `L` trên `L1` 01–16/12; quyền mới trên `L2` 17–31/12; không ngày nào tính hai lần                                                                                                                                | I                             |
| VD-13 | R5, hôm nay 17/12/2026                                     | (a) `from = 2026-01-01`, `to = 2026-12-31`; (b) `from = 2026-01-01`, `to = 2027-01-01`; (c) `from = 2027-03-01`, `to = 2028-02-29`; (d) `from = 2028-02-29`, `to = 2029-02-28`; (e) `from = 2028-02-29`, `to = 2029-03-01` | (a) hợp lệ (365 ngày); (b) `RANGE_TOO_LONG` (luật cũ cho qua, 366 ngày); (c) hợp lệ (366 ngày); (d) hợp lệ; (e) `RANGE_TOO_LONG`                                                                                 | U (+ I: một ca 422 qua route) |
| VD-11 | R1–R3                                                      | đọc nhãn audit, nhãn/mô tả tham số, chữ thông báo đổi                                                                                                                                                                      | đúng chuỗi mới; mã không đổi                                                                                                                                                                                     | U                             |
| VD-12 | R4                                                         | `openapi.json`                                                                                                                                                                                                             | các description mới có mặt                                                                                                                                                                                       | U (drift)                     |

## 6. Đột biến bắt buộc (`MUT-n`)

| MUT   | Đột biến                                                                    | VD phải đỏ            |
| ----- | --------------------------------------------------------------------------- | --------------------- |
| MUT-1 | Bỏ kiểm tác vụ thu hồi sống (§R9.2 b)                                       | VD-4                  |
| MUT-2 | Không kết thúc `L` trước khi ghi quyền mới                                  | VD-1 (lỗi chồng ngày) |
| MUT-3 | Không mở lại `L` khi thất bại                                               | VD-6                  |
| MUT-4 | `afterGrantCompleted` không nhận biết đổi tại chỗ (ghi `NOTHING_TO_REVOKE`) | VD-2                  |
| MUT-5 | Kết thúc `L` ngày mai thay hôm nay                                          | VD-10                 |
| MUT-6 | R5 quay lại `daysBetween(from, to) + 1 > 366`                               | VD-13 (b)             |
| MUT-7 | R5 bỏ ca 29/02 (lấy "29/02 năm sau")                                        | VD-13 (d)(e)          |

## 7. Làn, người, thứ tự

| Làn | Việc                   | Người | Bắt đầu khi       |
| --- | ---------------------- | ----- | ----------------- |
| T   | R1 → R2 → R3 → R4 → R5 | Bảo   | Đợt 3 làn B merge |
| S   | R9                     | Neon  | Đợt 3b merge      |

## 8. Sau merge (điều phối)

Tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`): R4 các description; R5 luật "tối đa 1 năm theo lịch" (FE chặn chọn tương ứng, câu chữ mới); FB-08/09/14/17/18/23 đổi trên FE (nhãn và nút); R9: đổi gói cùng thuê bao nay được, mã lỗi mới `SWITCH_IN_PLACE_NOT_READY`, `SWITCH_SOURCE_BUSY`, `SWITCH_RESTORE_NO_SEAT`. Docs: QĐ mới thay `QĐ-127e` (đổi tại chỗ), sửa `QĐ-115j` câu "chưa hỗ trợ".

## 9. Quyết định (Owner 17/12 — `D16-AU`, `D16-AV`)

| D     | Quyết định                                                                            |
| ----- | ------------------------------------------------------------------------------------- |
| D4-1  | A: BE chỉ sửa mô tả; FE ghi "Hạn chót nộp đề xuất" + "Mở nhận đề xuất lúc {openedAt}" |
| D4-2  | Dịch toàn bộ mô tả tham số sang tiếng Việt theo mẫu §R3                               |
| D4-3  | "seat" mọi nơi trong chữ thông báo (thay "ghế", "chỗ")                                |
| D4-4  | C: khoảng ngày tối đa 1 năm theo lịch (R5)                                            |
| D4-5  | Seed usage Claude ở Đợt 7                                                             |
| D4-6  | BUG-09 dời Đợt 6                                                                      |
| D4-7  | R9: `L` có tác vụ thu hồi khác ⟹ chặn 409                                             |
| D4-8  | R9: tác vụ cấp thất bại / hủy ⟹ mở lại `L` (409 nếu dòng cũ hết seat)                 |
| D4-9  | Gỡ `SWITCH_SAME_SUBSCRIPTION` nếu §R9.1 phủ đủ ca (EGM kiểm)                          |
| D4-10 | Làn T: Bảo (sau làn B Đợt 3); làn S: Neon (sau Đợt 3b)                                |
