# PLAN Đợt 6 lát H và J (thứ tự chung của H → L)

- **Bản:** 0.14 (27/12/2026), theo [H](SPEC-D6-H.md) 0.9 và [J, K, L](SPEC-D6-JKL.md) 0.8; so với 0.13 chỉ J1 đổi. **Chưa giao.** Tên tệp ở `origin/dev` `f40d30661`.
- **0.3:** lát I tách ra [PLAN-D6-I](PLAN-D6-I.md), lát K và L tách ra [PLAN-D6-KL](PLAN-D6-KL.md).
- Mọi lát đều đủ chữ ký hàm. Coder vẫn phải soát lại tên trên `dev` lúc bắt đầu.

## 1. Nhánh, thứ tự, migration

| Nhánh | Phạm vi | Bắt đầu khi | Migration |
| --- | --- | --- | --- |
| `feat/d6-h-invoice` | H1, H3, H4, H5 | Lát F đã vào `int/d6-dev` | H4: hai migration (enum, rồi CHECK) |
| `feat/d6-h2-seller-name` (từ `int/d6`) | H2 | Lát B đã vào `int/d6` **và** AI Gói 4 đã vào `dev` | một cột và hàm chặn sửa |
| `feat/d6-i1-workspace` | I1, I2 | Lát F xong | không |
| `feat/d6-i3-import-workspace` | I3 | 5B đã vào `int/d6-dev` | `usage_imports.workspace_id` |
| `feat/d6-i2-usage` | I4, I6, I7 (I5 đã chuyển sang Đợt 5B, `D25-19`) | Neon xong Đợt 5; I4 chỉ lên `dev` sau khi Tool phát hành | I4: thêm một giá trị enum lý do từ chối |
| `feat/d6-j-flows` | J1–J4 | Neon xong Đợt 5 | J3: hàm chặn và hai CHECK của `document_attachments` (phiếu yêu cầu sửa làm sau demo, `D24-31`) |
| `feat/d6-k-ai` | K | AI Gói 4 vào `dev` | không |
| `test/d6-l-seed-tests` | L | Theo PLAN-D6 mục 1a; #141 trước 01/01/2027 | không |

Hai nhánh cùng có migration ⟹ nhánh merge sau đổi mốc thời gian migration của mình cho lớn hơn. Mỗi thư mục tối đa 25 tệp. Đang đúng 25: `requests/purchase-invoice/`, `licensing/saas-issue/`, `licensing/provisioning/`, `licensing/public/`, `catalog/contract/`, `optimization/decision/`, `budgets/budget/` ⟹ thêm tệp vào thư mục con. `licensing.module.ts` khoảng 433/500 dòng.

## 2. Lát H

Đường dẫn tính từ `src/modules/`. **Trần gate, số ở `f40d30661`** (đo lại lúc bắt đầu): đủ 25 tệp ở `requests/purchase-invoice/`, `requests/group-request/`, `catalog/public/`, `catalog/contract/`; `ai-assist/invoice-reading/` 24. Constructor đã đủ 8: `PurchaseInvoiceMissingPeriodsQueryService`, `PurchaseInvoicePlanService`, `PurchaseInvoiceSubmissionService`, `InvoiceDiscrepancyClosureService`, `RequestResubmissionService`, `RequestPreviewService`; cần thêm thì tách dịch vụ con hoặc inject thuộc tính theo mẫu sẵn có ở `PurchaseInvoiceSubmissionService`. Sát 500 dòng: `purchase-invoice-missing-periods-query.service.ts` 477, `purchase-invoice-plan.service.ts` 468, `invoice-span.policy.ts` (nhánh AI) 497. Không thêm suppression.

### H1 — lô khóa

- `requests/purchase-invoice/period-coverage/unpaid-lots.service.ts` (mới): nhận `PurchaseInvoiceCoverageRepo`, `LicenseLotApi`, `OperatingParametersApi`. **Chuyển thân hàm `lotCoverage` vào lớp này**, trả thêm các lô đã đọc. **Không** inject `INVOICE_PERIOD_SOURCE` hay `PurchaseInvoiceMissingPeriodsQueryService`, vì sẽ thành vòng. Đọc `listLotsPurchasedSince` (12 tháng, tới hôm nay) lấy mã, rồi `lotCoverage`.

