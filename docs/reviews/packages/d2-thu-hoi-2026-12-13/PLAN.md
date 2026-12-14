# PLAN 0.6 — Đợt 2: nhánh A `feat/d2a-bo-an-han` (Neon) + nhánh B `feat/d2b-thu-hoi` (Bảo), theo [SPEC 0.6](SPEC.md)

> 14/12/2026. Thứ tự merge: Đợt 1b (`…4000`) ⟹ **A** ⟹ **B** (gate `migration-order`; điều phối thêm tên vào `scripts/verify/merged-migrations.txt` lúc merge, coder không sửa).
> A tách từ `dev` ngay (sau khi SPEC/PLAN 0.7 merge). B tách từ `dev` khi Bảo xong Đợt 1b nấc 2; **rebase lên `dev` sau khi A merge** rồi mới xin review.
> Vòng mỗi task: viết test `VD-n` ⟹ U chạy trên máy thấy đỏ ⟹ code ⟹ U xanh ⟹ lệnh kiểm (SPEC §9) ⟹ MUT "máy" của task ⟹ commit. I/H/M viết trên máy, chạy ở CI.
> Đường dẫn tính từ gốc repo BE; `…/` = `src/modules/`. Sửa (S) / tạo (T) / xóa (X) / đổi tên (R). Ngoài danh sách nhánh ⟹ dừng phiên (SPEC §9).

## Nhánh A — Neon

| Task | Việc                                                                                      | SPEC      | `VD-n`                      | `MUT-n`      | Migration                                      |
| ---- | ----------------------------------------------------------------------------------------- | --------- | --------------------------- | ------------ | ---------------------------------------------- |
| A0   | Đổi tên `transfer-grace/` ⟹ `transfer-effect/` (chỉ `git mv` + import, không đổi hành vi) | §3.1.1    | — (test cũ xanh)            | —            | —                                              |
| A1   | Hạn nghỉ việc = ngày cuối                                                                 | §3.2      | A-1 → A-4                   | A3           | —                                              |
| A2   | Tham số: bỏ 3 khóa, ghost seat mặc định 0, mô tả hạn thường                               | §3.6      | A-16, A-22                  | A10          | —                                              |
| A3   | Ngày hiệu lực + bộ quét + hạn + pha + đóng + escalation                                   | §3.1      | A-5 → A-8, A-14, A-17, A-32 | A1, A2       | —                                              |
| A4   | Bỏ R-49 + `K1` năm                                                                        | §3.3      | A-13                        | —            | —                                              |
| A5   | Request phòng cũ chờ cấp: hủy `QUEUED`, cấp muộn thu ngay                                 | §3.4      | A-9 → A-12                  | A4 → A7, A11 | —                                              |
| A6   | Thông báo                                                                                 | §3.5      | A-5, A-8                    | A8, A9       | —                                              |
| A7   | API điều chuyển + xem trước + bảng điều khiển                                             | §3.1.7–10 | A-15, A-20, A-23            | —            | —                                              |
| A8   | Báo cáo SLA                                                                               | §3.7      | A-7, A-18, A-19             | A12          | —                                              |
| A9   | Thu máy `PC`                                                                              | §3.8      | A-25 → A-31                 | A13 → A15    | `20261231005100_devices_return_task_transfer`  |
| A10  | Migration xóa cột + Prisma                                                                | §3.9      | A-21                        | —            | `20261231005000_personnel_drop_transfer_grace` |
| A11  | Seed MF-3                                                                                 | §3.10     | A-24                        | —            | —                                              |

Mốc CI 1 sau A5; CI cuối sau A11. A10 có thể làm trước A3 nếu Prisma cần (cột bị xóa khiến code cũ không biên dịch — làm A10 cùng commit với task gỡ chỗ đọc cột cuối cùng).

### Tệp nhánh A

