# SPEC — Gói "notifications clarity": thông báo cấp/thu hồi và gia hạn nói rõ "cho ai, phòng nào, ai làm gì" (bản 1.0, 02/12/2026)

> Chỉ tài liệu. **Chưa có code, chưa chạy test.** Mọi `file:line` tính trên snapshot `D:/FPT/FALL2026/Code/w8-audit` @ `2dea6f6af` (= đợt 8 kèm bảng câu vi/en).
> Gói chạy trên nhánh mới `feat/notify-clarity` tạo từ `dev` **sau khi đợt 8 đã squash vào `dev`**; trước khi code, người làm đối chiếu lại từng `file:line` (§11.6).

- **Kế hoạch:** [PLAN.md](PLAN.md). Khi tạo nhánh, chép SPEC + PLAN vào BE `docs/reviews/notify-clarity-<ngày>/` (AGENTS.md: wave mới sống ở `docs/reviews/<wave>/`).
- **Nguồn (thứ tự thẩm quyền):** (1) Owner duyệt 02/12, mục "gói thông báo" 1–6 trong `NOTE MD/w8-coordinator-decisions-2026-12-02.md`; (2) audit `NOTE MD/notifications-audit-2026-12-02.md`
  (§3, §4, §7.3, §8 F1–F7); (3) `Docs/Decisions/project-decisions.md` — `QĐ-94c`, `QĐ-99h`, `QĐ-103e`, `QĐ-106i`, `QĐ-113g`, `QĐ-114p`, `QĐ-118d/e/f/g`, `QĐ-120o`, `QĐ-120p`; (4) code snapshot.
- **Skill-first (CLAUDE.md workspace):** mỗi lượt thực thi bắt đầu bằng Skill Preflight — quy trình `superpowers:executing-plans` (hoặc `superpowers:subagent-driven-development`),
  chuyên đề `agent-skills:incremental-implementation`, `superpowers:test-driven-development`, repo skill `.claude/skills/be-quick-check/SKILL.md`, kết thúc bằng
  `superpowers:verification-before-completion`. Đầu báo cáo liệt kê skill đã đọc.

## Mục lục

§0 Quyết định Owner áp dụng · §1 Mục tiêu · §2 Phạm vi · §3 Khối dùng chung (tên người, tham số Request, thông báo cũ, người nhận, tách file) ·
§4 Ưu tiên 1 — cấp/thu hồi · §5 Mã mới `REVOCATION_TASK_OPENED` · §6 Ưu tiên 2 — gia hạn · §7 Lô chỉ sửa câu (§7.3 audit) · §8 Lệch QĐ F2–F7 ·
§9 Tách người đọc (`REQUEST_READY_FOR_GRANT`, `SUBSCRIPTION_RENEWAL_RED_ALERT`) · §10 Nghiệm thu chung · §11 Sáu mục cốt lõi · §12 Rủi ro · §13 Câu hỏi mở ·
§14 Catalogue FE.

## 0. Quyết định Owner 02/12 áp dụng (ràng buộc)

| #   | Quyết định                                                                                                                    | Áp ở                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1   | Thông báo gửi IT/Super Admin in người dạng **"Họ tên (mã NV)"** + phòng; `NameKind` `EMPLOYEE_DETAIL` cho người thụ hưởng/người gửi | §3.1 và mọi mục §4, §5                     |
| 2   | Thông báo gia hạn **không** in số tiền (giữ `FIGURE_WORDS`)                                                                   | §6 — không khóa nào chứa tiền              |
| 3   | `REQUEST_READY_FOR_GRANT` gửi Super Admin (phòng chưa có IT dùng được): câu riêng, tách theo `audience`                        | §4.1, §9                                   |
| 4   | Nhắc hết hạn quyền gửi trưởng phòng nêu việc cần làm: "trưởng phòng có thể tạo Request tiếp tục thay nhân viên" (`QĐ-94c`)    | §6.3, §6.4                                 |
| 5   | **Thêm** thông báo cho IT phụ trách phòng khi tác vụ thu hồi mở do trả quyền / thu hồi ghế bỏ (mã mới)                        | §5                                         |
| 6   | Sửa lệch QĐ: F3, F4, F2, F5–F7. Phạm vi: ưu tiên 1 + ưu tiên 2 + lô §7.3. Không migration, không đổi OpenAPI                    | §8; §2                                     |

## 1. Mục tiêu

Người đọc một thông báo cấp/thu hồi/gia hạn biết ngay **của ai (Họ tên + mã NV), phòng nào, ai gửi, mình phải làm gì** mà không phải mở chi tiết —
đặc biệt IT Admin (cấp/thu hồi cho đúng người) và Super Admin (nhiều thông báo của họ không có `target` vì không đọc được route đích, nên câu là nguồn
thông tin duy nhất). Không đổi thời điểm phát, không đổi `eventKey` (chống trùng giữ nguyên), không đổi hình dạng API.

**Thành công khi** (chi tiết §10): 30 mã (29 mã có sẵn + 1 mã mới) in đúng câu vi/en của SPEC; người nhận đúng `QĐ-118` ở 4 chỗ đổi người nhận (F3 ×2, F4, mã mới) và
2 chỗ tách người đọc; thông báo đã lưu (thiếu khóa mới) in **đúng câu hôm nay** trừ các dòng §3.3 bảng B; `openapi.json` không đổi; bộ kiểm nhanh xanh; CI GitHub đầy đủ xanh.

## 2. Phạm vi

### 2.1. Trong phạm vi

| Nhóm                              | Mã                                                                                                                                                                                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ưu tiên 1 — cấp/thu hồi (§4)      | `REQUEST_READY_FOR_GRANT`, `STEP_ASSIGNED`, `STEP_CLOSED_BY_WITHDRAWAL`, `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED`, `REQUEST_BENEFICIARY_GONE_IT_CHECK`, `IT_ADMIN_SELF_EXECUTED`, `REVOCATION_OVERDUE`, `ACCOUNT_LOCK_OVERDUE`, `DEPARTURE_ACCESS_BLOCKED`, `TRANSFER_RIGHTS_REVOKING`, `LEAVER_K1_ACCESS_RUNS_ON`, `UNPLACED_WORK_WAITING`, `UNPLACED_WORK_DESIGNATED` (14) |
| Mã mới (§5, Owner mục 5)          | `REVOCATION_TASK_OPENED` (1)                                                                                                                                                                                                                                |
| Ưu tiên 2 — gia hạn (§6)          | `REQUEST_RENEWAL_APPLIED`, `REQUEST_RENEWAL_NOT_APPLIED`, `LICENSE_EXPIRY_REMINDER`, `RENEWAL_WINDOW_OPENED`, `SUBSCRIPTION_RENEWAL_ALERT`, `SUBSCRIPTION_RENEWAL_RED_ALERT`, `SUBSCRIPTION_RENEWAL_KEPT`, `SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED`, `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`, `SUBSCRIPTION_EXPIRY_MARKED` (10) |
| Lô chỉ sửa câu §7.3 (§7)          | `EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`, `ABRUPT_DEPARTURE_RECORDED`, `STEP_SLA_NO_SUPERIOR` (4; ba mã còn lại của §7.3 — `DEPARTURE_ACCESS_BLOCKED`, `TRANSFER_RIGHTS_REVOKING`, `SUBSCRIPTION_EXPIRY_MARKED` — đã ở nhóm trên; `REQUEST_READY_FOR_GRANT` được thay bằng §4.1; `RETURN_REQUESTED` bỏ, D-5) |
| Lệch QĐ (§8)                      | F2 (kiểm, không đổi người nhận), F3 (2 mã ở trên), F4 `USAGE_SOURCE_STALE` (1), F5 (catalogue FE), F6 (comment), F7 (ghi chú mã chết/nhãn chết)                                                                                                             |
| Khối dùng chung (§3)              | `NameKind` `EMPLOYEE_DETAIL`, formatter `:person`, nguồn tên "Họ tên (mã NV)", helper tham số Request, tách file câu mf1                                                                                                                                     |
| Tài liệu FE (§14)                 | `Docs/Figma UI-UX/API-Integration/catalog/notifications.md` + `changes/CHANGELOG.md` + file thay đổi mới                                                                                                                                                    |

**Tổng: 30 mã đổi** (29 có sẵn + 1 mới). Mã có sẵn chỉ đổi chữ (không đổi emitter): `DEPARTURE_ACCESS_BLOCKED`, `TRANSFER_RIGHTS_REVOKING`, `UNPLACED_WORK_DESIGNATED`,
`RENEWAL_WINDOW_OPENED`, `EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`, `ABRUPT_DEPARTURE_RECORDED`, `STEP_SLA_NO_SUPERIOR` (8).

### 2.2. Ngoài phạm vi

| Việc                                                                                                                            | Lý do                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ~98 mã mức Thấp còn lại của audit §5 (`REQUEST_REJECTED`, `REQUEST_GRANTED`, `RETURN_COMPLETED`, `COMMITMENT_RELEASED_BY_WITHDRAWAL`, `STEP_SLA_*` khác…) | Owner chỉ chọn ưu tiên 1 + 2 + §7.3                                                                                                 |
| Số tiền trong thông báo gia hạn                                                                                                 | Owner mục 2: giữ `FIGURE_WORDS` (`inbox.policy.ts:15`)                                                                                |
| Phương án B (đổi tên `requestId:name` cho mọi thông báo, audit §7.4)                                                            | Không theo sự kiện; audit khuyến nghị A                                                                                                |
| Đổi `title` của mã có sẵn (trừ nhánh `audience` mới)                                                                           | Giữ tiêu đề thông báo cũ y nguyên; tiêu đề mới chỉ cho người đọc mới (Super Admin, Finance)                                           |
| Nhãn `workKind.PROVISIONING_TASK` = "tác vụ thu hồi quyền" dùng cả cho tác vụ gia hạn (`provisioning-extension.service.ts:96-103`) | Lệch nhỏ ngoài audit; ghi vào danh sách Prompt 4+6 (§12 R-7). Gói này **không** thêm `planId` ở emitter gia hạn để không làm câu sai thêm |
| `COMMITMENT_RELEASED_BY_WITHDRAWAL` không có Super Admin dự phòng                                                               | Owner chỉ nêu F3 cho 2 mã; ghi Prompt 4+6                                                                                             |
| Sổ QĐ (`QĐ-121+`)                                                                                                               | Lượt tài liệu cuối; gói này chỉ ghi các tự chốt D-x                                                                                   |
| Migration, `openapi.json`, FE code                                                                                              | `params Json` (`prisma/models/notifications.prisma:48`); `code: z.string()` (`inbox.dto.ts:32`) ⟹ mã mới không vào OpenAPI; FE hiện thẳng `title`/`message` |

### 2.3. Giả định và tự chốt (an toàn nhất, đảo được)

