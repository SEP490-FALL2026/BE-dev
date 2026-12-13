# REVIEW PROMPT — `PROMPT-NEON-MERGE-ALL.md` (bản 1, 05/12/2026)

> **Skill:** `agent-skills:code-review-and-quality` (review, gắn mức) · `superpowers:verification-before-completion` (mỗi khẳng định có `file:line` trên nhánh thật hoặc lệnh đã chạy).
> Chỉ đọc (`git show/grep/merge-tree`, `gh run view`). Sha đã kiểm lúc 09:06 05/12: `invoice-period-all e82c3406e`, `tv-chatgpt-window c844214df`, `tv-control-retention 282fd44ab`, `tv-mf5-rules 303628dea`, `tv-seed 756bc6422` — **khớp bảng §0**. `origin/feat/invoice-period-all` đã chứa `origin/dev a7ee43747`.

## 0. Kết luận

Hướng tổng thể đúng: gốc là `invoice-period-all`, sau đó D-7, A, B+B7, C, S, có 3 mốc CI. Bốn Important của review tool-vendor đều có mặt (I-B1 ở bước 3, I-C1 ở CI-2, I-S1 ở bước 5, I-X1 ở CI-1/2/3). Nhưng **chưa nên giao** trước khi sửa **2 Critical + 5 Important** dưới đây. Các lỗi này hoặc dẫn coder vào ngõ cụt (D-7), hoặc làm S6 hay `seed-rerun` hỏng hoặc sai mà không ai thấy.

