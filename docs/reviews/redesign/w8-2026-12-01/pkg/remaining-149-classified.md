# 149 test còn đỏ (CI 46557347895, HEAD 46a8fe8a4) — phân loại A/B/C/D/E

Phạm vi: chỉ đọc code, không chạy test, không sửa repo. Dữ liệu: `NOTE MD/CodexCron/w8-ci-46557347895/` (`failures.json`, `failed.log`).
`[n]` là chỉ số trong `failures.json` (0..148). Tên test ghi dạng rút gọn (phần cuối chuỗi `›`); tên đầy đủ nằm ở `failures.json[n].name`.

Skill Preflight: không đọc `SKILL.md` nào cho lượt này (việc đọc/đối chiếu code thuần túy theo prompt); không tuyên bố đã dùng skill nào. Việc phân tích được chia cho 4 fork đọc song song theo thư mục, rồi tôi đối chiếu và thống nhất nhãn (chi tiết ở mục "Điều chỉnh khi gộp").

Định nghĩa dùng ở đây:
- A: premise của test còn đúng, setup không thỏa luật hiện hành. B: source và QĐ khớp nhau, test còn kỳ vọng luật cũ. C: source mâu thuẫn QĐ/SPEC hoặc trả 500 cho lỗi domain. D: test kiểm luồng đã bị QĐ bỏ (ứng viên xóa, cần Owner duyệt). E: kết quả phụ thuộc đồng hồ/thời gian chạy.

## 1. Bảng tổng

| Bucket | Số test |
| --- | --- |
| A fixture/harness | 80 |
| B stale expectation | 43 |
| C source bug | 1 |
| D retired flow | 18 |
| E clock/flaky | 7 |
| Tổng | 149 |

| Nhóm thư mục | Tổng | A | B | C | D | E |
| --- | --- | --- | --- | --- | --- | --- |
| budgets + personnel + optimization + usage | 32 | 20 | 5 | 0 | 0 | 7 |
| catalog + organization | 41 | 17 | 11 | 0 | 13 | 0 |
| licensing (nhóm 1) + devices | 38 | 18 | 17 | 1 | 2 | 0 |
| licensing (nhóm 2) + requests | 38 | 25 | 10 | 0 | 3 | 0 |

Nguyên nhân gốc lặp lại nhiều nhất (đã đọc code):
- 403 `PROVISIONING.NOT_IN_CHARGE` (hoặc `NOT_IN_CHARGE` của offboarding/device/saas-issue): `h.grant/claim/complete/revoked/lockAccount/revokeRights` mặc định dùng `h.it1` (`test/support/provisioning-harness.ts:232`, `offboarding-harness.ts:166,171`), trong khi phòng test tạo bằng `departmentWithHead`/`departmentWithUnit` không có `it_admin_employee_id` (chỉ phòng seed có it1: `seat-baseline-harness.ts:107-110`). Nguồn kiểm: `src/modules/licensing/provisioning/tasks/provisioning-task-frame.service.ts` (`requireActingItAdmin`, quanh dòng 132-175), `offboarding-frame.service.ts:76-130`, `department.policy.ts:124-142` ("No common queue fallback"). Luật: QĐ-118d/e/g. Sửa chung: `h.setItAdminInCharge(dept, it1)` (`request-harness.ts:299`) trong factory của phòng. Mã 403 cụ thể chỉ có trong log ở [84]; các ca còn lại suy ra từ code (chưa xác minh bằng body log).
- 500 `seat_changes_request_id_fkey`: `FakeGrantGate` (`provisioning-harness.ts:65-69`) chỉ giữ UUID trong Map, không có hàng `access_requests`; mua seat ghi `seat_changes.request_id` (`seat-ledger.repo.ts:97`) nên vi phạm FK. Log có 22 lần chuỗi `seat_changes_request_id_fkey`. Đây là nợ fixture (đã ghi ở `pkg/t3.md`), không phải source bug.
- K1 không có bản ghi thuê bao (QĐ-115m): `seat-target.service.ts:145` trả `ofPlan` (`subscriptionId: null`, `purchasedQuantity: null`), stock-summary không có dòng K1 (`subscription-granting.repo.ts:266-272`), POST thuê bao K1 trả `SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION`.
- `PATCH /subscriptions/:id` đổi `purchasedQuantity` trả 409 `SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER` (`subscription.policy.ts:346`, gọi ở `subscription-change.service.ts:92`; QĐ-115f).

## 2. Danh sách C (source bug)

| # | Test | file:line và trigger | Reachability |
| --- | --- | --- | --- |
| [102] | `provisioning-grant-http`: "takes the subscription of the plan when a K1 or K2 grant names none; refuses one of another plan..." | Trigger: IT phụ trách gửi POST cấp (provisioning-tasks) với `requestId` hợp lệ của plan A và `subscriptionId` của thuê bao K2 đang hoạt động của plan B. `src/modules/catalog/subscription/seat-target.service.ts:144` đặt `targetPlanId = requestedPlanId ?? subscription.planId` nên target mang plan A; `:192` (`if (!line) return { subscriptionLineId: null, purchasedQuantity: subscription.purchasedQuantity }`) coi thiếu dòng của plan A trong thuê bao B là bình thường thay vì từ chối; do đó phép kiểm `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.ts:461` (`target.planId !== plan.planId` -> `PLAN_MISMATCH`) không thấy lệch. Assignment (planA, subscriptionB) đi tới DB và bị chặn bởi `license_assignments_subscription_of_plan` (SQLSTATE 23514) nên API trả 500 thay vì 422. Hợp đồng `provisioning-tasks.controller.ts:102` khai 422 `PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH`. Log: `failed.log` dòng 5725 và 5734. | hiện tại (đi qua API công khai, không cần dữ liệu cũ; DB vẫn chặn nên không ghi dữ liệu sai). Trùng S-1 trong `pkg/t3-src-bugs.md` (D-30). Lưu ý: đây là mất hợp đồng lỗi (500 thay 422), không mâu thuẫn một QĐ cụ thể. |

Không còn mục C nào khác. Các nghi vấn đã xem và không xếp C:
- [96] `k4-key-pool-grant`: K4 hết khóa, không gửi `purchase`, trả 404 `SUBSCRIPTION.NOT_FOUND` (`chooseK4AccountLot` trả null) trong khi test đòi 409 `LICENSE_ASSIGNMENT.SEAT_CAPACITY`. Doc API `Docs/Figma UI-UX/API-Integration/flows/provisioning-grant.md:398-399` ghi 404 là hợp lệ cho "gói chưa có thuê bao/lô nào cấp được hôm nay" và 409 SEAT_CAPACITY chỉ khi `subscriptionId` được chọn hết chỗ nên xếp B; SPEC cho K4 không nói rõ (chưa xác minh).
- `usage-device-scope` (5 test): `judgeDeviceActor` (`src/modules/devices/devices-custody.policy.ts:~76-100`) đòi actor acting cả phòng người giữ cũ lẫn phòng người nhận khi đổi người giữ. QĐ-118i viết "phòng của người đang giữ (giao: phòng của người nhận)" nên đọc theo hai cách; xếp A. Nếu Owner chốt chỉ cần một phòng thì 5 ca này chuyển thành C, nhãn "lý thuyết".
- Mã không tới được hoặc đã chết, chỉ dọn dẹp (lý thuyết, không phải C): `SubscriptionChangeGuard.assertNotBelowOccupied` (`subscription-change-guard.service.ts:59-69`, bị `assertUpdateWritesNoRetiredField` chặn trước), `makePrimary` (`subscription-pool.service.ts`), `ProvisioningAnotherItAdminNeededError` (chỉ còn mapping/example ở `provisioning.http-errors.ts:180,257`), comment đầu `assessment-queue-reach.service.ts` lệch hành vi hiện tại.

