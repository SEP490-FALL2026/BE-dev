# SPEC — Dự phòng kho dùng chung: sửa sau khóa kỳ, Chuyển hai chiều phòng ↔ kho, ngưỡng % (05/12/2026)

| Mục | Giá trị |
| --- | --- |
| Nguồn yêu cầu | Owner 05/12 tối, ghi chú `NOTE MD/shared-pool-budget-gaps-2026-12-05.md` + 5 câu trả lời trong chat điều phối lượt 8 |
| Gốc code | `origin/dev` `6831c3448` (đọc 05/12 ~22:30) |
| Quyết định bị sửa | `QĐ-122g` (khóa dự phòng kho khi hết hạn nộp), `QĐ-111ag` + `QĐ-122b` (chỉ *Chuyển* giữa phòng), `QĐ-103z` (dự phòng là số kiểm soát) — Docs ghi QĐ mới sau merge (mục 8) |
| Cỡ | M: 1 migration (ràng buộc CHECK), `src/modules/budgets/**`, 2 tham số vận hành, OpenAPI |
| Không thuộc | FE/Mobile (không chờ — mô tả API đủ), seed (không đổi), đề nghị *Chuyển* của trưởng phòng (`BudgetAdjustmentRequest`) với kho |

## 1. Vì sao

- **V1.** Sau hạn nộp, Finance dựng phiên bản từng phòng; tổng các phòng vượt `Trần − Dự phòng kho` thì Finance chỉ còn cách cắt số phòng, vì dự phòng
  kho bị khóa cùng Trần (`cycle.policy.ts:153` trả `LOCKED` cho mọi thay đổi).
- **V2.** Giữa năm, khi rà soát thấy kho sắp hết dự phòng, Finance không có cách lấy tiền của phòng còn dư bù cho kho (hoặc trả phần kho dư cho phòng
  thiếu): `budget_adjustments_kind_check` chỉ cho `TRANSFER` giữa hai Cost Center; kho vượt dự phòng chỉ có cảnh báo
  (`budget-review-pool-watch.service.ts`).
- **V3.** Không có giới hạn tỷ lệ dự phòng kho so với Trần (chỉ `0 ≤ dự phòng ≤ Trần`).

## 2. Owner đã chốt (05/12)

| # | Quyết định |
| --- | --- |
| O-1 | Sau khi kỳ khóa, Finance **vẫn sửa được dự phòng kho** (bắt buộc lý do, audit) **tới khi phòng cuối cùng được duyệt**: mọi phòng hoạt động của năm đều có phiên bản `APPROVED_AWAITING_ISSUE` hoặc `APPROVED`. Trần năm và hạn nộp vẫn khóa như cũ. |
| O-2 | *Chuyển* **hai chiều** giữa phòng và kho, chỉ Finance, kèm lý do, ký mã email như *Chuyển* hiện có. Phòng → kho: phòng nguồn giữ sàn dự kiến cuối năm như *Chuyển* thường. Kho → phòng: **không rút kho xuống dưới số kho đã tiêu**. |
| O-3 | Ngưỡng dự phòng kho / Trần: **> 10 % cảnh báo** (vẫn lưu), **> 25 % chặn**; hai ngưỡng là tham số vận hành, Super Admin đổi được. |

## 3. Mô hình

- **Dự phòng kho hiệu lực** = số Finance nhập ở kỳ (`budget_cycles.shared_pool_reserve_minor`, null ⟹ 0)
  \+ Σ *Chuyển* vào kho đã duyệt − Σ *Chuyển* ra kho đã duyệt của năm. Không ghi đè cột của kỳ; giống ngân sách phòng = phiên bản + các lần *Chuyển*.
  Nếu kỳ chưa nhập dự phòng (null) và chưa có *Chuyển* kho nào ⟹ hiệu lực vẫn là null (giữ hành vi "không có dự phòng" hiện nay).
- Mọi chỗ đang đọc dự phòng để tính toán đọc **số hiệu lực**: phép kiểm Trần khi gửi phiên bản, phần chưa phân bổ của *Chuyển*, cảnh báo kho vượt dự
  phòng, ảnh chụp rà soát quý, bảng ngân sách, gói ngân sách, `available` của kỳ.
- Hai loại điều chỉnh mới (cùng bảng `budget_adjustments`, cùng luồng mã email của `TRANSFER`):