```ts
unpaidLots(today: BusinessDate, tx?: DbTx): Promise<UnpaidLot[]>;
interface UnpaidLot { lotId: string; planId: string; purchasedOn: BusinessDate; dueOn: BusinessDate }
/** Thuần: thứ tự xét theo SPEC. Dùng chung cho unpaidLots và evaluateLotStates. */
lotInvoiceStateOf(lot: { unitPriceMinor: bigint } | undefined, covered: boolean): InvoicePeriodState;
// InvoiceTaskRecipientService, dùng chung resolveOne với tác vụ
recipientsOfLots(lotIds: readonly string[], tx?: DbTx): Promise<Map<string, string | null>>;
```

- Bên ngoài thư mục con đi qua `PurchaseInvoiceCoverageService` (đang có trong constructor của query service): lớp này inject `UnpaidLotsService`, hai hàm `lotCoverage`, `unpaidLots` của nó chỉ chuyển tiếp; `UnpaidLotsService` **không** inject ngược lại, nếu không sẽ thành vòng. Kiểu `UnpaidLot` khai ở `invoice-period-source.types.ts`; `lotCoverage` trả luôn các lô đã đọc (có giá) cạnh `coveredIds`, là **đường duy nhất** biết lô đã có hóa đơn, kể cả hóa đơn gắn qua Request. `InvoicePeriodSource` thêm `unpaidLots`, bỏ `listLotsPurchasedSince`.
- `pageFor`, `countOf`: gộp lô quá hạn vào kết quả của `missing()`, xếp bằng `byDueDay`, **rồi** mới chia trang. `earliestDuePeriodForTarget` và `unpaidPeriods()` không đổi: `RichUnpaidPeriod` dùng kiểu link riêng chỉ có hai loại. `linkIdOf`, `toMissingPeriod`, DTO, mapper có nhánh lô.
- Mở lại: `nextState` trả `REOPEN` cho `LICENSE_LOT` đã `DONE/ENDED` mà nay `UNPAID`; `listToReconcile` lấy thêm đúng nhóm này với `payment_date` trong **12** tháng (không phải 13); `reopen` nhận lý do đóng cũ. Audit ghi lý do đóng thật.
- Test cũ: `invoice-period-source.service.spec.ts`, `invoice-task-sweep.service.spec.ts` (phần tính hạn của lô chuyển sang spec mới), `invoice-task-reconcile.service.spec.ts`, `purchase-invoice-missing-periods-states.service.spec.ts` (thêm giá), `purchase-invoice-period-coverage.service.spec.ts`.

### H2 — tên hãng

- `ai-assist/invoice-reading/`: `sellerName: fieldSchema.optional()` trong `invoiceFieldsSchema.fields` để bản đọc cũ còn đọc được; điền ở `mapInvoice`, `emptyInvoice`. Kiểm nguyên văn bằng hàm đang dùng cho các ô khác; phần kiểm riêng đặt ở tệp mới, vì `invoice-span.policy.ts` chỉ còn thêm được khoảng 3 dòng trước trần 500.
- `requests/public/requests.extension-points.ts`: `InvoiceSellerNameHook`, `ai-assist` bind bằng listener, theo mẫu `PurchaseInvoiceReconciliationSnapshotHook`.

```ts
sellerNameOf(documents: readonly { documentId: string; position: number }[], tx?: DbTx): Promise<string | null>;
// tách phần chọn bản đọc của InvoiceReconciliationService.readFile thành một hàm, hai nơi cùng gọi
// requests/purchase-invoice/seller-name/purchase-invoice-seller-name.policy.ts
export function sellerNameMatches(seller: string, vendor: string): boolean;
```

