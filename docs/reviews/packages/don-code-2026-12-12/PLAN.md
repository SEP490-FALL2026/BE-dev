# PLAN 3.1 — Dọn code thừa: A1 · A2 · pha B

> Theo [SPEC 3.1](SPEC.md). Ba PR, ba prompt: `A1` (đã dọn, còn trong lịch sử Git) · `A2` (đã dọn, còn trong lịch sử Git) · `pha B` (đã dọn, còn trong lịch sử Git). Mỗi PR một nhánh từ
> `origin/dev`, một phiên Neon, làm **tuần tự**. Vòng mỗi task: viết/sửa test của `VD-n` (nếu có) ⟹ xóa ⟹ đọc diff ⟹ lệnh SPEC §7 ⟹ commit (thân commit
> liệt kê thứ đã xóa và tên test đã xóa) ⟹ một dòng `PROGRESS.md`. Xử lý lỗi theo SPEC §8.

## A1 — `chore/don-code-a1` (không migration)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| R1 | X-3 | 1 câu `AI.NO_ASSIGNED_STEPS` | VD-9 | `test:gates` xanh |
| R2 | X-2 | 4 hành động audit | VD-7 | gate `audit-action-catalog` xanh; 2 audit mật khẩu còn |
| R3 | X-1 | 17 loại thông báo + điểm chạm | VD-8 | spec thông báo xanh; `openapi.json` sinh lại |
| R4 | X-4, X-5 | Route duyệt điều chỉnh + thu hẹp `AdjustmentKind` + mã mồ côi | VD-1 → VD-3 | typecheck + `test:gates` xanh; `openapi.json` sinh lại |
| R5 | X-6 | Nợ 7 ngày | VD-4, VD-5 | typecheck; `openapi.json` sinh lại |
| R6 | X-7 | `loginEmail` | VD-6 | typecheck; `openapi.json` sinh lại |
| R7 | X-10, X-11, X-13 | 3 + 1 lớp lỗi, 2 tệp mồ côi | VD-10 | typecheck; `money-errors.spec.ts` xanh |
| R8 | X-14 | 4 tham số (định nghĩa) | VD-14 | spec tham số xanh; `openapi.json` sinh lại |
| R9 | X-9 | 35 `DEAD` + 6 `TEST-ONLY` nhóm Xóa (SPEC §3.1, §3.2) | VD-10 | typecheck; 22 hàm nhóm Giữ còn nguyên |
| — | **Mốc CI 1** | push, `ci.yml` | — | CI xanh hoặc xử lý theo SPEC §8 |
| R10 | §5 | `@ignore` 30 cột + trường quan hệ hai phía; gỡ đọc/ghi `retirementConfirmationId` | VD-15 | `prisma:validate` + `prisma:generate` + typecheck xanh |
| R11 | §7 | `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=<SHA>`, `PROGRESS.md` | — | CI + nightly xanh trên SHA cuối |

## A2 — `chore/don-code-a2` (8 migration; bắt đầu khi A1 đã merge `dev`)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| M1 | §4 #1 | `20261231001000_budgets_drop_proposal_lines` + bỏ model/enum Prisma | VD-11 | `prisma:validate` + generate + typecheck |
| M2 | §4 #2 | `20261231001100_catalog_drop_business_owner` (gỡ FK `applications_retirement_confirmation_id_fkey` trước) | VD-11 | như trên |
| M3 | §4 #3 | `20261231001200_licensing_drop_handover_duties` | VD-11 | như trên |
| M4 | §4 #4 | `20261231001300_personnel_drop_transfer_reviews` | VD-12 | như trên; test VD-12 viết xong |
| M5 | §4 #5 | `20261231001400_requests_drop_finance_review` | VD-11 | như trên |
| M6 | §4.3 | Sửa test theo danh sách SPEC §4.3 (M6) + chữ cũ trong `src` | — | tệp trong danh sách xử lý xong; tệp "giữ nguyên" không đổi |
| — | **Mốc CI 2** | push, `ci.yml` | — | CI xanh hoặc SPEC §8 |
| M7 | §4 #6 | `20261231001500_requests_drop_retired_enum_values` (DDL-APPENDIX §A, §B) + xóa `currentStateOf` (SPEC §4 #6) + test SPEC §4.3 (M7) | VD-13, VD-17 | generate + typecheck; test viết xong |
| — | **Mốc CI 3** | push, `ci.yml` (lần đầu chạy M7: VD-13, VD-17) | — | CI xanh hoặc SPEC §8 |
| M8 | §4 #7 | `20261231001600_personnel_drop_retired_role_flags` (DDL §C); test theo SPEC §4.3 (M8) | VD-11 | như trên |
| M9 | §4 #8 | `20261231001700_licensing_drop_re_execution` (DDL §D) + TS `REVOCATION_SOURCES` | VD-18 | như trên |
| M10 | §7 | `openapi:export`, push, `ci.yml` + nightly, `PROGRESS.md` | — | CI + nightly xanh |

## Pha B — `chore/don-code-drop-columns` (bắt đầu khi Owner báo A1 đã deploy VPS **và** A2 đã merge `dev`)

| Task | SPEC | Việc | VD | Xong khi |
| --- | --- | --- | --- | --- |
| B1 | §5 | `20261231002000_drop_dead_columns`: kiểm từng bảng ⟹ viết lại 3 hàm (DDL §F) ⟹ `DROP COLUMN` ⟹ tạo lại CHECK (DDL §E) ⟹ `DROP TYPE "PaymentFrequency"`; bỏ field + quan hệ ngược Prisma | VD-16, VD-19 → VD-23 | validate + generate + typecheck |
| B2 | §5 | Sửa test theo SPEC §5 "Test pha B" | — | tệp trong danh sách xử lý xong |
| — | **Mốc CI** | push, `ci.yml` | — | CI xanh hoặc SPEC §8 |
| B3 | — | Mục ngắn trong `docs/guides/containers.md`: điều kiện deploy (bản chạy ≥ A1), không đường quay về, tự từ chối `P0001` | — | `rules:check` xanh |
| B4 | §7 | push, `ci.yml` + nightly, `PROGRESS-PHA-B.md` | — | CI + nightly xanh |
