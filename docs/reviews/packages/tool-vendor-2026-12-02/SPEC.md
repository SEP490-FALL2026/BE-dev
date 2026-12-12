# SPEC — gói "Tool + vendor → BE (bản gọn)" (tool-vendor) — bản 2 (sau review)

> **Skill đã đọc/dùng:** `superpowers:writing-plans` (khung PLAN đi kèm), `agent-skills:spec-driven-development` (mục tiêu → giả định →
> thiết kế → tiêu chí → ranh giới → câu hỏi mở), `superpowers:verification-before-completion` (mọi khẳng định về code có `file:line`;
> điều chưa chạy ghi **chưa xác minh**), `superpowers:receiving-code-review` (áp `REVIEW-opus.md` — kiểm từng mục với code trước khi sửa).
> Mapping bảng skill `CLAUDE.md`: hàng _Spec/plan cho wave mới_ + _Nhận feedback review_.
> Chỉ là tài liệu: không code, không commit, không push. Không chép email/tên thật từ CSV ChatGPT (chỉ đếm header/số dòng bằng script).

| Mục             | Giá trị                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quyết định gốc  | `NOTE MD/w8-coordinator-decisions-2026-12-02.md` mục _Owner chốt 02/12 — gói Tool + vendor → BE (bản gọn)_; Owner chốt **Q1 = A** (tinh chỉnh theo review §4)                                                                                                                                                                                                                                                                                      |
| Review đã áp    | `REVIEW-opus.md` cùng thư mục: I-1…I-10, M-1…M-14, W-a…W-c — xem §15 _Thay đổi sau review_                                                                                                                                                                                                                                                                                                                                                         |
| Revision đã đọc | Tool `Code/Tool-SEP` `7a436aa` (chỉ đọc, **không sửa**) · BE `Code/w8-audit` `2dea6f6af` + `Code/w8-int` `4813a870e` (`int/redesign-w8`) · seed v5 `Code/w8-seed` `d0f0a7d47` (đang làm)                                                                                                                                                                                                                                                           |
| Đầu vào         | `NOTE MD/tool-vendor-current-state-2026-12-02.md`, `NOTE MD/tool-vendor-decisions-verified-2026-12-02.md` (chỉ phần trong phạm vi), `NOTE MD/vendor-openai-business-findings-2026-12-02.md`, `Docs/Research-AI/vendors/nguon-usage-theo-vendor-2026-12-02.md` (§1–§3, §5.1), `Docs/Research-AI/vendors/khao-sat-nha-cung-cap-demo-usage-2026-11-23.md`, `Docs/Decisions/project-decisions.md`, `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` |
| Nhánh           | `feat/tool-vendor` từ `dev` **sau khi đợt 8 squash vào `dev`**                                                                                                                                                                                                                                                                                                                                                                                     |
| Sở hữu seed     | Làn SEED **không** sửa SEED-TABLE trong đợt 8; **gói này** sở hữu thay đổi SEED-TABLE §3.10 + seed usage sau khi đợt 8 vào `dev`                                                                                                                                                                                                                                                                                                                   |
| PLAN            | `PLAN.md` cùng thư mục                                                                                                                                                                                                                                                                                                                                                                                                                             |

---

## 1. Mục tiêu

1. **BE nhận đúng wire Tool hiện tại** (`device-enrollments`, `device-session`, `device-session/rotations`, `ai-usage-batches`,
   `ai-tool-status-snapshots`) — Tool không đổi; mọi điểm lệch có cách xử lý **phía BE**; có runbook demo Tool ↔ BE local.
2. **Kiểu dòng `ACTIVE_IN_WINDOW`** cho mẫu nguồn usage: cột số > ngưỡng ⟹ bằng chứng _có dùng trong [from, to]_, lưu cửa sổ, ngày cuối
   thận trọng = `to` cho luật, hiển thị _"có dùng trong [from, to]"_ ở màn usage theo người, **chỉ dương**, **không** sinh ngày giả trong màn theo ngày.
3. **Kiểu dòng `MEMBER_LIST`** (roster) cho Members CSV của ChatGPT: _ai đang giữ seat ở hãng_ — cho đối soát số tài khoản và gợi ý QĐ-116k; không phải usage.
4. **Ô QĐ-116k** _"số tài khoản đang hoạt động ở hãng"_ theo từng dòng thuê bao: IT Admin phụ trách thuê bao nhập tay, có **gợi ý** từ import
   `MEMBER_LIST` đã xác nhận gần nhất (chỉ khi gợi ý thuộc đúng dòng); lệch số quyền ⟹ một hồ sơ `SBF-08` mức dòng thuê bao.
5. **Hồ sơ nguồn + seed**: ChatGPT Business **thật** (Members + Leaderboard, header đúng từng chữ); file mẫu cho vendor khác theo research §3;
   SEED-TABLE §3.10 viết lại theo Q1 = A; bước seed tạo nguồn và nhập qua API.
6. Danh sách **QĐ cần ghi** (Owner đánh số).

**Ngoài phạm vi:** XLSX; ghép Members + Leaderboard thành nguồn `POSITIVE_AND_NEGATIVE` (G3/G4 cho ChatGPT); kênh usage theo tài khoản
từ Tool; mọi thay đổi Tool; khóa định danh phụ (`User ID`); trường `origin`/`workspaceId` trên nguồn; `Workspace.vendorTenantRef`;
yếu tố tin cậy mới (CF-8); thông báo trong ứng dụng mới; hiển thị cửa sổ trên board/seat-state/bản chụp G3-G4 (I-10, xem §4.5).

## 2. Giả định (đã kiểm, sửa nếu sai)

| #   | Giả định                                                                                                                                                                        | Căn cứ                                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Gói bắt đầu khi đợt 8 đã vào `dev`; migration cuối của `dev` lúc đó < `20261220000000`                                                                                          | `int` cuối `20261215000200_w5a_commitment_flags`; `w8-audit` có `20261216000000_w8_invoice_reconciliation_snapshot`. Chỉ dùng `ls prisma/migrations \| tail` (không dùng `scripts/verify/merged-migrations.txt` — đó là danh sách đã phát hành, dừng ở `20261028110000`) |
| A2  | Không thêm cột trên `usage_sources`: `rowMeaning` **suy ra** từ `reportShape` + `template` + `capabilities`; **khóa** đổi `rowMeaning` khi nguồn đã có import `COMPLETED` (I-4) | `usage.prisma` `UsageSource.template Json`; `vendor-source.service.ts:93-104` (khóa `identifierType` cùng kiểu)                                                                                                                                                          |
| A3  | Members CSV nhập được bằng nguồn hiện có (AGGREGATE, chỉ cột định danh, `capabilities.memberList` only) ⟹ `MEMBER_LIST` không cần code parser                                   | `vendor-source.policy.ts:40-42` (`rosterOnly`), `vendor-import-parse.policy.ts:88-100,200-211` (dòng chỉ-xuất-hiện ⟹ `AUTH_ONLY` ngày `window.to`)                                                                                                                       |
| A4  | Dòng `AUTH_ONLY` **không** mở `NO_ASSIGNMENT` (chỉ `VALUE`/`PASSIVE`)                                                                                                           | `vendor-import-people.service.ts:135-158`                                                                                                                                                                                                                                |
| A5  | `catalog` (tầng 4) không import được `usage` (tầng 6) ⟹ ô QĐ-116k nằm trong module `usage`, đọc dòng thuê bao qua `catalog/public` + `licensing/public`                         | `scripts/arch/tiers.cjs:3-13`                                                                                                                                                                                                                                            |
| A6  | Không thông báo trong ứng dụng mới ⟹ không chạm `notifications/*` (tránh đụng gói notify-clarity)                                                                               | §8                                                                                                                                                                                                                                                                       |
| A7  | DB chạy `timezone=UTC`; ngày tổ chức là `Asia/Ho_Chi_Minh` ⟹ mọi so sánh "ngày" do service làm theo ngày tổ chức, **không** bằng CHECK dựa `now()::date` (I-3)                  | `docker-compose` của repo; `OrganizationReadApi.businessToday`                                                                                                                                                                                                           |
| A8  | Seed: múi giờ mọi nguồn usage `Asia/Ho_Chi_Minh`                                                                                                                                | seed hiện `usage.steps.ts:30-44`                                                                                                                                                                                                                                         |

---

## 3. Phần 1 — BE khớp wire Tool hiện tại

### 3.1. Đối chiếu từng lời gọi (đọc code, **chưa chạy**; reviewer độc lập dựng lại cùng kết quả)

