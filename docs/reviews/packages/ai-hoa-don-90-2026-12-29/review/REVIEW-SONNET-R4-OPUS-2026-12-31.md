# REVIEW ĐỐI KHÁNG: AI hóa đơn, lượt R4 (Opus, 31/12/2026)

`9850469ee..a0f7e9228`. Log ở `opus/logs`, phép dựng ở `opus/ai`, bản thử ở `opus/ban-thu`. Không commit, không push, không gọi AI thật.

## 0. Kết luận: **chưa đạt**

- **Phần đã tốt lên:** lưới 9.462 kiểu dấu không còn ca hoàn tiền ra dương; lưới 6.444 hóa đơn dương ra âm 0; điểm hai bộ mẫu giữ nguyên.
- **Còn 4 Required** (R1 → R4). R1, R2: hóa đơn dương ra **âm `VERIFIED`**. R3, R4: hoàn tiền thật nay **trống** mà `9850469ee` đọc đúng. Không ca nào trong bốn ca này tự điền sai tiền.
- **Hai chỗ cần chọn, có tự điền số dương cho hóa đơn hoàn tiền** (C1, C2). Cả hai đúng chữ SPEC và có từ trước.
- **Gốc của R1, R4 và GAP R4-8 là một:** _dòng hàng_ được định nghĩa bằng _mô tả và số lượng cùng một dòng chữ_. Bản sửa dự định cho R4-8 không chữa được gốc đó (mục 3). Tôi có bản thử chữa cả ba, 1788/1788 xanh.
- Lỗi dấu cách NBSP ở thuế _300 000_ điều phối đã biết, không tính ở đây.

## 1. Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality`, `doubt-driven-development`, `security-and-hardening`, `verification-before-completion` trước khi soi |
| 2 | [x] | `a0f7e92289072e6adb62b2254269028f0855a30c`, gốc `9850469ee`; 9 tệp, +882 −71 |
| 3 | [x] | Đọc hết bốn tệp mã và diff; không có `prisma/` |
| 4 | [x] | Mục 6: kỳ vọng cũ bị đổi |
| 5 | [x] | Mục 2, 3, 6 |
| 6 | [x] | `ARCHITECTURE.md`, `module-structure.md`; tệp mới đúng chỗ, đúng hậu tố |
| 7 | [-] | Không có migration |
| 8 | [x] | `repairInvoice` ⟶ `repairParenthesizedAmounts` ⟶ `itemTermsOf` (`invoice-repair.policy.ts:322`). Không thêm provider, route, job |
| 9 | [x] | Không route mới. Biểu thức dựng từ chữ AI trả đều qua `escapeRegExp`; tốc độ ở O5 |
| 10 | [x] | 20 đột biến mới, mục 5 |
| 11 | [-] | Việc của chat chính: nhánh chưa push nên chưa có CI |
| 12 | [x] | Báo cáo này |
| 13 | [x] | `git grep` ở `a0f7e9228`; Graphify chưa có hàm mới trong đồ thị |
| 14 | [-] | Chat chính |
| 15 | [x] | Mục 8 |
| 16 | [-] | Chat chính |

## 2. Lỗi Required

Cột _cũ_ là `9850469ee`; `7b6b3f631` cho cùng kết quả ở mọi ca của mục này.

### R1. Hóa đơn dương ra âm `VERIFIED` khi mô tả và số lượng không cùng một dòng chữ

- **Chỗ:** `invoice-sign.policy.ts`, `amountRowOf` và `hasAmountOnItemRow`; `invoice-item-row.policy.ts`, `itemTermsFor`.
- **Kịch bản:** nhân viên nộp hóa đơn 100 USD có số quy đổi trong ngoặc, thuế 10 %:

  ```text
  Giám sát nhật ký API
  2 gói × 50 100
  Quy đổi (1.250.000) (2.500.000)
  Cộng tiền hàng (2.500.000) … Tổng cộng (2.750.000)
  ```

  Tổng ra **−2.750.000 `VERIFIED`**, lý do `CREDIT_NOTE`. Không dòng nào có cả mô tả lẫn số lượng, nên không có _dòng hàng_ để chặn.
