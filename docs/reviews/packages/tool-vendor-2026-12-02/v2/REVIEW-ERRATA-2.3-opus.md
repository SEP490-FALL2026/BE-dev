# REVIEW ERRATA 2.3 + PROMPT-TV-BAO + PROMPT-TV-OWNER — gói tool-vendor / MF-5 (reviewer độc lập, Opus, 04/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review: mức C/I/M, bằng chứng, cách sửa cụ thể, ưu tiên helper có sẵn);
> `superpowers:verification-before-completion` (mọi khẳng định có `file:dòng` tôi tự mở trong lượt này; điều chưa mở ghi **chưa xác minh**).
> Mapping CLAUDE.md: loại việc "Review trước khi Owner duyệt" ⟹ `code-review-and-quality`; không gọi agent con.
>
> **Đã đọc:** `v2/ERRATA-2.3.md`, `v2/PROMPT-TV-BAO.md`, `v2/PROMPT-TV-OWNER.md`, `v2/REVIEW-SPEC-2.2-opus.md` (toàn bộ), các đoạn liên quan của `SPEC-2.2.md`, `PLAN-2.2.md`,
> `PROMPT-TV-{A-bao,B,C,S}.md`, `coordinator/2026-12-04b/DECISIONS.md` (mục "Tool-vendor lượt 2"), `packages/invoice-period-2026-12-04/{PLAN,PROMPT-CHAT-A/B/C}.md` (L5B, DB), log `NOTE MD/logs-invoice-chat-C.txt`.
> Code: worktree `coord-1204` (= `origin/dev`, HEAD `a27783917`). Chỉ đọc; không chạy test/seed/CI; không commit. File duy nhất ghi: file này.

---

## 0. Kết luận

**GIAO SAU KHI SỬA — 0 C · 3 I · 7 M.**

ERRATA phủ **đủ** mọi mục của REVIEW §7 (bảng §1). Luật người nhập E-1 **làm được** chỉ bằng ghép hàm public có sẵn, không đụng vùng gói hóa đơn kỳ, và **giữ seed v5 xanh**:
cả 6 nguồn có người nhập = IT phụ trách thuê bao của đúng ứng dụng, thuê bao seed "cấp ghế" vào ngày seed chạy. E-2 giữ `'NO_ASSIGNMENT:OPEN': 1`. E-4 không sinh G1–G4.

Ba điểm I phải sửa trước khi giao:

- **I-1** E-3 chỉ cho TV-S sửa **khối số** MF-5 của `seed-rerun`, nhưng test đó dựng đồ thị `SeedCliModule` và gọi `runSeed` không có `allowlistSeed`/`collectorSeed` ⟹ bước collector/allowlist mới của TV-S không chạy được trong test (mọi bước phải `done`/`present`). Thêm vào đó số `catalog` (ngoài "khối MF-5") đổi chắc chắn.
- **I-2** Hướng dẫn DB: TV-A dùng DB mặc định chung (cùng máy với các chat gói hóa đơn kỳ), TV-C "đổi tên DB trong `.env`" trái LUẬT CỨNG 9 ("không mở `.env`"), và DB mới dễ gặp lỗi shadow P3006 mà chat L3 đã gặp.
- **I-3** Hai chat tuần tự đẩy TV-C sang ~T0+31 giờ. S6 lại chờ TV-C, nhưng chỉ có dự phòng cho L5B, không có dự phòng cho TV-C.

---

## 1. REVIEW §7 → ERRATA: phủ đúng chưa (câu 1)

