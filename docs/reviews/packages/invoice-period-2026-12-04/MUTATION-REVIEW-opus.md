# Mutation review có trọng điểm — gói hóa đơn từng kỳ (Opus, 05/12/2026)

Skill đã đọc/dùng: `agent-skills:code-review-and-quality` (quy trình review, phân loại mức), `superpowers:verification-before-completion` (mọi kết luận dưới đây có lệnh chạy và kết quả thật).

## Phạm vi và cách làm

- Commit: `31267a3ca` (đầu local `feat/invoice-period-all`: D-7, F-13, N-2), so với `a7ee43747`. Worktree tạm `D:/FPT/FALL2026/Code/mut-inv` (`--detach`), đã gỡ sau khi chạy.
- Baseline: `pnpm jest <nhóm spec> --runInBand` → 58 suite / 569 test xanh.
- 60 đột biến thủ công, mỗi lần một: thay đúng một chuỗi (kiểm tra chuỗi chỉ xuất hiện 1 lần) → `pnpm jest <nhóm> --runInBand --ci --silent` → `git checkout -- <file>`. Không có đột biến nào lỗi biên dịch (mọi lần "chết" đều có test fail thật).
- Nhóm spec mỗi lần chạy (rộng hơn "spec cạnh file" để không đếm nhầm sống sót):
  - G_REQ (322 test): `src/core/subscription-line-ends.spec.ts`, `src/modules/requests/invoice-task`, `src/modules/requests/invoice-task-read`, `src/modules/requests/purchase-invoice`, `src/cli/seed/steps/demo-invoice-period.steps.spec.ts`, `src/modules/dashboards/it-admin`.
  - G_BUDGET (268 test): `src/modules/budgets/shared-pool-line`, `src/modules/budgets/budget-view`, `src/modules/catalog/subscription-line`, `src/modules/catalog/public/seat-ledger.api.spec.ts`.
  - G_PLAN (245 test): `src/modules/catalog/plan`, `src/core/term-limit*`.
- Không chạy integration/e2e/full suite; integration chỉ được đọc bằng grep để phân loại (c).
- Thời gian: cài đặt + generate khoảng 3 phút; baseline 2 phút 8 giây (lần đầu, chưa có cache); 60 đột biến tổng 720 giây (khoảng 12 phút, 5–30 giây mỗi lần).

**Kết quả: 49 chết / 11 sống (điểm đột biến 82 %).** Trong 11 ca sống: 1 tương đương, 1 chỉ integration bao phủ, 9 là lỗ hổng test thật (6 Important, 3 Minor).

## Bảng đột biến

P = `src/modules/requests/purchase-invoice`, T = `src/modules/requests/invoice-task`, R = `src/modules/requests/invoice-task-read`. Dòng tính ở `31267a3ca`.

