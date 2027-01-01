# EGM gói 7C, bốn vai nhẹ và readiness, bản 0.4

- **Người soát:** subagent Opus (`claude-opus-5-6`), 31/12/2026, thay Codex theo yêu cầu của phiên điều phối.
- **Tài liệu:** `SPEC.md` 0.4 và `PLAN.md` 0.4 của `packages/d7-no-may-chu-2026-12-30/`, đọc trọn. Đọc thêm `egm/01-main-0.3-opus-2026-12-31.md`, `DECISIONS.md` nhóm D30, D31, và mục A3 của SPEC gói 7A.
- **Mã:** `origin/int/d6` = `e0a3368d0`, đọc bằng `git show`, `git grep`. Không sửa mã, không chạy test dự án.
- **Đã chạy ở thư mục tạm:** `analysis-term.policy.ts` nguyên bản và hai bản mô phỏng luật N14 (16 câu); phép tính số cảnh báo tối đa của N16; `z.toJSONSchema` cho `personId()`; `scripts/arch/capabilities.mjs` ở worktree `be-int-d6` (`7f5ad7db2`, **không** đúng SHA đối chiếu, nên các cạnh dùng làm bằng chứng đều kiểm lại bằng `git show` ở `e0a3368d0`).

## Kết luận từng vai

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| egm-zoom-out | **CHƯA ĐẠT** | 0 | 1 | 1 |
| egm-inventive-catalyst | **CHƯA ĐẠT** | 0 | 1 | 0 |
| egm-comprehension | **CHƯA ĐẠT** | 0 | 1 | 2 |
| egm-structural + egm-style | **ĐẠT**, còn Nit | 0 | 0 | 4 |
| egm-implementation-readiness | **CHƯA ĐẠT** | 0 | 9 | 7 |

Tổng: 0 Critical, 12 Required, 14 Nit. Hướng của gói đúng, không cần viết lại. Mọi Required sửa được bằng chữ trong SPEC và PLAN. Nên sửa trước nhất: `R-1` (làm mất ca demo _chưa từng dùng_), `R-2` (xóa nhầm số liệu của người khác), `I-1` (việc rà kho vẫn kẹt).

Đường dẫn viết tắt: `usage/` là `src/modules/usage/`, tương tự với module khác.

---

## Vai 1. egm-zoom-out

### Z-1 | Required | SPEC N16 dòng 143, PLAN Task 11 bước 3: đổi trần 401 thành 601 là thừa

401 vẫn đủ. Một dòng của hệ thống có trong tệp cho tối đa hai cảnh báo (đổi tiền, đổi tên), nhưng khi đó nó không thể vừa cho cảnh báo _thiếu dòng_.

- Gọi `m` là số dòng khớp mã. Tối đa: `2m` + dòng Finance thêm `(200 − m)` + dòng thiếu `(200 − m)` + 1 cảnh báo kho = **401** với mọi `m` từ 0 tới 200 (đã tính).
- Trần hiện tại: `version-form.types.ts:6`; tối đa 200 dòng: `VERSION_FORM_LINES_MAX`.
- Đổi trần còn kéo theo đổi `maxItems` của `budgetVersionGet` và mục khai ở `test/support/api-collection-registry-events-d1c-bao.ts:5` (`maxItems: 401`). PLAN không nhắc tệp này, nên làm theo PLAN thì gate `api-collection-contract` đỏ.

**Chữ thay SPEC dòng 143:** _Người duyệt chi thấy cảnh báo cùng chỗ các cảnh báo hiện có. Danh sách tối đa **giữ 401**: một dòng khớp mã cho nhiều nhất hai cảnh báo và không thể là dòng thiếu._
**PLAN Task 11 bước 3:** bỏ `VERSION_FORM_WARNINGS_MAX thành 601`.

### Z-2 | Nit | N16: có sẵn hàm chuẩn hóa

`normalizeLabel` (`src/infrastructure/spreadsheet/cells.ts`) đã bỏ khoảng trắng thừa và hạ chữ. Ghi: _so bằng `normalizeLabel`, trên chữ trước khi cắt 200 ký tự_.

### Đã soi, không thấy vấn đề
Không migration, không đổi route cũ. R1 là bản gọn, dùng lại `activeAndPurchased`, `kpi3Percent`, `SeatLedgerApi.seatsOnDays`. N17 dùng lại điều kiện đọc của màn IT. Mức chi tiết trong PLAN phù hợp với tài liệu giao cho coder.

---

## Vai 2. egm-inventive-catalyst

### I-1 | Required | SPEC N8, PLAN Task 7: gắn việc đổi người vào lúc bàn giao thì vẫn kẹt đúng ca `D31-21` nói tới

