> **Bản đóng băng 0.5 (14/12/2026)** — chỉ để tham chiếu từ SPEC 0.7; **SPEC/PLAN 0.7 thắng khi khác**. Không sửa tệp này.

# PLAN 0.5 — Đợt 2 thu hồi (`feat/d2-thu-hoi`), theo [SPEC 0.5](SPEC.md)

> 0.4 (13/12/2026) sau EGM đầy đủ và D13-63 → D13-67. Nhánh tách từ `dev` **sau** khi Đợt 1 merge (D12-39); **merge sau Đợt 1b** (gate `migration-order` so tên migration mới
> với migration đã merge trong `scripts/verify/merged-migrations.txt` — điều phối kiểm trước khi merge, Neon không merge).
> Tuần tự T1 → T9. Vòng mỗi task: viết test `VD-n` của task ⟹ test mức U chạy trên máy, thấy đỏ ⟹ code ⟹ U xanh ⟹ lệnh kiểm (SPEC §7) ⟹ MUT "máy" của task ⟹ commit.
> Test mức I/H/M chỉ viết trên máy, chạy ở CI (Mốc CI 1 sau T4, CI cuối sau T9). T9 xanh ngay vì khóa hành vi có sẵn. Đường dẫn tính từ gốc repo BE.

## Bảng task

| Task | Việc                                                      | SPEC           | `VD-n`                       | `MUT-n`         | Migration                                                                                            |
| ---- | --------------------------------------------------------- | -------------- | ---------------------------- | --------------- | ---------------------------------------------------------------------------------------------------- |
| T1   | Hạn 4 nguồn trong `RevocationService.open`; mô tả tham số | §3.1 (1–4)     | 1, 2, 3, 4, 5, 6, 6b         | 1, 2, 3, 4      | —                                                                                                    |
| T2   | Migration gán hạn tác vụ cũ                               | §3.1 migration | 34, 34b, 35                  | —               | `20261231005000_licensing_revocation_due_backfill`                                                   |
| T3   | Bộ nhắc chung, mã mới, audit                              | §3.2           | 7, 7b, 8, 9, 10, 29, 29b, 30 | 5, 6, 7, 14, 15 | —                                                                                                    |
| T4   | Báo cáo SLA: hạn điều chuyển, đơn vị `TASK`               | §3.8           | 12, 31                       | 8               | —                                                                                                    |
| T5   | `revocationDueOn` điều chuyển; `revocation` ở quyền người | §3.3, §3.4     | 11, 13                       | 17              | —                                                                                                    |
| T6   | Route ứng viên kế nhiệm                                   | §3.5           | 14, 15, 16, 16b, 17          | 9               | —                                                                                                    |
| T7   | Job tự nghỉ việc, `SYSTEM` actor, bỏ "mời ghi"            | §3.6           | 18, 19, 20, 21, 22, 22b, 32  | 10, 11, 16, 18  | `20261231005200_personnel_marked_left_by_system_value`, `20261231005300_personnel_system_marks_left` |
| T8   | Việc thu máy `PC` khi điều chuyển                         | §3.7           | 23, 23b, 24, 25, 26, 26b, 36 | 12, 13, 19      | `20261231005100_devices_return_task_transfer`                                                        |
| T9   | Test khóa phần đã có                                      | §1             | 27, 28                       | —               | —                                                                                                    |

Tên migration cố định; T7 (`…5200`, `…5300`) commit trước T8 (`…5100`) trên cùng nhánh là đúng — gate chỉ so với migration đã merge.

## Tệp được sửa (S) / tạo (T) theo task — ngoài danh sách ⟹ dừng phiên (SPEC §8)

- **T1** — S `src/modules/licensing/provisioning/revocation.service.ts`, `revocation-open.policy.ts` (nếu cần hàm thuần), `src/modules/licensing/licensing.module.ts`,
  `src/modules/licensing/provisioning/revocation-open/provisioning-revocation-open.service.spec.ts`, `src/modules/operating-parameters/parameter-definitions.policy.ts` (+ spec nếu ghim mô tả),
  `test/support/revocation-harness.ts`; T spec unit cạnh tệp sửa; T `test/integration/licensing/revocation-due-four-sources.integration-spec.ts`.
- **T2** — T `prisma/migrations/20261231005000_licensing_revocation_due_backfill/migration.sql`, `test/integration/licensing/revocation-due-backfill-migration.integration-spec.ts`.
- **T3** — S `src/modules/licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.{service,repo}.ts` (+ spec), `src/modules/notifications/public/notifications.types.ts`,
  `src/modules/notifications/inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts`, `inbox/notification-text/notification-texts-licensing.types.ts`,
  `src/modules/audit/action-catalog/audit-action-catalog-licensing.types.ts`, `test/integration/optimization/ghost-seat-revocation-overdue.integration-spec.ts`, `src/modules/licensing/README.md`.
- **T4** — S `src/modules/dashboards/revocation-sla/revocation-sla.{policy,dto,controller}.ts`, `revocation-sla-query.service.ts` (+ spec),
  `src/modules/licensing/public/licensing-dashboard.{api,types}.ts`, repo dashboard-facts của licensing (tệp chứa `revocationTasksOf`),
  `src/modules/personnel/dashboard-facts/dashboard-facts.service.ts`, `src/modules/personnel/public/personnel-dashboard.types.ts`, test SLA có sẵn.
