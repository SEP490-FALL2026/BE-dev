# Readiness gói 7A chặng 2 (Task 7 → 9): SPEC 1.0 + PLAN-SEED 0.6, đối chiếu `e0a3368d0` (Opus thay Codex, `D25-24`)

**Cách kiểm.** Chỉ đọc bằng `git show`, `git grep`. Không nạp seed, không chạy test hay cổng. Mọi lỗi dưới đây suy từ mã.

## Kết luận: CHƯA ĐẠT

0 Critical, 4 Required, 7 Nit. Cả bốn Required sửa bằng chữ, không đổi thiết kế, không cần Owner chọn. Sửa xong thì chỉ cần kiểm lại bốn chỗ này.

| Mã | Tóm tắt |
| --- | --- |
| R-1 | Hai mã audit mới phải đăng ký ở `src/modules/audit`, nơi PLAN cấm sửa. Cổng audit sẽ đỏ, coder phải dừng |
| R-2 | Ba hóa đơn kỳ GitHub, Jira ghi 8 ghế, trong khi sổ ghế có lịch sử chỉ có 6 và 5. Finance ký lúc diễn thì hệ thống mở phiếu lệch |
| R-3 | Chạy lại seed sau khi sang tháng thì cộng ghế lần hai. Sổ ghế chỉ thêm nên không xóa được |
| R-4 | `VD-7H11` đòi API chặn ở lần thứ 21, nhưng sau khi nạp thì lần thứ 4 đã bị chặn |

## Required

### R-1. Mã audit mới chưa được phép đăng ký

**Chỗ:** PLAN "Ràng buộc chung" (chỉ cho sửa vài tệp ở `src/modules/`), bảng "Tệp" dòng Task 8, Task 8 gạch đầu dòng thứ ba.

**Bằng chứng:**
- Task 8 ghi `DEMO_DATASET.SEAT_HISTORY_RECORDED` và `DEMO_DATASET.PAST_BUDGET_RECORDED` qua `AuditApi.record`.
- `test/gates/audit-action-catalog.gate-spec.ts`, ca "registers every written or constant audit action in AUDIT_ACTION_CATALOG (rule 1)", đòi `unregisteredActions` rỗng.
- Các mã `DEMO_DATASET.…` đang có nằm ở `src/modules/audit/action-catalog/audit-action-catalog-core.types.ts:124-136, 314-336`. PLAN không nhắc tệp này.

**Vì sao:** làm đúng PLAN thì cổng đỏ. Muốn xanh thì phải sửa tệp PLAN cấm, tức "GAP, dừng".

**Chữ thay:**
> "Ràng buộc chung", sau "một hàm ở `LocalDemoConfirmationChallengeApi`", thêm: ", và hai dòng ở `src/modules/audit/action-catalog/audit-action-catalog-core.types.ts`".
>
> Task 8, cuối gạch đầu dòng thứ ba, thêm: "Đăng ký hai mã này trong `audit-action-catalog-core.types.ts`, cạnh `DEMO_DATASET.SUBSCRIPTION_BACKDATED`: `module` là `installation`; `resourceTypes` là `['SubscriptionLine']` và `['BudgetCycle']`; `label` là _Ghi số ghế năm cũ trong bộ dữ liệu demo_ và _Ghi ngân sách năm cũ trong bộ dữ liệu demo_. Thiếu thì `test/gates/audit-action-catalog.gate-spec.ts` đỏ."
>
> Bảng "Tệp", dòng Task 8: thêm tệp trên.

### R-2. Hóa đơn kỳ của GitHub, Jira sai số ghế khi có lịch sử

**Chỗ:** PLAN Task 9 bước 2; SPEC A3 dòng "Hóa đơn", `VD-7H3`.

