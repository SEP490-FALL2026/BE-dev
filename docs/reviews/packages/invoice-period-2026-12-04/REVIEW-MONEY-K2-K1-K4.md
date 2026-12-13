# Review nghiệp vụ tiền — K2 (kho seat dùng chung), K1/K4, khoản cam kết qua năm

- Ngày: 04/12/2026 · Reviewer: Opus (độc lập, chỉ đọc) · Code: `origin/main` = `86d075778` (git archive, không checkout)
- Luật: BRD §5.5 (`FR-5.1`, `FR-5.2`, `FR-5.3`, `FR-5.4`, `FR-5.8`, `FR-5.8a`, `FR-5.13`, `FR-5.15`), `project-decisions.md` (`QĐ-89a`, `QĐ-103k`, `QĐ-103r`, `QĐ-104a`, `QĐ-104c`, `QĐ-104i`, `QĐ-106c`, `QĐ-111j`, `QĐ-111k`, `QĐ-114w`, `QĐ-115l`, `QĐ-116ac`, `QĐ-116ad`, `QĐ-116ak`, `QĐ-116av`, `QĐ-117l`, `QĐ-120b`)
- Không chạy test, không sửa code/tài liệu, không commit.

## Skill đã đọc/dùng

| Skill | Mục đích |
| --- | --- |
| `agent-skills:code-review-and-quality` | Khung review 5 trục, nhãn mức Critical/Important/Minor, "lead with what matters" |
| `agent-skills:source-driven-development` | Thực hành ngành phải có URL + trích; chỗ không có nguồn ghi **CHƯA KIỂM CHỨNG** |
| `superpowers:verification-before-completion` | Mọi khẳng định về code có `file:line` đã đọc trong phiên này; không khẳng định test pass (không chạy test) |

Mapping: bảng chọn skill của workspace cho "Review trước khi Owner duyệt" + nhạy cảm tiền gợi ý thêm `security-and-hardening`/`doubt-driven-development`; Owner/điều phối giao đúng 3 skill trên nên không gọi thêm.

---

## 0. Tóm tắt kết luận

| Câu | Kết luận ngắn |
| --- | --- |
| 1. Mô hình K2 có đúng thực tế? | **Đúng hướng** — là *chargeback theo đơn giá (unit rate) + phần còn lại giữ ở trung tâm (showback)*, khớp kiểu "giữ chi phí dùng chung ở ngân sách trung tâm" của FinOps mức đầu. Nhưng có **2 lệch có hệ thống** phải nói thẳng với hội đồng: (a) phòng dùng K2 **không bao giờ chịu thuế không khấu trừ/tỷ giá/phí thẻ**, phòng dùng K1 thì chịu ⟹ bất đối xứng; (b) chênh lệch kho **không bao giờ true-up về phòng**, chỉ sửa *về sau* bằng cách IT cập nhật giá dòng. Cả hai là chủ ý theo BRD, không phải bug, nhưng cần câu trả lời sẵn. |
| 2. Số học trong code | Theo năm, khi giá dòng không đổi và kỳ không vắt năm: Σ seat-tháng phòng + seat-tháng không Cost Center + *Chi phí seat Trống* + *Chênh lệch hóa đơn kho* ≈ Σ hóa đơn K2 (chỉ lệch làm tròn vài đồng). **Vỡ đẳng thức** ở 3 đường hiện tại: sửa giá dòng giữa kỳ (I-1), hóa đơn kỳ tháng có mốc trả ≠ ngày 1 (I-2), gói năm trả trước vắt qua năm / Finance xác nhận khác năm kỳ dịch vụ (I-3). Mua thêm seat giữa kỳ: số kỳ vọng tính đúng cùng quy ước ngày với seat-ngày. Đổi giá/đổi chu kỳ: cam kết K2 **không kẹt** (tự giải phóng cuối tháng + quét cuối năm). |
| 3. K1/K4 | **Đúng luật và hợp thực tế**: hóa đơn trừ cam kết theo tiền hàng chưa thuế, thực chi = tiền hàng + thuế không khấu trừ, phần chênh tự trừ thêm vào *còn lại*, hóa đơn không qua kiểm tra ngân sách, ngân sách được âm. GTGT khấu trừ để cột riêng. Điểm yếu nhỏ: phần dư cam kết K1/K4 (hóa đơn thấp hơn cam kết) nằm *Đang giữ* tới khi Finance giải phóng tay, và danh sách cam kết không có bộ lọc "Request đã kết thúc mà còn giữ". |
| 4. Cam kết qua năm | **Đúng code**: khoản 01/01 tự tạo, kể cả khi năm mới chưa có ngân sách (gắn vào phiên bản khi duyệt). **Có hiển thị trước**: màn *số liệu nền* (`baseline`) cho cả trưởng phòng (phòng mình) lẫn Finance có `carriedOverNextYear` — tính bằng *chạy thử đúng luật của lượt 01/01* — và cờ đỏ khi phiên bản < số mang sang. Không phải phát hiện. Thiếu nhỏ: trưởng phòng chỉ thấy **tổng**, không thấy danh sách Request tạo nên số đó. |

