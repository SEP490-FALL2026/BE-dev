# SPEC 2.0 — gói "Tool + vendor → BE (MF-5)" (tool-vendor)

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `agent-skills:spec-driven-development` (process: giả định → 6 vùng → tiêu chí đo được →
> ranh giới → câu hỏi mở), `agent-skills:planning-and-task-breakdown` (chia task theo đồ thị phụ thuộc, cỡ S/M, checkpoint — dùng cho
> `PLAN.md`), `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line` đã đọc trong lượt này; điều chưa chạy ghi
> **chưa xác minh**). Mapping bảng skill `CLAUDE.md`: hàng _Spec/plan cho wave mới_ (process `writing-plans` thay bằng hai skill `agent-skills`
> theo yêu cầu prompt). Chỉ đọc tĩnh: không sửa code, không commit, không chạy test/DB.

| Mục             | Giá trị                                                                                                                                                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thay thế        | `docs/reviews/packages/tool-vendor-2026-12-02/SPEC.md` (bản đầu/bản 2 "bản gọn")                                                                                                                                                                                                                                                                |
| Quyết định gốc  | `coordinator/2026-12-02/DECISIONS.md`: _gói Tool + vendor (bản gọn)_ (dòng 110–117), _Q1 = A_ (125), _Tool hoàn thiện trong đợt 8 … T-1/T-2/T-3_ (132–133), _seed MF-5 theo Tool + vendor ChatGPT_ (152–159). Mục sau thắng mục trước: **Tool được sửa phần gửi**; "để sau: ghép Members+Leaderboard, kênh theo tài khoản" **bị thay** |
| Review đã áp    | `REVIEW-opus.md` (I-1…I-10, M-1…M-14, W-a…W-c, Q1) — bảng xử lý ở `REVIEW-APPLIED.md`                                                                                                                                                                                                                                                  |
| Revision đã đọc | BE `origin/dev` = `242759a6b` (đợt 8 đã squash, PR #120) · Tool `Code/Tool-SEP` `main` = `7a436aa` · research `Docs/Research-AI/vendors/nguon-usage-theo-vendor-2026-12-02.md` §2.10, §3.11, §5.1                                                                                                                                      |
| Nhánh           | BE + seed: `feat/tool-vendor` từ `origin/dev` · Tool: `feat/be-send-v2` từ `Tool-SEP/main` `7a436aa`                                                                                                                                                                                                                                   |
| Câu hỏi Owner   | `OPEN-QUESTIONS.md` (Q-1…Q-9). SPEC viết theo **phương án khuyến nghị**; Owner đổi phương án nào thì chỉ đổi mục ghi ở câu đó                                                                                                                                                                                                          |

---

## 1. Mục tiêu và phạm vi

### 1.1. Mục tiêu (đo bằng §14)

1. **BE khớp wire Tool**: wire hiện tại (`7a436aa`) được khóa bằng spec; wire mới của Tool (T-2, T-3) có hợp đồng BE trước khi Tool code.
2. **ChatGPT Business vào MF-5 đủ G1–G4** từ hai file thật: Members (`MEMBER_LIST`) + User leaderboard (`ACTIVE_IN_WINDOW`), Leaderboard được
   kết luận vắng (`POSITIVE_AND_NEGATIVE`) **chỉ khi ghép roster Members cùng ngày cuối cửa sổ** (đúng điều kiện (1) `QĐ-119b`).
3. **Ô QĐ-116k** _số tài khoản đang hoạt động ở hãng_ theo dòng thuê bao, gợi ý từ import Members, lệch ⟹ hồ sơ `SBF-08` mức dòng.
4. **Kênh usage theo tài khoản** (T-3): Codex + Claude gửi qua `POST /ai-account-usage-batches` vào bảng `collector_account_days`; định danh chỉ khi
   tài khoản thuộc **workspace công ty** (`Workspace.vendorTenantRef`); chỉ là **bằng chứng dương**; cần thông báo minh bạch có cờ mới (`QĐ-62q`).
5. **Tool (chỉ phần gửi)**: T-1 xác nhận đứng một lần, tự gửi theo lịch; T-2 gửi bù từ lần thành công cuối, tối đa 14 ngày; T-3 như mục 4.
6. **Seed MF-5 giàu dữ liệu**: 6 máy có lịch sử ~30 ngày (Codex + Claude Code + agy), đủ ca dùng đều / ít dùng / không dùng / ngoài allowlist / STALE /
   hạn mức; ChatGPT nhiều người qua 4 cửa sổ Leaderboard + 4 Members; kết quả G1–G4 cho ChatGPT kiểm được trên DB Docker tạm.

### 1.2. Ngoài phạm vi (có lý do)

| Mục                                                                                   | Lý do                                                                                                                    |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Sửa logic **bắt** usage của Tool (đọc transcript/CLI/OTel/hook)                       | Owner 02/12 (DECISIONS dòng 132). Ngoại lệ hẹp ở Q-5 (lưu thêm 2 trường đã đọc)                                          |
| agy theo tài khoản                                                                    | Owner: "Codex + Claude; agy sau"                                                                                         |
| XLSX                                                                                  | DECISIONS dòng 117, vẫn để sau                                                                                           |
| Tín hiệu `SBF-08` từ kênh tài khoản (`OTHER` lặp lại, COMPANY không khớp/không quyền) | Q-8 (khuyến nghị để sau): Leaderboard đã bắt ca "dùng workspace không quyền" (`NO_ASSIGNMENT`); kênh tài khoản chỉ dương |
| Cửa sổ trên board/seat-state/bản chụp G3-G4 (cột mới)                                 | Q-6 (khuyến nghị A: không cột, FE ghi chú theo `rowMeaning`)                                                             |
| Khóa định danh phụ `User ID`, `origin`/`workspaceId` trên nguồn, yếu tố tin cậy CF-8  | Không cần cho G1–G4 demo; ghi lại ở QĐ-TV2                                                                               |
| Đổi tên gói ChatGPT "Team" → "Business" trong v5                                      | Không có giá trị nghiệp vụ, đụng nhiều file seed/ngân sách                                                               |
| Bản tải lên VPS (deploy) và phát hành thông báo mới trên VPS                          | Việc vận hành của Owner, có runbook (§12.4)                                                                              |

### 1.3. Lane và người làm

| Lane     | Người/agent                                 | Repo / nhánh                            | Phần SPEC     |
| -------- | ------------------------------------------- | --------------------------------------- | ------------- |
| **BE**   | Neon (Sonnet)                               | BE `feat/tool-vendor`                   | §3–§7, §9–§10 |
| **Tool** | Sonnet, **Phú review**                      | `Tool-SEP` `feat/be-send-v2`            | §8            |
| **SEED** | Sonnet, có **vòng seed thật** DB Docker tạm | BE `feat/tool-vendor` (sau contract BE) | §11           |

Thứ tự: **contract BE trước Tool** (OpenAPI + mã lỗi của §6–§7 merge vào `feat/tool-vendor` và xuất `openapi.json` ⟹ Tool code theo đó); seed sau BE.

---

## 2. Giả định (đã kiểm trên `origin/dev` `242759a6b`, sửa nếu sai)

| #   | Giả định                                                                                                                                                                                                                        | Căn cứ                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| A1  | Đợt 8 đã trên `dev`; migration cuối `20261216000000_w8_invoice_reconciliation_snapshot` ⟹ gói dùng `202612200000xx`; gói khác thêm migration trước thì đổi ngày khi rebase                                                      | `git ls-tree origin/dev prisma/migrations`                                                                             |
| A2  | Cửa sổ nhận của máy = `device_registrations.acknowledged_from` (không phải bản ghi xác nhận); trước 6 tháng bị kẹp                                                                                                              | `credential-session.policy.ts:25-35`, `credential.repo.ts` `INTAKE_SQL`                                                |
| A3  | Allowlist của một ngày = phiên bản có `publishedAt < dayEnd` ⟹ allowlist công bố hôm nay **từ chối mọi ngày cũ** (`NOT_IN_ALLOWLIST`)                                                                                           | `allowlist.policy.ts:69-85`, `allowlist-facts.service.ts:13-22`, `ai-usage-batch.service.ts:73-82`                     |
| A4  | `monitoring_notice_versions`, `device_acknowledgements`, `collector_allowlist_versions` chỉ ghi thêm (trigger chặn UPDATE/DELETE/TRUNCATE, ma trận vai `INSERT, SELECT`); `INSERT` với `published_at` quá khứ **không** bị chặn | `20261107000000_…/migration.sql:192-198`, `20261107000300_…/migration.sql:148-150`, `database-role-judgement.ts:29-37` |
| A5  | Bằng chứng collector gán cho người giữ chỉ trong `[validFrom, validUntil]` của registration ⟹ máy giao "hôm nay" không gán được ngày cũ; initial record nhận `handedOverOn` quá khứ                                             | `usage-evidence.service.ts` `employeeOfCollector`; `initial-record.service.ts:159-165`                                 |
| A6  | `last_accepted_at` của credential = **giờ thật** lúc nhận (không phải `generatedAt`) ⟹ ca STALE không dựng được qua API                                                                                                         | `credential.repo.ts:363-367`, `ai-usage-batch.service.ts:115-116`                                                      |
| A7  | Throttle thiết bị 60 request/giờ/credential                                                                                                                                                                                     | `device-authenticated.decorator.ts:13-25`                                                                              |
| A8  | Luật G: `NEVER_ACTIVE` (G3) chỉ khi không ngày dương **và** không `appeared`; ngưỡng 30/60/90; dòng `AUTH_ONLY` làm `appeared` và vào `lastAuthOnlyDate` ⟹ câu mâu thuẫn "logged in after…"                                     | `usage-assessment.policy.ts:6,105-126,185-214`; `confidence.policy.ts:56-66`                                           |
| A9  | Cổng nguồn: `USABLE` chỉ khi có nguồn VENDOR P&N tươi có G3/G4; chỉ collector tươi ⟹ `INSUFFICIENT`; có identifier chưa khớp mở ⟹ người chưa thấy bị `UNMATCHED_IDENTITY`                                                       | `usage-gates.policy.ts:91-139`                                                                                         |
| A10 | Seed: `USAGE_STEPS` (gồm `rules.first-run`) chạy **trước** `DEVICE_STEPS`/`COLLECTOR_STEPS` ⟹ lượt luật đầu không thấy collector                                                                                                | `seed-steps.ts:115-125`                                                                                                |
| A11 | Seed v5 trên `dev` **đã có** hồ sơ nguồn theo research (M365 Exchange, Jira, Figma, Adobe, GitHub, ChatGPT Members) — phần T12–T15 của bản 2 đã xong ở đợt 8                                                                    | `steps/vendor-files.ts:60-307`, `fixture/shared-demo-v5/usage.ts:45-136`, README v5 §8                                 |
| A12 | v5: ChatGPT Team P12 mua 3, giữ 1 (ITA1); Plus K1 (ENG2 R39, ENG4 R25); **không có ứng dụng Claude** ⟹ Claude Code ngoài allowlist; `COLLECTOR_TOOLS` chỉ CLAUDE_CODE/CODEX                                                     | `catalog.ts:45-63,94`, `seats.ts:34`, `devices.steps.ts:79-93`                                                         |
| A13 | Snapshot Codex cục bộ **không lưu** workspace ID/user ID thô (chỉ `email`, `workspace_known`, `key` = digest) ⟹ T-3 không phân loại tenant được nếu không lưu thêm (Q-5)                                                        | `Tool-SEP/ai_collector/codex_account_snapshots.py:50-82`                                                               |
| A14 | Ledger Claude cục bộ có `email`, `organization_id` thô theo request                                                                                                                                                             | `claude_usage.py:32-47,174-199`                                                                                        |
| A15 | DB `timezone=UTC`, ngày tổ chức `Asia/Ho_Chi_Minh` ⟹ so sánh "hôm nay" trong service theo `businessToday`, không bằng CHECK `now()::date` (I-3)                                                                                 | bản 2 A7                                                                                                               |

---

## 3. Phần A — BE khớp wire Tool

### 3.1. Wire hiện tại (Tool `7a436aa`) — không đổi, khóa bằng spec

Bảng đối chiếu W1–W9 của bản 2 §3.1 giữ nguyên (reviewer dựng lại độc lập cùng kết quả — `REVIEW-opus.md` §1). Kết luận: **không lệch chặn**.
Ghi chú vận hành L1–L7, W-a…W-c giữ nguyên (bản 2 §3.2), riêng:

- **L1 đổi**: sau T-2 Tool gửi tối đa **14** ngày/lô (BE đã nhận 14, `ai-usage.dto.ts:34-38`) ⟹ mô tả OpenAPI/FE: _"lô ≤ 14 ngày; Tool gửi bù từ lần
  gửi thành công cuối, mặc định theo lịch hằng ngày"_; sửa comment _"A weekly batch"_ (`ai-usage-batch.service.ts:39`).
- **L7 đổi**: agy **vào allowlist** demo (DECISIONS dòng 156) ⟹ sửa tài liệu Tool "agy chỉ local" (`README.md:75`, `QUICKSTART-TEST.md:45`, `USER_GUIDE_VI.md:328`).
- **W-a…W-c** đưa vào spec khóa wire và runbook như bản 2.

**Spec khóa wire** (`test/integration/usage/tool-wire-compat.integration-spec.ts`): body đúng hình `be_batch.py`/`be_status.py`, gồm thêm **lô 14 ngày**
(T-2) và ca **ANTIGRAVITY_CLI với cửa sổ `FIVE_HOUR`/`DAILY`/`WEEKLY`** (`tool-status.policy.ts:10-14`). Spec xanh ngay (khóa hành vi), không red-green.

### 3.2. Wire mới (thêm, không đổi route cũ)

| Đổi                                                   | Loại       | Tool cũ (`7a436aa`)                                                      | Mục  |
| ----------------------------------------------------- | ---------- | ------------------------------------------------------------------------ | ---- |
| `GET /device-session` thêm `notice`, `accountTenants` | thêm field | bỏ qua field lạ (`be_uploader.py:183-195` đọc bằng `.get`) ⟹ tương thích | §6.3 |
| `POST /ai-account-usage-batches`                      | route mới  | không gọi                                                                | §6.4 |
| `POST /ai-usage-batches` lô 14 ngày                   | đã nhận    | gửi 7                                                                    | §3.1 |

---

## 4. Phần B — `ACTIVE_IN_WINDOW`, `MEMBER_LIST`, ghép roster

### 4.1. `rowMeaning` (suy ra từ template, không cột DB) — giữ bản 2 §4.1

`EVENT_LOG` · `LAST_ACTIVITY` · `ACTIVE_DATES` · `ACTIVE_IN_WINDOW` (AGGREGATE + `columns.activityAmount`) · `MEMBER_LIST` (AGGREGATE, không cột
ngày/số lượng, chỉ `memberList`). `GET/POST/PATCH /usage-sources` trả `rowMeaning`.

**Khóa (I-4, mở rộng):** nguồn đã có import `COMPLETED` ⟹ `PATCH` làm đổi `rowMeaning` ⟹ 409 `USAGE_SOURCE.IN_USE` `details.fields=['template']`;
nguồn `ACTIVE_IN_WINDOW` đã có import `COMPLETED` ⟹ đổi `evidenceDirection` ⟹ 409 `USAGE_SOURCE.IN_USE` `details.fields=['evidenceDirection']`
(cửa sổ cũ không có roster sẽ thành bao phủ vắng — trái `QĐ-119b`). Cùng mẫu khóa `identifierType` (`vendor-source.service.ts:98-101`).

### 4.2. Template và luật nguồn

```ts
// vendor-source.types.ts — SourceTemplate.columns thêm (tùy chọn)
activityAmount?: string;     // tên cột số
// SourceTemplate thêm
activityThreshold?: number;  // >= 0, mặc định 0; chỉ có nghĩa khi có activityAmount
```

`judgeTemplate` (`USAGE_SOURCE.TEMPLATE_INVALID` / `TEMPLATE_CAPABILITY_MISMATCH` 422, `details.reason`):

| `reason`                       | Khi                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `ACTIVE_IN_WINDOW_SHAPE` (mới) | có `activityAmount` mà `reportShape ≠ AGGREGATE` hoặc có thêm `activeDates`/`lastActivityDate`/`date`/`eventType`                    |
| `CAPABILITY_MISMATCH` (có)     | có `activityAmount` mà một capability `memberList/lastActivity/eventDetail` = true; có `activityThreshold` mà không `activityAmount` |

**Bỏ** luật `ACTIVE_IN_WINDOW_POSITIVE_ONLY` của bản 2: nguồn `ACTIVE_IN_WINDOW` **được** khai `POSITIVE_AND_NEGATIVE`; khi đó mỗi import **bắt buộc** ghép roster (§4.4).
Sửa kèm (M-7): `judgeAggregateShape` (`vendor-source.policy.ts:38-43`) coi `activityAmount` là cột dữ liệu; `limitationOf` xét `ACTIVE_IN_WINDOW` **trước**
nhánh "không khai báo khả năng nào", hai câu:

- P-O: _"Nguồn này chỉ cho biết ai có dùng trong khoảng ngày của báo cáo, không có ngày cụ thể và không cho biết ai không dùng."_
- P&N: _"Nguồn này cho biết ai có/không dùng trong khoảng ngày của báo cáo khi mỗi lần nhập ghép với danh sách thành viên xuất cùng ngày; ngày hoạt động cuối lấy
  là ngày cuối khoảng (thận trọng)."_

`detectableGroups`: P-O ⟹ `[]`; P&N ⟹ `['G1','G2','G3','G4']`. `canConcludeAbsence` (hai nơi: `vendor-source.policy.ts:93`, `usage-evidence.policy.ts:26-35`):
`VENDOR ∧ P&N ∧ (capLastActivity ∨ capEventDetail ∨ rowMeaning = ACTIVE_IN_WINDOW)`.

### 4.3. Đọc file — giữ bản 2 §4.3 (I-2)

`readCsvReport` thêm `activityAmount`; `shapeRow` chỉ kiểm số (`^\d+(\.\d+)?$`, rỗng = 0, khác ⟹ lỗi dòng `AMOUNT_INVALID`) và gắn cờ `activeInWindow`;
`resolveWindow` bắt buộc `coverageFrom/To` (`WINDOW_REQUIRED`); `judgeAgainstWindow` thêm **một** ngày `{date: window.to, eventClass: VALUE, basis: ACTIVE_IN_WINDOW,
windowFrom: window.from}` cho dòng có cờ, **không** thêm `AUTH_ONLY` cho nguồn này; JSON cho nguồn này ⟹ `USAGE_IMPORT.REPORT_INVALID` `reason CSV_ONLY_SOURCE`.

### 4.4. Ghép roster (mới — thay "để sau")

- `POST /usage-imports` (multipart) thêm trường tùy chọn `rosterImportId` (uuid). Lưu `usage_imports.roster_import_id uuid null`.
- Luật (kiểm khi tạo xem trước **và** lại khi xác nhận), mã `USAGE_IMPORT.*` 422:

| #   | Điều kiện                                                                                                      | Trả                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| R1  | nguồn `ACTIVE_IN_WINDOW` + P&N, thiếu `rosterImportId`                                                         | `ROSTER_REQUIRED`                                                                          |
| R2  | nguồn khác mà có `rosterImportId`                                                                              | `ROSTER_NOT_ALLOWED`                                                                       |
| R3  | roster không phải import `COMPLETED` của nguồn `MEMBER_LIST` (chưa `retired`) **cùng `applicationId`**         | `ROSTER_INVALID` `details.reason` = `NOT_A_ROSTER` / `OTHER_APPLICATION` / `NOT_COMPLETED` |
| R4  | `roster.coverageTo ≠ import.coverageTo` (Members xuất cùng ngày cuối cửa sổ — quy ước IT ghi ngày cuối khoảng) | `ROSTER_INVALID` `reason DATE_MISMATCH`                                                    |

- Ý nghĩa: với import ghép roster, **mọi người trong roster** không có dòng `Tokens > ngưỡng` = _không dùng trong cửa sổ_ (chính là bao phủ P&N của cửa sổ);
  dòng hoạt động **ngoài roster** vẫn là bằng chứng dương. Không cần code đọc riêng: bao phủ = `windows` của các import của nguồn (`usage-evidence.repo.ts:60-69`),
  R1 bảo đảm mọi import của nguồn P&N đều có roster.
- Supersede theo bản 2 §4.4 (I-5): cửa sổ mới **chứa trọn** cũ ⟹ ngày `ACTIVE_IN_WINDOW` cũ bị thay; chồng một phần ⟹ giữ cả hai.
- `NO_ASSIGNMENT` theo bản 2 §4.4: ngày cửa sổ chỉ mở finding khi **không** quyền nào của ứng dụng chồng `[windowFrom, window.to]`.

### 4.5. `MEMBER_LIST` không phải "đăng nhập" (M-10 — nay **chạm demo**)

Ngày `AUTH_ONLY` từ nguồn `MEMBER_LIST` vẫn làm `appeared = true` (là thành viên = đã thấy) nhưng **không** vào `lastAuthOnlyDate`
(`usage-evidence.service.ts` nhánh vendor, `confidence.policy.ts:65`) ⟹ G4 của ChatGPT không mang câu _"logged in after the last day of activity"_.
Hệ quả có chủ ý (ghi QĐ-TV3): người **trong** Members mà 0 token suốt bao phủ ⟹ `INACTIVE` (G4 theo số ngày), **không** là G3; G3 của ChatGPT = ghế có quyền nhưng
tài khoản **không** trong Members và không trong Leaderboard.

### 4.6. Lưu và hiển thị — giữ bản 2 §4.4–§4.5 (I-1, I-10, M-6, M-8, M-9)

- `UsageActivityBasis + ACTIVE_IN_WINDOW`; `usage_activity_days.window_from date null`, CHECK
  `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL) AND (window_from IS NULL OR window_from <= activity_date)`.
- Luật/phủ định/KPI **không đổi code**: `window.to` nằm trong `EmployeeEvidence.activeDates` = ngày cuối thận trọng (I-1). Màn theo ngày (`usage-employee.repo.ts:58-75`,
  `usage-overview.repo.ts:99-136`) loại basis này; `usage-software` thêm `lastActiveWindow` (danh sách) và `activeWindows ≤ 20` + `rowMeaning` (chi tiết).
- **Giới hạn đã chạm demo (I-10 xét lại):** seat ChatGPT nay `USABLE` ⟹ board/khuyến nghị G4 hiện `lastActiveDate = window.to` như ngày thường. Khuyến nghị Q-6 A:
  không cột mới; FE đọc `rowMeaning` của nguồn ở `usage-software` và ghi _"ngày cuối khoảng báo cáo (thận trọng)"_.
- **Giới hạn tiềm ẩn (Q-7):** nguồn workspace P&N áp cho **mọi** ghế của ứng dụng, kể cả K1 Plus (tài khoản cá nhân ngoài workspace) ⟹ ghế K1 cũ sẽ thành G3 giả. Demo **không chạm**
  (K1 của v5 cấp hôm nay ⟹ `EXCLUDED`; ENG4 nghỉ ⟹ `EXCLUDED`). Khuyến nghị Q-7 A: thêm chặn nhỏ ở `usage-rules-seat.service.ts` (ghế K1 không nhận kết luận vắng từ nguồn `ACTIVE_IN_WINDOW`).

---

## 5. Phần C — Ô QĐ-116k _số tài khoản đang hoạt động ở hãng_ (giữ bản 2 §5)

Thiết kế bản 2 §5 giữ nguyên (đã áp I-3, I-6, I-7, M-1, M-2, M-3, M-4, M-13, M-14):

- Bảng chỉ ghi thêm `subscription_line_vendor_account_counts` (trigger `BEFORE UPDATE OR DELETE` + statement `BEFORE TRUNCATE`; `RUNTIME_TABLE_EXCEPTIONS`
  `['INSERT','SELECT']`); **không** CHECK `observed_on` theo ngày (I-3); `assigned_at_record` = số quyền phủ ngày `observedOn` gồm quyền đang thu hồi (M-1).
- `PUT /subscription-lines/{id}/vendor-account-count` (IT phụ trách thuê bao) · `GET` (IT, Finance, Super Admin) với `suggestion.scope ∈ {LINE, APPLICATION}` —
  `LINE` khi đúng một dòng K2 còn sống của ứng dụng trong cùng workspace và không có K2 ở workspace khác (I-7); `MEMBER_IMPORT` khi `scope ≠ LINE` ⟹ 422
  `VENDOR_ACCOUNT_COUNT.SUGGESTION_NOT_FOR_LINE`. Kiểm theo thứ tự #1–#8 bản 2 §5.2.1 (`LINE_NOT_FOUND`, `NOT_RESPONSIBLE`, `LINE_CLOSED`, `OBSERVED_IN_FUTURE`
  theo `businessToday`, `OBSERVED_BEFORE_CURRENT`, `IMPORT_REQUIRED`, `IMPORT_NOT_ROSTER`, `SUGGESTION_NOT_FOR_LINE`).
