# PLAN Đợt 6 lát I — kho, workspace, số liệu dùng

- **Bản:** 0.8 (27/12/2026), theo [SPEC-D6-I.md](SPEC-D6-I.md) 0.8: chỉ mục 6 (I6) đổi. **Chưa giao.** Tên tệp phần `licensing` đã kiểm ở `origin/dev` `f40d30661`; phần `usage` coder kiểm lại sau khi 5B đã vào `int/d6-dev`.
- Ba nhánh: `feat/d6-i1-workspace` (I1, I2), `feat/d6-i3-import-workspace` (I3, khi 5B đã vào `int/d6-dev`) và `feat/d6-i2-usage` (I4, I6, I7), bắt đầu theo [PLAN-D6](PLAN-D6.md) mục 1a. Bảo làm hai nhánh đầu, Neon làm nhánh cuối; I3 và I4 cùng thêm migration ở `usage`, nhánh gộp sau đổi mốc thời gian.
- Trước khi viết dòng đầu: `git grep` lại từng tên dưới đây trên `dev` lúc đó. Lệch ⟹ GAP (d).

## 0. Trần gate

25 tệp mỗi thư mục, 500 dòng mỗi tệp, 60 dòng mỗi hàm. **Đang đúng 25:** `licensing/provisioning/tasks/`, `licensing/provisioning/`, `licensing/public/`, `licensing/assignment/`, `optimization/usage-rules/`, `catalog/public/`, `budgets/budget/`, `notifications/inbox/notification-text/`. Không thêm tệp vào tám thư mục này. Constructor đã đủ 8: `VendorImportService`, `ProvisioningGrantWriter`. `licensing/provisioning/provisioning-task.repo.ts` còn khoảng 3 dòng mã là chạm trần 500, thư mục đã đủ 25 tệp ⟹ chuyển `countPendingGrantTasksOfPlan` sang tệp mới `licensing/shared-pool/shared-pool-pending.repo.ts`; `SeatPurchaseRouteService` đã đủ 8 tham số nên gọi qua `SharedPoolService`. `SharedPoolService` nhận thêm `WorkspaceApi` (tham số thứ 7) và repo này (thứ 8, đủ trần). Không đặt repo ở `seat-purchase/`: thư mục đó đã import `shared-pool`, gate `capability-graph` đỏ. `provisioning-grant-writer.service.ts` còn khoảng 50 dòng.

## 1. I1 — chọn đúng workspace (chỉ `K2`)

**Tệp:** `catalog/public/catalog.types.ts`, `catalog/subscription/subscription-granting.repo.ts`, `catalog/public/workspace.api.ts`, `licensing/shared-pool/shared-pool.policy.ts`, `shared-pool.service.ts`, `shared-pool.errors.ts`, `licensing/provisioning/provisioning.http-errors.ts`, `tasks/provisioning-tasks.controller.ts` (mô tả lỗi), `tasks/provisioning-grant-writer.service.ts`, `licensing/seat-purchase/seat-purchase-route.service.ts` và hai spec của nó, `licensing/shared-pool/shared-pool-pending.repo.ts`, `shared-pool.types.ts` (mới), `licensing/provisioning/provisioning-task.repo.ts`.

```ts
// catalog.types.ts — PoolSubscription thêm một trường; GRANTABLE_LINE_SELECT đọc subscription.workspaceId
workspaceId: string | null;

// workspace.api.ts
namesOf(workspaceIds: readonly string[], tx?: DbTx): Promise<Map<string, string>>;

// shared-pool.types.ts (mới); policy và errors cùng import từ đây, nếu không hai tệp import vòng
export interface WorkspaceChoice { workspaceId: string | null; subscriptionId: string; freeSeats: number }
// shared-pool.policy.ts
/** Mọi dòng thuộc một workspace ⟹ null; từ hai ⟹ mỗi workspace một phần tử: subscriptionId do choosePoolLine chọn trong nhóm, freeSeats cộng cả nhóm; xếp theo dòng tạo sớm nhất của nhóm. */
export function workspaceChoicesOf(candidates: readonly PoolSubscription[], stock: PoolStock): WorkspaceChoice[] | null;

// shared-pool.errors.ts
export class WorkspaceChoiceRequiredError extends Error {
  constructor(readonly workspaces: ReadonlyArray<WorkspaceChoice & { name: string | null }>);
}
```