| Mã | Mức | Chỗ trong prompt | Vấn đề | Câu thay đề xuất |
| --- | --- | --- | --- | --- |
| **P-1** | **Critical** | Bước 1 "đếm theo cùng định nghĩa … L2 `runningGrants` … tìm hàm có sẵn" | `runningGrants` là hàm **private** của `requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:390`. Hàm này ghép Request đã cấp (`requests`) với ghế còn giữ (`licensing`). `catalog` ở T4 **không được** import `requests` (T5) hay `licensing` (chỉ có cạnh `licensing → catalog`, `scripts/arch/tiers.cjs`). Làm theo chữ prompt thì sẽ đỏ `arch:check`, hoặc coder phải tự viết truy vấn mới. Trong `catalog` **đã có** cửa đúng tầng: hook `SeatOccupancyHook` (`catalog/public/catalog.extension-points.ts:104`, do licensing bind) với `openAssignmentsOfPlans(planIds, day, limit, tx) → { total, … }` ("assignment chưa kết thúc, chưa thất bại", `:46-51`). `application-retirement.service.ts:120` đang dùng đúng mẫu này. | "**Quyền đang chạy** = gói còn assignment chưa kết thúc và chưa thất bại hôm nay: tiêm `SeatOccupancyHook` vào `PlanService` (`catalog/plan/plan.service.ts:98-106`), rồi gọi `(await this.occupancy.get().openAssignmentsOfPlans([id], today, 1, tx)).total > 0` với `today = await this.organizationReads.businessToday(undefined, tx)`, **trong** giao dịch, sau `plans.lock`. **Chỉ** gọi trong nhánh gói hiện là K1+12 mà bị đổi (để graph không bind hook không bị đụng). **Không** import `requests`/`licensing` vào `catalog`, không viết truy vấn mới. Định nghĩa này rộng hơn `runningGrants` của L2 (tính mọi ghế còn giữ, không chỉ Request ≤ 12 tháng), tức là chặn nhiều hơn chứ không sót: ghi D-n." |
| **P-2** | **Critical** | Bước 1 "đổi … sang `referenceCommitmentMonths` khác 12" | Owner chốt (DECISIONS mục cuối, dòng 312) "không cho sửa sang **K1 + 1 tháng**". Chữ "khác 12" của prompt mơ hồ: gồm `null`? gồm đổi loại K1⟹K2 (khi đó `next.referenceCommitmentMonths` có thể vẫn là 12 vì `referenceCommitmentOnKindChange` giữ khi K1↔K2, `plan.policy.ts:221-225`)? Coder sẽ phải tự chọn nghiệp vụ. | Viết thành điều kiện code: "`current.provisioningType === 'K1' && current.referenceCommitmentMonths === 12 && next.provisioningType === 'K1' && next.referenceCommitmentMonths !== 12` (gồm 1 và `null`) **và** còn quyền đang chạy ⟹ lỗi. Đổi **loại** K1⟹K khác **không** thuộc D-7: giữ hành vi hiện tại, ghi D-n 'K1 năm ⟹ K2/khác: nợ sau demo'." Nếu điều phối muốn chặn cả đổi loại thì phải hỏi Owner trước và ghi rõ vào prompt. |
| **P-3** | **Important** | Bước 1 "HTTP 409/422 theo quy ước" | Prompt để mở. Quy ước `plan.http-errors.ts` là: lỗi hình dạng gói ⟹ 422 (`PLAN.K1_ANNUAL_NOT_OFFERED` `:100`); gói đang được dùng nên không cho đổi ⟹ **409** (`PLAN.IN_USE_BLOCKS_CHANGE` `:144`, `PLAN.TERMS_BLOCK_TYPE_CHANGE` `:125`, `PLAN.WORKSPACE_PROFILE_BLOCKS_TYPE_CHANGE` `:142`). | "**409 CONFLICT** `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`. Lớp lỗi mới ở `catalog/plan/plan.errors.ts`, map ở `plan.http-errors.ts` (gần `:144`) và thêm vào bảng ví dụ (`:190`). Thêm ví dụ vào `UPDATE_CONFLICT` của `plans.controller.ts:81-84,184`. Thêm mã vào `planUpdate` trong `test/support/openapi-example-route-codes-catalog.ts:169-…`. Chạy `pnpm openapi:export`. Unit `plan.service.spec.ts` 3 ca, assert **lớp lỗi**, cộng 1 ca ở `plan.http-errors` spec assert mã + 409 (nếu có spec cạnh file)." |
| **P-4** | **Important** | Bước 6 E-3 | Prompt chỉ nhắc "khối MF-5 + `applications` 10⟹12, `plans` 13⟹15, khối L5B giữ". Thiếu **E-3 (a)**: dựng `demo` từ `SeedGraphModule` (hiện `seed-rerun.integration-spec.ts:387-388` dùng `SeedCliModule`) và thêm `allowlistSeed: demo.get(LocalDemoAllowlistApi), collectorSeed: demo.get(LocalDemoCollectorApi)` vào `runSeed({… invoiceTasks …})` (`:147-152`). Thiếu luôn **(c)**: số khác đổi vì TV-S (vd `spendQueue`, `blockedByTheReserveCap`) được sửa kèm D-n. Thiếu (a) thì `seed-run.ts:287-288` không có facade, nên bước allowlist/collector (`steps/devices.steps.ts:213`) đi nhánh không facade: CI đo một seed **khác** seed S6. | Chép nguyên E-3 (a)–(c) vào bước 6, kèm giới hạn ≤ 40 câu lệnh/giao dịch cho facade (`MAX_STATEMENTS_PER_TRANSACTION`). Thêm câu: "lệch ngoài (c) ⟹ `WAITING`". |
| **P-5** | **Important** | Bước 5/6 (S5/S6), §2.6 | Thiếu điều kiện chạy seed thật. (1) `pnpm seed:local`/`seed:reset` đọc **`.env.seed.local`** (`scripts/dev/seed-local.mjs:62`), không đọc `.env`. File cần `NODE_ENV=development`, `DATABASE_URL` loopback, `SEED_SUPER_ADMIN_PASSWORD`, `SEED_DEMO_ACCOUNT_PASSWORD`, `ENVIRONMENT=LOCAL_TEST` cho `--reset` (`:36-41,69`). Seed còn khởi API và chờ `/api/v1/health/ready`, nên cần **Redis**. (2) Cổng gợi ý `55443` **trùng** container `tv-seed` của chat Owner (E-8, log TV-S: "loopback 55443, Redis 56383"). | "DB+Redis riêng: `POSTGRES_PORT=55446 REDIS_PORT=56386 docker compose -p demo-all up -d --wait` (không đụng project khác). Tạo `.env.seed.local` **trong worktree** với giá trị local tự đặt (mật khẩu ngẫu nhiên chỉ dùng local; không chép từ nơi khác, không in ra log). Kiểm `git check-ignore .env.seed.local` phải trả tên file, nếu không thì dừng. Không commit. Lệnh: `pnpm seed:reset` (hoặc `pnpm seed:local -- --confirm-reset <db>`), rồi `pnpm seed:local -- --continue` phải exit 2." |
| **P-6** | **Important** | Bước 6 S6 | Thiếu phép đo "**trước/sau** trên cùng DB tạm" (SPEC §10.7, R-7; PROMPT-TV-S S6 dòng 83: "seed `origin/dev` trước gói ⟹ seed nhánh"). Thiếu `--continue` exit 2 và các AC S6 của PROMPT-TV-S dòng 92 (G3 +1 DES1, G4 +1 FIN1, bẫy 0, `COLLECTOR_UNLISTED` 0, 6 máy, bản chụp, số mua không đổi). | "S6 = đủ AC ở `PROMPT-TV-S.md` dòng 92. 'Trước' = seed tại sha sau bước 1 (gốc hóa đơn + D-7, chưa có TV) trong worktree tạm thứ hai trên cùng container; 'sau' = đầu nhánh. So dòng 'Gói hóa đơn kỳ' (tác vụ AC-7.1, cờ W8/W9, đèn mọi phòng). Ghi lệnh + output vào `SEED-RUN.md`." |
| **P-7** | **Important** | Mốc CI-1 "Đỏ vì số đếm `seed-rerun` do B2/A8 ⟹ sửa kỳ vọng đúng số thật" | Câu này cho phép sửa kỳ vọng mà không cần truy nguyên. Chính kiểu sửa này đã từng che lỗi DES2 (TV-A D-11: `NO_ASSIGNMENT:OPEN` 1⟹2). Trước TV-S, seed **không** có hồ sơ về IT Admin và không bật cờ máy, nên B2/B4 không đổi số nào; A8 đã được CI TV-A đo (`NO_ASSIGNMENT:OPEN` = 1). | "Ở CI-1/CI-2 **không** dự kiến đổi số `seed-rerun`. Số nào đổi ⟹ truy ra commit gây đổi. Chỉ sửa khi đó là **thông báo** do B2/B4 sinh, và ghi D-n kèm bằng chứng. Số hồ sơ, khuyến nghị, tác vụ đổi ⟹ `WAITING CI seed-rerun`. Sau TV-S, `NO_ASSIGNMENT:OPEN` phải đúng **2**." |
| **P-8** | Important | §3 bước 3 (B7) | "dùng nhãn `'Member on …'`, `evidenceOn = memberOn`" bị viết như quy tắc chung. Coder có thể áp `evidenceOn = memberOn` cho cả hồ sơ có hoạt động (sau widen, `member_on` cũng có giá trị). Ngoài ra trỏ "PROMPT-TV-OWNER §4" là sai: B7 nằm ở `PROMPT-TV-B.md:88,98`. | "B7 đúng `PROMPT-TV-B.md` dòng 88 (việc) và dòng 98 (AC): **chỉ khi `activitySeen = false`** ⟹ `vendorValue 'Member on <memberOn>'`, `evidenceOn = memberOn`; `activitySeen = true` ⟹ giữ 'Active on'/'Active from … to …' và `evidenceOn = lastActivityDate` như cũ. `openFindingsOf` (`vendor-account-review.repo.ts:295-300`) đã trả nguyên hàng Prisma nên chỉ cần truyền 2 trường. Unit 3 ca: Member on / Active on / Active from–to." |
| P-9 | Minor | §2.8 | `pnpm arch:docs:check` kiểm cả **routes** (`package.json`: `graph.mjs --check && routes.mjs --check`). Prompt chỉ bảo chạy `arch:graph`. | "`pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`, rồi commit nếu có diff." |
| P-10 | Minor | §2 LUẬT | Thiếu luật commit: message tiếng Anh, **không** tên AI hay attribution, không thêm dependency, không sửa `scripts/verify/merged-migrations.txt`, `pnpm-lock.yaml`, `src/generated/`. | Thêm 1 dòng LUẬT 11 như PLAN 2.2 LUẬT 10. |
| P-11 | Minor | Bước 5 I-S1 | Dòng spec cần sửa nêu đúng (`shared-demo-v5-usage.spec.ts:32,39` trên `tv-seed`), nhưng nên nói rõ cách sửa. | "`:39` vòng lặp chỉ còn `NV-ENG2`, thêm `expect(rowOf('jira','NV-DES2')).toBeUndefined()` như TV-A. Giữ `row('NV-ITA2', 100)` (T1)." |
| P-12 | Minor | §4 "Không làm … sửa tài liệu Docs" | Dễ hiểu nhầm thành bỏ cả tài liệu **trong repo BE** mà S6 bắt buộc: `SEED-RUN.md`, `shared-demo-v5/README.md` (mục MF-5), `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` §3.10/§3.11. | "Docs = repo Docs riêng. Ba file tài liệu trong repo BE của S6 vẫn làm." |
| P-13 | Minor | `gh workflow run` | Lệnh không trả run id. | "Lấy id: `gh run list --workflow ci.yml --branch feat/demo-all --limit 1 --json databaseId,headSha`; kiểm `headSha` = sha vừa push." |
| P-14 | Minor | Bước 4 | Nên báo trước để coder không hoảng: merge `--no-ff` TV-C là **criss-cross** (TV-C gốc `a5f4da87f` + merge TV-A; nhánh tích hợp chứa `c844214df` theo đường khác). Git `ort` tự dựng base ảo; xung đột thật chỉ ở `notification-texts-licensing.types.ts` và các file sinh (đã mô phỏng). | Thêm 1 câu: "criss-cross là bình thường; xung đột ngoài danh sách dự kiến ⟹ §5." |

