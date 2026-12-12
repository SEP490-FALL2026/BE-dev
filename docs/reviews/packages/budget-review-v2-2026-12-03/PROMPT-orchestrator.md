# Prompt điều phối — budget-review-v2 (một chat, subagent song song, tự ghép)

> **Người làm: Owner dán nguyên văn vào MỘT chat** (Claude Code Sonnet hoặc Neon). Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`docs/reviews/packages/budget-review-v2-2026-12-03`).
> File này thay cả 4 prompt lane cũ. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## 0. Vai trò của bạn (chat điều phối)

- Bạn **sở hữu nhánh tích hợp `feat/budget-review-v2`** (đã tạo từ `c19dfbcaa` = tip `feat/budget-lite`, gói ngân sách gọn CI 8/8; chứa `8a768eaf1`). PR gói gọn #152 đang chờ Owner: nếu
  `origin/dev` hoặc `origin/feat/budget-lite` đi tiếp ⟹ bạn `git merge --no-edit` nó vào nhánh tích hợp (luật xung đột §2 mục 7).
- Bạn chia việc cho **subagent** (công cụ Agent/Task của chat), mỗi subagent một **worktree + nhánh lane riêng**; bạn review diff từng lane theo SPEC rồi **tự merge** lane vào nhánh tích hợp; cuối cùng
  bạn làm J (ghép) và chạy CI toàn bộ.
- Được push: `feat/budget-review-v2` và 4 nhánh lane `feat/brv2-otp`, `feat/brv2-review`, `feat/brv2-transfer`, `feat/brv2-issue`. **Không** push `dev`/`main`/`feat/budget-lite`. **Không** mở PR (điều
  phối Claude mở PR `feat/budget-review-v2` → `dev` sau khi review; Owner merge PR đó).
- Repo: `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Worktree tích hợp: `D:/FPT/FALL2026/Code/brv2-j`. Worktree lane: `D:/FPT/FALL2026/Code/brv2-otp`, `brv2-review`,
  `brv2-transfer`, `brv2-issue` (mỗi worktree `pnpm install --frozen-lockfile` riêng).

## 1. Đọc trước (bạn đọc đủ; subagent đọc phần riêng trong brief)

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`. Tài liệu gói đọc trên `origin/dev` nếu PR tài liệu đã merge, nếu chưa: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/budget-review-v2-2026-12-03` — `SPEC.md` 1.1 (toàn bộ; §3.0 interface OTP chốt, §3.6 luật SPEC tự chế, §15 cuối O-1…O-5 đã chốt), `PLAN.md` 1.1
   (toàn bộ: Global Constraints, §Nhánh, §Neo, Lane 1–4, J, Risks), `REVIEW-SPEC-opus.md` §6. Số dòng trong SPEC/PLAN chỉ tham khảo — **neo theo tên** (hàm, khóa, mục).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/decisions/0019-module-tiers-and-public-api.md`,
   `docs/rules/operational-commands.md` (seed).
