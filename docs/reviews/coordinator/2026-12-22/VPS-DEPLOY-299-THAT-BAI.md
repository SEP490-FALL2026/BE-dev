# Deploy `main` `fd7666a56` (#299) lên VPS demo thất bại — 22/12/2026 18:33

Run `51037135194`, job "Deploy to VPS over SSH". Dành cho Owner và chat điều phối sau.

- **Nguyên nhân:** migration `20261231010100_requests_drop_new_software` dừng (`P0001`, `R12 M4 precheck failed`): DB demo còn 5 Request nhánh `NEW_SOFTWARE` của seed cũ. `coordinator/2026-12-18/RUNBOOK-DEPLOY-DOT3.md` §1 đã báo trước; bước dọn DB (§3) chưa làm trước khi merge #299.
- **Trạng thái:** container vẫn chạy image cũ `7198f8f7c`. Sáu migration `20261231005500` → `20261231010000` đã áp. `20261231005800` đã xóa cột `plans.data_loss_on_removal` mà image cũ còn đọc (`plan.repo.ts`, `findUnique` kèm `include` lấy mọi cột) ⟹ màn danh mục / gói nhiều khả năng lỗi. Suy từ mã, chưa kiểm trên VPS.
- **Dump trước migration** đã có trong `backups/postgres/` (`slm-pre-migrate-20261222T113337Z-…`), script báo đọc được.
- **Cách sửa (Owner chọn tự chạy):** `docs/guides/seed.md` › "Bước 1 — Dọn DB dưới image cũ đang chạy", rồi chạy lại job deploy lỗi của run trên, rồi "Bước 3" (`seed.sh`) và "Bước 4". DROP DATABASE xóa luôn dòng migration lỗi nên không cần `prisma migrate resolve`.
- **Kiểm sau khi xong (chỉ đọc):** `RUNBOOK-DEPLOY-DOT3.md` §6 và phần bổ sung T5; migration cuối phải là `20261231010600_licensing_in_place_plan_switch`.