- **Gợi ý khi nhiều import Members cùng ứng dụng** (mới, vì seed có 4): lấy import `COMPLETED` có `coverageTo` lớn nhất, trùng thì `confirmedAt` mới nhất.
- Hồ sơ `ACCOUNT_COUNT` trong hàng `SBF-08`: một hồ sơ mở mỗi dòng; người quyết = IT phụ trách thuê bao (403 `VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE`);
  `FALSE_ALARM`/`OUT_OF_PROCESS` (DTO đã chặn quyết định khác — M-3); `identityKey` = `<vendor>:discrepancy:<id>`; không thông báo mới; Finance xem qua GET ô + `out-of-process-cases` (M-13).
- Audit `VENDOR_ACCOUNT_COUNT.RECORDED` vào `audit-action-catalog-core.types.ts` (M-4).

---

## 6. Phần D — Kênh usage theo tài khoản (BE, T-3)

### 6.1. Mô hình tin cậy

1. _Máy là ai_: credential `sstd_` (không đổi).
2. _Được nhận chưa_: thông báo đang hiệu lực có `includesAccountIdentity = true` (§6.2); thiếu ⟹ 403 `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED` + dòng từ chối
   `ACCOUNT_NOT_ACKNOWLEDGED` (cùng mẫu cổng `TOOL_STATUS_NOT_ACKNOWLEDGED`, `intake-gate.policy.ts:11-19`).
