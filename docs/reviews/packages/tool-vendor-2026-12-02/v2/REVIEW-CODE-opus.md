# REVIEW CODE — gói tool-vendor / MF-5 (TV-A, TV-B, TV-C; TV-S liếc) — 05/12/2026

> **Skill Preflight:** `agent-skills:code-review-and-quality` (quy trình review 5 trục, nhãn mức) · `superpowers:verification-before-completion` (mọi kết luận có `file:line` hoặc lệnh đã chạy).
> Reviewer Opus độc lập. Chỉ đọc: `git show/diff/grep/merge-tree`, `gh run view`. Không sửa code, không checkout/commit/push, không chạy test.
> Để mô phỏng merge đã chạy `git merge-tree --write-tree` (và một `git commit-tree` tạm cho bước A ⟹ B): chỉ sinh object rời trong `.git`, không tạo ref, không đụng worktree.

| Nhánh | Đầu nhánh | Gốc | CI | CI chạy trên |
| --- | --- | --- | --- | --- |
| `origin/dev` | `a7ee43747` | — | — | — |
| TV-A `feat/tv-chatgpt-window` | `c844214df` | `bfb8901dc` | `47356202231` success (8 job) | `2647a170b` — khác `c844214df` chỉ 3 dòng docs ⟹ **đủ** |
| TV-B `feat/tv-control-retention` | `282fd44ab` | `a5f4da87f` | `47375321502` success (8 job) | `282fd44ab` ⟹ đủ cho B1–B6; **B7 chưa làm** |
| TV-C `feat/tv-mf5-rules` | `303628dea` | `a5f4da87f` + merge TV-A `c844214d` | `47453793826` success | **`e0f53d402`** — trước merge TV-A và trước C6 ⟹ **nhánh kết hợp chưa có CI** |
| TV-S `feat/tv-seed` | `756bc6422` | `a5f4da87f` | chưa có | — |

Đặc tả đối chiếu: SPEC 2.2 + PLAN 2.2, **ERRATA 2.3 thắng** (E-0…E-8), DECISIONS `coordinator-2026-12-04b` từ "Tool-vendor lượt 2", log lane (`LOG-tv-a`, `LOG-tv-c`, `OVERNIGHT-DECISIONS-tv-{a,b,c}`, NOTE MD `logs-tool-vendor-tv-{b,s}.txt`), câu Owner đã chốt (người nhập = IT ứng dụng **hoặc** thuê bao còn cấp ghế; `claude` 1 gói K1; bỏ DES2 khỏi roster Jira; K1 + vắng leaderboard ⟹ `INSUFFICIENT_EVIDENCE`).

---

## 0. Kết luận nhanh

| Lane | Kết luận | Điều kiện |
| --- | --- | --- |
| **TV-A** | **MERGE được** | Ưu tiên merge `feat/invoice-period-all` (migration `20261227*`) trước, hoặc chấp nhận M-A4. Các Minor sửa sau được. |
| **TV-B** | **MERGE sau khi**: rebase lên `dev` đã có TV-A (giữ cả hai khối provider `usage.module.ts`), **làm B7**, sinh lại `openapi.json` + `docs/generated/module-graph.md`, CI xanh trên đầu nhánh | Không merge B1–B6 rồi để B7 "sau": I-B1 |
| **TV-C** | **MERGE sau khi**: CI xanh trên đầu nhánh kết hợp (sau rebase lên `dev` có A+B, giữ cả hai khối ở `notification-texts-licensing.types.ts`), sinh lại tài liệu sinh | Không thấy lỗi nghiệp vụ trong code; thiếu bằng chứng CI là điều kiện chặn (I-C1) |
| **TV-S** | **KHÔNG** (chưa xong) | S5 chạy thật, S6, E-3 (`seed-rerun`), CI; khi rebase phải bỏ `NV-DES2` khỏi roster Jira (I-S1) |

Không có phát hiện Critical. 4 Important (I-B1, I-C1, I-S1, I-X1), các Minor ở §5.

---

