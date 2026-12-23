# SPEC Đợt 6 — tách API gộp, chia nhóm Swagger, dọn phần còn lại

- **Bản:** 0.4 (23/12/2026). **Trạng thái: thiết kế đã chốt với Owner (`D23-2` → `D23-5`), CHƯA chạy EGM, chưa giao code.** 0.2–0.3 đối chiếu bốn lát với mã; 0.4 thêm quyết định Owner, bỏ bước `1.3`, kết quả đếm trên VPS.
- **Kiểm trên mã:** `origin/dev` `e0697122b`. Bốn nhánh Neon và nhánh `feat/emergency-seat` của Bảo chưa merge lúc viết ⟹ trước khi giao phải soát lại theo mục 9.
- **Quyết định:** `D22-65` → `D22-68` (`../../decisions/2026-12-13/DECISIONS.md`).
- **Nguồn việc:** BUG-02, NEW-11, BUG-09, NEW-04, NEW-05, BL-#53, #55, #103, #104, #130, #146 (`../../backlog/TONG-HOP-VIEC.md` mục Đ6).

## 1. Vì sao

Một số API nhận nhiều việc khác nhau trong một thân. Ví dụ `POST /provisioning-tasks/{id}/complete` nhận cả khóa bản quyền lẫn checklist của gói cá nhân, rồi server mới báo sai nếu gửi nhầm. FE phải tự biết ô nào đi với kiểu nào, Swagger không nói rõ, demo khó giải thích. Lớp service bên trong đã tách theo kiểu; chỉ lớp controller và DTO còn gộp.

**Đích:** một route một việc, thân chỉ có ô của việc đó. **Luật nghiệp vụ, dữ liệu lưu, audit, thông báo không đổi.**

## 2. Quyết định Owner

| Mã       | Nội dung                                                                                                                                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `D22-65` | Tách API: **thay luôn, xóa API cũ**. FE đổi cùng lượt.                                                                                                                                                                              |
| `D22-66` | Làm **hết trước demo** (trước 30/12/2026).                                                                                                                                                                                          |
| `D22-67` | Swagger: _Đề xuất phần mềm_ (chỉ Trưởng phòng gửi), _Yêu cầu dừng thu thập_, _Phiếu báo lỗi_ vẫn là luồng có demo. _Hồ sơ mua ngoài quy trình_, _đối chiếu thành viên workspace_, _hóa đơn lệch_ vào nhóm **Luồng phụ**, không xóa. |
| `D22-68` | Danh sách lịch sử gọi AI: **không mở lại**, đóng BL-#53.                                                                                                                                                                            |
| `D23-2` | Bảo code lát **A** rồi **C**; Neon code lát **B** và **D**. |
| `D23-3` | Giữ `D22-66`: cả bốn lát xong **trước demo 30/12**. FE phải đổi và test lại 7 màn trong cùng hạn. |
| `D23-4` | Bỏ bước chính sách `1.3` _Đánh giá phần mềm mới_. Phiếu xét khi IT Admin nhận đề xuất `NEW_APPLICATION` đã làm việc này. |
| `D23-5` | `departmentSoftwareProposalAccept` giữ **một** API, chỉ khai rõ Swagger. |

## 3. Phạm vi

**Làm:** lát A (cấp và thu hồi), B (hóa đơn), C (thuê bao, gia hạn), D (Swagger, dọn).

**Không làm, có lý do:**

| Mục                                                       | Lý do                                                                                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `outOfProcessCaseClose`                                   | Thuộc _Luồng phụ_, FE không dùng, không demo                                                                                                                             |
| `personnelNoticeRecord`                                   | Một việc duy nhất (ghi nhận tờ trình); loại tờ trình nằm trên bản ghi, thân không có ô chọn loại                                                                         |
| `saasIssueTransition`                                     | Một việc duy nhất (chuyển trạng thái phiếu); tách theo từng trạng thái đích làm thêm nhiều route mà ô gần như giữ nguyên                                                 |
| `purchaseInvoiceResubmit`, `purchaseInvoiceReadingCreate` | Nộp lại không cho chọn liên kết; đọc hóa đơn AI chỉ có một việc, `kind` là đích của việc đó                                                                              |
| Tách `departmentSoftwareProposalAccept` | Owner chọn giữ một API (`D23-5`). Swagger đã khai đủ thân của `NEW_APPLICATION` và ghi rõ `CATALOG` không cần thân; lát D chỉ thêm ví dụ (mục 7, D3) |
| `budgetAdjustmentCreate`                                  | Một việc: Finance chuyển ngân sách; `kind` là chiều chuyển, ba chiều cùng luật tiền và cùng mã xác nhận                                                                  |
| Các route `…Decide` có ô `decision`                       | Một việc: quyết hồ sơ; cùng checklist và cùng người quyết                                                                                                                |
| `pricingModel` ở `planCreate`, `planUpdate`               | Giá trị sai đã bị từ chối; bỏ cột cần migration. Giữ                                                                                                                     |
| Tên tag và `operationId` ngoài các route trong SPEC       | FE sinh thư mục client theo tag ⟹ đổi tên tag làm vỡ mọi `import`                                                                                                        |

