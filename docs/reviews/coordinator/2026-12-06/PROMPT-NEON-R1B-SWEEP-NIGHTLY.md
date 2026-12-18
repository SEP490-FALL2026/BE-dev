# PROMPT Neon — R1b: tự đóng phiếu SaaS chưa giao IT + sửa nightly CI (06/12/2026, prompt 1.0)

Người làm: **một** chat Neon (Owner dán). Ba task nhỏ sau review gói R1 (PR #181) — điều phối đã tự đọc code xác nhận từng lỗi.
Nhánh **`fix/pre-demo-r1b`** từ `origin/dev` **sau khi PR #181 đã merge** (nếu lúc bắt đầu #181 chưa merge ⟹ tạo từ `origin/fix/pre-demo-audit-r1`
`ce73613bd`, và rebase lên `origin/dev` trước khi bàn giao). Worktree `D:/FPT/FALL2026/Code/fix-r1b`, Docker compose project riêng.
Log: `D:/FPT/FALL2026/NOTE MD/logs-fix-r1b.txt` (ghi sau mỗi task). Thứ tự **Task 1 → 2 → 3**, **một commit mỗi task**.

## 0. Skill Preflight (ghi đầu log)

`superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` (Task 2, 3), repo `be-quick-check`,
`superpowers:verification-before-completion`. Đọc đủ `SKILL.md`.

## LUẬT CỨNG (mọi task)

1. Không đổi nghiệp vụ ngoài "Hành vi đúng" của từng task. Thấy cần đổi ⟹ ghi `D-n "cần Owner"`, giữ hành vi cũ, làm tiếp.
2. Mỗi `VD-n` thành test có mã `VD-n` trong tên; **không sửa kỳ vọng `VD-n`**. Không nới test/gate/manifest có sẵn; không `skip`/xóa `it`.
3. **Đúng một migration mới** (Task 1). Không sửa migration cũ, không sửa seed (`src/cli/seed/**`), không thêm dependency.
4. Kiểm local `be-quick-check` + đúng file integration của task. Push nhánh của bạn; CI không tự chạy khi push ⟹
   `gh workflow run ci.yml --ref fix/pre-demo-r1b` và nightly `gh workflow run nightly.yml -f ref=<SHA ĐẦY ĐỦ 40 ký tự>`.
   Không mở PR, không push `dev`/`main`, không VPS/`.env*`. Không commit code đỏ; không `git stash` qua worktree.
5. Làm không người trông: cần chọn ⟹ phương án an toàn nhất khớp prompt, ghi `D-n` (quyết định, lý do, cách đảo) và làm tiếp.
6. **Không tạo agent con/fork.**

---

## Task 1 — Tự đóng phiếu báo lỗi SaaS chưa giao IT bị PostgreSQL chặn (Important, `QĐ-108h`, log R1 `D-1`)

**Lỗi (current):** lượt 4 của `SaasIssueSweepService.run` (`closeObsolete`, `src/modules/licensing/saas-issue/saas-issue-sweep.service.ts`) đặt
`state = 'CLOSED'` cho phiếu còn `assigned_it_admin_employee_id IS NULL`. CHECK `saas_issues_assignee_when_handled`
(`prisma/migrations/20261124100400_saas_issue_awaiting_assignee/migration.sql`) chỉ cho phép `assigned_it_admin_employee_id IS NOT NULL OR state = 'NEW'`
⟹ `23514`, exception thoát khỏi `run()`: lượt quét dừng giữa trang, lặp lại mỗi giờ, phiếu phía sau không được đóng. Unit test R1 (`VD-9`) dùng mock nên
không bắt được; chưa có integration test cho lượt 4.

**Hành vi đúng (Owner 06/12 chọn "migration nới CHECK"):** một migration mới (tên sau `20261229000100_budget_pool_transfers`, ví dụ
`20261230000100_saas_issue_unassigned_close`) thay CHECK thành `assigned_it_admin_employee_id IS NOT NULL OR state IN ('NEW', 'CLOSED')`
(DROP rồi ADD cùng tên; có chú thích SQL nói lý do `QĐ-108h`). Phiếu chưa giao vẫn **không** được sang `IN_PROGRESS`/`WAITING_*`/`RESOLVED`/`DUPLICATE`.
Không đổi code sweep trừ khi test chứng minh cần (ghi `D-n`). Integration test mới cạnh `test/integration/licensing/saas-issue-awaiting-assignee.integration-spec.ts`
(dùng harness sẵn có: `reporter(null)` tạo người báo ở phòng chưa có IT, `h.reported(...)`, `h.sweepIssues()`, `h.pretendToday(...)`); kết thúc quyền bằng
SQL đặt `license_assignments.valid_until` ≤ hôm nay giả lập (hoặc đường thu hồi sẵn có nếu harness có).

