# PROMPT sửa sau review — Đợt 3 làn B — giao Bảo — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.12 > PLAN > skill. Review: `review/REVIEW-B-2026-12-18.md`, phản biện Opus `review/REVIEW-B-ADVERSARIAL-OPUS-2026-12-18.md` (bản chính thức vào BE `docs/reviews/packages/d3-luat-request-2026-12-16/review/` cùng PR tài liệu; trước đó đọc ở `D:/FPT/FALL2026/.dev/docs/review-2026-12-18/`).

## Nhánh

Tiếp trên `feat/d3-b` (SHA đã review `79c0df8d1`). `git fetch`; `origin/feat/d3-b` khác `79c0df8d1` ⟹ dừng, báo. Không rebase (điều phối rebase khi merge nếu cần). `git status` sạch trước khi bắt đầu.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **Z1 — R-1 (tiền):** `budgets/proposal/ask-form.service.ts` `checkReviewExplanation` gọi `await this.forms.requireVnd(tx)` trước khi tìm tệp, như `check()`. Test **Z1-a** (U hoặc I): tiền tệ báo cáo khác VND ⟹ giải trình `amount > 0` kèm BM-10 bị từ chối cùng lỗi như đường `ASK` (`BudgetCurrencyError`, mã/HTTP hiện có của đường `ASK`).
2. **Z2 — R-4:** `review/explanation/review-explanation-attachment.service.ts` `replace` ghi audit cho từng tệp như `AdjustmentRequestAttachmentBinder`: `BUDGET_ATTACHMENT.ATTACHED` khi gắn; `BUDGET_ATTACHMENT.REMOVED` khi gỡ (dùng tên sự kiện gỡ đã có trong module nếu có — tên thật ghi PROGRESS; chưa có ⟹ GAP, dừng mục này). Test **Z2-a** (I): giải trình lại thay X bằng Y ⟹ audit có X gỡ, Y gắn.
3. **Z3 — R-6:** test **Z3-a** (I): giải trình kèm tệp `REVIEW_EXPLANATION` `UPLOADED` do trưởng phòng **khác** tải ⟹ 422 `BUDGET_ATTACHMENT.NOT_ATTACHABLE`. **Z3-b** (I): gửi `needsFormAttachmentId` là BM-10 đang `ATTACHED` ở **dòng khác** ⟹ 422 `BUDGET_ATTACHMENT.NOT_ATTACHABLE`. Không sửa code nếu test xanh ngay.
4. **Z4 — R-2:** `department-budget-cycles.integration-spec.ts`: **VD-45c** thêm ca phòng có thật chưa từng có Cost Center (tạo trực tiếp) ⟹ Finance 200, `items = []`, `total = 0`; **Z4-a**: 2 Cost Center cùng một năm có dữ liệu, `pageSize = 1` ⟹ trang 1 và 2 theo `code ASC`, `total = 2`.
5. **Z5 — R-3:** `budget-review-table.integration-spec.ts`: giữ ca lỗi FK hiện tại và thêm **Z5-a**: trong giao dịch, `TRUNCATE budget_review_lines CASCADE` ⟹ lỗi `/keeps its picture/` (trigger), rồi rollback.
6. **Z6 — R-7:** `pool-transfer-answers-ask.integration-spec.ts`: mỗi ca VD-53, VD-54, VD-54b, VD-57 tự dựng dữ kiện riêng (không dựa thứ tự chạy); VD-54b giảm quỹ bằng một _Chuyển_ khác qua API như §11.6 (không `UPDATE budget_cycles`). Chạy riêng từng ca bằng `-t` đều xanh. Không đổi kỳ vọng VD.
7. **Z7 — Nit (một commit):** JSDoc `review/budget-review.errors.ts` về đúng lớp; `src/modules/budgets/README.md` sửa câu kho không nhận `adjustmentRequestId` theo R11; bảng khóa `docs/rules/database-business.md` thêm luồng giải trình (kỳ `FOR SHARE` → dòng `FOR UPDATE` → `budget_attachments`); VD-51d kiểm thêm cột `explanation_needs_form_attachment_id`; service giải trình: `amount = 0` mà có `needsFormAttachmentId` ⟹ 422 `VALIDATION_ERROR` cả ở service (không chỉ DTO). **Không sửa migration.**

## Cuối

- `be-quick-check`; test theo tệp các spec đã sửa (integration chạy Postgres cục bộ nếu có).
- CI `gh workflow run ci.yml --ref feat/d3-b` + nightly `gh workflow run nightly.yml --ref feat/d3-b -f ref=<SHA 40>`; chờ `gh run watch <id> --exit-status`.
- Đột biến (hoàn tác ngay, `git status` sạch): **MUT-Z1** bỏ `requireVnd` ⟹ Z1-a đỏ; **MUT-Z3** bỏ kiểm người tải trong `canAttach` ⟹ Z3-a đỏ; **MUT-Z3b** bỏ so `reviewLineId` trong `attachedFormOf` ⟹ Z3-b đỏ. Integration chạy Postgres cục bộ, không được thì nhánh `mut/d3-<MUT>` trên CI rồi xóa nhánh.
- Ghi mục "Sửa sau review (18/12)" vào `PROGRESS-D3-B.md` (commit, lệnh, kết quả, link CI/nightly/MUT, bảng GAP) và một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.12. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3-B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

Thêm: mã `Z1-*` … `Z6-*` đóng vai `VD-n` của prompt này. Chỉ sửa tệp nêu ở mục "Việc", test của chúng, `PROGRESS-D3-B.md`; cần tệp khác ⟹ dừng, báo. Push chỉ `feat/d3-b` và `mut/d3-*`. Không `git stash`. Commit không attribution AI. Ghi `git status` thật trong báo cáo.
