# HANDOFF 24 — chat điều phối 22/12/2026 (17:14–18:30) → chat 25

> Đủ để bắt đầu. Kiểm lại bằng git/gh trước khi tin.

## 1. Trạng thái

| Hạng mục | Trạng thái lúc bàn giao |
| --- | --- |
| BE `dev` | `657c21167`, CI xanh. #296 (làn S), #297, #298 đã merge; patch làn S trên `dev` trùng bản đã review |
| BE `main` | `fd7666a56`, **Owner đã merge #299 (`dev` → `main`) lúc 17:43**. CI `51037135194` đang chạy, sau đó mới deploy. Chưa ai kiểm deploy |
| PR #301 | Ghi migration làn S vào `merged-migrations.txt`. `quality`, `http-contract` xanh. Chờ Owner merge |
| PR #300 (**nháp, chưa merge**) | Nhánh `docs/coordinator-2026-12-22i`: hai PLAN 1.1, SPEC-5A 0.9.3, prompt Dependabot, tin giao, báo cáo EGM, bàn giao này |
| Neon, Dependabot | Nhánh `fix/deps-dependabot` `73ca376e0`, đủ 5 commit. **Owner chưa báo xong** ⟹ chưa review |
| Bảo, G4-T | Đạt review vòng 2 (`fe5dbf1f8`), `D22-42`. Kế tiếp G4-DIAG |
| Bảo, tài khoản khẩn cấp | **Chờ.** Làn S đã merge; còn PLAN phải đạt EGM |
| Owner, Đợt 5A | Đang duyệt lại thiết kế hai gói. PLAN-5A chưa chạy EGM |

## 2. Owner đã chốt trong chat này

- Giao code chỉ khi PLAN đạt **EGM đủ 7 vai**, từng gói một; Bảo chờ được. Vai chính `gpt-6.3-astra` high, vai nhẹ và lượt xác nhận `gpt-6.2-sol` high (`D22-10`).
- Mọi gói code phải có `PLAN.md`, không chỉ SPEC.
- Gỡ `@huggingface/transformers`, Neon dọn Dependabot ngay.
- `D22-42`: GAP-8 của G4-T giữ mã.
- 5B chưa code. Sau khi 5A xong và kiểm đầu–cuối, Owner quyết lại (`D21-16`).

## 3. Việc của chat 25, theo thứ tự

1. **Hỏi Owner** (hộp chọn) câu C5 + C7 ở `packages/emergency-seat-2026-12-21/egm/16-xu-ly-plan-1.1-cho-ban-1.2.md`, và hỏi đã duyệt xong hai thiết kế chưa, có đổi dòng nào (K1–K10, A1–A12). Không coi im lặng là duyệt.
2. **PLAN khẩn cấp 1.2:** sửa theo tệp `16` (đã có hướng sửa từng điểm). C2 và C5 kéo theo sửa SPEC §8 ⟹ SPEC 0.9.2, mã blob đổi. Chạy lại phép kiểm độ phủ: mọi VD, MUT của SPEC có task nhận.
3. **Đọc xác nhận** PLAN 1.2: một lượt Codex `gpt-6.2-sol` high, chỉ phần sửa. Tối đa 3 lượt rồi báo Owner.
4. Đạt ⟹ cập nhật `TIN-GIAO-5A-VA-KHAN-CAP.md` (số bản, blob, SHA `dev`), bỏ nháp #300, Owner merge, đưa Owner tin mục 3 để gửi Bảo.
5. **PLAN-5A 1.1:** chạy EGM 3 vai chính rồi 4 vai nhẹ. Trước đó thêm trần 400 dòng cho unit spec và `test/support`: `test/support/devices-harness.ts` đang **đúng 400 dòng** mà B0 phải sửa nó. Sửa, xác nhận, rồi Owner bắt đầu code.
6. **Neon báo xong Dependabot** ⟹ review đủ checklist 16 dòng: đối chiếu `packages/deps-dependabot-2026-12-22/PROMPT-NEON.md`, đọc diff lockfile, `pnpm audit`, CI đúng SHA cuối.
7. **Kiểm deploy `main`** `fd7666a56`: CI, job Deploy, `/health`; migration `20261231010600` lên VPS. Hỏi Owner có chạy lại seed không.
8. **G4-DIAG:** dữ liệu ở `D:/FPT/FALL2026/.dev/ai-fix-tune-2/`, chỉ có trên máy Owner, mà Bảo ở máy khác. Hỏi Owner chạy ở đâu.

## 4. Cách chạy EGM bằng Codex

- Agent `codex:codex-rescue`, `model: "sonnet"`, yêu cầu ghi rõ model + effort trong lệnh, chỉ đọc, trả nguyên văn. Agent báo "đang chờ" trước rồi mới gửi báo cáo; Codex chạy nối tiếp, mỗi lượt 8–13 phút.
- Brief 4 lượt đã soạn: `C:/Users/Asus/AppData/Local/Temp/claude/s/281006779211/scratchpad/egm-{em,5a}-{main,light}.md`. Mất thì viết lại: persona ở `C:/Users/Asus/.claude/plugins/cache/egm/egm/0.2.0/agents/*.md`.
- Lấy báo cáo nguyên văn từ `C:/Users/Asus/.claude/plugins/data/codex-openai-codex/state/be-docs-06d2fca10127592b/jobs/<job>.json`, không chép tay từ tin nhắn.
- **Không sửa tệp đang được đọc** trong lúc Codex chạy.

## 5. Bẫy

- Codex vẫn sót: vòng capability `workspace` ↔ `subscription-line` do điều phối tự tìm bằng `scripts/arch/capability-graph.cjs`. Chạy script đó khi PLAN thêm import giữa các thư mục của một module.
- Trần gate: 25 tệp mỗi thư mục (tính cả spec), 500 dòng `src`, 400 dòng unit spec và `test/support`, 800 dòng test DB / HTTP, 8 dependency.
- `git show <ref>:.tệp-bắt-đầu-bằng-dấu-chấm` hỏng trong Git Bash; đọc tệp ở worktree.
- Thư mục `.dev/docs/handoff/` còn bản cũ của `TIN-GIAO` và `DOC-DUYET`; bản đúng ở nhánh #300.
- Worktree tài liệu: `C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs`. Worktree review: `…/359516278803/scratchpad/be-lane-s`, `…/g4t`. Thư mục BE chính đang ở `feat/d4-doi-goi`, không đụng.
- Postgres review của chat 24 đã xóa. `slm-test-db` là của Neon.

## 6. Mốc

Demo xong trước 30/12/2026, đủ ba gói (`D22-30`). Deploy T5 trước 01/01/2027. Backlog 141 (ngày cứng trong test) trước 01/01.