| id | file:dòng | thay gì | spec | kết quả | phân loại |
|---|---|---|---|---|---|
| M01 | `src/core/subscription-line-ends.ts:13` | dòng chưa đóng `return null` → `continue` | G_REQ | chết | — |
| M02 | `src/core/subscription-line-ends.ts:14` | `closedOn > latest` → `<` | G_REQ | chết | — |
| M03 | `src/core/subscription-line-ends.ts:9` | bỏ lọc `REMOVED` | G_REQ | chết | — |
| M04 | `T/invoice-task.policy.ts:21` | REOPEN bỏ vế `closedReason === 'INVOICED'` | G_REQ | chết | — |
| M05 | `T/invoice-task.policy.ts:26` | `isOverdue` `>` → `>=` | G_REQ | chết | — |
| M06 | `T/invoice-task.policy.ts:18` | bỏ NOT_OWED → CLOSE_ENDED | G_REQ | chết | — |
| M07 | `P/labels/purchase-invoice-labels.policy.ts:92` | P-14 `(!autoRenew \|\| hasSuccessor)` → `!autoRenew` | G_REQ | chết | — |
| M08 | `P/labels/...labels.policy.ts:94` | `month >= endExclusive` → `>` | G_REQ | chết | — |
| M09 | `P/labels/...labels.policy.ts:90` | `month < startDate` → `<=` | G_REQ | chết | — |
| M10 | `P/labels/...labels.policy.ts:98` | bỏ nhánh `!autoRenew && month > endDate` | G_REQ | chết | — |
| M11 | `P/purchase-invoice-missing-periods.policy.ts:49` | bỏ nhánh ANNUAL `paymentDate + lateInvoiceDays` | G_REQ | chết | — |
| M12 | `P/...missing-periods.policy.ts:51` | QUARTERLY `3` → `1` | G_REQ | chết | — |
| M13 | `P/...missing-periods.policy.ts:146` | `paymentDate >= stopsAt` → `>` | G_REQ | chết | — |
| **M14** | `P/...missing-periods.policy.ts:147` | `paymentDate > endsOn` → `>=` | G_REQ | **sống** | (a) Important |
| M15 | `P/...missing-periods.policy.ts:153` | `nextPaymentDate` theo lưới anchor → `addMonths(paymentDate, months)` | G_REQ | chết | — |
| M16 | `P/...missing-periods.policy.ts:189` | `closedOn >= paymentDate` → `>` | G_REQ | chết | — |
| **M17** | `P/...missing-periods.policy.ts:188` | `ledgerOpenedOn <= paymentDate` → `<` | G_REQ | **sống** | (a) Important |
| M18 | `P/...missing-periods.policy.ts:203` | bỏ vế "hóa đơn cả kỳ" (`subscriptionLineIds.length === 0`) | G_REQ | chết | — |
| M19 | `P/...missing-periods.policy.ts:208` | `every` → `some` | G_REQ | chết | — |
| M20 | `P/...missing-periods.policy.ts:107` | `paymentDate > lastDay` → `>=` (requestPaymentPeriods) | G_REQ | chết | — |
| **M21** | `P/purchase-invoice-missing-periods-query.service.ts:78` | bỏ `sub.status !== 'ACTIVE'` | G_REQ | **sống** | (a) Important |
| **M22** | `P/...missing-periods-query.service.ts:113` | `paymentDate > lastDay` → `>=` (stateOfRequestPeriod) | G_REQ | **sống** | (a) Important |
| M23 | `P/...missing-periods-query.service.ts:410` | bỏ `referenceCommitmentMonths !== 12` (K1 năm vào runningGrants) | G_REQ | chết | — |
| **M24** | `P/...missing-periods-query.service.ts:398` | `since = today − K1_TERM_LIMIT_MONTHS` → `− (K1_TERM_LIMIT_MONTHS − 3)` (= cửa sổ 9 tháng cũ) | G_REQ | **sống** | (a) Important |
| M25 | `P/...missing-periods-query.service.ts:229` | `today > dueDate` → `>=` | G_REQ | chết | — |
| M26 | `P/...missing-periods-query.service.ts:439` | `paymentDate <= today` → `<` | G_REQ | chết | — |
| M27 | `P/...missing-periods-query.service.ts:252` | bỏ lọc lịch thuê bao theo IT Admin phụ trách | G_REQ | chết | — |
| M28 | `P/...missing-periods-query.service.ts:383` | lô không tồn tại không còn NOT_OWED | G_REQ | chết | — |
| M29 | `P/...missing-periods-query.service.ts:291` | đọc ngày nghỉ từ `today` thay vì kỳ sớm nhất | G_REQ | chết | — |
| M30 | `T/invoice-task-recipient.service.ts:157` | đảo `inCharge ?? substitute` | G_REQ | chết | — |
| M31 | `T/invoice-task-recipient.service.ts:140` | chủ thuê bao không còn dùng được vẫn nhận | G_REQ | chết | — |
| **M32** | `T/invoice-task-recipient.service.ts:66` | bỏ `if (!usableSelf.has(employeeId)) return []` | G_REQ | **sống** | (a) Minor |
| M33 | `T/invoice-task-recipient.service.ts:170` | phòng ban "thắng" bỏ so `=== employeeId` | G_REQ | chết | — |
| M34 | `T/invoice-task-recipient.service.ts:188` | lô REQUEST bỏ `reqIdSet.has(requestId)` | G_REQ | chết | — |
| M35 | `T/invoice-task-recipient.service.ts:229` | F-13 `every` → `some` | G_REQ | chết | — |
| M36 | `T/invoice-task-recipient.service.ts:230` | F-13 luôn trả `fact.planId` | G_REQ | chết | — |
| M37 | `T/invoice-task-reconcile.service.ts:36` | bỏ bỏ qua hóa đơn mua thêm ghế | G_REQ | chết | — |
| M38 | `T/invoice-task-reconcile.service.ts:70` | REQUEST không kéo theo lô | G_REQ | chết | — |
| M39 | `P/purchase-invoice-submission.service.ts:148` | bỏ gọi reconcile khi nộp | G_REQ | chết | — |
| M40 | `P/confirmation/purchase-invoice-confirmation.service.ts:164` | bỏ gọi reconcile khi trả lại | G_REQ | chết | — |
| M41 | `T/invoice-task-sweep.service.ts:107` | bỏ lọc chỉ K2 cho thuê bao | G_REQ | chết | — |
| M42 | `T/invoice-task-sweep.service.ts:158` | bỏ kiểm lại UNPAID trong giao dịch | G_REQ | chết | — |
| M43 | `T/invoice-task-sweep.service.ts:343` | luôn gửi OPENED, không OVERDUE | G_REQ | chết | — |
| M44 | `R/invoice-task-query.service.ts:69` | GET `/:id` bỏ kiểm người nhận | G_REQ | chết | — |
| **M45** | `T/invoice-task.repo.ts:181` | `page()` bỏ lọc `subjects` (phạm vi IT Admin) | G_REQ | **sống** | (c) integration |
| **M46** | `T/invoice-task.repo.ts:185` | lọc quá hạn `dueOn lt today` → `lte` | G_REQ | **sống** | (a) Minor |
| M47 | `P/purchase-invoice-plan.service.ts:437` | bỏ `facts.outsideTerm` khi gắn cờ | G_REQ | chết | — |
| M48 | `P/subscription-link/...link.service.ts:31` | `hasSuccessor` luôn false | G_REQ | chết | — |
| M49 | `P/subscription-link/...link.service.ts:24` | bỏ `seatPurchaseId === null &&` (OUTSIDE_TERM cho mua thêm ghế) | G_REQ | chết | — |
| M50 | `P/subscription-link/...link.service.ts:174` | bỏ chặn khi kỳ đã có hóa đơn cả kỳ | G_REQ | chết | — |
| M51 | `P/pool-expectation/...expectation.policy.ts:29` | `paymentDate <= today` → `<` | G_REQ | chết | — |
| **M52** | `P/pool-expectation/...expectation.policy.ts:30` | `paymentDate >= startDate` → `>` | G_REQ | **sống** | (b) tương đương |
| M53 | `P/pool-expectation/...expectation.service.ts:231` | anchor `renewalDate ?? endDate ?? startDate` → `startDate` | G_REQ | chết | — |
| M54 | `src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.ts:195` | giá seat-tháng theo tháng → giá hiện tại của dòng | G_BUDGET | chết | — |
| M55 | `.../shared-pool-line-facts.service.ts:444` | `pricesOfMonth(monthStart)` → `monthEnd` | G_BUDGET | chết | — |
| **M56** | `src/modules/catalog/plan/plan.service.ts:283` | D-7 bỏ vế `next.provisioningType === 'K1'` | G_PLAN | **sống** | (a) Minor |
| **M57** | `src/modules/catalog/plan/plan.service.ts:285` | D-7 `.total > 0` → `.total > 1` | G_PLAN | **sống** | (a) Important |
| M58 | `src/modules/catalog/plan/plan.service.ts:279` | bỏ vế `current.referenceCommitmentMonths !== 12` | G_PLAN | chết | — |
| M59 | `src/modules/catalog/plan/plan.service.ts:247` | bỏ gọi `assertK1CommitmentChangeAllowed` | G_PLAN | chết | — |
| M60 | `src/modules/catalog/plan/plan.service.ts:184` | bỏ `assertK1MonthlyOnly` khi tạo gói | G_PLAN | chết | — |

