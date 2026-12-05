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

---

## 4. Cập nhật FIX-1 (06/12/2026 — mục A, B, C, D, E, F)

### 4.1. Đề xuất Y+1 (2027) theo toàn bộ ghế K1+K2 đang trả tiền tại D0 + 10% (VD-2)

| Cost Center | Σ ghế K2 (VND/năm) | Σ ghế K1 (VND/năm) | Tổng Σ ghế (VND/năm) | Σ × 1,1 | Base Y+1 (`ceil` nghìn) | Dự phòng Y+1 | Trạng thái 2027 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `CC-ENG` | 67.248.000 | 18.000.000 | 85.248.000 | 93.772.800 | **93.773.000** | 6.564.110 (7%) | `SENT` |
| `CC-DES` | 52.080.000 | 0 | 52.080.000 | 57.288.000 | **57.288.000** | 5.728.800 (10%) | `SENT` |
| `CC-FIN` | 48.576.000 | 0 | 48.576.000 | 53.433.600 | **53.434.000** | 5.343.400 (10%) | `DRAFT` |
| `CC-ITO` | 59.232.000 | 0 | 59.232.000 | 65.155.200 | **65.156.000** | 0 (0%) | `CHANGES_REQUESTED` |

### 4.2. Trần năm thực tế & Dự phòng kho hai năm (VD-12, đo trên local DB ngày 06/12/2026)

| Năm | Tổng phân bổ phòng (`base + reserve`) | Dự phòng kho | Trần năm (`ceil` triệu × 1,15) | Dự phòng kho / Trần | Kho đã tiêu (`sharedPoolUnallocated`) | Tỷ lệ tiêu kho |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **2026 (D0)** | 138.284.910 | **33.000.000** | **197.000.000** | 16,75% (≤ 25%) | **29.761.355** | **90,19%** (∈ [85%; 95%]) |
| **2027 (Y+1)** | 287.287.310 | **29.000.000** | **364.000.000** | 7,97% (≤ 10%) | — | — |

### 4.3. Bảng tên gói & giá đối chiếu chính hãng (mục C & F — truy cập `2026-12-05`)

| Ứng dụng | Tên gói cũ (v6) | Tên gói mới (FIX-1) | Kiểu / Kỳ | Giá cũ → Giá mới (VND) | URL chính hãng |
| --- | --- | --- | --- | --- | --- |
| Microsoft 365 | `Business Standard` | `Business Standard` | K2 / Tháng | 420.000 → **313.000** ($12,50, FIX-2) | https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-business-standard |
| Microsoft 365 | `Office Home & Business 2024` | `Office Home & Business 2024` | K4 / Mua một lần | 3.500.000 → **6.250.000** ($249,99) | https://www.microsoft.com/en-us/microsoft-365/p/office-home-business-2024/cfq7ttc0pbm7 |
| Microsoft 365 | `Visio Standard 2024` | `Visio Standard 2024` | K4 / Mua một lần | 2.900.000 → ~~9.750.000~~ → **7.750.000** ($309,99 giá US, FIX-2) | https://www.microsoft.com/en-us/microsoft-365/visio/visio-plans-and-pricing-one-time-purchase |
| Google Workspace | `Business Standard` | `Business Standard` | K2 / Tháng | 420.000 (giữ) | https://workspace.google.com/pricing |
| Figma | `Professional` (1 dòng) | **`Professional (Full seat)`** (dòng 1) + **`Professional (Dev seat)`** (dòng 2) | K2 / Tháng | 500.000 (8 Full) + **375.000** (1 Dev) | https://www.figma.com/pricing/ |
| Canva | `Teams` | **`Business`** | K2 / Tháng | 625.000 ($25) | https://www.canva.com/pricing/ |
| GitHub | `Team` | `Team` | K2 / Tháng | 100.000 ($4) | https://github.com/pricing |
| Jira | `Standard` | `Standard` | K2 / Tháng | 243.000 → **212.000** ($8,48, FIX-2) | https://www.atlassian.com/software/jira/pricing |
| ChatGPT | `Business` | `Business` | K2 / Tháng | 625.000 ($25) | https://openai.com/chatgpt/pricing/ |
| ChatGPT | `Plus` | `Plus` | K1 / Tháng | 500.000 ($20) | https://openai.com/chatgpt/pricing/ |
| Claude | `Team Standard` | **`Team (Standard)`** | K2 / Tháng | 625.000 ($25) | https://claude.com/pricing |
| Claude | `Team Premium` | **`Team (Premium)`** | K2 / Tháng | 3.125.000 ($125) | https://claude.com/pricing |
| Claude | `Claude Code` | **`Pro`** | K1 / Tháng | 500.000 ($20) | https://claude.com/pricing |
| Google Antigravity | `Google AI Pro` | `Google AI Pro` | K1 / Tháng | 500.000 ($19,99) | https://one.google.com/about/google-ai-plans/ |

### 4.4. Kiểm thử & số đo thật (FIX-1)