**Sửa của 0.4 chưa đủ cho D-8.** Nếu Super Admin đã chuyển từng thứ bằng route lẻ thì bàn giao **không chạy được nữa**:

- `it-handover.policy.ts` `handoverRefusal`: `remaining === 0` ⟹ `NOTHING_TO_HAND_OVER`. `remaining` chỉ đếm thuê bao, ứng dụng, workspace, lô; không đếm việc rà kho.
- `handoverState` coi chuyển từng thứ là một cách làm xong hợp lệ (_whether an IT Admin handed it over or it was moved one by one_).
- **Ví dụ.** A phụ trách một mình Figma, có việc rà kho mở. Tuần trước Figma được đổi sang C bằng route lẻ. Nay A nghỉ. Màn bàn giao ghi _xong_, gọi bàn giao thì bị từ chối. Việc rà kho vẫn của A, chỉ A đóng được (`stock-idle-task.service.ts`, `StockIdleTaskNotAssigneeError`).
- Nới điều kiện từ chối cũng không xong: CHECK `it_admin_handovers_done` và `it_admin_handovers_counts` (`20261204000300`) đòi tổng bốn số **lớn hơn 0**. Bàn giao chỉ có việc rà kho sẽ lỗi `23514`, mà gói này không được có migration.
- Thêm một cản trở máy móc: `ItHandoverService` đã có đúng 8 phụ thuộc. ESLint `max-params` là 8 (`eslint.config.mjs`), nên tiêm thêm `BudgetsStockTaskApi` là đỏ lint.

**Thỏa hiệp sai:** _muốn đúng người thì phải nối `personnel` với `budgets`_. Mẫu nên dùng: **tự đối chiếu** (Self-Service). Lượt mỗi giờ của việc rà kho đã có sẵn đúng luật chọn người ở `shared-pool-line-alert.service.ts` `candidatesOf`: IT Admin đang phụ trách và còn dùng được, không có thì Super Admin.

**Chữ thay SPEC N8:**

> Lượt chạy mỗi giờ của việc rà kho (`SharedPoolLineAlertService`), **trước** khi nhắc quá hạn, soát mọi việc còn mở. Người được giao khác người phải làm hiện nay (IT Admin đang phụ trách thuê bao, lô và còn dùng được; không có thì Super Admin, cùng luật với lúc mở việc) ⟹ đổi người, có nhật ký `STOCK_IDLE_TASK.REASSIGNED` và báo người mới. Áp cho cả bàn giao, đổi lẻ từng thuê bao, đổi lẻ từng lô. Hạn giữ nguyên. Việc đã xong không đổi.

**Chữ thay PLAN Task 7:** bỏ `budgets-stock-task.api.ts`, `budgets-stock-task-facade.module.ts` và mọi sửa ở `personnel`. Tệp: `stock-idle-task.repo.ts` (`openTasks`, `reassign` với `WHERE id = … AND state = 'OPEN' AND assignee_employee_id = <người cũ>`), `shared-pool-line-alert.service.ts` (tách phần chọn người của `candidatesOf` để dùng chung), `audit-action-catalog-budgets.types.ts`. Mỗi việc một giao dịch, chỉ khóa dòng việc nên không thêm tầng khóa.

**Chữ thay VD:** `VD-N8a`: _bàn giao cho B, chạy lượt giờ, rồi B ghi kết quả_. `VD-N8b`: _Figma đổi lẻ từ A sang C, **không có bàn giao nào**; chạy lượt giờ ⟹ việc sang C, C đóng được_. Thêm `VD-N8c`: _C không còn là IT Admin ⟹ việc sang Super Admin_. `MUT-N8`: _đổi cả việc đã xong; bỏ luật người còn dùng được_ ⟹ `VD-N8a`; `VD-N8c`.

**Giá phải trả:** đổi người chậm tối đa khoảng một giờ. Việc rà kho có hạn năm ngày làm việc nên chấp nhận được.

---

## Vai 3. egm-comprehension

### Kể lại

**Tài liệu đề xuất gì.** Vá 17 nợ máy chủ và thêm một báo cáo. Nhóm nặng nhất là xóa số liệu dùng và dòng tệp nhập khi quá hạn, và sửa các chỗ đọc để tháng đã xóa hiện _không có số liệu_. Kỳ gia hạn mang theo giá gốc ngoại tệ khi giá thật sự không đổi, và mang theo hợp đồng còn hiệu lực. Báo cáo tiết kiệm hiện ba con số tách riêng, không bao giờ cộng. Ngoài ra: chặn cấp gói cá nhân bằng email người khác, chặn lách luật bằng mã viết hoa, thêm cảnh báo tráo mã dòng, đưa số liệu hãng báo vào tệp của nhân viên.

