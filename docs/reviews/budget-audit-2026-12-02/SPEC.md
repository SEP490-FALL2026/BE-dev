# SPEC — sửa lỗi audit ngân sách (budget-audit, 02/12/2026)

> **Nguồn:** [AUDIT.md](AUDIT.md). Bản này đã sửa theo review độc lập [REVIEW-opus.md](REVIEW-opus.md) (R1–R18); xem mục cuối _Thay đổi sau review độc lập_. Mỗi mục có: hành vi theo QĐ/BRD, tiêu chí chấp nhận (AC), mã lỗi, ca biên.
>
> **Owner đã chốt Q1–Q5 = A** (02/12/2026, ghi ở `CODE-PROMPT-NEON.md`, mục _Owner chốt_). QĐ mới sẽ ghi ở lượt tài liệu cuối. SPEC này áp đúng các lựa chọn đó.
>
> **Luật cho người code** (guard rules của Owner):
>
> - Không đổi nghiệp vụ ngoài SPEC này.
> - Refactor giữ nguyên mọi kiểm tra hiện có.
> - Spec đặt cạnh file, và assert **mã lỗi** (`error.code`), không chỉ HTTP status.
> - Không nới test hoặc gate, không `skip`/`only`. Khi test cũ vỡ vì **luật mới**, chỉ sửa **input** của test (ngày, tháng), giữ nguyên mọi assert.
> - Không chạm file của nhánh `fix/w8-budget-next-year`. Danh sách file cấm ở PLAN (C6, N1, N2, F8 là việc của nhánh đó hoặc của lượt sau).

## S1 — Sàn _Trả lại_/_Chuyển_ chỉ tính số cơ sở (F1, `QĐ-116ao`)

**Hành vi:**

- Với `RETURN` và `TRANSFER` có `transferReason ≠ COST_CENTER_CHANGE`, phòng nguồn qua sàn khi `cơ sở hiệu lực − số điều chỉnh ≥ dự kiến cuối năm` (`forecastsOf` của RV-1).
- Dự phòng **không** tham gia sàn.
- `OVER_BASE` (số > cơ sở hiệu lực) giữ nguyên và vẫn được báo trước sàn.
- `COST_CENTER_CHANGE` giữ nguyên (miễn sàn, tối đa phần còn lại).

**Tiêu chí chấp nhận** (số theo T-AD1: cơ sở 180 tr, dự phòng 18 tr, dự kiến 110 tr):

- AC1: chuyển 70 tr thì `OK`. Chuyển 70.000.001 đ thì `BELOW_FORECAST_FLOOR` với `floorMinor = 110 tr`, `afterMinor = 109.999.999 đ` (không cộng 18 tr).
- AC2: chuyển 20 tr thì `OK` (160 tr ≥ 110 tr). Chuyển 90 tr thì bị từ chối với `afterMinor = 90 tr` (trước đây 108 tr).
- AC3: lập (`POST /api/v1/budget-adjustments`) và duyệt (`POST /api/v1/budget-adjustments/{id}/decision`) cùng trả **422 `BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR`** (giữ mã và status hiện có). `details` giữ hai khóa hiện có **`floorMinor`** và **`afterMinor`** (`budget-adjustment.http-errors.ts:45-49`); chỉ giá trị `afterMinor` đổi nghĩa thành "số cơ sở sau điều chỉnh".
- AC4: chữ mô tả sàn trong docblock `budget-adjustment.policy.ts:50-52` ("its base after the adjustment and its reserve") và comment ở `budget-adjustment.types.ts:29` đổi thành "the base after the adjustment". Mô tả OpenAPI của route đổi theo nếu có nhắc dự phòng. **Không** sửa `src/modules/budgets/README.md` (README hiện không có chữ "cơ sở + dự phòng", và nhánh next-year đang sửa file này).

**Ca biên:**

- Dự kiến = 0 thì tối đa bằng cơ sở (`OVER_BASE` quyết).
- Cơ sở hiệu lực âm sau một điều chỉnh khác thì vẫn báo `OVER_BASE` trước.

## S2 — Biên ngày phát hành và tháng kỳ dịch vụ của hóa đơn (F2, Q1 = A)

**Hành vi:**

