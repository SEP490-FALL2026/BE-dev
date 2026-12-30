# SPEC — Hóa đơn AI đạt 90 %: bảy luật ở máy chủ

- **Bản:** 1.4 (30/12/2026): luật 5 thêm _chỗ in sạch_, bản quy đổi so có sai số. Bản 1.3 (29/12/2026): luật 5 chỉ đổi dấu khi không còn dấu hiệu nào của số tiền dương, theo ba lượt soát [ARA egm/03](../ai-phan-tich-v5-2026-12-24/egm/03-AI-ready-29-12-opus-2026-12-29.md), [egm/04](../ai-phan-tich-v5-2026-12-24/egm/04-AI-ready-confirm-opus-2026-12-29.md), [egm/05](../ai-phan-tich-v5-2026-12-24/egm/05-AI-ready-confirm-3-opus-2026-12-29.md). Bản 1.0 biến hóa đơn ngoại tệ có số quy đổi thành số âm `VERIFIED`; bản 1.1 đoán số quy đổi nên có ca đọc khoản giảm thành số dương. Chấm lại: điểm ở mục 1 không đổi. Bản 1.0 qua ba lượt soát, readiness **đạt** ([egm/03](egm/03-readiness-0.4-opus-2026-12-29.md); điểm còn lại đã sửa và chạy lại). Mã đối chiếu: `origin/dev` `80d0bea44`. Đi cùng [PLAN-INV-90](PLAN-INV-90.md) và dữ liệu test [VD-INV-90.json](VD-INV-90.json).
- **Khác 0.2:** siết cả sáu luật theo hai lượt soát [egm/01](egm/01-egm-7-vai-0.2-opus-2026-12-29.md), [egm/02](egm/02-readiness-0.3-opus-2026-12-29.md). Điểm giảm từ 94,4 xuống 93,7 %, đổi lại các hóa đơn thường gặp ngoài bộ mẫu không bị sửa sai. Thêm luật 7: một nhánh của Gói 4 chưa từng chạy.
- **Quyết định:** `D29-15`, `D21-5`, `D22-1` (sửa giá trị khi có bằng chứng cấu trúc, để `NEEDS_CHECK`; không chắc thì chỉ hạ), `D22-2` (đạt riêng từng tầng), `D24-36` (không vá thêm danh sách từ). Cổng và tên các bộ: [SPEC-G4](../ai-fix-2026-12-18/SPEC-G4.md) §0, §1.1.
- **Phạm vi:** `src/modules/ai-assist/invoice-reading/`. **Không** đổi prompt, model, hợp đồng API, DB. **Không** gọi AI để làm và để chấm hai bộ đã lộ.

## 1. Số hiện tại

Chấm lại câu trả lời AI đã lưu ngày 24/12. _Độ phủ_ = trong các ô đọc đúng (nhãn khác `null`, bỏ mẫu OCR), tỷ lệ ô mang `VERIFIED`. Cổng: độ đúng ≥ 90 %, độ phủ ≥ 80 %, từng tầng.

| Bộ, tầng                       | Độ đúng: nay ⟹ bảy luật            | Độ phủ: nay ⟹ bảy luật | `VERIFIED` sai |
| ------------------------------ | ---------------------------------- | ---------------------- | -------------- |
| `holdout-2/`, ca thuận         | 939 ⟹ **990**/1057 (88,8 ⟹ 93,7 %) | 79,5 ⟹ 87,4 %          | 17 ⟹ 0         |
| — `NEW`                        | 890 ⟹ 919/985 (90,4 ⟹ 93,3 %)      | **78,7** ⟹ 87,9 %      |                |
| — `REUSED`                     | **49** ⟹ 71/72 (68,1 ⟹ 98,6 %)     | 94,6 ⟹ 81,4 %          |                |
| `holdout-2/`, ca lỗi có đầu ra | 37 ⟹ 37/38                         | 9 ⟹ 10/11              | 0 ⟹ 0          |
| `tune-2/`                      | 880 ⟹ 894/949 (92,7 ⟹ 94,2 %)      | 90,6 ⟹ 88,8 %          | 17 ⟹ 2         |