| `kind` | `fromCostCenterId` | `toCostCenterId` | Sàn |
| --- | --- | --- | --- |
| `TO_SHARED_POOL` | phòng nguồn (bắt buộc) | null | như `TRANSFER`: số cơ sở hiệu lực sau chuyển ≥ dự kiến cuối năm (`BELOW_FORECAST_FLOOR`), không quá số cơ sở (`OVER_BASE`) |
| `FROM_SHARED_POOL` | null | phòng nhận (bắt buộc) | số tiền ≤ dự phòng kho hiệu lực − số kho đã tiêu (`OVER_POOL_REMAINING`) |

- **Số kho đã tiêu** = `SharedPoolLineFactsService.yearFigures(year).unallocatedMinor` (lũy kế bốn dòng con, **chỉ tháng đã kết thúc**). Tháng đang chạy
  chưa tính — giới hạn đã biết; rút quá tay thì cảnh báo kho vượt dự phòng vẫn báo Finance như hiện nay.
- `transferReason` và `requestId` **không** dùng với hai loại kho (422).
- Ngưỡng %: so **số Finance nhập** ở kỳ với Trần (không áp cho *Chuyển* kho — mỗi lần đã ký mã). Cảnh báo khi `reserve × 100 > ceiling × warn`; chặn khi
  `reserve × 100 > ceiling × cap` (bằng ngưỡng là hợp lệ). Áp khi tạo kỳ và mọi lần sửa dự phòng (Nháp, Mở, sau khóa).

## 4. Hành vi API

| Route | Thay đổi |
| --- | --- |
| `POST /v1/budget-cycles` | Thêm chặn `422 BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP` (details: `percent`, `capPercent`). |
| `PATCH /v1/budget-cycles/:year` | Kỳ `LOCKED`: chỉ nhận `sharedPoolReserve` (+ `reason` bắt buộc). Đổi Trần, hạn nộp, hạn duyệt, ưu tiên khi khóa ⟹ `409 BUDGET_CYCLE.LOCKED` như cũ. Mọi phòng đã duyệt ⟹ `409 BUDGET_CYCLE.LOCKED`. Thiếu lý do ⟹ `422 BUDGET.CYCLE_REASON_REQUIRED`. Dự phòng hiệu lực mới làm tổng phiên bản đang tính (gửi, trả về sửa, đã duyệt chờ ban hành, đã duyệt, kèm *Chuyển*) vượt `Trần − dự phòng hiệu lực` ⟹ `409 BUDGET_CYCLE.RESERVE_OVER_ALLOCATION` (details: `allocated`, `available`). Ngưỡng chặn như POST. Audit `BUDGET_CYCLE.UPDATED` (before/after/reason) như hiện có. |
| `GET /v1/budget-cycles/:year` (+ danh sách) | Thêm `sharedPoolReserveEffective` (chuỗi tiền hoặc null), `sharedPoolTransferred` (chuỗi tiền có dấu: + vào kho, − ra kho), `reserveShareWarning` (bool), `reserveEditable` (bool: Finance còn sửa được dự phòng hôm nay). `available` = Trần − dự phòng **hiệu lực**. `sharedPoolReserve` giữ là số đã nhập. |
| `POST /v1/budget-adjustments/confirmation-challenges` + `POST /v1/budget-adjustments` | `kind` nhận `TRANSFER`, `TO_SHARED_POOL`, `FROM_SHARED_POOL`; `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` vẫn `KIND_RETIRED`. Lỗi mới `422 BUDGET_ADJUSTMENT.OVER_POOL_REMAINING` (details: `poolRemaining`, `poolSpent`). Sai hình dạng (thiếu/thừa bên phòng, có `transferReason`) ⟹ `422 BUDGET_ADJUSTMENT.INVALID_SHAPE`; có `requestId` ⟹ `422 VALIDATION_ERROR`. |
| `GET /v1/budget-adjustments` | Bản ghi kho trả `fromCostCenter`/`toCostCenter` = null ở bên kho; mô tả field nói rõ. |
| Bảng ngân sách, gói ngân sách, số liệu kho rà soát | Dự phòng và `overReserve`/`sharedPoolOverReserve` theo số hiệu lực. |

