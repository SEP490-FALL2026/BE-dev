# PLAN 2.1 — F-1 tháng ranh giới (B1 có điều kiện) + F-2 + F-3 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (một chat Sonnet làm tuần tự, memory `feedback_code_pipeline_sonnet`). Mỗi task:
> `superpowers:test-driven-development` + `agent-skills:incremental-implementation`; kiểm nhanh BE: skill `be-quick-check`; cuối gói: `agent-skills:code-review-and-quality`
>
> - **một** reviewer Opus độc lập (memory `feedback_opus_review_budget`). Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`,
> `superpowers:verification-before-completion`. Bản 2.1 áp `REVIEW-opus.md` lượt 1 và lượt 2 (bảng: `REVIEW-APPLIED.md`).

**Goal:** Với `K2`, tháng chứa ngày hết hạn của quyền cũ chỉ tính một lần trong cả chuỗi; seat của Request tiếp tục được tính thực chi; lượt 01/01 không bỏ phần quyền cũ.

**Architecture:** `renewalChargedFrom` (lõi, thuần) + `RenewalBoundaryService` (requests, đọc "quyền cũ đã tính tháng ranh giới chưa") quyết ngày tính tiền của Request
tiếp tục ở ba nơi định giá. Người đọc về sau (lượt 01/01) suy ngày đó từ số đã lưu của chính Request tiếp tục (`firstChargedDayOf`). Licensing đọc record nối tiếp
(F-2) và trả `requestId` + `previousRequestId`; budgets áp seat-tháng vào lát của Request trước khi Request hiện tại không có lát tháng đó (Q-8). Không migration,
không đổi OpenAPI.

**Tech Stack:** NestJS + Prisma + PostgreSQL, Jest (unit local; integration/http trên CI GitHub).

**Spec:** `SPEC.md` 2.1 cùng thư mục. **Quyết định:** `OPEN-QUESTIONS.md` (Owner 03/12 đã chốt Q-1…Q-9).

## Global Constraints

- Nhánh `fix/f1-boundary-month` từ `origin/dev` mới nhất. Push nhánh được; **không** push `dev`/`main`.
- Commit: `fix(core|requests|licensing|budgets): … (f1 Tn)` · `test(...)` · `docs: … (f1 Tn)`.
- Giá ví dụ: `K2` 600.000 đ/tháng (`600_000n`); số kỳ vọng lấy **đúng** từ SPEC §4.4–§6, §11.
- Không đổi **công thức**: Request cấp mới, `K1`/`K4`/`K5`, seat-tháng theo ngày, `KPI-4`, dòng kho, hóa đơn, `seatLastDay`. **Số** seat-tháng/dòng kho/`KPI-4` đổi do F-2
  là có chủ đích (SPEC §5.1). Không ghi `granted_on` cho record nối tiếp; không migration; `openapi.json` không đổi.
- Mỗi luật mới có spec assert số/`error.code`; refactor giữ kiểm tra cũ; spec cạnh file (memory `feedback_code_prompt_guard_rules`). Test cũ chỉ đổi số có chủ đích, không xóa.
- Kiểm local: `pnpm typecheck` · `pnpm exec eslint <file đổi>` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm jest <spec>`.
  Integration/http **chỉ** trên CI (`gh workflow run ci.yml --ref fix/f1-boundary-month`).

## Review Focus

1. **Quyền cũ cấp muộn sang tháng sau** (S5) ⟹ R2 vẫn tính tháng ranh giới; tháng đó không bao giờ 0 lần — T2, T3, T9.
2. **Lượt 01/01 có Request tiếp tục 0 đ** ⟹ lượt chạy xong, không `NOT_POSITIVE` — T3, T8a, T9.
3. **Record R2 tháng không có lát** ⟹ seat-tháng sang lát của Request trước, không âm, không vượt lát — T6.
4. **Chuỗi R1 → R2 → R3 và chuỗi có bàn giao** ⟹ đúng Request, đúng Request trước — T5, T8b, T9.
5. **Thiếu dữ liệu để biết quyền cũ đã tính tháng ranh giới** ⟹ `false` (tính như A), không ném lỗi — T2.

---

## Đồ thị phụ thuộc

