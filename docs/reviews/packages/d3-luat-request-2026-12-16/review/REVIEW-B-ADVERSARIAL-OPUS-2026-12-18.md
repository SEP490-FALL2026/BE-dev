# Phản biện đối kháng Opus — làn D3-B (`feat/d3-b` `3263bdb5a..79c0df8d1`) — 18/12/2026 — nguyên văn

**Phản biện đối kháng (Opus): làn D3-B, `feat/d3-b` `3263bdb5a..79c0df8d1`**

Tôi chỉ đọc qua `git show` / `git diff` / `git grep` trên đúng SHA, không chạy test, không sửa tệp.

## Required

**R-1 — B3 bỏ kiểm VND trước khi so tổng BM-10. Đây là lỗi về tính đúng của tiền.**

- Vị trí: `src/modules/budgets/proposal/ask-form.service.ts:42-56` (`checkReviewExplanation`).
- So với khuôn 1c: `check()` ở dòng 33 gọi `await this.forms.requireVnd(tx)` trước `uploadedFormOf`. `checkReviewExplanation` không gọi `requireVnd`. Đường đề xuất (`proposal-form.service.ts:61`) cũng gọi `requireVnd`.
- Ca lỗi: tổ chức có tiền tệ báo cáo khác VND, ví dụ USD (2 chữ số lẻ). Trưởng phòng nhập `knownNeedsToYearEnd.amount = "120000.00"`, tức amountMinor = 12 000 000 xu. BM-10 (mẫu VND) có Tổng 12 000 000 đồng.
  - Kết quả hiện tại: `read(form, 12000000n)` thấy khớp, trả 200 và lưu BM-10 với "Tổng khớp", dù hai số thuộc hai đơn vị tiền khác nhau.
  - Ca ASK và đề xuất cùng điều kiện thì trả lỗi `BudgetCurrencyError`.
- Trái với: SPEC R10 §2 ("Mẫu tệp của 1c là khuôn để chép"), R10.3 (so Tổng = amount), PLAN B3 ("theo `AskFormService.check` của 1c").

**R-2 — B1 thiếu ca test mà SPEC/PLAN bắt buộc.**

- Vị trí: `test/integration/budgets/department-budget-cycles.integration-spec.ts:64-69` (VD-45c).
- Ca 404 với UUID lạ có test. Ca thứ hai của VD-45c thì không có: "phòng có thật **chưa từng có Cost Center** (tạo bằng `createDepartment` trực tiếp) ⟹ 200, `items = []`, `total = 0`". Test hiện chỉ gọi `des`, mà `des` đã có Cost Center.
  - Nhánh `if (ids.size === 0) return pageOf([], 0, …)` ở `department-cycles.service.ts:37` vì vậy không có test nào chạy qua. Sửa nhánh này thành trả cặp mặc định hay 404 thì test vẫn xanh.
- PLAN "Sửa 0.5" B1 yêu cầu test "phân trang (2 Cost Center trong một năm với `pageSize = 1`)". Không có test nào như vậy: VD-44 phân trang qua hai năm khác nhau. Vì thế vế sắp `code ASC, cost_center_id ASC` trong cùng một năm chưa có test nào bắt.
- Trái với: SPEC §12.14.4 mục 2, §12.9.3 mục 4 (VD-45c); PLAN "Sửa 0.5 … B1 — Test".

**R-3 — Kỳ vọng test bị nới, guard TRUNCATE không còn test nào bắt.**

- Vị trí: `test/integration/budgets/budget-review-table.integration-spec.ts:140`.
- Kỳ vọng đổi từ `/keeps its picture/` sang `/referenced in a foreign key/`. M6 thêm FK `budget_attachments.review_line_id → budget_review_lines`, nên PostgreSQL từ chối `TRUNCATE` ở bước FK, trước khi trigger `budget_review_lines_no_truncate` kịp chạy.
- Ca lỗi: một migration sau lỡ `DROP TRIGGER budget_review_lines_no_truncate`. Test vẫn xanh vì FK vẫn chặn. Đến khi bảng tệp đổi FK hoặc ai đó chạy `TRUNCATE … CASCADE`, dòng rà soát quý có thể bị xóa mà không test nào báo.
- Coder có ghi GAP-8, nhưng đây là kỳ vọng bị sửa không có lý do từ SPEC: AGENTS §4 bước 1 cấm sửa test để CI xanh.
- Đề xuất: giữ một ca vẫn bắt được trigger, ví dụ kiểm `pg_trigger` có `budget_review_lines_no_truncate` (BEFORE TRUNCATE), hoặc chạy TRUNCATE trong giao dịch tạm có `SET CONSTRAINTS` / tháo FK rồi rollback.

