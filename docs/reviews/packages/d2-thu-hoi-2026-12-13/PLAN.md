# PLAN 0.10 — Đợt 2: nhánh A `feat/d2a-bo-an-han` (Neon) + nhánh B `feat/d2b-thu-hoi` (Bảo), theo [SPEC 0.10](SPEC.md)

> 15/12/2026 (0.10: **SPEC §14.5 thắng mọi bảng / danh sách dưới** — tệp, VD, MUT theo task. 0.9: **SPEC §13 thắng bảng / danh sách tệp dưới khi khác** — tệp thêm §13.6, thứ tự xóa §13.4, seed §13.5, nhánh B §13.7). Thứ tự merge: Đợt 1b (`…4000`) ⟹ PR đổi tên T-A0 ⟹ **A** (`…5000`, `…5010`, `…5100`, `…5200`) ⟹ **B** (`…5300`, `…5400` (D15-21: đổi tên trước merge vì phút 62/63 sai DB-15)). Điều phối thêm tên migration vào
> `scripts/verify/merged-migrations.txt` lúc merge; coder không sửa tệp đó. A bắt đầu khi SPEC/PLAN 0.8 merge `dev`, Đợt 1b merge `dev` (Owner 14/12) và T-A0 merge. B bắt đầu khi SPEC/PLAN 0.9 trên `dev` (SPEC §13.7).
> Vòng mỗi task: viết test `VD-n` mức U ⟹ chạy trên máy, thấy đỏ ⟹ code ⟹ U xanh ⟹ lệnh kiểm (SPEC §9) ⟹ MUT máy của task ⟹ commit. Task chỉ có VD mức I/H/M: viết test, chạy
> lệnh kiểm, commit — xanh/đỏ xem ở mốc CI. Đường dẫn tính từ gốc repo BE; `…/` = `src/modules/`. S = sửa, T = tạo, X = xóa, R = đổi tên.
> **Quy tắc danh sách tệp:** tệp có trong danh sách của task, **cộng** mọi tệp mà lệnh `git grep` ghi ở task đó tìm thấy (trừ `src/generated/**`), thuộc task đó. Tệp ngoài cả hai ⟹
> dừng phiên (SPEC §9).

## Nhánh A — Neon

| Task  | Việc                                                                    | SPEC        | VD                         | MUT             | Migration                                            |
| ----- | ----------------------------------------------------------------------- | ----------- | -------------------------- | --------------- | ---------------------------------------------------- |
| T-A0  | Đổi tên (PR riêng `chore/d2a0-rename-transfer-effect`)                  | §3.1        | — (test cũ xanh)           | —               | —                                                    |
| T-A1  | Hạn nghỉ việc = ngày cuối                                               | §3.2        | A-1 → A-4                  | MUT-A3          | `20261231005000_personnel_departure_due_on_last_day` |
| T-A2  | Ghi hiệu lực, thông báo, bộ quét, hạn, pha, nghỉ việc chồng             | §3.3        | A-5 → A-9, A-17, A-28      | MUT-A1, MUT-A2  | —                                                    |
| T-A3  | Request phòng cũ chờ cấp, quyền đang cấp dở (SPEC §13.1, §13.2)       | §3.4        | A-10 → A-15                | MUT-A4 → MUT-A8 | `20261231005010_licensing_task_cancelled_by_system`  |
| T-A4  | Bỏ R-49 + `K1` năm                                                      | §3.5        | A-16                       | —               | —                                                    |
| T-A5  | Ghost seat: lý do `TRANSFER_REVOKING`                                   | §3.6        | A-19                       | MUT-A10         | —                                                    |
| T-A6  | API điều chuyển, `/me`, xem trước, bảng điều khiển                      | §3.7        | A-18, A-23, A-26, A-29     | —               | —                                                    |
| T-A7  | Báo cáo SLA                                                             | §3.8        | A-8 (phần SLA), A-21, A-22 | —               | —                                                    |
| T-A8  | Thu máy `PC`                                                            | §3.9        | A-30 → A-36                | MUT-A11         | `20261231005100_devices_return_task_transfer`        |
| T-A9  | Seed (2 điều chuyển mỗi pha)                                            | §3.10       | A-27                       | —               | —                                                    |
| T-A10 | Tham số (ghost seat mặc định 0, bỏ 3 khóa) + migration xóa cột + Prisma | §3.11, §3.6 | A-20, A-24, A-25           | MUT-A9          | `20261231005200_personnel_drop_transfer_grace`       |

