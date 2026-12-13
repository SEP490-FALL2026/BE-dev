# PROGRESS Phần 1 — `ci-do-1.0` (`fix/ci-do-seed-fx`)

> Đối chiếu `origin/dev` `8e0515d15` (đã có A1 `#202`, A2 `#205`). Theo SPEC 3.1 §7–§8 và `PROMPT-NEON.md` (`ci-do-1.0`).

## Tiến độ từng task (T0 → T3)

| Task | Commit | Nguyên nhân thật / việc đã làm | Lệnh đã chạy (máy) | Kết quả |
| --- | --- | --- | --- | --- |
| T0 (`merged-migrations.txt`) | _(mục bỏ `D-1`)_ | Thử thêm 8 dòng A2 vào cuối `scripts/verify/merged-migrations.txt` ⟹ gate `migration-order.gate-spec.ts` đỏ vì 24 migration đã merge trước A2 (`20261217000000_requests_not_required_decided_at` → `20261231000200_drop_otp_tables`) chưa có trong `merged-migrations.txt`. Khôi phục file, ghi `D-1`. | `jest test/gates/migration-order.gate-spec.ts` | Ghi `D-1`, khôi phục file |
| T1 (`exchange-rate-sync`) | `8577eb92d` | **Xác nhận giả thuyết §0:** `ExchangeRateSyncService.persistValidatedRates` ghi `EXCHANGE_RATE.FETCHED` vào bảng chỉ-ghi-thêm `audit_events` với `created_at = now()` của PostgreSQL (giờ thật `2026-12-13`). Khi Test 2 giả đồng hồ tại `2026-12-09T10:30:00Z`, `lastOutboundCallAt()` trả về mốc `2026-12-13` ⟹ `waitMs = lastCall + 5m - now()` ≈ +4 ngày ⟹ `sleep` không kết thúc trong 30 s. Không có kiểm tra nào cấm năm tương lai. Dời toàn bộ lịch Test 2 sang năm **2037** (`2037-12-04` cùng thứ Sáu), không sửa `src/`, không nới timeout. | `prisma:generate`, `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates` | Xanh (local; chạy integration ở T3) |
| T2 (`seed-rerun` / `demo-invoice-period`) | `fef86a4a6` | **Nguyên nhân thật:** Jira có `renewalInDays: 20` và đã có `W8-INV-02` (`CONFIRMED`, `offset: -1`). Từ **12/12/2026** trở đi, `renewalDate` nhảy sang `2027-01-01/02` (lưới ngày 01/02), khiến kỳ tháng 9 (`2026-09-01/02`) < `notBefore` (`today - 80`), tháng 11 đã covered, tháng 12 là `currentMonth` ⟹ Jira chỉ còn **1 kỳ** (`2026-10`). `selectSeedPeriods` bắt buộc có `p2` ngay cả khi `spec.p2Target` là `undefined` (Jira chỉ cần P3) ⟹ trả `null` và bỏ luôn Jira P3 (`SUBMITTED` 9→8, `invoiceTasks` `DONE:INVOICED: 1`→`{}`). Sửa `selectSeedPeriods` chỉ đòi `p2` khi `spec.p2Target` có mặt; giữ nguyên `EXPECTED_COUNTS` và README; thêm test TDD (RED → GREEN) cho `2026-12-08`, `2026-12-13`, `2027-01-05`. | `jest demo-invoice-period.steps.spec.ts` (13/13), `typecheck`, `eslint`, `arch:check`, `rules:check`, `test:gates` (19/19) | Xanh (local; chạy integration ở T3) |
| T3 (CI + Nightly) | `bd32c4967` | Push `fix/ci-do-seed-fx`, chạy `ci.yml` + `nightly.yml -f ref=bd32c49676af0018d267f26afb708b77bc0a9151` | `pnpm rules:check`, `gh workflow run ci.yml`, `gh workflow run nightly.yml` | **CI xanh 8/8** (`integration (2)` xanh 100%); Nightly 5/6 xanh (`integration (2)` xanh; `flows` đỏ 1 bài ngoài phạm vi) |

## Mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| D-1 | T0 — danh sách migration A2 | `scripts/verify/merged-migrations.txt` | Dòng cuối hiện là `20261216000000_w8_invoice_reconciliation_snapshot`; giữa nó và 8 migration A2 còn **24 migration đã merge** (`20261217000000_requests_not_required_decided_at` → `20261231000200_drop_otp_tables`) chưa được liệt kê, nên thêm đúng 8 dòng A2 làm đỏ `test/gates/migration-order.gate-spec.ts`. | Owner bổ sung đủ 24 migration trung gian (`20261217000000..20261231000200`) rồi mới nối 8 dòng A2 vào `merged-migrations.txt`. |

> **Ghi chú thêm về T2:** `EXPECTED_COUNTS` trong `seed-rerun.integration-spec.ts` khóa cứng `purchaseInvoices: { CONFIRMED: 8, SUBMITTED: 9, RETURNED: 2 }` và `invoiceTasks: { 'DONE:INVOICED': 1 }` (tức chỉ 1 hóa đơn kỳ của Jira P3; GitHub bị `W10-HIST-GITHUB` cover tháng `-1` nên với `backdate = 80` ngày không đủ 2 kỳ P3+P2). Việc chỉ nới `requireP2` cho spec P3-only (Jira) giữ nguyên `EXPECTED_COUNTS` và README không đổi; nếu Owner muốn seed tạo đủ cả 3 hóa đơn kỳ (GitHub P3+P2 + Jira P3) thì cần PR riêng tăng `INVOICE_PERIOD_BACKDATE_DAYS` kèm cập nhật `EXPECTED_COUNTS`.

## CI & Nightly (GitHub Actions)

- **CI (`fix/ci-do-seed-fx`)** (`bd32c49676af0018d267f26afb708b77bc0a9151`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49106003449 — **XANH 8/8** (`select`, `quality` 11m50s, `http-contract` 6m43s, `integration (1)` 33m4s, `integration (2)` 33m57s, `integration (3)` 27m56s, `integration-inband` 7m7s, `e2e-smoke` 1m27s). Cả `seed-rerun.integration-spec.ts` và `exchange-rate-sync.integration-spec.ts` đều xanh.
- **Nightly (`fix/ci-do-seed-fx`)** (`bd32c49676af0018d267f26afb708b77bc0a9151`): https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49106006526 — **Xanh 5/6** (`integration (1)`, `integration (2)`, `integration (3)`, `integration-inband`, `mutation`). **Đỏ 1/6:** `flows` fail 1/12 suite (`test/flows/purchase-invoice.flow-spec.ts`: `Expected 201, Received 422`, ngoài phạm vi Phần 1).
