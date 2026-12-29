# PLAN Đợt 6 lát G — thu hồi, gia hạn, khóa DB

- **Bản:** 0.8 (25/12/2026), theo [SPEC-D6-G.md](SPEC-D6-G.md) 0.8. Đường dẫn trong bảng tính từ `src/modules/` trừ khi ghi khác. **Chưa giao.** Tên tệp đã kiểm ở `origin/dev` `f40d30661`.
- **Hai nhánh, chạy nối tiếp**, tách từ và gộp vào `int/d6-dev` ([PLAN-D6](PLAN-D6.md) mục 1):

| Nhánh | Phạm vi | Migration |
| --- | --- | --- |
| `feat/d6-g1-revocation` | G2, G1, G4, G3 | không |
| `feat/d6-g2-renewal-locks` | Phần 2, Phần 3 | một, cho #153 |

## 0. Soát lại trước khi giao (điều phối)

```bash
git grep -n "isBlocked(" origin/dev -- src ':!*.spec.ts'              # 4 chỗ gọi, 1 khai báo
git grep -n "renewalCarryChainsOf\|takeBack(" origin/dev -- src ':!*.spec.ts'
git show origin/dev:src/modules/licensing/assignment/assignment-carry.repo.ts
git show origin/dev:src/modules/licensing/provisioning/revocation-completion/revocation-completion.service.ts
```

**Trần gate:** thư mục 25 tệp, sâu 2 tầng dưới module; tệp sản phẩm 500 dòng, hàm 60 dòng, 8 tham số, độ phức tạp 12, lồng 4; spec unit 400 dòng, integration và http 800 dòng. Trần dòng của tệp sản phẩm bỏ dòng trống và chú thích; trần dòng của test tính cả. Đang đúng 25 tệp: `licensing/{assignment,provisioning,provisioning/tasks,public,subscription-renewal}/`, `catalog/public/`, `personnel/offboarding/`, `optimization/decision/` ⟹ **không thêm tệp thẳng vào**. `infrastructure/database/` có 23 ⟹ P3c thêm đúng hai tệp là hết chỗ. `offboarding.policy.spec.ts` đã 351 dòng ⟹ ca mới của G1 đặt ở `personnel/offboarding/change/`. Constructor đang đủ 8 tham số, không thêm được: `RevocationCompletionService`, `BoardReclaimService`, `LicensingApi`, `AssignmentService`, `MailboxLockService`, `RenewalOutcomeService`, `SubscriptionRenewalAutoService`, `RenewalRecordService`, `GhostSeatRevocationOverdueService`.

**Cột _giữ_ và _sửa_ của test cũ** ghi vào PROGRESS từng task: test nào đổi kỳ vọng phải nằm trong danh sách của SPEC (Phần 2) hoặc ở dòng _Test cũ_ của task; ngoài danh sách ⟹ GAP.

Mỗi task: viết VD đỏ, chạy thấy đỏ **đúng lý do**, sửa, chạy xanh, đột biến, commit riêng.

## Nhánh 1

### Task G2 — chọn quyền còn mở

| Tệp | Việc |
| --- | --- |
| `personnel/offboarding/offboarding.policy.ts` | `RightFacts` thêm hai trường; `revocationSelection` theo luật |
| `personnel/offboarding/offboarding-revocation.service.ts` | Điền hai trường; gọi `renewalCarryChainsOf` một lần |
| `licensing/provisioning/revocation-read.repo.ts` | `countPersonalSeats`, `countPersonalSeatsWithoutCompletedTask`, `countPersonalSeatsOfKindWithoutCompletedTask`: bỏ quyền đã có quyền nối tiếp bằng cạnh gia hạn. **Một** điều kiện dùng chung cho cả ba, đặt cạnh `NOT_PENDING_IN_PLACE` |
| `personnel/offboarding/detail/offboarding-detail.policy.ts`, `offboarding-detail.service.ts` | `heldRights`, `withoutTask` bỏ quyền đã có quyền nối tiếp; dịch vụ truyền tập đó, lấy từ `renewalCarryChainsOf` |
| `personnel/offboarding/offboarding.policy.spec.ts`, `personnel/offboarding/revocation/offboarding-revocation.service.spec.ts`, `personnel/offboarding/detail/offboarding-detail.policy.spec.ts` | Sửa factory `RightFacts`, mock `renewalCarryChainsOf`, `validUntil`; VD-G4d, G4e |
| `test/integration/personnel/` | VD-G4, G4b, G4c, G4e |
| `personnel/offboarding/offboarding-steps.controller.ts` | Mô tả API: quyền nào được chọn khi không nêu tên |

