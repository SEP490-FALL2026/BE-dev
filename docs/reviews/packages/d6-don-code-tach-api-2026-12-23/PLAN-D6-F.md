# PLAN Đợt 6 lát F — tiền và ngân sách

- **Bản:** 0.3 (24/12/2026), theo [SPEC-D6-F.md](SPEC-D6-F.md) 0.3. **Chưa EGM, chưa giao.** Tên tệp lấy ở `origin/dev` `65630bdf1`.
- **Gồm Phần 1, F10, F12, F14.** F11 dời sau demo (`D24-30`), F13 bỏ (`D24-32`).
- **Bắt đầu khi** `feat/emergency-seat` đã vào `dev`. Gói đó tách `shared-pool-line-cost.policy.ts` ra khỏi `shared-pool-line-facts.service.ts`; các đường dẫn `shared-pool-line/` phải soát lại.

## 0. Nhánh và thứ tự

Hai nhánh, chạy nối tiếp cùng một coder vì chung `shared-pool-line/`:

| Nhánh | Task | Migration |
| --- | --- | --- |
| `feat/d6-f1-money` | F1, F2, F3, F5, F9, F12, F14 | không |
| `feat/d6-f2-budget-view` | F4, F6, F7, F8, F10 | một: hai (hoặc ba) cột ảnh chụp, trigger, CHECK `decider_role` |

Lát F và lát G chạy song song được, trừ F9: `requests/grant/seat-release.service.ts` có cả hai lát dùng. G3 **không sửa** tệp này; chỉ truyền dữ kiện khác.

**Trần gate** (25 tệp mỗi thư mục, 500 dòng mỗi tệp, 60 dòng mỗi hàm, không tính dòng trống và chú thích). Đang đúng 25: `budgets/cycle/`, `budgets/version/`, `budgets/budget/`, `requests/purchase-invoice/`, `requests/spend/`, `requests/year-start-commitments/`. `budgets/review/` 24. Còn chỗ: `budgets/seat-month/` (20), `budgets/shared-pool-line/` (19), `budgets/commitment/` (12), `requests/grant/` (19). Hai tệp gần 500 dòng, đo trước khi thêm: `shared-pool-line-facts.service.ts`, `purchase-invoice-missing-periods-query.service.ts`.

## 1. F1 — giá theo tháng

- Sửa `budgets/seat-month/seat-month-subscription.service.ts` `computePlan`:

```ts
const prices = await this.seatLedger.pricesOfMonth(lines.map((line) => line.id), input.month, tx);
const linePriceByPlan = lines.length > 0 ? new Map(lines.map((line) => [line.planId, lineMonthPrice(line, prices)])) : undefined;
```

- `seatLedger: SeatLedgerApi` từ `catalog/public/seat-ledger.api`; `lineMonthPrice` từ `../shared-pool-line/line-month-price.policy`. `linesOfSubscription` của `SubscriptionPeriodApi` phải trả `id`; thiếu thì thêm vào kiểu công khai.
- Test: VD-F1, F1b ở `test/integration/budgets/`; spec sẵn có `seat-month-subscription.service.spec.ts` thêm ca có và không có lịch sử giá.
- MUT-F1.

## 2. F2 — khoản chưa phân bổ

- `shared-pool-line.policy.ts`:

```ts
/** Ngày giữ không phòng nào chịu; âm ⟹ 0 và `mismatch = true`. */
export function unplacedSeatDays(input: {
  heldSeatDays: bigint; roleRightSeatDays: bigint; emergencySeatDays: bigint; chargedSeatDays: bigint;
}): { days: bigint; mismatch: boolean };
```

- `PoolPeriodMonthCost` thêm `unplacedMinor`; `YearSharedPoolFigures` thêm `unplacedMinor`; cộng vào `unallocatedMinor` ở **mọi** nơi đang cộng `roleRightMinor` (`git grep -n roleRightMinor`): tháng, năm, năm lọc một thuê bao.
- Số ngày đã tính cho phòng: câu đọc mới ở `seat-month.repo.ts`, gộp `days` theo `(subscription_id, plan của assignment)` cho các thuê bao có `seat_month_runs` của tháng.
- API: `unplaced` cạnh `roleRight` ở `budget.dto.ts`, `budget-table-view.service.ts`.
- Test: VD-F2, F2b, F2c. Thêm một test tổng: phòng + trống + theo vai + khẩn cấp + chưa phân bổ = tiền đã mua của tháng, chênh tối đa 1 đơn vị nhỏ nhất mỗi dòng.
- MUT-F2, F2b.

