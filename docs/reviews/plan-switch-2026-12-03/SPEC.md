# SPEC 2.2 — Đổi gói của một người: Request cấp mới "thay cho gói đang giữ" + tự mở thu hồi gói cũ (plan-switch)

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:brainstorming` (chỉ phần phân tích), `agent-skills:spec-driven-development` (giả định → mục tiêu → ranh giới → tiêu chí đo
> được → câu hỏi mở), `superpowers:writing-plans` + `agent-skills:planning-and-task-breakdown` (cho `PLAN.md`), `superpowers:receiving-code-review` (áp `REVIEW-opus.md`: kiểm từng
> finding trên code trước khi nhận), `superpowers:verification-before-completion` (mọi `file:line` đọc bằng `git show origin/dev:` trong lượt này; điều chưa chạy ghi **chưa xác minh**).
> Chỉ đọc tĩnh: không sửa code, không commit, không chạy test/DB.

| Mục          | Giá trị                                                                                                                                                                                                                                                                                        |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sửa 2.2      | Owner 03/12 chốt **Q-A1 = A** (`coordinator-2026-12-03b/DECISIONS.md`): Người duyệt chi **không** gửi Request (`QĐ-103b`, `QĐ-104g`, `QĐ-93d`, `US-05-02` AC-13/AC-21; code `dev` chặn bằng `RequestPartyEligibilityApi` ⟹ 422 `REQUEST_PARTY.INELIGIBLE`) — sửa §1.1 và AC-18; còn lại giữ 2.1 |
| Thay thế     | SPEC 2.0 (+ vá review lượt 2 R2-1…R2-6, `REVIEW-opus.md` "Lượt 2"). Bản 2.0 áp `REVIEW-opus.md` (bảng xử lý: `REVIEW-APPLIED.md`) và **Owner chốt 03/12 Q-1…Q-9** (`OPEN-QUESTIONS.md`, `coordinator-2026-12-03/DECISIONS.md:90-92`)                                                           |
| Gốc code     | `origin/dev` `2eea160c7` (review đọc cùng sha; khác `2e27dfe6b` của bản 1.0 một commit #132 thuế, không đụng file gói này dựa vào)                                                                                                                                                             |
| Nghiên cứu   | `RESEARCH.md` cùng thư mục                                                                                                                                                                                                                                                                     |
| Luật gốc     | BRD `FR-3.2`, `FR-1.12`(12), dòng 216/223/779/836; `QĐ-115j`, `QĐ-90d`, `QĐ-94c`(5), `QĐ-103c` (GH-1), `QĐ-111h` (bỏ GH-3), `QĐ-116az`(1), `QĐ-110q` + R-49, `QĐ-104g`, `QĐ-64a`                                                                                                               |
| Thứ tự merge | **Cuối** trong 4 gói 03/12: sau `it-evidence-file` (bằng chứng thu hồi bắt buộc tệp), `invoice-one-touch`, `f1-boundary-month` (REVIEW §3 câu 5)                                                                                                                                               |

---

## 1. Bài toán và mục tiêu

### 1.1. Hiện trạng (đã kiểm trên code)

- **GH-1 so theo gói**: Request cấp mới bị chặn khi người thụ hưởng đang giữ **đúng gói đó** (`requireNotHeld`, `src/modules/requests/request-intake/access-request.service.ts:260-273`,
  đọc `getSeatsHeldInPlans(employeeId, [planId])` ở `access-request/request-facts.service.ts:415-424`) hoặc có Request mở **đúng gói đó** (`request-limits/request-limits.service.ts:142-152`).
  Gói khác của cùng ứng dụng không bị hỏi gì (`QĐ-116az`(1)). **GH-3 đã bỏ** (`QĐ-111h`) ⟹ luật mới mang ký hiệu **GH-4**.
- `QĐ-115j`/`FR-1.12`(12): đổi loại seat = Request cấp mới ở gói kia **rồi thu hồi quyền cũ** — không có gì nối thu hồi vào Request; `REVOCATION_SOURCES`
  (`licensing/public/licensing.types.ts:281-297`, nơi liệt kê duy nhất trong `src`) không có nguồn "đổi gói" ⟹ IT phải tự nhớ ⟹ người dùng giữ 2 gói, trả 2 lần.
- Cơ chế R-49 (MF-3 ân hạn): `access_requests.replaces_assignment_id` (CHECK chỉ cho phép khi `limit_exemption = 'TRANSFER_GRACE'`, `20261113002100_requests_replaces_assignment/migration.sql:31-35`)
  mang nghĩa **"cùng phần mềm, cấp lại"**; người đọc dựa vào nghĩa đó: lượt 01/01 nối chuỗi `K1` năm (`year-start-commitments.repo.ts:465-480`), `GrantRequestAnswer.replacesAssignmentId`
  (`requests/grant/grant.policy.ts:33,58`) ⟹ writer khóa thu hồi (`provisioning-grant-writer.service.ts:174-177`), `carriesOn` (`:83,103`), `k1GrantFields` → `k1TermsOfReplaced`
  (`provisioning-replacement.service.ts:89-105`), `claimMatchesAnswer` (`provisioning-grant.policy.ts:45-51`) ⟹ **không dùng lại** cho đổi gói.
- **`INV-02`** (`20261113000600_licensing_machine_account_flag/migration.sql:34-41`): một người không giữ hai quyền cá nhân chồng ngày trên cùng `COALESCE(subscription_id, plan_id)`.
  Thuê bao có nhiều dòng gói (`SubscriptionLine`, `@@unique([subscriptionId, planId])`, `prisma/models/catalog.prisma:675-703`). ⟹ Ghi quyền `K2` mới trên **cùng thuê bao** với quyền cũ
  còn mở ⟹ 23P01 ⟹ `AssignmentConflictError('OVERLAP')` (`provisioning-grant-writer.service.ts:151-161`, `assignment-conflicts.repo.ts:15-18`) — review xác nhận, **chưa chạy DB**.
  `K1` không có thuê bao (`provisioning-grant-writer.service.ts:242`) ⟹ Plus (K1) ↔ Team (K2) không đụng `INV-02`.
- Quyền theo vai (`QĐ-104g`: Super Admin, Người duyệt chi; IT ghi trực tiếp, không qua Request) **không có giá trị nguồn riêng** (`AssignmentSource`, `prisma/models/licensing.prisma:6-14`).
  Nhận diện được gián tiếp: chuỗi quyền **không có Request** (`AssignmentChainRepo.grantsOfChains` "an assignment no request made (the baseline, a role) is not in the map",
  `licensing/assignment/assignment-chain.repo.ts:37-41`) **và** người giữ đang mang vai `SUPER_ADMIN`/`SPENDING_APPROVER` (`IdentityAccessApi.getSpendingApproverEmployeeId`,
  `findUsableSuperAdminEmployeeId`, `identity-access/public/identity-access.api.ts:227`). Super Admin không gửi Request (`mayRequest`, `access-request.policy.ts:102`); Người duyệt chi **cũng không gửi được** — cổng riêng `RequestPartyEligibilityApi` ⟹ 422 `REQUEST_PARTY.INELIGIBLE` (`QĐ-103b`, `QĐ-104g`; Q-A1 = A, SPEC 2.2).
  Quyền theo vai của họ vẫn không tính GH-4 (Q-9) — chỉ có ý nghĩa khi người khác khai nó làm `X`.
  Luồng thôi vai `QĐ-106f`/`QĐ-108c`: không thấy code đặt `ROLE_ENDED` (`git grep ROLE_ENDED` chỉ ra khai báo) — **chưa hiện thực**.
- Seed v5b: NV-ENG4 giữ `chatgpt-plus` (R39 `COMPLETED`, nhóm `HOLDINGS`) và gửi `chatgpt-team` (R49 `PENDING`, nhóm `BEFORE_ABRUPT_DEPARTURE`)
  (`src/cli/seed/fixture/shared-demo-v5/requests-extra.ts:17, 79-89, 328-348`). Không ai khác dính GH-4 (review §1.3).

### 1.2. Kết quả nghiên cứu dùng cho thiết kế (chi tiết `RESEARCH.md`)

- Trong một workspace/tenant: hãng chỉ cho **một seat/người** (ChatGPT, Claude, Figma, Google — CT; Zoom, gói nền M365 — **TC**; Slack/Jira một gói cả workspace/site) ⟹ khớp `INV-02`.
- Giữa gói **cá nhân** và gói **tổ chức** trên cùng email: ChatGPT, Claude (CT), Adobe (TC) **cho giữ song song, tính tiền riêng**; GitHub Copilot tự hủy gói cá nhân (CT). Plus trong hệ thống
  là `K1` công ty trả, đăng ký **email công ty** (`K1_CHECKLIST_CODES` `COMPANY_EMAIL_REGISTERED`, `licensing.types.ts:321-331`) — vẫn là "workspace cá nhân" theo mô hình OpenAI.
- `K4` dưới cùng ứng dụng là **sản phẩm khác** (Office/Visio 2024 bên M365 Business Standard) ⟹ ngoài luật.

### 1.3. Mục tiêu (đo bằng §11)

- **G1 (GH-4).** Một người không **giữ** hoặc **đang xin** hai gói `K1`/`K2` của **cùng một ứng dụng** cùng lúc, trừ khi Request mới khai **thay cho** quyền đang giữ (Q-1). Quyền theo vai
  không tính (Q-9).
- **G2 (đổi gói).** Request cấp mới mang `switchFromAssignmentId`. Người duyệt thấy gói cũ (và "đã trả trước tới …" khi gói cũ là `K1` — Q-7). Cấp xong ⟹ **tự** có việc thu hồi gói cũ
  (tác vụ mới, hoặc thêm lý do vào tác vụ đang có — Q-8); Request rút/từ chối/cấp thất bại ⟹ quyền cũ không bị động tới.
- **G3 (đổi tại chỗ — hoãn, Q-6).** Cấp quyền mới trên **cùng thuê bao** với quyền cũ ⟹ từ chối rõ `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (409) thay cho 23P01.
- **G4.** Không đổi: GH-1, GH-2 (Request đổi gói **vẫn đếm** GH-2), công thức số tiền Request cấp mới, seat-tháng theo ngày, `KPI-4`, F-1 (chỉ Request tiếp tục), R-49 (hành vi và người đọc
  `replaces_assignment_id` giữ nguyên).

