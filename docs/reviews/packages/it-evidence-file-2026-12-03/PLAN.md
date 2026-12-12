# PLAN 2.3 — Bằng chứng của IT Admin: tệp bắt buộc (it-evidence-file)

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (một chat Sonnet tuần tự, memory `feedback_code_pipeline_sonnet`) hoặc
> `superpowers:subagent-driven-development`; mỗi task code đọc `superpowers:test-driven-development` + `agent-skills:incremental-implementation`; migration theo
> `/create-migration`; kiểm nhanh BE bằng skill `be-quick-check`; cuối gói `agent-skills:code-review-and-quality` + **một** reviewer Opus độc lập
> (memory `feedback_opus_review_budget`). Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`,
> `superpowers:verification-before-completion`. Bản 2.0 áp `REVIEW-opus.md` (xem `REVIEW-APPLIED.md`).

**Goal:** 31 chỗ IT Admin ghi bằng chứng/kết quả (24 route) đòi ≥ 1 tệp, chữ tùy chọn, thiếu tệp trả `EVIDENCE_FILE_REQUIRED`.

**Architecture:** lỗi + hàm kiểm ở `src/core/evidence/`, ánh xạ ở `src/infrastructure/http/errors/evidence-errors.ts`; chủ tệp mới là cặp cột
`evidence_owner_kind/evidence_owner_id` trên `document_attachments` với `CatalogApi.attachEvidence`; mỗi service gọi `requireEvidenceFiles` trong giao dịch sau
kiểm khung rồi gắn tệp; migration chỉ thêm và nới.

**Tech Stack:** NestJS + zod, Prisma + SQL tay, Jest (unit/http/gates local; integration/e2e/flows trên CI GitHub).

**Spec:** `SPEC.md` 2.3 cùng thư mục (áp `REVIEW-opus.md` lượt 1–3). **Owner chốt 03/12** (`coordinator/2026-12-03/DECISIONS.md:41`): D-1, D-2 hẹp, D-5, D-6 hẹp; **D-3 đổi — sửa dữ liệu nhập sai cũng bắt buộc tệp**; task chịu ảnh hưởng ghi `[D-n]`.

## Global Constraints

- Nhánh `feat/it-evidence-file` từ `origin/dev` (≥ `2879dc1a5`); push nhánh lane được, **không** push `dev`/`main`.
- Commit `feat(evidence): … (it-evidence Tn)`, `test(evidence): …`, `feat(seed): …`.
- Mã: `EVIDENCE_FILE_REQUIRED` 422 `details { field, purpose, maxFiles }`; `EVIDENCE_FILE_INVALID` 422 `details { problem }` (chủ mới). `message` thô = bản en
  (`At least one evidence file is required (at most {maxFiles}).`); vi `Cần đính kèm ít nhất một tệp bằng chứng (tối đa {maxFiles} tệp).`
- ≤ 3 tệp/lần mọi mục đích bằng chứng; ca ngoài quy trình 20/ca tổng. Mục đích mới chỉ `IT_ADMIN`, nhận PDF/PNG/JPEG/WebP.
- Mỗi luật mới có spec assert `error.code` (+ `details`); không đổi nghiệp vụ ngoài SPEC; spec cạnh file (memory `feedback_code_prompt_guard_rules`).
- Migration `20261222000000/…100/…200` phải lớn hơn migration cuối của `dev` lúc rebase (gói tool-vendor dùng `20261220…`); chỉ thêm/nới; CHECK viết lại từ
  `pg_get_constraintdef` + đếm anchor = 1 (khuôn `20261110020200_…/migration.sql:14-33`); không sửa migration cũ, không `GRANT`.
- Kiểm local: `pnpm typecheck` · `pnpm exec eslint <file>` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm test:http` · `pnpm jest <spec>`.
  Integration/e2e/flows **chỉ trên CI** (`gh workflow run ci.yml --ref feat/it-evidence-file`).
- **Phát hành:** mặc định một đợt BE + FE. Nếu FE chậm: expand-contract — mỗi task tính năng có **Step "bật"** riêng (gọi `requireEvidenceFiles` + bỏ mã cũ); PR bước 1
  = mọi task trừ Step "bật" và M3; PR bước 2 = các Step "bật" + M3. Không cờ. **Mọi code ghi `NULL` vào cột chữ thuộc Step "bật"** (PR1 còn CHECK cũ, L2-7).
- **Gắn tệp sau khi khóa hàng chủ** trong cùng giao dịch; `owner.id` lấy từ hàng đã khóa, không từ body (SPEC TC-14).
- **Quyền đọc tệp chủ mới** theo người phụ trách của chủ (D-6 hẹp): mỗi task tính năng đăng ký `EvidenceReadAccess` cho `ownerKind` của mình (T3 mở điểm mở rộng).
- Không chép email/tên thật vào test/seed. Lane đêm: ghi `OVERNIGHT-DECISIONS.md`, dừng khi xóa test chưa duyệt/đổi nghiệp vụ ngoài SPEC/push `dev`.

## Review Focus

