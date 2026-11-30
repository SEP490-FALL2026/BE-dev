# C-K3 — Bỏ `K3` khỏi enum đầu vào API, giữ ở đầu ra kèm mô tả (W6-15)

- **SHA nền:** `39836d58` (C-KPI2)
- **SPEC:** §7.5 (A–H), §8.2, §8.3; PLAN §3.1 C-K3, §3.2 ngoại lệ LUẬT 4(b), §7 C-K3 (`W6A-18`, `W6A-20`)
- **Ngoại lệ đích danh LUẬT 4(b):** xóa đúng 2 dòng `'PLAN.PROVISIONING_TYPE_NOT_SUPPORTED'` tại `test/support/openapi-example-route-codes-catalog.ts:25` (`applicationCreate`) và `:140` (`planCreate`); **giữ nguyên `:182`** (`planUpdate`).
- **Số operation:** giữ nguyên `482`.

## Kiểm giữ (trước khi sửa)

- `plan.policy.spec.ts`, `provisioning.policy.spec.ts`, `revocation.policy.spec.ts`: **`3/3` suites `153/153` PASS** (`plan.policy.ts:79`, `provisioning.policy.ts:109-111`, `revocation.policy.ts:48` giữ nguyên cho dữ liệu `K3` cũ).
- Đếm test đổi kỳ vọng ngoài danh sách SPEC §7.5: `0` (chỉ đúng 3 file integration đã liệt kê `plan-http`, `contract-link-integrity`, `application-intake-http`). `offboarding-departure.integration-spec.ts:286-290` giữ nguyên không sửa; 4 file đặt `K3` bằng SQL (`provisioning-grant-http`, `provisioning-revocation-open`, `expiry-system-revocation`, `k4-key-pool-grant`) giữ nguyên, kiểm trên CI GitHub.

## Đối chiếu mã trước–sau (`PLAN.PROVISIONING_TYPE_NOT_SUPPORTED`)

| Operation | Trước | Sau |
| --- | --- | --- |
| `applicationCreate` | 422 `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` | Gỡ khỏi controller (`application-intake.controller.ts:40`) & manifest `:25`; Zod trả `422 VALIDATION_ERROR` |
| `planCreate` | 422 `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` | Gỡ khỏi `SHAPE_EXAMPLES` / `DECLARE_INVALID` (`plans.controller.ts`) & manifest `:140`; Zod trả `422 VALIDATION_ERROR` |
| `planUpdate` | 422 `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` | **Giữ nguyên** ở `UPDATE_INVALID` + manifest `:182` (cho gói `K3` cũ còn trên DB qua `PlanService.update`) |

## Đối chiếu ca SPEC → test → file:line

| Ca SPEC | Mô tả | Test (`file:line`) | Code (`file:line`) | Trạng thái |
| --- | --- | --- | --- | --- |
| A | `POST /plans` gửi `K3` → 422 `VALIDATION_ERROR` | `plan.dto.spec.ts:30-42`; `plan-declaration.http-spec.ts:112`; `plan-http.integration-spec.ts:279-285` | `plan.dto.ts:17,40` | PASS unit (http/int chờ CI) |
| B | `PATCH /plans/:id` thân `K3` → 422 `VALIDATION_ERROR`; riêng gói `K3` cũ vẫn giữ `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` | `plan.dto.spec.ts:40`; `plan-declaration.http-spec.ts:128`; `contract-link-integrity.integration-spec.ts:81`; `plan-http.integration-spec.ts:768-779` | `plan.dto.ts:55`; `plan.service.ts:218-236` | PASS unit (http/int chờ CI) |
| C | `GET /plans?provisioningType=K3` → 422 `VALIDATION_ERROR` | `plan.dto.spec.ts:41`; `plan-declaration.http-spec.ts:187` | `plan.dto.ts:96` | PASS unit (http chờ CI) |
| D | `PUT /access-requests/:id/assessment` `K3` → 422 `VALIDATION_ERROR` | `assessment.dto.spec.ts:68-75`; `plan-declaration.http-spec.ts:196-202` | `assessment.dto.ts:105` | PASS unit (http chờ CI) |
| E | `POST /applications` gói đầu `K3` → 422 `VALIDATION_ERROR` | `plan-declaration.http-spec.ts:204-213`; `application-intake-http.integration-spec.ts:185` | `plan.dto.ts:40` (dùng chung ở `application-intake.dto.ts`) | http/int viết, chờ CI |
| F | `openapi.json`: mọi enum trong `requestBody` & `parameters` có `0` giá trị `"K3"` | `test/http/platform/openapi-input-enums.http-spec.ts:67-93` + quét trực tiếp `openapi.json` (`k3In=0`) | 10 DTO tách input/output | PASS `openapi.json` + HTTP chờ CI |
| G | Đọc gói `K3` cũ đặt bằng SQL → 200 `provisioningType: 'K3'` | `plan-http.integration-spec.ts:768-779`; `offboarding-departure.integration-spec.ts:286-290` | `plan.dto.ts:18,145` | int viết, chờ CI |
| H | Enum đầu ra giữ `"K3"` kèm `description` ở 8 DTO + `request-ticket.dto.ts:52` | `plan.dto.spec.ts:57-59`; `openapi-input-enums.http-spec.ts:95-119` + quét `openapi.json` (`k3Out=34, k3OutNoDesc=0`) | `plan.dto.ts:145`, `assessment.dto.ts:239`, `contract.dto.ts:136`, `requestable-software.dto.ts:78`, `expiry.dto.ts:47`, `my-software.dto.ts:28`, `provisioning.dto.ts:236`, `subscription-renewal.dto.ts:190`, `offboarding.dto.ts:238`, `request-ticket.dto.ts:52` | PASS unit & `openapi.json` + HTTP chờ CI |

## Đột biến (chạy tay)

- Thêm lại `'K3'` vào `provisioningTypeInput` ở `src/modules/catalog/plan/plan.dto.ts` → `plan.dto.spec.ts` ĐỎ `1/10` (`refuses K3 on declare, update, and list query inputs`); khôi phục → `10/10` PASS.

## Kiểm nhanh

- `pnpm openapi:export`: PASS (`ops=482`, `k3In=0`, `k3Out=34`, `k3OutNoDesc=0`)
- `pnpm typecheck`: PASS
- `pnpm eslint` (20 file chạm C-K3): PASS (`0` errors)
- `pnpm prettier --check`: PASS
- `pnpm arch:check`: PASS (`3311 modules, 17957 dependencies`)
- `pnpm rules:check`: PASS (`BE: 565 files, 4243 links, 0 errors`)
- `pnpm arch:routes && pnpm arch:docs:check`: PASS (`docs/generated/routes.md: 482 operations`)
- `CI=true pnpm jest` trên các module liên quan: PASS (`193/193` suites, `2082/2082` tests)
- `CI=true pnpm test:gates`: PASS (`18/18` suites, `361/361` tests)
- HTTP (`plan-declaration`, `openapi-input-enums`, `openapi-response-examples`) + Integration (`plan-http`, `contract-link-integrity`, `application-intake-http`, `offboarding-departure`, 4 file `K3` SQL): chạy trên CI GitHub.
