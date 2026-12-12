# PLAN — sửa audit ngân sách (budget-audit, 02/12/2026)

> **Đầu vào:** [SPEC.md](SPEC.md) (hành vi và AC), [AUDIT.md](AUDIT.md) (bằng chứng), [REVIEW-opus.md](REVIEW-opus.md) (review độc lập, R1–R18 đã áp; xem mục cuối). Owner đã chốt Q1–Q5 = A trong `CODE-PROMPT-NEON.md`, mục _Owner chốt_.
>
> **Người code:** Neon agent, theo `CODE-PROMPT-NEON.md`.
>
> **Nhánh:** `fix/w8-budget-audit`, tạo từ `origin/int/redesign-w8`. Không rebase lên `fix/w8-budget-next-year`.
>
> **File cấm sửa** (thuộc nhánh `fix/w8-budget-next-year`, R7):
>
> - `src/modules/budgets/running-uncommitted/**` (gồm `running-uncommitted-facts.service(.spec).ts`)
> - `src/modules/budgets/public/budgets.extension-points.ts`, `src/modules/budgets/public/budgets-read.api.ts`
> - `budgets-read-facade.module.ts`, `requests-work-facade.module.ts` (mọi `*-facade.module.ts` nhánh đó chạm)
> - `src/core/seat-month-cost.ts` (+ spec)
> - `src/modules/licensing/assignment/assignment-seat-month.repo.ts`, `licensing-seat-month.types.ts`
> - `src/modules/budgets/budget-view/*.spec.ts`, `src/modules/budgets/review/budget-review-figures.service.spec.ts`
> - `src/modules/requests/spend-approval-view/next-year-*`
> - `src/modules/budgets/README.md` và README module `requests`
> - `test/gates/module-graph.gate-spec.ts`, `docs/generated/module-graph.md`
>
> Task nào buộc phải chạm một file trong danh sách thì **dừng** và báo coordinator.
>
> **Luật mỗi task** (đồng bộ với `CODE-PROMPT-NEON.md`, R16):
>
> 1. Test đỏ trước, rồi sửa tối thiểu cho xanh.
> 2. Bộ kiểm nhanh, chạy theo thứ tự:
>    - `pnpm typecheck`
>    - lint các file đã sửa: `NODE_OPTIONS=--max-old-space-size=4096 pnpm eslint <files>`
>    - `pnpm arch:check`
>    - `pnpm rules:check`
>    - `pnpm test:gates`
>    - `CI=true pnpm jest <spec đã sửa> --maxWorkers=2`
> 3. Task chạm HTTP/lỗi thêm: `pnpm openapi:export && git diff --exit-code -- openapi.json`. Có diff thì commit `openapi.json` trong cùng commit.
> 4. Commit `fix(budgets|requests): <mệnh lệnh ngắn> (budget-audit Tn)`, không dòng attribution AI; task chỉ thêm test cũng dùng mẫu này. Push `origin fix/w8-budget-audit`.
>
> **Không** chạy test http/integration/e2e/flows, Docker hay DB ở máy: integration chỉ viết, chạy trên GitHub CI.
>
> Không nới test hoặc gate, không `skip`/`only`. Test cũ vỡ vì luật mới thì chỉ sửa **input**, giữ assert.
>
> **Ước lượng:** 11 task, khoảng 13,75 h.

## Thứ tự và phụ thuộc

```text
T1 (F1) ──────────────┐
T2a (F2 code) → T2b (F2 FIX-TEST, cùng PR, trước khi chạy CI)
T3 (F3) ──────────────┤ độc lập
T4 (F4) ──────────────┤
T5 (F5) ──────────────┤
T6 (F6) ──────────────┘
T8a..T8d: test-only, sau T1–T6 (T8a chạy sau T4)
```

| Task     | Phát hiện              | Giờ         |
| -------- | ---------------------- | ----------- |
| T1       | F1                     | 1,25        |
| T2a      | F2 (code + đăng ký mã) | 1,5         |
| T2b      | F2 (FIX-TEST)          | 1,5         |
| T3       | F3                     | 1,5         |
| T4       | F4                     | 1,5         |
| T5       | F5                     | 0,5         |
| T6       | F6                     | 1           |
| T8a      | U1, U4                 | 1,5         |
| T8b      | U2                     | 1           |
| T8c      | U5                     | 1,5         |
| T8d      | U6, U7                 | 1           |
| **Tổng** |                        | **≈ 13,75** |

