# PROGRESS — seed `shared-demo-v5b` (coder Sonnet, 02/12/2026)

Nhánh `feat/seed-demo-v5b` (= `origin/dev` 242759a6b + 2 commit bỏ hồ sơ thuế + các commit dưới). Báo cáo bằng chứng của từng task; quyết định tự chốt ở `DECISIONS-CODER.md`.

## Task

| Task | Trạng thái | Bằng chứng |
| --- | --- | --- |
| T1 `closedBySystem` (`SYSTEM_BENEFICIARY_*`, B1) | xong | `request.steps.spec.ts` 3 ca; seed thật: `requests.R53` `present` ở `--continue` sau khi R53 `CANCELLED`/`SYSTEM_BENEFICIARY_TRANSFERRED` |
| T2 `blockedToday` + `needs` của `personnel.events` (R1) | xong | `personnel-facts.spec.ts`, `seed-steps.spec.ts` |
| T3 ngày nghỉ thật (`GET /non-working-dates`) | xong | `personnel.steps.spec.ts` |
| T4 `superAdminUnplaced` (tham số thứ ba, O1) | xong | `installation.api.spec.ts`, `bootstrap.arguments.spec.ts`, `installation.integration-spec.ts` (xanh local) |
| T5 fixture + `org.retire-starting-department` | xong | `organization.steps.spec.ts`; seed thật: `ADMIN` `INACTIVE`, 5 phòng/4 hoạt động |
| T6 (O-3) cấm tự xếp phòng + OpenAPI | xong | `employee-first-placement.service.spec.ts`, `first-placement.http-spec.ts` (xanh local), `openapi.json` đổi đúng mô tả 403 |
| T7 `LocalDemoPlacementApi` + `backdatePlacement` + `org.placement-history` | xong | specs đơn vị, `demo-backdate-placement.integration-spec.ts` (xanh local), gate `module-graph`/`operational-commands` cập nhật |
| T8 `NV-ENG6` | xong | fixture + seed thật (dưới) |
| T9 `NV-ITO1` | xong | fixture + seed thật (dưới) |
| T10 | **bỏ** theo O-7 | — |
| T11 vòng seed thật | **một phần** (xem mục "Seed thật") | |
| T12 `EXPECTED_COUNTS`, trạng thái Request | đã cập nhật theo số đo; chạy xác nhận ở CI | |
| T13 tài liệu BE | xong | README fixture, `seed.md`, SEED-TABLE, `operational-commands.md`, README module, `V4-V5-MAPPING.md` |
| T14 tài liệu FE | **chỉ cập nhật `API-DOCS-CHANGES.md`** (không sửa repo Docs, theo lệnh) | |
| T15 Y4 ngân sách năm sau | xong | `budget.steps.spec.ts`, `shared-demo-v5-finance.spec.ts`; seed thật: kỳ 2027 `LOCKED`, hạn nộp D0 − 1, 3 đề xuất `SUBMITTED`, 0 phiên bản, không kỳ 2028 |

## Seed thật (T11)

Môi trường: DB PostgreSQL 17 + Redis 8 + MinIO riêng (`slm-seed-sa-mf23-db/-redis/-minio`, cổng 55433/56380/59000, prefix `seed-sa-mf23`, bucket `seed-sa-mf23`), `.env.seed.local` riêng trong worktree (untracked), API cổng 3100. Ngày chạy D0 = 02/12/2026 (thứ Tư), múi giờ `Asia/Ho_Chi_Minh`.

### Lượt seed và exit code

| Lượt | Lệnh | Kết quả | Thời gian |
| --- | --- | --- | --- |
| Thử đầu (trước khi merge `fix/dec-date-tests`) | `seed:reset`, rồi `--continue` ba lần | 503/P2028 do tải máy (lượt 1, 2); sau khi nới `DB_*_TIMEOUT_MS` trong `.env.seed.local` tạm: exit 4, đúng một xung đột `requests.R20` (lỗi ngày đã biết của làn `fix/dec-date-tests`) | — |
| **L1** (DB Docker mới, sau merge `origin/fix/dec-date-tests` 8336e4125) | `pnpm seed:reset -- --fixture shared-demo-v5` | **exit 0**: ĐÃ CÓ 6 · ĐÃ GHI 107 | 375 s (gồm build) |
| **L2** (cùng ngày) | `pnpm seed:local -- --fixture shared-demo-v5 --continue` | **exit 2**: ĐÃ CÓ 113, không `done`/`conflict` | 88 s |
| L3 (sau khi API chạy riêng 5 phút, R52 đã `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT`) | `--continue` | **exit 2**, 113 `ĐÃ CÓ` (R52 nhận bằng `closedBySystem`) | — |