- `WorkspaceApi` đang là provider nhưng **chưa export**: thêm vào `exports` của `CatalogModule`. Sửa các chỗ `new SharedPoolService(` trong spec.
- `findGrantableOfPlans` dựng `PoolSubscription` ở **hai** nhánh, nhánh thuê bao không có dòng có `select` riêng: đọc `workspaceId` ở cả hai. Cấm điền `null` cố định.

- [ ] VD-I1, I1b, I1c đỏ trước (`test/integration/licensing/`), và unit cho `workspaceChoicesOf`: hai dòng cùng workspace ⟹ `null`; hai dòng đều `workspaceId = null` ⟹ `null`; một dòng `null` và một dòng có workspace ⟹ hai phần tử; A có hai dòng, B một dòng ⟹ hai phần tử.
- [ ] `SharedPoolService.chooseLine`, nhánh `K2`: gọi `workspaceChoicesOf` trước `choosePoolLine`; khác `null` ⟹ ném `WorkspaceChoiceRequiredError`. Nhánh `K4`, `K1`, `K5` không đổi.
- [ ] `chosenLinesOfPlans` và `chosenK2LineContext` là **ước tính để đọc**: giữ `choosePoolLine`, không ném. Ghi chú thích nói rõ điều đó.
- [ ] Ánh xạ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces[]`; ví dụ OpenAPI; câu tiếng Việt trong `src/app/messages/`.
- [ ] Bước hoàn tất chỉ gọi `chooseLine` cho `K4` (`provisioning-grant-completion.service.ts`), nên tác vụ `K2` đã giữ seat không bị hỏi lại. VD-I1c khóa điều này.
- [ ] MUT-I1. Commit `feat(licensing): ask for the workspace when a plan is served by several`.

**Mua thêm theo workspace (`D25-40`), commit riêng:**

```ts
// shared-pool.policy.ts — PoolStock thêm inRevocationBySubscription: ReadonlyMap<string, number>
/** Kho của một workspace; workspaceId null là một nhóm riêng. */
export function stockOfWorkspace(stock: PoolStock, workspaceOf: ReadonlyMap<string, string | null>, workspaceId: string | null): PoolStock;
// SharedPoolService: kho của workspace chứa subscriptionId và các thuê bao cùng workspace, luôn gồm chính subscriptionId
workspaceStockOf(tx: DbTx, input: { planId: string; subscriptionId: string; day: BusinessDate }): Promise<{ stock: PoolStock; subscriptionIds: string[] }>;
```

- [ ] Workspace của thuê bao được cấp luôn đọc bằng `WorkspaceApi.workspaceOfSubscription`, **không** tra trong danh sách thuê bao còn cấp được: thuê bao đã quyết hủy không có trong đó, tra ra trống thì thành nhóm riêng và cho mua nhầm.
- [ ] `SharedPoolService.judgePurchase` (chỉ `K2`) nhận thuê bao đã chọn, xét trên kho của workspace. `stock` trả về vẫn là của cả gói, nên `freeSeatsInPool` của 409 `SEAT_CAPACITY` không đổi. Khi chặn mua, `freeSeats` và `subscriptionIds` của 409 `PURCHASE_NOT_ALLOWED` và của nhật ký `PURCHASE_REFUSED` là số **của workspace**. Sửa mô tả `PURCHASE_NOT_ALLOWED`, `STOCK_AVAILABLE` trong OpenAPI: _còn chỗ trong cùng workspace_.
- [ ] `verifyStock` nhận thêm `subscriptionId` (`context.period.id`, khi đổi gói là `newContext.period.id`) và gọi `workspaceStockOf`; dùng cho cả mua thẳng và `validateSwitchPurchase`.
- [ ] Đếm tác vụ đang chờ theo **workspace**, không theo `subscriptionIds`: đọc `subscription_id` của mọi tác vụ cấp đang mở của gói, đổi sang workspace bằng `WorkspaceApi.workspaceIdsOfSubscriptions` (khai ngay ở I1, I3 dùng lại); đếm tác vụ cùng workspace với thuê bao được mua, **hoặc chưa gắn thuê bao nào**. Tác vụ còn nằm ở kỳ trước của thuê bao vẫn được đếm. `W3-18` ở `seat-purchase-concurrency.integration-spec.ts` phải xanh mà không sửa kỳ vọng.
- [ ] Kỳ vọng cũ bị thay (`D25-37` điểm 7): `pool-grant-avoided-cost.integration-spec.ts` ca `P0-05, QĐ-115c`. Giữ hai workspace: cấp không nêu thuê bao ⟹ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces` có đúng hai phần tử, `subscriptionId` là `older` rồi `newer`. Luật _dòng cũ nhất còn chỗ trước_ trong một workspace do VD-I1b và unit của `choosePoolLine` giữ.
- [ ] `K4` không đổi.
- [ ] VD-I1d, I1e, I1f, I1g, MUT-I1b, I1c. Test cũ đổi: `provisioning-pool-purchase.integration-spec.ts` ca `BR-MF1-09a (AC-2)` _even in another subscription of it_ ⟹ dựng hai thuê bao **cùng** workspace theo cách của VD-I1e; tìm thêm ca tương tự ở test của `seat-purchase`.

