# T0 — vấn đề source và kiểm chứng ngoài làn TEST

Skill đã đọc: Skill Preflight trong `../PROGRESS-w8-tests.md`.

## Q-1 — unit fixture phụ thuộc tháng chạy, không xác nhận bug nghiệp vụ source

- CI `46490975786`, quality job `142103350192`, 4 test sai `varianceMonth`.
- Kích hoạt: chạy ngày 01/12/2026 giờ Việt Nam, trong khi spec kỳ vọng `2026-11-01`
  mà không cố định Date. Thực tế service trả `2026-12-01`.
- Source: `src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:57,94–102`.
- Spec: cùng thư mục, `purchase-invoice-confirmation.service.spec.ts:159,187,225,254`.
- Không sửa vì `src/**` ngoài quyền TEST. Ghi đủ tên/lý do ở `../FIX-TEST-w8-tests.md`.
- Chưa xác nhận lỗi nghiệp vụ; thay expected theo ngày chạy sẽ che clock fixture sai.
