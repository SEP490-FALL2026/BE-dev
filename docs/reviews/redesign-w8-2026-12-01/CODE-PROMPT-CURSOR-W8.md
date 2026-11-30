# Prompt dán sẵn — Cursor, đợt 8, làn AI (AA + AB) + DOC, chạy qua đêm (01/12/2026)

> Dán khối dưới vạch vào **một** phiên Cursor (agent mode). Codex làm làn TEST (sửa fixture/harness test) song song trên nhánh khác —
> **không sửa file của làn đó** (harness chung trong `test/support/**` ngoài các file PLAN giao cho AA/AB, `test/integration/**` ngoài spec của gói bạn, file seed).
> Làn SEED chạy song song trên `feat/w8-seed` (phiên 3) — không sửa file làn đó.

---

**BẮT BUỘC đọc trước:** `docs/reviews/redesign-w8-2026-12-01/ERRATA-2026-12-01.md` — đính chính sau soát lần 3, **thắng mọi chỗ khác** (SPEC/PLAN/SEED-TABLE/prompt này).

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code **làn AI của đợt 8** cho SaaS-Sentry BE (NestJS 11 + Prisma 7 + PostgreSQL): sửa backend AI, đọc hóa đơn, phân tích, đối chiếu,
thông điệp vi/en, rồi hướng dẫn chạy local — **một mình, tuần tự, qua đêm, tự quyết trong phạm vi SPEC**.
Repo `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (`<R>`).

## 0. Skill Preflight (trước mọi việc và sau mỗi lần compact)

Theo `D:/FPT/FALL2026/CLAUDE.md` mục "Skill-first prompt workflow": đọc đủ `superpowers:executing-plans`, `superpowers:test-driven-development`,
repo `.claude/skills/be-quick-check/SKILL.md`, repo `.claude/skills/create-migration/SKILL.md` (gói A6b1a), `superpowers:verification-before-completion`
(Cursor không có Skill tool ⟹ mở file `SKILL.md` tương ứng trong `~/.claude/plugins` hoặc repo `.claude/skills`). Liệt kê skill đã đọc ở đầu mọi báo cáo.
Đọc trong repo: `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md`, `docs/guides/quy-trinh-code-ai.md`, `src/modules/ai-assist/README.md`,
`src/modules/requests/README.md`. Thư mục việc `docs/reviews/redesign-w8-2026-12-01/`: đọc trọn **`SPEC.md`** (SPEC thắng PLAN), **`PLAN.md`**
(Global Constraints, Review Focus, §1–§7, gói A0…A8, D1), **`QUESTIONS.md`** (bảng "Đã quyết" — áp nguyên văn).

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R --no-pager show origin/int/redesign-w8:docs/reviews/redesign-w8-2026-12-01/SPEC.md > /dev/null   # không có ⟹ DỪNG, báo
git -C $R worktree add -b feat/w8-ai D:/FPT/FALL2026/Code/w8-ai origin/int/redesign-w8
cd D:/FPT/FALL2026/Code/w8-ai
pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin feat/w8-ai
```

Một nhánh `feat/w8-ai` cho AA + AB (một người làm tuần tự; sở hữu file = hợp AA + AB ở PLAN §3; xung đột chủ ý §3.3 tự xử lý vì cùng nhánh).
Tiến độ: `docs/reviews/redesign-w8-2026-12-01/PROGRESS-w8-ai.md` (gói → sha → ca SPEC → lệnh kiểm + số thật → CI);
quyết định tự chốt: `OVERNIGHT-DECISIONS-w8-ai.md` (`D-n`, **không bao giờ trái QĐ/SPEC/QUESTIONS đã quyết**).
Báo cáo cuối mỗi gói ghi đè `D:/FPT/FALL2026/NOTE MD/logsCursor.txt`.

## 2. Thứ tự gói

**A0 → A3S → A1 → A2 → A3a → A3b → A4 → A6a → A6b1a → A6b1b → A6b2 → A7a1 → A7a2 → A7b → A5a → A5b → A8 → D1**
(→ CI sau A3b, sau A6b2, sau A8; D1 cuối nếu còn thời gian).

Điểm phải nhớ (chi tiết ở SPEC/PLAN):

- **A0:** vòng việc AI bật mặc định (bỏ nhánh `NODE_ENV`), file `*.job.ts`, timeout đọc cấu hình (mặc định 120000), `AI_ANALYSIS_LOOP_ENABLED=0`
  ở **mọi** cửa vào test PLAN A0 liệt kê; ghi `.env.example` + `docs/rules/security-jobs.md`.
- **A3S:** dấu hiệu `SLM-SIM-INVOICE:v1:<base64url JSON>` trong PDF, định dạng ở `src/core/simulated-invoice-marker.ts`; **không** bảng hash trong `src`;
  có OK / UNAVAILABLE / UNREADABLE.