## T1 — Sàn _Trả lại_/_Chuyển_ chỉ trên số cơ sở (S1, F1) · 1,25 h

**Files:**

- `src/modules/budgets/adjustment/budget-adjustment.policy.ts`:
  - Dòng 90: bỏ `+ input.from.reserveMinor`.
  - Docblock `:50-52`: "its base after the adjustment and its reserve" thành "its base after the adjustment".
- `src/modules/budgets/adjustment/budget-adjustment.types.ts:29`: comment theo nghĩa mới.
- `src/modules/budgets/adjustment/budget-adjustment.policy.spec.ts`:
  - Sửa các ca `:62`, `:67`, `:78` theo số mới (chuyển 20 tr: 160 ≥ 110; từ chối 71 tr: 109 < 110; biên 70 tr qua, 70 tr + 1 đồng không qua).
  - Thêm ca "dự phòng không cứu sàn".
- `test/integration/budgets/budget-adjustment.integration-spec.ts:122-129` (T-AD1, R2):
  - Tiêu đề thành "gives 20 tr (160 is not below 110) and not 90 tr (90 is)".
  - `afterMinor: String(90 * M)` (trước đây `108 * M`).
- `test/integration/budgets/budget-adjustment-decision.integration-spec.ts:125,132-133` (AC-4):
  - Tiêu đề "178 tr stay" thành "160 tr stay".
  - `afterMinor: String(160 * M)`.
  - `floorMinor > 160 * M`. Ca vẫn phải ra `BELOW_FORECAST_FLOOR`: 70 tr giữ thêm làm dự kiến vượt 160 tr.
- Mô tả OpenAPI ở `budget-adjustment.controller.ts`: chỉ sửa nếu có nhắc dự phòng ở sàn.
- **Không** sửa README (R17).

**Bước:**

1. Sửa spec unit theo AC1/AC2. Chạy `CI=true pnpm jest src/modules/budgets/adjustment/budget-adjustment.policy.spec.ts --maxWorkers=2` (phải đỏ).
2. Sửa dòng 90, docblock và comment. Chạy lại (phải xanh).
3. Sửa hai integration spec (chỉ số; mã lỗi và khóa `details` giữ nguyên). Chạy bộ kiểm nhanh. Nếu mô tả OpenAPI đổi thì `openapi:export`.

**Commit:** `fix(budgets): judge the floor of a return or transfer on the base alone (budget-audit T1)`

## T2a — Biên ngày phát hành và tháng kỳ dịch vụ: code và đăng ký mã (S2, F2, Q1 = A) · 1,5 h

**Files code:**

- Mới: `src/modules/requests/purchase-invoice/purchase-invoice-dates.policy.ts`. Hàm thuần `invoiceDatesRefusal({ issuedOn, servicePeriodMonth, today })` trả `null`, hoặc `{ reason: 'ISSUED_IN_FUTURE', issuedOn, today }`, hoặc `{ reason: 'SERVICE_MONTH_OUT_OF_RANGE', servicePeriodMonth, earliest, latest }`.
- Mới: `purchase-invoice-dates.policy.spec.ts` (cạnh file).
- `purchase-invoice-plan.service.ts`: trong `plan()`, **sau** `const facts = await this.factsOf(...)`, đọc `today = await this.organizationReads.businessToday(new Date(), tx)`, gọi policy và ném `PurchaseInvoiceRefusedError` với `extra` (R4). Không thêm dependency mới.
- `purchase-invoice.dto.ts`: `refine` cho `issuedOn ≥ 2000-01-01` (trả `VALIDATION_ERROR`, R10).

**Files đăng ký mã (R3):**

1. `purchase-invoice.errors.ts`:
   - Thêm `ISSUED_IN_FUTURE` và `SERVICE_MONTH_OUT_OF_RANGE` vào `PurchaseInvoiceRefusal`.
   - Mở rộng `extra` với `issuedOn?`, `today?`, `servicePeriodMonth?`, `earliest?`, `latest?`.
2. `purchase-invoice.http-errors.ts`:
   - `STATUS` 422 cho cả hai mã.
   - Map các trường của `extra` vào `details`.
   - Thêm hai mục vào `PURCHASE_INVOICE_ERROR_EXAMPLES`.
