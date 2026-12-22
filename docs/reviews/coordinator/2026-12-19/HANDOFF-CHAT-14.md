# HANDOFF 14 — chat điều phối 19/12/2026 → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D19-1` → `D19-8`.
> 3. Tiến độ 9 đợt: `../../backlog/TONG-HOP-VIEC.md` khối "Trạng thái 19/12/2026".
> 4. Đợt 3b: `../../packages/d3b-quyen-theo-vai-2026-12-16/` — `SPEC.md` (0.9, §16 + §16.9), `PLAN.md` ("Sửa 1.0", "Sửa 1.1"), `PROMPT-BAO.md` (P2), `PROMPT-NEON-T5.md`, `review/REVIEW-D3B-P1-*.md`, `egm/17`, `egm/18`.
> 5. Gói sửa AI: `../../packages/ai-fix-2026-12-18/` — `SPEC.md` (0.5, §13, §13.11, §13.12), `PROMPT-G3-NEON.md`, `review/READINESS-G3*.md`, `review/REVIEW-AI-FIX-G2-C7-2026-12-19.md`; chẩn đoán `DIAG-G3.md` + `PROGRESS-AI-FIX-G2.md` trên nhánh BE `tests/ai-fix-audit-1218`. Bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (hash `c3425ae4…`, không xóa, không cho coder xem; điều phối đã rà: không có ca câu hỏi nào nhãn khác `SILENT`).
> 6. Đồng bộ Docs: `docs-sync/` cùng thư mục (03 → 07).
> 7. Memory `MEMORY.md`.
>
> Handoff trước: `../2026-12-18/HANDOFF-CHAT-13.md`.

## 1. Luật / bài học mới

- Không có luật làm việc mới trong chat này. Bài học:
  - **Bảo (AI của Bảo) hai lần không chạy nightly và MUT** (coi bước mutation của nightly là "vô hiệu hóa kiểm soát truy cập") và không commit PROGRESS ⟹ điều phối tự dispatch nightly + chạy MUT trên Postgres cục bộ; prompt P2 đã ghi rõ bắt buộc.
  - **Codex hết credit / tài khoản sandbox `CodexSandboxOffline` bị khóa** (lỗi 1909, khóa 10 phút sau 10 lần lỗi) ⟹ mỗi lượt Codex chỉ gọi một lần, lỗi 1909 thì dừng ngay; chạy Codex tuần tự, không song song. Sandbox thường không ghi được vào `Docs` ⟹ Codex ghi bản sửa ra `C:/Users/Asus/AppData/Local/Temp/<thư mục>`, điều phối so diff rồi chép vào.
  - Readiness Codex 3 lượt cho SPEC Gói 3 bắt được lỗi tiền thật (cắt ngoặc làm `(USD)` thành `VERIFIED`; dừng cửa sổ ở xuống dòng làm số bị ngắt dòng thành `VERIFIED`) ⟹ luôn chạy đủ readiness cho phần sửa chạm tiền.

## 2. Trạng thái (19/12/2026, cuối chat)

