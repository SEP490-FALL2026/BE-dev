# REVIEW (Opus, độc lập, đọc tĩnh) — làn `notify-clarity` (Neon 2), `origin/feat/notify-clarity` @ `37c565e99`

> 02/12/2026. Phạm vi: `git diff 51d306fb2 origin/feat/notify-clarity` (22 commit, 93 file, +3878/−478; `src` không kể spec: 40 file, +989/−310).
> Không chạy test/CI/DB, không sửa code, không commit. Chỉ đọc `git show`, `git diff`, `git merge-tree`, log CI bằng `gh run view --log-failed` / `gh api …/jobs/<id>/logs`.
>
> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, phân mức Critical/Required/Optional/FYI, kiểm "verification story").
> Không chạy `verification-before-completion` theo nghĩa chạy lệnh (cấm chạy test); mọi kết luận dưới đây có `file:line` hoặc id CI đã mở.

## 0. Kết luận

- **Code của làn: đạt, không có Critical, không có Required về code.** 17/17 task code (T0–T16) và 6 quyết định Owner + C-1 + D-2 khớp; T17 (catalogue FE) đúng kế hoạch là làm sau merge.
- **Rebase sạch, thực chất là no-op:** cây của `51d306fb2` **trùng y** cây của `origin/dev` `242759a6b` (`4993a16ae…` cả hai; `git diff 51d306fb2 origin/dev` rỗng).
  `git merge-tree --write-tree --merge-base 51d306fb2 origin/dev origin/feat/notify-clarity` = `ab55c3de0…` = đúng cây của nhánh, không xung đột.
  `git rebase --onto origin/dev 51d306fb2 feat/notify-clarity` chỉ đổi cha. Hai làn đang chờ vào `dev` (`fix/w8-budget-next-year`, `fix/w8-budget-audit-dev`) chỉ chạm chung `docs/generated/module-graph.md` ⟹ nếu họ vào trước, chạy lại `pnpm arch:graph`.
- **Không đổi OpenAPI, không migration:** `git diff 51d306fb2 origin/feat/notify-clarity -- openapi.json prisma/` rỗng.
- **Giải thích CI đỏ của Neon sai cơ chế** (§4): không có `CURRENT_DATE` UTC nào ở đường chạy; 7 file đỏ là **test phụ thuộc ngày lịch VN** (ngày 01/12 → 02/12 lúc 17:00 UTC), **không** do nhánh (cùng 7 file, cùng 17 tên đỏ trên `dev` run `46703128977`), và **chạy lại sau 07:00 VN vẫn đỏ** (đỏ cả ngày 02/12, phần lớn đỏ tới 31/12).
  Không thấy lỗi sản phẩm trong khung 00:00–06:59 VN. Có một rủi ro vận hành thật **ngoài nhánh**: `ops:seed` v5 phụ thuộc ngày-trong-tháng (R20) ⟹ reseed demo trên VPS ngày 02/12 sẽ thoát mã 4.
- **PR vào `dev`: được, với điều kiện** (§7): rebase, CI lại, bộ tên đỏ ⊆ đúng 17 tên đỏ của `dev` `46703128977`; sửa lại câu về CI trong `PROGRESS-notify.md`/mô tả PR; Owner chấp nhận ngoại lệ "CI xanh 100%" cho 7 file ngày lịch (hoặc chờ làn sửa test ngày lịch vào `dev` trước).

## 1. Bảng task T0–T17