```ts
export interface RightFacts {
  assignmentId: string;
  subscriptionId: string | null;
  revocable: boolean;
  provisioningType: string;
  /** Ngày kết thúc đã ghi; null = quyền còn mở. */
  validUntil: BusinessDate | null;
  /** Quyền còn mở trong chuỗi gia hạn của quyền này; null khi không có hoặc khi validUntil = null. */
  openInRenewalChain: string | null;
}
```

Quy đổi làm **trước** bước loại trùng và sắp thứ tự khóa. `openInRenewalChain` = phần tử duy nhất của `renewalCarryChainsOf(tx, ids, employeeId).get(id)` thỏa: khác `id`, có trong `rights`, `validUntil = null`. Không có hoặc nhiều hơn một ⟹ `null`. Tập trả về **không có thứ tự**. Nêu tên một quyền còn mở ⟹ dùng chính nó, không đọc trường này. Nêu tên quyền có `validUntil` mà trường này `null` ⟹ `ASSIGNMENT_NOT_AVAILABLE`.

### Task G1 — thu hồi trong ngày làm việc cuối

| Tệp | Việc |
| --- | --- |
| `offboarding.policy.ts` | `mayTakeRightsAway`; `isBlocked` giữ nguyên |
| `offboarding-revocation.service.ts`, `offboarding-left.service.ts` | Đổi sang hàm mới |
| `personnel/departure-closure/departure-closure.policy.ts` + spec | `systemMailboxLockDue` thêm `blocked: boolean`, có ca `false` |
| `personnel/departure-closure/mailbox-lock.service.ts` | `writeForSystemIfDue` truyền `blocked` |
| `personnel/offboarding/change/offboarding-cancel-takeback.service.ts` | Rút lý do theo tác vụ của hồ sơ, không theo `inForce`; báo mở lại tài khoản khi `held.accountLockAt` có |
| `notifications/public/notifications.types.ts`, `notifications/inbox/inbox.policy.ts` (`PARAM_KEYS_BY_CODE`), `notifications/inbox/notification-text/notification-texts-org.types.ts`, nơi khai đích bấm của `DEPARTURE_REVOCATION_IT_CLOSE` | Mã `DEPARTURE_CANCELLED_REOPEN_ACCOUNT`, khóa `caseId`, `employeeId`, chữ VI/EN. Làm theo mã `DEPARTURE_REVOCATION_IT_CLOSE` ở mọi chỗ mã đó xuất hiện |
| `personnel/offboarding/change/offboarding-change.policy.ts`, `offboarding-change-judge.service.ts` | Hai dữ kiện mới của G1d |
| `personnel/offboarding/offboarding.controller.ts` | Mô tả và ví dụ lỗi `REVOCATION_STARTED` |
| `licensing/public/licensing.api.ts` | `listRevocationsOfReference(tx, { source, referenceId }): Promise<{ taskId: string; assignmentId: string; status: ProvisioningTaskStatus }[]>`: tác vụ `REVOKE` có lý do chưa rút khớp nguồn và mã, bỏ `CANCELLED`, `CLOSED_FAILED` |

```ts
export function mayTakeRightsAway(
  facts: { state: OffboardingState; accessBlockMode: AccessBlockMode; lastWorkingDay: BusinessDate | null },
  block: DepartureBlock | null,
  today: BusinessDate,
): boolean;
```

