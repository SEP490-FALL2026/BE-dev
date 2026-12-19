# PLAN Đợt 3b — Quyền theo vai cho Người duyệt chi — bản 0.8 — 17/12/2026

> SPEC thắng PLAN. Readiness 0.8 đạt (`egm/14`): giao code được khi Đợt 3 đã merge hết.
>
> - **Một làn:** Neon (coder), nhánh `feat/d3b-role-right`.
> - **Skill coder:** `superpowers:executing-plans` + `superpowers:test-driven-development` từng task; `create-migration` + `prisma-migration-reviewer` cho T1; `superpowers:verification-before-completion` cuối làn.
> - **Luật cứng:** `../../templates/PROMPT-CODER-LUAT-CUNG.md` (vùng nhạy cảm).
> - **Đường dẫn:** mã dưới `src/modules/`; test, `prisma/`, `docs/` tính từ gốc repo.
> - **Trên máy** chỉ `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check` ở mỗi mốc build được); integration, http, nightly, MUT chạy CI.
> - **Ranh giới module:** SQL chỉ trong `.repo.ts`; `budgets` đọc ghế qua `LicensingSeatMonthApi`; `licensing` đọc Catalog / Organization / Identity qua facade `public/`.
> - **Tệp sinh:** task nào đổi hợp đồng HTTP (enum, trường, route) thì chính task đó chạy `pnpm openapi:export` (+ `pnpm arch:routes`, `pnpm arch:graph` khi thêm route / module) và commit kết quả — CI so từng byte.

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

### T1 — Migration, enum và kiểu công khai (SPEC §5) · không VD

- Tạo `prisma/migrations/<M1>/migration.sql`, `prisma/migrations/<M2>/migration.sql`; test `test/integration/licensing/role-right-migration.integration-spec.ts` (ca nêu ở SPEC §5).
- **Commit M1:** `prisma/models/licensing.prisma` (`AssignmentSource`, `RevocationSource`), `prisma/models/catalog.prisma` (`EvidenceOwnerKind`, `DocumentPurpose`) và cùng commit:
  - `licensing/public/licensing.types.ts` (`AssignmentSource` + `ROLE_RIGHT`; `REVOCATION_SOURCES` + `ROLE_ENDED`), `licensing/provisioning/revocation.policy.spec.ts` (ghim 15 nguồn), `licensing/provisioning/k1-checklist/provisioning-k1-checklist.policy.spec.ts` nếu `it.each(REVOCATION_SOURCES)` cần biến thể cho `ROLE_ENDED`;
  - `licensing/public/licensing-seat-month.types.ts` (`SeatInForceSource` + `ROLE_RIGHT`), `budgets/running-uncommitted/running-uncommitted.policy.ts` (`source` + `ROLE_RIGHT`);
  - `catalog/public/catalog.types.ts` (`EVIDENCE_OWNER_KINDS`, `IT_EVIDENCE_PURPOSES`), `catalog/contract/contract.policy.ts` + spec;
  - sinh lại `openapi.json` (enum `source` của `licensing/provisioning/provisioning.dto.ts`).
- **Commit M2:** ba cột + hai quan hệ trong `licensing.prisma` (tự tham chiếu `roleRightOrigin`/`roleRightChain`, lô `roleRightLot`) và đầu ngược ở `model LicenseLot` (`catalog.prisma`), tất cả `onDelete: Restrict, onUpdate: Cascade`; `AssignmentRecord` (`licensing/public/licensing.types.ts`) thêm `roleRight: boolean`, `roleRightOriginId: string | null`, `roleRightLotId: string | null`; `licensing/assignment/assignment-record.mapper.ts` (`RECORD_SELECT`, `toRecord`). Kiểm `prisma migrate diff` sạch.

### T2 — Ghi và danh sách (SPEC §3.1, §3.2, §4) · VD-1 → VD-15, VD-17 · MUT-1 → MUT-5

- Tạo capability `licensing/role-right/`:
  - `role-right.controller.ts` (`@Controller({ version: '1' })`, `POST /role-rights` `roleRightGrant` `IT_ADMIN`; `GET /role-rights` `roleRightList` `IT_ADMIN`, `SUPER_ADMIN`);
  - `role-right.service.ts` (`grant`, `list`);
  - `role-right.dto.ts` (+ spec; kiểu phần tử `RoleRightItem` đúng SPEC §3.2);
  - `role-right.errors.ts` (gồm `RoleRightEvidenceInvalidError` mang `reason`), `role-right.http-errors.ts` (bảng SPEC §4; ví dụ OpenAPI cho mỗi mã; ngày quá khứ theo mẫu `policy-checklist.http-errors.ts`).
