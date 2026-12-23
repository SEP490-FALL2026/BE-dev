# SPEC Đợt 6 — tách API gộp, chia nhóm Swagger, dọn phần còn lại

- **Bản:** 0.1 (23/12/2026). **Trạng thái: bản thiết kế, CHƯA chạy EGM, chưa giao code** (Owner 22/12: chat này chỉ thiết kế).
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

## 3. Phạm vi

**Làm:** lát A (cấp và thu hồi), B (hóa đơn), C (thuê bao, gia hạn), D (Swagger, dọn).

**Không làm, có lý do:**

| Mục                                                       | Lý do                                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `outOfProcessCaseClose`                                   | Thuộc _Luồng phụ_, FE không dùng, không demo                                                                             |
| `personnelNoticeRecord`                                   | Một việc duy nhất (ghi nhận tờ trình); loại tờ trình nằm trên bản ghi, thân không có ô chọn loại                         |
| `saasIssueTransition`                                     | Một việc duy nhất (chuyển trạng thái phiếu); tách theo từng trạng thái đích làm thêm nhiều route mà ô gần như giữ nguyên |
| `purchaseInvoiceResubmit`, `purchaseInvoiceReadingCreate` | Nộp lại không cho chọn liên kết; đọc hóa đơn AI chỉ có một việc, `kind` là đích của việc đó                              |
| `pricingModel` ở `planCreate`, `planUpdate`               | Giá trị sai đã bị từ chối; bỏ cột cần migration. Giữ                                                                     |
| Tên tag và `operationId` ngoài các route trong SPEC       | FE sinh thư mục client theo tag ⟹ đổi tên tag làm vỡ mọi `import`                                                        |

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

`ProvisioningService.complete` và `RevocationCompletionService.complete` nhận thêm `expected` (kiểu route đang gọi) để làm bước 3; controller thu hồi tự điền `completion` tương ứng (`RENEWAL_CANCELLED`, `outcome`, `KEY_DEACTIVATED`, `OFF_SYSTEM_REVOKED`). Không tạo service mới cho từng route. Route cấp đặt ở **controller mới** trong nhóm `tasks/` (tệp hiện tại 458 dòng, trần 500); route thu hồi ở `revocation-completion/revocation-tasks.controller.ts`.

Đọc kiểu cấp ở bước 3 phải là lệnh đọc không khóa. Nếu cần khóa thêm hoặc đổi thứ tự khóa ⟹ GAP, dừng.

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

Controller dựng `link` rồi gọi `preview` / `submit` hiện có; service, luật tiền và mã lỗi không đổi. Gửi cả `seatPurchaseId` và `subscriptionLineIds` ⟹ 422 `VALIDATION_ERROR` như hiện nay. Route tĩnh phải đứng trước route `:id` để `POST /purchase-invoices/request/…` không bị hiểu là một `id`.

## 6. Lát C — thuê bao và gia hạn

### C1. `POST /subscriptions`: chỉ còn một hình

Hôm nay nhận **một** `planId` **hoặc** `lines[]`, và nhận `kind: PERPETUAL` chỉ để từ chối. Đổi:

- `lines[]` **bắt buộc**, 1 phần tử trở lên (trần 20 vẫn trả `SUBSCRIPTION.LINES_LIMIT`).
- **Bỏ** `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice` ở cấp ngoài. Ô khác giữ.
- Xóa nhánh khai một gói trong `SubscriptionService` và lỗi `SubscriptionLinesXorPlanError`. Mã `SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT` gỡ khỏi route này nếu không còn nơi nào khác trả.
- Gói không phải `K2` ⟹ mã sẵn có của nhánh nhiều dòng (`SubscriptionLinePlanNotK2Error`).
- Thuê bao **một dòng** phải cho **cùng kết quả lưu** như khai một gói trước đây: trạng thái nháp / hiệu lực, dòng, sổ ghế, giá tháng và giá theo chu kỳ, người phụ trách, workspace tự tạo, audit. Khác ở điểm nào ⟹ GAP, dừng (vùng tiền).
- Vẫn khai được bản nháp một dòng: giá `0` hoặc thiếu ngày ⟹ nháp như nhánh nhiều dòng đang làm.

### C2. `PATCH /subscriptions/{id}`: chỉ điều khoản

- **Bỏ** `purchasedQuantity`, `quantityChangeReason`, `isPrimaryForPlan` (hôm nay gửi là bị từ chối) và `workspaceId`. Gỡ `assertUpdateWritesNoRetiredField`, `assertVersionForQuantityChange` nếu hết nơi dùng.
- **Mới:** `POST /subscriptions/{id}/workspace-change`, `operationId` `subscriptionWorkspaceChange`, vai `IT_ADMIN`, thân `workspaceId` + `expectedUpdatedAt?`. Gọi `SubscriptionChangeService.update` với riêng `workspaceId`; cùng mã lỗi, cùng `message` `SUBSCRIPTION.UPDATED`.
- `expectedUpdatedAt` giữ tùy chọn.

