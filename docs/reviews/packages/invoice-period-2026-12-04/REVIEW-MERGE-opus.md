# REVIEW MERGE (Opus): nhánh tích hợp `feat/invoice-period-all`

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (skill quy trình: review 5 trục, xem test trước rồi code, nhãn mức).
> `superpowers:verification-before-completion`: không gọi lại skill trong lượt này. Áp dụng theo luật workspace: mỗi khẳng định đều có
> `file:dòng` đã đọc bằng `git show`/`git grep`, hoặc lệnh đã chạy (`gh run view`). Không có skill security riêng: gói không đổi quyền
> hay đăng nhập. Phần quyền đọc tác vụ đã kiểm trong trục Correctness.
>
> **Phạm vi:** chỉ đọc. `origin/dev` `a7ee43747` ⟶ `origin/feat/invoice-period-all` `e82c3406e` (233 file, +9474/−742).
> Không chạy test, build hay `arch:*`. Không sửa code, không checkout, không commit.
> **CI:** `gh run view 47430754712`: `headSha = e82c3406e57d…`, `conclusion = success`. Các job select, quality (có `Verify OpenAPI export`
> + `git diff --exit-code -- openapi.json` và migration drift), http-contract, e2e-smoke, integration-inband, integration 1–3 đều xanh;
> Deploy bị bỏ qua (skipped).
> **Căn cứ:** SPEC/PLAN của gói, REVIEW-CODE-R1/R2, PROMPT-NEON-MERGE, OVERNIGHT-DECISIONS-MERGE (D-1…D-8),
> `coordinator/2026-12-04b/DECISIONS.md` (mục 05/12 thắng mục cũ), log coder `NOTE MD/logs-invoice-merge.txt`.
> Số dòng dưới đây lấy trên `origin/feat/invoice-period-all`.

## 1. Kết luận

**MERGE được.** Không có phát hiện Critical hay Important mới.

- Hai lỗi Critical của R2 (F-1 DI boot, F-2 `@Optional` làm reconcile lặng lẽ) đã sửa đúng cách. Mọi Important của R1/R2 cũng đã sửa.
- Có test ở cả hai tầng:
  - HTTP spec boot `AppModule` thật.
  - Integration AC-1.2: nộp hóa đơn ⟹ tác vụ `DONE INVOICED`, trả lại ⟹ `OPEN`, trong cùng request.
- CI cuối xanh trên đúng SHA.
- Còn lại: 2 Minor tài liệu/vệ sinh code, 2 FYI đã có trong "Nợ sau demo" (xem §5).
- Việc sau merge (không chặn): `seed:reset` trên VPS và kiểm AC-7.1 (§7).

## 2. Đối chiếu phát hiện R1/R2

