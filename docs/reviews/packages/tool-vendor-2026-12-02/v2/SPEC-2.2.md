# SPEC 2.2 — gói "Tool + vendor → BE (MF-5)", phạm vi trước demo 07/12

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `agent-skills:planning-and-task-breakdown`,
> `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` đã đọc trong lượt này hoặc do reviewer dẫn và điều phối tự kiểm; điều chưa đọc ghi **chưa xác minh**).
> Chỉ đọc code; không sửa code, không chạy test/seed, không commit.

| Mục              | Giá trị                                                                                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phiên bản        | **SPEC 2.2** — thay SPEC 2.1 (`v2/SPEC-2.1.md`, giữ làm lịch sử) và SPEC 2.0. Áp `v2/REVIEW-SPEC-2.1-opus.md` (R-1…R-26) — bảng cuối file. Kế hoạch: `v2/PLAN-2.2.md`; đổi 2.0 ⟹ 2.1: `v2/CHANGES-2.1.md` |
| Code đã đọc      | BE `origin/main` `86d075778` (= `origin/dev` cho mọi module của gói). Tool `Tool-SEP` `main` `7a436aa`                                                                                                    |
| Quyết định Owner | `coordinator/2026-12-04b/DECISIONS.md` toàn bộ; mục "SPEC 2.1 tool-vendor — câu Owner" (dòng 248-259) thắng mọi mục trước khi mâu thuẫn                                                                   |
| Báo cáo đầu vào  | `v2/VERIFY-BUSINESS.md`, `v2/AUDIT-TOOL-DATA.md`, `v2/FLOWS-WALKTHROUGH.md`, `v2/REVIEW-READINESS-opus.md`, `v2/REVIEW-SPEC-2.1-opus.md`                                                                  |
| Gói song song    | Hóa đơn từng kỳ (`docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`, `PLAN.md` 1.3a). Vùng cấm, file chung, thứ tự merge ở PLAN 2.2                                                                         |

---

## 1. Mục tiêu và phạm vi

### 1.1. Mục tiêu (đo bằng §14)

| Mã    | Mục tiêu                                                                                                                                                                                                                                                          | Căn cứ                         |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| **A** | ChatGPT Business đủ G1/G3/G4 từ hai file thật (Members + User leaderboard, ghép roster cùng ngày cuối); Q-7                                                                                                                                                       | Q-1/Q-2'/Q-6/Q-7 = A           |
| **B** | Kiểm soát tài khoản trong workspace công ty: `NO_ASSIGNMENT` cho thành viên không ghế (chữ "Member on"); IT không tự quyết/tự đóng hồ sơ về mình; báo Super Admin; Super Admin xem hai hàng hồ sơ; cờ tài khoản máy báo Super Admin; chỉ định danh `OPEN` chặn G3 | Q-V1, Q-V2, Q-V4, R-15 (Owner) |
| **N** | Chỉ IT phụ trách ứng dụng tạo nguồn usage và nhập file vendor                                                                                                                                                                                                     | DECISIONS dòng 229-230         |
| **C** | #10 khuyến nghị chưa quyết của người nghỉ dài **tạm dừng**, mở lại khi quay lại                                                                                                                                                                                   | F-16…F-20                      |
| **D** | #7 (MF-5) tác vụ thu hồi nguồn `GHOST_SEAT` có hạn và nhắc quá hạn                                                                                                                                                                                                | F-23…F-25, OQ-3                |
| **E** | #11a checklist bước 5 đọc usage thật                                                                                                                                                                                                                              | F-21, F-22                     |
| **F** | C-2 BE xóa dữ liệu collector quá 6 tháng                                                                                                                                                                                                                          | AUDIT C-2                      |
| **G** | Seed MF-5: 3 bẫy TC-2, ChatGPT 4 khoảng, đúng 2 hồ sơ `NO_ASSIGNMENT` (ENG1, ITA2), collector 6 máy ~31 ngày (Codex + Claude Code + agy) qua đúng route Tool, STALE, hạn mức, thông báo đúng sự thật; không đổi số mua Jira/M365/Figma                            | OQ-2 = A, R-3, R-7             |
| **H** | Tool (`Tool-SEP`) sửa phần nhẹ: che email HTML, dọn kho công cụ bỏ chọn, gỡ Claude Enterprise Analytics khỏi desktop, sửa tài liệu                                                                                                                                | AUDIT I-1(d), I-2, I-6, M-7    |

### 1.2. Đã bỏ khỏi gói và lý do

| Phần                                                                                                                                                                                                 | Trạng thái                        | Lý do / căn cứ                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------- |
| Shadow IT tìm phần mềm ngoài danh mục: hồ sơ `COLLECTOR_UNLISTED`                                                                                                                                    | **Bỏ** (code giữ, seed không tạo) | DECISIONS dòng 58, 139; Tool thật lọc theo allowlist trước khi gửi (VERIFY M-11)                   |
| Ô "số tài khoản đang hoạt động ở hãng" (QĐ-116k) + hồ sơ `ACCOUNT_COUNT`                                                                                                                             | **Bỏ**                            | DECISIONS dòng 139                                                                                 |
| #6 `RE_EXECUTION`                                                                                                                                                                                    | **Bỏ**                            | DECISIONS dòng 65, 139                                                                             |
| Claude Team (ứng dụng có gói/ghế), allowlist v2                                                                                                                                                      | **Bỏ**                            | DECISIONS dòng 231-232: Claude Code trong allowlist từ đầu, ứng dụng `claude` **không gói** (R-14) |
| Tool T-1/T-2/T-3; BE kênh tài khoản (`POST /ai-account-usage-batches`, `collector_account_days`, `vendorTenantRef`, session `notice`/`accountTenants`); cờ `includesAccountIdentity`; spec khóa wire | **Sau demo** (§15)                | DECISIONS dòng 198-203                                                                             |
| `SBF-07a` như luồng nghiệp vụ                                                                                                                                                                        | Chỉ dùng bước đóng có sẵn (§4.6)  | DECISIONS dòng 258-259; gỡ sạch ở gói deprecation sau demo                                         |
| Job đối soát connector (Q-B08), XLSX, CF-8                                                                                                                                                           | Ngoài phạm vi                     | như SPEC 2.0                                                                                       |

### 1.3. Ranh giới với gói hóa đơn kỳ

Gói này **không** sửa vùng của gói hóa đơn kỳ (PLAN 2.2 "Vùng cấm"). File chung chỉ thêm-cuối theo PLAN 2.2.

---

## 2. Giả định (kiểm trên `86d075778`)