Số phát hiện: **Critical 0 · Important 4 · Minor 5 · Nit 1**.

---

## 1. Mô hình K2 so với thực hành ITFM/FinOps

### 1.1 Mô hình đang có (đã đối chiếu code)

- **Phòng chịu theo seat-tháng, không chờ hóa đơn.** Job seat-tháng tính từng thuê bao cho tháng đã kết thúc, chia theo ngày giữ seat × giá tháng của dòng, gắn phòng theo lịch sử xếp phòng của người giữ: `src/modules/budgets/seat-month/seat-month.policy.ts:53-76` (`splitSeatMonth`), `seat-month-plan.policy.ts:193-219` (`planSeatMonth`), `seat-month-subscription.service.ts:80-129`. Cam kết của Request bị trừ đúng phần seat-tháng, chỉ khi Cost Center của tháng trùng Cost Center của cam kết (`seat-month.policy.ts:82-100`).
- **Hóa đơn K2 vào kho, không vào phòng.** `bookPurchaseInvoice` trả `SUBSCRIPTION` khi có `subscriptionId` (`src/modules/budgets/budget/invoice.policy.ts:102`); xác nhận hóa đơn truyền `subscriptionId` cả cho hóa đơn nâng seat của Request (`src/modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:203`) và bỏ `chargedCostCenterId` khi là kho (`:210`). Thực chi phòng (`spentOf`) chỉ cộng hóa đơn có Cost Center/cam kết, phân bổ K1, phí lô K4 và seat-tháng (`src/modules/budgets/budget/invoice.repo.ts:245-282`) — hóa đơn K2 không có hai trường đó nên không vào phòng.
- **Chênh lệch hóa đơn kho** = (tiền hàng + thuế không khấu trừ) − số kỳ vọng; ngưỡng 5 % so **tiền hàng chưa thuế** (`QĐ-120b`): `src/modules/requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.policy.ts:214-243`.
- **Chi phí seat Trống** = (seat-ngày đã trả theo sổ − seat-ngày đã gán) × giá ÷ số ngày tháng, chặn dưới 0: `src/modules/budgets/shared-pool-line/shared-pool-line.policy.ts:170-210`. Dự phòng kho so lũy kế 4 dòng con, vượt ⟹ thông báo `BUDGET_SHARED_POOL_OVER_RESERVE` (`src/modules/budgets/review/budget-review-pool-watch.service.ts:48-75`).

### 1.2 So với thực hành ngành (có nguồn)

| Điểm | Thực hành | Hệ thống | Đánh giá |
| --- | --- | --- | --- |
| Showback vs chargeback | FinOps Foundation: *"The primary difference between showback and chargeback is the formality…"*; *"Chargeback is not always required in every organization."* — <https://www.finops.org/framework/capabilities/invoicing-chargeback/> | Phòng: chargeback seat-tháng (trừ ngân sách thật). Kho: showback | Hợp lệ — mô hình lai là phổ biến |
| Giữ chi phí dùng chung ở trung tâm | FinOps (Allocation): mức đầu thường *"adopt an 'informed ignore' approach where a business decision is explicitly made to centrally budget for shared cost items"*; KPI *"Percentage of costs that cannot be categorized and allocated directly"* — <https://www.finops.org/framework/capabilities/allocation/> | *Chưa phân bổ — kho dùng chung* + *Dự phòng kho dùng chung* do Finance đặt | **Khớp đúng** "ngân sách trung tâm cho chi phí dùng chung" có chủ ý; tỷ lệ seat Trống 10 % là KPI chưa phân bổ |
| Đối chiếu tổng với hóa đơn | FinOps: *"Validate chargeback data aligns with costs expected from invoice plus any added costs"*; *"Work with Finance to validate … invoice on a monthly basis, including expected costs, discounts, tax, credits"* — cùng trang Invoicing & Chargeback | Có số kỳ vọng từng hóa đơn + ngưỡng 5 % + `SBF-11a`; chi tiết kho có `invoicedMinor`/`allocatedMinor`/idle/variance theo thuê bao-tháng (`shared-pool-line-facts.service.ts:264-301`) | Khớp; **thiếu** một dòng đối chiếu tổng cấp công ty (I-3) và **không ghi được credit memo** (M-1) |
| True-up về phòng | FinOps: *"Execute on any necessary true-up entries after billing data is finalized to ensure cost to each department is accurate"* — cùng trang | **Không** true-up về phòng; chênh lệch ở lại kho, sửa về sau qua giá dòng | **Khác thực hành mức trưởng thành** — là lựa chọn đơn giản hóa có chủ ý (BRD `FR-5.2`(1), `QĐ-104c`). Phải nói rõ với hội đồng (xem Q1, Q2 ở §5) |
| Chi phí trả trước nhiều kỳ | Kế toán VN: TK 242 *"theo dõi các khoản chi phí đã chi trả nhưng liên quan đến nhiều kỳ kế toán"*, phân bổ dần vào chi phí từng kỳ (nguồn thứ cấp MISA, đề cập TT 200 → TT 99/2025 đổi tên *Chi phí chờ phân bổ*) — <https://amis.misa.vn/24041/tai-khoan-242/>, <https://amis.misa.vn/254811/tai-khoan-242-theo-thong-tu-99/> | Seat-tháng chính là phân bổ dần gói năm trả trước theo tháng — **đúng tinh thần TK 242**; nhưng không có dòng "trả trước chưa phân bổ" để đối chiếu tổng (I-3) | Khớp về bản chất; văn bản gốc TT 99 **CHƯA KIỂM CHỨNG** trực tiếp |
| Đơn giá nội bộ "đủ chi phí" (fully loaded, gồm thuế/phí) | **CHƯA KIỂM CHỨNG** — không tìm được trang TBM Council/Apptio nêu rõ cách xử lý under/over-recovery; bài Apptio chỉ nói *"big true-ups at the end of the month, particularly if they're not defensible"* — <https://www.apptio.com/blog/it-cost-recovery-when-good-better-perfect/> | Giá dòng là giá **chưa thuế**; thuế không khấu trừ của K2 luôn vào kho | Xem I-4 |

