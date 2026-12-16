<!-- Bản ghép để kiểm định EGM 13/12/2026 từ D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/ (SPEC.md + PLAN.md + PROMPT-NEON.md). Nguồn sự thật là các tệp gốc. -->

# SPEC 1.2 — Đợt Đ1: số liệu khớp giữa các màn (góp ý hội đồng T-01, T-02, T-03, T-04, NEW-01)

> Viết 12/12/2026 (chat điều phối). **1.1:** mọi lựa chọn ở §2.2 do Owner chốt (lượt 2, 12/12) — không còn lựa chọn của điều phối. **Thứ tự (D12-39):** code **sau** gói dọn code pha A. **1.2:** thêm phần F (FB-19) và chặn gửi/ban hành khi còn khoản chờ duyệt chi (FB-07), Owner chốt lượt 3 (D12-21 → D12-23); mã góp ý theo xlsx `FB-xx` ([đối chiếu](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/backlog/REVIEW3-DOI-CHIEU.md)). Nguồn quyết định: [D12-1 → D12-5](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-12/DECISIONS.md) (Owner 12/12/2026,
> chưa phải xác nhận GVHD/hội đồng). Danh sách việc: [TONG-HOP-VIEC.md Đ1](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/backlog/TONG-HOP-VIEC.md). Hiện trạng đối chiếu
> `origin/dev` `cd7b42952` (= `main` `2fd0c5cd9` + tài liệu) và DB VPS (chỉ đọc) 12/12/2026.

## 1. Mục tiêu

Hội đồng 07/12 cho bảo vệ lại vì **số liệu lệch giữa các màn**. Đợt này sửa bốn chỗ hội đồng chỉ ra và một tham số:

| Mã | Việc | Quyết định |
| --- | --- | --- |
| A (FB-20) | Tiền trả về phòng cũ khi điều chuyển: xem trước và lịch sử hiện **cùng ba dòng** | D12-1 |
| B (FB-06, FB-07) | Cam kết chuyển sang năm sau: hệ thống tính, Finance **không lập ngân sách thấp hơn**, tách **khoản đang chờ duyệt chi**, có danh sách đối chiếu | D12-2 |
| C (FB-11) | Bỏ **"Dùng lâu dài"** ở mọi Request; mặc định số tháng tới hết năm; quyền cũ không hạn gán hạn 31/12 | D12-3, D12-3b |
| D (FB-04, FB-05) | Đọc file **BM-10** trưởng phòng nộp, hiện các dòng, đối chiếu với số đề nghị; lệch ⟹ chặn | D12-4 |
| E (bugsBE "≤ 30 %") | Trần dự phòng kho dùng chung **30 %** (cảnh báo giữ 10 %) | D12-5 |
| F (FB-19) | Xem trước điều chuyển ghi **trạng thái cấp quyền** của từng Request theo đúng chữ của hàng việc IT (Chờ cấp / Đang cấp / Chưa duyệt) và dòng tóm tắt | D12-21 |

**Không thuộc đợt này:** các nợ
BL-#15, #16, #58, #87 (để Đ1b nếu còn thời gian); mọi sửa FE (FE theo tài liệu API sau đợt).

## 2. Quyết định

### 2.1. Owner chốt (12/12/2026)

- **D12-1:** cả màn xem trước điều chuyển và màn lịch sử điều chuyển hiện 3 dòng tiền: *Request bị hủy* · *phần tháng chưa dùng của phần mềm đang
  dùng* · *tổng*. Xem trước dùng **đúng phép tính** hệ thống chạy lúc điều chuyển có hiệu lực.
- **D12-2:** số chuyển sang năm sau do hệ thống tính, Finance **không** sửa được; ngân sách năm sau của phòng **không được thấp hơn** số này;
  khoản **đang chờ Người duyệt chi** hiện riêng, **chưa tính**, tự vào số chuyển năm khi được duyệt; có danh sách đối chiếu chỉ đọc theo từng Request.
- **D12-3:** bỏ "Dùng lâu dài" ở **mọi** ô thời hạn (Request cá nhân, Request nhóm, IT đánh giá, Request tiếp tục sử dụng, mẫu BM-10, chữ AI, seed).
  Người gửi chọn 1–12 tháng; **không gửi số tháng ⟹ mặc định = số tháng còn lại tới hết năm tài chính**. Không đổi: `K4` mua đứt; ngày kết thúc
  thuê bao với hãng. **D12-3b:** quyền/Request cũ không hạn ⟹ migration gán hạn 31/12 của năm đang chạy.
- **D12-4:** đọc file BM-10 theo mẫu hệ thống phát, hiện các dòng; kiểm *thành tiền dòng = seat × đơn giá × tháng*, *Tổng = cộng các dòng*,
  *Tổng = số đề nghị gõ tay*; lệch ⟹ **chặn gửi**, chỉ đúng dòng lệch; sai mẫu ⟹ lỗi mẫu; file vẫn lưu làm minh chứng.
- **D12-5:** chặn ở 30 % trần ngân sách năm, cảnh báo ở 10 %.

### 2.2. Owner chốt thêm (12/12/2026, lượt 2 — thay bảng "điều phối chọn" của 1.0)

| Mã | Owner chốt | Ghi chú |
| --- | --- | --- |
| C-1 | Chặn khi **cơ sở + dự phòng của phòng** (tổng phiên bản) thấp hơn số chuyển năm; báo số chuyển năm và số thiếu | Cùng phép so của cờ `belowCarriedOver` |
| C-2 | Chỉ **chặn khi Finance ghi** (tạo/sửa phiên bản). Số chuyển năm tăng sau đó ⟹ không chặn, chỉ cờ đỏ + số thiếu | |
| C-3 | "Đang chờ Người duyệt chi" của năm Y = tổng `next_year_amount_minor` của Request đang chờ (định nghĩa "đang chờ" của kiểm ngân sách) có `budget_year = Y − 1` | |
| C-4 | Chỉ còn nhập **số tháng 1–12**; không gửi ⟹ mặc định `13 − tháng(ngày bắt đầu)`; ngày bắt đầu = hôm nay (Request mới) hoặc ngày sau ngày kết thúc quyền đang có (Request tiếp tục sử dụng). Bỏ lựa chọn `longTerm` của Request tiếp tục sử dụng. `K1` năm giữ nguyên | |
| C-5 | Gửi "dùng lâu dài" (`termMonths: null` hoặc `longTerm: true`) ⟹ mã có sẵn `TERM_LONG_TERM_NOT_ALLOWED`, câu thông báo đổi thành "Chọn số tháng sử dụng (1–12)…"; **không** thêm mã mới | |
| C-6 | **Đúng một** tệp BM-10 mỗi đề xuất; các dòng đọc được **lưu** kèm đề xuất (cột JSON) — chỉ để xem, không dùng tính tiền | Thay phần "không đọc dòng" của `QĐ-111as` |
| C-7 | Điều chuyển ghi trước đợt này ⟹ dòng "Request bị hủy" và "Tổng" trả `null` (FE hiện "—") | Không viết code bù cho dữ liệu cũ |
| C-8 | API: **có** danh sách đối chiếu chuyển năm (Finance, Người duyệt chi: mọi phòng; trưởng phòng: phòng mình); **có** route xem trước BM-10; **bỏ** trường cũ `commitmentToRelease` (xem trước điều chuyển) và `commitmentsReleased` (lịch sử điều chuyển), chỉ còn khối `moneyBack` 3 dòng — FE sửa theo tài liệu API | `DepartureImpact.commitmentToRelease` của **nghỉ việc** (MF-2) không đổi |
| C-10 | Đọc BM-10: nhận số có dấu ngăn nghìn (`375.000`); ô công thức lấy giá trị đã tính, thiếu thì tự tính; **dòng trống giữa bảng là lỗi** (không bỏ qua); số tháng 1–12 (sai ⟹ lỗi dòng); số seat vượt số người đang xếp vào phòng ngày nộp ⟹ **chỉ cảnh báo** (cờ dòng), không chặn | Phòng mới từ 01/01 (0 người) và phòng tuyển thêm vẫn nộp được |
| C-11 | Migration: số tháng ghi lại tính từ **ngày cấp** (`granted_on`), chưa cấp thì **ngày gửi**; quyền kết thúc 31/12 năm nay | |
| C-12 (D12-21) | FB-19: xem trước điều chuyển thêm trạng thái cấp quyền mỗi Request (`grantStage`: `NOT_APPROVED` / `WAITING_GRANT` / `GRANTING`, cùng định nghĩa "Chờ cấp/Đang cấp" của hàng việc cấp quyền IT) và khối tóm tắt `{ notApproved, waitingGrant, granting, willCancel, itCheck }` | Ca Em: Chưa duyệt 1 · Chờ cấp 2 · Đang cấp 1 ⟹ sẽ hủy 3, IT kiểm tra 1 |
| C-13 (D12-22, D12-23) | FB-07: **chặn** Finance **gửi** phiên bản năm Y của một Cost Center và **ký ban hành** nó khi còn Request **đang chờ Người duyệt chi** có phần tiền năm Y (định nghĩa C-3); báo danh sách Request | Hai cổng: gửi và ký ban hành |
| C-9 | Nguyên tắc SOLID cho API: route mới làm **một việc**; không nhồi thêm luồng/chức năng vào route có sẵn đang gánh nhiều luồng | Owner 12/12 — áp từ đợt này |