## 3. Chi tiết theo file

### budgets

#### test/integration/budgets/commitment-release-by-day.integration-spec.ts — 7 — E
Gốc: `approved()`/`approvedWithTerm()` (dòng 60-80) ép `amount_months = 12` bằng SQL rồi duyệt chi theo ngày thật (CI chạy 01/12). Commitment K2 chỉ giữ các lát tháng bắt đầu từ ngày nghiệp vụ lúc duyệt (`spend-effects.service.ts:128-146`: `today = businessToday(now)`, `countMonthlySeats(start, ends, year)`), nên lát chỉ có tháng 12; `monthlyLateGrantBreakdown`/`monthlyRevocationBreakdown` (`seat-release.policy.ts`) cho release 0 trong khi expected tính "từ tháng 1" (ví dụ dòng 194). Test chỉ đúng khi ngày chạy đủ sớm trong năm (tức tháng 1), nên kết quả phụ thuộc đồng hồ. Fix một dòng: bọc `approved()` bằng `pretendBusinessToday(h.ctx.app, `${h.year}-<ngày duyệt>`)` rồi mới pretend ngày cấp (như ca B-C1 long-term ở dòng ~366; [5]-[7] qua `seatGrantedOn` dòng 456-480 cũng duyệt ngày thật trước khi pretend). Ghi chú: fix là fixture, nên có thể gộp vào A nếu coi "clock fixture" là A; tôi giữ E vì bằng chứng là phụ thuộc ngày chạy.
- [1] M-10: a K2 seat granted after its commitment began gives back the months and the days before the grant (expected "11000000", nhận "0")
- [2] a request to go on using with months of use counts its months from the day after the end it renews (15/06, 15/07, 15/08)
- [3] a request to go on using of the chain gives back its own months; the request before it only what is left of its own
- [4] B-C1: a K2 seat of a request with months of use granted late gives back nothing before the months its end counts back to
- [5] a K2 seat granted late whose term the contract cut gives back the month of the three held (approved 15/03, granted 01/04, ends 20/05)
- [6] a K2 seat granted late on the 25th gives back the days of that month before the grant
- [7] the money held for a seat whose person is transferred goes back from the day of the transfer by the same months

#### test/integration/budgets/spend-commitment-lifecycle.integration-spec.ts — 1 — A
Gốc: `example()` (dòng 66-71) dùng `departmentWithHead`, không đặt IT phụ trách; `h.grant` (dòng 121) bằng it1 bị 403 (QĐ-118d). Fix: `h.setItAdminInCharge(u.department, it1)` trong `example()`.
- [15] a grant that fails: keeps the commitment while the grant is only failing, and gives all of it back when the IT Admin closes it as failed

#### test/integration/budgets/spend-commitments.integration-spec.ts — 1 — A
Gốc: `unit()` (dòng 50-54) không đặt IT phụ trách; `h.grant` dòng 128 bị 403. Fix: `setItAdminInCharge` trong `unit()`.
- [36] QĐ-97c: leaves Finance nothing to record or confirm, and the IT Admin can grant it at once (AC-2)

#### test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts — 3 — A
Gốc: `grantedAgain` (dòng 181-187) cấp cho người đã sang phòng `dest` (IT phụ trách it2, `destination()` dòng 190-195) nhưng gọi `h.grant` với actor mặc định it1; hai test đầu của file (grant ở phòng nguồn) pass. Fix: `h.grant({ requestId: sent.id, subscriptionId }, it2)`.
- [16] R-49: given again on the same subscription in the grace, the commitment of the old right is not given back again
- [17] R-49 on a transfer from before the release: the grant that ends the old right gives its commitment back once
- [18] R-49 and the commitment of the next year

### catalog (+ organization)

#### test/integration/catalog/application-retirement-http.integration-spec.ts — 1 — A
Gốc: 6 người ở P-DES, primary là E-A1 (`h.department('P-DES', a1Employee)`, dòng 123-124) nhưng `h.grant` mặc định it1, nên 403 trước khi tới kiểm 409 APPLICATION_RETIRED (log: expected 409 got 403, dòng 341). Fix: đặt `h.it1.employeeId` làm primary của P-DES.
- [61] takes no seat under a retired application, from a request or from a baseline file

#### test/integration/catalog/contract-link-integrity.integration-spec.ts — 4 — A x3, B x1
Gốc: (a) helper `withoutProfile` xóa `plan_workspace_profiles` (bảng cũ), hồ sơ thật nằm ở `workspaces`, nên đổi K2->K1 dừng ở `PLAN.WORKSPACE_PROFILE_BLOCKS_TYPE_CHANGE` (`plan.service.ts:241-249`; log [37]) thay vì `CONTRACT_LINKS`; luật CONTRACT_LINKS còn nguyên (trigger `plans_keep_children_valid`, migration w3_license_lots:476-487). (b) QĐ-115au: liên kết hợp đồng chỉ còn cho K2 (`contract-fields.policy.ts:178` `ContractSubscriptionNotK2Error`; trigger `contract_subscriptions_shared_stock_only`, migration 20261203000200_w3_license_lots:527-530). Fix: `withoutProfile` xóa owner của workspace (`primary_owner_employee_id = NULL`, xóa `workspace_admins` OWNER) thay vì bảng cũ; bỏ nửa K4 của [38].
- [37] refuses a plan that becomes K1 while a subscription of it rests on a contract: 409 CONTRACT_LINKS — A
- [38] refuses the same for K3 by the row, and for a K4 plan that leaves — B (QĐ-115au: `linkSubscription(contract, k4)` nay 422)
- [39] lets the plan change again once the subscription is unlinked — A
- [40] does not look at a plan that no contract holds — A

#### test/integration/catalog/seat-baseline-contracts.integration-spec.ts — 4 — B x2, A x2
- [32] CatalogApi names the plan, the application and the seats bought of a subscription — B: `findSeatTarget` nay trả thêm `keyBinding, monthlyUnitPriceMinor, referenceCommitmentMonths, responsibleItAdminEmployeeId, seatCounting, subscriptionLineId` (`catalog.types.ts:25-58`; QĐ-115d/e/g/q); `toEqual` thiếu 6 khóa (diff log: Received +6). Fix: thêm khóa vào expected.
- [34] names an internal plan, which has no subscription and no seats bought — B: cùng lý do, 4 khóa thừa.
- [33] says the seats bought are not known while the subscription has no quantity — A: tạo thuê bao cho plan K1 qua POST nên 422 `K1_HAS_NO_SUBSCRIPTION` (QĐ-115m). Fix: dùng plan K2 draft không quantity hoặc `insertLegacySubscription`.
- [35] locks the subscription FOR UPDATE until the transaction ends, so a change of its seats waits — A: "writer" là PATCH `purchasedQuantity` trả 409 ngay (patched=true sau 400ms). Fix: writer khác khóa hàng `subscriptions` (chưa xác minh writer nào; `subscription.repo.ts:273` `lock` FOR UPDATE do `lockFresh` của PATCH dùng).