3. `purchase-invoices.controller.ts`: thêm hai mã vào mô tả và `examples` của `INVALID_PREVIEW` và `INVALID_SUBMISSION` (`RESUBMIT_ERRORS` dùng `INVALID_SUBMISSION` nên áp luôn cho nộp lại).
4. `test/support/openapi-example-route-codes-requests.ts`: thêm hai mã vào `'422'` của `purchaseInvoicePreview`, `purchaseInvoiceSubmit`, `purchaseInvoiceResubmit`.
5. `src/app/messages/requests-spend.messages.ts`:
   - Hai mục `vi`/`en`, biến `{...}` khớp khóa `details` (gate `test/gates/user-messages.gate-spec.ts`).
   - Nếu `message` gốc khác mẫu "The purchase invoice was refused: X." thì thêm `rawEnDefaults`.
6. `pnpm openapi:export`, commit `openapi.json`.

**Integration (viết, chạy CI):** `test/integration/requests/purchase-invoice-constraints.integration-spec.ts` với AC1–AC5 của S2. AC4 (preview) gọi `POST /purchase-invoices/preview`.

**Bước:**

1. Viết spec thuần: biên ±12 tháng, cửa sổ qua năm, `0023-10`, `issuedOn` mai/hôm nay theo giờ VN (`2026-11-30T17:30:00Z` là 01/12 VN). Chạy `CI=true pnpm jest src/modules/requests/purchase-invoice/purchase-invoice-dates.policy.spec.ts --maxWorkers=2` (đỏ), viết policy (xanh).
2. Nối vào `plan()`, thêm lỗi, HTTP, messages, manifest. Chạy `CI=true pnpm jest src/modules/requests/purchase-invoice --maxWorkers=2`, bộ kiểm nhanh, `openapi:export` + diff.
3. Viết integration.

**Commit:** `fix(requests): bound the issue date and the service month of a purchase invoice (budget-audit T2a)`

## T2b — FIX-TEST: sửa ngày input của test cũ theo luật ngày hóa đơn (S2 AC6, R1) · 1,5 h

Theo nếp _logic now, tests per wave_: test của luật mới sửa ngay trong wave. **Chỉ đổi ngày/tháng input, không đổi assert.**

**Cách sửa:**

- Ca không cần một ngày phát hành cụ thể: `issuedOn` cố định thành `h.today()`. `servicePeriodMonth` giữ nguyên nếu vẫn trong ±12 tháng quanh hôm nay.
- Ca cần ngày phát hành ở tương lai so với ngày chạy: dùng `pretendBusinessToday(h.ctx.app, <ngày>)` (`test/support/pretend-today.ts`) **chỉ quanh lệnh nộp**, rồi trả lại ngày thật.

**Đỏ ngay bây giờ:**

- `test/integration/requests/purchase-invoice-decision.integration-spec.ts:222` (`issuedOn: ${h.year + 1}-01-02`, ca "December invoice paid in January"). Dùng `pretendBusinessToday(h.ctx.app, \`${h.year + 1}-01-02\`)` quanh lệnh nộp, giữ ý "thực chi theo năm kỳ dịch vụ, không theo năm phát hành".
- `test/integration/licensing/realised-saving-on-invoice.integration-spec.ts:134,148,187` và ca `:211` (`h.inDays(65)`, `${secondMonth}-02`). Đổi `issuedOn = h.today()`; nếu ca cần tháng sau thì dùng `pretendBusinessToday`.

**Đỏ từ 01/01/2027 tới hết tháng 10** (đang dùng `issuedOn: ${h.year}-11-0x`). Đổi `issuedOn` thành `h.today()`; cần đúng tháng 11 thì dùng `pretendBusinessToday`:

- `test/integration/requests/purchase-invoice.integration-spec.ts:105`
- `test/integration/requests/purchase-invoice-decision.integration-spec.ts:106,458`
- `test/integration/requests/purchase-invoice-line-overlap.integration-spec.ts:102`
- `test/integration/requests/purchase-invoice-line-price.integration-spec.ts:87`
- `test/integration/requests/purchase-invoice-pool-variance.integration-spec.ts:193,314,338` (file đã giả ngày: kiểm lại ngày giả có ≥ `issuedOn` không)
- `test/integration/requests/purchase-invoice-responsible.integration-spec.ts:76`
- `test/integration/requests/invoice-discrepancy.integration-spec.ts:154`
- `test/integration/usage/vendor-account-review.integration-spec.ts:254`
- `test/integration/_serial/database-runtime-role-invoice-write.integration-spec.ts:64`