## 3. F3 — khoản đầu kỳ của kỳ gia hạn trễ

- `catalog/public/subscription-period.types.ts` `PaymentScheduleFacts.renewedFromId: string | null` và câu đọc `listPaymentSchedules`.
- `purchase-invoice-missing-periods.policy.ts`:

```ts
export function owedFromOf(schedule: { renewedFromId: string | null; startDate: BusinessDate }, knownOn: BusinessDate): BusinessDate;
```

- `unpaidOfSubscription` dùng hàm này. Nơi khác cũng đọc `recordedAt` để bỏ kỳ cũ (`git grep -n recordedAt -- src/modules/requests`) phải dùng chung.
- Test: VD-F3 integration, VD-F3b unit. Chạy lại test nhắc hóa đơn: số tác vụ nhắc có thể tăng ở seed ⟹ nêu trong PROGRESS, không sửa số để xanh.
- MUT-F3.

## 4. F5 — mọi phòng đã duyệt

- `cycle.policy.ts` `allDepartmentsApprovedOf`: bỏ phòng không có Cost Center; danh sách rỗng ⟹ `false`.
- `cycle-reserve.service.ts` `approvedYearsOf`: gọi `getActiveDepartmentIds(year)` cho từng năm phân biệt, tối đa số năm của một trang.
- `allDepartmentsApprovedOf` còn nơi gọi khác thì soát ý nghĩa ca rỗng.
- Test: VD-F5, F5b. MUT-F5.

## 5. F9 — bù khoản đầu năm

- Tệp mới `requests/grant/ordinary-rights-year-start.listener.ts` + spec, `static readonly binds = [YearStartPassCompletedListeners]`, đăng ký tên `ordinary-rights-catch-up`.
- `LicensingOpenGrantsApi` thêm:

```ts
listOrdinaryCompletedFrom(tx: DbTx, organizationId: string, fromDate: BusinessDate): Promise<{
  revocations: readonly RevocationTaskFacts[];            // status COMPLETED, có `completed`
  grants: readonly { requestId: string; facts: GrantOutcomeFacts }[];
}>;
```

- Loại tác vụ đổi gói tại chỗ ở cả hai danh sách. Dữ kiện `completed` dựng bằng đúng hàm mà lúc hoàn tất dùng; không viết bản thứ hai.
- Điều chuyển: đọc hồ sơ có hiệu lực từ `YYYY-01-01` đã áp, qua `personnel/public`. `requests` không được phụ thuộc module cao hơn: chạy `pnpm arch:check` ngay sau khi thêm import; vướng tầng ⟹ mở điểm mở rộng ở `requests/public`, `personnel` bind vào.
- Khóa một lần: `lockForYearStartCatchUp` với tập Request của cả ba loại.
- Test: VD-F9 → F9d, mỗi ca dựng hai thứ tự rồi so bằng nhau. MUT-F9, F9b.

## 6. F4 — lọc trả lại được

- `budgets/public/budgets.extension-points.ts` `CommitmentReleaseGuard` thêm `openRequestIdsOf(requestIds: readonly string[], tx?: DbTx): Promise<ReadonlySet<string>>`; `requests/spend/commitment-release.listener.ts` cài đặt, dùng chung hằng `ENDED`.
- `commitment.dto.ts` `releasable` (`'true'`), `refine` với `state`; `commitment.repo.ts` thêm điều kiện số còn giữ > 0.
- Test: VD-F4 integration; http: 422 khi kèm `state=RELEASED`. MUT-F4.

## 7. F6, F7 — quyền theo vai ở số cơ sở và dự báo