1. **FE cũ gửi chỉ chữ** ở 22 route ⟹ 422 mã chung, không ghi gì — test ở T20/T21 (ca "text only" mỗi file).
2. **`[]` ⟹ mã chung, `null` ⟹ `VALIDATION_ERROR`** — test HTTP ở T6, T7, T8 (O1 sau khi bỏ `.min(1)`).
3. **Tệp của IT khác/đã gắn chỗ khác** ⟹ `…EVIDENCE_FILE_INVALID`, cả giao dịch hủy — T20 (provisioning), T21 (thiết bị, chủ mới).
4. **IT Admin không phụ trách** đọc tệp chủ mới (máy của người phòng khác, hồ sơ nghỉ việc) ⟹ 404 như không có; Super Admin đọc được — T3, T21. Thu hồi trước `notBefore` không tệp ⟹ `NOT_BEFORE` — T5.
5. **Đóng Request `PENDING` + gửi tệp** ⟹ `NOT_APPLICABLE`, không tệp ⟹ đóng như cũ — T7, T20. **Người báo SaaS** đọc được tệp phiếu của mình, nhân viên khác 404; entry không chữ hiện câu chuẩn theo ngôn ngữ — T13.

## Đồ thị phụ thuộc

```text
Bước 0 ─ T1 ─ T2 ─ T3 ─┬─ T4 ─ T5 ─ T6 ───────────┐
                       ├─ T7 ─ T8                 │
                       ├─ T9 ─ T10                ├─ CK-1 ─ T15 ─ CK-2 (CI #1) ─ T16, T17, T18, T19 ─ T20, T21 ─ T22 ─ CK-3 ─ T23
                       ├─ T11 ─ T12               │
                       └─ T13 ─ T14 ──────────────┘
```

T4…T14 chỉ cần T1–T3; các nhánh song song được nếu hai người làm.

## Bước 0

- [ ] `git switch -c feat/it-evidence-file origin/dev`; ghi sha + `ls prisma/migrations | tail -3` vào `PROGRESS.md`; `pnpm install --frozen-lockfile && pnpm typecheck` xanh.
- [ ] Đếm lại test đỏ dự kiến, ghi số vào `PROGRESS.md`:

  ```bash
  rg -c '\b(h|harness|ctx)\.(complete|completeRevocation|accessCut|revoked)\(' test --glob '*spec.ts'
  rg -n 'provisioning-tasks/\$\{[^}]+\}/(complete|revocation-completion|access-cut)|provisioning-tasks/. \+' test
  ```

---

## Nền

### T1: Mã lỗi chung + helper DTO + message (S, 1.5 h) — SPEC §5.1, §5.2, §5.4

**Files:** Create `src/core/evidence/{evidence.errors.ts,evidence-files.policy.ts,evidence-files.policy.spec.ts}`, `src/infrastructure/http/errors/{evidence-errors.ts,evidence-errors.spec.ts}`,
`src/infrastructure/http/dto/evidence-files.dto.ts`; Modify `src/app/messages/common-errors.messages.ts` (+ `EVIDENCE_FILE_REQUIRED`, `EVIDENCE_FILE_INVALID`, `SAAS_ISSUE.RESOLVED_DEFAULT_BODY`, `SAAS_ISSUE.DUPLICATE_DEFAULT_BODY`).

**Produces:** `EvidenceFileRequiredError(field: string, purpose: string, maxFiles: number)`; `EvidenceFileInvalidError(problem: string)`;
`requireEvidenceFiles(ids: readonly string[] | undefined, spec: { field: string; purpose: string; maxFiles: number }): void`;
`assertEvidenceFileList(ids, maxFiles): string[]` (TOO_MANY/DUPLICATE, sắp thường hóa — chuyển từ `provisioning-evidence-files.policy.ts:4-10`, bản cũ re-export);
`toEvidenceApiException(error: unknown): unknown`; `evidenceDocumentIdsField(purpose, maxFiles, condition?)` = `z.array(z.uuid()).max(20).optional().meta(...)`.

- [ ] Test đỏ: `undefined`/`[]` ném đúng 3 thuộc tính; 1 id qua; mapper 422 + `details`; `message` của lỗi trùng bản en sau thay `{maxFiles}`; lỗi khác trả nguyên.
- [ ] `pnpm jest src/core/evidence src/infrastructure/http/errors/evidence-errors.spec.ts` FAIL ⟹ viết code ⟹ PASS; `pnpm arch:check`; commit.

### T2: Migration M1–M3 + Prisma + `CatalogApi.attachEvidence` (M, 3.5 h) — SPEC §6.1

**Files:** Create `prisma/migrations/20261222000000_it_evidence_enum_values/`, `…000100_it_evidence_owner/`, `…000200_it_evidence_text_optional/`; Modify `prisma/models/catalog.prisma`
(`DocumentPurpose` + 8, enum `EvidenceOwnerKind`, 2 cột + index ở `DocumentAttachment`); `src/modules/catalog/contract/contract.policy.ts:17-60,106-108` (purpose mới, `PURPOSE_ROLES`, WebP,
`purpose ↔ kind`); `catalog/contract/document.repo.ts:127-155` (`markAttachedToEvidenceOwner`); Create `catalog/contract/evidence-document.service.ts` (+ spec);
`catalog/public/catalog.api.ts:~390`, `catalog/public/catalog.types.ts:248-256` (kiểu `EvidenceOwner`, `EvidencePurpose`); Test `test/integration/catalog/it-evidence-constraints.integration-spec.ts`.