**R-4 — B3 không ghi audit cho việc gắn/gỡ tệp, lệch khuôn 1c.**

- Vị trí: `src/modules/budgets/review/explanation/review-explanation-attachment.service.ts:11-31`.
- `replace()` gọi `markRemoved` và `attachToReviewLine` nhưng không ghi audit nào. `AdjustmentRequestAttachmentBinder` (khuôn mà PLAN B3 bảo chép) ghi `BUDGET_ATTACHMENT.ATTACHED` cho từng tệp. Sự kiện `BUDGET_REVIEW.LINE_EXPLANATION` (`budget-review-explanation.service.ts:81-92`) cũng không chứa id tệp, `needsFormAttachmentId` hay Tổng BM-10.
- Ca lỗi: trưởng phòng gửi giải trình lần 2 thay BM-10 X bằng Y. Sổ audit không có dấu vết nào cho thấy X bị `REMOVED` hay Y được gắn. Tra cứu "ai thay chứng từ trước khi Finance ký" là không thể.
- Trái với: PLAN B3 ("theo `AdjustmentRequestAttachmentBinder` của 1c") và quy ước audit của module.

**R-5 — GAP-4 tự quyết hình dạng hợp đồng API, thuộc vùng nhạy cảm theo D16-AF.**

- Vị trí: `budget-review-explanation.dto.ts:43-50` (`total: proposalFormLinesSchema.shape.linesTotalMinor`, kiểu chuỗi).
- VD-47 ghi `needsForm.total = 12000000` (dạng số). Coder chọn chuỗi `"5000000"`; test ở `review-explanation-needs-form.integration-spec.ts:151` dùng `String(5 * M)`.
- Lựa chọn này hợp lý vì trùng codec BM-10 của 1c. Nhưng luật GAP (D16-AF) xếp hợp đồng API vào vùng nhạy cảm: phải dừng và hỏi, không tự chọn rồi làm tiếp. Điều phối cần hỏi Owner chốt trước merge.

## Nit

1. **GAP-2 lệch SPEC về chỗ đặt truy vấn.** SPEC §12.6.1 yêu cầu "một câu theo lô mới `VersionRepo.latestVisibleOf`", §12.11.7 và §12.12.3 yêu cầu `ProposalRepo.latestOfPairs`. Code gộp cả hai vào SQL của `department-cycles.repo.ts:46-56`. Hành vi tương đương, nhưng đây là đổi thiết kế; cần Owner/điều phối gật đầu.
2. **VD-54/54b dựng dữ kiện khác SPEC.** `pool-transfer-answers-ask.integration-spec.ts:92-103` giảm quỹ bằng `UPDATE budget_cycles SET shared_pool_reserve_minor`, không phải "một _Chuyển_ khác" như §11.6. Ca này cũng phụ thuộc thứ tự test: "còn 3 000 000" chỉ đúng khi VD-53 chạy trước. Chạy riêng `-t VD-54` thì `reserve(8)` cho 8 000 000 khả dụng, nên challenge thành công và test đỏ sai. Báo cáo MUT-14 của coder đã thừa nhận lỗi đỏ dây chuyền.
3. **VD-51c không ép hai yêu cầu chạy chồng nhau.** Test ở dòng 194-202 dùng `Promise.all` không barrier. Nếu bỏ `FOR UPDATE` ở `lockLine`, test dễ vẫn xanh vì hai request thường chạy tuần tự.
4. **VD-51d chỉ kiểm một cột.** Dòng 246-252 chỉ kiểm `explanation_needs_form_lines`. Cột `explanation_needs_form_attachment_id` cũng được thêm vào guard nhưng không có ca nào kiểm.
5. **§11.7.3 chưa có test cho từng nhánh.**
   - "Gửi lại đúng id minh chứng đang gắn ⟹ giữ nguyên trạng thái": không có test.
   - "Không gửi `evidenceAttachmentIds` ⟹ bỏ minh chứng cũ": chỉ được kiểm gián tiếp qua hai test nối nhau.
   - VD-50 "lần 1 gửi **không tệp**": test lại gửi kèm minh chứng.