## Phân tích từng đột biến sống

### Important: logic tiền, kỳ hoặc quyền đang dùng, không có test nào bắt được

**M24: cửa sổ `since` của `runningGrants` không có test.** Nhánh này đổi `K1_TERM_LIMIT_MONTHS` từ 9 lên 12. Đột biến đưa cửa sổ về 9 tháng mà vẫn xanh. Spec chỉ khẳng định `maxTermMonths` và `departmentIds` của `completedTermGrants`, không khẳng định `since`. Nếu sai, khoản cấp K1 12 tháng hoàn tất 10–12 tháng trước sẽ không còn sinh kỳ thiếu hóa đơn hay tác vụ cho các tháng cuối. Đường chạy: job sweep và màn kỳ thiếu hóa đơn (reachability current).
- Test đề xuất (`purchase-invoice-missing-periods-states.service.spec.ts`): *"reads K1 grants completed up to 12 months back"*. Đầu vào: `today = '2026-12-20'`, timezone `Asia/Ho_Chi_Minh`. Kỳ vọng: `completedTermGrants` được gọi với `since = instantAtWallClock({ date: '2025-12-20', msOfDay: 0 }, tz)`. Thêm một ca hành vi: khoản cấp `grantCompletedAt` 2026-02-03, `termMonths: 12`, còn ghế, chưa có hóa đơn ⟹ `unpaidPeriods()` có kỳ `paymentDate 2026-11-03`.