**Produces:** `type EvidenceOwner = { kind: EvidenceOwnerKind; id: string }`;
`CatalogApi.attachEvidence(tx, actor, { owner, purpose, documentIds, now? }): Promise<void>` (ném `DocumentAttachRefusedError` như hiện có);
`CatalogApi.listEvidence(owner, tx?): Promise<EvidenceFile[]>`; `CatalogApi.issueEvidenceLink(actor, { owner, documentId }): Promise<{ url; expiresAt } | null>`.

- [ ] Test đỏ (integration): cặp chủ phải cùng null/cùng có; `DEVICE_EVIDENCE` + kind `SAAS_ISSUE` ⟹ `23514`; mỗi CHECK nới ở SPEC §6.1 M3 nhận hàng chữ `NULL`, vẫn chặn chữ `'  '`.
- [ ] Lấy văn bản `pg_get_constraintdef` thật trên DB tạm trước khi viết anchor (anchor bỏ vế `ALREADY_GONE` gồm `" AND "` đứng trước). `managed_devices_retired_complete`: **giữ** vế `retirement_kind`; `seat_changes_note_check`: bỏ **cả** vế
      `(source <> 'VENDOR_RECORD' AND refunded_seat_change_id IS NULL) OR note IS NOT NULL` (SPEC §6.1); thêm nới `saas_issues_duplicate_has_original` (giữ vế `duplicate_of_id`) và `managed_devices_void_complete` (giữ vế `voided_by_app_user_id` và vế loại trừ retired) [D-3]; purpose SaaS tên `SAAS_ISSUE_EVIDENCE`. `license_keys` không có cột note ⟹ không migration cho K1. Thêm CHECK
      `evidence_owner_kind IS NULL OR purpose IN (8 mục đích mới)`; index `(evidence_owner_kind, evidence_owner_id, attached_at)`.
- [ ] Unit `contract.policy.spec.ts`: mục đích mới chỉ IT Admin, nhận WebP; `pnpm prisma generate && pnpm typecheck && pnpm test:gates`; commit.

### T3: Route đọc tệp chung + `EvidenceReadAccess` (M, 3 h) — SPEC TC-13, §9 [D-6 hẹp]

**Files:** Create `src/modules/catalog/contract/evidence-files.controller.ts` (+ dto, spec http `test/http/catalog/evidence-files.http-spec.ts`); ledger cổng collection
`test/support/api-collection-registry-events-it-evidence.ts` chỉ khi cổng đòi (route danh sách mới **phân trang** `page`, `pageSize ≤ 100`, sắp `attached_at, id` — không dùng `#bounded`);
Create `src/modules/catalog/public/catalog.extension-points.ts` (hoặc thêm vào file điểm mở rộng hiện có của catalog) với `EvidenceReadAccess`.

**Produces:** `GET /evidence-files?ownerKind=&ownerId=` (`evidenceFileList`), `POST /evidence-files/{fileId}/links?ownerKind=&ownerId=` (`evidenceFileLink`, `Cache-Control: no-store`);
`@RequireRoles('IT_ADMIN','SUPER_ADMIN')`. `class EvidenceReadAccess extends Contributions<{ kind: EvidenceOwnerKind; canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> }>`
(khuôn `src/core/extension/contributions.ts`); route: Super Admin luôn đọc; IT Admin đọc khi contribution của `kind` trả `true`; không có contribution, `false`, hoặc chủ không tồn tại ⟹ **404**
`EVIDENCE_FILE.NOT_FOUND`. Đăng ký ở task của chủ: `ACCESS_REQUEST` (T7), `OFFBOARDING_CASE` (T9), `SUBSCRIPTION_RENEWAL` (T10), `MANAGED_DEVICE` (T11), `SAAS_ISSUE` (T13),
`LICENSE_KEY`/`SUBSCRIPTION_LINE` (T14). Luật: Request/hồ sơ nghỉ việc ⟹ IT phụ trách phòng của người đó; máy ⟹ `judgeDeviceActor` với người giữ hiện tại (không người giữ ⟹ mọi IT Admin, `QĐ-118i`) (khuôn `requireActingItAdmin`, `provisioning-task-frame.service.ts:146-186`); chủ thuê bao/key ⟹
IT phụ trách thuê bao (`QĐ-118f`); SaaS ⟹ IT phụ trách như `saasIssueTransition`.

- [ ] Test http đỏ: Employee/Manager/Finance 403; `ownerKind` lạ 422; `pageSize 101` 422. Unit: không contribution ⟹ 404; contribution `false` ⟹ 404; Super Admin ⟹ đọc. ⟹ code ⟹
      `pnpm test:http -- evidence-files && pnpm test:gates && pnpm arch:check`; commit.

## Provisioning

### T4: P1–P3 hoàn tất cấp (M, 2 h) — SPEC §3.2 P1–P3, EF-P

**Files:** `licensing/provisioning/evidence-files/provisioning-evidence-files.service.ts:29-51` (tham số `{ required: boolean; field?: string }`), `provisioning.policy.ts:159-165`
(`noteOrNull`), `tasks/provisioning.service.ts:165-206`, `tasks/provisioning-grant-completion.service.ts:50-91`, `k1-checklist/provisioning-k1-checklist.policy.ts:178-199`,
`k1-checklist/provisioning-k1-checklist.service.ts:91,111`, `provisioning-task.repo.ts:216`, `provisioning.dto.ts:57-70`; spec cạnh mỗi file.

