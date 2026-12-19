# HANDOFF 13 — chat điều phối 18–19/12/2026 (lượt 5) → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D18-AB` → `D18-AN`.
> 3. Đợt 3b: `../../packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md` mục "Sửa 0.9", "Sửa 1.0"; `PROMPT-BAO.md`, `PROMPT-NEON-T5.md`; `egm/READINESS-3B-SPLIT-CODEX-2026-12-18.md`.
> 4. Gói sửa AI: `../../packages/ai-fix-2026-12-18/` — `review/REVIEW-AI-FIX-G1-*.md`, `PROMPT-G2-NEON.md`, `review/READINESS-G2-PROMPT-CODEX-2026-12-18.md`; bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (hash `c3425ae4…`, không xóa, không cho coder xem).
> 5. Đợt 4: `../../packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md` (1.4, §22–§23), `PLAN.md` ("Sửa 1.3", "Sửa 1.4"), `PROMPT-BAO.md`, `PROMPT-NEON.md`, `egm/25`–`27`.
> 6. `RUNBOOK-DEPLOY-DOT3.md` (cùng thư mục), `../../backlog/BACKLOG.md`.
> 7. Memory `MEMORY.md`.
>
> Handoff trước: `HANDOFF-CHAT-12.md`.

## 1. Luật làm việc mới (đã ghi vào `AGENTS.md` / `CLAUDE.md`)

- **Tài liệu (Docs nghiệp vụ, sơ đồ, backlog, runbook, tài liệu API):** Sonnet **hoặc Codex** (`codex:codex-rescue` ghi tệp, `gpt-6.2-sol`) làm ⟹ chat chính (Opus) review + verify ⟹ phản biện chéo Codex `gpt-6.2-sol` high hoặc `gpt-6.3-astra` (tài liệu lớn / nhạy cảm), điều phối tự chọn (Owner 18/12).
- Owner muốn **Codex làm hết đồng bộ Docs kể cả sơ đồ** để đỡ token Claude; chat chính chỉ review trọng điểm và xem PNG sơ đồ.
- Bài học: Codex có thể **hết credit** hoặc bị `Access denied` khi hai tác vụ ghi cùng repo ⟹ mỗi lúc một tác vụ ghi trong một repo; báo Owner ngay khi hết credit.
- Codex readiness bắt được lỗi review chính bỏ sót nhiều lần (VD-16 treo, vai VD-32 ngược, quỹ dự phòng chung…) ⟹ luôn chạy readiness cho prompt / phần sửa lớn trước khi giao; dừng vòng lặp sau 3 lượt, lượt cuối chạy trên SHA giao.

## 2. Trạng thái (19/12/2026)

