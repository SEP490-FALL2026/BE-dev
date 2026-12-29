**Chưa giao SPEC/PLAN D6-F 0.10 cho coder.** Còn 1 Critical và 3 Required, tất cả nằm ở phần `K1` mới. Phần `K2` của F14 và bảy điểm R-19 → R-25 không còn gì chặn.

## 1. R-19 → R-25

| Mã | Kết quả | Căn cứ |
| --- | --- | --- |
| R-19 | Đóng | `max(0, …)` và `extraMonths = max(0, months − L)`; VD-F14s ra 1 tháng, tăng 0 |
| R-20 | Đóng | Khóa ngoại ghép tới `access_request_beneficiaries`; khóa đích có sẵn `(request_id, employee_id)` |
| R-21 | Đóng cho `K2`; `K1` còn hở, xem R-28 | Một tập tháng cho tiền, dòng tháng và bảng phần giữ |
| R-22 | Đóng | `heldOf` đọc sau khi khóa, theo `commitment.year` |
| R-23 | Đóng | Bỏ năm không còn `HELD`, mỗi năm một phần tử; khớp `planYearRelease` |
| R-24 | Đóng | `newAssignment.employeeId` đã có trong PLAN |
| R-25 | Đóng | Chạy thử trước, đọc bảng sau, bảng thay toàn bộ kết quả của Request |

## 2. Phát hiện mới

### R-26 · Critical · Giới hạn tháng khi thu hồi `K1` giữ thừa tiền nếu cấp từ tháng 2

**Vị trí:** PLAN bảng _Nơi dùng_, dòng `seat-release.policy.ts` nhánh không có dòng tháng (`K1`).

**Kịch bản:** Request như VD-F14w, tới 01/01 chưa cấp.
- Lượt quét giữ 3 tháng, 1.500.000 đ.
- Cấp xong 20/02/2027, ngày cuối 19/05. Các tháng bắt đầu 20/02, 20/03, 20/04.
- IT hủy gia hạn, đã trả tới 19/03, nên `endsOn` = 20/03.

| Cách tính | Tháng cuối | Trả lại |
| --- | --- | --- |
| Mã hiện nay | 4 | 2 × 500.000 − 306.452 = **693.548 đ** |
| Theo chữ PLAN (không vượt 3) | 3 | 500.000 − 306.452 = **193.548 đ** |

Hụt 500.000 đ. Cấp từ tháng 3, trả tới tháng 4 thì trả 0 đ. `K1` không có lượt chốt tháng hay dọn năm cũ, nên phần này nằm lại.

**Gốc lỗi:** `yearStartMonths` là **số lượng** tháng, PLAN dùng nó như **số thứ tự** tháng trong năm. Hai thứ chỉ trùng nhau khi tháng đầu là tháng 1.

**Bằng chứng:**
- `src/modules/requests/grant/seat-release.policy.ts`: `revocationBreakdown` nhánh không có `months`, `lastMonthOf`, `firstMonthOf` (`YEAR_START` luôn là 1).
- `src/core/seat-month-cost.ts`: `releaseOnRevocation` trả 0 khi `lastMonth` nhỏ hơn tháng của `endsOn`.
- `commitment-month-settlement-prior-year.service.spec.ts:161`: _leaving K1 untouched_.

**Chữ thay (PLAN, ô _Đổi_ của dòng đó):**
> `revocationBreakdown`: cam kết `YEAR_START` của `K1` có `yearStartMonths` ⟹ tháng cuối của phép tính = `b + yearStartMonths − 1`, tối đa 12, **thay** cho tháng suy từ `lastMonthBeginsOn`. `b` = tháng của `granted_on` khi ngày đó thuộc `commitment.year`, ngược lại `b = 1`. `yearStartMonths = 0` ⟹ không trả gì. `granted_on` lấy từ `listSeatTermsOfRequests`, không lấy ở `year_start_seat_holds` (trống khi chưa cấp lúc quét). Điều chuyển dùng cùng luật. Phép chặn `endsOn > coverage.endDate` giữ nguyên.

VD kèm theo: xem R-27.

### R-27 · Required · VD-F14z không dựng được: Request nhóm không nhận `K1`

**Vị trí:** SPEC VD-F14z; PLAN đoạn `afterGrant` (câu _`heldMonths` của nhóm…_).

**Kịch bản:** VD đòi _nhóm `K1` hai người_. `checkGroupPlan` chỉ nhận `K2`, mọi loại khác bị từ chối `KIND_NOT_MULTI_SEAT`. Coder sẽ dừng, hoặc chèn thẳng SQL một trạng thái không thể có. Khi đó phép thu hồi `K1`, là phần PLAN có sửa, không có VD thật nào giữ.

**Bằng chứng:** `src/modules/requests/group-request/group-request.policy.ts:27-34`.

