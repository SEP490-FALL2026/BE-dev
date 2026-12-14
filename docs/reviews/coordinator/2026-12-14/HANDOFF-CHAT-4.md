# HANDOFF 4 — chat điều phối 14/12/2026 (tối) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`../2026-12-13/DECISIONS.md`](../2026-12-13/DECISIONS.md) (phần 14/12: **D14-14 → D14-61**) ⟹ Đợt 2
> [`SPEC.md`](../../packages/d2-thu-hoi-2026-12-13/SPEC.md) 0.8 + `PLAN.md` ⟹ Đợt 1c [`SPEC.md`](../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md) 1.2 + `PLAN.md` ⟹
> [`../../backlog/TONG-HOP-VIEC.md`](../../backlog/TONG-HOP-VIEC.md) ⟹ memory `MEMORY.md` (mục `project_coordinator_2026_12_14`). Cách làm chung: [`HANDOFF-CHAT-3.md`](HANDOFF-CHAT-3.md) §1
> và [`../2026-12-13/HANDOFF-CHAT-2.md`](../2026-12-13/HANDOFF-CHAT-2.md) §1 (vẫn đúng).

## 1. Cách làm (bổ sung từ chat này)

- Tiếng Việt; Skill Preflight; **không tự quyết** — verify code rồi hỏi Owner (AskUserQuestion, có khuyến nghị, giải thích dễ hiểu); ghi `DECISIONS.md`.
- **Worktree:** chỉ còn một bản BE `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (coder dùng). Việc tài liệu của điều phối: tạo worktree tạm `D:/FPT/FALL2026/Code/coord`
  từ `origin/dev`, xong PR thì xóa. Trước khi đổi nhánh luôn `git worktree list` — chat 14/12 từng bị một phiên khác đổi nhánh trong worktree đang dùng.
- **EGM:** reviewer `egm:*` gọi trực tiếp, `model: "sonnet"`, một gói một lần; báo cáo `D:/FPT/FALL2026/.dev/docs/egm-<ngày>/<gói>/`. Reviewer bị giới hạn quota ⟹ `SendMessage`
  agent đó để chạy tiếp (đã làm 14/12).
- **Merge tài liệu:** Owner merge PR docs. **Merge code:** điều phối merge khi Owner cho phép, `gh pr merge --squash`; sau merge code thêm tên migration vào
  `scripts/verify/merged-migrations.txt` bằng PR riêng (tiền lệ #228 — #219 đã sót `…3000`).
- Reset VPS sau deploy: `scripts/ops/seed.sh --confirm-reset <database>` (Owner chạy; `pnpm seed:reset` chỉ cho máy local).

## 2. Trạng thái (14/12/2026 tối)

| Gói                                 | Trạng thái                                                                                                                                       | Bước kế                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Đợt 1 (#219) + Đợt 1b (#227) + #228 | **Merge `dev`** (`714ae9302`), **chưa deploy** (D14-4: deploy cùng Đợt 2). Đợt 1b: CI 8/8, nightly 6/6, MUT 9/9 chết + 6 đột biến điều phối chết | Mục bỏ Đợt 1: D-2 tự hết khi Đợt 2 bỏ ân hạn; D-3 sửa chú thích VD-28 ở Đ8 |
| **Đợt 2** (SPEC/PLAN 0.8, #225)     | Thiết kế xong sau EGM đầy đủ + điều phối tự review; prompt `PROMPT-A0.md`, `PROMPT-A.md`, `PROMPT-B.md` đã có; **chưa giao code**                | **Việc 1** dưới                                                            |
| **Đợt 1c** (SPEC/PLAN 1.2, PR mới)  | 1.0 ⟹ EGM đầy đủ ⟹ 1.1 ⟹ Owner rà ⟹ **1.2** (D14-58 → D14-61); prompt `PROMPT-P1-BAO.md`, `PROMPT-P2-NEON.md`; **chưa giao code**                | **Việc 1** dưới                                                            |
| Thứ tự                              | **Đợt 1b ⟹ Đợt 2 (T-A0 ⟹ A ∥ B, merge A rồi B) ⟹ Đợt 1c (pha 1 ⟹ pha 2 nếu pha 1 merge trước 22/12)** (D14-41, D14-42, D14-54)                   | —                                                                          |

## 3. Việc của chat sau (thứ tự)

1. **Review + verify lại thiết kế trước khi code** (Owner 14/12: SPEC vừa sửa nhiều ⟹ phải soi lại):
   - **Đợt 1c 1.2:** phần mới §3.4a (tệp kỳ `CYCLE` / `CYCLE_FORM`, BM-12 chung nhiều sheet, BM-13, route `ceiling-document-check` ở `budgets` + `ceiling-document-ai-check` ở
     `ai-assist`), §3.4b (khóa sửa dự phòng kho khi có phiên bản `SENT` / `APPROVED_AWAITING_ISSUE` / `APPROVED` — đối chiếu `cycle.policy.ts` luật sửa theo trạng thái, `cycle.service.ts`
     `reserveEditable`, test `budget-cycle-reserve-after-lock`), `formCheck.lines`, VD C-38 → C-46, migration `…7000` (ba giá trị enum) / `…7100` (CHECK + trigger
     `budget_attachment_guard()` cho 4 đích mới), PLAN P1-6b. Kiểm mọi tên hàm / tệp / route trên code `origin/dev`; chú ý phần 1.1 bị vá thêm có còn mâu thuẫn không (vd. quy tắc gỡ
     `CYCLE_FORM`, cột `ceiling_document_check` dạng `{ xlsx, pdf }`, quyền đọc tệp kỳ). Đề xuất: EGM gọn 3 reviewer (`egm-codebase-details`, `egm-design`,
     `egm-implementation-readiness`) cho phần đổi 1.1 ⟹ 1.2 — hỏi Owner trước.
   - **Đợt 2 0.8:** Owner đang rà logic / flow; nhận góp ý của Owner ⟹ sửa SPEC ⟹ tự review lại trên code.
   - Sửa xong ⟹ cập nhật prompt (số phiên bản SPEC trong điều kiện bắt đầu) ⟹ Owner duyệt ⟹ giao: `PROMPT-A0` (Neon) trước; A0 merge ⟹ `PROMPT-A` (Neon) + `PROMPT-B` (Bảo).
2. **Review code Đợt 2** khi Neon / Bảo báo (đọc diff thật, đối chiếu SPEC, tự chạy 3–5 đột biến tiền / quyền / thu hồi, kiểm migration trigger), merge theo thứ tự A ⟹ B, PR
   `merged-migrations.txt`.
3. **Deploy chung Đợt 1 + 1b + 2** (Owner merge `dev` ⟹ `main`), Owner reset VPS, điều phối kiểm VPS chỉ đọc (6 cột ân hạn mất, điều chuyển seed đúng pha, tác vụ `TRANSFER` có hạn,
   tham số ghost seat mặc định 0); tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`).