| Task | Kết quả     | Bằng chứng (nhánh)                                                                                                                                                                                                                                                                                                                         |
| ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T0   | Đạt         | `ab9e7d7e3`; `PROGRESS-notify.md` ghi SHA gốc `51d306fb2` (R2-1)                                                                                                                                                                                                                                                                           |
| T1   | Đạt         | 7 mã chuyển nguyên sang `notification-texts-mf1-it.types.ts` (mới), `notification-texts-mf1.types.ts` −96 dòng; spread `inbox-notification-text.policy.ts:326`                                                                                                                                                                             |
| T2   | Đạt         | `NameKind` `EMPLOYEE_DETAIL` `notifications.extension-points.ts:11`; `TEMPLATE_FORMATS` + `person` `inbox-notification-text.policy.ts:28`; `kindOf` `:207-216` (`:person` chỉ với khóa `EMPLOYEE`); `NAME_FALLBACK` `notification-text.types.ts:63`; `requesterEmployeeId`, `responsibleItAdminEmployeeId` vào `NAME_KIND_BY_KEY` `:39-40` |
| T2b  | Đạt         | `TextVariant` lồng `notification-text.types.ts:9-15`; `branchOf` đệ quy `inbox-notification-text.policy.ts:258-265`; `templateBranches`/`templateVariants` `:125-135` dùng ở 4 spec (R2-3); chặn độ sâu `:147-158`                                                                                                                         |
| T3   | Đạt         | `EmployeeDirectoryRepo.labelsOf` `employee-directory.repo.ts:121-134` ("Họ tên (mã)", mã rỗng ⟹ chỉ tên; `employeeCode` NOT NULL `organization.prisma:337`); listener `kinds` 2 loại; `name-sources.integration-spec.ts` 10 loại                                                                                                           |
| T4   | Đạt         | `requestPeopleParams` `status-rule.policy.ts:32-50`; `readyForGrant(event, …)` `:91-101` + `audience`; `grantAudience` `request-status-recipients.service.ts:50,72-84`; F6 comment `request-status.types.ts:43`; F2 comment `:31`; đích `notification-target.policy.ts:43-46`                                                              |
| T5   | Đạt         | 8 chỗ `STEP_ASSIGNED` (`status-rules-progress.policy.ts:44,76,100,125,168,190`, `status-rules-budget-check.policy.ts:15,47`) đều `...requestPeopleParams`; `STEP_CLOSED_BY_WITHDRAWAL` + `requesterEmployeeId` `status-rules-withdrawal.policy.ts:38`; câu `by: 'stepKind'` (R2-4: hai câu đầy đủ)                                         |
| T6   | Đạt         | F3: `needs` + `SUPER_ADMIN`, `recipients: [it ?? superAdmin]`, `audience` — `status-rules-withdrawal.policy.ts:45-66,94-113`, `status-rules-group.policy.ts:117-137`; I-1 `provisioning-cancellation.service.ts:126`; đích `notification-target.policy.ts:47-51`; R2-8 đổi tên ca                                                          |
| T7   | Đạt         | `beneficiary-gone-it-notice.service.ts:24-42` (`departmentId`, `requesterEmployeeId` null khi tự xin); `tellSuperAdmin(…, task, …)` `provisioning-task-frame.service.ts:206-223` (`taskKind`, `planId`), 3 caller sửa                                                                                                                      |
| T8   | Đạt         | `personnel-notifier.service.ts:205-212,365-370` + `departmentId`; 5 câu org `:person` + phòng                                                                                                                                                                                                                                              |
| T9   | Đạt         | `LicensingAlerts.placementOf` `licensing-alerts.service.ts:54-70`; `leaverAccessAlert` + `departmentId`; `notifyIfNeverPlaced` + `planId` `provisioning-revocation-open.service.ts:137-156`                                                                                                                                                |
| T10  | Đạt         | `REVOCATION_TASK_OPENED`: nguồn `:17-21`, gọi chỉ khi **tạo** + có phòng `:81-90`, `tellNewRevocationTask` `:95-135` (quyết Super Admin theo `actors` **trước**, rồi bỏ người thao tác — I-3); `notBefore` truyền từ `revocation.service.ts:83-91`; đăng ký mã/nhãn/khóa/đích/domain                                                       |
| T11  | Đạt         | `usage-stale-notice.service.ts:31-66` (IT phụ trách ứng dụng dùng được ⟹ `IT_ADMIN`, không ⟹ Super Admin; đọc một lần trước vòng); `ghost-seat-g3-g4` R2-7; integration mới                                                                                                                                                                |
| T12  | Đạt         | `expiry-reminder.service.ts:213` + `departmentId`; câu HEAD "Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng." `notification-texts-licensing.types.ts:164,194`; IT `:person` `:166,180`                                                                                                                        |
| T13  | Đạt         | `audienceOf` `renewal-alerts.service.ts:95-97`; `tellRedAlert` `:99-131` (IT/SA + Finance, bỏ trùng `:115`); `paramsOf` + `workspaceId`, `purchasedQuantity`, `responsibleItAdminEmployeeId`; câu lồng `notification-texts-subscription.types.ts:4-50`                                                                                     |
| T14  | Đạt         | `renewal-record-trail.service.ts:94-96,115-122`; `subscription-renewal-auto.service.ts:134-139,330-336`; `RecordedBy` giữ (M-7)                                                                                                                                                                                                            |
| T15  | Đạt         | §7.3 (`EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`, `STEP_SLA_NO_SUPERIOR`); F7 comment `notifications.types.ts:76,181,212`, `notification-labels.types.ts:240`                                                                                                                                                                  |
| T16  | Một phần    | Review độc lập + 4 commit sửa test. **CI chưa có run xanh**; báo cáo CI sai (Required R-1, §4)                                                                                                                                                                                                                                             |
| T17  | Chưa (đúng) | Theo PLAN: làm sau merge `dev` (catalogue FE, CHANGELOG, R2-9)                                                                                                                                                                                                                                                                             |

## 2. Quyết định Owner

