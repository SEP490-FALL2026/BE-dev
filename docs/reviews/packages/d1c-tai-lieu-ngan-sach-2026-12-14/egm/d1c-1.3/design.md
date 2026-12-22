# EGM design — Đợt 1c SPEC/PLAN 1.3 (reviewer egm-design, Sonnet; điều phối chép lại vì persona không có Write)

0 Critical, 7 Required, 6 Optional, 3 Nit. Tiền / sổ cái không đổi nghĩa.

## Required

- **F1** Khóa kỳ ở route hoàn tất chung + thứ tự khóa đích kỳ chưa đặc tả. `budget-attachment-completion.service.ts:50-82` rẽ `completeProposal`/`completeVersion`, khóa tệp trong nhánh; `budget-attachment-removal.service.ts:29-30` khóa phiên bản rồi tệp, không khóa kỳ. Thứ tự khóa `budgets/README.md:129,137` = kỳ → đề xuất → phiên bản → năm. Fix: nhánh `completeCycleFile` (đọc `cycleId` không khóa ⟹ `lockByYear … UPDATE` ⟹ kiểm `cycle.id` ⟹ khóa tệp ⟹ kiểm luật); DELETE theo `{year}` kiểm `attachment.cycleId == cycle.id` (chặn IDOR chéo năm).
- **F2** Giới hạn 1 `.xlsx` + 1 `.pdf` / 1 `CYCLE_FORM` kiểm lúc khai ⟹ race (hai khai đều thấy 0 `ATTACHED`). Fix: kiểm ở bước hoàn tất (sang `ATTACHED`) dưới khóa kỳ; khai chỉ báo sớm; map `23505` index `CYCLE_FORM` ⟹ 409; VD hai khai + hai hoàn tất.
- **F3** `ceiling-document-check` đọc ngoài giao dịch rồi lưu, không kiểm lại tệp dưới khóa (pha 2 AI 30 s càng rõ). Fix: như gửi phiên bản — trong giao dịch khóa kỳ, kiểm lại `ATTACHED` cùng id, rồi `UPDATE`; lệch ⟹ 409; VD gỡ tệp giữa lúc kiểm.
- **F4** Quyền đọc tệp kỳ: `budgetRecordView` (`budget-attachment.policy.ts:111-133`) cần Cost Center; `budget-attachment-link.service.ts:61-78` nhánh `else` = `assertVersionAccess` ⟹ 404 cho Finance, hoặc rò cho trưởng phòng nếu "sửa" sai. Fix: nhánh `assertCycleAccess` = `FINANCE` hoặc `SPENDING_APPROVER` như `GET /budget-cycles/:year` (`budget-cycles.controller.ts:124-125`); `REMOVED` vẫn tải được; VD + MUT trưởng phòng tải tệp chung.
- **F5** `POOL_RESERVE_CHANGED` trong `formCheck.warnings` lộ dự phòng kho cho trưởng phòng (đọc từ khi gửi, D14-55), trong khi `GET` kỳ chặn trưởng phòng. Fix: lọc cảnh báo này khi `AS_LAST_SENT`; `formCheck.attachmentId` null cho trưởng phòng khi tệp là `CYCLE_FORM`; thêm VD.
- **F6** DB không giữ tính nhất quán `form_attachment_id` (có thể trỏ tệp phiên bản khác / kỳ năm khác / `PROPOSAL`) và `cycle_id` ↔ `organization_id`. Fix: ghi rõ service-only là chủ ý; liệt kê kiểm trong giao dịch gửi (`target`, `versionId`/`cycle.year`, `organizationId`); hoặc trigger nhỏ trên `budget_versions`.
- **F7** Unique 1 `CYCLE_FORM` `ATTACHED` + `IN_USE` ⟹ ngõ cụt: ENG `SENT` dùng X, cần tệp Y sửa sheet DES — không khai Y được, không gỡ X được; lối thoát duy nhất là trả ENG về. Tệp `REMOVED` vẫn tải được nên chặn gỡ dư. Fix (a) bỏ unique, cho nhiều `CYCLE_FORM` `ATTACHED`, Finance chọn qua `formAttachmentId`, giữ `IN_USE`; hoặc (b) cho gỡ, bỏ `IN_USE`. "Đang dùng" = phiên bản `form_attachment_id = X` và `state ∉ {DRAFT, CHANGES_REQUESTED}`.

## Optional

- **F8** Hai vị từ khóa dự phòng (`allDepartmentsApproved` và `inReview`) dễ trôi; gộp một truy vấn theo lô trả `{ approvedAll, inReview }`. Trả về (`version-decision-judge.service.ts:91` chỉ khóa kỳ khi APPROVE) không khóa kỳ — PATCH chỉ có thể 409 muộn, an toàn; ghi rõ.
- **F9** `attachment/*` ⟷ `cycle/*` có thể vòng phụ thuộc nội bộ; đặt nghiệp vụ tệp kỳ ở `cycle/attachment/`, `attachment/*` giữ phần chung; `pnpm arch:check`.
- **F10** Hai `.xlsx` cùng đích chỉ phân biệt bằng `purpose` lúc khai; BM-12 đính nhầm vào `CYCLE` ⟹ `unreadable`; chấp nhận + VD.
- **F11** Chỉ `PUT` ở `CHANGES_REQUESTED` xóa ba cột; thêm / gỡ tệp `VERSION` ở trạng thái đó không xóa. Gom vào một hàm `VersionRepo.invalidateForm`.
- **F12** Mẫu chung 409 `FORM_TOO_MANY_LINES` vì một phòng; ký tự cấm tên sheet `\ / ? * [ ] :`, trùng không phân biệt hoa thường; nhiều sheet cùng mã `Cost Center:` chưa có luật.
- **F13** Hai khái niệm "dự phòng" (phiên bản `reserve` vs kỳ `sharedPoolReserveMinor` + `sharedPoolDelta`); D14-61 chỉ khóa sửa tay, chuyển kho vẫn chạy — ghi rõ.

## Nit

- N1 `formCheck.attachmentId` có thể trỏ tệp `REMOVED` (C-49) — ghi là chủ ý. N2 tệp kỳ cho năm đã qua chưa có luật. N3 câu "cột `purpose` không cần" lẫn trong mục CHECK §3.5.

## Đã kiểm ổn

Gửi ⟷ gỡ tệp `VERSION`; gửi ⟷ gỡ `CYCLE_FORM` (khi làm F1); sửa dự phòng ⟷ gửi (cùng khóa kỳ, C-44 và ca "serializes" đúng); luật kỳ khóa ở service (D15-2) hợp lý; `form_lines` chỉ để đọc.
