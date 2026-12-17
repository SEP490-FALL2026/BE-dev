# PROMPT sửa lần 2 sau review chéo P1 — làn Bảo — Đợt 1c — 17/12/2026

**Thứ tự ưu tiên:** prompt này > `PROMPT-P1-FIX-BAO.md` > SPEC 1.5 > PLAN 1.6 > skill > tài liệu repo. Review: `review/REVIEW-P1-FIX-2026-12-17.md` mục 4, review chéo `review/REVIEW-P1-FIX-CROSS-CODEX-2026-12-17.md` (điểm 1–3).

## Nhánh

Tiếp trên `feat/d1c-tai-lieu` (SHA đã review `fe0b95313`). Không rebase trừ khi `origin/dev` đổi.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **X1 — R1, nhận hàng tiêu đề khi `Mã dòng` lệch vị trí** (`budget-forms/version-form-reader.policy.ts` `headerOf`): một hàng (1..20) là hàng tiêu đề khi ô ở cột A..J **chứa ít nhất 2** nhãn của `layout.columns` (so sau `normalizeLabel`), không chỉ nhãn cột A; sau đó kiểm vị trí như hiện có. Không hàng nào đạt ⟹ giữ `NOT_A_FORM`. Test unit **C-X1**: dời `Mã dòng` từ A8 sang K8, để trống A8, giữ B8:J8 ⟹ `MISSING_COLUMN`, `row: 8`, `column: 'Mã dòng'`. Các test reader hiện có giữ kỳ vọng.
2. **X2 — R4, test bắt việc kiểm tên sheet** (`test/integration/budgets/budget-cycle-ceiling-document.integration-spec.ts`, C-R4): dựng BM-13 **hợp lệ đầy đủ** bằng `buildCeilingForm` rồi chỉ đổi tên sheet thành `Other` trước khi tải ⟹ kỳ vọng như C-R4 hiện có (`unreadable: true`, cảnh báo `CEILING_FILE_UNREADABLE`). Không sửa `ceiling-form.policy.ts`.
3. **X3 — R5, mọi phiên bản lỗi ⟹ giữ 404** (`budget-forms/version-form-template.service.ts` `forCycle`): khi không còn sheet nào, **có** ứng viên tra phòng trả `null` ⟹ ném `BudgetCostCenterNotFoundError` (404 `BUDGET.COST_CENTER_NOT_FOUND`); chỉ khi **mọi** ứng viên đều bị lỗi tra cứu (rejected) mới ném lại lỗi đầu tiên. Log `warn` khi bỏ sheet ghi kèm nguyên nhân (`null` ⟹ "no department"; rejected ⟹ thông điệp lỗi). Test unit **C-X3**: hai ứng viên, A trả `null`, B ném `Error` ⟹ `BudgetCostCenterNotFoundError`.

## Cuối

- `be-quick-check` trên máy; CI + nightly trên SHA cuối (`nightly.yml -f ref=<SHA 40>`).
- MUT CI (nhánh `mut/d1c-X<n>`, xóa sau khi ghi): **MUT-X1** `headerOf` quay lại chỉ dò nhãn cột A ⟹ C-X1 đỏ; **MUT-X2** `readCeilingForm` dùng `workbook.worksheets[0]` thay `getWorksheet('BM-13')` ⟹ C-R4 đỏ; **MUT-X3** ưu tiên lỗi rejected ⟹ C-X3 đỏ.
- Ghi thêm mục "Sửa sau review chéo" vào `PROGRESS-1C-P1.md` (commit, lệnh, kết quả, link CI/nightly/MUT, bảng GAP); một dòng cuối `logs.txt`.
- Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.5 + `PROMPT-P1-FIX-BAO.md` + prompt này. Ghi `GAP-n` vào bảng GAP của `PROGRESS-1C-P1.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: chỉ sửa tệp ghi ở mục "Việc" và test của chúng; cần tệp khác ⟹ dừng, báo.
