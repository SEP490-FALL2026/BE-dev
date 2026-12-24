# PLAN Đợt 6 lát H, I, J, K, L

- **Bản:** 0.2 (24/12/2026), theo [H](SPEC-D6-H.md), [I](SPEC-D6-I.md), [J, K, L](SPEC-D6-JKL.md) bản 0.2. **Chưa EGM, chưa giao.** Tên tệp ở `origin/dev` `65630bdf1`.
- Mức chi tiết: lát H và J đủ chữ ký hàm. Lát I, K, L đủ tệp, thứ tự, test, giới hạn; **chữ ký hàm** của ba lát này viết thêm khi tới lượt, trên `dev` lúc đó, vì các gói đang chạy còn đổi cùng những tệp này.

## 1. Nhánh, thứ tự, migration

| Nhánh | Phạm vi | Bắt đầu khi | Migration |
| --- | --- | --- | --- |
| `feat/d6-h-invoice` | H1–H5 | Lát B xong | H4: thêm giá trị enum mục đích tệp |
| `feat/d6-i1-workspace` | I1, I2, I3 | Gói khẩn cấp vào `dev` | `usage_imports.workspace_id` |
| `feat/d6-i2-usage` | I4, I5, I6, I7 | 5A phần Tool đạt | không |
| `feat/d6-j-flows` | J1–J4 | Bất cứ lúc nào | không (phiếu yêu cầu sửa làm sau demo, `D24-31`) |
| `feat/d6-k-ai` | K | AI Gói 4 vào `dev` | không |
| `test/d6-l-seed-tests` | L | Sau cùng, riêng #141 trước 01/01/2027 | không |

Hai nhánh cùng có migration ⟹ nhánh merge sau đổi mốc thời gian migration của mình cho lớn hơn. Mỗi thư mục tối đa 25 tệp. Đang đúng 25: `requests/purchase-invoice/`, `licensing/saas-issue/`, `licensing/provisioning/`, `licensing/public/` ⟹ thêm tệp vào thư mục con.

## 2. Lát H

| Task | Tệp chính | Test |
| --- | --- | --- |
| H1 | `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts` (gần 500 dòng ⟹ tách phần lô ra tệp con), dùng chung hàm với `lotStates` | VD-H1, H1b, H1c |
| H2 | `ai-assist/invoice-reading/` (đọc `sellerName`, kiểm nguyên văn); hàm thuần `sellerNameMatches(seller, vendor): boolean` trong `requests/purchase-invoice/`; `purchase-invoice.dto.ts` cờ mới | VD-H2, H2b, H2c; chạy lại bộ chấm AI |
| H3 | `requests/access-request/request-facts.service.ts` và các đường gửi khác; `requestable-plans`; `catalog/plan/plan.service.ts` cạnh `PlanK1AnnualHasRunningGrantsError` | VD-H3, H3b, H3c; một ca cho mỗi đường gửi |
| H4 | `requests/invoice-discrepancy/invoice-discrepancy-closure.service.ts`, `invoice-discrepancy-queue/*` | VD-H4; http 422 khi quá 3 tệp |
| H5 | `invoice-task/invoice-task-recipient.service.ts`; `catalog/subscription-line/subscription-line.repo.ts` | Đếm câu SQL; so kết quả cũ và mới trên cùng dữ liệu |

**Chữ ký:**

```ts
// H1 — requests/invoice-task/lot-invoice/unpaid-lot-query.service.ts (tách từ InvoiceTaskSweepService.collectUnpaidLotCandidates)
unpaidLots(today: BusinessDate, tx?: DbTx): Promise<UnpaidLot[]>;
interface UnpaidLot { lotId: string; planId: string; purchasedOn: BusinessDate; dueOn: BusinessDate; responsibleItAdminEmployeeId: string | null }

// H2 — requests/purchase-invoice/seller-name/seller-name.policy.ts
sellerNameMatches(seller: string, vendor: string): boolean;

// H3 — AssessmentInput thêm trường bắt buộc; renewal-request-writer truyền true, ba nơi còn lại truyền false
continuesHeldGrant: boolean;
// catalog/plan/: chặn đổi kiểu cấp, dùng lại lớp lỗi PlanK1AnnualHasRunningGrantsError
```

**Điểm phải giữ:**

- H1: `UnpaidInvoicePeriod.kind` vẫn chỉ có `SUBSCRIPTION`, `REQUEST`. `pageFor` và `countOf` gộp thêm `unpaidLots`, xếp chung thứ tự hiện có rồi mới chia trang; IT chỉ thấy lô mình phụ trách. Vòng phụ thuộc giữa `purchase-invoice/` và `invoice-task/`: chạy `pnpm arch:check` ngay sau khi tách; có vòng ⟹ đặt hàm ở `purchase-invoice/period-coverage/`.
- H3: bốn nơi gọi `assess`: `group-submission-facts`, `renewal-request-writer`, `request-intake/access-request`, `request-preview`. Trường bắt buộc để trình biên dịch chỉ ra nơi quên. `requestable-plans` lọc ở câu truy vấn của `requestable-software`, không lọc sau khi chia trang.
- H4: `InvoiceDiscrepancyClosureService.close` nhận `evidenceDocumentIds: string[]`, gắn tệp trong cùng giao dịch, sau `markClosed`. DTO dùng `evidenceDocumentIdsField('INVOICE_DISCREPANCY_EVIDENCE', 3)`.

## 3. Lát I

