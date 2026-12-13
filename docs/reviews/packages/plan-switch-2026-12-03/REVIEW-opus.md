# REVIEW (Opus, độc lập, 1 lượt) — plan-switch SPEC 1.0 / PLAN 1.0 / RESEARCH / OPEN-QUESTIONS

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, ưu tiên đúng/sai trước), `agent-skills:spec-driven-development` (tiêu chí đo được,
> giả định, ranh giới, câu hỏi mở), `superpowers:verification-before-completion` (mọi `file:line` dưới đây đọc bằng `git show origin/dev:<path>` trong lượt này; điều chưa chạy ghi
> **chưa xác minh**). Không subagent. Chỉ đọc tĩnh: không sửa SPEC/PLAN/code, không chạy test/DB.
>
> **Gốc code:** `origin/dev` = `2eea160c7` (SPEC ghi `2e27dfe6b`; khác 1 commit #132 thuế — đụng `access-request.dto.ts` nhưng `submitBodySchema` vẫn ở `:37-41`; không đụng file
> licensing/seed mà SPEC dựa vào).

## 0. Kết luận

**Request changes — chưa code được.** Hướng chính đúng (luật GH-4 ở Request, cột mới `switch_from_assignment_id`, mở thu hồi `PLAN_SWITCH` khi cấp xong, enum ở migration riêng).
Có **3 lỗi mức Cao** phải sửa trong SPEC trước khi Owner chốt: (H-1) tìm "đuôi sống" của `X` bằng API chỉ đi **lùi**; (H-2) GH-4 + `REVOCATION_UNDER_WAY` khóa chết người có seat
đang bị thu hồi; (H-3) đổi tại chỗ thất bại ⟹ mở lại `X` vỡ trigger sức chứa / sổ `MEMBERS`, tiền không giữ lại. Khuyến nghị **Q-6 = hoãn đổi tại chỗ** (T6') trong đợt này.

| Mức        | Số  | Mã            |
| ---------- | --- | ------------- |
| Cao        | 3   | H-1, H-2, H-3 |
| Trung bình | 6   | M-1 … M-6     |
| Thấp       | 6   | L-1 … L-6     |

---

## 1. Spot-check `file:line` và hai khẳng định bắt buộc

### 1.1. `INV-02` chặn đổi seat **cùng thuê bao** (23P01) — **XÁC NHẬN có thật** (suy từ code, chưa chạy DB)

Chuỗi kích hoạt (hiện tại, khi thuê bao có ≥ 2 dòng gói `K2` của cùng ứng dụng — `QĐ-115j` dạy IT thêm dòng):

1. Ràng buộc: `prisma/migrations/20261113000600_licensing_machine_account_flag/migration.sql:34-41` — `EXCLUDE USING gist (COALESCE(subscription_id, plan_id) WITH =, employee_id WITH =,
daterange(valid_from, valid_until,'[)') WITH &&) WHERE kind='PERSONAL' AND NOT is_machine_account`. Không có migration sau sửa lại (`git grep personal_no_overlap prisma/migrations`).
2. Submit: GH-1 chỉ so **đúng gói** (`access-request.service.ts:265-273`, `request-facts.service.ts:415-424` gọi `getSeatsHeldInPlans(employeeId,[planId])`) ⟹ gói khác lọt.
3. Ghi cấp: `provisioning-grant-writer.service.ts:70-77` `endReplacedRight` trả `null` khi request không có `replacesAssignmentId` (`provisioning-replacement.service.ts:47`) ⟹
   `createGrantAssignment` (`:151-161`) chèn quyền mới `effectiveFrom = today` trong lúc `X.valid_until IS NULL` trên **cùng** `subscription_id` ⟹ 23P01 ⟹
   `toAssignmentFailure` ⟹ `AssignmentConflictError('OVERLAP')` (`assignment-conflicts.repo.ts:15-18`).
4. `K1` không có thuê bao (`provisioning-grant-writer.service.ts:242` `if (plan.provisioningType === 'K1') return undefined`) ⟹ khóa INV-02 của `K1` là `plan_id` ⟹ Plus (K1) ↔ Team (K2)
   **không** đụng INV-02 (đúng như SPEC §3.3). Đổi tại chỗ chỉ xảy ra `K2 ↔ K2` cùng thuê bao.

Nhãn: **hiện tại** cho mô hình `QĐ-115j` (IT thêm dòng qua UI), **lý thuyết** cho seed v5b (không thuê bao nhiều dòng cùng ứng dụng). SPEC §1.1 ghi đúng.

Ghi chú quan trọng SPEC bỏ sót: `replacedByGrant` của R-49 **đã** so theo **thuê bao** cho `K2`, không theo gói (`assignment/assignment.policy.ts:99-102`:
`sameSource = K1 ? planId === … : COALESCE(subscriptionId, planId) === …`). Nghĩa là cơ chế kết thúc-quyền-cũ-lúc-ghi của R-49 vốn chạy được cho "khác dòng cùng thuê bao"; chỉ thiếu đường
vào (không có `replacesAssignmentId`) và các phụ phẩm sai (`carriesOn`, lý do tiền) — xem M-4.

### 1.2. Không dùng lại được `access_requests.replaces_assignment_id` — **XÁC NHẬN**

- CHECK `access_requests_replaces_assignment_check` (`20261113002100_requests_replaces_assignment/migration.sql:31-35`): cột chỉ có khi `limit_exemption = 'TRANSFER_GRACE'` ⟹ dùng cho đổi gói
  phải nới CHECK và gán ngoại lệ sai nghĩa (GH-2 không đếm).
- Người đọc ý nghĩa "cấp lại cùng nguồn": `year-start-commitments.repo.ts:465-480` (nối chuỗi `K1` năm); `grant.policy.ts:33,58` ⟹ `GrantRequestAnswer.replacesAssignmentId` ⟹
  `provisioning-grant-writer.service.ts:174-177` (khóa thu hồi), `:83,103` (`carriesOn` — không lấy seat mới), `k1GrantFields(…replaced…)` `:144-150` (chép kỳ hạn K1);
  `provisioning-grant.policy.ts:45-51` (`claimMatchesAnswer`). ⟹ Kết luận SPEC §3.2 có căn cứ.

### 1.3. Spot-check khác

| SPEC                                                                           | Thực tế `origin/dev`                                                                                                                                       | Đánh giá                                                                         |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `requireNotHeld` `:262-273`                                                    | `:260-273`                                                                                                                                                 | đúng                                                                             |
| `request-facts.service.ts:415-424`                                             | đúng                                                                                                                                                       | đúng                                                                             |
| `request-limits.service.ts:140-152`                                            | `requireForOne` `:142-152`                                                                                                                                 | đúng                                                                             |
| `endReplacedByGrant` `:317-370`                                                | JSDoc `:322`, hàm `:330-370`                                                                                                                               | lệch nhỏ                                                                         |
| `giveBackReplaced` `:590-611`                                                  | đúng                                                                                                                                                       | đúng                                                                             |
| `regrantedAmong` `:388`                                                        | đúng                                                                                                                                                       | đúng                                                                             |
| `k1TermsOfReplaced` ở `provisioning-grant-writer.service.ts:70-86`             | `:70-86` là `endReplacedRight`/`reserveSeat`; `k1TermsOfReplaced` ở `provisioning-replacement.service.ts:89-105`, gọi qua `k1GrantFields` (writer `:368+`) | lệch, sửa trỏ                                                                    |
| `seat-release.service.ts:51-86`, `:125-176`, `:232`                            | đúng                                                                                                                                                       | đúng                                                                             |
| `REVOCATION_SOURCES` `licensing.types.ts:281-299`                              | `:281-297`                                                                                                                                                 | đúng; **chỉ một** nơi liệt kê nguồn trong `src` (`git grep "'TRANSFER_REVIEW'"`) |
| `REVOCATION_TASK_OPENED_SOURCES` `:16-21`                                      | `provisioning-revocation-open.service.ts:17-21`                                                                                                            | đúng                                                                             |
| `revocation.policy.ts:48` K3                                                   | đúng                                                                                                                                                       | đúng                                                                             |
| `catalog.prisma:675-706` SubscriptionLine `@@unique([subscriptionId, planId])` | `:675-703`                                                                                                                                                 | đúng                                                                             |
| seed `requests-extra.ts:79-89, 340-348`                                        | đúng (R39 ENG4 `chatgpt-plus` COMPLETED; R49 ENG4 `chatgpt-team` PENDING)                                                                                  | đúng                                                                             |
| "chỉ ChatGPT có 2 gói K1/K2"                                                   | `catalog.ts:46-53`; baseline Team chỉ `NV-ITA1` (`seats.ts:34`); Plus: R25 ENG2, R39 ENG4, R51 ENG6; Team: R23 DES2, R19 FIN2, D01 ENG1                    | đúng — không ai khác dính GH-4                                                   |

---

## 2. Findings

### H-1 (Cao) — "Đuôi sống của `X`" tìm bằng API chỉ đi **lùi** ⟹ lọt trả tiền hai lần

- **SPEC §3.3 bước 1**, PLAN T5 (Interfaces — Consumes `listRightChainsOf`).
- Code: `LicensingApi.listRightChainsOf` (`licensing.api.ts:102-104`) ⟹ `RevocationViewService.rightChainsOf` (`revocation-view.service.ts:148-166`) ⟹
  `AssignmentChainRepo.chainOf` (`assignment-chain.repo.ts:70-80`): CTE `JOIN chain c ON a.id = c.predecessor_id` — trả **X và các bản ghi X nối tiếp từ đó (tổ tiên)**, không bao giờ trả
  bản ghi **sau** X.
- Đường kích hoạt (hiện tại): Team (K2, có thuê bao) → Plus. Request đổi gói đang chờ duyệt/IT thì thuê bao Team tới kỳ gia hạn ⟹ `carryToNextPeriod`/"carries these seats of a
  subscription to its next period … and ends them that day" (`assignment.service.ts:317, 445`) tạo bản ghi `RENEWAL_CARRY` mới (`licensing.prisma:10-11`), `X.valid_until` = ngày đầu kỳ.
  Cấp Plus xong ⟹ `openRevocation(X)` ⟹ `assertRevocable` `AssignmentNotOpenError` (`revocation.service.ts:75-79`) ⟹ theo SPEC ghi `NOTHING_TO_REVOKE` ⟹ **seat Team kỳ mới vẫn chạy, không
  ai thu hồi**. Đây đúng loại lỗi im lặng gói này muốn diệt. (Request tiếp tục thì SPEC đã chặn `RENEWAL_OPEN`/`SWITCH_PENDING`, nhưng `RENEWAL_CARRY` không qua Request.)
- Thêm: chuỗi đi tới có thể sang **người khác** (`HANDOVER`, `licensing.prisma:8`) — phải dừng khi `employee_id` khác.
- **Sửa:** SPEC thêm API mới `LicensingApi.liveSuccessorOf(tx, assignmentId, employeeId): Promise<string | null>` (CTE đi **tới** theo `predecessor_id = c.id`, cùng `employee_id`,
  `kind='PERSONAL'`, không failed/cancelled, lấy bản ghi mở); T5 dùng nó; AC mới "Team được `RENEWAL_CARRY` giữa lúc gửi và lúc cấp ⟹ tác vụ thu hồi trên bản ghi kỳ mới". Đồng thời
  §3.2 nên kiểm `X` "đã cấp xong" (`granted_on IS NOT NULL`) — đổi từ một quyền mà tác vụ cấp của nó chưa xong là vô nghĩa (Thấp, tự quyết).

### H-2 (Cao) — GH-4 + `REVOCATION_UNDER_WAY` khóa chết người có seat đang bị thu hồi; mâu thuẫn §3.3 / AC-8

- **SPEC §3.1 dòng bảng cuối, §3.2 ("không tác vụ thu hồi sống"), §3.3 bước 2 gạch đầu, AC-8**; PLAN T1 (`revocationUnderWay ⟹ REVOCATION_UNDER_WAY`).
- Đường kích hoạt (hiện tại): `X` (Plus) có tác vụ thu hồi sống — `GHOST_SEAT` trong ân hạn `notBefore` (MF-5, `licensing.types.ts:358-363`), `TIME_LIMITED_EXPIRY`,
  `SUBSCRIPTION_REDUCTION`, `POST_SETUP_REVIEW`… Người đó xin Team: **không khai** ⟹ `409 HOLDS_OTHER_PLAN`; **khai** ⟹ `409 REVOCATION_UNDER_WAY` ⟹ không có cách nào xin gói mới
  cho tới khi IT làm xong tác vụ (ân hạn ghost seat có thể nhiều ngày). AC-8 chỉ xảy ra khi ghost mở **sau** lúc gửi — tức SPEC đã thiết kế "thêm lý do vào tác vụ sống" nhưng lại cấm ở cửa vào.
- **Sửa (đề xuất, cần Owner xác nhận trong Q-1):** bỏ `REVOCATION_UNDER_WAY` khỏi lý do từ chối; `X` có tác vụ thu hồi sống **vẫn là nguồn thay hợp lệ**, cấp xong thì thêm lý do
  `PLAN_SWITCH` (đã có cơ chế `QĐ-64a`). Phương án khác: quyền có tác vụ thu hồi sống **không tính** là "đang giữ" cho GH-4 (đằng nào cũng bị thu hồi). Giữ `RENEWAL_OPEN`,
  `ALREADY_BEING_SWITCHED`.

### H-3 (Cao, chỉ khi Q-6 = làm ngay) — Đổi tại chỗ thất bại/hủy: mở lại `X` vỡ trigger sức chứa; sổ `MEMBERS` và tiền không hoàn

- **SPEC §3.4, AC-11 ý cuối**; PLAN T6b, Review Focus 4.
- Code: mở lại = `reopenReplacedBy` `UPDATE … SET valid_until = NULL` (`assignment.repo.ts:248-257`). Trigger `license_assignment_check_capacity` chạy **cả khi UPDATE** làm `valid_until`
  về `NULL` (`20261020190100_licensing_assignments/migration.sql:232-239` (`license_assignments_capacity_on_extend`); thân hàm hiện hành `20261203000200_w3_license_lots/migration.sql:321-410`, đếm theo `subscription_lines`
  và sổ `MEMBERS`).
- Đường kích hoạt: (a) dòng `FIXED`: đổi tại chỗ làm seat dòng A1 _Trống_ ⟹ IT cấp seat đó cho người khác ⟹ tác vụ đổi của E thất bại ⟹ mở lại `X` ⟹ 23514 `SEAT_CAPACITY`
  ngay trong transaction đóng thất bại/hủy (`assignment.service.ts:416-443`) ⟹ **IT không đóng được tác vụ, Request kẹt `EXECUTING`/`AWAITING_IT_CLOSE`**. (b) dòng `MEMBERS`: SPEC ghi
  `recordMember(A1, −1)` lúc ghi, không ghi đảo khi thất bại ⟹ mở lại luôn vượt sổ ⟹ cùng lỗi, **không cần ai khác**. R-49 không gặp vì quyền mới cùng dòng (`carriesOn`).
- Tiền: `giveBackReplaced` (`assignment.service.ts:590-611`) chỉ mở lại quyền và ghi `END_REVERSED`; tiền đã trả về qua `afterRightReplaced` (`seat-release.service.ts:131-176`) **không**
  được giữ lại ⟹ phòng chạy seat cũ không có cam kết. PLAN T6b để "nếu không giữ lại ⟹ dừng báo Owner" — câu trả lời đã biết ngay bây giờ: **không giữ lại**.
- **Sửa:** khuyến nghị **Q-6 = hoãn** (T6': lỗi rõ `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` thay 23P01 — ngắn, an toàn, seed không đụng). Nếu Owner vẫn chọn làm ngay, SPEC phải thêm:
  ghi `−1` sổ `MEMBERS` và trả tiền gói cũ **lúc hoàn tất cấp**, không lúc ghi; đường mở lại kiểm sức chứa và khi hết chỗ thì không mở lại mà mở tác vụ cho IT (luật nghiệp vụ mới ⟹ câu hỏi Owner);
  AC cho cả ca (a) và (b).

### M-1 (TB) — Thứ tự khóa trong `reportOutcome` ngược chuẩn ⟹ deadlock với MF-2

- **SPEC §3.3, §13 rủi ro 1**; PLAN T5, Review Focus 3.
- Code: `reportOutcome` khóa Request trước (`access-request-grant.listener.ts:121` `lockById`), rồi SPEC gọi `openRevocation` ⟹ `lockLiveRevocation(X)` + khóa `X`
  (`revocation.service.ts:62-64`). Chuẩn: employee → revocation task → request → … (`provisioning-grant-writer.service.ts:31-35`). MF-2 nghỉ việc mở thu hồi trên `X` (khóa tác vụ thu hồi)
  rồi đóng Request đang `EXECUTING` (khóa Request) ⟹ vòng chờ ⟹ 40P01. Ca seed ENG4 (nghỉ đột ngột khi R49 đang mở) đúng hình này nếu R49 tới `EXECUTING`.
- PLAN chỉ test song song với `GHOST_SEAT` (không khóa Request) ⟹ không bắt được vòng này.
- **Sửa:** licensing khóa `employee FOR SHARE` + `lockLiveRevocation(X)` **trước** khi gọi `reportOutcome` (T6b đã thêm `switchFromAssignmentId` vào `GrantRequestAnswer` — dùng lại cho task
  hoàn tất), hoặc mở `PLAN_SWITCH` sau commit bằng job idempotent (nguồn + `referenceId`, `revocation.service.ts:65-66` đã chống trùng). Test integration: hoàn tất cấp ∥ ghi nghỉ việc
  của chính người đó. Thêm **chính sách lỗi**: `openRevocation` còn ném `EmployeeNotStartedError`, `SeatTargetNotFoundError`, `RevocationRefusedError` (`licensing.api.ts:61-64`,
  `provisioning-revocation-open.service.ts:49-57`) — SPEC chỉ nói nuốt `AssignmentNotOpenError`; phải ghi rõ cái nào nuốt (ghi Audit), cái nào làm hỏng hoàn tất cấp.

### M-2 (TB) — Tiền `K1`: "chỉ chồng đúng số ngày" sai; thiếu câu Owner

- **SPEC §2.5, §4, AC-14**; OPEN-QUESTIONS.
- Code: `afterRevocation` với `K1` 12 tháng trả **0** cho mọi năm ≤ năm của `paid_through_on` (`seat-release.service.ts:71-79`); `K1` tháng dùng tới hết kỳ đã trả. ⟹ Plus năm → Team giữa kỳ:
  công ty trả Plus tới hết năm **và** Team từ ngày cấp. Với Plus tháng: chồng tới hết tháng đã trả, không phải "đúng số ngày hai seat sống".
- RESEARCH R02 (CT): gộp workspace cá nhân vào Business ⟹ Plus **tự hủy, hoàn phần chưa dùng** — hệ thống không có kết quả hoàn tất `K1` nào ghi "hãng hoàn tiền" (`RevocationCompletion`,
  `licensing.types.ts:302-303`).
- **Sửa:** sửa §2.5 cho đúng; thêm **Q-7** (xem §4). AC-14 ghi số kỳ vọng cho cả K1 tháng và K1 năm.

### M-3 (TB) — `replaces_assignment_id` của `license_assignments` vẫn bị dùng lại ở đổi tại chỗ — SPEC không liệt kê người đọc

- **SPEC §3.4, §6.3, PLAN Global Constraints dòng "Không đổi người đọc… ngoài `regrantedAmong`"**.
- SPEC bác dùng lại cột của `access_requests` vì người đọc hiểu "cấp lại", nhưng lại ghi `license_assignments.replaces_assignment_id = X` cho đổi tại chỗ. Người đọc cột này:
  `assignment-chain.repo.ts:82-91` (`k1RootOf`), `open-grant-task.repo.ts:254-288, 340-361, 419-423` (chuỗi `K1` năm), `assignment.repo.ts:248-289` (`reopenReplacedBy`, `replacedAmong`,
  `waitingReplacementsOf` ⟹ `listWaitingRegrants` chặn đóng điều chuyển, `licensing.api.ts:114-120`). Các người đọc `K1` vô hại vì đổi tại chỗ chỉ `K2` (§1.1 điểm 4) — nhưng SPEC phải nói vậy và
  quyết rõ cho `waitingReplacementsOf`.
- Tiền: `afterRightReplaced` ghi lý do `TRANSFER_EFFECTIVE`, tham chiếu `regrant` (`seat-release.service.ts:159-161`) ⟹ sổ ngân sách ghi đổi gói như "điều chuyển". **Sửa:** tham số lý do/tham
  chiếu `PLAN_SWITCH` (hoặc hàm riêng) nếu Q-6 làm ngay.

### M-4 (TB) — Consider: đường riêng `endSwitchedByGrant` lặp gần như `endReplacedByGrant`

- `replacedByGrant` đã đúng điều kiện "cùng thuê bao" cho `K2` (§1.1). `endSwitchedByGrant` (PLAN T6a) là near-duplicate; khác biệt thật nằm ở **writer** (`carriesOn`, `k1GrantFields`,
  ghi sổ, lý do tiền). Đề xuất: giữ `endReplacedByGrant` + thêm cờ `mode: 'REGRANT' | 'SWITCH'` ở writer/Audit, thay vì hàm licensing thứ hai. Chỉ áp nếu Q-6 làm ngay.

### M-5 (TB) — Quyền theo vai (`QĐ-104g`, `QĐ-117a`) không phân biệt được ⟹ GH-4 có thể ép "thay cho" một quyền theo vai

- `AssignmentSource` không có giá trị "vai" (`licensing.prisma:6-14`); chính sách hiện ghi "quyền theo vai của Super Admin và Người duyệt chi do IT ghi trực tiếp"
  (`policies/initial/pol-gen.types.ts:28`). Người duyệt chi giữ Team theo vai xin Plus ⟹ GH-4 bắt khai thay ⟹ `PLAN_SWITCH` thu hồi quyền theo vai trong khi vai còn hiệu lực.
  `pageHeldOfPlans` (`assignment.repo.ts:378-393`) cũng **không** lọc cờ máy — GH-4 phải tự lọc (SPEC §3.2 có ghi, PLAN T3a nên assert).
- Nhãn: **hiện tại** (quyền theo vai ghi trực tiếp đã có trong chính sách), ít gặp. **Sửa:** thêm **Q-9** (xem §4).

### M-6 (TB) — Thông báo người giữ có nội dung theo nguồn nhưng PLAN không có task; đụng file của invoice-one-touch

- **SPEC §7** muốn chữ "Gói X sẽ thu hồi vì bạn đã được cấp gói Y"; `notice.holder` hiện là thông báo chung. Cần sửa bảng chữ thông báo (`notifications/public/notifications.types.ts`,
  `inbox/notification-text/notification-texts-licensing.types.ts`) — **cùng file** invoice-one-touch B12 sửa (`invoice-one-touch PLAN B12`). **Sửa:** thêm bước vào T5 hoặc T8, ghi thứ tự rebase.

### L-1 (Thấp) — Migration `2026121x…` sẽ nằm **trước** migration của gói song song

- SPEC §6, PLAN Bước 0. Gói song song giữ `20261220…` (tool-vendor), `20261221…` (invoice-one-touch), `20261222…` (it-evidence-file). **Sửa:** ghi "≥ `20261223…` và > migration cuối của
  `dev` lúc rebase". Tách enum ở migration riêng: **đúng** (giá trị enum mới không dùng được trong cùng transaction thêm nó; tiền lệ `20261113000000_mf23_values:5`).

### L-2 (Thấp) — Một mã lỗi hai HTTP status

- §5.1 `ACCESS_REQUEST.SWITCH_SOURCE_INVALID` 422/409 theo `reason`. FE/OpenAPI ví dụ khó. **Sửa:** tách `SWITCH_SOURCE_BUSY` (409: `RENEWAL_OPEN`, `ALREADY_BEING_SWITCHED`) khỏi
  `SWITCH_SOURCE_INVALID` (422).

### L-3 (Thấp) — Câu về AI `DUP_HELD` sai hướng

- §3.5 dòng AI: Request đổi gói chính là ca "đang giữ gói cùng ứng dụng" ⟹ dữ kiện `SAME_GROUP_HELD` vẫn có và mô hình dễ chọn `DUP_HELD` (`ai-contract-v2.types.ts:66`,
  `analysis-context.policy.ts:11-14`) cho một Request **thay thế**. **Sửa:** hoặc loại `X` khỏi `SAME_GROUP_HELD` khi Request có `planSwitch`, hoặc thêm dữ kiện "thay cho"; nếu để nguyên, ghi
  rõ là chấp nhận. (File `ai-contract-v2.types.ts` cũng bị invoice-one-touch sửa.)

### L-4 (Thấp) — Request tiếp tục trễ đi qua cửa Request cấp mới

- `renewal-request.service.ts:111-126` (`redirect`) gọi `submitWithin` với `toleratedSeatId` ⟹ GH-4 áp. Ca lạ (đã giữ 2 gói cũ) bị chặn mà không khai được thay. Ghi rõ trong §3.5 là chấp nhận
  (hoặc cho `redirect` bỏ GH-4 vì cùng gói đang giữ).

### L-5 (Thấp) — Seed: thứ tự bước và kịch bản mới

- R49 khai `switchFrom: 'R39'` đòi quyền của R39 **đã ghi** trước khi gửi R49 — **chưa xác minh** thứ tự bước seed (gửi hết rồi mới cấp, hay theo từng Request). T9 thêm assert thứ tự.
- Kịch bản hoàn tất mới: ứng viên giữ Plus đã cấp chỉ có ENG6 (R51); Team còn 1 seat trống (ITA1 giữ 1 trong 2). Ghi rõ trong T9 thay vì "người code chọn".

### L-6 (Thấp) — Tài liệu cần sửa thiếu mục

- §10 thiếu `QĐ-94c`(5) ("quyền cũ đi tới ngày kết thúc" — gói này đổi thành thu hồi +2 ngày) và BRD dòng 836 (`G5`: "Muốn gói khác ⟹ Request cấp mới"). §1.2 bỏ mất nhãn **TC** của
  Zoom và xung đột gói nền M365 (RESEARCH ghi TC).

---

## 3. Theo từng câu hỏi kiểm của prompt

**(2) GH-4 có chặn nhầm luồng hợp lệ:**

| Luồng                                      | Đường kích hoạt                                                                                                                                                            | Kết quả với SPEC 1.0                                                                                             | Đánh giá       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------- |
| Request tiếp tục (`QĐ-94c`)                | `requireSendable` (`renewal-request.service.ts:98-109`) không qua GH-4; `redirect` có qua                                                                                  | Đúng hạn: không bị; trễ: GH-4 áp                                                                                 | L-4            |
| Thôi vai xin lại (`QĐ-108c`, `ROLE_ENDED`) | cùng gói ⟹ GH-1 miễn; GH-4 chỉ so gói khác                                                                                                                                 | Không chặn, trừ khi người đó còn giữ gói khác cùng ứng dụng                                                      | ổn; xem M-5    |
| Quyền theo vai K2 hết kho (`QĐ-117a`)      | IT ghi trực tiếp, không qua Request ⟹ GH-4 không chặn việc ghi                                                                                                             | Nhưng quyền vai bị tính là "đang giữ" khi người đó xin gói khác                                                  | M-5            |
| K1 thất bại cấp lại                        | Request cũ `FAILED` (đóng) ⟹ không còn "Request mở"; quyền failed không `HOLDING`                                                                                          | Không chặn                                                                                                       | ổn             |
| Request nhóm                               | dòng vi phạm ⟹ `HOLDS_OTHER_PLAN` (Q-4)                                                                                                                                    | Chặn dòng, người đó gửi cá nhân                                                                                  | ổn, đúng chủ ý |
| Nhà thầu (thời hạn theo hợp đồng)          | `TIME_LIMITED_EXPIRY` mở thu hồi ⟹ `REVOCATION_UNDER_WAY`                                                                                                                  | Khóa chết tới khi IT thu hồi xong                                                                                | H-2            |
| Điều chuyển ân hạn R-49                    | Trong ân hạn chưa có tác vụ `TRANSFER` sống (quét sau `grace_ends_on`); gói khác ⟹ phải khai thay; tiền: `givenAtTransfer` chặn trả hai lần (`seat-release.service.ts:77`) | Gửi được; cấp xong `PLAN_SWITCH`, hết ân hạn thêm `TRANSFER` vào cùng tác vụ                                     | ổn             |
| Ghost seat MF-5 trong ân hạn               | tác vụ `GHOST_SEAT` sống có `notBefore`                                                                                                                                    | Khóa chết                                                                                                        | H-2            |
| Super Admin không phòng                    | Không gửi Request cá nhân; quyền theo vai ghi tay                                                                                                                          | Không áp; nếu có, `openRevocation` tạo tác vụ không người nhận (`provisioning-revocation-open.service.ts:79-80`) | Thấp           |

**(3) Tiền:** kiểm ngân sách gộp (Q-2) hợp lý, thận trọng. Cam kết gói cũ: `K2` trả phần sau ngày thu hồi (`afterRevocation` → `revocationBreakdown`); `K1` **không** trả tới hết kỳ đã trả (M-2).
F-1 tháng ranh giới: đúng là không áp (Request đổi gói là `GRANT`; tháng ranh giới `K2` = M-10 trả phần trước ngày cấp + thu hồi trả phần sau ⟹ chồng = số ngày giữa cấp và thu hồi, ≥ 2 ngày làm việc).
KPI: không ghi tiết kiệm — hợp lý; "chi phí đang chạy" sẽ thấy hai seat trong lúc chờ — đúng thực tế. Đổi tại chỗ: tiền gói cũ trả lại theo lý do "điều chuyển" (M-3), thất bại không giữ lại (H-3).

**(4) Đua/khóa:** cấp ∥ thu hồi: M-1. Rút Request giữa chừng: không `COMPLETED` ⟹ không mở gì (đúng, `access-request-grant.listener.ts:141-149`); đổi tại chỗ rút sau khi ghi ⟹ `cancel` ⟹
`giveBackReplaced` ⟹ H-3. Cấp thất bại mở lại quyền cũ: H-3. Hai Request đổi cùng `X`: `ALREADY_BEING_SWITCHED` + `OTHER_PLAN_REQUEST_OPEN` dưới khóa người thụ hưởng — ổn (PLAN T3a có test song
song). Migration enum riêng: đúng (L-1 chỉ về tên ngày).

**(5) Gói song song:**

| Gói                 | File chung / phụ thuộc                                                                                                                                                                                                               | Thứ tự đề nghị                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `it-evidence-file`  | Hoàn tất thu hồi **bắt buộc tệp** (PLAN T5 của gói đó: `revocation-completion.service.ts`, `k1-checklist`) ⟹ AC-14 và test T5 của plan-switch phải gắn tệp; `requests-need.messages.ts` (gói đó `:49-53`, plan-switch cạnh `:13-15`) | merge **trước** plan-switch                                   |
| `invoice-one-touch` | `prisma/models/requests.prisma`, `notifications.types.ts` + bảng chữ thông báo (M-6), `ai-contract-v2.types.ts` (L-3), seed, `openapi.json`                                                                                          | merge trước; plan-switch rebase rồi `pnpm openapi:export` lại |
| `f1-boundary-month` | `renewal-request.service.ts` (plan-switch T7 sửa `requireSendable :98-110`), `seat-release.*` (f1 "giữ" L5–L8; plan-switch chỉ đụng nếu sửa M-3)                                                                                     | merge trước; T7 rebase                                        |

⟹ plan-switch nên **merge cuối** trong 4 gói; PLAN Bước 0 ghi rõ điều kiện này.

**(6) RESEARCH:** nguồn đủ, có URL, nhãn CT/TC/CXM rõ, ghi trang 403/404. Kết luận "đúng trong workspace, sai giữa gói cá nhân và công ty" **có căn cứ**: R02 (CT, "any personal subscription
continues until you cancel it"), R08 (CT, "Keep both"), R09 (CT, Copilot ngược lại), R22 (TC, Adobe profiles). Lưu ý cần ghi thêm: Plus trong hệ thống là `K1` công ty trả, đăng ký **email
công ty** (`K1_CHECKLIST_CODES` `COMPANY_EMAIL_REGISTERED`, `licensing.types.ts:321-331`) — vẫn là "workspace cá nhân" theo mô hình OpenAI, nên kết luận giữ nguyên. Điểm mở §4.2 (tham gia vs
gộp) ảnh hưởng trực tiếp Q-7 (hoàn tiền).

**(7) Câu hỏi Owner:** Q-1…Q-6 hợp lý, có phương án và tác động. Điều chỉnh: Q-1 phải nói rõ cách xử lý quyền đang có tác vụ thu hồi (H-2); Q-6 đổi khuyến nghị sang **hoãn** (H-3); Q-5 thêm
`QĐ-94c`(5).

## 4. Câu nghiệp vụ thiếu (đề xuất thêm vào OPEN-QUESTIONS)

| #    | Câu                                                                                                                                                                                                                 | Gợi ý khuyến nghị                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Q-7  | Đổi từ `K1` đã trả trước (Plus năm/tháng) giữa kỳ: chấp nhận trả song song tới hết kỳ đã trả, hay IT phải "gộp workspace" để hãng hoàn phần chưa dùng (R02) và ghi số hoàn? Có chặn đổi `K1` năm khi còn > N tháng? | Đợt này: chấp nhận, màn duyệt chi hiện "gói cũ trả tới dd/mm"; hoàn tiền hãng ghi qua luồng hóa đơn sau |
| Q-8  | Quyền đang có tác vụ thu hồi sống (ghost seat, hết hạn, giảm thuê bao) có được làm nguồn "thay cho" không?                                                                                                          | Có — cấp xong thêm lý do `PLAN_SWITCH` (H-2)                                                            |
| Q-9  | Quyền theo vai (Super Admin, Người duyệt chi) có tính trong GH-4 / có được thu hồi bởi đổi gói không?                                                                                                               | Không tính quyền theo vai; cần cách nhận diện (trường nguồn) — nếu không có, ghi giới hạn               |
| Q-10 | (nếu Q-6 làm ngay) Đổi tại chỗ thất bại mà seat dòng cũ đã cấp cho người khác: mở lại quá chỗ, hay không mở lại và mở tác vụ? Tiền gói cũ đã trả về có giữ lại không?                                               | Hoãn đổi tại chỗ                                                                                        |

## 5. Việc SPEC/PLAN phải sửa trước khi chốt (tóm tắt)

1. §3.3 bước 1 + T5: API đi tới (H-1), AC `RENEWAL_CARRY`.
2. §3.1/§3.2/T1: bỏ `REVOCATION_UNDER_WAY` hoặc loại quyền đang thu hồi khỏi "đang giữ" (H-2).
3. Q-6 khuyến nghị hoãn; nếu không, §3.4 viết lại theo H-3 + M-3.
4. §3.3/T5: thứ tự khóa + chính sách lỗi `openRevocation` + test ∥ nghỉ việc (M-1).
5. §2.5/§4/AC-14 sửa tiền `K1`; thêm Q-7…Q-9 (M-2, M-5).
6. T5/T8 thêm thông báo theo nguồn (M-6); §6 tên migration ≥ `20261223` (L-1); thứ tự merge cuối cùng trong 4 gói.

## 6. Kiểm chứng của lượt review

- Đọc bằng `git -C BE-dev-software-license-management show origin/dev:<path>` (`origin/dev` = `2eea160c7`): các file nêu ở §1–§2; `git grep` cho `replaces_assignment_id`,
  `personal_no_overlap`, `openRevocation(`, `referenceKind`, `'TRANSFER_REVIEW'`, `DUP_HELD`, `chatgpt` trong seed; `git diff --name-only 2e27dfe6b origin/dev`.
- Đọc Docs: `Decisions/project-decisions.md` (`QĐ-90d`, `QĐ-94c`, `QĐ-103c`, `QĐ-108c`, `QĐ-110q`, `QĐ-111h`, `QĐ-115j`, `QĐ-116az`, `QĐ-117a`), BRD dòng 216/223/486/779/836.
- Gói song song: SPEC/PLAN của `f1-boundary-month`, `it-evidence-file`, `invoice-one-touch` (grep file/migration).
- **Chưa xác minh (không chạy):** 23P01 thực tế trên DB; deadlock M-1; 23514 khi mở lại (H-3) — đều suy từ định nghĩa ràng buộc/trigger và thứ tự gọi; thứ tự bước seed (L-5).

---

## Lượt 2 — chỉ phần đổi (SPEC/PLAN 2.0, `REVIEW-APPLIED.md`, `NEON-PROMPT-plan-switch.md`)

> Skill như lượt 1 (`agent-skills:code-review-and-quality`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`). Đọc lại code `origin/dev` `2eea160c7`.
> Không sửa SPEC/PLAN/prompt.

### Kết luận lượt 2

**Giao được sau khi thay 2 câu mức Cao (R2-1, R2-2)**; 4 câu Thấp (R2-3…R2-6) nên thay cùng lượt (rẻ, giúp Neon khỏi hỏi lại). Phần còn lại áp đúng: H-2 (Q-8, T1 test
`revocationUnderWay` ⟹ `ok`), bảng chính sách lỗi `openRevocation`, `SWITCH_SOURCE_BUSY` tách khỏi `SWITCH_SOURCE_INVALID`, T6 `SWITCH_SAME_SUBSCRIPTION` đặt sau `lockTarget` trước
`endReplacedRight` (`provisioning-grant-writer.service.ts:67-77`), migration ≥ `20261223`, L-3 (loại `X` khỏi `SAME_GROUP_HELD`), L-4 (bỏ qua GH-4 khi có `toleratedSeatId`), L-5 (R54/R55
cho NV-ENG5, assert thứ tự nhóm), L-6, thứ tự merge cuối, PLAN 14 task khớp đồ thị, prompt đủ bước/khung báo cáo.

### R2-1 (Cao) — `liveSuccessorOf` chọn "mở hôm nay" ⟹ trượt đúng ca `RENEWAL_CARRY` ghi trước kỳ

- Vị trí: SPEC §3.3 đoạn "Tìm bản ghi sống", AC-16; PLAN T5a (test "X kết thúc bởi `RENEWAL_CARRY`").
- Code: gia hạn thuê bao được **ghi trước ngày bắt đầu kỳ** (`assignment.service.ts:458-466` "a next period, recorded ahead of its start"; `assignment-carry.repo.ts:12-17`): bản ghi kỳ mới có
  `valid_from` = ngày đầu kỳ (tương lai), `X.valid_until` = chính ngày đó (tương lai). Theo SPEC 2.0, `X` vẫn "mở hôm nay" ⟹ chọn `X`. Nhưng `openRevocation` chỉ nhận quyền có
  `valid_until IS NULL` (`revocation.policy.ts:66-72` `isOpenAssignment`, gọi ở `revocation.service.ts:75-79`) ⟹ `AssignmentNotOpenError` ⟹ theo bảng lỗi bị **nuốt** ⟹ `NOTHING_TO_REVOKE`
  ⟹ bản ghi kỳ mới chạy tiếp, trả hai lần — đúng lỗi H-1 muốn chặn, chỉ dời sang ca "ghi trước".
- **Câu thay (SPEC §3.3, câu thứ hai của đoạn "Tìm bản ghi sống"):**
  > "chỉ bản ghi cùng `employee_id`, `kind = 'PERSONAL'`, không `failed_at`/`cancelled_at`; dừng khi sang người khác (`HANDOVER`); trả bản ghi **cuối chuỗi có `valid_until IS NULL`**
  > (đúng điều kiện `isOpenAssignment` của thu hồi, `revocation.policy.ts:66-72`) **kể cả khi `valid_from` còn ở tương lai** (gia hạn thuê bao ghi trước kỳ); null nếu không có."
- **Câu thay AC-16:** "… giữa lúc gửi và lúc cấp, gia hạn thuê bao Team được **ghi trước kỳ** (bản ghi kỳ mới `valid_from` > hôm nay, `X.valid_until` = ngày đó) ⟹ tác vụ thu hồi trên **bản ghi kỳ
  mới**; và ca kỳ mới đã bắt đầu ⟹ cũng bản ghi kỳ mới; không `NOTHING_TO_REVOKE`."
- PLAN T5a thêm ca test: "X có `valid_until` tương lai vì `RENEWAL_CARRY` ghi trước ⟹ trả bản ghi kỳ mới (chưa bắt đầu)".

### R2-2 (Cao) — Khóa người thụ hưởng **sau** khi tác vụ cấp đã bị khóa ⟹ vẫn vòng chờ với nghỉ việc

- Vị trí: SPEC §3.3 "Thứ tự khóa" ("Ở hoàn tất tác vụ cấp (`ProvisioningGrantCompletion.write`), trước `markCompleted`…"); PLAN T5a Files (`provisioning-grant-completion.service.ts:62-113`).
- Code: `ProvisioningGrantCompletion.write` chạy **trong** `frame.work` **sau** `this.repo.lock(tx, id)` khóa tác vụ cấp (`provisioning-task-frame.service.ts:77-91`). Luồng nghỉ việc giữ người
  trước rồi mới tới tác vụ (`provisioning.service.ts:122` "a departure that blocks them holds the person first and then reaches the task"). Khóa người trong `write` = tác vụ → người, ngược chiều
  ⟹ 40P01 vẫn có thể xảy ra; AC-17 sẽ đỏ (hoặc ngẫu nhiên xanh). Khung đã có móc đúng chỗ: `beforeLock` "takes what stands above the task in the order of locks (the employee)"
  (`provisioning-task-frame.service.ts:67-68, 78-81`), `claim` dùng sẵn (`provisioning.service.ts:123-127` `holders.holdBeneficiaryOfTask`); `complete` đang để `beforeLock: null` (`:176-177`).
- **Câu thay (SPEC §3.3, "Thứ tự khóa", câu thứ hai):**
  > "Ở `ProvisioningService.complete` (`provisioning.service.ts:165-206`), dùng móc **`beforeLock`** của `frame.work` (hiện `null`, `:177`; mẫu `claim` `:123-127`) — chạy **trước** khi tác vụ
  > cấp bị khóa: nếu `probe.kind === 'GRANT'` và Request của nó có nguồn đổi gói (`GrantRequestGateHook.switchSourceOf(tx, requestId)`, đọc không khóa) ⟹
  > `holders.holdBeneficiaryOfTask(tx, probe.assignment.employeeId)` ⟹ `liveSuccessorOf(X, employeeId)` ⟹ `replacements.lockLiveRevocation(<bản ghi sống>)`. Thứ tự: người → tác vụ thu hồi →
  > tác vụ cấp → Request (trong `reportOutcome`) — cùng chiều với nghỉ việc. Không khóa thêm gì trong `ProvisioningGrantCompletion.write`."
- **Câu thay PLAN T5a Files:** thay "`provisioning/tasks/provisioning-grant-completion.service.ts:62-113` (trước `markCompleted`: …)" bằng
  "`provisioning/tasks/provisioning.service.ts:176-177` (`beforeLock` của `complete` theo mẫu `claim` `:123-127`: …)"; test unit "assert thứ tự gọi mock: `holdBeneficiaryOfTask` →
  `lockLiveRevocation` → `repo.lock` (tác vụ cấp) → `reportOutcome`".

### R2-3 (Thấp) — Người duyệt chi **có** gửi Request

- Vị trí: SPEC §1.1 dòng 38 ("Hai vai này không gửi Request (`QĐ-104g`; `mayRequest`…)"), §3.6 gạch 2.
- Code: `mayRequest = (roles) => !roles.includes('SUPER_ADMIN')` (`requests/access-request/access-request.policy.ts:102`) — chỉ chặn Super Admin. Luật Q-9 vẫn đúng; câu mô tả sai và làm người code
  tưởng AC-18 là ca chết.
- **Câu thay:** "Super Admin không gửi Request (`mayRequest`, `access-request.policy.ts:102`); Người duyệt chi **gửi được** — quyền theo vai của họ không tính GH-4 nên họ có thể giữ quyền vai
  và xin gói khác cùng ứng dụng mà không phải khai thay (Q-9 chấp nhận)." Thêm vào AC-18: "… Người duyệt chi đó gửi `chatgpt-plus` không khai ⟹ 201."

### R2-4 (Thấp) — Ghi đích danh hàm, tránh Neon tự tìm

- SPEC §4 "người code dùng hàm đang dùng cho `paid_through_on` mặc định của checklist `K1`" ⟹ **câu thay:** "`k1PaidThroughOn(billingAnchorOn, today, personalCommitmentMonths)`
  (`src/core/term-limit.ts:282-292`); `billing_anchor_on` hoặc `personal_commitment_months` null ⟹ `fromPaidThroughOn = null`. (`term-limit.ts` cũng bị `f1-boundary-month` sửa — rebase.)"
- PLAN Global Constraints "hàm cộng ngày làm việc đang có (người code tìm)" ⟹ **câu thay:** "`addWorkingDays(date, 2, nonWorkingDates)` (`src/core/working-days.ts:29`), ngày nghỉ lấy như
  các nơi đang gọi hàm này."

### R2-5 (Thấp) — T6 so thuê bao với **một** bản ghi

- Vị trí: SPEC §3.4 ("`liveSuccessorOf(X)` nằm trên cùng `subscription_id` với đích").
- Ca: gia hạn ghi trước (R2-1) ⟹ `X` còn giữ thuê bao kỳ hiện tại S1 tới ngày đầu kỳ, bản ghi sống ở S2. IT cấp gói mới trên S1 ⟹ so với S2 không trùng ⟹ ghi ⟹ 23P01 trên S1 (đúng lỗi
  T6 muốn thay). Nhãn: lý thuyết (cần thuê bao nhiều dòng **và** gia hạn ghi trước).
- **Câu thay:** "… và đích trùng `subscription_id` của **bất kỳ** bản ghi nào trong chuỗi đi tới của `X` (cùng người, không failed/cancelled) còn giữ từ hôm nay (`valid_until` null hoặc > hôm nay) ⟹
  ném `ProvisioningSwitchSameSubscriptionError`."

### R2-6 (Thấp) — `NOT_GRANTED` chưa nói đọc qua đâu

- Vị trí: SPEC §3.1 gạch `NOT_GRANTED`; PLAN T3a ("tác vụ cấp chưa xong của `X`").
- Module requests không đọc thẳng `provisioning_tasks`. **Câu thêm (PLAN T3a Produces):** "`LicensingApi.hasPendingGrantTask(tx, assignmentId): Promise<boolean>` — có tác vụ `kind = 'GRANT'`
  của `assignmentId` với `status NOT IN ('COMPLETED','CANCELLED','CLOSED_FAILED')`; spec repo kèm."

### Kiểm chứng lượt 2

`git show origin/dev:` các file: `provisioning-task-frame.service.ts:62-97`, `tasks/provisioning.service.ts:115-206`, `assignment.service.ts:445-556`, `assignment-carry.repo.ts:1-40`,
`revocation.policy.ts:66-72`, `access-request.policy.ts:102`, `core/term-limit.ts:270-310`, `requests/grant/seat-release.policy.ts:98-112`, `core/working-days.ts:21-62`,
`identity-access/public/identity-access.api.ts:188,227`. **Chưa xác minh (không chạy):** vòng chờ R2-2 và ca R2-1 trên DB thật — suy từ thứ tự khóa/điều kiện trong code.
