# Readiness Đợt 7 phần A: SPEC 0.8 + PLAN-SEED 0.4, đối chiếu `e0a3368d0` (Opus thay Codex, `D25-24`)

**Cách kiểm.** Chỉ đọc, không nạp seed, không chạy test. Số liệu tính bằng cách nạp mã seed ở SHA trên vào bộ nhớ của Node, không ghi tệp. Chỗ chỉ đọc mã thì ghi "suy từ mã".

## Kết luận

| Chặng | Kết quả | Vì |
| --- | --- | --- |
| Chặng 1 (Task 0 → 6) | **ĐẠT** | Không có Critical hay Required. Có 6 Nit, sửa chữ là đủ |
| Chặng 2 (Task 7 → 9) | **CHƯA ĐẠT** | 2 Critical ở Task 8, 2 Required ở Task 8 và 9 |

Ba điểm nặng nhất:

1. **Hai cách ghi ở Task 8 không dựng được trong lệnh seed.** `ConfirmationChallengesApi` và `SeatLedgerService` đều kéo theo `NotificationsModule`. Cổng `module-graph` cấm module này trong đồ thị seed. Đường ghi thay có sẵn, xem C-1 và C-2.
2. **Ký hóa đơn cũ vẫn gửi thư.** `issueQuietly` chỉ bỏ thư mã ký. Bước ký qua API còn gửi thư biên nhận: tới 117 thư vào hộp thư thật của Finance và 29 thư vào hộp thư thật của IT. Trái ý "không gửi thư" của `D30-19`, nên cần Owner chọn.
3. **Thứ tự `history.invoices` thiếu một vế.** Phải chạy trước `demo.invoice-period-tasks`, không thì hóa đơn kỳ của GitHub rơi sai tháng.

## Phát hiện, chặng 2

### C-1. Critical: `issueQuietly` gọi `ConfirmationChallengesApi.issue`

**Chỗ:** PLAN Task 8, gạch đầu dòng thứ tư; dòng 13 "Ràng buộc chung".

**Bằng chứng:**
- `ConfirmationChallengesApi` chỉ được khai ở `src/modules/identity-access/identity-access-confirmation-facade.module.ts`. Module này import `NotificationsModule`.
- `test/gates/module-graph.gate-spec.ts`, ca "loads only what it writes through: no controller, mail, queue, JWT…", cấm `NotificationsModule` trong `SeedCliModule` và `SeedGraphModule`, và đòi 0 `MailTransport`.
- `NotificationsModule` còn khai `PayloadCipher`. Token này có vẻ đã có trong `NotificationsLocalSeedFacadeModule`, nên có thể đỏ thêm ca "no provider token in two different modules".
- "Tách phần dựng đầu vào thành hàm chung" buộc sửa `purchase-invoice-signing.service.ts`. Dòng 13 không cho sửa tệp đó.
- `actor: AuthenticatedPrincipal` cần `sessionId` và `roles`. Lệnh seed không có hai thứ này.

**Vì sao:** coder làm đúng PLAN thì cổng đỏ, không có đường hợp lệ để đi tiếp.

**Đường thay đã kiểm trên mã:**
- Kho mã `CONFIRMATION_CODE_STORE` đã có trong đồ thị seed (`IdentityAccessLocalSeedFacadeModule`, `RequestsLocalSeedFacadeModule`).
- `verify` chỉ so tổ chức, `actorEmployeeId`, `purpose`, `subjectKey`, bản câu cam kết và mã băm.
- `confirmation_uses.email_outbox_id` không có khóa ngoại, nên id tự sinh là được. Đường ký không đọc lại thư.
- Bộ đếm 20 mã nằm ở `AccountRateLimiter`, không nằm trong kho. Ghi thẳng kho thì không chạm bộ đếm này.

