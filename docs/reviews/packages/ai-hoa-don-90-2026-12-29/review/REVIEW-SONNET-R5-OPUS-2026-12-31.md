# Phản biện độc lập R5, luật 5 hóa đơn AI (Opus, 31/12/2026)

`rv-ai` @ `8512a0ac9fe8c17c32621729ff479d0c505c3dcc`, so với `rv-bao` @ `9850469ee`. Ca chạy qua `mapInvoice` + `buildInvoicePrefill` thật.

## Kết luận

**Chưa đạt, còn 2 Required nhỏ.** Không có Critical. Phần đổi chính của `D31-3` đúng: AI trả số không dấu, không có chữ hoàn tiền thì không ra âm.

- **R1:** hóa đơn thường bị mất toàn bộ tiền tự điền, bản cũ đọc đúng. Sửa một chỗ trong một biểu thức, đã thử.
- **R2:** hai test giữ điều kiện tiền đã mất tác dụng, vẫn xanh.
- **Hai việc cần Owner chọn (Q1, Q2):** mã làm đúng chữ SPEC, có từ trước R5, nhưng kết quả trái điều brief mục 1 hỏi. Q1 điền sai dấu tiền.

## Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đã đọc `doubt-driven-development`, `code-review-and-quality`, `security-and-hardening`, `verification-before-completion` |
| 2 | [x] | SHA trên; `git diff --stat a0f7e9228 8512a0ac9`: 13 tệp, +782 −654 |
| 3 | [x] | Đọc trọn ba tệp chính; `invoice-item-row.policy.ts` (bị xóa) chỉ kiểm không còn nơi dùng |
| 4 | [x] | Đọc mọi diff spec và `vd.json`; hai test mất tác dụng: R2 |
| 5 | [x] | SPEC 1.8 luật 5, bảng VD-5 và MUT-11 → 14q, `D31-3`, §12; chỗ lệch: R1, Q1, Q2 |
| 6 | [-] | Không đọc lại `ARCHITECTURE.md`, `docs/rules/*`; diff không thêm module, phụ thuộc |
| 7 | [-] | Không có migration |
| 8 | [x] | `repairInvoice` → `repairParenthesizedAmounts`; `createMoneyReader` → `hasNegativeOccurrence` → `everyOccurrenceUnclean` |
| 9 | [-] | Không có route, quyền mới. Văn bản dài: 25 mẫu khoảng 11.700 ký tự, chậm nhất 27 ms |
| 10 | [x] | 19 đột biến mới, đối chứng 887/887 xanh |
| 11 | [-] | Không kiểm CI, nightly; việc của điều phối |
| 12 | [x] | Chính là lượt này; không gọi thêm model khác |
| 13 | [x] | `grep` trên worktree đúng SHA |
| 14 | [x] | Tệp này |
| 15 | [x] | Mục _Chưa làm_ |
| 16 | [-] | Chưa merge |

## Required

### R1. Đơn giá `350.000` bị coi là đuôi của một số cách khoảng trắng

`invoice-number.policy.ts`, `SPACE_GROUPED_TAIL_RE = /^\d{3}(?:\s\d{3})*(?:[.,]\d+)?$/u`, dùng ở `isTailOfUncleanNumber`.

Dòng in: `Zoom Pro - 3 350.000 1.050.000` (ô kỳ hoặc đơn vị ghi `-`, số lượng 3).

1. `350.000` khớp biểu thức: ba chữ số rồi `[.,]\d+`.
2. `GROUP_HEAD_RE` bỏ `3 ` (số lượng) như nhóm nghìn đứng trước.
3. Phần còn lại kết thúc bằng ` - ` ⟹ `isSignDash` đúng ⟹ chỗ in _không sạch_.
4. Đơn giá chỉ in một chỗ ⟹ ô trống, `signConflict` ⟹ chặn tiền của cả hóa đơn.

| | Đơn giá | `netAmount` | Thuế |
| --- | --- | --- | --- |
| `9850469ee` | 350000 `VERIFIED` | 1050000, `OK` | 105000 |
| `8512a0ac9` | trống, `AMBIGUOUS` | không điền | không điền |