**Không có migration, không đổi `prisma/`.**

## 4. Lát A — hoàn tất cấp và thu hồi

### 4.1 Route

Tất cả: `POST /provisioning-tasks/{id}/…`, vai `IT_ADMIN`, trả `TaskResponseDto`, cùng `message` với route cũ. Mọi thân có `evidenceDocumentIds` (1–3 tệp `PROVISIONING_EVIDENCE`, cùng schema cũ).

| Route mới              | `operationId`                       | Tác vụ nhận                        | Ô khác trong thân                                                                                                   |
| ---------------------- | ----------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `personal-completion`  | `provisioningTaskCompletePersonal`  | `GRANT`, `K1`                      | `k1Checklist` **bắt buộc**, `evidence?`                                                                             |
| `seat-completion`      | `provisioningTaskCompleteSeat`      | `GRANT`, `K2` (cả đổi gói tại chỗ) | `evidence?`                                                                                                         |
| `key-completion`       | `provisioningTaskCompleteKey`       | `GRANT`, `K4`                      | `licenseKeyId` **bắt buộc**, `evidence?`                                                                            |
| `internal-completion`  | `provisioningTaskCompleteInternal`  | `GRANT`, `K5`                      | `evidence?`                                                                                                         |
| `extension-completion` | `provisioningTaskCompleteExtension` | `EXTEND`, mọi kiểu                 | `evidence?`                                                                                                         |
| `personal-revocation`  | `provisioningTaskRevokePersonal`    | `REVOKE`, `K1`                     | `paidThroughOn`, `accessState`, `k1Checklist` **bắt buộc**; `accessCutOn?`, `accessEvidence?`, `evidence?`, `note?` |
| `seat-revocation`      | `provisioningTaskRevokeSeat`        | `REVOKE`, `K2`                     | `outcome` **bắt buộc**: `ACCOUNT_REMOVED` hoặc `ALREADY_GONE`; `evidence?`, `note?`                                 |
| `key-revocation`       | `provisioningTaskRevokeKey`         | `REVOKE`, `K4`                     | `keyDisposition?`, `withdrawalReason?`, `evidence?`, `note?`                                                        |
| `internal-revocation`  | `provisioningTaskRevokeInternal`    | `REVOKE`, `K5`                     | `evidence?`, `note?`                                                                                                |

**Xóa:** `POST …/complete`, `POST …/revocation-completion` cùng `completeBodySchema`, `revocationCompletionBodySchema`.

`keyDisposition` để tùy chọn trong schema vì quyền `K4` cấp trước khi có kho khóa không giữ khóa nào, luật hiện tại không hỏi (`planKeyReturn`); còn giữ khóa mà thiếu thì vẫn trả `REVOCATION.KEY_DISPOSITION_REQUIRED`.

### 4.2 Thứ tự kiểm và lỗi

1. Kiểm quyền, tồn tại, khóa dòng, đúng người phụ trách, trạng thái: **giữ nguyên**, cùng mã lỗi.
2. Route thu hồi gọi vào tác vụ cấp hoặc ngược lại: **giữ mã cũ** (`NOT_REVOCATION`, `IS_REVOCATION`).
3. **Mới:** đúng loại tác vụ nhưng sai kiểu cấp ⟹ **422 `PROVISIONING.COMPLETION_ROUTE_MISMATCH`**, `details.expected` là đoạn cuối của route đúng (ví dụ `key-completion`). Kiểm **sau** bước 1–2 (với thu hồi: cả sau `assertNotBefore`), **trước** khi gắn tệp bằng chứng và trước mọi lệnh ghi; tức là ở đầu hàm `write` của `ProvisioningTaskFrame.work`, không ở `check`, vì `check` không đọc được DB.
4. Các kiểm sau đó giữ nguyên thứ tự và mã.

Ô bắt buộc trong bảng thiếu ⟹ 422 `VALIDATION_ERROR` ở schema. Mã `KEY_REQUIRED`, `KEY_NOT_APPLICABLE`, `K1_CHECKLIST_NOT_ALLOWED`, `COMPLETION_NOT_ALLOWED` **vẫn để** trong policy làm lớp chặn, nhưng gỡ khỏi OpenAPI của route không thể trả nó.

### 4.3 Cách gắn vào service

`ProvisioningService.complete` và `RevocationCompletionService.complete` nhận thêm `expected` (kiểu route đang gọi) để làm bước 3; controller thu hồi tự điền `completion` tương ứng (`RENEWAL_CANCELLED`, `outcome`, `KEY_DEACTIVATED`, `OFF_SYSTEM_REVOKED`). Không tạo service mới cho từng route. Route cấp đặt ở **controller mới** trong thư mục mới `provisioning/grant-completion/` (`tasks/` đã đủ 25 tệp); route thu hồi ở `revocation-completion/revocation-tasks.controller.ts`.