- Sửa:
  - `licensing/assignment/assignment.repo.ts`: `insert` nhận `id`, `grantedOn`, `roleRight`, `roleRightOriginId`, `roleRightLotId`; `personalOfPlan(tx, employeeId, planId, today)`; `currentOfRoleRightChain(originId, today, tx?)` (SPEC §0.1); `listRoleRights({ scope, today, page, pageSize })` — một phần tử mỗi chuỗi, lọc phạm vi trước phân trang, kèm `granted_on` hàng gốc.
  - `licensing/license-key/license-key.repo.ts` (`lockFreeOfLot`) + spec.
  - `licensing/shared-pool/shared-pool.service.ts` (`isEnding`) + spec.
  - `licensing/licensing.module.ts` (controller, provider).
  - `audit/action-catalog/audit-action-catalog-licensing.types.ts` (`ROLE_RIGHT.GRANTED`).
  - Sinh lại `openapi.json`, `docs/generated/routes.md`, `docs/generated/module-graph.md`; `test/support/api-coverage-manifest*.ts`, `test/support/openapi-example-route-codes-*.ts`, `test/support/openapi-example-messages-*.ts`, `test/http/platform/openapi-presentation.http-spec.ts` (`N + 2`).
- Test: `test/integration/licensing/role-right.integration-spec.ts` (VD-1 → VD-12, VD-17), `test/integration/licensing/role-right-concurrency.integration-spec.ts` (VD-13, VD-14, VD-15 theo lịch SPEC §8; trigger test của VD-13 tạo và xóa trong test), `test/http/licensing/role-right.http-spec.ts` (validation body, quyền route).
- **Mốc CI 1:** `gh workflow run ci.yml --ref feat/d3b-role-right` trên SHA cuối của T2; xanh mới sang T3.

### T3 — Bằng chứng qua route chung (SPEC §3.3) · VD-18 · MUT-9

- Tạo `licensing/role-right/role-right-evidence-read.listener.ts` (+ spec), dùng `AssignmentRepo.currentOfRoleRightChain`, `CatalogApi.getSubscriptionResponsibleItAdmin`, `LicenseLotApi` (lô); đăng ký ở `licensing.module.ts`.
- Test VD-18 trong `role-right.integration-spec.ts` (list + link, ba người gọi).

### T4 — Gia hạn và job quét (SPEC §3.4, §3.5) · VD-16, VD-19 → VD-23, VD-25 · MUT-6, MUT-7

- Sửa `licensing/assignment/assignment-carry.repo.ts` (chép `role_right`, `role_right_origin_id`, `role_right_lot_id`; **không** chép `granted_on`) + spec; `licensing/provisioning/revocation-open.policy.ts` (`hasStandardDeadline` + `ROLE_ENDED`) + spec.
- Tạo `licensing/role-right/role-right-end.job.ts`, `licensing/role-right/role-right-end.service.ts` (+ spec); `AssignmentRepo.openRoleRights(afterId, take, today)` theo điều kiện loại SPEC §3.5 (truy vấn bảng tác vụ và bảng lý do của `licensing`); đăng ký job ở `licensing.module.ts` cạnh `ExpiryRevocationSweeper`.
- Test: VD-19 → VD-23, VD-25 trong `role-right.integration-spec.ts`; VD-16 trong `role-right-concurrency.integration-spec.ts`.

### T5 — Chi phí vào dòng kho (SPEC §3.6) · VD-24 · MUT-8, MUT-10

