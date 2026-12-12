# REVIEW SPEC 2.2 + PLAN 2.2 + 5 prompt — gói tool-vendor / MF-5 (reviewer độc lập lượt 2, Opus, 04/12/2026)

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review: 5 trục, mức C/I/M, đề xuất cách sửa cụ thể, ưu tiên helper có sẵn);
> `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` tôi tự mở trong lượt này; điều chưa mở ghi **chưa xác minh**).
> Mapping CLAUDE.md: loại việc "Review trước khi Owner duyệt" ⟹ `code-review-and-quality`; không gọi agent con (ngân sách review 1 Opus).
>
> **Đã đọc:** `v2/SPEC-2.2.md`, `v2/PLAN-2.2.md`, `v2/REVIEW-SPEC-2.1-opus.md`, `v2/REVIEW-APPLIED.md`, 5 prompt `PROMPT-TV-{A-bao,B,C,S,T-tool}.md`, `coordinator/2026-12-04b/DECISIONS.md` (toàn bộ),
> `packages/invoice-period-2026-12-04/PLAN.md` (bảng lane, HĐ, file sở hữu, LUẬT CỨNG) + 3 prompt CHAT-A/B/C (vùng cấm, T5B.*). Code BE: worktree `coord-1204` (code = `origin/dev` `a179d5670`
> cho mọi module của gói; khác `86d075778` chỉ ở `requests/purchase-invoice` AI đọc hóa đơn). Tool: `Tool-SEP` `origin/main` `7a436aa`. Chỉ đọc; không chạy test/seed/CI, không commit.

---

## 0. Kết luận

**GIAO SAU KHI SỬA.** SPEC/PLAN 2.2 áp đúng phần lớn R-1…R-26 và khớp code thật ở gần hết các điểm (R-1, R-4, R-5, R-6, R-12, R-24 tôi tự kiểm lại trên code — đúng).
Nhưng có **1 lỗi chặn (C)** mà lượt 1 bỏ sót và R-16 còn ghi sai: **Phần N (TV-A A9) + I-2 (TV-A A8) làm vỡ seed v5 trong CI của mọi lane** (`seed-rerun.integration-spec.ts`),
vì mọi ứng dụng trong seed do **NV-ITA3** tạo ⟹ ITA3 là "IT phụ trách ứng dụng" của cả 11 ứng dụng, còn người nhập file là ITA1/ITA2. Thêm **3 điểm I**
(TV-S không được sửa kỳ vọng `seed-rerun` nên không thể xanh CI; R-14 "ứng dụng `claude` không gói" không làm được qua API; SPEC đòi 2 route `GET …/{id}` không tồn tại).
Sửa SPEC/PLAN/prompt ước **~1–1,5 giờ** điều phối + **1 câu Owner** (C-1, chọn cách hiểu "IT phụ trách ứng dụng/thuê bao").

| Lane | Kết luận | Điều kiện |
| --- | --- | --- |
| **TV-A** | Giao sau khi sửa | C-1 (luật người nhập + dòng fixture GitHub ENG2), M-3, M-4 |
| **TV-B** | Giao được sau sửa nhỏ | I-3 (bỏ "get theo id"), M-1, M-2 |
| **TV-C** | Giao được | M-5, M-6, M-7 (không chặn) |
| **TV-S** | Giao sau khi sửa | I-1 (chủ khối MF-5 của `seed-rerun`), I-2 (`claude` có gói K1), C-1 (người nhập), M-8…M-12 |
| **TV-T** | Giao được | — (tên file test, dòng code đã khớp `7a436aa`) |

**Tổng: 1 C · 3 I · 17 M.**

---

## 1. Bảng R-1…R-26 (đã sửa đúng trong SPEC/PLAN 2.2 **và** khớp code thật chưa)

