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

## B2

- **D-8** Bố cục file khác PLAN B2-T2: `requestMismatchOf` (PLAN: `matchOf`), repo và lỗi `NOT_FOUND`/`NOT_OPEN`/`MISMATCH` của đề nghị nằm ở capability `budgets/adjustment/`
  (cùng `budget-adjustment-request-link.service.ts`); `budgets/adjustment-request/` giữ controller, service, dto, lỗi `NOT_HEAD`/`OPEN_EXISTS`. — Lập điều chỉnh phải trả lời đề nghị
  trong cùng transaction; đặt ngược lại tạo vòng capability (gate `capability-graph`). — Chuyển file và đảo chiều import.
- **D-9** Tách `BudgetReviewMonthAskService` (nhắc Finance chốt + nhắc trưởng phòng) khỏi `BudgetReviewReminderService`. — Constructor quá 8 tham số (lint `max-params`);
  giữ nguyên mọi kiểm cũ của `askToClose`. — Gộp lại và bớt phụ thuộc khác.
- **D-10** `OPEN_EXISTS` phát hiện bằng đọc đề nghị đang chờ dưới khóa kỳ `FOR UPDATE` (hai lượt gửi cùng phòng/năm xếp hàng), không bắt `23505`; unique index vẫn giữ. — Cùng
  kết quả, trả được `details.requestId`. — Thêm bắt `23505` quanh insert.
- **D-11** Số tiền đề nghị bằng 0 ⟹ 422 `BUDGET_ADJUSTMENT.INVALID_SHAPE` (`AMOUNT_NOT_POSITIVE`). — SPEC §6.1 không có mã riêng; dùng đúng mã điều chỉnh đang trả. — Đổi mã.
- **D-12 (cần điều phối)** Bước seed `budget-lite-adjustment` chỉ tạo đề nghị (2/2/2), **chưa gọi `noticeDue(now)`**: bước seed chỉ đi qua HTTP API và cổng in-process tối thiểu
  (`DemoAccountsApi` → `BudgetsLocalSeedFacadeModule`); gọi được cần nối cả `BudgetFactsService`/thông báo vào graph seed, ngoài danh sách file của gói. Thông báo
  `BUDGET_MONTHLY_REVIEW_HEAD` do job của API sinh vào ngày làm việc thứ 5 (giống các thông báo theo job khác của dataset). — Nếu cần có sẵn trong demo: thêm cổng seed ở một việc riêng.
- **D-13** Chữ thông báo phân biệt loại/câu trả lời bằng biến thể `by: kind|answer`, không thêm nhãn ở `notification-labels.types.ts` (file lane A). — Tránh đụng file lane khác.
  — Chuyển sang nhãn enum sau J.
- **D-14** Message của 6 route điều chỉnh (3 cũ + 3 mới) chuyển sang `test/support/openapi-example-messages-budget-adjustment.ts`, manifest chỉ còn một spread. —
  `openapi-example-manifest.ts` vượt trần 400 dòng của gate `test-support-structure` (và lane C còn thêm 2 dòng); không nới gate. — Gộp lại.
- **D-15** Khai `BudgetAdjustmentRequest: 'budgets'` trong bảng chủ sở hữu model của gate `architecture-boundaries`. — Đăng ký model mới, không nới luật.
- **D-16** Sau review B2: ca `TRUNCATE` của `budget-adjustment-table` liệt kê thêm `budget_adjustment_requests` (PostgreSQL chặn `TRUNCATE` bảng bị FK tham chiếu trước khi trigger
  chạy; assert giữ nguyên); thêm 2 ca đồng thời (gửi/gửi, lập từ đề nghị/từ chối) và hàng 11 trong bảng thứ tự khóa (`database-business.md`). — Luật repo đòi test đồng thời cho luồng mới.
- **D-17 (cần điều phối)** Nhắc trưởng phòng dùng `currentHeadOf` (đúng PLAN/SPEC §1): phòng chưa có trưởng hôm nay nhưng đã có người sắp nhận thì người đó được báo. — Giữ theo SPEC/PLAN. —
  Đổi sang chỉ đọc trưởng phòng đang tại chức nếu Owner muốn đúng chữ "hiện tại".
- **D-18** Số route của `openapi-presentation.http-spec.ts` 488 ⟹ 491 (3 route đề nghị điều chỉnh). — CI `http-contract` đếm route. **J:** lane C thêm route thì tăng tiếp.