### 1.4. Ngoài phạm vi

- Đổi **tại chỗ** cùng thuê bao (Q-6 hoãn; REVIEW H-3/M-3/M-4 hết đối tượng). Request nhóm đổi gói (Q-4). Request tiếp tục đổi gói (vẫn chỉ cùng gói, `QĐ-94c`).
- `K3`/`K4`/`K5`, phần mềm miễn phí/nội bộ; seat cờ máy (`is_machine_account`, R-9).
- Hoàn tiền của hãng cho `K1` đã trả trước (Q-7: ngoài hệ thống). Đổi gói cấp thuê bao (`REDUCE`/`TOP_UP`, `QĐ-115j` phần sau) giữ nguyên.
- Rà soát song song đã tồn tại trước gói này (không backfill); đối soát bằng Tool/vendor export (`RESEARCH.md` §3); luồng thôi vai `QĐ-106f` (chưa có code).

---

## 2. Giả định (đã kiểm trên `2eea160c7`)

1. Request cá nhân, mục phiếu và nháp dùng chung `submitBodySchema` (`requests/access-request/access-request.dto.ts:37-41`; nháp `draft/request-draft.dto.ts:15-18`; preview
   `request-submission/request-preview.dto.ts:19-22`). Route: `POST /v1/access-requests`, `POST /v1/access-requests/preview`, `POST /v1/request-tickets`, `POST /v1/access-requests/renewals`
   (`request-submission/access-requests.controller.ts:48,58,111`; `request-ticket-submission/request-tickets.controller.ts:25,29`; `renewal-request/renewal-requests.controller.ts:70,77`).
2. Kết quả cấp về requests qua `GrantRequestGateHook.reportOutcome` (`provisioning/tasks/provisioning-grant-completion.service.ts:62-145` →
   `requests/grant/access-request-grant.listener.ts:114-148`), trong transaction hoàn tất tác vụ cấp; `reportOutcome` khóa Request (`lockById`, `:121`).