### 1.3 Ai chịu chênh lệch hóa đơn kho, có ai "ôm" mãi không?

| Nguồn chênh | Đi đâu (code) | Ai chịu cuối cùng |
| --- | --- | --- |
| Tỷ lệ theo ngày của hãng khác quy ước lịch tháng | Variance, tháng Finance xác nhận | Công ty (dòng kho), vĩnh viễn — nhỏ |
| Tỷ giá USD/VND, phí thẻ | Variance; > 5 % tiền hàng ⟹ `SBF-11a`, đóng bằng *Chênh tỷ giá/phí thẻ — đã cập nhật giá dòng* | Kỳ này: công ty. Kỳ sau: phòng, **nếu** IT cập nhật giá dòng (nhưng xem I-1) |
| Thuế nhà thầu nước ngoài (TNDN nộp thay, GTGT không khấu trừ) | Variance (không tính ngưỡng — `QĐ-120b`) | **Công ty, vĩnh viễn, có hệ thống** (≈ 5 % mỗi hóa đơn T2) — I-4 |
| Credit của hãng | Chỉ khi hãng trừ vào hóa đơn sau (variance âm); credit memo riêng **không ghi được** (`purchase-invoice-recorder.service.ts:154-157` từ chối `netMinor <= 0`) | M-1 |
| Gói năm trả trước | Không phải chênh: seat-tháng phân bổ đều 12 tháng | Phòng theo tháng dùng — đúng |
| Seat Trống, mức tối thiểu/bậc | *Chi phí seat/khóa Trống* | Công ty, IT Admin phụ trách chịu trách nhiệm giải trình |

Kết luận: **có — dòng kho "ôm" mãi** thuế không khấu trừ và mọi chênh không ai cập nhật giá. Đó là showback có chủ ý; chốt chặn duy nhất là *Dự phòng kho dùng chung* + cảnh báo Finance. Phòng dùng K2 bị **tính thiếu có hệ thống** đúng bằng tỷ lệ thuế không khấu trừ + phí thẻ + trượt tỷ giá chưa cập nhật; không có trường hợp tính thừa có hệ thống (seat Trống chặn ≥ 0, cam kết chỉ trừ phần seat-ngày thực).

---

## 2. Kiểm tính nhất quán số học (trong code)

### 2.1 Đẳng thức cần có

Cho một thuê bao K2, một khoảng thời gian T trọn các kỳ trả:

```
Σ seat_month_charges(T)   [phòng + dòng không Cost Center]
+ Σ idleCost(T)           [Chi phí seat Trống]
+ Σ poolVariance(T)       [Chênh lệch hóa đơn kho]
= Σ hóa đơn K2 (tiền hàng + thuế không khấu trừ)
```

Đúng khi: (1) seat-ngày đã gán + seat Trống = seat-ngày theo sổ × giá — đúng, vì `heldSeatDaysOf` và `splitSeatMonth` cùng đếm ngày và cùng giá dòng (`shared-pool-line.policy.ts:62-82`, `seat-month.policy.ts:53-76`); (2) Σ số kỳ vọng = seat-ngày theo sổ × giá — đúng cho hóa đơn kỳ năm (12 × giá × seat ngày đầu kỳ) và hóa đơn nâng seat (`proratedSeatAmount` dùng `coverFraction` theo đúng quy ước ngày/tháng lịch — `src/core/seat-month-cost.ts:133-151`, `:182-192`); (3) giá dòng không đổi trong T.

Ví dụ kiểm tay: dòng 10 seat × 300.000 đ/tháng, trả năm từ 01/03. Hóa đơn 36.000.000 + TNDN 5 % 1.800.000. Số kỳ vọng = 10 × 300.000 × 12 = 36.000.000 ⟹ variance = 1.800.000. Mỗi tháng: phòng A 6 seat = 1.800.000, phòng B 3 seat = 900.000, Trống 1 seat = 300.000 ⟹ 12 tháng = 36.000.000. Tổng = 36.000.000 + 1.800.000 = hóa đơn. Ngày 15/06 mua thêm 2 seat: số kỳ vọng hóa đơn nâng = 2 × 300.000 × (16/30 + 8 tháng + 0/…) theo `coverFraction` tới 01/03 năm sau; sổ tăng 2 từ 15/06 ⟹ seat-ngày đã trả tăng đúng phần đó. Đẳng thức giữ.