- Không ô nào đang đúng bị hỏng. 493 unit test Hóa đơn hiện có vẫn xanh khi lắp bản thử.
- Độ phủ `REUSED` giảm vì nhiều ô trước đây sai, không được tính, nay đúng nhưng mang `NEEDS_CHECK`. Tầng này chỉ 59 ô, 23 ô từ một hóa đơn: hụt **một** ô là dưới 80 %.
- Hai bộ này đã lộ, điểm trên bộ kín có thể thấp hơn.
- **Đính chính:** số 85,9 % cũ tính cả `H2-INV-48`, mẫu mà công cụ đo ghi nhầm câu trả lời của mẫu 44.

## 2. Luật

Luật 1 → 5 chạy trong `repairInvoice`, **sau** các bước sửa của Gói 4, trên chữ AI trả, theo thứ tự 2 → 1 → 4 → 3 → 5. Ô bị sửa: ghi chữ gốc vào `repairs` (đã có thì giữ chữ gốc đầu tiên). So chữ sau `fold` và `stripMarks`. Mức tin ghi ở từng luật.

1. **Đơn vị tính dính vào mô tả.** _Sao lưu theo vùng **cụm**_ ⟹ _Sao lưu theo vùng_. Một dòng là _ứng viên_ khi đủ:
   - a. trong bảng có cột đơn vị đứng ngay sau cột mô tả (`descUnitTableLinesOf`), có dòng in mà mô tả được theo sau ngay bởi số lượng của dòng đó;
   - b. mô tả có từ hai từ, từ cuối không có chữ số, từ đứng trước nó không phải một số (_500 GB_);
   - c. **Gói 4** chưa sửa mô tả này (xét trước khi luật 2 chạy, nên luật 2 không chặn luật 1);
   - d. từ cuối không viết hoa chữ đầu. _Slack Pro_, _Zoom Pro_ là tên.

   Bỏ **đúng một từ cuối** khi đủ cả hai bằng chứng rằng cột đơn vị có in thật:
   - có ứng viên **khác** cùng từ cuối nhưng **khác từ đứng trước nó**: _theo vùng cụm_ và _API cụm_ ⟹ _cụm_ là đơn vị; _Phí thiết lập_ và _Chi phí thiết lập_ ⟹ _thiết lập_ là tên;
   - ít nhất một dòng hàng, theo chữ AI trả, kết thúc bằng đơn vị Gói 4 nhận ra (`matchUnitSuffix`). Thiếu bằng chứng này thì _Sao lưu dữ liệu_ và _Quản lý tài liệu_ bị cắt mất _liệu_.

   Không đủ ⟹ giữ nguyên, mức tin như nay. Ô đã bỏ: `NEEDS_CHECK`, lý do `AMBIGUOUS`.

2. **Số thứ tự dính vào mô tả.** _**01** Job scheduling_ ⟹ _Job scheduling_. Chỉ khi **mọi** dòng hàng bắt đầu bằng hai chữ số rồi tới chữ cái, chạy đúng 01, 02, 03… Hóa đơn **một dòng**: không áp khi sau số là đơn vị Gói 4 nhận ra (_01 năm sử dụng…_, _01 giấy phép…_).