**Chữ thay (SPEC, thay cả dòng VD-F14z):**
> | VD-F14z | Request `K1` như VD-F14w, tới 01/01 chưa cấp (cam kết 2027 là 1.500.000 đ); cấp xong 20/02/2027, ngày cuối 19/05; chưa có hóa đơn | Hoàn tất thu hồi, hủy gia hạn, đã trả tới 19/03 | Trả 693.548 đ, còn giữ 806.452 đ | integration |

Thêm vào MUT-F14g: _giới hạn thu hồi `K1` bằng số tháng thay vì tháng cuối_ ⟹ VD-F14z.

**Chữ thay (PLAN):** bỏ câu _`heldMonths` của nhóm lấy từ dòng tiền năm duyệt của đúng người_, thay bằng:
> `K1` luôn là Request một người (`checkGroupPlan`), `heldMonths` = `amountMonths` của Request.

### R-28 · Required · `K1` đóng sớm vẫn bị đếm theo tháng lịch ở lượt 01/01

**Vị trí:** PLAN dòng `year-start-commitments.policy.ts` (_số tháng tới `lastDayOfSeat`_) và dòng batch (_một hàm thuần dựng tập tháng_). SPEC mục _Riêng `K1`_ yêu cầu đếm theo ngày bắt đầu tháng.

**Kịch bản:** `K1` như VD-F14w, cấp xong 10/12.
- Ngày 15/12 hoàn tất thu hồi, đã trả tới 09/01/2027, để dùng hết kỳ. `valid_until` = 09/01, seat vẫn đứng ở 01/01.
- `settled.months` = 2, vì `S` theo ngày cuối đã ghi 09/03.
- `yearStartMonthsOf` đếm tháng lịch, tháng 1 còn ngày ⟹ giữ 1 tháng, 500.000 đ.
- Tháng kế tiếp bắt đầu 10/01, sau ngày đóng ⟹ đúng phải là 0.

Thu hồi đã xong từ 2026 nên F9 (chỉ lấy từ 01/01) không trả bù. `K1` không có lượt dọn, nên 500.000 đ bị giữ thừa mãi.

PLAN cũng chưa nói hàm chung không được sinh dòng tháng cho `K1`, trong khi câu _tổng tiền, dòng tháng và bảng này đều lấy từ tập đó_ dễ khiến coder sinh.

**Bằng chứng:**
- `year-start-commitments.policy.ts`: `yearStartMonthsOf` đếm từ tháng của 01/01 tới tháng của ngày cuối.
- `year-start-commitments-batch.service.ts`, `judgeAll`: `months` chỉ đặt khi `K2`.
- `src/modules/licensing/provisioning/revocation.policy.ts`, `planCompletion`: `UNTIL_PAID_END` cho `endOn = paidThroughOn`.

**Chữ thay (PLAN, thêm vào ô _Đổi_ của dòng `year-start-commitments.policy.ts`):**
> Seat `K1` có `settled`: _số tháng tới `lastDayOfSeat`_ đếm bằng `monthsBeginningIn`, neo ở `grantedOn` (chưa cấp thì 01/01), `end` = `lastDayOfSeat`; không dùng `yearStartMonthsOf`. Kết quả 0 ⟹ seat không giữ tiền. `K1` **không** sinh dòng tháng của cam kết (`HoldItem.months` để trống như nay); chỉ tổng tiền và `year_start_seat_holds` lấy số này. `year-start-kept-seats.service.ts` dùng cùng cách cắt.

**VD thêm (SPEC):**
> | VD-F14z2 | `K1` như VD-F14w, cấp xong 10/12; 15/12 hoàn tất thu hồi, hủy gia hạn, đã trả và dùng tới 09/01/2027 | Chạy lượt 01/01 | Không có cam kết 2027 | integration |

### R-29 · Required · Hóa đơn `K1` ghi trước khi hoàn tất cấp làm tổng hai năm vượt số đã duyệt

**Vị trí:** SPEC bảng ký hiệu (`N`) và mục _Riêng `K1`_; PLAN `settledNextYearOf`, `unusedApprovalMonthsOf`.

**Kịch bản:** Request như VD-F14w (`T = 3`, cam kết 2026 là 1.000.000 đ).
- IT mở việc cấp và mua ngày 28/12. Finance ký hóa đơn tháng 12, 500.000 đ trừ vào cam kết 2026.
- Hoàn tất cấp 05/01.
- Lượt 01/01 thấy `N = 0`, giữ đủ 3 tháng = 1.500.000 đ.
- Lúc hoàn tất cấp, phần còn lại 500.000 đ của 2026 được trả.

Tổng: 500.000 đã chi + 1.500.000 đang giữ = **2.000.000 đ**, trong khi duyệt 1.500.000 đ. Trái câu _Tổng số tháng hai năm không vượt số đã duyệt_.