3. _Tài khoản là ai_: Tool phân loại theo `accountTenants` của session; BE **không tin mù**: `tenantRef` của bản ghi COMPANY phải thuộc `accountTenants` của công cụ
   đó (§6.3), sai ⟹ từ chối bản ghi `TENANT_UNKNOWN` và **không lưu định danh**.
4. _Chỉ dương_: ngày theo tài khoản chỉ cứu ghế, không bao giờ kết luận vắng (`FR-4.14a(1)`), cổng lỗi thời collector 14 ngày (`usage-evidence.policy.ts:8`).
5. _Không gửi_: prompt, response, transcript, model, session ID, đường dẫn, repo, IP, tên tổ chức dạng chữ, nhãn gói (`QĐ-74d`, `QĐ-101e`). Token chỉ IT/chính nhân viên thấy (`QĐ-101i`).

### 6.2. Thông báo minh bạch có cờ mới (`QĐ-62q`)

- `monitoring_notice_versions.includes_account_identity boolean not null default false` (thêm cột với hằng mặc định không kích trigger UPDATE — A4).
- Body/view thông báo thêm `includesAccountIdentity: boolean`. Luật mới `addsAccountIdentityWithoutReacknowledgement` (cạnh `addsToolStatusWithoutReacknowledgement`,
  `notice.policy.ts:11-16`): bản hiện hành chưa có cờ, bản mới có cờ mà `requiresReacknowledgement=false` ⟹ lỗi có sẵn `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED`.
- Hệ quả vận hành (Q-9): phát hành bản có cờ ⟹ `clearAcknowledgements` (`notice.repo.ts:78-88`) ⟹ mọi máy `AWAITING_ACKNOWLEDGEMENT` tới khi người giữ xác nhận lại.

### 6.3. Workspace và session

- `workspaces.vendor_tenant_ref text null` (trim 1..256), unique một phần `(organization_id, vendor_id, vendor_tenant_ref) WHERE vendor_tenant_ref IS NOT NULL`;
  ghi qua `PATCH /workspaces/{id}` (người được sửa workspace như luật hiện có), trùng ⟹ 409 `WORKSPACE.TENANT_REF_TAKEN`; đọc ở `GET /workspaces`, `GET /workspaces/{id}`.
- `GET /device-session` thêm (strict schema `credential-session.dto.ts:9-24`):

```jsonc
"notice": { "versionNumber": 3, "includesAccountIdentity": true },          // null khi chưa phát hành
"accountTenants": [ { "tool": "CODEX", "tenantRef": "<workspace id ở hãng>" } ] // ≤ 20; [] khi state ≠ ACTIVE hoặc notice không có cờ
```

`accountTenants` = với mỗi công cụ trong allowlist hiện hành: `vendorTenantRef` khác null của mọi workspace có `vendorId` = vendor của ứng dụng công cụ đó.
Đọc qua `catalog/public` (tầng 4) từ `devices` qua extension point như `CollectorAllowlistHook` (`credential-session.service.ts:27,40`) — **chưa xác minh** tầng
`devices` ↔ `catalog` trong `scripts/arch/tiers.cjs`; nếu cấm thì hook do `usage` cài (cùng cách allowlist).

### 6.4. `POST /api/v1/ai-account-usage-batches` (`aiAccountUsageBatchCreate`, credential `AI_COLLECTOR`)

```jsonc
{
  "generatedAt": "2026-12-02T17:00:00+07:00",
  "accounts": [
    // 1..10
    {
      "tool": "CODEX",
      "accountClass": "COMPANY",
      "identifier": { "type": "EMAIL", "value": "an@company.example" }, // chuẩn hóa: trim + lowercase ở BE
      "vendorUserRef": "user-…", // tùy chọn, 1..256
      "tenantRef": "<workspace id>", // bắt buộc với COMPANY
      "identityProof": "ACCOUNT_READ_STABLE", // ACCOUNT_READ_STABLE | PER_EVENT_IDENTITY | HOOK_BEFORE_AFTER
      "days": [{ "date": "2026-12-01", "basis": "PROVIDER_REPORTED", "responses": 0, "totalTokens": 12345 }],
    }, // 1..14, date không lặp
    {
      "tool": "CODEX",
      "accountClass": "OTHER",
      "identityProof": "ACCOUNT_READ_STABLE",
      "days": [{ "date": "2026-12-01", "basis": "PROVIDER_REPORTED", "responses": 0, "totalTokens": 900 }],
    },
  ],
}
```

- `z.discriminatedUnion('accountClass')`: `OTHER` có `identifier`/`vendorUserRef`/`tenantRef` ⟹ 422 `VALIDATION_ERROR` cả lô (ADR-13 strict). Một `(tool, accountClass, identifier)` một lần/lô;
  `OTHER` tối đa một mục/công cụ (Tool gộp mọi tài khoản ngoài công ty). `basis`: `DEVICE_OBSERVED` (đếm tại máy) · `PROVIDER_REPORTED` (bucket của hãng cho cả tài khoản, K6).
- Thứ tự một transaction (như `AiUsageBatchService.process`, `ai-usage-batch.service.ts:59-123`): khóa ngữ cảnh máy `FOR SHARE` ⟹ cổng (`NOT_ACKNOWLEDGED`, `COLLECTION_STOPPED`,
  **`ACCOUNT_NOT_ACKNOWLEDGED`**) ⟹ từng ngày: `FUTURE_GENERATED_AT`, `OUTSIDE_WINDOW` (ngày phải nằm trong `[acceptFromAt, min(acceptUntilAt, generatedAt)]` theo ngày tổ chức),
  `NOT_IN_ALLOWLIST` (allowlist của ngày) ⟹ từng mục COMPANY: `TENANT_UNKNOWN` ⟹ upsert.
- Lưu `collector_account_days` (§9 M3); unique `(registration_id, tool, account_key, usage_date, basis)`; `generatedAt` mới thắng, cùng nội dung ⟹ `UNCHANGED`.
- 200 `{ results: [{ tool, accountClass, date, outcome: ACCEPTED|UNCHANGED|REJECTED, reasonCode: OUTSIDE_WINDOW|NOT_IN_ALLOWLIST|FUTURE_GENERATED_AT|TENANT_UNKNOWN|null }] }` (≤ 140).
  Bản ghi `TENANT_UNKNOWN` ⟹ mọi ngày của mục đó `REJECTED`, không ghi định danh vào `intake_rejections`. Có `ACCEPTED` ⟹ `recordAccepted`.
- Throttle chung 60/giờ/credential (A7); `IntakeEndpoint + AI_ACCOUNT_USAGE_BATCH`.

### 6.5. Bằng chứng MF-5