#### test/integration/catalog/seat-guards-http.integration-spec.ts — 10 — D x5, A x4, B x1
Gốc: luật "số seat không xuống dưới seat đang giữ" qua PATCH đã bị bỏ (QĐ-115f); `assertNotBelowOccupied` không còn tới được từ HTTP vì `assertUpdateWritesNoRetiredField` ném trước (`subscription-change.service.ts:92` so với `:140`). Luật chuyển sang `seat_changes_below_occupancy` / `SEAT_LEDGER.BELOW_OCCUPANCY`, đã có spec riêng (`test/integration/licensing/seat-ledger-below-occupancy.integration-spec.ts:70,86,126`, `subscription-quantity-change-http.integration-spec.ts:24`). `OVERNIGHT-DECISIONS` D-21 đã ghi các ca PATCH cũ là nợ còn đỏ, không xóa ngoài 16 ca T7.
- [84] US-04-03 AC-5: the number of seats cannot go under the assignments that hold one — D (đồng thời đỏ ở fixture: `h.granted` bằng it1 -> 403 `PROVISIONING.NOT_IN_CHARGE`, log dòng 259)
- [85] does not count an assignment that failed, one that ended, or one of another subscription — D (cách đếm seat đã giữ có được spec ledger phủ hay chưa: chưa xác minh)
- [86] counts an assignment that begins later, which will hold its seat from that day — D
- [87] lets a subscription with no seats bought yet have them set, with nothing to compare — D
- [88] a cut of the seats waits for a grant that is being made, and then counts it — D (thay bằng `seat-ledger-below-occupancy.integration-spec.ts:126`)
- [89] AC-6: a draft takes no seat, from a request or from a baseline file — A: `h.grant` bằng it1, không phải IT phụ trách P-DES, 403 trước 422 `SEAT_TARGET.SUBSCRIPTION_DRAFT`. Fix: it1 làm primary P-DES.
- [90] takes a seat as soon as the draft is complete, and a plan with no subscription is never a draft — B: PATCH gửi `responsibleItAdminEmployeeId` bị `z.strictObject` từ chối 422 (`subscription.dto.ts:~84-125`, QĐ-118f: đổi người phụ trách chỉ SA qua `subscription-responsible.controller.ts:29-30`; mã 422 suy từ DTO, chưa xác minh bằng log). Fix: bỏ trường khỏi body.
- [91] AC-9: the suggestion to consider a K2 plan — shows it from three different people on K1 plans, and not before — A
- [92] counts people, not assignments, and leaves out what ended, failed or sits on a K2 plan — A
- [93] is a hint only: saving and granting go on as usual — A
  ([91]-[93]: `insertAssignment` K1 `subscription_id = NULL` thiếu `personal_commitment_months`/`billing_anchor_on`, trigger `license_assignments_k1_terms` 23514 (migration 20261203000300_w3_personal_rights_allocations:15-31; log "A personal right of a K1 plan names its months..."). Fix: thêm hai cột (1, ngày from) vào INSERT khi plan K1; QĐ-115m.)

#### test/integration/catalog/shared-pool-subscription-http.integration-spec.ts — 10 — B x5, D x4, A x1
- [116] stores a year paid by the month ...; a perpetual purchase takes none — B: POST PERPETUAL nay `SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT` (QĐ-115n; `assertDeclarable` xét kind trước), test đòi `COMMITMENT_TERM_NOT_ALLOWED`.
- [117] R-E01: a K1 plan is for one month and paid by the month — B: nay `SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION` (QĐ-115m; log Expected K1_MONTHLY_ONLY, Received K1_HAS_NO_SUBSCRIPTION).
- [118] Q-09: a new write names only MONTHLY or ANNUAL, a stored quarterly cycle is read with a warning — B: QUARTERLY/OTHER nay `VALIDATION_ERROR` (QĐ-115o, `declarableBillingCycle`); nửa sau còn dùng `h.changeSeats` (PATCH retired) nên cũng phải sửa.
- [119] is needed to complete a draft, and a draft may be given the person before it — B: PATCH `{responsibleItAdminEmployeeId}` 422 (DTO strict, QĐ-118f; chưa xác minh bằng log). Fix: gán người bằng route SA `subscriptionResponsibleItAdminChange`; nửa đầu (`complete` -> `RESPONSIBLE_REQUIRED`) còn đúng.
- [121] lets the person who answers be changed alone on an old K1 subscription (F-009) — B: tạo K1 qua POST 422 (QĐ-115m) và PATCH người phụ trách bị bỏ (QĐ-118f); premise dữ liệu cũ dựng được bằng `insertLegacySubscription`, nhưng thao tác đổi người nay chỉ qua SA.
- [120] refuses the update that makes a draft active when the person stored lost the role — D: trigger là PATCH `purchasedQuantity` (409 `SEAT_COUNT_VIA_LEDGER`); hướng `complete` đã có `it.each` bên cạnh (không nằm trong 149 đỏ).
- [122] is left empty on data older than the rule: it is read and changed as before, with a warning — A: bước "changed" dùng `h.changeSeats` (PATCH seat 409); premise còn đúng. Fix: đổi bằng PATCH trường khác (vd. `vendorMinimumSeats`).
- [123] takes the flag off the one that had it, and one is the most there is — D: `isPrimaryForPlan:true` nay 422 `SUBSCRIPTION.PRIMARY_RETIRED` (`subscription.policy.ts:347`); thêm nữa `makeTwo` tạo hai kỳ ANNUAL cùng plan cùng workspace nên 409 `DUPLICATE_PLAN` (QĐ-115c/116ag; `subscription-pool.service.ts:~245-252`). Đã có `test/http/catalog/subscriptions.http-spec.ts:163` cho PRIMARY_RETIRED.
- [124] leaves exactly one primary when two are set at the same moment, and never a 500 — D (như [123])
- [125] is refused to a draft and to a period a later one continues — D (như [123]; PRIMARY_NOT_ELIGIBLE nằm sau cổng PRIMARY_RETIRED, không tới được)

#### test/integration/catalog/subscription-constraints.integration-spec.ts — 3 — A
Gốc: `insert(complete())` ghi TERM ACTIVE không có `monthly_unit_price_minor`, vi phạm CHECK `subscriptions_active_term_monthly_price` (migration 20261201000000_w3_monthly_price:103). Fix: thêm cột `monthly_unit_price_minor` vào INSERT của helper và INSERT thô ở [81].
- [79] stores a draft with nothing known and a complete subscription
- [80] makes a per-seat plan need the quantity to be active, and lets a flat-rate plan do without (trigger) — sau khi thêm giá, kỳ vọng null cho plan phẳng còn đúng hay không: chưa xác minh (không thấy trigger DB cấm chèn thuê bao cho plan K1, chỉ service cấm)
- [81] QĐ-111an: an active subscription priced in dong with the snapshot of the same currency satisfies every constraint

#### test/integration/catalog/subscription-owner-and-milestone-http.integration-spec.ts — 2 — A x1, D x1
- [138] a subscription has no owner department (QĐ-113g): refuses a department a caller names — A: `plan({type:'K1'})` + `subscription(planId)` 422 `K1_HAS_NO_SUBSCRIPTION`; đổi sang plan K2 (premise `ownerDepartmentId` bị strictObject từ chối không phụ thuộc loại plan).
- [139] F5: a K1 term has no point of adjustment, so its alerts are empty — D: luồng khai thuê bao K1 đã bỏ (QĐ-115m). Muốn giữ hợp đồng đọc cho hàng K1 cũ thì dựng bằng `insertLegacySubscription` (alert của hàng K1 cũ còn đọc được qua API: chưa xác minh).