| #   | Giả định                                                                                                                                                                                                       | Căn cứ                                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Migration cuối `dev` `20261225000400`; gói hóa đơn kỳ `20261227000100`, `20261227000200` ⟹ gói này **`20261228*`**, tạo `--create-only` rồi đổi tên trước khi áp (R-8)                                         | invoice PLAN 1.3a LUẬT CỨNG 11; `test/gates/migration-order.gate-spec.ts:28-32` (REVIEW R-8)                                                                                            |
| A2  | Collector chỉ là bằng chứng dương                                                                                                                                                                              | `usage-gates.policy.ts:97-113`; `usage-evidence.policy.ts:22-35`                                                                                                                        |
| A3  | Allowlist của một ngày = phiên bản có hiệu lực trong ngày; bảng allowlist chỉ-ghi-thêm (không dời `published_at` được)                                                                                         | `allowlist.policy.ts:64-85`; trigger `collector_allowlist_versions_append_only` (`20261107000300_usage_ai_intake/migration.sql:148-154`)                                                |
| A4  | Cửa sổ nhận của máy bắt đầu từ lúc xác nhận; `last_accepted_at` là giờ thật                                                                                                                                    | `credential-session.policy.ts:25-35`                                                                                                                                                    |
| A5  | Cổng về ghế đứng trước cổng nguồn/định danh/độ phủ                                                                                                                                                             | `usage-gates.policy.ts:64-82`; `usage-rules-seat.service.ts:116-136`                                                                                                                    |
| A6  | Nghỉ dài đóng `OUT_OF_SCOPE`; `closeLeftOut` đóng mọi trạng thái chưa quyết, kể cả `PAUSED`; tạm dừng chỉ có cho điều chuyển                                                                                   | `usage-rules-seat.service.ts:180-197`; `ghost-seat-state.policy.ts:22-28`; `decision-transfer.service.ts:41-140`                                                                        |
| A7  | Mở lại khuyến nghị (vào hàng chờ) chỉ xóa `pausedAt`, `pauseTransferId`; lỗi khi mở lại chỉ log                                                                                                                | `decision-routing.service.ts:85-97`; `decision-transfer.service.ts:126-132` (REVIEW R-1)                                                                                                |
| A8  | Lượt theo dõi khuyến nghị chạy mỗi giờ; `routeNow` chạy khi IT bấm chạy luật                                                                                                                                   | `decision-follow-up.job.ts:6-13`; `decision-follow-up.service.ts:43-68`                                                                                                                 |
| A9  | Tác vụ thu hồi MF-5 có `notBefore` (ân hạn 7 ngày lịch), không `dueOn`; `due_on` của tác vụ = hạn sớm nhất của các lý do còn đứng; helper `decisionDueOn` (ngày LV thứ N, ngày đầu tính nếu là ngày LV) có sẵn | `decision-reclaim.service.ts:73-85`; `revocation-open.policy.ts:23-36`; `decision-routing.policy.ts:23-30` (REVIEW R-12, R-24)                                                          |
| A10 | `NO_ASSIGNMENT` chỉ mở cho ngày `VALUE`/`PASSIVE`; finding chỉ có `first/last_activity_date`; chữ hồ sơ `Active on …` dựng ở intake                                                                            | `vendor-import-people.service.ts:146-150`; `usage/identity/no-assignment-finding.repo.ts:13-36`; `vendor-account-intake.service.ts:43-55`; `vendor-account-discrepancy.policy.ts:11-22` |
| A11 | Seed khai `memberList: true` cho M365, Jira, Adobe, GitHub, ChatGPT Members; người chỉ có tên ⟹ `AUTH_ONLY` ở `window.to`                                                                                      | `steps/vendor-files.ts:107,145`; `vendor-import-parse.policy.ts:200-211` (REVIEW R-3)                                                                                                   |
| A12 | Mọi `IT_ADMIN` quyết/đóng mọi hồ sơ, kể cả về mình; Super Admin không có route xem                                                                                                                             | `vendor-account-decision.service.ts:29-122`; `vendor-account-discrepancies.controller.ts:48-49,68-69`; `out-of-process-cases.controller.ts:88-89,106`                                   |
| A13 | Định danh `DISMISSED` vẫn chặn G3                                                                                                                                                                              | `usage-evidence.repo.ts:150-173`; `usage-gates.policy.ts:124`                                                                                                                           |
| A14 | Mọi `IT_ADMIN` tạo nguồn và nhập file; route confirm/cancel có thật                                                                                                                                            | `vendor-source.controller.ts:81`; `vendor-import.controller.ts:202,309,350`                                                                                                             |
| A15 | Không có job xóa dữ liệu collector; ba bảng không chỉ-ghi-thêm; `tool_status_windows` xóa cascade                                                                                                              | AUDIT C-2; `20261107000300_usage_ai_intake/migration.sql:137`                                                                                                                           |
| A16 | `onboarding` và `usage` cùng tầng; `usage` không import `onboarding`                                                                                                                                           | `scripts/arch/tiers.cjs:9,17-22`                                                                                                                                                        |
| A17 | Mã thông báo là chuỗi (không migration)                                                                                                                                                                        | `prisma/models/notifications.prisma:46,66`                                                                                                                                              |
| A18 | Seed tính số mua = ghế nền + `freeAfterBaseline`                                                                                                                                                               | `steps/catalog.steps.ts:273,285`; `fixture/shared-demo-v5/catalog.ts:80-98` (REVIEW R-7)                                                                                                |
| A19 | `judgeApplication` của allowlist chỉ xét loại, dịch vụ liên lạc, đã nghỉ — không xét gói; `AllowlistPublishService` dùng `CatalogApi`                                                                          | `allowlist.policy.ts:28-34`; `allowlist-publish.service.ts:22-27` (REVIEW R-6, R-14)                                                                                                    |

---

## Thiết kế từng phần (§3–§11)

### 3. Phần A — ChatGPT Business: Members + User leaderboard

#### 3.1. Hành vi đúng

1. IT phụ trách ứng dụng ChatGPT tạo hai nguồn: **Members** (`MEMBER_LIST`) và **User leaderboard** (`ACTIVE_IN_WINDOW`).
2. Mỗi lần xuất: nhập **Members trước** (`coverageFrom = coverageTo = ngày xuất`), rồi Leaderboard và **chọn** lần nhập Members cùng ngày cuối.
3. Dòng `Tokens > ngưỡng` (mặc định 0) ⟹ một ngày dùng ở **ngày cuối khoảng** (đếm thiếu, không đếm thừa).
4. Trong Members mà `Tokens = 0`/không dòng ⟹ không dùng trong khoảng; có ghế mà không trong Members ⟹ không phải thành viên ⟹ không dùng.
5. Độ phủ = hợp các khoảng; G3/G4 theo luật hiện có (30/60/90).
6. Là thành viên **không** phải "đăng nhập" (không câu "logged in after…").
7. Q-7: ghế **K1** không nhận kết luận vắng từ nguồn `ACTIVE_IN_WINDOW`.
8. I-5: `Tokens` có thể chỉ đếm Codex (U15). Seed dùng P&N; dữ liệu thật khai **P-O** tới khi thử U15 (runbook §12.3).

#### 3.2. Thiết kế

- `SourceTemplate.columns.activityAmount?: string`, `SourceTemplate.activityThreshold?: number` (≥ 0, mặc định 0, chỉ khi có `activityAmount`).
- `rowMeaning` suy từ template: `EVENT_LOG` · `LAST_ACTIVITY` · `ACTIVE_DATES` · `ACTIVE_IN_WINDOW` · `MEMBER_LIST`; trả ở `GET/POST/PATCH /usage-sources` và trên `EvidenceSource.rowMeaning` (null cho collector) — **HĐ-1** cho Q-7.
- `judgeTemplate`: `TEMPLATE_INVALID` `reason ACTIVE_IN_WINDOW_SHAPE`; `TEMPLATE_CAPABILITY_MISMATCH` (`activityThreshold` không `activityAmount`; có `activityAmount` mà một năng lực `memberList/lastActivity/eventDetail` = true); `judgeAggregateShape` coi `activityAmount` là cột dữ liệu; `limitationOf` hai câu P-O/P&N (nguyên văn SPEC 2.0 §4.2).
- `canConcludeAbsence` = `VENDOR ∧ P&N ∧ (capLastActivity ∨ capEventDetail ∨ rowMeaning = ACTIVE_IN_WINDOW)` (`vendor-source.policy.ts:93-95`, `usage-evidence.policy.ts:26-35`); `detectableGroups` P&N ⟹ G1..G4, P-O ⟹ `[]`.
- Khóa: nguồn có import `COMPLETED` ⟹ PATCH đổi `rowMeaning` ⟹ 409 `USAGE_SOURCE.IN_USE` `fields ['template']`; nguồn `ACTIVE_IN_WINDOW` có import ⟹ đổi `evidenceDirection` ⟹ `fields ['evidenceDirection']`.
- Đọc file: số `^\d+(\.\d+)?$` (rỗng = 0, khác ⟹ lỗi dòng `AMOUNT_INVALID`); `WINDOW_REQUIRED`; một ngày `{date: window.to, eventClass: VALUE, basis: ACTIVE_IN_WINDOW, windowFrom: window.from}`; không `AUTH_ONLY` cho nguồn này; JSON ⟹ `USAGE_IMPORT.REPORT_INVALID` `reason CSV_ONLY_SOURCE`.
- Lưu: `UsageActivityBasis + ACTIVE_IN_WINDOW` (migration enum riêng); `usage_activity_days.window_from date null` + CHECK `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL) AND (window_from IS NULL OR window_from <= activity_date)`; supersede: chứa trọn ⟹ thay, chồng một phần ⟹ giữ.
- Ghép roster: `rosterImportId` (multipart, tùy chọn) ⟹ `usage_imports.roster_import_id uuid null` (FK cùng bảng `ON DELETE RESTRICT`); kiểm ở xem trước **và** xác nhận:

| #   | Điều kiện                                                                                      | Mã (422)                                                                                        |
| --- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| R1  | nguồn `ACTIVE_IN_WINDOW` + P&N, thiếu `rosterImportId`                                         | `USAGE_IMPORT.ROSTER_REQUIRED`                                                                  |
| R2  | nguồn khác có `rosterImportId`                                                                 | `USAGE_IMPORT.ROSTER_NOT_ALLOWED`                                                               |
| R3  | roster không phải import `COMPLETED` của nguồn `MEMBER_LIST` chưa retired cùng `applicationId` | `USAGE_IMPORT.ROSTER_INVALID` `reason` = `NOT_A_ROSTER` / `OTHER_APPLICATION` / `NOT_COMPLETED` |
| R4  | `roster.coverageTo ≠ import.coverageTo`                                                        | `USAGE_IMPORT.ROSTER_INVALID` `reason DATE_MISMATCH`                                            |

Không kiểm "Members tải lên trong 2 ngày" (VERIFY M-1 — chặn seed nhập khoảng cũ); giới hạn "ngày khớp là IT tự khai".

