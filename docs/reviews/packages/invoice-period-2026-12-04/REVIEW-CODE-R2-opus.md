# REVIEW CODE R2 (Opus): hóa đơn từng kỳ, lane L1a · L1b · L4 · L5B

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review 5 trục, cách xếp mức), `superpowers:verification-before-completion`
> (mọi khẳng định có `file:dòng` đã đọc; cái gì chưa chạy thì ghi **chưa chạy**). Không có skill quy trình riêng cho review nhiều nhánh. Mapping: dùng
> `code-review-and-quality` làm skill quy trình, rà theo checklist trong `feedback_review_standard`.
>
> **Cách làm:** chỉ đọc tĩnh (`git diff origin/dev...<nhánh>`, `git show <nhánh>:<file>`), so với `origin/dev` `a5f4da87f`. **Không** chạy test, build hay script
> `arch:*`. Căn cứ: SPEC 1.3, PLAN 1.3a, `DECISIONS.md` 04/12b, sổ QĐ (`QĐ-129a…l`, `QĐ-135j`), PROGRESS/OVERNIGHT của từng lane.
> SHA đã đọc: L1a `d5ba9cbbc`, L1b `0d225e910`, L4 `16e8d8f34`, L5B `6728bc130`; đối chiếu thêm L2 `61c262b71`, L3 `b488dc76a`, L5A `b15ddedfb`.
> Chưa lane nào được merge vào `origin/dev`.

## 1. Kết luận từng lane

| Lane | Kết luận | Lý do chính |
| --- | --- | --- |
| **L1a** `feat/invoice-period-task` | **Chưa merge được.** Lõi đúng nghiệp vụ, cần sửa CI và nối T1a.7 | Luật trạng thái, hạn, người nhận, lượt quét và thông báo khớp SPEC T-1…T-10 và `QĐ-129a…e`, `QĐ-135j`. CI đỏ (`module-graph.md`), sau đó còn đỏ tiếp ở `test:scripts` (F-3). Adapter T1a.7 **không** đặt được ở `invoice-task/` như PLAN viết (F-4) |
| **L1b** `feat/invoice-period-task-read` | **Chặn merge.** Có 2 lỗi Critical về wiring | `InvoiceTaskQueryService` không resolve DI được ở `RequestsHttpModule`: API không khởi động (F-1). `@Optional()` làm reconcile thành no-op âm thầm (F-2). Logic reconcile, route, dashboard và facade seed thì đúng SPEC |
| **L4** `feat/invoice-period-k1-pdf` | **Merge được sau 1 sửa Important và rebase** | K1 1–12, PDF không audit, harness K1 năm bằng SQL đều đúng. Các D-5/D-7/D-8/D-9 sửa fixture hợp lý, D-10 không đổi hành vi. Riêng guard K1 năm chặn cả việc sửa gói K1 năm cũ, đẩy người dùng làm hỏng quyền cũ (F-6) |
| **L5B** `feat/invoice-period-seed` | **Chưa merge được.** Còn chờ T5B.3, cần 2 sửa | Facade lùi ngày đúng R-1/R-25, audit OPERATOR đúng. Bước seed đang trả `present` âm thầm khi chưa có writer (F-9). Chọn P2/P3 lệch khi chạy lại sau một lần chạy dở (F-10) |

## 2. Bảng phát hiện

Nhãn: **current** = lỗi có thật trên nhánh, **merge** = chỉ lộ ra khi ghép hoặc rebase, **theory** = cần điều kiện hiếm.