#### test/integration/catalog/subscription-vendor-admins-http.integration-spec.ts — 5 — D x3, A x2
- [21] activating (QĐ-110k): asks nothing of a K4 plan with no admin console (201), and asks it of one with (422 until the profile is whole) — D: declare PERPETUAL nay 422 `PERPETUAL_IS_LICENSE_LOT` (QĐ-115n); cổng admin cho K4 nằm ở tạo lô (`license-lot-create.service.ts:124`; có spec riêng hay chưa: chưa xác minh).
- [22] asks nothing of a K1 plan — D (QĐ-115m)
- [25] is quiet for a plan that needs no admins: empty list, no email, no flag — D (dùng K1, QĐ-115m; đối chứng nên dựng bằng K4 không console qua lô)
- [23] flags the email missing, and the admins below two when one of them has left; the subscription still reads and changes — A: hành động "changes" là `h.changeSeats` (PATCH 409). Fix: đổi một trường khác; premise còn đúng.
- [24] answers a subscription older than the rule (no profile) with no admins and both flags, and does not block it — A (như [23])

#### test/integration/organization/department-contract-http.integration-spec.ts — 2 — B
Gốc: wire phòng có thêm `itCoverage`, `itSubstitute` (`department.dto.ts`, `department-query.service.ts`; QĐ-118e). Fix: thêm hai khóa vào `LIST_KEYS`/`PROFILE_KEYS` và giá trị trong `toEqual`.
- [140] answers a new department with the exact profile wire
- [141] pages the list in code order with the exact pagination, and searches code and name ignoring case

### devices

#### test/integration/devices/devices-stop-request.integration-spec.ts — 4 — B x3, A x1
Gốc: QĐ-118d/g/i: chỉ IT phụ trách phòng hoặc người SA chỉ định làm việc máy; thông báo không còn gửi "mọi IT Admin" mà gửi IT phụ trách, chưa có thì SA (`stop-request-completion.service.ts` `requireActingItAdmin`; `stop-request-notifier.service.ts:57,69-70`).
- [9] US-09-04 AC-3, AC-7, AC-12: any IT Admin completes it ... — B: it2 không phụ trách phòng seed (it1 phụ trách, `devices-harness.ts:127`) nên 403; premise "any IT Admin" bị QĐ-118d bỏ. Fix: it2 là IT phụ trách (hoặc dùng it1), giữ assertion `handledBy/selfHandled=false`.
- [10] AC-7: an IT Admin who holds a machine asks and completes it themselves — A: premise tự thực thi (QĐ-118h) còn đúng nhưng it2 chưa là IT phụ trách. Fix: đặt it2 làm primary/substitute trước khi complete, restore sau.
- [11] FX-T9c: when nobody is in charge, every IT Admin who can act is told, and not the holder — B: (1) `inCharge(null)` rồi `h.active` dùng it1 tạo máy nên 403 (`devices-harness.ts:319-341`); (2) kỳ vọng "it1 và it2 đều được báo" bị QĐ-118g thay bằng SA. Fix: đăng ký máy trước khi bỏ IT, recipient = SA.
- [12] FX-T9c Review 2: an IT Admin who asks for their own machine is not told; the other IT Admins who can act are — B: `inCharge(it2)` làm it1 hết phụ trách nên tạo máy 403; `told toContain(it1)` stale (holder it2 bị loại, fallback SA). Fix: tạo máy bằng IT đúng phòng, recipients = [SA].

### licensing

#### test/integration/licensing/department-software-list-http.integration-spec.ts — 3 — A, D, D
Nguồn: `department-software-access.service.ts:20-21,93,119` (acting scope = IT phụ trách hoặc substitute, "never the common queue").
- [65] the list of my department (P17): is the list of the department the caller is placed in, and nobody names another — A: `orphan` không có IT phụ trách, setup dùng `h.it1` để `change` nên 403. Fix: `setItAdminInCharge(orphan, it1)`.
- [66] changing the list (P16): falls to every IT Admin while nobody who can act is in charge of the department — D: tiêu đề là luật cũ (QĐ-118d "bỏ IT Admin khác xử lý thay"), nguồn trả 403 OUT_OF_SCOPE. (F3 xếp B với fix "đổi thành 403"; tôi xếp D cho nhất quán với [67] và [127]; có thể giữ lại như ca negative 403.)
- [67] leaves one entry and one conflict when two IT Admins add the same place together — D: hai IT cùng ghi vào phòng không có IT là luồng đã bỏ (CI: [403, 403]). Ý tưởng race giữ được bằng hai request cùng một IT phụ trách.

#### test/integration/licensing/department-software-proposals-http.integration-spec.ts — 2 — B, A
- [104] proposing: is told to every IT Admin who can act while nobody is in charge of the department — B: `department-software-notice.service.ts:23-40` gửi SA khi không có IT (QĐ-118g). Fix: recipient = SA.
- [105] reading the proposals: pages newest first and then by id, filters by state — A: phòng `bare` không IT, `reject(..., h.it1)` 403 (`department-software-access.service.ts:72-74`). Fix: gán IT phụ trách cho `bare` trước reject.

#### test/integration/licensing/department-tools-http.integration-spec.ts — 2 — A
Gốc: phòng `P-TRM` tạo qua API không có IT phụ trách (dòng 62-72), `h.claim(taskId)` bằng it1 -> 403 (QĐ-118d). Fix: `setItAdminInCharge(P-TRM, it1)`.
- [129] F22, US-07-05 AC-19: tells the K1 seat whose renewal was cancelled, until the end of the paid period, and the seat that has no revocation as not
- [130] does not tell a renewed seat, which ends on a day and goes on in the next record (hệ quả dây chuyền của [129])

#### test/integration/licensing/k4-key-pool-grant.integration-spec.ts — 2 — B, A
- [96] BR-MF1-09: a key promised to an open grant is not free: with none left the grant is refused and a purchase is allowed — B: lượt cấp thứ hai không `purchase` trả 404 `SUBSCRIPTION.NOT_FOUND` (không còn dòng/lô cấp được; xem mục C "không xếp C"); `quantityOf(subscriptionId) == 4` stale vì K4 là lô khóa (`ensureK4LotCapacity`: không tăng thuê bao cũ cho K4, QĐ-115n). Fix: kỳ vọng 404 (doc API :399) và kiểm lô thay cho `subscriptions.purchased_quantity`. SPEC cho K4 chưa nói rõ 404 hay 409: chưa xác minh.
- [97] BR-MF1-09c: a K4 key given from the pool records its purchase price as the cost avoided; a bought key records none — A: `FakeGrantGate.reportOutcome` (`provisioning-harness.ts:65-69`) chỉ push outcome; việc ghi `pool_grant_avoided_costs` nằm ở `requests/grant/grant-settlement.service.ts:100-107`, chỉ chạy qua gate thật nên bảng rỗng. Công thức K4 (`pool-grant-release.policy.ts:47-52`) vẫn khớp kỳ vọng nếu Request thật mang giá mua (QĐ-103t(7)). Fix: dùng Request thật qua gate thật.

#### test/integration/licensing/license-assignment-revocation.integration-spec.ts — 2 — B
- [63] revocation on a row: is the same for a personal account (K1) and for the holder of a key (K4) — B: K1 không có bản ghi thuê bao (QĐ-115m) nên `GET /license-assignments?subscriptionId=<k1>` không thấy hàng (`seat-target.service.ts:157-160`). Fix: lọc theo `planId` cho K1.
- [64] activeOnly: agrees with the stock summary: the people who hold a K1 plan are the rights in force of its subscription — B: stock-summary không có dòng K1 (`stock-summary-query.service.ts:25`, `stock-summary.policy.ts:69`). Fix: bỏ ca K1.

#### test/integration/licensing/licensing-provisioning-task-read-contracts.integration-spec.ts — 1 — B
- [147] answers the summary fields only in the list, and the rest in the detail — B: wire bỏ `inGeneralQueue` (QĐ-118d), thêm `awaitingItAdmin`, `actingItAdmins` (`provisioning.dto.ts:252-253`; QĐ-118e/g). Diff CI xác nhận. Fix: cập nhật `SUMMARY_KEYS`.