- `NO_ASSIGNMENT` theo khoảng: ngày cửa sổ mở hồ sơ khi không quyền nào của ứng dụng chồng `[windowFrom, window.to]`.
- Màn theo ngày loại basis này; `GET /employees/{id}/usage-software` thêm `lastActiveWindow {from,to} | null` và (chi tiết) `activeWindows[] ≤ 20`, `vendorSources[].rowMeaning`. Luật/phủ định vẫn thấy `window.to`.
- Q-7 (`usage-rules-seat.service.ts`): ghế `provisioningType = 'K1'` dùng `verdictOfSources(sources.filter((s) => s.rowMeaning !== 'ACTIVE_IN_WINDOW'))`; ghế khác dùng `app.verdict`.

---

### 4. Phần B — Kiểm soát tài khoản trong workspace công ty

#### 4.1. Thành viên không ghế (I-2, Q-V2; R-2, R-3)

- **Hành vi:** khi xác nhận import của nguồn có `capMemberList`, người **đã khớp** (không qua bí danh) có tên ở `window.to` mà **không quyền nào của ứng dụng phủ bất kỳ ngày nào trong `[window.to, hôm nay]`** ⟹ mở/cập nhật finding `NO_ASSIGNMENT` loại **thành viên**.
  Ghế cấp **sau** ngày xuất (vd Jira ENG2/DES2 cấp hôm nay, Adobe DES3 qua R38) ⟹ không mở (R-3).
- **Lưu (TV-A, R-2):** migration `20261228000100` thêm `usage_no_assignment_findings.member_on date null`, `activity_seen boolean not null default true`.
  `NoAssignmentFindingRepo.openOrWiden(tx, input & { kind: 'ACTIVITY' | 'MEMBER'; memberOn?: BusinessDate })`:
  `MEMBER` mở mới ⟹ `first = last = member_on = window.to`, `activity_seen = false`; `MEMBER` lên finding đã có ⟹ `member_on = GREATEST`, ngày hoạt động giữ (nếu `activity_seen = false` thì `first = last = member_on`);
  `ACTIVITY` lên finding `activity_seen = false` ⟹ thay `first/last` bằng ngày hoạt động, `activity_seen = true`; `ACTIVITY` khác như hôm nay. `FindingRecord` thêm `memberOn: Date | null`, `activitySeen: boolean` (`usage/identity/identity.types.ts`).
- **Chữ hồ sơ (TV-B, HĐ-10):** `valuesOfNoAssignment({ firstActivityDate, lastActivityDate, memberOn, activitySeen })` ⟹ `activitySeen = false` ⟹ `vendorValue = 'Member on <YYYY-MM-DD>'` (cùng định dạng ISO với `Active on …` hiện có; FE định dạng ngày); `evidenceOn = memberOn`. `vendor-account-review.repo.ts` `openFindingsOf` đọc thêm hai cột.
- **Test:** roster người không ghế ⟹ 1 hồ sơ `Member on 2026-12-03`; ghế cấp sau `window.to` ⟹ 0; bí danh ⟹ 0; người vừa thành viên vừa dùng (ENG1) ⟹ một hồ sơ `Active from …`; nhập lại ⟹ vẫn một.

#### 4.2. Không tự quyết, không tự đóng hồ sơ về mình (C-1, Q-V1; R-15 Owner giữ)

- `POST /vendor-account-discrepancies/{id}/decision` và `POST /out-of-process-cases/{id}/closure`: người của hồ sơ = `actor.employeeId` ⟹ **403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`** (kiểm sau khóa hàng, trước mọi ghi). IT Admin khác làm như thường.

#### 4.3. Báo Super Admin khi hồ sơ nói về một IT Admin

- Mở hoặc mở lại hồ sơ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY` có `employeeId` là IT Admin dùng được ⟹ **`VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`** cho Super Admin dùng được (params `discrepancyId, employeeId, applicationId, source`; eventKey `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN:<discrepancyId>`; mẫu `provisioning-task-frame.service.ts:206-223`). Nhãn param `source` thêm ở `notification-labels.types.ts` nếu gate đòi (R-20).

#### 4.4. Super Admin xem hàng (chỉ đọc)

- Thêm `SUPER_ADMIN` cho `GET /vendor-account-discrepancies`, `GET /vendor-account-discrepancies/{id}`, `GET /out-of-process-cases`, `GET /out-of-process-cases/{id}`. Route ghi giữ vai cũ.

#### 4.5. Cờ tài khoản máy báo Super Admin (I-4)

- Bật cờ (`on: true`) ⟹ **`MACHINE_ACCOUNT_FLAG_SET`** cho Super Admin (params `assignmentId, employeeId, planId, byEmployeeId`; eventKey `MACHINE_ACCOUNT_FLAG_SET:<assignmentId>:<ISO giờ>`), cùng giao dịch với audit (`machine-account.service.ts:45-75`). Tắt cờ không báo.

#### 4.6. Đóng hồ sơ `NO_ASSIGNMENT` (OQ-1 = A, đã chốt)

| Thực tế                                                | Thao tác (API có sẵn)                                                                                                              | Nhãn FE                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Báo nhầm / có căn cứ (quyền dòng khác, Request hợp lệ) | `decision = FALSE_ALARM` + lý do                                                                                                   | "Báo nhầm / có căn cứ" |
| **Đã gỡ khỏi workspace**                               | `OUT_OF_PROCESS` + `companyAsset = true` ⟹ hồ sơ ngoài quy trình ⟹ `closure outcome = REVOKED`, `renewalCancelled = true`, tệp ≥ 1 | "Đã gỡ khỏi workspace" |

Không quyết định mới; mô tả OpenAPI thêm câu. Hệ quả đã biết: hồ sơ ngoài quy trình hiện ở hàng Finance, có thể nằm ở ô "thu hồi đến hạn" bảng IT tới khi đóng (REVIEW §2). `REMOVED_AT_VENDOR` sau demo (§15).

#### 4.7. Chỉ định danh `OPEN` chặn G3 (I-3)

- `usage-gates.policy.ts:119-132` vế "không thấy và còn định danh chưa khớp" chỉ tính `status = 'OPEN'`; vế ứng viên giữ. Độ tin cậy không đổi.

---

### 5. Phần N — Chỉ IT phụ trách ứng dụng nhập file vendor

- Áp `POST /usage-sources`, `PATCH /usage-sources/{id}`, `POST /usage-imports`, `POST /usage-imports/{id}/confirm` (`:309`), `POST /usage-imports/{id}/cancel` (`:350`).
- Người được làm = IT phụ trách **ứng dụng** (`CatalogApi.getApplicationResponsibleItAdminId`) và dùng được (`IdentityAccessApi.findUsableItAdminEmployeeIds`). Theo **ứng dụng** vì nguồn gắn ứng dụng; seed người phụ trách thuê bao = người tạo ứng dụng (`catalog.ts:80-98`, `catalog.steps.ts:207`) (R-16).
- Khác ⟹ **403 `USAGE_SOURCE.NOT_RESPONSIBLE`** / **403 `USAGE_IMPORT.NOT_RESPONSIBLE`**, `details.responsibleEmployeeId` (null khi không có). Super Admin đổi người theo luồng có sẵn (QĐ-118f). Route đọc giữ mọi IT Admin.

---

### 6. Phần C — #10 Tạm dừng khuyến nghị khi nghỉ dài

#### 6.1. Hành vi (US-03-03 AC-1, AC-2, AC-6; F-16…F-20)

1. Người giữ ghế đang nghỉ dài hôm nay (cùng định nghĩa cổng 3, `usage-rules-seat.service.ts:96-98`) và khuyến nghị G3/G4 chưa quyết (`PAUSABLE_STATES`) ⟹ **`PAUSED`** (`paused_for_leave = true`). Không tạm dừng `RECLAIM_DECIDED`.
2. Lượt luật tuần **không** đóng `OUT_OF_SCOPE` vì nghỉ dài. Bàn giao nghỉ việc **không qua nghỉ dài** ⟹ vẫn đóng `OUT_OF_SCOPE` (F-18).
3. **R-4:** nghỉ dài ⟹ chuyển bàn giao nghỉ việc: khuyến nghị đang `PAUSED` với `paused_for_leave = true` **giữ** `PAUSED` (`closeLeftOut` bỏ qua nó) tới khi G2 thay thế (`SUPERSEDED`; `internal-rules-g2.service.ts:119-121`, `ghost-seat.service.ts:119-134`).
4. Trưởng phòng quyết khuyến nghị đang dừng ⟹ 409 `GHOST_SEAT.PAUSED` (câu: "…while its holder is in a transfer or on long leave").
5. Hết nghỉ dài (và **không** đang điều chuyển chồng, **không** đang bàn giao) ⟹ mở lại như điều chuyển: tầng `MONITOR` về `OPEN`; tầng khác vào hàng chờ với **hạn mới**; ghế đã hết ⟹ `SEAT_ENDED`.
6. **R-5, nghỉ dài + điều chuyển:** `leave.pause` bỏ qua khuyến nghị đã `PAUSED` (do điều chuyển); `leave.resume` bỏ qua người còn điều chuyển chồng (`PersonnelApi.getTransfersInOverlap`); `transfer.resumeOne` khi người **đang nghỉ dài hôm nay** ⟹ **đổi cờ nguyên nhân** (`pauseTransferId = null`, `pausedForLeave = true`) thay vì vào hàng chờ. Mỗi khuyến nghị chỉ một cờ nguyên nhân tại một thời điểm.
7. KPI-5 không đổi code (F-19).

