# egm-codebase-details (Opus) — D1c 1.4

Blocker: B1 `group-is-private` + vòng version→proposal→attachment→version (đề xuất (a) hàm ô xuống `src/infrastructure/spreadsheet/`, (b) tách capability BM-10); B2 vòng `cycle` (route tệp kỳ/mẫu chung/BM-13 đặt ở controller không prefix của `attachment`; đọc `budget_attachments` qua `VersionRepo`/`CycleRepo`; kiểu `VersionFormLine` vào `budget/budget.dto.ts`); B3 N1 typecheck (`budget-attachment.types.ts`); B4 pha 2 enum `AiFeature` + `invocation.types.ts:10` + `invocation-content.json.ts:25-27`.

Major: M1 tên tệp không phải điểm vào nhóm; M2 5 constructor 8 tham số (đề xuất `@Inject` thuộc tính, `lockCycleById` vào `VersionAccessService`); M3 trần thư mục/dòng; M4 thiếu tệp (P1-5 completion/removal; N2 `openapi-example-route-codes-brv2.ts`, `openapi-example-messages-brv2.ts`; P2-4 3 tệp client; P2-3 `cycle.repo.ts`; codec `ceiling_document_check`); M5 422 `formAttachmentId` qua lỗi miền + http-errors (tiền lệ `seat-purchase.http-errors.ts:41-65`), không `ApiException`; M6 tệp chung + test reserve-after-lock; M7 registry mảng lồng (liệt kê 6 khóa + `budgetCycleAttachmentList`); M8 `requestedMinor`; M9 hợp đồng AI theo mẫu v2 (`_Request`/`_Response`), bucket giới hạn, breaker.

Nit: N1 §10.3 dùng `roles` không `directRoles`; N2 "danh mục chữ vi/en", "ADR bảng tệp" không tồn tại; N3 `LIMIT_REACHED` có sẵn, listener BM-13; N4 `ai-assist` T8; expiry không có literal; N5 migration `::text`, `ON UPDATE CASCADE`; N6 đường dẫn §3.6; N7 nhãn PLAN; N8 bảng khóa `budget_attachments`.

Không lỗi: tên hàm/vị trí §0, §2, §3.4b; mã lỗi có sẵn; migration gốc `20261103140100`; mẫu mã CC an toàn cho tên sheet; AI-module tệp tồn tại.