3. `LicensingApi.openRevocation(tx, actor, OpenRevocationInput)` (`licensing/public/licensing.api.ts:56-78`; input `licensing.types.ts:349-376`) — một seat có **một** tác vụ thu hồi sống,
   lý do sau là dòng riêng (`QĐ-64a`), chống trùng theo nguồn + `referenceId` (`revocation.service.ts:65-66`). Ném: `RevocationRefusedError`, `AssignmentNotFoundError`,
   `AssignmentNotOpenError`, `SeatTargetNotFoundError`, `EmployeeNotStartedError` (`licensing.api.ts:61-64`, `provisioning-revocation-open.service.ts:49-57`).
4. `LicensingApi.listRightChainsOf` đi **lùi** (tổ tiên) (`assignment-chain.repo.ts:70-80`) — **không** dùng để tìm bản ghi sống sau `X` (REVIEW H-1). Bản ghi nối tiếp được tạo bởi
   Request tiếp tục (`source 'REQUEST'`, `predecessor_id`) và **gia hạn thuê bao** (`RENEWAL_CARRY`, `assignment.service.ts:445` `carry`), bàn giao `HANDOVER` sang **người khác**.
5. Thu hồi hoàn tất ⟹ `SeatReleaseService.afterRevocation` (`seat-release.service.ts:51-86`): `K2` trả phần sau ngày thu hồi; `K1` dùng tới `paid_through_on` (`RENEWAL_CANCELLED`); `K1`
   12 tháng trả **0** cho mọi năm ≤ năm của `paid_through_on` (`:71-79`). Bằng chứng hoàn tất **bắt buộc tệp** (gói `it-evidence-file`, merge trước).
6. Request `K2` mới: tháng lịch từ ngày duyệt chi; cấp muộn trả phần trước ngày cấp (`M-10`, `seat-release.service.ts:232`).
7. Integration/http chỉ chạy trên CI GitHub.

---

## 3. Mô hình

### 3.1. GH-4 — một người, một gói `K1`/`K2` của một ứng dụng (Owner Q-1: **chặn**, không cờ ngoại lệ)

"Quyền đang giữ" cho GH-4 = quyền `PERSONAL`, mở hôm nay (`valid_until` null hoặc > hôm nay, không `failed_at`/`cancelled_at`), không cờ máy, gói cùng `application_id` khác `plan_id`,
cả hai gói `K1`/`K2`, **không phải quyền theo vai** (§3.6). Quyền đang có tác vụ thu hồi sống **vẫn tính** (Q-8).

| Tình huống của người thụ hưởng `E`                                                                                    | Không khai thay                  | Khai `switchFromAssignmentId = X`                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Không giữ, không có Request mở gói khác                                                                               | gửi được                         | `422 SWITCH_SOURCE_INVALID` `NOT_HELD`                                                                                               |
| Giữ đúng một quyền `X`                                                                                                | `409 HOLDS_OTHER_PLAN`           | gửi được (kể cả `X` đang có tác vụ thu hồi sống — Q-8)                                                                               |
| Giữ ≥ 2 quyền (dữ liệu cũ)                                                                                            | `409 HOLDS_OTHER_PLAN` (liệt kê) | gửi được nếu `X` là một trong số đó; quyền còn lại **không** đổi                                                                     |
| Có Request cấp mới **mở** gói khác `P'` của cùng ứng dụng (kể cả Request đổi gói khác)                                | `409 OTHER_PLAN_REQUEST_OPEN`    | `409 OTHER_PLAN_REQUEST_OPEN`                                                                                                        |
| `X` có Request tiếp tục chờ / đang là nguồn của Request đổi gói mở khác                                               | —                                | `409 SWITCH_SOURCE_BUSY` `RENEWAL_OPEN` / `ALREADY_BEING_SWITCHED`                                                                   |
| `X` sai: người khác / khác ứng dụng / cùng gói / không phải `K1`/`K2` / tác vụ cấp của `X` chưa xong / quyền theo vai | —                                | `422 SWITCH_SOURCE_INVALID` `NOT_HELD` / `NOT_SAME_APPLICATION` / `SAME_PLAN` / `TYPE_NOT_SWITCHABLE` / `NOT_GRANTED` / `ROLE_RIGHT` |

- Thứ tự kiểm: GH-1 (cùng gói) → GH-4 → GH-2 (giữ thông điệp cũ cho ca cùng gói). Kiểm dưới khóa người thụ hưởng (như GH-1).
- `NOT_GRANTED`: `X` có tác vụ `GRANT` chưa xong (quyền baseline không có tác vụ ⟹ hợp lệ). Đọc qua API mới `LicensingApi.hasPendingGrantTask(tx, assignmentId): Promise<boolean>` — có tác vụ
  `kind = 'GRANT'` của `assignmentId` với `status NOT IN ('COMPLETED','CANCELLED','CLOSED_FAILED')` (R2-6).
- Ân hạn điều chuyển (`QĐ-110q`) chỉ miễn GH-1/GH-2 cho **cùng gói**; GH-4 vẫn áp.
- **Request tiếp tục trễ** (`renewal-request.service.ts:111-126` `redirect` ⟹ `submitWithin` có `toleratedSeatId`) **không** bị GH-4 (cùng gói đang giữ — REVIEW L-4).
- Phiếu nhiều mục: hai mục cùng ứng dụng `K1`/`K2` ⟹ mục sau `DUPLICATE_APPLICATION_IN_TICKET` (sửa `QĐ-116az`(1)). Request nhóm: dòng vi phạm ⟹ lý do dòng `HOLDS_OTHER_PLAN`
  (Owner Q-4; dòng nhóm không mang "thay cho").
- Chỉ kiểm lúc gửi/gửi lại; Request đã gửi trước phát hành không bị đụng.

### 3.2. Request đổi gói = Request cấp mới + `switchFromAssignmentId`