| R | Trạng thái | Bằng chứng (đường dẫn `src/modules/...` trừ khi ghi khác) |
| --- | --- | --- |
| R-1 | **OK** | Chỉ hai chỗ ghi `pausedAt: null`: `optimization/decision/decision-routing.service.ts:95` (`enterQueue`), `decision-transfer.service.ts:179` (`backToOpen`); cả hai qua `GhostSeatService.transition` ⟹ `repo.update` (`ghost-seat/ghost-seat.service.ts:182`) ⟹ `dataOf` (`ghost-seat/ghost-seat.repo.ts:115-128`). Quy tắc ở `dataOf` (SPEC §6.2, C1) phủ đủ. CHECK cũ `ghost_seat_recommendations_pause` có thật (`prisma/migrations/20261109200400_…/migration.sql:17`); CHECK `ghost_seat_recommendations_paused` (`20261109200700_…:27`) không xung đột. |
| R-2 | **OK** (phương án a) | Cột `member_on`, `activity_seen` vào migration TV-A `…000100`; `openOrWiden` có thật (`usage/identity/no-assignment-finding.repo.ts:13-37`); `valuesOfNoAssignment` (`usage/vendor-account-review/vendor-account-discrepancy.policy.ts:11-22`). Lệch nhỏ HĐ-10 — M-3. |
| R-3 | **OK** luật; **thiếu** phân công | Luật `[window.to, hôm nay]` đúng với seed: bước Request (`src/cli/seed/seed-steps.ts:129`) chạy **trước** `USAGE_STEPS` (`:144`) ⟹ ghế Jira ENG2/DES2 (R35…), Adobe DES3 (R38 `COMPLETED`, `fixture/shared-demo-v5/requests-extra.ts:59-66`) có lúc xác nhận import. Ca mở thật duy nhất trên seed hiện tại: **GitHub ENG2** (R30 `EXECUTING`, chưa ghế; `usage.ts:120`). SPEC giao việc bỏ dòng này cho TV-S, nhưng TV-A là lane làm luật mở ⟹ C-1. |
| R-4 | **OK** | `closeLeftOut` (`optimization/usage-rules/usage-rules-seat.service.ts:182-194`) đóng `UNDECIDED_STATES` (gồm `PAUSED`, `ghost-seat-state.policy.ts:22-31`); vế `LEFT_TO_EXPIRE` vẫn đóng khuyến nghị dừng — hợp SPEC. Ca cũ `test/integration/optimization/ghost-seat-g3-g4.integration-spec.ts:558-585` có thật, đã gán TV-C. |
| R-5 | **OK** (chi tiết thiếu — M-5) | `PersonnelApi.getLeaveIntervals`, `getTransfersInOverlap`, `getHandingOverCases` có thật (`personnel/public/personnel.api.ts:25,34,47`); `transfer.resume` chỉ đọc hàng có `pauseTransferId` (`decision-transfer.service.ts:104-106`) nên không đụng hàng dừng do nghỉ dài. |
| R-6 | **OK** | Gate có thật: danh sách "không mount ở API/worker" `test/gates/module-graph.gate-spec.ts:650-676`, hợp đồng seed `:791-821`, "loads only what it writes through" `:823-846`; `COMMAND_ONLY_FILES` `test/gates/operational-commands.gate-spec.ts:34-49`. `AuditModule` chỉ import `DatabaseModule` (`audit/audit.module.ts:7`) ⟹ facade không kéo controller. `judgeApplication` thuần (`usage/allowlist/allowlist.policy.ts:29-34`). |
| R-7 | **OK** | `freeAfterBaseline` Jira 4, M365 4, Figma 3, ChatGPT 2 (`fixture/shared-demo-v5/catalog.ts:80,85,97,98`); bước đo §10.7. Ngân sách: M-16. |
| R-8 | **OK** | LUẬT CỨNG 11 cả PLAN và prompt A, C; migration cuối `20261225000400` (`prisma/migrations/`); gate `test/gates/migration-order.gate-spec.ts` so với `merged-migrations.txt`. Skill `create-migration` dòng 20/34 nói ngược — M-14. |
| R-9 | **OK** | Mỗi lane chat mới; đường găng tính cả L5B; mốc S6 06/12 08:00 + dự phòng (PLAN dòng 61-67). |
| R-10 | **OK** | §9, §12.3, §14.2. |
| R-11 | **OK** | `LOOK_BACK_MONTHS` riêng trong `devices/credential/session/credential-session.policy.ts:4`; SPEC dùng hằng riêng. |
| R-12 | **OK** | `decisionDueOn` (`optimization/decision/decision-routing.policy.ts:23-30`); AC-D1 tôi tính lại: 03/12/2026 thứ Năm ⟹ `notBefore` 10/12 ⟹ 10,11,14,15,16 ⟹ `dueOn` 16/12 đúng. |
| R-13 | **OK** tên; nhóm chưa chốt — M-7 | `parameter-definitions.policy.ts` (466 dòng code, dưới trần 500); nhóm `PROVISIONING` có sẵn (`:203,214`). |
| R-14 | **SAI — không làm được** | I-2: `POST /applications` **bắt buộc** `plan` (`catalog/application-intake/application-intake.dto.ts:19-35`, `plan: firstPlanSchema`; QĐ-111f: loại ứng dụng theo gói); bước seed lấy `const [first] = application.plans` (`src/cli/seed/steps/catalog.steps.ts:73`). |
| R-15 | **OK** | §4.2, §4.4; cách xác định "người của hồ sơ ngoài quy trình" chưa nói — M-2. |
| R-16 | **SAI** | Câu "seed: người phụ trách thuê bao = người tạo ứng dụng (`catalog.ts:80-98`, `catalog.steps.ts:207`)" sai: ứng dụng do `catalogAdmin` = IT Admin của phòng ITO = **NV-ITA3** tạo (`catalog.steps.ts:33-41,78`; `fixture/shared-demo-v5/organization.ts:40`; `catalog/catalog-entry/application.service.ts:168` `responsibleItAdminEmployeeId: actor.employeeId`); README v5 dòng 135 xác nhận "bàn giao ITA3 → ITA1 … 11 ứng dụng". `catalog.steps.ts:207` là chủ **workspace của gói**, không phải ứng dụng ⟹ C-1. |
| R-17 | **OK** | §10.1; README. |
| R-18 | **OK** | §10.5 BR + SV-LT-007 ENGH dùng ít; DES1/DES3 lời kể. |
| R-19 | **OK** | `docs/generated/module-graph.md` có; `docs/decisions/0019-module-tiers-and-public-api.md` có; bảng T6 `docs/rules/module-structure.md:30-40`. |
| R-20 | **THIẾU một file** | `seed-rerun.integration-spec.ts` vẫn "L5B sở hữu, TV-S không sửa" (PLAN Vùng cấm; PROMPT-TV-S LUẬT 5) trong khi gói đổi chắc chắn các số trong đó ⟹ I-1, C-1. Các file chung khác đã vào HĐ. |
| R-21 | **OK** phần spec; mâu thuẫn lịch — M-11 | Đồng hồ tiêm ở S4/S5; "chạy lại thật sáng hôm sau" không thể là điều kiện merge khi S6 muộn nhất 06/12 08:00. |
| R-22 | **OK** | `tests/{test_report,test_claude_accounts,test_usage_retention,test_claude_enterprise,test_desktop_frozen}.py` có trên `Tool-SEP` `7a436aa`; `usage_retention.py:87-88`, `__main__.py:205-215`, `claude_accounts.py:153` khớp. Repo không có `.github/workflows` ⟹ prompt đã có nhánh "không có CI". |
| R-23 | **OK** | Mẫu `usage/vendor-account-review/vendor-account-evidence-retention.job.ts`; AC-F1 "chạy lại 0 xóa, 0 audit". |
| R-24 | **OK** | `provisioning_task_reasons` có `source`, `due_on`, `withdrawn_at` (`prisma/models/licensing.prisma:267-282`); `RevocationSource` có `GHOST_SEAT`, `DEPARTURE`, `ABRUPT_DEPARTURE`, `TRANSFER` (`:230-246`); mẫu job `personnel/departure-deadline/revocation-overdue.job.ts` có thật và **chỉ** xét nghỉ việc (`revocation-overdue.service.ts:36-37`) ⟹ không nhắc trùng. |
| R-25 | **OK** | §16. |
| R-26 | **OK** | §10.6 (4 câu); trường `purpose` của `devices.ts:84` giữ nguyên — hợp lý. |

