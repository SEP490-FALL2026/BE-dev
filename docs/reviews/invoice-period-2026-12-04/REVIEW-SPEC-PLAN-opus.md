# Review độc lập SPEC 1.0 + PLAN 1.0 — Hóa đơn từng kỳ (Opus, 04/12/2026)

> **Skill đã đọc/dùng (đọc đủ `SKILL.md` trong lượt này):** `agent-skills:code-review-and-quality` (nhãn mức Critical/Important/Minor, thứ tự theo đòn bẩy),
> `agent-skills:spec-driven-development` (phần review: giả định, phạm vi, tiêu chí đo được, câu hỏi mở), `agent-skills:planning-and-task-breakdown` (lane, phụ thuộc,
> chồng file, cỡ task, checkpoint), `superpowers:verification-before-completion` (mọi khẳng định dưới đây có `file:line` tôi tự mở trên `origin/dev` `a179d5670` trong lượt này;
> chưa mở ⟹ ghi **chưa xác minh**). Skill repo đọc thêm: `.claude/skills/create-migration`, `.claude/skills/be-quick-check`; luật `docs/rules/database-business.md`, `scripts/arch/tiers.cjs`.
> Chỉ đọc: không sửa SPEC/PLAN/code, không chạy test, không commit.

## 1. Kết luận

**GIAO SAU KHI SỬA** — 1 Critical, 11 Important, 13 Minor.

- **L2, L3, L4** giao được sau khi sửa phần của chúng trong SPEC/PLAN (R-2, R-3, R-8, R-9, R-10, R-12; chủ yếu là thêm file sở hữu + vài câu hành vi) — ~1 giờ điều phối.
- **L1** giao sau R-3, R-4, R-6, R-7, R-11 (tách lane hoặc cắt phạm vi).
- **L5 KHÔNG giao như đang viết**: đường seed (HĐ-3 `sweepNow`, `LocalDemoSubscriptionApi` qua `catalog.module.ts`) không nạp được vào đồ thị lệnh seed (R-1), và bộ dữ liệu chọn sai (R-5). Cần thiết kế lại mục S7/T5.x trước.

Phần thiết kế lõi (một luật phủ kỳ cho cờ + tác vụ, tác vụ không lưu người nhận, đóng/mở lại trong transaction nộp/trả, `ON CONFLICT DO NOTHING` + eventKey) **đúng hướng** và khớp DECISIONS; các tham chiếu code rủi ro SPEC dựa vào đều có thật (bảng §6).

## 2. Bảng phát hiện

