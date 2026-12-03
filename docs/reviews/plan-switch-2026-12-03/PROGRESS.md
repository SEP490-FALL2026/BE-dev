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

## Bảng ánh xạ AC-1…AC-20 ⟹ Test

| AC    | Nội dung chính                                                   | Test kiểm chứng |
| ----- | ---------------------------------------------------------------- | --------------- |
| AC-1  | Chặn gửi Request gói khác cùng app khi không có `switchFromAssignmentId` (`409 HOLDS_OTHER_PLAN`) | `plan-switch.policy.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-2  | Chấp nhận gửi Request có `switchFromAssignmentId` hợp lệ, lưu & đọc `planSwitch` | `plan-switch.policy.spec.ts`, `access-request-query.service.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-3  | Chặn mở song song 2 gói khác cùng app (`409 OTHER_PLAN_REQUEST_OPEN`) kể cả gửi đồng thời | `plan-switch.policy.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-4  | Từ chối `switchFromAssignmentId` không hợp lệ (`422 SWITCH_SOURCE_INVALID` với `reason`, gồm `NOT_GRANTED`) | `plan-switch.policy.spec.ts`, `has-pending-grant-task.spec.ts` |
| AC-5  | Chặn 2 Request cùng trỏ 1 quyền nguồn (`409 SWITCH_SOURCE_BUSY`) | `plan-switch.policy.spec.ts` |
| AC-6  | Cấp xong đổi gói ⟹ tự mở thu hồi `PLAN_SWITCH`, hạn +2 ngày làm việc | `plan-switch-revocation.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-7  | Quyền cũ đã có tác vụ thu hồi mở ⟹ chỉ thêm nguồn `PLAN_SWITCH`, không mở tác vụ thứ 2 (Q-8) | `plan-switch-revocation.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-8  | Quyền nguồn đi qua gia hạn (`predecessor_id`, kể cả `valid_from` tương lai) ⟹ tìm bản ghi sống cuối chuỗi | `live-successor.repo.spec.ts`, `plan-switch-revocation.service.spec.ts` |
| AC-9  | Quyền cũ đã kết thúc trước khi cấp xong ⟹ `NOTHING_TO_REVOKE`, không mở thu hồi | `plan-switch-revocation.service.spec.ts` |
| AC-10 | Chính sách lỗi `openRevocation` (§3.3): lỗi dự kiến ⟹ `NOT_REVOKED` + `PLAN_SWITCH_MANUAL_REVOKE`; lỗi hạ tầng ⟹ rollback | `plan-switch-revocation.service.spec.ts` |
| AC-11 | Cấp đổi gói vào cùng thuê bao với quyền nguồn / chuỗi tiến ⟹ `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (Q-6) | `provisioning-switch-same-sub.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-12 | Preview trả `otherPlansHeld` (giá/tháng, `paidThroughOn` K1, `revocationUnderWay`) & `canSubmit` | `request-preview-plan-switch.service.spec.ts`, `plan-switch-submit.integration-spec.ts` |
| AC-13 | Gia hạn quyền đang có Request đổi gói mở ⟹ `409 RENEWAL_REQUEST.SWITCH_PENDING` | `renewal-request-plan-switch.service.spec.ts` |
| AC-14 | Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` & thông báo `PLAN_SWITCH_OLD_PLAN_REVOKING` / `PLAN_SWITCH_MANUAL_REVOKE` | `plan-switch-revocation.service.spec.ts`, `notification-texts-licensing.types.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-15 | Request nhóm: dòng người giữ gói khác bị từ chối `HOLDS_OTHER_PLAN`; Phiếu chặn trùng app `DUPLICATE_APPLICATION_IN_TICKET` | `request-ticket-plan-switch.service.spec.ts`, `group-submission-facts.service.spec.ts` |
| AC-16 | Cross-check AI `SAME_GROUP_HELD` loại gói nguồn `switchFromAssignmentId` | `policy-cross-check-plan-switch.service.spec.ts` |
| AC-17 | Thứ tự khóa `beforeLock` (`holdBeneficiaryOfTask → lockLiveRevocation → repo.lock`) chịu 10x song song cấp đổi gói \|\| nghỉ việc, 0 `40P01` | `provisioning-complete-lock.service.spec.ts`, `plan-switch-provisioning.integration-spec.ts` |
| AC-18 | Quyền theo vai (Super Admin / Người duyệt chi, không Request) ngoài GH-4 & không bị thu hồi; Người duyệt chi bị chặn gửi Request (`422 REQUEST_PARTY.INELIGIBLE` theo SPEC 2.2) | `plan-switch.policy.spec.ts`, `plan-switch-revocation.service.spec.ts` |
| AC-19 | Request tiếp tục trễ (`toleratedSeatId`) không bị GH-4; nộp lại sau khi bị trả về kiểm tra lại GH-4 | `plan-switch.policy.spec.ts`, `request-resubmission.service.spec.ts` |
| AC-20 | Seed v5b hợp lệ (R49 `switchFrom: 'R39'`, R55 `switchFrom: 'R54'`), kiểm toàn seed ≤ 1 gói `K1`/`K2` mỗi người × app trừ `switchFrom` | `shared-demo-v5-requests.spec.ts` + chạy seed Docker thật ở CK-3 |