Ghi chú: `v2/REVIEW-APPLIED.md` **không** ghi cách áp R-1…R-26 — đó là bảng áp `REVIEW-opus.md` → SPEC 2.0 (I-1…I-10, M-1…M-14). Bảng R-n thật nằm cuối `SPEC-2.2.md` (M-13).

---

## 2. Phát hiện mới

### Critical

**C-1 — Phần N + I-2 (TV-A) làm vỡ seed v5 trong CI của mọi lane, cả gói hóa đơn kỳ** · *current* (CI và `seed:reset`)

- **Trigger:** TV-A làm A9 (chỉ IT phụ trách **ứng dụng** được `POST /usage-sources`, `POST /usage-imports`, confirm, cancel) ⟹ chạy `gh workflow run ci.yml --ref feat/tv-chatgpt-window` (LUẬT CỨNG 6).
  `workflow_dispatch` ⟹ `PATHS=ALL` (`.github/workflows/ci.yml:95-97`) ⟹ chạy `test/integration/installation/seed-rerun.integration-spec.ts`, nạp **toàn bộ** `SHARED_DEMO_V5` (`:9-11,144`).
  Bước seed tạo nguồn và nhập file bằng `spec.importer` (`src/cli/seed/steps/usage.steps.ts:12,18,80`) = ITA1/ITA2 (`fixture/shared-demo-v5/usage.ts:51,69,89,107,118` …), còn người phụ trách **mọi** ứng dụng là **ITA3**
  (`catalog.steps.ts:33-41,78`; `organization.ts:40`; `application.service.ts:168`) ⟹ 403 `USAGE_SOURCE.NOT_RESPONSIBLE` cho cả 6 nguồn ⟹ kỳ vọng `usageSources: 6`, `usageImports: { COMPLETED: 6 }`, `ghostRecommendations`, `seatStates` (`seed-rerun…:92-104`) đỏ.
  Thêm: A8 (I-2) mở `NO_ASSIGNMENT` "Member on" cho **ENG2·GitHub** (`usage.ts:120`, R30 `EXECUTING` chưa ghế) ⟹ `'NO_ASSIGNMENT:OPEN': 1` (`:105`) thành 2.
- **Vì sao chặn:** TV-A **không** được sửa `src/cli/seed/**` (PROMPT-TV-A vùng cấm b) và `seed-rerun` là của L5B ⟹ checkpoint C-A2 "CI xanh" không đạt được, hoặc coder qua đêm vượt vùng cấm.
  Nếu vẫn merge theo thứ tự khuyến nghị (TV-A ở vị trí 5), CI của **TV-B, L1b, TV-C, L4, L5B** (rebase lên `dev`) đều đỏ cùng lý do và `seed:reset` trên `dev` hỏng tới khi TV-S (cuối) merge — sát deploy 06/12.
- **Sửa (SPEC §5, §10.4; PLAN A8/A9, "File sở hữu"; PROMPT-TV-A, PROMPT-TV-S S2):** cần **1 câu Owner** về người nhập, chọn một:
  - **(a, khuyến nghị — khớp chữ DECISIONS dòng 229 "IT phụ trách ứng dụng/thuê bao")**: người được làm = IT phụ trách ứng dụng **hoặc** IT phụ trách một thuê bao còn hiệu lực của ứng dụng đó
    (`CatalogApi.getApplicationResponsibleItAdminId` + `getSubscriptionResponsibleItAdmin`, `catalog/public/catalog.api.ts:310,325`). Importer hiện tại đã khớp chủ thuê bao (M365/Jira/GitHub/ChatGPT = ITA1, Figma/Adobe = ITA2; `catalog.ts:80-98`) ⟹ **0 dòng seed** cho Phần N. `details.responsibleEmployeeId` đổi thành danh sách hoặc giữ người phụ trách ứng dụng.
  - (b) Giữ "chỉ ứng dụng": TV-A được sửa **một trường** `importer` của 6 nguồn trong `usage.ts` thành `NV-ITA3` (ITA3 đang bàn giao, vẫn dùng được tới ngày LV thứ 3) — lời kể demo thành "ITA3 nhập mọi file".
  - (c) Seed cho Super Admin chuyển 6 ứng dụng MF-5 về chủ thuê bao qua `POST /applications/{id}/responsibility-transfer` (`catalog/application-responsibility/application-responsibility.controller.ts:34-35`, chỉ Super Admin — `application-responsibility.policy.ts:26`) trước `USAGE_STEPS` — đổi số "11 ứng dụng" của kịch bản bàn giao ITA3 (README v5 dòng 135), đụng nhiều hơn.
  - Đồng thời: chuyển việc "bỏ `row('NV-ENG2', null)` nguồn GitHub" từ TV-S sang **TV-A** (ngoại lệ một dòng trong vùng cấm, ghi ở PLAN "File sở hữu" + prompt), để `seed-rerun` giữ `NO_ASSIGNMENT:OPEN: 1` khi TV-A merge. Thêm AC TV-A: "CI `workflow_dispatch` gồm `seed-rerun` xanh".
  - Sửa câu R-16 ở SPEC §5 và bảng R-n cho đúng sự thật.