| Mục §7 | ERRATA | Đánh giá |
| --- | --- | --- |
| SPEC 1: §5, R-16, AC-N1 | E-1 | **Đúng.** AC-N1 (`SPEC-2.2.md:403`) không được nhắc riêng (xem M-1) |
| SPEC 2: §10.4 GitHub ENG2 → TV-A | E-2 | Đúng ý. Bảng `SPEC-2.2.md:287` và câu `:293` "Việc này của lane TV-S" không được nhắc, mà luật thứ bậc dòng 3 lại nói "chỗ không nhắc ⟹ giữ 2.2" (M-1) |
| SPEC 3: §10.5, §17, R-14 `claude` K1 | E-4 | Đúng. Còn `SPEC-2.2.md:40` "không gói (R-14)" (M-1) |
| SPEC 4: §4.3 / §4.4 + §14.1 / operationId | M-1 / E-5 / M-4 | Đúng. Tôi đã kiểm cả 9 operationId trong `openapi.json` (mỗi tên 1 lần) và `@Get()` tại `vendor-account-discrepancies.controller.ts:48`, `out-of-process-cases.controller.ts:88` |
| SPEC 5: §7.1, §10.1, §10.2, §14 G | M-7, M-10, M-8, M-11 | Đúng (`seed-run.ts:29-43` khớp) |
| PLAN 1: File sở hữu TV-A + AC CI | E-2, E-1 (A10) | Đúng |
| PLAN 2: HĐ-13 | E-3 | Đúng ý, nhưng **thiếu phạm vi** (I-1) |
| PLAN 3, 4: File TV-C, HĐ-7, HĐ-10 | M-5, M-9, M-3 | Đúng |
| PLAN 5: ngày header | M-13 | Mới áp nửa: `REVIEW-APPLIED.md:1` đã có, còn `PLAN-2.2.md:3` vẫn ghi "2.2 (05/12)" (nit, gộp M-1) |
| PROMPT-TV-A / B / C / S | E-1, E-2, M-3, M-14 / M-1, M-2, E-5, M-17, E-7 / M-5, M-6, M-7, M-14 / E-1, E-2, M-8…M-12, M-16, E-3, E-4, E-7 | Đủ. Không mục nào áp sai nghĩa. Chỗ thiếu nằm ở I-1, M-2 |

---

## 2. Kiểm E-1 (câu 2) — **làm được, seed không 403**

- **Hàm có thật:** `CatalogApi.getSubscriptionsGrantingOn(day, tx?)` (`catalog/public/catalog.api.ts:305`) trả `RuleSubscription[]`, có `applicationId` (`catalog/public/catalog.types.ts:148-157`).
  Lọc theo: `status 'ACTIVE'`, chưa bị kỳ sau thay, `endDate ≥ day`, bỏ kỳ ghi trước (`catalog/subscription/subscription-granting.repo.ts:309-334`).
  `getSubscriptionResponsibleItAdmin` (`catalog.api.ts:310`) đọc `subscriptions.responsibleItAdminEmployeeId` (`subscription-facts.service.ts:194-196`). `getApplicationResponsibleItAdminId` ở `catalog.api.ts:325`.
- **Tầng/arch:** `usage.module.ts:5,94` đã import `CatalogModule`, `:8,96` đã import `IdentityAccessFacadeModule`. `vendor-source.service.ts` và `vendor-import.service.ts` đã dùng `CatalogApi`; `vendor-import/**` đã import từ `../vendor-source` (3 file).
  ⟹ Không thêm cạnh tầng. Provider mới trong `usage.module.ts` nằm trong hạn mức HĐ-5 (≤ 2 dòng).
- **Vùng cấm gói hóa đơn kỳ:** chỉ gọi, không sửa. Gói hóa đơn không đổi `grantingOn`, `notTakenOverOn`, `responsibleItAdminOf` (grep 4 file PLAN/PROMPT gói hóa đơn: chỉ T1a.3 **dùng** `getSubscriptionResponsibleItAdmin`).
  L5B chỉ lùi `createdAt` (T5B.1), không đổi `status`/`endDate`.