```text
T1 ─┬─ T5 (licensing, grantsOfChains) ─ T2 ─ T3 ─ T4 ─────┐
     └─ T5 ─ T6 (seat-month) ─ T7 (running) ──────────────┤
T1 ─ T8a (01/01) ─ T8b (F-3) ────────────┤
                                          └─ T9 (integration) ─ T10 (docs) ─ CK-3 ─ T11
```

Thứ tự đề nghị (một chat tuần tự): T1 ⟹ T5 ⟹ T2 ⟹ T3 ⟹ T4 ⟹ CK-1 ⟹ T6 ⟹ T7 ⟹ T8a ⟹ T8b ⟹ CK-2 ⟹ T9 ⟹ T10 ⟹ CK-3 ⟹ T11. T2 cần `grantsOfChains` mới của T5 (R2-4). CK-1 sau T1–T5; CK-2 sau T6–T8b.

## Bước 0

- [ ] `git switch -c fix/f1-boundary-month origin/dev`; đọc SPEC §3–§6, §11 và `OPEN-QUESTIONS.md`.
- [ ] Baseline xanh: `pnpm jest src/core/term-limit.spec.ts src/modules/requests/access-request/pricing.policy.spec.ts src/modules/requests/year-start-commitments src/modules/budgets/running-uncommitted src/modules/budgets/seat-month`.

---

### T1 — `renewalChargedFrom` (S, 0.5 h) — SPEC §4.1, §6.1

**Files:** Modify `src/core/term-limit.ts` (sau `:262-263`); Test `src/core/term-limit.spec.ts`.

**Interfaces — Produces:** `renewalChargedFrom(facts: { previousEnd: BusinessDate; start: BusinessDate; kind: TermKind | undefined; boundaryCounted: boolean }): BusinessDate`.

- [ ] Step 1: `it.each` đúng 9 dòng bảng SPEC §6.1 ⟹ FAIL. Step 2: cài (`monthBoundsOf`, `business-date.ts:56-62`). Step 3: PASS + `pnpm typecheck`.
- [ ] Step 4: commit `fix(core): when a K2 renewal is charged from (f1 T1)`.

### T2 — `RenewalBoundaryService` (M, 2 h) — SPEC §4.2

**Files:**

- Create: `src/modules/requests/renewal-request/renewal-boundary.service.ts` (+ `.spec.ts`)
- Modify: `src/modules/budgets/public/budgets.api.ts` (thêm `pricedMonthsOf(requestIds: readonly string[], year: number, tx?: DbTx): Promise<Map<string, number | null>>` — tháng lớn nhất có `share_minor > 0`, null khi không có lát) + repo đọc trong `budgets/commitment/month/commitment-month.repo.ts`
- Modify: `src/modules/licensing/public/licensing-renewal.api.ts` (thêm `requestOfRecord(tx, assignmentId): Promise<string | null>` = `grantsOfChains([assignmentId]).get(assignmentId)?.requestId ?? null` — **cùng luật L2**, không dùng `grantOfChain` (R2-4); cần T5 xong trước hoặc stub chung chữ ký)
- Modify: `src/modules/requests/renewal-apply/renewal-request.repo.ts` (đọc Request tiếp tục có `successorAssignmentId = assignmentId`, trạng thái `YEAR_START_REQUEST_STATES`)

**Interfaces — Produces:** `chargedFromOf(tx, { assignmentId, previousEnd, start, kind }): Promise<BusinessDate>`; nội bộ `boundaryCountedOf(...) : Promise<boolean>` theo SPEC §4.2 bước 1–5.

