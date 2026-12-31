# Báo cáo EGM gói 7D bản 0.2: bốn vòng nhẹ và readiness

## 1. Thông tin lượt soát

- **Model:** Claude Opus 5.6 (`claude-opus-5-6`), chỉ đọc. **Ngày:** 31/12/2026.
- **SHA:** `origin/int/d6` `53900c9bee0659ab41039abcd98ae2a7bfc55504`; `origin/dev` `c0765cf00455cfd644fdf28c69495a52b3d06a73`; HEAD `72e0f91acfea70db4b0c77cdff958e9e277f782e` cộng bản 0.2 chưa commit.
- **SHA-256 của bản đã soát (12 ký tự đầu):** SPEC `c1d7e2191aab`, PLAN `70366ee781f8`, PROMPT `8f3121a24e21`.

**Đã đọc trọn**
- SPEC, PLAN, PROMPT 0.2; sáu persona EGM (bản gốc); hai chuẩn `implementation-readiness` và `zoom-out`.
- `egm/01` (dòng quá 1.800 ký tự bị cắt).
- `ARCHITECTURE.md` ở `int/d6` (dòng cắt ở 700 ký tự), cổng `policy-ownership.gate-spec.ts`.
- BRD `FR-5.13`, `BR-MF5-04`; `QĐ-60a`, `109b`, `116ak`, `117k`, `121c`, `123b`, `126d`, `128a`, `128m`; `D31-26` → `D31-32`.
- **S6:** `budget-check.{repo,service,policy}.ts`, `reserve-draw.ts`, `spend-queue-outcome.service.ts`, spec trần 20 %.
- **S1:** migration trigger `20261231050000`. **S2:** `reconciliation.policy.ts` và service của nó (`dev`).
- **S5, S10:** `analysis-held-tool`, `analysis-holding`, `analysis-postcheck`.
- **S7, S8, S11:** `invoice-prefill.policy.ts`, `invoice-layout.policy.ts`, `invoice-date.policy.ts`, `invoice-reading.{service,types,repo}.ts`.
- **S9:** `subscription-billing.policy.ts`, `purchase-invoice-pool-expectation.policy.ts`. **S3:** `purchase-invoice-labels.policy.ts`, `subscription-line-ends.ts`. **S12:** `profile-correction.{policy,service}.ts`.

**Đọc một phần**
- S6: `carried-over-rows.repo.ts` (130 dòng đầu), `spend-routing`, `spend-batch`, `supplement`, `supplement-pricing`, `spend-effects`, `request-resubmission`.
- S9, S3: hai service của hóa đơn thuê bao (thiếu vài chục dòng đầu của service số kỳ vọng).
- S1: `purchase-invoice-decisions.controller.ts`, `purchase-invoice.errors.ts`, `purchase-invoice.http-errors.ts`.
- S4, S11, S13: `cycle-deadline.service.ts`, `invoice-span.policy.ts`, `invoice-reading-run.service.ts`, các tệp thu hồi. Gói 7C: đầu PLAN và Task 13.

**Đã chạy hàm thuần bằng tệp tạm ngoài repo**
- `postCheck`, `heldToolReadingOf`, `buildInvoicePrefill`, `layoutOf`, `periodDurationDays`, `checkBudget`, `denialSubjectOf`.
- Luật mới của S5, S6, S7, S10 là **bản thử tôi tự viết theo chữ của SPEC**, vì mã chưa có.

**Chưa làm:** không chạy test dự án, cổng kiến trúc, migration hay SQL trên database. Không đọc mã FE. Với S1, S3, S4, S13 tôi chỉ kiểm lại điểm chính và dựa vào lượt trước cho phần còn lại.

## 2. Kết luận từng vai

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| 1. zoom-out | Đạt, nên thu hẹp ba luật chữ | 0 | 0 | 3 |
| 2. inventive-catalyst | _No false compromise detected_ | 0 | 0 | 0 |
| 3. comprehension | Đạt, thiếu vài định nghĩa | 0 | 0 | 2 |
| 4. structural và style | Đạt | 0 | 0 | 3 |
| 5. implementation-readiness | **Chưa giao được** | 0 | **7** | 7 |

- Bảy Required nằm ở Task 1, 2, 5, 6. Hai lỗi nặng nhất: S7 làm **mất hẳn ô thuế** ở hóa đơn đang đọc đúng, S11 điền **sai số ghế** khi mọi dòng đều kỳ ngắn.
- Task 3, 4, 7, 8, 9, 10, 11 không còn Required.
- Hai câu chờ Owner (S6 loại (c), S7) phải có trả lời trước khi giao Task 5 và 6.

---

## 3A. Vai zoom-out

