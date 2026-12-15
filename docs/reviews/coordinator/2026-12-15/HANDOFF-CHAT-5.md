# HANDOFF 5 — chat điều phối 15/12/2026 (tối) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`../2026-12-13/DECISIONS.md`](../2026-12-13/DECISIONS.md) (phần **D15-1 → D15-18**) ⟹ Đợt 2
> [`SPEC.md`](../../packages/d2-thu-hoi-2026-12-13/SPEC.md) 0.10 (**§14 thắng mọi mục, §13 thắng phần trước**) + `PLAN.md` + `PROGRESS-B.md` ⟹ Đợt 1c
> [`SPEC.md`](../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md) 1.4 (**§10 thắng**) + `PLAN.md` 1.5 (mục "Phân công 1.5") ⟹ memory `MEMORY.md`
> (`project_coordinator_2026_12_15`, `feedback_subagent_workflow_2026_12_15`). Cách làm chung: [`../2026-12-14/HANDOFF-CHAT-4.md`](../2026-12-14/HANDOFF-CHAT-4.md) §1 (vẫn đúng).

## 1. Cách làm (bổ sung từ chat này)

- Tiếng Việt; Skill Preflight; **không tự quyết** — verify code rồi hỏi Owner (AskUserQuestion, có khuyến nghị); ghi `DECISIONS.md`.
- **EGM / subagent (Owner chốt 15/12, đã ghi vào `D:/FPT/FALL2026/AGENTS.md` §4 + `CLAUDE.md`):** mỗi gói SPEC/PLAN chạy **EGM đầy đủ mọi vòng**, từng gói một —
  **Opus** cho `egm-design`, `egm-codebase-details`, `egm-implementation-readiness`; **Sonnet** cho 5 vòng còn lại. Phần sửa lớn viết sau EGM ⟹ thêm 1 reviewer đọc riêng.
  Gói lớn / nhạy cảm: `egm-design` + `egm-implementation-readiness` chạy thêm bản **Codex** (agent `codex:codex-rescue`, model mạnh tùy ý); cần thêm góc nhìn ⟹ soạn prompt
  để Owner gửi **Antigravity (Neon, High)**. Reviewer không ghi được tệp ⟹ chat chính lưu báo cáo `D:/FPT/FALL2026/.dev/docs/egm-<ngày>/<gói>/`.
- **Review code:** chat chính tự review (diff thật, SPEC/QĐ, 3–5 đột biến tự chạy, migration/trigger, CI/nightly/MUT); diff rất lớn ⟹ tối đa 1 subagent Opus phụ, chat chính giữ
  phần tiền / quyền / thu hồi / khóa / migration. Chạy đột biến unit trên worktree tạm: junction `node_modules` sang checkout chính (PowerShell `New-Item -ItemType Junction`),
  `./node_modules/.bin/prisma generate`, `./node_modules/.bin/jest <spec>` (pnpm trong worktree lỗi kiểm deps). **Xóa junction trước khi `git worktree remove`.**
