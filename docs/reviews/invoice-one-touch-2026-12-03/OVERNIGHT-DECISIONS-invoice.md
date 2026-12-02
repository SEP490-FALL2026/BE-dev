# Overnight Execution Decisions — invoice-one-touch (SPEC 2.4 / PLAN 2.4)

No out-of-scope business change was authorized or implemented. Every decision below follows SPEC 2.4 + Owner rounds 1–4 (`DECISIONS.md`) and chooses the safest option.

## Quyết định thực thi

- **D-1 (SPEC 2.4 ưu tiên khi PLAN cũ mâu thuẫn):** Giữ Resend + allowlist (I1a/I1b), giữ `@saoviet.example` cho mọi tài khoản trừ `NV-FIN1`/`NV-ITA2` (Q-13), luôn phân loại mọi thuế đọc được là không khấu trừ (`SAFE_DEFAULT`, `CHECK`, không đọc hồ sơ thuế nhà cung cấp — R3-I5), dùng `cardFeeBp` kiểu `int` (0..500).
  - *Cách lùi:* N/A — đây là quyết định đã chốt của Owner trong `DECISIONS.md`.
- **D-2 (Mã lỗi `RATE_TABLE` thiếu/lệch khi nộp hóa đơn — B10):** Dùng `PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE` (422, kèm `details: { currency, rateDate, tableRate }`) theo SPEC §3.6(6), không dùng `VALIDATION_ERROR`.
  - *Cách lùi:* Đổi ánh xạ mã lỗi trong `purchase-invoice-plan.service.ts` + `purchase-invoice.http-errors.ts`.
- **D-3 (Tác vụ song song cho AI-service):** Chạy subagent riêng trên worktree `ai-invoice-one-touch` (tách từ `origin/main` sau khi PR #5 `fix/ocr-deskew` đã merge), tác nhân chính tuần tự hóa commit/push.
- **D-4 (Mở rộng `env-schema.ts` cho `MAIL_ALLOWED_RECIPIENTS` trong production):** Đưa điều kiện `NODE_ENV=production` vào Joi `.when('NODE_ENV', { is: 'production', then: Joi.string().trim().min(1).required(), ... })` thay vì chỉ kiểm tra sau Joi, để khớp chặt với marker `# @production-required` trong `.env.example` và `env-example.spec.ts` (vẫn giữ kiểm tra SMTP ngoài/có xác thực cho non-production).
  - *Cách lùi:* Revert hunk trong `src/infrastructure/config/env-schema.ts`.
- **D-5 (Cập nhật 2 test HTTP contract cũ của `QĐ-111an` cho SPEC 2.4 §3.6):**
  - `test/http/platform/openapi-presentation.http-spec.ts`: cập nhật số operation `486 -> 488` (`purchaseInvoiceConfirmationChallengeCreate` + `exchangeRateList`) và giới hạn kiểm tra "không nhắc tỷ giá" ra ngoài các route thuộc gói `invoice-one-touch` (`exchange-rates`, `purchase-invoices`, `invoice-readings`).
  - `test/http/operating-parameters/reporting-currency.http-spec.ts`: giữ khẳng định `POST /api/v1/exchange-rates` trả `404` (không có route ghi), bỏ khẳng định `GET` trả `404` vì SPEC §3.6(3) mở `GET /api/v1/exchange-rates` chỉ đọc cho `FINANCE`/`IT_ADMIN`.
  - *Cách lùi:* Revert 2 file test khi gỡ feature.
- **D-6 (Đồ thị CLI seed S1 — `SeedCliModule`):** Nạp `FinanceModule` (đã hợp lệ theo `module-graph.gate-spec.ts`) để gọi `FinanceApi.recordRates(rows, 'MANUAL')`; triển khai `DemoAccountsApi.readSigningCode(challengeId)` giải mã AES-256-GCM trực tiếp bằng `OUTBOX_PAYLOAD_KEY` mà không kéo `NotificationsModule` vào `SeedCliModule` (giữ nguyên rào chắn `module-graph.gate-spec.ts`). Đã ghi nhận vào `docs/rules/operational-commands.md` (D-44).
  - *Cách lùi:* Revert commit S1 (`cf0050787`).

## Nợ test (Pre-existing test debt trên `dev` — không sửa theo chỉ đạo điều phối)

- **`test/integration/installation/seed-rerun.integration-spec.ts`** (job `integration (2)`): timeout 325s trên CI (đã ghi nhận từ CI run #1 `46884601328` và là nợ test cũ có sẵn trên `dev`). Điều phối xác nhận giữ nguyên, không sửa.