- `issuedOn ≤ hôm nay`, với "hôm nay" là ngày nghiệp vụ `OrganizationReadApi.businessToday(new Date(), tx)`.
- `issuedOn < 2000-01-01` thì trả `VALIDATION_ERROR` (422) bằng `refine` ở DTO (trường `issuedOn` của form purchase invoice). Đây là kiểm dạng/khoảng, không có mã nghiệp vụ riêng.
- `servicePeriodMonth` phải nằm trong `[tháng(issuedOn) − 12 tháng, tháng(issuedOn) + 12 tháng]`, tính cả hai đầu.
- **Nơi kiểm:** trong `PurchaseInvoicePlanService.plan()`, **ngay sau** `factsOf(...)` và trước khi đọc tiền (`moneyOf`). Hàm này đã có `organizationReads` và là đường chung của:
  - `POST /api/v1/purchase-invoices/preview`
  - `POST /api/v1/purchase-invoices`
  - `POST /api/v1/purchase-invoices/{id}/resubmission`

  Nhờ vậy preview báo cùng lỗi với lúc nộp. Không thêm dependency vào submission service.

- Áp cho mọi loại link: Request, subscription, lô `K4`, `K1` năm.
- **Không** áp lúc Finance xác nhận (`/confirmation`) một hóa đơn đã nộp trước khi có luật; dữ liệu cũ đi tiếp như cũ.
- **Không** viết script sửa hóa đơn `0023-10` đang có (Q1 = A: seed lại v5 sẽ xóa).

**Mã lỗi** (thêm vào `PurchaseInvoiceRefusal`):

| Mã                                            | Status | `details`                                                        |
| --------------------------------------------- | ------ | ---------------------------------------------------------------- |
| `PURCHASE_INVOICE.ISSUED_IN_FUTURE`           | 422    | `{ issuedOn, today }`                                            |
| `PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE` | 422    | `{ servicePeriodMonth, earliest: 'YYYY-MM', latest: 'YYYY-MM' }` |

**Đường đi của `details`:**

- `PurchaseInvoiceRefusedError.extra` hiện chỉ có `seatPurchaseIds`/`lineIds`. Mở rộng thêm `issuedOn`, `today`, `servicePeriodMonth`, `earliest`, `latest` (đều tùy chọn).
- `purchase-invoice.http-errors.ts` map các trường đó vào `details` cho hai mã mới, giống cách đang map `seatPurchaseIds`/`lineIds`.

**Đăng ký mã:** catalogue thông báo, OpenAPI, manifest route-codes và ví dụ lỗi đều phải có hai mã mới. Danh sách file ở PLAN T2a.

**Tiêu chí chấp nhận:**

- AC1: `issuedOn = 2026-11-30`, `servicePeriodMonth = '0023-10'` thì 422 `PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE` với `earliest = '2025-11'`, `latest = '2027-11'`.
- AC2: `'2025-11'` và `'2027-11'` qua (hai biên). `'2025-10'` và `'2027-12'` bị từ chối.
- AC3: `issuedOn` = ngày mai (giờ VN) thì 422 `PURCHASE_INVOICE.ISSUED_IN_FUTURE`; hôm nay thì qua. `issuedOn = 1999-12-31` thì 422 `VALIDATION_ERROR`.
- AC4: `POST /purchase-invoices/preview` trả đúng các lỗi của AC1–AC3, giống lúc nộp.
- AC5: không ghi hàng `purchase_invoices` nào khi bị từ chối.
- AC6: test cũ vỡ vì luật mới chỉ được sửa ngày/tháng **input**, không sửa assert (PLAN T2b).

**Ca biên:**

- Tháng 1 và tháng 12 (cửa sổ lùi/tiến qua năm).
- Lúc 23:30 UTC ngày D đã là D+1 ở VN: "hôm nay" phải là ngày VN.

**Rủi ro còn lại** (R11, ghi vào QĐ mới, không đổi code): cửa sổ ±12 tháng tính quanh `issuedOn`, không quanh hôm nay. Nếu gõ sai năm ở **cả hai** ô (vd. `issuedOn = 2016-11-30` và `servicePeriodMonth = 2016-11`), hóa đơn vẫn qua và thực chi rơi vào năm 2016. F2 chỉ được chặn một phần. Gợi ý Owner cân nhắc thêm luật `issuedOn ≥ 01/01 của năm trước`.

## S3 — Bù seat-month tháng 12 năm trước; chỉ dọn năm cũ khi tháng 12 đủ (F3, Q2 = A)

**Hành vi:**