**M21: thuê bao không còn ACTIVE vẫn bị coi là đang nợ.** Không spec nào dựng thuê bao khác `ACTIVE` cho `periodStates`. Nếu bỏ điều kiện này, khi thuê bao bị hủy hoặc hết hạn, tác vụ OPEN của nó không còn về `CLOSE_ENDED` khi reconcile hay sweep, nên vẫn mở và tiếp tục báo quá hạn.
- Test đề xuất (`...missing-periods-states.service.spec.ts`): *"marks keys of a non-ACTIVE subscription NOT_OWED"*. Đầu vào: thuê bao `status: 'CANCELLED'` (hoặc `EXPIRED`), các trường khác như `s-shifted`, key `paymentDate` đúng lưới. Kỳ vọng: `NOT_OWED`. Thêm một ca sweep: task OPEN của thuê bao đó ⟹ `markDone(..., 'ENDED')`.

**M57: D-7 chưa có test với đúng 1 khoản cấp đang chạy.** Spec chỉ dùng `runningGrantsTotal` bằng 0, 2 hoặc 3, nên `> 0` và `> 1` không phân biệt được. Nếu ngưỡng sai, gói K1/12 có đúng một khoản cấp đang chạy vẫn đổi sang tháng được, và khoản cấp đó bắt đầu sinh kỳ hóa đơn tháng (M23 cho thấy `runningGrants` đọc lại kỳ hạn của gói).
- Test đề xuất (`plan.service.spec.ts`): đổi `it.each` "blocks …" sang `runningGrantsTotal = 1`, hoặc thêm ca *"blocks with exactly one running grant"*. Kỳ vọng: `PlanK1AnnualHasRunningGrantsError`, `update` không được gọi.

**M17: chưa có ca dòng mở đúng ngày thanh toán (`ledgerOpenedOn === paymentDate`).** Fixture `liveLineIdsOn` có dòng `opened-after` (11-06) nhưng không có dòng mở đúng 11-05. Nếu sai, một dòng thêm vào đúng ngày gia hạn bị loại khỏi danh sách dòng sống. Khi đó một hóa đơn theo dòng không gồm dòng ấy vẫn được tính là phủ kỳ (`COVERED`), tác vụ bị đóng INVOICED dù kỳ còn thiếu tiền.
- Test đề xuất (`purchase-invoice-missing-periods.policy.spec.ts`): thêm `{ id: 'opens-on-day', closedReason: null, ledgerOpenedOn: '2026-11-05', closedOn: null }` vào fixture có sẵn ⟹ có trong kết quả. Thêm ca `periodCoverage`: live `['a','opens-on-day']`, hóa đơn chỉ `['a']` ⟹ `false`.

**M14: chưa có ca kỳ thanh toán rơi đúng ngày `endsOn`.** Test "stops after endsOn" dùng `endsOn 2026-11-30` và kỳ 11-27, nên không chạm biên. Theo `liveLineIdsOn`, `closedOn` là ngày cuối còn dùng (bao gồm), nên kỳ rơi đúng `endsOn` vẫn phải trả. Nếu đổi `>` thành `>=`, kỳ đó biến mất khỏi danh sách thiếu hóa đơn, và tác vụ của nó bị đóng ENDED.
- Test đề xuất: `subscriptionPaymentPeriods({... renewalDate: '2026-12-27', notBefore: '2026-10-01', until: '2027-01-31', endsOn: '2026-11-27' })` ⟹ `['2026-10-27', '2026-11-27']`.

**M22: chưa có ca kỳ K1 rơi đúng `lastDay` trong `periodStates`.** `requestPaymentPeriods` có test biên (M20 chết), nhưng `stateOfRequestPeriod` thì không. Nếu sai, reconcile hay sweep sẽ đóng nhầm task tháng cuối là ENDED, dù danh sách thiếu hóa đơn vẫn hiện tháng đó. Hai đường đọc sẽ lệch nhau.
- Test đề xuất (`...missing-periods-states.service.spec.ts`): ghế `expectedEndDate: '2026-11-05'`, key REQUEST `paymentDate: '2026-11-05'`, chưa có hóa đơn ⟹ `UNPAID`. Key `2026-11-06` (nếu nằm trên lưới) ⟹ `NOT_OWED`.

### Minor