**Rà thêm** (sửa nếu có `issuedOn` cố định ở tương lai hoặc phụ thuộc năm):

- `test/integration/ai-assist/invoice-reconciliation.integration-spec.ts`
- `test/integration/dashboards/dashboards-http.integration-spec.ts`
- `test/integration/requests/lot-invoice-withdrawal-race.integration-spec.ts`
- `flows/purchase-invoice.flow-spec.ts` (dùng `today()`, có lẽ an toàn)

**Không ảnh hưởng:** `test/support/book-purchase-invoice.ts` và các unit spec ở `src/modules/budgets/invoice/*`, vì chúng gọi thẳng `BudgetsApi`, không qua `plan()`.

**Bước:** sửa từng file, `pnpm typecheck`, lint các file sửa. Chạy CI ở bước cuối PLAN cùng T2a.

**Commit:** `fix(requests): date the purchase invoices of the tests by the business day under the new issue-date rule (budget-audit T2b)`

## T3 — Bù tháng 12 năm trước và chỉ dọn năm cũ khi tháng 12 đủ (S3, F3, Q2 = A) · 1,5 h

**Files:**

- `src/modules/budgets/seat-month/seat-month.policy.ts:106-112`: `endedMonthsOf` luôn kèm `Y−1-12-01` đứng đầu, không trùng.
- `seat-month.policy.spec.ts:158`: sửa kỳ vọng, thêm ca tháng 2 và tháng 7.
- `src/modules/budgets/seat-month/seat-month.service.spec.ts:59-98` (R5): đổi kỳ vọng `charged`, `subscriptions`, mảng `[true,true,true]` theo danh sách có `2025-12-01` đứng đầu (S3 AC4). Không đổi mock để né.
- `src/modules/budgets/commitment/month/commitment-month-settlement.service.ts:235-243`:
  - `isPriorYearReady`: với năm `currentYear − 1` chỉ dựa vào `priorDecemberReady`.
  - Warn một lần mỗi ngày nghiệp vụ (R14): field `lastWarnedOn`.
- **Spec mới cạnh file** `commitment-month-settlement-prior-year.service.spec.ts` (R6): ca "≥ 02-01 nhưng tháng 12 chưa đủ thì không dọn, warn một lần" và "đủ thì dọn". Spec cũ `commitment-month-settlement.service.spec.ts` đã đủ 400 dòng (trần `module-layout`):
  - Chuyển ca `:327` sang file mới (sửa kỳ vọng theo luật mới).
  - **Không** thêm dòng vào file cũ.
- `seat-month.job.spec.ts`: sửa nếu nó khẳng định danh sách tháng.

**Rủi ro integration (R18):** `test/integration/budgets/seat-month.integration-spec.ts:304-318` khẳng định `secondPass.failed === 0`. Nay sweeper luôn thử tháng 12 năm trước; nếu DB dùng chung có subscription seat tháng 12 lỗi giá thì ca có thể đỏ. Kiểm trên CI; nếu đỏ thì lọc kết quả theo subscription của chính test, **không** nới assert.

**Bước:** spec đỏ → code → `CI=true pnpm jest src/modules/budgets/seat-month src/modules/budgets/commitment/month --maxWorkers=2` xanh → bộ kiểm nhanh.

**Commit:** `fix(budgets): retry last December's seat-months and sweep the old year only once December is charged (budget-audit T3)`

## T4 — Pending chờ từ năm trước tính vào năm hiện tại (S4, F4, Q3 = A) · 1,5 h

**Files:**

- `src/modules/requests/spend/budget-check.repo.ts:192-264`:
  - `queryPending(pairs, tx, exceptRequestId, ticketScope, currentYear: number)`, tham số **bắt buộc** (R12).
  - Một biểu thức `GREATEST(y.year, ${currentYear}::int)` dùng chung ở `SELECT`, `WHERE (...) IN`, `GROUP BY`.
  - `pendingFor`, `pendingForItem`, `pendingMany` nhận `currentYear` bắt buộc.
