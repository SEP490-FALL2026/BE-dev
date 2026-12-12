# ERRATA 2.3 — SPEC/PLAN 2.2 gói tool-vendor / MF-5 (04/12/2026)

> **Thứ bậc:** file này **thắng** `SPEC-2.2.md`, `PLAN-2.2.md` và 4 prompt lane `PROMPT-TV-{A-bao,B,C,S}.md`. **Mọi câu khác trái E-0…E-8 cũng thua**, kể cả khi không được nhắc tên
> (vd SPEC 2.2 dòng 25, 40, 287, 293, 403, 418-421; PLAN 2.2 dòng 3, 53-59). Chỗ không trái ⟹ giữ bản 2.2.
> Review file này: `REVIEW-ERRATA-2.3-opus.md` (0 C · 3 I · 7 M) — đã áp hết vào bản hiện tại.
> Nguồn: review lượt 2 `REVIEW-SPEC-2.2-opus.md` (1 C · 3 I · 17 M; điều phối đã tự đọc code kiểm C-1) + câu Owner 04/12 (DECISIONS mục "Tool-vendor lượt 2").
> **Bảng R-n thật** (R-1…R-26 của lượt 1) nằm cuối `SPEC-2.2.md`; `REVIEW-APPLIED.md` là bảng của lượt review cũ dẫn tới SPEC 2.0.

## E-0. Người làm (Owner 04/12)

- **Hai chat thay năm:** chat **Bảo** = TV-A rồi TV-C (`PROMPT-TV-BAO.md`); chat **Owner** = TV-B rồi TV-S (`PROMPT-TV-OWNER.md`). Mỗi lane vẫn **một nhánh, một worktree, một PR** như PLAN 2.2;
  thứ tự merge giữ: L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ TV-A ⟹ TV-B ⟹ L1b ⟹ TV-C ⟹ L4 ⟹ L5B ⟹ TV-S.
- **Đường găng hai chat ~T0+31–35 h** (thay "~T0+29", "5 lane chạy song song thật" của PLAN 2.2). Bảo **được bắt đầu TV-C ngay khi TV-A đã push A10 và CI đang chạy**, không chờ `LANE TV-A DONE`.
- **Dự phòng TV-C trễ:** TV-C chưa merge lúc 06/12 06:00 ⟹ điều phối chọn và báo cả hai chat: (a) TV-S đo S6 trên `dev` hiện có rồi merge; TV-C merge sau và **TV-C sửa khối MF-5 của `seed-rerun`** theo số CI của mình
  (HĐ-13 chuyển cho lane merge cuối), ghi D-n; hoặc (b) hoãn C3/C6 sang sau demo.
- **TV-T (Tool-SEP) chuyển sau demo.** SPEC §11 và `PROMPT-TV-T-tool.md` không giao trước demo. Demo không nhắc các câu tài liệu Tool đang sai (`USER_GUIDE_VI.md`, `README.md`…).

## E-1. Phần N — người được nhập file vendor (C-1, Owner chọn "ứng dụng HOẶC thuê bao")

Thay đoạn 2 của SPEC §5 và dòng R-16 bảng R-n:

- Người được làm = IT Admin **dùng được** (`IdentityAccessApi.findUsableItAdminEmployeeIds`) **và** là **một trong**: (a) IT phụ trách ứng dụng (`CatalogApi.getApplicationResponsibleItAdminId(applicationId)`);
  (b) IT phụ trách một **thuê bao còn cấp ghế hôm nay** của ứng dụng đó: `CatalogApi.getSubscriptionsGrantingOn(today)` lọc `applicationId` ⟹ `CatalogApi.getSubscriptionResponsibleItAdmin(subscriptionId)` từng thuê bao.
  **Không** thêm/sửa hàm trong `catalog/**` (vùng gói hóa đơn kỳ) — chỉ ghép hai hàm public có sẵn, ở một policy/service mới trong `usage/vendor-source/` hoặc `usage/vendor-import/`.
