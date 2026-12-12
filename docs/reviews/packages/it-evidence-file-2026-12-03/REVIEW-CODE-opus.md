# REVIEW CODE (Opus, độc lập) — Bằng chứng IT Admin bắt buộc có tệp

> **Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức, đọc test trước), `agent-skills:security-and-hardening`
> (upload: allowlist loại/kích thước/magic bytes, IDOR khi đọc tệp, quyền theo người phụ trách), `superpowers:verification-before-completion`
> (mọi khẳng định có `file:line` hoặc log CI đọc trong lượt này; chưa chạy test ⟹ ghi rõ **chưa xác minh**).
> Chỉ đọc tĩnh + `gh run view`. Không sửa code, không commit, không chạy test.

| Mục             | Giá trị                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhánh           | `origin/feat/it-evidence-file-required` HEAD `424d58a49` (commit cuối chỉ sửa `PROGRESS.md`)                                                                                                                                                                                                                                                |
| Base            | `88a57068c`; **sau `origin/dev` (`7f1487edd`) 8 commit**                                                                                                                                                                                                                                                                                    |
| Diff            | `git diff origin/dev...` — 336 file, +7097/−1583 (≈ 170 file test)                                                                                                                                                                                                                                                                          |
| Nguồn đối chiếu | SPEC/PLAN 2.3 + REVIEW-opus trên `origin/dev`; `coordinator/2026-12-03/DECISIONS.md:53-59`; báo cáo coder (`PROGRESS.md`, `OVERNIGHT-DECISIONS.md`, `API-CHANGES-FE.md`) — coi là lời khai                                                                                                                                                  |
| CI              | Backend CI `47059123142` **xanh** trên `2df6b51c7` (quality, http-contract, integration 1/2/3, inband, e2e-smoke). Nightly `47051527105` trên `faaf214fe`: flows đỏ 7 ca `mf4-budget`/`mf1-request-contract` — **trùng hệt** run đối chứng `47051386855` (log xác nhận checkout `88a57068c`). Không có file `src/` nào đổi sau `faaf214fe`. |

## 1. Kết luận

**Request changes (nhỏ) — chưa merge ngay.** Logic nghiệp vụ đúng SPEC 2.3 ở cả 31 chỗ / 24 route, không thấy lỗi Critical ở code; quyền đọc tệp
có kiểm chủ + người phụ trách, không IDOR; migration chỉ nới, có kiểm anchor. Chặn merge vì **CI xanh không đại diện cho kết quả gộp với `dev`**:
nhánh đi sau `dev` 8 commit, gộp có 3 file xung đột và **một test mới của `dev` sẽ đỏ** (I-1). Ngoài ra có hai tương tác chắc chắn vỡ với
`plan-switch` và `pre-demo-pass1` (I-2) cần chốt thứ tự merge. Còn lại là lỗ hổng test ở mức route và mô tả OpenAPI bị rút gọn (Minor).

Việc cần làm trước khi duyệt: rebase/merge `origin/dev`, sửa `step-sla-grant.integration-spec.ts`, xuất lại `routes.md`/`module-graph.md`/`openapi.json`, sửa số
đếm 488→492, chạy lại CI đầy đủ; bổ sung 3–4 ca test route (M-1).

## 2. Bảng 31 chỗ / 24 route

Chú thích: "Bắt tệp" = file:line nơi gọi kiểm bắt buộc; "Test" = test assert `error.code` ở mức HTTP/integration (U = chỉ unit).