| #   | Lời gọi Tool                                                       | Tool gửi / chờ                                                                                                                                                                                                                                       | BE nhận / trả                                                                                                                                                                                                                                                    | Kết luận                  |
| --- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| W1  | `POST /device-enrollments` (`be_uploader.py:69-79`)                | body `{"enrollmentCode": <≤32>}`; `Idempotency-Key` = `secrets.token_urlsafe(32)` (43 ký tự, `be_credential.py:36-38`), giữ qua lần enroll lại; 2xx `data.token`/`data.expiresAt`; 404 ⟹ `enrollment_code_invalid`; 429/5xx ⟹ thử lại; khác ⟹ exit 2 | `z.strictObject({enrollmentCode: trim 1..32})`; key `^[A-Za-z0-9_-]{16,128}$`; idempotency theo **(mã, key)** (`credential-enrollment.service.ts:139-158`) ⟹ mã mới + key cũ = credential mới; 201; 404 `DEVICE_ENROLLMENT.CODE_INVALID`; throttle 10/phút ⟹ 429 | **Khớp**                  |
| W2  | `GET /device-session` (`be_uploader.py:82-91,206-217`)             | `state` ∈ {ACTIVE, AWAITING_ACKNOWLEDGEMENT, COLLECTION_STOPPED}, `timezone` (IANA), `acceptFromAt`/`acceptUntilAt` (ISO `.000Z`), `allowlist.entries[].kind == "AI_TOOL"` + `key`                                                                   | đúng các trường; thừa `expiresAt`, `allowlist.version` (Tool bỏ qua); `acceptFromAt` null khi không `ACTIVE` (Tool kiểm `state` trước)                                                                                                                           | **Khớp**                  |
| W3  | `POST /device-session/rotations` khi còn < 7 ngày                  | body `{}`                                                                                                                                                                                                                                            | `z.strictObject({})`; 201 `{token, expiresAt}`                                                                                                                                                                                                                   | **Khớp**                  |
| W4  | `POST /ai-usage-batches` (`be_uploader.py:140-153`, `be_batch.py`) | `{generatedAt: "UTC +00:00", days:[{date, tools:[{tool, coverage, responses, totalTokens}]}]}`; ≤ **7** ngày; `COVERED` khi `since <= start && start+1d <= until` (`report.py:281-283`)                                                              | `z.iso.datetime({offset:true})`; `days` 1..**14**; `responses` 0..1 000 000; `totalTokens` ≤ `MAX_SAFE_INTEGER`; `COVERED` khi `dayStart >= acceptFromAt && dayEnd <= min(acceptUntilAt, generatedAt)` (`ai-usage-day.policy.ts:84-85`); 200 `results[]`         | **Khớp**                  |
| W5  | 413 ⟹ chia đôi một lần                                             | —                                                                                                                                                                                                                                                    | thân ≤ 7 ngày × 3 công cụ                                                                                                                                                                                                                                        | Không xảy ra              |
| W6  | `POST /ai-tool-status-snapshots` (`be_status.py`)                  | `observedAt`/`resetsAt` ISO `Z` (`provider_status.py:69-70`, `report.py:71-75`), `resetsAt` có thể null, `usedPercent` int 0..100, ≤ 3 cửa sổ, ≤ 20 bản chụp; 403 `DEVICE.TOOL_STATUS_NOT_ACKNOWLEDGED` ⟹ bỏ qua                                     | `tool-status.dto.ts:6-46`; `WINDOW_CODES_OF` trùng `be_status.py:11-29`                                                                                                                                                                                          | **Khớp**                  |
| W7  | Mã lỗi Tool ánh xạ (`be_uploader.py:28-43`)                        | 401 `DEVICE.CREDENTIAL_REVOKED`/`_EXPIRED` ⟹ quên credential; 403 `DEVICE.COLLECTION_STOPPED`/`DEVICE.NOT_ACKNOWLEDGED`; 0/429/≥500 ⟹ thử lại                                                                                                        | đúng mã (`access-errors.ts:33-48`, `intake-gate.http-errors.ts:25-35`). Dừng thu thập **không** thu hồi credential (`stop-request-completion.service.ts:22`) ⟹ session trả `COLLECTION_STOPPED` ⟹ Tool exit 4 từ `state` (`be_uploader.py:174-176`)              | **Khớp**                  |
| W8  | Base URL (`be_client.py:32-41`)                                    | `https://host/api/v1`; `http://127.0.0.1/api/v1` hoặc `http://localhost/api/v1` chỉ với `--allow-insecure-localhost`                                                                                                                                 | `API_PREFIX` + versioning URI (`configure-application.ts:38-50`)                                                                                                                                                                                                 | Khớp khi `API_PREFIX=api` |
| W9  | Envelope (`be_client.py:83-95`)                                    | 2xx cần `success === true` + `data`; lỗi đọc `error.code`                                                                                                                                                                                            | `success-envelope.interceptor.ts:42-47`; `http-exception.filter.ts:84,104`                                                                                                                                                                                       | **Khớp**                  |

### 3.2. Điểm lệch còn lại và cách xử lý phía BE

Không có điểm lệch **chặn**. Các điểm dưới đây xử lý **phía BE/tài liệu/vận hành**:

| #   | Điểm lệch                                                                                                                                                    | Mức           | Xử lý (Tool không đổi)                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| L1  | Tool lô ≤ 7 ngày, BE nhận ≤ 14; OpenAPI và FE flow còn _"lô tuần"_ (`ai-usage-batch.service.ts:39`; `flows/ai-collector-device.md`)                          | Thấp          | Giữ BE ≤ 14; sửa mô tả: _"mỗi lượt Tool gửi tối đa 7 ngày gần nhất (BE nhận tới 14), theo lịch ngày hoặc khi người dùng xác nhận"_. QĐ-TV5 |
| L2  | QĐ-101a _"một lô mỗi tuần"_; Tool gửi hằng ngày hoặc theo lượt xác nhận                                                                                      | Thấp          | BE upsert theo (registration, tool, ngày), 60 request/giờ/credential (`device-authenticated.decorator.ts:14,25`) — đủ. Chỉ ghi QĐ          |
| L3  | `responses` BE ≤ 1 000 000/công cụ/ngày; Tool không chặn — vượt ⟹ **cả lô** 422                                                                              | Lý thuyết     | Không sửa (ghi nhận chủ ý); spec wire ghi biên                                                                                             |
| L4  | App desktop (`desktop_worker.py:516-560`) không truyền `allow_insecure_localhost` ⟹ chỉ HTTPS                                                                | Vận hành      | Runbook dùng CLI `be-upload --allow-insecure-localhost`; demo app desktop cần BE HTTPS                                                     |
| L5  | Đồng hồ máy nhanh > 5 phút ⟹ mọi ngày `FUTURE_GENERATED_AT`, Tool exit 0                                                                                     | Vận hành      | Runbook: đồng bộ giờ; IT xem `deviceIntakeRejectionList`                                                                                   |
| L6  | Notice chưa `includesToolStatus` ⟹ mỗi lượt một dòng từ chối `TOOL_STATUS_NOT_ACKNOWLEDGED`                                                                  | Thấp          | Runbook: phát hành notice có `includesToolStatus=true`                                                                                     |
| L7  | Tài liệu Tool _"agy chỉ local"_ nhưng code gửi `ANTIGRAVITY_CLI` khi allowlist có                                                                            | Tài liệu Tool | Demo **không** đưa `ANTIGRAVITY_CLI` vào allowlist                                                                                         |
| W-a | `NOT_IN_ALLOWLIST` gần như không xảy ra: Tool chỉ gửi công cụ trong allowlist của session (`be_batch.py:69-71`) — chỉ khi allowlist đổi giữa `GET` và `POST` | Thông tin     | Spec wire **không** cần ca này                                                                                                             |
| W-b | `POST /ai-tool-status-snapshots` 422 ⟹ Tool exit 2 **sau khi** usage đã ghi và **không** ghi `upload-state` (`be_uploader.py:207-215`)                       | Vận hành      | Runbook: _"exit 2 sau usage `ACCEPTED` ⟹ xem bản chụp trạng thái"_                                                                         |
| W-c | Chạy lại chỉ cho `UNCHANGED` với ngày có số không đổi (`ai-usage.repo.ts:50-55`); hôm nay (`PARTIAL`) đổi số nếu vừa dùng Codex ⟹ `ACCEPTED`                 | Vận hành      | Kỳ vọng runbook/tiêu chí: _"các ngày đã qua `UNCHANGED`; hôm nay có thể `ACCEPTED`"_                                                       |

**Bảo vệ hồi quy:** integration spec **"wire của Tool"** gửi đúng body như Tool dựng (hình dạng `be_batch.py`/`be_status.py`, không import Python),
khẳng định status + mã Tool ánh xạ. Đây là spec **khóa hành vi đang đúng** (xanh ngay, không red-green); chạy trên CI GitHub.

### 3.3. Runbook demo Tool ↔ BE local (một task của PLAN)

Viết `docs/reviews/packages/tool-vendor-2026-12-02/RUNBOOK-tool-local.md` và **chạy thật một lượt** (bằng chứng: output JSON đã che token):