- Không thêm loại Request; `type = 'GRANT'`. Trường thân mới (Request cá nhân, mục phiếu, nháp `INDIVIDUAL`): `switchFromAssignmentId?: uuid`.
- Cột **mới** `access_requests.switch_from_assignment_id` (không dùng `replaces_assignment_id` — §1.1). CHECK: không cùng lúc có cả hai cột; chỉ `type = 'GRANT'`.
- Gửi lại sau _Trả về_: không đổi được `switchFromAssignmentId` (muốn đổi ⟹ rút và gửi lại); kiểm lại GH-4 và `X` lúc gửi lại.
- Kiểm `X` như bảng §3.1 (cột phải).

### 3.3. Cấp xong ⟹ tự mở/thêm lý do thu hồi gói cũ

**Tìm bản ghi sống (REVIEW H-1).** API mới `LicensingApi.liveSuccessorOf(tx, assignmentId, employeeId): Promise<string | null>`: CTE đi **tới** từ `X` theo `successor.predecessor_id = c.id`,
chỉ bản ghi cùng `employee_id`, `kind = 'PERSONAL'`, không `failed_at`/`cancelled_at`; dừng khi sang người khác (`HANDOVER`); trả bản ghi **cuối chuỗi có `valid_until IS NULL`**
(đúng điều kiện `isOpenAssignment` của thu hồi, `revocation.policy.ts:66-72`) **kể cả khi `valid_from` còn ở tương lai** (gia hạn thuê bao ghi trước kỳ,
`assignment.service.ts:458-466`, `assignment-carry.repo.ts:12-17`); null nếu không có (R2-1). Bao `RENEWAL_CARRY` và record nối tiếp của Request tiếp tục.

**Thứ tự khóa (REVIEW M-1).** Chuẩn `docs/rules/database-business.md`: employee → revocation task → request → subscription → line → plan → assignment. Ở `ProvisioningService.complete` (`provisioning/tasks/provisioning.service.ts:165-206`), dùng móc **`beforeLock`** của `frame.work` (hiện `null`, `:177`; mẫu
`claim` `:123-127`) — chạy **trước** khi tác vụ cấp bị khóa (`provisioning-task-frame.service.ts:67-68, 78-91`): nếu `probe.kind === 'GRANT'` và Request của nó có nguồn đổi gói
(`GrantRequestGateHook.switchSourceOf(tx, requestId): Promise<string | null>`, đọc không khóa) ⟹ `holders.holdBeneficiaryOfTask(tx, probe.assignment.employeeId)` ⟹
`liveSuccessorOf(X, employeeId)` ⟹ `replacements.lockLiveRevocation(<bản ghi sống>)`. Thứ tự: người → tác vụ thu hồi → tác vụ cấp → Request (trong `reportOutcome`) — cùng chiều với
nghỉ việc (`provisioning.service.ts:122`). Không khóa thêm gì trong `ProvisioningGrantCompletion.write` (R2-2). Sau đó `reportOutcome` → module requests gọi `openRevocation` trong cùng transaction (khóa đã giữ ⟹ không vòng chờ với MF-2 ghi nghỉ việc, vốn khóa tác vụ thu hồi
rồi mới khóa tác vụ/Request). Nếu người code chứng minh được không giữ được thứ tự này ⟹ **dừng báo điều phối** (phương án dự phòng: job sau commit, idempotent theo `PLAN_SWITCH` + `referenceId`).

**Trong `reportOutcome(COMPLETED)`** của Request có `switch_from_assignment_id`, module requests (`PlanSwitchRevocationService.afterGrantCompleted`):