**Chữ thay cho gạch đầu dòng thứ tư:**
> - `LocalDemoConfirmationChallengeApi.issueQuietly(input: { organizationId: string; actorEmployeeId: string; actorAppUserId: string; sentTo: string; purpose: string; subjectKey: string; statementVersion: string }): Promise<{ challengeId: string; code: string }>` ở `src/modules/identity-access/public/local-demo-confirmation-challenge.api.ts`. Hàm tạo mã bằng `generateConfirmationCode`, băm bằng `hashConfirmationCode` với `AUTH_THROTTLE_PEPPER` đọc từ `ConfigService`, rồi gọi `CONFIRMATION_CODE_STORE.issue` với `scope: 'SUBJECT'`, `emailOutboxId` là `randomUUID()`, `expiresAt` là lúc này cộng `CONFIRMATION_CODE_TTL_MS`. Thiếu `AUTH_THROTTLE_PEPPER` hoặc kho trả `RATE_LIMITED` thì báo lỗi rõ. **Không** nạp `ConfirmationChallengesApi`: nó kéo `NotificationsModule`, bị `module-graph.gate-spec.ts` cấm.
> - `LocalDemoSigningChallengeApi.bindingOf(invoiceId: string): { purpose: string; subjectKey: string; statementVersion: string }`, lấy từ `PURCHASE_INVOICE_SIGN_PURPOSE` và `CURRENT_SIGNING_STATEMENT_VERSION`. Không sửa `purchase-invoice-signing.service.ts`.
> - `DemoAccountsApi.issueQuietSigningCode(organizationId: string, invoiceId: string, signer: { employeeId: string; appUserId: string; sentTo: string }): Promise<{ challengeId: string; code: string; statementVersion: string }>` nối hai hàm trên; không cần giao dịch DB. Thêm vào `DemoAccountsPort` hàm cùng tên nhận `(invoiceId, signer)`. `signer` lấy từ `ctx.ids.employees`, `ctx.ids.appUsers` của `financePerson(ctx)`.
> - Suite có lịch sử đặt `AUTH_THROTTLE_PEPPER` giống nhau cho API và đồ thị seed, như `seed-rerun` đang làm với `OUTBOX_PAYLOAD_KEY`.

**Dòng 13:** thay "cùng một hàm ở `LocalDemoSigningChallengeApi` khai trong `RequestsLocalSeedFacadeModule`" bằng "cùng một hàm ở `LocalDemoSigningChallengeApi` và một hàm ở `LocalDemoConfirmationChallengeApi`".

**Bảng "Tệp", dòng Task 8:** thêm `local-demo-confirmation-challenge.api.ts`.

### C-2. Critical: ghi sổ ghế qua `SeatLedgerService.recordVendor`

**Chỗ:** PLAN Task 8 bước 3.

**Bằng chứng:**
- `SeatLedgerService` cần `SeatPurchaseService` (`seat-ledger.service.ts`, constructor).
- `SeatPurchaseService` cần `NotificationsApi` (`seat-purchase.service.ts:38-42`). Chỉ `NotificationsModule` cung cấp lớp này, nên vướng cùng cổng như C-1.
- `recordVendor` còn đòi `actor: AuthenticatedPrincipal` (`seat-ledger.types.ts:84-97`), trong khi `record` của PLAN chỉ nhận `recordedByEmployeeId`.

**Vì sao:** lượt 02 (V-2) đề xuất cách này nhưng chưa xét hết phụ thuộc.

**Chữ thay cho bước 3:**
> Sổ ghế: `CatalogLocalSeedFacadeModule` import thêm `CatalogPricingFacadeModule` (đã xuất `SubscriptionLineRepo`) và khai thêm `SeatLedgerRepo`, `LocalDemoSeatHistoryApi`. Trong giao dịch: khóa dòng bằng `SubscriptionLineRepo.lock`. Đọc các dòng sổ đã có; dòng cùng thuê bao, cùng ngày và cùng `note` thì bỏ qua. Với mỗi bước còn lại, dựng dòng bằng `buildSeatChangeForDoor({ source: 'VENDOR_RECORD', organizationId, subscriptionLineId, effectiveOn, delta, note, recordedByEmployeeId })`, rồi `SeatLedgerRepo.insert` và `SubscriptionLineRepo.touchUpdatedAt`. Đây là đúng các bước của `recordVendor` khi không có `tierStep`. **Không** nạp `SeatLedgerService`: nó kéo `NotificationsModule`. `note` là `[W8] số ghế nhập từ hồ sơ cũ`; người ghi là IT Admin phụ trách thuê bao.

**Mục "Tạo ra":** thêm "`DemoAccountsApi.recordSeatHistory` mở một giao dịch cho mỗi dòng thuê bao".

### R-1. Required: ký hóa đơn cũ vẫn gửi thư biên nhận

**Chỗ:** SPEC A3 dòng "Ký hóa đơn cũ", VD-7H11; PLAN Task 8 bước 4b.

**Bằng chứng:**
- `purchase-invoice-verify-signing.service.ts`, `recordConfirmedDecision` → `enqueueReceiptEmails`: mỗi lần ký xếp thư `PURCHASE_INVOICE_SIGNED_RECEIPT` cho `challenge.sentTo` và cho email đăng nhập của người nộp.
- Địa chỉ `.example` bị hủy ở `email-recipient-validator.service.ts`. Hộp thư thật thì được gửi, nếu nằm trong danh sách cho phép.
- Tính cho 08/01/2027: 117 thư cho `NV-FIN1`; 29 thư cho `NV-ITA2` (Figma 16, Canva 13).
- VD-7H11 chỉ đếm `PURCHASE_INVOICE_SIGNING_CODE`, nên không thấy lỗi này.

