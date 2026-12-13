# Review Opus r1 — nhánh `fix/w8-tests` (07cd642b6..46a8fe8a4)

Skill đã đọc/dùng: `agent-skills:code-review-and-quality` (quy trình review 5 trục, nhãn mức độ);
`superpowers:verification-before-completion` áp dụng dạng chỉ đọc (mọi kết luận có file:line, không chạy test theo luật
"không chạy test khi chưa hỏi"). Review chỉ đọc; không sửa code, không commit.

Nguồn đối chiếu: `Docs/Decisions/project-decisions.md` (QĐ-118d…n dòng 221–231, QĐ-110v :344, QĐ-115h :371, QĐ-77m :425),
`NOTE MD/w8-coordinator-decisions-2026-12-02.md`, ERRATA, `FIX-TEST-w8-tests.md`, `OVERNIGHT-DECISIONS-w8-tests.md`, `pkg/t3-src-bugs.md`, `pkg/t7.md`, `pkg/tx.md`.

## Kết luận tổng

**Chấp nhận được để Owner duyệt, kèm 1 lỗi source (S-1) phải sửa ở làn nghiệp vụ và vài điểm Minor.**

- Mọi kỳ vọng quyền đã đổi (it-handover, application-responsibility, provisioning grant/queue/decision, revocation-open,
  grant-self-claim, ghost G2) đều **khớp QĐ-118d/e/f/g/h** và khớp source hiện hành. Không thấy ca nào bị đổi cho khớp
  source khi source trái QĐ. Các assertion về số liệu, audit, trạng thái, lock/barrier vẫn còn.
- Không có `.skip/.only/xit`. Không nới timeout (240000 chỉ ở `beforeAll` của các spec harness mới, giống mẫu cũ). Không tắt trigger.
  Một số INSERT thô cũ đã được thay bằng API thật (`saas-issue-submit` dùng `POST /departments/:id/it-substitutes` thay
  `INSERT INTO department_it_substitutes`).
- T7: xóa **đúng 16 ca** (2+7+5+2) theo đúng số dòng gốc ở `pkg/tx.md`; 6 ca giữ còn nguyên tên; phần thêm vào chỉ là comment/import.
- S-1 **là lỗi thật**, gọi được qua HTTP ngay bây giờ, trả 500 thay vì 422. DB chặn được dữ liệu sai, nên không hỏng dữ liệu.
  Cách sửa tối thiểu nằm ở `SeatTargetService.resolveSubscription` (xem §3).

## 1. Bảng phát hiện