- `endedMonthsOf(today)` luôn trả thêm `Y−1-12-01` ở **mọi** tháng (không chỉ tháng 1), đứng đầu danh sách và không trùng. Sweeper gọi `charge(..., onlyMissing=true)` nên chỉ chạm subscription chưa có mark. Không đổi `chargeMonth` khi gọi theo yêu cầu.
- `isPriorYearReady(year = currentYear − 1)` = `priorDecemberReady`; bỏ nhánh `today ≥ (year+1)-02-01`. Năm `< currentYear − 1` giữ như cũ (luôn sẵn sàng).
- Khi `today ≥ (year+1)-02-01` mà tháng 12 chưa sẵn sàng: **không** nhả, và `logger.warn` nêu năm và số subscription còn thiếu, **mỗi ngày nghiệp vụ một lần** (R14). Cách làm: giữ `lastWarnedOn: BusinessDate | null` trong service, chỉ warn khi `today !== lastWarnedOn`. Không cần bảng mới.
- Phần tính muộn của tháng 12 vào thực chi năm Y−1 và hiện ở _điều chỉnh kỳ trước_ theo cơ chế hiện có.

**Tiêu chí chấp nhận:**

- AC1: `endedMonthsOf('2027-02-10')` = `['2026-12-01', '2027-01-01']`. `endedMonthsOf('2027-01-05')` = `['2026-12-01']` (không trùng).
- AC2: ngày 2027-02-03, tháng 12/2026 chưa đủ run thì `runPass` không nhả cam kết `K2` năm 2026 nào (`sweptCommitments = 0`). Hai lượt cùng ngày chỉ có **một** dòng warn.
- AC3: cùng ngày, sau khi run tháng 12 đủ thì nhả như cũ.
- AC4: `SeatMonthService.chargeEndedMonths('2026-02-10')` tính `2025-12-01` trước `2026-01-01` (spec hiện có `seat-month.service.spec.ts:59-98` đổi kỳ vọng theo).

**Ca biên:**

- Tổ chức không có seat tháng 12 thì `isMonthSettlingReady` = true và dọn như cũ.
- Năm `Y−2` còn cam kết thì vẫn dọn.

## S4 — Pending của Request chờ từ năm trước tính vào năm hiện tại (F4, Q3 = A)

**Hành vi:**

- Trong `BudgetCheckRepo.queryPending`, năm của một Request đang chờ là `GREATEST(y.year, :currentYear)`, dùng cùng một biểu thức ở `SELECT`, `WHERE … IN` và `GROUP BY`. Số tiền giữ là `cost_minor` của lần kiểm cuối.
- **`currentYear` là tham số bắt buộc** (R12) ở `queryPending`, `pendingFor`, `pendingForItem`, `pendingMany`. Repo không tự đọc giờ.
- Caller tự tính `currentYear`:
  - `budget-check.service.ts`: `fiscalYearOf(today)`, với `today` đã có trong `computeOn`.
  - `pending-spend.listener.ts`: tự đọc `OrganizationReadApi.businessToday(new Date(), tx)`.
- **Không** đổi chữ ký `PendingSpendContribution` trong `src/modules/budgets/public/budgets.extension-points.ts` (file của nhánh next-year).
- Định nghĩa vẫn là một: bảng ngân sách và kiểm tra cùng đọc qua `queryPending`. Không đổi kiểm lại lúc duyệt.
- Mỗi lần kiểm chỉ có một năm (`bindingYears`), nên `GREATEST` không gây đếm trùng (đã xác nhận trong review).

**Tiêu chí chấp nhận:**

- AC1: Request A kiểm ngày 20/12/2026 (năm 2026, 3 tr, bước duyệt chi mở). Ngày 02/01/2027, `pendingMany([{cc, 2027}], tx, null, 2027)` = 3 tr và `pendingMany([{cc, 2026}], …, 2027)` = 0.
- AC2: `GET /api/v1/budgets?year=2027` có `pendingSpend = 3 tr` cho CC đó.
- AC3: Request kiểm trong năm hiện tại không đổi.
- AC4: TypeScript báo lỗi nếu caller không truyền `currentYear` (không có giá trị mặc định).

**Ca biên:**

- Request kiểm ở năm Y+1 (`costMinor = 0` năm nay, `QĐ-109b`) không bị kéo lùi, vì chỉ dùng `GREATEST`.
- `latest.outcome IS NULL` (dữ liệu cũ) theo cùng luật.

**Ghi chú cho QĐ mới** (R13): số pending mang sang Y+1 là `cost_minor` của lần kiểm ở năm Y, tức chỉ phần còn lại của năm Y (vd. một tháng 12). Con số này thấp hơn chi phí năm Y+1 thật sau khi định giá lại lúc duyệt. Owner đã chọn đúng như vậy (Q3 = A); Finance cần biết để đọc bảng đầu tháng 1.

## S5 — `yearFacts` chọn version tham chiếu mới nhất (F5)

