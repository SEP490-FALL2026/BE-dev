# PROMPT Neon — sửa lỗi audit trước demo, lượt 1 (06/12/2026, prompt 1.0)

Người làm: **một** chat Neon (Owner dán). Gộp 5 task: 3 từ audit lớp 2 (Task 1–3), 6 lỗi nhỏ Owner chọn sửa luôn (Task 5) (`AUDIT-A1/A2/B1/B2a/B2b.md` cùng thư mục) + 1 lỗi FE báo khi test trên VPS (Task 4, `NOTE MD/BE-stock-summary-ledger-mismatch-20261206.txt`) — điều phối đã tự đọc code xác nhận từng lỗi.
Nhánh **`fix/pre-demo-audit-r1`** từ `origin/dev` (`dcaa2693d`), worktree `D:/FPT/FALL2026/Code/fix-audit-r1`, Docker compose project riêng. Log:
`D:/FPT/FALL2026/NOTE MD/logs-fix-audit-r1.txt` (ghi sau mỗi task). Hạn: `PACKAGE READY` trước 06/12 22:00; nếu 20:00 chưa xong Task 5 ⟹ push Task 1, 2, 4 xanh trước và ghi log để điều phối review sớm. Làm theo thứ tự **Task 1 → 2 → 4 → 5 → 3** (sửa sản phẩm trước, flow test sau cùng để flow chạy trên code đã sửa), **một commit mỗi task**.

## 0. Skill Preflight (ghi đầu log)

`superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` (Task 3), repo `be-quick-check`,
`superpowers:verification-before-completion`. Đọc đủ `SKILL.md`.

## LUẬT CỨNG (mọi task)

1. Không đổi nghiệp vụ ngoài "Hành vi đúng" của từng task. Thấy cần đổi ⟹ ghi `D-n "cần Owner"`, giữ hành vi cũ, làm tiếp.
2. Sửa service có sẵn: giữ **mọi** phép kiểm cũ (guard, đọc lại sau khóa, mã lỗi); liệt kê trong commit message.
3. Test unit cạnh file; test lỗi assert **mã lỗi**. Mỗi `VD-n` thành test có mã `VD-n` trong tên; **không sửa kỳ vọng `VD-n`**.
4. Không nới test/gate/manifest; không `skip`/xóa `it`. Không commit code đỏ; không `git stash` qua worktree.
5. Tự đọc `git diff` file nghiệp vụ, đối chiếu từng `VD-n` trước khi ghi task xong.
6. Kiểm local `be-quick-check` (+ đúng file integration/flow của task). Push nhánh của bạn; **CI không tự chạy khi push** ⟹ `gh workflow run ci.yml --ref fix/pre-demo-audit-r1` (chạy đủ mọi job, không deploy — deploy chỉ khi push `main`)
   và nightly `gh workflow run nightly.yml -f ref=<SHA ĐẦY ĐỦ 40 ký tự>` (SHA ngắn làm checkout lỗi). Không mở PR, không push `dev`/`main`, không VPS/`.env*`.
7. Làm không người trông: cần chọn ⟹ phương án an toàn nhất khớp prompt, ghi `D-n` (quyết định, lý do, cách đảo) và làm tiếp.
8. Không tạo agent con/fork. Không thêm dependency. Không sửa seed (`src/cli/seed/**`).

---

## Task 1 — Hàng đợi ghost seat trả bằng chứng rút gọn cho trưởng phòng (Important, SoD-2)

**Lỗi (current):** `GET /ghost-seat-queue` trả nguyên `evidence` cho trưởng phòng — `src/modules/optimization/decision/decision-queue.service.ts:102`
`evidence: { ...record.evidence }` (lộ `matchMethod`, tuổi nguồn, định nghĩa hoạt động, `confidence.reasons`). Route chi tiết đã đúng: `board.mapper.ts:60`
dùng `headEvidenceOf` (`src/modules/optimization/board/board.policy.ts:77`, chú thích `SoD-2`, `FR-4.12`, BRD 7.5).