| Mã  | Tự chốt                                                                                                                                                                                                                                                                   | Lý do                                                                                                                                                                         | Đảo ngược                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| D-1 | `EMPLOYEE_DETAIL` được chọn bằng **formatter `:person`** trong câu, không bằng cách đổi `NAME_KIND_BY_KEY` của khóa                                                                                                                                                         | `NAME_KIND_BY_KEY` theo khóa toàn cục (`notification-text.types.ts:22-45`): đổi `beneficiaryEmployeeId` sẽ đổi cả `REQUEST_CANCELLED_BENEFICIARY_GONE` (gửi người yêu cầu, `status-rule.policy.ts:55-66`) — trái Owner mục 1 (chỉ IT/Super Admin) | Đổi map theo khóa; xóa formatter                  |
| D-2 | Quy tắc dùng `:person`: mọi `requesterEmployeeId`/`beneficiaryEmployeeId` **mới** của gói; và khóa người-là-đối-tượng có sẵn trong **mã/nhánh chỉ IT/Super Admin đọc** (bảng §3.1). `STEP_ASSIGNED` (người giữ bước có thể là trưởng phòng/Người duyệt chi) cũng dùng `:person` vì một câu cho mọi người giữ bước | Một câu cho một mã; mã NV không phải dữ liệu nhạy cảm với trưởng phòng/Người duyệt chi; tách câu theo `stepKind` làm phức tạp không cần                                      | Đổi `:person` → `:name` ở `STEP_ASSIGNED`         |
| D-3 | Bỏ `submittedOn` (audit §3.1)                                                                                                                                                                                                                                             | Một người không có hai Request mở cùng gói (`HAS_OPEN_REQUEST`: `group-submission-facts.service.ts:146,174`, `group-request.policy.ts:142`; Request lẻ qua cùng bộ giới hạn — người làm xác minh ở T4) ⟹ "gói + Họ tên (mã NV)" đã phân biệt; đổi `submitted_at` sang ngày làm việc cần múi giờ tổ chức mỗi sự kiện | Thêm `submittedOn` bằng `businessToday(submittedAt)` |
| D-4 | Bỏ `daysLeft` (audit §4.2) và `currentEndDate` (audit §4.1)                                                                                                                                                                                                               | `daysLeft` tính lúc ghi nên sai khi đọc ngày sau (câu dựng lúc đọc); `currentEndDate` cần đọc bảng quyền của `licensing` từ projector `requests` (không rẻ)                     | Thêm khi có nguồn rẻ                              |
| D-5 | `RETURN_REQUESTED`: **không** in `handoverDueOn` (§7.3 audit)                                                                                                                                                                                                             | Emitter luôn ghi `handoverRequired: false`, `handoverDueOn: null` (`return-request.service.ts:83-84`); bàn giao đã bỏ (`QĐ-110g`); in cho thông báo rất cũ sẽ đòi việc không còn | In lại khi bàn giao trở lại                       |
| D-6 | `REQUEST_READY_FOR_GRANT`: giữ gửi `beneficiaryCount` (khóa cũ) nhưng câu in `moreBeneficiaries`                                                                                                                                                                          | Thông báo cũ chỉ có `beneficiaryCount`; câu cũ giữ nguyên; câu mới nói "và n người khác" rõ hơn "n người"                                                                      | In `beneficiaryCount`                              |
| D-7 | Thông báo Super Admin của `REQUEST_READY_FOR_GRANT`: **một** intent mà `audience` theo cờ dự phòng (không hai intent song song)                                                                                                                                             | Người nhận của một Request là *hoặc* IT làm được *hoặc* Super Admin (`request-status-recipients.service.ts:68-78`), không bao giờ cả hai                                       | —                                                 |
| D-8 | Mã mới chỉ phát khi **tạo** tác vụ thu hồi mới (không khi thêm lý do vào tác vụ đang sống) và chỉ cho nguồn `RETURN`, `MANAGER_NOT_NEEDED`, `GHOST_SEAT`                                                                                                                  | Owner mục 5 ("trả quyền / thu hồi ghế bỏ"); tác vụ đang sống IT đã có trong hàng việc; nguồn trả quyền của trưởng phòng là `MANAGER_NOT_NEEDED` (`return-seat-gate.service.ts:66`) | Mở rộng danh sách nguồn                           |
| D-9 | F4: người nhận `USAGE_SOURCE_STALE` = **IT Admin phụ trách ứng dụng** (`QĐ-118f`, `QĐ-118l`), không dùng được ⟹ Super Admin                                                                                                                                               | Báo cáo usage theo ứng dụng, không theo phòng; ứng dụng có một IT phụ trách (`CatalogApi.getApplicationResponsibleItAdminId`, `catalog.api.ts:309-311`)                       | Gửi IT phụ trách các phòng có người giữ ứng dụng |
| D-10 | F2: **không** đổi người nhận; ghi bất biến + test                                                                                                                                                                                                                       | Kiểm xong: `AccessRequest.departmentId` = phòng người thụ hưởng lúc gửi (§8 F2)                                                                                                | —                                                 |

## 3. Khối dùng chung

### 3.1. Tên người "Họ tên (mã NV)" — `NameKind` `EMPLOYEE_DETAIL` + formatter `:person`

