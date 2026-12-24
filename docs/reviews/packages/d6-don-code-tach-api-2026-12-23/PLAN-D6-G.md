# PLAN Đợt 6 lát G — thu hồi, gia hạn, khóa DB

- **Bản:** 0.4 (24/12/2026), theo [SPEC-D6-G.md](SPEC-D6-G.md) 0.4. **Chưa giao.** Tên tệp lấy ở `origin/feat/emergency-seat` `baef82c1a`; soát lại sau khi nhánh đó vào `dev`.
- **Hai nhánh, chạy nối tiếp**, PR thẳng vào `dev`:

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

**Trần gate:** thư mục 25 tệp, sâu 2 tầng dưới module; tệp sản phẩm 500 dòng, hàm 60 dòng, 8 tham số, độ phức tạp 12, lồng 4; spec unit 400 dòng, integration và http 800 dòng. Đang đúng 25 tệp: `licensing/assignment/`, `licensing/provisioning/`, `licensing/public/`, `personnel/offboarding/` ⟹ **không thêm tệp thẳng vào**. `offboarding.policy.spec.ts` đã 351 dòng ⟹ ca mới của G1 đặt ở `personnel/offboarding/change/`. Constructor đang đủ 8 tham số: `RevocationCompletionService`, `BoardReclaimService`.

Mỗi task: viết VD đỏ, chạy thấy đỏ **đúng lý do**, sửa, chạy xanh, đột biến, commit riêng.

## Nhánh 1

### Task G2 — chọn quyền còn mở

| Tệp | Việc |
| --- | --- |
| `personnel/offboarding/offboarding.policy.ts` | `RightFacts` thêm hai trường; `revocationSelection` theo luật |
| `personnel/offboarding/offboarding-revocation.service.ts` | Điền hai trường; gọi `renewalCarryChainsOf` một lần |
| `personnel/offboarding/offboarding-detail.policy.ts` | `withoutTask`, `rightsWithoutCompletedTask` theo chuỗi |
| `offboarding.policy.spec.ts`, `offboarding-revocation.service.spec.ts` | Sửa factory `RightFacts` và mock `LicensingApi`; VD-G4d, G4e |
| `test/integration/personnel/` | VD-G4, G4b, G4c |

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

Quy đổi làm **trước** bước loại trùng và sắp thứ tự khóa. Đích phải có trong `rights`; không có ⟹ `ASSIGNMENT_NOT_AVAILABLE`.

### Task G1 — thu hồi trong ngày làm việc cuối

| Tệp | Việc |
| --- | --- |
| `offboarding.policy.ts` | `mayTakeRightsAway`; `isBlocked` giữ nguyên |
| `offboarding-revocation.service.ts`, `offboarding-left.service.ts` | Đổi sang hàm mới |
| `departure-closure/departure-closure.policy.ts` | `systemMailboxLockDue` thêm `blocked: boolean` |
| `departure-closure/mailbox-lock.service.ts` | `writeForSystemIfDue` truyền `blocked` |
| `offboarding/change/offboarding-cancel-takeback.service.ts` | Rút lý do theo tác vụ của hồ sơ, không theo `inForce` |
| `licensing/public/licensing.api.ts` | `listRevocationsOfReference(tx, { source, referenceId }): Promise<{ taskId: string; assignmentId: string }[]>` |

```ts
export function mayTakeRightsAway(
  facts: { state: OffboardingState; accessBlockMode: AccessBlockMode; lastWorkingDay: BusinessDate | null },
  block: DepartureBlock | null,
  today: BusinessDate,
): boolean;
```

- G1d: `ChangeLastDayFacts` thêm `accountLocked: boolean`, `revocationCount: number`; `OffboardingChangeJudge.judge` đọc `listRevocationsOfReference` rồi đưa vào `changeFactsOf`. Mã `REVOCATION_STARTED` thêm vào bảng mã 409 và mô tả API của lệnh dời ngày. **Bước đầu tiên:** kiểm lệnh mở thu hồi, lệnh ghi (1a) và lệnh dời đều khóa hàng `offboarding_cases` trước khi đọc; lệnh nào chưa khóa ⟹ ghi GAP và dừng task.
- Test: VD-G1 → G1h, G2, G3, G3b. VD-G1 giữ hồ sơ `HANDING_OVER` suốt ca; `departure-revocation-deadline.integration-spec.ts` hiện chuyển sang `LEFT` trước nên **không** thay được.
- Bảng ca của hàm thuần: `HANDING_OVER`, `LEFT`, `CANCELLED` × ngày trước, đúng, sau × hai chế độ chặn.
- Mô tả API của `openRevocations` và ghi khóa tài khoản nêu mốc mới; `pnpm openapi:export`.

### Task G4 — hạn và nhắc của tác vụ mở từ bảng G2

| Tệp | Việc |
| --- | --- |
| `personnel/public/personnel.api.ts`, `personnel/offboarding/offboarding.repo.ts` | `getOpenDepartureRevocationDue` |
| `optimization/decision/decision-reclaim.service.ts` | `departureTiming(tx, employeeId, today)` |
| `optimization/board/board-reclaim.service.ts` | Truyền `timing: { dueOn }`; sửa chú thích _with no timing_ |
| `optimization/**/ghost-seat-revocation-overdue.repo.ts` | Nhận tác vụ có lý do nghỉ việc mà `referenceId` là khuyến nghị |

- Test: VD-G6, G6b; sửa assertion `timing` ở `board-reclaim.service.spec.ts`.

### Task G3 — thu hồi sau khi ghi gia hạn sớm

