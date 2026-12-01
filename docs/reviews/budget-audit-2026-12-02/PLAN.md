# PLAN — sửa audit ngân sách (budget-audit, 02/12/2026)

> **Đầu vào:** [SPEC.md](SPEC.md) (hành vi và AC) và [AUDIT.md](AUDIT.md) (bằng chứng).
>
> **Người code:** Neon agent.
>
> **Nhánh:** `fix/w8-budget-audit`, tạo từ `origin/int/redesign-w8`. Không rebase lên `fix/w8-budget-next-year` và không sửa file của nhánh đó (`running-uncommitted*`, `assignment-seat-month.repo.ts`, `licensing-seat-month.types.ts`, `next-year-budget*`).
>
> **Luật mỗi task:**
>
> - Test trước (đỏ), rồi code (xanh). Unit chạy local `pnpm jest <path>`. Integration **chỉ viết**, chạy trên GitHub CI.
> - Không đổi nghiệp vụ ngoài SPEC. Refactor giữ mọi kiểm tra cũ. Assert **mã lỗi**, không chỉ status.
> - Một task = một commit `fix(budgets|requests): <mệnh lệnh ngắn> (budget-audit Tn)`. Task chỉ thêm test cũng dùng mẫu này (theo coordinator).
> - Trước mỗi commit chạy: `pnpm jest <các spec đã đụng>` · `pnpm typecheck` · `pnpm lint`.
> - Trước khi mở PR chạy thêm: `pnpm test` (toàn bộ unit) · `pnpm arch:check` · `pnpm format:check`. Toàn bộ `ci.yml` (integration, gates, http, flows) chạy trên CI của PR vào `int/redesign-w8`, phải xanh hết.
> - Task có ghi **(chờ Owner Qn)**: Owner chưa trả lời thì làm theo phương án khuyến nghị ở SPEC và ghi "Qn: theo khuyến nghị A" trong thân commit.
>
> **Ước lượng:** 11 task bắt buộc ≈ 12,5 h; T7 tùy chọn +1,5 h.

## Thứ tự và phụ thuộc

```text
T1 (F1) ─┐
T2 (F2) ─┤ độc lập, làm trước (Important)
T3 (F3) ─┤
T4 (F4) ─┤
T5 (F5) ─┤ độc lập
T6 (F6) ─┘
T8a..T8e: test-only, làm sau T1–T6 (T8a cần T4 nếu đã có Q3)
T7: tùy chọn, cuối cùng
```

## T1 — Sàn _Trả lại_/_Chuyển_ chỉ trên số cơ sở (S1, F1) · 1 h

**Files:**

- `src/modules/budgets/adjustment/budget-adjustment.policy.ts` (dòng 90: bỏ `+ input.from.reserveMinor`).
- `src/modules/budgets/adjustment/budget-adjustment.policy.spec.ts`:
  - Sửa các ca `:62`, `:67`, `:78` theo số mới (chuyển 20 tr: 160 ≥ 110; từ chối 71 tr: 109 < 110; biên 70 tr qua, 70 tr + 1 đồng không qua).
  - Thêm ca "dự phòng không cứu sàn".
- `test/integration/budgets/budget-adjustment-decision.integration-spec.ts:125` (AC-4: số "178 tr stay" thành số trên cơ sở).
- Mô tả sàn trong `budget-adjustment.controller.ts` (OpenAPI) và `src/modules/budgets/README.md` nếu có chữ "cơ sở + dự phòng".

**Bước:**

1. Sửa spec unit cho khớp AC1/AC2 của S1 và chạy `pnpm jest src/modules/budgets/adjustment/budget-adjustment.policy.spec.ts` (phải đỏ).
2. Sửa dòng 90, chạy lại (phải xanh).
3. Sửa ca integration và OpenAPI. `pnpm typecheck && pnpm lint`.

**Commit:** `fix(budgets): judge the floor of a return or transfer on the base alone (budget-audit T1)`

## T2 — Biên ngày phát hành và tháng kỳ dịch vụ của hóa đơn (S2, F2, chờ Owner Q1) · 1,5 h

**Files:**

- Mới: `src/modules/requests/purchase-invoice/purchase-invoice-dates.policy.ts` (hàm thuần `invoiceDatesRefusal({ issuedOn, servicePeriodMonth, today })`, trả `null | { reason: 'ISSUED_IN_FUTURE', … } | { reason: 'SERVICE_MONTH_OUT_OF_RANGE', earliest, latest }`) và `purchase-invoice-dates.policy.spec.ts`.
- `purchase-invoice.errors.ts`: thêm hai lý do vào `PurchaseInvoiceRefusal`, `problem`/`details`.
- `purchase-invoice.http-errors.ts`: `STATUS` 422 cho cả hai, `details`, ví dụ trong `PURCHASE_INVOICE_ERROR_EXAMPLES`.
- `purchase-invoice-submission.service.ts`: gọi policy **trước** `plan` ở nộp mới và nộp lại. "Hôm nay" lấy từ `OrganizationReadApi.businessToday(now, tx)`.
- Liệt kê mã mới trong mô tả 422 của route ở `purchase-invoices.controller.ts`. Cập nhật test liệt kê mã lỗi (`openapi-example-route-codes-*`) nếu có cho purchase invoice.
- Integration: `test/integration/requests/purchase-invoice-constraints.integration-spec.ts`, thêm AC1–AC4.