Mốc CI 1 sau T-A4 (SPEC §13.4); CI cuối sau T-A10. T-A10 chỉ bắt đầu khi lệnh grep ở SPEC §3.11 trả 0 kết quả.
**Trong lúc chuyển tiếp:** T-A1 sửa lời gọi `revocationDueOn` ở `dashboard-facts.service.ts` theo chữ ký mới (hạn SLA điều chuyển tạm = ngày hết ân hạn cũ) — T-A7 viết lại.
T-A2 giữ `regrantsPendingOf` trong `closureDue`; T-A3 thêm điều kiện quyền đang cấp (SPEC §13.1); T-A4 xóa `regrantsPendingOf`. T-A2 bỏ ghi `grace_*` nhưng cột còn tới T-A10.

### Tệp nhánh A

- **T-A0** — R theo bảng SPEC §3.1; S mọi tệp import đường cũ (`git grep -l "transfer-grace/" src test`), `…/personnel/personnel.module.ts`, `…/personnel/README.md`,
  `src/app/app.module.spec.ts`, `test/gates/module-graph.gate-spec.ts` (nếu nhắc tên lớp), `docs/generated/*` (qua lệnh).
- **T-A1** — S `…/personnel/departure-deadline/departure-deadline.{policy,service}.ts` (+ spec), `…/personnel/dashboard-facts/dashboard-facts.service.ts` (lời gọi),
  `…/notifications/inbox/notification-text/notification-texts-org.types.ts` (chữ "chậm nhất trong ngày"), `…/notifications/inbox/inbox.policy.ts` (chú thích),
  `test/integration/personnel/departure-revocation-deadline.integration-spec.ts`, `test/integration/personnel/departure-block-moment.integration-spec.ts`,
  `test/http/**/offboarding-cases.http-spec.ts`; T migration + test M (A-1 phần CHECK).
- **T-A2** — S `…/personnel/transfer-effect/{transfer-effective.service,transfer-effect.repo,transfer-effect.job,transfer-effect.policy,transfer-sweep.policy,transfer-revocation.service,transfer-closure.service,transfer-closure.listener,transfer-telling.service,transfer-effect.types,transfer-snapshot.json}.ts`
  (+ spec), `…/personnel/transfer/transfer-settlement.service.ts`, `…/personnel/event-notice/personnel-notifier.service.ts` (+ spec),
  `…/notifications/public/notifications.types.ts`, `…/notifications/inbox/{inbox.policy,notification-target.policy}.ts` (+ spec, `inbox-mf23.policy.spec.ts`,
  `notification-text.domains.spec.ts`), `…/notifications/inbox/notification-text/notification-texts-org.types.ts`, `…/audit/action-catalog/audit-action-catalog-personnel.types.ts`,
  `…/personnel/public/super-admin-event.api.ts`, `…/personnel/super-admin-event/*`; test `test/integration/personnel/transfer-{effective-grace,grace-closure,grace-constraints,grace-sweep,read-grace}*`
  (xóa / viết lại theo SPEC §9 a). Grep: `git grep -l -E "TRANSFER_GRACE_(STARTED|ENDING)|transferGraceStarted|transferGraceEnding|supersede|keepPicture" src test`.
- **T-A3** — T migration `…5010` + test M (A-37); S `…/licensing/provisioning/provisioning-task.repo.ts` (`markCancelled` nhận `appUserId: string | null`); S `…/requests/cancellation/{beneficiary-gone-scope.policy,beneficiary-gone-cancellation.service,beneficiary-gone-closing.service}.ts` (+ spec),
  `…/licensing/provisioning/grant-cancellation/grant-cancellation.policy.ts` (+ spec), `…/licensing/provisioning/grant-cancellation/provisioning-cancellation.service.ts` (+ spec),
  `…/licensing/public/{licensing.api,licensing-open-grants.types}.ts`, repo đọc trạng thái tác vụ cấp (`…/licensing/provisioning/provisioning-task.repo.ts`),
  `…/requests/public/requests.api.ts`, `…/personnel/transfer-effect/{transfer-effects.service,transfer-revocation.service,transfer-closure.service,transfer-sweep.policy,transfer-snapshot.json}.ts`
  (+ spec), `…/personnel/transfer-effect/transfer-impact.service.ts` (preview), test integration điều chuyển + nghỉ việc chặn quyền.
- **T-A4** — S/X theo SPEC §3.5; grep: `git grep -l -E "TransferGraceHold|graceHold|k1Transfer|K1TransferAllocation|transferK1Annual|InvoiceAllocationTransfer|reportRightReplaced|replacedFromAssignmentId|replacesAssignment|replaces_assignment_id|listRegrantedAssignments|listWaitingRegrants|WaitingRegrant|regrantsPendingOf|REGRANT_REFERENCE|requiredEndDate|TRANSFER_GRACE|QĐ-117c" src test`
  (không xóa `provisioning-replacement.service.ts`; `requests.module.ts`, `licensing.module.ts`, `budgets.module.ts`, `src/app/app.module.spec.ts`,
  `test/gates/module-graph.gate-spec.ts` thuộc task này); test `transfer-grace-{regrant,rerequest}*`, `k1-annual-*`, `commitment-release-on-transfer*`, `budgets/transfer-grace-sweep-ledger*`.
