# PLAN Đợt 6 lát I — kho, workspace, số liệu dùng

- **Bản:** 0.3 (24/12/2026), theo [SPEC-D6-I.md](SPEC-D6-I.md) 0.3. **Chưa EGM, chưa giao.** Đọc mã ở `origin/dev` `735cbafd9`; phần `licensing` đối chiếu thêm `origin/feat/emergency-seat` `baef82c1a`.
- Hai nhánh: `feat/d6-i1-workspace` (I1 → I3) sau khi gói khẩn cấp vào `dev`; `feat/d6-i2-usage` (I4 → I7) sau khi 5A phần Tool đạt. Chạy nối tiếp, vì I3 và I4 cùng thêm migration ở `usage`.
- Trước khi viết dòng đầu: `git grep` lại từng tên dưới đây trên `dev` lúc đó. Lệch ⟹ GAP (d).

## 0. Trần gate

25 tệp mỗi thư mục, 500 dòng mỗi tệp, 60 dòng mỗi hàm. **Đang đúng 25:** `licensing/provisioning/tasks/`, `licensing/provisioning/`, `licensing/public/`, `licensing/assignment/`. Không thêm tệp vào bốn thư mục này. `provisioning-grant-writer.service.ts` 510 dòng tính cả dòng trống và chú thích: đo lại bằng gate trước khi thêm.

## 1. I1 — chọn đúng workspace (chỉ `K2`)

**Tệp:** `catalog/public/catalog.types.ts`, `catalog/subscription/subscription-granting.repo.ts`, `catalog/public/workspace.api.ts`, `licensing/shared-pool/shared-pool.policy.ts`, `shared-pool.service.ts`, `shared-pool.errors.ts`, `licensing/provisioning/provisioning.http-errors.ts`, `tasks/provisioning-tasks.controller.ts` (mô tả lỗi).

```ts
// catalog.types.ts — PoolSubscription thêm một trường; GRANTABLE_LINE_SELECT đọc subscription.workspaceId
workspaceId: string | null;

// workspace.api.ts
namesOf(workspaceIds: readonly string[], tx?: DbTx): Promise<Map<string, string>>;

// shared-pool.policy.ts
export interface WorkspaceChoice { workspaceId: string | null; subscriptionId: string; freeSeats: number }
/** Mọi dòng thuộc một workspace ⟹ null; từ hai ⟹ mỗi dòng một phần tử, xếp như choosePoolLine. */
export function workspaceChoicesOf(candidates: readonly PoolSubscription[], stock: PoolStock): WorkspaceChoice[] | null;

// shared-pool.errors.ts
export class WorkspaceChoiceRequiredError extends Error {
  constructor(readonly workspaces: ReadonlyArray<WorkspaceChoice & { name: string | null }>);
}
```

- [ ] VD-I1, I1b, I1c đỏ trước (`test/integration/licensing/`), và unit cho `workspaceChoicesOf`: hai dòng cùng workspace ⟹ `null`; hai dòng đều `workspaceId = null` ⟹ `null`; một dòng `null` và một dòng có workspace ⟹ hai phần tử.
- [ ] `SharedPoolService.chooseLine`, nhánh `K2`: gọi `workspaceChoicesOf` trước `choosePoolLine`; khác `null` ⟹ ném `WorkspaceChoiceRequiredError`. Nhánh `K4`, `K1`, `K5` không đổi.
- [ ] `chosenLinesOfPlans` và `chosenK2LineContext` là **ước tính để đọc**: giữ `choosePoolLine`, không ném. Ghi chú thích nói rõ điều đó.
- [ ] Ánh xạ 422 `PROVISIONING.WORKSPACE_CHOICE_REQUIRED`, `details.workspaces[]`; ví dụ OpenAPI; câu tiếng Việt trong `src/app/messages/`.
- [ ] Bước hoàn tất chỉ gọi `chooseLine` cho `K4` (`provisioning-grant-completion.service.ts`), nên tác vụ `K2` đã giữ seat không bị hỏi lại. VD-I1c khóa điều này.
- [ ] MUT-I1. Commit `feat(licensing): ask for the workspace when a plan is served by several`.