**Hành vi:** `BudgetFactsRepo.yearFacts` đọc version theo `orderBy: [{ year: 'asc' }, { number: 'desc' }]` và chỉ lấy bản đầu tiên của mỗi năm, giống `effectiveOf`.

**Tiêu chí chấp nhận:** hai version `EXPIRED neverCurrent=false` số 1 và số 2 cùng năm thì `versionId` = bản số 2, `baseMinor` theo bản số 2 (cộng điều chỉnh gắn với bản số 2).

## S6 — Nhả toàn phần không để lại dư khi slice lệch (F6, mở rộng theo R8)

**Hành vi:**

- Trong `CommitmentService.releaseItemWithSlices`, khi `namedAmount === undefined` (nhả toàn phần): `residual = item.takeMinor − spread.totalTakenMinor`.
- Nếu `residual > 0n`, phần dư được nhả ở mức cam kết trong **cùng** lần ghi `give`, với tổng `takeMinor = item.takeMinor`, cùng lý do và reference. Áp **kể cả khi `spread.totalTakenMinor = 0`**: nhánh `if (spread.totalTakenMinor <= 0n) return null;` hiện ở `commitment.service.ts:115` phải chuyển xuống **sau** chỗ tính dư, và chỉ trả `null` khi cả spread lẫn dư đều bằng 0.
- Khi có dư, ghi `logger.warn` kèm `commitmentId` và số dư.
- Nhả một phần (`namedAmount` có `months` hoặc số tiền) giữ nguyên hành vi.

**Tiêu chí chấp nhận:**

- AC1: cam kết 1.000.000 đ, 2 slice tổng 800.000 đ (dữ liệu lệch). Nhả toàn phần thì cam kết `RELEASED`, `releasedMinor = 1.000.000 đ`; slice nhận 800.000 đ, không slice nào âm.
- AC2: cam kết còn giữ 1.000.000 đ, mọi slice còn 0. Nhả toàn phần thì cam kết `RELEASED`, `releasedMinor = 1.000.000 đ`, không slice nào đổi, hàm trả về bản ghi nhả (không `null`).
- AC3: cam kết đã giữ 0 và slice 0 thì vẫn trả `null`, không ghi gì.

## S7 — Đã bỏ khỏi wave này (F8, R7)

F8 (quét chi phí đang chạy toàn tổ chức cho mỗi lần kiểm) ghi là **nợ**. Phải sửa `running-uncommitted-facts.service.ts` và `budgets-read.api.ts`, trùng file của nhánh `fix/w8-budget-next-year`. Làm sau khi nhánh đó merge, bằng một spec riêng.

## S8 — Test cho các ca UNTESTED (không đổi hành vi)

Mỗi ca dưới đây là test integration (chạy trên CI) hoặc unit. Nếu test đỏ thì **dừng**, báo lại coordinator, không sửa code trong task test.

| Mã  | Ca                                                                                               | Kỳ vọng                                                                                                                                            | Nơi đặt                                                                              |
| --- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| U1  | CC có Request B `USES_RESERVE` chưa xác nhận (Request lẻ, 2 tr); Request A (Request lẻ khác) gửi | `pendingForItem(A)` gồm 2 tr của B (`QĐ-117k`(1) chỉ miễn trong cùng phiếu)                                                                        | `test/integration/requests/spend-batch-ticket-order.integration-spec.ts` (thêm `it`) |
| U2  | Seat-month tháng M đã chốt slice; tính lại với số nhỏ hơn (seat thu hồi lùi ngày)                | slice `settledAt` về null rồi chốt lại; phần giữ của cam kết cho tháng M sau chốt = 0; không còn `HELD` treo                                       | `test/integration/budgets/seat-month-stale-snapshot.integration-spec.ts`             |
| U4  | Kiểm `SUBMISSION` 31/12/2026, duyệt 01/01/2027 (giờ VN)                                          | (a) có version 2027: định giá lại, `budgetYear = 2027`, cam kết 2027. (b) không có version 2027: `BOUNCED` với `NO_APPROVED_BUDGET`, không cam kết | `test/integration/requests/spend-budget-check-years.integration-spec.ts`             |
| U5  | Duyệt _Trả lại_ của CC X đồng thời với duyệt chi một Request của X (cùng năm)                    | cả hai hoàn tất, không deadlock; kết quả như chạy tuần tự theo thứ tự lấy khóa                                                                     | `test/integration/budgets/budget-adjustment-decision.integration-spec.ts`            |
| U6  | Request năm 2026 có cam kết `HELD`; hóa đơn kỳ dịch vụ 2027-01                                   | booking `COST_CENTER` năm 2027; cam kết 2026 không đổi                                                                                             | `test/integration/budgets/budget-invoices.integration-spec.ts`                       |
| U7  | `K1` tháng có kỳ 15/12/2026 → 14/01/2027                                                         | `serviceMonth = 2026-12`, thực chi năm 2026                                                                                                        | `test/integration/budgets/budget-invoices.integration-spec.ts`                       |