- [ ] Test đỏ: `attach(…, [], …, { required: true })` ném trước khi gọi catalog; 4 id ⟹ `TOO_MANY` thắng; `complete` không tệp ném **trong** `frame.work` (lỗi `IS_REVOCATION` thắng);
      K1 grant đủ bước, chữ rỗng ⟹ `evidence: null`.
- [ ] Code ⟹ `pnpm jest src/modules/licensing/provisioning` PASS (ca cũ đổi kỳ vọng, không xóa).
- [ ] **Step "bật"**: `required: true` ở GRANT/EXTEND (bước 1 expand-contract: `required: false`, giữ `cleanEvidence`). Commit.

### T5: P4–P8 thu hồi + cắt truy cập (M, 2.5 h) — SPEC P4–P8 [D-1]

**Files:** `revocation.policy.ts:174-251`, `revocation-completion/revocation-completion.service.ts:55-178` (chuyển `assertNotBefore` `:73-74` lên trước `files.attach` `:63-70`),
`revocation-completion/revocation-aftermath.service.ts:104`, `k1-checklist/provisioning-k1-checklist.policy.ts:212-228`, `provisioning-task.repo.ts:423-470`, `provisioning.dto.ts:88-119`; spec.

- [ ] Test đỏ: `planCompletion` chữ rỗng ⟹ `evidence: null`; `ALREADY_GONE` không note ⟹ không ném; `CUT` không `accessEvidence` ⟹ `null`, thiếu `accessCutOn` ⟹ `ACCESS_STATE_REQUIRED`;
      `planAccessCut` chữ rỗng ⟹ `null`; service: trước `notBefore` + không tệp ⟹ `ProvisioningTaskNotBeforeError` (không phải lỗi tệp); không tệp ⟹ mã chung, không `markRevocationCompleted`.
- [ ] Code ⟹ PASS ⟹ **Step "bật"** ⟹ commit.

### T6: Bỏ mã cũ provisioning, OpenAPI 3 route (S, 1.25 h) — SPEC TC-5, §9

**Files:** `licensing/public/licensing.errors.ts:273-278`, `provisioning.policy.ts` (xóa `cleanEvidence`), `provisioning.http-errors.ts:19,154-155,255`, `tasks/provisioning-tasks.controller.ts:198-245`,
`revocation-completion/revocation-tasks.controller.ts:40-60,120-135`, `test/support/openapi-example-route-codes-provisioning-evidence.ts`; test `test/http/licensing/provisioning*.http-spec.ts`.

- [ ] Test http đỏ: `evidenceDocumentIds: []` ⟹ 422 mã chung; `null` ⟹ `VALIDATION_ERROR`; OpenAPI không còn `PROVISIONING_TASK.EVIDENCE_REQUIRED`.
- [ ] Code (Step "bật" của gói provisioning) ⟹ `rg "ProvisioningEvidenceRequiredError|cleanEvidence" src` = 0 ⟹ `pnpm test:http && pnpm test:gates`; commit.

## Đóng Request, ca ngoài quy trình

### T7: R1/R2 — đóng Request/dòng đòi tệp khi có tác vụ cấp cần hủy, tệp gắn Request (M, 3 h) — SPEC R1/R2, EF-R1…R3 [D-2 hẹp]

**Files:** `requests/cancellation/cancellation.dto.ts:16-35`, `group-request/group-decision.dto.ts:96-110`, `cancellation/departure-cancellation.service.ts:70-110`,
`line-closure/group-line-closure.service.ts:55-90`, `line-closure/group-line-closer.service.ts:55-74`, `line-closure/group-line-closure.policy.ts:65-69`,
`access-request/access-request.errors.ts:152-158`, `access-request.http-errors.ts:159-163,254`, `group-request/group-request.http-errors.ts:133`, `cancellation.controller.ts:40-80`,
`line-closure/group-line-closure.controller.ts:34-75`, `src/app/messages/requests-need.messages.ts:49-53`; licensing: `grant-cancellation/provisioning-cancellation.service.ts:15-24,74-136`
(`GrantCancelInput.evidenceDocumentIds?: readonly string[]` ⟹ `hasEvidence`; audit `evidenceDocumentIds`), `public/licensing.api.ts:256`; spec cạnh file.

**Produces:** hằng `CANCELLATION_EVIDENCE_SPEC = { field: 'evidenceDocumentIds', purpose: 'CANCELLATION_EVIDENCE', maxFiles: 3 }`. Trong cả hai service, sau khóa tác vụ ⟹ Request/dòng và kiểm
`requireClosable`/`refusal`: (1) không có tác vụ (`request.state !== 'EXECUTING'` ở `DepartureCancellationService`; `line.state !== 'EXECUTING'` ở `GroupLineClosureService.close`) + có tệp ⟹ ném
`EvidenceFileInvalidError('NOT_APPLICABLE')` trước mọi ghi; (2) có tác vụ: điều kiện đòi = điều kiện cũ (`needsEvidenceAtOnce(cause, state, fileCount)` + nhánh `EVIDENCE_REQUIRED` của licensing) ⟹
ném `EvidenceFileRequiredError(...CANCELLATION_EVIDENCE_SPEC)`; (3) có tệp ⟹ `catalog.attachEvidence(tx, actor, { owner: { kind: 'ACCESS_REQUEST', id: lockedRequest.id }, … })` rồi gọi licensing với
`evidenceDocumentIds`. Bỏ nhánh `'EVIDENCE_REQUIRED'` của `CancellationRefusal`. Đăng ký `EvidenceReadAccess` `ACCESS_REQUEST` (IT phụ trách phòng của người thụ hưởng).

