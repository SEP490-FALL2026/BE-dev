# Quyết định tự chọn — lane 1 (B1, B2, J)

Mỗi dòng: quyết định — lý do — cách lùi.

## B1

- **D-1** Nhánh tích hợp `origin/feat/budget-lite` chưa có trên remote lúc push B1 ⟹ không có gì để đồng bộ; kiểm lại trước khi báo xong. — SPEC/PLAN giao điều phối tạo
  nhánh. — Khi nhánh có, `git merge --no-edit origin/feat/budget-lite` vào `feat/budget-lite-b`.
- **D-2** Seed: ENG dự phòng 7 % (số lẻ) khai ở `finance.ts`; ITO khai 0 % (phiên bản baseline không gửi `reserve` ⟹ 0). `prepareTurn` đọc phần trăm theo thứ tự: kế hoạch
  (phòng chặt/có đèn) ⟹ `reserve` của fixture ⟹ 10 % nội bộ; thêm `DEFAULT_RESERVE_PERCENT` vào dòng import đầu `budget.steps.ts` (ngoài khoảng :130-141). — ENG không có đèn
  nên `currentYear` (vùng lane A) bỏ `reserve` của fixture. — Bỏ `reserve` của ENG/ITO trong `finance.ts` và nhánh đọc fixture trong `prepareTurn`.
- **D-3** `BM-10` của seed vẫn ghi dự phòng đề xuất 10 % (hằng `DEFAULT_RESERVE_PERCENT`); tệp giải thích phiên bản ghi tỷ lệ tính từ số tiền đã chốt. — Phiên bản mới không
  còn `reservePercent`. — Sửa `budget-files.ts`.
- **D-4** Sửa chú thích `demo-fixture.types.ts` (ngoài danh sách file) cho khớp H1. — Chỉ chú thích. — Hoàn nguyên chú thích.
- **D-5** Ca test đổi theo H1, không xóa ca: tham số của Finance dùng làm ví dụ chuyển sang `K2_INVOICE_VARIANCE_THRESHOLD_PERCENT`; thân có `reservePercent` nay là
  `unrecognized_keys`; số tham số 38 ⟹ 37. — SPEC §3.1/§11. — Hoàn nguyên cùng code H1.
