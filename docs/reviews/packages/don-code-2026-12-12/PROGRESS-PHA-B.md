# Báo cáo tiến độ dọn code — Pha B (`chore/don-code-drop-columns`)

- **Nhánh:** `chore/don-code-drop-columns` (xếp chồng trên `fix/ci-do-seed-fx` theo D13-79)
- **Điều kiện bắt đầu (D13-79):** A2 đã merge `dev` (`5c90c6333`) và Phần 1 (`fix/ci-do-seed-fx`) đã có CI xanh (`49106003449`). Lưu ý: A1 **chưa** deploy VPS — điều kiện để **merge** Pha B do điều phối giữ.
- **Migration Pha B:** `prisma/migrations/20261231002000_drop_dead_columns/migration.sql` (**không** thêm vào `scripts/verify/merged-migrations.txt`).
- **SHA code được CI + nightly kiểm chứng (40 ký tự):** `abfd30f6f781002fd53c4763a905e06eaf6373be`
- **Backend CI (8/8 xanh):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49121613107
- **Backend nightly (5/6 xanh; `flows` đỏ sẵn từ `dev`):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49121617107

## Tiến độ từng task (B1 → B4)

| Task | Commit | Nội dung thực hiện | Lệnh kiểm / kết quả |
| --- | --- | --- | --- |
| B1 | `f18f3c2a4` | Tạo migration `20261231002000_drop_dead_columns/migration.sql` (`SET LOCAL lock_timeout = '5s'`, 30 khối `P0001`, 3 hàm trigger viết lại theo DDL-APPENDIX §F, `DROP COLUMN` 30 cột trên 12 bảng, 4 CHECK theo DDL-APPENDIX §E, `DROP TYPE "PaymentFrequency"`; giữ `organization_change_announcements.announced_at`). Xóa 30 cột `@ignore`, 3 quan hệ ngược (`BudgetCyclePublisher`, `ApplicationLegacyBusinessOwner`, `AssessmentProposedOwner`) và `enum PaymentFrequency` khỏi `prisma/models/*`. Thêm test integration `test/integration/installation/drop-dead-columns-migration.integration-spec.ts` (VD-16a, VD-16b, VD-19..VD-23). | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `eslint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19/19, 375/375) PASS; `prisma-migration-reviewer`: PASS. |
| B2 | `b84b29d8e` | Cập nhật 28 file test toàn lịch sử tham chiếu 30 cột đã xóa (bỏ cột chết khỏi setup SQL, xóa các case chỉ khóa cột/CHECK đã xóa — liệt kê đầy đủ trong thân commit; giữ nguyên kỳ vọng mọi hành vi còn chạy và giữ các bài upgrade trước Pha B). | `pnpm typecheck`, `eslint` (28 file, 0 lỗi), `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19/19, 375/375) PASS. |
| B3 | `080155326` | Bổ sung mục `## Releasing the drop of the 30 dead columns (Phase B)` vào `docs/guides/containers.md` nêu điều kiện deploy (image đang chạy ≥ A1, A2 đã merge `dev`), không có `down` (`DB-05`), đường lùi về image A1, và cơ chế tự từ chối `P0001` cho từng cột trước mọi DDL. | `pnpm rules:check` PASS (567 files, 4248 links, 0 errors). |
| B4 (vòng 1–3) | `a090a0e21`, `ca0a6444d`, `abfd30f6f` | Sửa các bài upgrade test cũ để dọn dữ liệu cột chết trước khi vượt qua `20261231002000_drop_dead_columns` (hoặc dừng trước Pha B khi bài test cố tình giữ dữ liệu cũ), và sửa fixture `drop-dead-columns-migration.integration-spec.ts` (`functional_groups`, `subscriptions` `DRAFT` trên `SAAS`/`K2`, enum `RenewalNoticeBasis`/`RenewalExecutionPoint`). | CI `49121613107` **8/8 xanh** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)`). Nightly `49121617107` **5/6 xanh** (`integration (1/2/3)`, `integration-inband`, `mutation` xanh; `flows` đỏ 1/12 suite `purchase-invoice.flow-spec.ts` `Expected 201, Received 422` giống Phần 1 / `dev`). |

## Bảng mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| *(không có)* | — | — | Không có mục bỏ nào phát sinh trong Pha B. (`flows` đỏ `test/flows/purchase-invoice.flow-spec.ts` trên nightly đã có từ trước ở nhánh nền `fix/ci-do-seed-fx` / `dev`, không liên quan Pha B.) | — |
