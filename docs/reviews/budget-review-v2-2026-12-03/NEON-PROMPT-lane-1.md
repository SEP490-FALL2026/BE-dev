# Prompt lane 1 — budget-review-v2 L1 (lõi OTP dùng chung) → J (ghép)

> **Người làm: Owner (qua Neon/Sonnet/Codex, chat 1).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`budget-review-v2-2026-12-03`). Song song: chat 2 (L2 rà soát quý),
> chat 3 (L3 _Chuyển_), chat 4 (L4 ban hành MF-4) — ba chat đó **chờ CP-1 của bạn** cho phần OTP, nên L1 làm trước, nhanh, đúng interface.

Bạn làm lane **L1**: lõi OTP email dùng chung ở `identity-access` (T2) để budgets (T5) gọi; cuối cùng làm **J** (ghép). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/budget-review-v2-2026-12-03/`):
   - `SPEC.md` 1.1 — §1 (OTP sẵn có, tầng), **§3.0 (interface chốt — viết đúng từng tên)**, §6 (response challenge), §6.1 (`CONFIRMATION.*`), §7.1, §8 (email, audit), §9 (lane 1), §11 AC-1, AC-2,
     AC-13, AC-14, §14.
   - `PLAN.md` 1.1 — Global Constraints, §Nhánh, **§Neo** (cột L1), Thứ tự/checkpoint, **Lane 1**, **J**.
   - **Gốc code:** tip `origin/feat/budget-review-v2` — điều phối tạo từ tip `origin/feat/budget-lite` **sau khi gói gọn CI 8/8** (chứa `8a768eaf1` + sửa seed `peopleOverTheWeeklyCap` của J); kiểm `git merge-base --is-ancestor 8a768eaf1 origin/feat/budget-review-v2`. Nhánh tích hợp chưa có ⟹ chưa bắt đầu. Số dòng trong SPEC/PLAN chỉ tham khảo, có thể lệch —
     **neo theo tên** (hàm, khóa, mục). Luật SPEC tự chế (Owner chưa nói) ở SPEC §3.6; quyết định Owner O-1…O-5 ở SPEC §15 cuối.
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/decisions/0019-module-tiers-and-public-api.md`,
   `docs/rules/operational-commands.md` (seed).
3. Mẫu code: `src/modules/requests/purchase-invoice/signing/*`, `requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:60-85`, `policies/public/policy-checklist.*`,
   `notifications/public/local-demo-outbox-reader.api.ts`, `test/support/purchase-invoice-signing.ts`, migration `20261221000000_invoice_signing_records`.
4. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:api-and-interface-design`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; repo skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
# L1 — điều phối đã tạo origin/feat/budget-review-v2
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/brv2-otp D:/FPT/FALL2026/Code/brv2-otp origin/feat/budget-review-v2
# J — chỉ khi điều phối báo B1, A, C và L1–L4 đã merge vào feat/budget-review-v2
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/brv2-j feat/budget-review-v2
```

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. **Không sửa** `requests/purchase-invoice/**` (Q-6 = A).
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code` (hoặc `reason` của `ConfirmationRefusedError`), không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có. Việc đỏ ⟹ lưu vá WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ; không `git stash`
   chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ
   local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần: `git fetch origin && git merge --no-edit origin/feat/budget-review-v2`;
   xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh, `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột ở file
   đăng ký chung (PLAN §Neo) mà hai phía chỉ thêm dòng ⟹ giữ cả hai, ghi D-n; xung đột ở `test/http/platform/openapi-presentation.http-spec.ts` `toHaveLength(N)` ⟹ **tự giải**: N = số của `origin/feat/budget-review-v2` + số route mới của lane bạn (+0; gốc 491, sau ghép 499), ghi D-n, không dừng; xung đột khác ⟹ dừng, báo. **Trần 400 dòng `test/support`** (gate `test-support-structure`): không thêm vào `openapi-example-manifest.ts`, `api-coverage-manifest.ts`, `api-collection-registry-nested.ts`, `budget-harness.ts` — L1 tạo 4 file `…-brv2.ts` (PLAN L1-T3). Push nhánh mình; `gh workflow run ci.yml --ref <nhánh>` — **mọi job xanh**. Không PR.
   Không push `dev`/`main`/`feat/budget-lite`/`feat/budget-review-v2` — **trừ** bước J.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.1, ghi `docs/reviews/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS-lane-1.md` (D-n: quyết định, lý do, cách lùi), làm tiếp.
   Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### L1-T1 — bảng + repo + policy mã (PLAN L1-T1)