U3 (tiết kiệm _thực_ của gói 12 tháng trả tháng) **đã có test**: `test/integration/licensing/realised-saving-on-invoice.integration-spec.ts:95` (R15). Không thêm task.

## Ngoài phạm vi (ghi nợ, không code)

- **F7:** dùng CC theo ngày khi tính lại tháng cũ. Đợi `QĐ-116ai`.
- **F8:** xem S7.
- **Q4 = A (`QĐ-116ai`):** giữ chặn đổi CC khi còn cam kết; ghi nợ.
- **Q5 = A:** phép kiểm Trần năm tiếp tục tính version `CHANGES_REQUESTED`; ghi xác nhận vào QĐ.
- **C6, N1, N2:** nhánh `fix/w8-budget-next-year`.

## Thay đổi sau review độc lập

Nguồn: [REVIEW-opus.md](REVIEW-opus.md), mục R1–R18. Mọi mục đã xử lý như review đề xuất.

| Mục           | Xử lý trong SPEC/PLAN                                                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 (Critical) | Thêm T2b: sửa ngày input cho test cũ theo luật `issuedOn ≤ hôm nay`, kèm danh sách file. Dùng `h.today()` / `pretendBusinessToday`; không nới assert (S2 AC6).                                                         |
| R2            | T1 thêm `test/integration/budgets/budget-adjustment.integration-spec.ts:122-129` (108 tr → 90 tr, tiêu đề "160 is not below 110 / 90 is") và `budget-adjustment-decision.integration-spec.ts:125,132-133` (178 → 160). |
| R3            | T2a liệt kê đủ chỗ đăng ký mã: `requests-spend.messages.ts`, `openapi:export` + commit `openapi.json`, manifest route-codes, ví dụ trong `http-errors`, `INVALID_PREVIEW`/`INVALID_SUBMISSION`.                        |
| R4            | Kiểm chuyển vào `PurchaseInvoicePlanService.plan()` sau `factsOf`. Preview cũng chặn; thêm hai mã vào `INVALID_PREVIEW` và manifest `purchaseInvoicePreview`.                                                          |
| R5            | T3 thêm `seat-month.service.spec.ts:59-98` (S3 AC4).                                                                                                                                                                   |
| R6            | T3: ca năm trước đặt trong spec mới `commitment-month-settlement-prior-year.service.spec.ts`, vì spec cũ đã đủ 400 dòng.                                                                                               |
| R7            | Bỏ T7, F8 thành nợ (S7). Mở rộng danh sách file cấm ở đầu PLAN.                                                                                                                                                        |
| R8            | S6/T6: nhả dư kể cả khi spread = 0; thêm AC2, AC3.                                                                                                                                                                     |
| R9            | S1 AC3 dùng `floorMinor`/`afterMinor`. AC4 sửa docblock `policy.ts:50-52` và comment `types.ts:29`.                                                                                                                    |
| R10           | S2: `issuedOn < 2000-01-01` trả `VALIDATION_ERROR` qua DTO refine; mở rộng `extra` để mang `details`.                                                                                                                  |
| R11           | Ghi rủi ro còn lại ở S2 cho QĐ mới.                                                                                                                                                                                    |
| R12           | S4: `currentYear` bắt buộc; không đổi `budgets.extension-points.ts`; listener tự đọc `businessToday`.                                                                                                                  |
| R13           | Ghi chú ở S4 cho QĐ mới.                                                                                                                                                                                               |
| R14           | S3: warn một lần mỗi ngày nghiệp vụ.                                                                                                                                                                                   |
| R15           | Bỏ T8e; U3 đã có test, AUDIT đổi nhãn thành OK.                                                                                                                                                                        |
| R16           | PLAN đồng bộ lệnh với `CODE-PROMPT-NEON.md`; bước cuối có `pnpm test:gates` và `pnpm openapi:export && git diff --exit-code -- openapi.json`.                                                                          |
| R17           | T1 không sửa README.                                                                                                                                                                                                   |
| R18           | T3 ghi rủi ro của `seat-month.integration-spec.ts:304-318`: đỏ thì lọc theo subscription của test, không nới assert.                                                                                                   |