- **Seed, cả 6 nguồn đều khớp** (người nhập ở `fixture/shared-demo-v5/usage.ts`, chủ thuê bao ở `fixture/shared-demo-v5/catalog.ts`; tham số thứ 4 của `monthly` là `responsible`, `catalog-kit.ts:23-39`):

  | Nguồn | Người nhập (`usage.ts`) | Chủ thuê bao (`catalog.ts`) |
  | --- | --- | --- |
  | figma | ITA2 `:51` | ITA2 `:85` |
  | m365 | ITA1 `:69` | ITA1 `:80` |
  | jira | ITA1 `:89` | ITA1 `:97` |
  | adobe | ITA2 `:107` | ITA2 `:96` |
  | github | ITA1 `:118` | ITA1 `:92` |
  | chatgpt | ITA1 `:130` | ITA1 `:98` |

  - Người khai thuê bao là chủ thuê bao: `catalog.steps.ts:433-434` + `subscription.service.ts:240` `responsibleItAdminEmployeeId: actor.employeeId`.
  - Thuê bao "cấp ghế" vào ngày seed: `startDate` = 01/01 của năm, `endDate` ≥ max(30/12, D0+45) (`catalog.steps.ts:298-319`); bản nháp được hoàn tất ⟹ `ACTIVE` (`:459-466`).
    Bước gia hạn chạy **sau** `USAGE_STEPS` (`seed-steps.ts:144-145`).
  - ITA3 phụ trách cả 11 ứng dụng: `organization.ts:40`, `catalog.steps.ts:33-41,78`, `application.service.ts:168`. Bàn giao ITA3 → ITA1 **chưa** xác nhận trong seed (README v5 dòng 135).
  - Chạy lại: nguồn/import đã có ⟹ `present`, không POST (`usage.steps.ts:23-25,80`) ⟹ không gặp kiểm quyền.
  - Nguồn ChatGPT mới của TV-S (Members + Leaderboard) do ITA1 nhập, ITA1 cũng là chủ thuê bao Team ⟹ khớp.
- **Kết luận:** khẳng định ở E-1 `catalog.ts:80-98` **đúng cho cả 6 nguồn**. Một chi tiết nhỏ: `getSubscriptionsGrantingOn` vẫn tính thuê bao `ACTIVE` có `startDate` ở tương lai mà không phải kỳ gia hạn (theory, không đụng seed). Chấp nhận được vì đó là định nghĩa chung với luật G.

## 3. Kiểm E-2/E-3 (câu 3) — TV-A **giữ `seed-rerun` xanh**

- `seed-rerun` thuộc tập integration mặc định: `test/config/jest.integration.cjs` (`testRegex '\.integration-spec\.ts$'`, chỉ bỏ `_serial`), chạy ở `.github/workflows/ci.yml:268`. Mục "chưa xác minh" của REVIEW §8 nay đã xác minh.
- Hôm nay `'NO_ASSIGNMENT:OPEN': 1` là FIN1·Figma: hoạt động trước ngày cấp ghế. Vì GitHub chỉ là danh sách, dòng ENG2 không mở hồ sơ.
  Sau A8, ENG2·GitHub (không ghế, `seats.ts:27`) mở "Member on" ⟹ thành 2. E-2 bỏ dòng này ⟹ trở về 1. Spec cạnh file không đếm dòng này: `shared-demo-v5-usage.spec.ts:51-53` chỉ kiểm `rows.length > 0`; `vendor-files.spec.ts:53-61` không đếm.
- A8 áp cho **mọi** nguồn có `memberList: true` (M365, Jira, Adobe, GitHub, ChatGPT — `vendor-files.ts:51,107,145,235,259,278`). Tôi đã kiểm từng dòng:
  - M365: 8 dòng đều có ghế (`seats.ts:15`).
  - Jira: ITA1/ENGH/FIN1 có ghế (`:31`); ENG5 "Never" bị loại khỏi import; ENG2, DES2 được cấp hôm nay (R35…).
  - Adobe: DESH, ITA2 có ghế (`:29`); DES3 qua R38 `COMPLETED`.
  - ChatGPT: ITA1 có ghế (`:33`).
  - ⟹ Không mở thêm, **với điều kiện** "phủ" tính cả quyền đã kết thúc trong `[windowTo, hôm nay]`. Ví dụ ENG4·GitHub: ENG4 nghỉ đột ngột hôm nay (`usage.ts:174`), bước thu hồi chạy trước `USAGE_STEPS`. Nên thêm ca này vào test A8 (không phải phát hiện riêng).
