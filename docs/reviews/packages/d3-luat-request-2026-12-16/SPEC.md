# SPEC Đợt 3 (Đ3) — Luật Request, danh mục, gói, rà soát quý, quỹ dự phòng, quyền theo vai — bản 1.12 — 17/12/2026 (R8 tách sang Đợt 3b — §12.14; R13 hóa đơn lần mua — §12.15 → §12.20 (§12.20 thắng §12.19, §12.19 thắng §12.18, §12.18 thắng §12.17, §12.17 thắng §12.16, §12.16 thắng §12.15); §12.13 thắng §12.1–§12.12, §12.12 thắng §12.1–§12.11, §12.11 thắng §12.1–§12.10, §12.10 thắng §12.1–§12.9, §12.9 thắng §12.1–§12.8, §12 thắng §11, §11 thắng §1–§10; nội dung = bản 0.5 sau EGM 7 vòng + 3 lượt readiness)

> Bản 0.3 sửa sau EGM 7 vòng của bản 0.2. Báo cáo EGM: `egm/01-egm-7-vong-ban-0.2.md`. Mọi quyết định của Owner đã chốt (§10), không còn mục "chờ duyệt".
>
> - **Nền code:** `origin/dev` `95b87a1f5`.
> - **Điều kiện code:** Đ3 chỉ bắt đầu khi Đợt 1c đã merge (migration cuối của 1c là `20261231005700_ai_assist_ceiling_feature`).
> - **Thứ tự thẩm quyền:** `QĐ` → BRD → SPEC này → PLAN 0.3. SPEC thắng PLAN.
> - **Sau khi chép vào repo BE**, đường dẫn là `docs/reviews/packages/d3-luat-request-2026-12-16/` (`SPEC.md`, `PLAN.md`, `R12-INVENTORY.md`).

## 0. Thuật ngữ

| Từ                               | Nghĩa trong SPEC này                                                                                                                                                                                                                                                                          |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request                          | Phiếu xin quyền dùng phần mềm (`access_requests`).                                                                                                                                                                                                                                            |
| Case A                           | Request xin phần mềm **đã có trong danh mục**: nhánh `PAID_IN_CATALOG` (trả phí, có bước duyệt chi) hoặc `INTERNAL_FREE` (nội bộ miễn phí).                                                                                                                                                   |
| Case B (luồng cũ)                | Request xin phần mềm **chưa có trong danh mục**: nhánh `NEW_SOFTWARE`. Chạy qua bước IT đánh giá (`IT_ASSESSMENT`), rồi duyệt chi. Đ3 **gỡ hẳn** luồng này (R12).                                                                                                                             |
| Đề xuất phần mềm cho phòng       | Trưởng phòng đề xuất đưa phần mềm vào danh sách phần mềm của phòng mình (`department_software_proposals`, route `/api/v1/department-software-proposals`). Có hai loại: `CATALOG` (phần mềm đã có trong danh mục) và `NEW_APPLICATION` (phần mềm mới, R2). Khác hẳn "đề xuất ngân sách BM-10". |
| Danh sách phần mềm của phòng     | `department_software_entries`: các phần mềm mà nhân viên phòng đó gửi Request case A được.                                                                                                                                                                                                    |
| GH-1 / GH-2                      | Hai giới hạn khi gửi Request cấp mới (`BR-MF1-01`). GH-1: không gửi trùng khi đang giữ gói đó hoặc đang có Request cấp mới mở cho cùng gói. GH-2: tối đa N Request cấp mới mỗi tuần. Đ3 bỏ GH-2.                                                                                              |
| K1 / K2 / K4 / K5                | Kiểu cấp của gói (`ProvisioningType`). K1: tài khoản cá nhân trả theo tháng. K2: ghế trong thuê bao của workspace công ty. K4: lô license/khóa. K5: phần mềm nội bộ, IT cấp tay.                                                                                                              |
| Ghế _Trống_ / kho ghế            | Ghế K2 hoặc license K4 đã mua nhưng chưa gán cho ai. "Kho ghế" luôn có nghĩa này.                                                                                                                                                                                                             |
| Quỹ dự phòng chung               | Số tiền dự phòng của năm dùng cho chi phí kho (`budget_cycles.shared_pool_reserve_minor` + _Chuyển_ vào/ra). Lệnh API dùng `TO_SHARED_POOL` / `FROM_SHARED_POOL`. **Không** gọi tắt là "kho".                                                                                                 |
| Đề nghị ngân sách `ASK` / `GIVE` | Trưởng phòng đề nghị Finance _Chuyển_ ngân sách (`budget_adjustment_requests`). `ASK`: phòng xin thêm tiền. `GIVE`: phòng nhường phần dư cho Cost Center khác.                                                                                                                                |
| BM-10                            | Mẫu Excel đề xuất ngân sách của phòng (Đợt 1b), gồm các dòng và một dòng Tổng. Bộ đọc: `budgets/proposal/form/proposal-form.service.ts` `ProposalFormService.read(form, amountMinor)`.                                                                                                        |
| Cost Center                      | Đơn vị chịu chi phí của phòng (`cost_centers`). _Chưa phân bổ_ nghĩa là chi phí không vào Cost Center nào.                                                                                                                                                                                    |
| Quyền theo vai                   | Quyền dùng phần mềm của Người duyệt chi do IT ghi thẳng, không qua Request (`QĐ-121b`, R8).                                                                                                                                                                                                   |
| Mã email                         | Mã một lần gửi qua email để ký thao tác tiền (`confirmation-challenges`).                                                                                                                                                                                                                     |
| Làn                              | Nhóm task giao cho một người code: A-cat, A-req, B, C (§7).                                                                                                                                                                                                                                   |
| U / I / H                        | Loại test: unit (máy), integration (CI, PostgreSQL thật), http (CI).                                                                                                                                                                                                                          |

## 1. Tóm tắt

| Mã  | Việc                                                                                                                                                                    | Làn   | Migration |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------- |
| R1  | Gỡ hẳn GH-2 và tham số `REQUEST_OPEN_NEW_LIMIT`. Nguồn: FB-13, `D14-7`.                                                                                                 | A-cat | không     |
| R2  | Phần mềm mới (trả phí hoặc nội bộ) đi bằng đề xuất `NEW_APPLICATION` của trưởng phòng. IT xét theo phiếu kiểm soát, đưa vào danh mục và danh sách phòng. Nguồn: BUG-07. | A-req | có        |
| R3  | Một thuê bao K2 chỉ gồm các dòng cùng tier. Nguồn: BUG-15 / BL-#76.                                                                                                     | A-cat | có        |
| R4  | Bỏ hẳn `dataLossOnRemoval` (API + cột). Nguồn: BUG-01.                                                                                                                  | A-cat | có        |
| R5  | Đổi tên "Ghi suất sử dụng theo nhà cung cấp" thành "Đối chiếu số seat với nhà cung cấp". Nguồn: BUG-14.                                                                 | A-cat | không     |
| R6  | Thêm khối gọn `planSwitch` trên 4 danh sách Request. Nguồn: BL-#52.                                                                                                     | A-cat | không     |
| R7  | Hóa đơn K2 nộp theo Request luôn bị chặn. Nguồn: BL-#96, `QĐ-116be`.                                                                                                    | A-cat | không     |
| R8  | Quyền theo vai cho Người duyệt chi, bản đầy đủ (K2 + K4 + tệp bằng chứng + danh sách). Nguồn: BL-#44, `QĐ-121b`.                                                        | C     | có        |
| R9  | Trưởng phòng xem kỳ ngân sách các năm của phòng mình. Nguồn: BUG-08.                                                                                                    | B     | không     |
| R10 | Giải trình rà soát quý có nhu cầu > 0 thì kèm bảng BM-10. Nguồn: BUG-06; quyết định này sửa `D14-37`.                                                                   | B     | có        |
| R11 | Đề nghị `ASK` được Finance đáp bằng _Chuyển_ từ quỹ dự phòng chung. Nguồn: BUG-06.                                                                                      | B     | không     |
| R12 | Gỡ hẳn luồng case B cũ: code, route, seed, test, bảng, enum.                                                                                                            | A-req | có        |

Ngoài phạm vi:

- NEW-12 (rà toàn bộ flow workspace/gói).
- Đề nghị `GIVE` sang quỹ dự phòng.
- Tính tháng đang chạy vào "quỹ đã tiêu".
- Quyền theo vai cho Super Admin.
- Mọi việc FE/Mobile (team FE làm theo tài liệu API, §9).

## 2. Hiện trạng đã kiểm (`origin/dev` `95b87a1f5`)

### R1

- GH-2 nằm ở các chỗ sau:
  - `requests/request-limits/request-limits.{policy,service,repo}.ts`: `judgeNewRequestLimits` trả lý do `OPEN_LIMIT_REACHED`; tham số đọc ở `request-limits.service.ts:57`.
  - Lý do theo dòng nhóm/phiếu: `group-request.policy.ts:145-148`, `group-submission-facts.service.ts:191-193`, `request-ticket-precheck.service.ts:121-128`.
  - Trường trên dây: preview `limits.openNewCount/openNewMax/resetsOn` (`request-preview.dto.ts:104-112`), phiếu `resetsOn` (`request-ticket.dto.ts:41-55`).
  - Ví dụ lỗi OpenAPI ở `draft/request-drafts.controller.ts:74,189`, `renewal-request/renewal-requests.controller.ts:54-60`, `test/support/openapi-example-route-codes-requests.ts:129,192,218,250`.
- Mã HTTP của GH-1: 409 `ACCESS_REQUEST.OPEN_REQUEST_EXISTS` kèm `details.requestId` (`access-request.http-errors.ts:152-156`). `HAS_OPEN_REQUEST` chỉ là lý do nội bộ.
- PATCH khóa tham số không tồn tại trả 404 `PARAMETER.NOT_FOUND`.

### R2 / R12

- Cửa gửi case B: `POST /api/v1/access-requests/proposals` (`accessRequestPropose`, `requests/proposal-review/proposals.controller.ts:83` → `assessment/proposal.service.ts:58-109`). Seed gửi qua cửa này ở `src/cli/seed/steps/request.steps.ts:107-140`.
- Preview, nhóm, phiếu nhiều mục chỉ nhận `planId` (đã có trong danh mục), nên không mang case B.
- Routes của luồng cũ (10 route):
  - `assessmentQueueList`, `assessmentQueueDepartmentList`, `assessmentDecisionList`
  - `accessRequestPropose`
  - `accessRequestAssessmentGet`, `accessRequestAssessmentSave`, `accessRequestAssessmentComplete`, `accessRequestAssessmentReject`
  - `accessRequestInternalRegister`, `accessRequestCatalogLink`
- Đăng ký phần mềm nội bộ hiện đi qua case B (`assessment/internal-registration.service.ts:44-87`). IT tạo được ứng dụng nội bộ trực tiếp bằng `applicationCreate` (`K5` ⟹ `INTERNAL`).
- Dữ liệu của luồng cũ:
  - Bảng `access_request_proposals`, `access_request_assessments`.
  - Enum riêng: `AssessmentClassification`, `AssessmentStatus`, `ItRejectionKind`, `OpinionStatus`.
  - Giá trị enum: `AccessRequestBranch.NEW_SOFTWARE`, `AccessRequestState.AWAITING_IT_ASSESSMENT`, `AccessRequestState.IT_REJECTED`, `AccessRequestStepKind.IT_ASSESSMENT`.
  - CHECK `access_requests_plan_check` tham chiếu `NEW_SOFTWARE` (`20261023160100_requests_new_software_tables`).
- Danh mục tệp chạm tới: `R12-INVENTORY.md` (quét tại `95b87a1f5`).
- Đề xuất phòng (`licensing/department-tools/*`) hiện chỉ có loại catalog. Body `{ applicationId, planId?, reason }` không có `kind`. Index "một đề xuất mở cho một vị trí" theo `(department_id, application_id, plan_id)` (`20261113002600_licensing_department_software:68-70`).
- Kiểm trùng phần mềm đã public: `CatalogApi.findCatalogEntryOfSoftware` (`catalog/public/catalog.api.ts:105-119`), so tên chuẩn hóa rồi so tên miền.
- CD (`scripts/ops/deploy-release.sh:318`) chạy `prisma migrate deploy` trên DB đang có dữ liệu. Seed hiện tạo Request ở `AWAITING_IT_ASSESSMENT`.

### R3

- `Plan` chưa có tier. `normalizedName` dùng `searchKey` (`src/core/search-key.ts`). Tên gói dài tối đa 200 ký tự.
- Các cửa ghi dòng K2:
  - Tạo kỳ thuê bao nhiều dòng: `catalog/subscription/lines/subscription-lines.service.ts:118-154`.
  - Thêm dòng: `catalog/subscription-line/subscription-line.service.ts:147-263`.
  - Kỳ gia hạn: `catalog/subscription/period/subscription-period.service.ts:256-308`, `recordNext`.
- Thứ tự khóa chuẩn: kỳ → dòng → plan (`docs/rules/database-business.md:117-132`).

### R4

- `dataLossOnRemoval` xuất hiện ở 61 dòng / 31 tệp `src`, cùng CHECK DB `plans_data_loss_needs_note` (`20261020130000_catalog_plans`).

### R5

- Route: `POST /api/v1/subscription-lines/{id}/seat-corrections` (`subscriptionLineSeatCorrection`).
- Audit `SEAT_LEDGER.VENDOR_RECORDED` (`audit-action-catalog-catalog.types.ts:149`); thông báo `SEAT_LEDGER_VENDOR_RECORDED` (`notification-texts-subscription.types.ts:236`).

### R6

- Bốn danh sách và nơi xử lý:

  | Route                             | Service                                              |
  | --------------------------------- | ---------------------------------------------------- |
  | `GET /api/v1/need-decision-queue` | `need-decision-queue.service.ts`                     |
  | `GET /api/v1/spend-approvals`     | `spend-approval-view/spend-approval-view.service.ts` |
  | `GET /api/v1/grant-queue`         | `grant-queue.service.ts`                             |
  | `GET /api/v1/me/access-requests`  | `my-requests/my-requests.service.ts`                 |

- Chi tiết Request đọc `planSwitch` bằng `LicensingApi.findAssignmentsByIds` + `CatalogApi.findPlanSeatTargets` (`request-view/access-request-view-facts.service.ts:82-111`). Cả hai hàm đều nhận danh sách id.
- Công cụ đếm SQL trong test: `test/support/query-count.ts` (`QueryCounter`, `dataStatements`).

### R7

- `purchase-invoice-plan.service.ts:270-280` `ensureNoK2SeatPurchase` chỉ chặn khi Request đã có lần mua `TOP_UP`.
- Đường xác nhận hóa đơn cũ ở `:314-364` giữ nguyên.

### R8

- `AssignmentSource` chỉ có `BASELINE | HANDOVER | REQUEST | RENEWAL_CARRY | MACHINE_ACCOUNT_CONVERSION`. Bản gia hạn được chép thành hàng `RENEWAL_CARRY` (`assignment-carry.repo.ts:34`).
- Các đường ghi hiện có:

  | Hàm                                | Dùng cho             |
  | ---------------------------------- | -------------------- |
  | `AssignmentService.createBaseline` | pha khởi tạo dữ liệu |
  | `createFromRequest`                | ghi theo Request     |
  | `AssignmentRepo.insert`            | ghi thô, ở tầng repo |

- Khóa kho ghế: `CatalogApi.lockSeatTarget` (K2) và khóa lô K4. Gắn khóa license: `LicenseKeyAssignmentService.assign`.
- Bằng chứng gắn qua cơ chế chung: `CatalogApi.attachEvidence({ owner: { kind, id }, purpose, documentIds })`, với `EvidenceOwnerKind` / `DocumentPurpose` trong `catalog.prisma`.
- Điểm mở khi đổi vai: `ApprovalRoleChangeListeners` (`identity-access.extension-points.ts`); `ApprovalRoleChange { id, role, fromEmployeeId, toEmployeeId }`. Giao dịch đổi vai khóa nhân viên `FOR SHARE` rồi khóa tài khoản. `IdentityAccessApi.lockSpendingApproverAmong(tx, ids)` khóa và trả người đang giữ vai.
- Danh sách nguồn thu hồi công khai: `REVOCATION_SOURCES` (`licensing.types.ts:288-307`).
- Chi phí seat-tháng chia theo phòng của người giữ (`budgets/seat-month/seat-month-plan.policy.ts:125-155`). Đoạn dữ liệu lấy qua facade licensing (`seat-history/assignment-seat-month.repo.ts:79-101`).

### R9

- `GET /api/v1/budget-cycles` chỉ cho `FINANCE`, `SPENDING_APPROVER` (`budget-cycles.controller.ts:103-125`).
- Danh sách kỳ có sẵn ở `CycleRepo.page` (`cycle.repo.ts:101`). Lỗi phạm vi của module là `BUDGET.NOT_YOUR_COST_CENTER`.

### R10

- Giải trình ghi vào `budget_review_lines` qua `BudgetReviewRepo` (`budget-review.repo.ts:336-377`). Route: `PUT /api/v1/budget-review-periods/{id}/lines/{costCenterId}/explanation` (`budgetReviewLineExplain`, `MANAGER`). Cột:
  - `explanation_needs_amount_minor`, `explanation_needs_note`;
  - unique `(period_id, cost_center_id)`.
- Kỳ được khóa `FOR SHARE` khi giải trình; Finance ký thì khóa ghi.
- Mẫu tệp của 1c (§4.6, §4.10 SPEC 1c) là khuôn để chép:
  - Khai tệp theo đích riêng.
  - Đọc BM-10 ngoài giao dịch.
  - Gắn tệp bằng `lockManyAsc` dưới khóa.
  - Lưu `form_lines` bằng codec.
  - Thêm 4 CHECK theo đích và `budget_attachment_guard()`.

### R11

- Hai cửa dùng chung refine `requestAllowed` (`budget-adjustment.dto.ts:42-57`):
  - `POST /budget-adjustments/confirmation-challenges` (xin mã email);
  - `POST /budget-adjustments` (tạo).
- Refine này cấm kiểu quỹ mang `adjustmentRequestId`.
- Phần khóa và trả lời đã đủ:
  - `BudgetAdjustmentLockService.lock` lọc `null` rồi sắp Cost Center.
  - `BudgetAdjustmentRequestLinkService.lock` khóa đề nghị sau kỳ và Cost Center-năm.
  - `answeredBy` đóng đề nghị và báo trưởng phòng.
