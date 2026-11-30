# Quyết định W5a làn -ai

## D-1 — Owner duyệt 30/11/2026

B8 tăng assertion số operation từ 479 lên 480 cho `purchaseInvoiceReconciliationGet`. Các gói sau tự cộng hoặc trừ số route, ghi số mới vào PROGRESS. Các assertion hiện có khác vẫn cần Owner duyệt trước khi đổi.

## D-2 — Owner duyệt 30/11/2026

SPEC §6.5 và §6.9 yêu cầu response `{ reconciliation }` chứa `rows` và `flags`. OpenAPI sinh từ code có 480 operation. Gate `api-collection-contract.gate-spec.ts` báo thiếu hai đường dẫn `purchaseInvoiceReconciliationGet#reconciliation.rows` và `purchaseInvoiceReconciliationGet#reconciliation.flags` trong `NESTED_ARRAYS`.

PLAN ràng buộc chung giới hạn các mục mới ở ba đường dẫn `results.mismatches`. Gate còn yêu cầu một sự kiện ledger cho từng mục mới, trong khi `test/support/api-collection-registry-events.ts` chưa được liệt kê cho B8. Đề nghị giữ response theo SPEC, đăng ký tối đa 7 hàng và 3 cờ trong `test/support/api-collection-registry-nested-w5a-b8.ts`, thêm spread vào `test/support/api-collection-registry-nested.ts` và hai ledger event vào `test/support/api-collection-registry-events.ts`. Owner duyệt ba file trên và mở rộng T21 thành ba mục mismatches cộng hai mục B8. Đã áp dụng đúng hai mục và hai sự kiện. Gate và các assertion hiện có giữ nguyên.

## D-3 — Owner duyệt kiểm bảng route sinh tự động

Prettier §2 báo lỗi duy nhất ở `docs/generated/routes.md`. Bản nền `430f8fd6` cũng đỏ ở cùng dòng tiêu đề bảng. Prettier căn bảng Markdown, còn `arch:docs:check` so với kết quả `arch:routes` từng byte sau chuẩn hóa xuống dòng. Bảng B8 hiện khớp trình sinh và có 480 operation.

Owner duyệt dùng `arch:docs:check` cho đúng file `docs/generated/routes.md` của B8. Prettier vẫn kiểm các file khác. Trình sinh, cấu hình, gate và assertion giữ nguyên.

## B2 — Điều kiện merge chưa đạt

`origin/feat/redesign-w5a` ở `92c95171` khi fetch. Commit chỉ ghi tài liệu điểm dừng lint B2 (D-19 làn Codex). Code B2 chưa được đẩy, nên chưa merge vào làn -ai.
