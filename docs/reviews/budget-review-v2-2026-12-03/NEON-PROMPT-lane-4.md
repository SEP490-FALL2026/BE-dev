# Prompt lane 4 — budget-review-v2 L4 (MF-4: Duyệt ⟹ chờ ban hành ⟹ Finance ban hành bằng OTP)

> **Người làm: Owner (qua Neon/Sonnet/Codex, chat 4).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`budget-review-v2-2026-12-03`). Song song: chat 1 (L1 lõi OTP — bạn
> **chờ CP-1** của chat 1 cho L4-T2), chat 2 (L2 rà soát quý), chat 3 (L3 _Chuyển_). **Lane quyền/ngân sách** — điều phối review Opus riêng trước merge.

Bạn làm lane **L4**: R5 — Người duyệt chi _Duyệt_ phiên bản ⟹ `APPROVED_AWAITING_ISSUE` (chưa hiện hành) ⟹ Finance ký ban hành bằng OTP (một mã cho nhiều phiên bản) ⟹ hiện hành; seed ban hành sẵn.
Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/budget-review-v2-2026-12-03/`):
   - `SPEC.md` 1.1 — §1 (MF-4), §3.0 (interface OTP — **chỉ dùng**), **§3.5** (gồm "Trước khi ban hành, Request dùng gì?" và danh sách trạng thái phải cập nhật), §6 (dòng version), §6.1
     (`NOT_AWAITING_ISSUE`), §7.3, §7.4, §8 (`BUDGET_VERSION_ISSUED`), §9 (lane 4), §10, §11 AC-11, AC-12, AC-14, danh sách "test cũ phải sửa", §13 (rủi ro), §15 Q-4, Q-5.
   - `PLAN.md` 1.1 — Global Constraints, §Nhánh, **§Neo** (cột L4), Thứ tự/checkpoint, **Lane 4**, Risks.
   - **Gốc code:** tip `origin/feat/budget-review-v2` — điều phối tạo từ tip `origin/feat/budget-lite` **sau khi gói gọn CI 8/8** (chứa `8a768eaf1` + sửa seed `peopleOverTheWeeklyCap` của J); kiểm `git merge-base --is-ancestor 8a768eaf1 origin/feat/budget-review-v2`. Nhánh tích hợp chưa có ⟹ chưa bắt đầu. Số dòng trong SPEC/PLAN chỉ tham khảo, có thể lệch —
     **neo theo tên** (hàm, khóa, mục). Luật SPEC tự chế (Owner chưa nói) ở SPEC §3.6; quyết định Owner O-1…O-5 ở SPEC §15 cuối.
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/operational-commands.md` (seed); migration
   `20261028100000_final_vocabulary_values` (mẫu thêm giá trị enum), `20261029100600_budget_lifecycle_structure:294-296` (index đang làm).
3. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:api-and-interface-design`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; repo skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/brv2-issue D:/FPT/FALL2026/Code/brv2-issue origin/feat/budget-review-v2
# sau CP-1 — theo điều kiện đo được bên dưới (không chờ ai báo):
git -C D:/FPT/FALL2026/Code/brv2-issue fetch origin && git -C D:/FPT/FALL2026/Code/brv2-issue merge --no-edit origin/feat/budget-review-v2
```

**CP-1 đo được (tự kiểm, không chờ chat 1 hay điều phối báo; Owner merge PR, bạn được tự merge nhánh L1 vào nhánh mình):** làm xong các task **không** OTP, rồi mỗi 20'
chạy `git -C D:/FPT/FALL2026/Code/brv2-issue fetch origin` và kiểm theo thứ tự:

1. `git -C D:/FPT/FALL2026/Code/brv2-issue cat-file -e origin/feat/budget-review-v2:src/modules/identity-access/public/confirmation-challenges.api.ts` thành công ⟹
   `git merge --no-edit origin/feat/budget-review-v2`.