### Z-1 · Nit · S10: luật nhận dạng nặng hơn lợi ích
**Chỗ:** SPEC S10, năm gạch; PLAN Task 1 bước 3.
**Lý do:** luật có hai mẫu nhận, một danh sách loại trừ _liền trước_, một danh sách _bất kỳ đâu_, một điều kiện cấp câu, và luật chủ thể năm nhánh. Mẫu nhận đòi các từ đứng liền nhau thì _sắp, chưa, không_ tự bị loại, vì chỗ xen chỉ nhận _đã, vừa, mới_.
**Đề xuất:** bản hẹp ở **R-6**, đạt mọi VD-S10 khi chạy thử.

### Z-2 · Nit · S5: đủ một phép kiểm liền kề
**Chỗ:** SPEC S5, gạch _Đường AI trả lời_.
**Lý do:** bốn điều kiện hiện nay thay được bằng một: từ loại trừ đứng liền trước tên công cụ. _Ngoài ra_, _trụ sở_, phủ định ở giữa đều tự rơi ra. Chi tiết ở **R-5**.

### Z-3 · Nit · S11: ba câu luật năm gộp được thành một
**Chỗ:** SPEC S11, gạch _Nhận ngày trước tháng…_.
**Chữ thay** (từ _Không đầu nào ghi năm_ tới hết gạch):
> Đầu nào thiếu năm thì chọn năm cho đầu đó sao cho ngày cuối là lần gần nhất không trước ngày đầu.

Không đầu nào ghi năm thì áp cùng luật. Các ca VD-S11b, c cho cùng kết quả (tính tay).

---

## 3B. Vai inventive-catalyst

**No false compromise detected.** Hai chỗ đã xét:
- **S6 loại (c):** giữ `Q-10 = B` và tính mục đang chờ trình lại. Cái giá là mục 2 có thể bị chặn vì một mục đang chờ sửa; người dùng gỡ bằng cách rút mục kia. Đây là lựa chọn nghiệp vụ, không phải giới hạn kỹ thuật.
- **S8:** đổi bản rỗng sang `FAILED` rồi chèn bản mới trong một giao dịch, dùng lại chỉ mục duy nhất sẵn có. Không cần thêm cơ chế.

---

## 3C. Vai comprehension

**What this proposes.** Gói sửa 13 lỗi rời nhau ở máy chủ. Finance chuyển được thuế giữa hai ô trước khi ký; màn đối chiếu cảnh báo giấy hoàn tiền; trần 20 % dự phòng tính cả phiếu; số thuế và dòng mua giữa kỳ điền đúng hơn; hóa đơn cũ so theo giá của tháng đó. Phần còn lại sửa câu chữ Phân tích, đọc lại hóa đơn rỗng, ngày vào làm, con số phòng chưa nộp và hạn thu hồi trong thông báo. Chỉ việc đầu cần đổi database.

**How the existing system works, per this document.** Hóa đơn nộp xong bị trigger khóa mọi cột. Khi trình chi, hệ thống xét mục phiếu theo thứ tự và chỉ cộng mục đứng trước đã qua. AI trả lời kèm trích dẫn, rồi mã kiểm lại từng trích dẫn. Lượt đọc hóa đơn được dùng lại theo tài liệu.

### H-1 · Nit · Thuật ngữ chưa định nghĩa
**Chỗ:** `Q-9 = B`, `Q-10 = B`, `K2`, `PROGRESS`, _ca g, h, i, j_, `AC-20`.
**Chữ thay**, thêm cuối phần đầu của SPEC:
> **Thuật ngữ.** `K2`: phần mềm mua theo ghế, dùng chung một kho. `Q-9 = B`: chỉ lần trình đầu xét trần 20 %, lúc xác nhận và lúc duyệt không xét. `Q-10 = B`: Request từng qua lần trình đầu thì trình lại không xét trần nữa. _Ca g, h, i, j_, `AC-20`: tên ca trong `spend-budget-check-reserve-cap.integration-spec.ts`. PROGRESS: tệp `PROGRESS-D7-VIEC.md` cùng thư mục.

### H-2 · Nit · _Bộ đã lộ_ không có đường dẫn, không nói ai chấm
**Chỗ:** PLAN Task 1 bước 4, Task 6 bước 3. PROMPT chỉ ghi hai thư mục cấm mở, không ghi thư mục được dùng. Gói `ai-hoa-don-90-2026-12-29` giao việc này cho **điều phối** (`SPEC-INV-90.md:201`).
**Chữ thay** cho cả hai chỗ:
> Coder chạy trọn unit của nhóm này. **Điều phối** chấm lại câu trả lời đã lưu của `tune-2/` và `holdout-2/` khi review: không mục nào từ đúng thành sai.

---

## 3D. Vai structural và style

### T-1 · Nit · PLAN, _Chỗ dễ sai_: một gạch đầu dòng rồi mới tới danh sách đánh số
**Chữ thay:** đưa dòng _Sửa luật chữ của Task 1 làm hỏng câu đang đúng: …_ xuống cuối thành mục 8.