### 2.2 Chỗ vỡ đẳng thức (chi tiết ở §4)

| Đường | Phát hiện | Nhãn |
| --- | --- | --- |
| IT sửa giá dòng giữa kỳ: seat-tháng đã tính giữ giá cũ, seat Trống của mọi tháng cũ **tính lại theo giá mới**, số kỳ vọng hóa đơn đã xác nhận giữ giá cũ | I-1 | hiện tại |
| Hóa đơn kỳ **tháng** có ngày trả ≠ ngày 1: số kỳ vọng lấy số seat ngày 1 của tháng thay vì ngày đầu chu kỳ trả | I-2 | hiện tại |
| Gói năm vắt qua năm; Finance xác nhận ở năm khác năm kỳ dịch vụ | I-3 | hiện tại |
| Số kỳ vọng `null` ⟹ variance = cả hóa đơn trong khi seat-tháng vẫn tính | M-2 | chỉ dữ liệu cũ / lý thuyết |
| Ngày người giữ seat không có bản ghi xếp phòng | M-3 | lý thuyết |
| Làm tròn từng seat từng tháng vs làm tròn một lần ở số kỳ vọng | FYI — vài đồng, vào variance | hiện tại, không đáng kể |

### 2.3 Gói năm trả trước ghi 1 tháng (R-51) — báo cáo theo tháng có lệch?

- Góc nhìn *theo kỳ* (phòng + kho): **không lệch** — seat-tháng phân bổ đều; tháng có hóa đơn chỉ thêm phần variance (vd. thuế 5 % của cả năm dồn vào **tháng Finance xác nhận**, `QĐ-115l`) ⟹ dòng kho tháng đó "nhảy". Đúng luật, nên giải thích trước.
- Góc nhìn *theo hóa đơn*: `invoicedMinor` theo thuê bao-tháng có ở chi tiết kho; `companySpent` của tóm tắt năm là cơ sở hóa đơn (`seat-month.repo.ts:241-256`). Hai góc nhìn **khác số** khi kỳ vắt năm, và không có dòng nối ⟹ I-3.

### 2.4 Mua thêm seat giữa kỳ (prorated)

Đúng: `SEAT_PURCHASE` và `REQUEST_TOP_UP` tính tới mốc trả kế tiếp (`purchase-invoice-pool-expectation.policy.ts:133-194`, mốc ở `seat-month-cost.ts:158-177`); gói tháng *Hãng xuất hóa đơn sau* gộp lần mua vào hóa đơn tháng sau (`purchase-invoice-pool-expectation.service.ts:308-328`). Cùng quy ước ngày với seat-ngày nên không sinh chênh giả. Ngoại lệ: I-2 (lần mua rơi giữa ngày 1 và ngày trả của tháng).

### 2.5 Giá dòng đổi giữa năm (tháng ⟹ năm), cam kết không tính lại (`FR-5.8`(6), `QĐ-106c`)

- Cam kết K2 chia lát theo tháng; seat-tháng trừ tối đa lát của tháng (`seat-month-subscription.service.ts:349-360`, `seat-month-plan.policy.ts:221-236`).
- Giá mới **thấp hơn**: phần lát dư **tự giải phóng cuối tháng** (`MONTH_END`) và quét cuối năm (`YEAR_END_SEAT_MONTHS`) — `src/modules/budgets/commitment/month/commitment-month-settlement.service.ts:51-96`. **Không kẹt.**
- Giá mới **cao hơn**: phần vượt lát là thực chi không cam kết, trừ *còn lại* — đúng `QĐ-106c` "chênh lệch hiện ở thực chi".
- Hệ quả mềm: khoản 01/01 của *Dùng lâu dài* luôn = 12 × giá **lúc duyệt** mọi năm sau (`QĐ-114w`); nếu giá giảm mạnh, *còn lại* đầu năm bị giữ thừa, nhả dần từng cuối tháng (M-5).

---

## 3. K1/K4 — hóa đơn, chênh, ngân sách âm, thuế