- [ ] Test đỏ (policy/service unit + http): `PENDING` không tệp ⟹ đóng được; `PENDING` + tệp ⟹ `NOT_APPLICABLE`; dòng chưa `EXECUTING` + tệp ⟹ `NOT_APPLICABLE` (M-1); chuyển phòng + `QUEUED`
      không tệp ⟹ mã chung; người nghỉ + `IN_PROGRESS` không tệp ⟹ mã chung; có tệp ⟹ `attachEvidence` chủ `ACCESS_REQUEST` + `cancelGrantOfRequest` nhận `evidenceDocumentIds`; rút Request không đổi.
- [ ] Code ⟹ PASS ⟹ **Step "bật"** ⟹ `rg "ACCESS_REQUEST.EVIDENCE_REQUIRED" src` = 0; commit.

### T8: O1 ca ngoài quy trình (S, 1 h) — SPEC O1, EF-O

**Files:** `usage/vendor-account-review-queue/vendor-account-review.dto.ts:58` (bỏ `.min(1)`, mô tả "20 tệp/ca tổng"), `usage/vendor-account-review/out-of-process-case.policy.ts:3-10,69-80`
(refusal nội bộ `DOCUMENT_MISSING`), `out-of-process-case-closure.service.ts:177-186`, `vendor-account-review.http-errors.ts`, `out-of-process-cases.controller.ts:45-60,104-110`; spec `out-of-process-case.policy.spec.ts:130-140`.

- [ ] Test đỏ: `documentCount 0` + `renewalCancelled` ⟹ `DOCUMENT_MISSING` ⟹ mã chung `maxFiles 20`; `renewalCancelled false` ⟹ `REVOKE_EVIDENCE_MISSING`; http `FALSE_ALARM` + `[]` ⟹ 201. Code ⟹ PASS; commit.

## Nghỉ việc, gia hạn

### T9: B1–B3 (M, 2.5 h) — SPEC EF-B

**Files:** `personnel/offboarding/offboarding.dto.ts:17,47-51,194-196`, `offboarding-left.service.ts:95-120`, `offboarding-revocation.service.ts:72-77`, `offboarding.repo.ts:225-229`,
`offboarding.mapper.ts:175-189`, `offboarding.http-errors.ts`, `offboarding-steps.controller.ts:58-95`, `departure-closure/departure-closure.dto.ts:5`, `departure-closure/mailbox-lock.service.ts:~95-115`,
`departure-closure/mailbox-lock.controller.ts:35-90`, `departure-closure/departure-closure.repo.ts:105-120`; spec.

- [ ] Test đỏ: B1/B2 không tệp ⟹ mã chung (field `accountLock.evidenceDocumentIds` ở B2); có tệp không note ⟹ ghi, `note: null`; B3 ghi tay không tệp ⟹ mã chung; đã ghi ⟹ 200 không đòi; hệ thống tự ghi không đổi.
- [ ] Code (`attachEvidence` chủ `OFFBOARDING_CASE` sau khóa hồ sơ; đăng ký `EvidenceReadAccess`) ⟹ PASS ⟹ **Step "bật"** ⟹ commit.

### T10: G1–G3 (M, 2.5 h) — SPEC EF-G

**Files:** `licensing/subscription-renewal/subscription-renewal.dto.ts:72-84,133-158`, `lines/subscription-renewal-lines.policy.ts:187-232`, `seats-needed/renewal-seats-needed.policy.ts:110-116`,
`record/renewal-record.service.ts:~100-190,331`, `subscription-renewal.http-errors.ts`, `subscription-renewals.controller.ts:55-70,192-260`; spec.

- [ ] Test đỏ: policy tách "holder line sai" (giữ `VENDOR_MINIMUM_EVIDENCE_REQUIRED`) và "cần tệp" (cờ trả về, service gọi `requireEvidenceFiles`); `VENDOR_REFUSED` không tệp ⟹ mã chung; tự ghi không đòi.
- [ ] Code (chủ `SUBSCRIPTION_RENEWAL` sau khóa kỳ gia hạn; đăng ký `EvidenceReadAccess`) ⟹ PASS ⟹ **Step "bật"** (bỏ refine zod) ⟹ commit.

## Thiết bị

### T11: H1–H4 nhận máy (M, 3 h) — SPEC H1–H4, EF-H

**Files:** `devices/lifecycle/lifecycle.dto.ts:10-25,47-63`, `device-receipt.service.ts:~20-260`, `replacement.service.ts:~40-210,354`, `return-task-completion.service.ts:28-210`,
`return-task-completion.controller.ts:50-98`, `lifecycle.controller.ts:60-224`, `lifecycle.policy.ts:26-40` (`judgeSoftwareRemoval` bỏ `NOTE_REQUIRED`), `lifecycle.errors.ts`,
`lifecycle.http-errors.ts:69,121`, `devices/return-task/device-return-task.dto.ts:31-52`, repo tương ứng; spec cạnh file.