## 1. Đối chiếu yêu cầu kiểm

1. **Important của review tool-vendor:** I-B1 ⟹ bước 3 (sửa câu theo P-8); I-C1 ⟹ CI-2; I-S1 ⟹ bước 5; I-X1 ⟹ CI-1/2/3 + §2.8 (thêm `arch:routes`, P-9). B7/S5/S6/E-3 có mặt nhưng **thiếu** E-3 (a)(c) (P-4), phép đo trước/sau + `--continue` (P-6), điều kiện chạy seed (P-5).
2. **D-7:** chỗ sửa đúng là `catalog/plan/plan.service.ts:244-245` (`assertK1MonthlyOnly` chỉ gọi khi gói hiện **không** phải K1+12). `PlanService` hiện **không** có `SeatOccupancyHook` (constructor `:98-106`), nên phải tiêm. Hàm có sẵn đúng tầng: `SeatOccupancyHook.openAssignmentsOfPlans`. Mã/HTTP: 409 (P-1, P-2, P-3).
3. **Merge `--no-ff` + migration:** không có vấn đề chặn. Migration `20261227000100/000200` (gốc) ⟹ `20261228000000/000100` (A) ⟹ `20261228000200` (C): tăng dần, không trùng. Gate `migration-order` so với `merged-migrations.txt` (không sửa) nên không đỏ. CI quality đã có `prisma migrate diff … --exit-code` và `openapi:export` + `git diff --exit-code` (`.github/workflows/ci.yml:164,189-190`). Criss-cross TV-C: P-14.
4. **Lệnh:** có thật trong `package.json` của `invoice-period-all`: `openapi:export`, `arch:graph`, `arch:routes`, `arch:docs:check`, `test:scripts`, `seed:local`, `seed:reset`. `ci.yml` có `workflow_dispatch` (`:54`); với dispatch thì `select` chạy **ALL** + SERIAL (`:97-99`); job `Deploy to VPS` chỉ chạy khi `push` lên `main` (`:358`), nên CI nhánh tích hợp **không** deploy.
5. **Chỗ mơ hồ dễ làm coder tự đổi nghiệp vụ:** P-2 (phạm vi D-7), P-3 (409/422), P-7 (sửa số đếm), P-8 (`evidenceOn`).
6. **Khả thi trước 06/12 12:00:** CI mất ~30–35 phút một lượt (`47356202231` 30′, `47375321502` 29′, `47453793826` 35′). Ước lượng: D-7 1 h, A+B+B7 2 h, CI-1 0,6 h, C 0,5 h, CI-2 0,6 h, TV-S + I-S1 1 h, **lần đầu chạy seed thật của code TV-S** (chưa từng chạy với API thật) 2–5 h, S6 trước/sau + E-3 2–3 h, CI-3 0,6 h, cộng các vòng sửa. Tổng ~11–15 h, trong khi còn ~27 h (tính từ 09:00 05/12). **Khả thi nếu chạy liền**. Rủi ro lớn nhất là lần seed thật đầu tiên của TV-S. **Cần dự phòng**, thêm vào prompt:
   > "**Dự phòng:** sau CI-2 xanh, ghi `CORE READY sha=<sha CI-2> ci=<run>` (hóa đơn + D-7 + A + B + C). Nếu CI-3 chưa xanh lúc **06/12 08:00** ⟹ dừng, ghi `WAITING TV-S` + trạng thái. Điều phối chọn: (a) mở PR từ `CORE READY` sha, TV-S theo sau, `seed:reset` VPS bằng seed không MF-5; hoặc (b) chờ thêm. Nhánh chỉ thêm commit, nên sha CI-2 luôn dùng được."