### T-2 · Nit · Ghi chú _chờ Owner chọn_ nằm trong câu luật
**Chỗ:** SPEC dòng _Bản_, S6 loại (c), S7 bước 2. Có trả lời thì **xóa cả ba** và thay bằng mã quyết định. Để sót một chỗ thì coder dừng việc theo luật vùng nhạy cảm.

### T-3 · Nit · Số Task không theo thứ tự làm
Thứ tự làm là 2, 3, 4, 5, 6, 11, 7, 10, 8, 9, còn tệp xếp Task 9 trước Task 10.
**Chữ thay**, thêm vào tiêu đề Task 9: `### Task 9 (làm cuối cùng): ghi chú cho FE`.

---

## 3E. Vai implementation-readiness

### R-1 · Required · S7: hóa đơn chỉ có bảng thuế có thể mất hẳn thuế, và bị ghi là _chắc chắn không có thuế_
**Chỗ:** SPEC S7 bước 2, _`D = B` ⟹ chỉ lấy các dòng hàng_.

**Vì sao sai:** hóa đơn thường không có dòng hàng nào là thuế, tức `B = 0`. Khi `subtotal` đã gồm thuế thì `subtotal = total`, `D = 0 = B`. Theo chữ SPEC phải bỏ bảng thuế.

**Kết quả chạy `buildInvoicePrefill`** (bản thử theo SPEC):

| Hóa đơn | Nay | Theo SPEC 0.2 | Theo chữ thay |
| --- | --- | --- | --- |
| Bảng thuế 30.000, `subtotal` 330.000, `total` 330.000 | 30.000, cần kiểm | **trống, `OK`** | 30.000, cần kiểm |
| Bảng thuế 30.000, giảm giá 30.000 nên `total` = `subtotal` = 300.000 | 30.000, cần kiểm | **trống, `OK`** | 30.000, cần kiểm |
| VAT 30.000 và PST 30.000 đều thật, tổng thuế in 60.000, không có `subtotal` | 60.000 | 60.000, thêm cảnh báo sai `TAX_MISMATCH` | 60.000 |

Dòng cuối lộ lỗi thứ hai: SPEC bỏ qua **tổng thuế in trên hóa đơn** dù đó là bằng chứng trực tiếp hơn `total − subtotal`.

**Chữ thay** cho phần luật của S7:
> Gọi `A` là tổng bảng thuế, `B` là tổng các dòng hàng được xếp là thuế. **Chỉ áp khi cả hai nguồn đều có ít nhất một dòng**; chỉ có một nguồn thì giữ như nay.
>
> 1. Đọc được tổng thuế in trên hóa đơn (`taxTotal`) và số đó bằng `A + B` ⟹ giữ cả hai; bằng `A` ⟹ chỉ lấy bảng thuế; bằng `B` ⟹ chỉ lấy các dòng hàng.
> 2. Không có `taxTotal`, hoặc nó không khớp gì ⟹ so như bước 1 với `D = total − subtotal`. `subtotal` trống thì dùng `netAmount`, như `layoutCtxOf`.
> 3. Vẫn không khớp ⟹ dòng hàng có số tiền bằng một dòng bảng thuế coi là cùng khoản, ghép từng cặp một; dòng không có cặp thì cộng thêm.

Thêm:
> | VD-S7g | Bảng thuế 30.000, không dòng hàng nào là thuế; `subtotal` 330.000, `total` 330.000 | Điền sẵn | Không khấu trừ 30.000, cần kiểm, như nay | unit |
> | VD-S7h | Bảng thuế 30.000; dòng _PST tax_ 30.000; `taxTotal` 60.000; không có `subtotal` | Điền sẵn | 60.000, không có `TAX_MISMATCH`, như nay | unit |

MUT-S7 thêm: _bỏ điều kiện hai nguồn_ ⟹ VD-S7g; _bỏ bước xét `taxTotal`_ ⟹ VD-S7h. Sáu ca VD-S7a → f vẫn đúng với chữ thay (đã chạy).

Còn một ca hiếm chấp nhận được: hai loại thuế thật bằng nhau, có giảm giá đúng bằng một loại, và không in tổng thuế ⟹ ra một nửa. Ô vẫn mang _cần kiểm_.

### R-2 · Required · S11: mọi dòng đều kỳ ngắn thì điền số ghế của **dòng đầu tiên**, có khi là gói khác
**Chỗ:** SPEC S11, gạch đầu; PLAN Task 6 bước 2.

**Vì sao sai:** không còn dòng `PLAN` thì `resolveQuantityAndPrice` lấy `prorationLines[0]`, không đối chiếu tên gói, không cộng các dòng. Trường hợp này thường gặp: mua mới giữa tháng nên cả hóa đơn cùng kỳ _15/12 – 31/12_.

**Kết quả chạy `layoutOf`:**

