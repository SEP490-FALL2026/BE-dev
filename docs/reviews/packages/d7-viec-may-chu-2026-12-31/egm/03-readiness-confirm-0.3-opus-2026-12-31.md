# Readiness xác nhận gói 7D, bản 0.3

## 1. Thông tin lượt soát

- **Model:** Claude Opus 5.6 (`claude-opus-5-6`), chỉ đọc. **Ngày:** 31/12/2026.
- **SHA:** tài liệu `549e52a54`; `origin/int/d6` `53900c9be`; `origin/dev` `c0765cf00`. Sau khi nối lại phiên, ba tệp của gói không đổi. `DECISIONS.md` đang có một dòng sửa chưa commit (`D31-34`, của điều phối).

**Đã đọc trọn**
- SPEC, PLAN, PROMPT 0.3; `D31-26` → `D31-37`; bản chuyển của persona readiness (không mở tệp gốc nó trỏ tới).
- **S5, S10:** `analysis-held-tool`, `analysis-holding`, `analysis-postcheck`.
- **S7, S11:** `invoice-prefill.policy.ts`, `invoice-prefill.service.ts`, `invoice-layout.policy.ts`, `invoice-date.policy.ts`, `invoice-span.policy.ts`.
- **S6:** `budget-check.{repo,policy,service}.ts`, `reserve-draw.ts`, `spend-queue-outcome.service.ts`, `request-resubmission.service.ts`, migration CHECK của trần.
- **S14:** `shared-pool-line-facts.service.ts`, `license-lot-charge.repo.ts`, `license-lot-cost.{policy,service}.ts`, `budget-adjustment-judge.service.ts`, `budget-adjustment.policy.ts`, test `VD-F12`.
- **S15:** `decision.service.ts`, `decision-{follow-up,leave,transfer,reclaim}.service.ts`, `return-request.service.ts`, `return-seat-gate.service.ts`, `retry-once-on-deadlock.ts`, `transaction-runner.ts`, cổng mở thu hồi, `revocation-completion.service.ts`, bộ test `VD-G9`.

**Đọc một phần:** `egm/02` (từ mục _Chưa làm_ tới giữa mục 5), `carried-over-rows.repo.ts`, `spend-routing`, `spend-effects`, `supplement*`, bước ký hóa đơn, sổ hóa đơn lô, `revocation-recorder`, `expiry-queue`, `plan-switch-revocation`, `QĐ-155c`.

**Chưa đọc lại:** `egm/01`. Với S1, S2, S3, S4, S8, S9, S12, S13, tôi chỉ so chữ SPEC với PLAN; phần mã dựa vào `egm/02`, riêng S13 có xem thêm hai tệp nêu trên.

**Đã chạy** (trong `scratchpad/egm3/`)
- Hàm thật của `dev`, và bản sửa theo chữ SPEC 0.3, cho S5, S7, S10, S11. Phần nhận kỳ ngắn của S11 là hàm tôi tự viết theo SPEC.
- Công thức S6, tính trên mô hình.
- Khóa chéo hai kết nối trên một PostgreSQL 17.7 trống tạo tạm, đã tắt và xóa dữ liệu.
- Không chạy test dự án, không chạy kiểm kiểu.

## 2. Kết luận

**Chưa giao được cả gói. Còn 3 Required, sửa bằng cách dán chữ, không phải soát lại từ đầu.**

| Critical | Required | Nit |
| --- | --- | --- |
| 0 | **3** | 9 |

- **Task 6** (S7, S11): 2 Required. **Task 13** (S15): 1 Required.
- Các task còn lại giao được. Task 1 còn ba Nit làm sai câu đang đúng, nên dán chữ thay trước khi giao.
- Bảy Required của `egm/02` đã sửa đúng ở cả SPEC lẫn PLAN.

## 3. Phát hiện

### R-1 · Required · S7: kết quả bước 2 bị mã hiện có ghi đè

