# SPEC — Hóa đơn AI đạt 90 %: bảy luật ở máy chủ

- **Bản:** 1.9 (31/12/2026, `D31-13`): giấy hoàn tiền in số trơn thì không tự điền; số cách khoảng trắng có phần lẻ tối đa hai chữ số, theo review [R5](review/REVIEW-SONNET-R5-OPUS-2026-12-31.md). Bản 1.8 (31/12/2026, `D31-3`): cả hóa đơn chỉ được đổi thành âm khi **có chữ hoàn tiền**; bỏ mọi phép đoán bằng so số (bản quy đổi, số lặp lại, số gốc trên dòng hàng) của bản 1.4 → 1.7. Bản 1.7 (31/12/2026): định nghĩa lại _dòng hàng_ cho mô tả bị ngắt dòng, bỏ một chỗ in thuế suất trên dòng hàng (GAP R4-3, R4-4). Bản 1.6 (31/12/2026): luật 5 nhận ra số tiền gốc in trên dòng hàng, chỉ đếm số lặp lại từ dòng hàng trở xuống, số lượng chỉ bỏ một chỗ in, dấu gạch sau cụm tiền (_CHF-60.00_) là dấu âm, theo review [R3](review/REVIEW-SONNET-R3-OPUS-2026-12-31.md). Bản 1.5 (31/12/2026): luật 5 định nghĩa lại _cụm tiền_ và cách xét chỗ in trên văn bản đã gộp xuống dòng, thêm ca hóa đơn chỉ có một giá trị, theo review [R2](review/REVIEW-AI-R2-OPUS-2026-12-31.md). Bản 1.4 (30/12/2026): luật 5 thêm _chỗ in sạch_, bản quy đổi so có sai số. Bản 1.3 (29/12/2026): luật 5 chỉ đổi dấu khi không còn dấu hiệu nào của số tiền dương, theo ba lượt soát [ARA egm/03](../ai-phan-tich-v5-2026-12-24/egm/03-AI-ready-29-12-opus-2026-12-29.md), [egm/04](../ai-phan-tich-v5-2026-12-24/egm/04-AI-ready-confirm-opus-2026-12-29.md), [egm/05](../ai-phan-tich-v5-2026-12-24/egm/05-AI-ready-confirm-3-opus-2026-12-29.md). Bản 1.0 biến hóa đơn ngoại tệ có số quy đổi thành số âm `VERIFIED`; bản 1.1 đoán số quy đổi nên có ca đọc khoản giảm thành số dương. Chấm lại: điểm ở mục 1 không đổi. Bản 1.0 qua ba lượt soát, readiness **đạt** ([egm/03](egm/03-readiness-0.4-opus-2026-12-29.md); điểm còn lại đã sửa và chạy lại). Mã đối chiếu: `origin/dev` `80d0bea44`. Đi cùng [PLAN-INV-90](PLAN-INV-90.md) và dữ liệu test [VD-INV-90.json](VD-INV-90.json).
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
   - **Cả hóa đơn là số âm thì phải có chữ hoàn tiền (1.8, `D31-3`).** Sau khi thử, nếu **mọi** ô tiền khác 0 đều thành âm thì chỉ áp khi văn bản có một trong: _credit note_, _credit memo_, _refund_, _refunded_, _hoàn tiền_, _hoàn trả_, _hoàn phí_, _điều chỉnh giảm_ (không phân biệt hoa thường, từ đứng riêng, cách nhau khoảng trắng bất kỳ). Không tính khi chữ đó đứng ngay sau _không_, _no_, _non-_, _chính sách_, hoặc ngay trước _policy_. Không có ⟹ không áp: ô trống, `signConflict`. **Giới hạn đã chấp nhận (`D31-14`):** AI tự trả số có dấu trừ hay trong ngoặc thì phép này không xét; hóa đơn dương có quy đổi khi đó hiện số âm, không tự điền tiền. Có chữ hoàn tiền thì **không** xét _dòng in phải sạch_, không xét bản quy đổi; vẫn xét _không còn số tiền dương nào_ ở dưới.
   - **Dòng in phải sạch** chỉ xét khi hóa đơn vừa có số dương vừa có số âm (hóa đơn thường có dòng giảm). Hóa đơn in _50.00 USD (1.250.000 đ)_: ngoặc chỉ ghi số quy đổi. Vì vậy mỗi dòng chữ có chỗ in trong ngoặc của một ô tiền phải đủ hai điều:
     - có **nhãn**: mô tả của một dòng hàng, hoặc một từ từ hai chữ cái trở lên nằm ngoài ngoặc, không phải mã tiền;
     - ngoài ngoặc **không còn số nào**, trừ: mô tả, kỳ, số lượng của dòng hàng in ở đó (theo chữ AI trả, trước mọi bước sửa); số thứ tự đầu dòng (tối đa ba chữ số, đứng trước mô tả, có thể kèm `#`, `.`, `)` hoặc `|`); phần trăm; thuế suất AI trả.
   - **Đổi dấu tất cả thì cả văn bản không được còn số tiền dương nào.** Số quy đổi có thể in ở dòng khác (_Cộng 100.00 USD_ / _Quy đổi (2.500.000 đ)_). Sau khi thử, nếu **mọi** ô tiền khác 0 đều thành âm mà ngoài ngoặc còn in một số tiền khác 0 ở bất kỳ dòng nào ⟹ không áp. _Số tiền_ ở đây là số đứng cạnh ký hiệu hoặc mã tiền (mã phải đứng riêng, không dính chữ), hoặc số có đúng hai chữ số lẻ, hoặc có nhóm hàng nghìn; bỏ qua phần trăm và ngày. Hóa đơn thường có một dòng giảm (VD-5i) không xét điều này.
   - **Một ô nghi ngờ là bỏ cả hóa đơn.** Ô tiền có chỗ in trong ngoặc mà một chỗ in của nó nằm ngoài ngoặc, hoặc nằm ở dòng không sạch ⟹ luật 5 không áp cho ô nào. Không có dòng nào được đổi dấu lẻ.
   - **Không đoán số quy đổi là số dương.** _50.00 USD (1.250.000 VND)_ và _1.250.000 (1.250.000 VND)_ như nay: ô trống, `signConflict`, người nhập tự gõ. Dòng hoàn tiền _1 264.00 (264.00)_ in giống hệt, nên không phân biệt được.
   - **Giới hạn đã chấp nhận:** hóa đơn ghi mọi số bằng chữ rồi mới ghi số trong ngoặc (_Total one hundred ten dollars ($110.00)_), kể cả từng dòng hàng, vẫn bị đọc là âm. Không có tiền sai nào tự điền: tổng không dương thì ô tiền để trống, lý do `CREDIT_NOTE`.
   - Áp rồi thì các ô vừa sửa không còn làm bật `signConflict`; số khác in cả trong lẫn ngoài ngoặc vẫn bật như nay. Tổng không dương ⟹ không điền tiền: lý do `CREDIT_NOTE`, hoặc `EXCHANGE_RATE_MISSING` khi ngoại tệ chưa có tỷ giá.
   - **Mức tin: `VERIFIED`** (`D29-17`), vẫn ghi `repairs`.
   - Đọc số theo đúng cách đọc tiền của lượt đang chạy, kể cả VND có dấu chấm hàng nghìn.
   - **Không bao giờ báo dương khi chưa có chỗ in nào sạch (30/12, viết lại 31/12/2026).** Mọi chỗ in của số đều không sạch và luật 5 không đổi được dấu ⟹ ô trống, `signConflict`, không điền tiền.
     - **Văn bản để xét:** bỏ ô gạch và dòng gạch của bảng theo từng dòng như nay (VD-K6), **rồi** gộp mọi khoảng trắng và xuống dòng thành một dấu cách. Mỗi chỗ in chỉ nhìn 64 ký tự mỗi bên.
     - **Cụm tiền** là một trong: mã ISO đứng riêng (hoa hay thường); `đ`, `vnđ`, `đồng` đứng riêng (hoa hay thường); ký hiệu tiền (`\p{Sc}`), được có tối đa ba chữ hoa dính liền trước (`US$`, `S$`) hoặc `US` cách một dấu cách. Chữ hoa khác (`VAT`, `GST`, `PRO`) **không** phải cụm tiền.
     - Chỗ in **không sạch** khi có một trong ba:
       1. nằm trong ngoặc tròn hoặc vuông mà trong ngoặc không có số nào khác, bất kể chữ đi kèm;
       2. ngay trước số, sau khi bỏ khoảng trắng và **tối đa hai** cụm tiền, là một dấu gạch (`\p{Pd}`, `−`) mà trước gạch không phải chữ hay số, hoặc là một **cụm tiền** (_CHF-60.00_, _VND-3.000.000_, _đ-3.000.000_). Chữ khác vẫn là dấu nối (_GST-6.00_, _A-60.00_);
       3. ngay sau số, sau khi bỏ **tối đa hai** cụm tiền, là dấu gạch dính liền rồi tới khoảng trắng, hết chữ hoặc một cụm tiền mà ngay sau không phải số (_66.00-€_, _66.00-USD_; _30.00-€60.00_ là khoảng giá), hoặc là `CR` (hoa hay thường, có thể trong ngoặc) không dính chữ, số, `-`, `_`.
     - **Số cách khoảng trắng:** _300 000_ cũng khớp vào đuôi của _–3 300 000_ (khoảng trắng thường, NBSP `\u00a0` hay `\u202f`, ở chữ in lẫn chữ AI trả). Khi ngay trước số là các nhóm chữ số cách nhau một dấu cách, chỗ in đó cũng không sạch nếu **số đầy đủ** không sạch. Phần lẻ tối đa hai chữ số: _350.000_ trong _- 3 350.000 1.050.000_ là số riêng, không phải đuôi của _3 350_. _- 2 300.00_ đọc được hai nghĩa ⟹ để trống.
     - Một phép xét dùng chung cho mọi nơi hỏi _số này có phải số âm không_. Luật 5 đổi dấu vẫn xét từng dòng như nay; ngoặc bị ngắt dòng thì không đổi dấu.
     - AI trả số **có** dấu trừ: được coi là có nguyên văn khi trong văn bản có dấu gạch dính liền số, hoặc dính liền một cụm tiền rồi tới số; hoặc số nằm một mình trong ngoặc, kể cả khi ngoặc bị ngắt dòng (_(500.000⏎đ)_ với AI trả _-500.000_ ⟹ −500.000 như nay).
     - **Chấp nhận, rất hiếm:** mỗi ngoặc in hai loại tiền ở mọi số (_(US$66.00 / 1.650.000 đ)_), hoặc ngoặc có chữ dài hơn 64 ký tự trước số ở mọi số ⟹ vẫn đọc dương.
     - **Chấp nhận:** hóa đơn dương dùng gạch làm dấu ngăn (_Tổng cộng – 3.300.000 đ_) hoặc ghi chú trong ngoặc ở chỗ in duy nhất thì ô trống, người nhập tự gõ.
   - **Giấy hoàn tiền in số trơn (1.9, `D31-13`):** văn bản có _credit note_, _credit memo_ hoặc _điều chỉnh giảm_ (cùng phần loại như trên) mà **bất kỳ ô tiền nào** (tổng, tổng trước thuế, thuế, thuế từng dòng, đơn giá, thành tiền) đọc ra số dương ⟹ biểu mẫu **không** tự điền đơn giá, tiền và thuế, lý do `CREDIT_NOTE`. Ô đọc được vẫn hiện như in. _Refund_, _hoàn tiền_, _hoàn trả_, _hoàn phí_ không tính ở luật này.
   - **Bỏ ở 1.8:** các phép _bản quy đổi_, _số tiền gốc trên dòng hàng_, _chỉ có một giá trị_ của bản 1.4 → 1.7 và mã của chúng.
   - **Tốc độ:** mọi phép xét ở luật 5 phải chạy theo thời gian tuyến tính với độ dài văn bản. Không dùng biểu thức dạng _lớp ký tự lặp rồi hết chuỗi_ (`[ …]+$`) trên chuỗi chưa cắt ngắn. Trọn `mapInvoice` dưới 1 giây với mọi văn bản 12.000 ký tự.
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
| VD-5a             | hóa đơn điều chỉnh giảm khép kín, có chữ _Credit note_                                                                                                                | mọi ô tiền âm, `VERIFIED`, 8 `repairs`, không `signConflict` |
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
| VD-5ac            | _Credit note_ / _Hoàn tiền_, thuế 0; phần đầu và chân trang in _11/2026_, mã số thuế, số hóa đơn gốc, _Slack … 2 tháng_ | mọi ô tiền âm, `VERIFIED` |
| VD-5ae            | in _–3 000 000_, thuế _–300 000_, tổng _–3 300 000_; cả dạng _(VND3 300 000)_, _(¥ 3 000 000)_                                                  | thuế trống, `signConflict`, không điền                       |
| VD-5af            | mọi số in _CHF-60.00_ / _USD-60.00_ / _VND-3.000.000_ / _đ-3.000.000_; đối chứng _GST-6.00_, _A-60.00_                                          | trống, không điền; đối chứng dương                           |
| VD-5ag            | dòng giảm in _(500.000⏎đ)_, AI trả _-500.000_ hoặc _(500.000)_                                                                                 | thành tiền −500000, `VERIFIED`                               |
| VD-5aj            | **không** có chữ hoàn tiền: mọi hóa đơn dương có quy đổi ở VD-5m → 5z; thêm _SMS Credit 100 1 100_, mô tả ngắt dòng, _Slack x2_, giá trùng thuế suất, số gốc chỉ ở dòng hàng | trống, `signConflict`, không số âm |
| VD-5ak            | có chữ hoàn tiền: mô tả ngắt hai dòng (số ở dòng trên, dòng dưới), bảng dọc, số thứ tự _1._ / _1)_ / _#1_ với số lượng 1, cột thuế suất trần _10_, có dòng quy đổi | mọi ô tiền âm, `VERIFIED` |
| VD-5al            | mỗi chữ hoàn tiền trong danh sách, hoa và thường; đối chứng: hoàn tiền không ghi chữ nào; dương có quy đổi và chân trang _No refunds_, _non-refundable_, _refund policy_, _không hoàn tiền_, _chính sách hoàn tiền_, _SMS Credit_, _credit card_ | âm, `VERIFIED`; đối chứng trống |
| VD-5am            | mọi số in _66.00-€_, _66.00-USD_; thuế _–300 000_ có NBSP, `\u202f` ở chữ in và chữ AI trả | trống, `signConflict`, không điền |
| VD-5an            | hóa đơn thường có dòng giảm: _2. Giảm giá 1 (500.000)_, _2) …_, _#2 …_ | dòng đó −500000, `VERIFIED` |
| VD-5ao            | _Zoom Pro - 3 350.000 1.050.000_ (cột in `-`, số lượng 3), VND                                                                                 | đọc và tự điền như thường                                    |
| VD-5aq            | _CREDIT NOTE_ / _Credit memo_ / _HÓA ĐƠN ĐIỀU CHỈNH GIẢM_, mọi số in trơn; và _(66.00 USD)_ kèm dòng nhắc số gốc; đối chứng _Refund within 30 days_, _Hoàn tiền trong 30 ngày_, _no credit note_ | không tự điền tiền, thuế, lý do `CREDIT_NOTE`; đối chứng điền như thường |
| VD-5ar            | _CREDIT NOTE_ có _Balance due 0.00_ và AI trả tổng 0.00; có _Total -66.00_ mà các dòng in trơn; thiếu cả tổng lẫn tổng trước thuế; cả ba ở USD và VND | không tự điền tiền, thuế, đơn giá, lý do `CREDIT_NOTE` |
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
| MUT-14c | luật 5 bỏ điều kiện dòng in sạch (hóa đơn có dòng giảm)             | VD-5u, hoặc ca mới, coder ghi mã       |
| MUT-14d | luật 5 bỏ điều kiện có nhãn (hóa đơn có dòng giảm)                  | ca mới, coder ghi mã                   |
| MUT-14e | một ô nghi ngờ chỉ bỏ ô đó, không bỏ cả hóa đơn                     | VD-5u                                  |
| MUT-14f | không chấp nhận số thứ tự đầu dòng / không chấp nhận thuế suất trần | ca có dòng giảm, coder ghi mã                          |
| MUT-14g | bỏ điều kiện không còn số tiền dương nào trong văn bản              | VD-5w, 5x                              |
| MUT-14k | bỏ phép xét số đầy đủ khi số cách khoảng trắng                      | VD-5ae                                 |
| MUT-14l | cụm tiền trước gạch không còn là dấu âm                             | VD-5af                                 |
| MUT-14o | bỏ điều kiện chữ hoàn tiền                                          | VD-5aj                                 |
| MUT-14p | bỏ phần loại _no_, _không_, _chính sách_, _policy_                  | VD-5al                                 |
| MUT-14q | gạch rồi tới cụm tiền sau số không còn là dấu âm                    | VD-5am                                 |
| MUT-14r | phần lẻ của đuôi số cho ba chữ số                                   | VD-5ao                                 |
| MUT-14t | bỏ phép chặn giấy hoàn tiền in số trơn; chỉ xét tổng                | VD-5aq; VD-5ar                         |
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