1. `liveSuccessorOf(X, beneficiary)`; null ⟹ Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` `{ mode: 'NOTHING_TO_REVOKE' }`, xong.
2. Bản ghi sống là quyền theo vai (§3.6 — người giữ được trao vai sau khi gửi) ⟹ `{ mode: 'NOT_REVOKED', reason: 'ROLE_RIGHT' }`, xong.
3. `openRevocation({ assignmentId: <sống>, source: 'PLAN_SWITCH', decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: <requestId> }, timing: { dueOn: <ngày cấp + 2 ngày làm việc> }, notice: { holder: true } })`
   với actor hệ thống. Seat đã có tác vụ thu hồi sống (ghost seat, hết hạn, giảm thuê bao, nghỉ việc…) ⟹ lý do `PLAN_SWITCH` thêm vào tác vụ đó (Q-8, `QĐ-64a`); `dueOn` theo luật gộp lý do hiện có.
4. Audit `{ mode: 'REVOKE_AFTER_GRANT', switchFromAssignmentId, revokedAssignmentId, revocationTaskId, addedToExisting: boolean }`.

**Chính sách lỗi của `openRevocation` khi hoàn tất cấp (REVIEW M-1):**

| Lỗi                                                                                 | Xử lý                                                                                                                                   |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `AssignmentNotOpenError` (quyền hết giữa chừng)                                     | nuốt; Audit `NOTHING_TO_REVOKE`                                                                                                         |
| `RevocationRefusedError` (`TYPE_NOT_SUPPORTED`, `ASSIGNMENT_IS_SERVICE_ACCOUNT`, …) | nuốt; Audit `{ mode: 'NOT_REVOKED', reason: <problem> }`; thông báo IT phụ trách "cần thu hồi tay" (cùng kênh thông báo tác vụ thu hồi) |
| `SeatTargetNotFoundError`                                                           | như dòng trên, `reason: 'SEAT_TARGET_NOT_FOUND'`                                                                                        |
| `EmployeeNotStartedError`, `AssignmentNotFoundError`, lỗi khác                      | **ném lại** ⟹ hoàn tất cấp hỏng, IT thấy lỗi (không xảy ra với dữ liệu hợp lệ — lộ lỗi lập trình)                                       |

Tác vụ thu hồi là tác vụ thường: IT phụ trách phòng người giữ (`RevocationTaskFactory`, `revocation-open/provisioning-revocation-open.service.ts:24-90`), hoàn tất theo kiểu cấp của **gói cũ**
(`K2` gỡ seat; `K1` checklist hủy gia hạn), bằng chứng **có tệp**. `PLAN_SWITCH` vào `REVOCATION_TASK_OPENED_SOURCES` (`:17-21`). Lý do `PLAN_SWITCH` không rút được.

Request rút / bị từ chối / tác vụ cấp đóng thất bại hoặc hủy ⟹ không `COMPLETED` ⟹ không mở gì (`access-request-grant.listener.ts:141-149`).

### 3.4. Cùng thuê bao (Owner Q-6: hoãn)

Ở `ProvisioningGrantWriter.write`, sau khi chọn và khóa thuê bao đích (`provisioning-grant-writer.service.ts:67-69`), **trước** `endReplacedRight`/ghi quyền: Request có nguồn đổi gói và
đích trùng `subscription_id` của **bất kỳ** bản ghi nào trong chuỗi đi tới của `X` (cùng người, không failed/cancelled) còn giữ từ hôm nay (`valid_until` null hoặc > hôm nay)
(R2-5) ⟹ ném `ProvisioningSwitchSameSubscriptionError` ⟹ `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION`
(`details: { subscriptionId, switchFromAssignmentId }`), không ghi gì. IT chọn thuê bao khác của gói mới (nếu có) hoặc đóng tác vụ thất bại; Request vẫn như hiện tại. Thông báo lỗi nói rõ
"đổi loại seat trong cùng thuê bao chưa hỗ trợ: thu hồi gói cũ trước rồi cấp".

### 3.5. Quan hệ với luồng khác

| Luồng                                         | Quy tắc                                                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Request tiếp tục (`QĐ-94c`)                   | Chuỗi của `X` có Request đổi gói **mở** ⟹ Request tiếp tục `409 RENEWAL_REQUEST.SWITCH_PENDING` (`details.requestId`). Ngược lại §3.1 `SWITCH_SOURCE_BUSY RENEWAL_OPEN`. Request tiếp tục trễ (`redirect`) không bị GH-4 |
| Gia hạn thuê bao (`RENEWAL_CARRY`)            | Bản ghi kỳ mới là bản ghi sống ⟹ bị thu hồi (§3.3, AC-16)                                                                                                                                                                |
| `MF-2` nghỉ việc                              | Request mở bị hệ thống đóng như hiện tại ⟹ không mở `PLAN_SWITCH`. Đã có tác vụ sống ⟹ lý do thêm vào cùng tác vụ. Hoàn tất cấp ∥ ghi nghỉ việc không deadlock (§3.3)                                                    |
| `MF-3` điều chuyển                            | Ân hạn chỉ miễn cùng gói; khác gói ⟹ GH-4. `TRANSFER` và `PLAN_SWITCH` cùng seat ⟹ một tác vụ; `givenAtTransfer` chặn trả tiền hai lần (`seat-release.service.ts:77`)                                                    |
| `MF-5` ghost seat                             | Seat cũ đang `GHOST_SEAT` (kể cả trong ân hạn `notBefore`) vẫn làm nguồn thay (Q-8); cấp xong thêm lý do                                                                                                                 |
| `F-16` / `QĐ-90d`                             | QĐ mới thay phần `F-16` (Owner Q-5); `F-24` giữ chỉ đặc tả                                                                                                                                                               |
| F-1 tháng ranh giới                           | Không áp (Request đổi gói là `GRANT`)                                                                                                                                                                                    |
| AI phân tích (`SAME_GROUP_HELD` / `DUP_HELD`) | Request có `planSwitch` ⟹ **loại `X`** khỏi danh sách gói đang giữ của dữ kiện `SAME_GROUP_HELD` (REVIEW L-3) để mô hình không gợi ý `DUP_HELD` cho chính gói sắp thay; gói khác cùng nhóm vẫn nêu                       |

### 3.6. Quyền theo vai (Owner Q-9; REVIEW M-5)

**Quyền theo vai** = quyền mà chuỗi không có Request (`grantsOfChains` không trả, §1.1) **và** người giữ hiện mang vai `SUPER_ADMIN` hoặc `SPENDING_APPROVER`.

- Không tính vào "đang giữ" của GH-4; không được làm `X` (`ROLE_RIGHT`); không bị thu hồi bởi `PLAN_SWITCH` (§3.3 bước 2).
- Super Admin không gửi Request (`access-request.policy.ts:102`); Người duyệt chi **cũng không gửi** (422 `REQUEST_PARTY.INELIGIBLE`, Q-A1 = A, SPEC 2.2); quyền theo vai của họ không tính GH-4
  (Q-9; R2-3) và vế `ROLE_RIGHT` của `SWITCH_SOURCE_INVALID` giữ làm chặn phòng hờ. **Giới hạn đã biết:** sau khi
  thôi vai, quyền không Request của họ được tính như quyền thường (luồng `QĐ-106f` chưa có code để phân biệt "trong 5 ngày sau thôi vai") — ghi vào `DOCS-CHANGES.md`.
- Quyền baseline của người **không** mang hai vai này là quyền thường (tính GH-4, thu hồi được).

---

## 4. Tiền

- Request đổi gói: số tiền = giá gói **mới** × số tháng (công thức hiện có); kiểm ngân sách theo **toàn bộ** gói mới (Owner Q-2).
- Gói cũ `K2`: dừng tính theo ngày thu hồi; cam kết Request cũ trả phần sau ngày thu hồi (đã có). Chồng = số ngày giữa cấp và thu hồi (hạn 2 ngày làm việc).
- Gói cũ `K1` (REVIEW M-2, Owner Q-7): công ty đã trả trước ⟹ **trả song song** tới hết kỳ đã trả: `K1` tháng tới hết tháng đã trả; `K1` 12 tháng tới hết năm cam kết — `afterRevocation`
  trả **0** cho các năm ≤ năm của `paid_through_on`. Hoàn tiền của hãng (nếu IT gộp workspace để OpenAI hoàn) **ngoài hệ thống**. Người duyệt (trưởng phòng, Người duyệt chi) thấy cảnh báo
  **"Gói cũ đã trả trước tới dd/mm/yyyy"** (`planSwitch.fromPaidThroughOn` = `k1PaidThroughOn(billingAnchorOn, today, personalCommitmentMonths)`, `src/core/term-limit.ts:282-292`;
  `billing_anchor_on` hoặc `personal_commitment_months` null ⟹ `fromPaidThroughOn = null`. `term-limit.ts` cũng bị `f1-boundary-month` sửa — rebase; R2-4).
- Lượt 01/01: quyền cũ chờ thu hồi qua 01/01 vẫn có cam kết năm mới, trả lại khi thu hồi xong (`QĐ-109a`). Không ghi "tiết kiệm" vào KPI.

---

## 5. API (OpenAPI + mô tả API cho FE)

| Route                                                                           | Thay đổi                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/access-requests/preview`                                              | Body nhận `switchFromAssignmentId?`. Thêm `otherPlansHeld: { assignmentId, planId, planName, provisioningType, monthlyPrice: money \| null, paidThroughOn: date \| null, revocationUnderWay: boolean }[]`; `limits.refusal` thêm `HOLDS_OTHER_PLAN`, `OTHER_PLAN_REQUEST_OPEN` (`openRequestId`); `canSubmit = false` khi có `otherPlansHeld` mà chưa khai |
| `POST /v1/access-requests`, nháp `INDIVIDUAL`, mục `POST /v1/request-tickets`   | Body thêm `switchFromAssignmentId?: uuid`                                                                                                                                                                                                                                                                                                                  |
| Đọc Request (chi tiết, của tôi, hàng chờ trưởng phòng, Người duyệt chi, IT cấp) | `planSwitch: { fromAssignmentId, fromPlan: { id, name }, fromProvisioningType, fromMonthlyPrice: money \| null, fromPaidThroughOn: date \| null, outcome: null \| 'REVOKE_AFTER_GRANT' \| 'NOTHING_TO_REVOKE' \| 'NOT_REVOKED', revocationTaskId: uuid \| null } \| null`                                                                                  |
| Tác vụ thu hồi (danh sách/chi tiết IT)                                          | `source` thêm `PLAN_SWITCH`; tham chiếu `ACCESS_REQUEST` + `requestId`                                                                                                                                                                                                                                                                                     |
| `POST /v1/access-requests/renewals`                                             | Lỗi mới `RENEWAL_REQUEST.SWITCH_PENDING`                                                                                                                                                                                                                                                                                                                   |
| Tác vụ cấp (ghi)                                                                | Lỗi mới `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`                                                                                                                                                                                                                                                                                                            |
| Request nhóm                                                                    | Lý do dòng mới `HOLDS_OTHER_PLAN`                                                                                                                                                                                                                                                                                                                          |