1. BE local `dev` mới + seed v5 (allowlist `CODEX` → ChatGPT, máy `ACTIVE`); `API_PREFIX=api`; đồng bộ giờ máy.
2. Super Admin: thông báo theo dõi hiện hành có `includesToolStatus=true` (L6).
3. IT Admin phụ trách phòng người giữ máy `ACTIVE`: `POST /device-registrations/{registrationId}/enrollment-codes` `{collectorKind: AI_COLLECTOR}`.
4. Tool (`Code/Tool-SEP`, Python có `tzdata`): `setup` để có `.runtime/local-report.json`; `echo <mã> | python -m ai_collector be-enroll
--base-url http://127.0.0.1:<PORT>/api/v1 --state <dir> --allow-insecure-localhost` ⟹ `{"enrolled": true}`.
5. `be-session` ⟹ `state ACTIVE`, `allowlistKeys ≥ 1`.
6. `be-upload --dry-run` (xem body) → `be-upload` ⟹ `ACCEPTED ≥ 1` → chạy lại ⟹ ngày đã qua `UNCHANGED`, hôm nay có thể `ACCEPTED` (W-c).
   Exit 2 sau khi usage `ACCEPTED` ⟹ xem bản chụp trạng thái (W-b).
7. IT: `GET /devices/{id}/usage`, `/tool-status`, `/intake-rejections`; người giữ: `GET /me/devices/{id}/usage`.
8. Ca lỗi: dừng thu thập (`myDeviceStopRequestCreate` → `deviceStopRequestComplete`) ⟹ `be-upload` exit 4 (từ `state`); thu hồi credential ⟹ exit 3.
9. Ghi revision Tool/BE, giờ chạy; không chép token/mã đăng ký.

---

## 4. Phần 2 — Kiểu dòng `ACTIVE_IN_WINDOW` và `MEMBER_LIST`

### 4.1. `rowMeaning` (suy ra, trả trong view nguồn)

| `rowMeaning`       | Điều kiện (template + capabilities)                                   | Mỗi dòng là                       |
| ------------------ | --------------------------------------------------------------------- | --------------------------------- |
| `EVENT_LOG`        | `reportShape = EVENT`                                                 | một sự kiện                       |
| `LAST_ACTIVITY`    | AGGREGATE, có `columns.lastActivityDate`                              | ngày hoạt động cuối của một người |
| `ACTIVE_DATES`     | AGGREGATE, có `columns.activeDates`                                   | các ngày hoạt động                |
| `ACTIVE_IN_WINDOW` | AGGREGATE, có `columns.activityAmount` (mới)                          | _có/không dùng trong cửa sổ_      |
| `MEMBER_LIST`      | AGGREGATE, không cột ngày/số lượng, `memberList` là năng lực duy nhất | _đang là thành viên ở hãng_       |

- `GET/POST/PATCH /usage-sources` trả thêm `rowMeaning` — OpenAPI đổi; không cột DB.
- **Khóa (I-4):** `PATCH /usage-sources/{id}` làm `rowMeaningOf(next) ≠ rowMeaningOf(before)` khi nguồn đã có import `COMPLETED` ⟹ 409
  `USAGE_SOURCE.IN_USE` `details.fields = ['template']` (cùng mã/kiểu với khóa `identifierType`, `vendor-source.service.ts:98-101`). Lý do: cửa sổ cũ
  của nguồn chỉ-dương sẽ thành bao phủ của nguồn P&N ⟹ G3/G4 do vắng. Đổi cột khác mà giữ `rowMeaning` vẫn được.

### 4.2. Template mới

```ts
// vendor-source.types.ts — SourceTemplate (thêm, đều tùy chọn)
columns: { identifier; activeDates?; lastActivityDate?; date?; eventType?; activityAmount?: string };
activityThreshold?: number; // >= 0, mặc định 0; chỉ có nghĩa khi có activityAmount
```

Luật `judgeTemplate` (thêm tham số `direction`; trả `USAGE_SOURCE.TEMPLATE_INVALID` / `TEMPLATE_CAPABILITY_MISMATCH` 422, `details.reason`):