## 2. I2 — đã có seat cùng gói ở workspace khác

**Hiện trạng:** DB chỉ cấm trùng người trong **cùng thuê bao** (`license_assignments_personal_no_overlap`), nên hai workspace thì ghi được. `POST /role-rights` thì chặn theo **gói** (`personalOfPlan` ⟹ 409 `ALREADY_HELD`). `role-rights` **giữ nguyên** luật chặn này (`D24-47`), không sửa.

**Tệp:** `licensing/shared-pool/other-workspace-seats.service.ts` (mới) + spec; `provisioning.dto.ts`, `tasks/provisioning-grant.policy.ts`, `tasks/provisioning-grant.service.ts`.

```ts
export interface OtherWorkspaceSeat { workspaceId: string; name: string }
/** Seat `K2` còn hiệu lực hôm nay của người này, cùng gói, ở workspace khác `subscriptionId`; xếp theo tên. */
otherWorkspacesOf(tx: DbTx, input: { employeeId: string; planId: string; subscriptionId: string; today: BusinessDate }): Promise<OtherWorkspaceSeat[]>;
```

- [ ] `GrantResponseDto`: `warnings` thêm giá trị `SAME_PLAN_OTHER_WORKSPACE`; thêm `otherWorkspaces: {id, name}[]`, rỗng khi không có.
- [ ] VD-I2; ca không có seat nơi khác ⟹ `warnings` không có mã này.

## 3. I3 — tệp thành viên gắn workspace

Độ cũ (`stale`), ngày bao phủ (`windows`) và quyền kết luận vắng mặt hiện tính **gộp cả nguồn**. Chỉ lọc danh sách vắng mặt là chưa đủ: tệp mới của workspace A làm nguồn _còn mới_, và kéo theo kết luận về người ở workspace B. Vì vậy phải thu hẹp cả ba theo workspace của từng seat.

**Migration** `usage_import_workspace`: `usage_imports.workspace_id uuid NULL REFERENCES workspaces(id) ON DELETE RESTRICT`, chỉ mục `(source_id, workspace_id, status)`. Không điền dữ liệu cũ.

**Nhập (`usage/vendor-import/`):**

```ts
// catalog/public/workspace.api.ts — workspace có thuê bao ACTIVE đang chạy phục vụ một gói K2 của ứng dụng.
// Dùng đúng điều kiện "đang phục vụ" của PlanUsageRepo.findDeclaredAdminEmployeeIdsOfApplication.
servingOfApplication(applicationId: string, today: BusinessDate, tx?: DbTx): Promise<Array<{ id: string; name: string }>>;

// vendor-import/workspace/import-workspace.policy.ts (thư mục mới)
export type ImportWorkspaceDecision =
  | { ok: true; workspaceId: string | null }
  | { ok: false; problem: 'WORKSPACE_REQUIRED' | 'WORKSPACE_MISMATCH' };
export function decideImportWorkspace(given: string | undefined, serving: readonly { id: string }[]): ImportWorkspaceDecision;
```

| `given` | Số workspace đang phục vụ | Kết quả |
| --- | --- | --- |
| không | 0 | `null`, như nay |
| không | 1 | workspace đó |
| không | ≥ 2 | `WORKSPACE_REQUIRED` |
| có, trong danh sách | bất kỳ | workspace đó |
| có, ngoài danh sách | bất kỳ | `WORKSPACE_MISMATCH` |