| Mảnh                     | Hôm nay                                                                                                      | Sau                                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NameKind`               | 9 loại (`notifications.extension-points.ts:8-17`)                                                             | + `'EMPLOYEE_DETAIL'`                                                                                                                                                                     |
| `NAME_FALLBACK`          | `notification-text.types.ts:52-62`                                                                           | + `EMPLOYEE_DETAIL: { vi: 'một nhân viên', en: 'an employee' }` (như `EMPLOYEE`)                                                                                                          |
| Formatter                | `TEMPLATE_FORMATS = ['name','date','enum','list','quarter','vnd']` (`inbox-notification-text.policy.ts:26`) | + `'person'`. `{key:person}`: khóa có loại `EMPLOYEE` (theo `NAME_KIND_BY_KEY`) ⟹ tra loại `EMPLOYEE_DETAIL`; khóa không phải `EMPLOYEE` ⟹ in rỗng (như `:name` với khóa lạ, `:189-194`) |
| Gom tên cả trang         | `nameRefsOfTemplate` chỉ nhìn `format === 'name'` (`:266-282`)                                               | nhìn cả `'person'`, trả `{kind:'EMPLOYEE_DETAIL', id}`; `InboxViewService.namesOf` không đổi (đã gom theo loại, `inbox-view.service.ts:66-91`) ⟹ tối đa **+1 truy vấn** mỗi trang      |
| `NAME_KIND_BY_KEY`       | `notification-text.types.ts:22-45`                                                                           | + `requesterEmployeeId: 'EMPLOYEE'`, `responsibleItAdminEmployeeId: 'EMPLOYEE'` (khóa mới)                                                                                                |
| Nguồn tên                | `EmployeeNotificationNamesListener` chỉ `['EMPLOYEE']`, "chỉ họ tên" (`employee-notification-names.listener.ts:10-35`); repo `namesOf` chọn `fullName` (`employee-directory.repo.ts:109-118`) | `kinds: ['EMPLOYEE','EMPLOYEE_DETAIL']`; `EMPLOYEE` giữ nguyên; `EMPLOYEE_DETAIL` ⟹ repo `labelsOf(ids, tx?)` chọn `{ id, fullName, employeeCode }` (một truy vấn) ⟹ `` `${fullName} (${employeeCode})` ``; `employeeCode` rỗng sau `trim()` ⟹ chỉ `fullName`. Sửa comment lớp (không còn "nothing else") |
| `PERSONNEL_EVENT_RECORDED` "Bạn" | `SELF_NAMED_CODES` thay tên `EMPLOYEE` (`:342-368`)                                                     | Không đổi (mã này dùng `:name`)                                                                                                                                                           |

**Khóa và nhánh dùng `:person` (D-2):**

| Mã                                                         | Khóa → `:person`                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `REQUEST_READY_FOR_GRANT`, `STEP_ASSIGNED`, `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED` | `requesterEmployeeId`, `beneficiaryEmployeeId` (mới)                  |
| `STEP_CLOSED_BY_WITHDRAWAL`                                | `requesterEmployeeId` (mới)                                          |
| `REQUEST_BENEFICIARY_GONE_IT_CHECK`                        | `beneficiaryEmployeeId` (có sẵn, mã chỉ IT/SA), `requesterEmployeeId` (mới) |
| `IT_ADMIN_SELF_EXECUTED`                                   | `employeeId` (có sẵn, chỉ Super Admin)                               |
| `REVOCATION_OVERDUE`, `ACCOUNT_LOCK_OVERDUE`, `DEPARTURE_ACCESS_BLOCKED`, `ABRUPT_DEPARTURE_RECORDED`, `LEAVER_K1_ACCESS_RUNS_ON`, `UNPLACED_WORK_WAITING`, `UNPLACED_WORK_DESIGNATED`, `REVOCATION_TASK_OPENED` | `employeeId` (chỉ IT/SA đọc) |
| `TRANSFER_RIGHTS_REVOKING`                                 | `employeeId` ở nhánh `otherwise` (IT); nhánh `true` (người chuyển) không in tên |
| `LICENSE_EXPIRY_REMINDER`                                  | `holderEmployeeId` **chỉ nhánh `IT_ADMIN`**                          |

Mọi khóa người khác (người giữ bước, IT phụ trách thuê bao, người ghi kết quả, người giữ quyền ở câu cho nhân viên/trưởng phòng) giữ `:name`.

### 3.2. Tham số người của Request — helper `requestPeopleParams`

Thêm vào `src/modules/requests/status/rules/status-rule.policy.ts` (file 80 dòng, cạnh `beneficiariesOf` `:25-29`):

```ts
export function requestPeopleParams(
  event: StatusEvent,
  request: RequestFacts,
): { requesterEmployeeId: string; beneficiaryEmployeeId: string | null; moreBeneficiaries: number; departmentId: string };
```

| Khóa                    | Giá trị                                                                                                                         | Nguồn (không thêm truy vấn)                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `requesterEmployeeId`   | `request.requesterEmployeeId`                                                                                                   | `RequestFacts` (`request-status.repo.ts:21,35`)          |
| `beneficiaryEmployeeId` | người đầu của `beneficiariesOf(event, request)`; **`null` khi danh sách đó đúng một người và là người yêu cầu** (Request tự xin) | `beneficiariesOf` (`status-rule.policy.ts:25-29`; sự kiện theo dòng nêu đúng người) |
| `moreBeneficiaries`     | `beneficiariesOf(...).length − 1` (0 ⟹ nhóm `[ ]` ẩn, `inbox-notification-text.policy.ts:235-239`)                              | như trên                                                 |
| `departmentId`          | `request.departmentId` (= phòng người thụ hưởng lúc gửi — §8 F2)                                                                | `RequestFacts`                                           |

Câu đọc: "Yêu cầu Figma – Professional **của** Trần Thị Bình (NV0002) **cho** Nguyễn Văn An (NV0001) và 2 người khác (phòng Thiết kế)…"; Request tự xin:
"Yêu cầu Figma – Professional của Nguyễn Văn An (NV0001) (phòng Thiết kế)…".

### 3.3. Thông báo đã lưu (thiếu khóa mới)

Câu dựng lúc đọc (`inbox-view.service.ts:54`), nên mọi đổi chữ áp cả thông báo đã lưu. Quy tắc **R-OLD**: với `params` của hôm nay (không có khóa mới) mỗi mã in
**đúng chuỗi hôm nay** (bảng A), **trừ** đúng các dòng bảng B (đổi có chủ đích, mỗi dòng có test chuỗi mới). Mọi khóa mới nằm trong nhóm `[ … ]` hoặc là `by` của biến thể
mà `otherwise` = câu hôm nay; khóa mới được thêm vào `MAY_BE_ABSENT` (`notification-text.absent.spec.ts:24-71`).

**Bảng A — thông báo cũ in y hệt hôm nay:** `REQUEST_READY_FOR_GRANT`, `STEP_ASSIGNED`, `STEP_CLOSED_BY_WITHDRAWAL`, `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED`,
`REQUEST_RENEWAL_APPLIED`, `REQUEST_RENEWAL_NOT_APPLIED`, `SUBSCRIPTION_RENEWAL_ALERT`, `SUBSCRIPTION_RENEWAL_RED_ALERT`, `SUBSCRIPTION_RENEWAL_KEPT`,
`SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED`, `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`, `USAGE_SOURCE_STALE`, `IT_ADMIN_SELF_EXECUTED` (câu; tên người xem bảng B).

**Bảng B — đổi có chủ đích, áp cả thông báo cũ:**

| Mã                                                                                                                                                                                                                                       | Đổi gì với thông báo cũ                                                                     | Căn cứ                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------- |
| `REQUEST_BENEFICIARY_GONE_IT_CHECK`, `IT_ADMIN_SELF_EXECUTED`, `REVOCATION_OVERDUE`, `ACCOUNT_LOCK_OVERDUE`, `DEPARTURE_ACCESS_BLOCKED`, `ABRUPT_DEPARTURE_RECORDED`, `LEAVER_K1_ACCESS_RUNS_ON`, `UNPLACED_WORK_WAITING`, `UNPLACED_WORK_DESIGNATED`, `TRANSFER_RIGHTS_REVOKING` (nhánh IT), `LICENSE_EXPIRY_REMINDER` (nhánh IT) | tên người thêm " (mã NV)"                                                                   | Owner mục 1 (`:person`)    |
| `DEPARTURE_ACCESS_BLOCKED`, `ABRUPT_DEPARTURE_RECORDED`, `EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`                                                                                                                           | in phòng từ `departmentId` đã lưu                                                           | §7.3 audit                 |
| `TRANSFER_RIGHTS_REVOKING`                                                                                                                                                                                                               | in phòng mới từ `toDepartmentId` đã lưu                                                     | §7.3 audit                 |
| `STEP_SLA_NO_SUPERIOR`                                                                                                                                                                                                                   | in người giữ bước từ `holderEmployeeId` đã lưu                                              | §7.3 audit                 |
| `SUBSCRIPTION_EXPIRY_MARKED`                                                                                                                                                                                                             | in ngày kết thúc từ `endDate` đã lưu                                                        | §7.3 audit                 |
| `LICENSE_EXPIRY_REMINDER` (nhánh `HEAD`), `RENEWAL_WINDOW_OPENED` (nhánh `HEAD`)                                                                                                                                                         | thêm câu "việc trưởng phòng làm được"                                                       | Owner mục 4                |

### 3.4. Người nhận theo `QĐ-118` (chỉ các chỗ đổi; còn lại giữ nguyên)

| Mã                                                          | Hôm nay                                                                                       | Sau                                                                                                                                  | Căn cứ                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `REQUEST_READY_FOR_GRANT`                                   | IT làm được của `request.departmentId` (phụ trách + làm thay), không ai ⟹ Super Admin          | **Không đổi người**; thêm `audience` `IT_ADMIN`/`SUPER_ADMIN` để chọn câu                                                            | `QĐ-114p`, `QĐ-118e`       |
| `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED`      | `facts.itAdminEmployeeId` (= `defaultAssignee`: làm thay ?? phụ trách); null ⟹ **không ai**    | như cũ; null ⟹ **Super Admin dùng được** (`audience: 'SUPER_ADMIN'`)                                                                  | F3: `QĐ-118g`, `QĐ-118e`   |
| `USAGE_SOURCE_STALE`                                        | **mọi** IT Admin dùng được (`usage-stale-notice.service.ts:26`)                               | IT Admin phụ trách ứng dụng nếu dùng được (`IT_ADMIN`); không ⟹ Super Admin dùng được (`SUPER_ADMIN`); không ai ⟹ không ghi        | F4: `QĐ-118g`, `QĐ-118f/l` |
| `SUBSCRIPTION_RENEWAL_RED_ALERT`                            | `[itAdmin, finance]` một lần `tell`, cùng câu                                                  | **Cùng người**, tách hai lần `tell`: chỗ IT (`IT_ADMIN`, hoặc `SUPER_ADMIN` khi là dự phòng) và Finance (`FINANCE`)                    | `QĐ-103e`, `QĐ-118f`       |
| `REQUEST_RENEWAL_APPLIED`, `REQUEST_RENEWAL_NOT_APPLIED`    | `outcomeRecipients` một intent                                                                | **Cùng người**, tách hai intent: người giữ quyền (`HOLDER`) và người yêu cầu khác người giữ (`REQUESTER`)                             | `QĐ-94c` (trưởng phòng tạo thay) |
| `REVOCATION_TASK_OPENED` (mới)                              | —                                                                                             | IT làm được của phòng người giữ (phụ trách + làm thay); không ai ⟹ Super Admin; người chưa xếp phòng ⟹ không (đã có `UNPLACED_WORK_WAITING`) | `QĐ-118d/e/g/k`            |

Người nhận không bao giờ là người vừa thao tác (projector bỏ `actorEmployeeId`; mã mới bỏ `actor.employeeId` tự tay) và người đã nghỉ việc (`stillWorking`).

### 3.5. Tách file câu MF-1

`notification-texts-mf1.types.ts` có **473 dòng code** (không tính trống/comment) — trần `max-lines` 500 (`eslint.config.mjs:54`). Trước khi thêm chữ, **chuyển nguyên văn**
7 mã cấp/thu hồi cho IT sang file mới `notification-texts-mf1-it.types.ts` (export `MF1_IT_TEXTS`, thêm vào spread `NOTIFICATION_TEXTS`, `inbox-notification-text.policy.ts:292-300`):
`REQUEST_READY_FOR_GRANT` (`:105-114`), `STEP_ASSIGNED` (`:195-204`), `STEP_CLOSED_BY_WITHDRAWAL` (`:205-216`), `WITHDRAWAL_AWAITING_IT_CLOSE` (`:217-228`),
`GRANT_TASK_CANCELLED` (`:240-249`), `REQUEST_BENEFICIARY_GONE_IT_CHECK` (`:436-465`), `IT_ADMIN_SELF_EXECUTED` (`:466-477`); mã mới `REVOCATION_TASK_OPENED` cũng ở file này.
Thư mục `notification-text/` có 19 file; sau gói ≤ 23 (trần 25, gate `module-layout`).

## 4. Ưu tiên 1 — cấp / thu hồi

Ký hiệu: **P+** = khóa thêm (nguồn); câu "trước" là chuỗi trong code hôm nay; `[ ]` = nhóm tùy chọn. Ví dụ render dùng: Request "Figma – Professional", người yêu cầu
"Trần Thị Bình (NV0002)", người thụ hưởng "Nguyễn Văn An (NV0001)", phòng "Thiết kế".

### 4.1. `REQUEST_READY_FOR_GRANT` (Mức Cao; F1; Owner mục 3)

- **Sự kiện:** `readyForGrant()` (`status-rule.policy.ts:69-76`), gọi từ `ACCESS_REQUEST.NEED_APPROVED` nhánh `EXECUTION` (`status-rules-progress.policy.ts:75`) và `ACCESS_REQUEST.SPEND_APPROVED` (`status-rules-outcome.policy.ts:118`, không áp `RENEWAL`).
  Chữ ký đổi: `readyForGrant(event: StatusEvent, request: RequestFacts, facts: StatusFacts): NotificationIntent`.
- **Người nhận:** không đổi — `facts.grantItAdminEmployeeIds` (`request-status-recipients.service.ts:64-78`). Thêm `StatusFacts.grantAudience: 'IT_ADMIN' | 'SUPER_ADMIN'`
  (`RoleHolders` cùng tên; `NO_FACTS.grantAudience = 'IT_ADMIN'`): `grantItAdminsOf` trả `SUPER_ADMIN` khi rơi vào nhánh Super Admin (`:75-77`). Sửa comment F6 (`request-status.types.ts:42`).
- **Params:** `{ requestId, beneficiaryCount }` → `{ requestId, beneficiaryCount, requesterEmployeeId, beneficiaryEmployeeId, moreBeneficiaries, departmentId, audience }` (P+: §3.2 + `facts.grantAudience`).
- **Câu** (`title` và `message` đều `by: 'audience'`; `otherwise` = IT Admin và thông báo cũ):

| Phần          | Trước                                                                              | Sau                                                                                                                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| vi title      | `Yêu cầu chờ cấp quyền`                                                            | `SUPER_ADMIN`: `Yêu cầu chờ chỉ định IT Admin làm thay` · otherwise: `Yêu cầu chờ cấp quyền`                                                                                                                                                              |
| vi message    | `Yêu cầu {requestId:name} đã được duyệt đủ và đang chờ bạn cấp quyền.`             | otherwise: `Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã được duyệt đủ và đang chờ bạn cấp quyền.`<br>`SUPER_ADMIN`: `Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã được duyệt đủ nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.` |
| en title      | `Request ready to grant`                                                           | `SUPER_ADMIN`: `Request waits for a substitute IT Admin` · otherwise: `Request ready to grant`                                                                                                                                                            |
| en message    | `Request {requestId:name} is fully approved and waits for you to grant access.`    | otherwise: `Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] is fully approved and waits for you to grant access.`<br>`SUPER_ADMIN`: `Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] is fully approved but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.` |

- **AC:**
  - AC-1: Request của Bình cho An (một người, phòng Thiết kế), IT phụ trách dùng được ⟹ IT nhận một thông báo, params có đủ 7 khóa, `audience = 'IT_ADMIN'`, vi = "Yêu cầu Figma – Professional của Trần Thị Bình (NV0002) cho Nguyễn Văn An (NV0001) (phòng Thiết kế) đã được duyệt đủ và đang chờ bạn cấp quyền."
  - AC-2: Request tự xin của An ⟹ `beneficiaryEmployeeId = null`, `moreBeneficiaries = 0`; vi không có "cho", không có "người khác".
  - AC-3: Request nhóm 3 người ⟹ `moreBeneficiaries = 2`; vi chứa "và 2 người khác"; en chứa "and 2 more".
  - AC-4: phòng không có IT phụ trách/làm thay dùng được ⟹ Super Admin nhận, `audience = 'SUPER_ADMIN'`, tiêu đề + câu nhánh `SUPER_ADMIN` (vi + en); IT không nhận.
  - AC-5: params cũ `{requestId, beneficiaryCount}` ⟹ title/message vi, en **bằng chuỗi hôm nay**.
  - AC-6: `target` của Super Admin = route thay thế hoặc `null` (`provisioningTaskGet`/`accessRequestGet` theo vai — không đổi luật `notification-target.policy.ts`).

### 4.2. `STEP_ASSIGNED` (Mức Cao)

- **Sự kiện:** 8 chỗ — `status-rules-progress.policy.ts:42-46` (NEED_STEP_ROUTED), `:68-73` (NEED_APPROVED), `:87-92` (ASSESSMENT_REQUESTED), `:105-112` (RESUBMITTED),
  `:146-150` (STEP_ASSIGNED_FROM_WAIT), `:163-167` (STEP_REDETERMINED); `status-rules-budget-check.policy.ts:37-45` (ONE_STEP) và `spendSent` `:9-19` (gọi `:50`, `:100`).
  `spendSent` đổi chữ ký thành `spendSent(event: StatusEvent, request: RequestFacts)`.
- **Người nhận:** không đổi (người giữ bước; không báo khi là người yêu cầu).
- **Params:** `{ requestId, stepKind, cause }` → `+ requesterEmployeeId, beneficiaryEmployeeId, moreBeneficiaries, departmentId` (§3.2).

| Phần       | Trước                                                                                                   | Sau                                                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| vi message | `Bạn được giao bước[ {stepKind:enum}] của yêu cầu {requestId:name} ({cause:enum}).`                     | `Bạn được giao bước[ {stepKind:enum}] của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] ({cause:enum}).`       |
| en message | `You have been assigned the[ {stepKind:enum}] step of request {requestId:name} ({cause:enum}).`         | `You have been assigned the[ {stepKind:enum}] step of request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] ({cause:enum}).` |
| title      | không đổi                                                                                               | không đổi                                                                                                                                                                                                                            |

- **AC:** AC-1: mỗi chỗ trong 8 chỗ gửi đủ 4 khóa mới (test bảng 8 dòng). AC-2: duyệt chi một bước (`ONE_STEP`) và `SPEND_SENT` có người yêu cầu + phòng. AC-3: params cũ ⟹ chuỗi hôm nay (vi, en).

### 4.3. `STEP_CLOSED_BY_WITHDRAWAL` (Mức Trung bình)

- **Sự kiện:** `ACCESS_REQUEST.WITHDRAWN` (`status-rules-withdrawal.policy.ts:33-39`). Người nhận không đổi (người từng giữ bước, trừ người rút).
- **Params:** `{ requestId, stepKind }` → `+ requesterEmployeeId` (`request.requesterEmployeeId`).

| Phần | Trước | Sau |
| ---- | ----- | --- |
| vi | `Yêu cầu {requestId:name} đã được rút nên bước {stepKind:enum} bạn đang giữ được đóng. Bạn không cần xử lý nữa.` | `Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}] đã được rút nên bước {stepKind:enum} bạn đang giữ được đóng. Bạn không cần xử lý nữa.` |
| en | `Request {requestId:name} was withdrawn, so the {stepKind:enum} step you held is closed. You do not need to act on it any more.` | `Request {requestId:name}[ from {requesterEmployeeId:person}] was withdrawn, so the {stepKind:enum} step you held is closed. You do not need to act on it any more.` |

- **AC:** AC-1 có `requesterEmployeeId`; vi chứa "của Trần Thị Bình (NV0002)". AC-2 params cũ ⟹ chuỗi hôm nay.

### 4.4. `WITHDRAWAL_AWAITING_IT_CLOSE` (Mức Cao; F3)

- **Sự kiện:** `ACCESS_REQUEST.WITHDRAWAL_REQUESTED` (`status-rules-withdrawal.policy.ts:45-66`) và `ACCESS_REQUEST.LINE_WITHDRAWAL_REQUESTED` (`status-rules-group.policy.ts:117-131`).
- **Người nhận (F3):** `needs` thêm `'SUPER_ADMIN'`; `recipients: [facts.itAdminEmployeeId ?? facts.superAdminEmployeeId]`; `audience = facts.itAdminEmployeeId !== null ? 'IT_ADMIN' : 'SUPER_ADMIN'`.
- **Params:** `{ requestId, taskId }` → `+ requesterEmployeeId, beneficiaryEmployeeId, moreBeneficiaries, departmentId, audience` (§3.2; sự kiện theo dòng nêu đúng người).

| Phần | Trước | Sau |
| ---- | ----- | --- |
| vi title | `Cần đóng tác vụ cấp quyền` | `SUPER_ADMIN`: `Tác vụ cấp quyền chờ chỉ định IT Admin làm thay` · otherwise: không đổi |
| vi message | `Yêu cầu {requestId:name} đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.` | otherwise: `Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.`<br>`SUPER_ADMIN`: `Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã bị rút nhưng việc cấp quyền từng thất bại, và phòng chưa có IT Admin phụ trách dùng được để đóng tác vụ; vui lòng chỉ định IT Admin làm thay.` |
| en title | `A grant task needs to be closed` | `SUPER_ADMIN`: `A grant task waits for a substitute IT Admin` · otherwise: không đổi |
| en message | `Request {requestId:name} was withdrawn but its grant had failed. Please check and close the task to finish the request.` | otherwise: `Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] was withdrawn but its grant had failed. Please check and close the task to finish the request.`<br>`SUPER_ADMIN`: `Request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] was withdrawn but its grant had failed, and the department has no usable IT Admin in charge to close the task; please appoint a substitute IT Admin.` |

- **AC:** AC-1 IT dùng được ⟹ chỉ IT nhận, `audience 'IT_ADMIN'`. AC-2 phòng không có IT dùng được ⟹ Super Admin nhận, `audience 'SUPER_ADMIN'` (trước đây không ai — test đỏ trước). AC-3 sự kiện dòng của nhóm ⟹ `beneficiaryEmployeeId` = người của dòng, `moreBeneficiaries = 0`. AC-4 params cũ ⟹ chuỗi hôm nay.

### 4.5. `GRANT_TASK_CANCELLED` (Mức Cao; F3)

- **Sự kiện:** `PROVISIONING_TASK.CANCELLED` (`status-rules-withdrawal.policy.ts:88-102`). Người nhận và `audience` như §4.4 (F3).
- **Params:** `{ requestId, taskId }` → như §4.4.

| Phần | Trước | Sau |
| ---- | ----- | --- |
| title | `Tác vụ cấp quyền đã bị hủy` / `Grant task cancelled` | không đổi |
| vi message | `Tác vụ cấp quyền của yêu cầu {requestId:name} đã bị hủy; bạn không cần xử lý tác vụ này nữa.` | otherwise: `Tác vụ cấp quyền của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã bị hủy; bạn không cần xử lý tác vụ này nữa.`<br>`SUPER_ADMIN`: `Tác vụ cấp quyền của yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ cho {beneficiaryEmployeeId:person}][ và {moreBeneficiaries} người khác][ (phòng {departmentId:name})] đã bị hủy vì yêu cầu được rút. Phòng chưa có IT Admin phụ trách dùng được nên bạn nhận thông báo này; không cần xử lý tác vụ.` |
| en message | `The grant task for request {requestId:name} was cancelled; you do not need to work on it any more.` | otherwise: `The grant task for request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] was cancelled; you do not need to work on it any more.`<br>`SUPER_ADMIN`: `The grant task for request {requestId:name}[ from {requesterEmployeeId:person}][ for {beneficiaryEmployeeId:person}][ and {moreBeneficiaries} more][ (department {departmentId:name})] was cancelled because the request was withdrawn. The department has no usable IT Admin in charge, so you are told instead; no action on the task is needed.` |

- **AC:** như §4.4 AC-1, AC-2, AC-4.

### 4.6. `REQUEST_BENEFICIARY_GONE_IT_CHECK` (Mức Trung bình)

- **Sự kiện:** `BeneficiaryGoneItNotice.tell` (`beneficiary-gone-it-notice.service.ts:23-43`), gọi `beneficiary-gone-cancellation.service.ts:58` với `judged.request` là `AccessRequestRecord`
  (có `requesterEmployeeId`, `access-request-record.mapper.ts:22,203`). Tham số `request` của `tell` mở rộng thành `{ id; organizationId; departmentId; requesterEmployeeId }`. Người nhận không đổi.
- **Params:** `{ requestId, beneficiaryEmployeeId, reasonKind }` → `+ departmentId` (`request.departmentId`), `requesterEmployeeId` (`request.requesterEmployeeId`; `null` khi bằng người thụ hưởng).
- **Câu:** ba nhánh `reasonKind` (`DEPARTURE`, `TRANSFER`, otherwise) cùng một đổi: `{beneficiaryEmployeeId:name}` → `{beneficiaryEmployeeId:person}`; `yêu cầu {requestId:name}` →
  `yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ (phòng {departmentId:name})]`; en `request {requestId:name}` → `request {requestId:name}[ from {requesterEmployeeId:person}][ (department {departmentId:name})]`.
  Ví dụ vi `DEPARTURE` sau: `{beneficiaryEmployeeId:person} đã nghỉ việc nhưng yêu cầu {requestId:name}[ của {requesterEmployeeId:person}][ (phòng {departmentId:name})] đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu.`
  (trước: `notification-texts-mf1.types.ts:442-448`, en `:456-462`).
- **AC:** AC-1 tell gửi `departmentId`, `requesterEmployeeId`; AC-2 Request tự xin ⟹ `requesterEmployeeId = null`; AC-3 params cũ ⟹ chuỗi hôm nay trừ tên có "(mã NV)" (bảng B).

### 4.7. `IT_ADMIN_SELF_EXECUTED` (Mức Cao — Super Admin không có `target`)

- **Sự kiện:** `ProvisioningTaskFrame.tellSuperAdmin` (`provisioning-task-frame.service.ts:206-221`), gọi ở `:137-139`, `tasks/provisioning-grant-task.service.ts:64-66`,
  `revocation-recorder.service.ts:82` → `tellSelfExecuted` `:99-108`. Chữ ký đổi: `tellSuperAdmin(tx, organizationId, task: Pick<ProvisioningTaskRecord, 'id' | 'kind' | 'assignment'>, itAdminEmployeeId)`;
  ba caller truyền bản ghi tác vụ đang có (không đọc thêm). `eventKey` giữ `IT_ADMIN_SELF_EXECUTED:<taskId>`. Người nhận không đổi.
- **Params:** `{ taskId, employeeId }` → `+ taskKind` (`task.kind`: `GRANT` | `REVOKE` | `EXTEND`, `licensing.types.ts:152`), `planId` (`task.assignment.planId`).
- **Câu:** `message` thành biến thể `by: 'taskKind'`; `otherwise` = câu hôm nay (chỉ đổi `:name` → `:person`):

| Nhánh | vi | en |
| ----- | -- | -- |
| `GRANT` | `IT Admin {employeeId:person} đã tự cấp quyền[ {planId:name}] cho chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.` | `IT Admin {employeeId:person} granted their own access[ to {planId:name}] because no other IT Admin was available. Please review it.` |
| `REVOKE` | `IT Admin {employeeId:person} đã tự thu hồi quyền[ {planId:name}] của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.` | `IT Admin {employeeId:person} revoked their own access[ to {planId:name}] because no other IT Admin was available. Please review it.` |
| `EXTEND` | `IT Admin {employeeId:person} đã tự gia hạn quyền[ {planId:name}] của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.` | `IT Admin {employeeId:person} extended their own access[ to {planId:name}] because no other IT Admin was available. Please review it.` |
| otherwise (cũ) | `IT Admin {employeeId:person} đã tự xử lý tác vụ cấp hoặc thu hồi quyền của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.` | `IT Admin {employeeId:person} handled a grant or revocation task for their own access because no other IT Admin was available. Please review it.` |

- **AC:** AC-1 ba caller gửi `taskKind`, `planId` đúng tác vụ (grant ⟹ `GRANT`; thu hồi ⟹ `REVOKE`). AC-2 render 3 nhánh vi+en. AC-3 params cũ ⟹ câu hôm nay + "(mã NV)". Thêm `VARIANT_DOMAINS['IT_ADMIN_SELF_EXECUTED.taskKind'] = ['GRANT','REVOKE','EXTEND']`.

### 4.8. Nghỉ việc / chuyển phòng

Emitter ở `personnel/event-notice/personnel-notifier.service.ts` (449 dòng code; +≤ 4 dòng). Đầu vào `Common` đã có `departmentId: string | null` (`:29-33`; job `account-lock-overdue.service.ts` và `revocation-overdue.service.ts` truyền `Common`) ⟹ không thêm truy vấn.

| Mã | Sự kiện / người nhận (không đổi) | Params trước → sau | vi sau (en tương ứng) |
| -- | ------------------------------- | ------------------ | --------------------- |
| `REVOCATION_OVERDUE` | `revocationOverdue` `:200-211` (caller job `departure-deadline/revocation-overdue.service.ts:91`); IT phụ trách phòng người nghỉ + Super Admin | `{caseId, employeeId, dueOn, rightCount}` → `+ departmentId` (`input.departmentId`) | `{employeeId:person}[ (phòng {departmentId:name})] đã nghỉ việc nhưng còn {rightCount} quyền phần mềm chưa được thu hồi, đã quá hạn {dueOn:date}. Vui lòng xử lý ngay.` · en `{employeeId:person}[ (department {departmentId:name})] has left but {rightCount} software rights are still not revoked, past the deadline of {dueOn:date}. Please act now.` |
| `ACCOUNT_LOCK_OVERDUE` | `accountLockOverdue` `:356-363`; IT + Super Admin | `{caseId, employeeId, blockedOn}` → `+ departmentId` | `{employeeId:person}[ (phòng {departmentId:name})] bị chặn truy cập từ {blockedOn:date} nhưng việc khóa tài khoản công ty (đặt lại mật khẩu hộp thư, đăng xuất mọi phiên) vẫn chưa được ghi nhận. Vui lòng thực hiện và ghi nhận ngay.` · en `{employeeId:person}[ (department {departmentId:name})] has been blocked since …` (phần sau giữ nguyên `notification-texts-org.types.ts:85`) |
| `DEPARTURE_ACCESS_BLOCKED` | `departureAccessBlocked` `:223-260`; theo `audience` | không đổi (`departmentId` đã gửi `:243`) | cả 4 nhánh (`notification-texts-org.types.ts:51-58`, en `:66-72`): đầu câu `{employeeId:name}` → `{employeeId:person}[ (phòng {departmentId:name})]` · en `{employeeId:person}[ (department {departmentId:name})]` |
| `TRANSFER_RIGHTS_REVOKING` | `transferRightsRevoking` `:324-349`; người chuyển + IT phòng mới | không đổi (`toDepartmentId` đã gửi) | nhánh `true` không đổi; otherwise: `Thời gian giữ quyền đã hết; {rightCount} quyền phần mềm của {employeeId:person} thuộc phòng cũ đang được thu hồi[ (đã chuyển sang phòng {toDepartmentId:name})].` · en `The grace period is over; {rightCount} software rights of {employeeId:person} from the old department are being revoked[ (moved to {toDepartmentId:name})].` |
| `ABRUPT_DEPARTURE_RECORDED` (§7.3) | `abruptDeparture` `:137-170`; Super Admin + IT làm được | không đổi | `{employeeId:person}[ (phòng {departmentId:name})] nghỉ việc đột xuất, có hiệu lực từ {effectiveOn:date}. Truy cập của người này đã bị chặn; cần khóa tài khoản công ty và thu hồi quyền phần mềm.` · en `{employeeId:person}[ (department {departmentId:name})] is leaving abruptly, …` |

**AC:** AC-1 `revocationOverdue`, `accountLockOverdue` gửi `departmentId` (kể cả `null`); AC-2 render vi+en mọi nhánh với và không có `departmentId`; AC-3 `departmentId: null` ⟹ không còn "()".

### 4.9. Quyền của người nghỉ, việc của người chưa xếp phòng

| Mã | Sự kiện / người nhận (không đổi) | Params trước → sau (nguồn) | vi sau (en tương ứng) |
| -- | ------------------------------- | -------------------------- | --------------------- |
| `LEAVER_K1_ACCESS_RUNS_ON` | `RevocationLeaverAlert.tell` (`revocation-completion/revocation-leaver-alert.service.ts:28-61`); IT phụ trách phòng người nghỉ | `+ departmentId`: `LicensingAlertsService.itAdminOfPerson` (`licensing-alerts.service.ts:54-61`, một caller) đổi thành `placementOf(employeeId, onDates, tx): Promise<{ departmentId: string; itAdminEmployeeId: string \| null } \| null>` — cùng truy vấn; `leaverAccessAlert` (`licensing-alerts.policy.ts:91-110`) nhận thêm `departmentId` | `Việc hủy gia hạn {planId:name} của {employeeId:person}[ (phòng {departmentId:name})] đã được ghi nhận, nhưng người này vẫn dùng được phần mềm đến hết {accessUntil:date} (hết kỳ đã thanh toán).` · en `The renewal of {planId:name} for {employeeId:person}[ (department {departmentId:name})] has been cancelled, …` |
| `UNPLACED_WORK_WAITING` | 4 emitter; Super Admin | `+ planId` **chỉ** ở `RevocationTaskFactory.notifyIfNeverPlaced` (`revocation-open/provisioning-revocation-open.service.ts:75-94`, truyền `task` thay `taskId` ⟹ `task.assignment.planId`). Ba emitter còn lại (`it-coverage-notifier.service.ts:40-63`, `personnel-notifier.service.ts:453-468`, `provisioning-extension.service.ts:85-104`) không đổi (không có gói rẻ hoặc là tác vụ gia hạn — §2.2) | `Công việc ({workKind:enum}[ {planId:name}]) của {employeeId:person} chưa có IT Admin xử lý. Vui lòng chỉ định IT Admin cho việc này.` · en `Work ({workKind:enum}[ {planId:name}]) for {employeeId:person} has no acting IT Admin. Please designate an IT Admin for it.` |
| `UNPLACED_WORK_DESIGNATED` | `unplaced-work-designation.service.ts:262-279`; IT được chỉ định | không đổi | `Bạn được chỉ định làm IT Admin xử lý {workKind:enum} của {employeeId:person}.` · en `… of {employeeId:person}.` |

**AC:** AC-1 thông báo `LEAVER_K1_ACCESS_RUNS_ON` có `departmentId` của phòng đã dùng để chọn IT; AC-2 `UNPLACED_WORK_WAITING` từ factory có `planId`; từ sweep không có ⟹ câu không lỗ; AC-3 params cũ ⟹ câu hôm nay + "(mã NV)".

## 5. Mã mới `REVOCATION_TASK_OPENED` (Owner mục 5)

- **Phát khi:** `RevocationTaskFactory.create` (`revocation-open/provisioning-revocation-open.service.ts:25-73`) vừa **tạo** tác vụ thu hồi mới (`RevocationService.open` chỉ gọi factory
  khi không có tác vụ sống, `revocation.service.ts:83`) **và** `input.source ∈ {'RETURN','MANAGER_NOT_NEEDED','GHOST_SEAT'}` (D-8). Ghi trong transaction của thao tác.
  Nguồn: trả quyền nhân viên/trưởng phòng (`return-seat-gate.service.ts:66`), thu hồi ghế bỏ trưởng phòng quyết (`decision-reclaim.service.ts:75`), IT mở lại (`board-reclaim.service.ts:101`).
- **Người nhận:** `acting.actors` của phòng làm việc của người giữ (`deptId`, đã đọc `:36-38`; `itAdminsActingFor` đã gọi `:49-55` — giữ cả kết quả thay vì chỉ `defaultAssignee`).
  `actors` rỗng ⟹ Super Admin dùng được (`identity.findUsableSuperAdminEmployeeId(tx)`, một truy vấn chỉ khi rỗng). `deptId === undefined` (chưa xếp phòng) ⟹ **không** phát
  (đã có `UNPLACED_WORK_WAITING`). Bỏ người nhận bằng `actor.employeeId` (người thao tác; `SystemActor` không có). `audience` = `'IT_ADMIN'` | `'SUPER_ADMIN'`.
- **`subject`:** `{ type: 'PROVISIONING_TASK', id: task.id }` ⟹ `target` = `provisioningTaskGet` cho IT (`notification-target.policy.ts:198`), Super Admin `null` (`ROUTE_READERS :149`). Không cần dòng `TARGET_BY_CODE`.
- **`eventKey`:** `REVOCATION_TASK_OPENED:<taskId>`.
- **Params:** `{ taskId, employeeId, planId, departmentId, source, notBefore, audience }` — `task.id`; `input.assignment.employeeId`; `task.assignment.planId`; `deptId`; `input.source`;
  `notBefore` = `timing.notBefore` (thêm `notBefore: BusinessDate | null` vào đầu vào `create`, `RevocationService.open` truyền `timing.notBefore`, `revocation.service.ts:58,83`); `audience`.
- **Đăng ký:** `IN_APP_NOTIFICATION_CODES` (`notifications.types.ts`, cạnh `REVOCATION_UPCOMING` `:171-172`, kèm comment); `PARAM_KEYS_BY_CODE` (`inbox.policy.ts`); câu ở `notification-texts-mf1-it.types.ts`;
  nhãn `source` ở `CODE_LABELS.REVOCATION_TASK_OPENED` (`notification-labels.types.ts`); `VARIANT_DOMAINS['REVOCATION_TASK_OPENED.audience'] = ['IT_ADMIN','SUPER_ADMIN']`;
  `AUDIENCES` của `notification-target.recipients.policy.spec.ts:119` thêm `'SUPER_ADMIN'` nếu chưa có.
- **Nhãn `source`:** `RETURN` vi `nhân viên trả quyền` / en `the holder returned it`; `MANAGER_NOT_NEEDED` vi `trưởng phòng xác nhận không còn cần` / en `the head confirmed it is no longer needed`;
  `GHOST_SEAT` vi `trưởng phòng quyết thu hồi chỗ ít được sử dụng` / en `the head decided to reclaim a rarely used seat`.

| Phần | vi | en |
| ---- | -- | -- |
| title `IT_ADMIN`/otherwise | `Có tác vụ thu hồi quyền mới` | `New revocation task` |
| title `SUPER_ADMIN` | `Tác vụ thu hồi quyền chờ chỉ định IT Admin làm thay` | `A revocation task waits for a substitute IT Admin` |
| message otherwise (IT) | `Có tác vụ thu hồi quyền {planId:name} của {employeeId:person}[ (phòng {departmentId:name})] vì {source:enum}.[ Không thu hồi trước ngày {notBefore:date}.] Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.` | `There is a new task to revoke {planId:name} from {employeeId:person}[ (department {departmentId:name})] because {source:enum}.[ Do not revoke before {notBefore:date}.] Please revoke it at the vendor and record it when done.` |
| message `SUPER_ADMIN` | `Có tác vụ thu hồi quyền {planId:name} của {employeeId:person}[ (phòng {departmentId:name})] vì {source:enum}, nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.` | `There is a new task to revoke {planId:name} from {employeeId:person}[ (department {departmentId:name})] because {source:enum}, but the department has no usable IT Admin in charge; please appoint a substitute IT Admin.` |

- **AC:**
  - AC-1: nhân viên gửi trả quyền (phòng có IT phụ trách dùng được) ⟹ IT phụ trách nhận đúng một `REVOCATION_TASK_OPENED`, `source 'RETURN'`, `audience 'IT_ADMIN'`, `target` = `provisioningTaskGet`.
  - AC-2: phòng có người làm thay đang hiệu lực ⟹ cả IT phụ trách lẫn người làm thay nhận (`actors`, theo F3=A Owner 02/12 chiều).
  - AC-3: trưởng phòng quyết thu hồi ghế bỏ ⟹ `source 'GHOST_SEAT'`, có `notBefore` = ngày hết ân hạn ⟹ câu chứa "Không thu hồi trước ngày".
  - AC-4: phòng không có IT dùng được ⟹ Super Admin nhận, `audience 'SUPER_ADMIN'`, `target null`.
  - AC-5: thêm lý do vào tác vụ đang sống (`reused`) hoặc nguồn khác (`DEPARTURE`, `TIME_LIMITED_EXPIRY`…) ⟹ **không** phát.
  - AC-6: IT tự mở lại (board reopen) ⟹ không gửi cho chính IT đó; người chưa xếp phòng ⟹ chỉ `UNPLACED_WORK_WAITING`.

## 6. Ưu tiên 2 — gia hạn

### 6.1. `REQUEST_RENEWAL_APPLIED` (Mức Trung bình)

- **Sự kiện:** `ACCESS_REQUEST.RENEWAL_APPLIED` (`status-rules-related.policy.ts:127-140`). **Người nhận:** cùng tập `outcomeRecipients`, tách hai intent (§3.4):
  người giữ quyền `beneficiariesOf(event, request)` ⟹ `audience 'HOLDER'`; người yêu cầu khi không nằm trong đó ⟹ `audience 'REQUESTER'`.
- **Params:** `{ requestId, newExpectedEndDate }` → `+ employeeId` (người giữ = `beneficiariesOf(event, request)[0]`), `audience`.
- **Câu** (`message` `by: 'audience'`; `HOLDER` đi `otherwise` = câu hôm nay; `title` không đổi):

| Phần | Trước | Sau |
| ---- | ----- | --- |
| vi | `Quyền dùng {requestId:name} đã được gia hạn[ đến {newExpectedEndDate:date}].` | `REQUESTER`: `Quyền dùng {requestId:name} của {employeeId:name} đã được gia hạn[ đến {newExpectedEndDate:date}].` · otherwise: không đổi |
| en | `Your access to {requestId:name} has been renewed[ until {newExpectedEndDate:date}].` | `REQUESTER`: `{employeeId:name}'s access to {requestId:name} has been renewed[ until {newExpectedEndDate:date}].` · otherwise: không đổi |

