# SPEC 2.1 — gói "Tool + vendor → BE (MF-5)", phạm vi trước demo 07/12

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:writing-plans` (dùng cho PLAN 2.1: interface rõ, task kèm test, tự rà), `agent-skills:spec-driven-development`
> (giả định → mục tiêu → thiết kế → ranh giới → tiêu chí đo được → câu hỏi mở), `agent-skills:planning-and-task-breakdown` (lát dọc, cỡ S/M, checkpoint),
> `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` đã đọc trong lượt này; điều chưa đọc/chạy ghi **chưa xác minh**).
> Chỉ đọc code; không sửa code, không chạy test/seed, không commit.

| Mục              | Giá trị                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phiên bản        | **SPEC 2.1** — **thay SPEC 2.0** (`v2/SPEC.md`). Bảng đổi: `v2/CHANGES-2.1.md`. Kế hoạch: `v2/PLAN-2.1.md`                                                                                                                                                                                                      |
| Code đã đọc      | BE `origin/main` `86d075778` (= `origin/dev` cho mọi module của gói: `git diff 154fcff94 origin/main` chỉ đổi `ai-assist/**` và `requests/purchase-invoice/signing/*`). Tool `Tool-SEP` `main` `7a436aa`                                                                                                        |
| Quyết định Owner | `coordinator/2026-12-04b/DECISIONS.md` toàn bộ; mục sau thay mục trước: "Verify nghiệp vụ…" (Q-V1…Q-V6), "Không demo Tool thật", "Audit dữ liệu Tool", "Người nhập file vendor + seed collector" (dòng 178-233) thay "Bỏ hẳn Shadow IT" (dòng 58-69) ở các vế mâu thuẫn; thiết kế A–H điều phối gửi 04/12 khuya |
| Báo cáo đầu vào  | `v2/VERIFY-BUSINESS.md` (C-1, I-2…I-9, M-1…M-11), `v2/AUDIT-TOOL-DATA.md` (C-1, C-2, I-1…I-7, M-1…M-7), `v2/FLOWS-WALKTHROUGH.md` (F-1…F-28), `v2/REVIEW-READINESS-opus.md` (B-1…B-4, N-1…N-8, M-1…M-4)                                                                                                         |
| Gói song song    | Hóa đơn từng kỳ (`docs/reviews/packages/invoice-period-2026-12-04/SPEC.md`, `PLAN.md` 1.3). Vùng cấm và quy tắc file chung ở PLAN 2.1                                                                                                                                                                                    |

---

## 1. Mục tiêu và phạm vi

### 1.1. Mục tiêu (đo bằng §14)

| Mã    | Mục tiêu                                                                                                                                                                                                                      | Căn cứ                          |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **A** | ChatGPT Business đủ G1/G3/G4 từ hai file thật (Members + User leaderboard, ghép roster cùng ngày cuối); Q-7                                                                                                                   | A (Owner), Q-1/Q-2'/Q-6/Q-7 = A |
| **B** | Kiểm soát tài khoản trong workspace công ty: `NO_ASSIGNMENT` cho thành viên không ghế; IT không tự quyết hồ sơ về mình; báo Super Admin; Super Admin xem hàng; cờ tài khoản máy báo Super Admin; chỉ định danh `OPEN` chặn G3 | B, Q-V1, Q-V2, Q-V4             |
| **N** | Chỉ IT phụ trách ứng dụng tạo nguồn usage và nhập file vendor                                                                                                                                                                 | DECISIONS dòng 229-230          |
| **C** | #10 khuyến nghị chưa quyết của người nghỉ dài **tạm dừng**, mở lại khi quay lại                                                                                                                                               | C, F-16…F-20                    |
| **D** | #7 (MF-5) tác vụ thu hồi nguồn `GHOST_SEAT` có hạn và nhắc quá hạn                                                                                                                                                            | D, F-23…F-25                    |
| **E** | #11a checklist bước 5 đọc usage thật                                                                                                                                                                                          | E, F-21, F-22                   |
| **F** | C-2 BE xóa dữ liệu collector quá 6 tháng                                                                                                                                                                                      | F, AUDIT C-2                    |
| **G** | Seed MF-5: 3 bẫy TC-2, ChatGPT 4 khoảng, collector 6 máy ~31 ngày (Codex + Claude Code + agy) qua đúng route Tool, STALE, hạn mức, thông báo đúng sự thật                                                                     | G                               |
| **H** | Tool (repo `Tool-SEP`) sửa phần nhẹ: che email trong HTML, dọn kho công cụ bỏ chọn, gỡ Claude Enterprise Analytics khỏi desktop, sửa tài liệu                                                                                 | H, AUDIT I-1(d), I-2, I-6, M-7  |

### 1.2. Đã bỏ khỏi gói và lý do

| Phần (SPEC 2.0)                                                                                                                                                                                                                                                               | Trạng thái                        | Lý do / căn cứ                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shadow IT tìm phần mềm ngoài danh mục: hồ sơ `COLLECTOR_UNLISTED`                                                                                                                                                                                                             | **Bỏ** (code giữ, seed không tạo) | Owner "khó control" (DECISIONS dòng 58); Tool thật lọc theo allowlist trước khi gửi nên hồ sơ gần như không sinh (VERIFY M-11, `be_batch.py:70`) |
| Ô "số tài khoản đang hoạt động ở hãng" (QĐ-116k) + hồ sơ `ACCOUNT_COUNT` (SPEC 2.0 §5)                                                                                                                                                                                        | **Bỏ**                            | DECISIONS dòng 139                                                                                                                               |
| #6 `RE_EXECUTION` (Cấp lại / Thu hồi lại)                                                                                                                                                                                                                                     | **Bỏ**                            | DECISIONS dòng 65, 139; cổng thu hồi chặn quyền đã kết thúc (`licensing/provisioning/revocation.policy.ts:47`)                                   |
| Claude Team (ứng dụng có ghế), allowlist v2, câu chuyện Shadow IT theo dòng thời gian (Q-3/Q-3a)                                                                                                                                                                              | **Bỏ**                            | DECISIONS dòng 64, 231-232: Claude Code vào allowlist **từ đầu**, không gói, không ghế                                                           |
| Tool T-1 xác nhận tự gửi, T-2 gửi bù 14 ngày, T-3 theo tài khoản; BE kênh tài khoản (`POST /ai-account-usage-batches`, `collector_account_days`, `vendorTenantRef`, session `notice`/`accountTenants`); cờ thông báo `includesAccountIdentity` (SPEC 2.0 §3.2, §6, §8.1–§8.4) | **Sau demo** (§15)                | DECISIONS dòng 198-203 "không demo Tool thật"                                                                                                    |
| Spec khóa wire Tool (SPEC 2.0 §3.1, B1)                                                                                                                                                                                                                                       | **Sau demo** (đi cùng T-x)        | Wire hôm nay khớp (VERIFY §0.3); seed gửi đúng dạng Tool                                                                                         |
| `SBF-07a` như một luồng nghiệp vụ                                                                                                                                                                                                                                             | **Không phát triển thêm**         | Đóng "đã gỡ khỏi workspace" đi qua kết cục có sẵn (§4.6); gỡ code ở gói deprecation sau demo                                                     |
| Job đối soát connector (Q-B08), XLSX, CF-8                                                                                                                                                                                                                                    | Ngoài phạm vi                     | Như SPEC 2.0                                                                                                                                     |

### 1.3. Ranh giới với gói hóa đơn kỳ

Gói này **không** sửa: `requests/purchase-invoice/**`, `requests/invoice-task/**`, `catalog/subscription/**`, `catalog/subscription-line/**`, `licensing/subscription-renewal/**`,
`licensing/shared-pool/**`, `budgets/**`, `policies/**`, `src/core/term-limit.ts`, `dashboards/it-admin/**`, file seed của gói kia (`invoice-period.ts`, `demo-invoice-period.steps.ts`).
File chung và quy tắc ghép: PLAN 2.1 §"File chung".

---

## 2. Giả định (kiểm trên `86d075778`)

| #   | Giả định                                                                                                                                                                                           | Căn cứ                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Migration cuối `dev`: `20261225000400_brv2_version_awaiting_issue_index`; gói hóa đơn kỳ dùng `20261227000100`, `20261227000200` ⟹ gói này dùng **`20261228*`**                                    | `git ls-tree origin/main prisma/migrations`; invoice PLAN dòng 25; DECISIONS dòng 209-210                                                                            |
| A2  | Collector chỉ là bằng chứng dương; ứng dụng chỉ có collector tươi ⟹ `INSUFFICIENT_EVIDENCE`                                                                                                        | `usage-gates.policy.ts:97-113`; `usage-evidence.policy.ts:22-35`                                                                                                     |
| A3  | Allowlist của một ngày = phiên bản có hiệu lực trong ngày đó ⟹ allowlist công bố hôm nay từ chối mọi ngày cũ                                                                                       | `usage/allowlist/allowlist.policy.ts:64-85`                                                                                                                          |
| A4  | Cửa sổ nhận của máy bắt đầu từ lúc xác nhận; `last_accepted_at` là giờ thật lúc nhận ⟹ ca STALE và lịch sử 31 ngày chỉ dựng được qua thao tác seed                                                 | `devices/credential/session/credential-session.policy.ts:25-35`; SPEC 2.0 A6                                                                                         |
| A5  | Cổng về ghế (máy, nghỉ dài/bàn giao, ghế mới 14 ngày…) đứng trước cổng nguồn/định danh/độ phủ                                                                                                      | `usage-gates.policy.ts:64-82`; `usage-rules-seat.service.ts:116-136`                                                                                                 |
| A6  | Khuyến nghị chưa quyết của người nghỉ dài bị đóng `OUT_OF_SCOPE`; tạm dừng chỉ có cho điều chuyển (cột `pause_transfer_id`, CHECK `(paused_at IS NULL) = (pause_transfer_id IS NULL)`)             | `usage-rules-seat.service.ts:180-197`; `decision/decision-transfer.service.ts:41-140`; migration `20261109200400_optimization_ghost_seat_decisions/migration.sql:17` |
| A7  | Lượt theo dõi khuyến nghị chạy **mỗi giờ** (tạm dừng/tiếp tục điều chuyển, đưa vào hàng chờ, nhắc); `routeNow` chạy khi IT bấm chạy luật                                                           | `decision/decision-follow-up.job.ts:6-13`; `decision-follow-up.service.ts:43-68`                                                                                     |
| A8  | Tác vụ thu hồi MF-5 mở với `notBefore` = hết ân hạn 7 ngày lịch, không `dueOn`; nhắc quá hạn chỉ có cho nghỉ việc                                                                                  | `decision/decision-reclaim.service.ts:73-85`; `parameter-definitions.policy.ts:376-386`; `personnel/departure-deadline/revocation-overdue.service.ts:28-37`          |
| A9  | `NO_ASSIGNMENT` chỉ mở cho ngày `VALUE`/`PASSIVE`; thành viên roster (`AUTH_ONLY`) không ghế không mở gì                                                                                           | VERIFY I-2: `vendor-import/confirmation/vendor-import-people.service.ts:146-150`                                                                                     |
| A10 | Mọi `IT_ADMIN` quyết được mọi hồ sơ, kể cả về chính mình; Super Admin không có route xem hàng                                                                                                      | `vendor-account-decision.service.ts:29-122`; `vendor-account-discrepancies.controller.ts:48-49,68-69` (VERIFY C-1)                                                   |
| A11 | Định danh `DISMISSED` vẫn chặn G3                                                                                                                                                                  | `usage-evidence.repo.ts:150-173` (`status IN ('OPEN','DISMISSED')`); `usage-gates.policy.ts:124`                                                                     |
| A12 | Mọi `IT_ADMIN` tạo nguồn và nhập file                                                                                                                                                              | `vendor-source.controller.ts:81`; `vendor-import.controller.ts:202`                                                                                                  |
| A13 | IT phụ trách ứng dụng đọc được qua `CatalogApi.getApplicationResponsibleItAdminId` (đã dùng ở thông báo hồ sơ)                                                                                     | `vendor-account-review-notifier.service.ts:107-116`                                                                                                                  |
| A14 | Không có job xóa `ai_usage_days`, `tool_status_snapshots`, `intake_rejections`; ba bảng không trigger chỉ-ghi-thêm, không trong `RUNTIME_TABLE_EXCEPTIONS`; `tool_status_windows` xóa theo cascade | AUDIT C-2; `20261107000300_usage_ai_intake/migration.sql:137,148-154`; `database-role-judgement.ts` (grep 0)                                                         |
| A15 | `onboarding` và `usage` cùng tầng; `SAME_TIER` không có cặp này; `usage` không import `onboarding`                                                                                                 | `scripts/arch/tiers.cjs:9,17-22`; VERIFY §2-L6                                                                                                                       |
| A16 | Mã thông báo là chuỗi (không enum DB) ⟹ thêm mã không cần migration                                                                                                                                | `prisma/models/notifications.prisma:46,66` (`code String`)                                                                                                           |
| A17 | Seed v5: allowlist công bố hôm nay qua API; `CLAUDE_CODE` vào allowlist **nếu** danh mục có ứng dụng `claude`; SV-LT-002 khai `unlistedTools: ['CLAUDE_CODE']`                                     | `steps/devices.steps.ts:80-89,174-188`; `fixture/shared-demo-v5/devices.ts:21-29`                                                                                    |

---

## Thiết kế từng phần (§3–§11)

### 3. Phần A — ChatGPT Business: Members + User leaderboard

Giữ thiết kế SPEC 2.0 §4 (đã review I-1…I-10, M-6…M-10), đổi các điểm ghi **[2.1]**.

#### 3.1. Hành vi đúng

1. IT phụ trách ứng dụng ChatGPT tạo hai nguồn: **Members** (danh sách thành viên, `MEMBER_LIST`) và **User leaderboard** (có dùng trong khoảng ngày, `ACTIVE_IN_WINDOW`).
2. Mỗi lần xuất, IT nhập **Members trước** (khoảng ngày = một ngày, `coverageFrom = coverageTo = ngày xuất`), rồi nhập Leaderboard và **chọn** lần nhập Members có cùng ngày cuối.
3. Dòng Leaderboard `Tokens > ngưỡng` (mặc định 0) ⟹ **một** ngày dùng ở **ngày cuối khoảng** (thận trọng: đếm thiếu, không đếm thừa — VERIFY M-2).
4. Người trong Members mà `Tokens = 0` hoặc không có dòng ⟹ không dùng trong khoảng đó. Người có ghế mà **không** trong Members ⟹ không phải thành viên ⟹ không dùng.
5. Độ phủ của nguồn = hợp các khoảng của các lần nhập (cơ chế hiện có, `usage-evidence.repo.ts` `windows`). G3/G4 theo luật hiện có (ngưỡng 30/60/90).
6. Thành viên **không** phải "đăng nhập": không sinh câu "logged in after…" ở G4 (SPEC 2.0 §4.5).
7. **Q-7:** ghế **K1** (tài khoản cá nhân, ngoài workspace) không nhận kết luận vắng từ nguồn `ACTIVE_IN_WINDOW`.
8. **[2.1] I-5:** cột `Tokens` có thể chỉ đếm Codex (chưa xác minh, U15). Seed dùng P&N; **dữ liệu thật**: nguồn Leaderboard khai `POSITIVE_ONLY` tới khi Owner thử một thành viên chỉ chat (runbook §12.3).

#### 3.2. Thiết kế

- `SourceTemplate.columns.activityAmount?: string`, `SourceTemplate.activityThreshold?: number` (≥ 0, mặc định 0; chỉ khi có `activityAmount`) — `vendor-source.types.ts`.
- `rowMeaning` suy từ template (không cột DB): `EVENT_LOG` · `LAST_ACTIVITY` · `ACTIVE_DATES` · `ACTIVE_IN_WINDOW` · `MEMBER_LIST`; trả ở `GET/POST/PATCH /usage-sources` và trên `EvidenceSource` (`usage/public/usage-evidence.types.ts`) **[2.1: cần cho Q-7, hợp đồng HĐ-1 PLAN]**.
- `judgeTemplate`: `ACTIVE_IN_WINDOW_SHAPE` (có `activityAmount` mà `reportShape ≠ AGGREGATE` hoặc có cột ngày/sự kiện) và `CAPABILITY_MISMATCH` như SPEC 2.0 §4.2; `judgeAggregateShape` coi `activityAmount` là cột dữ liệu; `limitationOf` hai câu P-O/P&N (SPEC 2.0 §4.2 nguyên văn).
- `canConcludeAbsence` = `VENDOR ∧ P&N ∧ (capLastActivity ∨ capEventDetail ∨ rowMeaning = ACTIVE_IN_WINDOW)` (hai nơi: `vendor-source.policy.ts:93-95`, `usage-evidence.policy.ts:26-35`); `detectableGroups` P&N ⟹ `G1..G4`, P-O ⟹ `[]`.
- Khóa: nguồn có import `COMPLETED` ⟹ PATCH làm đổi `rowMeaning` ⟹ 409 `USAGE_SOURCE.IN_USE` `details.fields=['template']`; nguồn `ACTIVE_IN_WINDOW` có import ⟹ đổi `evidenceDirection` ⟹ 409 `fields=['evidenceDirection']`.
- Đọc file: `shapeRow` kiểm số `^\d+(\.\d+)?$` (rỗng = 0; khác ⟹ lỗi dòng `AMOUNT_INVALID`); `resolveWindow` bắt buộc khoảng (`WINDOW_REQUIRED`); `judgeAgainstWindow` thêm một ngày `{date: window.to, eventClass: VALUE, basis: ACTIVE_IN_WINDOW, windowFrom: window.from}`; không `AUTH_ONLY` cho nguồn này; JSON ⟹ `USAGE_IMPORT.REPORT_INVALID` `reason CSV_ONLY_SOURCE`.
- Lưu: `UsageActivityBasis + ACTIVE_IN_WINDOW`; `usage_activity_days.window_from date null` + CHECK `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL) AND (window_from IS NULL OR window_from <= activity_date)`; supersede: khoảng mới **chứa trọn** khoảng cũ ⟹ thay, chồng một phần ⟹ giữ cả hai.
- Ghép roster: `POST /usage-imports` (multipart) thêm `rosterImportId` (uuid, tùy chọn); lưu `usage_imports.roster_import_id uuid null` (FK cùng bảng `ON DELETE RESTRICT`). Kiểm khi tạo xem trước **và** khi xác nhận:

| #   | Điều kiện                                                                                      | Mã (422)                                                                                                |
| --- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| R1  | nguồn `ACTIVE_IN_WINDOW` + P&N, thiếu `rosterImportId`                                         | `USAGE_IMPORT.ROSTER_REQUIRED`                                                                          |
| R2  | nguồn khác có `rosterImportId`                                                                 | `USAGE_IMPORT.ROSTER_NOT_ALLOWED`                                                                       |
| R3  | roster không phải import `COMPLETED` của nguồn `MEMBER_LIST` chưa retired cùng `applicationId` | `USAGE_IMPORT.ROSTER_INVALID` `details.reason` = `NOT_A_ROSTER` / `OTHER_APPLICATION` / `NOT_COMPLETED` |
| R4  | `roster.coverageTo ≠ import.coverageTo`                                                        | `USAGE_IMPORT.ROSTER_INVALID` `reason DATE_MISMATCH`                                                    |

**[2.1]** Không thêm kiểm "Members tải lên trong `[window.to, +2 ngày]`" (VERIFY M-1): seed nhập các khoảng cũ trong một lượt nên kiểm này chặn seed; ghi giới hạn "ngày khớp là IT tự khai".

- `NO_ASSIGNMENT` theo khoảng: ngày cửa sổ chỉ mở hồ sơ khi **không** quyền nào của ứng dụng chồng `[windowFrom, window.to]`.
- Màn theo ngày (`usage-employee.repo.ts`, `usage-overview.repo.ts`) loại basis này; `GET /employees/{id}/usage-software` thêm `lastActiveWindow {from,to} | null` (danh sách) và `activeWindows[] ≤ 20` + `vendorSources[].rowMeaning` (chi tiết). Luật/phủ định vẫn thấy `window.to` (I-1).
- Q-7: `usage-rules-seat.service.ts` — ghế `provisioningType = 'K1'` dùng phán quyết tính lại từ nguồn của ứng dụng **bỏ** nguồn `rowMeaning = ACTIVE_IN_WINDOW` (`verdictOfSources(sources.filter(…))`); ghế khác dùng `app.verdict` như hôm nay.

#### 3.3. Test, AC

AC-A1…AC-A7 ở §14. Mỗi mã lỗi một spec assert `error.code` (+ `details.reason`/`details.fields`).

---

### 4. Phần B — Kiểm soát tài khoản trong workspace công ty (`NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`)

#### 4.1. Thành viên không ghế (I-2, Q-V2 = A)

- **Hành vi:** khi xác nhận import của nguồn có `capMemberList` (roster: `MEMBER_LIST`, mọi nguồn danh sách thành viên), người **đã khớp** có tên ở `window.to` mà **không** quyền nào của ứng dụng phủ ngày `window.to` ⟹ mở/cập nhật hồ sơ `NO_ASSIGNMENT`; giá trị phía hãng `Member on <dd/mm/yyyy>` (ngày = `window.to`). Bí danh không mở (giữ `vendor-import-people.service.ts:143-144`).
- **Thiết kế:** `vendor-import/confirmation/vendor-import-people.service.ts` (vùng `:135-196`) thêm nhánh roster; hàm thuần `memberFindingOf(...)` cạnh file (`vendor-import-people.policy.ts` mới) để test. Không migration.
- **Test:** roster có người không ghế ⟹ 1 hồ sơ, `vendorValue` `Member on 03/12/2026`; người có ghế phủ ngày ⟹ 0; bí danh ⟹ 0; nhập lại cùng file ⟹ vẫn 1 (cập nhật ngày).

#### 4.2. Không tự quyết hồ sơ về mình (C-1, Q-V1 = A)

- `POST /vendor-account-discrepancies/{id}/decision`: `discrepancy.employeeId === actor.employeeId` ⟹ **403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`** (kiểm sau khi khóa hàng, trước mọi ghi). IT Admin khác quyết như thường.
- Cùng luật cho `POST /out-of-process-cases/{id}/closure` khi người của hồ sơ là người đóng (mã trên) — hồ sơ ngoài quy trình còn dùng cho kết cục "đã gỡ" (§4.6).

#### 4.3. Báo Super Admin khi hồ sơ nói về một IT Admin (C-1)

- Khi mở **hoặc** mở lại (`reopenedFromId`) hồ sơ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY` có `employeeId` là người có vai `IT_ADMIN` dùng được ⟹ thông báo **`VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`** cho Super Admin dùng được
  (params `discrepancyId, employeeId, applicationId, source`; eventKey `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN:<discrepancyId>`), mẫu `provisioning-task-frame.service.ts:206-223`. Thông báo hàng loạt hiện có giữ nguyên.
- Không có Super Admin dùng được ⟹ không gửi (như mẫu).

#### 4.4. Super Admin xem hàng (chỉ đọc)

- `GET /vendor-account-discrepancies`, `GET /vendor-account-discrepancies/{id}`: thêm vai `SUPER_ADMIN` (đọc); route ghi giữ `IT_ADMIN`. `GET /out-of-process-cases*`: thêm `SUPER_ADMIN` đọc.

#### 4.5. Cờ tài khoản máy báo Super Admin (I-4, Q-V3 mặc định A theo thiết kế B)

- `POST /license-assignments/{id}/machine-account` bật cờ (`on: true`) ⟹ thông báo **`MACHINE_ACCOUNT_FLAG_SET`** cho Super Admin (params `assignmentId, employeeId, planId, byEmployeeId`; eventKey `MACHINE_ACCOUNT_FLAG_SET:<assignmentId>:<auditEventId hoặc giờ>`), cùng giao dịch với audit hiện có (`machine-account.service.ts:45-75`). Tắt cờ không báo.

#### 4.6. Đóng hồ sơ `NO_ASSIGNMENT` (điểm mở của điều phối — đã giải)

Dùng **kết cục có sẵn, 0 migration** (DECISIONS dòng 188):

| Thực tế                                                         | Thao tác (API hiện có)                                                                                                                                                       | Nhãn FE                |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Báo nhầm / người đã có quyền ở dòng khác / đã có Request hợp lệ | `decision = FALSE_ALARM` + lý do (nêu mã Request nếu có)                                                                                                                     | "Báo nhầm / có căn cứ" |
| **Đã gỡ khỏi workspace**                                        | `decision = OUT_OF_PROCESS`, `companyAsset = true` ⟹ hồ sơ ngoài quy trình mở cùng giao dịch ⟹ `closure outcome = REVOKED`, `renewalCancelled = true`, `documentIds` ≥ 1 tệp | "Đã gỡ khỏi workspace" |

- Không thêm quyết định mới; mô tả OpenAPI của `decision`/`closure` thêm câu "dùng cho _đã gỡ khỏi workspace_". Tệp bằng chứng theo luật #157 (đã bắt buộc ở `REVOKED`).
- Hệ quả đã biết (ghi tài liệu): hồ sơ ngoài quy trình hiện ra ở hàng Finance (`out-of-process-cases.controller.ts:88-89`); câu "đã hủy gia hạn/thanh toán" của `renewalCancelled` đọc là "đã gỡ".
- **Câu Owner OQ-1** (§16): giữ cách trên hay thêm quyết định riêng `REMOVED_AT_VENDOR` (sau demo).

#### 4.7. Chỉ định danh `OPEN` chặn G3 (I-3, Q-V4 = A)

- `usage-gates.policy.ts:119-132` `unmatchedGateOf`: vế "không thấy và còn định danh chưa khớp" chỉ tính `status = 'OPEN'`. Vế ứng viên giữ (đã lọc `OPEN`). Độ tin cậy vẫn đọc cả hai (không đổi).
- Test: chỉ `DISMISSED` ⟹ người chưa thấy **không** bị `UNMATCHED_IDENTITY`; có `OPEN` ⟹ bị như cũ.

---

### 5. Phần N — Chỉ IT phụ trách ứng dụng nhập file vendor

- Áp cho `POST /usage-sources`, `PATCH /usage-sources/{id}`, `POST /usage-imports`, `POST /usage-imports/{id}/confirm`, `POST /usage-imports/{id}/cancel` (route có thật hay không: **chưa xác minh** tên chính xác của confirm/cancel — coder đọc `vendor-import.controller.ts:210-352`).
- Người được làm = IT phụ trách ứng dụng (`CatalogApi.getApplicationResponsibleItAdminId(applicationId)`), và người đó dùng được. Khác ⟹ **403 `USAGE_SOURCE.NOT_RESPONSIBLE`** (route nguồn) / **403 `USAGE_IMPORT.NOT_RESPONSIBLE`** (route import), `details.responsibleEmployeeId` (null khi không có).
- Ứng dụng không có IT phụ trách dùng được ⟹ cùng mã; Super Admin đổi người theo luồng hiện có (QĐ-118f). Route đọc giữ mọi IT Admin.
- Seed: người nhập = IT phụ trách ứng dụng (lane seed đổi `importer`).

---

### 6. Phần C — #10 Tạm dừng khuyến nghị khi nghỉ dài

#### 6.1. Hành vi (US-03-03 AC-1, AC-2, AC-6; F-16…F-20)

1. Người giữ ghế đang nghỉ dài (cùng định nghĩa cổng 3: `startedOn ≤ hôm nay < endedOn` hoặc `endedOn` null, `usage-rules-seat.service.ts:96-98`) và khuyến nghị G3/G4 của ghế ở trạng thái chưa quyết (`PAUSABLE_STATES`) ⟹ **`PAUSED`**, không đóng.
2. Lượt luật tuần **không** còn đóng `OUT_OF_SCOPE` vì nghỉ dài; **vẫn** đóng `OUT_OF_SCOPE` khi người đang **bàn giao nghỉ việc** (F-18).
3. Trưởng phòng quyết một khuyến nghị đang dừng ⟹ 409 `GHOST_SEAT.PAUSED` (mã có sẵn; câu đổi thành "…while its holder is in a transfer or on long leave").
4. Người hết nghỉ dài ⟹ khuyến nghị mở lại như điều chuyển (F-17): tầng `MONITOR` về `OPEN`; tầng khác vào hàng chờ trưởng phòng **với hạn mới** tính từ ngày mở lại; ghế đã hết ⟹ đóng `SEAT_ENDED`.
5. Nghỉ dài chuyển nghỉ việc (đang bàn giao) ⟹ **giữ** `PAUSED` (US-03-03 AC-6) tới khi G2 thay thế.
6. KPI-5 không đổi code: khuyến nghị dừng vẫn ở mẫu số; bị phủ định sau khi quay lại ⟹ vào tử số (F-19 chấp nhận).

#### 6.2. Thiết kế

- Migration `20261228000200_tv_ghost_seat_leave_pause`: `ghost_seat_recommendations.paused_for_leave boolean not null default false`; thay CHECK `ghost_seat_recommendations_pause` bằng
  `ghost_seat_recommendations_pause_cause`: `(paused_at IS NULL AND pause_transfer_id IS NULL AND NOT paused_for_leave) OR (paused_at IS NOT NULL AND ((pause_transfer_id IS NOT NULL) <> paused_for_leave))`.
- `optimization/decision/decision-leave.service.ts` (mới, mẫu `decision-transfer.service.ts`):
  `pause(day: FollowUpDay): Promise<number>`, `pauseIfOnLeave(ids: readonly string[], today: BusinessDate, now: Date): Promise<void>`, `resume(day: FollowUpDay): Promise<number>`; đọc nghỉ dài qua `PersonnelApi.getLeaveIntervals(employeeIds, today, today)` (`personnel/public/personnel.api.ts:25`).
  Chuyển trạng thái bằng `GhostSeatService.transition(…, 'PAUSED', { pausedAt: now, pausedForLeave: true }, 'GHOST_SEAT.PAUSED', SYSTEM, { cause: 'LONG_LEAVE' })`; mở lại dùng `resumeStepOf` + `DecisionRoutingService.enterQueue(…, { action: 'GHOST_SEAT.RESUMED', facts: { cause: 'LONG_LEAVE' } })`.
  Không tạm dừng `RECLAIM_DECIDED` (như điều chuyển). Người đang bàn giao (`handingOver`) ⟹ không mở lại.
- `decision-follow-up.service.ts`: `run` và `routeNow` gọi `leave.pause(day)`, `leave.resume(day)` ngay sau cặp điều chuyển; tally thêm `pausedForLeave`, `resumedFromLeave`.
- `decision.service.ts:80`: gọi thêm `leave.pauseIfOnLeave(ids, today, now)` cạnh `pauseIfTransferred`.
- `usage-rules-seat.service.ts:185-190`: lý do `OUT_OF_SCOPE` chỉ khi `run.handingOver.has(employeeId)`; nghỉ dài không đóng.
- `ghost-seat.repo.ts`/`ghost-seat.types.ts`: field `pausedForLeave`. Không thêm field API (FE hiện `PAUSED`; lý do đọc ở audit) — lean.

#### 6.3. Test, demo

- Unit: `decision-leave.service.spec.ts` (pause chỉ khi đang nghỉ hôm nay; không đụng `RECLAIM_DECIDED`; resume ⟹ hàng chờ hạn mới / `OPEN` / `SEAT_ENDED`; đang bàn giao ⟹ giữ dừng).
- Integration (CI): nghỉ dài ⟹ lượt theo dõi ⟹ `PAUSED`; quyết ⟹ 409 `GHOST_SEAT.PAUSED`; quay lại ⟹ `AWAITING_DECISION` + `decisionDueOn` mới; bàn giao nghỉ việc không qua nghỉ dài ⟹ `CLOSED/OUT_OF_SCOPE`; DB từ chối hàng `PAUSED` có cả `pause_transfer_id` và `paused_for_leave` (23514).
- Demo (F-20): Super Admin xác minh N01 của ENG5 ⟹ bấm "Chạy luật" (`routeNow`) ⟹ ENG5·Jira G3 `PAUSED`. Không thêm seed.

---

### 7. Phần D — #7 MF-5: hạn và nhắc quá hạn tác vụ thu hồi nguồn `GHOST_SEAT`

#### 7.1. Hành vi (QĐ-116q làm rõ bởi F-23; F-24, F-25)

1. Tác vụ thu hồi mở từ quyết định _Thu hồi_ G3/G4 của trưởng phòng có **hạn** `dueOn` = ngày làm việc thứ **N** tính từ `notBefore` (hết ân hạn 7 ngày lịch), `notBefore` là ngày 1 nếu là ngày làm việc, không thì ngày làm việc đầu tiên sau nó là ngày 1. N = tham số mới `GHOST_SEAT_REVOCATION_DUE_WORKING_DAYS` (int 1..30, mặc định **5**, đơn vị ngày làm việc, `source: 'QĐ-116q, FR-8.2'`).
2. IT mở lại thu hồi sau khi tác vụ cũ đóng thất bại (`board-reclaim.service.ts` `reopen`) ⟹ `dueOn` tính từ `max(hôm nay, notBefore)` theo cùng quy tắc.
3. Chỉ nguồn `GHOST_SEAT` (F-24). G2 (nghỉ việc/nghỉ đột ngột) giữ luật MF-2.
4. Quá hạn (hôm nay > `dueOn`, tác vụ chưa `COMPLETED`/`CLOSED_FAILED`/`CANCELLED`) ⟹ mỗi **ngày làm việc** một thông báo **`GHOST_SEAT_REVOCATION_OVERDUE`** cho **một** người: người đã nhận tác vụ (`claimedByAppUserId` ⟹ nhân viên) nếu còn dùng được ⟹ không thì IT phụ trách phòng của tác vụ (`defaultResponsibleEmployeeId`) nếu dùng được ⟹ không thì **mọi** IT Admin dùng được. Không báo Super Admin (F-25).
5. Không tự đổi gì của tác vụ; không backfill tác vụ mở trước khi triển khai.

#### 7.2. Thiết kế

- `operating-parameters/parameter-definitions.policy.ts`: thêm định nghĩa tham số (cuối nhóm `USAGE`).
- `optimization/decision/decision-reclaim.service.ts:60-95`: truyền `timing: { notBefore, dueOn }`; hàm thuần `revocationDueOn(notBefore: BusinessDate, workingDays: number, nonWorking: ReadonlySet<BusinessDate>): BusinessDate` ở `decision/decision-reclaim.policy.ts` (mới).
- `optimization/board/board-reclaim.service.ts` `reopen` (`:86-112`): cùng tính.
- `licensing/provisioning/revocation-due/` (mới): `ghost-seat-revocation-overdue.service.ts` (`noticeOverdue(now): Promise<number>`), `ghost-seat-revocation-overdue.repo.ts` (đọc tác vụ `kind = REVOKE`, lý do còn hiệu lực có nguồn `GHOST_SEAT`, `due_on < hôm nay`, trạng thái chưa kết thúc), `ghost-seat-revocation-overdue.job.ts` (mỗi giờ, mẫu `revocation-overdue.job.ts:5-13`, chỉ gửi ngày làm việc), `revocation-overdue-recipient.policy.ts` (thuần: chọn người nhận).
  Thông báo params `taskId, assignmentId, employeeId, applicationId, dueOn`; eventKey `GHOST_SEAT_REVOCATION_OVERDUE:<taskId>:<today>`. Không audit (khóa chống trùng của thông báo đủ — D-1 PLAN).
- Mã thông báo, params, đích, chữ: thêm cuối `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts` (đích: danh sách tác vụ thu hồi), `notification-texts-licensing.types.ts`.

#### 7.3. Test

Unit `revocationDueOn` (notBefore thứ Bảy ⟹ ngày 1 là thứ Hai; có ngày nghỉ giữa; N = 1); unit người nhận (3 nhánh); integration: quyết thu hồi ⟹ tác vụ `due_on` đúng; tác vụ quá hạn ⟹ 1 thông báo/ngày cho đúng người, ngày nghỉ không gửi, chạy lại cùng ngày không gửi thêm; tác vụ nguồn `TRANSFER` quá hạn ⟹ 0.

---

### 8. Phần E — #11a Checklist khởi tạo bước 5

- **Hành vi:** bước 5 `USAGE` = **`DONE`** khi có ≥ 1 import usage `COMPLETED` **hoặc** ≥ 1 dòng `ai_usage_days`; không thì **`INCOMPLETE`** với `reasons: ['NO_USAGE_YET']`. Không chặn bước nào (bước 6 và mọi việc khác không đọc bước 5). Bỏ `NOT_BUILT_YET`.
- **Kiến trúc (F-21 = A):** `scripts/arch/tiers.cjs` `SAME_TIER.onboarding = ['usage']`; ghi lý do ở `docs/rules/module-structure.md` (một dòng: "onboarding đọc số đếm usage qua `usage/public`"); `pnpm arch:graph` sinh lại `docs/architecture/module-graph.md`.
- **Facade:** `usage/public/usage-setup.api.ts` (mới) `UsageSetupApi.hasUsage(): Promise<boolean>` (hai `EXISTS`), export từ `UsageModule`; `OnboardingModule` import `UsageModule`.
- **DTO:** `onboarding` step 5 `status` thêm `DONE`/`INCOMPLETE`, `reasons` enum `NO_USAGE_YET` (bỏ `NOT_BUILT_YET` khỏi giá trị trả về; OpenAPI đổi).
- **Test:** unit service (2 nhánh); `pnpm arch:check` xanh.

---

### 9. Phần F — C-2 Xóa dữ liệu collector quá 6 tháng

- **Hành vi:** mỗi ngày xóa `ai_usage_days` có `usage_date` < (hôm nay − 6 tháng), `tool_status_snapshots` có `observed_at` < mốc (cửa sổ xóa theo cascade), `intake_rejections` có `received_at` < mốc. Mốc 6 tháng theo `credential-session.policy.ts` (cùng hằng `LOOK_BACK_MONTHS`). Ghi một audit hệ thống `COLLECTOR_DATA.PURGED` `{aiUsageDays, toolStatusSnapshots, intakeRejections, before}` khi xóa > 0.
- **Thiết kế:** `usage/collector-retention/` (mới): `collector-retention.service.ts`, `collector-retention.repo.ts`, `collector-retention.job.ts` (mẫu `usage/vendor-account-review/vendor-account-evidence-retention.job.ts:6-20`: lượt đầu sau 5 phút, mỗi giờ, chỉ chạy một lần/ngày theo khóa ngày), xóa theo lô ≤ 5 000 dòng/lệnh. Audit vào `audit-action-catalog-core.types.ts` (thêm cuối).
- **Ngoài phạm vi trước demo:** nhánh xóa theo người nghỉ việc + 30 ngày (FR-10.6) — sau demo (§15).
- **Test:** unit mốc ngày (31/08 ⟹ 28/02); integration: dòng 6 tháng + 1 ngày bị xóa, dòng đúng mốc giữ, cửa sổ trạng thái theo cascade, audit 1 dòng; chạy lại cùng ngày 0 xóa.

---

## 10. Phần G — Seed MF-5 (lane SEED)

### 10.1. Thao tác vận hành chỉ cho seed (cùng loại D-44, Q-T3 = A)

| Thao tác                                                                   | File (mới)                                                                                                                                            | Làm gì                                                                                                                                                                      | Audit (`OPERATOR`)                       |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `LocalDemoAllowlistApi.publishAsOf(org, entries, publishedAt, by, reason)` | `usage/public/local-demo-allowlist.api.ts`, `usage/allowlist/local-demo/allowlist-backdate.repo.ts`, `usage/usage-local-seed-facade.module.ts`        | Chèn phiên bản **kế tiếp** với `published_at` quá khứ: phải > `published_at` của bản trước và ≤ now; cùng `judgeApplication`; đã có phiên bản cùng danh sách ⟹ không làm gì | `DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF` |
| `LocalDemoCollectorApi.backdateCollectionStart(registrationId, from)`      | `devices/public/local-demo-collector.api.ts`, `devices/registry/local-demo/collector-backdate.repo.ts`, `devices/devices-local-seed-facade.module.ts` | `acknowledged_from = from` chỉ khi `ACTIVE` và `acknowledged_from > from`                                                                                                   | `DEMO_DATASET.COLLECTION_BACKDATED`      |
| `LocalDemoCollectorApi.setLastAccepted(credentialId, at)`                  | như trên                                                                                                                                              | `last_accepted_at = at`, chỉ khi `at ≤ now`                                                                                                                                 | `DEMO_DATASET.LAST_ACCEPTED_SET`         |

- Nạp: module gốc mới **`src/cli/seed/seed-graph.module.ts`** import `SeedCliModule` + `UsageLocalSeedFacadeModule` + `DevicesLocalSeedFacadeModule`; `seed.command.ts` trỏ `graph` vào đó và `app.get(...)` hai facade vào `DemoRunInput` (`allowlistSeed?`, `collectorSeed?` — thêm cuối, tùy chọn, mẫu `stockTasks`). **Không** sửa `seed-cli.module.ts`, **không** đổi `SAME_TIER` cho installation.
  Dependency-cruiser cho `src/cli/seed` → `modules/*/public` và `*-local-seed-facade.module.ts`: **chưa xác minh** (seed.command.ts hôm nay đã import nhiều `modules/*/public/local-demo-*.api.ts`, `seed.command.ts:63-68`). Chặn ⟹ dừng, báo điều phối.
- 3 audit vào catalog audit (thêm cuối); `test/gates/module-graph.gate-spec.ts` thêm hai facade (thêm cuối); `docs/rules/operational-commands.md` khối D-44 thêm dòng D-48.

### 10.2. Bẫy TC-2 (F-26 = A, I-8)

| #   | Ghế                                                                                                                                                  | Đường qua cổng                                        | Kỳ vọng                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------- |
| T1  | ITA2 · Jira (ghế nền mới), Jira "last seen" D0−100; **ITA1** bật cờ tài khoản máy (I-4: Super Admin nhận `MACHINE_ACCOUNT_FLAG_SET`)                 | cổng 2 (`usage-gates.policy.ts:66-67`)                | `EXCLUDED` `SERVICE_ACCOUNT`, 0 khuyến nghị |
| T2  | Một người **ngoài ENG**, có ghế M365 nền, dòng M365 cuối D0−100, sự kiện **nghỉ dài ghi trong seed** (trước lượt luật đầu — `seed-steps.ts:138,144`) | cổng 3                                                | `EXCLUDED` `LEAVE_OR_HANDOVER`, 0           |
| T3  | Một người có ghế Figma cấp **D0−40**, có sự kiện `Signed in` trong nhật ký sau D0−40 (I-8)                                                           | `appeared` ⟹ qua cổng định danh ⟹ cổng độ phủ 40 < 60 | `INSUFFICIENT_EVIDENCE` `COVERAGE`, 0       |

Lane seed chọn người T2, T3: không đụng ca G đang có (DESH·M365 G4, ITA2·M365 G3, FINH·Figma, FIN1·Figma ghế mới, CEO·Figma định danh lạ), không ở ENG, không có Request ChatGPT/M365/Figma đang chờ; ghi README.

### 10.3. ChatGPT Business 4 khoảng (F-1 = A, Q-V6 = A)

- Ghế Team nền (lùi 130 ngày như mọi ghế nền): **ITA1, FIN1, DES1**; `catalog.ts:98` giữ `freeAfterBaseline = 2` ⟹ sau R55 (ENGH, cấp từ kho hôm nay) còn **1 ghế dư** (G1).
- Hai nguồn: `ChatGPT Business — Members` (`MEMBER_LIST`, `email`) và `ChatGPT Business — User leaderboard` (`columns {identifier: 'Email', activityAmount: 'Tokens'}`, `activityThreshold 0`, P&N, `LOOSE`, định nghĩa ghi rõ "chưa xác minh Tokens gồm Chat"). Bỏ tiền tố `[W8]` ở tên hai nguồn này.
- File: header thật `name,email,role,seat_type` và `Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code`; `User ID` giả `user-DEMO…`.
- 4 khoảng W1 `[D0−120, D0−76]` · W2 `[D0−75, D0−46]` · W3 `[D0−45, D0−16]` · W4 `[D0−15, D0−1]`; mỗi khoảng: Members (`coverageFrom = coverageTo = to`) rồi Leaderboard (`rosterImportId`).

| Người | Ghế                    | Members   | Tokens W1/W2/W3/W4    | Kỳ vọng                                                                              |
| ----- | ---------------------- | --------- | --------------------- | ------------------------------------------------------------------------------------ |
| ITA1  | Team nền               | có        | >0 cả 4               | `ACTIVE`                                                                             |
| FIN1  | Team nền               | có        | >0 / 0 / vắng / vắng  | dùng cuối D0−76 ⟹ 75 ngày ⟹ **G4 `REVIEW`**, FINH quyết; không câu "logged in after" |
| DES1  | Team nền               | **không** | vắng cả 4             | **G3 `ACTION`**, DESH quyết                                                          |
| ENG1  | không                  | có        | vắng / vắng / >0 / >0 | **`NO_ASSIGNMENT`** (thành viên + có dùng)                                           |
| ENGH  | Team cấp hôm nay (R55) | không     | —                     | `EXCLUDED` ghế mới                                                                   |

- Không định danh lạ trong file ChatGPT. Người nhập = IT phụ trách ứng dụng ChatGPT (Phần N).

### 10.4. Hồ sơ SBF-08 trong seed

| Hồ sơ                             | Hôm nay (README v5 §8)                              | Sau gói                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COLLECTOR_UNLISTED`              | 1 (Claude Code, SV-LT-002 `unlistedTools`)          | **0**: xóa `unlistedTools` ở `devices.ts:21-29`; Claude Code vào allowlist từ đầu                                                                                                                                                                                                                                                        |
| `NO_ASSIGNMENT`                   | 1 (suy luận FIN1·Figma — VERIFY, **chưa xác minh**) | ENG1·ChatGPT **bắt buộc**; I-2 làm thêm hồ sơ từ roster: GitHub ENG2 (`usage.ts` dòng GitHub có ENG2, không ghế GitHub — `seats.ts:28`), Adobe DES3 nếu không ghế (**chưa xác minh**). Lane seed giữ tổng **1–2** (DECISIONS dòng 137-138) bằng cách bỏ dòng roster không ghế khỏi file GitHub/Adobe; nếu OQ-2 = A thì thêm ITA2·ChatGPT |
| `UNMATCHED_IDENTITY`              | 1 (CEO·Figma)                                       | Giữ (bẫy TC-2 "định danh chưa khớp")                                                                                                                                                                                                                                                                                                     |
| Hồ sơ ngoài quy trình (`SBF-07a`) | 0                                                   | 0                                                                                                                                                                                                                                                                                                                                        |

Việc xóa/giảm các hồ sơ trên là của **lane SEED gói này** (collector viết lại và file vendor sửa trong cùng lane). Gói "làm lại seed gọn" sau giữ nguyên dữ liệu MF-5 mới (DECISIONS Phần F).

### 10.5. Collector 6 máy ~31 ngày (Codex + Claude Code + agy)

- Danh mục: thêm ứng dụng `antigravity` "Google Antigravity" (Google, _Trợ lý AI_) + gói K1 `antigravity-ai-pro` không thuê bao; thêm ứng dụng `claude` "Claude" (Anthropic, _Trợ lý AI_) + gói K1 `claude-pro` không thuê bao, **không ghế** (Q-4 mở rộng cho Claude). Allowlist có cần gói hay không: **chưa xác minh** (`judgeApplication`) — có gói K1 là an toàn.
- Allowlist v1 `CODEX→chatgpt`, `CLAUDE_CODE→claude`, `ANTIGRAVITY_CLI→antigravity` qua `publishAsOf(D0−31 07:00)`; xác nhận qua API rồi `backdateCollectionStart(D0−31 08:00)`; giao máy `handedOverOn` D0−60.
- Lượt gửi qua **đúng route Tool**: `POST /device-enrollments` → mỗi lượt `GET /device-session` → `POST /ai-usage-batches` (≤ 7 ngày/lô, dạng `be_batch.py:82-85`) → `POST /ai-tool-status-snapshots` (chỉ công cụ trong allowlist, `observedAt = generatedAt`). 5 lượt `generatedAt` quá khứ: L1 `[D0−30..−24]`@D0−23 08:00 · L2 `[−23..−17]`@D0−16 · L3 `[−16..−10]`@D0−9 · L4 `[−9..−3]`@D0−2 · L5 `[−2..D0]`@now (D0 `PARTIAL`).

| Máy (holder)         | Công cụ · kiểu dùng                                           | Gửi                                                  | Bản chụp lượt cuối                                                           |
| -------------------- | ------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| SV-LT-001 (ENG1)     | CODEX dùng đều (ngày LV `responses 20..80`) · agy ít (thứ Ba) | đều tới D0                                           | CODEX `PRIMARY 35/SECONDARY 20`; agy `FIVE_HOUR 10/DAILY 5/WEEKLY 3`         |
| SV-LT-002 (ENG2)     | CODEX dùng đều · **CLAUDE_CODE dùng đều** (trong allowlist)   | đều tới D0                                           | CODEX `PRIMARY 50/SECONDARY 30`; CLAUDE_CODE `SESSION 40/WEEKLY_ALL 25`      |
| SV-LT-006 (ITA1) mới | CODEX dùng đều · agy dùng đều                                 | đều tới D0                                           | CODEX `PRIMARY 96` (**gần hết hạn mức**); agy `WEEKLY 60`                    |
| SV-LT-007 (ENGH) mới | CODEX không dùng (`responses 0`, `COVERED`)                   | đều tới D0                                           | CODEX `PRIMARY 0/SECONDARY 0`, `LOGGED_IN`                                   |
| SV-LT-008 (DESH) mới | agy ít (thứ Ba)                                               | **STALE**: L1, L2 rồi `setLastAccepted(D0−16 08:00)` | agy `DAILY 20` (quan sát D0−16)                                              |
| SV-LT-009 (FIN1) mới | agy dùng đều · CODEX `NOT_OBSERVABLE`                         | đều tới D0                                           | agy `DAILY 100` (**hết hạn mức**); CODEX `LOGGED_OUT`, quota `NOT_SUPPORTED` |

- Idempotent: máy `present` khi `GET /devices/{id}/usage` có ≥ 31 ngày mỗi công cụ (STALE 14) — không so ngày tuyệt đối; thiếu ⟹ enroll lại, gửi lại (upsert `UNCHANGED`). ≤ 20 request/credential.
- Bất biến: không kết quả G nào phụ thuộc collector (chỉ dương; Claude/agy không ghế; ChatGPT G đến từ file).

### 10.6. Thông báo theo dõi đúng sự thật (G, AUDIT I-3, C-2)

`DEVICES_V5.monitoringNotice` (`devices.ts:80-91`) đổi chữ (giữ cờ `includesToolStatus`, `requiresReacknowledgement`):

- `collected`: "Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Tại máy, bộ thu thập đọc và lưu 30 ngày email tài khoản AI và số dùng theo ngày để hiển thị cho bạn; email không gửi lên hệ thống. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng."
- `notCollected`: "Không gửi khỏi máy nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web; bộ thu thập chỉ đọc tại máy để đếm."
- `retention`: "Dữ liệu trên hệ thống lưu 6 tháng; chỉ IT Admin và chính bạn xem chi tiết."
- `stopRight`: "Người giữ máy gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xác nhận dừng thì hệ thống thôi nhận dữ liệu, bộ thu thập xóa dữ liệu chờ gửi; dữ liệu đã lưu tại máy xóa khi gỡ bộ thu thập."
- Bỏ `[W8]`. Câu "30 ngày sau ngày làm việc cuối" **không** đưa vào (nhánh nghỉ việc sau demo).

### 10.7. Kết quả kỳ vọng sau seed (chênh lệch so với seed `dev` cùng ngày, N-2)

| Đo                        | Chênh lệch                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Khuyến nghị G1            | 0 (ChatGPT vẫn 1 ghế dư)                                                                                                              |
| G3 / G4                   | **+1** DES1·ChatGPT `ACTION` / **+1** FIN1·ChatGPT `REVIEW`                                                                           |
| Trạng thái ghế            | ChatGPT ITA1 `INSUFFICIENT_EVIDENCE` ⟹ `ACTIVE`; +FIN1, +DES1 `INACTIVE`; +T1 `EXCLUDED`, +T2 `EXCLUDED`, +T3 `INSUFFICIENT_EVIDENCE` |
| Khuyến nghị trên ghế bẫy  | **0**                                                                                                                                 |
| Hồ sơ                     | `COLLECTOR_UNLISTED` −1; `NO_ASSIGNMENT` theo §10.4 (ENG1·ChatGPT có, tổng 1–2); `UNMATCHED_IDENTITY` 0                               |
| Collector                 | 2 máy · 1 ngày ⟹ 6 máy · ≥ 31 ngày/công cụ (SV-LT-008: 14 ngày, `lastAcceptedAt` D0−16 08:00)                                         |
| Tác vụ thu hồi FINH·Figma | có `dueOn` = ngày LV thứ 5 từ `notBefore`                                                                                             |
| Checklist bước 5          | `NOT_AVAILABLE` ⟹ `DONE`                                                                                                              |
| Thông báo Super Admin     | +1 `MACHINE_ACCOUNT_FLAG_SET` (T1)                                                                                                    |
| Ngân sách                 | ghế Team FIN/DES và ghế bẫy đổi base phòng; `budget-targets.ts` tự tính lại đèn; **đo lại** các ca budget-lite/budget-review-v2       |

---

## 11. Phần H — Tool (`Tool-SEP`, Phú review)

| Việc                                                                                                                      | File                                                                                                                                     | Tiêu chí                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Che email trong báo cáo HTML mặc định (`a***@domain`); dòng đầu "Chỉ trên máy này, không gửi lên hệ thống"; sửa docstring | `report_html.py` (Codex `:620-644`, agy `:701-767`, Claude `:883-889`), `claude_accounts.py:153`, `report.py:1-7`, `__main__.py:198-236` | HTML mặc định không có chuỗi email đầy đủ (test tìm `@` chỉ thấy dạng che); cờ CLI hiện đầy đủ chỉ khi chạy tay |
| Dọn kho của công cụ đã bỏ chọn                                                                                            | `usage_retention.py:87-88` (`maintain_usage`)                                                                                            | Bỏ chọn Claude ⟹ dữ liệu Claude cũ > 30 ngày vẫn bị dọn                                                         |
| Gỡ Claude Enterprise Analytics khỏi bản desktop                                                                           | `claude_enterprise.py`, `__main__.py:205-215`, `report_html.py:773-791`                                                                  | Bản frozen không gọi API Admin; khối không hiện                                                                 |
| Sửa tài liệu sai                                                                                                          | `USER_GUIDE_VI.md:38,68,328`, `README.md:40,75`, `QUICKSTART-TEST.md:45`, `WINDOWS-APP-VI.md:55,96`                                      | Không còn "không upload gì", "agy chưa gửi", "credentials never read"; khuyên cài `%LOCALAPPDATA%`              |

Không đổi wire, không đổi logic bắt usage. Chữ "Xác nhận tự gửi"/"Tắt tự gửi" (Q-V5) **chỉ** khi làm T-1 (sau demo). Lệnh: `python -m unittest discover -s tests -v`.

---

## 12. Lệnh, cấu trúc, vận hành

### 12.1. Lệnh

```bash
pnpm install --frozen-lockfile && pnpm prisma:validate && pnpm prisma:generate
# be-quick-check (mỗi task): typecheck, lint file đổi, arch:check, rules:check, test:gates, openapi drift, jest từng spec
pnpm typecheck && pnpm exec eslint <file đổi> && pnpm arch:check && pnpm rules:check && pnpm test:gates
pnpm jest <spec đơn vị>
pnpm openapi:export && git --no-pager diff --stat openapi.json
gh workflow run ci.yml --ref <nhánh lane>        # full CI chỉ trên GitHub, sau commit cuối
# migration: pnpm db:migrate:dev --name <tên> trên Docker local loopback (skill create-migration)
# seed thật (lane SEED, DB Docker tạm, project/cổng riêng)
pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <db tạm>
pnpm seed:local -- --fixture shared-demo-v5 --continue      # exit 2 = không còn gì để ghi
```

### 12.2. Cấu trúc BE (thư mục đổi)

```text
usage/vendor-source/  usage/vendor-import/  usage/usage-evidence/  usage/usage-overview/  usage/public/usage-evidence.types.ts   Phần A, N, I-2
usage/vendor-account-review/  usage/vendor-account-review-queue/                                                          Phần B (C-1)
licensing/machine-account/                                                                                                 Phần B (I-4)
optimization/usage-rules/usage-gates.policy.ts  usage-rules-seat.service.ts                                                I-3, Q-7, #10
optimization/decision/  optimization/ghost-seat/  optimization/board/board-reclaim.service.ts                               #10, #7
licensing/provisioning/revocation-due/ (mới)  operating-parameters/parameter-definitions.policy.ts                          #7
onboarding/  usage/public/usage-setup.api.ts (mới)  scripts/arch/tiers.cjs                                                 #11a
usage/collector-retention/ (mới)                                                                                           C-2
notifications/{public/notifications.types.ts, inbox/inbox.policy.ts, inbox/notification-target.policy.ts, inbox/notification-text/*}  mã mới
prisma/models/usage.prisma, optimization.prisma; prisma/migrations/20261228*
src/cli/seed/**, usage|devices local-seed facade                                                                           Phần G
```

### 12.3. Runbook dữ liệu thật (không code)

- Leaderboard: xuất khoảng ≤ 31 ngày, liền nhau (M-2); khai **P-O** tới khi thử U15 (I-5); định danh lạ trong file: **khớp** (resolve) hoặc **bỏ qua** (I-3 làm `DISMISSED` không còn chặn G3).
- Deploy 06/12: không phát hành thông báo mới có cờ tài khoản (T-3 sau demo). `seed:reset` sáng 07/12.

---

## 13. Ranh giới

- **Luôn:** spec assert mã lỗi; migration qua `create-migration`, tên `20261228*`; không sửa vùng của gói hóa đơn kỳ (§1.3); file chung thêm-cuối (PLAN); seed không SQL nghiệp vụ; không chép email/tên thật từ `.playwright-mcp/*.csv`.
- **Hỏi trước:** đổi luật ngoài SPEC (ghi D-n); thêm cạnh `SAME_TIER` ngoài `onboarding → usage`; chạy integration local.
- **Không bao giờ:** để nguồn `ACTIVE_IN_WINDOW` P-O kết luận vắng; cho IT quyết hồ sơ về chính mình; tạo `COLLECTOR_UNLISTED`/`ACCOUNT_COUNT` trong seed; đổi wire 4 route Tool; push `dev`/`main`.

---

## 14. Tiêu chí hoàn thành (đo được)

**Phần A**

- AC-A1 Import Leaderboard: dòng `Tokens > 0` ⟹ đúng 1 `usage_activity_days` `basis ACTIVE_IN_WINDOW`, `window_from = from`, `activity_date = to`; `0`/rỗng ⟹ 0 dòng, 0 `AUTH_ONLY`; `'1,840,000'` ⟹ lỗi dòng `AMOUNT_INVALID`; JSON ⟹ 422 `REPORT_INVALID` `CSV_ONLY_SOURCE`.
- AC-A2 R1…R4 ⟹ đúng mã/`reason` ở cả xem trước và xác nhận (roster bị hủy giữa chừng ⟹ confirm 422).
- AC-A3 Nguồn Leaderboard P&N ghép roster ⟹ `canConcludeAbsence true`, `detectableGroups` 4 nhóm; P-O ⟹ `false`, `[]`.
- AC-A4 Integration luật: có ghế không trong roster ⟹ G3; trong roster, dùng cuối 75 ngày ⟹ G4 `REVIEW` **không** có câu `Contradicting signal: the person logged in after…`; cùng dữ liệu nguồn P-O ⟹ `INSUFFICIENT_EVIDENCE`; Figma `Signed in` vẫn sinh câu đó.
- AC-A5 PATCH đổi `rowMeaning` sau import ⟹ 409 `USAGE_SOURCE.IN_USE` `fields ['template']`; đổi `evidenceDirection` nguồn cửa sổ ⟹ `fields ['evidenceDirection']`.
- AC-A6 `GET /employees/{id}/usage-software/{appId}`: `activeDates` không chứa `window.to`, có `activeWindows`; `usage-overview` `activeDays` nguồn Leaderboard = 0; `evidenceFor` vẫn có `window.to`.
- AC-A7 Q-7: ghế K1 cũ người ngoài roster ⟹ `INSUFFICIENT_EVIDENCE`; ghế K2 cùng điều kiện ⟹ G3.

**Phần B, N**

- AC-B1 Roster người không ghế ⟹ 1 `NO_ASSIGNMENT` `vendorValue 'Member on dd/mm/yyyy'`; có ghế phủ `window.to` ⟹ 0; bí danh ⟹ 0.
- AC-B2 IT quyết hồ sơ về mình ⟹ 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`, hồ sơ vẫn `OPEN`, 0 audit `DECIDED`; IT khác ⟹ 200.
- AC-B3 Mở hồ sơ về IT Admin ⟹ 1 `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN` cho Super Admin; mở lại ⟹ 1 nữa (eventKey theo id mới); hồ sơ về nhân viên thường ⟹ 0.
- AC-B4 Super Admin `GET /vendor-account-discrepancies` ⟹ 200; `POST …/decision` ⟹ 403 (vai).
- AC-B5 Bật cờ tài khoản máy ⟹ 1 `MACHINE_ACCOUNT_FLAG_SET` cho Super Admin; tắt ⟹ 0.
- AC-B6 Ứng dụng chỉ còn định danh `DISMISSED` ⟹ người chưa thấy ra G3 (không `UNMATCHED_IDENTITY`); có `OPEN` ⟹ `UNMATCHED_IDENTITY`.
- AC-B7 "Đã gỡ khỏi workspace" đi trọn `OUT_OF_PROCESS` (`companyAsset true`) ⟹ `REVOKED` + tệp ⟹ cả hai đóng (test integration có sẵn + một ca mô tả).
- AC-N1 IT không phụ trách ứng dụng: `POST /usage-sources`, `POST /usage-imports`, confirm ⟹ 403 `USAGE_SOURCE.NOT_RESPONSIBLE`/`USAGE_IMPORT.NOT_RESPONSIBLE`; IT phụ trách ⟹ 2xx; ứng dụng không có IT phụ trách dùng được ⟹ 403 với `responsibleEmployeeId null`.

**Phần C, D, E, F**

- AC-C1…C4 như §6.3 (PAUSED, 409 `GHOST_SEAT.PAUSED`, mở lại hạn mới, bàn giao vẫn `OUT_OF_SCOPE`, CHECK 23514).
- AC-D1 Quyết thu hồi thứ Năm 03/12/2026, ân hạn 7 ⟹ `notBefore` 10/12, `dueOn` 16/12 (không ngày nghỉ) — giá trị kiểm bằng lịch ngày nghỉ của test; AC-D2 quá hạn ⟹ 1 thông báo/ngày LV đúng người nhận theo 3 nhánh, 0 ở cuối tuần, 0 cho nguồn khác.
- AC-E1 Bước 5 `DONE` khi có 1 import `COMPLETED`; `DONE` khi chỉ có 1 dòng `ai_usage_days`; `INCOMPLETE` `NO_USAGE_YET` khi không có gì; `pnpm arch:check` xanh với cạnh mới.
- AC-F1 Xóa đúng mốc 6 tháng ở 3 bảng (+ cửa sổ theo cascade), audit `COLLECTOR_DATA.PURGED` có số đếm; lần 2 cùng ngày 0 xóa.

**Phần G, H**

- AC-G1 `seed:local --confirm-reset` không `conflict`/`failed`; `--continue` exit 2 cùng ngày và D0+1.
- AC-G2 Bảng §10.7 đo được (bản trước/sau ghi `SEED-RUN.md`); 0 khuyến nghị trên T1–T3; ENG1·ChatGPT `NO_ASSIGNMENT` có; `COLLECTOR_UNLISTED` 0.
- AC-G3 6 máy `ACTIVE`; ≥ 31 ngày mỗi công cụ (SV-LT-008 = 14, `lastAcceptedAt` D0−16 08:00 +07); SV-LT-007 mọi ngày `active=false`; bản chụp `PRIMARY 96`, `DAILY 100`, `LOGGED_OUT` như §10.5.
- AC-G4 Audit `DEMO_DATASET.COLLECTION_BACKDATED` ×6, `ALLOWLIST_PUBLISHED_AS_OF` ×1, `LAST_ACCEPTED_SET` ×1; thông báo theo dõi đúng §10.6.
- AC-H1 `python -m unittest discover -s tests -v` xanh; Phú duyệt; HTML desktop không email đầy đủ.

**Chung:** `be-quick-check` xanh mỗi lane; CI GitHub full xanh sau commit cuối; `openapi.json` chỉ đổi như §14.1; merge-audit (PLAN): `prisma migrate deploy` trên DB rỗng + drift sạch + CI `dev`.

### 14.1. OpenAPI và mô tả API cho FE

| Operation                                                      | Đổi                                                                                                                 |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `usageSourceCreate/Update/Get/List`, `contractUsageSourceList` | `template.columns.activityAmount`, `template.activityThreshold`, `rowMeaning`; 403 `USAGE_SOURCE.NOT_RESPONSIBLE`   |
| `usageImportUpload`, confirm/cancel                            | form `rosterImportId`; view `rosterImportId`; 422 `ROSTER_*`, `CSV_ONLY_SOURCE`; 403 `USAGE_IMPORT.NOT_RESPONSIBLE` |
| `employeeUsageSoftwareList/Get`                                | `lastActiveWindow`, `activeWindows`, `vendorSources[].rowMeaning`                                                   |
| `vendorAccountDiscrepancyList/Get`                             | vai `SUPER_ADMIN` đọc; mô tả `vendorValue` "Member on dd/mm"                                                        |
| `vendorAccountDiscrepancyDecide`, `outOfProcessCaseClose`      | 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`; câu "đã gỡ khỏi workspace"                                             |
| `outOfProcessCaseList/Get`                                     | vai `SUPER_ADMIN` đọc                                                                                               |
| `ghostSeatRecommendationDecide`                                | câu 409 `GHOST_SEAT.PAUSED` gồm nghỉ dài                                                                            |
| `onboardingChecklistGet`                                       | bước 5 `DONE`/`INCOMPLETE`, `NO_USAGE_YET`                                                                          |

Tài liệu FE (Docs `Figma UI-UX/API-Integration/`, điều phối commit Docs `main`): `reference/usage-ghost-seats.md` (rowMeaning, roster, `activeWindows`, "ngày cuối khoảng báo cáo", tạm dừng do nghỉ dài, nhãn "Đã gỡ khỏi workspace", Super Admin xem hàng), `reference/devices-and-ai-usage.md` (thông báo mới, lịch 17:00, 6 tháng),
`reference/onboarding.md` (bước 5), `enums.md`, `catalog/errors.md` (mã mới), `notifications.md` (3 mã mới), `changes/2026-12-xx-tool-vendor.md`, `CHANGELOG.md`, `coverage-manifest.json`, revision BE + sha256 `openapi.json`.

---

## 14.2. Tài liệu Docs cần sửa (điều phối, sau khi lane BE merge)

| Tài liệu                                                  | Sửa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Decisions/project-decisions.md` (QĐ-121+, Owner đánh số) | QĐ "bỏ Shadow IT tìm phần mềm ngoài danh mục; giữ kiểm soát tài khoản trong workspace" (sửa QĐ-111y, QĐ-116k, QĐ-96e/103m phần SBF-07a); QĐ ChatGPT Members+Leaderboard (QĐ-TV1/TV2/TV3 SPEC 2.0); QĐ làm rõ FR-4.8 (thành viên không ghế); QĐ C-1/I-4 (không tự quyết, báo Super Admin); QĐ chỉ IT phụ trách ứng dụng nhập file; QĐ #10 (sửa US-03-03 thực thi); QĐ làm rõ QĐ-116q (hạn tính từ hết ân hạn, tham số); QĐ #11a (bước 5 xong khi…); QĐ C-2 (6 tháng); QĐ Claude Code trong allowlist không ghế |
| BRD                                                       | **PP-4** viết lại "kiểm soát tài khoản trong workspace công ty"; §5.6/FR-6 bỏ phần Shadow IT; FR-4.8 (thành viên), FR-4.2/4.10/4.11 (kiểu cửa sổ), FR-8.2 (tham số mới), FR-9.6 (bước 5), FR-10.6 (6 tháng — nhánh nghỉ việc sau demo), Phụ lục C (giải thích PP-4), Phụ lục D.1/D.2 (câu §10.6: hằng ngày 17:00, đọc/lưu cục bộ, sửa cấu hình, khi dừng); KPI-5 câu tầng Theo dõi (VERIFY M-7)                                                                                                               |
| Sơ đồ                                                     | `SBF-08` (bỏ ô số tài khoản, bỏ nhánh thực thi lại, bỏ gọi `SBF-07a` khỏi đường chính; thêm "thành viên không ghế", "báo Super Admin khi là IT"); `SBF-07a` đánh dấu ngoài phạm vi; `SBF-04a` (cửa sổ + roster, chỉ IT phụ trách nhập); `SBF-02` (tạm dừng/mở lại); `SBF-18` (hạn + nhắc MF-5); `SBF-01` (bước 5); `SBF-05`/`05a` (lịch 17:00, xóa 6 tháng)                                                                                                                                                   |
| User story                                                | `US-07-06`, `US-07-07` (bỏ thực thi lại, ô số tài khoản; thêm AC tự quyết, Super Admin), `US-08-0x` nhập usage (người nhập), `US-02-04` (bước 5), `US-10-0x` (PAUSED do nghỉ dài), `US-09-0x` (xóa 6 tháng)                                                                                                                                                                                                                                                                                                   |

---

## 15. Sau demo (ghi lại để không mất)

T-1 xác nhận tự gửi (chữ "Xác nhận tự gửi"/"Tắt tự gửi", Q-V5), T-2 gửi bù 14 ngày, T-3 theo tài khoản (quyết AUDIT C-1: Codex là số toàn tài khoản); BE kênh tài khoản (`POST /ai-account-usage-batches`, `collector_account_days`, `vendorTenantRef`, session `notice`/`accountTenants`, B12–B16 SPEC 2.0) + thông báo cờ `includesAccountIdentity` (F-9, F-11, F-12, Q-5, Q-9); spec khóa wire Tool;
Tool DPAPI + quyền thư mục, dừng ledger khi dừng thu thập, gộp ledger theo ngày (AUDIT I-1 a–c, I-4, I-5); nhánh xóa dữ liệu khi nghỉ việc (FR-10.6); quyết định riêng `REMOVED_AT_VENDOR` (nếu OQ-1 = B); gói deprecation gỡ `COLLECTOR_UNLISTED`/`SBF-07a`;
#6 `RE_EXECUTION`, ô QĐ-116k, Claude Team: **đã bỏ** (không làm lại trừ khi Owner mở).

---

## 16. Câu hỏi Owner còn mở

| Mã   | Câu                                                                                                                                                                                       | A (khuyến nghị)                                                                                    | B                                                                                                                                    | Chặn               |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| OQ-1 | Đóng `NO_ASSIGNMENT` "đã gỡ khỏi workspace" qua `OUT_OF_PROCESS` ⟹ `REVOKED` (hồ sơ ngoài quy trình hiện ở hàng Finance, chữ `renewalCancelled` đọc là "đã gỡ")                           | Giữ cho demo (0 migration, đúng DECISIONS dòng 188); quyết định riêng `REMOVED_AT_VENDOR` sau demo | Làm `REMOVED_AT_VENDOR` có tệp ngay (+3–4 giờ, migration enum + mục đích tệp mới ở `catalog.prisma` — file chung với gói hóa đơn kỳ) | Không              |
| OQ-2 | Seed có thêm một hồ sơ `NO_ASSIGNMENT` về **IT Admin** (ITA2 có trong Members ChatGPT, không ghế) để demo đúng câu hội đồng "IT tự thêm mình vào workspace" + thông báo Super Admin (C-1) | Có: ENG1 + ITA2 = 2 hồ sơ; bỏ dòng roster không ghế khác (GitHub ENG2) để giữ ≤ 2                  | Không: chỉ ENG1; C-1 chỉ kiểm bằng test                                                                                              | Không (lane SEED)  |
| OQ-3 | Hạn thu hồi MF-5 là **tham số** (QĐ-116q ghi "tham số FR-8.2") hay hằng số (gói hóa đơn kỳ chọn hằng số cho hạn hóa đơn, P-16)                                                            | Tham số `GHOST_SEAT_REVOCATION_DUE_WORKING_DAYS` mặc định 5 (đúng chữ QĐ)                          | Hằng số 5 (bớt một file chung `operating-parameters`)                                                                                | Không (mặc định A) |

---

## 17. Chưa xác minh

- Tên route confirm/cancel import và mọi điểm áp `NOT_RESPONSIBLE` (§5); `judgeApplication` của allowlist có cần ứng dụng có gói không (§10.5).
- Dependency-cruiser cho `src/cli/seed/seed-graph.module.ts` nạp facade `usage`/`devices` (§10.1).
- Hồ sơ `NO_ASSIGNMENT` hiện có của seed là ai (VERIFY suy FIN1·Figma); DES3 có ghế Adobe không (§10.4).
- `resume` điều chuyển giữ hay xóa `paused_at`/`pause_transfer_id` khi rời `PAUSED` (cột `paused_for_leave` theo cùng cách).
- Khi G2 sinh cho người có khuyến nghị `PAUSED`, code có `SUPERSEDED` khuyến nghị đó không (`ghost-seat.service.ts:114-140` có hàm, chưa lần nơi gọi).
- Số đo seed trên `86d075778` (README v5 §8 là 01/12); tác động ngân sách của ghế ChatGPT FIN/DES và ghế bẫy.
- Không mã KPI-1 nào phụ thuộc `SBF-07a`: `git grep -i kpi-1` trong `src/modules` không ra mã KPI-1 — **chưa xác định** KPI-1 được tính ở đâu (gói hóa đơn kỳ/báo cáo).
- Các spec bảng chữ thông báo (`notification-text.table.spec.ts`…) có đòi thêm dòng cho mã mới không.
- Ngữ nghĩa `Tokens` (U15); pháp lý Luật 91/2025 (VERIFY §4). Không chạy test/seed/CI.