| Luật | Code | Kết luận |
| --- | --- | --- |
| Hóa đơn gắn đúng Request/năm kỳ dịch vụ; khác phòng/đã giải phóng ⟹ chi phí phòng không cam kết | `invoice.policy.ts:95-116` | Đúng (`QĐ-55b`, R-51) |
| Cam kết giảm theo **tiền hàng chưa thuế**, tối đa phần còn giữ | `invoice.policy.ts:49-68` | Đúng `QĐ-97d` |
| Thực chi = tiền hàng + thuế **không** khấu trừ; GTGT khấu trừ để riêng | `invoice.policy.ts:62`; `purchase-invoice-recorder.service.ts:64-76`; `invoice.repo.ts:261-266` (cộng `actual_cost_minor`) | Đúng `FR-5.13`(4) |
| Phần chênh trừ thêm vào phòng | Hệ quả: *còn lại* = ngân sách − Σ `actual_cost_minor` − cam kết còn giữ (`commitment.repo.ts:544-573`) | Đúng — ví dụ cam kết 1.000.000, hóa đơn 1.000.000 + TNDN 50.000 ⟹ *còn lại* giảm 1.050.000 |
| Hóa đơn không qua kiểm tra ngân sách, ngân sách được âm | Recorder không gọi kiểm tra; chỉ `thresholds.watch/settle` (`purchase-invoice-recorder.service.ts:62`, `:89`) | Đúng `FR-5.8a` |
| K1 năm phân bổ đều theo tháng, cam kết từng năm | `purchase-invoice-recorder.service.ts:256-469` (`splitK1AnnualInvoice`, nhóm theo năm × Cost Center) | Đúng `QĐ-116ad` |
| K4 lô: phòng chịu 1 license × giá lô, dư vào kho | `src/modules/budgets/invoice/license-lot-invoice.service.ts:28-73` (bucket `COST_CENTER`/`POOL_IDLE`) | Đúng `QĐ-116am` (không đào sâu sổ lô) |
| Thuế khấu trừ/không khấu trừ và `QĐ-120b` | `QĐ-120b` chỉ áp K2: ngưỡng so `netMinor`, variance gồm thuế không khấu trừ (`purchase-invoice-pool-expectation.policy.ts:215-231`). K1/K4: thuế không khấu trừ vào thực chi phòng | Đúng |

So thực tế: cách "cam kết theo giá gốc, thực chi theo chi phí thực chịu, chênh tự trừ" là **encumbrance accounting** chuẩn (giữ chỗ ngân sách → giải phóng khi có chứng từ). **CHƯA KIỂM CHỨNG** bằng URL chính thức trong phiên này; nếu hội đồng hỏi, trích thực hành *encumbrance* của kế toán công/ERP (SAP Funds Management, Oracle Budgetary Control) — cần Owner bổ sung nguồn.

Điểm yếu: phần dư cam kết K1/K4 khi hóa đơn thấp hơn cam kết **ở lại *Đang giữ*** tới khi Finance giải phóng tay (`budget-commitments.controller.ts:89-111`, đúng `OI-11a`) — xem M-4.

---

## 4. Phát hiện

### I-1 · Important · hiện tại — Sửa giá dòng không có ngày hiệu lực ⟹ *Chi phí seat Trống* các tháng cũ bị tính lại, đẳng thức kho vỡ

- **Đường kích hoạt:** IT Admin phụ trách gọi `PATCH` sửa dòng (`src/modules/catalog/subscription-line/subscription-line.service.ts:264-322`) ghi đè `monthlyUnitPriceMinor`, không có `effectiveFrom`. Đây đúng là bước BRD bảo làm khi đóng `SBF-11a` với lý do *Chênh tỷ giá/phí thẻ — đã cập nhật giá dòng* (`QĐ-117l`).
- **Hậu quả:**
  1. Seat-tháng đã tính giữ giá cũ (`seat-month-plan.policy.ts:209-213`, giá ghi trên dòng tính tháng), tháng chưa tính nhận giá mới **cho cả tháng** kể cả khi sửa ngày 28.
  2. *Chi phí seat Trống* **không lưu**, tính sống mỗi lần đọc bằng giá dòng hiện tại cho mọi tháng (`shared-pool-line-facts.service.ts:188-199`, `:451-465`) ⟹ lũy kế từ đầu năm, tỷ lệ seat Trống, so Dự phòng kho đều **đổi ngược về quá khứ**.
  3. Số kỳ vọng của hóa đơn đã xác nhận giữ giá cũ.
  ⟹ Σ phòng + Trống + variance ≠ Σ hóa đơn; con số Finance đã thấy (hoặc ảnh chụp chốt tháng) khác con số sống, không có giải thích.
- **Đề xuất:** (a) nhanh: chỉ cho sửa giá có hiệu lực từ **ngày 1 tháng sau**, và lưu *Chi phí seat Trống* theo tháng lúc chạy seat-tháng (cột trên `seat_month_runs` hoặc bảng riêng) để báo cáo đọc số đã lưu; (b) đầy đủ: lịch sử giá dòng có `effectiveFrom`. Ước 4–6 h + test. **Sau demo**; trước demo: không sửa giá dòng trong kịch bản demo, chuẩn bị câu trả lời Q7 §5.

### I-2 · Important · hiện tại — Hóa đơn kỳ tháng K2 lấy số seat ngày 1 của tháng, không phải ngày đầu chu kỳ trả