- A6 ("`AUTH_ONLY` của `MEMBER_LIST` không vào `lastAuthOnlyDate`"): chỉ Adobe/GitHub/ChatGPT có `rowMeaning = MEMBER_LIST`. Cả ba là `POSITIVE_ONLY` và mỗi ứng dụng chỉ có nguồn đó ⟹ không kết luận G3/G4 được.
  `appeared` vẫn lấy từ `person.appeared` (`optimization/usage-rules/usage-assessment.policy.ts:182,214`) ⟹ `seatStates`/`ghostRecommendations` không đổi (theory, suy từ code; chưa chạy).
- A4, A1 (CHECK `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL)`), A7, A9 không đổi số seed.
- TV-B/TV-C: các job bị thay bằng mock trong test (`seed-rerun…:357-358`). Báo nghỉ dài của ENG5 còn `PENDING_VERIFICATION` (`notices.ts:10-16`) ⟹ C2 không dừng gì. Không thấy chỗ đổi số (theory).

## 4. Kiểm E-4 (câu 4) — **không ra G1–G4**

- Gói K1 không có thuê bao ⟹ `grantingOn` không trả gì ⟹ luật G không xét. `referencePrice` không bắt buộc cho K1 (`withReferencePrices` giữ nguyên K1, `catalog-kit.ts:51`).
  `planBody` tự gán `referenceCommitmentMonths 1` cho K1 (`catalog.steps.ts:114`). `firstPlanSchema` bắt buộc có gói (`application-intake.dto.ts:12,35`) — đúng lý do của E-4.
- Allowlist: `judgeApplication` không xét gói ⟹ `CLAUDE_CODE→claude` hợp lệ.
- Chỉ đổi một kỳ vọng ngoài khối E-3: `seed-rerun` `catalog: { applications: 10, plans: 13 }` (`:35`, đếm ứng dụng chưa ngừng ở `:205-208`) ⟹ **12 / 15** (`claude` + `antigravity`) — xem I-1.

---

## 5. Phát hiện

### Important

**I-1 — E-3 không đủ quyền để TV-S làm `seed-rerun` xanh** · *current* · trigger: TV-S merge (S6, CI `workflow_dispatch`)

- **Bằng chứng:**
  - `seed-rerun.integration-spec.ts:379-380` dựng `demo` từ `SeedCliModule`; `:143-149` gọi `runSeed({ args, secrets, accounts, stockTasks, fetch })`, không có `allowlistSeed`, `collectorSeed`.
  - Facade mới của TV-S nằm trong `SeedGraphModule` (`SPEC-2.2.md:252`). `seed-cli.module.ts` là vùng cấm (`PROMPT-TV-S.md:58`).
  - Test đòi mọi bước `done`/`present` (`:424`) và `datasetCounts` khớp `EXPECTED_COUNTS` (`:14` trong khối `it`).
  - ⟹ Nếu không nối `demo.get(LocalDemoAllowlistApi)`/`LocalDemoCollectorApi`, bước S4 sẽ đỏ hoặc phải bỏ qua. Khi bỏ qua, số đo của test khác `SEED-RUN.md` (vốn chạy qua lệnh thật có facade).
  - `catalog` (`:35`) 10/13 ⟹ 12/15 nằm ngoài danh sách khối MF-5 của E-3. Câu "mọi số MF-5 khác" không đủ rõ cho coder qua đêm.
  - M-16 thừa nhận ghế ChatGPT nền FIN1/DES1 có thể đổi đèn ngân sách. Khi đó `spendQueue`/`blockedByTheReserveCap` (`:52-53`) đổi, mà E-3 không cho sửa.
  - E-7 chưa báo xung đột ở chỗ L5B T5B.3 cũng sửa `seed-rerun` (thêm `invoiceTasks` vào cùng lời gọi `runSeed`).