- Mã lỗi thật:

  | Lỗi                  | Mã                                          |
  | -------------------- | ------------------------------------------- |
  | Lệch đề nghị         | 422 `BUDGET_ADJUSTMENT_REQUEST.MISMATCH`    |
  | Đề nghị không còn mở | 409 `BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN`    |
  | Quỹ không đủ         | 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING` |

## 3. Luật nghiệp vụ

### R1 — Bỏ GH-2

1. Mọi cửa gửi Request cấp mới (đơn, nhóm, phiếu nhiều mục, nháp gửi) không còn đếm số Request trong tuần. GH-1 giữ nguyên, kể cả mã 409 `ACCESS_REQUEST.OPEN_REQUEST_EXISTS`.
2. Xóa định nghĩa `REQUEST_OPEN_NEW_LIMIT`. `GET /api/v1/operating-parameters` không còn khóa này; `PATCH …/REQUEST_OPEN_NEW_LIMIT` trả 404 `PARAMETER.NOT_FOUND`. Giá trị cũ đã lưu (nếu có) bị bỏ qua khi đọc, theo cách hiện hành của khóa đã xóa ở Đợt 2.
3. Preview `limits` chỉ còn `refusal` (bỏ giá trị `OPEN_LIMIT_REACHED`) và `openRequestId`. Phiếu nhiều mục bỏ `resetsOn`. Lý do `OPEN_LIMIT_REACHED` và mã lỗi tương ứng bị xóa khỏi code và ví dụ OpenAPI. DB không lưu mã này.

### R2 — Đề xuất `NEW_APPLICATION` thay case B

1. `POST /api/v1/department-software-proposals` nhận thêm `kind`:
   - Body không có `kind` ⟹ coi là `CATALOG` (giữ tương thích client cũ).
   - `NEW_APPLICATION` yêu cầu đủ các trường bảng dưới.

   | Trường                   | Ràng buộc                                      |
   | ------------------------ | ---------------------------------------------- |
   | `softwareName`           | 1–200 ký tự                                    |
   | `homepageUrl`            | URL `https`, ≤ 500                             |
   | `vendorName`             | 1–200                                          |
   | `purpose`                | 1–2000                                         |
   | `expectedUsers`          | số nguyên 1–10000                              |
   | `dataClass`              | `NONE` / `INTERNAL` / `PERSONAL` / `SENSITIVE` |
   | `needsSso`               | boolean                                        |
   | `integrationNote`        | ≤ 1000, có thể rỗng                            |
   | `alternativesConsidered` | 1–2000                                         |
   | `internalSoftware`       | boolean: phần mềm công ty tự xây               |
   | `expectedPlanNote`       | ≤ 500, tùy chọn                                |
   | `referenceUrl`           | `https`, tùy chọn                              |
   | `reason`                 | như hiện có                                    |

   Không có tệp đính kèm (`D16-R`).

2. Người gửi: người đang làm trưởng phòng, cho phòng mình (luật `proposerDepartment` hiện có). Người khác ⟹ 403 `AUTHORIZATION.FORBIDDEN` (hiện có).
3. Kiểm trùng ở cửa gửi: `CatalogApi.findCatalogEntryOfSoftware({ name, homepageUrl })` thấy ứng dụng ⟹ 409 `DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG` `details: { applicationId }`; trưởng phòng gửi loại `CATALOG`. Cùng phòng đã có đề xuất `NEW_APPLICATION` `PENDING` cùng `normalized_software_name` ⟹ 409 `DEPARTMENT_SOFTWARE.PROPOSAL_OPEN` (mã có sẵn).
4. IT xét: IT Admin phụ trách phòng đề xuất, theo luật xét hiện có (`department-software-access.service.ts`); IT không phụ trách ⟹ 404/403 như luật hiện có.
5. **Chấp nhận:** `POST /api/v1/department-software-proposals/{id}/acceptance` với `NEW_APPLICATION` nhận body `{ applicationId, planId, review }`, trong đó `review` gồm:

   | Trường             | Kiểu                                   |
   | ------------------ | -------------------------------------- |
   | `adminConsole`     | boolean                                |
   | `sso`              | boolean                                |
   | `memberExport`     | boolean                                |
   | `controlLevel`     | giá trị của enum `ControlLevel`        |
   | `securityEvidence` | `SOC2` / `ISO27001` / `OTHER` / `NONE` |
   | `dataLocation`     | ≤ 200                                  |
   | `securityOpinion`  | ≤ 2000, tùy chọn                       |

   Các kiểm theo thứ tự:
   - `dataClass = SENSITIVE` mà `securityOpinion` rỗng ⟹ 422 `DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED` (mới).
   - `applicationId` / `planId` phải tồn tại, cùng nhau và đang dùng được (`assertInCatalog` hiện có) ⟹ ngược lại 422 `DEPARTMENT_SOFTWARE.NOT_IN_CATALOG`.
   - Ứng dụng phải khớp phần mềm được đề xuất: kiểm lại `findCatalogEntryOfSoftware` theo tên/miền của intake. Kết quả là chính `applicationId` hoặc không có ⟹ hợp lệ; khớp một ứng dụng **khác** ⟹ 409 `DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG` kèm id đó.
   - `internalSoftware = true` thì gói phải là K5 và ngược lại ⟹ 422 `DEPARTMENT_SOFTWARE.KIND_MISMATCH` (mới).

   Ghi một câu cập nhật có điều kiện `state = 'PENDING'`, gồm `state`, `application_id`, `plan_id`, phiếu xét, `decided_*`. Không còn `PENDING` ⟹ 409 `DEPARTMENT_SOFTWARE.PROPOSAL_NOT_PENDING` (hiện có). Sau đó vị trí vào danh sách phòng như loại `CATALOG` (`ensureEntry` hiện có).

   IT tạo ứng dụng/gói **trước** bằng `applicationCreate` / `planCreate` có sẵn. Nếu IT tạo xong rồi từ chối đề xuất, ứng dụng vẫn nằm trong danh mục: đây là hành vi chấp nhận được, vì IT có thể ngừng dùng ứng dụng bằng `applicationRetire`.

6. **Từ chối:** route có sẵn `…/{id}/rejection` `{ reason }` áp dụng cho cả hai loại. Phiếu xét không bắt buộc khi từ chối.
7. **Thông báo:**
   - Gửi đề xuất ⟹ IT phụ trách được báo (mã thông báo hiện có của đề xuất).
   - Chấp nhận / từ chối ⟹ trưởng phòng được báo (mã hiện có).
   - Nội dung thông báo dùng `softwareName` khi `applicationId` còn rỗng.
8. **Sau khi vào danh sách:** nhân viên phòng gửi Request case A. Gói trả phí ⟹ `PAID_IN_CATALOG`, có duyệt chi. Gói K5 ⟹ `INTERNAL_FREE`.
9. Đưa phần mềm trả phí vào danh mục **không qua Người duyệt chi** (`D16-2`; sửa `QĐ-22`, `QĐ-50a` ở Docs). Code không còn bước này sau R12.
10. Đọc (`GET /api/v1/department-software-proposals`): mỗi mục thêm `kind`, `intake` (hoặc `null`), `review` (hoặc `null`); `applicationId` / `applicationName` có thể `null` khi `NEW_APPLICATION` chưa chấp nhận.

### R12 — Gỡ hẳn luồng case B

1. Gỡ 10 route của luồng cũ (§2), các capability `requests/assessment/`, `requests/assessment-queue/`, `requests/proposal-review/`, cùng mọi nhánh còn lại ở các tệp khác theo `R12-INVENTORY.md`. Phần đăng ký phần mềm nội bộ của luồng cũ bị gỡ; phần mềm nội bộ đi theo R2 (`D16-O`).
2. Không gỡ: `NEW_APPLICATION` của R2, phần mềm nội bộ đã có, Request case A, trạng thái và bước dùng chung.
3. **Migration `…_requests_drop_new_software`**, theo mẫu `20261231001500_requests_drop_retired_enum_values` và `20261231001300_personnel_drop_transfer_reviews`:
   - (a) `SET LOCAL lock_timeout = '5s'`.
   - (b) Precheck: còn Request nào có `branch = 'NEW_SOFTWARE'`, hoặc còn hàng ở `access_request_proposals`, `access_request_assessments`, hoặc còn hàng bước có `kind = 'IT_ASSESSMENT'` ⟹ `RAISE EXCEPTION` kèm số hàng, không đổi gì (`D16-Q`).
   - (c) Tháo CHECK, index, trigger phụ thuộc rồi xóa hai bảng và bốn enum riêng.
   - (d) Tạo lại `AccessRequestBranch` không có `NEW_SOFTWARE`, `AccessRequestState` không có `AWAITING_IT_ASSESSMENT`, `IT_REJECTED`, `AccessRequestStepKind` không có `IT_ASSESSMENT`, cho mọi cột dùng các enum đó.
   - (e) Tạo lại các ràng buộc đã tháo, theo định nghĩa mới nhất trừ phần nhắc tới giá trị bị bỏ.
4. **Quy trình deploy Đợt 3** (`D16-Q`): Owner chạy `scripts/ops/seed.sh --confirm-reset <database>` (xóa DB, migrate trên DB trống, seed lại), không để CD migrate trên dữ liệu cũ. Seed mới không tạo Request case B; seed tạo 2 đề xuất `NEW_APPLICATION` (một `PENDING`, một `ACCEPTED`) để demo R2.

### R3 — Một thuê bao một tier

1. `Plan` thêm `tier` (hiển thị, 1–100 ký tự sau khi bỏ khoảng trắng hai đầu) và `normalized_tier` (= `searchKey(tier)`). K2 bắt buộc có; kiểu khác phải `null`. Tạo/sửa gói vi phạm ⟹ 422 `VALIDATION_ERROR`.
2. **Bất biến:** mọi dòng đang chạy của một kỳ thuê bao K2 cùng `normalized_tier`. "Dòng đang chạy" là dòng có trạng thái mà luật trùng gói hiện có đang coi là đang chạy; PLAN ghi đúng điều kiện code. Kiểm ở mọi cửa ghi dòng (tạo kỳ, thêm dòng, `recordNext`). Vi phạm ⟹ 409 `SUBSCRIPTION.TIER_MISMATCH` (mới). Kiểm **sau khi khóa** theo thứ tự kỳ → dòng → plan và đọc lại tier dưới khóa.
3. Sửa `tier` của gói: kiểm **bất biến sau sửa** cho mọi kỳ đang có dòng chạy của gói. Kỳ nào sẽ còn dòng khác `normalized_tier` mới ⟹ 409 `PLAN.TIER_IN_USE` (mới). Cách này cho IT chữa dần dữ liệu cũ đang trộn tier (đổi các gói về cùng tier) mà không bị kẹt. Thứ tự khóa: kỳ (các kỳ có dòng của gói, theo id tăng) → dòng → plan.
4. **Dữ liệu cũ:** migration điền `tier = left(name, 100)` và `normalized_tier = searchKey` tương đương (SQL `lower(btrim(...))`, theo đúng công thức `search-key.ts`; PLAN ghi biểu thức) cho mọi gói K2. Kỳ đang trộn tier vẫn hợp lệ cho tới lần ghi tiếp. `recordNext` của kỳ cũ đang trộn được phép chép nguyên các dòng (không kiểm), để gia hạn không bị kẹt. Chỉ thêm dòng mới mới bị kiểm.
5. Seed đặt tier đúng (`Team`, `Enterprise`, …) cho mọi gói K2.

### R4 — Bỏ hẳn `dataLossOnRemoval`

1. Bỏ khỏi body tạo/sửa gói (gửi ⟹ 422 `VALIDATION_ERROR`), mọi DTO đọc, kiểu public, mapper, seed. Bỏ luật bắt `revocationNote` và lỗi `PLAN.DATA_LOSS_NOTE_REQUIRED`. `revocationNote` luôn tùy chọn.
2. Migration xóa CHECK `plans_data_loss_needs_note` và cột `plans.data_loss_on_removal`.

### R5 — Đổi tên

Tên nghiệp vụ mới: **"Đối chiếu số seat với nhà cung cấp"**. Đổi các chỗ sau:

- `summary` route `subscriptionLineSeatCorrection` = "Reconcile the seat count of a subscription line with the vendor";
- nhãn audit `SEAT_LEDGER.VENDOR_RECORDED` = "Đối chiếu số seat với nhà cung cấp";
- chữ thông báo `SEAT_LEDGER_VENDOR_RECORDED` (vi): tiêu đề "Đối chiếu số seat với nhà cung cấp".

Không đổi route, `operationId`, mã lỗi, mã audit hay mã thông báo.

### R6 — `planSwitch` trên 4 danh sách

1. Mỗi mục của 4 danh sách (§2) thêm `planSwitch: { fromAssignmentId, fromPlan: { id, name } } | null`. Request không đổi gói, hoặc quyền nguồn không còn đọc được ⟹ `null`.
2. Nạp theo lô cho cả trang bằng `findAssignmentsByIds` + `findPlanSeatTargets`: số câu SQL của một trang **không tăng** theo số dòng đổi gói.

### R7 — Hóa đơn K2 theo Request

Thứ tự kiểm giữ như hiện có: phạm vi, trạng thái, nhà cung cấp, rồi tới kiểu gói. Với K2 + liên kết `REQUEST` ⟹ **luôn** 422 `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED` `details.seatPurchaseIds` (danh sách lần mua của Request, có thể `[]`). Bỏ nhánh tạo mới `POOL_TOP_UP` theo Request. Đường xác nhận hóa đơn đã lưu (`:314-364`) và K1/K4 theo Request **giữ nguyên**.

### R8 — Quyền theo vai cho Người duyệt chi (đầy đủ, `D16-P`)

1. **Ghi:** `POST /api/v1/role-rights` (`roleRightGrant`, `IT_ADMIN`). Body:
   - `beneficiaryEmployeeId`;
   - `source`: một trong hai
     - `{ kind: 'SUBSCRIPTION_LINE', subscriptionLineId }` (K2),
     - `{ kind: 'LICENSE_LOT', licenseLotId }` (K4, hệ thống chọn khóa _Trống_ có id nhỏ nhất);
   - `accountIdentifier`;
   - `evidenceDocumentIds` (1–3 tệp, như hoàn tất cấp);
   - `note?`.
2. Kiểm theo thứ tự:
   - (a) IT phụ trách thuê bao/lô nguồn, ngược lại 403 `AUTHORIZATION.FORBIDDEN`.
   - (b) Trong giao dịch: `IdentityAccessApi.lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])` trả đúng người đó, ngược lại 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`.
   - (c) Khóa kho ghế: K2 `CatalogApi.lockSeatTarget`; K4 khóa lô rồi khóa khóa license.
   - (d) Không còn _Trống_ ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`.
   - (e) Người nhận đã giữ gói đó ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`.
3. **Ghi trong một giao dịch:**
   - Assignment nguồn mới `ROLE_RIGHT`, cờ `role_right = true`, `costCenterId = null`.
   - K2: chiếm ghế như đường cấp hiện có. K4: gắn khóa bằng `LicenseKeyAssignmentService.assign`.
   - Gắn bằng chứng qua `CatalogApi.attachEvidence({ owner: { kind: 'LICENSE_ASSIGNMENT', id }, purpose: 'ROLE_RIGHT_EVIDENCE' })`. Gắn lỗi ⟹ hủy cả giao dịch, 422 `ROLE_RIGHT.EVIDENCE_INVALID`.
   - Audit `ROLE_RIGHT.GRANTED` (actor IT, `after` có `source`, `planId`).
   - Thông báo `ROLE_RIGHT_GRANTED` cho Super Admin.
4. **Đọc:** `GET /api/v1/role-rights` (`roleRightList`, `SUPER_ADMIN` thấy cả công ty, `IT_ADMIN` thấy quyền của thuê bao/lô mình phụ trách). Có phân trang như chuẩn API, gồm người giữ, phần mềm, gói, ngày cấp, trạng thái thu hồi. `GET /api/v1/role-rights/{assignmentId}/evidence` liệt kê tệp; link tải lấy qua cơ chế chung `issueEvidenceLink`.
5. **Cờ bền:** `license_assignments.role_right BOOLEAN NOT NULL DEFAULT false`. Hàng gia hạn `RENEWAL_CARRY` chép cờ này (`assignment-carry.repo.ts`). Quyền baseline hay theo Request **không bao giờ** mang cờ, kể cả khi người giữ là Người duyệt chi.
6. **Thôi vai:** listener `licensing/role-right/role-right-ended.listener.ts` nối `ApprovalRoleChangeListeners`. Khi `role = 'SPENDING_APPROVER'` và `fromEmployeeId ≠ null` ⟹ mở thu hồi cho mọi quyền đang hiệu lực có `role_right = true` của `fromEmployeeId`:
   - nguồn `ROLE_ENDED`, actor hệ thống, theo thứ tự `compareSeatLockOrder`;
   - hạn thường (`REVOCATION_DUE_WORKING_DAYS`, như `RETURN` / `MANAGER_NOT_NEEDED` / `TIME_LIMITED_EXPIRY`).

   `ROLE_ENDED` thêm vào `REVOCATION_SOURCES` và `hasStandardDeadline`. Đã có tác vụ thu hồi mở cho quyền ⟹ thêm lý do (`reasonAdded`), không lỗi. Nghỉ việc vẫn đi luồng nghỉ việc riêng.

7. **Chi phí:** đoạn seat-tháng của Assignment `role_right = true` ⟹ _Chưa phân bổ_ (`costCenterId = null`) cho **mọi** ngày của đoạn, kể cả những ngày sau thôi vai còn chờ thu hồi. Không khoản cam kết. Cờ đi qua facade licensing (trường `roleRight` trong dữ kiện đoạn), budgets không đọc bảng licensing.
8. Không ghi quyền theo vai cho Super Admin hay người không giữ `SPENDING_APPROVER` (`D16-I`).

### R9 — Trưởng phòng xem kỳ ngân sách của phòng

`GET /api/v1/departments/{id}/budget-cycles` (`departmentBudgetCycleList`).

- **Quyền:**
  - Trưởng phòng hiện tại của phòng `id`; trưởng phòng phòng khác ⟹ 403 `BUDGET.NOT_YOUR_COST_CENTER`.
  - `FINANCE`, `SPENDING_APPROVER` đọc mọi phòng.
  - Phòng không tồn tại ⟹ 404 `DEPARTMENT.NOT_FOUND`.
- **Mỗi năm có kỳ ở trạng thái khác `DRAFT`**, năm mới nhất trước, phân trang chuẩn:
  - `year`, `cycleState`, `submissionDeadline`, `decisionDeadline`;
  - `proposalState` (trạng thái đề xuất BM-10 của Cost Center của phòng **năm đó**, hoặc `null`; đã nộp ⟺ `SUBMITTED` hoặc `REVIEWED`);
  - `latestVersionState` (phiên bản ngân sách mới nhất của Cost Center năm đó mà trưởng phòng được xem theo luật hiện có, hoặc `null`).
- **Không trả** Trần, dự phòng, số tiền hay số của phòng khác.
- **Ghép phòng với Cost Center theo năm** bằng quan hệ Cost Center-năm hiện có; phòng đổi Cost Center giữa các năm thì mỗi năm lấy Cost Center của năm đó.

### R10 — Giải trình quý kèm BM-10 (sửa `D14-37`)

1. **Khai tệp:** `POST /api/v1/budget-review-explanations/attachments` (`budgetReviewExplanationAttachmentDeclare`, `MANAGER`), theo khuôn khai tệp `ADJUSTMENT_REQUEST` của 1c, đích mới `REVIEW_EXPLANATION`. Hoàn tất qua route chung (`UPLOADED`). `UPLOADED` chưa gắn hết hạn sau 7 ngày.
2. **Body giải trình** thêm:
   - `needsFormAttachmentId?` (`.xlsx` mẫu BM-10);
   - `evidenceAttachmentIds?` (0–5, không trùng, không chứa `needsFormAttachmentId`; loại tệp theo `ALLOWED_EXTENSIONS`; hệ thống không đọc nội dung).
3. **Luật:**

   | Ca                                                                                                             | Kết quả                                                                                                                  |
   | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
   | `knownNeedsToYearEnd.amount > 0` thiếu `needsFormAttachmentId`                                                 | 422 `BUDGET_REVIEW.NEEDS_FORM_INVALID` `details.problems = [{ code: 'FORM_REQUIRED' }]`                                  |
   | Có tệp: đọc **ngoài giao dịch** bằng `ProposalFormService.read(form, amountMinor)`, sai mẫu hoặc Tổng ≠ amount | 422 `BUDGET_REVIEW.NEEDS_FORM_INVALID` `details: { problems, truncated }` (cùng dạng vấn đề BM-10, gồm `TOTAL_MISMATCH`) |
   | `amount = 0` mà gửi `needsFormAttachmentId`                                                                    | 422 `VALIDATION_ERROR`                                                                                                   |
   | `amount = 0` mà gửi `evidenceAttachmentIds`                                                                    | Được                                                                                                                     |

4. **Trong giao dịch giải trình:**
   - Thứ tự khóa: kỳ (`FOR SHARE`, như hiện có) → dòng `budget_review_lines` (`FOR UPDATE`) → các tệp liên quan (`lockManyAsc`), gồm tệp cũ đang gắn của dòng và tệp mới.
   - Tệp mới phải `UPLOADED`, người tải = người gọi, đích `REVIEW_EXPLANATION`; sai ⟹ 422 `BUDGET_ATTACHMENT.NOT_ATTACHABLE`.
   - Tệp cũ đang gắn ⟹ `REMOVED`, tệp mới ⟹ `ATTACHED` (`review_line_id` = dòng).
   - Lưu `budget_review_lines.explanation_needs_form_lines` (codec BM-10) cùng 4 trường giải trình.
   - `amount = 0` ⟹ `explanation_needs_form_lines = null`, tệp BM-10 cũ ⟹ `REMOVED`.
5. **Đọc:** dòng giải trình (response PUT và chi tiết kỳ) thêm:
   - `needsForm: { attachmentId, fileName, lines, total } | null`;
   - `evidence: { attachmentId, fileName, extension, sizeBytes }[]`.

   Tải tệp: Finance, Người duyệt chi, trưởng phòng của Cost Center. Người khác ⟹ 404 `BUDGET_ATTACHMENT.NOT_FOUND`.

6. **Giải trình cũ** đã có `amount > 0` mà không tệp: vẫn đọc được (`needsForm = null`). Luật mới chỉ áp cho lần ghi sau deploy.

### R11 — `ASK` đáp từ quỹ dự phòng chung