| #   | Quyết định                                                                  | Kết quả | Bằng chứng                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | IT/Super Admin thấy "Họ tên (mã NV)" + phòng                                | Đạt     | `:person` chỉ ở câu IT/SA đọc (mf1-it, org, ops, licensing nhánh `IT_ADMIN`); `labelsOf`; `DEPARTURE_ACCESS_BLOCKED` chỉ có audience SA/IT (`personnel-notifier.service.ts:239`)                                                         |
| 2   | Gia hạn không in tiền                                                       | Đạt     | Khóa mới: `purchasedQuantity`, `previousQuantity`, `chosenQuantity`, `workspaceId`, `responsibleItAdminEmployeeId`, `renewalOn` — số seat/ngày/id; không khớp `FIGURE_WORDS` `inbox.policy.ts:15` (gate `assertParams` từ chối nếu khớp) |
| 3   | `REQUEST_READY_FOR_GRANT` cho SA: câu riêng, tách `audience`                | Đạt     | `notification-texts-mf1-it.types.ts:8-41`; `grantAudience`; đích SA `departmentItSubstituteList`                                                                                                                                         |
| 4   | Nhắc hết hạn cho trưởng phòng nêu việc cần làm (chữ sửa bởi C-1)            | Đạt     | `notification-texts-licensing.types.ts:164,178,194,207`                                                                                                                                                                                  |
| 5   | Mã mới khi tác vụ thu hồi mở do trả quyền / thu hồi ghế bỏ                  | Đạt     | §3.8                                                                                                                                                                                                                                     |
| 6   | Sửa F2–F7; không migration, không OpenAPI                                   | Đạt     | F2 comment + pin unit (yếu, O-2); F3, F4 code + integration; F5 thuộc T17; F6/F7 comment; diff `openapi.json`/`prisma/` rỗng                                                                                                             |
| C-1 | = A (`QĐ-100t`/`QĐ-118c`(1)): "Nhắc nhân viên gửi Request tiếp tục sử dụng" | Đạt     | Không câu nào bảo trưởng phòng tự gửi (grep `thay nhân viên                                                                                                                                                                              | on their behalf`chỉ có trong spec phủ định`notification-text.clarity-renewal.spec.ts:49`); `REQUEST_RENEWAL_*` không đổi |
| D-2 | `STEP_ASSIGNED` cho trưởng phòng/Người duyệt chi chỉ họ tên                 | Đạt     | `notification-texts-mf1-it.types.ts:43-72`: `otherwise` (`NEED`, `SPEND_APPROVAL`, `FINANCE_REVIEW`) dùng `:name`; chỉ `IT_ASSESSMENT` dùng `:person`; cùng luật cho `STEP_CLOSED_BY_WITHDRAWAL`                                         |

Luật QĐ: `QĐ-118d/e/g` (IT phụ trách + làm thay, rỗng ⟹ báo Super Admin) khớp `REQUEST_READY_FOR_GRANT`, F3, mã mới; `QĐ-118f/l` khớp F4 và `audience` thuê bao; `QĐ-120o` (nhắc hết hạn phòng không IT không gửi SA) không bị đổi; `QĐ-94c`/`QĐ-113g` chỉ còn ở comment read-only.

## 3. Từng mã mới/đổi: người nhận, lúc phát, câu thật

Ví dụ: người thụ hưởng `Nguyễn Văn A (NV-ENG1)`, trưởng phòng `Trần Thị B (NV-ENG0)`, IT `Lê Văn C (NV-ITA1)`, phòng `ENG`, gói/Request `Figma – Professional`.
Đường chung MF-1: audit event → `RequestStatusProjector` → rule (`status-rules-*.policy.ts`) → `holdersOf` (`request-status-recipients.service.ts`) → `notifyInApp`; projector bỏ người thao tác và người đã nghỉ.
Một dòng/người/sự kiện nhờ `@@unique([recipientEmployeeId, eventKey])` (`prisma/models/notifications.prisma:55`).

### 3.1 `REQUEST_READY_FOR_GRANT`

- **Phát:** `ACCESS_REQUEST.SPEND_APPROVED` (không áp `RENEWAL`, `status-rules-outcome.policy.ts:118`) và `NEED_APPROVED` → `EXECUTION` (`status-rules-progress.policy.ts:85`).
- **Ai:** `actors` của phòng Request (phụ trách + làm thay, `audience 'IT_ADMIN'`); không ai ⟹ Super Admin (`'SUPER_ADMIN'`). Không ai nhận hai lần.
- IT (tự xin): «Yêu cầu Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, đã được duyệt đủ và đang chờ bạn cấp quyền.» · en «Request Figma – Professional from Nguyễn Văn A (NV-ENG1), department ENG, is fully approved and waits for you to grant access.»
- IT (nhóm): «Yêu cầu Figma – Professional của Trần Thị B (NV-ENG0) cho Nguyễn Văn A (NV-ENG1) và 2 người khác, phòng ENG, đã được duyệt đủ và đang chờ bạn cấp quyền.»
- SA: tiêu đề «Yêu cầu chờ chỉ định IT Admin làm thay»; «Yêu cầu Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, đã được duyệt đủ nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.» Đích `departmentItSubstituteList`.

### 3.2 `STEP_ASSIGNED` (8 chỗ) và `STEP_CLOSED_BY_WITHDRAWAL`

