# Quyết định W5a làn -ai

## D-1 — Owner duyệt 30/11/2026

B8 tăng assertion số operation từ 479 lên 480 cho `purchaseInvoiceReconciliationGet`. Các gói sau tự cộng hoặc trừ số route, ghi số mới vào PROGRESS. Các assertion hiện có khác vẫn cần Owner duyệt trước khi đổi.

## D-2 — Owner duyệt 30/11/2026

SPEC §6.5 và §6.9 yêu cầu response `{ reconciliation }` chứa `rows` và `flags`. OpenAPI sinh từ code có 480 operation. Gate `api-collection-contract.gate-spec.ts` báo thiếu hai đường dẫn `purchaseInvoiceReconciliationGet#reconciliation.rows` và `purchaseInvoiceReconciliationGet#reconciliation.flags` trong `NESTED_ARRAYS`.

PLAN ràng buộc chung giới hạn các mục mới ở ba đường dẫn `results.mismatches`. Gate còn yêu cầu một sự kiện ledger cho từng mục mới, trong khi `test/support/api-collection-registry-events.ts` chưa được liệt kê cho B8. Đề nghị giữ response theo SPEC, đăng ký tối đa 7 hàng và 3 cờ trong `test/support/api-collection-registry-nested-w5a-b8.ts`, thêm spread vào `test/support/api-collection-registry-nested.ts` và hai ledger event vào `test/support/api-collection-registry-events.ts`. Owner duyệt ba file trên và mở rộng T21 thành ba mục mismatches cộng hai mục B8. Đã áp dụng đúng hai mục và hai sự kiện. Gate và các assertion hiện có giữ nguyên.

## D-3 — Owner duyệt kiểm bảng route sinh tự động

Prettier §2 báo lỗi duy nhất ở `docs/generated/routes.md`. Bản nền `430f8fd6` cũng đỏ ở cùng dòng tiêu đề bảng. Prettier căn bảng Markdown, còn `arch:docs:check` so với kết quả `arch:routes` từng byte sau chuẩn hóa xuống dòng. Bảng B8 hiện khớp trình sinh và có 480 operation.

Owner duyệt dùng `arch:docs:check` cho đúng file `docs/generated/routes.md` của B8. Prettier vẫn kiểm các file khác. Trình sinh, cấu hình, gate và assertion giữ nguyên.

## Gộp B2

Owner giao gộp `origin/feat/redesign-w5a` sau khi B8 được đẩy. Đã xác nhận B2 `c80eeaab` trên đầu nhánh `113d32a9`. Xung đột duy nhất ở `docs/generated/module-graph.md`, giải bằng `arch:graph` từ cây đã gộp. `arch:docs:check`, typecheck và 46 unit B8/B2 qua.

## D-4 — Chờ Owner mở phạm vi truy vấn theo lô của B6

PLAN §3.1 chỉ ghi facade cho Requests và Licensing. SPEC §6.3.1 yêu cầu đọc theo lô. Nội dung và vị trí file đề nghị đã ghi ở [pkg/B6.md](pkg/B6.md). Dừng trước khi sửa code của B6.
