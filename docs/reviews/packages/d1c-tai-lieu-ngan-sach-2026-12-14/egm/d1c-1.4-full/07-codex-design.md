# Codex (high) — design — D1c 1.4 — 15/12/2026

Kết luận: chưa sẵn sàng giao.

## Blocker
1. N1 đổi enum Prisma, kiểu TS attachment (`budget-attachment.types.ts:1–9`, `repo.ts:296–300`, `dto.ts:22–25,49–52`, `mapper.ts:15–23,59–64`) không đổi ⟹ typecheck vỡ. (trùng Codex-IR #1)
2. N2 test khóa kho cần helper BM-12 của Bảo (trùng Codex-IR #3, comprehension #1).
3. Tái dùng nhóm `form` vướng `group-is-private` (`.dependency-cruiser.cjs:94–125`): `adjustment-request` → `proposal/form`, `cycle` → `version/form`; lối dự phòng §10.1 chỉ nói đọc byte.
4. Pha 2: enum `AiInvocation.feature` thiếu `CEILING_DOCUMENT_READING` (Prisma + migration `20261215000000_w5a_ai_feature_enum_values`), `ai-service.types.ts:30–43` + `ai-service-simulated-client.service.ts:22–43` (lớp abstract + simulated), route nối qua `ai-assist-http.module.ts:8–17` — không có trong danh sách tệp.

## Major
5. Tên migration phút 70/71 (và B 62/63) sai DB-15; gate chỉ kiểm regex.
6. Migration thay CHECK/trigger chưa chốt transaction/thứ tự khóa DDL (giả thuyết); C-26 chỉ thử `ADJUSTMENT_REQUEST`.
7. Kết quả PDF ghi lại sau khi tệp bị gỡ/thay (không có kiểm lại dưới khóa như C-53); ghi đè JSON mất phần `xlsx`.
8. `DOCUMENT_UNREADABLE` của AI-module còn nghĩa là hết slot/timeout (`pdf_isolated.py:25–40,73–83,96–112`, `pdf_worker.py:26–49`) ⟹ C-33 lưu cảnh báo vì lỗi tạm. Cần tách 422 thật vs 503 tạm.
9. Mẫu chung BM-12 có thể vượt giới hạn reader (1 MiB nén / 5 MiB giải nén, `workbook.ts:5–15`) khi nhiều phòng ⟹ reader từ chối tệp hệ thống sinh.
10. `VersionFormLine` thiếu `requestedMinor` (trùng Codex-IR #12).
11. **Khóa kho hai mã lỗi cạnh tranh:** `allDepartmentsApproved` (`version.repo.ts:145–160`) tính cả `APPROVED_AWAITING_ISSUE` ⟹ khi mọi phòng đã duyệt và một phòng chờ ký, `cycle.policy.ts:200–209` trả `BUDGET_CYCLE.LOCKED` trước `RESERVE_LOCKED_BY_REVIEW` (D15-7). C-46 dùng phòng `DRAFT` nên bỏ qua.
12. Đồng thời: C-51/C-50/C-54 tuần tự; thiếu ca 2 connection (2 upload cùng đuôi hoàn tất; gửi BM-12 chung vs gỡ tệp; khai tệp vs xóa kỳ nháp).
13. Tệp chung thiếu `version.repo`, `budget-attachment-declaration.service`, `budget-attachment-uploads.controller`; `budget-pool-transfer` VD-12 gọi submission trực tiếp; C-57 ở P1-5; MUT-16 thiếu task; MUT-15/C-42 lệch mốc.
14. `ceilingDocument` trên `CycleResponseDto` dùng chung create/get/update/open (`cycle.dto.ts:37,73,254,309–315`) ⟹ cần schema GET riêng + `packageSchema`.

## Nit
15. Nhãn PLAN 1.4/1.5; "trước P1-6" ⟹ P1-6b; P2 BE nhánh phải tách sau SHA merge làn Bảo.

Không lỗi: `ai-assist → budgets` đúng tầng; `20261103140100` bản mới nhất; khóa kỳ trước tệp BM-13 khớp.
