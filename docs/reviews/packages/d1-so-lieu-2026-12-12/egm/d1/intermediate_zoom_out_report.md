# Báo cáo EGM Stage 8 — Intermediate Zoom Out (`intermediate_zoom_out_report.md`)

- **Gói mục tiêu:** `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md` (SPEC 1.2 + PLAN 1.2 + PROMPT-NEON)
- **Ngữ cảnh tổng hợp:** Stage 5 (`zoom_out_report.md`), Stage 6 (`comprehension_report.md`), Stage 7 (`critic_report.md`) và đối chiếu codebase `D:/FPT/FALL2026/Code/coord-1204` (`origin/dev` `24416dd7f`).
- **Reviewers:** `egm-zoom-out` (Skeptical Architect) và `egm-inventive-catalyst` (TRIZ Systems Contradiction).
- **Lưu ý dữ liệu:** Mọi số liệu VPS trích trong SPEC §3 (`484936e9…`, `62.005.000`, `54.996.000`, `50 Request`) giữ trạng thái **`unverified`**.

---

## Phần A — Đánh giá từ độ cao kiến trúc (`egm-zoom-out`)

### 1. Rủi ro "vá chắp nối" sau Stage 5–7 và độ gắn kết của 6 hạng mục (A–F)

Mục tiêu ban đầu của Đợt 1 là **làm số liệu khớp giữa các màn hình theo góp ý hội đồng 07/12 trước bảo vệ lần 2**. Nếu vá cơ học từng phát hiện của Stage 5–7 mà không rút gọn kiến trúc, gói sẽ phình thành 4 trục rủi ro lớn: (1) khóa chéo năm `[Y − 1, Y]` + kẹt quy trình ban hành ở `FB-07`, (2) đụng trigger bất biến `access_request_lines_guard` + lệch `firstMonthOf`/`amountMonths` ở Migration T3, (3) breaking change dây chuyền BE→FE khi xóa ngay `commitmentToRelease`/`commitmentsReleased`, và (4) over-engineering `BM-10` (6 mã `422`, route `form-check`, mở rộng `ObjectStoragePort`, cảnh báo headcount chéo sang `OrganizationReadApi`).