| Hạng mục         | Trạng thái                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `origin/dev`     | `b3879371e` (#268). Đợt 3 xong (A-cat #258/#259, A-req #261/#262, B #265/#266). AI-fix Gói 1 BE #267 (`bbc6bf03b`, CI `dev` xanh). `main` vẫn `7198f8f7c` (chưa release Đợt 1c/2/3/AI-fix) |
| AI-module        | `main` `def97c2` (#10, Gói 1 A1–A2), **chưa deploy** app chính `saas-sentry-ai` (`D17-E`)                                                                                                  |
| Đợt 3b           | **Bảo đang code P1 (T1+T2)** từ `<SHA_P1>` = `b3879371e85790173b6ac4513e4a11a4973b2c3f`, `N` = 509, được chạy integration cục bộ (`D18-AG`). Chưa push nhánh khi viết handoff              |
| Gói sửa AI Gói 2 | **Neon đang làm** theo `PROMPT-G2-NEON.md` (C1, C2, C6, C3, chấm thử, C4 nếu cần, C7). Nhánh `fix/ai-fix-n1-test` (C7) đã có trên remote                                                   |
| Đợt 4            | SPEC/PLAN **1.4** + 2 prompt sẵn (trên nhánh tài liệu của chat này). Chưa giao. Còn lượt readiness xác nhận cuối trên SHA giao                                                             |
| Đồng bộ Docs     | Đợt 1 (sổ QĐ `QĐ-138` → `145`) và đợt 2 (BRD 4.23, Định nghĩa phạm vi 2.18) — xem §4                                                                                                       |
| Backlog          | Rà lại 18/12: 114 dòng mở (đóng 8 có bằng chứng, thêm 111–123)                                                                                                                             |

## 3. Việc của chat sau (theo thứ tự)

1. **Đợt 3b P1** (Bảo báo xong): review chuẩn đầy đủ (checklist 16 dòng, migration M1 `20261231010400`, M2 `20261231010500` so trên Postgres cục bộ, ≥ 5 đột biến, **Opus đối kháng** `D18-F`) ⟹ squash merge ⟹ PR `merged-migrations.txt` M1/M2 ⟹ gửi **cùng `<SHA_P2>`** cho P2: Bảo T3, T4, T6 (`PROMPT-BAO.md` phần P2) và Neon T5 (`PROMPT-NEON-T5.md`; T5 không phụ thuộc T4 — PLAN "Sửa 1.0" §1; Neon chèn T5 vào lúc chờ, Gói 2 vẫn ưu tiên). Sau khi tích hợp hai nhánh P2: điều phối sinh lại `openapi.json` / tài liệu sinh, `pnpm arch:docs:check`, CI.
2. **Gói 2 AI-fix** (Neon báo): review C1 (`tune/` khác họ mẫu `holdout/`), C2 runner/scorer (hợp đồng env/JSONL/exit code trong prompt), C6, C3, C7 (VD-24f, MUT-27 — merge vào `dev`) ⟹ khóa **bốn SHA** ⟹ **điều phối tự chạy 3 lượt chấm C5 trên `holdout/`** (app `saas-sentry-ai-dev`: deploy ⟹ `/healthz` ⟹ warmup ⟹ chạy ⟹ chấm ⟹ `modal app stop`) ⟹ báo Owner kết quả cổng; Owner deploy app chính **27/12** nếu đạt (Trần trượt ⟹ giữ `CEILING_AI_TRUSTED = OFF`, `D18-U`). Phân tích chấm theo `D18-AH`.
3. **Đợt 4** (`D18-AI`): làn T giao Bảo khi 3b tích hợp đủ; làn S giao Neon sau khi T merge và Neon xong phần code Gói 2. Trước mỗi làn: **một lượt readiness Codex trên đúng SHA giao**, điền `<SHA_T>`/`<SHA_S>`, `<N_OPENAPI>`, `<MIGRATION_D4>` (sau M2 của 3b). Owner đã chốt `D18-AJ` (E3 cho cấp quyền theo vai), `D18-AK` (cờ máy trên `N` chờ ⟹ 409), `D18-AL` (integration cục bộ).
4. **`OFFB-REVOKE-LASTDAY`** (`D18-AN`, backlog 123, mức cao): viết SPEC nhỏ có VD + MUT (quyền / thu hồi) cho IT mở và hoàn tất thu hồi nghỉ việc ngay trong ngày cuối; giao coder rảnh sau 3b.
5. **Đồng bộ Docs** đợt 3 → 6 (US/AC ⟹ `mainflows.md` + `Quy trình và chính sách theo main flow.md` ⟹ sơ đồ MF-1…MF-5, SBF-03, SBF-15, SM-01/02/05/06/07 ⟹ ERD/use case), mỗi đợt Codex làm ⟹ Opus review ⟹ astra/sol phản biện ⟹ commit Docs `main` (Owner push). Không ghi R8 (3b) và đổi gói tại chỗ (Đợt 4) tới khi merge.
6. Kiểm VPS **22/12** (chỉ đọc); release `main` + deploy theo `RUNBOOK-DEPLOY-DOT3.md` (dọn DB trước vì migration A-req/A-cat dừng trên dữ liệu cũ) — Owner chạy; tài liệu API cho FE sau 3b; backlog nhỏ gom thành gói khi có coder rảnh.

## 4. Đồng bộ Docs — tình trạng chi tiết

- **Xong đợt 1–2**, commit Docs `main` `378e8d84` (**Owner push**): sổ QĐ `QĐ-138` → `QĐ-145` (Sonnet viết, Codex `gpt-6.3-astra` phản biện 30 điểm, Codex `gpt-6.2-sol` sửa 30/30); BRD 4.23 và Định nghĩa phạm vi 2.18 (Codex viết, astra phản biện 27 điểm, Codex sửa 27/27). Báo cáo: `docs-sync/` cùng thư mục (`00-GAP-LIST.md`, `01-…`, `02-…`).
- **Chưa làm lượt phản biện lặp lại** sau khi sửa (dừng theo luật 3 vòng; các lượt sửa chỉ áp đúng điểm đã nêu). Chat sau có thể cho một lượt astra soát nhanh trước khi sang đợt 3.
- **Còn lại đợt 3 → 6** (xem §3 mục 5) + tồn cũ: SBF-19 ảnh, MF-1 nhãn, use case `QĐ-137a`, BACKLOG 94 `DOCS-SYNC-0612`. Quyền theo vai (3b) và đổi gói tại chỗ (Đợt 4) chỉ ghi khi merge. `QĐ-138a` ghi chênh lệch code chờ `D18-AN` — sửa Docs khi code `OFFB-REVOKE-LASTDAY` merge.
- Codex sandbox đôi khi không ghi được vào `Docs` / `.dev` (lần 1 báo `Access denied`, lần 2 ghi được) ⟹ brief luôn cho đường dự phòng `C:/Users/Asus/AppData/Local/Temp/<tên>.patched.md` rồi điều phối chép vào.

## 5. Đã trả lời Owner (để không hỏi lại)

- Làn B GAP-12, GAP-13 chấp nhận (`D18-AC`, `D18-AD`); Bảo merge `dev` vào nhánh (`D18-AE`); không chéo khác hãng Gói 1 (`D18-AF`); phủ định AI giữ dấu (`D18-AB`); chấm Phân tích qua provider + `postCheck` (`D18-AH`).
- Integration cục bộ: 3b (`D18-AG`) và Đợt 4 (`D18-AL`).
- Thứ tự: Đợt 4 song song AI-fix sau 3b, phương án (a) (`D18-AI`).
- Đợt 4: `D18-AJ`, `D18-AK`. Docs: M1–M10 theo khuyến nghị (`D18-AM`). Nghỉ việc ngày cuối: phương án A (`D18-AN`).

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 18–19/12 lượt 5. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md` (EGM 7 vòng; Codex `gpt-6.2-sol` high, `gpt-6.3-astra` cho tài liệu/review nặng; review code chuẩn đầy đủ §4 + checklist 16 dòng + Opus đối kháng `D18-F` + so migration trên Postgres cục bộ; prompt giao code chép khối GAP; tài liệu do Codex/Sonnet làm, Opus review, Codex phản biện).
> Đọc trước BE `docs/reviews/coordinator/2026-12-18/HANDOFF-CHAT-13.md` và các tệp nó liệt kê (nếu PR tài liệu chưa merge, đọc trên nhánh `docs/coordinator-2026-12-18d`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: `origin/dev`, CI `dev`, PR mở, nhánh `feat/d3b-role-right` (Bảo P1), nhánh Neon `test/ai-fix-audit-1218` (BE + AI-module) và `fix/ai-fix-n1-test`, `D:/FPT/FALL2026/NOTE MD/logs.txt`, `git -C D:/FPT/FALL2026/Docs status`. Bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (không xóa, không cho coder xem).
> Vai trò: SPEC/PLAN/PROMPT, review code chuẩn đầy đủ, merge khi đạt (squash, rồi PR `merged-migrations.txt`), tự chạy 3 lượt chấm AI, điều phối đồng bộ Docs. Không code; không tự quyết — verify rồi hỏi Owner với phương án + khuyến nghị; không lộ IP/khóa VPS hay token Modal.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự.