1. Sửa refine dùng chung `requestAllowed` (`budget-adjustment.dto.ts`): `FROM_SHARED_POOL` **được** mang `adjustmentRequestId`; `TO_SHARED_POOL` vẫn không. Áp cho **cả hai** cửa (xin mã email và tạo). Mã email ràng buộc payload có `adjustmentRequestId` như hiện có.
2. Khóa và trả lời: giữ nguyên `BudgetAdjustmentRequestLinkService` (kỳ → Cost Center-năm → đề nghị → mã email). `ASK` khớp `toCostCenterId`. `FROM_SHARED_POOL` gắn đề nghị `GIVE` ⟹ 422 `BUDGET_ADJUSTMENT_REQUEST.MISMATCH`.
3. Luật quỹ giữ nguyên: rút ≤ dự phòng hiệu lực − quỹ đã tiêu (các tháng đã hết); vượt ⟹ 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING`. Dự phòng hiệu lực = số Finance nhập + _Chuyển_ vào − _Chuyển_ ra (#177).

## 4. Migration (theo thứ tự; tên sau `20261231005700`; phút/giây 00–59 theo DB-15)

| #   | Tên                                                 | Làn   | Nội dung                                                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | `20261231005800_catalog_drop_data_loss`             | A-cat | Xóa CHECK `plans_data_loss_needs_note`, cột `data_loss_on_removal`                                                                                                                                                                                                                                                                                                      |
| M2  | `20261231005900_catalog_plan_tier`                  | A-cat | `plans.tier VARCHAR(100)`, `normalized_tier VARCHAR(100)`; điền cho K2; CHECK `plans_tier_k2`: `(provisioning_type = 'K2') = (tier IS NOT NULL)` và `(tier IS NULL) = (normalized_tier IS NULL)`                                                                                                                                                                        |
| M3  | `20261231010000_licensing_proposal_new_application` | A-req | `department_software_proposals`: thêm `kind TEXT NOT NULL DEFAULT 'CATALOG'`; `application_id` cho NULL; thêm cột intake và cột phiếu xét; CHECK theo `kind` + trạng thái; thay index "đề xuất mở" bằng hai index một phần: `CATALOG` theo `(department_id, application_id, plan_id)`, `NEW_APPLICATION` theo `(department_id, normalized_software_name)` khi `PENDING` |
| M4  | `20261231010100_requests_drop_new_software`         | A-req | R12 §3.3                                                                                                                                                                                                                                                                                                                                                                |
| M5  | `20261231010200_budgets_review_target_value`        | B     | `ALTER TYPE "BudgetAttachmentTarget" ADD VALUE 'REVIEW_EXPLANATION'` (tệp riêng)                                                                                                                                                                                                                                                                                        |
| M6  | `20261231010300_budgets_review_explanation_files`   | B     | `budget_attachments.review_line_id UUID` FK → `budget_review_lines(id)` + index; `budget_review_lines.explanation_needs_form_lines JSONB`; 4 CHECK theo đích và `budget_attachment_guard()` chép **từ bản đã merge của 1c**, thêm `REVIEW_EXPLANATION` (như `ADJUSTMENT_REQUEST`, nhưng được chuyển `ATTACHED` ⟹ `REMOVED`)                                             |
| M7  | `20261231010400_licensing_role_right_values`        | C     | `ADD VALUE`: `AssignmentSource.ROLE_RIGHT`, `RevocationSource.ROLE_ENDED`, `EvidenceOwnerKind.LICENSE_ASSIGNMENT`, `DocumentPurpose.ROLE_RIGHT_EVIDENCE` (tệp riêng)                                                                                                                                                                                                    |
| M8  | `20261231010500_licensing_role_right_flag`          | C     | `license_assignments.role_right BOOLEAN NOT NULL DEFAULT false`; CHECK `source = 'ROLE_RIGHT' ⟹ role_right`; CHECK các chủ bằng chứng nếu bảng tài liệu có CHECK theo `evidence_owner_kind` (chép bản mới nhất)                                                                                                                                                         |

- Mọi migration có `SET LOCAL lock_timeout = '5s'` và in `prisma migrate diff` rỗng (DB-16).
- **Nếu thứ tự merge thực tế khác bảng**, điều phối đổi tên trước merge (tiền lệ D15-21); người code không tự đổi.

## 5. Ví dụ nghiệp vụ (`VD-n`)

Mỗi dòng có ít nhất 1 test, tên test bắt đầu bằng mã VD.

| VD    | Cho                                                                                                          | Khi                                                                                                                           | Thì                                                                                                                                                  | Loại          |
| ----- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| VD-1  | Nhân viên E đã gửi 12 Request cấp mới tuần này, các gói khác nhau                                            | Gửi Request thứ 13 (gói mới)                                                                                                  | 201                                                                                                                                                  | U + I         |
| VD-2  | E có Request cấp mới gói Figma đang mở                                                                       | Gửi lại gói Figma                                                                                                             | Policy trả `HAS_OPEN_REQUEST`; HTTP 409 `ACCESS_REQUEST.OPEN_REQUEST_EXISTS` `details.requestId`                                                     | U + I         |
| VD-3  | Super Admin                                                                                                  | `GET` tham số; `PATCH …/REQUEST_OPEN_NEW_LIMIT`                                                                               | GET không có khóa; PATCH 404 `PARAMETER.NOT_FOUND`                                                                                                   | I             |
| VD-4  | Phiếu nhiều mục 3 gói khác nhau của E, E đã gửi 15 Request tuần này                                          | Gửi phiếu                                                                                                                     | Cả 3 mục được nhận (không lý do GH-2)                                                                                                                | I             |
| VD-5  | Trưởng phòng H của ENG                                                                                       | Đề xuất `NEW_APPLICATION` "Miro" đủ trường                                                                                    | 201 `PENDING`; IT phụ trách ENG được báo                                                                                                             | I             |
| VD-6  | H đề xuất `NEW_APPLICATION` "Figma" (đã có trong danh mục)                                                   | Gửi                                                                                                                           | 409 `DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG` `details.applicationId` = Figma                                                                         | U + I         |
| VD-7  | ENG đã có đề xuất "Miro" `PENDING`                                                                           | H gửi "miro " lần nữa                                                                                                         | 409 `DEPARTMENT_SOFTWARE.PROPOSAL_OPEN`                                                                                                              | I             |
| VD-8  | Trưởng phòng ENG và trưởng phòng DES                                                                         | Mỗi người gửi đề xuất `NEW_APPLICATION` "Notion" cho phòng mình                                                               | Hai đề xuất `PENDING` cùng tồn tại (index theo phòng)                                                                                                | I             |
| VD-9  | Đề xuất Miro `PENDING`, `dataClass = SENSITIVE`; IT đã tạo ứng dụng + gói Miro                               | IT chấp nhận, `review.securityOpinion` rỗng                                                                                   | 422 `DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED`, đề xuất vẫn `PENDING`                                                                           | U + I         |
| VD-10 | Như VD-9, có `securityOpinion`                                                                               | Chấp nhận                                                                                                                     | 200 `ACCEPTED`, `applicationId` = Miro, Miro vào danh sách ENG, H được báo                                                                           | I             |
| VD-11 | Đề xuất "Miro"; IT chấp nhận nhưng đưa `applicationId` của Figma                                             | Chấp nhận                                                                                                                     | 409 `DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG` (Miro đã có id khác) hoặc 422 `NOT_IN_CATALOG`; đề xuất `PENDING`                                       | I             |
| VD-12 | Đề xuất `internalSoftware = true`; IT tạo ứng dụng nội bộ "HR Portal" gói K5                                 | Chấp nhận                                                                                                                     | 200; nhân viên ENG gửi Request case A "HR Portal" ⟹ nhánh `INTERNAL_FREE`, không bước duyệt chi                                                      | I             |
| VD-13 | Đề xuất trả phí đã `ACCEPTED`, gói K2                                                                        | Nhân viên ENG gửi Request                                                                                                     | Nhánh `PAID_IN_CATALOG`, có bước duyệt chi                                                                                                           | I             |
| VD-14 | Đề xuất `PENDING`                                                                                            | IT từ chối kèm lý do                                                                                                          | `REJECTED`, H được báo                                                                                                                               | I             |
| VD-15 | Hai IT cùng chấp nhận một đề xuất                                                                            | Song song                                                                                                                     | Một 200, một 409 `PROPOSAL_NOT_PENDING`                                                                                                              | I             |
| VD-16 | Client cũ gửi body `CATALOG` không có `kind`                                                                 | Gửi                                                                                                                           | 201 như trước                                                                                                                                        | H             |
| VD-17 | Sau R12                                                                                                      | Gọi `POST /api/v1/access-requests/proposals` và 9 route cũ                                                                    | 404                                                                                                                                                  | H             |
| VD-18 | Sau R12                                                                                                      | Đọc `openapi.json`                                                                                                            | Các schema Request không còn `NEW_SOFTWARE`, `AWAITING_IT_ASSESSMENT`, `IT_REJECTED`, `IT_ASSESSMENT`; schema đề xuất phòng **có** `NEW_APPLICATION` | H             |
| VD-19 | DB có 1 Request `branch = NEW_SOFTWARE`                                                                      | Chạy M4                                                                                                                       | Migration dừng với thông báo có số hàng, schema không đổi                                                                                            | I (migration) |
| VD-20 | DB trống                                                                                                     | Chạy M4 rồi seed                                                                                                              | Thành công; seed-rerun xanh với số đếm mới ghi ở PLAN                                                                                                | I             |
| VD-21 | `Team Standard` (tier Team) và `Enterprise` (tier Enterprise) cùng nhà cung cấp                              | Tạo kỳ 2 dòng                                                                                                                 | 409 `SUBSCRIPTION.TIER_MISMATCH`                                                                                                                     | U + I         |
| VD-22 | `Team Standard` tier "Team", `Team Premium` tier " team "                                                    | Tạo kỳ 2 dòng                                                                                                                 | 201 (cùng `normalized_tier`)                                                                                                                         | U + I         |
| VD-23 | Kỳ Team có dòng `Team Standard`                                                                              | Thêm dòng gói `Enterprise`                                                                                                    | 409 `SUBSCRIPTION.TIER_MISMATCH`                                                                                                                     | I             |
| VD-24 | `Team Standard` và `Team Premium` chạy chung một kỳ                                                          | Sửa tier `Team Standard` thành "Pro"                                                                                          | 409 `PLAN.TIER_IN_USE`                                                                                                                               | I             |
| VD-25 | Kỳ cũ trộn tier sau migration: `Team Standard` (tier "Team Standard") + `Team Premium` (tier "Team Premium") | (a) Sửa tier `Team Premium` thành "team standard"; (b) thêm dòng `Team Plus` tier "Team" khi kỳ còn trộn; (c) gia hạn kỳ trộn | (a) 200, kỳ hết trộn; (b) 409 `SUBSCRIPTION.TIER_MISMATCH`; (c) gia hạn chép đủ dòng, không lỗi                                                      | I             |
| VD-26 | Gói K2 thiếu tier; gói K1 có tier                                                                            | Tạo                                                                                                                           | 422 `VALIDATION_ERROR` cả hai                                                                                                                        | H             |
| VD-27 | IT tạo gói                                                                                                   | Body có `dataLossOnRemoval`                                                                                                   | 422 `VALIDATION_ERROR`; mọi response gói/quyền/hồ sơ nghỉ không còn trường                                                                           | H + I         |
| VD-28 | Request đổi gói Pro ⟹ Plus đang chờ trưởng phòng                                                             | Đọc `need-decision-queue`, `grant-queue`, `spend-approvals`, `me/access-requests`                                             | Dòng đó có `planSwitch.fromPlan.name = "Pro"`; Request thường `null`                                                                                 | I             |
| VD-29 | Trang 20 Request: một lần 1 đổi gói, một lần 10 đổi gói                                                      | Đọc `grant-queue`                                                                                                             | Số câu SQL hai lần bằng nhau (`QueryCounter`)                                                                                                        | I             |
| VD-30 | Request K2 cấp từ ghế _Trống_ (không lần mua)                                                                | IT nộp hóa đơn theo `requestId`                                                                                               | 422 `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED`, `seatPurchaseIds = []`                                                                                | U + I         |
| VD-31 | Request K1                                                                                                   | IT nộp hóa đơn theo `requestId`                                                                                               | Như hiện có (được)                                                                                                                                   | I             |
| VD-32 | Route đối chiếu seat                                                                                         | Đọc `openapi.json`, nhãn audit, chữ thông báo                                                                                 | Có tên mới; `operationId` và route giữ                                                                                                               | U + H         |
| VD-33 | Người duyệt chi A; dòng M365 còn 2 ghế _Trống_; IT phụ trách                                                 | `POST /role-rights` K2 kèm 1 tệp                                                                                              | 201; A giữ ghế, `source = ROLE_RIGHT`, `role_right = true`, audit `ROLE_RIGHT.GRANTED`, Super Admin được báo, kho còn 1                              | I             |
| VD-34 | Lô K4 Office còn 1 khóa _Trống_                                                                              | `POST /role-rights` K4 cho A                                                                                                  | 201; khóa gắn cho A; lô còn 0                                                                                                                        | I             |
| VD-35 | Như VD-33 nhưng hết ghế                                                                                      | Gửi                                                                                                                           | 409 `ROLE_RIGHT.NO_FREE_SEAT`                                                                                                                        | I             |
| VD-36 | Nhân viên thường E                                                                                           | IT `POST /role-rights` cho E                                                                                                  | 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`                                                                                                               | I             |
| VD-37 | Tệp bằng chứng của người khác hoặc chưa tải xong                                                             | Gửi                                                                                                                           | 422 `ROLE_RIGHT.EVIDENCE_INVALID`; không Assignment nào được ghi, kho không đổi                                                                      | I             |
| VD-38 | Hai IT cùng ghi quyền theo vai vào ghế _Trống_ cuối                                                          | Song song                                                                                                                     | Một 201, một 409 `NO_FREE_SEAT`                                                                                                                      | I             |
| VD-39 | A giữ quyền theo vai M365                                                                                    | Super Admin chuyển vai Người duyệt chi từ A sang B                                                                            | Tác vụ thu hồi nguồn `ROLE_ENDED` cho A, hạn = ngày làm việc thứ `REVOCATION_DUE_WORKING_DAYS`                                                       | I             |
| VD-40 | A vừa lên vai, có ghế baseline Slack                                                                         | Đổi vai khỏi A                                                                                                                | Ghế baseline **không** bị thu hồi                                                                                                                    | I             |
| VD-41 | A giữ quyền theo vai cả tháng 12, thôi vai 20/12, thu hồi xong 26/12                                         | Chốt seat-tháng 12                                                                                                            | Mọi ngày tới 26/12 vào _Chưa phân bổ_                                                                                                                | I             |
| VD-42 | Quyền theo vai của A được gia hạn (`RENEWAL_CARRY`)                                                          | Đọc / đổi vai                                                                                                                 | Hàng mới vẫn `role_right = true`; thôi vai thu hồi cả hàng mới                                                                                       | I             |
| VD-43 | IT X không phụ trách thuê bao M365                                                                           | `GET /role-rights`                                                                                                            | Không thấy quyền M365                                                                                                                                | I             |
| VD-44 | Trưởng phòng H của ENG; kỳ 2027 mở, ENG đã nộp BM-10                                                         | `GET /departments/{ENG}/budget-cycles`                                                                                        | Có 2027: `cycleState`, hạn, `proposalState = SUBMITTED`; không trường tiền                                                                           | I             |
| VD-45 | H                                                                                                            | `GET /departments/{DES}/budget-cycles`                                                                                        | 403 `BUDGET.NOT_YOUR_COST_CENTER`                                                                                                                    | I             |
| VD-46 | Kỳ 2028 đang `DRAFT`                                                                                         | H đọc                                                                                                                         | Không có năm 2028                                                                                                                                    | I             |
| VD-47 | Quý 3 đã đóng, dòng ENG Đỏ                                                                                   | H giải trình `amount = 12.000.000` kèm BM-10 Tổng 12.000.000                                                                  | 200; `needsForm.total = 12000000`                                                                                                                    | I             |
| VD-48 | Như VD-47                                                                                                    | Không tệp                                                                                                                     | 422 `BUDGET_REVIEW.NEEDS_FORM_INVALID` `problems[0].code = FORM_REQUIRED`                                                                            | U + I         |
| VD-49 | Như VD-47                                                                                                    | BM-10 Tổng 10.000.000                                                                                                         | 422 `BUDGET_REVIEW.NEEDS_FORM_INVALID` có `TOTAL_MISMATCH`                                                                                           | U + I         |
| VD-50 | `amount = 0`                                                                                                 | Gửi không tệp; lần khác gửi kèm `needsFormAttachmentId`                                                                       | Lần 1 200; lần 2 422 `VALIDATION_ERROR`                                                                                                              | I             |
| VD-51 | Đã giải trình kèm tệp X                                                                                      | Giải trình lại kèm Y                                                                                                          | X `REMOVED`, Y `ATTACHED`, đọc chỉ thấy Y                                                                                                            | I             |
| VD-52 | Nhân viên E (không phải trưởng phòng ENG)                                                                    | Tải tệp giải trình ENG                                                                                                        | 404 `BUDGET_ATTACHMENT.NOT_FOUND`                                                                                                                    | I             |
| VD-53 | ENG gửi `ASK` 5.000.000; quỹ còn rút được 8.000.000                                                          | Finance xin mã email rồi tạo `FROM_SHARED_POOL` 5.000.000 vào ENG kèm `adjustmentRequestId`                                   | 201; đề nghị `TRANSFERRED`; ngân sách hiệu lực ENG +5.000.000; dự phòng hiệu lực −5.000.000; H được báo                                              | I             |
| VD-54 | Như VD-53, quỹ còn 3.000.000                                                                                 | Tạo 5.000.000                                                                                                                 | 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING`; đề nghị vẫn `SUBMITTED`                                                                                 | I             |
| VD-55 | Đề nghị `GIVE` của DES                                                                                       | `FROM_SHARED_POOL` mang đề nghị đó                                                                                            | 422 `BUDGET_ADJUSTMENT_REQUEST.MISMATCH`                                                                                                             | U + I         |
| VD-56 | Đề nghị `ASK` của ENG                                                                                        | `TO_SHARED_POOL` mang đề nghị                                                                                                 | 422 `VALIDATION_ERROR` ở cả hai cửa                                                                                                                  | H             |
| VD-57 | ENG rút đề nghị sau khi Finance đã xin mã email                                                              | Finance tạo `FROM_SHARED_POOL`                                                                                                | 409 `BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN`, không chuyển tiền                                                                                          | I             |

## 6. Đột biến bắt buộc (`MUT-n`)

| MUT    | Đột biến                                                     | Test phải đỏ | Nơi          |
| ------ | ------------------------------------------------------------ | ------------ | ------------ |
| MUT-1  | Chấp nhận `NEW_APPLICATION` không cần ý kiến khi `SENSITIVE` | VD-9         | máy (U)      |
| MUT-2  | Bỏ kiểm lại khớp ứng dụng lúc chấp nhận                      | VD-11        | CI           |
| MUT-3  | Bỏ kiểm "K5 ⟺ nội bộ"                                        | VD-12        | máy (U)      |
| MUT-4a | Bỏ kiểm tier khi thêm dòng                                   | VD-23        | CI           |
| MUT-4b | So `tier` thô thay `normalized_tier`                         | VD-22        | máy (U)      |
| MUT-5  | Hóa đơn K2 theo Request chỉ chặn khi có lần mua              | VD-30        | máy (U) + CI |
| MUT-6  | Quyền theo vai cho người không giữ `SPENDING_APPROVER`       | VD-36        | CI           |
| MUT-7  | Không chiếm ghế / không gắn khóa K4                          | VD-33, VD-34 | CI           |
| MUT-8  | Listener thôi vai thu cả quyền không có cờ                   | VD-40        | CI           |
| MUT-9  | Gia hạn không chép cờ                                        | VD-42        | CI           |
| MUT-10 | Chi phí quyền theo vai về phòng người giữ                    | VD-41        | CI           |
| MUT-11 | Route kỳ ngân sách bỏ kiểm phòng                             | VD-45        | CI           |
| MUT-12 | Giải trình bỏ so Tổng                                        | VD-49        | máy (U)      |
| MUT-13 | Tải tệp giải trình bỏ kiểm Cost Center                       | VD-52        | CI           |
| MUT-14 | `FROM_SHARED_POOL` đáp `ASK` bỏ kiểm quỹ còn lại             | VD-54        | CI           |
| MUT-15 | `requestAllowed` cho cả `TO_SHARED_POOL`                     | VD-56        | máy (U)      |
| MUT-16 | Migration M4 bỏ precheck                                     | VD-19        | CI           |

## 7. Làn, người, thứ tự

| Làn   | Việc                        | Người           | Bắt đầu khi     |
| ----- | --------------------------- | --------------- | --------------- |
| A-cat | R1 → R4 → R5 → R7 → R6 → R3 | Bảo             | 1c đã merge hết |
| A-req | R2 → R12                    | Neon            | 1c đã merge hết |
| B     | R9 → R11 → R10              | Bảo, sau A-cat  | A-cat merge     |
| C     | R8                          | Neon, sau A-req | A-req merge     |

Thứ tự merge dự kiến là A-cat → A-req → B → C, khớp số migration ở §4. A-cat và A-req chạy song song. Xung đột chỉ ở tệp chung (PLAN "Tệp chung").

## 8. Kiểm

- Theo SPEC Đợt 1 bản 1.7 §8: quick check trên máy; integration/http/e2e trên CI; nightly trên SHA cuối; MUT CI ở nhánh `mut/d3-<MUT>` (một thay đổi, CI đỏ đúng test ghi ở §6, ghi link rồi xóa nhánh).
- Đổi route/DTO thì cùng commit chạy `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, sửa manifest `test/support/*` và số route ghim. Bên merge sau tính lại số route, cả tăng lẫn giảm.

## 9. Sau merge (điều phối)

- **Tài liệu API cho FE** (`Docs/Figma UI-UX/API-Integration/changes/`):
  - R1: bỏ trường preview.
  - R2: form đề xuất mới, phiếu xét IT.
  - R12: bỏ 10 route, bỏ màn đánh giá; Request phần mềm mới chuyển sang đề xuất.
  - R3: ô tier.
  - R4: bỏ ô.
  - R5: nhãn mới.
  - R6.
  - R7: ẩn nút nộp hóa đơn K2 theo Request.
  - R8: màn IT ghi quyền theo vai và danh sách cho Super Admin; thông báo `ROLE_RIGHT_GRANTED`.
  - R9, R10, R11.
- **Docs Đ8:**
  - QĐ mới cho R2 + R12 (sửa `QĐ-22`, `QĐ-50a`, `QĐ-111a`, `QĐ-111b`, `US-05-02`, `US-05-06`, `US-05-18`, `US-05-20`, MF-1 case B, SBF-15);
  - R8 (thu gọn `QĐ-121b`: bỏ Super Admin);
  - R10 (sửa `D14-37`);
  - R3, R5.
- **Deploy Đợt 3:** Owner chạy `seed.sh --confirm-reset` (R12 §4).

## 10. Quyết định

| D     | Nội dung                                                   | Áp vào  |
| ----- | ---------------------------------------------------------- | ------- |
| D16-A | Gỡ hẳn GH-2 (`D14-7`)                                      | R1      |
| D16-B | Chặn trộn tier                                             | R3      |
| D16-M | Bỏ hẳn `dataLossOnRemoval`, cả cột (thay D16-C)            | R4      |
| D16-E | Giữ chức năng đối chiếu seat, đổi tên                      | R5      |
| D16-K | `planSwitch` phương án B (khối gọn)                        | R6      |
| D16-F | Trưởng phòng xem kỳ + trạng thái, không số tiền            | R9      |
| D16-G | Rà soát quý: BM-10 khi nhu cầu > 0                         | R10     |
| D16-H | `ASK` đáp từ quỹ dự phòng chung                            | R11     |
| D16-I | Quyền theo vai chỉ Người duyệt chi, IT ghi thẳng           | R8      |
| D16-P | R8 làm đầy đủ (Owner 16/12 sau EGM)                        | R8      |
| D16-L | Phần mềm mới đi bằng đề xuất trưởng phòng + IT xét         | R2      |
| D16-2 | Đưa phần mềm vào danh mục không qua Người duyệt chi        | R2      |
| D16-N | Gỡ hẳn luồng case B                                        | R12     |
| D16-O | Phần mềm nội bộ đi qua đề xuất R2 + `applicationCreate` K5 | R2, R12 |
| D16-Q | R12: precheck dừng; deploy Đợt 3 bằng reset DB             | R12     |
| D16-R | Đề xuất không đính tệp, chỉ `referenceUrl`                 | R2      |
| D16-J | NEW-12 để sau                                              | —       |

**Lựa chọn thiết kế của điều phối** (Owner giao "theo khuyến nghị nếu đúng nghiệp vụ"):

- DĐ-1: tên loại `NEW_APPLICATION` để không trùng nhánh Request cũ `NEW_SOFTWARE`.
- DĐ-2: R3 kiểm bất biến sau sửa; dữ liệu cũ được chữa dần; gia hạn kỳ cũ không bị kiểm.
- DĐ-3: R8 cờ bền `role_right` trên Assignment, chép qua gia hạn.
- DĐ-4: R8 chi phí _Chưa phân bổ_ cả trong những ngày chờ thu hồi.
- DĐ-5: R8 tệp bằng chứng 1–3, như hoàn tất cấp.
- DĐ-6: R9 không hiện kỳ `DRAFT`.
- DĐ-7: R10 giải trình cũ không tệp vẫn đọc được.
- DĐ-8: IT tạo ứng dụng trước khi chấp nhận đề xuất; từ chối sau đó để lại ứng dụng, IT tự ngừng dùng ứng dụng nếu cần.

## 11. Sửa 0.4 sau review "sẵn sàng code" bản 0.3 (thắng §1–§10)

Nguồn: `egm/03-readiness-ban-0.3.md`. Quyết định mới của Owner: `D16-S`, `D16-T`, `D16-U` (§11.10).

### 11.1. R3 — không lưu `normalized_tier`; khóa khi sửa tier

1. Bỏ cột `normalized_tier`. Code so tier bằng `searchKey(tier)` (`src/core/search-key.ts`: NFD, bỏ dấu, chữ thường, gộp khoảng trắng, trim). Không có bản SQL của hàm này.
   M2 chỉ thêm `plans.tier VARCHAR(100)`, điền `tier = left(btrim(name), 100)` cho gói K2, và CHECK `plans_tier_k2`: `(provisioning_type = 'K2') = (tier IS NOT NULL)` cùng `tier IS NULL OR char_length(btrim(tier)) BETWEEN 1 AND 100`.
2. Ghi dòng (tạo kỳ, thêm dòng):
   - Giữ các khóa đang có (workspace ⟹ kỳ ⟹ dòng).
   - Sau đó khóa `FOR SHARE` **tất cả** plan của các dòng đang chạy trong kỳ, kể cả plan mới, theo id tăng, trong một câu. Không thêm khóa nào khác trên các plan này.
   - Đọc lại tier dưới khóa rồi mới so.
3. Sửa tier (`PlanService.update`), các bước trong cùng giao dịch:
   - (a) Đọc các kỳ có dòng đang chạy của gói P và các plan của những dòng đó.
   - (b) Khóa các plan đó theo id tăng: P `FOR UPDATE`, các plan khác `FOR SHARE`.
   - (c) Đọc lại tập kỳ và tập plan. Khác bước (a) ⟹ quay lại (a), tối đa 3 lần, quá thì 409 `PLAN.TIER_IN_USE`.
   - (d) Kiểm bất biến sau sửa.

   Đường sửa không khóa kỳ hay dòng, nên không ngược thứ tự với đường ghi dòng.

4. "Dòng đang chạy" = dòng của **kỳ đó** có `closedReason = null`, đúng điều kiện ở `catalog/subscription-line/subscription-line.repo.ts:354-358`, kể cả khi kỳ ở `DRAFT`.
   Gia hạn (`recordNext`) chép dòng sang kỳ mới không kiểm tier. Chỉ thêm dòng mới vào kỳ (cả kỳ mới gia hạn) mới bị kiểm.
5. PATCH đổi `provisioningType`:
   - Từ K2 sang kiểu khác ⟹ body phải gửi `tier: null` (tier tự xóa); gửi tier khác null ⟹ 422 `VALIDATION_ERROR`.
   - Từ kiểu khác sang K2 ⟹ bắt buộc có `tier`.
   - Các lỗi cũ của việc đổi kiểu giữ nguyên.
6. Thêm VD-25b: hai kết nối, một bên sửa tier của P, một bên thêm dòng plan Q (cùng kỳ với P) theo tier cũ ⟹ kết quả cuối không có kỳ trộn tier. Một bên thành công, bên kia nhận 409 `TIER_MISMATCH` hoặc `TIER_IN_USE`. MUT-4b nay là "so `tier` thô thay `searchKey`".

### 11.2. R2 — luật khớp ứng dụng (`D16-T`), hợp đồng chấp nhận

1. **Chấp nhận `NEW_APPLICATION`:** gọi `CatalogApi.findCatalogEntryOfSoftware(tx, { name: softwareName, homepageUrl })` và đọc ứng dụng trong `entry` của kết quả.
   Đúng `applicationId` IT gửi ⟹ hợp lệ. `null` hoặc khác ⟹ 422 `DEPARTMENT_SOFTWARE.APPLICATION_MISMATCH` (mới) `details: { expectedName, expectedHost }`.
   Thay luật ở §3 R2.5 (bỏ nhánh "null hợp lệ" và 409 khi khớp id khác).
2. **VD-11 thay bằng hai ca:**
   - VD-11a: đề xuất "Miro", IT đưa `applicationId` của Figma ⟹ 422 `APPLICATION_MISMATCH`.
   - VD-11b: đề xuất "Miro", IT đưa một ứng dụng tên "Board" trang chủ khác ⟹ 422 `APPLICATION_MISMATCH`.

   Đề xuất vẫn `PENDING` ở cả hai ca. MUT-2 = bỏ phép kiểm khớp ⟹ VD-11a đỏ.

3. **Chấp nhận `CATALOG`:** route không đọc body (giữ hành vi cũ, body gửi kèm bị bỏ qua).
   `NEW_APPLICATION`: body `{ applicationId, planId, review }` bắt buộc ⟹ thiếu ⟹ 422 `VALIDATION_ERROR`.
   Service đọc `kind` của đề xuất đã lưu rồi mới kiểm body.
4. **Giao dịch chấp nhận** giữ nguyên khung hiện có của `department-software-proposal.service.ts:112-129`: khóa phòng, kiểm IT đang xử lý, cập nhật có điều kiện, `ensureEntry`, audit, thông báo. Không khóa catalog. Đọc ứng dụng và gói như `assertInCatalog` (ứng dụng chưa ngừng dùng, gói thuộc ứng dụng).
5. **Thông báo:**
   - `department-software-notice.service.ts` thêm tham số `softwareName` khi `applicationId` rỗng.
   - Cho phép tham số mới ở `notifications/inbox/inbox.policy.ts:299-300` và cho chữ dùng nó ở `notification-texts-licensing.types.ts:282-305` (dùng `{softwareName}` khi không có `{applicationId:name}`).
6. **Seed:**
   - Đề xuất `PENDING`: "Miro" (chưa có trong danh mục).
   - Đề xuất `ACCEPTED`: tạo đề xuất "HR Portal" (`internalSoftware = true`) ⟹ tạo ứng dụng nội bộ "HR Portal" K5 ⟹ chấp nhận.

   Khóa nhận diện khi chạy lại seed là `(department, normalized_software_name)`. Không seed đề xuất trùng tên ứng dụng đã có.

7. `referenceUrl` ≤ 500 ký tự, `https`.
   Cột intake bắt buộc khi `NEW_APPLICATION` gồm: `software_name`, `normalized_software_name`, `homepage_url`, `vendor_name`, `purpose`, `expected_users`, `data_class`, `needs_sso`, `alternatives_considered`, `internal_software`.

### 11.3. R12 — phạm vi xóa mở rộng; precheck và giao dịch M4; runbook deploy (`D16-S`)

1. **Xóa thêm** hai capability chỉ phục vụ luồng cũ, kèm route và provider:
   - `requests/assessment-decision/` (`assessmentDecisionList`, trả lại đánh giá);
   - `requests/catalog-link/` (`accessRequestCatalogLink`).
