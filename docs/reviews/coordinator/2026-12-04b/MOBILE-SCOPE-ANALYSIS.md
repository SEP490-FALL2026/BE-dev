# Phân tích phạm vi mobile — thêm nghiệp vụ web mà mobile xem/làm được (04/12/2026)

Chỉ đọc, chưa phải quyết định. Nguồn BE: `origin/main` = `86d075778` (đọc bằng `git show`/`git grep origin/main`, không đọc worktree vì worktree đang ở nhánh docs).
Nguồn Mobile: repo `Code/Mobile` `main` = `9bc5b2c` (24/11/2026) — chỉ đọc cấu trúc màn, không đánh giá code.

**Skill đã đọc/dùng:** `agent-skills:api-and-interface-design` (mỗi ứng viên dùng lại route sẵn có, cùng hợp đồng web — không route riêng cho mobile, không đổi body);
`agent-skills:spec-driven-development` (phần phạm vi: tách _làm / hỏi Owner / không làm_, tiêu chí giá trị cho từng ứng viên);
`superpowers:verification-before-completion` (mọi khẳng định kèm `file:line` hoặc route thật; vai được phép đọc từ decorator controller vì `openapi.json` **không** có `x-roles` — 503 operation, 0 khóa `x-*`).

## 0. Mobile giữ mấy vai — đối chiếu

- **Ba vai có màn riêng** theo `QĐ-61b` (`Docs/Decisions/project-decisions.md:149`): (1) Employee — xem phần mềm/Request của mình, gửi/rút Request đơn giản;
  (2) trưởng phòng — duyệt bước nhu cầu; (3) Người duyệt chi — duyệt chi, kể cả Request một bước (`QĐ-61h`, dòng 152). Tác vụ (4) là đăng nhập + hộp thông báo cho mọi vai.
  BRD ghi cùng ý: "bốn tác vụ của Employee, trưởng phòng và Người duyệt chi" (`BRD …md:52`, `:160`, `:166`).
- Owner đính chính (04/12): **3 vai** Employee, trưởng phòng, Người duyệt chi — khớp `QĐ-61b`. Phân tích dưới đây theo 3 vai này.
- Lưu ý: do `QĐ-95d` (tự phục vụ cho mọi vai), IT Admin/Finance/Super Admin vẫn mở được các màn "của tôi" (phần mềm, Request, thông báo, hồ sơ) — `mobile-api-map.md:84-90`,
  `mobile-screen-flow/MOBILE-AUTHORIZATION.md:16-26`; họ **không** có màn theo vai. Không đổi điều này.
- **Mọi ứng viên ở mục 2 đều trái chữ hiện hành** của `QĐ-61b` (liệt kê "ghost seat, điều chuyển, nghỉ việc, báo lỗi SaaS… chỉ trên web"), `QĐ-66o` (dòng 422: "đổi gói, Request tiếp tục sử dụng và hoàn trả chỉ làm trên web"),
  `QĐ-82l(16)` (dòng 434: lô và thao tác hàng loạt chỉ web) và BRD `:2140` ("chức năng IT/Finance/quản trị trên mobile ⏸️ Sau MVP"). Thêm gì cũng cần **một QĐ mới sửa `QĐ-61b`/`QĐ-66o`** + sửa BRD/Định nghĩa phạm vi (`Định nghĩa phạm vi & nghiệp vụ.md:290`) — việc tài liệu, không phải việc BE.

## 1. Hiện trạng

### 1.1 Màn và route (theo `mobile-api-map.md` §1, dòng 52-72)

18 màn canonical + 6 tương tác phụ (`MOBILE-SCREEN-CATALOG.json` v1.9):

| Vai | Màn | Route chính |
| --- | --- | --- |
| Chưa đăng nhập | Sign In, Set Password, Forgot Password | `authLogin`, `meGet`, `authRedeemInvitation`, `authResetPassword`, `authRequestPasswordReset` (kênh `OQ-A-20` còn chờ Owner, dòng 55-56) |
| Mọi vai | Home, Notification Inbox, Profile, Change Password, màn chặn chính sách | `meGet`, `notificationUnreadCount`, `notificationList`/`MarkRead`/`MarkAllRead`, `meProfilePatch`, `meAvatarPut`/`Delete`, `meChangePassword`, `policyGet`, `policyAcknowledgementCreate` |
| Employee (và mọi vai tự phục vụ) | My Software, Software Access Detail, Software Catalog, Request Details, Review & Submit, My Requests, Request Detail & Timeline | `meSoftwareRightList`, `meDepartmentSoftwareList`, `requestableApplicationList`, `requestablePlanList`, `accessRequestPreview`, `accessRequestSubmit`, `meAccessRequestList`, `accessRequestGet`, `accessRequestEventList`, `accessRequestWithdraw` |
| Trưởng phòng | Need Approval Queue, Request Need Review + tờ quyết định | `needDecisionList`, `accessRequestGet`, `accessRequestSimilarSeatList`, `policyStepGet` `POL-MF1/1.2`, `accessRequestNeedDecide` |
| Người duyệt chi | Spend Approval Queue, Spend & Budget Review + tờ quyết định | `spendApprovalList`, `spendApprovalGet`, `policyStepGet` `POL-MF1/1.7`, `spendApprovalDecide` |

