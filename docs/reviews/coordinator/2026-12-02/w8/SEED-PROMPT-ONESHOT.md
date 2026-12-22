# Prompt — làn SEED đợt 8, chạy một mạch tới xong (Cursor, 02/12/2026)

Bạn tiếp tục **làn SEED đợt 8** của SaaS-Sentry BE trên worktree `D:/FPT/FALL2026/Code/w8-seed`, nhánh `feat/w8-seed`
(đã push tới `4ec18a14`: S0a, S0b, S1a, S1b, nhật ký D-1…D-12 — giữ nguyên, làm tiếp từ S1b ghế nền rồi S2a). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, code.

## 0. Chế độ làm việc — ĐỌC KỸ

- **Làm liên tục tới khi xong mọi gói hoặc gặp điểm dừng cứng ở §5. KHÔNG dừng để hỏi, KHÔNG hỏi "tiếp hay dừng", KHÔNG báo cáo giữa chừng.**
  "Việc còn nhiều, nhiều giờ" **không phải** lý do dừng — chia gói, làm tuần tự/song song, commit từng gói, tiếp gói sau.
- Chỗ cần chọn mà SPEC/SEED-TABLE/ERRATA im lặng và không đổi nghiệp vụ ⟹ **tự chọn phương án an toàn nhất, ghi `D-n`** vào
  `docs/reviews/redesign/w8-2026-12-01/OVERNIGHT-DECISIONS-w8-seed.md` (câu hỏi, phương án, chọn gì, vì sao, cách hoàn tác), làm tiếp.
- **Được phép không cần hỏi:** push `feat/w8-seed`; chạy `gh workflow run ci.yml --ref feat/w8-seed` và `nightly.yml`; đọc log CI.
- Báo cáo **một lần ở cuối** (ghi đè `D:/FPT/FALL2026/NOTE MD/logsSeed.txt`, mẫu ở §7).

## 1. Đọc trước (theo thứ tự; thắng nhau từ trên xuống)

1. `D:/FPT/FALL2026/NOTE MD/w8-coordinator-decisions-2026-12-02.md` (quyết định điều phối 02/12, gồm trả lời D-1…D-3 của làn này).
2. `docs/reviews/redesign/w8-2026-12-01/ERRATA-2026-12-01.md` (mục chung + làn SEED 10–15).
3. `SEED-TABLE.md` (Owner đã duyệt — nguồn dữ liệu), `SPEC.md` (§5 seed, §6 nghiệm thu, §7 sở hữu file), `PLAN.md` (Global Constraints, §8 luật cứng,
   gói S1a…S6b), `QUESTIONS.md` (bảng "Đã quyết"), `PROGRESS-w8-seed.md`, `OVERNIGHT-DECISIONS-w8-seed.md`.
4. Repo: `AGENTS.md`, `CLAUDE.md`, `docs/rules/operational-commands.md`, `docs/guides/seed.md`, `docs/guides/demo-dataset.md`, `src/cli/seed/**` (v4 + phần v5 đã có).

Skill Preflight (mở `SKILL.md`): `superpowers:executing-plans`, `superpowers:dispatching-parallel-agents`, `superpowers:test-driven-development`,
repo `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`. Liệt kê ở đầu báo cáo cuối.

## 2. Bảo vệ máy (Owner) + vòng kiểm seed thật (Owner duyệt 02/12, phương án A)

**Được phép** một Postgres tạm local **riêng cho làn này** (không đụng DB dev của Owner) để chạy seed v5 thật sau mỗi gói:

```bash
cd D:/FPT/FALL2026/Code/w8-seed
POSTGRES_PORT=55432 REDIS_PORT=56379 docker compose -p slm-w8seed up -d --wait   # thêm --profile storage (MINIO_PORT=59000 MINIO_CONSOLE_PORT=59001) nếu bước seed cần tệp
# .env.seed.local (không commit): DATABASE_URL trỏ 127.0.0.1:55432, PORT=3300, NODE_ENV=development, ENVIRONMENT=LOCAL_TEST
pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <tên-db-tạm>          # mỗi lần: DB mới → migrate → seed v5
```

- **Đảo D-5:** đăng ký `shared-demo-v5` vào registry **ngay** để chạy được local (phần chưa làm để mảng rỗng); `seed-rerun.integration-spec.ts` vẫn khóa v4
  tới S5. Ghi `D-n`.