| Mã | Trạng thái | Bằng chứng (code thật) |
| --- | --- | --- |
| **F-1** (Critical, DI boot) | **Đã sửa** | `requests-http.module.ts:44` chỉ còn `imports: [RequestsModule, RequestsWorkFacadeModule]`, không tự khai `providers`. `InvoiceTaskQueryService` nằm trong `HTTP_FACING_SERVICES` (`requests.module.ts:243-246`), được provide và export ở `:481`, `:501`. `test/http/requests/invoice-tasks.http-spec.ts:13` boot `AppModule` thật; job http-contract xanh. |
| **F-2** (Critical, `@Optional` reconcile) | **Đã sửa** | `purchase-invoice-submission.service.ts:35-36` và `purchase-invoice-confirmation.service.ts:47-48` dùng `@Inject(InvoiceTaskReconcileService) private readonly invoiceTasks!` (bắt buộc), lời gọi không còn `?.` (`:148`, `:164`). Provider được đăng ký ở `requests.module.ts:487`. `git diff … -- src/ \| grep '^+.*@Optional'` chỉ còn một chỗ là `demo-accounts.api.ts` (facade seed, theo mẫu cũ, thiếu thì `throw`, xem §4). AC-1.2 có test integration (`invoice-tasks.integration-spec.ts:94-125`). |
| F-3 (capability-graph) | Đã sửa | `scripts/verify/capability-graph.test.mjs:428-432` = 54, danh sách cô lập giữ nguyên. `requests/README.md` có `invoice-task` (L0) và `invoice-task-read` (L3). |
| F-4 / T1a.7 (adapter) | Đã sửa | `purchase-invoice/period-coverage/invoice-period-source.service.ts` (`InvoicePeriodSourceService implements InvoicePeriodSource`). Bind `{ provide: INVOICE_PERIOD_SOURCE, useExisting: InvoicePeriodSourceService }` (`requests.module.ts:490`). Không còn `UNWIRED_INVOICE_PERIOD_SOURCE` (`git grep` rỗng). Có spec chuyển tiếp. |
| F-5 (target thông báo) | Đã sửa | `notification-target.policy.ts:139-141` (`route('invoiceTaskGet', { id: 'taskId' })`), `:172` `ROUTE_READERS.invoiceTaskGet`. Có thêm `PARAM_KEYS_BY_CODE` (`inbox.policy.ts`). |
| F-6 (guard K1 năm cũ) | Đã sửa | `plan.service.ts:244-245`: chỉ gọi `assertK1MonthlyOnly` khi gói hiện tại **không** phải K1+12, tức chặn khi chuyển vào K1+12. Tương đương công thức R2. Có test trong `plan.service.spec.ts` (D-7). Ý "12 ⟹ 1" để Owner quyết (§3, FYI-2). |
| F-7 (một hằng số hạn) | Đã sửa (đặt ở chỗ khác) | `invoice-task/invoice-task.policy.ts:7` `INVOICE_DUE_WORKING_DAYS` + `invoiceDueDate`. `purchase-invoice-missing-periods.policy.ts:4-6` import rồi re-export. Mỗi luật chỉ còn một bản (D-3). |
| F-8 (hiệu năng `subjectsOf`) | Chưa (đã chủ ý dời) | Nằm trong "Nợ sau demo" (DECISIONS, dòng F-8/F-13). |
| F-9 (seed "present" lặng lẽ) | Đã sửa | `demo-invoice-period.steps.ts:215-216` trả `conflict` khi chưa nối writer. `seed.command.ts:67` nối `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)`. Spec `demo-invoice-period.steps.spec.ts:142`. |
| F-10 (chạy lại lệch kỳ) | Đã sửa | `selectSeedPeriods` (`demo-invoice-period.steps.ts:46-82`) ưu tiên tháng đã có `W9-INV-<APP>-YYYYMM`, chỉ lấy từ `missing-periods` cho vai trò còn thiếu. Spec ":150 resumes cleanly after run 1 stopped right after Canva P3". |
| F-11 (tx trong reconcile) | Đã sửa (cùng M-L2-2) | Xem M-L2-2. |
| F-12 (chữ lỗi lặp) | Đã sửa | `requests-need.messages.ts:192-194`: "…từ 1 đến 12." (vi/en/`rawEnDefaults`). |
| F-13 (tên thuê bao trong thông báo) | Chưa (tùy chọn, dời) | Params vẫn là `taskId/subjectKind/subjectId/paymentDate/dueOn`. Có trong "Nợ sau demo". |
| F-14 (test 422/overdue) | Đã sửa | `invoice-tasks.http-spec.ts:55-67` (`pageSize=101` ⟹ 422 `VALIDATION_ERROR`), `:70` (`overdue=true`). Integration `:89-92` kiểm lọc thật. |
| M-L2-1 (hạn theo lưới) | Đã sửa | `purchase-invoice-missing-periods.policy.ts:24-25` thêm `nextPaymentDate`, `:153` tính `addMonths(anchor, (at+1)*months)`, `:50-53` `periodDueDate` dùng ngày này. Query truyền qua `:490`, `:302`. Spec policy `:338-350` (mốc 31/01, kỳ 28/02 ⟹ 31/03). |
| M-L2-2 (truyền `tx`) | Đã sửa | Query service `:239-245` (`getOrganization(tx)`, `businessToday(new Date(), tx)`), `:291` (`getValue(…, tx)`), `:351`, `:407`, `:418`. Spec states `:344-367` assert `tx`. `getNonWorkingDates` không nhận `tx` nên giữ nguyên, đúng như R1 cho phép. |
| M-L2-3 (dòng `REMOVED`, một hàm) | Đã sửa | `src/core/subscription-line-ends.ts` (bỏ `REMOVED`, rỗng ⟹ null). Catalog `subscription-period.service.ts:115-124` và requests `purchase-invoice-missing-periods-query.service.ts:83` cùng gọi hàm này. `PaidTermRow.lines` select `closedReason` (`subscription.repo.ts`). Spec `subscription-line-ends.spec.ts:5-6`. |
| M-L2-4 (doc L2) | **Sửa một phần** | `OVERNIGHT-DECISIONS-L2.md:3` đã bỏ `subscription-paid-term.repo.ts`, nhưng lại ghi hàm chung nằm ở `catalog/public/subscription-line-price.policy.ts`. Thực tế hàm ở `src/core/subscription-line-ends.ts` (D-1). Xem N-1. |
| M-L2-5 (test hằng số) | Đã sửa | `purchase-invoice-missing-periods-states.service.spec.ts:383` `expect.objectContaining({ maxTermMonths: K1_TERM_LIMIT_MONTHS })`. |
| M-L3-1 (`DISTINCT ON`) | Chưa (dời) | Nằm trong "Nợ sau demo". |
| M-L3-2 (ghi D-2/D-3 L3) | Đã sửa | `coordinator/2026-12-04b/DECISIONS.md:283-286`. |
| M-L5A-1 → P-14 tự gia hạn | Đã sửa | Xem §3. |
| M-L5A-2 (integration AC-3.1) | Đã sửa | `test/integration/requests/purchase-invoice.integration-spec.ts:692`: preview và nộp lần hai cùng tháng ⟹ 422 `PURCHASE_INVOICE.LINE_ALREADY_INVOICED`, `details.lineIds = []`. |
| T1a.7 | Đã sửa | = F-4. |
| T1b.6 | Đã sửa | Đăng ký `InvoiceTaskReconcileService` (`requests.module.ts:487`), target thông báo (F-5), README/capability (F-3), HTTP + integration spec (F-14, AC-1.2). |
| T5B.3 | Đã sửa | `seed.command.ts:67`. README `shared-demo-v5` §12. `seed-rerun.integration-spec.ts` có `{ CONFIRMED: 5, SUBMITTED: 8, RETURNED: 4 }` và `invoiceTasks: { 'DONE:INVOICED': 2, 'OPEN:NONE': 2 }`. `seed-calendar` nối writer (D-8). |