**Hệ thống hiện tại, theo tài liệu.** Số liệu dùng lưu theo định danh, nối với người qua ánh xạ lúc đọc; _có số liệu hay không_ xét theo khoảng bao phủ của lượt nhập, không theo từng dòng. Dữ liệu do Tool thu đã có lượt dọn, dữ liệu hãng báo thì chưa. Kỳ kế luôn bỏ giá gốc và hợp đồng.

Kể lại được mọi mục.

### C-1 | Required | SPEC N1 dòng 49, `VD-N1k`: _`NO_DATA` ở danh sách_ đọc được hai nghĩa

- Nghĩa một: danh sách vẫn có dòng Figma, trạng thái `NO_DATA`. Nghĩa hai: danh sách rỗng, vì nhánh sẵn có khi không có kỳ nào trả `items: []` (`usage-employee-view.service.ts`, `if (!reading.period)`).
- Ở chi tiết cũng chưa rõ `vendorSources` để rỗng hay để đủ nguồn với 0 ngày.

**Chữ thay dòng 49:** _… Màn trả `NO_DATA` cho mọi khoảng ngày và không đọc khoảng bao phủ của ứng dụng cho họ. **Danh sách** vẫn có một dòng cho mỗi phần mềm họ từng giữ ghế trong khoảng, `coveredDays` 0, `activeDays` 0, `updatedAt` `null`. **Chi tiết** trả đúng khối rỗng sẵn có của trường hợp không có kỳ nào, `vendorSources` rỗng, riêng `hasSeat` giữ giá trị thật._

### C-2 | Nit | Thuật ngữ chưa có chỗ tra
`K1` → `K5`, `G1` → `G4`, `MF-3`, `BM-12`, `KPI-3`, `7A`, _chặng R2_ không được giải thích hay dẫn. Thêm một dòng đầu SPEC: _Mã nghiệp vụ tra ở `Docs/Decisions/project-decisions.md` và `README` của `catalog`, `optimization`, `budgets`; 7A là gói dữ liệu demo `packages/d7-seed-ci-2026-12-27/`._

### C-3 | Nit | SPEC N1 dòng 50: _Màn và thông báo ghi …_
Không có câu thông báo nào ở máy chủ nói về việc này; chữ do FE dựng từ `activityStatus` và `lastActiveDate`. Đổi thành _FE ghi_, và thêm vào `FE-HANDOFF.md`: _`INACTIVE` mà `lastActiveDate` là `null` ⟹ ghi `không dùng trong 6 tháng gần nhất`_. PLAN Task 1 chưa có bước này.

---

## Vai 4. egm-structural và egm-style

Không có Required. Cấp tiêu đề đúng thứ tự, bảng không vỡ, liên kết đúng tệp. Mọi `VD-n` trong MUT đều tồn tại. Mọi VD của N1 và R1 đều có bước trong PLAN.

| Mã | Mức | Chỗ | Vấn đề | Chữ thay |
| --- | --- | --- | --- | --- |
| S-1 | Nit | SPEC bảng R1, ô _Thực giảm_ | Một ô chứa hơn mười luật, dễ sót | Tách thành hai đoạn dưới bảng: _Giảm ghế_, _Hủy hẳn_ |
| S-2 | Nit | SPEC bảng VD | Thứ tự lộn: `R1d, R1i, R1j, R1e, R1f, R1h, R1g` | Xếp theo chữ cái |
| S-3 | Nit | PLAN Task 5, 9, 13, Task 11 bước 1, 2 | Thiếu dòng **Tệp** như các task khác | Thêm; bước 1: `requests/spend/spend-decision.policy.ts`, bước 2: `catalog/subscription/subscription.repo.ts` |
| S-4 | Nit | PLAN dòng 15 | Kể bốn vùng nhạy cảm rồi viết _ba vùng này_; thừa một dòng trống trước Task 11 | _bốn vùng này_ |

Văn phong: câu ngắn, không có từ phô trương. Câu _Đọc tĩnh, chưa chạy_ đúng mức, giữ.

---

## Vai 5. egm-implementation-readiness

### R-1 | Required | SPEC N1 dòng 50, PLAN Task 1 bước 6: `heldSinceBeforeCutoff` bắt cả ghế chưa từng có số liệu nào bị xóa

Luật hiện viết: ghế dùng được từ trước mốc và không còn ngày dùng ⟹ `G4`. Luật không hỏi có báo cáo nào **phủ** thời gian trước mốc không. Khi nguồn mới có báo cáo gần đây thì chẳng có gì bị xóa, nhưng kết luận vẫn đổi.