Đọc kiểu cấp ở bước 3 bằng hàm sẵn có, không khóa: `SharedPoolService.provisioningTypeOf` (cấp), `RevocationAftermath.planOf` (thu hồi). Đọc trước khi gắn tệp; kết quả dùng lại cho bước sau, không đọc hai lần. Nếu cần khóa thêm hoặc đổi thứ tự khóa ⟹ GAP, dừng.

`K3` còn trong kiểu dữ liệu nhưng không tạo được tác vụ (cấp và thu hồi đều từ chối `K3`), nên không có route. Hàm suy route đúng trả `null` cho `K3`; lỗi mục 4.2 khi đó có `expected: null`.

## 5. Lát B — nộp hóa đơn

Vai `IT_ADMIN`. Thân = ô liên kết dưới + `invoiceFields` hiện có + `documentIds` (1–20; route xem trước không có `documentIds`). Ô liên kết nằm **ngay trong thân**, không còn object `link`.

| Route mới                                        | `operationId`                                                            | Ô liên kết                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `POST /purchase-invoices/request`                | `purchaseInvoiceSubmitForRequest`                                        | `requestId`, `provisioningTaskId?`                                                  |
| `POST /purchase-invoices/subscription`           | `purchaseInvoiceSubmitForSubscription`                                   | `subscriptionId`, và nhiều nhất một trong `seatPurchaseId?`, `subscriptionLineIds?` |
| `POST /purchase-invoices/license-lot`            | `purchaseInvoiceSubmitForLicenseLot`                                     | `licenseLotId`                                                                      |
| `POST /purchase-invoices/{một trong ba}/preview` | `purchaseInvoicePreviewForRequest`, `…ForSubscription`, `…ForLicenseLot` | như trên                                                                            |

**Xóa:** `POST /purchase-invoices`, `POST /purchase-invoices/preview`. Giữ `GET /purchase-invoices`, `POST /purchase-invoices/{id}/resubmission`.

Tên `request`, không dùng `personal` như nghiên cứu W5: hóa đơn theo Request có cả gói không phải `K1`.

Controller dựng `link` rồi gọi `preview` / `submit` hiện có; service, luật tiền và mã lỗi không đổi. Gửi cả `seatPurchaseId` và `subscriptionLineIds` ⟹ 422 `VALIDATION_ERROR` như hiện nay. Nộp trả 201, xem trước trả 200, như route cũ.

## 6. Lát C — thuê bao và gia hạn

### C1. `POST /subscriptions`: chỉ còn một hình

Hôm nay nhận **một** `planId` **hoặc** `lines[]`, và nhận `kind: PERPETUAL` chỉ để từ chối. Đổi:

- `lines[]` **bắt buộc**, 1 phần tử trở lên (trần 20 vẫn trả `SUBSCRIPTION.LINES_LIMIT`). Mỗi dòng: `planId` bắt buộc; `monthlyUnitPrice`, `quantity` đổi thành **tùy chọn**; `minimumSeats?`.
- **Bỏ** `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở cấp ngoài. Ô khác giữ.
- Xóa nhánh khai một gói trong `SubscriptionService` và lỗi `SubscriptionLinesXorPlanError`. Mã `SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT` gỡ khỏi route này nếu không còn nơi nào khác trả.
- Gói không phải `K2` ⟹ `SUBSCRIPTION.LINE_PLAN_NOT_K2`, kể cả `K1` (trước đây `K1_HAS_NO_SUBSCRIPTION`), `K5` và `K4`. Hôm nay khai một gói còn nhận `K4` theo kỳ; `K4` chỉ mua theo lô (`QĐ-115n`) nên đây là chỗ bị đóng có chủ ý.
- Sửa mô tả OpenAPI của route: bỏ câu nói thuê bao `K1` và `perpetual purchase`.

**Khai một dòng phải lưu giống khai một gói trước đây.** Hai nhánh trong mã đang khác nhau ở năm chỗ; nhánh dòng sửa theo cột phải:

| Chỗ                       | Khai một gói (sẽ xóa)                            | Khai một dòng hôm nay                | Sau Đợt 6, khi có **đúng một dòng**                                                                                    |
| ------------------------- | ------------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Giá bằng 0 hoặc không gửi | Lưu giá trống, nháp, `missing` có `UNIT_PRICE`   | Giá 0 được lưu là 0; không gửi ⟹ 422 | Như khai một gói                                                                                                       |
| Không gửi số ghế          | Nháp, `missing` có `QUANTITY`                    | 422                                  | Như khai một gói                                                                                                       |
| Số ghế tối thiểu của hãng | `vendorMinimumSeats` ghi vào cả thuê bao và dòng | Hai ô riêng, có thể lệch             | `lines[0].minimumSeats` ghi vào cả hai                                                                                 |
| Khóa gói                  | `FOR UPDATE` (`lockExclusive`)                   | `FOR SHARE` (`lockSharedMany`)       | `FOR UPDATE`, sau khóa workspace như cũ. Cần vì gói của ứng dụng chưa khai nhà cung cấp không có workspace để xếp hàng |
| Tạo dòng                  | Chỉ khi có workspace và giá > 0                  | Như vậy                              | Giữ                                                                                                                    |

Có **từ hai dòng** trở lên: thiếu giá, thiếu số ghế hoặc giá 0 ở bất kỳ dòng nào ⟹ 422 `SUBSCRIPTION.STILL_DRAFT` như luật hiện nay; `vendorMinimumSeats` của thuê bao để trống; khóa `FOR SHARE` như cũ.

Phần còn lại phải bằng nhau: trạng thái, sổ ghế, giá tháng và giá theo chu kỳ, `commitmentTermMonths` mặc định theo gói, người phụ trách, workspace tự tạo, cờ thuê bao chính, audit. Thấy thêm chỗ khác ⟹ GAP, dừng (vùng tiền).

### C2. `PATCH /subscriptions/{id}`: chỉ điều khoản

- **Bỏ** `purchasedQuantity`, `quantityChangeReason`, `isPrimaryForPlan` (hôm nay gửi là bị từ chối) và `workspaceId`. Các nhánh chỉ chạy khi có hai ô đó đã không tới được từ trước; xóa cùng: `assertUpdateWritesNoRetiredField`, `assertVersionForQuantityChange`, `judgeQuantityChange`, `SubscriptionChangeGuard.assertNotBelowOccupied`, `tellSeatReduction`, `tellSeatIncrease` và `notifySeatChange`, `lockForPrimaryChange`, `SubscriptionPoolService.makePrimary`, `SubscriptionRepo.clearPrimaryOfPlan`, cùng lớp lỗi và mã lỗi hết nơi trả. **Giữ** `lockPrimaryCandidates`, `clearPrimary`, `takePrimaryFromPrevious` (hoàn tất bản nháp nối kỳ đang dùng). Trước khi xóa từng hàm, `git grep` nơi gọi; còn nơi gọi khác ⟹ giữ.
- **Mới:** `POST /subscriptions/{id}/workspace-change`, `operationId` `subscriptionWorkspaceChange`, vai `IT_ADMIN`, thân `workspaceId` + `expectedUpdatedAt?`. Gọi `SubscriptionChangeService.update` với riêng `workspaceId`; cùng mã lỗi, cùng `message` `SUBSCRIPTION.UPDATED`.
- `expectedUpdatedAt` giữ tùy chọn.

### C3. Gia hạn: tách tiếp tục và hủy

| Route                                                                    | Thân                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /subscription-renewals` (giữ tên)                                  | như cũ, **bỏ** `closure`; `choice` vẫn tùy chọn, chỉ `RENEW`, `REDUCE`, `INCREASE`; phải có `choice` hoặc `lines`; `lines` mà mọi số bằng 0 ⟹ 422 `VALIDATION_ERROR` dù `choice` là gì, thông điệp chỉ sang route hủy |
| `POST /subscription-renewals/cancellations`, `subscriptionRenewalCancel` | `subscriptionId`, `outcome`, `closure` (`dataExported`, `adminsTransferred`), `outcomeNote?`, `note?`, `evidenceDocumentIds?`, `nextPeriod?`                                                                          |

- `closure` bắt buộc cả hai `true` khi `outcome = AS_DECIDED`; `nextPeriod` cần khi hãng từ chối hoặc làm khác (luật hiện tại, `RenewalRecordService`).
- Route hủy gọi `RenewalRecordService.record` với `choice: 'CANCEL'`.

### C4. Xóa `POST /subscription-renewals/{id}/outcome`

Route chỉ nhận hồ sơ đang ở trạng thái `DECIDED`. Mã hiện tại không còn để lại hồ sơ như vậy: `RenewalRecordService` và lượt tự gia hạn đều ghi quyết định và kết quả trong cùng một giao dịch. Xóa route, DTO và phần chỉ nó dùng. **Giữ** `RenewalOutcomeService` (hai nơi trên đang gọi) và các giá trị enum đã lưu.

**Đã đếm trên VPS 23/12 (chỉ đọc):** 0 hồ sơ `PROPOSED`, 0 hồ sơ `DECIDED`, 2 hồ sơ `OUTCOME_RECORDED` ⟹ xóa được. Đếm lại ngay trước khi phát hành: hồ sơ `DECIDED` còn lại sẽ chặn ghi gia hạn của thuê bao đó (`existingCaseOf`) mà không còn route nào đóng được.

## 7. Lát D — Swagger và dọn

### D1. Nhóm Swagger