## 3. P-14: tự gia hạn, chưa có kỳ kế ⟹ không gắn `OUTSIDE_TERM`

**Đạt**, khớp `DECISIONS.md:287` (Owner 05/12).

- **Catalog:**
  - `subscription-purchase-facts.mapper.ts` gán `hasSuccessor: successor !== undefined`; `endExclusive` giữ như cũ.
  - Cả hai nơi dựng facts đều truyền `successors.get(record.id)` lấy từ `successorPoolFactsOf` (`renewedFromId in ids`): `subscription-period.service.ts:197-202` và `catalog-pricing.api.ts:30-35`.
  - Trường mới là tùy chọn, có JSDoc (`subscription-period.types.ts:177`).
- **Requests:** `purchase-invoice-labels.policy.ts:81-101` có ba luật:
  - Tháng trước `startDate` ⟹ gắn cờ.
  - Luật `endExclusive` chỉ áp khi `!autoRenew || hasSuccessor` (`:92`).
  - Luật `!autoRenew && month > endDate` giữ nguyên.
  - Kết quả: `autoRenew` mà chưa có kỳ kế thì chỉ còn luật `startDate`.
- **Nối vào luồng thật:** `outsideTermOf` (`purchase-invoice-subscription-link.service.ts:13-32`) truyền `hasSuccessor === true`. Hóa đơn lần mua seat thì bỏ qua cờ. Kết quả gắn vào `LinkFacts.outsideTerm` (`:112`), rồi `purchase-invoice-plan.service.ts:437` dùng. Cùng đường `plan()` nên áp cho preview, nộp và nộp lại.
- **Test:**
  - `purchase-invoice-labels.policy.spec.ts:177-212`: autoRenew không kỳ kế, tháng sau `endDate` ⟹ `false`. Có kỳ kế: tháng ≥ ngày bắt đầu kỳ kế ⟹ `true`, tháng trước ⟹ `false`. `autoRenew = false` ⟹ như cũ.
  - `purchase-invoice-subscription-link.service.spec.ts:124-140` assert truyền `hasSuccessor`.
  - Có spec mapper.