- [ ] `uploadUsageImportBodySchema.workspaceId` tùy chọn; `UsageImportFileProblem` thêm hai mã; trả 422 `USAGE_IMPORT.WORKSPACE_REQUIRED`, `USAGE_IMPORT.WORKSPACE_MISMATCH`. Ghi vào audit `USAGE_IMPORT.UPLOADED` và trả `workspace: {id, name} | null` ở chi tiết, danh sách lần nhập.
- [ ] `VendorImportRepo.completedOverlapping` thêm `workspaceId: string | null` vào điều kiện (`null` chỉ khớp `null`): bản mới chỉ thay bản cũ cùng workspace.
- [ ] Tệp danh sách đi kèm (`rosterImportId`) phải cùng workspace; khác ⟹ `ROSTER_INVALID` với `reason: 'WORKSPACE'`. Kiểm ở `judgeRoster`, cả lúc tải và lúc xác nhận.
- [ ] Lúc xác nhận **không** quyết lại workspace: dùng giá trị đã lưu.

**Kết luận:**

```ts
// usage/public/usage-evidence.types.ts — mỗi phần tử của EvidenceSource.windows thêm
workspaceId: string | null;
// ApplicationUsageEvidence thêm: các workspace đang phục vụ ứng dụng ở ngày asOf
servingWorkspaceIds: string[];

// optimization/usage-rules/workspace-evidence.policy.ts (mới)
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
4. Còn cửa sổ ⟹ `coverage`, `ageDays`, `stale` tính lại từ các cửa sổ còn lại, dùng lại hàm của `usage-evidence.policy.ts` (đưa ra `usage/public`, không chép).

- [ ] `RuleSeat` không có workspace. Thêm `workspaceId: string | null` ở `licensing-ghost-seat.types.ts` và câu đọc của nó, lấy qua thuê bao; `K1` luôn `null`.
- [ ] `UsageRulesSeatService.assess` và `.judge`: dựng `freshApp.evidence.sources` qua `sourcesForWorkspace` trước `verdictOfSources`. Nhánh `K1` của `verdictOfSources` dùng cùng danh sách đã thu hẹp.
- [ ] `usage-negation.service.ts` chỉ đọc ngày hoạt động ⟹ **không** đổi. `snapshotOf` ghi các nguồn đã thu hẹp.
- [ ] VD-I3 → I3f; unit bảng cho `sourcesForWorkspace` và `decideImportWorkspace`. MUT-I3, I3b, I3c.

## 4. I4 — số liệu sai của Tool

**Migration** `usage_value_out_of_range`: `ALTER TYPE "IntakeRejectionReason" ADD VALUE 'VALUE_OUT_OF_RANGE'`, đứng một mình trong migration.

```ts
// ai-usage-day.policy.ts
export const MAX_RESPONSES_PER_TOOL_DAY = 50_000;
export const MAX_TOKENS_PER_TOOL_DAY = 20_000_000_000;
```

- [ ] Trong `evaluateDays`: xét **sau** lọc danh sách cho phép, **trước** `INVALID_COVERAGE`. Một công cụ vượt ⟹ từ chối cả ngày. Bằng đúng trần ⟹ nhận.
- [ ] Thêm mã vào mọi nơi liệt kê: `DayResult.reasonCode`, `aiUsageBatchResultSchema`, `RejectionReason` ở `intake-rejection.repo.ts`, `REASONS` ở `intake-rejection.controller.ts`. `recordUnlistedTools` chạy cho ngày bị từ chối vì trần như với `INVALID_COVERAGE`.
- [ ] **Phải ra sau Tool.** SPEC-5A §3.3: biên nhận có `reasonCode` ngoài bốn mã đã biết ⟹ Tool dừng cả lượt với `bad_receipt`. Tool bản T2 phải biết `VALUE_OUT_OF_RANGE` (xếp vào nhóm _gửi lại cũng không khác_) và đã phát hành, rồi I4 mới vào `dev`. Coder kiểm bằng cách tìm chuỗi này ở `ai_collector/be_uploader.py`; chưa có ⟹ dừng I4, báo.

**Xóa số liệu:** thư mục mới `usage/ai-usage/correction/`.

```ts
// DELETE không mang thân ⟹ dùng POST
// POST /devices/{id}/usage-corrections   vai IT_ADMIN
body: { from: date; to: date; tool: AiToolKey; reason: string /* 1..500 */ }   // to - from <= 366 ngày
200 USAGE_CORRECTION.APPLIED { deletedDays: number }