- `PurchaseInvoiceSubmissionService.preview`, `submit`, `resubmit` lấy tên theo tệp, tên nhà cung cấp bằng `CatalogApi.getVendorName(vendorId, tx)`, rồi truyền kết quả vào chỗ dựng `flags`. Xem trước dùng phép kiểm chỉ đọc cùng luật với lúc nộp (trạng thái `PENDING_ATTACH`, không nhận tệp đã gắn).
- **Nối hook như luồng ký:** `PurchaseInvoiceSubmissionsController` (lát B, tám route xem trước và nộp) và `PurchaseInvoicesController` (chỉ còn `resubmit`) nhận `InvoiceSellerNameHook` qua constructor rồi truyền vào tham số cuối của `preview`, `submit`, `resubmit`; tham số này **bắt buộc**, để quên truyền thì không biên dịch được. Bốn thân xem trước thêm `documentIds?`. **Không** inject hook vào dịch vụ nào của `RequestsModule`, kể cả inject thuộc tính: tiến trình `RecordSuperAdminEventCliModule` có `RequestsModule` mà không có `AiAssistModule`. Khai và export hook ở `RequestsModule`, thêm `RequestsModule: InvoiceSellerNameHook` vào danh sách của `module-graph.gate-spec.ts`. Không thêm ngoại lệ vào `extension-wiring.gate-spec.ts`.
- Hai nơi giữ danh sách cờ và trần: `purchase-invoice.dto.ts` và `purchaseInvoiceReconciliationSnapshotSchema` ở `requests/public/requests-invoice-reconciliation.types.ts`. Đưa về một hằng.
- Migration: cột `seller_name`; `purchase_invoices_guard` chép bản mới nhất, thêm cột vào **cả hai** vế so sánh.
- Chạy `replay.sh` với bộ hóa đơn `tune/`, `tune-2/` ghi ở `PROGRESS-G4-FIX.md` mục 6, trên SHA tách nhánh và SHA cuối: kết quả từng ô cũ giống nhau. Chênh lệch nền của Gói 4 không phải lỗi mới.
- Test cũ: ca xem trước có tệp 422 ⟹ nhận; `purchase-invoice-confirmation.http-spec.ts` ca trần ba cờ.

### H3 — gói `K1` năm

- `requests/access-request/request-facts.service.ts`: `AssessmentInput.continuesHeldGrant: boolean`, **bắt buộc**; ném `AccessRequestPlanNotOfferedError` ngay sau `APPLICATION_RETIRED`. Ánh xạ 409 ở `toAccessRequestApiException`; mapper của nhóm và của bước duyệt chi đã gọi hàm này; ví dụ OpenAPI ở mọi route đang nêu `APPLICATION_RETIRED`. `renewal-request-writer` truyền `true`; `group-submission-facts`, `access-request.service`, `request-preview` truyền `false`.
- `isAnnualK1Plan(target)`: hàm thuần cho `assess`. Danh mục lọc bằng SQL: thêm điều kiện loại cặp `K1` + 12 tháng vào `REQUESTABLE_PLAN` ở `requestable-software.repo.ts`, dùng cho mọi chỗ (`plans.some`, `planCount`, danh sách, chi tiết). Kỳ `null` vẫn hiện.
- `request-resubmission.service.ts` **không** sửa (VD-H3e khóa hành vi).
- Phiếu: union `ItemRefusalError` **và** phép nhận diện lúc chạy ở `access-request.service.ts`, `mapItemError`, `TICKET_ITEM_REASONS`, `request-ticket.types.ts`; test khóa số lượng lý do lên 21.
- `catalog/plan/plan.service.ts` `assertK1CommitmentChangeAllowed`: áp cả khi `next.provisioningType !== 'K1'`. Giữ khóa gói trước khi đếm quyền.
- Test cũ đổi kỳ vọng: `plan.service.spec.ts` (ca đổi `K1` năm sang `K2` khi còn quyền), `request-facts-k1-annual.service.spec.ts` (chuyển sang đường tiếp tục), `request-facts.service.spec.ts`, `request-single-characterization.integration-spec.ts`, `request-ticket-submit.integration-spec.ts`. `transfer-money-back.integration-spec.ts` dựng quyền năm cũ bằng cách gửi Request mới ⟹ dựng thẳng quyền.

### H4 — chứng từ đóng phiếu