**Bằng chứng:**
- `src/cli/seed/steps/demo-invoice-period.steps.ts:105`: `subscriptionFacts` lấy `quantity = purchasedQuantityOf(ctx, sub)`. PLAN Task 7 bước 5 giữ nghĩa hàm này là _số hiện nay_.
- Theo A3, từ 01/12/2026 mới đủ số hiện nay. Nạp 08/01/2027, tháng 10 và 11/2026 có đúng số người giữ: GitHub 6 (mua 8), Jira 5 (mua 8). Mọi người giữ ghế hai phần mềm này đều vào làm trước 10/2026 (`seats.ts`, `organization.ts`).
- API so số ghế trên hóa đơn với sổ ghế ở ngày trả tiền (`purchase-invoice-pool-expectation.service.ts`, `seatsOfSelectedLines` → `periodBillingOf`; `purchase-invoice-match.policy.ts`). 8 khác 6 nên `matchResult` là `PRICE_QUANTITY_EXCEPTION`.
- Khi Finance ký, `confirmation-settlement.service.ts`, `settle`, mở phiếu lệch. Chênh: GitHub 200.000 đ, Jira 636.000 đ.
- Không có lịch sử thì không lỗi: hai thuê bao này bắt đầu với đủ 8 ghế.

**Vì sao:** `W9-INV-GITHUB-202610` và `W9-INV-JIRA-202610` đang chờ ký, dễ được chọn để diễn. `W9-INV-GITHUB-202611` (bị trả về) cũng sai số. `VD-7H3` chỉ đếm phiếu đã mở, mà hai hóa đơn này chưa ký, nên CI không bắt được. PLAN chỉ nói đổi số ghế của `W10-HIST` và `L98-HIST`.

**Chữ thay:**
> Task 7, "Tạo ra", thêm: "`seatsInMonth(ctx: Pick<DemoRunContext, 'fixture' | 'today'>, subscriptionKey: string, planKey: string, month: string): number` ở `seat-history.policy.ts`: số ghế ở ngày 1 của tháng `YYYY-MM`, bằng `opening` cộng các bước có `effectiveOn` không sau ngày đó; không có lịch sử thì là số hiện nay." Bước 6 (`idleCostOf`) và Task 9 dùng chung hàm này.
>
> Task 9 bước 2, sau "số ghế lấy theo tháng dịch vụ", thêm: "bằng `seatsInMonth`. `demo-invoice-period.steps.ts`: `subscriptionFacts` nhận thêm `servicePeriodMonth` và cũng lấy số ghế bằng `seatsInMonth`; không thì hóa đơn `W9-INV-GITHUB-…`, `W9-INV-JIRA-…` ghi 8 ghế trong khi sổ có 6 và 5, và mở phiếu lệch khi Finance ký."
>
> SPEC `VD-7H3`, cột Thì, thêm: "Ba hóa đơn kỳ `W9-INV-GITHUB-202610`, `W9-INV-GITHUB-202611`, `W9-INV-JIRA-202610` ghi 6, 6, 5 ghế và có `match_result` là `MATCHED`."
>
> Bảng "Tệp", dòng Task 7, 9: thêm `steps/demo-documents.steps.ts`, `steps/demo-invoice-period.steps.ts`, `seed-steps.ts`, `demo-run.types.ts`.

### R-3. Chạy lại sang tháng khác thì cộng ghế hai lần

**Chỗ:** PLAN Task 8 bước 3: "dòng cùng ngày và cùng `note` thì bỏ qua".

**Bằng chứng:**
- Bước cuối của `seatHistoryOf` đặt ở ngày 1 của tháng liền trước **ngày chạy**. Nạp 31/01/2027 ghi `+3` ở 01/12/2026. Chạy lại 01/02/2027 tính ra `+3` ở 01/01/2027. Khác ngày, nên không bị bỏ qua.
- Kết quả: Microsoft 365 có 15 ghế thay vì 12. Trigger `seat_changes_append_only` không cho sửa hay xóa (`20261203000100…/migration.sql:313-321`).
- `seed-calendar.ts` chỉ từ chối khi khác **năm**.
- `docs/guides/seed.md:241` hứa: chạy `--continue` ngày kế tiếp "trả exit 2 … và không ghi gì".

**Vì sao:** 31/01/2027 là một trong ba ngày phải xanh. Test "gọi lần hai trả 0" ở Task 8 bước 2 chạy cùng ngày nên không thấy lỗi.