3. Skill: `superpowers:dispatching-parallel-agents` + `superpowers:subagent-driven-development` (chia và giao subagent), `superpowers:executing-plans`, `superpowers:test-driven-development`,
   `agent-skills:api-and-interface-design`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`; repo skill `be-quick-check`, `create-migration`. Ghi tên skill
   đã đọc ở đầu log.

## 2. LUẬT CỨNG (áp cho bạn và mọi subagent — dán nguyên mục này vào đầu mỗi brief)

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. Luật tiền của _Chuyển_ (`judgeAdjustment`/`shapeRefusalOf`) không sửa; không sửa
   `requests/purchase-invoice/**` (Q-6 = A).
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi, thứ tự khóa) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code` (hoặc `reason` của `ConfirmationRefusedError`), không chỉ HTTP status. Luật tiền + OTP có integration DB thật (chạy trên CI).
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa ca theo SPEC §11). Việc đỏ ⟹ lưu vá WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ;
   không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ, kiểm từng mục của brief trước khi ghi `xong`; không `xong` khi còn dở.
6. **Local chỉ `be-quick-check`** (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest **file đụng tới**). Không chạy `pnpm check`, `test:http`, integration/e2e local. **Không
   dùng chung DB test**: subagent không chạy test cần PostgreSQL; integration/http/flows/seed chỉ trên CI GitHub: `gh workflow run ci.yml --ref <nhánh>` — **mọi job xanh**.
7. **File sinh** chỉ qua generator, sinh và **commit**: `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`. Khi merge: xung đột **chỉ** ở file sinh ⟹
   `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh, `git add openapi.json docs/generated`, kết thúc merge (không sửa tay).
8. **Trần 400 dòng `test/support`** (gate `test-support-structure`): không thêm vào `openapi-example-manifest.ts` (398), `api-coverage-manifest.ts` (397), `api-collection-registry-nested.ts` (367),
   `budget-harness.ts` (394). L1 tạo 4 file `test/support/openapi-example-messages-brv2.ts`, `openapi-example-route-codes-brv2.ts`, `api-collection-registry-nested-brv2.ts`,
   `api-coverage-manifest-brv2.ts`, mỗi file ba khối `// L2 review`, `// L3 transfer`, `// L4 issue`; lane L2–L4 **chỉ** ghi vào khối của mình.
9. **Đếm route** `test/http/platform/openapi-presentation.http-spec.ts` `toHaveLength(N)`: mỗi lane đặt N = số của tip tích hợp lúc tạo nhánh + route mới của lane (L1 +0, L2 +2, L3 +4, L4 +2). Khi
   merge mà xung đột dòng này ⟹ **tự cộng** (gốc 491, sau đủ 4 lane **499**), ghi D-n, không dừng.
10. **Neo** (PLAN §Neo): file đăng ký chung mỗi lane chỉ chèn ngay sau mục neo của mình (theo tên), không sắp lại, không sửa dòng lane khác. Hàm mới của `BudgetFactsService` chỉ thêm **cuối class**
    (gate audit kiểm đúng số dòng `budgetAuditEvent`). ADR-0019: `budgets` không import `requests`; `identity-access` không import `budgets`; budgets dùng OTP **chỉ** qua
    `identity-access/public/*` + `IdentityAccessConfirmationFacadeModule`.
11. Migration số cố định: L1 `20261225000100`, L3 `20261225000200`, L4 `20261225000300` + `20261225000400`; L2 không có. Chỉ J đổi tên nếu `dev` có số lớn hơn.
12. Commit nhỏ, tiếng Anh, `feat(budgets|identity-access|notifications|policies): … (brv2 L<n>-T<m>)` / `test(...)` / `docs: …`; **không** dòng co-author/attribution AI.
13. Chạy qua đêm: cần chọn ⟹ phương án **an toàn nhất theo SPEC 1.1**, ghi D-n (quyết định, lý do, cách lùi), làm tiếp. Subagent ghi D-n trong **báo cáo trả về**; chỉ bạn ghi file
    `docs/reviews/packages/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS.md` trên nhánh tích hợp (mã `D-L1-1`, `D-L2-1`, …, `D-J-1`). **Chỉ dừng** khi phải xóa test/code ngoài SPEC, đổi nghiệp vụ ngoài SPEC,
    push `dev`/`main`, phá dữ liệu.

## 3. Thứ tự

### Pha 0 — chuẩn bị (bạn)

1. `git worktree add D:/FPT/FALL2026/Code/brv2-j feat/budget-review-v2` (hoặc `pull --ff-only` nếu đã có); `git merge-base --is-ancestor c19dfbcaa HEAD`.
2. `origin/dev` / `origin/feat/budget-lite` có commit mới không có trong tích hợp ⟹ merge vào (luật 7), `be-quick-check` (typecheck + gates), push `feat/budget-review-v2`.

### Pha 1 — L1 lõi OTP (một subagent, hoặc chính bạn)

1. `git worktree add -b feat/brv2-otp D:/FPT/FALL2026/Code/brv2-otp origin/feat/budget-review-v2` ⟹ giao **Brief L1** (§5).
2. L1 trả về (quick check xanh, push `feat/brv2-otp`, CI xanh mọi job, run id) ⟹ bạn **review diff** (§4) ⟹ trong `brv2-j`: `git merge --no-ff --no-edit origin/feat/brv2-otp` ⟹ `be-quick-check`
   (typecheck, arch:check, test:gates) ⟹ push `feat/budget-review-v2`. Ghi SHA tích hợp sau L1 (`<SHA-L1>`).
3. Không sang Pha 2 khi L1 chưa ở nhánh tích hợp.

> **Chat không có công cụ subagent** (vd Neon không giao được việc song song): làm **tuần tự** L1 ⟹ L2 ⟹ L3 ⟹ L4 bằng chính bạn, vẫn mỗi lane một worktree + nhánh
> riêng tạo từ tip tích hợp mới nhất, vẫn CI xanh từng nhánh lane, review diff (§4) rồi merge như Pha 2. Không gộp nhiều lane vào một nhánh.

### Pha 2 — L2, L3, L4 song song (3 subagent)

1. Sau khi `<SHA-L1>` đã push: tạo 3 worktree **từ tip tích hợp**:
   `git worktree add -b feat/brv2-review D:/FPT/FALL2026/Code/brv2-review origin/feat/budget-review-v2` (tương tự `feat/brv2-transfer` → `brv2-transfer`, `feat/brv2-issue` → `brv2-issue`).
2. Giao **Brief L2, L3, L4** cùng lúc. Lane không cần chờ hay đồng bộ gì trong lúc làm.
3. Lane trả về (quick check xanh, push nhánh lane, CI xanh mọi job, run id, D-n) ⟹ bạn review diff (§4) ⟹ merge **lần lượt, xong trước vào trước** vào `feat/budget-review-v2`:
   `git merge --no-ff --no-edit origin/feat/brv2-<lane>`. Xung đột: file sinh ⟹ luật 7; số route ⟹ luật 9; file đăng ký chung mà hai phía chỉ thêm dòng ⟹ giữ cả hai; xung đột khác ⟹ bạn sửa **tối thiểu**,
   ghi `D-J-n`. Sau mỗi merge: sinh lại file sinh, `be-quick-check` (typecheck, lint, arch:check, test:gates, jest file đụng), push tích hợp.
4. Lane CI đỏ ⟹ trả lại đúng subagent đó (kèm log job đỏ) để sửa trên nhánh lane; không merge lane đỏ.

### Pha 3 — J ghép (bạn, theo PLAN §J)

1. Trong `brv2-j`: `git merge-base --is-ancestor c19dfbcaa HEAD`; `git log --oneline origin/dev..HEAD` đủ commit gói gọn + L1–L4.
2. `origin/dev` đã đi tiếp ⟹ `git merge --no-edit origin/dev`: file sinh theo luật 7; migration `20261225…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` lên lớn hơn, giữ thứ tự L1 < L3 < L4-300 <
   L4-400. Không sửa `scripts/verify/merged-migrations.txt`.
3. **Kiểm** (L3/L4 đã làm, bạn không tự đặt số): bước `demo.budget-adjustment-requests` nằm trong `src/cli/seed/seed-steps.ts` (`afterRequests` + `AFTER_EVERY_REQUEST`; không phải
   `shared-demo-v5/index.ts`); `seed-rerun.integration-spec.ts` có `budgetAdjustments: { APPROVED: 5 }` + `budgetAdjustmentRequests` 2/2/2, `budgetVersionsOfTheYear: { APPROVED: 4 }` (SPEC §9, AC-13);
   `NOT_IN_V5` vẫn có `demo.budget-reviews` (O-3); `openapi-presentation.http-spec.ts` = **499**. Sai ⟹ sửa tối thiểu, ghi lane. `shared-demo-v5/README.md` §5.
4. `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm SPEC §6 (+ gói gọn). Cập nhật `src/modules/budgets/README.md`,
   `src/modules/identity-access/README.md`.
5. `docs/reviews/packages/budget-review-v2-2026-12-03/DOCS-CHANGES.md` (SPEC §12 + §10 theo code thật, gồm danh sách mô tả FE phải viết), `PROGRESS.md` (lane, SHA, run id CI), `OVERNIGHT-DECISIONS.md`.
6. `be-quick-check` đủ 7 bước; commit; push `feat/budget-review-v2`; `gh workflow run ci.yml --ref feat/budget-review-v2` ⟹ **8/8 job xanh** (quality, http-contract, integration ×3 shard,
   integration-inband, e2e-smoke, select). Đỏ ⟹ sửa tối thiểu trên tích hợp, ghi lỗi thuộc lane nào. Báo cáo (§6). Không mở PR.

## 4. Quy tắc subagent và review diff

- **Không 2 subagent sửa cùng file nghiệp vụ.** Mỗi brief có danh sách "Không sửa" — subagent tuân theo. File đăng ký chung (PLAN §Neo: `notifications.types.ts`, `inbox.policy.ts`,
  `notification-target.policy.ts`, `notification-texts-budget.types.ts`, `budgets.module.ts`, `audit-action-catalog-budgets.types.ts`, 4 file `…-brv2.ts`, `openapi-presentation.http-spec.ts`,
  `PRISMA_MODEL_OWNER`, `docs/rules/database-business.md`) là ngoại lệ duy nhất: mỗi lane **chỉ thêm dòng ở neo riêng**; bạn giải khi merge.
- Mỗi subagent: worktree + nhánh riêng, `pnpm install --frozen-lockfile` riêng; không chạy test cần DB; **không push** `feat/budget-review-v2`; không merge nhánh khác vào nhánh mình (trừ khi bạn
  bảo, vd lấy lại tip tích hợp để sửa xung đột).
- Brief = mục 2 (LUẬT CỨNG) + brief lane ở §5 + nhánh/worktree. Subagent trả về: SHA tip, run id CI + kết luận từng job, danh sách file đổi, test mới (tên + AC), test cũ đã đổi (cũ → mới), D-n,
  việc chưa xong.
- **Review diff trước khi merge** (`git diff origin/feat/budget-review-v2...origin/feat/brv2-<lane>`): (a) `--name-only` chỉ gồm file lane được phép + neo; (b) mã lỗi, operationId, purpose,
  statement, trạng thái đúng chữ SPEC §3, §6, §6.1, §8; (c) thứ tự khóa và `verify` trong transaction đúng SPEC §3.0/§3.3/§3.5; (d) mỗi AC của lane có test; (e) không test nào bị xóa
  (`git diff --diff-filter=D --name-only`); (f) commit không có attribution AI. Lệch ⟹ trả lại subagent.

## 5. Brief subagent

### Brief L1 — lõi OTP dùng chung (`identity-access`, T2) — nhánh `feat/brv2-otp`, worktree `brv2-otp`

**Đọc trước:** SPEC §1 (OTP sẵn có, tầng), **§3.0 (interface chốt — viết đúng từng tên)**, §6 (response challenge), §6.1 (`CONFIRMATION.*`), §7.1, §8 (email, audit), §9 (lane 1), §11 AC-1, AC-2,
AC-14, §14; PLAN §Neo cột L1, Lane 1. Mẫu code: `src/modules/requests/purchase-invoice/signing/*`, `requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts` (đoạn ghi
lần sai rồi ném ngoài transaction), `policies/public/policy-checklist.*`, `notifications/public/local-demo-outbox-reader.api.ts`, `test/support/purchase-invoice-signing.ts`, migration
`20261221000000_invoice_signing_records`.

**L1-T1 — bảng + repo + policy mã.** Migration `20261225000100_brv2_confirmation_challenges` (SPEC §7.1, CHECK như bảng challenge hóa đơn + `purpose`, `subject_key`, `organization_id`), model
`ConfirmationChallenge` cuối `prisma/models/identity-access.prisma`; `identity-access/confirmation/confirmation-code.policy.ts` (+spec AC-2: prefix `confirmation:v1:`, hash gồm purpose + subjectKey +
challengeId + code, `timingSafeEqual`, `maskEmail`), `confirmation-challenge.repo.ts`. Migration có **trigger guard** chép luật `pi_signing_challenges_guard` (UPDATE chỉ tăng `attempts` + một mốc kết
thúc; cấm DELETE/TRUNCATE); `RUNTIME_TABLE_EXCEPTIONS.confirmation_challenges = ['INSERT','SELECT','UPDATE']` (`src/infrastructure/database/database-role-judgement.ts` + spec);
`PRISMA_MODEL_OWNER.ConfirmationChallenge = 'identity-access'` (`test/gates/architecture-boundaries.gate-spec.ts`); dòng `confirmation_challenges` (khóa sau cùng) ở bảng thứ tự khóa
`docs/rules/database-business.md`. Commit.

**L1-T2 — service + `public/` + facade module + email + audit.**

- `confirmation-challenge.service.ts` (+spec): `issue`/`verify`/`refusalOf` **đúng thứ tự kiểm SPEC §3.0**; `WRONG` ghi `attempts` (+ `locked_at` ở lần 5) và audit `CONFIRMATION.CODE_REJECTED`,
  **trả** kết quả (không ném) để bên gọi commit; `OK` ⟹ `consumed_at`.
- `public/confirmation.types.ts`, `confirmation.errors.ts`, `confirmation.http-errors.ts`, `confirmation-challenges.api.ts` — tên/kiểu **y như SPEC §3.0** (ba lane sau code theo đó).
- `src/infrastructure/security/account-rate-limit.ts`: thêm `'confirmation-code'` vào union `bucket`; facade module import `AccountRateLimitModule`.
- `identity-access-confirmation-facade.module.ts` export **chỉ** `ConfirmationChallengesApi`; `src/modules/budgets/budgets.module.ts`: **chỉ** thêm import + dòng `IdentityAccessConfirmationFacadeModule` sau
  `IdentityAccessFacadeModule` trong `imports`.
- Email template `CONFIRMATION_CODE` (`notifications.types.ts` `EmailTemplate`, `email-templates.mapper.ts` + renderer vi/en + spec). Audit `CONFIRMATION.CODE_SENT`/`CODE_REJECTED` ở catalog identity +
  family `CONFIRMATION.` ở **cuối** `DYNAMIC_ACTION_FAMILIES` của `audit-action-catalog.policy.ts` nếu ghi động (sửa ca "registers all N dynamic action families" của `.spec.ts`).
- `pnpm arch:check` + `pnpm test:gates` xanh (extension-wiring, module-graph R10, capability-graph) — sửa đăng ký gate đúng luật, không nới. Commit.

**L1-T3 — seed reader + test support + integration.**

- `public/local-demo-confirmation-challenge.api.ts` (`findOutboxId`) trong `identity-access-local-seed-facade.module.ts`; cổng `readConfirmationCode?` (`demo-run.types.ts`), nối `seed-run.ts`,
  `seed.command.ts` (mẫu `readSigningCode`).
- `test/support/confirmation-challenge.ts` (`decryptConfirmationCode(ctx, challengeId)`, `confirmationBody(issued, code)`).
- `test/integration/identity-access/confirmation-challenge.integration-spec.ts` — AC-1 đủ các ca (đúng, dùng lại, sai 4 lần có commit số lần, khóa lần 5, khác subject, hết hạn, chờ 60 s, mã mới thay mã cũ).
- **4 file support cho L2–L4** (luật 8): ba khối rỗng có chú thích + **một dòng** spread/đăng ký ở mỗi file gốc (mẫu `*-budget-lite-stock.ts`); gate `test-support-structure` + gate manifest xanh.
- Sinh + commit file sinh; commit cuối mang tag `(brv2 L1-T3)`; push `feat/brv2-otp`; CI xanh mọi job.

**Không sửa:** `src/modules/budgets/**` (trừ 2 dòng `budgets.module.ts`), `src/modules/requests/**`, `notifications/inbox/**`, `notification-texts-*.ts`, `audit-action-catalog-budgets.types.ts`,
`src/cli/seed/steps/**`, `src/cli/seed/seed-steps.ts`, `shared-demo-v5/**`, `prisma/models/budgets.prisma`, `test/support/openapi-example-route-codes-budgets.ts`, `adjustment-calls.ts`,
`builders/budget.builder.ts`, `openapi-presentation.http-spec.ts` (+0).

**Xong khi:** AC-1, AC-2, AC-14 có test; interface `public/` khớp SPEC §3.0 từng tên; 4 file `…-brv2.ts` có mặt; quick check xanh; CI `feat/brv2-otp` xanh mọi job.

### Brief L2 — R1 chỉ quý + R4a ký quý OTP + đèn xem lúc nào cũng được — nhánh `feat/brv2-review`, worktree `brv2-review`

**Đọc trước:** SPEC §1 (rà soát, seat-tháng khi đóng kỳ, seed v5), §3.0 (interface OTP — **chỉ dùng**), **§3.1**, **§3.4**, §6 (dòng review), §6.1 (`NOT_A_QUARTER_MONTH`, `CONFIRMATION.*`), §8
(`BUDGET_QUARTER_REVIEW_HEAD`), §9 (lane 2), §10, §11 AC-3…AC-6, AC-14, "test cũ phải sửa", §15 Q-1, Q-3, O-1, O-2, O-3, O-5; PLAN §Neo cột L2, Lane 2. Nguồn port:
`git show origin/feat/budget-lite-b2:src/modules/budgets/review/reminder/budget-review-month-ask.service.ts` (và spec reminder của B2) — **không** merge nhánh B2.

**Luật riêng:** giải trình quý, cảnh báo dòng kho, cảnh báo tỷ lệ seat Trống + việc kho (hằng tháng, O-2), job seat-tháng hằng giờ, ngưỡng 80/100 % **giữ nguyên**; thay đổi duy nhất ở seat-tháng là
đóng quý tính lại 3 tháng (O-1).

**L2-T1 — chỉ quý.** `QUARTER_MONTHS`, `isQuarterMonth`, `reviewReminderFor` chỉ quý (AC-4); `BudgetReviewNotQuarterError` ⟹ 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH` `details {month, quarterMonths}`
ném **trước** `MONTH_NOT_ENDED` (AC-3); DTO/controller/route codes (khối `// L2` của `openapi-example-route-codes-brv2.ts`); `reminder/budget-review-quarter-ask.service.ts` (port B2: Finance
`BUDGET_REVIEW_DUE` nếu quý chưa đóng + trưởng phòng `BUDGET_QUARTER_REVIEW_HEAD`, `eventKey budgetQuarterReviewHead:<cc>:<yyyy-mm>`).
**D-17 (Owner):** người nhận là trưởng phòng **hôm nay** — inject `OrganizationReadApi` vào service mới, gọi `getDepartmentHeads(departmentIds, today, tx)`; **không** dùng `currentHeadOf` của B2 (trả cả
người **sắp** nhận). Ca unit: phòng chỉ có người sắp nhận ⟹ 0 thông báo. `noticeDue` dùng nó; `warnAboutPool`, `warnIdleRatio` (mở việc kho của C), nhắc giải trình giữ **mỗi lượt, hằng tháng**
(O-2; ca unit: ngày làm việc thứ 5 tháng 5 ⟹ không thông báo quý nhưng `warnIdleRatio` vẫn chạy). Đăng ký thông báo (neo) + chữ vi/en; sửa chữ `BUDGET_REVIEW_DUE`.
**O-1:** `BudgetReviewSnapshotService.chargeSeatMonths` tính lại seat-tháng cho **ba** tháng `month−2, month−1, month` (tuần tự, cùng `now`; lỗi ⟹ `BudgetReviewSeatMonthsError` như cũ, gộp
`subscriptionIds`; liệt kê guard cũ của `close` trong commit message); integration AC-3 phần seat-tháng: seat-tháng tháng 8 đã tính ⟹ ghi thay đổi seat hiệu lực trong tháng 8 ⟹ đóng quý 9 ⟹ hàng
tháng 8 đổi (mẫu dựng dữ liệu `seat-month-recorded-price.integration-spec.ts`). Sửa test cũ đóng tháng không phải quý (đổi sang tháng quý hoặc thành ca `NOT_A_QUARTER_MONTH`). Commit.

**L2-T2 — `GET /v1/budget-review-figures` (Q-1 = A).** Controller mới path `budget-review-figures`, operationId `budgetReviewFiguresGet`, vai `FINANCE`/`SPENDING_APPROVER`/`MANAGER` (Manager chỉ CC
phòng mình); service chỉ đọc gọi `BudgetReviewFiguresService.linesOf(tx, year, asOfMonth, currency, today)` (`asOfMonth` SPEC §3.1); response SPEC §3.1; khối `// L2` của 4 file `…-brv2.ts`; route
+1; http-spec vai (403 EMPLOYEE/IT_ADMIN); integration AC-6 (so `forecastsOf` với **năm nay**). Commit.

**L2-T3 — ký quý bằng OTP.** Route `POST /v1/budget-review-periods/:id/confirmation-challenges` (`budgetReviewPeriodSignChallengeCreate`, 201 `BUDGET_REVIEW.SIGNING_CODE_SENT`; 404/409/429); body ký thêm
`...confirmationFieldsShape`; `sign` verify trong cùng transaction (purpose `BUDGET_REVIEW_SIGN`, subject = id kỳ, statement `BR-SIGN-1`), `WRONG` ⟹ trả ra rồi ném `refusalOf` ngoài transaction; audit
`PERIOD_SIGNED` thêm `challengeId`; mapper `toConfirmationApiException(e) ?? toBudgetReviewApiException(e)`. Route +1 (tổng lane +2). Sửa test ký cũ qua `decryptConfirmationCode`; integration AC-5. Commit.

**L2-T4 — seed rà soát.** **O-3:** seed v5 **không** chạy bước này (`src/cli/seed/seed-steps.ts` `NOT_IN_V5 = {'demo.budget-reviews'}`, D-37 — giữ nguyên). Chỉ sửa hàm `reviews` của
`src/cli/seed/steps/demo.steps.ts` (cho fixture khác): chỉ đóng tháng quý; ký quý cũ bằng challenge + `ctx.accounts.readConfirmationCode` + signature; `budget-reviews.steps.spec.ts`. **O-5:** **không**
gọi `noticeDue` từ seed, không thêm cổng seed thông báo quý (D-12 bỏ). Sinh + commit file sinh; push `feat/brv2-review`; CI xanh mọi job.

**Neo:** mã sau `'BUDGET_REVIEW_DUE'` ở `notifications.types.ts`/`inbox.policy.ts`/`notification-target.policy.ts`; chữ ở khối `BUDGET_REVIEW_DUE` của `notification-texts-budget.types.ts`;
`budgets.module.ts` dòng `import` sau import `BudgetReviewReminderService`, `controllers` sau `BudgetReviewExplanationController`, `providers` sau `BudgetReviewReminderService`; khối `// L2`; route +2.

**Không sửa:** `src/modules/identity-access/**`, `notifications/email/**` (L1); `src/modules/budgets/adjustment*/**`, `budget-adjustments.steps.ts`, `adjustment-calls.ts`, `shared-demo-v5/finance.ts` (L3);
`src/modules/budgets/version/**`, `budgets/budget/**`, `cycle/**`, `budget.steps.ts`, `builders/budget.builder.ts`, `prisma/**`, `src/modules/policies/**` (L4/L1); `shared-demo-v5/index.ts`,
`src/cli/seed/seed-steps.ts`, `seed-rerun.integration-spec.ts`; file gói gọn (`requests/spend/*`, `shared-pool-line/*`, `stock-*`). `reminder/budget-review-reminder.service.ts`,
`budget-review-snapshot.service.ts` là **của L2**.

**Xong khi:** AC-3…AC-6, AC-14 có test; 0 migration; quick check xanh; CI `feat/brv2-review` xanh mọi job.

### Brief L3 — R2/R3/R4b chỉ _Chuyển_, Finance thực hiện bằng OTP, đề nghị hai chiều — nhánh `feat/brv2-transfer`, worktree `brv2-transfer` (lane tiền)

**Đọc trước:** SPEC §1 (điều chỉnh, B2, seed v5), §3.0 (interface OTP — **chỉ dùng**), **§3.2**, **§3.3**, §3.6, §6 (dòng adjustment/request), §6.1, §7.2, §8, §9 (lane 3), §10, §11 AC-7…AC-10,
AC-13, AC-14, "test cũ phải sửa", §15 Q-2, Q-3, Q-7, Q-8, O-4; PLAN §Neo cột L3, Lane 3, Risks (trigger `budget_adjustments`); migration `20261113101800_ad1_budget_adjustments` (CHECK + trigger).
Nguồn port (đọc, chép có chọn lọc, **không** merge B2): `git diff origin/feat/budget-lite-b...origin/feat/budget-lite-b2 -- src/modules/budgets prisma test src/cli/seed/steps/budget-lite-adjustment.steps.ts
src/cli/seed/steps/budget-lite-adjustment.steps.spec.ts` (bỏ `review/reminder/*` — của L2).

**Luật riêng:** luật tiền của _Chuyển_ giữ nguyên (`OVER_BASE`, `BELOW_FORECAST_FLOOR`, `OVER_REMAINING`, `NO_BUDGET`, phòng nhận sẵn sàng, R-48, ngưỡng nguồn); `judgeAdjustment`/`shapeRefusalOf`
không sửa; thứ tự khóa kỳ → năm → hàng đề nghị giữ.

**L3-T1 — chỉ _Chuyển_, khóa route quyết định.** `KIND_RETIRED` 422 (`details.kind`) ở `create` (sau `requireFinance`, trước money/khóa); `decide` ⟹ 409 `DECISION_RETIRED` (route giữ,
`deprecated: true`, mô tả + route codes chỉ còn 403 vai + 409); mô tả DTO `kind`, mô tả + lỗi route create (bỏ `OVER_UNALLOCATED`); sửa test loại cũ theo SPEC §11 (a)/(b)/(c); `adjustment-calls.ts` giữ
hàm cũ trả response cho ca lỗi. Dòng ghi audit động `BUDGET_ADJUSTMENT.${state}` ở `budget-adjustment-decision.service.ts` biến mất ⟹ sửa **chỉ** `source` của family `BUDGET_ADJUSTMENT.` trong
`DYNAMIC_ACTION_FAMILIES` (`audit-action-catalog.policy.ts`) sang chỗ còn ghi động (hoặc ghi chuỗi tĩnh, giữ family cho dữ liệu cũ); gate `audit-action-catalog` xanh. AC-7. Commit.

**L3-T2 — đề nghị GIVE/ASK.** Migration `20261225000200_brv2_adjustment_requests` (SPEC §7.2) + model (neo); `adjustment/budget-adjustment-request.repo.ts`,
`adjustment/budget-adjustment-request-link.service.ts` (`requestMismatchOf`: GIVE ⟹ `fromCostCenterId`, ASK ⟹ `toCostCenterId`, khác năm ⟹ `year`; Q-7 = A), capability `adjustment-request/` (submit với
`superRefine` GIVE/ASK + kiểm counterpart, list lọc `direction`, decline) — port B2, đổi tên trạng thái `TRANSFERRED`; thông báo `BUDGET_ADJUSTMENT_REQUEST_SUBMITTED`/`_ANSWERED` + nhãn; audit
`BUDGET_ADJUSTMENT_REQUEST.*`. **O-4 (Owner):** `GIVE` vẫn đòi CC có ngân sách hiện hành (422 `BUDGET_ADJUSTMENT.NO_BUDGET`); `ASK` **không** đòi — CC chưa có ngân sách hiện hành thì phải sẵn sàng
nhận như phòng nhận của _Chuyển_: gọi `BudgetAdjustmentJudgeService.requireReceiverReady` (mở thành công khai, **không sửa thân**) ⟹ 409 `VERSION_IN_FLIGHT` / `BUDGET_IN_PREPARATION` /
`FINANCE.SETUP_INCOMPLETE`, trong cùng thứ tự khóa. Port B2 D-15 (`PRISMA_MODEL_OWNER.BudgetAdjustmentRequest = 'budgets'`) và D-16 (ca TRUNCATE `budget-adjustment-table.integration-spec.ts`,
hàng 11 bảng khóa `docs/rules/database-business.md`). Integration gửi/trùng/không phải trưởng phòng/từ chối + O-4 (phòng chưa có ngân sách: `ASK` 201, phiên bản đang làm 409 `VERSION_IN_FLIGHT`,
BM-10 chờ 409 `BUDGET_IN_PREPARATION`, `GIVE` 422 `NO_BUDGET`), http-spec vai. Khối `// L3`; route +3. Commit.

**L3-T3 — thực hiện _Chuyển_ bằng OTP.** `budget-transfer.policy.ts` (`transferSubjectKey`, `BT-EXEC-1`) + spec; `budget-transfer-confirmation.service.ts` + route
`POST /v1/budget-adjustments/confirmation-challenges` (`budgetAdjustmentTransferChallengeCreate`, 201 `BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT`; kiểm đủ như thực hiện, không ghi điều chỉnh); `create` theo
**đúng thứ tự SPEC §3.3** (khóa → verify → kiểm lại → ghi `APPROVED` với `decidedBy` = Finance → `apply` → đề nghị `TRANSFERRED` → audit `BUDGET_ADJUSTMENT.TRANSFERRED` → báo
`BUDGET_ADJUSTMENT_TRANSFERRED` cho Người duyệt chi + trưởng phòng hai CC); giữ CHECK `budget_adjustments_created_version_check` + trigger (chọn cách: chèn `PENDING` rồi `repo.decide` trong cùng
transaction, hoặc tạo phiên bản trước — ghi D-n); `WRONG` ⟹ trả ra rồi ném ngoài transaction; mapper `toConfirmationApiException(e) ?? toBudgetAdjustmentApiException(e)`; route +1 (tổng lane +4).
`adjustment-calls.ts` `transfer` mới (challenge + `decryptConfirmationCode`); integration AC-8, AC-9, AC-10 (chuyển từ đề nghị khớp/lệch; chuyển từ `ASK` của phòng chưa có ngân sách ⟹ phiên bản
`ADJUSTMENT` hiện hành, R-48); `budget-threshold-alert`, `budget-adjustment-effective` dùng `transfer` mới. Commit.

**L3-T4 — seed.** `DemoBudgetAdjustment` + `shared-demo-v5/finance.ts` (3 chuyển, SPEC §9); `budget-adjustments.steps.ts` thực hiện bằng `readConfirmationCode`; bước mới
`budget-adjustment-requests.steps.ts` (2 `SUBMITTED` GIVE + ASK, 2 `TRANSFERRED` — mỗi cái một chuyển OTP, 2 `DECLINED`) + spec (chạy lại ⟹ `present`). **Đăng ký bước:** `src/cli/seed/seed-steps.ts` —
thêm bước vào `afterRequests([...BUDGET_ADJUSTMENT_STEPS, <bước mới>, ...DEMO_STEPS], fixture)` và key `'demo.budget-adjustment-requests'` vào `AFTER_EVERY_REQUEST`; sửa `seed-steps.spec.ts`; **không**
sửa `shared-demo-v5/index.ts`. **Seed-rerun:** `test/integration/installation/seed-rerun.integration-spec.ts` — `budgetAdjustments: { APPROVED: 5 }`, thêm
`budgetAdjustmentRequests: { SUBMITTED: 2, TRANSFERRED: 2, DECLINED: 2 }` (`SELECT state::text AS k, count(*) AS n FROM budget_adjustment_requests GROUP BY 1`); `spendQueue`, `blockedByTheReserveCap`,
`stockIdleTasks` **không đổi**. Sinh + commit file sinh; push `feat/brv2-transfer`; CI xanh (gồm seed v5 + seed-rerun).

**Neo:** mã sau `'BUDGET_ADJUSTMENT_DECIDED'` ở `notifications.types.ts`/`inbox.policy.ts`/`notification-target.policy.ts`; chữ sau khối `BUDGET_ADJUSTMENT_DECIDED` của
`notification-texts-budget.types.ts`; nhãn sau `BUDGET_ADJUSTMENT_DECIDED` của `notification-labels.types.ts`; `budgets.module.ts` dòng `import` sau import `BudgetAdjustmentQueryService`, `controllers`
sau `BudgetAdjustmentController`, `providers` sau `BudgetAdjustmentQueryService`; audit sau khối `BUDGET_ADJUSTMENT.*`; khối `// L3`; route +4; Prisma model sau `model BudgetAdjustment` + 1 dòng quan hệ
trong nó; `PRISMA_MODEL_OWNER` sau `BudgetAdjustment`.

**Không sửa:** `src/modules/identity-access/**`, `notifications/email/**`, seed-run/seed.command (L1); `src/modules/budgets/review/**`, `demo.steps.ts` (L2); `budgets/version/**`, `budgets/budget/**`
(trừ khi `BudgetFactsService` thiếu hàm — ghi D-n, thêm hàm mới **chỉ cuối class**, không sửa hàm cũ), `cycle/**`, `enum BudgetVersionState`, `budget.steps.ts`, `builders/budget.builder.ts`,
`src/modules/policies/**` (L4); `shared-demo-v5/index.ts`; file gói gọn.

**Xong khi:** AC-7…AC-10, AC-13 (phần điều chỉnh/đề nghị), AC-14 có test; migration `20261225000200`; quick check xanh; CI `feat/brv2-transfer` xanh mọi job (gồm seed-rerun).

### Brief L4 — R5 MF-4 chờ ban hành + Finance ban hành OTP + chữ `POL-MF4` — nhánh `feat/brv2-issue`, worktree `brv2-issue` (lane quyền/ngân sách)

**Đọc trước:** SPEC §1 (MF-4, danh sách trạng thái, test `decideVersion`), §3.0 (interface OTP — **chỉ dùng**), **§3.5** (gồm "Trước khi ban hành, Request dùng gì?" và danh sách trạng thái), §3.6, §6
(dòng version), §6.1 (`NOT_AWAITING_ISSUE`), §7.3, §7.4, §8 (`BUDGET_VERSION_ISSUED`), §9 (lane 4), §10, §11 AC-11, AC-12, AC-14, "test cũ phải sửa" (14 suite), §13, §15 Q-4, Q-5; PLAN §Neo cột L4, Lane 4,
Risks; migration `20261028100000_final_vocabulary_values` (mẫu thêm giá trị enum), `20261029100600_budget_lifecycle_structure` (index đang làm); `packages/budget-lite-2026-12-03/REVIEW-PACKAGE-opus.md` I-1.

**Luật riêng:** chỗ đọc "hiện hành" (`state: 'APPROVED'` đơn lẻ) **không** đổi; phiên bản origin `ADJUSTMENT` vẫn `APPROVED` ngay; _Trả về sửa_, checklist 4.7, SoD-8 giữ; chuyển `attachWaiting`
nguyên khối (audit `BUDGET_COMMITMENT.ATTACHED`, ngưỡng) sang ban hành, không viết lại; liệt kê thứ tự khóa phiên bản → năm cũ trong commit message.

**L4-T1 — trạng thái mới, chưa đổi hành vi duyệt.** Migration `20261225000300_brv2_version_awaiting_issue_value` (**chỉ** `ALTER TYPE … ADD VALUE IF NOT EXISTS 'APPROVED_AWAITING_ISSUE'`) và
`20261225000400_brv2_version_awaiting_issue_index` (index đang làm gồm giá trị mới); enum Prisma (chỉ khối `enum BudgetVersionState`); `rg -n "CHANGES_REQUESTED" src` ⟹ cập nhật từng chỗ theo nhóm
SPEC §3.5 (bảng trong commit message; `proposal.repo.ts` `inProgressOf` không thêm — ST-6); `neverCurrent`; AC-12. Commit.

**L4-T2 — duyệt ⟹ chờ ban hành; ban hành OTP.** `decisionOutcomeOf('APPROVE')` ⟹ state `APPROVED_AWAITING_ISSUE`; `VersionDecisionWriter` bỏ `attachWaiting`; `version-issuance.service.ts`
(`BV-ISSUE-1`, `subjectKeyOf`, `issueCode`, `issue` tất-cả-hoặc-không; **thứ tự khóa** SPEC §3.5: mọi hàng version của mọi (CC, năm) theo id tăng → khóa năm từng CC theo **id CC tăng** → verify; không
lấy hàng version nào sau khóa năm; ca integration đồng thời ban hành 2 CC ‖ chuyển giữa 2 CC đó; rồi `setState('APPROVED')` + `attachWaiting` + audit `BUDGET_VERSION.ISSUED` +
`BUDGET_VERSION_ISSUED`); lỗi `BUDGET_VERSION.NOT_AWAITING_ISSUE` 409; controller mới path `budget-version-issuances` (`budgetVersionIssueChallengeCreate` 201, `budgetVersionIssue` 200); mô tả
`budgetVersionDecide`; đăng ký thông báo (neo) + sửa chữ `BUDGET_VERSION_DECIDED`; audit (neo). Khối `// L4`; route +2. Helper `approvedBudget` (`test/support/builders/budget.builder.ts`) ⟹ duyệt + ban
hành qua `decryptConfirmationCode`; helper mới `issueVersions(ctx, financeAccount, ids)` ở **file support riêng** (vd `test/support/budget-issuance.ts`; `budget-harness.ts` đã 394/400 dòng). Tìm suite:
`rg -n "decideVersion\(|budget-versions/.*/decision" test src/cli`. Sửa `mf4-budget.flow-spec.ts`, `budget-bm10-routes.http-spec.ts` và **14 suite** SPEC §11 (`test/e2e/budget-version.e2e-spec.ts`,
`_serial/database-runtime-role-budget-write`, `budgets/{budget-attachment-access, budget-lifecycle-guards, budget-version-history, budget-version-legacy-quarters, budget-version-sod8, version-checklist}`,
`installation/budget-rejection-compatibility`, `organization/budget-notices`, `requests/{budget-decisions, budget-proposal-succession, budget-year-end, budget-year-ended-writes}`): ca cần ngân sách hiện
hành sau duyệt ⟹ thêm ban hành; ca chỉ kiểm quyết định ⟹ assert `APPROVED_AWAITING_ISSUE`; liệt kê từng ca trong commit message. Integration mới `budget-version-issuance.integration-spec.ts` AC-11
(gồm Request `NO_APPROVED_BUDGET` trước ban hành, cam kết gắn sau ban hành, 409 không đổi gì). Commit.