### Important

**I-1 — TV-S không thể xanh CI: kỳ vọng `seed-rerun` bắt buộc đổi nhưng bị cấm sửa** · *current*

- `seed-rerun.integration-spec.ts` đếm đúng những gì TV-S đổi: `devices: 10` (`:67`), `devicesByState` (`:77-86`, ACTIVE 2 ⟹ 6), `usageSources: 6`, `usageImports` (`:92-93`, ChatGPT 1 nguồn ⟹ 2 nguồn, 1 import ⟹ 8),
  `ghostRecommendations` (`:94-103`, +G3 DES1, +G4 FIN1), `seatStates` (`:104`), `vendorAccountReview` (`:105`, `COLLECTOR_UNLISTED` 1 ⟹ 0, `NO_ASSIGNMENT` ⟹ 2), `collectedUsageByTool: { CODEX: 2 }` (`:106`, đếm dòng `ai_usage_days` ⟹ hàng trăm, 3 công cụ).
- PROMPT-TV-S LUẬT 5 + vùng cấm (a), PLAN "Vùng cấm" dòng 35: TV-S **không** sửa file này. TV-S merge **sau** L5B ⟹ không ai cập nhật ⟹ TV-S đỏ, C-final không đạt.
- **Sửa (PLAN HĐ mới HĐ-13; PROMPT-TV-S LUẬT 5):** TV-S sở hữu **khối MF-5** của `EXPECTED` (dòng `devices`, `devicesByState`, `usageSources` … `collectedUsageByTool`), sửa **sau khi rebase lên L5B**, giữ nguyên khối của L5B; số mới lấy từ `SEED-RUN.md` S6.

**I-2 — R-14 "ứng dụng `claude` không gói" không làm được; seed mất Claude Code** · *current* (seed S3/S4)

- `createApplicationBodySchema.plan` bắt buộc (`catalog/application-intake/application-intake.dto.ts:19-35`); `catalog.steps.ts:73` cũng giả định có gói đầu; `catalog.steps.ts` không thuộc file TV-S.
  PROMPT-TV-S S3 bảo "API từ chối ⟹ dừng phần này, D-n" ⟹ không có ứng dụng `claude` ⟹ không có mục allowlist `CLAUDE_CODE` ⟹ SV-LT-002 không gửi được Claude Code (hoặc gửi thì mở lại `COLLECTOR_UNLISTED`, trái AC-G2).
  Không thể ánh xạ `CLAUDE_CODE` sang `chatgpt`: mỗi phiên bản allowlist một mục cho mỗi ứng dụng (`prisma/migrations/20261107000300_usage_ai_intake/migration.sql:116`).
  Trái DECISIONS dòng 231 (seed đủ 3 công cụ).
- **Sửa (SPEC §10.5, §17, bảng R-n; PROMPT-TV-S S3; PLAN S3):** đảo R-14 — `claude` "Claude" (Anthropic) có **một gói K1** (vd `claude-pro`), **không thuê bao, không ghế**, đúng mẫu agy (Q-4).
  Vẫn khớp DECISIONS 231 ("không gói Claude Team, không ghế"). Bỏ dòng "chưa xác minh" ở §17 (đã xác minh: không tạo được ứng dụng không gói).

**I-3 — SPEC đòi Super Admin đọc 2 route `GET …/{id}` không tồn tại** · *current* (TV-B B3)

- Controller chỉ có `@Get()` danh sách và `@Post(':id/…')`: `usage/vendor-account-review-queue/vendor-account-discrepancies.controller.ts:48,68`, `out-of-process-cases.controller.ts:88,105`; `openapi.json` chỉ có `vendorAccountDiscrepancyList/Decide`, `outOfProcessCaseList/Close`.
  SPEC §4.4, §14.1 (`vendorAccountDiscrepancyList/Get`, `outOfProcessCaseList/Get`) và AC B3 "Super Admin GET list/get" ⟹ coder qua đêm dễ **tạo route mới** trong vùng quyền (ngoài phạm vi) hoặc kẹt AC.
- **Sửa (SPEC §4.4, §14.1; PROMPT-TV-B B3 + AC):** chỉ hai route danh sách `GET /vendor-account-discrepancies`, `GET /out-of-process-cases`; ghi "không thêm route".

### Minor