- [ ] Step 1 (test đỏ, fake API): S1 (lát T3 R1 600.000 ⟹ true ⟹ `'2027-04-01'`); S5 (lát T1, T2 > 0, T3 = 0 ⟹ false ⟹ `'2027-03-02'`); S6 seat nền `previousEnd '2027-03-15'` ⟹ true;
      S7 seat nền `'2027-04-01'` ⟹ false; S8 Request trước là Request tiếp tục có lát T6 ⟹ true; S2 chưa có cam kết 2027, `prev.budgetYear 2026`, `next_year_amount 600_000n`,
      `monthly 600_000n` ⟹ 1 tháng ≥ T1 ⟹ true; **S9** `prev` `K2` có thời hạn, `budgetYear 2026`, `next_year_amount` null, `previousEnd '2027-01-01'` ⟹ true ⟹ `'2027-02-01'` (R2-2);
      **`prev.type 'GROUP_GRANT'`** có lát T3 > 0 ⟹ false (R2-5); `prev` có thời hạn, `budgetYear 2026`, không số lưu, `previousEnd '2026-12-20'` (không sang năm sau) ⟹ đi nhánh lát;
      không cam kết, không số lưu ⟹ false (Review Focus 5); `kind 'K1'` ⟹ `start` (không đọc gì).
- [ ] Step 2: cài; `pnpm arch:check` (requests → budgets/licensing qua `public/` sẵn có).
- [ ] Step 3: commit `fix(requests): read whether the old right counted the boundary month (f1 T2)`.

### T3 — Giá Request tiếp tục: gửi, tính lại, luật (a)(b) (M, 1.5 h) — SPEC §3.2 R1–R4, §6.2, §6.6, §6.7

**Files:** Modify `access-request/pricing.policy.ts:218-246`; `access-request/request-facts.service.ts:100-110,259-269` (`AssessmentInput.renewalChargedFrom?: BusinessDate`);
`renewal-request/renewal-request-writer.service.ts:61-69`; `repricing/repricing.service.ts:46-56`. Test `pricing.policy.spec.ts`, `repricing/repricing.service.spec.ts` (tạo).

**Interfaces:** Consumes `chargedFromOf` (T2). Luật `recurringAmountOf`: (a) `from !== undefined && endDate !== null && from > endDate` ⟹ `PRICED` 0, `months` 0, `nextYearAmount` null —
đặt **trước** `if (startYear > year)` (`:229`); (b) `startYear > year && endDate === null` ⟹ `nextYearAmountMinor = costOf(12)`. Ngày kết thúc R2 vẫn từ `renewalStartOf`.

- [ ] Step 1 (test đỏ, `K2`, `monthlyPriceMinor 600_000n`): S1 `checkDate '2027-02-25', from '2027-04-01', endDate '2027-06-15'` ⟹ 1.800.000, `months 3`;
      S5 `from '2027-03-02', endDate '2027-06-01'` ⟹ 2.400.000; S2 `checkDate '2026-12-20', from '2027-02-01', endDate '2027-04-15'` ⟹ 0 / next 1.800.000;
      §6.2 `checkDate '2026-12-15', from '2027-01-01', endDate '2027-03-30'` ⟹ 0 / next 1.800.000; §6.6 `from '2027-04-01', endDate '2027-03-25'` ⟹ 0 / null;
      **ranh 12→01** `checkDate '2026-12-10', from '2027-01-01', endDate '2026-12-25'` ⟹ 0 / **null** (không 1 tháng); §6.7 `from '2027-02-01', endDate null` ⟹ 0 / 7.200.000;
      `K1` và Request mới `K2` không đổi.
- [ ] Step 2: cài; writer gọi `chargedFromOf` (kind từ `assessed.target.provisioningType` — gọi `assess` với `renewalChargedFrom` sau khi biết kind: đọc `provisioningType`
      của gói trước bằng `catalog.getPlanPrice(facts.planId)`); repricing gọi `chargedFromOf` với `start = renewalStartOf(...)`.
- [ ] Step 3 (repricing spec): S1 `asOf '2027-02-25'` ⟹ `amountMonths 3`; duyệt trễ `asOf '2027-04-05'` ⟹ `from '2027-04-05'`, `amountMonths 3`.
- [ ] Step 4: `pnpm jest` hai spec + `src/modules/requests/renewal-request` xanh; commit `fix(requests): price a K2 renewal from its charged day (f1 T3)`.

### T4 — Lát cam kết của Request tiếp tục (S, 0.75 h) — SPEC R5

**Files:** Modify `spend-effects/spend-effects.service.ts:128-146`; Test `spend-effects.service.spec.ts`.