- **Lệch SPEC:** luật nói về _số cách khoảng trắng_; `350.000` không phải số như vậy.
- **Gặp khi nào:** ô `-` ngay trước số lượng 1–3 chữ số, đơn giá có nhóm đầu đủ ba chữ số, đơn giá không in chỗ nào khác. Đã tạo PDF bảng bằng reportlab, `pypdf` 7.2.0 đọc ra đúng `Zoom Pro - 3 350.000 1.050.000`. Trong 95 mẫu có văn bản: 0 dòng như vậy. Không điền sai tiền. Nếu điều phối xếp theo độ hiếm thì là Optional; tôi để Required vì đây là hóa đơn thường bị hỏng so với bản cũ và sửa rất nhỏ.
- **Sửa:** `(?:[.,]\d+)?` ⟹ `(?:[.,]\d{1,2})?`. Đã thử: ca trên về đúng như bản cũ, 887/887 xanh. Thêm ca trên làm test.
- **Còn lại sau khi sửa:** `- 2 300.00`, `- 2 300`, `- 2 350 000` vẫn trống, vì trông y hệt `- 2 300 000`. Đây là ca hai nghĩa thật; nên ghi GAP.

### R2. Hai test giữ điều kiện tiền không còn chứng minh điều chúng nói

`invoice-sign-r1.policy.spec.ts`. Chạy cùng đột biến trên hai bản:

| Test | Đột biến | `9850469ee` | `8512a0ac9` | Vì sao |
| --- | --- | --- | --- | --- |
| `M5 killer` (dòng 181) | bỏ _cộng thành tiền các dòng = tổng trước thuế_ | đỏ 1 | **887 xanh** | Thiếu chữ hoàn tiền nên trống vì lý do khác |
| `M6 killer` (dòng 246) | dòng sạch không bỏ kỳ dịch vụ | đỏ 1 | **887 xanh** | Thêm _CREDIT NOTE_ nên không còn đi qua phép xét dòng sạch |

- **Ca chạy, M5:** _CREDIT NOTE_, dòng hàng 1.250.000, tổng trước thuế (2.500.000), thuế (250.000), tổng (2.750.000). Nay trống; bỏ điều kiện thì ra −2750000.
- **Ca chạy, M6:** _Giảm giá 11/2026 1 (200.000) (200.000)_ có kỳ. Nay −200000; bỏ điều kiện thì trống.
- GAP R5-9 ghi _điều kiện còn lại đã giữ bằng ca mới_: sai với hai điều kiện này.
- **Sửa (chỉ test):** thêm dòng _CREDIT NOTE_ vào M5; chuyển M6 sang hóa đơn thường có dòng giảm in kèm kỳ.

## Cần Owner chọn (có từ trước R5, mã đúng chữ SPEC)

### Q1. Hóa đơn hoàn tiền tự điền số **dương**

Hai bản cho kết quả giống nhau, `signConflict` không bật:

| Ca, đều có tiêu đề hoàn tiền | Kết quả |
| --- | --- |
| _CREDIT NOTE_, mọi số in trơn (_Total 66.00_) | 66 `VERIFIED`, điền 1.500.000 đ + thuế 150.000 đ |
| _Total (66.00 USD)_, có dòng nhắc đủ số của hóa đơn gốc in trơn | như trên |
| Như trên, số in _66.00 CR_ | như trên |
| _(1.155.000 đồng)_, có dòng nhắc hóa đơn gốc | điền 1.050.000, mức `OK`, không cảnh báo |

SPEC cho phép (_có một chỗ in ngoài ngoặc ⟹ như nay_, VD-5k) và lời nhắc AI cấm tự thêm dấu, nên không phải lỗi của coder. Đây là đường duy nhất tôi thấy điền sai dấu tiền. Ngoặc trống trơn hoặc kèm `$`, `đ` thì vẫn chặn đúng. Nếu muốn xử lý, có thể dùng lại chính danh sách chữ của `D31-3`: có chữ hoàn tiền mà tổng dương thì không tự điền. Cái giá: hóa đơn thường có chân trang _Hoàn tiền trong 30 ngày_ phải nhập tay. Trong 95 mẫu, chỉ 5 hóa đơn hoàn tiền có các chữ này.

### Q2. AI trả số có dấu thì điều kiện chữ hoàn tiền không được hỏi tới