- Hai migration theo mẫu `20261231010400`, `20261231010500` (role-right). Test DB: nhận cặp mới, từ chối cặp sai, mọi cặp cũ còn nhận.
- `catalog/contract/contract.policy.ts` (mục đích, vai tải lên, chủ sở hữu); `catalog/contract/evidence/evidence-files.controller.ts` thêm `FINANCE`.
- `InvoiceDiscrepancyEvidenceReadListener` đăng ký vào `EvidenceReadAccess`, đòi vai `FINANCE` hoặc `IT_ADMIN`, rồi gọi đúng phép đọc phiếu theo mã mà chi tiết đang dùng.
- `evidenceFiles` lấy bằng `CatalogApi.listEvidence` trong hàm dựng chi tiết chung (`detailOf`), dùng schema chứng từ sẵn có.
- `InvoiceDiscrepancyClosureService.close` nhận `evidenceDocumentIds: string[]` (mặc định rỗng ở controller). Rỗng ⟹ bỏ qua. Có tệp ⟹ **sau** `markClosed`, cùng giao dịch, gọi `CatalogApi.attachRequiredEvidence(tx, actor, { owner, purpose, documentIds })`; hàm này đã kiểm số lượng, trùng, khóa theo thứ tự và đổi lỗi. **Không** dùng `attachEvidence`: lỗi của nó không được ánh xạ thành `EVIDENCE_FILE_INVALID`. `evidenceDocumentIdsField(..., 3)` chỉ ghi con số vào mô tả, không tự chặn tệp thứ tư; mô tả OpenAPI sửa thành 0–3.
- Lỗi chứng từ ánh xạ qua `toEvidenceApiException` ở `invoice-discrepancy.http-errors.ts`.
- VD-H4d dùng hai kết nối thật.

### H5 — việc nhỏ

- #12: `loadContext` gọi `SubscriptionPeriodApi.getPurchaseFacts(subIds, tx)` một lần; `subjectWhere` ở `invoice-task.repo.ts` nhóm theo loại, danh sách rỗng giữ như nay. Đếm câu SQL với 1 và 50 thuê bao.
- #13: `subscription-line.repo.ts` `pricesOfMonth`: `DISTINCT ON (line_id) … WHERE line_id = ANY(…) AND effective_month <= … ORDER BY line_id, effective_month DESC`; giữ giá hiện tại làm mặc định, truyền `tx`. Test cũ `subscription-line.repo.spec.ts`: chỉ ca đọc giá chuyển thành integration, các ca `recordPriceChange` giữ là unit.
- #19: `request-cost-view.service.ts`; ngày cấp xong lấy từ hàm đọc của lát F (`listSeatTermsOfRequests`).

## 3. Lát I

Xem [PLAN-D6-I](PLAN-D6-I.md).

## 4. Lát J

Mỗi mục một commit. J5 không có việc (`D25-43`).

### J1 — tải dữ liệu của mình

Đặt ở `dashboards/personal-data/` (`DashboardsModule` đã nhập đủ năm module nguồn); sửa README của `dashboards` vì nay có ghi audit.

```ts
// mỗi module một hàm đọc, chỉ nhận mã nhân viên, chọn trường bằng danh sách cho phép
OrganizationHistoryApi.placementsOf(employeeId: string, tx?: DbTx): Promise<PersonalPlacement[]>;
LicensingUsageApi.rightsOf(employeeId: string, tx?: DbTx): Promise<PersonalRight[]>;
RequestsApi.requestsConcerning(employeeId: string, tx?: DbTx): Promise<PersonalRequest[]>;
DevicesApi.registrationsOf(employeeId: string, tx?: DbTx): Promise<PersonalDevice[]>;
UsageEvidenceApi.collectedDaysOf(employeeId: string, tx?: DbTx): Promise<PersonalUsageDay[]>;
LicensingDeviceActivationApi.openRightsOfDevices(deviceIds: readonly string[], tx?: DbTx): Promise<PersonalDeviceRight[]>;
IdentityAccessApi.selfServiceProfileOf(appUserId: string): Promise<PersonalSelfServiceProfile>; // workPhone, avatar { contentType, base64 }, avatarUnavailable
PersonalDataService.export(actor: AuthenticatedPrincipal): Promise<PersonalDataFile>;
```