- **Merge:** Owner cho phép điều phối merge code (squash) sau khi review đạt + CI/nightly xanh; mỗi lần merge có migration ⟹ PR riêng thêm tên vào
  `scripts/verify/merged-migrations.txt` (tiền lệ #228, #237). PR tài liệu: Owner merge.

## 2. Trạng thái (15/12/2026 tối)

| Hạng mục                 | Trạng thái                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`                    | `50ed68caa` (#237). Đã có: Đợt 1 + 1b, #234 sửa test ngày lịch, #235 A0 đổi tên, **#236 Đợt 2 nhánh A**, #237 merged-migrations (`…5000`, `…5010`, `…5100`, `…5200`)                      |
| `main`                   | `2ca1e9079` (#229, có Đợt 1 + 1b) — **chưa deploy** (D15-6: deploy cùng Đợt 2)                                                                                                            |
| **Đợt 2 nhánh A** (Neon) | **Merge #236.** Review: migrations, hủy tác vụ 3 pha + khóa, quyền đang cấp, thông báo đạt; sửa sau review `transferRightDueOn` + VD A-7b (đột biến điều phối chết) + 4 README            |
| **Đợt 2 nhánh B** (Bảo)  | `feat/d2b-thu-hoi` `071186c6f`: bước 1 xong (rebase lên #235, constructor `RevocationService` qua `RevocationOpeningQuery`), CI xanh `e9cd5e96c`. **Chưa rebase lên A** — đang chờ bước 2 |
| Đợt 1c                   | SPEC 1.4 / PLAN 1.5 chốt; làm **sau** Đợt 2 (D15-12): làn Neon (`PROMPT-1C-NEON.md`) + làn Bảo (`PROMPT-P1-BAO.md`), AI (`PROMPT-P2-NEON.md`, mốc 22/12)                                  |

## 3. Việc của chat sau (thứ tự)

1. **Báo Bảo làm bước 2 nhánh B** (A đã merge): rebase lên `origin/dev`, giữ cả phần A + B ở tệp chung (SPEC §5 / §14.5; `offboarding.{dto,controller}` mô tả thuộc A), sửa
   setup test dùng 3 khóa tham số đã xóa, T-B7 B-37 (`GET /offboarding-cases/{id}`, integration), sinh lại tệp sinh, CI + nightly, `PROGRESS-B.md`, `logs.txt`. (Prompt bước 2 đã đưa
   Owner trong chat 15/12 — nếu Owner cần, soạn lại theo mục này.)
2. **Review cuối nhánh B** khi Bảo báo. Đã review trước (14764eb8c): logic + kiến trúc đạt (hạn 3 nguồn, job tự nghỉ việc, 2 migration `…6200`/`…6300` khớp SPEC, route ứng viên);
   kiểm lại sau rebase: xung đột tệp chung, `seed-calendar.integration-spec.ts` (tắt job nền khi chụp số seed — import tên mới), không sửa `next-year-reminder` (#234), `offboarding.dto.ts`
   (`leftBySystem` + enum của B, mô tả của A). Tự chạy 3–5 đột biến (hạn 3 nguồn, job nghỉ việc, nhắc quá hạn); merge squash; PR `merged-migrations.txt` (`…6200`, `…6300`).
3. **Deploy Đợt 1 + 1b + 2** (Owner merge `dev` ⟹ `main`, chạy CD), Owner reset VPS `scripts/ops/seed.sh --confirm-reset <database>`; điều phối kiểm VPS chỉ đọc (6 cột đã mất, điều chuyển
   seed đúng pha: REVOKING = ITO1 + ENG8, CLOSED = ENG9 + ITO2 sau lượt quét đầu; tác vụ `TRANSFER` có hạn; `GHOST_SEAT_REVOCATION_GRACE_DAYS` = 0); tài liệu API cho FE
   (`Docs/Figma UI-UX/API-Integration/changes/`, danh sách ở PLAN Đợt 2 "Sau merge").
4. **Đợt 1c** sau Đợt 2: Neon `PROMPT-1C-NEON.md` (PR migration `…7000`/`…7100` trước) ⟹ Bảo `PROMPT-P1-BAO.md`; Neon pha 2 AI theo `PROMPT-P2-NEON.md`.
5. **Backlog mới** (thêm vào `docs/reviews/backlog/BACKLOG.md` / `TONG-HOP-VIEC.md`):
   - G2: mở lại thu hồi ghost seat nguồn `ABRUPT_DEPARTURE` không có hạn (D15-18) — hỏi Owner có đặt hạn không.
   - Code ghi tiền đã chết sau gỡ R-49: `CommitmentRepo.releaseExpensedTransfer`, `InvoiceYearApplicationRepo.sumTransferNegativeOfCommitment`; `SeatReleaseRepo.confirmedInvoiceIdsByRequests`,
     `requestCostCenters`; `k1RemainingBillingStart`; `RightChain.k1RootAssignmentId` (+ truy vấn `k1RootOf` thừa); `RequestLimitsService` phần `includeExempt` (giữ
     `RequestLimitsRepo.openNewRequestsOf({ includeExempt })` cho GH-4).
   - Chữ chính sách hiển thị `policies/initial/pol-mf{1,2,3,5}.types.ts` còn "ân hạn 5 ngày", R-49, `QĐ-110q/r`; `docs/rules/security-jobs.md` §TransferGraceSweeper — thuộc Đ8.
   - `escalation-results.json.ts` không đọc được lý do cũ `TRANSFER_GRACE` (an toàn nhờ reset VPS D14-27).
   - Chú thích cũ nhắc ân hạn / R-49 (danh sách trong báo cáo review nhánh A, `.dev/docs` không lưu — grep `grace|R-49` trong `src/modules/{requests,licensing,personnel}`).
6. **Đ8 tài liệu Docs:** QĐ D12-_, D13-_, D14-_, D15-_ vào `Docs/Decisions/project-decisions.md`; BRD (bỏ ân hạn `QĐ-110p/q/r`, `QĐ-117c`; `BR-MF5-04` 0 ngày; hạn nghỉ việc = ngày cuối;
   BM-12, BM-13, `ASK` kèm BM-10, khóa sửa kho khi chờ duyệt D15-7); D-3 Đợt 1.

## 4. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 15/12 (tối). Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` +
> `CLAUDE.md` (luật EGM/subagent mới 15/12: EGM đầy đủ, Opus cho design / codebase-details / implementation-readiness, Sonnet các vòng khác, phản biện chéo Codex cho gói lớn).
> Đọc trước: BE `docs/reviews/coordinator/2026-12-15/HANDOFF-CHAT-5.md` trên `origin/dev`, rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR mở,
> `origin/dev`, `origin/main`, nhánh `feat/d2b-thu-hoi`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code (đọc diff thật, đối
> chiếu SPEC/QĐ, tự chạy 3–5 đột biến, kiểm migration/trigger, CI/nightly/MUT), merge code khi review đạt (Owner đã cho phép, squash, rồi PR `merged-migrations.txt`); **không code**;
> **không tự quyết lựa chọn nào** — verify rồi hỏi Owner; hỏi trước khi push tài liệu; làm tài liệu trong worktree tạm `D:/FPT/FALL2026/Code/coord`, xong thì xóa. Mở đầu bằng tóm tắt
> trạng thái 5 dòng, rồi làm §3 theo thứ tự (việc 1: Bảo rebase nhánh B lên `dev` có nhánh A).