- **AC:** AC-1 trưởng phòng tạo thay cho An ⟹ An nhận `HOLDER` ("Your access…"), trưởng phòng nhận `REQUESTER` có tên An; AC-2 tự xin ⟹ một thông báo `HOLDER`; AC-3 params cũ ⟹ chuỗi hôm nay. `VARIANT_DOMAINS['REQUEST_RENEWAL_APPLIED.audience'] = {values:['HOLDER','REQUESTER'], viaOtherwise:['HOLDER']}`.

### 6.2. `REQUEST_RENEWAL_NOT_APPLIED` (Mức Trung bình)

- **Sự kiện:** `ACCESS_REQUEST.RENEWAL_NOT_APPLIED` (`status-rules-related.policy.ts:142-157`). Người nhận/tách intent như §6.1.
- **Params:** `{ requestId, problem }` → `+ employeeId, audience`. (`currentEndDate` bỏ — D-4.)

| Phần | Trước | Sau |
| ---- | ----- | --- |
| vi | `Yêu cầu gia hạn {requestId:name} đã được duyệt nhưng chưa áp dụng được[: {problem:enum}]. Quyền giữ nguyên ngày hết hạn cũ.` | `REQUESTER`: `Yêu cầu gia hạn {requestId:name} cho {employeeId:name} đã được duyệt nhưng chưa áp dụng được[: {problem:enum}]. Quyền của người này giữ nguyên ngày hết hạn cũ.` · otherwise: không đổi |
| en | `Renewal request {requestId:name} was approved but could not be applied[: {problem:enum}]. The access keeps its old end date.` | `REQUESTER`: `Renewal request {requestId:name} for {employeeId:name} was approved but could not be applied[: {problem:enum}]. Their access keeps its old end date.` · otherwise: không đổi |

