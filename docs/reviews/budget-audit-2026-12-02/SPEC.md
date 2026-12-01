# SPEC — sửa lỗi audit ngân sách (budget-audit, 02/12/2026)

> Nguồn: [AUDIT.md](AUDIT.md). Mỗi mục có: hành vi theo QĐ/BRD, tiêu chí chấp nhận (AC), mã lỗi, ca biên.
>
> **Luật cho người code** (guard rules của Owner):
>
> - Không đổi nghiệp vụ ngoài SPEC này.
> - Refactor giữ nguyên mọi kiểm tra hiện có.
> - Spec đặt cạnh file, và assert **mã lỗi**, không chỉ HTTP status.
> - Không chạm nhánh `fix/w8-budget-next-year` (C6, N1, N2 là việc của nhánh đó).
>
> Mục có dấu **(chờ Owner)** chỉ làm khi Owner đã trả lời câu hỏi tương ứng ở AUDIT §2. Nếu chưa có trả lời, áp **phương án khuyến nghị** đã ghi và nêu rõ trong mô tả PR.

## S1 — Sàn _Trả lại_/_Chuyển_ chỉ tính số cơ sở (F1, `QĐ-116ao`)

**Hành vi:**

- Với `RETURN` và `TRANSFER` có `transferReason ≠ COST_CENTER_CHANGE`, phòng nguồn qua sàn khi `cơ sở hiệu lực − số điều chỉnh ≥ dự kiến cuối năm` (`forecastsOf` của RV-1).
- Dự phòng **không** tham gia sàn.
- `OVER_BASE` (số > cơ sở hiệu lực) giữ nguyên và vẫn được báo trước sàn.
- `COST_CENTER_CHANGE` giữ nguyên (miễn sàn, tối đa phần còn lại).

**Tiêu chí chấp nhận** (số theo T-AD1: cơ sở 180 tr, dự phòng 18 tr, dự kiến 110 tr):

- AC1: chuyển 70 tr thì `OK`. Chuyển 70.000.001 đ thì `BELOW_FORECAST_FLOOR` với `floorMinor = 110 tr`, `afterMinor = 109.999.999 đ` (không cộng 18 tr).
- AC2: chuyển 20 tr thì `OK` (160 tr ≥ 110 tr).
- AC3: lập (`POST /api/v1/budget-adjustments`) và duyệt (`POST /api/v1/budget-adjustments/{id}/decision`) cùng trả **422 `BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR`** (giữ mã và status hiện có), `details` có `floor` và `after` mới.
- AC4: OpenAPI/README không còn chữ "cơ sở + dự phòng" ở sàn. `afterMinor` mô tả là "số cơ sở sau điều chỉnh".

**Ca biên:**

- Dự kiến = 0 thì tối đa bằng cơ sở (OVER_BASE quyết).
- Cơ sở hiệu lực âm sau điều chỉnh khác thì vẫn `OVER_BASE` trước.

## S2 — Biên tháng kỳ dịch vụ và ngày phát hành hóa đơn (F2, chờ Owner Q1)

**Hành vi** (khuyến nghị Q1-A, áp ở tầng service vì cần `issuedOn` và hôm nay):

- `issuedOn ≥ 2000-01-01` và `issuedOn ≤ hôm nay` (ngày nghiệp vụ, `businessToday`).
- `servicePeriodMonth` nằm trong `[tháng(issuedOn) − 12 tháng, tháng(issuedOn) + 12 tháng]`, tính cả hai đầu.
- Áp cho cả nộp mới (`POST /api/v1/purchase-invoices`) và nộp lại sau khi bị trả về (`POST /api/v1/purchase-invoices/{id}/resubmission`). Áp mọi loại link (Request, subscription, lô `K4`, `K1` năm).
- **Không** áp lúc Finance xác nhận một hóa đơn đã nộp trước khi có luật (dữ liệu cũ đi tiếp như cũ). Dòng `0023-10` đang có xử lý theo Q1, không bằng code.

**Mã lỗi** (thêm vào `PurchaseInvoiceRefusal` và `purchase-invoice.http-errors.ts`, kèm ví dụ OpenAPI):

- `PURCHASE_INVOICE.ISSUED_IN_FUTURE` — 422, `details: { issuedOn, today }`.
- `PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE` — 422, `details: { servicePeriodMonth, earliest: 'YYYY-MM', latest: 'YYYY-MM' }`.

**Tiêu chí chấp nhận:**

- AC1: `issuedOn = 2026-11-30`, `servicePeriodMonth = '0023-10'` thì 422 `SERVICE_MONTH_OUT_OF_RANGE` với `earliest = '2025-11'`, `latest = '2027-11'`.
- AC2: `'2025-11'` và `'2027-11'` qua (hai biên). `'2025-10'` và `'2027-12'` bị từ chối.
- AC3: `issuedOn` = ngày mai (giờ VN) thì 422 `ISSUED_IN_FUTURE`. Hôm nay thì qua.
- AC4: không ghi hàng `purchase_invoices` nào khi bị từ chối.

