# SPEC — Đợt 6 rút gọn: danh mục audit, lý do đổi tham số, tải chính sách, `KPI-2`, bỏ `K3` ở đầu vào, thông điệp vi/en (29/11/2026, bản 2.2)

> Phần tách route bỏ — thay bằng API description theo từng case (Docs).

> **Bản 2.2 (29/11 đêm — soát cuối 2.1 + trả lời Owner W6A-24, W6A-25):** từng mã ở [§17](#17-đã-áp-soát-cuối-21). Đổi chính: gate danh mục audit dùng **type checker** (`ts.createProgram`, `getResolvedSignature().declaration`), kiểu union literal, tham số chuyển tiếp,
> danh sách miễn `AUDIT_ACTION_NON_WRITERS`, 5 họ động, ~339 action, `resourceTypes` do người nhập, C-AUD có thể M+ (W6A-24, §7.1); FE web + mobile gửi `Accept-Language` cho mọi request (W6A-25, §7.6, §9); route raw `policyDocumentGet` cần mục `BODYLESS_RESPONSES` (§7.3);
> số operation mỗi gói = số hiện có + route gói thêm (§3); `KPI-2` gán sự kiện về bước bằng khóa `(after.requestId, after.stepCreatedAt)` (§7.4); danh sách test M-MSG bổ sung, bỏ luật dừng "vượt danh sách" (§7.6, §10.1); `OQ-W6-20` đã đóng.
>
> **Bản 2.1 (29/11 đêm — kiểm cuối 2.0):** áp 1 điểm Chặn + 6 điểm Cần sửa + các điểm nhỏ, từng mã ở [§16](#16-đã-áp-kiểm-cuối-20). Đổi chính: vùng quét của gate danh mục audit định nghĩa đích danh (§7.1); `itemProperties` phải **sắp xếp**
> (§7.2); `POLICY.NOT_PUBLISHED` là **409** (§7.3, §8.1); C-K3 được xóa đúng hai dòng mã ở `openapi-example-route-codes-catalog.ts` (§7.5); chạy **một nhánh** `feat/redesign-w6l` tuần tự, mỗi gói tự đặt số operation (§3, PLAN §1); `KPI-2` có
> hàm trung vị chung và phụ thuộc mới (§7.4); M-MSG nêu tác động của mã chung/mặc định ngôn ngữ/danh sách test (§7.6); migration dải `20261213…`.
>
> **Bản 2.0 (29/11 tối):** theo hướng mới của Owner, **thay** bản 1.3 (tách 9 operation, bỏ 7 route). Đợt 6 **không đổi route nào**: không route mới thay route cũ, không bỏ
> `purchaseInvoiceSubmit`, `provisioningTaskComplete*`, `personnelNoticeRecord`, `outOfProcessCaseClose`, `saasIssueTransition`, `subscriptionRenewalPropose`, `licenseKeyImport`,
> `planWorkspaceProfileSet`; không dọn thân `planCreate`/`subscriptionCreate`/`PATCH /subscriptions/{id}`. Giữ sáu việc: audit (`GET /audit-actions` + lọc), lý do đổi tham số, tải chính sách,
> `KPI-2`, `K3` ở đầu vào, thông điệp vi/en. Số operation cuối **482** = 479 + 3 route mới. Bản 1.3 và PLAN 1.2 lưu ở `archive/` làm tham chiếu backlog.

- **Trạng thái:** bản 2.2 — Owner đã trả mọi câu (QUESTIONS, bảng _Đợt 6 rút gọn_), kể cả `W6A-24`, `W6A-25`; **không còn câu mở** (`OQ-W6-20` đóng: shape A, thiếu header ⟹ `vi`).
- **Nền đọc code:** `origin/dev` **`1076133c`**, worktree `D:/FPT/FALL2026/Code/w6-spec`. Mọi `file:line` tính từ `src/modules/` nếu không ghi khác; đã mở từng file, không chạy
  test/build/DB.
- **Nguồn (thứ tự thẩm quyền):** (1) sổ QĐ `Docs/Decisions/project-decisions.md`: `QĐ-118b` (giữ `/audit-actions`, lý do tham số, tải chính sách, `KPI-2`), `QĐ-115an`, `QĐ-115ao`, `QĐ-115at`,
  `QĐ-117p`, `QĐ-116ba`, `QĐ-82k`, `QĐ-94m`(9), `QĐ-95a`; (2) `Docs/Research-AI/redesign-2026-11-21/DECISIONS.md` (W5, Phạm vi đợt 6); (3) BRD `FR-3.9`, `FR-5.11`, `FR-8.2`, `FR-8.3`,
  `FR-8.12`; (4) phân tích `O1-config-audit-super-admin.md` §2.2–2.3; (5) code `1076133c`; (6) khuôn `docs/reviews/redesign-w4-2026-11-25/`, handoff
  `docs/reviews/coordinator-2026-11-28/HANDOFF-CHAT.md`.
- **Kế hoạch:** [PLAN.md](PLAN.md) — chạy **một nhánh** `feat/redesign-w6l`, tuần tự G0 → C-PAR → C-AUD → C-POL → C-KPI2 → C-K3 → M-MSG (hai nhóm file rời nhau — A: tham số/audit; B: chính sách/`KPI-2`/`K3` — nên tách làn lại được nếu cần).

## Mục lục

§1 Mục tiêu · §2 Phạm vi · §3 Đối chiếu code · §4 Bảng mục W6-xx · §5 Quy tắc · §6 Kiến trúc · §7 Hành vi đúng · §8 API · §9 FE và API description · §10 Test cũ, seed · §11 Test bắt buộc ·
§12 Câu hỏi Owner · §13 Ranh giới · §14 Tự chốt · §15 Đã áp soát 29/11 · §16 Đã áp kiểm cuối 2.0 · §17 Đã áp soát cuối 2.1.

## 1. Mục tiêu

Làm sáu việc nhỏ, **cộng thêm** (không phá route nào hiện có, trừ hai chỗ ghi ở §8.2: `reason` bắt buộc và `K3` ở đầu vào):

1. `GET /audit-actions` (danh mục hành động + nhãn tiếng Việt) và gate đăng ký action; lọc Audit Trail theo nhiều hành động / tiền tố (`QĐ-115ao`, `QĐ-118b`).
2. Bắt buộc `reason` khi đổi tham số vận hành; lịch sử tham số trả người đổi và lý do (`QĐ-115an`, `FR-8.2`).
3. `GET /policies/{code}/document` tải chính sách Markdown/HTML, chỉ bản đã xuất bản (`QĐ-115at`, `QĐ-117p`).
4. `GET /access-request-timing-summary` — `KPI-2` trung vị (`QĐ-82k`, `QĐ-116ba`, `FR-5.11`).
5. Bỏ `K3` khỏi enum **đầu vào** của API, giữ ở response kèm mô tả "giá trị cũ" (Owner W6A-18, W6A-20).
6. Thông điệp vi/en theo `Accept-Language` cho lỗi và thành công, giữ `code` ổn định (Owner W6A-MSG).

**Không đổi luật nghiệp vụ.** **Thành công** khi: mỗi mục W6-xx có test chứng minh (unit đỏ trước; http/integration chạy thật trên CI GitHub); số operation
`openapi-presentation.http-spec.ts` = **482**; không `operationId` nào mất hoặc đổi path; CI full trên `feat/redesign-w6`: mọi spec mới xanh, spec đỏ còn lại **cũng đỏ trên run `dev` nền** (so
**từng tên test + thông điệp**); `prisma migrate diff` không drift.

## 2. Phạm vi

### 2.1. Trong phạm vi

Bảng §4 (6 mục W6-10, W6-11, W6-12, W6-13, W6-15, W6-16).

### 2.2. Ngoài phạm vi

| Việc                                                                                                                                                                     | Lý do                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Tách/bỏ route: hóa đơn, hoàn tất cấp/thu hồi, thông báo nhân sự, ca ngoài quy trình, phiếu SaaS, gia hạn (tiếp tục ↔ hủy), `licenseKeyImport`, `planWorkspaceProfileSet` | Owner 29/11 tối: không tách route; mô tả từng case ở API description (Docs, §9) |
| Dọn thân `planCreate`/`planUpdate` (bỏ `pricingModel`, object con `k4`), `subscriptionCreate`, `PATCH /subscriptions/{id}`, `expectedUpdatedAt` bắt buộc                 | cùng lý do; chỉ giữ **bỏ `K3` ở đầu vào** (W6-15)                               |
| `GET /ai/invocations`, Báo cáo ngoại lệ đầy đủ, xuất CSV Audit Trail                                                                                                     | `QĐ-118b`(1)–(3)                                                                |
| Gắn `deprecated` cho bất kỳ route nào                                                                                                                                    | không route nào bị thay                                                         |
| Thông điệp vi/en cho mã ngoài phạm vi §7.6                                                                                                                               | nợ đợt 8                                                                        |
| Trừ thời gian chờ ở route từng Request `accessRequestTimingsGet`                                                                                                         | chỉ route tổng hợp (`QĐ-116ba`)                                                 |
| Phân trang lịch sử tham số; chỉ mục `audit_events.action`                                                                                                                | không có QĐ; ghi rủi ro hiệu năng (T-W6-6)                                      |
| Seed hoàn thiện (dữ liệu demo mới)                                                                                                                                       | đợt 8; đợt này chỉ sửa lời gọi seed `ai.steps.ts:21` (§10.3)                    |

### 2.3. Giả định

1. `dev` `1076133c` có đủ đợt 1–4. Gói G0 kiểm lại trên `origin/dev` mới nhất (PLAN cổng 0).
2. FE web là consumer duy nhất của các operation đổi (`PUT /operating-parameters/{key}` thêm `reason`; form gói bỏ `K3`). Mobile không gọi chúng.
3. Migration duy nhất (W6-10) chỉ thêm cột nullable.

## 3. Đối chiếu code

| Việc                       | Hiện trạng (`file:line`)                                                                                                                                                                                                                                                             | Mục   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Lọc audit                  | `action` khớp đúng một giá trị (`audit/audit-event.dto.ts:23`, `audit/audit-filter.repo.ts:22-28`); không có danh mục                                                                                                                                                                | W6-11 |
| Tham số                    | thân chỉ `{ value }` (`operating-parameters/operating-parameters.dto.ts:11`); bảng không có cột lý do (`prisma/models/operating-parameters.prisma:3-13`); `ParameterChangeService.set` (`parameter-change.service.ts:38-70`); lịch sử trần 20 (`operating-parameters.repo.ts:64-73`) | W6-10 |
| Collection lịch sử tham số | `operatingParameterHistory` có mục ngoại lệ `bounded`, `itemProperties: ['from','until','value']` (`test/support/api-collection-registry-exceptions.ts:44-55`); gate so thuộc tính mục (`test/gates/api-collection-contract.gate-spec.ts:479-484`)                                   | W6-10 |
| Tải chính sách             | `policyGet` trả JSON (`policies/reading/policy-reading.controller.ts:66-95`); chưa có route tải                                                                                                                                                                                      | W6-12 |
| `KPI-2`                    | `accessRequestTimingsGet` chỉ từng Request (`requests/timing/request-timings.controller.ts:26-28`); `medianSeconds` (`requests/timing/request-timing.policy.ts:154`) chưa ai gọi                                                                                                     | W6-13 |
| `K3`                       | 11 chỗ `z.enum(['K1','K2','K3',…])` ở 10 DTO (§7.5); `openapi.json` có 26 chỗ `"K3"`                                                                                                                                                                                                 | W6-15 |
| Thông điệp                 | `request-locale.decorator.ts` (`vi`/`en`) đã có; `http-exception.filter.ts:71`, `:81-94`; `success-envelope.interceptor.ts:25-32`                                                                                                                                                    | W6-16 |

**Số đếm:** operation mới **3** (`auditActionList`, `policyDocumentGet`, `accessRequestTimingSummaryGet`); đổi thêm trường/ràng buộc: `auditEventList`, `operatingParameterSet`,
`operatingParameterHistory`, `planCreate`/`planUpdate`/`applicationCreate`/`planList`/`accessRequestAssessmentSave` (bỏ `K3` đầu vào), mọi operation (`messageText`). Không bỏ operation nào.
Tổng 479 + 3 = **482**. **Số theo gói (PLAN §1, một nhánh tuần tự):** nền G0 **479**. Mỗi gói thêm route đặt số ở `test/http/platform/openapi-presentation.http-spec.ts:292` (`expect(operations).toHaveLength(…)`) theo **công thức "số đang có ở dòng đó + số route gói thêm"** (C-AUD +1, C-POL +1, C-KPI2 +1) và thêm dòng lịch sử cùng gói — **không** ghi cứng 480/481/482, để một gói dừng không kéo dây chuyền các gói sau.
Khi cả ba xong: **482** (chuỗi `479 → 480 → 481 → 482`); M-MSG +0. Số khác công thức ⟹ dừng.

## 4. Bảng mục W6-xx

| Mục   | Nội dung                                                                 | Nguồn                                                                      | Cỡ  | Gói (PLAN) | Nhóm file (làn cũ) |
| ----- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | --- | ---------- | ------------------ |
| W6-10 | Lý do bắt buộc khi đổi tham số; lịch sử hiện người đổi + lý do           | `QĐ-115an`, `FR-8.2`                                                       | S   | C-PAR      | A                  |
| W6-11 | `GET /audit-actions`; lọc `action` nhiều giá trị + tiền tố; gate đăng ký | `QĐ-115ao`, `QĐ-118b`; T-W6-17; Owner W6A-17, W6A-24                       | M   | C-AUD      | A                  |
| W6-12 | Tải chính sách Markdown/HTML, chỉ bản đã xuất bản                        | `QĐ-115at`, `QĐ-117p`; T-W6-18                                             | S   | C-POL      | B                  |
| W6-13 | `KPI-2` trung vị tổng hợp                                                | `QĐ-82k`, `QĐ-116ba`, `QĐ-94m`(9), `FR-5.11`; Owner W6A-12, W6A-22, W6A-23 | M   | C-KPI2     | B                  |
| W6-15 | Bỏ `K3` khỏi enum đầu vào của API (response giữ)                         | Owner W6A-18, W6A-20                                                       | S   | C-K3       | B                  |
| W6-16 | Thông điệp vi/en theo `Accept-Language` (phạm vi §7.6)                   | Owner W6A-MSG, W6A-25                                                      | M   | M-MSG      | sau cùng           |

Thứ tự chạy một nhánh: G0 → C-PAR → C-AUD → C-POL → C-KPI2 → C-K3 → M-MSG. (Mã W6-01…W6-09, W6-14 của bản 1.3 — tách route, bỏ route cũ — không còn; W6-15 chỉ còn phần `K3`.)

## 5. Quy tắc

1. **Không đổi path, method, `operationId`** của route đã có; ba route mới tên theo việc (`auditActionList`, `policyDocumentGet`, `accessRequestTimingSummaryGet`), `summary` ≤ 70 ký tự, khác nhau.
2. Thay đổi thân/response của route đã có chỉ là **thêm field** (kèm hai ngoại lệ §8.2). Field mới của response là bắt buộc trong schema response (`strictObject`).
3. Route mới theo `docs/rules/api-contract.md`: Zod strict, mỗi mã một status, `examples` truy vết thật, mô tả không mã nội bộ, 422 `VALIDATION_ERROR` khi có đầu vào, 401/503 response chung.
4. Message thành công mới theo §8.4; route đã có giữ message.

## 6. Kiến trúc

Không cạnh module mới (ngoài thư mục `src/app/messages/` của gốc lắp ráp), không extension point mới, không dependency npm mới. Trần: 500 dòng code/file, **25 file/thư mục** (kể cả spec), 2 cấp thư mục
dưới module (`docs/rules/module-structure.md:61`, `:243`). Đếm trên `1076133c`:

| Capability                                            | Số file | Đặt ở đâu                                                                                                                                                                                          | Ghi chú                                                                                                                                                                                                                   |
| ----------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audit/` (module phẳng)                               | 15      | **nhóm mới `audit/action-catalog/`**: `audit-actions.controller.ts`, `audit-action-catalog.policy.ts` (+spec), dữ liệu danh mục chia theo module (≤ 500 dòng/file)                                 | `audit-http.module.ts` thêm controller; `audit-event.dto.ts`, `audit-filter.repo.ts` (+spec), `audit.controller.ts` sửa tại chỗ. Nhóm ≤ 25 file; vượt ⟹ gộp file dữ liệu lớn hơn (còn ≤ 500 dòng), không thêm cấp thư mục |
| `operating-parameters/` (phẳng)                       | 18      | sửa tại chỗ                                                                                                                                                                                        | `prisma/models/operating-parameters.prisma` + migration                                                                                                                                                                   |
| `policies/reading/`                                   | 5       | handler mới trong `policy-reading.controller.ts` (133); **mới** `policy-document.policy.ts` (+spec) ⟹ 7                                                                                            |                                                                                                                                                                                                                           |
| `requests/timing/`                                    | 6       | handler mới trong `request-timings.controller.ts` (80); **mới** `request-timing-summary.policy.ts` (+spec) ⟹ 8; sửa `request-timing.repo.ts`, `request-timing.service.ts`, `request-timing.dto.ts` | `request-timing.policy.ts` (165) và `request-timing.policy.spec.ts` (230) **không sửa** (hàm thuần mới ở file mới); provider sẵn ở `requests.module.ts:266`, `:406`                                                       |
| 10 DTO có enum `K3`                                   | —       | sửa tại chỗ (§7.5)                                                                                                                                                                                 | `catalog/plan/plan.dto.ts` thêm `plan.dto.spec.ts`                                                                                                                                                                        |
| `src/app/messages/` (mới), `src/infrastructure/http/` | —       | bảng thông điệp + cổng DI; sửa `filters/http-exception.filter.ts`, `interceptors/success-envelope.interceptor.ts` (W6-16)                                                                          | không cạnh module mới                                                                                                                                                                                                     |

- **DI bắt buộc:** không `@Optional()`, không phụ thuộc `?`, không fallback.
- Đăng ký controller: `audit/audit-http.module.ts` (C-AUD). Không sửa `catalog.module.ts`, `policies.module.ts`, `requests-http.module.ts` (handler mới nằm ở controller đã đăng ký).

## 7. Hành vi đúng

Mỗi bảng ca là test **bắt buộc**; mã lỗi khẳng định bằng `toBe`, kết quả bằng `toEqual`.

### 7.1. W6-11 Audit cho Super Admin — T-W6-17, Owner W6A-17 = A

| Route                                 | `operationId`     | Vai           | Vào / ra                                                                                                                                                                                                                                                                        |
| ------------------------------------- | ----------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /audit-actions` (mới)            | `auditActionList` | `SUPER_ADMIN` | query `page`, `pageSize` (≤ 500), `module?` → `{ items: [{ action, label, module, resourceType }], pagination }`, xếp `module, action`; message `AUDIT.ACTIONS_LISTED`                                                                                                          |
| `GET /audit-events` (thêm, không phá) | `auditEventList`  | `SUPER_ADMIN` | `action` nhận **danh sách phân cách dấu phẩy** 1…20 giá trị (một giá trị = như cũ; khuôn `months` ở `subscription-renewal.dto.ts:443-447`); **mới** `actionPrefix` (`^[A-Z][A-Z0-9_]*\.$`, ví dụ `ACCESS_REQUEST.`); gửi cả `action` và `actionPrefix` ⟹ 422 `VALIDATION_ERROR` |

- **Danh mục** (`AUDIT_ACTION_CATALOG: readonly AuditActionEntry[]`, `{ action, label, module, resourceTypes }`) liệt kê **từng giá trị cụ thể** của action mà code ghi. `resourceTypes` có ≥ 1 phần tử, **phần tử đầu là loại chính**: một action có thể ghi trên
  hai loại (ví dụ `ACCESS_REQUEST.STEP_NOT_REQUIRED` ghi trên `ACCESS_REQUEST_STEP` khi có bước, trên `ACCESS_REQUEST` khi không — `requests/step-routing/requester-head-conversion.service.ts:76-78`). Response `auditActionList` trả `resourceType` = loại chính
  (mô tả nói một action còn có thể ghi trên loại khác); gate **không** ép `resourceType`.
- **Số đếm đúng (trên `1076133c`, quét bằng type checker):** khoảng **339** giá trị action cụ thể (kết quả của người soát; gate phải ra đúng số thật khi chạy), cộng **5 họ động**. `grep "action: '<X>.<Y>'"` chỉ ra 124 literal **kể cả spec** và 52 ngoài spec — **không phải** tổng,
  vì phần lớn action **không** đứng ở thuộc tính `action:` mà truyền **theo vị trí** vào hàm dựng sự kiện (ví dụ `catalogAuditEvent(actor, organization.id, 'APPLICATION.RESPONSIBILITY_TRANSFERRED', …)` — `catalog/application-responsibility/application-responsibility.service.ts:64-67`), qua ternary
  (`requests/reassignment/step-reassignment.service.ts:313`; `budgets/year-end/year-end.service.ts:90`), qua **kiểu union literal** (`AUDIT_ACTION[outcome]` — `licensing/machine-account/machine-account.service.ts:72`; `recorded.action` — `requests/spend-approval/spend-decision-recorder.service.ts:73`,
  `requests/withdraw/withdrawal-writer.service.ts:96`, `requests/group-request/group-withdrawal-aftermath.service.ts:69`; `audit.action` — `personnel/it-handover/it-handover-telling.service.ts:66`; tham số `action: 'A' | 'B'` — `requests/reassignment/reassignment-audit.mapper.ts:8`), qua spread
  (`...event` — `licensing/provisioning/revocation-recorder.service.ts:80`) hoặc hằng (`installation/inspect/inspection-facts.policy.ts:36` `COST_CENTER_ACTION`). Hàng trăm chuỗi `X.Y` khác là mã lỗi/khóa message/khóa thông báo ⟹ **cấm quét chuỗi trần** `'X.Y'`.
- **Gate dùng type checker (Owner W6A-24 — không dùng cây cú pháp thuần):** `test/gates/audit-action-catalog.gate-spec.ts` dựng `ts.createProgram` từ `tsconfig.json` của repo (`noEmit`; đặt thời hạn jest đủ lớn) trên `src/modules/**/*.ts` và `src/cli/**/*.ts` (trừ `*.spec.ts`) và đọc **bốn** loại chỗ:
  1. thuộc tính `action:` của một object literal có giá trị là chuỗi literal, ternary của chuỗi literal, template, hoặc biểu thức có **kiểu union của literal chuỗi**;
  2. lời gọi mà `checker.getResolvedSignature(call)?.declaration` là một hàm trong bảng `AUDIT_ACTION_CALLEES` — so **tệp + tên của khai báo**, **không** so tên gọi (nên `this.audit.record(…)` phân giải về `AuditApi.record`, **không** nhầm với `record` của `installation.api.ts`; `transition`, `note`, `changed`, `systemChanged` gọi từ **tệp khác** — 19 lời gọi —
     vẫn được quét). Đối số ở vị trí `action` hợp lệ khi là: (a) chuỗi literal / ternary; (b) biểu thức có **kiểu union của literal chuỗi** — lấy **mọi giá trị** của kiểu; (c) template mà tiền tố trước `${` thuộc `DYNAMIC_ACTION_FAMILIES`; (d) **chuyển tiếp** — chính tham số `action` (hoặc phần tử đầu của bộ ba `groups`) của hàm **có trong bảng** đang chứa lời gọi (kiểm ở nơi gọi hàm đó); (e) phần tử ở vị trí đó của một spread kiểu tuple, theo (a)–(c);
  3. phần tử đầu mỗi bộ ba trong mảng đối số `groups` của `auditAll` (tham số 6);
  4. hằng tên action đã biết: khóa của `CURRENT_INSTALLATION_RECORDS` (ghi qua `record(…)` ở `installation/public/installation.api.ts:74`) và `COST_CENTER_ACTION` (`inspection-facts.policy.ts:36`).

  | Hàm — tệp trong `src/modules/`:dòng khai                                                       | Vị trí tham số `action`                      |
  | ---------------------------------------------------------------------------------------------- | -------------------------------------------- |
  | `catalogAuditEvent` — `catalog/catalog-audit-event.mapper.ts:7`                                | 3                                            |
  | `budgetAuditEvent` — `budgets/budget/budget-facts.service.ts:48`                               | 3                                            |
  | `financeAuditEvent` — `finance/finance-audit-event.mapper.ts:5`                                | 3                                            |
  | `devicesEvent` — `devices/devices-audit-event.mapper.ts:18`                                    | 3                                            |
  | `licensingAuditEvent` — `licensing/licensing-audit-event.mapper.ts:10`                         | 3                                            |
  | `ghostSeatAuditEvent` — `optimization/optimization-audit-event.mapper.ts:12`                   | 3                                            |
  | `organizationAuditEvent` — `organization/organization-audit-event.mapper.ts:5`                 | 3                                            |
  | `personnelAuditEvent` — `personnel/personnel-audit-event.mapper.ts:11`                         | 3                                            |
  | `personnelSystemAuditEvent` — `personnel/personnel-audit-event.mapper.ts:51`                   | 2                                            |
  | `policiesEvent` — `policies/policies-audit-event.mapper.ts:7`                                  | 3                                            |
  | `accessRequestAuditEvent` — `requests/access-request/access-request-audit-event.mapper.ts:5`   | 3                                            |
  | `reassignmentAuditEvent` — `requests/step-routing/step-audit-event.mapper.ts:10`               | 2                                            |
  | `usageAuditEvent` — `usage/usage-audit-event.mapper.ts:5`                                      | 3                                            |
  | `accountAuditEvent` — `identity-access/accounts/app-users/account-administration.policy.ts:41` | 3                                            |
  | `operatorEvent` — `identity-access/recovery/recovery-procedure.policy.ts:73`                   | 4                                            |
  | `importEvent` — `data-import/employee-import/employee-import-audit.mapper.ts:9`                | 3                                            |
  | `importEvent` — `data-import/seat-baseline-import/seat-baseline-import-audit.mapper.ts:9`      | 3                                            |
  | `event` — `ai-assist/queue-summary/queue-summary-audit-event.mapper.ts:49`                     | 4                                            |
  | `recordAudit` — `licensing/device-activation/device-activation.service.ts:227`                 | 2                                            |
  | `recordAudit` — `licensing/device-activation/device-activation-close.service.ts:235`           | 2                                            |
  | `record` — `installation/public/installation.api.ts:74`                                        | 2                                            |
  | `record` — `installation/public/demo-accounts.api.ts:260`                                      | 1                                            |
  | `record` — `operating-parameters/non-working-dates.service.ts:134`                             | 4                                            |
  | `record` — `optimization/usage-rules/threshold/usage-rules-threshold.service.ts:111`           | 4                                            |
  | `record` — `requests/grant/access-request-grant.listener.ts:230`                               | 3                                            |
  | `record` — `requests/group-request/group-grant.service.ts:113`                                 | 3                                            |
  | `event` — `requests/group-request/group-resolution-ending.service.ts:86`                       | 3                                            |
  | `systemEvent` — `requests/cancellation/beneficiary-gone-closing.service.ts:19`                 | 3                                            |
  | `changed` — `personnel/offboarding/offboarding-audit.service.ts:20`                            | 4                                            |
  | `systemChanged` — `personnel/offboarding/offboarding-audit.service.ts:35`                      | 3                                            |
  | `auditChange` — `personnel/transfer/transfer-change-writer.service.ts:265`                     | 3                                            |
  | `transition` — `optimization/ghost-seat/ghost-seat.service.ts:172`                             | 5                                            |
  | `note` — `optimization/ghost-seat/ghost-seat.service.ts:197`                                   | 3                                            |
  | `auditAll` — `catalog/application-responsibility/responsibility-handover.service.ts:105`       | 6 (mảng bộ ba `[action, resourceType, ids]`) |

  Bảng `AUDIT_ACTION_CALLEES` là dữ liệu của gate (khóa: tệp + hàm ⟹ vị trí tham số, đếm từ 1); người thêm hàm dựng sự kiện mới **phải** thêm dòng.

- **`AUDIT_ACTION_NON_WRITERS` — danh sách miễn** (hàm có tham số `action: string` nhưng **không** ghi audit): `firstAfterField` (`audit/audit.repo.ts:40`, `audit/public/audit.api.ts:37`), `ruleFor` (`requests/status/rules/request-status-rules.policy.ts:39`), `needsOf` (`:44`), `act` (`src/cli/seed/steps/budget.steps.ts:47`), … — danh sách đủ do gate liệt kê
  lúc chạy (rule 6 dưới), người code **ghi** từng hàm và lý do, không đoán.
- **Năm họ động** (`DYNAMIC_ACTION_FAMILIES`: `{ prefix, source }`, kèm enum nguồn; giá trị cụ thể phải đủ theo enum): `APP_USER.${event}` (`identity-access/auth/credential-change.service.ts:68`), `PURCHASE_INVOICE.${decision}` (`requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:216`),
  `BUDGET_ADJUSTMENT.${record.state}` (`budgets/adjustment/budget-adjustment-decision.service.ts:102`), `BUDGET_VERSION.${outcome.decision}` (`budgets/version/version-decision-writer.service.ts:63`), `PROVISIONING_TASK.${done.action}` (`licensing/provisioning/provisioning-task-frame.service.ts:106`).
- **Miễn luật (2):** `INSTALLATION.COST_CENTER_CREATED` (`COST_CENTER_ACTION`) chỉ còn ở cài đặt cũ, hiện không có nơi ghi ⟹ mục danh mục đánh dấu `exemptFromWriterCheck`, không đỏ vì "không ai ghi".
- **Danh mục** (`AUDIT_ACTION_CATALOG: readonly AuditActionEntry[]`, `{ action, label, module, resourceTypes }`): `resourceTypes` có ≥ 1 phần tử, **phần tử đầu là loại chính**, và **do người nhập** — gate **không** suy và **không** kiểm `resourceType` (một action có thể ghi trên hai loại, ví dụ `ACCESS_REQUEST.STEP_NOT_REQUIRED` ghi trên `ACCESS_REQUEST_STEP` khi có bước, trên `ACCESS_REQUEST` khi không —
  `requests/step-routing/requester-head-conversion.service.ts:76-78`). Response `auditActionList` trả `resourceType` = loại chính (mô tả nói một action còn có thể ghi trên loại khác).
- **Gate đỏ khi:** (1) action ở một chỗ trong vùng quét chưa có trong danh mục; (2) mục danh mục không còn chỗ nào ghi trong vùng quét **và** không thuộc họ động / `exemptFromWriterCheck`; (3) template mà tiền tố không khai trong `DYNAMIC_ACTION_FAMILIES`; (4) họ động khai mà giá trị cụ thể thiếu so với enum nguồn; (5) đối số ở vị trí `action` của một hàm trong bảng **không** thuộc (a)–(e) (gate không đoán);
  (6) có hàm nhận tham số tên `action: string` ở `src/modules`/`src/cli` mà **không** ở `AUDIT_ACTION_CALLEES` và không ở `AUDIT_ACTION_NON_WRITERS`; (7) một dòng của bảng không còn khớp khai báo. Action ghi từ `src/cli`: `AI_INVOCATION.PURGED` (mapper `ai-assist/invocation/invocation-audit-event.mapper.ts:43`, gọi từ `src/cli/ai-purge`) nằm trong vùng quét qua loại 1. Nhãn tiếng Việt ≤ 120 ký tự (dữ liệu, không phải mô tả OpenAPI).
- **Cỡ:** C-AUD có thể lên **M+** (gate bằng type checker, ~339 mục + nhãn, bảng hàm) — ghi `pkg/c-aud.md`, không tách thêm gói trừ khi "Dừng khi" xảy ra.
- Lọc chạy trong `audit-filter.repo.ts` (`action: { in }` / `startsWith`), phân trang + thứ tự như cũ; không thêm chỉ mục (T-W6-6).

Ca: A `?action=X,Y` ⟹ chỉ X, Y; B `?actionPrefix=ACCESS_REQUEST.` ⟹ mọi `ACCESS_REQUEST.*`, không `ACCESS_REQUEST_TICKET.*`; C 21 giá trị ⟹ 422; D Finance gọi ⟹ 403 `AUTHORIZATION.FORBIDDEN`;
E `GET /audit-actions` trang 1 ⟹ đủ phần tử, `pagination.totalItems` = số mục danh mục; F gate đỏ khi thêm một action chưa đăng ký **qua mapper** (ví dụ `catalogAuditEvent(…, 'X.NEW')`, đột biến) hoặc ở thuộc tính `action:`; **I** gate đỏ khi thêm hàm nhận tham số `action: string` mà không ở `AUDIT_ACTION_CALLEES` hay `AUDIT_ACTION_NON_WRITERS`; **K** lời gọi `transition`/`note`/`changed`/`systemChanged` từ tệp khác được quét (19 lời gọi) và `this.audit.record(…)` không bị nhầm với `record` trong bảng; **L** đối số kiểu union literal (`AUDIT_ACTION[outcome]`) cho ra đủ giá trị, đối số là biến `string` ⟹ đỏ; **M** năm họ động đều khai và đủ giá trị; **J** `ACCESS_REQUEST.STEP_NOT_REQUIRED` có mục với `resourceTypes` `[ACCESS_REQUEST_STEP, ACCESS_REQUEST]`; G gate đỏ khi một template không khai họ; H gate không đỏ vì `AI_INVOCATION.PURGED`
(ghi từ `src/cli`) khi đã đăng ký.

### 7.2. W6-10 Lý do đổi tham số (`operating-parameters`)

- `PUT /operating-parameters/{key}` thân `{ value, reason }`: `reason` `trim` 1…500 **bắt buộc** (thiếu/rỗng ⟹ 422 `VALIDATION_ERROR`); lưu vào cột mới `parameter_values.reason` của dòng mới và vào
  `after.reason` của audit `PARAMETER.CHANGED`. Vai, khóa advisory, luật giá trị không đổi (`parameter-change.service.ts:38-70`).
- `GET /operating-parameters/{key}/history` mỗi dòng thêm `changedByAppUserId: uuid | null` (cột `changed_by` sẵn có) và `reason: string | null` (dòng cũ `null`). Giữ trần 20 (`operating-parameters.repo.ts:64-73`).
- **Registry collection (chặn CI nếu quên):** thêm hai thuộc tính vào mục lịch sử làm gate `api-collection-contract.gate-spec.ts:479-484` đỏ, vì `api-collection-registry-exceptions.ts:54` ghi `itemProperties: ['from','until','value']`. C-PAR được **đúng một sửa** ở dòng này:
  `itemProperties` thành `['changedByAppUserId','from','reason','until','value']` — **sắp xếp theo thứ tự chữ cái**, vì gate đòi danh sách đã sắp xếp (`propertyNames` sắp xếp ở `api-collection-contract.gate-spec.ts:129-130`; kiểm
  `entry.itemProperties.join() !== [...entry.itemProperties].sort().join()` ở `:504-505`) và so `join()` với thuộc tính thật của mục (`:479-484`), nên **không** phụ thuộc thứ tự khai của schema; **không thêm mục** vào `COLLECTION_EXCEPTIONS`/`NESTED_ARRAYS`; căn cứ ghi
  trong commit (hai thuộc tính vô hướng thêm vào, trần 20 và phân loại `bounded` không đổi).
- Migration `20261213000000_w6_parameter_change_reason` (dải `20261213…` của đợt 6; đợt 5 dùng `20261215…`; cả hai sau migration cuối hiện có `20261211000100`): `ALTER TABLE parameter_values ADD COLUMN reason text NULL` + `CHECK (reason IS NULL OR char_length(regexp_replace(reason, '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 500)`; comment SQL đảo; không tên vai DB;
  không down migration.
- Helper test `test/support/operating-parameter-http.ts` (`putOperatingParameter`; G0 tạo gửi `{ value }`, C-PAR thêm `reason`) — mọi lời gọi `PUT` của test/harness đi qua đây hoặc tự gửi `reason`; seed `src/cli/seed/steps/ai.steps.ts:21`
  (+ `ai.steps.spec.ts:29`) thêm `reason` (chỉ đổi thân, không đổi dữ liệu demo).

Ca: A đổi có lý do ⟹ 200, dòng mới có `reason`, audit có `reason`; B không `reason` ⟹ 422, không ghi; C `"  "` ⟹ 422; D lịch sử ⟹ dòng mới có `reason` + `changedByAppUserId`, dòng cũ `reason` `null`; E Finance đổi khóa
của Finance có lý do ⟹ 200 (vai như cũ); F CHECK chặn `'  '` bằng SQL thô; G gate collection (`api-collection-contract.gate-spec.ts`) xanh với đúng một sửa registry.

### 7.3. W6-12 Tải chính sách (`policies/reading`) — T-W6-18

`GET /policies/{code}/document` · `policyDocumentGet` · `@AuthenticatedOnly()` · `@RawResponse()` · query `version?` (như `policyGet`), `format` ∈ {`markdown`, `html`} (mặc định `markdown`). Đọc qua
`PolicyReadingQueryService.detail` — **chỉ bản đã xuất bản** (`QĐ-117p`; không có đường đọc nháp). Trả `text/markdown; charset=utf-8` hoặc `text/html; charset=utf-8`, `Content-Disposition: attachment;
filename="<code>-v<versionNumber>.md|html"`. Renderer thuần `policy-document.policy.ts`: tiêu đề, số phiên bản, ngày xuất bản, vai áp dụng, `sections` (tiêu đề + `body`), `steps` (mã, tên, câu hỏi + `SYSTEM`/`PERSON`);
HTML thoát `& < > " '` mọi chuỗi, không script/style ngoài.

Ca: A bản hiện hành markdown ⟹ 200, đúng chữ (snapshot tất định); B `version=1` đã thay ⟹ 200 bản 1; C chưa xuất bản ⟹ **409** `POLICY.NOT_PUBLISHED` (`policies/reading/policy-reading.controller.ts:37-41`, `HttpStatus.CONFLICT`); D `version=99` ⟹ 404 `POLICY.VERSION_NOT_FOUND`; E `body` chứa
`<script>` ⟹ HTML thoát (unit); F `format=pdf` ⟹ 422 `VALIDATION_ERROR`; G mọi vai đọc được; **raw:** route trả tệp (`@RawResponse()`) không có thân JSON ⟹ khai `'policyDocumentGet 200'` trong `BODYLESS_RESPONSES` (`test/support/openapi-example-manifest.ts:373`; kiểm ở `test/http/platform/openapi-response-examples.http-spec.ts:117`, `:142`) — qua mảnh `BODYLESS_RESPONSES_REDESIGN_W6` (G0 tạo, C-POL thêm mục); **H (integration DB, `test/integration/policies/policy-document-published-only.integration-spec.ts`)** chính sách có bản 1 đã xuất
bản và bản 2 **nháp**: tải bản hiện hành ra **nội dung bản 1**; `version=2` (nháp) ⟹ 404 `POLICY.VERSION_NOT_FOUND`; nội dung nháp không xuất hiện trong thân trả về (so chuỗi).

### 7.4. W6-13 `KPI-2` trung vị (`requests/timing`) — Owner W6A-12 = A, W6A-22, W6A-23

`GET /access-request-timing-summary` · `accessRequestTimingSummaryGet` · `@RequireRoles('SUPER_ADMIN')` · query `from`, `to` (ngày nghiệp vụ, bao gồm hai đầu, `to − from` ≤ 366 ngày, `from ≤ to`), `departmentId?` ·
message `ACCESS_REQUEST.TIMING_SUMMARY_FETCHED`.

- **Mẫu:** Request `type ∈ {GRANT, GROUP_GRANT}`, không `DRAFT`, `grant_completed_at` trong cửa sổ (theo múi giờ tổ chức); một mẫu mỗi Request (`timingsOf`, `countedInKpi`).
- **Request gia hạn (`RENEWAL`) — W6A-22:** hiện **riêng** (`QĐ-94m`(9)), không vào `counted`. Request tiếp tục **không ghi `grant_completed_at`**: `requests/renewal-apply/renewal-apply.service.ts:83` chỉ
  `setState(tx, id, 'COMPLETED')`, còn `setGrantOutcome` (`requests/access-request/access-request.repo.ts:279-283`) mới ghi cột đó. Mốc cửa sổ của nhóm này là **lần duyệt cuối** (`approvedAt` của `timingsOf` — quyết
  định muộn nhất của bước nhu cầu/chi đã duyệt, `request-timing.policy.ts:71-81`); lọc `approvedAt` trong cửa sổ (cùng múi giờ, cùng hai đầu bao gồm); `renewals.medianApprovalSeconds` = trung vị
  `approvalSeconds` của chúng.
- **Trừ thời gian đứng chờ vì phòng chưa có trưởng phòng** (`QĐ-116ba`) — **chốt theo dữ liệu có thật, không đổi audit**:
  - Dữ kiện: bước nhu cầu sinh ra đã chờ **không** ghi `ACCESS_REQUEST.STEP_WAITING` (`access-request.repo.ts:105-113`, `:198-205`); bước nhu cầu chỉ sinh `WAITING` với lý do `NO_DEPARTMENT_HEAD`
    (`access-request/routing.policy.ts:35-40`). `STEP_WAITING` có `after.waitingReason`, `after.stepKind`, `after.stepCreatedAt` (`reassignment/reassignment-audit.mapper.ts:30-37`); `STEP_ASSIGNED_FROM_WAIT` có
    `after.stepKind`, `after.stepCreatedAt` nhưng lý do chỉ ở `before` (`reassignment/step-reassignment.service.ts:313-327`), mà `AuditApi.pageOfResources` không trả `before` (`audit/public/audit.api.ts:63-73`).
  - Luật: chỉ xét bước `kind = NEED` của Request được đếm. Đọc sự kiện `STEP_WAITING`, `STEP_ASSIGNED_FROM_WAIT`, `STEP_NOT_REQUIRED` của các bước đó (`resourceType 'ACCESS_REQUEST_STEP'`) bằng `pageOfResources`,
    theo `(occurredAt, id)`. Mỗi bước là một chuỗi khoảng chờ: (a) **sinh ra đã chờ** — sự kiện đầu tiên của bước (trong `STEP_WAITING`/`STEP_ASSIGNED_FROM_WAIT`) là `STEP_ASSIGNED_FROM_WAIT` ⟹ khoảng
    [`step.createdAt` → sự kiện đó], lý do `NO_DEPARTMENT_HEAD` suy theo `stepKind = NEED`; (b) **chờ lại** — mỗi `STEP_WAITING` có `after.waitingReason = 'NO_DEPARTMENT_HEAD'` mở khoảng, đóng ở
    `STEP_ASSIGNED_FROM_WAIT` kế tiếp của cùng bước; không có thì đóng ở `step.decidedAt`; vẫn không có ⟹ không trừ và đếm vào `unclosedWaits`. Tổng khoảng trừ khỏi `approvalSeconds` và `totalSeconds` (không âm).
  - **Bước chờ kết thúc bằng `STEP_NOT_REQUIRED` — W6A-23:** người xin lên trưởng phòng làm bước nhu cầu không còn cần (`requests/step-routing/requester-head-conversion.service.ts:62-100`, `after.requesterBecameHead`).
    Khoảng chờ trước đó **không đóng** bằng `STEP_ASSIGNED_FROM_WAIT` ⟹ **chấp nhận không trừ**, và quy tắc (b) **không** rơi xuống `step.decidedAt` khi sự kiện kế tiếp của bước là `STEP_NOT_REQUIRED` (không trừ, không
    vào `unclosedWaits`). **Đếm riêng:** `requesterBecameHeadSteps` = số bước nhu cầu của Request được đếm có `STEP_NOT_REQUIRED` với `after.requesterBecameHead = true` xảy ra **sau** `step.createdAt` (bước đã mở rồi mới
    được chuyển; thời gian chờ thật của nó không đọc được vì lý do chờ chỉ ở `before`). Request nộp khi người xin đã là trưởng phòng (sự kiện cùng thời điểm tạo bước) **không** đếm.
  - Hàm thuần mới ở `request-timing-summary.policy.ts`: `headWaitIntervalsOf(step: { createdAt: Date; decidedAt: Date | null }, events: readonly { action: string; occurredAt: Date; waitingReason: string | null;
requesterBecameHead: boolean }[]): { intervals: { from: Date; to: Date | null }[]; requesterBecameHead: boolean }`, `waitingSecondsOf(intervals): number`, `summaryOf(...)`, `medianOfSeconds(values)`.
  - **Gán sự kiện về bước:** `ResourceEventSlice` **không** có `resourceId` (`audit/public/audit.types.ts:74-82`) và một Request có thể có **nhiều bước `NEED`** (nộp lại) ⟹ gán bằng khóa **`(after.requestId, after.stepCreatedAt)`** (cả hai có trong `after` của `STEP_WAITING` — `requests/reassignment/reassignment-audit.mapper.ts:30-37` — và `STEP_ASSIGNED_FROM_WAIT` —
    `requests/reassignment/step-reassignment.service.ts:313-327`; `STEP_NOT_REQUIRED` có `requestId`, có `stepCreatedAt` chỉ khi sự kiện ghi trên bước — `requester-head-conversion.service.ts:62-80`); sự kiện không có `stepCreatedAt` (ghi trên `ACCESS_REQUEST`) bị bỏ qua.
  - **Trung vị:** `medianSeconds` (`request-timing.policy.ts:154-165`) chỉ đọc `totalSeconds` và lọc `countedInKpi` (Request gia hạn có `countedInKpi = false` vì `grantCompletedAt` rỗng ⟹ `renewals.medianApprovalSeconds` sẽ luôn `null`) ⟹ **không dùng lại cho
    `approvalSeconds`/`grantSeconds`/từng đoạn/`renewals`**. Hàm chung mới `medianOfSeconds(values: readonly number[]): number | null` ở `request-timing-summary.policy.ts` (trung bình hai số giữa khi chẵn, `null` khi rỗng); `summaryOf` gọi nó cho `medianTotalSeconds`
    (trên `totalSeconds` của mẫu `counted`), `medianApprovalSeconds`, `medianGrantSeconds`, từng đoạn của `segments` và `renewals.medianApprovalSeconds`. `medianSeconds` cũ **giữ nguyên**, không sửa.
  - **Phụ thuộc mới của `RequestTimingService`** (`request-timing.service.ts:11-14` hiện chỉ `RequestTimingRepo`, `RequestReadAccessService`): `AuditApi` (đọc sự kiện bước — `pageOfResources(tx, …)` cần `tx`), `TransactionRunner` (một transaction đọc cho Request, bước và sự kiện) và
    `OrganizationReadApi` (múi giờ tổ chức `organization.timeZone` — khuôn `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:41-46` — để đổi `from`/`to` thành thời điểm bằng `instantAtWallClock` và `approvedAt`/`grantCompletedAt` thành ngày bằng `businessDateAt`
    của `src/core`); cả ba đã có trong đồ thị `requests.module.ts`, **không** thêm provider vào facade worker.
  - **Loại `SERVICE_ACCOUNT`:** mẫu chỉ gồm `GRANT`, `GROUP_GRANT` (và `RENEWAL` ở nhóm riêng). Request `SERVICE_ACCOUNT` (chủ thể phi người của phòng người chịu trách nhiệm — `prisma/models/requests.prisma:13`, `US-05-21`) **loại** khỏi cả `counted` lẫn `renewals`: chỉ số `KPI-2` đo thời gian
    xin quyền cho người; ghi vào mô tả route.
  - Chờ vì thiếu Người duyệt chi (`NO_SPENDING_APPROVER`) hay IT phụ trách (`NO_IT_ADMIN_IN_CHARGE`) **không** trừ (QĐ chỉ nói trưởng phòng).
- **Ra** (object, **không mảng** — khỏi `NESTED_ARRAYS`): `{ window { from, to }, counted, medianTotalSeconds, medianApprovalSeconds, medianGrantSeconds, segments { NEED, IT_ASSESSMENT, QUEUE_WAIT, SPEND_DECISION,
GRANT: { count, medianSeconds } }, excludedHeadWaitSeconds, unclosedWaits, requesterBecameHeadSteps, renewals { count, medianApprovalSeconds } }`; trung vị `null` khi không có mẫu.
- Số câu lệnh không phụ thuộc số Request (một câu đọc Request + bước trong cửa sổ; audit theo trang 500 — `api-contract.md` mục 6 áp cho collection, ghi rõ ngoại lệ đọc audit theo trang trong mô tả spec).

Ca (unit `it.each` + integration DB): A ba Request 100/200/400 s ⟹ trung vị 200; B bốn Request ⟹ trung bình hai giữa; C Request chờ trưởng phòng 3 600 s **lúc gửi** (bước sinh ra đã chờ, gán trưởng phòng sau 1 giờ) ⟹
`approvalSeconds` trừ 3 600, `excludedHeadWaitSeconds` = 3 600; C2 chờ lại giữa chừng (trưởng phòng nghỉ, gán người mới) ⟹ trừ đúng khoảng đó; C3 chờ thiếu Người duyệt chi ⟹ không trừ; **C4** `STEP_WAITING`
`NO_DEPARTMENT_HEAD` rồi người xin lên trưởng phòng (`STEP_NOT_REQUIRED`) ⟹ không trừ, `requesterBecameHeadSteps` = 1, `unclosedWaits` = 0; **C5** bước sinh ra đã chờ rồi `STEP_NOT_REQUIRED` về sau ⟹ không trừ, đếm 1;
**C6** người xin đã là trưởng phòng lúc gửi ⟹ không đếm; **C7** Request có hai bước `NEED` (nộp lại), mỗi bước một khoảng chờ ⟹ không lẫn khoảng chờ giữa hai bước (khóa `(requestId, stepCreatedAt)`); D Request tiếp tục ⟹ không vào `counted`, vào `renewals`; **D2** Request tiếp tục duyệt cuối **trong** cửa sổ ⟹ vào `renewals` dù `grant_completed_at` rỗng; **D3** duyệt cuối
**ngoài** cửa sổ ⟹ không vào; E Request chưa cấp xong ⟹ không đếm; F `to − from` = 367 ⟹ 422; G IT Admin ⟹ 403; H đột biến: bỏ trừ thời gian chờ ⟹ ca C đỏ.

### 7.5. W6-15 Bỏ `K3` khỏi enum đầu vào của API (Owner W6A-18, W6A-20)

`K3` là kiểu cấp chỉ còn ở dữ liệu cũ (`provisioning.policy.ts:109-111` từ chối cấp; `revocation.policy.ts:48` từ chối mở thu hồi). **Chỉ bỏ ở enum đầu vào** (thân, query); **giữ ở response** kèm mô tả "giá trị cũ" để đọc
gói/task `K3` cũ không trượt kiểm response. Giữ enum DB và mọi nhánh code đọc `K3`; **không** migration; không sửa dữ liệu `K3`.

| Chỗ                                                                                                                                                                                                                                                                                                                                                           | Loại                                                                                    | Việc                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog/plan/plan.dto.ts:14` (`const provisioningType`, dùng ở `:36` thân tạo, `:51` thân sửa, `:92` query `listPlansQuerySchema`, `:141` response)                                                                                                                                                                                                          | chung                                                                                   | **tách const:** `provisioningTypeInput = z.enum(['K1','K2','K4','K5'])` cho `:36`, `:51`, `:92`; const đầu ra giữ 5 giá trị cho `:141`, thêm `.meta({ description })` "giá trị cũ"; **sửa comment `:9`** ("The kind `K3` is accepted here on purpose: it is refused as a business rule" — nay `K3` bị chặn ở đầu vào) |
| `requests/assessment/assessment.dto.ts:105` (`assessmentPatchSchema`, thân)                                                                                                                                                                                                                                                                                   | đầu vào                                                                                 | `['K1','K2','K3','K4']` ⟹ `['K1','K2','K4']`                                                                                                                                                                                                                                                                          |
| `catalog/application-intake/application-intake.dto.ts:12` (gói đầu của `applicationCreate`)                                                                                                                                                                                                                                                                   | đầu vào                                                                                 | dùng chung `declarePlanBodySchema` ⟹ theo `plan.dto.ts`, không sửa riêng                                                                                                                                                                                                                                              |
| `requests/assessment/assessment.dto.ts:239`                                                                                                                                                                                                                                                                                                                   | đầu ra                                                                                  | giữ, thêm mô tả                                                                                                                                                                                                                                                                                                       |
| `catalog/contract/contract.dto.ts:136`, `catalog/requestable-software/requestable-software.dto.ts:78`, `licensing/expiry/expiry.dto.ts:47`, `licensing/my-software/my-software.dto.ts:28`, `licensing/provisioning/provisioning.dto.ts:236`, `licensing/subscription-renewal/subscription-renewal.dto.ts:190`, `personnel/offboarding/offboarding.dto.ts:238` | đầu ra                                                                                  | giữ, thêm mô tả "giá trị cũ"                                                                                                                                                                                                                                                                                          |
| `requests/request-ticket/request-ticket.dto.ts:52`                                                                                                                                                                                                                                                                                                            | đầu ra (`ticketItemRefusalSchema`, mục từ chối trong response — **không phải** đầu vào) | giữ, thêm mô tả                                                                                                                                                                                                                                                                                                       |

Mô tả "giá trị cũ" (không mã nội bộ), ví dụ: `K3 only appears on data created before it was retired: no plan can be declared or changed to it, and a record that still has it can only be read.`

- Ví dụ lỗi `TYPE_NOT_SUPPORTED` còn chứa `K3` (`provisioning.http-errors.ts:310`, `expiry.http-errors.ts:48`, `offboarding.http-errors.ts:165`) **giữ** — lỗi còn ném cho dữ liệu cũ; ca F **chỉ đếm enum đầu vào**.
- **Mã hết đường vào:** `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` ở **`planCreate` và `applicationCreate`** (gửi `K3` nay bị chặn bởi Zod: 422 `VALIDATION_ERROR`) ⟹ gỡ khỏi ví dụ của hai route (`application-intake.controller.ts:40`; `plans.controller.ts:42-70`) **và** khỏi manifest ví dụ:
  `test/support/openapi-example-route-codes-catalog.ts:25` (`applicationCreate`) và `:140` (`planCreate`) — C-K3 **được xóa đúng hai dòng này** (ngoại lệ LUẬT 4, PLAN §3.2). **`planUpdate` giữ** mã (và dòng `:182`): `PlanService.update` dựng hình gói từ hàng hiện có
  (`provisioningType: input.provisioningType ?? current.provisioningType` — `catalog/plan/plan.service.ts:215-236`) rồi gọi `assertPlanShape` (`plan.policy.ts:79`), nên gói `K3` cũ sửa bất kỳ trường nào vẫn ra 422 `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED`; thêm ca integration cho đường này.
  `SHAPE_EXAMPLES`/`INVALID_DESCRIPTION` ở `plans.controller.ts:42-70` dùng chung cho `planCreate` (`DECLARE_INVALID`) và `planUpdate` (`UPDATE_INVALID`) ⟹ **tách hằng**: `SHAPE_EXAMPLES` bỏ `EXAMPLES.PROVISIONING_TYPE_NOT_SUPPORTED`, `UPDATE_INVALID` thêm lại ví dụ đó; `INVALID_DESCRIPTION` thành hai
  chuỗi (bỏ tên mã khỏi mô tả của `planCreate`). Giữ lớp lỗi và nhánh code.
- Test đổi kỳ vọng (ghi căn cứ W6A-20, LUẬT 16–17): `test/integration/catalog/plan-http.integration-spec.ts:280` (`createPlan` `K3`, kỳ vọng ở `:284`), `contract-link-integrity.integration-spec.ts:79-81` (`patchPlan` `K3`),
  `application-intake-http.integration-spec.ts:172-184` ⟹ 422 `VALIDATION_ERROR` thay `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED`. `test/integration/personnel/offboarding-departure.integration-spec.ts:286-290` (response
  `provisioningType: 'K3'`, `details.provisioningType: 'K3'`) **giữ xanh, không sửa**; bốn file đặt `K3` bằng SQL (`provisioning-grant-http`, `provisioning-revocation-open`, `expiry-system-revocation`, `k4-key-pool-grant`) chạy lại xanh.

Ca: A `POST /plans` `provisioningType: 'K3'` ⟹ 422 `VALIDATION_ERROR`; B `PATCH /plans/{id}` thân `provisioningType: 'K3'` ⟹ 422; C `GET /plans?provisioningType=K3` ⟹ 422; D `PUT …/assessment` `provisioningType: 'K3'` ⟹ 422; E `applicationCreate`
gói đầu `K3` ⟹ 422; F trong `openapi.json`, **mảng `enum` của schema ở `requestBody` và `parameters` (query)** của mọi operation **không còn** `"K3"` (đếm 0; duyệt tài liệu, giải `$ref`); G đọc gói/task `K3` đặt bằng SQL **không**
trượt kiểm response (`offboarding-departure…:286-290` xanh; một ca `GET /plans/{id}` gói `K3` cũ ⟹ 200 `provisioningType: 'K3'`); H enum response vẫn có `"K3"` kèm `description`.

### 7.6. W6-16 Thông điệp vi/en cho người dùng (Owner W6A-MSG)

- **Chọn ngôn ngữ:** `Accept-Language` qua bộ đọc sẵn có `src/infrastructure/http/decorators/request-locale.decorator.ts` (`vi`/`en`, mặc định **`vi`** — `DEFAULT_LOCALE` ở `request-locale.decorator.ts:6`, header > 256 ký tự bỏ qua; ngôn ngữ lạ, `q=0` ⟹ `vi`). Áp cho
  **cả lỗi và thành công**; response có header `Content-Language`.
- **Shape** (Owner chốt A — chỉ thêm; `OQ-W6-20` đã đóng): lỗi `{ success: false, error: { code, message, requestId, details? } }` — `code` **không đổi**, `message` thành câu theo ngôn ngữ đã chọn (hiện là câu tiếng Anh của lớp lỗi);
  thành công `{ success: true, message, messageText, data }` — `message` vẫn là **khóa** (`AUDIT.EVENTS_LISTED`…, `api-contract.md` "Success message là key"), **thêm** `messageText` theo ngôn ngữ.
- **Nguồn chữ:** bảng `{ [code]: { vi, en } }` khuôn `notifications/inbox/notification-text/*` (biến `{name}` thay bằng `details`), đặt ở `src/app/messages/*.ts` (gốc lắp ráp biết mọi mã dưới dạng chuỗi — không cạnh module
  mới); `src/infrastructure/http/` chỉ có cổng (token DI) `USER_MESSAGES` và hàm chọn câu; `http-exception.filter.ts` (`:71`, `:81-94`) và `success-envelope.interceptor.ts` (`:25-32`) đọc cổng. Thiếu mục ⟹ lỗi giữ câu tiếng
  Anh hiện có, thành công `messageText = null` (nợ đợt 8).
- **Quy tắc câu riêng từng chỗ ném (bổ sung R2):** ở locale `vi` (kể cả khi thiếu `Accept-Language`), **luôn dùng bản dịch trong bảng** nếu mã lỗi có trong catalog (kể cả khi chỗ ném truyền câu riêng); ở locale `en`, chỉ đổi sang bản `en` của catalog khi thông điệp gốc khớp câu mặc định (`entry.en` hoặc `rawEnDefaults`), còn câu riêng của từng chỗ ném giữ nguyên. Việc tách câu `vi` riêng cho từng chỗ ném chuyển sang **nợ đợt 8**.
- **Phạm vi bắt buộc đủ hai ngôn ngữ:** (1) mọi mã lỗi và khóa thành công của route mới/đổi của đợt này — `auditActionList`, `policyDocumentGet`, `accessRequestTimingSummaryGet`, `auditEventList`, `operatingParameterSet`,
  `operatingParameterHistory` (lấy từ mảnh `ts/openapi-example-route-codes-redesign-w6.ts`, `…-messages-redesign-w6.ts`); (2) luồng Request/phiếu/quyết nhu cầu/duyệt chi mà FE đang nối — tập lấy chính xác từ manifest ví dụ:
  `ts/openapi-example-route-codes-requests.ts`, `…-requests-spend.ts`, mảnh W4 (`…-w4-c-need|spend|submit|view|withdraw.ts`) và `SUCCESS_MESSAGES` của cùng operation; (3) **mã chung** của mọi route trong (1) và (2): `VALIDATION_ERROR`,
  `AUTHORIZATION.FORBIDDEN`, 401 (`AUTHENTICATION_REQUIRED`, `INVALID_ACCESS_TOKEN`), 503 (`TOKEN_VERIFICATION_UNAVAILABLE`, `SERVICE_UNAVAILABLE`), parser 400/413/415 (`HTTP_BAD_REQUEST`, `HTTP_PAYLOAD_TOO_LARGE`,
  `HTTP_UNSUPPORTED_MEDIA_TYPE`), 429 (`HTTP_TOO_MANY_REQUESTS`, `openapi-response-examples.http-spec.ts:80`) — các mã này **không** nằm ở `ROUTE_ERROR_CODES` (chỉ mã riêng của route; mã chung dựng ở `test/http/platform/openapi-response-examples.http-spec.ts:66-79`) nên gate lấy từ hằng
  `COMMON_ERROR_CODES` ở `ts/user-messages-scope.ts`. Phần còn lại ⟹ nợ đợt 8 (danh sách xuất kèm gói).
- **Bảng tra theo `code`, không theo route — tác động:** bảng `{ [code]: { vi, en } }` được tra theo `code` của lỗi, nên **mã chung có bản dịch ⟹ ra tiếng Việt trên MỌI route** (kể cả route ngoài phạm vi (1), (2)) khi `Accept-Language: vi` **hoặc không gửi header**
  (mặc định `vi`); chỉ mã riêng của route ngoài phạm vi, không có mục, mới giữ câu tiếng Anh cũ. Hệ quả: test cũ khẳng định `error.message` tiếng Anh của mã chung ở route bất kỳ sẽ đổi (§10.1). **Mặc định khi thiếu header = `vi`** theo Owner W6A-MSG (`OQ-W6-20` đóng; khác hành vi hiện tại của envelope lỗi — luôn câu tiếng Anh của lớp lỗi). **FE web và mobile gửi `Accept-Language` cho MỌI request** (Owner W6A-25: interceptor lấy ngôn ngữ i18n của ứng dụng) nên tác động tới FE nhỏ; tác động tới test (không gửi header) là danh sách §10.1.
- **FE (W6A-25) — ghi vào API description/changelog của đợt 6, việc FE làm cùng lúc sinh lại type:** (1) interceptor gửi `Accept-Language`; (2) `messageText` **bắt buộc** trong envelope thành công ⟹ type Orval sinh lại, **mock FE có thể lỗi kiểu**; (3) FE xử lý lỗi theo `code` (`FE-web/app/shared/api/use-api-write.ts:39`) — không đổi; (4) chỗ in `error.message` (ví dụ
  `FE-web/app/features/dashboard/super-admin/departments/components/department-form.tsx:196`) sẽ hiện tiếng Việt/Anh theo ngôn ngữ.
- **Gate** `test/gates/user-messages.gate-spec.ts`: với mỗi operation trong phạm vi, mọi mã ở `ROUTE_ERROR_CODES` + `COMMON_ERROR_CODES` + khóa ở `SUCCESS_MESSAGES` có `vi` và `en` không rỗng, biến trong câu ⊆ khóa `details` của
  ví dụ. Ví dụ OpenAPI (`openapi-example-*`) **giữ** câu tiếng Anh (dựng từ lớp lỗi); `info.description` thêm một câu về `Accept-Language`/`Content-Language` và `messageText`.
- Ca: A `Accept-Language: en` ⟹ câu tiếng Anh; B không header / `fr` / `q=0` / > 256 ký tự ⟹ `vi`; C `code` giống hệt mọi ngôn ngữ; D mã ngoài phạm vi ⟹ câu cũ; E thành công có `messageText` theo ngôn ngữ, `message` vẫn là khóa; F gate đỏ khi
  xóa một bản `en` của mã trong phạm vi (đột biến); **G** mã chung (`VALIDATION_ERROR`, `AUTHORIZATION.FORBIDDEN`, 401, 503, 413, 415, 429) có `vi`/`en` ở một route của phạm vi (1) và một route của luồng (2).

## 8. API

Theo `docs/rules/api-contract.md`.

### 8.1. Operation mới (3)

| #   | Method · path                        | `operationId`                   | Ai gọi        | Thành công | Lỗi riêng (ngoài 401/403 vai/422 `VALIDATION_ERROR`)                               |
| --- | ------------------------------------ | ------------------------------- | ------------- | ---------- | ---------------------------------------------------------------------------------- |
| 1   | GET `/audit-actions`                 | `auditActionList`               | Super Admin   | 200        | —                                                                                  |
| 2   | GET `/policies/{code}/document`      | `policyDocumentGet`             | mọi tài khoản | 200 raw    | 404 `POLICY.NOT_FOUND`, `POLICY.VERSION_NOT_FOUND`; **409** `POLICY.NOT_PUBLISHED` |
| 3   | GET `/access-request-timing-summary` | `accessRequestTimingSummaryGet` | Super Admin   | 200        | —                                                                                  |

### 8.2. Operation đổi (không đổi path, không đổi `operationId`)

| `operationId`                                                                                      | Thay đổi                                                                                                    | FE                           |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `auditEventList`                                                                                   | thêm, không phá: `action` nhiều giá trị, `actionPrefix`                                                     | bộ lọc Audit Trail           |
| `operatingParameterHistory`                                                                        | thêm, không phá: `changedByAppUserId`, `reason` mỗi dòng                                                    | cột lịch sử                  |
| `operatingParameterSet`                                                                            | **Phá vỡ nhẹ:** `reason` bắt buộc (thiếu ⟹ 422 `VALIDATION_ERROR`)                                          | ô lý do                      |
| `planCreate`, `planUpdate`, `applicationCreate`, `planList` (query), `accessRequestAssessmentSave` | **Phá vỡ nhẹ:** `provisioningType: 'K3'` ⟹ 422 `VALIDATION_ERROR`; response không đổi (`K3` còn, kèm mô tả) | lựa chọn kiểu cấp ở form gói |
| mọi operation trả lỗi/thành công                                                                   | thêm `messageText`, `message` lỗi theo `Accept-Language` (W6-16, W6A-25)                                    | hiện `messageText`/`message` |

### 8.3. Mã

- **Mới:** không có mã lỗi mới.
- **Hết đường vào ở route của đợt** (gỡ khỏi ví dụ, không xóa lớp lỗi): `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` ở `planCreate`, `applicationCreate` (`planUpdate` **giữ** — đường theo hàng `K3` cũ, §7.5).
  Gói liệt kê trước–sau trong `pkg/<gói>.md`.

### 8.4. Message thành công mới

`AUDIT.ACTIONS_LISTED`, `POLICY.DOCUMENT_DOWNLOADED` (raw — chỉ trong mô tả, không envelope), `ACCESS_REQUEST.TIMING_SUMMARY_FETCHED`. Route đã có giữ message cũ.

## 9. Tác động FE và API description

Phần tách route bỏ — thay bằng **API description theo từng case** (Docs, `Docs/Figma UI-UX/API-Integration/`, viết sau PR vào `dev`): với mỗi route còn gộp (hóa đơn, hoàn tất cấp/thu hồi, thông báo nhân sự, ca ngoài
quy trình, phiếu SaaS, gia hạn, khai/sửa thuê bao, tạo/sửa gói, nhập khóa, hồ sơ workspace), mô tả **field nào bắt buộc cho case nào**, mã lỗi từng case. Không đổi code ở phần đó.

| Màn FE                                                                                                                                                                                                          | Route                                              | Việc FE                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Audit Trail (Super Admin)                                                                                                                                                                                       | `GET /audit-events`, `GET /audit-actions`          | bộ lọc nhiều hành động/tiền tố, nhãn từ danh mục                                                                                                                                               |
| Tham số (Super Admin/Finance)                                                                                                                                                                                   | `PUT /operating-parameters/{key}`, `GET …/history` | ô lý do bắt buộc; cột người đổi + lý do                                                                                                                                                        |
| Thư viện chính sách                                                                                                                                                                                             | `GET /policies/{code}/document`                    | nút tải Markdown/HTML                                                                                                                                                                          |
| Báo cáo `KPI-2` (Super Admin)                                                                                                                                                                                   | `GET /access-request-timing-summary`               | màn mới                                                                                                                                                                                        |
| Form gói — `it-admin/dept-catalog/components/catalog-plan-setup.tsx`, `catalog-plan-rules.tsx`, `catalog-purchase-form.tsx`, `finance/catalog/components/catalog-plan-detail.tsx`, `finance-catalog-detail.tsx` | `POST/PATCH /plans`, `GET /plans`                  | bỏ `K3` khỏi lựa chọn kiểu cấp (đọc gói cũ vẫn có thể thấy `K3`)                                                                                                                               |
| Mọi màn hiện thông báo; interceptor HTTP của FE web và Mobile                                                                                                                                                   | mọi route                                          | **gửi `Accept-Language` cho mọi request** (W6A-25); hiện `error.message` / `messageText`; sinh lại type (Orval: `messageText` bắt buộc, mock FE có thể lỗi kiểu); xử lý lỗi theo `code` như cũ |

Mobile: không gọi operation nào ở trên — không đổi.

## 10. Test cũ, seed

### 10.1. Test cũ

- Test gọi `PUT /operating-parameters/{key}` (7 file, danh sách ở PLAN §3.1 C-PAR) sửa trong gói C-PAR: thêm `reason` (qua helper `putOperatingParameter`) — không đổi kỳ vọng nghiệp vụ.
- Test gửi `provisioningType: 'K3'` ở thân tạo/sửa gói (3 file, §7.5) đổi kỳ vọng sang 422 `VALIDATION_ERROR`, ghi căn cứ W6A-20.
- Kỳ vọng cũ **không đổi** ngoài đúng phần trên (LUẬT 16–17): đếm `it`/`expect` trước–sau.
- M-MSG: test khẳng định `error.message` tiếng Anh và envelope nguyên khối đổi **chỉ** bằng cách gửi `Accept-Language: en` hoặc thêm `messageText`. **Cách tìm (bước 0):** (a) từ `ts/user-messages-scope.ts` lấy mọi mã trong phạm vi + mã chung; (b) lấy câu tiếng Anh hiện tại của từng mã (lớp lỗi/ví dụ trong
  manifest) và `grep -rnF` từng câu trong `test` và `src` (cả `*.spec.ts`); (c) `grep -rlE "error\.message|\bmessage: '" test src` và `grep -rlE "success: true" test`. Danh sách đã biết phải có mặt (không đủ thì còn thiếu): `test/http/data-import/employee-imports.http-spec.ts`, `test/http/data-import/seat-baseline.http-spec.ts`,
  `test/integration/data-import/employee-import-wire-http.integration-spec.ts:292-330`, `test/integration/personnel/department-member-read.integration-spec.ts`, `test/support/saas-issue-harness.ts`, `test/integration/identity-access/role-grant-constraints.integration-spec.ts`,
  `test/integration/identity-access/drop-approval-role-holders-migration.integration-spec.ts`, `test/integration/licensing/device-activation-constraints.integration-spec.ts`, spec trong `src/infrastructure/http/` (`filters/http-exception.filter.spec.ts`, `decorators/api-response-examples.spec.ts`,
  `openapi-rate-limit.spec.ts`, `openapi-request-parser.spec.ts`), `src/cli/seed/demo-api-client.spec.ts`, **`test/http/platform/app.http-spec.ts:309`, `:425`** (`'The request could not be processed.'`), **`test/http/platform/security-upgrade-regression.http-spec.ts:40`**; và **29 tệp** (`src` + `test`) có `success: true` khẳng định nguyên envelope ⟹ thêm `messageText` (tìm: `grep -rlE "success:\s*true" src test --include=*.ts`).
  **Không có luật dừng "vượt danh sách":** số test phải đổi nhiều hơn danh sách thì **sửa test cho khớp SPEC** (giữ `code`, thêm `Accept-Language: en` hoặc đổi câu/`messageText`, có căn cứ LUẬT 16–17) và ghi PROGRESS.

### 10.2. CLI

Không đổi. `src/cli` chỉ là vùng quét của gate audit (§7.1).

### 10.3. Seed — Owner W6A-16 (một phần)

| File                                                          | Lời gọi                                          | Gói   |
| ------------------------------------------------------------- | ------------------------------------------------ | ----- |
| `src/cli/seed/steps/ai.steps.ts:21` (+ `ai.steps.spec.ts:29`) | `PUT /operating-parameters/{key}` thiếu `reason` | C-PAR |

Chỉ đổi thân (thêm `reason`), **không** đổi dữ liệu demo. Kiểm: `CI=true pnpm test -- src/cli/seed/steps/ai.steps.spec.ts` xanh; chạy seed thật để CI/đợt 8.

## 11. Test bắt buộc

| Mục   | Unit (spec cạnh file)                                                     | HTTP (`test/http/<module>/`)                                                                             | Integration DB thật (`test/integration/<module>/`)                                                                                             |
| ----- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| W6-10 | `parameter-change.service.spec`                                           | `operating-parameters.http-spec.ts` (thêm)                                                               | `operating-parameters-http.integration-spec.ts` (thêm A, B, D) + `parameter-reason-schema.integration-spec.ts` (F, CHECK); gate collection (G) |
| W6-11 | `audit-filter.repo.spec.ts`, `audit-action-catalog.policy.spec.ts`        | `audit-events.http-spec.ts` (thêm), `audit-actions.http-spec.ts`                                         | `audit-query-http.integration-spec.ts` (thêm A, B) + gate `audit-action-catalog.gate-spec.ts` (F, G, H)                                        |
| W6-12 | `policy-document.policy.spec.ts` (snapshot, thoát HTML)                   | `policies-document.http-spec.ts`                                                                         | `test/integration/policies/policy-document-published-only.integration-spec.ts` (H: chỉ bản đã xuất bản, nháp không tải được)                   |
| W6-13 | `request-timing-summary.policy.spec.ts` (`it.each` A–E, C2–C6, D2, D3, H) | `request-timing-summary.http-spec.ts`                                                                    | `request-timing-summary.integration-spec.ts` (A, C, C2, C4, C5, D, D2, D3 — dữ liệu qua route thật, ngày cố định)                              |
| W6-15 | `plan.dto.spec.ts` (`it.each` K3 đầu vào bị từ chối, đầu ra còn `K3`)     | `plan-declaration.http-spec.ts` (thêm A–E), `test/http/platform/openapi-input-enums.http-spec.ts` (F, H) | `plan-http.integration-spec.ts` (đổi `:280`, thêm G); `contract-link-integrity`, `application-intake-http` đổi kỳ vọng                         |
| W6-16 | chọn câu (`it.each` vi/en/mặc định), filter + interceptor                 | `user-messages.http-spec.ts` (A–E, G)                                                                    | — ; gate `user-messages.gate-spec.ts` (F)                                                                                                      |

- Fixture: tổ chức **đủ** theo `QĐ-118d` (IT phụ trách phòng qua `RequestHarness.setItAdminInCharge`), Cost Center + ngân sách có số, ngày cố định `2026-06-01`; không sửa giá/tiền bằng SQL. `KPI-2`: Request qua route thật; đổi trưởng phòng qua route thật.
- Đột biến (chạy tay một lần, ghi `pkg/<gói>.md`, rồi `git restore`): bỏ trừ thời gian chờ (W6-13 ca C đỏ); bỏ `reason` khỏi `after` audit (W6-10 ca A đỏ); `actionPrefix` không kèm dấu chấm (W6-11 ca B đỏ); xóa một bản `en` (W6-16 ca F đỏ);
  thêm lại `'K3'` vào `provisioningTypeInput` (W6-15 ca A đỏ).

## 12. Câu hỏi Owner

Ở [QUESTIONS.md](QUESTIONS.md): bảng _Đợt 6 rút gọn_ ghi từng trả lời còn áp / không áp. **Không còn câu mở**: `OQ-W6-20` đã đóng (shape A; thiếu header ⟹ `vi`). SPEC im lặng ở chỗ đổi luật nghiệp vụ ⟹ giữ hành vi cũ, ghi `D-n` _cần Owner_ (LUẬT CỨNG 1).

## 13. Ranh giới cho người code

- Chỉ làm đúng SPEC; SPEC không nói mà phải chọn tiền, quyền, trạng thái, người nhận thông báo, mã lỗi FE thấy ⟹ **giữ hành vi cũ**, ghi `D-n`.
- Không sửa luật tiền/kho/ngân sách (`purchase-invoice-*`, `revocation.policy.ts`, `renewal-record.policy.ts`, `out-of-process-case-closure.service.ts`, `budgets/**`, `core/**`).
- Không làm gì ở §2.2. Không `deprecated`. Không dependency mới. Không đổi route, `operationId`, thân của route ngoài §8.2.

## 14. Tự chốt theo nguồn

| Mã      | Điểm                                     | Chọn                                                                                                                                                                                  | Căn cứ                                                                                                                                        |
| ------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| T-W6-6  | Lọc audit                                | `action` danh sách ≤ 20 + `actionPrefix`; **không** thêm chỉ mục                                                                                                                      | thêm, không phá; demo nhỏ; chỉ mục cần migration — ghi rủi ro                                                                                 |
| T-W6-7  | `/audit-actions` là collection           | phân trang `pageSize ≤ 500`                                                                                                                                                           | gate collection qua không cần mục registry (registry chỉ co — `api-contract.md:102-106`)                                                      |
| T-W6-8  | Hình response `KPI-2`                    | object khóa cố định, không mảng                                                                                                                                                       | khỏi `NESTED_ARRAYS` (thêm mục cần Owner)                                                                                                     |
| T-W6-10 | Tên file mảnh registry/manifest          | `*-redesign-w6.ts` (một bộ cho cả nhánh; trước là hai bộ `-w6-a` và `-w6-b` theo làn)                                                                                                 | `*-w6.ts` đã có (`api-collection-registry-nested-w6.ts`, của `qd103-108` W6)                                                                  |
| T-W6-11 | Dải migration                            | `20261213…` (đợt 6), `20261215…` (đợt 5)                                                                                                                                              | cả hai sau migration cuối hiện có `20261211000100`; không trùng nhau                                                                          |
| T-W6-12 | Người đổi tham số trong lịch sử          | `changedByAppUserId` (id), không tên                                                                                                                                                  | cột sẵn có; lấy tên cần cạnh module mới (`identity-access`)                                                                                   |
| T-W6-13 | Test route/field mới                     | một file mỗi việc khi cần                                                                                                                                                             | hai làn không chung file                                                                                                                      |
| T-W6-14 | Tải chính sách                           | `?format=markdown\|html`, tên tệp `<code>-v<n>`                                                                                                                                       | `QĐ-115at` "Markdown/HTML"; một route                                                                                                         |
| T-W6-17 | Danh mục hành động audit                 | hằng số trong `audit/action-catalog/` (`action`, `module`, `resourceType`, nhãn vi) + gate quét literal/template đỏ khi chưa đăng ký                                                  | `QĐ-118b` "danh mục hành động **kèm nhãn**"; Owner W6A-17                                                                                     |
| T-W6-18 | HTML tải chính sách                      | không thư viện: cùng cấu trúc, thoát ký tự, đoạn theo dòng trống                                                                                                                      | cấm dependency npm mới; `QĐ-115at` chỉ đòi "Markdown/HTML"                                                                                    |
| T-W6-21 | Thời gian chờ trưởng phòng của `KPI-2`   | sinh ra đã chờ = [`createdAt` → `STEP_ASSIGNED_FROM_WAIT` đầu]; chờ lại = [`STEP_WAITING` `NO_DEPARTMENT_HEAD` → `STEP_ASSIGNED_FROM_WAIT` kế]                                        | không đổi audit; bước nhu cầu chỉ chờ vì `NO_DEPARTMENT_HEAD` (`routing.policy.ts:35-40`)                                                     |
| T-W6-23 | Chỗ đặt bảng thông điệp                  | `src/app/messages/*.ts` + cổng DI ở `src/infrastructure/http/`                                                                                                                        | tầng ADR-0019: infrastructure không import module                                                                                             |
| T-W6-24 | Ví dụ OpenAPI khi có thông điệp vi/en    | giữ câu tiếng Anh của lớp lỗi; `info.description` nói `Accept-Language`                                                                                                               | không đổi `openapi-example-*`; ví dụ tất định                                                                                                 |
| T-W6-26 | Đếm bước kết thúc `STEP_NOT_REQUIRED`    | field `requesterBecameHeadSteps`; đếm bước nhu cầu có `STEP_NOT_REQUIRED` + `requesterBecameHead` sau `createdAt`; không trừ                                                          | Owner W6A-23; lý do chờ chỉ ở `before`, không đọc được qua `pageOfResources`                                                                  |
| T-W6-27 | Mốc cửa sổ của Request tiếp tục          | `approvedAt` (lần duyệt cuối)                                                                                                                                                         | Owner W6A-22; `renewal-apply.service.ts:83` không ghi `grant_completed_at`                                                                    |
| T-W6-28 | Hàm thuần `KPI-2` đặt ở file mới         | `request-timing-summary.policy.ts` (+spec)                                                                                                                                            | `request-timing.policy.spec.ts` đã 230 dòng; giữ file cũ nguyên                                                                               |
| T-W6-29 | Mã chung trong phạm vi thông điệp        | `VALIDATION_ERROR`, `AUTHORIZATION.FORBIDDEN`, 401, 503, 400/413/415 qua `COMMON_ERROR_CODES`                                                                                         | không có ở `ROUTE_ERROR_CODES`                                                                                                                |
| T-W6-30 | Chạy một nhánh                           | `feat/redesign-w6l`, tuần tự G0 → C-PAR → C-AUD → C-POL → C-KPI2 → C-K3 → M-MSG; mỗi gói tự đặt số operation; bước "kiểm gộp" (gate, grep mã nội bộ, đếm `K3`, spec seed) trước M-MSG | một người làm hết (prompt Neon); tập file hai nhóm vẫn rời nhau                                                                               |
| T-W6-31 | Mẫu `KPI-2` loại `SERVICE_ACCOUNT`       | loại                                                                                                                                                                                  | chỉ số đo xin quyền cho người (§7.4)                                                                                                          |
| T-W6-32 | Hàm trung vị chung                       | `medianOfSeconds` ở file mới; `medianSeconds` giữ nguyên                                                                                                                              | `medianSeconds` chỉ đọc `totalSeconds` + `countedInKpi` (§7.4)                                                                                |
| T-W6-33 | Vùng quét gate audit                     | type checker + bốn loại chỗ + bảng `AUDIT_ACTION_CALLEES` + `AUDIT_ACTION_NON_WRITERS` + 5 họ động (§7.1, Owner W6A-24)                                                               | ~339 action; 124 literal kể cả spec, 52 sau khi bỏ spec; phần lớn truyền theo vị trí/union literal; hàng trăm literal `X.Y` không phải action |
| T-W6-34 | Khóa gán sự kiện audit về bước ở `KPI-2` | `(after.requestId, after.stepCreatedAt)`                                                                                                                                              | `ResourceEventSlice` không có `resourceId`; một Request nhiều bước `NEED` (§7.4)                                                              |
| T-W6-35 | Số operation theo gói                    | số đang có + route gói thêm (không ghi cứng)                                                                                                                                          | một gói dừng không kéo dây chuyền (§3)                                                                                                        |

## 15. Đã áp soát 29/11

Hai lần soát (nghiệp vụ + kiến trúc) và bốn trả lời `W6A-20` → `W6A-23` được áp vào **đợt rút gọn**; mục thuộc phần tách route không còn áp (ghi rõ để người đọc bản 1.3 tra).

| Mã     | Nội dung                                                                                                                                                                                                 | Trạng thái                                                                                                                    | Chỗ              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| W6A-20 | `K3` chỉ bỏ ở enum đầu vào, response giữ + mô tả; tách const đầu vào/đầu ra `plan.dto.ts:14`; ca F chỉ đếm đầu vào; `offboarding-departure…:286-290` xanh                                                | **áp**                                                                                                                        | §7.5             |
| W6A-21 | Thứ tự ghi workspace cho FE                                                                                                                                                                              | không áp — đợt 6 rút gọn (không bỏ `planWorkspaceProfileSet`)                                                                 | —                |
| W6A-22 | `KPI-2` Request gia hạn: mốc lần duyệt cuối                                                                                                                                                              | **áp**                                                                                                                        | §7.4, T-W6-27    |
| W6A-23 | `KPI-2` `STEP_NOT_REQUIRED`: không trừ, đếm riêng                                                                                                                                                        | **áp**                                                                                                                        | §7.4, T-W6-26    |
| 1      | §7.6 thân đích `PATCH /subscriptions/{id}`                                                                                                                                                               | không áp — không đổi PATCH                                                                                                    | —                |
| 2      | PLAN C-LEGACY giữ `ImportResponseDto`                                                                                                                                                                    | không áp — không bỏ `licenseKeyImport`                                                                                        | —                |
| 3      | Chữ QĐ hai vế sửa `QĐ-115am`; `PATCH /subscriptions/{id}`                                                                                                                                                | không áp — không ghi QĐ                                                                                                       | —                |
| 3      | §8.3 mã hết đường vào `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` (plan-http:280, contract-link-integrity:80, application-intake-http:176 ⟹ 422 `VALIDATION_ERROR`)                                           | **áp**                                                                                                                        | §7.5, §8.3       |
| 3      | §7.7 `LINES_REQUIRED`; `details.actual` thông báo; nhãn "chờ OQ", tên file `removed-routes-n`, "đổi thân = 8"; §7.3 ca Finance ghi tiền ca không phải tài sản công ty; SPEC §1 + Goal "tách 9 operation" | không áp (phần tách route)                                                                                                    | —                |
| 3      | §7.16 mã chung vào phạm vi thông điệp                                                                                                                                                                    | **áp**                                                                                                                        | §7.6, T-W6-29    |
| 4      | Manifest ví dụ `openapi-example-manifest.ts` 398 dòng ⟹ G0 tạo `openapi-example-manifest-redesign.ts`, ghi số dòng trước/sau (cùng `api-coverage-manifest.ts` 399 dòng)                                  | **áp**                                                                                                                        | PLAN G0          |
| 5      | Registry `api-collection-registry-exceptions.ts:54` đúng một sửa `itemProperties`                                                                                                                        | **áp**                                                                                                                        | §7.2             |
| 6      | Harness `provisioning-harness.ts:236` hoàn tất cấp                                                                                                                                                       | không áp — không đổi route                                                                                                    | —                |
| 7      | `renewal-record.service.spec.ts` 385 dòng; theo dõi `request-timing.policy.spec.ts` (230), `subscription-renewal.dto.ts` (464)                                                                           | áp phần `request-timing.policy.spec.ts`: không sửa file cũ, hàm mới ở file mới; phần còn lại không áp                         | §6, T-W6-28      |
| 8      | Merge `origin/dev` sau squash INV                                                                                                                                                                        | không áp — không có PR hóa đơn sớm                                                                                            | —                |
| 9      | Bảng "file có thể đụng đợt 5" bổ sung (`request-ticket.dto.ts`, `api-collection-registry-*.ts`, `module-graph.gate-spec.ts`, `purchase_invoices`, `scripts/arch/tiers.cjs`)                              | **áp** (viết lại theo phạm vi mới); `request-ticket.dto.ts:52` là **đầu ra** nên đợt 6 **không** bỏ `K3` ở đó, chỉ thêm mô tả | PLAN §3.4        |
| 10     | W6-12 ca integration DB `test/integration/policies/`; W6-09 harness SAAS                                                                                                                                 | W6-12 **áp**; W6-09 không áp                                                                                                  | §7.3             |
| 11     | Gate audit quét `src/modules` + `src/cli` thống nhất; controller + policy ở `audit/action-catalog/`; J chạy lại gate sau gộp                                                                             | **áp**                                                                                                                        | §6, §7.1, PLAN J |
| 11     | `RevocationCompletionService` không `EXTEND`; seed C-PLAN `catalog.steps.ts:124-125`; `shared-demo-v4/README.md:282`                                                                                     | không áp (không tách route, không dọn thân gói)                                                                               | —                |

## 16. Đã áp kiểm cuối 2.0

Kiểm cuối bản 2.0 (29/11 đêm): 1 Chặn + 6 Cần sửa + các điểm nhỏ. Mỗi mã ⟹ chỗ sửa ở bản 2.1.

| Mã   | Nội dung kiểm cuối                                                                                                                                                                              | Đã sửa                                                                                                                                                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CHẶN | Gate danh mục audit: "124 literal" đếm cả spec (còn 52); phần lớn action truyền theo vị trí qua ~15 hàm dựng sự kiện, ternary, hằng; ~370 literal `X.Y` giống mã lỗi                            | §7.1: vùng quét đích danh (thuộc tính `action:` + bảng `AUDIT_ACTION_CALLEES` 34 dòng tên hàm + vị trí tham số + ternary/hằng đã biết), sửa số đếm, mục danh mục có `resourceTypes` (chính + phụ — `STEP_NOT_REQUIRED` hai loại); T-W6-33 |
| 2    | `itemProperties` phải sắp xếp (`api-collection-contract.gate-spec.ts:129-130`, `:504-505`)                                                                                                      | §7.2: `['changedByAppUserId','from','reason','until','value']`, bỏ chữ "theo thứ tự schema"; PLAN LUẬT 4                                                                                                                                  |
| 3    | `POLICY.NOT_PUBLISHED` là 409 (`policy-reading.controller.ts:37-41`)                                                                                                                            | §7.3 ca C, §8.1                                                                                                                                                                                                                           |
| 4    | C-K3 phải xóa mã ở `openapi-example-route-codes-catalog.ts:25,140` (+`:182` nếu `planUpdate` gỡ); `SHAPE_EXAMPLES`/`INVALID_DESCRIPTION` dùng chung                                             | §7.5: xóa `:25`, `:140`; **`planUpdate` giữ** (`plan.service.ts:215-236` dựng từ hàng hiện có) nên `:182` giữ; tách hằng; PLAN §3.1 C-K3, §3.2 ngoại lệ, prompt                                                                           |
| 5    | Một nhánh: mỗi gói thêm route tự đặt số ở `openapi-presentation.http-spec.ts:292`; việc của J thành một bước trước M-MSG; Cổng 0 lấy SPEC bằng `git merge --no-ff origin/docs/redesign-w6-spec` | §3 "Số theo gói", T-W6-30; PLAN §1, §2, cổng, bước "kiểm gộp"                                                                                                                                                                             |
| 6    | `KPI-2`: `medianSeconds` chỉ đọc `totalSeconds` + `countedInKpi`; phụ thuộc mới của `RequestTimingService`; loại `SERVICE_ACCOUNT`                                                              | §7.4 (hàm `medianOfSeconds`, `AuditApi`/`TransactionRunner`/`OrganizationReadApi`, loại `SERVICE_ACCOUNT`); T-W6-31, T-W6-32                                                                                                              |
| 7    | M-MSG: bảng tra theo `code` ⟹ mã chung tiếng Việt trên mọi route; mặc định khi thiếu header; danh sách test đổi; thêm `HTTP_TOO_MANY_REQUESTS`                                                  | §7.6 (tác động, mặc định `vi` + `OQ-W6-20`, 429), §10.1 (danh sách + cách tìm)                                                                                                                                                            |
| Nhỏ  | `assessmentPatch` ⟹ `accessRequestAssessmentSave`                                                                                                                                               | §3, §8.2                                                                                                                                                                                                                                  |
| Nhỏ  | QUESTIONS "Câu còn mở" ghi §7.16 ⟹ §7.6                                                                                                                                                         | QUESTIONS                                                                                                                                                                                                                                 |
| Nhỏ  | W6A-18 ghi "phần `KIND_MISMATCH` không áp"                                                                                                                                                      | QUESTIONS (bảng trạng thái, W6A-18)                                                                                                                                                                                                       |
| Nhỏ  | PLAN §3.4 đoạn đầu: SPEC đợt 5 nay rút gọn, số cuối 485; sửa cột bảng vỡ vì dấu gạch đứng                                                                                                       | PLAN §3.4                                                                                                                                                                                                                                 |
| Nhỏ  | Migration đợt 6 dải `20261213…`, đợt 5 `20261215…`                                                                                                                                              | §7.2, T-W6-11, PLAN                                                                                                                                                                                                                       |

## 17. Đã áp soát cuối 2.1

Soát cuối bản 2.1 + trả lời Owner `W6A-24`, `W6A-25` (29/11 đêm). Mỗi mã ⟹ chỗ sửa ở bản 2.2.

| Mã     | Nội dung                                                                                                                                                                                                                                                                                                                 | Đã sửa                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| W6A-24 | Gate audit dùng type checker (`ts.createProgram`, `getResolvedSignature().declaration`); union literal; tham số chuyển tiếp; `AUDIT_ACTION_NON_WRITERS`; đủ 5 họ động; `COST_CENTER_ACTION` miễn luật (2); 19 lời gọi chéo tệp; `record` trùng `this.audit.record`; ~339 action; `resourceTypes` do người nhập; C-AUD M+ | §7.1 (viết lại), T-W6-33; PLAN C-AUD, §9                     |
| W6A-25 | FE web + mobile gửi `Accept-Language` mọi request; API description/changelog; Orval `messageText` bắt buộc; `use-api-write.ts:39` theo `code`; `department-form.tsx:196` in `error.message`                                                                                                                              | §7.6, §9; PLAN M-MSG                                         |
| CHẶN   | Route raw `policyDocumentGet` cần `'policyDocumentGet 200'` trong `BODYLESS_RESPONSES` (`openapi-example-manifest.ts:373`; `openapi-response-examples.http-spec.ts:117`, `:142`)                                                                                                                                         | §7.3; PLAN G0 (mảnh `BODYLESS_RESPONSES_REDESIGN_W6`), C-POL |
| 1      | Số operation theo công thức "hiện có + route gói thêm"                                                                                                                                                                                                                                                                   | §3; T-W6-35; PLAN §1                                         |
| 2      | `KPI-2` gán sự kiện bằng `(after.requestId, after.stepCreatedAt)` (`audit.types.ts:74-82`)                                                                                                                                                                                                                               | §7.4 (ca C7), T-W6-34; PLAN C-KPI2                           |
| 3      | M-MSG: thêm `app.http-spec.ts:309,425`, `security-upgrade-regression.http-spec.ts:40`, 29 tệp `success: true`; bỏ luật dừng "vượt danh sách"                                                                                                                                                                             | §10.1, §7.6; PLAN M-MSG; prompt                              |
| 4      | Ghép đợt 5: `POLICY.CROSS_CHECK_UNCONFIRMED` trên 7 route quyết cần vi/en; dòng `AUDIT_ACTION_CALLEES` của mapper `queue-summary` cũ khi đợt 5 dời; tổng hai đợt 486                                                                                                                                                     | PLAN §3.4; prompt §4                                         |
| Nhỏ    | Bỏ "còn mở `OQ-W6-20`" (§1 trạng thái, §12); prompt "SPEC 2.2"; bước kiểm gộp khớp prompt; CI nền `46116992628`; comment `plan.dto.ts:9`                                                                                                                                                                                 | §12; PLAN §1, §7; prompt; PLAN C-K3                          |