## 2. I2 — đã có seat cùng gói ở workspace khác

**Hiện trạng:** DB chỉ cấm trùng người trong **cùng thuê bao** (`license_assignments_personal_no_overlap`), nên hai workspace thì ghi được. `POST /role-rights` thì chặn theo **gói** (`personalOfPlan` ⟹ 409 `ALREADY_HELD`). `role-rights` **giữ nguyên** luật chặn này (`D24-47`), không sửa.

**Tệp:** `licensing/shared-pool/other-workspace-seats.service.ts` (mới) + spec; `provisioning.dto.ts`, `tasks/provisioning-grant.policy.ts`, `tasks/provisioning-grant.service.ts`.

```ts
export interface OtherWorkspaceSeat { workspaceId: string; name: string }
/** Seat `K2` còn hiệu lực hôm nay của người này, cùng gói, ở workspace khác `subscriptionId`; xếp theo tên. */
otherWorkspacesOf(input: { employeeId: string; planId: string; subscriptionId: string; today: BusinessDate }, tx?: DbTx): Promise<OtherWorkspaceSeat[]>;
```

- `ProvisioningGrantService` (tham số thứ 8) gọi hàm này **sau** khi ghi xong; `tx` tùy chọn. Không phải `K2` hoặc là tài khoản dịch vụ ⟹ bỏ qua. Bấm lại ⟹ `warnings: []`, `otherWorkspaces: []`. Câu đọc ở `other-workspace-seats.repo.ts` cùng thư mục, trả các `subscriptionId`; workspace và tên lấy qua `WorkspaceApi`. `tasks/provisioning-tasks.controller.ts` đang trả đúng `{ task, warnings }` ⟹ thêm `otherWorkspaces`.
- [ ] `GrantResponseDto`: `warnings` thêm giá trị `SAME_PLAN_OTHER_WORKSPACE`; thêm `otherWorkspaces: {id, name}[]`, rỗng khi không có.
- [ ] VD-I2; ca không có seat nơi khác ⟹ `warnings` không có mã này.

## 3. I3 — tệp thành viên gắn workspace

Độ cũ (`stale`), ngày bao phủ (`windows`) và quyền kết luận vắng mặt hiện tính **gộp cả nguồn**. Chỉ lọc danh sách vắng mặt là chưa đủ: tệp mới của workspace A làm nguồn _còn mới_, và kéo theo kết luận về người ở workspace B. Vì vậy phải thu hẹp cả ba theo workspace của từng seat.

**Migration** `usage_import_workspace`: `usage_imports.workspace_id uuid NULL REFERENCES workspaces(id) ON DELETE RESTRICT`, chỉ mục `(source_id, workspace_id, status)`. Không điền dữ liệu cũ.

**Nhập (`usage/vendor-import/`):**