**Vì sao:** trái ý `D30-19`. Khoảng 146 thư trong vài phút có thể chạm hạn của dịch vụ gửi thư, làm thư OTP lúc diễn không tới (phần hạn này là suy đoán, chưa kiểm cấu hình máy chủ).

**Lối ra có sẵn:** thư biên nhận gửi tới `sentTo` lưu trong kho mã, mà theo C-1 thì chính lệnh seed ghi trường này. Đặt địa chỉ demo thì Finance không nhận thư nào. 29 thư của IT vẫn còn.

**Chữ thay, nếu Owner chọn (a) của Q1:**
> SPEC A3, thêm: "Thư biên nhận của hóa đơn `HIST-` gửi tới địa chỉ demo của Finance (`@saoviet.example`), nên không tới hộp thư thật. Hộp thư thật của IT, nếu có đặt, nhận 29 thư biên nhận của Figma và Canva."
>
> PLAN Task 8: "`sentTo` là `${person(ctx, 'NV-FIN1').email}@${ctx.fixture.emailDomain}`, không dùng `emailOf`."
>
> VD-7H11, cột Thì: "Số thư `PURCHASE_INVOICE_SIGNING_CODE` bằng số hóa đơn đã ký không mang mã `HIST-` (17). Khi đặt hộp thư thật cho Finance: số thư `PURCHASE_INVOICE_SIGNED_RECEIPT` gửi tới hộp thư đó cũng là 17. API xin mã lần thứ 21 trong một giờ vẫn bị chặn."

### R-2. Required: thứ tự `history.invoices`

**Chỗ:** PLAN Task 9 bước 1: "`history.invoices` (sau `demo.purchase-invoices`)".

**Bằng chứng:**
- `demo.invoice-period-tasks` cũng chỉ cần `demo.purchase-invoices`, và đứng cuối danh sách bước.
- `selectSeedPeriods` lấy kỳ trống **cũ nhất** làm P3, kỳ kế làm P2.
- Ngày 08/01/2027, GitHub lùi ngày tạo 120 ngày về 10/09/2026, ngày trả tiền là 13 mỗi tháng. Các kỳ trống là 09, 10, 11/2026.

**Vì sao:** nếu lịch sử chạy sau, P3 và P2 rơi vào tháng 09 và 10. Tháng 09 sẽ có hai hóa đơn, tháng 11 không có hóa đơn nào, VD-7H3 đỏ. Nếu lịch sử chạy trước thì đúng tháng 10 và 11.

**Chữ thay:**
> `history.invoices`: sau `demo.purchase-invoices`, **trước `demo.invoice-period-tasks`**. Thêm `history.invoices` vào `needs` của `demo.invoice-period-tasks`, và `history.seats` vào `needs` của `catalog.baseline-seats`. Khi không có lịch sử, `forFixture` tự bỏ các `needs` này.

### Nit, chặng 2