- `licensing`: `licensing/seat-history/assignment-seat-month.repo.ts` và truy vấn của `getSeatsInForceOn` chọn `role_right`; `licensing/public/licensing-seat-month.types.ts` (`SeatOfMonth.roleRight?: true`, `SeatInForce.roleRight?: true`).
- `budgets/seat-month/`: bỏ ghế `roleRight` trước khi chia (`seat-month-seat-facts.service.ts` hoặc `seat-month-plan.policy.ts`) + spec.
- `budgets/shared-pool-line/`: `shared-pool-line.policy.ts` (`poolPeriodMonthCost` trả `roleRightSeatDays`, `roleRightMinor`; `unallocatedMinorOf` nhận `roleRightMinor`) + spec; `shared-pool-line-facts.service.ts` (cộng qua dòng, `YearSharedPoolFigures.roleRightMinor`).
- `budgets/budget-view/budget-table-view.service.ts` (`sharedPoolLines.roleRight`), `budgets/budget/budget.dto.ts` (trường mới); `budgets/running-uncommitted/running-uncommitted-facts.service.ts` (bỏ ghế `roleRight`) + spec.
- `licensing/assignment/assignment.dto.ts`, `department-tools.controller.ts` (enum `source` + `ROLE_RIGHT`; đường dẫn theo `git grep`).
- Sinh lại `openapi.json` (trường `roleRight`, enum nguồn).
- Test: `test/integration/licensing/role-right-cost.integration-spec.ts` (VD-24 (a) qua chốt seat-tháng + tổng quan ngân sách năm; (b) qua dự báo chạy).

### T6 — Quy tắc khóa

- `docs/rules/database-business.md`: thêm dòng `app_users` (sau `employees` tầng 1, trước `departments` tầng 2).

## Cuối làn

- **Mốc CI 2:** CI trên SHA cuối (`gh workflow run ci.yml --ref feat/d3b-role-right`), nightly (`gh workflow run nightly.yml --ref feat/d3b-role-right -f ref=<SHA 40 ký tự>`).
- MUT-1 → MUT-10: mỗi MUT một nhánh `mut/d3b-mut-<n>` từ SHA xanh cuối, một thay đổi, `gh workflow run ci.yml --ref mut/d3b-mut-<n>`; log phải cho thấy **assertion của VD đích** đỏ (không phải hết thời gian chờ); ghi link rồi xóa nhánh.
- `PROGRESS-D3B.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (link), bảng `GAP-n`, link CI + nightly. Một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> feat/d3b-role-right <SHA7> CI <xanh|đỏ> <số GAP>`.
- CI đỏ: sửa tối đa 3 vòng; vẫn đỏ ⟹ dừng, báo điều phối. Không mở PR, không merge.

## Rủi ro

| Rủi ro                                      | Cách giảm                                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Vòng chờ khóa với hồ sơ nhân viên / đổi vai | Thứ tự `employees → app_users` (SPEC §8); VD-13, VD-15, VD-16                                    |
| Rủi ro có sẵn của cổng mở thu hồi           | Chấp nhận (`D16-AG`, BL-D3-1); job làm lại lượt sau                                              |
| Migration lệch tên sau Đợt 3                | Điều phối chốt tên ở mục "Bắt đầu"                                                               |
| Đổi kiểu công khai làm vỡ typecheck         | Enum Prisma + kiểu TS + OpenAPI cùng commit M1 (T1)                                              |
| Tiền tính trùng hoặc mất                    | Ghế quyền theo vai: không seat-tháng, có trong `heldSeatDays`, khoản riêng; VD-24, MUT-8, MUT-10 |
| Test song song treo thay vì đỏ              | Lịch `holder` + trigger test (SPEC §8): mã đúng và mã đột biến đều đủ số phiên chờ               |

## Sửa 0.4 (đi cùng SPEC 0.4 §11 — thắng mọi mục trên)

- **T1 commit M2:** thêm `licensing/assignment/assignment.policy.spec.ts`, `licensing/machine-account/machine-account.policy.spec.ts` (SPEC §11.1).
- **T2:** tách `role-right-grant.service.ts`, `role-right-source.service.ts`, `role-right-query.service.ts` thay `role-right.service.ts`; thêm `test/support/openapi-example-manifest.ts` (hoặc tệp phân mảnh nó nạp); `test/support/lock-wait.ts` (`waitUntilBlockedBy`) cho lịch SPEC §11.4.
- **T4:** `AssignmentRepo.openRoleRights(afterId, take)`; VD-25 theo SPEC §11.5 (kiểm trực tiếp truy vấn ứng viên).
- **T5:** điểm lọc / cộng theo SPEC §11.2 (`assignment-seat-month.repo.ts` `loadHeldSeats`, `seat-month-seat-facts.service.ts`, `running-uncommitted-facts.service.ts`, `shared-pool-line.policy.ts`, `shared-pool-line-facts.service.ts` — `evaluatePeriodCosts`, `buildLineDetail`, hai nhánh `yearFigures`); thêm `shared-pool-line-alert.service.spec.ts`, `budget-table-view.service.spec.ts`, `test/http/budgets/budget-summary.http-spec.ts`. VD-24 theo SPEC §11.3; MUT-8, MUT-10, **MUT-11**.
- Cuối làn: MUT-1 → MUT-11.