**M32: test có tồn tại nhưng không phân biệt được.** Test "returns empty when employee is not a usable IT Admin" có, nhưng với `IT_DEAD` mọi mock (thuê bao, lô, phòng ban) đều rỗng, nên bỏ cổng usable thì kết quả vẫn `[]`. Rủi ro thấp: một IT Admin đã bị vô hiệu hóa thường không còn token hợp lệ. Dù vậy, đây là cổng quyền nên cần test thật.
- Test đề xuất: `getResponsibleSubscriptionIds.mockResolvedValue(['sub-1'])`, `getResponsibleLotIds.mockResolvedValue(['lot-1'])` ⟹ `subjectsOf(IT_DEAD)` vẫn `[]`, và `getResponsibleSubscriptionIds` không được gọi.

**M46: biên lọc `overdue=true` (`dueOn < today`) chưa được ghim.** Integration dùng `dueOn` 2020 và 2099 nên không chạm biên. Chỉ ảnh hưởng hiển thị và lọc: task có `dueOn == today` sẽ lệch với `isOverdue` và với cờ `overdue` của mapper.
- Test đề xuất (`invoice-task.repo.spec.ts`): `page({ subjects: null, overdue: true, overdueOn: '2026-12-05' })` ⟹ `findMany` nhận `where.AND` chứa `{ state: 'OPEN', dueOn: { lt: <2026-12-05> } }`. Có thể thêm ca `overdue: false` chứa `gte`.

**M56: D-7 chưa có ca đổi loại gói.** Không có test đổi gói K1/12 sang loại khác (K4, K5…, khi kỳ hạn bị xóa thành `null`) lúc có khoản cấp đang chạy. Nếu bỏ vế `next.provisioningType === 'K1'`, trường hợp này sẽ bị chặn nhầm bằng lỗi `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`. Không chạm tiền; chỉ là thông báo lỗi sai và quy tắc không được ghim.
- Test đề xuất: `setup({ provisioningType: 'K1', referenceCommitmentMonths: 12 }, 'SAAS', 2)` rồi `update(..., { provisioningType: 'K4' })` ⟹ không ném lỗi D-7, và `openAssignmentsOfPlans` không được gọi. Kết quả phụ thuộc quy tắc đổi loại hiện hành; Owner xác nhận kỳ vọng trước khi viết.

### (c) Chỉ integration bao phủ, không tính là lỗ hổng

**M45: `InvoiceTaskRepo.page()` bỏ lọc `subjects` (danh sách của IT Admin thấy cả task không phải của mình).** Unit `invoice-task.repo.spec.ts` không khẳng định mệnh đề `where`, nhưng `test/integration/requests/invoice-tasks.integration-spec.ts` (ca "scopes IT_ADMIN to own tasks … IT2 list not contain overdueTaskId") bắt được. Vì đây là lọc quyền, vẫn nên thêm 1 unit rẻ: `page({ subjects: [{kind:'SUBSCRIPTION', id:'s1'}] })` ⟹ `where.AND` chứa `{ OR: [{ subjectKind: 'SUBSCRIPTION', subjectId: 's1' }] }`.

### (b) Tương đương

**M52: `billingDayOf` đổi `paymentDate >= startDate` thành `>`.** Khi `paymentDate == startDate`, `fallback` cũng ra `startDate`: nếu `serviceMonth < startDate` thì fallback là `startDate`; nếu `startDate` là ngày 01 thì `serviceMonth == startDate`. Hai nhánh cho cùng giá trị, nên hành vi không đổi.

## Kết luận

- Các vùng được test bảo vệ tốt (mọi đột biến đều chết):
  - bảng chuyển trạng thái task (`nextState`, `isOverdue`);
  - cờ OUTSIDE_TERM (P-14, cả `hasSuccessor` và miễn cho mua thêm ghế);
  - `periodDueDate` (ANNUAL, QUARTERLY);
  - `periodCoverage`;
  - người nhận và F-13;
  - nối reconcile khi nộp hoặc trả hóa đơn (F-2), sweep (K2-only, kiểm lại trong tx, OVERDUE);
  - quyền GET `/:id`;
  - giá seat-tháng theo tháng (L3);
  - D-7 nhánh chính và `assertK1MonthlyOnly`.
- Lỗ hổng tập trung ở **biên ngày** (M14, M17, M22), ở **cửa sổ 12 tháng vừa đổi** (M24), ở **trạng thái thuê bao** (M21) và ở **biên số lượng của D-7** (M57). Code hiện tại đúng ở cả 6 chỗ này; vấn đề là nếu có ai sửa sai thì CI vẫn xanh.
- Đề xuất: một gói nhỏ chỉ thêm test, khoảng 9 ca như trên, không sửa code sản phẩm. Ưu tiên M24, M21, M57.