| Mã | Khả năng | Phát hiện · bằng chứng | Sửa ở |
| --- | --- | --- | --- |
| M-1 | current | B2 cần **id từng hồ sơ vừa mở/mở lại**, nhưng `upsertMany` chỉ trả số đếm (`usage/vendor-account-review/vendor-account-review.repo.ts:38-66`, `RETURNING (xmax = 0)`). Hồ sơ `UNMATCHED_IDENTITY` luôn `employeeId: null` (`vendor-account-intake.service.ts:64`) ⟹ nửa "UNMATCHED" của §4.3 không bao giờ xảy ra. Mở lại tạo **hàng mới** (`reopened_from_id`, `:46-48`) ⟹ eventKey theo `discrepancyId` đúng. | SPEC §4.3 (chỉ `NO_ASSIGNMENT`); PROMPT-TV-B B2: "`upsertMany` trả `{ id, source, employeeId, inserted }[]` (`RETURNING id, …`)" |
| M-2 | current | Hồ sơ ngoài quy trình **không có** `employeeId` (`prisma/models/usage.prisma:485-507`); "người của hồ sơ" phải đọc qua `discrepancyId` (và hồ sơ đã nhập vào cùng ca — QĐ-98h). Prompt B1 không nói. | PROMPT-TV-B B1: "người của ca = `employeeId` của hồ sơ `discrepancyId` của ca (`lockCase` rồi đọc hồ sơ)" |
| M-3 | current | HĐ-10 nói TV-B dùng `FindingRecord.memberOn`, nhưng intake đọc **dòng Prisma** (`vendor-account-review.repo.ts:290-295` `findMany` không `select`) ⟹ TV-B dùng trường model sau `prisma generate`. `FindingRecord` lại đi ra API qua `FindingView extends FindingRecord` (`usage/identity/identity-query.service.ts:20`) ⟹ thêm trường có thể làm `openapi.json` đổi ngoài §14.1 (trái AC A10). | PLAN HĐ-10: ghi "trường model `memberOn`, `activitySeen`"; PROMPT-TV-A A8: chọn rõ có lộ ra DTO danh sách finding hay không, nếu có thì thêm vào §14.1 |
| M-4 | current | operationId sai ở §14.1: `contractUsageSourceList` ⟹ `usageSourceListOfContract`; `employeeUsageSoftwareList/Get` ⟹ `usageEmployeeSoftwareList/Get`; `ghostSeatRecommendationDecide` ⟹ `ghostSeatDecisionCreate` (`openapi.json`). AC A10 so `git diff openapi.json` theo bảng này. | SPEC §14.1 |
| M-5 | current | TV-C: (a) thiếu file trong danh sách: `optimization/optimization.module.ts` (provider `DecisionLeaveService`, `:100`), `optimization/decision/decision.types.ts` (`FollowUpTally`, `:15-22`); (b) `enterQueue` đòi `departmentId`, `returned` (`decision-routing.service.ts:17-23`) — C2 chỉ ghi `action`, `facts` ⟹ nói rõ "phòng hiện tại của người (`getEmployeePlacement`), `returned = returnCount === 1`" như `resumeOne` (`decision-transfer.service.ts:146-157`); (c) R-5 "đổi cờ" làm bằng `repo.update` (không `transition PAUSED→PAUSED`), có audit hay không; thứ tự: ghế đã hết ⟹ đóng `TRANSFER_SEAT_REVOKED` **trước** khi xét nghỉ dài. | PLAN "File sở hữu" TV-C; PROMPT-TV-C C2 |
| M-6 | current | C6 Q-7: `c.app.verdict` dùng ở 3 chỗ (`evidenceGateOf` `usage-rules-seat.service.ts:126`, `assessSeat` `:203-209`, `consideredFrom`) — thay một chỗ sẽ lệch. | PROMPT-TV-C C6: "một biến `verdict` cho ghế, dùng cho cả 3 chỗ" |
| M-7 | current | Nhóm tham số: SPEC "`PERSONNEL` hoặc `USAGE`", prompt "như `GHOST_SEAT_*` (`USAGE`) hoặc `PERSONNEL`"; có sẵn `PROVISIONING` (`parameter-definitions.policy.ts:12,203`) đúng nghĩa "hạn thu hồi". | SPEC §7.1 + PROMPT-TV-C C5: chốt `PROVISIONING` |
| M-8 | current | Bẫy T2 gần như **bắt buộc là DES2**: người ngoài ENG chưa có M365 (`seats.ts:14`) là DES1 (ca G3 ChatGPT), DES2, DES3/FIN2 (bàn giao), DES4/ITO1 (điều chuyển) (`usage.ts:139-151`). DES2 có báo nghỉ việc N04 chờ xác minh (`notices.ts:38-41`), R23 ChatGPT Team chờ duyệt chi. Coder qua đêm phải tự "Ruling". | SPEC §10.2: ghi thẳng T2 = DES2 (+ lời kể nếu Super Admin xác minh N04 trong demo); T3 gợi ý ITA1/DESH |
| M-9 | current | Bước mới `machine-account.steps.ts` (bẫy T1) và nghỉ dài T2 phải chạy **trước** `USAGE_STEPS` (`seed-steps.ts:138,144`); PROMPT-TV-S chỉ nói cho T2; HĐ-7 "bước mới cuối nhóm" dễ hiểu là thêm cuối danh sách. | PROMPT-TV-S S2 + PLAN HĐ-7 |
| M-10 | current | `DemoRunInput` ở `src/cli/seed/seed-run.ts:29-43`, không ở `demo-run.types.ts` (nơi có `DemoAccountsPort`, `:31-42`). | SPEC §10.1, PLAN S1, PROMPT-TV-S S1 |
| M-11 | current | AC-G4 "`DEMO_DATASET.*` ×6/×1/×1" không nói mã nào ×6 (đúng ra `COLLECTION_BACKDATED` ×6, `ALLOWLIST_PUBLISHED_AS_OF` ×1, `LAST_ACCEPTED_SET` ×1). AC-G1 "chạy lại thật sáng hôm sau" không thể trước deploy 06/12 khi S6 muộn nhất 06/12 08:00. | SPEC §14 G; PROMPT-TV-S S6: tách "sau merge (07/12 sáng)" khỏi điều kiện `LANE DONE` |
| M-12 | current | §10.3 "header thật (SPEC 2.0 §11.5)" — prompt TV-S không trỏ đường dẫn; SPEC 2.0 là `v2/SPEC.md` (§11.5 dòng 470-475). | PROMPT-TV-S S5: dẫn đường dẫn tuyệt đối |
| M-13 | — | `REVIEW-APPLIED.md` là bảng áp review cũ (→ SPEC 2.0), không phải R-1…R-26; PLAN 2.2 ghi "2.2 (05/12)" trong khi viết 04/12. | ghi chú đầu `REVIEW-APPLIED.md` trỏ bảng R-n cuối `SPEC-2.2.md`; sửa ngày |
| M-14 | current | Skill repo `create-migration` dòng 20 (`--name`, không `--create-only`) và dòng 34 (thêm `merged-migrations.txt` khi merge) ngược LUẬT CỨNG 10, 11. Prompt bắt đọc skill này. | PROMPT-TV-A, TV-C: "LUẬT CỨNG 10/11 thắng dòng 20, 34 của skill" |
| M-15 | theory | Quyền: (a) người nhập file kiểm soát nội dung file — IT phụ trách có thể xóa chính mình khỏi Members trước khi nhập; (b) IT bị phát hiện có thể dùng route định danh (`usage/identity/identity.controller.ts`) gắn/bỏ qua định danh để lần nhập sau không mở hồ sơ về mình — không có kiểm "về mình". Không chặn demo. | §15 Sau demo: lưu băm tệp + Super Admin xem lần nhập; báo Super Admin khi IT thao tác định danh gắn với IT Admin |
| M-16 | current | Ghế ChatGPT Team nền mới cho FIN1, DES1 (625.000/tháng) vào hai phòng "chặt" (`finance.ts:44-45`); `tight: true` tính lại base theo ngày chạy nên rủi ro thấp, nhưng chỉ đo ở S6 (muộn nhất). | PROMPT-TV-S S5: spec fixture tính trước đèn ngân sách DES/FIN/ITO; S6 chỉ xác nhận |
| M-17 | — | PROMPT-TV-B LUẬT 3 thiếu "+ `details.reason`/`details.fields` khi SPEC nêu"; LUẬT 9 thiếu "không thì dừng, báo điều phối" (có ở TV-A). | PROMPT-TV-B |