## Sửa 0.5 (đi cùng SPEC 0.5 §12 — thắng "Sửa 0.4")

- **T1 commit M2:** thêm `licensing/assignment/assignment.mapper.ts` (+ spec): `toAssignmentWire` xóa `roleRight`, `roleRightOriginId`, `roleRightLotId`; fixture wire assert ba trường vắng (SPEC §12.1).
- **T2:** enum nguồn `ROLE_RIGHT` ở `licensing/assignment/assignment.dto.ts`, `licensing/department-tools/department-tools.controller.ts` (chuyển từ T5); ba service theo bảng dependency SPEC §12.5; ba tệp manifest SPEC §12.6; helper `readLockWaits` / `waitForLockShape` ở `test/support/lock-wait.ts` (thay `waitUntilBlockedBy` của "Sửa 0.4"), một deadline 2.500 ms (SPEC §12.2).
- **T4:** VD-25 (b) theo SPEC §12.4.
- **T5:** thêm `budgets/shared-pool-line/shared-pool-line-facts.service.spec.ts`; VD-24 (a) theo §12.7, VD-24 (b) + MUT-11 theo §12.3. Bỏ việc enum nguồn khỏi T5.

## Sửa 0.6 (đi cùng SPEC 0.6 §13 — thắng "Sửa 0.5")

- **T2:** helper lịch khóa chốt PID theo cạnh chờ trong cùng lượt poll (SPEC §13.1); VD-13 hai workspace + bước 1 thấy chờ advisory (§13.1–§13.2); DTO từ chối `accountIdentifier` rỗng sau chuẩn hóa + ca HTTP (§13.3).

## Sửa 0.7 (đi cùng SPEC 0.7 §14 — thắng "Sửa 0.6")

- **T2:** câu poll có cột `waits_test_advisory` (SPEC §14); ca HTTP `accountIdentifier` kiểm `path: 'accountIdentifier'` (chuỗi).

## Sửa 0.8 (đi cùng SPEC 0.8 §15 — thắng "Sửa 0.7")

- **T2:** helper `readLockWaits(observer, excludePids, testKey)` / `waitForLockShape(…, testKey, …)` theo SPEC §15; VD-13 truyền khóa fixture, VD-14–16 truyền `null`.

## Sửa 0.9 — chia hai làn (Owner 18/12, `D18-AA`; thắng mọi mục "Một làn" / "Nhánh và thứ tự" ở trên)

SPEC 0.8 không đổi. Chỉ đổi người làm, nhánh, thứ tự:

| Pha     | Người | Nhánh                                                | Task                                                      | Bắt đầu                                              | Kết thúc                                                                                                 |
| ------- | ----- | ---------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| P1      | Bảo   | `feat/d3b-role-right` từ `origin/dev`                | T1 (M1, M2) ⟹ T2 ⟹ **mốc CI 1** + nightly + MUT-1 → MUT-5 | Đợt 3 merge hết (làn B + `merged-migrations` M5, M6) | Điều phối review chuẩn đầy đủ + Opus đối kháng ⟹ **squash merge P1** ⟹ PR `merged-migrations.txt` M1, M2 |
| P2-Bảo  | Bảo   | `feat/d3b-role-right-2` từ `origin/dev` sau merge P1 | T3 ⟹ T4 ⟹ T6; MUT-6, MUT-7, MUT-9                         | Merge P1                                             | Review + merge                                                                                           |
| P2-Neon | Neon  | `feat/d3b-cost` từ `origin/dev` sau merge P1         | T5; MUT-8, MUT-10, MUT-11                                 | Merge P1 (chèn vào lúc chờ review Gói 1 sửa AI)      | Review + merge                                                                                           |