| Mã | Chỗ | Vì sao | Chữ thay |
| --- | --- | --- | --- |
| N-1 | Task 9 bước 2, đánh dấu thông báo đã đọc | Bước này buộc chạy sau `demo.purchase-invoices`, bước vừa báo Finance các hóa đơn dùng để diễn. Vế "gọi mọi thông báo" vì vậy không bao giờ dùng được | "Cuối bước, chỉ khi vừa ghi hóa đơn mới: Finance và các IT Admin đọc `GET /notifications`, rồi gọi `POST /notifications/:id/read` cho từng thông báo có `params.purchaseInvoiceId` là hóa đơn `HIST-`. Không dùng `read-all`." |
| N-2 | Task 9 bước 1, `chargeClosedSeatMonths` | Chưa nói gọi ở đâu. `budget.year` nay chỉ tính năm Y, hoặc Y−1 trong tháng 1 | "`history.budgets` gọi `chargeClosedSeatMonths(Y−2, 12)` và `(Y−1, 12)` trước, rồi mới ghi ngân sách; nhờ vậy không sinh cảnh báo ngưỡng cho năm cũ. Lượt sau thấy đủ kỳ thì bỏ qua cả hai." |
| N-3 | Task 8, `recordClosedYear` | `CycleRepo.insert` và `VersionRepo.insert` đòi `currency`; `VersionRepo`, `DecisionRepo` chưa có trong `BudgetsLocalSeedFacadeModule` | Thêm: "`currency` là `VND`. Khai thêm `VersionRepo`, `DecisionRepo`; `CycleRepo` và `BudgetYearLockRepo` đã có." |
| N-4 | Task 8 bước 5 | Cổng `module-graph` có danh sách `PUBLIC_CONTRACT_EXPORTS` ghi đích danh; hai lớp mới chưa có tên | "Thêm `CatalogLocalSeedFacadeModule: LocalDemoSeatHistoryApi` và `BudgetsLocalSeedFacadeModule: LocalDemoPastBudgetApi` vào `PUBLIC_CONTRACT_EXPORTS`." |
| N-5 | Task 7, dòng "Tệp" | Thiếu `seed.command.ts` (nơi gửi `history: true`) và các nơi gọi `runSeed` trong test | Thêm: "`seed.command.ts`; mọi nơi gọi `runSeed` trong `seed-run.spec.ts`, bốn suite `installation/seed*`, `flow-template.ts`, `seed-calendar-harness.ts` gửi `false`" |
| N-6 | Task 9 bước 4 | Bộ test đặt hạn 10.000 yêu cầu; máy thật mặc định 120 yêu cầu một phút (`env-schema.ts:98`). Đo ở CI không thấy độ trễ này | Thêm: "Ghi cả số yêu cầu API tăng thêm; chia cho 120 ra số phút chờ thêm trên VPS." |

## Phát hiện, chặng 1 (đều là Nit)

| Mã | Chỗ | Vì sao | Chữ thay |
| --- | --- | --- | --- |
| N-7 | Task 0 bước 1 | Không ghi lệnh chạy; bước "chép" sẽ mang theo lệnh của 15 suite cũ | "Lệnh: `pnpm test:integration --maxWorkers=2 --runTestsByPath test/integration/installation/seed.integration-spec.ts test/integration/installation/seed-rerun.integration-spec.ts`. Tên artifact kèm `${{ strategy.job-index }}`, vì ba job trùng tên thì tải lên lỗi." |
| N-8 | Task 0 bước 2 | Chạy tay sẽ chạy cả nightly, gồm ba nhóm tích hợp và đột biến; chặng 1 phải chạy nhiều lần | "Thêm input `seed_dates_only` (boolean, mặc định `false`); các job khác có `if: ${{ !inputs.seed_dates_only }}`." |
| N-9 | Task 1 bước 1 | VD-7A2 quét 3.655 lượt mất 3,6 giây trên máy này; hạn mặc định của Jest là 5 giây, CI chậm hơn | "Đặt hạn 60 giây cho các ca quét hai năm." |
| N-10 | Task 2 bước 2 | Không có `prisma/schema/`; bảng ở `prisma/models/`. `license_assignments` không có cột Request | "Nối qua `provisioning_tasks.assignment_id` (xem `prisma/models/licensing.prisma`) và `plans.provisioning_type = 'K1'`." |
| N-11 | Task 4 bước 1 | `R55` cũng nằm chung ô với thuê bao và gia hạn, trạng thái viết ghép | Thêm "`R55` nằm chung dòng với thuê bao và gia hạn" vào câu liệt kê |
| N-12 | Task 6 bước 1 | Chặng 2 thêm suite vào cùng job 40 phút; chưa có số đo | "Nếu lượt đầu quá 30 phút thì nâng `timeout-minutes` lên 60." |

## Trả lời các câu đã giao

