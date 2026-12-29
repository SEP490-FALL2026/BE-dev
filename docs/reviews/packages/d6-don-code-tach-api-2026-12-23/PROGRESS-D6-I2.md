# Tiến độ Đợt 6 lát I2 — trần usage collector, xóa dữ liệu collector, KPI-1 và self-change (`feat/d6-i2-usage`)

Nhánh `feat/d6-i2-usage` tách từ `origin/int/d6-dev` tại `bfd109dc8e2cb28e65364c80ed345039ce3f5b94` (sau lát J). Mục tiêu tích hợp: `int/d6-dev`.

## I4 — Trần ngày collector và xóa dữ liệu collector

- Migration `20261231016000_usage_value_out_of_range`: thêm giá trị `VALUE_OUT_OF_RANGE` vào enum `"IntakeRejectionReason"` (`prisma/models/usage.prisma`).
- `ai-usage-day.policy.ts`: áp trần theo từng `(máy, công cụ, ngày)` — `MAX_RESPONSES_PER_TOOL_DAY = 50_000`, `MAX_TOKENS_PER_TOOL_DAY = 20_000_000_000`; vượt trần từ chối **riêng ngày đó** với `VALUE_OUT_OF_RANGE` và ghi `intake_rejections`, các ngày hợp lệ cùng lô vẫn nhận bình thường; công cụ ngoài allowlist của lô vượt trần vẫn qua `recordUnlistedTools`.
- `POST /api/v1/devices/:id/usage-corrections` (`UsageCorrectionController`, `UsageCorrectionService`, `UsageCorrectionDto`):
  - Kiểm `deviceExists` (`404 DEVICE.NOT_FOUND`), kiểm chặn tự xóa trên **mọi** đăng ký của chính người gọi trên máy (kể cả đăng ký cũ thuộc phòng ngoài phạm vi phụ trách: `403 USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`), kiểm phạm vi phụ trách hiện hành qua `UsageOverviewScopeService.actingRegistrationsOfDevice` (`403 AUTHORIZATION.FORBIDDEN` với IT phòng khác và IT fallback của phòng đang khóa IT phụ trách).
  - Xóa `ai_usage_days` trong `[from..to]` cho công cụ chọn (cascade `ai_usage_account_days`), ghi audit `COLLECTOR_DATA.CORRECTED` và thông báo `COLLECTOR_DATA_CORRECTED` cho người giữ; lặp lại khi đã xóa hết trả `{ deletedDays: 0 }`; máy gửi lại sau khi xóa nhận lại bình thường.

## I6 — KPI-1 trên tổng quan Super Admin

- Tách `loadYearFigures(year)` dùng chung với `summary(year)` trong `BudgetTableViewService`, bổ sung `softwareSpendSplitOf(year)` trả `(departmentMinor, withoutCostCenterMinor, poolMinor)` một đồng tiền (rỗng trả `0n`, trộn nhiều đồng tiền ném lỗi).
- Xuất `BudgetsDashboardApi` (`src/modules/budgets/public/budgets-dashboard.api.ts`) qua `BudgetsModule`, khai vào `PUBLIC_CONTRACT_EXPORTS` (`test/gates/module-graph.gate-spec.ts`), cho `DashboardsModule` đọc `kpi1` (`kpi1.policy.ts`, làm tròn xuống theo điểm cơ bản bp, kẹp `poolMinor` âm về `0n`, trả `ratioBp: null` khi tổng `P + C + K = 0`).

### GAP-I4 (trần 366 ngày trên `POST /devices/{id}/usage-corrections`)

- Loại: (a) SPEC chưa nêu giới hạn khoảng ngày cho route xóa dữ liệu collector.
- Quyết định: giữ giới hạn `MAX_CORRECTION_RANGE_DAYS = 366` (tránh truy vấn xóa không giới hạn) và sửa lỗi lệch một ngày để tính đúng 366 ngày bao gồm cả hai đầu (`body.to <= addDays(body.from, MAX_CORRECTION_RANGE_DAYS - 1)`).
- R2 (A3): SPEC I4 chỉ trả `403 AUTHORIZATION.FORBIDDEN` khi người gọi không phụ trách / không làm thay phòng nào của người giữ máy. Đã sửa `UsageCorrectionService.assertAllowed` kiểm `scopedRegistrations.length === 0` **trước** khi lọc bỏ lần giữ máy của chính mình; lọc xong rỗng thì `applyInTx` trả `{ deletedDays: 0 }` (không xóa, không ghi audit/thông báo).

### GAP-I6 (`BudgetsDashboardApi` & tiền khác tiền báo cáo)

- Loại: (d) tách facade đọc KPI-1 sang `BudgetsDashboardApi` trên `BudgetsModule` thay vì thêm vào `BudgetsReadApi` hay `BudgetsApi`.
- Lý do: `BudgetsReadFacadeModule` được `WorkerModule` nạp (không controller); `BudgetTableViewService` thuộc tầng `budget-view` của `BudgetsModule`. Xuất `BudgetsDashboardApi` giữ `BudgetsReadFacadeModule` và `WorkerModule` gọn nhẹ không kéo tầng view ngân sách.
- R1 (A4): khi năm ngân sách trộn tiền hoặc có đồng tiền khác tiền báo cáo (`cycle?.currency ?? DONG`), `softwareSpendSplitOf` ghi `Logger.warn` và trả `null`, `GET /dashboards/super-admin` trả `kpi1: null` (HTTP 200) thay vì ném lỗi 500; DTO và `openapi.json` đổi `kpi1` sang nullable.