**Hành vi đúng:** route này chỉ cho `MANAGER` (`decision.controller.ts:74-75` `@RequireRoles('MANAGER')`) ⟹ luôn trả `evidence = headEvidenceOf(record.evidence)`. Không đổi lọc/phân trang/quyền; route IT Admin đọc chi tiết giữ nguyên bằng chứng đầy đủ.
Cập nhật mô tả OpenAPI field `evidence` theo vai; `pnpm openapi:export`.

| # | Bối cảnh | Kết quả đúng |
| --- | --- | --- |
| VD-1 | Trưởng phòng đọc hàng đợi có khuyến nghị `G3` | `evidence` có `group`, `activityStatus`, `lastActiveDate`, `inactiveDays`, `confidence.level`, `sources[].name/kind/coverageFrom/coverageTo`; **không** có `matchMethod`, `confidence.reasons`, tuổi nguồn |
| VD-2 | Trưởng phòng đọc hàng đợi có `G2` | `evidence` = `{ group: 'G2' }` |
| VD-3 | IT Admin đọc chi tiết cùng khuyến nghị (`GET /ghost-seat-recommendations/:id`) | `evidence` đầy đủ như trước (chống hồi quy) |
| VD-4 | Cùng khuyến nghị: trưởng phòng đọc hàng đợi và đọc chi tiết | hai `evidence` bằng nhau |

Đột biến: MUT-1 trả lại `{ ...record.evidence }` ở hàng đợi ⟹ VD-1/VD-2/VD-4 đỏ; MUT-2 đổi `board.mapper.ts:60` cho IT Admin cũng rút gọn ⟹ VD-3 đỏ.

## Task 2 — Phiếu báo lỗi SaaS tự đóng khi quyền kết thúc hoặc người báo nghỉ việc (Important, `QĐ-108h`)

**Lỗi (current):** `QĐ-108h` (Docs `Decisions/project-decisions.md:921`): "quyền liên quan kết thúc hoặc người báo nghỉ việc khi phiếu còn mở ⟹ hệ thống tự
*Đóng* với kết quả *quyền đã kết thúc* / *người báo đã nghỉ*, báo IT Admin". Code không làm: `src/modules/licensing/saas-issue/saas-issue-sweep.service.ts:34-55`
chỉ có 3 lượt (giao phiếu, đóng phiếu `RESOLVED` hết hạn mở lại, nhắc quá hạn). Audit chạy thật: DES2 nghỉ việc chặn ngay ⟹ phiếu vẫn `NEW`; ENG1 hoàn tất
thu hồi K2 ⟹ phiếu vẫn `NEW`.

**Hành vi đúng:** thêm **lượt thứ 4** trong `SaasIssueSweepService.run` (cùng job định kỳ, cùng khuôn `close()` hiện có — `:91-110`: khóa phiếu, đọc lại
điều kiện trong transaction, cập nhật, ghi dòng lịch sử `TRANSITION` tác giả `SYSTEM`):
- Phiếu **đang mở** (`NEW`, `IN_PROGRESS`, `WAITING_REPORTER`, `WAITING_PROVIDER`) mà **quyền của phiếu đã kết thúc** (assignment `valid_until` khác null
  và `≤ hôm nay`, hoặc `cancelled_at` khác null) ⟹ `state = CLOSED`, `closedAt = now`, `resolution = 'Quyền đã kết thúc'`.
- Phiếu đang mở mà **người báo đã nghỉ việc** (nhân viên `status = TERMINATED` — `EmployeeStatus` ở `prisma/models/organization.prisma:24`, đặt khi hồ sơ nghỉ việc sang *đã nghỉ việc*; đọc qua API công khai của module tổ chức/nhân sự — không đọc bảng
  chéo module, `arch:check` phải xanh) ⟹ như trên, `resolution = 'Người báo đã nghỉ việc'`. Cả hai điều kiện cùng đúng ⟹ ưu tiên "người báo đã nghỉ việc".