- [ ] Test đỏ: mỗi route không tệp ⟹ mã chung `DEVICE_EVIDENCE`; `NOT_REMOVABLE` không note + tệp ⟹ OK; `NOT_RECOVERED` không reason + tệp ⟹ OK; H3 tệp gắn máy cũ; audit có `evidenceDocumentIds`.
- [ ] Code (chủ `MANAGED_DEVICE` sau khóa máy; đăng ký `EvidenceReadAccess` `MANAGED_DEVICE` dùng `judgeDeviceActor` (`devices/devices-custody.policy.ts:73-`) với người giữ **hiện tại** — không người giữ ⟹ mọi IT Admin, M3-2) ⟹ PASS ⟹ **Step "bật"** (bỏ `…SOFTWARE_REMOVAL_NOTE_REQUIRED`) ⟹ commit.

### T12: H5–H8 loại máy, đổi người giữ, tình trạng, hủy bản ghi nhập sai (M, 2.5 h) — SPEC H5–H8 [D-2, D-3]

**Files:** `devices/lifecycle/{retirement,holder-change,condition}.service.ts`, `lifecycle.dto.ts:15-45,78-80`, `void.service.ts` (`deviceVoid` **bắt buộc tệp** [D-3], `reason` tùy chọn); spec.
`deviceStopRequestComplete` **không đổi** [D-4, M2-1].

- [ ] Test đỏ: 4 route không tệp ⟹ mã chung; retire/void không reason + tệp ⟹ OK; dừng thu thập không đòi. Code ⟹ PASS ⟹ **Step "bật"** ⟹ commit.

## SaaS, key/ghế

### T13: S1 đóng phiếu SaaS + S2 đánh dấu trùng + người báo xem tệp + câu chuẩn (M, 4 h) — SPEC S1, S2, §5.4, EF-S, EF-S2 [D-3, D-5]

**Files:** `licensing/saas-issue/saas-issue.dto.ts:45-51,109-130`, `saas-issue.policy.ts:105-120` (bỏ `RESOLUTION_REQUIRED`), `saas-issue-handling.service.ts:55-110` (`:77` đặt `resolvedAt/reopenUntil`
không phụ thuộc `resolution`; `:85` thân `message ?? resolution ?? null`), `saas-issue.mapper.ts:48`, `saas-issue-view.service.ts` (câu chuẩn khi entry `RESOLVED` có `body null`),
`saas-issue-sweep.service.ts:103-113` (spec với `resolution NULL`), `saas-issues.controller.ts:142-305` (+ 2 route đọc người báo), `saas-issue.http-errors.ts`, `saas-issue.repo.ts:84,219`; spec.
`saasIssueMarkDuplicate` (`saas-issue.dto.ts:52`, service đánh dấu trùng, `saas-issues.controller.ts:311-347`) **bắt buộc tệp** [D-3], `reason` tùy chọn, purpose `SAAS_ISSUE_EVIDENCE`; thêm ca test: không tệp ⟹ mã chung; tệp không reason ⟹ `DUPLICATE`, entry `body null` đọc ra câu chuẩn `SAAS_ISSUE.DUPLICATE_DEFAULT_BODY` (vi/en). **Giữ** `SAAS_ISSUE.REASON_REQUIRED` cho mở lại phiếu (`saas-issue.service.ts:193`, `saas-issues.controller.ts:240-241`); chỉ bỏ kiểm `saas-issue-handling.service.ts:145` và ví dụ `:335-336`; spec `saas-issue-handling.service.spec.ts`. OpenAPI S2 nhắc không chụp dữ liệu người báo khác.

- [ ] Test đỏ: không tệp ⟹ mã chung; có tệp không chữ ⟹ `RESOLVED`, `reopenUntil` đặt, entry `body null`; đọc entry `Accept-Language: vi` ⟹ câu vi, `en` ⟹ câu en; người báo list + link tệp OK, nhân viên khác 404; sweep đóng được.
- [ ] Code (chủ `SAAS_ISSUE` sau khóa phiếu `issues.lock`; đăng ký `EvidenceReadAccess`) ⟹ PASS ⟹ **Step "bật"** ⟹ commit.

### T14: K1–K4 key và ghế (M, 2.5 h) — SPEC K1–K4, EF-K [D-2, D-3]

**Files:** `licensing/license-key/{license-key.dto.ts:37-40,license-key.service.ts,license-keys.controller.ts:243-,license-key.http-errors.ts}`,
`catalog/subscription-line/correction/{subscription-line-correction.dto.ts:26-32,subscription-line-correction.service.ts,subscription-line-seats.controller.ts:86-,subscription-line-correction.http-errors.ts}`,
`licensing/seat-purchase/{seat-purchase.dto.ts:24-50,seat-purchase-route.service.ts:53-,seat-purchases.controller.ts:23-}`; spec. `subscriptionLineSeatCorrection` (`subscription-line-correction.dto.ts:13-24`, `subscription-line-seats.controller.ts:33-`) **bắt buộc tệp** [D-3], `note` tùy chọn. K3: mô tả OpenAPI "xác nhận đơn hàng của hãng, không phải hóa đơn" (L2-3). Đăng ký `EvidenceReadAccess` `LICENSE_KEY`, `SUBSCRIPTION_LINE`.

- [ ] Test đỏ: 4 route không tệp ⟹ mã chung (`LICENSE_KEY_EVIDENCE`, `SEAT_CHANGE_EVIDENCE`); có tệp không note ⟹ OK. Code ⟹ PASS ⟹ **Step "bật"** ⟹ commit.