Migration `20261225000100_brv2_confirmation_challenges` (SPEC §7.1, CHECK như bảng challenge hóa đơn + `purpose`, `subject_key`, `organization_id`), model `ConfirmationChallenge` cuối
`prisma/models/identity-access.prisma`; `identity-access/confirmation/confirmation-code.policy.ts` (+spec AC-2: prefix `confirmation:v1:`, hash gồm purpose + subjectKey + challengeId + code,
`timingSafeEqual`, `maskEmail`), `confirmation-challenge.repo.ts`. Migration có **trigger guard** chép luật `pi_signing_challenges_guard` (UPDATE chỉ tăng `attempts` + một mốc kết thúc; cấm
DELETE/TRUNCATE); `RUNTIME_TABLE_EXCEPTIONS.confirmation_challenges = ['INSERT','SELECT','UPDATE']` (`src/infrastructure/database/database-role-judgement.ts` + spec);
`PRISMA_MODEL_OWNER.ConfirmationChallenge = 'identity-access'` (`test/gates/architecture-boundaries.gate-spec.ts`); dòng `confirmation_challenges` (khóa sau cùng) ở bảng thứ tự khóa
`docs/rules/database-business.md`. Commit.

### L1-T2 — service + `public/` + facade module + email + audit (PLAN L1-T2)

- `confirmation-challenge.service.ts` (+spec): `issue`/`verify`/`refusalOf` **đúng thứ tự kiểm SPEC §3.0**; `WRONG` ghi `attempts` (+ `locked_at` ở lần 5) và audit `CONFIRMATION.CODE_REJECTED`,
  **trả** kết quả (không ném) để bên gọi commit; `OK` ⟹ `consumed_at`.
- `public/confirmation.types.ts`, `confirmation.errors.ts`, `confirmation.http-errors.ts`, `confirmation-challenges.api.ts` — tên/kiểu **y như SPEC §3.0** (ba lane khác code theo đó).
- `src/infrastructure/security/account-rate-limit.ts`: thêm `'confirmation-code'` vào union `bucket`; facade module import `AccountRateLimitModule`.
- `identity-access-confirmation-facade.module.ts` export **chỉ** `ConfirmationChallengesApi`; `src/modules/budgets/budgets.module.ts`: **chỉ** thêm import + dòng `IdentityAccessConfirmationFacadeModule` sau
  `IdentityAccessFacadeModule` trong `imports`.
- Email template `CONFIRMATION_CODE` (`notifications.types.ts` `EmailTemplate`, `email-templates.mapper.ts` + renderer vi/en + spec). Audit `CONFIRMATION.CODE_SENT`/`CODE_REJECTED` ở catalog identity +
  family `CONFIRMATION.` ở **cuối** `DYNAMIC_ACTION_FAMILIES` của `audit-action-catalog.policy.ts` nếu ghi động (sửa ca "registers all N dynamic action families" của `.spec.ts`).
- `pnpm arch:check` + `pnpm test:gates` xanh (extension-wiring, module-graph R10, capability-graph) — sửa đăng ký gate đúng luật, không nới. Commit.

### L1-T3 — seed reader + test support + integration ⟹ CP-1 (PLAN L1-T3)

- `public/local-demo-confirmation-challenge.api.ts` (`findOutboxId`) trong `identity-access-local-seed-facade.module.ts`; cổng `readConfirmationCode?` (`demo-run.types.ts`), nối `seed-run.ts`,
  `seed.command.ts` (mẫu `readSigningCode`).
- `test/support/confirmation-challenge.ts` (`decryptConfirmationCode(ctx, challengeId)`, `confirmationBody(issued, code)`).
- `test/integration/identity-access/confirmation-challenge.integration-spec.ts` — AC-1 đủ các ca (đúng, dùng lại, sai 4 lần có commit số lần, khóa lần 5, khác subject, hết hạn, chờ 60 s, mã mới thay mã cũ).
- **File support cho L2–L4 (trần 400 dòng):** tạo `test/support/openapi-example-messages-brv2.ts`, `openapi-example-route-codes-brv2.ts`, `api-collection-registry-nested-brv2.ts`,
  `api-coverage-manifest-brv2.ts` — mỗi file ba khối rỗng có chú thích `// L2 review`, `// L3 transfer`, `// L4 issue` — và **một dòng** spread/đăng ký ở mỗi file gốc (mẫu `*-budget-lite-stock.ts`);
  gate `test-support-structure` + gate manifest xanh với khối rỗng.