| Hóa đơn, mọi dòng kỳ 15/12 – 31/12 | Nay | Theo SPEC 0.2 |
| --- | --- | --- |
| Figma 2 ghế, 100.000 đ; Canva 5 ghế, 50.000 đ; đích là Request Canva | 5 ghế, 50.000 đ | **2 ghế, 100.000 đ** (của Figma) |
| Thuê bao hai dòng, 2 và 5 ghế cùng giá | 7 ghế | **2 ghế**, thêm `SEAT_PURCHASE_LIKELY` |

**Chữ thay**, thêm vào SPEC S11:
> - Xếp loại xong mà hóa đơn **không còn dòng gói nào** và có **từ hai dòng** thành `PRORATION` chỉ vì kỳ ngắn ⟹ các dòng đó trở lại `PLAN`, kết quả như nay.

Thêm:
> | VD-S11f | Hai dòng cùng kỳ _15/12/2026 – 31/12/2026_: Figma Pro 2 ghế 100.000, Canva Pro 5 ghế 50.000; đích là Request của Canva Pro | Điền sẵn | Số ghế 5, đơn giá 50.000, như nay | unit |

PLAN Task 6 bước 2 thêm:
> Luật này nằm ở `classifyLines(lines, ctx): LineKind[]` trong `invoice-layout.policy.ts`; `layoutOf` và `addSubscriptionSuggestions` cùng dùng, xuất qua `invoice-prefill.service.ts` thay `classifyInvoiceLine`.

MUT-S11 thêm: _bỏ luật trở lại `PLAN`_ ⟹ VD-S11f.

### R-3 · Required · `VD-S6f` không dựng được: mục 1 là 15 triệu thì không bị chặn
**Chỗ:** SPEC bảng VD, `VD-S6f`.

**Kết quả chạy** (còn 0, dự phòng 100, trần 20): mục 1 là 15 triệu cho `draw` 15, dưới trần, dù trình trước hay sau Request ngoài phiếu. `checkBudget` hôm nay cũng ra `USES_RESERVE`. Coder không được sửa kỳ vọng VD nên sẽ kẹt ở vùng tiền. Chữ này do lượt trước đề xuất (R-1 của `egm/01`) và sai.

**Chữ thay:**
> | VD-S6f | Còn 0, trần 20; một Request ngoài phiếu 15 triệu đang chờ Người duyệt chi; mục 1 là **25 triệu**, trình và bị chặn vì quá trần, chưa từng qua | Trình mục 2 là 15 triệu | Không bị trần chặn, `draw` 15 triệu | integration |

Đã tính lại: mục 1 `draw` 25, chặn; mục 2 `draw` 15, qua; đột biến _cộng cả mục bị chặn_ cho `draw` 30, chặn, nên bắt được.

### R-4 · Required · S6 loại (c): năm và số tiền đọc được hai nghĩa; Request một bước chưa có ví dụ
**Chỗ:** PLAN Task 5 bước 2: _của mục `resubmitting` lấy số tiền đang ghi trên Request, cùng năm ngân sách_ và _Lọc năm … giữ như câu cũ_.

**(a) Hai nghĩa về năm.** _Cùng năm_ có thể là `r.budget_year = year`, hoặc `GREATEST(y.year, currentYear) = year` như câu cũ. Ví dụ: mục 1 bị trả về ngày 30/12/2026 (`budget_year` 2026), mục 2 trình ngày 05/01/2027.
- Nghĩa đầu bỏ sót mục 1, và nó trình lại trong tháng 1 thì không bị xét trần: lách được.
- Nghĩa sau tính đúng. Buổi bảo vệ là 08/01/2027 nên ca này có thể gặp thật.

**(b) Số tiền trống.** `amount_minor` trống khi Request mất giá. PLAN chưa nói lấy gì.

**(c) Request một bước** bị trả về thì ở `AWAITING_REQUESTER_REVISION`. SPEC có nhắc trạng thái này nhưng không VD hay MUT nào chạm tới; coder bỏ sót thì mọi test vẫn xanh.

**Chữ thay** cho gạch _Số tiền của mục…_:
> - Lọc Cost Center và năm **giống hệt câu cũ cho cả ba loại**: `COALESCE(latest.cost_center_id, r.cost_center_id)` và `GREATEST(y.year, currentYear) = year`; **không** so `r.budget_year`. Số tiền: mục `passed` hoặc `pending` lấy `y.cost_minor`; mục `resubmitting` lấy `COALESCE(r.amount_minor, y.cost_minor)`, vì người gửi có thể đã giảm số tiền sau lần kiểm. Phủ định của `pending` và `pendingAfterSkip` viết `(…) IS NOT TRUE`, để giá trị trống không làm rơi dòng. `latest` lấy thêm `c.ran_at`.

Thêm:
> | VD-S6k | Trưởng phòng gửi phiếu một bước hai mục 15 triệu; còn 0, trần 20. Mục 1 qua, mục 2 bị chặn; Người duyệt chi trả mục 1 về (`AWAITING_REQUESTER_REVISION`) | Gửi lại mục 2 | Vẫn bị chặn, `draw` 30 triệu | integration |
> | VD-S6l | Như VD-S6i, nhưng lần kiểm cuối của mục 1 ghi năm trước | Trình mục 2 trong năm nay | Bị chặn, `draw` 30 triệu | integration |