- Lỗi giữ: 403 `USAGE_SOURCE.NOT_RESPONSIBLE` / `USAGE_IMPORT.NOT_RESPONSIBLE`; `details.responsibleEmployeeId` = IT phụ trách **ứng dụng** nếu người đó dùng được, ngược lại `null` — một giá trị, không đổi sang danh sách.
- `today` = ngày nghiệp vụ theo múi giờ tổ chức, cùng cách các luật G đang tính (`businessDateAt` hoặc hàm tương đương có sẵn trong repo); confirm/cancel kiểm trong transaction của lệnh.
  Ca test "thuê bao hết cấp ghế": dùng thuê bao bản nháp (`DRAFT`) hoặc đã kết thúc.
- **Sự thật seed (thay câu sai của R-16):** mọi ứng dụng seed do NV-ITA3 tạo ⟹ ITA3 phụ trách cả 11 ứng dụng (`catalog.steps.ts:33-41,78`, `organization.ts:40`, `application.service.ts:168`);
  người nhập hiện tại ITA1/ITA2 **là IT phụ trách thuê bao** (M365/Jira/GitHub/ChatGPT = ITA1, Figma/Adobe = ITA2 — `shared-demo-v5/catalog.ts:80-98`) ⟹ với luật (a)∨(b) **seed không phải sửa người nhập**.
  PROMPT-TV-S S2 câu "`importer` mỗi nguồn = IT phụ trách ứng dụng (§5)" **bỏ**; AC S2 "importer = IT phụ trách" đổi thành "importer = IT phụ trách ứng dụng hoặc thuê bao còn cấp ghế".
- **TV-A thêm AC A9:** ca (b) — IT phụ trách thuê bao, không phụ trách ứng dụng ⟹ 2xx; IT không phụ trách cả hai ⟹ 403 + `details.responsibleEmployeeId`; thuê bao hết cấp ghế ⟹ người phụ trách nó 403.
  **AC A10 thêm:** CI `workflow_dispatch` (chạy toàn bộ integration, gồm `test/integration/installation/seed-rerun.integration-spec.ts`) **xanh**.

## E-2. Dòng GitHub ENG2 chuyển sang TV-A (C-1)

- TV-A, **cùng commit A8**, bỏ **một dòng** `row('NV-ENG2', null)` ở nguồn GitHub trong `src/cli/seed/fixture/shared-demo-v5/usage.ts` (ngoại lệ duy nhất của TV-A trong `src/cli/seed/**`;
  lý do: A8 mở `NO_ASSIGNMENT` "Member on" cho ENG2 ⟹ `seed-rerun` `'NO_ASSIGNMENT:OPEN': 1` thành 2). Sửa spec fixture cạnh file nếu nó đếm dòng này.
- PROMPT-TV-S S2: **bỏ** việc "bỏ `row('NV-ENG2', null)` ở nguồn GitHub" (TV-A đã làm). PLAN "File sở hữu" TV-A thêm dòng ngoại lệ này.
- **Mở rộng (Owner 04/12, câu hỏi của Bảo):** cùng commit A8, TV-A bỏ thêm `row('NV-DES2', null)` ở nguồn **Jira** (`usage.ts:96`) — R45 DES2·Jira cấp thất bại nên DES2 không có tài khoản ở hãng; sửa chú thích `usage.ts:23` (chỉ ENG2 giữ ghế cấp hôm nay). `seed-rerun` giữ `'NO_ASSIGNMENT:OPEN': 1`. TV-S không làm lại dòng này.

## E-3. `seed-rerun.integration-spec.ts` — HĐ-13 mới (I-1)