- **Nộp và ký hóa đơn của năm đã đóng có bị chặn không?** Không. Luật ngày chỉ đòi ngày hóa đơn không ở tương lai, và tháng dịch vụ lệch không quá 12 tháng (`purchase-invoice-dates.policy.ts`). Ngày cuối tháng dịch vụ là đạt. Lớp ghi hóa đơn không đọc trạng thái năm ngân sách.
- **Có sinh khoản chi vào năm nay không?** Không. Hóa đơn của thuê bao ghi vào thuê bao, không vào Cost Center. Năm tính theo **tháng dịch vụ** (`invoice.repo.ts` `spentOf`; `seat-month.repo.ts` `yearTotals`).
- **Có đổi thực chi, ngân sách, cảnh báo, báo cáo năm Y không?** Không, với hóa đơn có tháng dịch vụ thuộc năm cũ. "Điều chỉnh kỳ trước" cũng không đổi, vì truy vấn đó chỉ tính hóa đơn có Cost Center. Nạp từ tháng 2 thì có hóa đơn `HIST-` thuộc năm Y; các hóa đơn này đúng nghĩa, giúp chênh thực chi gần 0.
- **Kiểu tham số chặng 1:** ổn. `poolReserveFor(ctx)` nhận `ctx`; `currentYearCeilingFor` có ba nơi gọi: `finance.steps.ts:102`, `budget-targets.spec.ts:278`, `shared-demo-v5-finance.spec.ts:20`. PLAN nêu đủ.
- **Vòng import:** không có, nếu Task 7 bước 1 chuyển đủ các hàm đã liệt kê. `subscription-facts` cần thêm `HIRE_DAYS_AGO`, đang ở `organization.steps.ts`; import một chiều nên không thành vòng.
- **Đồng hồ tương lai:** JWT, mã ký và DB dùng chung đồng hồ máy. Bộ test dùng kho mã trong bộ nhớ, nên Redis không ảnh hưởng.
- **Bỏ nhóm `serial`:** `check-script-order.test.mjs` chịu được danh sách rỗng; câu sửa `run-release-clock.cjs` là đúng.

## Số đã tính lại, đều đúng

- VD-7A2b chưa có lịch sử: 88, 86, 85, 68, 25 triệu; `2026-12-26` ra 25 triệu; đều `GREEN`.
- VD-7A2: mọi ngày 2027 và 2028, năm phòng, 3.655 lượt, 0 sai.
- VD-7A12: 10.053.323; 20.347.429; 39.536.968; 30.611.581. Phần dùng luôn trong 85 tới 95 %.
- Dự phòng kho cao nhất bằng 17,7 % trần năm (03/12/2027), dưới ngưỡng 25 % của `VD-12` và 30 % của API. SPEC chưa nêu hai ngưỡng này nhưng không vướng.
- Hóa đơn ngày 08/01/2027: 138 kỳ, 117 thêm mới (M365 21, Google 21, GitHub 19, Jira 19, Figma 16, Canva 13, ChatGPT 8).

## Câu hỏi cho chủ dự án

**Q1. Ký 117 hóa đơn cũ vẫn làm hệ thống gửi thư biên nhận. Xử lý thế nào?** Chỉ xảy ra khi đặt hộp thư thật.
- **(a, khuyến nghị)** Thư của Finance chuyển sang địa chỉ demo, nên hộp thư thật của Finance không nhận thư nào từ hóa đơn cũ. Hộp thư thật của IT vẫn nhận 29 thư. Phải chấp nhận: hồ sơ ký của hóa đơn cũ ghi địa chỉ demo, không phải địa chỉ đăng nhập thật.
- (b) Để nguyên: Finance nhận 117 thư, IT nhận 29 thư ở mỗi lần nạp.

## Đã đọc và chưa kiểm

**Đọc trọn:** SPEC 0.8, PLAN-SEED 0.4, `egm/00`, `egm/02`, persona; mười quyết định trong hợp đồng; `budget-targets`, `finance.steps`, `catalog.steps`, `baseline.steps`, `budget.steps`, `demo-documents.steps`, `demo-invoice-period.steps`, `seed-steps`, `demo-run.types`; `demo-accounts.api`, `seed-cli.module`, các module `…LocalSeedFacade` của requests, identity-access, notifications, catalog, budgets; `confirmation-challenge.service`, `account-rate-limit`, `seat-ledger.service`, `seat-month.service`, `year-end.service`; `nightly.yml`, `test-clock`, `run-release-clock.cjs`, `release-clock-suites.cjs`.

**Đọc một phần:** `seed-run.ts`, `seed-rerun`, lớp nộp, ký và kiểm hóa đơn, `purchase-invoice-recorder`, `version.repo`, `budget-lite-stock.steps`, `module-graph.gate-spec.ts`, `.dependency-cruiser.cjs`, `ci.yml`, `seed.sh`, `DEMO-DATA-MAP.md`.

**Chưa kiểm:**
- Nạp thật ở bất kỳ ngày nào; thời gian của job `seed-dates`.
- C-1 và C-2 suy từ mã và từ cổng, chưa chạy cổng. Đường thay cũng chưa chạy thử.
- Mười số của VD-7H1, `idleCostOf` hai năm cũ, VD-7H6, VD-7H10: dựa vào lượt 02, không tính lại.
- CHECK và trigger của `budget_versions`: dựa vào lượt 02. Của `seat_changes`: chỉ xem danh sách tên.
- Các route và trường của Task 5: dựa vào lượt 02.
- Máy chủ có đặt hộp thư thật và cho phép gửi tới đó hay không.