- **Sửa (E-3, thay đoạn 1–2):**
  > "HĐ-13 (TV-S, sau rebase lên L5B) — TV-S được sửa trong `test/integration/installation/seed-rerun.integration-spec.ts`:
  > (a) dựng `demo` từ `SeedGraphModule` (thay `SeedCliModule`, `:379-380`) và thêm `allowlistSeed: demo.get(LocalDemoAllowlistApi), collectorSeed: demo.get(LocalDemoCollectorApi)` cuối lời gọi `runSeed` (`:143-149`), giữ trường của L5B;
  > (b) khối MF-5 của `EXPECTED_COUNTS` (`devices`, `devicesByState`, `usageSources`, `usageImports`, `ghostRecommendations`, `seatStates`, `vendorAccountReview`, `collectedUsageByTool`) **và** `catalog.applications` 10 ⟹ 12, `catalog.plans` 13 ⟹ 15;
  > (c) số khác đổi **vì TV-S** (vd `spendQueue`, `blockedByTheReserveCap`) ⟹ được sửa, ghi D-n + lý do trong `SEED-RUN.md`.
  > Số lấy từ chính lần chạy CI của test này, đối chiếu `SEED-RUN.md`; lệch ngoài (c) ⟹ `WAITING`.
  > Facade mới mỗi transaction ≤ 40 câu lệnh (`MAX_STATEMENTS_PER_TRANSACTION`, `:121`)."

  Thêm vào E-7: "`seed-rerun` `runSeed(...)` và dựng `demo`: L5B thêm `invoiceTasks`, TV-S thêm 2 facade + `SeedGraphModule` ⟹ giữ cả hai".

**I-2 — Hướng dẫn DB cho TV-A/TV-C (và tv-b) không an toàn và mâu thuẫn LUẬT CỨNG 9** · *current* (văn bản) / *theory* (va chạm DB) · trigger: A1 (migration đầu tiên của chuỗi), bước 5 TV-C

- **Bằng chứng:**
  - TV-A chép `.env` của `BE-dev-software-license-management` (`PROMPT-TV-A-bao.md:40`). Các chat gói hóa đơn kỳ cũng chép đúng file đó (`packages/invoice-period-2026-12-04/PROMPT-CHAT-{A,B,C}*.md:38`) và chạy trên **cùng máy** (log ở `D:/FPT/FALL2026/NOTE MD/`).
    `.env.example:45` để `DATABASE_URL` trống ⟹ nếu `.env` cũng trống thì rơi về `LOCAL_DATABASE_URL` (`src/infrastructure/config/database-url.ts:7`).
    ⟹ Migration `20261228*` của TV-A vào DB chung với migration `20261227*` của L3/L1a hoặc DB dev của Owner. `prisma migrate dev` thấy migration đã áp mà nhánh không có ⟹ đòi reset (LUẬT 11 cấm) ⟹ kẹt ngay A1, đầu chuỗi.
  - Chat L3 đã tránh bằng **container riêng** `invoice-l3-postgres` `127.0.0.1:55433/invoice_l3`, nhưng gặp **P3006 shadow** trên DB mới (`NOTE MD/logs-invoice-chat-C.txt` dòng 6).
  - `PROMPT-TV-BAO.md:44` "đổi tên DB trong `.env` của `tv-c`" và `PROMPT-TV-OWNER.md:44` "tên DB khác trong `.env`" buộc phải mở `.env`. Điều đó trái LUẬT 9 "**không** mở/in" (`PROMPT-TV-C.md:52`, `PROMPT-TV-B.md:56`); `.env` chứa `AUTH_ACCESS_TOKEN_SECRET`, `AI_SERVICE_TOKEN`… (`.env.example:63,138`).
  - Chạy `pnpm db:migrate:dev` không `--create-only` sau khi đã sửa `prisma/models/*` sẽ tạo migration theo giờ thật và áp luôn ⟹ trái LUẬT 11.
