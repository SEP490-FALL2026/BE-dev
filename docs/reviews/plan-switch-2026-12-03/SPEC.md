# SPEC 1.0 — Đổi gói của một người: Request cấp mới "thay cho gói đang giữ" + tự mở thu hồi gói cũ (plan-switch)

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:brainstorming` (chỉ phần phân tích — đọc hiện trạng trước, tách ý Owner / đề xuất của người viết, không hỏi
> tương tác), `agent-skills:spec-driven-development` (giả định → mục tiêu → ranh giới → tiêu chí đo được → câu hỏi mở), `superpowers:writing-plans` +
> `agent-skills:planning-and-task-breakdown` (cho `PLAN.md`), `superpowers:verification-before-completion` (mọi `file:line` đọc bằng `git show origin/dev:` trong lượt này;
> điều chưa chạy ghi **chưa xác minh**). Chỉ đọc tĩnh: không sửa code, không commit, không chạy test/DB.

| Mục           | Giá trị                                                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gốc code      | `origin/dev` `2e27dfe6b` (đọc bằng `git -C BE-dev-software-license-management show origin/dev:<path>`)                                                                           |
| Yêu cầu       | Owner 03/12: Request khác gói của cùng phần mềm hỏi "thay cho gói đang giữ?"; cấp xong hệ thống tự mở tác vụ thu hồi gói cũ; nghiên cứu "một email một gói" trước khi thiết kế   |
| Nghiên cứu    | `RESEARCH.md` cùng thư mục                                                                                                                                                       |
| Luật gốc      | BRD `FR-3.2`, `FR-1.12`(12), mục 3 dòng 216/223, bảng nhánh (b); `QĐ-115j`, `QĐ-90d`, `QĐ-103c` (GH-1), `QĐ-111h` (bỏ GH-3), `QĐ-116az`(1), `QĐ-110q` + R-49, `QĐ-94c`, `QĐ-64a` |
| Câu hỏi Owner | `OPEN-QUESTIONS.md` (Q-1…Q-6). SPEC viết theo **khuyến nghị**; phương án khác ghi tác động                                                                                       |

---

## 1. Bài toán và mục tiêu

### 1.1. Hiện trạng (đã kiểm trên code)

- **GH-1 so theo gói**: Request cấp mới bị chặn khi người thụ hưởng đang giữ **đúng gói đó** (`requireNotHeld`, `src/modules/requests/request-intake/access-request.service.ts:262-273`,
  đọc `getSeatsHeldInPlans(employeeId, [planId])` ở `access-request/request-facts.service.ts:415-424`) hoặc có Request mở **đúng gói đó** (`request-limits/request-limits.service.ts:140-152`).
  **Gói khác của cùng ứng dụng không bị hỏi gì** (`QĐ-116az`(1): "cùng ứng dụng khác loại seat thì cho").
- **GH-3 đã bỏ** (`QĐ-111h`) ⟹ không "mở rộng GH-3"; luật mới mang ký hiệu mới **GH-4** (tránh nhầm lịch sử).
- `QĐ-115j`/`FR-1.12`(12): đổi loại seat = Request cấp mới ở gói kia **rồi thu hồi quyền cũ** — nhưng không có gì nối thu hồi vào Request; nguồn thu hồi hiện có
  (`REVOCATION_SOURCES`, `licensing/public/licensing.types.ts:281-299`) không có nguồn "đổi gói" ⟹ IT phải tự nhớ ⟹ người dùng giữ 2 gói, trả 2 lần.
- Đã có cơ chế **gần giống** (R-49, MF-3 ân hạn điều chuyển): `access_requests.replaces_assignment_id` (migration `20261113002100_requests_replaces_assignment`,
  CHECK chỉ cho phép khi `limit_exemption = 'TRANSFER_GRACE'`, dòng 31-35) và `license_assignments.replaces_assignment_id` (`20261113002200`). Khi cấp **trên cùng thuê bao**,
  `AssignmentService.endReplacedByGrant` (`licensing/assignment/assignment.service.ts:317-370`) kết thúc quyền cũ **ngày ghi quyền mới**, **không** mở tác vụ thu hồi
  (cùng tài khoản); cấp thất bại/hủy ⟹ `giveBackReplaced` mở lại quyền cũ (`:590-611`); tiền trả lại qua `reportRightReplaced` → `SeatReleaseService.afterRightReplaced`
  (`requests/grant/seat-release.service.ts:125-176`). Ý nghĩa cột này là **"cùng phần mềm, cấp lại"**; người đọc khác dựa vào ý nghĩa đó: chuỗi `K1` năm ở lượt 01/01
  (`requests/year-start-commitments/year-start-commitments.repo.ts:465-480`), `regrantedAmong` (`assignment.service.ts:388`), chuỗi chủ sở hữu ở
  `provisioning/open-grants/open-grant-task.repo.ts:254-360`, `carriesOn: replaced !== null` (seat chạy tiếp, không lấy seat mới) và `k1TermsOfReplaced` ở
  `provisioning/tasks/provisioning-grant-writer.service.ts:70-86` và `provisioning-replacement.service.ts:88-106`.
- **`INV-02`**: một người không giữ hai quyền cá nhân chồng ngày trên **cùng một thuê bao** (hoặc cùng gói khi không có thuê bao) — exclusion constraint
  `license_assignments_personal_no_overlap` theo `COALESCE(subscription_id, plan_id)` (`prisma/migrations/20261113000600_licensing_machine_account_flag/migration.sql:31-41`).
  Thuê bao có **nhiều dòng gói** (`SubscriptionLine`, `@@unique([subscriptionId, planId])`, `prisma/models/catalog.prisma:675-706`).
  ⟹ **Suy ra (chưa chạy):** "đổi loại seat" sang **dòng khác của cùng thuê bao** theo `QĐ-115j` hiện **không cấp được** — ghi quyền mới lúc quyền cũ còn mở ⟹ 23P01 ⟹
  `AssignmentConflictError` OVERLAP. Nhãn khả năng xảy ra: **lý thuyết** (seed v5b không có thuê bao nhiều dòng của cùng ứng dụng), nhưng là đúng mô hình `QĐ-115j` dự định.
- Seed v5b có **đúng ca Owner lo**: NV-ENG4 giữ `chatgpt-plus` (R39 `COMPLETED`) và gửi `chatgpt-team` (R49 `PENDING`, sau đó đóng vì nghỉ đột ngột)
  (`src/cli/seed/fixture/shared-demo-v5/requests-extra.ts:79-89, 340-348`).

### 1.2. Kết quả nghiên cứu dùng cho thiết kế (chi tiết `RESEARCH.md`)

- Trong một workspace/tenant: hãng chỉ cho **một seat/người** (ChatGPT, Claude, Figma, Google, Zoom, gói nền M365; Slack/Jira một gói cả workspace/site) ⟹ khớp `INV-02`.
- Giữa gói **cá nhân** và gói **tổ chức** trên cùng email: ChatGPT, Claude, Adobe **cho giữ song song, tính tiền riêng**; GitHub Copilot tự hủy gói cá nhân. ⟹ Hãng không bảo vệ
  công ty khỏi trả hai lần ở ChatGPT — đúng ca Plus (K1) + Team (K2) của seed.
- `K4` dưới cùng ứng dụng là **sản phẩm khác** (Office 2024, Visio 2024 bên cạnh M365 Business Standard) ⟹ ngoài luật.

### 1.3. Mục tiêu (đo bằng §11)

- **G1 (GH-4).** Một người không **giữ** hoặc **đang xin** hai gói `K1`/`K2` của **cùng một ứng dụng** cùng lúc, trừ khi Request mới khai **thay cho** quyền đang giữ.
- **G2 (đổi gói).** Request cấp mới mang `switchFromAssignmentId` (quyền cá nhân `K1`/`K2` của chính người thụ hưởng, cùng ứng dụng, khác gói). Người duyệt thấy gói cũ.
  Cấp xong ⟹ **tự** có việc thu hồi gói cũ; Request rút/từ chối/cấp thất bại ⟹ quyền cũ **không** bị động tới.
- **G3 (đổi tại chỗ).** Nếu quyền mới được cấp trên **cùng thuê bao** với quyền cũ ⟹ quyền cũ kết thúc đúng ngày ghi quyền mới (một thao tác ở hãng — "swap"/"change seat type"),
  không mở tác vụ thu hồi, seat dòng cũ về _Trống_. Sửa luôn lỗi tiềm ẩn ở §1.1.
- **G4.** Không đổi: GH-1, GH-2 (Request đổi gói **vẫn đếm** GH-2), công thức số tiền Request cấp mới (`QĐ-111j`, `QĐ-120f`), seat-tháng theo ngày, `KPI-4`, F-1
  tháng ranh giới (chỉ áp Request tiếp tục), cơ chế R-49 hiện có (hành vi và người đọc của `replaces_assignment_id` giữ nguyên).

### 1.4. Ngoài phạm vi

- Request nhóm đổi gói cho nhiều người (Q-4: dòng của người vi phạm GH-4 bị từ chối như GH-1); Request tiếp tục **đổi** gói (vẫn chỉ cùng gói, `QĐ-94c`).
- `K3`, `K4`, `K5` và phần mềm miễn phí/nội bộ; quyền theo vai ngoài Request; seat cờ _máy_ (`is_machine_account`, R-9).
- Đổi gói **cấp thuê bao** (thêm/bớt dòng, `REDUCE`/`TOP_UP` theo hóa đơn — `QĐ-115j` phần sau) — giữ nguyên.
- Rà soát song song đã tồn tại trước gói này (không backfill, không báo cáo mới); đối soát bằng Tool/vendor export (`RESEARCH.md` §3) — tín hiệu phụ, gói sau.
- `F-24` rà soát quyền định kỳ (vẫn chỉ đặc tả `QĐ-90d`).

---

## 2. Giả định (đã kiểm trên `2e27dfe6b`)

1. Request cá nhân, phiếu nhiều mục (mỗi mục là một `access_requests` có `ticketRef`) và nháp dùng chung `submitBodySchema`
   (`requests/access-request/access-request.dto.ts:37-41`; nháp `draft/request-draft.dto.ts:15-18`; xem trước `request-submission/request-preview.dto.ts:19-22`).
2. Kết quả cấp về module requests qua `GrantRequestGateHook.reportOutcome` (`provisioning/tasks/provisioning-grant-completion.service.ts:115-145` →
   `requests/grant/access-request-grant.listener.ts:114-148`), **trong transaction hoàn tất tác vụ cấp** của licensing.
3. Mở thu hồi từ module nguồn: `LicensingApi.openRevocation(tx, actor, OpenRevocationInput)` (`licensing/public/licensing.api.ts:56-78`; input `licensing.types.ts:349-376`:
   `decision.referenceKind/referenceId`, `timing.dueOn/notBefore`, `notice.holder`). Một seat có **một** tác vụ thu hồi sống, lý do sau là dòng riêng (`QĐ-64a`,
   migration `20261024080000_licensing_revocation_tasks`). `K3` bị từ chối `TYPE_NOT_SUPPORTED` (`provisioning/revocation.policy.ts:48`).
4. Thu hồi hoàn tất ⟹ `SeatReleaseService.afterRevocation` trả tiền phần sau ngày hết (`seat-release.service.ts:51-86`); `K1` hoàn tất bằng `RENEWAL_CANCELLED` +
   `paid_through_on` (dùng tới hết kỳ đã trả). Bằng chứng hoàn tất: **bắt buộc tệp** theo gói `it-evidence-file-2026-12-03` (đang làm).
5. Request `K2` mới: số tiền tính tháng lịch từ ngày duyệt chi; cấp muộn trả lại phần trước ngày cấp (`M-10`, `seat-release.service.ts:232`). Quyền cũ trả theo ngày khi thu hồi
   ⟹ tháng ranh giới giữa gói cũ và gói mới chỉ chồng **đúng số ngày** hai seat cùng sống (chi phí thật) — **không** cần luật F-1 mới.
6. Lượt 01/01 tạo cam kết năm mới cho mọi quyền trả phí đang chạy có Request (`QĐ-109a`) — quyền cũ đang chờ thu hồi qua 01/01 vẫn có cam kết, trả lại khi thu hồi xong.
7. Integration/http chỉ chạy trên CI GitHub (memory `feedback_ci_runs_full_tests`).

---

## 3. Mô hình

### 3.1. GH-4 — một người, một gói `K1`/`K2` của một ứng dụng (khuyến nghị Q-1: **chặn**, không cờ ngoại lệ)

Khi gửi Request cấp mới gói `P` (ứng dụng `A`, kiểu `K1`/`K2`) cho người `E` (Request cá nhân, mục phiếu, dòng Request nhóm):

| Tình huống của `E` (cùng ứng dụng `A`, gói khác `P`, kiểu `K1`/`K2`)                          | Không khai thay                  | Khai `switchFromAssignmentId = X`                                                               |
| --------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Không giữ, không có Request mở                                                                | gửi được                         | `422 SWITCH_SOURCE_INVALID` `NOT_HELD`                                                          |
| Giữ đúng một quyền `X` (mở, cá nhân, không cờ máy)                                            | `409 HOLDS_OTHER_PLAN`           | gửi được                                                                                        |
| Giữ hai quyền trở lên (dữ liệu cũ)                                                            | `409 HOLDS_OTHER_PLAN` (liệt kê) | gửi được nếu `X` là một trong số đó; các quyền còn lại **không** đổi (cảnh báo trong `details`) |
| Có Request cấp mới **mở** gói khác `P'` của `A` (kể cả Request đổi gói khác)                  | `409 OTHER_PLAN_REQUEST_OPEN`    | `409 OTHER_PLAN_REQUEST_OPEN`                                                                   |
| `X` đang có Request tiếp tục chờ / tác vụ thu hồi sống / là Request đổi gói khác đang mở nhắm | —                                | `409 SWITCH_SOURCE_INVALID` `RENEWAL_OPEN` / `REVOCATION_UNDER_WAY` / `ALREADY_BEING_SWITCHED`  |