2. Không thì: `git log origin/feat/brv2-otp --grep "brv2 L1-T3" --oneline` có commit **và** `gh run list --branch feat/brv2-otp --workflow ci.yml --limit 1 --json conclusion,headSha` trả
   `conclusion = "success"` với `headSha` = `git rev-parse origin/feat/brv2-otp` ⟹ `git merge --no-edit origin/feat/brv2-otp` (đường lùi), ghi D-n kèm SHA. Kiểm đã nhận:
   `git merge-base --is-ancestor <SHA> HEAD`.
3. Chưa đủ cả hai ⟹ chờ tiếp; **không** chép tay code L1, không tự viết lõi OTP. Quá 6 giờ kể từ lúc bắt đầu ⟹ ghi D-n "chặn CP-1", dừng phần OTP, báo.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. Chỗ đọc "hiện hành" (`state: 'APPROVED'` đơn lẻ) **không** đổi; phiên bản origin
   `ADJUSTMENT` vẫn `APPROVED` ngay; _Trả về sửa_, checklist 4.7, SoD-8 (người lập ≠ người duyệt phiên bản) giữ.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi, thứ tự khóa phiên bản → năm) của code cũ trong commit message và giữ hết; chuyển `attachWaiting` nguyên khối (audit
   `BUDGET_COMMITMENT.ATTACHED`, ngưỡng) sang ban hành, không viết lại.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa theo SPEC §11: suite dựng ngân sách qua duyệt ⟹ duyệt + ban hành qua helper `approvedBudget`/`issueVersions`; gồm **14 suite**
   duyệt qua `harness.decideVersion` liệt kê ở SPEC §11 — tìm bằng `rg -n "decideVersion\(|budget-versions/.*/decision" test src/cli`). Việc đỏ ⟹ lưu vá WIP
   (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ
   local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần: `git fetch origin && git merge --no-edit origin/feat/budget-review-v2`;
   xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh, `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột ở file
   đăng ký chung (PLAN §Neo) mà hai phía chỉ thêm dòng ⟹ giữ cả hai, ghi D-n; xung đột ở `test/http/platform/openapi-presentation.http-spec.ts` `toHaveLength(N)` ⟹ **tự giải**: N = số của `origin/feat/budget-review-v2` + số route mới của lane bạn (+2; gốc 491, sau ghép 499), ghi D-n, không dừng; xung đột khác ⟹ dừng, báo. **Trần 400 dòng `test/support`** (gate `test-support-structure`): không thêm vào `openapi-example-manifest.ts`, `api-coverage-manifest.ts`, `api-collection-registry-nested.ts`, `budget-harness.ts` — chỉ ghi vào khối `// L4` của 4 file `test/support/…-brv2.ts` do L1 tạo.
   Push nhánh mình; `gh workflow run ci.yml --ref <nhánh>` — **mọi job xanh** (nhất là integration + flows: rủi ro lớn nhất của gói). Không PR. Không push `dev`/`main`/`feat/budget-lite`/`feat/budget-review-v2`.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.1, ghi `docs/reviews/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS-lane-4.md` (D-n: quyết định, lý do, cách lùi), làm tiếp.
   Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### L4-T1 — trạng thái mới, chưa đổi hành vi duyệt (PLAN L4-T1)

Migration `20261225000300_brv2_version_awaiting_issue_value` (**chỉ** `ALTER TYPE … ADD VALUE IF NOT EXISTS 'APPROVED_AWAITING_ISSUE'`) và `20261225000400_brv2_version_awaiting_issue_index` (index
đang làm gồm giá trị mới); enum Prisma (chỉ khối `enum BudgetVersionState`); `rg -n "CHANGES_REQUESTED" src` ⟹ cập nhật từng chỗ theo nhóm SPEC §3.5 (bảng trong commit message); `neverCurrent`;
AC-12. Commit.

### L4-T2 — duyệt ⟹ chờ ban hành; ban hành OTP (PLAN L4-T2, **sau CP-1**)

Merge `origin/feat/budget-review-v2`. `decisionOutcomeOf('APPROVE')` ⟹ state `APPROVED_AWAITING_ISSUE`; `VersionDecisionWriter` bỏ `attachWaiting`; `version-issuance.service.ts` (`BV-ISSUE-1`,
`subjectKeyOf`, `issueCode`, `issue` tất-cả-hoặc-không; **thứ tự khóa** SPEC §3.5: mọi hàng version của mọi (CC, năm) theo id tăng → khóa năm từng CC theo **id CC tăng** → verify (không lấy
hàng version nào sau khóa năm; ca integration đồng thời ban hành 2 CC ‖ chuyển giữa 2 CC đó), `setState('APPROVED')` + `attachWaiting` + audit `BUDGET_VERSION.ISSUED` + `BUDGET_VERSION_ISSUED`); lỗi
`BUDGET_VERSION.NOT_AWAITING_ISSUE` 409; controller mới path `budget-version-issuances` (`budgetVersionIssueChallengeCreate` 201, `budgetVersionIssue` 200); mô tả `budgetVersionDecide`; đăng ký thông báo
(neo) + sửa chữ `BUDGET_VERSION_DECIDED`; audit (neo). Khối `// L4` của 4 file `test/support/…-brv2.ts`; `openapi-presentation.http-spec.ts` +2. Helper `approvedBudget`
(`test/support/builders/budget.builder.ts`) ⟹ duyệt + ban hành qua `decryptConfirmationCode`; helper mới `issueVersions(ctx, financeAccount, ids)` ở **file support riêng** (vd
`test/support/budget-issuance.ts`; `budget-harness.ts` đã 394/400 dòng). Sửa `mf4-budget.flow-spec.ts`, `budget-bm10-routes.http-spec.ts` và **14 suite** SPEC §11 (`test/e2e/budget-version.e2e-spec.ts`,
`_serial/database-runtime-role-budget-write`, `budgets/{budget-attachment-access, budget-lifecycle-guards, budget-version-history, budget-version-legacy-quarters, budget-version-sod8,
version-checklist}`, `installation/budget-rejection-compatibility`, `organization/budget-notices`, `requests/{budget-decisions, budget-proposal-succession, budget-year-end, budget-year-ended-writes}`):
ca cần ngân sách hiện hành sau duyệt ⟹ thêm ban hành; ca chỉ kiểm quyết định ⟹ assert `APPROVED_AWAITING_ISSUE`; liệt kê từng ca trong commit message. Integration mới
`budget-version-issuance.integration-spec.ts` AC-11. Commit.

### L4-T3 — seed ban hành (PLAN L4-T3)

`src/cli/seed/steps/budget.steps.ts`: `approve` giữ chỉ duyệt; hàm mới `issue(ctx, versionId)` = Finance challenge `{versionIds:[id]}` ⟹ `ctx.accounts.readConfirmationCode` ⟹ `POST /budget-version-issuances`;
**`versionTurn`** thêm nhánh `version.state === 'APPROVED_AWAITING_ISSUE' && stage === 'APPROVED'` ⟹ `act(ctx, 'Finance ban hành phiên bản', () => issue(ctx, version.id))` — chạy lại sau lỗi giữa duyệt
và ban hành vẫn tới đích (không `conflict`). Ca cuối `budget.steps.spec.ts`: "đang chờ ban hành ⟹ ban hành", "đã `APPROVED` ⟹ present". Seed-rerun `budgetVersionsOfTheYear: { APPROVED: 4 }` phải giữ.
Không đụng `prepareTurn` (B1), bước năm sau, phần của A. Năm sau giữ ở đề xuất (Q-5 = A). Sinh + commit file sinh, đồng bộ, push `feat/brv2-issue`, CI xanh ⟹ báo điều phối (CP-2).

### L4-T4 — chữ chính sách `POL-MF4` theo luật đang chạy (thêm 03/12 sau review gói gọn I-1)

Chỉ sửa **chữ** trong `src/modules/policies/initial/pol-mf4.types.ts` (văn bản này được ghi vào CSDL lúc cài đặt và `seed:reset` — Người duyệt chi trả lời checklist
theo nó khi demo). Không đổi cấu trúc, mã bước, mã checklist (`4.7-05` giữ mã), số bước; không đụng file policy khác.

1. **B1 (gói gọn, D-6):** bỏ mọi câu "dự phòng mặc định 10 %" / "khác mặc định có lý do" (Quy định mục 1 khoảng dòng 24, đoạn khoảng dòng 32, checklist `4.7-05`
   khoảng dòng 66). `4.7-05` ⟹ "Dự phòng hợp lý với rủi ro của phòng (Finance nhập số; không có mặc định)".
2. **R3/R4 (lane 3):** Finance "lập điều chỉnh (không quyết)" ⟹ Finance **thực hiện** điều chỉnh _Chuyển_ bằng OTP; Người duyệt chi **không** duyệt điều chỉnh, chỉ xem và nhận
   thông báo; bỏ _Bổ sung_ / _Trả lại_ / _Giảm Trần năm_ khỏi chữ (đoạn "Ngoại lệ" "lãnh đạo lấy bớt tiền sau khóa kỳ ⟹ _Giảm Trần năm_…" ⟹ ghi là ngoài hệ thống; tổng
   ngân sách không đổi trong năm).
3. **R1 (lane 2):** "chốt tháng" ⟹ chỉ rà soát **quý** (tháng 3/6/9; tháng 12 là đóng năm 01/01), ký biên bản quý bằng OTP.
4. **R5 (lane này):** Người duyệt chi _Duyệt_ ⟹ phiên bản **chờ ban hành**; Finance ký ban hành bằng OTP thì mới hiện hành.
5. Spec có sẵn của policy (`initial-policies.policy.spec.ts` hoặc tương đương) — chỉ sửa chuỗi mong đợi nếu spec so nguyên văn; không xóa ca. Thêm 1 assert: chữ `POL-MF4` không
   còn chứa `mặc định 10`. Commit riêng `docs(policies): POL-MF4 text follows budget-lite and budget-review-v2 (L4-T4)`.

## Phối hợp

- **Neo** (PLAN §Neo, cột L4, theo tên): mã sau `'BUDGET_VERSION_DECIDED'` ở `notifications.types.ts`/`inbox.policy.ts`; target sau `BUDGET_THRESHOLD_REACHED` ở `notification-target.policy.ts`; chữ ở khối
  `BUDGET_VERSION_DECIDED` của `notification-texts-budget.types.ts`; `budgets.module.ts` dòng `import` sau import `VersionDecisionWriter`, `controllers` sau `BudgetVersionsController`, `providers` sau
  `VersionDecisionWriter`; audit sau `BUDGET_VERSION.APPROVED`; message/route codes/coverage/registry **chỉ** trong khối `// L4` của 4 file `test/support/…-brv2.ts`; `openapi-presentation.http-spec.ts` +2;
  Prisma chỉ `enum BudgetVersionState`.
- **Không sửa:** `src/modules/identity-access/**`, `notifications/email/**`, seed-run/seed.command (L1); `budgets/review/**`, `demo.steps.ts` (L2); `budgets/adjustment*/**`, `budget-adjustments.steps.ts`,
  `adjustment-calls.ts`, model mới trong `budgets.prisma`, `seed-steps.ts`, `seed-rerun.integration-spec.ts` (L3); `shared-demo-v5/index.ts`; `budget.steps.ts` `prepareTurn` (B1), phần của A, `requests/**` (đọc trạng thái hiện hành qua `BudgetsApi` —
  **không** đổi; nếu thấy chỗ requests liệt kê trạng thái phiên bản ⟹ ghi D-n, không sửa).
- Thứ tự merge vào `feat/budget-review-v2` (**Owner merge**): **L1 → L2/L3/L4 (xong trước vào trước) ⟹ J**. Migration của bạn **`20261225000300`**, **`20261225000400`**, không đổi.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-brv2-lane-4.txt`

Theo từng việc (L4-T1…T3): xong/dở/chặn, hash, file chính, bảng các chỗ trạng thái đã đổi (file:line, nhóm), test mới (tên + chứng minh AC nào), test cũ đã đổi (tên ca cũ → mới), lệnh kiểm + kết
quả; link CI từng lần chạy (mọi job); xung đột khi đồng bộ và cách xử lý; số migration cuối; D-n mới; `git log --oneline origin/feat/budget-review-v2..HEAD` của `feat/brv2-issue`. Ghi rõ "pnpm check toàn
bộ chỉ chạy trên CI GitHub".