**Ca biên:**

- Tháng 1 và 12 (lùi/tiến qua năm).
- Lúc 23:30 UTC ngày D là D+1 ở VN: "hôm nay" phải là ngày VN.

## S3 — Bù seat-month tháng 12 năm trước; chỉ dọn năm cũ khi tháng 12 đủ (F3, chờ Owner Q2)

**Hành vi** (khuyến nghị Q2-A):

- `endedMonthsOf(today)` trả thêm `Y−1-12-01` ở **mọi** tháng, không chỉ tháng 1, và đứng đầu danh sách. Sweeper gọi `charge(..., onlyMissing=true)` nên chỉ subscription chưa có mark bị chạm. Không đổi `chargeMonth` theo yêu cầu.
- `isPriorYearReady(year = currentYear − 1)` = `priorDecemberReady` (bỏ nhánh `today ≥ (year+1)-02-01`). Năm `< currentYear − 1` giữ như cũ (luôn sẵn sàng).
- Khi `today ≥ (year+1)-02-01` mà tháng 12 chưa sẵn sàng thì `logger.warn` một dòng nêu số subscription còn thiếu, không nhả.
- Phần tính muộn của tháng 12 vào thực chi năm Y−1 và hiện ở _điều chỉnh kỳ trước_ theo cơ chế hiện có.

**Tiêu chí chấp nhận:**

- AC1: `endedMonthsOf('2027-02-10')` = `['2026-12-01', '2027-01-01']`. `endedMonthsOf('2027-01-05')` = `['2026-12-01']` (không trùng).
- AC2: ngày 2027-02-03, tháng 12/2026 chưa đủ run thì `runPass` không nhả cam kết `K2` năm 2026 nào (`sweptCommitments = 0`).
- AC3: cùng ngày, sau khi run tháng 12 đủ thì nhả như cũ.

**Ca biên:**

- Tổ chức không có seat tháng 12 thì `isMonthSettlingReady` = true và dọn như cũ.
- Năm `Y−2` còn cam kết thì vẫn dọn.

## S4 — Pending của Request chờ từ năm trước tính vào năm hiện tại (F4, chờ Owner Q3)

**Hành vi** (khuyến nghị Q3-A):

- Trong `BudgetCheckRepo.queryPending`, năm của một Request đang chờ là `GREATEST(y.year, :currentYear)`, với `currentYear` là năm của ngày nghiệp vụ hôm nay, do caller truyền vào (repo không tự đọc giờ). Số tiền giữ là `cost_minor` của lần kiểm cuối.
- Áp cho `pendingFor`, `pendingForItem`, `pendingMany`. Định nghĩa vẫn là một (bảng và kiểm cùng đọc).
- Không đổi kiểm lại lúc duyệt.

**Tiêu chí chấp nhận:**

- AC1: Request A kiểm 20/12/2026 (năm 2026, 3 tr, bước duyệt chi mở). Ngày 02/01/2027, `pendingMany([{cc, 2027}])` = 3 tr và `pendingMany([{cc, 2026}])` = 0.
- AC2: `GET /api/v1/budgets?year=2027` có `pendingSpend = 3 tr` cho CC đó.
- AC3: Request kiểm trong năm hiện tại không đổi.

**Ca biên:**

- Request kiểm ở năm Y+1 (`costMinor = 0` năm nay, `QĐ-109b`) không bị kéo lùi, vì chỉ dùng `GREATEST`.
- `latest.outcome IS NULL` (dữ liệu cũ) theo cùng luật.

## S5 — `yearFacts` chọn version tham chiếu mới nhất (F5)

**Hành vi:** `BudgetFactsRepo.yearFacts` đọc version theo `orderBy: [{ year: 'asc' }, { number: 'desc' }]` và chỉ lấy bản đầu tiên của mỗi năm, giống `effectiveOf`.

**Tiêu chí chấp nhận:** hai version `EXPIRED neverCurrent=false` số 1 và 2 cùng năm thì `versionId` = bản số 2, `baseMinor` theo bản 2 (+ điều chỉnh gắn bản 2).

## S6 — Nhả toàn phần không để lại dư khi slice lệch (F6)

**Hành vi:**

- Trong `CommitmentService.releaseItemWithSlices`, khi `namedAmount === undefined` (nhả toàn phần) và `spread.totalTakenMinor < item.takeMinor`, phần dư `item.takeMinor − spread.totalTakenMinor` được nhả ở mức cam kết trong **cùng** lần ghi `give`. Tổng `takeMinor` = `item.takeMinor`, cùng lý do và reference.
- Ghi `logger.warn` có `commitmentId` và số dư.
- Nhả một phần (`namedAmount` có `months`/số) giữ nguyên.