Trong `createOpenApiDocument` khai `tags` theo đúng thứ tự bảng dưới, mỗi tag có mô tả mở đầu bằng tên nhóm trong ngoặc vuông, ví dụ `[MF-1] …`; thêm `x-tagGroups` cho công cụ đọc nhóm. Bảng nằm ở một tệp riêng `src/app/openapi-tag-groups.ts`. **Không đổi tên tag.** Có test: mọi tag trong tài liệu nằm ở đúng một nhóm (hôm nay 99 tag; đã đối chiếu đủ, không trùng).

| Nhóm                              | Tag                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MF-1 Yêu cầu, duyệt, cấp quyền    | `access-requests` `group-requests` `request-tickets` `requestable-software` `need-decisions` `budget-checks` `spend-submission` `spend-approvals` `controlled-waits` `step-congestion` `grant-queue` `provisioning-tasks` `evidence-files` `license-assignments`                                                                    |
| MF-1 Hóa đơn                      | `purchase-invoices` `invoice-tasks` `purchase-invoice-readings`                                                                                                                                                                                                                                                                     |
| MF-2 Nghỉ việc                    | `offboarding-cases` `personnel-notices` `device-return-tasks` `it-admin-handover`                                                                                                                                                                                                                                                   |
| MF-3 Chuyển phòng                 | `department-transfers`                                                                                                                                                                                                                                                                                                              |
| MF-4 Ngân sách                    | `budgets` `budget-cycles` `budget-proposals` `budget-versions` `budget-review-periods` `budget-review-figures` `budget-commitments` `budget-adjustments` `budget-adjustment-requests` `cost-centers`                                                                                                                                |
| MF-5 Thu hồi quyền không dùng     | `ghost-seats` `usage-overview` `usage-imports` `usage-sources` `usage-identities` `return-requests`                                                                                                                                                                                                                                 |
| Kho và thuê bao                   | `applications` `plans` `plan-terms` `vendors` `vendor-dictionary` `functional-groups` `workspaces` `subscriptions` `subscription-lines` `subscription-renewals` `license-lots` `license-keys` `contracts` `stock-summary` `stock-reviews` `stock-idle-tasks` `assignment-expiry` `seat-month-charges` `currencies` `exchange-rates` |
| Hỗ trợ có demo                    | `department-software-list` `department-software-proposals` `saas-issues` `device-stop-requests`                                                                                                                                                                                                                                     |
| Máy và thu thập usage             | `devices` `device-credentials` `device-enrollments` `device-session` `my-devices` `ai-usage` `ai-tool-status` `collector-allowlist` `monitoring-notices` `intake-rejections`                                                                                                                                                        |
| AI                                | `ai-assist`                                                                                                                                                                                                                                                                                                                         |
| Nền: tài khoản, tổ chức, cấu hình | `auth` `me` `profile` `app-users` `employees` `employee-imports` `departments` `it-admins` `role-rights` `super-admin-watch` `long-leaves` `notifications` `documents` `dashboards` `reports` `audit` `policies` `operating-parameters` `onboarding` `seat-baseline` `seat-baseline-imports` `import-templates` `health`            |
| Luồng phụ                         | `out-of-process-cases` `vendor-account-discrepancies` `invoice-discrepancies`                                                                                                                                                                                                                                                       |

_Đề xuất phần mềm chỉ Trưởng phòng gửi_: mã đã đúng (`POST /department-software-proposals` chỉ `MANAGER`; IT Admin nhận hoặc từ chối). Không sửa quyền.

### D2. Dọn