| `reason`                               | Khi                                                                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACTIVE_IN_WINDOW_SHAPE` (mới)         | có `activityAmount` mà `reportShape ≠ AGGREGATE` hoặc có thêm `activeDates`/`lastActivityDate`/`date`/`eventType`                                  |
| `ACTIVE_IN_WINDOW_POSITIVE_ONLY` (mới) | có `activityAmount` mà `evidenceDirection ≠ POSITIVE_ONLY`                                                                                         |
| `CAPABILITY_MISMATCH` (có sẵn)         | có `activityAmount` mà `capabilities.memberList/lastActivity/eventDetail` có cái nào `true`; hoặc `activityThreshold` mà không có `activityAmount` |

Hai sửa kèm (M-7): `judgeAggregateShape` (`vendor-source.policy.ts:38-43`) coi `activityAmount` là **cột dữ liệu** (không trả `AGGREGATE_NEEDS_DATE_COLUMN`);
`limitationOf` kiểm `ACTIVE_IN_WINDOW` **trước** nhánh "không khai báo khả năng nào" (mọi capability của nguồn này đều false), câu:
_"Nguồn này chỉ cho biết ai có dùng trong khoảng ngày của báo cáo, không có ngày cụ thể và không cho biết ai không dùng: không kết luận được
'không dùng'."_ `detectableGroups` = `[]`, `canConcludeAbsence` = false (hàm cũ).

### 4.3. Đọc file (CSV) — theo đúng thứ tự parse (I-2)

`daysOf` chạy trong `shapeRow` **trước** `resolveWindow` (`vendor-import-parse.policy.ts:184-236`) nên ngày cửa sổ sinh ở `judgeAgainstWindow`:

1. `readCsvReport`: `wantedColumns` thêm `activityAmount`; `RawReportRow.activityAmount: string | null`. Thiếu cột ⟹ `FILE_MISSING_COLUMNS` (`csv-report.policy.ts:44-46`).
2. `shapeRow`: chỉ **kiểm số** — trim; rỗng ⟹ `0`; khớp `^\d+(\.\d+)?$` ⟹ số; khác (phẩy nghìn, chữ) ⟹ lỗi dòng `AMOUNT_INVALID`;
   gắn cờ `activeInWindow: amount > activityThreshold` trên `ReportRow`.
3. `resolveWindow`: cửa sổ **bắt buộc khai** (`coverageFrom/To`); không khai ⟹ `WINDOW_REQUIRED` (đã có, `coverage-window.policy.ts:23-31`).
4. `judgeAgainstWindow`: dòng có cờ ⟹ thêm **một** ngày `{date: window.to, eventClass: 'VALUE', basis: 'ACTIVE_IN_WINDOW', windowFrom: window.from}`;
   dòng không cờ ⟹ không ngày nào. Với nguồn `ACTIVE_IN_WINDOW` **không** thêm `AUTH_ONLY` (bỏ qua `isListedOnly`/`emptyRowIsAppearance`,
   `:88-100,207-209` — vì mọi capability false nên hiện tại sẽ biến mọi dòng thành `AUTH_ONLY`). `judgeDayInWindow` (`coverage-window.policy.ts:77-85`)
   nhận basis mới (ngày = `window.to` luôn trong cửa sổ).
5. Dòng không cờ vẫn được ghép danh tính (mapping, `UNMATCHED_IDENTITY` như thường).
6. JSON report cho nguồn `ACTIVE_IN_WINDOW` ⟹ `USAGE_IMPORT.REPORT_INVALID` `details.reason = 'CSV_ONLY_SOURCE'`.

Tên file Leaderboard có cửa sổ — FE có thể điền sẵn; BE không đọc tên file.

### 4.4. Lưu

- `UsageActivityBasis` thêm `ACTIVE_IN_WINDOW`; `usage_activity_days` thêm **chỉ** `window_from date null` (M-6: `window_to` luôn = `activity_date`);
  CHECK `usage_activity_days_window_check`: `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL) AND (window_from IS NULL OR window_from <= activity_date)`.
- `rowCellsSchema.days[].basis` thêm `ACTIVE_IN_WINDOW`, `windowFrom?: date` (bắt buộc khi basis đó).
- **Supersede (I-5)** — trong `shareDays` (`vendor-import-write.service.ts:137-158`), theo **basis của ngày** (không theo `rowMeaning` hiện tại của nguồn):
  - ngày `ACTIVE_IN_WINDOW` của import cũ O bị import mới N thay **chỉ khi** `N.from <= O.from && N.to >= O.to` (cửa sổ mới chứa trọn cũ — 0 trong cửa
    sổ lớn ⟹ 0 trong cửa sổ con; nhập lại cùng cửa sổ = sửa sai); chồng một phần ⟹ giữ cả hai;
  - ngày basis khác giữ luật chia ngày hiện có (`supersede` thêm `AND basis <> 'ACTIVE_IN_WINDOW'`; ngày cửa sổ dùng câu `supersedeWindows(loser, winner)` riêng).
- `NO_ASSIGNMENT` (`vendor-import-people.service.ts:135-190`): ngày `ACTIVE_IN_WINDOW` chỉ mở finding khi **không** quyền nào của ứng dụng chồng
  `[windowFrom, window.to]`; finding ghi `first = windowFrom`, `last = window.to` (chữ _"Active from A to B"_ = có dùng trong khoảng).

### 4.5. Đọc và hiển thị (I-1, I-10: bản gọn)

- **Luật (G3/G4, phủ định khuyến nghị, KPI) không đổi code:** `UsageEvidenceRepo.vendorDays` (`usage-evidence.repo.ts:90-121`) vẫn trả ngày
  `VALUE` ở `window.to` ⟹ `EmployeeEvidence.activeDates` **chứa** `window.to` = ngày cuối **thận trọng** (QĐ-TV2). Nhờ đó `assessUsage`,
  `chainEvidenceOf`, `UsageNegationService.negateForApplication` (`usage-negation.service.ts:81`) và `settleExisting` →
  `reactionToActivity` (`usage-rules-seat.service.ts:120-123,204`, `usage-assessment.policy.ts:246-259`) thấy đúng _có dùng sau ngày X_.
  KPI-3 (`plan-usage.policy.ts:28-31`) đếm seat có `window.to` trong 30 ngày là _có dùng_ — **chấp nhận** (thận trọng, M-9).
- **Màn theo ngày (bỏ ngày cửa sổ):**

| Nơi đọc                                                                             | Quy tắc                                                                                                                                                                              |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `usage-employee.repo.ts:58-75` (`vendorActiveDates`)                                | `AND d.basis <> 'ACTIVE_IN_WINDOW'`; truy vấn mới `vendorActiveWindows` (theo nguồn, `(window_from, activity_date)`, khử trùng, mới nhất trước, ≤ 20)                                |
| `usage-overview.repo.ts:99-136` (`v_active`, `v_cov`)                               | `v_active` loại basis; `v_cov` loại import của nguồn có `template->'columns'->>'activityAmount'` (khóa I-4 bảo đảm import cũ cùng nghĩa)                                             |
| `GET /employees/{id}/usage-software` (`usage-employee.dto.ts` `softwareLineSchema`) | thêm `lastActiveWindow: {from, to} \| null` — cửa sổ có `to` lớn nhất trong khoảng xem, **trùng `to` thì chọn `from` lớn nhất** (cửa sổ hẹp nhất, M-8), null khi có ngày thật ≥ `to` |
| `GET /employees/{id}/usage-software/{applicationId}` (`vendorSourceSchema`)         | thêm `rowMeaning`, `activeWindows: [{from, to}]` `.max(20)` (khử trùng `(from, to)`); `activeDates`/`activeDays`/`coveredDays` không tính nguồn cửa sổ                               |

- **Không làm trong gói (I-10):** `lastActiveWindow` trên board, seat-state (`ghost_seat_seat_states`), bản chụp G3/G4. Seat chỉ có `lastActiveDate` khi
  cổng nguồn `USABLE` (`usage-rules-seat.service.ts:126-131,411`); ChatGPT luôn `INSUFFICIENT_EVIDENCE`, và theo Q1 = A không ứng dụng nào có cả nguồn
  P&N lẫn nguồn cửa sổ ⟹ không có người đọc. Giới hạn ghi trong QĐ-TV2: _khi sau này một ứng dụng có cả hai, board hiện `lastActiveDate = to` như ngày thường_.
- `UsageEvidenceRepo.unmatched` (`:151-174`), `identity.repo.ts`: giữ (`window.to` là ngày cuối thận trọng của định danh chưa khớp).

### 4.6. `MEMBER_LIST` và QĐ-114v

- Members CSV ChatGPT = nguồn usage `MEMBER_LIST` (A3): mỗi người một ngày `AUTH_ONLY` ở `window.to` (_thấy_, không phải _dùng_); IT khai
  `coverageFrom = coverageTo = ngày xuất`. Không khớp ⟹ `UNMATCHED_IDENTITY` (`SBF-08`); khớp ⟹ mapping. Không mở `NO_ASSIGNMENT` (A4). Cột `role`,
  `seat_type`, `name` không đọc.
- **Không trái QĐ-114v.** QĐ-114v cấm _luồng import tệp danh sách tài khoản_ riêng cho `SBF-08`. `FR-6.3(a)` (BRD dòng 1241): _"**số tài khoản đang hoạt
  động ở hãng** IT nhập cho từng dòng thuê bao (không import danh sách — `QĐ-114v`, `QĐ-116k`) **hoặc nguồn usage**, so với quyền đã ghi"_. Members
  đi qua **nguồn usage** (`FR-4.4` _danh sách thành viên_), cùng cổng xem trước → xác nhận; không ghi số seat, không tự đặt ô QĐ-116k (chỉ _gợi ý_).
  Câu BRD _"Import tệp danh sách tài khoản … ngoài phạm vi go-live"_ (dòng 155, 188, 395) cần đồng bộ (M-11).
- **Giới hạn (M-10):** trên ứng dụng có **thêm** nguồn P&N, dòng `AUTH_ONLY` của roster làm `appeared = true` (G3 thành G4) và có thể sinh câu
  _"logged in after…"_ (`confidence.policy.ts:63-66`). Demo không chạm (Q1 = A: roster chỉ ở Adobe, GitHub, ChatGPT — không ứng dụng nào có nguồn P&N).
  Ghi vào QĐ-TV3.

---

## 5. Phần 3 — Ô QĐ-116k _số tài khoản đang hoạt động ở hãng_

### 5.1. Dữ liệu

Bảng mới (context `usage`, giá trị tham chiếu không FK chéo context), **chỉ ghi thêm**: trigger `BEFORE UPDATE OR DELETE` (từng dòng) + trigger
statement-level `BEFORE TRUNCATE` (mẫu repo, I-6); vào ma trận vai DB `RUNTIME_TABLE_EXCEPTIONS` (`src/infrastructure/database/database-role-judgement.ts:14-50`)
với `['INSERT', 'SELECT']`.

```prisma
enum VendorAccountCountBasis { MANUAL MEMBER_IMPORT }

model SubscriptionLineVendorAccountCount {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  organizationId        String   @map("organization_id") @db.Uuid
  subscriptionLineId    String   @map("subscription_line_id") @db.Uuid
  applicationId         String   @map("application_id") @db.Uuid
  count                 Int                                   // CHECK 0..1_000_000
  observedOn            DateTime @map("observed_on") @db.Date // KHÔNG CHECK theo ngày (I-3): service kiểm theo ngày tổ chức
  basis                 VendorAccountCountBasis
  importId              String?  @map("import_id") @db.Uuid  // CHECK (basis = MEMBER_IMPORT) = (import_id IS NOT NULL)
  note                  String?                               // CHECK char_length <= 500
  assignedAtRecord      Int      @map("assigned_at_record")   // số quyền của dòng ngày observedOn (M-1)
  discrepancyId         String?  @map("discrepancy_id") @db.Uuid
  recordedByEmployeeId  String   @map("recorded_by_employee_id") @db.Uuid
  recordedAt            DateTime @default(now()) @map("recorded_at") @db.Timestamptz(3)
  @@index([subscriptionLineId, recordedAt(sort: Desc)])
  @@map("subscription_line_vendor_account_counts")
}
```

`VendorAccountDiscrepancySource` thêm `ACCOUNT_COUNT` (`sourceRef` = `subscriptionLineId`; khóa mở duy nhất `vendor_account_discrepancies_open_key` sẵn có).

### 5.2. API

| Route                                                                                                   | Vai                                                                                                     | Hành vi                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT /api/v1/subscription-lines/{id}/vendor-account-count` (`subscriptionLineVendorAccountCountRecord`) | `IT_ADMIN` và là **IT phụ trách thuê bao** (`QĐ-116bd`, `QĐ-118f` — không có làm thay tạm cho thuê bao) | body `{count: int 0..1_000_000, observedOn: date, basis: 'MANUAL' \| 'MEMBER_IMPORT', importId?: uuid, note?: ≤500}`. Kiểm theo thứ tự §5.2.1. Ghi một dòng; `assignedAtRecord` = số quyền của dòng **ngày `observedOn`**, **tính cả quyền đang thu hồi** (tài khoản còn ở hãng tới khi thu xong) (M-1). Hồ sơ: §5.2.2. Audit `VENDOR_ACCOUNT_COUNT.RECORDED` (khai trong catalog audit, M-4). 201 trả view như GET |
| `GET /api/v1/subscription-lines/{id}/vendor-account-count` (`subscriptionLineVendorAccountCountGet`)    | `IT_ADMIN`, `FINANCE`, `SUPER_ADMIN`                                                                    | `{ assignedToday, current: Record \| null, history: Record[≤20], suggestion: Suggestion \| null, openDiscrepancyId: uuid \| null }`                                                                                                                                                                                                                                                                                 |

**5.2.1. Kiểm (thứ tự, mã `VENDOR_ACCOUNT_COUNT.*`):**