- [ ] Step 1 (test đỏ): S1 ⟹ lát `2027-04-01`, `05-01`, `06-01` (không `03-01`); S5 ⟹ lát `03-01`…`06-01`.
- [ ] Step 2: `start = request.renewal ? await boundary.chargedFromOf(...) : today`. Step 3: PASS; commit `fix(requests): renewal slices start at the charged month (f1 T4)`.

### CK-1 — `pnpm typecheck && pnpm arch:check && pnpm rules:check && pnpm test:gates`; jest `src/core src/modules/requests src/modules/licensing/assignment` xanh; push + một lượt CI sớm.

### T5 — F-2: loader + `grantsOfChains` (M, 2 h) — SPEC §5.1, L1, L2, L8

**Files:** Modify `licensing/assignment/assignment-seat-month.repo.ts:103-153,175-215` (chọn `predecessorId`; `needsGrant: row.source === 'REQUEST' && row.predecessorId === null`);
`licensing/assignment/assignment-chain.repo.ts:50-64` (+ JSDoc `grantOfChain` `:19-43` nói vì sao hai luật khác, L-3); `licensing/public/licensing-seat-month.types.ts:7-43`
(`SeatOfMonth`, `SeatInForce` thêm `previousRequestId: string | null`). Test `assignment-chain.repo.spec.ts` / `assignment-seat-month.repo.spec.ts` (tạo, `$queryRaw` giả hoặc integration ở T9).

**Interfaces — Produces:** `grantsOfChains(db, ids): Promise<Map<string, { requestId: string; previousRequestId: string | null; renewedEnd: BusinessDate | null }>>`
(`renewedEnd` = `expected_end_date` của record mà tác vụ `EXTEND` ở hàng 1 gắn; null khi hàng 1 là `GRANT`; `SeatInForce`/`SeatOfMonth` thêm `renewedEnd`) — tác vụ ghép
`(t.kind = 'GRANT' AND t.assignment_id = c.id) OR (t.kind = 'EXTEND' AND t.assignment_id = c.predecessor_id)`, `COMPLETED`, `request_id` không null;
xếp `completed_at DESC, id DESC`; `requestId` = hàng 1, `previousRequestId` = `request_id` khác đầu tiên ở các hàng sau (null nếu không có).

- [ ] Step 1 (test đỏ): record R2 (`source 'REQUEST'`, `predecessorId` có, `grantedOn` null) có trong `seatsInForceOfPlans`; record `source 'REQUEST'` không predecessor, chưa cấp ⟹ không.
- [ ] Step 2 (test đỏ, §6.8): R1 → R2 ⟹ R2/R1, `renewedEnd` = hết cũ; R1 → R2 → R3 ⟹ record R3: R3/R2, record R2: R2/R1; record R1 ⟹ R1/null/`renewedEnd` null;
      **tiếp tục seat nền** (không `GRANT`) ⟹ R2/null, `renewedEnd '2027-03-15'`; **tiếp tục rồi bàn giao** (record `HANDOVER` sau R2, SQL giả, nhãn _theory_ — không dựng được
      qua API, R2-3) ⟹ R2/R1.
- [ ] Step 3: cài; hai nơi gọi (`:130`, `:195`) đọc `.requestId`, `.previousRequestId`. Step 4: `pnpm jest src/modules/licensing/assignment` + `pnpm arch:check`.
- [ ] Step 5: commit `fix(licensing): a renewed record holds its seat and belongs to its renewal (f1 T5)`.

### T6 — Seat-tháng áp vào lát Request trước (Q-8) (S, 1 h) — SPEC L3

**Files:** Modify `budgets/seat-month/seat-month-subscription.service.ts:187-192` (khóa cả cam kết của `previousRequestId`); `budgets/seat-month/seat-month-seat-facts.service.ts:51`
(chọn cam kết); Test `seat-month-subscription.service.spec.ts`.

**Interfaces:** chọn cam kết: cam kết năm của `requestId` có lát tháng đó ⟹ nó; không có lát (kể cả **không có cam kết năm đó**, §6.2) nhưng cam kết của `previousRequestId` có lát tháng đó ⟹ cam kết đó; còn lại như cũ
(cam kết của `requestId` hoặc không). `commitmentApplication` (`seat-month.policy.ts:82-99`) giữ nguyên (cap theo lát).