## 1. TV-A — ChatGPT Leaderboard / cửa sổ, roster, người nhập (§3, §4.1 phần lưu, §5)

### 1.1. Đối chiếu bước

| Bước / AC | Trạng thái | Bằng chứng (nhánh TV-A) |
| --- | --- | --- |
| A1 migration | **Đủ** | `prisma/migrations/20261228000000_tv_usage_window_enum` (chỉ `ADD VALUE`), `20261228000100_tv_usage_window_roster` (`window_from` + CHECK, `roster_import_id` FK RESTRICT, `member_on`, `activity_seen default true`); `usage.prisma:221-223,287,307-311,345,410-411`. Tên đúng mốc PLAN, không `GRANT`, không sửa `merged-migrations.txt`. Enum tách migration riêng (đúng: `ADD VALUE` không dùng được trong cùng giao dịch). |
| A2 template, `rowMeaning`, khóa `IN_USE` | **Đủ** | `vendor-source.policy.ts` `rowMeaningOf`, `judgeShape` (`ACTIVE_IN_WINDOW_SHAPE`), `judgeCapabilities`/`judgeTemplate` (`CAPABILITY_MISMATCH` khi `activityThreshold` không `activityAmount` hoặc có năng lực khác), `canConcludeAbsence`, `detectableGroups`, `limitationOf` 2 câu; `vendor-source.service.ts` `lockedFieldsOf` ⟹ `fields ['template']` / `['evidenceDirection']`. |
| A3 đọc file | **Đủ** | `parse/vendor-import-parse.policy.ts`, spec `vendor-import-parse-window.policy.spec.ts` (`AMOUNT_INVALID` với `"1,840,000"`, `WINDOW_REQUIRED`, `CSV_ONLY_SOURCE`, `FILE_MISSING_COLUMNS {missing:['Tokens']}`, ngưỡng). |
| A4 lưu cửa sổ, supersede | **Đủ** | `vendor-import.repo.ts` `supersedeWindows` (chứa trọn ⟹ thay; chồng một phần giữ), `supersedeDays` loại `ACTIVE_IN_WINDOW`; `vendor-import-write.service.ts` `shareDays(windowed)`. `NO_ASSIGNMENT` theo khoảng: `vendor-import-confirmation.policy.ts` `uncoveredActivity` nhận `ActivitySpan`. |
| A5 roster R1–R4 | **Đủ** | `judgeRoster` (`vendor-import-confirmation.policy.ts`), gọi ở upload (`vendor-import.service.ts` `requireRoster`) **và** confirm trong giao dịch (`vendor-import-write.service.ts:66`); mã 422 + `details.reason`. D-10: bản xem trước lưu `rowMeaning`, nguồn đổi cách đọc ⟹ `PREVIEW_STALE` (thêm an toàn, không đổi nghiệp vụ). |
| A6 bằng chứng (HĐ-1) | **Đủ** | `public/usage-evidence.types.ts` `RowMeaning`, `EmployeeEvidence.rowMeaning`; `usage-evidence.repo.ts` suy `rowMeaning`; Members ⟹ `lastAuthOnlyDate: null` (`usage-evidence.service.ts`), D-5. |
| A7 màn theo ngày | **Đủ** (M-A2) | `usage-employee.repo.ts` loại `basis ACTIVE_IN_WINDOW` khỏi ngày, `activeWindows` ≤ `MAX_ACTIVE_WINDOWS`; `usage-overview.repo.ts` `v_observed … WHERE basis <> 'ACTIVE_IN_WINDOW'`. |
| A8 thành viên không ghế | **Đủ** | `confirmation/vendor-import-people.policy.ts` `memberFindingOf`; `vendor-import-people.service.ts:70-114` `openMemberFindings` (phủ `[window.to, today]`, loại `ALIAS_RULE`); `identity/no-assignment-finding.repo.ts:13-48` `openOrWiden(kind)` đúng 4 nhánh SPEC §4.1; `identity.types.ts` `memberOn/activitySeen`. M-3: `findingToWire`/`findingSchema` **không** đổi (không có trong diff). E-2: bỏ `row('NV-ENG2', null)` GitHub; D-12 (Owner): bỏ `NV-DES2` khỏi roster Jira + spec fixture. |
| A9 người được nhập (E-1) | **Đủ** (M-A1) | `vendor-source/vendor-source-responsibility.service.ts:15-36`: dùng được **và** (IT ứng dụng ∨ IT của thuê bao trong `getSubscriptionsGrantingOn(today)`); `responsibleEmployeeId` = IT ứng dụng nếu dùng được, không thì `null`. Áp ở đủ 5 route: `vendor-source.service.ts` create/update (update trong giao dịch), `vendor-import.service.ts` upload/cancel (cancel trong giao dịch), `vendor-import-confirmation.service.ts` confirm (trong giao dịch). Không sửa `catalog/**`. Route đọc giữ mọi IT Admin. |
| A10 OpenAPI | **Đủ** | `openapi.json` có `rowMeaning`, `rosterImportId`, `lastActiveWindow`, `activeWindows`, `ROSTER_*`, `USAGE_SOURCE/IMPORT.NOT_RESPONSIBLE`; `usageNoAssignmentFindingList` không đổi. CI xanh gồm `seed-rerun` và `chatgpt-active-window.integration-spec.ts`. |

