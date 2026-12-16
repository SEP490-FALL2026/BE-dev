# Phản biện độc lập N2 (Opus, chỉ đọc) — nguyên văn — 16/12/2026

Phản biện diff `c7c48d0b6...b14f184` (src, test, docs/rules) so với SPEC 1.5 §3, §4.6, §4.9, §4.11. Tôi chỉ đọc, không sửa tệp và không chạy test hay đột biến.

Kết luận chung: mảng quyền tải tệp, so tiền BM-10 với số xin và khóa dự phòng khi gửi phiên bản đồng thời **không có lỗ Critical**. Có 1 điểm Required (lệch hợp đồng mã lỗi) và một số Nit.

1. **Required** — `src/modules/budgets/cycle/cycle.policy.ts:209`. `lockedRefusal` chỉ trả `RESERVE_LOCKED_BY_REVIEW` khi `isReserveOnlyUpdate(update)` đúng. SPEC §4.9 (D15-27) đặt bước (2) "đổi dự phòng **và** `inReview`" trước bước (3) "đổi thứ khác ngoài dự phòng ⟹ `LOCKED`".
   - Ca lỗi: kỳ khóa, ENG đang `SENT`. Finance PATCH `{ sharedPoolReserve, priorities, reason }` hoặc `{ sharedPoolReserve, annualCeiling, reason }`. Kết quả là 409 `BUDGET_CYCLE.LOCKED`, trong khi theo thứ tự SPEC phải là `BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW`. FE dựa vào mã lỗi sẽ không biết lý do thật là đang chờ duyệt.
   - Test unit `cycle.policy.spec.ts:73` ("mixed fields while inReview stay LOCKED") lại ghi kỳ vọng trái SPEC. Luật dự án cấm coder tự đặt kỳ vọng như vậy.
   - Cần Owner chốt cách hiểu (2)/(3), rồi sửa code hoặc ghi D-n.

2. **Nit** — Thứ tự lỗi khi gửi `ASK`: `budget-adjustment-request.service.ts:83` gọi `checkedAskForm` (đọc kho và phân tích workbook) trước `requireHead` (`:171`), kiểm năm hết hạn và khóa kỳ.
   - Ca lỗi: trưởng phòng ENG gửi `ASK` với `costCenterId` = DES, kèm BM-10 lệch tổng. Kết quả là 422 `FORM_INVALID`, đáng ra là 403 `BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD`. Năm đã hết cũng ra 422 `FORM_INVALID` thay vì `BUDGET.YEAR_ENDED`.
   - Khác mẫu `ProposalFormService.precheck`, vốn kiểm Cost Center rồi mới đọc tệp. SPEC chỉ đòi kiểm "trước giao dịch `write`", nên đây là nhiễu mã lỗi, không phải lỗ quyền: tệp vẫn phải do chính người gọi tải lên.

3. **Nit** — Đua giữa kiểm BM-10 và việc bỏ / hết hạn tệp: `ask-form.service.ts:39`, `proposal-form.service.ts:93`.
   - Ca lỗi: giao dịch đọc của `AskFormService` đã commit (tệp còn `UPLOADED`). Ngay sau đó, `POST /budget-attachments/{id}/discard` hoặc sweeper hết hạn commit và xóa object `final`. `forms.read` gặp object thiếu nên trả `UNREADABLE`, và người dùng nhận 422 `BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID` (lỗi `FILE_UNREADABLE`) thay vì `BUDGET_ATTACHMENT.NOT_ATTACHABLE`.
   - Toàn vẹn dữ liệu vẫn đúng: binder khóa `FOR UPDATE` ở tầng 11b và thấy `DISCARDED` / `EXPIRED` nên trả 422 và rollback. Chỉ có mã lỗi gây hiểu nhầm.

4. **Nit** — `formAttachmentId` trỏ vào tệp `.pdf` / `.docx` (đích `ADJUSTMENT_REQUEST`, đã `UPLOADED`) thì không bị chặn bằng lỗi riêng. `uploadedFormOf` không kiểm đuôi, nên kết quả là `FORM_INVALID` / `FILE_UNREADABLE`. SPEC §4.6 ghi "BM-10 phải `.xlsx`" nhưng không nêu mã lỗi, nên chỉ là lệch kỳ vọng nhẹ.

5. **Nit** — Hàng `11b` trong `docs/rules/database-business.md:137` chưa liệt kê đủ nơi khóa `budget_attachments`: thiếu `proposal-attachment-binder.service.ts`, `budget-attachment-discard.service.ts`, `budget-attachment-expiry.service.ts` (`SKIP LOCKED`). Tôi đã kiểm cả ba vẫn khóa tệp sau cùng (hoặc chỉ khóa tệp), nên không có vi phạm thứ tự khóa hay deadlock thật. Chỉ là bảng khóa chưa đầy đủ.

