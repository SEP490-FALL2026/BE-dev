# EGM ba vai chính: Đợt 6 lát J, K, L (Opus, đọc tĩnh, 25/12/2026)

**Đối tượng:** SPEC-D6-JKL 0.4, PLAN-D6-HIJKL 0.9 (phần J), PLAN-D6-KL 0.2.
**Mã đối chiếu:** worktree (`src/`, `prisma/`, `test/` trùng `origin/dev` `f40d30661`); lát K đọc `origin/feat/ai-g4-fix` `f1254e6fb`.
**Đường dẫn:** `src/modules/` viết tắt là `M/`. Nhánh Gói 4 ghi `g4:`.

**Kết luận: CHƯA sẵn sàng giao.** 4 Critical, 24 Required, 6 Nit.
- **J:** J3 và J4 #57 không làm được theo chữ hiện nay. J5 trùng một API đã có.
- **K:** #117, #119, #121, #152 làm đúng PLAN vẫn chưa sửa được lỗi, hoặc test không bắt.
- **L:** `VD-L1` ngược với luật mã thoát đang có. L-1 (#141) tách giao riêng được sau khi sửa số liệu.

---

## Vai 1: Thiết kế (egm-design)

### D-1 · Critical · SPEC J5, VD-J6, VD-J6b, MUT-J6; PLAN J5: `BUG-08` đã có API trên `dev`
**Kịch bản:** coder thêm `GET /budgets/mine/years`, tức API thứ hai cho cùng một việc, với luật ngược quyết định cũ.

**Bằng chứng:**
- `GET /departments/{id}/budget-cycles` (`departmentBudgetCycleList`) đã cho `MANAGER` đọc các năm, trạng thái kỳ, hai hạn, trạng thái đề xuất và phiên bản: `M/budgets/department-cycles/department-cycles.controller.ts:25-28`, commit `04e422904` (#265).
- `D16-F` (DECISIONS:309) chốt cho đúng `BUG-08`: **không** kỳ `DRAFT`, không thấy phiên bản trước khi Người duyệt chi duyệt. J5 trả cả kỳ `DRAFT` và mọi _phiên bản ngân sách của phòng_, nên lộ việc Finance đang soạn.
- Dòng `BUG-08` ở `TONG-HOP-VIEC.md:133` chỉ xét `GET /budget-cycles`, nên `D25-38` dựa trên thông tin cũ.
- Mã phòng lấy được từ `managerScope.departmentId` của `/me` (`M/identity-access/access/me.service.ts:97-104`).

**Giới hạn của API cũ:** người _sắp_ làm trưởng phòng mới nhận 403 (`department-cycles.service.ts:22-24` chỉ dùng `getHeadedDepartment`). Năm của họ có ở `upcomingUnits.effectiveFrom` trong `/me`.

**Chữ thay (J5, sau khi báo Owner):**
> ### J5. Trưởng phòng xem danh sách năm (`BUG-08`): đã có, không code
> `GET /departments/{id}/budget-cycles` (R9, #265) đã trả các năm của phòng theo `D16-F`. Lát J không thêm route. Việc còn lại: đóng `BUG-08`; sửa FE-HANDOFF để ô chọn năm gọi route này với `managerScope.departmentId`; người sắp làm trưởng lấy năm từ `upcomingUnits`.

Bỏ `VD-J6`, `VD-J6b`, `MUT-J6`, dòng J5 và điểm J5 trong PLAN. Nếu Owner vẫn muốn route mới, phải sửa thêm D-2.

### D-2 · Required (chỉ khi giữ J5) · J5 không thể _bằng đúng_ `budgets/mine`
**Bằng chứng:**
- `mine` chọn phòng **theo năm**; `mineYears` không có năm nên lấy mọi phòng sắp có hiệu lực (`M/budgets/budget/budget-facts.service.ts:176-191`).
- Trưởng phòng KD sắp làm thêm phòng mới từ 01/01/2027: `mine?year=2026` trả 200, còn `mine/years` trả 422 `BUDGET.COST_CENTER_REQUIRED`, mã SPEC không nhắc.
- Truyền mã phòng mới: danh sách có năm 2026, nhưng `mine?year=2026` cho phòng đó trả 403.
- `M/budgets/budget/` đã đủ 25 tệp; `budget.dto.ts` còn 60 dòng tới trần.

**Chữ thay:**
> Với mỗi năm, chỉ liệt kê khi `headedUnitsFor(employeeId, today, year)` chứa phòng đó. Làm trưởng từ hai phòng mà không gửi `costCenterId` ⟹ 422 `BUDGET.COST_CENTER_REQUIRED`. Bỏ kỳ `DRAFT`. _Có ngân sách_ nghĩa là `VersionRepo.reference(phòng, năm)` khác null. DTO đặt ở `budget-view/mine-years.dto.ts`.

### D-3 · Critical · SPEC J3, VD-J3b, MUT-J3; PLAN J3: phiếu đã đóng không mở lại được
**Bằng chứng:**
- `CLOSED: []` ở `M/licensing/saas-issue/saas-issue.policy.ts:89`. Chỉ `RESOLVED` mới mở lại được.
- Trigger `saas_issue_final` cấm mọi thay đổi khi phiếu ở `CLOSED` hoặc `DUPLICATE` (`prisma/migrations/20261025000000_licensing_saas_issues/migration.sql:129-132`).

**Hậu quả:** `VD-J3b` (đóng, mở lại, đóng lại) không dựng được; `MUT-J3` không có gì để bắt.

**Chữ thay (SPEC J3):**
> Mốc là `saas_issues.closed_at` của phiếu `CLOSED`. Phiếu đã đóng không mở lại được nên mốc không đổi. Phiếu _Đã giải quyết_ còn trong hạn mở lại chưa có `closed_at` ⟹ không quét.

`VD-J3b`:
> Phiếu `RESOLVED` từ 01/09, người báo mở lại, giải quyết lại, hệ thống đóng 25/11 \| Quét 01/12 \| Tệp còn

`MUT-J3`:
> Lấy mốc `resolved_at` lần đầu thay cho `closed_at` \| VD-J3b

### D-4 · Critical · SPEC J3; PLAN §1 ghi _J: không migration_: DB cấm gỡ tệp đã gắn
**Bằng chứng:**
- `document_attachment_guard` chặn `DELETE` và mọi `UPDATE` khi trạng thái là `READY` (`prisma/migrations/20261022130000_document_final_key_and_expiry/migration.sql:22-55`).
- CHECK `document_attachments_owner_state`: `READY` phải có chủ, trạng thái khác thì không.
- CHECK `document_attachments_final_key_when_kept`: chỉ `PENDING_ATTACH`, `READY` có `final_object_key`; trigger cấm đổi khóa này.
- `CatalogApi` chỉ có `attachEvidence`, `listEvidence`, `pageEvidence`, `issueEvidenceLink`, không có hàm gỡ.
- `EvidenceDocumentService` nằm ở `M/catalog/contract/`, thư mục đã đủ 25 tệp.

**Kịch bản:** coder làm đúng PLAN thì lỗi `55000`. Nếu chỉ xóa đối tượng ở kho tệp, API vẫn liệt kê và phát liên kết tới tệp đã mất.

**Chữ thay (PLAN §1, dòng J):** cột Migration ghi
> J3: hàm chặn và hai CHECK của `document_attachments`

**Chữ thay (PLAN J3):**
> Migration `document_evidence_expiry`: `document_attachment_guard` cho đúng một bước mới `READY → EXPIRED` khi `purpose = 'SAAS_ISSUE_EVIDENCE'`. Bước này giữ nguyên `evidence_owner_kind`, `evidence_owner_id`, `attached_at`, `final_object_key`. Nới `document_attachments_owner_state` và `document_attachments_final_key_when_kept` cho đúng hàng `EXPIRED` của mục đích này. Mọi bước khác vẫn bị chặn; có test từng bước bị chặn.
> Hàm mới: `CatalogApi.expireEvidence(input: { owner: EvidenceOwner; now: Date }): Promise<number>`, lớp thực thi ở `catalog/contract/evidence/evidence-expiry.service.ts`.
> Thứ tự: đọc khóa tệp, xóa đối tượng ở kho (không có thì coi là xong), rồi một giao dịch ngắn khóa hàng, chuyển `EXPIRED`, ghi audit. Kho lỗi ⟹ hàng giữ `READY`, lượt sau làm lại.

### D-5 · Required · SPEC J3: hai ca thừa, thiếu
1. _Tệp còn gắn vào hồ sơ khác_ không xảy ra: CHECK `num_nonnulls(...) <= 1` cho mỗi hàng một chủ. Coder sẽ viết nhánh chết.
2. Phiếu `DUPLICATE` là trạng thái cuối, nhận được tệp (`saas-issue-handling.service.ts`, `markDuplicate` gọi `audit.attach`), nhưng không bao giờ có `closed_at`. Tệp nằm lại mãi.

**Chữ thay:** bỏ câu _Tệp còn gắn vào hồ sơ khác…_ và thêm:
> Phiếu _Trùng_ cũng là trạng thái cuối: tính 90 ngày từ lúc chuyển sang _Trùng_ (dòng `saas_issue_entries` có `to_state = 'DUPLICATE'`).

`VD-J3c`:
> Phiếu _Trùng_ từ 01/09 có một tệp \| Quét 01/12 \| Tệp hết, phiếu còn \| integration

`QĐ-108g` chỉ nói _Đóng_ ⟹ hỏi Owner, khuyến nghị như trên.

### D-6 · Critical · SPEC J4 #57, VD-J4; PLAN J4 #57: không thể chỉ _đóng `SUPERSEDED`_
**Bằng chứng:**
- CHECK `ghost_seat_recommendations_superseded`: lý do `SUPERSEDED` bắt buộc có `superseded_by_id`; `created_run_id` là `NOT NULL` (`prisma/migrations/20261109200100_optimization_ghost_seats/migration.sql:88,107-109`).
- `QĐ-131m`: đóng ngay, **`G2` thay thế**. Phải tạo `G2` trong cùng giao dịch.
- `decision-leave.service.ts` không có đường đóng `SUPERSEDED`; đường đúng là `GhostSeatService.supersede`. `InternalRulesG2Service.apply/create` cần `pass.tally.run.id`, mà lúc ghi nghỉ việc không có lượt quét nào.
- `optimization/decision/` đã đủ 25 tệp.

**Chữ thay (SPEC #57):**
> Khi hồ sơ nghỉ chuyển `LEFT`, trong cùng giao dịch: mỗi khuyến nghị `PAUSED` có `pausedForLeave` của người đó đóng `SUPERSEDED` **và được thay bằng một `G2`** theo đúng `decideG2`. `decideG2` ra bước khác `CREATE` ⟹ không làm gì, để lượt quét giờ xử lý.

**Chữ thay (PLAN #57):**
> `optimization/internal-rules/leaver-recommendation.listener.ts` bind `PersonnelFileHookContributions`, chỉ `onLeft` với `fileKind = 'OFFBOARDING'`, ba bước còn lại rỗng. Gọi `InternalRulesG2Service.replacePausedOfLeaver(tx, { organizationId, employeeId, today, now }): Promise<number>`: khóa từng khuyến nghị theo thứ tự `id`, đọc lại seat trong `tx`, `decideG2`, rồi `GhostSeatService.supersede`. `createdRunId` của `G2` lấy từ khuyến nghị bị thay. Thông báo cho IT dùng lại `tell`.

`VD-J4`, cột Thì:
> Khuyến nghị cũ `CLOSED`/`SUPERSEDED`, `superseded_by_id` trỏ tới một `G2` mới; lượt quét giờ sau đó không tạo thêm `G2`

`MUT-J4`:
> Bỏ đăng ký hook \| VD-J4 (kiểm trước khi chạy lượt quét)

### D-7 · Required · SPEC J2: lệch `QĐ-121k`
`QĐ-121k` mô tả trang này gồm **số tổng chi, đèn ngân sách các phòng, biên bản rà soát quý** và việc thông tin. J2 chỉ có số đang chờ duyệt. `D25-37` không có điểm nào cho phép bỏ ba phần kia.

**Chữ thay (hỏi Owner; khuyến nghị thêm, vì cả ba đã có API đọc cho vai này):**
> Thêm ba mục `AT_SOURCE` theo khuôn `section/dashboard-section.policy.ts`, không tính lại số: tổng chi (`budgetSummary`), đèn ngân sách các phòng (`budgetTable`), biên bản rà soát quý (`budgetReviewPeriodList`).

---

## Vai 2: Chi tiết mã (egm-codebase-details)

### C-1 · Required · PLAN J2: chữ ký thiếu người gọi, sai nguồn phiên bản
**Bằng chứng:**
- Hàng đợi lọc theo người giữ bước: `openSpendWhere(employeeId)` trong `M/requests/spend/spend-step.repo.ts`. `spendApprovals(limit)` không nhận người nào, nên lệch màn hàng đợi khi có người duyệt thay.
- Phiên bản chờ duyệt nằm ở `budgetVersionList` lọc `SENT`. PLAN lại chỉ `budgets/review`, là rà soát **quý**.
- Số quá hạn chưa có truy vấn nào: hạn được tính từng dòng ở `StepDueOnService`.
- `DashboardRole` chỉ có `MANAGER | IT_ADMIN | SUPER_ADMIN`.

**Chữ thay:**
```ts
RequestsDashboardApi.spendApprovals(employeeId: string, limit: number): Promise<{ waiting: number; overdue: number; thisYear: { amountMinor: bigint; currency: string }; first: SpendApprovalBrief[] }>;
BudgetsApi.versionsAwaitingDecision(limit: number): Promise<{ waiting: number; first: VersionAwaitingBrief[] }>;
```
> `waiting` dùng đúng `openSpendWhere`. `overdue` tính bằng `StepDueOnService` trên **mọi** bước đang chờ, không chỉ trang đầu. `thisYear` cộng `amountMinor` của Request có `budgetYear` là năm hiện tại. Phiên bản: `state = 'SENT'`. Thêm `SPENDING_APPROVER` vào `DashboardRole`; `DashboardsModule` nhập `BudgetsModule` (tầng 5, được phép).

### C-2 · Required · J4 #95: còn hai chỗ đọc bị bỏ sót
Cả bốn nơi gọi `visible()` đều là lệnh đọc, nên sửa `visible()` là an toàn. Nhưng:
1. **Danh sách `scope=assigned`** vẫn lọc thêm theo phòng IT phụ trách (`saas-issue-view.service.ts`, `reportersOf` và `inDepartment`), nên phiếu không hiện. Bảng tổng quan IT lại đếm mọi phiếu được giao (`dashboard-facts.repo.ts:110-112`), hai số lệch nhau, trái README dashboards.
2. **`SaasIssueEvidenceReadListener.canRead`** dùng `assertActingItAdmin`, nên đường tệp chung vẫn từ chối.

**Chữ thay (thêm vào PLAN #95):**
> `scope=assigned` không gửi `departmentId` ⟹ chỉ lọc `assignedItAdminEmployeeId`, bỏ lọc phòng; `scope=all` giữ như cũ. `SaasIssueEvidenceReadListener.canRead` trả true cho IT được giao còn vai `IT_ADMIN`. `assertActingItAdmin` không đổi.

`VD-J5`, cột Thì:
> Mở được phiếu, thấy trong `scope=assigned`, mở được tệp; chuyển trạng thái ⟹ 403 `SAAS_ISSUE.NOT_IN_CHARGE`

### C-3 · Required · J4 #113: sửa `headedCostCenters` là nới quyền ở nhiều nơi
**Bằng chứng:**
- `headedCostCenters` quyết quyền đọc đề xuất, phiên bản, cam kết (`commitment.service.ts:465`), giải trình quý, và xét quyền ở `proposal.service.ts:223`. Thêm trưởng phòng tương lai của phòng **đang hoạt động** sẽ cho họ đọc hết số liệu trước ngày nhận.
- Chỗ chặn tải tệp thật ra là `requireHeadOfAnyUnit` (`budget-attachment-declaration.service.ts:142`, `budget-attachment-completion.service.ts:119`).
- Mục này không có VD, MUT.

**Chữ thay:**
> Không sửa `headedCostCenters`, `headedUnitsFor`. Thêm `BudgetFactsService.requireHeadOrFutureHeadOfAnyUnit(employeeId, today, tx?)`, đọc thêm `OrganizationReadApi.headPeriodsFrom` (kỳ `UPCOMING`). Chỉ dùng cho khai và hoàn tất tệp đích `PROPOSAL`. Gửi đề xuất, đọc số liệu giữ luật cũ.

`VD-J7`:
> Minh sẽ làm trưởng KD (đang hoạt động) từ 01/01/2027 \| 25/12/2026 khai và hoàn tất tệp đề xuất; rồi gửi đề xuất; rồi đọc cam kết của KD \| Tệp được; gửi 403 `BUDGET.NOT_YOUR_COST_CENTER`; cam kết rỗng \| integration

`MUT-J7`:
> Nới `headedCostCenters` \| VD-J7

### C-4 · Required · J1: danh sách trường, nơi đặt và 429 chưa có
**Bằng chứng:**
- Năm kiểu `Personal…` chưa định nghĩa. _Request được thụ hưởng_ kéo theo tên người gửi, đồng thụ hưởng và `business_reason` do người khác viết, trái _không có dữ liệu của người khác_.
- PLAN để coder chọn module. `DashboardsModule` đã nhập đủ năm module nguồn.
- `AccountRateLimitInput.bucket` là danh sách đóng (`src/infrastructure/security/account-rate-limit.ts:5`); mã 429 và cửa sổ _mỗi ngày_ chưa chốt.
- Hành động audit phải có trong `M/audit/action-catalog/`.

**Chữ thay (SPEC J1):**
> | Phần | Trường |
> | --- | --- |
> | Hồ sơ | mã, họ tên, email công ty, loại lao động, ngày vào, ngày hết hợp đồng, chức danh |
> | Phòng | tên phòng, từ ngày, tới ngày |
> | Quyền | phần mềm, gói, trạng thái, từ ngày, tới ngày |
> | Request | mã, loại, phần mềm, gói, trạng thái, ngày gửi, vai của tôi (gửi hoặc thụ hưởng); lý do xin **chỉ khi tôi là người gửi** |
> | Máy | tên máy, hệ điều hành, từ ngày, tới ngày |
> | Số liệu dùng | ngày, công cụ, tài khoản, lượt, token |
>
> Không có tên hay mã của bất kỳ người nào khác. Trả `StreamableFile` với `attachmentDisposition` như `budget-forms.controller.ts`, không bọc envelope. Lần thứ sáu trong 24 giờ kể từ lần đầu ⟹ 429 `PERSONAL_DATA.RATE_LIMITED`, `details.retryAfterSeconds`.

**Chữ thay (PLAN J1):**
> Đặt ở `dashboards/personal-data/`; sửa README của `dashboards` (có ghi audit). Thêm bucket `personal-data-export`. Thêm `PERSONAL_DATA.EXPORTED` vào danh mục audit, `after` chỉ có số dòng mỗi phần.

### C-5 · Required · K #152: chỉ mục số không chạm chỗ chậm chính, và truyền sai văn bản
**Bằng chứng (`g4:M/ai-assist/invoice-reading/`):**
1. `hasNegativeOccurrence` với **mỗi** lần khớp cắt `before = source.slice(0, index)` rồi chạy `SIGN_STRIP_TAIL` trên cả đoạn. Số `5` khớp hàng nghìn lần thì chi phí theo bình phương, nhân mọi ô tiền. `NumberIndex` chỉ nhớ vị trí, vòng này vẫn còn. (Suy từ mã, chưa đo.)
2. `moneyRows`, `firstLineMoney`, `lastBefore`, `invoice-tax-repair.policy.ts` khớp trên **từng dòng**. Truyền chỉ mục của cả văn bản sẽ lệch vị trí, vì `fold` gộp xuống dòng thành khoảng trắng.
3. `invoice-span.policy.ts` đang 497/500 dòng; thư mục có 24/25 tệp.

**Chữ thay (PLAN 1.1):**
> `NumberIndex` ở tệp mới `invoice-number-index.policy.ts` (tệp thứ 25; test viết vào spec có sẵn). Mỗi chỉ mục gắn với đúng một chuỗi nguồn: một cái cho cả văn bản, một cái cho mỗi dòng, dựng một lần trong `mapInvoice`. Hàm đang khớp theo dòng nhận chỉ mục **của dòng đó**.
> `hasNegativeOccurrence` không cắt chuỗi từ đầu: từ vị trí khớp đi lùi qua khoảng trắng và ký hiệu tiền, đi tới tối đa tới dấu `)`. Tách hàm đủ để `invoice-span.policy.ts` dưới 500 dòng.

### C-6 · Required · K #117: luật _cột tiền_, _đầu dòng_ không tính được trên chuỗi đang dùng
**Bằng chứng:**
- `hasNegativeOccurrence` chỉ có chuỗi đã `fold`, không còn xuống dòng, không biết cột.
- PLAN giữ `(1.250.000 VND)` là âm mà không nói thế nào là _cột tiền_. Đây chính là lỗi của nợ gốc, nên kết quả có thể y như cũ.
- Bảng ghi _đứng đầu ô_, câu dưới ghi _đầu dòng_: hai nghĩa.

**Chữ thay:**
> Xét trên từng dòng gốc. _Đầu ô_ là đầu dòng, hoặc ngay sau `|`, tab, hoặc từ hai khoảng trắng liền nhau. `(số đơn-vị)` là số âm chỉ khi `(` ở đầu ô **và** sau `)` là hết ô. Ngược lại là chú thích, dương. Gạch đơn là dấu âm khi ở đầu ô và sau nó là số.

Thêm hai dòng bảng:
> `Tổng cộng: 1.250.000 (1.250.000 VND)` ⟹ dương
> `| (1.250.000 VND) |` ⟹ âm

### C-7 · Required · K #119: `VD-K1`, `MUT-K1` không bắt được lỗi
**Bằng chứng (`g4:M/ai-assist/ceiling-document/ceiling-span.policy.ts`, `verifyCeilingYear`):** với `05/2027/QĐ-TC, trần cho năm 2028` và đoạn trích `2027`, hôm nay `anchored = {2027, 2028}` ⟹ `NEEDS_CHECK`, `value = 2027`. Sau khi sửa vẫn đúng kết quả đó. Test xanh trước và sau.

**Chữ thay (`VD-K1` tách hai):**
> VD-K1a \| `Quyết định số 05/2027/QĐ-TC`, không có năm nào khác; AI trích `2027` \| Đọc \| `NEEDS_CHECK` (hôm nay `VERIFIED`) \| unit
> VD-K1b \| `Số 05/2027/QĐ-TC, trần cho năm 2028`; AI trích `2028` \| Đọc \| `VERIFIED` 2028 (hôm nay `NEEDS_CHECK`) \| unit

`MUT-K1` phải đỏ ở cả hai.

### C-8 · Required · K #121: thiếu tệp phải sửa; lối GAP không cần
`allowsHeldConsistency` được gọi qua `quotesTool` (`g4:M/ai-assist/decision-analysis/analysis-tool-names.policy.ts`). Hàm này đã có sẵn bản còn dấu `marked` và cờ `aligned` khi hai bản cùng độ dài. PLAN không liệt kê tệp này và bảo ghi GAP khi lệch vị trí.

**Chữ thay:**
> `quotesTool` đổi kiểu `allowsAnchor` thành `(source, start, end, accented: string | null) => boolean`, truyền `aligned ? marked : null`. `accented = null` ⟹ như nay. Từ phủ định khớp ở bản bỏ dấu chỉ tính khi chữ tương ứng ở bản còn dấu là chính nó không dấu, hoặc đúng dạng phủ định có dấu đã có trong mã.

### C-9 · Required · K #109: ba chỗ hở
1. **(7)** SPEC đòi câu nói _văn bản giao Trần_, PLAN lại cho câu chung kèm nhánh tùy. Khung `messages/` tra theo **mã**, không theo `operationId` (`src/infrastructure/http/user-messages.port.ts`), nên nhánh đầu không có.
2. **(6)** Đường _không đọc được tệp_ (`handleFailure` ⟹ `recordUnreadable`) ghi `AI.SOURCE_UNREADABLE` kể cả khi `saved.status` là `YEAR_PAST`. PLAN chỉ sửa `saveCeilingResponse`.
3. **(5)** Không có VD hay MUT.

**Chữ thay:**
> (7) Câu chung cho `AI.RATE_LIMITED`: vi _Tài khoản đã đạt giới hạn đọc tài liệu bằng AI theo giờ (hóa đơn, văn bản giao Trần)._; en _The account has reached its hourly AI document reading limit._ Thêm hai câu gốc đang ném vào `rawEnDefaults`.
> (6) Một hàm `errorCodeOfSaved(status)` dùng ở cả `saveCeilingResponse` và `handleFailure`; `saved.status` khác `OK` thì mã của nó thắng `AI.SOURCE_UNREADABLE`.

`VD-K4`:
> Năm chưa có kỳ, tài khoản đã hết hạn mức, dịch vụ AI chưa cấu hình \| Đọc văn bản Trần \| 404 `BUDGET.CYCLE_NOT_FOUND`, hạn mức không đổi \| unit

`MUT-K4`:
> Đưa bước hạn mức lên trước \| VD-K4

### C-10 · Required · K #122: nhận nhầm chữ thường
Mẫu _một nhóm chữ, một khoảng trắng, một nhóm số_ nhận cả `Trang 1`, `ngày 5`, `tháng 11` thành `VERIFIED`. Hôm nay cả ba ra `null`.

**Chữ thay:**
> Chỉ nhận khi phần còn lại khớp `/^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]*$/` (chữ in hoa ASCII). Test thêm: `Trang 1`, `ngày 5`, `tháng 11` ⟹ `null`.

### C-11 · Required · K #11: sai tệp cho `TOTAL_MISMATCH`, sai đường dẫn mẫu
**Bằng chứng:**
- `TOTAL_MISMATCH` sinh ở `totalMismatch` trong `invoice-span.policy.ts`, không ở hai tệp PLAN nêu.
- Mẫu nằm ở `Code/AI-module-SEP/tests/fixtures/invoice_samples/samples.json`.
- SPEC nói **dòng** ghi _incl. GST_, PLAN nói **dòng tổng**: hai nghĩa.

**Chữ thay:**
> 1. Dòng **tổng** ghi `incl. GST` hoặc `including GST`, và tổng bằng tiền hàng in ra: `totalMismatch` không cộng thuế, không báo `TOTAL_MISMATCH`. Tổng khác tiền hàng ⟹ giữ phép kiểm cũ.
>
> Sửa `invoice-span.policy.ts` (`totalMismatch`, chuyển sang tệp phụ vì trần dòng). Mẫu: `tests/fixtures/invoice_samples/samples.json` của AI-module.

### C-12 · Required · L #102, VD-L1: mã thoát 0 ở lượt hai trái luật đang có
**Bằng chứng:**
- `exitCodeOf`: `0` là có ghi, **`2` là không còn gì để đổi**, `4` là xung đột, `1` là lỗi (`src/cli/seed/seed-runner.ts:59-66`).
- `seed-rerun.integration-spec.ts:505-507`, `seed.integration-spec.ts:279`, `seed-calendar…:222`, `seed-emergency-seat…:171` đều đòi `2`.
- Vậy _chạy lại thoát mã 2_ của nợ #102 là đúng; chỉ dòng `partial` là lỗi.

**Kịch bản:** coder đổi `exitCodeOf` hoặc sửa kỳ vọng bốn tệp test.

**Chữ thay (#102):**
> Bước `demo.invoice-period-tasks` không còn `partial` ở mọi ngày seed, kể cả tháng 1, 2, 3. Mã thoát giữ nguyên: lượt đầu 0, lượt chạy lại không đổi gì 2.

`VD-L1`, cột Thì:
> Lượt đầu mã 0; lượt hai mã 2, mọi bước `present`, dữ liệu không đổi

Sửa cùng ý ở PLAN L-3.

### C-13 · Required · L #102: chưa nói chỗ sửa ngày
`monthlyDates` cố ý kẹp ngày đầu về 01/01 (`src/cli/seed/steps/catalog.steps.ts:305-309`). Bỏ kẹp chung sẽ đổi ngày của mọi thuê bao trả tháng, kéo theo số tiền và cam kết.

**Chữ thay:**
> Thêm `startMonthsAgo?: number` vào `DemoSubscription`, chỉ đặt cho `github` (3). Có trường này ⟹ `monthlyDates` không kẹp về 01/01. Thuê bao khác giữ nguyên. Thêm ca seed ngày 15/01 vào `seed-calendar.integration-spec.ts`: không có `partial`.

### C-14 · Required · L #98: chắc chắn rơi vào GAP
**Bằng chứng:**
- `POST /employees` không nhận ngày xếp phòng (`M/organization/employee/employee.dto.ts`).
- Xếp phòng lần đầu từ chối ngày trước hôm nay (`employee-first-placement.policy.ts:15`); API sửa lần xếp đầu chỉ nhận kỳ chưa bắt đầu.
- `LocalDemoPlacementApi.backdateFirstPlacement` chỉ nhận `days = 1`.

**Chữ thay:**
> Không đổi API nghiệp vụ. Đổi `LocalDemoPlacementApi.backdateFirstPlacement(tx, { employeeId, today, startsOn })`: chỉ dời kỳ xếp phòng duy nhất đang bắt đầu hôm nay về `startsOn`, với `hireDate ≤ startsOn < today`. Bước seed gọi cho **mọi** người có phòng, `startsOn` là ngày vào làm. Bỏ `placedDaysAgo`; **giữ** audit `DEMO_DATASET.PLACEMENT_BACKDATED`. Sửa `docs/rules/operational-commands.md:57`, `M/installation/README.md:33`, `demo-backdate-placement.integration-spec.ts`.
> Người vào phòng sớm hơn làm tiền seat của phòng tính cho các tháng trước: giải thích từng số đổi ở `shared-demo-v5-chatgpt.spec.ts`, `budget-targets.spec.ts`.

SPEC #98 thay _bỏ ngoại lệ lùi một ngày_ bằng _áp cho mọi người, không còn ngoại lệ riêng_.

### C-15 · Required · L #92: chưa nói mua gói nào
Thuê bao `chatgpt` là một dòng `chatgpt-team` 625.000 đ (`fixture/shared-demo-v5/catalog.ts:128`). Tách hai gói mà không nói số seat Premium thì coder tự bịa.

**Chữ thay:**
> Giữ khóa `chatgpt-team`, đổi tên `Business (Standard seat)`, tier `Business`, giá 649.000 đ; thuê bao giữ nguyên số seat. Thêm gói `chatgpt-team-premium` (`Business (Premium seat)`, giá tham chiếu 2.595.000 đ), **không mua seat nào**. Sửa phép `625000 * 12` ở `shared-demo-v5-chatgpt.spec.ts` và tên gói trong README, DEMO-DATA-MAP.

### C-16 · Required · L #83: thêm phần mềm nội bộ làm đỏ test đang cấm
`shared-demo-v5-catalog.spec.ts:22` đòi không có gói `K5`; README seed ghi _không có phần mềm nội bộ_. SPEC yêu cầu ngược lại mà không nhắc.

**Chữ thay (PLAN #83, năm ý):**
> (a) ChatGPT Plus: `NV-ENGH` đã có Request cấp `chatgpt-plus` (`requests-extra.ts:103-108`) ⟹ kiểm quyền có thật sau seed, có thì bỏ ý này. (b) Thực chi khác 0 ở ít nhất hai phòng: kiểm sau #98. (c) Một thuê bao cam kết 12 tháng: thêm mới, không sửa thuê bao đang có. (d) Một phần mềm `K5`: đổi kỳ vọng `shared-demo-v5-catalog.spec.ts:22` thành đúng một gói `K5`, sửa README. (e) `seat_month_runs` tới hết tháng đã kết thúc gần nhất.

---

## Vai 3: Sẵn sàng thực hiện (egm-implementation-readiness)

### I-1 · Required · L3, PLAN L-5: phạm vi #104, #110 đọc được hai nghĩa
SPEC ghi _làm từng ý trong hai dòng nợ_ rồi chỉ liệt kê bảy ý. Hai dòng nợ có khoảng hai mươi ý, có ý thuộc mã lỗi API.
- `priceExpired` **không phải trường API**: nó là tham số nội bộ luôn `false` (`M/requests/spend/budget-check.service.ts:295`). FE không có chữ này; FE có `PRICE_EXPIRED` trong client sinh sẵn. Phép kiểm _FE có dùng không_ sẽ dẫn tới kết luận sai.

**Chữ thay (L3):**
> Chỉ làm bảy ý sau; ý khác của #104, #110 giữ ở sổ nợ.
> 1. `searchKey(softwareName)` rỗng hoặc dài quá 200 ⟹ 422 `VALIDATION_ERROR`, `path = softwareName`, kiểm ở Zod.
> 2. So tên miền và `expectedHost`: bỏ `www.` đầu, cả hai phía.
> 3. `referenceUrl: ""` coi như không gửi.
> 4. Audit chấp nhận `NEW_APPLICATION` có `kind` và mã phiếu xét.
> 5. Bỏ tham số nội bộ `priceExpired` của `checkBudget`. **Giữ** `PRICE_EXPIRED`, `staleCostEvidence` trong API và DB vì dữ liệu cũ còn dùng.
> 6. Tệp hết hạn giữa kiểm và gắn: trả đúng mã _tệp không gắn được_ mà route đó đang khai. Coder ghi mã hiện có vào PROGRESS trước khi sửa; không tạo mã mới.
> 7. OpenAPI của route mẫu biểu thêm 404 `COST_CENTER_NOT_FOUND`.

### I-2 · Required · L-4: tệp đích sai hoặc hết chỗ
**Bằng chứng:**
- `optimization/decision/` đã đủ 25 tệp, nên không thêm được `decision-transfer.service.spec.ts` hay spec cho follow-up.
- `review-explanation-attachment.service.spec.ts` **chưa tồn tại**; PLAN viết như có sẵn.
- #115 ghi _spec A-cat_, không phải tên tệp. Đột biến nằm ở `M/catalog/plan/plan.service.ts:276`.
- #145: đã có tệp đúng chỗ.

**Chữ thay:**
> - #41, #42 phần `optimization`: đặt ở `optimization/decision/specs/`.
> - #41: ba spec cạnh `licensing/provisioning/revocation-due/` (còn chỗ). Nguồn: `tool-vendor-2026-12-02/v2/REVIEW-CODE-opus.md:104`.
> - #42: mã đột biến ở `tool-vendor-2026-12-02/v2/MUTATION-REVIEW.md:27-84`. `M62` có thể tương đương: không giết được thì ghi lý do.
> - #115: ca unit cho `plan.service.ts:276`, bỏ `next.tier !== current.tier` phải đỏ.
> - #116: **tạo mới** `review-explanation-attachment.service.spec.ts`: tệp `ATTACHED` ở dòng khác ⟹ `BudgetAttachmentNotAttachableError`.
> - #145: thêm ca vào `test/integration/usage/vendor-import-declared-admin.integration-spec.ts` (cạnh VD-5); bỏ `closedAt: null` ở `plan-usage.repo.ts` phải đỏ.

### I-3 · Required · L #82: đã có log
`HttpExceptionFilter.logUnexpected` đã ghi tên lỗi, thông điệp, stack kèm `requestId` (`src/infrastructure/http/filters/http-exception.filter.ts:143-148`). Thêm log nữa là trùng.

**Chữ thay:**
> #82: không sửa mã. Đăng nhập `NV-SA` 200 lần, có bước nhảy đồng hồ +3 ngày như `AUDIT-B1`. Không lặp ⟹ đóng nợ. Lặp ⟹ lấy stack từ log sẵn có, ghi GAP.

### I-4 · Required · L-1 #141: số liệu cũ
Tôi đếm bằng mẫu `pretendBusinessToday(…'20xx-…')` trên `f40d30661`: **63 lời gọi ở 33 tệp**; tháng 12/2026 có 12 lời gọi ở 10 tệp. PLAN ghi 42 và 24. Phần chọn _chỉ sửa tệp thật sự đỏ_ vẫn đúng.

**Chữ thay:**
> Đo 25/12 trên `f40d30661`: 63 lời gọi ở 33 tệp, 12 lời gọi trong tháng 12/2026 ở 10 tệp. Số này chỉ để tham khảo: danh sách phải sửa là danh sách đỏ của bước 1, kể cả tệp không gọi `pretendBusinessToday`.

### I-5 · Required · L #107: thiếu kết luận cho seat của `NV-CEO`
PLAN để coder tự soát tiền seat đi đâu.

**Chữ thay:**
> `NV-CEO` giữ ba seat; theo F2 của lát F tiền các ngày đó vào _Chưa phân bổ_. Nạp seat ban đầu từ chối người không phòng ⟹ chuyển ba seat sang `NV-FIN2`, ghi PROGRESS. Sửa thêm `shared-demo-v5-organization.spec.ts:42-45`, và `shared-demo-v5-usage.spec.ts:33,36` nếu đổi người giữ. Bước `stillUnplaced` đã hỗ trợ `department: null`.

### I-6 · Required · thiếu VD, MUT cho phần có rủi ro
SPEC mới phải có VD cho mỗi luật. Đang thiếu: #113, #109(5)(6), #117, #120, #122, #11; J2, J3 cơ bản, #57 không có MUT. Các chữ thay ở D-3 → D-6, C-2, C-3, C-7, C-9 đã bù phần lớn.

**Chữ thay (thêm):**
> VD-K5 \| Bước dọn của Phân tích lỗi DB \| Lượt dọn \| Lần đọc Trần kẹt vẫn được đóng; lỗi được ném lại; và chiều ngược lại \| unit
> MUT-J2 \| Đếm bước của mọi người duyệt thay vì người gọi \| VD-J2 (thêm một bước giao cho người khác)
> MUT-J3b \| Xóa cả phiếu mới đóng 89 ngày \| VD-J3 (thêm phiếu thứ hai đóng 03/09)
> MUT-K5 \| Gộp lại một giao dịch \| VD-K5

### I-7 · Required · #120: nửa sau của nợ chưa ai quyết
Dòng nợ còn ý _đọc lại công tắc lượt hai lỗi DB làm mất lượt một_. SPEC, PLAN chỉ tách hai lượt dọn.

**Chữ thay (PLAN 1.7):**
> Ý _đọc lại công tắc_: coder tìm chỗ đọc lại trên `dev`. Lỗi DB ở lần đọc thứ hai không được hủy kết quả đã lưu của lần một; test như VD-K5. Không còn chỗ đó ⟹ GAP (d), đóng ý này.

### Nit
| Mã | Chỗ | Chữ thay |
| --- | --- | --- |
| N-1 | PLAN-KL, đầu tệp: K đọc `f24783987` | Đọc lại ở `f1254e6fb`: R4 đã sửa `analysis-negation`, `analysis-postcheck`, `repair/invoice-row`, `repair/invoice-repair`. Lát L đọc `f40d30661` |
| N-2 | PLAN-HIJKL §1, danh sách thư mục đủ 25 tệp | Thêm `catalog/contract/`, `optimization/decision/`, `budgets/budget/`; `ai-assist/invoice-reading/` đang 24 |
| N-3 | PLAN-HIJKL _đăng ký job … thêm vào `licensing.module.ts`_ | Thêm: `licensing.module.ts` đang 433/500 dòng |
| N-4 | #109, test `1.200.000 tỉ đồng` | Ghi trước: đọc mã thấy đã ra `NEEDS_CHECK` ⟹ GAP (d), chỉ thêm test |
| N-5 | SPEC J3 _giữ nguyên phiếu_, còn `QĐ-108g` xóa nội dung sau 12 tháng | Thêm: _Xóa nội dung phiếu sau 12 tháng không thuộc lát này_, và ghi sổ nợ nếu chưa có |
| N-6 | PLAN-HIJKL J5 _route đặt trước các route có tham số_ | Bỏ: `BudgetsController` không có route tham số |

---

## Bảng nợ lát K, L

| Nợ | Mã thật | Đủ rõ để giao |
| --- | --- | --- |
| #11 | Còn; `pcs` đã có trong danh sách đơn vị | Chưa, C-11 |
| #109 | (5), (6), (7) còn; test Nit có thể xanh sẵn | Chưa, C-9 |
| #117 | Còn | Chưa, C-6 |
| #119 | Còn | Luật rõ, test sai, C-7 |
| #120 | Còn (`expire` một giao dịch) | Gần đủ, I-7 |
| #121 | Còn | Chưa, C-8 |
| #122 | Còn | Chưa, C-10 |
| #152 | Còn | Chưa, C-5 |
| #83 | Ý ChatGPT Plus nhiều khả năng đã có | Chưa, C-16 |
| #92 | Còn | Chưa, C-15 |
| #98 | Còn, nay áp cho nhiều người | Chưa, C-14 |
| #102 | Còn `partial`; **mã 2 là đúng, không phải nợ** | Chưa, C-12, C-13 |
| #107 | Còn | Gần đủ, I-5 |
| #40 | Thiếu ca | Đủ |
| #41, #42 | Thiếu | Chưa, I-2 (hết chỗ thư mục) |
| #79 | Còn (`toEqual` theo thứ tự) | Đủ |
| #115, #116, #145 | Còn | Chưa, I-2 |
| #136 | Tài liệu | Đủ |
| #137 | Còn: hai `sweep()` chạy song song, không ép khóa | Đủ |
| #141 | Còn | Đủ sau I-4, giao riêng được |
| #82 | **Đã có log** ⟹ chỉ chạy lại rồi đóng | I-3 |
| #104, #110 | Các ý đã kiểm còn | Chưa, I-1 |
| #89 (J) | Đã chuyển lát E | Không làm |
| `BUG-08` (J) | **Đã có trên `dev`** | Đóng, D-1 |

## Bảng VD

| VD | Dựng được | Ra đúng cột Thì | Ghi chú |
| --- | --- | --- | --- |
| J1 | Có | Có, nếu có danh sách trường | C-4 |
| J1b | Có | Có | |
| J1c | Có | Chưa rõ mã 429 | C-4 |
| J2 | Có | Không, nếu theo chữ ký hiện tại | C-1 |
| J3 | Có | **Không**, trigger chặn | D-4 |
| J3b | **Không** | – | D-3 |
| J4 | Có | **Không**, CHECK chặn | D-6 |
| J5 | Có | Có cho mở phiếu; danh sách thiếu | C-2 |
| J6, J6b | Có | Bỏ | D-1 |
| K1 | Có | Xanh cả khi chưa sửa | C-7 |
| K2 | Có | Có, sau khi sửa `quotesTool` | C-8 |
| K3 | Có | Khó đạt nếu chỉ làm chỉ mục | C-5 |
| L1 | Có | **Không**, lượt hai ra mã 2 | C-12 |

| MUT | Bắt được không |
| --- | --- |
| J1 | Có |
| J3 | Không (D-3) |
| J5 | Có |
| J6 | Bỏ (D-1) |
| K1 | Không (C-7) |

## Câu cần hỏi Owner
1. **J5:** đóng `BUG-08` vì đã có API? Khuyến nghị: có.
2. **J3:** tệp của phiếu _Trùng_ cũng xóa sau 90 ngày? Khuyến nghị: có.
3. **J2:** thêm tổng chi, đèn ngân sách, biên bản quý theo `QĐ-121k`? Khuyến nghị: thêm dạng liên kết.

## Phần chưa kiểm
- Không chạy test, không đo thời gian `mapInvoice`; C-5 suy từ mã.
- Chưa dựng DB để thử migration ở D-4.
- Chưa truy hết thứ tự khóa giữa giao dịch ghi nghỉ việc và lượt quyết khuyến nghị (D-6): cần soát khi viết lại PLAN.
- Chưa kiểm API nạp seat ban đầu có nhận người không phòng (I-5).
- Chưa kiểm giá ChatGPT trên trang hãng, vì không gọi mạng.
- Các ý của #104 ngoài bảy ý ở I-1 chưa đối chiếu với mã.
- Chưa đọc các tệp gốc persona và chuẩn tài liệu của EGM mà ba tệp định nghĩa trỏ tới; làm theo brief.
