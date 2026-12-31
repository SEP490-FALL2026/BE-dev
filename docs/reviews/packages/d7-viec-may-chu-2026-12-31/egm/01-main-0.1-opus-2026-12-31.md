# Báo cáo EGM gói 7D, ba vòng chính

## 1. Thông tin lượt soát

- **Model:** Claude Opus 5.6 (`claude-opus-5-6`), chỉ đọc. **Ngày:** 31/12/2026.
- **SHA:** `origin/int/d6` `53900c9bee0659ab41039abcd98ae2a7bfc55504`; `origin/dev` `c0765cf00455cfd644fdf28c69495a52b3d06a73`; tài liệu ở HEAD `72e0f91acfea70db4b0c77cdff958e9e277f782e`.
- **Tài liệu đã đọc:**
  - Đọc trọn: SPEC, PLAN, PROMPT của gói; ba persona (tệp adapter và bản gốc).
  - `D31-26` → `D31-32`.
  - PLAN gói 7C, mỗi dòng cắt ở 900 ký tự.
  - Các dòng `QĐ` khớp mã SPEC dẫn trong `project-decisions.md`, có dòng bị cắt ở 1.800 ký tự.
- **Mã đã đọc trọn:**
  - S6: `budget-check.{repo,service,policy}.ts`, `carried-over-rows.repo.ts`, `reserve-draw.ts`, spec trần 20 %.
  - S1: trigger `20261231050000`, `purchase-invoice-confirmation.service.ts`, `purchase-invoice-decisions.controller.ts`.
  - S3, S9: `purchase-invoice-subscription-link.service.ts`, `purchase-invoice-labels.policy.ts`, `purchase-invoice-pool-expectation.service.ts`, `pricesOfMonth`, `recordPriceChange`.
  - S4: `cycle-deadline.service.ts`.
  - S5, S10: `analysis-held-tool.policy.ts`, `analysis-holding.policy.ts`, `analysis-postcheck.policy.ts`.
  - S7, S8, S11: `invoice-prefill.policy.ts`, `invoice-layout.policy.ts`, `invoice-date.policy.ts`, `invoice-span.policy.ts`, `invoice-reading.service.ts`, `invoice-reading.repo.ts`, `invoice-reading.types.ts`.
  - S12, S13: `employee-maintenance.service.ts`, `employee-correction.policy.ts`, `profile-correction.*`, `revocation.service.ts`, `revocation-recorder.service.ts`, `plan-switch-revocation.service.ts`.
- **Đã chạy hàm thuần** bằng tệp tạm ngoài repo: `checkBudget`, `buildInvoicePrefill`, `layoutOf`, `mapInvoice`, `periodOf`, `heldToolReadingOf`, `postCheck`, `matchPurchaseInvoice`, `expectedPoolAmountOf`, `subscriptionMonthOutsideTerm`.
  - Công thức mới của S6 và các đột biến của nó là tôi tự viết lại theo SPEC, vì mã chưa có.
- **Chỉ đọc một phần:** `purchase-invoice-plan.service.ts`, `purchase-invoice.repo.ts`, `database-business.md` (bảng khóa), `module-structure.md` (140 dòng đầu), `AGENTS.md` của BE (`AGENTS.md:1-200`), `invoice-reading-run.service.ts`, test của các module.
- **Chưa đọc, chưa kiểm:** `ARCHITECTURE.md` (**thiếu so với brief**); BRD (`BR-MF5-04`, `FR-5.13`); SPEC của 7C; phần FE; không chạy test dự án, không chạy migration trên database thật, không chạy cổng kiến trúc.

## 2. Kết luận từng vai

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| 1. egm-design | **Chưa đạt** | 0 | 7 | 3 |
| 2. egm-codebase-details | **Chưa đạt** | 0 | 7 | 6 |
| 3. egm-implementation-readiness | **Chưa đạt** | 0 | 9 | 3 |

Khung của 13 việc đúng hướng, số của `VD-S6a` → `h` khớp. Chỗ phải sửa trước khi giao:

- Luật chữ của S5 và S10 làm sai những câu hiện đang đúng.
- `VD-S7d` không thể đạt.
- Hai đột biến của S6, một của S7 và một của S10 không bị bắt như bảng ghi.
- S6 còn một đường lách.
- S9 vẫn mở phiếu lệch qua đơn giá gốc.

---

## 3A. Vai egm-design

### D-1 · Required · S6: còn cách lách thứ ba, qua _bổ sung hồ sơ_ hoặc _trả về_
**Chỗ:** SPEC S6, dòng _Mục bị … trả về … không tính_ và _Request từng qua lần đầu không xét lại (Q-10 = B)_.

**Bằng chứng (đọc mã, chưa chạy trên database):**
- `carried-over-rows.repo.ts`, `pendingSpendCondition`: mục chờ xác nhận mà có `request_supplements` tạo sau lần kiểm thì thôi tính là đang chờ.
- `budget-check.repo.ts`, `hasPassedSubmission`: trả `true` chỉ cần từng có một lần `SUBMISSION` ra `USES_RESERVE`, kể cả chưa xác nhận.
- `budget-check.service.ts`, `reserveCapOf`: đã từng qua ⟹ không xét trần.

**Ví dụ** (còn 0, dự phòng 100 triệu, trần 20 triệu):
1. Trình mục 1 (16 triệu) ⟹ chờ xác nhận.
2. Trưởng phòng bổ sung hồ sơ, giảm còn 15 triệu ⟹ mục 1 không còn được tính.
3. Trình mục 2 (15 triệu) ⟹ `others` = 0, `draw` = 15, qua.
4. Trình lại mục 1 ⟹ không xét trần, qua.

Tổng lấy từ dự phòng là 30 triệu. Một mình trưởng phòng làm được, trong khi `D31-29` ghi _bịt cả hai_.

**Chữ thay** (nếu Owner chọn bịt, xem câu 1 mục 4), thêm vào sau định nghĩa _Còn hiệu lực_:
> Mục **đã từng qua lần kiểm đầu và đang chờ trình lại** (`AWAITING_SPEND_SUBMISSION` sau khi bổ sung hồ sơ hoặc bị trả về, `AWAITING_REQUESTER_REVISION`) cũng tính vào `others` và `exempted` khi xét trần của mục khác, theo số tiền hiện tại của mục, vì khi trình lại nó không bị xét trần nữa. Mục bị từ chối, bị rút, hoặc chưa từng qua thì không tính.