---

## 3. Prompt có tự đủ không (mục 2 của đề)

| Kiểm | TV-A | TV-B | TV-C | TV-S | TV-T |
| --- | --- | --- | --- | --- | --- |
| Đường dẫn SPEC/PLAN tuyệt đối, phiên bản, mục cần đọc | có | có | có | có (thiếu SPEC 2.0 — M-12) | có |
| Skill + đường dẫn `SKILL.md` (đã kiểm tồn tại) | có | có | có | có | có |
| Worktree, nhánh riêng từ `origin/dev` (`main` cho Tool) | có | có | có | có | có |
| Không đổi nghiệp vụ ngoài SPEC ⟹ D-n | có | có | có | có | có |
| Refactor giữ mọi check cũ | có | có | có | có | có |
| Spec cạnh file + assert mã lỗi | có | có (thiếu `details` — M-17) | có | có | có (Python) |
| Không push `dev`/`main`, không PR | có | có | có | có | có |
| Log `NOTE MD/logs-tool-vendor-<lane>.txt` | có | có | có | có | có |
| Migration 4 bước, mốc `20261228*` | `000000`, `000100` | không migration | `000200` | không migration | — |
| Coder ngữ cảnh mới làm được chỉ với prompt + file trỏ tới | **không** — C-1 (CI đỏ do seed, không được sửa) | có, trừ I-3, M-1, M-2 | có, cần M-5 | **không** — I-1, I-2, C-1 (người nhập), M-8 | có |

---

## 4. Chồng lấn với gói hóa đơn từng kỳ (mục 3 của đề)

**File/bảng/seed cùng sửa** (tất cả "thêm cuối, giữ cả hai", đã có trong HĐ): `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts` (L1a + TV-B + TV-C);
`audit/action-catalog/audit-action-catalog-core.types.ts` (L5B + TV-B + TV-S); `test/gates/module-graph.gate-spec.ts` (L1b + L5B + TV-S; cả dòng `import` đầu file);
`src/cli/seed/{seed.command,seed-run,demo-run.types,seed-steps}.ts`, `shared-demo-v5/README.md` (L5B + TV-S); `fixture/demo-fixture.types.ts` (L4 chú thích + TV-S trường);
`test/support/openapi-example-manifest-*.ts` (L1b + TV-A/TV-B nếu cần); `openapi.json`, `docs/generated/*` (mọi lane). **Thiếu:** `seed-rerun.integration-spec.ts` (L5B + TV-A + TV-S — C-1, I-1).
Không bảng DB nào cùng sửa; gói hóa đơn không đụng `usage/devices/optimization/onboarding/operating-parameters/licensing/provisioning` và 4 file fixture MF-5 (PROMPT-CHAT-A/B/C dòng 62-63).

**Thứ tự merge `L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ TV-A ⟹ TV-B ⟹ L1b ⟹ TV-C ⟹ L4 ⟹ L5B ⟹ TV-S`:** hợp lý về phụ thuộc và tên migration
(`20261227000100` L3 < `20261227000200` L1a < `20261228000000/000100` TV-A < `20261228000200` TV-C; gate so với `merged-migrations.txt`, `migration-order.gate-spec.ts:30-35`;
B7, C6 sau TV-A; TV-S sau L5B vì chung file seed). **Điều kiện:** sửa C-1 trước — nếu không, từ ô TV-A trở đi CI `workflow_dispatch` của mọi lane (kể cả L1b, L4, L5B) đỏ ở `seed-rerun`.
Với phương án (a) của C-1 + dòng GitHub ENG2 chuyển sang TV-A, `seed-rerun` giữ nguyên số tới khi TV-S (I-1) cập nhật khối MF-5.