MUT-S6 thêm: _bỏ `AWAITING_REQUESTER_REVISION`_ ⟹ VD-S6k; _so `r.budget_year` với năm đang xét_ ⟹ VD-S6l.

### R-5 · Required · S5: luật mới vẫn làm sai câu đang đúng
**Chỗ:** SPEC S5, gạch _Đường AI trả lời_ (chữ do lượt trước đề xuất).

**Vì sao sai:** luật chỉ cấm phủ định nằm **giữa** từ loại trừ và tên. Tiếng Việt hay đặt phủ định **sau** tên, hoặc dùng _thiếu_.

**Kết quả chạy.** Cả năm câu hôm nay ra `CONTRADICTS`, đúng; theo SPEC 0.2 đều thành `SILENT`:
- _Em không làm được ngoài văn phòng do Canva chưa được cấp_
- _Em không dùng được máy ngoài công ty vì Canva em chưa có_
- _Em không thể làm ngoài giờ vì thiếu Canva_
- _Em không được cấp quyền ngoài dự án nên Canva em không có_
- _Em không biết dùng gì ngoài giờ hành chính khi mà Canva không có_

SPEC cũng bỏ sót một câu rất tự nhiên, hôm nay báo sai: _Ngoài Canva em không có công cụ nào khác_ ⟹ `CONTRADICTS`.

**Chữ thay:**
> - **Đường AI trả lời** (`postCheck`), chỉ khi AI trả `CONTRADICTS`: trong mệnh đề có trích dẫn, từ loại trừ đứng **liền trước** tên công cụ đang giữ ⟹ `SILENT`. Chỉ cho phép xen tối đa bốn từ đệm: _mỗi, cái, riêng, quyền, gói, bản, ghế, tài khoản, giấy phép, bản quyền, phần mềm, công cụ, ứng dụng; for, my, our, the, a, an, license, account, access, subscription, seat_. AI trả `CONSISTENT` thì như nay.

Gạch _Ngoài ra không phải từ loại trừ…_ bỏ được, vì phép liền kề đã loại _ngoài ra_ và _trụ sở_. Chạy thử 35 câu: VD-S5a → f đúng hết, năm câu trên giữ `CONTRADICTS`, câu _Ngoài Canva em không có…_ thành `SILENT`. Còn lại _ngoài Figma và Canva_ vẫn báo như nay.

Thêm:
> | VD-S5g | Năm câu trên | AI trả `CONTRADICTS` | `CONTRADICTS`, như nay | unit |
> | VD-S5h | _Ngoài Canva em không có công cụ nào khác_ | AI trả `CONTRADICTS` | `SILENT`. _Nay_: `CONTRADICTS` | unit |

MUT-S5, thay đột biến thứ ba: _cho từ bất kỳ xen giữa từ loại trừ và tên_ ⟹ VD-S5e, VD-S5g.

### R-6 · Required · S10: PLAN trái SPEC ở _của phòng em_, và làm sai câu AI đang trả lời đúng
**(a) PLAN trái SPEC.** SPEC: _của phòng, nhóm em_ với `SAME_GROUP_HELD` ⟹ `SILENT`. PLAN: `REVOKED` _đi như `DENIED`_.
- `deniedOutcomeFor` trả `CONTRADICTS` cho mọi chủ thể khác `OTHERS`. Đã chạy: `denialSubjectOf` của câu _Ghế Canva của phòng em đã bị thu hồi_ là `DEPARTMENT`, nên ra `CONTRADICTS`.
- Dùng `REVOKED_OTHER` thì sai chiều kia, vì `DEPT_HAS_EQUIVALENT` cần `CONTRADICTS`. Không VD nào phủ.

**(b) Làm sai câu đang đúng.** PLAN: _ca `sắp`, `chưa` phải ra `SILENT`_, không nói chiều nào. Hôm nay AI trả `CONSISTENT` cho _Ghế Canva của em sắp bị thu hồi_ và _…đã bị thu hồi, nay đã được cấp lại_ thì được nhận, và **đúng**: người đó vẫn đang giữ. Theo PLAN thì mất.

**(c) Câu phổ biến nhất bị bỏ.** _Ghế Canva của em đã bị thu hồi, em xin cấp lại_ có chữ _cấp lại_ nên không được nhận, dù người đó rõ ràng không còn ghế.

**(d) Danh sách đỏ sai.** PLAN ghi đỏ ở S10a, c. Chạy thật: S10b đã đỏ ở _…chưa bị thu hồi_ và _Nếu…_ (nay `CONTRADICTS`); S10e đỏ ở chiều `CONSISTENT`.

