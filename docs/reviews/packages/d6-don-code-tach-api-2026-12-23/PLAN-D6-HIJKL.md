# PLAN Đợt 6 lát H và J (thứ tự chung của H → L)

- **Bản:** 0.5 (25/12/2026), theo [H](SPEC-D6-H.md) 0.4 và [J, K, L](SPEC-D6-JKL.md) 0.4. **Chưa giao.** Tên tệp ở `origin/dev` `f40d30661`.
- **0.3:** lát I tách ra [PLAN-D6-I](PLAN-D6-I.md), lát K và L tách ra [PLAN-D6-KL](PLAN-D6-KL.md).
- Mọi lát đều đủ chữ ký hàm. Coder vẫn phải soát lại tên trên `dev` lúc bắt đầu.

## 1. Nhánh, thứ tự, migration

| Nhánh | Phạm vi | Bắt đầu khi | Migration |
| --- | --- | --- | --- |
| `feat/d6-h-invoice` | H1–H5 | Lát F vào `dev`; H2 chờ AI Gói 4 vào `dev` | H4: thêm giá trị enum mục đích tệp |
| `feat/d6-i1-workspace` | I1, I2, I3 | Máy chủ 5B vào `dev` | `usage_imports.workspace_id` (I3) |
| `feat/d6-i2-usage` | I4, I6, I7 (I5 đã chuyển sang Đợt 5B, `D25-19`) | Máy chủ 5B vào `dev`; I4 chờ Tool Đợt 5 phát hành | I4: thêm một giá trị enum lý do từ chối |
| `feat/d6-j-flows` | J1–J5 | Máy chủ 5B vào `dev` | không (phiếu yêu cầu sửa làm sau demo, `D24-31`) |
| `feat/d6-k-ai` | K | AI Gói 4 vào `dev` | không |
| `test/d6-l-seed-tests` | L | Sau cùng, riêng #141 trước 01/01/2027 | không |

Hai nhánh cùng có migration ⟹ nhánh merge sau đổi mốc thời gian migration của mình cho lớn hơn. Mỗi thư mục tối đa 25 tệp. Đang đúng 25: `requests/purchase-invoice/`, `licensing/saas-issue/`, `licensing/provisioning/`, `licensing/public/` ⟹ thêm tệp vào thư mục con.

## 2. Lát H

| Task | Tệp chính | Test |
| --- | --- | --- |
| H1 | `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts` (gần 500 dòng ⟹ tách phần lô ra tệp con), dùng chung hàm với `lotStates` | VD-H1, H1b, H1c, H1d, H1e; MUT-H1, H1b |
| H2 | `ai-assist/invoice-reading/` (đọc `sellerName`, kiểm nguyên văn); hàm thuần `sellerNameMatches(seller, vendor): boolean` trong `requests/purchase-invoice/`; `purchase-invoice.dto.ts` cờ mới | VD-H2, H2b, H2c, H2d; MUT-H2, H2b; chạy lại bộ chấm AI |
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

Xem [PLAN-D6-I](PLAN-D6-I.md).

## 4. Lát J

| Task | Tệp chính | Test |
| --- | --- | --- |
| J1 | Mỗi module mở một hàm đọc ở `public/`; module ghép: `dashboards` hoặc module mới, chọn theo tầng của ADR-0019, chạy `pnpm arch:check` trước khi viết tiếp | VD-J1, J1b; test liệt kê khóa JSON cố định để trường mới không lọt ra |
| J2 | `dashboards/spending-approver/` | VD-J2 |
| J3 | `licensing/saas-issue/evidence-retention/`, khuôn `usage/vendor-account-review/vendor-account-evidence-retention.service.ts`; đăng ký job | VD-J3, J3b; job có chạy trong tiến trình API |
| J5 | `budgets/budget-view/budgets.controller.ts`, `budget-view.service.ts` (`mineYears`), `budget/budget.dto.ts` | VD-J6, J6b; MUT-J6 |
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
- J5: `BudgetViewService.mineYears(actor, costCenterId?): Promise<MineYearWire[]>`. Chọn phòng bằng `ownCostCenter` như `mine`; phần `cycle` dùng lại hàm đang dựng `cycle` cho `mine`, đọc các kỳ một lần, không gọi lại từng năm. Route đặt **trước** các route có tham số.
- J1: phần số liệu dùng gồm cả số theo tài khoản AI (email, lượt, token) như `GET /me/devices/{id}/usage` của 5B: đó là dữ liệu của chính người đó.
- J2: số đếm lấy từ đúng truy vấn của `spend-approval-queue` và `budgets/review`, không viết câu SQL thứ hai. `DashboardsModule` chưa nhập `BudgetsModule` ⟹ kiểm `arch:check`.
- J3: mốc là `saas_issues.closed_at`; phiếu mở lại thì `closed_at` trống nên không bị chọn. Tệp gỡ qua `CatalogApi` (chủ sở hữu `SAAS_ISSUE`). Đăng ký job theo khuôn `vendor-account-evidence-retention.job.ts`, thêm vào `licensing.module.ts`.
- J4 #95: chỉ nới `visible()` cho `record.assignedItAdminEmployeeId === actor.employeeId`, và tài khoản đó vẫn phải còn vai `IT_ADMIN`. Trước khi sửa, liệt kê mọi nơi gọi `visible()`; nơi nào là lệnh ghi thì giữ điều kiện cũ.
- J4 #57: đóng khuyến nghị bằng `PersonnelFileHookContributions` ở `onLeft`, dùng lại lớp đóng của `decision-leave.service.ts`.

## 5. Lát K và L

Xem [PLAN-D6-KL](PLAN-D6-KL.md).

## 7. Kiểm trước khi báo xong, mọi nhánh

`pnpm check`; integration của các module đã chạm; `pnpm test:http`, `pnpm openapi:export` khi đổi API; CI và nightly xanh ở đúng SHA cuối; bảng VD ⟹ test, MUT đã chạy, GAP trong `PROGRESS-D6-<lát>.md`.