## 3. Hiện trạng (đã đọc code và DB 12/12)

**A — điều chuyển.** Lúc điều chuyển có hiệu lực, `TransferEffectsService.apply`
([transfer-effects.service.ts:25-50](D:/FPT/FALL2026/Code/coord-1204/src/modules/personnel/transfer-grace/transfer-effects.service.ts)) chạy hai đường trả tiền:
`requests.cancelForBeneficiaryGone` (hủy Request trả phí của phòng cũ, trả tiền đang giữ) rồi `requests.releaseForTransfer`
(`SeatReleaseService.afterTransferEffective`, [seat-release.service.ts:92-122](D:/FPT/FALL2026/Code/coord-1204/src/modules/requests/grant/seat-release.service.ts):
trả phần chưa dùng của quyền đang có theo `revocationBreakdown`, lý do `TRANSFER_EFFECTIVE`). Ảnh chụp `snapshot_before.commitmentsReleased`
**chỉ lưu đường thứ hai**. Xem trước (`TransferImpactService.impactOf`, dùng cho cả `POST /department-transfers/preview` và lúc ghi điều chuyển)
**chỉ tính đường thứ nhất** (`commitmentToRelease` từ `previewBeneficiaryGone`); chính chú thích `TransferImpact` ghi "Not yet counted: the commitment
that the seats of the old department give back".

Ca thật VPS — Hoàng Văn Em, điều chuyển `484936e9…` hiệu lực 07/12/2026:

| Đường | Khoản | Tiền |
| --- | --- | --- |
| Hủy Request | `2ba15e25` 500.000 + `ba1c5d40` 500.000 (cam kết `REQUEST_CANCELLED`) | 1.000.000 |
| Phần chưa dùng | `b3376ced` 625.000 × 25/31 = 504.032 · `901c8754` (dòng của Em 420.000) × 25/31 = 338.710 · `5cf1c637` 212.000 × 25/31 = 170.968 | 1.013.710 |
| Tổng | | **2.013.710** |

Màn xem trước hiện 1.000.000, màn lịch sử hiện 1.013.710 ⟹ hội đồng thấy "lệch".

**B — chuyển năm.** Số chuyển năm (`carriedOverNextYear`) đã do hệ thống tính: `YearStartCarriedOverService.carriedOverOf` chạy thử luật của lượt
01/01 cho Request **đã duyệt chi, chưa kết thúc**; có cả bản theo từng Request (`keptOfRequests`). Finance tạo/sửa phiên bản vẫn gõ được `base`
thấp hơn số này — chỉ bật cờ `belowCarriedOver` ("never a refusal", `version-figures.service.ts`, `budget.dto.ts:228-238`). Request **đang chờ**
Người duyệt chi không xuất hiện ở đâu trên màn năm sau. VPS: phần năm sau của Request đã cấp 62.005.000; của Request đang chờ Người duyệt chi
54.996.000 (biên bản ghi 55.036.000 — dữ liệu đổi sau demo).

**C — thời hạn.** `termRuleOf` ([src/core/term-limit.ts:58-63](D:/FPT/FALL2026/Code/coord-1204/src/core/term-limit.ts)) cho `K2`, `K5` `longTermAllowed: true`;
`checkNoMonths` nhận `null` là quyền không hạn. Hệ quả: định giá chỉ giữ 1 tháng năm nay, năm sau tính đủ 12 tháng
(`budgets.extension-points.ts:53`), màn hiện "Chưa tính được tổng". VPS: 50 Request `GRANT`/`GROUP_GRANT` có `term_months` null đã định giá. Chữ
"Dùng lâu dài" còn ở `analysis-facts.service.ts:89`, `budget-proposal-template.policy.ts:66`, seed `request.steps.ts`.

**D — BM-10.** `POST /budget-proposals` nhận số đề nghị + 1–10 tệp; mẫu BM-10 (`budget-proposal-template.policy.ts`) có cột *Phần mềm, Gói,
Số seat, Đơn giá/seat/tháng, Số tháng, Thành tiền, Lý do* và dòng *Tổng cộng*; ghi chú mẫu nói rõ "không đọc nội dung từng dòng". Đọc `.xlsx`
đã có mẫu ở `data-import/employee-import/preview/employee-import-xlsx.service.ts`.

