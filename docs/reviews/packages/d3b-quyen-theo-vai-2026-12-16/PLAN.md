# PLAN Đợt 3b — Quyền theo vai (R8) — bản 0.1 nháp — 16/12/2026

> **Trạng thái:** nháp, đi cùng SPEC 0.1; chưa EGM, chưa giao code. SPEC thắng PLAN.
>
> - **Một làn:** Neon, nhánh `feat/d3b-role-right` từ `origin/dev` **sau khi Đợt 3 (A-cat, A-req, B) merge hết**.
> - **Người code:** `superpowers:executing-plans` + `superpowers:test-driven-development` từng task; `create-migration` + `prisma-migration-reviewer` cho T1; `superpowers:verification-before-completion` cuối làn.
> - **Luật cứng:** `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md` (vùng nhạy cảm ⟹ SPEC hai nghĩa thì dừng task, hỏi).
> - Trên máy chỉ `be-quick-check`; integration, http, nightly, MUT chạy CI.

## Task (theo thứ tự; mốc CI sau T2 và cuối làn)

### T1 — Migration (SPEC §4) · không VD riêng

- Tạo: `prisma/migrations/20261231010400_licensing_role_right_values/migration.sql`, `prisma/migrations/20261231010500_licensing_role_right_flag/migration.sql`, test migration `test/integration/licensing/role-right-migration.integration-spec.ts` (CHECK mới chặn hàng sai; guard bất biến chặn đổi `role_right`, `role_right_lot_id`).
- Sửa: `prisma/models/licensing.prisma` (cột, quan hệ lô), `prisma/models/catalog.prisma` (enum `EvidenceOwnerKind`, `DocumentPurpose` nếu ở đó), `prisma/models/*` chứa `AssignmentSource`, `RevocationSource`.
- Tên migration phải lớn hơn migration cuối đã merge lúc làm; không ⟹ dừng, báo điều phối.

### T2 — Ghi quyền theo vai (SPEC §3.1) · VD-1 → VD-16 · MUT-1 → MUT-5

- Tạo capability `src/modules/licensing/role-right/`:
  - `role-right.controller.ts` (`POST /role-rights` `roleRightGrant`, `GET /role-rights` `roleRightList`, `@Controller({ version: '1' })`, `RequireRoles('IT_ADMIN')` cho POST; `IT_ADMIN`, `SUPER_ADMIN` cho GET).
  - `role-right.service.ts` (`grant`), `role-right.policy.ts` (+ spec: ánh xạ lỗi, kiểm `ALREADY_HELD` theo gói thuần), `role-right.dto.ts` (+ spec), `role-right.errors.ts`, `role-right.http-errors.ts`, `role-right.repo.ts` (đọc `ALREADY_HELD` theo `employee_id` + `plan_id`; danh sách §3.2).
- Sửa:
  - `licensing/assignment/assignment.repo.ts` (`NewAssignment` thêm `grantedOn`, `roleRight`, `roleRightLotId`; `toRecord` đọc cột mới).
  - `licensing/license-key/license-key.repo.ts` (`lockFreeOfLot`) + spec.
  - `licensing/licensing.module.ts` (controller, provider).
  - `notifications` mã `ROLE_RIGHT_GRANTED` + chữ; `audit/action-catalog` `ROLE_RIGHT.GRANTED` (theo cách các mã hiện có được khai; tên tệp ghi PROGRESS).
  - `openapi.json`, `docs/generated/*`, manifest / `openapi-example-route-codes-*` / `openapi-example-messages-*`, số route ghim `openapi-presentation.http-spec.ts` (+2).
- Test: `test/integration/licensing/role-right.integration-spec.ts` (VD-1 → VD-13, VD-17), `test/integration/licensing/role-right-concurrency.integration-spec.ts` (VD-11, VD-14, VD-15, VD-16: 2 connection, barrier theo `test/support/concurrency-harness.ts`), `test/http/licensing/role-right.http-spec.ts` (validation body, 403).
- **Mốc CI 1** sau T2.

