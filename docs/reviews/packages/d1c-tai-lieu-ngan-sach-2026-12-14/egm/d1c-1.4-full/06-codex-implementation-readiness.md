# Codex (high) — implementation-readiness — D1c 1.4 — 15/12/2026

Kết luận: chưa sẵn sàng giao.

1. **Blocker** — N1 thêm enum Prisma (`ADJUSTMENT_REQUEST`, `CYCLE`, `CYCLE_FORM`) nhưng `budget-attachment.types.ts:1` union `PROPOSAL | VERSION`, `budget-attachment.repo.ts:296–301` `toRecord` gán thẳng `row.target`, `dto:24,51`, `mapper:22,63` ⟹ typecheck vỡ sau `prisma:generate`; N1 không có các tệp đó. Đề xuất giao N1 phần tương thích kiểu.
2. **Blocker** — tên migration `20261231007000`/`…7100` (và `…6200`/`…6300` Đợt 2 B) phút 70/71/62/63 sai DB-15 (`database-business.md:16–22`, skill create-migration); gate `migration-order.gate-spec.ts` chỉ kiểm regex + thứ tự nên CI vẫn xanh. Đề xuất chốt tên hợp lệ sau tên cuối thật của B; đồng bộ marker bắt đầu.
3. **Blocker** — N2 test khóa kho gửi bằng BM-12 (helper/route của Bảo P1-5, merge sau). Race test gọi `/submission` trực tiếp. Đề xuất: Neon chứng minh C-44 → C-46b + race bằng hợp đồng gửi hiện hành; Bảo đổi setup ở commit P1-5.
4. **Blocker** — P1-5 đổi hợp đồng gửi nhưng OpenAPI/manifest/số route ở P1-7 ⟹ CI sau P1-5 đỏ drift (`ci.yml:190–193`); test kỳ chưa khóa gửi không body (`budget-cycle-lifecycle:525–534`, `budget-pool-transfer:166–178`) chỉ sửa ở P1-6b; C-57 gán P1-5 nhưng đường `CYCLE_FORM` ở P1-6b.
5. **Blocker** — vòng capability: `attachment/*-completion`, `*-removal` import `version/version-access`; `version-access` import `budget`, `cycle` ⟹ `version/form` dùng `BudgetAttachmentRepo` = `version → attachment → version`; codec trong `version/form` tiêm vào `budget/VersionRepo` = `budget → version → budget`; `cycle` gọi generator `version/form` = vòng. Gate `capability-graph.gate-spec.ts:117–132`. Cần chốt sơ đồ import.
6. **Blocker** — pha 2: `AiInvocation.feature` enum (Prisma + PG) không có `CEILING_DOCUMENT_READING`, không có task migration; `CEILING_AI_TRUSTED` định nghĩa ở P2-4 nhưng P2-3 đọc.
7. **Major** — tệp chung thiếu: `version.repo`, `cycle.service`, `budget.dto`, `proposal-form.service`, `budget-attachment-declaration.service`, `budget-attachment-uploads.controller`; P1-5 cần `clearForm` ở `budget-attachment-completion.service.ts:163–197`, `budget-attachment-removal.service.ts:25–58` (không cấp); `PROGRESS-1C-NEON.md` không trong danh sách.
8. **Major** — 58 mã C đủ trong các dải task, nhưng thiếu ánh xạ tới tệp test; C-23 tái dùng ca `ASK` dòng 64 đã 422 vì sai đối tác; C-18/C-49 không chứng minh thêm/gỡ tệp `VERSION` xóa 3 cột; C-26 chỉ thử `ADJUSTMENT_REQUEST`.
9. **Major** — MUT: PLAN "MUT máy" vs SPEC (chỉ 3/4/5/12 máy); MUT-12 Python; MUT-15 có thể đỏ do drift OpenAPI chứ không do C-42; MUT-8 phải kiểm `TOTAL_MISMATCH` cụ thể.
10. **Major** — điều kiện bắt đầu/merge không ghim SHA; P2 BE gate = reader BM-12 (P1-4) có thể qua khi chưa có P1-6b; mốc 22/12 hai cách hiểu.
11. **Major** — hợp đồng AI: client dùng `invocationId` request + `invocationId`/`modelId` response (`ai-service-client.service.ts:27,165–174,206–224`), SPEC không có; P2-1/P2-2 thiếu danh sách tệp (golden, test, `uv.lock`); eval cần route mới trên Modal dev.
12. **Major** — `VersionFormLine` lưu thiếu `requestedMinor` nhưng `formCheck.lines` trả số hệ thống (lệch nếu số chạy sang đổi); PDF: ghi kết quả khi tệp bị gỡ giữa chừng chưa có luật (cần `attachmentId`, khóa kỳ, kiểm lại, chỉ cập nhật phần `pdf`).
13. **Nit** — nhãn PLAN 1.4/1.5; PROMPT-P1-BAO "trước P1-6" (của Neon); SPEC §3.2 dẫn §3.7 (đúng là §3.4a/§10.2).

Không lỗi: `ai-assist → budgets/public` đúng chiều; trigger `20261103140100` là bản mới nhất; gói không gọi `InvoiceAllocationTransferService` đã gỡ.
Chưa: code B; graph capability (thiếu `typescript` trong checkout cho lệnh); không chạy build/test.
