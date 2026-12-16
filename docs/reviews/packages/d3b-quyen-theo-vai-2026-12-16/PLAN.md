# PLAN Đợt 3b — Quyền theo vai cho Người duyệt chi — bản 0.2 — 16/12/2026

> SPEC thắng PLAN. Chưa giao code cho tới khi readiness hẹp trên 0.2 đạt.
>
> - **Một làn:** Neon (coder), nhánh `feat/d3b-role-right`.
> - **Skill coder:** `superpowers:executing-plans` + `superpowers:test-driven-development` từng task; `create-migration` + `prisma-migration-reviewer` cho T1; `superpowers:verification-before-completion` cuối làn.
> - **Luật cứng:** `../../templates/PROMPT-CODER-LUAT-CUNG.md` (vùng nhạy cảm).
> - **Đường dẫn:** mã dưới `src/modules/`; test, `prisma/`, `docs/` tính từ gốc repo.
> - **Trên máy** chỉ `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check` ở mỗi mốc build được); integration, http, nightly, MUT chạy CI.

## Bắt đầu (điều phối điền trước khi giao)

- SHA `origin/dev` sau khi Đợt 3 merge hết: `…`.
- Tên migration chính thức (lớn hơn migration cuối trong `scripts/verify/merged-migrations.txt`): M1 `…`, M2 `…`.
- Số operation OpenAPI trên SHA bắt đầu: `N` (sau gói = `N + 2`).

## Ánh xạ

| SPEC           | Task |
| -------------- | ---- |
| §5 Migration   | T1   |
| §3.1, §3.2     | T2   |
| §3.3           | T3   |
| §3.4, §3.5     | T4   |
| §3.6           | T5   |
| §8 (bảng tầng) | T6   |

## Task

### T1 — Migration và kiểu công khai (SPEC §5) · không VD

- Tạo `prisma/migrations/<M1>/migration.sql`, `prisma/migrations/<M2>/migration.sql`; test `test/integration/licensing/role-right-migration.integration-spec.ts` (ca nêu ở SPEC §5).
- Sửa `prisma/models/licensing.prisma` (`AssignmentSource`, `RevocationSource`, ba cột, quan hệ tự tham chiếu và quan hệ lô hai phía), `prisma/models/catalog.prisma` (`EvidenceOwnerKind`, `DocumentPurpose`).
- Cùng mốc (để typecheck xanh sau khi sinh Prisma client): `licensing/public/licensing.types.ts` (`AssignmentSource`), `licensing/public/licensing-seat-month.types.ts` (`SeatInForceSource`), `budgets/running-uncommitted/running-uncommitted.policy.ts` (`source`), `catalog/public/catalog.types.ts` (`EVIDENCE_OWNER_KINDS`, `IT_EVIDENCE_PURPOSES`), `catalog/contract/contract.policy.ts` (purpose khai được, cặp owner–purpose `LICENSE_ASSIGNMENT`/`ROLE_RIGHT_EVIDENCE`) + spec.
- Commit M1 riêng, M2 riêng.

### T2 — Ghi và danh sách (SPEC §3.1, §3.2, §4) · VD-1 → VD-15, VD-17 · MUT-1 → MUT-5

- Tạo capability `licensing/role-right/`: `role-right.controller.ts` (`@Controller({ version: '1' })`, `POST /role-rights` `roleRightGrant` `IT_ADMIN`; `GET /role-rights` `roleRightList` `IT_ADMIN`, `SUPER_ADMIN`), `role-right.service.ts` (`grant`, `list`), `role-right.dto.ts` (+ spec), `role-right.errors.ts`, `role-right.http-errors.ts` (bảng SPEC §4; ví dụ OpenAPI cho mỗi mã).
- Sửa:
  - `licensing/assignment/assignment.repo.ts` (`insert` nhận `id`, `grantedOn`, `roleRight`, `roleRightOriginId`, `roleRightLotId`; `personalOfPlan`; truy vấn danh sách lọc phạm vi trước phân trang), `licensing/assignment/assignment-record.mapper.ts` (`toRecord`, `RECORD_SELECT` đọc cột mới).
  - `licensing/license-key/license-key.repo.ts` (`lockFreeOfLot`) + spec.
  - `licensing/shared-pool/shared-pool.service.ts` (`isEnding`) + spec.
  - `licensing/licensing.module.ts` (controller, provider).
  - `audit/action-catalog/audit-action-catalog-licensing.types.ts` (`ROLE_RIGHT.GRANTED`).
  - `openapi.json`, `docs/generated/routes.md`, `docs/generated/module-graph.md` (sinh lại), `test/support/api-coverage-manifest*.ts`, `test/support/openapi-example-route-codes-*.ts`, `test/support/openapi-example-messages-*.ts`, `test/http/platform/openapi-presentation.http-spec.ts` (`N + 2`).