6. **Nit** — `adjustment/budget-adjustment-request.repo.ts:125` (capability `adjustment`) đọc thẳng bảng `budget_attachments` qua `this.prisma.budgetAttachment`, không qua `BudgetAttachmentRepo`. Đã có tiền lệ ở `budget/version.repo.ts:565`, nên không phá gate, nhưng lệch hướng "đọc tệp trong `BudgetAttachmentRepo`" mà §4.6 dùng cho phần tra Cost Center.

7. **Nit** — Ở `budget-attachment-completion.service.ts:150-152`, mọi đích khác `PROPOSAL` / `ADJUSTMENT_REQUEST` đều rơi vào `completeVersion` với `record.versionId!`. Enum đã có `CYCLE` / `CYCLE_FORM`. Nếu có tệp kỳ được khai trước khi nhánh `completeCycleFile` vào, hoàn tất sẽ gọi `lockEditable(null)` và trả 500, không phải 4xx. Nhánh này hiện chưa có route khai tệp kỳ nên chưa chạm tới được. Đây là bẫy cho làn sau.

8. **Nit** — `test/integration/budgets/budget-cycle-reserve-review-lock.integration-spec.ts:63-92`: các ca C-45 → C-46 → C-46b → C-60 phụ thuộc trạng thái để lại của ca trước (ENG trả về, gửi lại, duyệt, ký; DES gửi). Chạy riêng một ca (`-t C-46b`) hoặc đổi thứ tự sẽ đỏ hay xanh giả. Khi chạy MUT-19 / MUT-22 trên CI, phải chạy cả file.

9. **Nit** — Ở `budget-attachment-link.service.ts:66`, tệp `ASK` còn `UPLOADED` vẫn tải được bởi người tải lên dù họ đã thôi làm trưởng phòng. Hành vi này giống tệp đề xuất có sẵn và không lộ gì cho người khác, nhưng §4.6 không nói đến.

**Đã kiểm và không thấy lỗi:**

- **Quyền tải `ADJUSTMENT_REQUEST`:** Finance qua `roles`; trưởng phòng hiện tại của Cost Center gửi qua `headedCostCenters`; Người duyệt chi và trưởng phòng khác nhận 404. Đúng C-25 / MUT-9, có test I.
- **Quyền khai / hoàn tất:** `RequireRoles('MANAGER')` cộng `requireHeadOfAnyUnit`. Nhánh hoàn tất kiểm `roles` chứ không kiểm `directRoles`, nên người chỉ có grant bị chặn đúng ý SPEC dù route chung là `RequireRolesOrGrants`. Bỏ tệp chỉ cho người tải lên và chỉ với `AWAITING_UPLOAD` / `UPLOADED`. Tệp `ATTACHED` không gỡ được: route gỡ chỉ cho phiên bản, kiểm `versionId`.
- **Tiền:** `checkProposalForm` so ô Tổng với số xin (`TOTAL_MISMATCH`) và Tổng với tổng các dòng (`TOTAL_ROW_MISMATCH`), cùng đơn vị đồng; C-22 bắt được MUT-8.
- **Binder:** khóa `lockManyAsc` theo `id` tăng sau kỳ → CC-year → chèn đề nghị; kiểm đích, `UPLOADED`, người tải. Sweeper dùng `SKIP LOCKED`, bỏ tệp khóa từng hàng: không có deadlock.
- **Khóa dự phòng:** PATCH đọc `inReview` sau `budget_cycles FOR UPDATE`. `VersionService.send` khóa kỳ `FOR UPDATE` (`lockCycleOf`) trước `setSent`, và `setSent` là chỗ duy nhất đưa phiên bản vào `SENT`. Hai luồng nối tiếp nhau đúng. Công thức `reserveEditable` và thứ tự `inReview` trước `allDepartmentsApproved` đúng (C-60 / MUT-22); `APPROVED` không bị tính là đang chờ (C-46b / MUT-19).

**Phạm vi đã xem:** toàn bộ diff `src/` và `docs/rules` (2.134 dòng) cùng diff test integration / http. Ở SHA `b14f184` đã đọc: `budget-attachment-{completion,link,discard,expiry,declaration,uploads.controller,reads.controller,repo}`, `proposal-attachment-binder`, `proposal-sender`, `proposal-form.{service,policy}`, `budget-facts.service` (các hàm head), `version.service.send`, `version-access.lockCycleOf`, `cycle.{service,policy,repo}`, `version.repo` (`setSent` / `setApprovedByAdjustment`), `access-token-verifier.port`, `test/support/budget-ask-form.ts`. Đối chiếu SPEC §0–4.11 và các hàng C-21..25, C-44..46b, C-60, MUT-8/9/14/19/22.