```ts
// catalog/public/workspace.api.ts; câu đọc ở catalog/workspace/workspace.repo.ts.
// Workspace có ít nhất một dòng của gói K2 thuộc ứng dụng phục vụ `today` theo isLineServingOn (dòng RENEWED có closed_on >= today vẫn tính),
// hoặc một thuê bao K2 không có dòng, ACTIVE, chưa đóng, `today` trong kỳ.
// KHÔNG chép điều kiện closedOn: null của findDeclaredAdminEmployeeIdsOfApplication: ghi trước kỳ sau sẽ làm workspace biến mất.
servingOfApplication(applicationId: string, today: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; name: string }>>;

// vendor-import/workspace/import-workspace.policy.ts (thư mục mới)
export type ImportWorkspaceDecision =
  | { ok: true; workspaceId: string | null }
  | { ok: false; problem: 'WORKSPACE_REQUIRED' | 'WORKSPACE_MISMATCH' };
/** Workspace hiệu lực của một lần nhập: giá trị đã lưu, hoặc workspace duy nhất đang phục vụ. */
export function effectiveWorkspaceOf(workspaceId: string | null, serving: readonly { id: string }[]): string | null;
export function decideImportWorkspace(given: string | undefined, serving: readonly { id: string }[]): ImportWorkspaceDecision;
```

`servingOfApplication` chỉ trả vế _dòng phục vụ hôm nay_. `usage/usage-evidence/serving-workspace.service.ts` (mới; `import-workspace.service.ts` và `UsageEvidenceService` cùng gọi) ghép thêm vế _còn người giữ seat_: `LicensingGhostSeatApi.listSeatsForRules({ asOf: today, applicationIds: [applicationId] })`, lấy `subscriptionId` của seat `K2`, đổi sang workspace bằng `WorkspaceApi.workspaceIdsOfSubscriptions`, bỏ trùng. Dùng cho cả lúc nhập, lúc xác nhận và `servingWorkspaceIds`.

| `given` | Số workspace đang phục vụ | Kết quả |
| --- | --- | --- |
| không | 0 | `null`, như nay |
| không | 1 | workspace đó |
| không | ≥ 2 | `WORKSPACE_REQUIRED` |
| có, trong danh sách | bất kỳ | workspace đó |
| có, ngoài danh sách | bất kỳ | `WORKSPACE_MISMATCH` |

- [ ] `uploadUsageImportBodySchema.workspaceId` tùy chọn; `UsageImportFileProblem` thêm hai mã; trả 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`, `USAGE_IMPORT.WORKSPACE_MISMATCH`. Ghi vào audit `USAGE_IMPORT.UPLOADED` và trả `workspace: {id, name} | null` ở chi tiết, danh sách lần nhập.
- [ ] Hai lần nhập cùng workspace khi `effectiveWorkspaceOf` bằng nhau, kể cả cùng `null`; `serving` đọc trong giao dịch xác nhận. Dùng cho `completedOverlapping` (thay bản cũ) và `judgeRoster`.
- [ ] Tệp danh sách đi kèm (`rosterImportId`) phải cùng workspace; khác ⟹ `ROSTER_INVALID` với `reason: 'WORKSPACE'`. Kiểm ở `judgeRoster` (`RosterCandidate` thêm `workspaceId`), cả lúc tải và lúc xác nhận.
- [ ] `vendor-import/workspace/import-workspace.service.ts` (mới): `decide(applicationId, given, today, tx?)`, `namesOf(ids)`. Tiêm vào `VendorImportPreviewService` (đang 4 tham số; `upload` gọi qua `previews`) và `VendorImportWriteService` (đang 7). `ImportRecord`, `ImportView` thêm `workspaceId`; controller lấy tên cho cả bốn route đang dùng `importToWire`; danh sách lấy tên một lần cho cả trang.
- [ ] `POST /usage-imports` khai thân bằng `@ApiBody` viết tay: thêm `workspaceId` ở đó, thêm hai mã vào `USAGE_IMPORT_ERROR_EXAMPLES` và `UPLOAD_ERRORS`.
- [ ] Lúc xác nhận **không** quyết lại workspace: dùng giá trị đã lưu.

**Kết luận:**

```ts
// usage/public/usage-evidence.types.ts — mỗi phần tử của EvidenceSource.windows thêm
workspaceId: string | null;
// ApplicationUsageEvidence thêm: các workspace đang phục vụ ứng dụng ở ngày asOf
servingWorkspaceIds: string[];