- Nguồn `COLLECTOR` của ứng dụng (`usage-evidence.service.ts` `collector`) cộng thêm ngày theo tài khoản: hàng COMPANY **khớp người** khi `normalized_identifier` =
  (a) `normalizedAccountIdentifier` của một quyền (kể cả đã kết thúc) của ứng dụng, (b) `workEmail` của nhân viên, (c) mapping đang hiệu lực `EMAIL` của ứng dụng — chỉ khớp chính
  xác, không luật bí danh. Không khớp ⟹ không bằng chứng (hiện ở màn thiết bị). `active` = `responses > 0` (DEVICE_OBSERVED) hoặc `totalTokens > 0` (PROVIDER_REPORTED).
- **Sửa lỗi T1:** ngày theo **máy** của `(registration, tool)` **từ ngày đầu tiên** registration đó có hàng theo tài khoản của công cụ đó **không** gán cho người giữ máy nữa
  (`collectorDays` thêm `NOT EXISTS … collector_account_days a WHERE a.registration_id = d.registration_id AND a.tool = <tool của ứng dụng> AND a.usage_date <= d.usage_date`).
  Tài khoản `OTHER` ⟹ không ai được cứu.
- Bao phủ collector (`collectorCoverage`) tính cả hai bảng. Nhãn `P-05` giữ (`usage-evidence-snapshot.policy.ts:37-40`).

### 6.6. Màn đọc

| Route                                                             | Vai                                               | Trả                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /devices/{id}/account-usage` (`deviceAccountUsageList`)      | `IT_ADMIN` cùng phạm vi `GET /devices/{id}/usage` | trang `{date, tool, experimental, accountClass, email \| null, matchedEmployee {id, code, fullName} \| null, basis, responses, totalTokens, active, generatedAt, registrationId}`; lọc `from/to` như `usageListQuerySchema` |
| `GET /me/devices/{id}/account-usage` (`myDeviceAccountUsageList`) | người giữ máy                                     | như trên, bỏ `registrationId`, `matchedEmployee`                                                                                                                                                                            |

Trưởng phòng, Finance: không route (giữ `QĐ-101i`). Email chỉ IT + chính người giữ.

---

## 7. Phần D' — Lỗi và mã mới (gom cho FE)

| Mã                                                                                  | HTTP                | Ở đâu                         |
| ----------------------------------------------------------------------------------- | ------------------- | ----------------------------- |
| `USAGE_SOURCE.TEMPLATE_INVALID` `ACTIVE_IN_WINDOW_SHAPE`                            | 422                 | POST/PATCH usage-sources      |
| `USAGE_SOURCE.IN_USE` `fields ['template' \| 'evidenceDirection']`                  | 409                 | PATCH usage-sources           |
| `USAGE_IMPORT.ROSTER_REQUIRED` / `ROSTER_NOT_ALLOWED` / `ROSTER_INVALID` (`reason`) | 422                 | POST usage-imports, confirm   |
| `USAGE_IMPORT.REPORT_INVALID` `CSV_ONLY_SOURCE`                                     | 422                 | POST usage-imports (JSON)     |
| `VENDOR_ACCOUNT_COUNT.*` (8 mã bản 2 §5.2.1)                                        | 404/403/409/422     | ô QĐ-116k                     |
| `VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE`                                             | 403                 | quyết hồ sơ `ACCOUNT_COUNT`   |
| `WORKSPACE.TENANT_REF_TAKEN`                                                        | 409                 | PATCH workspaces              |
| `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED`                                             | 403                 | POST ai-account-usage-batches |
| `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED` (có sẵn, thêm lý do cờ tài khoản)    | 409/422 như hiện có | POST notice versions          |

---

## 8. Phần E — Tool (chỉ phần gửi; `Tool-SEP` `feat/be-send-v2`)

### 8.1. T-1 — xác nhận đứng một lần

- File mới `ai_collector/standing_consent.py`; lưu `<state>/standing-consent.json` (ghi atomic như `be_credential._write_atomic`, quyền chỉ người dùng):
  `{ baseUrl, noticeVersionNumber, agents: { codex: [fp…], claude: [fp…], agy: [fp…] }, consentedAt }`, `fp` = `digest('consent', email, tenant/org)` **chỉ lưu cục bộ**.
- Mỗi lượt theo lịch: (1) đọc session; `state ≠ ACTIVE` ⟹ như hiện nay (exit 4/5); (2) kiểm tài khoản như hiện nay (`desktop_accounts.guarded_accounts_check`);
  (3) **chạy không hỏi** khi `session.notice.versionNumber == noticeVersionNumber` **và** mọi `fp` của tài khoản đã xác minh lượt này ∈ tập đã đồng ý;
  (4) ngược lại ⟹ mở hộp xác nhận hiện có (`RunGate`, `desktop_requests.py:17-69`) với **câu minh bạch** (§8.4), OK ⟹ ghi lại bản đồng ý mới.
- Menu khay: _Tạm dừng tự gửi_ (đã có `RunGate.paused`), _Thu hồi đồng ý tự gửi_ (xóa file ⟹ lượt sau hỏi lại). Yêu cầu dừng thu thập vẫn ở web (`FR-10.5`).
- Desktop: lần đầu đồng ý có ô _"Tự gửi hằng ngày lúc 17:00"_ ⟹ đăng ký Task Scheduler qua `scripts/install_schedule.ps1` hiện có (desktop hiện không tự tạo lịch — `WINDOWS-APP-VI.md`).
- Session cũ (BE không có `notice`) ⟹ coi `noticeVersionNumber = null`, giữ hành vi hỏi mỗi lượt (tương thích ngược).

### 8.2. T-2 — gửi bù tối đa 14 ngày

- `be_batch.MAX_DAYS = 14`; `window_of(now, accept_from, accept_until, zone, last_success=None)`:
  `since = max(acceptFromAt, nửa đêm địa phương của ngày last_success, nửa đêm 13 ngày trước)`; không có `last_success` ⟹ `max(acceptFromAt, nửa đêm 13 ngày trước)`.
- `be_credential.write_upload_state` thêm `lastSuccessAt` = `generatedAt` của lượt mà `POST /ai-usage-batches` trả 200 (có ít nhất một `ACCEPTED`/`UNCHANGED`); lượt lỗi không đổi.
- 413 vẫn chia đôi (`be_uploader.py:215-227`). `be_uploader.py:284` (`[-MAX_DAYS:]`) theo hằng mới.

### 8.3. T-3 — gửi usage theo tài khoản

- File mới `ai_collector/be_account_batch.py` (thuần, không I/O): `build_accounts(codex_snapshots, claude_summary, keys, tenants, window, zone) -> list`.
  - Codex: mỗi snapshot hợp lệ có `daily` trong cửa sổ ⟹ một mục; `workspace_ref ∈ tenants['CODEX']` ⟹ `COMPANY` (email, `user_ref` nếu có, `tenantRef`), ngược lại `OTHER`
    (gộp mọi tài khoản OTHER, cộng token); `basis PROVIDER_REPORTED`, `responses 0`, `identityProof ACCOUNT_READ_STABLE`. Cần Q-5 (snapshot lưu `workspace_ref`, `user_ref`).
  - Claude: tổng theo `(account_key, ngày địa phương)` từ ledger (`claude_usage.report_snapshot`); `organization_id ∈ tenants['CLAUDE_CODE']` ⟹ COMPANY; `basis DEVICE_OBSERVED`,
    `responses` = số request, `totalTokens` = tổng 4 bộ đếm; `identityProof PER_EVENT_IDENTITY`.
  - Chỉ công cụ có trong allowlist session; ≤ 10 mục, ≤ 14 ngày/mục (cửa sổ T-2).
- `be_uploader.upload`: sau lô thiết bị, khi `session.notice.includesAccountIdentity` ⟹ `POST /ai-account-usage-batches`; 403 `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED` hoặc 404
  (BE cũ) ⟹ bỏ qua, ghi `accountUsage: "skipped"` vào tóm tắt, **không** đổi exit code; các lỗi khác như `failure_of`.
- `--dry-run` in cả body tài khoản (đã che email: chỉ in `***@domain`).

### 8.4. Minh bạch (QĐ-62q)

Hộp xác nhận/tray hiện câu cố định (tiếng Việt), chọn theo lý do hỏi lại:

- _Phiên bản thông báo mới_: "Công ty đã phát hành thông báo theo dõi phiên bản {n}. Từ phiên bản này công cụ gửi thêm **email tài khoản AI thuộc workspace công ty** và
  số dùng theo ngày; tài khoản ngoài công ty chỉ gửi _có dùng_ theo ngày, không danh tính. Hãy xác nhận thông báo trong mục Thiết bị của tôi trên web rồi bấm Đồng ý."
- _Tài khoản mới_: "Phát hiện tài khoản {agent} mới trên máy ({email che}). Đồng ý để tiếp tục tự gửi?"

### 8.5. Tài liệu Tool

`USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `README.md`, `QUICKSTART-TEST.md`: tự gửi sau một lần đồng ý; gửi bù 14 ngày; theo tài khoản; agy gửi được khi có trong allowlist (L7).

---

## 9. Migration (thứ tự, qua `/create-migration`, không `GRANT`, không down)

| #   | Tên                                              | Nội dung                                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | `20261220000000_tool_vendor_enum_values`         | chỉ `ALTER TYPE … ADD VALUE`: `UsageActivityBasis.ACTIVE_IN_WINDOW`, `VendorAccountDiscrepancySource.ACCOUNT_COUNT`, `IntakeEndpoint.AI_ACCOUNT_USAGE_BATCH`, `IntakeRejectionReason.ACCOUNT_NOT_ACKNOWLEDGED`, `IntakeRejectionReason.TENANT_UNKNOWN` (tiền lệ `20261215000000_w5a_ai_feature_enum_values`, M-5) |
| M2  | `20261220000100_tool_vendor_window_roster_count` | `usage_activity_days.window_from` + CHECK; `usage_imports.roster_import_id uuid null` (FK cùng bảng `ON DELETE RESTRICT`); enum `VendorAccountCountBasis`; bảng `subscription_line_vendor_account_counts` + CHECK (`count 0..1000000`, `note ≤ 500`, cặp `basis/import_id`) + index + 2 trigger chỉ ghi thêm      |
| M3  | `20261220000200_tool_vendor_account_usage`       | `workspaces.vendor_tenant_ref` + unique một phần; `monitoring_notice_versions.includes_account_identity bool not null default false`; enum `CollectorAccountClass {COMPANY, OTHER}`, `CollectorIdentityProof`, `CollectorAccountUsageBasis`; bảng `collector_account_days`                                        |

