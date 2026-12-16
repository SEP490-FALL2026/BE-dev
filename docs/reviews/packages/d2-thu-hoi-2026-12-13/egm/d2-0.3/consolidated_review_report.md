# EGM đầy đủ (Stage 5 → 9, chạy liền) — Đợt 2 SPEC/PLAN/PROMPT 0.3 — 13/12/2026

Target: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d2-0.3.md` (bản ghép của `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d2-thu-hoi-2026-12-13/`).
10 reviewer Sonnet, Goldfish riêng, model `sonnet`, gọi trực tiếp (không synthesizer). Báo cáo từng stage cùng thư mục:
`zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`, `intermediate_zoom_out_report.md`, `implementation_readiness_report.md`.

**Kết luận: NO-GO cho tới khi sửa.** 1 Blocker (được 3 reviewer xác nhận độc lập, điều phối đọc lại migration — đúng). Phần còn lại là thiếu hợp đồng
và danh sách tệp ở T3–T8, cộng 4 chỗ cần Owner chọn. Không reviewer nào thấy quyết định Owner trái code ngoài các điểm ở mục "Cần Owner".

## 🔴 Blocker

| # | Việc | Căn cứ | Nguồn |
| --- | --- | --- | --- |
| C-B1 | Migration `20261231005000` sửa `provisioning_task_reasons.due_on` ⟹ trigger `provisioning_task_reasons_immutable` chặn (`55000`). Phải tắt trigger rồi bật lại trong cùng giao dịch (tiền lệ `20261023100000_service_account_owner_on_recorded_day/migration.sql:78`) + test trigger vẫn chặn sau migration. Chỉ sửa `provisioning_tasks.due_on` không đủ: `markTiming(effectiveTiming(standing))` tính lại từ lý do. | `20261109200200_licensing_revocation_timing/migration.sql:32-46`; `revocation-recorder.service.ts:83-85`. SPEC §3.1 "Tác vụ đã mở trước bản này". | Stage 7 design B1, Stage 8 #1, Stage 9 codebase B1 |

## 🟡 Major

| # | Việc | Căn cứ (SPEC) | Nguồn |
| --- | --- | --- | --- |
| C-M1 | Bộ lọc trạng thái: giữ `NOT IN (COMPLETED, CLOSED_FAILED, CANCELLED)` cho migration và nhắc (SPEC ghi `QUEUED`, `IN_PROGRESS` ⟹ hồi quy `RETRY_SCHEDULED`, `FAILED`) | §3.1 bước 2, §3.2; `ghost-seat-revocation-overdue.repo.ts:15` | S5 zoom M4, S7 design M1, S8 #2, S9 codebase M9 |
| C-M2 | Khối `P0001` khi có dòng tham số ⟹ đọc giá trị tham số (mặc định 5, đúng D13-1) thay vì chặn deploy | §3.1 bước 1 | S5 catalyst #2, S6 #3, S7 design M2, S8 |
| C-M3 | `device_return_tasks_guard` thêm `transfer_id` vào bộ cột bất biến + test; đặt tên CHECK, chỉ mục | §3.7 "Gắn với điều chuyển" | S5 catalyst #1, S7 design M3, S8 #4, S9 codebase M3 |
| C-M4 | VD-18 "tài khoản khóa" sai — job không khóa tài khoản; audit thực tế 2 (`LEFT` + nhắc khóa) | §3.6, VD-18 | S5 zoom M3, S7 structural M3, design M8, S9 codebase M13 |
| C-M5 | Đọc licensing cho §3.3/§3.4: mở rộng `HeldSoftware` `{ source, dueOn }` (không lộ sang màn kích hoạt máy); một câu đọc theo lô hạn `TRANSFER` theo id điều chuyển; thêm tệp licensing vào T5 | §3.3, §3.4 | S5 zoom M1, S9 readiness 6-7, codebase M11 |
| C-M6 | Danh sách tệp đọc `offboardingCaseId` chỉ `devices/return-task/*` (bỏ 3 tệp personnel) | §3.7 | S5 zoom M2, S9 codebase M5 |
| C-M7 | PLAN: bảng Tạo/Sửa/Xóa thay cột "đọc trước"; thêm `prisma/models/devices.prisma`, `personnel.prisma`, `prisma:generate`, `arch:routes`, `arch:graph`, registry route mới, catalog audit, đăng ký mã thông báo, README module | PLAN T1–T9 | S9 readiness 1,9,10, codebase M1,M2,M8,M9, N6 |
| C-M8 | T1: `RevocationService` inject tham số + lịch (`OperatingParametersApi`, `OrganizationReadApi.businessToday`), cửa sổ lịch 120 ngày hằng số trong licensing, sửa spec dựng theo vị trí; hạn tự tính áp sau `assertTiming`; người gọi truyền `notBefore` muộn hơn hạn tự tính ⟹ hạn = `notBefore` | §3.1 | S9 readiness 5, codebase M12; S7 design N3 |
| C-M9 | T3: chữ/tham số mã mới, mục catalog audit, audit chỉ khi tạo được thông báo; một khóa trùng `REVOCATION_OVERDUE:<taskId>:<ngày>` cho cả hai mã; chọn mã theo lý do có hạn sớm nhất đang quá hạn; quá hạn theo `task.due_on` | §3.2, VD-7, VD-29 | S5 catalyst #3, S7 style M2, design M7, S9 readiness 1-2, codebase M9 |
| C-M10 | T4 SLA: `rows` là tổng hợp ⟹ bỏ `revocationSource`; định nghĩa đơn vị `TASK` (mốc bắt đầu, đúng hạn); hạn đơn vị `TRANSFER` = `due_on` sớm nhất; tệp `personnel/dashboard-facts/*`, `licensing-dashboard.*` | §3.2, §2.2, VD-12, VD-31 | S7 design M6, S9 readiness 3-4, codebase M10 |
| C-M11 | T6 route ứng viên: liệt kê thành viên (`getDepartmentMemberIds`), đọc sự kiện không khóa, `required` từ cùng hàm của đường lưu, schema + phản hồi + mã lỗi, thư mục năng lực | §3.5 | S5 zoom N3, S9 readiness 8, codebase M8 |
| C-M12 | T7 job: đặt cạnh `DepartureClosureService.sweep` ở `personnel/departure-closure/`, chạy theo bộ quét mỗi giờ; kiểu tác nhân hệ thống; `repo.markLeft` `appUserId` nullable; đọc lại + kiểm trong khóa; danh sách tệp | §3.6 | S7 design N2, S9 readiness 9, codebase M6, M7, M13 |
| C-M13 | T8: lọc máy `PC` qua `managed_devices.device_type`; kiểu input mới; `correlationId` = id điều chuyển; thứ tự khóa (người ⟹ máy ⟹ đăng ký ⟹ việc) | §3.7 | S7 design M4, S9 codebase M4 |
| C-M14 | Mức test mỗi VD + cột Máy/CI ở bảng MUT; T2/T7/T8 test migration chỉ CI; T9 xanh ngay | §6, PLAN | S6 D4, S9 readiness 11, style M3 |
| C-M15 | Prompt: ngoại lệ `prisma-migration-reviewer` cho luật "không agent con"; một thứ tự ưu tiên; CI cuối theo commit T9; `PROGRESS.md` ở repo BE của coder | PROMPT | S9 style M1, M2, M4, M5 |
| C-M16 | Route `software-rights` (MANAGER) đổi mô tả "no reason of the grant" khi thêm `revocation` (FB-12, D13-52 đã chốt hiện cho trưởng phòng) | §3.4 | S9 codebase M14 |

## 🟢 Nit

VD-11 route `/department-transfers/{id}`; VD-5 "hạn 20/12" là Chủ nhật; định nghĩa `overdue`, "ngày mở" = ngày tạo lý do (múi giờ tổ chức); `revocationDueOn` =
min tác vụ còn mở có lý do của điều chuyển, hết tác vụ mở ⟹ max; câu "Không sửa 4 nơi gọi"; dẫn tên hàm thay số dòng (A1 làm lệch); VD-28 nói đường mở lại;
test FB-23 đã có; helper test; mô tả tham số; ghi số nhắc dự kiến sau backfill (7 lý do); thêm 3-4 dòng "phương án đã cân nhắc" (đều là quyết định Owner) và
bảng tóm tắt 4 migration; `SET LOCAL lock_timeout` cho `…5100`, `…5300`; giữ tên `GhostSeatRevocationOverdueService` (ghi một dòng).

**Không làm (Stage 8 bác, điều phối đồng ý):** mục "Phương án"/"Rủi ro" dài; MUT cho mọi VD (chỉ thêm cho VD-13, VD-19, VD-33); bảng chú giải mọi mã; chép
lệnh §8 của Đợt 1 vào SPEC; cột `left_by_system`; tài khoản đứng thay (trái D13-57); bảng riêng (trái D13-50); tính hạn lúc đọc (trái D13-1/49).

## Cần Owner chọn (trước khi sửa SPEC)

| # | Câu | Căn cứ |
| --- | --- | --- |
| Q1 | Tác vụ có cả lý do hồ sơ nghỉ việc + lý do khác: nhắc theo hồ sơ (giữ code hiện tại) hay nhắc thêm theo tác vụ (đúng chữ D13-48 "chỉ có") | `ghost-seat-revocation-overdue.repo.ts:19` |
| Q2 | Job tự ghi _đã nghỉ việc_: giữ nhắc khóa tài khoản có sẵn (`accountLockReminder`) không; thông báo "mời Super Admin ghi đã nghỉ việc" lúc chặn quyền giữ hay bỏ | `offboarding-left.service.ts:85`; `block-moment.policy.ts:39-42` |
| Q3 | Mở việc thu máy lỗi trong `TransferSettlementService.record`: để lỗi lan (hiệu lực điều chuyển chờ lần sau) hay bắt lỗi, ghi log, thử lại | `transfer-settlement.service.ts:43` |
| Q4 | Điều chuyển mở việc thu máy `PC`, sau đó người đó nghỉ việc: việc ở lại với điều chuyển (màn bàn giao nghỉ việc không liệt kê máy đó) hay chuyển sang hồ sơ nghỉ việc | `device-return-task.repo.ts:118-126` |
| Q5 | Bộ mặc định kỹ thuật (C-M8, C-M10, C-M12…) | — |

## Ma trận truy vết (phát hiện thô ⟹ mục gom)

S5 catalyst #1→C-M3/Q4, #2→C-M2, #3→C-M9, #4→Nit · S5 zoom M1→C-M5, M2→C-M6, M3→C-M4, M4→C-M1/Q1, N1→C-M2, N2→Nit, N3→C-M11, N4→C-M13, N6→C-M12/C-M10 ·
S6 F1→Nit, F2→Nit, F3→C-M2, F4→Q1, F5→C-M10, F6→Nit, F7→C-M11, F8→C-M12, F9/F11→bác, F10→C-M13, D1→hạ Nit, D2→C-M15, D4→C-M14, D5→C-M15 ·
S7 style B1→Nit, B2→C-M8, B3→Nit, M1→C-M5, M2→C-M9/Q1, M3→C-M10, M4→C-M12, M5→C-M2 · S7 structural B1/B2→Nit, M1→C-M14 (thu hẹp), M2→bác phần lớn, M3→C-M4, M4→Nit,
M5→Nit, M6→Nit · S7 design B1→C-B1, M1→C-M1, M2→C-M2, M3→C-M3, M4→C-M13/Q3, M5→Q4, M6→C-M10, M7→C-M9/Q1, M8→C-M4/Q2, M9→bác, N1→Nit, N2→C-M12, N3→C-M8,
N4→Nit, N5→Nit · S8 #1→C-B1, #2→C-M1, #3→Q1, #4→C-M3, #5→Q2, #6→C-M5, mới→Q3 · S9 style M1–M5→C-M15/C-M14, M6→Nit · S9 readiness 1–2→C-M9, 3–4→C-M10, 5→C-M8,
6–7→C-M5, 8→C-M11, 9→C-M12, 10→C-M13, 11→C-M14 · S9 codebase B1→C-B1, M1/M2→C-M7, M3→C-M3, M4→C-M13, M5→C-M6, M6/M7→C-M12, M8→C-M11, M9→C-M9, M10→C-M10,
M11→C-M5, M12→C-M8, M13→C-M4/Q2, M14→C-M16, N1–N8→Nit.