- **T5** — S `src/modules/licensing/public/{licensing.api,licensing.types}.ts`, `src/modules/licensing/provisioning/revocation-view.service.ts` + repo đọc của nó,
  `src/modules/personnel/transfer/{transfer.dto,transfer.mapper,transfer-query.service}.ts`, `src/modules/personnel/department-member/{department-member.controller,department-member.dto}.ts`
  - mapper/service của thư mục, `test/support/api-collection-registry-nested-*` (nếu thêm khóa lồng).
- **T6** — T `src/modules/personnel/successor-candidates/*` (controller, dto, service, spec); S `src/modules/personnel/personnel.module.ts`,
  `src/modules/personnel/transfer/transfer-guard.service.ts` (tách đọc không khóa), `test/support/api-coverage-manifest-organization.ts`, `openapi-example-manifest.ts`,
  `openapi-example-route-codes-organization.ts`, `api-collection-registry-*`; T http spec dưới `test/http/personnel/`.
- **T7** — T `src/modules/personnel/departure-closure/departure-left-sweep.{service,repo}.ts` (+ spec), 2 migration; S `departure-closure.job.ts`,
  `src/modules/personnel/public/personnel.types.ts`, `src/modules/personnel/offboarding/{offboarding-left.service,offboarding.repo,offboarding.types,offboarding.dto,offboarding.mapper,offboarding-audit.service}.ts`,
  `src/modules/personnel/departure-deadline/{block-moment.policy,block-moment-effects.service}.ts` (+ spec), `src/modules/personnel/transfer/transfer-guard.service.ts` (chú thích),
  `prisma/models/personnel.prisma`, `src/modules/personnel/README.md`, `personnel.module.ts`, `test/support/offboarding-harness.ts`.
- **T8** — T migration; S `prisma/models/devices.prisma`, `src/modules/devices/return-task/device-return-task.{service,repo,types,dto,mapper}.ts` (+ spec),
  `src/modules/devices/registry/registry.repo.ts` (khóa đăng ký kèm loại máy), `src/modules/devices/public/{devices.api,devices.types}.ts`, `src/modules/devices/README.md`,
  `src/modules/personnel/transfer/transfer-settlement.service.ts` (+ spec).
- **T9** — S/T spec có sẵn: `offboarding.policy.spec.ts`, `transfer.policy.spec.ts` (VD-27), `src/modules/optimization/board/board-reclaim.service.spec.ts` (VD-28).
- **Cuối gói** — S `openapi.json`, `docs/generated/routes.md`, `docs/generated/module-graph.md` (qua `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`),
  `src/generated/**` (qua `pnpm prisma:generate`), `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS.md`.

## Kết thúc gói (coder)

1. `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; mỗi route/trường mới có `description` trong `openapi.json`.
2. Push commit T9, rồi `gh workflow run ci.yml --ref feat/d2-thu-hoi` và `gh workflow run nightly.yml --ref feat/d2-thu-hoi -f ref=<SHA 40 ký tự của commit T9>`; MUT "CI" theo
   SPEC Đợt 1 bản 1.7 §8 (nhánh `mut/d2-<MUT>`).
3. Commit cuối chỉ sửa `PROGRESS.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng 19 MUT (máy/CI, sống/chết), bảng `D-n`, link CI + nightly. SHA ở `logs.txt` = SHA commit T9.

## Sau merge (điều phối — Neon không làm)

Tài liệu API cho FE (nhãn D13-2, route ứng viên, `revocation` ở quyền người, `revocationDueOn`, `source=TASK`, `transferId` + `offboardingCaseId` nullable, `leftBySystem`, bỏ
thông báo "mời ghi"); `QĐ` mới ở Docs đợt Đ8 (D13-55); đóng BL-#46, #47, #56, #99, NEW-02; seed Đ7. Trước deploy: kiểm `parameter_values` và số lý do không hạn trên VPS
(13/12: 7); sau deploy: kiểm 0 lý do 4 nguồn không hạn, đếm thông báo `REVOCATION_TASK_OVERDUE` ngày đầu.

## Rủi ro

| Rủi ro                                        | Giảm                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Migration `…5000` vượt trigger bất biến       | Tắt/bật trong cùng giao dịch; VD-35 chứng minh trigger bật lại; agent `prisma-migration-reviewer` duyệt |
| Nhắc đôi hồ sơ/tác vụ                         | Mệnh đề `none` (D13-63), VD-9, MUT-7                                                                    |
| Hai mã thông báo cùng ngày                    | Một khóa trùng; VD-7, VD-29, VD-29b                                                                     |
| Job tự nghỉ việc chuyển nhầm                  | Đọc lại + `markLeftRefusal` trong khóa; VD-20, VD-21                                                    |
| Nới CHECK `left_by_app_user_id`               | Đường người dùng vẫn ghi `appUserId`; dòng thay đổi `MARKED_LEFT_BY_SYSTEM` + `leftBySystem` phân biệt  |
| Lỗi mở việc thu máy chặn hiệu lực điều chuyển | Chấp nhận (D13-65): lần quét sau thử lại; bỏ qua đăng ký đã có việc mở                                  |
| Đụng tệp Đợt 1 (điều chuyển)                  | Làm sau Đợt 1 merge, tách từ `dev` mới                                                                  |