- **Không hiếm:** đây là bố cục có thật trong bộ mẫu của dự án: 18/45 hóa đơn `holdout-2` và 4/45 `tune-2` có dòng hàng mà mô tả đứng riêng (`logs/freq.log`).
- **Đã chạy trên bố cục thật** (`corpus.ts`): giữ chữ của 46 hóa đơn mẫu, thay số tiền bằng số gốc nguyên kèm dòng quy đổi.

  | Hóa đơn dương | Cũ ra âm | Mới ra âm | Bản thử |
  | --- | --- | --- | --- |
  | thuế 10 % | 46/46 | **9/46** | 0/46 |
  | thuế 0 | 40/46 | **9/46** | 0/46 |

- **Các dạng khác cùng gốc**, đều ra −2.750.000 `VERIFIED` ở cả bản cũ và mới (`a1.ts`):

  | Dòng in | Vì sao lọt |
  | --- | --- |
  | _Slack x2 50 100_, _Slack 2x …_, _Slack 2users …_, _Slack 02 …_ | số lượng dính chữ, hoặc khác cách viết |
  | _Microsoft 365_ / _E3 2 50 100_ | _E3_ chỉ có một chữ cái nên không tính là từ của mô tả |
  | _Slack 2_ / _50 100_ | số tiền rơi xuống dòng dưới |
  | _Slack_ / _2_ / _50_ / _100_ | bảng dọc |
  | _Gói nhắn tin nội bộ 2 50 100_, AI trả _Slack_ | mô tả khác hẳn chữ in |
  | _Phí hỗ trợ (gói_ / _năm) 2 50 100_ | ngoặc của mô tả bị ngắt |

- **Trái:** cổng _`VERIFIED` sai = 0_. Ca _E3_ và ca mô tả đứng riêng đúng chữ SPEC 1.7, nên SPEC cũng phải sửa.
- **Sửa, đã thử** (`hasOriginalNearItem`): không hỏi _dòng nào là dòng hàng_ nữa. Với mỗi dòng hàng, lấy đoạn từ mô tả tới chỗ in trong ngoặc đầu tiên của đơn giá hoặc thành tiền. Trong đoạn đó, sau khi bỏ mô tả, kỳ, một số lượng, thuế suất, ngày và số thứ tự mà còn số khác 0 thì đó là số gốc. Không tìm được mô tả thì để trống.
- **Kết quả bản thử:** hết mọi dạng ở bảng trên; hoàn tiền trên 46 bố cục vẫn đọc được 34 và 36, đúng bằng bản mới.

### R2. Giá trùng thuế suất: hóa đơn dương ra âm `VERIFIED`

- **Chỗ:** `invoice-item-row.policy.ts`, `withoutTaxRates`. Hàm chỉ xem dấu phần trăm **trên cùng dòng chữ**.
- **Kịch bản:** gói 10 USD, thuế 10 %, bảng chỉ có cột thành tiền: _Slack 1 10_ / _Quy đổi (250.000) (250.000)_ / _Thuế GTGT 10% (25.000)_. Số _10_ trên dòng hàng bị coi là thuế suất và bị bỏ. Tổng ra **−275.000 `VERIFIED`**.
- **Đã chạy** (`a1.ts`): AI trả _10%_ hay _10_ đều ra âm; bỏ dòng thuế khỏi kết quả AI thì để trống đúng, nên nguyên nhân chính là bước bỏ thuế suất thêm ở SPEC 1.7. Cùng lỗi: _Slack 1 10 10.0%_ với AI trả _10_, vì so chữ _10.0_ với _10_.
- **Sửa, đã thử** (`bareTaxRates`): chỉ bỏ số trần khi **cả văn bản** không in thuế suất đó kèm dấu phần trăm; so theo giá trị. Cách này cũng chữa thuế suất AI trả bằng chữ toàn chiều rộng _１０％_ (hoàn tiền thật đang bị trống).

### R3. Hoàn tiền thật bị trống khi số thứ tự in _1._, _1)_, _| 1 |_, _#1_. Lỗi mới của lượt này