- **Code:** `src/modules/requests/purchase-invoice/pool-expectation/purchase-invoice-pool-expectation.service.ts:226` — `billingDay = serviceMonth` (luôn `YYYY-MM-01`, `purchase-invoice-plan.service.ts:196`, `:393`) trừ khi trước `period.startDate`. BRD/`QĐ-116av`: "số seat theo sổ **tại ngày đầu kỳ**".
- **Đường kích hoạt:** thuê bao trả tháng (gồm cam kết năm trả tháng — Microsoft "charged each month for the remainder of your subscription term") có ngày trả ≠ ngày 1, và sổ đổi giữa ngày 1 và ngày trả. Seed dùng ngày tương đối (`renewalDate: dayOffset(today, …)` — `src/cli/seed/fixture/shared-demo-v5/documents.spec.ts:70`) nên mốc giữa tháng là bình thường.
- **Hậu quả:** vd. mốc 15, mua 2 seat ngày 05/11 (hóa đơn nâng tính tới 15/11 — đúng). Hóa đơn kỳ 15/11–14/12 có `servicePeriodMonth` 2026-11 ⟹ số kỳ vọng dùng số seat ngày 01/11 (thiếu 2) ⟹ variance dương giả = 2 × giá, đồng thời seat-ngày đã trả đã có 2 seat đó ⟹ **đếm hai lần** ở dòng kho; nếu 2/N > 5 % ⟹ mở `SBF-11a` giả. Giảm seat cùng khoảng ⟹ variance âm giả.
- **Đề xuất:** tính ngày đầu chu kỳ trả của tháng dịch vụ từ mốc (`renewalDate`/`endDate`, có sẵn lưới `firstGridOffsetFrom` trong `src/core/fiscal-year.ts`, dùng ở `seat-month-cost.ts:158-177`) và đọc sổ ngày đó. Ước 1–2 h + test. **Trước demo** nếu demo có cảnh nâng seat trên gói tháng; nếu không, sau demo.

### I-3 · Important · hiện tại — Tổng chi công ty (cơ sở hóa đơn) không nối được với "tổng các phòng + hai dòng chưa phân bổ" (cơ sở kỳ)

- **Code:** tóm tắt năm trả `companySpent` = Σ hóa đơn theo **năm kỳ dịch vụ** + phân bổ + phí lô (`src/modules/budgets/seat-month/seat-month.repo.ts:241-256`), cạnh `totals.spent` của phòng (seat-tháng K2 theo **tháng dùng**), `sharedPoolUnallocated` (variance theo **tháng Finance xác nhận**) và `seatMonthsWithoutCostCenter` (`src/modules/budgets/budget-view/budget-table-view.service.ts:94-130`).
- **Luật:** `FR-5.1`(1) "Báo cáo cấp công ty là **tổng các phòng + dòng Chưa phân bổ Cost Center + dòng Chưa phân bổ — kho dùng chung**".
- **Đường kích hoạt:** gói năm kỳ 01/06/2026–31/05/2027: hóa đơn cả năm vào `companySpent` 2026; phòng chỉ chịu 7/12 ở 2026, 5/12 ở 2027 (không hóa đơn ở 2027). Hóa đơn kỳ 12 Finance xác nhận tháng 1 ⟹ variance sang năm sau, hóa đơn ở năm trước.
- **Hậu quả:** hai con số "tổng chi" khác nhau, phần chênh (chi phí trả trước chưa phân bổ theo kỳ — bản chất TK 242) **không hiện ở đâu**. Hội đồng hỏi "tổng các phòng + chưa phân bổ có bằng tổng chi công ty không" thì không chỉ được dòng nối.
- **Đề xuất:** thêm dòng đối chiếu trong tóm tắt: *Chênh thời điểm kho (trả trước/chưa tới kỳ)* = Σ hóa đơn K2 của năm − (Σ seat-tháng K2 + Trống + variance của năm), hoặc ghi rõ `companySpent` là góc nhìn *theo hóa đơn* (`FR-5.3`) và tổng phòng + kho là góc nhìn *theo kỳ*. Ước 2–3 h. **Nên trước demo** (rẻ, trả lời thẳng câu hỏi khó nhất).

### I-4 · Important · hiện tại (theo thiết kế BRD) — Phòng K2 không chịu thuế không khấu trừ/phí/tỷ giá; Dự phòng kho gợi ý không tính phần này

- **Luật:** `FR-5.13`(4): "Chênh thuế/giá của hóa đơn `K2` để lại ở dòng *Chưa phân bổ — kho dùng chung*, **không** trừ ngân sách phòng"; K1/K4 thì "phần chênh … **trừ thêm** vào phần còn lại của ngân sách phòng".
- **Code:** đúng luật (variance gồm thuế không khấu trừ — `purchase-invoice-pool-expectation.policy.ts:215`, `:236`). Nhưng *số liệu nền* gợi ý dòng kho chỉ cộng seat Trống × giá × số tháng (`src/modules/budgets/cycle/baseline.service.ts:158-200`, `poolRowOf`), **không** cộng thuế không khấu trừ dự kiến của hóa đơn K2.
- **Hậu quả:** (a) cùng một SaaS nước ngoài, phòng mua K1 chịu ~5 % TNDN nộp thay, phòng dùng K2 không ⟹ chi phí phòng K2 thấp hơn thực tế có hệ thống; (b) dòng kho dương ~5 % doanh số K2 mỗi năm dù không có seat Trống ⟹ Dự phòng kho đặt theo gợi ý dễ bị vượt, cảnh báo Finance thành "báo động giả".
- **Đề xuất (cần Owner quyết — `feedback_open_business_decisions`):** A. giữ showback, bổ sung vào số liệu nền dòng *Thuế/phí ước tính của kho* = Σ chi phí K2 năm × tỷ lệ thuế không khấu trừ từ hồ sơ thuế nhà cung cấp (`FR-5.13`(1)) — 2 h; B. cho giá dòng là giá "đủ chi phí" (gồm thuế không khấu trừ) — đổi luật, không khuyến nghị trước 30/12; C. chỉ ghi vào tài liệu bảo vệ. Khuyến nghị **A sau demo, C trước demo**.

