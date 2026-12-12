# C-POL — Tải bản chính sách đã xuất bản (Markdown / HTML) (W6-12)

- **SHA nền:** `cc2e4b63` (C-AUD Commit 2)
- **SPEC:** §7.3 (A–H), §8.1 (`policyDocumentGet`), §8.3, §8.4 (`POLICY.DOCUMENT_DOWNLOADED`); PLAN §3.1 C-POL, §7 C-POL (`T-W6-18`)
- **Số operation:** `480 → 481` (`test/http/platform/openapi-presentation.http-spec.ts:293`)
- **Route raw (`@RawResponse()`):** khai `'policyDocumentGet 200'` trong `BODYLESS_RESPONSES_REDESIGN_W6`; error manifest `policyDocumentGet` với `404` (`POLICY.NOT_FOUND`, `POLICY.VERSION_NOT_FOUND`) và **`409` (`POLICY.NOT_PUBLISHED`)**.

## Đối chiếu ca SPEC → test → file:line

| Ca SPEC | Mô tả | Test (`file:line`) | Code (`file:line`) | Trạng thái |
| --- | --- | --- | --- | --- |
| A | `GET /policies/:code/document` mặc định `markdown` bản hiện hành → 200, header UTF-8 + `attachment; filename="<code>-v<n>.md"` | `policy-document.policy.spec.ts:34-65`; `policies-document.http-spec.ts:90-100` | `policy-document.policy.ts:21-46`; `policy-reading.dto.ts:28-38`; `policy-reading.controller.ts:100-143` | PASS unit (http chờ CI) |
| B | `?version=1` tải đúng bản đã xuất bản số 1 | `policies-document.http-spec.ts:102-108` | `policy-reading.controller.ts:132`; `policy-reading-query.service.ts:42-53` | http viết, chờ CI |
| C | Chính sách chưa xuất bản → **409** `POLICY.NOT_PUBLISHED` | `policies-document.http-spec.ts:122-127` | `policy-reading.controller.ts:122`; `library.http-errors.ts:41` | http viết, chờ CI |
| D | `version=99` → 404 `POLICY.VERSION_NOT_FOUND`; mã lạ → 404 `POLICY.NOT_FOUND` | `policies-document.http-spec.ts:129-137` | `policy-reading.controller.ts:115-121`; `library.http-errors.ts:21-24` | http viết, chờ CI |
| E | `format=html` HTML tự chứa, không script/style ngoài, thoát `& < > " '` mọi chuỗi | `policy-document.policy.spec.ts:67-111`; `policies-document.http-spec.ts:110-120` | `policy-document.policy.ts:8-19,48-87` | PASS unit (http chờ CI) |
| F | `?format=pdf`, `version=abc`, param lạ → 422 `VALIDATION_ERROR` | `policy-document.policy.spec.ts:121-137`; `policies-document.http-spec.ts:139-146` | `policy-reading.dto.ts:28-38` | PASS unit (http chờ CI) |
| G | Mọi vai đã đăng nhập đọc được (`@AuthenticatedOnly()`) | `policies-document.http-spec.ts:74-88` (401 + 6 vai 200) | `policy-reading.controller.ts:101` | http viết, chờ CI |
| H | Chỉ bản xuất bản: có bản 1 xuất bản + bản 2 nháp (qua route `PUT /draft`) → tải hiện hành ra bản 1, `version=2` → 404, chữ nháp không lộ | `test/integration/policies/policy-document-published-only.integration-spec.ts:14-58` | `policy-reading-query.service.ts:42-53`; `library.repo.ts:147-164` (`versionNumber: { not: null }`) | integration viết, chờ CI |

## Đột biến (chạy tay)

- Sửa tạm `HTML_ESCAPES['<']` thành `'<'` trong `policy-document.policy.ts` → `policy-document.policy.spec.ts` ĐỎ 1/9 (Ca E `escapes HTML special characters`); khôi phục `'&lt;'` → `9/9` PASS.

## Kiểm nhanh

- `pnpm openapi:export`: PASS (`openapi.json | 199 +`, chỉ `policyDocumentGet`)
- `pnpm typecheck`: PASS
- `pnpm eslint` (8 file chạm): PASS (`0` errors)
- `pnpm arch:check`: PASS (`3307 modules, 17933 dependencies`)
- `pnpm arch:capabilities --module policies`: PASS (`0` cycles)
- `pnpm rules:check`: PASS (`BE: 565 files, 4243 links, 0 errors`)
- `pnpm arch:routes && pnpm arch:docs:check`: PASS (`docs/generated/routes.md: 481 operations`)
- `CI=true pnpm jest src/modules/policies`: PASS (`12/12` suites, `107/107` tests)
- `CI=true pnpm test:gates`: PASS (`18/18` suites, `361/361` tests)
- Kiểm mã nội bộ trên `openapi.json`: `0` kết quả khớp.
- HTTP (`policies-document.http-spec.ts`) + Integration (`policy-document-published-only.integration-spec.ts`): viết xong, chạy trên CI GitHub.