3. **Tháng trong ngoặc ở cuối mô tả.** _Phí hỗ trợ (Tháng 11/2026)_ ⟹ _Phí hỗ trợ_. Trong ngoặc có chữ cái, không phải khoảng (không có `–`, `—` hay dấu gạch có khoảng trắng hai bên), và `periodOf` đọc ra đúng tháng ở ô kỳ của dòng. Ô kỳ **trống** ⟹ không sửa giá trị, chỉ hạ mô tả xuống `NEEDS_CHECK`, không ghi `repairs`.

   **Mức tin của luật 2 và 3:** `NEEDS_CHECK` **không kèm lý do**. Phần bỏ đi chỉ là số thứ tự hay tháng, tên còn lại không mơ hồ; gắn `AMBIGUOUS` thì `matchSubscriptionLine` và `resolveTargetD2` bỏ qua dòng và mất phần điền sẵn đang có. Các phép kiểm mô tả của `applySingleLineEvidence` chạy trên mô tả **trước** hai luật này; nếu chúng đã hạ `AMBIGUOUS` thì giữ `AMBIGUOUS`.

4. **Kỳ của một dòng bị chép cho mọi dòng.** Dòng đó giữ kỳ, các dòng khác để trống, khi đủ:
   - a. có từ hai dòng hàng và mọi dòng nhận cùng một kỳ;
   - b. nhãn kỳ (_Kỳ dịch vụ:_, _Service period:_, _Billing period:_, _Period:_ ở đầu dòng chữ) in đúng một lần;
   - c. dòng chữ có nội dung ngay trên nhãn chứa mô tả của **đúng một** dòng hàng, **và** thành tiền của dòng hàng đó;
   - d. sau nhãn còn dòng chữ chứa mô tả **và thành tiền** của một dòng hàng khác. Nhãn nằm dưới dòng hàng cuối là ghi chú chung.

   Dòng hàng tự in kỳ của mình (cùng dòng chữ với mô tả) cũng giữ kỳ. Ô bị xóa: giá trị `null`, `NOT_FOUND`, có trong `repairs`. Dòng giữ kỳ không đổi mức tin.