#### test/integration/licensing/pool-grant-avoided-cost.integration-spec.ts — 4 — B x3, A x1
- [41] R-E06 K2: a grant completed on 14/07 at a monthly price of 15 records 6 months and 90 — B: QĐ-116as thay QĐ-106e/108d: tránh được = phần năm nay của số tiền Request (`pool-grant-release.policy.ts:39-45`), `months` luôn null (`shared-pool-avoided-cost.repo.ts:40`); cộng thêm `FakeGrantGate` không gọi settlement (như [97]). Fix: viết lại theo Request thật + cam kết năm.
- [42] R-E06: nothing is recorded for a grant with a purchase, and a second completion does not record again — A: 500 là FK `seat_changes_request_id_fkey` (`ledger.service.ts:119-130` -> `seat-ledger.repo.ts:97`; migration 20261203000100:201). Fix: Request thật qua gate thật (`pkg/t3.md`: chưa có builder giữ được custom term/IDs).
- [43] S1-04: a K1 grant buys its own seat in the same transaction, with no department asked — B: QĐ-115m; `takeSeat` K1 return sớm (writer ~:270) không tăng quantity (expected 7, nhận 5). Fix: đổi kỳ vọng không tăng.
- [44] P0-05: with no subscription named, the grant takes the primary subscription of the plan, else the one with a free seat — B (kèm A): lỗi đầu là 23514 `subscriptions_active_term_monthly_price` do INSERT tay thiếu `monthly_unit_price_minor` (A), nhưng kỳ vọng "có primary trước" cũng stale: `choosePoolLine` (`shared-pool.policy.ts:69-76`) chỉ theo chỗ trống rồi `lineCreatedAt/id`; doc `flows/shared-stock-grant.md:34`: không còn thuê bao chính. Fix: viết lại theo thứ tự dòng.

#### test/integration/licensing/provisioning-department-and-role.integration-spec.ts — 2 — B
- [132] SoD-5: does not mark or tell anything while another IT Admin can do the work, and the work is refused — B: SoD-5 cũ (QĐ-77m) bị QĐ-118h thay (`provisioning-task-frame.service.ts:~170`); `selfAccount` không phụ trách nên 403 `PROVISIONING.NOT_IN_CHARGE` (QĐ-118d), không còn `ANOTHER_IT_ADMIN_NEEDED`. Fix: kỳ vọng NOT_IN_CHARGE, hoặc đặt selfAccount là IT phụ trách rồi kỳ vọng 200 + `selfExecuted` + notice SA.
- [133] SoD-5: counts the other IT Admins in the transaction of the act, marks the audit event and tells the Super Admin once, when no other IT Admin can act — B: `countUsableItAdminsExcept` không còn được gọi ở luồng provisioning (chỉ định nghĩa trong identity) nên `count.mock.calls.length > 0` stale; 403 vì selfAccount không phụ trách. Fix: IT phụ trách tự thực thi, bỏ spy.

#### test/integration/licensing/provisioning-grant-http.integration-spec.ts — 2 — B, C
- [101] AC-1 (US-07-01): takes the seat from today and queues a manual task for the IT Admin in charge, who is named — B: kỳ vọng `inGeneralQueue: false` nhưng trường đã bỏ khỏi wire (QĐ-118d). Fix: bỏ trường khỏi `toMatchObject`.
- [102] takes the subscription of the plan when a K1 or K2 grant names none; refuses one of another plan, or none that exists... — C (xem mục 2).

#### test/integration/licensing/provisioning-pool-purchase.integration-spec.ts — 11 — A x9, B x2
Gốc 500 (9 ca): `seat_changes_request_id_fkey` do `FakeGrantGate` (xem trên); các luồng [70][71][72][75][76][78] đều đi nhánh `purchase !== undefined` -> `buySubscriptionSeat` -> `buyForItems(requestId)` (writer ~:354, `ledger.service.ts:119-130`). Ánh xạ từng ca với từng dòng log: chưa làm. Sau khi sửa FK, các assertion `quantityOf(...)` đọc cột legacy `subscriptions.purchased_quantity` có thể cần đọc sổ cái (QĐ-115f): chưa xác minh.
- [68] BR-MF1-09a (AC-2): refuses a purchase while the pool has free seats of the plan, even in another subscription of it — A: `another(planId)` khai thuê bao thứ hai cùng plan nên `SubscriptionDuplicatePlanError` (`subscription-pool.service.ts:249-251`; QĐ-115c/116ag). Premise pool-wide còn đúng nếu thuê bao thứ hai ở workspace khác (declare nhận `workspaceId`, `subscription.service.ts:228`); `workspaceFor` có cho tạo workspace thứ hai cùng vendor hay không: chưa xác minh.
- [69] BR-MF1-09a (DA4-20): the seats of a draft subscription of the plan are not free: a purchase is recorded — A: bản nháp cũng tính là "live" (`subscription-pool.policy.ts:197`), cùng lỗi và cùng fix [68].
- [70] BR-MF1-09a (AC-3, Q-36): with no seat free and one only being taken back, a purchase needs a reason; with one it adds a seat — A (FK)
- [71] BR-MF1-09a (AC-4): free seats of another plan do not stop a purchase on a plan that is full — A (FK)
- [72] BR-MF1-09b (AC-8): with the pool empty and nothing being taken back, a purchase needs no reason — A (FK)
- [73] BR-MF1-09b (R-E05): a purchase on a plan that is not K2 or K4 is 422, and a grant with no purchase on a full pool is 409 — A (nửa sau dùng `another(...)` như [68]; nửa K1 422 đúng)
- [74] G9-04: every K1 grant buys the seat of its holder and records it as K1_SUBSCRIPTION — B: QĐ-115m, quantity không tăng (6 vs 5). Fix: bỏ assertion quantity, giữ `task.purchase.kind`.
- [75] X-IT.7 (QĐ-110v): the seat a grant buys on a K2 pool is told once to the IT Admin who answers for it — A (FK)
- [76] X-IT.7: a grant that buys no seat, a refused purchase and a purchase made by the IT Admin who answers tell nobody — A (FK)
- [77] X-IT.7 (S-4): the seat bought by every K1 grant tells nobody — B (QĐ-115m, quantity 5 thay vì 6)
- [78] two grants with a purchase for an empty pool each buy their own seat: no seat is shared and none is lost — A (FK, CI [500, 500])

#### test/integration/licensing/provisioning-revocation-complete.integration-spec.ts — 5 — A x2, B x3
Gốc: fixture K1 còn giả định thuê bao K1 có kho/ghế (QĐ-115m); ca self-execution còn theo QĐ-77m.
- [56] K1: AC-5: locking the company account takes nothing back, and a completion without the state of the access is not stored — A: dòng 232 `assignmentsOf({ subscriptionId })` rỗng vì assignment K1 không mang `subscription_id` (`seat-target.service.ts:145`). Fix: lọc theo `planId`. Phía sau còn `freeSeats(...).toBe(0)` sẽ nhận null (B).
- [57] AC-19: a seat whose access runs on ends at the end of the paid period, terminating until then, and still counts — A: cùng dòng 270; phía sau còn `freeSeats` null và `listTerminatingAccess` kỳ vọng `subscriptionId` thật nhưng nhận null (B, xem [62]).
- [58] AC-19: cutting the access earlier brings the end of the seat forward, once — B: dòng 340 `freeSeats(...).toBe(1)` nhận null, K1 không còn kho (`seat-usage-occupancy.service.ts:63`).
- [59] lets a paid period that ends today give the seat back today, with nothing left to do — B (dòng 387, như [58])
- [60] who works a revocation (US-07-05 AC-18, QĐ-77m): an IT Admin who is the person revoked cannot complete it while another IT Admin can — B: nay `PROVISIONING.NOT_IN_CHARGE` thay vì `ANOTHER_IT_ADMIN_NEEDED` (own không phải IT phụ trách; QĐ-118h thay QĐ-77m, `provisioning.policy.ts:249-254`). Fix: viết lại theo QĐ-118h như D-31 đã làm cho revocation-open (own là primary -> 200 + `selfExecuted` + notice SA; own ngoài phạm vi -> 403).