**Chữ thay** cho SPEC S10 (bản hẹp, thay năm gạch):
> Chỉ xét mệnh đề có tên công cụ và có _bị thu hồi_ hoặc _revoked_. So sau khi bỏ dấu. Xét theo thứ tự, dừng ở dòng đầu tiên khớp:
>
> | Mệnh đề | AI trả `CONTRADICTS` | AI trả `CONSISTENT` |
> | --- | --- | --- |
> | _Chưa mất_: _sắp, sẽ, chưa, không, có thể, chuẩn bị, đang, not, being, will be_ đứng liền trước cụm thu hồi (cho xen _đã, vừa, mới, hề, phải_); hoặc có _nếu, if_; hoặc cùng **câu** có _đã, được, vừa, mới_ + _cấp lại, trả lại, mở lại_, hay _restored_, mà không có _xin, đề nghị, cần, muốn, mong_ đứng trước _cấp lại_ | `SILENT` | như nay |
> | _Của chính mình_: `<công cụ> [của em, tôi, mình] [đã, vừa, mới] bị thu hồi`; `<em, tôi, mình> [đã, vừa, mới] bị thu hồi [ghế, quyền, tài khoản, gói] <công cụ>`; `my <công cụ> [seat, license, access, account] was, were, has been, have been revoked`. Các từ đứng liền nhau | như phủ nhận | `SILENT` |
> | _Của phòng, nhóm, bộ phận, team em_ | `DEPT_HAS_EQUIVALENT`: `CONTRADICTS`; `SAME_GROUP_HELD`: `SILENT` | `SILENT` |
> | Còn lại, gồm người khác | `SILENT` | `SILENT` |
>
> Danh sách từ là danh sách đóng.

Chạy thử 35 câu: VD-S10a → e đều đúng.

Thêm:
> | VD-S10f | _Ghế Canva của em sắp bị thu hồi_; _Ghế Canva của em đã bị thu hồi, nay đã được cấp lại_ | AI trả `CONSISTENT` | `CONSISTENT`, như nay | unit |
> | VD-S10g | _Ghế Canva của em đã bị thu hồi, em xin cấp lại_ | AI trả `CONTRADICTS` | `CONTRADICTS`. _Nay_: `SILENT` | unit |
> | VD-S10h | _Ghế Canva của phòng em đã bị thu hồi_, `SAME_GROUP_HELD`; cùng câu, `DEPT_HAS_EQUIVALENT` | AI trả `CONTRADICTS` | `SILENT`; `CONTRADICTS` | unit |

**Chữ thay** cho PLAN Task 1:
- Gạch `HoldingClaim`:
> `HoldingClaim` thêm `'REVOKED'`, `'REVOKED_NOT_YET'`, `'REVOKED_OTHER'`, xét **trước** các mẫu khác trong `holdingClaimInfoOf`.
- Bước 1:
> đỏ ở S5a, b, c, h và S10a, b (hai câu _chưa_, _nếu_), c, e, g, h; ca còn lại xanh từ đầu.
- Bước 3:
> `REVOKED`: chủ thể theo `denialSubjectOf`; `DEPT_HAS_EQUIVALENT` cần `DEPARTMENT`, `SAME_GROUP_HELD` cần `APPLICANT`, đúng thì `CONTRADICTS`, sai thì `SILENT`. `REVOKED_NOT_YET`: AI trả `CONTRADICTS` ⟹ `SILENT`, AI trả `CONSISTENT` ⟹ `fallbackRelationForClause` như nay. `REVOKED_OTHER` ⟹ `SILENT`. `relationForClaim` nhận thêm `sentence` để xét _cấp lại_, như bản 0.2 đã ghi.

MUT-S10: đột biến _bỏ danh sách sắp, chưa_ ⟹ VD-S10b, VD-S10f; thêm _cho `REVOKED` đi như `DENIED`_ ⟹ VD-S10h.

### R-7 · Required · MUT-S1: bỏ `SAME_PERSON` không bị bắt ở mức test đã ghi
**Chỗ:** `VD-S1d` ghi mức `http`; MUT-S1 giao _bỏ `SAME_PERSON`_ cho nó.

**Vì sao:** test HTTP của nhóm này thay cả service bằng đồ giả (`purchase-invoice-confirmation.http-spec.ts:166`, `useValue: { confirm, giveBack }`), đúng quy ước _HTTP: không DB_ của `ARCHITECTURE.md`. Đột biến trong service không làm test đỏ. Đây là luật tách người nộp và người sửa số tiền. Luồng ký hiện kiểm bằng integration (`purchase-invoice-decision.integration-spec.ts:425-446`).

**Chữ thay:**
> | VD-S1d | Người nộp hóa đơn nay giữ vai Finance; IT Admin | Gọi route | 409 `SAME_PERSON`, hai cột thuế không đổi; 403 | integration; http |

`VD-S12e` cùng kiểu (`first-placement.http-spec.ts:47` cũng dùng service giả):
> mức test `integration; http`; MUT-S12 thêm _bỏ `assertMayCorrectEmployee`_ ⟹ VD-S12e.