- **Chỗ:** `invoice-item-row.policy.ts:77`. Biểu thức số thứ tự chỉ nhận _1_ rồi khoảng trắng. Trước đây số lượng _1_ bị bỏ ở mọi chỗ nên che được; nay chỉ bỏ một chỗ.
- **Kịch bản:** hóa đơn điều chỉnh giảm một dòng: _1. Slack 1 (2.500.000) (2.500.000)_. Cũ: −2.750.000 `VERIFIED`. Mới: **trống**, `signConflict`.
- **Đã chạy:** bốn dạng trên đều mất; hai dòng _1. Slack 1_, _2. Zoom 2_ cũng mất. `tune-2` có 8 dòng hàng in dạng _| 1 |_.
- **Sửa, đã thử:** `^[\s|#]*\d{1,3}[.)]?(?=[\s|]+mô tả)`. Cả năm ca đọc lại đúng, và đúng thêm ca _1. Phí 2_ mà bản cũ cũng để trống.
- Còn mất sau bản thử, hiếm hơn: _1 SLK Slack 1 (…)_ (có cột mã hàng) và _Slack 1 tháng 1 (…)_.

### R4. Hoàn tiền thật bị trống khi phần đầu nhắc tên dịch vụ kèm số. Lỗi mới của lượt này

- **Chỗ:** `amountRowOf`. Mọi dòng có mô tả và có số bằng số lượng đều thành _dòng hàng_, dù nằm ở phần đầu.
- **Đã chạy** (`b1.ts`), cũ âm đúng, mới trống:

  | Dòng ở phần đầu | Số lượng |
  | --- | --- |
  | _Hoàn tiền Slack kỳ 11/2026, 1 tháng_ | 1 |
  | _Hoàn tiền Slack theo hóa đơn mẫu số 1 ký hiệu C26TAA số 128_ | 1 |
  | _Slack Technologies, One Park Place 55, Dublin 2_ | 2 |

- Hóa đơn điều chỉnh thường dẫn chiếu mẫu số, ký hiệu và số của hóa đơn gốc, và số lượng 1 rất phổ biến.
- **Sửa, đã thử:** cùng bản sửa R1. Đoạn xét bắt đầu ở mô tả gần số tiền nhất, nên phần đầu không còn tính.

## 3. Góp ý cho GAP R4-8

Bản dự định, _coi là ngắt khi không dòng nào có trọn mô tả cùng số lượng_, chữa đúng ca R4-8 và 806/806 test vẫn xanh. **Tôi khuyên không dùng**, vì ba lý do đã chạy:

1. **Vẫn lọt R1:** trên 46 bố cục thật còn 8 hóa đơn dương ra âm (thuế 10 %) và 5 (thuế 0).
2. **Làm mất hoàn tiền đang đúng.** Mô tả bị coi là ngắt thì chỉ được bỏ khi cùng dòng với số lượng, nên số trong mô tả còn lại và chặn:
   - _Microsoft 365 (2.500.000)_, số lượng không in hoặc in ở dòng riêng: âm đúng ⟹ trống;
   - _Gói Copilot 365 tháng 11 (2.500.000)_: như trên;
   - `H2-INV-13` khi đổi thành hoàn tiền: như trên.
3. **Từ thường gặp bắt nhầm chân trang:** mô tả _Phí dịch vụ Slack_, số lượng ở dòng riêng, chân trang _Hỗ trợ dịch vụ: 1900 1234 nhánh 1_ ⟹ trống.

**Khuyến nghị:** dùng cách của R1. Nó chữa R4-8 và không làm mất ca nào ở trên. Hoàn tiền thật dạng R4-8 vẫn để trống, như bản hiện tại.

## 4. Cần chọn, và Optional

