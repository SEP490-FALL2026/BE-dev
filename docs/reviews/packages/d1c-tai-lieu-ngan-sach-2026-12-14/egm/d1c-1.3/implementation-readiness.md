# EGM implementation-readiness — Đợt 1c SPEC/PLAN 1.3 (reviewer egm-implementation-readiness, Sonnet; điều phối chép lại vì persona không có Write)

Kết luận reviewer: **chưa sẵn sàng** cho coder làm không chọn — 6 Critical, 9 Required, 4 Optional, 1 Nit.

## Critical

- **F-1** `buildVersionForm(app, versionId)` không có hợp đồng; mẫu không sửa có Σ `Số chốt` = Σ dòng hệ thống ≠ `base` tùy ý của harness (`BudgetHarness.built` mặc định base 60.000.000, reserve 20.000.000) ⟹ ~31 suite gọi `sendVersion` ra 422 `BASE_MISMATCH`. Đề xuất: helper có `opts { cells, removeRows, addRows, fit }`, `fit` mặc định true (chỉnh dòng `BM10-*` cuối hoặc thêm dòng mã trống để Σ = base, ô `Dự phòng` = reserve, lý do 'fit'); `buildCycleForm`, `buildCeilingForm`; `BudgetHarness.sendVersion(id, account?, { formAttachmentId? })` mặc định gọi `buildVersionForm(fit)` thay `attachedVersionFile`; `attachedVersionFile` giữ cho suite chỉ cần ≥ 1 tệp.
- **F-2** C-16 mâu thuẫn thứ tự bước 2: `requireExplained` chạy trước kiểm lại tệp ⟹ tệp biểu mẫu duy nhất bị gỡ ra `BUDGET_VERSION.ATTACHMENT_REQUIRED`, không phải `VALIDATION_ERROR`. Sửa: kiểm lại tệp **trước** `requireExplained`, hoặc C-16 có thêm 1 tệp `VERSION`. Seam: `jest.spyOn(VersionFormService.prototype, 'read')`.
- **F-3** Mức H = `createHttpContractApp` không có DB ⟹ C-42, C-15 (3 ca), C-17, C-25 phải là I; C-23, C-24 và C-15 "không body" ở H được.
- **F-4** Danh sách tệp thiếu: P1-6b phải S `version-form.types.ts`, `version-form-check.policy.ts`, `version-form.service.ts` (sheet `Kho`, `POOL_RESERVE_CHANGED`), `test/support/budget-form.ts`, `budget-pool-transfer.integration-spec.ts`; P1-5 thêm `test/support/{budget-files,builders/budget.builder}.ts`, `src/cli/seed/steps/budget-files(.spec).ts`, `file-builders.spec.ts`, suite `budget-attachment-access`, `budget-version-attachments`, `budget-annual-check`. P1-4 làm luật chọn sheet + `TOO_MANY_LINES`; P1-6b chỉ tên sheet + mẫu chung; P1-5 làm nhánh `CYCLE_FORM` trong `VersionFormService`.
- **F-5** `budget-pool-transfer.integration-spec.ts` VD-10 PATCH dự phòng kho sau `lockedCycle` khi ENG, DES `APPROVED` ⟹ thành 409 `RESERVE_LOCKED_BY_REVIEW`; SPEC chỉ cho viết lại `reserve-after-lock`. Đề xuất: đặt các phiên bản về `CHANGES_REQUESTED` bằng SQL trước PATCH, giữ kỳ vọng.
- **F-6** `reserveEditable` mới bỏ `!allDepartmentsApproved` (0 phòng ⟹ editable true nhưng PATCH `LOCKED`); thứ tự từ chối chưa nêu. Đề xuất `lockedRefusal`: (1) ceiling-only như cũ; (2) `allDepartmentsApproved || !isReserveOnlyUpdate` ⟹ `LOCKED`; (3) `inReview` ⟹ `RESERVE_LOCKED_BY_REVIEW` (cả khi thiếu lý do / không đổi giá trị); (4) thiếu lý do ⟹ `REASON_REQUIRED`. `reserveEditable = !isPast && (state !== 'LOCKED' || (!allDepartmentsApproved && !inReview))`; `locked.inReview` bắt buộc; `RESERVE_LOCKED_BY_REVIEW` trước `RESERVE_OVER_ALLOCATION`.

## Required

