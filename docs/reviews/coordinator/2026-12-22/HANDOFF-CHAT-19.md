# HANDOFF 19 — chat điều phối 22/12/2026 (00:00–06:00, có chạy qua đêm) → chat 20

> Đọc kèm: `HANDOFF-CHAT-18.md` (cùng thư mục), `../2026-12-13/DECISIONS.md` dòng `D21-5` → `D22-10`, memory `MEMORY.md`. Bài học §2 của `HANDOFF-CHAT-18.md` và `../2026-12-21b/HANDOFF-CHAT-17.md` vẫn đúng.

## 1. Trạng thái (06:00 22/12/2026, kiểm bằng git/gh)

| Hạng mục | Trạng thái |
| --- | --- |
| `origin/dev` | `ba9b0165d` (#288 HANDOFF-18). Không PR BE nào mở. |
| Nhánh tài liệu chat này | **`docs/coordinator-2026-12-22b`** — 16 commit cục bộ trên `origin/dev`, worktree `C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs`. **Chưa push, chưa PR** (chat 20: push + mở PR tài liệu để Owner merge; worktree ở thư mục tạm — push sớm kẻo mất). |
| Đợt 4 làn S | Owner đã giao Neon `PROMPT-NEON-S-2.0.md` (SPEC-S 2.0.9). Neon code trên `feat/d4-doi-goi` (thư mục BE chính, đang 51+ tệp sửa; remote `3c6e08481`). **Chờ Owner báo xong mới review** (16 dòng, ≥ 5 đột biến, Postgres 17, CI + nightly đúng SHA). Xong + merge ⟹ hết code Đợt 4. |
| Dòng 16 checklist #286, #287 | **Xong**: patch-id squash trên `dev` = patch nhánh (#286 `b705aea13` ↔ `1fc5120b2`; sau SHA đã review chỉ thêm `PROGRESS-SEAT-ADMIN.md`; #287 `39410673f` ↔ `b5248e2b6`). |
| Backlog | Đóng 138, 139, 140 (phần test); phần dọn code còn lại của 140 tách thành **dòng 146** `D4-T-TEXT-LEFTOVER`. Còn mở mới: 142–146. |
| AI-SERVICE | **PR #12** `chore/agent-files` (AGENTS.md, CLAUDE.md, `.claude/` hook chặn sửa tay secret/lockfile/venv, thu hẹp allowlist `git diff/log`, bỏ 6 tệp `.pytest_temp` lỡ commit, `.gitignore`). Thư mục `Code/AI-module-SEP` giờ ở nhánh `chore/agent-files` (từ `main` `4f59ce8`). **Owner merge.** |
| Dọn worktree | Đã gỡ: `be-ai-fix-g3`, `be-d3b-cost`, `be-d4-chu` (bỏ 1 đột biến sót), `be-fix-test-dates-dec`, `ai-fix-g3`, worktree tạm các phiên trước. **Giữ** `Code/be-ai-fix-g2-audit` (tooling G4) và `Code/ai-fix-g2-audit` (bộ `tune/` AI). |
| Docs | `main` khớp origin nhưng **có ~52 mục sửa chưa commit** (đồng bộ seat admin `QĐ-147b`, §3 việc 3). **Lúc bàn giao, Codex (`gpt-6.2-sol`, ghi tệp, tiến trình PID 33476) có thể vẫn đang sửa** — kiểm `tasklist /FI "PID eq 33476"` trước khi đụng Docs. |

## 2. Quyết định Owner trong chat (sổ `../2026-12-13/DECISIONS.md`)

| D | Nội dung ngắn |
| --- | --- |
| `D22-5` | Tài khoản khẩn cấp chọn dòng hết seat ⟹ 409 |
| `D22-6` | Người giữ tài khoản khẩn cấp rời ⟹ giữ khoảng + cảnh báo |
| `D22-7` | `PUT …/workspace-profile` không nhận dòng ⟹ `LINE_NOT_CHOSEN` |
| `D22-8` | Gói tài khoản khẩn cấp: **Bảo** code **sau khi làn S merge**; Gói 4 G4-T + G4-DIAG giao **Bảo** |
| `D22-9` | Kỳ kế thiếu seat cho (quyền + khoảng) ⟹ chặn ghi gia hạn (`EXCESS_NOT_REVOKED`) |
| `D22-10` | **Luật model mới:** EGM chỉ Codex — 3 vòng chính gộp **một** lượt `gpt-6.3-astra` high; 4 vòng nhẹ gộp **một** lượt `gpt-6.2-sol` high; readiness xác nhận `gpt-6.2-sol` high, **tối đa 3 lượt** rồi báo Owner. Tài liệu: `gpt-6.2-sol` ghi tệp, điều phối review, tài liệu lớn thêm astra high. Đã ghi `AGENTS.md` §4, `CLAUDE.md`, memory |

## 3. Gói đang dở và việc của chat 20 (theo thứ tự)

1. **Push nhánh `docs/coordinator-2026-12-22b` + mở PR tài liệu** (sau khi thêm handoff này). Owner merge.
2. **Review làn S khi Owner báo Neon xong** (AGENTS.md §4 bước 6e).
3. **Docs seat admin (`QĐ-147b`)** — đồng bộ theo `packages/seat-admin-2026-12-21/review/DOCS-SYNC-CROSS-ASTRA-2026-12-22.md` (astra: ĐẠT SAU KHI SỬA, 7 Required):
   - lượt Sonnet đầu (38 tệp) + Codex sửa 7 Required (đang chạy lúc bàn giao, đã bị Windows chặn ghi `Decisions/project-decisions.md` một lúc);
   - điều phối đã tự sửa tay: `QĐ-130d` thêm ngoại lệ `QĐ-147b`, bảng tra nhóm `QĐ-130` → `QĐ-147b`, câu seed dự kiến (trưởng phòng IT + 2 Request admin) ở `QĐ-147a` và dòng lịch sử, nhãn nút `d_res` SBF-08 ("Matched to a Seat or Exempt Admin?" — **guard giữ `matched`** vì khóa hành vi), hai câu MF-5;
   - **khi Codex dừng:** đọc báo cáo cuối Codex (`C:/Users/Asus/AppData/Local/Temp/claude/cb9d99d994b36370/f889d108-8b17-45a6-9c7f-463869d33616/tasks/ba4c0vzh8.output`, bỏ dòng `[codex]`) và lưu nguyên văn vào `packages/seat-admin-2026-12-21/review/`; rà toàn bộ `git diff`; chạy lại `build_us.py --check`, `uc_build.py --check`, `uc_check.py --skip-external`, `flowkit.py check "specs/*.json"`, `build_index.py --check` — lúc bàn giao **`uc_build` parity FAIL, `uc_check` 1 fail, flowkit 3 fail** (nghi do chạy chồng lúc Codex ghi; sinh lại bằng `uc_build.py`, `flowkit.py build … --png`, rồi kiểm lại); mở PNG SBF-08, MF-5 xem;
   - xanh hết ⟹ commit Docs `main` (không push, Owner push). Sau đó đóng backlog 129 (BE).
4. **Tài khoản khẩn cấp** — `packages/emergency-seat-2026-12-21/SPEC.md` **0.5**. EGM: `egm/02`–`05` (Sonnet trên 0.2), `egm/06` (Codex 3 vai trên 0.3), `egm/07` (readiness trên 0.4: CHƯA SẴN SÀNG, đã sửa ở 0.5). **Còn 1 lượt readiness xác nhận** (`gpt-6.2-sol` high) — lượt thứ 3 của gói, lượt cuối theo `D22-10`. Đạt ⟹ viết prompt cho Bảo (khối luật cứng GAP), giao **sau khi làn S merge**, rebase + kiểm lại trigger / carry trên `dev` mới. Chưa đạt ⟹ báo Owner.
5. **Gói 4 AI** — `packages/ai-fix-2026-12-18/SPEC-G4.md` **0.2.3** + `PROMPT-G4-T-BAO.md` (soạn sẵn). Readiness đã 3 lượt (`egm/16`, `17`, `18` — đều CHƯA SẴN SÀNG; 0.2.3 sửa đủ điểm của `egm/18`). **Đang chờ Owner trả lời: có chạy lượt 4 không.** Đồng ý + đạt ⟹ giao G4-T cho Bảo; song song điều phối làm G4-T2 (chép `tune-2/`, `case-map.json` có `imageOnlyFields`, `analysis-facts.json` tối thiểu, `EXTRA-MANIFEST.sha256`) và G4-H (bộ giữ kín mới qua Codex + reviewer nhãn độc lập). Bảo chưa có việc nào khác.
6. **Đợt 5A** — `packages/d5-tool-2026-12-21/SPEC-5A.md` **0.1** (làn T Tool-SEP + làn B BE, 25 VD, 16 MUT, theo `D21-9`). **Chờ Owner chốt 6 câu §9** (Q6 gửi status/quota, Q7 ngày nguồn lỗi một phần, Q8 log mất khi offline, Q10b gỡ cài đặt thường, Q11 tự cài hook/OTel, Q12 `REVOKED` tạm) và chọn coder. Sau đó EGM theo `D22-10`. 5B chỉ nghiên cứu.
7. Còn từ chat 18: FE chọn thuê bao khi cấp (`D21-8`); release `main` + deploy T5 trước 01/01/2027 (chưa release khi `fix/d3b-role-right-end`, `fix/d3b-cost-tests` đã merge — kiểm lại trạng thái); Đợt 6–9 chưa mở.

## 4. Chờ Owner

- Merge PR tài liệu chat này (sau khi chat 20 push) và **AI-SERVICE PR #12**.
- Báo Neon xong làn S.
- Trả lời: readiness lượt 4 SPEC-G4 0.2.3? 6 câu SPEC-5A §9? Coder Đợt 5A?
- Push Docs sau khi chat 20 commit đồng bộ seat admin.

## 5. Bài học chat 19

- **Kết quả "exited 0" của Codex nền có thể chỉ là một lần hỏi trạng thái**; tiến trình `codex` vẫn ghi tệp. Trước khi sửa tay cùng thư mục, kiểm `tasklist` còn `codex` không — sửa chồng làm bộ kiểm Docs đỏ.
- SPEC vùng sức chứa / khóa DB: mỗi lượt Codex tìm thêm lịch chạy đồng thời mới (vòng chờ FK `KEY SHARE`, trigger hoãn, thứ tự rút ngắn–chèn). Chốt **một quy tắc khóa chung** (5b `FOR NO KEY UPDATE`) sớm thay vì vá từng luồng.
- Giới hạn 5 giờ của Claude dừng agent bọc nhưng báo cáo Codex vẫn tới — lưu nguyên văn ngay. Lịch đánh thức (`CronCreate`) chỉ sống trong phiên.
- Sonnet làm đồng bộ Docs lượt đầu nhanh nhưng bỏ sót luật ở `QĐ-130d`, FR, UC thứ tự bước, guard sơ đồ — phản biện astra bắt được; theo `D22-10` từ nay dùng `gpt-6.2-sol`.