- Test: `test/integration/licensing/role-right.integration-spec.ts` (VD-1 → VD-12, VD-17), `test/integration/licensing/role-right-concurrency.integration-spec.ts` (VD-13, VD-14, VD-15 theo lịch SPEC §8), `test/http/licensing/role-right.http-spec.ts` (validation body, quyền route).
- **Mốc CI 1:** `gh workflow run ci.yml --ref feat/d3b-role-right` trên SHA cuối của T2; xanh mới sang T3.

### T3 — Bằng chứng qua route chung (SPEC §3.3) · VD-18 · MUT-9

- Tạo `licensing/role-right/role-right-evidence-read.listener.ts` (+ spec); đăng ký ở `licensing.module.ts`.
- Test VD-18 trong `role-right.integration-spec.ts` (list + link, ba người gọi).

### T4 — Gia hạn và job quét (SPEC §3.4, §3.5) · VD-16, VD-19 → VD-23 · MUT-6, MUT-7

- Sửa `licensing/assignment/assignment-carry.repo.ts` (chép ba cột, `granted_on` cho hàng `role_right`) + spec; `licensing/provisioning/revocation-open.policy.ts` (+ spec), `licensing/provisioning/revocation.policy.spec.ts` (danh sách nguồn ghim), `licensing/public/licensing.types.ts` (`REVOCATION_SOURCES`).
- Tạo `licensing/role-right/role-right-end.job.ts`, `licensing/role-right/role-right-end.service.ts` (+ spec); `AssignmentRepo.openRoleRights`; đăng ký job ở `licensing.module.ts` cạnh `ExpiryRevocationSweeper`.
- Sinh lại `openapi.json` nếu enum nguồn thu hồi hiện trên route.
- Test: VD-19 → VD-23 trong `role-right.integration-spec.ts`; VD-16 trong `role-right-concurrency.integration-spec.ts`.

### T5 — Chi phí (SPEC §3.6) · VD-24 · MUT-8

- Sửa `licensing/seat-history/assignment-seat-month.repo.ts`, `licensing/public/licensing-seat-month.types.ts` (`roleRight`), `budgets/seat-month/seat-month-seat-facts.service.ts`, `budgets/seat-month/seat-month-plan.policy.ts` (+ spec), `licensing/assignment/assignment.dto.ts`, `licensing/department-tools/department-tools.controller.ts` (`source` thêm `ROLE_RIGHT`; đường dẫn đúng theo `git grep`).
- Test: `test/integration/licensing/role-right-seat-month.integration-spec.ts` (VD-24).

### T6 — Quy tắc khóa

- `docs/rules/database-business.md`: thêm dòng `app_users` (sau `employees` tầng 1, trước `departments` tầng 2).

## Cuối làn

- **Mốc CI 2:** CI trên SHA cuối (`gh workflow run ci.yml --ref feat/d3b-role-right`), nightly (`gh workflow run nightly.yml --ref feat/d3b-role-right -f ref=<SHA 40 ký tự>`).
- MUT-1 → MUT-9: mỗi MUT một nhánh `mut/d3b-mut-<n>` từ SHA xanh cuối, một thay đổi, `gh workflow run ci.yml --ref mut/d3b-mut-<n>`; log phải cho thấy **assertion của VD đích** đỏ; ghi link rồi xóa nhánh.
- `PROGRESS-D3B.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (link), bảng `GAP-n`, link CI + nightly. Một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> feat/d3b-role-right <SHA7> CI <xanh|đỏ> <số GAP>`.
- CI đỏ: sửa tối đa 3 vòng; vẫn đỏ ⟹ dừng, báo điều phối. Không mở PR, không merge.

## Rủi ro

| Rủi ro                                      | Cách giảm                                                     |
| ------------------------------------------- | ------------------------------------------------------------- |
| Vòng chờ khóa với hồ sơ nhân viên / đổi vai | Thứ tự `employees → app_users` (SPEC §8); VD-13, VD-15, VD-16 |
| Rủi ro có sẵn của cổng mở thu hồi           | Chấp nhận (`D16-AG`, BL-D3-1); job làm lại lượt sau           |
| Migration lệch tên sau Đợt 3                | Điều phối chốt tên ở mục "Bắt đầu"                            |
| Đổi kiểu công khai làm vỡ typecheck         | Đổi kiểu cùng mốc với enum Prisma (T1)                        |