| Tệp | Việc |
| --- | --- |
| `revocation-completion/revocation-ending.policy.ts` (mới) + spec | Hàm thuần dựng kế hoạch |
| `revocation-completion/revocation-ending.service.ts` (mới) + spec | Đọc chuỗi, khóa, đọc lại, ghi |
| `revocation-completion/revocation-completion.service.ts` | Thay tham số `ending: AssignmentEndService` bằng `endings: RevocationEndingService`; bỏ lời gọi `aftermath.lockLine` riêng |
| `revocation-completion/revocation-aftermath.service.ts` | `recordMemberReduction` nhận danh sách (dòng, ngày) từ kế hoạch |
| `licensing/seat-history/assignment-chain.repo.ts` | `renewalChainBackOf` |
| `licensing.module.ts` | Khai provider |

```ts
// assignment-chain.repo.ts — S trước, quyền cũ sau; dừng ở cạnh không hợp lệ
export interface RenewalChainRow {
  assignmentId: string; planId: string; subscriptionId: string | null;
  validFrom: BusinessDate; validUntil: BusinessDate | null;
}
renewalChainBackOf(tx: DbTx, assignmentId: string): Promise<RenewalChainRow[]>;

// revocation-ending.policy.ts
export type EndingPlan =
  | { kind: 'PLAIN' }
  | { kind: 'CARRIED'; endedOn: BusinessDate; held: string | null; cancel: readonly string[] } // từ mới tới cũ
  | { kind: 'ENDED_ALREADY'; endedOn: BusinessDate };                                         // nhánh 2 mới dùng
export function endingPlanOf(chain: readonly RenewalChainRow[], startsAhead: boolean, today: BusinessDate): EndingPlan;

// revocation-ending.service.ts
lock(tx: DbTx, task: ProvisioningTaskRecord, today: BusinessDate): Promise<{ assignment: AssignmentRecord; plan: EndingPlan; chain: readonly RenewalChainRow[] }>;
end(tx: DbTx, actor: AuthenticatedPrincipal, input: { organizationId: string; taskId: string; locked: Awaited<ReturnType<RevocationEndingService['lock']>>; endOn: BusinessDate; now: Date }): Promise<void>;
```

- `completedOf` gọi `chainOf` để tra tiền: lấy chuỗi đó **trước** `end`, vì `takeBack` không đổi `predecessor_id` nhưng quyền bị hủy vẫn phải nằm trong chuỗi.
- Test: spec của `endingPlanOf` (có `H`; không `H`; hai lần gia hạn; `H` bắt đầu hôm nay; `S` đã bắt đầu). VD-G5 → G5j. Làm VD-G5f **đầu tiên**, trên Postgres thật.
- VD-G5b so với số trong SPEC, không so hai kịch bản với nhau.

## Nhánh 2

| Task | Tệp chính | Test |
| --- | --- | --- |
| P2a — công thức ngày sang kỳ | `licensing/assignment/assignment.policy.ts` (`carryStartOf`, `seatsToCarry`), `assignment-carry.repo.ts` `carry`, `renewal-outcome.service.ts` | VD-G7, G7b, G7c |
| P2b — trùng gói | `renewal-outcome.service.ts` `recordPeriod`; bảng mã lỗi của gia hạn; `openapi:export` | VD-G7d |
| P3a — tự gia hạn | `subscription-renewal-auto.service.ts` truyền cờ `leaveRevoking: true`; `renewal-outcome.service.ts` `continueInto`; `subscription-renewal-seat.repo.ts` tách _tác vụ thu hồi còn lý do_ khỏi `hasOpenTask` | VD-G8, G8b, G8d, G8e |
| P3b — hoàn tất trên quyền đã hết | `endingPlanOf` thêm `ENDED_ALREADY`; `licensing/**/revocation-read.repo.ts` đếm việc còn mở theo tác vụ | VD-G8c |
| P3c — chạy lại | `infrastructure/database/retry-once-on-deadlock.ts` (mới) + spec; bảy lệnh ở SPEC 3.2 | VD-G9 → G9d; khuôn: `test/integration/platform/transaction-runner.timing-spec.ts` |
| P3d — #143, #153, #128 | `docs/rules/database-business.md`; một migration theo skill `create-migration` | VD-G10; test hai kết nối; test thôi vai |

Kiểm `endingBy`: cả ghi tay lẫn tự gia hạn đều truyền trường này, nên **không** dùng nó để nhận ra tự gia hạn.

## Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- personnel licensing optimization requests budgets   # nhánh 1
pnpm test:integration -- licensing catalog requests budgets platform         # nhánh 2, thêm bộ timing
pnpm test:http && pnpm openapi:export
```

CI và nightly xanh ở đúng SHA cuối. README các module đã chạm. PROGRESS: bảng VD ⟹ test, MUT đã chạy, GAP, danh sách tác dụng ngoài DB của bảy lệnh. Nhánh 2: so trigger trước và sau bằng `pg_get_functiondef`.

## Chỗ dễ sai

1. `takeBack` nhận id của quyền **trước**, không phải quyền bị hủy.
2. `K1` đã hủy gia hạn có `validUntil` nhưng không có chuỗi: bỏ qua, không báo lỗi.
3. Hủy hồ sơ trong ngày cuối: tác vụ có thể nằm trên quyền đã bị G3 hủy, nên phải tìm theo hồ sơ.
4. Bấm hoàn tất hai lần: lần hai trả lỗi trạng thái, không hủy thêm quyền.
5. Quyền theo vai và tài khoản máy đi cùng đường mang sang: giữ cờ như câu SQL hiện có.
