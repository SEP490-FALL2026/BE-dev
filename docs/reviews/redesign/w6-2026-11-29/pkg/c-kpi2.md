# C-KPI2 — Trung vị thời gian cấp quyền theo cửa sổ (`KPI-2`) (W6-13)

- **SHA nền:** `74c7432e` (C-POL)
- **SPEC:** §7.4 (A–H, C2–C7, D2, D3), §8.1 (`accessRequestTimingSummaryGet`), §8.4 (`ACCESS_REQUEST.TIMING_SUMMARY_FETCHED`); PLAN §3.1 C-KPI2, §7 C-KPI2 (`W6A-12`, `W6A-22`, `W6A-23`)
- **Số operation:** `481 → 482` (`test/http/platform/openapi-presentation.http-spec.ts:293`)
- **Số câu lệnh:** một transaction đọc `getOrganization`, một query `RequestTimingRepo.factsInWindow`, và `AuditApi.pageOfResources` (bước `NEED` của nhóm `counted`) phân trang `take = 500` — không phụ thuộc số Request. Không thêm provider vào facade worker.
- **Giữ nguyên:** `medianSeconds` và toàn bộ `request-timing.policy.ts` / `.spec.ts` giữ nguyên.

## Đối chiếu ca SPEC → test → file:line

| Ca SPEC | Mô tả | Test (`file:line`) | Code (`file:line`) | Trạng thái |
| --- | --- | --- | --- | --- |
| A | 3 Request 100/200/400 s → trung vị 200 | `request-timing-summary.policy.spec.ts:57,199-219`; `access-request-timing-summary.integration-spec.ts:116-148` | `request-timing-summary.policy.ts:62-68,144-224` | PASS unit (int chờ CI) |
| B | 4 Request chẵn → trung bình hai giữa | `request-timing-summary.policy.spec.ts:58-59` | `request-timing-summary.policy.ts:62-68` | PASS unit |
| C | Bước `NEED` sinh ra đã chờ `NO_DEPARTMENT_HEAD` (không `STEP_WAITING`, gán trưởng phòng `STEP_ASSIGNED_FROM_WAIT` sau ≥1s / 3600s) → trừ khỏi `approvalSeconds`, `totalSeconds`, cộng `excludedHeadWaitSeconds` | `request-timing-summary.policy.spec.ts:72-88`; `request-timing.service.spec.ts:52-136`; `access-request-timing-summary.integration-spec.ts:154-169` | `request-timing-summary.policy.ts:70-108,158-181` | PASS unit (int chờ CI) |
| C2 | Chờ lại giữa chừng (`STEP_WAITING NO_DEPARTMENT_HEAD` → `STEP_ASSIGNED_FROM_WAIT` hoặc `step.decidedAt`) | `request-timing-summary.policy.spec.ts:90-141`; `access-request-timing-summary.integration-spec.ts:171-185` | `request-timing-summary.policy.ts:70-108` | PASS unit (int chờ CI) |
| C3 | Chờ `NO_SPENDING_APPROVER` → không trừ | `request-timing-summary.policy.spec.ts:108-123` | `request-timing-summary.policy.ts:89-97` | PASS unit |
| C4 | `STEP_WAITING NO_DEPARTMENT_HEAD` → người xin lên trưởng phòng (`STEP_NOT_REQUIRED`) → không trừ, không rơi xuống `decidedAt`, `unclosedWaits = 0`, `requesterBecameHeadSteps = 1` | `request-timing-summary.policy.spec.ts:150-169`; `access-request-timing-summary.integration-spec.ts:190-201` | `request-timing-summary.policy.ts:82-88` | PASS unit (int chờ CI) |
| C5 | Sinh ra đã chờ → `STEP_NOT_REQUIRED` (`requesterBecameHead = true`) → không trừ, đếm 1 | `request-timing-summary.policy.spec.ts:170-182`; `access-request-timing-summary.integration-spec.ts:203-215` | `request-timing-summary.policy.ts:82-88` | PASS unit (int chờ CI) |
| C6 | Người xin đã là trưởng phòng lúc gửi (`occurredAt === createdAt`) → không đếm `requesterBecameHeadSteps` | `request-timing-summary.policy.spec.ts:183-195` | `request-timing-summary.policy.ts:83` (`occurredAt > step.createdAt`) | PASS unit |
| C7 | Hai bước `NEED` (nộp lại): gắn sự kiện qua khóa `(after.requestId, after.stepCreatedAt)`; bỏ qua sự kiện mức Request không có `stepCreatedAt` | `request-timing-summary.policy.spec.ts:222-308`; `request-timing.service.spec.ts:62-135` | `request-timing-summary.policy.ts:59-60,162`; `request-timing.service.ts:105-120` | PASS unit |
| D, D2, D3 | `RENEWAL` (`COMPLETED`, `grant_completed_at` rỗng) không vào `counted`, lọc `renewals` theo `approvedAt` trong `[from, to]` múi giờ tổ chức; loại `SERVICE_ACCOUNT` | `request-timing-summary.policy.spec.ts:204,234-308`; `access-request-timing-summary.integration-spec.ts:217-254` | `request-timing-summary.policy.ts:194-205`; `request-timing.repo.ts:85-100` | PASS unit (int chờ CI) |
| E | Request chưa cấp xong không vào `counted` | `request-timing-summary.policy.spec.ts:203`; `access-request-timing-summary.integration-spec.ts:126-135` | `request-timing-summary.policy.ts:172-177`; `request-timing.repo.ts:87-91` | PASS unit (int chờ CI) |
| F | `to − from = 367` / `from > to` / sai UUID / param lạ → 422 `VALIDATION_ERROR` | `request-timing.service.spec.ts:19-31`; `access-request-timing-summary.http-spec.ts:75-92`; `access-request-timing-summary.integration-spec.ts:144-149` | `request-timing.dto.ts:8-27` | PASS unit (http/int chờ CI) |
| G | Chỉ `SUPER_ADMIN` đọc (401/403 cho IT Admin, Finance, Staff, Manager, Spending Approver) | `access-request-timing-summary.http-spec.ts:39-60`; `access-request-timing-summary.integration-spec.ts:138-143` | `request-timings.controller.ts:64` (`@RequireRoles('SUPER_ADMIN')`) | http/int viết, chờ CI |
| H | Đột biến bỏ trừ thời gian chờ → Ca C7 + Service test ĐỎ | Đột biến tay | `request-timing-summary.policy.ts:174-176` | PASS sau khôi phục |