Hóa đơn dương VD-5m (_Tổng 110.00 USD (2.750.000 đ)_), không có chữ hoàn tiền:

| AI trả | Kết quả |
| --- | --- |
| `2.750.000` | trống, `signConflict` (đúng `D31-3`) |
| `-2.750.000` ở mọi ô | **−2750000 `VERIFIED`**, không `signConflict` |

Bản không in số USD cạnh ngoặc, AI trả `(2.750.000)`: cũng ra âm `VERIFIED`.

1. `checkParenSlot` gặp số có dấu ⟹ `SKIP`, `toNegate` rỗng, luật 5 thoát sớm.
2. `hasEquivalentNegative` thấy số nằm trong ngoặc ⟹ coi là nguyên văn ⟹ `VERIFIED`.

- **Có thật không:** lời nhắc v6 bảo AI chép cả dấu ngoặc khi tiền âm. Trong hai mẫu in số trong ngoặc, một mẫu (`HO-INV-17`) AI trả `-213,00`. Chưa có mẫu hóa đơn dương quy đổi nào mà AI trả có dấu.
- **Hậu quả:** không tự điền tiền (`CREDIT_NOTE`), nhưng màn hình hiện số âm đã xác minh. `VD-5aj` chỉ thử AI trả không dấu.
- Theo quy ước của brief: Optional. Nên hỏi vì trái câu Owner chốt _không ghi thì để trống_.

## Optional

| # | Chỗ | Ca và kết quả | Độ hiếm, cách xử lý |
| --- | --- | --- | --- |
| O1 | `REFUND_WORD_RE` | Phần loại vượt qua xuống dòng: _Invoice No⏎CREDIT NOTE_, _Document No Credit Note CN-12_, _CREDIT NOTE⏎Policy manager_ ⟹ trống. _Credit note no 12_, _điều chỉnh giảm không …_ đúng | Chỉ mất số, không sai tiền. SPEC đòi _khoảng trắng bất kỳ_; ghi GAP là đủ |
| O2 | như trên | _Credit Notes_, _Refunds_ ⟹ trống | Đúng danh sách SPEC; ghi cùng GAP R5-4 |
| O3 | `isClosedSystem` / nhánh lẫn dấu | Hóa đơn dương quy đổi có thêm dòng tặng _Hỗ trợ 0 10 0_ ⟹ mọi số âm `VERIFIED`, không cần chữ hoàn tiền | Rất hiếm; không tự điền; bản cũ cũng vậy |
| O4 | `isTrailingSignDash`, `isSignDash` | _350.000-đ/tháng_, _30.00-USD/mo_, _Subtotal USD- 60.00_ ⟹ trống, bản cũ đọc được | Hiếm, đúng chữ SPEC, chiều an toàn |
| O5 | `hasPositiveMoneyOutsideBrackets` | Hoàn tiền thật có _Hotline: 024.7300.8855_ ⟹ trống | Có từ trước; không mất tiền tự điền |
| O6 | test | Đột biến sống khác: P2, P3, P4, P5, P7, P8, P11 (bảng dưới) | Thêm mỗi điều kiện một ca |
| O7 | `r4-converted`, `r2-twins`, `r3-amounts` | Tên test còn nói _bản quy đổi_, _đếm số lặp_, _sai số_ là các phép đã xóa | Đổi tên khi tiện |

## Đột biến (mới, không trùng §12.4)