| # | Mức | Lane | Nhãn | Phát hiện và trigger path | Bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- | --- | --- |
| F-1 | **Critical** | L1b | current | **API không khởi động.** `RequestsHttpModule` có `imports: [RequestsModule, RequestsWorkFacadeModule]` và tự khai `providers: [InvoiceTaskQueryService]`. Service này cần `SubscriptionPeriodApi`, `LicenseLotApi`, `CatalogApi`, `OrganizationReadApi`, nhưng không module nào được import lại export các API đó: `RequestsModule` chỉ export `HTTP_FACING_SERVICES` + vài API, không re-export `CatalogModule` hay `OrganizationModule`, và repo không có `@Global` cho hai module này. Trigger: `NestFactory.create(AppModule)` ném "Nest can't resolve dependencies of InvoiceTaskQueryService". HTTP/e2e CI sẽ đỏ; L1b chưa chạy CI nên chưa lộ | `requests-http.module.ts:45-46`; `invoice-task-query.service.ts:34-42`; `requests.module.ts` (dev) mục `exports` | Bỏ `providers` ở `requests-http.module.ts`, thêm `InvoiceTaskQueryService` vào `HTTP_FACING_SERVICES` của `requests.module.ts` (cùng mẫu với mọi controller của requests). Thêm 1 HTTP spec `GET /v1/invoice-tasks` (IT, Finance) để CI bắt được wiring |
| F-2 | **Critical** | L1b | current | **Reconcile im lặng không chạy.** `@Optional() @Inject(InvoiceTaskReconcileService) invoiceTasks?` cộng với lời gọi `this.invoiceTasks?.afterInvoiceChanged(...)`. Ở L1b chưa provider nào đăng ký `InvoiceTaskReconcileService` (việc này dời sang T1b.6), nên Nest tiêm `undefined` mà không báo lỗi. Trigger: IT `POST /purchase-invoices` cả kỳ thì tác vụ vẫn `OPEN` tới lượt quét sau (≤ 60 phút); Finance `POST /:id/return` không mở lại tác vụ trong cùng request, không có audit actor USER. AC-1.2 sai. Kể cả sau T1b.6, `@Optional` vẫn che mọi lần đăng ký sót về sau. Unit spec gán tay `service.invoiceTasks = fake` nên không bắt được lỗi này | `purchase-invoice-submission.service.ts:35-37,149`; `purchase-invoice-confirmation.service.ts:47-49,165` | Bỏ `@Optional()` và `?`. Giữ property injection bắt buộc để không vượt `max-params: 8`: `@Inject(InvoiceTaskReconcileService) private readonly invoiceTasks!: InvoiceTaskReconcileService;`. Đăng ký provider trong `requests.module.ts` (T1b.6). HTTP spec AC-1.2: nộp thì `DONE INVOICED`, trả lại thì `OPEN`, cùng request |
| F-3 | Important | L1a, L1b | current | **CI sẽ đỏ tiếp ở `test:scripts` sau khi sửa `module-graph.md`.** `pnpm check` chạy `arch:docs:check` trước `test:scripts`, nên lần CI `47336562933` chưa tới bước này. `scripts/verify/capability-graph.test.mjs` khẳng định có đúng 52 capability và chỉ `status` là L0 cô lập. L1a thêm `invoice-task` mà chưa capability nào import nó (chỉ `requests.module.ts` import, và file module bị bỏ qua), nên sẽ thành 53 capability và có thêm một L0 cô lập. L1b thêm `invoice-task-read`, thành 54 | `capability-graph.test.mjs:428-439`; `capability-graph.cjs:29-33,103` | L1a: sửa số 52 ⟹ 53 và tạm thêm `invoice-task` vào danh sách cô lập, **hoặc** ghép L1a+L1b thành một PR (xem §4) để chỉ còn 52 ⟹ 54, danh sách cô lập giữ `['status']`. L1b: thêm `invoice-task-read` vào hàng L3 của `requests/README.md` (đã có trong kế hoạch T1b.6). Cả hai lane chạy `pnpm arch:graph && pnpm arch:routes` rồi commit `docs/generated/*` |
| F-4 | Important | L1a (T1a.7) | merge | **PLAN đặt adapter sai chỗ, sẽ phạm gate.** PLAN ghi `invoice-task/invoice-period-source.adapter.ts`. (a) Hậu tố `.adapter.ts` không nằm trong `FILE_SUFFIXES` của `module-layout.gate-spec.ts`. (b) Adapter phải import `PurchaseInvoiceMissingPeriodsQueryService` (thuộc `purchase-invoice`, L3 có controller), làm `invoice-task` import L3 và tạo vòng `purchase-invoice ↔ invoice-task`, phạm `capability-graph` | `module-layout.gate-spec.ts:28-44`; `capability-graph.test.mjs:442-461`; OVERNIGHT L1a #5, L1b #3 (coder đã né đúng hướng ở chỗ khác) | Tạo `src/modules/requests/purchase-invoice/period-coverage/invoice-period-source.service.ts` với `InvoicePeriodSourceService implements InvoicePeriodSource` (L3 import L0 là hợp lệ). Ba hàm chuyển tiếp `unpaidPeriods(tx)`, `periodStates(keys, tx)`, `listLotsPurchasedSince(since, tx)` sang L2 và `LicenseLotApi`. Bind trong `requests.module.ts`: `{ provide: INVOICE_PERIOD_SOURCE, useExisting: InvoicePeriodSourceService }`, xóa `UNWIRED_INVOICE_PERIOD_SOURCE`. Có spec chuyển tiếp tham số |
| F-5 | Important | L1a, L1b | merge | **Thông báo không mở được màn nào.** `notification-target.policy.ts` chưa có `INVOICE_TASK_*` (D-1 của L1a dời sang L1b, L1b dời tiếp sang T1b.6). Subject `INVOICE_TASK` cũng chưa có trong `TARGET_BY_SUBJECT_TYPE`. Trigger: IT bấm vào thông báo `INVOICE_TASK_OPENED` thì không có target | L1a `invoice-task-sweep.service.ts:311-358`; dev `notification-target.policy.ts:41,136-145` | T1b.6: `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED: route('invoiceTaskGet', { id: 'taskId' })`, `ROUTE_READERS.invoiceTaskGet = ['IT_ADMIN','FINANCE','SUPER_ADMIN']` (chạy `notification-target.policy.spec.ts`) |
| F-6 | Important | L4 | current | **Guard K1 năm chặn cả gói K1 năm cũ.** `assertK1MonthlyOnly(next…)` chạy trên trạng thái sau khi gộp, nên `PATCH /plans/:id` một gói K1 năm cũ chỉ để đổi tên, ghi chú hay giá vẫn bị 422 `PLAN.K1_ANNUAL_NOT_OFFERED` (PROGRESS L4 tự ghi: "Updating a legacy K1+12 name while keeping 12 rejects"). Cách duy nhất để sửa là đổi `referenceCommitmentMonths` về 1 hoặc null. Nhưng tính "K1 năm" lại đọc **từ gói hiện tại** (`isK1AnnualPlan`, `term-limit.ts isK1Annual`), nên đổi như vậy âm thầm biến mọi quyền K1 năm đang chạy thành K1 tháng (tách hóa đơn, kỳ tháng của L2, Request tiếp tục). Phạm `QĐ-129f` ("quyền/Request K1 năm đã có chạy tiếp như lịch sử, **chỉ chặn khai** gói K1 năm mới") | `plan.service.ts:244`; `plan.policy.ts` `assertK1MonthlyOnly`; dev `access-request.policy.ts:254-257` | Ở update chỉ từ chối khi **chuyển vào** K1+12: `if (next.provisioningType==='K1' && next.referenceCommitmentMonths===12 && !(current.provisioningType==='K1' && current.referenceCommitmentMonths===12)) throw`. Declare giữ nguyên. Thêm test: sửa tên gói K1 năm cũ ⟹ 200, K2+12 ⟹ K1 ⟹ 422, K1+1 ⟹ 12 ⟹ 422. Cân nhắc thêm: chặn đổi 12 ⟹ 1 của gói K1 đang có quyền (hỏi Owner, không bắt buộc) |
| F-7 | Important | L1a | current | **Có hai hằng số cho cùng một luật.** `INVOICE_TASK_DUE_WORKING_DAYS = 5` và `invoiceTaskDueDate` (L1a) chép y nguyên `INVOICE_DUE_WORKING_DAYS` và `invoiceDueDate` của `purchase-invoice-missing-periods.policy.ts`. `QĐ-129e` nói đây là **một** hằng số dùng cho cả tác vụ lẫn cờ. Hiện hai số trùng nhau, sửa một chỗ sẽ lệch lô K4 với kỳ K2/K1 | L1a `invoice-task.policy.ts:6,28-30`; dev `purchase-invoice-missing-periods.policy.ts:14,33` | Chuyển hằng số và `invoiceDueDate` vào `src/core/` (vd `core/invoice-due.ts`), cả hai capability cùng import. Nếu sợ tràn phạm vi: ghi một dòng chú thích chéo và thêm test so bằng. Không chặn merge |
| F-8 | Minor | L1a, L1b | theory | Hiệu năng `subjectsOf`. IT lấy **mọi** Request không nháp của phòng mình, rồi `page`/`countsForSubjects` dựng `OR` hàng nghìn cặp `(kind,id)`; `getSubscriptionResponsibleItAdmin` bị gọi tuần tự từng thuê bao (N+1); `requestLotsOf` đọc mọi lô có tác vụ ở mỗi lần mở dashboard | `invoice-task-recipient.service.ts:63-80,87-90,174-193`; `invoice-task.repo.ts:32-34` | Sau demo: gom theo kind (`{subjectKind:'REQUEST', subjectId:{in:ids}}`), đọc owner theo lô |
| F-9 | Important | L5B | current | **Bước seed "thành công" mà không làm gì.** Khi `ctx.accounts.openInvoiceTask` chưa nối, bước trả `{status:'present', detail:'…chờ T5B.3'}`. Nếu merge L5B trước T5B.3, `seed:reset` báo xanh mà không lùi ngày, không có 4 hóa đơn, không có tác vụ; AC-7.1 sai mà không ai biết | `demo-invoice-period.steps.ts:176-178`; OVERNIGHT L5B #3 | T5B.3: nối `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)` ở `seed.command.ts` và đổi nhánh thiếu writer thành `conflict` (mẫu `budget-lite-stock.steps.ts`). **Không merge L5B trước T5B.3** |
| F-10 | Important | L5B | theory | **Chạy lại sau một lần chạy dở thì chọn sai kỳ.** `selectSeedPeriods` lấy 2 kỳ cũ nhất **còn trong** `missing-periods`. Giả sử lần 1 đã nộp Canva P3 (`SUBMITTED`) rồi dừng trước Canva P2. Lần 2: P3 đã có hóa đơn nên biến khỏi danh sách, hàm lấy `p3 = P2`, `p2 = P1`. Kết quả: thêm hóa đơn `W9-INV-CANVA-<tháng P2>` `SUBMITTED` và trả lại P1, lệch tập khóa AC-7.1. `specInvoicesSatisfied` chỉ đếm theo tiền tố, không theo tháng. Phạm luật seed "chạy lại được" | `demo-invoice-period.steps.ts:28-44,50-59,153-171` | Lấy tháng P3/P2 đã có trước: nếu tồn tại hóa đơn `W9-INV-<APP>-YYYYMM` thì dùng tháng đó; chỉ chọn từ `missing-periods` cho vai trò còn thiếu. `specInvoicesSatisfied` so đúng số hóa đơn theo tháng. Thêm ca spec "lần 1 dừng sau Canva P3" |
| F-11 | Minor | L1b | theory | Reconcile trong transaction hóa đơn gọi `periodStates(keys, tx)`, nhưng nhánh K1 của L2 đọc `listHeldSeatsOfRequests`, `businessToday` và `getNonWorkingDates` **ngoài** tx. Hệ quả: lấy thêm một connection pool khi đang giữ tx, khả năng nghẽn pool khi tải cao (lý thuyết). Riêng lượt quét mở tác vụ trong cửa sổ trước commit của lần nộp hóa đơn chỉ đóng chậm tới lượt sau (đã chấp nhận) | L2 `purchase-invoice-missing-periods-query.service.ts` `evaluateRequestStates`, `attachDueDates` | Sau demo: truyền `tx` xuống các API này |
| F-12 | Minor | L4 | current | Chữ lỗi bị lặp: "từ 1 đến 12 với gói mua theo tháng, hoặc từ 1 đến 12 với các gói khác" | `requests-need.messages.ts:192-196` (L4) | "Số tháng sử dụng phải là số nguyên từ 1 đến 12." (vi/en, `rawEnDefaults` theo) |
| F-13 | Minor | L1a | current | Chữ thông báo không nêu tên thuê bao, gói hay lô ("…của thuê bao chưa có hóa đơn"). Đúng tiền lệ `STOCK_IDLE_TASK_*` và đúng param SPEC, nhưng IT không biết là thuê bao nào nếu không bấm vào (và bấm vào thì lại vướng F-5) | `notification-texts-subscription.types.ts` (L1a) `INVOICE_TASK_*` | Tùy chọn: thêm param `planId` rồi dùng `{planId:name}` (resolver đã có). Phải sửa cả `PARAM_KEYS_BY_CODE` và `notifyOne` |
| F-14 | Minor | L1b | current | Test `pageSize: 101` chỉ assert schema từ chối, chưa assert mã `VALIDATION_ERROR` như SPEC S1.7 đòi. Cũng chưa có test repo cho `overdue=true` (chỉ `OPEN` quá hạn) | `invoice-task.controller.spec.ts:30-38` | Thêm HTTP spec (cùng spec ở F-1): `?pageSize=101` ⟹ 422 `VALIDATION_ERROR`; `?overdue=true` |