Repo Mobile `9bc5b2c`: 7 tab `home`, `my-software`, `live-need-approvals`, `spending-approvals`, `live-requests`, `live-inbox`, `profile` (`app/(tabs)/_layout.tsx:12-18`) + màn tạo Request, chi tiết Request, chi tiết phần mềm, kích hoạt/quên/đổi mật khẩu.
Màn _trình lô_ và _tạo Request nhóm_ mà `mobile-api-map.md:624-625` còn nêu ở `685a092` **không còn** trong `src/features`/`app` (chỉ còn file client sinh ở `src/shared/api/generated/…`).

### 1.2 Lệch nhỏ phát hiện khi đọc (để điều phối biết, không thuộc câu hỏi chính)

1. Mobile đã gọi `employeeDashboardGet` (`src/features/licenses/hooks/use-my-software.ts:3,30`) nhưng `mobile-api-map.md` **không** nhắc route này (grep 0 kết quả). Route mở cho mọi phiên, BE ghi rõ "the same operation serves the web and the mobile app" (`dashboards/employee/employee-dashboard.controller.ts:16`).
2. Mobile vẫn gọi `accessRequestLineNeedDecide` / `spendApprovalLineDecide` (`src/features/manager/hooks/use-group-need-decision.ts`, `src/features/spending-approval/hooks/use-live-spending-approvals.ts`) trong khi tài liệu ghi Request nhóm **chỉ web** (`mobile-api-map.md:459-460`, `:576-577`).
3. **Đổi gói (#160):** `mobile-api-map.md:338` và `:345` hướng dẫn mobile xử lý `switchFromAssignmentId` và 4 mã lỗi đổi gói; `QĐ-66o` lại ghi "đổi gói … chỉ làm trên web". Hai chỗ mâu thuẫn — cần Owner chốt (câu Q-11).

### 1.3 Vì sao giảng viên có thể thấy mobile "không có tác dụng" (bằng chứng)

- **Ngõ cụt sau duyệt nhu cầu:** trưởng phòng duyệt Request trả phí trên mobile ⟹ Request dừng ở `AWAITING_SPEND_SUBMISSION` và **chưa tới Người duyệt chi** tới khi trưởng phòng mở web trình lô (`mobile-api-map.md:505-521`). Tức thao tác duyệt trên mobile không hoàn tất được luồng.
- **Thông báo chạm vào là "Việc này làm trên web":** mọi mã `BUDGET_*`, `GHOST_SEAT_*`, `RETURN_*`, `SUBSCRIPTION_*`, nghỉ việc/điều chuyển… (`mobile-api-map.md:234`); `LICENSE_EXPIRY_REMINDER` cho người giữ mở được chi tiết quyền nhưng gia hạn "chỉ web" (`:230`).
  Người dùng nhận việc trên điện thoại nhưng không làm được — đúng chỗ hội đồng sẽ hỏi.

## 2. Ứng viên thêm

Quy ước: **Đổi BE** = phải sửa code/mô tả BE; "0" = route có sẵn, đúng vai, không đổi gì. Vai được phép đọc từ decorator trên `origin/main` (đường dẫn dưới `src/modules/`).
**Ưu tiên:** P1 = nên có trước demo/hội đồng; P2 = sau. **Độ lớn** cho nhóm Mobile: S ≈ 1 màn chỉ đọc; M ≈ màn + form/tờ quyết định; L ≈ nhiều màn + luồng lỗi dài.

### 2.1 Employee (mọi vai tự phục vụ dùng chung)

| Mã | Nghiệp vụ (lời người dùng) | Xem/làm | Route BE (operationId · method path · vai) | Đổi BE | Giá trị khi chấm | Rủi ro | Lớn | Ưu tiên |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E-1 | "Tổng quan của tôi" trên Home: số quyền đang giữ, sắp hết hạn 7 ngày, phiếu lỗi SaaS đang mở, Request chưa xong | Xem | `employeeDashboardGet` · `GET /dashboards/employee` · mọi phiên (`@AuthenticatedOnly`, `dashboards/employee/employee-dashboard.controller.ts:22-31`) | 0 | Mở app thấy ngay việc của mình; Mobile **đã gọi** route này, chỉ thiếu mô tả | Không có tiền/người khác (mô tả route dòng 28) | S | P1 (chỉ cần ghi tài liệu) |
| E-2 | **Xin dùng tiếp** quyền sắp hết hạn (khi nhận nhắc hết hạn) | Làm | `accessRequestRenewalSubmit` · `POST /access-requests/renewals` · mọi phiên, chỉ **người giữ** (`requests/renewal-request/renewal-requests.controller.ts:78-91`; trưởng phòng gửi hộ ⟹ 403 `RENEWAL_REQUEST.NOT_HOLDER`, `roles/manager.md:168`). Body `assignmentId`, `businessReason`, `extensionMonths?`/`longTerm?` | 0 | Nhắc `LICENSE_EXPIRY_REMINDER` tới điện thoại ⟹ xin tiếp ngay, không để quyền hết hạn (PP-2 gia hạn có thẩm định) | Cùng luật web (bước nhu cầu + chi); trái `QĐ-66o` | M | P1 |
| E-3 | **Trả lại** phần mềm không còn dùng + xem trạng thái thu hồi | Làm | `returnRequestSubmit` · `POST /return-requests` · mọi phiên, người giữ hoặc trưởng phòng của người giữ (`requests/return-request/return-requests.controller.ts:50-91`); xem: `returnRequestList` `GET /return-requests`, `returnRequestGet` `GET /return-requests/:id` (dòng 109-130) | 0 | Tự phục vụ giảm lãng phí (PP-1) — đúng thông điệp "tối ưu chi phí"; mở được thông báo `RETURN_REQUESTED/COMPLETED` (`catalog/notifications.md:617-650`) | **Không có bước duyệt**: thu hồi được xếp cho IT ngay (mô tả dòng 57) ⟹ cần hộp xác nhận 2 bước; Người duyệt chi bị 422 `REQUEST_PARTY.INELIGIBLE`; trái `QĐ-66o` | S–M | P1 |
| E-4 | **Báo lỗi** phần mềm đang được cấp (không đính tệp) + theo dõi/nhắn tiếp/mở lại phiếu | Làm | `saasIssueFormOptions` `GET /saas-issues/options`, `saasIssueSubmit` `POST /saas-issues`, `saasIssueList`/`Get`/`EntryList`, `saasIssueAddMessage`, `saasIssueReopen` — mọi phiên, chỉ quyền của chính mình (`licensing/saas-issue/saas-issues.controller.ts:71-290`) | **Chỉ chữ mô tả**: cả 11 route mang câu "for the web client only" (`saas-issues.controller.ts:46`) ⟹ sửa câu + sinh lại OpenAPI (~0,5 giờ) | Lỗi xảy ra lúc đang dùng, thường không ở máy; Home đã đếm phiếu mở (E-1) | Tệp bằng chứng chỉ web (`QĐ-61d`); nhắc không ghi mật khẩu/token (dòng 76); trái `QĐ-61b` | M | P2 |
| E-5 | **Đọc chính sách** bất kỳ lúc nào (không chỉ khi bị chặn) | Xem | `policyList` `GET /policies`, `policyGet` `GET /policies/:code` — mọi phiên (`policies/reading/policy-reading.controller.ts:54,71`) | 0 | Tra quy định trước khi xin / trước khi duyệt; mobile đã có màn đọc chính sách (`mobile-api-map.md:180-198`), chỉ thêm danh sách | Thấp | S | P2 |
| E-6 | Phần mềm **trên máy công ty** của tôi | Xem | `meDeviceSoftwareList` · `GET /me/device-software` · mọi phiên (`devices/activation/me-device-software.controller.ts:23`) | 0 | Đã được mô tả sẵn là "tùy chọn đợt 2" (`mobile-api-map.md:282-284`) | Chỉ đọc, không nút trả | S | P2 |
| E-7 | Khi **điều chuyển/nghỉ việc**: quyền nào giữ, quyền nào mất, tới ngày nào | Xem | `meDepartmentTransferGet` `GET /me/department-transfer` (`personnel/transfer-grace/me-department-transfer.controller.ts:25`), `meDepartureNoticeGet` `GET /me/departure-notice` (`personnel/role-duties/me-departure-notice.controller.ts:25`) — mọi phiên, chỉ của mình | 0 | Nhận `TRANSFER_GRACE_STARTED` / `TRANSFER_RIGHTS_REVOKING` trên điện thoại rồi xem chi tiết | Thấp (dữ liệu của chính mình) | S | P2 |
| E-8 | **Sửa và gửi lại** Request bị _Trả về_ | Làm | `accessRequestResubmit` · `POST /access-requests/:id/resubmission` · mọi phiên, người gửi (`requests/request-submission/access-requests.controller.ts:152`) | 0 | Nhận `REQUEST_RETURNED` ⟹ sửa ngay; hiện My Requests chỉ hiện "Cần bổ sung — làm trên web" (`mobile-api-map.md:384`) | Trái `QĐ-66o` và `QĐ-116ab` (gửi lại giữ ở web, `project-decisions.md:502`); có ghi chú trả lời `QĐ-114q`; hồ sơ bổ sung có thể kèm tệp (chỉ web) | M | P2 |

### 2.2 Trưởng phòng (chỉ khi `managerScope != null`)

| Mã | Nghiệp vụ | Xem/làm | Route BE | Đổi BE | Giá trị khi chấm | Rủi ro | Lớn | Ưu tiên |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M-1 | **Quyết khuyến nghị seat ít dùng (MF-5)**: giữ / thu hồi / miễn — từng khuyến nghị | Làm | `ghostSeatQueueList` `GET /ghost-seat-queue` · `MANAGER` (`optimization/decision/decision.controller.ts:74-75`); `ghostSeatRecommendationGet` `GET /ghost-seat-recommendations/:id` · `IT_ADMIN, MANAGER`, trưởng phòng chỉ phòng mình (`optimization/board/board.controller.ts:126-139`); checklist `policyStepGet` `GET /policies/POL-MF5/steps/5.4` (`flows/ghost-seat-reclaim.md:176`, `decision.service.ts:103`); `ghostSeatDecisionCreate` `POST /ghost-seat-decisions` · `MANAGER` (`decision.controller.ts:137`) — body `items` (1–50), `choice` `KEEP`/`RECLAIM`/`EXEMPT`, `reason` 3–1000, `checklist`, `exemptUntil?` | 0 | **Giá trị cao nhất**: main flow tối ưu chi phí cốt lõi (PP-1) làm được trên điện thoại; `GHOST_SEAT_NEW`/`_DECISION_OVERDUE`/`_RETURNED` mở thẳng màn (`catalog/notifications.md:1874-1960`) | `RECLAIM` mở thu hồi ⟹ xác nhận; seat của chính mình ⟹ cờ `selfDecided` + lý do bắt buộc (`QĐ-103b`, `decision.service.ts:195`); mobile gửi `items` **một phần tử** (giữ `QĐ-82l(16)`); trái `QĐ-61b` | M | **P1** |
| M-2 | **Trình duyệt chi** Request trả phí vừa duyệt nhu cầu (gỡ ngõ cụt §1.3) | Làm | `spendQueueList` `GET /spend-queue` · `MANAGER` (`requests/spend-submission/spend-submission.controller.ts:82`); `spendBatchSubmit` `POST /spend-batches` · `MANAGER` (dòng 99) — `requestIds` 1–50, `reserveConfirmations?`, `checklist?` (bắt buộc bước `1.6` khi có xác nhận dự phòng, `spend-batch.service.ts:274`), `replyNotes?`; `spendReserveConfirm` `POST /access-requests/:id/reserve-confirmation` · `MANAGER` (dòng 153) | 0 (gửi `requestIds` một phần tử) | Duyệt trên điện thoại mới **đi hết** tới Người duyệt chi; không có nó thì 2 vai duyệt trên mobile không nối được | Trái `QĐ-82l(16)` và quyết định Owner 16/11 "trình lô chỉ web" (`mobile-api-map.md:624-625`); lô một mục làm Người duyệt chi thấy nhiều lô lẻ; xác nhận dự phòng là quyết định tiền | M | **P1 (cần Owner chọn)** |
| M-3 | **Tổng quan phòng**: số seat, khuyến nghị chờ, Request chờ duyệt, hàng chờ trình | Xem | `managerDashboardGet` · `GET /dashboards/manager` · `MANAGER` (`dashboards/manager/manager-dashboard.controller.ts:23-36`) | 0 | Home của trưởng phòng có "việc cần làm" thật thay vì chỉ nút hàng đợi | Không có số ngân sách còn lại hay tổng công ty (mô tả dòng 29) | S | P1 |
| M-4 | **Ngân sách phòng mình** (cơ sở, dự phòng, đã chi, cam kết, còn lại; phiên bản đã gửi; đèn rà soát) | Xem | `budgetMine` `GET /budgets/mine`, `budgetMineVersionList` `GET /budgets/mine/versions` · `@RequireRolesOrGrants(['MANAGER'])` (`budgets/budget-view/budgets.controller.ts:52-70`); `budgetReviewFiguresGet` `GET /budget-review-figures` · `FINANCE, SPENDING_APPROVER, MANAGER` (`budgets/review/live/budget-review-figures.controller.ts:24`) | 0 | `BUDGET_QUARTER_REVIEW_HEAD` có đích `budgetMine` (`catalog/notifications.md:1648-1652`) — mở được thay "làm trên web" | Số ngân sách nhạy cảm: chỉ phòng mình (server kiểm); **không** hiện cạnh tờ quyết định nhu cầu (`INF-06`, `mobile-api-map.md:434`) | S–M | P1 |
| M-5 | **Giải trình rà soát quý** (nguyên nhân, một lần/kéo dài, hành động, nhu cầu tới cuối năm) | Làm | `budgetReviewPeriodList` `GET /budget-review-periods`, `budgetReviewPeriodGet` `GET /budget-review-periods/:id` · `FINANCE, SPENDING_APPROVER, MANAGER` (`budgets/review/budget-review.controller.ts:99-128`); `budgetReviewLineExplain` `PUT /budget-review-periods/:id/lines/:costCenterId/explanation` · `MANAGER` (`budgets/review/budget-review-explanation.controller.ts:27-36`) | 0 | `BUDGET_REVIEW_EXPLANATION_REQUESTED` (hạn 5 ngày LV) làm được ngay trên điện thoại | Ô số tiền `knownNeedsToYearEnd` (lỗi `MONEY_*`); sửa được tới khi Finance ký | M | P2 |
| M-6 | **Request của phòng** (mọi trạng thái) | Xem | `departmentAccessRequestList` · `GET /departments/:id/access-requests` · `MANAGER`, chỉ phòng đang làm trưởng (`requests/request-history/request-history.controller.ts:36-49`) | 0 | Theo dõi tiến độ phòng khi đi họp | Thấp | S | P2 |
| M-7 | **Thành viên phòng** và phần mềm từng người đang giữ / Request đang mở | Xem | `departmentMemberList` `GET /departments/:id/employees` · `SUPER_ADMIN, MANAGER`; `departmentMemberGet`, `departmentMemberSoftwareRightList`, `departmentMemberOpenRequestList` · `MANAGER` (`personnel/department-member/department-member.controller.ts:59-101`) | 0 | Trả lời nhanh "ai đang dùng gì" | Không giá, không khóa, không định danh tài khoản (mô tả dòng 86) | M | P2 |
| M-8 | **Xác nhận seat của nhân viên không còn cần** (trả thay) | Làm | `returnRequestSubmit` (như E-3; trưởng phòng của người giữ được gửi — mô tả dòng 57, lỗi `RETURN_REQUEST.OUTSIDE_DEPARTMENT` dòng 64) | 0 | Gắn với M-7: thấy seat thừa ⟹ trả ngay | Thu hồi không qua duyệt ⟹ xác nhận 2 bước | S (khi đã có M-7) | P2 |
| M-9 | **Báo trước biến động nhân sự** (BM-09: nghỉ việc, nghỉ đột xuất, điều chuyển) | Làm | `personnelNoticeSend` `POST /personnel-notices` · `MANAGER` (`personnel/notice/notice.controller.ts:70-77`) — body `employeeId`, `kind`, `proposedOn`, `targetDepartmentId?`, `note?`; `personnelNoticeList`/`Get` · `SUPER_ADMIN, IT_ADMIN, MANAGER`; `personnelNoticeWithdraw` · `MANAGER` | 0 | Tin nghỉ đột xuất thường tới ngoài giờ ⟹ báo Super Admin ngay (đánh dấu ưu tiên) | Dữ liệu nhân sự; thông báo **không** có hiệu lực tự động (mô tả dòng 77) | M | P2 |

### 2.3 Người duyệt chi

| Mã | Nghiệp vụ | Xem/làm | Route BE | Đổi BE | Giá trị khi chấm | Rủi ro | Lớn | Ưu tiên |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-1 | **Tổng quan ngân sách công ty** của năm và bảng theo Cost Center | Xem | `budgetSummary` `GET /budgets/summary`, `budgetTable` `GET /budgets` · `FINANCE, SPENDING_APPROVER` (`budgets/budget-view/budgets.controller.ts:86-111`) | 0 | Người duyệt chi duyệt trên điện thoại mà nhìn được bức tranh chung, không chỉ snapshot từng Request | Số toàn công ty — vai này đã có quyền đọc; chỉ đọc | S–M | P1 |
| A-2 | **Đèn rà soát tháng/quý** của công ty | Xem | `budgetReviewPeriodList`/`Get`, `budgetReviewFiguresGet` (như M-4/M-5, vai `SPENDING_APPROVER` được phép) | 0 | Thấy phòng nào vượt trước khi duyệt chi | Chỉ đọc | S | P2 |
| A-3 | **Duyệt phiên bản ngân sách năm** (Duyệt / Trả về Finance kèm lý do, checklist `4.7`) | Xem (+ làm nếu Owner chọn) | `budgetVersionGet` `GET /budget-versions/:id`; `budgetVersionDecide` `POST /budget-versions/:id/decision` · `@AuthenticatedOnly` + service chỉ Người duyệt chi (`budgets/version/budget-versions.controller.ts:280-296`, 403 `BUDGET.NOT_SPENDING_APPROVER`); body `decision` `APPROVE`/`RETURN`, `reason?`, `checklist` (bước `4.7`, `version-decision.service.ts:39`) | 0 | Thông báo `BUDGET_VERSION_AWAITING_DECISION` gửi đúng vai này (`catalog/notifications.md:1292-1296`) | Quyết định lớn mỗi năm; hồ sơ có **tệp đính kèm** (`budgetVersionAttachmentList`) mà mobile không mở tệp; duyệt kiểm lại trần năm (409 `OVER_CEILING`) | M (xem S) | P2 |
| A-4 | **Lịch sử Request** toàn công ty (đã/đang qua bước chi) | Xem | `accessRequestList` · `GET /access-requests` · `IT_ADMIN, SPENDING_APPROVER, FINANCE` (`requests/request-history/request-history.controller.ts:76-88`) | 0 | Tra lại quyết định cũ khi bị hỏi | Thấp | S | P2 |

### 2.4 Các gói mới đang làm — có hợp mobile không

| Gói | Kết luận | Căn cứ |
| --- | --- | --- |
| Tác vụ nộp hóa đơn từng kỳ (K2/K1/K4) | **Không** — người nhận là IT phụ trách thuê bao (không thuộc 3 vai), việc là nộp tệp hóa đơn | `DECISIONS.md:33-34`, P-4 `:97`; `QĐ-61d` không tải tệp |
| MF-5 khuyến nghị (tool-vendor) | **Có** — phần quyết của trưởng phòng = M-1. Phần bằng chứng/collector/đối soát thành viên là IT/Super Admin ⟹ không | `DECISIONS.md:83`, `:131-141` |
| Ngân sách rà soát quý | **Có phần xem/giải trình** = M-4, M-5, A-2. Ban hành bằng mã email, chuyển ngân sách là Finance ⟹ không | `mobile-api-map.md:13`, `:599` |
| Đổi gói #160 | **Đã nằm trong luồng gửi Request của mobile** (`mobile-api-map.md:338`, `:345`) nhưng trái `QĐ-66o` ⟹ Owner chốt (Q-11) | §1.2 mục 3 |
| Chính sách PDF (`format=pdf`) | **Không** cần trên mobile — mobile đọc nội dung bằng `policyGet` (E-5); tải tệp là việc in/lưu trên web | `DECISIONS.md:150-152`, Q-2 `:169` |

## 3. Không nên đưa lên mobile (để Owner trả lời giảng viên)

| Nội dung | Lý do |
| --- | --- |
| Nhập file (import nhân viên, usage, danh sách thành viên), khai/điều chỉnh thuê bao, kho seat/khóa/máy, đối soát, hóa đơn và tác vụ nộp hóa đơn kỳ | Việc của IT Admin/Finance/Super Admin (không phải 3 vai mobile); cần tệp và bảng lớn — `QĐ-61b`, `QĐ-61d` (không tải tệp, không chức năng quản trị) |
| Trình/quyết **cả lô**, quyết nhiều mục của phiếu, Request nhóm (tạo, quyết từng người) | Thao tác hàng loạt cần màn rộng để so sánh — `QĐ-82l(16)`; mobile quyết từng mục cùng luật (M-2 nếu duyệt chỉ là trình **một** Request) |
| AI phân tích hàng đợi, thẻ đánh giá, đọc hóa đơn PDF | AI không có trên mobile trừ khi quyết định riêng (`BRD:1734`, `roles/manager.md:176`) |
| Đề xuất ngân sách năm, đề nghị điều chỉnh/chuyển ngân sách | Form số tiền nhiều chiều kèm tệp đính kèm (`budgetProposalSubmit`, `budgetAdjustmentRequestCreate`); làm mỗi năm/quý vài lần — không cần khi rời máy |
| Ban hành ngân sách và mọi mã OTP email của Finance | Vai Finance (không thuộc 3 vai); ký bằng mã email là thao tác an toàn nên làm ở máy làm việc |
| Duyệt điều chỉnh ngân sách | Route đã bỏ: `budgetAdjustmentDecide` luôn trả 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED` (`budgets/adjustment/budget-adjustment.controller.ts:212-224`) |
| Đề xuất phần mềm ngoài danh mục (case B) | Hồ sơ dài, IT đánh giá; `QĐ-66o` |
| Hiện/sao chép khóa bản quyền, xem tài khoản ở hãng | `licenseKeyReveal` chỉ IT Admin, có Audit Trail; không biometrics — `QĐ-61d`, `mobile-api-map.md:600` |
| Push, offline, biometrics | `QĐ-61c` — giai đoạn sau |
| Thiết bị, theo dõi usage, xác nhận thông báo theo dõi | Điện thoại là vùng không quan sát (`QĐ-61d`); xác nhận chính sách thiết bị chỉ web (`flows/ai-collector-device.md:87`); phần Tool đang đổi sau demo (`DECISIONS.md:198-205`) |
| Tải chính sách PDF, xem/tải tệp bằng chứng | Mobile không tải tệp (`QĐ-61d`); nội dung chính sách đọc được bằng E-5 |

Câu trả lời ngắn cho giảng viên: _mobile làm các việc **cần làm khi không ngồi máy** (duyệt, trả lời thông báo, tự phục vụ của nhân viên, quyết seat lãng phí); mọi việc **nhập liệu khối lượng lớn, có tệp, có tiền nhiều chiều hoặc là quản trị** để ở web — đúng nguyên tắc "web là kênh đầy đủ" (`QĐ-61a`)._

## 4. Bộ câu hỏi Owner duyệt (hỏi từng câu)

**Q-0 (tiền đề, hỏi trước).** Mọi thêm mới đều trái chữ `QĐ-61b`/`QĐ-66o`/`QĐ-82l(16)`. Ghi thế nào?
A. Một **QĐ mới** "mở rộng mobile sau phản hồi giảng viên" liệt kê các mục Owner chọn, sửa `QĐ-61b`/`QĐ-66o` (+ BRD `:52,:160,:166,:2140`, Định nghĩa phạm vi `:290`) — **khuyến nghị**.
B. Sửa tại chỗ từng QĐ cũ. C. Không thêm gì, chỉ chuẩn bị lời giải thích.

| Câu | Ứng viên | Phương án | Khuyến nghị |
| --- | --- | --- | --- |
| Q-1 | M-1 Quyết seat ít dùng (MF-5) | A. Thêm đủ (hàng đợi + chi tiết + quyết **từng** khuyến nghị kèm checklist `5.4`) · B. Thêm bản xem (hàng đợi + chi tiết, quyết trên web) · C. Không thêm | **A** — main flow tối ưu chi phí, 0 đổi BE |
| Q-2 | M-2 Trình duyệt chi từ mobile | A. Sau khi duyệt nhu cầu Request trả phí, tờ quyết định có nút "Trình duyệt chi" cho **riêng Request đó** (lô một mục, kèm xác nhận dự phòng bước `1.6` nếu cần) · B. Thêm bản xem hàng chờ trình (đếm + danh sách, trình trên web) · C. Giữ chỉ web như 16/11 | **A** — gỡ ngõ cụt khiến mobile "không có tác dụng"; nếu ngại lô lẻ thì B |
| Q-3 | M-3 + M-4 Tổng quan phòng và ngân sách phòng | A. Thêm cả hai (màn riêng, không đặt cạnh tờ duyệt nhu cầu) · B. Chỉ tổng quan phòng · C. Không thêm | **A** |
| Q-4 | E-2 Xin dùng tiếp quyền sắp hết hạn | A. Thêm (mở từ thông báo/chi tiết quyền) · B. Không thêm, giữ "làm trên web" | **A** |
| Q-5 | E-3 Trả lại phần mềm (+ M-8 trưởng phòng trả thay) | A. Thêm cho người giữ, M-8 sau (P2) · B. Thêm cả hai ngay · C. Không thêm | **A** |
| Q-6 | A-1 Tổng quan ngân sách công ty cho Người duyệt chi | A. Thêm bản xem · B. Không thêm | **A** |
| Q-7 | E-1 Tổng quan của tôi | A. Ghi vào tài liệu (Mobile đã gọi) · B. Bỏ khỏi Mobile | **A** |
| Q-8 | M-5 + A-2 Rà soát quý | A. Trưởng phòng giải trình + Người duyệt chi xem đèn · B. Chỉ bản xem cho cả hai · C. Không thêm | **B** trước demo, A sau |
| Q-9 | A-3 Duyệt phiên bản ngân sách năm | A. Thêm xem + quyết · B. Thêm bản xem (quyết trên web vì có tệp đính kèm) · C. Không thêm | **B** |
| Q-10 | E-4 Báo lỗi SaaS (không tệp) | A. Thêm (BE chỉ sửa câu "web only" + sinh lại OpenAPI) · B. Chỉ xem phiếu đã gửi · C. Không thêm | **A** sau demo (P2) |
| Q-11 | Đổi gói #160 trên mobile (đang trái `QĐ-66o`) | A. Giữ trên mobile như `mobile-api-map.md:338,345` và sửa `QĐ-66o` · B. Mobile chặn, báo "đổi gói làm trên web" khi gặp `HOLDS_OTHER_PLAN` | **A** (đã mô tả, tránh ngõ cụt khi gửi) |
| Q-12 | Nhóm P2 xem: E-5 đọc chính sách, E-6 phần mềm trên máy, E-7 điều chuyển/nghỉ việc, M-6 Request của phòng, M-7 thành viên phòng, A-4 lịch sử Request | A. Thêm cả nhóm sau demo · B. Chọn từng mục · C. Không thêm | **A** sau demo |
| Q-13 | Nhóm P2 làm: E-8 gửi lại sau _Trả về_, M-9 BM-09 | A. Thêm sau demo · B. Không thêm | **B** cho E-8 (giữ `QĐ-116ab`), **A** cho M-9 |

## 5. Chỗ phải cập nhật trong mô tả API (Docs `Figma UI-UX/API-Integration/`) khi Owner chọn

Chung cho mọi mục được chọn: dòng **Phạm vi** `mobile-api-map.md:7-11`; bảng §1 (`:52-72`, thêm dòng màn); bảng §2 mục nhập trên Home theo vai (`:84-90`); bảng §5.3 thông báo → màn (`:224-234`, tách mã khỏi dòng "Mọi mã khác"); bảng §10 (`:593-608`, bỏ dòng tương ứng); §11 (`:612-626`); `mobile-screen-flow/` (catalog, `MOBILE-AUTHORIZATION.md`, mô tả màn — ngoài `API-Integration/`).

| Ứng viên | Mục `mobile-api-map.md` | Trang vai / luồng |
| --- | --- | --- |
| E-1 | §5.1 Home (`:204-208`) | `roles/employee.md` mục Mobile (`:132-141`) |
| E-2 | §6.2 nút "Xin dùng tiếp" (`:257-278`), §7 bỏ khỏi câu "Chỉ web" (`:288-289`), §5.3 dòng `LICENSE_EXPIRY_REMINDER` (`:230`) | `roles/employee.md:132-141` |
| E-3, M-8 | §6 thêm mục "Trả lại phần mềm"; §5.3 thêm `RETURN_*`; §7.5 câu "hoàn trả chỉ web" (`:407-409`) | `roles/employee.md`, `roles/manager.md` mục Mobile (`:170-182`) |
| E-4 | §6 hoặc mục mới "Báo lỗi"; §5.3 `SAAS_ISSUE_*` | `flows/saas-issue.md:8` ("Chỉ web"); BE `saas-issues.controller.ts:46` |
| E-5 | §4 (`:180-198`) thêm danh sách chính sách | `flows/policies-checklist.md` |
| E-6 | §6.3 (`:282-284`) đổi từ "tùy chọn" thành "Dùng được" | `roles/employee.md` |
| E-7 | §6 mục mới; §5.3 `TRANSFER_*`, nghỉ việc | `roles/employee.md` |
| E-8 | §7.4 (`:384`), §7.5; §10 dòng nháp/gửi lại (`:595`) | `roles/employee.md`, `flows/paid-access-request.md` |
| M-1 | §8 thêm mục "Quyết seat ít dùng"; §5.3 `GHOST_SEAT_*`; §10 bỏ "ghost seat" (`:599`) | `roles/manager.md:180`; `flows/ghost-seat-reclaim.md` (thêm "Mobile: từng khuyến nghị") |
| M-2 | §8.3 viết lại (`:505-521`); §10 dòng trình lô (`:598`); §11 câu `685a092` (`:624-626`) | `roles/manager.md:179`, `roles/employee.md:139-140` |
| M-3, M-4 | §2 (`:87`), §8 mục mới; §5.3 `BUDGET_QUARTER_REVIEW_HEAD` | `roles/manager.md:180`; `flows/in-year-budget-review.md` |
| M-5, A-2 | §8/§9 mục mới; §5.3 `BUDGET_REVIEW_*`; dòng "Mới ở revision này" (`:13`) | `roles/manager.md`, `roles/spending-approver.md:88`, `flows/in-year-budget-review.md` |
| M-6, M-7 | §8 mục mới; §10 dòng `departmentAccessRequestList` (`:599`) | `roles/manager.md` |
| M-9 | §8 mục mới; §5.3 `PERSONNEL_NOTICE_*` | `roles/manager.md:180` |
| A-1, A-3, A-4 | §9 mục mới; §5.3 `BUDGET_VERSION_AWAITING_DECISION` | `roles/spending-approver.md:85-88` |
| Q-11 | §7.3 giữ (`:338`, `:345`), ghi căn cứ QĐ mới | `flows/paid-access-request.md#doi-goi` |

Đổi BE tổng cộng: **0 route mới, 0 body đổi**; chỉ E-4 cần sửa câu mô tả "web only" ở `saas-issues.controller.ts:46` và sinh lại `openapi.json`. Việc chính là QĐ mới + mô tả API + màn của nhóm Mobile.