- **Khớp lưới L2:** `subscriptionPaymentPeriods` chỉ dừng ở `endDate` khi `!autoRenew` (`policy.ts:138`). Vì vậy tháng nào lưới đòi hóa đơn thì hóa đơn của tháng đó không bị cờ.

## 4. Đánh giá D-1…D-8 của coder

Không quyết định nào đổi nghiệp vụ ngoài SPEC/DECISIONS.

| D | Đánh giá |
| --- | --- |
| D-1 hàm `endsOn` ở `src/core/` | Chỉ là chỗ đặt file, không đổi luật. Hai module cùng dùng nên hợp gate R7. Đúng hướng "một luật một chỗ" của R1. Doc L2 chưa cập nhật (N-1). |
| D-2 P-14 tự gia hạn | Làm đúng DECISIONS 05/12 và PROMPT-NEON-MERGE §L5A. Thay chữ SPEC S3.2 có căn cứ Owner. |
| D-3 hằng số hạn ở `invoice-task.policy.ts` (L0) | Chỉ là chỗ đặt file. Vẫn một hằng số, đúng `QĐ-129e`. Hướng import L3 ⟶ L0 hợp lệ. |
| D-4 tách HTTP spec / integration spec | Chỉ là chỗ đặt test, không đổi nghiệp vụ. |
| D-5 `createdAt` ở DTO chi tiết | API thêm trường, không bỏ trường nào của SPEC S1.5. `openapi.json` có kiểm drift trong CI. |
| D-6 đổi kỳ vọng dashboard/manifest | Đổi theo hai ô dashboard mới (SPEC đã có). `.regex` ⟶ `.refine` theo mẫu `purchase-invoice.dto.ts`. Không nới assert. |
| **D-7 "12 ⟶ 1 deferred to Owner"** | **Nghĩa là:** gói `K1` năm cũ (K1 + `referenceCommitmentMonths = 12`) **vẫn được** sửa thành K1 + 1 tháng, code không chặn. Hệ quả: vì "K1 năm" đọc từ gói hiện tại (`isK1Annual`), mọi quyền/Request K1 năm đang chạy của gói đó sẽ bị coi là K1 tháng. L2 sẽ sinh kỳ tháng (`runningGrants` chỉ loại `referenceCommitmentMonths === 12`, `missing-periods-query.service.ts:411`), lượt quét mở tác vụ hàng tháng, và tách hóa đơn theo tháng. Coder **không** làm phần chặn này, đúng PROMPT-NEON-MERGE §L4 ("không làm, ghi D-n hỏi Owner"). Việc đã có trong `DECISIONS.md:306` ("K1 12 ⟹ 1"). Không phải quyết định nghiệp vụ tự ý. Xem FYI-2. |
| D-8 `SubscriptionRepo.insert` đặt `createdAt: new Date()` | Code production có đổi (`subscription.repo.ts:198`): trước dùng mặc định `now()` của Prisma, giờ dùng đồng hồ ứng dụng. Thực tế giá trị gần như giống hệt (cùng tiến trình), nên không đổi nghiệp vụ. Lợi là `recordedAt` (mốc `notBefore` của lưới) theo đúng đồng hồ giả trong test. Chấp nhận. |

## 5. Phát hiện mới