#### 6.2. Thiết kế

- Migration `20261228000200_tv_ghost_seat_leave_pause`: cột `paused_for_leave boolean not null default false`; thay CHECK `ghost_seat_recommendations_pause` bằng `ghost_seat_recommendations_pause_cause`:
  `(paused_at IS NULL AND pause_transfer_id IS NULL AND NOT paused_for_leave) OR (paused_at IS NOT NULL AND ((pause_transfer_id IS NOT NULL) <> paused_for_leave))`.
- **R-1:** `ghost-seat/ghost-seat.repo.ts` `dataOf(patch)`: khi `patch.pausedAt === null` ⟹ ghi kèm `pausedForLeave: false`. Nhờ vậy `enterQueue` (`decision-routing.service.ts:85-97`) và `backToOpen` (`decision-transfer.service.ts:169-188`) không cần sửa.
- `optimization/decision/decision-leave.service.ts` (mới): `pause(day: FollowUpDay): Promise<number>`, `pauseIfOnLeave(ids: readonly string[], today: BusinessDate, now: Date): Promise<void>`, `resume(day: FollowUpDay): Promise<number>`; đọc `PersonnelApi.getLeaveIntervals(employeeIds, today, today)`; chuyển `PAUSED` bằng `GhostSeatService.transition(…, { pausedAt: now, pausedForLeave: true }, 'GHOST_SEAT.PAUSED', SYSTEM, { cause: 'LONG_LEAVE' })`; mở lại bằng `resumeStepOf` + `DecisionRoutingService.enterQueue(…, { action: 'GHOST_SEAT.RESUMED', facts: { cause: 'LONG_LEAVE' } })`.
- `decision-transfer.service.ts`: `resumeOne` đổi cờ khi người đang nghỉ dài (R-5).
- `decision-follow-up.service.ts`: `run` và `routeNow` gọi `leave.pause`, `leave.resume` sau cặp điều chuyển; tally thêm `pausedForLeave`, `resumedFromLeave`. `decision.service.ts:80`: gọi thêm `leave.pauseIfOnLeave`.
- `usage-rules-seat.service.ts` `closeLeftOut`: `OUT_OF_SCOPE` chỉ khi `run.handingOver.has(employeeId)` **và** khuyến nghị không phải `PAUSED` có `pausedForLeave = true` (R-4).
- Không thêm field API (FE hiện `PAUSED`).

#### 6.3. Test

- Unit `decision-leave.service.spec.ts`: chỉ dừng khi nghỉ hôm nay; bỏ `RECLAIM_DECIDED`, bỏ đã `PAUSED`; resume ⟹ hàng chờ hạn mới / `OPEN` / `SEAT_ENDED`; còn điều chuyển ⟹ giữ; đang bàn giao ⟹ giữ.
- Unit `decision-transfer.service.spec.ts`: hết điều chuyển mà đang nghỉ dài ⟹ đổi cờ, không vào hàng chờ, không thông báo.
- Unit repo: patch `pausedAt: null` ⟹ dữ liệu có `pausedForLeave: false`.
- Integration (CI): nghỉ dài ⟹ `PAUSED`; quyết ⟹ 409 `GHOST_SEAT.PAUSED`; quay lại ⟹ `AWAITING_DECISION` + `decisionDueOn` mới (ca bắt lỗi R-1); tầng `MONITOR` ⟹ `OPEN`; nghỉ dài ⟹ bàn giao ⟹ lượt tuần ⟹ vẫn `PAUSED` ⟹ G2 ⟹ `SUPERSEDED`; bàn giao không qua nghỉ dài ⟹ `OUT_OF_SCOPE`; hàng có cả hai cờ ⟹ 23514.
  Ca cũ `ghost-seat-g3-g4.integration-spec.ts:558-585` ("holder now on long leave closes OUT_OF_SCOPE") đổi kỳ vọng (D-n).
- Demo F-20: Super Admin xác minh N01 của ENG5 ⟹ bấm "Chạy luật" (`routeNow`) ⟹ ENG5·Jira G3 `PAUSED`.

---

### 7. Phần D — #7 MF-5: hạn và nhắc quá hạn tác vụ thu hồi nguồn `GHOST_SEAT`

#### 7.1. Hành vi

1. Quyết _Thu hồi_ G3/G4 ⟹ tác vụ có `dueOn = decisionDueOn(notBefore, N, nonWorking)` (ngày LV thứ N, `notBefore` là ngày 1 nếu là ngày LV) — dùng lại `decision-routing.policy.ts:23-30` (R-12).
   N = tham số **`REVOCATION_DUE_WORKING_DAYS`** (int 1..30, mặc định **5**, ngày làm việc, nhóm `PERSONNEL` hoặc `USAGE` theo vị trí hợp nhất, `source: 'QĐ-116q, FR-8.2'`) — tên chung (R-13, Owner); trước demo **chỉ** nguồn `GHOST_SEAT` đọc nó (F-24).
2. IT mở lại thu hồi sau khi tác vụ cũ đóng thất bại ⟹ `dueOn = decisionDueOn(max(hôm nay, notBefore), N, …)`.
3. Quá hạn (hôm nay > hạn **của lý do `GHOST_SEAT`**, tác vụ chưa `COMPLETED`/`CLOSED_FAILED`/`CANCELLED`, **không** có lý do nghỉ việc/nghỉ đột ngột còn đứng — R-24) ⟹ mỗi ngày LV một **`GHOST_SEAT_REVOCATION_OVERDUE`** cho: người đã nhận tác vụ (nếu dùng được) ⟹ IT phụ trách phòng của tác vụ ⟹ mọi IT Admin dùng được. Không Super Admin.
4. Không backfill tác vụ cũ. Seed không có tác vụ MF-5 quá hạn (quyết D0 ⟹ hạn ≥ D0+7 lịch + 5 LV) ⟹ nhắc chỉ chứng minh bằng test.

#### 7.2. Thiết kế

- `operating-parameters/parameter-definitions.policy.ts`: định nghĩa tham số (thêm cuối).
- `decision-reclaim.service.ts:60-95`: `timing: { notBefore, dueOn }`; `board-reclaim.service.ts` `reopen` (`:86-112`): cùng tính.
- `licensing/provisioning/revocation-due/` (mới): `ghost-seat-revocation-overdue.repo.ts` (đọc hạn của lý do `GHOST_SEAT` từ `provisioning_task_reasons`, bỏ tác vụ có lý do `DEPARTURE`/`ABRUPT_DEPARTURE` còn đứng), `ghost-seat-revocation-overdue.service.ts` (`noticeOverdue(now?: Date): Promise<number>`), `ghost-seat-revocation-overdue.job.ts` (mỗi giờ, chỉ ngày LV), `revocation-overdue-recipient.policy.ts` (`overdueRecipientsOf(...)`).
  Params `taskId, assignmentId, employeeId, applicationId, dueOn`; eventKey `GHOST_SEAT_REVOCATION_OVERDUE:<taskId>:<today>`. Không audit (khóa chống trùng đủ).

---

### 8. Phần E — #11a Checklist khởi tạo bước 5

- Bước 5 `USAGE` = **`DONE`** khi có ≥ 1 import usage `COMPLETED` hoặc ≥ 1 dòng `ai_usage_days`; không thì **`INCOMPLETE`** `reasons: ['NO_USAGE_YET']`; không chặn bước nào.
- `scripts/arch/tiers.cjs`: `SAME_TIER.onboarding = ['usage']`; `docs/rules/module-structure.md`: thêm dòng bảng T6 `onboarding → usage` (lý do: chỉ đọc số đếm qua `usage/public`); ADR-0019 (`docs/decisions/0019-…`) thêm một dòng ngoại lệ (R-19); `pnpm arch:graph` sinh lại `docs/generated/module-graph.md`.
- `usage/public/usage-setup.api.ts` (mới) `UsageSetupApi.hasUsage(tx?: DbTx): Promise<boolean>`; export từ `UsageModule`; `OnboardingModule` import `UsageModule`.
- DTO bước 5: `status` `DONE|INCOMPLETE`, `reasons` `NO_USAGE_YET`.