Khi đó sửa `VD-S6f` thành _mục 1 bị chặn từ đầu, chưa từng qua_, và thêm:
> | VD-S6i | Còn 0, trần 20; mục 1 là 16 triệu chờ xác nhận, trưởng phòng bổ sung hồ sơ còn 15 | Trình mục 2 là 15 triệu | Mục 2 bị chặn, `draw` 30 triệu | integration |

### D-2 · Required · S6: công thức mới chặn mục 0 đồng
**Chỗ:** SPEC S6, `overBase = cost + exempted − left; không lớn hơn 0 thì không xét trần`.

**Vì sao sai:** `checkBudget` hiện có luật _a cost of nothing is over nothing_ (hàm `over`, `A5-2`, `QĐ-109b`: gia hạn mà kỳ mới bắt đầu năm sau tốn 0 đồng năm nay). Công thức mới bỏ mất luật này.

**Kết quả chạy:** cơ sở 30, dự phòng 100, hai mục trước 15 + 15 chưa xác nhận, Request khác đang chờ 40, mục đang xét 0 đồng. Nay `WITHIN_BASE`; theo công thức mới `CAP`, `draw` 30.

**Chữ thay:**
> `overBase = cost + exempted − left`; `cost` bằng 0 **hoặc** `overBase` không lớn hơn 0 thì không xét trần.

Thêm:
> | VD-S6j | Phiếu có hai mục 15 triệu chờ xác nhận, số còn lại đã âm vì Request khác; mục 3 tốn 0 đồng năm nay | Trình mục 3 | Trong số cơ sở, không bị trần chặn | unit |

### D-3 · Required · S9: đơn giá gốc không có lịch sử, nên hóa đơn kỳ cũ vẫn có thể mở phiếu lệch
**Chỗ:** SPEC S9 và `VD-S9a` (_không lệch, ký không mở phiếu lệch_).

**Bằng chứng:**
- `purchase-invoice-subscription-link.service.ts:112`: khi `comesOriginalPrice` của kỳ (trường `comparesOriginalPrice`) là `true`, đơn giá kỳ vọng lấy từ `getSubscriptionOriginalPrice(subscriptionId)`. Đó là giá gốc **hiện tại** của thuê bao, không theo tháng.
- IT sửa được giá gốc ở `subscription-change.service.ts:161`.
- Chạy `matchPurchaseInvoice` với hóa đơn 100.000, giá gốc hiện tại 120.000 ⟹ `PRICE_QUANTITY_EXCEPTION`, lý do `UNIT_PRICE`. Kết quả này mở phiếu lệch khi ký (chú thích đầu lớp `PurchaseInvoiceConfirmationService`).

**Ví dụ:** ngày 10/12 IT sửa cả giá dòng lẫn giá gốc thành 120.000. Hóa đơn tháng 11 đơn giá 100.000: số tiền khớp nhưng vẫn báo lệch đơn giá. Việc N11 của gói 7C xóa giá gốc khi giá dòng đổi, nhưng IT nhập lại giá gốc mới là gặp lại lỗi.

**Chữ thay**, thêm vào SPEC S9:
> Tháng hóa đơn (hoặc tháng mua) có giá dòng **khác giá dòng hiện tại** ⟹ không so đơn giá gốc (`comparesOriginalPrice = false`), vì giá gốc chỉ có bản hiện tại. Số tiền vẫn so theo giá của kỳ.

Thêm:
> | VD-S9e | Như a, và IT đã sửa giá gốc của thuê bao thành 120.000 | Nộp hóa đơn tháng 11, đơn giá 100.000 | Không lệch đơn giá, ký không mở phiếu lệch | integration |

PLAN Task 4 bước 2 thêm: _`seatsOfSelectedLines` trả thêm `repriced: boolean` (có dòng nào giá của kỳ khác giá đang ghi); `periodLinesBilling` và `seatPurchaseBilling` đặt `comparesOriginalPrice` là `false` khi `repriced`; riêng `seatPurchaseBilling` tính `repriced` theo tháng mua_.

### D-4 · Required · S5: luật _từ loại trừ sau từ phủ định và trước tên công cụ_ làm sai câu đang đúng
**Chỗ:** SPEC S5, gạch _Đường AI trả lời_.

**Vì sao sai:** luật chỉ đòi thứ tự _phủ định … loại trừ … tên_, không đòi từ loại trừ nói về công cụ đó. Ngoài ra danh sách từ được so sau khi bỏ dấu, nên _trụ_ (trong _trụ sở_) trùng với _trừ_.

**Kết quả chạy `postCheck` hôm nay**, AI trả `CONTRADICTS`; cả năm câu đều ra `CONTRADICTS`, tức đang đúng:
- _Em không làm được ngoài văn phòng vì chưa có Canva_
- _Em không thể làm việc ngoài giờ vì không có Canva_
- _Em không có Figma và ngoài ra không có Canva_
- _Em không ở trụ sở nên không có Canva_
- _Phòng em không ở trụ sở và chưa có Canva_

Theo luật mới cả năm câu thành `SILENT`.

**Chữ thay:**
> **Đường AI trả lời** (`postCheck`): trong mệnh đề có trích dẫn, có từ loại trừ đứng trước tên công cụ đang giữ, có từ phủ định đứng trước từ loại trừ, và **giữa từ loại trừ và tên công cụ không có từ phủ định nào** ⟹ `SILENT`. _Ngoài ra_ không phải từ loại trừ. Mệnh đề có dấu thì so nguyên dấu (_trừ_ khác _trụ_); mệnh đề không dấu thì _tru so_ không tính.

Thêm:
> | VD-S5e | Năm câu: _Em không làm được ngoài văn phòng vì chưa có Canva_; _Em không thể làm việc ngoài giờ vì không có Canva_; _Em không có Figma và ngoài ra không có Canva_; _Em không ở trụ sở nên không có Canva_; _Phòng em không ở trụ sở và chưa có Canva_ | AI trả `CONTRADICTS` | `CONTRADICTS`, như nay | unit |