- **Mất ca demo.** Gói 7A bỏ mặc định 130 ngày (`d7-seed-ci-2026-12-27/SPEC.md:66–67`): Microsoft 365 bắt đầu 01/01/2025, ghế giữ từ đó. Báo cáo dùng của bộ demo chỉ phủ 120 ngày (`shared-demo-v5/usage.ts`, `windowFromDaysAgo: 120`). Hai ca `G3` của demo là `NV-HCN1` · Microsoft 365 và `NV-ENG5` · Jira (`shared-demo-v5/README.md:60, 189`; `usage.ts`). Cả hai sẽ thành `G4`: **demo không còn ca _chưa từng dùng_ nào**. Trên mã hôm nay thì chưa thấy, vì ghế mới 130 ngày.
- **Hạ bậc.** `G3` luôn là `ACTION`. Nguồn mới phủ 60 → 89 ngày thì `G4` chỉ còn `REVIEW` (`usage-assessment.policy.ts`). Ví dụ: ghế giữ hai năm, nguồn mới nối 70 ngày trước, chưa ai thấy người này.
- **Nói quá.** Ghi _không dùng trong 6 tháng_ khi chỉ có số liệu 70 ngày.

`D31-19` chỉ nói ca _ngày đó đã xóa_, nên thu hẹp lại là đúng quyết định.

**Chữ thay SPEC (câu thứ hai và thứ ba của gạch đầu dòng):**

> Dùng lần cuối **trước** mốc thì ngày đó đã xóa, không được kết luận _chưa từng dùng_. Ghế không còn ngày dùng nào ⟹ `INACTIVE` (`G4`) khi đủ cả hai: ghế dùng được **trước** mốc; và một nguồn đang dùng để kết luận có báo cáo đã xác nhận phủ ngày trước mốc, từ ngày ghế dùng được trở đi. `lastActiveDate` là `null`, số ngày không dùng là số ngày được bao phủ kể từ mốc. Thiếu một điều kiện thì chưa có gì bị xóa: vẫn là `G3` như nay.

**PLAN bước 6:** _`vendorSources` trả thêm cho mỗi khoảng còn giữ và mỗi cặp (nguồn, workspace) ngày bao phủ cuối cùng trước mốc, `coveredBeforeCutoffTo: BusinessDate | null`; `EvidenceSource` mang trường này. `heldSinceBeforeCutoff = usableOn < usageCutoff(run.today)` và có nguồn trong `verdict.sources` với `coveredBeforeCutoffTo >= usableOn`._

Thêm `VD-N1o` | _Mai giữ Microsoft 365 từ 01/2025, báo cáo đầu tiên phủ 120 ngày gần đây, không có tên Mai_ | _Quét trước và sau khi dọn_ | _`G3`, `ACTION`, như nay_ | integration. `MUT-N1d` thêm: _bỏ điều kiện có báo cáo trước mốc_ ⟹ `VD-N1o`.

### R-2 | Required | SPEC N1 dòng 42, PLAN Task 1 bước 3: nhánh _ánh xạ kết thúc sau cùng_ xóa cả ngày dùng của người đến sau

Nhánh này xóa **mọi** ngày của định danh, không giới hạn tới ngày người cũ còn làm.

- **Ví dụ.** `design@co` là của Lan. Lan nghỉ 30/09, IT gỡ ánh xạ 05/10. Từ 10/10 Minh dùng lại hộp thư này. Báo cáo tháng 10 có `design@co`, đang nằm ở hàng đợi chưa khớp (`reopenAfterEnd` đưa định danh về hàng đợi). Từ 30/10, job **mỗi giờ** thấy ánh xạ kết thúc sau cùng là của Lan và xóa cả ngày dùng tháng 10 của Minh. IT gắn `design@co` cho Minh xong thì không còn ngày nào: Minh bị xếp _không dùng_ và bị đề nghị thu hồi.
- `VD-N1c` chỉ thử khi Minh **đã** được ánh xạ.
- `employeesLeftBy` chỉ trả mã người (`announcement.repo.ts:188`), không có ngày làm việc cuối.

**Chữ thay (ô _Xóa khi_ của hàng người đã nghỉ), nối vào sau _lấy ánh xạ kết thúc sau cùng_:**

> …; với ánh xạ đã kết thúc thì chỉ xóa ngày dùng **tới hết ngày làm việc cuối** của người đó, và chỉ dòng của lượt nhập có `coverage_from` không sau ngày đó. Ngày sau đó có thể là của người khác, giữ tới mốc 6 tháng.