- Báo **IT Admin được giao** (nếu có) bằng `SAAS_ISSUE_STATE_CHANGED` sẵn có (`saas-issue-notifier.service.ts` `sendStateChanged`), thêm giá trị
  `trigger` mới `RIGHT_ENDED` / `REPORTER_LEFT` vào `StateChangeTrigger` (`:9`) và thêm chữ vi/en cho hai trigger ở `src/modules/notifications/inbox/notification-text/notification-texts-ops.types.ts:66,81` (cạnh `REOPEN_WINDOW_LAPSED`).
  Người báo **không** được báo. Không ghi audit mới ngoài dòng lịch sử phiếu (giống lượt đóng hiện có).
- Phiếu `RESOLVED`, `CLOSED`, `DUPLICATE` không đụng. Không migration (dùng cột `resolution` sẵn có).

| # | Bối cảnh | Kết quả đúng |
| --- | --- | --- |
| VD-5 | Phiếu `NEW` của ENG1 về quyền K2; IT hoàn tất thu hồi quyền đó (assignment có `valid_until` ≤ hôm nay) | Sau lượt quét: `CLOSED`, `resolution = 'Quyền đã kết thúc'`, có dòng lịch sử `NEW ⟹ CLOSED` tác giả `SYSTEM`; IT Admin được giao nhận `SAAS_ISSUE_STATE_CHANGED` với `trigger = RIGHT_ENDED`; người báo không nhận |
| VD-6 | Phiếu `IN_PROGRESS` của DES2; Super Admin ghi nghỉ việc chặn ngay (hồ sơ DES2 `LEFT`, nhân viên `TERMINATED`) | `CLOSED`, `resolution = 'Người báo đã nghỉ việc'`, `trigger = REPORTER_LEFT` |
| VD-7 | Phiếu `WAITING_PROVIDER`, quyền còn hiệu lực, người báo còn làm | Không đổi |
| VD-8 | Phiếu `RESOLVED` (còn hạn mở lại) mà quyền đã kết thúc | Không đổi bởi lượt mới (lượt cũ vẫn đóng khi hết hạn mở lại) |
| VD-9 | Phiếu chưa giao IT (`assignedItAdminEmployeeId` null) thỏa VD-5 | Vẫn `CLOSED`; không ai nhận thông báo; không lỗi |
| VD-10 | Chạy lượt quét 2 lần liền | Lần 2 không đổi gì, không gửi thông báo trùng (khóa sự kiện theo id dòng lịch sử) |

Đột biến: MUT-3 bỏ điều kiện "đang mở" (đóng cả `RESOLVED`) ⟹ VD-8 đỏ; MUT-4 so `valid_until < hôm nay` thay `≤` ⟹ VD-5 (quyền hết hôm nay) đỏ;
MUT-5 báo người báo thay IT Admin ⟹ VD-5 đỏ.

## Task 3 — Flow test 5 MF xanh lại trên seed v6 (test, không chặn demo)

Nightly run `47582129787` trên `dcaa2693d`: **flows đỏ 9/12 file, 48 test** — `mf1-group-request`, `mf1-request-contract`, `mf2-offboarding`, `mf4-budget`,
`mf5-ghost-seat`, `mf5-rightsizing`, `mf5-rightsizing-edges`, `mf5-rightsizing-no-head`, `purchase-invoice`. Nguyên nhân chính (25 lỗi): flow tìm gói theo
**tên cũ** `'Figma Professional'`, `'Canva Teams'`, `'ChatGPT Team'` (`test/flows/*.flow-spec.ts`, `FlowCalls.planId`/`subscriptionOf`); seed v6 đổi tên
(`Professional (Full seat)`, Canva `Business`, ChatGPT `Business`, Claude `Team (Standard)`/`Team (Premium)` — bảng giá `src/cli/seed/fixture/shared-demo-v5/README.md`).
Còn lại tự chẩn đoán từng file (vd `mf4-budget` giả định kỳ `năm + 2`; `mf2-offboarding` `reading 'accessBlocked'`; `mf5-*` 403/422/`items`).