- `licensing/assignment/assignment.repo.ts` `countHoldingByHolder`: `groupBy` thêm `roleRight`; kiểu trả thêm `roleRight: boolean`. Soát mọi nơi gọi `countSeatsByHolderOfSubscriptions`: gộp lại như cũ nếu không cần tách.
- `baseline.policy.ts` `allocateSeats`: thêm `roleRightByPlan: Map<string, Map<string, number>>`; không vào `byDepartment*`, vẫn vào `held`, `heldByPlan`.
- `sharedPoolLineOf`: thêm `seatsRoleRight`, `roleRightAnnualCost` ở tổng và từng dòng phần mềm. Phần mềm không có seat trống nhưng có seat theo vai vẫn phải hiện.
- F7: tìm nơi dựng dự báo kho (`git grep -n "forecast" -- src/modules/budgets`); thêm một hàm thuần `roleRightRemainingMinor({ monthlyMinor, until, today, year })`.
- Test: VD-F6, F7. MUT-F6, F6b, F7.

## 8. F8, F10 — migration

Một migration, đọc `docs/rules/database-business.md` và chép trigger **bản mới nhất**:

1. cột ảnh chụp ở `budget_review_periods`, gồm vào trigger chặn sửa;
2. `budget_version_decisions_role_check` thêm `FINANCE`;
3. sửa hàng cũ của F10 nếu nối được tới lệnh _Chuyển_ do Finance quyết.

- F8: `budget-review-period-writer.service.ts`, `budget-review.repo.ts`, `budget-review.dto.ts`, `budget-review-query.service.ts`.
- F10: `VersionAdjustmentCreationService` nhận `deciderRole` từ `budget-adjustment-apply.service.ts`, nơi biết ai quyết; không suy từ `actor.roles`. `decision.repo.ts` nới kiểu.
- Test: VD-F8, F8b, F10; so `pg_get_constraintdef` và thân trigger trước, sau. MUT-F10.

## 8b. F12, F14

- **F12:** `budgets/adjustment/budget-adjustment-judge.service.ts` `poolPositionOf`. Phần ước tính là một hàm thuần `runningMonthEstimateMinor(lines: readonly { bought: number; heldByDepartments: number; monthlyMinor: bigint | null }[]): bigint` đặt ở `budgets/shared-pool-line/`; dữ kiện đọc qua `SharedPoolLineFactsService`, dùng chung nguồn giá với F1. Bỏ chú thích `shortcut` ở hàm này. Test: VD-F12, F12b, F12c. MUT-F12.
- **F14:** nơi gọi là `requests/grant/seat-release.service.ts` `afterGrant`; phép tính là hàm thuần mới `monthsPushedToNextYear(...)` ở `requests/grant/`, đếm tháng bằng `calendarMonthsIn` mà `pricing.policy.ts` đang dùng. Ghi số năm sau: `next_year_amount_minor` của Request, và dòng `access_request_line_amounts` của người đó khi là Request nhóm. Đọc `carried-over-rows` và `year-start-commitments.policy.ts` (`keptAmountOf`) trước: hai nơi này phải thấy số mới. Cấp sang năm sau: `budgets/commitment/commitment.service.ts` `raiseYearStart(tx, { requestId, year, addMinor, reference })`, mở qua `budgets/public`; làm sau F9 vì dùng chung bất biến hai thứ tự. Test: VD-F14 → F14d. MUT-F14.

## 9. Kiểm trước khi báo xong

```bash
pnpm check
pnpm test:integration -- budgets requests licensing catalog
pnpm test:http && pnpm openapi:export
```

CI, nightly xanh ở đúng SHA cuối. README `budgets`, `requests`, `licensing`, `catalog`. PROGRESS: bảng VD ⟹ test, MUT đã chạy, GAP, số seed thay đổi kèm lý do.

## 10. Chỗ dễ sai

1. Tính lại tháng cũ sau khi đổi giá: phần chênh phải vào _điều chỉnh kỳ trước_, không ghi đè số đã ký.
2. Seat có hai người giữ trong cùng tháng, một người không thuộc phòng nào.
3. Thuê bao gia hạn trễ hai kỳ liền: cả hai khoản đầu kỳ đều phải hiện.
4. Lượt đầu năm chạy cho nhiều tổ chức hoặc chạy lại sau lỗi giữa chừng.
5. Gói có 2 seat: 1 theo vai, 1 trống. Seat trống là 1, không phải 2 hay 0.