- Sinh + commit file sinh, đồng bộ `origin/feat/budget-review-v2`, commit cuối mang tag **`(brv2 L1-T3)`**, push `feat/brv2-otp`, CI xanh ⟹ ghi SHA tip + link CI vào log ⟹ **CP-1** (chat 2–4 tự
  phát hiện theo PLAN §Nhánh: tag `brv2 L1-T3` + CI xanh của `feat/brv2-otp`; điều phối mở PR, **Owner merge**).

### J — ghép (PLAN §J, chỉ khi điều phối báo L1–L4 đã được Owner merge vào `feat/budget-review-v2`)

1. Worktree `brv2-j` trên `feat/budget-review-v2` (`pull --ff-only`); `git merge-base --is-ancestor 8a768eaf1 HEAD` (gói gọn có trong nhánh); `git log --oneline origin/dev..HEAD` đủ commit
   B1, A, C, L1–L4.
2. `origin/dev` đã đi tiếp ⟹ `git merge --no-edit origin/dev`: file sinh lấy `origin/dev` rồi sinh lại; migration `20261225…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` lên lớn hơn, giữ
   thứ tự L1 < L3 < L4-300 < L4-400. Không sửa `scripts/verify/merged-migrations.txt`.
3. **Kiểm** (không tự đặt — L3 đã làm): bước `demo.budget-adjustment-requests` nằm trong `src/cli/seed/seed-steps.ts` (`afterRequests` + `AFTER_EVERY_REQUEST`; **không** phải
   `shared-demo-v5/index.ts`, file đó chỉ ráp fixture); `seed-rerun.integration-spec.ts` có `budgetAdjustments: { APPROVED: 5 }` + `budgetAdjustmentRequests` 2/2/2 (SPEC §9, AC-13);
   `NOT_IN_V5` vẫn có `demo.budget-reviews` (O-3); `openapi-presentation.http-spec.ts` = **499**. Sai ⟹ sửa tối thiểu, ghi lane. `shared-demo-v5/README.md` §5.
4. Chỉ khi bước 2 có thay đổi: `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm SPEC §6 (+ budget-lite). Cập nhật
   `src/modules/budgets/README.md`, `src/modules/identity-access/README.md`.
5. `docs/reviews/budget-review-v2-2026-12-03/DOCS-CHANGES.md` (SPEC §12 + §10 theo code thật, gồm danh sách mô tả FE phải viết), `PROGRESS.md` (lane, hash, CI).
6. `be-quick-check` đủ 7 bước; commit; **push `feat/budget-review-v2`** (chỉ bước này); `gh workflow run ci.yml --ref feat/budget-review-v2`; mọi job xanh (unit, integration, http, flows, gates,
   seed v5). Đỏ ⟹ sửa tối thiểu trên `feat/budget-review-v2`, ghi lỗi thuộc lane nào. Báo điều phối mở PR vào `dev` (Owner merge).

## Phối hợp

- **Neo** (PLAN §Neo, cột L1, theo tên): `EmailTemplate` sau `'PURCHASE_INVOICE_SIGNED_RECEIPT'`; mapper email case sau case đó; `budgets.module.ts` dòng `import` sau
  `import { IdentityAccessFacadeModule }` + `imports`; catalog identity; seed-run/seed.command/demo-run.types; `PRISMA_MODEL_OWNER` cạnh model identity; 4 file support `…-brv2.ts` + 1 dòng spread mỗi
  file gốc; `account-rate-limit.ts`; `database-role-judgement.ts`; `database-business.md` cuối bảng khóa.
- **Không sửa** (trước J): `src/modules/budgets/**` (trừ 2 dòng `budgets.module.ts`), `src/modules/requests/**`, `notifications/inbox/**`, `notification-texts-*.ts`,
  `audit-action-catalog-budgets.types.ts`, `src/cli/seed/steps/**`, `shared-demo-v5/**`, `prisma/models/budgets.prisma`, `test/support/openapi-example-route-codes-budgets.ts`, `adjustment-calls.ts`,
  `builders/budget.builder.ts`.
- Thứ tự merge vào `feat/budget-review-v2` (**Owner merge**): **L1 (CP-1) → L2/L3/L4 (xong trước vào trước) ⟹ J ⟹ CI toàn bộ ⟹ điều phối mở PR vào `dev`**. Không đổi số migration giữa lane.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-brv2-lane-1.txt`

Theo từng việc (L1-T1, L1-T2, L1-T3, J): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh AC nào), lệnh kiểm + kết quả; link CI từng lần chạy (mọi job); xung đột khi đồng bộ và cách xử
lý; số migration cuối; D-n mới; `git log --oneline origin/dev..HEAD` của `feat/brv2-otp` và (sau J) `feat/budget-review-v2`. Ghi rõ "pnpm check toàn bộ chỉ chạy trên CI GitHub".