5. **Số âm trong ngoặc.** Tài liệu in _(264.00)_, AI trả _264.00_ ⟹ _-264.00_. Xét tổng trước thuế, thuế, tổng, đơn giá, thành tiền, số tiền từng dòng thuế: số AI trả không mang dấu và **mọi** chỗ in của nó đều nằm trong ngoặc, trong ngoặc chỉ có thêm ký hiệu tiền thuộc `currencySymbols`.
   - **Chỉ áp cho cả hóa đơn, và chỉ khi các số khép kín sau khi thêm dấu:** cộng thành tiền các dòng = tổng trước thuế; tổng trước thuế + thuế = tổng; cộng các dòng thuế = thuế (khi có dòng thuế); số lượng × đơn giá = thành tiền ở **mọi** dòng. Đủ mọi số để tính. Thiếu một số hoặc lệch ⟹ không sửa ô nào, như nay (ô trống, `signConflict`). Nhờ vậy thuế in tham khảo _(800.000)_ hay tổng dương _(8.800.000 đ)_ không bị đọc thành số âm.
   - **Dòng in phải sạch.** Hóa đơn in _50.00 USD (1.250.000 đ)_: ngoặc chỉ ghi số quy đổi, mà đổi dấu tất cả thì phép tính vẫn khép kín. Vì vậy mỗi dòng chữ có chỗ in trong ngoặc của một ô tiền phải đủ hai điều:
     - có **nhãn**: mô tả của một dòng hàng, hoặc một từ từ hai chữ cái trở lên nằm ngoài ngoặc, không phải mã tiền;
     - ngoài ngoặc **không còn số nào**, trừ: mô tả, kỳ, số lượng của dòng hàng in ở đó (theo chữ AI trả, trước mọi bước sửa); số thứ tự đầu dòng (tối đa ba chữ số, đứng ngay trước mô tả); phần trăm; thuế suất AI trả.
   - **Đổi dấu tất cả thì cả văn bản không được còn số tiền dương nào.** Số quy đổi có thể in ở dòng khác (_Cộng 100.00 USD_ / _Quy đổi (2.500.000 đ)_). Sau khi thử, nếu **mọi** ô tiền khác 0 đều thành âm mà ngoài ngoặc còn in một số tiền khác 0 ở bất kỳ dòng nào ⟹ không áp. _Số tiền_ ở đây là số đứng cạnh ký hiệu hoặc mã tiền (mã phải đứng riêng, không dính chữ), hoặc số có đúng hai chữ số lẻ, hoặc có nhóm hàng nghìn; bỏ qua phần trăm và ngày. Hóa đơn thường có một dòng giảm (VD-5i) không xét điều này.
   - **Một ô nghi ngờ là bỏ cả hóa đơn.** Ô tiền có chỗ in trong ngoặc mà một chỗ in của nó nằm ngoài ngoặc, hoặc nằm ở dòng không sạch ⟹ luật 5 không áp cho ô nào. Không có dòng nào được đổi dấu lẻ.
   - **Không đoán số quy đổi là số dương.** _50.00 USD (1.250.000 VND)_ và _1.250.000 (1.250.000 VND)_ như nay: ô trống, `signConflict`, người nhập tự gõ. Dòng hoàn tiền _1 264.00 (264.00)_ in giống hệt, nên không phân biệt được.
   - **Giới hạn đã chấp nhận:** hóa đơn ghi mọi số bằng chữ rồi mới ghi số trong ngoặc (_Total one hundred ten dollars ($110.00)_), kể cả từng dòng hàng, vẫn bị đọc là âm. Không có tiền sai nào tự điền: tổng không dương thì ô tiền để trống, lý do `CREDIT_NOTE`.
   - Áp rồi thì các ô vừa sửa không còn làm bật `signConflict`; số khác in cả trong lẫn ngoài ngoặc vẫn bật như nay. Tổng không dương ⟹ không điền tiền: lý do `CREDIT_NOTE`, hoặc `EXCHANGE_RATE_MISSING` khi ngoại tệ chưa có tỷ giá.
   - **Mức tin: `VERIFIED`** (`D29-17`), vẫn ghi `repairs`.
   - Đọc số theo đúng cách đọc tiền của lượt đang chạy, kể cả VND có dấu chấm hàng nghìn.
   - **Không bao giờ báo dương khi chưa có chỗ in nào sạch (30/12/2026).** Một chỗ in là _sạch_ khi số không nằm một mình trong ngoặc (trong ngoặc không có số nào khác, bất kể chữ hay ký hiệu đi kèm là gì) và ngay trước nó, bỏ qua khoảng trắng và tối đa một ký hiệu hoặc mã tiền, không có dấu gạch nào (`\p{Pd}` hoặc `−`). Gạch hoặc chữ `CR` in liền ngay sau số (_60.00-_, _60.00 CR_) và số một mình trong ngoặc vuông cũng là không sạch. Mọi chỗ in đều không sạch và luật 5 không đổi được dấu ⟹ ô trống, `signConflict`, không điền tiền. Luật này xét **hình dạng**, không dùng danh sách ký hiệu tiền. Ô gạch của bảng (VD-K6) như nay.
   - **Bản quy đổi (30/12/2026):** so có sai số, vì số quy đổi luôn được làm tròn: lệch không quá một đơn vị nhỏ nhất của ô hoặc 0,05 %, lấy số lớn hơn. Tổng và thành tiền của mọi dòng phải có bản quy đổi ngoài ngoặc; **không** đếm số lần in, và tổng trước thuế được phép thiếu. Ghép số có khoảng trắng hàng nghìn tối đa sáu nhóm.
   - **Kèm theo:** số có **mọi** chỗ in nằm trong ngoặc cùng mã tiền ISO thì tính là số âm. Nay _(264.00 USD)_ được báo `VERIFIED` là **dương** 264. Sửa xong: ô trống, `signConflict`. Có một chỗ in ngoài ngoặc ⟹ như nay.