| # | Mức | Nhãn | Vị trí | Phát hiện / đường kích hoạt | Đề xuất |
|---|-----|------|--------|-----------------------------|---------|
| F1 | Important | hiện tại | `src/modules/catalog/subscription/seat-target.service.ts:144,159-161,192`; `provisioning-grant-writer.service.ts:282-297,454-461` | S-1: IT phụ trách gọi POST cấp quyền với Request GRANTABLE cho plan A và `subscriptionId` của một thuê bao K2 đang hoạt động thuộc plan B, không có `subscription_line` cho A. API trả 500 (SQLSTATE 23514, `license_assignments_subscription_of_plan`) thay vì 422 `PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH`. Chi tiết và cách sửa ở §3. | Làn nghiệp vụ sửa resolver như §3. Test `provisioning-grant-http.integration-spec.ts:235-251` được giữ đỏ là đúng (D-30). |
| F2 | Minor | hiện tại (premise test) | `test/support/seat-baseline-harness.ts:106-109` (commit 649549951) | `SeatHarness.start()` nay **luôn** gán `it1` làm IT phụ trách phòng seed. Gần như mọi harness kế thừa `SeatHarness` (Provisioning→Request→Budget→Spend→Return/Reassignment/Transfer→…, Usage). Tiêu đề commit nói "without changing department defaults", và tinh thần D-10 là "giữ factory trung lập", nhưng mặc định của phòng seed thì đã đổi. CI 46557347895 cho thấy 0 tên đỏ mới, nên không ca xanh nào bị vỡ. Rủi ro còn lại: ca nào cần "phòng seed chưa có IT" từ nay phải tự xóa IT (đã có, ví dụ `provisioning-evidence-files.integration-spec.ts:266`). Thay đổi này chưa được ghi thành một dòng riêng trong FIX-TEST/OVERNIGHT. | Ghi một dòng trong FIX-TEST/OVERNIGHT để nói rõ mặc định này. `harness-it-in-charge.integration-spec.ts` đã có ca tự kiểm; chỉ cần nêu tường minh trong tài liệu làn. |
| F3 | Minor | hiện tại | `provisioning-queue-http.integration-spec.ts` (take-over, 2 ca race), `provisioning-decision-http` (2 self + 3 race), `grant-self-claim.integration-spec.ts:101-147`, `ghost-seat-return`, `offboarding-cancel-after-last-day:329+` | Mẫu dùng chung: SA chỉ định IT thứ hai **làm thay tạm trong khi IT phụ trách vẫn dùng được**, để dựng tiền đề "hai IT cùng làm" (claim chồng, complete đồng thời, retry/close). QĐ-118e cho phép SA chỉ định tay khi vắng ngắn. Nhưng QĐ-118e cũng nói "việc đang chờ chuyển sang người được chỉ định" và **không nói** IT phụ trách có còn quyền song song hay không. Các test này nay chốt hành vi source "cả hai cùng làm được". | Không phải lỗi test. Owner xác nhận một câu: trong thời gian có người làm thay, IT phụ trách có còn thao tác được không. Nếu câu trả lời là không, cả source và 6–8 ca này đều phải đổi. |
| F4 | Minor | hiện tại (độ phủ) | `subscription-seat-increase-http` ca 161 đã xóa ("tells the Super Admin when nobody usable answers for the pool (QĐ-118f)") | Owner đã duyệt xóa vì đường PATCH đã chết. Luật vẫn sống qua `SUBSCRIPTION_SEATS_BOUGHT` (`seat-purchase.service.ts:68-94`, R1: IT phụ trách dùng được, khác actor, nếu không thì SA). Nhánh dự phòng SA của đường sống chỉ có unit spec phủ; ở mức integration chỉ còn `renewal-carry-purchase`. | Thêm 1 ca integration cho nhánh SA dự phòng của `notifySeatsBought` ở Prompt 4+6 (không chặn đợt 8). |
| F5 | Minor | hiện tại (độ phủ) | `application-responsibility-http.integration-spec.ts` (ca "two IT Admins trying to take…") | Ca race nay cho 403/403 dưới lock. Lock vẫn được chứng minh (`waitForLockWaiters(2)`), nhưng không còn ca nào kiểm "hai thao tác hợp lệ đồng thời thì chỉ đúng một người phụ trách" (ví dụ hai SA đổi cùng lúc). | Tùy chọn: thêm ca SA×2 đồng thời ở Prompt 4+6. |
| F6 | Minor | hiện tại (độ phủ) | `provisioning-grant-http.integration-spec.ts` ca "QĐ-118d/g: a department with no IT Admin…"; `offboarding-cancel-after-last-day` ca 329 | Assertion cũ (`warnings: DEPARTMENT_WITHOUT_IT_ADMIN`, thông báo cho IT khác) đã được thay bằng 403/0 ghi, và bằng người làm thay. Các test này không còn kiểm nhánh "chưa có IT dùng được thì báo Super Admin" (QĐ-118e/g) trên chính luồng đó. Chưa kiểm hết các file khác có ca này hay không (ví dụ `request-ticket-grant-in-charge`). | Xác nhận đã có ca nào kiểm thông báo cho SA khi phòng không có IT trong luồng cấp và luồng hồ sơ nghỉ việc. Nếu chưa có, thêm ở làn sau. |
| F7 | FYI | — | `provisioning-grant-http` ca QĐ-118h dùng `h.gate.grantable(h.it1…)` | `FakeGrantGate` coi Request là "đã duyệt", nên vế SoD của QĐ-118h ("vẫn chỉ sau khi đủ phê duyệt của người khác") không được kiểm ở ca này. Vế đó đã được phủ bằng Request thật ở `grant-self-claim.integration-spec.ts:161-185` (trưởng phòng khác duyệt). | Không cần làm gì. |