Thông báo: *Chuyển* kho báo trưởng phòng của bên phòng và Người duyệt chi bằng **mã thông báo mới** `BUDGET_ADJUSTMENT_TO_POOL` / `BUDGET_ADJUSTMENT_FROM_POOL` (tham số `adjustmentId`, `year`, `costCenterId`): "Finance đã chuyển ngân sách năm {year} từ Cost Center {costCenterId:name} sang kho dùng chung" / "... từ kho dùng chung sang Cost Center {costCenterId:name}". Không dùng `BUDGET_ADJUSTMENT_TRANSFERRED` (mẫu chữ của nó cần cả hai Cost Center). Bên kho không có người nhận. Phòng nguồn của `TO_SHARED_POOL` được kiểm ngưỡng ngân sách khi số cơ sở giảm, như phòng nguồn của `TRANSFER` (`watchSourceBase`).

## 5. Ví dụ nghiệp vụ (`VD-n`) — coder biến thành test, không sửa kỳ vọng

Bối cảnh chung (trừ khi ghi khác): năm `Y`, 4 phòng ENG/FIN/DES/ITO, Trần `2.000.000.000`, dự phòng kho nhập `200.000.000`, tham số mặc định 10 % / 25 %.

| # | Bối cảnh | Hành động | Kết quả đúng |
| --- | --- | --- | --- |
| VD-1 | Kỳ đã khóa; phiên bản đang tính tổng `1.750.000.000`; DES chưa được duyệt | Finance PATCH dự phòng `150.000.000`, lý do "Cân lại sau khi các phòng xin" | 200; `sharedPoolReserve` = `150.000.000`; audit `BUDGET_CYCLE.UPDATED` có before `200.000.000`, after `150.000.000`, lý do |
| VD-2 | Như VD-1 | PATCH dự phòng `260.000.000` (tổng 1,75 tỷ > 2 tỷ − 0,26 tỷ = 1,74 tỷ) | 409 `BUDGET_CYCLE.RESERVE_OVER_ALLOCATION`; DB không đổi |
| VD-3 | Như VD-1 | PATCH dự phòng `150.000.000` không lý do | 422 `BUDGET.CYCLE_REASON_REQUIRED` |
| VD-4 | Như VD-1 | PATCH Trần `2.100.000.000` kèm lý do | 409 `BUDGET_CYCLE.LOCKED` (không đổi) |
| VD-5 | Kỳ khóa; cả 4 phòng có phiên bản `APPROVED_AWAITING_ISSUE` hoặc `APPROVED` | PATCH dự phòng `150.000.000` kèm lý do | 409 `BUDGET_CYCLE.LOCKED`; GET kỳ trả `reserveEditable = false` |
| VD-6 | Tạo kỳ Trần `2.000.000.000` | dự phòng `200.000.000` / `220.000.000` / `500.000.000` / `520.000.000` | 201 cảnh báo false / 201 cảnh báo true / 201 cảnh báo true / 422 `RESERVE_OVER_SHARE_CAP` |
| VD-7 | Kỳ khóa, ENG `APPROVED` cơ sở `600.000.000`, dự kiến cuối năm `550.000.000`; kho đã tiêu `190.000.000` | Finance *Chuyển* `TO_SHARED_POOL` `30.000.000` từ ENG, ký mã | 201; ENG cơ sở hiệu lực `570.000.000`; dự phòng hiệu lực `230.000.000`, `sharedPoolTransferred` `+30.000.000`; phần chưa phân bổ không đổi |
| VD-8 | Như VD-7 | `TO_SHARED_POOL` `60.000.000` từ ENG (sau chuyển 540 tr < sàn 550 tr) | 422 `BUDGET_ADJUSTMENT.BELOW_FORECAST_FLOOR` |
| VD-9 | Dự phòng hiệu lực `200.000.000`, kho đã tiêu (tháng đã kết thúc) `80.000.000` | `FROM_SHARED_POOL` sang DES `120.000.000` / `120.000.001` | 201 (hiệu lực còn `80.000.000`) / 422 `OVER_POOL_REMAINING` (`poolRemaining` `120.000.000`) |
| VD-10 | DES chưa có ngân sách năm `Y`, không có phiên bản đang gửi/đang quyết, không có đề xuất mở (điều kiện như `TRANSFER` vào phòng chưa có ngân sách) | `FROM_SHARED_POOL` `50.000.000` sang DES | 201; DES có phiên bản nguồn `ADJUSTMENT` cơ sở `50.000.000` (như `TRANSFER` vào phòng chưa có ngân sách) |
| VD-11 | Bất kỳ | `TO_SHARED_POOL` có `toCostCenterId`; `FROM_SHARED_POOL` thiếu `toCostCenterId`; loại kho có `transferReason`; loại kho có `requestId` | 422 `INVALID_SHAPE` ×3; 422 `VALIDATION_ERROR` |
| VD-12 | Sau VD-7 (dự phòng hiệu lực 230 tr ⟹ còn cho các phòng `1.770.000.000`) | Finance gửi phiên bản mới của DES làm tổng các phòng `1.775.000.000` / `1.765.000.000` | 409 `BUDGET_VERSION.OVER_CEILING` / 201 (phép kiểm dùng dự phòng **hiệu lực**, không dùng 200 tr đã nhập) |
| VD-13 | Kho đã tiêu `210.000.000` trên dự phòng nhập `200.000.000` | Sau VD-7 | bảng ngân sách và số liệu kho: `overReserve` từ true ⟹ false |
| VD-14 | Bất kỳ | `kind` = `SUPPLEMENT` / `RETURN` / `CEILING_REDUCTION` | 422 `KIND_RETIRED` như cũ |
| VD-15 | IT Admin hoặc trưởng phòng | PATCH dự phòng sau khóa; tạo `TO_SHARED_POOL` | 403 như route hiện có |