- Sau **mỗi gói** S2a, S2b, S3a, S3b1, S3b2 (và S4, S5): chạy seed lên DB tạm, đọc kết quả thật (exit code, bước bị chặn, số bản ghi theo trạng thái
  bằng `psql`/API) và so SEED-TABLE §3/§6. Lệch ⟹ sửa dữ liệu seed cho hợp luật (không sửa luật), chạy lại. Ghi số đếm thật vào PROGRESS.
  Chạy lại lần 2 với `--continue` ⟹ phải exit `2` (không ghi thêm).
- **Mỗi lúc chỉ một lượt seed**, không chạy cùng typecheck/lint; subagent **không** chạy seed/DB — chỉ primary.
- Xong làn: `docker compose -p slm-w8seed down -v`.

Vẫn **không** chạy test http/integration/e2e/flows trên máy; không đụng Docker/DB khác. Jest chỉ spec của file đã sửa (`CI=true --maxWorkers=2`);
lint chỉ file sửa (`NODE_OPTIONS=--max-old-space-size=4096`); **mỗi lúc chỉ một lệnh nặng** (typecheck/lint/arch) — subagent không chạy lệnh nặng
đồng thời với primary. Full test chỉ chạy trên CI GitHub.

## 3. Chia việc song song (subagent)

Primary (bạn) là **người duy nhất commit/push** và **người duy nhất sửa file dùng chung**:
`shared-demo-v5/index.ts`, `installation.ts`, kiểu `DemoFixture`/types dùng chung, `fixture/registry*`, `seed.arguments.ts`, `seed-steps`/orchestrator,
mọi file `test/**`, `package.json`.

Giao **4 subagent chạy cùng lúc**, mỗi agent chỉ sửa file trong cột của mình (fixture + spec cạnh file + phần v5 trong steps được giao).
Cần đổi file dùng chung ⟹ agent **không sửa**, trả về đoạn diff đề xuất cho primary.

| Agent                        | Gói       | File được sửa                                                                                                                                                                          |
| ---------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — catalog/finance          | S1a, S1b  | `fixture/shared-demo-v5/{catalog,catalog-extra,finance}.ts` (+spec), `steps/{catalog*,catalog-lots,baseline,budget,budget-targets}.steps.ts`/`.ts`                                     |
| B — requests                 | S2a, S2b  | `fixture/shared-demo-v5/{requests,requests-extra}.ts` (+spec), `steps/{request,request-actions,returns}.steps.ts`/`.ts`                                                                |
| C — people/usage/notices     | S3a, S3b2 | `fixture/shared-demo-v5/{usage,usage-extra,software-list}.ts` (+spec), `steps/{usage,personnel,department-substitutes,notices,software-list}.steps.ts`                                 |
| D — devices/renewals + reset | S3b1, S6a | `fixture/shared-demo-v5/{devices,renewals}.ts` (+spec), `steps/{devices,device-new,device-stops,saas-issues,renewals}.steps.ts`, `scripts/dev/seed-local.mjs` + `seed-local*.test.mjs` |

Brief mỗi agent (dán cho nó): mục §0, §2, §4 của prompt này; gói + mục SEED-TABLE tương ứng; danh sách file được sửa; mã người/phòng/gói lấy từ
`organization.ts` + SEED-TABLE (agent B dùng mã gói theo SEED-TABLE §2 — không chờ agent A); ngày **tương đối theo `D0`**; viết spec fixture đỏ trước;
chạy jest spec của mình; **giữ `shared-demo-v4*.spec.ts` xanh** nếu chạm `steps/*`; trả về: file đã sửa, số đếm theo SEED-TABLE, trạng thái không dựng
được (đường API đã thử, lý do), `D-n` đề xuất.

Primary trong lúc chờ: chuẩn bị khung `index.ts` ghép các phần; khi mỗi agent trả về ⟹ đọc diff, đối chiếu SEED-TABLE, chạy bộ kiểm nhanh,
commit **một commit một gói** `feat(seed): … (redesign W8 <gói>)`, push. Agent trả kết quả sai/thiếu ⟹ giao lại tối đa 1 lần, rồi primary tự sửa.

## 4. Luật cứng

1. **Không đổi nghiệp vụ trong `src/modules/**`.** Luật chặn dữ liệu seed ⟹ đổi dữ liệu cho hợp luật + `D-n`.
2. **Chỉ qua API/service sở hữu**, không SQL thẳng, không lách guard/trigger. Trạng thái không dựng được ⟹ ghi SEED-TABLE §5 + sửa số đếm (ERRATA 13 cho
   `AWAITING_IT_CLOSE`), **không SQL**.