### Fixture SQL thô ngoài lệnh UPDATE gán IT của T0 (đã rà, đều có căn cứ)

| Vị trí | Lệnh | Đánh giá |
|--------|------|----------|
| `subscription-vendor-admins-http.integration-spec.ts:246-253` | `DELETE FROM workspace_admins`, `UPDATE workspaces SET owner_account_email = NULL` theo đúng ID | Mô phỏng dữ liệu cũ cho ca "đọc legacy"; D-16 đã duyệt. Đạt. |
| `unit-only-cost-attribution.integration-spec.ts:78-81` | `UPDATE employee_placements` 05/01→06/01/2026 | D-17 đã duyệt. Ngày cố định nằm trong quá khứ nên không vỡ theo thời gian. Giữ premise "chỉ tài khoản dịch vụ giữ phòng". Đạt. |
| `provisioning-decision-http.integration-spec.ts:396,402` | khóa `app_users` của `it1` rồi khôi phục trong `finally` | Dựng tiền đề "IT phụ trách bị khóa" (D-26). Đạt. |
| `test/support/department-in-charge.ts:10` | UPDATE `departments.it_admin_employee_id` | Đúng ngoại lệ T0 (D-4). `harness-it-in-charge` vẫn chứng minh API từ chối phòng thứ năm. |
| `purchase-invoice-pool-variance:289-298`, `plan-constraints:76` | UPDATE/INSERT đã có từ trước | Chỉ dời vào trong khung đồng hồ giả, hoặc thêm cột `key_binding` (T2 `PlanKeyBinding`, D-18). Đạt. |

### Helper dùng chung (`test/support/**`)

- `importSeats` (`builders/seat.builder.ts:36-38`) nay ném lỗi khi `preview.summary.byCode` khác rỗng. `byCode` chỉ đếm lỗi
  (`seat-baseline-import.service.ts:274-275`), nên đây là **thắt chặt**, không phải nới lỏng. Có 2 caller trực tiếp
  (`access-request-timing-summary`, `requester-became-head`), cả hai đều import dữ liệu hợp lệ.
- `grantedSeat` (`seat-fixture.ts`) thay 5 bản sao tìm assignment. Nó tìm theo target đã resolve của preview (K1 → plan) và vẫn giữ `expectedEndDate`.
- `changeSeats` vẫn gọi PATCH thật (D-21). `changeSeatsViaLedger` chỉ được gọi tường minh, đi qua API `seat-corrections` có audit,
  và từ chối khi số dòng sổ đang mở khác 1. Đạt.
- Unit spec `purchase-invoice-confirmation.service.spec.ts:147-153`: dùng `useFakeTimers` cố định 15/11/2026 và khôi phục ở `afterEach`;
  assertion giữ nguyên (`2026-11-01`), đúng D-8.

### T7 (xóa 16 ca)

Đã so tên `it(` giữa base và head của 4 file. Số ca bị xóa khớp chính xác với các dòng ở `pkg/tx.md`: workspace 118, 207;
seat-increase 95, 113, 121, 132, 143, 152, 161; upgrade-history 207, 261, 301, 328, 364; attribution 115, 138.
Các ca giữ (242; 189, 210, 219; 189; 224) còn nguyên tên. Dòng `+` trong 3 file chỉ là import/comment.
Ca 224 của attribution có thêm UPDATE placement, nhưng đó là thay đổi của T6/D-17, không thuộc T7.

## 2. Đối chiếu kỳ vọng đổi với QĐ (mục tiêu 1)

