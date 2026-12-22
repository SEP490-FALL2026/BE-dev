# HANDOFF 20 — chat điều phối 22/12/2026 (sáng) → chat 21

> Bản này đủ để bắt đầu. Đọc thêm khi cần: `HANDOFF-CHAT-19.md`, `HANDOFF-CHAT-18.md` (cùng thư mục), sổ `../2026-12-13/DECISIONS.md` dòng `D21-5` → `D22-20`, memory `MEMORY.md`. Trạng thái đo lúc **09:22 ngày 22/12/2026**; kiểm lại bằng git/gh trước khi làm.

## 1. Tóm tắt

- Đợt 4 (làn S) đang ở Neon, chưa xong. PR `mysql2` cũng giao Neon. **Chưa đợt review nào mở.**
- Ba gói SPEC tiếp theo: tài khoản khẩn cấp (đang viết 0.6), Gói 4 AI (chờ readiness lượt 4), Đợt 5A (chờ đưa quyết định vào SPEC rồi EGM). **Chưa gói nào giao coder.**
- Hạn: demo và trình bày xong **trước 30/12/2026** (memory `feedback_lean_fix_process`), deploy T5 trước **01/01/2027**. Còn 8 ngày cho ba gói: nên hỏi Owner thứ tự nếu không kịp cả ba.

## 2. Trạng thái

