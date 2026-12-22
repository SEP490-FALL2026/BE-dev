# HANDOFF 12 — chat điều phối 18/12/2026 (lượt 4) → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D18-F` → `D18-AA`.
> 3. Đợt 3 làn B: `../../packages/d3-luat-request-2026-12-16/review/REVIEW-B-2026-12-18.md`, `REVIEW-B-ADVERSARIAL-OPUS-2026-12-18.md`, `../PROMPT-B-FIX-BAO.md` (Z1–Z7, Bảo đang sửa).
> 4. Gói sửa AI: `../../packages/ai-fix-2026-12-18/` — `SPEC.md` 0.4, `PLAN.md` 0.4, `PROMPT-G1-NEON.md`, `egm/00-TONG-HOP.md` (+ `01`–`10` nguyên văn).
> 5. Đợt 3b: `../../packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md` mục "Sửa 0.9", `PROMPT-BAO.md`, `PROMPT-NEON-T5.md` (+ `PROMPT-NEON.md` gốc).
> 6. Memory `MEMORY.md`.
>
> Handoff trước: `HANDOFF-CHAT-11.md`.

## 1. Luật làm việc / bài học (lượt này)

- **Owner hay squash merge khi CI của PR còn chạy** (#258, #261) ⟹ sau mỗi merge luôn kiểm CI trên `dev` đúng commit merge và so patch `dev` với patch đã review (`git diff <parent> <merge>` vs patch nhánh, bỏ dòng `index`). Cả hai lần đều trùng và xanh.
- **Bộ giữ kín kiểm định AI do điều phối giữ** (`D18-T`): ở `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (ngoài Git, **không xóa**), hash `MANIFEST-ALL.sha256` = `c3425ae4310300396410f1c9c59abe393673f85dd725d16f75209b56c3fa896b` (49 hóa đơn, 33 Trần, 40 Request; tái tạo bằng `_gen/build_all.py`, README trong thư mục). Neon **không** được xem. Điều phối tự chạy 3 lượt chấm (PLAN C5) bằng runner/scorer Neon viết (C2).
- **Nhãn bộ giữ kín = sự thật nghiệp vụ, giá trị chỉ có khi in trên tài liệu** (SPEC §8.3). Luật BE hạ ca thật về `SILENT` (vd. HO-ARA-37) là chi phí được đo, không che.
- **Opus đối kháng tiếp tục bắt lỗi review chính bỏ sót** (làn B: thiếu `requireVnd`, thiếu audit gắn/gỡ tệp) ⟹ giữ `D18-F`.
- **Đột biến cục bộ trên Postgres** (cổng 55432, `D:/Tool/pgsql/bin`, `initdb` trong scratchpad, role `tester` phải `NOSUPERUSER CREATEDB`) tìm được 2 luật không có test ở làn B và 1 ở A-cat — chạy ≥ 5 đột biến mỗi review như luật.
- **Gỡ worktree có `node_modules` junction**: `cmd /c rmdir <wt>\node_modules` trước `git worktree remove`.

## 2. Trạng thái (18/12/2026, cuối chat)

| Hạng mục     | Trạng thái                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev` | `0bdd1be5f` (#261 A-req). `origin/main` `7198f8f7c` (chưa release Đợt 1c/3). AI-module `main` `587aa12` — app chính `saas-sentry-ai` **chưa deploy** route Trần (`D17-E`)                                                                                                                                                                             |
| PR mở        | **#262** `merged-migrations.txt` M3, M4 (A-req). **#263** tài liệu: review rebase A-req, review làn B + Opus + prompt sửa, PLAN 3b "Sửa 0.9" + 2 prompt, báo cáo lưu trữ (D4 research, 1c cross Codex), `D18-W` → `D18-AA`, handoff này. Chờ Owner merge                                                                                              |
| Đợt 3 A-cat  | **Xong**: #258 + #259 (M1, M2). Review `REVIEW-A-CAT-FIX-2026-12-18.md` (đạt sau Y4)                                                                                                                                                                                                                                                                  |
| Đợt 3 A-req  | **Xong**: #261 (patch trùng bản review), #262 chờ merge. Review `REVIEW-A-REQ-REBASE-2026-12-18.md`                                                                                                                                                                                                                                                   |
| Đợt 3 B      | `feat/d3-b` `79c0df8d1` **chưa đạt** (R-1 tiền: `checkReviewExplanation` thiếu `requireVnd`; R-4 audit gắn/gỡ tệp; R-6 hai luật không test (đột biến M3, M8 sống); R-2, R-3, R-7 test). **Bảo đang sửa** theo `PROMPT-B-FIX-BAO.md` (Z1–Z7). Owner: GAP-2, GAP-4 chấp nhận (`D18-W`, `D18-X`), không chạy chéo khác hãng (`D18-Y`)                    |
| Gói sửa AI   | SPEC/PLAN 0.4 sau EGM 7 vòng + readiness riêng. **2 gói**: Gói 1 (code: AI-module A1–A2, BE B1–B8) — **Owner gửi Neon 18/12**; Gói 2 (dữ liệu + kiểm định: C1–C6; C5 điều phối chạy). Mốc `D18-R`: code 19–22/12, review 22–23, chấm 24–26, deploy app chính 27/12; trượt cổng ⟹ tắt công tắc tính năng (Trần: giữ `CEILING_AI_TRUSTED=OFF`, `D18-U`) |
| Đợt 3b       | Chia (`D18-AA`): **P1 Bảo T1+T2** (bắt đầu khi Đợt 3 merge hết; điều phối gửi SHA bắt đầu + `N` OpenAPI) ⟹ review chuẩn đầy đủ + Opus ⟹ merge + PR M1 `20261231010400`, M2 `20261231010500`; **P2 song song**: Bảo T3, T4, T6 (`feat/d3b-role-right-2`), Neon T5 (`feat/d3b-cost`, chèn lúc chờ review Gói 1)                                         |
| Đợt 4        | SPEC/PLAN 1.2 + 2 prompt sẵn (`D4`); **làm sau khi 3b và gói sửa AI xong** (`D18-V`)                                                                                                                                                                                                                                                                  |

## 3. Việc của chat sau (theo thứ tự)

1. Theo dõi CI `dev` sau #261; merge/nhắc Owner merge #262, #263.
2. **Đợt 3 B:** khi Bảo báo Z1–Z7 xong ⟹ review phần sửa (checklist 16 dòng; đột biến Z1/Z3/Z3b; kiểm lại M3, M8 nay chết) ⟹ squash merge `feat/d3-b` ⟹ PR `merged-migrations.txt` M5 `20261231010200`, M6 `20261231010300`. Đợt 3 xong.
3. **Trước khi gửi bất kỳ prompt 3b nào:** chạy **1 vòng readiness Codex** (`gpt-6.2-sol` high, chỉ đọc) trên PLAN "Sửa 0.9" + `PROMPT-BAO.md` + `PROMPT-NEON-T5.md` (chia làn là nội dung mới, chưa ai review). Điểm đã thấy cần chốt: **VD-24 (a) của T5** có A "thôi vai 20/12, thu hồi hoàn tất 26/12" — nếu fixture phải đi qua job thôi vai `ROLE_ENDED` (T4 của Bảo) thì T5 phụ thuộc T4, không song song được ⟹ hoặc T5 dựng fixture trực tiếp (ghi rõ trong prompt, không dùng job T4), hoặc T5 bắt đầu sau khi P2-Bảo merge T4. Kiểm cả tệp chung (`licensing.module.ts`, `openapi.json`, `licensing-seat-month.types.ts`). Sửa xong mới gửi.
4. **Đợt 3b P1:** gửi Bảo tin giao việc theo `PROMPT-BAO.md` (SHA `origin/dev` sau merge B + M5/M6, số operation `N` của `openapi.json`). Review P1 (migration so DB thật, Opus đối kháng) ⟹ merge ⟹ PR M1, M2 ⟹ gửi P2 cho Bảo và Neon.
5. **Gói sửa AI:** review Gói 1 khi Neon báo (chuẩn đầy đủ + Opus đối kháng — chạm tiền, hợp đồng API); merge AI-module `main` (không deploy) + BE `dev`. Gói 2: kiểm C1 (`tune/` khác họ mẫu với `holdout/`), C2 runner/scorer; **điều phối chạy C5** trên `holdout/` (deploy `saas-sentry-ai-dev` ⟹ `/healthz` ⟹ warmup ⟹ chạy ⟹ chấm ⟹ stop), báo Owner kết quả cổng; Owner deploy app chính 27/12.
6. **Đợt 4** sau khi 3b và gói sửa AI xong.
7. Còn mở: kiểm VPS 22/12; tài liệu API cho FE; Docs còn thiếu (giao Sonnet); backlog 101–110 + mục mới dưới; runbook deploy Đợt 3 (xóa DB rồi migrate + seed, Owner chạy).

**Backlog mới (ghi vào `docs/reviews/backlog/BACKLOG.md` khi tiện):** URL endpoint Modal trong AI-module `eval/reports/2026-12-17-ceiling-v1.md`; M5 làn B thiếu `lock_timeout`; quyền tải tệp của trưởng phòng **sắp** nhận chức (`headedCostCenters`); ràng buộc DB cho `explanation_needs_form_attachment_id`; A-cat M5 (gửi lại đúng tier cũ trên kỳ trộn chưa có test).

## 4. Đã trả lời Owner (để không hỏi lại)

- Sửa AI: E1–E5 theo đề xuất (`D18-O` → `D18-S`); O1–O4 (`D18-K` → `D18-N`); bộ giữ kín do điều phối giữ, Trần dự phòng `CEILING_AI_TRUSTED=OFF` (`D18-T`, `D18-U`); Neon được dùng Codex hỗ trợ.
- Thứ tự: Đợt 3 ⟹ (3b ∥ sửa AI) ⟹ Đợt 4 (`D18-V`); chia 3b (`D18-AA`).
- Làn B: GAP-2, GAP-4 chấp nhận; Bảo sửa; không chạy chéo (`D18-W` → `D18-Y`). Điều phối squash merge A-req (`D18-Z`).

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 18/12 lượt 4. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`: EGM 7 vòng; Codex review dùng `gpt-6.2-sol` effort `high`; review code chuẩn đầy đủ §4 với checklist 16 dòng + Opus đối kháng cho làn lớn / nhạy cảm (`D18-F`) + so migration trên Postgres cục bộ; prompt giao code chép khối GAP (`D16-AC`/`D16-AF`); phân vai `D16-AE`.
> Đọc trước BE `docs/reviews/coordinator/2026-12-18/HANDOFF-CHAT-12.md` và các tệp nó liệt kê (nếu PR #263 chưa merge, đọc trên nhánh `docs/coordinator-2026-12-18b`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: PR mở (#262, #263), `origin/dev`, CI `dev` mới nhất, nhánh `feat/d3-b` (Bảo sửa Z1–Z7), nhánh `fix/ai-fix-1218` (BE + AI-module, Neon Gói 1), `D:/FPT/FALL2026/NOTE MD/logs.txt`. Bộ giữ kín ở `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (không xóa, không cho coder xem).
> Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration), tự chạy 3 lượt chấm kiểm định AI. Không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài liệu (Owner đã cho phép tạo PR tài liệu, Owner duyệt merge); không lộ IP/khóa VPS hay token Modal.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự.
