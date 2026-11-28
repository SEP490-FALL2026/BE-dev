# Prompt dán sẵn cho Bảo — Đợt 4, gói nối giai đoạn 1: C-NEED → C-SPEND (29/11/2026)

> Dán khối dưới vạch vào **một** phiên Codex. Neon làm C-0 → C-SUBMIT song song trên nhánh khác — không chạm file của nhau ([SPLIT-JOIN.md](SPLIT-JOIN.md)).

---

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code **giai đoạn 1 làn B** của gói nối đợt 4 BE SaaS-Sentry (NestJS 11 + Prisma 7 + PostgreSQL): **C-NEED** (trưởng phòng quyết nhu cầu nhiều mục của
một phiếu, `POST /request-tickets/{id}/need-decisions`) rồi **C-SPEND** (Người duyệt chi quyết nhiều mục một bước của phiếu,
`POST /request-tickets/{id}/spend-decisions`). Repo `D:\FPT\FALL2026\Code\BE-dev-software-license-management` (`<R>`; máy khác thì thay `<R>` và thư mục
worktree bằng đường dẫn trên máy bạn, ví dụ như worktree làn B trước đây). Tuần tự hai gói; chế độ tự quyết, chỉ dừng
ở LUẬT CỨNG / điều kiện dừng.

## 0. Skill Preflight (trước mọi việc, và lại sau mỗi lần compact)

Đọc đủ `SKILL.md`: `superpowers:executing-plans`, `superpowers:test-driven-development`, repo `.claude/skills/be-quick-check/SKILL.md`,
`superpowers:verification-before-completion`. Liệt kê skill đã đọc ở đầu mọi báo cáo.

Đọc trong repo (trên nhánh của bạn): `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md` (_Thứ tự khóa chuẩn_),
`docs/rules/api-contract.md`, `test/README.md`, `src/modules/requests/README.md`. Thư mục việc `docs/reviews/redesign-w4-2026-11-25/`: đọc trọn
**`SPLIT-JOIN.md`** (sở hữu file, D-2, lệch PLAN), **`SPEC.md`** §7.5, §7.6, §8, §11.3 #2 #3, §7.14 (IT), **`PLAN.md`** §4, §5, §7 (C-NEED, C-SPEND),
**`FIX-W4-JOIN.md`** (nợ N-1…N-7 — không làm), và **LUẬT CỨNG 1–22** ở `CODE-PROMPT.md` — áp nguyên văn (thay "orchestrator" bằng "chính bạn").

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R --no-pager log -1 --format=%h origin/feat/redesign-w4        # phải là 3c75d63f hoặc mới hơn có SPLIT-JOIN.md — không ⟹ DỪNG
git -C $R worktree add -b feat/redesign-w4-join-b D:/FPT/FALL2026/Code/w4-join-b origin/feat/redesign-w4
cd D:/FPT/FALL2026/Code/w4-join-b && pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin feat/redesign-w4-join-b
```

Ghi vào `PROGRESS-lane-b.md` mục mới "Gói nối giai đoạn 1" (bảng gói → sha → ca SPEC → lệnh kiểm + số thật → CI). Chỉ ghi file này.

## 2. Hai gói (khuôn PLAN §5, bước 0 → 8)

- **C-NEED** theo PLAN §7 + SPEC §7.5 ca A–H, §7.9 ca C, §11.3 #2. Dùng `NeedDecisionService.decide(…, judged)` (đã có từ B-NEED-R), chấm checklist
  `1.2` **một lần**, mỗi mục một transaction theo `ticket_position`. **Lấy mục qua `RequestReadAccessService.visibleTicket`** (`itemsOf` trong PLAN đã bị xóa).
- **C-SPEND** theo PLAN §7 + SPEC §7.6 ca A–G, §11.3 #3, §7.14 IT (`request-ticket-grant-in-charge`). Dùng `SpendDecisionService.decide(…, judged)` và
  `spendItemOutcome({ context: 'TICKET' })`. **Áp D-2** đúng như SPLIT-JOIN §4; mục hai bước ⟹ `SKIPPED USE_BATCH` **trước** khi gọi `decide`.
- Chưa có `POST /request-tickets` ⟹ integration dựng phiếu bằng `RequestTicketRepo.insert` + `requestRepo.insert` (khuôn N-1 hiện có), fixture đúng QĐ-118
  (SPEC §11.2).
- Registry: chỉ file mảnh `*-w4-c-need.ts`, `*-w4-c-spend.ts` + **một** dòng import/spread ở file gộp. Controller mới đăng ký ở module HTTP như mẫu hiện có.
- Đột biến SPEC/PLAN của gói (bỏ sắp `position` ⟹ ca H đỏ; `RETURN` "mọi mục" ⟹ ca D đỏ): chạy tay, ghi PROGRESS, **bắt buộc** `git restore` rồi chạy lại xanh.

Mỗi commit: bộ kiểm nhanh PLAN §4 + `CI=true pnpm test -- <spec unit của file đã sửa>`; commit theo PLAN §7 (`feat(requests): … (redesign W4 C-NEED)`,
`… (redesign W4 C-SPEND)`).

## 3. Cổng cuối

`pnpm openapi:export && pnpm arch:graph && pnpm arch:routes && pnpm arch:capabilities --module requests`, cập nhật số operation/capability cho nhánh
mình xanh, push, `gh workflow run ci.yml --ref feat/redesign-w4-join-b`, phân loại **từng test** so với nền `46116992628` (637 đỏ / 108 file): 0 đỏ mới, mọi spec
mới của hai gói xanh. Đỏ mới ⟹ sửa (tối đa 2 vòng).

## 4. Dừng

Cần sửa file ngoài cột "Bảo" ở SPLIT-JOIN §3 (kể cả file "chỉ đọc") ⟹ dừng phần đó, ghi _Bàn giao_. SPEC im lặng ở chỗ đổi luật nghiệp vụ ⟹ `D-n` _cần Owner_
trong `PROGRESS-lane-b.md`. Gói hỏng sau 2 vòng ⟹ LUẬT 5.

## 5. Không được làm

Không merge/rebase nhánh khác; không vào `dev`/`main`/`feat/redesign-w4`; không mở PR; không sửa `prisma/**`; không chạy full test/Docker/seed/migration ở máy;
không sửa tay `openapi.json`/`docs/generated/*` (chỉ qua generator); không `git stash`; không co-author; không ghi Owner đã duyệt.

## 6. Báo cáo cuối (≤ 40 dòng)

Skill đã đọc; bảng gói → sha → ca SPEC → lệnh kiểm + số pass/fail thật; run CI (link) + phân loại từng test; D-n; _Bàn giao_; câu "Full test chỉ chạy trên CI
GitHub". Rồi **dừng**, chờ điều phối gộp và review.