## Đột biến (chạy tay)

- Bỏ trừ `requestExcluded` khỏi `approvals` và `totals` trong `request-timing-summary.policy.ts` → `request-timing-summary.policy.spec.ts` ĐỎ (`expected 11400, received 15000`) và `request-timing.service.spec.ts` ĐỎ (`expected 3600, received 7200`); khôi phục → `3/3` suites `26/26` PASS.

## Kiểm nhanh

- `pnpm openapi:export`: PASS (`openapi.json | 273 +`, chỉ `accessRequestTimingSummaryGet`)
- `pnpm arch:graph && pnpm arch:routes && pnpm arch:docs:check`: PASS (`docs/generated/routes.md: 482 operations`, `module-graph.md` đã cập nhật)
- `pnpm typecheck`: PASS
- `pnpm eslint`: PASS (`0` errors trên tất cả file `timing/`, HTTP/integration specs, manifests)
- `pnpm prettier --check`: PASS
- `pnpm arch:check`: PASS (`3310 modules, 17956 dependencies`)
- `pnpm arch:capabilities --module requests`: PASS (`0` cycles)
- `pnpm rules:check`: PASS (`BE: 565 files, 4243 links, 0 errors`)
- `CI=true pnpm jest src/modules/requests/timing`: PASS (`3/3` suites, `26/26` tests)
- `CI=true pnpm test:gates`: PASS (`18/18` suites, `361/361` tests)
- Kiểm mã nội bộ trên `openapi.json`: `0` kết quả khớp.
- HTTP (`access-request-timing-summary.http-spec.ts`) + Integration (`access-request-timing-summary.integration-spec.ts`): viết xong, chạy trên CI GitHub.