**Chỗ:** PLAN Task 6 bước 1: _Ba bước … đặt trong `resolveTaxesSource`, trước khi cộng và **trước khi so với tổng thuế**_.

**Vì sao sai:** ngay sau đó hàm có nhánh `preferTotal`. Tổng thuế in khác tổng các dòng, và có dòng hàng là thuế, thì hàm bỏ hết các dòng và dùng `taxTotal`. Vì vậy ca _tổng thuế in không khớp, hiệu tổng tiền khớp_ của SPEC không bao giờ có tác dụng. SPEC và PLAN cho hai con số khác nhau ở vùng tiền, và không VD nào phủ.

**Kết quả chạy** (tiền hàng 300.000):

| Hóa đơn | Nay | Theo PLAN | Theo SPEC, `D31-34` |
| --- | --- | --- | --- |
| VAT 30.000 ghi hai nơi, `taxTotal` đọc sai 33.000, `total` 330.000 | 33.000 | **33.000** | 30.000 |
| VAT và PST đều thật 30.000, `taxTotal` đọc sai 45.000, `total` 360.000 | 45.000 | **45.000** | 60.000 |

Riêng bước 3 thì nên giữ nhánh cũ. Ví dụ: AI sót dòng PST 21.000, GST 15.000 ghi hai nơi, `taxTotal` 36.000. Nay ra 36.000, đúng. Bỏ hẳn nhánh cũ thì ghép cặp ra 15.000, sai.

**Chữ thay**, thêm vào SPEC S7 sau bước 3:
> Khớp ở bước 1 hoặc 2 thì kết quả đó là cuối cùng: **không** thay bằng `taxTotal` nữa. `taxTotal` có giá trị mà khác kết quả ⟹ giữ lý do `TAX_MISMATCH`. Tới bước 3 thì giữ luật đang có: `taxTotal` có giá trị và khác tổng sau khi ghép ⟹ dùng `taxTotal`, kèm `TAX_MISMATCH`.

**Chữ thay** ở PLAN Task 6 bước 1, câu _Ba bước của SPEC…_:
> Ba bước của SPEC đặt trong `resolveTaxesSource`, trước khi cộng. Khớp ở bước 1 hoặc 2 thì bỏ qua nhánh `preferTotal`, vẫn tính `mismatch`; tới bước 3 thì `preferTotal` chạy như nay.

Danh sách đỏ của bước này thêm **i**. Thêm VD:
> | VD-S7i | Bảng thuế 30.000; dòng _VAT 10%_ 30.000; `taxTotal` 33.000; `subtotal` 300.000, `total` 330.000 | Điền sẵn | 30.000, có `TAX_MISMATCH`. _Nay_: 33.000 | unit |
> | VD-S7k | Bảng thuế _GST_ 15.000; dòng _GST 5%_ 15.000; `taxTotal` 36.000; không có `total` | Điền sẵn | 36.000, có `TAX_MISMATCH`, như nay | unit |

MUT-S7 thêm: _để `preferTotal` chạy sau bước 2_ ⟹ VD-S7i; _bỏ hẳn `preferTotal`_ ⟹ VD-S7k.

### R-2 · Required · S11: _trở lại `PLAN`_ và _kết quả như nay_ trái nhau, điền sai số ghế

**Chỗ:** SPEC S11, gạch _Xếp loại xong…_: _các dòng đó trở lại `PLAN`, kết quả như nay_.

**Vì sao sai:**
- Dòng dung lượng, phút dùng nay là `USAGE`. Kỳ của chúng cũng ngắn nên thành `PRORATION`. Luật đưa chúng về `PLAN` chứ không về `USAGE`.
- Luật chỉ chạy khi có từ hai dòng _chỉ vì kỳ ngắn_. Một dòng ghi chữ _prorated_ đứng trước một dòng gói kỳ ngắn thì không được cứu, và số ghế lấy của dòng đầu.