| Hạng mục | Trạng thái |
| --- | --- |
| BE `origin/dev` | `b254d92d6ec6ecceeecc7bb10ae0ea92dcb847d4` (#289 đã merge, chỉ tài liệu). Không PR BE nào mở |
| BE `origin/main` | `7198f8f7c` (16/12). `dev` hơn `main` 44 commit, chưa release |
| CI | Mọi lượt CI mới sẽ **đỏ ở `pnpm audit`** do `mysql2` cho tới khi PR ghim bản merge. Lượt `50952689357` (`dev`) đang chạy lúc đo |
| Nhánh tài liệu | `docs/coordinator-2026-12-22c`, từ `origin/dev`, **chỉ có cục bộ, chưa push**. Worktree `C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs` nằm trong thư mục tạm |
| Neon — làn S | `feat/d4-doi-goi`: S1 `3c6e08481` đã push, CI `50857764772` xanh; S2 `59f89cc43` commit cục bộ; S3 chưa commit (khoảng 30 mục) trong thư mục BE chính. **Không đụng thư mục này** |
| Neon — `mysql2` | Prompt `packages/deps-mysql2-2026-12-22/PROMPT-NEON.md`; bản chép ở `D:/FPT/FALL2026/.dev/docs/deps-mysql2-2026-12-22/`. Nhánh `fix/deps-mysql2` chưa có trên remote |
| Docs | `main` cục bộ `1e8890ae` (`QĐ-147b`), hơn origin **1 commit, Owner push**. Bộ kiểm Docs xanh lúc commit |
| AI-SERVICE | PR #12 `chore/agent-files` đang mở, Owner merge |
| Codex | Hai tiến trình `codex.exe` đang chạy (PID 11624, 31120), **không rõ của ai**; chat 20 không còn agent nào chạy. Không tắt; trước khi giao Codex ghi tệp thì kiểm lại |

## 3. Việc đã xong trong chat 20

1. **PR #289** (tài liệu chat 19 + SPEC-S 2.0.10 + quyết định `D22-11` → `D22-20`) đã merge.
2. **Docs `QĐ-147b`** (seat admin) đồng bộ xong, commit `1e8890ae`; backlog 129 đóng. Báo cáo Codex lưu ở `packages/seat-admin-2026-12-21/review/`. Phần diff của các tệp sinh tự động **chưa đọc hết**.
3. **Neon kẹt ở VD-40(a):** SPEC sai, code đúng. Sửa SPEC-S **2.0.10** theo phương án A (`D22-11`).
4. **Thử S3 của Neon trên bản chụp** (không phải review 16 dòng): unit licensing 1192/1192, requests 2315/2315, gates 376/376, depcruise đạt; integration chỉ hỏng VD-40(a). Còn 2 lỗi `tsc` TS2554, 56 lỗi ESLint tự sửa được, `openapi.json` và `module-graph.md` chưa sinh lại. Đã nêu trong tin gửi Neon.
5. **Readiness lượt 3 SPEC khẩn cấp 0.5:** CHƯA SẴN SÀNG (`egm/08`). Đã kiểm 6 Critical trên code; thiết kế 0.6 lưu ở `packages/emergency-seat-2026-12-21/research/DESIGN-0.6-2026-12-22.md`.

## 4. Quyết định Owner trong chat (đủ chữ ở `DECISIONS.md`)

| D | Nội dung ngắn |
| --- | --- |
| `D22-11` | GAP-1 làn S: phương án A, VD-40(a) = 409 `OTHER_PLAN_REQUEST_OPEN` |
| `D22-12` | `mysql2` ghim 3.27.0 bằng PR nhỏ riêng, **Neon** làm (Owner đổi từ Bảo) ở worktree riêng |
| `D22-13` | **Luật mới:** sửa trọn vấn đề trong gói theo nghiệp vụ thực tế; không ghi "giới hạn đã biết", không đẩy backlog cho lỗi của chính luồng đang làm |
| `D22-14` | Cho readiness lượt 4: SPEC-G4 và SPEC khẩn cấp, **mỗi gói một lượt** |
| `D22-15`, `D22-16` | Đợt 5A: 6 câu §9 theo khuyến nghị; coder Neon, sau làn S |
| `D22-17` → `D22-20` | Tài khoản khẩn cấp: chọn dòng khi kỳ kế đã ghi; kiểm seat theo ngày; sửa vòng chờ khóa bàn giao; seed bỏ Google Workspace của ITA1, ITA2 |

## 5. Việc của chat 21, theo thứ tự

### 5.1. Push tài liệu
Push `docs/coordinator-2026-12-22c` và mở PR vào `dev` **khi Owner đồng ý** (chat 20 đã hỏi, chưa có trả lời lúc viết). Nhánh nằm trong thư mục tạm nên làm sớm.

### 5.2. Neon: `mysql2` rồi làn S
- Owner báo `mysql2` xong ⟹ review PR nhỏ (diff chỉ `pnpm-workspace.yaml` + `pnpm-lock.yaml`), CI xanh ⟹ Owner merge ⟹ Neon `git merge origin/dev` **một lần** vào `feat/d4-doi-goi`, chạy CI mốc 2, S4, nightly, 16 MUT.
- Owner báo làn S xong ⟹ review chuẩn đầy đủ (`AGENTS.md` §4): checklist 16 dòng, đọc toàn bộ diff `src/` + `prisma/`, tự chạy ≥ 5 đột biến, Postgres 17 cục bộ, CI + nightly đúng SHA cuối. Trước đó **không** review, không chạy CI, không merge.
- Sau merge: so patch với `dev`, PR riêng thêm migration vào `scripts/verify/merged-migrations.txt`. Khi đó code Đợt 4 mới xong.

### 5.3. Tài khoản khẩn cấp — viết SPEC 0.6
Đọc `DESIGN-0.6-2026-12-22.md` + `SPEC.md` 0.5 + `egm/08`. Làm theo §8 của thiết kế. Trước khi chốt seed, hỏi Owner câu ở §7 (phòng không trưởng mới) và câu backlog 144. Đạt readiness ⟹ prompt Bảo, giao **sau khi làn S merge** (`D22-8`).

### 5.4. Gói 4 AI — readiness lượt 4
`packages/ai-fix-2026-12-18/SPEC-G4.md` 0.2.3 + `PROMPT-G4-T-BAO.md`. Tự đối chiếu 2 Critical + 4 Required của `egm/18` với bản 0.2.3 trước (chat 20 **chưa làm**), rồi chạy **một** lượt `gpt-6.2-sol` high ⟹ `egm/19`. Đạt ⟹ Bảo làm G4-T (không phải chờ làn S; CI cần `mysql2` merge trước). Song song điều phối làm G4-T2 (chép `tune-2/`, `case-map.json`, `analysis-facts.json`, `EXTRA-MANIFEST.sha256`) và G4-H (bộ giữ kín mới, reviewer nhãn độc lập). Coder không được đọc bộ giữ kín.

### 5.5. Đợt 5A
`packages/d5-tool-2026-12-21/SPEC-5A.md` 0.1 → **0.2**: đưa `D22-15` vào thân SPEC, bỏ §9, sửa dòng trạng thái. EGM đủ theo `D22-10`: 4 vòng nhẹ một lượt `gpt-6.2-sol` high, 3 vòng chính một lượt `gpt-6.3-astra` high, chạy nối tiếp. Coder Neon sau làn S. 5B chỉ nghiên cứu.

### 5.6. Còn từ các chat trước
- FE chọn thuê bao khi cấp (`D21-8`): chưa làm; FE do team khác phụ trách.
- Release `main` + deploy T5 **trước 01/01/2027**: `fix/d3b-role-right-end` (#282) và `fix/d3b-cost-tests` (#279) đã merge `dev`; còn `mysql2` và quyết định của Owner có chờ làn S không.
- Backlog mở gần đây: 130–137, 141–147 (`docs/reviews/backlog/BACKLOG.md`); 131 và 147 đóng cùng gói khẩn cấp. Đợt 6–9 chưa mở.

## 6. Chờ Owner

1. Push + PR nhánh tài liệu `docs/coordinator-2026-12-22c`.
2. Gửi tin cho Neon (đã soạn trong chat 20; nội dung chép ở §8). Tin `mysql2` cho Bảo soạn trước đó thì **bỏ**.
3. Merge AI-SERVICE #12; push Docs `main`.
4. Câu seed: thêm một phòng nhỏ không trưởng (khuyến nghị) hay bỏ ca `WAITING_CONTROLLED`.
5. Backlog 144: gộp vào gói khẩn cấp hay để riêng.
6. Thứ tự ưu tiên ba gói nếu không kịp trước 30/12; release `main` có chờ làn S không.

## 7. Bài học và bẫy

- Mỗi lượt Codex tìm thêm lịch khóa mới cho SPEC khẩn cấp. Đọc bốn bên cùng khóa (gia hạn, bàn giao, điều chuyển, PATCH workspace) một lần rồi mới viết.
- Kỳ vọng VD phải lần theo **đường gọi thật từ route**. VD-40(a) và VD-14 đều sai vì một kiểm khác đứng trước nó.
- Git Bash đổi đường dẫn `origin/dev:…`: đặt `export MSYS_NO_PATHCONV=1` trước `git show`; khi đã đặt thì `git -C /d/...` hỏng, dùng `D:/...`.
- Codex báo "exited 0" chưa chắc đã dừng ghi tệp; kiểm `tasklist`.
- Thư mục rác `C:/Users/Asus/AppData/Local/Temp/claude/s/088872007389/scratchpad/be-s3` (bản chụp S3) đã gỡ khỏi git nhưng còn trên đĩa. `node_modules` trong đó có thể là junction: **không** xóa đệ quy khi chưa kiểm.
- Giữ `Code/be-ai-fix-g2-audit` và `Code/ai-fix-g2-audit`: công cụ và bộ dữ liệu của Gói 4.

## 8. Tin gửi Neon (nguyên văn đã soạn)

> **Neon: tiếp tục làn S Đợt 4 (SPEC-S 2.0.10) và làm thêm PR `mysql2`**
>
> **Việc 1: PR `mysql2`, làm trước.** Đọc `D:/FPT/FALL2026/.dev/docs/deps-mysql2-2026-12-22/PROMPT-NEON.md` và làm đúng theo đó, trong worktree riêng `D:/FPT/FALL2026/Code/be-deps-mysql2`. Không chuyển nhánh và không `git stash` ở thư mục đang mở `feat/d4-doi-goi`. CI xanh thì báo Owner để mở PR và merge.
>
> **Việc 2: hoàn tất S3, làm song song trong lúc chờ merge.**
> 1. Chạy `git fetch origin`, rồi đọc bản SPEC mới bằng `git show origin/dev:docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC-S-2.0.md` (2.0.10).
> 2. GAP-1: Owner chọn **phương án A**. Giữ nguyên `judgeGh4`. VD-40(a) kỳ vọng HTTP **409 `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`**, đồng thời gọi thẳng `PlanSwitchFactsService.otherPlanFacts` và kiểm `invalidSource = NOT_GRANTED`. VD-40(b) giữ 422 `NOT_HELD`.
> 3. Mỗi VD một `it` riêng. Tách định nghĩa thuần sang `pending-in-place-switch.ts` như §11 của SPEC.
> 4. Trước khi commit S3, sửa hai lỗi `tsc` TS2554 ở `plan-switch-in-place-reads.integration-spec.ts:269,280`, sửa lỗi ESLint, sinh lại `openapi.json` và `module-graph.md`.
>
> **Việc 3: sau khi Owner merge PR `mysql2` vào `dev`.** Chạy `git merge origin/dev` **đúng một lần** vào `feat/d4-doi-goi`, `pnpm install --frozen-lockfile`, push, chạy CI mốc 2. Xanh thì làm S4, CI mốc cuối, nightly và đủ 16 MUT theo prompt làn S.
>
> Báo cáo cuối: SHA 40 ký tự, run ID CI và nightly, bảng MUT, bảng GAP, phần chưa kiểm. Không mở PR, không merge.