- **AC:** như §6.1.

### 6.3. `LICENSE_EXPIRY_REMINDER` (Mức Cao; Owner mục 4)

- **Sự kiện:** `ExpiryReminderService.write` (`expiry/expiry-reminder.service.ts:167-218`) → `expiryReminderAlert` (`licensing-alerts.policy.ts:32-52`). Người nhận không đổi
  (EMPLOYEE, HEAD, IT_ADMIN; phòng không có IT không gửi Super Admin — `QĐ-120o`).
- **Params:** `+ departmentId` (`write()` đã có, `:169`; truyền vào `expiryReminderAlert`). (`daysLeft` bỏ — D-4.)

| Nhánh | Trước (`notification-texts-licensing.types.ts:142-171`) | Sau |
| ----- | ------------------------------------------------------- | --- |
| vi `HEAD` | `Quyền {planId:name} của {holderEmployeeId:name} sẽ hết hạn vào {expectedEndDate:date}.` | `Quyền {planId:name} của {holderEmployeeId:name} sẽ hết hạn vào {expectedEndDate:date}. Nếu nhân viên vẫn cần dùng, bạn có thể tạo Request tiếp tục sử dụng thay nhân viên.` |
| vi `IT_ADMIN` | `Quyền {planId:name} của {holderEmployeeId:name} sẽ hết hạn vào {expectedEndDate:date}; quyền sẽ được thu hồi nếu không gia hạn.` | `Quyền {planId:name} của {holderEmployeeId:person}[ (phòng {departmentId:name})] sẽ hết hạn vào {expectedEndDate:date}; quyền sẽ được thu hồi nếu không gia hạn.` |
| en `HEAD` | `{holderEmployeeId:name}'s access to {planId:name} ends on {expectedEndDate:date}.` | `{holderEmployeeId:name}'s access to {planId:name} ends on {expectedEndDate:date}. If they still need it, you can send a request to continue using it on their behalf.` |
| en `IT_ADMIN` | `{holderEmployeeId:name}'s access to {planId:name} ends on {expectedEndDate:date}; it will be revoked unless renewed.` | `{holderEmployeeId:person}'s access to {planId:name}[ (department {departmentId:name})] ends on {expectedEndDate:date}; it will be revoked unless renewed.` |
| `EMPLOYEE`, otherwise | | không đổi |