---

### 9. Phần F — C-2 Xóa dữ liệu collector quá 6 tháng

- Xóa `ai_usage_days` (`usage_date`), `tool_status_snapshots` (`observed_at`, cửa sổ cascade), `intake_rejections` (`received_at`) cũ hơn mốc = hôm nay − `COLLECTOR_RETENTION_MONTHS` (hằng **6** trong `usage/collector-retention`, chú thích "khớp `LOOK_BACK_MONTHS` của devices" — hằng đó không export, R-11); ngày không tồn tại ⟹ cuối tháng (mốc xóa ≤ mốc nhận).
- Job mỗi giờ (mẫu `vendor-account-evidence-retention.job.ts`), **không** khóa ngày (R-23): xóa theo mốc tự lặp-an-toàn; lô ≤ 5 000 dòng/lệnh; audit hệ thống `COLLECTOR_DATA.PURGED` `{aiUsageDays, toolStatusSnapshots, intakeRejections, before}` **chỉ khi xóa > 0**. Hai tiến trình cùng xóa có thể ghi hai audit (giới hạn chấp nhận).
- **Giới hạn (R-10):** ngưỡng `DETECTION_THRESHOLD_DAYS` > ~180 ngày thì xóa collector có thể làm mất "ngày dùng cuối" từ collector ⟹ khuyến nghị ngưỡng ≤ 180 (ghi BRD, không đổi tham số).
- Nhánh xóa theo người nghỉ việc + 30 ngày (FR-10.6) — sau demo.

---

## 10. Phần G — Seed MF-5 (lane TV-S)

### 10.1. Thao tác vận hành chỉ cho seed (D-48, Q-T3 = A, R-6)

| Thao tác                                                                                        | File (mới)                                                                                                                                            | Làm gì                                                                                                                                                                                                                                                                                       | Audit (`OPERATOR`)                       |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `LocalDemoAllowlistApi.publishAsOf(organizationId, entries, publishedAt, byEmployeeId, reason)` | `usage/public/local-demo-allowlist.api.ts`, `usage/allowlist/local-demo/allowlist-backdate.repo.ts`, `usage/usage-local-seed-facade.module.ts`        | `entries: { tool; applicationId; application: { kind; isCommunicationService; retiredAt } }[]` — seed đọc ứng dụng qua `GET /applications/{id}` rồi truyền vào; facade gọi `judgeApplication` thuần; chèn phiên bản kế tiếp, `published_at` > bản trước và ≤ now; cùng danh sách ⟹ `PRESENT` | `DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF` |
| `LocalDemoCollectorApi.backdateCollectionStart(registrationId, from)`                           | `devices/public/local-demo-collector.api.ts`, `devices/registry/local-demo/collector-backdate.repo.ts`, `devices/devices-local-seed-facade.module.ts` | `acknowledged_from = from` chỉ khi `ACTIVE` và `acknowledged_from > from`                                                                                                                                                                                                                    | `DEMO_DATASET.COLLECTION_BACKDATED`      |
| `LocalDemoCollectorApi.setLastAccepted(credentialId, at)`                                       | như trên                                                                                                                                              | `last_accepted_at = at`, chỉ khi `at ≤ now`                                                                                                                                                                                                                                                  | `DEMO_DATASET.LAST_ACCEPTED_SET`         |

- `UsageLocalSeedFacadeModule`, `DevicesLocalSeedFacadeModule` chỉ nạp `DatabaseModule` + `AuditModule` (không `CatalogModule`).
- Gốc mới `src/cli/seed/seed-graph.module.ts` (`SeedGraphModule`) import `SeedCliModule` + hai facade; `seed.command.ts` trỏ `graph` vào đó, `app.get(...)` vào `DemoRunInput` (`allowlistSeed?`, `collectorSeed?`, thêm cuối).
  Dependency-cruiser cho phép `src/cli/**` → `*.module.ts` và `public/` (luật `composition-root-public-door` — REVIEW §2).
- **Gate (R-6, thêm kiểm, không nới):** `test/gates/module-graph.gate-spec.ts` thêm `SeedGraphModule` vào 3 kiểm (không mount ở API/worker; chỉ nạp thứ nó ghi; hợp đồng seed — `:650-676`, `:791-821`, `:823-846`); `test/gates/operational-commands.gate-spec.ts` `COMMAND_ONLY_FILES` (`:35-50`) thêm 2 facade module + `seed-graph.module.ts`.
- Giới hạn (R-17): bản ghi xác nhận (chỉ-ghi-thêm) mang giờ seed, cửa sổ nhận lùi D0−31 ⟹ màn máy cho thấy nhận dữ liệu trước giờ xác nhận — ghi README + lời kể.

### 10.2. Bẫy TC-2 (F-26, I-8; R-7)

| #   | Ghế                                                                                                                        | Cổng                           | Kỳ vọng                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| T1  | ITA2 · Jira (ghế nền mới), "last seen" D0−100; **ITA1** bật cờ tài khoản máy (Super Admin nhận `MACHINE_ACCOUNT_FLAG_SET`) | 2                              | `EXCLUDED` `SERVICE_ACCOUNT`, 0 khuyến nghị |
| T2  | Một người **ngoài ENG**, ghế M365 nền mới, dòng M365 cuối D0−100, nghỉ dài ghi trong seed trước lượt luật đầu              | 3                              | `EXCLUDED` `LEAVE_OR_HANDOVER`, 0           |
| T3  | Một người ghế Figma cấp D0−40, có `Signed in` sau D0−40                                                                    | định danh qua ⟹ độ phủ 40 < 60 | `INSUFFICIENT_EVIDENCE` `COVERAGE`, 0       |

- **Giữ số mua (R-7):** thêm ghế nền T1/T2/T3 thì **giảm `freeAfterBaseline` 1** ở Jira (4 ⟹ 3), M365 (4 ⟹ 3), Figma (3 ⟹ 2) (`catalog.ts:80,85,97`). Ràng buộc: mỗi kho còn đủ ghế cho các Request cấp từ kho hiện có và ≥ 1 ghế dư (G1 không đổi) — spec fixture kiểm.
- Người T2/T3: không ENG, không đụng ca G có sẵn, không Request đang chờ ứng dụng đó; ghi README.

### 10.3. ChatGPT Business 4 khoảng (F-1, Q-V6, OQ-2 = A)

- Ghế Team nền: ITA1, FIN1, DES1; `freeAfterBaseline` giữ 2 ⟹ sau R55 còn 1 dư; số mua 3 ⟹ 5 (chấp nhận, R-7) ⟹ S6 so trước/sau (§10.7).
- Hai nguồn (không tiền tố `[W8]`): Members (`MEMBER_LIST`) và User leaderboard (`activityAmount: 'Tokens'`, ngưỡng 0, P&N, `LOOSE`, định nghĩa ghi "chưa xác minh Tokens gồm Chat"); header thật (SPEC 2.0 §11.5); 4 khoảng W1 `[D0−120,−76]` · W2 `[−75,−46]` · W3 `[−45,−16]` · W4 `[−15,−1]`.

| Người | Ghế                    | Members   | Tokens W1/W2/W3/W4    | Kỳ vọng                                                                                                      |
| ----- | ---------------------- | --------- | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| ITA1  | Team nền               | có        | >0 cả 4               | `ACTIVE`                                                                                                     |
| FIN1  | Team nền               | có        | >0 / 0 / vắng / vắng  | **G4 `REVIEW`** (75 ngày), FINH quyết                                                                        |
| DES1  | Team nền               | **không** | vắng                  | **G3 `ACTION`**, DESH quyết                                                                                  |
| ENG1  | không                  | có        | vắng / vắng / >0 / >0 | `NO_ASSIGNMENT` `Active from …`                                                                              |
| ITA2  | không                  | **có**    | 0 cả 4                | `NO_ASSIGNMENT` `Member on …`; Super Admin nhận `…ABOUT_IT_ADMIN`; ITA2 bị 403 `OWN_DISCREPANCY`, ITA1 quyết |
| ENGH  | Team cấp hôm nay (R55) | không     | —                     | `EXCLUDED` ghế mới                                                                                           |

### 10.4. Hồ sơ SBF-08 trong seed: **đúng 2 `NO_ASSIGNMENT`** (ENG1, ITA2)