6. **Phép nhân chứng minh đơn giá.** Nay cột _Thành tiền_ in trước cột _Đơn giá_ thì đơn giá đọc đúng vẫn bị hạ `NEEDS_CHECK` (82 ô ở `holdout-2/`). `applyMoneyRoleEvidence` giữ nguyên mức tin khi đủ: số lượng, đơn giá, thành tiền đều `VERIFIED`; số lượng × đơn giá = thành tiền; cả ba cùng in trên một dòng chứa mô tả; chữ số lượng là số nguyên trơn từ 1 đến 5 chữ số; chữ đơn giá **không** phải số nguyên trơn từ 1 đến 5 chữ số. Vế cuối chặn ca AI đổi chỗ số lượng với đơn giá: phép nhân vẫn khớp nhưng vai sai.
   - Đơn giá lượt `vi` thành `VERIFIED` thì `canPreferSecondPass` so chặt hơn: lượt `en` phải ra cùng giá trị mới được chọn. Đúng ý định của hàm đó; số ở mục 1 đã tính ảnh hưởng này.

7. **Mã tiền đứng ngay sau mô tả.** Gói 4 (luật W3) định bỏ đơn vị ở _Team reporting seat USD 60.00_, nhưng nhánh này chưa từng chạy: `currencyCodes` chứa mã viết hoa mà `isFollowedByValueOrEnd` lại hỏi bằng chữ thường (`invoice-repair.policy.ts`, dòng có `iso[1].toLowerCase()`). Hỏi bằng mã viết hoa.

**Không làm:** AI bỏ sót dòng ở trang hai (`H2-INV-01`); số hóa đơn đứng trước nhãn. Đơn vị lạ hai từ (_máy chủ_) chỉ bị bỏ một từ khi lặp; ô vẫn là `NEEDS_CHECK` và vẫn sai như trước khi sửa.

## 3. Ví dụ

Đầu vào và kỳ vọng đầy đủ của 63 ca ở `VD-INV-90.json` (cùng khuôn `test/fixtures/ai-g4-fix/vd-r4.json`, thêm `note`, `signConflict`). Mức unit, qua `mapInvoice`. Bảng này chỉ để đọc.