2. **Sửa thêm:**
   - Bỏ phần đánh giá trong `requests/need-decision/need-decision-effects.service.ts`.
   - Bỏ dùng `proposal` ở:
     - `need-decision-queue.mapper.ts:68`;
     - `spend-approval.mapper.ts:5,123`, `spend-queue.service.ts:73`, `spend-request.repo.ts:81`;
     - `access-request-query.service.ts:3,103,231,271`;
     - `request-actions.ts:281,559`;
     - `requests/year-start-commitments/year-start-commitments.repo.ts:210,249` (đúng đường dẫn).
   - Kiểu còn dùng cho case A trong `access-request/assessment-record.types.ts` (vd. `Quote`, dùng ở `repricing/quote-pricing.policy.ts:5`, `requests-routing-facade.module.ts`) chuyển sang `requests/access-request/quote.types.ts`. Phần còn lại của tệp xóa.
   - **Giữ** `CatalogApi.findCatalogEntryOfSoftware` và helper của nó.
3. **Cách xác định hết chỗ cần sửa:**
   - Sau khi xóa thư mục, `pnpm typecheck` báo lỗi ⟹ mỗi lỗi là một chỗ phải sửa.
   - `git grep` theo `R12-INVENTORY.md` bắt các literal còn lại.
   - Bảng "test ngoài inventory" ở PLAN 0.4 liệt kê các test gọi helper.
4. **M4:**
   - Một giao dịch `BEGIN … COMMIT`, `SET LOCAL lock_timeout = '5s'`.
   - Đầu giao dịch: `LOCK TABLE access_requests, access_request_steps, controlled_wait_alerts, step_sla_reminders, access_request_proposals, access_request_assessments IN ACCESS EXCLUSIVE MODE`. Tên bảng thật lấy ở `requests.prisma:429,852,1030`.
   - Precheck đếm từng chỗ, mỗi chỗ > 0 ⟹ `RAISE EXCEPTION` liệt kê **mọi** số đếm:
     - `access_requests.branch = 'NEW_SOFTWARE'`;
     - `access_requests.state IN ('AWAITING_IT_ASSESSMENT','IT_REJECTED')`;
     - các cột `AccessRequestStepKind` ở ba bảng `= 'IT_ASSESSMENT'`;
     - số hàng hai bảng cũ.
   - DDL chạy cùng giao dịch.
   - VD-19 kiểm từng cột (một ca mỗi cột) và kiểm thông báo lỗi có số đếm.
5. **Runbook deploy Đợt 3** (`D16-S`, thay `seed.sh --confirm-reset` ở §3 R12.4 và §9). Owner chạy, điều phối soạn lệnh chi tiết trước deploy:
   1. Backup DB (`pg_dump`).
   2. Dừng `api`, `worker`.
   3. `DROP DATABASE` / `CREATE DATABASE` cùng tên, cùng owner, bằng tài khoản quản trị Postgres trên VPS.
   4. Chạy CD `Backend CD (Deploy to VPS)` `mode = deploy` cho `main` có Đợt 3. Migration chạy trên DB trống, precheck M4 qua.
   5. Chạy `scripts/ops/seed.sh --app-dir <dir> --config <file>`. DB trống nên script đi nhánh `NOT_MIGRATED`/`EMPTY` và seed bằng image Đợt 3 vừa promote.
   6. Điều phối kiểm chỉ đọc.

### 11.4. R8 — đường ghi, nguồn (`D16-U`), gia hạn, bằng chứng, chi phí

1. **Thứ tự kiểm** (sửa §3 R8.2):
   - (a) IT phụ trách nguồn ⟹ 403.
   - (b) Trong giao dịch: `lockSpendingApproverAmong` ⟹ 422 `NOT_SPENDING_APPROVER`.
   - (c) Khóa và kiểm tệp bằng chứng: gắn trước kho, theo tầng tệp của `docs/rules/database-business.md`.
   - (d) Khóa nguồn và kiểm lại IT phụ trách trên nguồn đã khóa.
   - (e) Kiểm `ALREADY_HELD`.
   - (f) Lấy ghế hoặc khóa.
   - (g) Ghi Assignment.
2. **Nguồn (`D16-U`):**
   - K2 chỉ khi dòng thuộc thuê bao **mua cố định** và còn ghế _Trống_ theo đúng hàm đếm sức chứa mà đường cấp dùng dưới khóa. Thuê bao tính theo thành viên (`seatCounting = MEMBERS`) ⟹ 409 `ROLE_RIGHT.SOURCE_NOT_POOL` (mới).
   - K4: chọn khóa _Trống_ id nhỏ nhất bằng hàm chọn khóa rảnh có sẵn ở `license-key.repo.ts:325-335`, dưới khóa lô `LicenseLotApi.lockLot`. Rồi gắn bằng `LicenseKeyAssignmentService.assign`. Xung đột ⟹ 409 `NO_FREE_SEAT`.
3. **Ghi:**
   - Tách phần lấy ghế K2 của `ProvisioningGrantWriterService` (`provisioning-grant-writer.service.ts:70-95,179-208`) thành hàm dùng chung `takeFreeSeat(tx, …)`. Đường cấp theo Request gọi lại hàm này, hành vi không đổi; R8 cũng gọi nó.
   - `AssignmentRepo.insert` nhận thêm `grantedOn` và `roleRight`.
   - Trường của Assignment quyền theo vai:
     - `kind PERSONAL`, `source ROLE_RIGHT`;
     - `planId` lấy từ dòng hoặc lô, `subscriptionId` lấy từ dòng (K2) hoặc `null` (K4);
     - `accountIdentifier` chuẩn hóa như `createFromRequest`;
     - `costCenterId null`, `owningDepartmentId` = phòng hiện tại của người nhận hoặc `null`;
     - `validFrom = grantedOn = hôm nay` (ngày tổ chức), `validFromBasis ACTUAL`;
     - `validUntil null`, `roleRight true`.
   - Guard bất biến của `license_assignments` (`20261231005200_personnel_drop_transfer_grace:52-71`) thêm `role_right` vào bộ cột không được đổi.
   - CHECK M8: `role_right` ⟹ `source IN ('ROLE_RIGHT','RENEWAL_CARRY')`.
4. **Gia hạn và thôi vai:**
   - `AssignmentCarryRepo.carry` chép `role_right`. Khi chép một hàng `role_right`, nếu người giữ không còn `SPENDING_APPROVER` (đọc qua `IdentityAccessApi`, trong giao dịch gia hạn) thì **không chép** hàng đó; ghế về _Trống_ ở kỳ mới.
   - Listener thôi vai xử lý mọi Assignment `role_right` chưa kết thúc của người đó:
     - đang hiệu lực ⟹ `openRevocation` nguồn `ROLE_ENDED`, `referenceKind 'ROLE_CHANGE'`, `referenceId = change.id`. Gọi lại cùng sự kiện không tạo lý do trùng (luật `reasons.find` hiện có);
     - bắt đầu trong tương lai (`validFrom > hôm nay`, hàng gia hạn đã chép trước) ⟹ hủy bằng đường hủy Assignment chưa bắt đầu có sẵn trong `licensing/assignment` (`cancelledAt`). Tên hàm ghi vào PROGRESS. Không có hàm ⟹ `GAP`, dừng.
   - Thêm VD-42b: thôi vai trước ngày kỳ mới, đã có hàng gia hạn tương lai ⟹ hàng tương lai bị hủy, hàng hiện tại có thu hồi.
5. **Bằng chứng:**
   - Khai tệp dùng route khai tài liệu chung của `catalog` với `purpose = ROLE_RIGHT_EVIDENCE`, theo cách SaaS issue khai `SAAS_ISSUE_EVIDENCE`.
   - Đọc: `GET /api/v1/role-rights/{assignmentId}/evidence` trả danh sách. `POST /api/v1/role-rights/{assignmentId}/evidence/{documentId}/link` (`roleRightEvidenceLinkIssue`) gọi `CatalogApi.issueEvidenceLink`, theo mẫu `saas-issues.controller.ts:222`.
   - Quyền đọc qua `EvidenceReadAccess` listener của `licensing` (mẫu `saas-issue-evidence-read.listener.ts`): Super Admin, IT phụ trách nguồn.
   - M8 mở **cả hai** CHECK của `20261222000100_it_evidence_owner` (purpose, cặp owner/purpose) cho `LICENSE_ASSIGNMENT` + `ROLE_RIGHT_EVIDENCE`. Owner id là id Assignment được sinh trước khi insert.
   - VD-37b: tải link trái quyền ⟹ 404. Tệp đã gắn cho quyền khác ⟹ 422 `EVIDENCE_INVALID`.
6. **Chi phí:**
   - `AssignmentSeatMonthRepo` (`assignment-seat-month.repo.ts:64-85,112-126`) chọn thêm `role_right`.
   - Kiểu dữ kiện facade thêm `roleRight`.
   - `seat-month-seat-facts.service.ts:63` chép sang `SeatToCharge.roleRight`.
   - `seat-month-plan.policy.ts:122-155` gán `costCenterId = null` khi `seat.roleRight`.
   - K4 không tính seat-tháng nên không đổi.
   - `assignment.dto.ts:14,27` và `department-tools.controller.ts:48` mở danh sách `source` thêm `ROLE_RIGHT`.

### 11.5. B1 — Cost Center theo năm

1. Mỗi mục trả về theo **cặp (năm, Cost Center)**: `items[] = { year, costCenter: { id, code }, cycleState, submissionDeadline, decisionDeadline, proposalState, latestVersionState }`.
   Cost Center lấy từ `OrganizationReadApi.getUnitCostCenterHistory(departmentId)`. Một năm có mục cho mỗi Cost Center của phòng có đề xuất hoặc phiên bản năm đó. Năm không có dữ liệu ⟹ một mục với Cost Center hiện hành, `proposalState` và `latestVersionState` = `null`.
2. `CycleRepo.page` thêm tham số `excludeDraft: boolean` (lọc cả câu đếm).
3. Phiên bản mới nhất lấy bằng `VersionRepo.latestOf` (`version.repo.ts:570-580`) theo lô. Đề xuất lấy theo lô bằng repo đề xuất có sẵn.
4. Thêm VD-46b: phòng đổi Cost Center giữa 2026 và 2027 ⟹ mỗi năm hiện Cost Center của năm đó.

### 11.6. B2 — cửa thất bại

- VD-54 và VD-55 bị từ chối ngay ở cửa **xin mã email** (`budget-transfer-confirmation.service.ts:47-57,102-125` kiểm trước khi phát mã).
- Thêm VD-54b: xin mã khi quỹ đủ, giảm quỹ bằng một _Chuyển_ khác, rồi tạo ⟹ 422 `OVER_POOL_REMAINING` ở cửa tạo.
- `budget-pool-transfer.integration-spec.ts:149-153`: tách ca `adjustmentRequestId` khỏi ca `transferReason`. Ca `transferReason` giữ nguyên kỳ vọng.

### 11.7. B3 — nhận diện BM-10, guard, ký

1. Thêm cột `budget_review_lines.explanation_needs_form_attachment_id UUID` FK ⟹ `budget_attachments(id)`.
   Tệp BM-10 = tệp có id này. Minh chứng = các tệp `ATTACHED` khác có `review_line_id` = dòng.
2. Guard `budget_review_lines_explanation_guard` (`20261113102200_rv3_budget_review_explanations:35-63`) thêm `explanation_needs_form_lines` và `explanation_needs_form_attachment_id` vào bộ cột chỉ đổi khi kỳ chưa ký.
3. Mỗi lần giải trình **thay toàn bộ** tập tệp:
   - không gửi `evidenceAttachmentIds` ⟹ bỏ mọi minh chứng cũ (`REMOVED`);
   - gửi lại đúng id đang gắn ⟹ giữ, không đổi trạng thái.

   Link tới tệp `REMOVED` ⟹ 404.

4. Mã vấn đề dùng `kind`, như bộ đọc BM-10 (`proposal-form.policy.ts:68,161`): `details.problems[0].kind = 'FORM_REQUIRED'`, `truncated: false`. Sửa VD-48.
5. Thứ tự trong service:
   - kiểm phạm vi và trạng thái kỳ (`AWAITING_EXPLANATIONS`) trước khi đọc tệp;
   - đọc tệp ngoài giao dịch;
   - trong giao dịch: khóa kỳ `FOR SHARE` ⟹ khóa dòng `FOR UPDATE` ⟹ khóa tệp ⟹ **kiểm lại** trạng thái kỳ và trạng thái tệp ⟹ ghi.

   Kỳ đã ký khi ghi ⟹ 409 mã có sẵn của giải trình sau ký.

6. Thêm VD-51c: hai trưởng phòng/hai lần gửi cùng dòng song song ⟹ kết quả cuối có đúng một tập tệp `ATTACHED`.
7. Thêm VD-51d: sửa trực tiếp `explanation_needs_form_lines` bằng SQL sau ký ⟹ guard chặn.

### 11.8. R6 — đường dẫn đúng

- Route của trưởng phòng là `GET /api/v1/need-decisions` (`need-decision-queue.controller.ts:30`).
- Danh sách duyệt chi đi qua `spend-approval-view/spend-approval-queue.service.ts` (`SpendApprovalQueueService`), không qua `SpendApprovalViewService`.
- `grant-queue.repo.ts` có hai nhánh SQL (`:126`, `:143`), nhánh nào cũng phải chọn `switch_from_assignment_id`.

### 11.9. R7 — fixture

- VD-30 dùng fixture **mới**: Request K2 cấp từ ghế _Trống_, không lần mua.
- Ca `purchase-invoice-pool-variance.integration-spec.ts:289-329` có lần mua: hóa đơn tạo bằng route trước ⟹ đổi sang chèn hóa đơn đã lưu bằng fixture, để giữ test Finance ký.
- Giữ `poolSubscriptionOfPlan` cho đường xác nhận.
- Hai tệp đổi kết quả: `purchase-invoice-line-price.integration-spec.ts:102-136`, `purchase-invoice.integration-spec.ts:501,529-576`. Ca K2 theo Request ⟹ 422; ca theo `seatPurchaseId` giữ.

### 11.10. Quyết định Owner thêm (16/12)

| D     | Nội dung                                                              |
| ----- | --------------------------------------------------------------------- |
| D16-P | R8 làm đầy đủ                                                         |
| D16-S | Deploy Đợt 3 bằng runbook xóa trắng DB tay (§11.3.5)                  |
| D16-T | R2 chấp nhận phải khớp tên/miền (§11.2.1)                             |
| D16-U | R8 chỉ ghế _Trống_ thuê bao mua cố định + khóa K4 còn trống (§11.4.2) |

Lựa chọn thiết kế của điều phối, thêm vào danh sách ở §10:

- DĐ-9: R3 không lưu `normalized_tier`.
- DĐ-10: B1 trả theo cặp năm–Cost Center.
- DĐ-11: B3 mỗi lần giải trình thay toàn bộ tập tệp.
- DĐ-12: R8 gia hạn không chép quyền của người đã thôi vai.

## 12. Sửa 0.5 sau review "sẵn sàng code" bản 0.4 (thắng §11)

Nguồn: `egm/04-readiness-ban-0.4.md`.

### 12.1. R3 — thử lại bằng giao dịch mới

- Sửa tier làm như §11.1.3 (a)–(d). Khi tập kỳ/plan đổi thì ném lỗi nội bộ `TierSetChanged`. `PlanService.update` bắt lỗi này ở **ngoài** giao dịch rồi chạy lại toàn bộ giao dịch (`runner.run` mới), tối đa 3 lần. Quá 3 lần ⟹ 409 `PLAN.TIER_IN_USE`.
- Không thử lại trong cùng giao dịch.
- Khóa plan hiện có ở `plan.service.ts:214-216` (đường sửa) và `subscription-line.service.ts:239-249` (đường thêm dòng) được **thay** bằng lượt khóa sắp theo id của §11.1.2–§11.1.3, không khóa chồng thêm.
- Thêm VD-25c: tập plan nở thêm một plan có id nhỏ hơn P trong lúc sửa ⟹ không deadlock; kết quả là 200 hoặc 409.

### 12.2. R12 — runbook theo hướng dẫn cài mới (`D16-S`)

- Bước 3–5 của §11.3.5 làm đúng mục "Fresh installation over an old release state" ở `docs/guides/containers.md:406-413`:
  - giữ host lock;
  - lưu riêng trạng thái release cũ (`releases/current-image`, container API cũ) theo hướng dẫn trước khi gọi CD, để `deploy-release.sh:295-312` không dừng vì DB trống.
- Điều phối soạn runbook từng lệnh từ hướng dẫn này trước ngày deploy. Owner chạy.

### 12.3. R8 — trình tự K4

Một giao dịch, theo thứ tự:

1. Khóa tài khoản qua `lockSpendingApproverAmong`.
2. Khóa và kiểm tệp bằng chứng.
3. Khóa lô qua `LicenseLotApi.lockLot`, rồi khóa plan.
4. Áp điều kiện sức chứa F11 như `shared-pool.service.ts:296-315`: số khóa _Trống_ trừ số khóa đã dành cho Request đang chờ. Không còn ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`.
5. Chọn khóa đủ điều kiện có id nhỏ nhất: `IN_STORE` và không bị dành. Khóa nó qua `license-key.repo.ts` `lock(tx, id)`.
6. Insert Assignment.
7. `LicenseKeyAssignmentService.assign(tx, …)` gắn khóa vào Assignment.

Lỗi DB ở bước 6–7 ⟹ hủy cả giao dịch. Thêm các ca:

- VD-34b: lô còn 1 khóa nhưng khóa đó đã dành cho Request ⟹ 409 `NO_FREE_SEAT`.
- VD-34c: gắn khóa thất bại ⟹ không có Assignment nào được ghi.

### 12.4. R8 — thôi vai khi đã có kỳ gia hạn

Thay §11.4.4:

- **Carry** chép cờ `role_right` vô điều kiện. Carry **không đọc vai** và không khóa tài khoản, nên không ngược thứ tự khóa với giao dịch đổi vai. Bỏ MUT-17.
- **Listener thôi vai**, với mỗi Assignment `role_right` đang hiệu lực của người đó, xử lý trong giao dịch đổi vai, các Assignment sắp theo `compareSeatLockOrder`:
  1. Nếu có hàng gia hạn tương lai chưa bắt đầu ⟹ gọi `AssignmentCarryRepo.takeBack(tx, predecessorId, 'CANCELLED', now)` (`assignment-carry.repo.ts:82-98`). Hàm này hủy hàng tương lai và mở lại predecessor (`valid_until = NULL`).
  2. Sau đó `openRevocation` cho predecessor, nguồn `ROLE_ENDED`.
- `takeBack` trả `false` mà predecessor vẫn có `validUntil` ⟹ không mở thu hồi. Quyền tự hết ở ngày đó, ghi audit `ROLE_RIGHT.ENDED_WITH_PERIOD`.
- **VD-42b:** người giữ thôi vai sau khi đã carry, trước ngày kỳ mới. Kỳ vọng:
  - đổi vai commit;
  - hàng tương lai bị hủy (`cancelled_at` có giá trị);
  - predecessor có `valid_until = null` và có tác vụ `ROLE_ENDED`.
- **MUT-17 mới:** bỏ bước `takeBack` ⟹ VD-42b đỏ (hoặc `openRevocation` lỗi, rollback cả lần đổi vai).

### 12.5. R8 — VD-38 và `ALREADY_HELD`

- VD-38 đổi thành: hai IT ghi quyền theo vai cho **hai** Người duyệt chi khác nhau vào cùng một dòng còn đúng 1 ghế _Trống_ (đổi vai Người duyệt chi giữa hai lần dựng fixture, hoặc tạo bằng SQL). Một bên 201, bên kia 409 `NO_FREE_SEAT`.
- Thêm VD-38b: cùng người, cùng gói, gửi hai lần ⟹ lần sau 409 `ROLE_RIGHT.ALREADY_HELD`.

### 12.6. R9 — phiên bản được xem và phân trang

1. `latestVersionState`:
   - Trưởng phòng: phiên bản mới nhất **chưa tách** có `state ∈ { APPROVED_AWAITING_ISSUE, APPROVED }` (`QĐ-122h`: trưởng phòng không xem phiên bản Finance chốt trước khi Người duyệt chi duyệt).
   - `FINANCE`, `SPENDING_APPROVER`: phiên bản mới nhất chưa tách, mọi trạng thái.
   - Lọc theo trạng thái **trước** khi chọn bản mới nhất. Dùng một câu theo lô mới `VersionRepo.latestVisibleOf(pairs, states)`, không dùng `latestOf`.
   - VD-44b: Finance có bản `DRAFT` mới hơn bản `APPROVED` ⟹ trưởng phòng thấy `APPROVED`.
2. **Phân trang theo cặp năm–Cost Center:**
   - Tập cặp dựng bằng một câu SQL: các kỳ không `DRAFT` × các Cost Center trong lịch sử của phòng. Chỉ giữ cặp có đề xuất hoặc phiên bản, cộng một cặp với Cost Center hiện hành cho năm không có cặp nào.
   - Sắp `year DESC, costCenterCode ASC`. `skip`/`take`/`total` tính trên tập cặp. `CycleRepo.page` không dùng cho route này (bỏ §11.5.2).
   - Phòng chưa từng có Cost Center ⟹ `items` rỗng, `total = 0`.

### 12.7. R10 — gửi lại BM-10 đang gắn

- `needsFormAttachmentId` trỏ tệp `ATTACHED` của **chính dòng đó** ⟹ đọc lại tệp đó bằng hàm mới `ProposalFormService.attachedFormOf(tx, attachmentId, 'REVIEW_EXPLANATION', reviewLineId)`, rồi `read` với `amount` **mới**.
- Dưới khóa, kiểm lại tệp vẫn `ATTACHED` của dòng. Tệp `UPLOADED` đi đường `uploadedFormOf` như cũ.
- VD-51e: gửi lại cùng id, Tổng khớp số mới ⟹ 200. Tổng lệch ⟹ 422 `NEEDS_FORM_INVALID`.

### 12.8. Sửa sau review hẹp §12 (16/12, thắng §12.3, §12.4, §12.6)

1. **F11 cho K4 (thay §12.3 bước 4–5):**
   - Dùng đúng luật F11 hiện hành: gọi `SharedPoolService.assertK4LotGrantable(tx, { planId, lotId, requestId: null, afterKeyAssigned: false })` (`shared-pool.service.ts:296-315`), tức luật giữ chỗ theo **số lượng của cả lô**. Lỗi `LicenseLotReservedForRequestError` ⟹ map 409 `ROLE_RIGHT.NO_FREE_SEAT`.
   - Sau đó chọn khóa `IN_STORE` có id nhỏ nhất của lô, khóa nó, rồi làm tiếp bước 6–7 của §12.3.
   - Bỏ luật "loại từng khóa đã dành".
   - VD-34b thay bằng hai ca:
     - lô `REQUEST` của Request khác, mua 3 suất, 2 người thụ hưởng đang chờ, mới nhập 1 khóa ⟹ 201 (phần dư 3 − 2 = 1 > 0 theo F11);
     - lô `REQUEST` của Request khác đã hết phần dư ⟹ 409.
2. **Thôi vai sau khi đã carry (thay §12.4 phần listener):**
   - Thêm `takeBackCarry?: boolean` vào `OpenRevocationInput` (`licensing.types.ts`).
   - `RevocationService.open` (`revocation.service.ts`):
     - Giữ nguyên thứ tự khóa hiện có: `RevocationOpeningQuery.lock`, gồm tác vụ ⟹ `AssignmentEndService.lock(predecessor)`.
     - Sau đó, **chỉ khi** `takeBackCarry`: gọi `AssignmentCarryRepo.takeBack(tx, assignmentId, 'CANCELLED', now)`. Hàm này cập nhật successor (hàng sau trong chuỗi carry, khóa **sau** predecessor, giống đường hủy cấp đang dùng `takeBack`), rồi đọc lại predecessor.
     - Rồi mới `assertRevocable` và mở tác vụ như hiện có.
   - Listener gọi `openRevocation(…, { source: 'ROLE_ENDED', takeBackCarry: true, … })` cho từng Assignment `role_right` đang hiệu lực, sắp theo `compareSeatLockOrder`. Listener không gọi `takeBack` trực tiếp.
   - Như vậy mọi khóa đi theo đúng một đường của luồng thu hồi, không có thứ tự khóa riêng.
   - `takeBackCarry` chỉ dùng cho nguồn `ROLE_ENDED`; nguồn khác truyền vào ⟹ lỗi lập trình (`RevocationInputError`).
3. **R9 che cả sự tồn tại (thay §12.6.2 phần dựng tập cặp):**
   - Với trưởng phòng, một cặp (năm, Cost Center) chỉ được tính khi có **đề xuất BM-10 của chính Cost Center đó** (mọi trạng thái), hoặc có phiên bản ở `APPROVED_AWAITING_ISSUE` / `APPROVED` chưa tách.
   - Phiên bản `DRAFT`, `SENT`, `CHANGES_REQUESTED`… không làm cặp xuất hiện.
   - Bộ lọc áp **khi dựng tập cặp**, trước khi đếm và phân trang.
   - `FINANCE`, `SPENDING_APPROVER`: mọi phiên bản.
   - VD-44c: Cost Center cũ của phòng chỉ có một `DRAFT` do Finance tạo ⟹ trưởng phòng không thấy cặp đó, `total` không tính.

### 12.9. Sửa sau readiness hẹp §12.8 (16/12, bản 1.1, thắng §12.3, §12.4, §12.5, §12.6, §12.8; báo cáo `egm/06-readiness-hep-s12.8.md`)

Quyết định Owner 16/12: `D16-Z`, `D16-AA`, `D16-AB` (`../../coordinator/2026-12-13/DECISIONS.md`).

#### 12.9.1. K4 của quyền theo vai chỉ lấy lô không giữ cho Request (`D16-Z`, thay §12.3 bước 4–5 và §12.8.1)

Một giao dịch, theo thứ tự (giữ bước 1–3 và 6–7 của §12.3):

1. Khóa tài khoản qua `lockSpendingApproverAmong`.
2. Khóa và kiểm tệp bằng chứng.
3. Khóa lô qua `LicenseLotApi.lockLot`, rồi khóa plan.
4. Đọc lô bằng `LicenseLotStockApi.accountLotCandidates(planId, undefined, tx)` (API công khai của `catalog`, đúng lời gọi `SharedPoolService.assertK4LotGrantable` đang dùng, `shared-pool.service.ts:305`; `grantable` đã trừ tác vụ cấp chưa có khóa, `license-lot-stock.service.ts:263`). Lô không có trong danh sách ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`.
5. Lô có `purpose = 'REQUEST'` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, `details.reason = 'LOT_RESERVED_FOR_REQUEST'`. Quyền theo vai **không** dùng lô mua cho Request, kể cả lô còn dư theo F11. Không gọi `assertK4LotGrantable`, không ghi chi phí lô.
6. `grantable ≤ 0` (đã trừ tác vụ cấp đang chờ) ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, `details.reason = 'NO_FREE_KEY'`.
7. Chọn và khóa khóa bằng hàm mới `LicenseKeyRepo.lockFreeOfLot(tx, lotId)`: `SELECT … FROM license_keys WHERE license_lot_id = $1 AND status = 'IN_STORE' AND withdrawn_at IS NULL ORDER BY id ASC LIMIT 1 FOR UPDATE` (cùng cột trả về như `lock(tx, id)`, `license-key.repo.ts:325`). Không có ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, `details.reason = 'NO_FREE_KEY'`.
8. Insert Assignment, rồi `LicenseKeyAssignmentService.assign(tx, …)`. Lỗi ở bước này ⟹ hủy cả giao dịch.