| Mã      | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BL-#103 | `redis-client.factory.ts`: đóng **chủ động** thì không ghi cảnh báo `Redis connection … lost`; mất kết nối thật vẫn cảnh báo đúng một lần. Đóng chủ động = process gọi `quit` / `disconnect` khi tắt                                                                                                                                                                                                                                                                                                                                                                                                               |
| BL-#130 | `policies/initial/`: chép lại từ `Docs/Decisions/Bộ chính sách khởi tạo.md` bản hiện hành. Đã thấy lệch ở **bảy** tệp: `pol-gen`, `pol-mf1`, `pol-mf2`, `pol-mf3`, `pol-mf5`, `pol-saas`, `pol-usage` (`GH-2`, _Dùng lâu dài_, `K1` 1–9 tháng, ân hạn điều chuyển, ân hạn thu hồi 7 ngày, case B). `policies/checklist/system-guards.policy.ts` `1.2-02` bỏ `GH-2` và case B. Giữ 14 ngày ân hạn của seat mới. Comment còn nói case B (`git grep "case B" -- src`) sửa cùng lượt. Bỏ bước `1.3`: mục D4. Văn bản mới chỉ vào hệ thống cài mới; bản đang chạy giữ phiên bản chính sách đã xuất bản |
| BL-#146 | Mô tả `from/to` chép 4 nơi ⟹ một hằng dùng chung; sửa JSDoc `MAX_RANGE_DAYS`; `parameter-definitions.policy.spec.ts` tách bớt để không sát trần 400 dòng                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| BL-#104 | Chỉ làm: `form-template` khai thêm 404 `COST_CENTER_NOT_FOUND`; thêm test ca biên mã dòng BM-10 (`cp-`, khoảng trắng, `BM10-`), ngưỡng tiêu đề BM-12, nhánh mọi tra cứu phòng lỗi. Mục đổi hành vi (Finance tráo mã hai dòng cùng số tiền) **không** làm ở đây: giữ backlog, hỏi Owner                                                                                                                                                                                                                                                                                                                             |
| NEW-05  | Xóa `FLOWS-V4-REPORT.md`; `docs/guides/quy-trinh-code-ai.md` ghi đúng vai hiện nay: Neon, Bảo code; điều phối viết SPEC / PLAN / prompt và review                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| BL-#55  | **Đóng, không có việc code.** Đã kiểm trên mã: `ROLE_RIGHT` đang dùng (Đợt 3b); `COLLECTOR_UNLISTED` còn được ghi; `SBF-09` là luồng báo lỗi đang chạy; `SBF-11` chỉ còn loại điều chỉnh cũ giữ để đọc lịch sử, ghi mới bị từ chối (`BudgetAdjustmentKindRetiredError`); cột tài khoản máy trong tệp hiện trạng ghế đã bị bỏ qua (`seat-baseline-import.types.ts`); không còn tóm tắt tháng                                                                                                                                                                                                                        |
| NEW-04  | Múi giờ viết cứng nằm trong migration đã merge, không được sửa (`DB-15`) ⟹ đóng phần này. Danh sách quan hệ Prisma chéo module đã bị gate đóng băng ⟹ để lượt review toàn hệ thống                                                                                                                                                                                                                                                                                                                                                                                                                                 |

### D3. Swagger của `departmentSoftwareProposalAccept` (`D23-5`)

Không đổi route, thân, hành vi. Thêm hai ví dụ có tên trong `requestBody.content`: `CATALOG` (thân rỗng `{}`) và `NEW_APPLICATION` (đủ `applicationId`, `planId`, `review`). Mô tả thêm một câu: gửi thiếu với `NEW_APPLICATION` ⟹ 422 `VALIDATION_ERROR`.

### D4. Bỏ bước chính sách `1.3` (`D23-4`)

- `DECISION_STEP_CODES` còn sáu mã; chú thích _seven decision steps_ sửa thành _six_ ở mọi nơi.
- `initial/pol-saas.types.ts`: `steps: []`; bỏ `1.3` khỏi mục _Tham chiếu_. `POL-SAAS` vẫn còn để đọc.
- `system-guards.policy.ts`: bỏ `1.3-01`, `1.3-02`. Chỉ `1.3-01` dùng `uncheckedWhenOneStep` ⟹ bỏ luôn trường này và `ChecklistContext.oneStep` cùng chỗ truyền, nếu `git grep` không còn nơi dùng khác.
- `src/cli/seed/steps/checklist-kit.ts`: bỏ nhánh riêng cho `1.3`.
- **Không migration.** CHECK `decision_checklists_step_check` vẫn liệt kê `1.3`: bản ghi cũ, nếu có, vẫn đọc được. Hệ thống đã cài giữ nguyên `POL-SAAS` đã xuất bản (bộ bước cố định theo phiên bản) cho tới khi cài lại dữ liệu. Đọc chính sách không so mã bước với `DECISION_STEP_CODES` nên không lỗi.
- Đã đếm trên VPS 23/12: 0 bản ghi `decision_checklists` của bước `1.3`.
- Làm sau khi `Docs/Decisions/Bộ chính sách khởi tạo.md` đã bỏ bước này (điều phối sửa).

## 8. Ví dụ nghiệp vụ (VD) và đột biến (MUT)