| #   | Route · chỗ                                     | Bắt tệp (nhánh)                                                                                                                    | Mã thiếu tệp / `details.field`                                                                                            | Test assert mã                                                                                                                                                                   | KL                            |
| --- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| P1  | `provisioningTaskComplete` GRANT K2–K5          | `tasks/provisioning-grant-completion.service.ts:67-75` (`required: true`, trước mọi nhánh)                                         | `EVIDENCE_FILE_REQUIRED` / `evidenceDocumentIds`                                                                          | `provisioning-queue-http.integration-spec.ts:147`, `provisioning-decision-http…:166`, `test/http/licensing/provisioning-evidence-files.http-spec.ts:121`                         | Đạt                           |
| P2  | cùng route, `EXTEND`                            | cùng chỗ (attach trước `writeExtension`)                                                                                           | như P1                                                                                                                    | không có ca riêng (đi chung mã P1)                                                                                                                                               | Đạt (test một phần)           |
| P3  | GRANT K1 + `k1Checklist`                        | cùng chỗ; checklist bỏ kiểm chữ `provisioning-k1-checklist.policy.ts:189-192`                                                      | như P1                                                                                                                    | `provisioning-k1-grant-checklist.integration-spec.ts:137,145`                                                                                                                    | Đạt                           |
| P4  | `provisioningTaskCompleteRevocation`            | `revocation-completion.service.ts:63-72` (`assertNotBefore` đã lên trước, TC-9)                                                    | như P1                                                                                                                    | `provisioning-revocation-complete.integration-spec.ts:130,202`                                                                                                                   | Đạt                           |
| P5  | `ALREADY_GONE`                                  | như P4; bỏ `NOTE_REQUIRED` `revocation.policy.ts:177-185`                                                                          | như P1                                                                                                                    | `…revocation-complete…:154`                                                                                                                                                      | Đạt                           |
| P6  | `RENEWAL_CANCELLED` + `CUT`                     | như P4; `accessEvidence` tùy chọn `revocation.policy.ts:201`                                                                       | như P1                                                                                                                    | `…revocation-complete…:267`                                                                                                                                                      | Đạt                           |
| P7  | thu hồi K1 + checklist                          | như P4                                                                                                                             | như P1                                                                                                                    | `provisioning-k1-checklist.integration-spec.ts:209`                                                                                                                              | Đạt                           |
| P8  | `provisioningTaskRecordAccessCut`               | `revocation-completion.service.ts:141-147`                                                                                         | `purpose: ACCESS_CUT_EVIDENCE`                                                                                            | `…revocation-complete…:330`, `provisioning-evidence-files-revocation…:77`                                                                                                        | Đạt                           |
| R1  | `accessRequestCancelForDeparture`               | `departure-cancellation.service.ts:81,87-94` + `request-end/cancellation-evidence.service.ts:52-56` + đổi mã từ licensing `:37-40` | `CANCELLATION_EVIDENCE`; không tác vụ + có tệp ⟹ `EVIDENCE_FILE_INVALID NOT_APPLICABLE`                                   | `test/http/requests/access-request-cancellation.http-spec.ts:83`, `beneficiary-transferred-closure…:189,234,361`, `leaver-request-closure…:409`, `beneficiary-gone-renewal…:129` | Đạt (lệch SPEC có lý do, F-3) |
| R2  | `accessRequestLineCloseForDeparture`            | `line-closure/group-line-closer.service.ts:67` (`lineState === 'EXECUTING'`)                                                       | như R1                                                                                                                    | `group-line-closure.integration-spec.ts:226`, `test/http/requests/group-line-closure.http-spec.ts` (NOT_APPLICABLE)                                                              | Đạt                           |
| O1  | `outOfProcessCaseClose` `REVOKED`               | `out-of-process-case.policy.ts:79-80` + `out-of-process-case-closure.service.ts:187-189`; bỏ `.min(1)` DTO                         | `{ field: documentIds, purpose: PURCHASE_DOCUMENT, maxFiles: 20 }`; `renewalCancelled≠true` vẫn `REVOKE_EVIDENCE_MISSING` | `vendor-account-review.integration-spec.ts:627`; unit `out-of-process-case.policy.spec.ts:137-138`                                                                               | Đạt                           |
| B1  | `offboardingCaseRecordAccountLock`              | `offboarding-left.service.ts:117-121` (sau kiểm `ALREADY_RECORDED`, `:97-101`)                                                     | `ACCOUNT_LOCK_EVIDENCE`                                                                                                   | `offboarding-departure.integration-spec.ts:278` (+ `details`)                                                                                                                    | Đạt                           |
| B2  | `offboardingCaseOpenRevocations.accountLock`    | `offboarding-revocation.service.ts:77-82` (`evidenceField: accountLock.evidenceDocumentIds`)                                       | field `accountLock.evidenceDocumentIds`                                                                                   | cùng `it.each` `offboarding-departure…:268-279`                                                                                                                                  | Đạt                           |
| B3  | `offboardingCaseRecordMailboxLock`              | `mailbox-lock.service.ts:67-71`; ghi lại khi đã có trả 200 trước kiểm (`:57`); `SYSTEM` không đòi                                  | `MAILBOX_LOCK_EVIDENCE`                                                                                                   | `departure-closure.integration-spec.ts:126,215`                                                                                                                                  | Đạt                           |
| G1  | `subscriptionRenewalPropose` mức tối thiểu hãng | `renewal-record.service.ts:108-110` (`minimumEvidenceRequired` từ `lines.policy.ts:236-238` / `:255`)                              | `RENEWAL_EVIDENCE`                                                                                                        | `subscription-renewal-record.integration-spec.ts:637` (+ `details`)                                                                                                              | Đạt                           |
| G2  | cùng route, `VENDOR_REFUSED`/`DIFFERENT`        | như G1 + `renewal-outcome.service.ts:160-168`                                                                                      | như G1                                                                                                                    | `test/flows/mf5-rightsizing-edges.flow-spec.ts:115` (nightly)                                                                                                                    | Đạt                           |
| G3  | `subscriptionRenewalRecordOutcome`              | `renewal-outcome.service.ts:160-168` (actor hệ thống ⟹ `[]`)                                                                       | như G1                                                                                                                    | `subscription-renewal-legacy-outcome.integration-spec.ts:142,145`                                                                                                                | Đạt                           |
| H1  | `deviceReturn`                                  | `device-receipt.service.ts:86`                                                                                                     | `DEVICE_EVIDENCE`                                                                                                         | `devices-lifecycle.integration-spec.ts:130` (+ `details`)                                                                                                                        | Đạt                           |
| H2  | `deviceReturnTaskComplete` `RECEIVED`           | `return-task-completion.service.ts:101` (chung H4)                                                                                 | như H1                                                                                                                    | không ca riêng RECEIVED; unit `return-task-completion.service.spec.ts`                                                                                                           | Đạt (test một phần)           |
| H3  | `deviceReplace` (máy cũ)                        | `replacement.service.ts:127` (`oldDeviceId`)                                                                                       | như H1                                                                                                                    | `device-replacement.integration-spec.ts:309`                                                                                                                                     | Đạt                           |
| H4  | `NOT_RECOVERED`                                 | `return-task-completion.service.ts:101`; `retireInTx` nhận `attachedEvidenceDocumentIds` (không gắn lần 2)                         | như H1                                                                                                                    | `device-return-task.integration-spec.ts:273`                                                                                                                                     | Đạt                           |
| H5  | `deviceRetire`                                  | `retirement.service.ts:81-82`                                                                                                      | như H1                                                                                                                    | **không có** (cả unit)                                                                                                                                                           | Đạt code / **thiếu test**     |
| H6  | `deviceHolderChange`                            | `holder-change.service.ts:91`                                                                                                      | như H1                                                                                                                    | `devices-lifecycle.integration-spec.ts:69`                                                                                                                                       | Đạt                           |
| H7  | `deviceConditionChange`                         | `condition.service.ts:61`                                                                                                          | như H1                                                                                                                    | **không có**                                                                                                                                                                     | Đạt code / **thiếu test**     |
| H8  | `deviceVoid`                                    | `void.service.ts:45`                                                                                                               | như H1                                                                                                                    | chỉ U `void.service.spec.ts:133`                                                                                                                                                 | Đạt / test một phần           |
| S1  | `saasIssueTransition` → `RESOLVED`              | `saas-issue-handling.service.ts:71-74`; `resolvedAt/reopenUntil` không phụ thuộc chữ `:83`                                         | `SAAS_ISSUE_EVIDENCE`                                                                                                     | `requests/saas-issue-handling.integration-spec.ts:97`                                                                                                                            | Đạt                           |
| S2  | `saasIssueMarkDuplicate`                        | `saas-issue-handling.service.ts:162`                                                                                               | như S1                                                                                                                    | `…saas-issue-handling…:210,216`                                                                                                                                                  | Đạt                           |
| K1  | `licenseKeyUpdate`                              | `license-key.service.ts:211-215`                                                                                                   | `LICENSE_KEY_EVIDENCE`                                                                                                    | `license-key-activations.integration-spec.ts:271`                                                                                                                                | Đạt                           |
| K2  | `subscriptionLineSeatReduction`                 | `subscription-line-correction.service.ts:175`                                                                                      | `SEAT_CHANGE_EVIDENCE`                                                                                                    | `seat-reduction-guards.integration-spec.ts:89`, `subscription-quantity-change-http…:250`                                                                                         | Đạt                           |
| K3  | `subscriptionLineSeatPurchase`                  | `seat-purchase-route.service.ts:87` (và nhánh đổi `:235`)                                                                          | như K2                                                                                                                    | chỉ U `seat-purchase-switch-route.service.spec.ts:207` (nhánh đổi)                                                                                                               | Đạt / **thiếu test route**    |
| K4  | `subscriptionLineSeatCorrection`                | `subscription-line-correction.service.ts:110`                                                                                      | như K2                                                                                                                    | `subscription-quantity-change-http.integration-spec.ts:229`                                                                                                                      | Đạt                           |