#### test/integration/licensing/provisioning-revocation-open.integration-spec.ts — 1 — B
- [103] opens the task in the queue of the IT Admin in charge of the department of the holder today — B: wire không còn `inGeneralQueue` (QĐ-118d, R-26). Fix: bỏ `inGeneralQueue:false`, thay bằng `awaitingItAdmin:false` + `actingItAdmins` chứa IT phụ trách.

#### test/integration/licensing/provisioning-revocation-read-contracts.integration-spec.ts — 1 — B
- [62] AC-19: names the person, the seat and the day the access ends, and only for those whose access still runs on — B: `subscriptionId` nhận null (K1 không thuê bao, QĐ-115m; `TerminatingAccess.subscriptionId: string | null`, `licensing.types.ts:577`). Fix: kỳ vọng `subscriptionId: null`.

#### test/integration/licensing/saas-issue-department.integration-spec.ts — 1 — B
- [47] the IT Admin who is not in charge reads the report of another department with scope=all and moves it, as before — B: đọc `scope=all` còn, nhưng `moveIssue` bởi IT không phụ trách trả 403 (`saas-issue-handling.service.ts:203-216`; QĐ-118d/g). Fix: kỳ vọng 403 cho phần move.

#### test/integration/licensing/saas-issue-integrity.integration-spec.ts — 1 — A
- [99] refuses to rewrite what was reported or who it was given to, and to delete a report (55000) — A: `h.reported` ở phòng P-SIN không có IT phụ trách nên phiếu chưa được giao (assigned NULL); trigger `saas_issue_guard` (migration 20261124100400) cho giao đúng một lần từ NULL nên UPDATE không bị 55000 (CI: state null). Fix: gán IT phụ trách/giao phiếu trước khi test.

#### test/integration/licensing/saas-issue-notifications.integration-spec.ts — 1 — A
- [126] SAAS_ISSUE_STATE_CHANGED: tells a reporter who is an IT Admin when another IT Admin handles their report — A: it1 không phụ trách/không được chỉ định nên 403; premise còn đúng nếu "IT khác" là substitute do SA chỉ định (QĐ-118e). Fix: chỉ định it1 làm substitute của phòng qua API SA, end trong finally.

#### test/integration/licensing/shared-pool-next-period.integration-spec.ts — 7 — A
Gốc kép: (1) FK `seat_changes_request_id_fkey` ([106][107][108], grant `purchase: {}` với Request giả; log `seat-ledger.repo.ts:97` ngay trước stack dòng 52, 82, 207). (2) Helper `nextPeriod` (`test/support/subscription-periods.ts:11-29`) chỉ INSERT hàng `subscriptions`, không tạo `subscription_lines`; `assignment.service.ts:carryOrBuy` (~:530-531) ném `ProvisioningSubscriptionError('NEXT_PERIOD_SEATS')` -> 422 (mã 422 suy từ code, log chỉ có status). Fix: Request thật cho grant có `purchase`; dựng kỳ sau bằng helper có `subscription_lines` (kiểu `w3-lines-world.ts`). Sau fix có thể lộ lệch ở `purchasedOf(next)` (chưa xác minh).
- [106] G9-01 a full pool whose seats were carried to a next period not started yet has no free seat: a grant buys, and one without a purchase is 409 SEAT_CAPACITY (500 FK, dòng 52)
- [107] B2B-02 the next period adds no seat to give before it runs (500 FK, dòng 82)
- [108] FX2-R1 a grant that buys a seat on the period that runs finds the seat of the next period too (500 FK, dòng 207)
- [109] FX2-R1 a next period that buys fewer seats than the grant needs buys the seat itself, 201 (422, dòng 251)
- [110] S20-T4c (R2-8) a request granted after the IT Admin recorded the adjustment (422, dòng 291)
- [111] S20-T4c (A1C-06) a seat granted to end after the renewal day still buys the seat of the next period (422, dòng 347)
- [112] V-6 a seat granted to end on the day after the renewal day of a plan by the year (422)

#### test/integration/licensing/stock-summary.integration-spec.ts — 6 — D x1, A x1, B x4
Gốc: QĐ-115m; stock-summary không còn dòng K1 (`subscription-granting.repo.ts:266-272`, `stock-summary.policy.ts:69`, `stock-summary-query.service.ts:25-26`), kind `HOLDERS` đã xóa khỏi `src`.
- [26] counts the people who hold the personal account of a K1 plan, with no figure of a free seat — D (kind HOLDERS bị bỏ; nên xóa)
- [27] gives the logo the IT Admin pasted for the application, null for one with none — A: premise (logo) còn đúng nhưng dùng plan K1 (`plans.rights`) làm vật mang nên không có dòng. Fix: gắn logo cho ứng dụng của `plans.seats` (K2).
- [28] lists one row for each plan that gives out seats, keys or accounts and has a subscription to give from — B: `Object.values(plans)` gồm K1 nên kỳ vọng thừa 1. Fix: bỏ `rights` khỏi tập kỳ vọng.
- [29] lists the plans by application and plan, and pages them with a total that agrees on every page — B: `totalItems: 5, pages [2,2,1]` phải là 4 và `[2,2]`.
- [30] mine: keeps the plans whose subscriptions the caller answers for, and counts only those — B: `totalItems` 4 -> 3.
- [31] mine: lists every plan for false, absent, and for another IT Admin without mine — B: `toBe(5)` nhận 4.

### optimization

#### test/integration/optimization/ghost-seat-g2.integration-spec.ts — 1 — A
- [131] G2: US-10-01 AC-2, US-12-15 line 28: a person who left yesterday and still holds Jira gets an open ACTION G2, told to the IT Admin in charge — A: `leaverOn()` dùng `w.seat(...)` đặt người ở phòng seed (`ghost-seat-world.ts`), chỉ gán `owning_department_id = worldDepartment`; G2 xác định phòng theo placement cuối (`internal-rules-g2.service.ts:178-182`) và `recipientsOf` (dòng 188-202) gửi SA vì phòng seed không có IT acting (QĐ-118g), nên `notices` rỗng. Fix: `w.seatIn(code, w.worldDepartment)` (`ghost-seat-world.ts:304`).

### personnel

