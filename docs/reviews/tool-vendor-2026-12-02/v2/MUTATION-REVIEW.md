# MUTATION-REVIEW — gói tool-vendor / MF-5 (TV-A + TV-B + TV-C đã gộp, commit `89e08a025`)

> Ngày 05/12/2026. Worktree tạm `Code/mut-tv` (đã xóa, `git status` sạch trước khi xóa). Mỗi đột biến sửa đúng một chỗ, chạy unit spec cạnh file và spec liên quan bằng `jest --runInBand`, rồi `git checkout -- <file>`.
> Không chạy integration/e2e/full suite, không đụng DB hay `.env`. Tổng thời gian ~25 phút (cài đặt + generate ~1 phút, mỗi đột biến 3–10 giây).

## Kết quả

**Tổng 79 đột biến (M01–M79) đã chạy. Chết 56, sống 23.** Trong 23 sống: 3 lỗ hổng Important (M04, M43, M61), 4 Minor (M12, M27, M28, M72), 5 tương đương (M23, M35, M40, M53, M62; M62 không chắc), 11 chỉ integration bắt (M08, M09, M10, M50, M51, M56, M57, M58, M73, M74, M75; M09, M57, M74 không chắc).

**Lưu ý đọc kết quả.** Hai service `vendor-import.service.ts` và `vendor-import-confirmation.service.ts` **không có unit spec**. Các lời gọi `requireResponsible` ở preview, cancel, confirm chỉ được `test/integration/usage/vendor-source-http.integration-spec.ts` (dòng 147–191) kiểm bằng `NOT_RESPONSIBLE`. Hai lời gọi trong `vendor-source.service.ts` (create/update) cũng bị mock `check: {allowed:true}` ở unit spec, nên chỉ integration bắt.

## Bảng đột biến

Phân loại: **C** = chết; **S-a** = sống, lỗ hổng test thật; **S-b** = sống, tương đương; **S-c** = sống, chỉ integration bắt.

### 1. Quyền (TV-A A9 / E-1, E-5)

| id | file:dòng | đổi gì | spec chạy | kết quả | phân loại |
| --- | --- | --- | --- | --- | --- |
| M01 | `vendor-source-responsibility.service.ts:20` | bỏ `usable.has(employeeId)` (không cần IT dùng được) | responsibility.spec | chết | C |
| M02 | `:20-21` | `\|\|` giữa "IT phụ trách ứng dụng" và "IT phụ trách thuê bao" thành `&&` | responsibility.spec | chết | C |
| M03 | `:18` | bỏ `usable.has(appOwner)` (người phụ trách ứng dụng không dùng được vẫn được báo) | responsibility.spec | chết | C |
| M04 | `:31` | bỏ `if (subscription.applicationId !== applicationId) continue;` (thuê bao của ứng dụng KHÁC cũng cho nhập) | responsibility.spec | **sống** | **S-a Important** (L1) |
| M05 | `:28` | `getSubscriptionsGrantingOn(today)` thành ngày `2000-01-01` (không còn là "còn cấp ghế hôm nay") | responsibility.spec | chết | C |
| M06 | `:33` | đảo `=== employeeId` thành `!==` ở người phụ trách thuê bao | responsibility.spec | chết | C |
| M07 | `:16` | bỏ gọi `findUsableItAdminEmployeeIds` | responsibility.spec | chết | C |
| M08 | `vendor-source.service.ts:80` | bỏ `requireResponsible` ở `create` | service.spec + policy.spec | sống | S-c (integration `vendor-source-http` :147-159) |
| M09 | `vendor-source.service.ts:115` | bỏ `requireResponsible` ở `update` trong transaction | service.spec + policy.spec | sống | S-c (cùng file integration; **không chắc** integration có ca update, chỉ thấy ca create/confirm/cancel) |
| M10 | `vendor-source.service.ts:154` | `responsibleEmployeeId` thành `null` trong lỗi `NOT_RESPONSIBLE` | service.spec + policy.spec | sống | S-c (integration :159 `detailsOf` kiểm giá trị này) |
| M11 | `vendor-source.service.ts:48` | bỏ `fields.push('template')` khi đổi loại hàng (row meaning) sau khi đã nhập | service.spec | chết | C |
| M12 | `vendor-source.service.ts:49` | bỏ điều kiện `beforeMeaning === 'ACTIVE_IN_WINDOW'` khi khóa `evidenceDirection` (khóa luôn cả nguồn không phải cửa sổ) | service.spec + policy.spec | **sống** | **S-a Minor** (L5) |
| M39 | `out-of-process-cases.controller.ts` (list) | bỏ `SUPER_ADMIN` khỏi vai route danh sách | controller.spec | chết | C |
| (E-5) | `vendor-account-discrepancies.controller.ts` | vai list/decide được `controller.spec` kiểm bằng `REQUIRED_ROLES_METADATA` (list thêm SUPER_ADMIN, decide chỉ IT_ADMIN) | — | không đột biến thêm | ghi nhận đủ |