**Bước:**

1. Spec thuần với các ca: biên ±12 tháng, qua năm, `0023-10`, `issuedOn` mai/hôm nay theo giờ VN (`2026-11-30T17:30:00Z` là 01/12 VN). `pnpm jest src/modules/requests/purchase-invoice/purchase-invoice-dates.policy.spec.ts` (đỏ), viết policy (xanh).
2. Nối vào service, thêm lỗi và HTTP. `pnpm jest src/modules/requests/purchase-invoice` · `pnpm typecheck` · `pnpm lint`.
3. Viết integration (CI).

**Commit:** `fix(requests): bound the issue date and the service month of a purchase invoice (budget-audit T2)`

## T3 — Bù tháng 12 năm trước và chỉ dọn năm cũ khi tháng 12 đủ (S3, F3, chờ Owner Q2) · 1 h

**Files:**

- `src/modules/budgets/seat-month/seat-month.policy.ts:106-112` (`endedMonthsOf` luôn kèm `Y−1-12-01` đứng đầu, không trùng).
- `seat-month.policy.spec.ts:158` (sửa kỳ vọng và thêm ca tháng 2, tháng 7).
- `src/modules/budgets/commitment/month/commitment-month-settlement.service.ts:235-243` (`isPriorYearReady`: năm `currentYear − 1` thì chỉ `priorDecemberReady`. Thêm `logger.warn` khi `today ≥ (year+1)-02-01` mà chưa sẵn sàng).
- `commitment-month-settlement.service.spec.ts:327` (tách: "≥ 02-01 nhưng tháng 12 chưa đủ thì không dọn" và "đủ thì dọn").
- `seat-month.job.spec.ts` nếu nó khẳng định danh sách tháng.

**Bước:** spec đỏ, code, `pnpm jest src/modules/budgets/seat-month src/modules/budgets/commitment/month` xanh, rồi `pnpm typecheck && pnpm lint`.

**Commit:** `fix(budgets): retry last December's seat-months and sweep the old year only once December is charged (budget-audit T3)`

## T4 — Pending chờ từ năm trước tính vào năm hiện tại (S4, F4, chờ Owner Q3) · 1,5 h

**Files:**

- `src/modules/requests/spend/budget-check.repo.ts:192-264`:
  - `queryPending(..., currentYear?: number)`. Khi có `currentYear`, cột năm = `GREATEST(y.year, ${currentYear}::int)` ở `SELECT`, `WHERE (...) IN` và `GROUP BY`.
  - `pendingFor`, `pendingForItem`, `pendingMany` nhận thêm `currentYear` (tham số cuối, tùy chọn để không vỡ caller cũ).
- `src/modules/requests/spend/budget-check.service.ts:288-289`: truyền `fiscalYearOf(today)`.
- `src/modules/requests/spend/pending-spend.listener.ts:31-37`: đọc `businessToday(new Date(), tx)` qua `OrganizationReadApi` và truyền năm.
- Integration: `test/integration/requests/spend-budget-check-years.integration-spec.ts` (AC1, AC3) và `test/integration/budgets/budget-table.integration-spec.ts` (AC2). Dùng đồng hồ giả của harness hiện có cho ngày 02/01.

**Bước:**

1. Viết integration trước (CI sẽ đỏ trên commit test nếu tách; được phép gộp test và code trong một commit).
2. Đổi SQL, chạy `pnpm jest src/modules/requests/spend` (unit hiện có phải xanh), rồi `pnpm typecheck && pnpm lint`.

**Kiểm tay SQL:** `EXPLAIN` không cần. Chỉ cần đảm bảo `GREATEST` nằm trong cả `WHERE` lẫn `GROUP BY` (cùng biểu thức).

**Commit:** `fix(requests): count a request still waiting from last year in the current year (budget-audit T4)`

## T5 — `yearFacts` chọn version tham chiếu mới nhất (S5, F5) · 0,5 h

**Files:**

- `src/modules/budgets/budget/budget-facts.repo.ts:47-69`: `orderBy: [{ year: 'asc' }, { number: 'desc' }]`, bỏ qua năm đã có trong `facts`.
- Integration: `test/integration/requests/budget-year-end.integration-spec.ts`, thêm `it`: hai version `EXPIRED neverCurrent=false` cùng năm (chèn bằng harness), `BudgetsReadApi.yearFacts` trả bản số lớn hơn.

**Bước:** sửa, `pnpm jest src/modules/budgets/budget` · `pnpm typecheck` · `pnpm lint`. Integration chạy CI.