- G1d: `ChangeLastDayFacts` thêm `accountLocked: boolean`, `revocationCount: number`; `OffboardingChangeJudge.judge` đọc `listRevocationsOfReference` rồi đưa vào `changeFactsOf`. Mã `REVOCATION_STARTED` thêm vào bảng mã 409 và mô tả API của lệnh dời ngày. **Bước đầu tiên:** kiểm lệnh mở thu hồi, lệnh ghi (1a) và lệnh dời đều quyết định trên bản đọc **sau** `repo.lock(tx, id)`. Đọc thăm dò trước khóa là bình thường. Lệnh nào quyết định trên bản đọc trước khóa ⟹ ghi GAP và dừng task. Hai trường mới của `ChangeLastDayFacts` phải thêm ở factory của `offboarding.policy.spec.ts` và `change/offboarding-block-now.policy.spec.ts`.
- Câu chữ VI của thông báo: _Việc nghỉ việc của {employeeId:name} đã bị hủy. Tài khoản công ty của người này đã bị khóa trước đó, vui lòng mở lại._ Khóa chống lặp `DEPARTURE_CANCELLED_REOPEN_ACCOUNT:<caseId>`.
- Test cũ đổi kỳ vọng: `test/integration/personnel/offboarding-cancel-after-last-day.integration-spec.ts`, `alreadyDone` 1 ⟹ 2, và thêm thông báo mới; các số khác giữ.
- Test: VD-G1 → G1h, G2, G3, G3b, G3c. VD-G1i làm ở cuối task G3. VD-G1 giữ hồ sơ `HANDING_OVER` suốt ca; `departure-revocation-deadline.integration-spec.ts` hiện chuyển sang `LEFT` trước nên **không** thay được.
- Bảng ca của hàm thuần: `HANDING_OVER`, `LEFT`, `CANCELLED` × ngày trước, đúng, sau × hai chế độ chặn.
- Mô tả API của `openRevocations` và ghi khóa tài khoản nêu mốc mới; `pnpm openapi:export`.

### Task G4 — hạn và nhắc của tác vụ mở từ bảng G2

| Tệp | Việc |
| --- | --- |
| `personnel/public/personnel.api.ts`, `personnel/offboarding/offboarding.repo.ts` | `getOpenDepartureRevocationDue` |
| `optimization/decision/decision-reclaim.service.ts` | `departureTiming(tx, employeeId, today)` |
| `optimization/board/board-reclaim.service.ts` | Truyền `timing: { dueOn }`; sửa chú thích _with no timing_ |
| `licensing/public/licensing.extension-points.ts`, `licensing/licensing.module.ts`, `personnel/personnel.module.ts` | `DepartureReminderHook`: khai provider, export, đăng ký listener lúc khởi động, theo đúng mẫu `RenewalHoldHook`. `Hook.get()` ném lỗi khi chưa ai đăng ký |
| `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.repo.ts` | Chỉ loại tác vụ có lý do nghỉ việc mà `referenceKind` **khác** `GHOST_SEAT_RECOMMENDATION`; trả thêm cờ _có lý do nghỉ việc từ khuyến nghị_ |
| `licensing/provisioning/revocation-due/revocation-overdue-people.service.ts` (mới) + spec | Gom `catalog`, `access`, `organization` và hook; trả người nhận và ứng dụng của từng tác vụ. Chuyển nguyên phần tra cứu của `tellPage` sang đây, vì `GhostSeatRevocationOverdueService` đã đủ 8 tham số |
| `personnel/departure-deadline/departure-reminder.listener.ts` (mới) | Trả lời hook bằng `RevocationOverdueService.overdueCases(today)`, không viết điều kiện thứ hai |

```ts
/** Trong những người này, ai sẽ được lượt nhắc theo hồ sơ nghỉ việc nhắc vào ngày `today`. */
export interface DepartureReminder {
  remindedByCase(employeeIds: readonly string[], today: BusinessDate): Promise<ReadonlySet<string>>;
}
export class DepartureReminderHook extends Hook<DepartureReminder> { … }   // khuôn: RenewalHoldHook cùng tệp
```

