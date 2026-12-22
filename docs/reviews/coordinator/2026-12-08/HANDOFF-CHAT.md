# HANDOFF — chat điều phối 07–08/12/2026 → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../../packages/otp-redis-2026-12-08/REVIEW-CODE.md` (gói vừa xong) ⟹ `../../backlog/BACKLOG.md` (sổ nợ duy nhất, tới **#99**)
> ⟹ `../2026-12-06b/HANDOFF-CHAT.md` §1 (cách làm VPS/Docs vẫn đúng) ⟹ memory `MEMORY.md`.
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh **`docs/coordinator-2026-12-08`** (từ `origin/dev`, xem §5).

## 1. Cách làm (Owner, hiện hành — thay phần tương ứng của các handoff trước)

- **Điều phối không code**, kể cả sửa nhỏ: mọi thay đổi code giao **Neon** bằng prompt (có LUẬT CỨNG, dặn **worktree riêng**, không làm trong
  `coord-1204`). Điều phối chỉ **check, review, verify, audit** và viết tài liệu (memory `feedback_neon_codes_all_fixes`).
- **Review/verify/audit do chính điều phối làm**, đọc code thật, mô phỏng `VD-n`, tự chạy lại đột biến; **không** giao review cho agent.
  Agent Sonnet chỉ dùng để code, viết/chạy test, kiểm nhanh đơn giản (memory `feedback_reviews_by_coordinator`).
- Skill Preflight mỗi lượt theo bảng ở `D:/FPT/FALL2026/CLAUDE.md`. Trả lời tiếng Việt, lời thường.
- Gói mới: hiểu luồng ⟹ hỏi Owner từng quyết định (AskUserQuestion, có khuyến nghị) ⟹ SPEC/PLAN/PROMPT có bảng `VD-n` + `MUT-n` ⟹ điều phối
  tự review vòng 2 trước khi giao (mô phỏng VD trên code người gọi thật, kiểm gate/CI/seed graph).
- Owner merge PR, release `dev` → `main`, deploy; điều phối mở PR khi Owner cho phép, không merge, không push `dev`/`main`.
- Docs repo: điều phối commit `main`, Owner push. VPS: chỉ đọc DB (memory `reference_vps_access`, không lộ IP/khóa).
- Neon báo kết quả qua `D:/FPT/FALL2026/NOTE MD/logs.txt` (log của Owner — chỉ đọc).

## 2. Trạng thái (08/12/2026 ~23:15)

| Việc                               | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gói OTP → Redis (góp ý GVHD 07/12) | **Xong code**: PR #195 (`exceljs>unzipper` 0.12.5) và #194 (OTP) đã merge `dev`; Owner release PR #196 ⟹ `main` **`2fd0c5cd9`**. CI/CD run **`48099509317` đang chạy lúc viết** (deploy tự sao lưu DB trước migrate, 2 migration xóa 2 bảng OTP cũ, tự `ops:db-roles`). **Việc đầu tiên: kiểm run này xanh và VPS chạy bản mới**                                                                                                                  |
| Thiết kế + review                  | BE `docs/reviews/packages/otp-redis-2026-12-08`: SPEC/PLAN/PROMPT 1.2, `REVIEW-SPEC-1.0.md` (vòng 1 + vòng 2), `REVIEW-CODE.md` (11 đột biến Lua chạy lại trên Redis thật — chết hết), `PROMPT-NEON-FIX-1.md`                                                                                                                                                                                                                                     |
| Docs                               | Đã push (Owner): commit `7b8a1bb8` — `QĐ-136a` → `QĐ-136f`, BRD 4.22 (§6.1, §7.2), sơ đồ kiến trúc nhãn `Limit / OTP / Read` (PNG/PDF/docx sinh lại), tài liệu API theo `main` `2fd0c5cd9` (4 operation +409, `errors.md` 205 mã dịch, `audit-actions.md` 409 mã, `flows/confirmation-code-otp.md#noi-luu`, `changes/2026-12-08-main-2fd0c5cd-otp-redis.md`). README tài liệu API ghi deploy **"đang chạy"** ⟹ sửa thành "đã deploy" khi run xanh |
| Demo hội đồng 07/12                | Đã xong; Owner nhận nhiều góp ý (code, kỹ thuật, UI/UX, flow) — **sẽ đưa ở các chat điều phối sau**                                                                                                                                                                                                                                                                                                                                               |
| Worktree                           | Đã dọn `coord-docs`, `neon-otp-fix`, `neon-unzipper-fix`, `inv-e2e`, `seed-monitor`. Còn: `BE-dev-software-license-management` (`dev` cũ `d78347cf7`), `coord-1204`                                                                                                                                                                                                                                                                               |
| Nhánh local đã merge (chưa xóa)    | `feat/otp-redis`, `fix/unzipper-audit`, `inv-e2e-wt`, `fix/seed-demo-proof`, `fix/seed-monitor-*`, `fix/pre-demo-r1b`, `docs/coordinator-2026-12-06-r10` (đã gộp vào nhánh này), `docs/otp-redis-2026-12-08` (đã gộp, có trên remote) — hỏi Owner trước khi xóa                                                                                                                                                                                   |