- Phạm vi "gói khác": `plans.application_id` bằng nhau, `provisioning_type ∈ {K1, K2}` ở **cả hai** gói. `K4`/`K5`/`K3` không tính, không được làm nguồn thay.
- Thứ tự kiểm: GH-1 (cùng gói) trước, GH-4 sau, GH-2 cuối (giữ thông điệp cũ cho ca cùng gói).
- Ân hạn điều chuyển (`QĐ-110q`) chỉ miễn GH-1/GH-2 cho **cùng gói**; GH-4 vẫn áp (xin gói khác trong ân hạn ⟹ phải khai thay).
- Phiếu nhiều mục: hai mục cùng ứng dụng `K1`/`K2` ⟹ mục sau bị `DUPLICATE_APPLICATION_IN_TICKET` (sửa `QĐ-116az`(1)). Request nhóm: dòng vi phạm ⟹ lý do dòng `HOLDS_OTHER_PLAN`.
- Không đổi luật cho Request đã gửi trước khi phát hành (chỉ kiểm lúc gửi/gửi lại).

**Phương án khác (Q-1):** (B) chỉ cảnh báo — preview/duyệt hiện "đang giữ gói X", không chặn; (C) chặn + cờ `allowsParallelPlans` trên ứng dụng (IT bật). Khuyến nghị A vì:
hãng không chặn ở đúng ca tốn tiền (ChatGPT/Claude/Adobe), không ca seed nào cần giữ song song, và ngoại lệ thật (sản phẩm khác) mô hình bằng **tách ứng dụng** trong danh mục
(ví dụ "Codex" là ứng dụng riêng nếu công ty mua Codex seat riêng) — không thêm trường (memory `feedback_simple_fields_over_engineered`).