VD (thay VD-34b của §12.3 và §12.8.1):

- **VD-34b:** lô `purpose = REQUEST` của Request khác còn khóa `IN_STORE` ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, `details.reason = LOT_RESERVED_FOR_REQUEST`; không Assignment, khóa vẫn `IN_STORE`.
- **VD-34d:** lô thường có 2 khóa `IN_STORE`, khóa id nhỏ hơn đã rút (`withdrawn_at` có giá trị) ⟹ 201, khóa được gắn là khóa **chưa rút**.
- **VD-34e:** lô thường có 1 khóa `IN_STORE` nhưng có 1 tác vụ cấp K4 đang chờ của lô (`grantable = 0`) ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, `details.reason = NO_FREE_KEY`.
- VD-34c giữ nguyên.

#### 12.9.2. Thôi vai khi đã carry: kết quả rõ cho từng ca (`D16-AA`, thay §12.8.2)

`OpenRevocationInput.takeBackCarry?: boolean` giữ như §12.8.2, chỉ cho nguồn `ROLE_ENDED` (nguồn khác ⟹ `RevocationInputError`).

**Thứ tự khóa khi `takeBackCarry`** (thay bước khóa của `RevocationOpeningQuery.lock`, `provisioning-revocation-opening-query.service.ts:29-48`; mọi khóa tác vụ đứng trước mọi khóa Assignment, như đường hiện có):

1. Đọc (không khóa) successor bằng hàm mới `AssignmentCarryRepo.liveSuccessorOf(tx, predecessorId)`: hàng `predecessor_id = $1 AND source = 'RENEWAL_CARRY' AND failed_at IS NULL AND cancelled_at IS NULL AND valid_until IS NULL` (cùng điều kiện `takeBack`, `assignment-carry.repo.ts:82-100`).
2. `tasks.lockLiveRevocation(tx, predecessorId)`, rồi (có successor) `tasks.lockLiveRevocation(tx, successorId)`.
3. `ending.lock(tx, predecessorId)`, rồi (có successor) `ending.lock(tx, successorId)`.
4. Đọc lại successor dưới khóa (bước 1 có thể đã đổi).

**Quyết định theo ca** (sau bước 4):

| Ca  | Điều kiện                                                                 | Làm                                                                                                                       | Kết quả trả về                                |
| --- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| K1  | Có successor, successor **có** tác vụ thu hồi đang mở (ví dụ `DEPARTURE`) | **Không** gọi `takeBack`; successor để tác vụ có sẵn xử lý. Predecessor: như K3/K4 theo `validUntil` của nó               | Theo K3 / K4                                  |
| K2  | Có successor, successor **không** có tác vụ đang mở                       | `takeBack(tx, predecessorId, 'CANCELLED', now)` ⟹ predecessor `valid_until = NULL`, rồi đi tiếp K4                        | Theo K4                                       |
| K3  | Predecessor còn `validUntil` (hết theo kỳ)                                | Không mở tác vụ; ghi audit `ROLE_RIGHT.ENDED_WITH_PERIOD` (`assignmentId`, `validUntil`, `changeId`) trong cùng giao dịch | `{ kind: 'ENDED_WITH_PERIOD', assignmentId }` |
| K4  | Predecessor `validUntil = NULL`                                           | `assertRevocable` rồi mở / thêm lý do như hiện có (luật `reasons.find` chống trùng)                                       | `{ kind: 'OPENED', …OpenedRevocation }`       |

- Kiểu trả về mới `RoleEndRevocationOutcome = { kind: 'OPENED' } & OpenedRevocation | { kind: 'ENDED_WITH_PERIOD'; assignmentId: string }` ở `licensing.types.ts`; chỉ đường `takeBackCarry` trả kiểu này (hàm riêng `RevocationService.openForRoleEnd`, gọi chung phần mở tác vụ với `open`). `open` giữ kiểu `OpenedRevocation` cho mọi nguồn khác.
- Không ca nào ném lỗi làm rollback giao dịch đổi vai.
- **Đồng thời với nghỉ việc:** giao dịch đổi vai đã khóa tài khoản / nhân viên (tầng đầu của thứ tự khóa chuẩn) trước listener; luồng nghỉ việc cũng khóa nhân viên trước khi mở thu hồi ⟹ hai luồng chạy nối tiếp. Reviewer readiness kiểm lại điều này trên code (`account-status.service.ts:112-135`, `offboarding-revocation.service.ts:53-92`); sai ⟹ dừng, báo điều phối.

VD (bổ sung VD-42b của §12.4):

- **VD-42c (K1):** A đã carry, successor đã có tác vụ `DEPARTURE` đang mở; thôi vai trước ngày kỳ mới ⟹ đổi vai commit; successor **không** bị hủy, tác vụ `DEPARTURE` giữ nguyên; predecessor theo K3 (nếu còn `validUntil`) ⟹ không thêm tác vụ, có audit `ROLE_RIGHT.ENDED_WITH_PERIOD`.
- **VD-42d (K3, không successor):** predecessor đã hết theo kỳ, không hàng gia hạn ⟹ đổi vai commit, không tác vụ, có audit `ROLE_RIGHT.ENDED_WITH_PERIOD`.
- **MUT-17** (giữ §12.8.2): bỏ nhánh `takeBack` ở K2 ⟹ VD-42b đỏ. **MUT-17b** (mới): K1 vẫn gọi `takeBack` ⟹ VD-42c đỏ.

#### 12.9.3. R9: tập cặp, cặp mặc định và mã lỗi (`D16-AB`, thay §12.6.2 và §12.8.3 phần cặp)

1. **Mã lỗi** (thay R9 "Quyền"):
   - Người gọi chỉ có vai trưởng phòng: phòng `id` không phải phòng mình đang làm trưởng ⟹ 403 `BUDGET.NOT_YOUR_COST_CENTER`, **kể cả** khi `id` không tồn tại (không lộ phòng có hay không).
   - `FINANCE`, `SPENDING_APPROVER`: phòng không tồn tại ⟹ 404 `DEPARTMENT.NOT_FOUND`; phòng có nhưng chưa có cặp ⟹ 200, `items = []`, `total = 0`.
   - Người có cả vai trưởng phòng và `FINANCE` / `SPENDING_APPROVER` ⟹ theo luật `FINANCE` / `SPENDING_APPROVER`.
2. **Tập cặp:** điều kiện "cặp được tính" áp **trước** mọi bước khác, rồi mới xét cặp mặc định:
   - Tập `V` = các cặp (năm có kỳ khác `DRAFT`, Cost Center trong lịch sử phòng) thỏa điều kiện xem của vai (§12.8.3: trưởng phòng ⟹ có đề xuất BM-10 của chính Cost Center hoặc phiên bản `APPROVED_AWAITING_ISSUE` / `APPROVED` chưa tách; `FINANCE` / `SPENDING_APPROVER` ⟹ có đề xuất hoặc phiên bản chưa tách bất kỳ).
   - **Cặp mặc định:** với mỗi năm có kỳ khác `DRAFT` mà **`V` không có cặp nào của năm đó**, thêm cặp (năm, Cost Center hiện hành của phòng) với `proposalState = null`, `latestVersionState = null` — chỉ khi phòng có Cost Center hiện hành.
   - Phiên bản "chưa tách" dùng cùng điều kiện `detached_at IS NULL` ở cả bước dựng cặp và `VersionRepo.latestVisibleOf`.
   - Sắp, `skip`/`take`/`total` trên `V ∪ cặp mặc định` (§12.6.2).
3. **Ranh giới module:** id và mã Cost Center trong lịch sử phòng lấy qua `OrganizationReadApi` (hàm có sẵn đọc Cost Center của phòng; tên hàm ghi PROGRESS, không có ⟹ `GAP`, dừng) rồi truyền vào `DepartmentCyclesRepo`; SQL của repo chỉ đọc bảng của `budgets` (`docs/rules/module-structure.md`).
4. VD:
   - **VD-44c (thay §12.8.3):** Cost Center cũ của phòng chỉ có `DRAFT` do Finance tạo, Cost Center hiện hành chưa có gì, kỳ 2027 mở ⟹ trưởng phòng thấy **đúng một** cặp (2027, Cost Center hiện hành, hai trạng thái `null`), `total = 1`. Thêm / bỏ `DRAFT` ẩn đó ⟹ toàn bộ phản hồi (kể cả `total`, trang rỗng khi `page = 2`) giống hệt.
   - **VD-45 (giữ):** trưởng phòng ENG đọc DES ⟹ 403. **VD-45b:** trưởng phòng ENG đọc UUID không tồn tại ⟹ 403 `BUDGET.NOT_YOUR_COST_CENTER`.
   - **VD-45c:** Finance đọc UUID không tồn tại ⟹ 404 `DEPARTMENT.NOT_FOUND`; Finance đọc phòng có nhưng chưa có Cost Center ⟹ 200, `total = 0`.

#### 12.9.4. VD-38 dựng được (thay §12.5 phần VD-38)

- Unique index chỉ cho một grant `SPENDING_APPROVER` hiệu lực mỗi tổ chức (`20261102082906_identity_direct_roles/migration.sql:104-108`), nên không dựng được hai Người duyệt chi cùng lúc.
- **VD-38 mới:** dòng K2 còn đúng 1 ghế _Trống_. Song song (barrier hai connection): IT ghi quyền theo vai cho Người duyệt chi A **và** IT hoàn tất tác vụ cấp theo Request của nhân viên E trên cùng dòng. Kỳ vọng: đúng một bên thành công; bên thua: R8 ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`, hoặc tác vụ cấp ⟹ lỗi hết ghế có sẵn của đường hoàn tất (mã ghi theo code hiện có, kiểm trên dây). Sau cùng dòng có đúng 0 ghế _Trống_.
- VD-38b giữ (cùng người, cùng gói, gửi hai lần ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`).

### 12.10. Sửa sau readiness hẹp §12.9 (16/12, bản 1.2, thắng §12.1–§12.9; báo cáo `egm/07-readiness-hep-s12.9.md`)

Quyết định Owner 16/12: `D16-AD` (thay `D16-AA`) — quyền theo vai **vẫn tự gia hạn**; thôi vai thu hồi **từng hàng còn mở** qua đường mở thu hồi có sẵn, không đụng chuỗi carry.

#### 12.10.1. Bỏ toàn bộ cơ chế "takeBack khi thôi vai" (thay §12.4 phần listener, §12.8.2, §12.9.2)

- **Bỏ:** `takeBackCarry`, `RevocationService.openForRoleEnd`, `RoleEndRevocationOutcome`, `AssignmentCarryRepo.liveSuccessorOf`, thứ tự khóa cặp của §12.9.2, các ca K1–K4, VD-42c, VD-42d (bản §12.9), MUT-17 / MUT-17b (bản §12.8, §12.9), listener `role-right-ended.listener.ts`. `RevocationService.open`, `RevocationOpeningQuery.lock`, `AssignmentCarryRepo.takeBack` **không đổi**.
- **Giữ:** carry chép cờ `role_right` vô điều kiện, không đọc vai (§12.4 đoạn "Carry").

#### 12.10.2. Thu hồi khi thôi vai bằng job quét (thay listener)

Lý do không dùng listener trong giao dịch đổi vai: giao dịch đó phát tối đa hai sự kiện đổi vai, listener `requests` đã khóa `access_requests` (tầng `4`) trước hoặc sau; listener `licensing` khóa tác vụ thu hồi (tầng `3b`) và kho / Assignment (`6`–`8`) sẽ ngược thứ tự khóa ở một trong hai lần phát (`role-grant.service.ts:31-60`, `docs/rules/database-business.md` bảng tầng).

- **Job** `licensing/role-right/role-right-end.job.ts` (`RoleRightEndSweeper`, theo mẫu `budgets/attachment/budget-attachment-expiry.job.ts`: chờ 5 phút sau khởi động, quét mỗi 60 phút, lỗi một lượt chỉ ghi log, đăng ký trong module `licensing` chạy ở process worker như các sweeper hiện có). Logic ở `role-right-end.service.ts` (`RoleRightEndService.sweep(now)`), job chỉ gọi.
- **Ứng viên** (đọc, không khóa) — hàm mới `AssignmentRepo.openRoleRights(tx?)`: Assignment `role_right = true`, `kind = PERSONAL`, `failed_at IS NULL`, `cancelled_at IS NULL`, `valid_until IS NULL` (gồm cả hàng gia hạn **chưa tới ngày bắt đầu**), **và không** có tác vụ `REVOKE` đang sống (trạng thái ngoài `CLOSED_FAILED`, `CANCELLED`, `COMPLETED`) mang lý do `ROLE_ENDED` chưa rút. Hàng có `valid_until` (hàng kỳ cũ đã carry, tự hết theo kỳ) **không** là ứng viên, không ghi gì.
- **Mỗi ứng viên một giao dịch riêng**, theo thứ tự `(subscription_id hoặc license_lot_id, id)` tăng:
  1. `IdentityAccessApi.lockSpendingApproverAmong(tx, [employeeId])` — khóa tài khoản `FOR SHARE` (cùng hàng mà cấp / thu hồi vai giữ `FOR UPDATE`, `account-record.service.ts:66-76`) ⟹ quét và đổi vai chạy nối tiếp. Người đó **vẫn** giữ `SPENDING_APPROVER` ⟹ bỏ qua, commit rỗng.
  2. `LicensingApi.openRevocation(tx, SYSTEM, { assignmentId, source: 'ROLE_ENDED', decision: { decidedRole: 'SYSTEM', referenceKind: 'ROLE_RIGHT', referenceId: assignmentId }, noReopenAfterFailure: true })` — đường mở thu hồi có sẵn, giữ nguyên thứ tự khóa tác vụ `3b` ⟹ kỳ / dòng / lô ⟹ Assignment `8`.
     - Đã có tác vụ thu hồi đang sống (ví dụ `DEPARTURE`) ⟹ thêm lý do `ROLE_ENDED` vào tác vụ đó (`reasonAdded`), theo luật hiện có.
     - Tác vụ `ROLE_ENDED` trước đó đã `CLOSED_FAILED` ⟹ `noReopenAfterFailure` trả lại tác vụ cũ, không mở lại (IT xử lý tay).
     - `AssignmentNotOpenError` (hàng vừa kết thúc giữa lúc đọc và lúc khóa) ⟹ bắt, bỏ qua hàng đó, commit rỗng. Lỗi khác ⟹ rollback giao dịch của hàng đó, ghi log, sang hàng sau.
- **Hạn tác vụ:** `REVOCATION_DUE_WORKING_DAYS` tính từ ngày job mở (giữ §3 R8). Trễ tối đa một chu kỳ quét (60 phút) so với lúc đổi vai.
- **Hệ quả đã chấp nhận (`D16-AD`):** hàng kỳ cũ (đã có `valid_until` vì carry) vẫn ghi nhận tới hết kỳ; seat-tháng của nó vào _Chưa phân bổ_ như mọi ngày quyền theo vai (§11.4.6).

#### 12.10.3. VD và MUT (thay VD-39, VD-42, VD-42b–42d; giữ VD-40, VD-41)

| VD     | Cho                                                                                  | Khi                              | Thì                                                                                                                                           | Mức |
| ------ | ------------------------------------------------------------------------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| VD-39  | A giữ quyền theo vai M365 (K2), Super Admin chuyển vai Người duyệt chi từ A sang B   | Chạy `RoleRightEndService.sweep` | Tác vụ `REVOKE` nguồn `ROLE_ENDED`, `referenceKind = ROLE_RIGHT`, `referenceId` = id Assignment của A; hạn theo `REVOCATION_DUE_WORKING_DAYS` | I   |
| VD-39b | Như VD-39                                                                            | Chạy `sweep` hai lần             | Vẫn đúng 1 tác vụ, 1 lý do `ROLE_ENDED`                                                                                                       | I   |
| VD-39c | A thôi vai rồi được cấp lại `SPENDING_APPROVER` trước lượt quét                      | `sweep`                          | Không tác vụ nào                                                                                                                              | I   |
| VD-39d | Đổi vai và `sweep` chạy song song (2 connection, barrier)                            | —                                | Không deadlock (`40P01`); kết quả là VD-39 hoặc VD-39c tùy bên vào trước                                                                      | I   |
| VD-42  | Quyền theo vai của A được gia hạn (`RENEWAL_CARRY`)                                  | Đọc                              | Hàng mới `role_right = true`                                                                                                                  | I   |
| VD-42b | A đã carry (hàng kỳ cũ có `valid_until`, hàng mới chưa tới ngày bắt đầu), A thôi vai | `sweep`                          | Tác vụ `ROLE_ENDED` mở cho **hàng mới**; hàng kỳ cũ không có tác vụ, không đổi                                                                | I   |
| VD-42c | Như VD-42b, hàng mới đã có tác vụ `DEPARTURE` đang mở                                | `sweep`, rồi hủy hồ sơ nghỉ việc | Sau `sweep`: cùng tác vụ, thêm lý do `ROLE_ENDED`. Sau hủy nghỉ việc: lý do `DEPARTURE` bị rút, tác vụ **vẫn sống** với lý do `ROLE_ENDED`    | I   |

- **MUT-17 (CI):** bỏ bước 1 (không kiểm người còn giữ vai) ⟹ VD-39c đỏ.
- **MUT-17b (CI):** ứng viên chỉ lấy hàng đã bắt đầu (`valid_from <= hôm nay`) ⟹ VD-42b đỏ.

#### 12.10.4. Sửa chung khác (từ `egm/07-readiness-hep-s12.9.md`)

1. **VD-38 (thay §12.9.4):** dòng K2 thuê bao mua cố định còn đúng 1 ghế _Trống_. Song song (2 connection, barrier): `POST /api/v1/role-rights` cho Người duyệt chi A **và** `POST /api/v1/provisioning-tasks` **mở cấp** một Request đã duyệt của nhân viên E, chỉ định cùng dòng, không gửi `purchase`. Đúng một bên `201`. Bên thua: R8 ⟹ 409 `ROLE_RIGHT.NO_FREE_SEAT`; mở cấp ⟹ 409 `LICENSE_ASSIGNMENT.SEAT_CAPACITY` (mã đã ghim ở `test/integration/licensing/provisioning-grant-http.integration-spec.ts:142`). Sau cùng dòng có 0 ghế _Trống_.
2. **R9 — cặp mặc định cho mọi vai (bổ sung §12.9.3 mục 2):** "phòng chưa có cặp" xét **sau** khi thêm cặp mặc định. Finance / Người duyệt chi đọc phòng có Cost Center hiện hành và có kỳ khác `DRAFT` nhưng chưa có BM-10 / phiên bản ⟹ 200, mỗi năm một cặp mặc định (hai trạng thái `null`). Chỉ phòng **chưa từng** có Cost Center mới ra `items = []`.
   - **VD-45d:** Finance đọc phòng có Cost Center hiện hành, kỳ 2027 mở, chưa có gì ⟹ `total = 1`, cặp (2027, Cost Center hiện hành, `null`, `null`).
   - Dữ kiện Cost Center: `OrganizationReadApi.getUnitCostCenterHistory([departmentId], tx)` (lịch sử theo thời gian), `getUnitCostCenterIds([departmentId], tx)` (hiện hành), `costCentersByIds(ids, tx)` (lấy `code` để sắp) — `organization-read.api.ts:98`, `:414`.
3. **K4 R8 gắn khóa:** gọi `LicenseKeyAssignmentService.assign` với `licenseLotId = lotId`, `subscriptionId = null` (Assignment K4 của R8 không có `subscriptionId`).

### 12.11. Sửa sau readiness hẹp §12.10 (16/12, bản 1.3, thắng §12.1–§12.10; báo cáo `egm/08-readiness-hep-s12.10.md`)

Lượt §12.10 đóng cả 10 phát hiện của `egm/07-…`. Mục dưới sửa phát hiện 11–18. Không có quyết định nghiệp vụ mới: mọi mục giữ hành vi hiện có của đường thu hồi / gia hạn.

#### 12.11.1. Job chạy ở API, theo `ExpiryRevocationSweeper` (thay §12.10.2 mục "Job")

- `RoleRightEndSweeper` theo đúng mẫu `licensing/expiry/expiry-revocation.job.ts` (chờ 5 phút sau khởi động, lượt kế đặt 60 phút **sau khi lượt trước xong**), đăng ký provider ở `licensing/licensing.module.ts` cạnh `ExpiryRevocationSweeper` (`licensing.module.ts:310`) — chạy trong process API như sweeper đó (ADR-0018, ADR-0020). Không sửa `worker.module.ts`.
- "Trễ tối đa 60 phút" (§12.10.2) đổi thành: **nhịp quét dự kiến 60 phút**; lượt lỗi hoặc lượt chạy lâu làm lượt kế đến muộn hơn.
- `sweep(now)` truyền `now` xuống `openRevocation` (hạn tính theo ngày tổ chức của `now`).

#### 12.11.2. Tác vụ xuất hiện giữa hai lượt đọc: thử lại cả giao dịch (Blocker 11)