**Xung đột rebase cần báo trước trong prompt:**

- PROMPT-TV-S: `seed.command.ts` — TV-S đổi dòng `graph:` (`:58`) sang `SeedGraphModule` **và** L5B T5B.3 thêm `invoiceTasks: app.get(LocalDemoInvoiceTaskApi)` vào cùng object (`:62-69`) ⟹ xung đột dòng kề: giữ cả hai, `graph` trỏ `SeedGraphModule` (vẫn chứa `SeedCliModule` nên `app.get` của L5B còn chạy).
- PROMPT-TV-S: `module-graph.gate-spec.ts` — L5B thêm `CatalogLocalSeedFacadeModule` vào cùng danh sách "mounted" (`:657-670`) và allowlist mà TV-S thêm 3 module; cả hai thêm `import` đầu file.
- PROMPT-TV-S: `seed-run.ts` `DemoRunInput` (L5B `invoiceTasks?`) và `demo-run.types.ts` `DemoAccountsPort` — cùng thêm trường cuối (M-10).
- PROMPT-TV-B, TV-C: `notification-texts-licensing.types.ts` do **cả TV-B và TV-C** thêm (trong cùng gói) — lane merge sau giữ cả hai.

---

## 5. Chỗ coder dễ hiểu sai, phạm vi, seed (mục 4 của đề)

- **Mâu thuẫn SPEC ↔ code:** C-1 (người phụ trách ứng dụng trong seed), I-2 (ứng dụng không gói), I-3 (route `GET /{id}`), M-4 (operationId), M-10 (`DemoRunInput`).
- **Mâu thuẫn SPEC ↔ DECISIONS:** không thấy luật mới ngoài DECISIONS; các mục sau thắng mục trước được áp đúng (Claude Code trong seed dòng 231 > 64; ENG1 dòng 189 > 78; OQ-3 tên chung dòng 259 > 253; F-18 + R-4 khớp `FLOWS-WALKTHROUGH.md:291`).
  Riêng R-14 làm trái dòng 231 trên thực tế vì không làm được (I-2).
- **Sau demo lọt vào trước demo:** không thấy. T-1/T-2/T-3, kênh tài khoản, `REMOVED_AT_VENDOR`, nhánh xóa khi nghỉ việc, phần còn lại #7 đều ở §15.
- **Seed khả thi với code hiện có:**
  - 3 bẫy TC-2: T1 (ITA2·Jira + cờ máy) khả thi, cần thứ tự bước (M-9); T2 chỉ còn DES2 (M-8); T3 khả thi (ITA1/DESH chưa có Figma).
  - ChatGPT 4 khoảng: FIN1 G4 (cuối D0−76 ⟹ 75 ngày, `REVIEW`), DES1 G3 (`ACTION`), ENG1 + ITA2 `NO_ASSIGNMENT` — khớp luật SPEC; số mua 3 ⟹ 5, còn 1 ghế dư sau R55 ⟹ G1 ChatGPT không đổi. Collector CODEX của ENG1/ITA1/FIN1 không mở finding (chỉ nhập file vendor gọi `openOrWiden`, `vendor-import-people.service.ts:184`).
  - "Đúng 2 `NO_ASSIGNMENT`": đúng **sau khi** bỏ GitHub ENG2 và Figma FIN1 (`usage.ts:57,120`); M365/Jira/Adobe không mở thêm (đã kiểm từng dòng với `seats.ts` và Request `COMPLETED`).
  - Collector 6 máy: `acknowledged_from`, `last_accepted_at` có thật (`prisma/models/devices.prisma:120,315`), không trigger chặn `UPDATE`; allowlist chỉ-ghi-thêm cho phép `INSERT` với `published_at` tùy ý (`20261107000300_…:32,148-154`); `generatedAt` quá khứ được nhận (`usage/ai-usage/ai-usage-day.policy.ts:64-66`). Thiếu ứng dụng `claude` (I-2).

---

## 6. Quyền/tiền (mục 5 của đề)

| Luật Owner | Chỗ cắm trong code | Đánh giá |
| --- | --- | --- |
| IT không tự quyết hồ sơ về mình | `vendor-account-decision.service.ts:38-39` — sau `lockOpen`, trước `openCase`; có `actor.employeeId`, `locked.employeeId` | Cắm được đúng chỗ, trong cùng transaction, trước mọi ghi/audit |
| IT không tự đóng hồ sơ ngoài quy trình về mình | `out-of-process-case-closure.service.ts:73-77` sau `lockCase` | Cắm được, nhưng phải tra người qua `discrepancyId` (M-2) |
| Báo Super Admin khi hồ sơ nói về IT Admin | `vendor-account-intake.service.ts:77` (sau `upsertMany`); mẫu `licensing/provisioning/provisioning-task-frame.service.ts:206-223` | Cần `upsertMany` trả id (M-1) |
| Super Admin xem hàng | `@RequireRoles` ở 2 controller (`:49`, `:89`); vai chỉ ở route, query service không lọc theo vai | Thêm `SUPER_ADMIN` chỉ ở 2 route danh sách (I-3) |
| Cờ tài khoản máy báo Super Admin | `licensing/machine-account/machine-account.service.ts` (cùng transaction audit) | Cắm được; IT tự gắn cờ cho **ghế của chính mình** vẫn được (chỉ báo) — đúng chữ Owner |
| Người nhập file = IT phụ trách | `vendor-source.controller.ts:81` (lớp), `vendor-import.controller.ts:202,309,350`; người phụ trách đọc qua `CatalogApi` như `vendor-account-review-notifier.service.ts:107-116`; đổi người chỉ Super Admin (`application-responsibility.policy.ts:26`) ⟹ không IT nào tự giành quyền nhập | Cắm được, nhưng định nghĩa "phụ trách" phải chốt (C-1). Giới hạn: người nhập kiểm soát nội dung tệp (M-15) |

