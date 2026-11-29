# SPEC — Đợt 6 thiết kế lại: tách API theo hành động (29/11/2026, bản 1.4)

> **Bản 1.4 (29/11, sau hai lần soát nghiệp vụ + kiến trúc và bốn trả lời mới `W6A-20` → `W6A-23`):** từng mã ở mục [§17](#17-đã-áp-soát-2911-bản-1312). Đổi chính: `K3` chỉ bỏ ở
> enum đầu vào (§7.15); thứ tự ghi workspace cho FE (§7.14); `KPI-2` thêm mốc của Request tiếp tục và đếm riêng bước chờ kết thúc `STEP_NOT_REQUIRED` (§7.11); §7.6 viết lại thân đích
> theo `W6A-3` = C; §8.3 thêm mã hết đường vào; §7.16 đưa mã chung vào phạm vi thông điệp; §10.1 harness hoàn tất cấp trả đối tượng then-able. `OQ-W6-19` đã đóng; còn mở `OQ-W6-20`.
>
> **Bản 1.3 (29/11):** đồng bộ với PLAN 1.2 — đổi cách chia làn cũ (B/C và một làn thứ ba) sang **hai làn B ‖ C + gói M-MSG giai đoạn 2** và tên gói theo bảng ánh xạ tên ở đầu PLAN 1.2
> (SUBU/AUD/POL/KPI2/LEGACY/PLAN → làn C; NOTICE/SAAS → làn B; thông điệp → M-MSG) ở §4 và §10.3; số operation theo gói (INV 483 · B 495 · C 481 · J 497); §7.15 ca F viết lại (đếm trong mảng `enum`, ví dụ lỗi cũ được
> phép) + `D-n` _cần Owner_. Nội dung hành vi không đổi.
>
> **Bản 1.2 (29/11):** áp **Owner trả lời 29/11** (QUESTIONS, mã `W6A-n`): OQ-W6-3 = C (`subscriptionCreate` không đổi, C-SUBC sang backlog);
> OQ-W6-9 = A (bỏ thêm `licenseKeyImport`, `planWorkspaceProfileSet` — W6-14); OQ-W6-10 = A (dọn tạo gói — W6-15); `K3` bỏ ở mức API (W6-15); gói mới
> thông điệp vi/en (W6-16). **497** operation (479 − 7 + 25). Code chia **hai làn B ‖ C** + gói **M-MSG** giai đoạn 2 (PLAN §1). Còn mở: OQ-W6-19, OQ-W6-20.
>
> **Bản 1.1 (29/11):** áp review độc lập bản 1.0 (B1–B3, R1–R8, NIT) — bảng [§15](#15-đã-áp-review-10). Đổi chính: thêm route `extension-completion`
> (số operation cuối: xem bản 1.2 — **497**), seed thành việc của từng gói (OQ-W6-16), cách tính thời gian chờ `KPI-2` chốt theo dữ liệu có thật, kiểm kiểu ở đầu `write`, mặc định OQ-W6-3 = không phá.

- **Trạng thái:** bản 1.4 (đồng bộ PLAN 1.3) — Owner đã trả mọi câu bản 1.1 và `W6A-20` → `W6A-23` (QUESTIONS _Owner trả lời 29/11_); **còn mở** `OQ-W6-20` (mặc định = khuyến
  nghị, ghi `D-n` _cần Owner_ — LUẬT CỨNG 1). Chỗ ghi _chờ OQ-W6-n_ của câu đã trả đọc theo bảng `W6A-n` (cũ: `chờ OQ-W6-n` còn lại trong §7 là nhãn lịch sử, không còn nghĩa "chưa trả").
- **Nền đọc code:** `origin/dev` **`1076133c`** (đợt 4 giai đoạn 2 đã vào), worktree `D:/FPT/FALL2026/Code/w6-spec`. Mọi `file:line` tính từ
  `src/modules/` nếu không ghi khác; đã mở từng file, không chạy test/build/DB.
- **Nguồn (thứ tự thẩm quyền):** (1) sổ QĐ `Docs/Decisions/project-decisions.md` tới `QĐ-120p` — chính: `QĐ-115am` (tách API), `QĐ-118b` (cắt
  đợt 6, giữ `/audit-actions`, lý do tham số, tải chính sách, `KPI-2`), `QĐ-115ar` (`expectedUpdatedAt` ở route mới), `QĐ-115an`, `QĐ-115ao`,
  `QĐ-115at`, `QĐ-117p`, `QĐ-116ba`, `QĐ-82k`, `QĐ-94m`, `QĐ-118d`, `QĐ-95a`; (2) `Docs/Research-AI/redesign-2026-11-21/DECISIONS.md` — **W5**
  (W5-scope, V5-Q1, V5-Q3/Q4, W5-K5) và **Phạm vi đợt 6** (W6-SCOPE-1 mở lại 4 operation _nên tách_, W6-SCOPE-2 bỏ route cũ, không
  `deprecated`); (3) BRD `FR-0.2`, `FR-3.9`, `FR-5.11`, `FR-8.2`, `FR-8.3`, `FR-8.12`; (4) phân tích `V5-solid-tach-api.md` (thước đo C1–C4,
  §3.2–3.3, §5, §6), `W5-tach-api.md`, `W1c-luat-kho-seat-ban-cuoi.md` §3.2, `O1-config-audit-super-admin.md` §2.2–2.3; (5) code `1076133c`;
  (6) khuôn `docs/reviews/redesign-w4-2026-11-25/` (SPEC, PLAN, CODE-PROMPT, SPLIT-2-LANES, SPLIT-JOIN-2), handoff
  `docs/reviews/coordinator-2026-11-28/HANDOFF-CHAT.md` §5 mục 4.
- **Kế hoạch:** [PLAN.md](PLAN.md) — gói G0 + **hai làn** **B** ‖ **C** (chia theo nơi file nằm, tập file rời nhau) + gói **M-MSG** giai đoạn 2; gói hóa đơn sớm nhất. Chủ làn do điều phối chỉ định.

## Mục lục

§1 Mục tiêu · §2 Phạm vi · §3 Đối chiếu code · §4 Bảng mục W6-xx · §5 Đặt tên và bỏ route · §6 Kiến trúc · §7 Hành vi đúng · §8 API · §9 FE và API
description · §10 Tương thích, test cũ, seed · §11 Test bắt buộc · §12 Câu hỏi Owner · §13 Ranh giới · §14 Tự chốt · §15 Đã áp review 1.0.

## 1. Mục tiêu

Mỗi route ghi làm **một hành động** với **một thân** mà type sinh cho FE nói đúng luật (V5 §2: SRP, ISP, DIP — trong repo này luật "bắt buộc khi
kiểu X" không vào được `required` vì `api-contract.md:246-249` cấm `anyOf`). Đợt 6 tách **9** operation (5 _phải tách_ còn lại — `subscriptionCreate` hoãn theo `W6A-3` — + 4 _nên tách_ mở lại),
**bỏ ngay** route bị thay (W6-SCOPE-2), và làm 4 việc giữ của `QĐ-118b`: `GET /audit-actions` + lọc tiền tố/nhiều hành động, lý do khi đổi tham
số, tải chính sách, `KPI-2` trung vị.

**Không đổi luật nghiệp vụ**: route mới gọi lại service/policy hiện có, chỉ khác controller + DTO (+ một tham số "kiểu mong đợi" ở service khi
route mang kiểu). Chỗ tách buộc chọn luật ⟹ câu `OQ-W6-n`.

**Thành công** khi: mỗi mục W6-xx có test chứng minh (unit đỏ trước; http/integration chạy thật trên CI GitHub); mọi route bị bỏ trả **404** và
vắng khỏi `openapi.json`; route đổi thân từ chối field cũ bằng 422 `VALIDATION_ERROR`; mỗi test nhánh lỗi khẳng định **mã + status**; số
operation `openapi-presentation.http-spec.ts` = **497** (479 − 7 + 25); CI full trên `feat/redesign-w6`: mọi spec
mới xanh, spec đỏ còn lại **cũng đỏ trên run `dev` nền** (so **từng tên test + thông điệp**); `prisma migrate diff` không drift.

## 2. Phạm vi

### 2.1. Trong phạm vi

Bảng §4 (16 mục W6-01 → W6-16).

### 2.2. Ngoài phạm vi

| Việc                                                                                             | Lý do                                                                                         |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `GET /ai/invocations`, Báo cáo ngoại lệ đầy đủ, xuất CSV Audit Trail                             | `QĐ-118b`(1)–(3)                                                                              |
| Gắn `deprecated` cho bất kỳ route nào                                                            | W6-SCOPE-2                                                                                    |
| Khai thuê bao `subscriptionCreate` — dọn thân (bỏ `kind`/đường một gói)                          | Owner W6A-3 = C: hoãn sang backlog (demo gần, FE nối được)                                    |
| Thông điệp vi/en cho mã ngoài phạm vi W6-16                                                      | nợ đợt 8                                                                                      |
| Số/giá theo từng dòng ở hóa đơn thuê bao                                                         | Owner W6A-2 = A: giữ `subscriptionLineIds` + một số lượng/giá                                 |
| Đổi thân `subscriptionRenewalRecordOutcome` (`POST /subscription-renewals/{id}/outcome`)         | V5 §3.4: một hành động; không thuộc 10 operation                                              |
| Phân trang lịch sử tham số; chỉ mục `audit_events.action`                                        | không có QĐ; ghi rủi ro hiệu năng (§14 T-W6-6)                                                |
| Trừ thời gian đứng chờ ở route từng Request `accessRequestTimingsGet`                            | chỉ route tổng hợp (`QĐ-116ba` nói chỉ số `KPI-2`)                                            |
| Seed hoàn thiện (dữ liệu demo mới), API description viết vào `Docs/Figma UI-UX/API-Integration/` | đợt 8 / bước sau đợt; lời gọi seed tới route bỏ/đổi **sửa trong đợt** (§10.3, _Owner W6A-16_) |

### 2.3. Giả định

1. `dev` `1076133c` có đủ đợt 1–4 (giai đoạn 1 + 2), PR bằng chứng cấp phát `#105` (`evidenceDocumentIds`), PR hóa đơn `QĐ-118d`
   (`subscriptionLineIds`). Gói G0 kiểm lại trên `origin/dev` mới nhất (PLAN cổng 0).
2. FE web là consumer duy nhất của các operation bị bỏ/đổi (grep `FE-web/app`; Mobile không gọi hook nào của 10 operation). FE sửa sau khi đợt 6
   deploy (W6-SCOPE-2).
3. Dữ liệu demo hoàn thiện ở đợt 8; migration duy nhất (W6-10) chỉ thêm cột nullable.
4. **Seed gọi HTTP** các route bỏ/đổi (`src/cli/seed/steps/*` qua `ctx.api.call` — §10.3): mỗi gói sửa lời gọi seed của route mình trong cùng
   commit (bài học "đổi DTO ⟹ grep seed cùng lượt"). Bản 1.0 ghi sai "seed gọi service".

## 3. Đối chiếu code: đã có / còn thiếu / phải bỏ

### 3.1. Đã có — **không** đặc tả lại

| Việc trong W5/V5/W1c §3.2                                          | `operationId` / chỗ trong code                                                                                                                               | Ghi chú                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Sổ số seat: ghi theo hãng (W1c `seat-changes` cửa `VENDOR_RECORD`) | `subscriptionLineSeatCorrection` — `catalog/subscription-line/correction/subscription-line-seats.controller.ts:36`                                           | đã tách 2 route như V5 đề nghị                  |
| Sổ số seat: giảm giữa kỳ                                           | `subscriptionLineSeatReduction` — cùng file `:89`                                                                                                            |                                                 |
| Mua n seat                                                         | `subscriptionLineSeatPurchase` — `licensing/seat-purchase/seat-purchases.controller.ts:26`                                                                   |                                                 |
| Sổ số seat phân trang                                              | `subscriptionLineSeatChangeList` — `catalog/subscription-line/subscription-lines.controller.ts:166`                                                          | V5-Q4 (b)                                       |
| Thêm dòng / **sửa giá dòng**                                       | `subscriptionLineAdd` `:79`, `subscriptionLineUpdate` `:110` (cùng file, `expectedUpdatedAt` bắt buộc — `subscription-line.dto.ts:18-24`)                    | V5 nhóm F                                       |
| Lô khóa                                                            | `licenseLotCreate` — `licensing/license-lot/license-lot-create.controller.ts:105`; `licenseLotUpdate` — `catalog/license-lot/license-lots.controller.ts:100` |                                                 |
| Nhập khóa vào lô                                                   | `licenseLotKeyImport` — `licensing/license-key/license-lot-keys.controller.ts:33`                                                                            | route cũ `licenseKeyImport` còn — OQ-W6-9       |
| Workspace                                                          | `workspaceCreate` — `catalog/workspace/workspaces.controller.ts:90`, `workspaceAdminsSet` `:187`                                                             |                                                 |
| Đổi IT phụ trách thuê bao                                          | `subscriptionResponsibleItAdminChange` — `catalog/subscription/responsible/subscription-responsible.controller.ts:33`                                        | đã ra khỏi `PATCH`                              |
| P18 đợt 3: gia hạn theo dòng                                       | `lines[]` ở `subscription-renewal.dto.ts:96-158`, `nextPeriod.lines` `:32-68`                                                                                | **chưa** tách tiếp tục/hủy — W6-07              |
| Chặn `purchasedQuantity`, `isPrimaryForPlan` ở `PATCH`             | `assertUpdateWritesNoRetiredField` — `catalog/subscription/subscription.policy.ts:342-348`                                                                   | chỉ chặn lúc chạy; field còn trong thân — W6-06 |
| Chặn `PERPETUAL`, `K1` khi khai thuê bao                           | `assertDeclarable` — `subscription.policy.ts:354-356`                                                                                                        | `kind` còn trong thân — W6-05                   |
| `DUPLICATE` qua `transitions`                                      | `HANDLING_TARGETS` — `licensing/saas-issue/saas-issue.policy.ts:94-105` (⟹ `INVALID_TRANSITION`)                                                             | route riêng `saasIssueMarkDuplicate` có         |
| Trung vị `KPI-2` (hàm thuần)                                       | `medianSeconds` — `requests/timing/request-timing.policy.ts:153-166`                                                                                         | **chưa có route**, chưa ai gọi — W6-13          |

### 3.2. Còn thiếu (đợt 6 làm)

| Operation hiện tại                                                                                            | Chỗ vi phạm                                                                                                                                                                                                           | Điểm V5                   | Mục   |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----- |
| `provisioningTaskComplete` `POST /provisioning-tasks/{id}/complete`                                           | `licensing/provisioning/provisioning.dto.ts:57-70` (mỗi kiểu một field khác; `evidence` `default('')`); task `EXTEND` cũng đi route này (`tasks/provisioning-grant-completion.service.ts:77-81`)                      | C1 C3 C4                  | W6-02 |
| `provisioningTaskCompleteRevocation` `POST …/{id}/revocation-completion`                                      | `provisioning.dto.ts:88-108`; `completion` 5 giá trị nhưng mỗi kiểu một/hai (`revocation.policy.ts:75-88`)                                                                                                            | C1 C3 C4                  | W6-03 |
| `purchaseInvoiceSubmit` `POST /purchase-invoices`, `purchaseInvoicePreview` `POST /purchase-invoices/preview` | `link` XOR ba ngả là `.refine` (`requests/purchase-invoice/purchase-invoice.dto.ts:28-70`)                                                                                                                            | C1 C3 C4                  | W6-01 |
| `subscriptionCreate` `POST /subscriptions`                                                                    | `planId` XOR `lines` (`catalog/subscription/subscription.service.ts:164-176`), `kind` server biết, 6 field một gói (`subscription.dto.ts:53-80`)                                                                      | C1 C3 C4                  | W6-05 |
| `subscriptionUpdate` `PATCH /subscriptions/{id}`                                                              | 3 field bị từ chối + giá/min theo dòng (`subscription.dto.ts:82-121`)                                                                                                                                                 | C3 C4                     | W6-06 |
| `subscriptionRenewalPropose` `POST /subscription-renewals`                                                    | tiếp tục ↔ hủy chung thân, `superRefine` (`subscription-renewal.dto.ts:109-158`)                                                                                                                                      | C3 C4                     | W6-07 |
| `outOfProcessCaseClose` `POST /out-of-process-cases/{id}/closure`                                             | `RECORD_SPENT` (Finance, tiền) ↔ `REVOKED` (IT) chung thân (`usage/vendor-account-review-queue/vendor-account-review.dto.ts:48-73`; vai ở `usage/vendor-account-review/out-of-process-case-closure.service.ts:62-67`) | C2 C3 C4                  | W6-04 |
| `personnelNoticeRecord` `POST /personnel-notices/{id}/recording`                                              | `event` gộp field ba sự kiện (`personnel/notice/notice.dto.ts:33-49`; bảng `SHAPES` `notice.policy.ts:105-125`)                                                                                                       | C1 C3 C4                  | W6-08 |
| `saasIssueTransition` `POST /saas-issues/{id}/transitions`                                                    | `resolution` chỉ cho `RESOLVED` (`saas-issue.dto.ts:45-51`, `saas-issue.policy.ts:108-117`)                                                                                                                           | C4                        | W6-09 |
| `operatingParameterSet` `PUT /operating-parameters/{key}`                                                     | thân chỉ `{ value }` (`operating-parameters/operating-parameters.dto.ts:11`), bảng không có cột lý do (`prisma/models/operating-parameters.prisma:3-13`)                                                              | — (`QĐ-115an`)            | W6-10 |
| `auditEventList` `GET /audit-events`                                                                          | `action` khớp đúng một giá trị (`audit/audit-event.dto.ts:23`, `audit/audit-filter.repo.ts:22-28`); không danh mục                                                                                                    | — (`QĐ-115ao`)            | W6-11 |
| (không có) tải chính sách                                                                                     | `policyGet` trả JSON (`policies/reading/policy-reading.controller.ts:66-95`)                                                                                                                                          | — (`QĐ-115at`, `QĐ-117p`) | W6-12 |
| (không có) `KPI-2` tổng hợp                                                                                   | `accessRequestTimingsGet` chỉ từng Request (`requests/timing/request-timings.controller.ts:26-28`)                                                                                                                    | — (`QĐ-116ba`)            | W6-13 |

### 3.3. Phải bỏ (W6-SCOPE-2 — không `deprecated`; hai dòng cuối theo Owner W6A-9)

| Operation bỏ                         | Thay bằng                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------- |
| `provisioningTaskComplete`           | 5 route `…-completion` (4 kiểu cấp + `extension-completion`) (W6-02)                        |
| `provisioningTaskCompleteRevocation` | 4 route `…-revocation` (W6-03)                                                              |
| `purchaseInvoiceSubmit`              | 3 route `POST /purchase-invoices/request`, `/subscription`, `/license-lot` (W6-01)          |
| `purchaseInvoicePreview`             | 3 route `…/preview` (W6-01)                                                                 |
| `personnelNoticeRecord`              | 3 route `…-recording` (W6-08)                                                               |
| `licenseKeyImport`                   | `POST /license-lots/{id}/keys` (đã có) (W6-14)                                              |
| `planWorkspaceProfileSet`            | `POST /workspaces`, `PATCH /workspaces/{id}`, `PUT /workspaces/{id}/admins` (đã có) (W6-14) |

Field bỏ khỏi thân (route giữ path — "đổi thân tại chỗ", V5 §6): `subscriptionUpdate` (W6-06), `subscriptionRenewalPropose` (W6-07), `outOfProcessCaseClose` (W6-04),
`saasIssueTransition` (W6-09), `planCreate`/`planUpdate`/`applicationCreate` (W6-15); `operatingParameterSet` đổi thân bằng _thêm_ `reason` (W6-10). `subscriptionCreate` (W6-05)
**không** đổi (W6A-3 = C).

**Số đếm:** đã có 14 việc (§3.1); còn thiếu 13 mục = **25 operation mới** + **8 operation đổi thân** (`subscriptionUpdate`, `subscriptionRenewalPropose`,
`outOfProcessCaseClose`, `saasIssueTransition`, **`planCreate`, `planUpdate`, `applicationCreate`, `operatingParameterSet`**; **không tính** `subscriptionCreate` — W6A-3 = C, không
đổi) + 2 đổi thêm trường (`auditEventList`, `operatingParameterHistory`); bỏ **7** operation (5 + 2 route cũ W6-14). Tổng 479 − 7 + 25 = **497** (đổi thân không đổi số operation).
**Số theo gói (PLAN §1):** nhánh `inv` **483** (+4) · `b` **495** (+16: 21 mới − 5 bỏ) · `c` **481** (+2: 4 mới − 2 bỏ;
485 sau `git merge origin/dev` có INV) · J **497** · M-MSG **497** (+0); chuỗi lịch sử `479 → 483 (INV) → 495 (B) → 497 (C)`. Lệch ⟹ dừng.

## 4. Bảng mục W6-xx

| Mục   | Nội dung                                                                                  | Nguồn                                                     | Cỡ  | Gói (PLAN) | Làn             |
| ----- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------- | --- | ---------- | --------------- |
| W6-01 | Hóa đơn: 3 route gửi + 3 route xem trước theo đích; bỏ 2 route cũ                         | `QĐ-115am`, V5 §5 D                                       | M   | B-INV      | B (sớm nhất)    |
| W6-02 | Hoàn tất cấp: 4 route theo kiểu + 1 route gia hạn quyền; bỏ `provisioningTaskComplete`    | `QĐ-115am`, W5-K5                                         | M   | B-PROV-G   | B               |
| W6-03 | Hoàn tất thu hồi: 4 route theo kiểu; bỏ `provisioningTaskCompleteRevocation`              | `QĐ-115am`, W5-K5                                         | M   | B-PROV-R   | B               |
| W6-04 | Ca ngoài quy trình: ghi tiền (Finance), thu hồi (IT), đóng (báo/nhầm)                     | W6-SCOPE-1, V5 §3.3                                       | S   | B-OOP      | B               |
| W6-05 | Khai thuê bao — **không làm đợt 6** (W6A-3 = C), backlog                                  | `QĐ-115am`; Owner 29/11                                   | —   | —          | —               |
| W6-06 | Sửa thuê bao: thân chỉ điều khoản kỳ + `expectedUpdatedAt`                                | `QĐ-115am`, `QĐ-115ar`; _Owner W6A-4, W6A-5_              | M   | C-SUBU     | C               |
| W6-07 | Điểm điều chỉnh: tiếp tục ↔ hủy hai route                                                 | W6-SCOPE-1, V5 §5 B; _Owner W6A-7_                        | M   | C-REN      | C               |
| W6-08 | Ghi thông báo nhân sự: 3 route theo sự kiện; bỏ `personnelNoticeRecord`                   | W6-SCOPE-1                                                | S   | B-NOTICE   | B               |
| W6-09 | Phiếu báo lỗi SaaS: route giải quyết riêng; `transitions` thu hẹp                         | W6-SCOPE-1                                                | S   | B-SAAS     | B               |
| W6-10 | Lý do bắt buộc khi đổi tham số; lịch sử hiện người đổi + lý do                            | `QĐ-115an`, `FR-8.2`                                      | S   | C-PAR      | C               |
| W6-11 | `GET /audit-actions`; lọc `action` nhiều giá trị + tiền tố                                | `QĐ-115ao`, `QĐ-118b`; T-W6-17; _Owner W6A-17_            | M   | C-AUD      | C               |
| W6-12 | Tải chính sách Markdown/HTML, chỉ bản đã xuất bản                                         | `QĐ-115at`, `QĐ-117p`; T-W6-18                            | S   | C-POL      | C               |
| W6-13 | `KPI-2` trung vị tổng hợp                                                                 | `QĐ-82k`, `QĐ-116ba`, `QĐ-94m`, `FR-5.11`; _Owner W6A-12_ | M   | C-KPI2     | C               |
| W6-14 | Bỏ `licenseKeyImport`, `planWorkspaceProfileSet` (route thay đã có)                       | Owner W6A-9; `QĐ-115am`                                   | S   | C-LEGACY   | C               |
| W6-15 | Dọn thân `planCreate`/`planUpdate` (bỏ `pricingModel`, object con `k4`); `K3` bỏ khỏi API | Owner W6A-10, W6A-18; `QĐ-115am`, V5-Q3                   | M   | C-PLAN     | C               |
| W6-16 | Thông điệp vi/en theo `Accept-Language` cho lỗi + thành công (phạm vi §7.16)              | Owner 29/11; _chờ OQ-W6-20_                               | M   | M-MSG      | M (giai đoạn 2) |

## 5. Quy tắc đặt tên và bỏ route

1. Tên theo **việc**, không theo mã kiểu (V5 §6): `personal-` (`K1`), `seat-` (`K2`), `key-` (`K4`), `internal-` (`K5`), `extension-` (task `EXTEND`).
   Không `K1`/`K2` trong URL.
2. Hành động trên resource: `POST /<resource>/{id}/<danh-từ-hành-động>`; tạo theo biến thể: đoạn con sau collection (`/purchase-invoices/request`).
3. `operationId` = `<resource><Hành động><Biến thể>` (`provisioningTaskCompleteSeat`, `purchaseInvoiceSubmitRequest`). `summary` ≤ 70 ký tự, khác nhau.
4. Route **mới không nhận** field mà server suy được (`kind`, `completion` của kiểu chỉ có một cách, `to: RESOLVED`).
5. **Bỏ route** = xóa handler + DTO không còn dùng + mục manifest/ví dụ; route trả 404 như mọi route không tồn tại (tiền lệ
   `test/http/licensing/service-accounts-removed.http-spec.ts:63-69`). Không giữ song song, không `deprecated`.
6. **Đổi thân tại chỗ** (giữ path + `operationId`): field cũ không còn ⟹ 422 `VALIDATION_ERROR` (Zod strict); mô tả OpenAPI nói route mới cho hành
   động đã tách ra. Đây là thay đổi phá vỡ (`api-contract.md:260`) — ghi ở §9.
7. Message thành công: route tách **dùng lại message** của operation cũ (T-W6-3); route hoàn toàn mới có message riêng (§8.4).

## 6. Kiến trúc

Không cạnh module mới, không extension point mới, không dependency npm mới. Trần: 500 dòng code/file, **25 file/thư mục** (kể cả spec), 2 cấp
thư mục dưới module (`docs/rules/module-structure.md:61`, `:243`). Đếm trên `1076133c`:

| Capability                                            | Số file      | Đặt route mới ở đâu                                                                                                                               | Ghi chú                                                                                                                         |
| ----------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `requests/purchase-invoice/`                          | **25** (đầy) | **nhóm mới `submission/`** (đã duyệt trước, xem dưới bảng)                                                                                        | gốc còn 23 file sau khi chuyển                                                                                                  |
| `licensing/provisioning/tasks/`                       | 23           | **mới** `provisioning-completions.controller.ts` (5 handler) + `provisioning-completion.dto.ts` ⟹ 25 (đầy)                                        | `provisioning-tasks.controller.ts` (454 dòng) chỉ **bỏ** handler `complete`; gốc `licensing/provisioning/` đã 25 file — chỉ sửa |
| `licensing/provisioning/revocation-completion/`       | 5            | sửa `revocation-tasks.controller.ts` (146: −1, +4); **mới** `revocation-completion.dto.ts`                                                        |                                                                                                                                 |
| `licensing/subscription-renewal/`                     | 24           | sửa tại chỗ controller (355) + dto                                                                                                                |                                                                                                                                 |
| `licensing/saas-issue/`                               | 24           | sửa tại chỗ controller (352) + dto                                                                                                                |                                                                                                                                 |
| `catalog/subscription/`                               | 24           | sửa tại chỗ                                                                                                                                       |                                                                                                                                 |
| `usage/vendor-account-review-queue/`                  | 6            | sửa tại chỗ controller (135) + dto                                                                                                                |                                                                                                                                 |
| `personnel/notice/`                                   | 14           | sửa tại chỗ controller (314) + dto                                                                                                                |                                                                                                                                 |
| `audit/` (module phẳng)                               | 15           | **mới** `audit-actions.controller.ts` + file danh mục (+spec)                                                                                     | `audit-http.module.ts` thêm controller                                                                                          |
| `operating-parameters/` (phẳng)                       | 18           | sửa tại chỗ                                                                                                                                       | `prisma/models/operating-parameters.prisma` + migration                                                                         |
| `policies/reading/`                                   | 5            | handler mới trong `policy-reading.controller.ts` (133); **mới** renderer `policy-document.policy.ts` (+spec)                                      |                                                                                                                                 |
| `requests/timing/`                                    | 6            | handler mới trong `request-timings.controller.ts` (80)                                                                                            | provider sẵn ở `requests.module.ts:266`, `:406`                                                                                 |
| `licensing/license-key/`                              | 22           | chỉ **bỏ** handler `import` của `license-keys.controller.ts` + `LicenseKeyService.import` (W6-14)                                                 |                                                                                                                                 |
| `catalog/plan/`                                       | 22           | bỏ handler `setWorkspaceProfile` (`plans.controller.ts:197`), `plan-workspace.service.ts` (+spec) nếu không còn ai dùng (W6-14); thân gói (W6-15) |                                                                                                                                 |
| `src/app/messages/` (mới), `src/infrastructure/http/` | —            | bảng thông điệp + cổng DI; sửa `filters/http-exception.filter.ts`, `interceptors/success-envelope.interceptor.ts` (W6-16)                         | không cạnh module mới                                                                                                           |

- **Hóa đơn — chỗ đặt file (đã duyệt trước, R4):** controller hiện 301 dòng, +6 handler sát trần 500, thư mục gốc đủ 25 file ⟹ tạo **nhóm**
  `requests/purchase-invoice/submission/` (2 cấp: capability → nhóm, `module-structure.md:61`): **chuyển** `purchase-invoice-submission.service.ts`
  (+spec) vào nhóm làm điểm vào nhóm (đúng tên `<capability>-<group>.service.ts`, `module-structure.md:62-66`), **mới**
  `submission/purchase-invoice-submissions.controller.ts` (6 handler) và `submission/purchase-invoice-submission.dto.ts` (3 thân). Gốc 25 − 2 = 23.
  `purchase-invoices.controller.ts` chỉ **bỏ** `preview`/`submit`, giữ `resubmit`, `list`, `missing`, `get`. Chuyển file là refactor: chỉ đổi
  đường import, không đổi thân service (LUẬT 2 `Kiểm giữ:`); controller mới đăng ký ở `requests/requests-http.module.ts` (gói B-INV duy nhất sửa).
- **Kiểm kiểu** (W6-02, W6-03, W6-08). Khung task (`licensing/provisioning/provisioning-task-frame.service.ts:58`, `:78`) có `check` **đồng bộ** và
  `ProvisioningTaskRecord` không mang `provisioningType`; kiểu chỉ đọc được trong `write` (`tasks/provisioning-grant-completion.service.ts:82`,
  `revocation-completion/revocation-completion.service.ts:76`). Vì vậy: kiểm kiểu là **lệnh đầu tiên của `write`** (cấp: đầu
  `ProvisioningGrantCompletionService.write`, trước `evidenceFiles.attach` `provisioning-grant-completion.service.ts:68`; thu hồi: đầu `write`
  `revocation-completion.service.ts:62`, trước `files.attach` `:63` và `assertNotBefore` `:74`), đọc kiểu bằng reader
  sẵn có của chính service (`sharedPool.provisioningTypeOf` / `aftermath.planOf`), task `EXTEND` có kiểu hoàn tất `EXTEND`. Hệ quả thứ tự lỗi
  (ghi vào test): Zod → `cleanEvidence` ngoài tx (`tasks/provisioning.service.ts:175`, nên `PROVISIONING_TASK.EVIDENCE_REQUIRED` **thắng**
  `KIND_MISMATCH` ở hoàn tất cấp) → khóa → IT phụ trách → `check` (cấp/thu hồi, trạng thái) → **kiểu** → phần còn lại. Thông báo nhân sự: kiểm
  trong tx sau `waiting(...)` (`notice-handling.service.ts:83`). Lệch ⟹ `…KIND_MISMATCH` (_Owner W6A-6_); không đổi thứ tự khóa.
- **DI bắt buộc:** không `@Optional()`, không phụ thuộc `?`, không fallback. Service CLI `--from-notice` gọi `NoticeHandlingService.record`
  (`personnel/notice/notice-handling.service.ts:81`) **giữ nguyên** chữ ký; route mới gọi method mới `recordAs(actor, id, expected, input)`.
- Đăng ký controller: `licensing/licensing.module.ts` (chỉ B-PROV-G thêm 1 dòng), `requests/requests-http.module.ts` (chỉ B-INV),
  `audit/audit-http.module.ts` (C-AUD). Không sửa `catalog.module.ts`, `personnel.module.ts`, `usage.module.ts`, `policies.module.ts`.

## 7. Hành vi đúng

Mỗi bảng ca là test **bắt buộc**; mã lỗi khẳng định bằng `toBe`, kết quả bằng `toEqual`. Vai/phạm vi giữ đúng route cũ (IT phụ trách theo
`QĐ-118d` ở task cấp/thu hồi, phiếu báo lỗi; Super Admin ở thông báo nhân sự).

### 7.1. W6-02 Hoàn tất cấp (`licensing/provisioning`)

Năm route, `@RequireRoles('IT_ADMIN')` như cũ (`tasks/provisioning-tasks.controller.ts:198-199`), status/response `TaskResponseDto` như cũ,
message `PROVISIONING_TASK.COMPLETED`. Mỗi route gọi `ProvisioningService.complete` (`tasks/provisioning.service.ts:165-205`) + kiểu mong đợi
(`'K1' | 'K2' | 'K4' | 'K5' | 'EXTEND'`). Task `EXTEND` (gia hạn quyền, tạo ở `tasks/provisioning-extension.service.ts:59`) hoàn tất qua nhánh
`writeExtension` (`tasks/provisioning-grant-completion.service.ts:50-60`, `:77-81`) — nhánh đó **từ chối** `k1Checklist` và `licenseKeyId`
(`:56-57`), nên cần route riêng (ca hiện có `test/integration/licensing/renewal-request.integration-spec.ts:105-109`).

| Route                                               | Kiểu                         | Thân (strict)                                                                                         |
| --------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `POST /provisioning-tasks/{id}/personal-completion` | `K1`                         | `k1Checklist` (**bắt buộc**), `evidence?` (≤ `EVIDENCE_MAX_LENGTH`), `evidenceDocumentIds?` (≤ 20)    |
| `POST …/seat-completion`                            | `K2`                         | `evidence` (**bắt buộc**, 1…max), `evidenceDocumentIds?`                                              |
| `POST …/key-completion`                             | `K4`                         | `licenseKeyId` (**bắt buộc**), `evidence`, `evidenceDocumentIds?`                                     |
| `POST …/internal-completion`                        | `K5`                         | `evidence`, `evidenceDocumentIds?`                                                                    |
| `POST …/extension-completion`                       | task `EXTEND` (mọi kiểu gói) | `evidence` (**bắt buộc**), `evidenceDocumentIds?` — `operationId` `provisioningTaskCompleteExtension` |

| Ca  | Vào                                                                               | Ra                                                                                                                                                                                       |
| --- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | đúng kiểu, IT phụ trách, task đang làm                                            | 200, như route cũ cùng dữ liệu (task `COMPLETED`, audit, quyền/seat như cũ)                                                                                                              |
| B   | `seat-completion` trên task `K4` (mọi cặp lệch 5×5 gồm `EXTEND`, `it.each` 20 ca) | 409 `PROVISIONING_TASK.KIND_MISMATCH` `details { expected: 'K2', actual: 'K4' }`; task `EXTEND` gọi route kiểu ⟹ `actual: 'EXTEND'`; không ghi gì (kể cả tệp bằng chứng) (_Owner W6A-6_) |
| B2  | task `EXTEND` gọi `extension-completion`                                          | 200, quyền được gia hạn như route cũ (`reportExtended`) — ca của `renewal-request.integration-spec.ts:109` chuyển sang route này                                                         |
| B3  | `evidence` `"   "` **và** sai kiểu                                                | 422 `PROVISIONING_TASK.EVIDENCE_REQUIRED` (làm sạch bằng chứng chạy ngoài tx, trước khóa — §6)                                                                                           |
| C   | task là việc thu hồi                                                              | 409 `PROVISIONING_TASK.IS_REVOCATION` (như cũ)                                                                                                                                           |
| D   | `evidence` `"   "` ở `seat-completion`                                            | 422 `PROVISIONING_TASK.EVIDENCE_REQUIRED` (trim ở service như cũ)                                                                                                                        |
| E   | `personal-completion` checklist thiếu bước                                        | 422 `PROVISIONING.K1_CHECKLIST_INCOMPLETE` (như cũ)                                                                                                                                      |
| F   | `key-completion` khóa không thuộc kho của gói / đã dùng                           | mã `PROVISIONING.KEY_*` như cũ                                                                                                                                                           |
| G   | IT không phụ trách phòng (IT2)                                                    | 403 `PROVISIONING.NOT_IN_CHARGE` (như cũ, `QĐ-118d`)                                                                                                                                     |
| H   | gửi `licenseKeyId` ở `seat-completion`; gửi `completion`/`kind`                   | 422 `VALIDATION_ERROR`                                                                                                                                                                   |
| I   | `POST /provisioning-tasks/{id}/complete`                                          | 404                                                                                                                                                                                      |

Thứ tự kiểm (§6): Zod → `cleanEvidence` (ngoài tx) → khóa task → IT phụ trách → `check` (`assertNotRevocationTask`, `nextStatus`) → **kiểu**
(lệnh đầu của `write`) → tệp bằng chứng → thân. Ca B và C cùng lúc (task thu hồi `K2` gọi `seat-completion`) ⟹ `IS_REVOCATION` (T-W6-15). Task
`K3` cũ (không cấp được — `provisioning.policy.ts:109-111`) ⟹ `KIND_MISMATCH` `actual: 'K3'` ở mọi route (_Owner W6A-18_).

### 7.2. W6-01 Hóa đơn (`requests/purchase-invoice`) — gói làm sớm nhất

Sáu route `@RequireRoles('IT_ADMIN')`; gửi 201 `PURCHASE_INVOICE.SUBMITTED` (`{ invoice }` như cũ), xem trước 200 `PURCHASE_INVOICE.PREVIEWED`
(`@HttpCode(OK)` như `purchase-invoices.controller.ts:167-168`). Controller dựng `form.link` từ field của route rồi gọi **cùng**
`PurchaseInvoiceSubmissionService` (`submit`/`preview`) — service, plan, policy, repo **không đổi**.

_Đầu hóa đơn_ (chung 3 route, = `invoiceFields` `purchase-invoice.dto.ts:72-97` hiện có): `vendorInvoiceNumber`, `issuedOn`,
`servicePeriodMonth`, `quantity`, `unitPriceOriginal`, `netAmount`, `deductibleTax?`, `nonDeductibleTax?`, `paymentSource`; route gửi thêm
`documentIds` (1…20).

| Route (gửi · xem trước)                                           | `operationId`                                                              | Field liên kết ở gốc thân                                                         | Tương đương `link` cũ                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `POST /purchase-invoices/request` · `…/request/preview`           | `purchaseInvoiceSubmitRequest` · `purchaseInvoicePreviewRequest`           | `requestId`, `provisioningTaskId?`                                                | `{ requestId, provisioningTaskId? }`                          |
| `POST /purchase-invoices/subscription` · `…/subscription/preview` | `purchaseInvoiceSubmitSubscription` · `purchaseInvoicePreviewSubscription` | `subscriptionId`, `seatPurchaseId?`, `subscriptionLineIds?` (1…20, `uniqueItems`) | `{ subscriptionId, seatPurchaseId? \| subscriptionLineIds? }` |
| `POST /purchase-invoices/license-lot` · `…/license-lot/preview`   | `purchaseInvoiceSubmitLicenseLot` · `purchaseInvoicePreviewLicenseLot`     | `licenseLotId`                                                                    | `{ licenseLotId }`                                            |

- Tên `request` theo Owner W6A-1 = A: nhận mọi Request như hôm nay (không `/personal`).
- `seatPurchaseId` và `subscriptionLineIds` không cùng lúc: luật hai field duy nhất còn lại, giữ `.refine` + `description` (một điểm — đa hình tự
  nhiên, V5 §2). `subscriptionLineIds` theo `QĐ-118d`, không đổi thành số/giá từng dòng (_Owner W6A-2_).
- `purchaseInvoiceResubmit` giữ **một** route (thân không có liên kết — V5 §4 _tách quá tay_).

| Ca  | Vào                                                                                                        | Ra                                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| A   | ba route, mỗi route một hóa đơn `K1` (Request) / `K2` (thuê bao, `subscriptionLineIds` 2 dòng) / `K4` (lô) | 201; dòng `purchase_invoices` có `link_kind`, nhãn, cờ, số tiền, Cost Center **đúng như** gửi qua `link` cũ (khẳng định từng cột)    |
| B   | ba route xem trước cùng dữ liệu                                                                            | 200; không ghi gì (đếm bảng trước/sau)                                                                                               |
| C   | `request` với Request `K2` đã có lần mua seat                                                              | 409 `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED` `details.seatPurchaseIds` (như cũ)                                                     |
| D   | `subscription` có cả `seatPurchaseId` và `subscriptionLineIds`                                             | 422 `VALIDATION_ERROR`                                                                                                               |
| E   | `subscription` gửi `requestId` / `license-lot` gửi `subscriptionId` / thân có `link`                       | 422 `VALIDATION_ERROR`                                                                                                               |
| F   | IT không phụ trách thuê bao/lô/phòng                                                                       | mã phạm vi như cũ (`PURCHASE_INVOICE.NOT_RESPONSIBLE` 403 / `LINK_NOT_FOUND` 404 — truy vết `purchase-invoices.controller.ts:39-53`) |
| G   | số hóa đơn trùng của cùng hãng                                                                             | 409 `PURCHASE_INVOICE.NUMBER_TAKEN` (như cũ)                                                                                         |
| H   | `POST /purchase-invoices`, `POST /purchase-invoices/preview`                                               | 404                                                                                                                                  |
| I   | `subscriptionLineIds` trùng phần tử                                                                        | 422 `VALIDATION_ERROR`; schema có `uniqueItems: true` (thêm vào `UNIQUE_ARRAYS` của `openapi-request-rules.http-spec.ts:29-33`)      |

### 7.3. W6-04 Ca ngoài quy trình (`usage`)

Ba route; mọi route gọi `OutOfProcessCaseClosureService.close(actor, id, input)` (`usage/vendor-account-review/out-of-process-case-closure.service.ts:54`)
với `outcome` do route đặt. Response/message như cũ (`OUT_OF_PROCESS_CASE.CLOSED`).

| Route                                                | `operationId`                 | Vai (_Owner W6A-8_)   | Thân                                                                                                 |
| ---------------------------------------------------- | ----------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| `POST /out-of-process-cases/{id}/spend-recording`    | `outOfProcessCaseRecordSpend` | `FINANCE`             | `note`, `documentIds` (1…max), `amount`, `costCenterId` (uuid \| `UNALLOCATED`) — mọi field bắt buộc |
| `POST /out-of-process-cases/{id}/revocation`         | `outOfProcessCaseRevoke`      | `IT_ADMIN`            | `note`, `renewalCancelled: true` (literal, bắt buộc), `documentIds` (1…max)                          |
| `POST /out-of-process-cases/{id}/closure` (đổi thân) | `outOfProcessCaseClose`       | `FINANCE`, `IT_ADMIN` | `outcome` ∈ {`FALSE_ALARM`, `REPORT_ONLY`}, `note`                                                   |

| Ca  | Vào                                                | Ra                                                                                                                                                                                                                               |
| --- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | Finance ghi tiền ca trên tài sản công ty           | case **vẫn OPEN** có tiền (như cũ `:79-81`); khoản chi ghi đúng số, Cost Center (integration DB, khẳng định bảng chi)                                                                                                            |
| B   | IT thu hồi sau khi Finance đã ghi tiền             | case `CLOSED REVOKED`, tiền giữ, chứng từ nối (`moneyOf`)                                                                                                                                                                        |
| C   | IT gọi `spend-recording`; Finance gọi `revocation` | 403 `AUTHORIZATION.FORBIDDEN` (A)                                                                                                                                                                                                |
| D   | `closure` với `RECORD_SPENT`/`REVOKED`/`amount`    | 422 `VALIDATION_ERROR`                                                                                                                                                                                                           |
| E   | `closure` `FALSE_ALARM` khi đã có tiền             | 422 `OUT_OF_PROCESS_CASE.SPEND_RECORDED` (như cũ)                                                                                                                                                                                |
| F   | ca không trên tài sản công ty gọi `revocation`     | 422 `OUT_OF_PROCESS_CASE.REVOKE_NOT_ALLOWED` (như cũ)                                                                                                                                                                            |
| G   | Finance ghi tiền ca **không** phải tài sản công ty | 200, **đóng** ngay `CLOSED RECORD_SPENT` (nhánh rẽ giữ-mở chỉ khi `companyAsset === true` — `out-of-process-case-closure.service.ts:81`); tiền + Cost Center ghi đúng (integration DB, khẳng định bảng chi và `closed_*` của ca) |

### 7.4. W6-03 Hoàn tất thu hồi (`licensing/provisioning/revocation-completion`)

Bốn route, vai/response như cũ (`revocation-tasks.controller.ts:74-97`), message `PROVISIONING_TASK.REVOCATION_COMPLETED`. Route đặt `completion`
(trừ `seat-`): gọi `RevocationCompletionService` (`revocation-completion.service.ts`) + kiểu mong đợi; `planCompletion`, `planKeyReturn`
(`revocation.policy.ts:136-227`) không đổi. Kiểm kiểu là lệnh đầu của `write` (`revocation-completion.service.ts:62`), trước `files.attach`
(`:63`) và `assertNotBefore` (`:74`) — §6.

| Route                             | `operationId`                                | Kiểu | `completion`                                                   | Thân                                                                                                                          |
| --------------------------------- | -------------------------------------------- | ---- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `POST …/{id}/personal-revocation` | `provisioningTaskCompleteRevocationPersonal` | `K1` | `RENEWAL_CANCELLED` (route đặt)                                | `paidThroughOn`, `accessState`, `accessCutOn?`, `accessEvidence?`, `k1Checklist`, `evidence`, `note?`, `evidenceDocumentIds?` |
| `POST …/seat-revocation`          | `provisioningTaskCompleteRevocationSeat`     | `K2` | `outcome` ∈ {`ACCOUNT_REMOVED`, `ALREADY_GONE`} → `completion` | `outcome`, `evidence?`, `note?`, `evidenceDocumentIds?`                                                                       |
| `POST …/key-revocation`           | `provisioningTaskCompleteRevocationKey`      | `K4` | `KEY_DEACTIVATED`                                              | `evidence`, `keyDisposition?`, `withdrawalReason?`, `note?`, `evidenceDocumentIds?`                                           |
| `POST …/internal-revocation`      | `provisioningTaskCompleteRevocationInternal` | `K5` | `OFF_SYSTEM_REVOKED`                                           | `evidence`, `note?`, `evidenceDocumentIds?`                                                                                   |

- `paidThroughOn`, `accessState`, `k1Checklist` **bắt buộc** trong schema `personal-revocation` (hôm nay là luật policy `PAID_THROUGH_REQUIRED`,
  `ACCESS_STATE_REQUIRED`, `K1_CHECKLIST_INCOMPLETE`): thiếu ⟹ 422 `VALIDATION_ERROR` thay mã riêng — **Tự chốt T-W6-16** (cùng status 422; mã
  riêng vẫn ra khi giá trị sai, ví dụ `accessCutOn` sau hôm nay ⟹ `REVOCATION.ACCESS_STATE_INVALID`).
- `keyDisposition` giữ **tùy chọn** ở schema: seat `K4` cấp trước kho khóa không có khóa (`revocation.policy.ts:136-152`) — luật điều kiện, ghi
  `description`.
- `ALREADY_GONE` cần `note` (`:188`) — luật điều kiện, ghi `description`.

Ca: A đúng kiểu ⟹ 200, assignment kết thúc đúng `endOn` như cũ (K1: `min(paidThroughOn, accessCutOn)`; K2/K5: hôm nay; integration DB khẳng định
`valid_until` và giải phóng cam kết như route cũ — ca tiền); B 12 cặp lệch ⟹ 409 `PROVISIONING_TASK.KIND_MISMATCH`, không tệp bằng chứng nào
được gắn; C task không phải thu hồi ⟹ 409
`PROVISIONING_TASK.NOT_REVOCATION`; (kiểu mong đợi của hoàn tất thu hồi **không có** `EXTEND` — `RevocationCompletionService.complete` nhận `Exclude<TaskCompletionKind, 'EXTEND'>`; task thu hồi của gói `K3` cũ ⟹ cùng `KIND_MISMATCH` `actual: 'K3'` như §7.1); D `seat-revocation` `ALREADY_GONE` không `note` ⟹ 422 `REVOCATION.NOTE_REQUIRED`; E `key-revocation`
`WITHDRAW` không lý do ⟹ 422 `REVOCATION.WITHDRAWAL_REASON_REQUIRED`; F gửi `completion` ⟹ 422 `VALIDATION_ERROR`; G route cũ ⟹ 404; H IT2 ⟹ 403
`PROVISIONING.NOT_IN_CHARGE`.

### 7.5. W6-05 Khai thuê bao `POST /subscriptions` — **không làm đợt 6** (Owner W6A-3 = C; phần dưới giữ làm tham chiếu backlog)

**Hiện trạng cần giữ** (seed và test đang dựa): đường một gói (`planId` + `kind`) lưu được **nháp thiếu giá / thiếu số lượng**
(`subscription.policy.ts:276-282`; seed `src/cli/seed/steps/catalog.steps.ts:372-401`, `:440` — `subscriptionTerms` gửi `planId` + `kind` khi
fixture không có `lines`). Thứ tự kiểm theo kiểu gói ở đường một gói: `K1` ⟹ 422 `SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION`, `K4` ⟹
`SUBSCRIPTION.K4_PERPETUAL_ONLY` (hoặc `PLAN_HAS_NO_SUBSCRIPTION` với gói `DEVICE_BUNDLED` —
`test/integration/catalog/plan-key-binding.integration-spec.ts:270-284`), `K5` ⟹ `SUBSCRIPTION.PLAN_HAS_NO_SUBSCRIPTION`, `PERPETUAL` ⟹
`SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT`; đường `lines` chỉ nhận `K2`: gói khác ⟹ 422 `SUBSCRIPTION_LINE.PLAN_NOT_K2`
(`subscription.http-errors.ts:116`).

| Phương án (OQ-W6-3)           | Thân                                                                                                                       | Mã                                                                                                                                                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **C (mặc định khi chưa trả)** | không đổi                                                                                                                  | không đổi; gói C-SUBC **không chạy**                                                                                                                                                                                                                              |
| B                             | bỏ `kind` (route đặt `TERM`), giữ `planId` XOR `lines`                                                                     | `PERPETUAL_IS_LICENSE_LOT` hết đường vào; `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` **giữ** đúng thứ tự kiểm (gói kiểm `assertDeclarable`/`assertSubscriptionShape` với `kind: 'TERM'` như hôm nay)                               |
| A                             | `lines[]` bắt buộc (1…20), bỏ `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` | **đổi**: gói `K1`/`K4`/`K5` ⟹ `SUBSCRIPTION_LINE.PLAN_NOT_K2` (mã của đường dòng); `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION`, `PERPETUAL_IS_LICENSE_LOT`, `LINES_XOR_PLAN` hết đường vào ở route này; mất nháp thiếu giá/số lượng |

Khi Owner chọn A hoặc B — ca: A1 một dòng đủ dữ liệu ⟹ 201 `ACTIVE`; A2 một dòng thiếu `startDate` ⟹ 201 `DRAFT`; A3 hai dòng thiếu `startDate` ⟹
422 `SUBSCRIPTION.STILL_DRAFT`; A4 gửi field bỏ ⟹ 422 `VALIDATION_ERROR`; A5 `lines` rỗng / 21 ⟹ 422 `VALIDATION_ERROR` / `SUBSCRIPTION.LINES_LIMIT`;
A6 dòng trùng (workspace, gói) ⟹ 409 `SUBSCRIPTION.DUPLICATE_PLAN`; A7 `it.each` gói `K1`/`K4`/`K4 DEVICE_BUNDLED`/`K5` ⟹ đúng mã của cột phương án đã
chọn. Test đổi kỳ vọng mã (`plan-key-binding.integration-spec.ts:179-188`, `:270-284`; khai `PERPETUAL` qua builder ở
`test/integration/catalog/license-lot-http.integration-spec.ts:250-257`) ghi căn cứ (LUẬT 16–17); builder `declareSubscription`
(`test/support/builders/catalog.builder.ts:109`) giữ chữ ký, dịch thân cũ. **Cấm** đổi test/seed sang "thân đủ giá" trước khi Owner trả OQ-W6-3.

### 7.6. W6-06 Sửa thuê bao `PATCH /subscriptions/{id}` — Owner W6A-3 = C, W6A-4 = A, W6A-5 = A

`subscriptionCreate` không đổi (W6A-3 = C) nên thuê bao một gói/nháp còn cần giá và số ghế tối thiểu của nhà cung cấp (seed `catalog.steps.ts:448-451` sửa nháp gửi giá) ⟹ thân đích
của route sửa **giữ** `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` và **bỏ đúng 3 field đã bị từ chối** (W6A-4 = A): `purchasedQuantity`, `isPrimaryForPlan`,
`quantityChangeReason`.

**Thân đích** (mọi field tùy chọn trừ `expectedUpdatedAt`): `billingCycle?`, `commitmentTermMonths?`, `startDate?`, `endDate?` (nullable), `renewalDate?`, `noticeDeadline?`,
`noticePeriodDays?`, `autoRenew?`, `allowsMidTermReduction?`, `workspaceId?`, `seatCounting?`, `minimumSeatsTotal?`, `invoicedLater?`, `originalPrice?` (nullable), `unitPrice?`,
`monthlyUnitPrice?`, `vendorMinimumSeats?`, **`expectedUpdatedAt` bắt buộc** (W6A-5 = A: chỉ route sửa trường này). **Bỏ:** `purchasedQuantity`, `isPrimaryForPlan`,
`quantityChangeReason`. Khi Owner đổi `subscriptionCreate` ở một đợt sau, đợt đó mới bỏ thêm ba field giá/số ghế tối thiểu.

`SubscriptionChangeService.update` (`subscription-change.service.ts:83-117`) nhận `expectedUpdatedAt: Date` (không `?`). Xóa **chỉ nhánh không còn đường vào** nay thân không có
`purchasedQuantity`/`isPrimaryForPlan`/`quantityChangeReason`: `assertUpdateWritesNoRetiredField`, `assertVersionForQuantityChange`, `quantityReasonOf`. **Giữ** mọi phần của `changeIn`
xử lý giá (`sentUnit`/`sentMonthly`, `PRICE_ON_LINES`, `PRICE_NOT_VND`, các lỗi tiền) và mọi kiểm khác (LUẬT 2) — vì giá còn trong thân.

Ca: A đổi `renewalDate` đúng `expectedUpdatedAt` ⟹ 200; B `expectedUpdatedAt` cũ ⟹ 409 `SUBSCRIPTION.STALE`, không ghi; C thiếu
`expectedUpdatedAt` ⟹ 422 `VALIDATION_ERROR`; D gửi một trong 3 field bỏ ⟹ 422 `VALIDATION_ERROR` (`it.each` 3 ca); D2 gửi `unitPrice` cho kỳ có dòng ⟹ 409 `SUBSCRIPTION.PRICE_ON_LINES` (như cũ); E chỉ có `expectedUpdatedAt` ⟹
422 `SUBSCRIPTION.UPDATE_EMPTY` (như cũ); F đổi `workspaceId` sang workspace đã có dòng sống cùng gói ⟹ 409 `SUBSCRIPTION.DUPLICATE_PLAN` (như cũ).

### 7.7. W6-07 Điểm điều chỉnh — Owner W6A-7 = A

| Route                                             | `operationId`                | Thân                                                                                                                                                                                                                                                                                    | Gọi                                                                                                               |
| ------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `POST /subscription-renewals` (đổi thân)          | `subscriptionRenewalPropose` | `subscriptionId`, `lines[{ subscriptionLineId, quantity }]` (**bắt buộc**, 1…20), `minimumTotalHolderLineId?`, `minimumTotalNote?`, `note?`, `outcome` ∈ {`AS_DECIDED`, `VENDOR_REFUSED`, `DIFFERENT`}, `outcomeNote?`, `nextPeriod?` (chỉ `lines`, bỏ `purchasedQuantity`/`unitPrice`) | `RenewalRecordService.record` với `lines`                                                                         |
| `POST /subscription-renewals/cancellations` (mới) | `subscriptionRenewalCancel`  | `subscriptionId`, `outcome`, `outcomeNote?`, `note?`, `closure?` `{ dataExported, adminsTransferred }`                                                                                                                                                                                  | method mới `RenewalRecordService.cancel(actor, input)` dựng input cũ rồi chạy **cùng** đường `record` (bảng dưới) |

Cả hai `@RequireRoles('IT_ADMIN')`, response `SubscriptionRenewalResponseDto`, message `SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED`
(`subscription-renewals.controller.ts:192-248`). `outcomeNote` bắt buộc khi `VENDOR_REFUSED`/`DIFFERENT`; `closure` cả hai `true` bắt buộc khi hủy
`AS_DECIDED` (`subscription-renewal.dto.ts:109-127`) — giữ như luật điều kiện (`description` + refine).

**Input `cancel` dựng ra** (theo số dòng phục vụ `computedLines.servingLines` của kỳ, đọc trong cùng tx — `record/renewal-record.service.ts:145-146`, `:219`):

| Dòng phục vụ | Input đưa vào `record`                                                                                                   | Đường hôm nay                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| 0 hoặc 1     | `{ subscriptionId, choice: 'CANCEL', outcome, outcomeNote?, note?, closure? }` — không `lines`, không `proposedQuantity` | `checkLegacyOrSingleProposal` (`:210-…`) |
| ≥ 2          | thêm `lines` = mọi dòng phục vụ với `quantity: 0`                                                                        | `checkLineProposal` (`:163-208`)         |

Kỳ 0 dòng có thật: migration `20261203000100` chỉ tạo dòng cho `K2` `TERM` (`migration.sql:17`, `:29`), và đường khai một gói không tạo dòng khi
thiếu workspace/giá (`subscription.service.ts:505-514`). Route tiếp tục (A) với kỳ **0 dòng** ⟹ 422 `SUBSCRIPTION_RENEWAL.LINES_REQUIRED` (mã sẵn,
`subscription-renewal.http-errors.ts:86-88`) — đây là chỗ đổi hành vi duy nhất của W6-07, ghi ở OQ-W6-7.

- **Chỗ đặt kiểm "kỳ 0 dòng ⟹ `LINES_REQUIRED`": trong service**, không để policy tự rơi ra. Nếu không có kiểm riêng, thân `lines[]` (bắt buộc ≥ 1 phần tử) của một kỳ không có dòng nào
  đi vào `validateProposeLines` và `mapProposedByLine` trả `undefined` ⟹ ra **`QUANTITY_INVALID`** (`licensing/subscription-renewal/lines/subscription-renewal-lines.policy.ts:228`), sai
  mã so với ca H. Vì vậy `RenewalRecordService.record`, nhánh `lines`, kiểm **`computedLines.servingLines.length === 0` ⟹ `RenewalError('LINES_REQUIRED', { lineCount: 0 })` trước
  `checkLineProposal`** (thứ tự kiểm sau trạng thái/khóa như đường cũ). Test: spec đặc tả ghim `QUANTITY_INVALID` không bị nuốt (kỳ ≥ 1 dòng, mọi dòng 0) và `LINES_REQUIRED` (kỳ 0 dòng).
- **API description + mô tả OpenAPI của route tiếp tục** chỉ cách thêm dòng: kỳ chưa có dòng ⟹ thêm dòng trước bằng `POST /subscriptions/{id}/lines` (`subscriptionLineAdd`) rồi gửi
  lại; chỉ muốn kết thúc ⟹ `POST /subscription-renewals/cancellations`.

Bước bắt buộc trước khi sửa (LUẬT 2): spec đặc tả `renewal-record.service.spec.ts` (+ integration) ghim kết quả **hiện tại** của kỳ **một dòng**
qua nhánh cũ (`choice`/`proposedQuantity`) và qua `lines` cho: tiếp tục đúng số, giảm, tăng, sau hạn chót (`REDUCTION_AFTER_DEADLINE`), hủy đủ/thiếu
`closure`, `VENDOR_REFUSED`; **và** kỳ **0 dòng** (hủy qua `choice: 'CANCEL'`, tiếp tục qua `proposedQuantity`) ghim kết quả hiện tại. Hai đường lệch ⟹
dừng (OQ-W6-7 quay về B).

Ca: A tiếp tục giảm một dòng ⟹ 201, `lineDecisions` đúng; B route tiếp tục mọi dòng 0 ⟹ 422 `SUBSCRIPTION_RENEWAL.QUANTITY_INVALID`; C route hủy, `AS_DECIDED`,
`closure` đủ ⟹ thuê bao đóng như cũ (integration DB: kỳ kế không mở, seat thu hồi theo luật cũ); D hủy `AS_DECIDED` thiếu `closure` ⟹ 422
`VALIDATION_ERROR`; E route cũ gửi `choice`/`proposedQuantity`/`closure` ⟹ 422 `VALIDATION_ERROR`; F hủy kỳ nhiều dòng (hôm nay phải gửi mọi dòng 0) ⟹ cùng kết quả; G hủy kỳ 0 dòng ⟹ cùng kết quả như `choice: 'CANCEL'` hôm nay; H tiếp tục kỳ 0
dòng ⟹ 422 `SUBSCRIPTION_RENEWAL.LINES_REQUIRED`.

### 7.8. W6-11 Audit cho Super Admin — T-W6-17, Owner W6A-17 = A

| Route                                 | `operationId`     | Vai           | Vào / ra                                                                                                                                                                                                                                                                        |
| ------------------------------------- | ----------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /audit-actions` (mới)            | `auditActionList` | `SUPER_ADMIN` | query `page`, `pageSize` (≤ 500), `module?` → `{ items: [{ action, label, module, resourceType }], pagination }`, xếp `module, action`; message `AUDIT.ACTIONS_LISTED`                                                                                                          |
| `GET /audit-events` (thêm, không phá) | `auditEventList`  | `SUPER_ADMIN` | `action` nhận **danh sách phân cách dấu phẩy** 1…20 giá trị (một giá trị = như cũ; khuôn `months` ở `subscription-renewal.dto.ts:443-447`); **mới** `actionPrefix` (`^[A-Z][A-Z0-9_]*\.$`, ví dụ `ACCESS_REQUEST.`); gửi cả `action` và `actionPrefix` ⟹ 422 `VALIDATION_ERROR` |

- Danh mục: hằng số trong module `audit` (khuyến nghị A); gate `test/gates/audit-action-catalog.gate-spec.ts` quét `src/modules/**/*.ts` (trừ spec)
  tìm literal action ở lời gọi audit, đỏ khi một action chưa có trong danh mục hoặc danh mục có action không ai ghi. Nhãn tiếng Việt ≤ 120 ký tự
  (dữ liệu, không phải mô tả OpenAPI).
- Lọc chạy trong `audit-filter.repo.ts` (`action: { in }` / `startsWith`), phân trang + thứ tự như cũ.

Ca: A `?action=X,Y` ⟹ chỉ X, Y; B `?actionPrefix=ACCESS_REQUEST.` ⟹ mọi `ACCESS_REQUEST.*`, không `ACCESS_REQUEST_TICKET.*`; C 21 giá trị ⟹ 422;
D Finance gọi ⟹ 403 `AUTHORIZATION.FORBIDDEN`; E `GET /audit-actions` trang 1 ⟹ đủ phần tử, `pagination.totalItems` = số mục danh mục; F gate
đỏ khi thêm literal action chưa đăng ký (ca đột biến).

### 7.9. W6-08 Ghi thông báo nhân sự (`personnel/notice`)

Ba route `@RequireRoles('SUPER_ADMIN')`, 201 `PERSONNEL_NOTICE.RECORDED`, response như cũ (`notice.controller.ts:234-277`), `groundsDate.assertNotInFuture`
như cũ. Thân: `verification`, `grounds`, `event` (strict, field bắt buộc theo `SHAPES` `notice.policy.ts:105-125`):

| Route                                             | `operationId`                    | Kiểu thông báo nhận                                                                                      | `event`                                                                     |
| ------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `POST /personnel-notices/{id}/transfer-recording` | `personnelNoticeRecordTransfer`  | `DEPARTMENT_TRANSFER_OUT`, `DEPARTMENT_TRANSFER_IN` (+ `JOB_TITLE_CHANGE` cũ — `eventKindOf` `:139-144`) | `effectiveOn`, `toDepartmentId?`, `successor?`                              |
| `POST …/departure-recording`                      | `personnelNoticeRecordDeparture` | `DEPARTURE`, `ABRUPT_DEPARTURE`                                                                          | `lastWorkingDay`, `accessBlockMode`, `successor?`, `cancelPendingTransfer?` |
| `POST …/long-leave-recording`                     | `personnelNoticeRecordLongLeave` | `LONG_LEAVE`                                                                                             | `startedOn`, `approvedReturnOn`                                             |

`PERSONNEL_NOTICE.KIND_MISMATCH` `details { expected, actual }` mang **kiểu sự kiện** (`NoticeEventKind`: `DEPARTMENT_TRANSFER` | `OFFBOARDING_CASE` | `LONG_LEAVE`), **không** phải kiểu
thông báo: `expected` = sự kiện của route (`transfer-recording` ⟹ `DEPARTMENT_TRANSFER`, `departure-recording` ⟹ `OFFBOARDING_CASE`, `long-leave-recording` ⟹ `LONG_LEAVE`), `actual` =
`eventKindOf(notice.kind)` (`notice.policy.ts:139-144`). Lý do: một route nhận nhiều kiểu thông báo cùng sự kiện (`DEPARTURE` và `ABRUPT_DEPARTURE` cùng `departure-recording`), nên chỉ lệch
**sự kiện** mới là lệch route. (Khác `PROVISIONING_TASK.KIND_MISMATCH`, nơi `expected`/`actual` là kiểu cấp `K1`…`K5`/`EXTEND`.) Policy `assertNoticeKind(expected: NoticeEventKind, kind: NoticeKind)` ném lỗi với hai giá trị này.

Ca: A mỗi route đúng kiểu ⟹ sự kiện ghi trong cùng tx như cũ (integration DB: `department_transfers` / `offboarding_cases` / `long_leaves` + thông
báo `RECORDED`); B route sai kiểu ⟹ 409 `PERSONNEL_NOTICE.KIND_MISMATCH` `details { expected, actual }`, thông báo vẫn chờ (_Owner W6A-6_); C thiếu
`lastWorkingDay` ⟹ 422 `VALIDATION_ERROR`; D `JOB_TITLE_CHANGE` qua `transfer-recording` có `toDepartmentId` ⟹ 422 `PERSONNEL_NOTICE.EVENT_INVALID`
(như cũ); E IT Admin ⟹ 403; F `POST …/recording` ⟹ 404; G CLI `--from-notice` không đổi (spec CLI hiện có xanh).

### 7.10. W6-12 Tải chính sách (`policies/reading`) — T-W6-18

`GET /policies/{code}/document` · `policyDocumentGet` · `@AuthenticatedOnly()` · `@RawResponse()` · query `version?` (như `policyGet`), `format` ∈
{`markdown`, `html`} (mặc định `markdown`). Đọc qua `PolicyReadingQueryService.detail` — **chỉ bản đã xuất bản** (`QĐ-117p`; không có đường đọc
nháp). Trả `text/markdown; charset=utf-8` hoặc `text/html; charset=utf-8`, `Content-Disposition: attachment; filename="<code>-v<versionNumber>.md|html"`.
Renderer thuần `policy-document.policy.ts`: tiêu đề, số phiên bản, ngày xuất bản, vai áp dụng, `sections` (tiêu đề + `body`), `steps` (mã, tên, câu
hỏi + `SYSTEM`/`PERSON`); HTML thoát `& < > " '` mọi chuỗi, không script/style ngoài.

Ca: A bản hiện hành markdown ⟹ 200, đúng chữ (snapshot tất định); B `version=1` đã thay ⟹ 200 bản 1; C chưa xuất bản ⟹ 404 `POLICY.NOT_PUBLISHED`; D
`version=99` ⟹ 404 `POLICY.VERSION_NOT_FOUND`; E `body` chứa `<script>` ⟹ HTML thoát (unit); F `format=pdf` ⟹ 422 `VALIDATION_ERROR`; G mọi vai đọc được.

### 7.11. W6-13 `KPI-2` trung vị (`requests/timing`) — Owner W6A-12 = A, W6A-22, W6A-23

`GET /access-request-timing-summary` · `accessRequestTimingSummaryGet` · `@RequireRoles('SUPER_ADMIN')` · query `from`, `to` (ngày nghiệp vụ, bao gồm
hai đầu, `to − from` ≤ 366 ngày, `from ≤ to`), `departmentId?` · message `ACCESS_REQUEST.TIMING_SUMMARY_FETCHED`.

- **Mẫu:** Request `type ∈ {GRANT, GROUP_GRANT}`, không `DRAFT`, `grant_completed_at` trong cửa sổ (theo múi giờ tổ chức); một mẫu mỗi Request
  (`timingsOf`, `countedInKpi`). Request `RENEWAL` tách riêng.
- **Trừ thời gian đứng chờ vì phòng chưa có trưởng phòng** (`QĐ-116ba`) — **chốt cách tính theo dữ liệu có thật, không đổi audit**:
  - Dữ kiện: bước nhu cầu sinh ra đã chờ **không** ghi `ACCESS_REQUEST.STEP_WAITING` (`access-request.repo.ts:105-113`, `:198-205`); bước nhu cầu
    chỉ sinh `WAITING` với lý do `NO_DEPARTMENT_HEAD` (`access-request/routing.policy.ts:35-40`). `STEP_WAITING` có `after.waitingReason`,
    `after.stepKind`, `after.stepCreatedAt` (`reassignment/reassignment-audit.mapper.ts:30-37`); `STEP_ASSIGNED_FROM_WAIT` có `after.stepKind`,
    `after.stepCreatedAt` nhưng lý do chỉ ở `before` (`reassignment/step-reassignment.service.ts:313-327`), mà `AuditApi.pageOfResources`
    không trả `before` (`audit/public/audit.api.ts:63-66`, `ResourceEventSlice` `audit.types.ts:74-82`).
  - Luật: chỉ xét bước `kind = NEED` của Request được đếm. Đọc sự kiện `STEP_WAITING`, `STEP_ASSIGNED_FROM_WAIT` của các bước đó
    (`resourceType 'ACCESS_REQUEST_STEP'`) bằng `pageOfResources`, theo `(occurredAt, id)`. Mỗi bước là một chuỗi khoảng chờ:
    (a) **sinh ra đã chờ** — sự kiện đầu tiên của bước (trong hai action trên) là `STEP_ASSIGNED_FROM_WAIT` ⟹ khoảng [`step.createdAt` → sự kiện
    đó], lý do `NO_DEPARTMENT_HEAD` suy theo `stepKind = NEED`; (b) **chờ lại** — mỗi `STEP_WAITING` có `after.waitingReason =
'NO_DEPARTMENT_HEAD'` mở khoảng, đóng ở `STEP_ASSIGNED_FROM_WAIT` kế tiếp của cùng bước, không có thì đóng ở `step.decidedAt`, vẫn không có ⟹
    không trừ và đếm vào `unclosedWaits`. Tổng khoảng trừ khỏi `approvalSeconds` và `totalSeconds` (không âm).
  - Hàm thuần mới ở `request-timing.policy.ts`: `headWaitIntervalsOf(step: { createdAt; decidedAt }, events: readonly { action; occurredAt;
waitingReason: string | null }[]): { from: Date; to: Date | null }[]`, `waitingSecondsOf(intervals)`, `summaryOf(...)`.
  - Chờ vì thiếu Người duyệt chi (`NO_SPENDING_APPROVER`) hay IT phụ trách (`NO_IT_ADMIN_IN_CHARGE`) **không** trừ (QĐ chỉ nói trưởng phòng).
- **Ra** (object, **không mảng** — khỏi `NESTED_ARRAYS`): `{ window { from, to }, counted, medianTotalSeconds, medianApprovalSeconds,
medianGrantSeconds, segments { NEED, IT_ASSESSMENT, QUEUE_WAIT, SPEND_DECISION, GRANT: { count, medianSeconds } }, excludedHeadWaitSeconds,
unclosedWaits, renewals { count, medianApprovalSeconds } }`; trung vị `null` khi `counted = 0`.
- Số câu lệnh không phụ thuộc số Request (một câu đọc Request + bước trong cửa sổ; audit theo trang 500 — `api-contract.md` mục 6 áp cho
  collection, ghi rõ ngoại lệ đọc audit theo trang trong mô tả spec).

Ca (unit `it.each` + integration DB): A ba Request 100/200/400 s ⟹ trung vị 200; B bốn Request ⟹ trung bình hai giữa; C Request chờ trưởng phòng
3 600 s **lúc gửi** (bước sinh ra đã chờ, gán trưởng phòng sau 1 giờ) ⟹ `approvalSeconds` trừ 3 600, `excludedHeadWaitSeconds` = 3 600;
C2 chờ lại giữa chừng (trưởng phòng nghỉ, gán người mới) ⟹ trừ đúng khoảng đó; C3 chờ thiếu Người duyệt chi ⟹ không trừ; D Request tiếp tục ⟹ không vào `counted`, vào `renewals`; E Request chưa
cấp xong ⟹ không đếm; F `to − from` = 367 ⟹ 422; G IT Admin ⟹ 403; H đột biến: bỏ trừ thời gian chờ ⟹ ca C đỏ.

### 7.12. W6-09 Phiếu báo lỗi SaaS (`licensing/saas-issue`)

| Route                                           | `operationId`         | Thân                                                                                                                            |
| ----------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `POST /saas-issues/{id}/resolution` (mới)       | `saasIssueResolve`    | `resolution` (**bắt buộc**), `message?`, `vendorTicketRef?`, `linkedWork?`                                                      |
| `POST /saas-issues/{id}/transitions` (đổi thân) | `saasIssueTransition` | `to` ∈ {`IN_PROGRESS`, `WAITING_REPORTER`, `WAITING_PROVIDER`}, `message?`, `vendorTicketRef?`, `linkedWork?` (bỏ `resolution`) |

Cả hai `@RequireRoles('IT_ADMIN')`, message `SAAS_ISSUE.TRANSITIONED`, gọi `SaasIssueHandlingService.transition` (`saas-issue-handling.service.ts:53`)
— route giải quyết đặt `to: 'RESOLVED'`. Ca: A giải quyết ⟹ `RESOLVED`, `reopenUntil`, audit `SAAS_ISSUE.RESOLVED` như cũ; B `transitions` `to:
RESOLVED`/`DUPLICATE`/`CLOSED` ⟹ 422 `VALIDATION_ERROR`; C `WAITING_REPORTER` không `message` ⟹ 422 `SAAS_ISSUE.MESSAGE_REQUIRED` (như cũ); D giải
quyết từ `NEW` ⟹ 409 `SAAS_ISSUE.INVALID_TRANSITION`; E IT không phụ trách ⟹ mã phạm vi như cũ.

### 7.13. W6-10 Lý do đổi tham số (`operating-parameters`)

- `PUT /operating-parameters/{key}` thân `{ value, reason }`: `reason` `trim` 1…500 **bắt buộc** (thiếu/rỗng ⟹ 422 `VALIDATION_ERROR`); lưu vào cột mới
  `parameter_values.reason` của dòng mới và vào `after.reason` của audit `PARAMETER.CHANGED`. Vai, khóa advisory, luật giá trị không đổi
  (`parameter-change.service.ts:38-70`).
- `GET /operating-parameters/{key}/history` mỗi dòng thêm `changedByAppUserId: uuid | null` (cột `changed_by` sẵn có) và `reason: string | null` (dòng
  cũ `null`). Giữ trần 20 (`operating-parameters.repo.ts:64-73`).
- Migration `20261220000000_w6_parameter_change_reason`: `ALTER TABLE parameter_values ADD COLUMN reason text NULL` + `CHECK (reason IS NULL OR
char_length(btrim(reason)) BETWEEN 1 AND 500)`; comment SQL đảo; không tên vai DB; không down migration.

Ca: A đổi có lý do ⟹ 200, dòng mới có `reason`, audit có `reason`; B không `reason` ⟹ 422, không ghi; C `"  "` ⟹ 422; D lịch sử ⟹ dòng mới có `reason`,
dòng cũ `null`; E Finance đổi khóa của Finance có lý do ⟹ 200 (vai như cũ).

### 7.14. W6-14 Bỏ hai route cũ đã có route thay (Owner W6A-9)

| Route bỏ                                                                                                               | Route thay (đã có)                                                                                                                                                                                                                                                                               | Tương đương?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `licenseKeyImport` `POST /license-keys/imports` (`{ subscriptionId, keys, maxActivations?, initialActivationsUsed? }`) | `licenseLotKeyImport` `POST /license-lots/{id}/keys` (`licensing/license-key/license-lot-keys.controller.ts:33`)                                                                                                                                                                                 | **Có.** Route cũ gọi `LicenseLotKeyImportService.import(actor, input.subscriptionId, …, { responsibleOnly: true, legacyOnly: true })` (`license-key.service.ts:78-87`) — tức `id` lô = `subscriptionId` và chỉ nhận lô `legacySubscriptionId === id` (`license-lot-key-import.service.ts:125-133`). Lô cũ sinh **cùng id** với thuê bao `PERPETUAL` (migration `20261203000200_w3_license_lots/migration.sql:128-130`); thuê bao `K4` mới không còn (`PERPETUAL` ⟹ `PERPETUAL_IS_LICENSE_LOT`, `TERM` ⟹ `K4_PERPETUAL_ONLY`). Route lô là tập cha (mọi lô, không chỉ lô cũ). Không có đường nhập khóa `K4` "theo thuê bao" nào bị mất ⟹ không câu mới |
| `planWorkspaceProfileSet` `PUT /plans/{id}/workspace-profile`                                                          | `workspaceCreate` `POST /workspaces`, `workspaceUpdate` `PATCH /workspaces/{id}` (giới hạn, quy trình chuyển owner, tài khoản khẩn cấp, email owner, ghi chú), `workspaceAdminsSet` `PUT /workspaces/{id}/admins` (`admins[]`, `primaryOwnerEmployeeId`, ≥ 2 người — `WORKSPACE.ADMINS_TOO_FEW`) | **Gần đủ — 2 chỗ khác** (_chờ OQ-W6-19_): (1) route cũ ghi admin + hồ sơ trong **một** tx, kiểm giới hạn một lần theo giới hạn **mới** (`plan-workspace.service.ts:150-210`); route thay là hai lời gọi; (2) route cũ **tự tạo** workspace mang tên hãng khi hãng chưa có (`resolveAndLock` `needsWorkspace: true` — `workspace/workspace-for-subscription.service.ts:83-110`); route thay đòi `POST /workspaces` trước. Luật ≥ 2 IT Admin (`QĐ-110k`) có ở cả hai                                                                                                                                                                                    |

- Bỏ: handler + DTO (`importBodySchema` `license-key.dto.ts:23`, `workspaceProfileBodySchema` `plan.dto.ts:67-88`), method `LicenseKeyService.import`,
  `PlanWorkspaceService.set` + lỗi riêng chỉ route này ném (`PlanWorkspaceProfileNotApplicableError`, `PlanWorkspaceVendorRequiredError`,
  `PlanWorkspaceAmbiguousError`, `PlanWorkspacePersonInvalidError`, `PlanWorkspaceTextInvalidError`, `PlanWorkspaceLimitExceededError` — gói kiểm
  không nơi khác ném rồi mới xóa). **Giữ** phần đọc: `planGet.workspaceProfile` (`plan.dto.ts:159`), `licenseKeyList?subscriptionId=` (lọc đọc, ngoài
  trả lời Owner — backlog).
- Caller: FE `it-admin/dept-catalog/components/catalog-license-keys.tsx`, `catalog-workspace-setup.tsx` (+ `shared-stock/it-shared-stock-view.test.tsx`);
  seed `src/cli/seed/steps/catalog.steps.ts:247` (bước `catalog.workspace-profiles` `:527`, được `catalog.subscriptions`/`catalog-lots.steps.ts:65` cần —
  đổi ruột bước sang 3 lời gọi workspace, **giữ khóa bước** để `needs` không đổi); test: 15 file gọi `license-keys/imports`, 6 file gọi
  `workspace-profile` (PLAN §3.1 C-LEGACY); manifest `ts/api-coverage-manifest.ts:149`, `:202`, `ts/openapi-example-manifest.ts:226`, `:290`,
  `ts/openapi-example-route-codes-licensing.ts:109`, `ts/openapi-example-route-codes-catalog.ts:190`.
- Ca: A hai route cũ ⟹ 404 × 3 vai, vắng trong `openapi.json`; B nhập khóa vào lô cũ qua `/license-lots/{id}/keys` với `id` = thuê bao cũ ⟹ cùng kết quả
  như route cũ (integration, so `license_keys` và tóm tắt sức chứa); C cấu hình workspace qua 3 route ⟹ cùng trạng thái workspace như `PUT …/workspace-profile`
  cũ ở cùng dữ liệu; D tăng giới hạn + thêm admin vượt giới hạn cũ: gọi `PATCH` trước rồi `PUT admins` ⟹ 200 (thứ tự ghi ở mô tả OpenAPI).

### 7.15. W6-15 Dọn thân tạo/sửa gói và bỏ `K3` ở mức API (Owner W6A-10, W6A-18)

- **Thân** `planCreate` `POST /plans`, `planUpdate` `PATCH /plans/{id}` (một route mỗi việc, giữ path + `operationId`): bỏ `pricingModel` (server đã tự suy
  — `plan.service.ts:165`, gửi khác suy ra bị từ chối `:175`); field chỉ của `K4` gom vào object con `k4: { keyBinding?, hasAdminConsole? }`
  (`QĐ-115am`, V5-Q3 = a). Controller trải `k4` về input cũ của `PlanService` — luật `keyBindingOf`, `assertAdminConsoleApplicable`,
  `assertDeviceBundledShape` (`plan.service.ts:164-179`, `:219-241`) **không đổi**, mã cũ giữ (gửi `k4` cho gói không phải `K4` ⟹ mã cũ của từng field).
  Thân gói đầu của `applicationCreate` dùng chung schema (`application-intake/application-intake.dto.ts:12` bỏ `omit pricingModel`).
- **`K3` bỏ ở mức API:** bỏ `K3` khỏi mọi enum `provisioningType` của DTO (10 file: `catalog/contract/contract.dto.ts`, `catalog/plan/plan.dto.ts:14`,
  `catalog/requestable-software/requestable-software.dto.ts`, `licensing/expiry/expiry.dto.ts`, `licensing/my-software/my-software.dto.ts`,
  `licensing/provisioning/provisioning.dto.ts:236`, `licensing/subscription-renewal/subscription-renewal.dto.ts`, `personnel/offboarding/offboarding.dto.ts`,
  `requests/assessment/assessment.dto.ts`, `requests/request-ticket/request-ticket.dto.ts`; `openapi.json` hiện có 26 chỗ `"K3"`) và mô tả. **Giữ** enum
  DB và nhánh code đọc `K3` (`provisioning.policy.ts:109-111`, `revocation.policy.ts:48`); **không** migration. Task/gói `K3` cũ trên route hoàn tất ⟹ 409
  `PROVISIONING_TASK.KIND_MISMATCH` `actual: 'K3'` (§7.1). Rủi ro: response chứa bản ghi `K3` cũ sẽ trượt kiểm response — dữ liệu demo dựng lại ở đợt 8
  không có `K3` (gói kiểm `grep -rn "K3" src/cli/seed` chỉ ở spec `request.steps.spec.ts:42`).
- Caller: FE `it-admin/dept-catalog/components/catalog-plan-setup.tsx`, `catalog-plan-rules.tsx`, `catalog-purchase-form.tsx`,
  `finance/catalog/components/catalog-plan-detail.tsx`, `finance-catalog-detail.tsx` + enum kiểu cấp; seed `src/cli/seed/fixture/shared-demo-v4/catalog.ts`,
  `catalog-extra.ts`, `demo-fixture.types.ts`, `steps/catalog.steps.ts` (+ spec); test: ~53 file có `keyBinding`/`hasAdminConsole`/`pricingModel` — đi qua
  builder `declarePlan` (`test/support/builders/catalog.builder.ts:96`) dịch thân cũ sang `k4` (chữ ký giữ).
- Ca: A gói `K4` `k4: { keyBinding: 'DEVICE_KEY' }` ⟹ 201 như thân phẳng cũ; B `k4` trên gói `K2` ⟹ mã cũ (`assertAdminConsoleApplicable`/`keyBindingOf`);
  C gửi `pricingModel`/`keyBinding` phẳng ⟹ 422 `VALIDATION_ERROR`; D `provisioningType: 'K3'` ⟹ 422 `VALIDATION_ERROR`; E task `K3` cũ ⟹ 409
  `KIND_MISMATCH`; F trong `openapi.json`, **mảng `enum`** của schema gói/kiểu cấp đầu vào (`provisioningType` và các enum kiểu cấp ở 10 DTO) **không còn** `"K3"` (đếm 0 — đếm `enum`, không đếm cả chuỗi `"K3"`). Chuỗi `"K3"` còn ở **ví dụ lỗi** `TYPE_NOT_SUPPORTED` (`provisioning.http-errors.ts:310`, `expiry.http-errors.ts:48`, `offboarding.http-errors.ts:165` — lỗi còn ném cho dữ liệu cũ) và `actual: 'K3'` của `KIND_MISMATCH` là **được phép** (giữ).
- **`D-n` _cần Owner_ (mặc định = PLAN 1.2):** bản 1.0–1.2 viết ca F là "`openapi.json` không còn `"K3"`" — không đạt được vì ví dụ lỗi trên ném `K3` cho dữ liệu cũ; đã chọn đếm trong `enum`, giữ ba ví dụ. Nếu Owner muốn bỏ cả ví dụ ⟹ ví dụ không còn khớp hành vi (lỗi vẫn ném) — hỏi Owner trước khi đổi.

### 7.16. W6-16 Thông điệp vi/en cho người dùng (Owner — gói mới)

- **Chọn ngôn ngữ:** `Accept-Language` qua bộ đọc sẵn có `src/infrastructure/http/decorators/request-locale.decorator.ts` (`vi`/`en`, mặc định **`vi`**,
  header > 256 ký tự bỏ qua). Áp cho **cả lỗi và thành công**; response có header `Content-Language`.
- **Shape** (_chờ OQ-W6-20_, khuyến nghị A — chỉ thêm): lỗi `{ success: false, error: { code, message, requestId, details? } }` — `code` **không đổi**,
  `message` thành câu theo ngôn ngữ đã chọn (hiện là câu tiếng Anh của lớp lỗi); thành công `{ success: true, message, messageText, data }` — `message`
  vẫn là **khóa** (`AUDIT.EVENTS_LISTED`…, `api-contract.md` "Success message là key"), **thêm** `messageText` theo ngôn ngữ.
- **Nguồn chữ:** bảng `{ [code]: { vi, en } }` khuôn `notifications/inbox/notification-text/*` (biến `{name}` thay bằng `details`), đặt ở
  `src/app/messages/*.ts` (gốc lắp ráp biết mọi mã dưới dạng chuỗi — không cạnh module mới); `src/infrastructure/http/` chỉ có cổng (token DI)
  `USER_MESSAGES` và hàm chọn câu; `http-exception.filter.ts` (`:71`, `:81-94`) và `success-envelope.interceptor.ts` (`:25-32`) đọc cổng. Thiếu mục ⟹ lỗi
  giữ câu tiếng Anh hiện có, thành công `messageText = null` (nợ đợt 8).
- **Phạm vi bắt buộc đủ hai ngôn ngữ:** mọi mã lỗi và khóa thành công của (1) route đợt 6 (§8.1 + route đổi thân), (2) luồng Request/phiếu/quyết nhu
  cầu/duyệt chi mà FE đang nối — tập lấy chính xác từ manifest ví dụ: `ts/openapi-example-route-codes-requests.ts`, `…-requests-spend.ts`, mảnh W4
  (`…-w4-*`) và `SUCCESS_MESSAGES` của cùng operation. Phần còn lại ⟹ nợ đợt 8 (danh sách xuất kèm gói).
- **Gate** `test/gates/user-messages.gate-spec.ts`: với mỗi operation trong phạm vi, mọi mã ở `ROUTE_ERROR_CODES` + khóa ở `SUCCESS_MESSAGES` có `vi` và
  `en` không rỗng, biến trong câu ⊆ khóa `details` của ví dụ. Ví dụ OpenAPI (`openapi-example-*`) **giữ** câu tiếng Anh (dựng từ lớp lỗi); `info.description`
  thêm một câu về `Accept-Language`/`Content-Language` và `messageText` — API description của đợt ghi cùng.
- Ca: A `Accept-Language: en` ⟹ câu tiếng Anh; B không header / `fr` ⟹ `vi`; C `code` giống hệt mọi ngôn ngữ; D mã ngoài phạm vi ⟹ câu cũ; E thành công
  có `messageText` theo ngôn ngữ, `message` vẫn là khóa; F gate đỏ khi xóa một bản `en` của mã trong phạm vi (đột biến).

## 8. API

Theo `docs/rules/api-contract.md`: Zod strict, mỗi mã một status, `examples` truy vết thật cho từng status, mô tả không mã nội bộ, route có đầu vào khai
422 `VALIDATION_ERROR`, 401/503 dùng response chung, 400/413/415 parser qua helper.

### 8.1. Operation mới (25)

| #     | Method · path                                                                                                   | `operationId`                                                              | Ai gọi                   | Thành công     | Lỗi riêng (ngoài 401/403 vai/422 `VALIDATION_ERROR`)                                                     |
| ----- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------ | -------------- | -------------------------------------------------------------------------------------------------------- |
| 1–2   | POST `/purchase-invoices/request` · `/request/preview`                                                          | `purchaseInvoiceSubmitRequest` · `purchaseInvoicePreviewRequest`           | IT Admin                 | 201 · 200      | như `purchaseInvoiceSubmit`/`Preview` cũ, tập mã của nhánh Request                                       |
| 3–4   | POST `/purchase-invoices/subscription` · `/subscription/preview`                                                | `purchaseInvoiceSubmitSubscription` · `purchaseInvoicePreviewSubscription` | IT Admin                 | 201 · 200      | tập mã của nhánh thuê bao (`SEAT_PURCHASE_INVOICED`, `LINE_ALREADY_INVOICED`, `INVALID_LINE_SELECTION`…) |
| 5–6   | POST `/purchase-invoices/license-lot` · `/license-lot/preview`                                                  | `purchaseInvoiceSubmitLicenseLot` · `purchaseInvoicePreviewLicenseLot`     | IT Admin                 | 201 · 200      | tập mã của nhánh lô (`LOT_ALREADY_INVOICED`…)                                                            |
| 7–10  | POST `/provisioning-tasks/{id}/personal-completion`, `seat-completion`, `key-completion`, `internal-completion` | `provisioningTaskCompletePersonal`, `…Seat`, `…Key`, `…Internal`           | IT phụ trách             | 200 `{ task }` | **mới** 409 `PROVISIONING_TASK.KIND_MISMATCH`; còn lại tập mã cũ của kiểu đó                             |
| 7b    | POST `/provisioning-tasks/{id}/extension-completion`                                                            | `provisioningTaskCompleteExtension`                                        | IT phụ trách             | 200 `{ task }` | **mới** 409 `PROVISIONING_TASK.KIND_MISMATCH`; tập mã của nhánh gia hạn (`writeExtension`)               |
| 11–14 | POST `/provisioning-tasks/{id}/personal-revocation`, `seat-revocation`, `key-revocation`, `internal-revocation` | `provisioningTaskCompleteRevocationPersonal`, `…Seat`, `…Key`, `…Internal` | IT phụ trách             | như cũ         | **mới** 409 `PROVISIONING_TASK.KIND_MISMATCH`; còn lại tập mã cũ của kiểu                                |
| 15    | POST `/out-of-process-cases/{id}/spend-recording`                                                               | `outOfProcessCaseRecordSpend`                                              | Finance                  | như cũ         | tập mã tiền/chứng từ cũ                                                                                  |
| 16    | POST `/out-of-process-cases/{id}/revocation`                                                                    | `outOfProcessCaseRevoke`                                                   | IT Admin                 | như cũ         | `REVOKE_NOT_ALLOWED`, `REVOKE_EVIDENCE_MISSING`… như cũ                                                  |
| 17–19 | POST `/personnel-notices/{id}/transfer-recording`, `departure-recording`, `long-leave-recording`                | `personnelNoticeRecordTransfer`, `…Departure`, `…LongLeave`                | Super Admin              | 201            | **mới** 409 `PERSONNEL_NOTICE.KIND_MISMATCH`; còn lại như cũ                                             |
| 20    | POST `/subscription-renewals/cancellations`                                                                     | `subscriptionRenewalCancel`                                                | IT Admin                 | 201            | tập mã hủy cũ                                                                                            |
| 21    | POST `/saas-issues/{id}/resolution`                                                                             | `saasIssueResolve`                                                         | IT phụ trách             | 200            | như cũ (`INVALID_TRANSITION`…)                                                                           |
| 22    | GET `/audit-actions`                                                                                            | `auditActionList`                                                          | Super Admin              | 200            | —                                                                                                        |
| 23    | GET `/policies/{code}/document`                                                                                 | `policyDocumentGet`                                                        | mọi tài khoản            | 200 raw        | 404 `POLICY.NOT_FOUND`, `VERSION_NOT_FOUND`, `NOT_PUBLISHED`                                             |
| 24    | GET `/access-request-timing-summary`                                                                            | `accessRequestTimingSummaryGet`                                            | Super Admin (_OQ-W6-12_) | 200            | —                                                                                                        |

Path `…/request`, `…/subscription`, `…/license-lot` không đè `POST /purchase-invoices/{id}/resubmission`, `GET /purchase-invoices/{id}`
(khác số đoạn/method); `GET /purchase-invoices/missing-periods` khai trước `:id` như nay.

### 8.2. Operation bỏ (7) và đổi thân

| `operationId`                                                                                                                                | Thay đổi                                                                                           | FE                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `provisioningTaskComplete`, `provisioningTaskCompleteRevocation`, `purchaseInvoiceSubmit`, `purchaseInvoicePreview`, `personnelNoticeRecord` | **bỏ**, 404                                                                                        | chuyển sang route #1–14 (gồm #7b), #17–19                             |
| `licenseKeyImport`, `planWorkspaceProfileSet`                                                                                                | **bỏ**, 404 (W6-14)                                                                                | nhập khóa ⟹ `POST /license-lots/{id}/keys`; workspace ⟹ `/workspaces` |
| `planCreate`, `planUpdate`, `applicationCreate` (gói đầu)                                                                                    | **Phá vỡ:** bỏ `pricingModel`, `keyBinding`/`hasAdminConsole` vào `k4`; `K3` khỏi enum (W6-15)     | form gói                                                              |
| mọi operation trả lỗi/thành công                                                                                                             | thêm `messageText`, `message` lỗi theo `Accept-Language` (W6-16, _chờ OQ-W6-20_)                   | hiện `messageText`/`message`                                          |
| `subscriptionCreate`                                                                                                                         | **không đổi** (W6A-3 = C)                                                                          | —                                                                     |
| `subscriptionUpdate`                                                                                                                         | **Phá vỡ:** bỏ 3 field (giá/số ghế tối thiểu giữ — W6A-3 = C), `expectedUpdatedAt` bắt buộc (§7.6) | form sửa điều khoản                                                   |
| `subscriptionRenewalPropose`                                                                                                                 | **Phá vỡ:** chỉ tiếp tục, `lines[]` bắt buộc (§7.7)                                                | dialog điểm điều chỉnh, nút hủy ⟹ #20                                 |
| `outOfProcessCaseClose`                                                                                                                      | **Phá vỡ:** chỉ `FALSE_ALARM`/`REPORT_ONLY` (§7.3)                                                 | dialog đóng ca ⟹ #15, #16                                             |
| `saasIssueTransition`                                                                                                                        | **Phá vỡ:** `to` ba trạng thái, bỏ `resolution` (§7.12)                                            | dialog chuyển trạng thái ⟹ #21                                        |
| `operatingParameterSet`                                                                                                                      | **Phá vỡ:** `reason` bắt buộc (§7.13)                                                              | ô lý do                                                               |
| `auditEventList`, `operatingParameterHistory`                                                                                                | thêm, không phá                                                                                    | bộ lọc / cột lịch sử                                                  |

### 8.3. Mã

- **Mới (2):** `PROVISIONING_TASK.KIND_MISMATCH` 409, `PERSONNEL_NOTICE.KIND_MISMATCH` 409 (W6A-6). Route W6-14 bỏ ⟹ mã chỉ chúng trả
  (`PLAN.WORKSPACE_*` của `planWorkspaceProfileSet`, `SUBSCRIPTION.NOT_FOUND` của `licenseKeyImport`) ra khỏi ví dụ.
- **Hết đường vào ở route của đợt** (xóa khỏi ví dụ, không xóa lớp lỗi nếu nơi khác còn ném): `subscriptionUpdate` — `SEAT_COUNT_VIA_LEDGER`,
  `PRIMARY_RETIRED`, `QUANTITY_REASON_REQUIRED`, `VERSION_REQUIRED` (OQ-W6-4/5 = A), thêm `PRICE_ON_LINES` chỉ khi OQ-W6-3 = A;
  `subscriptionCreate` theo cột phương án ở §7.5: B ⟹ `PERPETUAL_IS_LICENSE_LOT`; A ⟹ `LINES_XOR_PLAN`, `PERPETUAL_IS_LICENSE_LOT`,
  `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` (thay bằng `SUBSCRIPTION_LINE.PLAN_NOT_K2`); C ⟹ không đổi; `OUT_OF_PROCESS_CASE.FINANCE_ONLY`, `IT_ADMIN_ONLY` (OQ-W6-8 = A); `SUBSCRIPTION_RENEWAL.LINES_REQUIRED` ở route
  tiếp tục (OQ-W6-7 = A). Gói liệt kê trước–sau trong `pkg/<gói>.md`.

### 8.4. Message thành công mới

`AUDIT.ACTIONS_LISTED`, `POLICY.DOCUMENT_DOWNLOADED` (raw — chỉ trong mô tả, không envelope), `ACCESS_REQUEST.TIMING_SUMMARY_FETCHED`. Mọi route
tách khác dùng lại message cũ (T-W6-3).

## 9. Tác động FE và API description

API description của đợt (Opus, sau PR vào `dev`, `Docs/Figma UI-UX/API-Integration/`) có bảng **route bỏ → route thay** theo màn × kiểu cấp và ghi
rõ "route cũ trả 404 từ bản deploy đợt 6".

| Màn FE (file đang gọi)                                                                                                                                                             | Route cũ                                                                                               | Route mới                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hoàn tất cấp/thu hồi — `features/dashboard/it-admin/provisioning/components/provisioning-action-dialog.tsx`, `k1-checklist-fields.tsx`                                             | `…/complete`, `…/revocation-completion`                                                                | chọn route theo `kind` (`EXTEND` ⟹ `extension-completion`) rồi `provisioningType` của task (cả hai có trong `taskSchema`, `provisioning.dto.ts:214`, `:236`) |
| Nộp hóa đơn — `it-admin/purchases/components/invoice-entry.tsx`, `views/it-invoices-view.tsx`                                                                                      | `POST /purchase-invoices`, `/preview`                                                                  | theo đích: Request / thuê bao / lô                                                                                                                           |
| Khai/sửa thuê bao — `it-admin/dept-catalog/components/catalog-subscription-editor.tsx`, `catalog-purchase-form.tsx`, `subscription-extra-fields.tsx`                               | `PATCH` có field đã bỏ; `POST /subscriptions` một gói (chỉ khi OQ-W6-3 = A/B)                          | bỏ field đã bỏ, gửi `expectedUpdatedAt`; khi A: `lines[]`, giá qua `PATCH /subscription-lines/{id}`                                                          |
| Điểm điều chỉnh — `it-admin/renewals/components/renewal-proposal-dialog.tsx`, `renewal-period-fields.tsx`, `renewals/enums/renewal-choice.ts`                                      | `POST /subscription-renewals` (`choice`, `proposedQuantity`, `nextPeriod.purchasedQuantity/unitPrice`) | tiếp tục ⟹ `lines[]`; hủy ⟹ `/cancellations`; enum `choice` không còn gửi                                                                                    |
| Ca ngoài quy trình — `finance/reconciliation/components/out-of-process-close-dialog.tsx`, `it-admin/reconciliation/components/reconciliation-action-dialog.tsx`                    | `…/closure` mọi kết cục                                                                                | Finance ⟹ `spend-recording`; IT ⟹ `revocation`; báo/nhầm ⟹ `closure`                                                                                         |
| Thông báo nhân sự — `super-admin/personnel/components/notice-panel.tsx`                                                                                                            | `…/recording`                                                                                          | theo `kind` của thông báo                                                                                                                                    |
| Phiếu báo lỗi SaaS — `it-admin/saas-issues/components/issue-transition-dialog.tsx`                                                                                                 | `transitions` `to: RESOLVED`                                                                           | `…/resolution`                                                                                                                                               |
| Tham số — (màn Super Admin/Finance)                                                                                                                                                | `PUT` `{ value }`                                                                                      | `{ value, reason }`; lịch sử hiện lý do                                                                                                                      |
| Audit Trail, thư viện chính sách, báo cáo `KPI-2`                                                                                                                                  | —                                                                                                      | route #22–24                                                                                                                                                 |
| Gia hạn quyền (task `EXTEND`) — cùng `provisioning-action-dialog.tsx`                                                                                                              | `…/complete`                                                                                           | `…/extension-completion`                                                                                                                                     |
| Nhập khóa `K4` — `it-admin/dept-catalog/components/catalog-license-keys.tsx`                                                                                                       | `POST /license-keys/imports`                                                                           | `POST /license-lots/{id}/keys` (id lô = id thuê bao cũ)                                                                                                      |
| Cấu hình workspace của gói — `catalog-workspace-setup.tsx`                                                                                                                         | `PUT /plans/{id}/workspace-profile`                                                                    | `POST /workspaces` (nếu chưa có) → `PATCH /workspaces/{id}` → `PUT /workspaces/{id}/admins`                                                                  |
| Khai/sửa gói — `catalog-plan-setup.tsx`, `catalog-plan-rules.tsx`, `catalog-purchase-form.tsx`, `finance/catalog/components/catalog-plan-detail.tsx`, `finance-catalog-detail.tsx` | thân phẳng, `pricingModel`, `K3`                                                                       | `k4: { keyBinding, hasAdminConsole }`; bỏ `K3` khỏi lựa chọn                                                                                                 |
| Mọi màn hiện thông báo lỗi/thành công                                                                                                                                              | `message` tiếng Anh / khóa                                                                             | gửi `Accept-Language`; hiện `error.message` / `messageText`                                                                                                  |

Mobile: không gọi operation nào ở trên (grep `Mobile/app`) — không đổi.

## 10. Tương thích, test cũ, seed

### 10.1. Test cũ

- Test cũ gọi route bỏ/đổi thân **sửa trong đợt** ở gói sở hữu route (không đẩy sang `FIX-TEST`). Đếm trên `1076133c` (danh sách file ở PLAN §3.1):
  hoàn tất cấp — 6 file gọi thẳng `…/complete` + **harness** `ProvisioningHarness.complete(id, body)` (`test/support/provisioning-harness.ts:236-237`,
  gọi `.complete(` ở ~52 file); `…/revocation-completion` 17; hóa đơn **13** (6 gọi thẳng + 7 qua `/api/v1/purchase-invoices${path}`);
  `/subscription-renewals` 10; ca ngoài quy trình 5; `/recording` 3; `/transitions` 2; `PATCH /subscriptions` 19; `PUT /operating-parameters` 7;
  `POST /subscriptions` (thân `planId`) ~46 — chỉ khi OQ-W6-3 = A/B.
- **Harness hoàn tất cấp** giữ chữ ký `complete(id, body, account)`: đọc task (`GET /provisioning-tasks/{id}`, `kind` + `provisioningType`) rồi gọi
  route đúng kiểu (`EXTEND` ⟹ `extension-completion`) với **cùng** `body`; test cố ý gửi field của kiểu khác để lấy mã cũ (`KEY_NOT_APPLICABLE`,
  `K1_CHECKLIST_NOT_ALLOWED`) chuyển sang khẳng định 422 `VALIDATION_ERROR`, ghi căn cứ §7.1 ca H (LUẬT 16).
- Kỳ vọng cũ **không đổi** ngoài đúng phần route/thân (LUẬT 16–17): test đổi route ghi căn cứ (mục SPEC) trong commit; đếm `it`/`expect` trước–sau.

### 10.2. CLI

`--from-notice` giữ `NoticeHandlingService.record` (`personnel/notice/notice-handling.service.ts:81`).

### 10.3. Seed — Owner W6A-16 = A

Seed gọi HTTP qua `ctx.api.call` (bản 1.0 ghi sai là gọi service). Lời gọi tới route bỏ/đổi trên `1076133c`:

| File (`src/cli/seed/steps/`)                                                                                    | Lời gọi                                                        | Gói                                 |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------- |
| `request-actions.ts:401` (+ `request-actions.spec.ts:235`)                                                      | `POST /provisioning-tasks/{id}/complete`                       | B-PROV-G                            |
| `returns.steps.ts:92`                                                                                           | `POST …/revocation-completion` `completion: 'ACCOUNT_REMOVED'` | B-PROV-R                            |
| `demo-documents.steps.ts:331`                                                                                   | `POST /purchase-invoices`                                      | B-INV                               |
| `demo.steps.ts:245`                                                                                             | `POST /out-of-process-cases/{id}/closure` `RECORD_SPENT`       | B-OOP                               |
| `notices.steps.ts:77` (+ `notices.steps.spec.ts`)                                                               | `POST …/recording`                                             | B-NOTICE                            |
| `saas-issues.steps.ts:108`                                                                                      | `POST …/transitions` (kể cả `to: RESOLVED` nếu fixture có)     | B-SAAS                              |
| `catalog.steps.ts:448-451`                                                                                      | `PATCH /subscriptions/{id}` (đã gửi `expectedUpdatedAt`)       | C-SUBU (chỉ khi thân gửi field bỏ)  |
| `catalog.steps.ts:440` (`subscriptionTerms` `:372-401`)                                                         | `POST /subscriptions` `planId` + `kind`                        | — (không đổi, W6A-3 = C)            |
| `renewals.steps.ts:102` (+ `renewals.steps.spec.ts:118`)                                                        | `POST /subscription-renewals`                                  | C-REN                               |
| `ai.steps.ts:21` (+ `ai.steps.spec.ts:29`)                                                                      | `PUT /operating-parameters/{key}` thiếu `reason`               | C-PAR                               |
| `catalog.steps.ts:247` (bước `catalog.workspace-profiles` `:527`)                                               | `PUT /plans/{id}/workspace-profile`                            | C-LEGACY (giữ khóa bước)            |
| `fixture/shared-demo-v4/catalog.ts`, `catalog-extra.ts`, `demo-fixture.types.ts`, `catalog.steps.ts` (thân gói) | `POST/PATCH /plans` phẳng                                      | C-PLAN (hai commit: `k4`, rồi `K3`) |

Mặc định A: mỗi gói sửa **tối thiểu** lời gọi seed + spec seed của route mình (chỉ đổi path/thân, **không** đổi dữ liệu demo); seed hoàn thiện vẫn ở
đợt 8. Kiểm: `CI=true pnpm test -- src/cli/seed/steps/<file>.spec.ts` xanh; chạy seed thật để CI/đợt 8.

## 11. Test bắt buộc

| Mục   | Unit (spec cạnh file)                                                                                                                                          | HTTP (`test/http/<module>/`)                                                                                                                                                                                                                                           | Integration DB thật (`test/integration/<module>/`)                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| W6-01 | `submission/purchase-invoice-submission.dto` (3 schema), controller dựng `link`                                                                                | `purchase-invoice-kinds.http-spec.ts` (201/200, 422×3, 403, 404 route cũ)                                                                                                                                                                                              | `purchase-invoice-kinds.integration-spec.ts` (ca A–C, F, G — so cột với đường cũ)                                      |
| W6-02 | `provisioning.policy.spec.ts` `assertTaskKind` `it.each` 25 cặp (5×5); harness chọn route                                                                      | `provisioning-completions.http-spec.ts`                                                                                                                                                                                                                                | `provisioning-completion-kinds.integration-spec.ts` (A, B, B2 `EXTEND`, B3, G — IT1 200 / IT2 403)                     |
| W6-03 | `revocation-completion.service.spec.ts` (kiểu, `completion` route đặt)                                                                                         | `provisioning-revocations.http-spec.ts`                                                                                                                                                                                                                                | `provisioning-revocation-kinds.integration-spec.ts` (A tiền: `valid_until` + giải phóng cam kết; B; H)                 |
| W6-04 | dto 3 thân                                                                                                                                                     | `vendor-account-review.http-spec.ts` (thêm)                                                                                                                                                                                                                            | `out-of-process-case-routes.integration-spec.ts` (A tiền, B, C vai)                                                    |
| W6-05 | chỉ khi OQ-W6-3 = A/B: `subscription.service.spec`                                                                                                             | `subscriptions.http-spec.ts` (A4, A5, A7)                                                                                                                                                                                                                              | `subscription-declare-lines.integration-spec.ts` (A1, A2, A6)                                                          |
| W6-06 | `subscription-change.service.spec`                                                                                                                             | `subscriptions.http-spec.ts` (D `it.each`)                                                                                                                                                                                                                             | `subscription-update-version.integration-spec.ts` (A, B, F)                                                            |
| W6-07 | `renewal-record.service.spec.ts` (đặc tả trước + `cancel`)                                                                                                     | `subscription-renewals.http-spec.ts` (thêm)                                                                                                                                                                                                                            | `subscription-renewal-routes.integration-spec.ts` (C tiền/seat, F, G, H; đặc tả 0 và 1 dòng trước khi sửa)             |
| W6-08 | `notice.policy.spec.ts` (`assertNoticeKind`)                                                                                                                   | `personnel-notices.http-spec.ts` (thêm)                                                                                                                                                                                                                                | `personnel-notice-recording-kinds.integration-spec.ts` (A ba sự kiện, B)                                               |
| W6-09 | dto                                                                                                                                                            | `saas-issues.http-spec.ts` (thêm)                                                                                                                                                                                                                                      | — (không luật tiền/quyền mới)                                                                                          |
| W6-10 | `parameter-change.service.spec`                                                                                                                                | `operating-parameters.http-spec.ts` (thêm)                                                                                                                                                                                                                             | `operating-parameters-http.integration-spec.ts` (thêm A, B, D) + `parameter-reason-schema.integration-spec.ts` (CHECK) |
| W6-11 | `audit-filter.repo.spec.ts`, danh mục                                                                                                                          | `audit-events.http-spec.ts` (thêm), `audit-actions.http-spec.ts`                                                                                                                                                                                                       | `audit-query-http.integration-spec.ts` (thêm A, B) + gate `audit-action-catalog.gate-spec.ts`                          |
| W6-12 | `policy-document.policy.spec.ts` (snapshot, thoát HTML)                                                                                                        | `policies-document.http-spec.ts`                                                                                                                                                                                                                                       | — (đọc qua service sẵn có, http đủ)                                                                                    |
| W6-13 | `request-timing.policy.spec.ts` (thêm `it.each` A–E, H)                                                                                                        | `request-timing-summary.http-spec.ts`                                                                                                                                                                                                                                  | `request-timing-summary.integration-spec.ts` (A, C, C2, C3, D — dữ liệu qua route thật, ngày cố định)                  |
| W6-14 | —                                                                                                                                                              | `redesign-w6-removed-routes-n.http-spec.ts` (2 route × 3 vai ⟹ 404)                                                                                                                                                                                                    | `license-lot-legacy-import.integration-spec.ts` (B), `workspace-profile-replacement.integration-spec.ts` (C, D)        |
| W6-15 | `plan.dto` (`k4`), builder `declarePlan`                                                                                                                       | `plan-declaration.http-spec.ts` (thêm A–D, F)                                                                                                                                                                                                                          | `plan-http.integration-spec.ts` (thêm A, B)                                                                            |
| W6-16 | chọn câu (`it.each` vi/en/mặc định), filter + interceptor                                                                                                      | `user-messages.http-spec.ts` (A–E)                                                                                                                                                                                                                                     | — ; gate `user-messages.gate-spec.ts` (F)                                                                              |
| seed  | spec seed đã có của file seed bị sửa (`request-actions.spec.ts`, `notices.steps.spec.ts`, `renewals.steps.spec.ts`, `ai.steps.spec.ts`, …) — chỉ đổi path/thân | —                                                                                                                                                                                                                                                                      | —                                                                                                                      |
| chung | —                                                                                                                                                              | **route bỏ:** `test/http/platform/redesign-w6-removed-routes-b.http-spec.ts` (5 route × 3 vai ⟹ 404; tiền lệ `service-accounts-removed`) + khẳng định 5 `operationId` vắng trong `openapi.json`; **thân cũ:** `redesign-w6-old-bodies-c.http-spec.ts` (field cũ ⟹ 422) | —                                                                                                                      |

- Fixture: tổ chức **đủ** theo `QĐ-118d` (IT phụ trách phòng qua `RequestHarness.setItAdminInCharge`, phòng khác giao IT2), Cost Center + ngân sách có
  số, ngày cố định `2026-06-01`; gói `K2` có workspace + dòng giá tháng; gói `K4` qua `POST /license-lots`; không sửa giá/tiền bằng SQL.
- Đột biến (chạy tay một lần, ghi `pkg/<gói>.md`, rồi `git restore`): bỏ kiểm kiểu ở `assertTaskKind` (W6-02 ca B đỏ); controller hóa đơn dựng nhầm
  `link` (W6-01 ca A đỏ); bỏ trừ thời gian chờ (W6-13 ca C đỏ); bỏ `reason` khỏi `after` audit (W6-10 ca A đỏ); `actionPrefix` không kèm dấu chấm
  (W6-11 ca B đỏ).

## 12. Câu hỏi Owner

Ở [QUESTIONS.md](QUESTIONS.md): Owner đã trả `OQ-W6-1` → `OQ-W6-18` (bảng `W6A-n`); còn mở `OQ-W6-19` (thay `planWorkspaceProfileSet`), `OQ-W6-20`
(shape thông điệp). Chưa chốt ⟹ theo khuyến nghị, ghi `D-n` _cần Owner_.

## 13. Ranh giới cho người code

- Chỉ làm đúng SPEC; SPEC không nói mà phải chọn tiền, quyền, trạng thái, người nhận thông báo, mã lỗi FE thấy ⟹ **giữ hành vi cũ**, ghi `D-n`.
- Không sửa luật tiền/kho/ngân sách (`purchase-invoice-plan.service.ts`, `purchase-invoice-*.policy.ts`, `revocation.policy.ts` `planCompletion`,
  `renewal-record.policy.ts`, `subscription-renewal-lines.policy.ts`, `out-of-process-case-closure.service.ts` phần tiền, `budgets/**`, `core/**`).
- Không làm gì ở §2.2. Không `deprecated`. Không dependency mới. Không đổi `subscriptionCreate` (W6A-3 = C).

## 14. Tự chốt theo nguồn

| Mã      | Điểm                                        | Chọn                                                                                                                                                   | Căn cứ                                                                                                                                                            |
| ------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-W6-1  | Tên route theo kiểu                         | `personal-`/`seat-`/`key-`/`internal-` + `-completion`/`-revocation`; `extension-completion` cho task `EXTEND`                                         | V5 §5 A, §6; W5-K5; task `EXTEND` từ chối thân của kiểu khác (`provisioning-grant-completion.service.ts:56-57`)                                                   |
| T-W6-2  | Route giữ path đổi thân                     | `POST/PATCH /subscriptions`, `POST /subscription-renewals`, `…/closure`, `…/transitions`                                                               | V5 §6 _đổi thân tại chỗ_: tên route vẫn đúng hành động còn lại                                                                                                    |
| T-W6-3  | Message của route tách                      | dùng lại message cũ                                                                                                                                    | FE đã hiểu; hành động không đổi                                                                                                                                   |
| T-W6-4  | Path ca ngoài quy trình                     | `spend-recording`, `revocation`                                                                                                                        | khuôn danh từ hành động (`access-cut`, `withdrawal`)                                                                                                              |
| T-W6-5  | SaaS                                        | một route giải quyết + `transitions` ba trạng thái                                                                                                     | V5 §3.3: một field điều kiện là `resolution`; ba trạng thái còn lại chung thân                                                                                    |
| T-W6-6  | Lọc audit                                   | `action` danh sách ≤ 20 + `actionPrefix`; **không** thêm chỉ mục                                                                                       | thêm, không phá; demo nhỏ; chỉ mục cần migration — ghi rủi ro                                                                                                     |
| T-W6-7  | `/audit-actions` là collection              | phân trang `pageSize ≤ 500`                                                                                                                            | gate collection qua không cần mục registry (registry chỉ co — `api-contract.md:102-106`)                                                                          |
| T-W6-8  | Hình response `KPI-2`                       | object khóa cố định, không mảng                                                                                                                        | khỏi `NESTED_ARRAYS` (thêm mục cần Owner)                                                                                                                         |
| T-W6-9  | Chỗ đặt file                                | §6 bảng                                                                                                                                                | trần 25 file; `purchase-invoice/` đầy ⟹ sửa tại chỗ                                                                                                               |
| T-W6-10 | Tên file mảnh registry                      | `*-redesign-w6-b.ts`, `*-redesign-w6-c.ts`                                                                                                             | `*-w6.ts` đã có (`api-collection-registry-nested-w6.ts`, của `qd103-108` W6)                                                                                      |
| T-W6-11 | Dải migration                               | `20261220…`                                                                                                                                            | migration cuối `20261211000100`; chừa `20261215…` cho đợt 5                                                                                                       |
| T-W6-12 | Người đổi tham số trong lịch sử             | `changedByAppUserId` (id), không tên                                                                                                                   | cột sẵn có; lấy tên cần cạnh module mới (`identity-access`)                                                                                                       |
| T-W6-13 | Test route bỏ                               | một file mỗi làn ở `test/http/platform/`                                                                                                               | hai làn không chung file                                                                                                                                          |
| T-W6-14 | Tải chính sách                              | `?format=markdown\|html`, tên tệp `<code>-v<n>`                                                                                                        | `QĐ-115at` "Markdown/HTML"; một route                                                                                                                             |
| T-W6-15 | Thứ tự kiểm task                            | cấp/thu hồi (`IS_REVOCATION`/`NOT_REVOCATION`) trước kiểu                                                                                              | giữ thứ tự kiểm cũ, chỉ thêm                                                                                                                                      |
| T-W6-16 | Field bắt buộc theo kiểu vào schema         | thiếu ⟹ 422 `VALIDATION_ERROR` (cùng status với mã riêng cũ)                                                                                           | mục đích của tách là `required` đúng luật (V5 §2)                                                                                                                 |
| T-W6-17 | Danh mục hành động audit (bản 1.0 OQ-W6-11) | hằng số trong module `audit` (`action`, `module`, `resourceType`, nhãn tiếng Việt) + gate quét literal action đỏ khi chưa đăng ký                      | `QĐ-118b` giữ "`GET /audit-actions` (danh mục hành động **kèm nhãn** để FE lọc)" ⟹ chỉ phương án có nhãn đạt; action dựng động/ngoài vùng quét — _Owner W6A-17_   |
| T-W6-18 | HTML tải chính sách (bản 1.0 OQ-W6-13)      | không thư viện: HTML = cùng cấu trúc, thoát ký tự, đoạn theo dòng trống                                                                                | LUẬT CỨNG (PLAN §8) và CODE-PROMPT đợt 4 §5.4 cấm dependency npm mới; `QĐ-115at` chỉ đòi "Markdown/HTML"                                                          |
| T-W6-19 | PR hóa đơn sớm (bản 1.0 OQ-W6-14)           | G0 + B-INV CI xanh, review ⟹ PR riêng `feat/redesign-w6-inv` → `dev`                                                                                   | handoff `coordinator-2026-11-28` §2 _PR / merge_ (điều phối mở PR khi CI không đỏ mới, Owner squash); §5 mục 3 (đợt 5 sau)                                        |
| T-W6-20 | Hoàn tất task `EXTEND`                      | route thứ năm `extension-completion`                                                                                                                   | review B1: `writeExtension` từ chối `k1Checklist`/`licenseKeyId` (`provisioning-grant-completion.service.ts:56-57`) ⟹ không route kiểu nào hoàn tất được `EXTEND` |
| T-W6-21 | Thời gian chờ trưởng phòng của `KPI-2`      | sinh ra đã chờ = [`createdAt` → `STEP_ASSIGNED_FROM_WAIT` đầu]; chờ lại = [`STEP_WAITING` `NO_DEPARTMENT_HEAD` → `STEP_ASSIGNED_FROM_WAIT` kế] (§7.11) | không đổi audit; bước nhu cầu chỉ chờ vì `NO_DEPARTMENT_HEAD` (`routing.policy.ts:35-40`)                                                                         |
| T-W6-22 | Chỗ kiểm kiểu task                          | lệnh đầu của `write`; `EVIDENCE_REQUIRED` (ngoài tx) thắng `KIND_MISMATCH`                                                                             | `check` đồng bộ, record không có `provisioningType` (`provisioning-task-frame.service.ts:58`, `:78`)                                                              |
| T-W6-23 | Chỗ đặt bảng thông điệp                     | `src/app/messages/*.ts` + cổng DI ở `src/infrastructure/http/`                                                                                         | tầng ADR-0019: infrastructure không import module; gốc lắp ráp chỉ cần chuỗi mã                                                                                   |
| T-W6-24 | Ví dụ OpenAPI khi có thông điệp vi/en       | giữ câu tiếng Anh của lớp lỗi; `info.description` nói `Accept-Language`                                                                                | không đổi `openapi-example-*`; ví dụ tất định                                                                                                                     |
| T-W6-25 | `licenseKeyList?subscriptionId=`            | giữ (lọc đọc), backlog                                                                                                                                 | ngoài trả lời Owner (chỉ bỏ `licenseKeyImport`)                                                                                                                   |

## 15. Đã áp review 1.0

Review độc lập bản 1.0 (điều phối, 29/11). Mỗi mã → chỗ sửa ở bản 1.1.

| Mã  | Nội dung review                                                                                                                                | Đã sửa                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Task `EXTEND` đi nhánh `writeExtension`, từ chối `k1Checklist`/`licenseKeyId` ⟹ không route kiểu nào hoàn tất được                             | §7.1 thêm `extension-completion` (ca B2, B3), §8.1 #7b, §9, T-W6-20; số operation +1 (tổng cuối **497**, bản 1.2); PLAN B-PROV-G, Global Constraints                |
| B2  | Seed gọi HTTP các route bỏ/đổi; §2.3/§10 ghi sai                                                                                               | §2.2, §2.3 mục 4, §10.3 bảng 10 file seed theo gói; OQ-W6-16; PLAN §3.1 thêm file seed vào từng gói                                                                 |
| B3  | `KPI-2`: bước sinh ra đã chờ không ghi `STEP_WAITING`; `STEP_ASSIGNED_FROM_WAIT` chỉ có lý do ở `before`, `pageOfResources` không trả `before` | §7.11 chốt cách tính theo `createdAt` + `stepKind = NEED` (T-W6-21), ca C, C2, C3; không đổi audit                                                                  |
| R1  | `check` đồng bộ, record không có kiểu; kiểu chỉ đọc trong `write`; `cleanEvidence`, `files.attach`, `assertNotBefore` chạy trước               | §6 _Kiểm kiểu_ (đầu `write`, thứ tự lỗi), §7.1, §7.4, T-W6-22; PLAN LUẬT 12, B-PROV-G thêm `provisioning-grant-completion.service.ts`                               |
| R2  | Harness `complete(id, body)` gọi `/complete`, ~52 file; 5 file grep nhầm                                                                       | §10.1 harness chọn route theo kiểu; PLAN B-PROV-G bỏ `budget-attachments`, `document`, `budget-attachment-harness`, `document-harness`, `flow-budget`, thêm harness |
| R3  | Test hóa đơn ≥ 13 file; `UNIQUE_ARRAYS` cần chủ                                                                                                | §10.1; PLAN B-INV thêm 7 file + `openapi-request-rules.http-spec.ts:29-33`; `vendor-account-review.integration-spec.ts` chia B-INV → B-OOP tuần tự                  |
| R4  | PR hóa đơn sớm cần tự sinh `openapi.json`/`docs/generated`/số operation; controller sát trần, thư mục đủ 25 file                               | §6 nhóm `submission/` duyệt trước; PLAN §1 cổng INV, cách làn B/C `git merge origin/dev` sau squash, INV đặt 483 operation                                          |
| R5  | PLAN §3.3 "B bỏ dòng `:279`" sai                                                                                                               | PLAN §3.1 B-SAAS, §3.3 sửa (dòng `:279` giữ)                                                                                                                        |
| R6  | Đường `lines` chỉ nhận `K2` (`SUBSCRIPTION_LINE.PLAN_NOT_K2`); `K1`/`K4`/`K5` hôm nay có mã riêng                                              | §7.5 bảng mã theo phương án, ca A7, test đổi kỳ vọng (`plan-key-binding`, `license-lot-http`); §8.3                                                                 |
| R7  | `cancel` cho kỳ 0/1 dòng                                                                                                                       | §7.7 bảng input `cancel` theo số dòng; kỳ 0 dòng có thật (migration `20261203000100:17,29`); ca G, H; đặc tả ghim 0 dòng                                            |
| R8  | QUESTIONS: OQ-5/9/10 phải vào chữ QĐ; OQ-2 ghi `QĐ-118d`; OQ-3 mặc định không phá; OQ-11/13/14 thành tự chốt; thêm câu mới                     | QUESTIONS bản 1.1 (OQ-W6-15 chữ QĐ mở rộng; OQ-W6-3 mặc định C; OQ-W6-16, 17, 18 mới); T-W6-17, 18, 19                                                              |
| NIT | `revocation-harness.ts` khỏi G0; FE thêm 3 file; manifest 399 dòng                                                                             | PLAN G0; §9; PLAN G0 "399 dòng, sau gom ≤ 399"                                                                                                                      |

## 16. Owner trả lời 29/11 (bản 1.2)

Bảng đầy đủ ở QUESTIONS _Owner trả lời 29/11_ (`W6A-1` → `W6A-18`). Đổi ở SPEC: §2.2 (W6-05 hoãn), §3.3 (+2 route bỏ), §4 (W6-14 → W6-16, cột Gói/Làn theo
PLAN 1.2 — hai làn B ‖ C + M-MSG; bản 1.3), §7.14 → §7.16 (mới), §8.1–8.3, §9, §10.3 (+ seed), §11, §12, §14 (T-W6-23 → 25). §7.5 giữ làm tham chiếu backlog (không chạy).