- `pnpm jest src/cli/seed --no-color`: **70/70 suites, 680/680 tests PASS** (đã sửa ghi nhận cũ 670 → số thật 680 sau khi thêm VD-12..VD-18).
- `pnpm seed:local -- --fixture shared-demo-v5` trên DB rỗng: **exit 0**; `pnpm seed:local -- --continue`: **exit 2** (`Tổng: ĐÃ CÓ 125 — mã thoát 2`).
- `test/integration/installation/seed-rerun.integration-spec.ts`: **18/18 tests PASS** (VD-1..VD-16) + VD-17/VD-18 bổ sung ở bản 3 (kiểm trên CI).
- Đột biến `MUT-7`..`MUT-14`: **8/8 KILLED**.
- Quyết định `D-v6-fix-1`: `createHttpTestApp` dùng đồng hồ hệ thống thực (không có `FlowClock` giả ngày như `FlowWorld`), nên VD-15 kiểm toàn bộ mốc đang mở ở cả spec fixture (4 ngày mẫu có cuối tuần) và SQL DB trong integration (`< D0` hoặc `≥ addWorkingDays(D0, 3)`), thay vì tiến đồng hồ chạy sweep D0+2. Cách đảo: nếu sau này `HttpTestApp` hỗ trợ `Clock`, gọi thêm sweep ở D0+2 trong `seed-rerun.integration-spec.ts`.

## 5. FIX-2 (06/12/2026): giá đúng nguồn chính hãng, README, Trần và Dự phòng kho

### 5.1. Ba giá sửa (tỷ giá 25.000 đ/USD, làm tròn nghìn đồng; ngày truy cập 2026-12-06)

| Gói | Giá cũ (VND) | Giá mới (VND) | Nguồn | Kỳ tính tiền |
| --- | ---: | ---: | --- | --- |
| Microsoft 365 · Business Standard | 420.000 ($16,80, không có trên trang Microsoft) | **313.000** ($12,50/người/tháng) | https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-business-standard | giá cam kết năm theo kết quả tìm kiếm ngày 06/12/2026 (trang không trả lời khi đọc trực tiếp); thuê bao seed giữ kiểu tháng |
| Jira · Standard | 243.000 ($9,70) | **212.000** ($8,48/người/tháng) | https://www.atlassian.com/software/jira/pricing | trang ghi $8,48 per user / month, có công tắc Monthly/Annually (không nói rõ số theo kỳ nào); thuê bao seed theo tháng |
| Microsoft 365 · Visio Standard 2024 | 9.750.000 ($389,99, giá store vùng khác) | **7.750.000** ($309,99) | https://www.microsoft.com/en-us/microsoft-365/visio/visio-plans-and-pricing-one-time-purchase | mua một lần (một PC), khớp lô K4 |

Đơn giá in trên hóa đơn đổi theo: W8-INV-01 và W9-INV-11 (M365 12 ghế) đơn giá 313.000, net 3.756.000, thuế 10 % 375.600, tổng 4.131.600; W8-INV-03 (lô Visio, 3 khóa) tính từ đơn giá lô 7.750.000. W8-INV-02 (Jira, đọc bằng euro) giữ nguyên vì là ca bộ đọc tiền tệ lạ.

### 5.2. Đề xuất Y+1 (VD-2, tự tính lại từ ghế đang giữ × giá mới + 10 %)

| Cost Center | Σ ghế (VND/năm) | Σ × 1,1 | Base Y+1 (`ceil` nghìn) | Dự phòng Y+1 | Base cũ |
| --- | ---: | ---: | ---: | ---: | ---: |
| `CC-ENG` | 81.564.000 | 89.720.400 | **89.721.000** | 6.280.470 (7%) | 93.773.000 |
| `CC-DES` | 49.512.000 | 54.463.200 | **54.464.000** | 5.446.400 (10%) | 57.288.000 |
| `CC-FIN` | 44.352.000 | 48.787.200 | **48.788.000** | 4.878.800 (10%) | 53.434.000 |
| `CC-ITO` | 54.636.000 | 60.099.600 | **60.100.000** | 0 (0%) | 65.156.000 |

### 5.3. Trần năm và Dự phòng kho (công thức mục 1.B của FIX-1)

| Năm | Tổng phân bổ phòng | Dự phòng kho (cũ → mới) | Trần (cũ → mới) | Dự phòng kho / Trần |
| --- | ---: | ---: | ---: | --- |
| 2026 (D0) | 134.465.200 (cũ 138.284.910) | 33.000.000 → **32.000.000** | 197.000.000 → **192.000.000** | 16,67 % (≤ 25 %) |
| 2027 (Y+1) | 269.678.670 (cũ 287.287.310) | 29.000.000 → **27.000.000** | 364.000.000 → **342.000.000** | 7,89 % (= 8 % làm tròn xuống triệu, ≤ 10 %) |

Trần D0 = làm tròn lên triệu của (134.465.200 + 32.000.000) × 1,15 = 191.434.980 → 192.000.000; Trần Y+1 = làm tròn lên triệu của (269.678.670 + 27.000.000) × 1,15 = 341.180.471 → 342.000.000.

Kho D0 đã tiêu (`sharedPoolUnallocated`): bản FIX-1 đo 29.761.355 với Dự phòng kho 33.000.000 (90,19 %). Giá mới giảm phần ghế trống của M365 và Jira nên số kho đã tiêu ước giảm khoảng 1 triệu; Dự phòng kho 32.000.000 đặt để tỷ lệ vẫn quanh 90 % (khoảng 85–95 % chịu được sai số ± 2 triệu). Số thật chỉ đo được khi chạy VD-12 trên CI (không có DB test cục bộ), kết quả ghi ở log FIX-2.