**PLAN:** đổi `employeeIds` thành `leavers: readonly { employeeId: string; leftOn: BusinessDate }[]` ở `deleteDaysOfLeavers`, `deleteRowsOfLeavers`. Thêm `OrganizationReadApi.leaversBy(day): Promise<{ employeeId; leftOn }[]>` cạnh `employeesLeftBy`, cùng câu đọc, không đổi hàm cũ.
Thêm `VD-N1p` | _như ví dụ trên, chưa ánh xạ cho Minh_ | _Chạy 30/10_ | _Ngày tới 30/09 mất; ngày tháng 10 còn nguyên_ | integration. `MUT-N1e` thêm: _bỏ giới hạn ngày làm việc cuối_ ⟹ `VD-N1p`.

### R-3 | Required | PLAN Task 1, _Tạo ra_: `retention-cutoff.policy.ts` ở gốc module `usage` vi phạm hai luật

- `optimization` cần mốc này (bước 6), nhưng module khác chỉ được vào qua `public/` (`.dependency-cruiser.cjs`, luật `public-door-only`) ⟹ `pnpm arch:check` đỏ.
- Gốc module chỉ được có `README.md`, `*.module.ts` và tệp mang tên module (`docs/rules/module-structure.md`, luật R5) ⟹ gate `module-layout` đỏ.

**Chữ thay:** _`usage/public/usage-retention.policy.ts` (cạnh `evidence-freshness.policy.ts`): chuyển `collectorCutoff`, `leaverCutoff` sang đây, đổi tên `usageCutoff`, `leaverCutoff`; phần collector và hai spec của nó import lại. Kiểm gate `policy-ownership`._

### R-4 | Required | PLAN Task 1 bước 5, `usage-evidence`: giữ khoảng cuối phải theo từng cặp nguồn và workspace

Khoảng bao phủ gắn với workspace, và luật thu hồi lọc theo workspace **sau** khi đọc (`evidence-workspace.policy.ts` `sourcesForWorkspace`).

- **Ví dụ.** Một nguồn Figma, hai workspace. Workspace A có báo cáo hôm qua, workspace B có báo cáo cuối cách đây 8 tháng. Nguồn vẫn còn khoảng của A nên luật _nguồn không còn khoảng nào_ không chạy; khoảng của B bị bỏ.
- Ghế ở B: danh sách khoảng rỗng ⟹ `coverage` là `null`. `usage-stale-notice.service.ts` gặp `coverage` trống thì bỏ qua (`if (!source.coverage) continue`) ⟹ không nhắc IT cho B. Lý do bỏ qua của ghế cũng đổi thành _không có báo cáo nào phủ workspace này_, là sai.

**Chữ thay:** _**Cặp (nguồn, workspace)** không còn khoảng nào (workspace trống tính là một cặp) thì giữ đúng khoảng cuối cùng của cặp đó, nguyên ngày, để vẫn là `STALE` và vẫn nhắc IT._ `VD-N1n` thêm vế: _nguồn có hai workspace, một mới một cũ 8 tháng ⟹ vẫn nhắc cho workspace cũ_.

### R-5 | Required | PLAN Task 8: ba chỗ nối chưa làm được như đã viết

1. **`carryTo` gọi ở đâu.** `SubscriptionPeriodService` đã đủ 8 phụ thuộc, tiêm thêm `ContractSubscriptionService` là 9, đỏ `max-params`. Bước 3 chỉ nói _sau khi kỳ mới đã chèn_: nếu gọi ngay sau `insert` thì khóa hợp đồng (7c) đứng **trước** `workspace_emergency_seats` (7a) mà `recordNextLinesAndAudit` khóa sau đó, ngược bảng khóa.
2. **Xóa giá gốc khi sửa dòng.** `SubscriptionLineService` cũng đủ 8 phụ thuộc. Import `subscription.repo.ts` từ `subscription-line/` còn tạo vòng, vì `subscription/` đã import `subscription-line/` (luật R6). PLAN liệt kê `subscription.repo.ts` nhưng không nói dùng cách nào.
3. **`lockPeriod` không đọc giá gốc.** Câu SQL (`subscription-line.repo.ts:422–432`) không chọn `original_unit_price_minor`, `original_currency`, nên không biết kỳ có giá gốc hay không và không ghi được giá trị trước vào nhật ký.

**Chữ thay:**