### Checkpoint CK-1

- [ ] `pnpm typecheck && pnpm arch:check && pnpm rules:check && pnpm test:gates && pnpm test:http` xanh; `pnpm jest src` xanh.

## Test

### T15: Kho tệp dựng sẵn cho harness (S, 2 h) — SPEC TC-12

**Files:** Create `test/support/evidence-file.ts`; Modify `test/support/provisioning-harness.ts:244-245`, `revocation-harness.ts:143-149`, `return-harness.ts:66-70`,
`seat-revocation-harness.ts:79-83`, `k1-checklist.ts:45-60`. **Không** bọc `subscription-http-harness.ts:219`.

**Produces:** `insertPendingEvidence(sql, { organizationId, appUserId, purpose }): Promise<string>`; `EvidencePool.refill(): Promise<void>` (gọi trong `beforeEach` của harness, nạp đủ 8 hàng
mỗi tài khoản IT × mục đích đang dùng); `EvidencePool.take(account, purpose): string` (đồng bộ); `complete/revoked/accessCut` giữ trả `request.Test`, tự thêm `evidenceDocumentIds: [take(...)]`
khi body không có trường này (có `[]` thì giữ `[]`). Kho nạp ngay khi harness **tạo tài khoản IT** (đường tạo đã async), K cấu hình theo harness (mặc định 8);
`take` ném lỗi rõ `EvidencePool: account <email> not pooled for <purpose>` hoặc `… pool exhausted (K=<n>)` (L2-4).

- [ ] Spec nhỏ `test/integration/licensing/it-evidence-helper.integration-spec.ts`: `await h.complete(id, {}).expect(200)` ⟹ 1 tệp; `{ evidenceDocumentIds: [] }` ⟹ 422 mã chung. Typecheck; commit.

### Checkpoint CK-2 (CI #1)

- [ ] Push, chạy `ci.yml`; ghi danh sách spec đỏ vào `PROGRESS.md`, đối chiếu SPEC §11.2; đỏ ngoài danh sách ⟹ `superpowers:systematic-debugging` trước khi sửa.

### T16: 16 file gọi thẳng route (M, 2 h) — SPEC §11.2 (b)

- [ ] Mỗi lời gọi `.post(...)` tới `/complete`, `/revocation-completion`, `/access-cut` thêm `evidenceDocumentIds` từ `insertPendingEvidence` (flows dùng `world.ctx.sql`). Typecheck, eslint; commit.

### T17: Đổi kỳ vọng — provisioning, đóng Request, ca ngoài quy trình (M, 3 h) — SPEC §11.2 (c) nhóm 1–2

- [ ] Ca "thiếu chữ ⟹ 422" gửi `evidenceDocumentIds: []`, kỳ vọng mã chung + `details.purpose`; ca "có chữ" thành "có tệp"; lời `/cancellation`, `departure-closure` **có tác vụ cần hủy** gửi tệp `CANCELLATION_EVIDENCE` (ca không tác vụ giữ nguyên);
      số đếm `DOCUMENT.ATTACHED` cập nhật. Không xóa ca. Commit.

### T18: Đổi kỳ vọng — nghỉ việc, gia hạn (M, 2.5 h) — SPEC §11.2 (c)

- [ ] Như T17 cho danh sách nghỉ việc/gia hạn (gồm flows `mf2-*`, `mf5-rightsizing-edges`). Commit.

### T19: Đổi kỳ vọng — thiết bị, SaaS, key/ghế, sửa nhập sai (M, 7 h — có thể tách T19a/T19b nếu quá một phiên) — SPEC §11.2 (c)

- [ ] Như T17 cho danh sách thiết bị/SaaS/key/ghế (gồm `mf3-transfer`, `devices-routes.http-spec`, `saas-issues.http-spec`, `seat-*`, và nhóm L2-6: `licensing/renewal-carry-purchase`,
      `requests/invoice-discrepancy`, `usage/vendor-account-review`, `licensing/my-software-http`, các file catalog gọi `…/purchases`), và nhóm D-3 (SPEC §11.2 "Sửa nhập sai": `seat-corrections`, `/voids`, `/duplicate`,
      gồm `organization/department-it-substitute`). Ước lượng 7 h. Commit.

### T20: Test mới — provisioning, đóng Request, ca ngoài quy trình, ràng buộc (M, 3 h) — SPEC §11.1, EF-01…06, EF-P, EF-R, EF-O

**Files:** `test/integration/licensing/it-evidence-provisioning.integration-spec.ts`, `test/integration/requests/it-evidence-cancellation.integration-spec.ts`, ca thêm ở `out-of-process-case-revocation`.

- [ ] Mỗi route: chỉ chữ; `[]`; tệp không chữ; tác vụ không tồn tại không tệp ⟹ 404; tệp của IT khác ⟹ `EVIDENCE_FILE_INVALID NOT_FOUND`; 4 tệp ⟹ `TOO_MANY`; dữ liệu cũ đọc được.
      Đóng Request `PENDING`, dòng chưa `EXECUTING`, chuyển phòng `QUEUED` — không tệp ⟹ mã chung; có tệp ⟹ tệp `READY` chủ `ACCESS_REQUEST`, đọc bằng Super Admin qua `/evidence-files` (L-3). Commit.