- Trưởng phòng (`NEED`): «Bạn được giao bước duyệt nhu cầu của yêu cầu Figma – Professional của Nguyễn Văn A, phòng ENG (yêu cầu mới gửi).» — **không mã NV** (D-2).
- Người duyệt chi (`SPEND_APPROVAL`, nhóm): «Bạn được giao bước duyệt chi của yêu cầu Figma – Professional của Trần Thị B cho Nguyễn Văn A và 2 người khác, phòng ENG (yêu cầu mới gửi).»
- IT (`IT_ASSESSMENT`): «Bạn được giao bước đánh giá của IT Admin của yêu cầu Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG (nhu cầu đã duyệt, cần đánh giá).»
- Đóng do rút (trưởng phòng): «Yêu cầu Figma – Professional của Nguyễn Văn A đã được rút nên bước duyệt nhu cầu bạn đang giữ được đóng. Bạn không cần xử lý nữa.»

### 3.3 `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED` (F3)

- **Phát:** `ACCESS_REQUEST.WITHDRAWAL_REQUESTED` / `LINE_WITHDRAWAL_REQUESTED` (cấp từng thất bại) và `PROVISIONING_TASK.CANCELLED` (rút; người thụ hưởng nghỉ/chuyển).
- **Ai:** `defaultAssignee` (làm thay ?? phụ trách) — một người; null ⟹ Super Admin dùng được (mới). Tác vụ `REVOKE` hủy không có `requestId` ⟹ không phát (an toàn, r2 I-1).
- IT: «Yêu cầu Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu.»
- SA: tiêu đề «Tác vụ cấp quyền chờ chỉ định IT Admin làm thay»; «… đã bị rút nhưng việc cấp quyền từng thất bại, và phòng chưa có IT Admin phụ trách dùng được để đóng tác vụ; vui lòng chỉ định IT Admin làm thay.» Đích `departmentItSubstituteList`.
- Hủy tác vụ nhóm (IT, mỗi tác vụ một câu đúng người nhờ I-1): «Tác vụ cấp quyền của yêu cầu Figma – Professional của Trần Thị B (NV-ENG0) cho Nguyễn Văn A (NV-ENG1), phòng ENG, đã bị hủy; bạn không cần xử lý tác vụ này nữa.»
- SA: «… đã bị hủy. Phòng chưa có IT Admin phụ trách dùng được nên bạn nhận thông báo này; không cần xử lý tác vụ.» Đích `null` (đúng §3.5).

### 3.4 `REQUEST_BENEFICIARY_GONE_IT_CHECK`, `IT_ADMIN_SELF_EXECUTED`

- IT phòng Request: «Nguyễn Văn A (NV-ENG1) đã nghỉ việc nhưng yêu cầu Figma – Professional, phòng ENG, đang được cấp quyền nên hệ thống chưa tự đóng. …» (tự xin ⟹ `requesterEmployeeId = null` ⟹ không "của …").
- Super Admin: «IT Admin Lê Văn C (NV-ITA1) đã tự cấp quyền Figma – Professional cho chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.» (`REVOKE`/`EXTEND` tương ứng; dòng cũ ⟹ câu chung + mã NV.)

### 3.5 Nghỉ việc / chuyển phòng / việc chưa xếp phòng (chỉ IT/SA đọc)

- `REVOCATION_OVERDUE` (IT + SA): «Nguyễn Văn A (NV-ENG1), phòng ENG, đã nghỉ việc nhưng còn 3 quyền phần mềm chưa được thu hồi, đã quá hạn 05/12/2026. Vui lòng xử lý ngay.»
- `ACCOUNT_LOCK_OVERDUE`, `DEPARTURE_ACCESS_BLOCKED` (4 nhánh), `ABRUPT_DEPARTURE_RECORDED`: cùng đầu câu «Nguyễn Văn A (NV-ENG1), phòng ENG, …»; `departmentId: null` ⟹ nhóm ẩn.
- `LEAVER_K1_ACCESS_RUNS_ON` (IT): «Việc hủy gia hạn Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, đã được ghi nhận, nhưng người này vẫn dùng được phần mềm đến hết 31/12/2026 (hết kỳ đã thanh toán).»
- `UNPLACED_WORK_WAITING` (SA, từ factory): «Công việc (tác vụ thu hồi quyền Figma – Professional) của Nguyễn Văn A (NV-ENG1) chưa có IT Admin xử lý. …»; ba emitter khác không có `planId` ⟹ nhóm ẩn.

### 3.6 Gia hạn quyền (C-1)

- `LICENSE_EXPIRY_REMINDER` HEAD: «Quyền Figma – Professional của Nguyễn Văn A sẽ hết hạn vào 31/12/2026. Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng.»
- IT: «Quyền Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, sẽ hết hạn vào 31/12/2026; quyền sẽ được thu hồi nếu không gia hạn.» EMPLOYEE: không đổi.
- `RENEWAL_WINDOW_OPENED` HEAD: «… cửa sổ gửi yêu cầu gia hạn mở từ 01/12/2026. Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng.»

### 3.7 Thuê bao (không tiền)