- `RevocationOpeningQuery.lock` (`provisioning-revocation-opening-query.service.ts:29-46`) khóa tác vụ lần hai **sau** đích và Assignment khi lần đầu chưa có tác vụ. Đường này có sẵn, các luồng khác giữ nguyên.
- Thêm cờ `lateTaskRetry?: boolean` vào `OpenRevocationInput` (`licensing.types.ts`). Khi `true`: lượt kiểm thứ hai **đọc không khóa** bằng `ProvisioningTaskRepo.hasLiveRevocation(tx, assignmentId)` có sẵn (`provisioning-task.repo.ts:463`); thấy tác vụ mới ⟹ ném `RevocationRetryError` (lỗi nội bộ mới ở `licensing/provisioning/revocation-opening-query/`), **không** khóa tác vụ đó.
- `RoleRightEndService` truyền `lateTaskRetry: true`; bắt `RevocationRetryError` ⟹ rollback giao dịch của hàng đó và chạy lại từ bước 1 (khóa tài khoản), **tối đa 3 lần**; lần 3 vẫn lỗi ⟹ ghi log, sang hàng sau (lượt quét kế xử lý).
- **VD-39e:** sweep đọc chưa có tác vụ; giữa lần đọc đầu và lần đọc hai, một giao dịch khác mở tác vụ `DEPARTURE` cho cùng hàng (barrier 2 connection) ⟹ không deadlock; sau cùng có **một** tác vụ với hai lý do `DEPARTURE` + `ROLE_ENDED`.

#### 12.11.3. Thứ tự khóa K2 / K4 của lượt mở (Major 14)

- Dùng nguyên `AssignmentEndService.lock` (`assignment-end.service.ts:34-42`): K2 (`subscriptionId` có giá trị) ⟹ tác vụ `3b` ⟹ đích thuê bao (kỳ `6` / dòng `6c` / plan `7`) ⟹ Assignment `8`; K4 của R8 (`subscriptionId = null`) ⟹ tác vụ `3b` ⟹ Assignment `8`, **không** khóa lô ở lượt mở (như mọi thu hồi K4 hiện có). Thứ tự quét ứng viên: `(subscription_id NULLS LAST, id)` tăng.

#### 12.11.4. Gia hạn khi còn tác vụ `ROLE_ENDED` (Major 13) — giữ guard hiện có

- Ghế cần carry có tác vụ thu hồi đang mở (kể cả `ROLE_ENDED`) ⟹ gia hạn trả 409 `SEATS_HAVE_OPEN_TASKS` như hôm nay (`renewal-outcome.service.ts:314`); IT hoàn tất / đóng tác vụ rồi ghi gia hạn. Đường tự gia hạn (`subscription-renewal-auto.service.ts`) theo đúng hành vi hiện có của nó khi gặp lỗi này.
- Carry chạy trước sweep ⟹ hàng mới (`valid_until IS NULL`) là ứng viên ở lượt quét kế.
- **VD-42d:** sweep mở `ROLE_ENDED` trên hàng đang hiệu lực rồi IT ghi gia hạn ⟹ 409 `SEATS_HAVE_OPEN_TASKS`. **VD-42e:** gia hạn (carry) xong rồi mới sweep ⟹ tác vụ mở cho hàng mới, hàng kỳ cũ không đổi.

#### 12.11.5. Hàng gia hạn chưa bắt đầu và hạn (Major 16) — giữ hành vi hiện có

- Mở thu hồi trên hàng `RENEWAL_CARRY` chưa tới `valid_from` được, `notBefore = null`; IT **được** hoàn tất trước ngày bắt đầu, `valid_until` ghi theo luật hoàn tất K2 hiện có (`revocation-completion.service.ts:62-87`). Ghi vào VD-42b: kỳ vọng thêm "hoàn tất ngay ⟹ hàng mới có `valid_until` theo luật hiện có, không lỗi".
- Giữ §3 R8: `ROLE_ENDED` thêm vào `REVOCATION_SOURCES` và `hasStandardDeadline` (`revocation-open.policy.ts`) — PLAN "Sửa 1.2" **không** bỏ phần này. Hạn của **lý do** `ROLE_ENDED` = `REVOCATION_DUE_WORKING_DAYS` từ ngày của `now`; hạn hiệu lực của tác vụ ghép = ngày sớm nhất trong các lý do còn đứng (luật hiện có). VD-42c kiểm cả hai.

#### 12.11.6. `noReopenAfterFailure` (Major 15) — giữ code hiện có

- Chỉ khi **không** có tác vụ sống mới tra tác vụ `CLOSED_FAILED` cùng `(source, referenceId)` (`provisioning-revocation-opening-query.service.ts:38-46`).
- **VD-39f:** tác vụ `ROLE_ENDED` cũ đã `CLOSED_FAILED`, không tác vụ sống ⟹ sweep không mở mới. **VD-39g:** như VD-39f nhưng có tác vụ `DEPARTURE` mới đang sống ⟹ sweep thêm `ROLE_ENDED` vào tác vụ `DEPARTURE`.

#### 12.11.7. R9 — rỗng và chọn đề xuất (Major 17, thay §12.10.4 mục 2 câu cuối)

- `items = []` / `total = 0` khi và chỉ khi `V ∪ cặp mặc định` rỗng: phòng không có Cost Center hiện hành **và** không cặp nào trong `V`; hoặc mọi kỳ là `DRAFT`.
- **VD-45e:** phòng chỉ còn Cost Center `INACTIVE`, không cặp đủ điều kiện ⟹ `total = 0`.
- **`proposalState` của một cặp:** trong các đề xuất của cặp mà vai được xem, lấy bản `submittedAt DESC, id ASC` đầu tiên (đề xuất chưa gửi có `submittedAt` null đứng sau). Đọc bằng hàm mới `ProposalRepo.latestOfPairs(pairs, tx?)` một câu theo lô.
- VD-46b: dựng dữ liệu nhìn thấy cho cả hai cặp (2026, CC cũ) và (2027, CC mới) — mỗi cặp một đề xuất `SUBMITTED`.
- Sửa chú thích §12.10.4 mục 2: `getUnitCostCenterHistory` trả **tập Cost Center từng thuộc phòng** (không theo thời gian).

#### 12.11.8. Đồng bộ VD / MUT (Minor 18)

- **VD-39d (viết lại):** sweep chạy song song với **gỡ vai A** (2 connection, barrier). Sweep vào trước ⟹ lượt đó 0 tác vụ, lượt sau 1; gỡ vai vào trước ⟹ lượt đó 1 tác vụ. Không deadlock.
- PLAN "Ràng buộc chung" dòng 2–3 (hai IT ghi R8 vào ghế cuối; `VD-39b` đổi vai lúc ghi R8): thay bằng VD-38 bản §12.10.4 và ca "đổi vai đúng lúc ghi R8" thành **VD-38c** (`role-right.integration-spec.ts`), giữ kỳ vọng tuần tự hóa qua khóa tài khoản.
- **MUT-8 (thay):** bỏ điều kiện `role_right = true` ở `AssignmentRepo.openRoleRights` ⟹ VD-40 đỏ (VD-40 gọi `sweep`: ghế baseline Slack của A **không** có tác vụ).

### 12.12. Sửa sau readiness hẹp §12.11 (16/12, bản 1.4, thắng §12.1–§12.11; báo cáo `egm/09-readiness-hep-s12.11.md`)

#### 12.12.1. Tuần tự hóa người mở thu hồi theo Assignment (thay §12.11.2, Blocker 1–2)

- **Bỏ** `lateTaskRetry`, `RevocationRetryError` và vòng thử lại của §12.11.2.
- Mọi tác vụ `REVOKE` chỉ được tạo qua `RevocationService.open` ⟹ `RevocationOpeningQuery.lock` (đã kiểm: không chỗ nào khác chèn tác vụ thu hồi). Thêm vào **đầu** `RevocationOpeningQuery.lock` (`provisioning-revocation-opening-query.service.ts:29`), trước `lockLiveRevocation` lần một: `SELECT pg_advisory_xact_lock(hashtextextended('revocation-open:' || assignmentId, 0))` (mẫu `provisioning-k1-checklist.repo.ts:34`).
  - Hai người mở thu hồi cùng một Assignment (sweep, `RETURN`, `DEPARTURE`, điều chuyển, ghost seat, hết hạn…) chạy nối tiếp ⟹ giữa lần đọc một và lần đọc hai **không** thể có tác vụ mới do người mở khác tạo ⟹ lượt `lockLiveRevocation` thứ hai không bao giờ phải chờ tác vụ của luồng khác ⟹ vòng chờ ở `egm/08` mục 11 và `egm/09` mục 2 không xảy ra. Lượt đọc hai giữ nguyên (vô hại).
  - Hoàn tất / rút / hủy tác vụ không lấy khóa này (không tạo tác vụ) — giữ nguyên.
  - Luồng mở nhiều Assignment trong một giao dịch (nghỉ việc) lấy khóa advisory của từng Assignment theo đúng thứ tự `compareSeatLockOrder` đang dùng ⟹ như luật vòng lặp hiện có của tầng `3b`.
  - `docs/rules/database-business.md`: thêm hàng **`3b0`** ngay trên `3b`: "advisory `revocation-open:<assignmentId>` — mọi lượt mở thu hồi, trước khóa tác vụ thu hồi của chính Assignment đó; nhiều Assignment theo `compareSeatLockOrder`".
- `RoleRightEndService` **tiêm `RevocationService`** và gọi `open(tx, system, …)` trong `runner.run` riêng cho từng hàng, theo đúng mẫu `licensing/expiry/expiry-revocation.service.ts:65-80` (không gọi `LicensingApi` từ trong module). Input như §12.10.2 bước 2 (`decidedByEmployeeId: null`, `decidedRole: 'SYSTEM'`, `referenceKind: 'ROLE_RIGHT'`, `referenceId: assignmentId`, `noReopenAfterFailure: true`). `AssignmentNotOpenError` ⟹ bỏ qua hàng; lỗi khác ⟹ log, sang hàng sau.
- **VD-39e (thay):** barrier giữ sweep **sau khi lấy khóa advisory, trước `lockLiveRevocation`**; connection kia mở `DEPARTURE` cho cùng Assignment ⟹ connection kia **chờ** tới khi sweep commit (kiểm bằng `pg_locks` hoặc thời điểm trả về), không deadlock; sau cùng một tác vụ, hai lý do `ROLE_ENDED` + `DEPARTURE`.
- **VD-39h:** hai lượt `sweep` song song trên cùng tập ứng viên ⟹ một tác vụ, một lý do `ROLE_ENDED`.
- MUT-17c (CI): bỏ khóa advisory ⟹ VD-39e đỏ (không còn chờ; có thể deadlock hoặc hai lượt đọc).

#### 12.12.2. VD-38c, VD-42d, VD-42e ghim điều kiện (Major 4, 5)

- **VD-38c:** barrier ép hai thứ tự giữa `POST /role-rights` cho A và gỡ vai `SPENDING_APPROVER` của A:
  - gỡ vai trước ⟹ POST 422 `ROLE_RIGHT.NOT_SPENDING_APPROVER`, không Assignment;
  - ghi quyền trước ⟹ POST 201; sau khi gỡ vai commit, gọi `sweep(now)` ⟹ đúng một tác vụ `ROLE_ENDED` cho Assignment vừa ghi.
- **VD-42d:** kỳ mới đủ sức chứa (theo dòng và tổng), ghế của A thuộc tập carry; sweep đã mở `ROLE_ENDED` trên ghế A ⟹ ghi gia hạn trả 409 `SUBSCRIPTION_RENEWAL.SEATS_HAVE_OPEN_TASKS` (kiểm mã trên dây).
- **VD-42e:** thứ tự gỡ vai A ⟹ gia hạn thành công (chưa sweep) ⟹ sweep ⟹ hàng mới có `role_right = true` và **chỉ** hàng mới nhận tác vụ `ROLE_ENDED`; hàng kỳ cũ không tác vụ.

#### 12.12.3. R9 — trưởng phòng xem trạng thái tóm tắt của Cost Center cũ của phòng (Major 6, Minor 7)

- Trên route R9, trưởng phòng hiện tại của phòng **được** thấy `proposalState` và `latestVersionState` (theo luật xem §12.6.1, §12.8.3) của **mọi** Cost Center trong lịch sử phòng, kể cả Cost Center đã thay thế — chỉ trạng thái tóm tắt, không số tiền, không mở được đề xuất cũ qua route đề xuất (quyền route đó không đổi).
- `latestOfPairs`: trong các đề xuất của cặp (mọi trạng thái), lấy bản `submittedAt DESC, id ASC` đầu tiên (`submittedAt` luôn có giá trị — bỏ câu "đề xuất chưa gửi có `submittedAt` null" ở §12.11.7).
- **VD-46b (thay):** gọi bằng **trưởng phòng hiện tại**; cặp (2026, CC cũ) có đề xuất `SUBMITTED`, cặp (2027, CC mới) có đề xuất `SUBMITTED` ⟹ kiểm đúng `costCenter.id` và `proposalState` của cả hai năm.
- **VD-46c:** một cặp có hai đề xuất, bản mới nhất `WITHDRAWN` ⟹ `proposalState = WITHDRAWN`.
- **VD-45e (bổ sung):** có kỳ 2027 khác `DRAFT`; phòng chỉ còn Cost Center `INACTIVE`, không cặp đủ điều kiện ⟹ `total = 0`.

### 12.13. Sửa sau readiness hẹp §12.12 (16/12, bản 1.5, thắng §12.1–§12.12; báo cáo `egm/10-readiness-hep-s12.12.md`)

#### 12.13.1. Không đổi cổng mở thu hồi dùng chung (thay §12.12.1 phần advisory, §12.11.2)

- **Bỏ** khóa advisory `revocation-open:<assignmentId>`, hàng `3b0`, VD-39e, MUT-17c. `RevocationOpeningQuery`, `ProvisioningTaskRepo` và `docs/rules/database-business.md` **không đổi** trong Đợt 3.
- Lý do: mọi cách tuần tự hóa ở cổng dùng chung đều đụng caller có sẵn đang giữ tác vụ trước khi mở (đổi gói `PLAN_SWITCH`: `provisioning-holder.service.ts:53`) hoặc mở nhiều ghế trong một giao dịch (ghost seat: `decision-reclaim.service.ts:85`) — sửa đúng phải đổi các luồng đó, ngoài phạm vi Đợt 3.
- `RoleRightEndSweeper` / `RoleRightEndService` dùng **đúng** mẫu `ExpiryRevocationSweeper` / `ExpiryRevocationService` đang chạy production (mỗi hàng một giao dịch, gọi `RevocationService.open`). Khả năng hai người mở thu hồi cùng một ghế chen nhau giữa hai lượt đọc của `RevocationOpeningQuery.lock` là **rủi ro có sẵn** của mọi người mở (hết hạn, hoàn trả, nghỉ việc, điều chuyển, ghost seat); job mới không tạo loại rủi ro mới. Khi xảy ra, PostgreSQL hủy một giao dịch (`40P01`): job ghi log và xử lý lại ở lượt quét sau; người dùng API nhận lỗi và gửi lại.
- Ghi backlog **BL-D3-1** "Cổng mở thu hồi: lượt khóa tác vụ thứ hai sau khóa đích (`provisioning-revocation-opening-query.service.ts:31-33`) — vòng chờ khi hai người mở cùng một ghế chen nhau; cần sửa đồng bộ `PLAN_SWITCH` và ghost seat" — làm trong đợt riêng.
- Giữ VD-39h (hai lượt `sweep` song song ⟹ một tác vụ, một lý do `ROLE_ENDED`) và VD-39d.

#### 12.13.2. `takeFreeSeat` ở cấp capability (Major 5, thay §11.4.3 vị trí tệp)

- Tách phần lấy ghế K2 dưới khóa (kiểm sức chứa + chọn dòng) của `ProvisioningGrantWriterService.takeSeat` (`provisioning/tasks/provisioning-grant-writer.service.ts:292`) thành tệp **cấp capability** `licensing/provisioning/provisioning-free-seat.service.ts` (`ProvisioningFreeSeatService.takeFreeSeat(tx, …)`), ngoài nhóm riêng `tasks/`. Đường cấp theo Request gọi lại, hành vi và mã lỗi không đổi (`LICENSE_ASSIGNMENT.SEAT_CAPACITY`); R8 gọi và map hết ghế thành `ROLE_RIGHT.NO_FREE_SEAT`. Đăng ký provider ở `licensing.module.ts`.

#### 12.13.3. VD-46c fixture (Minor 6)

- Cùng một cặp: đề xuất bản 1 bị Finance trả (`RETURNED`) ⟹ trưởng phòng gửi lại (bản 2, `submittedAt` muộn hơn) ⟹ trưởng phòng rút bản 2 (`WITHDRAWN`). Gọi R9 bằng trưởng phòng ⟹ `proposalState = WITHDRAWN` cho đúng cặp đó.

### 12.14. Tách R8 sang Đợt 3b (16/12, bản 1.6, thắng mọi mục trên; `D16-AH`; báo cáo `egm/11-readiness-hep-s12.13.md`)

#### 12.14.1. R8 ra khỏi Đợt 3

- **Đợt 3 không còn R8.** Mọi nội dung R8 trong tệp này — §1 dòng R8, §2 "R8", §3 "R8 — Quyền theo vai…", §4 M7 (`…010400`) và M8 (`…010500`), §5 VD-33 → VD-43 và mọi biến thể (VD-34b–34e, VD-38, 38b, 38c, VD-39 → 39h, VD-42 → 42e), §6 MUT-6 → MUT-10, MUT-17/17b/17c, §11.4, §12.3, §12.4, §12.5, §12.8.1–12.8.2, §12.9.1, §12.9.2, §12.9.4, §12.10, §12.11.1–12.11.6, §12.11.8 (phần R8), §12.12.1–12.12.2, §12.13.1–12.13.2 — **không giao code** trong Đợt 3. Giữ nguyên văn làm đầu vào cho gói **Đợt 3b — quyền theo vai** (`../d3b-quyen-theo-vai-<ngày>/`, điều phối dựng sau, có EGM riêng; `D16-P` "R8 làm đầy đủ" giữ cho Đợt 3b).
- **Làn C** (Neon, task C1) bỏ khỏi Đợt 3. Không tạo M7, M8. Migration còn lại của Đợt 3 giữ tên ở §4 (khoảng trống `…010400`, `…010500` không ảnh hưởng gate `migration-order`, chỉ cần tên tăng dần).
- Lưu ý BL-D3-1 (backlog mục 101, `D16-AG`) chuyển theo Đợt 3b; Đợt 3 không đụng cổng mở thu hồi.
- `ROLE_ENDED` trong `limit_exemption` của `access_requests` (có sẵn từ trước) không liên quan, giữ nguyên.

#### 12.14.2. R9 — ánh xạ 404 trong phạm vi B1 (Minor 9 của `egm/11`)

- Kiểm tồn tại phòng bằng `OrganizationReadApi.getDepartmentBrief(departmentId, tx)` (`organization-read.api.ts:161`, trả `null` khi không có), **sau** bước phân quyền của §12.9.3 mục 1.
- Lỗi miền mới `DepartmentCycleDepartmentNotFoundError` ở `budgets/department-cycles/department-cycles.errors.ts`; ánh xạ ở `department-cycles.http-errors.ts` sang 404 `DEPARTMENT.NOT_FOUND` (cùng mã và hình phản hồi với mapper của `organization`, `department.http-errors.ts:37-44`). Không import phần riêng của `organization`.
- VD-45c kiểm mã `DEPARTMENT.NOT_FOUND` trên dây.

#### 12.14.3. Số route

- Đợt 3 sau khi tách: A-cat 0, A-req +0 −10, B +2. Không còn `C +3` / `C +4`.

#### 12.14.4. Làm rõ sau readiness §12.14 (`egm/12-readiness-hep-s12.14.md`)

1. **Phần R9 vẫn thuộc Đợt 3** dù nằm trong các mục §12.10–§12.13 vừa liệt kê ở §12.14.1: §12.6, §12.8.3, §12.9.3, **§12.10.4 mục 2 (cặp mặc định cho mọi vai, VD-45d, ba hàm `OrganizationReadApi`)**, §12.11.7, §12.12.3, §12.13.3, §12.14.2. Chỉ phần R8 của các mục đó chuyển sang Đợt 3b.
2. **Một đường dẫn cho R9:** toàn bộ controller, service, DTO, repo, lỗi và mapper ở capability **`budgets/department-cycles/`** (`department-cycles.{controller,service,dto,repo,errors,http-errors}.ts`), không dùng `budgets/cycle/department-cycles/`. Controller bọc lời gọi service bằng mapper mới (như các controller `budgets` khác) và khai ví dụ 404 `DEPARTMENT.NOT_FOUND` trong `@ApiErrorResponses`. VD-45c: UUID hợp lệ chưa tồn tại ⟹ 404, `error.code = 'DEPARTMENT.NOT_FOUND'`; phòng có thật chưa từng có Cost Center (tạo bằng `createDepartment` trực tiếp, không qua `ProvisioningHarness.department` vì hàm đó tự tạo Cost Center) ⟹ 200, `items = []`, `total = 0`.
3. **R12 vẫn dọn gia hạn phần enum:** lệnh "không sửa luồng gia hạn" trong prompt Neon chỉ cấm thay đổi gia hạn **do R8 thiết kế**. R12 vẫn bỏ `IT_REJECTED` ở `requests/renewal-apply/renewal-request.repo.ts` (`ENDED_STATES`) và các test liệt kê trong `R12-INVENTORY.md`.

### 12.15. R13 — Hóa đơn lần mua thêm seat `K2`: người ghi lần mua cũng nộp được (16/12, bản 1.7, `D16-AK`, `QĐ-137a` → `QĐ-137d`, BACKLOG 106; làn A-cat)

Lý do gộp vào Đợt 3: R7 bảo IT nộp hóa đơn K2 theo mã lần mua (`seatPurchaseIds`); không có R13 thì IT phòng đã mua seat bị 403 `NOT_RESPONSIBLE` ở đường đó.

#### 12.15.1. Hiện trạng đã kiểm (`30852d362`)

- `requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`: `factsOf` gọi `requireResponsible` (người gọi = `CatalogApi.getSubscriptionResponsibleItAdmin`) **trước** `validateSeatPurchaseLink` (đọc `pool.findSeatPurchase`, kiểm dòng thuộc thuê bao, `seatPurchaseHasOpenInvoice`); `requireToResubmit` (thuê bao: chỉ người phụ trách hiện tại); `recipientOf` (một người: người phụ trách hiện tại, hoặc người nộp khi là hóa đơn Request).
- `SeatPurchaseRecord.recordedByEmployeeId` (`catalog/subscription-line/purchase/seat-purchase.types.ts`) = IT đã ghi lần mua.
- Trùng hóa đơn một lần mua: chỉ mục duy nhất `purchase_invoices_seat_purchase_open_key` (`seat_purchase_id`, `state <> 'RETURNED'`); `PurchaseInvoiceSubmissionService.insert` đổi P2002 thành 409 `PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED`. Nộp lại song song: chỉ mục `resubmission` ⟹ 409 `ALREADY_RESUBMITTED`.
- Thông báo kết quả: `purchase-invoice-confirmation.service.ts` `tell` gửi `PURCHASE_INVOICE_CONFIRMED`/`RETURNED` cho `recipientOf`, `eventKey = <code>:<invoiceId>`; chống trùng thông báo theo (`recipientEmployeeId`, `eventKey`) ⟹ gửi nhiều người không mất tin.
- Nhắc quá hạn: `licensing/shared-pool/seat-purchase-invoice-due.service.ts` + `overduePurchaseInvoiceRecipients` (`catalog/subscription-line/purchase/seat-purchase.policy.ts`): người phụ trách nếu dùng được, không thì Super Admin.
- Preview (`toPreview`, `purchase-invoice.mapper.ts`) chỉ trả `label`, `servicePeriodMonth`, `periodIndex`, `periodCount`, `matchResult`, `flags`, `chargedCostCenter`, `commitment` — **không** có số trần cấp thuê bao (`ceilingParts` chỉ dùng nội bộ).
- Route nộp / preview / nộp lại yêu cầu vai `IT_ADMIN` (Super Admin không nộp).

#### 12.15.2. Luật