### R-8 · Nit · S6: giữ điều kiện `year.code` khi viết lại `judgeReserveCap`
Hàm hiện bỏ qua trần khi `year.code !== 'BUDGET_OK'`. Bỏ mất điều kiện này thì một mục vừa vượt dự phòng vừa quá trần sẽ lưu `reserve_draw_minor` kèm `OVER_RESERVE`, và CHECK từ chối bằng `23514` (ca AC-8 đã chứng minh).
**Chữ thay**, thêm vào Task 5 bước 3:
> Giữ nguyên điều kiện `year.code === 'BUDGET_OK'`: vượt cả dự phòng hoặc không có ngân sách thì không xét trần.

### R-9 · Nit · S9: `purchaseMonthlyPriceOf` có thể trả `null`
`FoldedMonthlyPurchaseEntry.monthlyPriceMinor` không nhận `null`.
**Chữ thay**, thêm vào Task 4 bước 2:
> Trả `null` (không tìm thấy dòng) thì dùng giá câu đọc ghép sẵn, như nay.

### R-10 · Nit · S5: đường tự dò đã bỏ dấu trước khi xét
`denialOf` chuẩn hóa `following` bằng `stripMarks`, nên `owner` không còn dấu. Câu _Em không có công cụ nào của Canva ở trụ sở._ có `owner` chứa _tru so_, trùng _trừ_ khi đã bỏ dấu.
**Chữ thay**, Task 1 bước 2:
> `denialOf`: `owner` có từ loại trừ **đứng sau một tên và không phải `tru so`** ⟹ `null`.

### R-11 · Nit · S11: chưa liệt kê dạng ngày được nhận
`periodDurationDays` hiện trả `null` cho `15.12.2026 – 31.12.2026`, `15-12-2026 – 31-12-2026`, `15 Dec 2026 – 31 Dec 2026`, `15–31/12/2026` (đã chạy).
**Chữ thay**, thêm vào SPEC S11:
> Nhận các dạng: `yyyy-mm-dd`, `dd/mm[/yyyy]`, `mm/dd[/yyyy]`, `Mon dd[, yyyy]`, và `dd.mm.yyyy`. Dạng khác không đánh dấu.

### R-12 · Nit · S11: ngày mập mờ kiểu Việt Nam bị bỏ qua
_05/12/2026 – 10/12/2026_ là 6 ngày nếu đọc ngày trước, 154 ngày nếu đọc tháng trước ⟹ không đánh dấu, kết quả như nay. Chấp nhận được, nên ghi rõ.
**Chữ thay**, thêm vào VD-S11c: _`05/12/2026 – 10/12/2026`: không đánh dấu, vì đọc được hai cách_.

### R-13 · Nit · S2: tên hàm khác nhau giữa hai nhánh
PLAN ghi `selectReading`: đúng ở `int/d6`, nhưng ở `dev` hàm tên `readFile`. SPEC ghi S2 đối chiếu ở `dev`.
**Chữ thay** ở Task 3 bước 2: _`selectReading` (ở `dev` tên `readFile`; dùng tên có sau khi gộp)_.

### R-14 · Nit · Task 11 và Task 10 không ghi kiểu ngày trả về
`findClosedFailedRevocationFor` đọc cột ngày qua Prisma, trả `Date`, còn `OpenedRevocation.dueOn` là `BusinessDate`.
**Chữ thay** ở Task 11 bước 2: _chọn thêm `dueOn`, đổi bằng `fromDateColumn`_.

---

## 4. Câu cần Owner chọn

Không có câu mới. Hai câu của lượt trước vẫn chờ:

1. **S6 loại (c).** Tính cả mục từng qua và đang chờ trình lại?
   - **A (khuyến nghị):** có. Tôi xác nhận lỗ hổng có thật: `hasPassedSubmission` bỏ xét trần khi trình lại, và `awaitsReserveConfirmation` còn cho xác nhận dự phòng dù mục đã được bổ sung hồ sơ.
   - **B:** không, ghi là điểm đã biết.
2. **S7.** Dựa vào tổng tiền để biết thuế có bị ghi hai lần không? Câu hỏi nên đổi theo R-1:
   - **A (khuyến nghị):** ưu tiên **tổng thuế in trên hóa đơn**, rồi `total − subtotal`, cuối cùng mới ghép cặp; chỉ áp khi thuế có ở cả hai nơi.
   - **B:** chỉ ghép cặp.

---

## 5. Điểm đã kiểm và thấy đúng