- `SUBSCRIPTION_RENEWAL_ALERT` IT phụ trách: «Thuê bao Figma ENG (workspace figma-acme) đã tới điểm điều chỉnh của kỳ gói năm: kỳ sau cần 8 seat (đang mua 10), bắt đầu 01/01/2027. Vui lòng làm với nhà cung cấp và ghi kết quả trước 15/12/2026.»
- SA (IT phụ trách không dùng được / không có): «… nhưng chưa có IT Admin phụ trách dùng được (người phụ trách: Lê Văn C); vui lòng đổi hoặc gán IT Admin phụ trách thuê bao để người đó ghi kết quả trước 15/12/2026. Kỳ sau cần 8 seat (đang mua 10), bắt đầu 01/01/2027.»
- `SUBSCRIPTION_RENEWAL_RED_ALERT`: hai `tell` cùng `eventKey`, mỗi người một dòng; Finance trùng người IT/SA ⟹ bỏ lần 2 (`renewal-alerts.service.ts:115`). Finance: «Cảnh báo đỏ (để biết): thuê bao Figma ENG (workspace figma-acme) chưa có kết quả điều chỉnh, hạn 15/12/2026. IT Admin phụ trách Lê Văn C cần ghi kết quả. Kỳ sau bắt đầu 01/01/2027 cần 8 seat (đang mua 10). Bạn không cần thao tác.» Người duyệt chi không nhận (`QĐ-103e`).
- `KEPT` + workspace; `OUTCOME_RECORDED` «(kỳ trước: 10)», «Kỳ mới bắt đầu 01/01/2027.» (không có khi `CANCEL`); `AUTO_RENEWAL_INCIDENT` «(10 seat)», «; IT Admin đã ghi 8 seat», «IT Admin phụ trách: Lê Văn C.»; `EXPIRY_MARKED` + ngày kết thúc + IT phụ trách.
- Thông báo đã lưu: `branchOf` đệ quy giữ hai dạng cũ (không `commitment` ⟹ `otherwise` ngoài; có `commitment`, không `audience` ⟹ `otherwise` trong = câu hôm nay) — có test R-OLD.

### 3.8 `REVOCATION_TASK_OPENED` (mới)

- **Phát:** `RevocationTaskFactory.create` vừa tạo tác vụ mới (`RevocationService.open` chỉ gọi khi không có tác vụ sống), nguồn `RETURN` (`return-seat-gate.service.ts:66`), `MANAGER_NOT_NEEDED` (cùng chỗ, trưởng phòng gửi), `GHOST_SEAT` (`decision-reclaim.service.ts:75`, `board-reclaim.service.ts:101`). Người chưa xếp phòng ⟹ chỉ `UNPLACED_WORK_WAITING`. Thêm lý do vào tác vụ sống ⟹ không phát (integration có).
- **Ai:** `actors` của phòng người giữ; rỗng ⟹ Super Admin; **sau đó** bỏ người thao tác ⟹ IT duy nhất tự mở lại ⟹ không ai (AC-6, integration có). Không trùng với `RETURN_REQUESTED`/`REVOCATION_UPCOMING` (chỉ gửi người giữ — `status-rules-related.policy.ts:82-97`, `revocation-recorder.service.ts:115-140`).
- IT: tiêu đề «Có tác vụ thu hồi quyền mới»; «Có tác vụ thu hồi quyền Figma – Professional của Nguyễn Văn A (NV-ENG1), phòng ENG, vì nhân viên trả quyền. Vui lòng thu hồi ở nhà cung cấp và ghi nhận khi xong.»; `GHOST_SEAT`: «… vì trưởng phòng quyết thu hồi chỗ ít được sử dụng. Không thu hồi trước ngày 20/12/2026. Vui lòng …». Đích `provisioningTaskGet`.
- SA: tiêu đề «Tác vụ thu hồi quyền chờ chỉ định IT Admin làm thay»; «… vì nhân viên trả quyền, nhưng phòng chưa có IT Admin phụ trách dùng được; vui lòng chỉ định IT Admin làm thay.» Đích `departmentItSubstituteList`.

### 3.9 `USAGE_SOURCE_STALE` (F4)

- Trước: mọi IT dùng được. Sau: IT phụ trách ứng dụng (dùng được) ⟹ câu hôm nay; không ⟹ SA: «Nguồn "Admin console" của Figma chỉ có dữ liệu đến 20/11/2026 (cũ 12 ngày) và ứng dụng chưa có IT Admin phụ trách dùng được. Vui lòng đổi IT Admin phụ trách ứng dụng để người đó nhập báo cáo mới.» Đích SA `null`.

## 4. CI đỏ "khung 17:00–23:59 UTC" — kiểm khẳng định của Neon

### 4.1 Sự thật từ log

| Run           | Nhánh / head                                                 | Giờ (UTC) | Đỏ                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `46693713525` | notify @ `17f47471d`                                         | 16:38     | `integration (1)`: `seed-bootstrap` (chạy **16:58:54 → 17:01:55**, vắt qua 00:00 VN); `integration (2)`: `request-status-notifications:731` (của gói, sửa ở `daaf8ca2f`) |
| `46699082762` | notify @ `daaf8ca2f`                                         | 17:05     | 7 file, 17 ca (dưới)                                                                                                                                                     |
| `46703128977` | **`dev` @ `242759a6b`** (cây = gốc nhánh, không có code gói) | 17:26     | **đúng 7 file, đúng 17 tên** như `46699082762`                                                                                                                           |
| `46700660033` | `fix/seed-v5-no-tax`                                         | 17:13     | `seed-check-runtime`: cùng xung đột `requests.R20`                                                                                                                       |

