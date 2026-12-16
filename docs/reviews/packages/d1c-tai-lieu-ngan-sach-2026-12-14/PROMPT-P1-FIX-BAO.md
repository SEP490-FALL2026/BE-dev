# PROMPT sửa sau review P1 — làn Bảo — Đợt 1c — 16/12/2026

**Thứ tự ưu tiên:** prompt này (các quyết định Owner 16/12 ghi dưới) > SPEC 1.5 > PLAN 1.6 > skill > tài liệu repo. Review: `review/REVIEW-P1-2026-12-16.md` (mục R1–R5).

## Nhánh

Tiếp trên `feat/d1c-tai-lieu` (SHA đã review `db065c51c`). Không rebase trừ khi `origin/dev` đổi; đổi ⟹ rebase rồi chạy lại CI.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **R1 — kiểm tiêu đề BM-12 đúng vị trí** (`budget-forms/version-form-reader.policy.ts`): hàng tiêu đề phải có đúng nhãn của `layout.columns[i]` ở cột `i + 1` (A..J, so sau `normalizeLabel`); cột nào lệch ⟹ `MISSING_COLUMN` với `column` = nhãn mong đợi ở cột đó (hàng = hàng tiêu đề). Test unit **C-R1**: đổi chỗ hai cột `Số hệ thống (VND)` và `Số chốt (VND)` ⟹ `MISSING_COLUMN`.
2. **R2 — bỏ bảo vệ sheet BM-12** (`budget-forms/version-form-template.policy.ts`): bỏ `protect(...)` và `protection.locked` của cột A. Sửa SPEC-đi-kèm trong test (nếu test kiểm sheet được bảo vệ). Test unit **C-R2**: sheet mẫu không bật bảo vệ.
3. **R3 — so dòng chạy sang theo `requestId`** (`budget-forms/version-form-check.policy.ts`, `version-form-template.policy.ts` nếu cần hàm tách mã): mã `CS-<id>` và `CP-<id>` trong tệp khớp dòng hệ thống có cùng `requestId` bất kể tiền tố. Nhóm (`source`, cảnh báo) lấy theo dữ liệu hệ thống **lúc kiểm**. Trùng `requestId` hai lần trong tệp (dù khác tiền tố) ⟹ lần thứ hai `UNKNOWN_LINE_CODE` như luật trùng hiện có. Dòng chạy sang đã về ≤ 0 (không còn trong tập) ⟹ giữ `UNKNOWN_LINE_CODE` như SPEC. Test unit **C-R3**: tệp có `CP-x`, hệ thống nay là `CS-x` ⟹ không có `UNKNOWN_LINE_CODE`, không `CARRIED_OVER_MISSING`; integration **C-R3** gửi 200.
4. **R4 — test integration BM-13 đọc lỗi** (`test/integration/budgets/budget-cycle-ceiling-document.integration-spec.ts`): **C-R4** tệp `.xlsx` hợp lệ nhưng không có sheet `BM-13` ⟹ `POST …/ceiling-document-check` 200 với `unreadable: true`; `GET /budget-cycles/{year}` có cảnh báo `CEILING_FILE_UNREADABLE`.
5. **R5 — mẫu chung của kỳ không hỏng vì một phiên bản** (`budget-forms/version-form-template.service.ts`): phiên bản có Cost Center không phải `UNIT` hoặc không đọc được phòng ⟹ bỏ qua sheet đó, ghi log `warn`; kỳ không còn sheet nào ⟹ giữ lỗi hiện có. Test unit **C-R5**.

## Cuối

- `be-quick-check` trên máy; CI + nightly trên SHA cuối (`nightly.yml -f ref=<SHA 40>`).
- MUT CI (nhánh `mut/d1c-R<n>`, xóa sau khi ghi): **MUT-R1** bỏ kiểm vị trí ⟹ C-R1 đỏ; **MUT-R3** so theo cả tiền tố ⟹ C-R3 đỏ.
- Ghi thêm mục "Sửa sau review" vào `PROGRESS-1C-P1.md` (commit, lệnh, kết quả, link CI/nightly/MUT, bảng GAP); một dòng cuối `logs.txt`.
- Không mở PR, không merge.

## Luật cứng

Chép nguyên khối `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md` (với `<SPEC x.y>` = SPEC 1.5 + prompt này, `<PROGRESS-…>` = `PROGRESS-1C-P1.md`). Thêm: chỉ sửa tệp ghi ở mục "Việc" và test của chúng; cần tệp khác ⟹ dừng, báo.