**Đếm:** 31/31 chỗ bắt tệp trong code; 24/24 route có trường tệp ở DTO (`git grep evidenceDocumentIdsField` 21 chỗ + `documentIds` O1 + 3 route provisioning).
Không thấy chỗ thừa (route ngoài §3.2 bị đòi tệp). Luồng tự động không đòi tệp: gia hạn tự ghi (`renewal-outcome.service.ts:160`, `isSystemActor`),
khóa hộp thư hệ thống (`mailbox-lock.service.ts` kind `SYSTEM`), sweep SaaS (CHECK `closed_has_moment` đã bỏ vế `resolution`), rút Request/đóng tự động
(`withdrawal-writer.service.ts:39`, `group-line-withdrawer.service.ts:32` không truyền tệp; `grantCancelAction` giữ nguyên). Tác vụ thất bại
(`reportFailure`/`closeFailed`) và làm thay tạm: không đổi; người làm thay gắn tệp của chính mình (kiểm `uploadedByAppUserId === actor`, `document-attach-link.service.ts:29`).

## 3. Bảng AC (SPEC §13)

| AC                                                                                                                           | KL                                   | Bằng chứng                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 31 chỗ trả `EVIDENCE_FILE_REQUIRED` đúng `details`; mỗi chỗ có test integration assert `code` + `details`                    | **Một phần**                         | Code đạt 31/31 (§2). Test route thiếu H5, H7; H8/K3 chỉ unit; P2/H2 không ca riêng. `details` chỉ assert ở một số ca (B1/B2/B3, G1, H1, H6, R1 http). SPEC §11.1 dự kiến 8 file `it-evidence-*` mới — coder dùng lại spec cũ (chấp nhận được, nhưng mất bảng EF-xx một chỗ) |
| `rg "EVIDENCE_REQUIRED'\|RESOLUTION_REQUIRED\|SOFTWARE_REMOVAL_NOTE_REQUIRED" src` chỉ còn `VENDOR_MINIMUM_…` + nhánh nội bộ | **Đạt**                              | grep trên nhánh: chỉ còn `grant-cancellation.policy.ts`, `provisioning-cancellation.service.ts`, `licensing.types.ts:270`, `cancellation-evidence.service.ts` (nội bộ) và `VENDOR_MINIMUM_EVIDENCE_REQUIRED`                                                                |
| M1–M3 chạy trên DB có dữ liệu cũ; `prisma migrate diff` không lệch                                                           | **Một phần (chưa xác minh bởi tôi)** | Đọc tĩnh: chỉ nới, anchor đếm = 1, `RAISE` khi lệch. Migration của `dev` (`20261217…`, `20261221…`) và `plan-switch` (`20261223…`) **không** đụng 14 CHECK này ⟹ thứ tự áp an toàn. Chạy trên dữ liệu cũ: lời khai coder (PG17)                                             |
| Mọi job `ci.yml` xanh; seed v5b chạy thật xanh, mỗi chỗ seed có tệp đọc lại được                                             | **Một phần**                         | CI xanh trên `2df6b51c7` (base cũ). `seed-rerun` (integration 2) xanh ⟹ seed qua API với tệp chạy được. Đọc lại 18 tệp: lời khai. **Sau khi gộp `dev` sẽ đỏ** (I-1)                                                                                                         |
| `openapi.json` xuất lại; `arch:docs:check` xanh; ghi chú FE khớp OpenAPI                                                     | **Một phần**                         | `quality` xanh trên base cũ; gộp `dev` xung đột `routes.md`, `module-graph.md`, số đếm 486/488 (I-1). Mô tả OpenAPI bị rút gọn, trường điều kiện không ghi điều kiện (M-2)                                                                                                  |