- [ ] Step 1 (test đỏ): S1 tháng 3: record R1 270.968 + record R2 329.032 ⟹ cả hai áp vào lát T3 của R1 (600.000), lát còn 0; tháng 4 record R2 600.000 ⟹ lát T4 của R2.
      S5 tháng 3 ⟹ record R2 áp vào lát T3 của R2. §6.2 tháng 12/2026: R2 không có cam kết 2026 ⟹ record R2 (30–31/12) áp vào lát T12 của R1.
      Lát Request trước đã hết ⟹ áp 0, không âm (Review Focus 3). Khóa cam kết theo thứ tự id như `lockCommitments` (`seat-month-subscription.service.ts:180-195`).
- [ ] Step 2: cài. Step 3: `pnpm jest src/modules/budgets/seat-month` xanh; commit `fix(budgets): boundary seat-month goes to the old right's slice (f1 T6)`.

### T7 — Chi phí đang chạy: Request trước + tháng `renewedEnd` của seat nền (S, 1 h) — SPEC U2, U2b, U5

**Files:** Modify `running-uncommitted/running-uncommitted.policy.ts:5-17,83-123` (`RunningUncommittedSeat.previousRequestId?`, `renewedEnd?`); `running-uncommitted-facts.service.ts:72-102`;
Test `running-uncommitted.policy.spec.ts`.

- [ ] Step 1 (test đỏ, U2 — R2-6): §6.2 record R2 `heldFrom '2026-12-30'`, R2 **không có** cam kết 2026, R1 `HELD` cùng Cost Center ⟹ 0; R2 `HELD` ⟹ 0 (AC-8);
      R2 **có** cam kết năm nhưng khác Cost Center (chuyển phòng), R1 `HELD` ⟹ **đếm như cũ** (U2 không che); không ai có cam kết ⟹ đếm như cũ; seat nền (không Request) ⟹ như cũ.
- [ ] Step 1b (test đỏ, U2b — R2-1): S6 seat nền tiếp tục: record R2 `requestId 'R2'`, `previousRequestId null`, `renewedEnd '2027-03-15'`, `heldFrom '2027-03-15'`, R2 `HELD`
      (lát T4–T6), `today '2027-03-20'`, `year 2027`, giá 600.000, `runMonths` rỗng ⟹ **600.000** (T3); cùng seat `today '2027-04-10'`, `runMonths {3}` ⟹ 0;
      `renewedEnd '2027-04-01'` (ngày 1) ⟹ 0 (R2 có lát T4).
- [ ] Step 2: cài. Step 3: `pnpm jest src/modules/budgets/running-uncommitted`; commit `fix(budgets): running cost of a renewed seat looks at the old request too (f1 T7)`.

### T8a — Lượt 01/01: `countsFrom` + hàng rào H-1 (M, 1.5 h) — SPEC §4.3, Y2–Y5, §6.6

**Files:** Modify `year-start-commitments.policy.ts:26-39` (`YearStartSeat.countsFrom?: BusinessDate | null`), `:77-81` (`seatCountsOn`), `:184-203`, `:207-230`, `:365-387`;
thêm hàm thuần `firstChargedDayOf(candidate, previousEnd)`; `year-start-commitments.repo.ts:10-29` (`YearStartCandidate` thêm `amountMonths`, `renewalPreviousEnd`);
`year-start-commitments-batch.service.ts:413-441,480-503`. Test `year-start-commitments.policy.spec.ts`, `year-start-commitments-batch-monthly.service.spec.ts`.

**Interfaces:** `countsFrom` chỉ cho `RENEWAL` có gói `K2` (`kindsByPlan`); loại khác null. `requestAmountOf` gọi với `from` thì truyền `provisioningType: 'K2'`.

- [ ] Step 1 (test đỏ): `firstChargedDayOf` S2 (`amountMonths 0`, next 1.800.000, monthly 600.000, `newEnd '2027-04-15'`, `previousEnd '2027-01-15'`) ⟹ `'2027-02-01'`;
      R2 duyệt theo A (next 2.400.000) ⟹ `'2027-01-16'`; tổng 0 (`newEnd '2027-01-25'`) ⟹ `'2027-01-26'`.