MUT-S5 thêm: _bỏ điều kiện không có phủ định ở giữa_ ⟹ `VD-S5e`.

### D-5 · Required · S10: từ _không, đang, có thể_ đứng xa vẫn chặn, và câu nói về người khác bị nhận là của người xin
**Chỗ:** SPEC S10, hai gạch _Không nhận khi trước …_ và _Ghế của người khác_.

**(a) Đọc được hai nghĩa.** _Trước bị thu hồi có … không …_ có thể hiểu là bất kỳ đâu phía trước, hoặc ngay sát trước. Câu rất tự nhiên _Em không thiết kế được vì ghế Canva của em đã bị thu hồi_ hôm nay ra `CONTRADICTS` (đã chạy), đúng. Hiểu theo nghĩa thứ nhất, cộng câu PLAN _phải ra `SILENT` chứ không rơi xuống `fallback`_, thì thành `SILENT`.

**(b) Mẫu thứ hai không đòi chủ thể.** `[đã|vừa|mới] bị thu hồi [ghế] <công cụ>` khớp cả _Bạn An vừa bị thu hồi ghế Canva_. Mẫu tiếng Anh khớp cả _An's Canva seat was revoked_. Cả hai câu hôm nay ra `SILENT` khi AI trả `CONTRADICTS` (đã chạy); theo mẫu mới thành `CONTRADICTS`, tức báo người xin mâu thuẫn vì chuyện của người khác. `VD-S10c` chỉ có dạng _của bạn An_ nên không bắt được.

**(c) Chưa nói dạng _của phòng em_.** Câu _Ghế Canva của phòng em đã bị thu hồi_, AI trả `CONSISTENT`, hôm nay ra `CONSISTENT` (đã chạy).

**Chữ thay** cho hai gạch đó:
> - **Không** nhận khi một trong các từ _sắp, sẽ, chưa, không, có thể, chuẩn bị, đang_ (hoặc _will be, is being, not_) đứng **liền trước** cụm _bị thu hồi_, chỉ cho phép xen _đã, vừa, mới, hề, phải_; hoặc _nếu, if_ đứng ở bất kỳ đâu phía trước trong mệnh đề; hoặc cùng câu có _cấp lại, trả lại, mở lại, restored_. Từ phủ định đứng xa hơn, thuộc ý khác, không ảnh hưởng.
> - **Chủ thể.** Mẫu có _của em, tôi, mình_ hoặc _my_: của người xin. Mẫu _bị thu hồi ghế X_ chỉ nhận khi chủ ngữ của mệnh đề là _em, tôi, mình, I_ hoặc trống. Có _của_ kèm người khác, có chủ ngữ là người khác, hoặc _<tên>'s_ ⟹ của người khác ⟹ `SILENT`, cả hai chiều. _Của phòng, nhóm em_: với `SAME_GROUP_HELD` ⟹ `SILENT`; với `DEPT_HAS_EQUIVALENT` ⟹ như phủ nhận.

Thêm:
> | VD-S10d | _Em không thiết kế được vì ghế Canva của em đã bị thu hồi_ | AI trả `CONTRADICTS` | `CONTRADICTS`, như nay | unit |
> | VD-S10e | _Bạn An vừa bị thu hồi ghế Canva_; _An's Canva seat was revoked_ | AI trả cả hai kiểu | `SILENT` | unit |

### D-6 · Required · S7: thuế vẫn gấp đôi khi bảng thuế tách nhiều dòng còn bảng hàng ghi một dòng tổng
**Chỗ:** SPEC S7, gạch đầu (_ghép từng cặp một_).

**Kết quả chạy:** bảng thuế 20.000 và 10.000, bảng hàng có dòng _VAT_ 30.000, `subtotal` 300.000, `total` 330.000, không đọc được tổng thuế ⟹ ô thuế 60.000. Không có cặp nào bằng nhau nên luật mới vẫn cho 60.000, dù `total − subtotal` nói rõ là 30.000. Đây là lỗi của chính luồng đang sửa (`D22-13`).

**Chữ thay** cho S7:
> Gọi `A` là tổng bảng thuế, `B` là tổng các dòng hàng được xếp là thuế, `D = total − subtotal` khi đọc được cả hai.
> 1. `D = A + B` ⟹ hai khoản thật, giữ cả hai.
> 2. `D` bằng `A` ⟹ chỉ lấy bảng thuế; bằng `B` ⟹ chỉ lấy các dòng hàng.
> 3. Còn lại (không có `D`, hoặc `D` không khớp gì) ⟹ dòng hàng có số tiền bằng một dòng bảng thuế coi là cùng khoản, ghép từng cặp một.

Thêm:
> | VD-S7f | Bảng thuế 20.000 và 10.000; dòng _VAT_ 30.000; `subtotal` 300.000, `total` 330.000 | Điền sẵn | 30.000. _Nay_: 60.000 | unit |

### D-7 · Required · S2: _số âm_ tính theo giá trị đã xác minh hay mọi giá trị đọc được
**Chỗ:** SPEC S2, _một trong `netAmount`, `subtotal`, `total` của tệp là số âm_.

**Vì sao:** `reconciliation.policy.ts` chỉ đưa vào cột `file` giá trị `VERIFIED`. Nhưng `netAmountOf` và `downgradeField` (`invoice-span.policy.ts`) giữ giá trị ở trạng thái `NEEDS_CHECK`, ví dụ `SUM_MISMATCH`. Giấy hoàn −1.500.000 đọc ra `NEEDS_CHECK` thì hai cách hiểu cho hai kết quả ngược nhau. Đây là vùng tiền nên coder phải dừng.

**Chữ thay:**
> … là số âm, **dù trạng thái là `VERIFIED` hay `NEEDS_CHECK`** (cảnh báo là để người xem lại). Cột `file` vẫn chỉ hiện giá trị `VERIFIED`, như nay.