Số tiền trong `VD-n` là **chính xác ở test unit** của luật thuần (`judgeAdjustment`, `reserveShareOf`, `planCycleChange`, `effectiveReserveOf`). Test integration được đổi số cho khớp dữ liệu dựng được (dự kiến cuối năm, số kho đã tiêu) nhưng phải chạm **đúng biên** của ví dụ (bằng biên ⟹ qua, vượt 1 đồng ⟹ lỗi).

## 6. Đột biến bắt buộc (`MUT-n`) — coder chạy + bịt bằng test; điều phối tự chạy lại 3–5

| # | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-1 | Bỏ điều kiện "mọi phòng đã duyệt" khi sửa dự phòng sau khóa | VD-5 |
| MUT-2 | Phép kiểm Trần khi gửi phiên bản dùng dự phòng nhập thay vì hiệu lực | VD-12 |
| MUT-3 | Sàn `FROM_SHARED_POOL` dùng `>=` thay `>` (hoặc bỏ số đã tiêu) | VD-9 |
| MUT-4 | Bỏ kiểm `RESERVE_OVER_ALLOCATION` khi sửa dự phòng sau khóa | VD-2 |
| MUT-5 | So ngưỡng chặn bằng tham số cảnh báo | VD-6 |
| MUT-6 | `TO_SHARED_POOL` không trừ số cơ sở hiệu lực của phòng nguồn | VD-7, VD-12 |

## 7. Ảnh hưởng

- **Seed v6:** không đổi. Seed tạo kỳ với dự phòng 5 % và 10 % (≤ ngưỡng cảnh báo), *Chuyển* seed dùng `TRANSFER`; đọc `status` của kỳ — field thêm
  không phá. Điều phối thêm vào review seed: dự phòng mỗi kỳ ≤ 10 % Trần.
- **Gói audit trước demo (G1):** MF4-H-008 đổi kết quả đúng ("Trần khóa; dự phòng sửa được tới khi mọi phòng duyệt"); thêm ca VD-1, VD-5, VD-7, VD-9.
  Gói audit chạy sau khi gói này merge.
- **Test hiện có phải sửa (đúng theo quyết định mới, không nới):** `cycle.policy.spec.ts` ca "khóa từ chối dự phòng", các integration `budget-cycle-*`,
  `mf4-budget.flow-spec.ts` nếu có ca sửa dự phòng sau khóa — mỗi chỗ sửa ghi `QĐ` mới trong tên ca.

## 8. Tài liệu (điều phối làm sau merge)

QĐ mới trong `Docs/Decisions/project-decisions.md` (sửa `QĐ-122g`, `QĐ-111ag`, `QĐ-122b`, `QĐ-103z`; ghi O-1…O-3); BRD 5.5 (`FR-5.15`…`FR-5.18`) và 3.1
hàng Dashboard Tài chính; `MF-4` §4.3 (B3' khóa) + sơ đồ; mô tả API `docs/api-integration`. Không thêm dòng nợ nếu xong; phần "tháng đang chạy chưa tính
vào số kho đã tiêu" ghi vào `post-demo/BACKLOG.md`.