// optimization/usage-rules/workspace/evidence-workspace.policy.ts (thư mục mới)
/** Bằng chứng như người giữ seat ở `workspaceId` thấy. Ngày có hoạt động giữ nguyên; windows, coverage, ageDays, stale tính lại. */
export function sourcesForWorkspace(
  sources: readonly EvidenceSource[],
  seat: { workspaceId: string | null },
  servingWorkspaceIds: readonly string[],
  asOf: BusinessDate,
): EvidenceSource[];
```

Luật của `sourcesForWorkspace`, cho nguồn `VENDOR`; nguồn `COLLECTOR` giữ nguyên:

1. Cửa sổ có `workspaceId` ⟹ giữ khi bằng workspace của seat.
2. Cửa sổ `null`: ứng dụng có 0 workspace ⟹ giữ (như nay). Có 1 ⟹ coi là workspace đó, so như luật 1. Từ 2 ⟹ bỏ.
3. Hết cửa sổ ⟹ nguồn vẫn ở lại để ngày hoạt động còn được tính, nhưng `coverage = null`, `ageDays = null`, `stale = true`, `canConcludeAbsence = false`.
   Mọi nguồn `VENDOR` của seat đều có `coverage = null` ⟹ `evidenceGateOf` vẫn trả `STALE_SOURCE` nhưng `reason` là _no report covers the workspace of this seat_.
4. Còn cửa sổ ⟹ `coverage`, `ageDays`, `stale` tính lại từ các cửa sổ còn lại, dùng lại hàm của `usage-evidence.policy.ts` (đưa ra `usage/public`, không chép).

- [ ] `RuleSeat` không có workspace. Thêm `workspaceId: string | null` ở `licensing-ghost-seat.types.ts`. `WorkspaceApi` thêm `workspaceIdsOfSubscriptions(ids, tx?): Promise<Map<string, string | null>>`; `RuleSeatsFactsService.listSeats` gọi một lần cho cả danh sách. `K1` và seat không có thuê bao là `null`. **Không** thêm quan hệ `subscription` vào `select` của `rule-seats.repo.ts`: đó là quan hệ chéo module, gate `architecture-boundaries` đỏ.
- [ ] `UsageRulesService.application`: ứng dụng có workspace ⟹ xét `verdictOfSources(sourcesForWorkspace(…))` cho từng workspace, gọi `stale.tell` cho từng cặp (nguồn cũ có `coverage`, workspace). Có **từ hai** workspace ⟹ `USAGE_SOURCE_STALE` thêm tham số tùy chọn `workspaceName`, câu báo nêu tên workspace, khóa thêm đuôi `:<workspaceId>`. Có một hoặc không có workspace ⟹ câu báo và khóa như nay. Riêng việc **nhắc**, xét từng workspace: nguồn không còn cửa sổ nào của workspace đó mà có cửa sổ không gắn workspace ⟹ dùng các cửa sổ không gắn đó để tính `coverage`, `ageDays`, `stale`, rồi nhắc như trên, có tên workspace. Việc kết luận từng seat vẫn theo `sourcesForWorkspace`.
- [ ] `UsageRulesSeatService.assess` và `.judge`: dựng `freshApp.evidence.sources` qua `sourcesForWorkspace` trước `verdictOfSources`. Nhánh `K1` của `verdictOfSources` dùng cùng danh sách đã thu hẹp.
- [ ] `usage-negation.service.ts` chỉ đọc ngày hoạt động ⟹ **không** đổi. `snapshotOf` ghi các nguồn đã thu hẹp.
- [ ] VD-I3 → I3k; unit bảng cho `sourcesForWorkspace` và `decideImportWorkspace`. MUT-I3, I3b, I3c, I3d.

## 4. I4 — số liệu sai của Tool

**Migration** `usage_value_out_of_range`: `ALTER TYPE "IntakeRejectionReason" ADD VALUE 'VALUE_OUT_OF_RANGE'`, đứng một mình trong migration.

```ts
// ai-usage-day.policy.ts
export const MAX_RESPONSES_PER_TOOL_DAY = 50_000;
export const MAX_TOKENS_PER_TOOL_DAY = 20_000_000_000;
```

- [ ] Trong `evaluateDays`: xét **sau** lọc danh sách cho phép, **trước** `INVALID_COVERAGE`. Một công cụ vượt ⟹ từ chối cả ngày. Bằng đúng trần ⟹ nhận.
- [ ] Thêm mã vào mọi nơi liệt kê: `DayResult.reasonCode`, `aiUsageBatchResultSchema`, `RejectionReason` ở `intake-rejection.repo.ts`, `REASONS` ở `intake-rejection.controller.ts`. `recordUnlistedTools` chạy cho ngày bị từ chối vì trần như với `INVALID_COVERAGE`.
- [ ] **Phải ra sau Tool.** Biên nhận có mã lạ ⟹ Tool cũ dừng cả lượt với `bad_receipt`. SPEC-5A §3.4 đã có mã này. `int/d6-dev` chỉ vào `dev` khi điều phối xác nhận bản Tool có mã đó **đã phát hành**, ghi số phiên bản vào mô tả PR; coder không tự suy từ mã nguồn.

**Xóa số liệu:** thư mục mới `usage/ai-usage/correction/`.

```ts
// DELETE không mang thân ⟹ dùng POST
// POST /devices/{id}/usage-corrections   vai IT_ADMIN
body: { from: date; to: date; tool: AiToolKey; reason: string /* 1..500 */ }   // to - from <= 366 ngày
200 USAGE_CORRECTION.APPLIED { deletedDays: number }