**Kết quả chạy `layoutOf`**, mọi dòng kỳ _15/12/2026 – 31/12/2026_:

| Hóa đơn | Nay | Theo SPEC 0.3 | Theo chữ thay |
| --- | --- | --- | --- |
| Figma 2 ghế 100.000 và _Storage 5 GB_; đích là thuê bao | 2 ghế, 100.000 | **trống**, `MIXED_LINES` | 2 ghế, 100.000 |
| _Prorated charge Canva_ 5 ghế 50.000, rồi Figma 2 ghế 100.000; đích là Request của Figma | 2 ghế, 100.000 | **5 ghế, 50.000** (của Canva) | 2 ghế, 100.000 |

**Chữ thay** cho cả gạch đó trong SPEC S11:
> - Xếp loại xong mà hóa đơn **không còn dòng gói nào**, có từ hai dòng `PRORATION`, và ít nhất một dòng trong đó thành `PRORATION` chỉ vì kỳ ngắn ⟹ các dòng chỉ vì kỳ ngắn được **xếp lại như khi không có `partialPeriod`** (có thể là `PLAN` hoặc `USAGE`), kết quả như nay. Không có luật này thì số ghế lấy theo dòng đầu tiên, có khi là gói khác.

Ở PLAN Task 6 bước 2, đổi _Luật trở lại `PLAN`_ thành _Luật xếp lại dòng kỳ ngắn_. Thêm VD:
> | VD-S11g | Cùng kỳ _15/12/2026 – 31/12/2026_: Figma Pro 2 ghế 100.000 và _Storage 5 GB_ 20.000; đích là thuê bao | Điền sẵn | `PLAN`, `USAGE`; số ghế 2, đơn giá 100.000, như nay | unit |
> | VD-S11h | Cùng kỳ: _Prorated charge Canva_ 5 ghế 50.000, rồi Figma Pro 2 ghế 100.000; đích là Request của Figma Pro | Điền sẵn | `PRORATION`, `PLAN`; số ghế 2, đơn giá 100.000, như nay | unit |

MUT-S11 thêm: _đưa mọi dòng kỳ ngắn về `PLAN`_ ⟹ VD-S11g; _chỉ xếp lại khi có từ hai dòng chỉ vì kỳ ngắn_ ⟹ VD-S11h.

### R-3 · Required · S15: dựng theo bộ `VD-G9` thì hai ca xanh từ đầu, MUT-S15 không bị bắt

**Chỗ:** PLAN Task 13 bước 1: _Thêm hai ca vào bộ `VD-G9` đang có … Đỏ: 503_.

**Vì sao sai:** PostgreSQL chọn nạn nhân là bên chạm mốc kiểm khóa chéo trước (mặc định 1 giây kể từ khi bắt đầu chờ). Bộ `VD-G9` cho lệnh **hoàn tất** chờ trước rồi thả lệnh **mở** ngay, nên bên bị hủy là lệnh hoàn tất. Lệnh đó đã được bọc sẵn (`revocation-completion.service.ts:63`), nên `decide` và `submit` không bao giờ nhận `40P01`.

**Bằng chứng**
- `PROGRESS-D6-G.md:107` ở `int/d6`: _Trước khi bọc retry, **lệnh hoàn tất** trả 503_.
- `revocation-open-retry.integration-spec.ts` chấp nhận cả hai bên bị hủy: `completions === 2 ? [2, 2] : [1, 3]`.
- Chạy thử hai kết nối, `lock_timeout` 3 giây như test:

| Giữ lệnh mở thêm sau khi lệnh hoàn tất bắt đầu chờ | Bên nhận `40P01` |
| --- | --- |
| 0 giây (3 lần) | hoàn tất, cả ba lần |
| 1,5 giây (3 lần) | **lệnh mở**, cả ba lần |

Để nguyên thì coder thấy test xanh khi chưa sửa mã, và gỡ bọc cũng không ai biết.

