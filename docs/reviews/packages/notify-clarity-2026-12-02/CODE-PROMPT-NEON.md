# Prompt — code gói thông báo rõ hơn (notify-clarity), giao Neon

Dán vào một phiên Neon. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code gói **notify-clarity** của SaaS-Sentry BE theo `docs/reviews/packages/notify-clarity-2026-12-02/PLAN.md` (T0 → T17, gồm T2b) và `SPEC.md` (bản 1.1).
**Mục "Đính chính sau review r2" dưới đây thắng SPEC/PLAN.** Làm tuần tự, không dừng để hỏi; chỗ tài liệu im lặng mà không đổi nghiệp vụ thì tự chọn
phương án an toàn, ghi `D-n` vào `OVERNIGHT-DECISIONS-notify.md` cùng thư mục.

## 0. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
# Nếu đợt 8 đã squash vào dev (dev chứa thư mục docs/reviews/packages/notify-clarity-2026-12-02): tách từ origin/dev. Nếu chưa:
git -C $R worktree add -b feat/notify-clarity D:/FPT/FALL2026/Code/w8-notify origin/int/redesign-w8
cd D:/FPT/FALL2026/Code/w8-notify && pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git rev-parse HEAD   # ghi SHA gốc vào PROGRESS-notify.md
```

Skill Preflight (đọc đủ `SKILL.md`): `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`,
repo `.claude/skills/be-quick-check/SKILL.md`. Đọc `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md`; trong thư mục gói: `SPEC.md`, `PLAN.md`, `REVIEW-opus.md`,
`REVIEW-opus-r2.md`.

## 1. Đính chính sau review r2 (thắng SPEC/PLAN)

- **R2-1 nhánh gốc:** như mục 0. Nếu tách từ `int`: sau khi đợt 8 squash vào `dev`, `git rebase --onto origin/dev <SHA gốc> feat/notify-clarity`,
  chạy lại CI rồi mới mở PR → `dev`. T16 review bằng `git diff <SHA gốc>...feat/notify-clarity` cho tới khi rebase.
- **R2-2 (T4/T5):** dòng spread ở `request-status-rules.policy.spec.ts:29,83` dài 129/139 ký tự nên prettier sẽ bung; T4 chuyển **cả 3 ca** `:192-206`,
  `:208-218`, `:220-230` sang spec mới; giữ bước kiểm `wc -l ≤ 400`.
- **R2-3 (T2b):** export một helper **đệ quy** lấy mọi lá câu từ `inbox-notification-text.policy.ts` (thay `:122-124`) và dùng ở cả 4 spec
  (`notification-text.names.spec.ts:13-14`, `table.spec.ts:68-69`, `domains.spec.ts:77-78`); thêm `names.spec.ts` vào T2b.
- **R2-4 (SPEC §4.3):** không dùng ký hiệu `{…:name|person}`; viết đủ hai câu vi/en — nhánh `IT_ASSESSMENT` dùng `:person`, nhánh otherwise dùng `:name`.
- **R2-5 tham chiếu test** (trên `int` @ `817c93fad`):
  - T7: `provisioning-department-and-role.integration-spec.ts:53` → **`:249`**; bỏ `provisioning-in-charge.integration-spec.ts` và
    `departure-block-moment.integration-spec.ts` khỏi T7.
  - T8: `departure-block-moment.integration-spec.ts:391` → **`:397`**; `departure-revocation-deadline.integration-spec.ts` → **`:249`**; bỏ
    `dashboards/revocation-sla.integration-spec.ts` và `personnel-notifier*.service.spec.ts`.
  - T12: bỏ `renewal-window-extension.integration-spec.ts`. T14: bỏ `test/flows/mf5-rightsizing*.flow-spec.ts`.
- **R2-6 (T16):** trước khi mở PR chạy `gh workflow run nightly.yml --ref feat/notify-clarity -f ref=feat/notify-clarity` một lần (flows chỉ chạy nightly).
- **R2-7 (T11):** bỏ `ghost-seat-g3-g4.integration-spec.ts:369-370` thì xóa luôn import `IdentityAccessApi` ở `:5`; sửa `:371`, `:378` theo PLAN.
- **R2-8:** đổi tên ca `request-status-rules-related.policy.spec.ts:163-165` cho đúng nghĩa sau F3 + dòng `FIX-TEST-notify.md`.
- **R2-9:** CHANGELOG FE ghi seed demo có thể sinh `REVOCATION_TASK_OPENED`.

## 2. Mỗi task

Test đỏ trước → code → bộ kiểm nhanh (`pnpm typecheck`; lint file sửa với `NODE_OPTIONS=--max-old-space-size=4096`; `pnpm arch:check`;
`pnpm rules:check`; `pnpm test:gates`; `pnpm jest <spec sửa>` với `CI=true --maxWorkers=2`) → commit `feat(notifications): … (notify-clarity Tn)`
(không dòng attribution AI) → push `origin feat/notify-clarity`.

## 3. Luật cứng

Không đổi người nhận/nghiệp vụ ngoài SPEC; thông báo đã lưu phải in **y hệt hôm nay** trừ danh sách đổi có chủ đích ở SPEC §3.3 bảng B; không nới
test/gate, không `skip/only`; spec cạnh file; `logger.error` không nhận object Error; tôn trọng trần file 500 dòng code, spec 400/800, thư mục
(`licensing/provisioning/` không thêm file). Không chạy test http/integration/e2e/flows, Docker, DB ở máy. Mỗi kỳ vọng test cũ đổi ⟹ 1 dòng
`FIX-TEST-notify.md`.

## 4. CI và báo cáo

`gh workflow run ci.yml --ref feat/notify-clarity --repo SEP490-FALL2026/BE-dev`; so tên test đỏ với run mới nhất của nhánh gốc (dòng `● … › …` từ
`gh run view <id> --log-failed`): **0 tên đỏ mới**. T17 (catalogue FE `Docs/Figma UI-UX/API-Integration/catalog/notifications.md` + `changes/CHANGELOG.md`)
làm sau khi PR merge. Báo cáo cuối ghi đè `D:/FPT/FALL2026/NOTE MD/logsNeonNotify.txt`: commit → task, test đỏ→xanh, CI id + so tên, `D-n`.