### 5.1. Mã lỗi (REVIEW L-2: một mã một HTTP status)

| Mã                                          | HTTP                | Khi                                                   | `details`                                                                                                    |
| ------------------------------------------- | ------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `ACCESS_REQUEST.HOLDS_OTHER_PLAN`           | 409                 | GH-4: giữ gói khác, không khai thay                   | `held: [{ assignmentId, planId, planName }]`                                                                 |
| `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`    | 409                 | GH-4: có Request mở gói khác cùng ứng dụng            | `requestId`, `planId`                                                                                        |
| `ACCESS_REQUEST.SWITCH_SOURCE_INVALID`      | 422                 | `X` sai                                               | `reason ∈ NOT_HELD \| NOT_SAME_APPLICATION \| SAME_PLAN \| TYPE_NOT_SWITCHABLE \| NOT_GRANTED \| ROLE_RIGHT` |
| `ACCESS_REQUEST.SWITCH_SOURCE_BUSY`         | 409                 | `X` đang bận                                          | `reason ∈ RENEWAL_OPEN \| ALREADY_BEING_SWITCHED`, `requestId`                                               |
| `RENEWAL_REQUEST.SWITCH_PENDING`            | 409                 | Request tiếp tục cho chuỗi đang có Request đổi gói mở | `requestId`                                                                                                  |
| `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`     | 409                 | Cấp đổi gói trên cùng thuê bao với quyền cũ (Q-6)     | `subscriptionId`, `switchFromAssignmentId`                                                                   |
| Mục phiếu `DUPLICATE_APPLICATION_IN_TICKET` | (lỗi phiếu hiện có) | Hai mục `K1`/`K2` cùng ứng dụng                       | `position`, `duplicateOfPosition`                                                                            |

Thông báo `vi`/`en` ở `src/app/messages/requests-need.messages.ts` (cạnh `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS`, `:13-15`; gói `it-evidence-file` sửa `:49-53` — rebase) và file message của
renewal/provisioning hiện có.

---

## 6. Migration (expand-only, chạy hai lần an toàn — REVIEW L-1)

Ngày thư mục **≥ `20261223`** và lớn hơn migration cuối của `dev` lúc rebase (gói song song giữ `20261220…` tool-vendor, `20261221…` invoice-one-touch, `20261222…` it-evidence-file).

1. `<ngày>000100_requests_plan_switch`: `access_requests.switch_from_assignment_id UUID NULL` FK → `license_assignments(id)` `ON DELETE RESTRICT` (khối `DO $$` như `20261113002100`); index;
   CHECK `num_nonnulls(replaces_assignment_id, switch_from_assignment_id) <= 1`; CHECK `switch_from_assignment_id IS NULL OR "type" = 'GRANT'` (enum `AccessRequestType`,
   `prisma/models/requests.prisma:9-17`).
2. `<ngày>000200_licensing_revocation_source_plan_switch`: chỉ `ALTER TYPE "RevocationSource" ADD VALUE IF NOT EXISTS 'PLAN_SWITCH'` — **migration riêng** (tiền lệ `20261113000000_mf23_values:5`).
3. Không đổi `license_assignments`.

## 7. Thông báo, Audit (REVIEW M-6)

- IT phụ trách: "Tác vụ thu hồi mới — đổi gói" (qua `REVOCATION_TASK_OPENED_SOURCES`); "Cần thu hồi tay" khi `NOT_REVOKED` (§3.3).
- Người giữ (`notice.holder`): chữ **theo nguồn** "Gói _X_ sẽ được thu hồi vì bạn đã được cấp gói _Y_ (hạn dd/mm)" — sửa bảng chữ thông báo (`notifications/public/notifications.types.ts`,
  `notifications/inbox/notification-text/notification-texts-licensing.types.ts`). **Cùng file** gói `invoice-one-touch` (B12) sửa ⟹ rebase sau gói đó, giữ cả hai thay đổi.
