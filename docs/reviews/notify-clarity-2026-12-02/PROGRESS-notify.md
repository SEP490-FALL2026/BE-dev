# PROGRESS — Gói `notify-clarity`

- **Nhánh:** `feat/notify-clarity`
- **Nhánh gốc:** `origin/int/redesign-w8` (R2-1; đợt 8 chưa squash vào `origin/dev`)
- **SHA gốc:** `51d306fb283b6b8d4bf1d24c095c5913e1038e35` (`51d306fb2`)
- **Skill Preflight đã đọc:** `ponytail` (mức full), `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, `.claude/skills/be-quick-check/SKILL.md`
- **Tài liệu đã đọc:** `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md`, `SPEC.md` (1.1), `PLAN.md` (1.1), `REVIEW-opus.md`, `REVIEW-opus-r2.md`
- **Đối chiếu snapshot (`2dea6f6af..HEAD`):** chỉ đổi `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.ts` (2 dòng, ngoài phạm vi gói). Toàn bộ file `src` của gói khớp nguyên bản.
- **Fixture T11 `ghost-seat-g3-g4.integration-spec.ts`:** ứng dụng của fixture có IT Admin phụ trách dùng được (nếu không thì fallback Super Admin) ⟹ đúng 1 người nhận theo F4 (`QĐ-118g`).

## Bảng tiến độ

| Task | Trạng thái | Commit                                             | Ghi chú                                                                                                                                            |
| ---- | ---------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0   | done       | `ab9e7d7e3`                                        | Khởi tạo worktree, đối chiếu snapshot, tạo sổ theo dõi                                                                                             |
| T1   | done       | `a70cd5da2`                                        | Tách 7 mã MF-1 IT sang `notification-texts-mf1-it.types.ts` (382 dòng MF-1)                                                                        |
| T2   | done       | `5309abb91`                                        | `NameKind` `EMPLOYEE_DETAIL` + formatter `:person`                                                                                                 |
| T2b  | done       | `0956340b6`                                        | Biến thể lồng 1 mức + `templateBranches`/`templateVariants` ở cả 4 spec (R2-3)                                                                     |
| T3   | done       | `13616a06c`                                        | `EmployeeDirectoryRepo.labelsOf` ("Họ tên (mã NV)") + `name-sources.integration-spec.ts`                                                           |
| T4   | done       | `f3108f284`                                        | `requestPeopleParams`, `REQUEST_READY_FOR_GRANT`, F2/F6, đích mở `SUPER_ADMIN`, chuyển 3 ca spec 399→359 dòng (R2-2)                               |
| T5   | done       | `87ff09d84`                                        | `STEP_ASSIGNED` ×8 + `STEP_CLOSED_BY_WITHDRAWAL` (D-2, R2-4); `request-status-rules.policy.spec.ts` = 370 dòng                                     |
| T6   | done       | `e8e6511a4`                                        | F3 Super Admin fallback + I-1 `beneficiaryEmployeeId` + R2-8; CI giữa chặng `46662709377`                                                          |
| T7   | done       | `1056dc4cf`                                        | `BeneficiaryGoneItNotice` (`departmentId`, `requesterEmployeeId`) + `ProvisioningTaskFrame` (`taskKind`, `planId`) + R2-5                          |
| T8   | done       | `6df06170d`                                        | `PersonnelNotifier` (`departmentId`) + 5 câu org (`ABRUPT_DEPARTURE`, `REVOCATION_OVERDUE`, `BLOCKED`, `LOCK_OVERDUE`, `TRANSFER_REVOKING`) + R2-5 |
| T9   | done       | `f0d50de9b`                                        | `LicensingAlerts.placementOf`, `leaverAccessAlert` + `departmentId`, `RevocationTaskFactory.notifyIfNeverPlaced` + `planId`                        |
| T10  | done       | `4d12bd5b0`                                        | Mã mới `REVOCATION_TASK_OPENED` (M-3, I-3: kiểm `actors.length === 0` trước khi trừ `actor`) + `revocation-task-opened-notice.integration-spec.ts` |
| T11  | done       | `1202af9b4`                                        | F4 `UsageStaleNoticeService` + `CatalogApi` + `usage-stale-recipients.integration-spec.ts` + R2-7 (`ghost-seat-g3-g4.integration-spec.ts`)         |
| T12  | done       | `37ba26ac3`                                        | `LICENSE_EXPIRY_REMINDER` (+ `departmentId`, IT `:person`) + `RENEWAL_WINDOW_OPENED` (C-1 = A)                                                     |
| T13  | done       | `cb7d339ae`                                        | `SUBSCRIPTION_RENEWAL_ALERT` (lồng `audience`), `RED_ALERT` (`tellRedAlert`, 3 nhánh), `KEPT` (+ `workspaceId`)                                    |
| T14  | done       | `514cb9f3b`                                        | `OUTCOME_RECORDED` (`previousQuantity`, `renewalOn`, giữ `RecordedBy` M-7), `AUTO_RENEWAL_INCIDENT`, `EXPIRY_MARKED`                               |
| T15  | done       | `a904ca893`                                        | Lô §7.3 (`EMPLOYEE_PROFILE_UPDATED`, `PERSONNEL_EVENT_RECORDED`, `STEP_SLA_NO_SUPERIOR`) + comment F7                                              |
| T16  | done       | `783745ed4`, `dcc3022f2`, `17f47471d`, `daaf8ca2f` | Sửa integration test + xử lý review độc lập (`code-reviewer` pro: `unplaced-work-designation`, 5 mã `clarity-ops`, `arch:graph`) + CI & nightly    |
| T17  | pending    | —                                                  | Catalogue FE (`Docs/Figma UI-UX/API-Integration/catalog/notifications.md` + `changes/CHANGELOG.md`, R2-9) — thực hiện sau khi PR merge vào `dev`   |

## CI & Nightly

- **Baseline `int/redesign-w8`:** CI `46647615422` (`success`, 0 test đỏ); nightly `46634853884` (`flows`: 1 ca đỏ có sẵn `BR-MF1-06h` ở `mf1-request-contract.flow-spec.ts`).
- **CI `46693713525` (16:38 UTC, head `17f47471d`):** `quality` PASS, `http-contract` PASS, `integration-inband` PASS, `integration (3)` PASS, `e2e-smoke` PASS; duy nhất 1 ca của gói còn đỏ (`request-status-notifications.integration-spec.ts:731` — đã sửa ở `daaf8ca2f`).
- **CI `46699082762` (17:05 UTC, head `daaf8ca2f`):** `quality` PASS, `http-contract` PASS, `e2e-smoke` PASS, **`request-status-notifications.integration-spec.ts` PASS**; 0 test đỏ thuộc phạm vi `notify-clarity`. Các file đỏ khác (`seed*`, `year-start-commitments`, `group-request-edge`, `department-effective-year-r2`) **đỏ cả trên `dev`** từ ngày 02/12 giờ VN do test/seed phụ thuộc ngày lịch — **không** phải lệch múi giờ UTC (đính chính điều phối 02/12 theo review `REVIEW-NOTIFY-CLARITY-opus.md` §4; `seed-bootstrap` cũng đỏ ở `46693713525`). Đã sửa ở `fix/dec-date-tests` (PR #124), nhánh này đã merge nhánh đó và rebase lên `dev`.
- **Nightly `46687254531` (R2-6):** `flows` chỉ fail 1 ca pre-existing `BR-MF1-06h` trùng baseline `46634853884` (**0 tên đỏ mới**).