## I7 — Việc nhỏ (`#25`, `#38`)

- `#38`: thêm mã `SELF_CHANGE_FORBIDDEN` (`403 USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`) ở `IdentityService.resolve` và `IdentityService.endMapping` (`src/modules/usage/identity/identity.service.ts`), kèm ánh xạ lỗi và OpenAPI.
- `#25`: `potentialSavingOf` và `UsageRulesSeatService` (`src/modules/optimization/usage-rules/`) đã tính `realisableAt = 'NEXT_BILLING'` và `realisableOn = earliestReducibleOn` cho thuê bao `K2` cam kết `1` tháng (đã khóa bằng `VD-I7b` trên PostgreSQL). Ghi GAP (d): bổ sung mô tả OpenAPI `.meta({ description })` cho `realisableOn`/`realisableAt` ở `board.dto.ts` và dòng bàn giao `#25` trong `FE-HANDOFF.md`.

## Ví dụ nghiệp vụ & Đột biến

| Mã            | Kiểm tra                                                                                                                                       | Tệp                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| VD-I4         | Từ chối riêng ngày vượt trần `VALUE_OUT_OF_RANGE`, ngày `6_654` / `2.09B` và đúng trần `50_000` / `20B` vẫn nhận                               | `test/integration/usage/usage-correction.integration-spec.ts`                                                                |
| VD-I4b        | Xóa khoảng ngày công cụ, cascade `ai_usage_account_days`, ghi audit + inbox `COLLECTOR_DATA_CORRECTED`, gửi lại `12` nhận lại, lặp lại trả `0` | `test/integration/usage/usage-correction.integration-spec.ts`                                                                |
| VD-I4c        | Đúng trần `50_000` / `20_000_000_000` nhận, vượt `+1` từ chối `VALUE_OUT_OF_RANGE`                                                             | `src/modules/usage/ai-usage/ai-usage-day.policy.spec.ts`                                                                     |
| VD-I4d        | IT Admin từng giữ máy ở phòng ngoài phạm vi bị chặn `403 USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN` cho cả khoảng                                 | `test/integration/usage/usage-correction.integration-spec.ts`                                                                |
| VD-I4e        | IT phòng khác `(a)` và IT fallback khi IT phụ trách bị khóa `(b)` đều nhận `403 AUTHORIZATION.FORBIDDEN` (b vẫn đọc được usage)                | `test/integration/usage/usage-correction.integration-spec.ts`                                                                |
| VD-I6         | `kpi1` ở `GET /dashboards/super-admin` khớp `P`/`C`/`K` với `GET /budgets/summary`, năm rỗng trả `ratioBp: null`                               | `test/integration/dashboards/super-admin-kpi1.integration-spec.ts`, `src/modules/dashboards/super-admin/kpi1.policy.spec.ts` |
| VD-I7, VD-I7c | `resolve` và `endMapping` tự tác động lên chính mình trả `403 USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`                                            | `test/integration/usage/usage-identity-self-change.integration-spec.ts`                                                      |
| VD-I7b        | Thuê bao `K2` cam kết `1` tháng trả `realisableAt = 'NEXT_BILLING'`, `realisableOn = '2027-01-01'`                                             | `test/integration/optimization/ghost-seat-next-billing.integration-spec.ts`                                                  |

| Đột biến                                                                                                          | Kết quả lúc thử                                                                                             |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `MUT-I4` — vượt trần ném lỗi hỏng cả lô                                                                           | `VD-I4` đỏ (`expected 200 "OK", got 500`, `ai-usage-batch.service.ts`). Đã hoàn nguyên.                     |
| `MUT-I4b` — đổi `>` thành `>=` ở `ai-usage-day.policy.ts:91`                                                      | `VD-I4c` đỏ (`ai-usage-day.policy.spec.ts:208` nhận `"VALUE_OUT_OF_RANGE"` thay vì `null`). Đã hoàn nguyên. |
| `MUT-I4c` — dùng `scopeOf` ở `actingRegistrationsOfDevice` và lọc `ownRegistrationIds` theo `actingRegistrations` | `VD-I4d` (`:330`) và `VD-I4e` `(b)` (`:386`) đều đỏ (trả `200` thay vì `403`). Đã hoàn nguyên.              |
| `MUT-I7` — bỏ kiểm tra `actor.employeeId` ở `IdentityService.resolve` & `endMapping`                              | `VD-I7` (`usage-identity-self-change.integration-spec.ts:53`) đỏ (trả `200` thay vì `403`). Đã hoàn nguyên. |

## Kiểm tra trước gộp

- Kiểm sạch migration trên CSDL rỗng `d6_i2_migcheck` (`prisma migrate deploy` + `prisma migrate diff --exit-code`), toàn bộ bộ pre-CI (`typecheck`, scoped `eslint`, `arch:check`, `arch:docs:check`, `rules:*`, `format:check`, `test:gates`, `test:scripts`, `test:discovery`, `build`, HTTP & integration chạm tới).
- `Backend CI` (`52314381915` trên `feat/d6-i2-usage` @ `39fb90f7f6cc1804720813e215380fb07073dcc7`): `success` (đủ 8/8 job).
- Gộp `--no-ff` vào `int/d6-dev` từ `bfd109dc8e2cb28e65364c80ed345039ce3f5b94` → `b207ad3d1545ae4ad73759e3b813b043d1900647`.