UsageCorrectionService.apply(actor: AuthenticatedPrincipal, deviceId: string, input: UsageCorrectionInput): Promise<{ deletedDays: number }>;
AiUsageRepo.deleteDays(tx: DbTx, input: { registrationIds: readonly string[]; tool: AiToolKey; from: BusinessDate; to: BusinessDate }): Promise<number>;
```

- [ ] Phạm vi **ghi**: thêm `UsageOverviewScopeService.actingRegistrationsOfDevice(actor, deviceId)`, như `registrationIdsOfDevice` nhưng lấy phòng từ `OrganizationReadApi.getItAdminActingScope` (phụ trách hoặc làm thay còn dùng được, không gồm hàng đợi chung). Không dùng `getItAdminScope`, không dùng `getItAdminInChargeOfDepartment`.
- [ ] Thứ tự kiểm, chưa xóa gì: (1) máy không tồn tại ⟹ 404 `DEVICE.NOT_FOUND`; (2) **bất kỳ** lần giữ nào của máy, trong hay ngoài phạm vi, là của chính người gọi và có dòng của công cụ đó trong khoảng xóa ⟹ 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`; (3) không lần giữ nào trong phạm vi ghi ⟹ 403 `AUTHORIZATION.FORBIDDEN`; (4) xóa các lần giữ trong phạm vi ghi.
- [ ] `deleteDays`: khóa trước bằng `SELECT … ORDER BY registration_id, tool, usage_date FOR UPDATE`, rồi xóa đúng các dòng đó, vì lô của Tool cũng khóa theo thứ tự này. Số trả về đếm dòng cha; dòng theo tài khoản mất theo `ON DELETE CASCADE`.
- [ ] Cùng giao dịch: xóa, audit `COLLECTOR_DATA.CORRECTED` (thêm vào `audit-action-catalog-core.types.ts`), thông báo cho từng người giữ máy có dòng bị xóa (mã mới `COLLECTOR_DATA_CORRECTED`, theo cách thêm mã ở `notifications/inbox/`). Xóa 0 dòng ⟹ 200, `deletedDays: 0`, không audit, không thông báo.
- [ ] VD-I4 → I4e. MUT-I4, I4b, I4c. Test http quyền: IT phòng khác, IT làm thay, vai khác.

## 5. I5 — đã chuyển sang Đợt 5B

Không có việc.

## 6. I6 — KPI-1

```ts
// budgets/public/budgets-read.api.ts
/** Tiền phần mềm của năm, chia theo nơi chịu: phòng, phòng chưa có Cost Center, kho. Cùng nguồn với tổng quan năm. */
softwareSpendSplitOf(year: number): Promise<{ departmentMinor: bigint; withoutCostCenterMinor: bigint; poolMinor: bigint }>;
// dashboards/super-admin/kpi1.policy.ts
export function kpi1Of(split: { departmentMinor: bigint; withoutCostCenterMinor: bigint; poolMinor: bigint }): { ratioBp: number | null; poolMinor: bigint };
```