**L4-T3 — seed ban hành.** `src/cli/seed/steps/budget.steps.ts`: `approve` giữ chỉ duyệt; hàm mới `issue(ctx, versionId)` = Finance challenge `{versionIds:[id]}` ⟹ `ctx.accounts.readConfirmationCode` ⟹
`POST /budget-version-issuances`; **`versionTurn`** thêm nhánh `version.state === 'APPROVED_AWAITING_ISSUE' && stage === 'APPROVED'` ⟹ `act(ctx, 'Finance ban hành phiên bản', () => issue(ctx, version.id))`
— chạy lại sau lỗi giữa duyệt và ban hành vẫn tới đích. Ca cuối `budget.steps.spec.ts`: "đang chờ ban hành ⟹ ban hành", "đã `APPROVED` ⟹ present". Seed-rerun
`budgetVersionsOfTheYear: { APPROVED: 4 }` phải giữ. Không đụng `prepareTurn` (B1), bước năm sau, phần của A. Năm sau giữ ở đề xuất (Q-5 = A). Commit.

**L4-T4 — chữ chính sách `POL-MF4` theo luật đang chạy.** Chỉ sửa **chữ** trong `src/modules/policies/initial/pol-mf4.types.ts` (văn bản ghi vào CSDL lúc cài đặt và `seed:reset` — Người duyệt chi
trả lời checklist theo nó khi demo). Không đổi cấu trúc, mã bước, mã checklist (`4.7-05` giữ mã), số bước; không đụng file policy khác.

