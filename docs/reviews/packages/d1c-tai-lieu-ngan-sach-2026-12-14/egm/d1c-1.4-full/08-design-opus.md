# egm-design (Opus) — D1c 1.4

Blocker:
- **B1** Vòng capability `budgets` (gate `capability-graph`, R6): version→proposal→attachment→version (helper ô `proposal/form`); version↔attachment (`formAttachmentId` qua `BudgetAttachmentRepo`); cycle⇄attachment (`completeCycleFile`→`CycleRepo`; `ceiling-document.service` đọc tệp, `HAS_ATTACHMENTS`); cycle→version (route mẫu chung). Đề xuất: helper ô xuống `src/infrastructure/spreadsheet/`; chốt nơi đặt "tệp ngân sách"; chạy `pnpm arch:capabilities --module budgets`.
- **B2** N1 enum Prisma ⟹ `budget-attachment.repo.ts:300`, `types.ts:1`, `dto.ts:24,51` vỡ typecheck.
- **B3** Pha 2: `AiFeature` enum DB thiếu `CEILING_DOCUMENT_READING`; P2-4 thiếu `ai-service.types.ts`, `ai-service-simulated-client.service.ts`, `ai-contract-v2.types.ts`.

Major: M1 5 constructor đã ở trần `max-params` 8 (`VersionService`, `BudgetAttachmentCompletion/Declaration`, `BudgetAdjustmentRequestService`, `CycleService`); M2 thư mục `budget/`, `version/` đủ 25 tệp, `version.repo.ts` ~594 dòng, `budget.dto.ts` ~450; M3 `budget-harness.ts` 398/400; M4 tệp chung thiếu (`version.repo`, `cycle.service`, `budget.dto`, `proposal-form.service`, test reserve-after-lock); M5 N2 trước Bảo; M6 thứ tự khóa `budget_attachments` chưa ghi + thiếu test 2 connection (không thấy deadlock); M7 mẫu chung gồm bản nháp đã tách/`REVISION` ⟹ chọn sheet theo `Phiên bản:`; M8 `requestedMinor`; M9 codec `ceiling_document_check`; M10 `clearForm` thiếu tệp completion/removal + VD; M11 VD mức I không có tệp test; M12 mảng lồng cần registry + biên; M13 PDF ghi sau khi gỡ; M14 30 s vs cold start, PDF 10 MiB vs AI 5 MiB base64; M15 hình dạng `ceilingDocumentOf`; M16 đổi hợp đồng gửi/`ASK` làm FE hỏng khi deploy.

Nit: `…7000` thiếu lock_timeout, so `::text`, FK `ON UPDATE CASCADE`; C-26 chỉ `ADJUSTMENT_REQUEST`; nhãn phiên bản; `assertTargetRole`; `HAS_ATTACHMENTS` làm kỳ nháp không bao giờ xóa được (Owner xác nhận); cảnh báo Trần tồn mãi khi nâng Trần; mẫu chung vượt cỡ; ô Excel chưa giới hạn độ dài.

Không lỗi: khóa gửi ∥ gỡ `CYCLE_FORM`; `IN_USE` fail-closed; §3.4b tuần tự qua khóa kỳ; mã lỗi/hàm có sẵn tồn tại; C-1…C-11 đúng.