- **HĐ-13 (TV-S, sau rebase lên L5B)** — TV-S được sửa trong `test/integration/installation/seed-rerun.integration-spec.ts`:
  (a) dựng `demo` từ `SeedGraphModule` (thay `SeedCliModule`, `:379-380`) và thêm `allowlistSeed: demo.get(LocalDemoAllowlistApi), collectorSeed: demo.get(LocalDemoCollectorApi)` cuối lời gọi `runSeed` (`:143-149`), giữ trường của L5B;
  (b) khối MF-5 của `EXPECTED_COUNTS` (`devices`, `devicesByState`, `usageSources`, `usageImports`, `ghostRecommendations`, `seatStates`, `vendorAccountReview`, `collectedUsageByTool`) **và** `catalog.applications` 10 ⟹ 12, `catalog.plans` 13 ⟹ 15;
  (c) số khác đổi **vì TV-S** (vd `spendQueue`, `blockedByTheReserveCap`) ⟹ được sửa, ghi D-n + lý do trong `SEED-RUN.md`.
  Số lấy từ chính lần chạy CI của test này, đối chiếu `SEED-RUN.md`; lệch ngoài (c) ⟹ `WAITING`. Facade mới mỗi transaction ≤ 40 câu lệnh (`MAX_STATEMENTS_PER_TRANSACTION`, `:121`).
- Bỏ file này khỏi "vùng cấm (a)" và LUẬT 5 của PROMPT-TV-S **chỉ** cho (a)–(c).

## E-4. Ứng dụng `claude` có một gói K1 (I-2, Owner chọn)

- Thay R-14 và SPEC §10.5/§17: ứng dụng `claude` "Claude" (Anthropic, _Trợ lý AI_) có **một gói K1** `claude-code` "Claude Code", **không thuê bao, không ghế** (đúng mẫu `antigravity`) ⟹ không ra G1–G4.
  Lý do: `POST /applications` bắt buộc `plan` (`catalog/application-intake/application-intake.dto.ts:19-35`). Vẫn đúng DECISIONS "không gói Claude Team, không ghế".
- PROMPT-TV-S S3: bỏ "**không gói** (R-14; API từ chối … dừng phần này, D-n)"; AC S3 `claude` 0 gói ⟹ `claude` **1 gói K1, 0 thuê bao**. Bỏ dòng "chưa xác minh" về ứng dụng không gói ở SPEC §17.

## E-5. Super Admin chỉ đọc 2 route danh sách (I-3)

- SPEC §4.4, §14.1, PROMPT-TV-B B3 + AC B3: Super Admin thêm vai **chỉ** ở `GET /vendor-account-discrepancies` và `GET /out-of-process-cases` (`@Get()` danh sách,
  `vendor-account-discrepancies.controller.ts:48`, `out-of-process-cases.controller.ts:88`). **Không** có và **không thêm** route `GET …/{id}`. AC B3: Super Admin `GET` hai danh sách ⟹ 200; `POST …` ⟹ 403.

## E-6. Minor (sửa theo chỗ)