**Chữ thay** cho PLAN Task 13 bước 1:
> - [ ] **Bước 1.** Thêm hai ca vào bộ `VD-G9` đang có, tên mang mã `VD-S15a`, `b`. **Bên bị hủy phải là lệnh mở thu hồi:** lệnh hoàn tất bắt đầu chờ khóa (`waitForLockWaiters`) rồi giữ thêm 1,5 giây mới thả lệnh mở. Số này lớn hơn `deadlock_timeout` 1 giây và nhỏ hơn `DB_LOCK_TIMEOUT_MS` 3 giây; thả ngay thì bên bị hủy là lệnh hoàn tất, vốn đã được bọc. Khẳng định đúng một `40P01`, lệnh hoàn tất chạy **một** lần, lệnh mở chạy **hai** lần; không nhận kết quả ngược lại như `VD-G9`. Đỏ: 503.

**Chữ thay** ở cột _Thì_ của VD-S15a:
> Lệnh quyết thu hồi là bên bị hủy và chạy đúng hai lần; không có 503. Lần hai thấy một ghế đã thu hồi xong nên từ chối cả lô `SEAT_NOT_REVOCABLE`, ghế kia không có tác vụ nào, như khi chạy lần lượt.

VD-S15b, cột _Thì_:
> Lệnh trả ghế là bên bị hủy và chạy đúng hai lần; lần hai trả `ASSIGNMENT_NOT_RETURNABLE` (`NOT_OPEN`), không có bản ghi trả ghế nào.

### N-1 · Nit · S5: điều kiện _không phải tru so_ không có tác dụng

**Chỗ:** SPEC S5 gạch _Đường tự dò_; PLAN Task 1 bước 2.
**Bằng chứng:** `ownerPhrase` cắt ở chữ _so_ (liên từ tiếng Anh), nên _của Canva ở trụ sở._ cho `owner` là `canva o tru`. Chạy thử: _Em không có công cụ nào của Canva ở trụ sở._ nay `CONTRADICTS`, theo SPEC thì mất.
**Chữ thay** ở SPEC và PLAN:
> phần chủ sở hữu có từ loại trừ đứng sau một tên **và còn chữ đứng sau từ loại trừ đó** ⟹ không tính là phủ nhận.

Đã chạy lại: câu này giữ `CONTRADICTS`, VD-S5a, b, d đúng. Thêm câu này vào VD-S5d, mức tự dò.

### N-2 · Nit · S10: nhận nhầm người khác là chính mình

**Kết quả chạy**, AI trả `CONTRADICTS`: nay cả ba câu ra `SILENT` (đúng), theo SPEC ra `CONTRADICTS` (sai):
- _Đồng nghiệp của em vừa bị thu hồi ghế Canva_
- _Sếp em bị thu hồi ghế Canva_
- _Bạn em bị thu hồi Canva_

**Chữ thay**, thêm vào dòng _Của chính mình_:
> Ở mẫu thứ hai, _em, tôi, mình_ phải đứng đầu mệnh đề hoặc ngay sau _vì, do, nên, và, rồi, hôm qua, tuần trước, tháng trước_.

Đã chạy lại: cả ba câu ra `SILENT`, _Em đã bị thu hồi Canva_ vẫn `CONTRADICTS`. Thêm _Đồng nghiệp của em vừa bị thu hồi ghế Canva_ vào VD-S10e.

### N-3 · Nit · S10: ba kiểu câu tự nhiên khác

| Câu | Nay | Theo SPEC | Nên là |
| --- | --- | --- | --- |
| _Em không muốn ghế Canva của em bị thu hồi_, _Em sợ ghế Canva…_ (AI `CONTRADICTS`) | `SILENT` | `CONTRADICTS` | `SILENT` |
| _Ghế Figma của em đã bị thu hồi nên em đang dùng Canva_, đang giữ Canva (AI `CONSISTENT`) | `CONSISTENT` | `SILENT` | `CONSISTENT` |
| _Ghế Canva của em đã bị thu hồi, chưa được cấp lại_ (AI `CONTRADICTS`) | `SILENT` | `SILENT` | `CONTRADICTS` |