> `carryTo` gọi trong `SubscriptionPeriodApi.recordNextPeriod`, ngay sau `periods.recordNext(...)`, cùng giao dịch (`SubscriptionPeriodApi` mới có 2 phụ thuộc). Lúc này đã qua tầng 7a và chưa tới tầng 8 (`assignments.carry`). Mọi nơi ghi kỳ kế đều đi qua hàm này.
> Xóa giá gốc: thêm `clearOriginalPrice(tx, subscriptionId)` vào `subscription-line.repo.ts`, ghi hai cột `NULL` và `updated_at = now()`. `lockPeriod` đọc thêm hai cột giá gốc.

Khi sửa `link`: khóa `FOR KEY SHARE` không thấy dòng nào thì **chưa** ném lỗi, để thứ tự lỗi như nay (hợp đồng không có trước, thuê bao không có sau).

### R-6 | Required | SPEC N11 dòng 108, PLAN `carriedOriginalPrice`: kỳ không có dòng thì điều kiện luôn đúng

Ba điều kiện đều nói về dòng. Khi kỳ cũ **không có dòng** thì `pairs` rỗng, số dòng 0 bằng 0, và _mọi dòng có đơn giá bằng dòng cũ_ luôn đúng. Nhánh này có thật: `resolveLegacyPricing` trả `resolved: []` khi `oldLines.length` là 0, và giá mới lấy từ `input.unitPrice` (`subscription-period.service.ts`). SPEC R1 cũng tính tới _kỳ cũ không có dòng_.

- **Ví dụ.** Kỳ cũ không có dòng, 4 USD, 100.000 đ. IT ghi kỳ kế 105.000 đ. Theo luật thì vẫn mang 4 USD sang; hóa đơn 4,2 USD bị báo lệch.

**Chữ thay dòng 108, thêm cuối:** _Kỳ cũ không có dòng nào ⟹ để trống._ PLAN: _`pairs` rỗng ⟹ `null`_, kèm một ca unit của `carriedOriginalPrice`.

### R-7 | Required | PLAN Task 6: đặt lớp mới trong `subscription-renewal/` tạo vòng capability

`assignment-list.service.ts` nằm ở `licensing/assignment/`, sẽ phải import `subscription-renewal/vendor-suspension/`. Nhưng `subscription-renewal` đã import `assignment` (`renewal-outcome.service.ts:18–19`) ⟹ vòng `assignment → subscription-renewal → assignment`, gate `capability-graph` đỏ (R6). Đường vào thư mục con của capability khác cũng bị luật `group-is-private` chặn ⟹ `arch:check` đỏ. Tách ra capability riêng mà vẫn dùng `SubscriptionRenewalRepo` thì vẫn vòng.

**Chữ thay:** _Tệp: mới `licensing/vendor-suspension/vendor-suspension.{policy,service,repo}.ts`, là một capability riêng, **không** import capability nào khác của `licensing`. `vendor-suspension.repo.ts` tự đọc `subscription_renewals` (`state = 'OUTCOME_RECORDED'`) theo danh sách thuê bao. Dữ kiện kỳ lấy từ `SubscriptionPeriodApi`._

### R-8 | Required | SPEC N17 dòng 149, PLAN Task 12: ứng dụng không có báo cáo trong 6 tháng, và nghĩa của `activeDates` rỗng

- `reportedUntil: BusinessDate` không cho trống. Có ánh xạ mà chưa có lượt nhập `COMPLETED` nào thì không có giá trị.
- Báo cáo cuối cách đây 8 tháng: mọi ngày dùng đã xóa, nhưng tệp vẫn ghi `reportedUntil` tháng 4 và `activeDates` rỗng. Lan đọc là _hãng báo tới tháng 4, tôi không dùng ngày nào_, là sai. Đây cùng loại lỗi mà N1 đang tránh.
- `activeWindows` có thể bắt đầu trước mốc (`window_from`) dù kết thúc trong 6 tháng; SPEC chưa nói cắt hay giữ.
- PLAN chưa nói tên ứng dụng lấy ở đâu; `usage` không đọc bảng của `catalog`.

**Chữ thay SPEC:**

> `reportedUntil` là ngày cuối mà báo cáo đã xác nhận của ứng dụng đó phủ tới. **Không báo cáo nào phủ tới mốc 6 tháng trở lại đây ⟹ không có dòng cho ứng dụng đó.** Có báo cáo mà không có ngày dùng ⟹ vẫn có dòng, `activeDates` rỗng. `activeWindows` lấy khoảng có ngày cuối trong 6 tháng, `from` cắt ở mốc. Mô tả API ghi: rỗng nghĩa là báo cáo của hãng không ghi ngày nào, không phải kết luận _không dùng_.

**PLAN bước 2:** _tên ứng dụng lấy bằng `CatalogApi.getCollectorApplications(ids)`, như `usage-employee-view.service.ts`_. `VD-N17b` thêm vế: _Lan có ánh xạ Notion, báo cáo cuối cách đây 8 tháng ⟹ không có dòng Notion_.