## 2. Thứ tự sửa đề xuất

P-1, P-2, P-3 (D-7, viết thành điều kiện code) ⟹ P-4, P-5, P-6 (S6/E-3) ⟹ P-7, P-8 ⟹ thêm câu dự phòng ở §1.6 ⟹ các Minor. Sau khi sửa có thể giao Neon, không cần review lượt 2 nếu chỉ thay đúng các câu trên.

---

## Lượt 2 — `PROMPT-NEON-INVOICE-FINISH.md` (bản 1) + `PROMPT-NEON-TV-ALL.md` (bản 2), 05/12

Chỉ đọc. Đã kiểm trên `origin/feat/invoice-period-all` `e82c3406e`, `origin/dev` `a7ee43747`, các nhánh `feat/tv-*`. Worktree `D:/FPT/FALL2026/Code/invoice-all` đang sạch và theo `origin/feat/invoice-period-all`. `D:/FPT/FALL2026/Code/tv-all` chưa tồn tại (đúng, vì prompt sẽ tạo).

**Kết luận: không còn Critical. Còn 2 Important (L2-1, L2-2), đều ở F-13 của prompt hóa đơn. Prompt TV giao được sau khi sửa 3 Minor.**

### (a) Các P-x đã áp chưa

| P | Áp ở | Đúng? |
| --- | --- | --- |
| P-1, P-2, P-3 | INVOICE-FINISH bước 1 | **Đúng**: điều kiện viết thành code, dùng `SeatOccupancyHook.openAssignmentsOfPlans`, 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`, đủ chỗ đăng ký, K1⟹loại khác ghi D-n |
| P-4 … P-14 | TV-ALL LUẬT 5, 6, 8, 9, 10; bước 2, 3, 5, 6 | **Đúng đủ**: E-3 (a)–(c), `.env.seed.local`, cổng riêng, đo trước/sau, AC dòng 92, `--continue` exit 2, LUẬT số đếm, B7 chỉ khi `activitySeen=false`, `arch:routes`, luật commit, I-S1 cụ thể, tài liệu repo BE, run id, criss-cross, dự phòng `CORE READY` |

### (b) F-13: `planId` cho `INVOICE_TASK_*`

Đã kiểm:
- **Bộ dựng chữ dùng được.** `planId ⟹ 'PLAN'` có sẵn (`notification-text.types.ts:49`), nên `{planId:name}` hiện tên gói. Đoạn `[ … ]` đặt được **bên trong từng case** của `message.by 'subjectKind'` (`notification-texts-subscription.types.ts:353-420`), vì mỗi case là một chuỗi mẫu.
- **`PARAM_KEYS_BY_CODE` là danh sách khóa *được phép*, không phải khóa bắt buộc** (`inbox.policy.ts:24-29,404`). Thêm `planId` vào `:382-384` thì param vẫn tùy chọn.
- **`notification-text.absent.spec.ts` có bảng `MAY_BE_ABSENT`.** Phải thêm `INVOICE_TASK_OPENED/OVERDUE/UNASSIGNED: ['planId']` vào đó, theo mẫu `DEPARTMENT_SOFTWARE_PROPOSED: ['planId']` của chính file.
- **Không vi phạm tầng.** `requests` (T5) được đọc `catalog/public`.

Vấn đề:

- **L2-1 (Important).** `notifyOne` (`invoice-task-sweep.service.ts:302-…`) chỉ có `InvoiceTaskRow`. Bảng `invoice_tasks` **không có** `planId`, và prompt không nói lấy gói từ đâu. Coder dễ thêm cột/migration hoặc đọc từng tác vụ (N+1). Ngoài ra, câu "thuê bao/dòng thuê bao ⟹ gói của dòng" sai chủ thể: tác vụ là của **thuê bao** (`subjectKind 'SUBSCRIPTION'`), không phải của dòng. Câu thay:
  > "Đọc gói **một lần cho cả lượt** trong `notifyOpenTasks`, trước vòng `notifyOne`, rồi truyền vào `notifyOne` qua `Map<taskId, planId | null>`.
  > - `SUBSCRIPTION`: `SubscriptionPeriodApi.getPurchaseFacts(subscriptionIds)` ⟹ `.planId` (`catalog/public/subscription-period.api.ts:36`, `subscription-period.types.ts:148-150`; `requests` đã tiêm API này ở `purchase-invoice-missing-periods-query.service.ts:11`).
  > - `LICENSE_LOT`: `LicenseLotApi.findLotsByIds(lotIds)` ⟹ `.planId` (`license-lot.types.ts:27`; cùng hàm `InvoiceTaskRecipientService.loadContext` đang dùng).
  > - `REQUEST`: `access_requests.plan_id` qua repo của module `requests` (`requests.prisma:182`, cột có thể null), đọc theo lô `id IN (…)`.
  >
  > Không thêm cột, không thêm migration. `planId` null hoặc không đọc được ⟹ bỏ param."
- **L2-2 (Important, nghiệp vụ nhỏ).** Thuê bao có thể có **nhiều dòng khác gói** (`SubscriptionLine.planId`, `catalog.prisma:701`). Khi đó "Gói <gói chính>" nói thiếu, đúng loại mơ hồ khiến coder phải tự quyết. Câu thay:
  > "`SUBSCRIPTION`: chỉ gửi `planId` khi mọi dòng của thuê bao (`CatalogPricingApi.linesOfSubscriptions`) đều cùng `planId` với thuê bao, hoặc thuê bao không có dòng. Nhiều gói ⟹ bỏ param (giữ câu cũ)."

  Nếu điều phối muốn đơn giản hơn: "luôn dùng `Subscription.planId`". Chọn một trong hai và viết vào prompt.
- L2-3 (Minor). Thêm câu: "`INVOICE_TASK_UNASSIGNED` không có `paymentDate`; đặt đoạn `[ Gói {planId:name}.]` trong **từng** case `LICENSE_LOT`/`REQUEST`/`otherwise`, cả `vi` lẫn `en`. Catalogue `catalog/notifications.md` thuộc repo Docs, điều phối sửa."

### (c) N-2 gom khóa kỳ vào `invoice-task.policy.ts`

- **Không đỏ gate tầng.** Ba nơi gọi đều trong module `requests`. Chiều `purchase-invoice ⟹ invoice-task` **đã có**: `purchase-invoice/period-coverage/invoice-period-source.service.ts:5-11` import `../../invoice-task/invoice-period-source.types`. `invoice-task` không import `purchase-invoice`, nên không sinh vòng (`no-circular`). Không đụng `group-*` vì `invoice-task.policy.ts` ở gốc capability.
- **L2-4 (Minor).** Có **nơi thứ 4** dùng hàm này: `invoicePeriodKeyOf` được export ở `purchase-invoice-missing-periods-query.service.ts:69` và import ở `period-coverage/invoice-period-source.service.ts:13,33`. Câu thay:
  > "Bỏ export `invoicePeriodKeyOf` ở query service; cả 4 chỗ (`invoice-task-sweep.service.ts:35`, `invoice-task-reconcile.service.ts:22`, `purchase-invoice-missing-periods-query.service.ts:69` + các lời gọi `:323,362,381`, `period-coverage/invoice-period-source.service.ts:13,33`) gọi hàm mới `invoicePeriodKeyOf` ở `invoice-task/invoice-task.policy.ts`."

### (d) TV gốc `dev`, sau đó merge `dev` mang `20261227*`

- **Gate `migration-order` không đỏ.** Gate chỉ so với `scripts/verify/merged-migrations.txt` (không ai sửa). Mục cuối trong đó cũ hơn cả `20261227*` lẫn `20261228*`, nên cả hai đều là "mới" và chỉ cần sau mục cuối. CI dùng DB mới mỗi lần (`migrate deploy` từ đầu + `migrate diff --exit-code`), nên thứ tự áp là đúng thứ tự tên.
- **Trên `dev` và VPS:** hóa đơn vào `dev` **trước** TV, nên thứ tự áp đúng. Cách tách này còn **giải luôn M-A4** của review code.
- **L2-5 (Minor).** Có hai chỗ lệch thứ tự:
  1. DB local `tv-all` đã áp `20261228*` trước khi có `20261227*`. Câu thêm vào bước 4:
     > "Sau `git merge origin/dev`: dựng lại DB local (`docker compose -p tv-all down -v` rồi `up`, hoặc để `seed:reset` làm), **không** chạy `prisma migrate dev` trên DB đã có `20261228*`."
  2. Dự phòng (a) "mở PR từ `CORE READY`" mà PR hóa đơn **chưa** merge sẽ đảo thứ tự trên `dev`/VPS. Câu thêm vào dự phòng:
     > "(a) chỉ khi PR hóa đơn đã vào `dev`; nếu chưa, điều phối merge PR hóa đơn trước."

### (e) Hai chat song song

- **File.** Chỉ đụng nhau khi bước 4 (TV) merge `dev`.
  - F-13 sửa `inbox.policy.ts:382-384`, sát chỗ TV-B/TV-C thêm cuối. Danh sách xung đột "đã mô phỏng" ở bước 4 (làm trên `e82c3406e`) sẽ dài thêm: `inbox.policy.ts`, `openapi.json`, `test/support/openapi-example-route-codes-catalog.ts` (D-7), có thể cả `notification-text.absent.spec.ts`.
  - **L2-6 (Minor)**, câu thay:
    > "Danh sách là dự kiến trên sha cũ; gói hóa đơn có thêm D-7/F-13/N-2 ⟹ xung đột thêm ở `inbox.policy.ts` (giữ cả hai: khóa `planId` của F-13 + mã TV), file sinh chạy lại lệnh; ngoài các file đó ⟹ §5."
- **DB và cổng.** Chat hóa đơn không dùng DB. Chat TV dùng `-p tv-all` 55446/56386, không trùng `tv-seed` 55443/56383.
- **L2-7 (Minor).** `PORT` của API seed chưa nói. Mặc định 3000 có thể trùng API Owner đang chạy. Câu thay cho LUẬT 6:
  > "Chép `.env.seed.local.example` (có sẵn trong repo) thành `.env.seed.local` rồi điền: `NODE_ENV=development`, `ENVIRONMENT=LOCAL_TEST`, `DATABASE_URL=postgresql://app:app@127.0.0.1:55446/software_license_management`, `PORT=3046`, `REDIS_HOST=127.0.0.1`, `REDIS_PORT=56386`, hai mật khẩu ngẫu nhiên."
- **Log, nhánh, worktree:** khác nhau (`logs-invoice-finish.txt` / `logs-tv-all.txt`; `feat/invoice-period-all` / `feat/tv-all`). Chạy CI song song không sao.
- **L2-8 (Minor, TV-ALL bước 4).** "Trong lúc chờ làm trước phần S5 không cần gói hóa đơn ở bước 5" mơ hồ về thứ tự merge. Câu thay:
  > "Trong lúc chờ: được làm bước 5 (merge TV-S, I-S1, S5 chạy thật trên DB local) **trước** bước 4; khi PR hóa đơn vào `dev` thì làm bước 4 (merge `origin/dev`, giải thêm 4 file seed/gate theo E-7) rồi sang S6. S6 và CI-3 luôn sau bước 4."

### Thứ tự sửa

L2-1, L2-2 (F-13) ⟹ L2-4 ⟹ L2-5, L2-8 ⟹ L2-6, L2-7, L2-3. Sửa xong là giao được, không cần lượt 3.