**Chữ thay** (tôi chưa chạy lại ba chữ này):
> - Dòng _Chưa mất_: sau _hoặc có nếu, if_ thêm _, hoặc có không muốn, sợ, lo đứng trước tên công cụ_.
> - Danh sách đứng trước _cấp lại_: thêm _chưa, không_.
> - Trước dòng _Còn lại_, thêm dòng: _Cụm thu hồi đi với tên một phần mềm khác, tên công cụ đang xét nằm ở vế sau_ ⟹ `SILENT`; như nay.

### N-4 · Nit · S7: câu _Chấp nhận_ hẹp hơn thực tế

Chạy thử: hai loại thuế thật 30.000, không in tổng thuế, giảm giá 10.000 (`total` 350.000) ⟹ nay 60.000, theo SPEC 30.000. Không cần giảm giá _đúng bằng một loại_.
**Chữ thay:**
> **Chấp nhận:** hai loại thuế thật bằng nhau, không in tổng thuế, và `total − subtotal` không khớp (có giảm giá, phụ phí, hoặc thiếu một trong hai số) ⟹ ra một nửa; ô vẫn cần kiểm.

### N-5 · Nit · S7: tổng thuế in trước có thể mất một cảnh báo

Hai thuế thật 30.000, `taxTotal` chỉ đọc dòng đầu là 30.000, `total` 360.000 ⟹ ra 30.000 như nay, nhưng mất lý do `TAX_MISMATCH` đang có.
**Chữ thay**, thêm cuối bước 1:
> Khớp ở bước này mà `total − subtotal` đọc được, lớn hơn 0 và khác kết quả ⟹ vẫn giữ lý do `TAX_MISMATCH`.

### N-6 · Nit · S6: VD-S6l thiếu một điều kiện nên đột biến có thể sống

VD ghi _như VD-S6i, nhưng **lần kiểm cuối** của mục 1 ghi năm trước_. Trong VD-S6i, bổ sung hồ sơ tính lại giá theo hôm nay, nên `budget_year` thành năm nay. Đột biến _so `r.budget_year` với năm đang xét_ khi đó vẫn xanh. Bảng kiểm lại chỉ cho thêm, không cho sửa (`20261023210100`), nên không `UPDATE` được năm của lần kiểm.
**Chữ thay** ở cột _Cho_:
> Như VD-S6i, nhưng cả lần kiểm và lần bổ sung hồ sơ của mục 1 đều làm trong năm trước, nên lần kiểm và `budget_year` của mục 1 cùng ghi năm trước

Thêm vào PLAN Task 5 bước 1:
> `VD-S6l` dựng bằng `pretendBusinessToday` trong riêng ca đó: bảng kiểm không cho sửa.

VD-S6k thì đỏ trước khi sửa: mã cũ tính `draw` 15 nên không chặn. Có thể đưa _k_ vào danh sách đỏ.

### N-7 · Nit · S15: còn một lệnh nữa qua cửa mở thu hồi chưa bọc

`ExpiryQueueService.startRevocation` (`expiry-queue.service.ts:97`), nút IT Admin mở thu hồi quyền hết hạn, gọi `revocations.open` trong `runner.run` không bọc, nên khóa chéo cũng ra 503. Job `ExpiryRevocationService` cũng không bọc, nhưng nó ghi lỗi rồi lượt giờ sau làm lại.
**Chữ thay**, nếu Owner đồng ý (câu 1 ở mục 4), thêm vào SPEC S15:
> Cùng cách cho `ExpiryQueueService.startRevocation`.

### N-8 · Nit · S15: tên lớp và bước 3 không khớp mã