| #   | Điều kiện                                                                                                                                                                           | Trả                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1   | dòng không tồn tại (đọc qua `SeatLedgerApi.findWithPurchaseContext`, `catalog/public/seat-ledger.api.ts:184`)                                                                       | 404 `LINE_NOT_FOUND`          |
| 2   | người gọi ≠ `period.responsibleItAdminEmployeeId`; thuê bao **chưa có** IT phụ trách ⟹ mọi PUT 403 (Super Admin chỉ định IT phụ trách trước) (M-14)                                 | 403 `NOT_RESPONSIBLE`         |
| 3   | dòng đóng (`closedReason`) hoặc kỳ thuê bao `CANCELLED`/`EXPIRED` — dùng lại phần trạng thái của `assertLineCorrectable` (`subscription-line-correction.service.ts:214-222`) (M-14) | 409 `LINE_CLOSED`             |
| 4   | `observedOn` > hôm nay **theo ngày tổ chức** (`businessToday`) (I-3)                                                                                                                | 422 `OBSERVED_IN_FUTURE`      |
| 5   | `observedOn` < `observedOn` của bản ghi hiện tại của dòng (M-2)                                                                                                                     | 422 `OBSERVED_BEFORE_CURRENT` |
| 6   | `MEMBER_IMPORT` thiếu `importId`, hoặc `MANUAL` có `importId`                                                                                                                       | 422 `IMPORT_REQUIRED`         |
| 7   | `importId` không phải import `COMPLETED` của nguồn `MEMBER_LIST` cùng ứng dụng                                                                                                      | 422 `IMPORT_NOT_ROSTER`       |
| 8   | `MEMBER_IMPORT` khi gợi ý của dòng có `scope ≠ 'LINE'` (I-7)                                                                                                                        | 422 `SUGGESTION_NOT_FOR_LINE` |

**5.2.2. Hồ sơ `ACCOUNT_COUNT` (M-2):**

- `count ≠ assigned` ⟹ upsert hồ sơ (`internalValue` _"N seats assigned on {observedOn}"_, `vendorValue` _"M accounts active at the vendor on {observedOn}"_,
  `evidenceOn = observedOn`); đã có hồ sơ **mở** ⟹ cập nhật hai giá trị + ngày bằng chứng (không dòng thứ hai).
- `count = assigned` và có hồ sơ mở ⟹ **vẫn cập nhật** hai giá trị (hồ sơ phản ánh số mới), **không tự đóng** (IT quyết).
- Đã có hồ sơ `DECIDED` cùng dòng với `evidence_on >= observedOn` ⟹ **không mở lại** (hành vi `upsertMany`, `vendor-account-review.repo.ts:54-62`);
  response `openDiscrepancyId = null`, `differs = true` — ghi trong OpenAPI. `observedOn` mới hơn ⟹ mở hồ sơ mới (`reopenedFromId`).
- Hai PUT đồng thời ⟹ một hồ sơ mở (khóa dòng thuê bao `FOR SHARE` + khóa mở duy nhất).

**5.2.3. `Suggestion` (I-7):** `{ count, observedOn, importId, sourceId, sourceName, scope: 'LINE' | 'APPLICATION' }` từ **import `COMPLETED` mới nhất** của một
nguồn `MEMBER_LIST` (chưa `retired`) cùng `applicationId` với gói của dòng. `count` = số định danh phân biệt của dòng `MATCHED`/`UNMATCHED`/`AMBIGUOUS`
(bỏ `INVALID`, `NOT_A_PERSON`); `observedOn` = `coverageTo`.
`scope = 'LINE'` khi **chỉ có đúng một** dòng thuê bao còn sống của ứng dụng là gói **K2** trong **cùng workspace** với dòng này (K1/K4 không tính — Members
của workspace Business không chứa tài khoản Plus cá nhân) **và** ứng dụng không có dòng K2 còn sống ở workspace khác (nguồn usage không gắn workspace);
ngược lại `'APPLICATION'` (FE ghi _"số của cả ứng dụng"_, IT chỉ ghi `MANUAL`). Không có roster ⟹ null.

### 5.3. Hồ sơ `ACCOUNT_COUNT` trong hàng `SBF-08`

- `GET /vendor-account-discrepancies?source=ACCOUNT_COUNT` (enum DTO thêm giá trị).
- Quyết định: DTO đã chỉ cho `FALSE_ALARM`/`OUT_OF_PROCESS` (`vendor-account-review.dto.ts:12`) — không thêm luật (M-3). `OUT_OF_PROCESS` ⟹ `OutOfProcessCase`
  có `identityKey` = khóa dự phòng `<vendor>:discrepancy:<id>` (`openCaseKeyOf`, `out-of-process-case.policy.ts:48-62`).
- Người quyết hồ sơ `ACCOUNT_COUNT` = IT phụ trách thuê bao của dòng `sourceRef` (đọc qua `catalog/public`); khác ⟹ 403 `VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE` (mới).
- **Finance xem (M-13):** đủ qua `GET …/vendor-account-count` (`openDiscrepancyId`, giá trị) + `GET /out-of-process-cases` (đã cho FINANCE); hàng đợi
  `vendorAccountDiscrepancyList` giữ chỉ `IT_ADMIN`.
- Không gửi thông báo (người nhập chính là người xử lý).

---

## 6. Phần 4 — Hồ sơ nguồn và seed (Q1 = A)

### 6.1. ChatGPT Business — **dữ liệu thật** (header đã kiểm bằng script trên file thật, không chép dữ liệu)

| Nguồn                                        | File thật                                                                         | Header (đúng thứ tự, đúng chữ)                                                                 | Ghi chú                                                                                                                                                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[THẬT] ChatGPT Business — Members`          | `active-members.csv` (5 dòng)                                                     | `name,email,role,seat_type`                                                                    | UTF-8 **có BOM**, CRLF (`core/csv.ts:146` bỏ BOM)                                                                                                                                                  |
| `[THẬT] ChatGPT Business — User leaderboard` | tên theo research: `leaderboard-users_workspace-<ws>_<from>-to-<to>.csv` (6 dòng) | `Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code` | không BOM, LF; `Tokens` số nguyên không phân cách. Bản tải về máy quan sát được đặt tên bằng gạch nối (`leaderboard-users-workspace-…`); **BE không đọc tên file**, seed dùng dạng research (M-12) |

```jsonc
// Members — MEMBER_LIST
{ "identifierType": "EMAIL", "reportShape": "AGGREGATE",
  "template": { "columns": { "identifier": "email" } },
  "timeZone": "Asia/Ho_Chi_Minh", "activityDefinition": "Thành viên đang giữ seat trong workspace ChatGPT Business tại ngày xuất (Identity & access › Members › Export CSV); không phải hoạt động",
  "definitionStrictness": "STRICT", "evidenceDirection": "POSITIVE_ONLY",
  "capabilities": { "memberList": true, "lastActivity": false, "eventDetail": false } }
// Leaderboard — ACTIVE_IN_WINDOW
{ "identifierType": "EMAIL", "reportShape": "AGGREGATE",
  "template": { "columns": { "identifier": "Email", "activityAmount": "Tokens" }, "activityThreshold": 0 },
  "timeZone": "Asia/Ho_Chi_Minh", "activityDefinition": "Tokens > 0 trong khoảng ngày đã chọn khi xuất (Analytics › Leaderboards › User leaderboard); chưa xác minh Tokens gồm cả Chat hay chỉ Codex (U15/K2)",
  "definitionStrictness": "LOOSE", "evidenceDirection": "POSITIVE_ONLY",
  "capabilities": { "memberList": false, "lastActivity": false, "eventDetail": false } }