- Audit: `ACCESS_REQUEST.SUBMITTED` thêm `switchFromAssignmentId` (`submittedAuditDetail`, `request-intake/access-request-submission.mapper.ts:67`); mới `ACCESS_REQUEST.PLAN_SWITCH_APPLIED`
  `{ mode, switchFromAssignmentId, revokedAssignmentId|null, revocationTaskId|null, addedToExisting|null, reason|null }`.

## 8. Seed v5b (REVIEW L-5)

- `DemoRequestScenario` thêm `switchFrom?: <key Request đã cấp>`; bước gửi truyền `switchFromAssignmentId` của quyền do Request đó tạo. Bước gửi phải chạy **sau** khi Request nguồn đã tới
  `COMPLETED`: R39 thuộc `HOLDINGS` (`requests-extra.ts:17`), R49 thuộc `BEFORE_ABRUPT_DEPARTURE` (`:328`) — người code xác minh thứ tự nhóm trong `shared-demo-v5/index.ts`/bước seed và
  thêm assert trong spec seed (nguồn đứng trước).
- **R49** (NV-ENG4, `chatgpt-team`) khai `switchFrom: 'R39'` (nếu không GH-4 làm seed đỏ); vẫn đóng do nghỉ đột ngột ⟹ minh họa "đóng ⟹ không thu hồi".
- Kịch bản hoàn tất mới cho **NV-ENG5** (không dính MF-2/MF-3, chưa có Request ChatGPT): `R54` `chatgpt-plus` 3 tháng `COMPLETED` `grant: 'PURCHASE'` (nhóm `HOLDINGS`), `R55`
  `chatgpt-team` `switchFrom: 'R54'` `COMPLETED` (nhóm sau `HOLDINGS`, ví dụ `GRANTS_AND_ENDS`) ⟹ còn một tác vụ thu hồi `PLAN_SWITCH` `K1` chưa làm trên màn IT. Thuê bao Team mua 2 seat,
  baseline `NV-ITA1` giữ 1 (`seats.ts:34`) ⟹ còn 1 seat; các Request Team khác của seed (R23, R19, D01) chưa tới cấp ⟹ cấp từ kho được; nếu sai ⟹ `grant: 'PURCHASE'`.
- Kiểm toàn seed: mỗi người × ứng dụng có ≤ 1 gói `K1`/`K2` giữ/mở, trừ Request có `switchFrom`.

## 9. Tác động FE và mô tả API

- Form "Xin phần mềm": `otherPlansHeld` ⟹ "Bạn đang giữ gói _X_ của _A_. Gói mới sẽ **thay cho** gói này (gói cũ thu hồi trong 2 ngày làm việc sau khi cấp)". Một quyền ⟹ chọn sẵn, người
  dùng xác nhận; nhiều quyền ⟹ chọn một. Không có "giữ cả hai". `paidThroughOn` ⟹ dòng "Gói cũ đã trả trước tới …".
- Chi tiết Request / hàng chờ trưởng phòng / Người duyệt chi / IT cấp: khối "Thay cho gói _X_ (giá …/tháng; đã trả trước tới …)"; IT thấy "Cấp xong hệ thống mở thu hồi gói cũ".
- Tác vụ thu hồi: nhãn nguồn "Đổi gói", liên kết Request. Lỗi `SWITCH_SAME_SUBSCRIPTION` hiện chữ hướng dẫn.
- `openapi.json` + mô tả API FE theo quy trình hiện có; `/api-contract-sync`. FE ngoài phạm vi prompt code (chỉ ghi chú).

## 10. Tài liệu / QĐ mới (số do Docs cấp — `QĐ-121` đã có người dùng) — REVIEW L-6

- **QĐ mới — Đổi gói của một người** (Owner Q-1…Q-9): GH-4 (§3.1); Request cấp mới có "thay cho" (§3.2–3.3); quyền đang thu hồi vẫn làm nguồn (Q-8); quyền theo vai ngoài luật (Q-9);
  `K1` trả trước trả song song, hoàn tiền ngoài hệ thống (Q-7); đổi tại chỗ cùng thuê bao hoãn (Q-6).
- Sửa: `QĐ-115j` (thu hồi quyền cũ **do hệ thống mở**; đổi loại seat cùng thuê bao chưa hỗ trợ), `QĐ-116az`(1), `QĐ-103c` (thêm GH-4), `QĐ-90d` (phần `F-16` hiện thực; `F-24` giữ),
  `QĐ-94c`(5) ("quyền cũ đi tới ngày kết thúc" ⟹ thu hồi trong 2 ngày làm việc sau khi cấp gói mới); BRD `FR-3.2`, `FR-1.12`(12), dòng 216/223, mục (5) dòng 779, dòng 836 (`G5`);
  `US-05-16` `DEFERRED` ⟹ `BASELINED`; `REVOCATION_SOURCES` trong ERD/Glossary. Đồng bộ qua `docs-sync-check`.

---

## 11. Tiêu chí chấp nhận (đo được)

