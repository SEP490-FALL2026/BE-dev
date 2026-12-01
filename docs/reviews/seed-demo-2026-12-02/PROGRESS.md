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

(Kết quả từng lượt và số đo: xem mục cuối khi hoàn tất.)