| Hạng mục              | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`          | `61860dbd3` (#272). Đã merge trong chat: #270 (AI-fix C7, test), #271 (3b P1, SPEC 0.9), #272 (sổ M1/M2). `main` vẫn `7198f8f7c`                                                                                                                                                                                                                                                                                       |
| 3b P1                 | **Xong** (review 2 lượt, Opus đối kháng, nightly + 12 đột biến cục bộ). Không release `dev` → `main` tới khi P2 merge (carry chưa chép cờ — T4)                                                                                                                                                                                                                                                                        |
| 3b P2                 | **Đang code** từ `<SHA_P2>` = `61860dbd39326eebcc0f1d7b1b51981bc4c96729`: Bảo T3/T4/T6 (`feat/d3b-role-right-2`), Neon chat 2 T5 (`feat/d3b-cost`). Sau khi merge nhánh thứ hai: điều phối sinh lại `openapi.json` + tài liệu sinh, `pnpm arch:docs:check`, CI trên SHA tích hợp                                                                                                                                       |
| Gói sửa AI            | Gói 2 xong (C7 merged; tooling BE `tests/ai-fix-audit-1218` `014cf418a`). Chẩn đoán G3 xong. **Gói 3 đang code** (Neon chat 1, `PROMPT-G3-NEON.md` @ `19d976094`): BE + AI nhánh `fix/ai-fix-g3`; cổng `tune/` 3 lượt theo §13.11 mục 4 ⟹ bàn giao bốn SHA ⟹ điều phối review (Opus đối kháng — chạm tiền hóa đơn) ⟹ merge ⟹ **tự chấm 3 lượt giữ kín** ⟹ Owner deploy 27/12. Owner muốn cả ba tính năng đạt (`D19-4`) |
| Đợt 4                 | SPEC/PLAN 1.4 + 2 prompt sẵn; làn T giao Bảo khi 3b tích hợp xong (readiness trên SHA giao trước)                                                                                                                                                                                                                                                                                                                      |
| `OFFB-REVOKE-LASTDAY` | Chưa viết SPEC (backlog 123, `D18-AN`)                                                                                                                                                                                                                                                                                                                                                                                 |
| Docs                  | Owner push: `7eee4931` (US v0.22), `a8ee212d` (mainflows + Quy trình 1.16, `D19-7`). **Đợt 5 sơ đồ** đã commit `127b2a50` (**Owner push**) sau phản biện astra + sửa; lượt astra xác nhận sau sửa **chưa chạy** (Codex hết credit lần 2)                                                                                                                                                                               |
| Dọn dẹp               | Đã xóa worktree merged (`be-ai-fix-g2-c7`, `be-ai-fix-1218`, `ai-fix-1218`), `Code/_docs-1218`, `Code/audit-tools`, `Code/images`, `Code/local-infra` (`D19-8`). Giữ: `ai-fix-g2-audit`, `ai-fix-g2-c4`, `be-ai-fix-g2-audit` (Neon dùng)                                                                                                                                                                              |

## 3. Việc của chat sau (theo thứ tự)

1. **Docs đợt 5** (đã commit `127b2a50`): khi Codex có credit, cho **một lượt astra xác nhận** bản sửa theo `docs-sync/07-…` (chỉ đọc); còn Required ⟹ Codex sửa ⟹ commit. Điều phối đã tự kiểm: `flowkit check` 31/31, `smgen check` 7 SM 0 lỗi, liên kết 591/0, `check-refs` 1272/0, `build_us` khớp, xem PNG MF-3.
2. **Review Neon Gói 3** khi báo: chuẩn đầy đủ (checklist 16 dòng, ≥ 5 đột biến, Opus đối kháng `D18-F`), kiểm bảng cổng `tune/` 3 lượt và bốn SHA ⟹ merge BE + AI ⟹ chấm 3 lượt giữ kín (app `saas-sentry-ai-dev`, lệnh PowerShell trong PROGRESS G2/G3) ⟹ báo Owner cổng từng tính năng; tính năng trượt ⟹ công tắc dự phòng PLAN §1.
3. **Review 3b P2** (Bảo, Neon T5) khi báo ⟹ merge từng nhánh ⟹ bước tích hợp (openapi, tài liệu sinh, CI) ⟹ Docs ghi R8 (Codex làm, astra phản biện).
4. **Đợt 4**: readiness trên SHA giao ⟹ làn T (Bảo), làn S (Neon sau Gói 3).
5. **`OFFB-REVOKE-LASTDAY`**: SPEC nhỏ có VD + MUT ⟹ readiness ⟹ coder rảnh.
6. **Docs đợt 6**: ERD + use case, tồn cũ (SBF-19 ảnh, MF-1 nhãn, use case `QĐ-137a`, BACKLOG 94).
7. Tiến độ 9 đợt còn Đ5 (Tool ⟹ BE), Đ6 phần còn lại, Đ7 (seed + Test Report), Đ9 (`D12-42`), R, Prompt 4+6 — Owner sẽ tự tính lại ưu tiên; chat sau đề xuất lịch theo ngày khi Owner hỏi.
8. Kiểm VPS 22/12 (chỉ đọc); release `main` + deploy theo `../2026-12-18/RUNBOOK-DEPLOY-DOT3.md` **sau khi 3b P2 merge** (Owner chạy).

## 4. Đồng bộ Docs — chi tiết

- Đợt 3 (US v0.22): Codex viết ⟹ astra 27 Required ⟹ Codex sửa 32/34 (R8, Đợt 4 để sau) ⟹ commit `7eee4931`.
- Đợt 4 (mainflows, Quy trình 1.16): Codex ⟹ astra 15 Required ⟹ Codex sửa 25/25 ⟹ điều phối chép từ Temp + `D19-7` ⟹ commit `a8ee212d`.
- Đợt 5 (sơ đồ MF-1…5 + L0, SBF-03/03a/04/04a/11/15/17/18/19/20, SM-01/02/05/06/07, 14 tham chiếu US): Codex (sau một đoạn Sonnet làm dở rồi dừng do Owner chờ Codex) ⟹ kiểm lệnh đạt (31 spec, 7 SM, 0 tham chiếu lỗi) ⟹ astra `07-…` ~30 Required (UML merge/final, luật cũ trong `manifest.json`, SM-01/03/04/06/07) ⟹ Codex sửa (ghi ra Temp `docs-wave5c`, hết credit lúc viết báo cáo cuối — danh sách tệp `tep-ban-giao.txt`, kiểm `kiem-tra.txt`) ⟹ điều phối chép 89 tệp, tự kiểm đủ lệnh ⟹ commit `127b2a50`.
- Chưa ghi: R8 (3b), đổi gói tại chỗ (Đợt 4), `OFFB-REVOKE-LASTDAY` — ghi khi code merge.

## 5. Đã trả lời Owner (không hỏi lại)

- `D19-1`, `D19-2`, `D19-3` (3b P1 sửa theo khuyến nghị), `D19-4` (Gói 3: cả ba tính năng đạt cổng, Modal thoải mái, giữ 27/12), `D19-5` (tên nhánh tooling), `D19-6` (không chéo khác hãng cho 3b P1), `D19-7` (mật khẩu hộp thư K1 ngày cuối sau khi khóa tài khoản), `D19-8` (xóa thư mục lạ).
- Neon chạy 2 chat song song (Gói 3 AI ∥ 3b T5); Bảo làm P2-Bảo. Mỗi chat worktree + Postgres test riêng.
- Đợt 9 = phần còn lại của sổ nợ `BACKLOG.md` lập 05/12 (trước Review 3); Đ1–Đ8 xử lý góp ý Review 3 + `bugsBE.txt`. Lượt đồng bộ tài liệu toàn bộ cuối cùng sau Đ9 + R + Prompt 4+6.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 19/12. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md` (EGM 7 vòng; Codex `gpt-6.2-sol` high, `gpt-6.3-astra` cho tài liệu/review nặng — mỗi lượt Codex gọi một lần, lỗi Windows 1909 thì dừng; review code chuẩn đầy đủ §4 + checklist 16 dòng + Opus đối kháng `D18-F` + so migration trên Postgres cục bộ; prompt giao code chép khối GAP; tài liệu do Codex/Sonnet làm, Opus review, Codex phản biện).
> Đọc trước BE `docs/reviews/coordinator/2026-12-19/HANDOFF-CHAT-14.md` và các tệp nó liệt kê (nếu PR tài liệu chưa merge, đọc trên nhánh `docs/coordinator-2026-12-19`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: `origin/dev`, CI `dev`, PR mở, nhánh `feat/d3b-role-right-2` (Bảo), `feat/d3b-cost` (Neon T5), `fix/ai-fix-g3` (BE + AI-module, Neon Gói 3), `tests/ai-fix-audit-1218`, `D:/FPT/FALL2026/NOTE MD/logs.txt`, `git -C D:/FPT/FALL2026/Docs status`. Bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (không xóa, không cho coder xem).
> Vai trò: SPEC/PLAN/PROMPT, review code chuẩn đầy đủ, merge khi đạt (squash, rồi PR `merged-migrations.txt` nếu có migration), tự chạy 3 lượt chấm AI giữ kín, điều phối đồng bộ Docs. Không code; không tự quyết — verify rồi hỏi Owner với phương án + khuyến nghị; không lộ IP/khóa VPS hay token Modal.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự.
