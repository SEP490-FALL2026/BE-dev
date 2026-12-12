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
- **D-6 (cần Owner)** Chính sách khởi tạo `src/modules/policies/initial/pol-mf4.types.ts` còn ghi luật cũ: Quy định 4 và mục checklist `4.7-05` nói "dự phòng mặc định 10 %,
  khác thì có lý do". Giữ nguyên: file ngoài danh sách SPEC/PLAN, là văn bản chính sách người duyệt chi đang trả lời, và được ghi vào CSDL lúc cài đặt (sửa file chỉ tới bản
  cài mới/reseed). — Đề xuất đổi câu thành "dự phòng là số tiền Finance nhập, không có mức mặc định" ở J hoặc đợt Docs §14.
- **D-7** Sau review B1: sửa mô tả 422 của `budgetVersionCreate` (không còn ca "vừa số tiền vừa tỷ lệ") và một chú thích. — Chỉ mô tả.