- **Sửa (thay `PROMPT-TV-BAO.md:43-44` và câu tv-b ở `PROMPT-TV-OWNER.md:44`):**
  > "Mỗi lane có migration dùng **container riêng**, tạo ngay sau khi tạo worktree, **trước** khi sửa `prisma/models/*`:
  > `POSTGRES_PORT=55441 docker compose -p tv-a up -d --wait postgres` (TV-C: `-p tv-c`, `55442`).
  > Mọi lệnh Prisma/jest cần DB chạy với biến môi trường đặt ngay trên dòng lệnh, **không mở/sửa `.env`**:
  > `DATABASE_URL=postgresql://app:app@127.0.0.1:55441/software_license_management pnpm db:migrate:deploy` (đưa DB lên mức `origin/dev`), rồi 4 bước LUẬT 11 với cùng tiền tố.
  > (`prisma.config.ts` nạp dotenv không ghi đè biến đã có; `app:app` là mặc định công khai của `compose.yaml`.)
  > Gặp P3006 ở shadow DB ⟹ làm theo cách L3 đã ghi trong `PROGRESS-L3.md` (chỉ trên container của bạn) hoặc `WAITING`.
  > TV-B không có migration ⟹ không cần DB riêng nếu `pnpm jest <file>` không cần DB; cần thì dùng `-p tv-b` cùng cách trên."

  Với TV-S, thêm cổng Redis vì API cần Redis: `POSTGRES_PORT=55443 REDIS_PORT=56383 docker compose -p tv-seed up -d --wait` (`compose.yaml:12,24`).

**I-3 — Lịch hai chat: TV-C trễ ~12 giờ so PLAN, S6 chờ TV-C nhưng không có dự phòng** · *current* (từ số giờ của PLAN) · trigger: TV-C chưa merge lúc gần 06/12 08:00

- **Bằng chứng:**
  - PLAN tính TV-C song song, sẵn ~T0+19 (`PLAN-2.2.md:63`). Theo E-0 + `PROMPT-TV-BAO.md:30-40`, TV-C chỉ bắt đầu sau `LANE TV-A DONE`: 16 h + CI 1 h + C1–C5, C7 12 h + CI 1 h + C6/CI ~1,75 h ⟹ **~T0+31 h**.
  - Chat Owner: TV-B 10,75 h + CI + TV-S S1–S5 ~15,5 h + B7 ~1,75 h ⟹ ~T0+29 h, rồi S6 4 h **sau** TV-A/B/C + L5B merge (`PROMPT-TV-OWNER.md:39`).
  - Dự phòng chỉ có cho L5B (`:41`). Câu "đường găng ~T0+29" và "5 lane chạy song song thật" (`PLAN-2.2.md:59-65`) không còn đúng; E-0 không cập nhật.
  - Nếu TV-C merge **sau** TV-S, luật C3/C4/C6 có thể đổi `ghostRecommendations`/`seatStates` ⟹ CI TV-C đỏ ở `seed-rerun`. Không ai được giao sửa (E-3 chỉ giao TV-S).
- **Sửa (E-0 thêm 2 gạch; `PROMPT-TV-OWNER.md:41` và `PROMPT-TV-BAO.md` §3 thêm tương ứng):**
  > "Đường găng hai chat ~T0+31–35 h. Bảo **được bắt đầu TV-C (bước 5) ngay khi TV-A đã push A10 và CI đang chạy**, không chờ `LANE TV-A DONE`.
  > Dự phòng: TV-C chưa merge lúc 06/12 06:00 ⟹ điều phối chọn (a) TV-S đo S6 trên `dev` hiện có rồi merge; TV-C merge sau và **TV-C sửa khối MF-5 của `seed-rerun`** theo số CI của mình (HĐ-13 chuyển cho lane merge cuối), ghi D-n; hoặc (b) hoãn C6/C3 sang sau demo.
  > Điều phối báo phương án cho cả hai chat."