1. **Người được nộp hóa đơn gắn thuê bao có `seatPurchaseId`** (preview và nộp, cùng `factsOf`):
   - Tập được nộp = { IT phụ trách thuê bao } ∪ { `recordedByEmployeeId` của lần mua, **chỉ khi** lần mua tồn tại và dòng của nó thuộc thuê bao gửi lên }.
   - Người gọi ∉ tập ⟹ 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE` (kiểm **trước** mọi lỗi khác của liên kết, như hiện nay: người ngoài không phân biệt được lần mua có hay không).
   - Người gọi ∈ tập ⟹ các kiểm còn lại giữ nguyên thứ tự và mã: `LINK_NOT_FOUND`, `INVALID_LINE_SELECTION`, `SEAT_PURCHASE_INVOICED`, rồi phần sau của `factsOf`.
   - "IT Admin dùng được" (`QĐ-137a`) do guard vai `IT_ADMIN` của route bảo đảm; không kiểm thêm phòng hay phạm vi phòng của người ghi.
   - Hóa đơn gắn thuê bao **không** có `seatPurchaseId` (kỳ, gia hạn, chọn dòng): giữ nguyên, chỉ IT phụ trách.
2. **Nộp lại** (`requireToResubmit`): hóa đơn `SUBSCRIPTION` có `seatPurchaseId` ⟹ được khi người gọi = IT phụ trách thuê bao **hiện tại** hoặc = `submittedByEmployeeId` của hóa đơn bị trả; khác ⟹ 403 `NOT_RESPONSIBLE`. Các loại khác giữ nguyên.
3. **Thông báo kết quả:** đổi `recipientOf` thành `recipientsOf(row, tx): Promise<string[]>` (cả ở `PurchaseInvoicePlanService`): hóa đơn `SUBSCRIPTION` có `seatPurchaseId` ⟹ { IT phụ trách hiện tại (nếu có), `submittedByEmployeeId` } bỏ trùng; mọi loại khác ⟹ mảng một người như hiện nay. `tell` gửi cho từng người, `eventKey` giữ nguyên.
4. **Nhắc quá hạn:** `overduePurchaseInvoiceRecipients` nhận thêm `recorder: string`, `recorderUsable: boolean`: kết quả = người phụ trách (nếu dùng được) ∪ người ghi lần mua (nếu dùng được), bỏ trùng; tập rỗng ⟹ Super Admin (nếu có) như hiện nay. `SeatPurchaseInvoiceDueService` thêm `recordedByEmployeeId` của các lần mua quá hạn vào `findUsableItAdminEmployeeIds`. `eventKey` giữ `SEAT_PURCHASE_INVOICE_OVERDUE:<purchaseId>`.
5. **Hiển thị tiền (`QĐ-137d`):** không thêm trường nào vào phản hồi preview / nộp / đọc; người ghi lần mua nhận cùng hình phản hồi như IT phụ trách. Route kỳ vọng tiền của thuê bao (`purchase-invoice-pool-expectation.service.ts`, `NOT_RESPONSIBLE` cho người khác) giữ nguyên chỉ IT phụ trách.
6. **Audit** `PURCHASE_INVOICE.SUBMITTED`: hóa đơn có `seatPurchaseId` thêm `after.seatPurchaseId` và `after.submitterCapacity` = `'SUBSCRIPTION_RESPONSIBLE'` (người gọi là IT phụ trách, kể cả khi cũng là người ghi) hoặc `'PURCHASE_RECORDER'`.
7. **Tài liệu API:** sửa mô tả 403 `NOT_RESPONSIBLE` ở `purchase-invoices.controller.ts` (thêm: hóa đơn lần mua — người ghi lần mua cũng nộp được) và `requests/README.md` mục "Ai nộp, nộp lại, thấy"; `pnpm openapi:export`. Không đổi route, mã lỗi, mã thông báo.

#### 12.15.3. Ví dụ (`VD-58` → `VD-65`; integration)

Mặc định: thuê bao K2 S, IT phụ trách T; IT phòng D đã ghi lần mua `MUA-1` (2 seat) trên dòng của S; IT Z không liên quan; hóa đơn hợp lệ theo khuôn test hiện có của hóa đơn lần mua.

| VD    | Cho                                          | Khi                                                                                                                                            | Thì                                                                                                                                                 |
| ----- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-58 | —                                            | D preview rồi nộp hóa đơn gắn `MUA-1`                                                                                                          | Preview 200; nộp 201; audit `after.submitterCapacity = PURCHASE_RECORDER`, `after.seatPurchaseId = MUA-1`                                           |
| VD-59 | —                                            | T nộp hóa đơn gắn `MUA-1`                                                                                                                      | 201; `submitterCapacity = SUBSCRIPTION_RESPONSIBLE`                                                                                                 |
| VD-60 | —                                            | (a) Z nộp gắn `MUA-1`; (b) Z nộp gắn một `seatPurchaseId` không tồn tại; (c) D nộp gắn lần mua `MUA-2` do người khác ghi trên thuê bao S2 khác | (a)(b)(c) 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE`; không hóa đơn nào được ghi                                                                        |
| VD-61 | —                                            | D nộp hóa đơn **kỳ** của S (không `seatPurchaseId`)                                                                                            | 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE`                                                                                                              |
| VD-62 | —                                            | D và T cùng nộp hóa đơn gắn `MUA-1` song song (số hóa đơn khác nhau)                                                                           | Một 201, một 409 `PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED`; đúng 1 hóa đơn chưa trả lại của `MUA-1`                                                 |
| VD-63 | Hóa đơn của D gắn `MUA-1` bị Finance trả lại | (a) đọc hộp thư D, T; (b) Z nộp lại; (c) D nộp lại; (d) dữ liệu mới: T nộp lại hóa đơn D đã nộp                                                | (a) D và T mỗi người đúng 1 `PURCHASE_INVOICE_RETURNED`; (b) 403 `NOT_RESPONSIBLE`; (c) 201; (d) 201                                                |
| VD-64 | `MUA-1` quá hạn nộp, chưa hóa đơn            | (a) chạy nhắc quá hạn; (b) dữ liệu mới, tài khoản D bị khóa, chạy nhắc                                                                         | (a) D và T mỗi người đúng 1 `SEAT_PURCHASE_INVOICE_OVERDUE`; chạy lại không thêm; (b) chỉ T                                                         |
| VD-65 | —                                            | D và T preview cùng hóa đơn gắn `MUA-1`                                                                                                        | Hai phản hồi cùng tập khóa (`label`, `servicePeriodMonth`, `periodIndex`, `periodCount`, `matchResult`, `flags`, `chargedCostCenter`, `commitment`) |

#### 12.15.4. Đột biến

| MUT    | Đột biến                                                        | VD phải đỏ |
| ------ | --------------------------------------------------------------- | ---------- |
| MUT-18 | Cho mọi IT nộp hóa đơn có `seatPurchaseId` (bỏ so tập được nộp) | VD-60 (a)  |
| MUT-19 | Người ghi lần mua được nộp cả hóa đơn kỳ                        | VD-61      |
| MUT-20 | `recipientsOf` chỉ trả IT phụ trách                             | VD-63 (a)  |
| MUT-21 | Nhắc quá hạn không lọc người ghi dùng được                      | VD-64 (b)  |

#### 12.15.5. Tệp (allowlist A6)

`requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts` (+ spec), `requests/purchase-invoice/purchase-invoice-plan.service.ts`, `requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts`, `requests/purchase-invoice/purchase-invoice-submission.service.ts` (audit), `requests/purchase-invoice/purchase-invoices.controller.ts` (mô tả 403), `requests/README.md`, `catalog/subscription-line/purchase/seat-purchase.policy.ts` (+ spec), `catalog/public/seat-ledger.api.ts` (nếu chữ ký export đổi), `licensing/shared-pool/seat-purchase-invoice-due.service.ts` (+ spec), `openapi.json`; test `test/integration/requests/purchase-invoice-seat-purchase-recorder.integration-spec.ts` (VD-58 → VD-65) và các test hiện có kiểm `recipientOf` / `overduePurchaseInvoiceRecipients` (sửa theo chữ ký mới, không đổi kỳ vọng cũ ngoài ca liên quan R13). Cần tệp khác ⟹ `GAP`, dừng.

### 12.16. R13 — sửa sau readiness (`egm/13-readiness-r13-codex.md`; bản 1.8, thắng §12.15)

#### 12.16.1. Thứ tự kiểm khi nộp hóa đơn có `seatPurchaseId` (thay §12.15.2 mục 1)

Trong `factsOf`, theo thứ tự:

1. Thuê bao không tồn tại ⟹ 404/422 `LINK_NOT_FOUND` (như hiện có).
2. **Tra không ném lỗi** lần mua (`pool.findSeatPurchase`) và dòng của nó (`pool.linesOfIds`); `recorderEligible` = lần mua tồn tại **và** dòng thuộc thuê bao gửi lên **và** `recordedByEmployeeId` = người gọi.
3. **Quyền:** người gọi = IT phụ trách thuê bao **hoặc** `recorderEligible` **hoặc** (chỉ khi nộp lại) quyền nộp lại của §12.16.2 ⟹ qua; khác ⟹ 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE`. Với người không được nộp, mã lần mua hợp lệ, không tồn tại, sai thuê bao hay đã có hóa đơn **đều** ra 403 này.
4. Phần còn lại giữ thứ tự hiện có: `NO_VENDOR` ⟹ `validateSeatPurchaseLink` (`LINK_NOT_FOUND`, `INVALID_LINE_SELECTION`, `SEAT_PURCHASE_INVOICED`) ⟹ phần sau.

Hóa đơn không có `seatPurchaseId`: giữ nguyên (`requireResponsible` ở vị trí cũ).

#### 12.16.2. Nộp lại (thay §12.15.2 mục 2; Blocker 1)

- `requireToResubmit` (hóa đơn `SUBSCRIPTION` có `seatPurchaseId`): được khi người gọi = IT phụ trách thuê bao **hiện tại** hoặc = `submittedByEmployeeId` của hóa đơn `RETURNED` đã khóa; trả về **tư cách** (`'SUBSCRIPTION_RESPONSIBLE'` | `'RETURNED_INVOICE_SUBMITTER'`).
- Tư cách này được truyền qua `keep` → `plan` → `factsOf` dưới dạng tham số nội bộ có kiểu (`ResubmissionGrant { returnedInvoiceId, seatPurchaseId, capacity }`, khai ở `purchase-invoice.types.ts`), **chỉ** áp cho đúng hóa đơn cũ và đúng `seatPurchaseId` của nó; `factsOf` coi grant hợp lệ là qua bước 3 §12.16.1. Mọi kiểm khác (dòng, hóa đơn mở, dữ liệu, chứng từ) giữ nguyên. Không có grant từ client.
- Người ghi lần mua **không** tự có quyền nộp lại hóa đơn do người khác nộp (ngoài khi họ là IT phụ trách hiện tại).

#### 12.16.3. Trùng và lỗi DB (Blocker 2)

- `PurchaseInvoiceSubmissionService.insert`: nhận diện vi phạm duy nhất bằng `isUniqueViolation` (`infrastructure/database/unique-violation.ts`, đọc toàn bộ `meta`, gồm `driverAdapterError`) thay cho đọc `meta.target`: `purchase_invoices_seat_purchase_open_key` ⟹ 409 `SEAT_PURCHASE_INVOICED`; chỉ mục lô ⟹ `LOT_ALREADY_INVOICED`; chỉ mục `resubmission` ⟹ `ALREADY_RESUBMITTED`; còn lại ⟹ `NUMBER_TAKEN`. Tên chỉ mục đúng theo migration (`20261203000100_…:186`, `20261113004500_pi1_purchase_invoices:98`, chỉ mục lô ở migration lô).
- Unit test cho cả bốn ánh xạ với hai dạng `meta` (có `target` và chỉ có `driverAdapterError`).

#### 12.16.4. Hiển thị cho người ghi lần mua (thay §12.15.2 mục 5; Major 4)

- Phản hồi preview / nộp / đọc **giống hệt** cho D và T, gồm cả `matchResult` và `flags` (so với giá gốc của thuê bao như hiện có). `matchResult`/`flags` là kết quả so khớp, **không** phải số tiền; không thêm, không bớt trường. Đây là cách hiểu `QĐ-137d` của điều phối (ghi ở §12.16.8).
- Sửa mô tả: không có route IT đọc "kỳ vọng tiền của thuê bao"; `purchase-invoice-pool-expectation.service.ts` là helper nội bộ; route đối chiếu (`invoice-reconciliation`) yêu cầu `FINANCE` — không đổi.
- **Đọc:** D (chỉ ghi lần mua) **không** thấy hóa đơn do T nộp trong danh sách và nhận 404 ở `GET /{id}` (như hiện có, `purchase-invoice.repo.ts`); D đọc hóa đơn D nộp. Ghi vào `requests/README.md`.

#### 12.16.5. VD — thay §12.15.3

Mặc định thêm: dựng bằng `InvoiceHarness` và mẫu chèn `TOP_UP` hiện có (`purchase-invoice-line-price.integration-spec.ts`), tài khoản IT bằng helper ở `purchase-invoice-responsible.integration-spec.ts`; "`MUA-1`" là nhãn, body và audit dùng UUID `seat_purchases.id`; mỗi ca thành công dùng **lần mua mới**; chứng từ thuộc người gọi; trả hóa đơn bằng route Finance thật.

| VD    | Khi / Cho                                                                                                                                                                                                                                                   | Thì                                                                                                                                                                                                                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-58 | D preview rồi nộp gắn `MUA-1`                                                                                                                                                                                                                               | Preview 200; nộp 201; audit `submitterCapacity = PURCHASE_RECORDER`, `seatPurchaseId`                                                                                                                               |
| VD-59 | (a) T nộp gắn `MUA-1`; (b) lần mua do **chính T** ghi, T nộp                                                                                                                                                                                                | (a)(b) 201, `submitterCapacity = SUBSCRIPTION_RESPONSIBLE`                                                                                                                                                          |
| VD-60 | Z (không phụ trách S, không ghi) preview **và** nộp: (a) `MUA-1` hợp lệ; (b) id không tồn tại; (c) lần mua `MUA-2` do **chính D** ghi trên S2, D gửi `subscriptionId` = S                                                                                   | (a)(b) Z: 403 `NOT_RESPONSIBLE` ở cả preview và nộp; (c) D: 403 `NOT_RESPONSIBLE`; không hóa đơn nào được ghi                                                                                                       |
| VD-61 | D nộp gắn S nhưng **không** `seatPurchaseId`: (a) hóa đơn kỳ; (b) chọn dòng (`subscriptionLineIds`); (c) hóa đơn gia hạn (fixture hợp lệ)                                                                                                                   | 403 `NOT_RESPONSIBLE` cả ba                                                                                                                                                                                         |
| VD-62 | D và T nộp gắn cùng lần mua song song, hai số hóa đơn và hai chứng từ hợp lệ riêng; đồng bộ sau khi cả hai đã qua kiểm "chưa có hóa đơn mở" (barrier test) rồi cùng ghi                                                                                     | Mã `[201, 409]` (không quan tâm ai thắng); 409 là `SEAT_PURCHASE_INVOICED`; đúng 1 hóa đơn chưa `RETURNED` của lần mua                                                                                              |
| VD-63 | (a) Hóa đơn D nộp bị trả ⟹ hộp thư; (b) Z nộp lại ⟹; (c) D nộp lại ⟹; (d) dữ liệu mới: T nộp, Super Admin chuyển phụ trách S sang T2, Finance trả ⟹ T nộp lại; (e) dữ liệu như (d): T2 nộp lại; (f) dữ liệu như (d): D (người ghi) nộp lại hóa đơn T đã nộp | (a) D và T mỗi người đúng 1 `PURCHASE_INVOICE_RETURNED`; (b) 403; (c) 201 (`submitterCapacity = RETURNED_INVOICE_SUBMITTER`); (d) 201 (`RETURNED_INVOICE_SUBMITTER`); (e) 201 (`SUBSCRIPTION_RESPONSIBLE`); (f) 403 |
| VD-64 | Lần mua có nghĩa vụ, `invoiceDueOn < hôm nay`, chưa hóa đơn mở: (a) chạy `remindOverdue`, chạy lại; (b) fixture mới, khóa tài khoản D trước khi chạy                                                                                                        | (a) D và T mỗi người đúng 1 `SEAT_PURCHASE_INVOICE_OVERDUE` (lọc theo người nhận + `eventKey`), lần 2 không thêm; (b) chỉ T                                                                                         |
| VD-65 | Giá gốc thuê bao khác giá dòng; D và T preview cùng hóa đơn gắn cùng lần mua                                                                                                                                                                                | Hai phản hồi bằng nhau từng khóa (gồm `matchResult`, `flags`); đúng 8 khóa của `toPreview`                                                                                                                          |
| VD-66 | Hóa đơn được Finance xác nhận: (a) người nộp D ≠ T; (b) người nộp là T                                                                                                                                                                                      | (a) D và T mỗi người 1 `PURCHASE_INVOICE_CONFIRMED`; (b) chỉ T, đúng 1 thông báo                                                                                                                                    |

#### 12.16.6. Đột biến — thay §12.15.4 (dải mã riêng `MUT-30` → `MUT-34`)

| MUT    | Đột biến (một thay đổi)                                                          | Assertion phải đỏ                       |
| ------ | -------------------------------------------------------------------------------- | --------------------------------------- |
| MUT-30 | Bước 3 §12.16.1 cho qua khi lần mua tồn tại (bỏ so người gọi)                    | VD-60 (a): Z nhận 201 thay 403          |
| MUT-31 | Nhánh **không** `seatPurchaseId` dùng tập được nộp của nhánh có `seatPurchaseId` | VD-61: D nhận khác 403                  |
| MUT-32 | `recipientsOf` chỉ trả IT phụ trách                                              | VD-63 (a): D thiếu thông báo            |
| MUT-33 | Bỏ lọc `recorderUsable`                                                          | VD-64 (b): có thông báo gửi D           |
| MUT-34 | `insert` quay lại đọc `meta.target`                                              | Unit §12.16.3 dạng `driverAdapterError` |

MUT chạy bằng `gh workflow run ci.yml --ref mut/d3-<MUT>` (`workflow_dispatch`; push nhánh không tự chạy CI); ghi tên test và assertion đỏ.

#### 12.16.7. Tệp (thay §12.15.5) và đồng bộ

- Thêm vào allowlist A6: `requests/purchase-invoice/purchase-invoice.types.ts`, `purchase-invoice-plan.service.spec.ts`, `purchase-invoice-submission.service.spec.ts`, ba spec confirmation (`purchase-invoice-confirmation.service.spec.ts`, `…-w3.spec.ts`, `…-b9.spec.ts` — tên đúng theo `git ls-files`) đang mock `recipientOf`, `licensing/shared-pool/seat-purchase-invoice-due.service.spec.ts` (đổi kỳ vọng cũ loại người ghi dùng được), `infrastructure/database/unique-violation.spec.ts` nếu thêm ca. Mô tả OpenAPI: 403 **và** 201 của submit + resubmit (`purchase-invoices.controller.ts`); `pnpm openapi:export`. Không cần sửa manifest, ví dụ lỗi, số route, đồ thị module. Dùng `SeatLedgerApi` (`catalog/public/`) cho policy nhắc và `recordedByEmployeeId`.
- **R7 và hóa đơn K2 `REQUEST` đã lưu bị trả:** sau R7, nộp lại hóa đơn đó đi qua bộ lập kế hoạch ⟹ 422 `SEAT_PURCHASE_REQUIRED` như nộp mới; Finance vẫn xác nhận được bản đã lưu (giữ VD-30/31 và ca xác nhận ở A3). Deploy Đợt 3 xóa trắng DB (`D16-S`) nên không có dữ liệu cũ dạng này.
- Mốc CI 1 của A-cat chạy trên SHA đã có A6. Rebase sau khi A-req / B merge: sinh lại `openapi.json`.

#### 12.16.8. Cách hiểu của điều phối cần Owner xác nhận

- `QĐ-137d` "IT phòng chỉ thấy tiền của lần mua": hiểu là **không thêm** trường số tiền cấp thuê bao nào cho D; `matchResult`/`flags` (kết quả so khớp, không có số) giữ như IT phụ trách thấy. Nếu Owner muốn D không thấy cả kết quả so khớp với giá thuê bao ⟹ sửa §12.16.4 trước khi giao code.

### 12.17. R13 — sửa sau readiness 1.8 (`egm/14-readiness-r13-1.8-codex.md`; bản 1.9, thắng §12.15 và §12.16)

Owner 17/12: giữ cách hiểu §12.16.8 (`D16-AM` — người ghi lần mua thấy cả `matchResult` và `flags`, gồm `OVER_APPROVED`). Các mục dưới **thay** đúng phần nêu tên; phần còn lại của §12.16 giữ.

#### 12.17.1. Mã `LINK_NOT_FOUND` (Major M2; thay §12.16.1 bước 1)

- Thuê bao không tồn tại (UUID hợp lệ) ⟹ **404** `PURCHASE_INVOICE.LINK_NOT_FOUND` (ánh xạ hiện có, `purchase-invoice.http-errors.ts:13`). Không có nhánh 422 cho mã này.
- Hóa đơn thuê bao **không** có `seatPurchaseId`: giữ nguyên thứ tự hiện có của `factsOf` — `lockPeriod` (khi có giao dịch) ⟹ tra thuê bao (`LINK_NOT_FOUND`) ⟹ `requireResponsible` ⟹ `NO_VENDOR` ⟹ kiểm dòng. Mã và ưu tiên lỗi của hóa đơn kỳ, gia hạn, chọn dòng không đổi.
- Hóa đơn có `seatPurchaseId`: thứ tự §12.16.1 (tra thuê bao ⟹ tra lần mua và dòng **không ném lỗi** ⟹ quyền ⟹ `NO_VENDOR` ⟹ `validateSeatPurchaseLink`). Phép tra không ném lỗi tách khỏi `validateSeatPurchaseLink` (dùng lại `pool.findSeatPurchase`, `pool.linesOfIds`); `validateSeatPurchaseLink` giữ nguyên mã của nó.

#### 12.17.2. Nộp lại: thứ tự và đối chiếu grant (Major M1; thay §12.16.2 phần thứ tự)

Trong `PurchaseInvoiceSubmissionService.resubmit`, theo đúng thứ tự:

1. `invoices.lock(tx, id)`; không có ⟹ 404 `NOT_FOUND` (như hiện có).
2. **Quyền** (`requireToResubmit`):
   - người gọi = IT phụ trách thuê bao **hiện tại** ⟹ tư cách `SUBSCRIPTION_RESPONSIBLE`;
   - khác, và hàng là `SUBSCRIPTION` có `seatPurchaseId`, **`state = 'RETURNED'`** và `submittedByEmployeeId` = người gọi ⟹ tư cách `RETURNED_INVOICE_SUBMITTER`;
   - còn lại ⟹ 403 `NOT_RESPONSIBLE` (gồm người nộp cũ khi hàng **chưa** `RETURNED`: người ngoài nhận 403 trước 409 `NOT_RETURNED`, như hiện có). Loại hóa đơn khác giữ nguyên luật hiện có.
3. `state ≠ 'RETURNED'` ⟹ 409 `NOT_RETURNED`.
4. Đã nộp lại ⟹ 409 `ALREADY_RESUBMITTED`.
5. Dựng `link` từ hàng cũ (như hiện có) và tạo `ResubmissionGrant { returnedInvoiceId: old.id, seatPurchaseId: old.seatPurchaseId, capacity }` (chỉ khi hàng có `seatPurchaseId`).
6. `keep(tx, actor, { ...body, link }, old.id, grant)`. Trong `keep`, trước `plan`: grant có mặt thì `grant.returnedInvoiceId` phải = `resubmissionOfId` **và** `grant.seatPurchaseId` = `link.seatPurchaseId`; lệch ⟹ lỗi lập trình (`Error`, 500 — không phải lối của client). `keep` truyền grant qua `plans.plan(actor, input, tx, grant)` ⟹ `factsOf(…, grant)`; `factsOf` coi grant khớp `seatPurchaseId` đang xét là qua bước quyền §12.16.1.
7. Audit `PURCHASE_INVOICE.SUBMITTED` của lần nộp lại dùng đúng `grant.capacity` làm `after.submitterCapacity`. Nộp mới (không grant): `SUBSCRIPTION_RESPONSIBLE` khi người gọi là IT phụ trách, ngược lại `PURCHASE_RECORDER`.

Preview và nộp mới gọi bộ lập kế hoạch **không** có grant. Grant không có trong DTO (`strictObject`), client không gửi được.

#### 12.17.3. Ánh xạ vi phạm duy nhất (Major M3; thay §12.16.3 phần tên)

`PurchaseInvoiceSubmissionService.insert` bắt `P2002` bằng `isUniqueViolation` (`infrastructure/database/unique-violation.ts`, tìm trong toàn bộ `meta`), theo thứ tự:

| Kim tìm (`needles`)                                                  | Mã                             |
| -------------------------------------------------------------------- | ------------------------------ |
| `purchase_invoices_seat_purchase_open_key`, `seat_purchase_id`       | `SEAT_PURCHASE_INVOICED` (409) |
| `purchase_invoices_license_lot_open_key`, `license_lot_id`           | `LOT_ALREADY_INVOICED` (409)   |
| `purchase_invoices_resubmission_key`, `resubmission_of_id`           | `ALREADY_RESUBMITTED` (409)    |
| `P2002` còn lại (gồm `purchase_invoices_number_open_normalized_key`) | `NUMBER_TAKEN` (409)           |