- **F-7** C-49 mâu thuẫn C-39 (DES cũng `SENT` dùng tệp chung ⟹ gỡ 409 `IN_USE`). Sửa: "như C-39 nhưng DES chưa gửi".
- **F-8** C-13 `UNKNOWN_LINE_CODE` ×2 mơ hồ. Định nghĩa: mã không có trong tập, hoặc lần xuất hiện thứ hai trở đi (mỗi hàng thừa một vấn đề, hàng đầu không đánh dấu); C-13: thêm `BM10-99` + nhân đôi `BM10-6`.
- **F-9** Biên "210 hàng" chưa nêu gốc; đề xuất tìm `Số cơ sở` hàng 9…215; có `WRONG_TYPE`/`REQUIRED_EMPTY` ở `Số chốt` ⟹ không phát `BASE_MISMATCH`; `Dự phòng` sai kiểu ⟹ không `RESERVE_MISMATCH`.
- **F-10** `BUDGET_ATTACHMENT.LIMIT_REACHED` **đã có** (`BudgetAttachmentLimitReachedError(limit)`) — dùng lại, không thêm lớp; kiểm khi khai và khi hoàn tất (khóa kỳ); giới hạn "chưa gắn tối đa N" áp như hiện có.
- **F-11** Thiếu hình dạng / status: khai tệp kỳ (201, wire như khai phiên bản, `purpose` bắt buộc, trạng thái kỳ / năm qua), DELETE (200/204, body), `form-check` / `ceiling-document-check` (200, trạng thái phiên bản / kỳ), wire `ceilingDocument.*`, `formCheck.lines[].source` enum, tiền chuỗi hay `{ amount }`. Đề xuất một bảng wire.
- **F-12** Thứ tự sheet mẫu chung (ai nhận `~2`) — đề xuất theo mã CC tăng dần, `Kho` cuối, trùng không phân biệt hoa thường, ký tự cấm ⟹ `_`; mã CC literal trong C-38/C-47 cần `UPDATE cost_centers SET code` ở setup; nhiều sheet cùng khớp ⟹ sheet đầu; ô `Cost Center:` thiếu ⟹ `HEADER_MISMATCH` `actual = null`.
- **F-13** Thứ tự lỗi bước 1 vs lỗi trạng thái: test `budget-cycle-lifecycle` đòi 409 `BUDGET_CYCLE.NOT_LOCKED` khi kỳ chưa khóa. Đề xuất: trước đọc tệp kiểm 404 / trạng thái / kỳ chưa khóa (không khóa), rồi mới 422 `formAttachmentId`.
- **F-14** Sheet `Kho`: `B3` không đọc được ⟹ không cảnh báo, không chặn; chỉ đọc khi tệp `CYCLE_FORM`; thêm `POOL_RESERVE_CHANGED` vào bảng cảnh báo §3.3.
- **F-15** MUT thiếu VD diệt (`IN_USE` hai chiều, `LIMIT_REACHED` `.pdf`, `~2`, khóa kỳ khi khai/gỡ, kỳ khóa chặn `CYCLE` ở pha 1, `detachedAt`, `Kho` khớp không cảnh báo); MUT-6 chỉ nửa "bỏ kiểm lại" quan sát được; MUT-15 không thuộc task nào ⟹ P1-6b; đề xuất MUT-17 (gỡ `CYCLE_FORM` đang dùng), MUT-18 (bỏ `~n`).

## Optional

- **F-16** "Sai mẫu" BM-13 chưa định nghĩa ⟹ mọi lỗi đọc / mẫu ⟹ `unreadable: true`; kho lỗi ⟹ 503.
- **F-17** PUT không đổi gì ở `CHANGES_REQUESTED` có xóa ba cột không ⟹ "mọi PUT thành công".
- **F-18** C-44 có / không lý do đều 409.
- **F-19** `form-template` / `form-check` 404, 409 `VERSION_NOT_EDITABLE`, `FORM_TOO_MANY_LINES` không có VD.

## Nit

- **F-20** `PROMPT-P1-BAO.md` ghi "C-38 → C-46" ⟹ "C-38 → C-49".

## Kiểm được C-38 … C-49 với harness

C-38, C-47 cần đặt mã CC bằng SQL; C-39, C-40, C-43, C-48 cần helper tệp kỳ (`buildCycleForm`, `buildCeilingForm`); C-42 chuyển I; C-44, C-45, C-46 được; C-49 sau F-7; C-26 (M) được bằng SQL tay.