### 3.2. Request đổi gói = Request cấp mới + `switchFromAssignmentId`

- **Không** thêm loại Request; `type` vẫn là cấp mới. Trường thân mới (Request cá nhân, mục phiếu, nháp): `switchFromAssignmentId?: uuid`.
- Lưu ở cột **mới** `access_requests.switch_from_assignment_id` — **không** dùng lại `replaces_assignment_id` (§1.1: người đọc hiện có hiểu cột đó là "cùng phần mềm cấp lại";
  dùng chung sẽ làm lượt 01/01 nối chuỗi `K1` năm sai gói, `carriesOn` không lấy seat mới, `k1TermsOfReplaced` chép kỳ hạn của gói cũ). CHECK: không cùng lúc có cả hai cột.
- Gửi lại sau _Trả về_: không đổi được `switchFromAssignmentId` (muốn đổi ⟹ rút và gửi lại). Kiểm lại GH-4 và tính hợp lệ của `X` lúc gửi lại.
- Kiểm hợp lệ `X` (lúc gửi, dưới khóa người thụ hưởng như GH-1): là quyền `PERSONAL` của chính người thụ hưởng; mở (`valid_until` null, không `failed_at`/`cancelled_at`);
  không cờ máy; gói của `X` cùng ứng dụng, khác gói, kiểu `K1`/`K2`; không tác vụ thu hồi sống; không Request tiếp tục đang chờ cho chuỗi của `X`; không Request mở khác
  đang `switch_from` cùng `X`.