| Nhóm | Kỳ vọng mới | Source | QĐ | Kết luận |
|------|-------------|--------|----|----------|
| it-handover (11 ca) | IT 403 `AUTHORIZATION.FORBIDDEN`; SA 200; thông báo pending chỉ gửi SA | controller `@RequireRoles('SUPER_ADMIN')`; `it-handover.service.ts:55` | QĐ-118f (chỉ SA đổi; IT phụ trách không dùng được thì báo SA) | Khớp |
| application-responsibility (6 ca) | SA đổi, IT 403 `RESPONSIBILITY_NOT_YOURS`, race 403/403 | `application-responsibility.policy.ts:27` | QĐ-118f/l (IT không tự nhận, kể cả mục *cần người phụ trách*) | Khớp |
| provisioning-grant P-NOIT | 403 `NOT_IN_CHARGE`, 0 task, 0 assignment | `provisioning-task-frame.service.ts:146` | QĐ-118d (bỏ hàng chung) | Khớp (độ phủ SA: F6) |
| grant / queue / decision / revocation-open self | 201/200, `selfExecuted=true`, đúng 1 `IT_ADMIN_SELF_EXECUTED` gửi SA | `provisioning-task-frame.service.ts:193,206` | QĐ-118h thay QĐ-77m | Khớp |
| queue MINE/ALL/GENERAL | GENERAL 422; ALL của a3 gồm phòng chưa có IT nhưng không gồm P-DES | `provisioning.service.ts:40-58` (`getItAdminActingScope` / `getItAdminScope`) | QĐ-118d bỏ hàng chung, giữ quyền đọc (QĐ-111ax) | Khớp |
| primary rời đi | a3 403 cho tới khi SA chỉ định, rồi 200 | như trên | QĐ-118e | Khớp |
| ghost G2 | IT ngoài phạm vi 403 `GHOST_SEAT.NOT_IN_CHARGE`, IT phụ trách 200 | `board-reclaim.service.ts:53` | QĐ-118g (quyết ghost seat phía IT) | Khớp |

Không có kỳ vọng nào đổi mà thiếu căn cứ QĐ/Owner. Mỗi ca đổi quyền đều có một dòng trong `FIX-TEST-w8-tests.md:78-131`.

## 3. S-1 — kết luận và cách sửa

**Lỗi thật, gọi được qua HTTP ngay bây giờ. Mức Important**: trả 500 thay vì 422 theo hợp đồng
`provisioning-tasks.controller.ts:102`. DB vẫn chặn liên kết sai, nên không hỏng dữ liệu.

Đường kích hoạt:

1. IT phụ trách đúng phòng gọi POST cấp quyền với Request GRANTABLE cho plan A (K2), body có `subscriptionId` = B. B là thuê bao ACTIVE của plan K2 khác và không có `subscription_line` nào cho A.
2. `subscriptionOf` (`provisioning-grant-writer.service.ts:243`) trả lại B như người dùng đã gửi.
3. `requireGrantable` (:291-296): `grantableOf(A)` không có B. Hàm `findSeatTarget({subscriptionId: B})` không truyền plan nên
   resolve theo plan B. Điều kiện `target.planId === plan.planId` sai, nên **không ném lỗi gì** và đi tiếp.
4. `lockTarget` (:457) gửi `{subscriptionId: B, planId: A}`. `resolveSubscription` (`seat-target.service.ts:144`) lấy
   `targetPlanId = requestedPlanId` = A. `resolveK2Line` (:190-192) không thấy dòng nào cho A, nên trả quantity dự phòng của B.
   Kết quả (:161) là `ofSubscription(B, planA)`, tức `target.planId = A`.
5. Phép kiểm ở :461 `target.planId !== plan.planId` vì thế **không bao giờ đúng** trên nhánh này, nên nó là code chết.
6. Lệnh insert assignment (plan A, subscription B) chạm trigger `license_assignment_check_rules`
   (`migrations/20261204000200…/migration.sql:60-70`): không có dòng `subscriptions` nào khớp và không có `subscription_lines` nào khớp, nên báo 23514, `assignment.repo.ts:60` ném lên, và API trả 500.

Biến thể cùng gốc (lý thuyết / dữ liệu cũ, **chưa chạy để xác nhận**):

- Plan K4 với lô của plan khác: `ofLot(lot, plan(ref.planId))` (:97, :122, :176) cũng ép `planId` = A. Lệnh `assertK4LotGrantable`
  (`shared-pool.service.ts:305-307`) không tìm thấy lô nên bỏ qua. Dự kiến lỗi 23514 ở `license_key_assignment_of_purchase`.