**Production wiring:** `VendorSourceResponsibilityService` khai ở `usage.module.ts` providers (1 dòng — đúng HĐ-5 "tối đa hai dòng"); các service dùng nó đều là provider sẵn có của `UsageModule`. Không có thứ chỉ nối trong test.

**Quyết định coder (D-1…D-12):** không đổi nghiệp vụ ngoài SPEC. D-11/D-12 (DES2) là đổi dữ liệu demo, Owner đã duyệt. D-7 (ổ `T:` khi export OpenAPI) chỉ là cách chạy.

### 1.2. Phát hiện TV-A

- **M-A1 (Minor, test, current)** — AC A9 của E-1 "thuê bao **hết cấp ghế** ⟹ người phụ trách nó 403" chưa có ca đúng nghĩa: test đổi `responsible_it_admin_employee_id = NULL` (`test/integration/usage/vendor-source-http.integration-spec.ts:179`) thay vì thuê bao `DRAFT`/đã kết thúc như E-1 dặn; ca "không IT dùng được ⟹ `null`" cũng không thấy. Code đúng (`grantingOn` lọc `ACTIVE` + `endDate ≥ day`), chỉ thiếu ca chứng minh. Thêm 1 ca sau merge được.
- **M-A2 (Minor, API/FE, current)** — `lastWindowOf` (`usage-overview/usage-employee-view.service.ts:225-231`) trả `null` khi ngày dùng theo ngày (collector/vendor khác) **muộn hơn hoặc bằng** `window.to` mới nhất. SPEC chỉ nói `lastActiveWindow {from,to} | null`. Quy tắc này hợp lý nhưng phải được ghi vào mô tả OpenAPI/tài liệu FE (D1), nếu không FE hiểu `null` = "không có cửa sổ".
- **M-A3 (Minor, theory)** — hồ sơ `MEMBER` có `first = last = member_on`; khi sau đó cấp ghế, `closeFindings` chỉ đóng khi ghế phủ `member_on` ⟹ hồ sơ còn `OPEN` tới khi IT quyết `FALSE_ALARM`. Cùng hành vi với hồ sơ hoạt động hiện có; ghi FE doc, không sửa.
- **M-A4 (Minor, current nếu dev tự deploy)** — TV-A thêm `20261228*` trong khi `20261227000100/000200` của gói hóa đơn kỳ (`feat/invoice-period-all`) chưa vào `dev`. Gate `migration-order` không bắt (chỉ so `merged-migrations.txt`); nhưng nếu `dev` được deploy VPS giữa hai lần merge thì `prisma migrate deploy` áp `20261227*` **sau** `20261228*` (bảng độc lập, rủi ro thấp). Thứ tự an toàn: merge `invoice-period-all` trước TV-A, hoặc không deploy `dev` giữa hai merge.
- **FYI** — `UPLOAD_LIMITS` nới `fields 3⟹4`, `parts 4⟹6` (`vendor-import.controller.ts:52`) để có `rosterImportId`; vẫn 1 file, `fieldSize 64`. Chấp nhận.

