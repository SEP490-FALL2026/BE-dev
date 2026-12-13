# C-PAR — Lý do đổi tham số (W6-10)

- **SHA nền:** `f47d0592` (G0)
- **SPEC:** §7.2 (A–G), §10.3; PLAN §3.1 C-PAR, §7 C-PAR, LUẬT 4(a)
- **Migration:** `prisma/migrations/20261213000000_w6_parameter_change_reason/migration.sql` (`ALTER TABLE "parameter_values" ADD COLUMN "reason" TEXT` + CHECK `reason IS NULL OR char_length(btrim(reason)) BETWEEN 1 AND 500`, không `GRANT/REVOKE/OWNER TO`, có comment SQL đảo)
- **Registry (ngoại lệ LUẬT 4a):** `test/support/api-collection-registry-exceptions.ts:54` `itemProperties` đổi thành `['changedByAppUserId', 'from', 'reason', 'until', 'value']` (sắp xếp; hai trường vô hướng thêm vào, trần 20 và phân loại `bounded` không đổi)

## Đối chiếu ca SPEC → test → file:line

| Ca SPEC | Mô tả | Test (`file:line`) | Code (`file:line`) | Trạng thái |
| --- | --- | --- | --- | --- |
| A | Đổi có lý do → 200, lưu `parameter_values.reason`, audit `after.reason` | `src/modules/operating-parameters/parameter-change.service.spec.ts:104-142`; `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:283-295` | `operating-parameters.dto.ts:11-22`; `parameter-change.service.ts:38-75`; `operating-parameters.repo.ts:81-98` | xong-unit (integration viết, chưa chạy) |
| B | Thiếu `reason` → 422 `VALIDATION_ERROR`, không ghi | `src/modules/operating-parameters/parameter-change.service.spec.ts:81-98`; `test/http/operating-parameters/operating-parameters.http-spec.ts:94`; `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:288` | `operating-parameters.dto.ts:11-22` | xong-unit (http/integration viết, chưa chạy) |
| C | `reason` rỗng / `"  "` / > 500 → 422 | `src/modules/operating-parameters/parameter-change.service.spec.ts:82-98`; `test/http/operating-parameters/operating-parameters.http-spec.ts:95-99`; `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:288` | `operating-parameters.dto.ts:14-18` | xong-unit (http/integration viết, chưa chạy) |
| D | History trả `changedByAppUserId` + `reason`, dòng cũ `null` | `src/modules/operating-parameters/public/operating-parameters.api.spec.ts:5-50`; `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:292-298` | `operating-parameters.repo.ts:68-78`; `public/operating-parameters.api.ts:122-141`; `operating-parameters.controller.ts:190-198` | xong-unit (integration viết, chưa chạy) |
| E | Finance đổi khóa của Finance có lý do → 200 | `src/modules/operating-parameters/parameter-change.service.spec.ts:144-166` | `parameter-change.service.ts:38-75` | xong-unit |
| F | SQL CHECK chặn `''`, `'  '`, > 500 (`23514`) | `test/integration/operating-parameters/parameter-reason-schema.integration-spec.ts:30-42` | `prisma/migrations/20261213000000_w6_parameter_change_reason/migration.sql` | integration viết, chưa chạy |
| G | Gate collection xanh với đúng một sửa registry | `test/gates/api-collection-contract.gate-spec.ts` (`pnpm test:gates` 17/17) | `test/support/api-collection-registry-exceptions.ts:54` | PASS |
| Seed | `ai.steps.ts:21` gửi `reason` | `src/cli/seed/steps/ai.steps.spec.ts:29-32` | `src/cli/seed/steps/ai.steps.ts:21-24` | PASS |

## Đột biến

- Bỏ `reason` khỏi `after` audit trong `parameter-change.service.ts` → `parameter-change.service.spec.ts` đỏ 2/10 (Ca A và Ca E); khôi phục lại → 10/10 PASS.

## Kiểm nhanh

- `pnpm prisma:validate && pnpm prisma:generate`: PASS
- `pnpm typecheck`: PASS
- `pnpm exec eslint <19 files>`: PASS
- `pnpm exec prettier --check <19 files>`: PASS
- `pnpm arch:check`: PASS (`3289 modules, 17894 dependencies`)
- `pnpm arch:capabilities --module operating-parameters`: PASS (`0 cycles`)
- `pnpm rules:check`: PASS (`BE: 565 files, 4243 links, 0 errors`)
- `pnpm test:gates`: PASS (`17/17`, `349/349`)
- `pnpm openapi:export`: PASS (`openapi.json | 16 +++++++++++++---`, chỉ `SetParameterBodyDto` & `ParameterHistoryResponseDto`)
- `CI=true pnpm test -- src/modules/operating-parameters src/cli/seed/steps/ai.steps.spec.ts`: PASS (`7/7` suites, `60/60` tests)
- HTTP/Integration specs (`operating-parameters.http-spec.ts`, `operating-parameters-http.integration-spec.ts`, `parameter-reason-schema.integration-spec.ts`, `budget-cycle-lifecycle`, `step-congestion`): đã sửa/viết, chưa chạy ở máy (chờ CI GitHub).
