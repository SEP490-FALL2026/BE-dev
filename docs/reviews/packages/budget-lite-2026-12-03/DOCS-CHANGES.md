# Việc tài liệu sau khi gói budget-lite (H1, H2, H4, H5) vào `dev`

Phạm vi theo Owner tối 03/12: ghép B1, A, C. **H3 (nhánh `feat/budget-lite-b2`) không ghép**, làm lại ở gói budget-review-v2; phần Docs của H3 trong SPEC §14 chưa áp.

## QĐ mới (SPEC §14, ghi theo code đã ghép)

- Dự phòng nhập số tiền: không nhập = 0; không bắt lý do; bỏ tham số `BUDGET_RESERVE_DEFAULT_PERCENT` và `defaultReserve`; thay `QĐ-100h`, bỏ `QĐ-100k`, sửa câu "mặc định 10 %" ở `QĐ-97c`.
- Trần 20 % dự phòng mỗi Request/phiếu (`RESERVE_DRAW_OVER_CAP`), chỉ ở lần kiểm đầu; gửi lại/trình lại chỉ kiểm khi chưa từng qua (Q-9 = B, Q-10 = B); không kiểm khi xác nhận/duyệt.
  Sửa `QĐ-97c`, `QĐ-97f`, `QĐ-82d`, `QĐ-117k`, làm rõ `QĐ-82l(12)`, `QĐ-97g`. Xem thêm D-1…D-3 của lane A (cần Owner).
- Rà soát kho và việc kho cho IT Admin ở ngưỡng 10 % (thay cảnh báo IT); sửa `QĐ-103k`/`QĐ-115l`, xác nhận `QĐ-116bg`. Giữ `QĐ-104i`.

## BRD, US, sơ đồ

- BRD: `FR-3.20`, `FR-5.15`(2), `FR-5.17`(1), `FR-5.18`(3), `FR-5.2`/`FR-5.10`, 5.5.4, thuật ngữ. US: `US-06-09` AC-30, `US-06-12`, `US-06-20`, `US-12-21`.
- Sơ đồ: `MF-1` (S7 lý do chặn trần chỉ khi gửi/trình), `MF-4` B4, `SBF-11` C1 (rà soát kho), `SBF-20` K5. Phần làn Department Head của `SBF-11` thuộc H3, chờ gói mới.
- Hai file giải thích ngân sách; `Figma UI-UX/API-Integration/flows/annual-budget.md`.

## Văn bản trong ứng dụng (cần Owner)

- `src/modules/policies/initial/pol-mf4.types.ts` (Quy định 4, checklist `4.7-05`) còn ghi "dự phòng mặc định 10 %" (D-6 lane 1).

## Ca ma trận (SPEC §11, trừ ca của H3)

- Đổi kết quả đúng: `MF4-H-009`, `MF4-E-012`, `MF1-H-019`, `MF1-H-020`, `MF1-H-023`, `MF1-E-045`, `MF1-E-060`, `MF1-E-124`, `SBF20-H-008`. Bỏ qua: `SBF11-H-001`, `SBF11-H-005` (H3).
- Ca mới: MF-1 (biên trần, trần + 1 đ, phiếu ca g/j, ca h/i, gửi lại sau Trả về, Request một bước, hai Request đồng thời, dự phòng 0); SBF-20 (rà soát kho, việc thuê bao và lô, còn việc mở,
  quá hạn nhắc, người khác ghi, có việc mở vẫn mua được); MF-4 (dự phòng 0 / số lẻ gửi không lý do). Ca SBF-11 mới thuộc H3.