**Chữ thay:**
> Task 8 bước 3: thay "đọc các dòng sổ đã có, dòng cùng ngày và cùng `note` thì bỏ qua; mỗi bước còn lại dựng bằng" bằng "đọc sổ bằng `SeatLedgerRepo.ofLine`; dòng thuê bao đã có **bất kỳ** dòng sổ nào mang `note` này thì trả 0, không ghi gì (cả dòng ghi trong một giao dịch nên không có trạng thái dở dang; so theo ngày sẽ cộng ghế lần hai khi chạy lại ở tháng sau). Chưa có thì mỗi bước dựng bằng".
>
> Task 8 bước 2, thêm: "gọi lần hai với các bước tính cho **tháng sau** cũng trả 0 và số ghế không đổi".
>
> Task 9 bước 2, thêm: "`history.invoices` bỏ qua tháng đã có hóa đơn `W9-INV-<APP>-<YYYYMM>`, để lần chạy lại ở tháng sau không ký hóa đơn thứ hai cho kỳ GitHub, Jira đang chờ."

### R-4. `VD-7H11` không làm được như đã ghi

**Chỗ:** SPEC `VD-7H11`, cột Khi và Thì; PLAN Task 8 bước 4b.

**Bằng chứng:**
- Bộ đếm tính theo tài khoản, chung mọi hóa đơn, 20 mã một giờ (`account-rate-limit.ts`, `consume`; `confirmation-code.policy.ts`; `confirmation-challenge.service.ts:187`).
- Lượt nạp đã dùng 17 mã của Finance. Vậy lần thứ **4** sau khi nạp đã bị chặn, không phải lần thứ 21.
- Mỗi hóa đơn còn có hạn riêng: chờ 60 giây, tối đa 5 mã một giờ (`confirmation-code-store.port.ts`). Sau khi nạp chỉ còn 10 hóa đơn chờ ký, nên không đủ 21 hóa đơn khác nhau để gọi.

**Vì sao:** coder không được sửa kỳ vọng VD, nên sẽ kẹt hoặc viết test vòng.

**Chữ thay:**
> Cột Khi: "Nạp có lịch sử, đặt hộp thư thật cho Finance (địa chỉ thử). Rồi trong cùng giờ, Finance gọi API xin mã ký cho bốn hóa đơn đang chờ, mỗi hóa đơn một lần."
>
> Cột Thì, thay câu cuối: "Ba lần đầu được, lần thứ tư bị chặn (17 + 3 = 20): các mã của lệnh seed không tính vào hạn, hạn của API giữ nguyên."
>
> PLAN Task 8 bước 4b: "Test riêng trong tệp của Task 8: `issueQuietly` cho 25 hóa đơn khác nhau đều được; ngay sau đó API vẫn cấp đủ 20 mã cho 20 hóa đơn khác nhau và chặn mã thứ 21."

## Nit