| Mã                | Ca                                                                                                                                              | Kết quả                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| VD-1k             | _…vùng cụm_, _…API cụm_, _…danh mục gói_                                                                                                        | bỏ _cụm_ ở hai dòng đầu                                      |
| VD-1a, 1b         | thiếu đơn vị quen; đơn vị không lặp                                                                                                             | giữ nguyên, `NEEDS_CHECK`                                    |
| VD-1c, 1o         | bảng không có cột đơn vị, thiếu và có đơn vị quen                                                                                               | giữ nguyên                                                   |
| VD-1d, 1n         | _…500 GB_, _…64 GB_; chữ thường, có đơn vị quen                                                                                                 | giữ nguyên                                                   |
| VD-1e, 1f, 1g, 1m | ô đơn vị trống: _Giám sát nhật ký_; _Sao lưu gói_ cạnh _Phí thiết lập_; _Phí thiết lập_ cạnh _Chi phí thiết lập_, thiếu và có đơn vị quen       | giữ nguyên                                                   |
| VD-1p             | _01 …vùng cụm_, _02 …API cụm_, _03 …danh mục gói_                                                                                               | bỏ cả số lẫn đơn vị, `AMBIGUOUS`                             |
| VD-1i, 1j         | _Sao lưu dữ liệu_ cạnh _Quản lý tài liệu_; _Slack Pro_ cạnh _Zoom Pro_                                                                          | giữ nguyên                                                   |
| VD-1h             | dòng một AI đã trả đúng, dòng hai và ba dính _cụm_                                                                                              | dòng một giữ nguyên, hai dòng kia bỏ _cụm_                   |
| VD-1l             | _Team reporting seat USD 60.00…_ (luật 7)                                                                                                       | _Team reporting_                                             |
| VD-2a, 2b         | _01 Alpha / 02 Beta / 03 Gamma_; một dòng _01 Access provisioning_                                                                              | bỏ số, `NEEDS_CHECK` không lý do                             |
| VD-2c, 2d, 2e     | _01 Alpha / 12 Months plan_; _01 năm sử dụng Zentrix_; _01 giấy phép Zentrix Pro_                                                               | giữ nguyên                                                   |
| VD-3a             | _(Tháng 11/2026)_, kỳ _11/2026_                                                                                                                 | bỏ ngoặc                                                     |
| VD-3b             | như 3a, kỳ trống                                                                                                                                | giữ chữ, hạ `NEEDS_CHECK` không lý do, kỳ vẫn trống          |
| VD-3c, 3d, 3e, 3f | khác tháng; _(11/2026)_; khoảng ngày, kỳ trống; khoảng ngày, kỳ có sẵn                                                                          | giữ nguyên                                                   |
| VD-4a             | nhãn kỳ dưới dòng một, còn hai dòng sau                                                                                                         | hai dòng sau trống                                           |
| VD-4b, 4c, 4d, 4e | nhãn ở đầu; nhãn in hai lần; nhãn dưới dòng cuối; nhãn dưới _Gói: Alpha_ ở phần đầu                                                             | như nay                                                      |
| VD-4f             | nhãn dưới dòng cuối, sau đó chỉ có _For support call us_                                                                                        | như nay                                                      |
| VD-4g             | dòng hai tự in kỳ                                                                                                                               | dòng hai giữ kỳ, dòng ba trống                               |
| VD-5a             | hóa đơn điều chỉnh giảm khép kín                                                                                                                | mọi ô tiền âm, `VERIFIED`, 8 `repairs`, không `signConflict` |
| VD-5g             | như 5a, bằng VND                                                                                                                                | mọi ô tiền âm, `VERIFIED`                                    |
| VD-5i             | hóa đơn thường có dòng giảm giá _(500.000)_, khép kín                                                                                           | chỉ dòng đó âm                                               |
| VD-5b, 5c, 5h     | có chỗ in ngoài ngoặc; thiếu tổng; hai dòng thuế in trong ngoặc cạnh tổng thuế dương                                                            | như nay                                                      |
| VD-5d, 5e         | thuế tham khảo _(800.000)_; tổng dương _(8.800.000 đ)_                                                                                          | như nay                                                      |
| VD-5f             | _(264.00 USD)_                                                                                                                                  | ô trống, `signConflict`                                      |
| VD-5l             | đơn giá niêm yết _(300.00)_, dòng thiếu số lượng                                                                                                | như nay                                                      |
| VD-5k             | _Total 264.00_ và _(264.00 USD)_                                                                                                                | 264, `VERIFIED`                                              |
| VD-5m, 5n, 5o, 5v | cả hóa đơn in số ngoại tệ kèm số quy đổi trong ngoặc: có loại tiền; loại tiền chỉ ghi ở tiêu đề cột; có dấu `/` ngăn; số quy đổi nằm dòng riêng | không đổi dấu ô nào; ô trống, `signConflict`                 |
| VD-5p             | hóa đơn điều chỉnh giảm của _Docker Desktop_ (_TOP_ là một mã tiền)                                                                             | mọi ô tiền âm, `VERIFIED`                                    |
| VD-5q             | _Giảm giá 1 500.000 (500.000)_                                                                                                                  | hai ô tiền của dòng đó trống, `signConflict`                 |
| VD-5r             | _50.00 USD (45.00 EUR)_                                                                                                                         | ô trống, `signConflict`                                      |
| VD-5s, 5t         | thuế suất in _VAT 10_ không có dấu phần trăm; bảng có cột số thứ tự                                                                             | mọi ô tiền âm, `VERIFIED`                                    |
| VD-5u             | như 5m, thêm dòng _Giảm giá 1 (10.00 USD) (250.000 đ)_                                                                                          | không đổi dấu dòng nào                                       |
| VD-5w, 5x         | số quy đổi ở dòng riêng có nhãn _Quy đổi_; nhãn đi với số quy đổi, số USD rơi xuống dòng dưới                                                   | không đổi dấu ô nào; ô trống, `signConflict`                 |
| VD-5y, 5z         | số ngoại tệ là số nguyên trơn, không ghi loại tiền cạnh số; như vậy và số quy đổi ở dòng riêng không nhãn                                       | như trên                                                     |
| VD-6a             | _Thành tiền_ trước _Đơn giá_, phép nhân khớp                                                                                                    | đơn giá `VERIFIED`                                           |
| VD-6b, 6c, 6d     | nhân không khớp; đơn giá ở dòng khác; AI đổi chỗ số lượng với đơn giá                                                                           | đơn giá `NEEDS_CHECK`, `AMBIGUOUS`                           |