- **A0** — R `…/personnel/transfer-grace/*` ⟹ `…/personnel/transfer-effect/*` (tên tệp theo SPEC §3.1.1); S mọi tệp import thư mục cũ (`personnel.module.ts`,
  `personnel/transfer/transfer-settlement.service.ts`, `personnel/transfer/*`, `personnel/impact-preview/*`, `personnel/super-admin-event/*`, `personnel/public/*`, test dưới
  `test/**` import đường cũ), `personnel/README.md`, `rules-check.config.json` / `docs/generated/*` nếu nhắc đường cũ.
- **A1** — S `…/personnel/departure-deadline/departure-deadline.{policy,service}.ts` (+ spec), test integration hạn nghỉ việc có sẵn (`git grep -l revocationDueOn test/`).
- **A2** — S `…/operating-parameters/parameter-definitions.policy.ts` (+ spec), test dựa mặc định ghost seat 7 (`git grep -l GHOST_SEAT_REVOCATION_GRACE_DAYS test/ src/`), test đọc
  3 khóa bỏ.
- **A3** — S `…/personnel/transfer-effect/{transfer-effect.policy,transfer-effective.service,transfer-effect.repo,transfer-effect.job,transfer-sweep.policy,transfer-revocation.service,transfer-closure.service,transfer-closure.listener,transfer-effect.types,transfer-snapshot.json}.ts`
  (+ spec), `…/personnel/transfer/transfer-settlement.service.ts`, `…/optimization/escalation/{escalation.policy,escalation.types,escalation-facts.service}.ts` (+ spec),
  `…/audit/action-catalog/audit-action-catalog-personnel.types.ts`, `…/personnel/public/super-admin-event.api.ts`, `…/personnel/super-admin-event/*` (chỗ nhắc ân hạn);
  X `transfer-grace.policy.spec.ts` phần ân hạn (viết lại thành spec của `transfer-effect.policy`); test integration `test/integration/**/transfer-*grace*` (12 tệp) viết lại / xóa
  theo SPEC §9 (a).
- **A4** — S/X tệp liệt kê ở SPEC §3.3 (requests, requests/grant, licensing, budgets), `…/requests/requests.module.ts`, `…/licensing/licensing.module.ts`, `…/budgets/budgets.module.ts`,
  X `…/personnel/transfer-effect/transfer-grace-hold.listener.ts`, `…/licensing/provisioning/tasks/provisioning-replacement.service.ts`,
  `…/budgets/invoice/invoice-allocation-transfer.service.ts` (+ spec mỗi tệp), test R-49.
- **A5** — S `…/requests/cancellation/{beneficiary-gone-scope.policy,beneficiary-gone-cancellation.service,beneficiary-gone-closing.service}.ts` (+ spec),
  `…/licensing/provisioning/grant-cancellation/grant-cancellation.policy.ts` (+ spec) và service gọi nó, `…/licensing/public/licensing.api.ts`, `…/requests/public/requests.api.ts`
  (`openOldDepartmentGrantsOf`), `…/personnel/transfer-effect/transfer-effects.service.ts`; T `…/personnel/transfer-effect/transfer-old-grant.listener.ts` (+ spec).
- **A6** — S `…/notifications/public/notifications.types.ts`, `…/notifications/inbox/{inbox.policy,notification-target.policy}.ts`,
  `…/notifications/inbox/notification-text/notification-texts-org.types.ts`, `…/personnel/event-notice/personnel-notifier.service.ts` (+ spec),
  `…/personnel/transfer-effect/transfer-telling.service.ts` (+ spec).