### T3 — Bằng chứng qua route chung (SPEC §3.3) · VD-18 · MUT-11

- Tạo `licensing/role-right/role-right-evidence-read.listener.ts` (+ spec), mẫu `license-key/license-key-evidence-read.listener.ts`; đăng ký ở `licensing.module.ts`.
- Kiểm `catalog/contract/contract.policy.ts` (danh sách purpose / cặp owner–purpose cho attach) nhận `LICENSE_ASSIGNMENT` + `ROLE_RIGHT_EVIDENCE`; sửa nếu thiếu.

### T4 — Gia hạn + thôi vai (SPEC §3.4, §3.5) · VD-19 → VD-26 · MUT-6 → MUT-9

- Sửa `licensing/assignment/assignment-carry.repo.ts` (chép `role_right`, `role_right_lot_id`) + spec.
- Sửa `licensing/provisioning/revocation-open.policy.ts` (+ spec), `revocation.policy.spec.ts` (danh sách nguồn ghim), `licensing/public/licensing.types.ts` (`REVOCATION_SOURCES` thêm `ROLE_ENDED`).
- Tạo `licensing/role-right/role-right-end.job.ts`, `role-right-end.service.ts` (+ spec), theo `expiry/expiry-revocation.{job,service}.ts`; `AssignmentRepo.openRoleRights` (`assignment.repo.ts`).
- Test thêm vào `role-right.integration-spec.ts`: VD-19 → VD-26.

### T5 — Chi phí và danh sách nguồn (SPEC §3.6) · VD-27 · MUT-10

- Sửa `licensing/seat-history/assignment-seat-month.repo.ts`, kiểu facade, `budgets/seat-month/seat-month-seat-facts.service.ts`, `budgets/seat-month/seat-month-plan.policy.ts` (+ spec), `licensing/assignment/assignment.dto.ts`, `department-tools.controller.ts` (mở `source` thêm `ROLE_RIGHT`).
- Test: `test/integration/licensing/role-right-seat-month.integration-spec.ts` (VD-27).

### T6 — Quy tắc khóa

- Sửa `docs/rules/database-business.md`: ghi chú `app_users` sau `employees` (1), trước `departments` (2); ví dụ ghi R8 và job quét (SPEC §7).

## VD → test

| VD               | Tệp                                                                     |
| ---------------- | ----------------------------------------------------------------------- |
| 1–10, 12, 13, 17 | `role-right.integration-spec.ts`                                        |
| 11, 14, 15, 16   | `role-right-concurrency.integration-spec.ts`                            |
| 18               | `role-right.integration-spec.ts` (đọc bằng chứng qua `/evidence-files`) |
| 19–26            | `role-right.integration-spec.ts`                                        |
| 27               | `role-right-seat-month.integration-spec.ts`                             |

## Cuối làn

- CI + nightly trên SHA cuối; MUT-1 → MUT-11 trên nhánh `mut/d3b-<MUT>` (xóa sau khi ghi link).
- `PROGRESS-D3B.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT, bảng `GAP-n`, link CI + nightly; một dòng cuối `logs.txt`.
- Không mở PR, không merge.

## Rủi ro

| Rủi ro                                          | Giảm                                                       |
| ----------------------------------------------- | ---------------------------------------------------------- |
| Vòng chờ khóa mới với hồ sơ nhân viên / đổi vai | Khóa `employees` trước `app_users` (SPEC §7); VD-15, VD-16 |
| Rủi ro có sẵn của cổng mở thu hồi               | Chấp nhận (`D16-AG`, BL-D3-1); job làm lại lượt sau        |
| Migration lệch tên sau Đợt 3                    | Kiểm tên trước khi code; gate `migration-order`            |
| Q1–Q3 đổi khi Owner chốt                        | Sửa SPEC trước EGM                                         |