| # | Nội dung | Khuyến nghị |
| --- | --- | --- |
| **C1 (cần chọn, tự điền sai dấu)** | Hoàn tiền ghi hai loại tiền trong một ngoặc ở mọi số, _(US$66.00 / 1.650.000 đ)_ ⟹ dương `VERIFIED`, **tự điền 1.500.000 đ**. Đúng chữ SPEC (_trong ngoặc không có số nào khác_), cả ba bản đều vậy. Không có trong 90 hóa đơn mẫu | Ngoặc có đúng hai số tiền, và mọi chỗ in đều như vậy ⟹ không sạch. _Chưa thử_ |
| **C2 (cần chọn, tự điền sai dấu)** | _66.00-€_, _66.00-USD_ ở mọi số ⟹ dương, **tự điền**. SPEC đòi sau gạch là khoảng trắng. Cùng loại nhưng hiếm hơn: _US-$66.00_, _RM-66.00_, _kr-66.00_, _<66.00>_, _{66.00}_, _(66.00 ¹)_ | Gạch dính liền rồi tới cụm tiền là dấu âm. Đã thử cho hai dạng đầu: không còn điền |
| O1, **mới** | Số cách khoảng trắng, hóa đơn **dương** mất tiền đang tự điền đúng: _Slack - 3 300 000 900 000_ (cột đơn vị in _-_), và cột chiết khấu _-100 000_ ngay trước _900 000_. Cũ điền đúng; mới trống, `signConflict`. An toàn; 0/90 mẫu dùng dấu cách hàng nghìn | Số đầy đủ lớn hơn mọi số tiền AI trả thì không phải là số đó. Đã thử: hết cả hai, `VD-5ae` vẫn xanh |
| O2 | `hasPositiveMoneyOutsideBrackets` đọc văn bản **chưa chuẩn hóa**. Số gốc chỉ in ở dòng tổng mà viết _１１０.００ USD_, _3 000 USD_, _₹110_, _₩110_, _110 usd_, _110 đô la_, _110 元_, _RM110_ ⟹ dương ra âm `VERIFIED`. Có từ trước; đòi bố cục chỉ in số gốc ở dòng tổng | Đọc `normalizedSource`, nhận `\p{Sc}` và đuôi _ 000_. Đã thử: hết bốn dạng đầu; còn _usd_ viết thường, _đô la_, _元_, _RM_ |
| O3 | Hoàn tiền thật thuế 10 % bị trống khi văn bản có số 11 và số 10: _Kỳ dịch vụ: 11/2026_ và 10 chỗ ngồi (hoặc _Số 10 Trần Phú_, hoặc _VAT 10_). Tỷ lệ 11/10 trùng tổng trên tiền hàng nên bị coi là bản quy đổi. Đổi sang 12/2026 thì đọc đúng. Có từ trước, an toàn | Đếm từ dòng hàng trở xuống như luật _một giá trị_. Đã thử: chữa được, nhưng 4 test `A5`, `VD-U1` đỏ vì đặt số gốc ở phần đầu, nên phải viết lại dữ liệu test |
| O4 | Chữ thường trùng mã ISO: đơn giá in _ALL-30.00_, _TRY-_, _TOP-_, _MOP-_, _CUP-_, _PEN-_, _SOS-_ ở chỗ duy nhất, và khoảng giá _10.00 USD-30.00 USD_ ⟹ trống (cũ đọc đúng). An toàn, hiếm | Chấp nhận, ghi vào SPEC. AI trả _-30.00_ cho _ALL-30.00_ ra −30 `NEEDS_CHECK`, không `VERIFIED` |
| O5 | Tốc độ: 10 dòng hàng cùng mô tả ngắt dòng, 66 từ lặp (_ab ab ab…_), văn bản 11.990 ký tự ⟹ **3.398 ms**. Mô tả 49 từ khác nhau: 967–1.054 ms. Trái _dưới 1 giây với mọi văn bản_. Chỉ gặp khi AI trả chữ lặp | `stripTerm` dựng lại biểu thức cho mỗi từ, mỗi dòng. Nhớ biểu thức theo chữ: còn 455 ms |
| O6 | Các mục lượt trước chưa sửa: AI trả _- 66.00_ cho _Total - 66.00_ vẫn ra −66 `VERIFIED`; _CR No:_ dưới dòng tổng vẫn làm trống; chữ trong ngoặc dài hơn 64 ký tự vẫn ra dương và **tự điền** | Mục cuối cũng điền sai dấu, nên ghi vào _Chấp nhận_ của SPEC nếu giữ |

**Soi chữ AI trả chưa chuẩn hóa**, theo yêu cầu thêm:

| Ô | NBSP | Toàn chiều rộng | NFD |
| --- | --- | --- | --- |
| Mô tả | đúng | đúng | đúng, cả khi văn bản là NFD |
| Số lượng | đúng | trống (an toàn) | – |
| Kỳ | đúng | chưa chạy | đúng |
| Thuế suất | đúng | _１０％_ làm trống hoàn tiền thật (R2) | – |
| Số tiền | lỗi điều phối đã biết | chưa chạy | – |
| Văn bản | đúng | số gốc lọt (O2); ngoặc _（ ）_ làm trống hoàn tiền thật | đúng |