Báo cáo Neon sai ở hai điểm: (1) "toàn bộ các file này đã PASS ở `46693713525`" — `seed-bootstrap` đỏ ở chính run đó; Neon cũng chỉ liệt kê `integration (3) PASS`, bỏ `integration (1)` đỏ. (2) Cơ chế `CURRENT_DATE` UTC — không đúng (4.2).

### 4.2 `CURRENT_DATE`/`now()` trong sản phẩm

- `src`: chỉ `prisma/models/organization.prisma:169` (`departments.effective_from DEFAULT CURRENT_DATE`) — README nói ứng dụng luôn ghi ngày tường minh (`src/modules/organization/README.md:132`).
- Migration: `CURRENT_DATE` ở `20261202000000_w3_workspaces:161`, `20261203000100_…:19`, `20261113002900_fx…:51`, `20261024140100_…:35-44` là **backfill một lần**; `device_activation_occupied` (`20261203000200:183`) đã được thay bằng `now() AT TIME ZONE o.time_zone` (`20261204000400:34`, `20261204000600:14`). Trigger/hàm còn sống đều dùng `(now() AT TIME ZONE org.time_zone)::date`.
- Seed: báo cáo in «hôm nay 2026-12-02» ở cả hai run (đúng ngày VN, cùng `businessToday` của server).
  ⟹ **Không có lệch UTC/VN ở đường chạy.** Thứ đổi lúc 17:00 UTC là **ngày lịch VN** (01/12 → 02/12), và các test dưới đây phụ thuộc ngày lịch.

### 4.3 Từng file

| File                                                                                                                 | Lỗi thật                                                                                                                               | Nguyên nhân                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Nhãn                                        | Còn đỏ đến                                                                     |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------ |
| `test/integration/organization/department-effective-year-r2.integration-spec.ts:114-117`                             | 422 `NO_CHANGE` thay vì `DEPARTMENT_NOT_YET_EFFECTIVE`                                                                                 | `h.day(30)` từ 02/12 = 01/01 năm sau = chính `start` ⟹ "dời sang cùng ngày"                                                                                                                                                                                                                                                                                                                                                                                 | **test**                                    | cả ngày 02/12 → 31/12 (mọi giờ)                                                |
| `test/integration/requests/year-start-commitments.integration-spec.ts:84-92` (+ 7 ca `:200,224,245,301,338,354,384`) | `amount 1.000.000`/`seat_monthly 83.333` thay vì `12.000.000`/`1.000.000`                                                              | Fixture gửi Request 1 tháng rồi `UPDATE … expected_end_date = NULL, term_months = NULL` sau khi duyệt. Từ ngày ≥ 02/12, kỳ 1 tháng kết thúc 01/01 năm sau ⟹ lúc duyệt đã giữ 1 tháng của năm sau (`savedMinor` = 1.000.000); policy coi seat "không thời hạn" có `savedMinor` là 12 tháng ⟹ `approvalMonthlyFromSaved = savedMinor/12` (`year-start-commitments.policy.ts:87,93-99`). Request thật không bao giờ đổi kỳ sau duyệt ⟹ không phải lỗi sản phẩm | **test** (fixture)                          | 02/12 → 31/12                                                                  |
| `test/integration/requests/group-request-edge.integration-spec.ts:150-151,177-178`                                   | `nextYearAmount 4.000.000` thay vì `3.000.000`                                                                                         | Test đếm tháng năm sau bằng `monthsBeginningIn` (tháng cuốn) cho gói **K2**; server dùng `calendarMonthsIn` cho K2 (`pricing.policy.ts:220-223`, đúng `QĐ-104k`(1) "tháng là tháng lịch"). Hai cách chỉ trùng khi hôm nay là ngày 1 của tháng                                                                                                                                                                                                               | **test**                                    | gần như mọi ngày trừ ngày 1, khi kỳ 3 tháng vắt sang năm sau (≈ 02/10 → 31/12) |
| 4 file seed (`_serial/seed-check-runtime`, `installation/seed-bootstrap`, `seed-rerun`, `seed`)                      | `[XUNG ĐỘT] requests.R20 … đang ở AWAITING_SPEND_SUBMISSION/RESERVE_CONFIRMATION, không tới được BLOCKED` ⟹ 3 bước bị chặn, mã thoát 4 | Ngân sách DES "chặt" được seed tính theo ngày chạy (`src/cli/seed/steps/budget-targets.ts`, `shared-demo-v5/README.md:81`) để R17/R18 dùng dự phòng và R20 bị chặn; ngày 02/12 R20 lọt vào dự phòng. Seed và server cùng ngày (4.2) ⟹ lệch nằm ở công thức mô phỏng của seed so với server (chưa định vị dòng; đọc tĩnh không đủ)                                                                                                                           | **seed (công cụ sản phẩm), theory về dòng** | ít nhất 02/12                                                                  |