#### test/integration/personnel/departure-vendor-admins.integration-spec.ts — 3 — A x2, B x1
Gốc: fixture `planAdministeredBy` (dòng 36-52) ghi bảng cũ `plan_workspace_profiles/plan_workspace_admins`; FK `plan_workspace_admins_plan_id_fkey` trỏ `plan_workspace_profiles` (migration `20261020130000_catalog_plans:85`), plan mới không còn profile (W3 chuyển sang `workspaces`/`workspace_admins`, migration `20261202000000_w3_workspaces:1-3`; nguồn đọc: `vendor-admin-roles.service.ts` -> `plan.repo.ts:568`). Fix: dựng workspace + `workspace_admins` (OWNER/ADMIN) qua `test/support/builders/catalog.builder.ts:75` hoặc API workspace.
- [48] X-IT.6: lists each plan the person administers at the vendor with their role, and nothing for a person who administers none — A
- [49] tells every IT Admin once for the plan when the person who leaves is the last who works as one among its admins — B: ngoài fixture, `BlockAnnouncementService` không còn phát `VENDOR_ADMINS_BELOW_MINIMUM` (grep `src`: chỉ còn định nghĩa mã); thay bằng `WORKSPACE_ADMIN_NOT_WORKING` (`personnel-notifier.service.ts:391-418`, gọi từ `it-handover-milestone.service.ts:45`), người nhận = IT phụ trách workspace hoặc SA (QĐ-118f/g, QĐ-115c). Fix: đổi assertion sang mã mới (hoặc xóa nếu Owner coi không còn thông báo ở thời điểm block).
- [50] tells nobody when another IT Admin who works also administers the plan — A: đỏ vì FK; sau khi sửa fixture, với mã cũ thì `warnings(...)` luôn `[]` nên xanh rỗng, nên chuyển sang `WORKSPACE_ADMIN_NOT_WORKING` như [49] (chưa chạy, suy từ code).

#### test/integration/personnel/offboarding-unplaced.integration-spec.ts — 2 — A
Gốc: người nghỉ chưa xếp phòng (`h.stripPlacements`, dòng 389-396) nên `offboarding-frame.service.ts:101-113` chỉ cho designee do SA chỉ định (QĐ-118k); `lockAccount`/`revokeRights` bằng it1 chưa được chỉ định nên `OffboardingRefusedError('NOT_IN_CHARGE')` (403, `offboarding.http-errors.ts:12`). Fix: trong `unplacedWithSeat()` SA gọi `POST /api/v1/unplaced-work-designations` (`workKind: 'OFFBOARDING_CASE'` + case id, designee it1), end trong finally (mẫu: `unplaced-work-designation.integration-spec.ts:45`).
- [13] 8. opens no handover duty anywhere for the seat of a planned leaver: the IT Admin opens the revocation, the task starts at once, the case closes
- [14] 8b. does the same for an abrupt departure: the person is LEFT at once and the revocation of the seat is not held

#### test/integration/personnel/role-duties.integration-spec.ts — 2 — A
Gốc: `h.lockAccount(wire.id)` bằng it1 (dòng 337, 419) khi it1 không acting ở phòng của người nghỉ (`offboarding-frame.service.ts:114-127`).
- [53] a workspace whose owner leaves (AC-28): records the handover, warns with the workspace, tells again at the departure and keeps the case open until the owner changes — A: phòng `P-RDWS` tạo bằng `departmentWithUnit`; a1 là người nghỉ nên bị loại khỏi `allowedActors` (dòng 119). Fix: `setItAdminInCharge(department, it1)`.
- [54] Finance and the spending approver leave without anyone to take over (AC-27): records both, locks both, closes both... — A: người nghỉ là `h.finance`/`h.boss` ở phòng seed (`test/support/http-test-app.ts:204`). Chưa xác minh vì sao it1 không acting ở phòng seed (QĐ-114o: phòng khởi đầu ADMIN ngoài phạm vi IT, nhưng khi đó phải 404, CI báo 403). Fix dự kiến: cho it1 acting ở phòng seed rồi restore.

#### test/integration/personnel/transfer-effective-grace.integration-spec.ts — 2 — A
Gốc: `unit()` (dòng 55-64) không đặt IT phụ trách; `taskOf` (dòng 88-91) `h.grant` bằng it1 -> 403. Fix: `setItAdminInCharge(u.department, it1)` trong `unit()` (mẫu ở `transfer-grace-closure` dòng 83-89).
- [82] is idempotent: the second time the day is seen nothing is released, closed or told again
- [83] BLK-3 end to end: the revocation the grace ends in (source TRANSFER) gives nothing back again

#### test/integration/personnel/transfer-grace-closure.integration-spec.ts — 1 — A
- [55] keeps the transfer open while a right is left to take back, and closes it with no task to complete when the rights ended another way — A: sau `moveToday` người thụ hưởng ở `dest` (IT it2), `h.claim` (dòng 236) và `h.revoked` (237) dùng it1 -> 403; helper `complete()` cùng file (dòng 120-124) đã dùng it2. Fix: `h.claim(task.taskId, it2)` và `h.revoked(task.taskId, {...}, it2)`.

#### test/integration/personnel/transfer-grace-regrant.integration-spec.ts — 1 — B
- [8] R-49 on a K1 right: the seat of the old right is carried on — one seat for the person, the quantity of the subscription and the purchase of the grant do not rise — B: K1 không có thuê bao (QĐ-115m; `seat-target.service.ts:145-148`, `ofPlan` `subscriptionId: null`); seat K1 mới không có `subscription_id` nên truy vấn `subscription_id = $mailbox` (dòng 240-244) chỉ thấy seat cũ (expected 1, nhận 0). Fix: truy vấn theo `plan_id` + `employee_id`, bỏ/đổi assertion `purchased_quantity`.

### requests

#### test/integration/requests/access-request-new-software.integration-spec.ts — 1 — B
- [52] who fills the assessment: is filled by an IT Admin, who is the one asked when none in charge is named, and the assignee need not be them — B: `otherIt` (không phụ trách P-DES) lưu đánh giá bị 403 (`assessment-gate.service.ts:48-71` `checkAssessor`; QĐ-118g IT đánh giá Request case B chỉ IT phụ trách phòng người xin hoặc người được chỉ định; QĐ-118d bỏ "IT khác xử lý thay"). Fix: cho `otherIt` làm thay tạm qua SA API để giữ `actingForAssignee: true`, hoặc đổi kỳ vọng sang 403.

#### test/integration/requests/assessment-queue.integration-spec.ts — 2 — D, A
- [127] which proposals it holds: opens a department nobody who works is in charge of to every IT Admin, as held by nobody — D: QĐ-118d bỏ hàng việc IT chung; `department.policy.ts:124-142` ("No common queue fallback") nên `itemOf(...)` undefined. Xóa hoặc đổi thành assert vắng mặt.
- [128] going on from the list: is the same request the detail and the routes of the assessment read, and a stale row answers 409 on the route — A: premise "IT khác hoàn thành giữa lúc đọc danh sách và thao tác" còn đúng nhưng `itOps` bị 403. Fix: SA chỉ định `itOps` làm thay tạm cho Q-DES trước `complete(..., itOps.account)`.

#### test/integration/requests/group-request-edge.integration-spec.ts — 2 — A
Gốc: `grantLine(..., h.it1)` cho phòng `P-Y{n}` chưa có IT phụ trách -> 403. Fix: `setItAdminInCharge(u.department, it1)` trong `unit()`.
- [94] measures the time of a group like any request: where it waited and, once every grant is done, how long it took (US-05-15 AC-1)
- [95] T-R38, FR-2.8, INV-07: a person with a term gives the months and is cut at the end of their own contract, on their own line only (AC-8)

#### test/integration/requests/my-requests.integration-spec.ts — 1 — A
- [20] what a row says in each state: says refused with the reason of the head, completed with nobody to wait for, and withdrawn with the moment — A: `h.grant({requestId})` (dòng 273) ở phòng `P-MR-S` không có IT. Fix: `setItAdminInCharge` như dòng 339 của chính file.

#### test/integration/requests/offboarding-integrity.integration-spec.ts — 1 — A
- [98] what the database refuses: lets the person who left keep only the lock of the account and the closing, each written once, and the day once — A: `h.lockAccount` (dòng 135) bởi it1 cho người ở `des = P-INT` không có IT phụ trách (`offboarding-frame.service.ts`). Fix: `setItAdminInCharge(des, it1)` trong `beforeAll`.

