# Báo cáo tiến độ dọn code — Pha B (`chore/don-code-drop-columns`)

- **Nhánh:** `chore/don-code-drop-columns` (xếp chồng trên `fix/ci-do-seed-fx` theo D13-79)
- **Điều kiện bắt đầu (D13-79):** A2 đã merge `dev` (`5c90c6333`) và Phần 1 (`fix/ci-do-seed-fx`) đã có CI xanh (`49106003449`). Lưu ý: A1 **chưa** deploy VPS — điều kiện để **merge** Pha B do điều phối giữ.
- **Migration Pha B:** `prisma/migrations/20261231002000_drop_dead_columns/migration.sql` (**không** thêm vào `scripts/verify/merged-migrations.txt`).
- **SHA code được CI + nightly kiểm chứng vòng `ci-do-1.0` (40 ký tự):** `abfd30f6f781002fd53c4763a905e06eaf6373be`
- **Backend CI `ci-do-1.0` (8/8 xanh):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49121613107
- **Backend nightly `ci-do-1.0` (5/6 xanh; `flows` đỏ do R-2 từ Phần 1):** https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49121617107
- **Backend CI & nightly `ci-do-1.1` (sau rebase U1–U2 và U3):** _(đang chạy sau khi push)_

## Tiến độ từng task (B1 → B4, U3 → U4)

| Task | Commit | Nội dung thực hiện | Lệnh kiểm / kết quả |
| --- | --- | --- | --- |
| B1 | `f18f3c2a4` _(rebased `c9b420f85`)_ | Tạo migration `20261231002000_drop_dead_columns/migration.sql` (`SET LOCAL lock_timeout = '5s'`, 30 khối `P0001`, 3 hàm trigger viết lại theo DDL-APPENDIX §F, `DROP COLUMN` 30 cột trên 12 bảng, 4 CHECK theo DDL-APPENDIX §E, `DROP TYPE "PaymentFrequency"`; giữ `organization_change_announcements.announced_at`). Xóa 30 cột `@ignore`, 3 quan hệ ngược (`BudgetCyclePublisher`, `ApplicationLegacyBusinessOwner`, `AssessmentProposedOwner`) và `enum PaymentFrequency` khỏi `prisma/models/*`. Thêm test integration `test/integration/installation/drop-dead-columns-migration.integration-spec.ts` (VD-16a, VD-16b, VD-19..VD-23). | `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm typecheck`, `eslint`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19/19, 375/375) PASS; `prisma-migration-reviewer`: PASS. |
| B2 | `b84b29d8e` _(rebased `87b76df8b`)_ | Cập nhật 28 file test toàn lịch sử tham chiếu 30 cột đã xóa (bỏ cột chết khỏi setup SQL, xóa các case chỉ khóa cột/CHECK đã xóa — liệt kê đầy đủ trong thân commit; giữ nguyên kỳ vọng mọi hành vi còn chạy và giữ các bài upgrade trước Pha B). | `pnpm typecheck`, `eslint` (28 file, 0 lỗi), `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (19/19, 375/375) PASS. |
| B3 | `080155326` _(rebased `6e4010479`)_ | Bổ sung mục `## Releasing the drop of the 30 dead columns (Phase B)` vào `docs/guides/containers.md` nêu điều kiện deploy (image đang chạy ≥ A1, A2 đã merge `dev`), không có `down` (`DB-05`), đường lùi về image A1, và cơ chế tự từ chối `P0001` cho từng cột trước mọi DDL. | `pnpm rules:check` PASS (567 files, 4248 links, 0 errors). |
| B4 (vòng 1–3) | `a090a0e21`, `ca0a6444d`, `abfd30f6f` _(rebased `ec4b16680`, `f143ad8a5`, `561991fb2`)_ | Sửa các bài upgrade test cũ để dọn dữ liệu cột chết trước khi vượt qua `20261231002000_drop_dead_columns` (hoặc dừng trước Pha B khi bài test cố tình giữ dữ liệu cũ), và sửa fixture `drop-dead-columns-migration.integration-spec.ts` (`functional_groups`, `subscriptions` `DRAFT` trên `SAAS`/`K2`, enum `RenewalNoticeBasis`/`RenewalExecutionPoint`). | CI `49121613107` **8/8 xanh** (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1/2/3)`). Nightly `49121617107` **5/6 xanh** (`integration (1/2/3)`, `integration-inband`, `mutation` xanh; `flows` đỏ 1/12 suite `purchase-invoice.flow-spec.ts:144` `Expected 201, Received 422` do nguyên nhân thật R-2 từ Phần 1: bản sửa seed T2 tạo đúng `W9-INV-JIRA-202610` làm trùng kỳ với giả định `today − 2` tháng còn trống). |
| U3 (R-1 / D13-82, R-4) | _(commit `ci-do-1.1`)_ | Rebase `chore/don-code-drop-columns` lên `fix/ci-do-seed-fx` (nhận U1, U2). Khôi phục nguyên văn từ `b84b29d8e^` trong `test/integration/requests/access-request-constraints.integration-spec.ts`: (a) test `QĐ-109: refuses a payment schedule or a day the money goes out on a new row, and on a change that sets one` (hai cột `payment_schedule`, `expected_spend_on` và trigger `access_requests_retired_pricing_columns` vẫn còn sau Pha B); (b) nhánh ép kiểu `column === 'policy' \|\| column === 'payment_schedule'` ⟹ `::jsonb`. Không khôi phục test `request_supplements.before_expected_spend_on`. Bỏ `same_person_as_spend = false` thừa ở `test/integration/requests/one-step-routing-migration.integration-spec.ts` (giữ `no_independent_review = false`). | `eslint`, `pnpm typecheck`, `pnpm rules:check`, `pnpm test:gates` |
| U4 (PROGRESS, R-5) | _(commit `ci-do-1.1`)_ | Sửa nguyên nhân đỏ `flows` trong `PROGRESS-PHA-B.md` theo R-2 và cập nhật kết quả vòng `ci-do-1.1`. | `pnpm rules:check` |

## Bảng mục bỏ (`D-n`)

| D-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| *(không có)* | — | — | Không có mục bỏ nào phát sinh trong Pha B. (`flows` đỏ ở vòng `ci-do-1.0` do R-2 từ Phần 1 — giả định `today − 2` trùng kỳ `W9-INV-JIRA-202610` của bản sửa seed T2 — đã xử lý bằng U2 trên `fix/ci-do-seed-fx` và rebase vào nhánh này.) | — |