**Kết luận:** không phải do nhánh (dev đỏ y hệt); không phải lỗi người dùng VN gặp trong khung 00:00–06:59 (không đường chạy nào lệch múi giờ); ba file là **lỗi test** phụ thuộc ngày lịch; seed là **lỗi công cụ seed** có tác động thật: `ops:seed apply` của demo v5 trên VPS hôm nay sẽ dừng ở R20 với mã 4 và chặn `renewals.adjustments`, `ai.analysis-levels`, `demo.budget-adjustments`. **Chạy lại CI sau 07:00 VN (vẫn ngày 02/12) sẽ vẫn đỏ đúng 7 file đó.**

**Đề xuất sửa (làn riêng trên `dev`, không thuộc gói):**

1. `department-effective-year-r2.integration-spec.ts:114`: ngày "sớm" = `addDays(start, -1)` (luôn trước `start`, luôn ≥ hôm nay khi `start` = 01/01 năm sau), không dùng `h.day(30)`.
2. `year-start-commitments.integration-spec.ts:84-92`: gửi Request không thời hạn ngay từ đầu (`termMonths: null`) thay vì sửa SQL sau duyệt; hoặc sửa luôn commitment năm sau đã giữ cho khớp.
3. `group-request-edge.integration-spec.ts:150-151`: dùng `calendarMonthsIn({ start, lastHeldOn: run.end, year })` cho K2 (như `pricing.policy.ts:220-223`).
4. Seed: thêm unit spec cho `budget-targets.ts` chạy `expectedOf`/chọn base cho nhiều ngày (ngày 1, 2, 15, cuối tháng; tháng 12 và tháng thường) và đối chiếu policy server (`running-uncommitted.policy.ts`, `pricing.policy.ts`); hoặc nới biên R20.
5. Chống tái phát: một job nightly chạy integration với ngày giả (vd. `faketime` ở 02/12, 31/12, 01/01, 01/03) để bắt test phụ thuộc lịch.

## 5. Test

- Mỗi fix có test đỏ nếu bỏ fix: F3 (`request-status-rules-withdrawal-people.policy.spec.ts` + integration "tells the Super Admin a withdrawn failed grant…"), READY_FOR_GRANT SA (unit + integration, có `target`), I-1 (integration "names the person of each cancelled grant task"),
  mã mới (unit `provisioning-revocation-open.service.spec.ts:225+`, integration `revocation-task-opened-notice.integration-spec.ts`: IT, mã NV trong câu, không gửi lại khi thêm lý do, `notBefore`, actor duy nhất ⟹ không ai, SA + đích), F4 (unit + `usage-stale-recipients.integration-spec.ts`: chỉ IT phụ trách, SA, `target null`), RED_ALERT tách (`subscription-renewal-sweep-routing` `IT_ADMIN`/`FINANCE`), tên "Họ tên (mã)" (`name-sources`, câu có `(${personCode})`).
- Câu: 3 spec bảng (`notification-text.clarity-{mf1,ops,renewal}.spec.ts`) assert **chuỗi đầy đủ** vi+en, mọi nhánh, R-OLD bảng A/B; D-2 có ca "không mã NV" cho nhánh không phải IT.
- Mọi file integration của gói **PASS** ở `46699082762` (`request-status-notifications`, `revocation-task-opened-notice`, `usage-stale-recipients`, `name-sources`, `subscription-renewal-sweep(-routing)`).
- `FIX-TEST-notify.md` 33 dòng khớp diff; không `.skip`, không nới matcher.

## 6. FE cần biết (T17, sau merge)

- **Mã mới** `REVOCATION_TASK_OPENED` (params `taskId, employeeId, planId, departmentId, source, notBefore, audience`; IT mở `provisioningTaskGet`, SA mở `departmentItSubstituteList`); tổng 147 mã.
- **`audience` mới**: `REQUEST_READY_FOR_GRANT`, `WITHDRAWAL_AWAITING_IT_CLOSE`, `GRANT_TASK_CANCELLED`, `REVOCATION_TASK_OPENED`, `USAGE_SOURCE_STALE` (`IT_ADMIN|SUPER_ADMIN`), `SUBSCRIPTION_RENEWAL_ALERT` (`IT_ADMIN|SUPER_ADMIN`), `SUBSCRIPTION_RENEWAL_RED_ALERT` (`IT_ADMIN|SUPER_ADMIN|FINANCE`).
- **Đích mới cho SA**: `departmentItSubstituteList` ở 3 mã trên (READY, WITHDRAWAL, mã mới).
- **Đổi người nhận**: F3 (SA nhận `WITHDRAWAL_AWAITING_IT_CLOSE`/`GRANT_TASK_CANCELLED` khi phòng không có IT dùng được); F4 (`USAGE_SOURCE_STALE` chỉ IT phụ trách ứng dụng hoặc SA — IT khác không còn nhận).
- **Khóa params mới** ở 27 mã (danh sách `inbox.policy.ts` diff); `title`/`message` do server dựng nên FE chỉ hiện ⟹ không đổi code FE nếu không đọc `params`. IT/SA thấy "Họ tên (mã NV)". Thông báo cũ: bảng B SPEC §3.3.
- Không đổi contract HTTP (`code: z.string()`, `params Json`). Seed demo có thể sinh `REVOCATION_TASK_OPENED` (R2-9).