- **AC:** AC-1 cả ba nhánh nhận `departmentId`; AC-2 render vi+en ba nhánh; AC-3 nhánh HEAD câu cũ có thêm câu việc cần làm (bảng B).

### 6.4. `RENEWAL_WINDOW_OPENED` (Mức Trung bình; Owner mục 4) — chỉ đổi chữ

- **Sự kiện:** `ExpiryRenewalWindowService.open` (`expiry/expiry-renewal-window.service.ts:52-90`); EMPLOYEE + HEAD. Params không đổi (trưởng phòng chỉ có một phòng ⟹ không cần phòng).

| Nhánh | Trước | Sau |
| ----- | ----- | --- |
| vi `HEAD` | `Quyền {planId:name} của {holderEmployeeId:name} sẽ kết thúc vào {expectedEndDate:date}; cửa sổ gửi yêu cầu gia hạn mở từ {opensOn:date}.` | `… mở từ {opensOn:date}. Nhân viên hoặc bạn (thay nhân viên) đều gửi được Request tiếp tục sử dụng.` |
| en `HEAD` | `{holderEmployeeId:name}'s access to {planId:name} ends on {expectedEndDate:date}; the window to send a renewal request opens on {opensOn:date}.` | `… opens on {opensOn:date}. The employee, or you on their behalf, can send the request to continue using it.` |

### 6.5. Thuê bao — dữ liệu rẻ

Mọi emitter thuê bao đã có `RenewalPeriodFacts` (`catalog/public/subscription-period.types.ts:35-76`): `purchasedQuantity`, `workspaceId?`, `responsibleItAdminEmployeeId`. Không khóa
nào chứa tiền (`unitPrice` bị cấm — Owner mục 2). Khóa mới không khớp `FIGURE_WORDS`/`FORBIDDEN_PARAM_KEY` (`inbox.policy.ts:12,15`).

### 6.6. `SUBSCRIPTION_RENEWAL_ALERT` (Mức Cao)

- **Sự kiện:** `RenewalAlertsService.sendDue` kind `ADJUSTMENT_POINT` (`alerts/renewal-alerts.service.ts:52-90`, `paramsOf :92-101`). Người nhận không đổi (`noticeRecipients`, `renewal-adjustment-alerts.policy.ts:75-83`: IT phụ trách hoặc Super Admin dự phòng, `subscription-renewal-parties.service.ts:31-42`).
- **Params:** `+ purchasedQuantity` (`period.purchasedQuantity`), `workspaceId` (`period.workspaceId ?? null`), `responsibleItAdminEmployeeId` (= `period.responsibleItAdminEmployeeId` **chỉ khi** `people.itAdmin !== period.responsibleItAdminEmployeeId`, else `null`).
- **Câu:** hai nhánh `MONTHLY`/`ANNUAL` (cùng chữ) đổi; `otherwise` (mốc cũ) không đổi:

| | Sau |
| - | --- |
| vi | `Thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] đã tới điểm điều chỉnh của kỳ {commitment:enum}: kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}. Vui lòng làm với nhà cung cấp và ghi kết quả trước {baseDate:date}.[ Bạn nhận thông báo này vì IT Admin phụ trách {responsibleItAdminEmployeeId:name} không dùng được: hãy đổi IT Admin phụ trách thuê bao để người đó làm việc này.]` |
| en | `Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] reached the adjustment point of its {commitment:enum} period: the next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}. Please settle it with the vendor and record the outcome before {baseDate:date}.[ You are told because the IT Admin in charge, {responsibleItAdminEmployeeId:name}, is not usable: please change the IT Admin in charge of the subscription so they can do it.]` |

(Trước: `notification-texts-subscription.types.ts:20,22,33,35`.)
- **AC:** AC-1 IT phụ trách dùng được ⟹ `responsibleItAdminEmployeeId = null`, câu không có câu dự phòng; AC-2 dự phòng Super Admin ⟹ có tên người phụ trách; AC-3 `purchasedQuantity` null hoặc 0 ⟹ nhóm ẩn; AC-4 params cũ ⟹ chuỗi hôm nay.

### 6.7. `SUBSCRIPTION_RENEWAL_RED_ALERT` (Mức Cao; tách người đọc — §9)

- **Sự kiện:** kind `RED_ALERT` (`renewal-alerts.service.ts:27`). **Người nhận:** cùng người (IT phụ trách hoặc Super Admin dự phòng + Finance, không Người duyệt chi — `QĐ-103e`), tách hai lần `notifier.tell`
  với cùng `eventKey`; audit `SUBSCRIPTION_RENEWAL.ALERT_SENT` mỗi người như nay.
- **Params:** `{ subscriptionId, baseDate, renewalOn, seatsNeeded }` → `+ audience` (`'IT_ADMIN'` | `'SUPER_ADMIN'` cho chỗ IT; `'FINANCE'`), `purchasedQuantity`, `workspaceId`, `responsibleItAdminEmployeeId` (= `period.responsibleItAdminEmployeeId`, có thể null).
- **Câu** (`message` `by: 'audience'`; `otherwise` = IT Admin + thông báo cũ; `title` không đổi):

| Nhánh | vi | en |
| ----- | -- | -- |
| otherwise (IT) | `Còn ít ngày tới hạn {baseDate:date} mà thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh. Kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}.` | `Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome and its deadline {baseDate:date} is close. The next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}.` |
| `FINANCE` | `Cảnh báo đỏ (để biết): thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh, hạn {baseDate:date}.[ IT Admin phụ trách {responsibleItAdminEmployeeId:name} cần ghi kết quả.] Kỳ sau bắt đầu {renewalOn:date} cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})]. Bạn không cần thao tác.` | `Red alert (for your information): subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome, deadline {baseDate:date}.[ The IT Admin in charge, {responsibleItAdminEmployeeId:name}, must record it.] The next period from {renewalOn:date} needs {seatsNeeded} seats[ (currently {purchasedQuantity})]. No action is needed from you.` |
| `SUPER_ADMIN` | `Còn ít ngày tới hạn {baseDate:date} mà thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] chưa có kết quả điều chỉnh và chưa có IT Admin phụ trách dùng được[ (người phụ trách: {responsibleItAdminEmployeeId:name})]. Vui lòng đổi IT Admin phụ trách thuê bao để người mới ghi kết quả. Kỳ sau cần {seatsNeeded} seat[ (đang mua {purchasedQuantity})], bắt đầu {renewalOn:date}.` | `Subscription {subscriptionId:name}[ (workspace {workspaceId:name})] has no adjustment outcome, its deadline {baseDate:date} is close and it has no usable IT Admin in charge[ (in charge: {responsibleItAdminEmployeeId:name})]. Please change the IT Admin in charge so the new one records it. The next period needs {seatsNeeded} seats[ (currently {purchasedQuantity})] from {renewalOn:date}.` |

(Trước: `notification-texts-subscription.types.ts:44-50`.)
- **AC:** AC-1 IT và Finance nhận cùng ngày, mỗi người một thông báo, `audience` khác nhau, câu khác nhau; AC-2 dự phòng Super Admin ⟹ `SUPER_ADMIN`; AC-3 Người duyệt chi không nhận; AC-4 không khóa tiền; AC-5 params cũ ⟹ chuỗi hôm nay.

### 6.8. `SUBSCRIPTION_RENEWAL_KEPT` (Mức Trung bình)

- **Sự kiện:** kind `KEPT` (`renewal-alerts.service.ts:28`, `paramsOf :100`). **Params:** `+ workspaceId`.
- vi: `Thuê bao {subscriptionId:name}[ (workspace {workspaceId:name})] không được ghi điều chỉnh trước ngày thanh toán {renewalOn:date}, nên giữ nguyên {purchasedQuantity} seat trong khi chỉ cần {seatsNeeded}.`
  · en: `No adjustment was recorded for subscription {subscriptionId:name}[ (workspace {workspaceId:name})] before its payment day {renewalOn:date}, so it keeps {purchasedQuantity} seats while {seatsNeeded} are needed.` (trước `:57`, `:62`).
- **AC:** có/không workspace; params cũ ⟹ chuỗi hôm nay.

### 6.9. `SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED` (Mức Trung bình)

- **Sự kiện:** `RenewalRecordTrail.told` (`record/renewal-record-trail.service.ts:74-98`), gọi `renewal-record.service.ts:121`. Người nhận không đổi (Finance + IT phụ trách khi `substitute`).
- **Params:** `+ previousQuantity` (`period.purchasedQuantity`), `renewalOn` (`adjustment.end`; `null` khi `recorded.proposedChoice === 'CANCEL'`), `recordedByEmployeeId` (người ghi: `RecordedBy` thêm
  `recordedByEmployeeId: string`, caller điền `actor.employeeId`).
- **Câu:** cả hai nhánh `substitute` thêm, sau `[ {quantity} seat]`: `[ (kỳ trước: {previousQuantity})]`; sau "nhà cung cấp {outcome:enum}.": `[ Kỳ mới bắt đầu {renewalOn:date}.][ Ghi bởi {recordedByEmployeeId:name}.]`
  (nhánh `true` giữ câu cuối "Kết quả được một IT Admin khác ghi thay…" sau cùng). en: `[ (previously {previousQuantity})]`, `[ The new period starts {renewalOn:date}.][ Recorded by {recordedByEmployeeId:name}.]`.
- **AC:** `CANCEL` ⟹ không có "Kỳ mới"; params cũ ⟹ chuỗi hôm nay.

### 6.10. `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT` (Mức Cao)

- **Sự kiện:** (1) `subscription-renewal-auto.service.ts:320-327` (không có kết quả, nhà cung cấp tự gia hạn); (2) `renewal-record-trail.service.ts:106-114` (IT ghi giảm/hủy mà vẫn bị gia hạn).
  Người nhận không đổi (IT phụ trách + Finance + Người duyệt chi — `QĐ-99h`, `QĐ-106i`(4)).