- Ảnh đọc bằng kho tệp mà `identity-access/profile/` đang dùng; không đưa liên kết hay khóa đối tượng ra ngoài module. Máy đang giữ lấy từ `DevicesApi.registrationsOf` (chưa có ngày tới).
- Bảy kiểu `Personal…` có **đúng** các trường ở bảng SPEC J1, khai cạnh từng API. Không trả nguyên bản ghi rồi bỏ bớt. Hàm `public/` nào đã trả đủ thì dùng lại. `requestsConcerning` trả lý do xin chỉ khi người đó là người gửi.
- Route `@Controller({ path: 'me/personal-data' })`, không nhận mã người. Trả `StreamableFile` với `attachmentDisposition` như `budget-forms.controller.ts`, không bọc envelope.
- Giới hạn: thêm bucket `personal-data-export` vào danh sách đóng ở `src/infrastructure/security/account-rate-limit.ts`, cửa sổ 24 giờ, 5 lần.
- Thêm `PERSONAL_DATA.EXPORTED` vào danh mục audit. Số liệu dùng gồm cả số theo tài khoản AI như `GET /me/devices/{id}/usage` của 5B.
- [ ] VD-J1, J1b, J1c, J1d; test so **đúng tập khóa** JSON. MUT-J1, J1b.

### J2 — tổng quan Người duyệt chi

```ts
RequestsDashboardApi.spendApprovals(employeeId: string, limit: number): Promise<{ waiting: number; overdue: number; thisYear: { amountMinor: bigint; currency: string }; first: SpendApprovalBrief[] }>;
BudgetsApi.versionsAwaitingDecision(limit: number): Promise<{ waiting: number; first: VersionAwaitingBrief[] }>;
SpendingApproverDashboardService.overview(actor: AuthenticatedPrincipal): Promise<SpendingApproverDashboard>;
```

- `waiting` dùng đúng `openSpendWhere(employeeId)` của hàng đợi. `overdue` tính bằng `StepDueOnService` trên **mọi** bước đang chờ, không chỉ trang đầu. `thisYear` cộng `amountMinor` của Request có `budgetYear` là năm hiện tại.
- Phiên bản chờ duyệt: `state = 'SENT'`, cùng nguồn với `budgetVersionList`. Không phải `budgets/review` (đó là rà soát quý).
- Ba mục dẫn theo khuôn `AT_SOURCE` ở `section/dashboard-section.policy.ts`: `budgetSummary`, `budgetTable`, `budgetReviewPeriodList`.
- Thêm `SPENDING_APPROVER` vào `DashboardRole`. `DashboardsModule` đang nhập `BudgetsReadFacadeModule` (lát I); hàm mới đặt ở facade đọc đó nếu được, không thì nhập `BudgetsModule`; chạy `pnpm arch:check`.
- [ ] VD-J2, MUT-J2.

### J3 — xóa tệp minh chứng

**Migration `document_evidence_expiry`** (skill `create-migration`):

- `document_attachment_guard`: chép bản mới nhất, cho đúng một bước mới `READY → EXPIRED` khi `purpose = 'SAAS_ISSUE_EVIDENCE'`; bước này giữ nguyên `evidence_owner_kind`, `evidence_owner_id`, `attached_at`, `final_object_key`.
- Nới `document_attachments_owner_state`, `document_attachments_final_key_when_kept` cho đúng hàng `EXPIRED` của mục đích này. Mọi bước khác vẫn bị chặn; test từng bước bị chặn.

```ts
CatalogApi.expireEvidence(input: { owner: EvidenceOwner; now: Date }): Promise<number>;   // lớp thực thi: catalog/contract/evidence/evidence-expiry.service.ts
SaasIssueEvidenceRetentionService.sweep(now: Date): Promise<{ deleted: number }>;         // licensing/saas-issue/evidence-retention/
```