### R-9 | Required | SPEC N14 dòng 126, PLAN Task 13: `lan` và `moi` làm mất cảnh báo đúng

Đã chạy luật 0.4 trên mã thật, Request 12 tháng:

| Câu | Mã hôm nay | Luật 0.4 | Đúng ra |
| --- | --- | --- | --- |
| _Cấp cho Lan 3 tháng để làm dự án_ | `CONTRADICTS` | **`SILENT`** | mâu thuẫn |
| _Thay Lan 3 tháng nghỉ thai sản_ | `CONTRADICTS` | **`SILENT`** | mâu thuẫn |
| _Du an moi 3 thang_ (dự án mới) | `CONTRADICTS` | **`SILENT`** | mâu thuẫn |

`Lan` là tên người, bộ demo có Đỗ Thị Lan; `moi` không dấu cũng là _mới_. Đây đúng lý do SPEC đã bỏ `hàng`.

**Chữ thay gạch đầu dòng thứ nhất:**

> - ngay trước là một từ trọn: `once`, `twice`, `times`, `every`, `each`, `per`, `mỗi`, `lần`; hoặc là _số + `lan`_ (_2 lan mot tuan_);

và: _Không dùng `hàng`, `hằng`, `moi`, và `lan` đứng một mình: `Lan` là tên người, `moi` không dấu cũng là `mới`._

Đã chạy lại với luật này: mọi câu của `VD-N14a`, `VD-N14b` đúng, ba câu trên giữ `CONTRADICTS`. Thêm vào `VD-N14b`: _Cấp cho Lan 3 tháng_, _Du an moi 3 thang_. `MUT-N14` thêm: _`lan` không cần số đứng trước_ ⟹ `VD-N14b`.

### Nit của readiness

| Mã | Chỗ | Vấn đề | Chữ thay |
| --- | --- | --- | --- |
| R-10 | SPEC R1 dòng 162, 167; PLAN `PlanAmount.count` | Thuê bao hủy có hai dòng thuộc hai ứng dụng: `cancellationCount` ở đầu là 1 hay 2? SPEC đòi tổng các dòng bằng số ở đầu | _`cancellationCount` và `unpricedCount` của phần hủy đếm theo **dòng thuê bao** (mỗi gói bị hủy là một lần)_ |
| R-11 | `VD-N11e` | Kỳ kế mang cam kết của kỳ cũ; cam kết 1 tháng mà trả năm thì bị từ chối (`assertPoolTerms`) nên không dựng được test | _GitHub **cam kết 12 tháng**, trả tháng 4 USD …_ |
| R-12 | SPEC N1 dòng 43 | Lượt xác nhận bắt đầu sát giờ hết hạn đang giữ khóa lượt nhập, lượt dọn vẫn xóa được dòng, xác nhận đọc 0 dòng và không báo lỗi | _`PREVIEW` đã quá `expires_at` **ít nhất một ngày**_ |
| R-13 | PLAN Task 1 bước 6 | `lastActiveDate` `null` làm `contradictionsOf` coi mọi lần đổi ánh xạ cũ là _sau ngày dùng cuối_, độ tin cậy có thể tụt | _Với ca này, so tín hiệu trái chiều với ngày trước mốc một ngày thay cho `null`_; `VD-N1i` thêm _cùng độ tin cậy_ |
| R-14 | SPEC N16 | Chưa nói mã lạ, mã trùng, ô tên trống | _Mã không có trong hệ thống, dòng trùng mã, ô tên trống: đã là lỗi, không thêm cảnh báo này_ |
| R-15 | SPEC N16 | `expected`, `actual` trước nay luôn là số tiền; FE định dạng tiền sẽ ra lỗi hiển thị | Ghi vào `FE-HANDOFF.md`: _mã `LINE_NAME_CHANGED` có hai trường này là **chữ**_ |
| R-16 | PLAN Task 12 | `PersonalDataPayload`, chú thích _seven sections_, `personal-data.service.spec.ts`, `personal-data.http-spec.ts` cũng phải đổi | Thêm vào dòng **Tệp** |

### Đủ để làm ngay
Task 2, 3, 4, 5, 9, Task 11 bước 1 và 2. Task 10 sau khi chốt R-10.

---

## Kiểm lại 0.4 đã sửa đủ lượt 0.3 chưa