UsageCorrectionService.apply(actor: AuthenticatedPrincipal, deviceId: string, input: UsageCorrectionInput): Promise<{ deletedDays: number }>;
AiUsageRepo.deleteDays(tx: DbTx, input: { registrationIds: readonly string[]; tool: AiToolKey; from: BusinessDate; to: BusinessDate }): Promise<number>;
```

- [ ] Phạm vi: `UsageOverviewScopeService.registrationIdsOfDevice` là phạm vi **đọc**, gồm phòng phụ trách, phòng làm thay **và** phòng chưa có IT. Lệnh xóa chỉ nhận hai loại đầu: loại thêm phòng mà `getItAdminInChargeOfDepartment` trả `null`, trừ khi người gọi đang làm thay phòng đó. Cách kiểm người làm thay: theo `requireActingItAdmin` ở `licensing/provisioning/tasks/`. Máy không tồn tại ⟹ 404 `DEVICE.NOT_FOUND`. Không có lần giữ máy nào trong phạm vi ⟹ 403 `AUTHORIZATION.FORBIDDEN`.
- [ ] Một lần giữ máy trong phạm vi là của chính IT Admin và có dòng trong khoảng xóa ⟹ 403 `USAGE_CORRECTION.SELF_CHANGE_FORBIDDEN`, không xóa gì.
- [ ] Cùng giao dịch: xóa, audit `COLLECTOR_DATA.CORRECTED` (thêm vào `audit-action-catalog-core.types.ts`), thông báo cho từng người giữ máy có dòng bị xóa (mã mới `COLLECTOR_DATA_CORRECTED`, theo cách thêm mã ở `notifications/inbox/`). Xóa 0 dòng ⟹ 200, `deletedDays: 0`, không audit, không thông báo.
- [ ] VD-I4 → I4e. MUT-I4, I4b. Test http quyền: IT phòng khác, IT làm thay, vai khác.

## 5. I5 — xóa khi người giữ máy nghỉ việc

> **Bỏ khỏi Đợt 6**, đã làm trong Đợt 5B (`PLAN-DOT-5.md` T13). Giữ phần dưới để tra.

`usage` và `personnel` cùng tầng T6 nên không được gọi nhau. Nguồn ngày nghỉ là `organization_change_announcements`: dòng `EMPLOYEE_LEFT` ghi một lần cho mỗi người.

```ts
// organization/public/organization-history.api.ts
/** Người đang TERMINATED mà ngày nghỉ trước `day`. */
employeesLeftBefore(day: BusinessDate, tx?: DbTx): Promise<string[]>;
// devices/public/devices.api.ts
registrationIdsOfHolders(employeeIds: readonly string[], tx?: DbTx): Promise<string[]>;
// collector-retention.policy.ts
export const LEAVER_RETENTION_DAYS = 30;
export const leaverCutoff = (today: BusinessDate): BusinessDate => addDays(today, -LEAVER_RETENTION_DAYS);
// collector-retention.repo.ts — cùng ba bảng, cùng cỡ lô, lọc theo registration_id
deleteOfRegistrations(tx: DbTx, organizationId: string, registrationIds: readonly string[]): Promise<CollectorPurgeCounts>;
```

- [ ] Ranh giới: nghỉ 01/11, quét 01/12 (đủ 30 ngày) ⟹ **chưa** xóa; 02/12 ⟹ xóa.
- [ ] `purge` chạy phần 6 tháng như nay, rồi phần người nghỉ; mỗi lô một giao dịch; audit `COLLECTOR_DATA.PURGED` thêm `cause: 'HOLDER_LEFT'` (phần cũ ghi `cause: 'RETENTION'`).
- [ ] `intake_rejections.registration_id` có thể trống ⟹ dòng trống không thuộc phần này.
- [ ] VD-I5, I5b, I5c. MUT-I5.

## 6. I6 — KPI-1

```ts
// budgets/public/budgets-read.api.ts
/** Hóa đơn ghi sổ trong năm theo tháng dịch vụ, chưa thuế, tiền báo cáo. */
catalogMatchedSpendOf(year: number, tx?: DbTx): Promise<{ matchedMinor: bigint; outOfProcessMinor: bigint }>;
// dashboards/super-admin/kpi1.policy.ts
export function kpi1Of(input: { matchedMinor: bigint; outOfProcessMinor: bigint }): { ratioBp: number | null };
```

- [ ] Đọc một bảng `invoices`: `purchase_invoice_id` khác `null` ⟹ tử; `out_of_process_case_id` khác `null` ⟹ mẫu thêm. Lấy `net_minor`, `service_month` trong năm. Hóa đơn cũ có `service_month = null` lấy năm của `issued_on`. Dòng không có cả hai mã ⟹ không tính.
- [ ] `ratioBp` là phần vạn, làm tròn xuống; mẫu 0 ⟹ `null`. `invoices.currency` khác tiền báo cáo ⟹ dừng, GAP: hiện mọi dòng ghi VND.
- [ ] `SuperAdminDashboard` thêm trường riêng `kpi1: { year, ratioBp, matchedMinor, outOfProcessMinor }` cạnh `calendar`. **Không** nhét vào `sections`, vì mỗi phần ở đó chỉ mang số đếm. Sửa câu _never a total of spending_ trong chú thích của service.
- [ ] `DashboardsModule` nhập `BudgetsModule` (T8 → T5 hợp lệ): chạy `pnpm arch:check`, `pnpm arch:graph`.
- [ ] VD-I6, I6b.

## 7. I7 — việc nhỏ

- **#25.** API đã trả `realisableOn`, `realisableAt` (`potential-saving.policy.ts`). Viết VD-I7b trước: thuê bao cam kết 1 tháng ⟹ `NEXT_BILLING` kèm ngày đầu kỳ tháng kế. Xanh ngay ⟹ GAP (d), chỉ bổ sung mô tả OpenAPI rằng tiền chỉ có từ ngày đó, và đưa câu hiển thị vào [FE-HANDOFF](FE-HANDOFF.md).
- **#38.** `IdentityService.resolve` và `endMapping`: `employeeId` (hoặc người của ánh xạ) bằng `actor.employeeId` ⟹ `UsageIdentityProblem` thêm `SELF_CHANGE_FORBIDDEN` ⟹ 403 `USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN`. Kiểm trước khi khóa dòng. `dismiss` không nêu người ⟹ không đổi. Ánh xạ tự khớp khi nhập tệp không đổi. VD-I7, I7c.

## 8. Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- licensing usage optimization
pnpm test:integration -- budgets organization devices catalog
pnpm test:http && pnpm openapi:export
```

Bốn lệnh `test:integration` theo module chạy được song song trên CI, không chạy song song trên cùng một Postgres cục bộ. CI, nightly xanh ở đúng SHA cuối. README của `usage`, `optimization`, `licensing`, `catalog`, `budgets`, `organization`, `devices`.

## 9. Chỗ dễ sai

1. Người giữ hai seat cùng ứng dụng ở hai workspace: hai kết luận khác nhau, mỗi seat một.
2. Tệp của workspace A nhập hôm nay, tệp của B nhập hai tháng trước: seat ở B phải ra _nguồn đã cũ_, không phải _không dùng_.
3. Người giữ ChatGPT Plus (`K1`), công ty có workspace ChatGPT Business: vắng trong danh sách Business không nói gì về quyền Plus.
4. Workspace thứ hai được tạo **sau** khi đã có lần nhập `null`: lần nhập cũ hết quyền kết luận từ hôm đó, không cần sửa dữ liệu.
5. IT xóa số liệu trong lúc Tool đang gửi: gửi sau khi xóa thì ngày đó có lại số. Đúng luật, không cần khóa thêm.
6. Người nghỉ rồi vào làm lại bằng hồ sơ cũ: hết `TERMINATED` ⟹ không xóa.