- `src/modules/requests/spend/budget-check.service.ts:288-289`: truyền `fiscalYearOf(today)`.
- `src/modules/requests/spend/pending-spend.listener.ts:31-37`: inject `OrganizationReadApi` (nếu chưa có), đọc `businessToday(new Date(), tx)`, truyền `fiscalYearOf(...)`. **Không** đổi chữ ký trong `budgets.extension-points.ts`.
- Unit spec hiện có của repo/listener/service gọi các hàm này: thêm đối số `currentYear`.
- Integration: `test/integration/requests/spend-budget-check-years.integration-spec.ts` (AC1, AC3) và `test/integration/budgets/budget-table.integration-spec.ts` (AC2). Dùng `pretendBusinessToday` cho ngày 02/01.

**Bước:** viết integration, đổi SQL và chữ ký (TypeScript sẽ chỉ ra mọi caller), `CI=true pnpm jest src/modules/requests/spend --maxWorkers=2`, bộ kiểm nhanh.

**Commit:** `fix(requests): count a request still waiting from last year in the current year (budget-audit T4)`

## T5 — `yearFacts` chọn version tham chiếu mới nhất (S5, F5) · 0,5 h

**Files:**

- `src/modules/budgets/budget/budget-facts.repo.ts:47-69`: `orderBy: [{ year: 'asc' }, { number: 'desc' }]`; bỏ qua năm đã có trong `facts`.
- Integration: `test/integration/requests/budget-year-end.integration-spec.ts`, thêm `it`: hai version `EXPIRED neverCurrent=false` cùng năm (chèn bằng harness), `yearFacts` trả bản số lớn hơn.

**Bước:** sửa, `CI=true pnpm jest src/modules/budgets/budget --maxWorkers=2`, bộ kiểm nhanh.

**Commit:** `fix(budgets): read the newest reference version of a year in the year facts (budget-audit T5)`

## T6 — Nhả toàn phần không để dư khi slice lệch hoặc rỗng (S6, F6, R8) · 1 h

**Files:**

- `src/modules/budgets/commitment/commitment.service.ts:105-129` (`releaseItemWithSlices`):
  - Khi `namedAmount === undefined`: `residual = item.takeMinor − spread.totalTakenMinor`.
  - Chuyển `if (spread.totalTakenMinor <= 0n) return null;` xuống **sau**; chỉ trả `null` khi cả spread lẫn dư bằng 0.
  - Có dư thì `give` với `takeMinor = item.takeMinor` và `logger.warn`.
- `src/modules/budgets/commitment/commitment.service.spec.ts`: thêm AC1–AC3 của S6.
  - AC1: mock `lockOfCommitment` trả 2 slice tổng 800.000 đ cho cam kết 1.000.000 đ.
  - AC2: các slice còn 0, cam kết giữ 1.000.000 đ.
  - AC3: giữ 0.
  - Kiểm `give` nhận `takeMinor` đúng và tổng `addReleased`.
  - Nếu file vượt 400 dòng thì đặt trong spec mới cạnh file `commitment-release-residual.service.spec.ts`.

**Bước:** `CI=true pnpm jest src/modules/budgets/commitment/commitment.service.spec.ts --maxWorkers=2` đỏ rồi xanh. Sau đó `CI=true pnpm jest src/modules/budgets/commitment --maxWorkers=2` và bộ kiểm nhanh.

**Commit:** `fix(budgets): release the whole of a commitment even when its month slices hold less or nothing (budget-audit T6)`

## T8a — Test U1 và U4 (pending ngoài phiếu, biên năm khi duyệt) · 1,5 h

**Files:**

- `test/integration/requests/spend-batch-ticket-order.integration-spec.ts` (U1).
- `test/integration/requests/spend-budget-check-years.integration-spec.ts` (U4 a/b, dùng `pretendBusinessToday` cho 31/12 và 01/01).

**Nếu đỏ:** dừng, ghi kết quả CI vào PR, báo coordinator. **Không** sửa code trong task này.

**Commit:** `fix(requests): cover pending of other tickets and a decision across the new year (budget-audit T8a)`

## T8b — Test U2 (tính lại seat-month sau khi đã chốt slice) · 1 h

**Files:** `test/integration/budgets/seat-month-stale-snapshot.integration-spec.ts`.

**Commit:** `fix(budgets): cover charging a settled month again with a smaller amount (budget-audit T8b)`

## T8c — Test U5 (duyệt điều chỉnh đồng thời với duyệt chi cùng CC-năm) · 1,5 h

**Files:** `test/integration/budgets/budget-adjustment-decision.integration-spec.ts`. Dùng mẫu hai transaction và `pg_locks` như `:167` và `test/integration/requests/spend-budget-year-lock.integration-spec.ts:100`.