### Minor

| Mã | Khả năng | Phát hiện · bằng chứng | Sửa |
| --- | --- | --- | --- |
| M-1 | current | Luật thứ bậc `ERRATA-2.3.md:3` "Chỗ không nhắc ⟹ giữ bản 2.2" để lại các câu SPEC/PLAN trái ERRATA: `SPEC-2.2.md:25` (N "chỉ IT phụ trách ứng dụng"), `:40` (`claude` không gói), `:287`/`:293` (dòng ENG2 "của lane TV-S"), `:403` AC-N1, `:418-421` (operationId cũ); `PLAN-2.2.md:3` "2.2 (05/12)", `:53-59` "chat mới"/"5 lane song song" | Thay dòng 3: "file này thắng SPEC/PLAN 2.2 và 4 prompt lane; **mọi câu khác trái E-0…E-7 cũng thua** (vd SPEC dòng 25, 40, 287, 293, 403, 418-421; PLAN dòng 3, 53-59)" |
| M-2 | current | M-3 + AC A10 (`PROMPT-TV-BAO.md:51`) bắt "`FindingView` không có `memberOn`/`activitySeen`" (dùng `Omit`). Nhưng API đi qua `findingToWire` (`usage/identity/identity.controller.ts:80,274`) và `findingSchema` strict (`identity.dto.ts:75-85`); `FindingRecord` vốn đã có `organizationId`, `lastImportId` mà không ra wire. `identity-query.service.ts` (nơi khai `FindingView`) **không** thuộc File sở hữu TV-A (`PLAN-2.2.md:102`) | M-3 vế TV-A thay bằng: "không thêm 2 trường vào `findingToWire` và `findingSchema`; `FindingView` giữ nguyên". AC A10 tương ứng: "`usageNoAssignmentFindingList` trong `openapi.json` không đổi" |
| M-3 | current | E-1 chưa nói "hôm nay" tính bằng gì, chưa nói kiểm trong transaction nào. `details.responsibleEmployeeId`: ERRATA/SPEC ghi "null khi không có", AC A9 cũ (`PROMPT-TV-A-bao.md:109`) ghi "ứng dụng không IT dùng được ⟹ null" — hai luật khác nhau | E-1 thêm: "`today` = ngày nghiệp vụ như luật G (`businessDateAt(now, múi giờ tổ chức)`); confirm/cancel kiểm trong transaction của lệnh. `responsibleEmployeeId` = IT phụ trách ứng dụng nếu người đó dùng được, ngược lại `null` (theo AC A9)". Ca "thuê bao hết cấp ghế" trong test: dùng thuê bao bản nháp (`DRAFT`) hoặc đã kết thúc |
| M-4 | current | `PROMPT-TV-OWNER.md:38` "rebase TV-B (vd sau L1b)" ngược thứ tự merge TV-B ⟹ L1b (`:9`) | Đổi ví dụ thành "vd sau khi L1a hoặc TV-A merge" |
| M-5 | theory | Dự phòng L5B (`PROMPT-TV-OWNER.md:41`, `PLAN-2.2.md:67`) cho TV-S merge **trước** L5B. Khi đó L5B (gói hóa đơn, chat Neon1) rebase lên các file chung `seed.command.ts`, `seed-run.ts`, `module-graph.gate-spec.ts`, `seed-rerun` mà prompt của họ không biết | E-7 thêm: "Nếu dự phòng L5B xảy ra, điều phối gửi CHAT-A (L5B) đúng các dòng E-7 theo chiều ngược lại: giữ `SeedGraphModule`, 2 facade, khối MF-5" |
| M-6 | current | `PROMPT-TV-BAO.md:42` kiểm merge bằng `git log … | grep -i "tv-chatgpt\|TV-A"`: commit merge/squash có thể không chứa chuỗi đó ⟹ coder tưởng chưa merge | Chỉ dùng `gh pr list --state merged --head feat/tv-chatgpt-window --json number,mergedAt` |
| M-7 | current | `PROMPT-TV-BAO.md` §1 và `PROMPT-TV-OWNER.md` §1 không trỏ log L3 về P3006 và cách dùng container riêng — cùng máy, cùng repo | Thêm một dòng: "Tham khảo `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-C.txt` (container riêng, P3006)" — gộp khi sửa I-2 |