| #    | Bối cảnh (PostgreSQL thật)                                                                                            | Kết quả đúng                                                                                                                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-1 | Phiếu `NEW` **chưa giao IT**; quyền của phiếu có `valid_until` = hôm nay; chạy `sweepIssues()`                        | Không lỗi; phiếu `CLOSED`, `closed_at` và `resolved_at` khác null, `resolution = 'Quyền đã kết thúc'`; một dòng lịch sử `TRANSITION` `NEW ⟹ CLOSED` tác giả `SYSTEM`; **không** có thông báo `SAAS_ISSUE_STATE_CHANGED` nào cho phiếu; kết quả lượt quét `closed ≥ 1` |
| VD-2 | Phiếu `IN_PROGRESS` **đã giao** ITA; người báo bị đặt `TERMINATED`                                                    | `CLOSED`, `resolution = 'Người báo đã nghỉ việc'`; ITA nhận đúng 1 `SAAS_ISSUE_STATE_CHANGED` với `trigger = REPORTER_LEFT`; người báo không nhận                                                                                                                     |
| VD-3 | Hai phiếu ứng viên trong cùng lượt, phiếu tạo trước là phiếu chưa giao (như VD-1), phiếu sau đã giao (quyền kết thúc) | Cả hai `CLOSED` trong **một** lượt (lượt không dừng giữa chừng)                                                                                                                                                                                                       |
| VD-4 | Chạy `sweepIssues()` lần 2 ngay sau VD-1/VD-3                                                                         | Không đổi gì, không thêm dòng lịch sử/thông báo                                                                                                                                                                                                                       |
| VD-5 | Phiếu chưa giao, `UPDATE ... SET state = 'IN_PROGRESS'` bằng SQL                                                      | Vẫn `23514` (assert có sẵn ở `saas-issue-awaiting-assignee` giữ nguyên, không sửa)                                                                                                                                                                                    |

Đột biến (chạy trên worktree tách, DB test dựng lại từ migration): MUT-1 migration giữ `state = 'NEW'` (không thêm `'CLOSED'`) ⟹ VD-1, VD-3 đỏ;
MUT-2 bỏ `resolvedAt: issue.resolvedAt ?? now` trong `closeObsolete` ⟹ VD-1 đỏ (`saas_issues_closed_has_moment`).

## Task 2 — Nightly `mutation`: hai mutant không còn khớp code (`UNAPPLIED`)

**Lỗi (current):** `scripts/verify/targeted-mutation.mjs` (`MUTANTS`, sửa lần cuối 31/10) tìm chuỗi `before` cố định; code đã đổi ⟹ job đỏ với
`"status": "UNAPPLIED"` (run `47619709806`):

- `authorization`: `src/infrastructure/security/guards/authorization.guard.ts` không còn dòng
  `if (!principal || !required.some((role) => principal.roles.includes(role))) {` — nay là biến `admitted` rồi `if (!admitted) {`.
- `invitation-invalidation`: `account-invitation.service.ts` không còn `revokeTokens(...)`; việc thu hồi lời mời cũ nay ở
  `src/modules/identity-access/accounts/app-users/invitation-mail.service.ts` `replace()`:
  `await this.revocation.revokeUsable(tx, appUserId, 'SUPERSEDED', now);`