4. **Đợt 1c** sau Đợt 2: giao `PROMPT-P1-BAO`; pha 2 chỉ khi pha 1 merge trước 22/12.
5. Đ8 tài liệu: QĐ D12-_, D13-_, D14-* vào `Docs/Decisions/project-decisions.md`; BRD (bỏ ân hạn `QĐ-110p/q/r`, `QĐ-117c`, `BR-MF5-04` 0 ngày, hạn nghỉ việc = ngày cuối, BM-12,
   BM-13, `ASK` kèm BM-10, khóa sửa kho); D-3 Đợt 1. Lộ trình Owner: Đ1 → Đ9 ⟹ rà soát flow ⟹ Prompt 4+6.

## 4. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 14/12 (tối). Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/CLAUDE.md`
> (EGM: reviewer Sonnet, từng gói một). Đọc trước: BE `docs/reviews/coordinator/2026-12-14/HANDOFF-CHAT-4.md` trên `origin/dev`, rồi các file nó liệt kê ở dòng đầu, rồi memory
> `MEMORY.md`. Kiểm bằng git/gh: PR mở, `origin/dev`, `origin/main`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code (đọc diff
> thật, đối chiếu SPEC/QĐ, kiểm VPS chỉ đọc, tự chạy 3–5 đột biến), merge khi Owner cho phép; **không code**; **không tự quyết lựa chọn nào** — verify rồi hỏi Owner; hỏi trước khi push;
> làm tài liệu trong worktree tạm `D:/FPT/FALL2026/Code/coord`, xong thì xóa. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự (việc 1: review + verify lại thiết kế
> Đợt 1c 1.2 và Đợt 2 0.8 trước khi giao code).