- [ ] Tách phần lấy `spent`, `yearTotals`, `yearFigures` trong `budget-table-view.service.ts` thành một hàm; `summary` và `softwareSpendSplitOf` cùng gọi. Có dòng ngân sách bằng tiền khác tiền báo cáo ⟹ dừng, GAP.
- [ ] `kpi1Of`: kho âm ⟹ 0; mẫu 0 ⟹ `null`; phần vạn, làm tròn xuống.
- [ ] `SuperAdminDashboard` thêm trường riêng `kpi1: { year: number; ratioBp: number | null; departmentMinor: string; withoutCostCenterMinor: string; poolMinor: string }` cạnh `calendar`; tiền là chuỗi, vì `bigint` làm `JSON.stringify` ném lỗi. **Không** nhét vào `sections`, vì mỗi phần ở đó chỉ mang số đếm. Sửa câu _never a total of spending_ trong chú thích của service và mô tả OpenAPI _no seat, approval or spending total_ của route.
- [ ] `DashboardsModule` nhập `BudgetsReadFacadeModule` (`BudgetsModule` không export `BudgetsReadApi`): chạy `pnpm arch:check`, `pnpm arch:graph`. Facade kéo theo vòng phụ thuộc ⟹ dừng, GAP.
- [ ] VD-I6 (so với số của `GET` tổng quan năm trong cùng test), I6b.

## 7. I7 — việc nhỏ

- **#25.** API đã trả `realisableOn`, `realisableAt` (`potential-saving.policy.ts`). Viết VD-I7b trước: thuê bao cam kết 1 tháng ⟹ `NEXT_BILLING` kèm ngày đầu kỳ tháng kế. Xanh ngay ⟹ GAP (d), chỉ bổ sung mô tả OpenAPI rằng tiền chỉ có từ ngày đó, và đưa câu hiển thị vào [FE-HANDOFF](FE-HANDOFF.md).
- **#38.** `IdentityService.resolve` và `endMapping`: `employeeId` (hoặc người của ánh xạ) bằng `actor.employeeId` ⟹ `UsageIdentityProblem` thêm `SELF_CHANGE_FORBIDDEN` ⟹ 403 `USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`. `endMapping`: đọc `findMapping(id)` không khóa; không có ⟹ `MAPPING_NOT_FOUND`; của chính mình ⟹ `SELF_CHANGE_FORBIDDEN`; rồi mới mở giao dịch. `dismiss` không nêu người ⟹ không đổi. Ánh xạ tự khớp khi nhập tệp không đổi. VD-I7, I7c, MUT-I7.

## 8. Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- licensing usage optimization
pnpm test:integration -- budgets dashboards notifications organization devices catalog
pnpm test:http && pnpm openapi:export
```

Hai lệnh `test:integration` chạy được song song trên CI, không chạy song song trên cùng một Postgres cục bộ. CI, nightly xanh ở đúng SHA cuối. README của `usage`, `optimization`, `licensing`, `catalog`, `budgets`, `organization`, `devices`, `dashboards`. Route và mã lỗi mới khai trong `test/support/openapi-example-route-codes-*.ts`.

## 9. Chỗ dễ sai

1. Người giữ hai seat cùng ứng dụng ở hai workspace: hai kết luận khác nhau, mỗi seat một.
2. Tệp của workspace A nhập hôm nay, tệp của B nhập hai tháng trước: seat ở B phải ra _nguồn đã cũ_, không phải _không dùng_.
3. Người giữ ChatGPT Plus (`K1`), công ty có workspace ChatGPT Business: vắng trong danh sách Business không nói gì về quyền Plus.
4. Workspace thứ hai được tạo **sau** khi đã có lần nhập `null`: lần nhập cũ hết quyền kết luận từ hôm đó, không cần sửa dữ liệu.
5. IT xóa số liệu trong lúc Tool đang gửi: gửi sau khi xóa thì ngày đó có lại số. Đúng luật, không cần khóa thêm.
