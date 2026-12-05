# SEED-RUN-V6 — `shared-demo-v5` (nhánh `fix/seed-demo-v6`, đo 05/12/2026)

## 1. Môi trường & lệnh đã chạy

- Worktree riêng: `D:/FPT/FALL2026/Code/seed-v6`, nhánh `fix/seed-demo-v6` tạo từ `origin/dev` (`6831c3448`).
- Docker Compose project riêng: `seed-v6` (`POSTGRES_PORT=55448`, `REDIS_PORT=16388`, `MINIO_PORT=59008`, `MINIO_CONSOLE_PORT=59018`, `PORT=3048`).
- Cấu hình: `.env.seed.local` tạo từ `.env.seed.local.example` (gitignored, xác nhận qua `git check-ignore .env.seed.local`; không mở `.env*` thật).
- Chạy `pnpm seed:local` trên DB rỗng + `pnpm seed:local -- --continue`:
  - Lần hoàn tất: **exit 0** (0 xung đột, 0 bị chặn).
  - Chạy lại `pnpm seed:local -- --continue`: **exit 2** (`Tổng: ĐÃ CÓ 125 — mã thoát 2`).
- Chạy kiểm thử tích hợp thật `pnpm test:integration -- test/integration/installation/seed-rerun.integration-spec.ts` (gồm VD-1..VD-11).

## 2. Ngân sách năm D0 (2026) & năm Y+1 (2027) — Trước → Sau

### 2.1. Ngân sách 2026 (D0 = 05/12/2026, đơn vị VND)

| Cost Center | Cơ sở (2026) | Dự phòng | Điều chỉnh | Cam kết | Thực chi | Chờ duyệt | Đang chạy | Còn lại (Trước v5) | Còn lại (Sau v6) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `CC-ENG` | 90.000.000 | 6.300.000 | −7.300.000 | 11.862.128 | 0 | 3.545.000 | 2.751.000 | 79.716.129 | **70.841.872** (≥ 0) |
| `CC-DES` | 10.705.000 | 642.300 | +7.000.000 | 4.940.323 | 0 | 1.908.000 | 2.090.000 | 10.667.856 | **9.408.977** (≥ 0) |
| `CC-FIN` | 8.816.000 | 528.960 | +300.000 | 0 | 0 | 0 | 4.048.000 | 7.925.000 | **5.596.960** (≥ 0) |
| `CC-ITO` | 15.000.000 | 0 | 0 | 0 | 0 | 0 | 4.311.000 | 10.555.000 | **10.689.000** (≥ 0) |

### 2.2. Ngân sách năm sau Y+1 (2027, tính theo `fromBaselineSeats` + dự phòng 10%)

| Cost Center | Trước (v5) | Chi phí năm ghế đang giữ (v6) | Đề xuất/Base Y+1 (v6, ≈ ×1,1) | Trạng thái phiên bản 2027 |
| --- | --- | ---: | ---: | --- |
| `CC-ENG` | 100.000.000 (gõ cứng, chưa có version) | 24.816.000 | **27.298.000** (tổng gồm dự phòng: 30.028.480) | `SENT` |
| `CC-DES` | 60.000.000 (gõ cứng → âm −6,96 tr) | 25.080.000 | **27.588.000** (tổng gồm dự phòng: 30.346.800) | `SENT` |
| `CC-FIN` | `fromBaselineSeats` (0% dự phòng, chưa có version) | 48.576.000 | **53.434.000** (tổng gồm dự phòng: 58.777.400) | `DRAFT` |
| `CC-ITO` | Không có (baseline chạy sang = 0 → âm −77,34 tr) | 71.772.000 | **78.950.000** (baseline + 10%) | `CHANGES_REQUESTED` |

### 2.3. Chênh lệch chi tiêu cấp công ty (2026)

| Chỉ số | Trước (v5, `SEED-AUDIT.md`) | Sau (v6) | Đánh giá (VD-3: ≤ 5%) |
| --- | ---: | ---: | --- |
| `companySpent` | 18.520.000 VND | **28.154.000 VND** | Đủ hóa đơn kỳ khớp chi phí kho |
| `sharedPoolUnallocated` (`idleCost`) | 70.695.888 VND | **28.228.559 VND** | Dịch `startDate` về `2026-09-01` (đầu tháng D0−95) |
| `spendTimingDifference` | −52.675.888 VND (−284%) | **−74.559 VND (−0,26%)** | **PASS (0,26% ≤ 5%)** |