Ba ca ngoài tệp dữ liệu:

| Mã    | Cho                                                                                                                          | Thì                                                                           | Mức                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------- |
| VD-7a | Thuê bao có gói _Zentrix Pro_; hóa đơn _01 Zentrix Pro_, _Zentrix Pro (Tháng 11/2026)_ kỳ _11/2026_, hoặc câu đó mà kỳ trống | `addSubscriptionSuggestions` vẫn gắn đúng dòng thuê bao                       | unit, `invoice-reading-run.service.spec.ts` |
| VD-7b | Kết quả đọc của VD-5a, có và không có tỷ giá USD                                                                             | `netAmount` trống, lý do `CREDIT_NOTE`; không tỷ giá: `EXCHANGE_RATE_MISSING` | unit, `invoice-prefill.policy.spec.ts`      |
| VD-7c | Lượt `vi` có đơn giá `VERIFIED` nhờ luật 6, lượt `en` ra đơn giá khác                                                        | giữ lượt `vi`                                                                 | unit, `invoice-b3-vd.service.spec.ts`       |

### Đột biến

| Mã      | Đột biến                                                            | Phải đỏ                                |
| ------- | ------------------------------------------------------------------- | -------------------------------------- |
| MUT-1a  | luật 2 chặn luật 1 trên cùng mô tả                                  | VD-1p                                  |
| MUT-1   | luật 1 bỏ điều kiện từ cuối lặp                                     | VD-1f                                  |
| MUT-1b  | luật 1 bỏ điều kiện có đơn vị quen                                  | VD-1i                                  |
| MUT-1c  | luật 1 bỏ điều kiện d (viết hoa)                                    | VD-1j                                  |
| MUT-2   | luật 1 bỏ vế khác từ đứng trước                                     | VD-1m                                  |
| MUT-3   | luật 1 bỏ vế _từ trước là số_                                       | VD-1n                                  |
| MUT-4   | luật 1 bỏ yêu cầu cột đơn vị                                        | VD-1o                                  |
| MUT-5   | luật 2 không đòi chạy đúng thứ tự                                   | VD-2c                                  |
| MUT-6   | luật 2 bỏ chặn đơn vị ở hóa đơn một dòng                            | VD-2d, 2e                              |
| MUT-7   | luật 3 bỏ so tháng                                                  | VD-3c                                  |
| MUT-7b  | luật 3 bỏ chặn khoảng ngày                                          | VD-3f                                  |
| MUT-8   | luật 2, 3 gắn lý do `AMBIGUOUS`                                     | VD-2a, 3b, 7a                          |
| MUT-9   | luật 4 bỏ điều kiện d                                               | VD-4d                                  |
| MUT-10  | luật 4 bỏ vế thành tiền ở điều kiện c                               | VD-4e                                  |
| MUT-10b | luật 4 bỏ vế thành tiền ở điều kiện d                               | VD-4f                                  |
| MUT-10c | luật 4 xóa cả kỳ in riêng ở dòng                                    | VD-4g                                  |
| MUT-11  | luật 5 bỏ kiểm khép kín                                             | VD-5d                                  |
| MUT-11b | luật 5 bỏ phép cộng dòng thuế                                       | VD-5h                                  |
| MUT-11c | luật 5 bỏ phép số lượng × đơn giá                                   | VD-5l                                  |
| MUT-12  | luật 5 đòi **một** chỗ trong ngoặc thay vì **mọi** chỗ              | VD-5b                                  |
| MUT-13  | luật 5 bỏ dòng thuế                                                 | VD-5a                                  |
| MUT-14  | bỏ mã ISO khi xét số âm                                             | VD-5f                                  |
| MUT-14b | mã ISO: một chỗ trong ngoặc là đủ                                   | VD-5k                                  |
| MUT-14c | luật 5 bỏ điều kiện dòng in sạch                                    | VD-5y, 5z                              |
| MUT-14d | luật 5 bỏ điều kiện có nhãn                                         | VD-5z                                  |
| MUT-14e | một ô nghi ngờ chỉ bỏ ô đó, không bỏ cả hóa đơn                     | VD-5u                                  |
| MUT-14f | không chấp nhận số thứ tự đầu dòng / không chấp nhận thuế suất trần | VD-5t / VD-5s                          |
| MUT-14g | bỏ điều kiện không còn số tiền dương nào trong văn bản              | VD-5w, 5x                              |
| MUT-15  | luật 6 bỏ phép nhân                                                 | VD-6b (lý do đổi thành `SUM_MISMATCH`) |
| MUT-16  | luật 6 bỏ vế cùng dòng                                              | VD-6c                                  |
| MUT-17  | luật 6 bỏ **cả hai** vế hình dạng số                                | VD-6d                                  |
| MUT-18  | luật 7 trả về `iso[1].toLowerCase()`                                | VD-1l                                  |