- Hỏi hook **một** lần mỗi trang, chỉ cho người của các tác vụ có cờ. Người có trong tập ⟹ bỏ qua tác vụ đó.
- `employeeId` trống ⟹ `departureTiming` dùng hạn thường.
- Test: VD-G6, G6b, G6c, G6d, chạy **cả hai** lượt nhắc trên cùng dữ liệu. Sửa assertion `timing` và mock `departureTiming` ở `optimization/board/board-reclaim.service.spec.ts`; thêm `PersonnelApi` vào `optimization/decision/decision-reclaim.service.spec.ts`. `reopen` giữ nguyên hạn đang tính.

### Task G3 — thu hồi sau khi ghi gia hạn sớm

| Tệp | Việc |
| --- | --- |
| `licensing/provisioning/revocation-completion/revocation-ending.policy.ts` (mới) + spec | Hàm thuần dựng kế hoạch |
| `licensing/provisioning/revocation-completion/revocation-ending.service.ts` (mới) + spec | Đọc chuỗi, khóa, đọc lại, ghi |
| `licensing/provisioning/revocation-completion/revocation-completion.service.ts` + spec | Thay tham số `ending: AssignmentEndService` bằng `endings: RevocationEndingService`; bỏ lời gọi `aftermath.lockLine` riêng; `recordAccessCut` dùng `lockForAccessCut`, `shorten`. Sửa mock và assertion thứ tự gọi `lockLine` trong spec |
| `licensing/provisioning/revocation-completion/revocation-aftermath.service.ts` | `follow` nhận dạng kết thúc; chỉ `PLAIN` gọi `recordMemberReduction`; bỏ `lockLine` (chuyển vào service mới) |
| `licensing/seat-history/assignment-chain.repo.ts` | `renewalChainBackOf` |
| `licensing/licensing.module.ts` | Khai provider |

```ts
// assignment-chain.repo.ts — S trước, quyền cũ sau; dừng ở cạnh không hợp lệ
export interface RenewalChainRow {
  assignmentId: string; employeeId: string; planId: string; subscriptionId: string | null;
  source: AssignmentSource;            // kiểu đang dùng cho license_assignments.source
  validFrom: BusinessDate; validUntil: BusinessDate | null;
}
renewalChainBackOf(tx: DbTx, assignmentId: string): Promise<RenewalChainRow[]>;

// revocation-ending.policy.ts
export type EndingPlan =
  | { kind: 'PLAIN' }
  | { kind: 'CARRIED'; endedOn: BusinessDate; held: string | null; cancel: readonly string[] } // từ mới tới cũ
  | { kind: 'ENDED_ALREADY'; endedOn: BusinessDate };                                         // nhánh 2 mới dùng
/** CARRIED chỉ khi chain[0] có source RENEWAL_CARRY, còn mở, validFrom > today. */
export function endingPlanOf(chain: readonly RenewalChainRow[], today: BusinessDate): EndingPlan;

// revocation-ending.service.ts
export interface LockedEnding { assignment: AssignmentRecord; plan: EndingPlan; chain: readonly RenewalChainRow[]; moneyChain: readonly string[] }
lockForCompletion(tx: DbTx, task: ProvisioningTaskRecord, today: BusinessDate): Promise<LockedEnding>;
end(tx: DbTx, actor: AuthenticatedPrincipal, input: { organizationId: string; taskId: string; locked: LockedEnding; endOn: BusinessDate; now: Date }): Promise<{ endedOn: BusinessDate }>;
lockForAccessCut(tx: DbTx, assignmentId: string): Promise<AssignmentRecord>;               // = AssignmentEndService.lock
shorten(tx: DbTx, actor: AuthenticatedPrincipal, input: EndInput): Promise<void>;           // = AssignmentEndService.shorten
```