Thêm:
> | VD-S2g | `total` −1.500.000 trạng thái `NEEDS_CHECK`, `netAmount` trống; IT nhập 1.500.000 | Finance mở đối chiếu | `['CREDIT_NOTE']`, `net` lệch, `file` `null` | unit |

### D-8 · Nit · S11: hóa đơn chỉ có **một** dòng, kỳ ngắn, đổi loại
Hóa đơn mua mới giữa tháng, một dòng kỳ _15/12 – 31/12_, nay là `PLAN`; sau khi sửa là `PRORATION`. Theo `resolveQuantityAndPrice` và `resolveLink`: số ghế giữ nguyên, nhưng đơn giá không còn suy từ thành tiền, không chọn dòng thuê bao, và có cảnh báo `SEAT_PURCHASE_LIKELY` khi đích là thuê bao. SPEC nên ghi rõ là chấp nhận.
> | VD-S11e | Một dòng duy nhất 3 ghế, đơn giá 100.000, kỳ _15/12/2026 – 31/12/2026_ | Điền sẵn | `PRORATION`; số ghế 3, đơn giá 100.000, cần kiểm | unit |

### D-9 · Nit · S6: hàng chờ không có số tiền vượt khi mục tự nó vừa số cơ sở
`spend-queue-outcome.service.ts:41` lấy `overByMinor ?? overBaseByMinor`; ca `VD-S6d` cả hai trống nên màn chờ báo chặn mà không có số. `QĐ-97c` đòi _lý do kèm số tiền vượt_. **Chữ thay** thêm vào PLAN Task 5 bước 3: _`SpendQueueOutcomeService`: `overByMinor ?? overBaseByMinor ?? reserveDrawMinor`_.

### D-10 · Nit · S1: người ký có thể ký số người khác vừa đổi
Finance A đổi phân loại sau khi Finance B đã xin mã; B ký mà không biết. Tổng tiền không đổi, nhật ký có đủ nên chấp nhận được, nhưng nên nói cho FE. Thêm vào Task 9: _màn ký tải lại hóa đơn ngay trước khi gửi mã_.

---

## 3B. Vai egm-codebase-details

### C-1 · Required · `VD-S7d` sai: dòng 15.000 không được xếp là thuế
**Kết quả chạy `buildInvoicePrefill`** đúng ví dụ, không có tổng thuế: loại dòng `PLAN:300000, TAX:30000, PLAN:15000`, ô thuế 60.000. Ghép xong chỉ còn **30.000**, không thể ra 45.000. Lý do: `isTaxArithmeticMatch` (`invoice-layout.policy.ts`) đòi số tiền bằng một dòng bảng thuế, bằng tổng thuế, hoặc bằng `total − subtotal`. Thêm `total` 345.000 thì dòng 15.000 vẫn là `PLAN`; có tổng thuế 45.000 thì hôm nay đã ra 45.000. Coder không được sửa kỳ vọng VD nên sẽ kẹt, hoặc nới bộ phân loại.

**Chữ thay** (dùng luôn cho luật _còn dư một_, hiện chưa có VD nào):
> | VD-S7d | Bảng thuế 30.000; bảng hàng hai dòng _VAT 10%_ 30.000 và _PST tax_ 30.000; không có `total` | Điền sẵn | 60.000: một cặp ghép, còn dư một. _Nay_: 90.000 | unit |

(Số 90.000 là kết quả chạy.)

### C-2 · Required · `VD-S5d`: câu _Em không có Canva_ ở đường tự dò không ra `CONTRADICTS`
**Kết quả chạy `heldToolReadingOf`:** `null`. `vietnamesePossession` đòi có _công cụ, phần mềm, ứng dụng_ sau _không có_. SPEC ghi _cả hai đường … như nay_ nên sai với câu này.

**Chữ thay:**
> | VD-S5d | _Em không có công cụ nào của Canva._; _Em không có công cụ nào._ | Cả hai đường | `CONTRADICTS`, như nay | unit |
> | VD-S5f | _Em không có Canva_ | Đường AI, AI trả `CONTRADICTS`; tự dò | `CONTRADICTS`; không báo, như nay | unit |

### C-3 · Required · S1: _thư không ghi số tiền_ là sai
`purchase-invoice-signing-mail.service.ts` gửi `netAmountVnd: formatAmount(input.netMinor, 0)`. Kết luận vẫn đúng vì sửa thuế không đổi tiền hàng, nhưng lý do ghi trong SPEC trái mã.

**Chữ thay:**
> Mã ký đã gửi trước khi sửa vẫn dùng được: mã xác nhận người ký; thư chỉ ghi **tiền hàng chưa thuế**, là số không đổi khi sửa phân loại.

### C-4 · Required · S10: _cùng câu có cấp lại_ không làm được trong hàm PLAN chỉ định
PLAN đặt việc nhận ở `holdingClaimInfoOf(clause, names)`. Hàm này chỉ nhận **mệnh đề**; `CLAUSE_BOUNDARY` (`analysis-postcheck.policy.ts`) cắt ở dấu phẩy. Với _Ghế Canva của em đã bị thu hồi, nay đã được cấp lại_, hàm chỉ thấy nửa đầu ⟹ `REVOKED` ⟹ `CONTRADICTS`, trái SPEC. `VD-S10b` dùng câu không có dấu phẩy nên không lộ.

**Chữ thay** ở PLAN Task 1 bước 3:
> `relationForClaim` nhận thêm `sentence: string`, là `fullSentenceAround(normSource, at, at + normQuote.length)` tính ở `resolveNamedRelation`. Câu có _cấp lại, trả lại, mở lại, restored_ mà mệnh đề ra `REVOKED` ⟹ `SILENT`. `analysis-postcheck.policy.ts` còn 487 trên 500 dòng cho phép: phần nhận dạng đặt ở `analysis-holding.policy.ts`.

`VD-S10b` thêm câu _Ghế Canva của em đã bị thu hồi, nay đã được cấp lại_.

