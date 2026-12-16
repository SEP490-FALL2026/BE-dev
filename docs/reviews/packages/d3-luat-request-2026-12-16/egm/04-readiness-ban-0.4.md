# Readiness review bản 0.4 — Codex gpt-6.2-sol high — 16/12/2026

Tóm tắt: 24 phát hiện của bản 0.3 có 18 đã xử lý, 5 mới xử lý một phần (Blocker 3, 6, 8, 10, 11), 1 không xác minh được (Major 12: báo cáo 0.3 chỉ có 11 mục Major).

**Blocker mới:**

1. **R3:** thử lại trong cùng giao dịch mà vẫn giữ khóa plan cũ ⟹ có thể deadlock khi tập plan nở thêm một id nhỏ hơn. Sửa: rollback cả giao dịch (hoặc về savepoint) rồi mới thử lại; thay khóa plan cũ ở `plan.service.ts:214-216` và `subscription-line.service.ts:239-249` bằng lượt khóa đã sắp theo id.
2. **R12:** CD dừng trước bước migrate khi DB trống mà host vẫn còn trạng thái release cũ (`deploy-release.sh:295-319`). Sửa: đưa quy trình "Fresh installation over an old release state" (`docs/guides/containers.md:406-413`) vào runbook.
3. **R8 K4:** thứ tự ghi không chạy được. Hàm `license-key.repo.ts:325-335` chỉ khóa một id đã biết, còn `assign` ghi FK `assignment_id` nên phải chạy sau khi đã insert Assignment. Ngoài ra phải áp điều kiện sức chứa F11 (`shared-pool.service.ts:296-315`) để không lấy khóa đã dành cho Request.
4. **R8 VD-42b:** sau khi carry, predecessor đã có `validUntil`, nên `openRevocation` từ chối (`isOpenAssignment`). Hủy successor không mở lại predecessor. Đọc vai trong lúc carry còn gây ngược thứ tự khóa với giao dịch đổi vai.
5. **R9:** `VersionRepo.latestOf` có thể lộ phiên bản Finance chưa được duyệt, trái `QĐ-122h`.

**Major:**

1. **R9:** chưa đổi đơn vị phân trang sang cặp năm–Cost Center; chưa chốt trường hợp phòng chưa có Cost Center.
2. **R10:** giữ cùng id BM-10 khi giải trình lại thì không đi qua được `uploadedFormOf`, hàm này chỉ nhận tệp `UPLOADED`.
3. **R8:** VD-38 sẽ trả `ALREADY_HELD` chứ không phải `NO_FREE_SEAT`; MUT-17 trỏ sai VD.
