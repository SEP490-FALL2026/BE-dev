# Prompt lane 1 — budget-lite B1 (dự phòng nhập số) → B2 (Manager rà tháng + đề nghị điều chỉnh) → J (join)

> **Người làm: Owner (qua Neon, chat 1).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`budget-lite-2026-12-03`, đã áp review lượt 1 và lượt 2 —
> `REVIEW-APPLIED.md`). Song song: chat 2 (lane A — trần 20 %), chat 3 (lane C — kho).

Bạn làm lane **B** của gói ngân sách gọn: **B1** (H1) rồi **B2** (H3), cuối cùng **J** (gộp các lane). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/budget-lite-2026-12-03`):
   - `SPEC.md` 1.1 — §1 (H1, H3), §3.1, §3.3, §6, §6.1, §7 mục 1 và 3, §8 (dòng B2), §9 (B1, B2, J), §10 AC-1…AC-3, AC-10…AC-12, AC-18, §12.
   - `PLAN.md` 1.1 — Global Constraints, **§Neo**, Thứ tự/checkpoint, **Lane B** (B1-T1, B2-T1, B2-T2, J).
   - `REVIEW-APPLIED.md` (lượt 1 + lượt 2).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/operational-commands.md` (seed).
3. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`; repo
   skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
# B1
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-b D:/FPT/FALL2026/Code/budget-lite-b origin/dev
# B2 — ngay sau khi push B1, không chờ CP-1
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-b2 D:/FPT/FALL2026/Code/budget-lite-b2 feat/budget-lite-b
# J — chỉ khi điều phối báo B1, A, B2, C đã merge
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/budget-lite-j feat/budget-lite
```

Nhánh tích hợp `feat/budget-lite` do điều phối tạo.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa ca theo SPEC §11). Việc đỏ ⟹ lưu vá WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó,
   không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`,
   integration/e2e đầy đủ local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần:
   `git fetch origin && git merge --no-edit origin/feat/budget-lite`; xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh,
   `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột file khác ⟹ dừng, báo. Push nhánh mình; `gh workflow run ci.yml --ref <nhánh>` — **mọi job
   xanh**. Không PR. Không push `dev`/`main`/`feat/budget-lite` — **trừ** bước J.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.1, ghi `docs/reviews/packages/budget-lite-2026-12-03/OVERNIGHT-DECISIONS-lane-1.md` (D-n: quyết định, lý do, cách lùi),
   làm tiếp. Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### B1-T1 — H1 dự phòng nhập số (PLAN B1-T1, nhánh `feat/budget-lite-b`)

- Bỏ `reservePercent` khỏi body tạo/sửa phiên bản (strictObject ⟹ 422 `VALIDATION_ERROR`); không nhập dự phòng ⟹ **0**; bỏ bắt lý do (gỡ `reserveReasonMissing`,
  `BudgetReasonRequiredError('RESERVE')`, `BUDGET.RESERVE_REASON_REQUIRED` cả ở `test/support/openapi-example-route-codes-budgets.ts:278`); đổi cơ sở không kéo theo dự phòng; bỏ
  `defaultReserve` ở view, giữ `reservePercent` đọc (mới luôn `null`); mô tả API `reserve` nêu hệ quả dự phòng 0.
- Gỡ tham số `BUDGET_RESERVE_DEFAULT_PERCENT` + migration `20261224000100_budget_lite_drop_reserve_default_parameter` (SQL ở PLAN).
- Seed của B1: `budget-files.ts`, `file-builders.ts`, `budget.steps.ts` **chỉ :130-141**, `budget-targets.ts` **chỉ :24-25** (export + comment), `budget.steps.spec.ts` **chỉ :70-85**,
  `shared-demo-v5/finance.ts` (2 phòng dự phòng khác 10 %: một số lẻ, một 0).
- Test: AC-1, AC-2, AC-3 (integration chạy trên CI); sửa ca test cũ dùng `reservePercent`/`RESERVE_REASON_REQUIRED` (danh sách ở PLAN), **không xóa**.
- Sinh + commit file sinh, đồng bộ `origin/feat/budget-lite`, push, CI xanh ⟹ báo điều phối (**CP-1**).

### B2-T1 — báo trưởng phòng hằng tháng (PLAN B2-T1, nhánh `feat/budget-lite-b2`)

`BUDGET_MONTHLY_REVIEW_HEAD` cùng lượt ngày làm việc thứ 5 cho trưởng phòng của **mọi** Cost Center có phiên bản đã duyệt; không phụ thuộc Finance đã chốt; `BUDGET_REVIEW_DUE` của
Finance giữ nguyên. AC-10.

### B2-T2 — đề nghị điều chỉnh + seed (PLAN B2-T2)

Bảng `budget_adjustment_requests` (migration `20261224000300_budget_lite_adjustment_requests`), capability `budgets/adjustment-request/`, `POST /v1/budget-adjustments` nhận
`adjustmentRequestId` (thứ tự khóa kỳ → năm → hàng đề nghị), từ chối, 2 thông báo, Audit, mã lỗi SPEC §6.1 (`BUDGET_ADJUSTMENT.NO_BUDGET` là **422**). Test đăng ký: sửa thẳng file
budgets — `test/support/openapi-example-manifest.ts` (`SUCCESS_MESSAGES` sau `budgetAdjustmentList` :120-125), `openapi-example-route-codes-budgets.ts` (sau `budgetAdjustmentCreate`
:65), file `test/support/api-collection-registry*.ts` đang chứa `budgetAdjustmentList` (chèn sau nó). AC-11, AC-12. Bước seed mới `budget-lite-adjustment.steps.ts` (2/2/2;
`now` = ngày làm việc thứ 5 tháng này nếu đã qua, không thì tháng trước) — **không** đăng ký `index.ts`. Không đổi số migration. Sinh + commit file sinh, đồng bộ, push
`feat/budget-lite-b2`, CI xanh ⟹ báo điều phối (CP-3).

