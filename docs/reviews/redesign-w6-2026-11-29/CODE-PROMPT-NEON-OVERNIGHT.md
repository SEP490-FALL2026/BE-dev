# Prompt dán sẵn — Neon, đợt 6 rút gọn, chạy qua đêm (29/11/2026)

> Dán khối dưới vạch vào **một** phiên Neon. Codex làm đợt 5 (BE) song song trên nhánh khác (không sửa file của nhau trừ file gộp — mục 4).

---

Trả lời bằng **tiếng Việt**; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code **đợt 6 rút gọn** của BE SaaS-Sentry (NestJS 11 + Prisma 7 + PostgreSQL), **một mình, tuần tự, qua đêm, chế độ tự quyết**. Repo
`D:/FPT/FALL2026/Code/BE-dev-software-license-management` (`<R>`). Đợt này **không tách route** — chỉ các việc ở SPEC 2.0.

## 0. Skill Preflight (trước mọi việc và sau mỗi lần compact)

Đọc đủ `SKILL.md`: `superpowers:executing-plans`, `superpowers:test-driven-development`, repo `.claude/skills/be-quick-check/SKILL.md`,
`superpowers:verification-before-completion`. Liệt kê skill đã đọc ở đầu mọi báo cáo.

Đọc trong repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md`, `docs/rules/api-contract.md`, `test/README.md`.
Thư mục việc `docs/reviews/redesign-w6-2026-11-29/`: đọc trọn **`SPEC.md`** (bản **2.1**), **`PLAN.md`** (bản **2.1**, gồm §8 LUẬT CỨNG 1–24 và §3.2 hai ngoại lệ đích danh),
**`QUESTIONS.md`**. LUẬT CỨNG 1–22 ở `docs/reviews/redesign-w4-2026-11-25/CODE-PROMPT.md` áp nguyên văn (thay "orchestrator" bằng "chính bạn"); PLAN §8 là bản đã chỉnh cho đợt này
(LUẬT 4 có hai ngoại lệ, LUẬT 23–24 mới) và **thắng** khi lệch. Thư mục `archive/` chỉ để tham chiếu — **không làm** việc trong đó. Đợt này chỉ có **ba route mới**
(`auditActionList`, `policyDocumentGet`, `accessRequestTimingSummaryGet`); số operation cuối **482**.

## 1. Chuẩn bị

```bash
R=D:/FPT/FALL2026/Code/BE-dev-software-license-management
git -C $R fetch origin
git -C $R --no-pager log -1 --format=%h origin/docs/redesign-w6-spec    # nhánh tài liệu; SPEC KHÔNG nằm trên origin/dev (không đòi) — nhánh này phải có SPEC bản 2.1, không ⟹ DỪNG
git -C $R worktree add -b feat/redesign-w6l D:/FPT/FALL2026/Code/w6l origin/dev
cd D:/FPT/FALL2026/Code/w6l && git merge --no-ff origin/docs/redesign-w6-spec -m "docs: bring wave-6 lite spec into the code branch"
grep -n "bản 2.1" docs/reviews/redesign-w6-2026-11-29/SPEC.md | head -2    # phải có ⟹ không có thì DỪNG
pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
git push -u origin feat/redesign-w6l
```

Ghi `docs/reviews/redesign-w6-2026-11-29/PROGRESS-w6l.md` (gói → sha → ca SPEC → lệnh kiểm + số thật → CI). Tự chốt ghi `OVERNIGHT-DECISIONS-w6l.md`
(`D-n`, không bao giờ trái QĐ hay `W6A-*` còn áp; mỗi D-n: câu hỏi, chọn gì, vì sao, file:line).

## 2. Thứ tự gói (một nhánh, gộp làn A + B + giai đoạn 2 của PLAN)

**G0 → C-PAR → C-AUD → C-POL → C-KPI2 → C-K3 → [Kiểm gộp] → M-MSG.** (PLAN §7. Bước J "điều phối gộp" của PLAN cũ thành bước **Kiểm gộp** do chính bạn làm trước M-MSG.)

- Mỗi gói theo khuôn PLAN §5: đọc gói + ca SPEC, test đỏ trước (unit; integration/http **chỉ viết**, không chạy ở máy), code, bộ kiểm nhanh (PLAN §4),
  tự review diff với SPEC, commit (`feat(…): … (redesign W6L <gói>)`), ghi PROGRESS. Migration (C-PAR) theo `docs/rules/database-business.md`, cột
  nullable, không sửa migration đã có; tên **`20261213000000_w6_parameter_change_reason`** (dải đợt 6 `20261213…`; đợt 5 dùng `20261215…`).
- **Số operation — mỗi gói thêm route tự đặt số** ở `test/http/platform/openapi-presentation.http-spec.ts:292` (`expect(operations).toHaveLength(…)`) cùng một dòng lịch sử:
  C-AUD **480**, C-POL **481**, C-KPI2 **482**; các gói khác không đổi số. Lệch ⟹ dừng gói.
- **Hai ngoại lệ đích danh của LUẬT 4 (không hơn):** (a) C-PAR sửa `test/support/api-collection-registry-exceptions.ts:54`: `itemProperties` của mục `operatingParameterHistory`
  thành `['changedByAppUserId','from','reason','until','value']` — **sắp xếp** (gate đòi sắp xếp); không thêm mục, không đổi trường khác; (b) C-K3 xóa đúng hai dòng
  `'PLAN.PROVISIONING_TYPE_NOT_SUPPORTED'` ở `test/support/openapi-example-route-codes-catalog.ts:25` (`applicationCreate`) và `:140` (`planCreate`); **giữ `:182`** (`planUpdate`).
  Mọi file registry/manifest khác: chỉ **thêm** dòng vào mảnh `-redesign-w6` do G0 tạo.
- **C-AUD — gate danh mục:** vùng quét **đích danh** theo SPEC §7.1 (thuộc tính `action:` + bảng `AUDIT_ACTION_CALLEES` với tên hàm, tệp, vị trí tham số + ternary/hằng đã biết;
  dùng trình phân tích `typescript`); **không** quét chuỗi `'X.Y'` trần (52 literal `action:` ngoài spec, phần lớn action truyền theo vị trí; ~370 chuỗi `X.Y` khác là mã lỗi/khóa). Mỗi
  mục danh mục có `resourceTypes` (đầu = loại chính). Thêm hàm dựng sự kiện mới mà không có dòng ở bảng ⟹ gate đỏ.
- **C-POL:** `POLICY.NOT_PUBLISHED` là **409** (không 404); thêm ca integration DB `test/integration/policies/policy-document-published-only.integration-spec.ts` (chỉ bản đã xuất bản).
- **C-KPI2:** hàm trung vị chung mới `medianOfSeconds` ở file mới (`medianSeconds` cũ chỉ đọc `totalSeconds` + `countedInKpi`, giữ nguyên); `RequestTimingService` thêm phụ thuộc `AuditApi`,
  `TransactionRunner`, `OrganizationReadApi`; loại `SERVICE_ACCOUNT`; Request tiếp tục lọc theo lần duyệt cuối; `STEP_NOT_REQUIRED` đếm riêng `requesterBecameHeadSteps` (SPEC §7.4).
- **C-K3:** `K3` chỉ bỏ ở enum đầu vào (tách const ở `plan.dto.ts`; `assessment.dto.ts:105`); response giữ + mô tả; `request-ticket.dto.ts:52` là **đầu ra** (chỉ thêm mô tả); tách
  `SHAPE_EXAMPLES`/`INVALID_DESCRIPTION` ở `plans.controller.ts:42-70` (`planUpdate` còn ném `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED` cho gói `K3` cũ); `operationId` của assessment là
  `accessRequestAssessmentSave`.
- **Kiểm gộp (trước M-MSG, PLAN §7):** `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`; `pnpm test:gates` (chạy lại gate danh mục audit + gate collection); grep mã nội bộ ở
  `openapi.json`; đếm `"K3"` trong enum `requestBody`/query = 0; `CI=true pnpm test -- src/cli/seed` xanh; số operation 482.
- Đột biến ở luật chính (gate danh mục audit, `reason` bắt buộc, chỉ bản chính sách đã xuất bản, cách tính KPI-2): chạy tay, ghi PROGRESS,
  **`git restore`**, chạy lại xanh, `git status -s` rỗng trước commit.
- Sau bước **Kiểm gộp** (trước M-MSG): push, `gh workflow run ci.yml --ref feat/redesign-w6l`, phân loại **từng tên test + thông điệp** so với nền `dev` `46116992628`
  (637 đỏ / 108 file): 0 đỏ mới, spec mới xanh. Sau M-MSG chạy CI lần nữa.
- **M-MSG — tác động bạn phải xử lý:** bảng tra theo `code` ⟹ mã chung (`VALIDATION_ERROR`, `AUTHORIZATION.FORBIDDEN`, 401, 503, 400/413/415/429 gồm `HTTP_TOO_MANY_REQUESTS`) ra tiếng Việt
  trên **mọi** route khi `Accept-Language: vi` **hoặc không header** (mặc định `vi` — `request-locale.decorator.ts:6`; `OQ-W6-20` câu con: mặc định theo Owner W6A-MSG, ghi `D-n` _cần Owner_).
  Tìm test phải đổi bằng grep theo **câu tiếng Anh** của các mã trong phạm vi (SPEC §10.1), không chỉ `error.message`; danh sách đã biết phải có mặt: `test/http/data-import/employee-imports.http-spec.ts`,
  `seat-baseline.http-spec.ts`, `test/integration/data-import/employee-import-wire-http…:292-330`, `test/integration/personnel/department-member-read…`, `test/support/saas-issue-harness.ts`,
  `test/integration/identity-access/role-grant-constraints…`, `drop-approval-role-holders-migration…`, `test/integration/licensing/device-activation-constraints…`, spec trong
  `src/infrastructure/http/` (filter, `api-response-examples`, `openapi-rate-limit`, `openapi-request-parser`), `src/cli/seed/demo-api-client.spec.ts`. Đổi theo SPEC (giữ `code`; gửi
  `Accept-Language: en` hoặc đổi sang câu tiếng Việt có căn cứ), liệt kê trong PROGRESS; đỏ do test cũ lỗi thời không liên quan ⟹ một dòng ở `FIX-TEST-w6l.md`, không nới test.
  Số test cũ phải đổi vượt xa danh sách ⟹ dừng M-MSG (mục 3), ghi `D-n` đề xuất mặc định tiếng Anh khi thiếu header.

## 3. Dừng một gói (không dừng cả đêm)

Gói hỏng sau 2 vòng, cần file ngoài phạm vi gói, hoặc SPEC im lặng ở chỗ đổi luật nghiệp vụ ⟹ `git diff > "D:/FPT/FALL2026/NOTE MD/neon-w6l-<gói>.patch"`,
`git restore` đúng file của gói, ghi PROGRESS "dừng — lý do", chuyển gói kế nếu không phụ thuộc. Không commit code đỏ.

## 4. File chung với đợt 5 (Codex làm song song nhánh `feat/redesign-w5a`)

PLAN §3.4 (SPEC đợt 5 bản 1.8 đã rút gọn; số operation hai đợt cộng lại **485**): `src/modules/operating-parameters/**`, `src/cli/seed/steps/ai.steps.ts`, `test/support/ai-summary-harness.ts`,
danh mục audit + gate, `test/http/platform/openapi-presentation.http-spec.ts`, `test/support/api-coverage-manifest*.ts`, `test/support/api-collection-registry-*.ts`, `openapi-example-*`,
`src/modules/requests/request-ticket/request-ticket.dto.ts`, `src/modules/catalog/plan/**`, `src/modules/requests/README.md`, `docs/generated/*`, `openapi.json`, `prisma/migrations/*` ⟹ **chỉ
thêm/sửa dòng của việc mình**, không xóa/"dọn" dòng có sẵn (trừ hai ngoại lệ đích danh ở mục 2). **Không chạm** `test/gates/module-graph.gate-spec.ts` (`PUBLIC_CONTRACT_EXPORTS`),
`scripts/arch/tiers.cjs`, bảng `purchase_invoices`, `requests/purchase-invoice/**` (đợt 5 sửa hoặc đọc). Khung thông điệp vi/en (M-MSG) phải cho phép mã mới đăng ký thêm mà không sửa file khung.
Điều phối gộp hai nhánh sáng mai.

## 5. Không được làm

Không merge/rebase nhánh khác (trừ bước 1); không vào `dev`/`main`; không mở PR; không tách route hay bỏ route nào; không chạy full test/Docker/seed/
migration ở máy; không sửa tay `openapi.json`/`docs/generated/*`; không `git stash`; không nới test/gate/manifest/registry (ngoài đúng hai ngoại lệ ở mục 2); không co-author; không ghi Owner đã duyệt.

## 6. Báo cáo cuối (ghi đè `D:/FPT/FALL2026/NOTE MD/logs.txt`)

Skill đã đọc; bảng gói → sha → ca SPEC → lệnh kiểm + số pass/fail thật; bảng đột biến; run CI (link) + phân loại từng test; D-n; gói dừng + lý do +
patch; danh sách test `error.message` đã sửa; câu "Full test chỉ chạy trên CI GitHub". Không viết câu nào chưa kiểm bằng lệnh. Rồi **dừng**.