R52 đóng bởi `BlockMomentSweeper` đúng ≈ 5 phút sau khi API khởi động (03:59 → 04:04), tác nhân hệ thống, nguyên nhân `SYSTEM_BENEFICIARY_LEFT`. Lượt L1 xong lúc API còn dưới 5 phút kể từ ENG6 nên R52 còn `AWAITING_EXECUTION`.

### Số đếm đo thật (D0 = 02/12/2026, sau L1/L2)

phòng 5 (4 hoạt động) · nhân viên 21 · `app_users` 21 (SA + 19 demo + 1 lời mời) · ứng dụng 10 · gói 13 · thuê bao 10 · lô 2 · Request đơn lẻ theo trạng thái: `AWAITING_REQUESTER_REVISION` 3, `PENDING` 3, `WAITING_CONTROLLED` 3, `AWAITING_IT_ASSESSMENT` 2, `IT_REJECTED` 2, `AWAITING_SPEND_SUBMISSION` 7, `AWAITING_SPEND_DECISION` 3, `AWAITING_EXECUTION` 6 (gồm R52 trước khi job đóng), `EXECUTING` 2, `COMPLETED` 9, `REJECTED` 2, `WITHDRAWN` 2, `FAILED` 2, `CANCELLED` 4 (R48–R50, R53) = **50**; nhóm 3; nháp 3; phiếu 3 (6 mục); hàng chờ chi: NONE 3, `USES_RESERVE` 2, `BLOCKED` 2; audit ghi đè **5**; tác vụ thu hồi mở của ENG4 **3**; điều chỉnh ngân sách `PENDING` 1 + `APPROVED` 1; phiên bản năm hiện hành `APPROVED` 4; máy **10** (trạng thái: ACTIVE 2, chờ xác nhận 1, dừng thu thập 1, kho 2, hỏng 1, **chờ thu 2**, `RETIRED` 1); khóa Office 4; thông báo nhân sự 1/1/1; đề xuất phần mềm PENDING 2/ACCEPTED 2/REJECTED 1; báo lỗi SaaS 2/1/1/1; hoàn trả 2 + 1; gia hạn `OUTCOME_RECORDED` 1; hóa đơn 4/4/2, đọc 6/1/1; ghost: G1 10, G2 3 `RECLAIM_DECIDED` + **2 `OPEN` (ENG6)**, G3 2, G4 3; trạng thái ghế: ACTIVE 8, INACTIVE 5, **NO_DATA 15**, UNMATCHED_IDENTITY 1, INSUFFICIENT_EVIDENCE 6, **EXCLUDED 20**; chính sách đã xác nhận **14** tài khoản; tác vụ trả máy mở **3**.

AC-Y2-15: ca cũ không đổi (ENG4 3 tác vụ `QUEUED`, R48–R50 `CANCELLED`, DES3/ITA3/FIN2, DES4 `PENDING`, ngân sách chặt DES/FIN R17/R18 `USES_RESERVE` R19/R20 `BLOCKED`, 5 audit ghi đè). Thẻ AI (ASK_MORE/CONSIDER/NO_ISSUE_FOUND) **chưa đo lại riêng**: bước `ai.analysis-levels` chạy `present`/`done` trong L1, số cụ thể do CI (`seed.integration-spec`) kiểm.

### Ca D0 (đọc API/SQL chỉ đọc trên DB tạm)