**Kỳ vọng:** cả hai lệnh xong. Nếu điều chỉnh lấy khóa trước thì lần duyệt chi đọc cơ sở **sau** điều chỉnh, và ngược lại.

**Commit:** `fix(budgets): cover an adjustment decided while a spend decision holds the same budget year (budget-audit T8c)`

## T8d — Test U6 và U7 (hóa đơn khác năm cam kết, `K1` qua 31/12) · 1 h

**Files:** `test/integration/budgets/budget-invoices.integration-spec.ts`. Ngày phát hành phải theo luật T2a: `issuedOn ≤ hôm nay`; dùng `pretendBusinessToday` khi cần.

**Commit:** `fix(budgets): cover invoices whose service month is not the commitment's year (budget-audit T8d)`

## Kết thúc

1. Chạy local, tất cả phải xanh:
   - `pnpm typecheck`
   - `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint`
   - `pnpm arch:check`
   - `pnpm rules:check`
   - `pnpm test:gates`
   - `CI=true pnpm test --maxWorkers=2`
   - `pnpm format:check`
   - `pnpm openapi:export && git diff --exit-code -- openapi.json`
2. Push `fix/w8-budget-audit`, rồi `gh workflow run ci.yml --ref fix/w8-budget-audit --repo SEP490-FALL2026/BE-dev`.
3. So tên test đỏ với run mới nhất của `int/redesign-w8` (dòng `● … › …` từ `gh run view <id> --log-failed`): phải có **0 tên đỏ mới**. Đỏ mới thì sửa trong nhánh, không tắt test.
4. Mở PR vào `int/redesign-w8`. Thân PR liệt kê T1…T8d với phát hiện F1…F6, Q1–Q3 = A (Owner chốt), F7/F8/Q4/Q5 là nợ, và link tới `docs/reviews/audits/budget-audit-2026-12-02`.
5. Không merge: coordinator review sâu (reviewer độc lập) trước khi Owner duyệt.

## Thay đổi sau review độc lập

Đã áp mọi mục R1–R18 của [REVIEW-opus.md](REVIEW-opus.md); bảng đối chiếu chi tiết ở cuối [SPEC.md](SPEC.md).

| Thay đổi                                                                                                                                                                                                                           | Mục review       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Thêm **T2b** (FIX-TEST ngày hóa đơn); tách T2 thành T2a/T2b                                                                                                                                                                        | R1               |
| T1 thêm `budget-adjustment.integration-spec.ts:122-129`, `decision:125,132-133`, docblock/comment; bỏ sửa README                                                                                                                   | R2, R9, R17      |
| T2a: kiểm đặt trong `plan()` sau `factsOf` (preview cũng chặn); đăng ký đủ mã (messages, `openapi.json`, manifest, `INVALID_PREVIEW`/`INVALID_SUBMISSION`, examples); `extra` mang `details`; `< 2000-01-01` là `VALIDATION_ERROR` | R3, R4, R10      |
| T3 thêm `seat-month.service.spec.ts:59-98`; spec mới `commitment-month-settlement-prior-year.service.spec.ts`; warn mỗi ngày một lần; ghi rủi ro `seat-month.integration-spec.ts:304-318`                                          | R5, R6, R14, R18 |
| T4: `currentYear` bắt buộc, không đổi `budgets.extension-points.ts`                                                                                                                                                                | R12              |
| T6: nhả dư kể cả khi spread = 0 (+ AC2, AC3)                                                                                                                                                                                       | R8               |
| Bỏ T7 (F8 thành nợ); mở rộng danh sách file cấm                                                                                                                                                                                    | R7               |
| Bỏ T8e (U3 đã có test `realised-saving-on-invoice.integration-spec.ts:95`)                                                                                                                                                         | R15              |
| Lệnh mỗi task và bước cuối đồng bộ `CODE-PROMPT-NEON.md` (gồm `test:gates`, `openapi:export` diff, so tên test đỏ trên CI)                                                                                                         | R16              |
| Ghi chú cho QĐ mới: rủi ro cửa sổ quanh `issuedOn` (S2), pending mang sang Y+1 là số của năm Y (S4)                                                                                                                                | R11, R13         |

Số task: 11 (trước: 11 bắt buộc + T7 tùy chọn). Ước lượng: ≈ 13,75 h (trước: 12,5 h + 1,5 h tùy chọn).
