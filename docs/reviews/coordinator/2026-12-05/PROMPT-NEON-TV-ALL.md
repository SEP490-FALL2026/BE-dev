Người làm: **chat Neon 2** (Owner dán) — ghép gói _tool-vendor / MF-5_ (TV-A, TV-B, TV-C, TV-S) trên **một nhánh tích hợp** `feat/tv-all`, sửa review, làm nốt B7, S5, S6, E-3

# PROMPT NEON-TV-ALL (05/12/2026, bản 2 — sau review prompt P-1…P-14)

## 0. Bối cảnh

Bạn là coder backend SaaS-Sentry (NestJS + Prisma + PostgreSQL), repo BE `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Demo hội đồng **07/12**.
Bốn lane tool-vendor đã code trên 4 nhánh và đã review. **Song song** có chat Neon 1 làm nốt gói _hóa đơn từng kỳ_ trên `feat/invoice-period-all`; gói đó sẽ vào `dev` (Owner merge) **trước** khi bạn làm S6.

Đọc trước (đường dẫn tuyệt đối, không sửa gì trong `coord-1204`; gọi `R = D:/FPT/FALL2026/Code/coord-1204/docs/reviews`):

- `R/tool-vendor-2026-12-02/v2/REVIEW-CODE-opus.md` — review code: I-B1, I-C1, I-S1, I-X1 (sửa ở §3).
- `R/coordinator-2026-12-05/REVIEW-PROMPT-MERGE-ALL-opus.md` — review prompt (đã áp vào bản này; đọc để biết lý do).
- Đặc tả: `R/tool-vendor-2026-12-02/v2/SPEC-2.2.md` (§10.7), `PLAN-2.2.md`, **`ERRATA-2.3.md` (thắng SPEC; E-3, E-7, E-8)**, `PROMPT-TV-B.md` (B7: dòng 88 việc, dòng 98 AC), `PROMPT-TV-S.md` (S5, S6: dòng 83, AC dòng 92), `PROMPT-TV-OWNER.md` §3–§4.
- `R/coordinator-2026-12-04b/DECISIONS.md` (mục sau thắng; các mục từ "Tool-vendor lượt 2"). Bảng "Nợ sau demo" — **không** làm.

| Thứ tự | Nguồn (chỉ đọc, **không** push/force-push)           | Sha lúc review | Việc trong nhánh tích hợp          |
| ------ | ---------------------------------------------------- | -------------- | ---------------------------------- |
| 0      | `origin/dev`                                         | `a7ee43747`    | **gốc**                            |
| 1      | `origin/feat/tv-chatgpt-window` (TV-A)               | `c844214df`    | đưa vào, không sửa                 |
| 2      | `origin/feat/tv-control-retention` (TV-B)            | `282fd44ab`    | đưa vào + **B7** (I-B1)            |
| 3      | `origin/feat/tv-mf5-rules` (TV-C, đã chứa TV-A + C6) | `303628dea`    | đưa vào (I-C1 ⟹ CI-2)              |
| 4      | `origin/dev` **sau khi** gói hóa đơn đã merge        | —              | `git merge origin/dev`             |
| 5      | `origin/feat/tv-seed` (TV-S)                         | `756bc6422`    | đưa vào + I-S1 + **S5 + S6 + E-3** |

Nếu `git rev-parse --short=9 <nguồn>` (dòng 1, 2, 3, 5) khác sha trên ⟹ dừng, ghi `WAITING <lane> branch moved`.

## 1. Skill Preflight (đầu chat; ghi tên + mục đích ở đầu log)

`superpowers:executing-plans`, `superpowers:test-driven-development` + `agent-skills:incremental-implementation`, repo `be-quick-check` (`.claude/skills/be-quick-check/SKILL.md`), `superpowers:verification-before-completion`. Đọc đủ `SKILL.md` trước khi làm.

## 2. LUẬT CỨNG

1. **Không đổi nghiệp vụ ngoài SPEC/ERRATA/DECISIONS và prompt này.** Mơ hồ ⟹ chọn phương án an toàn nhất theo SPEC, ghi `D-n` vào log + `docs/reviews/coordinator/2026-12-05/OVERNIGHT-DECISIONS-TV-ALL.md` (trong nhánh tích hợp), làm tiếp. Chỉ dừng khi phải xóa code/test chưa duyệt, đổi nghiệp vụ, hoặc push `dev`/`main`.
2. Chỉ push **`feat/tv-all`**, **chỉ thêm commit** (không rebase lại commit đã push, không `--force`/`--force-with-lease`). Không push các nhánh nguồn, không mở PR, không push/merge vào `dev`/`main`.
3. Đưa lane vào bằng `git merge --no-ff <nguồn>` (message `merge(<lane>): …`). Sửa thêm là commit riêng, message có tên lane.
4. Không bỏ kiểm tra/test có sẵn, không xóa test. Code mới có spec cạnh file; lỗi nghiệp vụ mới assert đúng mã.
5. **Số đếm test (`seed-rerun` và các test đếm khác):** ở CI-1/CI-2 **không** dự kiến số nào đổi (trước TV-S seed không có hồ sơ về IT Admin, không bật cờ máy). Số nào đổi ⟹ truy ra commit gây đổi; **chỉ** được sửa kỳ vọng khi đó là **thông báo** do B2/B4 sinh, ghi `D-n` kèm bằng chứng. Số hồ sơ, khuyến nghị, tác vụ đổi ⟹ `WAITING CI seed-rerun` + mô tả, báo điều phối. Sau TV-S, `NO_ASSIGNMENT:OPEN` phải đúng **2**.
6. Không mở `.env`, không đụng DB VPS. DB + Redis local **riêng**: `POSTGRES_PORT=55446 REDIS_PORT=56386 docker compose -p tv-all up -d --wait` (không đụng project khác; bảng metadata rỗng trong `template1` theo `ERRATA-2.3.md` E-8). Seed thật đọc **`.env.seed.local`** (`scripts/dev/seed-local.mjs`): chép `.env.seed.local.example` thành `.env.seed.local` **trong worktree**, đặt giá trị local tự chọn (`NODE_ENV=development`, `DATABASE_URL` loopback cổng 55446, `REDIS_HOST=127.0.0.1`, `REDIS_PORT=56386`, `PORT=3046` để không trùng API 3000 của Owner, `SEED_SUPER_ADMIN_PASSWORD`/`SEED_DEMO_ACCOUNT_PASSWORD` ngẫu nhiên chỉ dùng local, `ENVIRONMENT=LOCAL_TEST`); không chép từ nơi khác, không in ra log; `git check-ignore .env.seed.local` phải trả tên file, nếu không thì dừng; **không commit**.
7. Local chỉ quick check (`be-quick-check` + `pnpm arch:docs:check` + `pnpm test:scripts` + unit theo phạm vi) và seed thật ở S5/S6. **Integration/full suite chỉ trên GitHub CI.**
8. Sau **mỗi** lần đưa lane vào: `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`, commit nếu có diff. File sinh (`openapi.json`, `docs/generated/*`, Prisma client) không sửa tay.
9. Commit message tiếng Anh, **không** tên AI/attribution; không thêm dependency; không sửa `scripts/verify/merged-migrations.txt`, `pnpm-lock.yaml`, `src/generated/`.
10. CI: push ⟹ `gh workflow run ci.yml --ref feat/tv-all` ⟹ lấy id `gh run list --workflow ci.yml --branch feat/tv-all --limit 1 --json databaseId,headSha` (kiểm `headSha` = sha vừa push). Đỏ ⟹ `superpowers:systematic-debugging`, sửa gốc, tối đa 3 vòng/lỗi rồi `WAITING CI <job>`.
11. Log: `D:/FPT/FALL2026/NOTE MD/logs-tv-all.txt`, mỗi mốc một dòng có giờ (`START`, `LANE <x> IN sha=… fixes=… quick=…`, `CI <mốc> run=… sha=… =success|failure`, `D-n …`, `WAITING …`, `CORE READY …`, `PACKAGE READY …`).

## 3. Các bước

```
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/tv-all -b feat/tv-all origin/dev
```

**Bước 1 — TV-A.** `git merge --no-ff origin/feat/tv-chatgpt-window`. Kiểm Prisma validate/`migrate status` trên DB local rỗng. LUẬT 8 ⟹ quick check ⟹ log `LANE TV-A IN`.

**Bước 2 — TV-B + B7.** `git merge --no-ff origin/feat/tv-control-retention`. Xung đột chắc chắn: `src/modules/usage/usage.module.ts` ⟹ **giữ cả hai khối provider**.
**B7** đúng `PROMPT-TV-B.md` dòng 88 (việc) và dòng 98 (AC), review I-B1: trong `src/modules/usage/vendor-account-review/vendor-account-intake.service.ts` (~`:45-56`, hiện `evidenceOn = lastActivityDate` cho mọi hồ sơ `NO_ASSIGNMENT`):

- **chỉ khi `activitySeen = false`** ⟹ `vendorValue 'Member on <memberOn>'` (định dạng `YYYY-MM-DD`), `evidenceOn = memberOn`;
- `activitySeen = true` ⟹ giữ `'Active on'` / `'Active from … to …'` và `evidenceOn = lastActivityDate` như cũ.
  `openFindingsOf` (`vendor-account-review.repo.ts` ~`:295-300`) đã trả nguyên hàng Prisma ⟹ chỉ cần truyền 2 trường `memberOn`, `activitySeen` (tên lấy từ model Prisma TV-A). Unit 3 ca: Member on / Active on / Active from–to. LUẬT 8 ⟹ quick check ⟹ log `LANE TV-B IN`.

**Mốc CI-1** (I-X1: tổ hợp A + B chưa từng chạy CI chung). LUẬT 5, LUẬT 10.

**Bước 3 — TV-C.** `git merge --no-ff origin/feat/tv-mf5-rules`. Đây là merge **criss-cross** (TV-C đã tự merge TV-A theo đường khác) — bình thường, git tự dựng base ảo. Xung đột dự kiến: `notification-texts-licensing.types.ts` (E-7, giữ cả hai), file sinh (chạy lại lệnh). Xung đột ngoài danh sách ⟹ §5. Đếm tham số hệ thống 37 ⟹ 38 chỉ ở `operating-parameters-http.integration-spec.ts`. LUẬT 8 ⟹ quick check ⟹ log `LANE TV-C IN`.

**Mốc CI-2** (I-C1: đầu nhánh TV-C `303628dea` + C6 chưa từng có CI). Xanh ⟹ ghi **`CORE READY sha=<sha> ci=<run>`** (A + B + C).

**Bước 4 — đưa gói hóa đơn vào.** Chờ tới khi `gh pr list --state merged --head feat/invoice-period-all` có kết quả (Owner merge PR gói hóa đơn vào `dev`); trong lúc chờ làm trước phần S5 không cần gói hóa đơn ở bước 5. **Trong lúc chờ được làm bước 5 trước (merge TV-S, I-S1, S5); S6 và CI-3 luôn sau bước 4.** Rồi `git merge origin/dev`. Xung đột dự kiến (mô phỏng trên sha cũ, có thể dài thêm vì chat Neon 1 sửa `inbox.policy.ts` ~`:382-384` cho F-13): lane B đụng file audit, lane C đụng `inbox.policy.ts`, `notifications.types.ts` — giữ cả hai. Sau merge `dev`: dựng lại DB local (`docker compose -p tv-all down -v` rồi up), **không** chạy `prisma migrate dev`. Migration sau ghép phải tăng dần: `20261227*` (hóa đơn) ⟹ `20261228000000/000100` (A) ⟹ `20261228000200` (C). LUẬT 8 ⟹ quick check. Chưa có PR merge lúc **06/12 06:00** ⟹ ghi `WAITING invoice merged`, báo điều phối (điều phối chọn: đo S6 trên `dev` hiện có, hoặc chờ).

**Bước 5 — TV-S + I-S1 + S5.** `git merge --no-ff origin/feat/tv-seed`. Xung đột dự kiến: `shared-demo-v5/usage.ts`, `audit-action-catalog-core.types.ts` + `.spec.ts` (add/add với TV-B — giữ cả hai), `usage/README.md`, 4 file seed/gate với gói hóa đơn (thêm cuối, giữ cả hai).
**I-S1** (Owner, TV-A D-12): roster Jira **bỏ `NV-DES2`**, **giữ** `row('NV-ITA2', 100)` (bẫy T1). Trong `src/cli/seed/fixture/shared-demo-v5-usage.spec.ts`: dòng ~39 vòng lặp chỉ còn `NV-ENG2`, thêm `expect(rowOf('jira','NV-DES2')).toBeUndefined()` như TV-A; dòng ~32 bỏ `NV-DES2` khỏi danh sách loại trừ nếu không còn cần. Kết quả bắt buộc: **đúng 2** hồ sơ `NO_ASSIGNMENT` (ENG1, ITA2).
Ghi `D-n` "TV-S nới gate `module-layout` cho tên `<lệnh>-graph.module.ts` + sửa `module-structure.md` — thay đổi luật gate có chủ ý" (không đổi gì thêm).
**S5** theo `PROMPT-TV-S.md` + `PROMPT-TV-OWNER.md` §3 dòng 5 (M-12, M-16): chạy thật 8 import ChatGPT trên DB local (LUẬT 6).

**Bước 6 — S6 + E-3.**

- **S6 = đủ AC ở `PROMPT-TV-S.md` dòng 92** (G3 +1 DES1, G4 +1 FIN1, bẫy 0, `COLLECTOR_UNLISTED` 0, 6 máy, bản chụp, số mua không đổi, AC-G4 `COLLECTION_BACKDATED` ×6, `ALLOWLIST_PUBLISHED_AS_OF` ×1, `LAST_ACCEPTED_SET` ×1, thông báo mới của B2/B4, đúng 2 `NO_ASSIGNMENT` ENG1/ITA2).
- **Đo trước/sau trên cùng container** (SPEC §10.7, R-7): "trước" = seed tại `origin/dev` (đã có gói hóa đơn, chưa có TV) trong worktree tạm thứ hai; "sau" = đầu `feat/tv-all`. Lệnh: `pnpm seed:reset` (hoặc `pnpm seed:local -- --confirm-reset <db>`), rồi `pnpm seed:local -- --continue` **phải exit 2**. So cả dòng "Gói hóa đơn kỳ" (tác vụ AC-7.1, cờ W8/W9, đèn mọi phòng). Ghi lệnh + output vào `SEED-RUN.md`.
- **E-3 đủ (a)–(c)** (`ERRATA-2.3.md`): (a) `seed-rerun.integration-spec.ts` dựng `demo` từ **`SeedGraphModule`** (hiện ~~`:387-388` dùng `SeedCliModule`) và thêm `allowlistSeed: demo.get(LocalDemoAllowlistApi), collectorSeed: demo.get(LocalDemoCollectorApi)` vào `runSeed({… invoiceTasks …})` (~~`:147-152`), giữ giới hạn `MAX_STATEMENTS_PER_TRANSACTION` (≤ 40 câu lệnh/giao dịch cho facade) — thiếu (a) thì CI đo một seed khác seed S6; (b) khối MF-5 theo số đo S6 (dự kiến `applications` 10 ⟹ 12, `plans` 13 ⟹ 15 — lấy số đo thật); (c) các số khác đổi **vì TV-S** (ví dụ `spendQueue`, `blockedByTheReserveCap`) sửa kèm `D-n` có truy nguyên. **Khối L5B giữ nguyên.** Lệch ngoài (c) ⟹ `WAITING`.
- Tài liệu **trong repo BE** của S6 vẫn làm: `SEED-RUN.md`, `src/cli/seed/fixture/shared-demo-v5/README.md` (mục MF-5), `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` §3.10/§3.11.
- LUẬT 8 ⟹ quick check.

**Mốc CI-3 (cuối):** đủ job xanh (select, quality, http-contract, e2e-smoke, integration-inband, integration 1–3; gồm `seed-rerun`). Ghi `PACKAGE READY sha=<sha> ci=<run> decisions=D-1..D-n`.

**Dự phòng:** CI-3 chưa xanh lúc **06/12 08:00** ⟹ dừng, ghi `WAITING TV-S` + trạng thái. Điều phối chọn: (a) mở PR từ sha `CORE READY` (TV-S theo sau; chỉ khi PR hóa đơn đã vào `dev`), hoặc (b) chờ thêm. Nhánh chỉ thêm commit nên sha `CORE READY` luôn dùng được.

## 4. Không làm

Minor của review (test ca thuê bao hết cấp ghế TV-A, unit thiếu `revocation-due`/`decision-transfer`, ghi tài liệu FE `lastActiveWindow`), bảng "Nợ sau demo", TV-T/Tool-SEP, nhánh `feat/invoice-period-all` (của chat Neon 1), repo **Docs** riêng (`D:/FPT/FALL2026/Docs`), mô tả API cho FE (điều phối làm), seed VPS.

## 5. Giải xung đột

Mặc định **giữ cả hai bên** (các lane thêm cuối, không sửa cùng logic). File sinh ⟹ chạy lại lệnh sinh. Xung đột trong **logic** (cùng hàm, khác hành vi) ⟹ theo SPEC/ERRATA; không rõ ⟹ ghi `WAITING conflict <file>` + hai phương án, báo điều phối.

## 6. Dừng khi nào

`PACKAGE READY` ⟹ dừng; điều phối review nhánh `feat/tv-all` rồi mở **một** PR vào `dev`; Owner merge. Điều kiện dừng ở LUẬT 1/5/10, bước 4, dự phòng, §5 ⟹ ghi `WAITING …` và báo.