1. **B1 (gói gọn, D-6):** bỏ mọi câu "dự phòng mặc định 10 %" / "khác mặc định có lý do" (Quy định mục 1, đoạn sau đó, checklist `4.7-05`). `4.7-05` ⟹ "Dự phòng hợp lý với rủi ro của phòng (Finance
   nhập số; không có mặc định)".
2. **R3/R4:** Finance "lập điều chỉnh (không quyết)" ⟹ Finance **thực hiện** điều chỉnh _Chuyển_ bằng OTP; Người duyệt chi **không** duyệt điều chỉnh, chỉ xem và nhận thông báo; bỏ _Bổ sung_ /
   _Trả lại_ / _Giảm Trần năm_ khỏi chữ (đoạn "Ngoại lệ" "lãnh đạo lấy bớt tiền sau khóa kỳ ⟹ _Giảm Trần năm_…" ⟹ ghi là ngoài hệ thống; tổng ngân sách không đổi trong năm).
3. **R1:** "chốt tháng" ⟹ chỉ rà soát **quý** (tháng 3/6/9; tháng 12 là đóng năm 01/01), ký biên bản quý bằng OTP.
4. **R5:** Người duyệt chi _Duyệt_ ⟹ phiên bản **chờ ban hành**; Finance ký ban hành bằng OTP thì mới hiện hành.
5. Spec có sẵn của policy (`initial-policies.policy.spec.ts` hoặc tương đương) — chỉ sửa chuỗi mong đợi nếu spec so nguyên văn; không xóa ca. Thêm 1 assert: chữ `POL-MF4` không còn chứa `mặc định 10`.
   Commit riêng `docs(policies): POL-MF4 text follows budget-lite and budget-review-v2 (L4-T4)`.