`collector_account_days`: `id uuid(7)`, `organization_id`, `device_id`, `registration_id`, `credential_id`, `tool AiToolKey`, `application_id`, `account_class`, `account_key text`
(= email chuẩn hóa với COMPANY, = `'OTHER'` với OTHER), `identifier_type UsageIdentifierType null`, `normalized_identifier text null`, `vendor_user_ref text null`, `tenant_ref text null`,
`workspace_id uuid null`, `identity_proof`, `basis`, `usage_date date`, `responses int`, `total_tokens bigint`, `generated_at timestamptz(3)`, `content_hash text`, `received_at`;
unique `(registration_id, tool, account_key, usage_date, basis)`; index `(device_id, usage_date)`, `(application_id, normalized_identifier, usage_date)`;
CHECK `(account_class = 'OTHER') = (normalized_identifier IS NULL AND tenant_ref IS NULL AND vendor_user_ref IS NULL AND workspace_id IS NULL AND account_key = 'OTHER')`;
CHECK `account_class <> 'COMPANY' OR (identifier_type = 'EMAIL' AND normalized_identifier = account_key AND tenant_ref IS NOT NULL AND workspace_id IS NOT NULL)`;
CHECK `responses BETWEEN 0 AND 1000000`, `total_tokens >= 0`. DML đầy đủ cho vai runtime (upsert như `ai_usage_days`) ⟹ **không** vào `RUNTIME_TABLE_EXCEPTIONS`.
Lưu giữ: theo cùng chính sách `ai_usage_days` (gói này không thêm job xóa — **chưa xác minh** có job cho `ai_usage_days`).

---

## 10. OpenAPI đổi và mô tả API cho FE

### 10.1. `openapi.json` (kiểm bằng `pnpm openapi:export && git diff --stat openapi.json`)

| Operation                                                                         | Đổi                                                                                  |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `usageSourceCreate/Update/Get/List`, `contractUsageSourceList`                    | `template.columns.activityAmount`, `template.activityThreshold`, `rowMeaning` (view) |
| `usageImportUpload`                                                               | form field `rosterImportId`; view `rosterImportId`                                   |
| `employeeUsageSoftwareList/Get`                                                   | `lastActiveWindow`, `vendorSources[].rowMeaning`, `activeWindows`                    |
| `subscriptionLineVendorAccountCountRecord` (PUT), `…Get` (GET)                    | **mới**                                                                              |
| `vendorAccountDiscrepancyList`                                                    | enum `source + ACCOUNT_COUNT`                                                        |
| `workspaceUpdate/Get/List`                                                        | `vendorTenantRef`                                                                    |
| `monitoringNoticeVersionCreate`, notice views                                     | `includesAccountIdentity`                                                            |
| `deviceSessionGet`                                                                | `notice`, `accountTenants`                                                           |
| `aiAccountUsageBatchCreate`, `deviceAccountUsageList`, `myDeviceAccountUsageList` | **mới**                                                                              |
| `aiUsageBatchCreate`                                                              | chỉ description (lô ≤ 14, gửi bù)                                                    |

Không đổi schema: `POST /device-enrollments`, `POST /device-session/rotations`, `POST /ai-usage-batches` (body), `POST /ai-tool-status-snapshots`.

### 10.2. Tài liệu FE (`Docs/Figma UI-UX/API-Integration/`, coordinator commit Docs `main`)

- `reference/usage-ghost-seats.md`: `rowMeaning`, `activityAmount/Threshold`, ghép roster (chọn import Members cùng ngày cuối khi nguồn là Leaderboard P&N), `activeWindows`,
  `lastActiveWindow` (_"`lastActiveWindow` ≠ null ⟹ hiện 'có dùng trong dd/mm–dd/mm', không hiện ngày"_), khóa `IN_USE`, `ACCOUNT_COUNT`.
- `reference/catalog-plans-subscriptions.md`: hai route ô QĐ-116k (_"nút 'Dùng số gợi ý' chỉ khi `suggestion.scope === 'LINE'`"_); `vendorTenantRef` trên workspace
  (_"mã workspace ở hãng — ChatGPT: workspace ID; Claude: organization ID"_).
- `reference/devices-and-ai-usage.md` + `flows/ai-collector-device.md`: thông báo có cờ `includesAccountIdentity` (bật ⟹ mọi máy xác nhận lại); tab _Theo tài khoản_ của máy (IT, người giữ);
  lô ≤ 14 ngày; bỏ "lô tuần".
- `enums.md`, `catalog/errors.md` (§7), `flows/reconciliation.md` (ô QĐ-116k → hồ sơ), `examples/mf5-usage-demo/` (hai body nguồn ChatGPT §11.5), `changes/2026-12-xx-tool-vendor.md`,
  `changes/CHANGELOG.md`, `coverage-manifest.json`; ghi revision BE + sha256 `openapi.json`.

---

## 11. Phần F — Seed MF-5 giàu dữ liệu (lane SEED)

### 11.1. Thao tác vận hành chỉ cho seed (cùng loại D-44, qua module sở hữu, không SQL trong seed)

| Thao tác (facade)                                                               | Module sở hữu (file)                                                                 | Làm gì                                                                                                                                                                  | Audit (`actorKind OPERATOR`)                       |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `LocalDemoAllowlistApi.publishFirstAsOf(org, entries, publishedAt, by, reason)` | `usage/public/local-demo-allowlist.api.ts` + `usage-local-seed-facade.module.ts`     | chỉ khi **chưa có** phiên bản nào: chèn phiên bản 1 với `published_at` quá khứ (A3, A4), cùng kiểm `judgeApplication`; đã có cùng danh sách ⟹ không làm gì; khác ⟹ lỗi  | `DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF`           |
| `LocalDemoCollectorApi.backdateCollectionStart(registrationId, from)`           | `devices/public/local-demo-collector.api.ts` + `devices-local-seed-facade.module.ts` | `UPDATE device_registrations SET acknowledged_from = from` **chỉ khi** đang `ACTIVE` và `acknowledged_from > from`; bản ghi `device_acknowledgements` giữ giờ thật (A4) | `DEMO_DATASET.COLLECTION_BACKDATED` (before/after) |
| `LocalDemoCollectorApi.setLastAccepted(credentialId, at)`                       | như trên                                                                             | đặt `device_credentials.last_accepted_at = at` (ca STALE, A6); chỉ khi `at <= now`                                                                                      | `DEMO_DATASET.LAST_ACCEPTED_SET`                   |

- Gọi qua `DemoAccountsApi` (`installation/public/demo-accounts.api.ts`, mẫu `lockBudgetCycle` dòng 53-73) + `DemoAccountsPort` (`demo-run.types.ts:30-38`) + `seed-run.ts:250`.
- Facade module chỉ nạp ở đồ thị lệnh seed (như `BudgetsLocalSeedFacadeModule`); 3 hành động audit vào catalog audit; ghi `docs/rules/operational-commands.md` (khối D-44, dòng 52-54),
  `installation/README.md`, `devices/README.md`, `usage/README.md`. Gate `module-graph`/`operational-commands` phải xanh.

### 11.2. Fixture đổi