### C-5 · Required · S13: PLAN thiếu tệp, và test đang có sẽ đỏ
- `RevocationOpeningQuery` nhánh `CLOSED_FAILED` dùng `findClosedFailedRevocationFor`; hàm này chỉ chọn `{ id, closedAt }` (`revocation-read.repo.ts:328-344`), không có hạn. Tệp này không có trong danh sách sửa.
- `RevocationService` không có repo của tác vụ nên không _đọc lại_ được nếu không thêm phụ thuộc. `RevocationRecorder.record` đã tính sẵn `effectiveTiming(standing)`.
- Ba phép so nguyên đối tượng sẽ đỏ: `provisioning-revocation-open.integration-spec.ts:149` và `:166`; `provisioning-revocation-opening-query.service.spec.ts:39-42`. PLAN chỉ nhắc đối tượng giả của `expiry`, `offboarding`, `role-right`.

**Chữ thay** cho Task 11 bước 2:
> `OpenedRevocation.dueOn: BusinessDate | null`. `RevocationRecorder.record` trả `Promise<BusinessDate | null>`: tác vụ chưa `COMPLETED` thì trả `effectiveTiming(standing).dueOn` vừa ghi, đã `COMPLETED` thì trả `task.dueOn`; `RevocationService.open` dùng giá trị đó, không đọc lại, không thêm phụ thuộc. Nhánh `existing` của tác vụ đang sống trả `live.dueOn`; nhánh `CLOSED_FAILED`: `findClosedFailedRevocationFor` chọn thêm `dueOn` (đổi bằng `fromDateColumn`). Sửa thêm `revocation-recorder.service.ts`, `revocation-read.repo.ts`. Kỳ vọng cũ thêm `dueOn`, lý do `SPEC S13`: `provisioning-revocation-open.integration-spec.ts` (2 chỗ), `provisioning-revocation-opening-query.service.spec.ts`.

### C-6 · Required · S12: hàm thuần nằm hai chỗ, và đường lệnh `ops` thiếu dữ kiện
- _Tệp_ ghi `employee/hire-date-correction/….policy.ts`, còn _Tạo ra_ ghi `organization/public/hire-date-correction.policy.ts`.
- `planProfileCorrection(current, input, today)` không có ngày xếp phòng đầu tiên. `ProfileCorrectionService` chỉ tiêm `OrganizationApi`, `OrganizationReadApi`, `AuditApi`, `NotificationsApi`. Hàm đọc chỗ ở là `OrganizationHistoryApi.placementsOf(employeeId, tx)`, PLAN không nhắc.
- `public/employee-placement.policy.ts` là luật dùng chung cùng kiểu và đã được đăng ký người dùng trong `policy-ownership.gate-spec.ts`. Cổng này chỉ kiểm tệp đã đăng ký nên không đỏ nếu quên, nhưng nên đăng ký.

**Chữ thay** ở Task 10:
> **Tệp:** mới `organization/public/hire-date-correction.policy.ts` (hàm thuần, chỉ import `src/core`), `organization/employee/hire-date-correction/hire-date-correction.{controller,service,dto}.ts`; sửa thêm `test/gates/policy-ownership.gate-spec.ts` (đăng ký hàm, hai nơi dùng).
> **Bước 3:** `planProfileCorrection(current, input, today, firstPlacedOn: BusinessDate | null)`; `ProfileCorrectionService` tiêm thêm `OrganizationHistoryApi`, đọc `placementsOf` trong cùng giao dịch, chỉ khi có `hireDate`. Mã từ chối giữ dạng `PROFILE.<mã>`.

### C-7 · Required · S11: đặt hàm sai cửa của nhóm, trùng hàm đang có, và tệp sát trần dòng
- `repair/` là một nhóm; điểm vào là `invoice-repair.policy.ts`. `invoice-span.policy.ts` lấy `periodOf`, `dateOf` qua tệp đó. `module-structure.md` và luật `group-entry-from-capability` cấm import thẳng `repair/invoice-date.policy.ts`.
- `prefill/invoice-layout.policy.ts` đã có `periodDurationDays` và `isShortPeriod` (ngưỡng 28, năm mặc định 2026). Với dòng đọc thật, hàm này không có tác dụng vì `period.value` của khoảng lẻ là `null` (chạy `mapInvoice`: `NEEDS_CHECK`, `AMBIGUOUS`). Thêm hàm mới mà để nguyên hàm cũ là hai luật cho một việc.
- `invoice-span.policy.ts` đang 495 dòng tính theo luật ESLint (trần 500), tôi tự đếm bằng cách bỏ dòng trống và chú thích.

**Chữ thay** ở Task 6:
> `isPartialPeriodText` đặt ở `repair/invoice-date.policy.ts` và xuất lại qua `repair/invoice-repair.policy.ts`. Bỏ `isShortPeriod`; `periodDurationDays` và các regex khoảng ngày chuyển vào hàm mới, test cũ của chúng chuyển theo. `invoice-span.policy.ts` chỉ thêm trường ở `lineSchema`, một tên import và một lời gọi trong `mapLines`; quá 500 dòng thì tách `mapLines` sang tệp riêng, không thêm miễn trừ lint.

### C-8 · Nit · S9: nhánh dự phòng vẫn dùng giá hiện tại
`periodLinesBilling`, nhánh _chưa mở sổ_ và nhánh _không có dòng_, lấy trần từ `seatPricingOf` (giá dòng hiện tại) và số kỳ vọng từ `period.monthlyPriceMinor`. SPEC nói áp cho cả trần. Nhánh này hiếm. Thêm vào Task 4: _nhánh `wholeSubscriptionSource`: giữ nguyên, ghi vào PROGRESS_.

### C-9 · Nit · S6: chỗ phải sửa theo mà PLAN không liệt kê
- Câu đọc cũ của `earlierTicketCost` không lấy `c.ran_at` trong `latest`; `pendingSpendCondition` cần cột này.
- Chữ mô tả luật cũ: `src/core/reserve-draw.ts` (chú thích và tên tham số `costWithEarlierMinor`), `requests/README.md:144` (_các mục trước cùng phiếu đã qua_), chú thích ở `budget-check.policy.ts:79`, `budget-check.service.ts:309`.
- Test nằm ở `test/integration/requests/spend-budget-check-reserve-cap.integration-spec.ts`, không ở `requests/spend/`.
- `Docs`: `QĐ-117k`(1), `QĐ-126d` cần một dòng dẫn `D31-29`; việc của điều phối.