Dấu cách mảnh U+2009 trong số tiền: để trống, không điền.

## 5. Đột biến mới (`mut.mjs`, đối chứng 806 xanh)

4 đỏ, 16 sống. Với 13 mã sống tôi có ca giết đã chạy (`kill.ts`), nên chỉ là thiếu test. Ba mã còn lại chưa tìm được ca khác kết quả.

| # | Đột biến | Kết quả | Ca giết |
| --- | --- | --- | --- |
| Q1 | một chữ cái cũng là _từ_ | SỐNG | hoàn: _Gói A Enterprise_ / _Plus 2 (…)_, chân trang _Phụ lục A 2 trang 128_ |
| **Q2** | mô tả ngắt: bỏ **mọi** chỗ in của từ | SỐNG | **dương ra âm:** _Backup 500_ / _GB 1 500 500_ |
| Q3 | mô tả ngắt: không bỏ số thứ tự | SỐNG | hoàn: _1 Slack Enterprise 2 (…) (…)_ / _Grid_ |
| Q4 | mô tả ngắt: đòi **mọi** từ | Đỏ 5 (`VD-5aj`, `5ak`) | |
| Q5 | số 0 trên dòng hàng cũng chặn | SỐNG | hoàn: _Slack 2 0_, số tiền ở dòng dưới |
| Q6 | không bỏ kỳ | Đỏ 1 (`M6 killer`) | |
| Q7 | không bỏ số thứ tự | Đỏ 3 (`VD-5t`, `A5`) | |
| Q8 | dòng hàng: không bỏ ngày | SỐNG | hoàn: _Slack 2 10/11/2026_, số tiền ở dòng dưới |
| Q9 | tìm số lượng cả trong ngày | SỐNG | hoàn: _Hoàn tiền Slack ngày 2/11/2026 theo hóa đơn 128_ |
| Q10 | không có dòng hàng thì tính cả văn bản | SỐNG | hoàn thuế 0, mã số thuế in hai lần ở phần đầu, số lượng ở dòng riêng |
| Q11 | khối tính từ dòng đầu có mô tả | SỐNG | hoàn thuế 0, phần đầu nhắc _Figma_, số 128 in hai lần |
| Q12 | dòng khác: không bỏ số thứ tự | SỐNG | hoàn thuế 0, chân trang _1 Ghi chú_ và _Trang 1_ |
| **Q13** | đuôi số: chỉ một nhóm đứng trước | SỐNG | **hoàn ra dương:** _–500 000_ cạnh _–12 345 500 000_ |
| **Q14** | đuôi số: không nhận phần lẻ | SỐNG | **hoàn ra dương:** _–300.00_ cạnh _–3 300.00_ |
| Q15 | đuôi số: chỉ một nhóm ba chữ số | Đỏ 3 (`VD-5ae`) | |
| Q16 | thuế suất: không cắt dấu phần trăm | SỐNG | hoàn: cột _10_, AI trả _10%_ |
| Q17 | mô tả trong ngoặc cũng là mô tả | SỐNG | hoàn: _Điều chỉnh (Slack) 2 theo hóa đơn 128_ |
| Q18 | đọc dòng từ văn bản chưa chuẩn hóa | SỐNG | chưa tìm được |
| Q19 | lấy mô tả sau khi sửa | SỐNG | chưa tìm được |
| Q20 | gạch cách cụm tiền một khoảng trắng | SỐNG | chưa tìm được |

Ưu tiên thêm test cho Q2, Q13, Q14: hỏng ở đó là ra sai dấu.

## 6. SPEC, GAP, kỳ vọng cũ

- **Kỳ vọng cũ bị đổi:** `control for mutation 5` thành `VD-T2f` (hóa đơn dương, nay trống), đúng SPEC 1.6; ca đối chứng viết lại bằng hoàn tiền thật, hợp lý. `VD-U2h` đổi đầu vào để số ghi chú là chỗ in duy nhất, đúng yêu cầu lượt trước.