| Mã     | Cho                                                                                                                                                    | Khi                                                                               | Thì                                                                                                                            | Test                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| VD-1   | Tác vụ cấp `K4` đang làm, kho có khóa trống                                                                                                            | `key-completion` kèm khóa và 1 tệp                                                | 200; khóa `ASSIGNED`; dữ liệu như route cũ                                                                                     | integration                            |
| VD-2   | Tác vụ cấp `K4` đang làm                                                                                                                               | `seat-completion` kèm 1 tệp                                                       | 422 `COMPLETION_ROUTE_MISMATCH`, `expected = key-completion`; không ghi gì, tệp chưa bị gắn                                    | integration                            |
| VD-3   | Tác vụ `EXTEND` của gói `K2`                                                                                                                           | `seat-completion`; rồi `extension-completion`                                     | Lần đầu 422, `expected = extension-completion`; lần sau 200 và quyền kế tiếp được ghi                                          | integration                            |
| VD-4   | Tác vụ cấp `K1`                                                                                                                                        | `personal-completion` thiếu `k1Checklist`                                         | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-5   | Đổi gói tại chỗ `K2`                                                                                                                                   | `seat-completion`                                                                 | 200; quyền cũ đóng, quyền mới mở như trước                                                                                     | integration                            |
| VD-6   | Tác vụ thu hồi `K2`                                                                                                                                    | `seat-revocation` `ALREADY_GONE`                                                  | 200; quyền hết hôm nay                                                                                                         | integration                            |
| VD-7   | Tác vụ thu hồi `K1`, người nghỉ việc                                                                                                                   | `personal-revocation` đủ checklist, `UNTIL_PAID_END` tới 31/01                    | 200; quyền hết 31/01                                                                                                           | integration                            |
| VD-8   | Tác vụ thu hồi `K4` còn giữ khóa                                                                                                                       | `key-revocation` thiếu `keyDisposition`                                           | 422 `REVOCATION.KEY_DISPOSITION_REQUIRED`                                                                                      | integration                            |
| VD-9   | Tác vụ **thu hồi**                                                                                                                                     | Gọi `seat-completion`                                                             | 409 mã cũ `IS_REVOCATION`, không phải mã mới                                                                                   | http                                   |
| VD-10  | IT Admin không phụ trách phòng, gọi **sai** kiểu                                                                                                       | `key-completion` cho tác vụ `K2`                                                  | 403 `NOT_IN_CHARGE`; không lộ kiểu cấp                                                                                         | integration                            |
| VD-11  | Request đã duyệt mua                                                                                                                                   | `purchase-invoices/request`                                                       | 201; hóa đơn gắn Request như trước                                                                                             | integration                            |
| VD-12  | Thuê bao có hai dòng                                                                                                                                   | `purchase-invoices/subscription` gửi cả `seatPurchaseId` và `subscriptionLineIds` | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-13  | Cùng dữ liệu                                                                                                                                           | `subscription/preview` rồi `subscription`                                         | Cùng số tiền, cùng nhãn, cùng cờ                                                                                               | integration                            |
| VD-14  | Gói Canva `K2`, chưa có thuê bao                                                                                                                       | `POST /subscriptions` một dòng, 625.000 đ, 3 ghế                                  | 201 hiệu lực; dòng 3 ghế, giá tháng 625.000; workspace tự tạo như trước                                                        | integration                            |
| VD-14b | Như VD-14                                                                                                                                              | Một dòng không gửi giá; một dòng giá 0; một dòng không gửi số ghế                 | Cả ba 201 nháp; `missing` lần lượt `UNIT_PRICE`, `UNIT_PRICE`, `QUANTITY`; giá lưu trống ở hai ca đầu; không ca nào tạo sổ ghế | integration                            |
| VD-14c | Như VD-14                                                                                                                                              | Một dòng `minimumSeats` 5, 8 ghế                                                  | Thuê bao và dòng cùng lưu tối thiểu 5                                                                                          | integration                            |
| VD-14d | Hai gói cùng bậc                                                                                                                                       | Hai dòng, dòng thứ hai không gửi giá                                              | 422 `SUBSCRIPTION.STILL_DRAFT`; không ghi                                                                                      | integration                            |
| VD-15  | Hai IT Admin cùng khai Canva vào một workspace                                                                                                         | Hai lệnh song song                                                                | Một 201, một 409 trùng gói; chỉ một thuê bao                                                                                   | integration                            |
| VD-15b | Gói `K2` của ứng dụng chưa khai nhà cung cấp (không có workspace)                                                                                      | Hai lệnh khai song song                                                           | Cùng kết quả như khai một gói hôm nay (C1a chụp lại trước khi xóa)                                                             | integration                            |
| VD-16  | Gói `K1`; gói `K4`                                                                                                                                     | `POST /subscriptions` một dòng                                                    | Cả hai 422 `SUBSCRIPTION.LINE_PLAN_NOT_K2`; không ghi                                                                          | integration                            |
| VD-17  | Thuê bao ở workspace A                                                                                                                                 | `workspace-change` sang B cùng hãng; sang B đã có gói đó                          | 200 chuyển; ca sau 409, vẫn ở A                                                                                                | integration                            |
| VD-18  | `PATCH /subscriptions/{id}`                                                                                                                            | Gửi `workspaceId` hoặc `purchasedQuantity`                                        | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-19  | Kỳ không còn ai cần ghế                                                                                                                                | `cancellations`, `AS_DECIDED`, đủ hai xác nhận                                    | 201; hồ sơ `CANCEL`, không có kỳ mới                                                                                           | integration                            |
| VD-20  | Như trên                                                                                                                                               | `cancellations` với `adminsTransferred: false`                                    | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-21  | Kỳ đang chạy                                                                                                                                           | `POST /subscription-renewals` mọi dòng 0 ghế                                      | 422, thông điệp chỉ sang route hủy; không ghi                                                                                  | http                                   |
| VD-22  | Sáu route cũ: `complete`, `revocation-completion`, `POST /purchase-invoices`, `preview`, `renewals/{id}/outcome` và `planId` của `POST /subscriptions` | Gọi                                                                               | Năm route đầu 404; `planId` ⟹ 422                                                                                              | http                                   |
| VD-23  | Process tắt bình thường; Redis chết giữa chừng                                                                                                         | —                                                                                 | Không cảnh báo; một cảnh báo `lost`                                                                                            | unit                                   |
| VD-24  | `openapi.json`                                                                                                                                         | —                                                                                 | Mọi tag thuộc đúng một nhóm; ba tag _Luồng phụ_ đúng nhóm                                                                      | http                                   |
| VD-25  | Seed đầy đủ trên DB trống, rồi chạy lại                                                                                                                | —                                                                                 | Lượt đầu đủ như trước; lượt hai không đổi gì                                                                                   | nightly `seed-rerun`, không sửa số đếm |
| VD-26 | Cài mới trên DB trống | `GET /policies/POL-SAAS`; `GET /policies/POL-SAAS/steps/1.3` | 200, `steps` rỗng; 404 | integration |
| VD-27 | DB đã có `POL-SAAS` phiên bản cũ còn bước `1.3` | `GET /policies/POL-SAAS`; quyết ở bước `1.2`, `1.7` | 200, vẫn hiện bước cũ; quyết bình thường | integration |
| VD-28 | `openapi.json` | — | `departmentSoftwareProposalAccept` có hai ví dụ; ví dụ `NEW_APPLICATION` qua được schema | http |