## 4. Cổng

- **Không gọi AI, điều phối chấm:** `holdout-2/` độ đúng ≥ 93 %, mỗi tầng ≥ 90 %, độ phủ mỗi tầng ≥ 80 %, `VERIFIED` sai 0 kể cả ca lỗi; `tune-2/` ≥ 94 %, `VERIFIED` sai chỉ còn `HO-INV-41` (kỳ) và `HO-INV-46` (mô tả OCR lỗi chữ); không ô nào đang đúng bị hỏng.
- **Cổng cuối** trên `holdout-3/`, cùng lượt với Phân tích, sau khi Owner cho gọi AI.

## 5. Sửa công cụ đo trước cổng cuối

Coder làm ở nhánh công cụ, cùng bước 0c của [PLAN-ARA-V5](../ai-phan-tich-v5-2026-12-24/PLAN-ARA-V5.md) mục 4; điều phối chạy và chấm:

- Gắn câu trả lời theo mã lượt đọc (`invocationId` của từng lần `readInvoice`), không theo thứ tự gọi: lượt đọc lại của mẫu bị tiêm lỗi không được lẫn sang mẫu sau.
- Chọn lượt `vi` / `en` bằng hàm của sản phẩm (`invoiceLocale`, `canPreferSecondPass`).
- Kiểm tự động: với mẫu `case = HAPPY`, `textSource = PDF_TEXT`, nhãn có số hóa đơn thì số đó phải có trong chữ AI nhận được; không có, hoặc không nhận được chữ nào ⟹ lượt đỏ. Mẫu tiêm lỗi, mẫu quét không kiểm.

## 6. Đã chốt

`D29-17` (Owner, 29/12): số âm của hóa đơn điều chỉnh giảm để `VERIFIED`, vì cả hóa đơn đã tự khép kín; ngoại lệ của `D22-1`. Hóa đơn này vẫn không nộp được nên không ảnh hưởng tiền.