3. Ngày theo ngày chạy seed (`D0`, giờ tổ chức); mỗi người ≤ 8 Request đã gửi; POL-MF1 có `1.2-08`/`1.7-08`.
4. Không nới test/gate/manifest; không `skip`/`only`; spec cạnh file; test lỗi assert mã lỗi.
5. Không sửa file làn TEST (`test/support/**` ngoài `test/support/flows/**` và `seed-demo-v4-states.ts`→`v5` theo ERRATA 10), làn AI (`src/modules/**`),
   `test/config/**`.
6. Không `git stash`; không merge/rebase `dev`/`main`/nhánh làn khác; **chỉ** merge **từ** `origin/int/redesign-w8` (trước S4). Commit không có dòng attribution AI.
7. Gói hỏng sau 2 vòng sửa ⟹ `git diff > D:/FPT/FALL2026/NOTE MD/SeedCron/w8-<gói>.patch`, `git restore` file gói, ghi PROGRESS, **làm tiếp gói khác**.
   Không commit code đỏ.
8. `logger.error` không nhận object Error — dùng `describeForOperator`/`traceForOperator`.

## 5. Điểm dừng cứng (chỉ những điểm này)

- Cần đổi nghiệp vụ/luật trong `src/modules/**`, migration, hoặc xóa test ngoài phạm vi S5 (xóa v4) ⟹ dừng **gói đó**, ghi `D-n` "cần Owner", làm gói khác.
- CI sau S5 có > 10 test trước xanh thành đỏ mà 2 vòng sửa không hết ⟹ lưu patch, dừng, báo.

## 5b. Trả lời câu hỏi đang treo

- **D-12 (S2a):** làm theo (b) — ca nhóm và đối chiếu trước, rồi 50 Request theo từng nhóm trạng thái; **mỗi nhóm chạy seed thật** (§2) trước khi sang nhóm sau.
  Không đoán trạng thái: dựng qua API, đọc trạng thái thật từ DB tạm.
- **D-6…D-11:** giữ như đã chọn; điều phối review khi làn xong.
- **S1b** còn thiếu ghế nền (`DemoSeat`, §3.10) — làm bù trước S2a.

## 6. Thứ tự

1. Song song A/B/C/D (§3) ⟹ primary ghép + commit S1a, S1b, S2a, S2b, S3a, S3b1, S3b2, S6a.
2. **CI mốc 1** (sau S3b2): push, `gh workflow run ci.yml --ref feat/w8-seed`; so tên đỏ với
   `D:/FPT/FALL2026/NOTE MD/ci-baseline-46116992628/failing-test-names.txt` (dòng `● … › …` từ `gh run view <id> --log-failed`, bỏ `● `/`\r`, `sort -u`):
   **0 tên đỏ mới**; spec seed mới xanh. Trong lúc CI chạy, làm tiếp S5.
3. **S5** (primary, tuần tự): đăng ký v5 (`D-5`), mở rộng `seed-rerun.integration-spec.ts` (không file mới), chuyển `test/flows/**` + `test/support/flows/**`
   - spec seed sang v5, đổi chuỗi literal theo ERRATA 10, **xóa v4** khi `grep -rn "shared-demo-v4\|SHARED_DEMO_V4" src test` rỗng.
     **CI mốc 2** + `gh workflow run nightly.yml --ref feat/w8-seed`; đo thời gian một lượt seed (trần `it` 600000 ms, không nới).
4. **S6b** tài liệu `docs/guides/seed.md`, `docs/rules/operational-commands.md`, `docs/guides/demo-dataset.md`; `pnpm rules:check`, `pnpm arch:docs:check`.
   Runbook VPS: ghi phần chưa chạy thật là "chờ Owner chạy local" (AC-7).
5. **S4** (cuối): `git fetch origin && git merge origin/int/redesign-w8`. Có `src/core/simulated-invoice-marker.ts` ⟹ làm S4, dùng `withSimInvoiceMarker`
   (ERRATA 12). Có A3S mà **chưa** có A6a/A6b1b/A6b2 ⟹ **S4 rút gọn**: hóa đơn W8-INV-01…10 mang dấu hiệu + thẻ phân tích, bỏ phần bản chụp F5, ghi `D-n`.
   Chưa có A3S ⟹ ghi PROGRESS "S4 chờ A3S trên int", **kết thúc làn** (không chờ).
   CI mốc 3 nếu làm S4.

## 7. Báo cáo cuối (`logsSeed.txt`, ghi đè)

Skill đã đọc; bảng gói → sha → trạng thái; số đếm thật vs SEED-TABLE §6; trạng thái không seed được + đường API đã thử; thời gian một lượt seed;
CI từng mốc (id) + hết đỏ/còn đỏ/đỏ mới theo tên; nightly; mọi `D-n` (đánh dấu cái cần Owner); gói dừng + patch.