| Điểm 0.3 | Kết quả ở 0.4 |
| --- | --- |
| D-1 Critical | Sửa đúng hướng, nhưng luật rộng quá: xem `R-1` |
| D-2, D-4, D-6, D-7 | Đủ |
| D-3 | Đủ ý, còn hai nghĩa: `C-1` |
| D-5 | Thứ tự khóa đã chốt và đúng; thiếu chỗ gọi `carryTo`: `R-5` |
| D-8 | **Chưa đủ:** `I-1` |
| C-1, C-3 → C-8 | Đủ |
| C-2 | Đã bỏ `hàng`; `lan`, `moi` (chính lượt trước đề xuất) lại gây lỗi cùng loại: `R-9` |
| R-1, R-2, R-4 → R-7 | Đủ (R-1 còn Nit `R-10`) |
| R-3 | Đủ cho nguồn một workspace; thiếu nhiều workspace: `R-4` |

## Đã kiểm và ĐÚNG

- `carriedOver` đã mang sẵn `software`, `plan` (`carriedFormRows`); chỉ kiểu `VersionFormFacts` đang giấu đi. Thêm mã cảnh báo không làm hỏng bản đã lưu, vì schema chỉ rộng ra.
- `SPEND_REJECTED` có trong `REASON_KINDS`; `detail` chưa có `reason`. `baselineRows` đúng là `hasSuccessor: row.renewedBy !== null`.
- `CHECK` của `ghost_seat_recommendations` cho `G4` có `last_active_date` trống; `evidence` cũng nhận `null`.
- `personId()` giữ nguyên JSON schema: `z.uuid()` và `z.uuid().toLowerCase()` cho cùng kết quả, kể cả trong mảng và có `meta`. Mã viết hoa được đưa về chữ thường.
- Lệnh tìm của Task 3 cho 144 dòng, bắt được cả mảng và `primaryOwnerEmployeeId`.
- `personal` có hai nơi gọi, 188 và 507. `updateLineIn` đang khóa `'SHARE'`. `recordNext` đang ghi `originalPrice: null`.
- `link` sau khi sửa cùng chiều với kỳ kế: kỳ cũ khóa `FOR UPDATE` xung với `FOR KEY SHARE`. `unlink` chỉ xóa dòng nối nên không cần khóa thuê bao.
- `NO KEY UPDATE` ngay từ đầu tránh nâng khóa; hai người sửa dòng cùng kỳ sẽ xếp hàng.
- Phép tính: `VD-R1a` (88,5; 84; 66; 27 triệu), `VD-R1d` 30.000.000, `VD-R1f` 40, 75, 16,7, `VD-R1i` 400.000. Mốc ngày: 02/09 → 02/03; 30/10 → 30/04 và 30/09; tệp nhân viên đóng 01/11 mất từ 02/12.
- Ba con số không bị cộng ở bất kỳ trường nào của câu trả lời; bậc `MONITOR` bị loại đúng `D31-20`.
- `feat/ai-90` chưa vào `dev`. Có đúng 9 `it.skip` ở `test/flows`.
- Quyết định `D31-6`, `D31-10` → `D31-12`, `D31-16` → `D31-21` khớp với chữ trong SPEC, trừ hai chỗ ở `R-1` và `I-1`.

## Chỗ cần Owner chọn

Không có câu bắt buộc. Hai điểm nên **báo cho Owner biết** vì chạm quyết định cũ:

1. `R-1` thu hẹp `D31-19` về đúng ca _ngày đó đã xóa_. Ghế chưa từng có số liệu nào bị xóa vẫn ghi _chưa từng dùng_, và demo giữ được ca này.
2. `I-1` vẫn giữ `D31-21` (chuyển cho người đang phụ trách), nhưng đổi người trong vòng khoảng một giờ thay vì ngay lúc bàn giao.

## Phần chưa kiểm được

- Không chạy test, không dựng PostgreSQL. Các kết luận về khóa, `max-params`, vòng capability là đọc luật và mã, chưa chạy `pnpm lint`, `arch:check`, `test:gates` trên mã sửa.
- `R-1`: hai ca `G3` của demo suy từ bộ dữ liệu và SPEC 7A; 7A chưa code nên chưa nạp thử.
- `R-6`: chưa xác định có kỳ nào không có dòng trong dữ liệu thật; migration `20261203000100` đã tạo dòng cho mọi thuê bao `K2` loại `TERM`, nên ca này hiếm.
- `VD-N7a`: chưa đọc hết các job chạy ngày 01/10, chưa chắc không job nào đóng quyền trước lúc đọc nhãn.
- N4: chưa đọc từng bước hai luồng, chưa đối chiếu tiền trả về với bản xem trước.
- Task 3: chưa tách 144 dòng thành đầu vào và trả lời.
- Nhánh R2 của Bảo và phần B của Neon chưa gộp; số dòng có thể đổi.