### C-10 · Nit · S4: _bốn ca cũ của `BR-MF4-03`_ thật ra là hai
`budget-cycle-deadline.integration-spec.ts` có hai ca mang mã này (dòng 64 và 111). Tệp còn một ca `it.skip('BR-MF4-09 …')` đúng tình huống _phòng không có trưởng phòng, đã có phiên bản_; nên viết trọn trong Task 8. **Chữ thay:** _Mọi ca đang có của tệp giữ nguyên; viết trọn ca `BR-MF4-09` đang bỏ qua._

### C-11 · Nit · 13 việc hay 14 việc
`D31-26` ghi **14** việc. Việc thứ 14 (_chữ của thông báo theo dõi mẫu_) nằm ở gói 7A, mục A12 (`d7-seed-ci-2026-12-27/SPEC.md:109`). Thêm vào đầu SPEC: _Việc thứ 14 của `D31-26` làm ở gói 7A, A12._

### C-12 · Nit · Chạm nhau với gói 7C
- 7C Task 3 thêm cổng kiểm mã người viết hoa, với danh sách DTO `:id` ghi tay. Route mới của S12 phải dùng `personId()` và có tên trong danh sách nếu 7C gộp trước.
- 7C Task 8 (N11) xóa giá gốc khi giá dòng đổi, cùng vùng với S9 và D-3. Hai bên không trái nhau, nhưng `VD-S9a` phải xanh cả trước và sau khi gộp.
- Task 13 của 7C và Task 1 của 7D cùng nhánh, khác tệp, không chạm.

### C-13 · Nit · S8: PLAN ghi thiếu ca đỏ
`VD-S8d` hôm nay cũng đỏ: `enqueue` trả bản cũ trước khi trừ lượt nên không bao giờ ra `RATE_LIMITED`. **Chữ thay:** _đỏ ở a, b, d, e_.

---

## 3C. Vai egm-implementation-readiness

### R-1 · Required · MUT-S6: hai đột biến không bị bắt bằng VD đã ghi
**Kết quả chạy:**
- _Cộng cả mục bị trả về_ trên `VD-S6f`: vẫn `USES_RESERVE`, `draw` 15. Vì `draw = min(cost + others, overBase)` và `overBase` chỉ có 15. Muốn bắt phải có Request khác đã ăn vào dự phòng: thêm một Request 15 triệu đang chờ thì đột biến cho `CAP/30`, bản đúng cho 15.
- _Cộng phiếu khác_ trên `VD-S6g`: chỉ bắt được nếu hai Request nằm trong **hai phiếu**. Request lẻ có `ticket` trống, `reserveCapOf` trả về sớm, câu đọc không chạy.

**Chữ thay:**
> | VD-S6f | Còn 0, trần 20; một Request ngoài phiếu 15 triệu đang chờ người duyệt chi; mục 1 (15 triệu) bị chặn từ đầu | Trình mục 2 là 15 triệu | Không bị trần chặn, `draw` 15 triệu | integration |
> | VD-S6g | **Hai phiếu** khác nhau, mỗi phiếu một mục 15 triệu | Trình cả hai | Không cộng nhau, mỗi mục `draw` 15 triệu | integration |

(Nếu Owner giữ _trả về thì không tính_ ở câu 1, mục 1 của `VD-S6f` dùng trạng thái _bị trả về_ như bản cũ.)

### R-2 · Required · MUT-S7, đột biến thứ ba không bị bắt
_Ghép một dòng bảng thuế với mọi dòng cùng số_ giao cho `VD-S7d`, nhưng ví dụ cũ chỉ có một dòng 30.000 nên đột biến cho cùng kết quả. Bản thay ở C-1 (hai dòng 30.000) bắt được: đúng là 60.000, đột biến ra 30.000. Bảng MUT giữ mã `VD-S7d` sau khi thay.

### R-3 · Required · `VD-S1e`: có thể xanh vì lý do khác
Lệnh _đổi thuế và `state` cùng lúc_: nếu không điền đủ `decided_by_employee_id`, `decided_at`, `return_reason` thì CHECK `purchase_invoices_state_check` chặn, và đột biến _bỏ điều kiện `SUBMITTED` ở trigger_ vẫn xanh.

**Chữ thay** ở Task 2 bước 1:
> `VD-S1e`: lệnh đổi `state` ghi đủ cột của `RETURNED` hợp lệ. Mỗi lệnh bị chặn khẳng định mã `23001` (`restrict_violation`), không chỉ khẳng định có lỗi. Lệnh chuyển thuế giữ tổng đọc lại hai cột sau khi chạy.

### R-4 · Required · MUT-S10: bỏ từ _sắp_ không bị bắt
Với câu _Ghế Canva của em sắp bị thu hồi_, chữ _sắp_ đứng giữa nên mẫu nhận đã không khớp, dù có danh sách loại trừ hay không. Câu cần danh sách là _Em **sắp** bị thu hồi ghế Canva_ (mẫu thứ hai). `VD-S10b` thêm câu này. Các từ _nếu, chuẩn bị, có thể_ cũng chưa có ví dụ; thêm _Nếu ghế Canva của em bị thu hồi thì em không làm được_.

### R-5 · Required · Ngày cố định trong VD không chạy được trên đồng hồ thật
`VD-S3a`, `VD-S9a` → `c`, `VD-S12a` → `d`, `VD-S13a` ghi ngày cụ thể. Mã lấy _hôm nay_ từ đồng hồ: `recordChangedPrice` dùng `businessToday(new Date())` làm tháng hiệu lực. CI chạy tháng 01/2027 thì giá mới có hiệu lực từ tháng 01, không phải tháng 12. PLAN không nói nên coder phải tự chọn, trong vùng tiền.

**Chữ thay**, thêm vào _Ràng buộc chung_ của PLAN:
> Ngày trong bảng VD là ví dụ. Test integration dựng ngày tương đối với hôm nay của tổ chức: _tháng 12_ là tháng hiện tại, _tháng 11_ là tháng trước, _30/06_ là ngày cuối của kỳ đã hủy. Số tiền theo ngày (`VD-S9c`) tính lại theo số ngày thật của tháng; số 106.667 đ kiểm ở unit với ngày cố định. Không giả đồng hồ toàn cục.