- **Super Admin không phòng:** `GET /me` (`system.admin@`) `roles ["SUPER_ADMIN"]`, `employee.department = null`, `employee.unplaced = true`; `GET /employees?unplaced=true` = `NV-SA` duy nhất; `employee_placements` của NV-SA = 0 dòng; audit `INSTALLATION.EMPLOYEE_CREATED.after` = `{unplaced: true, …}` không có `departmentCode`.
- **`ADMIN` ngừng dùng:** `GET /departments`: ADMIN `INACTIVE` `starting=true`; `GET /department-warnings` chỉ còn dòng của `ITO`; bảng `departments` 5 dòng; `seed check`: `COUNTS departments=4 accounts=21`.
- **ENG6 `BLOCK_NOW`:** hồ sơ `LEFT`, `access_block_mode = BLOCK_NOW`, `last_working_day = 2026-12-02`, `revocation_due_on = 2026-12-03`; `GET /offboarding-cases/{id}/rights`: Google Workspace K2 và ChatGPT K1, cả hai `revocation = null`; việc thu máy SV-NEW-0005 (`LAP-26-0005`) mở, hạn D0; đăng nhập `hai.dang@` ⟹ **401**; R51 `COMPLETED`; R52 `AWAITING_EXECUTION` rồi `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT` sau lượt quét.
- **Demo AC-Y2-6 (làm sau khi đo, DB tạm):** IT `quan.ly@` `POST /offboarding-cases/{id}/revocations` kèm `accountLock` ⟹ 2 tác vụ `QUEUED` (nguồn `ABRUPT_DEPARTURE`); claim + `revocation-completion` K2 `ACCOUNT_REMOVED` ⟹ `COMPLETED`; K1 `RENEWAL_CANCELLED` kèm `k1Checklist` 6 bước (`MAILBOX_LOCKED` cuối) ⟹ `COMPLETED` và hồ sơ **tự đóng** (`closed_at` có, `closed_by` null = hệ thống) ngay sau tác vụ cuối. **Không có thao tác SA ghi "đã nghỉ"** (hồ sơ đã `LEFT` từ lúc ghi, B2). Lưu ý FE: K1 đóng bằng `completion = RENEWAL_CANCELLED` (không phải `OFF_SYSTEM_REVOKED`), body `k1Checklist` không có `variant`.
- **ITO1:** `GET /department-transfers`: `EFFECTIVE`, `effectiveOn = 2026-12-02`, `grace.endsOn = 2026-12-08` (D0 thứ Tư là ngày 1 ⟹ ngày làm việc thứ 5), `grace.reminderOn = 2026-12-04`; placement ITO `2026-12-01 → 2026-12-02`, ENG `2026-12-02 →`; `yen.ho@` `GET /me` phòng `ENG`, `GET /me/department-transfer` liệt kê Canva (và Slack); R53 `CANCELLED`/`SYSTEM_BENEFICIARY_TRANSFERRED` ngay lúc ghi; audit `DEMO_DATASET.PLACEMENT_BACKDATED` 1 dòng.
- **Y4:** `GET /budget-cycles/2027`: `status = LOCKED`, `submissionDeadline = 2026-12-01` (D0 − 1), `GET /budget-versions?year=2027` 0 dòng; `budget_proposals` 2027: 3 `SUBMITTED`; không kỳ 2028; audit `DEMO_DATASET.BUDGET_CYCLE_LOCKED` 2 dòng (2026, 2027).

## CI

- Run `46742251419` (trước sửa gate/OpenAPI): `quality`, `http-contract`, `integration-inband` đỏ (module-graph.md lỗi thời, mô tả 403 chứa `QĐ-`, bảng mã route thiếu 403, `seed-check-runtime` thiếu máy/việc trả máy của ENG6); đã sửa.
- Run `46746564128`: hủy giữa chừng để sửa tiếp (`seed-check-runtime` thêm `LAP-26-0005`, ca allowlist).
- **Run `46748774574` (commit `15c0f0866`): mọi job xanh** — `select`, `quality`, `http-contract`, `integration-inband`, `integration (1)(2)(3)`, `e2e-smoke`; `Deploy to VPS` bị bỏ qua (nhánh không phải `main`). Không còn tên đỏ nào, kể cả 7 tên đỏ sẵn của `dev`.
- Commit sau đó chỉ là tài liệu (`889f24d6a`).

## Dọn

4 container `slm-seed-sa-mf23-*` đã `docker rm -f`, `.env.seed.local` đã xóa, không tiến trình giữ cổng 3100.