### 2. TV-B (hàng chờ duyệt tài khoản vendor)

| id | file:dòng | đổi gì | spec chạy | kết quả | phân loại |
| --- | --- | --- | --- | --- | --- |
| M29 | `vendor-account-decision.service.ts:40` | bỏ chặn `OWN_DISCREPANCY` khi tự quyết định | 10 spec TV-B + queue | chết | C |
| M30 | `out-of-process-case-closure.service.ts` (sau `lockCase`) | bỏ chặn `OWN_DISCREPANCY` khi tự đóng ca | cùng nhóm | chết | C |
| M31 | `vendor-account-discrepancy.policy.ts` | đảo `!input.activitySeen` | cùng nhóm | chết | C |
| M32 | `vendor-account-discrepancy.policy.ts` | `Member on ${memberOn ?? last}` thành chỉ `last` | cùng nhóm | chết | C |
| M33 | `vendor-account-intake.service.ts` (`evidenceOn`) | bỏ `!finding.activitySeen &&` (B7 `evidenceOn=memberOn`) | cùng nhóm | chết | C |
| M34 | `vendor-account-intake.service.ts` `notifyItAdmins` | bỏ `row.inserted &&` (báo cả hàng cũ) | cùng nhóm | chết | C |
| M35 | `vendor-account-intake.service.ts` | bỏ `&& row.employeeId !== null` | cùng nhóm | sống | S-b (notifier lọc `usable.has(employeeId)` nên `null` không bao giờ qua; chỉ là kiểu) |
| M36 | `vendor-account-review-notifier.service.ts` | bỏ lọc `usable.has(row.employeeId)` (báo cả người không phải IT dùng được) | cùng nhóm | chết | C |
| M37 | `…notifier.service.ts` | bỏ `if (recipientEmployeeId === null) return 0;` | cùng nhóm | chết | C |
| M38 | `…notifier.service.ts` | `eventKey` bỏ `${discrepancyId}` (một khóa chung) | cùng nhóm | chết | C |
| M40 | `…notifier.service.ts` | bỏ lọc `source === 'NO_ASSIGNMENT'` trong `aboutItAdmin` | cùng nhóm | sống | S-b (intake đã lọc `NO_ASSIGNMENT` trước khi gọi; lớp phòng thủ thứ hai) |
| M63 | `collector-retention.policy.ts` | 6 tháng thành 5 | collector-retention/* | chết | C |
| M64 | `collector-retention.policy.ts` | bỏ `Math.min(day, lastDay)` (cuối tháng) | cùng nhóm | chết | C |
| M65 | `collector-retention.service.ts` | `every(< BATCH)` thành `some` | cùng nhóm | chết | C |
| M66 | `collector-retention.service.ts` | audit luôn ghi kể cả lô rỗng | cùng nhóm | chết | C |
| M76–M77 | `machine-account.service.ts` | đảo `FLAG_ON`; bỏ kiểm Super Admin null | machine-account/* | chết | C |

### 3. TV-C / MF-5

| id | file:dòng | đổi gì | spec chạy | kết quả | phân loại |
| --- | --- | --- | --- | --- | --- |
| M41 | `decision-routing.policy.ts` `isOnLongLeave` | `endedOn > today` thành `>=` | decision, usage-rules, board, ghost-seat, revocation-due | chết | C |
| M42 | `decision-routing.policy.ts` | `startedOn <= today` thành `<` | cùng nhóm | chết | C |
| M43 | `decision-leave.service.ts` `canPause` | bỏ `(group === 'G3' \|\| group === 'G4')` | cùng nhóm | **sống** | **S-a Important** (L2) |
| M44 | `decision-leave.service.ts` `resume` | bỏ `handingOver` khỏi tập bị chặn mở lại | cùng nhóm | chết | C |
| M45 | `decision-leave.service.ts` `resume` | bỏ `transfers` khỏi tập bị chặn | cùng nhóm | chết | C |
| M46 | `decision-leave.service.ts` `resumeOne` | `returned: returnCount === 1` đảo | cùng nhóm | chết | C |
| M47 | `usage-gates.policy.ts` | `unmatched.some(status==='OPEN')` thành `length > 0` (G3/G4 INV-12) | cùng nhóm | chết | C |
| M48 | `usage-rules-seat.service.ts` | đổi `K1` thành `K2` ở nhánh lọc bảng xếp hạng (C6) | cùng nhóm | chết | C |
| M49 | `usage-rules-seat.service.ts` | đảo `rowMeaning !== 'ACTIVE_IN_WINDOW'` | cùng nhóm | chết | C |
| M50 | `usage-rules-seat.service.ts` `closeLeftOut` | bỏ `&& existing.pausedForLeave` (R-4 giữ PAUSED chờ G2) | cùng nhóm | sống | S-c (`ghost-seat-leave-pause.integration-spec` :77 "keeps a leave pause during handover until a G2 replaces it") |
| M51 | `usage-rules-seat.service.ts` `closeLeftOut` | trả về cổng cũ `LEAVE_OR_HANDOVER` (nghỉ dài lại đóng `OUT_OF_SCOPE`) | cùng nhóm | sống | S-c (integration :19/:77 cùng file); **ghi chú:** `closeLeftOut` không có unit test nào |
| M52 | `decision-reclaim.service.ts` `revocationTiming` | `decisionDueOn(start…)` thành `notBefore` | cùng nhóm | chết | C |
| M53 | `decision-reclaim.service.ts` | `… \|\| 5` sau `Number(getValue(REVOCATION_DUE_WORKING_DAYS))` | cùng nhóm | sống | S-b (đột biến yếu: tham số luôn khác 0; M52 đã chứng minh số ngày làm việc được kiểm) |
| M54 | `board-reclaim.service.ts` | `start = today > notBefore ? today : notBefore` thành `notBefore` | cùng nhóm | chết | C |
| M55 | `board-reclaim.service.ts` | `revocationNotBefore ?? today` thành `today` | cùng nhóm | chết | C |
| M56 | `decision-transfer.service.ts` `switchToLeave` | `pausedForLeave: true` thành `false` | cùng nhóm | sống | S-c (`ghost-seat-transfer-pause.integration-spec` :74 "changes the pause cause when a transfer closes while the holder is on long leave") |
| M57 | `decision-transfer.service.ts` | bỏ `\|\| record.pauseTransferId === null` (R-5: chỉ `resumeOne` hàng do điều chuyển) | cùng nhóm | sống | S-c? **không chắc**: integration :74 chỉ ca hàng có `pauseTransferId`; ca hàng nghỉ dài (`pauseTransferId = null`) bị `transfer.resumeOne` nhận nhầm thì chưa thấy test |
| M58 | `decision-transfer.service.ts` | bỏ gọi `switchToLeave` | cùng nhóm | sống | S-c (integration :74) |
| M59 | `revocation-overdue-recipient.policy.ts` | bỏ `usableItAdmins.has(claimer)` | cùng nhóm | chết | C |
| M60 | `revocation-overdue-recipient.policy.ts` | bỏ `usableItAdmins.has(responsible)` | cùng nhóm | chết | C |
| M61 | `usage-rules-seat.service.ts` `closeLeftOut` | bỏ `UNDECIDED_STATES.includes(existing.state)` (đóng cả `RECLAIM_DECIDED`) | cùng nhóm | **sống** | **S-a Important** (L3) |
| M62 | `decision-transfer.service.ts` `resumeOne` | bỏ `record.state !== 'PAUSED'` | cùng nhóm | sống | S-b? **không chắc**: `repo.lockOrSkip` + vòng `PAUSED` ở trên khiến khó chạm; không thấy ca test cho hàng không `PAUSED` |
| M73 | `decision.service.ts:80` | bỏ gọi `pauseBeforeDecision` (rào "người nghỉ dài không được quyết") | decision | sống | S-c (`ghost-seat-leave-pause.integration-spec` :19 "refuses a decision during leave") |
| M74 | `decision-follow-up.service.ts` | `pausedForLeave = 0` (không gọi `leave.pause` trong lượt theo dõi) | decision | sống | S-c (integration :19; **không chắc**, spec follow-up không có) |
| M75 | `decision-follow-up.service.ts` | `resumedFromLeave = 0` | decision | sống | S-c (như trên) |
| M78 | `decision-leave.service.ts` `resumeOne` | `transferOver: false` | cùng nhóm | chết | C |
| M79 | `decision-leave.service.ts` `resume` | bỏ `pausedForLeave` khỏi bộ lọc ứng viên | cùng nhóm | chết | C |

Không có spec đơn vị cho `ghost-seat-revocation-overdue.service.ts` (nhắc quá hạn theo phòng làm việc của người giữ ghế: `workDepartmentsOf`, `itAdminsActingFor`, `dueOn`, trang 200). Chỉ có `revocation-overdue-recipient.policy.spec.ts` (đã chết M59, M60) và integration `ghost-seat-revocation-overdue.integration-spec.ts`. Tôi không đột biến phần này vì unit không phủ; nên coi là S-c.

### 4. TV-A cửa sổ ChatGPT và roster

| id | file:dòng | đổi gì | spec chạy | kết quả | phân loại |
| --- | --- | --- | --- | --- | --- |
| M13 | `vendor-import-confirmation.policy.ts` `judgeRoster` | `coverageTo !== ` thành `>` (DATE_MISMATCH) | roster/confirmation/people/parse specs | chết | C |
| M14 | `judgeRoster` | bỏ `status !== 'COMPLETED'` | cùng nhóm | chết | C |
| M15 | `judgeRoster` | bỏ `applicationId !==` | cùng nhóm | chết | C |
| M16 | `judgeRoster` | bỏ `\|\| roster.sourceRetired` | cùng nhóm | chết | C |
| M17 | `judgeRoster` | `ROSTER_NOT_ALLOWED` thành `null` | cùng nhóm | chết | C |
| M18 | `vendor-import-people.policy.ts` | bỏ loại `ALIAS_RULE` | cùng nhóm | chết | C |
| M19 | `vendor-import-people.policy.ts` | bỏ `coveredFromWindowToToday` | cùng nhóm | chết | C |
| M20 | `uncoveredActivity` | `seat.from <= to` thành `<` | cùng nhóm | chết | C |
| M21 | `uncoveredActivity` | `from < seat.until` thành `<=` | cùng nhóm | chết | C |
| M22 | `vendor-import-parse.policy.ts` `addWindowActivity` | `Number(amount) > threshold` thành `>=` | cùng nhóm | chết | C |
| M23 | `coverage-window.policy.ts` | `basis !== 'LAST_ACTIVITY'` thành `=== 'ACTIVE_DATE'` | cùng nhóm | sống | S-b (cơ số `ACTIVE_IN_WINDOW` luôn có ngày bằng `window.to` nên không bao giờ nhỏ hơn `window.from`) |
| M24 | `usage-employee-view.service.ts` `lastWindowOf` | `latest.to > lastActiveDate` thành `>=` | usage-employee-view.spec | chết | C |
| M25 | `lastWindowOf` | đảo `lastActiveDate === null` | cùng nhóm | chết | C |
| M26 | `lastWindowOf` | đảo so sánh `from` khi `to` bằng nhau | cùng nhóm | chết | C |
| M27 | `usage-employee.types.ts` | `MAX_ACTIVE_WINDOWS = 20` thành 21 | cùng nhóm | **sống** | **S-a Minor** (L4) |
| M28 | `usage-employee-view.service.ts:114` (nhánh `NO_DATA`) | `lastActiveWindow: null` thành một giá trị | cùng nhóm | **sống** | **S-a Minor** (L6) |
| M67 | `vendor-source.policy.ts` `detectableGroups` | bỏ `direction === 'POSITIVE_AND_NEGATIVE'` | vendor-source + usage-evidence | chết | C |
| M68 | `vendor-source.policy.ts` `canConcludeAbsence` | bỏ `rowMeaning === 'ACTIVE_IN_WINDOW'` | cùng nhóm | chết | C |
| M69 | `vendor-source.policy.ts` `rowMeaningOf` | bỏ nhánh `activityAmount` | cùng nhóm | chết | C |
| M70 | `judgeTemplate` | bỏ kiểm `activityThreshold` không có `activityAmount` | vendor-source | chết | C |
| M71 | `judgeCapabilities` | bỏ `CAPABILITY_MISMATCH` cho `activityAmount` + `memberList`/ngày | vendor-source | chết | C |
| M72 | `usage-evidence.service.ts` | bỏ `rowMeaning !== 'MEMBER_LIST'` ở `lastAuthOnlyDate` | usage-evidence + public | **sống** | **S-a Minor** (L7); **không chắc** integration `usage-evidence.integration-spec` có ca MEMBER_LIST |
| (integration) | `vendor-import.repo.ts` `supersedeWindows` (SQL), `vendor-import-preview.service.ts` `requireRoster`, `vendor-import-write.service.ts` (roster lúc confirm, `rowMeaning` đổi thì `PREVIEW_STALE`) | không có unit spec | — | không đột biến | S-c (`chatgpt-active-window.integration-spec.ts` :42 supersede cửa sổ chứa trọn/giao một phần, `vendor-import-preview|confirm.integration-spec`). Roster lúc preview/confirm: **không chắc** có ca confirm kiểm lại roster hết hiệu lực. |

## Lỗ hổng và test đề xuất

### Important

**L1 (M04) — IT phụ trách thuê bao của ứng dụng khác vẫn được nhập file vendor.** `ownsGrantingSubscription` bỏ được `applicationId !== …` mà unit vẫn xanh vì mock `getSubscriptionsGrantingOn` chỉ trả thuê bao của đúng ứng dụng. Chạm quyền nhập/xác nhận/hủy (E-1).
Test đề xuất, thêm vào `vendor-source-responsibility.service.spec.ts`, tên "does not allow the owner of a granting subscription of another application":
- Đầu vào: `getSubscriptionsGrantingOn` trả `[{applicationId:'other-app', subscriptionId:'x'}]`, `getSubscriptionResponsibleItAdmin('x')` trả `'subscription-owner'`, gọi `check('app','subscription-owner')`.
- Kỳ vọng: `{ allowed:false, responsibleEmployeeId:'app-owner' }` và `getSubscriptionResponsibleItAdmin` không được gọi.

**L2 (M43) — Tạm dừng nghỉ dài áp cho cả G1/G2.** `canPause` bỏ được giới hạn G3/G4 mà `decision-leave.service.spec.ts` vẫn xanh vì mọi bản ghi mẫu đều `group: 'G4'` (dù tên ca nói "G3/G4"). SPEC 2.2 §6.1 chỉ tạm dừng G3/G4. Chạm khuyến nghị thu hồi đang dùng.
Test đề xuất, trong ca "pauses only undecided G3/G4…", tên "does not pause a G1 or G2 recommendation of a person on leave":
- Đầu vào: thêm `record('g1', { group:'G1' })` và `record('g2', { group:'G2' })`, cả hai trong `getLeaveIntervals`.
- Kỳ vọng: `pause(day)` vẫn trả 1 (chỉ `active`), `seats.transition` không được gọi cho `g1`, `g2`; tương tự `pauseIfOnLeave`.

**L3 (M61) — `closeLeftOut` có thể đóng khuyến nghị đã quyết (`RECLAIM_DECIDED`).** Bỏ `UNDECIDED_STATES.includes` mà không spec nào đỏ; `closeLeftOut` không có unit test nào (`usage-rules-seat.service.spec.ts` chỉ một ca về K1/K2). Chạm quyết định thu hồi đã ra. Phần này không có đột biến tương ứng bị integration bắt mà tôi xác định được (**không chắc** integration `ghost-seat-leave-pause` :77 có ca `RECLAIM_DECIDED`).
Test đề xuất, tên "closeLeftOut leaves a RECLAIM_DECIDED recommendation alone":
- Đầu vào: ghế `expectedEndDate` trong vòng một tháng (hoặc người giữ ghế trong `handingOver`), `existing.state = 'RECLAIM_DECIDED'`.
- Kỳ vọng: `ghostSeats.close` không được gọi, `tally.closed` không tăng. Thêm ca cặp: `state='PAUSED'` với `pausedForLeave=true` + `handingOver` ⟹ không đóng; `pausedForLeave=false` ⟹ đóng `OUT_OF_SCOPE` (khóa luôn M50, M51 ở mức unit).

### Minor

**L4 (M27) — giới hạn 20 `activeWindows` không có test.** `MAX_ACTIVE_WINDOWS` đổi 20 thành 21 mà không đỏ; repo dùng SQL raw (`rank <= …`), integration `chatgpt-active-window` không có ca 21 cửa sổ. Test đề xuất (integration, đặt cạnh ca supersede): đầu vào 21 import cửa sổ không lồng nhau của một người ⟹ `activeWindows.length === 20`, cửa sổ cũ nhất bị bỏ, thứ tự mới nhất trước.

**L5 (M12) — khóa `evidenceDirection` chỉ nên áp cho nguồn cửa sổ.** Bỏ điều kiện `beforeMeaning === 'ACTIVE_IN_WINDOW'` mà `vendor-source.service.spec.ts` không đỏ. Test đề xuất, tên "still lets evidenceDirection change on a non-window source after a confirmed import": nguồn `LAST_ACTIVITY` đã có import xác nhận, đổi `evidenceDirection` ⟹ thành công (không `IN_USE`); cặp với nguồn `ACTIVE_IN_WINDOW` ⟹ `IN_USE` với `fields: ['evidenceDirection']` (ca này đã có).

**L6 (M28) — nhánh `NO_DATA` của chi tiết nhân viên không có test cho `lastActiveWindow`/`activeWindows`.** Test đề xuất, tên "returns no windows for an application with no reading period": `reading.period` null ⟹ `lastActiveWindow: null` và `activeWindows: []`.

**L7 (M72) — nguồn danh sách thành viên (MEMBER_LIST) không được báo `lastAuthOnlyDate`.** Test đề xuất, tên "ignores auth-only days for a MEMBER_LIST source" trong `usage-evidence.service.spec` (hoặc spec cạnh): nguồn `rowMeaning:'MEMBER_LIST'` với ngày chỉ-đăng-nhập ⟹ `lastAuthOnlyDate === null`; nguồn khác cùng dữ liệu ⟹ ngày cuối.

## Ghi chú còn nợ (không chắc, cần người xem integration)

- M09: `update` có đúng một ca `NOT_RESPONSIBLE` trong integration không.
- M57, M62: `decision-transfer.service.ts` `resumeOne` không có unit spec; nhánh hàng do nghỉ dài (`pauseTransferId = null`) và hàng không `PAUSED` cần đối chiếu `ghost-seat-transfer-pause.integration-spec`.
- Roster lúc confirm (`vendor-import-write.service.ts`) và `PREVIEW_STALE` khi `rowMeaning` đổi: chỉ có integration, chưa kiểm ca cụ thể.
- Một số đột biến tôi đặt yếu (M53, M35, M40, M23) và đã xếp tương đương, không tính là lỗ hổng.

## Nhật ký chạy

M01–M07 bản đầu có lỗi in Unicode của script (kết quả vẫn thấy rõ "KILLED", chạy lại M06/M07 sạch); M08–M09 chạy lại sau khi sửa xử lý xuống dòng CRLF; M06 chạy lại sau khi sửa mẫu thay thế. Không có đột biến nào bị bỏ sót khôi phục: `git status` sạch trước khi xóa worktree.
