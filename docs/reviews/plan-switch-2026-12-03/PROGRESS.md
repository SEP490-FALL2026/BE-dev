# Tiến độ gói plan-switch (`feat/plan-switch`)

## Bước 0 — Baseline

- **Branch:** `feat/plan-switch` (tách từ `origin/dev`)
- **Base SHA:** `aa533e6ea51a8e907d54f8644cfa34ca612a557f` (`docs(coordinator): 03/12 decisions, plan-switch SPEC/PLAN 2.2, case matrices, code reviews (#140)`)
- **SPEC/PLAN áp dụng:** SPEC 2.2 / PLAN 2.2 (có sẵn trên `origin/dev` sau PR #140; điểm khác 2.1: AC-18 theo Q-A1 = A — Người duyệt chi bị chặn gửi Request bằng 422 `REQUEST_PARTY.INELIGIBLE`).
- **3 migration cuối trên `origin/dev`:**
  - `20261217000000_requests_not_required_decided_at`
  - `20261221000000_invoice_signing_records`
  - `20261221000100_exchange_rate_source_vcb`
- **Trạng thái 3 gói đi trước trên `origin/dev`:**
  - `invoice-one-touch`: **ĐÃ VÀO `dev`** (PR #139 `ebdb12c55`)
  - `it-evidence-file`: **CHƯA VÀO `dev`** (ghi chú test thu hồi vào `OVERNIGHT-DECISIONS.md`)
  - `f1-boundary-month`: **CHƯA VÀO `dev`**
- **Baseline check:** `pnpm install --frozen-lockfile`, `pnpm prisma:generate`, `pnpm typecheck`, baseline `pnpm jest` (36/36 suites, 341/341 tests) — XANH.

## Bảng theo dõi task

| Task | Trạng thái | Commit | Ghi chú |
| ---- | ---------- | ------ | ------- |
| T1   | xong       | `62455ce2c` | Pure GH-4 policy `plan-switch.policy.ts` + 16 unit tests |
| T2   | xong       | `34db3ff19` | Migrations `20261223000100` & `20261223000200` (enum riêng), Prisma models, `REVOCATION_SOURCES` |
| T3a  | xong       | `742f304b9` | Submit GH-4, `LicensingApi.hasPendingGrantTask`/`listLiveRevocationAssignmentIds`/`findAssignmentsByIds`, `PlanSwitchFactsService`, resubmission recheck |
| T3b  | xong       | `bbed0908b` | Preview `otherPlansHeld` (`monthlyPrice`, `k1PaidThroughOn`, `revocationUnderWay`), `canSubmit` |
| T4   | xong       | `18f2efc0a` | Ticket GH-4 + `DUPLICATE_APPLICATION_IN_TICKET`; Group request `HOLDS_OTHER_PLAN` |
| CK-1 | xong       | `f5aacb5f2` | Tách L0 sạch, bỏ `Promise.all` trên `tx`, gates 19/19 xanh, CI #1 (`47048830796`) |
| T5a  | xong       | `0db784bda` | `AssignmentChainRepo.liveSuccessorOf` (đi tới, gồm `valid_from` tương lai), `beforeLock` trong `ProvisioningService.complete` |
| T5b  | xong       | `527cb9eff` | `PlanSwitchRevocationService.afterGrantCompleted` (`addWorkingDays(+2)`), bảng chính sách lỗi §3.3, audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` |
| T5c  | xong       | `3d8f8c312` | Thông báo `PLAN_SWITCH_OLD_PLAN_REVOKING`, `PLAN_SWITCH_MANUAL_REVOKE`, nhãn `PLAN_SWITCH` |
| T6   | xong       | `86b7a5c99` | `forwardSubscriptionsHeldFrom`, `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (Q-6) |
| T7   | xong       | `8c33314d8` | `409 RENEWAL_REQUEST.SWITCH_PENDING` qua chuỗi `listRightChainsOf` |
| CK-2 | xong       | `aa5b8f380` | Sửa line gate `audit-action-catalog`, tách spec <400 dòng, CI #2 (`47051279568`) |
| T8a  | xong       | `aa8986242` | `AccessRequestView.planSwitch`, `k1PaidThroughOn`, `pnpm openapi:export`, `docs/generated/module-graph.md` |
| T8b  | xong       | `b56c6b266` | Loại gói nguồn `switchFromAssignmentId` khỏi `SAME_GROUP_HELD` trong `PolicyCrossCheckService` |
| T9   | xong       | `916921d73` | Seed v5b: `switchFrom: 'R39'` trên R49; thêm R54 (`chatgpt-plus`) & R55 (`chatgpt-team`, `switchFrom: 'R54'`) cho `NV-ENGH`; 56/56 seed specs xanh |
| Test | xong       | `c30e9c57a` | Integration specs PostgreSQL: `plan-switch-provisioning.integration-spec.ts` (AC-6/7/11/14/17 10x) & `plan-switch-submit.integration-spec.ts` (AC-1/2/3/12) |
| T10  | xong       | (commit hiện tại) | Cập nhật `requests/README.md`, `licensing/README.md`, tạo `FE-NOTES.md`, `DOCS-CHANGES.md`, cập nhật `PROGRESS.md` & `OVERNIGHT-DECISIONS.md` |
| CK-3 | đang làm   | — | Rebase check, CI #3 full green, Docker seed v5b thật |

## Bảng ánh xạ AC-1…AC-20 (theo đúng số SPEC 2.2 §11) ⟹ Test

| AC    | Trạng thái | Nội dung SPEC 2.2 §11 | Test kiểm chứng |
| ----- | ---------- | --------------------- | --------------- |
| AC-1  | Đạt        | Giữ gói khác cùng app, gửi không khai ⟹ `409 ACCESS_REQUEST.HOLDS_OTHER_PLAN` | `access-request.service.spec.ts`, `plan-switch.policy.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-2  | Đạt        | Khai `switchFromAssignmentId` hợp lệ ⟹ 201, `planSwitch.fromPlan.name` & `fromPaidThroughOn` (K1) khác null, GH-2 +1 | `access-request.service.spec.ts`, `plan-switch-submit.integration-spec.ts` (K2 + K1) |
| AC-3  | Đạt        | Gửi song song 2 gói khác cùng app ⟹ `409 OTHER_PLAN_REQUEST_OPEN` | `plan-switch.policy.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-4  | Đạt (unit) | Đích không K1/K2 (vd. K4) ⟹ không dính GH-4 | `plan-switch.policy.spec.ts` |
| AC-5  | Đạt (unit) | Khai `X` sai (6 reason) ⟹ `422 SWITCH_SOURCE_INVALID` với `reason` tương ứng | `plan-switch-facts.spec.ts`, `has-pending-grant-task.spec.ts` |
| AC-6  | Đạt        | Cấp xong đổi gói ⟹ 1 tác vụ `REVOKE` `PLAN_SWITCH`, `due_on` = ngày cấp + 2 ngày làm việc, thông báo + Audit `REVOKE_AFTER_GRANT` | `plan-switch-revocation.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-7  | Đạt        | Rút / từ chối Request đổi gói ⟹ quyền Plus còn mở, 0 tác vụ thu hồi | `plan-switch-submit.integration-spec.ts` |
| AC-8  | Đạt        | Quyền cũ đã có tác vụ thu hồi sống ⟹ giữ 1 tác vụ, thêm lý do `PLAN_SWITCH` | `plan-switch-revocation.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-9  | Đạt (unit) | Quyền cũ đã hết trước khi cấp xong ⟹ `NOTHING_TO_REVOKE`, không mở thu hồi | `plan-switch-revocation.service.spec.ts` |
| AC-10 | Đạt (unit) | Đổi gói mở ⟹ gia hạn `409 RENEWAL_REQUEST.SWITCH_PENDING`; gia hạn chờ ⟹ đổi gói `409 SWITCH_SOURCE_BUSY RENEWAL_OPEN` | `renewal-switch-pending.service.spec.ts`, `plan-switch.policy.spec.ts` |
| AC-11 | Đạt        | Một thuê bao 2 dòng A1/A2; cấp đổi gói A2 trên cùng thuê bao ⟹ `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION`, 0 quyền mới | `provisioning-switch-same-sub.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-12 | Đạt (unit) | Phiếu trùng app ⟹ `DUPLICATE_APPLICATION_IN_TICKET` (và `SWITCH_SOURCE_INVALID` giữ `details.reason`); Request nhóm ⟹ `HOLDS_OTHER_PLAN` | `request-ticket-plan-switch.service.spec.ts`, `group-submission-facts.service.spec.ts` |
| AC-13 | Đạt        | R-49 không đổi: test MF-3 ân hạn nguyên vẹn; không đọc/ghi `replaces_assignment_id` cho đổi gói | Các spec R-49/MF-3 hiện có giữ nguyên |
| AC-14 | Đạt        | Hoàn tất thu hồi `PLAN_SWITCH` K1 qua route thật (`RENEWAL_CANCELLED`, `STILL_EMPLOYED`): K1 tháng trả 1.000.000 (1 dòng `REVOKED`); K1 12 tháng trả 0 (0 dòng `REVOKED`) | `plan-switch-k1-commitment-release.integration-spec.ts` |
| AC-15 | Đạt        | Seed v5b xanh; R49 có `planSwitch`; R55 mở tác vụ `PLAN_SWITCH` | `shared-demo-v5-requests.spec.ts`, `seed-demo-v5-states.integration-spec.ts`, `seed-rerun.integration-spec.ts` |
| AC-16 | Đạt        | `liveSuccessorOf` đi tới trên DB thật (7 ca gồm `RENEWAL_CARRY` `valid_from` tương lai, đã bắt đầu, chuỗi nối, `HANDOVER`, hết hạn, failed/cancelled) | `live-successor.integration-spec.ts`, `live-successor.repo.spec.ts` |
| AC-17 | Đạt        | 10x song song hoàn tất cấp đổi gói ∥ luồng ghi nghỉ việc MF-2 thật (`BLOCK_NOW`), 0 `40P01`, còn 1 tác vụ thu hồi sống | `provisioning-complete-lock.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-18 | Đạt (unit) | Quyền theo vai (Super Admin / Người duyệt chi, không Request) ngoài GH-4 & `ROLE_RIGHT`; Người duyệt chi gửi Request ⟹ `422 REQUEST_PARTY.INELIGIBLE` | `access-request.service.spec.ts`, `plan-switch-facts.spec.ts`, `plan-switch-revocation.service.spec.ts` |
| AC-19 | Đạt (unit) | Request tiếp tục trễ (`redirect`, `toleratedSeatId`) miễn GH-4 (ca gửi lại sau Trả về xem D-6) | `access-request.service.spec.ts` |
| AC-20 | Đạt (unit) | `openRevocation` ném `RevocationRefusedError` ⟹ cấp vẫn `COMPLETED`, Audit `NOT_REVOKED`, báo IT (hoặc Super Admin nếu phòng không có IT) | `plan-switch-revocation.service.spec.ts` |