Sinh + commit file sinh; push `feat/brv2-issue`; CI xanh mọi job (nhất là integration + flows).

**Neo:** mã sau `'BUDGET_VERSION_DECIDED'` ở `notifications.types.ts`/`inbox.policy.ts`; target sau `BUDGET_THRESHOLD_REACHED` ở `notification-target.policy.ts`; chữ ở khối `BUDGET_VERSION_DECIDED` của
`notification-texts-budget.types.ts`; `budgets.module.ts` dòng `import` sau import `VersionDecisionWriter`, `controllers` sau `BudgetVersionsController`, `providers` sau `VersionDecisionWriter`; audit sau
`BUDGET_VERSION.APPROVED`; khối `// L4`; route +2; Prisma chỉ `enum BudgetVersionState`.

**Không sửa:** `src/modules/identity-access/**`, `notifications/email/**`, seed-run/seed.command (L1); `budgets/review/**`, `demo.steps.ts` (L2); `budgets/adjustment*/**`, `budget-adjustments.steps.ts`,
`adjustment-calls.ts`, model mới trong `budgets.prisma`, `seed-steps.ts`, `seed-rerun.integration-spec.ts` (L3); `shared-demo-v5/index.ts`; `budget.steps.ts` `prepareTurn` (B1), phần của A; file policy
khác `pol-mf4.types.ts`; `requests/**` (đọc trạng thái hiện hành qua `BudgetsApi` — không đổi; thấy chỗ requests liệt kê trạng thái phiên bản ⟹ ghi D-n, không sửa).

**Xong khi:** AC-11, AC-12, AC-14 có test; 14 suite + flow MF-4 đã đi qua ban hành hoặc assert trạng thái mới; `POL-MF4` không còn "mặc định 10"; migration `20261225000300`/`400`; quick check xanh;
CI `feat/brv2-issue` xanh mọi job.

## 6. Báo cáo — một file, ghi đè `D:/FPT/FALL2026/NOTE MD/logs-brv2.txt`

Đầu file: skill đã đọc; SHA tích hợp lúc bắt đầu. Mỗi mục **L1, L2, L3, L4, J**: xong/dở/chặn; SHA tip nhánh lane và SHA merge vào tích hợp; run id CI (và kết luận từng job); file chính; test mới (tên + AC) và test cũ đã đổi (cũ → mới); D-n (mã `D-L<n>-k` / `D-J-k`, kèm cách lùi); xung đột khi merge và cách giải; việc chưa xong. Cuối file: `git log --oneline origin/dev..origin/feat/budget-review-v2`,
run id CI toàn bộ (8/8) và câu "pnpm check toàn bộ chỉ chạy trên CI GitHub".
