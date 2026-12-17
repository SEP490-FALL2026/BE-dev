# PROMPT sửa sau review pha 2 — làn Neon — Đợt 1c — 17/12/2026

**Thứ tự ưu tiên:** prompt này > `PROMPT-P2-NEON.md` > SPEC 1.5 > PLAN 1.6 > skill > tài liệu repo. Review: `review/REVIEW-P2-2026-12-17.md` (mục Required R1–R4).

## Nhánh

Tiếp trên `feat/d1c-van-ban-tran` (BE, SHA đã review `81be8f6d4`). AI-module **không** sửa (đã đạt). Không rebase trừ khi `origin/dev` đổi.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

1. **X1 — R1, số tiền dạng "tỷ" có dấu** (`src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts`): dạng `<số>[.,]<phần> tỷ` chỉ đổi khi `<phần>` có **1–2 chữ số**; 3 chữ số trở lên ⟹ `null` (span `NEEDS_CHECK`). Không đổi các dạng khác. Test unit **C-X1** (`ceiling-span.policy.spec.ts`): `"1.200 tỷ"` ⟹ `null`, `"2,500 tỷ"` ⟹ `null`, `"1,25 tỷ"` ⟹ `1250000000`; các ca C-37 giữ nguyên kỳ vọng.
2. **X2 — R2, mã 404** (`src/modules/ai-assist/ceiling-document/ceiling-document.controller.ts`): đổi `BUDGET_CYCLE.NOT_FOUND` thành mã có sẵn `BUDGET.CYCLE_NOT_FOUND` (cùng message kiểu `budget.http-errors.ts`); cập nhật ví dụ OpenAPI, `pnpm openapi:export` cùng commit; manifest mã lỗi route (`test/support/openapi-example-route-codes-ai-assist.ts`) nếu ghim mã. Test **C-X2**: integration ca năm chưa có kỳ ⟹ 404 `BUDGET.CYCLE_NOT_FOUND` (thêm vào `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts`).
3. **X3 — R3, test cũ theo SPEC** (GAP-2 đã duyệt): `test/integration/ai-assist/ai-invocations-schema.integration-spec.ts` thêm `'CEILING_DOCUMENT_READING'` vào cuối mảng `AiFeature`; `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts` thêm `CEILING_AI_TRUSTED` (nhãn, nhóm `AI`, đơn vị) vào các kỳ vọng danh sách đang đỏ. Thân commit: `SPEC 1c §5.2: thêm CEILING_DOCUMENT_READING / CEILING_AI_TRUSTED vào kỳ vọng`.
4. **X4 — Nit M7 (cho phép):** unit **C-X4** trong `ceiling-document-reading.service.spec.ts`: `AI_ENABLED = OFF` ⟹ `AiDisabledError`, không gọi `ceilingDocumentOf`, không gọi client.

## Cuối

- `be-quick-check`; CI + nightly trên SHA 40 ký tự cuối (`nightly.yml -f ref=<SHA>`).
- `k4-key-pool-return.integration-spec.ts` (R4): nếu vẫn đỏ trên SHA cuối ⟹ chạy lại job một lần; còn đỏ ⟹ ghi GAP kèm log, báo (không sửa tệp đó).
- MUT CI (nhánh `mut/d1c-X<n>`, xóa sau khi ghi): **MUT-X1** bỏ giới hạn 1–2 chữ số ⟹ C-X1 đỏ; **MUT-X2** trả lại `BUDGET_CYCLE.NOT_FOUND` ⟹ C-X2 đỏ. MUT-X4 (bỏ kiểm `AI_ENABLED`) chạy máy ⟹ C-X4 đỏ.
- Ghi mục "Sửa sau review" vào `PROGRESS-1C-P2.md` (commit, lệnh, kết quả, link CI/nightly/MUT, bảng GAP); một dòng cuối `logs.txt`.
- Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.5 + `PROMPT-P2-NEON.md` + prompt này. Ghi `GAP-n` vào bảng GAP của `PROGRESS-1C-P2.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: chỉ sửa tệp ghi ở mục "Việc" và test của chúng; cần tệp khác ⟹ dừng, báo. Push chỉ `feat/d1c-van-ban-tran` và `mut/d1c-*`. Không `git stash`. Commit không attribution AI.