### 3.3. Cấp xong ⟹ tự mở thu hồi gói cũ (đổi **khác thuê bao** — Plus ↔ Team, hai thuê bao khác nhau)

Trong `reportOutcome(COMPLETED)` của Request có `switch_from_assignment_id` (cùng transaction hoàn tất tác vụ cấp), module requests:

1. Tìm quyền **sống** ở đuôi chuỗi của `X` (`LicensingApi.listRightChainsOf`, theo `predecessor_id` — Request tiếp tục đã hoàn tất tạo record nối tiếp).
2. Quyền đó còn mở ⟹ `openRevocation` với `source: 'PLAN_SWITCH'`, `decision: { decidedRole: 'SYSTEM', referenceKind: 'ACCESS_REQUEST', referenceId: <requestId> }`,
   `timing: { dueOn: <ngày cấp + N ngày làm việc> }` (Q-3, khuyến nghị N = 2), `notice: { holder: true }`, actor hệ thống.
   - Seat đã có tác vụ thu hồi sống (ghost seat, nghỉ việc…) ⟹ thêm lý do vào tác vụ đó (`QĐ-64a`), không mở tác vụ mới.
   - Quyền đã hết/đã thu hồi ⟹ không mở gì; ghi Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` `{ mode: 'NOTHING_TO_REVOKE' }`.
3. Ghi Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` `{ mode: 'REVOKE_AFTER_GRANT', switchFromAssignmentId, revocationTaskId }`.
4. Tác vụ thu hồi là tác vụ thường: IT phụ trách phòng người giữ (`RevocationTaskFactory`, `revocation-open/provisioning-revocation-open.service.ts:24-90`), hoàn tất theo kiểu cấp
   của **gói cũ** — `K2` gỡ tài khoản/seat, `K1` checklist hủy gia hạn (`RENEWAL_CANCELLED`, dùng tới `paid_through_on`), bằng chứng **có tệp**.
   `PLAN_SWITCH` vào `REVOCATION_TASK_OPENED_SOURCES` (`:16-21`) ⟹ IT phụ trách được báo.
5. Không ai rút được lý do `PLAN_SWITCH` (người dùng muốn giữ gói cũ ⟹ Request cấp mới gói cũ sau khi thu hồi xong). Thu hồi thất bại ⟹ luồng thất bại hiện có.

Request rút / bị từ chối / tác vụ cấp đóng thất bại hoặc hủy ⟹ không có `COMPLETED` ⟹ không mở gì (không cần code riêng; có test).