- P2-Bảo và P2-Neon không sửa chung tệp: T5 chỉ ở `budgets/seat-month/`, `budgets/shared-pool-line/`, `budgets/budget-view/`, `budgets/budget/budget.dto.ts`, `budgets/running-uncommitted/`, `licensing/seat-history/assignment-seat-month.repo.ts`, `licensing/public/licensing-seat-month.types.ts`, test `role-right-cost.integration-spec.ts`; T3/T4/T6 ở `licensing/role-right/`, `licensing/assignment/assignment-carry.repo.ts`, `licensing/provisioning/revocation-open.policy.ts`, `AssignmentRepo.openRoleRights`, `docs/rules/database-business.md`. Cần tệp của làn kia ⟹ GAP, dừng.
- Hai nhánh P2 cùng sửa `openapi.json` / tệp sinh ⟹ nhánh merge sau rebase và sinh lại (điều phối review phần giải xung đột).
- Migration: M1 `20261231010400_licensing_role_right_values`, M2 `20261231010500_licensing_role_right_flag` (sau M6 `20261231010300` của Đợt 3 B).
- Báo cáo: P1 `PROGRESS-D3B.md`; P2-Bảo `PROGRESS-D3B-P2-BAO.md`; P2-Neon `PROGRESS-D3B-P2-NEON.md` (cùng thư mục).

## Sửa 1.0 — sau readiness Codex chia làn (18/12, `READINESS-3B-SPLIT-CODEX-2026-12-18.md`; thắng "Sửa 0.9" ở các điểm dưới)

SPEC 0.8 không đổi. Điều phối đã kiểm từng điểm trên `origin/dev`.

1. **VD-24(a) không phụ thuộc T4 (R-1).** VD-24(a) dùng fixture DB/test helper trong `role-right-cost.integration-spec.ts`: chèn quyền K2 của A với `source = ROLE_RIGHT`, `role_right = true`, `role_right_origin_id = id`, `role_right_lot_id = NULL`, `valid_from = granted_on = 2026-12-01`, `valid_until = 2026-12-26`. Ngày 20/12 chỉ là bối cảnh nghiệp vụ; fixture chỉ cần trạng thái Assignment sau thu hồi và placement FIN của A. Chạy chốt tháng và đọc ngân sách với `pretendBusinessToday(app, '2027-01-01')`. T5 không gọi sweep, không chờ T4 ⟹ P2-Neon chạy song song P2-Bảo.
2. **Điều kiện bắt đầu (R-2).** P1 nhận `<SHA_P1>` 40 ký tự, ba SHA tích hợp Đợt 3 (A-cat `9ee0ed600`, A-req `0bdd1be5f`, B `04e422904`) và `N`. Coder kiểm: cả ba là tổ tiên của `<SHA_P1>`; `merged-migrations.txt` tại `<SHA_P1>` có M5/M6; `N` = số operation dưới `paths` của `openapi.json` tại `<SHA_P1>`; M1 `20261231010400_licensing_role_right_values`, M2 `20261231010500_licensing_role_right_flag` xếp sau dòng cuối của sổ (lệch ⟹ dừng). Hai làn P2 nhận **cùng** `<SHA_P2>` (sau squash P1 và sau khi sổ ghi M1/M2); kiểm: SHA merge P1 là tổ tiên, hai tệp migration + hai dòng sổ có mặt, `SeatInForceSource` có `ROLE_RIGHT`, số operation = `N + 2` (T2 thêm 2 route; lệch ⟹ dừng, báo). Tạo nhánh từ đúng SHA được giao; ghi kết quả vào PROGRESS.
3. **Tệp theo pha (R-3)** — thay gạch đầu dòng "không sửa chung tệp" và "hai nhánh P2 cùng sửa `openapi.json`" của "Sửa 0.9":
   - P1 Bảo: mở `SeatInForceSource` (`ROLE_RIGHT`), đổi enum HTTP của M1/T2, sinh `openapi.json` cùng commit; T2 sinh `docs/generated/routes.md`, `docs/generated/module-graph.md`.
   - P2-Bảo: sở hữu `licensing/licensing.module.ts` (đăng ký listener T3, job T4) + tệp T3/T4/T6 đã liệt kê. Không đổi DTO HTTP ⟹ không sửa `openapi.json`.
   - P2-Neon: tệp T5 đã liệt kê + thêm `roleRight?: true` vào `SeatOfMonth` và `SeatInForce` (`licensing-seat-month.types.ts`), DTO `sharedPoolLines.roleRight` (`budgets/budget/budget.dto.ts`) và `openapi.json` cùng commit; được sửa fixture theo SPEC §11.2/§12.6, gồm `test/http/budgets/budget-summary.http-spec.ts` và manifest ví dụ OpenAPI nếu gate đòi.
   - Hai nhánh P2 không tạo migration, không sửa sổ migration. Sau khi merge nhánh thứ hai, điều phối sinh lại `openapi.json` + tài liệu sinh từ mã đã gộp, chạy `pnpm arch:docs:check`, CI trên SHA tích hợp.
