# Prompt lane 3 — budget-review-v2 L3 (chỉ _Chuyển_, Finance thực hiện bằng OTP, đề nghị _Chuyển_ hai chiều)

> **Người làm: Owner (qua Neon/Sonnet/Codex, chat 3).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.0** (`budget-review-v2-2026-12-03`). Song song: chat 1 (L1 lõi OTP — bạn
> **chờ CP-1** của chat 1 cho L3-T3), chat 2 (L2 rà soát quý), chat 4 (L4 ban hành MF-4). **Lane tiền** — điều phối review Opus riêng trước merge.

Bạn làm lane **L3**: R2 (đề nghị _Chuyển_ GIVE/ASK của trưởng phòng), R3 (điều chỉnh chỉ còn `TRANSFER`), R4b (Finance **thực hiện** chuyển ngay bằng OTP; Người duyệt chi bỏ quyền duyệt, chỉ xem +
được báo). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/budget-review-v2-2026-12-03/`):
   - `SPEC.md` 1.0 — §1 (điều chỉnh, B2), §3.0 (interface OTP — **chỉ dùng**), **§3.2**, **§3.3**, §6 (dòng adjustment/request), §6.1, §7.2, §8, §9 (lane 3), §10, §11 AC-7…AC-10, AC-14, danh sách
     "test cũ phải sửa", §15 Q-2, Q-3, Q-7, Q-8.
   - `PLAN.md` 1.0 — Global Constraints, §Nhánh, **§Neo** (cột L3), Thứ tự/checkpoint, **Lane 3**, Risks (dòng trigger `budget_adjustments`).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/operational-commands.md` (seed); migration
   `20261113101800_ad1_budget_adjustments` (CHECK + trigger).
3. Nguồn port (đọc, chép có chọn lọc, **không** merge nhánh B2): `git diff origin/feat/budget-lite-b...origin/feat/budget-lite-b2 -- src/modules/budgets prisma test src/cli/seed/steps/budget-lite-adjustment.steps.ts src/cli/seed/steps/budget-lite-adjustment.steps.spec.ts`
   (bỏ `review/reminder/*` — của L2).
4. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:api-and-interface-design`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; repo skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/brv2-transfer D:/FPT/FALL2026/Code/brv2-transfer origin/feat/budget-review-v2
# sau CP-1:
git -C D:/FPT/FALL2026/Code/brv2-transfer fetch origin && git -C D:/FPT/FALL2026/Code/brv2-transfer merge --no-edit origin/feat/budget-review-v2
```

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.0 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. **Luật tiền của _Chuyển_ giữ nguyên** (`OVER_BASE`, `BELOW_FORECAST_FLOOR`,
   `OVER_REMAINING`, `NO_BUDGET`, phòng nhận sẵn sàng, R-48, ngưỡng nguồn); `judgeAdjustment`/`shapeRefusalOf` không sửa.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi, thứ tự khóa kỳ → năm → hàng đề nghị) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa ca theo SPEC §11: (a) luật dùng chung ⟹ viết lại bằng `TRANSFER`, (b) luật chỉ của loại đã bỏ ⟹ ca `KIND_RETIRED`, (c) route
   quyết định ⟹ ca `DECISION_RETIRED`). Việc đỏ ⟹ lưu vá WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ
   local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần: `git fetch origin && git merge --no-edit origin/feat/budget-review-v2`;
   xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh, `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột ở file
   đăng ký chung (PLAN §Neo) mà hai phía chỉ thêm dòng ⟹ giữ cả hai, ghi D-n; xung đột khác ⟹ dừng, báo. Push nhánh mình; `gh workflow run ci.yml --ref <nhánh>` — **mọi job xanh**. Không PR.
   Không push `dev`/`main`/`feat/budget-lite`/`feat/budget-review-v2`.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.0, ghi `docs/reviews/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS-lane-3.md` (D-n: quyết định, lý do, cách lùi), làm tiếp.
   Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### L3-T1 — chỉ _Chuyển_, khóa route quyết định (PLAN L3-T1)

`KIND_RETIRED` 422 (`details.kind`) ở `create` (sau `requireFinance`, trước money/khóa); `decide` ⟹ 409 `DECISION_RETIRED` (route giữ, `deprecated: true`, mô tả + route codes chỉ còn 403 vai + 409);
mô tả DTO `kind`, mô tả + lỗi route create (bỏ `OVER_UNALLOCATED`); sửa test loại cũ theo SPEC §11; `adjustment-calls.ts` giữ hàm cũ trả response cho ca lỗi. AC-7. Commit.

### L3-T2 — đề nghị GIVE/ASK (PLAN L3-T2)

Migration `20261225000200_brv2_adjustment_requests` (SPEC §7.2) + model (neo); `adjustment/budget-adjustment-request.repo.ts`, `adjustment/budget-adjustment-request-link.service.ts`
(`requestMismatchOf`: GIVE ⟹ `fromCostCenterId`, ASK ⟹ `toCostCenterId`, khác năm ⟹ `year`; Q-7 = A), capability `adjustment-request/` (submit với `superRefine` GIVE/ASK + kiểm counterpart,
list lọc `direction`, decline) — port B2, đổi tên trạng thái `TRANSFERRED`; thông báo `BUDGET_ADJUSTMENT_REQUEST_SUBMITTED`/`_ANSWERED` + nhãn; audit `BUDGET_ADJUSTMENT_REQUEST.*`; integration phần gửi/
trùng/không phải trưởng phòng/từ chối, http-spec vai. Commit.

### L3-T3 — thực hiện _Chuyển_ bằng OTP (PLAN L3-T3, **sau CP-1**)

Merge `origin/feat/budget-review-v2`. `budget-transfer.policy.ts` (`transferSubjectKey`, `BT-EXEC-1`) + spec; `budget-transfer-confirmation.service.ts` + route
`POST /v1/budget-adjustments/confirmation-challenges` (`budgetAdjustmentTransferChallengeCreate`, 201 `BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT`; kiểm đủ như thực hiện, không ghi điều chỉnh);
`create` theo **đúng thứ tự SPEC §3.3** (khóa → verify → kiểm lại → ghi `APPROVED` với `decidedBy` = Finance → `apply` → đề nghị `TRANSFERRED` → audit `BUDGET_ADJUSTMENT.TRANSFERRED` → báo
`BUDGET_ADJUSTMENT_TRANSFERRED` cho Người duyệt chi + trưởng phòng hai CC); giữ CHECK `budget_adjustments_created_version_check` + trigger (chọn cách, ghi D-n); `WRONG` ⟹ trả ra rồi ném ngoài
transaction; mapper `toConfirmationApiException(e) ?? toBudgetAdjustmentApiException(e)`. `adjustment-calls.ts` `transfer` mới (challenge + `decryptConfirmationCode`); integration AC-8, AC-9, AC-10
(chuyển từ đề nghị khớp/lệch). Commit.

### L3-T4 — seed (PLAN L3-T4)

`DemoBudgetAdjustment` + `shared-demo-v5/finance.ts` (3 chuyển, SPEC §9); `budget-adjustments.steps.ts` thực hiện bằng `readConfirmationCode`; bước mới `budget-adjustment-requests.steps.ts` (2 `SUBMITTED`
GIVE + ASK, 2 `TRANSFERRED`, 2 `DECLINED`) + spec — **không** đăng ký `index.ts` (J). Sinh + commit file sinh, đồng bộ, push `feat/brv2-transfer`, CI xanh ⟹ báo điều phối (CP-2).

## Phối hợp

- **Neo** (PLAN §Neo, cột L3): mã sau `'BUDGET_ADJUSTMENT_DECIDED'` ở `notifications.types.ts`/`inbox.policy.ts`/`notification-target.policy.ts`; chữ sau khối `BUDGET_ADJUSTMENT_DECIDED` của
  `notification-texts-budget.types.ts`; nhãn sau `BUDGET_ADJUSTMENT_DECIDED` (:298) của `notification-labels.types.ts`; `budgets.module.ts` `controllers` sau `BudgetAdjustmentController`, `providers` sau
  `BudgetAdjustmentQueryService`; audit sau khối `BUDGET_ADJUSTMENT.*`; manifest `SUCCESS_MESSAGES` sau `budgetAdjustmentList`; route codes key `budgetAdjustment*`/`budgetAdjustmentRequest*`; Prisma
  model sau `model BudgetAdjustment` + 1 dòng quan hệ trong nó.
- **Không sửa:** `src/modules/identity-access/**`, `notifications/email/**`, seed-run/seed.command (L1); `src/modules/budgets/review/**`, `demo.steps.ts` (L2); `budgets/version/**`, `budgets/budget/**`
  (trừ khi `BudgetFactsService` thiếu hàm — ghi D-n, thêm hàm mới, không sửa hàm cũ), `cycle/**`, `enum BudgetVersionState`, `budget.steps.ts`, `builders/budget.builder.ts` (L4); `shared-demo-v5/index.ts`
  (J); file gói budget-lite (B1/A/C).
- Thứ tự merge vào `feat/budget-review-v2`: **L1 → L2/L3/L4 (xong trước vào trước) ⟹ J**. Migration của bạn **`20261225000200`**, không đổi.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-brv2-lane-3.txt`

Theo từng việc (L3-T1…T4): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh AC nào), test cũ đã đổi (tên ca cũ → mới, loại a/b/c), lệnh kiểm + kết quả; link CI từng lần chạy (mọi job); xung
đột khi đồng bộ và cách xử lý; số migration cuối; D-n mới (nhất là cách giữ CHECK/trigger khi ghi `APPROVED`); `git log --oneline origin/feat/budget-review-v2..HEAD` của `feat/brv2-transfer`. Ghi rõ
"pnpm check toàn bộ chỉ chạy trên CI GitHub".