| # | Mức | Nhãn | File:dòng | Trigger path | Cách sửa |
| --- | --- | --- | --- | --- | --- |
| N-1 | Minor (doc) | current | `docs/reviews/packages/invoice-period-2026-12-04/OVERNIGHT-DECISIONS-L2.md:3` | Người đọc doc L2 sẽ tìm `endsOnOfSubscriptionLines` ở `catalog/public/subscription-line-price.policy.ts`, nhưng hàm đã chuyển sang `src/core/subscription-line-ends.ts` (D-1 lượt ghép). M-L2-4 mới sửa một nửa. | Sửa một câu, chỉ ra `src/core/subscription-line-ends.ts` và trỏ D-1 MERGE. Không chặn merge. |
| N-2 | Minor (vệ sinh) | current | `invoice-task-sweep.service.ts:35`, `invoice-task-reconcile.service.ts:22`, `purchase-invoice-missing-periods-query.service.ts:69` | Có ba bản chép định dạng khóa `${kind}:${subjectId}:${paymentDate}`. Map do L2 dựng (`invoicePeriodKeyOf`) được đọc bằng khóa do L1a tự dựng. Hiện ba bản giống hệt nhau. Nếu sửa một bản, `states.get` trả `undefined`, và lượt quét/reconcile sẽ `continue` lặng lẽ: tác vụ không mở, không đóng. | Sau demo: export một `invoicePeriodKeyOf` từ `invoice-task/invoice-period-source.types.ts` (L0), để L2 và L1a cùng import. |
| FYI-1 | FYI (nợ có sẵn) | current, chỉ thuê bao năm | `subscription-period.service.ts` `recordNext` đóng dòng cũ `RENEWED` ngày `startDate − 1`, tạo bản ghi kế với `createdAt` = lúc ghi. `missing-periods-query.service.ts:83-94` cho ra `NOT_OWED` ở kỳ cũ. | Gia hạn gói năm được ghi **sau** ngày gia hạn (ghi trễ, hoặc tự gia hạn: luôn chạy sau ngày gia hạn). Khi đó tác vụ của khoản đầu kỳ đã mở trên kỳ cũ bị đóng `ENDED`. Kỳ mới thì không sinh khoản này, vì `notBefore = createdAt`. Kết quả: khoản lớn nhất trong năm không có tác vụ lẫn cờ. Đây chính là **F-5** (FLOWS-WALKTHROUGH:96), đã ghi trong "Nợ sau demo" (`DECISIONS.md:293`). Seed v5 không có gói năm. | Không sửa trong gói này. Khi làm F-5, cho kỳ mới tính từ `startDate` thay vì `createdAt`. |
| FYI-2 | FYI (Owner) | current, cần thao tác quản trị | `plan.service.ts:244-245` | Super Admin `PATCH /plans/:id` đổi gói K1+12 cũ thành `referenceCommitmentMonths = 1`. Quyền K1 năm đang chạy thành K1 tháng: tác vụ và cờ hàng tháng, tách hóa đơn. Giải thích ở D-7. | Chờ Owner chọn (DECISIONS "K1 12 ⟹ 1"). Phương án ít việc: ở update, chặn 12 ⟹ khác 12 khi gói còn quyền đang chạy. |

**Đã kiểm, không có lỗi** (đọc code):

- `@Optional` mới duy nhất là `DemoAccountsApi.subscriptions` (`demo-accounts.api.ts:65-67`). Đây là facade chỉ dùng khi seed, theo cùng mẫu với các facade seed khác. `backdateSubscription` thì `throw new Error('Local demo subscription facade is not configured.')` khi thiếu, nên không lặng lẽ. `CatalogLocalSeedFacadeModule` đã được import ở `seed-cli.module.ts`.
- `LocalDemoInvoiceTaskApi` chỉ nằm trong `RequestsLocalSeedFacadeModule` (dùng khi seed). `module-graph.gate-spec.ts` có allowlist cho cả hai facade.
- Reconcile chạy trong transaction hóa đơn. Lỗi được ném ra ngoài (không `try/catch`), audit actor USER. `markDone`/`reopen` cập nhật có điều kiện trạng thái. Lượt quét kiểm lại `periodStates([key], tx)` trước `insertIfNone` (R-18).

## 6. Production wiring, migration, OpenAPI

- **Module/provider:**
  - Mọi provider mới đăng ký ở `requests.module.ts:481-490`: `PurchaseInvoiceCoverageRepo/Service`, `InvoicePeriodSourceService`, `InvoiceTaskRepo`, `InvoiceTaskRecipientService`, `InvoiceTaskReconcileService`, `InvoiceTaskSweepService`, `InvoiceTaskJob` và token `INVOICE_PERIOD_SOURCE`.
  - Controller `InvoiceTaskController` khai ở `requests-http.module.ts:80`.
  - Dashboard đọc qua `RequestsDashboardApi.invoiceTaskCounts`, dùng `InvoiceTaskRepo` và `InvoiceTaskRecipientService`; cả hai được export ở `requests.module.ts:502-503`.
  - Catalog: `CatalogLocalSeedFacadeModule` chỉ có ở `SeedCliModule`.
  - Không provider nào chỉ được đăng ký trong test.
