# egm-structural (Sonnet) — D1c 1.4 — 15/12/2026

Blocker: không.

## Major
1. **Luật thắng đánh nhau về `buildAskForm`**: SPEC §3.6, §10.4 ⟹ `test/support/budget-form.ts` (SPEC §10 thắng); PLAN "Phân công 1.5" dòng 83 ⟹ `test/support/budget-ask-form.ts`; PROMPT-1C-NEON "SPEC 1.4 > PLAN 1.5" ⟹ Neon sửa tệp của Bảo. Cùng kiểu: SPEC §7 chỉ biết `PROGRESS-1C-P1/P2.md`, Neon ghi `PROGRESS-1C-NEON.md`. Sửa: SPEC ghi "PLAN 1.5 Phân công thắng SPEC về tên tệp và phân làn".
2. **PROMPT-P2-NEON thiếu đọc §3.4a, §3.5, §10.2** (P2-3/P2-4 thao tác `ceiling_document_check`, `clearCeilingDocumentPart`, `CycleRepo`, wire `ceilingDocument`); prompt ghi "SPEC 1.4 > PLAN 1.4", không nói §10 thắng.
3. **P2-3/P2-4 chồng việc, P2-4 thiếu tệp**: cảnh báo lúc đọc (§4.2, C-30 → C-32) phải tạo ở `cycle.service`, `package.service` — chỉ có trong P2-3; P2-4 không có tệp `budgets` ⟹ Neon dừng phiên. Không nói `budgets` đọc `CEILING_AI_TRUSTED` qua cổng nào. Xóa phần `pdf` khi gỡ lặp giữa P1-6b (`clearCeilingDocumentPart(tx,id,'xlsx'|'pdf')`) và P2-3.
4. **VD/MUT làn lẫn**: PLAN P1-6b "C-38 → C-54", MUT-13 → 20 gồm C-44 → C-46 và MUT-14, MUT-19 của Neon (§3.4b). PROMPT-P1-BAO "trừ §3.4b" nhưng không liệt kê VD/MUT loại.
5. **MUT-17/19/20 trỏ C-50, C-46b, C-52 chỉ có ở §10.4**; bảng §5 dừng ở C-49 rồi C-28 → C-37.

## Nit
6. Bảng §5 sắp lộn (C-1 → C-27, C-38 → C-49, C-28 → C-37).
7. Nhãn phiên bản: PLAN tiêu đề "PLAN 1.4" nhưng có "Phân công 1.5"; PROMPT-P1-BAO, PROMPT-P2-NEON ghi "PLAN 1.4", PROMPT-1C-NEON ghi "PLAN 1.5".
8. SPEC §3.5 mục 2 chữ thừa ("thêm cột `purpose` không cần").
9. PLAN dùng `…/budgets/attachment/*` (ký tự đại diện) trong khi luật "tệp ngoài danh sách ⟹ dừng"; `budget-attachment-removal.service.ts` (dòng 47 chỉ `target: 'VERSION'`) không được liệt kê riêng ở P1-6/P1-6b.
10. P1-7 "phần của làn" không chia tệp theo làn.

Không lỗi: heading liên tục, bảng đóng đúng, điều kiện bắt đầu 3 prompt khớp (`…6300`, `…7100`).