- **A7** — S `…/personnel/transfer/{transfer.dto,transfer.mapper,transfer-query.service,transfer.repo,transfer.types,transfers.controller,transfer.policy}.ts`,
  `…/personnel/transfer-effect/{me-department-transfer.controller,my-transfer.service,transfer-impact.service,transfer-impact.types,transfer-effect.dto}.ts`,
  `…/personnel/impact-preview/{impact-preview.dto,transfer-preview.service}.ts`, `…/licensing/public/{licensing.api,licensing.types}.ts` (`revocationDueOnOfTransfers`) + repo đọc,
  `…/personnel/dashboard-facts/dashboard-facts.repo.ts`, `…/personnel/public/{personnel-dashboard.api,personnel-dashboard.types}.ts`, `…/dashboards/progress/*`,
  `…/requests/public/{requests-dashboard.api,requests-dashboard.types}.ts` + repo `sentInTransferGrace`, test http/integration điều chuyển, `test/support/api-collection-registry-*`,
  `openapi-example-*` khi khóa phản hồi đổi.
- **A8** — S `…/dashboards/revocation-sla/*` (+ spec), `…/licensing/public/licensing-dashboard.{api,types}.ts`, repo dashboard-facts của licensing,
  `…/personnel/dashboard-facts/dashboard-facts.service.ts`.
- **A9** — T migration; S `prisma/models/devices.prisma`, `…/devices/return-task/device-return-task.{service,repo,types,dto,mapper}.ts` (+ spec), `…/devices/registry/registry.repo.ts`,
  `…/devices/public/{devices.api,devices.types}.ts`, `…/devices/README.md`, `…/personnel/transfer/transfer-settlement.service.ts` (+ spec).
- **A10** — T migration + `test/integration/personnel/transfer-grace-drop-migration.integration-spec.ts`; S `prisma/models/{personnel,licensing,requests}.prisma`.
- **A11** — S `src/cli/seed/steps/personnel.steps.ts` (+ spec), `src/cli/seed/fixture/shared-demo-v5/{README.md,DEMO-DATA-MAP.md,usage.ts}`, `docs/guides/demo-dataset.md` nếu nhắc ân hạn.
- **Cuối nhánh** — S `openapi.json`, `docs/generated/*`, `src/generated/**` (qua lệnh), `…/licensing/README.md`, `…/requests/README.md`, `…/personnel/README.md`,
  `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-A.md`.

## Nhánh B — Bảo

| Task | Việc                                       | SPEC | `VD-n`                        | `MUT-n`                 | Migration                                                                                            |
| ---- | ------------------------------------------ | ---- | ----------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| B1   | Hạn 3 nguồn trong `RevocationService.open` | §4.1 | B-1, B-1b, B-2 → B-6b         | B1 → B4 (0.5 MUT-1 → 4) | —                                                                                                    |
| B2   | Bộ nhắc chung, mã mới, audit               | §4.2 | B-7 → B-10, B-29, B-29b, B-30 | 0.5 MUT-5 → 7, 14, 15   | —                                                                                                    |
| B3   | `revocation` ở quyền người                 | §4.3 | B-13                          | 0.5 MUT-17              | —                                                                                                    |
| B4   | Route ứng viên kế nhiệm                    | §4.4 | B-14 → B-17                   | 0.5 MUT-9               | —                                                                                                    |
| B5   | Job tự nghỉ việc + mô tả hạn nghỉ việc     | §4.5 | B-18 → B-22b, B-32            | 0.5 MUT-10, 11, 16, 18  | `20261231006200_personnel_marked_left_by_system_value`, `20261231006300_personnel_system_marks_left` |
| B6   | Test khóa phần đã có                       | §1   | B-27, B-28                    | —                       | —                                                                                                    |
| B7   | Sau rebase lên A: kiểm chéo                | §4.5 | B-33                          | —                       | —                                                                                                    |

### Tệp nhánh B

- **B1** — S `…/licensing/provisioning/revocation.service.ts`, `revocation-open.policy.ts` (nếu cần hàm thuần), `…/licensing/licensing.module.ts`,
  `…/licensing/provisioning/revocation-open/provisioning-revocation-open.service.spec.ts`, `test/support/revocation-harness.ts`; T spec unit cạnh tệp sửa;
  T `test/integration/licensing/revocation-due-three-sources.integration-spec.ts`.