- Thứ tự cho từng tệp: đọc `final_object_key` → xóa đối tượng ở kho (không có thì coi là xong) → một giao dịch ngắn khóa hàng (`FOR UPDATE`), chuyển `EXPIRED`, ghi audit. Mỗi tệp một `try/catch`: kho lỗi thì ghi log, hàng giữ `READY`, sang tệp kế. Sau khi khóa mà không còn `READY` ⟹ bỏ qua, không ghi audit. `expireEvidence` trả số tệp đã chuyển.
- **Nguồn của lượt quét là tệp, không phải phiếu**, vì phiếu đã kết thúc không ghi được dấu _đã dọn_: `CatalogApi.evidenceOwnersWithFiles(input: { kind: 'SAAS_ISSUE'; attachedBefore: Date; afterOwnerId?: string; limit: number }): Promise<string[]>` trả mã phiếu còn tệp `READY`, xếp theo mã. `licensing` lọc phiếu tới hạn rồi gọi `expireEvidence`. Mỗi lượt đi **một vòng** theo `afterOwnerId` (lô 100), hết danh sách thì dừng; **không** chép vòng `for (;;)` của khuôn mẫu, vì kho lỗi cả lô thì vòng đó không dừng.
- Audit dùng `DOCUMENT.EXPIRED` sẵn có, người làm `SYSTEM`, `before: { status: 'READY' }`, `after: { status: 'EXPIRED', reason: 'SAAS_ISSUE_RETENTION' }`; đổi nhãn hành động thành _Đánh dấu tài liệu hết hạn_.
- `listEvidence`, `pageEvidence`, `issueEvidenceLink` không trả tệp `EXPIRED`.
- Mốc: `saas_issues.closed_at` với `CLOSED`; dòng `saas_issue_entries` có `to_state = 'DUPLICATE'` với `DUPLICATE`.
- Đăng ký job theo khuôn `vendor-account-evidence-retention.job.ts`, thêm vào `licensing.module.ts`.
- [ ] VD-J3 → J3d, MUT-J3.

### J4 — việc nhỏ

- **#57.** `optimization/internal-rules/leaver-recommendation.listener.ts` bind `PersonnelFileHookContributions`, chỉ `onLeft` với `fileKind = 'OFFBOARDING'`, ba bước còn lại rỗng. Gọi `InternalRulesG2Service.replacePausedOfLeaver(tx, { organizationId, employeeId, today, now }): Promise<number>`: khóa từng khuyến nghị bằng `GhostSeatRepo.lockOrSkip` theo thứ tự `id`; giao dịch khác đang giữ ⟹ bỏ qua, lượt quét giờ xử lý (cùng luật `DA6-23`, không chờ khóa nên không khóa chéo). Đọc lại sau khi khóa: không còn `PAUSED` với `pausedForLeave` ⟹ bỏ qua. Đọc lại seat trong `tx`, `decideG2` (bước khác `CREATE` ⟹ bỏ qua), rồi `GhostSeatService.supersede`. `createdRunId` của `G2` lấy từ khuyến nghị bị thay, vì lúc này không có lượt quét nào. Thông báo cho IT dùng lại `tell`. Không dùng `decision-leave.service.ts`: tệp đó không có đường đóng `SUPERSEDED`, và DB đòi `superseded_by_id`. VD-J4, MUT-J4.
- **#95.** `saas-issue-view.service.ts` `visible()` thêm `record.assignedItAdminEmployeeId === actor.employeeId` khi còn vai `IT_ADMIN` (cả bốn nơi gọi đều là lệnh đọc). `scope=assigned` không gửi `departmentId` ⟹ chỉ lọc theo người được giao, bỏ lọc phòng; `scope=all` giữ như cũ. `SaasIssueEvidenceReadListener.canRead` trả `true` cho IT được giao. `assertActingItAdmin` không đổi. VD-J5, MUT-J5.
- **#113.** Không sửa `headedCostCenters`, `headedUnitsFor`: hai hàm này quyết quyền đọc đề xuất, phiên bản, cam kết. Thêm `BudgetFactsService.requireHeadOrFutureHeadOfAnyUnit(employeeId, today, tx?)`, đọc thêm `OrganizationReadApi.headPeriodsFrom` (kỳ `UPCOMING`); chỉ dùng ở khai và hoàn tất tệp đích `PROPOSAL` (`budget-attachment-declaration.service.ts`, `budget-attachment-completion.service.ts`). VD-J7, MUT-J7.

## 5. Lát K và L

Xem [PLAN-D6-KL](PLAN-D6-KL.md).

## 6. Kiểm trước khi báo xong, mọi nhánh

`pnpm check`; integration của các module đã chạm; `pnpm test:http`, `pnpm openapi:export` khi đổi API; CI và nightly xanh ở đúng SHA cuối; bảng VD ⟹ test, MUT đã chạy, GAP trong `PROGRESS-D6-<lát>.md`.