4. **Luật cũ một làn (R-4).** Luật 5–9 của `PROMPT-NEON.md` áp với allowlist, nhánh push, PROGRESS và bảng MUT **của pha đang làm** (quy định trong prompt pha). Mỗi pha sửa CI tối đa 3 vòng trên nhánh của pha. Roster duy nhất: **P1 Bảo: VD-1–15, VD-17, MUT-1–5. P2-Bảo: VD-16, VD-18–23, VD-25, MUT-6/7/9. P2-Neon: VD-24(a,b), MUT-8/10/11.**
5. **Integration trên máy (R-5, ngoại lệ luật 7 của `PROMPT-NEON.md` cho riêng gói 3b).** Sau `be-quick-check`, chạy `pnpm test:integration -- <các spec integration của pha>` với PostgreSQL 17 test cô lập và `TEST_DATABASE_ADMIN_URL` theo `test/README.md`; push SHA rồi mới dispatch `ci.yml`, sau đó `nightly.yml -f ref=<SHA 40>`. Ghi kết quả máy + CI + nightly vào PROGRESS. MUT integration ưu tiên chạy máy; không chạy được thì nhánh `mut/` trên CI.
6. **Assertion tiền nhánh lọc (R-6).** Trong VD-24(a), cùng fixture, kiểm `yearFigures(2026, 12, subscriptionId)` trả `roleRightMinor = 2_500_000n` và `unallocatedMinor = 3_100_000n`. Ca mapper của T5: dựng trực tiếp hàng `source = RENEWAL_CARRY`, `role_right = true`, kiểm cả hai đường đọc ghế trả `roleRight: true`. Giữ mọi assertion tiền, seat-tháng, dự báo của VD-24(a,b).
7. **Predicate thu hồi T4 (O-1).** Trong `openRoleRights`, `L` theo SPEC §11.5: `kind = 'REVOKE'` và `status NOT IN ('CLOSED_FAILED', 'CANCELLED')`; kiểm lý do còn đứng trên `provisioning_task_reasons` theo `source` và `reference_id`; truyền `now` trong `OpenRevocationInput`; giữ nguyên cổng `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts`.

## Sửa 1.1 — sửa P1 sau review (19/12, SPEC 0.9 §16; thắng mọi mục trên ở các điểm dưới)

- Người làm: **Bảo**, trên nhánh P1 `feat/d3b-role-right` (nối tiếp `2b78c3d63`, không rebase, không tạo nhánh mới). Prompt: `PROMPT-BAO-P1-FIX.md`.
- Allowlist thêm (ngoài allowlist T1/T2): `licensing/role-right/*` (gồm `role-right-query.service.ts` thêm `beneficiaryOf`), `openapi.json`, `test/integration/licensing/role-right*.integration-spec.ts`, `test/http/licensing/role-right.http-spec.ts`, `test/support/openapi-example-route-codes-licensing.ts`, `licensing/assignment/assignment.policy.ts` (+ spec), `licensing/provisioning/tasks/provisioning-grant.policy.ts` (+ spec), `licensing/provisioning/tasks/provisioning-holder.service.ts` (chỉ import), mọi tệp khác import `beneficiaryGrantRefusal` (chỉ import), `PROGRESS-D3B.md`. Không migration mới. SPEC §16.9 thắng §16.1–§16.8.
- Roster P1 sau sửa: VD-1–15, VD-17, **VD-26, VD-27, VD-28, VD-9b**; MUT-1–5 (điều phối đã chạy, giữ), **MUT-12, MUT-13, MUT-14** (Bảo chạy máy).
- Cuối: kiểm máy (`be-quick-check`, `pnpm test:gates`, `pnpm arch:check`, integration 3 spec role-right trên Postgres 17 cô lập), CI rồi nightly trên SHA cuối, ghi PROGRESS + một dòng `logs.txt`. Dừng chờ review.