| File                                   | Đổi                                                                                                                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixture/shared-demo-v5/catalog.ts`    | thêm ứng dụng `antigravity` "Google Antigravity" (Google, _Trợ lý AI_) + gói K1 `antigravity-ai-pro` không thuê bao (Q-4); P12 `monthly('chatgpt', …, 2)` ⟹ dư **1** (mua 4) (Q-2) |
| `fixture/shared-demo-v5/seats.ts:34`   | `seat('chatgpt', ['NV-ITA1', 'NV-ENGH', 'NV-ENG3'])` (lùi 130 ngày như mọi ghế nền)                                                                                                |
| `fixture/shared-demo-v5/devices.ts`    | SV-LT-001/002 thêm `handedOverDaysAgo: 60`, `history`; thêm `old(6..9)` (§11.3); `monitoringNotice.includesAccountIdentity: true`                                                  |
| `fixture/demo-device-fixture.types.ts` | `tools`/`unlistedTools` nhận `'ANTIGRAVITY_CLI'`; `handedOverDaysAgo?`; `history?: { profile per tool, account?, stale?, status? }`                                                |
| `fixture/shared-demo-v5/usage.ts`      | nguồn ChatGPT: Members (4 import) + Leaderboard P&N (4 import, ghép roster) (§11.5); hằng `CHATGPT_TENANT_REF`                                                                     |
| `fixture/demo-fixture.types.ts`        | `DemoUsageSource.imports?: {fromDaysAgo, toDaysAgo, rows}[]` (nhiều import/nguồn), `rosterOf?`; `DemoWorkspace.vendorTenantRef?`                                                   |
| `steps/devices.steps.ts`               | `COLLECTOR_TOOLS` + `{ tool: 'ANTIGRAVITY_CLI', application: 'antigravity' }`; bước allowlist gọi `publishFirstAsOf(D0−31 07:00)`; initial record gửi `handedOverOn`               |
| `steps/collector.steps.ts`             | viết lại thành lịch sử (§11.4)                                                                                                                                                     |
| `steps/vendor-files.ts`                | profile `CHATGPT_LEADERBOARD` (header thật), Members nhận `role` theo người                                                                                                        |
| `steps/usage.steps.ts`                 | nhiều import/nguồn (khóa idempotency theo import), truyền `rosterImportId`; bước mới `usage.vendor-account-count`; `definitionStrictness` theo spec nguồn (Leaderboard `LOOSE`)    |
| `steps/catalog*.steps.ts`              | `PATCH /workspaces/{id}` ghi `vendorTenantRef` cho workspace ChatGPT                                                                                                               |

### 11.3. Máy, người, công cụ (ngày tương đối D0 = `ctx.today`, giờ `Asia/Ho_Chi_Minh`)

Xác nhận (API) rồi lùi `acknowledged_from` về **D0−31 08:00**; allowlist v1 `CODEX→chatgpt`, `ANTIGRAVITY_CLI→antigravity` công bố **D0−31 07:00**; giao máy (`handedOverOn`) **D0−60**.
"Ngày làm việc" = T2–T6 theo `seed-calendar.ts` (không phụ thuộc ngày chạy là cuối tuần).

| Máy (holder)         | Công cụ · kiểu dùng                                                                               | Tài khoản (T-3)                          | Trạng thái gửi                                             | Bản chụp trạng thái (lượt cuối)                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| SV-LT-001 (ENG1)     | CODEX **dùng đều** (ngày làm việc `responses 20..80`, cuối tuần 0) · agy **ít dùng** (chỉ thứ Ba) | Codex COMPANY ENG1 (token ngày làm việc) | đều đến D0                                                 | CODEX `PRIMARY 35/SECONDARY 20`; agy `FIVE_HOUR 10/DAILY 5/WEEKLY 3`                            |
| SV-LT-002 (ENG2)     | CODEX dùng đều · CLAUDE_CODE **ngoài allowlist** (dùng đều)                                       | Codex **OTHER** (Plus cá nhân)           | đều đến D0                                                 | CODEX `PRIMARY 50/SECONDARY 30`                                                                 |
| SV-LT-006 (ITA1) mới | CODEX dùng đều · agy dùng đều                                                                     | Codex COMPANY ITA1                       | đều đến D0                                                 | CODEX `PRIMARY 96` (**gần hết hạn mức**); agy `WEEKLY 60`                                       |
| SV-LT-007 (ENGH) mới | CODEX **không dùng** (mọi ngày `responses 0`, `COVERED`)                                          | Codex COMPANY ENGH, mọi ngày token 0     | đều đến D0                                                 | CODEX `PRIMARY 0/SECONDARY 0`, `LOGGED_IN`                                                      |
| SV-LT-008 (DESH) mới | agy ít dùng (thứ Ba)                                                                              | —                                        | **STALE**: chỉ tới D0−17, `last_accepted_at = D0−16 08:00` | agy (quan sát D0−16) `DAILY 20`                                                                 |
| SV-LT-009 (FIN1) mới | agy dùng đều · CODEX `NOT_OBSERVABLE` (đăng xuất)                                                 | —                                        | đều đến D0                                                 | agy `DAILY 100` (**hết hạn mức**); CODEX auth `LOGGED_OUT`, quota `NOT_SUPPORTED`, không cửa sổ |

Máy cũ khác giữ nguyên: SV-LT-003 (chờ xác nhận), SV-LT-004 (yêu cầu dừng `OPEN`), SV-LT-005 (`RETIRED`), SV-NEW-0001…0004.

### 11.4. Lượt gửi (đúng wire Tool `7a436aa`: lô thiết bị ≤ 7 ngày)

Mỗi máy 5 lượt, `generatedAt` quá khứ (A6 hợp lệ: chỉ chặn tương lai): L1 `[D0−30..D0−24]` @ D0−23 08:00 · L2 `[D0−23..D0−17]` @ D0−16 08:00 · L3 `[D0−16..D0−10]` @ D0−9 08:00 ·
L4 `[D0−9..D0−3]` @ D0−2 08:00 · L5 `[D0−2..D0]` @ **now** (D0 `PARTIAL`, ngày trước `COVERED`). Mỗi lượt: `GET /device-session` → `POST /ai-usage-batches` →
`POST /ai-account-usage-batches` (máy có tài khoản) → `POST /ai-tool-status-snapshots` (`observedAt = generatedAt`, chỉ công cụ trong allowlist — như `be_status.build_snapshots`).
Máy STALE: chỉ L1, L2 rồi `setLastAccepted(D0−16 08:00)`. ≤ 20 request/credential (< 60/giờ, A7).

**Idempotent / `--continue`:** máy `present` khi `GET /devices/{id}/usage` có ≥ số ngày kỳ vọng mỗi công cụ (31; STALE 14) **và** (nếu có) `account-usage` ≥ 31 ngày — **không** so ngày tuyệt đối
(chạy lại D0+1 vẫn `present`, như comment `collector.steps.ts:91-94`). Thiếu ⟹ tạo mã mới, enroll (credential mới), gửi lại cả 5 lượt (upsert: ngày đã có ⟹ `UNCHANGED`);
`backdateCollectionStart` chỉ dời sớm hơn, `publishFirstAsOf` chỉ khi chưa có phiên bản ⟹ lặp an toàn.

**Bất biến thứ tự (A10):** không kết quả G nào ở §11.6 phụ thuộc collector: ITA1 đã `ACTIVE` từ Leaderboard; ENGH collector toàn 0; ENG1 không có ghế ChatGPT; agy không ghế.
⟹ lượt luật đầu (trước collector) và lượt luật tuần sau cho **cùng nhóm G và cùng mức (tier)**; riêng độ tin cậy/nhãn `P-05` có thể đổi ở lượt sau vì
collector góp ngày (`confidence.policy.ts:41`) — AC-S3 chỉ đo nhóm/mức, không đo độ tin cậy.

### 11.5. ChatGPT Business (header thật, danh tính v5)

Hai nguồn `[THẬT] ChatGPT Business — Members` (`MEMBER_LIST`, `email`) và `[THẬT] ChatGPT Business — User leaderboard`
(`columns {identifier: 'Email', activityAmount: 'Tokens'}`, `activityThreshold 0`, **P&N**, `LOOSE`, định nghĩa: _"Tokens > 0 trong khoảng ngày đã chọn khi xuất (Analytics › Leaderboards
› User leaderboard); chưa xác minh Tokens gồm cả Chat hay chỉ Codex (U15)"_). File: `active-members.csv` (`name,email,role,seat_type`), `leaderboard-users_workspace-saoviet_<from>-to-<to>.csv`
(`Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code`; `User ID` giả `user-DEMO…`, không theo định dạng người thật).

4 cửa sổ (IT xuất khoảng tùy chọn), mỗi cửa sổ: nhập Members (`coverageFrom = coverageTo = to`) rồi Leaderboard (`rosterImportId` = Members đó):
W1 `[D0−120, D0−76]` · W2 `[D0−75, D0−46]` · W3 `[D0−45, D0−16]` · W4 `[D0−15, D0−1]`.

| Người (ghế ChatGPT)          | Members (mỗi cửa sổ)           | Tokens W1 / W2 / W3 / W4          | Kỳ vọng                                                                                              |
| ---------------------------- | ------------------------------ | --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ITA1 (Team, nền)             | có, `account-owner`            | >0 / >0 / >0 / >0                 | `ACTIVE`                                                                                             |
| ENGH (Team, nền)             | có                             | >0 / **0** (dòng 0) / vắng / vắng | ngày cuối D0−76 ⟹ 75 ngày ⟹ **G4 `REVIEW`** (ENGH tự quyết — `QĐ-104h`), không câu "logged in after" |
| ENG3 (Team, nền)             | **không** (chưa vào workspace) | vắng cả 4                         | **G3 `ACTION`** (`NEVER_ACTIVE`), hàng của ENGH                                                      |
| ENG1 (không ghế ChatGPT)     | có                             | vắng / vắng / >0 / >0             | finding `NO_ASSIGNMENT` (first D0−45, last D0−1) ⟹ hồ sơ `SBF-08`                                    |
| ITA2 (không ghế)             | có                             | 0 / 0 / 0 / 0                     | không gì                                                                                             |
| ENG4 (Plus K1, nghỉ hôm nay) | không                          | vắng                              | **G2** như hiện có (`RECLAIM_DECIDED`)                                                               |

Không có định danh lạ trong file ChatGPT (A9: một identifier chưa khớp sẽ chặn G3 của ENG3). Ô QĐ-116k: P12 giữ 3 vs Members 4 ⟹ seed
(`usage.vendor-account-count`, IT ITA1) `GET` ⟹ `suggestion.scope = 'LINE'`, `count 4` ⟹ `PUT basis MEMBER_IMPORT` ⟹ hồ sơ `ACCOUNT_COUNT` mở. G1: P12 mua 4, giữ 3 ⟹ 1 ghế dư.

### 11.6. Kết quả kỳ vọng sau seed (đo trên DB Docker tạm, ghi vào README v5 §8)

| Nhóm                 | Trước gói (README v5 §8)                                          | Sau gói                                                                                                                                |
| -------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| G1                   | ×10 (mức ứng dụng)                                                | ×10 (ChatGPT vẫn còn ghế dư); agy không thuê bao ⟹ không G1                                                                            |
| G2                   | ×3                                                                | ×3                                                                                                                                     |
| G3                   | ×2 (ITA2·M365, ENG5·Jira)                                         | **×3** (+ ENG3·ChatGPT)                                                                                                                |
| G4                   | ×3 (DESH·M365, FIN1·Jira miễn trừ, FINH·Figma thu hồi)            | **×4** (+ ENGH·ChatGPT `REVIEW`)                                                                                                       |
| Ghế ChatGPT Team     | ITA1 `INSUFFICIENT_EVIDENCE`                                      | ITA1 `ACTIVE`, ENGH `INACTIVE`, ENG3 `INACTIVE` (G3) — cổng nguồn `USABLE`                                                             |
| Review vendor        | `COLLECTOR_UNLISTED` 1, `NO_ASSIGNMENT` 1, `UNMATCHED_IDENTITY` 1 | `COLLECTOR_UNLISTED` 1 (Claude Code, SV-LT-002), `NO_ASSIGNMENT` **2** (+ ENG1·ChatGPT), `UNMATCHED_IDENTITY` 1, **`ACCOUNT_COUNT` 1** |
| Collector            | 2 máy, chỉ D0                                                     | 6 máy, 31 ngày (STALE 14 ngày, `lastAcceptedAt` D0−16); account-usage: SV-LT-001/006/007 COMPANY, SV-LT-002 OTHER                      |
| Ca "không dựng được" | collector STALE (README §11)                                      | **bỏ khỏi §11** (đã dựng qua facade)                                                                                                   |

---

## 12. Lệnh, cấu trúc, test, vận hành

### 12.1. Lệnh

```bash
# BE (repo BE, nhánh feat/tool-vendor)
pnpm install --frozen-lockfile && pnpm prisma:validate && pnpm prisma:generate
pnpm typecheck && pnpm exec eslint <file đổi> && pnpm arch:check && pnpm rules:check && pnpm test:gates
pnpm jest <spec đơn vị>                                  # testRegex src/.*\.spec\.ts$
gh workflow run ci.yml --ref feat/tool-vendor            # integration/http CHỈ trên CI GitHub (be-quick-check mục 7)
pnpm openapi:export && git --no-pager diff --stat openapi.json
# Tool (repo Tool-SEP, nhánh feat/be-send-v2)
python -m unittest tests.test_be_batch tests.test_be_uploader tests.test_be_account_batch tests.test_standing_consent -v
python -m unittest discover -s tests -v                  # toàn bộ trước khi xin Phú review
# Seed (vòng thật, DB Docker tạm, project/cổng riêng — HANDOFF 02/12 dòng 62)
docker compose -p tv-seed -f docker-compose.yml up -d postgres   # cổng riêng qua .env.seed.local
pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <tên db tạm>
pnpm seed:local -- --fixture shared-demo-v5 --continue           # exit 2 = không còn gì để ghi
```

Integration local (`--config ./test/config/jest.integration.cjs`) chỉ khi Owner cho phép (memory `feedback_no_test_runs_without_asking`). Vòng seed thật lane SEED **được giao** trong prompt Owner.

### 12.2. Cấu trúc BE

```text
src/modules/usage/vendor-source/            rowMeaning, activityAmount, khóa IN_USE (template, evidenceDirection)
src/modules/usage/vendor-import/            parse ACTIVE_IN_WINDOW, rosterImportId (dto, service, preview, confirmation), supersede, NO_ASSIGNMENT
src/modules/usage/usage-evidence/           canConcludeAbsence mở rộng; MEMBER_LIST AUTH_ONLY ≠ lastAuthOnlyDate; ngày theo tài khoản; loại ngày máy
src/modules/usage/usage-overview/           bỏ ngày cửa sổ ở màn ngày; lastActiveWindow, activeWindows
src/modules/usage/vendor-account-count/     MỚI (ô QĐ-116k)
src/modules/usage/vendor-account-review*/   nguồn ACCOUNT_COUNT
src/modules/usage/ai-account-usage/         MỚI: controller, dto, service, policy, repo (endpoint + 2 màn đọc)
src/modules/usage/intake-gate/              AI_ACCOUNT_USAGE_BATCH, ACCOUNT_NOT_ACKNOWLEDGED
src/modules/devices/notice/                 includesAccountIdentity + luật xác nhận lại
src/modules/devices/credential/session/     notice, accountTenants
src/modules/catalog/workspace/              vendorTenantRef
src/modules/optimization/usage-rules/       (Q-7) chặn K1 với nguồn ACTIVE_IN_WINDOW
src/modules/{usage,devices}/public/local-demo-*.api.ts, installation/public/demo-accounts.api.ts   (lane SEED)
prisma/models/{usage,devices,catalog}.prisma; prisma/migrations/2026122000…
test/integration/usage/*.integration-spec.ts; spec đơn vị cạnh file; src/cli/seed/**
```

### 12.3. Chiến lược test

- Mỗi luật mới: spec **assert `error.code`** (memory `feedback_code_prompt_guard_rules`). Unit cạnh file (policy thuần); integration trên CI.
- BE: template/rowMeaning/khóa; parse; ghép roster R1–R4; evidence (P&N cửa sổ, MEMBER_LIST không là đăng nhập, ngày tài khoản khớp người, loại ngày máy); ô QĐ-116k (bản 2);
  account batch (cổng, TENANT_UNKNOWN không lưu định danh, OTHER strict, upsert UNCHANGED); session tenants; notice cờ; spec khóa wire.
- G-luật end-to-end (integration `ghost-seat-*`): Leaderboard P&N + roster ⟹ G3 cho người ngoài roster, G4 cho người hết dùng; **không** G3 khi chưa ghép roster (P-O).
- Tool: unit thuần (`window_of` với `last_success`, `build_accounts` phân loại tenant/gộp OTHER/che email, `standing_consent` quyết định hỏi/không hỏi), fake BE (`tests/be_fake.py`) cho 403/404 bỏ qua.
- Seed: spec fixture (header file, ngày tương đối, mỗi máy số ngày/công cụ, bảng §11.5), spec step plan/apply/present; **vòng thật** 2 lần.
- Test cũ chạm: chỉ sửa khi luật mới đổi kỳ vọng, ghi `FIX-TEST-tool-vendor.md` (memory `feedback_logic_now_tests_later`).

### 12.4. Vận hành (runbook, viết trong gói)

`RUNBOOK-tool-local.md`: BE local + seed v5 ⟹ Tool mới `be-enroll` ⟹ một lần đồng ý ⟹ lịch ⟹ `be-upload` gửi bù ⟹ `account-usage` có hàng COMPANY ⟹ tắt máy 3 ngày giả lập
(sửa `lastSuccessAt`) ⟹ lượt sau gửi bù đủ ⟹ phát hành thông báo mới ⟹ Tool hỏi lại. Trên VPS (Owner): phát hành thông báo có `includesAccountIdentity` (Q-9); ghi `vendorTenantRef`
của workspace thật sau khi so K3 (workspace ID Codex = console).

---

## 13. Ranh giới

- **Luôn:** contract BE trước Tool; failing test trước (trừ spec khóa wire); không chép email/tên thật từ `D:/FPT/FALL2026/.playwright-mcp/*.csv`; migration qua `/create-migration`;
  giữ `QĐ-101i`; facade seed chỉ trong đồ thị seed; push nhánh lane của mình được, **không** push `dev`/`main`.
- **Hỏi trước:** mọi câu `OPEN-QUESTIONS.md`; đổi ghế nền/mua thêm ngoài §11.2; chạy integration local; đổi logic bắt usage của Tool (ngoài Q-5).
- **Không bao giờ:** đổi schema 4 route thiết bị cũ theo hướng Tool `7a436aa` bị từ chối; để nguồn `ACTIVE_IN_WINDOW` P-O kết luận vắng; lưu định danh tài khoản ngoài tenant công ty;
  tự đóng hồ sơ `SBF-08`; SQL nghiệp vụ trong seed; xóa test chưa được duyệt.

---

## 14. Tiêu chí hoàn thành (đo được)

**BE**

- AC-B1 Spec khóa wire xanh trên CI: lô 7 và 14 ngày kiểu Tool ⟹ 200, `results.length` = số ngày, outcome ∈ {ACCEPTED, UNCHANGED}; agy `FIVE_HOUR/DAILY/WEEKLY` ⟹ `ACCEPTED`; 401/403/404/429 đúng chữ Tool ánh xạ.
- AC-B2 Import Leaderboard: dòng `Tokens>0` ⟹ đúng 1 `usage_activity_days` `basis ACTIVE_IN_WINDOW`, `window_from = from`, `activity_date = to`; `Tokens=0`/rỗng ⟹ 0 dòng, 0 `AUTH_ONLY`; `Tokens='1,840,000'` ⟹ lỗi dòng `AMOUNT_INVALID`.
- AC-B3 Nguồn Leaderboard P&N: import không `rosterImportId` ⟹ 422 `USAGE_IMPORT.ROSTER_REQUIRED`; roster khác ngày cuối ⟹ 422 `ROSTER_INVALID` `reason DATE_MISMATCH`; roster của nguồn không phải `MEMBER_LIST` ⟹ `NOT_A_ROSTER`; nguồn P-O có `rosterImportId` ⟹ `ROSTER_NOT_ALLOWED`.
- AC-B4 Evidence: nguồn Leaderboard P&N đã ghép ⟹ `canConcludeAbsence true`, `detectableGroups` 4 nhóm; P-O ⟹ false, `[]`. Integration luật: người ngoài roster + vắng ⟹ G3; người hết dùng 75 ngày ⟹ G4 `REVIEW`; cùng dữ liệu với nguồn P-O ⟹ `INSUFFICIENT_EVIDENCE`.
- AC-B5 MEMBER_LIST `AUTH_ONLY` sau ngày hoạt động cuối ⟹ khuyến nghị **không** có câu `Contradicting signal: the person logged in after…`; ngày `AUTH_ONLY` từ nguồn sự kiện (Figma `Signed in`) vẫn sinh câu đó.
- AC-B6 PATCH đổi `rowMeaning` khi có import `COMPLETED` ⟹ 409 `USAGE_SOURCE.IN_USE` `fields ['template']`; đổi `evidenceDirection` của nguồn `ACTIVE_IN_WINDOW` đã có import ⟹ 409 `fields ['evidenceDirection']`.
- AC-B7 Màn theo ngày: `GET /employees/{id}/usage-software/{appId}` `activeDates` không chứa `window.to`, có `activeWindows`; `GET /usage-overview` `activeDays`/`coveredDays` nguồn Leaderboard = 0; `evidenceFor` vẫn có `window.to` trong `activeDates`.
- AC-B8 Ô QĐ-116k: đủ ca bản 2 Task 8–10 (PUT lệch ⟹ 201 + 1 hồ sơ mở; ghi lại vẫn 1; 00:00–06:59 giờ VN không 500; IT khác 403 `NOT_RESPONSIBLE`; `scope APPLICATION` + `MEMBER_IMPORT` ⟹ 422 `SUGGESTION_NOT_FOR_LINE`; UPDATE/DELETE/TRUNCATE bị chặn); gợi ý lấy Members `coverageTo` lớn nhất.
- AC-B9 Notice: bản hiện hành chưa có cờ, bản mới `includesAccountIdentity=true` + `requiresReacknowledgement=false` ⟹ lỗi `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED`; có cờ ⟹ session `notice.includesAccountIdentity=true`.
- AC-B10 Session: workspace có `vendorTenantRef` + allowlist `CODEX→chatgpt` ⟹ `accountTenants` chứa `{CODEX, ref}`; notice không cờ ⟹ `[]`; Tool `7a436aa` (fake theo `be_uploader.py`) vẫn đọc session thành công.
- AC-B11 Account batch: notice không cờ ⟹ 403 `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED` + 1 dòng `intake_rejections` `ACCOUNT_NOT_ACKNOWLEDGED`; COMPANY `tenantRef` lạ ⟹ mọi ngày `REJECTED TENANT_UNKNOWN`, **0** hàng có email trong `collector_account_days`; OTHER có `identifier` ⟹ 422 `VALIDATION_ERROR`; gửi lại y nguyên ⟹ mọi ngày `UNCHANGED`; ngày trước `acceptFromAt` ⟹ `OUTSIDE_WINDOW`.
- AC-B12 Evidence tài khoản: hàng COMPANY khớp `workEmail` có token ngày X ⟹ người đó `activeDates` chứa X; ngày theo **máy** cùng registration/công cụ từ ngày đầu tài khoản **không** còn gán người giữ; OTHER ⟹ không ai.
- AC-B13 `GET /devices/{id}/account-usage`: IT ngoài phạm vi phòng ⟹ 403 như `/usage`; trưởng phòng ⟹ 403; người giữ `GET /me/…` thấy email của mình, không `matchedEmployee`.
- AC-B14 `pnpm typecheck`, lint file đổi, `arch:check`, `rules:check`, `test:gates`, unit đổi xanh; **CI GitHub full xanh** (memory `feedback_full_ci_before_done`); `openapi.json` chỉ đổi như §10.1 (4 route thiết bị cũ không đổi body).

**Tool**

- AC-T1 `standing_consent`: cùng phiên bản thông báo + cùng tập `fp` ⟹ `needs_prompt = False`; phiên bản đổi hoặc `fp` mới ⟹ `True` kèm lý do `NOTICE_CHANGED`/`NEW_ACCOUNT`; session không `notice` ⟹ `True` (tương thích).
- AC-T2 `window_of`: `last_success` 10 ngày trước ⟹ 11 ngày được dựng; 20 ngày trước ⟹ 14; `acceptFromAt` muộn hơn ⟹ kẹp theo nó; lượt lỗi không đổi `lastSuccessAt`.
- AC-T3 `build_accounts`: snapshot Codex `workspace_ref ∈ tenants` ⟹ COMPANY có email; ngoài ⟹ OTHER **không** chuỗi email trong body (assert bằng tìm `@`); hai tài khoản ngoài ⟹ một mục OTHER cộng token; công cụ ngoài allowlist ⟹ không mục.
- AC-T4 `upload`: BE trả 403 `DEVICE.ACCOUNT_USAGE_NOT_ACKNOWLEDGED` hoặc 404 cho route tài khoản ⟹ exit 0, tóm tắt `accountUsage: "skipped"`; lô thiết bị vẫn gửi.
- AC-T5 `python -m unittest discover -s tests -v` xanh; **Phú duyệt** PR; chạy thật runbook §12.4 một lượt với BE `feat/tool-vendor` (output che token/email).

**Seed**

- AC-S1 Vòng thật: `seed:local --confirm-reset` xong không `conflict`/`failed`; `--continue` ⟹ **exit 2** cùng ngày và khi đổi đồng hồ sang D0+1.
- AC-S2 Collector đo được: 6 máy `ACTIVE`; `GET /devices/{id}/usage` mỗi công cụ ≥ 31 ngày (SV-LT-008 = 14, `lastAcceptedAt` = D0−16 08:00 +07); SV-LT-007 mọi ngày `active=false`; SV-LT-009 CODEX mọi ngày `NOT_OBSERVABLE`;
  `account-usage` SV-LT-001/006/007 = COMPANY (email đúng holder), SV-LT-002 = OTHER (email null); tool-status lượt cuối khớp bảng §11.3 (`PRIMARY 96`, `DAILY 100`, `LOGGED_OUT`).
- AC-S3 MF-5 đo được đúng bảng §11.5–§11.6 (G1 ×10, G2 ×3, G3 ×3, G4 ×4; NO_ASSIGNMENT 2, ACCOUNT_COUNT 1, COLLECTOR_UNLISTED 1); FINH·Figma `RECLAIM`, FIN1·Jira `EXEMPT` vẫn `present`.
- AC-S4 Audit có `DEMO_DATASET.COLLECTION_BACKDATED` ×6, `ALLOWLIST_PUBLISHED_AS_OF` ×1, `LAST_ACCEPTED_SET` ×1; không SQL nghiệp vụ trong `src/cli/seed/**` (gate).
- AC-S5 README v5 §8/§9/§11 + SEED-TABLE §3.10/§3.11/§4 cập nhật số đo thật (ngày đo ghi rõ); D-46 đóng.

---

## 15. QĐ cần ghi (số tạm, Owner đánh số ở lượt tài liệu cuối QĐ-121+)

| Mã tạm      | Nội dung                                                                                                                                                                                                                                            | Sửa/làm rõ                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| QĐ-TV1      | ChatGPT Business tầng A — dữ liệu thật: Members (`MEMBER_LIST`) + User leaderboard (`ACTIVE_IN_WINDOW`, `Tokens > 0`); Leaderboard **P&N khi mỗi import ghép Members cùng ngày cuối cửa sổ**; `LOOSE` tới khi đóng U15; gói Business không API      | sửa `QĐ-21`; bổ sung `QĐ-119a`, `QĐ-119b`(1)                                                        |
| QĐ-TV2      | Kiểu dòng _hoạt động trong cửa sổ_: ngày cuối thận trọng = cuối cửa sổ cho luật/KPI; không vào số ngày/bao phủ theo ngày; chỉ CSV; khóa đổi nghĩa/chiều khi có import; giới hạn: board hiện ngày cuối cửa sổ như ngày thường; không áp `QĐ-119d`    | bổ sung `FR-4.2`, `FR-4.10`, `FR-4.11`                                                              |
| QĐ-TV3      | Members là nguồn usage `MEMBER_LIST` (không trái `QĐ-114v`); _là thành viên_ không phải _đăng nhập_ (không sinh tín hiệu mâu thuẫn); thành viên 0 token = không dùng theo số ngày (G4), G3 chỉ khi không có trong roster; gợi ý ô QĐ-116k từ roster | làm rõ `QĐ-114v`, `QĐ-116k`; BRD dòng 155, 188, 395 (M-11)                                          |
| QĐ-TV4      | Collector gửi **usage theo tài khoản**: định danh (email + mã người dùng hãng) chỉ khi tài khoản thuộc workspace công ty; ngoài công ty chỉ ngày dùng, không danh tính; chỉ dương; ngày theo máy của công cụ có kênh tài khoản không gán người giữ  | sửa `QĐ-101c`, `QĐ-74d`, `QĐ-74f`; `FR-4.14a`, `FR-4.16`, `BR-45.10`; đóng vế tài khoản của `OQ-27` |
| QĐ-TV5      | Chu kỳ gửi: tự gửi theo lịch sau **một lần xác nhận đứng**; hỏi lại khi có tài khoản mới hoặc phiên bản thông báo mới; lô ≤ 14 ngày, gửi bù từ lần thành công cuối                                                                                  | sửa `QĐ-101a`; `FR-4.1`, `FR-4.19`                                                                  |
| QĐ-TV6      | Hồ sơ `SBF-08` mức dòng thuê bao từ ô QĐ-116k (bản 2)                                                                                                                                                                                               | hiện thực `QĐ-116k`, `QĐ-116bd`                                                                     |
| QĐ-TV7      | OTel **loopback** là đầu vào cục bộ của collector cho Claude; BE không nhận OTLP                                                                                                                                                                    | làm rõ `QĐ-74b`, `QĐ-31b`; BRD dòng 170                                                             |
| QĐ-TV8      | Thông báo theo dõi có cờ _định danh tài khoản AI_; bật cờ ⟹ xác nhận lại                                                                                                                                                                            | áp `QĐ-62q`, `FR-10.4`, Phụ lục D.1/D.2                                                             |
| QĐ-TV9      | `Workspace` ghi **mã tenant của hãng** (`vendorTenantRef`); kênh tài khoản phân loại theo đó                                                                                                                                                        | bổ sung `QĐ-101d`, `QĐ-115c`                                                                        |
| QĐ-TV10     | Cấu hình trình diễn MF-5 v5 (thay QĐ-TV7 bản 2): ChatGPT 4 cửa sổ + roster; 6 máy lịch sử 30 ngày; agy trong allowlist với ứng dụng Google Antigravity (K1); Claude Code ngoài allowlist                                                            | bổ sung `QĐ-119a`, `QĐ-119e`                                                                        |
| D-48 (seed) | Ba thao tác vận hành seed §11.1 (cùng loại D-44)                                                                                                                                                                                                    | `docs/rules/operational-commands.md`                                                                |

---

## 16. Rủi ro

| #   | Rủi ro                                                                                                                         | Mức        | Giảm                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Dữ liệu cá nhân**: email tài khoản AI là loại dữ liệu mới; `OQ-11/16/23` pháp lý còn mở                                      | Cao        | chỉ tenant công ty; OTHER không danh tính (CHECK DB + strict DTO + AC-T3); thông báo cờ mới + xác nhận lại; không phát biểu "đã tuân thủ"                            |
| R2  | **Minh bạch**: bỏ xác nhận từng lượt bị xem là giảm minh bạch                                                                  | Trung bình | xác nhận đứng gắn phiên bản thông báo + tập tài khoản; hỏi lại khi đổi; menu thu hồi; quyền dừng ở web giữ nguyên                                                    |
| R3  | U15/K2: `Tokens` có thể chỉ đếm Codex ⟹ người chỉ chat bị G3/G4                                                                | Cao (thật) | `LOOSE` + định nghĩa ghi rõ; Q-1; kiểm U15 trên workspace thật trước khi bật P&N ở dữ liệu thật                                                                      |
| R4  | K3/K4: `chatgptAccountId` ≠ workspace ID console ⟹ mọi tài khoản thật thành OTHER                                              | Trung bình | runbook so trên máy Owner trước khi ghi `vendorTenantRef` thật; seed dùng mã giả nhất quán                                                                           |
| R5  | **Idempotent `--continue`**: lượt chết giữa 5 lượt gửi; credential không lưu                                                   | Trung bình | `present` theo số ngày (không ngày tuyệt đối); thiếu ⟹ enroll lại + gửi lại (upsert `UNCHANGED`); facade chỉ dời sớm hơn                                             |
| R6  | **Ngày tương đối D0**: seed chạy cuối tuần/qua nửa đêm đổi số ngày "dùng đều"; `dev` đang đỏ theo ngày (HANDOFF 02/12 dòng 13) | Trung bình | AC theo quan hệ (≥ 31 ngày, ngày làm việc theo `seed-calendar`), không số tuyệt đối; G-kết quả không phụ thuộc thứ trong tuần; vòng thật chạy cả ngày thường và D0+1 |
| R7  | Phát hành thông báo cờ mới trên VPS dừng thu thập mọi máy tới khi xác nhận lại                                                 | Trung bình | Q-9; phát hành cùng đợt deploy, báo người giữ trước                                                                                                                  |
| R8  | Throttle 60/giờ khi seed hoặc Tool gửi bù nhiều lượt                                                                           | Thấp       | ≤ 20 request/credential/seed; Tool một lượt/ngày                                                                                                                     |
| R9  | Ghế ChatGPT thêm (ENGH, ENG3, mua 4) đổi số ngân sách ENG/kỳ 2027 của gói ngân sách                                            | Trung bình | Q-2; `budget-targets.ts` tính base từ ghế nên đèn tự khớp; vòng thật đo lại §5 README                                                                                |
| R10 | Đổi `handedOverOn` SV-LT-001/002 sang D0−60 làm lệch ngày khác (kích hoạt khóa Office, tác vụ trả máy)                         | Thấp       | spec fixture + vòng thật so README §9                                                                                                                                |
| R11 | Facade seed lộ vào đồ thị API                                                                                                  | Thấp       | module chỉ nạp ở đồ thị seed; gate `module-graph`                                                                                                                    |
| R12 | Ghế K1 Plus bị nguồn workspace P&N kết luận vắng (tiềm ẩn, demo không chạm)                                                    | Trung bình | Q-7                                                                                                                                                                  |

---

## 17. Chồng file với gói khác (xếp thứ tự)

**Gói seed `seed-sa-mf23` (Y4: Super Admin không phòng, MF-2/MF-3, ngân sách 2027)** — file có thể chồng:

| File                                                                              | Gói này đổi                      | Y4 có thể đổi                                                        | Thứ tự đề xuất                                   |
| --------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| `fixture/shared-demo-v5/usage.ts`                                                 | nguồn ChatGPT                    | `PERSONNEL`, `abruptDeparture` (MF-2/3 nằm ở file này, dòng 138-170) | Y4 trước; gói này rebase, chỉ sửa `SOURCES`      |
| `fixture/shared-demo-v5/seats.ts`, `catalog.ts`                                   | ghế/mua ChatGPT, app agy         | ghế nền khi tính ngân sách 2027                                      | Y4 trước (số ngân sách), gói này sau + đo lại §5 |
| `fixture/shared-demo-v5/devices.ts`, `demo-device-fixture.types.ts`               | 4 máy mới, lịch sử               | máy chờ thu của ENG4/DES3 (MF-2)                                     | gói này sau Y4                                   |
| `fixture/shared-demo-v5/organization.ts`                                          | —                                | Super Admin không phòng                                              | không chồng                                      |
| `steps/devices.steps.ts`, `collector.steps.ts`, `usage.steps.ts`, `seed-steps.ts` | allowlist as-of, lịch sử, roster | thứ tự bước MF-2/3, ngân sách                                        | gói này sau Y4                                   |
| `demo-run.types.ts`, `seed-run.ts`, `installation/public/demo-accounts.api.ts`    | 3 thao tác facade                | `lockBudgetCycle` 2027 (đã có)                                       | thêm method, không sửa method cũ                 |
| `docs/rules/operational-commands.md` (dòng 52-54), `installation/README.md`       | D-48                             | D-44                                                                 | chỉ thêm dòng                                    |
| `fixture/shared-demo-v5/README.md` §3–§9/§11, `SEED-TABLE.md`                     | §4, §8, §9, §11, §3.10, §3.11    | §3, §5, §7                                                           | gói nào sau thì rebase phần của mình             |

**Gói notify-clarity** (`docs/reviews/packages/notify-clarity-2026-12-02/PLAN.md`): gói này không chạm `notifications/**`, `usage-stale-notice.service.ts`; chung
`Docs/…/changes/CHANGELOG.md`, `catalog/errors.md` (chỉ thêm dòng). **Gói ngân sách năm sau** (`fix/w8-budget-next-year`): không chạm `budgets/**`; chung số đo README §5 (R9).

Đề xuất thứ tự merge: (1) BE contract B1–B12 của gói này (không chạm seed) có thể song song Y4; (2) Y4 vào `dev`; (3) lane SEED của gói này rebase lên `dev` mới rồi làm S2–S6.