#### test/integration/requests/offboarding-self.integration-spec.ts — 1 — A
- [51] leaves the technical steps to the IT Admin: the lock of the account and the revocations go through after the Super Admin marks the person left — A: `revokeRights` (dòng 72) bởi it1 cho phòng `P-IT` không có IT phụ trách. Fix: gán it1 phụ trách `des` (a1 chỉ là thành viên).

#### test/integration/requests/request-outcome-listeners.integration-spec.ts — 2 — A
Fix: `setItAdminInCharge(u.department, it1)` trong `example()`.
- [45] tells it that the grant completed, for the person, on the day, and not before (dòng 71, phòng `P-OL{n}`)
- [46] tells it for each person of a group on their own: the line that is granted and the line that is closed (dòng 133, `P-OG{n}`)

#### test/integration/requests/requests-dashboard-facts.integration-spec.ts — 1 — A
- [137] openRequestsSentBy: counts exactly the open requests of the person — A: `h.grant` (dòng 129) cho phòng `P-RDQ{n}`. Fix: `setItAdminInCharge` trong `unit()`.

#### test/integration/requests/return-renewal-constraints.integration-spec.ts — 2 — A
Fix: `setItAdminInCharge` trong `returnOf`/`renewalOf` (phòng `P-CN{n}`).
- [114] the return of a seat: never changes a return that has ended (`h.claim`, dòng 192)
- [115] the renewal of a right: never changes what was asked for, never deletes the detail and writes the record once (`h.claim`, dòng 300)

#### test/integration/requests/return-request.integration-spec.ts — 1 — A
- [19] the revocation gives the seat back, and saves nothing: returns a K5 right off the system, taking no seat and changing no subscription (AC-10) — A: ca tự tạo `departmentWithHead` (dòng 289) mà bỏ `setItAdminInCharge` (các ca khác dùng helper `holder()` đã gán, dòng 41). Fix: thêm `setItAdminInCharge`.

#### test/integration/requests/saas-issue-handling.integration-spec.ts — 1 — D
- [113] lets an IT Admin who is not in charge handle it, and the record names who did and for whom (US-07-11 AC-7) — D: premise "IT khác xử lý thay" bị QĐ-118d/g bỏ; `saas-issue-handling.service.ts:216` trả `SAAS_ISSUE.NOT_IN_CHARGE` (403, `saas-issue.http-errors.ts:47`). Có thể viết lại với it2 là người làm thay tạm (QĐ-118e) vì `onBehalfOf` còn (`:218-224`); ca hiện tại nên xóa/thay.

#### test/integration/requests/step-reassignment.integration-spec.ts — 1 — A
- [0] the department of the requester changes: touches neither a need step already approved, nor the spend step that follows, nor the task of the grant (AC-7, AC-9) — A: `h.grant` (dòng 196) cho phòng `P-X{n}` không có IT. Fix: `setItAdminInCharge(unit.department, it1)` (chuẩn bị như dòng 446).

#### test/integration/requests/withdrawal-before-first-decision.integration-spec.ts — 1 — A
- [100] free software in a department with no head, which goes straight to the IT Admin: is withdrawn before its task is begun, and refused after — A: `h.grant` (dòng 146) cho phòng `P-WDK{n}`. Fix: `setItAdminInCharge` (như dòng 110 của file).

#### test/integration/requests/year-start-commitments-renewal.integration-spec.ts — 1 — A
- [148] BR-MF1-09e, QĐ-111ak: the renewal holds the year of the record that follows the renewed one — A: `h.claim(extension.id)` (dòng 84) cho phòng `P-YR{n}`. Fix: `setItAdminInCharge` sau `departmentWithHead`.

### usage

#### test/integration/usage/usage-device-scope.integration-spec.ts — 5 — A
Gốc: `beforeAll` (dòng 85-92) `POST /devices/{shared}/holder-changes` bằng it1 (chuyển máy từ p1 ở phòng P1/it1 sang p2 ở phòng P2/it2) trả 403 `DEVICE.NOT_IN_CHARGE`: `holder-change.service.ts` -> `requireLifecycleActor` (`lifecycle.mapper.ts:42-92`) -> `judgeDeviceActor` (`devices-custody.policy.ts:84-88`) đòi acting cả phòng người giữ cũ lẫn phòng người nhận (controller `lifecycle.controller.ts:112`: "covering the holder and recipient departments"). Cả 5 test đỏ cùng lỗi `beforeAll`. Fix: SA chỉ định it1 làm thay tạm cho phòng P2 chỉ trong lúc đổi người giữ rồi gỡ (finally); gán lâu dài sẽ phá assertion phạm vi đọc usage của it1. Xem lưu ý QĐ-118i ở mục 2.
- [142] reads the days of a machine of its own department, and of the department with no IT Admin, not of the other IT Admin
- [143] answers an empty page, not an error, for the days of a machine that only people of another department held
- [144] reads the tool status of a machine in scope and an empty page for one outside it
- [145] shows each IT Admin only what the holder of their own department left on a machine that changed hands
- [146] answers 404 for a machine that does not exist, on both routes

#### test/integration/usage/vendor-account-review-notices.integration-spec.ts — 3 — B
Gốc: `vendor-account-review-notifier.service.ts` `itAdminsOf` (dòng 126-134) gửi IT phụ trách ứng dụng nếu dùng được, không thì SA, không còn "mọi IT Admin" (QĐ-118g, QĐ-118f/l). Diff CI: expected 2 người nhận, received 1. Fix: expected = `[superAdmin]` khi IT phụ trách không dùng được và khi không có application.
- [134] from a confirmed report of the vendor: tells every IT Admin who can act when the one in charge of the application cannot
- [135] from an invoice Finance closed as a suspicion: has no application, so tells every IT Admin who can act, with the vendor of the invoice
- [136] from the tools the collector reports that are not on the allowlist: tells every IT Admin who can act once for the day

## 4. Điều chỉnh khi gộp và điểm cần Owner/Bảo xác nhận

- Điều chỉnh nhãn: [66] `department-software-list-http` từ B (fork) sang D; commitment-release-by-day [5]-[7] từ A sang E để cùng nhãn với [1]-[4] (chung một gốc: duyệt chi theo ngày thật, không pretend). Số liệu ở mục 1 đã tính theo nhãn sau điều chỉnh.
- D chia hai loại: (a) luồng bị QĐ bỏ hẳn (IT khác xử lý thay / hàng chung: [66][67][127][113]; K1 có thuê bao/HOLDERS/PERPETUAL: [26][139][21][22][25]; primary pool: [123][124][125]); (b) luật PATCH seat ([84]-[88], [120]) chuyển sang ledger, spec riêng đã có nhưng việc phủ cách đếm seat đã giữ ([85][86]) chưa xác minh. Xóa test cần Owner duyệt (D-21: chưa xóa ngoài 16 ca T7).
- Số ca "403 chưa biết mã": chỉ [84] có mã in trong log; các ca 403 khác suy ra từ code, 422 của [109]-[112] suy ra `SUBSCRIPTION_NEXT_PERIOD_SEATS`, 422 của [90][119] suy từ DTO.
- Các assert nằm sau điểm đỏ đầu tiên của từng test chưa được kiểm tra (nhiều test sẽ lộ thêm lệch B sau khi sửa fixture, ví dụ K1 `freeSeats`/`subscriptionId` null ở [56][57], `purchasedOf(next)` ở shared-pool-next-period).