**S6**
- Tính lại VD-S6a → j bằng công thức SPEC: a, b, c, i cho `draw` 30, chặn; d cho 5, chặn; e cho 18, qua; g cho 15, qua; h trong số cơ sở; j không xét trần. Chỉ f sai (R-3).
- Đỏ trước khi sửa ở a, b, c, d, i: đúng như PLAN ghi.
- Ba điều kiện không cộng hai lần: `passed` và `pending` gộp bằng `OR` trên một dòng; `resubmitting` khác trạng thái với `passed` và loại trừ `pending`.
- Mục bị từ chối hoặc rút không lọt vào loại nào. Không thấy đường nào đưa mục đã duyệt chi trở lại hàng chờ, nên không có khoản cam kết bị tính hai lần.
- Người duyệt trả về, và ca trả về lúc duyệt vì thiếu giá (`sendBack`, không có bản ghi trả về), đều được một trong hai loại `pending`, `resubmitting` bắt.
- Mục từng trong số cơ sở rồi bị trả về cũng tính đúng: nó không còn trong _còn lại_ nên phải nằm trong `exempted`.
- Request một bước dùng dự phòng thì mở thẳng bước chi, thuộc loại `passed`.
- Phiếu có mục khác Cost Center: không cộng, đúng, vì mỗi Cost Center có dự phòng riêng.
- Theo chú thích của `SupplementPricing`, bổ sung hồ sơ chỉ rút ngắn thời hạn hoặc bớt người, nên không thấy đường tăng tiền để lách. Giá tăng theo ngày vẫn làm số tiền tăng khi trình lại; đó là hệ quả của `Q-10 = B`.

**S1**
- `FR-5.13`(1), `QĐ-128m` cho Finance sửa _không khấu trừ_ sang _khấu trừ_ theo chứng từ: S1 đúng nghiệp vụ.
- Trigger `20261231050000` là bản mới nhất ở `int/d6`; mọi lệnh bị chặn dùng `restrict_violation`, khớp mã `23001` trong PLAN.

**S2**
- `fieldsOf` xóa hai cờ, nên phải lấy `marks` từ dòng gốc. Lượt đọc OCR bị loại trước, đúng câu _không có cảnh báo_.
- `creditPaper` chưa có ở `int/d6`, nên điều kiện bắt đầu của nhánh là đúng.

**S3, S4**
- `endsOnOfSubscriptionLines` trả ngày muộn nhất và `null` khi còn dòng sống; ba đột biến bị bắt đúng VD ghi.
- `versionedCostCenters` có đúng năm trạng thái; đột biến _chỉ bỏ ở lời nhắc_ làm con số thành 2, VD-S4a bắt được.

**S5, S7, S8**
- Cột _Nay_ của VD-S5a → f và VD-S7a → f đúng khi chạy lại. Danh sách đỏ của S7 đúng.
- Nhãn `netAmount` chỉ chép `subtotal`, không suy từ thuế, nên `D` không vòng.
- S8: chỉ mục duy nhất tính cả `COMPLETED`, nên phải đổi sang `FAILED` trước khi chèn; không có CHECK nào cản việc đổi này. Thứ tự trong PLAN đúng.

**S9**
- `comparesOriginalPrice = false` chỉ làm đơn giá kỳ vọng thành trống; `matchPurchaseInvoice` bỏ qua so đơn giá, vẫn so số ghế và ngưỡng số tiền. Tác dụng phụ: lệch đơn giá dưới ngưỡng 5 % ở hóa đơn tháng cũ không báo. Chấp nhận được.
- `seatPurchaseSource` và `seatPurchaseBilling` cùng gọi `purchaseMonthlyPriceOf`, sửa một chỗ là đủ hai đường.

**S10:** cột _Nay_ của VD-S10a, và giá trị _như nay_ của VD-S10d, đúng khi chạy lại.

**S11:** với hóa đơn có một dòng gói và một dòng mua thêm, `partialPeriod` cho kết quả đúng. Hóa đơn một dòng: số ghế và đơn giá in sẵn vẫn được điền. Đột biến ngưỡng, chép đúng, năm sau đều bị bắt.

**S12**
- Hàm thuần trong `organization/public/` hợp cổng `policy-ownership`: cổng chỉ kiểm mã lý do của luật xếp phòng, nên `CONTRACT_END_BEFORE_HIRE` có ở hai tệp không làm đỏ. Phải đăng ký đủ hai nơi dùng và mỗi nơi gọi đúng tên hàm.
- `personnel → organization` là chiều phụ thuộc cho phép.

**S13:** `record` đã tính sẵn `effectiveTiming(standing)`, trả ra là đủ, không thêm khóa hay phụ thuộc. `BR-MF5-04` không trái S13.

**Kiến trúc:** thư mục mới đều trong hai cấp dưới module; hậu tố tệp đúng bảng tên. Số dòng tính theo ESLint (tự đếm): `invoice-span.policy.ts` 495, `analysis-postcheck.policy.ts` 487, `invoice-prefill.policy.ts` 463, `purchase-invoice.repo.ts` 448. Với S7 theo R-1, `invoice-prefill.policy.ts` còn khoảng 37 dòng; không đủ thì tách phần thuế sang tệp riêng.