| Mã | Chỗ | Vì sao | Chữ thay |
| --- | --- | --- | --- |
| N-1 | Task 9 bước 1, "`history.budgets` (sau khi tính seat-tháng)" | Không có `needs`, không nói đặt cạnh bước nào. Trong tháng 1, chính `budget.year` cũng tính seat-tháng của Y−1 | "`history.budgets` đứng ngay sau `budget.year`; `needs`: `budget.year`, `finance.cost-centers`, `org.approval-roles`. `history.seats` cần `catalog.subscriptions`. `history.invoices` cần `demo.purchase-invoices`, `history.seats`." |
| N-2 | Task 9 bước 1, chạy lại | Bản sửa bỏ mất câu "lượt sau bỏ qua" của lượt trước. `chargeMonth` luôn trả số dòng khác 0 kể cả khi không đổi, nên lấy số đó làm trạng thái thì lượt hai không ra mã 2 | "Kỳ của cả Y−2 và Y−1 đã có (`GET /budget-cycles/:year`) thì trả `present`, không tính lại seat-tháng. Chế độ `plan` trả `planned`, không ghi." |
| N-3 | Task 8, `LocalDemoSeatHistoryApi.record`, `recordClosedYear` | Bước 2 đòi từ chối theo hôm nay nhưng tham số không có ngày này. Mẫu `backdateCreatedAt` nhận `today` từ `DemoAccountsApi` | Thêm `today: BusinessDate` vào `input` của cả hai hàm; `DemoAccountsApi` lấy bằng `organizationReads.businessToday(new Date(), tx)` |
| N-4 | Task 8, hai hàm của `DemoAccountsApi` | Chưa có chữ ký; chưa nói lấy id dòng thuê bao ở đâu | "`recordSeatHistory(organizationId, input, attribution): Promise<number>`; `recordClosedBudgetYear(organizationId, input, attribution): Promise<'RECORDED' \| 'PRESENT'>`. Id dòng lấy từ `GET /subscriptions/:id`, `lines[]`, khớp `plan.id` với `ctx.ids.plans`." |
| N-5 | Task 8 và bảng "Tệp" | Task ghi `src/modules/budgets/public/`, bảng ghi `…/public/local-demo/` | Bảng: "`catalog/public/local-demo/local-demo-seat-history.api.ts`, `budgets/public/local-demo-past-budget.api.ts`" |
| N-6 | SPEC `VD-7H11`, PLAN Task 9 bước 2: "mang mã `HIST-`" | `W10-HIST-…` và `L98-HIST-…` cũng chứa chuỗi `HIST-`. Hiểu là "chứa" thì đếm ra 6, không phải 17 | "có số hóa đơn **bắt đầu bằng** `HIST-`" |
| N-7 | Task 8 bước 4 | Chưa nói giá trị các trường bắt buộc còn lại của `VersionRepo.insert`, `DecisionRepo.insert`; trigger `budget_versions_retired_columns` từ chối `reason` khác rỗng | "`proposalId`, `basedOnVersionId`, `reservePercent`, `reserveReason`, `reason` là `null`. Quyết định: `APPROVED`, `deciderRole` `SPENDING_APPROVER`, `reason` và `previousTotalMinor` là `null`." |

## Lỗi của lượt trước

| Mã cũ | Kết quả | Ghi chú |
| --- | --- | --- |
| C-1 (mã ký) | **Đã sửa đủ** | Hai lớp cần thêm hàm đã có thật và đã khai trong đồ thị seed; kho mã đã có. `verify` không đọc bộ đếm hay thư |
| C-2 (sổ ghế) | Đã sửa đúng phần phụ thuộc | Còn cách bỏ qua khi chạy lại: xem R-3 |
| R-1 (thư biên nhận) | **Đã sửa đủ** | `enqueueReceiptEmails` gửi theo `challenge.sentTo`, chính là trường lệnh seed ghi |
| R-2 (thứ tự hóa đơn) | **Đã sửa đủ** | Nạp 08/01, GitHub: P3 là 10/2026, P2 là 11/2026. Số ghế của các hóa đơn này là lỗi mới, xem R-2 |
| N-1 (thông báo) | Đã sửa đủ | `params.purchaseInvoiceId` có trong ba mã thông báo hóa đơn |
| N-2 (seat-tháng) | **Sửa một phần** | Thiếu vế bỏ qua ở lượt sau, xem N-2 trên |
| N-3, N-4, N-5, N-6 | Đã sửa đủ | |

## Đã kiểm và ĐÚNG

