# Prompt Codex — AI hóa đơn lượt 3: guard cột tiền (C-1) + sửa sau review lượt 2

> Phiên bản 1.0 — 04/12/2026. Căn cứ: `REVIEW-CODE-invoice-r2-opus.md` (cùng thư mục; C-1, I-1, M-1…M-3, nhãn thuế, `pcs.`) và Owner trả lời 04/12 (đều A).
> Các cách sửa dưới đây là đề xuất của review đó (đã kiểm code + probe); prompt này chưa qua review riêng. Owner dán nguyên khối dưới vào **chat Codex đã làm lượt 2**.

---

Làm tiếp trên nhánh BE **`fix/invoice-r2`** (worktree `D:/FPT/FALL2026/Code/inv-r2`, tip `284af8325`) và nhánh AI **`feat/inv-r2`** (worktree `D:/FPT/FALL2026/Code/ai-inv-r2-tools`).
Đọc trước `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-audit-2026-12-03/REVIEW-CODE-invoice-r2-opus.md` (toàn bộ — có ca probe, đề xuất từng dòng). Trả lời tiếng Việt;
LUẬT CỨNG như lượt 2 (không nới/xóa test, spec cạnh file, không full test local, không attribution AI, không deploy app demo, không đổi `.env`/VPS, Python đọc dữ liệu tải về chạy `-I`).

## Owner đã quyết (04/12)

1. **C-1 = A:** sửa ngay trong `fix/invoice-r2`.
2. **Đo thêm = A:** được gửi các file mẫu **công khai** đang `uploadAllowed=false` vì "chưa rõ quyền" lên **app dev** `saas-sentry-ai-dev` (model tự vận hành trên Modal của nhóm) để đo; **loại** mọi file có dữ liệu
   cá nhân/người nhận cá nhân chưa chứng minh hư cấu (vd `scanned-hf-scribbles-02.pdf`). Ghi lý do từng file vào `manifest.json`/`SOURCES.md`.
3. **Nhãn thuế = A:** chỉ chuẩn hóa dấu câu/từ nối khi so nhãn (`Tax (8.25%):`, `VAT,`, `GST at`); `incl. GST` ⟹ ghi giới hạn đã biết (chỉ hiển thị, tiền đúng), không xử lý "thuế đã gồm".
4. **Hạ nhầm = A:** sửa I-1 (1 dòng); `pcs.` + cột thuế suất giữ nguyên ⟹ backlog.

## Việc

1. **C-1 (Critical, tiền):** guard theo dòng ở `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts` như review đề xuất: `unitPrice` và `amount` phải thành cặp trên **chính dòng chứa mô tả**;
   không thành cặp ⟹ hạ `AMBIGUOUS` (không bao giờ nâng). Ca đỏ→xanh: `2 x Masala chai 80.00` (đơn giá 80 không được `VERIFIED`); ca nặng: thành tiền AI tự nhân trùng `TOTAL 160.00` ⟹ cả hai
   không `VERIFIED`; ca đối chứng hai cột hợp lệ (`Item 2 40.00 80.00`) vẫn `VERIFIED`. Kiểm luồng tới `reconciliation.policy.ts` không còn nhận số sai đã xác minh.
2. **I-1:** `invoice-description-evidence.policy.ts` (dòng review nêu): cụm đơn vị + kỳ `VERIFIED` in ở dòng khác vẫn được coi là đơn vị theo chữ "và/hoặc" của prompt lượt 2 — giữ mọi ca đối chứng.
3. **M-2 (an toàn):** B5 vô tình mở đường `AMBIGUOUS` ⟹ `VERIFIED` qua chỗ ghép cột đơn giá–thành tiền — sửa 1 dòng như review, có test.
4. **M-1:** so đơn vị không bỏ dấu để `Cài` ≠ `cái` (hoặc danh sách có dấu riêng) — test.
5. **Nhãn thuế:** chuẩn hóa so nhãn như Owner quyết; test 3 ca; ghi giới hạn `incl.`.
6. **Chấm lại offline** (không tốn Modal): `pnpm exec ts-node scripts/dev/score-invoice-real.ts NOTE MD/ai-real-invoices/runs/2026-12-04-run1.cases.jsonl …/truth.json` ⟹ `verifiedWrong`
   chỉ còn ca không thuộc C-1/nhãn (ghi rõ). Gate cũ 17 mẫu chấm lại ⟹ vẫn `passed`, `downgradedCorrect = []`.
7. **Đo thêm trên app dev** sau khi 1–5 xanh: cập nhật manifest theo quyết định 2 ⟹ deploy app dev từ checkout sạch AI `main` (như lượt 2) ⟹ một lượt `eval_invoice_real.py` toàn bộ file được
   phép ⟹ chấm trên SHA mới ⟹ `modal app stop saas-sentry-ai-dev`. Chi phí ≤ $3. `VERIFIED` sai mới ⟹ dừng, báo ca (không tự sửa prompt AI).
8. Quick check + push `fix/invoice-r2` ⟹ `gh workflow run ci.yml --ref fix/invoice-r2` ⟹ 8/8. Push `feat/inv-r2` nếu công cụ đổi. Không PR.

**Báo cáo** nối vào `D:/FPT/FALL2026/NOTE MD/logs-codex-ai-invoice-r2.txt` mục "LƯỢT 3": commit + đỏ→xanh từng mục; bảng đo theo nhóm (VN / SaaS / scan / mẫu trống / cũ) với
`verifiedWrong`, `downgradedCorrect`, tỷ lệ ô đúng; file bị loại vì dữ liệu cá nhân; CI run id; chi phí.