### M-1 · Minor · lý thuyết (demo) / hiện tại (vận hành thật) — Không ghi được credit memo

`purchase-invoice-recorder.service.ts:154-157` từ chối `netMinor <= 0`; cả module không có khái niệm credit. BRD tính credit vào *Chênh lệch hóa đơn kho* và "hoàn tiền/credit note là điều chỉnh riêng" (`FR-5.8`(2)). Credit do hãng trừ vào hóa đơn sau thì đi được (variance âm); credit memo riêng (giảm seat giữa kỳ gói năm có cờ *Cho giảm giữa kỳ*) thì không ⟹ dòng kho cao hơn thực. Đề xuất: cho hóa đơn K2 kiểu *credit* (tiền âm, chỉ vào variance), 3–4 h, sau demo.

### M-2 · Minor · chỉ dữ liệu cũ / lý thuyết — Số kỳ vọng `null` ⟹ variance = cả hóa đơn, có thể đếm hai lần

`purchase-invoice-pool-expectation.policy.ts:217-228`. Đúng khi `null` do thiếu giá dòng (seat-tháng và Trống cũng = 0). Sai khi `null` do `billingCycle` `null`/`OTHER` hoặc tác vụ nâng seat thiếu `purchasedAt` (`purchase-invoice-pool-expectation.service.ts:91-96`) trong khi giá dòng có ⟹ seat-tháng + Trống đã tính, variance lại cộng cả hóa đơn. Đề xuất: khi `noExpectedAmount` mà dòng có giá, chặn xác nhận hoặc buộc Finance nhập số kỳ vọng; 1–2 h, sau demo.

### M-3 · Minor · lý thuyết — Ngày giữ seat không có bản ghi xếp phòng thì không ai chịu

Seat-tháng bỏ ngày không có phòng (`seat-month.policy.ts:33-41`); seat Trống lại coi ngày đó là "đã gán" (`shared-pool-line.policy.ts:57-82`, chú thích "a held seat without a placement is still held, not idle") ⟹ chi phí rơi khỏi cả hai vế. Đề xuất: ghi dòng seat-tháng `departmentId`/`costCenterId` null (đã có khái niệm *Chưa phân bổ Cost Center*). 1 h, sau demo.

### M-4 · Minor · hiện tại — Phần dư cam kết K1/K4 nằm *Đang giữ* tới khi Finance nhả tay, không có bộ lọc tìm

Đúng luật `OI-11a`, nhưng danh sách cam kết (`budget-commitments.controller.ts:52-67`) chỉ lọc `state`/`attached`/năm/Cost Center/Request; không có "Request đã kết thúc, không còn kỳ chờ hóa đơn, còn giữ > 0". Phòng bị giữ thừa *còn lại* (vd. K1 6 tháng giảm giá giữa chừng). Đề xuất: thêm bộ lọc `releasable=true` dùng `canReleaseRemainder` (`src/modules/requests/spend/commitment-release.listener.ts:35-39`), 1–2 h, sau demo.

### M-5 · Minor · hiện tại (theo `QĐ-114w`) — Trưởng phòng chỉ thấy **tổng** số bị giữ chỗ năm sau

`carriedOverNextYear` là một số (`src/modules/budgets/cycle/baseline.service.ts:131`); danh sách theo Request (`keptOfRequests`, `src/modules/requests/year-start-commitments/year-start-carried-over.service.ts:56-62`) chỉ dùng cho Người duyệt chi. Trưởng phòng không biết Request nào/quyền *Dùng lâu dài* nào tạo nên số đó (và *Dùng lâu dài* luôn ở giá lúc duyệt, kể cả khi giá đã giảm). Đề xuất: trả kèm top-N Request trong baseline của phòng, 2 h, sau demo.

### Nit — Chú thích lệch luật

`src/modules/budgets/public/budgets.extension-points.ts:52-54` ghi quyền không thời hạn tính "twelve months of its monthly price **of today**"; luật và lượt 01/01 dùng **giá lúc duyệt** khi Request có số đã lưu (`QĐ-114w`; `year-start-commitments.policy.ts:32-40`, `:113`). Code đúng (dịch vụ dry-run gọi đúng `judgeBatch`), chỉ chú thích sai.

---

## 5. Câu hội đồng có thể hỏi