- **T-A5** — S `…/optimization/escalation/{escalation.policy,escalation.types,escalation-results.json,escalation.dto,escalation-facts.service}.ts` (+ spec),
  `test/integration/**/ghost-seat-escalation*`.
- **T-A6** — S `…/personnel/transfer/{transfer.dto,transfer.mapper,transfer-query.service,transfer.repo,transfer.types,transfers.controller,transfer.policy}.ts`,
  `…/personnel/transfer-effect/{me-department-transfer.controller,my-transfer.service,transfer-old-rights.service,transfer-impact.service,transfer-impact.types,transfer-effect.dto}.ts`,
  `…/personnel/impact-preview/{impact-preview.dto,transfer-preview.service,transfer-preview.controller}.ts`, `…/personnel/dashboard-facts/dashboard-facts.repo.ts` (phần bảng điều khiển),
  `…/personnel/public/{personnel-dashboard.api,personnel-dashboard.types}.ts`, `…/dashboards/progress/*`, `…/requests/public/{requests-dashboard.api,requests-dashboard.types}.ts`
  - repo `sentInTransferGrace` (`…/requests/my-requests/my-requests-facts.repo.ts`), `test/support/api-collection-registry-*`, `test/support/openapi-example-*`, test
    `impact-preview*`, `transfer-impact*`, `dashboards-progress*`, http điều chuyển.
- **T-A7** — S `…/dashboards/revocation-sla/*` (+ spec), `…/licensing/public/licensing-dashboard.{api,types}.ts`, repo dashboard-facts của licensing,
  `…/personnel/dashboard-facts/{dashboard-facts.service,dashboard-facts.repo}.ts` (`transferWindows`, `revocationWindows`), test `revocation-sla*`.
- **T-A8** — như PLAN-0.5 T8 + SPEC §3.9 (danh sách thêm); test `devices-transfer-unchanged*`.
- **T-A9** — S `src/cli/seed/fixture/shared-demo-v5/{usage,organization,requests-extra,demo-fixture.types}.ts`, `README.md`, `DEMO-DATA-MAP.md`, spec `shared-demo-v5-*.spec.ts`,
  `src/cli/seed/seed-steps.spec.ts`, `src/cli/seed/steps/{personnel,returns}.steps.ts` (+ spec), `src/cli/seed/steps/file-kit.ts`, `test/support/seed-v6-queries.ts`, `docs/guides/demo-dataset.md` (grep `-i "ân hạn\|grace"`).
- **T-A10** — S `…/operating-parameters/parameter-definitions.policy.ts` (+ spec), `test/integration/**/operating-parameters-http*`, test chèn 3 khóa bỏ
  (`git grep -l -E "TRANSFER_GRACE_WORKING_DAYS|TRANSFER_GRACE_REMINDER_WORKING_DAYS|DEPARTURE_REVOCATION_WORKING_DAYS|GHOST_SEAT_REVOCATION_GRACE_DAYS" src test`),
  `prisma/models/{personnel,licensing,requests}.prisma`; T migration + `test/integration/personnel/transfer-grace-drop-migration.integration-spec.ts` (A-24).
- **Cuối nhánh** — `openapi.json`, `docs/generated/*`, `src/generated/**` (qua lệnh), `…/{licensing,requests,personnel,budgets,dashboards}/README.md` (chỗ nhắc ân hạn / R-49),
  `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-A.md`.

## Nhánh B — Bảo

| Task | Việc                                   | SPEC | VD                            | MUT (0.5)                   | Migration                                                                                            |
| ---- | -------------------------------------- | ---- | ----------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------- |
| T-B1 | Hạn 3 nguồn                            | §4.1 | B-1, B-1b, B-2 → B-6b         | MUT-1, MUT-2 (máy); 3, 4    | —                                                                                                    |
| T-B2 | Nhắc quá hạn chung, mã mới, audit      | §4.2 | B-7 → B-10, B-29, B-29b, B-30 | MUT-7 (CI); 5, 6, 14, 15    | —                                                                                                    |
| T-B3 | `revocation` ở quyền người             | §4.3 | B-13                          | 17                          | —                                                                                                    |
| T-B4 | Route ứng viên kế nhiệm                | §4.4 | B-14 → B-17                   | 9                           | —                                                                                                    |
| T-B5 | Job tự nghỉ việc + mô tả hạn nghỉ việc | §4.5 | B-18 → B-22b, B-32            | MUT-10, MUT-11 (CI); 16, 18 | `20261231005300_personnel_marked_left_by_system_value`, `20261231005400_personnel_system_marks_left` |
| T-B6 | Test khóa phần đã có                   | §4.6 | B-27, B-28                    | —                           | —                                                                                                    |
| T-B7 | Sau rebase lên `dev` có A: kiểm chéo   | §4.5 | B-37                          | —                           | —                                                                                                    |