Tên chỉ mục theo migration: `20261203000100_w3_subscription_lines_seat_ledger:186`, `20261203000200_w3_license_lots:106`, `20261113004500_pi1_purchase_invoices:98`, `20261123100000_purchase_invoice_number_normalized:37` (chỉ mục cũ `purchase_invoices_number_open_key` đã bị xóa ở dòng 41).

**Unit** (`purchase-invoice-submission.service.spec.ts`): đi qua `submit` và `resubmit`, cho `repo.insert` ném `P2002` ở hai dạng — (i) `meta.target` là mảng cột (`['seat_purchase_id']`, `['license_lot_id']`, `['resubmission_of_id']`); (ii) chỉ `meta.driverAdapterError.cause.originalMessage` chứa tên chỉ mục thật — và kiểm `reason` service ném ra. Thêm ca số hóa đơn trùng ⟹ `NUMBER_TAKEN` ở cả hai dạng.

#### 12.17.4. VD-62 — barrier tại `insert` (Blocker B1; thay §12.16.5 hàng VD-62 phần cách dựng)

- Trong test integration A6: `const repo = app.get(PurchaseInvoiceRepo)`; `jest.spyOn(repo, 'insert')` bọc hàm gốc. Với lời gọi có `seatPurchaseId` = lần mua của VD-62: tăng bộ đếm, chờ tới khi bộ đếm = 2 (hạn chờ 5 000 ms, quá ⟹ test **đỏ** với thông báo rõ), rồi gọi hàm gốc trên giao dịch của chính lời gọi. Lời gọi khác đi thẳng hàm gốc. `spy.mockRestore()` trong `finally`.
- Như vậy cả hai request đã qua `seatPurchaseHasOpenInvoice` và `numberIsOpen` trước khi ghi (đường lần mua không có khóa nào trước `insert`, đã kiểm `factsOf` ở `30852d362`); PostgreSQL quyết định bên thua qua chỉ mục duy nhất.
- Kiểm: mã trả `[201, 409]` (thứ tự bất kỳ); bên 409 có `error.code = 'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED'`; `spy` được gọi **đúng 2 lần** cho lần mua này; đúng 1 hóa đơn chưa `RETURNED` của lần mua.

#### 12.17.5. Fixture vai VD-63, VD-66 và quyền đọc VD-58/59 (Minor m1, điểm 9 của `egm/14`; bổ sung §12.16.5)

- **VD-63 (d)(e)(f):** cả ba dùng cùng khuôn: **D** ghi lần mua; **T** (IT phụ trách, **không** ghi lần mua) nộp hóa đơn; Super Admin chuyển phụ trách S sang **T2** bằng `POST /api/v1/subscriptions/{id}/responsible-it-admin` body `{ employeeId: T2.employeeId, reason }` (chờ 200); Finance trả hóa đơn bằng route thật. Rồi (d) T nộp lại ⟹ 201 `RETURNED_INVOICE_SUBMITTER`; (e) T2 nộp lại ⟹ 201 `SUBSCRIPTION_RESPONSIBLE`; (f) D nộp lại ⟹ 403 `NOT_RESPONSIBLE`.
- **VD-66 (b):** D ghi lần mua; T vừa phụ trách vừa nộp; Finance ký bằng `signPurchaseInvoice` (`test/support/purchase-invoice-signing.ts:68`), assert `CONFIRMED`; tập người nhận `PURCHASE_INVOICE_CONFIRMED:<invoiceId>` đúng `{T}` (D **không** nhận). VD-66 (a): D nộp ⟹ tập người nhận đúng `{D, T}`.
- **VD-58 thêm:** D đọc được hóa đơn D vừa nộp (có trong `GET /api/v1/purchase-invoices` của D; `GET /{id}` 200).
- **VD-59 (a) thêm:** hóa đơn T nộp **vắng** trong danh sách của D; D gọi `GET /{id}` của hóa đơn đó ⟹ 404.

#### 12.17.6. Đột biến (Major M4; thay §12.16.6)

| MUT    | Đột biến (một thay đổi)                                                           | Assertion phải đỏ                                                                                    |
| ------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| MUT-30 | Bỏ riêng phép so `recordedByEmployeeId` = người gọi; giữ kiểm dòng thuộc thuê bao | VD-60 (a): Z nhận preview 200 / nộp 201 thay 403 (VD-60 (c) vẫn 403)                                 |
| MUT-31 | Bỏ riêng `requireResponsible` ở nhánh **không** `seatPurchaseId`                  | VD-61 (a) — fixture kỳ, form và chứng từ đủ để nộp thành công nếu có quyền: nhận 201 thay 403        |
| MUT-32 | Chỉ bỏ người nộp khỏi tập người nhận của hóa đơn lần mua                          | VD-63 (a): số thông báo của D từ 1 xuống 0 (T vẫn 1)                                                 |
| MUT-33 | Chỉ bỏ điều kiện `recorderUsable` khi chọn người nhận nhắc quá hạn                | VD-64 (b): số thông báo của D từ 0 lên 1 (T vẫn 1)                                                   |
| MUT-34 | `insert` quay lại phân loại bằng `meta.target`                                    | Unit §12.17.3 dạng (ii) của lần mua, lô và nộp lại nhận nhầm `NUMBER_TAKEN` (ca số hóa đơn vẫn xanh) |

Chạy như §12.16.6 (`gh workflow run ci.yml --ref mut/d3-<MUT>`).

#### 12.17.7. Allowlist A6 hợp nhất (Major M5; thay §12.15.5 và §12.16.7 phần tệp)

Mọi đường dẫn dưới `src/modules/` trừ khi ghi khác:

- **Sản phẩm:** `requests/purchase-invoice/subscription-link/purchase-invoice-subscription-link.service.ts`, `requests/purchase-invoice/purchase-invoice-plan.service.ts`, `requests/purchase-invoice/purchase-invoice-submission.service.ts`, `requests/purchase-invoice/purchase-invoice.types.ts`, `requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts`, `requests/purchase-invoice/purchase-invoices.controller.ts` (mô tả 403 dùng chung của preview / submit / resubmit và 201 của submit + resubmit), `requests/README.md` (mục "Ai nộp, nộp lại, thấy"), `catalog/subscription-line/purchase/seat-purchase.policy.ts`, `catalog/public/seat-ledger.api.ts` (chỉ khi chữ ký export đổi), `licensing/shared-pool/seat-purchase-invoice-due.service.ts`; `openapi.json` (gốc repo, sinh bằng `pnpm openapi:export`).
- **Unit:** spec cùng tên của các tệp trên (`purchase-invoice-subscription-link.service.spec.ts`, `purchase-invoice-plan.service.spec.ts`, `purchase-invoice-submission.service.spec.ts`, `seat-purchase.policy.spec.ts`, `seat-purchase-invoice-due.service.spec.ts`), ba spec confirmation đang mock `recipientOf`: `purchase-invoice-confirmation.service.spec.ts`, `purchase-invoice-confirmation-w3.service.spec.ts`, `purchase-invoice-confirmation-b9.service.spec.ts`; `src/infrastructure/database/unique-violation.spec.ts` (chỉ khi thêm ca).
- **Integration:** `test/integration/requests/purchase-invoice-seat-purchase-recorder.integration-spec.ts` (**VD-58 → VD-66**). Được import helper có sẵn (`InvoiceHarness`, helper của `purchase-invoice-responsible.integration-spec.ts`, `test/support/purchase-invoice-signing.ts`) mà không mở rộng allowlist.
- Kỳ vọng cũ trong spec có sẵn chỉ đổi ở ca liên quan R13 (chữ ký `recipientsOf`, người ghi dùng được trong nhắc quá hạn). Không sửa manifest, ví dụ lỗi, số route, đồ thị module. Cần tệp khác ⟹ `GAP`, dừng.
- **Mốc CI 1** của A-cat chạy trên SHA **đã có A6** (thay dòng "Sau A3" của `PROMPT-BAO.md`).

### 12.18. R13 — sửa sau readiness 1.9 (`egm/15-readiness-r13-1.9-codex.md`; bản 1.10, thắng §12.17)

Điều phối đã kiểm từng điểm trên `787e8af0f`. **B2 không nhận:** điều kiện bắt đầu của `PROMPT-BAO.md` cố ý chặn tới khi Đợt 1c merge (P1 của Bảo còn chờ review ngày 17/12); đây là cổng chờ, không phải lỗi SPEC. Điều phối báo khi điều kiện đủ (handoff 8 §3 việc 5). Các điểm còn lại nhận như dưới.

#### 12.18.1. Phân loại vi phạm duy nhất chính xác (M6; thay §12.17.3 phần "Kim tìm")

- Không dùng `isUniqueViolation` cho phân loại này và **không** sửa `src/infrastructure/database/unique-violation.ts`. Viết hàm riêng trong `purchase-invoice-submission.service.ts` (hoặc tệp policy mới cùng thư mục, thêm vào allowlist A6: `requests/purchase-invoice/purchase-invoice-unique.policy.ts` + spec): `uniqueRefusalOf(error): PurchaseInvoiceRefusal | null`.
- Chỉ xét `Prisma.PrismaClientKnownRequestError` có `code = 'P2002'`; khác ⟹ `null` (ném lại lỗi gốc).
- **Bước 1 — tên constraint chính xác:** lấy chuỗi `meta.driverAdapterError.cause.originalMessage` (nếu vắng thì `cause.message`), tìm `constraint "<tên>"` (PostgreSQL ghi `unique constraint "<tên>"`; pool thêm `[constraint "<tên>"]` — `infrastructure/database/constraint-name.ts`). Tên **bằng đúng**: `purchase_invoices_seat_purchase_open_key` ⟹ `SEAT_PURCHASE_INVOICED`; `purchase_invoices_license_lot_open_key` ⟹ `LOT_ALREADY_INVOICED`; `purchase_invoices_resubmission_key` ⟹ `ALREADY_RESUBMITTED`; tên khác ⟹ `NUMBER_TAKEN`.
- **Bước 2 — chỉ khi không tìm được tên:** `meta.target` là mảng và có **phần tử bằng đúng** `seat_purchase_id` / `license_lot_id` / `resubmission_of_id` ⟹ mã tương ứng (cùng thứ tự). Không tìm chuỗi con trong toàn `meta`.
- **Còn lại** ⟹ `NUMBER_TAKEN`.
- **Unit (thay phần unit §12.17.3):** qua `submit` và `resubmit`: (i) chỉ có tên constraint trong `originalMessage` cho cả bốn chỉ mục; (ii) chỉ có `meta.target` mảng cột cho ba chỉ mục chuyên biệt; (iii) **ca nhiễu**: `originalMessage` nêu `purchase_invoices_number_open_normalized_key` và một trường khác của `meta` chứa chuỗi `seat_purchase_id` ⟹ vẫn `NUMBER_TAKEN`. MUT-34 (§12.17.6) đổi thành "phân loại bằng chuỗi con trong `JSON.stringify(meta)`" ⟹ ca (iii) đỏ.

#### 12.18.2. Hợp đồng quyền và tư cách audit (M7; thay §12.17.2 bước 2 và 7)

- `InvoiceLink` (`purchase-invoice-subscription-link.service.ts`) thêm `state: string` và `seatPurchaseId: string | null` (hàng `invoices.lock` đã có hai cột này).
- Kiểu `ResubmissionCapacity = 'SUBSCRIPTION_RESPONSIBLE' | 'RETURNED_INVOICE_SUBMITTER'` và `SubmitterCapacity = 'SUBSCRIPTION_RESPONSIBLE' | 'PURCHASE_RECORDER' | 'RETURNED_INVOICE_SUBMITTER'` khai ở `purchase-invoice.types.ts`.
- `requireToResubmit(row, actorEmployeeId, tx): Promise<ResubmissionCapacity | null>`:
  - **Chỉ** hàng `linkKind = 'SUBSCRIPTION'` có `seatPurchaseId`: luật §12.17.2 bước 2 (IT phụ trách hiện tại ⟹ `SUBSCRIPTION_RESPONSIBLE`; khác mà `state = 'RETURNED'` và người nộp cũ = người gọi ⟹ `RETURNED_INVOICE_SUBMITTER`; còn lại ⟹ 403 `NOT_RESPONSIBLE`).
  - Mọi loại khác (thuê bao không lần mua, lô, Request, lô cho Request): **giữ nguyên** luật, mã (gồm 404 `NOT_FOUND` của Request / lô cho Request) và thứ tự hiện có; trả `null`.
- **Nộp mới:** `factsOf` (nhánh có `seatPurchaseId`) trả thêm `submitterCapacity` của chính lần kiểm quyền (`SUBSCRIPTION_RESPONSIBLE` khi người gọi là IT phụ trách, kể cả khi cũng là người ghi; ngược lại `PURCHASE_RECORDER`); đi `LinkFacts.submitterCapacity` ⟹ `PurchaseInvoicePlan.submitterCapacity` (`null` cho mọi hóa đơn khác; không xuất ra `toPreview`). **Nộp lại** có grant: `plan.submitterCapacity = grant.capacity`.
- `record` (audit `PURCHASE_INVOICE.SUBMITTED`): chỉ khi `row.seatPurchaseId` khác null mới thêm `after.seatPurchaseId` và `after.submitterCapacity = plan.submitterCapacity`; hóa đơn khác **không** có hai khóa này.
- Test: VD-58, VD-59, VD-63 (c)(d)(e) đọc bản ghi audit theo **id hóa đơn mới**; VD-61 (a) không áp (bị 403); thêm assertion ở một hóa đơn kỳ hợp lệ có sẵn trong suite (do T nộp) rằng `after` **không** có `submitterCapacity`.

#### 12.18.3. VD-62 — cách chờ và thoát (M8; bổ sung §12.17.4)

- Hai request HTTP chạy bằng `Promise.allSettled` (không `Promise.all`), mỗi request có hạn 15 000 ms của supertest (`.timeout(15_000)`).
- Gate trong spy: một promise "đủ hai" có hạn 5 000 ms tính từ **lúc test gửi request đầu**; quá hạn ⟹ gate từ chối cả hai lời gọi đang chờ bằng lỗi có thông báo `VD-62 barrier timeout` và test đỏ với thông báo đó.
- Spy ghi kết quả của **hàm gốc**: assert đúng 2 lời gọi gốc, với hai đối tượng `tx` khác nhau; đúng 1 lời gọi resolve, 1 lời gọi reject bằng `P2002` có tên `purchase_invoices_seat_purchase_open_key`.
- `spy.mockRestore()` chỉ sau khi `allSettled` xong.
- Không đổi timeout DB của suite. Bên thua chờ chỉ mục tới khi bên thắng commit; `DB_LOCK_TIMEOUT_MS` mặc định 3 000 ms (`infrastructure/config/database-environment.ts:45`). Bên thua nhận 503 do quá hạn khóa ⟹ test đỏ là tín hiệu thật (giao dịch nộp hóa đơn chậm hơn 3 giây), ghi `GAP`, không tăng timeout để test xanh.

#### 12.18.4. Bắt điều kiện `RETURNED` (M9; bổ sung §12.17.5)

- **VD-63 (d0)** (cùng fixture (d), **sau** bàn giao S sang T2, **trước** khi Finance trả): T gọi nộp lại ⟹ 403 `NOT_RESPONSIBLE`; T2 gọi nộp lại ⟹ 409 `NOT_RETURNED`. Sau đó Finance trả rồi chạy (d)/(e) như cũ.
- **MUT-35** (CI): bỏ điều kiện `state = 'RETURNED'` khỏi tư cách `RETURNED_INVOICE_SUBMITTER` ⟹ VD-63 (d0) T nhận 409 thay 403.
- **Unit thứ tự lỗi** ở `purchase-invoice-subscription-link.service.spec.ts` (nhánh có `seatPurchaseId`, dữ liệu sai nhiều điều kiện cùng lúc): thuê bao không có ⟹ `LINK_NOT_FOUND`; thuê bao có, người ngoài, lần mua không tồn tại ⟹ `NOT_RESPONSIBLE`; người có quyền, plan không nhà cung cấp, lần mua sai thuê bao ⟹ `NO_VENDOR`.

#### 12.18.5. Đọc trước và fixture (m2)

- `PROMPT-BAO.md` mục "Đọc trước" thêm §12.17, §12.18.
- §12.17.7 dòng Integration sửa thành: helper đã export ở `test/support/` (`InvoiceHarness`, `purchase-invoice-signing.ts`, …) được import; helper nằm **trong** `describe` của `purchase-invoice-responsible.integration-spec.ts` (dựng form / chứng từ, bàn giao, trả hóa đơn) thì **chép mẫu** vào tệp A6, không import, không sửa tệp đó.

### 12.19. R13 — sửa sau readiness 1.10 (`egm/16-readiness-r13-1.10-codex.md`; bản 1.11, thắng §12.18)

#### 12.19.1. Kiểu tư cách — build được trong allowlist (Blocker; thay §12.18.2 phần kiểu)

- `LinkFacts.submitterCapacity?: SubmitterCapacity` (**tùy chọn**). Chỉ `factsOf` của thuê bao đặt trường này, và chỉ ở nhánh có `seatPurchaseId`. `assembleRequestLinkFacts` (`purchase-invoice-lot.policy.ts`) và `buildLicenseLotLinkFacts` (`pool-expectation/purchase-invoice-pool-expectation.service.ts`) **không** sửa.
- `PurchaseInvoicePlan.submitterCapacity: SubmitterCapacity | null`; bộ lập kế hoạch dựng bằng `grant?.capacity ?? facts.submitterCapacity ?? null`.
- `ResubmissionGrant = { returnedInvoiceId: string; seatPurchaseId: string; capacity: ResubmissionCapacity }` (mọi trường bắt buộc).

#### 12.19.2. `requireToResubmit` giữ `undefined` cho loại khác (Major 1; thay §12.18.2 dòng chữ ký)

- Chữ ký: `requireToResubmit(row, actorEmployeeId, tx): Promise<ResubmissionCapacity | undefined>`. Mọi loại ngoài `SUBSCRIPTION` có `seatPurchaseId` trả **`undefined`** như hiện nay — bốn assertion `resolves.toBeUndefined()` ở `purchase-invoice-subscription-link.service.spec.ts:158,174,182,184` **giữ nguyên**.
- `resubmit`: hàng `SUBSCRIPTION` có `seatPurchaseId` mà nhận `undefined` ⟹ `throw new Error('resubmission capacity missing')` trước `keep` (lỗi lập trình). Nhánh khác gọi `keep` không grant.
- Fixture/mock của `requireToResubmit` trong `purchase-invoice-submission.service.spec.ts` được đổi giá trị trả về (vẫn trong allowlist §12.17.7); kỳ vọng 403/404 hiện có giữ.

#### 12.19.3. VD-62 — chờ phía server trước khi tháo spy (Major 2; thay §12.18.3 phần chờ)

Trong test:

1. Tạo `gate` (promise "đủ hai lượt vào `insert`") và **ngay khi** phát request đầu, đặt timer 5 000 ms từ chối `gate` với lỗi `VD-62 barrier timeout`. Test `await` cuộc đua giữa `gate` và kết quả hai request, nên gate hết hạn báo đỏ cả khi có 0 hoặc 1 lượt vào spy.
2. `jest.spyOn(submissionService, 'submit')` (instance thật `app.get(PurchaseInvoiceSubmissionService)`) gọi hàm gốc và lưu **promise phía server** của từng lượt vào mảng `serverCalls`.
3. Spy `insert` như §12.17.4, lưu promise hàm gốc vào `insertCalls`.
4. `finally`: dọn timer; nếu `gate` chưa xong thì từ chối nó (thả lượt đang chờ); `await Promise.allSettled(httpCalls)`; `await Promise.allSettled(serverCalls)`; `await Promise.allSettled(insertCalls)`; rồi mới `mockRestore()` cả hai spy.
5. Kiểm như §12.18.3 (2 lượt gốc, hai `tx` khác nhau, 1 resolve, 1 reject `P2002` tên `purchase_invoices_seat_purchase_open_key`; HTTP `[201, 409]`).
6. Bên thua nhận 503: test đỏ. Chỉ ghi là "chờ khóa ở `insert`" (GAP) khi lỗi gốc của lượt `insert` đó có SQLSTATE `55P03` (`readSqlState`); lỗi khác là lỗi thật. Không đổi timeout DB.

#### 12.19.4. Phân loại P2002 — regex và ca nhiễu (Major 3; bổ sung §12.18.1)

- Bước 1 lấy tên bằng regex trên chuỗi thông báo (`cause.originalMessage`, rồi `cause.message`): `/(?:unique constraint|\[constraint) "([^"]+)"/` — lấy **trọn** nhóm 1, so **bằng**.
- Unit thêm: (iv) chỉ có `cause.message` mang hậu tố `[constraint "purchase_invoices_seat_purchase_open_key"]` ⟹ `SEAT_PURCHASE_INVOICED`; (v) `originalMessage` nêu `purchase_invoices_number_open_normalized_key` **và** `meta.target: ['seat_purchase_id']` ⟹ `NUMBER_TAKEN` (bắt ưu tiên sai bước 2 trước bước 1).
- **MUT-34 (thay):** thay **cả hai bước** bằng dò chuỗi con trong `JSON.stringify(meta)` theo thứ tự cũ ⟹ ca (iii) và (v) đỏ.

#### 12.19.5. Audit ngoài phạm vi (Minor; thay §12.18.2 dòng test cuối)

- Trong suite A6, thêm **VD-67**: T nộp thành công một hóa đơn **kỳ** của S (không `seatPurchaseId`, fixture kỳ đủ như VD-61 (a)); lấy đúng một audit `PURCHASE_INVOICE.SUBMITTED` có `resourceId` = id hóa đơn mới; `after` **không có** khóa `seatPurchaseId` **và** không có khóa `submitterCapacity` (`expect(after).not.toHaveProperty(...)`).

### 12.20. R13 — VD-62 vòng đời request (`egm/17-readiness-r13-1.11-codex.md`; bản 1.12, thắng §12.19.3 và §12.18.3 phần hạn HTTP)

- **Không** đặt hạn phía client cho hai request VD-62 (bỏ `.timeout(15_000)` của §12.18.3): hai promise HTTP luôn chạy tới phản hồi thật của server, nên khi chúng xong thì controller đã trả lời và không còn lượt nào có thể vào `submit` / `insert` sau đó.
- Mốc báo lỗi 15 000 ms: một timer **chỉ** dùng để ghi thông báo `VD-62 requests did not finish within 15 s` và đánh dấu test thất bại sau khi dọn dẹp; timer **không** hủy request.
- `finally` theo thứ tự: dọn hai timer (gate 5 000 ms, báo 15 000 ms) ⟹ từ chối gate nếu còn mở (thả lượt đang chờ trong spy `insert`) ⟹ `await Promise.allSettled(httpCalls)` ⟹ `await Promise.allSettled(serverCalls)` ⟹ `await Promise.allSettled(insertCalls)` ⟹ `mockRestore()` hai spy.
- Hạn Jest riêng cho VD-62: `it('VD-62 …', fn, 90_000)` (mặc định suite 30 000 ms ở `test/config/jest.integration.cjs:13` không đủ cho xác thực + chờ mở giao dịch tới 15 000 ms + truy vấn tới 30 000 ms ở `test/config/integration-setup.cjs:9-11`).
- Phần còn lại của §12.19.3 (gate tính từ lúc gửi request đầu, spy `submit` và `insert`, các assertion, 503 / `55P03`) giữ nguyên.
- **Điểm còn lại của `egm/18` (điều phối ghi nhận, chờ Owner chốt):** hạn Jest 90 000 ms tính theo cấu hình CI thật — CI không đặt `DB_QUERY_TIMEOUT_MS` / `DB_TRANSACTION_MAX_WAIT_MS` (`.github/workflows/*.yml`), nên dùng giá trị của `test/config/integration-setup.cjs:9-11` (15 000 ms chờ mở giao dịch, 30 000 ms truy vấn) và `DB_TRANSACTION_TIMEOUT_MS` mặc định 10 000 ms. Nếu ai đó tự đặt timeout lớn hơn mà VD-62 chạm hạn Jest, test **đỏ** (không xanh giả); spy có thể chưa tháo cho các ca sau trong cùng tệp, nên VD-62 đặt **cuối** tệp A6 (`describe` riêng, chạy sau cùng).