| # | Câu hỏi | Trả lời ngắn (luật/code) | Trả lời được? |
| --- | --- | --- | --- |
| Q1 | "Tại sao hóa đơn K2 không trừ ngân sách phòng mà phòng vẫn mất tiền?" | Hóa đơn là bằng chứng tiền đã ra của kho công ty; phòng trả "tiền thuê" seat theo tháng đang giữ (chargeback đơn giá). Gói năm trả trước được phân bổ dần như TK 242. `QĐ-104c`, `FR-5.2`(1); code `invoice.policy.ts:102`, `seat-month.policy.ts:53-76` | Có |
| Q2 | "Chênh lệch hóa đơn kho ai chịu? Có true-up về phòng không?" | Công ty chịu ở dòng *Chưa phân bổ — kho dùng chung* (showback), so Dự phòng kho, vượt ⟹ cảnh báo Finance; không true-up về phòng — chủ ý để ngân sách phòng ổn định; sửa về sau bằng giá dòng. FinOps cho phép "centrally budget for shared cost items" | Có, nhưng phải thừa nhận khác thực hành mức trưởng thành (true-up) |
| Q3 | "Tổng các phòng + chưa phân bổ có bằng tổng chi công ty không?" | Theo năm có kỳ vắt năm: **không bằng** `companySpent`, chênh là chi phí trả trước chưa tới kỳ | **Chưa** — không có dòng nối (I-3) |
| Q4 | "Phòng dùng K1 chịu thuế nhà thầu, phòng dùng K2 thì không — có bất công?" | Đúng là bất đối xứng; thuế K2 nằm ở kho, Finance thấy riêng | Trả lời được về luật; **không** có số ước tính thuế kho trong dự phòng (I-4) |
| Q5 | "Mua thêm seat giữa kỳ thì đối chiếu hóa đơn thế nào?" | Số kỳ vọng = seat mua × giá × phần tháng tới mốc trả, cùng quy ước ngày với seat-tháng; lệch > 5 % tiền hàng ⟹ `SBF-11a` | Có — trừ gói tháng mốc ≠ ngày 1 (I-2) |
| Q6 | "Tỷ giá USD đổi thì sao?" | Hóa đơn ghi VND thực bị trừ; chênh vào kho; > 5 % mở `SBF-11a`, đóng bằng *đã cập nhật giá dòng* | Có — nhưng cập nhật giá dòng làm đổi số quá khứ (I-1) |
| Q7 | "IT sửa giá thì báo cáo tháng trước có đổi không?" | Seat-tháng phòng không đổi; **seat Trống tháng cũ đổi** | **Chưa** — lỗ hổng I-1 |
| Q8 | "Cam kết sang năm sau: tháng 1 chưa có ngân sách thì quyền có bị cắt?" | Không; khoản 01/01 vẫn tạo, chờ gắn phiên bản, báo cáo *chưa có ngân sách* — ngoại lệ duy nhất `FR-5.8a`; `commitment.repo.ts:58-73` (`attachWaiting`) | Có |
| Q9 | "Lập ngân sách năm sau, trưởng phòng có biết đã bị giữ chỗ bao nhiêu?" | Có: *số liệu nền* trả `carriedOverNextYear` cho trưởng phòng (route `GET budget-cycles/:year/baseline`, `budget-cycles.controller.ts:258-260`), tính bằng chạy thử luật 01/01; số cơ sở Finance điền sẵn bằng số này; cờ đỏ khi phiên bản thấp hơn (`baseline-flags.service.ts:29-49`) | Có (chỉ tổng — M-5) |
| Q10 | "Thu hồi sớm seat gói năm đã trả tiền — phòng được trả lại cam kết, vậy ai chịu?" | Phòng giải phóng phần chưa phát sinh; seat thành Trống, chi phí vào kho tới kỳ giảm (`QĐ-104i`); khuyến khích dọn ghost seat | Có |
| Q11 | "Hãng trả credit/hoàn tiền thì ghi ở đâu?" | Chỉ khi hãng trừ vào hóa đơn sau | **Chưa** với credit memo riêng (M-1) |
| Q12 | "Hóa đơn vượt ngân sách có bị chặn không? Âm thì sao?" | Không chặn; *còn lại* âm, nhãn *vượt ngân sách*, báo Finance + trưởng phòng; Request mới bị chặn tới khi điều chỉnh | Có |
| Q13 | "Giá giảm giữa năm mà cam kết không tính lại — tiền có bị kẹt?" | K2: không — lát tháng dư tự nhả cuối tháng, quét cuối năm. K1/K4: phần dư chờ Finance nhả tay | Có (K1/K4 thao tác tay — M-4) |

**Chưa trả lời được (lỗ hổng):** Q3 (I-3, Important, 2–3 h, nên trước demo) · Q7 (I-1, Important, 4–6 h, sau demo; trước demo né trong kịch bản) · Q11 (M-1, Minor, 3–4 h, sau demo) · một phần Q4 (I-4, cần Owner quyết) · một phần Q5 (I-2, Important, 1–2 h, trước demo nếu có cảnh nâng seat gói tháng).

---

## 6. Phạm vi đã/chưa đọc

- Đã đọc: các file nêu `file:line` ở trên (seat-month, shared-pool-line, pool-expectation, recorder K1/K2, invoice policy/repo, commitment totals, settlement, year-start policy/carried-over, baseline/flags, budget table view, subscription-line update).
- Chưa đọc sâu: sổ lô K4 (`license-lot-invoice-ledger.service.ts`), `running-uncommitted`, ảnh chụp chốt tháng (`budget-review-snapshot.service.ts`) — có thể ảnh chụp đã lưu số kho của tháng, làm I-1 nhẹ hơn ở góc nhìn biên bản (số sống vẫn đổi).
- Không chạy test/CI; không kiểm tra FE hiển thị các trường trên.