**Tiêu chí chấp nhận:** cam kết 1.000.000 đ, 2 slice tổng 800.000 đ (dữ liệu lệch), nhả toàn phần thì cam kết `RELEASED`, `releasedMinor = 1.000.000 đ`; slice nhận 800.000 đ, không slice nào âm.

## S7 — Không quét chi phí đang chạy toàn tổ chức cho mỗi Request trong một transaction (F8, tùy chọn)

**Hành vi:**

- `RunningUncommittedFactsService.ofYear` nhớ kết quả theo `(tx, year, today, exceptRequestIds rỗng)` trong một `WeakMap<DbTx, Map<string, Result>>`.
- **Không** nhớ khi không có `tx` (đọc HTTP), không nhớ khi có `exceptRequestIds`.
- Mọi ghi có thể đổi running (cấp/thu hồi seat, ghi cam kết) đều nằm trong transaction khác hoặc xảy ra sau kiểm. Để không phải lý luận về ghi giữa chừng, chỉ bật memo qua cờ `memo: true` mà `BudgetCheckService` truyền khi kiểm trong lô (`spend-batch`).

**Tiêu chí chấp nhận:** kiểm 3 Request cùng `tx` có cờ thì `licensing.getSeatsInForceOn` được gọi 1 lần; không cờ thì 3 lần. Kết quả kiểm giống hệt bản không memo.

**Ghi chú:** đây là tối ưu. Nếu người code thấy ghi seat trong cùng `tx` của lô thì **bỏ** S7 và ghi lý do.

## S8 — Test cho các ca UNTESTED (không đổi hành vi)

Mỗi ca dưới đây là test integration (chạy trên CI) hoặc unit. Nếu test đỏ thì **dừng**, báo lại coordinator, không sửa code trong task test.

| Mã  | Ca                                                                                               | Kỳ vọng                                                                                                                                     | Nơi đặt                                                                              |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| U1  | CC có Request B `USES_RESERVE` chưa xác nhận (Request lẻ, 2 tr); Request A (Request lẻ khác) gửi | `pendingForItem(A)` gồm 2 tr của B (`QĐ-117k`(1) chỉ miễn trong cùng phiếu)                                                                 | `test/integration/requests/spend-batch-ticket-order.integration-spec.ts` (thêm `it`) |
| U2  | Seat-month tháng M đã chốt slice; tính lại với số nhỏ hơn (seat thu hồi lùi ngày)                | slice `settledAt` về null rồi chốt lại; cam kết `held` sau chốt = 0 cho tháng M; không có `HELD` treo                                       | `test/integration/budgets/seat-month-stale-snapshot.integration-spec.ts`             |
| U3  | Gói cam kết 12 tháng trả tháng, hóa đơn đầu kỳ mới thấp hơn mốc                                  | _thực_ = (mốc − kỳ vọng) × 12 ghi ở hóa đơn đầu tiên; hóa đơn tháng 2 không ghi thêm                                                        | `test/integration/requests/purchase-invoice-line-price.integration-spec.ts`          |
| U4  | Kiểm `SUBMISSION` 31/12/2026, duyệt 01/01/2027 (giờ VN)                                          | (a) có version 2027: định giá lại, `budgetYear = 2027`, cam kết 2027. (b) không version 2027: `BOUNCED` `NO_APPROVED_BUDGET`, không cam kết | `test/integration/requests/spend-budget-check-years.integration-spec.ts`             |
| U5  | Duyệt _Trả lại_ của CC X đồng thời với duyệt chi Request của X (cùng năm)                        | cả hai hoàn tất, không deadlock; kết quả như chạy tuần tự theo thứ tự lấy khóa                                                              | `test/integration/budgets/budget-adjustment-decision.integration-spec.ts`            |
| U6  | Request năm 2026 có cam kết `HELD`; hóa đơn kỳ dịch vụ 2027-01                                   | booking `COST_CENTER` năm 2027; cam kết 2026 không đổi                                                                                      | `test/integration/budgets/budget-invoices.integration-spec.ts`                       |
| U7  | `K1` tháng kỳ 15/12/2026 → 14/01/2027                                                            | `serviceMonth = 2026-12`, thực chi năm 2026                                                                                                 | `test/integration/budgets/budget-invoices.integration-spec.ts`                       |

## Ngoài phạm vi (ghi nợ, không code)

- **F7:** CC theo ngày khi tính lại tháng cũ. Đợi `QĐ-116ai`/Q4.
- **Q4 (`QĐ-116ai`):** mang cam kết khi đổi CC.
- **Q5:** Trần đếm `CHANGES_REQUESTED`. Chỉ cần Owner xác nhận.
- **C6, N1, N2:** nhánh `fix/w8-budget-next-year`.