| GAP | Nhận xét |
| --- | --- |
| R4-1, R4-2, R4-10 | Duyệt |
| R4-3, R4-4 | Đã làm theo SPEC 1.7, nhưng để lại R1 và R2 |
| R4-5, R4-7 | Duyệt |
| R4-6, R4-11 | Duyệt các kỳ vọng ngoài bảng |
| R4-8 | Xem mục 3 |
| R4-9 | Hướng đúng, phạm vi hẹp: chỉ xét cùng dòng (R2) |
| **Thiếu GAP** | R3 (số thứ tự có dấu chấm trước đây đọc được), R4 (dòng ở phần đầu thành dòng hàng), O1 (hệ quả của `VD-5ae` lên hóa đơn dương) |

- **Lỗi lượt trước, kiểm lại trên SHA mới:** R1 hết (lưới 6.444 ra âm 0); R2 hết với dấu cách thường, còn NBSP; R3 hết (`VD-5ag`); C1 hết; O1 cũ hết với mẫu `VD-5ac`; O3, O4, O5 cũ còn (O6 ở trên). MUT-14c, 14d: theo bảng của coder, tôi không chạy lại.

## 7. Bản thử (`ban-thu/ban-thu-opus-r4.diff`)

| Phép kiểm | Bản hiện tại | Bản thử |
| --- | --- | --- |
| `jest src/modules/ai-assist` | 806/806 ở `invoice-reading` | 1788/1788 |
| 46 bố cục, hóa đơn dương ra âm (thuế 0 / 10 %) | 9 / 9 | 0 / 0 |
| 46 bố cục, hoàn tiền đọc đúng (thuế 0 / 10 %) | 34 / 36 | 34 / 36 |
| `gen` 9.462, `c3` 6.444 | 36 ca dương mất tiền có từ trước; ra âm 0 | như trên |
| `loc` 278 mẫu `Intl` ra dương | 12 (NBSP) | 0 |
| `holdout-2`, `tune-2` | 93,7 % sai 0; 94,2 % sai 2 | như trên |
| Chậm nhất trong bộ đo | 3.398 ms | 554 ms |

Đây là bản để chứng minh cách sửa, chưa phải mã sản phẩm: `hasOriginalNearItem` quá dài, phải tách để qua giới hạn của ESLint. `tsc` chạy sạch trên bản gần cuối; bản cuối chưa chạy lại `tsc` và ESLint.

## 8. Sổ tệp và phần chưa làm

| Tệp | Mức đọc |
| --- | --- |
| `invoice-number.policy.ts`, `invoice-span.policy.ts`, `invoice-item-row.policy.ts`, `invoice-sign.policy.ts` | đọc hết |
| `invoice-sign-r4-converted`, `invoice-sign-r4-marks` (spec) | đọc hết |
| `r2-twins`, `r3-speed`, `r3-unclean` (spec) | đọc hết diff |
| `PROGRESS-AI-90.md` | đọc hết diff §11 |
| Ngoài diff: `invoice-money-role.policy.ts`, `text-fold.policy.ts`, `invoice-repair.policy.ts` | đọc hết |
| Ngoài diff: `invoice-source-format.policy.ts`, `invoice-prefill.policy.ts`, `ai-contract-v2.types.ts`, `ARCHITECTURE.md`, `module-structure.md` | đọc một phần |
| SPEC-INV-90 1.7 | luật 5, bảng VD-5\*, MUT-11 → 14n đọc hết; phần còn lại đọc một phần |

- **Tôi tự chạy:** 806 test `invoice-reading` và ESLint thư mục đó trên `a0f7e9228` (sạch), 20 đột biến, các lưới, chấm hai bộ mẫu.
- **Dựa vào coder:** trọn `ai-assist` trên bản hiện tại, `arch:check`, gate, bảng đột biến 11.3 và 11.6.
- **Chưa làm:** thử C1; PDF thật qua API; CI, nightly; `pnpm check` trọn repo; văn bản OCR; hóa đơn một dòng có nhiều thuế suất.
- **Giới hạn của phép 46 bố cục:** số tiền và dòng quy đổi do tôi sinh; chỉ bố cục và chữ là của bộ mẫu. Bộ mẫu không có hóa đơn nào in số gốc kèm số quy đổi như vậy, nên tần suất thật của R1 chưa biết.
- `rv-ai` ở `a0f7e9228` và `rv-bao` ở `9850469ee` đều sạch. Các bản chép mã để so đã xóa; dựng lại bằng `ai/DUNG-LAI.sh`.