| Dòng fixture đổi (lane TV-S)                                                                             | Vì sao                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared-demo-v5/devices.ts:21-29` bỏ `unlistedTools: ['CLAUDE_CODE']`                                    | `COLLECTOR_UNLISTED` 1 ⟹ 0                                                                                                                      |
| `shared-demo-v5/usage.ts` nguồn GitHub: bỏ `row('NV-ENG2', null)` (ENG2 không ghế GitHub, `seats.ts:28`) | I-2 sẽ mở `Member on` (OQ-2)                                                                                                                    |
| `shared-demo-v5/usage.ts` nguồn Figma: `row('NV-FIN1', 3)` ⟹ `row('NV-FIN1', null)`                      | sự kiện `Edited file` D0−8 (`vendor-files.ts:176-177`) trước ghế cấp D0−5 mở `NO_ASSIGNMENT` hoạt động hôm nay (VERIFY); ghế mới vẫn `EXCLUDED` |
| Jira ENG2/DES2 (ghế hôm nay), Adobe DES3 (R38 cấp hôm nay), M365 ITA2/ENG3                               | **giữ** dòng: luật R-3 (phủ `[window.to, hôm nay]`) không mở hồ sơ                                                                              |
| `UNMATCHED_IDENTITY` CEO·Figma                                                                           | giữ (bẫy TC-2 "định danh chưa khớp"; còn `OPEN`)                                                                                                |
| Hồ sơ ngoài quy trình                                                                                    | 0                                                                                                                                               |

Việc này của **lane TV-S gói này**; gói "làm lại seed gọn" giữ nguyên dữ liệu MF-5 mới.

### 10.5. Collector 6 máy ~31 ngày (Codex + Claude Code + agy)

- **BR Owner (R-18, DECISIONS dòng 245-246):** collector chỉ cài trên máy của người **đang dùng** một trong 3 công cụ.
- Danh mục: ứng dụng `antigravity` "Google Antigravity" + gói K1 `antigravity-ai-pro` không thuê bao (Q-4); ứng dụng `claude` "Claude" (Anthropic) **không gói** (R-14). Tạo ứng dụng không gói qua API: **chưa xác minh** — bị từ chối ⟹ dừng, ghi D-n.
- Allowlist v1 `CODEX→chatgpt`, `CLAUDE_CODE→claude`, `ANTIGRAVITY_CLI→antigravity` qua `publishAsOf(D0−31 07:00)`; xác nhận qua API rồi `backdateCollectionStart(D0−31 08:00)`; `handedOverOn` D0−60.
- Route Tool: `POST /device-enrollments` → mỗi lượt `GET /device-session` → `POST /ai-usage-batches` (≤ 7 ngày, dạng `be_batch.py:82-85`) → `POST /ai-tool-status-snapshots`. 5 lượt `generatedAt` quá khứ: L1 `[D0−30..−24]`@D0−23 08:00 · L2 `[−23..−17]`@D0−16 · L3 `[−16..−10]`@D0−9 · L4 `[−9..−3]`@D0−2 · L5 `[−2..D0]`@now.

| Máy (holder)         | Công cụ · kiểu dùng                                | Gửi                                                  | Bản chụp lượt cuối                                                      |
| -------------------- | -------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| SV-LT-001 (ENG1)     | CODEX dùng đều · agy ít (thứ Ba)                   | đều tới D0                                           | CODEX `PRIMARY 35/SECONDARY 20`; agy `FIVE_HOUR 10/DAILY 5/WEEKLY 3`    |
| SV-LT-002 (ENG2)     | CODEX dùng đều · CLAUDE_CODE dùng đều              | đều tới D0                                           | CODEX `PRIMARY 50/SECONDARY 30`; CLAUDE_CODE `SESSION 40/WEEKLY_ALL 25` |
| SV-LT-006 (ITA1) mới | CODEX đều · agy đều                                | đều tới D0                                           | CODEX `PRIMARY 96` (**gần hết**); agy `WEEKLY 60`                       |
| SV-LT-007 (ENGH) mới | CODEX **ít** (chỉ thứ Sáu — R-18: người đang dùng) | đều tới D0                                           | CODEX `PRIMARY 5/SECONDARY 2`, `LOGGED_IN`                              |
| SV-LT-008 (DESH) mới | agy ít (thứ Ba)                                    | **STALE**: L1, L2 rồi `setLastAccepted(D0−16 08:00)` | agy `DAILY 20`                                                          |
| SV-LT-009 (FIN1) mới | agy đều · CODEX `NOT_OBSERVABLE`                   | đều tới D0                                           | agy `DAILY 100` (**hết**); CODEX `LOGGED_OUT`, `NOT_SUPPORTED`          |

- SV-LT-003 (DES1, chờ xác nhận) và SV-LT-004 (DES3, yêu cầu dừng): giữ ca xác nhận/dừng; README ghi họ là người dùng agy (máy chưa/không gửi) — lời kể BR.
- Idempotent: `present` theo số ngày (≥ 31/công cụ, STALE 14); ≤ 20 request/credential.

### 10.6. Thông báo theo dõi đúng sự thật (AUDIT I-3, C-2; R-26)

`DEVICES_V5.monitoringNotice` (`devices.ts:80-91`), giữ cờ:

- `collected`: "Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Tại máy, bộ thu thập đọc và lưu 30 ngày email tài khoản AI và số dùng theo ngày để hiển thị cho bạn; email không gửi lên hệ thống. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng."
- `notCollected`: "Không gửi khỏi máy nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web; bộ thu thập chỉ đọc tại máy để đếm."
- `retention`: "Số dùng theo ngày trên hệ thống lưu 6 tháng; bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Chỉ IT Admin và chính bạn xem chi tiết."
- `stopRight`: "Người giữ máy gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xác nhận dừng thì hệ thống thôi nhận dữ liệu và bộ thu thập xóa dữ liệu chờ gửi. Bản hiện tại của bộ thu thập vẫn có thể ghi tại máy tới khi gỡ; chọn xóa dữ liệu khi gỡ để xóa dữ liệu đã lưu tại máy."

### 10.7. Kết quả kỳ vọng (chênh lệch trước/sau trên cùng DB tạm, R-7, N-2)

| Đo                         | Chênh lệch                                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1                         | 0                                                                                                                                                  |
| G3 / G4                    | +1 DES1·ChatGPT `ACTION` / +1 FIN1·ChatGPT `REVIEW`                                                                                                |
| Ghế bẫy T1–T3              | 0 khuyến nghị; `EXCLUDED`, `EXCLUDED`, `INSUFFICIENT_EVIDENCE`                                                                                     |
| Hồ sơ                      | `COLLECTOR_UNLISTED` 1 ⟹ 0; `NO_ASSIGNMENT` 1 (FIN1·Figma) ⟹ **2** (ENG1, ITA2); `UNMATCHED_IDENTITY` 1 giữ                                        |
| Collector                  | 6 máy, ≥ 31 ngày/công cụ (SV-LT-008: 14, `lastAcceptedAt` D0−16 08:00)                                                                             |
| FINH·Figma tác vụ thu hồi  | có `dueOn` = `decisionDueOn(notBefore, 5)`                                                                                                         |
| Checklist bước 5           | `DONE`                                                                                                                                             |
| Thông báo Super Admin      | +1 `MACHINE_ACCOUNT_FLAG_SET`, +1 `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`                                                                      |
| Số mua Jira / M365 / Figma | **không đổi**; ChatGPT 3 ⟹ 5                                                                                                                       |
| Gói hóa đơn kỳ (R-7)       | tập tác vụ khóa AC-7.1 của gói hóa đơn kỳ, cờ trên hóa đơn W8/W9, đèn ngân sách mọi phòng: **so trước/sau**, lệch ⟹ sửa fixture, ghi `SEED-RUN.md` |

---

## 11. Phần H — Tool (`Tool-SEP`, Phú review)

| Việc                                                                                                          | File                                                                                                                    | Test (R-22)                                                       | Tiêu chí                                                                                           |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Che email trong HTML mặc định (`a***@domain`), dòng "Chỉ trên máy này, không gửi lên hệ thống", sửa docstring | `report_html.py` (`:620-644`, `:701-767`, `:883-889`), `claude_accounts.py:153`, `report.py:1-7`, `__main__.py:198-236` | `tests/test_report.py`, `tests/test_claude_accounts.py`           | HTML mặc định không email đầy đủ; cờ `--show-full-email` khi chạy tay                              |
| Dọn kho công cụ đã bỏ chọn                                                                                    | `usage_retention.py:87-88`                                                                                              | `tests/test_usage_retention.py`                                   | Bỏ chọn Claude ⟹ dữ liệu Claude > 30 ngày vẫn bị dọn                                               |
| Gỡ Claude Enterprise Analytics khỏi desktop                                                                   | `claude_enterprise.py`, `__main__.py:205-215`, `report_html.py:773-791`                                                 | `tests/test_claude_enterprise.py`, `tests/test_desktop_frozen.py` | Bản frozen không gọi API Admin, không khối Enterprise                                              |
| Sửa tài liệu sai                                                                                              | `USER_GUIDE_VI.md:38,68,328`, `README.md:40,75`, `QUICKSTART-TEST.md:45`, `WINDOWS-APP-VI.md:55,96`                     | —                                                                 | Không còn "không upload gì", "agy chưa gửi", "credentials never read"; khuyên cài `%LOCALAPPDATA%` |

Không đổi wire, không đổi logic bắt usage; không chữ "Xác nhận tự gửi" (đi cùng T-1 sau demo).

---

## 12. Lệnh, cấu trúc, vận hành

### 12.1. Lệnh

```bash
pnpm install --frozen-lockfile && pnpm prisma:validate && pnpm prisma:generate
# be-quick-check: typecheck, lint, arch:check, rules:check, test:gates, openapi:export không drift, jest từng file
pnpm jest <spec>
gh workflow run ci.yml --ref <nhánh>                         # full CI chỉ trên GitHub
# migration (4 bước): pnpm db:migrate:dev --create-only --name <tên> ⟹ đổi tên thư mục đúng mốc ⟹ pnpm db:migrate:dev ⟹ pnpm prisma:validate && pnpm prisma:generate
pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <db tạm>   # chỉ TV-S S6
pnpm seed:local -- --fixture shared-demo-v5 --continue                  # exit 2
python -m unittest discover -s tests -v                                  # Tool
```

### 12.2. Cấu trúc (thư mục đổi)

```text
usage/{vendor-source,vendor-import,usage-evidence,usage-overview,identity/no-assignment-finding.repo.ts,identity/identity.types.ts}, usage/public/usage-evidence.types.ts   A, N, I-2
usage/{vendor-account-review,vendor-account-review-queue}, licensing/machine-account, usage/collector-retention (mới), onboarding, usage/public/usage-setup.api.ts   B, E, F
optimization/{decision,ghost-seat,board/board-reclaim.service.ts,usage-rules}, licensing/provisioning/revocation-due (mới), operating-parameters   C, D, I-3, Q-7
src/cli/seed/**, usage|devices local-seed facade, test/gates/{module-graph,operational-commands}.gate-spec.ts   G
prisma/models/{usage,optimization}.prisma; prisma/migrations/20261228*
```

### 12.3. Runbook dữ liệu thật

- Leaderboard: khoảng ≤ 31 ngày liền nhau; khai P-O tới khi thử U15; định danh lạ: khớp hoặc bỏ qua (`DISMISSED` không chặn G3 nữa).
- Ngưỡng ghế ma ≤ 180 ngày (R-10). Deploy 06/12 không phát hành thông báo cờ tài khoản.

---

## 13. Ranh giới

- **Luôn:** spec assert mã lỗi; migration 4 bước, mốc `20261228*`; không sửa vùng gói hóa đơn kỳ; file chung thêm-cuối; seed không SQL nghiệp vụ; không chép email/tên thật.
- **Hỏi trước:** đổi luật ngoài SPEC (D-n); cạnh `SAME_TIER` khác `onboarding → usage`; integration local.
- **Không bao giờ:** nguồn `ACTIVE_IN_WINDOW` P-O kết luận vắng; IT quyết/đóng hồ sơ về mình; `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT` trong seed; đổi wire Tool; push `dev`/`main`.

---

## 14. Tiêu chí hoàn thành (đo được)

**A** — AC-A1 Leaderboard `Tokens > 0` ⟹ 1 dòng `ACTIVE_IN_WINDOW` (`window_from = from`, `activity_date = to`); `0`/rỗng ⟹ 0 dòng, 0 `AUTH_ONLY`; `'1,840,000'` ⟹ `AMOUNT_INVALID`; JSON ⟹ 422 `CSV_ONLY_SOURCE`.
AC-A2 R1…R4 đúng mã/`reason` ở xem trước và xác nhận. AC-A3 P&N ghép roster ⟹ `canConcludeAbsence true`, 4 nhóm; P-O ⟹ false, `[]`.
AC-A4 ngoài roster ⟹ G3; trong roster 75 ngày ⟹ G4 `REVIEW` không câu "logged in after"; P-O ⟹ `INSUFFICIENT_EVIDENCE`; Figma `Signed in` vẫn sinh câu.
AC-A5 khóa `IN_USE` `fields`. AC-A6 màn theo ngày không chứa `window.to`, có `activeWindows`; `evidenceFor` vẫn có. AC-A7 Q-7 K1 ⟹ `INSUFFICIENT_EVIDENCE`, K2 ⟹ G3.

**B, N** — AC-B1 roster không ghế ⟹ 1 hồ sơ `vendorValue 'Member on 2026-12-03'`; ghế cấp sau `window.to` ⟹ 0; bí danh ⟹ 0; thành viên + dùng ⟹ một hồ sơ `Active from …`.
AC-B2 quyết/đóng hồ sơ về mình ⟹ 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`, không ghi, không audit. AC-B3 hồ sơ về IT Admin ⟹ 1 thông báo Super Admin; mở lại ⟹ thêm 1; người thường ⟹ 0.
AC-B4 Super Admin `GET` hai hàng 200, route ghi 403. AC-B5 bật cờ máy ⟹ 1 `MACHINE_ACCOUNT_FLAG_SET`; tắt ⟹ 0. AC-B6 chỉ `DISMISSED` ⟹ G3; có `OPEN` ⟹ `UNMATCHED_IDENTITY`.
AC-B7 "đã gỡ" đi trọn `OUT_OF_PROCESS` ⟹ `REVOKED` + tệp. AC-N1 IT không phụ trách ⟹ 403 hai mã, `responsibleEmployeeId`; không IT dùng được ⟹ `null`.

**C, D, E, F** — AC-C1 nghỉ dài ⟹ `PAUSED`; AC-C2 quyết ⟹ 409 `GHOST_SEAT.PAUSED`; AC-C3 quay lại ⟹ `AWAITING_DECISION` hạn mới (R-1), `MONITOR` ⟹ `OPEN`; AC-C4 nghỉ dài ⟹ bàn giao ⟹ vẫn `PAUSED`, G2 ⟹ `SUPERSEDED` (R-4); bàn giao không qua nghỉ dài ⟹ `OUT_OF_SCOPE`; AC-C5 nghỉ dài + điều chuyển: một cờ, mở lại khi cả hai hết, không thông báo thừa (R-5); hai cờ ⟹ 23514.
AC-D1 quyết 03/12/2026 (thứ Năm) ⟹ `notBefore` 10/12 ⟹ `dueOn` 16/12; AC-D2 quá hạn ⟹ 1 thông báo/ngày LV đúng người (3 nhánh), cuối tuần 0, chạy lại cùng ngày 0, nguồn `TRANSFER` 0, tác vụ có lý do nghỉ việc còn đứng 0.
AC-E1 bước 5 `DONE` (import hoặc ngày collector) / `INCOMPLETE` `NO_USAGE_YET`; `arch:check` xanh. AC-F1 xóa đúng mốc ở 3 bảng + cascade, audit có số đếm; chạy lại ⟹ 0 xóa, 0 audit.

**G, H** — AC-G1 `--confirm-reset` không `conflict`/`failed`; `--continue` exit 2 cùng ngày; D0+1 chứng minh bằng spec đồng hồ tiêm + chạy lại thật sáng hôm sau (R-21). AC-G2 bảng §10.7, đúng 2 `NO_ASSIGNMENT`. AC-G3 collector như §10.5.
AC-G4 audit `DEMO_DATASET.*` ×6/×1/×1; thông báo §10.6. AC-H1 `python -m unittest discover -s tests -v` xanh; Phú duyệt.

**Chung:** be-quick-check xanh; CI GitHub xanh sau commit cuối; merge-audit: `prisma migrate deploy` DB rỗng + drift + CI `dev` + `seed:reset`.

### 14.1. OpenAPI và mô tả API cho FE

| Operation                                                      | Đổi                                                                                                               |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `usageSourceCreate/Update/Get/List`, `contractUsageSourceList` | `template.columns.activityAmount`, `template.activityThreshold`, `rowMeaning`; 403 `USAGE_SOURCE.NOT_RESPONSIBLE` |
| `usageImportUpload`, confirm, cancel                           | `rosterImportId`; 422 `ROSTER_*`, `CSV_ONLY_SOURCE`; 403 `USAGE_IMPORT.NOT_RESPONSIBLE`                           |
| `employeeUsageSoftwareList/Get`                                | `lastActiveWindow`, `activeWindows`, `vendorSources[].rowMeaning`                                                 |
| `vendorAccountDiscrepancyList/Get`, `outOfProcessCaseList/Get` | vai `SUPER_ADMIN` đọc; `vendorValue` "Member on YYYY-MM-DD"                                                       |
| `vendorAccountDiscrepancyDecide`, `outOfProcessCaseClose`      | 403 `OWN_DISCREPANCY`; câu "đã gỡ khỏi workspace"                                                                 |
| `ghostSeatRecommendationDecide`                                | câu 409 `PAUSED` gồm nghỉ dài                                                                                     |
| `onboardingChecklistGet`                                       | bước 5 `DONE`/`INCOMPLETE`, `NO_USAGE_YET`                                                                        |

Tài liệu FE (Docs `Figma UI-UX/API-Integration/`): `reference/usage-ghost-seats.md`, `reference/devices-and-ai-usage.md`, `reference/onboarding.md`, `enums.md`, `catalog/errors.md`, `notifications.md` (3 mã), `changes/2026-12-xx-tool-vendor.md`, `CHANGELOG.md`, `coverage-manifest.json`, revision BE + sha256.

### 14.2. Tài liệu Docs cần sửa (điều phối)

| Tài liệu     | Sửa                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QĐ (QĐ-121+) | bỏ Shadow IT, giữ kiểm soát tài khoản workspace (sửa QĐ-111y, QĐ-116k, phần SBF-07a của QĐ-96e/103m); ChatGPT Members+Leaderboard; làm rõ FR-4.8 (thành viên không ghế, phủ `[ngày xuất, hôm nay]`); C-1/I-4 + 2 luật chặn (R-15); người nhập file; #10; QĐ-116q làm rõ (hạn từ hết ân hạn, tham số chung); #11a; C-2 6 tháng; Claude Code trong allowlist không gói; BR cài collector |
| BRD          | **PP-4** "kiểm soát tài khoản trong workspace công ty"; §5.6/FR-6; FR-4.8, FR-4.2/4.10/4.11, FR-8.2, FR-9.6, FR-10.6, §5.4.4b (BR cài), Phụ lục C, Phụ lục D.1/D.2 (§10.6), KPI-5 tầng Theo dõi (M-7), ngưỡng ≤ 180 (R-10)                                                                                                                                                             |
| Sơ đồ        | `SBF-08`, `SBF-07a` (ngoài phạm vi), `SBF-04a`, `SBF-02`, `SBF-18`, `SBF-01`, `SBF-05`/`05a`                                                                                                                                                                                                                                                                                           |
| User story   | `US-07-06`, `US-07-07`, `US-08-0x`, `US-02-04`, `US-10-0x`, `US-09-0x`                                                                                                                                                                                                                                                                                                                 |

---

## 15. Sau demo

T-1/T-2/T-3 (chữ "Xác nhận tự gửi"/"Tắt tự gửi"; AUDIT C-1 Codex toàn tài khoản); BE kênh tài khoản + thông báo cờ `includesAccountIdentity` (F-9, F-11, F-12, Q-5, Q-9); spec khóa wire; Tool DPAPI/ACL, dừng ledger khi dừng thu thập, gộp ledger theo ngày; nhánh xóa khi nghỉ việc (FR-10.6);
`REMOVED_AT_VENDOR`; gói deprecation gỡ `COLLECTOR_UNLISTED`/`SBF-07a`; phần còn lại của #7 (hết hạn, hoàn trả, điều chuyển đọc `REVOCATION_DUE_WORKING_DAYS`). #6, ô QĐ-116k, Claude Team: **đã bỏ**.

## 16. Câu hỏi Owner còn mở

Không còn câu chặn. OQ-1, OQ-2, OQ-3 đã chốt (DECISIONS dòng 251-253, 259).

## 17. Chưa xác minh

- Tạo ứng dụng `claude` **không gói** qua API seed có được không (§10.5).
- `notification-labels.types.ts`/`notification-text.*.spec.ts` có đòi nhãn/dòng cho 3 mã mới.
- `usage-rules-seat.service.spec.ts` có ca đóng khi nghỉ dài không; `test/http/usage/vendor-usage.http-spec.ts` có gọi bằng IT không phụ trách không.
- Tên nhóm tham số phù hợp cho `REVOCATION_DUE_WORKING_DAYS` (`parameter-definitions.policy.ts` nhóm).
- Số đo seed trên `86d075778`; tác động ngân sách/hóa đơn của ghế ChatGPT +2 (đo S6). File seed của gói hóa đơn kỳ (L5B) chưa có trên `origin/main`.
- KPI-1 tính ở đâu (grep không ra); ngữ nghĩa `Tokens` (U15). Không chạy test/seed/CI.

---

## Bảng R-n ⟹ đã sửa ở đâu / không sửa vì sao

| R-n  | Mức | Xử lý                                                                                                  | Ở đâu                            |
| ---- | --- | ------------------------------------------------------------------------------------------------------ | -------------------------------- |
| R-1  | C   | Sửa: `dataOf` đặt `pausedForLeave = false` khi `pausedAt = null`; `ghost-seat.repo.ts` thuộc TV-C      | §6.2; PLAN C1                    |
| R-2  | I   | Sửa (a): cột `member_on`, `activity_seen` (TV-A) + HĐ-10 chữ hồ sơ (TV-B)                              | §4.1; PLAN A1, A8, B7            |
| R-3  | I   | Sửa: phủ `[window.to, hôm nay]` + liệt kê dòng fixture ⟹ đúng 2 hồ sơ                                  | §4.1, §10.4; PLAN A8, S2, S5     |
| R-4  | I   | Sửa: `closeLeftOut` bỏ qua `PAUSED` do nghỉ dài                                                        | §6.1(3), §6.2; PLAN C3           |
| R-5  | I   | Sửa: thiết kế nghỉ dài + điều chuyển; `decision-transfer.service.ts` vào TV-C                          | §6.1(6); PLAN C2                 |
| R-6  | I   | Sửa: facade chỉ DB + audit, ứng dụng qua HTTP; `SeedGraphModule` vào 3 kiểm + `COMMAND_ONLY_FILES`     | §10.1; PLAN S1                   |
| R-7  | I   | Sửa: giảm `freeAfterBaseline` Jira/M365/Figma; S6 so tác vụ AC-7.1, cờ W8/W9, đèn                      | §10.2, §10.7; PLAN S2, S6        |
| R-8  | I   | Sửa: migration 4 bước `--create-only`                                                                  | §12.1; PLAN LUẬT CỨNG 11, A1, C1 |
| R-9  | I   | Sửa: mỗi lane TV-B/C/S/T một chat mới, Bảo TV-A; đường găng tính cả L5B; mốc S6 + dự phòng             | PLAN bảng lane                   |
| R-10 | M   | Sửa (ghi giới hạn, không đổi tham số)                                                                  | §9, §12.3, §14.2                 |
| R-11 | M   | Sửa: hằng riêng `COLLECTOR_RETENTION_MONTHS = 6`                                                       | §9                               |
| R-12 | M   | Sửa: dùng `decisionDueOn`                                                                              | §7.1                             |
| R-13 | M   | Sửa: tên `REVOCATION_DUE_WORKING_DAYS` (Owner)                                                         | §7.1                             |
| R-14 | M   | Sửa: `claude` không gói                                                                                | §10.5                            |
| R-15 | M   | Owner giữ 2 luật chặn                                                                                  | §4.2, §4.4                       |
| R-16 | M   | Sửa: một câu "theo ứng dụng"                                                                           | §5                               |
| R-17 | M   | Sửa: ghi giới hạn README/lời kể (không thêm facade xác nhận lùi ngày)                                  | §10.1                            |
| R-18 | M   | Sửa: BR vào §10.5; SV-LT-007 ENGH dùng ít; DES1/DES3 lời kể                                            | §10.5                            |
| R-19 | M   | Sửa: `docs/generated/module-graph.md`; bảng `module-structure.md` + ADR-0019                           | §8; PLAN B6                      |
| R-20 | M   | Sửa: thêm file chung vào HĐ, gán `ghost-seat-g3-g4.integration-spec.ts` cho TV-C; HĐ-5 tối đa hai dòng | PLAN HĐ                          |
| R-21 | M   | Sửa: spec đồng hồ tiêm + chạy lại sáng hôm sau                                                         | AC-G1; PLAN S4, S6               |
| R-22 | M   | Sửa: tên test Tool theo thực tế                                                                        | §11; PLAN TV-T                   |
| R-23 | M   | Sửa: bỏ khóa ngày; AC chạy lại 0 xóa, 0 audit                                                          | §9, AC-F1                        |
| R-24 | M   | Sửa: đọc hạn lý do `GHOST_SEAT`, bỏ tác vụ có lý do nghỉ việc; nhắc chỉ chứng minh bằng test           | §7.1(3)(4), §7.2                 |
| R-25 | M   | Sửa: bỏ OQ-1 (đã chốt)                                                                                 | §16                              |
| R-26 | M   | Sửa: câu `retention`, `stopRight`                                                                      | §10.6                            |