**Đã kiểm, không có lỗi** (đọc code, chưa chạy):

- **Migration** `20261227000200_invoice_tasks` (L1a): đúng SQL SPEC S1.2, đúng 4 CHECK, unique key và index; mốc nằm sau L3 `…000100` và sau dev `20261225000400`; không FK, không GRANT. Migration được viết tay rồi deploy và `migrate diff` (OVERNIGHT L1a #1) vì shadow DB lỗi P3006; chấp nhận được.
- **Policy và repo:** `nextState` đủ 5 ca; `isOverdue` = `today > dueOn`. `markDone` và `reopen` cập nhật có điều kiện trạng thái (chịu được lượt quét chạy đồng thời).
- **Lượt quét:** đúng R-18 (gọi lại `periodStates([key], tx)` trước khi `insertIfNone`). Mỗi tác vụ một transaction có `try/catch`. Audit actor `SYSTEM` với action literal (PR-1).
- **Thông báo:** khử trùng bằng `eventKey` theo từng tác vụ. Tác vụ quá hạn chỉ gửi `OVERDUE`. Không có người nhận thì gửi `UNASSIGNED` cho Super Admin và tác vụ vẫn `OPEN`.
- **Job:** lượt đầu 5 phút, mỗi 60 phút. Chỉ chạy ở API (`RequestsModule` chỉ nằm trong `AppModule`), giống tiền lệ `PurchaseInvoiceConfirmOverdueJob`.
- **Người nhận** khớp `QĐ-129b`/`QĐ-135j`:
  - K2 lấy IT phụ trách thuê bao nếu người đó dùng được.
  - K1 và lô `REQUEST`: IT phụ trách phòng thắng người làm thay.
  - Lô `STOCK`: IT phụ trách lô.
  - `getResponsibleLotIds` đã loại lô `REQUEST`, nên `subjectsOf` khớp `recipientsOf`.
- **Reconcile (L1b):** bỏ qua hóa đơn `seatPurchaseId`. Hóa đơn link `REQUEST` thì xét cả lô của Request. Lỗi được ném ra ngoài. Audit actor là người gọi. `afterInvoiceChanged` được gọi trong `keep` (gồm cả nộp lại) và `giveBack`.
- **Kiến trúc:** đặt route đọc ở `invoice-task-read/` (L3 lá) là đúng: `invoice-task/` giữ L0 để `purchase-invoice/` (L3) import được, cùng mẫu `invoice-discrepancy` / `invoice-discrepancy-queue`. `ReconcileInvoiceRow` dạng cấu trúc tránh import L3.
- **Route:** `@RequireRoles('IT_ADMIN','FINANCE','SUPER_ADMIN')`. IT gọi `GET /:id` tác vụ không phải của mình ⟹ 404 `INVOICE_TASK.NOT_FOUND`. Có 2 operation `invoiceTaskList` và `invoiceTaskGet`, ví dụ OpenAPI và message thành công.
- **Dashboard:** 2 ô dẫn tới `invoiceTaskList`, `missingInvoicePeriods` giữ nguyên.
- **`LocalDemoInvoiceTaskApi`:** chỉ ở `RequestsLocalSeedFacadeModule`, không thông báo, không audit; có dòng allowlist trong gate.
- **L4 PDF:** `nest-cli.json` có asset `infrastructure/pdf/fonts/*`. Font và OFL trùng byte với bản của seed. PDF chỉ trả bản đã xuất bản và không ghi audit (`QĐ-129l`). Mô tả 200 đã bỏ `POLICY.DOCUMENT_DOWNLOADED`.
- **L4 K1:** `K1_TERM_LIMIT_MONTHS = 12`. Các helper K1 năm giữ nguyên. Harness tạo gói K1 năm bằng SQL. D-5/D-7/D-8/D-9 giữ nguyên các assert từ chối cũ (đổi 10 ⟹ 13) và thêm ca chấp nhận 12: đổi kỳ vọng có chủ đích, đúng SPEC K-3. D-10 chỉ cache độ rộng chữ trong một đoạn, không đổi assert hay timeout. Seed hiện chỉ khai K1 tháng (`catalog.steps.ts` `commitmentMonthsForPlan`), nên guard K1 năm không làm gãy seed.
- **L5B:** `CatalogLocalSeedFacadeModule` chỉ nằm trong đồ thị seed (gate đã cập nhật). `days ≤ 0` ⟹ `RangeError`. Chưa tạo hôm nay ⟹ `refused`, không ghi. Audit `DEMO_DATASET.SUBSCRIPTION_BACKDATED` actor OPERATOR, có before/after. Lấy khóa kỳ và hạn từ API `missing-periods`. Nộp và trả hóa đơn qua HTTP. `open` trả `false` thì đi tiếp (N-5).

## 3. Việc cần làm theo lane (dán thẳng vào prompt cho **một** chat Neon ghép lane)

> **Luật chung cho chat ghép:**
> - Theo LUẬT CỨNG PLAN 1.3a.
> - Mỗi lần rebase: `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes`, commit cả `openapi.json` và `docs/generated/*` (không sửa tay).
> - Chạy be-quick-check 7 bước, rồi `gh workflow run ci.yml --ref <nhánh>`. Chỉ báo xanh khi đã thấy run xanh.
> - Không merge: Owner merge.

### Bước 0: trước khi chat ghép bắt đầu

- L3, L2, L5A phải đã merge vào `dev` theo thứ tự L3 ⟹ L2 ⟹ L5A (ngoài phạm vi review này). Chat ghép bắt đầu từ `origin/dev` có ba lane đó.

### L1a (`feat/invoice-period-task`)

1. `git rebase origin/dev`. Xung đột dự kiến:
   - `requests.module.ts`: giữ dòng provider `PurchaseInvoiceCoverageRepo`/`Service` của L2 (và dòng của L5A nếu có), thêm khối của L1a ở cuối (HĐ-10).
   - `architecture-boundaries.gate-spec.ts`: giữ cả `SubscriptionLinePrice: 'catalog'` lẫn `InvoiceTask: 'requests'`.
   - `module-graph.md`: chạy lại generator.
2. **T1a.7 theo F-4:**
   - Tạo `purchase-invoice/period-coverage/invoice-period-source.service.ts` (`InvoicePeriodSourceService implements InvoicePeriodSource`) kèm spec chuyển tiếp tham số và `tx`.
   - Thêm provider vào `requests.module.ts` và bind `{ provide: INVOICE_PERIOD_SOURCE, useExisting: InvoicePeriodSourceService }`.
   - Xóa `UNWIRED_INVOICE_PERIOD_SOURCE`.
   - **Không** đặt file ở `invoice-task/`, **không** dùng hậu tố `.adapter.ts`.
3. F-3: sửa `scripts/verify/capability-graph.test.mjs` theo phương án ở §4. Nếu merge L1a riêng: 52 ⟹ 53 và danh sách cô lập `['invoice-task','status']`, ghi chú "L1b gỡ".
4. F-7 (khuyến nghị): dùng chung hằng số và `invoiceDueDate` trong `src/core/`.
5. Quick check, rồi CI, rồi ghi `PROGRESS-L1a.md`.

### L1b (`feat/invoice-period-task-read`)

1. `git rebase --onto <L1a đã rebase hoặc origin/dev chứa L1a> f5186e5f2`. Ở các file chung (`invoice-task.repo.ts`, `invoice-task-recipient.service.ts` và spec, `invoice-task.policy*`, `invoice-task.types.ts`, `invoice-period-source.types.ts`, migration, prisma, `audit-action-catalog-requests.types.ts`): **lấy bản L1a** (bản L1a mới hơn và có thêm `INVOICE_TASK.OPENED`). Giữ các file mới của L1b.
2. **F-1:** bỏ `providers` ở `requests-http.module.ts`, đưa `InvoiceTaskQueryService` vào `HTTP_FACING_SERVICES` của `requests.module.ts`.
3. **F-2:** bỏ `@Optional()` và `?.` ở `PurchaseInvoiceSubmissionService` và `PurchaseInvoiceConfirmationService`. Đăng ký `InvoiceTaskReconcileService` trong `requests.module.ts` (T1b.6). Spec cũ: `service.invoiceTasks = fake` vẫn dùng được; thêm assert lời gọi `afterInvoiceChanged` đi kèm đúng `tx`.
4. **F-5:** thêm `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED` vào `TARGET_BY_CODE` (`route('invoiceTaskGet', { id: 'taskId' })`) và vào `ROUTE_READERS`.
5. **F-3:** thêm `invoice-task-read` vào hàng L3 của `requests/README.md`. Đặt `capability-graph.test.mjs` = 54, danh sách cô lập về lại `['status']`.
6. **F-14:** viết HTTP spec `test/http/requests/invoice-tasks.http-spec.ts`:
   - IT chỉ thấy tác vụ của mình; IT khác `GET /:id` ⟹ 404 `INVOICE_TASK.NOT_FOUND`; Finance thấy hết.
   - `pageSize=101` ⟹ 422 `VALIDATION_ERROR`; `overdue=true`.
   - AC-1.2: `POST /purchase-invoices` ⟹ tác vụ `DONE INVOICED`; `POST /:id/return` ⟹ `OPEN`.
7. Export `openapi.json` (chỉ thêm 2 operation và 2 ô dashboard), `arch:graph`, `arch:routes`, quick check, CI, `PROGRESS-L1b.md`.

### L4 (`feat/invoice-period-k1-pdf`)

1. Rebase sau L1b. Xung đột dự kiến:
   - `requests/README.md`: L4 sửa dòng 182/223, L1a/L1b sửa bảng tầng; khác hunk.
   - `openapi.json`: export lại.
2. **F-6:** chỉ chặn khi chuyển **vào** K1+12 ở update, thêm 3 test như bảng.
3. F-12: sửa chữ thông báo lỗi.
4. Quick check, CI (gồm 18 spec harness).

### L5B (`feat/invoice-period-seed`)

1. Rebase sau L4 (hoặc sau L1b nếu L4 trễ). Xung đột dự kiến:
   - `module-graph.gate-spec.ts`: L1b thêm `LocalDemoInvoiceTaskApi`, L5B thêm `LocalDemoSubscriptionApi`; giữ cả hai.
   - `module-graph.md`: chạy lại generator.
2. **T5B.3:**
   - `seed.command.ts`: `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)`.
   - F-9: thiếu writer ⟹ `conflict`.
   - README `shared-demo-v5` mục cuối: +2 `SUBMITTED`, +2 `RETURNED`.
   - `seed-rerun.integration-spec.ts`: `{ CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4 }` và tập khóa tác vụ.
3. **F-10:** chọn tháng P3/P2 ưu tiên hóa đơn `W9-INV-<APP>-*` đã có; thêm ca spec "chạy lại sau khi dừng giữa chừng".
4. Chạy `seed:reset` trên dev, khởi động lại API, chờ lượt quét đầu. Kiểm AC-7.1 bằng `GET /invoice-tasks` (Finance), kể cả R51/R54 còn giữ seat. Ghi vào `PROGRESS-L5B.md`.

## 4. Ghi chú ghép lane

- **Chồng file** (đọc từ `git diff --name-only`):
  - `openapi.json`: L3, L5A, L4, (L1b T1b.6).
  - `docs/generated/module-graph.md`: L3, L2, L5B, (L1a).
  - `requests.module.ts`: L2, L1a, (L1b T1b.6, L5A nếu tách flags).
  - `architecture-boundaries.gate-spec.ts`: L3, L1a.
  - `module-graph.gate-spec.ts`: L1b, L5B.
  - `requests/README.md`: L1a, L4, (L1b).
  - 9 file `invoice-task/*`, migration và prisma: L1a và L1b; lấy bản L1a.

  Tất cả là xung đột thêm dòng hoặc file sinh. Không có file nào bị hai lane sửa cùng logic, trừ cặp L1a/L1b (giải bằng cách lấy bản L1a).
- **Migration:** chỉ có L3 `20261227000100` và L1a `20261227000200`; tool-vendor `20261228*` nằm sau. Thứ tự hợp lệ với mọi thứ tự merge trong khuyến nghị.
- **Thứ tự merge khuyến nghị:** giữ **L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L4 ⟹ L5B**, có hai điều chỉnh:
  1. **Khuyến nghị gộp L1a và L1b vào một PR** (nhánh L1b sau khi rebase lên L1a, hoặc hai PR merge liền nhau không để `dev` ở giữa). Lý do: L1a đứng riêng trên `dev` sẽ có capability cô lập (F-3, phải sửa test rồi lại gỡ), thông báo không có target (F-5), và tác vụ chỉ đóng theo lượt quét giờ (không đóng trong request nộp hóa đơn).
  2. L5B **không** merge trước T5B.3 (F-9). L4 độc lập về chức năng với L1/L5B: nếu L4 trễ, có thể merge L5B trước (PLAN đã cho phép).
- **T1a.7 cần L2 đã merge** (chữ ký HĐ-1 của L2 đã khớp port: `unpaidPeriods(tx?)`, `periodStates(keys, tx?)`, `LicenseLotApi.listLotsPurchasedSince(since, tx?)` có đủ 6 trường). Kiểu `InvoicePeriodKey`/`UnpaidInvoicePeriod` bị khai hai lần (L2 trong query service, L1a trong `invoice-period-source.types.ts`) nhưng tương thích cấu trúc. Sau demo nên để L1a dùng lại kiểu của L2 qua adapter.
- **`max-lines`:** `requests.module.ts` của L1a còn khoảng 479 dòng code (không tính dòng trống và chú thích). Cộng L2 (+4) và T1b.6 (+2…4), trừ stub (−6), vẫn dưới 500, nhưng sát trần; không thêm khối chú thích dài.

## 5. Chưa xác minh

- Không chạy test, build, `arch:*` hay CI. F-1 và F-3 suy từ đọc code (exports của module; `capability-graph.cjs` và test đếm capability). CI của chat ghép phải xác nhận.
- Chưa đọc sâu luật `NOT_OWED`/`COVERED` của L2 (ngoài phạm vi R2). Việc lượt quét đúng phụ thuộc hoàn toàn vào L2.
- Chưa rõ việc lùi `subscriptions.created_at` 80 ngày có đổi số nào khác ngoài lưới kỳ hay không (seat-tháng, dashboard). SPEC đã chọn cách này; T5B.3 nên chụp so số W8/W9 trước và sau.
- Seat của R51/R54 ở D0 (SPEC §11) vẫn chưa xác minh.
