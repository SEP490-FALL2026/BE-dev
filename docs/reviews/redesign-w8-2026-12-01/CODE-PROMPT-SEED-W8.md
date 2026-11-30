# Prompt dán sẵn — làn SEED, đợt 8, chạy qua đêm (01/12/2026)

> Dán khối dưới vạch vào **một phiên riêng** (Codex phiên 2 hoặc Cursor chat 2). Song song: Codex làm làn TEST (`fix/w8-tests`), Cursor làm
> làn AI (`feat/w8-ai`) — **không sửa file của hai làn đó**.
> Owner đã duyệt `SEED-TABLE.md` (01/12/2026). MF-5 (usage/ghế không dùng) seed ở mức mô phỏng như bảng; sẽ làm lại sau khi nối Tool + dữ liệu
> Excel/CSV của nhà cung cấp.

---

**BẮT BUỘC đọc trước:** `docs/reviews/redesign-w8-2026-12-01/ERRATA-2026-12-01.md` — đính chính sau soát lần 3, **thắng mọi chỗ khác** (SPEC/PLAN/SEED-TABLE/prompt này).

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code **làn SEED của đợt 8** cho SaaS-Sentry BE (NestJS 11 + Prisma 7 + PostgreSQL): bộ dữ liệu demo **v5** nhỏ nhưng thật, mỗi luồng chính
và phụ 2–3 bản ghi ở mỗi trạng thái, seed lại lúc nào cũng chạy được — **một mình, tuần tự, qua đêm, tự quyết trong phạm vi SPEC**.
Repo `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (`<R>`).

## 0. Skill Preflight (trước mọi việc và sau mỗi lần compact)

Theo `D:/FPT/FALL2026/CLAUDE.md`: đọc đủ `superpowers:executing-plans`, `superpowers:test-driven-development`, repo
`.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion` (không có Skill tool ⟹ mở `SKILL.md`). Liệt kê skill đã đọc
ở đầu mọi báo cáo. Đọc trong repo: `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md` (nhất là `operational-commands.md`), `docs/guides/seed.md`,
`docs/guides/demo-dataset.md`, `src/cli/seed/**` (bộ v4 hiện tại). Thư mục việc `docs/reviews/redesign-w8-2026-12-01/`: đọc trọn **`SEED-TABLE.md`**
(đã duyệt — nguồn dữ liệu), **`SPEC.md`** (§5 seed, §6 nghiệm thu, §7 sở hữu file), **`PLAN.md`** (Global Constraints, §1–§7, gói S0a…S6b),
**`QUESTIONS.md`** (bảng "Đã quyết").

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R worktree add -b feat/w8-seed D:/FPT/FALL2026/Code/w8-seed origin/int/redesign-w8
cd D:/FPT/FALL2026/Code/w8-seed
pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin feat/w8-seed
```

Tiến độ: `docs/reviews/redesign-w8-2026-12-01/PROGRESS-w8-seed.md`; quyết định tự chốt: `OVERNIGHT-DECISIONS-w8-seed.md` (`D-n`, không trái
QĐ/SPEC/QUESTIONS đã quyết). Báo cáo cuối mỗi gói ghi đè `D:/FPT/FALL2026/NOTE MD/logsSeed.txt`.

## 2. Thứ tự gói

**S0a → S0b → S1a → S1b → S2a → S2b → S3a → S3b1 → S3b2 → S5 → S6a → S6b**, rồi **S4** (dữ liệu AI) **cuối cùng**:
S4 cần định dạng dấu hiệu PDF (`src/core/simulated-invoice-marker.ts`, gói A3S) và bản chụp F5 (A6b1a/A6b1b/A6b2) của làn AI. Trước S4:
`git fetch origin && git merge origin/int/redesign-w8` — nếu `int` chưa có A3S/A6 thì **dừng S4**, ghi PROGRESS "chờ làn AI vào int", báo.
(Không merge trực tiếp nhánh `feat/w8-ai`.)

Điểm phải nhớ (chi tiết ở SPEC/PLAN/SEED-TABLE):

- Bộ **`shared-demo-v5` dựng song song**; trong lúc v4 còn, mọi sửa `src/cli/seed/steps/*` phải giữ `shared-demo-v4*.spec.ts` xanh;
  `seed-rerun.integration-spec.ts:72` (khóa `seed:shared-demo-v4:apply`) chỉ đổi ở S5. S5 chuyển `test/flows` + spec seed sang v5 rồi **xóa v4**.
- **Chỉ qua API / repo sở hữu** (operational-commands.md); không SQL thẳng; **ngày tính theo ngày chạy seed** (`D0`, giờ tổ chức), không ngày tuyệt đối.
- Mọi trạng thái `AccessRequestState` dựng được: 2–3 bản ghi (bảng §3.1 + 3 nháp `DRAFT` qua `POST /api/v1/access-requests/drafts`); trạng thái
  không dựng được (§5, gồm `AWAITING_BUDGET`, `AWAITING_FINANCE_REVIEW`; `AWAITING_IT_CLOSE` nếu cả đường dòng nhóm cũng không được) ⟹ ghi §5, sửa số đếm,
  **không SQL**.
- Phiên bản chính sách POL-MF1 có câu `1.2-08`/`1.7-08`; mỗi người ≤ 8 Request đã gửi (giới hạn 10/tuần).
- **S5:** mở rộng `seed-rerun.integration-spec.ts` (không tạo file mới): chạy seed 2 lần trên DB mới, kiểm số đếm SEED-TABLE §6; đo thời gian
  (trần `it` 600000 ms).
- **S6a/S6b:** lệnh `seed:reset` (DB mới → migrate → seed, chốt an toàn tên DB như SPEC), runbook seed lại VPS + ghi "seed lại 1–2 ngày trước demo".
- S0b sinh `src/cli/seed/fixture/shared-demo-v5/V4-V5-MAPPING.md` (bảng §7) cho FE và track AI.

Mỗi gói: test đỏ trước (spec fixture/steps cạnh file) → code → bộ kiểm nhanh (`typecheck`; `lint` với `NODE_OPTIONS=--max-old-space-size=10240`;
`arch:check`; `rules:check`; `test:gates`; jest file sửa `CI=true`) → tự review diff với SEED-TABLE → commit (`feat(seed): … (redesign W8 <gói>)`)
→ push → PROGRESS.

## 3. CI và so sánh

Sau S3b2, sau S5, sau S4: push, `gh workflow run ci.yml --ref feat/w8-seed`, chờ xong; tên test đỏ từ
`gh run view <id> --repo SEP490-FALL2026/BE-dev --log-failed` (dòng `● … › …`, bỏ `● ` và `\r`, `sort -u`) so với
`D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/failing-test-names.txt`: **0 đỏ mới**; spec seed mới xanh; job `quality`/`http-contract`/
`integration-inband`/`e2e-smoke` xanh. Sau S5 chạy tay `nightly.yml` trên nhánh (`gh workflow run nightly.yml --ref feat/w8-seed`) cho `test/flows`.
Đỏ mới do gói ⟹ sửa (tối đa 2 vòng).

## 4. LUẬT CỨNG

1. **Không đổi nghiệp vụ trong `src/modules/**`.** Seed gặp luật chặn ⟹ đổi dữ liệu seed cho hợp luật (ghi `D-n`), không sửa luật.
2. **Không SQL thẳng, không bỏ qua guard/trigger** để dựng trạng thái.
3. Không nới test/gate/manifest; không `skip`/`only`; spec cạnh file; test lỗi assert mã lỗi.
4. Chỉ sửa file làn SEED sở hữu (PLAN §3: `src/cli/seed/**`, `test/flows/**`, spec seed, tài liệu seed/runbook); không sửa `test/support/**` harness chung
   (làn TEST), `src/modules/**` (làn AI), `test/config/**`.
5. Gói hỏng sau 2 vòng ⟹ `git diff > D:/FPT/FALL2026/NOTE MD/SeedCron/w8-<gói>.patch`, `git restore` đúng file gói, ghi PROGRESS, sang gói kế nếu
   không phụ thuộc. Không commit code đỏ.
6. Không `git stash`; không merge/rebase `dev`/`main`/nhánh làn khác (chỉ merge **từ** `origin/int/redesign-w8` trước S4); không push vào `int/*`;
   commit không có dòng attribution AI. Không chạy Docker/seed thật trên VPS.

## 5. Báo cáo cuối (sáng)

`logsSeed.txt`: skill đã đọc; bảng gói → sha → trạng thái; số đếm thật vs SEED-TABLE §6; trạng thái không seed được + lý do; thời gian một lượt seed;
CI cuối (id) + so tên; nightly; mọi `D-n`; gói dừng + patch.