```

Kết quả: ChatGPT chỉ G1/G2 + bằng chứng dương; seat ChatGPT `INSUFFICIENT_EVIDENCE` (`usage-gates.policy.ts:97-113`) — **không** G3/G4. Collector `CODEX` → cùng ứng dụng.

### 6.2. Hồ sơ từng ứng dụng v5 (research §3; danh tính giả = nhân viên v5 `@saoviet.example`; mọi nguồn `timeZone = Asia/Ho_Chi_Minh`)

| Ứng dụng v5      | File mẫu (research)                                                                                                                                                           | Nhãn                   | Hồ sơ nguồn                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Seed nhập?              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Microsoft 365    | §3.1 `m365-office365-active-user-detail-D30.csv` (24 cột Graph)                                                                                                               | HEADER CT              | `LAST_ACTIVITY`, định danh `User Principal Name`, cột hoạt động **`Exchange Last Activity Date`**, P&N, `LOOSE`, `maxHistoryDays: null`. `activityDefinition`: _"[MÔ PHỎNG] Ngày cuối người dùng có hoạt động chủ ý với hộp thư Exchange (Microsoft: 'most recent date … any intentional activity', không phụ thuộc kỳ D7–D180); chỉ cột Exchange được đọc — người không dùng thư công ty coi như không dùng bộ Microsoft 365"_                                                   | Có                      |
| Google Workspace | §3.3 `google-accounts-report.csv`                                                                                                                                             | SUY TỪ MÔ TẢ           | (không tạo nguồn)                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Chỉ sinh file           |
| Slack            | §3.4 NDJSON + biến thể Pro CSV                                                                                                                                                | HEADER CT / SUY        | — nhóm Liên lạc (`USAGE_SOURCE.COMMUNICATION_APP`)                                                                                                                                                                                                                                                                                                                                                                                                                                | Chỉ sinh file           |
| Zoom             | §3.5 JSON `/report/users`                                                                                                                                                     | HEADER CT              | — nhóm Liên lạc                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Chỉ sinh file           |
| Figma            | §3.6 `figma-activity-log.csv` `Event,Team member,Email,Date (UTC),Product,Team`                                                                                               | SUY TỪ MÔ TẢ           | `EVENT_LOG`, định danh `Email`, ngày `Date (UTC)`, loại `Event`: `Edited file`→`VALUE`, `Viewed file`→`PASSIVE`, `Signed in`→`AUTH_ONLY`; P&N `LOOSE` (QĐ-119a); `maxHistoryDays: 180` (thời gian lưu log **mô phỏng**; cửa sổ seed 120 ≤ 180). `activityDefinition`: _"[MÔ PHỎNG — suy từ mô tả của hãng] Sự kiện activity log của workspace; người không có sự kiện trong cửa sổ = không hoạt động — giả định log đầy đủ của workspace (U06: thời gian lưu log chưa xác minh)"_ | Có                      |
| Canva            | — (gói **Teams** không có báo cáo theo người; §3.7 là gói Enterprise)                                                                                                         | —                      | **không có nguồn**                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Không (không sinh file) |
| GitHub           | §2.7 People export (cột không có trong tài liệu) — `github-org-members.csv` `login,name,role,two_factor_enabled`                                                              | SUY TỪ MÔ TẢ           | `MEMBER_LIST`, định danh `login` (`USERNAME`); **xuất 10 ngày trước** ⟹ nguồn cũ (`STALE_SOURCE`, `usage-gates.policy.ts:101-104`)                                                                                                                                                                                                                                                                                                                                                | Có                      |
| Adobe            | §3.9 `adobe-admin-users.csv` (17 cột)                                                                                                                                         | HEADER CT (tên trường) | `MEMBER_LIST`, định danh `Email` — không trường hoạt động ⟹ chỉ G1/G2                                                                                                                                                                                                                                                                                                                                                                                                             | Có                      |
| Jira             | §3.10 `atlassian-export-users.csv` (`User ID,User name,Email,User status,Added to org,Org role,Last seen in Jira - saoviet-demo,Role - Jira - saoviet-demo,Group membership`) | HEADER CT              | `LAST_ACTIVITY` cột `Last seen in Jira - saoviet-demo`, định danh `Email`, P&N `LOOSE`; **hai biến thể** ô người chưa vào: trống (seed nhập) và `Never` (chỉ sinh file — xem trước báo `DATE_INVALID`, QĐ-119d)                                                                                                                                                                                                                                                                   | Có                      |
| ChatGPT          | §3.11 Members + Leaderboard với danh tính v5                                                                                                                                  | HEADER THẬT            | §6.1                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Có                      |

Luật sinh file: header đúng từng chữ như research; ID giả không theo định dạng người thật; ngày tính từ `ctx.today`; ghi file vào thư mục mẫu của seed **và** dùng
chính nội dung đó để upload (một nguồn sự thật).

### 6.3. SEED-TABLE §3.10 mới (gói này sửa sau khi đợt 8 vào `dev`)

| Trạng thái                       | N   | Bản ghi                                                                                                                                                                                                                                                                                                                                                                | Ai thấy                                                         |
| -------------------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Ghế **chưa từng dùng** (G3)      | 2   | ENG5·Jira (P11, ô `Last seen` trống), **ENGH·M365** (P01, ô `Exchange Last Activity Date` trống)                                                                                                                                                                                                                                                                       | ITA1; trưởng phòng ENG (ENGH tự quyết ghế của mình — `QĐ-104h`) |
| Ghế **không hoạt động lâu** (G4) | 3   | FINH·Figma 95 ngày (`Action`), **DESH·M365 79 ngày** (`Review`), FIN1·Jira 65 ngày (`Review`, miễn trừ 90 ngày)                                                                                                                                                                                                                                                        | ITA2/ITA1; FINH; DESH                                           |
| Bẫy luật bỏ qua                  | 4   | FIN1·Figma (ghế 5 ngày); CEO·Figma (định danh lạ `an.nguyen@saoviet-old.example`); 4 ghế GitHub (nguồn roster cũ 10 ngày ⟹ `STALE_SOURCE`); ghế ChatGPT Team (`INSUFFICIENT_EVIDENCE` — chỉ dương)                                                                                                                                                                     | ITA                                                             |
| Khuyến nghị đã quyết             | 2   | FINH·Figma `RECLAIM` (ân hạn 7 ngày) / FIN1·Jira `EXEMPT` 90 ngày (giữ `ghostDecisions` hiện có)                                                                                                                                                                                                                                                                       | FINH; IT                                                        |
| Nguồn usage nhà cung cấp         | 7   | `[MÔ PHỎNG] Microsoft 365 — Active User Detail (Graph)`, `[THẬT-header] Jira — Export users`, `[MÔ PHỎNG — suy từ mô tả] Figma — activity log`, `[MÔ PHỎNG — suy từ mô tả] GitHub — People export` (cũ), `[MÔ PHỎNG] Adobe — Export users`, `[THẬT] ChatGPT Business — Members`, `[THẬT] ChatGPT Business — User leaderboard`. Canva, Slack, Zoom, Google: không nguồn | ITA1/ITA2                                                       |
| Đối soát số tài khoản (QĐ-116k)  | 1   | ChatGPT Team: 2 quyền (ITA1, ENGH) vs Members 3 ⟹ 1 hồ sơ `ACCOUNT_COUNT` mở                                                                                                                                                                                                                                                                                           | ITA1; Finance xem                                               |

**Dữ liệu file (I-8, Q1-A):**

- **Ghế ChatGPT Team (P12):** thêm **1 ghế nền cho NV-ENGH** (P12 mua 3: nền 2 = ITA1, ENGH; còn trống 1). SEED-TABLE §2 dòng P12 _"Giữ"_ 1 → 2.
  ENG4 có Plus K1 (R39) — Leaderboard của workspace Business không chứa tài khoản Plus cá nhân ⟹ ENG4 không có dòng.
- **Members ChatGPT (3 dòng):** ITA1, ENGH, **ITA2** (tài khoản trong workspace không có quyền ghi ⟹ lệch QĐ-116k 3 vs 2). `role`: ITA1 `account-owner`, còn lại `standard-user`; `seat_type` `default`.
- **Leaderboard ChatGPT** (cửa sổ `today−7..today−1`): ITA1 `Tokens > 0`; ITA2 `Tokens = 0`; **ENGH vắng** (người giữ seat không có dòng — vắng ≠ không dùng, research §3.11).
- **M365 (8 người giữ nền, `seats.ts:15`):** DESH `Exchange Last Activity Date` = `today−80` (79 ngày không hoạt động ⟹ G4 `Review`); ENGH ô trống ⟹ G3; **mọi người giữ còn lại**
  (CEO, FINH, FIN1, ITA1, ITA2, ITA3) có ngày ≤ `today−3` (P&N: vắng ⟹ G3). Cửa sổ `today−120..today−1` (Graph ghi ngày cuối _"regardless of the selected
  time period"_ — research §2.1 — nên file D30 khai 120 ngày vẫn hợp lệ). Nhóm M365 trong v5 là _Văn phòng & cộng tác_, không phải _Liên lạc_.
- **Jira:** ITA1 `today−1`, ENGH `today−3`, FIN1 `today−66`, ENG5 trống (G3); cửa sổ `today−120..today−1`.
- **Figma:** FINH `Edited file` `today−96`; ENG4 `today−4`; ITA2 `today−2`; FIN1 `today−3`; định danh lạ `today−100`; cửa sổ `today−120..today−1`.
- **GitHub:** roster 4 `login` của ENGH, ENG4, ITA1, ENG5, `coverageFrom = coverageTo = today−10`. `login` không khớp email ⟹ seed gắn danh tính bằng
  `usageUnmatchedIdentityResolve` (FR-4.6); hồ sơ `UNMATCHED_IDENTITY` còn mở sau khi gắn thì **để mở** (demo `SBF-08`) và ghi vào SEED-TABLE.
- **Adobe:** roster DESH, ITA2 (cả hai giữ seat ⟹ không G1/G2 mới); `coverageFrom = coverageTo = today−1`.
- **Ứng viên G3 M365:** chọn **NV-ENGH** (phòng ENG có trưởng phòng; NV-ITA2 thuộc ITO chưa có trưởng phòng — đường chuyển khuyến nghị khác; NV-ITA3
  nghỉ việc ⟹ cổng bàn giao). Owner có thể đổi sang ITA2.

### 6.4. Bước seed

Trong `src/cli/seed/steps/usage.steps.ts` (tái dùng `ctx.api.call/upload`, idempotent như `oneImport`; hồ sơ theo _profile_, không còn mẫu chung
`email,last_active_date`):
`usage.sources` (7 nguồn §6.3) → `usage.imports` → `usage.identity-resolve` (mới: 4 login GitHub) → **`usage.vendor-account-count`** (mới: IT phụ trách
ChatGPT `GET …/vendor-account-count` ⟹ `suggestion.scope === 'LINE'` ⟹ `PUT basis MEMBER_IMPORT` ⟹ `openDiscrepancyId ≠ null`) → `rules.first-run` (giữ)
→ `ghost.decisions` (giữ). Chạy lại ⟹ mọi bước mới `present`.

---

## 7. QĐ cần ghi (số tạm `QĐ-TV*`, Owner đánh số — sổ tới `QĐ-120`, `QĐ-121+` đã có hàng đợi khác)

| Mã tạm | Nội dung                                                                                                                                                                                                                                                                                                                                                                                       | Sửa/làm rõ                                                  |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| QĐ-TV1 | **ChatGPT Business lên tầng A — dữ liệu thật**: Members CSV (`MEMBER_LIST`) + User leaderboard CSV (`ACTIVE_IN_WINDOW`, `Tokens > 0`); gói Business **không có API**; chỉ G1/G2 + bằng chứng dương; G3/G4 cho ChatGPT để sau (ghép roster cùng ngày + kiểm U15)                                                                                                                                | sửa `QĐ-21`, bổ sung `QĐ-119a`                              |
| QĐ-TV2 | Kiểu dòng **hoạt động trong cửa sổ**: cột số > ngưỡng ⟹ _có dùng trong [from, to]_, lưu cửa sổ, ngày cuối thận trọng = `to` cho luật và KPI, chỉ dương, không vào số ngày/bao phủ theo ngày; chỉ CSV; đổi nghĩa dòng của nguồn bị khóa khi đã có import; giới hạn: board/khuyến nghị hiện `to` như ngày thường (chưa có ứng dụng demo nào có cả nguồn P&N và nguồn cửa sổ); không áp `QĐ-119d` | bổ sung `FR-4.2`, `FR-4.10`, `FR-4.11`; làm rõ `QĐ-119d`    |
| QĐ-TV3 | Nhập Members như **nguồn usage `MEMBER_LIST`** được phép; `QĐ-114v` chỉ cấm luồng import danh sách tài khoản riêng của `SBF-08` (`FR-6.3(a)` _"…hoặc nguồn usage"_); ô QĐ-116k có **gợi ý** từ import roster đã xác nhận khi gợi ý thuộc đúng một dòng K2 của workspace, IT vẫn là người ghi. Giới hạn: roster trên ứng dụng có nguồn P&N làm người không dùng thành _có xuất hiện_            | làm rõ `QĐ-114v`, `QĐ-116k`; BRD dòng 155, 188, 395         |
| QĐ-TV4 | **Tool giữ nguyên** (Tool-service `7a436aa`): BE thích nghi wire hiện tại; **usage theo tài khoản chỉ hiển thị tại máy**, BE lấy usage theo người từ file vendor; collector vẫn gán theo người giữ máy, chỉ dương                                                                                                                                                                              | ghi giới hạn cạnh `QĐ-101c`, `FR-4.14a`; `QĐ-74b` không đổi |
| QĐ-TV5 | Chu kỳ gửi: **ít nhất mỗi tuần, cho phép hằng ngày hoặc theo lượt người dùng xác nhận**; lô ≤ 14 ngày (Tool gửi ≤ 7)                                                                                                                                                                                                                                                                           | sửa `QĐ-101a`                                               |
| QĐ-TV6 | Hồ sơ `SBF-08` mức dòng thuê bao từ ô QĐ-116k: _Báo nhầm_ hoặc _Ngoài quy trình_; người ghi và người quyết = IT phụ trách thuê bao; so với số quyền ngày quan sát (gồm quyền đang thu hồi)                                                                                                                                                                                                     | hiện thực `QĐ-116k`, `QĐ-116bd`                             |
| QĐ-TV7 | Cấu hình trình diễn `MF-5` v5 (theo Q1 = A): M365 đọc cột **Exchange**; Figma P&N từ activity log với giả định log đầy đủ của workspace; GitHub/Adobe roster (G1/G2), GitHub roster cũ để trình diễn nguồn quá hạn; Canva Teams không nguồn                                                                                                                                                    | bổ sung `QĐ-119a`, `QĐ-119e`                                |

---

## 8. Phối hợp với gói notify-clarity

`docs/reviews/packages/notify-clarity-2026-12-02/PLAN.md`: không migration, không đổi OpenAPI, sở hữu `notifications/inbox/*`, `notification-labels.types.ts`,
`optimization/usage-rules/usage-stale-notice.service.ts`, chỉ sửa dòng ở `ghost-seat-g3-g4.integration-spec.ts`. Gói này **không** chạm các file đó (A6).
Điểm chung: `Docs/Figma UI-UX/API-Integration/changes/CHANGELOG.md` và `catalog/errors.md` — chỉ thêm dòng, gói vào sau rebase.

## 9. Lệnh

```bash
pnpm install --frozen-lockfile
pnpm prisma:validate && pnpm prisma:generate
pnpm typecheck
pnpm exec eslint <file đã đổi>
pnpm arch:check
pnpm rules:check
pnpm test:gates
pnpm jest <đường dẫn spec đơn vị>                       # unit (testRegex src/.*\.spec\.ts$)
gh workflow run ci.yml --ref feat/tool-vendor           # integration/http: chỉ trên CI GitHub (be-quick-check mục 7)
pnpm openapi:export && git --no-pager diff --stat openapi.json
```

Integration local (`pnpm jest --config ./test/config/jest.integration.cjs <file>`, cần DB + global setup) **chỉ khi Owner cho phép** (memory
`feedback_no_test_runs_without_asking`, `feedback_ci_runs_full_tests`).

## 10. Cấu trúc

```text
src/modules/usage/vendor-source/          → template, policy (rowMeaning, luật ACTIVE_IN_WINDOW, khóa IN_USE), DTO
src/modules/usage/vendor-import/          → parse (csv, json, judgeAgainstWindow), types, row cells, repo (window_from, supersede), people (NO_ASSIGNMENT)
src/modules/usage/usage-overview/         → employee/overview reads (bỏ ngày cửa sổ, lastActiveWindow, activeWindows)
src/modules/usage/vendor-account-count/   → MỚI: controller, service, policy, repo, dto, errors, http-errors
src/modules/usage/vendor-account-review*/ → nguồn ACCOUNT_COUNT
src/modules/licensing/public/             → assignedOnLine
src/modules/audit/action-catalog/audit-action-catalog-core.types.ts → VENDOR_ACCOUNT_COUNT.RECORDED
src/infrastructure/database/database-role-judgement.ts → RUNTIME_TABLE_EXCEPTIONS
prisma/models/usage.prisma; prisma/migrations/2026122000…
test/integration/usage/*.integration-spec.ts; spec đơn vị cạnh file
src/cli/seed/** ; docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md (§2 P12, §3.10)
```

## 11. Chiến lược test

- Đơn vị (`pnpm jest <path>`): template policy (+ khóa IN_USE ở service spec), parser (ngưỡng, rỗng, sai số, JSON từ chối, không `AUTH_ONLY`), suggestion policy
  (K2/K1, workspace), values policy, kiểm ngày tổ chức 23:30 UTC (`OBSERVED_IN_FUTURE` không bắn khi là "hôm nay" giờ VN), seed generator (header).
- Integration (CI GitHub): wire Tool; CHECK migration + ma trận vai; import Leaderboard ⟹ ngày + cửa sổ + finding + supersede chứa trọn; employee usage không ngày giả;
  PUT/GET ô QĐ-116k + hồ sơ; quyết định `ACCOUNT_COUNT`.
- Mỗi luật mới có spec **khẳng định `error.code`**. Test cũ chạm: chỉ sửa khi luật mới đổi kỳ vọng, ghi `FIX-TEST-tool-vendor.md`.

## 12. Ranh giới

- **Luôn:** failing test trước (trừ spec khóa wire T1); giữ `QĐ-101i`; không chép email/tên thật vào repo; migration qua skill `create-migration`.
- **Hỏi trước:** đổi ứng viên G3 M365 (ENGH ↔ ITA2); đổi tên gói ChatGPT "Team" → "Business" (không làm trong gói này); chạy integration local.
- **Không bao giờ:** sửa `Code/Tool-SEP`; đổi 4 route thiết bị theo hướng làm Tool hiện tại bị từ chối; làm nguồn `ACTIVE_IN_WINDOW` kết luận _không dùng_;
  tự đóng hồ sơ `SBF-08`; push `dev`/`main`.

## 13. Tiêu chí hoàn thành

1. Spec wire Tool xanh trên CI: body kiểu Tool 200/201 `ACCEPTED`/`UNCHANGED`; mã 401/403/404/429 đúng chữ Tool ánh xạ.
2. Runbook chạy thật một lượt: `be-enroll` → `be-upload` `ACCEPTED ≥ 1` → chạy lại: ngày đã qua `UNCHANGED`; exit 4 khi dừng thu thập.
3. Import Leaderboard mẫu: dòng `Tokens > 0` ⟹ đúng một `usage_activity_days` `basis ACTIVE_IN_WINDOW`, `window_from` = đầu cửa sổ, `activity_date` = cuối; `Tokens = 0` ⟹ 0 dòng, không `AUTH_ONLY`.
   Nhập lại cùng cửa sổ ⟹ import cũ bị thay; chồng một phần ⟹ giữ cả hai.
4. `GET /employees/{id}/usage-software/{appId}`: `activeDates` không chứa `window.to`; `activeWindows` có cửa sổ; danh sách có `lastActiveWindow`.
5. `evidenceFor` vẫn thấy `window.to` trong `activeDates` (luật thận trọng) — phủ định khuyến nghị không đổi.
6. Nguồn `activityAmount` + P&N ⟹ 422 `USAGE_SOURCE.TEMPLATE_INVALID` `reason ACTIVE_IN_WINDOW_POSITIVE_ONLY`; PATCH đổi `rowMeaning` khi đã có import ⟹ 409 `USAGE_SOURCE.IN_USE` `fields ['template']`.
7. `PUT …/vendor-account-count` lệch ⟹ 201 + 1 hồ sơ `ACCOUNT_COUNT` mở; ghi lại ⟹ vẫn 1 hồ sơ; IT khác ⟹ 403 `VENDOR_ACCOUNT_COUNT.NOT_RESPONSIBLE`; `MEMBER_IMPORT` khi `scope APPLICATION` ⟹ 422 `SUGGESTION_NOT_FOR_LINE`.
8. `GET …/vendor-account-count` trả `suggestion` (`scope LINE` trên dữ liệu ChatGPT Team K2 + Plus K1); Finance đọc được.
9. Seed v5 chạy hai lần: lần hai mọi bước mới `present`; G3/G4 đúng bảng §6.3; header mọi file khớp research từng chữ.
10. `pnpm typecheck`, lint file đổi, `arch:check`, `rules:check`, `test:gates`, `pnpm jest` các spec đơn vị đổi xanh; CI GitHub full xanh; `openapi.json` đổi đúng §4–§5; tài liệu FE cập nhật.

## 14. Câu hỏi mở

Không còn câu hỏi chặn. Q1 đã chốt **A** (tinh chỉnh theo review §4). Điểm cần Owner **xác nhận lại** (không chặn code BE, chặn T14):

- **M365 đọc cột `Exchange Last Activity Date`.** BRD `FR-1.8`/`ADR-10` coi _thư điện tử_ là nhóm Liên lạc, **mặc định không thu** dữ liệu hoạt động
  (BRD dòng 354, 1881, 1939); research §2.1 và ví dụ FE `examples/mf5-usage-demo/07-usage-source-m365.json` chọn OneDrive vì lý do này. BE **không** chặn
  (ứng dụng M365 ở nhóm _Văn phòng & cộng tác_), nhưng đọc ngày cuối của hộp thư có thể bị coi là thu hoạt động của dịch vụ thư. Mặc định gói này làm theo chỉ
  đạo (Exchange) và ghi QĐ-TV7; nếu Owner đổi sang `OneDrive Last Activity Date` + `LOOSE` thì chỉ đổi hồ sơ nguồn và dữ liệu file (T14), không đổi code.

---

## 15. Thay đổi sau review (`REVIEW-opus.md`)

| Mục review     | Đã sửa ở                   | Tóm tắt                                                                                                                                                                                                                                                                |
| -------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I-1            | §4.5, PLAN (bỏ T7 cũ)      | Giữ `window.to` trong `EmployeeEvidence.activeDates` cho luật/phủ định; cửa sổ chỉ là dữ liệu hiển thị ở màn usage theo người                                                                                                                                          |
| I-2            | §4.3, PLAN T5              | Ngày cửa sổ sinh ở `judgeAgainstWindow`; `shapeRow` chỉ kiểm số + gắn cờ; không `AUTH_ONLY` cho nguồn cửa sổ                                                                                                                                                           |
| I-3            | §2 A7, §5.1, §5.2.1        | Bỏ CHECK `observed_on`; service kiểm `OBSERVED_IN_FUTURE` theo ngày tổ chức; test 23:30 UTC                                                                                                                                                                            |
| I-4            | §4.1, PLAN T4              | Khóa đổi `rowMeaning` khi có import `COMPLETED` (409 `USAGE_SOURCE.IN_USE` `['template']`)                                                                                                                                                                             |
| I-5            | §4.4, PLAN T6              | Supersede ngày cửa sổ khi cửa sổ mới chứa trọn cũ; lọc theo basis của ngày                                                                                                                                                                                             |
| I-6            | §5.1, PLAN T3              | `RUNTIME_TABLE_EXCEPTIONS` + spec; trigger chặn UPDATE/DELETE/TRUNCATE                                                                                                                                                                                                 |
| I-7            | §5.2.1 #8, §5.2.3, PLAN T9 | Phạm vi gợi ý chỉ đếm dòng K2 cùng workspace (thêm: không có K2 ở workspace khác); `MEMBER_IMPORT` khi `scope ≠ LINE` ⟹ 422 `SUGGESTION_NOT_FOR_LINE`                                                                                                                  |
| I-8            | §6.3, §12, PLAN T13        | Liệt kê người giữ seat/Members/Leaderboard; thêm ghế nền Team cho ENGH; gói sở hữu SEED-TABLE sau đợt 8                                                                                                                                                                |
| I-9            | §9, §11, §13, PLAN         | Unit `pnpm jest <path>`; integration chỉ trên CI GitHub                                                                                                                                                                                                                |
| I-10           | §1, §4.5, PLAN             | Bỏ T7b và cột `ghost_seat_seat_states.last_active_window_from`; không hiển thị cửa sổ trên board/bản chụp                                                                                                                                                              |
| M-1            | §5.1, §5.2                 | So với số quyền ngày `observedOn`, gồm quyền đang thu hồi                                                                                                                                                                                                              |
| M-2            | §5.2.1 #5, §5.2.2          | `OBSERVED_BEFORE_CURRENT`; không mở lại hồ sơ đã quyết cùng/sau ngày; bằng nhau vẫn cập nhật giá trị hồ sơ mở                                                                                                                                                          |
| M-3            | §5.3                       | Bỏ luật `DECISION_NOT_ALLOWED`; `identityKey` = khóa dự phòng                                                                                                                                                                                                          |
| M-4            | §5.2, PLAN T8              | Audit action vào `audit-action-catalog-core.types.ts` (gate)                                                                                                                                                                                                           |
| M-5            | §2 A1, PLAN Bước 0         | Chỉ `ls prisma/migrations \| tail`                                                                                                                                                                                                                                     |
| M-6            | §4.4                       | Chỉ lưu `window_from`                                                                                                                                                                                                                                                  |
| M-7            | §4.2                       | `judgeAggregateShape` + thứ tự `limitationOf`                                                                                                                                                                                                                          |
| M-8            | §4.5                       | Cửa sổ hẹp nhất khi trùng `to`; khử trùng `(from, to)`                                                                                                                                                                                                                 |
| M-9            | §4.5                       | KPI-3 chấp nhận `window.to` (thận trọng)                                                                                                                                                                                                                               |
| M-10           | §4.6, QĐ-TV3               | Ghi giới hạn roster + P&N                                                                                                                                                                                                                                              |
| M-11           | §4.6, QĐ-TV3, PLAN T16     | BRD dòng 155, 188, 395 cần đồng bộ                                                                                                                                                                                                                                     |
| M-12           | §6.1, §6.2                 | Canva không nguồn; tên file Leaderboard theo research                                                                                                                                                                                                                  |
| M-13           | §5.3                       | Finance xem qua GET ô + hồ sơ ngoài quy trình là đủ                                                                                                                                                                                                                    |
| M-14           | §5.2.1 #2–#3               | Kỳ `CANCELLED/EXPIRED` ⟹ `LINE_CLOSED`; thuê bao chưa có IT phụ trách ⟹ 403                                                                                                                                                                                            |
| W-a, W-b, W-c  | §3.2, §3.3, §13            | Bỏ ca `NOT_IN_ALLOWLIST` khỏi spec wire; runbook exit 2 sau usage; kỳ vọng `UNCHANGED` chỉ ngày đã qua                                                                                                                                                                 |
| Q1 (Owner = A) | §6.2–§6.4, QĐ-TV7          | Tách hai ca DESH (DESH·M365 G4, ENGH·M365 G3), M365 có dòng gần cho mọi người giữ khác; GitHub `STALE_SOURCE` = roster cũ 10 ngày; Figma P&N với giả định log đầy đủ, cửa sổ ≤ lưu giữ mô phỏng; M365 cột Exchange; Canva không nguồn; múi giờ seed `Asia/Ho_Chi_Minh` |