- **Sổ ghế.** Dòng `VENDOR_RECORD` / `TOP_UP` / `NONE` có `note` qua mọi CHECK của `seat_changes`. Trigger `seat_changes_check_row` chỉ đòi sổ đã mở và ngày không trước ngày mở. Trigger `seat_changes_check_capacity` không chặn khi cộng ghế. `buildSeatChangeForDoor`, `SeatLedgerRepo.insert`, `SubscriptionLineRepo.lock`, `touchUpdatedAt` đều có; `CatalogPricingFacadeModule` có xuất `SubscriptionLineRepo`.
- **Ngân sách năm cũ.** Chuỗi `insert` ⟹ `setSent` ⟹ `setState('APPROVED')` ⟹ `DecisionRepo.insert` ⟹ `expire` qua được mọi CHECK, chỉ mục và trigger đã đọc. `BASELINE_NO_PROPOSAL` với `proposal_id` rỗng khớp `budget_versions_source_check`.
- **Kỳ năm cũ.** Hạn quyết sau hạn nộp, có gọi `open`, nên màn hình hiện kỳ đã khóa.
- **Cảnh báo ngưỡng.** Tính seat-tháng trước rồi mới ghi ngân sách là đúng: `ThresholdAlertService` đọc cả phiên bản `EXPIRED`, làm ngược sẽ sinh cảnh báo cho năm cũ. Tính lại cùng số thì không sinh cảnh báo.
- **Đồ thị seed.** `VersionRepo`, `DecisionRepo`, `SeatLedgerRepo` chưa khai ở module nào khác của đồ thị seed. `CycleRepo`, `BudgetYearLockRepo` đã có. Hai dòng `PUBLIC_CONTRACT_EXPORTS` là cần và đủ cho hai lớp mới.
- **Khóa băm.** `ConfigService` là toàn cục; `seed.sh` chạy lệnh seed bằng dịch vụ `api`, nên dùng chung cấu hình với API.
- **Người lập.** Nạp 08/01/2027: `NV-FIN1` vào làm 10/12/2024, trước 15/12/2024. Nạp 31/01/2027 thì chưa vào làm, `NV-FINH` thay, đúng luật PLAN. Người duyệt vào làm trước mọi mốc.
- **17 mã ký:** 6 hóa đơn mẫu đích `CONFIRMED` cộng 11 hóa đơn `W10`, `L98`.
- **Nhánh gốc.** `origin/int/d6-dev` (`698f2c6c0`) là tổ tiên của `e0a3368d0`; các hàm Task 8 cần đều có ở cả hai. Bước hóa đơn kỳ ở `int/d6-dev` còn gọi route cũ `/purchase-invoices` với `link`, nên coder phải theo route của nhánh mình tách ra.

## Chỗ cần Owner chọn

Không có.

## Phần chưa kiểm được

- Chưa nạp thật, chưa chạy cổng hay test nào. R-1 → R-4 đều suy từ mã.
- Không tính lại: mười số của `VD-7H1`, `idleCostOf` hai năm cũ, `VD-7H6`, `VD-7H10`, tổng 117 kỳ, 29 thư của IT. Dựa vào lượt 02 và 03.
- Thời gian nạp thêm 117 hóa đơn; giới hạn tải tệp của API.
- `VD-7H2`, `VD-7H5`, `VD-7H8`, `VD-7H9`: không lần hết đường đọc của màn tổng quan ngân sách và bước rà kho khi có lịch sử.
- Mã đang đổi tiếp ở `int/d6-dev` (lượt sửa R2 của Bảo chưa có trong hai nhánh đã đọc).

**Đọc trọn:** phần chặng 2 của PLAN, mục A3 và các VD, MUT 7H; `egm/03`; `demo-accounts.api`, `seed-run`, `seed-steps`, `catalog.steps`, `budget.steps`, `finance.steps`, `demo-documents.steps`, `demo-invoice-period.steps`, `version.repo`, `cycle.repo`, `decision.repo`, `seat-month.service`, `seat-ledger.policy`, `confirmation-challenge.service`, `purchase-invoice-verify-signing.service`, `purchase-invoice-confirmation.service`, các module `…LocalSeedFacade` của budgets, catalog, requests, identity-access. **Đọc một phần:** `seat-ledger.service`, `seat-ledger.repo`, `subscription-line.repo`, `purchase-invoice-pool-expectation.service`, `module-graph.gate-spec`, `audit-action-catalog.gate-spec`, `budget-targets`, `budget-lite-stock.steps`, các migration liên quan (chỉ CHECK và trigger). `DECISIONS.md`: chỉ các dòng D27, D30, D31 liên quan.