## 7. Finding

### Critical

Không có.

### Required

| #   | Vị trí                                                                                                              | Vấn đề                                                                                                                                                                                                                         | Đường kích hoạt / nhãn                                                | Sửa                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-1 | `docs/reviews/packages/notify-clarity-2026-12-02/PROGRESS-notify.md:144-145`; `NOTE MD/logsNeonNotify.txt` §4, §6.1 | Ghi sai: (a) "đỏ do `CURRENT_DATE` UTC lệch `businessToday`" và "chạy lại ngoài khung 17:00–23:59 UTC sẽ xanh"; (b) "toàn bộ đã PASS ở `46693713525`" trong khi `seed-bootstrap` và `request-status-notifications` đỏ ở run đó | current (tài liệu dẫn tới quyết định PR sai: chờ 07:00 VN rồi vẫn đỏ) | Viết lại theo §4: 7 file phụ thuộc ngày lịch VN, dev `46703128977` đỏ y hệt (17 tên), không do nhánh; tiêu chí PR = "0 tên đỏ mới so với dev"           |
| R-2 | Cổng PR (không phải code)                                                                                           | Không thể có run `ci.yml` xanh 100% trong tháng 12 khi 7 file trên chưa sửa ở `dev`                                                                                                                                            | current                                                               | Owner chọn: (a) mở PR với bằng chứng tập tên đỏ ⊆ 17 tên của `46703128977`, hoặc (b) chờ làn sửa test ngày lịch (§4.3 đề xuất 1–4) vào `dev` rồi CI lại |

### Optional

- **O-1** `GRANT_TASK_CANCELLED` nhánh SA và `SUBSCRIPTION_RENEWAL_ALERT` nhánh SA chỉ có unit test; SPEC §10.4 muốn integration cho F3 — thêm một ca vào `request-status-notifications.integration-spec.ts` (phòng không IT, rút nhóm ⟹ SA nhận, `target null`) và một ca `subscription-renewal-sweep-routing` (người phụ trách khóa ⟹ SA, `audience 'SUPER_ADMIN'`).
- **O-2** Pin F2 yếu: `request-status-recipients.service.spec.ts:85` chỉ assert tham số gọi `itAdminsActingFor`; thêm integration "người thụ hưởng ở phòng X, người gửi nhóm ở X ⟹ IT phòng X nhận" nếu muốn khóa bất biến.
- **O-3** `revocation-task-opened-notice.integration-spec.ts:77,85` dùng ngày cố định `'2026-12-20'`; hôm nay không có kiểm "ngày quá khứ" (`revocation-open.policy.ts:12-20`) nên chưa đỏ, nhưng nên tính từ hôm nay (vd. `addDays(today, 18)`) để không thành bom hẹn giờ như §4.
- **O-4** (theory) Người giữ ghế là IT làm được của chính phòng mình, trưởng phòng quyết `GHOST_SEAT` ⟹ người đó nhận cả `REVOCATION_UPCOMING` (người giữ) và `REVOCATION_TASK_OPENED` (IT) cho cùng ghế; có thể bỏ `task.assignment.employeeId` khỏi người nhận mã mới (`provisioning-revocation-open.service.ts:113-114`).
- **O-5** (theory) `requestPeopleParams` (`status-rule.policy.ts:32-50`) lấy người đầu danh sách; nếu Request nhóm do nhân viên gửi có chính họ trong danh sách thì câu thành "của A cho A và n người khác". Head bị chặn (`HEAD_IN_GROUP`); bỏ người gửi khỏi `people` trước khi chọn người đầu khi `people.length > 1` là đủ.
- **FYI** `beneficiaryCount`/`moreBeneficiaries` của `REQUEST_READY_FOR_GRANT` đếm theo `request.beneficiaryEmployeeIds` như cũ (dòng bị từ chối, nếu còn trong danh sách, vẫn được đếm) — không phải hồi quy.

## 8. Điều kiện mở PR → `dev`

1. `git fetch && git rebase --onto origin/dev 51d306fb2 feat/notify-clarity` (sạch; cây không đổi). Nếu làn budget vào `dev` trước: `pnpm arch:graph`, commit `docs/generated/module-graph.md`.
2. Sửa R-1 trong `PROGRESS-notify.md` (+ mô tả PR).
3. `gh workflow run ci.yml --ref feat/notify-clarity`; so tên đỏ với `dev` `46703128977`: chỉ được có 17 tên (7 file) §4.3; `quality`, `http-contract`, `e2e-smoke` xanh; mọi integration của gói xanh.
4. Owner duyệt ngoại lệ R-2 (hoặc chờ làn sửa test ngày lịch).
5. Sau merge: T17 (catalogue FE, CHANGELOG, R2-9) theo §6.
