# PROGRESS Phần 1 — `ci-do-1.0` & `ci-do-1.1` (`fix/ci-do-seed-fx`)

> Đối chiếu `origin/dev` `8e0515d15` (đã có A1 `#202`, A2 `#205`). Theo SPEC 3.1 §7–§8, `PROMPT-NEON.md` (`ci-do-1.0`) và `PROMPT-NEON-1.1.md` (`ci-do-1.1`, D13-80 → D13-82).

## Tiến độ từng task (T0 → T3, U1 → U2, U4)

| Task | Commit | Nguyên nhân thật / việc đã làm | Lệnh đã chạy (máy) | Kết quả |
| --- | --- | --- | --- | --- |
| T0 (`merged-migrations.txt`) | _(đã đóng ở U1)_ | Ở vòng `ci-do-1.0` ghi `D-1` vì thiếu 24 migration trung gian trước A2; đã đóng ở U1 theo D13-81. | `jest test/gates/migration-order.gate-spec.ts` | Đóng `D-1` ở U1 |
| T1 (`exchange-rate-sync`) | `8577eb92d` | **Xác nhận giả thuyết §0:** `ExchangeRateSyncService.persistValidatedRates` ghi `EXCHANGE_RATE.FETCHED` vào bảng chỉ-ghi-thêm `audit_events` với `created_at = now()` của PostgreSQL (giờ thật `2026-12-13`). Khi Test 2 giả đồng hồ tại `2026-12-09T10:30:00Z`, `lastOutboundCallAt()` trả về mốc `2026-12-13` ⟹ `waitMs = lastCall + 5m - now()` ≈ +4 ngày ⟹ `sleep` không kết thúc trong 30 s. Không có kiểm tra nào cấm năm tương lai. Dời toàn bộ lịch Test 2 sang năm **2037** (`2037-12-04` cùng thứ Sáu), không sửa `src/`, không nới timeout. | `prisma:generate`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates` | Xanh (local; chạy integration ở T3) |
| T2 (`seed-rerun` / `demo-invoice-period`) | `fef86a4a6` | **Nguyên nhân thật:** Jira có `renewalInDays: 20` và đã có `W8-INV-02` (`CONFIRMED`, `offset: -1`). Từ **12/12/2026** trở đi, `renewalDate` nhảy sang `2027-01-01/02` (lưới ngày 01/02), khiến kỳ tháng 9 (`2026-09-01/02`) < `notBefore` (`today - 80`), tháng 11 đã covered, tháng 12 là `currentMonth` ⟹ Jira chỉ còn **1 kỳ** (`2026-10`). `selectSeedPeriods` bắt buộc có `p2` ngay cả khi `spec.p2Target` là `undefined` (Jira chỉ cần P3) ⟹ trả `null` và bỏ luôn Jira P3 (`SUBMITTED` 9→8, `invoiceTasks` `DONE:INVOICED: 1`→`{}`). Sửa `selectSeedPeriods` chỉ đòi `p2` khi `spec.p2Target` có mặt; giữ nguyên `EXPECTED_COUNTS` và README; thêm test TDD (RED → GREEN) cho `2026-12-08`, `2026-12-13`, `2027-01-05`. | `jest demo-invoice-period.steps.spec.ts` (13/13), `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates` (19/19) | Xanh (local; chạy integration ở T3) |
| T3 (CI + Nightly `ci-do-1.0`) | `bd32c4967` | Push `fix/ci-do-seed-fx`, chạy `ci.yml` + `nightly.yml -f ref=bd32c49676af0018d267f26afb708b77bc0a9151` | `pnpm rules:check`, `gh workflow run ci.yml`, `gh workflow run nightly.yml` | **CI xanh 8/8**; Nightly 5/6 xanh (`flows` đỏ do R-2: bản sửa seed T2 tạo đúng `W9-INV-JIRA-202610` ⟹ trùng kỳ với giả định `today - 2` trong `purchase-invoice.flow-spec.ts`) |
| U1 (`merged-migrations.txt`, R-3 / D13-81) | _(commit `ci-do-1.1`)_ | Nối đúng 32 thư mục `prisma/migrations/*` theo thứ tự tên (`20261217000000_requests_not_required_decided_at` → `20261231001700_licensing_drop_re_execution`, gồm 24 migration trung gian + 8 migration A2; không thêm `20261231002000_drop_dead_columns`). Đóng `D-1`. | `jest --config ./test/config/jest.gates.cjs test/gates/migration-order.gate-spec.ts` (6/6), `pnpm test:gates` (19/19, 375/375) | Xanh |
| U2 (`purchase-invoice.flow-spec.ts`, R-2 / D13-80) | _(commit `ci-do-1.1`)_ | Thay giả định `today - 2` tháng còn trống bằng `freeMonthOf(subscriptionId)` đọc `world.facts` (`purchase_invoices.service_month` có `state <> 'RETURNED'`), chọn tháng trống đầu tiên trong `today - 2 .. today - 6` (không có thì throw nêu rõ thuê bao). Giữ nguyên mọi kỳ vọng, không đổi seed. | `pnpm exec eslint test/flows/purchase-invoice.flow-spec.ts`, `pnpm typecheck` | Xanh (local; chạy `flows` trên nightly) |
| U4 (PROGRESS, R-5) | _(commit `ci-do-1.1`)_ | Sửa mô tả nguyên nhân đỏ `flows` theo R-2, bổ sung dòng U1–U2 và kết quả CI/Nightly vòng `ci-do-1.1`. | `pnpm rules:check` | Xanh |

## Mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| _(không còn mục mở)_ | — | — | `D-1` ở vòng `ci-do-1.0` đã đóng hoàn toàn ở U1 (D13-81, thêm đủ 32 dòng vào `merged-migrations.txt`). | — |

> **Ghi chú thêm về T2:** `EXPECTED_COUNTS` trong `seed-rerun.integration-spec.ts` khóa cứng `purchaseInvoices: { CONFIRMED: 8, SUBMITTED: 9, RETURNED: 2 }` và `invoiceTasks: { 'DONE:INVOICED': 1 }` (tức chỉ 1 hóa đơn kỳ của Jira P3; GitHub bị `W10-HIST-GITHUB` cover tháng `-1` nên với `backdate = 80` ngày không đủ 2 kỳ P3+P2). Việc chỉ nới `requireP2` cho spec P3-only (Jira) giữ nguyên `EXPECTED_COUNTS` và README không đổi; nếu Owner muốn seed tạo đủ cả 3 hóa đơn kỳ (GitHub P3+P2 + Jira P3) thì cần PR riêng tăng `INVOICE_PERIOD_BACKDATE_DAYS` kèm cập nhật `EXPECTED_COUNTS`.

## CI & Nightly (GitHub Actions)

- **CI `ci-do-1.0`** (`bd32c49676af0018d267f26afb708b77bc0a9151`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49106003449 — **XANH 8/8** (`select`, `quality` 11m50s, `http-contract` 6m43s, `integration (1)` 33m4s, `integration (2)` 33m57s, `integration (3)` 27m56s, `integration-inband` 7m7s, `e2e-smoke` 1m27s). Cả `seed-rerun.integration-spec.ts` và `exchange-rate-sync.integration-spec.ts` đều xanh.
- **Nightly `ci-do-1.0`** (`bd32c49676af0018d267f26afb708b77bc0a9151`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49106006526 — **Xanh 5/6** (`integration (1)`, `integration (2)`, `integration (3)`, `integration-inband`, `mutation`). **Đỏ 1/6:** `flows` fail 1/12 suite (`test/flows/purchase-invoice.flow-spec.ts:144`: `Expected 201, Received 422`) — nguyên nhân thật (R-2): bài test giả định tháng `today − 2` (`2026-10`) còn trống cho **Jira Standard**, trong khi bản sửa seed T2 tạo đúng `W9-INV-JIRA-202610` ⟹ trùng kỳ.
- **CI & Nightly `ci-do-1.1`:** _(đang chạy sau khi push U1 + U2 + U4)_.