- SPEC ghi `GhostSeatDecisionService.decide`; lớp thật là `DecisionService` (`decision.service.ts:56`). **Chữ thay:** `DecisionService.decide`.
- `docs/rules/database-business.md` không có danh sách lệnh đã bọc. **Chữ thay** cho PLAN Task 13 bước 3: `MUT-S15. Commit.`

### N-9 · Nit · S14: chưa nói tháng của từng khoản

SPEC viết _đã ghi nhận trong tháng đang chạy_; người dựng dữ liệu test dễ dùng tháng ghi trên hóa đơn.
**Chữ thay**, thêm vào gạch thứ hai của SPEC S14:
> Tháng của khoản: hóa đơn lô và chênh lệch hóa đơn kho theo **tháng Finance ký**, không theo tháng ghi trên hóa đơn; khóa thừa cấp cho Request theo tháng cấp; người rút khỏi nhóm theo tháng rút. Chỉ dùng khi xét _Chuyển_: báo cáo, bảng ngân sách và cảnh báo vượt quỹ vẫn chỉ tính tháng đã xong (`QĐ-155c`).

## 4. Câu cần Owner chọn

Thứ tự của S7 đã chốt, không hỏi lại. Còn hai câu, không câu nào chặn việc giao:

1. **S15, lệnh thứ ba (N-7).** Bọc luôn nút mở thu hồi quyền hết hạn?
   - **A (khuyến nghị):** có. Cùng một lỗi, sửa một chỗ.
   - **B:** không, giữ đúng hai lệnh của `D31-36`.
2. **S7, bước 3 khi có in tổng thuế nhưng không khớp gì (R-1).**
   - **A (khuyến nghị):** dùng số in trên hóa đơn, như nay. Ví dụ trên ra 36.000, đúng.
   - **B:** dùng tổng sau khi ghép cặp, đúng từng chữ `D31-34`. Ví dụ trên ra 15.000.

## 5. Điểm đã kiểm và thấy đúng

**Bảy Required của `egm/02`:** R-1 (điều kiện hai nguồn, xét `taxTotal`, VD-S7g, h), R-2 (VD-S11f, `classifyLines`), R-3 (VD-S6f 25 triệu), R-4 (năm, số tiền, `IS NOT TRUE`, VD-S6k, l), R-5 (phép liền kề, VD-S5g, h), R-6 (bảng S10, ba loại `REVOKED`, câu đầy đủ), R-7 (mức test VD-S1d, VD-S12e) đều đã vào cả hai tệp. Ngoài R-1 và R-2 ở trên, không thấy chỗ nào SPEC và PLAN trái nhau.

**S5, S10**
- Mọi VD ra đúng kết quả SPEC. Danh sách đỏ của PLAN đúng, gồm đúng hai câu _chưa_ và _nếu_ của S10b.
- 18 câu tự nghĩ thêm cho S5: chỉ câu _trụ sở_ (N-1) bị làm sai rõ ràng. _Của Canva ngoài văn phòng_ cũng thôi báo ở đường tự dò, nhưng câu đọc được hai cách.
- 28 câu cho S10: các câu bị làm sai rõ nằm ở N-2, N-3. _About to be revoked_ (AI `CONSISTENT`) cũng thành `SILENT`, chấp nhận được.

**S7**
- VD-S7a → h đúng, danh sách đỏ đúng (a, b, d, e, f).
- 19 ca thêm. Hai thứ tự cho kết quả **khác nhau ở ba ca**, tiền hàng đều 300.000:

| Ca | Tổng thuế in trước | Hiệu tổng tiền trước | Số đúng |
| --- | --- | --- | --- |
| Hai thuế thật 30.000, `taxTotal` chỉ đọc 30.000, `total` 360.000 | 30.000 (như nay) | 60.000 | 60.000 |
| VAT ghi hai nơi, phí vận chuyển đúng 30.000, `total` 360.000 | 30.000 | 60.000 | 30.000 |
| Hai thuế thật, `taxTotal` 60.000, giảm giá 30.000, `total` 330.000 | 60.000 (như nay) | 30.000 | 60.000 |