### R-6 · Required · Hợp đồng API của S1 và S12 còn thiếu
- S1: `expectedTotal` là chuỗi hay `{ amount, currency }`? `PurchaseInvoiceRefusalExtra` và `detailsOfRefusal` phải thêm trường, chưa ghi. Hợp đồng API thuộc vùng phải dừng hỏi.
- S12: không nói mã trạng thái, thân trả lời, khóa thông báo thành công, lỗi 404.

**Chữ thay** thêm vào SPEC:
> **S1.** Thành công: 200, thân như `purchaseInvoiceConfirm` (`PurchaseInvoiceResponseDto`), khóa `PURCHASE_INVOICE.TAX_RECLASSIFIED`. Lỗi tổng: `details.expectedTotal: { amount: string, currency: 'VND' }`. Lỗi khác dùng mã sẵn có: 404 `NOT_FOUND`, 409 `NOT_SUBMITTED`, `SAME_PERSON`, 422 của tiền.
> **S12.** Thành công: 201, thân `MaintainedEmployeeResponseDto`, khóa `EMPLOYEE.HIRE_DATE_CORRECTED`. 404 `EMPLOYEE.NOT_FOUND`. Thứ tự: quyền → tồn tại → `UPDATE_EMPTY` (ngày mới bằng ngày cũ) → bốn mã của bảng. Trả **một** lý do đầu tiên.

### R-7 · Required · S6: câu đọc _phần đang bỏ qua_ cần viết sẵn
PLAN đòi _viết từ cùng một mảnh SQL_ nhưng không chỉ cách. Đây là tiền, và là chỗ dễ cộng hai lần.

**Chữ thay** ở Task 5 bước 2:
> `const pending = pendingSpendCondition(); const pendingAfterSkip = pendingSpendCondition(excludeEarlierSameTicket)`, dùng lại đúng mảnh `excludeEarlierSameTicket` của `queryPending` (tách thành hàm riêng trong repo). `totalMinor = SUM(y.cost_minor)` với `(<đã qua>) OR (${pending})`; `exemptedMinor = SUM(y.cost_minor) FILTER (WHERE (${pending}) AND NOT (${pendingAfterSkip}))`. Mỗi Request một dòng nên mỗi mục cộng một lần. `latest` phải lấy thêm `c.ran_at`. Lọc năm và Cost Center giữ như câu cũ.

### R-8 · Required · S8: `reuse` trả `null` thì mất dấu bản rỗng
`enqueue` bước hai chỉ nhận kết quả của `reuse`. Bản rỗng ra `null` thì không còn `id` để gọi `retireEmpty`; coder phải tự nghĩ chỗ đọc lại.

**Chữ thay** ở Task 7 bước 2:
> Giao dịch thứ hai của `enqueue`: khóa tài liệu → `const live = await this.readings.findLive(input, tx)` → `reuse(input, tx, live)`; có kết quả thì trả. Không có mà `live` rỗng ⟹ `retireEmpty(tx, live.id)`, trả `false` thì ném lỗi như khi chèn không được → `insertPending`. `reuse` nhận `live` làm tham số để hai giao dịch dùng chung một phép kiểm. `isEmptyReading` dùng `fieldsOf`: các khóa đích, `textSource`, `signConflict`, `creditPaper`, `repairs` không tính là giá trị.

Và ghi vào SPEC S8: _màn đang giữ mã lượt đọc cũ đọc lại sẽ thấy `FAILED` / `AI.OUTPUT_INVALID`; FE phải chuyển sang `readingId` mới trong trả lời_. Câu này cũng vào `FE-HANDOFF.md`; Task 9 đang ghi chỉ ba việc của FE.

### R-9 · Required · S11: khoảng chỉ ghi năm ở **một** đầu
SPEC chỉ nói _khoảng không ghi năm_. `VD-S11b` có _Dec 15 – Dec 31, 2026_ (năm ở cuối), nhưng _20/12 – 05/01/2027_ thì chưa nói. Cách của `periodDurationDays` hiện có (năm đầu lấy theo năm cuối) cho 20/12/2027 đứng sau 05/01/2027 ⟹ không đánh dấu.

**Chữ thay:**
> Năm chỉ ghi ở một đầu thì đầu kia lấy cùng năm; nếu vì thế ngày cuối đứng trước ngày đầu thì lùi năm của ngày đầu một năm (khi năm ghi ở cuối) hoặc tăng năm của ngày cuối một năm (khi năm ghi ở đầu). Không đầu nào ghi năm: ngày cuối đứng trước ngày đầu ⟹ ngày cuối thuộc năm sau.

`VD-S11b` thêm _20/12 – 05/01/2027_.

### R-10 · Nit · S4: đếm chính xác _con số 1_ cần dữ liệu riêng
Tệp integration dùng chung một tổ chức cho mọi ca, phòng của ca trước vẫn còn. Ghi vào Task 8: _`VD-S4a`, `VD-S4b` so chênh lệch trước và sau, hoặc nằm ở tệp spec riêng_.

### R-11 · Nit · `VD-S3c` ghi mức unit nhưng phải chạy qua service
`subscriptionMonthOutsideTerm` chỉ nhận `endsOn` đã tính. Đột biến _lấy dòng đóng đầu tiên_ nằm ở `factsOf`, nên ca này phải ở `purchase-invoice-subscription-link.service.spec.ts` với `linesOfSubscription` giả trả hai dòng, không ở spec của policy.

### R-12 · Nit · S2: kiểu và mô tả
`reconciliationOf(…, warnings = [])` có giá trị mặc định nên nơi gọi quên truyền vẫn biên dịch được. Trong mã sản phẩm chỉ có một nơi gọi; nên để bắt buộc và sửa các lời gọi trong spec.

---

## 4. Câu cần Owner chọn