| Mã | Sửa | Lane |
| --- | --- | --- |
| M-1 | §4.3 chỉ áp hồ sơ `NO_ASSIGNMENT` (hồ sơ `UNMATCHED_IDENTITY` luôn `employeeId = null`, `vendor-account-intake.service.ts:64`). B2: `upsertMany` (`vendor-account-review.repo.ts:38-66`) trả `{ id, source, employeeId, inserted }[]` bằng `RETURNING id, …`; người gọi cũ dùng số đếm thì đếm lại từ mảng | TV-B |
| M-2 | B1 hồ sơ ngoài quy trình: không có `employeeId` (`prisma/models/usage.prisma:485-507`) ⟹ người của ca = `employeeId` của hồ sơ `discrepancyId` của ca (đọc sau `lockCase`) | TV-B |
| M-3 | HĐ-10: TV-B B7 đọc **trường model Prisma** `memberOn`, `activitySeen` (intake đọc dòng Prisma, `vendor-account-review.repo.ts:290-295`). TV-A A8: **không** thêm 2 trường vào `findingToWire` (`usage/identity/identity.controller.ts:80,274`) và `findingSchema` (`identity.dto.ts:75-85`); `FindingView` giữ nguyên ⟹ `usageNoAssignmentFindingList` trong `openapi.json` không đổi | TV-A, TV-B |
| M-4 | §14.1 operationId đúng: `usageSourceListOfContract`, `usageEmployeeSoftwareList`/`usageEmployeeSoftwareGet`, `ghostSeatDecisionCreate` | TV-A (AC A10) |
| M-5 | TV-C "File sở hữu" thêm `optimization/optimization.module.ts`, `optimization/decision/decision.types.ts`. C2: `enterQueue` cần `departmentId` = phòng hiện tại (`getEmployeePlacement`) và `returned = returnCount === 1`, như `resumeOne` (`decision-transfer.service.ts:146-157`); đổi cờ trên hàng đã `PAUSED` bằng `repo.update` (không `transition PAUSED→PAUSED`), không audit thêm; thứ tự: ghế đã hết ⟹ đóng `TRANSFER_SEAT_REVOKED` **trước** khi xét nghỉ dài | TV-C |
| M-6 | C6: một biến `verdict` cho ghế K1, dùng ở cả 3 chỗ (`evidenceGateOf` `usage-rules-seat.service.ts:126`, `assessSeat` `:203-209`, `consideredFrom`) | TV-C |
| M-7 | §7.1 + C5: nhóm tham số `REVOCATION_DUE_WORKING_DAYS` = **`PROVISIONING`** (`parameter-definitions.policy.ts:12,203`) | TV-C |
| M-8 | §10.2 T2 = **NV-DES2** (người ngoài ENG chưa có M365 duy nhất còn trống vai demo). Nếu Super Admin xác minh báo nghỉ N04 của DES2 trong demo, khuyến nghị đóng theo nghỉ việc — đó là lời kể đúng. T3 gợi ý ITA1 hoặc DESH | TV-S |
| M-9 | Bước `machine-account.steps.ts` (T1) và nghỉ dài (T2) chạy **trước** `USAGE_STEPS` (`seed-steps.ts:138,144`), không thêm cuối danh sách; HĐ-7 "bước mới cuối nhóm" đọc là "cuối nhóm của nó, trước `USAGE_STEPS` khi là bẫy" | TV-S |
| M-10 | `DemoRunInput` ở `src/cli/seed/seed-run.ts:29-43` (không ở `demo-run.types.ts`); `allowlistSeed?`, `collectorSeed?` thêm cuối ở đó | TV-S |
| M-11 | AC-G4: `DEMO_DATASET.COLLECTION_BACKDATED` ×6, `.ALLOWLIST_PUBLISHED_AS_OF` ×1, `.LAST_ACCEPTED_SET` ×1. AC-G1 "chạy lại thật sáng hôm sau" **không** là điều kiện `LANE TV-S DONE` — điều phối chạy 07/12 sáng | TV-S |
| M-12 | S5 header thật Leaderboard/Members: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/SPEC.md` §11.5 (dòng 470-475) | TV-S |
| M-13 | `REVIEW-APPLIED.md` thêm dòng đầu trỏ bảng R-n cuối `SPEC-2.2.md`; ngày PLAN 2.2 là 04/12 | điều phối |
| M-14 | Skill repo `create-migration` dòng 20 (`--name` không `--create-only`) và dòng 34 (`merged-migrations.txt`) **thua** LUẬT CỨNG 10/11 | TV-A, TV-C |
| M-15 | (theory) người nhập kiểm soát nội dung tệp; route định danh chưa kiểm "hồ sơ về mình" ⟹ SPEC §15 sau demo | sau demo |
| M-16 | S5: spec fixture tính trước đèn ngân sách DES/FIN/ITO khi thêm ghế ChatGPT Team FIN1, DES1 (625.000/tháng); S6 chỉ xác nhận | TV-S |
| M-17 | PROMPT-TV-B LUẬT 3 thêm "+ `details.reason`/`details.fields` khi SPEC nêu"; LUẬT 9 thêm "không thì dừng, báo điều phối" | TV-B |

## E-7. Xung đột rebase báo trước

- **TV-S với L5B:** `seed.command.ts:58-69` — TV-S đổi `graph:` sang `SeedGraphModule`, L5B thêm `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)` cùng object ⟹ giữ cả hai (`SeedGraphModule` chứa `SeedCliModule` nên `app.get` của L5B vẫn chạy);
  `test/gates/module-graph.gate-spec.ts` (`:657-670` L5B thêm `CatalogLocalSeedFacadeModule`; cả hai thêm `import` đầu file) ⟹ giữ cả hai; `seed-run.ts` `DemoRunInput` và `demo-run.types.ts` — cùng thêm trường cuối ⟹ giữ cả hai.
  `seed-rerun.integration-spec.ts` — dựng `demo` và lời gọi `runSeed(...)`: L5B thêm `invoiceTasks`, TV-S thêm 2 facade + `SeedGraphModule` ⟹ giữ cả hai.
- **Dự phòng L5B xảy ra (TV-S merge trước L5B):** điều phối gửi CHAT-A (L5B) đúng các dòng trên theo chiều ngược lại — giữ `SeedGraphModule`, 2 facade, khối MF-5.
- **TV-B với TV-C:** `notification-texts-licensing.types.ts` do cả hai thêm ⟹ lane rebase sau giữ cả hai.

## E-8. DB local cho từng lane (thay hướng dẫn DB của 2 prompt chat; không mở `.env`)

- Mỗi lane cần DB dùng **container riêng**, tạo ngay sau khi tạo worktree, **trước** khi sửa `prisma/models/*`:
  TV-A `POSTGRES_PORT=55441 docker compose -p tv-a up -d --wait postgres`; TV-C `-p tv-c`, `55442`; TV-B (chỉ khi `pnpm jest <file>` cần DB) `-p tv-b`, `55444`;
  TV-S (cần cả Redis cho API) `POSTGRES_PORT=55443 REDIS_PORT=56383 docker compose -p tv-seed up -d --wait`.
- Mọi lệnh Prisma/jest/seed cần DB chạy với biến đặt **ngay trên dòng lệnh**, **không mở/sửa `.env`** (LUẬT 9): vd
  `DATABASE_URL=postgresql://app:app@127.0.0.1:55441/software_license_management pnpm db:migrate:deploy` (đưa DB lên mức `origin/dev`), rồi 4 bước LUẬT 11 với cùng tiền tố.
  (`prisma.config.ts` nạp dotenv không ghi đè biến đã có; `app:app` là mặc định công khai của `compose.yaml`.)
- Gặp **P3006** ở shadow DB (nguyên nhân: migration cũ `20261029100800_change_announcements_zone_and_yearly_counters` JOIN `"_prisma_migrations"` dòng 17, 27, 36; shadow DB tạo từ `template1` chưa có bảng này)
  ⟹ cách L3 đã làm (`packages/invoice-period-2026-12-04/PROGRESS-L3.md`): tạo bảng metadata **rỗng** trong `template1` của **container của mình**, không sửa migration cũ:
  `docker compose -p <tv-a|tv-c|…> exec -T postgres psql -U app -d template1 -c 'CREATE TABLE IF NOT EXISTS "_prisma_migrations" (id VARCHAR(36) PRIMARY KEY NOT NULL, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ, migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0);'`
  rồi chạy lại `--create-only`. Thư mục migration do lần lỗi tạo ra (chưa commit) thì xóa; `migration_lock.toml` bị đổi comment ⟹ `git checkout -- prisma/migrations/migration_lock.toml`. Vẫn lỗi ⟹ `WAITING` kèm nguyên văn lỗi.
- Tắt container theo tên project của mình (`docker compose -p tv-a down`) — không đụng container của chat khác.