- **A1:** tên file `ai-job-queue.repo.ts` / `ai-job-queue.types.ts` (gate `module-layout`); thư mục `invocation/` trần 25 file.
- **A6b1a:** migration dải `20261216…` (sau `20261215000200`), forward-only, codec `.json.ts` cho cột jsonb; **A6b1b:** listener có `DbTx` qua
  `requests/public/requests.extension-points.ts` (không import `ai-assist` từ `requests`).
- **A5a:** luật TERM bằng code trong `findingsOf` (xin > 2× thời lượng nêu **và** chênh ≥ 1 tháng ⟹ `ASK_MORE`; nhiều/không rõ ⟹ `SILENT`), chạy cả khi AI tắt;
  ghi `readings` TERM để đo. **Không** làm phần mở rộng "không thời hạn ⟹ CONTRADICTS".
- **A5b:** hậu kiểm tiêm lệnh chỉ tín hiệu rõ (`{`, chỉ dẫn cho AI, giả danh hệ thống `[system]`/`system:`, ép trả quan hệ/enum, "phê duyệt/chấp thuận/approve");
  URL/tên miền và chữ "duyệt" đơn lẻ **hợp lệ** (có test ca âm).
- **A8:** chỉ dịch nhãn/câu mẫu cố định theo `Accept-Language` khi trả thẻ; lời gọi model vẫn `locale: 'vi'`; không migration.
- **D1:** `docs/guides/chay-local.md` theo `D:/FPT/FALL2026/NOTE MD/e2e-w5/report.md` §4; đưa `create-local-bucket.mjs` vào `scripts/dev/` không đường dẫn cứng.

Mỗi gói: test đỏ trước → code → bộ kiểm nhanh (`typecheck`; `lint` với `NODE_OPTIONS=--max-old-space-size=10240`; `arch:check`; `rules:check`;
`arch:docs:check`; `test:gates`; `openapi:export` — chỉ drift có chủ đích, commit `openapi.json`; jest file sửa với `CI=true`) → tự review diff với SPEC
→ commit (`feat|fix(…): … (redesign W8 <gói>)`) → push → ghi PROGRESS.

## 3. CI và so sánh

Mỗi mốc CI: `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`, push, `gh workflow run ci.yml --ref feat/w8-ai`, chờ xong; lấy tên test đỏ từ
`gh run view <id> --repo SEP490-FALL2026/BE-dev --log-failed` (dòng `● … › …`, bỏ `● ` và `\r`, `sort -u`) và so với
`D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/failing-test-names.txt`: **0 đỏ mới**, mọi spec mới xanh, job `quality`/`http-contract`/
`integration-inband`/`e2e-smoke` xanh. Đỏ mới do gói ⟹ sửa (tối đa 2 vòng); test cũ đỏ vì luật mới của SPEC ⟹ sửa đúng theo SPEC + 1 dòng `FIX-TEST-w8.md`.

## 4. LUẬT CỨNG

1. **Không đổi nghiệp vụ ngoài "Hành vi đúng" của SPEC**, kể cả khi thấy tốt hơn ⟹ `D-n` "cần Owner", giữ hành vi cũ.
2. Refactor (A1) giữ **mọi** kiểm tra cũ (guard, đọc lại sau khóa, mã lỗi) — liệt kê trong commit message.
3. Unit spec **cạnh file**; test lỗi assert **mã lỗi**, không chỉ status.
4. **Không nới** test/gate/manifest/ngưỡng; không `skip`/`only`.
5. `logger.error` **không bao giờ** nhận object Error làm tham số 2 — dùng `describeForOperator`/`traceForOperator`.
6. Chỉ sửa đúng các file PLAN §3 giao cho AA/AB (kể cả các cửa vào test PLAN A0 liệt kê và `test/support/ai-analysis-harness.ts`, `user-messages-scope.ts`); không sửa harness chung khác của `test/support/**` (làn TEST), file seed.
7. Gói hỏng sau 2 vòng hoặc cần file ngoài phạm vi ⟹ `git diff > D:/FPT/FALL2026/NOTE MD/CursorCron/w8-<gói>.patch`, `git restore` đúng file gói,
   ghi PROGRESS "dừng — lý do", sang gói kế nếu không phụ thuộc. **Không commit code đỏ.**
8. Không `git stash`; không merge/rebase `dev`/`main`/`int/*`/nhánh người khác; commit không có dòng attribution AI.
9. Không cần hỏi Owner đêm nay: SPEC im lặng mà không đổi nghiệp vụ ⟹ tự chốt `D-n`; đổi nghiệp vụ/tiền/quyền ⟹ dừng gói đó.

## 5. Báo cáo cuối (sáng)

`logsCursor.txt`: skill đã đọc; bảng gói → sha → trạng thái; migration (tên); thay đổi OpenAPI; CI cuối (id) + so tên; mọi `D-n`; gói dừng + patch.