**E — trần kho.** `SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 25, `WARN` 10 (`parameter-definitions-budget.types.ts:52-72`); giá trị đọc là dòng
Super Admin đã đặt, không có thì mặc định.

## 4. Thiết kế

### 4.1. A — tiền trả về khi điều chuyển

1. **Một phép tính dùng chung.** Tách phần *tính* của `SeatReleaseService.afterTransferEffective` ra một hàm đọc
   `previewReleaseForTransfer(tx, input)` (trong `requests`, công khai qua `RequestsApi`): cùng chọn quyền (`transferReleaseEndsOn`, bỏ `K1` 12
   tháng), cùng `coverageOf`, cùng `revocationBreakdown`, cùng giới hạn "không trả quá số còn giữ" mà `releaseForRequest` áp — **đọc, không khóa,
   không ghi**. `afterTransferEffective` gọi lại đúng phần tính đó rồi mới ghi. Không có công thức thứ hai.
2. `BeneficiaryGoneResult` thêm `released: { currency; amountMinor }[]` — tiền các Request bị hủy đã trả (theo tiền tệ).
3. **Xem trước** (`TransferImpact`, cả `POST /department-transfers/preview` và phản hồi ghi điều chuyển) thêm khối
   `moneyBack: { cancelledRequests: Money[]; unusedRightMonths: Money[]; total: Money[] }` — `cancelledRequests` = `commitmentToRelease` hiện có,
   `unusedRightMonths` = `previewReleaseForTransfer` với `rights` = đúng tập `TransferEffectsService` sẽ dùng (`heldOnOrBefore(seats, effectiveOn)`)
   và ngày hiệu lực của điều chuyển. **Bỏ** trường `commitmentToRelease` khỏi `TransferImpact`/DTO điều chuyển (C-8); kiểu chung với nghỉ việc (`DepartureImpact`) giữ nguyên cho nghỉ việc.
4. **Lịch sử:** ảnh chụp `TransferSnapshotBefore` thêm `requestsReleased: Money[]` (từ `released` ở bước 2); `GET /department-transfers/:id`
   thêm cùng khối `moneyBack` (`unusedRightMonths` = giá trị `commitmentsReleased` lưu trong ảnh chụp). Ảnh chụp cũ không có `requestsReleased` ⟹
   `cancelledRequests: null`, `total: null` (C-7). **Bỏ** trường `commitmentsReleased` khỏi DTO lịch sử (C-8; ảnh chụp trong DB giữ khóa cũ). IT Admin đọc bản tối giản: `moneyBack: null` (như các trường tiền khác).
5. **Kiểm chéo (T-04c):** test tích hợp: xem trước ngày D ⟹ cho điều chuyển hiệu lực ⟹ đọc lịch sử: ba dòng bằng nhau từng đồng (dữ liệu không đổi giữa hai lúc).

### 4.2. B — cam kết chuyển năm

1. **Chặn khi ghi (C-1, C-2):** tạo phiên bản (`version-creation`, cả bản dựng từ số liệu nền `version-baseline-creation`) và sửa số
   (`version-figures` patch) ⟹ nếu `base + reserve < carriedOver` của Cost Center và năm ⟹ `422 BUDGET.BELOW_CARRIED_OVER`
   (`details: { carriedOver, total, shortfall }`). Không gửi `base` ⟹ vẫn lấy bằng số chuyển năm (như nay). Cờ `belowCarriedOver`/`carriedOverShortfall`
   giữ cho trường hợp số chuyển năm tăng sau khi ghi.
2. **Khoản đang chờ (C-3):** thêm vào điểm mở rộng `CarriedOverContribution` (hoặc một điểm mới cùng kiểu, ADR-0016 — budgets không import
   requests) cách đọc `pendingCarryOf(costCenterIds, year)`; phía `requests` tính theo đúng điều kiện "đang chờ Người duyệt chi" của
   `BudgetCheckRepo.queryPending` (bước `SPEND_APPROVAL` đang mở, hoặc `AWAITING_SPEND_SUBMISSION` + `USES_RESERVE` theo các điều kiện có sẵn) và
   `budget_year = year − 1`, cộng `next_year_amount_minor`. Thêm trường `pendingCarriedOver` (Money) cạnh `carriedOverNextYear` ở phản hồi phiên
   bản (`budget.dto.ts`) và số liệu nền kỳ (`cycle.dto.ts`). Mô tả: "đang chờ Người duyệt chi, chưa tính vào số chuyển năm".
3. **Danh sách đối chiếu (chỉ đọc):** `GET /budget-cycles/{year}/carried-over?costCenterId=` (vai `FINANCE`, `SPENDING_APPROVER`; `MANAGER` chỉ Cost
   Center phòng mình) trả từng Request: `requestId`, phần mềm, gói, phòng/Cost Center, `state`, `group: APPROVED | PENDING_SPEND`, `amount`
   (APPROVED = số `keptOfRequests` của lượt 01/01; PENDING_SPEND = `next_year_amount_minor`), kèm `totals: { approved, pendingSpend }`.
   `totals.approved` **bằng** `carriedOverNextYear`, `totals.pendingSpend` **bằng** `pendingCarriedOver` của cùng Cost Center/năm. Có phân trang
   theo chuẩn danh sách của repo.

### 4.3. C — bỏ "Dùng lâu dài"

1. `termRuleOf`: `K2`, `K5` ⟹ `longTermAllowed: false`. `checkNoMonths`: `null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED` với mọi người; `undefined` ⟹
   **không lỗi**, người gọi điền mặc định (bước 2). `K4` không đổi (không hỏi tháng). `K1` năm không đổi.
1b. Request tiếp tục sử dụng: trường `longTerm: true` ⟹ `422 TERM_LONG_TERM_NOT_ALLOWED` (giữ trường trong schema, đánh dấu deprecated, để FE cũ nhận đúng mã thay vì `422 VALIDATION_ERROR`).
2. Hàm thuần `defaultTermMonths(start: BusinessDate): number = 13 − tháng(start)` ở `src/core/term-limit.ts`. Gọi ở **mọi** nơi nhận số tháng khi
   form không gửi: gửi Request cá nhân, Request nhóm (một thời hạn cho cả Request), IT đánh giá Request, Request tiếp tục sử dụng (ngày bắt đầu = ngày sau ngày kết
   thúc quyền đang có). Số tháng điền vào được **lưu** (`term_months`) và đi tiếp như số người gửi tự nhập (định giá, kiểm ngân sách, AI).
   Coder liệt kê mọi nơi gọi `checkTermMonths`/`termRuleOf` trong `PROGRESS.md` và chỉ ra chỗ điền mặc định của từng nơi.
3. Câu thông báo `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (vi/en) đổi thành "Chọn số tháng sử dụng (1–12); hệ thống không cấp quyền không
   thời hạn." Mô tả OpenAPI của `termMonths` (3 DTO) bỏ "null for a right with no end". `analysis-facts.service.ts:89` bỏ nhánh "Dùng lâu dài"
   (chỉ `K4` còn `null`, ghi "Mua một lần"). Mẫu BM-10 cột *Số tháng*: bỏ câu "Quyền dùng lâu dài tính đủ 12 tháng". Seed (`request.steps.ts`,
   fixture) không sinh Request/quyền không hạn.
4. **Migration (D12-3b)** — SQL tay, một tệp, chạy lại an toàn:
   - Request `GRANT`/`GROUP_GRANT`/`RENEWAL` kiểu cấp `K1`/`K2`/`K5`, `term_months IS NULL`, **chưa kết thúc** hoặc đã `COMPLETED` mà quyền nó tạo còn chạy ⟹ `term_months = 13 − tháng(ngày bắt
     đầu)` (C-11: ngày bắt đầu = `granted_on` của quyền nếu đã cấp, không thì ngày gửi), `next_year_amount_minor = 0`.
   - Dòng Request nhóm (`access_request_lines`) của các Request trên còn chạy mà `expected_end_date IS NULL` ⟹ `expected_end_date = 31/12` của năm
     tài chính hiện hành.
   - Quyền (`license_assignments`) đang chạy (`valid_until IS NULL`, chưa hủy/thất bại) kiểu `K1`/`K2`/`K5`, `expected_end_date IS NULL` ⟹
     `expected_end_date = 31/12` của năm tài chính hiện hành (ngày theo múi giờ tổ chức).
   - **Không** đụng cam kết năm nay đã giữ, `K4`, quyền đã kết thúc. Ghi số dòng đổi vào log migration (`RAISE NOTICE`).
   - Hệ quả mong đợi: lượt 01/01 không chuyển 12 tháng cho các quyền này; luồng hết hạn (SBF-03) xử lý chúng ở 31/12 như mọi quyền có hạn.

### 4.4. D — đọc BM-10

1. **Đọc tệp (C-10):** hàm đọc `.xlsx` theo **định nghĩa mẫu** `BUDGET_PROPOSAL_TEMPLATE` (không viết tay vị trí cột): tìm hàng tiêu đề khớp nhãn
   cột, đọc từng dòng tới dòng có nhãn `form.totalLabel`; ô số nhận số hoặc chuỗi chữ số có dấu ngăn nghìn `.`/`,`; ô công thức đọc **giá trị đã
   tính** (`result`), không có giá trị ⟹ tự tính từ các ô. **Dòng trống giữa hàng tiêu đề và dòng Tổng cộng là lỗi** (`PROPOSAL_FORM_INVALID`, lý do
   "dòng trống"). VND nguyên, không làm tròn.