1. **S6: cách lách thứ ba (D-1).** Mục 1 đã qua lần kiểm đầu, trưởng phòng bổ sung hồ sơ hoặc mục bị trả về, trong lúc đó trình mục 2, rồi trình lại mục 1: cả hai qua, tổng 30 triệu trên trần 20.
   - **A (khuyến nghị):** tính cả mục _đã từng qua, đang chờ trình lại_ khi xét mục khác. Giữ nguyên Q-10 = B; chỉ một câu đọc đổi. Hệ quả: mục 2 có thể bị chặn vì một mục đang chờ sửa; muốn đi tiếp thì rút mục kia.
   - **B:** giữ như SPEC, ghi rõ đây là điểm đã biết.
2. **S7: hóa đơn có bảng thuế tách nhiều dòng và một dòng tổng trong bảng hàng (D-6).**
   - **A (khuyến nghị):** ưu tiên `total − subtotal` khi đọc được, chỉ ghép từng cặp khi không có số này.
   - **B:** chỉ ghép từng cặp; ca này vẫn gấp đôi.

Các điểm còn lại là kỹ thuật hoặc làm rõ chữ, điều phối tự sửa được.

---

## 5. Điểm nghi ngờ đã kiểm và thấy đúng

- **VD-S6a → h:** cả tám ca khớp SPEC khi chạy công thức mới; a, b, c, d đỏ với mã cũ, e → h xanh, đúng như PLAN ghi.
- **S6:** một mục vừa _đã qua_ vừa _đang chờ_ không bị cộng hai lần, nếu gộp bằng `OR` trên một dòng mỗi Request.
- **S6:** phần `exempted` rời với phần đã trừ trong `left`; `draw` không bao giờ lớn hơn `overBase`.
- **S6:** ba đột biến còn lại (`ticket_position`, bỏ mục chưa xác nhận, bỏ `exempted`) bị bắt đúng VD đã ghi, đã chạy.
- **S6:** CHECK cho phép `over_base_by_minor` trống khi bị chặn vì trần (`20261224000200`, `20261109140000`).
- **S6:** khóa Cost Center và năm lấy trước khi đọc mục khác; không đổi thứ tự khóa.
- **S1:** bản trigger mới nhất đúng là `20261231050000`, có `seller_name` và `license_lot_id`.
- **S1:** `confirm` khóa rồi đọc lại hóa đơn trong giao dịch; sổ hóa đơn, chênh lệch kho, phân bổ 12 tháng, ảnh chụp đều đọc từ dòng đó nên dùng số mới.
- **S1:** `matchResult`, `flags` lúc nộp không phụ thuộc hai cột thuế, nên không có số cũ bị giữ lại. Không tìm thấy nơi nào khác chép hai cột này trước khi ký.
- **S1:** chỉ khóa một dòng `purchase_invoices`, đúng quy tắc khóa gốc của luồng; không tạo vòng với luồng ký.
- **S1:** `PurchaseInvoiceConfirmationService` đã đủ 8 phụ thuộc; dịch vụ riêng là đúng.
- **S2:** `fieldsOf` đúng là xóa `creditPaper`, `signConflict`; ảnh chụp cũ giải mã qua cùng schema nên `.default([])` đủ. CHECK của cột không kiểm hình dạng JSON.
- **S2:** `creditPaper` chưa có ở `int/d6`; điều kiện _`dev` đã gộp_ là cần thiết và lệnh kiểm đúng.
- **S3:** chạy hàm hôm nay với thuê bao tự gia hạn, tháng 7 sau kỳ hết 30/06 ra `false`, đúng như _Nay_. Hủy qua route đóng dòng ở `endDate`.
- **S3:** thuê bao đã gia hạn sang kỳ mới không bị gắn cờ sai: dòng cũ đóng ở ngày trước kỳ mới, cùng ranh giới với luật đang có.
- **S4:** `isLeftWithoutHead` không đổi kết quả; phòng chưa có Cost Center vẫn được đếm.
- **S5:** các câu của `VD-S5a`, `b`, `c` hôm nay đều ra `CONTRADICTS`, đúng như ghi. Chuyển `EXCEPTION_WORDS` sang `decision-analysis` không tạo vòng.
- **S7:** `VD-S7a`, `b`, `c`, `e` có giá trị _Nay_ đúng như ghi.
- **S8:** chỉ mục duy nhất tính cả `COMPLETED`, nên phải đổi bản cũ sang `FAILED` trước khi chèn; làm trong cùng giao dịch dưới khóa tài liệu là đủ. Hai yêu cầu cùng lúc chỉ tạo một lượt, nhưng cả hai đều bị trừ hạn.
- **S8:** `AI.OUTPUT_INVALID` không phải lỗi tạm thời nên `currentReading` không nhảy sang bản khác.
- **S9:** `pricesOfMonth` ở tháng trước mốc đầu trả **giá hiện tại**. Mốc đầu là tháng nhỏ nhất của ngày bắt đầu kỳ, ngày mở sổ và tháng đổi giá, nên tháng thuộc kỳ luôn có lịch sử sau lần đổi giá đầu tiên.
- **S9:** đổi giá ngay trong tháng mốc thì cả tháng dùng giá mới; khớp `VD-S9b`.
- **S9:** `VD-S9c` = 106.667 đ, đã chạy. Đổi `live` cùng lúc với `selected` là cần, vì `comparesOriginalPrice` so giá giữa các dòng.
- **S10:** năm câu của `VD-S10a` hôm nay ra `SILENT` và `CONSISTENT`, đúng như ghi.
- **S11:** _Nay_ hai dòng gói, số ghế trống: đúng (`layoutOf` trả `D2`, `MIXED_LINES`). `classifyInvoiceLine` được dùng ở cả lượt chạy và phần điền sẵn.
- **S12:** ngày đang ghi là hôm nay tính là _đã qua_, khớp luật `HIRE_DATE_LOCKED`. CHECK của database cũng chặn ngày hết hợp đồng trước ngày vào làm.
- **S13:** `markTiming` lấy hạn sớm nhất của các lý do còn đứng; `VD-S13a` đỏ, `VD-S13c` xanh với mã hôm nay.
- **Số phụ thuộc và số dòng:** `purchase-invoice.repo.ts` 448 dòng, `requests.module.ts` 461 dòng, còn chỗ cho phần thêm.
