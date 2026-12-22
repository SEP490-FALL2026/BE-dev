# Runbook deploy release sau Đợt 3 (+ Đợt 1c, 2, AI-fix Gói 1; + 3b nếu đã merge) lên VPS demo — Owner chạy

> Soạn 18/12/2026 (chat điều phối 13). Chỉ Owner chạy; mọi lệnh ghi trên VPS do Owner bấm. Không ghi IP / tên khóa SSH vào đây.
> Quy trình nền: BE `docs/guides/seed.md` (mục "VPS demo đã có release mới", "Dựng lại VPS một lần trước release QĐ-95" Bước 1–4, "Phục hồi khi có dump").

## 1. Vì sao phải dọn DB trước khi deploy

`main` hiện `7198f8f7c`. Release mới mang 9 migration (`20261231005500` → `20261231010300`; thêm `…010400`, `…010500` nếu 3b đã merge). Hai migration **sẽ dừng deploy trên DB demo đang có dữ liệu seed cũ**:

- `20261231010100_requests_drop_new_software` (A-req R12): precheck `RAISE EXCEPTION 'R12 M4 precheck failed …'` nếu còn bất kỳ đề xuất / thẩm định / Request nhánh `NEW_SOFTWARE` (seed v5 cũ có).
- `20261231005900_catalog_plan_tier` (A-cat): `CHECK plans_tier_k2` — gói `K2` cũ chưa có `tier` vi phạm.

Deploy tự chạy `migrate deploy` (`scripts/ops/deploy-release.sh`): gặp lỗi thì release cũ giữ nguyên, nhưng deploy đỏ. ⟹ Thứ tự bắt buộc như QĐ-95: **dọn DB bằng image đang chạy → deploy release mới → seed bằng `seed.sh` của release mới**.

## 2. Trước khi bắt đầu (máy Owner)

1. Điều phối báo: `dev` đúng SHA cần release, CI + nightly `dev` xanh trên SHA đó, sổ `scripts/verify/merged-migrations.txt` có đủ migration.
2. PR `dev` ⟹ `main` (merge commit hoặc squash theo thói quen), chờ CI `main` xanh. **Chưa** để workflow deploy chạy nếu muốn dọn DB trước: dùng `workflow_dispatch` ở chế độ `publish-only` hoặc tạm giữ (nếu workflow tự deploy sau CI `main`, làm bước 3 **trước** khi merge `main`).
3. Ghi lại: SHA release, giờ bắt đầu, có lấy dump hay không.

## 3. Dọn DB dưới image đang chạy (VPS)

Làm đúng `docs/guides/seed.md` › "Bước 1 — Dọn DB dưới image cũ đang chạy": giữ khóa `releases/.deploy.lock`, **lấy dump** (khuyến nghị — dữ liệu demo hiện có thể cần đối chiếu), `stop api worker`, DROP/CREATE database, `db-admin` provision, `migrate deploy` (image cũ), reconcile, `up -d api worker`, kiểm ready `200` và `select count(*) from organizations` = `0`, rồi nhả khóa.

## 4. Deploy release mới

Chạy workflow deploy (tự động sau CI `main` hoặc `workflow_dispatch` chế độ `deploy`). Kiểm log: preflight qua; `All migrations have been successfully applied`, migration cuối = `20261231010300_budgets_review_explanation_files` (hoặc `…010500_licensing_role_right_flag` nếu có 3b); `ops:db-roles reconcile: DONE`, `findings: none`; release success (API ready 2xx, worker cùng image). Gặp khóa ⟹ exit 2: nhả khóa bước 3 rồi chạy lại.

## 5. Seed bằng release mới

Từ checkout **đúng SHA release**: `scp scripts/ops/seed.sh .env.seed.example <VPS>:/opt/slm/backend/`. Trên VPS theo `seed.md` › "Bước 3": `.env.seed` quyền 600, điền operator reference + hai mật khẩu (+ `SEED_SUPER_ADMIN_EMAIL` tùy chọn); DB `EMPTY` nên không hỏi reset. Exit `0` là xong; `2` không còn gì ghi; `3` bị từ chối (đọc `refused:`); `4` xung đột dataset; `1` lỗi. Lần đầu lâu thêm tới ~9 phút (bước `ghost.decisions` chờ job hàng chờ).

## 6. Kiểm sau seed

- `seed.md` › "Bước 4": đăng nhập Super Admin, vài tài khoản demo (mỗi tài khoản một vai); chạy lại `--continue` ⟹ exit `2`.
- Điểm riêng của release này (điều phối kiểm chỉ đọc sau khi Owner báo xong, `PGOPTIONS='-c default_transaction_read_only=on'`):
  - không còn bảng `access_request_proposals`, `access_request_assessments`; `department_software_proposals.kind` có `NEW_APPLICATION`;
  - mọi gói `K2` có `tier`;
  - `budget_review_lines` có cột `explanation_needs_form_attachment_id`;
  - AI: `AI_PROVIDER_MODE` của từng tính năng như trước release (app AI chính **chưa** deploy route mới tới khi Gói 2 đạt cổng, `D17-E`; `CEILING_AI_TRUSTED = OFF`).
- Gửi điều phối: output deploy (bỏ secret), `seed-reports/<UTC>-apply.txt` dòng đầu + dòng cuối.

## 7. Khi lỗi

- Lỗi ở bước 3 sau DROP: giữ dịch vụ dừng, giữ dump, làm theo `seed.md` › "Phục hồi khi có dump"; không migrate deploy lên DB rỗng trước khi restore.
- Deploy đỏ ở migrate: release cũ vẫn chạy; gửi log cho điều phối, **không** sửa tay schema.
- Seed exit khác 0/2: giữ nguyên, gửi báo cáo; không reset lần nữa trước khi xem nguyên nhân.

## Bổ sung 20/12 — Đợt 3b T5 (`D19-12`)

- Deploy bản có T5 **trước 01/01/2027**. Job chốt seat-tháng chạy bằng mã cũ sau mốc này sẽ ghi ghế quyền theo vai vào phòng, rồi mã mới cộng thêm vào dòng kho: tính hai lần.
- Kiểm sau deploy (chỉ đọc), kết quả phải là 0: `SELECT count(*) FROM seat_month_charges c JOIN license_assignments a ON a.id = c.assignment_id WHERE a.role_right;`
- Khác 0 ⟹ dừng, báo điều phối để chốt lại các tháng đó.