2. **Kiểm (theo thứ tự, gom hết lỗi rồi trả một lần):** (a) đúng một tệp đính kèm đọc được là BM-10 — không có ⟹ `422 BUDGET.PROPOSAL_FORM_MISSING`,
   từ hai ⟹ `422 BUDGET.PROPOSAL_FORM_DUPLICATE`; (b) thiếu cột bắt buộc/ô bắt buộc trống/sai kiểu/dòng trống/số tháng ngoài 1–12 ⟹ `422 BUDGET.PROPOSAL_FORM_INVALID`
   (`details.rows[]`: hàng Excel, cột, lý do); (c) *thành tiền ≠ seat × đơn giá × tháng* ở dòng nào ⟹ `422 BUDGET.PROPOSAL_FORM_LINE_MISMATCH`
   (`details.rows[]`: hàng, kỳ vọng, trong tệp); (d) ô *Tổng cộng* ≠ cộng các dòng ⟹ `422 BUDGET.PROPOSAL_FORM_TOTAL_ROW_MISMATCH`;
   (e) *Tổng cộng* ≠ số đề nghị gõ tay ⟹ `422 BUDGET.PROPOSAL_FORM_TOTAL_MISMATCH` (`details: { formTotal, amount }`).
2b. **Cảnh báo (không chặn):** số seat của dòng > số nhân viên đang xếp vào phòng của Cost Center ngày nộp ⟹ dòng mang `warnings: ['SEATS_OVER_HEADCOUNT']` kèm số người hiện có; lưu cùng `formLines` để Finance/Người duyệt chi thấy.
3. **Áp ở:** `POST /budget-proposals`, nộp lại (`resubmission`). Không lưu gì khi có lỗi.
4. **Xem trước không lưu:** `POST /budget-proposals/form-check` `{ attachmentId, amount? }` (vai `MANAGER`) ⟹ `{ lines[], linesTotal, formTotal,
   problems[] }` — cùng hàm đọc và kiểm, để FE hiện bảng ngay khi tải tệp.
5. **Lưu:** (D12-4 thay phần "không đọc dòng" của `QĐ-111as` — dòng đọc được chỉ là bản đọc của tệp để hiện, **không** phải dòng đề xuất để duyệt/tính) migration thêm cột `budget_proposals.form_lines jsonb NULL` (các dòng đã đọc + tổng + id tệp); `GET /budget-proposals/:id` và danh sách
   trả `formLines` (đề xuất cũ: `null`). Ghi chú cuối mẫu đổi "không đọc nội dung từng dòng" ⟹ "hệ thống đọc các dòng và đối chiếu với số đề nghị".

### 4.5. E — trần kho

`SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 25 ⟹ **30**. Không đổi logic, không ghi đè giá trị Super Admin đã đặt. Cập nhật test có số 25.

### 4.7. F — trạng thái cấp quyền trong xem trước điều chuyển (FB-19)

1. Mỗi mục của `openRequestsToCancel` và `provisioningInFlight` (xem trước và phản hồi ghi điều chuyển) thêm `grantStage`. Định nghĩa lấy từ **một chỗ**
   với hàng việc cấp quyền (`requests/grant-queue/grant-queue.repo.ts`, trạng thái `WAITING`/`EXECUTING`): `WAITING` ⟹ `WAITING_GRANT`, `EXECUTING` ⟹
   `GRANTING`; Request (hoặc dòng của người đó trong Request nhóm) chưa tới bước cấp ⟹ `NOT_APPROVED`. Không viết điều kiện thứ hai — tách hàm dùng chung.
2. Thêm `grantSummary: { notApproved, waitingGrant, granting, willCancel, itCheck }` (số đếm) vào `TransferImpact`.

### 4.8. B bổ sung — chặn gửi và ký ban hành khi còn khoản chờ (FB-07)

`budget-versions` gửi (`send`) và `version-issuance` ký ban hành: trước khi ghi, đọc khoản chờ của **đúng Cost Center và năm Y của phiên bản** theo
định nghĩa C-3 (Request đang chờ Người duyệt chi, `budget_year = Y − 1`, có `next_year_amount_minor > 0`) ⟹ có ⟹ `409 BUDGET.PENDING_SPEND_DECISIONS`
(`details.requests[]`: id, phần mềm, số tiền phần năm Y). Request chờ duyệt của **chính năm Y** không chặn (chúng đi qua kiểm ngân sách như mọi Request).

### 4.6. Chấp nhận (ghi để không ai "sửa")

- Tiền trả về theo **ngày** trong tháng (`revocationBreakdown`) — giữ nguyên luật, chỉ hiện cho đủ.
- Xem trước ngày D và lịch sử có thể khác nếu giữa hai lúc có Request được duyệt/hủy hoặc quyền đổi — đúng, vì xem trước là ảnh của lúc xem.
- Request **nhóm**: phần của một người trong cam kết nhóm không tách được ở đường "Request bị hủy" (`heldToRelease` hiện cũng bỏ) — giữ; dòng
  nhóm vẫn liệt kê ở `openRequestsToCancel`.

## 5. Hành vi đúng

### 5.1. Không đổi

Luật trả tiền khi thu hồi/điều chuyển; luật lượt 01/01; kiểm ngân sách Request; `K4`; `K1` năm; cách tính seat-tháng; quyền đọc các route có sẵn.

### 5.2. Đổi

A: `moneyBack` ở xem trước/ghi/lịch sử điều chuyển thay `commitmentToRelease`/`commitmentsReleased`; ảnh chụp lưu `requestsReleased`. B: chặn `BELOW_CARRIED_OVER` khi Finance ghi; trường
`pendingCarriedOver`; route đối chiếu; chặn gửi/ký ban hành khi còn khoản chờ (`PENDING_SPEND_DECISIONS`). F: `grantStage`, `grantSummary`. C: không còn Request/quyền không hạn; mặc định số tháng; migration dữ liệu cũ. D: đọc và chặn BM-10, route
`form-check`, cột `form_lines`. E: mặc định 30 %.

### 5.3. Mã lỗi mới (FE)

`BUDGET.BELOW_CARRIED_OVER` (422), `BUDGET.PENDING_SPEND_DECISIONS` (409), `BUDGET.PROPOSAL_FORM_MISSING` · `_DUPLICATE` · `_INVALID` · `_LINE_MISMATCH` · `_TOTAL_ROW_MISMATCH` ·
`_TOTAL_MISMATCH` (422). Mỗi mã có câu vi/en trong `src/app/messages`, khai ở `http-errors` của route, có ví dụ OpenAPI.

## 6. Ví dụ nghiệp vụ (`VD-n`) — mỗi dòng ≥ 1 test, **không sửa kỳ vọng**

Giá VND chưa thuế. "Năm" = năm tài chính = năm dương lịch (`QĐ-103`). Hôm nay của test đặt bằng đồng hồ giả.

| VD | Đầu vào | Kết quả mong đợi |
| --- | --- | --- |
| **A — điều chuyển** | | |
| VD-1 | Một người ở phòng cũ có: 2 Request `GRANT` trả phí đã duyệt chi, chưa cấp (`AWAITING_EXECUTION`), mỗi Request giữ 500.000 năm 2026; 3 quyền `K2` 1 tháng cấp 01/12/2026, giá tháng 625.000, 420.000, 212.000 (cam kết 2026 còn giữ đủ); điều chuyển hiệu lực 07/12/2026, xem trước ngày 06/12 | `cancelledRequests` 1.000.000 · `unusedRightMonths` 1.013.710 (= 504.032 + 338.710 + 170.968, tức giá tháng × 25/31 làm tròn theo `releaseOnRevocation` hiện có — đúng các số VPS của ca Hoàng Văn Em) · `total` 2.013.710 |
| VD-2 | Như VD-1, cho điều chuyển hiệu lực (job hiệu lực) rồi `GET /department-transfers/:id` | `moneyBack` = đúng ba số VD-1; phản hồi **không** còn `commitmentsReleased`/`commitmentToRelease`; sổ cam kết có 2 dòng `REQUEST_CANCELLED` 500.000 và 3 dòng `TRANSFER_EFFECTIVE` |
| VD-3 | Gọi xem trước VD-1 hai lần | Hai câu trả lời bằng nhau; số dòng `budget_commitment_releases`, `access_requests.state`, audit, thông báo **không đổi** |
| VD-4 | Người chỉ có quyền `K4`, `K5` và không có Request trả phí | Ba dòng là mảng rỗng (không phải `null`) |
| VD-5 | Quyền `K1` 12 tháng (`personalCommitmentMonths = 12`) | Không có tiền ở `unusedRightMonths` cho quyền đó, ở cả xem trước và lịch sử |
| VD-6 | Lịch sử của điều chuyển ghi trước đợt này (ảnh chụp không có `requestsReleased`) | `cancelledRequests: null`, `total: null`, `unusedRightMonths` = số lưu trong ảnh chụp cũ |
| VD-7 | IT Admin đọc `GET /department-transfers/:id` | `moneyBack: null` |
| **B — chuyển năm** | | |
| VD-8 | Request `K2` 9 tháng, bắt đầu 15/06/2026, 1.000.000/tháng, **đã duyệt chi** | Năm 2026 giữ 7.000.000; `carriedOverNextYear` 2027 của Cost Center = 2.000.000; danh sách đối chiếu 2027 có 1 dòng `APPROVED` 2.000.000 |
| VD-9 | Như VD-8 nhưng **đang chờ** Người duyệt chi | `carriedOverNextYear` 2027 = 0; `pendingCarriedOver` = 2.000.000; danh sách có 1 dòng `PENDING_SPEND` 2.000.000 |
| VD-10 | VD-9 rồi Người duyệt chi duyệt | `carriedOverNextYear` = 2.000.000, `pendingCarriedOver` = 0 |
| VD-11 | VD-8; Finance tạo phiên bản 2027 `base` 1.500.000, `reserve` 0 | `422 BUDGET.BELOW_CARRIED_OVER` (`carriedOver` 2.000.000, `total` 1.500.000); không ghi gì |
| VD-12 | VD-8; Finance tạo phiên bản `base` 1.500.000, `reserve` 500.000 | Tạo được (tổng 2.000.000 = số chuyển năm) |
| VD-13 | VD-8; Finance tạo phiên bản không gửi `base` | `base` = 2.000.000 |
| VD-14 | Phiên bản 2027 đã duyệt với tổng 2.000.000; sau đó một Request khác duyệt thêm 600.000 phần năm 2027 | Không chặn gì; `belowCarriedOver` = true, `carriedOverShortfall` = 600.000 |
| VD-15 | VD-14; Finance sửa `base` của phiên bản nháp mới xuống 2.400.000 | `422 BUDGET.BELOW_CARRIED_OVER` (`carriedOver` 2.600.000) |
| VD-16 | Danh sách đối chiếu với 3 Request đã duyệt + 2 đang chờ của cùng Cost Center | `totals.approved` = `carriedOverNextYear`, `totals.pendingSpend` = `pendingCarriedOver` (cùng phản hồi phiên bản) |
| VD-17 | `MANAGER` phòng ENG đọc danh sách đối chiếu Cost Center phòng FIN | `403` mã phạm vi có sẵn của budgets (không lộ dữ liệu) |
| **C — thời hạn** | | |
| VD-18 | Gửi Request `K2` với `termMonths: null` | `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (mọi người, không chỉ nhân sự có hạn hợp đồng) |
| VD-19 | Gửi Request `K2` ngày 15/06/2026, **không** gửi `termMonths`, giá 1.000.000 | Lưu `term_months` 7; định giá 7.000.000 năm 2026; `next_year_amount_minor` 0 |
| VD-20 | Gửi Request `K2` ngày 03/12/2026, không gửi `termMonths` | `term_months` 1 |
| VD-21 | Gửi Request `K1` tháng ngày 15/06/2026, không gửi `termMonths` | `term_months` 7 (trước đây `TERM_REQUIRED`) |
| VD-22 | Gửi Request `K5` nội bộ không gửi `termMonths` ngày 01/10/2026 | `term_months` 3; tiền `NOT_APPLICABLE` như cũ |
| VD-23 | Gửi Request `K4` với `termMonths: 6` | `TERM_NOT_ASKED` như cũ; không gửi ⟹ không lỗi, `term_months` null |
| VD-24 | Request nhóm `K2` gửi 15/06/2026 (thời hạn là của **cả Request**, `groupBodySchema.termMonths`): (a) không gửi `termMonths`; (b) `termMonths: null` | (a) Request lưu `term_months` 7, mọi dòng theo thời hạn đó; (b) `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`, không tạo Request |
| VD-25 | IT đánh giá Request đặt `termMonths: null` | `TERM_LONG_TERM_NOT_ALLOWED` |
| VD-26a | Request tiếp tục sử dụng gửi `longTerm: true` | `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (route gia hạn đã ném `AccessRequestTermRefusedError`, `renewal-request-writer.service.ts:79`) |
| VD-26 | Request tiếp tục sử dụng cho quyền `K2` kết thúc 31/12/2026, không gửi tháng | Ngày bắt đầu 01/01/2027 ⟹ `term_months` 12 |
| VD-27 | Migration: Request `K2` null tháng, quyền cấp `granted_on` 10/10/2026, đang chạy, `next_year_amount_minor` 7.500.000 | Request `term_months` 3, `next_year_amount_minor` 0; quyền `expected_end_date` 31/12/2026; cam kết 2026 không đổi |
| VD-28 | Migration: quyền `K4`, quyền đã thu hồi (`valid_until` có), Request đã `COMPLETED` từ năm trước không có quyền đang chạy | Không đổi gì |
| VD-29 | Chạy migration hai lần | Lần hai đổi 0 dòng |
| VD-30 | Sau migration, số chuyển năm 2027 của Cost Center có quyền ở VD-27 | Không còn phần 12 tháng của quyền đó |
| **D — BM-10** | | |
| VD-31 | Tệp mẫu: Figma 6 × 375.000 × 12 = 27.000.000; Jira 20 × 180.000 × 12 = 43.200.000; Tổng cộng 70.200.000; số gõ 70.200.000 | Nộp được; `formLines` 2 dòng, `formTotal` 70.200.000 |
| VD-32 | Như VD-31, số gõ 70.000.000 | `422 BUDGET.PROPOSAL_FORM_TOTAL_MISMATCH` (`formTotal` 70.200.000, `amount` 70.000.000); không tạo đề xuất |
| VD-33 | Dòng Figma ghi Thành tiền 27.500.000 | `422 BUDGET.PROPOSAL_FORM_LINE_MISMATCH` chỉ hàng Excel của dòng Figma, kỳ vọng 27.000.000 |
| VD-34 | Hai dòng đúng, ô Tổng cộng 70.000.000 | `422 BUDGET.PROPOSAL_FORM_TOTAL_ROW_MISMATCH` |
| VD-35 | Chỉ đính kèm PDF | `422 BUDGET.PROPOSAL_FORM_MISSING` |
| VD-36 | Hai tệp BM-10 hợp lệ | `422 BUDGET.PROPOSAL_FORM_DUPLICATE` |
| VD-37 | `.xlsx` thiếu cột *Số seat* | `422 BUDGET.PROPOSAL_FORM_INVALID` (cột thiếu) |
| VD-38 | Ô đơn giá là chuỗi `"375.000"` | Đọc 375.000, hợp lệ |
| VD-39 | Ô Thành tiền là công thức `=C5*D5*E5` có giá trị tính sẵn | Dùng giá trị tính sẵn; không có giá trị ⟹ tự tính |
| VD-39a | Bảng có một dòng trống giữa Figma và Jira | `422 BUDGET.PROPOSAL_FORM_INVALID`, lý do dòng trống, chỉ đúng hàng Excel |
| VD-39b | Dòng Jira ghi Số tháng 13 | `422 BUDGET.PROPOSAL_FORM_INVALID` dòng Jira |
| VD-39c | Phòng có 8 người đang xếp phòng, dòng Jira 20 seat, mọi số khớp | Nộp được; dòng Jira mang cảnh báo `SEATS_OVER_HEADCOUNT` (8) |
| VD-39d | Đề xuất cho phòng mới bắt đầu 01/01 (0 người), mọi số khớp | Nộp được; mọi dòng mang cảnh báo, không lỗi |
| VD-40 | `POST /budget-proposals/form-check` với tệp VD-33 | `200`, `problems` có 1 mục dòng Figma; **không** tạo đề xuất |
| VD-41 | Nộp lại (`resubmission`) với tệp VD-32 | Cùng lỗi `PROPOSAL_FORM_TOTAL_MISMATCH` |
| **F — trạng thái cấp quyền (FB-19)** | | |
| VD-45 | Dựng ca Em trước điều chuyển: 2 Request đã duyệt chi chờ IT cấp, 1 Request IT đang cấp, 1 Request chờ trưởng phòng (đều trả phí, phòng cũ) | Xem trước: `grantSummary` = `{ notApproved: 1, waitingGrant: 2, granting: 1, willCancel: 3, itCheck: 1 }`; mỗi mục có `grantStage` đúng |
| VD-46 | Cùng dữ liệu VD-45, đọc hàng việc cấp quyền IT lọc theo người đó | Số `WAITING` = `waitingGrant` (2), số `EXECUTING` = `granting` (1) |
| **B bổ sung — chặn khi còn khoản chờ (FB-07)** | | |
| VD-47 | VD-9 (Request chờ Người duyệt chi, phần năm 2027 = 2.000.000); Finance gửi phiên bản 2027 của Cost Center đó | `409 BUDGET.PENDING_SPEND_DECISIONS`, `details.requests` có Request đó, 2.000.000 |
| VD-48 | VD-47 sau khi Người duyệt chi duyệt Request; tổng phiên bản ≥ số chuyển năm | Gửi được |
| VD-49 | Phiên bản đã duyệt; trước khi Finance ký ban hành, một Request mới vào hàng chờ Người duyệt chi có phần năm đó | Ký ban hành bị `409 BUDGET.PENDING_SPEND_DECISIONS` |
| VD-50 | Request đang chờ thuộc Cost Center **khác** | Không chặn phiên bản của Cost Center này |
| **E — trần kho** | | |
| VD-42 | Trần năm 1.000.000.000, dự phòng 300.000.000, không có giá trị Super Admin đặt | Lưu được (30 %) |
| VD-43 | Như VD-42, dự phòng 300.000.001 | Lỗi trần dự phòng có sẵn (`capPercent` 30) |
| VD-44 | Như VD-42, dự phòng 150.000.000 | Lưu được, có cảnh báo vượt 10 % như hiện nay |

## 7. Đột biến bắt buộc (`MUT-n`)

| MUT | Chỗ | Đổi | Phải chết bởi |
| --- | --- | --- | --- |
| MUT-1 | phần tính dùng chung của `afterTransferEffective`/`previewReleaseForTransfer` | xem trước dùng `today` thay ngày hiệu lực | VD-1, VD-2 |
| MUT-2 | như trên | bỏ điều kiện bỏ qua `K1` 12 tháng ở bản xem trước | VD-5 |
| MUT-3 | cộng `moneyBack.total` | chỉ cộng một trong hai dòng | VD-1 |
| MUT-4 | `previewReleaseForTransfer` | gọi hàm ghi thay hàm đọc | VD-3 |
| MUT-5 | ghi ảnh chụp `requestsReleased` | ghi `[]` | VD-2 |
| MUT-6 | chặn `BELOW_CARRIED_OVER` | `<` ⟹ `<=` | VD-12 |
| MUT-7 | chặn `BELOW_CARRIED_OVER` | so `base` thay `base + reserve` | VD-12 |
| MUT-8 | chặn khi patch | bỏ kiểm ở patch | VD-15 |
| MUT-9 | `pendingCarryOf` | `budget_year = year` thay `year − 1` | VD-9 |
| MUT-10 | `pendingCarryOf` | bỏ điều kiện bước `SPEND_APPROVAL` đang mở (đếm cả Request đã duyệt) | VD-10 |
| MUT-11 | `defaultTermMonths` | `12 − tháng` | VD-19, VD-20 |
| MUT-12 | `checkNoMonths` | cho `null` qua với người không có hạn hợp đồng | VD-18 |
| MUT-13 | Request tiếp tục sử dụng | ngày bắt đầu = hôm nay thay ngày sau ngày kết thúc | VD-26 |
| MUT-14 | kiểm dòng BM-10 | bỏ thừa số *số tháng* | VD-31, VD-33 |
| MUT-15 | kiểm tổng BM-10 | so với dòng Tổng cộng thay vì số gõ tay | VD-32 |
| MUT-16 | đọc BM-10 | bỏ qua tệp thứ hai | VD-36 |
| MUT-17 | `form-check` | lưu đề xuất | VD-40 |
| MUT-18 | đọc BM-10 | bỏ qua dòng trống thay vì báo lỗi | VD-39a |
| MUT-19 | cảnh báo seat | đổi cảnh báo thành lỗi chặn | VD-39d |
| MUT-20 | `grantStage` | `WAITING` ⟹ `GRANTING` | VD-45, VD-46 |
| MUT-21 | chặn gửi khi còn khoản chờ | bỏ kiểm ở ký ban hành | VD-49 |
| MUT-22 | chặn gửi khi còn khoản chờ | không lọc theo Cost Center | VD-50 |

Đột biến migration không chạy được bằng unit; thay bằng test tích hợp VD-27 → VD-29 (CI).

## 8. Kiểm thử

- Unit cạnh file: `term-limit.spec.ts` (VD-18 → VD-26 phần luật), policy đọc/kiểm BM-10 (VD-31 → VD-39 bằng tệp `.xlsx` sinh trong test từ
  định nghĩa mẫu), phần tính chung của tiền trả về (VD-1, VD-5), chặn chuyển năm (VD-11 → VD-15).
- Tích hợp (CI): VD-1 → VD-4, VD-6, VD-7, VD-45, VD-46 (điều chuyển đầu-cuối), VD-8 → VD-10, VD-16, VD-17, VD-47 → VD-50 (chuyển năm, chặn gửi/ký ban hành), VD-26a, VD-27 → VD-30 (migration), VD-39a → VD-39d, VD-40 → VD-41.
- `pnpm openapi:export` cập nhật `openapi.json`; test contract HTTP của các route đổi.

## 9. Ngoài phạm vi

T-04b; BL-#15, #16, #58, #87; FE; tài liệu nghiệp vụ Docs (Đ8 — điều phối viết QĐ D12 vào sổ); tài liệu API cho FE (điều phối viết sau khi đợt merge).

## 10. Việc đi kèm (điều phối)

Ghi `QĐ-137` (D12-1 → D12-5) vào sổ Docs; cập nhật BRD (`FR-2.8`, `FR-5.15…`, MF-3, MF-4, mẫu BM-10); tài liệu API `changes/` cho FE; seed làm lại
ở Đ7 (không còn quyền không hạn; ca điều chuyển có đủ hai đường tiền).

## Implementation Plan

> Phần dưới là PLAN.md và prompt giao coder của gói, ghép nguyên văn (tiêu đề hạ cấp).

### PLAN 1.2 — Đợt Đ1: số liệu khớp

> Theo [SPEC 1.2](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md). Một nhánh `feat/d1-so-lieu` từ `origin/dev`, một người code (Neon), làm **tuần tự** 7 task. Mỗi task: code ⟹ tự đọc
> diff theo SPEC ⟹ kiểm nhanh ⟹ commit ⟹ một dòng `PROGRESS.md`.

| Task | Phần SPEC | Việc | VD | Cỡ |
| --- | --- | --- | --- | --- |
| T1 | 4.5 | Trần kho mặc định 30 % | VD-42 → VD-44 | S |
| T2 | 4.3 (1–3) | Bỏ "Dùng lâu dài", mặc định số tháng, câu thông báo, chữ AI, mẫu BM-10 cột *Số tháng*, seed | VD-18 → VD-26, VD-26a | M |
| T3 | 4.3 (4) | Migration quyền/Request cũ không hạn | VD-27 → VD-30 | S–M |
| T4 | 4.1, 4.7 | Tiền trả về khi điều chuyển: phép tính chung, `moneyBack`, ảnh chụp, lịch sử; `grantStage` + `grantSummary` | VD-1 → VD-7, VD-45 → VD-46 | M |
| T5 | 4.2, 4.8 | Chuyển năm: chặn `BELOW_CARRIED_OVER`, `pendingCarriedOver`, route đối chiếu, chặn gửi/ký ban hành khi còn khoản chờ | VD-8 → VD-17, VD-47 → VD-50 | M |
| T6 | 4.4 | BM-10: đọc, kiểm, `form-check`, cột `form_lines` | VD-31 → VD-41 (gồm VD-39a → VD-39d) | M–L |
| T7 | 7, 8 | `openapi:export`, đột biến `MUT-1 → MUT-22`, `MUTATION.md`, CI đầy đủ + nightly | — | M |

#### T1 — trần kho

- `src/modules/operating-parameters/parameter-definitions-budget.types.ts`: `SHARED_POOL_RESERVE_CAP_PERCENT.default` 25 ⟹ 30.
- Sửa test đang khóa số 25 (`parameter-definitions.policy.spec.ts`, `operating-parameters-http.integration-spec.ts`, test `cycle-reserve`/`reserveShareOf`
  nếu có). Thêm VD-42 → VD-44 (unit `reserveShareOf` + test service nếu đã có mẫu).

#### T2 — thời hạn

- `src/core/term-limit.ts`: `termRuleOf` (`K2`, `K5` không còn `longTermAllowed`), `checkNoMonths` (`null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED` cho mọi người,
  `undefined` ⟹ không lỗi), hàm `defaultTermMonths(start)`. Unit spec cạnh file.
- Mọi nơi gọi `checkTermMonths`/`termRuleOf` (liệt kê trong `PROGRESS.md`): Request cá nhân, Request nhóm, IT đánh giá, Request tiếp tục sử dụng —
  điền mặc định **trước** khi định giá/lưu, ngày bắt đầu theo SPEC C-4.
- `src/app/messages/requests-need.messages.ts` câu `TERM_LONG_TERM_NOT_ALLOWED` (vi/en, giữ `rawEnDefaults` cũ + thêm câu en mới nếu cơ chế yêu cầu).
- Mô tả `termMonthsSchema` (`access-request.dto.ts`) và các DTO dùng nó.
- `analysis-facts.service.ts:89`, `budget-proposal-template.policy.ts` (cột *Số tháng*), seed (`src/cli/seed/steps/request.steps.ts`, fixture có
  Request không tháng): mọi Request trả phí/nội bộ của seed có số tháng.

#### T3 — migration

- `prisma/migrations/<timestamp>_term_no_long_term/migration.sql` theo SPEC 4.3(4); dùng múi giờ tổ chức như các migration ngày khác của repo; idempotent.
- Test tích hợp migration (mẫu: test migration có sẵn trong `test/integration/`) cho VD-27 → VD-29; VD-30 qua `YearStartCarriedOverService`.

#### T4 — tiền trả về khi điều chuyển

- `requests/grant/seat-release.service.ts` (+ policy): tách phần tính; `previewReleaseForTransfer` công khai qua `RequestsApi`; `afterTransferEffective`
  dùng lại phần tính.
- `requests/cancellation/*`: `BeneficiaryGoneResult.released`.
- `personnel/transfer-grace/transfer-impact.{service,types}.ts`, `transfer-effects.service.ts`, `transfer-snapshot.json.ts`, `transfer.mapper.ts`,
  `transfer.dto.ts`, `impact-preview.dto.ts`: khối `moneyBack`, ảnh chụp `requestsReleased`, `null` cho ảnh chụp cũ, `null` cho IT Admin.
- Test tích hợp đầu-cuối VD-1 → VD-3 (mẫu: test MF-3 có sẵn `test/flows/mf3-transfer.flow-spec.ts`, `test/integration/personnel/*transfer*`).

#### T5 — chuyển năm

- `budgets/version/version-{creation,baseline-creation,figures}.service.ts`: chặn `BUDGET.BELOW_CARRIED_OVER` (lỗi + `http-errors` + message vi/en).
- Điểm mở rộng: `budgets.extension-points.ts` + listener phía `requests` (`year-start-commitments/carried-over.listener.ts` hoặc tệp mới cạnh nó) cho
  `pendingCarryOf`; tái dùng điều kiện "đang chờ" của `spend/budget-check.repo.ts` (tách thành mảnh SQL dùng chung, không chép).
- Trường `pendingCarriedOver` ở `budget.dto.ts`, `cycle.dto.ts` và service dựng phản hồi.
- Route `GET /budget-cycles/{year}/carried-over` (controller budgets, dữ liệu qua điểm mở rộng — budgets không import requests); phạm vi `MANAGER`
  theo cơ chế phạm vi có sẵn của budgets.

#### T6 — BM-10

- Hàm đọc `.xlsx` theo `BUDGET_PROPOSAL_TEMPLATE` (đặt trong `budgets/proposal/`, tái dùng thư viện đọc của `data-import`), policy kiểm thuần
  (unit, tệp `.xlsx` dựng trong test từ định nghĩa mẫu bằng chính bộ sinh mẫu của `policies/import-template`).
- `proposal.service.ts` (gửi, nộp lại), route `POST /budget-proposals/form-check`, migration cột `form_lines`, trả `formLines` ở GET/danh sách.
- 6 mã lỗi mới + message vi/en + ví dụ OpenAPI. Ghi chú cuối mẫu.

#### T7 — khép gói

- `pnpm openapi:export`, xem `git diff --stat openapi.json` khớp các route/trường đổi.
- Chạy `MUT-1 → MUT-22` (SPEC 7) bằng unit spec cạnh file; bảng `MUTATION.md`.
- Push nhánh, `gh workflow run ci.yml --ref feat/d1-so-lieu`, nightly với SHA đủ 40 ký tự; ghi link + kết quả từng job vào `PROGRESS.md`.

### Prompt giao coder — PROMPT-NEON.md

### PROMPT cho Neon — đợt Đ1 `feat/d1-so-lieu` (SPEC 1.2, PLAN 1.2)

Bạn code đợt Đ1 "số liệu khớp giữa các màn" cho BE SaaS-Sentry (góp ý hội đồng 07/12/2026: tiền trả về khi điều chuyển, cam kết chuyển năm, bỏ
"Dùng lâu dài", đọc tệp BM-10, trần dự phòng kho).

#### Đọc trước (theo thứ tự)

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` — **SPEC 1.2** (nguồn sự thật: mục 2 quyết định, 4 thiết
   kế, 5 hành vi, 6 `VD-n`, 7 `MUT-n`). Đọc trên `origin/dev` (đã merge qua PR #198, #199) hoặc trên đĩa; **không** sửa gì trong `coord-1204`.
2. `…/d1-so-lieu-2026-12-12/PLAN.md` — **PLAN 1.2** (7 task, làm tuần tự T1 → T7).
3. `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md` (kiểm nhanh, CI, mutation), ADR-0016/0019 (điểm mở rộng,
   module không import ngược).

#### Nhánh

**Chỉ bắt đầu khi gói dọn code pha A (`chore/don-code`) đã merge vào `dev`** (Owner D12-39). `git fetch origin && git switch -c feat/d1-so-lieu origin/dev`
trong checkout BE của bạn (không dùng `coord-1204`). SPEC trích `file:line` theo `dev` trước gói dọn code: số dòng có thể lệch và vài export/trạng thái
ma đã bị xóa — tìm theo tên hàm/tệp; thấy SPEC nhắc thứ đã bị gói dọn code xóa ⟹ theo code hiện tại, ghi `D-n` nếu ảnh hưởng nghiệp vụ. Không worktree mới, không agent
con/fork, không chạy song song.

#### Skill theo bước (đọc `SKILL.md` trước khi dùng)

- Code từng task: `superpowers:executing-plans` + `superpowers:test-driven-development` (test `VD-n` trước, thấy đỏ, code, thấy xanh).
- Migration (T3, T6): skill repo `create-migration` để theo quy ước, **viết SQL tay**, kiểm bằng `pnpm prisma:validate` + typecheck; drift ở CI `quality`.
- Kiểm nhanh: skill repo `be-quick-check`.
- Trước khi báo xong mỗi task và cả gói: `superpowers:verification-before-completion`.
- Cuối gói: `agent-skills:code-review-and-quality` tự đọc lại diff theo SPEC.

#### LUẬT CỨNG

1. **Không đổi hành vi nghiệp vụ ngoài SPEC mục 5.2.** Thấy chỗ "nên sửa" ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, giữ hành vi cũ.
2. **Một phép tính, không hai:** tiền trả về khi điều chuyển (T4) và "đang chờ duyệt chi" (T5) phải **dùng lại** code tính hiện có (tách hàm), không
   viết công thức thứ hai. Tách hàm ⟹ liệt kê mọi kiểm của code cũ (điều kiện bỏ qua `K1` 12 tháng, `transferReleaseEndsOn`, giới hạn số còn giữ,
   tham chiếu chống trả hai lần, điều kiện "đang chờ" `QĐ-117k`) trong commit message và chỉ ra chỗ code mới giữ nó.
3. **Mỗi `VD-n` thành ≥ 1 test** (tên test bắt đầu `VD-n`). **Không sửa kỳ vọng `VD-n`** để test xanh — lệch (kể cả lệch một đồng) ⟹ dừng task
   đó, ghi `PROGRESS.md` số thật code ra và lý do, báo điều phối.
4. Unit spec đặt **cạnh file** nó test; test lỗi kiểm **mã lỗi** (`code`), không chỉ HTTP status.
5. **Không nới** test/gate/manifest/ngưỡng để xanh. Test cũ khóa hành vi mà SPEC đổi (số 25 %, `null` = dùng lâu dài, "never a refusal") được
   **sửa theo SPEC**, ghi tên test + lý do trong commit. Không xóa test nào khác. Task hỏng ⟹ lưu patch WIP, khôi phục file của task, **không** commit code đỏ.
6. Module không import ngược (budgets **không** import requests/personnel; dùng điểm mở rộng như `CarriedOverContribution`). `pnpm arch:check` phải sạch.
7. Tự đọc `git diff` các file nghiệp vụ và đối chiếu từng mục SPEC trước khi đánh dấu task xong; không báo xong khi còn phần dở.
8. **Không** chạy trên máy: `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed. Kiểm nhanh theo thứ tự:
   `pnpm typecheck` → `pnpm lint` (file đã sửa) → `pnpm arch:check` → `pnpm rules:check` → `pnpm test:gates` → `pnpm openapi:export`
   + `git diff --stat openapi.json` → `pnpm jest <file spec đã sửa>`. Test tích hợp viết đủ nhưng chạy trên CI.
9. Push **chỉ** nhánh `feat/d1-so-lieu`; CI đầy đủ `gh workflow run ci.yml --ref feat/d1-so-lieu` sau commit cuối; nightly
   `gh workflow run nightly.yml -f ref=<SHA đủ 40 ký tự>`. **Không** mở PR, **không** push/merge `dev`/`main`.
10. **Không bao giờ** in, ghi file hay commit secret; không đọc `.env`.
11. **Chạy một mình qua đêm:** cần chọn ⟹ chọn phương án an toàn nhất khớp SPEC, ghi `OVERNIGHT-DECISIONS.md` (quyết định, lý do, cách đảo lại) rồi
    làm tiếp. Chỉ dừng khi: phải xóa test/code chưa được duyệt, đổi nghiệp vụ ngoài SPEC, lệch `VD-n`, push `dev`/`main`, thao tác phá dữ liệu ngoài
    migration của SPEC.
12. Phiên bản: **SPEC 1.2 / PLAN 1.2 / PROMPT 1.2**; mọi ghi chú tham chiếu đúng số này.
13. Kill tiến trình chỉ theo PID, không `taskkill /IM node.exe`.
14. **SOLID cho API (Owner 12/12):** route mới làm một việc (`form-check`, danh sách đối chiếu là route riêng); **không** nhồi thêm luồng vào route có sẵn đang gánh nhiều luồng; bỏ trường cũ đúng như SPEC C-8, không giữ song song.
15. Commit bằng git identity của bạn; **không** dòng co-author/attribution AI; message `feat(…)`, `fix(…)`, `refactor(…)`. Mô tả OpenAPI và message
    lỗi không chứa mã nội bộ (`QĐ-`, `D12-`, `VD-`, `T-`).

#### Đột biến (`MUT-n`)

Ở T7, chạy 22 `MUT-n` của SPEC mục 7: sửa tạm đúng chỗ, chạy unit spec cạnh file, khôi phục bằng `git checkout -- <file>`. Không tạo nhánh tạm,
không đẩy đột biến lên CI. Sống sót ⟹ thêm test tới khi chết; **không** sửa code sản phẩm cho khớp. Đột biến chỉ test tích hợp bắt được ⟹ ghi
"chỉ CI" và thêm unit nếu tách được. Bảng `MUT-n → chết/sống → test` ở `MUTATION.md`.

#### Báo cáo

Ghi trong nhánh của bạn, thư mục `docs/reviews/packages/d1-so-lieu-2026-12-12/`:

- `PROGRESS.md`: mỗi task một dòng (task, commit, lệnh đã chạy, kết quả, nợ test) + danh sách nơi gọi `checkTermMonths` (T2).
- Cuối gói: tóm tắt, link run CI + nightly và kết quả từng job, bảng `VD-n → test`, `MUTATION.md`, mục `D-n cần Owner`, câu "Full test chỉ chạy
  trên CI GitHub". Không tuyên bố xanh khi chưa có run CI sau commit cuối. Báo ngắn vào `D:/FPT/FALL2026/NOTE MD/logs.txt`.