- **B2** — như 0.5 T3 (`revocation-due/ghost-seat-revocation-overdue.{service,repo}.ts`, `notification-texts-licensing.types.ts`, `audit-action-catalog-licensing.types.ts`,
  test integration ghost-seat-overdue) + **tệp chung** `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `…/licensing/README.md`.
- **B3** — như 0.5 T5 phần §3.4: `…/licensing/public/{licensing.api,licensing.types}.ts` (**tệp chung**), `…/licensing/provisioning/revocation-view.service.ts` + repo đọc,
  `…/personnel/department-member/*`, `test/support/api-collection-registry-nested-*`.
- **B4** — như 0.5 T6.
- **B5** — như 0.5 T7 (migration đổi tên `…6200`, `…6300`) + `…/personnel/offboarding/offboarding.controller.ts` (mô tả); `prisma/models/personnel.prisma` là **tệp chung**.
- **B6** — như 0.5 T9.
- **Cuối nhánh** — tệp sinh, `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-B.md`.

## Kết thúc mỗi nhánh (coder)

1. `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; mỗi route/trường mới có `description`.
2. Push commit cuối code, `gh workflow run ci.yml --ref <nhánh>`, `gh workflow run nightly.yml --ref <nhánh> -f ref=<SHA 40 ký tự>`; MUT "CI" theo SPEC Đợt 1 bản 1.7 §8
   (nhánh `mut/d2a-<MUT>` / `mut/d2b-<MUT>`).
3. Commit cuối chỉ sửa `PROGRESS-A.md` / `PROGRESS-B.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (máy/CI, sống/chết), bảng `D-n`, danh sách test xóa (SPEC §9 a),
   link CI + nightly. Neon ghi `logs.txt`; Bảo ghi dòng log cuối `PROGRESS-B.md`.

## Sau merge (điều phối)

Trước deploy: Owner merge `dev` → `main`; sau deploy Owner duyệt `seed:reset` trên VPS (D14-27), điều phối kiểm chỉ đọc: 0 cột ân hạn, 0 khóa tham số bỏ, điều chuyển seed đúng pha,
tác vụ `TRANSFER` có hạn. Tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`): bỏ `grace`, pha `IN_GRACE`/`SUPERSEDED`, `TRANSFER_GRACE_*`, `inGrace`/`graceEndingSoon`,
`transferReRequests`, `graceEndsOn` xem trước; thêm `revocationDueOn`, `source=TASK`, `transferId`, `revocation` ở quyền người, route ứng viên, `leftBySystem`. Đ8: QĐ D14-*, BRD
(bỏ `QĐ-110p`/`q`/`r`, `QĐ-117c`, `BR-MF5-04` 0 ngày). Đóng BL-#46, #47, #56, #99, NEW-02, NEW-14a.

## Rủi ro

| Rủi ro                                                      | Giảm                                                                                                 |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Diff A rất lớn (~110 tệp src, ~43 tệp test)                 | A0 tách riêng (chỉ đổi tên); task nhỏ, CI mốc 1 sau A5; điều phối review theo task                   |
| Xóa test khóa nghiệp vụ còn sống lẫn với test ân hạn        | SPEC §9 (a): chỉ xóa test **chỉ** kiểm ân hạn/R-49, liệt kê trong PROGRESS; điều phối soát danh sách |
| Hủy nhầm tác vụ cấp đã làm                                  | Chỉ `QUEUED`, nguyên nhân riêng `TRANSFER_EFFECTIVE`; A-10, A-12, MUT-A5, MUT-A11                    |
| Quyền cấp muộn của phòng cũ sót                             | Listener + `pendingOldGrants`; A-10, MUT-A6, MUT-A7                                                  |
| Migration xóa cột trên DB còn dữ liệu cũ (`TRANSFER_GRACE`) | Reset VPS sau deploy (D14-27); DB máy dev chạy `seed:reset`                                          |
| B xung đột A ở tệp chung                                    | B rebase sau A merge; tệp chung liệt kê ở SPEC §5                                                    |