- **Migration:**
  - Dev mới nhất là `20261225000400`. Gói thêm `20261227000100_subscription_line_prices` rồi `20261227000200_invoice_tasks`, thứ tự đúng, không sửa migration cũ.
  - SQL khớp SPEC: CHECK `day = 1`/`>= 0`; 4 CHECK của `invoice_tasks`; unique `(subject_kind, subject_id, payment_date)`; index `(state, due_on)`.
  - Có `PRISMA_MODEL_OWNER`: `SubscriptionLinePrice: 'catalog'`, `InvoiceTask: 'requests'`.
  - Job quality có bước migration drift trên DB thật, đã xanh.
- **OpenAPI:**
  - `openapi.json` có `/api/v1/invoice-tasks` (`invoiceTaskList`) và `/{id}` (`invoiceTaskGet`).
  - CI chạy `pnpm openapi:export && git diff --exit-code -- openapi.json` (`.github/workflows/ci.yml:187-190`) và đã xanh trên `e82c3406e`, nên file sinh đúng.
  - `docs/generated/*` qua `arch:docs:check` trong `pnpm check`.

## 7. File nhiều lane cùng sửa: xung đột logic sau ghép

| Chỗ | Lane | Kết quả |
| --- | --- | --- |
| `requests.module.ts` | L2, L1a, L1b | Giữ đủ các khối. Không trùng provider. `InvoiceTaskQueryService` chỉ khai một lần (trong `HTTP_FACING_SERVICES`). |
| `purchase-invoice-missing-periods.policy.ts` | L2 (lưới, hạn), L1a (F-7) | Hằng số và `invoiceDueDate` lấy từ L0. `periodDueDate` dùng lại `invoiceDueDate`. Lượt quét lô K4 cũng dùng `invoiceDueDate` (`sweep.service.ts:142`), nên ba nguồn hạn trùng nhau. |
| `K1_TERM_LIMIT_MONTHS` (L4 = 12) × L2 `runningGrants` | L4, L2 | Cửa sổ `since = hôm nay − 12 tháng` vẫn bao trọn Request K1 1–12 tháng. K1 năm cũ vẫn bị loại vì L2 đọc `referenceCommitmentMonths !== 12` (HĐ-7). Không lệch. |
| L5A cờ `OUTSIDE_TERM` × L2 lưới tự gia hạn | L5A, L2 | Khớp sau D-2 (§3). |
| L5A P-12 × L1b reconcile | L5A, L1b | P-12 chặn ở `plan()` trước khi lưu. Reconcile chỉ chạy sau khi lưu thành công (`submission.service.ts:148`), nên không có tác vụ bị đóng do một hóa đơn bị từ chối. |
| L3 ngày đọc seat × L2 lưới | L3, L2 | Cả hai dùng `firstGridOffsetFrom` + `addMonths` (kẹp cuối tháng). Không lệch. |
| L5B lùi `created_at` × L2 `notBefore` × D-8 | L5B, L2 | Lùi 80 ngày làm `recordedAt` lùi theo, nên lưới mở P2/P3 (đúng thiết kế SPEC §7). D-8 bảo đảm "tạo hôm nay" theo đồng hồ ứng dụng, đúng điều kiện của facade lùi ngày. |
| `test/gates/*`, `docs/generated/*`, `openapi.json` | nhiều lane | Sinh lại, CI xanh. |

## 8. Chưa xác minh

- Không chạy test, build, `arch:*` hay seed. Phần chạy được dựa vào CI `47430754712`.
- AC-7.1 trên dữ liệu thật chưa kiểm. Sau khi merge vào `dev` và deploy: `seed:reset`, khởi động lại API, chờ lượt quét đầu (~5 phút), rồi `GET /invoice-tasks` (Finance). Cần thấy 4 khóa P2/P3 đúng trạng thái và các kỳ K2/K1/K4 còn thiếu. Cũng cần so số W8/W9 trước và sau khi lùi `created_at` (R2 §5).
- Chưa đọc lại từng dòng phần L3 (giá theo tháng, I-2, I-3) và PDF chính sách L4. R1/R2 đã duyệt, lượt ghép không sửa logic ở đó, chỉ thấy đổi do rebase.