Biến thể trong cùng năm: mở việc cấp 28/11, hóa đơn tháng 11 đã ký, hoàn tất 02/12. Phép trả lấy hết 500.000 đ còn lại của 2026, nên hóa đơn tháng 12 không còn cam kết để trừ, còn 2027 giữ thừa 1 tháng.

**Bằng chứng:**
- `purchase-invoice-charge.policy.ts:5`: nhận hóa đơn từ `AWAITING_EXECUTION`, `EXECUTING`.
- `labels/purchase-invoice-labels.policy.ts:6`: tháng ngoài kỳ chỉ bị đánh dấu, không bị từ chối.
- `src/modules/budgets/budget/invoice.policy.ts`, `bookPurchaseInvoice`: trừ vào cam kết theo năm của tháng dịch vụ.

**Chữ thay (SPEC, thêm gạch đầu dòng ở _Riêng `K1` trả tháng_):**
> - Tháng của năm duyệt đã có hóa đơn được ký (`CONFIRMED`) trước khi hoàn tất cấp cũng là tháng đã dùng. `N` của `K1` = số tháng của quyền bắt đầu trong năm duyệt + số tháng dịch vụ của năm duyệt đã có hóa đơn ký mà **trước tháng hoàn tất cấp**. Chưa cấp, hoặc cấp sang năm sau ⟹ `N` = số tháng dịch vụ của năm duyệt đã có hóa đơn ký. Phần trả của năm duyệt = (số tháng đã giữ − `N`) × giá tháng, không âm, kẹp theo phần còn giữ. Hóa đơn ký sau lúc tính là thực chi, không tính lại.

**Chữ thay (PLAN):**
> `settledNextYearOf` và `unusedApprovalMonthsOf` thêm `invoicedMonthsBeforeGrant: number` (`K2` luôn 0): số `serviceMonth` phân biệt thuộc năm duyệt của hóa đơn `CONFIRMED` của Request, nhỏ hơn tháng của `grantedOn` khi có. Đọc cạnh `confirmedInvoiceIdsByRequests`, một câu cho cả batch.

**VD thêm (SPEC):**
> | VD-F14z3 | `K1` như VD-F14w; quyền tạo 28/12, hóa đơn tháng 12 là 500.000 đ đã ký ngày 30/12; hoàn tất cấp 05/01, ngày cuối 27/03 | Lượt 01/01 rồi hoàn tất cấp | Cam kết 2027 là 1.000.000 đ; cam kết 2026: đã chi 500.000, trả 500.000, còn 0 đ | integration |

## 3. Tính tay các VD của `K1`

| VD | Phép tính | Kết quả |
| --- | --- | --- |
| F14w | `T`=3, `N`=1, `S`=2 | Trả 500.000; 2027 giữ 1.000.000. Khớp |
| F14x | Lượt trước: neo 01/01, `S`=12; cấp trước: 05/01, 05/02, 05/03 | Cả hai thứ tự 1.500.000; 2026 còn 0. Khớp |
| F14y | Giữ 3 tháng, dùng 20/04, 20/05, 20/06 | Trả 0. Khớp |
| F14z | — | Không dựng được (R-27) |
| T-RQ2 (K1) | 2 + 7 = 9 tháng × 600.000 | 5.400.000, giá tháng 600.000. Khớp |

## 4. Bốn ca trong câu 3 của brief

- **Hóa đơn tháng đầu ghi trước:** trả nhầm, xem R-29. Riêng hóa đơn của đúng tháng cấp thì phép trả đúng.
- **Nhóm có người cấp trước, người cấp sau:** không xảy ra với `K1` (R-27).
- **Quyền rút hoặc cấp thất bại:** Request đơn trả hết phần còn giữ ở cả hai năm. Không có lỗi.
- **Đổi gói tại chỗ:** chỉ dành cho `K2`; listener hiện có ghi cứng `provisioningType: 'K2'`. Không có lỗi.

Chạy bù F9 cho `K1` cũng ổn. `lockOfRequest` khóa mọi năm của Request, nên việc đọc cam kết năm duyệt không thêm lượt khóa mới. Cam kết đã trả hết bị loại vì không còn `HELD`; cam kết trả một phần được `releasedFor` chặn theo `reference`.

## 5. Kết luận

**Chưa giao được.** Chép chữ thay của R-26 → R-29 thì theo tôi giao được. R-29 đổi định nghĩa `N` của `K1`, nên phiên chính cần tính lại tay VD-F14w → F14z3 sau khi sửa.

## 6. Phần chưa kiểm

- Chỉ đọc mã và tính tay. Chưa chạy test, migration, đột biến, `arch:check`, hay lịch khóa hai kết nối.
- Chưa soát lại F1 → F8, F10, F12, vì ngoài phạm vi lượt này.
- Chưa mở lại từng dòng mã của R-20, R-24, R-25; chỉ đối chiếu chữ sửa với báo cáo 11 và các hàm nêu ở bảng mục 1.
- Lượt này do Opus đọc, không phải Codex.