### C3. Gia hạn: tách tiếp tục và hủy

| Route                                                                    | Thân                                                                                                                                                   |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /subscription-renewals` (giữ tên)                                  | như cũ, **bỏ** `closure`; `choice` chỉ `RENEW`, `REDUCE`, `INCREASE`; `lines` mà mọi số bằng 0 ⟹ 422 `VALIDATION_ERROR`, thông điệp chỉ sang route hủy |
| `POST /subscription-renewals/cancellations`, `subscriptionRenewalCancel` | `subscriptionId`, `outcome`, `closure` (`dataExported`, `adminsTransferred`), `outcomeNote?`, `note?`, `evidenceDocumentIds?`, `nextPeriod?`           |

- `closure` bắt buộc cả hai `true` khi `outcome = AS_DECIDED`; `nextPeriod` cần khi hãng từ chối hoặc làm khác (luật hiện tại, `RenewalRecordService`).
- Route hủy gọi `RenewalRecordService.record` với `choice: 'CANCEL'`.

### C4. Xóa `POST /subscription-renewals/{id}/outcome`

Route chỉ nhận hồ sơ đang ở trạng thái `DECIDED`. Mã hiện tại không còn để lại hồ sơ như vậy: `RenewalRecordService` và lượt tự gia hạn đều ghi quyết định và kết quả trong cùng một giao dịch. Xóa route, DTO và phần chỉ nó dùng. **Giữ** `RenewalOutcomeService` (hai nơi trên đang gọi) và các giá trị enum đã lưu.

**Điều kiện trước khi giao C4:** điều phối đếm trên VPS (chỉ đọc) số `subscription_renewals` ở `PROPOSED`, `DECIDED`. Khác 0 ⟹ hỏi Owner, không xóa.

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

| Mã      | Việc                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BL-#103 | `redis-client.factory.ts`: đóng **chủ động** thì không ghi cảnh báo `Redis connection … lost`; mất kết nối thật vẫn cảnh báo đúng một lần. Đóng chủ động = process gọi `quit` / `disconnect` khi tắt                                                                                                                                                                                         |
| BL-#130 | `policies/initial/pol-gen`, `pol-mf1`, `pol-mf3`, `pol-mf5`, `pol-usage`: chép lại các quy định trái luật hiện hành theo `Docs/Decisions/Bộ chính sách khởi tạo.md` **bản sau khi đồng bộ `QĐ-149`**: bỏ `GH-2`, _Dùng lâu dài_, `K1` 1–9 tháng, ân hạn điều chuyển, ân hạn thu hồi 7 ngày. `policies/checklist/system-guards.policy.ts` `1.2-02` bỏ `GH-2`. Giữ 14 ngày ân hạn của seat mới |
| BL-#146 | Mô tả `from/to` chép 4 nơi ⟹ một hằng dùng chung; sửa JSDoc `MAX_RANGE_DAYS`; `parameter-definitions.policy.spec.ts` tách bớt để không sát trần 400 dòng                                                                                                                                                                                                                                     |
| BL-#104 | Chỉ làm: `form-template` khai thêm 404 `COST_CENTER_NOT_FOUND`; thêm test ca biên mã dòng BM-10 (`cp-`, khoảng trắng, `BM10-`), ngưỡng tiêu đề BM-12, nhánh mọi tra cứu phòng lỗi. Mục đổi hành vi (Finance tráo mã hai dòng cùng số tiền) **không** làm ở đây: giữ backlog, hỏi Owner                                                                                                       |
| NEW-05  | Xóa `FLOWS-V4-REPORT.md`; `docs/guides/quy-trinh-code-ai.md` ghi đúng vai hiện nay: Neon, Bảo code; điều phối viết SPEC / PLAN / prompt và review                                                                                                                                                                                                                                            |
| BL-#55  | Đã kiểm: `ROLE_RIGHT` là tính năng đang dùng (Đợt 3b), `COLLECTOR_UNLISTED` còn được ghi (`vendor-account-intake.service.ts`). Còn ba mục **chưa đối chiếu**: phần cũ của `SBF-09`, `SBF-11`, cột `QĐ-116z`. Điều phối kiểm ở lượt soát trước khi giao; còn mã chết thì thêm vào lát D, hết thì đóng                                                                                         |
| NEW-04  | Múi giờ viết cứng nằm trong migration đã merge, không được sửa (`DB-15`) ⟹ đóng phần này. Danh sách quan hệ Prisma chéo module đã bị gate đóng băng ⟹ để lượt review toàn hệ thống                                                                                                                                                                                                           |

## 8. Ví dụ nghiệp vụ (VD) và đột biến (MUT)

| Mã    | Cho                                                                                                                                                    | Khi                                                                               | Thì                                                                                         | Test                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| VD-1  | Tác vụ cấp `K4` đang làm, kho có khóa trống                                                                                                            | `key-completion` kèm khóa và 1 tệp                                                | 200; khóa `ASSIGNED`; dữ liệu như route cũ                                                  | integration                            |
| VD-2  | Tác vụ cấp `K4` đang làm                                                                                                                               | `seat-completion` kèm 1 tệp                                                       | 422 `COMPLETION_ROUTE_MISMATCH`, `expected = key-completion`; không ghi gì, tệp chưa bị gắn | integration                            |
| VD-3  | Tác vụ `EXTEND` của gói `K2`                                                                                                                           | `seat-completion`; rồi `extension-completion`                                     | Lần đầu 422, `expected = extension-completion`; lần sau 200 và quyền kế tiếp được ghi       | integration                            |
| VD-4  | Tác vụ cấp `K1`                                                                                                                                        | `personal-completion` thiếu `k1Checklist`                                         | 422 `VALIDATION_ERROR`                                                                      | http                                   |
| VD-5  | Đổi gói tại chỗ `K2`                                                                                                                                   | `seat-completion`                                                                 | 200; quyền cũ đóng, quyền mới mở như trước                                                  | integration                            |
| VD-6  | Tác vụ thu hồi `K2`                                                                                                                                    | `seat-revocation` `ALREADY_GONE`                                                  | 200; quyền hết hôm nay                                                                      | integration                            |
| VD-7  | Tác vụ thu hồi `K1`, người nghỉ việc                                                                                                                   | `personal-revocation` đủ checklist, `UNTIL_PAID_END` tới 31/01                    | 200; quyền hết 31/01                                                                        | integration                            |
| VD-8  | Tác vụ thu hồi `K4` còn giữ khóa                                                                                                                       | `key-revocation` thiếu `keyDisposition`                                           | 422 `REVOCATION.KEY_DISPOSITION_REQUIRED`                                                   | integration                            |
| VD-9  | Tác vụ **thu hồi**                                                                                                                                     | Gọi `seat-completion`                                                             | 409 mã cũ `IS_REVOCATION`, không phải mã mới                                                | http                                   |
| VD-10 | IT Admin không phụ trách phòng, gọi **sai** kiểu                                                                                                       | `key-completion` cho tác vụ `K2`                                                  | 403 `NOT_IN_CHARGE`; không lộ kiểu cấp                                                      | integration                            |
| VD-11 | Request đã duyệt mua                                                                                                                                   | `purchase-invoices/request`                                                       | 201; hóa đơn gắn Request như trước                                                          | integration                            |
| VD-12 | Thuê bao có hai dòng                                                                                                                                   | `purchase-invoices/subscription` gửi cả `seatPurchaseId` và `subscriptionLineIds` | 422 `VALIDATION_ERROR`                                                                      | http                                   |
| VD-13 | Cùng dữ liệu                                                                                                                                           | `subscription/preview` rồi `subscription`                                         | Cùng số tiền, cùng nhãn, cùng cờ                                                            | integration                            |
| VD-14 | Gói Canva `K2`, chưa có thuê bao                                                                                                                       | `POST /subscriptions` một dòng, 625.000 đ, 3 ghế                                  | 201 hiệu lực; dòng 3 ghế, giá tháng 625.000; workspace tự tạo như trước                     | integration                            |
| VD-15 | Hai IT Admin cùng khai Canva vào một workspace                                                                                                         | Hai lệnh song song                                                                | Một 201, một 409 trùng gói; chỉ một thuê bao                                                | integration                            |
| VD-16 | Gói `K1`                                                                                                                                               | `POST /subscriptions` một dòng                                                    | Lỗi _dòng không phải K2_; không ghi                                                         | integration                            |
| VD-17 | Thuê bao ở workspace A                                                                                                                                 | `workspace-change` sang B cùng hãng; sang B đã có gói đó                          | 200 chuyển; ca sau 409, vẫn ở A                                                             | integration                            |
| VD-18 | `PATCH /subscriptions/{id}`                                                                                                                            | Gửi `workspaceId` hoặc `purchasedQuantity`                                        | 422 `VALIDATION_ERROR`                                                                      | http                                   |
| VD-19 | Kỳ không còn ai cần ghế                                                                                                                                | `cancellations`, `AS_DECIDED`, đủ hai xác nhận                                    | 201; hồ sơ `CANCEL`, không có kỳ mới                                                        | integration                            |
| VD-20 | Như trên                                                                                                                                               | `cancellations` với `adminsTransferred: false`                                    | 422 `VALIDATION_ERROR`                                                                      | http                                   |
| VD-21 | Kỳ đang chạy                                                                                                                                           | `POST /subscription-renewals` mọi dòng 0 ghế                                      | 422, thông điệp chỉ sang route hủy; không ghi                                               | http                                   |
| VD-22 | Sáu route cũ: `complete`, `revocation-completion`, `POST /purchase-invoices`, `preview`, `renewals/{id}/outcome` và `planId` của `POST /subscriptions` | Gọi                                                                               | Năm route đầu 404; `planId` ⟹ 422                                                           | http                                   |
| VD-23 | Process tắt bình thường; Redis chết giữa chừng                                                                                                         | —                                                                                 | Không cảnh báo; một cảnh báo `lost`                                                         | unit                                   |
| VD-24 | `openapi.json`                                                                                                                                         | —                                                                                 | Mọi tag thuộc đúng một nhóm; ba tag _Luồng phụ_ đúng nhóm                                   | http                                   |
| VD-25 | Seed đầy đủ trên DB trống, rồi chạy lại                                                                                                                | —                                                                                 | Lượt đầu đủ như trước; lượt hai không đổi gì                                                | nightly `seed-rerun`, không sửa số đếm |

| Mã    | Đột biến                                                        | Test phải bắt            |
| ----- | --------------------------------------------------------------- | ------------------------ |
| MUT-1 | Bỏ kiểm sai kiểu cấp ở `ProvisioningService`                    | VD-2, VD-3               |
| MUT-2 | Đưa kiểm sai kiểu lên trước kiểm người phụ trách                | VD-10                    |
| MUT-3 | Kiểm sai kiểu sau khi gắn tệp và nuốt lỗi                       | VD-2                     |
| MUT-4 | `seat-revocation` luôn ghi `ACCOUNT_REMOVED`                    | VD-6 (kiểm giá trị lưu)  |
| MUT-5 | Route hóa đơn thuê bao bỏ `subscriptionLineIds` khi dựng `link` | VD-13 (kiểm dòng đã lưu) |
| MUT-6 | Khai một dòng không khóa workspace                              | VD-15                    |
| MUT-7 | Route hủy gửi `choice: 'REDUCE'`                                | VD-19                    |
| MUT-8 | `workspace-change` bỏ kiểm trùng gói                            | VD-17                    |

## 9. Điều kiện giao và phối hợp

| Lát | Bắt đầu khi                                | Vì sao                                    |
| --- | ------------------------------------------ | ----------------------------------------- |
| B   | Seed R1 đã vào `dev`                       | Chỉ chạm hóa đơn và hai bước seed hóa đơn |
| A   | Nhánh Bảo đã vào `dev`                     | Cùng sửa `provisioning-grant*.service.ts` |
| C   | Nhánh Bảo đã vào `dev`; đã đếm VPS (C4)    | Cùng sửa thuê bao, gia hạn                |
| D1  | A, B, C đã vào nhánh gộp                   | Bảng tag và OpenAPI phải là bản cuối      |
| D2  | Docs `QĐ-149` đã merge; làm song song được | Không chạm tệp của A, B, C                |

- Mọi lát merge vào **`int/d6`**, không vào `dev` lẻ: một nửa API mới trên VPS làm FE hỏng.
- `int/d6` vào `dev` rồi `main` **cùng lúc** nhánh FE đã đổi. Danh sách màn FE: [FE-HANDOFF.md](FE-HANDOFF.md).
- **Điểm dừng:** tới hết 27/12 mà lát nào chưa đạt review thì **không** đưa lát đó vào bản demo; báo Owner chọn. Thứ tự ưu tiên: B, A, D1, C, D2.
- Trước khi giao: chạy lại các lệnh tra ở PLAN mục 0 trên `dev` mới, sửa SPEC chỗ lệch, rồi chạy EGM theo `AGENTS.md` §4.

## 10. Câu còn mở cho Owner (hỏi trước khi giao)

1. Ai code từng lát (Neon hay Bảo) và ai bên FE nhận bảng đổi route.
2. Trước demo chỉ còn vài ngày, FE phải sửa 7 chỗ và test lại. Nếu FE không kịp, có chấp nhận dời lát C sau demo không? Khuyến nghị: có, vì lát C đổi nhiều test nhất (khoảng 35 tệp) mà màn hình không khác gì.