---

## 6. Hai prompt mới có tự đủ không (câu 5)

| Kiểm | PROMPT-TV-BAO | PROMPT-TV-OWNER |
| --- | --- | --- |
| Đường dẫn tuyệt đối, thứ tự đọc (ERRATA trước) | có | có (+ PLAN gói hóa đơn cho L5B) |
| Skill Preflight | trỏ bảng §1 của prompt lane + câu M-14 | trỏ bảng §1 của 2 prompt lane |
| Lịch tuần tự, điểm chờ đúng phụ thuộc (B7/C6/S5 sau TV-A; S6 sau A/B/C + L5B) | đúng, không ngược | đúng; ví dụ rebase sai (M-4) |
| Mâu thuẫn với prompt lane cũ | câu "5 lane/chat riêng" đã bị vô hiệu (dòng 24 + dòng đầu mỗi prompt lane) | như trên (dòng 23) |
| DB/worktree an toàn | **không** — I-2 | **chưa đủ** — I-2 (tv-b `.env`, Redis TV-S) |
| Dự phòng trễ | thiếu cho TV-C (I-3) | thiếu cho TV-C (I-3), chiều ngược L5B (M-5) |
| Kỳ vọng `seed-rerun` | A10 đúng (không sửa, đỏ do lane ⟹ sửa code) | E-3 thiếu phạm vi (I-1) |

## 7. Danh sách sửa ngắn

1. **E-3** (+ `PROMPT-TV-OWNER.md` §4 S6, E-7): cho TV-S sửa phần dựng `demo`/`runSeed` của `seed-rerun`, số `catalog` 12/15, số khác đổi vì TV-S (kèm D-n); báo xung đột `runSeed` với L5B (I-1).
2. **DB:** container riêng cho mỗi lane có migration, `DATABASE_URL` đặt ngay trên dòng lệnh (không mở `.env`), `db:migrate:deploy` trước khi sửa schema, cảnh báo P3006, Redis riêng cho TV-S (I-2, M-7).
3. **E-0 + 2 prompt:** đường găng mới; cho TV-C bắt đầu khi CI TV-A đang chạy; dự phòng khi TV-C trễ và chọn lane nào sửa `seed-rerun` (I-3).
4. **Dòng 3 ERRATA:** thêm câu "mọi câu trái E-n đều thua", kèm danh sách dòng SPEC/PLAN (M-1).
5. M-3/A10: bỏ yêu cầu `Omit` ở `FindingView`, thay bằng "không đổi `findingToWire`/`findingSchema`" (M-2). E-1: "hôm nay", transaction, luật `null` (M-3). Ví dụ rebase (M-4), dự phòng L5B chiều ngược (M-5), cách kiểm merge (M-6).

## 8. Chưa xác minh

- Lỗi shadow P3006 có tái hiện trên container mới của TV-A/TV-C không — tôi chỉ dựa vào log L3, chưa đọc `PROGRESS-L3.md`.
- `.env` của `BE-dev` có đặt `DATABASE_URL` không — không mở theo luật.
- Ghế ChatGPT nền FIN1/DES1 có thật làm đổi `spendQueue` không (M-16).
- A8 với ENG4·GitHub (quyền kết thúc hôm nay) — phụ thuộc cách TV-A viết truy vấn "phủ".
- Không chạy test, gate, seed hay CI.