| Task | Tệp chính | Test |
| --- | --- | --- |
| I1 | `licensing/shared-pool/shared-pool.service.ts` `chooseLine`, `shared-pool.policy.ts`; hai nơi gọi ở `provisioning/tasks/`; mã lỗi ở `provisioning.errors.ts` | VD-I1, I1b, I1c |
| I2 | `licensing/provisioning/tasks/` kết quả cấp; `requests/grant-queue/` | VD-I2 |
| I3 | Migration; `usage/vendor-import/*`; nơi kết luận vắng mặt: `usage/usage-evidence/*`, `optimization/usage-rules/*` | VD-I3 → I3d. Viết VD-I3 đỏ trước để tìm đúng chỗ kết luận |
| I4 | `usage/ai-usage/ai-usage-day.policy.ts`, `ai-usage-batch.service.ts`; hằng số trần ở policy này; route xóa mới trong thư mục con `ai-usage/correction/` | VD-I4, I4b; http quyền: IT khác phòng, chính mình |
| I5 | `usage/collector-retention/*` | VD-I5; ca hồ sơ nghỉ đã hủy |
| I6 | `budgets/public` trả tử và mẫu; `dashboards/super-admin/*` | VD-I6; mẫu bằng 0 |
| I7 | `optimization` (chữ khuyến nghị), `usage/identity/*` | VD-I7 |

## 4. Lát J

| Task | Tệp chính | Test |
| --- | --- | --- |
| J1 | Mỗi module mở một hàm đọc ở `public/`; module ghép: `dashboards` hoặc module mới, chọn theo tầng của ADR-0019, chạy `pnpm arch:check` trước khi viết tiếp | VD-J1, J1b; test liệt kê khóa JSON cố định để trường mới không lọt ra |
| J2 | `dashboards/spending-approver/` | VD-J2 |
| J3 | `licensing/saas-issue/evidence-retention/`, khuôn `usage/vendor-account-review/vendor-account-evidence-retention.service.ts`; đăng ký job | VD-J3, J3b; job có chạy trong tiến trình API |
| J4 | #57 `optimization` bind điểm mở rộng của `personnel`; #95 `saas-issue-view.service.ts` `visible()`; #113 `budgets/budget/budget-facts.service.ts` | VD-J4, J5 |

**Chữ ký:**

```ts
// J1 — mỗi module một hàm đọc, chỉ nhận mã nhân viên
OrganizationHistoryApi.placementsOf(employeeId: string, tx?: DbTx): Promise<PersonalPlacement[]>;
LicensingUsageApi.rightsOf(employeeId: string, tx?: DbTx): Promise<PersonalRight[]>;
RequestsApi.requestsConcerning(employeeId: string, tx?: DbTx): Promise<PersonalRequest[]>;
DevicesApi.registrationsOf(employeeId: string, tx?: DbTx): Promise<PersonalDevice[]>;
UsageEvidenceApi.collectedDaysOf(employeeId: string, tx?: DbTx): Promise<PersonalUsageDay[]>;
PersonalDataService.export(actor: AuthenticatedPrincipal): Promise<PersonalDataFile>;

// J2
RequestsDashboardApi.spendApprovals(limit: number): Promise<{ waiting: number; overdue: number; thisYearMinor: bigint; first: SpendApprovalBrief[] }>;
SpendingApproverDashboardService.overview(actor: AuthenticatedPrincipal): Promise<SpendingApproverDashboard>;

// J3
SaasIssueEvidenceRetentionService.sweep(now: Date): Promise<{ deleted: number }>;
```

**Điểm phải giữ:**

- J1: chọn trường bằng danh sách **cho phép** ở từng hàm, không trả nguyên bản ghi rồi bỏ bớt. Route `@Controller({ path: 'me/personal-data' })`, không nhận mã người. Hàm nào ở `public/` đã trả đủ thì dùng lại, không thêm hàm mới. Giới hạn 5 lần mỗi ngày theo khung giới hạn lượt gọi đang có.
- J2: số đếm lấy từ đúng truy vấn của `spend-approval-queue` và `budgets/review`, không viết câu SQL thứ hai. `DashboardsModule` chưa nhập `BudgetsModule` ⟹ kiểm `arch:check`.
- J3: mốc là `saas_issues.closed_at`; phiếu mở lại thì `closed_at` trống nên không bị chọn. Tệp gỡ qua `CatalogApi` (chủ sở hữu `SAAS_ISSUE`). Đăng ký job theo khuôn `vendor-account-evidence-retention.job.ts`, thêm vào `licensing.module.ts`.
- J4 #95: chỉ nới `visible()` cho `record.assignedItAdminEmployeeId === actor.employeeId`, và tài khoản đó vẫn phải còn vai `IT_ADMIN`. Trước khi sửa, liệt kê mọi nơi gọi `visible()`; nơi nào là lệnh ghi thì giữ điều kiện cũ.
- J4 #57: đóng khuyến nghị bằng `PersonnelFileHookContributions` ở `onLeft`, dùng lại lớp đóng của `decision-leave.service.ts`.

## 5. Lát K

Mỗi nợ một commit, test unit trước. Tệp: `ai-assist/invoice-reading/*` (#11, #117, #122, #152), đọc Trần (#109, #119, #120), kiểm lý do (#121). Sau commit cuối chạy bộ chấm khóa; ghi bảng trước và sau vào PROGRESS. Bộ holdout chỉ điều phối chạy.

## 6. Lát L

Thứ tự: #141 → #79 → seed (#97, #98, #102, #107, #92, #83) → test còn thiếu → #104, #110. Seed đổi ⟹ `seed-rerun` xanh, chạy hai lần, cập nhật README seed và trang demo ở Docs. Số đếm đổi thì giải thích từng số.

## 7. Kiểm trước khi báo xong, mọi nhánh

`pnpm check`; integration của các module đã chạm; `pnpm test:http`, `pnpm openapi:export` khi đổi API; CI và nightly xanh ở đúng SHA cuối; bảng VD ⟹ test, MUT đã chạy, GAP trong `PROGRESS-D6-<lát>.md`.