| Mã | Mức | Mục | Phát hiện (căn cứ đã mở) | Sửa đề xuất |
| --- | --- | --- | --- | --- |
| **R-1** | **Critical** | SPEC S7, PLAN HĐ-3, T5.1–T5.3, file sở hữu L5 | Đồ thị lệnh seed là `SeedCliModule` (`src/modules/installation/seed/seed-cli.module.ts:24-38`: chỉ Database, Organization, Audit, Finance + các `*LocalSeedFacadeModule`). Gate bắt buộc đồ thị seed **không có controller, không `NotificationsModule`** (`test/gates/module-graph.gate-spec.ts:823-846`). (a) `RequestsInvoiceTaskApi.sweepNow()` nằm trong `RequestsModule`, mà module này import `NotificationsModule` và `CatalogModule` (`requests.module.ts:311,314`) ⟹ không thể đưa vào đồ thị seed. (b) `LocalDemoSubscriptionApi` export từ `catalog.module.ts` — `CatalogModule` có controller (`catalog.module.ts:153`) ⟹ `DemoAccountsApi.backdateSubscription` không resolve được trong `SeedCliModule`. Tiền lệ đúng: `LocalDemoStockIdleTaskApi` trong `BudgetsLocalSeedFacadeModule` (chỉ `DatabaseModule`, ghi repo, **không gửi thông báo** — `budgets-local-seed-facade.module.ts:11-17`, `local-demo-stock-idle-task.api.ts:8-12` ghi rõ "the tasks are opened by the hourly pass of the API, which a seed cannot wait for"); `LocalDemoPlacementApi` trong `OrganizationLocalSeedFacadeModule`. Lỗi chỉ lộ ở T5.3 (06/12, trên đường găng). | Viết lại S7/HĐ-3: (1) `CatalogLocalSeedFacadeModule` mới (`imports: [DatabaseModule]`, provider repo lùi ngày + `LocalDemoSubscriptionApi`), thêm vào `SeedCliModule.imports`, `seed.command.ts` không cần đổi nếu gọi qua `DemoAccountsApi`; thêm `'CatalogLocalSeedFacadeModule: LocalDemoSubscriptionApi'` vào allowlist + danh sách "không được mount ở API/worker" + khối "seed graph only" của `module-graph.gate-spec.ts`. (2) Bỏ `sweepNow` khỏi seed: L1 thêm `LocalDemoInvoiceTaskApi.open(organizationId, { subjectKind, subjectId, paymentDate, dueOn })` vào `RequestsLocalSeedFacadeModule` (chỉ `InvoiceTaskRepo.insertIfNone`, không thông báo, như stock idle); seed mở tác vụ cho các kỳ đã lùi ngày **rồi** nộp/trả hóa đơn qua HTTP ⟹ đóng/mở lại đi qua `afterInvoiceChanged` thật trong API (audit `CLOSED`/`REOPENED` thật, đúng AC-7.1). Khóa `paymentDate`/`dueOn` seed truyền phải trùng đúng lưới `subscriptionPaymentPeriods` + `invoiceDueDate` (nếu lệch, lượt quét giờ sẽ tạo tác vụ thứ hai) — test bằng chính hàm thuần. Thông báo mở/quá hạn do lượt quét API gửi sau (R-17). Ghi các file mới vào sở hữu L1/L5 (`requests-local-seed-facade.module.ts`, `seed-cli.module.ts`, `module-graph.gate-spec.ts`, `seed.command.ts`, `seed-run.ts`). |
| R-2 | Important | SPEC S6 K-1, PLAN T4.1, "test cũ" | Chặn K1 + `referenceCommitmentMonths 12` ở `POST /plans` làm hỏng **harness tích hợp** tạo gói K1 năm qua API: `test/support/request-ticket-harness.ts:178-181` (`paidPlan(..., 'K1', { referenceCommitmentMonths: 12 })` ⟹ `declarePlan` HTTP, `test/support/builders/catalog.builder.ts:96`). Harness dùng bởi **18** spec tích hợp (vd. `request-single-characterization`, `request-ticket-submit`, `spend-batch-*`, `cross-check-*`, `decision-analysis-ticket`). Coder không chạy integration trên máy (LUẬT CỨNG 5) ⟹ chỉ đỏ trên CI, file nằm ngoài sở hữu L4. Q-5 = A (K1 năm cũ chạy tiếp) nên các ca K1 năm trong test phải **giữ**. | Thêm vào sở hữu L4: `test/support/request-ticket-harness.ts` (tạo gói K1 năm bằng SQL như `test/integration/budgets/k1-annual-allocation.integration-spec.ts:50` — dữ liệu "lịch sử") + `request-single-characterization.integration-spec.ts` nếu cần. Ghi D-n. Kèm test mới: `POST /plans` K1+12 ⟹ 422. |
| R-3 | Important | PLAN "File sở hữu", HĐ | Gate/test-support bắt buộc nhưng **không lane nào sở hữu**: (a) `test/gates/architecture-boundaries.gate-spec.ts:31` `PRISMA_MODEL_OWNER` — mọi model phải có chủ (`:661-665`; tiền lệ `StockIdleTask: 'budgets'` `:174`) ⟹ L1 (`InvoiceTask`) **và** L3 (`SubscriptionLinePrice`) cùng sửa một file. (b) `test/support/openapi-example-manifest-redesign.ts:2-23` + `openapi-example-route-codes-*.ts`/`-messages-*.ts` (dùng bởi `test/gates/user-messages.gate-spec.ts`, `test/http/platform/openapi-response-examples.http-spec.ts`) ⟹ L1 (2 route mới, `INVOICE_TASK.NOT_FOUND`, `INVOICE_TASK.LISTED/FETCHED`), L4 (`PLAN.K1_ANNUAL_NOT_OFFERED` trên route plan — `openapi-example-route-codes-catalog.ts:145,187` đang liệt kê mã plan; `policyDocumentGet`). (c) `module-graph.gate-spec.ts` (R-1). `pnpm test:gates` nằm trong be-quick-check nên coder sẽ chạm file ngoài phần mình. | Thêm vào bảng sở hữu: L1 `openapi-example-*-invoice-task.ts` (mới) + một dòng manifest; L4 `openapi-example-route-codes-catalog.ts`, `…-policies.ts`; `architecture-boundaries.gate-spec.ts`: L3 thêm dòng của mình, L1 thêm sau khi rebase (ghi vào HĐ như HĐ-6). `LINE_ALREADY_INVOICED` đã có ở `openapi-example-route-codes-purchase-invoice.ts:24,50,78` ⟹ L2 không cần sửa. |
| R-4 | Important | PLAN T1.4, sở hữu L1 | Controller của `requests` đặt ở `RequestsHttpModule` (`requests-http.module.ts`, chú thích `requests.module.ts:226-227`: "so the API mounts them without pulling controllers into worker/CLI graphs"; gate "no controllers" cho worker `module-graph.gate-spec.ts:476-480`). PLAN ghi "`requests.module.ts` (provider + controller)". | Đổi T1.4: controller ⟹ `requests-http.module.ts` (thêm vào sở hữu L1); `requests.module.ts` chỉ provider/job/export. |
| R-5 | Important | SPEC S7 bước 1–4, AC-7.1 | Dữ liệu seed chọn sai/giòn: (a) **R39** đã có hóa đơn `W8-INV-09` `CONFIRMED` tháng D0 (`fixture/shared-demo-v5/documents.ts:138`, README `:208` "kỳ dịch vụ là tháng hiện hành") ⟹ kỳ cấp ngày D0 đã `COVERED`, không có tác vụ mở. (b) **R54** là nguồn đổi gói của R55 (`requests-extra.ts:101-105`, `:214`) ⟹ seat K1 có thể không còn giữ ⟹ không có kỳ (**chưa xác minh** trạng thái seat sau đổi). ⟹ "trong hạn ≥ 3" nhiều khả năng chỉ còn Figma (+ R51 nếu cấp D0, **chưa xác minh**). (c) Mọi hóa đơn W8/W9 nêu **tháng của D0** (`demo-documents.steps.ts:159`); kỳ "D0+20−1 tháng" rơi vào **tháng của D0** khi ngày(D0) ≥ ~11 ⟹ Jira (`W8-INV-02` CONFIRMED), Canva/Adobe/Figma (SUBMITTED) tự `COVERED` ⟹ bộ số đổi theo ngày chạy (trái luật seed "reseed luôn chạy, ngày tương đối"). (d) D0 tháng 1: gói tháng có `startDate = ${year}-01-01` (`catalog.steps.ts:310-319`) ⟹ kỳ tháng 12 năm trước bị cắt. (e) Hai hóa đơn kỳ tháng 10 mới (Canva, Jira) `SUBMITTED` làm đổi các số đếm hóa đơn mà README/`seed-rerun` đang khóa. | Chọn lại: thuê bao không có hóa đơn W8/W9 hoặc lùi ngày sao cho cả hai kỳ luôn khác tháng D0 (tính từ đầu tháng, không từ D0); K1 trong hạn = Request K1 cấp D0 **chưa** có hóa đơn (R51 — kiểm ngày cấp); test step với D0 = 07/12, 15/12, 31/01. AC-7.1 viết theo tập cụ thể (khóa `subject + paymentDate`) chứ không "≥". Cập nhật README seed + số trong `seed-rerun`. |
| R-6 | Important | SPEC T-2, T-3, S1.3 `dueDate`, T1.3 | `missing()` lấy ngày nghỉ chỉ tới **hôm nay** (`purchase-invoice-missing-periods-query.service.ts:113-114`). Cờ không sai vì chỉ hỏi "đã quá hạn chưa", nhưng tác vụ **lưu `due_on` lúc mở** (ngày thanh toán) ⟹ ngày nghỉ rơi vào 5 ngày LV sau hôm nay (Tết, lễ) bị bỏ ⟹ hạn sai vĩnh viễn. T-3 (kỳ kế / 95 ngày) còn xa hơn. Lô K4 cùng vấn đề. | HĐ-1: `dueDate` tính với `getNonWorkingDates(earliest, max(dueCandidate) + 30 ngày)`; nêu rõ trong S1.3 và test (ngày nghỉ sau hôm nay đẩy hạn). |
| R-7 | Important | SPEC T-7, S2.1 `NOT_OWED`, P-9 | Tác vụ chỉ đóng `ENDED` khi `endsOn < paymentDate` (thuê bao) / `lastDay < paymentDate` (K1). Khóa tác vụ là `paymentDate`; nếu IT sửa `renewalDate`/`startDate`/chu kỳ, hoặc thuê bao không tự gia hạn đã qua `endDate` (lưới dừng ở `stopsAt`, `missing-periods.policy.ts:107,113`), khóa cũ **không còn trên lưới** nhưng vẫn `UNPAID` ⟹ tác vụ mở/quá hạn mãi, IT không đóng tay được (P-9). | `periodStates`: `NOT_OWED` khi `paymentDate` không thuộc lưới hiện hành của thuê bao (tính bằng `subscriptionPaymentPeriods` với `notBefore = startDate`, `until = paymentDate`) hoặc `paymentDate < startDate` hoặc `≥ stopsAt`; tương tự lô bị xóa/không thấy ⟹ `NOT_OWED`. Thêm ca vào bảng test T1.3/T2.1. |
| R-8 | Important | SPEC S4.2 (I-2), §10 Q-6, rủi ro demo | Hóa đơn W8/W9 của seed nêu tháng D0 trong khi mốc trả ở **sau** hôm nay (Zoom `renewalInDays 5`, còn lại 20 — `fixture/shared-demo-v5/catalog.ts:77-96`). Hôm nay `billingDay = serviceMonth` (`purchase-invoice-pool-expectation.service.ts:226`) = ngày 1, trước `ledgerOpenedOn` của dòng seed ⟹ `seatsOnDays` có thể trống ⟹ rơi về `period.purchasedQuantity` (`:236`). `billingDayOf` mới đọc sổ ở **ngày tương lai** (12/12, 27/12) ⟹ số kỳ vọng có thể đổi ⟹ rủi ro vỡ "hai hóa đơn một chạm" W9-INV-11/12 và phiếu lệch cố ý W9-INV-13 (README `:208`). (Hành vi `seatsOnDays` cho ngày tương lai/ trước khi mở sổ: **chưa xác minh**.) Ngoài ra DECISIONS I-2 nói rõ "**kỳ tháng** K2" — Q-6 = A là mở rộng ngoài quyết định. | L3: test hồi quy đúng hình seed (tháng D0, mốc sau hôm nay, sổ mở D0) và assert số kỳ vọng W9-INV-11/12/13 không đổi; định nghĩa `billingDay > hôm nay` (đọc sổ hôm nay hay dùng mốc); Q-6 mặc định **B (chỉ tháng)** theo chữ DECISIONS, hỏi Owner nếu muốn A. |
| R-9 | Important | PLAN sở hữu L2/L3/L1, LUẬT CỨNG 4 | `max-lines` 500 dòng code (`eslint.config.mjs:54`) và LUẬT CỨNG 4 cấm suppression. Ước dòng code (bỏ trống/comment) trên `origin/dev`: `catalog/subscription/subscription.repo.ts` ≈486 (L2 thêm chọn dòng + đọc thuê bao theo id cho `periodStates`), `purchase-invoice-plan.service.ts` ≈475 (L2), `requests.module.ts` ≈461 (L1 ~+20), `shared-pool-line-facts.service.ts` ≈463 (L3), `purchase-invoice.repo.ts` ≈445 (L2 + `openLotInvoices`). | Cho phép trước file mới trong sở hữu: L2 `catalog/subscription/subscription-paid-term.repo.ts`, `requests/purchase-invoice/purchase-invoice-coverage.repo.ts`; L3 `shared-pool-line/line-month-price.ts` (hàm thuần). Ghi vào PLAN để coder không phải dừng/ghi D-n giữa đêm. |
| R-10 | Important | SPEC S6 K-3, sở hữu L4 | Chữ "1 to 9"/"1–9" về K1 nằm ở ≥ 12 chỗ ngoài sở hữu L4 — mô tả OpenAPI và thông báo lỗi: `access-request.errors.ts:111`, `access-request.dto.ts:23,29`, `request-drafts.controller.ts:189`, `proposals.controller.ts:216`, `renewal-request.dto.ts:18`, `renewal-requests.controller.ts:54`, `access-requests.controller.ts:94`, `spend-submission.controller.ts:295`, `assessment-term-fit.service.ts:20`, `assessment.errors.ts:63`, `requests/README.md:182,223`, chú thích `term-limit.ts:55`. Đổi hằng số mà để chữ cũ ⟹ tài liệu API sai (luật "mô tả API kỹ"). Test tích hợp assert `maxMonths: 9`: `access-request-new-software`, `proposal-case-b`, `request-amount-term` (`.integration-spec.ts`). | Thêm danh sách trên + 3 spec tích hợp vào sở hữu L4 (chỉ sửa chữ/kỳ vọng); `pnpm openapi:export` sẽ đổi nhiều operation — ghi trong PROGRESS-L4. |
| R-11 | Important | PLAN bảng lane, đường găng, hạn | L1 18,5 giờ cho **một** chat coder, hạn code 05/12, sau đó còn rebase, T1.10, CI, merge rồi mới tới L5 T5.3 (06/12, cùng ngày tool-vendor làm lại seed). Không thực tế qua một đêm. Hai ô dashboard (`invoiceTasksOpen/Overdue`) và quyền đọc Finance/Super Admin **không có trong DECISIONS** (Owner chỉ yêu cầu "thông báo + cờ hiện có giữ"). | Tách L1 ⟹ **L1a** (T1.1–T1.6, T1.10; sở hữu `requests.module.ts`, repo, sweep, reconcile, job, submission/confirmation, license-lot) và **L1b** (T1.7–T1.9; sở hữu `requests-http.module.ts`, controller/query/dto, notifications, audit catalog, dashboards, openapi-example) — HĐ giữa hai bên: `InvoiceTaskRepo` + `InvoiceTaskRecipientService` (L1a cấp chữ ký trước, L1b test bằng fake). Hoặc cắt T1.9 xuống "sau demo". |
| R-12 | Important | SPEC S4.1 "facade chưa xác minh", sở hữu L2/L3 | `SharedPoolLineFactsService` đọc dòng qua `SubscriptionPeriodApi.linesOfSubscriptions` (`shared-pool-line-facts.service.ts:355`) — file facade này thuộc **L2** (`subscription-period.api.ts`) ⟹ nếu L3 thêm `pricesOfMonth` vào đó là chồng file. Nhưng service **đã tiêm `SeatLedgerApi`** (`:4`, `:315`), file mà L3 sở hữu (`catalog/public/seat-ledger.api.ts`). `evaluateSingleLine` là hàm module thuần (`:188-193`), giá phải truyền vào input. | Chốt: `SeatLedgerApi.pricesOfMonth(lineIds, month, tx?)`; giá theo tháng nạp trước rồi truyền vào `PeriodCostInput`. Xóa mục "chưa xác minh" tương ứng. |
| R-13 | Minor | SPEC S2.4, §11 | `CatalogApi.findPlanSeatTargets` **đã** trả `referenceCommitmentMonths` (`catalog/public/catalog.types.ts:43`, `seat-target.service.ts:29,113`; hàm dùng ở `missing-periods-query.service.ts:134`). Lưu ý có hàm cùng tên ở `CatalogPricingApi` **không** có trường này (`plan-reference-price.repo.ts:86-108`). | Đóng mục chưa xác minh; bỏ "type trong `catalog/public/*.types.ts`" khỏi sở hữu L2. |
| R-14 | Minor | SPEC §0, S5, Q-2 | Định dạng hiện có là `markdown`/`html` (`policy-reading.dto.ts:30`), không phải `md`. `POLICY.DOCUMENT_DOWNLOADED` chỉ nằm trong mô tả 200 (`policy-reading.controller.ts:112`) — đúng kiểu **mã message thành công** của repo (cạnh `POLICY.VERSIONS_FETCHED`), không phải hành động audit. | Sửa chữ SPEC; khi hỏi Q-2 nói rõ hôm nay không có audit cho mọi định dạng. |
| R-15 | Minor | SPEC S4.3 (I-3) | `totals` là map theo tiền tệ (`budget-table-view.service.ts:78-79`), không có `totals.spent` đơn. Dòng đối chiếu là số bù nên AC-4.3 "đẳng thức đúng" luôn đúng (tautology). | Công thức dùng `totals[cycle.currency].spent`; nhiều tiền tệ ⟹ null; nói rõ cho phép âm; AC thay bằng test số cho **từng** thành phần (gói năm vắt năm ⟹ dương; Finance ký khác năm ⟹ âm). |
| R-16 | Minor | SPEC header, PLAN Global | Mốc L1 `20261227000100` < L3 `…000200` nhưng merge L3 trước L1 ⟹ trên DB dev đã deploy, migration cũ hơn áp sau. Gate thứ tự chỉ so với `merged-migrations.txt` (cuối: `20261216000000`) nên không đỏ, nhưng lệch thói quen DB-15. Tool-vendor `20261226*` nếu merge sau cũng vậy. | Đổi số theo thứ tự merge (L3 `…000100`, L1 `…000200`) hoặc ghi chấp nhận. Cân nhắc model mới ở file riêng (`prisma/models/requests-invoice-tasks.prisma`, tiền lệ `budgets-stock.prisma`). |
| R-17 | Minor | SPEC T-4, T-5, T-10 | Người nhận tính lúc đọc, nhưng thông báo `OPENED`/`OVERDUE` gửi một lần ⟹ IT mới (sau đổi phụ trách, hoặc sau khi Super Admin gán cho tác vụ `UNASSIGNED`) không bao giờ được báo. `notifyInApp` khử trùng **theo người nhận + eventKey** (`notifications.api.ts:47-55`, `in-app-notification.repo.ts:46` `skipDuplicates`). K1: `itAdminsActingFor` trả cả phụ trách lẫn người làm thay (`organization-read.api.ts:226-250`) — SPEC không nói chọn ai. | Mỗi lượt quét gửi `OPENED` (tác vụ mở) và `OVERDUE` (quá hạn) cho **người nhận hiện tại**, dựa vào khử trùng theo người nhận; ghi rõ. K1: phụ trách dùng được trước, rồi người làm thay. Seed (R-1) không gửi thông báo ⟹ lượt quét đầu sẽ gửi. |
| R-18 | Minor | SPEC S1.4 sweep (1) | `unpaidPeriods()` đọc ngoài transaction; nếu `POST /purchase-invoices` commit giữa lúc đọc và lúc `insertIfNone`, tác vụ mở cho kỳ đã có hóa đơn + gửi `OPENED` sai (lượt sau mới đóng). | Trong transaction mở: gọi lại `periodStates([key], tx)` trước `insertIfNone`. |
| R-19 | Minor | SPEC tổng | SPEC thêm luật **không có trong DECISIONS**: hai ô dashboard; Finance/Super Admin đọc mọi tác vụ; T-10 "bị trả lại ⟹ không thông báo mở"; Q-6 = A (mở rộng I-2); `POLICY.DOCUMENT_DOWNLOADED` cho cả md/html (Q-2). Hợp lý nhưng cần vào câu hỏi Owner/QĐ mới. | Thêm một dòng "điểm SPEC tự thêm" vào §10 cho Owner duyệt một lượt. |
| R-20 | Minor | SPEC §8 | DECISIONS (*Đối soát thành viên…*): "danh mục ghi rõ JetBrains cá nhân không làm K1" — SPEC không nhắc. | Thêm vào §8 (Docs) hoặc giao seed tool-vendor (danh mục). |
| R-21 | Minor | SPEC S2.2 | `endsOn` chỉ suy được khi thuê bao **có dòng**; `closeExpiredLines` trên thuê bao không dòng là no-op (`subscription-period.service.ts:342-343`) ⟹ F-4 còn nguyên cho thuê bao không dòng (K5/K3/header). Tác vụ chỉ K2 nên ít ảnh hưởng, nhưng cờ vẫn sinh. `REMOVED` hiện không có đường ghi nào (chỉ đọc). | Ghi giới hạn vào §9/D-1. |
| R-22 | Minor | PLAN đầu file | Skill Preflight cho coder liệt kê skill lập kế hoạch; theo bảng CLAUDE.md coder cần `superpowers:executing-plans` + `agent-skills:incremental-implementation` + `superpowers:test-driven-development` + `be-quick-check` + `superpowers:verification-before-completion`. | Sửa khối preflight trong prompt coder. |
| R-23 | Minor | PLAN HĐ-2 vs T1.5 | HĐ-2 ghi `afterInvoiceChanged(tx, row)`, T1.5 cho phép thêm `actor` ⟹ hai chữ ký. | Chốt `afterInvoiceChanged(tx, row, actor)` ngay trong HĐ-2. |
| R-24 | Minor | PLAN "chồng với tool-vendor" | "Thêm cuối danh sách" vẫn **xung đột văn bản** khi hai nhánh cùng chèn cuối `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `audit-action-catalog-core.types.ts`, `openapi-example-manifest-redesign.ts` (chỉ dễ giải). | Ghi: người merge giải xung đột kiểu "giữ cả hai"; coder không tự rebase lên nhánh tool-vendor. |
| R-25 | Minor | PLAN T5.1, T1.x test | Một số test "assert mã lỗi" chưa có mã: T5.1 "`days` ≤ 0 ⟹ ném", "`{ refused }`"; T3.1 "giá ≤ 0 ⟹ lỗi validation hiện có". Chạy lại seed: thuê bao đã lùi ngày sẽ bị `refused` — S7 chưa nói bước coi đó là `present`. | Nêu tên lỗi (`DemoSubscriptionNotBackdatableError`, `VALIDATION_ERROR`) và luật rerun: `createdAt` đã = hôm nay − `days` ⟹ `present`. |

## 3. Kiểm khớp DECISIONS (mục 1 của yêu cầu)

Đối chiếu từng mục DECISIONS phần hóa đơn kỳ (`DECISIONS.md:87-112`), Verify (`:121-129`), Đối soát/K1 (`:143-146`), Chính sách (`:148-153`), Review tiền (`:155-164`):

| DECISIONS | SPEC | Đánh giá |
| --- | --- | --- |
| P-1 (chỉ K2) + Verify mở rộng K1 tháng, K4 lô | T-1 | Khớp |
| P-2, P-16 (ngày thanh toán, ngày LV thứ 5, hằng số) | T-2 | Khớp (xem R-6 về ngày nghỉ) |
| P-3 (đã nộp, trả lại ⟹ mở lại, seat purchase không đóng, mọi dòng còn sống) | T-6, S2.1 | Khớp |
| P-4 (IT phụ trách hiện tại, chờ + báo Super Admin) | T-4, T-5 | Khớp (R-17 thông báo cho người mới) |
| P-5 (sửa F-4 trước demo, F-5 sau, kỳ đã tới giữ tác vụ) | T-7, S2.2, §9 | Khớp (R-21 giới hạn) |
| P-6 (bật lần đầu: kỳ đang cờ + kỳ mới) | T-9 | Khớp; lô ⟹ Q-1 |
| P-7 (mở + quá hạn) | T-10 | Khớp; thêm luật "trả lại không báo mở" (R-19) |
| P-8 (kỳ kế + 5 LV; năm 95 ngày; cả cờ) | T-3, S2.3 | Khớp |
| P-9 (không đóng tay) | T-8 | Khớp — nhưng cần R-7 để không kẹt tác vụ |
| P-10 (lùi ngày tạo 3–4 thuê bao, 2–3 mỗi trạng thái, file seed riêng) | S7 | Lệch nhẹ: 5 thuê bao; dữ liệu chọn sai (R-5); đường kỹ thuật không chạy (R-1) |
| P-11 (QĐ mới + SBF-19/20/BRD) | §8 | Khớp |
| P-12, P-14 (phần cờ), P-15/P-17/P-18 sau demo | S2.5, S2.6, §9 | Khớp |
| SBF-11a giữ, PP-3, bỏ nhánh sang SBF-07a | §0 (giữ code, gỡ sau demo) | Khớp với "trước demo = xóa khỏi seed, giữ code" (`DECISIONS.md:61`) |
| K1 bỏ gói năm; K1 1–12, không Dùng lâu dài; Dùng lâu dài K2/K5 giữ | S6 | Khớp (R-2, R-10) |
| K2 hóa đơn lần mua seat chỉ IT phụ trách thuê bao, bỏ người ghi khỏi nhắc | S3 | Khớp (`seat-purchase.policy.ts:141-157` đúng như SPEC tả) |
| K4 tác vụ mỗi lô, 5 ngày LV | T-1(c) | Khớp; "lô mới" ⟹ Q-1 |
| JetBrains cá nhân không làm K1 | — | **Thiếu** (R-20) |
| PDF chính sách, pdf-lib + fontkit, font mở, audit, OpenAPI+FE | S5 | Khớp (R-14) |
| I-1, I-2, I-3 trước demo; I-4/M-1 chỉ tài liệu | S4, §8 | Khớp; Q-6 mở rộng I-2 (R-8) |

Không thấy SPEC đặt luật **ngược** DECISIONS. Các luật SPEC **tự thêm** liệt kê ở R-19.

## 4. Kiểm 8 câu hỏi Owner (§10)

| Mã | DECISIONS đã trả lời? | Góp ý |
| --- | --- | --- |
| Q-1 lô K4 có sẵn | Chưa rõ: Verify ghi "**mỗi lô mới** một tác vụ" (`DECISIONS.md:127`) nghiêng B; P-6 (kỳ đang cờ) không áp cho lô (lô không có cờ — P-15 sau demo). | Giữ A (cửa sổ 12 tháng, không cần lưu "ngày bật"); nhắc Owner chữ "lô mới" để Owner xác nhận. Seed tạo lô ngay ngày seed nên A hay B cho cùng kết quả demo. |
| Q-2 audit tải chính sách | **Có** — Owner nói "cùng audit `POLICY.DOCUMENT_DOWNLOADED`" (`:151`). Tiền đề sai (hôm nay không có audit; chuỗi là mã message — R-14). | Chọn A, chỉ báo Owner là audit mới cho cả 3 định dạng. |
| Q-3 seat-tháng tính lại tháng cũ | Không. | A hợp lý: tính lại quý "a seat that already has its row keeps the price that row recorded, a seat with none takes the price of today" (`budget-review-snapshot.service.ts:82-85`) ⟹ ảnh hưởng nhỏ. |
| Q-4 95 ngày | **Gần như có** — P-8 "95 ngày như QĐ-115p" + "không tham số mới". | A đúng: tham số có sẵn `SEAT_PURCHASE_LATE_INVOICE_DAYS` (`parameter-definitions.policy.ts:318`, đọc như `seat-ledger.service.ts:421` có fallback 95). Đóng câu hỏi. |
| Q-5 K1 năm cũ | **Có** — "`QĐ-116ad`/`QĐ-116al` thành lịch sử" (`:123`). | A. Đóng câu hỏi; kèm R-2 (giữ test K1 năm qua SQL). |
| Q-6 I-2 chu kỳ nào | **Có, theo chữ:** "số kỳ vọng hóa đơn **kỳ tháng K2**" (`:160`). | Mặc định **B**; A chỉ khi Owner đồng ý (R-8). |
| Q-7 người nhận lô REQUEST | Không. | A đúng với code: lô `REQUEST` không có người phụ trách nộp (`subscription-link.service.ts:133-136`). |
| Q-8 K1 nhóm | Không. | A (hóa đơn theo Request, như cờ). |

## 5. Test cũ sẽ đổi hành vi (phải sửa **trong lane**, không phải nợ)

| Lane | Test | Vì sao |
| --- | --- | --- |
| L2 | `purchase-invoice-plan.service.spec.ts:183-186` ("F-9: … allows whole-period preview when `wholePeriodInvoiced` has no split lines") | P-12 đổi đúng ca này thành `LINE_ALREADY_INVOICED` (preview cũng chặn) |
| L2 | `purchase-invoice-missing-periods-query.service.spec.ts`, `…-missing-periods.policy.spec.ts` | fixture `PaymentScheduleFacts` thêm `endsOn`/`invoicedLater`; F-7 đổi hạn Figma-kiểu; F-2 hóa đơn mua seat không còn phủ |
| L2 | `purchase-invoice.repo.spec.ts`, `subscription.repo.spec.ts`, `subscription-period.service.spec.ts` | nếu assert hình `where`/`select` của `openServiceMonths`/`listPaidTerms` |
| L3 | `seat-purchase-invoice-due.service.spec.ts`, spec của `seat-purchase.policy` | bỏ người ghi khỏi người nhận |
| L3 | `purchase-invoice-pool-expectation*.spec.ts` (ca mốc ≠ ngày 1) | I-2 |
| L3 | `shared-pool-line-facts*.spec.ts` (`-ledger`, `-vacancy`, chính) | giá theo tháng |
| L4 | `term-limit.spec.ts:103`, `access-request.policy.spec.ts`, `request-ticket-precheck.service.spec.ts`, `request-facts.service.spec.ts:250` + 3 tích hợp `access-request-new-software`, `proposal-case-b`, `request-amount-term` | `maxMonths` 9 ⟹ 12 |
| L4 | `plan.service.spec.ts` (ca K1+12 nếu có), **18 spec tích hợp qua `request-ticket-harness.ts`** | K-1 (R-2) |
| L5 | `seed-rerun.integration-spec.ts`, `documents.spec`/README số hóa đơn theo trạng thái | thêm 4 hóa đơn kỳ tháng 10 (R-5e) |
| L1 | `purchase-invoice-submission.service.spec.ts`, `purchase-invoice-confirmation.service.spec.ts` | thêm phụ thuộc + lệnh gọi |

## 6. Tham chiếu SPEC đã tự kiểm (đúng)

`subscription-link.service.ts:159-185` (nhánh rỗng không xét `wholePeriodInvoiced`); `purchase-invoice.repo.ts:221-247` (`invoicedLinesForMonth` đã lọc `seatPurchaseId: null`), `:326-352` (`openServiceMonths` không lọc); `subscription-period.service.ts:114-129` (`recordedAt: row.createdAt`); `subscription.repo.ts:531-550` (`listPaidTerms`); `missing-periods.policy.ts:14,33-35,95-118`; `missing-periods-query.service.ts:92-152`; `renewal-outcome.service.ts:183-193` (hủy ⟹ `closeExpiredLines`, `closedOn = endDate ?? adjustment.end − 1 ?? today`); `pool-expectation.service.ts:216-238` (`billingDay`); `seat-month.repo.ts:241-263` (`yearTotals`); `budget-table-view.service.ts:69-130`; `term-limit.ts:39,58-63,70-71`; `policy-reading.controller.ts:102-150`; `stock-idle-task-opening.service.ts:57-67,80-101`; migration `20261224000400_budget_lite_stock_idle_tasks`; `PurchaseInvoiceConfirmOverdueJob` đăng ký `requests.module.ts:269`; `notifications.types.ts:152`, `inbox.policy.ts:167`, `notification-target.policy.ts:136`, `notification-texts-subscription.types.ts:290`; `dashboards/it-admin/*` (`missingInvoicePeriods`); font `src/cli/seed/assets/fonts/NotoSans-Regular.ttf` + `OFL.txt`, `pdf-lib`/`@pdf-lib/fontkit` trong `dependencies` (`package.json:84,95`), `nest-cli.json` asset; các facade người nhận đều có (`catalog.api.ts:310`, `organization-read.api.ts:226`, `identity-access.api.ts:154,188`, `license-lot.api.ts:60,65`, `LicenseLotView` có `purpose/requestId/responsibleItAdminEmployeeId/purchasedOn`).
Luật tầng (`scripts/arch/tiers.cjs`): mọi cạnh mới hợp lệ — `requests`(5) → `catalog`/`organization`/`identity-access`/`notifications`/`audit`/`operating-parameters` (thấp hơn); `budgets`(5) → `catalog`(4); `licensing` → `catalog` (`SAME_TIER`); `dashboards`(8) → `requests`; `installation`(6) → `catalog`; `policies`(3) → `audit`(1). Không cần cạnh `SAME_TIER` mới.
Khóa/transaction: nộp khóa thuê bao (`subscription-link.service.ts:54-56`) và hóa đơn (`purchase-invoice-submission.service.ts:63-64`), trả lại khóa hóa đơn (`confirmation.service.ts:150-155`); `markReturned` là đường trả lại **duy nhất** (`purchase-invoice.repo.ts:411`) ⟹ hai điểm gọi HĐ-2 là đủ; cập nhật tác vụ có điều kiện trạng thái + lượt quét giờ làm lưới an toàn ⟹ chạy nhiều instance/chạy lại không tạo trùng (unique + `ON CONFLICT`, thông báo khử trùng theo eventKey).

## 7. Chồng file giữa lane (so cặp)

Sau khi áp R-1/R-3/R-4/R-12, file chung còn lại: `architecture-boundaries.gate-spec.ts` (L1, L3), `audit-action-catalog-core.types.ts` (L4, L5), `openapi-example-manifest-redesign.ts` (L1, có thể L4), `openapi.json` (mọi lane) — đều "thêm dòng", giải khi rebase theo thứ tự merge. Không cặp lane nào sửa cùng hàm. `subscription-period.api.ts` (L2) **không** còn bị L3 đụng nhờ R-12. Với tool-vendor: không file nào của 5 lane nằm trong `usage/**`, `devices/**`, `optimization/**`, `onboarding/**`, `licensing/provisioning/**`; `licensing/shared-pool/seat-purchase-invoice-due.service.ts` (L3) ngoài vùng cấm. Thứ tự merge L4 ⟹ L3 ⟹ L2 ⟹ L1 ⟹ L5 hợp lý (L2 trước L1 vì HĐ-1); lưu ý giữa lúc L4 merge và L2 merge, Request K1 năm (nếu có) lọt vào kỳ tháng — không có dữ liệu ở seed nên chấp nhận.

## 8. Rủi ro demo

1. Seed tác vụ không chạy (R-1) ⟹ màn "tác vụ nộp hóa đơn" trống ngày 07/12 nếu không sửa.
2. I-2 có thể đổi số kỳ vọng các hóa đơn W9 một chạm / phiếu lệch W9-INV-13 (R-8).
3. K-1 làm đỏ 18 spec tích hợp ⟹ chặn merge L4 (R-2).
4. P-12 không ảnh hưởng seed hiện có (mỗi thuê bao một hóa đơn tháng D0, `documents.ts:33-179`); P-14 không gắn cờ hóa đơn seed (tháng D0 trong thời hạn, `startDate` 01/01).
5. Lùi `created_at` đổi thứ tự `orderBy createdAt` ở vài truy vấn thuê bao (`subscription.repo.ts:341,369,451`) — mỗi gói seed một thuê bao nên không đổi kết quả (đọc tĩnh).
6. Sau seed, lượt quét giờ đầu sẽ gửi loạt `INVOICE_TASK_OVERDUE` vào hộp thư NV-ITA1/ITA2 — kịch bản demo nên biết trước.

## 9. Chưa xác minh

- `seatsOnDays` trả gì cho ngày trước `ledgerOpenedOn` và ngày tương lai (R-8).
- Seat K1 của R54 sau khi R55 đổi gói; ngày cấp R51 (R-5).
- Đường tạo gói qua `POST /applications` kèm `plan` có đi qua `PlanService.declare` (để K-1 không bị lách) — chưa mở.
- Tool-vendor SPEC 2.1 có sửa `dashboards/it-admin/*`, `demo-accounts.api.ts`, `seed-run.ts`, `seed-steps.ts`, `catalog.prisma` không (SPEC của họ chưa xong).
- Bảng `subscriptions` có trigger chặn sửa `created_at` không (lệnh lùi ngày L5).
- Gate bố cục `src/infrastructure/pdf/**` (`module-layout.gate-spec.ts`) — chưa mở.
- Không chạy test, không chạy seed; số dòng code ở R-9 là ước bằng lọc dòng trống/comment, không phải số của ESLint.

---

## Lượt 2 — SPEC 1.1 + PLAN 1.1 (04/12 khuya)

> Skill: như lượt 1 (`code-review-and-quality`, `spec-driven-development`, `planning-and-task-breakdown`, `verification-before-completion`). Gốc code vẫn `origin/dev` `a179d5670` (đã `git fetch`).
> Chỉ đọc. Mọi `file:line` dưới đây mở trong lượt này.

### V2.1 Kết luận

**0 Critical mới · 3 Important mới · 5 Minor mới.** 25/25 R-n của lượt 1 đã được xử lý đúng hướng; 3 điểm còn hở là hệ quả của việc tách lane (N-1, N-2) và của R-7 phần K1 (N-3).

| Lane | Giao được? |
| --- | --- |
| L2 | **Giao sau khi sửa N-2 + N-3** (sửa chữ SPEC/PLAN, ~10 phút) |
| L3 | **Giao được** |
| L4 | **Giao được** (N-7 chỉ là đường dẫn trong PLAN) |
| L5A | **Giao được** (nếu tách `purchase-invoice-flags.service.ts` thì áp N-2) |
| L1a | **Giao sau khi sửa N-1** (thứ tự push) |
| L1b | **Giao sau khi sửa N-1** |
| L5B | **Giao được** sau N-5, N-6 (chữ); chạy thật phụ thuộc L1b như PLAN |

### V2.2 Kiểm các chỗ sửa trọng yếu

| R | Kết quả | Căn cứ |
| --- | --- | --- |
| R-1 | **Đúng.** `RequestsLocalSeedFacadeModule` chỉ `imports: [DatabaseModule]` (`requests-local-seed-facade.module.ts:7-11`) — thêm `InvoiceTaskRepo` + `LocalDemoInvoiceTaskApi` không kéo controller/`NotificationsModule` vào đồ thị seed (gate `module-graph.gate-spec.ts:823-846`). `CatalogLocalSeedFacadeModule` theo đúng mẫu `OrganizationLocalSeedFacadeModule`; HĐ-9 phân dòng gate cho L1b/L5B. Khóa kỳ seed lấy từ `GET /purchase-invoices/missing-periods` — wire có `paymentDate`, `dueDate` (`purchase-invoice.mapper.ts:225-226`) ⟹ trùng khóa với lượt quét. | đã mở |
| R-5 | **Không giòn theo ngày chạy/ngày nghỉ.** `P2` ≈ D0−38…−41, `P3` ≈ D0−69…−72 ⟹ luôn khác tháng D0 (hóa đơn W8/W9 nêu tháng D0, `demo-documents.steps.ts:159`) và hạn ≤ ~D0−30 ⟹ luôn quá hạn dù có kỳ nghỉ dài; lùi 80 ngày > 72 (có `P3`) và < ~100 (không có `P4`). R39 bị loại đúng (`documents.ts:138`). R51/R54 còn **chưa xác minh** (SPEC đã ghi, T5B.3 kiểm). | đã tính |
| R-6 | **Đúng**, còn N-4 (cửa sổ cố định trong khi 95 ngày là tham số). | `parameter-definitions.policy.ts:318` |
| R-7 | **Đúng cho thuê bao.** `renewalDate` không tự trôi (chỉ đổi khi sửa thuê bao — `subscription.repo.ts:168`), nên luật "khóa ra khỏi lưới" không đóng nhầm tác vụ. **K1 còn hở ⟹ N-3.** | đã mở |
| R-8 | **Giữ được W9-INV-11/12/13.** `computeSeatsOnDays` trả `fallbackQuantity` trước `ledgerOpenedOn` và cộng mọi thay đổi `effectiveOn ≤ ngày đọc` (`seat-ledger.policy.ts:237-262`). Luật "ngày thanh toán đã tới mới đọc ngày đó": D0 = 07/12 ⟹ mốc 12/12, 27/12 ở tương lai ⟹ luật cũ; D0 = 15/12, 28/12 ⟹ đọc 04/12 / 02/12 thay vì 01/12 — cùng số khi không có thay đổi sổ giữa hai ngày (seed v5 không mua ghế lẻ, README `:208`). Phụ thuộc còn lại: `seats.ts` của tool-vendor (SPEC §11 đã ghi). | đã mở |
| R-12 | `pricesOfMonth` **chưa có** — L3 phải thêm ở cả 3 tầng, đều thuộc L3: `SeatLedgerApi` (`seat-ledger.api.ts:133-137`, ủy quyền `SeatLedgerService`) ⟹ `SeatLedgerService` đã tiêm `SubscriptionLineRepo` (`seat-ledger.service.ts:47-48`) ⟹ `subscription-line.repo.ts`. Kích cỡ ổn (≈221/390/345 dòng code). | đã mở |
| R-2, R-3, R-4, R-9…R-11, R-13…R-25 | Đã áp đúng như bảng cuối PLAN; không thấy lệch. | đọc SPEC/PLAN 1.1 |

### V2.3 Lane, chồng file, thứ tự merge, migration

So từng cặp file sở hữu của 7 lane. File chung chỉ còn những file đã ghi trình tự: `architecture-boundaries.gate-spec.ts` (L3 ⟹ L1a, HĐ-6), `module-graph.gate-spec.ts` (L1b ⟹ L5B, HĐ-9), `requests.module.ts` (L1a ⟹ L1b T1b.6), `requests/README.md` (L4 ⟹ L1a), `openapi.json` (mọi lane). Còn **một chỗ chưa ghi**: N-2.
Thứ tự merge L4 ⟹ L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L5B hợp lý: HĐ-1 (L2 trước L1a), HĐ-8 (L1a trước L1b), HĐ-3 (L1b trước L5B). Mốc migration theo thứ tự merge (L3 `…000100`, L1a `…000200`), model ở file riêng, L3 không FK nên không chạm `catalog.prisma` — đúng.

### V2.4 Lệch DECISIONS

Không thấy lệch: Q-2 = B (S5 không audit, bỏ câu trong mô tả), Q-6 = A (S4.2 mọi chu kỳ), giữ 2 ô dashboard + Finance/Super Admin đọc + "trả lại không báo mở" (T-10, T-11, S1.5), Q-1/Q-3/Q-4/Q-5/Q-7/Q-8, Q-9 = `partial` (khớp "sửa lại toàn bộ seed sau"), R-20 ở §8 — khớp `DECISIONS.md:166-176,192-196`.

### V2.5 Phát hiện mới

| Mã | Mức | Mục | Phát hiện | Sửa đề xuất |
| --- | --- | --- | --- | --- |
| N-1 | Important | PLAN HĐ-8, T1b.1/T1b.2/T1b.4 | L1b tách nhánh từ commit T1a.1 (chỉ model, migration, repo, types), nhưng: T1b.1 `afterInvoiceChanged` cần port `InvoicePeriodSource` (file `invoice-period-source.port.ts`, tạo ở **T1a.5**) và `nextState` (**T1a.2**); T1b.2 cần `InvoiceTaskRecipientService.subjectsOf` (**T1a.3**); T1b.4 cần `InvoiceTaskRepo.countsForSubjects` — có trong SPEC S1.4 nhưng **không** có trong Produces của T1a.1. L1b không được tạo file của L1a ⟹ kẹt hoặc tạo trùng (xung đột khi rebase). | HĐ-8 = commit "T1a.1 + T1a.2 + T1a.3 + port (chỉ interface + DI token)" push trong ~4 h (đổi thứ tự: port trước T1a.4); thêm `countsForSubjects` vào Produces T1a.1. Đường găng không đổi (L1b vẫn xong trước L1a T1a.7). |
| N-2 | Important | PLAN sở hữu L2 (và L5A) | `purchase-invoice-coverage.repo.ts` (L2, mới) là provider mới của `RequestsModule` ⟹ phải sửa `requests.module.ts` (sở hữu L1a). L2 merge trước L1a. Tương tự `purchase-invoice-flags.service.ts` (L5A, nếu tách). | Thêm `requests.module.ts` (chỉ một dòng provider, thêm cuối) vào sở hữu L2 và L5A; ghi trình tự L2 ⟹ L5A ⟹ L1a (rebase) như HĐ-6. Hoặc để coverage là hàm của `PurchaseInvoiceRepo` khi không vượt trần. |
| N-3 | Important | SPEC S2.1 `NOT_OWED` cho Request K1, T-7 | Kỳ K1 trả **ngày cấp mỗi tháng** (`requestPaymentPeriods`), `lastDay` chỉ suy được từ seat **còn giữ** (`listHeldSeatsOfRequests`, `missing-periods-query.service.ts:140-151`). Khi seat bị thu hồi **sau** ngày thanh toán, Request rơi khỏi tập "đang chạy" và `lastDay` không đọc được ⟹ "Request không còn / không thuộc lưới hiện hành" dễ bị hiểu là `NOT_OWED` ⟹ đóng `ENDED` một kỳ **vẫn phải trả**. Seed R54 (tác vụ thu hồi `PLAN_SWITCH` đang mở) chạm đúng ca này nếu demo thực thi thu hồi. | Viết rõ: K1 `NOT_OWED` **chỉ** khi Request bị xóa/không tồn tại, hoặc `lastDay` **đọc được** và `< paymentDate`; seat không còn giữ (không đọc được `lastDay`) ⟹ chỉ xét `COVERED`/`UNPAID`. Thêm ca test vào T2.4. |
| N-4 | Minor | SPEC T-2, PLAN Global | Cửa sổ ngày nghỉ cố định `addDays(addMonths(today, 3), 40)`, trong khi 95 ngày là **tham số** `SEAT_PURCHASE_LATE_INVOICE_DAYS` (`parameter-definitions.policy.ts:318`) ⟹ nếu Super Admin đặt > ~130 ngày, hạn gói năm *hãng xuất hóa đơn sau* thiếu ngày nghỉ. | Cửa sổ = `addDays(today, max(param, 92) + 40)`. |
| N-5 | Minor | SPEC S7.2–S7.3, T5B.2 | Lượt quét giờ của API có thể chạy **giữa** lúc seed lùi ngày và lúc gọi `LocalDemoInvoiceTaskApi.open` ⟹ tác vụ đã có, `open` trả `false`. SPEC chưa nói bước xử lý `false` thế nào. | Ghi: `false` = đã có (do lượt quét), đi tiếp nộp/trả; không `conflict`. |
| N-6 | Minor | SPEC S7.2 gạch cuối | Ghi "tác vụ seed mở rồi bị trả sẽ nhận `OPENED`" — Adobe `P3`, Canva `P2` đều **quá hạn** ⟹ theo T-10 nhận `INVOICE_TASK_OVERDUE`, không phải `OPENED`. | Sửa chữ cho khớp T-10. |
| N-7 | Minor | PLAN sở hữu L4 | Đường dẫn sai: `access-requests.controller.ts` ở `src/modules/requests/request-submission/`, `request-drafts.controller.ts` ở `src/modules/requests/draft/` (grep lượt 1), không phải `access-request/`, `request-draft/`. PLAN đã dặn "theo grep" nên không chặn. | Sửa đường dẫn. |
| N-8 | Minor | Migration với tool-vendor | Nếu `20261226*` của tool-vendor merge **sau** `20261227*` của gói này, DB dev đã deploy sẽ áp migration tên nhỏ hơn sau migration tên lớn (gate không đỏ vì `merged-migrations.txt` cuối là `20261216000000`). | Điều phối merge migration tool-vendor trước, hoặc đổi mốc tool-vendor > `20261227000200`. |

### V2.6 Chưa xác minh (thêm vào §9)

- Seat R51/R54 còn giữ ở D0 sau seed; `seats.ts` của tool-vendor có thay đổi sổ Zoom/GitHub/Google Workspace (ảnh hưởng hồi quy R-8).
- Ngày `ledgerOpenedOn` thực tế của dòng thuê bao seed (01/01 hay D0) — kết luận R-8 đúng cho cả hai, miễn không có thay đổi sổ giữa ngày 1 và ngày thanh toán.
- Không chạy test, không chạy seed.

---

## Review prompt — `PROMPT-CHAT-A-neon1.md`, `PROMPT-CHAT-B-neon2.md`, `PROMPT-CHAT-C-codex.md` (SPEC/PLAN 1.2 trên đĩa, 04/12 khuya)

> Skill: như các lượt trên. Chỉ đọc. Gốc code `origin/dev` `a179d5670`.

### P.1 Kết luận

**0 Critical · 3 Important · 5 Minor.** Ba prompt giao được **sau khi sửa** các mục dưới (chủ yếu thêm vài câu; PR-2 sửa thêm SPEC S4.1).

| Prompt | Giao? | Phải sửa trước |
| --- | --- | --- |
| CHAT-A (L2 → L5A → L5B) | Sau khi sửa | PR-3 (nên thêm PR-6, PR-7) |
| CHAT-B (L1a → L1b) | Sau khi sửa | PR-1, PR-3 |
| CHAT-C (L3 → L4) | Sau khi sửa | PR-2 (+ SPEC S4.1), PR-3 (nên thêm PR-5) |

### P.2 Đã kiểm, đúng

- **Đường dẫn:** repo BE `D:/FPT/FALL2026/Code/BE-dev-software-license-management` có (remote `SEP490-FALL2026/BE-dev`); `D:/FPT/FALL2026/NOTE MD/` có, `logs-*.txt` đúng tiền lệ (memory *where to write*); 4 `SKILL.md` plugin tồn tại đúng đường dẫn; `.claude/skills/{be-quick-check,create-migration}` có trên `dev`; thư mục `invoice-*` và nhánh `*invoice-period*` chưa tồn tại (không đụng). `ci.yml` có `workflow_dispatch` (`.github/workflows/ci.yml:54`) ⟹ `gh workflow run ci.yml --ref` chạy được; `.env` nằm trong `.gitignore` (`:46`) ⟹ `git check-ignore .env` sẽ trả `.env`.
- **Lệnh worktree** chạy được trong Git Bash và PowerShell (`git -C … worktree add -b <nhánh> <dir> <gốc>`); L1b tách từ sha HĐ-8 trong cùng kho object, `git rebase --onto origin/dev <sha HĐ-8>` đúng cả khi L1a được squash-merge.
- **LUẬT CỨNG** đủ 10 ý anh yêu cầu, chép giống nhau ở 3 prompt; 4 điều kiện dừng rõ.
- **Thứ tự merge** L3 → L2 → L5A → L1a → L1b → L4 → L5B và mốc migration (L3 `…000100`, L1a `…000200`, tool-vendor `20261228*` cấm) **khớp** ở 3 prompt và PLAN 1.2 (`PLAN.md:24,55`). Sở hữu `requests.module.ts` (L2/L5A một dòng — HĐ-10, L1a chính, L1b T1b.6), `requests/README.md` (L1a một dòng, L4 hai dòng 1–9), hai gate (HĐ-6, HĐ-9) — khớp PLAN, không cặp prompt nào giao cùng một dòng cho hai lane.
- **HĐ:** chữ ký HĐ-1 ở CHAT-A và port ở CHAT-B giống hệt; `HD1-READY sha=` (A, sau T2.1), `HD8 sha=` (B, sau T1a.3, gồm port + `countsForSubjects`), HĐ-3 `LocalDemoInvoiceTaskApi.open` giống nhau ở A và B; việc làm trong lúc chờ có ghi (A: rà ca D0; B: T1a.7; C: rebase thử).
- **N-1…N-8** đã vào prompt (N-3 ca R54 ở AC T2.4; N-5 `false` = đi tiếp; N-7 đường dẫn L4 đúng ở CHAT-C T4.1).

### P.3 Câu 4 — `AuditApi.record` có bắt `INVOICE_TASK.*` phải có trong danh mục khi typecheck?

**Không khi typecheck, có khi `pnpm test:gates`.** `AuditApi.record(tx, event: AuditEventInput)` (`audit/public/audit.api.ts:42`) với `AuditEventInput<Action extends string = string>` (`audit/public/audit.types.ts:44-51`) ⟹ chuỗi bất kỳ qua typecheck. Nhưng gate `test/gates/audit-action-catalog.gate-spec.ts` (trong `test:gates`, bước 5 của be-quick-check) có: rule 1 "registers every written … audit action in AUDIT_ACTION_CATALOG" (`:736`), rule 2 "no stale catalog entry without a writer" (`:740`), rule 6 "accounts for every function with an `action: string` parameter" (`:720`, danh sách `AUDIT_ACTION_CALLEES` nằm **trong file gate**).
⟹ Trên nhánh L1b (tách từ HĐ-8, chưa có mục danh mục của T1a.4) reconcile ghi `INVOICE_TASK.CLOSED/REOPENED` ⟹ `test:gates` **đỏ** ⟹ coder dễ tự thêm vào `audit-action-catalog-requests.types.ts` (file L1a) ⟹ xung đột. Câu trong CHAT-B ("nếu typecheck đòi … chờ rebase") sai tiền đề ⟹ PR-1.

### P.4 Phát hiện

| Mã | Mức | Prompt/mục | Phát hiện | Sửa đề xuất cụ thể |
| --- | --- | --- | --- | --- |
| PR-1 | Important | CHAT-B T1a.1–T1a.4, L1b "Cấm"; PLAN HĐ-8 | Như P.3: gate danh mục audit (không phải typecheck) sẽ đỏ trên nhánh L1b; thêm nữa, nếu coder viết helper kiểu `auditTask(tx, action: string, …)` thì rule 6 đòi đăng ký vào `AUDIT_ACTION_CALLEES` của file gate (không ai sở hữu). | (a) Đưa 2 mục `INVOICE_TASK.CLOSED`, `INVOICE_TASK.REOPENED` (cuối `audit-action-catalog-requests.types.ts`) vào **commit HĐ-8**; `INVOICE_TASK.OPENED` để T1a.4 (writer là sweep) ⟹ nhánh L1b không có mục "stale" và không thiếu mục. (b) Thay câu ở L1b "Cấm" bằng: "audit gọi thẳng `this.audit.record(tx, { action: 'INVOICE_TASK.CLOSED', … })` với **chuỗi literal**; **không** viết helper có tham số `action: string`; `test:gates` phải xanh trên nhánh L1b". (c) Ghi HĐ-8 mới vào PLAN. |
| PR-2 | Important | CHAT-C T3.1 + SPEC S4.1 | SPEC/prompt đặt `CHECK (monthly_unit_price_minor > 0)` cho `subscription_line_prices` và AC "giá 0 ⟹ **assert `VALIDATION_ERROR`** (lỗi hiện có của DTO)". Sai với code: `subscription_lines_price_check` cho phép **0** (`prisma/migrations/20261203000100_w3_subscription_lines_seat_ledger/migration.sql:55` `>= 0`); DTO chỉ kiểm chuỗi ≤ 40 + mã tiền (`subscription-line.dto.ts:5-8`); `readVndMinor` ⟹ `parseDecimalAmount` nhận `"0"` (`subscription-line.service.ts:54-57`, `core/money/money.ts:21-31`). Hậu quả: sửa giá về 0 (hoặc dòng có giá cũ 0) ⟹ chèn lịch sử vi phạm CHECK ⟹ **500**; AC không làm được nếu không đổi luật (trái LUẬT CỨNG 1). Lượt 1 (R-25) của tôi gợi ý tên `VALIDATION_ERROR` mà chưa kiểm — lỗi của review. | SPEC S4.1 + T3.1: CHECK `>= 0` (khớp bảng dòng); bỏ AC "giá 0 ⟹ `VALIDATION_ERROR`", thay bằng "giá 0 được ghi lịch sử như mọi giá (seat Trống tháng đó = 0đ)"; giá âm giữ hành vi hiện có (không thêm test mã lỗi mới). |
| PR-3 | Important | Cả 3 prompt §2/§3, mục rebase của L1a T1a.7, L1b T1b.6, L4, L5B | Prompt nói "xung đột khi merge do điều phối giải" nhưng **coder tự chạy** `git rebase origin/dev` (4 chỗ). Xung đột chắc chắn: `openapi.json` (mọi lane), `requests.module.ts` (dòng L2/L5A — HĐ-10 — với L1a; CHAT-B **không** nhắc HĐ-10), `architecture-boundaries.gate-spec.ts` (L3 vs L1a), `requests/README.md` (L1a vs L4), `module-graph.gate-spec.ts` (L1b vs L5B), các danh sách notification/audit (với tool-vendor). Không có cách giải ⟹ coder đêm dễ `--abort` mãi, hoặc chọn một bên làm mất dòng lane khác. | Thêm vào §2 cả 3 prompt: "**Rebase gặp xung đột:** (1) `openapi.json` ⟹ `git checkout origin/dev -- openapi.json`, `git rebase --continue`, sau rebase `pnpm openapi:export` rồi commit; (2) file *thêm dòng cuối* (`requests.module.ts`, hai gate, `README.md`, `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `notification-texts-*.ts`, `audit-action-catalog-*.ts`, `openapi-example-manifest-redesign.ts`) ⟹ **giữ cả hai** khối dòng, không sửa dòng của bên kia; (3) xung đột khác ⟹ `git rebase --abort`, ghi `WAITING <lane> for conflict <file>` và báo điều phối." CHAT-B L1a thêm một dòng: "khi rebase T1a.7, `requests.module.ts` đã có dòng provider của L2/L5A (HĐ-10) ⟹ giữ." |
| PR-4 | Minor | LUẬT CỨNG 4 (cả 3) | "Không nới test/gate/manifest" có thể bị hiểu là cấm cả các dòng **bắt buộc** thêm vào `PRISMA_MODEL_OWNER`, allowlist `module-graph`, `openapi-example-manifest-redesign.ts`. | Thêm vế: "Thêm mục cho model/route/mã/facade **mới** theo task là bắt buộc; cấm là bỏ kiểm, thêm ngoại lệ, suppress, hạ ngưỡng." |
| PR-5 | Minor | CHAT-C T4.1 | `grep -rn "1 to 9\|1–9\|1-9" src`: `1-9` khớp rất nhiều thứ không liên quan (regex `[1-9]`, ngày); Codex trên Windows có thể chạy PowerShell, không có `grep`. | Dùng `git grep -n -E "1 to 9|1–9|from 1 to 9|1-9 (tháng|months)" -- src test`. |
| PR-6 | Minor | CHAT-A T2.1 | `missing()` (cờ, route `missing-periods`) cần `link`, `label`, `periodIndex`, `periodCount` của `MissingInvoicePeriod` (khai ở `purchase-invoice.types.ts` — file **cấm** với L2, thuộc L5A). Coder có thể sửa file đó hoặc thu `UnpaidInvoicePeriod` mất trường. | Ghi: "giữ `MissingInvoicePeriod` như cũ; kiểu trung gian giàu trường đặt trong `purchase-invoice-missing-periods-query.service.ts`; được **thêm** trường vào `UnpaidInvoicePeriod` (tương thích port của L1a), không bớt/đổi trường HĐ-1; không sửa `purchase-invoice.types.ts`." |
| PR-7 | Minor | CHAT-A T5B.2 | "Chạy lại: `createdAt ≤ D0 − 80` ⟹ `present`" chưa nói đọc `createdAt` ở đâu ⟹ coder có thể thêm facade đọc mới. | Ghi: đọc bằng `GET /subscriptions/:id` (wire đã có `createdAt` — `catalog/subscription/subscription.dto.ts:275`), không thêm API. |
| PR-8 | Minor | CHAT-B T1a.1, CHAT-C T3.1 (migration) | AC "migration áp trên DB local trống" có thể dẫn coder chạy `prisma migrate reset`/`db push` hoặc trỏ nhầm DB dùng chung (họ không được mở `.env` để kiểm). | Ghi: "chỉ `pnpm db:migrate:dev --name …` theo `create-migration` (DB local loopback); **cấm** `prisma migrate reset`, `db push`; nghi DB không phải local ⟹ dừng (thao tác dữ liệu phá hủy — LUẬT CỨNG 8)." |

### P.5 Chưa xác minh

- `pnpm db:migrate:dev` có chốt loopback hay không (PR-8 chỉ dựa vào chữ `docs/rules/database-business.md` "Reset local chỉ qua wrapper có chốt development/loopback").
- Codex chat chạy shell nào (Git Bash hay PowerShell) — các lệnh `git`/`gh`/`pnpm` của prompt chạy được ở cả hai; `grep` (PR-5) thì không.
- Không chạy lệnh nào của prompt; không chạy test.