- **Params:** `+ purchasedQuantity` ((1) `locked.purchasedQuantity`; (2) `period.purchasedQuantity`), `chosenQuantity` (chỉ (2): `recorded.proposedQuantity`), `responsibleItAdminEmployeeId` (`locked`/`period.responsibleItAdminEmployeeId`).
- vi: `Thuê bao {subscriptionId:name}[ ({purchasedQuantity} seat)] có thể đã được nhà cung cấp tự gia hạn vào {baseDate:date} ngoài ý muốn[; IT Admin đã ghi {chosenQuantity} seat]. Vui lòng kiểm tra với nhà cung cấp.[ IT Admin phụ trách: {responsibleItAdminEmployeeId:name}.]`
  · en: `Subscription {subscriptionId:name}[ ({purchasedQuantity} seats)] may have been renewed by the vendor on {baseDate:date} unintentionally[; the IT Admin recorded {chosenQuantity} seats]. Please check with the vendor.[ IT Admin in charge: {responsibleItAdminEmployeeId:name}.]` (trước `:156`, `:161`).
- **AC:** (1) không có `chosenQuantity`; (2) có; `chosenQuantity = 0` (hủy) ⟹ nhóm ẩn (luật số 0); params cũ ⟹ chuỗi hôm nay.

### 6.11. `SUBSCRIPTION_EXPIRY_MARKED` (Mức Trung bình; §7.3)

- **Sự kiện:** `subscription-renewal-auto.service.ts:129-136`. Người nhận không đổi (IT + Finance). **Params:** `+ responsibleItAdminEmployeeId` (`locked.responsibleItAdminEmployeeId`); `endDate` đã gửi.
- vi: câu hôm nay (`:169`) + `[ Thuê bao kết thúc {endDate:date}.][ IT Admin phụ trách: {responsibleItAdminEmployeeId:name}.]` · en (`:174`) + `[ The subscription ends on {endDate:date}.][ IT Admin in charge: {responsibleItAdminEmployeeId:name}.]`.
- **AC:** thông báo cũ có `endDate` ⟹ in ngày kết thúc (bảng B); `endDate` null ⟹ không lỗ.

## 7. Lô chỉ sửa câu (§7.3 audit) — không đổi emitter

| Mã | Khóa đã gửi được in | vi sau | en sau |
| -- | ------------------- | ------ | ------ |
| `EMPLOYEE_PROFILE_UPDATED` (`notification-texts-org.types.ts:200-219`) | `departmentId` | otherwise: `Hồ sơ của {employeeId:name}[ (phòng {departmentId:name})] vừa được cập nhật thông tin chính thức. Hãy mở hồ sơ để xem nội dung mới.` (nhánh `true` không đổi) | otherwise: `The official details in {employeeId:name}'s profile[ (department {departmentId:name})] were updated. Open the profile to see the new details.` |
| `PERSONNEL_EVENT_RECORDED` (`:220-259`) | `departmentId` (điều chuyển = phòng **đến**, `transfer-recorder.service.ts:112`; còn lại = phòng của người) | `TRANSFER_RECORDED`: `{employeeId:name}: được điều chuyển[ sang phòng {departmentId:name}], có hiệu lực từ {effectiveOn:date}.` · `TRANSFER_RESCHEDULED`: `{employeeId:name}: lịch điều chuyển[ sang phòng {departmentId:name}] đổi sang ngày {effectiveOn:date}.` · `TRANSFER_CANCELLED`: `{employeeId:name}: điều chuyển[ sang phòng {departmentId:name}] dự kiến ngày {effectiveOn:date} đã bị hủy.` · 7 nhánh còn lại + otherwise: `{employeeId:name}` → `{employeeId:name}[ (phòng {departmentId:name})]` | `was transferred[ to {departmentId:name}]`, `transfer[ to {departmentId:name}] rescheduled to …`, `the transfer[ to {departmentId:name}] planned for …`; còn lại `{employeeId:name}[ (department {departmentId:name})]` |
| `ABRUPT_DEPARTURE_RECORDED` | `departmentId` | §4.8 | §4.8 |
| `DEPARTURE_ACCESS_BLOCKED`, `TRANSFER_RIGHTS_REVOKING` | `departmentId`, `toDepartmentId` | §4.8 | §4.8 |
| `STEP_SLA_NO_SUPERIOR` (`notification-texts-mf1-sla.types.ts:70-81`) | `holderEmployeeId` | `Bước {stepKind:enum} của yêu cầu {requestId:name}[ do {holderEmployeeId:name} phụ trách] đã quá hạn[ {overdueWorkingDays} ngày làm việc] (nhắc lần {reminderNumber}): {cause:enum}.` | `The {stepKind:enum} step of request {requestId:name}[, held by {holderEmployeeId:name},] is overdue[ by {overdueWorkingDays} working days] (reminder {reminderNumber}): {cause:enum}.` |
| `SUBSCRIPTION_EXPIRY_MARKED` | `endDate` | §6.11 | §6.11 |

**AC:** mỗi mã render vi+en với và không có khóa; `PERSONNEL_EVENT_RECORDED` người đọc là chính nhân viên ⟹ "Bạn (phòng Thiết kế): …" (cơ chế "Bạn" giữ nguyên).

## 8. Lệch QĐ F2–F7

| # | Kết luận kiểm | Việc của gói | AC |
| - | ------------- | ------------ | -- |
| F2 | `AccessRequest.departmentId` = phòng làm việc của **người thụ hưởng** lúc gửi: `assess()` dùng `employeeId` = người thụ hưởng (`request-facts.service.ts:181-207`); Request nhóm từ chối dòng ngoài phòng (`group-request.policy.ts:130` `OUTSIDE_DEPARTMENT`); người thụ hưởng chuyển phòng ⟹ Request/dòng bị đóng (`beneficiary-gone-scope.policy.ts:58-63`, `group-line-closer.service.ts:88`), còn tác vụ đang cấp thì IT phòng gửi kiểm (`QĐ-110d`, `REQUEST_BENEFICIARY_GONE_IT_CHECK`). ⟹ người nhận theo `request.departmentId` **đúng** `QĐ-114p`/`QĐ-118d`. | Không đổi người nhận (D-10). Ghi bất biến vào comment `RequestFacts.departmentId` (`request-status.types.ts:31`); thêm test ở spec recipients: phòng của Request là phòng tra IT. | test pin; comment |
| F3 | §4.4, §4.5 | Super Admin dự phòng + câu `SUPER_ADMIN` | §4.4 AC-2 |
| F4 | §3.4, D-9 | `UsageStaleNoticeService.tell` (`usage-stale-notice.service.ts:16-44`): thay `findAllUsableItAdminEmployeeIds()` bằng `CatalogApi.getApplicationResponsibleItAdminId(applicationId)` + `identity.findUsableItAdminEmployeeIds([id])`; không dùng được ⟹ `findUsableSuperAdminEmployeeId()`; thêm `audience` vào params. Câu `by: 'audience'`; otherwise = câu hôm nay (`notification-texts-licensing.types.ts:134`, `:139`); `SUPER_ADMIN` vi: `Nguồn "{source}" của {applicationId:name} chỉ có dữ liệu đến {coverageTo:date} (cũ {freshnessDays} ngày) và ứng dụng chưa có IT Admin phụ trách dùng được. Vui lòng đổi IT Admin phụ trách ứng dụng để người đó nhập báo cáo mới.` · en: `The source "{source}" for {applicationId:name} only covers data up to {coverageTo:date} ({freshnessDays} days old) and the application has no usable IT Admin in charge. Please change the IT Admin in charge of the application so they import a newer report.` | AC-1 chỉ IT phụ trách ứng dụng nhận (IT khác không); AC-2 IT không dùng được ⟹ Super Admin; AC-3 `target` Super Admin null (`usageSourceList` chỉ IT, `notification-target.policy.ts:156`) |
| F5 | Catalogue FE cũ ở vài dòng | §14 | doc review |
| F6 | Comment `grantItAdminEmployeeIds` nói "every usable IT Admin" (`request-status.types.ts:42`) | Sửa: "the acting IT Admins of the department of the request (in charge and appointed substitute), or the usable Super Admin when none can act (`grantAudience`)" | review |
| F7 | Mã chết/nhãn chết | (a) `notifications.types.ts`: thêm comment "read only — nothing writes it any more" cho 5 mã chưa có: `FINANCE_QUESTION_REMINDER` (`:76`), `SUBSCRIPTION_RENEWAL_PROPOSED/DECIDED/LATE` (`:178-180`, nêu `QĐ-113g`/`QĐ-94c`: không ai xác nhận gia hạn), `VENDOR_ADMINS_BELOW_MINIMUM` (`:208`); (b) `notification-labels.types.ts:240-243` nhãn `NO_HEAD` + nhánh thuê bao của `CONTROLLED_WAIT_ALERT`: comment "legacy, read only (`QĐ-113g`: thuê bao không có phòng đứng tên)". **Không** đổi chữ (thông báo cũ in như nay). | review; `rules:check` |

## 9. Tách người đọc

| Mã | `audience` | Ai | Câu | Ghi chú |
| -- | ---------- | -- | --- | ------- |
| `REQUEST_READY_FOR_GRANT` | `IT_ADMIN` | IT phụ trách + làm thay của phòng Request | "đang chờ bạn cấp quyền" | `target` `accessRequestGet` |
| | `SUPER_ADMIN` | Super Admin khi không IT nào làm được | "phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay" (Owner mục 3) | title riêng |
| | (vắng) | thông báo cũ | câu hôm nay | |
| `SUBSCRIPTION_RENEWAL_RED_ALERT` | `IT_ADMIN` | IT phụ trách thuê bao | câu hôm nay + workspace + seat đang mua | |
| | `SUPER_ADMIN` | Super Admin khi IT phụ trách không dùng được | "vui lòng đổi IT Admin phụ trách thuê bao" (`QĐ-118f`) | |
| | `FINANCE` | Finance | "(để biết) … IT Admin phụ trách X cần ghi kết quả … Bạn không cần thao tác" | |
| | (vắng) | thông báo cũ | câu hôm nay | |

`VARIANT_DOMAINS` (`notification-text.domains.spec.ts:24-`) thêm: `REQUEST_READY_FOR_GRANT.audience` `['IT_ADMIN','SUPER_ADMIN']` (viaOtherwise `IT_ADMIN`),
`SUBSCRIPTION_RENEWAL_RED_ALERT.audience` `['IT_ADMIN','SUPER_ADMIN','FINANCE']` (viaOtherwise `IT_ADMIN`), `WITHDRAWAL_AWAITING_IT_CLOSE.audience`, `GRANT_TASK_CANCELLED.audience`,
`USAGE_SOURCE_STALE.audience` (`['IT_ADMIN','SUPER_ADMIN']`, viaOtherwise `IT_ADMIN`), `REQUEST_RENEWAL_APPLIED.audience`, `REQUEST_RENEWAL_NOT_APPLIED.audience` (`['HOLDER','REQUESTER']`, viaOtherwise `HOLDER`),
`REVOCATION_TASK_OPENED.audience`, `IT_ADMIN_SELF_EXECUTED.taskKind`. Nếu cùng một mã có biến thể ở `title` và `message` thì cả hai dùng chung một domain.

## 10. Nghiệm thu chung

1. 30 mã (§2.1) in đúng chuỗi vi/en của SPEC: test bảng (mã × nhánh × locale) với tên tra sẵn (`names` map) và chuỗi đầy đủ.
2. R-OLD (§3.3): mỗi mã bảng A có test "params hôm nay ⟹ chuỗi hôm nay" cả vi và en; mỗi dòng bảng B có test chuỗi mới.
3. Spec có sẵn xanh không nới: `notification-text.absent.spec.ts` (khóa mới trong `MAY_BE_ABSENT`), `notification-text.domains.spec.ts` (`:person` được tính như `:name` cho kiểm "id không in thô"; thêm kiểm
   `:person` chỉ dùng với khóa loại `EMPLOYEE`), `notification-text.table.spec.ts` (không mã ở hai file), `notification-text.wording.spec.ts`, `inbox.policy.spec.ts`, `notification-target*.spec.ts`.
4. Người nhận: unit spec cạnh mỗi emitter đổi (§4–§8) và integration cho 5 chỗ đổi luật người nhận/tách người đọc: F3 (`request-status-notifications`), `REQUEST_READY_FOR_GRANT` Super Admin,
   F4 (file mới), mã mới (file mới), `RED_ALERT` (`subscription-renewal-sweep-routing`).