- [ ] Step 2 (test đỏ): `yearStartAmountOf`/`yearStartMonthsOf` S2 ⟹ 1.800.000, lát T2–T4; R2 không số lưu cùng ngày ⟹ 1.800.000; **01/01 = 0**: seat `countsFrom '2027-01-26'`,
      ngày cuối `'2027-01-25'` ⟹ `judgeYearStart` `NOTHING`, không lát; seat `K1` (`countsFrom` null) ⟹ số như `2879dc1a5`.
- [ ] Step 3 (batch): ứng viên có R2 = 0 cùng ứng viên khác ⟹ `commitBatch` tạo cam kết cho ứng viên khác, không ném `NOT_POSITIVE`.
- [ ] Step 4: cài; `pnpm jest src/modules/requests/year-start-commitments`; commit `fix(requests): the 01/01 pass counts a renewal from its charged month (f1 T8a)`.

### T8b — F-3 (S, 1 h) — SPEC §5.2, Y6

**Files:** Modify `year-start-commitments.repo.ts:427-440` (`renewalsThatBegan` ⟹ `Map<string, { requestId: string; previousExpectedEndDate: BusinessDate }>`);
`year-start-commitments-batch.service.ts:472-505`. Test `year-start-commitments-batch.service.spec.ts`, `next-year-budget-seated.service.spec.ts`.

- [ ] Step 1 (test đỏ): S2 R2 đã áp ⟹ `judgeBatch` 2.400.000 (R1 600.000 + R2 1.800.000); R1 hết 31/12/2026 rồi R2 áp ⟹ R1 `NOTHING`; chuỗi R1 → R2 → R3 ⟹ R1 tới hết cũ của R2,
      R2 tới hết cũ của R3.
- [ ] Step 2: đổi test cũ `year-start-commitments-batch.service.spec.ts:107` (thêm `previousExpectedEndDate` vào fixture; "holds nothing" chỉ khi ngày đó trước 01/01; thêm ca sau 01/01);
      thêm ca R1 + R2 cho `next-year-budget-seated.service.spec.ts:89`.
- [ ] Step 3: cài; jest `src/modules/requests/year-start-commitments src/modules/requests/spend-approval-view`; commit `fix(requests): keep the old request's part when a renewal began (f1 T8b)`.

### CK-2 — `pnpm check` xanh (rules, format, prisma, lint, typecheck, unit, gates, `arch:check`, `arch:docs:check`, build).

### T9 — Integration luồng thật + test cũ (M, 3 h) — AC-1…AC-13

**Files:** Create `test/integration/requests/renewal-boundary-month.integration-spec.ts`; Modify `test/integration/budgets/seat-month.integration-spec.ts`,
`test/integration/licensing/renewal-term-end.integration-spec.ts:273-289` (2026: `String(1 * M)`), `test/integration/licensing/renewal-request.integration-spec.ts:168-181`
(ghim ngày, số theo 2.0); nếu đỏ: `spend-approval-next-year-seats`, `year-start-commitments-renewal`.

Ghim ngày `pretendBusinessToday`; dữ liệu qua API thật (gửi → trưởng phòng → trình → Người duyệt chi → `EXTEND`), không tắt trigger.

- [ ] S1 (AC-1, AC-7): `pricing` 3 tháng 1.800.000; lát T4–T6; seat-tháng T3 270.968 + 329.032 cùng vào lát T3 R1; T4 vào lát R2.
- [ ] **Cấp muộn** S5 (AC-2): R1 duyệt 28/11/2026, `EXTEND`/cấp 02/12/2026 ⟹ R2 2.400.000, lát T3–T6.
- [ ] S2 + lượt 01/01 (AC-3, AC-4); §6.2 (AC-5).
- [ ] **01/01 = 0** (AC-11): nhà thầu hợp đồng hết 25/01/2027, R2 16–25/01 duyệt 12/2026 ⟹ `pretendBusinessToday('2027-01-01')` + `YearStartCommitmentsService.run` chạy xong,
      R2 không cam kết, Request khác cùng lượt có cam kết.