**Commit:** `fix(budgets): read the newest reference version of a year in the year facts (budget-audit T5)`

## T6 — Nhả toàn phần không để dư khi slice lệch (S6, F6) · 1 h

**Files:**

- `src/modules/budgets/commitment/commitment.service.ts:105-129` (`releaseItemWithSlices`: khi `namedAmount === undefined` và `spread.totalTakenMinor < item.takeMinor` thì `takeMinor = item.takeMinor`, kèm `logger.warn`).
- `src/modules/budgets/commitment/commitment.service.spec.ts`: thêm ca AC của S6 (mock `commitmentMonths.lockOfCommitment` trả 2 slice tổng 800.000 đ cho cam kết 1.000.000 đ). Kiểm `give` nhận `takeMinor = 1.000.000` và `addReleased` tổng 800.000.

**Bước:** `pnpm jest src/modules/budgets/commitment/commitment.service.spec.ts` đỏ, rồi xanh. Sau đó `pnpm jest src/modules/budgets/commitment` · `pnpm typecheck` · `pnpm lint`.

**Commit:** `fix(budgets): release the whole of a commitment even when its month slices hold less (budget-audit T6)`

## T8a — Test U1 và U4 (pending ngoài phiếu, biên năm khi duyệt) · 1,5 h

**Files:**

- `test/integration/requests/spend-batch-ticket-order.integration-spec.ts` (U1).
- `test/integration/requests/spend-budget-check-years.integration-spec.ts` (U4 a/b).

**Nếu đỏ:** dừng, ghi kết quả CI vào PR, báo coordinator. **Không** sửa code trong task này.

**Commit:** `fix(requests): cover pending of other tickets and a decision across the new year (budget-audit T8a)`

## T8b — Test U2 (tính lại seat-month sau khi đã chốt slice) · 1 h

**Files:** `test/integration/budgets/seat-month-stale-snapshot.integration-spec.ts`.

**Commit:** `fix(budgets): cover charging a settled month again with a smaller amount (budget-audit T8b)`

## T8c — Test U5 (duyệt điều chỉnh đồng thời với duyệt chi cùng CC-năm) · 1,5 h

**Files:** `test/integration/budgets/budget-adjustment-decision.integration-spec.ts`. Dùng mẫu hai transaction và `pg_locks` như `:167` và `test/integration/requests/spend-budget-year-lock.integration-spec.ts:100`.

**Kỳ vọng:** hai lệnh xong; lần duyệt chi đọc cơ sở **sau** điều chỉnh nếu điều chỉnh lấy khóa trước, và ngược lại.

**Commit:** `fix(budgets): cover an adjustment decided while a spend decision holds the same budget year (budget-audit T8c)`

## T8d — Test U6 và U7 (hóa đơn khác năm cam kết, `K1` qua 31/12) · 1 h

**Files:** `test/integration/budgets/budget-invoices.integration-spec.ts`.

**Commit:** `fix(budgets): cover invoices whose service month is not the commitment's year (budget-audit T8d)`

## T8e — Test U3 (tiết kiệm _thực_ của gói 12 tháng trả tháng) · 1 h

**Files:** `test/integration/requests/purchase-invoice-line-price.integration-spec.ts`.

**Commit:** `fix(requests): cover the realised saving of a twelve-month plan paid by the month (budget-audit T8e)`

## T7 — (Tùy chọn) Nhớ chi phí đang chạy trong một lô kiểm (S7, F8) · 1,5 h

Chỉ làm khi T1–T8 xong và còn thời gian.

**Files:**

- `src/modules/budgets/running-uncommitted/running-uncommitted-facts.service.ts`: memo `WeakMap<DbTx, …>` có cờ.
- `src/modules/budgets/public/budgets-read.api.ts` (`yearFacts(..., { memo })`).
- `src/modules/requests/spend/budget-check.service.ts` (truyền cờ khi trigger `SUBMISSION` trong lô).
- `running-uncommitted-facts.service.spec.ts`: đếm số lần gọi.

**Lưu ý:** thấy ghi seat trong cùng `tx` của lô thì bỏ task và ghi lý do trong PR.

**Commit:** `fix(budgets): read the running cost once per batch of checks (budget-audit T7)`

## Kết thúc

1. `pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm arch:check` · `pnpm format:check` local, tất cả xanh.
2. Push `fix/w8-budget-audit`, mở PR vào `int/redesign-w8`. Thân PR liệt kê T1…T8 với phát hiện F1…F8, câu trả lời Q1–Q3 đã áp (hoặc "theo khuyến nghị"), và link tới `docs/reviews/budget-audit-2026-12-02/`.
3. Chờ **toàn bộ** job `ci.yml` xanh (integration, gates, http, flows). Đỏ thì sửa trong nhánh, không tắt test.
4. Không merge: coordinator review sâu (reviewer độc lập) trước khi Owner duyệt.