Trong các ca đã thử, thứ tự Owner chọn không làm con số nào tệ hơn hôm nay khi có in tổng thuế.

**S11**
- VD-S11a, b, c, e, f đúng. VD-S11d nằm ở bước đọc nên chưa chạy.
- 14 dạng ngày thêm: không thấy kỳ đủ tháng nào bị đánh dấu nhầm. _15/12/26_ và _từ … đến …_ không được nhận, đúng danh sách đóng.
- 14 hóa đơn thêm: ngoài R-2, một dòng kỳ ngắn không in đơn giá thì đơn giá trống, đúng phần SPEC chấp nhận.

**S6**
- Tính lại VD-S6a → l: a, b, c, i, k, l cho `draw` 30, chặn; d cho 5, chặn; e 18, f 15, g 15, qua; h trong số cơ sở, trường trống; j không xét trần.
- CHECK của database cho phép chặn vì trần mà `over_base_by_minor` trống; `reserve_draw_minor` luôn có giá trị và lớn hơn 0.
- Không thấy cách lách nào còn lại trong một phiếu. Mục bị trả về, bổ sung hồ sơ, bị gửi lại lúc duyệt vì vượt dự phòng, hoặc bị chặn lúc xác nhận dự phòng đều về một trong hai trạng thái của loại (c).
- Phần còn lại là hệ quả của `Q-10 = B`: giá tăng khi trình lại, hoặc phòng đổi Cost Center giữa chừng.

**S14**
- Năm khoản là đủ: đúng bằng phần `yearFigures` cộng ở cấp công ty.
- Không trùng ước tính ghế: ước tính chỉ xét phần mềm `K2`, tính theo giá dòng; chênh lệch hóa đơn là thực chi trừ số kỳ vọng; ba khoản kia thuộc lô khóa.
- Tháng ghi nhận là tháng ký (`purchase-invoice-confirmation.service.ts:163`, `purchase-invoice-plan.service.ts:161`), nên hóa đơn không rơi vào tháng tương lai và bị bỏ sót.
- Dấu âm đúng chiều: khóa thừa đã tính cho phòng, hoặc hóa đơn thấp hơn kỳ vọng, làm quỹ còn lại tăng.
- Đáp yêu cầu xin thêm ngân sách bằng quỹ kho đi qua cùng `judge.require`, cả lúc xin mã và lúc xác nhận. Màn hình và cảnh báo không cần đổi theo `QĐ-155c`.
- Đỏ ở a, b, c đúng. Bốn đột biến bị bắt đúng VD ghi. Bốn test tích hợp `VD-F12` không có hóa đơn nào trong tháng nên không đổi.

**S15**
- Chạy lại `pauseBeforeDecision` an toàn: bản ghi đã `PAUSED` thì không còn thuộc `PAUSABLE_STATES`, lần hai không ghi gì. Không cần GAP.
- `decide` và `submit` không gửi gì ra ngoài database trước khi commit; mã sinh ra ở lần đầu bị hoàn tác cùng giao dịch.
- `40P01` dựng được ở cả hai lệnh, với cách giữ khóa ở R-3.
- Đã bọc sẵn: bảng tối ưu, nghỉ việc, chuyển phòng, quyền theo vai, cấp quyền, hoàn tất thu hồi.

**S13:** `record` đã tính `effectiveTiming(standing)` khi tác vụ chưa xong, nên trả giá trị đó ra là đủ, không thêm khóa.

**PROMPT:** thứ tự task, điều kiện bắt đầu, số việc và khối luật cứng khớp PLAN 0.3.

**Kết luận:** dán chữ thay của R-1, R-2, R-3 thì giao được cả gói. Nên dán luôn N-1, N-2 trước khi giao Task 1, vì nhánh đó bắt đầu ngay.