- Thứ tự trong `complete`: khóa tác vụ → kiểm và gắn tệp → `BEFORE_WORK` → `planOf` → `lockForCompletion` → checklist → `planCompletion` → khóa `K4` → `markRevocationCompleted` → `end` → `completedOf` → `AFTER_WORK` → `follow`.
- `lockForCompletion`: đọc chuỗi → `lockPeriodsAndLines` mọi kỳ, mọi dòng → `lockSeatTarget` từng gói → khóa quyền theo `id` → đọc lại; khác bất kỳ trường nào của `RenewalChainRow` hay khác tập ⟹ `new TransientDatabaseError(undefined, error)`, khuôn ở `provisioning/tasks/provisioning-grant.service.ts`: ra 503, và không có `sqlState` nên P3c không chạy lại. Không gọi `AssignmentEndService.lock` lần lượt cho từng quyền: hàm đó khóa gói rồi khóa quyền, lặp lại là đảo tầng khóa. `PLAIN` với quyền không thuộc chuỗi đi đúng các bước hiện nay.
- Sau **mỗi** `takeBack` đọc lại hai quyền liên quan; sai ⟹ ném lỗi. `H` đưa vào `AssignmentEndService.end` là bản vừa đọc lại.
- `endedOn` do `end` trả dùng cho `completedOf` (kèm `moneyChain` lấy lúc khóa) và `completedRevocationAudit` (`after.validUntil`, hôm nay đọc `done.endOn`). `follow.accessUntil`: `PLAIN` giữ `done.paidThroughOn ?? done.endOn` như nay; hai dạng kia là `endedOn`.
- Test: spec của `endingPlanOf` (có `H`; không `H`; hai lần gia hạn; `H` bắt đầu hôm nay; `S` đã bắt đầu; `S` có `source = REQUEST` chưa bắt đầu ⟹ `PLAIN`). VD-G5 → G5j, G1i; hồi quy `recordAccessCut`. Làm VD-G5f **đầu tiên**, trên Postgres thật.
- VD-G5b so với số trong SPEC, không so hai kịch bản với nhau.

## Nhánh 2

| Task | Tệp chính | Test |
| --- | --- | --- |
| P2a — công thức ngày sang kỳ | `licensing/assignment/assignment.policy.ts` (`carryStartOf` nhận thêm `validFrom`; `seatsToCarry`), `licensing/assignment/assignment-carry.repo.ts` `carry` (hai câu; câu thứ hai ghi thêm `cancelled_at` khi ngày sang kỳ bằng `valid_from`), `licensing/subscription-renewal/outcome/renewal-outcome.service.ts` `continueInto`, `licensing/assignment/assignment.service.ts` `carryToNextPeriod` (truyền `grantedOn`) | VD-G7, G7b, G7c, G7f; danh sách kỳ vọng cũ ở SPEC Phần 2 |
| P2b — trùng gói | `catalog/public/subscription-period.errors.ts` thêm `PlanAlreadyServedError(planId, subscriptionId: string \| null)`; `catalog/subscription-line/subscription-period-lines.service.ts` `createRenewedLines`: `lines.findLive` trước mỗi `insert`, và đổi `SubscriptionLineLiveTakenError` thành lỗi công khai với `subscriptionId = null`; `renewal-outcome.service.ts` `recordPeriod` ánh xạ; `subscription-renewal.errors.ts`, `subscription-renewal.http-errors.ts`, `subscription-renewals.controller.ts`; `openapi:export` | VD-G7d, G7e |
| P3a — tự gia hạn | `licensing/subscription-renewal/lines/subscription-renewal-auto.service.ts` truyền `leaveRevoking: true` trong `OutcomeExtras`, đọc số bỏ lại từ kết quả `recordIn`; `renewal-outcome.service.ts`: `continueInto` tách quyền đang thu hồi, `RecordedOutcome` thêm `leftRevoking: number`; `subscription-renewal-seat.repo.ts` + `subscription-renewal.types.ts`: `HeldSeat` thêm `openTaskKinds: { revoking: boolean; other: boolean }`, **giữ** `hasOpenTask` như nay (`revoking`: tác vụ thu hồi mở còn lý do hiệu lực; `other`: tác vụ mở loại khác); phép chặn vẫn đọc `hasOpenTask` trên các quyền còn lại sau khi tách. Sửa factory ở `subscription-renewal-ranking.policy.spec.ts`, mock `recordIn` và phép so `params` ở `lines/subscription-renewal-auto.service.spec.ts`; `notifications/inbox/inbox.policy.ts` và `notification-texts-subscription.types.ts`: khóa `leftRevokingCount`; `licensing/provisioning/revocation-withdrawal/revocation-withdrawal.service.ts`: `assignmentStillOpen` theo quyền thật | VD-G8, G8b, G8d, G8e, G8g |
| P3b — hoàn tất trên quyền đã hết | `endingPlanOf` nhận thêm dữ kiện `{ nextPeriodStart: BusinessDate \| null; hasSuccessor: boolean }` và trả `ENDED_ALREADY` theo bốn điều ở SPEC; `revocation-read.repo.ts`: hai hàm đếm _chưa thu xong_ cộng quyền đã hết còn tác vụ thu hồi sống | VD-G8c, G8f |
| P3c — chạy lại | `src/infrastructure/database/retry-once-on-deadlock.ts` (mới) + spec; các hàm ở SPEC 3.2 | VD-G9 → G9d; khuôn: `test/integration/platform/transaction-runner.timing-spec.ts` |
| P3d — #143, #153, #128 | `docs/rules/database-business.md`; một migration theo skill `create-migration` | VD-G10; test hai kết nối; test thôi vai |