### 3.4. Đổi **tại chỗ** (cùng thuê bao, dòng gói khác — "đổi loại seat" của `QĐ-115j`) — Q-6

Lúc ghi tác vụ cấp (`ProvisioningGrantWriter.write`), nếu thuê bao đích (`target.subscriptionId`) **bằng** thuê bao của quyền sống `X`:

- Kết thúc `X` ngày ghi (như R-49) **bằng đường riêng** `AssignmentService.endSwitchedByGrant` — vì ghi quyền mới trước khi kết thúc sẽ vỡ `INV-02`. Ghi
  `license_assignments.replaces_assignment_id = X` trên quyền mới (để `giveBackReplaced` mở lại `X` nếu cấp thất bại/hủy — `assignment.service.ts:590-611`),
  Audit `LICENSE_ASSIGNMENT.ENDED` `{ planSwitchRequestId }`.
- **Khác R-49:** `carriesOn = false` (lấy seat **mới** ở dòng gói mới; dòng cũ có seat _Trống_), dòng `MEMBERS` ghi `recordMember −1` ở dòng cũ cùng ngày, **không** gọi
  `k1TermsOfReplaced`, tiền gói cũ trả lại theo `reportRightReplaced` (cùng phần chia như thu hồi ngày đó). `regrantedAmong` phải **bỏ** cặp khác gói (khác `plan_id`) để bức tranh
  ân hạn điều chuyển không gọi nhầm là "cấp lại".
- Không mở tác vụ thu hồi; hoàn tất cấp ghi Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` `{ mode: 'IN_PLACE' }`. IT làm **một** thao tác ở hãng (swap/change seat type).
- Ghi sổ hóa đơn `REDUCE −1`/`TOP_UP +1` giữ nguyên `QĐ-115j` (khi hóa đơn hãng cho thấy).

### 3.5. Quan hệ với luồng khác

| Luồng                       | Quy tắc                                                                                                                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request tiếp tục (`QĐ-94c`) | Chuỗi của `X` có Request đổi gói **mở** ⟹ Request tiếp tục bị `409 RENEWAL_REQUEST.SWITCH_PENDING` (`details.requestId`). Ngược lại §3.2 (`RENEWAL_OPEN`). Quyền cũ có thời hạn hết trước khi cấp xong ⟹ §3.3 bước 2 "không còn gì để thu hồi". |
| `MF-2` nghỉ việc            | Request đang mở bị hệ thống đóng như hiện tại ⟹ không mở `PLAN_SWITCH`. Đã có `PLAN_SWITCH` sống ⟹ nghỉ việc thêm lý do vào cùng tác vụ.                                                                                                        |
| `MF-3` điều chuyển          | Ân hạn chỉ miễn cùng gói; khác gói ⟹ GH-4. Hai lý do (`TRANSFER`, `PLAN_SWITCH`) trên một seat ⟹ một tác vụ.                                                                                                                                    |
| `MF-5` ghost seat           | Seat cũ đã có `GHOST_SEAT` ⟹ `PLAN_SWITCH` là lý do thêm. Gợi ý ghost seat cho seat đã có tác vụ thu hồi sống: như hiện tại.                                                                                                                    |
| `F-16` / `QĐ-90d`           | Đề xuất QĐ mới: _đổi gói của một người_ **được hiện thực** dưới dạng Request cấp mới có "thay cho"; `QĐ-90d` sửa phần `F-16`, giữ `F-24` chỉ đặc tả (Q-5).                                                                                      |
| F-1 tháng ranh giới         | Không áp (Request đổi gói là Request cấp mới).                                                                                                                                                                                                  |
| AI phân tích (`DUP_HELD`)   | Không đổi; Request đổi gói vẫn có sự kiện `SAME_GROUP_HELD`. Lý do `DUP_HELD` không còn xuất hiện cho cùng ứng dụng vì GH-4 chặn (chỉ còn khác ứng dụng cùng nhóm).                                                                             |

---

## 4. Tiền

- Request đổi gói: số tiền = giá gói **mới** × số tháng (công thức hiện có). Kiểm ngân sách theo **số gộp** (Q-2 khuyến nghị) — không trừ phần gói cũ sẽ trả lại.
- Gói cũ dừng tính tiền theo ngày thu hồi (`K2`) hoặc hết kỳ đã trả (`K1`); cam kết của Request cũ trả lại phần sau ngày hết (đã có). Cam kết 01/01 của quyền cũ: như §2.6.
- Màn Người duyệt chi và trưởng phòng hiện **gói cũ + giá tháng của nó** (chỉ để đọc). Không ghi "tiết kiệm" vào KPI (không phải ghost seat).

---

## 5. API (OpenAPI + mô tả API cho FE)

| Route                                                                                    | Thay đổi                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /access-requests/preview`                                                          | Thêm `otherPlansHeld: { assignmentId, planId, planName, provisioningType, monthlyPrice: money \| null, validUntil \| expectedEndDate }[]` (cùng ứng dụng, `K1`/`K2`); `limits.refusal` thêm `HOLDS_OTHER_PLAN`, `OTHER_PLAN_REQUEST_OPEN` (cùng `openRequestId`). `canSubmit` = false khi có `otherPlansHeld` mà body chưa khai `switchFromAssignmentId`. Body preview nhận `switchFromAssignmentId` để kiểm. |
| `POST /access-requests`, nháp `INDIVIDUAL`, mục phiếu `POST /request-tickets`            | Body thêm `switchFromAssignmentId?: uuid`.                                                                                                                                                                                                                                                                                                                                                                    |
| Đọc Request (chi tiết, của tôi, hàng chờ trưởng phòng, Người duyệt chi, hàng chờ IT cấp) | Thêm `planSwitch: { fromAssignmentId, fromPlan: { id, name }, fromProvisioningType, fromMonthlyPrice: money \| null, outcome: null \| 'REVOKE_AFTER_GRANT' \| 'IN_PLACE' \| 'NOTHING_TO_REVOKE', revocationTaskId: uuid \| null } \| null`                                                                                                                                                                    |
| Tác vụ thu hồi (danh sách/chi tiết IT)                                                   | `source` thêm `PLAN_SWITCH`; tham chiếu `ACCESS_REQUEST` + `requestId` (đã có dạng tham chiếu)                                                                                                                                                                                                                                                                                                                |
| `POST /access-requests/renewals`                                                         | Lỗi mới `RENEWAL_REQUEST.SWITCH_PENDING`                                                                                                                                                                                                                                                                                                                                                                      |
| Request nhóm                                                                             | Lý do dòng mới `HOLDS_OTHER_PLAN`                                                                                                                                                                                                                                                                                                                                                                             |