| Hạng mục | Vai trò với mục tiêu "khớp số liệu" | Đánh giá tỷ lệ lợi ích / độ phức tạp |
| --- | --- | --- |
| **E** (Trần kho 30 %) | Tham số cấu hình hội đồng nhắc | **Rất gọn** — đổi 1 hằng số mặc định + cập nhật 5 file test (`C7-M8`). |
| **A** (`FB-20` — `moneyBack` 3 dòng) | **Cốt lõi trực tiếp** | **Đúng gốc**, nhưng tự tăng rủi ro breaking change do đòi xóa ngay trường cũ (`C-8`) khi Đ1 không sửa FE và nhầm `POST /department-transfers` trả `TransferImpact` (`C7-B3`). |
| **F** (`FB-19` — `grantStage`/`grantSummary`) | **Cốt lõi trực tiếp** | **Gọn nếu tách đúng**, chỉ cần 1 hàm ánh xạ gồm cả `RENEWAL` (`C7-B4`) và không đụng MF-2 (`impactShape`). |
| **B phần gốc** (`FB-06` — sàn chuyển năm, `pendingCarriedOver`, đối chiếu) | **Cốt lõi trực tiếp** | **Đang phân mảnh**: 3 đường tính với 3 quy tắc Cost Center sẽ lệch khi có điều chuyển (Stage 5 #2, `C7-M6`); chưa tái dùng gọn `CarriedOverContributions`. |
| **B bổ sung** (`FB-07` — chặn `send`/`issue` khi còn khoản chờ) | Bảo vệ bổ sung, không phải nguyên nhân lệch số liệu hiển thị | **Phức tạp vượt lợi ích**: kéo theo khóa chéo năm `[Y − 1, Y]` (`C7-B1`), vòng lặp vô hiệu OTP ở `issueCode` → `issue`, và nguy cơ kẹt ban hành cuối tháng 12 do `AWAITING_SPEND_SUBMISSION`. |
| **C** (`FB-11` — bỏ "Dùng lâu dài" + Migration T3) | **Cốt lõi** (ngăn `carriedOver` phình 12 tháng) | **Phần API/seed gọn, Migration T3 rủi ro cao**: đụng trigger `access_request_lines_guard` (`C7-B2`), `access_request_line_amounts`, `firstMonthOf`, và xung đột công thức `13 − tháng` vs hạn `31/12`. |
| **D** (`FB-04`, `FB-05` — đọc BM-10) | **Cốt lõi một phần** | **Over-engineer**: 6 mã 422 + `form-check` + full read S3 + cảnh báo headcount làm tăng mạnh bề mặt bảo mật & tích hợp. |

### 2. Các phát hiện tối giản & phân pha (Owner chọn, không tự quyết)

- **🔴 S8-B1 — `FB-07` (§4.8) & `C-2` tạo coupling khóa liên-năm và nguy cơ kẹt ban hành:**
  - *Trích dẫn:* `TARGET` `C-2`, `C-13`, §4.8 (`L45, L55, L184–188`); `critic_report.md` C7-B1, C7-M4; `zoom_out_report.md` §A.3–4.
  - *Lựa chọn:* **(B-FB07-1)** Kiểm lại sàn `BELOW_CARRIED_OVER` ở `send`/`issue`, loại `AWAITING_SPEND_SUBMISSION` khỏi cổng chặn (chỉ chặn `SPEND_APPROVAL` hoặc hạ về cảnh báo, không khóa chéo `Y − 1`); hoặc **(B-FB07-2)** Giữ chặn cứng tuyệt đối kèm khóa có thứ tự `[Y − 1, Y]`, kiểm lại sàn, và xử lý nhánh `AWAITING_SPEND_SUBMISSION`.
- **🔴 S8-B2 — Breaking change đồng loạt trên DTO điều chuyển (`A` & `F`) trái phạm vi BE-only:**
  - *Trích dẫn:* `TARGET` §1 (`L22–23`), `C-8` (`L51`), §4.1(3–4), §4.7; `critic_report.md` C7-B3, C7-M2; `impact-preview.dto.ts:36-85`, `transfer.dto.ts:86-127`.
  - *Lựa chọn:* **(AF-1 — Additive chuyển tiếp)** Tách `transferImpactShape`, thêm `moneyBack`/`grantStage`/`grantSummary`, tạm giữ `commitmentToRelease`/`commitmentsReleased` dạng `@deprecated` tới khi FE cắt xong, và giữ `POST /department-transfers` trả `transferDetailSchema`; hoặc **(AF-2 — Bỏ ngay theo C-8)** Chấp nhận breaking BE→FE, cập nhật `api-collection-registry-nested-mf3b.ts`, và chốt rõ `POST /department-transfers` không nhồi `TransferImpact`.
- **🟡 S8-M1 — Hợp nhất 1 nguồn sự thật qua `CarriedOverContributions` (tránh nhân bản 3 nguồn):**
  - *Trích dẫn:* `TARGET` §4.2(2–3) (`L121–130`); `budgets.extension-points.ts:14-81`; `critic_report.md` C7-M1, C7-M6.
  - *Lựa chọn:* **(B-CO-1)** Mở rộng `CarriedOverContributions` (đặt file mới ở `budgets/cycle/` hoặc `budgets/carried-over/` tránh trần 25 file) trả 1 tập dòng theo Request với 1 quy tắc Cost Center duy nhất để `carriedOverNextYear`, `pendingCarriedOver` và bảng đối chiếu cộng trực tiếp từ 1 nguồn; hoặc **(B-CO-2)** Giữ `keptOfRequests` cũ và bỏ ràng buộc tuyệt đối `totals.approved === carriedOverNextYear` khi có chuyển phòng.
- **🟡 S8-M2 — Giảm over-engineering cho BM-10 (§4.4):**
  - *Trích dẫn:* `TARGET` §4.4 (`L157–171`), §5.3 (`L211–212`); `critic_report.md` C7-B6, C7-B7, C7-B9, C7-M7.
  - *Lựa chọn:* **(D-1)** Gộp 4 mã kiểm nội dung về 1 mã `422 BUDGET.PROPOSAL_FORM_INVALID` + `details.problems[]`, dời helper `.xlsx` vào `src/infrastructure/spreadsheet/`, hoãn `SEATS_OVER_HEADCOUNT` sang Đ1b; hoặc **(D-2)** Chỉ kiểm BM-10 tại `POST /budget-proposals` + resubmit, hoãn `POST /budget-proposals/form-check` tới khi FE sẵn sàng.
- **🟡 S8-M3 — Tách pha thực hiện (giảm rủi ro trễ trước bảo vệ lần 2):**
  - *Lựa chọn:* **(P-1)** Đ1 Tinh Gọn gồm `E + C (API/seed) + A & F + B cơ bản`, đẩy `D (BM-10/form-check)` và `FB-07` khóa cứng sang Đ1b; hoặc **(P-2)** Giữ đủ A–F trong 1 đợt nhưng áp dụng các đơn giản hóa ở `S8-B1/B2/M1/M2` và Phương án C-1 cho Migration T3.
- **🟢 S8-N1 — Thu gọn quy trình `MUT-1..22` thủ công & gỡ Luật 11 tự quyết qua đêm:** Giữ `MUT-n` ở nhóm rủi ro logic cao, và sau khi Owner chốt các lựa chọn mở thì thu hẹp/gỡ cơ chế `OVERNIGHT-DECISIONS.md` của Luật 11 (`C7-B10`).

---

## Phần B — Phân tích Mâu thuẫn Hệ thống (TRIZ — `egm-inventive-catalyst`)

### 🔴 TRIZ-1. Mâu thuẫn `FB-07`: Zero-TOCTOU ngân sách vs Concurrency, cửa sổ OTP (`issueCode` → `issue`) & Liveness cuối năm
- **Trích dẫn:** `TARGET` §4.8 (`L184–188`), `VD-47..50`; `critic_report.md` C7-B1, C7-M4, C7-M6; `version.service.ts:71-81`, `version-issuance.service.ts:77-99, 113-152`, `budget-check.repo.ts:270-296`.
- **Mâu thuẫn mới lộ ra:**
  1. Khóa `[Y − 1, Y]` làm nghẽn luồng duyệt Request tháng 12 của năm `Y − 1`.
  2. Giữa `issueCode` (gửi email OTP) và `issue` (nhập mã ký) là cửa sổ bất đồng bộ kéo dài nhiều phút không giữ lock: chỉ cần 1 Request năm `Y − 1` vào `SPEND_APPROVAL` trong lúc Finance mở email, OTP vừa cấp bị vô hiệu bởi `409` → vòng lặp xin OTP không dứt.
  3. `AWAITING_SPEND_SUBMISSION + USES_RESERVE` (do `MANAGER` giữ) + Request chảy vào cuối tháng 12 có thể đóng băng hoàn toàn việc ban hành ngân sách trước `31/12`.
- **Phương án hóa giải (Owner chọn):**
  - **PA-A (*Preliminary Action + Dynamics* — Đóng băng mềm tại mốc `send`):** Khi phiên bản năm `Y` đã `send` thành công, các Request năm `Y − 1` có `next_year_amount_minor > 0` phát sinh sau mốc `send` được tạm giữ/tách khỏi danh sách chặn `issue` (hoặc đi kiểm ngân sách năm `Y` sau khi ban hành) → cắt đứt vòng lặp vô hiệu OTP, bảo đảm Liveness. *Trade-off:* tăng phối hợp trạng thái `budgets ↔ requests`, cần xử lý khi phiên bản bị trả lại.
  - **PA-B (*Beforehand Cushioning + Segmentation* — Tách cổng cứng và phần đệm):** Khóa `[Y − 1, Y]` (theo đúng thứ tự `cycle → proposal → version → yearLock` tránh deadlock) tại `send` và `issue`, `issueCode` đọc không khóa fail-fast; loại `AWAITING_SPEND_SUBMISSION` khỏi 409 và kiểm sàn đệm `base + reserve >= carriedOver + pendingAwaitingSubmission` ngay sau lock. *Trade-off:* vẫn còn cửa sổ nhỏ giữa `issueCode` và `issue` với `SPEND_APPROVAL` mới.
  - **PA-C (*Blessing in Disguise* — Reserve Escrow):** Cho phép gửi/ban hành nếu `reserve >= pendingCarriedOver` (tạm giữ dự phòng làm đệm cho khoản chờ, chỉ 409 khi dự phòng không đủ). *Trade-off:* đổi nhẹ chính sách C-13 và thêm hạch toán giải phóng đệm đầu năm.

### 🔴 TRIZ-2. Mâu thuẫn Migration T3: Tính bất biến lịch sử & Trigger DB vs Sửa dữ liệu "Dùng lâu dài" cũ
- **Trích dẫn:** `TARGET` §4.3(4) (`L145–153`), `VD-27..30`; `critic_report.md` C7-B2; `prisma/migrations/20261024130100_requests_group_lines/migration.sql:211-214`, `year-start-commitments.policy.ts:76-86, 127-153`, `seat-release.policy.ts:44-52, 96-101`, `renewal-boundary.service.ts:73-78`.
- **Mâu thuẫn mới lộ ra:** Không chỉ nổ trigger `access_request_lines_guard (55000)` trên dòng `COMPLETED` và sót `access_request_line_amounts (held = false)`, việc đổi `term_months` + gán `expected_end_date = 31/12` mà **giữ `amount_months = 1`** (`§3 C`) sẽ làm `seat-release.policy.ts:96-101` (`firstMonthOf`) hiểu nhầm 1 tháng cam kết đã giữ là của **tháng 12** thay vì tháng cấp quyền (lệch tiền trả về nếu điều chuyển giữa kỳ!), đồng thời làm `renewal-boundary.service.ts:76` chuyển sang nhánh giá biên khác khi `nextYearAmountMinor = 0`.
- **Phương án hóa giải (Owner chọn):**
  - **PA-A (*Extraction* — Đóng hạn tại quyền đang chạy + Chỉ sửa Request chưa kết thúc):**
    1. Trên `license_assignments` đang chạy (`valid_from <= 31/12/Y`, loại `K4`): chỉ cập nhật `expected_end_date = 31/12/Y`. Vì `year-start-commitments.policy.ts:81-86` (`seatCountsOn`) kiểm tra hạn của seat vào `01/01/(Y+1)`, toàn bộ số chuyển năm tự động về `0` (cả `GRANT`, `GROUP_GRANT`, `RENEWAL`, quyền từ năm trước) mà **không đụng trigger `access_request_lines_guard`**, không làm hỏng `firstMonthOf`/`amountMonths` của hồ sơ đã `COMPLETED`.
    2. Trên Request **chưa kết thúc** (loại `DRAFT`, phủ `NEW_SOFTWARE` qua `access_request_assessments`): gán `term_months`, đặt `next_year_amount_minor = 0`, và cập nhật `access_request_line_amounts (held = false)`.
    *Trade-off:* Hồ sơ Request cũ đã `COMPLETED` giữ nguyên bất biến lịch sử → cần điều chỉnh kỳ vọng `VD-27` (hoặc xử lý sạch hoàn toàn bằng re-seed Đ7 cho môi trường demo).
  - **PA-B (*Segmentation* — Ngoại lệ trigger hẹp + Đồng bộ bảng liên quan):** Giữ mục tiêu sửa cả hồ sơ Request đã `COMPLETED` theo `VD-27`, nhưng sửa trigger `access_request_lines_guard` chỉ cho phép ngoại lệ `expected_end_date: NULL → NOT NULL` (không `DISABLE TRIGGER ALL`), cập nhật luôn `access_request_line_amounts (held = false)`, tách nhánh xử lý cho Request cấp từ năm trước, và bắt buộc viết integration test kiểm chứng `firstMonthOf` + `renewal-boundary.service.ts:76` cùng chốt rõ với Owner giữa SPEC ("không đụng cam kết") vs D12-3b ("tính lại tổng tiền").

### 🔴 TRIZ-3. Mâu thuẫn BM-10: Đa tệp 1–10 file + Parse Excel an toàn vs I/O, DB Lock & Báo lỗi gộp
- **Trích dẫn:** `TARGET` §4.4 (`L155–172`); `critic_report.md` C7-B6, C7-B7, C7-B9, C7-M7; `object-storage.port.ts:36-50`, `proposal-sender.service.ts:52-98`, `employee-import-xlsx.service.ts:8, 119-143`, `.dependency-cruiser.cjs:18-29`.
- **Phương án hóa giải (Owner chọn):**
  - **Trục I/O & Lock (*Extraction + ETag Precondition*):** Đưa helper đọc `.xlsx` + guard zip bomb + giới hạn hàng/cột chống sparse-sheet DoS sang `src/infrastructure/spreadsheet/` (qua `arch:check`); bổ sung `readObjectBytes(key, maxBytes, ifMatchEtag?)` vào `ObjectStoragePort`. Kiểm ownership/status (chống IDOR) → đọc `head` lấy `etag` → tải & parse Excel **trước khi mở DB transaction** (`cycles.lockByYear`/`yearLock`) → truyền `etag` vào `ProposalAttachmentBinder.bind` (`copyIfMatch`) trong transaction (bắt `NoSuchKey`/`PreconditionFailed` thành lỗi nghiệp vụ, zero-TOCTOU).
  - **Trục Nhận diện tệp BM-10 trong 1–10 file:** **(B1)** Nhận diện theo chữ ký mẫu (`sheet === 'BM-10'` hoặc tiêu đề khớp `BUDGET_PROPOSAL_TEMPLATE`), `.xlsx` khác coi là phụ lục; hoặc **(B2)** Tách trường tường minh `formAttachmentId` khỏi danh sách phụ lục ở API.
  - **Trục 6 mã lỗi `422` vs Gom lỗi một lần:** Một hàm kiểm thuần `validateBm10()` trả `problems[]` dùng chung cho `form-check` và `send`; chọn **(C1)** Giữ 6 mã 422, dừng ở pha lỗi đầu tiên `(a)→(e)` và gom mọi dòng lỗi trong pha đó, hoặc **(C2)** Giữ `MISSING`/`DUPLICATE` cho `(a)` và gộp `(b)–(e)` về 1 mã `BUDGET.PROPOSAL_FORM_INVALID` + `details.problems[]`.

### 🔴 TRIZ-4. Mâu thuẫn Hợp đồng API Điều chuyển (`POST` ghi vs `preview` vs `MF-2`)
- **Trích dẫn:** `TARGET` C-8, §4.1, §4.7; `critic_report.md` C7-B3, C7-B4, C7-M2; `transfers.controller.ts:125-131`, `impact-preview.dto.ts:23-85`, `grant-queue.repo.ts:7, 108-137`.
- **Phương án hóa giải (Owner chọn):**
  - **Phân tách Schema (*Segmentation*):** Tách `impactShape` thành `baseImpactShape` + `departurePreviewSchema` (giữ nguyên 100% MF-2) + `transferPreviewSchema` (`moneyBack`, `grantStage`, `grantSummary`). Giữ `POST /department-transfers` và `GET /department-transfers/:id` dùng chung `transferDetailSchema` (trả `moneyBack: null` khi `snapshotBefore === null` hoặc IT Admin đọc bản tối giản; `requestsReleased` là `.optional()` trong `transfer-snapshot.json.ts`), trừ khi Owner chủ đích muốn tách `transferRecordedSchema` riêng để mang kèm `grantStage`/`grantSummary`.
  - **Một lõi tính thuần qua ranh giới module (*Extraction*):** Phía `budgets` tách `readSeatCommitments` + hàm thuần `capReleaseToRemaining` (công khai qua `BudgetsApi`, truyền `fiscalYearOf(effectiveOn)` thay vì `currentYear`); phía `requests` tách hàm thuần đọc phần dòng nhóm `GROUP_GRANT` (giải quyết Stage 5 #1) và hàm thuần phân loại `grantStage` có quy định rõ vị trí của `RENEWAL` (`C7-B4`).

### 🟡 TRIZ-5. Mâu thuẫn Cấu trúc: Luật đặt unit spec cạnh file vs Trần 25 file/thư mục (`module-layout.gate-spec.ts`)
- **Trích dẫn:** `TARGET` PROMPT Luật 4 (`L438`), PLAN T5–T6; `critic_report.md` C7-M1; `test/gates/module-layout.gate-spec.ts:26-35`.
- **Hóa giải (*Segmentation*):** Vì `budgets/budget/` đã `25/25` và `budgets/version/` đã `24/25`, đặt toàn bộ nhóm file + `.spec.ts` mới của đối chiếu chuyển năm vào thư mục con riêng (vd. `budgets/carried-over/` hoặc `budgets/cycle/`) và BM-10 vào `budgets/proposal/` — tuân thủ tuyệt đối cả Luật 4 lẫn Luật 5 (không nới gate).