MUT không ghi "(CI)"/"(máy)": chạy máy nếu có spec unit bắt, không thì bỏ và liệt kê trong `PROGRESS-B.md` (SPEC §8).

### Tệp nhánh B

- **T-B1** — như PLAN-0.5 T1 (thay `revocation-due-four-sources` bằng `revocation-due-three-sources.integration-spec.ts`); S `…/licensing/provisioning/revocation-open.policy.ts`
  (thêm hàm `dueOnOfSource`, + spec). **Không** sửa `parameter-definitions.policy.ts`.
- **T-B2** — như PLAN-0.5 T3 (tệp chung: SPEC §5).
- **T-B3** — như PLAN-0.5 T5 phần §3.4 (bỏ phần §3.3 điều chuyển).
- **T-B4** — như PLAN-0.5 T6.
- **T-B5** — như PLAN-0.5 T7 (migration đổi tên `…5300`, `…5400` (D15-21: đổi tên trước merge vì phút 62/63 sai DB-15)) (mô tả `offboarding.{dto,controller}.ts` do A làm ở T-A1 — SPEC §14.5).
- **T-B6** — như PLAN-0.5 T9.
- **T-B7** — T/S `test/http/**/offboarding-cases.http-spec.ts` (B-37).
- **Cuối nhánh** — tệp sinh, `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-B.md` (Bảo ghi dòng log cuối tệp này).

## Kết thúc mỗi nhánh (coder)

1. `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; mỗi route/trường mới có `description`.
2. Push commit cuối code; `gh workflow run ci.yml --ref <nhánh>`; `gh workflow run nightly.yml --ref <nhánh> -f ref=<SHA 40 ký tự>`; MUT CI theo SPEC §8 (nhánh `mut/d2a-<MUT>` /
   `mut/d2b-<MUT>`).
3. Commit cuối chỉ sửa `PROGRESS-A.md` / `PROGRESS-B.md`: mỗi task một dòng (commit, lệnh, kết quả), bảng MUT (máy/CI, sống/chết/bỏ), bảng `D-n`, danh sách test xóa (SPEC §9 a),
   link CI + nightly. Neon ghi một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`.

## Sau merge (điều phối)

- [ ] Owner merge `dev` ⟹ `main`; deploy; Owner chạy `scripts/ops/seed.sh --confirm-reset <database>` trên VPS (D14-27).
- [ ] Kiểm VPS chỉ đọc: 6 cột không còn; điều chuyển seed đúng pha; tác vụ `TRANSFER` có hạn; tham số ghost seat mặc định 0 (không dòng riêng sau reset).
- [ ] Tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`): bỏ `grace`, pha `IN_GRACE`/`SUPERSEDED`, `TRANSFER_GRACE_*`, `inGrace`/`graceEndingSoon`, `transferReRequests`,
      `graceEndsOn`/`graceReminderOn` xem trước, `supersededByCaseId`, `regranted`; đổi `TRANSFER_RIGHTS_REVOKING` (người nhận, tham số), lý do `TRANSFER_REVOKING`; thêm `source=TASK`,
      `transferId`, `revocation` ở quyền người, route ứng viên, `leftBySystem`.
- [ ] Đ8: QĐ D14-*, BRD (bỏ `QĐ-110p`/`q`/`r`, `QĐ-117c`; `BR-MF5-04` 0 ngày; hạn nghỉ việc = ngày cuối). Đóng BL-#46, #47, #56, #99, NEW-02, NEW-14a.

## Rủi ro

| Rủi ro                                              | Giảm                                                                                   |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Diff A lớn (IMPACT.md: ~106 tệp `src` nhắc `grace`) | T-A0 PR riêng; task nhỏ; mốc CI sau T-A4; điều phối review theo task                   |
| Trigger DB đọc cột đã xóa                           | SPEC §3.11 bước 1–2, 4; A-24 chạy `UPDATE` trên hai bảng                               |
| Hủy nhầm tác vụ cấp đã làm                          | Chỉ `QUEUED` đọc sau khóa, nguyên nhân riêng; A-12, A-14, A-15, MUT-A4, MUT-A5, MUT-A8 |
| Quyền cấp muộn sót / điều chuyển đóng sớm           | Quyền đang cấp theo `granted_on` + trạng thái tác vụ đọc không khóa (SPEC §13.1); A-12, A-13, A-13b, A-13c, MUT-A6, MUT-A7        |
| Xóa test khóa nghiệp vụ còn sống                    | Chỉ xóa test **chỉ** kiểm ân hạn / R-49; liệt kê trong PROGRESS; điều phối soát        |
| B xung đột A                                        | B rebase sau A merge; tệp chung ở SPEC §5                                              |