### 5.1. Mã lỗi

| Mã                                          | HTTP                    | Khi                                                             | `details`                                                                                                                                                              |
| ------------------------------------------- | ----------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACCESS_REQUEST.HOLDS_OTHER_PLAN`           | 409                     | GH-4: giữ gói khác `K1`/`K2` của cùng ứng dụng, không khai thay | `held: [{ assignmentId, planId, planName }]`                                                                                                                           |
| `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`    | 409                     | GH-4: có Request mở gói khác cùng ứng dụng                      | `requestId`, `planId`                                                                                                                                                  |
| `ACCESS_REQUEST.SWITCH_SOURCE_INVALID`      | 422/409                 | `X` không hợp lệ (§3.2)                                         | `reason ∈ NOT_HELD \| NOT_SAME_APPLICATION \| SAME_PLAN \| TYPE_NOT_SWITCHABLE \| REVOCATION_UNDER_WAY \| RENEWAL_OPEN \| ALREADY_BEING_SWITCHED` (409 cho 3 cái cuối) |
| `RENEWAL_REQUEST.SWITCH_PENDING`            | 409                     | Request tiếp tục cho chuỗi đang có Request đổi gói mở           | `requestId`                                                                                                                                                            |
| Mục phiếu `DUPLICATE_APPLICATION_IN_TICKET` | 422 (lỗi phiếu hiện có) | Hai mục `K1`/`K2` cùng ứng dụng                                 | `position`, `duplicateOfPosition`                                                                                                                                      |

Thông báo `vi`/`en` ở `src/app/messages/requests-need.messages.ts` (cạnh `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS`, dòng 13-15).

---

## 6. Migration (expand-only, chạy hai lần an toàn)

1. `2026121x000100_requests_plan_switch`: `access_requests.switch_from_assignment_id UUID NULL` FK → `license_assignments(id)` `ON DELETE RESTRICT`; index;
   CHECK `num_nonnulls(replaces_assignment_id, switch_from_assignment_id) <= 1`; CHECK `switch_from_assignment_id IS NULL OR "type" = 'GRANT'` (enum `AccessRequestType`,
   `prisma/models/requests.prisma:9-17`; `SERVICE_ACCOUNT`, `RENEWAL`, nhóm không được mang).
2. `2026121x000200_licensing_revocation_source_plan_switch`: `ALTER TYPE "RevocationSource" ADD VALUE IF NOT EXISTS 'PLAN_SWITCH'` (**migration riêng**: giá trị enum mới không
   dùng được trong cùng transaction thêm nó). Thêm vào `REVOCATION_SOURCES`.
3. Không đổi `license_assignments` (cột `replaces_assignment_id` đã có, CHECK `source = 'REQUEST'` đã đúng cho đổi tại chỗ). Ngày thư mục: sau migration mới nhất của nhánh lúc code
   (hiện `20261216000000_w8_invoice_reconciliation_snapshot`).

## 7. Thông báo, Audit

- Thông báo: (1) IT phụ trách — "Tác vụ thu hồi mới: đổi gói" (qua `REVOCATION_TASK_OPENED_SOURCES`); (2) người giữ — `notice.holder`: "Gói _X_ sẽ được thu hồi vì bạn đã được cấp
  gói _Y_" (nội dung theo bộ chữ của `notify-clarity-2026-12-02` nếu đã gộp). Không thông báo mới cho Người duyệt chi.
- Audit: `ACCESS_REQUEST.SUBMITTED` chi tiết thêm `switchFromAssignmentId`; mới `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` `{ mode, switchFromAssignmentId, revocationTaskId|null }`;
  đổi tại chỗ: `LICENSE_ASSIGNMENT.ENDED` `{ validUntil, planSwitchRequestId }`; thất bại sau đổi tại chỗ: `LICENSE_ASSIGNMENT.END_REVERSED` (đã có).

## 8. Seed v5b

- `DemoRequestScenario` thêm `switchFrom?: <key Request đã cấp>` (fixture → bước gửi truyền `switchFromAssignmentId` của quyền do Request đó tạo).
- **R49** (NV-ENG4, `chatgpt-team`) khai `switchFrom: 'R39'` — nếu không, GH-4 làm seed đỏ. Vẫn đóng do nghỉ đột ngột ⟹ minh họa "đóng ⟹ không thu hồi".
- Thêm **một** kịch bản hoàn tất: một người đang giữ `chatgpt-plus` đã cấp, Request `chatgpt-team` khai thay, đi tới `COMPLETED` ⟹ còn một tác vụ thu hồi `PLAN_SWITCH` (`K1`
  checklist) chưa làm trên màn IT. Người code chọn nhân sự không dính MF-2/MF-3 của seed và kiểm số seat của thuê bao Team (`monthly('chatgpt', 'chatgpt-team', …, 2)` — cấp
  `PURCHASE` nếu hết). Cập nhật `shared-demo-v5-requests.spec.ts` và README fixture.
- Kiểm toàn seed: không Request nào khác vi phạm GH-4 (đã soát: chỉ ChatGPT có 2 gói `K1`/`K2`; M365 chỉ một gói `K2`).

## 9. Tác động FE và mô tả API

- Form "Xin phần mềm": preview có `otherPlansHeld` ⟹ hiện "Bạn đang giữ gói _X_ của _A_. Gói mới sẽ **thay cho** gói này (gói cũ thu hồi sau khi cấp)". Một quyền ⟹ chọn sẵn, người
  dùng xác nhận; nhiều quyền (dữ liệu cũ) ⟹ chọn một. Không có lựa chọn "giữ cả hai" (Q-1 A).
- Chi tiết Request / hàng chờ trưởng phòng / Người duyệt chi / IT cấp: khối "Thay cho gói _X_ (giá …/tháng)"; IT thấy "Cấp xong hệ thống mở thu hồi gói cũ" hoặc "Đổi tại chỗ".
- Màn tác vụ thu hồi: nhãn nguồn "Đổi gói", liên kết Request.
- Mô tả API FE (`docs/api` sinh từ OpenAPI theo quy trình hiện có) + ví dụ lỗi mới; `/api-contract-sync` cho FE.

## 10. Tài liệu / QĐ mới (đề xuất, số do Docs cấp — `QĐ-121` đã có người dùng trong các SPEC 03/12)

- **QĐ mới — Đổi gói của một người:** (1) GH-4 như §3.1; (2) Request cấp mới có "thay cho" như §3.2–3.4; (3) sửa `QĐ-115j` (thu hồi quyền cũ **do hệ thống mở**),
  `QĐ-116az`(1) (cùng ứng dụng `K1`/`K2` trong một phiếu là trùng), `QĐ-103c` (thêm GH-4), `QĐ-90d` (phần `F-16` hiện thực; `F-24` giữ); BRD `FR-3.2` (bỏ "đổi gói chỉ đặc tả",
  thêm trường "thay cho"), `FR-1.12`(12), mục 3 dòng 216/223, mục (5) dòng 779; `US-05-16` từ `DEFERRED` ⟹ `BASELINED` (AC mới theo §11); `REVOCATION_SOURCES` trong ERD/Glossary.
- Đồng bộ qua `docs-sync-check` sau khi Owner chốt.

---

## 11. Tiêu chí chấp nhận (đo được)

| #     | Given / When / Then                                                                                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1  | E giữ `chatgpt-plus`; gửi `chatgpt-team` không khai ⟹ 409 `ACCESS_REQUEST.HOLDS_OTHER_PLAN`, `details.held[0].assignmentId` = quyền Plus; không có hàng `access_requests` mới.                                                                                    |
| AC-2  | Như AC-1 nhưng khai `switchFromAssignmentId` = quyền Plus ⟹ 201; `planSwitch.fromPlan.name = 'Plus'`; GH-2 tăng 1.                                                                                                                                                |
| AC-3  | E có Request `chatgpt-team` mở; gửi `chatgpt-plus` (khai hay không) ⟹ 409 `OTHER_PLAN_REQUEST_OPEN` `details.requestId` đúng.                                                                                                                                     |
| AC-4  | E giữ `m365-business-standard` (K2), gửi `m365-visio-2024` (K4) ⟹ không dính GH-4.                                                                                                                                                                                |
| AC-5  | Khai `X` là quyền của người khác / gói khác ứng dụng / cùng gói / `K4` ⟹ `SWITCH_SOURCE_INVALID` với `reason` tương ứng.                                                                                                                                          |
| AC-6  | Request AC-2 duyệt, IT cấp và hoàn tất ⟹ đúng **một** tác vụ `REVOKE` `source = PLAN_SWITCH` trên quyền Plus, `due_on` = ngày cấp + 2 ngày làm việc, IT phụ trách được báo, người giữ được báo; Audit `PLAN_SWITCH_APPLIED` `REVOKE_AFTER_GRANT`.                 |
| AC-7  | Request AC-2 rút / bị từ chối / tác vụ cấp đóng thất bại ⟹ quyền Plus mở, không tác vụ thu hồi.                                                                                                                                                                   |
| AC-8  | Quyền Plus đã có `GHOST_SEAT` sống ⟹ hoàn tất cấp thêm lý do `PLAN_SWITCH` vào cùng tác vụ (vẫn một tác vụ sống).                                                                                                                                                 |
| AC-9  | Quyền cũ có thời hạn đã hết trước khi cấp xong ⟹ không tác vụ; Audit `NOTHING_TO_REVOKE`.                                                                                                                                                                         |
| AC-10 | Có Request đổi gói mở cho chuỗi X ⟹ Request tiếp tục X bị 409 `RENEWAL_REQUEST.SWITCH_PENDING`; có Request tiếp tục chờ ⟹ đổi gói bị `RENEWAL_OPEN`.                                                                                                              |
| AC-11 | Thuê bao S có dòng A1, A2 (cùng ứng dụng, K2); E giữ A1 trên S; Request A2 khai thay; IT cấp trên S ⟹ ghi tác vụ cấp **không** vỡ `INV-02`; quyền A1 `valid_until` = ngày ghi; seat A1 về Trống; không tác vụ thu hồi; cấp thất bại ⟹ A1 mở lại (`END_REVERSED`). |
| AC-12 | Phiếu hai mục `chatgpt-team` + `chatgpt-plus` ⟹ mục 2 `DUPLICATE_APPLICATION_IN_TICKET`. Request nhóm có E (giữ Plus) gói Team ⟹ dòng E `HOLDS_OTHER_PLAN`.                                                                                                       |
| AC-13 | R-49 không đổi: test hiện có của MF-3 ân hạn (cấp lại cùng gói) xanh nguyên; lượt 01/01 không nối chuỗi `K1` năm qua `switch_from_assignment_id`.                                                                                                                 |
| AC-14 | Hoàn tất tác vụ `PLAN_SWITCH` `K1` ⟹ `RENEWAL_CANCELLED`, cam kết của Request Plus trả lại phần sau `paid_through_on` (số theo `afterRevocation` hiện có).                                                                                                        |
| AC-15 | Seed v5b chạy xanh; R49 có `planSwitch`; có một tác vụ `PLAN_SWITCH` mở trên màn IT.                                                                                                                                                                              |

## 12. Ranh giới

- **Luôn:** mỗi luật mới có spec assert `error.code`/số; refactor giữ kiểm tra cũ; spec cạnh file; thứ tự khóa theo `docs/rules/database-business.md` (employee → revocation task →
  request → subscription → line → plan → assignment); OpenAPI + mô tả API cập nhật cùng PR.
- **Hỏi trước:** mọi thay đổi nghiệp vụ ngoài SPEC; đổi ý nghĩa `replaces_assignment_id`; bỏ/sửa test R-49; thêm tham số vận hành.
- **Không:** push `dev`/`main`; xóa test cũ; backfill dữ liệu song song cũ; chặn Request đã gửi trước phát hành.

## 13. Rủi ro

| Rủi ro                                                                                       | Mức  | Giảm                                                                                               |
| -------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------- |
| Mở thu hồi trong transaction hoàn tất cấp khóa thêm thuê bao/quyền cũ ⟹ thứ tự khóa/deadlock | TB   | Khóa theo thứ tự chuẩn; integration hai giao dịch song song (cấp xong + MF-5 mở thu hồi cùng seat) |
| Đổi tại chỗ đụng người đọc R-49 (`regrantedAmong`, chuỗi chủ sở hữu, `carriesOn`)            | Cao  | Đường riêng `endSwitchedByGrant`; lọc khác `plan_id`; test AC-11 + AC-13                           |
| Dòng `MEMBERS` (Figma) không ghi −1 ở dòng cũ khi đổi tại chỗ                                | TB   | Bước riêng trong T6, assert sổ dòng                                                                |
| Seed đỏ vì GH-4                                                                              | Thấp | T8 chạy seed spec; R49 khai thay                                                                   |
| FE chưa có trường ⟹ người dùng bị 409 không hiểu                                             | TB   | Phát hành BE+FE cùng đợt; thông báo lỗi nói rõ "chọn thay cho gói đang giữ"                        |