## 3. Bảng tổng hợp số đo Trước → Sau (Danh mục, Hóa đơn, Trạng thái, MF-5)

| Nhóm / Chỉ số | Trước (v5) | Sau (v6) | Ghi chú / Thay đổi (`D-v6-*`) |
| --- | --- | --- | --- |
| Nhân sự (`employees`) | 21 (20 + SA, 0 `job_title`, 20/21 trùng ngày) | **24** (23 + SA, 100% nhân sự demo có `job_title`, ≤ 1 người/ngày vào làm) | `D-v6-1`: +`NV-ITO2`, `NV-ENG7`, `NV-DES5` |
| Ứng dụng có thuê bao | 10 (có Slack, Zoom, Adobe) | **8** (`Microsoft 365`, `Google Workspace`, `Figma`, `Canva`, `GitHub`, `Jira`, `ChatGPT`, `Claude`) | `D-v6-2`: bỏ sạch Slack/Zoom/Adobe; +Claude Team 2 dòng (`625k` Standard / `3.125k` Premium) |
| Hóa đơn (`CONFIRMED` / `SUBMITTED` / `RETURNED`) | 5 / 8 / 4 (PDF 7 dòng sơ sài, lệch DB) | **8 / 9 / 2** (tổng 19; 100% PDF GTGT đầy đủ từ nhà phân phối giả định Nova Việt, có dấu tiếng Việt, khớp DB; `W8-INV-01`=12, `W8-INV-08`=5; `W8-INV-05` Claude 2 dòng) | `D-v6-12` |
| Phiếu lệch hóa đơn (`invoice_discrepancy_cases`) | `OPEN: 1, CLOSED: 0` | **`OPEN: 2, CLOSED: 2`** | VD-8 |
| Hoàn trả (`return_requests`) | `AWAITING_REVOCATION: 2, COMPLETED: 1` | **`AWAITING_REVOCATION: 2, COMPLETED: 2`** | `D-v6-9` |
| Thông báo nhân sự (`personnel_notices`) | `PENDING_VERIFICATION: 2, RECORDED: 1, REJECTED: 1` | **`PENDING_VERIFICATION: 2, RECORDED: 2, REJECTED: 2`** | `D-v6-6` |
| Điều chuyển (`department_transfers`) | `PENDING: 1, EFFECTIVE: 1` | **`PENDING: 2, EFFECTIVE: 2`** | VD-8 |
| MF-2 hồ sơ nghỉ việc (`offboarding_cases`) | `HANDING_OVER: 3, LEFT: 2, CLOSED: 0` | **`HANDING_OVER: 3, LEFT: 2, CLOSED: 2`** | VD-8 |
| Gia hạn (`subscription_renewals`) | `OUTCOME_RECORDED: 1` (Zoom) | **`OUTCOME_RECORDED: 2`** (GitHub, Canva; API SBF-20 one-write chỉ tạo `OUTCOME_RECORDED`) | `D-v6-10` |
| Khóa kho (`license_keys`) | `IN_STORE: 8, ASSIGNED: 0` | **`IN_STORE: 11, ASSIGNED: 2`** (R56, R57 cấp Visio K4) | `D-v6-3` |
| Khuyến nghị MF-5 (`CLOSED` / `WAITING_FOR_HEAD`) | `CLOSED: 1, WAITING_FOR_HEAD: 1` | **`CLOSED: 2, WAITING_FOR_HEAD: 2`** | `D-v6-11` |
| MF-5 `NO_ASSIGNMENT:OPEN` | `2` (`NV-ENG1`, `NV-ITA2`) | **`2` (`NV-ENG1`, `NV-ITA2`)** | Giữ nguyên 100% (VD-9) |
| MF-5 bẫy T1 (Jira), T2 (M365), T3 (Figma) | 0 khuyến nghị | **0 khuyến nghị** | Giữ nguyên 100% (VD-9) |
| Collector (`ai_usage_days`) | `ANTIGRAVITY_CLI: 107, CLAUDE_CODE: 31, CODEX: 155` | **`ANTIGRAVITY_CLI: 107, CLAUDE_CODE: 31, CODEX: 155`** | Giữ nguyên 100% (VD-9) |
| Nguồn usage / imports | `7 / 13` (có Adobe) | **`6 / 12`** (bỏ Adobe theo mục 1.4) | `D-v6-11` |
