# Prompt dán sẵn — Codex, đợt 5 phần 2 (BE), chạy qua đêm (29/11/2026)

> Dán khối dưới vạch vào **một** phiên Codex. Neon làm đợt 6 rút gọn song song trên nhánh khác (không sửa file của nhau trừ file gộp — mục 4).
> Repo AI (`AI-module-SEP`) **không** làm đêm nay.

---

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code **đợt 5 phần 2 — trợ giúp duyệt có căn cứ, phần BE** của SaaS-Sentry (NestJS 11 + Prisma 7 + PostgreSQL), **một mình, tuần tự, qua đêm,
chế độ tự quyết**. Repo `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (`<R>`).

## 0. Skill Preflight (trước mọi việc và sau mỗi lần compact)

Đọc đủ `SKILL.md`: `superpowers:executing-plans`, `superpowers:test-driven-development`, repo `.claude/skills/be-quick-check/SKILL.md`,
`superpowers:verification-before-completion`. Liệt kê skill đã đọc ở đầu mọi báo cáo.

Đọc trong repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md`, `docs/rules/security-jobs.md`,
`docs/rules/api-contract.md`, `test/README.md`, `src/modules/requests/README.md`, `src/modules/ai-assist/README.md`. Thư mục việc
`docs/reviews/redesign-w5-ai-2026-11-29/`: đọc trọn **`SPEC.md`**, **`PLAN.md`**, **`QUESTIONS.md`** (W5A-1…9 — không còn câu mở). LUẬT CỨNG 1–22 ở
`docs/reviews/redesign-w4-2026-11-25/CODE-PROMPT.md` áp nguyên văn (thay "orchestrator" bằng "chính bạn").

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R --no-pager log -1 --format=%h origin/docs/redesign-w5-ai-spec   # phải có docs/reviews/redesign-w5-ai-2026-11-29/SPEC.md — không ⟹ DỪNG
git -C $R worktree add -b feat/redesign-w5a D:/FPT/FALL2026/Code/w5a origin/dev
cd D:/FPT/FALL2026/Code/w5a && git merge --no-ff origin/docs/redesign-w5-ai-spec -m "docs: bring wave-5 spec into the code branch"
pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin feat/redesign-w5a
```

Ghi `docs/reviews/redesign-w5-ai-2026-11-29/PROGRESS-w5a.md` (bảng gói → sha → ca SPEC → lệnh kiểm + số thật → CI). Quyết định tự chốt ghi
`OVERNIGHT-DECISIONS-w5a.md` (`D-n`, **không bao giờ trái QĐ hay W5A-***, mỗi D-n: câu hỏi, chọn gì, vì sao, file:line).

## 2. Thứ tự gói (một nhánh, gộp hai làn của PLAN)

Theo **PLAN §1.2 "Một người, một nhánh"**: **C0 → T1 → T2 → T4 → T3 → B1 → B2 → B3 → B4 → B12 → B5** → CI lần 1 → **B6 → B7 → B9 → B11 → B8 → B13** →
CI lần 2 → **T6 → B10** → CI lần 3 (W5A-9 thu hồi: B5 cờ Finance, B8 F5 làm trong đợt; nếu đã chạy theo thứ tự cũ, B5, B8 làm thành gói bổ sung cuối nhánh rồi
chạy thêm một lần CI — PLAN §1.2). Không làm T5 (tùy chọn), Cổng 3 / AI-5, repo AI. C0 (bộ vàng) làm ngay trên nhánh này, ghi
`D-n` "chờ điều phối duyệt".

- Mỗi gói theo khuôn bước PLAN §4 (bước 0 → 8; chi tiết gói ở PLAN §5): đọc gói trong PLAN + ca SPEC, test đỏ trước (unit; integration/http **chỉ viết**, không chạy ở máy),
  code, bộ kiểm nhanh (PLAN §2: `typecheck`, `lint` file sửa, `arch:check`, `rules:check`, `test:gates`, `openapi:export` không drift ngoài việc gói,
  `CI=true pnpm test -- <spec unit của file sửa>`), tự review diff với SPEC, commit (`feat(…): … (redesign W5 <gói>)`), ghi PROGRESS.
- Đột biến bắt buộc ở các luật chính (PLAN "Trọng tâm review"; B9 `analysis-postcheck`): chạy tay, ghi PROGRESS, **`git restore`** rồi chạy lại xanh,
  `git status -s` rỗng trước commit — ghi lệnh + kết quả thật.
- Vì một người làm cả hai làn: bỏ các bước "Owner gộp `int`" và "Bàn giao" của PLAN — làm tuần tự trên `feat/redesign-w5a`. Mỗi lần CI:
  `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes && pnpm arch:capabilities --module requests` (+ `ai-assist`), push,
  `gh workflow run ci.yml --ref feat/redesign-w5a`, phân loại **từng tên test + thông điệp** so với nền `dev` `46116992628` (637 đỏ / 108 file): 0 đỏ mới,
  mọi spec mới xanh. Đỏ mới do gói ⟹ sửa (tối đa 2 vòng); đỏ do test cũ lỗi thời ⟹ một dòng ở `FIX-TEST-w5a.md`, không nới test.

## 3. Dừng một gói (không dừng cả đêm)

Gói hỏng sau 2 vòng, hoặc cần sửa file ngoài phạm vi gói, hoặc SPEC im lặng ở chỗ **đổi luật nghiệp vụ/tiền/quyền** ⟹ lưu WIP bằng
`git diff > NOTE MD/CodexCron/w5a-<gói>.patch` (đường dẫn tuyệt đối `D:/FPT/FALL2026/NOTE MD/CodexCron/`), `git restore` đúng file của gói, ghi
PROGRESS "dừng — lý do", chuyển gói kế **nếu không phụ thuộc** gói dừng. Không commit code đỏ.

## 4. File chung với đợt 5 ⟷ đợt 6 (Neon làm song song nhánh `feat/redesign-w6l`)

SPEC §9: `src/modules/operating-parameters/**` (đợt 5 thêm khóa công tắc; đợt 6 thêm `reason`), danh mục audit / gate `audit-action-catalog`,
`test/http/platform/openapi-presentation.http-spec.ts` (số operation — **mỗi gói tự đặt** `:293` = số hiện tại + route thêm − gỡ: B7 +3, B9 +1,
B11 +2, B8 +1, T6 −3 ⟹ 479 → 482 → 483 → 485 → 486 → 483; gộp đợt 6 rút gọn +3 ⟹ 486), `test/support/api-coverage-manifest*.ts`, `openapi-example-*`, khung thông điệp
vi/en, `scripts/arch/tiers.cjs`, `src/modules/requests/README.md`, `docs/generated/*`, `openapi.json` ⟹ **chỉ thêm dòng của mình**, không sửa/xóa
dòng có sẵn, không "dọn" file. Mã lỗi/thông điệp mới của đợt 5: khai bằng tiếng Anh như hiện tại + ghi danh sách mã mới vào PROGRESS (điều phối gắn vào
khung vi/en khi gộp). Điều phối gộp và xử lý xung đột sáng mai.

## 5. Không được làm

Không merge/rebase nhánh khác (trừ bước 1); không vào `dev`/`main`; không mở PR; không sửa `prisma/migrations` đã có; không chạy full test/Docker/seed/
migration ở máy; không sửa tay `openapi.json`/`docs/generated/*`; không `git stash`; không nới test/gate/manifest để xanh; không co-author; không ghi
Owner đã duyệt; không gọi Modal thật (client giả lập + mock trong test).

## 6. Báo cáo cuối (ghi đè `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`)

Skill đã đọc; bảng gói → sha → ca SPEC → lệnh kiểm + số pass/fail thật; bảng đột biến; run CI (link) + phân loại từng test; D-n; gói dừng + lý do +
đường dẫn patch; danh sách mã lỗi/thông điệp mới; câu "Full test chỉ chạy trên CI GitHub". Không viết câu nào chưa kiểm bằng lệnh. Rồi **dừng**.