| #     | Given / When / Then                                                                                                                                                                                                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1  | E giữ `chatgpt-plus`; gửi `chatgpt-team` không khai ⟹ 409 `ACCESS_REQUEST.HOLDS_OTHER_PLAN`, `details.held[0].assignmentId` = quyền Plus; không có hàng `access_requests` mới.                                                                                                           |
| AC-2  | Như AC-1, khai `switchFromAssignmentId` = quyền Plus ⟹ 201; `planSwitch.fromPlan.name = 'Plus'`, `fromPaidThroughOn` khác null; GH-2 tăng 1.                                                                                                                                             |
| AC-3  | E có Request `chatgpt-team` mở; gửi `chatgpt-plus` (khai hay không) ⟹ 409 `OTHER_PLAN_REQUEST_OPEN`, `details.requestId` đúng.                                                                                                                                                           |
| AC-4  | E giữ `m365-business-standard` (K2), gửi `m365-visio-2024` (K4) ⟹ không dính GH-4.                                                                                                                                                                                                       |
| AC-5  | Khai `X` của người khác / khác ứng dụng / cùng gói / `K4` / tác vụ cấp chưa xong ⟹ 422 `SWITCH_SOURCE_INVALID` với `reason` tương ứng.                                                                                                                                                   |
| AC-6  | AC-2 duyệt, IT cấp và hoàn tất ⟹ đúng một tác vụ `REVOKE` `source = PLAN_SWITCH` trên quyền Plus, `due_on` = ngày cấp + 2 ngày làm việc, IT phụ trách và người giữ được báo (chữ theo nguồn); Audit `REVOKE_AFTER_GRANT`.                                                                |
| AC-7  | AC-2 rút / bị từ chối / tác vụ cấp đóng thất bại ⟹ quyền Plus mở, không tác vụ thu hồi.                                                                                                                                                                                                  |
| AC-8  | Quyền Plus có `GHOST_SEAT` sống **trước** lúc gửi (trong ân hạn `notBefore`) ⟹ gửi khai thay được (201); cấp xong ⟹ vẫn một tác vụ sống, thêm lý do `PLAN_SWITCH`; Audit `addedToExisting: true`.                                                                                        |
| AC-9  | Quyền cũ có thời hạn đã hết trước khi cấp xong ⟹ không tác vụ; Audit `NOTHING_TO_REVOKE`.                                                                                                                                                                                                |
| AC-10 | Có Request đổi gói mở cho chuỗi X ⟹ Request tiếp tục X: 409 `RENEWAL_REQUEST.SWITCH_PENDING`; có Request tiếp tục chờ ⟹ đổi gói: 409 `SWITCH_SOURCE_BUSY` `RENEWAL_OPEN`.                                                                                                                |
| AC-11 | Thuê bao S có dòng A1, A2 (cùng ứng dụng, K2); E giữ A1 trên S; Request A2 khai thay; IT cấp trên S ⟹ 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`, không ghi quyền, không 23P01.                                                                                                         |
| AC-12 | Phiếu hai mục `chatgpt-team` + `chatgpt-plus` ⟹ mục 2 `DUPLICATE_APPLICATION_IN_TICKET`. Request nhóm có E (giữ Plus) gói Team ⟹ dòng E `HOLDS_OTHER_PLAN`.                                                                                                                              |
| AC-13 | R-49 không đổi: test MF-3 ân hạn hiện có xanh nguyên; lượt 01/01 không nối chuỗi `K1` năm qua `switch_from_assignment_id`.                                                                                                                                                               |
| AC-14 | Hoàn tất `PLAN_SWITCH` `K1` tháng (bằng chứng có tệp) ⟹ `RENEWAL_CANCELLED`, cam kết Request Plus trả phần sau `paid_through_on`; `K1` 12 tháng ⟹ trả 0 cho năm của `paid_through_on` (số theo `afterRevocation`).                                                                       |
| AC-15 | Seed v5b xanh; R49 có `planSwitch`; R55 để lại một tác vụ `PLAN_SWITCH` mở trên màn IT.                                                                                                                                                                                                  |
| AC-16 | Request Plus khai thay Team; giữa lúc gửi và lúc cấp, gia hạn thuê bao Team được **ghi trước kỳ** (bản ghi kỳ mới `valid_from` > hôm nay, `X.valid_until` = ngày đó) ⟹ tác vụ thu hồi trên **bản ghi kỳ mới**; và ca kỳ mới đã bắt đầu ⟹ cũng bản ghi kỳ mới; không `NOTHING_TO_REVOKE`. |
| AC-17 | Hoàn tất cấp đổi gói ∥ ghi nghỉ việc của chính người thụ hưởng (hai transaction song song, 10 lần) ⟹ không 40P01; kết quả: một tác vụ thu hồi sống trên quyền cũ.                                                                                                                        |
| AC-18 | Người giữ Team là Người duyệt chi, quyền không có Request ⟹ không tính GH-4; khai nó làm `X` ⟹ `SWITCH_SOURCE_INVALID` `ROLE_RIGHT`; Người duyệt chi đó gửi bất kỳ Request ⟹ 422 `REQUEST_PARTY.INELIGIBLE` (cổng có sẵn, gói này không đổi; SPEC 2.2).                                  |
| AC-19 | Request tiếp tục trễ (`redirect`) của người đang giữ 2 gói cùng ứng dụng (dữ liệu cũ) ⟹ không bị GH-4.                                                                                                                                                                                   |
| AC-20 | `openRevocation` ném `RevocationRefusedError` khi hoàn tất cấp ⟹ cấp vẫn `COMPLETED`; Audit `NOT_REVOKED` + `reason`; IT được báo "cần thu hồi tay".                                                                                                                                     |

## 12. Ranh giới

- **Luôn:** mỗi luật mới có spec assert `error.code`/số; refactor giữ kiểm tra cũ; spec cạnh file; thứ tự khóa chuẩn; OpenAPI + mô tả API cùng PR.
- **Hỏi trước:** thay đổi nghiệp vụ ngoài SPEC; đụng ý nghĩa `replaces_assignment_id`; sửa/bỏ test R-49; thêm tham số vận hành; chuyển mở thu hồi sang job sau commit.
- **Không:** push `dev`/`main`; xóa test cũ; backfill dữ liệu song song cũ; chặn Request đã gửi trước phát hành; hiện thực đổi tại chỗ.

## 13. Rủi ro

| Rủi ro                                                                                  | Mức  | Giảm                                                               |
| --------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------ |
| Thứ tự khóa khi mở thu hồi trong hoàn tất cấp                                           | TB   | Khóa employee + tác vụ thu hồi trước `reportOutcome` (§3.3); AC-17 |
| Bản ghi sống đổi giữa lúc gửi và lúc cấp                                                | TB   | `liveSuccessorOf` đi tới; AC-9, AC-16                              |
| File chung với gói song song (messages, notification texts, AI contract, seed, openapi) | TB   | Merge cuối; rebase sau 3 gói; `pnpm openapi:export` lại            |
| Seed đỏ vì GH-4 hoặc thứ tự nhóm seed                                                   | Thấp | R49 khai thay; assert thứ tự                                       |
| FE chưa có trường                                                                       | TB   | Phát hành cùng đợt FE; chữ lỗi tự giải thích                       |