### J — gộp (PLAN §J, chỉ khi điều phối báo B1, A, B2, C đã merge vào `feat/budget-lite`)

1. Worktree `budget-lite-j` trên `feat/budget-lite` (`pull --ff-only` nếu đã có); `git log --oneline origin/dev..HEAD` đủ commit 4 lane.
2. `origin/dev` đã đi tiếp ⟹ `git merge --no-edit origin/dev`: file thông báo/README/spec seed giữ cả hai phía; `openapi.json`, `docs/generated/*` lấy bản `origin/dev` rồi sinh lại;
   migration `20261224…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` lên lớn hơn, giữ thứ tự B1 < A < B2 < C. Không sửa `scripts/verify/merged-migrations.txt`.
3. Đăng ký 3 bước seed (`budget-lite-cap`, `budget-lite-adjustment`, `budget-lite-stock`) ở `shared-demo-v5/index.ts` sau các bước ngân sách/Request hiện có; `shared-demo-v5/README.md`
   §5; spec seed assert số bản ghi SPEC §9 (kể cả `EXPECTED_COUNTS` nếu `fix/pre-demo-pass1` đã vào `dev`).
4. Chỉ khi bước 2 có thay đổi: `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm SPEC §6. Cập nhật
   `src/modules/budgets/README.md`.
5. `docs/reviews/packages/budget-lite-2026-12-03/DOCS-CHANGES.md` (SPEC §14 + ca §11, theo code thật), `PROGRESS.md` (lane, hash, CI).
6. `be-quick-check` đủ 7 bước; commit; **push `feat/budget-lite`** (chỉ bước này); `gh workflow run ci.yml --ref feat/budget-lite`; mọi job xanh (unit, integration, http, flows,
   gates, seed v5). Đỏ ⟹ sửa tối thiểu trên `feat/budget-lite`, ghi lỗi thuộc lane nào. Báo điều phối mở PR vào `dev`.

## Phối hợp

- **Neo** (PLAN §Neo): B2 chèn sau `BUDGET_ADJUSTMENT_DECIDED` ở `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`; chữ ở
  `notification-texts-budget.types.ts`; `budgets.module.ts` `providers` sau `BudgetAdjustment*`, `controllers` sau `BudgetAdjustmentController`; catalog audit sau khối
  `BUDGET_ADJUSTMENT.*`; test đăng ký như B2-T2. Không sắp lại, không sửa dòng lane khác.
- **Không sửa** (trước J): file lane A — `src/core/reserve-draw.ts`, `requests/spend/*`, `requests/budget-check/*`, `requests/spend-approval-view/*`, `access-request.dto.ts`,
  `prisma/models/requests.prisma`, `notification-labels.types.ts`, `ai-assist/decision-analysis/facts/analysis-facts.service.ts`, `budget.steps.ts:280-322`, `budget.steps.spec.ts:20-35`,
  phần còn lại của `budget-targets.ts`, `budget-lite-cap.steps.ts`; file lane C — `budgets/shared-pool-line/*`, `budgets/seat-month/seat-month.repo.ts`, `stock-review/*`,
  `stock-idle-task/*`, `prisma/models/budgets-stock.prisma`, `notification-texts-subscription.types.ts`, `test/support/*budget-lite-stock*`.
- Thứ tự merge vào `feat/budget-lite`: **B1 → A → B2 → C ⟹ J ⟹ CI toàn bộ ⟹ điều phối mở PR vào `dev`**. Không đổi số migration giữa các lane.
- **Song song ngoài gói** (đã kiểm nhánh thật): `origin/feat/plan-switch` sửa `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`,
  `notification-labels.types.ts`, `access-request.dto.ts`, `request-resubmission.service.ts`, `requests.prisma`, migration `20261223…` — khác hunk, git tự gộp.
  `fix/pre-demo-pass1` (chưa lên remote): seed `shared-demo-v5/documents.ts`, `catalog.ts`, `EXPECTED_COUNTS`, `shared-demo-v5/README.md`,
  `optimization/ghost-seat/ghost-seat-revocation.listener.ts` — lane B không sửa các file này (trừ README/`EXPECTED_COUNTS` ở J). Lane B **không** tự đồng bộ `dev`; J làm.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-budget-lane-1.txt`

Theo từng việc (B1-T1, B2-T1, B2-T2, J): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh AC nào), lệnh kiểm + kết quả; link CI từng lần chạy (mọi job); xung đột khi đồng
bộ và cách xử lý; số migration cuối; D-n mới; `git log --oneline origin/dev..HEAD` của `feat/budget-lite-b`, `feat/budget-lite-b2` và (sau J) `feat/budget-lite`. Ghi rõ "pnpm check
toàn bộ chỉ chạy trên CI GitHub".