| Mã     | Đột biến                                                        | Test phải bắt            |
| ------ | --------------------------------------------------------------- | ------------------------ |
| MUT-1  | Bỏ kiểm sai kiểu cấp ở `ProvisioningService`                    | VD-2, VD-3               |
| MUT-2  | Đưa kiểm sai kiểu lên trước kiểm người phụ trách                | VD-10                    |
| MUT-3  | Kiểm sai kiểu sau khi gắn tệp và nuốt lỗi                       | VD-2                     |
| MUT-4  | `seat-revocation` luôn ghi `ACCOUNT_REMOVED`                    | VD-6 (kiểm giá trị lưu)  |
| MUT-5  | Route hóa đơn thuê bao bỏ `subscriptionLineIds` khi dựng `link` | VD-13 (kiểm dòng đã lưu) |
| MUT-6  | Khai một dòng không khóa workspace                              | VD-15                    |
| MUT-6b | Một dòng khóa gói `FOR SHARE`                                   | VD-15b                   |
| MUT-6c | Một dòng giá 0 lưu là 0                                         | VD-14b                   |
| MUT-6d | Không chép `minimumSeats` lên thuê bao                          | VD-14c                   |
| MUT-7  | Route hủy gửi `choice: 'REDUCE'`                                | VD-19                    |
| MUT-8  | `workspace-change` bỏ kiểm trùng gói                            | VD-17                    |
| MUT-9 | Đọc chính sách từ chối mã bước lạ | VD-27 |

## 9. Điều kiện giao và phối hợp

| Lát | Bắt đầu khi                                | Vì sao                                    |
| --- | ------------------------------------------ | ----------------------------------------- |
| B   | Seed R1 đã vào `dev`                       | Chỉ chạm hóa đơn và hai bước seed hóa đơn |
| A   | Nhánh Bảo đã vào `dev`                     | Cùng sửa `provisioning-grant*.service.ts` |
| C   | Nhánh Bảo và lát A đã vào nhánh gộp    | Cùng sửa thuê bao, gia hạn                |
| D1  | A, B, C đã vào nhánh gộp                   | Bảng tag và OpenAPI phải là bản cuối      |
| D2  | Docs `QĐ-149` đã merge; làm song song được | Không chạm tệp của A, B, C                |

- Mọi lát merge vào **`int/d6`**, không vào `dev` lẻ: một nửa API mới trên VPS làm FE hỏng.
- `int/d6` vào `dev` rồi `main` **cùng lúc** nhánh FE đã đổi. Danh sách màn FE: [FE-HANDOFF.md](FE-HANDOFF.md).
- **Mốc báo Owner:** hết 27/12 mà lát nào chưa đạt review, hoặc FE chưa đổi xong màn nào ⟹ điều phối báo ngay kèm phần còn thiếu; không tự dời (`D23-3`). Thứ tự ưu tiên khi phải chọn: B, A, D1, C, D2–D4.
- Trước khi giao: chạy lại các lệnh tra ở PLAN mục 0 trên `dev` mới, sửa SPEC chỗ lệch, rồi chạy EGM theo `AGENTS.md` §4.

## 10. Câu còn mở cho Owner

Bốn câu của bản 0.3 đã chốt (`D23-2` → `D23-5`). Còn một việc ngoài mã: **ai bên FE nhận [FE-HANDOFF.md](FE-HANDOFF.md) và hẹn ngày xong**. Lát A, B, C xóa API cũ, nên không có FE thì `int/d6` không được vào `dev`.