6. **Kiểm `amount = 0` có hai luật song song.** `budget-review-explanation.dto.ts:102` tự viết regex số 0. Service (`review-explanation-form.service.ts:15`) với amountMinor 0 thì bỏ qua `needsFormAttachmentId` mà không báo lỗi. Hiện regex khớp `AMOUNT_SHAPE` nên chưa lọt ca nào, nhưng thiếu lớp chặn ở service.
7. **DB không ràng buộc cột tệp BM-10.** Không có CHECK/trigger bảo đảm `explanation_needs_form_attachment_id` trỏ tới tệp `REVIEW_EXPLANATION`, `ATTACHED`, cùng `review_line_id`. Cũng không có ràng buộc `form_lines` NULL khi amount = 0. Hiện chỉ app giữ (SPEC chỉ đòi FK).
8. **JSDoc gắn nhầm lớp.** `budget-review.errors.ts:1-17`: lớp `BudgetReviewNeedsFormInvalidError` được chèn giữa JSDoc và `BudgetReviewNotQuarterError`, nên chú thích "The month asked for closes no quarter" giờ thuộc lớp mới.
9. **README budgets cũ.** `src/modules/budgets/README.md:76` vẫn ghi "Hai loại kho không nhận … `adjustmentRequestId`", trái R11.
10. **Bảng thứ tự khóa chưa cập nhật.** `docs/rules/database-business.md` chưa thêm luồng giải trình (kỳ rà soát `FOR SHARE` → dòng `FOR UPDATE` → `budget_attachments` tầng 11b). Cột "nơi dùng" của tầng 11b cũng chưa có `review-explanation-attachment.service.ts`.
11. **M5 khác tiền lệ 1c.** `20261231010200…` thiếu `IF NOT EXISTS` (tiền lệ `20261231005500` có) và thiếu `lock_timeout` (SPEC §4 "mọi migration").
12. **Thứ tự migration khi merge.** M3/M4 của A-req (`…010000`, `…010100`) chưa có trên dev. Nếu B merge trước, điều phối phải đổi tên migration A-req ra sau `…010300` theo SPEC §4.
13. **Quyền tải tệp rộng tới trưởng phòng sắp nhận chức.** `budget-attachment-link.service.ts` `assertReviewExplanationAccess` dùng `headedCostCenters`, hàm này gồm cả đơn vị **sắp** nhận chức (`headedUnitsFor` + upcoming). Người được bổ nhiệm làm trưởng phòng từ năm sau tải được tệp giải trình của năm nay. Nhánh `ADJUSTMENT_REQUEST` cũng như vậy; cần xác nhận đây là cách hiểu đúng của "trưởng phòng của Cost Center".

## Không tìm thấy lỗi ở

- **R11/B2:**
  - refine mới;
  - thứ tự khóa kỳ → CC-năm → đề nghị → mã;
  - `requestMismatchOf` với `from = null`;
  - subjectKey có `adjustmentRequestId`;
  - báo trưởng phòng.
- **R9/B1:**
  - 403 trước kiểm tồn tại;
  - lọc phiên bản theo vai trước khi chọn bản mới nhất;
  - cặp mặc định;
  - đếm và phân trang trên tập cặp;
  - `submitted_at` NOT NULL nên `DESC` an toàn.
- **M6:** so từng dòng với `20261231005600` (4 CHECK + `budget_attachment_guard`) và `20261113102200` (`budget_review_lines_explanation_guard`). Các phần thêm đúng PLAN, không literal nào bị bỏ.
- **Luồng giải trình:** kiểm kỳ rồi mới đọc tệp; khóa kỳ → dòng → tệp; kiểm lại dưới khóa; ký xong thì 409.

## Đã đọc / chưa đọc

- **Đã đọc:**
  - **SPEC:** R9/R10/R11 (§2, §3), §4, VD/MUT, §11.5–11.7, §12.6–12.14.
  - **PLAN:** làn B và các mục "Sửa" cho B1/B2/B3.
  - **PROGRESS-D3-B.md.**
  - **Code:** toàn bộ `department-cycles/*`, `review/explanation/*`, DTO/mapper/repo/query/errors/http-errors của review, diff `attachment/*`, `adjustment/*` (dto, create, request-link, transfer-confirmation, policy), `ask-form.service.ts`, `proposal-form*`.
  - **Migration:** M5, M6 và schema diff; so với các migration trước của guard.
  - **Test:** 3 integration spec mới, các test cũ bị sửa, unit spec của B1/B2/B3.
  - **Rules:** bảng khóa trong `database-business.md`, phần `.json.ts` của `module-structure.md`.
- **Chưa đọc:**
  - toàn văn `openapi.json`, `docs/generated/*`;
  - `ARCHITECTURE.md`, ADR-0019;
  - các tệp `test/support` khác ngoài phần diff;
  - log CI / nightly / MUT (không xác minh run id trong PROGRESS).
- Không chạy test hay đột biến nào.
