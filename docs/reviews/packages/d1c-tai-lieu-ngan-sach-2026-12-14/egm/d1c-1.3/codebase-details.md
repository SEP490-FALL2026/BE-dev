# EGM codebase-details — Đợt 1c SPEC/PLAN 1.3 (reviewer egm-codebase-details, Sonnet; điều phối chép lại vì persona không có Write)

2 Critical, 12 Required, 6 Optional, 4 Nit. Điều phối đã kiểm lại 2 Critical trên code: **đúng**.

## Critical

1. **Trưởng phòng không đọc được `GET /budget-versions/{id}`**: `budget-facts.service.ts` `requireVersionReader` chỉ cho Finance + Người duyệt chi (403 `NOT_A_READER`); `version-view.service.ts:30-34`. C-17 và "trưởng phòng đọc `formCheck.lines`" sai. `wire(record)` không nhận actor, được `update`/`send` gọi lại.
2. **BM-13 qua `ImportTemplateContributions` không dùng nguyên trạng**: `IMPORT_TEMPLATE_KINDS` tuple đóng + `IMPORT_TEMPLATE_ROLES` (`policies/public/policies.types.ts:10-29`); `import-template.service.ts:72-100` sheet cố định `BM-10`/`Dữ liệu`, bố cục bảng + sheet "Hướng dẫn", tên tệp `mau-<kind>.xlsx`; cần `sampleRows`. Chọn: mẫu dạng bảng một dòng (sửa `policies`) hoặc service riêng như BM-12.

## Required

3. 422 dạng chung là `details.issues = [{ code, path }]` (`zod-validation.pipe.ts:15`), không phải `details.field`.
4. `BUDGET_ATTACHMENT.LIMIT_REACHED` có sẵn (`BudgetAttachmentLimitReachedError(limit)`); đuôi sai = 422 `BUDGET_ATTACHMENT.TYPE_NOT_ALLOWED` `{ allowed }`; chỉ `IN_USE` mới.
5. `requireExplained` đếm `countAttachedFiles` chỉ tệp `VERSION` (`version-access.service.ts:106-110`, `version.repo.ts:548-550`) ⟹ gửi bằng `CYCLE_FORM` vẫn 422; `version-access.service.ts` thiếu ở P1-5.
6. Nơi gửi phiên bản / `ASK` thiếu trong §3.6: `test/support/builders/budget.builder.ts` (gọi `versions.send` thẳng), `budget-files.ts`, `budget-lifecycle-guards.integration-spec.ts:309`, `budget-transfer.integration-spec.ts`, `test/http/budgets/budget-adjustment-requests.http-spec.ts`; seed `ASK` ở `src/cli/seed/steps/budget-adjustment-requests.steps.ts` (+ spec), không phải `budget.steps.ts`. Các spec khác qua `h.sendVersion`.
7. "Helper `formAttachmentId`" không có — `budget.dto.ts` có hằng riêng `proposalFigures` + `requireFormInAttachments` riêng tư; giới hạn 1–10 không phải 1–5; `budget.dto.ts` và `adjustment-request/budget-adjustment-request.{errors,http-errors}.ts` thiếu ở P1-6.
8. `cycle/cycle.repo.ts` thiếu ở P1-6b (`CycleRecord`, `lockById`, ghi `ceiling_document_check`).
9. `ceilingDocument` thêm vào `cycleSchema` rò sang list (`cycleSummarySchema = omit(priorities)`), create/update/open; có thể phá test r3 F-017 (số câu lệnh list) — chỉ ở `get` + `package`, đọc theo lô.
10. Xóa kỳ nháp có tệp `CYCLE` vướng FK `RESTRICT` (23503, không ánh xạ) — cần luật.
11. §3.4b thứ tự từ chối (`LOCKED` > `RESERVE_LOCKED_BY_REVIEW` > `REASON_REQUIRED`); SQL "như ca serializes" đặt `DRAFT`, không phải `CHANGES_REQUESTED` — VD-2 cần phiên bản được tính `allocatedOfYear` (`budget-facts.repo.ts:114`); `beforeAll` + ca serializes phải gửi bằng form.
12. CHECK liên quan `target` là **4** (`target_owner`, `proposal_status`, `uploaded_target`, `removed_target`), không phải 5.
13. "Một lần `carriedOverRowsOf`": tên thật `CarriedOverContributions.rowsOf`; sàn dùng `totalsByGroup` tự đọc lại và bỏ dòng ≤ 0 — cần helper tính tổng từ rows; quyết dòng ≤ 0 có vào mẫu không.
14. `cellText` đã export; `normalizeLabel` riêng tư; `BM10_MAX_BYTES` ở `proposal-form.service.ts:28`; nên dùng `openWorkbook` (`infrastructure/spreadsheet/workbook`) + hằng riêng BM-12 (arch:check).

## Optional

15. Gỡ tệp phiên bản là `POST …/attachments/:id/removal` — tệp kỳ nên theo (không `DELETE`).
16. Không có route liệt kê tệp kỳ; `assertCanRead` cho đích khác `PROPOSAL` vào `assertVersionAccess` ⟹ 404; C-25 "mã từ chối" thực là 404 `BUDGET_ATTACHMENT.NOT_FOUND`.
17. Codec JSON trong `VersionRepo` (`toRecord` thuần) — theo cách `ProposalRepo` `@Inject` codec.
18. Một `CYCLE_FORM` + `IN_USE` ⟹ không thay tệp chung sau khi ENG gửi (trùng design F7).
19. Khai tệp `ADJUSTMENT_REQUEST` `RequireRolesOrGrants` vs gửi đề nghị `RequireRoles('MANAGER')`; `assertTargetRole` dùng `directRoles`.
20. Prisma cần `@relation("…")` có tên cho quan hệ thứ hai `form_attachment_id`.

## Nit

N1 tên sheet không phân biệt hoa thường (mã CC `[A-Za-z0-9._-]`, không ký tự cấm). N2 PUT `NOTHING` có xóa ba cột không. N3 dùng hằng `PROPOSAL_FORM_LINES_MAX` cho 200. N4 năm đã qua khi khai / gỡ tệp kỳ (`BudgetCycleYearPastError`).

## Đúng (đã xác nhận)

Thứ tự khóa `VersionService.send`; `planCycleChange`/`lockedRefusal`/`allDepartmentsApprovedOf`/`approvedYearsOf`/`costCentersApprovedInYear(s)`; mã có sẵn `BUDGET.VERSION_NOT_EDITABLE`, `BUDGET_CYCLE.LOCKED`, `NOT_ATTACHABLE`; mã mới chưa có trong code; migration `…7000`/`…7100` không đụng số; trigger khớp mô tả §3.5.3.