### T21: Test mới — nghỉ việc, gia hạn, thiết bị, SaaS, key/ghế (M, 4.5 h) — SPEC EF-B, EF-G, EF-H, EF-S, EF-S2, EF-K (gồm ca D-3)

**Files:** `test/integration/{personnel/it-evidence-offboarding,licensing/it-evidence-renewal,devices/it-evidence-devices,licensing/it-evidence-saas,licensing/it-evidence-keys-seats}.integration-spec.ts`.

- [ ] Mỗi file: chỉ chữ ⟹ mã chung; có tệp không chữ ⟹ OK + cột chữ `NULL`; tệp sai mục đích ⟹ `EVIDENCE_FILE_INVALID PURPOSE_MISMATCH`; ca D-3 (void, trùng, sửa số ghế) đòi tệp như mọi chỗ. Thiết bị: trả máy về kho ⟹ IT vừa nhận (và IT Admin khác) đọc được tệp qua `/evidence-files`; máy còn người giữ ⟹ IT phòng khác 404 (M3-2). Commit.

### T22: Seed v5b (M, 3 h) — SPEC §10

**Files:** `src/cli/seed/steps/pdf-builders.ts` (`evidencePdf`), `file-kit.ts:40-56` (`uploadEvidence`, union purpose), `request-actions.ts:468-482` (`cancelForDeparture` `:531-536` **không đổi**), `returns.steps.ts:83-96`,
`personnel.steps.ts:162-164`, `renewals.steps.ts:47-62`, `fixture/shared-demo-v5/service.ts:72-78`, `devices.steps.ts:241,248`, `device-new.steps.ts:97` (`device-stops.steps.ts:17` **không đổi**),
`saas-issues.steps.ts:108-111,125-128` (S05 `RESOLVED` và phiếu `DUPLICATE`); spec seed tương ứng.

**Produces:** `evidencePdf(spec: { marker: string; key: string; title: string; detail: string; on: string }): Promise<BuiltPdf>`;
`uploadEvidence(ctx, email, purpose: EvidencePurposeName, spec): Promise<string>`.

- [ ] Spec seed đỏ (fake `ctx.api`: `POST /documents` đúng purpose rồi route ghi có `evidenceDocumentIds`) ⟹ code ⟹ `pnpm jest src/cli/seed` xanh.
- [ ] Vòng seed thật trên DB Docker tạm: mọi bước xanh; mỗi chỗ §10 đọc lại ≥ 1 tệp; ghi thời gian trước/sau vào `PROGRESS.md`. Commit.

### Checkpoint CK-3

- [ ] Mọi job `ci.yml` xanh; `rg "EVIDENCE_REQUIRED'|RESOLUTION_REQUIRED|SOFTWARE_REMOVAL_NOTE_REQUIRED" src` đúng SPEC §13; `pnpm openapi:export && pnpm arch:docs:check` xanh.
- [ ] Review Opus độc lập + `agent-skills:code-review-and-quality`; sửa theo `superpowers:receiving-code-review`; Owner duyệt PR.

### T23: Ghi chú FE + runbook + QĐ nháp (S, 1 h) — SPEC §9, §12

**Files:** Create `docs/reviews/packages/it-evidence-file-2026-12-03/API-CHANGES-FE.md` (route ⟹ trường ⟹ mục đích ⟹ mã lỗi ⟹ câu gợi ý), mục phát hành/rollback trong `PROGRESS.md`.

- [ ] Bảng khớp `openapi.json` (`rg operationId`); QĐ-EVa…f chuyển cho điều phối (không tự đánh số).

## Rủi ro

| Rủi ro                                               | Mức | Giảm                                                                              |
| ---------------------------------------------------- | --- | --------------------------------------------------------------------------------- |
| ~90 file test đỏ cùng lúc che lỗi thật               | Cao | T15 trước; CK-2 ghi danh sách đỏ, đối chiếu SPEC §11.2                            |
| FE chưa xong 16 màn ⟹ IT không ghi được trên demo    | Cao | Mặc định cùng đợt; nếu chậm: expand-contract theo Step "bật" (Global Constraints) |
| Anchor CHECK khác văn bản chuẩn hóa ⟹ migration dừng | TB  | Lấy văn bản thật ở T2; đếm anchor = 1                                             |
| Rollback app sau khi có purpose mới ⟹ 500            | TB  | Runbook §6.2: rollback kèm DB snapshot hoặc tiến                                  |

## Tự rà

- **Phủ SPEC:** P ⟹ T4–T6; R ⟹ T7; O ⟹ T8; B ⟹ T9; G ⟹ T10; H ⟹ T11–T12; S ⟹ T13; K ⟹ T14; nền ⟹ T1–T3; test ⟹ T15–T21; seed ⟹ T22; FE/QĐ ⟹ T23.
- **Tên nhất quán:** `requireEvidenceFiles`, `EvidenceFileRequiredError`, `EvidenceFileInvalidError`, `CatalogApi.attachEvidence`, `EvidenceOwner`, `EvidencePool.take`, 8 mục đích SPEC §6.1.
- **Số task: 23** (T1–T23), không task L; giờ ước lượng ≈ 65 h (code ~36.5 h, test ~28.5 h). 2.1: T3 lên M (+1.5 h), T12 bớt dừng thu thập (−0.5 h), T19 +1.5 h. 2.2 (D-3): T2, T12, T13, T14, T19 (+2.5 h test), T21, T22 ⟹ ≈ 65 h.