5. Không migration; `pnpm openapi:export` không đổi `openapi.json` (code là `z.string()`, `params` là record); số operation giữ nguyên.
6. Không `logger.error(error)`: gói không thêm log; nếu thêm thì chỉ `describeForOperator(error)` (như `inbox-view.service.ts:110-112`).
7. Bộ kiểm nhanh (§11.1) xanh ở mỗi task; CI GitHub đầy đủ (`ci.yml`) xanh trên nhánh trước PR.
8. Catalogue FE cập nhật đủ các mục §14, kèm CHANGELOG.

## 11. Sáu mục cốt lõi

### 11.1. Lệnh

| Việc | Lệnh |
| ---- | ---- |
| Kiểu | `pnpm typecheck` |
| Lint file đổi | `pnpm exec eslint <file…>` |
| Kiến trúc | `pnpm arch:check` |
| Quy ước tài liệu | `pnpm rules:check` |
| Gate | `pnpm test:gates` |
| Unit theo file | `CI=true pnpm jest <spec…>` |
| OpenAPI không trôi | `pnpm openapi:export` rồi `git diff --stat openapi.json` (phải rỗng) |
| CI đầy đủ (chỉ GitHub) | `gh workflow run ci.yml --ref feat/notify-clarity` |

Full suite local **không** chạy (`docs/guides/quy-trinh-code-ai.md`; memory "CI runs full tests").

### 11.2. Cấu trúc (file chạm)

- `src/modules/notifications/public/{notifications.types.ts, notifications.extension-points.ts}`
- `src/modules/notifications/inbox/inbox.policy.ts`; `inbox/notification-text/{notification-text.types.ts, inbox-notification-text.policy.ts, notification-labels.types.ts, notification-texts-mf1.types.ts, notification-texts-mf1-it.types.ts (mới), notification-texts-mf1-sla.types.ts, notification-texts-org.types.ts, notification-texts-ops.types.ts, notification-texts-licensing.types.ts, notification-texts-subscription.types.ts}`
- `src/modules/organization/employee-directory/{employee-notification-names.listener.ts, employee-directory.repo.ts}`
- `src/modules/requests/status/{request-status.types.ts, request-status-recipients.service.ts}`, `rules/{status-rule.policy.ts, status-rules-progress.policy.ts, status-rules-budget-check.policy.ts, status-rules-outcome.policy.ts, status-rules-withdrawal.policy.ts, status-rules-group.policy.ts, status-rules-related.policy.ts}`
- `src/modules/requests/cancellation/beneficiary-gone-it-notice.service.ts`
- `src/modules/licensing/provisioning/{provisioning-task-frame.service.ts, revocation-recorder.service.ts, revocation.service.ts, tasks/provisioning-grant-task.service.ts, revocation-open/provisioning-revocation-open.service.ts, revocation-completion/revocation-leaver-alert.service.ts}`; `licensing/{licensing-alerts.policy.ts, licensing-alerts.service.ts, expiry/expiry-reminder.service.ts}`
- `src/modules/licensing/subscription-renewal/{alerts/renewal-alerts.service.ts, lines/subscription-renewal-auto.service.ts, record/renewal-record-trail.service.ts, record/renewal-record.service.ts}`
- `src/modules/personnel/event-notice/personnel-notifier.service.ts`
- `src/modules/optimization/usage-rules/usage-stale-notice.service.ts`
- Test: spec cạnh file (PLAN liệt kê tên), integration `test/integration/{requests,licensing,optimization}/…`

Trần: 500 dòng code/file, unit spec 400 dòng (gate `module-layout`), integration 800 (`test-size`), 25 file/thư mục (`licensing/provisioning/` **đã 25 file** ⟹ không thêm file ở đó).

### 11.3. Kiểu mã

Câu là dữ liệu trong `*.types.ts`; emitter chỉ gửi id/mã/ngày/số. Mẫu (đúng cú pháp hiện có):

```ts
REQUEST_READY_FOR_GRANT: {
  vi: {
    title: { by: 'audience', cases: { SUPER_ADMIN: 'Yêu cầu chờ chỉ định IT Admin làm thay' }, otherwise: 'Yêu cầu chờ cấp quyền' },
    message: { by: 'audience', cases: { SUPER_ADMIN: '…' }, otherwise: 'Yêu cầu {requestId:name}[ của {requesterEmployeeId:person}]… đang chờ bạn cấp quyền.' },
  },
  en: { /* tương ứng */ },
},
```

Comment `src` nói lý do bằng tiếng Anh, không mã wave (`W8-…`, `notify-clarity`); được nêu `QĐ-…` như code hiện có.

### 11.4. Kiểm thử

- Jest; unit spec cạnh file đổi, **đỏ trước** (TDD): (a) emitter/policy — assert `recipients`, `code`, `params` đúng từng khóa; (b) câu — assert `renderNotificationText(code, params, locale, names)`
  trả đúng `{title, message}` vi **và** en (tên tra sẵn: `EMPLOYEE_DETAIL:<id>` → "Nguyễn Văn An (NV0001)").
- Integration chỉ khi luật người nhận đổi (§10.4); integration/http chạy trên CI GitHub.
- Integration/http có sẵn assert `params` bằng `toEqual` sẽ đổi kỳ vọng theo SPEC (nguồn: SPEC này) — PLAN liệt kê file; ghi mỗi chỗ vào `FIX-TEST-notify.md`.

### 11.5. Ranh giới

- **Luôn:** khóa mới trong `[ ]`; cùng commit thêm khóa vào `PARAM_KEYS_BY_CODE` với emitter (nếu không, `notifyInApp` từ chối `PARAM_KEY_NOT_ALLOWED`); test đỏ trước; bộ kiểm nhanh trước commit.
- **Hỏi trước:** đổi người nhận ngoài §3.4; thêm khóa tiền; đổi `eventKey`; đổi `title` ngoài §4.1/§4.4/§5; migration; dependency mới.
- **Không bao giờ:** `.skip`, nới matcher, sửa `eslint-suppressions.json`, push `dev`/`main`, đổi `openapi.json` tay.

### 11.6. Đối chiếu sau khi đợt 8 vào `dev`

Trước task đầu: `git diff 2dea6f6af..origin/dev --stat -- <các file §11.2>`; file nào đổi thì mở lại và cập nhật số dòng trong PROGRESS (không đổi nội dung SPEC nếu hành vi giữ nguyên;
lệch hành vi ⟹ dừng, ghi `OVERNIGHT-DECISIONS-notify.md` theo luật điều phối 02/12).

## 12. Rủi ro

| # | Rủi ro | Giảm |
| - | ------ | ---- |
| R-1 | Integration/flow có sẵn assert `params` `toEqual` đỏ trên CI | PLAN liệt kê file theo mã (grep); sửa kỳ vọng trong cùng task; `FIX-TEST-notify.md` |
| R-2 | Thông báo cũ đổi chữ ngoài ý muốn | Test R-OLD bảng A/B cho từng mã |
| R-3 | `notification-texts-mf1.types.ts` vượt 500 dòng | Tách file trước (task riêng, chỉ chuyển) |
| R-4 | Thêm một truy vấn tên mỗi trang (`EMPLOYEE_DETAIL`) | Một `findMany` theo id (cùng bảng `employees`); đo ở review bằng log truy vấn integration hộp thư |
| R-5 | F4 làm IT khác không còn thấy cảnh báo usage cũ | Đúng `QĐ-118g`; ghi CHANGELOG FE |
| R-6 | Mã mới trùng việc với `REVOCATION_UPCOMING` (người giữ) | Khác người nhận (IT vs người giữ); không phát khi tác vụ đã sống |
| R-7 | Nhãn `workKind.PROVISIONING_TASK` = "tác vụ thu hồi quyền" cả cho tác vụ gia hạn | Ngoài phạm vi; ghi Prompt 4+6; gói không thêm `planId` ở emitter gia hạn |
| R-8 | `spec` 400 dòng đã đầy (`request-status-rules.policy.spec.ts` 399, `notification-target.policy.spec.ts` 400, `inbox-notification-text.policy.spec.ts` 400) | Spec mới tên riêng (PLAN) |
| R-9 | `beneficiaryEmployeeId` của Request nhóm theo `position` đầu | Cố ý ("và n người khác"); sự kiện theo dòng nêu đúng người |

## 13. Câu hỏi mở

Không có câu chặn. Owner đã quyết 1–6; các chỗ còn lại tự chốt an toàn ở §2.3 (D-1…D-10), đảo được. Owner có thể xem lại khi duyệt SPEC: **D-2** (`STEP_ASSIGNED` hiện mã NV cho
trưởng phòng/Người duyệt chi) và **D-5** (không in hạn bàn giao).

## 14. Catalogue FE (`Docs/Figma UI-UX/API-Integration/catalog/notifications.md`)

Viết **sau khi** nhánh vào `dev` (bước tài liệu của quy trình), theo revision BE đã merge:

1. Đầu trang: "**144 mã**" → **147 mã** (146 + `REVOCATION_TASK_OPENED`), revision BE mới; câu về tên: thêm "IT Admin/Super Admin thấy người dạng **Họ tên (mã NV)**".
2. Mục mới `REVOCATION_TASK_OPENED` (+ dòng bảng tra nhanh, mục lục MF-5/thu hồi).
3. Sửa `params` + câu vi/en + người nhận (khi đổi) của: `REQUEST_READY_FOR_GRANT` (kèm "Người nhận: … không ai ⟹ Super Admin" — F5), `STEP_ASSIGNED`, `STEP_CLOSED_BY_WITHDRAWAL`, `WITHDRAWAL_AWAITING_IT_CLOSE`
   (bỏ "không chuyển sang Super Admin"), `GRANT_TASK_CANCELLED`, `REQUEST_BENEFICIARY_GONE_IT_CHECK`, `IT_ADMIN_SELF_EXECUTED`, `REVOCATION_OVERDUE`, `ACCOUNT_LOCK_OVERDUE`, `DEPARTURE_ACCESS_BLOCKED`,
   `TRANSFER_RIGHTS_REVOKING`, `LEAVER_K1_ACCESS_RUNS_ON`, `UNPLACED_WORK_WAITING`, `UNPLACED_WORK_DESIGNATED`, `REQUEST_RENEWAL_APPLIED`, `REQUEST_RENEWAL_NOT_APPLIED`, `LICENSE_EXPIRY_REMINDER`,
   `RENEWAL_WINDOW_OPENED`, `SUBSCRIPTION_RENEWAL_ALERT`, `SUBSCRIPTION_RENEWAL_RED_ALERT`, `SUBSCRIPTION_RENEWAL_KEPT`, `SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED`, `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`,
   `SUBSCRIPTION_EXPIRY_MARKED`, `EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`, `ABRUPT_DEPARTURE_RECORDED`, `STEP_SLA_NO_SUPERIOR`, `USAGE_SOURCE_STALE` (người nhận F4) — 29 mục.
4. F5 người nhận đã cũ (code không đổi): `DEPARTMENT_SOFTWARE_PROPOSED`, `DEVICE_STOP_REQUESTED`, `DEVICE_STOP_REQUEST_OVERDUE`, `SUBSCRIPTION_SEATS_INCREASED` ("mọi IT Admin" → IT phụ trách, không ai ⟹ Super Admin);
   `SUBSCRIPTION_RENEWAL_PROPOSED/DECIDED/LATE` (ghi "không còn phát; chỉ đọc hộp thư cũ — `QĐ-113g`", bỏ "trưởng phòng sở hữu thuê bao xác nhận"); `CONTROLLED_WAIT_ALERT` (ngữ cảnh gia hạn chỉ còn ở thông báo cũ) — 8 mục.
5. `changes/CHANGELOG.md` + `changes/<ngày>-notify-clarity.md`: không đổi contract HTTP (`openapi.json` sha giữ), thêm 1 mã, đổi chữ/params 29 mã, đổi người nhận F3/F4, thông báo cũ (bảng B).

Tổng: **38 mục** catalogue (1 mới + 29 đổi + 8 F5) + đầu trang + CHANGELOG.
