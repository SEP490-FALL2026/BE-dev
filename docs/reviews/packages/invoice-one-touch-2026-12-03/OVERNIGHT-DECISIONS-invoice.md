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
- **D-6 (Đồ thị CLI seed S1 — `SeedCliModule`):** Tách `RequestsLocalSeedFacadeModule` (`LocalDemoSigningChallengeApi`) và `NotificationsLocalSeedFacadeModule` (`LocalDemoOutboxReaderApi`) chỉ dùng riêng cho `SeedCliModule` (theo đúng mẫu `BudgetsLocalSeedFacadeModule`), property-inject `@Optional() @Inject(...)` cùng `FinanceApi` vào `DemoAccountsApi` để cả `ops:seed` CLI lẫn các integration test gọi `runSeed({ accounts })` đều hoạt động mà không vượt giới hạn `max-params` và không vi phạm `architecture-boundaries`/`module-graph`/`operational-commands`.
  - *Cách lùi:* Revert 2 module facade local và `DemoAccountsApi` property injection.
- **D-7 (`AccountRateLimiter` `@Optional()` `ThrottlerStorage` cho CLI graph):** Đánh dấu `@Optional()` cho `ThrottlerStorage` trong `AccountRateLimiter` vì các CLI graph (`RecordSuperAdminEventCliModule`) không nạp HTTP `ThrottlerModule` nhưng vẫn nạp `RequestsModule` (chứa `PurchaseInvoiceSigningService`). Trong HTTP API (`AppModule`), `ThrottlerStorage` luôn được cung cấp bởi `SecurityModule` nên hành vi rate limit không đổi.
  - *Cách lùi:* Chuyển `PurchaseInvoiceSigningService` sang `RequestsHttpModule` và export `PurchaseInvoiceRepo` (hoặc tạo facade repo).
- **D-8 (Cập nhật 2 số đếm S1 trong `EXPECTED_COUNTS` của `seed-rerun.integration-spec.ts`):** Ở CI Run #9 (`46925692315`), `seed-rerun.integration-spec.ts` không bị timeout mà chỉ lệch đúng 2 số do S1 thêm 2 hóa đơn `W9-INV-11` và `W9-INV-12` (`purchaseInvoices.SUBMITTED: 4 -> 6`, `invoiceReadingsByFile.COMPLETED: 6 -> 8`). Chỉ cập nhật 2 số đếm hợp đồng S1 này, không sửa bất kỳ timeout/logic chậm nào của nợ test cũ.
  - *Cách lùi:* `git checkout origin/dev -- test/integration/installation/seed-rerun.integration-spec.ts`.
- **D-9 (M-2 nối `targetExists` vào `InvoicePrefillService.compute` thay vì xóa):** SPEC §3.4 (M5) yêu cầu đích đọc phải tồn tại và thuộc tổ chức, không thì coi như vắng + `LINK_UNKNOWN`. Nối `RequestsPurchaseInvoiceReadApi.targetExists` trong `InvoicePrefillService.compute` (khi `false` bỏ id khỏi `effectiveTarget` ⟹ `cells.link = NONE/CHECK/LINK_UNKNOWN`, không ghi `body.link`).
  - *Cách lùi:* Revert commit M-2 (`8b31248d0`).
- **D-10 (I-1 wire `OperatingParametersApi.getNonWorkingDates` tại `WorkerModule`/`ExchangeRateSyncTimer`):** Luật kiến trúc `same-tier-finance` (`.dependency-cruiser.cjs`) cấm `finance` import `operating-parameters` cùng tier. Vì vậy `WorkerModule` nạp `OperatingParametersModule` và `ExchangeRateSyncTimer` truyền `(from, to) => this.operatingParameters.getNonWorkingDates(from, to)` qua `FinanceApi.syncDailyAndBackfill`, còn `ExchangeRateSyncService` dùng `setTimeout` thật có `onModuleDestroy` và ném lỗi khi lượt hằng ngày thất bại cả JSON + XML để timer lên lịch thử lại 10/20/40/80/160 phút.
  - *Cách lùi:* Revert commit I-1 (`d13eb7367`).
- **D-11 (R2-M1 phương án A — giữ loại `PLAN` cho dòng không đạt điều kiện số học):** SPEC §3.7.2 định nghĩa `USAGE` hẹp (số lượng không nguyên hoặc từ khóa đo lường) và không có loại riêng cho dòng còn lại không đủ số lượng/thành tiền dương. Do đó `classifyLine` giữ loại `PLAN` thay vì đẩy sang `USAGE`, nhưng `resolveQuantityAndPrice` / `resolveSubscriptionD2` / `resolveTargetD2` kiểm `isValidPlanLine` và bỏ trống `quantity`/`unitPrice` khi dòng không đạt điều kiện (không phát sinh lý do sai `USAGE_LINES`, và đích `SUBSCRIPTION` có ≥ 2 dòng PLAN vẫn ra `MIXED_LINES`). Không đổi đáp án của bất kỳ mẫu EV-01..EV-17 nào.
  - *Cách lùi:* Revert commit R2-M1 trong `invoice-layout.policy.ts`.

## Nợ test (Pre-existing test debt trên `dev` — không sửa theo chỉ đạo điều phối)

- **`test/integration/installation/seed-rerun.integration-spec.ts`** (job `integration (2)`): có nợ flake/timeout 325s trên kết nối chậm (đã ghi nhận từ CI run #1 `46884601328` và có sẵn trên `dev`). Không sửa logic timeout/relay của test này; chỉ đồng bộ 2 số đếm S1 (`W9-INV-11`/`12`) theo D-8.