**Hành vi đúng:** flow kiểm **luật**, dữ liệu là điểm tựa. Sửa cho khớp dataset v6, **giữ nguyên chữ mọi kỳ vọng nghiệp vụ** (mã lỗi, trạng thái, vai). Dữ
liệu v5 không còn ⟹ flow tự dựng điểm tựa qua API như các flow đã làm; không thêm dữ liệu vào seed. Chỉ sửa `test/flows/**`, `test/support/flows/**`.
Mẹo: nhảy đồng hồ nhiều ngày làm access token hết hạn (401) ⟹ đăng nhập lại sau khi nhảy.

| # | Kiểm | Kết quả đúng |
| --- | --- | --- |
| VD-11 | `pnpm test:flows` toàn bộ (DB test riêng theo `test/README.md`) | 12/12 file xanh (trừ file `skip` sẵn), 0 test đỏ |
| VD-12 | Mỗi `expect` đã sửa | Kỳ vọng nghiệp vụ giữ nguyên chữ như `origin/dev` (so `git diff`); chỉ đổi tên gói/người/kỳ/số tiền suy từ giá v6 |
| VD-13 | Grep `test/flows/**`, `test/support/flows/**` | Không còn `'Figma Professional'`, `'Canva Teams'`, `'ChatGPT Team'` |
| VD-14 | Nightly với SHA đầy đủ commit cuối | job `flows` xanh (job `integration`/`mutation` đỏ từ 03/12 — nợ #84, ngoài phạm vi) |

## Task 4 — Tổng kho (`GET /stock-summary`) đọc theo dòng thuê bao và sổ seat (Important — FE báo LIVE-01, ảnh hưởng màn *Kho dùng chung* khi demo)

**Lỗi (current, FE tái hiện trên VPS 06/12):** thuê bao K2 tạo 3 seat, ghi `seat-corrections` +2 hiệu lực hôm nay (201) ⟹ `GET /subscriptions/:id` và sổ
`seat-changes` ra 5, còn `GET /stock-summary` vẫn `purchased = 3`, `free = 3` sau reload. Điều phối đọc code:
- `CatalogApi.getStockPlans` ⟹ `src/modules/catalog/subscription/subscription-granting.repo.ts:276-294` + `stockPlanOf` (`:48-84`) lấy thuê bao qua quan hệ
  `plan.subscriptions` và số **`subscriptions.purchased_quantity` lưu sẵn** — không đọc `subscription_lines` + sổ `seat_changes`.
- Cùng file, đường cấp quyền `findGrantableOfPlans` (`:131-230`) đã đúng: đọc dòng đang phục vụ hôm nay và đếm seat từ sổ khi `ledgerOpenedOn <= today`
  (`:224`). Hai đường lệch nhau.
- Hệ quả thứ hai (thuê bao nhiều dòng — seed v6 có Claude `Team (Standard)`/`Team (Premium)`, Figma `Professional (Full seat)`/`(Dev seat)`): tổng kho
  gắn số của cả thuê bao cho gói của quan hệ `plan.subscriptions` và đếm chiếm chỗ theo **thuê bao** (`stock-summary-query.service.ts:21`,
  `SharedPoolCapacityRepo.occupancyOfMany`), nên gói của dòng thứ hai thiếu hoặc lẫn số với dòng thứ nhất.

**Hành vi đúng:** với gói `K2`, mỗi dòng thuê bao đang phục vụ hôm nay của gói đó là một nguồn: `purchased` = Σ seat **hôm nay theo sổ** của các dòng
(cùng quy tắc `findGrantableOfPlans` — dùng lại helper đó, không viết bản gần giống), `assigned`/`revoking` đếm theo **(thuê bao, gói)** — đã có
`SharedPoolCapacityRepo.occupancyWithPlansOfMany` (`shared-pool-capacity.repo.ts:67`), `free` = Σ max(0, seat dòng − chiếm chỗ của dòng). Gói chỉ xuất hiện
qua dòng của nó (kể cả dòng không phải gói chính của thuê bao). `K4` giữ nguyên. Không đổi shape response, phân trang, lọc `mine`/`planId`, quyền. Cập nhật
mô tả OpenAPI (`purchased` = theo sổ hôm nay, theo dòng) + `pnpm openapi:export`.

| # | Bối cảnh | Kết quả đúng |
| --- | --- | --- |
| VD-15 | Thuê bao K2 một dòng, INITIAL 3; `seat-corrections` +2 hiệu lực hôm nay (đúng LIVE-01) | `stock-summary` của gói: `purchased 5`, `assigned 0`, `free 5` = `line.seatsToday`/`freeToday` của `GET /subscriptions/:id` |
| VD-16 | Thuê bao 2 dòng cùng tier: Standard 4 seat (gán 3), Premium 2 seat (gán 1) | Hai hàng riêng: Standard `purchased 4, assigned 3, free 1`; Premium `purchased 2, assigned 1, free 1`; không lẫn |
| VD-17 | `seat-corrections` +2 hiệu lực **ngày mai** | Hôm nay vẫn `purchased 3` |
| VD-18 | `seat-corrections` −1 hợp lệ hiệu lực hôm nay trên 3 seat | `purchased 2` |
| VD-19 | Cùng gói có dòng ở 2 thuê bao/2 workspace (3 + 2 seat) | `purchased 5` (cộng đúng), gói khác không bị cộng lẫn |
| VD-20 | Seed v6 (integration seed hoặc flow trên dataset) | Với mọi gói K2: `stock-summary.purchased` = Σ `seatsToday` các dòng của gói trong `GET /subscriptions/:id` |

Đột biến: MUT-6 đọc lại `subscription.purchasedQuantity` thay số theo sổ ⟹ VD-15/VD-18 đỏ; MUT-7 đếm chiếm chỗ theo thuê bao thay (thuê bao, gói) ⟹ VD-16 đỏ.
Giữ mọi test cũ của `stock-summary.policy.spec.ts` và integration hiện có (chỉ đổi kỳ vọng nếu test cũ ghi nhận đúng cái lỗi này — ghi lý do trong commit).

## Task 5 — Sáu lỗi nhỏ Owner chọn sửa luôn (Minor, nợ #80 #85 #86 #89 #90 #91)

Một commit, sáu mục; mỗi mục giữ nguyên mọi phép kiểm cũ.

**5a (#80, `QĐ-110p`, `US-10-08` AC-7) — miễn trừ ghost seat kết thúc cùng quyền cũ.** Hiện `ghost_seat_exemptions.ended_at` chỉ đóng khi hết hạn
(`ghost-seat-decision.repo.ts:226` `endExpired`, gọi ở `decision-reminder.service.ts:100`). Thêm vào cùng lượt đó: miễn trừ chưa kết thúc mà `seatChainId`
**không còn là chuỗi ghế mở** hôm nay ⟹ `endedAt = now`. Biết chuỗi còn mở bằng `listSeatsForRules({ asOf: today })` như `decision-leave.service.ts:95-96`.

**5b (#89, `QĐ-116h`) — báo người xin khi IT xóa số tháng lúc kết luận kiểu cấp.** Hiện `termMonthsCleared` chỉ vào audit `ACCESS_REQUEST.ASSESSMENT_COMPLETED`
(`assessment-term-fit.service.ts:36-51`, `assessment-completion.service.ts:147`). Thêm: khi số tháng bị xóa/đổi ⟹ người xin nhận thông báo in-app (dùng mã
thông báo Request sẵn có nếu có tham số phù hợp; nếu không ⟹ mã mới đăng ký đủ 4 nơi như mã khác: `notifications/public/notifications.types.ts`,
`inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts`, chữ vi/en ở `notification-text/*`) và một dòng ở lịch sử Request nếu lịch sử có loại sự kiện phù hợp.

**5c (#90) — dùng lại mã ký hóa đơn đã dùng ⟹ mã hết hạn.** Hiện hóa đơn đã `CONFIRMED` + mã đã tiêu thụ ⟹ `409 PURCHASE_INVOICE.NOT_SUBMITTED` vì kiểm
trạng thái hóa đơn chạy trước `checkChallengeState` (`purchase-invoice-verify-signing.service.ts:135-152`). Sửa: mã của chính hóa đơn đó đã `consumedAt`
⟹ `422 PURCHASE_INVOICE.SIGNING_CODE_EXPIRED` (như mã hết hạn/bị thay). Hóa đơn chưa nộp mà **không** có mã ⟹ vẫn `NOT_SUBMITTED`.

**5d (#85, `QĐ-104g`, SBF-08 B2) — tài khoản khẩn cấp không mở hồ sơ định danh.** Hồ sơ workspace của gói đã khai tài khoản khẩn cấp
(`plan-workspace.service.ts:39-61` `emergencyAccount.identity`) nhưng `usage` không đọc ⟹ dòng `emergency.breakglass@…` trong file Members mở
`UNMATCHED_IDENTITY` và chặn G3 (`vendor-import-people.service.ts:158-196`, `usage-gates.policy.ts:119-134`). Sửa: thêm đọc công khai ở `CatalogApi`
(định danh khẩn cấp theo gói/workspace), import usage **bỏ qua** định danh đó (không mở hồ sơ, không tính vào độ phủ). So khớp không phân biệt hoa thường,
cắt khoảng trắng. Không đổi module catalog ngoài API đọc mới; `arch:check` xanh.

**5e (#91, `QĐ-118d`) — siết quyền đọc phiếu báo lỗi SaaS.** Hiện `visible()` (`saas-issue-view.service.ts:200-207`) cho **mọi** IT Admin đọc chi tiết,
tin nhắn, liên kết tệp. Sửa: IT Admin đọc được khi là **IT phụ trách phòng người báo hoặc người làm thay** (cùng quy tắc `assertActingItAdmin` của
`saas-issue-handling.service.ts`, đã dùng cho đọc tệp ở `evidence/saas-issue-evidence-read.listener.ts:33`); ngoài ra ⟹ `404 NOT_FOUND` (không lộ tồn tại).
Người báo vẫn đọc phiếu của mình. Rà cả **danh sách** phiếu của IT: chỉ phiếu thuộc phòng mình phụ trách/làm thay (nếu danh sách đang rộng hơn ⟹ siết cùng quy tắc).

**5f (#86, Owner 06/12) — chỉ IT phụ trách ứng dụng quyết hồ sơ tài khoản ở hãng.** Hiện `VendorAccountDecisionService.decide`
(`src/modules/usage/vendor-account-review/vendor-account-decision.service.ts:29-45`) chỉ chặn tự quyết hồ sơ về mình (`OWN_DISCREPANCY`); mọi IT Admin quyết
được hồ sơ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY`. Sửa: hồ sơ có `applicationId` và ứng dụng có IT phụ trách (`CatalogApi.getApplicationResponsibleItAdminId`,
`catalog.api.ts:325`) ⟹ chỉ người đó được quyết; người khác ⟹ lý do mới `NOT_IN_CHARGE` (thêm vào `vendor-account-review.errors.ts`, HTTP 403, mã
`VENDOR_ACCOUNT_REVIEW.NOT_IN_CHARGE` ở `vendor-account-review-queue/vendor-account-review.http-errors.ts`, ví dụ OpenAPI). Hồ sơ không có ứng dụng hoặc
ứng dụng chưa có IT phụ trách ⟹ giữ như hiện nay. Kiểm trong transaction sau `lockOpen`, trước `OWN_DISCREPANCY`. Không đổi danh sách đọc.

| # | Mục | Bối cảnh | Kết quả đúng |
| --- | --- | --- | --- |
| VD-21 | 5a | FIN1 có miễn trừ Jira tới 06/03/2027; điều chuyển FIN ⟹ ENG, hoàn tất thu hồi Jira; chạy lượt nhắc | Miễn trừ `endedAt` khác null; không còn trong danh sách miễn trừ của trưởng phòng; không nhắc "sắp hết" |
| VD-22 | 5a | Miễn trừ trên ghế còn mở, chưa tới hạn | Không đổi |
| VD-23 | 5b | IT kết luận gói `K4` cho Request người xin nhập 6 tháng (số tháng bị xóa) | Người xin nhận đúng 1 thông báo; audit cũ vẫn có `termMonthsCleared` |
| VD-24 | 5b | IT kết luận đúng kiểu, số tháng không đổi | Không thông báo thêm |
| VD-25 | 5c | Hóa đơn đã `CONFIRMED` bằng mã M; gửi lại mã M | `422 PURCHASE_INVOICE.SIGNING_CODE_EXPIRED` |
| VD-26 | 5c | Hóa đơn `DRAFT`/`RETURNED` (chưa nộp), gọi ký không có mã hợp lệ cho nó | Vẫn như cũ (`NOT_SUBMITTED` / mã lỗi hiện có) |
| VD-27 | 5d | Hồ sơ workspace ChatGPT khai khẩn cấp `emergency.breakglass@…`; import Members có dòng đó | Không có hồ sơ `UNMATCHED_IDENTITY` cho định danh đó; ghế DES1·ChatGPT giữ `INACTIVE` (G3 không bị chặn) |
| VD-28 | 5d | Định danh lạ khác (không khai) trong cùng file | Vẫn mở `UNMATCHED_IDENTITY` như cũ |
| VD-29 | 5e | ITA2 (không phụ trách ENG) đọc phiếu của ENG1: chi tiết, tin nhắn | `404 SAAS_ISSUE.NOT_FOUND` (mã lỗi hiện có của `SaasIssueError('NOT_FOUND')`) |
| VD-30 | 5e | ITA1 (phụ trách ENG) đọc cùng phiếu; ENG1 đọc phiếu của mình | 200 cả hai |
| VD-31 | 5f | Hồ sơ `NO_ASSIGNMENT` của ứng dụng ChatGPT (IT phụ trách ứng dụng: ITA1); ITA2 quyết | `403 VENDOR_ACCOUNT_REVIEW.NOT_IN_CHARGE`, hồ sơ vẫn `OPEN` |
| VD-32 | 5f | ITA1 quyết cùng hồ sơ (không phải hồ sơ về chính ITA1) | 200 như cũ; hồ sơ về chính người quyết vẫn `403 OWN_DISCREPANCY` |
| VD-33 | 5f | Hồ sơ không gắn ứng dụng (`applicationId` null) hoặc ứng dụng chưa có IT phụ trách | Mọi IT Admin quyết được như hiện nay (không ai bị khóa ngoài) |

Đột biến: MUT-8 bỏ điều kiện "chuỗi không còn mở" (đóng mọi miễn trừ) ⟹ VD-22 đỏ; MUT-9 bỏ thông báo 5b ⟹ VD-23 đỏ; MUT-10 kiểm trạng thái hóa đơn
trước mã ⟹ VD-25 đỏ; MUT-11 bỏ lọc định danh khẩn cấp ⟹ VD-27 đỏ; MUT-12 trả lại `roles.includes('IT_ADMIN')` ⟹ VD-29 đỏ; MUT-13 bỏ kiểm phụ trách 5f ⟹
VD-31 đỏ.

## Bàn giao

`PACKAGE READY — fix/pre-demo-audit-r1 @ <SHA>`: 5 commit (SHA từng task); VD-1…VD-33 ⟹ file › tên test; MUT-1…MUT-13 bảng `file:dòng | lệnh | đỏ/xanh`
(chạy trên worktree tách riêng); CI nhánh run id + kết luận; nightly run id + job `flows`; danh sách `D-n`. Điều phối review rồi mở PR vào `dev`.