| Mã | Đột biến | Kết quả |
| --- | --- | --- |
| P0 | đối chứng | 887 xanh |
| P1 | số 0 không tính vào nhánh _mọi ô âm_ | đỏ 5 |
| P2 | bỏ _khác 0_ khi tìm số dương | **sống**; _Đã thanh toán 0.00_: −2750000 ⟹ trống |
| P3 | không bỏ ngày | **sống**; _Ngày 10.11.2026_: −2750000 ⟹ trống |
| P4 | không bỏ phần trăm | **sống**; _10,00%_: −2750000 ⟹ trống |
| P5 | mã ISO chỉ nhìn bên phải | **sống**; _Gốc USD 3000_: trống ⟹ −2750000 |
| P6 | mã ISO chỉ nhìn bên trái | đỏ 2 |
| P7 | bỏ dạng nhóm nghìn | **sống**; _Gốc 3.100.000_: trống ⟹ −2750000 |
| P8 | bỏ dạng hai số lẻ | **sống**; _Gốc 110.00_: trống ⟹ −2750000 |
| P9 | không đánh dấu `signed` | đỏ 65 |
| P10 | ô không đọc được vẫn đi tiếp | sống, tương đương: `isClosedSystem` vẫn chặn (đọc mã) |
| P11 | bỏ ranh giới chữ trước chữ hoàn tiền | **sống**; _Xrefund_: trống ⟹ âm |
| P12 | dòng sạch không bỏ kỳ | **sống**, xem R2 |
| P13 | gạch rồi khoảng trắng không là dấu âm | đỏ 2 |
| P14 | `GROUP_HEAD_RE` bỏ chặn số đứng trước | sống, tương đương (đọc mã) |
| P15 | bỏ _trước thuế + thuế = tổng_ | đỏ 2 |
| P16 | bỏ _cộng dòng hàng = trước thuế_ | **sống**, xem R2 |
| P17 / P18 | bỏ ký hiệu tiền bên trái / bên phải | đỏ 3 / đỏ 1 |
| P19 | trong ngoặc nhận chữ bất kỳ bên trái | đỏ 2 |

P2, P5, P7, P8 cũng sống trên `9850469ee`, nên không phải do R5.

## Trả lời năm câu của brief

1. **Dấu sai:** hoàn tiền ra dương có đường Q1. Hóa đơn thường ra âm chỉ khi AI trả sẵn dấu (Q2) hoặc ca O3. Lưới 67.950 hóa đơn dương không ngoặc: 0 ca ra âm.
2. **Mất số:** có, R1 và O4. Trong lưới, mọi thay đổi chỉ do ô có gạch trước số lượng, `n-đ/…`, `n-USD/…`, hoặc `USD- n`.
3. **`REFUND_WORD_RE`:** tiêu đề brief nêu đều nhận đúng; ca loại nhầm ở O1; không chậm.
4. **Mã chết:** không thấy hằng, hàm, kiểu nào chết; không còn nơi nào trong `src/` gọi phần đã xóa.
5. **Test xanh mà không chứng minh:** R2, O6, O7.

## Sổ tệp

| Tệp | Mức |
| --- | --- |
| `repair/invoice-sign.policy.ts`, `invoice-number.policy.ts`, `invoice-span.policy.ts` | đọc hết |
| `invoice-money-role.policy.ts`, `repair/invoice-repair.policy.ts`, `repair/invoice-source-format.policy.ts`, `prefill/invoice-prefill.policy.ts`, `text-fold.policy.ts` | đọc hết |
| `repair/invoice-sign-r5-words.policy.spec.ts` | đọc hết |
| Các spec cũ có sửa (`r1`, `r2`, `r2-twins`, `r3-amounts`, `r3-speed`, `r4-converted`, `r4-marks`), `vd.json` | đọc hết diff; phần không đổi đọc một phần |
| `repair/invoice-item-row.policy.ts` (đã xóa) | chưa đọc; chỉ kiểm không còn nơi dùng |
| `prefill/invoice-layout.policy.ts`; lời nhắc AI v6 | một phần |
| SPEC 1.8 | luật 1–7 đọc hết; các dòng VD-5, MUT-11 → 14q; phần khác chưa đọc |
| PROGRESS §12 | đọc hết; các mục khác chưa đọc |

## Chưa làm

- CI, nightly, lint, kiểm kiểu, gate, test HTTP: không chạy, dựa vào điều phối.
- Không gọi AI thật, không mở `ai-fix-holdout-3`.
- PDF chỉ thử bước lấy chữ bằng `pypdf`, chưa đi qua API.
- Với bản sửa R1 chỉ chạy lại các ca B1 và 887 test, chưa chạy lại hai lưới của điều phối.

`rv-ai` và `rv-bao` đã khôi phục: `git status` trống, `rv-ai` 887/887 xanh sau khôi phục. Tệp chạy: `a1.ts`, `a2.ts`, `f1.ts`, `s1.ts`, `mut.mjs`, `sv.mjs`, `mut.log` cùng thư mục.
