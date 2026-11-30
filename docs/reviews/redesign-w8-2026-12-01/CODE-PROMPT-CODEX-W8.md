# Prompt dán sẵn — Codex, đợt 8, làn TEST (TA + TB), chạy qua đêm (01/12/2026)

> Dán khối dưới vạch vào **một** phiên Codex. Cursor làm làn AI (AA + AB + DOC) song song trên nhánh khác — **không sửa file của làn đó**.
> Làn SEED chạy song song trên `feat/w8-seed` (phiên 3) — không sửa file làn đó.

---

**BẮT BUỘC đọc trước:** `docs/reviews/redesign-w8-2026-12-01/ERRATA-2026-12-01.md` — đính chính sau soát lần 3, **thắng mọi chỗ khác** (SPEC/PLAN/SEED-TABLE/prompt này).

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn làm **làn TEST của đợt 8** cho SaaS-Sentry BE (NestJS 11 + Prisma 7 + PostgreSQL): sửa test integration đỏ **theo nguyên nhân gốc**,
**một mình, tuần tự, qua đêm, tự quyết trong phạm vi SPEC**. Repo `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (`<R>`).

## 0. Skill Preflight (trước mọi việc và sau mỗi lần compact)

Đọc đủ `SKILL.md`: `superpowers:systematic-debugging`, `superpowers:test-driven-development`, `superpowers:executing-plans`,
repo `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`. Liệt kê skill đã đọc ở đầu mọi báo cáo.
Đọc trong repo: `AGENTS.md`, `CLAUDE.md`, `test/README.md`, `docs/rules/*.md`, `docs/guides/quy-trinh-code-ai.md`.
Thư mục việc `docs/reviews/redesign-w8-2026-12-01/`: đọc trọn **`SPEC.md`** (§5 sửa test, §7 sở hữu file), **`PLAN.md`** (Global Constraints,
§1–§7, gói TX, T0–T7), **`QUESTIONS.md`** (bảng "Đã quyết").

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R --no-pager show origin/int/redesign-w8:docs/reviews/redesign-w8-2026-12-01/SPEC.md > /dev/null   # không có ⟹ DỪNG, báo
git -C $R worktree add -b fix/w8-tests D:/FPT/FALL2026/Code/w8-tests origin/int/redesign-w8
cd D:/FPT/FALL2026/Code/w8-tests
pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin fix/w8-tests
```

Một nhánh `fix/w8-tests` cho cả TA và TB (một người làm tuần tự nên gộp hai làn; sở hữu file = hợp của TA + TB ở PLAN §3).
Nền đỏ để so: `D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/` (`failing-files.txt` 108 file, `failing-test-names.txt` 637 tên,
`failing-tests-with-message.txt` tên ## dòng lỗi đầu).
Ghi tiến độ `docs/reviews/redesign-w8-2026-12-01/PROGRESS-w8-tests.md` (gói → sha → lệnh kiểm + số thật → CI → số test hết đỏ/còn đỏ/đỏ mới);
quyết định tự chốt `OVERNIGHT-DECISIONS-w8-tests.md` (`D-n`: câu hỏi, chọn gì, vì sao, file:line — **không bao giờ trái QĐ/SPEC/QUESTIONS đã quyết**).
Báo cáo cuối mỗi gói ghi đè `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`.

## 2. Thứ tự gói

**TX → T0 → T1 → T2 → T3 → T4 → T5 → T6**. **Không làm T7** (xóa test) đêm nay: T7 chờ Owner duyệt danh sách TX.

- **TX:** lập `pkg/tx.md` (file/test, luồng đã bỏ, nguồn QĐ/quyết định, bằng chứng `src` không còn hành vi, có mất phủ luật hiện hành
  không). **Không xóa gì.** Commit + push.
- **T0:** helper gán IT phụ trách bằng **SQL thô** trong fixture (như `setItAdminInCharge`, `devices-harness.ts:~127`), **không** qua
  `DepartmentService` (giới hạn 4 phòng/IT). **Không đổi mặc định** `ProvisioningHarness.department()` (ca `P-NOIT` phải còn đúng). Helper mới ở
  **file mới** (`test/support` trần 400 dòng/file). Sau T0: push + CI đo.
- **T1:** **bước 0 bắt buộc** in `preview.summary.byCode` của ca "no seat of …" rồi mới chọn cách sửa (SPEC/PLAN T1).
- **T2…T6:** theo PLAN (fixture gói K1/K3, nguyên nhân chung còn lại, rồi từng thư mục).
- Mỗi gói: test đỏ trước nếu thêm helper (spec cạnh file), sửa fixture/harness, bộ kiểm nhanh (`typecheck`; `lint` với
  `NODE_OPTIONS=--max-old-space-size=10240`; `arch:check`; `rules:check`; `test:gates`; jest file sửa với `CI=true`), commit
  (`test(…): … (redesign W8 <gói>)`), push, ghi PROGRESS.

## 3. CI và so sánh

Sau T0, sau T2, sau T4, sau T6: `gh workflow run ci.yml --ref fix/w8-tests`, chờ xong, lấy tên test đỏ:
`gh run view <id> --repo SEP490-FALL2026/BE-dev --log-failed` → dòng `● … › …`, bỏ `● ` và `\r`, `sort -u`; so với `failing-test-names.txt`:
**số hết đỏ, số còn đỏ (nhóm theo dòng lỗi đầu), số đỏ mới (phải 0)**. Đỏ mới do gói ⟹ sửa (tối đa 2 vòng/gói). Hơn 10 test xanh→đỏ ⟹ dừng gói, báo.
Các job `quality`, `http-contract`, `integration-inband`, `e2e-smoke` phải xanh.

## 4. LUẬT CỨNG

1. **Không đổi giá trị kỳ vọng / assertion để test xanh**; không nới gate, manifest, ngưỡng, không `skip`/`only`.
2. **Không đổi nghiệp vụ trong `src`.** Test đỏ vì lỗi thật của `src` ⟹ ghi `D-n` + `pkg/<gói>-src-bugs.md` (đường kích hoạt, file:line), để nguyên.
3. Test kiểm luồng **đã bỏ** ⟹ đưa vào danh sách TX, **không sửa, không xóa** đêm nay.
4. Chỉ sửa file làn TEST sở hữu (PLAN §3) + file support mới; không sửa `src/**`, `test/config/**` (làn AI sở hữu `AI_ANALYSIS_LOOP_ENABLED`), file seed.
5. Gói hỏng sau 2 vòng ⟹ `git diff > D:/FPT/FALL2026/NOTE MD/CodexCron/w8-<gói>.patch`, `git restore` đúng file của gói, ghi PROGRESS "dừng — lý do",
   sang gói kế nếu không phụ thuộc. **Không commit code đỏ.**
6. Không `git stash`; không merge/rebase `dev`/`main`/`int/*`/nhánh người khác; commit không có dòng attribution AI.
7. Không cần hỏi Owner đêm nay: chỗ SPEC im lặng mà **không** đổi nghiệp vụ ⟹ tự chốt `D-n`; chỗ đổi nghiệp vụ/tiền/quyền ⟹ dừng gói đó, sang gói khác.

## 5. Báo cáo cuối (sáng)

`logsCodex.txt`: skill đã đọc; bảng gói → sha → trạng thái; CI cuối (id) + bảng so tên (hết đỏ / còn đỏ theo nhóm / đỏ mới); danh sách TX (số file,
lý do chính); lỗi `src` nghi ngờ; mọi `D-n`. Dừng sau gói T6 (hoặc khi hết gói làm được).