- [ ] **Dòng kho / `KPI-4`** (AC-12): sau `EXTEND` của S1, tháng 4: dòng kho đếm seat R2 là bận (_Trống_ không tăng); `kpi4ForSubscription` gồm seat-ngày của record R2.
- [ ] **Tiếp tục seat nền** (AC-13, S6): seat nhập khởi tạo hết 15/03 ⟹ R2 1.800.000; record R2 quy về R2.
- [ ] **S9** (AC-6b): R1 `K2` 3 tháng duyệt 28/09/2026, cấp 02/10/2026 (seat hết 01/01/2027), R2 3 tháng duyệt 12/2026 ⟹ R2 1.800.000 (T2–T4); lượt 01/01/2027:
      R1 600.000 + R2 1.800.000.
- (Bỏ khỏi integration — R2-3: "tài khoản dịch vụ R1 → R2 rồi bàn giao" không dựng được qua API; đã kiểm bằng unit _theory_ ở T5 Step 2.)
- [ ] Từ chối/rút (AC-10); `K1` 3 tháng không đổi (AC-9).
- [ ] Đổi số test cũ; push; CI. Đỏ ngoài danh sách đỏ theo ngày của `dev` ⟹ sửa. Commit `test: renewal boundary month counted once (f1 T9)`.

### T10 — Tài liệu (S, 1 h) — SPEC §9

**Files:** `src/modules/requests/README.md` (bất biến `:261-296`), `src/modules/budgets/README.md`, `src/modules/licensing/README.md`; Create `docs/reviews/packages/f1-boundary-month-2026-12-03/API-DOCS-CHANGES.md`
(đoạn thay `flows/renewal-request.md:67`, `flows/annual-budget.md:180`, mục F-2, nhãn FE tĩnh — coordinator chép sang Docs).

- [ ] `pnpm openapi:export && git diff --stat openapi.json` rỗng; `pnpm arch:docs:check`; `pnpm exec prettier --check`; commit `docs: renewal boundary month (f1 T10)`.

### CK-3 — mọi job `ci.yml` xanh trên `fix/f1-boundary-month`.

### T11 — Kiểm cuối + seed + review (S, 1 h) — AC-14

- [ ] Seed: CI `installation/seed*`, `seed-check` xanh hoặc đỏ đúng danh sách theo ngày của `dev`.
- [ ] Đi bảng AC, ghi bằng chứng vào `PROGRESS.md` cùng thư mục. Review `agent-skills:code-review-and-quality` + một Opus độc lập; PR vào `dev`, không merge.

---

## Tóm tắt khối lượng

| Task | Cỡ  | Giờ   | Module                  | Phụ thuộc |
| ---- | --- | ----- | ----------------------- | --------- |
| T1   | S   | 0.5   | core                    | —         |
| T2   | M   | 2     | requests, budgets, lic. | T1, T5    |
| T3   | M   | 1.5   | requests                | T2        |
| T4   | S   | 0.75  | requests                | T2        |
| T5   | M   | 2     | licensing               | —         |
| T6   | S   | 1     | budgets                 | T5        |
| T7   | S   | 1     | budgets                 | T5        |
| T8a  | M   | 1.5   | requests                | T1        |
| T8b  | S   | 1     | requests                | T8a       |
| T9   | M   | 3     | test                    | T3–T8b    |
| T10  | S   | 1     | docs                    | T9        |
| T11  | S   | 1     | —                       | CK-3      |
| Σ    |     | 16.25 | 12 task (7 S, 5 M)      |           |

## Self-review

- Phủ SPEC: §4.1 T1; §4.2 T2; R1–R4 T3; R5 T4; L1/L2/L8 T5; L3 T6; U2/U5 T7; §4.3/Y2–Y5/§6.6 T8a; §5.2 T8b; §6.8 T5/T9; §9 T10; §11 T9/T11; L7 (dòng kho/`KPI-4`) T9.
- Tên thống nhất: `renewalChargedFrom`, `boundaryCounted`, `chargedFromOf`, `AssessmentInput.renewalChargedFrom`, `firstChargedDayOf`, `countsFrom`, `previousRequestId`, `pricedMonthsOf`.
- Không task nào quá 5 file nguồn (T2: 4 nguồn + 1 spec; T8a: 3 nguồn + 2 spec).