---

## 2. TV-B — kiểm soát tài khoản, lưu giữ, checklist (§4.1 chữ, §4.2–§4.6, §8, §9)

### 2.1. Đối chiếu bước

| Bước / AC | Trạng thái | Bằng chứng (nhánh TV-B) |
| --- | --- | --- |
| B1 không tự quyết/tự đóng | **Đủ** | `vendor-account-decision.service.ts:40` (sau `lockOpen`, trước mọi ghi/audit); `out-of-process-case-closure.service.ts:77-78` (M-2: người = `employeeId` của hồ sơ gốc, đọc sau khóa ca). Lỗi 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY` (`vendor-account-review.http-errors.ts`). Áp cho **mọi** người gọi (cả Finance) — đúng chữ SPEC §4.2. D-3: test identity đổi người duyệt. |
| B2 báo Super Admin | **Đủ** | `vendor-account-review.repo.ts` `upsertMany` trả `{id, source, employeeId, inserted}[]` (M-1); `vendor-account-intake.service.ts` `notifyItAdmins` chỉ `NO_ASSIGNMENT` + `inserted` (mở lại = hàng mới ⟹ thêm 1 thông báo); `vendor-account-review-notifier.service.ts` `aboutItAdmin` lọc IT dùng được, eventKey `…:<discrepancyId>`. Người gọi cũ đếm lại từ mảng. |
| B3 Super Admin đọc (E-5) | **Đủ** | `@RequireRoles('IT_ADMIN','SUPER_ADMIN')` ở `GET /vendor-account-discrepancies`; `('FINANCE','IT_ADMIN','SUPER_ADMIN')` ở `GET /out-of-process-cases`; route ghi giữ vai cũ; không thêm `GET …/{id}`. `notification-target.policy.ts` thêm `SUPER_ADMIN` cho `vendorAccountDiscrepancyList`. |
| B4 cờ máy | **Đủ** | `machine-account.service.ts` `tellSuperAdmin` chỉ khi `FLAG_ON`, cùng giao dịch audit, eventKey `MACHINE_ACCOUNT_FLAG_SET:<id>:<ISO>`. `NotificationsModule` đã có trong `licensing.module.ts` imports. |
| B5 xóa collector 6 tháng | **Đủ** | `usage/collector-retention/*`: `collectorCutoff` kẹp cuối tháng; xóa lô 5 000, `SKIP LOCKED`, `tool_status_snapshots` cascade cửa sổ; audit `COLLECTOR_DATA.PURGED` chỉ khi > 0; sweeper mỗi giờ khai ở `usage.module.ts` — cùng mẫu `VendorAccountEvidenceSweeper`. D-1: dùng `intake_rejections.rejected_at` (cột `received_at` không tồn tại) — đúng thực tế, không đổi nghiệp vụ. |
| B6 checklist bước 5 | **Đủ** | `usage/public/usage-setup.api.ts` + `usage-setup/usage-setup.repo.ts`; `onboarding.service.ts` `DONE`/`INCOMPLETE NO_USAGE_YET`; `onboarding.module.ts` import `UsageModule`; `scripts/arch/tiers.cjs` `onboarding: ['usage']`; `docs/rules/module-structure.md` dòng T6; ADR-0019 1 dòng; gate `module-graph` thêm `UsageModule: UsageSetupApi`. `NOT_AVAILABLE`/`NOT_BUILT_YET` bị bỏ khỏi enum DTO — đổi hợp đồng FE có chủ ý (§14.1), phải vào changelog FE. |
| **B7** chữ "Member on" | **Chưa làm** (chờ TV-A) | Xem I-B1. |

### 2.2. Phát hiện TV-B

- **I-B1 (Important, current ngay khi TV-A merge)** — sau TV-A, finding `MEMBER` có `activity_seen = false`, `first = last = member_on`; intake vẫn gọi `valuesOfNoAssignment({firstActivityDate, lastActivityDate})` (`vendor-account-intake.service.ts:51-56`, `vendor-account-discrepancy.policy.ts:11-22`) ⟹ hồ sơ hiện **"Active on <ngày>"** cho người chỉ là thành viên — nói sai sự thật (trái SPEC §3.1.6 "thành viên không phải đăng nhập/dùng"). Trigger: xác nhận import Members/Jira/M365/Adobe/GitHub có người khớp mà không ghế ⟹ listener intake. Demo: ITA2·ChatGPT (TV-S S5). Sửa = B7 (0,75 h, HĐ-10): `valuesOfNoAssignment({…, memberOn, activitySeen})`, `evidenceOn = memberOn`, `openFindingsOf` đọc 2 cột, test `'Member on 2026-12-03'`. **Phải nằm trong PR TV-B**, không để sau.
- **M-B1 (Minor)** — `CollectorRetentionService.purge` ghi một audit **mỗi lô** (`collector-retention.service.ts:28-46`), nên > 5 000 dòng ⟹ nhiều audit cùng `before`. SPEC chỉ đòi "audit khi xóa > 0"; chấp nhận, ghi chú.
- **FYI** — mô tả 403 của `outOfProcessCaseClose` nói "Neither can close a case about themselves" (cả Finance) — khớp code và SPEC.

---

## 3. TV-C — luật MF-5 (§4.7, Q-7, §6, §7)

### 3.1. Đối chiếu bước

| Bước / AC | Trạng thái | Bằng chứng (nhánh TV-C) |
| --- | --- | --- |
| C1 migration + R-1 | **Đủ** | `20261228000200_tv_ghost_seat_leave_pause` (cột + thay CHECK đúng biểu thức SPEC §6.2); `optimization.prisma:186`; `ghost-seat.repo.ts` `dataOf`: `pausedAt === null` ⟹ `pausedForLeave: false`; test `usage-rules-migration.integration-spec.ts` "a pause has exactly one cause" (23514). Hàng cũ hợp lệ với CHECK mới. |
| C2 nghỉ dài | **Đủ** | `decision/decision-leave.service.ts` (`pause`, `pauseIfOnLeave` chờ khóa — D-7, `resume` chặn khi còn điều chuyển/đang bàn giao, `SEAT_ENDED`/`OPEN`/hàng chờ với `departmentId` hiện tại + `returned = returnCount === 1` — M-5); `isOnLongLeave` cùng định nghĩa cổng 3 (`usage-rules-seat.service.ts:98`); `decision-transfer.service.ts` `resumeOne` chỉ hàng có `pauseTransferId`, `switchToLeave` bằng `repo.update` **sau** kiểm ghế hết (M-5); `decision-follow-up.service.ts` `run`/`routeNow` + tally; `decision.service.ts` qua `pauseBeforeDecision`; câu 409 `PAUSED` thêm "or on long leave". `DecisionLeaveService` khai ở `optimization.module.ts`. |
| C3 `closeLeftOut` (R-4) | **Đủ** | `usage-rules-seat.service.ts:190-203`: `OUT_OF_SCOPE` chỉ khi `handingOver`, bỏ qua `PAUSED`+`pausedForLeave`. D-3 đổi ca g3-g4 (G4 giữ `PAUSED`). Integration `ghost-seat-leave-pause.integration-spec.ts` (nghỉ dài ⟹ bàn giao ⟹ G2 `SUPERSEDED`). |
| C4 chỉ `OPEN` chặn G3 | **Đủ** | `usage-gates.policy.ts:124`. |
| C5 hạn thu hồi | **Đủ** | Tham số `REVOCATION_DUE_WORKING_DAYS` int 1..30, mặc định 5, nhóm `PROVISIONING` (M-7), `source 'QĐ-116q, FR-8.2'`; `decision-reclaim.service.ts` `revocationTiming` dùng `decisionDueOn`; `board-reclaim.service.ts:98-112` `reopen` từ `max(today, notBefore)`. Đếm 37 ⟹ 38 chỉ ở `operating-parameters-http.integration-spec.ts` (đã grep: không nơi nào khác, kể cả `seed-rerun` và nhánh hóa đơn kỳ; gói hóa đơn không thêm tham số). |
| C6 Q-7 (sau TV-A) | **Đủ** | `usage-rules-seat.service.ts:128-138`: một biến `verdict` (K1 ⟹ `verdictOfSources` bỏ nguồn `ACTIVE_IN_WINDOW`), dùng ở `evidenceGateOf`, `assessSeat` và `consideredFrom` (M-6). Bằng chứng dương (`personEvidenceOf`) vẫn đọc mọi nguồn — đúng (leaderboard có Tokens vẫn là đã dùng). K1 + Members (`MEMBER_LIST`) ⟹ `INSUFFICIENT` ⟹ `INSUFFICIENT_EVIDENCE` đúng câu Owner. Ca mới trong `ghost-seat-active-window.integration-spec.ts`. |
| C7 nhắc quá hạn | **Đủ** | `licensing/provisioning/revocation-due/*`: repo lấy hạn của lý do `GHOST_SEAT` còn đứng, bỏ tác vụ có `DEPARTURE`/`ABRUPT_DEPARTURE` còn đứng, bỏ `COMPLETED/CLOSED_FAILED/CANCELLED`; chỉ ngày LV; eventKey `…:<taskId>:<today>`; người nhận: người nhận tác vụ ⟹ IT phụ trách **phòng làm việc** của người giữ ghế (D-6) ⟹ mọi IT dùng được; không Super Admin; không audit. Job khai ở `licensing.module.ts` (cùng mẫu `ExpiryReminderSweeper`…). Integration: cuối tuần 0, chạy lại 0, `TRANSFER` 0, có lý do nghỉ việc 0. |

**Quyết định coder:** D-3, D-4, D-6, D-7, D-8 khớp SPEC/ERRATA. **D-5** (mở lại tác vụ cũ không có `revocationNotBefore` ⟹ lấy hôm nay làm `notBefore`, trước đây không gửi `timing`) là suy diễn hợp SPEC §7.1.2 `max(hôm nay, notBefore)`; chỉ chạm tác vụ cũ trước gói (theory) — chấp nhận, ghi vào tài liệu.

### 3.2. Phát hiện TV-C

- **I-C1 (Important, quy trình)** — CI `47453793826` chạy trên `e0f53d402` (trước merge TV-A `22a8cfa30` và trước C6 `303628dea`); LOG-tv-c ghi "Lượt CI của nhánh kết hợp để sau". Đầu nhánh hiện **chưa có bằng chứng** cho: C6 + `ghost-seat-active-window` ca K1/K2, `seed-rerun` với code A+C cùng lúc (K1 đổi verdict có thể đổi đếm khuyến nghị seed). Điều kiện merge: rebase lên `dev` (đã có A+B), `gh workflow run ci.yml --ref feat/tv-mf5-rules` xanh trên đúng sha.
- **M-C1 (Minor, LUẬT 3)** — thiếu spec cạnh file cho `revocation-due/ghost-seat-revocation-overdue.{service,repo,job}.ts` (chỉ có `revocation-overdue-recipient.policy.spec.ts` + integration) và không có `decision-transfer.service.spec.ts` ca "đổi cờ sang nghỉ dài" như SPEC §6.3 (đã có ca integration `ghost-seat-transfer-pause.integration-spec.ts:74`). Hành vi đã được chứng minh ở integration; bổ sung unit sau demo được.
- **M-C2 (Minor, theory)** — `pauseIfOnLeave` chạy ngoài giao dịch quyết định (như `pauseIfTransferred` có sẵn): giữa lúc dừng và lúc quyết có khe nhỏ; cùng mẫu cũ, chấp nhận.

---

## 4. TV-S — liếc phụ thuộc (không review sâu)

- Trạng thái: S1–S4 + S5 phần code/spec đã push `756bc6422`; S5 chạy thật **chờ TV-A merge**; S6 chờ TV-A/B/C + L5B; chưa CI; `seed-rerun.integration-spec.ts` chưa sửa (đúng E-3, chờ sau L5B).
- E-4 đúng: `claude` 1 gói K1 `claude-code`, `antigravity` K1 (`shared-demo-v5/catalog.ts`); R-7: `freeAfterBaseline` Jira/M365 4⟹3, Figma 3⟹2. Bẫy T2 = DES2 (M-8), T1 ITA2·Jira.
- **I-S1 (Important, current khi rebase)** — xung đột thật ở `src/cli/seed/fixture/shared-demo-v5/usage.ts` (roster Jira): TV-S thêm `row('NV-ITA2', 100)` (T1) nhưng **vẫn giữ** `row('NV-DES2', null)` (`usage.ts:114` nhánh TV-S). Quyết định Owner (D-12 TV-A): **bỏ DES2** (R45 `CLOSED_FAILED` ⟹ không ghế ⟹ mở `NO_ASSIGNMENT` "Member on" thứ 3, vỡ "đúng 2 hồ sơ"). Giải: giữ ITA2, bỏ DES2; spec fixture của TV-A (`rowOf('jira','NV-DES2')` undefined) sẽ bắt nếu giải sai.
- Xung đột khác khi rebase: `audit-action-catalog-core.types.ts` + `.spec.ts` (**add/add**, TV-B cũng tạo spec này) ⟹ gộp 1 mục TV-B + 3 mục TV-S; `src/modules/usage/README.md`, `docs/generated/module-graph.md` (sinh lại); với `invoice-period-all`: `shared-demo-v5/README.md`, `seed-run.ts`, `audit-action-catalog-core.types.ts`, `test/gates/module-graph.gate-spec.ts` (đúng E-7, giữ cả hai).
- **M-S1 (Minor, LUẬT 4)** — gate `module-layout` nới định nghĩa gốc lệnh nhận thêm `<lệnh>-graph.module.ts` (`test/gates/module-layout.gate-spec.ts:531`) và sửa `docs/rules/module-structure.md` (ngoài "File sở hữu" TV-S). Cần thiết cho tên `seed-graph.module.ts` SPEC đặt; gate `extension-wiring` lại chặt hơn (kiểm mọi biến thể gốc). Điều phối cần ghi nhận rõ là thay đổi luật có chủ ý (S-D5).
- **M-S2 (Minor)** — S-D1 đổi tham số `publishAsOf(…, byEmployeeId…)` thành `byAppUserId` vì cột `published_by_app_user_id`; lệch chữ SPEC §10.1 nhưng đúng schema.
- Seed sau B4/B2: bẫy T1 (ITA1 bật cờ máy) sinh `MACHINE_ACCOUNT_FLAG_SET`; ITA2·ChatGPT "Member on" sinh `…ABOUT_IT_ADMIN` cho Super Admin — S6 phải đếm thông báo với code của B (đúng lời kể §10.3).

---

## 5. Xung đột merge theo thứ tự TV-A ⟹ TV-B ⟹ TV-C ⟹ TV-S (đã mô phỏng `git merge-tree`)

| Bước | Xung đột nội dung | Cách giải |
| --- | --- | --- |
| `dev` + TV-A | không | — |
| (+A) + TV-B | `src/modules/usage/usage.module.ts` providers (`VendorSourceResponsibilityService` vs 5 provider B5/B6) | giữ cả hai (HĐ-5). Tự hợp nhất: `openapi.json`, `usage/README.md`, `test/support/openapi-example-route-codes-usage.ts`, `module-graph.md` ⟹ vẫn **sinh lại** `openapi.json`, `module-graph.md` (HĐ-9) |
| (+A+B) + TV-C | `notification-texts-licensing.types.ts` (`GHOST_SEAT_REVOCATION_OVERDUE` vs `MACHINE_ACCOUNT_FLAG_SET`) — đúng E-7; `module-graph.md` | giữ cả hai; sinh lại. `inbox.policy.ts`, `notification-target.policy.ts`, `notifications.types.ts` tự hợp nhất đúng (3 mã nối đuôi). `usage.module.ts` không xung đột vì TV-C mang đúng bản TV-A |
| (+A+B+C) + TV-S | `shared-demo-v5/usage.ts` (I-S1); `audit-action-catalog-core.types(.spec).ts` add/add; `usage/README.md`; `module-graph.md` | như §4 |
| với `invoice-period-all` | TV-B: `audit-action-catalog-core.types.ts`; TV-C: `inbox.policy.ts`, `notifications.types.ts`; TV-S: 4 file (§4) | thêm-cuối, giữ cả hai |

- **I-X1 (Important, quy trình)** — mỗi lần merge một lane, các file sinh (`openapi.json`, `docs/generated/*`) và các tổ hợp code (A+B, A+B+C) chưa từng chạy CI cùng nhau. Đặc biệt: B2 (thông báo Super Admin) + A8 (finding thành viên) + C6 (K1) đổi đếm khuyến nghị/thông báo trong `seed-rerun`. Sau **mỗi** merge vào `dev`: `pnpm openapi:export` + `pnpm arch:graph` commit, `gh workflow run ci.yml --ref dev` xanh trước lane kế (đúng merge-audit D3).
- Tham số: chỉ TV-C thêm (37 ⟹ 38); TV-S không đặt tham số (HĐ-12) ⟹ không có đếm khác phải sửa.
- Migration: A `20261228000000`, `…000100`; C `…000200` — tăng dần, không trùng, không lane nào khác có migration; hóa đơn kỳ `20261227*` (M-A4).

---

## 6. Việc còn lại sau merge

| Mã | Lane | Việc | Điều kiện xong |
| --- | --- | --- | --- |
| **B7** | TV-B | Sau rebase lên `dev` có TV-A: `valuesOfNoAssignment({firstActivityDate, lastActivityDate, memberOn, activitySeen})` ⟹ `'Member on YYYY-MM-DD'` khi `activitySeen = false`, `evidenceOn = memberOn`; `openFindingsOf` đọc `memberOn`, `activitySeen` (model Prisma, M-3); intake truyền; unit + integration (`Member on 2026-12-03`, thành viên + dùng ⟹ `Active from …`) | CI xanh trên đầu nhánh, **trong cùng PR TV-B** |
| **S5** | TV-S | Rebase sau TV-A (giải I-S1), chạy thật 8 import ChatGPT (Members trước, Leaderboard ghép `rosterImportId` cùng `coverageTo`); kiểm 4 file Members cùng nội dung nhập được ở 4 ngày khác nhau (chỉ cảnh báo trùng hash) | log S5 |
| **S6** | TV-S | Sau A/B/C + L5B (hoặc dự phòng E-0 lúc 06/12 06:00): `--confirm-reset`, `--continue` exit 2, bảng §10.7 (đúng 2 `NO_ASSIGNMENT` ENG1/ITA2, bẫy 0 khuyến nghị, đèn DES/FIN/ITO, tác vụ AC-7.1 + cờ W8/W9 của gói hóa đơn); E-3 sửa `seed-rerun` (SeedGraphModule, 2 facade, khối MF-5, `applications` 10⟹12, `plans` 13⟹15); `SEED-RUN.md`; CI | `LANE TV-S DONE` + CI |
| C | TV-C | CI trên đầu nhánh kết hợp (I-C1); (sau demo) unit spec M-C1 | — |
| A | TV-A | (sau merge, tùy) ca A9 thuê bao `DRAFT`/hết hạn + ca "không IT dùng được" (M-A1); mô tả `lastActiveWindow` (M-A2) | — |
| D | điều phối | D1 tài liệu FE: `NOT_AVAILABLE` bị bỏ khỏi checklist, `lastActiveWindow`, `OWN_DISCREPANCY`, Super Admin đọc 2 danh sách, 3 mã thông báo; D3 merge-audit | — |