## 3. Việc của chat sau (thứ tự)

1. Kiểm CI/CD `48099509317` (`gh run view 48099509317`): xanh ⟹ kiểm VPS (chỉ đọc): bảng `confirmation_uses` có dữ liệu ký cũ, 2 bảng
   `confirmation_challenges`/`purchase_invoice_signing_challenges` không còn, API khởi động bình thường; sửa README tài liệu API "đã deploy"
   (commit Docs, Owner push). Đỏ ⟹ đọc log, viết prompt sửa cho Neon.
2. Hỏi Owner cho push nhánh `docs/coordinator-2026-12-08` + mở PR vào `dev` (gồm nợ #96–#99, handoff 06b, tài liệu gói OTP, file này).
3. Nhận góp ý sau buổi báo cáo từ Owner (code, kỹ thuật, UI/UX, flow) ⟹ phân loại, hỏi Owner từng quyết định ⟹ SPEC/prompt cho Neon.
4. Nợ sau demo trong `backlog/BACKLOG.md`: #94 (Docs nghiệp vụ R1/R1b/seed), #95–#99, #84, #92, #93, #76; Prompt 4+6.
5. Nhỏ, không gấp: comment `ConfirmationChallengesApi.issue` ghi "ServiceUnavailableException" — thật ra ném `ConfirmationStoreUnavailableError`
   (tầng HTTP đổi thành 503); nhận diện cấu hình Redis "đã kiểm" theo kiểu dữ liệu ở `confirmation-code-store.module.ts` (đúng nhưng ngầm).
   Ghi vào BACKLOG nếu Owner muốn.

## 4. Quyết định / phát hiện lượt này

- Owner 08/12: OTP sang Redis theo góp ý GVHD; D-1…D-7 trong SPEC §2.1 (audit + `confirmation_uses`, 503 chung, xóa 2 bảng, một service, audit
  hóa đơn gắn hóa đơn, Redis local cho Neon kiểm Lua).
- Review SPEC tìm 4 Critical + 14 Important (vòng 1) và 6 vấn đề (vòng 2 — đáng nhớ: seed trong test chạy **hai app context cùng tiến trình**,
  store trong bộ nhớ phải dùng chung theo tiến trình).
- Review code: không bug; báo cáo đột biến Lua của Neon chỉ chạy trên Memory store (không phải bằng chứng) ⟹ điều phối chạy lại trên Redis thật.
- `pnpm audit` đỏ do advisory mới `unzipper` (qua `exceljs` 4.4.0 — bản mới nhất, vẫn `^0.10.11`) ⟹ override 0.12.5; BE chỉ dùng
  `xlsx.load`/`writeBuffer` (JSZip), không dùng `WorkbookReader` ⟹ không ảnh hưởng.

## 5. Chưa push

- Nhánh `docs/coordinator-2026-12-08` (từ `origin/dev` `32316c7ea`): cherry-pick 5 commit của `docs/coordinator-2026-12-06-r10` (nợ #96–#99,
  handoff 06b) + 5 commit tài liệu gói OTP (`docs/otp-redis-2026-12-08`) + file này. **Hỏi Owner** trước khi push/mở PR.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 07–08/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động
> (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-08/HANDOFF-CHAT.md` (worktree
> `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-08`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng
> git/gh: CI/CD run `48099509317` trên `main` `2fd0c5cd9` (deploy gói OTP → Redis), Docs `git status`. Vai trò: review/verify/audit + tài liệu;
> **không code** (mọi sửa code giao Neon bằng prompt); review do chính bạn làm, không giao agent; VPS chỉ đọc DB; hỏi trước khi push/merge.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