- Plan K2 với `subscriptionId` là thuê bao K1 cũ (dữ liệu cũ): nhánh K1 (:145-148) trả `ofPlan(A)` với `subscriptionId = null`,
  và `takeSeat` (:320) return sớm. Đây có thể là một lần cấp K2 **không trừ kho và không có lỗi**. Cần một ca kiểm trước khi kết luận.

Cách sửa tối thiểu, vẫn tôn trọng thuê bao nhiều dòng: chỉ nhận plan được yêu cầu khi nó **chính là** plan của thuê bao,
hoặc khi thuê bao có `subscription_line` cho plan đó (K2). Nếu không, resolve theo plan thật của thuê bao/lô để phép kiểm
:461 đã có sẵn tự ném `PLAN_MISMATCH`.

```ts
// seat-target.service.ts — resolveSubscription
const requested = requestedPlanId ?? subscription.planId;
if (subscription.planProvisioningType === 'K1') {
  // A K1 period serves only its own plan.
  const plan = await this.loadPlan(subscription.planId === requested ? requested : subscription.planId, locked, tx);
  return plan ? ofPlan(plan) : null;
}
// K4 lot: target plan is the lot's (see resolveK4LotTarget / lock() / find(): use lot.planId when ref.planId differs).
let lineFacts;
let targetPlanId = requested;
if (subscription.planProvisioningType === 'K2') {
  const line = locked && tx
    ? await this.lines.lockByPeriodAndPlan(tx, subscription.id, requested)
    : await this.lines.findOfPlan(subscription.id, requested, tx);
  if (!line && requested !== subscription.planId) {
    targetPlanId = subscription.planId;            // no serving line for that plan → caller sees PLAN_MISMATCH
  }
  lineFacts = await this.lineFactsOf(subscription, line, servingOn, tx); // the current body of resolveK2Line after the lookup
} else if (requested !== subscription.planId) {
  targetPlanId = subscription.planId;
}
const plan = await this.loadPlan(targetPlanId, locked, tx); // tier 7 still after 6/6a/6c
return plan ? ofSubscription(subscription, plan, lineFacts) : null;
```

Hai lệnh `find`/`lock` cho K4 lô cũng đổi theo cách đó: `ref.planId && ref.planId !== lot.planId ? lot.planId : (ref.planId ?? lot.planId)`.
Thêm một lệnh nhỏ ở `requireGrantable` (:293): gọi `findSeatTarget({ subscriptionId: named, planId: plan.planId })` để thuê bao nhiều
dòng **đang phục vụ** plan A nhưng hôm nay không cấp được sẽ nhận `NOT_GRANTABLE` thay vì đi tiếp.
Thứ tự lock giữ nguyên (6 → 6a/6c → 7). Không cần đổi trigger.

Kiểm chứng cho làn nghiệp vụ:

- Ca hiện có `provisioning-grant-http.integration-spec.ts:240` phải chuyển sang 422 `SUBSCRIPTION_PLAN_MISMATCH`.
- Thêm ca dương: thuê bao B có `subscription_line` cho plan A thì nhận 201.
- Thêm ca K4 dùng lô của plan khác thì nhận 422.
- Thêm unit test cho `SeatTargetService` gồm 3 nhánh: khớp plan, nhiều dòng, lệch plan.

## 4. Giới hạn của review

- Không chạy test hoặc DB, chỉ đọc code. Các nhận định "0 đỏ mới" lấy từ ghi chép CI 46557347895 trong `pkg/t7.md`, không đo lại.
- Không mở hết thân của 100 file. Đã đọc đầy đủ các nhóm đổi quyền, helper dùng chung, các file T7 và các file có SQL thô mới.
  Các file chỉ thêm `setItAdminInCharge`/actor (1–3 dòng) chỉ được rà qua bằng grep.
- Chưa truy hết mọi ca SA dự phòng (F6). Biến thể K4/K1 của S-1 chưa được xác nhận khi chạy thật.
