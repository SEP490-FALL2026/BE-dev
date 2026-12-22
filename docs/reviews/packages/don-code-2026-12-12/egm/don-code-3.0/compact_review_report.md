# EGM gọn (Stage 7 + 9, 3 reviewer Sonnet) — Gói dọn code SPEC 3.0, phạm vi A2 + pha B — 13/12/2026

Target: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-don-code-3.0-A2-B.md`. Reviewer: `egm-design`, `egm-codebase-details`, `egm-implementation-readiness`.
Kết quả đã sửa vào SPEC/PLAN/PROMPT **3.1** (commit `577f92c3d`, nhánh `docs/coordinator-2026-12-13`).

## Blocker (đã sửa)

| # | Phát hiện | Nguồn | Sửa ở 3.1 |
| --- | --- | --- | --- |
| 1 | Hàm trigger `access_request_steps_retired_flags` đọc `NEW.no_independent_review` ⟹ sau `DROP COLUMN` mọi ghi `access_request_steps` lỗi (`20261109180100_request_one_step/migration.sql:7-15`) | design B2, codebase #1 | DDL §F.1 viết lại; VD-22 |
| 2 | Hàm `application_retirement_is_final` đọc `retirement_confirmation_id` ⟹ mọi `UPDATE applications` lỗi (`20261020240000…:65-78`) | design B1 | DDL §F.2; VD-21 |
| 3 | **Elephant thêm:** `subscription_renewals_guard` đọc `business_owner_opinion` (`20261201000100…:229+`) — reviewer bỏ sót | quét thân hàm toàn bộ migration | DDL §F.3; VD-23 |
| 4 | Pha B không chờ A2 ⟹ A2 #2 `DROP CONSTRAINT` lỗi nếu B chạy trước; xung đột Prisma | readiness B-2, codebase #7 | Owner D13-28: A1 → A2 → B |
| 5 | Điều kiện bắt đầu A2 dùng `grep` (Windows không có) + phụ thuộc tiêu đề commit | readiness B-1 | Owner ghi câu cố định trong tin nhắn giao việc |

## Major (đã sửa)

Quan hệ ngược Prisma 5 migration (SPEC §4.2, liệt kê từ quét `prisma/models`); hàm trigger mồ côi 10 hàm + 2 hàm dùng chung giữ (§4.1, quét migration);
`DROP TABLE` không `CASCADE`, thứ tự lá → gốc; enum chính xác (`TransferReviewStatus` thêm, `WorkspaceRole` giữ, #2 không xóa kiểu nào); danh sách test M6/M7/M8 (§4.3);
`spend-constraints:313-317` xóa case; `role-duties` ~195–211 xóa case; `RE_EXECUTION` setup thay `'RETURN'`; `open.integration-spec.ts:99` 15 ⟹ 14; `currentStateOf` xóa;
mốc CI 3 sau M7 và mốc CI pha B; `be-quick-check` thua SPEC §7; không `FIX-TEST`; tên tệp tiến độ; định dạng `logs.txt`; câu DROP viết sẵn ở DDL §A; thứ tự
`lock_timeout` ⟹ `P0001` ⟹ `DROP`; test pha B chỉ sửa tệp chạy DB đủ lịch sử.

## Ghi nhận, không sửa

`history_job_title_name_frozen` đọc qua `to_jsonb` ⟹ an toàn (Elephant kiểm). `request_supplements_change_check` mất không đổi hành vi (biểu thức OR với NULL).
VPS không vào được 13/12 trưa ⟹ quét `pg_proc`/`pg_trigger` trên VPS để trước merge B (SPEC §5).