- Thứ tự trong `continueInto`: `notEndedBy` → `seatsToCarry` → `carriedPast` → (chỉ tự gia hạn) tách quyền có `openTaskKinds.revoking`, không `other`, và `validFrom < startDate` → kiểm sức chứa → kiểm tác vụ mở. Quyền tách ra được ghi `valid_until = startDate` bằng một câu trong `AssignmentCarryRepo`, **sau** khi kỳ mới đã ghi; quyền đã có ngày kết thúc sớm hơn thì không đụng.
- Ngày sang kỳ bằng `valid_from`: câu `UPDATE` phải ghi `cancelled_at` và `valid_until` trong **cùng một câu**, nếu không vi phạm CHECK khoảng rỗng.
- #143: ghi vào PROGRESS cặp giao dịch và tập cam kết giao nhau dùng trong test. #128(c): dữ kiện như SPEC 3.3; dựng `valid_until` thì `checkRenewable` từ chối vì lý do khác, test thành vô nghĩa. #128(a): `licensing/role-right/role-right-end.service.ts` `sweep`, `ask`.

Kiểm `endingBy`: cả ghi tay lẫn tự gia hạn đều truyền trường này, nên **không** dùng nó để nhận ra tự gia hạn.

## Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- personnel licensing optimization requests budgets notifications            # nhánh 1
pnpm test:integration -- personnel licensing optimization catalog requests budgets notifications platform   # nhánh 2
pnpm test:integration:timing                                                                        # nhánh 2
pnpm test:http && pnpm openapi:export
```

CI và nightly xanh ở đúng SHA cuối. README các module đã chạm. PROGRESS: bảng VD ⟹ test, MUT đã chạy, GAP, danh sách tác dụng ngoài DB của bảy lệnh. Nhánh 2: kiểm `migration-order`, áp mọi migration lên DB trống, so trigger trước và sau bằng `pg_get_functiondef`: chỉ được thêm mốc `ledger_opened_on`.

## Chỗ dễ sai

1. `takeBack` nhận id của quyền **trước**, không phải quyền bị hủy.
2. `K1` đã hủy gia hạn có `validUntil` nhưng không có chuỗi: bỏ qua, không báo lỗi.
3. Hủy hồ sơ trong ngày cuối: tác vụ có thể nằm trên quyền đã bị G3 hủy, nên phải tìm theo hồ sơ.
4. Bấm hoàn tất hai lần: lần hai trả lỗi trạng thái, không hủy thêm quyền.
5. Quyền theo vai và tài khoản máy đi cùng đường mang sang: giữ cờ như câu SQL hiện có.