**Hành vi đúng:** cập nhật hai mutant trỏ đúng code hiện tại, **giữ nguyên ý nghĩa** (bỏ kiểm quyền; bỏ thu hồi lời mời cũ) và probe hiện có
(`access-guards.spec.ts`; integration `account-creation-http` test "resending keeps exactly one usable token"). Ví dụ:
`before: '    if (!admitted) {'` ⟹ `after: '    if (false) { // mutant: omit authorization check'`; `file` mới + `before` dòng `revokeUsable` ở `replace()` ⟹
`after: 'void appUserId; // mutant: omit superseded invitation revocation'`. Mỗi `before` phải xuất hiện **đúng một lần** trong file đích.
Chống tái diễn: thêm vào `scripts/verify/targeted-mutation.test.mjs` một test đọc **file thật** của repo, assert mỗi `MUTANTS[i].before` xuất hiện đúng
một lần trong `MUTANTS[i].file`; và thêm một bước vào job `quality` của `.github/workflows/ci.yml`:
`node --test scripts/verify/targeted-mutation.test.mjs` (chỉ file này; nếu file test hiện có đỏ/chậm > 1 phút trên CI ⟹ chỉ chạy test mới bằng
`--test-name-pattern`, ghi `D-n`).

| #    | Bối cảnh                                                             | Kết quả đúng                                                                                                     |
| ---- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| VD-6 | `pnpm test:mutation` local (Docker PostgreSQL theo `test/README.md`) | JSON `status` toàn cục khác `UNAPPLIED`; cả 3 mutant `KILLED`; `controls` đều `SURVIVED`; `ownerUnchanged: true` |
| VD-7 | `node --test scripts/verify/targeted-mutation.test.mjs`              | xanh; test mới có tên chứa `VD-7`                                                                                |
| VD-8 | Nightly job `mutation` trên SHA cuối                                 | `success`                                                                                                        |

Đột biến: MUT-3 sửa một ký tự trong `before` của `authorization` ⟹ VD-7 đỏ.

## Task 3 — Nightly `integration`: một máy chạy toàn bộ nên luôn quá 50 phút và bị hủy (nợ #84)

**Lỗi (current):** `.github/workflows/nightly.yml` job `integration` chạy `pnpm test:integration --maxWorkers=2` trên **một** runner với
`timeout-minutes: 50` rồi mới tới timing/serial/e2e; bước song song bị `cancelled` ở phút ~49 (run `47589680306`: 00:49:30 ⟹ 01:38:10). `ci.yml` đã chia
cùng bộ test thành 3 shard (mỗi shard 26–30 phút, `timeout-minutes: 70`) + job `integration-inband`.

**Hành vi đúng:** sửa **chỉ** `nightly.yml`, theo mẫu `ci.yml` (`integration` dòng ~226–276, `integration-inband` ~278–330):

- job `integration`: `strategy.fail-fast: false`, `matrix.shard: [1, 2, 3]`, `timeout-minutes: 70`, chạy
  `pnpm test:integration --maxWorkers=2 --shard=${{ matrix.shard }}/3 --passWithNoTests`; artifact timing đặt tên theo shard.
- job mới `integration-inband` (`timeout-minutes: 50`, cùng services postgres + redis, cùng bước setup/provision/build): ba bước giữ nguyên lệnh hiện có
  `test:integration:timing`, `test:integration:serial` (với `TEST_DATABASE_BOOTSTRAP_URL`), `test:e2e`.
- Giữ `on.schedule`, input `ref`, `checkout` với `ref: ${{ inputs.ref || 'dev' }}`, `permissions`, job `flows` và `mutation` nguyên trạng.

| #     | Bối cảnh                                               | Kết quả đúng                                                                                                            |
| ----- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| VD-9  | Nightly trên SHA cuối của nhánh                        | job `integration (1)`, `(2)`, `(3)`, `integration-inband`, `flows`, `mutation` đều `success`; không job nào `cancelled` |
| VD-10 | `git diff origin/dev -- .github/workflows/nightly.yml` | chỉ đổi job `integration` + thêm `integration-inband`; `flows`/`mutation`/trigger không đổi                             |

Nếu một shard đỏ vì test thật (không phải hết giờ): **không** sửa test trong gói này — ghi `D-n` (tên file, lỗi, có đỏ trên `ci.yml` cùng SHA không) để
điều phối quyết.

## Bàn giao

`PACKAGE READY — fix/pre-demo-r1b @ <SHA 40 ký tự>`: 3 commit (SHA từng task); VD-1…VD-10 ⟹ file › tên test (hoặc run id/job cho VD-8, VD-9);
MUT-1…MUT-3 bảng `file:dòng | lệnh | đỏ/xanh`; CI nhánh run id + kết luận từng job; nightly run id + kết luận từng job; danh sách `D-n`.
Điều phối review rồi mở PR vào `dev`.