---

## 7. Danh sách sửa cụ thể theo file

**`v2/SPEC-2.2.md` (→ 2.3)**

1. §5 + bảng R-n dòng R-16: sửa câu sai về seed; ghi quyết định Owner cho C-1 (khuyến nghị: phụ trách ứng dụng **hoặc** thuê bao còn hiệu lực của ứng dụng); AC-N1 theo đó.
2. §10.4: dòng "bỏ `row('NV-ENG2', null)` GitHub" chuyển chủ sang **TV-A** (cùng PR với A8).
3. §10.5, §17, bảng R-n dòng R-14: `claude` có một gói K1, không thuê bao, không ghế (I-2).
4. §4.3: chỉ hồ sơ `NO_ASSIGNMENT` (M-1). §4.4 + §14.1: chỉ 2 route danh sách (I-3). §14.1: operationId đúng (M-4).
5. §7.1: nhóm tham số `PROVISIONING` (M-7). §10.1: `DemoRunInput` ở `seed-run.ts` (M-10). §10.2: T2 = DES2 (M-8). §14 G: tên mã cho ×6/×1/×1; tách "chạy lại sáng hôm sau" khỏi điều kiện merge (M-11).

**`v2/PLAN-2.2.md` (→ 2.3)**

1. "File sở hữu" TV-A: thêm một dòng ngoại lệ `src/cli/seed/fixture/shared-demo-v5/usage.ts` (chỉ dòng GitHub ENG2; + `importer` nếu Owner chọn (b)); AC A9: "CI `workflow_dispatch` gồm `seed-rerun` xanh".
2. HĐ-13 mới: TV-S sở hữu khối MF-5 của `EXPECTED` trong `seed-rerun.integration-spec.ts`, sửa sau rebase lên L5B; bỏ file này khỏi "Vùng cấm" đối với TV-S (I-1).
3. "File sở hữu" TV-C: thêm `optimization/optimization.module.ts`, `optimization/decision/decision.types.ts` (M-5).
4. HĐ-7: "bước mới của TV-S đặt **trước** `USAGE_STEPS` khi là bẫy (máy, nghỉ dài)" (M-9). HĐ-10: trường model Prisma (M-3).
5. Header ngày 04/12 (M-13).

**`PROMPT-TV-A-bao.md`:** C-1 (định nghĩa người phụ trách, dòng fixture GitHub ENG2, AC CI gồm `seed-rerun`); A8 ghi rõ có/không lộ `memberOn` ra DTO finding (M-3); câu "LUẬT CỨNG thắng skill `create-migration` dòng 20, 34" (M-14).

**`PROMPT-TV-B.md`:** B1 cách tra người của ca ngoài quy trình (M-2); B2 `upsertMany` trả id + chỉ `NO_ASSIGNMENT` (M-1); B3 + AC chỉ 2 route danh sách (I-3); LUẬT 3, 9 bổ sung (M-17); báo trước `notification-texts-licensing.types.ts` chung với TV-C.

**`PROMPT-TV-C.md`:** C2 `enterQueue` đủ `departmentId`/`returned`, cách đổi cờ + thứ tự với ghế đã hết (M-5); C5 nhóm `PROVISIONING` (M-7); C6 một `verdict` cho 3 chỗ (M-6); thêm 2 file vào danh sách; câu skill `create-migration` (M-14).

**`PROMPT-TV-S.md`:** S2 người nhập theo C-1 (không phải "người tạo ứng dụng"), T2 = DES2, bước máy + nghỉ dài trước `USAGE_STEPS` (M-8, M-9); S3 `claude` có gói K1 (I-2); S1 `DemoRunInput` ở `seed-run.ts` (M-10); S5 đường dẫn SPEC 2.0 §11.5 + spec ngân sách trước (M-12, M-16);
LUẬT 5 + vùng cấm: TV-S sửa khối MF-5 `seed-rerun` sau L5B (I-1); S6 tách "chạy lại 07/12 sáng"; báo trước xung đột `seed.command.ts:58-69` và `module-graph.gate-spec.ts` với L5B.

**`PROMPT-TV-T-tool.md`:** không cần sửa.

**`REVIEW-APPLIED.md`:** thêm dòng đầu trỏ bảng R-n cuối `SPEC-2.2.md` (M-13).

---

## 8. Chưa xác minh

- `seed-rerun.integration-spec.ts` có nằm trong tập `pnpm test:integration` mặc định (tôi suy từ tên file + `PATHS=ALL`; không mở `jest` config integration).
- Thời điểm bắt đầu ghế nền (baseline) so với D0−120 — tôi dựa vào việc các ca G3/G4 hiện có (DESH·M365, ENG5·Jira) đã chạy được với cửa sổ 120 ngày.
- `notification-labels.types.ts` có bắt buộc nhãn cho param `source` của mã mới; `GhostSeatService.transition` có cho `PAUSED → PAUSED` (liên quan M-5).
- Ngữ nghĩa `Tokens` (U15); KPI-1. Không chạy test, gate, seed hay CI.