## 4. Phát hiện

### I-1 · Important · Nhánh sau `dev` 8 commit: CI xanh không phản ánh kết quả gộp — **hiện tại**

- `git merge-tree --write-tree origin/dev origin/feat/it-evidence-file-required` ⟹ CONFLICT `docs/generated/module-graph.md`, `docs/generated/routes.md`,
  `test/http/platform/openapi-presentation.http-spec.ts:297-298` (nhánh 486→490, `dev` đã 488 ⟹ đúng phải là **492**). `openapi.json` tự gộp nhưng phải xuất lại.
- **Test của `dev` sẽ đỏ sau gộp:** `test/integration/requests/step-sla-grant.integration-spec.ts:87-91` (thêm bởi #134/#137) gọi thẳng
  `POST /provisioning-tasks/{id}/complete` với `{ evidence: 'Done' }`, dùng ở `:180` và `:417` với `.expect(200)`.
  Đường kích hoạt: CI trên commit gộp ⟹ `ProvisioningGrantCompletion.write` (`provisioning-grant-completion.service.ts:67-75`, `required: true`) ⟹ 422 `EVIDENCE_FILE_REQUIRED`.
- Đề xuất: rebase/merge `origin/dev`; sửa test đó dùng `insertProvisioningEvidenceFor`/pool; xuất lại docs + OpenAPI; sửa số 492; chạy lại Backend CI + nightly.

### I-2 · Important · Tương tác chắc chắn vỡ với `plan-switch` và `pre-demo-pass1` — **hiện tại khi gộp cả hai** (ai vào sau phải sửa)

- **plan-switch (Neon):** `test/integration/licensing/plan-switch-provisioning.integration-spec.ts:6` dùng `new ProvisioningHarness()` (kho tệp K = 8/tài khoản/ca,
  `test/support/evidence-file.ts:47-52`); vòng `:123-134` gọi `h.complete` 20 lần trong một ca ⟹ `EvidencePool … pool exhausted (K=8)` ở vòng thứ 5.
  Sửa: `new ProvisioningHarness(24)` (constructor đã có tham số, `provisioning-harness.ts:184`). Unit mới `provisioning-complete-lock.service.spec.ts` gọi
  `service.complete(ACTOR, 'task-grant', { evidence })` — chỉ an toàn nếu grant-completion bị mock (**lý thuyết**, cần CI). File trùng có logic
  (`provisioning.service.ts`, `provisioning.http-errors.ts`, `access-request*.ts`, `catalog.api.ts`, `licensing.api.ts`, `requests-need.messages.ts`) tự gộp được.
- **pre-demo-pass1 (seed):** (a) cả hai thêm phiếu SaaS khóa `S06` khác nghĩa (`shared-demo-v5/service.ts` CONFLICT; nhánh IT: `S06 DUPLICATE`; pre-demo: `S06 IN_PROGRESS`,
  `S07 RESOLVED`, `S08 DUPLICATE`) và `seed-rerun.integration-spec.ts` số `saasIssues` khác nhau. Đề xuất giữ S06–S08 của pre-demo, bỏ S06 của nhánh IT, đếm lại
  `{ NEW: 2, IN_PROGRESS: 2, WAITING_PROVIDER: 1, RESOLVED: 2, DUPLICATE: 1 }`; bước seed của nhánh IT đã tự tải tệp cho mọi `RESOLVED`/`DUPLICATE` nên S07/S08 có tệp.
  (b) test mới `test/integration/optimization/ghost-seat-offboarding.integration-spec.ts:50,116` gửi `accountLock: { note }` không tệp (⟹ 422, `offboarding-left.service.ts:117`)
  và `:83` `mailbox-lock` `send({})` `.expect(200)` (⟹ 422 nếu hộp thư chưa được hệ thống ghi, `mailbox-lock.service.ts:67`).
- **F-1:** chỉ xung đột `module-graph.md`; test F-1 dùng `h.complete` (pool tự chèn) ⟹ ổn (lý thuyết).
- **Nhánh cũ `origin/feat/provisioning-evidence-files`:** nhánh mới không kéo commit nào của nó (merge-base với nhánh cũ là `595cdc487`, tổ tiên của `dev`;
  nội dung tệp provisioning đã có trên `dev`). Gộp nhánh cũ bây giờ xung đột 10+ file ⟹ **đóng nhánh cũ**.

### M-1 · Minor · Lỗ hổng test ở mức route — **hiện tại (thiếu lưới)**

H5 `deviceRetire`, H7 `deviceConditionChange` không có ca thiếu tệp ở bất kỳ mức nào; H8 `deviceVoid` và K3 `subscriptionLineSeatPurchase` (nhánh thường) chỉ có
unit/nhánh đổi. Code đúng (gọi `DeviceEvidenceTrail.attach`/`attachRequiredEvidence`), nhưng một lần refactor bỏ dòng attach sẽ không bị bắt. Đề xuất: thêm 4 ca
`evidenceDocumentIds: []` ⟹ 422 + `details` vào `devices-lifecycle.integration-spec.ts` và `test/http/licensing/seat-purchases.http-spec.ts`.

### M-2 · Minor · Hợp đồng OpenAPI: điều kiện không ghi, mô tả bị rút gọn — **hiện tại (tài liệu)**

- `evidenceDocumentIdsField(purpose, max, condition?)` (`infrastructure/http/dto/evidence-files.dto.ts:4`) có tham số `condition` nhưng **không chỗ nào truyền**
  ⟹ OpenAPI nói "Attach 1 to 3 files" vô điều kiện ở R1/R2 (chỉ khi có tác vụ cần hủy; ngược lại `NOT_APPLICABLE`), G1–G3 (chỉ khi tối thiểu hãng/`VENDOR_REFUSED`/`DIFFERENT`),
  S1 (chỉ `to = RESOLVED`; khác ⟹ `NOT_APPLICABLE`, `saas-issue-handling.service.ts:71-72` — mã này SPEC không nêu cho SaaS), B3 (không đòi khi đã ghi).
- Mô tả route bị cắt mất luật đang đúng: `subscriptionRenewalRecordOutcome` mất "refused while more seats are held than it buys" và luật ghi tiết kiệm; 422 của nó mất
  `details.path nextPeriod.unitPrice`; 422 `deviceHolderChange`/`deviceReplace` bỏ liệt kê mã. Trái memory "API description thorough".
- Nit: dòng trống trong mảng `examples` `revocation-tasks.controller.ts:50`.

### M-3 · Minor · Phạm vi ghi ≠ phạm vi đọc ở K1 và R1 — **hiện tại, ảnh hưởng nhỏ**

`licenseKeyUpdate` cho mọi IT Admin ghi (`license-key.service.ts:195-215`, không kiểm phụ trách — có sẵn từ trước) và `accessRequestCancelForDeparture` chỉ kiểm vai
(`departure-cancellation.service.ts:74`), nhưng đọc tệp theo D-6 hẹp chỉ cho IT phụ trách lô/thuê bao (`license-key-evidence-read.listener.ts:30-37`) hoặc phòng người
thụ hưởng (`request-evidence-read.listener.ts:32-39`). Đường kích hoạt: IT Admin B (không phụ trách) nâng trần key ⟹ `GET /evidence-files?ownerKind=LICENSE_KEY` ⟹ 404 với chính tệp B vừa nộp.
Đúng SPEC TC-13; ghi để Owner biết. Không phải lỗ hổng lộ dữ liệu.

### F-1 · FYI · Route tệp SaaS mở hơn route chung

`GET /saas-issues/{id}/evidence-files` dùng `visible()` (`saas-issue-view.service.ts:200-205`): người báo **hoặc mọi IT Admin**. Đúng SPEC §5.4 ("theo luật `saasIssueGet` hiện có"),
nhưng làm luật D-6 hẹp ở route chung (`SAAS_ISSUE` chỉ IT phụ trách) không còn tác dụng với chủ SaaS. Super Admin không đọc được qua route SaaS (đọc qua route chung).

### F-2 · FYI · Thiết bị không người giữ ⟹ mọi IT đọc

`device-evidence-read.listener.ts:34-35` — đúng M3-2; phần "trừ khi có chỉ định việc không phòng" của SPEC TC-13 chưa làm. Ảnh hưởng: tệp bàn giao cũ đọc được bởi mọi IT khi máy về kho (SPEC đã chấp nhận).

### F-3 · FYI · R1 xét theo tác vụ đã khóa, không theo `request.state`

`ProvisioningCancellationService.lockGrantOf` trả `grantCancelAction(status, 'BENEFICIARY_LEFT', true) === 'CANCEL'` (`provisioning-cancellation.service.ts:52-55`) ⟹
mọi tác vụ mở (QUEUED/RETRY/FAILED/IN_PROGRESS). Lệch chữ SPEC ("kiểm khi `request.state !== EXECUTING`") để phủ `EXTEND` đã nhận khi Request còn `AWAITING_EXECUTION`;
coder ghi ở `OVERNIGHT-DECISIONS.md`. Hành vi khớp EF-R1/R1b (người nghỉ + `FAILED` có tệp ⟹ gắn). Chấp nhận.

### Nit

- `CatalogApi` dùng property injection `@Inject(EvidenceDocumentService)` (`catalog.api.ts:53-54`) thay vì constructor — chạy được trong Nest, lạ với codebase; unit nào `new CatalogApi(...)` sẽ thiếu.
- `renewal-record.service.ts:108-110` gọi `requireEvidenceFiles` trước `assertEvidenceFileList` (TOO_MANY bắt ở `trail.proposed`) — lệch nhẹ thứ tự §5.3, vẫn rollback đúng.
- Seed mỗi trạng thái có tệp chỉ 1 bản ghi (khóa tài khoản 1, gia hạn `VENDOR_REFUSED` 1, SaaS RESOLVED 1/DUPLICATE 1, thiết bị 2) — dưới luật 2–3/trạng thái nhưng là hình fixture có sẵn, không do gói này.
- `document_attachments.evidence_owner_id` không FK (TC-6 đã chốt) — chủ bị xóa để lại hàng mồ côi; chủ thực tế không bị xóa.

## 5. Bảo mật / kiến trúc (đã kiểm, không thấy lỗi)

- **Upload:** mục đích mới chỉ `IT_ADMIN` khai (`contract.policy.ts:53-60`); allowlist PDF/PNG/JPEG + WebP cho mục đích bằng chứng (`:139-141`), kiểm magic bytes (`:194-200`),
  trần `DOCUMENT_MAX_SIZE_MB` không đổi; `READY` của mục đích bằng chứng ẩn khỏi route tài liệu chung (`mayOpen` `:221`).
- **Gắn tệp:** khóa từng tài liệu theo UUID đã sắp, người tải = người gọi, đúng `purpose`, `PENDING_ATTACH`, cùng giao dịch với ghi nghiệp vụ
  (`document-attach-link.service.ts:27-45`; `contract-evidence.service.ts:37-49`); cặp `kind↔purpose` khóa ở code (`assertEvidenceOwnerPurpose`) và DB
  (`20261222000100…` CHECK `purpose_fits_owner`). Giao dịch lỗi ⟹ tệp giữ `PENDING_ATTACH`, dùng lại được (không mồ côi mới).
- **Đọc tệp:** `EvidenceFileQueryService` (`contract-evidence-query.service.ts:15-30`) kiểm chủ tồn tại + `canRead` của module chủ ⟹ 404; link chỉ ký khi tệp thuộc đúng chủ
  (`document.repo.ts` `findReadyOfEvidenceOwner`) ⟹ không IDOR. 7/7 kind có listener đăng ký (devices, personnel, requests, 4 ở licensing). `Cache-Control: no-store`, audit `DOCUMENT.LINK_ISSUED`.
- **ADR-0019:** module ngoài chỉ import `catalog/public/*` (`CatalogApi`, `EvidenceReadAccess`, `catalog.errors`); lớp chung ở `src/core/evidence`, mapper ở `src/infrastructure/http/errors`.
  Storage dùng `ObjectStoragePort` sẵn có (không đổi cấu hình local/R2) — đường production giống tệp provisioning đã chạy; seed thật (MinIO) đi qua upload/complete thật.
  Test dùng `insertPendingFiles` chèn hàng `PENDING_ATTACH` thẳng DB (bỏ qua upload/magic bytes) — chỉ ở test, production không có đường này.

## 6. Test / gate / manifest bị đổi

- 31 dòng `it(` bị xóa/76 thêm: đối chiếu từng cặp — **đều là đổi tên theo luật mới** (vd. "refuses to resolve without a result" ⟹ "requires evidence to resolve…"); ca map `NOT_IN_CHARGE` SaaS
  chuyển sang `saas-issue/evidence/saas-issue.http-errors.spec.ts`. Không thấy xóa ca không thay thế.
- Đổi kỳ vọng hợp lệ: CHECK nới (`provisioning-revocation-constraints`, `provisioning-task-constraints`, `seat-ledger-constraints`), `K1_CHECKLIST_INCOMPLETE` thiếu chữ ⟹ `EVIDENCE_FILE_REQUIRED`.
- Số đếm: `openapi-presentation` 486→490; `seed-rerun` `saasIssues` thêm `DUPLICATE: 1` (do S06); **không** đổi `seatStates` (ca flaky EXCLUDED 22/20 coder báo — không che).
- Manifest: `api-coverage-manifest-provisioning-evidence.ts` +4 route đọc, `openapi-example-route-codes-*` thêm mã mới/bỏ mã cũ, `openapi-example-messages-provisioning-evidence.ts`.
- `eslint-suppressions.json` bỏ 2 suppression của `departure-cancellation.service.ts` (siết, tốt).

## 7. Thay đổi contract API (cho mô tả FE)

**Không multipart.** Tệp đi bằng `documentId` tải trước: `POST /documents` (purpose mới) ⟹ PUT ⟹ `POST /documents/{id}/complete` ⟹ gửi id trong route ghi.

- **Mục đích mới** (`documentCreate.purpose`, chỉ IT Admin): `CANCELLATION_EVIDENCE`, `ACCOUNT_LOCK_EVIDENCE`, `MAILBOX_LOCK_EVIDENCE`, `RENEWAL_EVIDENCE`, `DEVICE_EVIDENCE`,
  `SAAS_ISSUE_EVIDENCE`, `LICENSE_KEY_EVIDENCE`, `SEAT_CHANGE_EVIDENCE`; WebP nhận cho mọi mục đích bằng chứng.
- **Trường mới** `evidenceDocumentIds: uuid[] (≤ 20 ở DTO, 1–3 ở service)` trên 23 route (B2: `accountLock.evidenceDocumentIds`); O1 giữ `documentIds` (bỏ `.min(1)`, tổng 20/ca).
  `null` ⟹ `VALIDATION_ERROR`; vắng/`[]` ⟹ `EVIDENCE_FILE_REQUIRED`.
- **Ô chữ thành tùy chọn:** `evidence`, `note`, `accessEvidence` (provisioning), `note` R1/R2 (transfer vẫn bắt `note` lý do), `note` B1/B2/B3, `note`/`minimumTotalNote`/`outcomeNote` G1–G3,
  `reason` H4/H5/H8, `softwareRemoval.note` khi `NOT_REMOVABLE`, `resolution` S1, `reason` S2, `note` K1/K2/K4. Response: `accountLock.note`, `retirementReason`, `voidReason`,
  `resolution`, `duplicateReason`, entry `body` có thể `null` (entry SaaS `RESOLVED`/`DUPLICATE` không chữ trả câu chuẩn theo locale).
- **Mã mới:** 422 `EVIDENCE_FILE_REQUIRED` `details { field, purpose, maxFiles }`; 422 `EVIDENCE_FILE_INVALID` `details { problem ∈ TOO_MANY|DUPLICATE|NOT_FOUND|PURPOSE_MISMATCH|ALREADY_ATTACHED|NOT_READY_TO_ATTACH|NOT_APPLICABLE }`
  (provisioning giữ `PROVISIONING_TASK.EVIDENCE_FILE_INVALID`, O1 giữ `OUT_OF_PROCESS_CASE.DOCUMENT_INVALID`); 404 `EVIDENCE_FILE.NOT_FOUND` ở route đọc.
- **Mã bỏ:** `PROVISIONING_TASK.EVIDENCE_REQUIRED`, `REVOCATION.NOTE_REQUIRED`, `ACCESS_REQUEST.EVIDENCE_REQUIRED`, `SAAS_ISSUE.RESOLUTION_REQUIRED`,
  `DEVICE.SOFTWARE_REMOVAL_NOTE_REQUIRED`, `DEVICE_RETURN_TASK.SOFTWARE_REMOVAL_NOTE_REQUIRED`; `SAAS_ISSUE.REASON_REQUIRED` chỉ còn ở mở lại phiếu.
- **Route đọc mới (4):** `GET /evidence-files?ownerKind&ownerId&page&pageSize≤100` (`evidenceFileList`), `POST /evidence-files/{fileId}/links?ownerKind&ownerId` (`evidenceFileLink`) — IT phụ trách + Super Admin;
  `GET /saas-issues/{id}/evidence-files`, `POST /saas-issues/{id}/evidence-files/{fileId}/links` — người báo + IT Admin.
- **Màn FE/Mobile sẽ vỡ khi BE lên trước** (Mobile không gọi, `QĐ-61b`): 3 màn provisioning (`provisioning-action-dialog.tsx` — chỉ vỡ khi IT không đính tệp), đóng Request/dòng khi nghỉ/chuyển,
  khóa tài khoản / mở thu hồi kèm khóa / khóa hộp thư, đề xuất gia hạn + ghi kết quả legacy, `device-lifecycle-dialog.tsx` (trả/đổi người giữ/tình trạng/loại/void/thay), `device-return-completion.tsx`,
  đóng/đánh trùng phiếu SaaS (+ người báo xem tệp ở `employee-issue-detail.tsx`), nâng trần key (`catalog-license-keys`), mua/giảm/sửa ghế (`seat-purchase`, `catalog-subscription-detail`),
  `out-of-process-close-dialog.tsx` (REVOKED). FE phải thêm `EVIDENCE_FILE_REQUIRED`/`EVIDENCE_FILE_INVALID` vào danh sách dịch, bỏ `ACCESS_REQUEST.EVIDENCE_REQUIRED`.

## 8. Phần chưa kiểm

- Không chạy test/typecheck/migration (theo yêu cầu). Chạy M1–M3 trên DB có dữ liệu cũ và đọc lại 18 tệp seed: **lời khai coder, chưa xác minh**.
- Không đọc toàn bộ `openapi.json` (+1675 dòng) và ~170 file test; đọc kỹ test của các chỗ §2 và grep toàn bộ thay đổi tiêu đề ca.
- Kết quả CI sau khi gộp `dev`/`plan-switch`/`pre-demo-pass1`: suy luận tĩnh (I-1, I-2), chưa có run.
- Không đối chiếu từng dòng ghi chú FE với OpenAPI đã xuất; không kiểm FE-web thực tế ngoài grep tên file.
- Audit `evidenceDocumentIds` trong `after` của từng sự kiện: kiểm ở các service đã đọc (provisioning, request, line, OOP, khóa, gia hạn, thiết bị, SaaS, key, ghế) — không kiểm test audit từng sự kiện.
