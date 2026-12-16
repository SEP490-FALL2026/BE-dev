# Stage 8 — Intermediate Zoom Out — Đợt 2 SPEC 0.3 (13/12/2026)

Reviewer `egm-zoom-out` (Sonnet), đọc lại báo cáo Stage 5-7. Kết luận: **PASS có sửa**, không Blocker mới; giữ Blocker trigger của Stage 7, hạ Blocker Stage 6 (chép lệnh §8) xuống Nit.

## Nên làm (nhỏ, chặn lỗi thật)

1. **Blocker — migration `…5000` vượt trigger bất biến:** tắt trigger `provisioning_task_reasons_immutable` rồi bật lại trong cùng giao dịch migration + test trigger vẫn chặn sau migration. Mẫu SQL này chưa có tiền lệ trong repo ⟹ `prisma-migration-reviewer` phải duyệt.
2. **Major — giữ bộ lọc trạng thái hiện có** (`notIn COMPLETED, CLOSED_FAILED, CANCELLED`, `ghost-seat-revocation-overdue.repo.ts:15`) cho migration và nhắc; chỉ bỏ `source: 'GHOST_SEAT'`.
3. **Major — tác vụ hỗn hợp:** giữ mệnh đề `none` (lý do nghỉ việc đang đứng) có sẵn ⟹ tác vụ hỗn hợp theo nhắc của hồ sơ. Khác chữ D13-48 ("chỉ có") ở ca hỗn hợp ⟹ **điều phối xác nhận với Owner**.
4. **Major — `transfer_id` vào bộ cột bất biến của `device_return_tasks_guard`** + test.
5. **Major — VD-18 và D13-54:** `leaveInTx` gọi `audit.accountLockReminder` (nhắc Super Admin) ⟹ chọn một: job bỏ nhắc đó, hoặc hiểu D13-54 là "không thêm thông báo mới" ⟹ **hỏi Owner**; sửa VD theo.
6. **Major — đọc licensing cho §3.3, §3.4:** mở rộng `HeldSoftware` (`licensing.api.ts:127`) `{ source, dueOn }`; một câu theo lô như `listTransferIdsWithFailedRevocation` (`licensing.api.ts:291`); thêm tệp licensing vào T5.
7. **Nit (rẻ, cần):** VD-11 route; VD-5 ngày Chủ nhật; tên, lịch (mỗi giờ), thư mục job (`personnel/departure-closure/`, vì `personnel/offboarding/` 25/25); danh sách tệp đọc `offboardingCaseId` chỉ `devices/return-task/*`; định nghĩa `overdue`; một khóa trùng theo tác vụ + ngày cho cả hai mã.

## Không đáng làm (bỏ, hoặc một dòng)

- Mục mới "Phương án đã cân nhắc", "Rủi ro" (PLAN đã có bảng rủi ro; phương án phần lớn là quyết định Owner) ⟹ thêm 3-4 dòng.
- Phương án của design M9 (tài khoản đứng thay, bảng riêng, tính hạn lúc đọc) trái D13-57, D13-50, D13-1/49 ⟹ không mở lại; ghi một dòng.
- MUT cho mọi VD, VD cho mọi yêu cầu ⟹ chỉ thêm MUT cho VD-13, VD-19, VD-33.
- Bảng chú giải mọi mã QĐ/D13/BL/SD ⟹ một dòng trỏ DECISIONS.md.
- Chép lệnh §8 của Đợt 1 vào SPEC ⟹ tạo nguồn thứ hai; hạ Nit.
- Cửa sổ lịch, thứ tự khóa dài, cột `left_by_system`, đổi tên service ⟹ Nit; thứ tự khóa một câu (theo `registry.repo`).
- Lỗ hổng deploy cuốn chiếu ⟹ không xây gì; câu kiểm sau deploy là đủ.

## Thiết kế đơn giản hơn

1. Migration `…5000`: tắt trigger ⟹ T2–T6 + `non_working_dates` + luật 5 ngày ⟹ `min` sang tác vụ ⟹ bật trigger. **Bỏ khối `P0001`**, thay bằng kiểm trước deploy (VPS không có dòng tham số). Bản sao luật đếm trong SQL là có chủ đích (một lần).
2. Job tự nghỉ việc: đặt cạnh `DepartureClosureService.sweep` (đã có mẫu `CLOSED_BY_SYSTEM`, thứ tự khóa, idempotent); mapper `leftOf` nhận null là chỗ đọc duy nhất phải sửa.
3. Việc thu máy điều chuyển rồi nghỉ việc: việc do điều chuyển mở **thuộc điều chuyển**; nghỉ việc sau không mở việc thứ hai (hành vi có sẵn); `moveDue`/`cancelOfCase` không chạm. Một VD + báo Owner là màn bàn giao nghỉ việc không liệt kê máy đó ⟹ **Owner quyết** có chấp nhận.
4. Bộ nhắc: một thay đổi, không nhánh theo nguồn.
5. SLA: hạn đơn vị = `due_on` đã lưu của tác vụ; không tách đơn vị theo lý do.

## Các reviewer trước bỏ sót

- **Major — phạm vi lỗi trong `TransferSettlementService.record`:** mở việc thu máy lỗi ⟹ cả giao dịch hiệu lực điều chuyển hoàn tác. Chọn: để lỗi lan (việc thu máy là một phần của hiệu lực, D13-5), hay "lỗi thu máy không chặn điều chuyển" ⟹ **hỏi Owner**.
- **Nit:** ghi số nhắc dự kiến sau backfill vào PROGRESS (VPS 13/12: 7 lý do).
- **Nit:** nhánh "người gọi truyền hạn" chưa có nơi gọi ⟹ một unit test.
- **Nit:** sau khi sửa 1-6 và các Nit, tài liệu đủ để giao.
