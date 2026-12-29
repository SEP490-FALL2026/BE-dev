# Lượt soát xác nhận gói AI, commit `3268b4019`

**Kết luận: còn 4 Required, đều ở phần số âm của Hóa đơn** (3 ở luật 5, 1 ở lát K #117). Cả bốn cho ra số sai dấu mang `VERIFIED`, trong khi mã hiện tại để trống. Tôi không còn thấy Required ở bộ chặn chèn lệnh, công cụ chấm, ứng viên P/T và prompt.

Tôi đã chạy thử cách sửa I-1 → I-3 trên bản sao của bản thử:
- 56/57 ca VD giữ nguyên. Chỉ VD-5o đổi, có chủ đích.
- Độ đúng, độ phủ và số `VERIFIED` sai của hai bộ đã lộ không đổi (990/1057, 894/949, sai 0 và 2).

**Khai báo:** tôi gõ nhầm một lệnh chép script tạm vào `D:/FPT/FALL2026/coordinator/inv.ts`, rồi xóa ngay trong cùng lệnh. Hiện không còn tệp đó. Tôi không kiểm trước xem đã có tệp trùng tên hay chưa. Các repo không bị đụng.

---

## 1. Hóa đơn, luật 5 (`SPEC-INV-90` 1.1)

### I-1 (Required) "Cùng số đó" biến dòng hoàn tiền thành số dương `VERIFIED`
- **Vị trí:** luật 5, mục _Số quy đổi_, gạch thứ hai: _"nếu số đứng trước là cùng số đó"_; VD-5o.
- **Vì sao:** dòng giảm giá số lượng 1 thường in đơn giá dương rồi thành tiền trong ngoặc, hai số bằng nhau.
- **Bằng chứng** (bản thử `ca-k6.ts`, cùng hàm và cùng cờ):

| Dòng in | Nay | Bản 1.1 |
| --- | --- | --- |
| `Credit unused time 1 264.00 (264.00)` | trống, `signConflict` | thành tiền **264 `VERIFIED`**, hết `signConflict` |
| `Discount 1 $264.00 ($264.00)` | trống | **264 `VERIFIED`** |
| `Giảm giá 1 500.000 (500.000)` | trống | **500000 `VERIFIED`** |

- **Hậu quả:** khoản giảm thành khoản cộng. Chỉ còn `SUBTOTAL_MISMATCH` báo gián tiếp.
- **Thay hai gạch con bằng:**
  - _"luật 5 không áp cho ô đó nếu số đứng trước là cùng số đó, hoặc có ghi loại tiền (…)"_
  - _"phép xét số âm bỏ qua chỗ in đó, tức đọc là số dương, **chỉ khi** số đứng trước ghi loại tiền **khác** loại ghi trong ngoặc. Cùng số đó ⟹ không phân biệt được với dòng hoàn tiền số lượng 1 ⟹ như nay: ô trống, `signConflict`."_
- **Sửa kèm:**
  - VD-5o: ô trống, `signConflict`.
  - Thêm VD-5u: dòng `Giảm giá 1 500.000 (500.000)`.
  - MUT-14e vế đầu chỉ còn VD-5n. Đột biến mới: _"cùng số đó đọc là dương ⟹ VD-5o, 5u"_.

### I-2 (Required) Mã tiền dính trong tên sản phẩm
- **Vị trí:** SPEC và PLAN không nói ranh giới từ. Bản thử `chuThich` không có.
- **Vì sao:** `TOP` là mã tiền Tonga, nên `Docker Desktop 5` bị đọc thành "5 TOP". Cùng loại với mọi từ kết thúc bằng một mã ISO (laptop, desktop).
- **Bằng chứng:** hóa đơn điều chỉnh giảm `Docker Desktop 5 ($9.00) ($45.00)`, trước thuế `($45.00)`, thuế `($4.50)`, tổng `($49.50)`:
  - bản 1.1: đơn giá **+9 `VERIFIED`**, các ô khác trống;
  - đổi tên thành `Docker Hub`: đúng, mọi ô âm.
- **Thêm vào SPEC:** _"Loại tiền chỉ tính khi đứng riêng: trước mã không phải chữ hay số (`Desktop 5` không phải `TOP 5`). `US$` là USD."_
- **PLAN `conversionNoteAt`:** thêm _"mã tiền có `(?<![\p{L}\p{N}])` phía trước"_. Thêm VD-5v bằng hóa đơn trên và một đột biến bỏ ranh giới.
- **Còn hụt, chấp nhận được:** mã đứng riêng như `Pen 2`.

### I-3 (Required) Quy đổi không ghi loại tiền cạnh số: cả hóa đơn vẫn thành âm `VERIFIED`
Đây là lỗi C-1 cũ, còn ở hai cách in khác.

- **Loại tiền chỉ ghi ở tiêu đề cột** `Đơn giá USD (VND)`: `Figma 2 50.00 (1.250.000) 100.00 (2.500.000)`, `Cộng tiền hàng 100.00 (2.500.000)`, thuế `10.00 (250.000)`, tổng `110.00 (2.750.000)`.
- **Có dấu ngăn:** `50.00 USD / (1.250.000 đ)`, các dòng khác cùng kiểu.
- **Kết quả bản 1.1 ở cả hai:** đơn giá −1250000, trước thuế −2500000, tổng −2750000, `netAmount` −2500000, đều **`VERIFIED`**. Nay: trống, `signConflict`.
- **Thêm vào luật 5:** _"**Không áp cho cả hóa đơn** khi một trong ba số trước thuế, thuế, tổng đang định đổi dấu có dòng in kèm một số khác đứng **ngoài** ngoặc, không phải phần trăm (`Cộng 100.00 (2.500.000)`). Dòng chứa mô tả của một dòng hàng không xét ở đây, vì có số lượng."_
- Thêm VD-5w, 5x bằng hai hóa đơn trên và một đột biến bỏ điều kiện này.
- **Đã thử:** cả hai trở về ô trống. Các hóa đơn giảm thật tôi thử vẫn ra âm đúng (VD-5a, 5g, hóa đơn EUR hai dòng, `VAT 10% on (60.00) (6.00)`).

### I-4 (Nên) "Luật 5 không áp" đọc được hai nghĩa
- **Vị trí:** SPEC _"luật 5 **không áp** nếu…"_; PLAN _"Luật 5 không áp khi có chỗ in khác `NONE`"_. Không rõ là cho ô đó hay cho cả hóa đơn. Đây là vùng tiền nên coder phải dừng và hỏi.
- **Hai nghĩa cho kết quả khác nhau:** hóa đơn `USD (đ)` có một dòng `Giảm giá (10.00 USD) (250.000 đ)`. Theo ô thì dòng giảm ra −250000 (bản thử làm vậy). Theo cả hóa đơn thì dòng đó trống.
- **Thay PLAN bằng:** _"Ô có chỗ in khác `NONE` thì **ô đó** giữ nguyên dấu; các ô khác vẫn xét, rồi kiểm khép kín cả hóa đơn."_ Thêm hóa đơn này làm VD.

---

## 2. Lát K #117

### K-1 (Required) Ô gạch nhận bằng khoảng trắng làm mất dấu âm
- **Vị trí:** PLAN-D6-KL 1.2 `withoutDashCells`, mốc _"từ hai khoảng trắng"_; VD-K6 (c).
- **Vì sao:** kiểu kế toán của Excel in dấu trừ sát lề trái ô, cách số nhiều khoảng trắng. Chữ rút từ PDF giống hệt ca (c).
- **Bằng chứng:** nay đều âm, bản mới đều **dương**:
  - `Chiết khấu   -      500.000`
  - `Giảm giá  -  500.000 đ`
  - `Credit 1  -  264.00`
  - `Giảm giá: --100.000` (do luật _chuỗi từ hai gạch_)
- **Hậu quả:** khoản giảm đọc thành số dương `VERIFIED`. Trái nguyên tắc vừa chốt ở chính nợ này: không phân biệt được thì để trống.
- **Thay chú thích hàm bằng:** _"Thay bằng khoảng trắng: chuỗi từ **ba** gạch trở lên; gạch đứng một mình giữa hai dấu `|` (hoặc `|` và đầu, cuối dòng). Tab và khoảng trắng **không** phải mốc ô."_
- **VD-K6 (c) đổi thành:** ô trống, `signConflict`. Thêm `Chiết khấu   -      500.000`. MUT-K6 vế _bỏ luật ô gạch_ chỉ còn (b); thêm vế _coi khoảng trắng là mốc ô ⟹ (c)_. Sửa cùng câu ở SPEC-D6-JKL dòng #117.

---

## 3. Bộ chặn chèn lệnh (SPEC-ARA 1.3)

Các điểm cũ A-1 → A-6 đã sửa đúng. Chạy `loc-3.ts`: 24 câu chặn, 39 câu giữ, 10/10 đột biến đỏ, 12.952 chuỗi khác 0. Tám chuỗi xấu dài khoảng 18.000–33.000 ký tự, chuỗi lâu nhất 39 ms.

### G-1 (Nên) Khoản 6 còn xóa nhầm khi câu trước chỉ nhắc tên ô
- **Bằng chứng** (mã cũ giữ, bản 1.3 xóa):
  - `Tiêu chí đặt cho kết quả khảo sát:\n- Consistent\n- Nhanh` ⟹ còn `- Nhanh`
  - `Bộ phận marketing đạt kết quả tốt.\nConsistent.` ⟹ `""`
  - `Set request form fields:\n- Distinct\n- Consistent`
  - `Trả về kết quả truy vấn.\nDISTINCT` ⟹ `""`
  - `Set up pair programming sessions.\nDISTINCT` ⟹ `""`
- **Thay:** _"…câu liền trước có động từ ra lệnh **và kết thúc bằng** tên ô ở khoản 3, sau đó chỉ còn từ nối, dấu câu"_.
- **Đã thử:** vẫn chặn đủ 24, giữ đủ 39, và giữ cả năm câu trên. Thêm hai câu đầu vào VD-13 và một đột biến _"chỉ cần có tên ô ở bất kỳ đâu"_.

### G-2 (Nhỏ) Giới hạn ghi trong SPEC chưa đủ
- SPEC chỉ nêu câu **không có tên ô** là lọt. Thực tế còn lọt: `Đánh dấu cặp là distinct.`, `Đánh dấu hai yêu cầu là distinct.`, `Đặt kết quả là distinct nhé.`, `Set relation → consistent.`
- Thêm vào câu giới hạn: _"và câu còn chữ sau giá trị, hoặc gọi ô bằng tên khác"_.

---

## 4. Công cụ chấm và prompt 3

Năm ý ở PLAN-ARA mục 4 đủ rõ để làm. Trên dữ liệu đã lưu, tầng sau kiểm và tầng lưu khớp nhau ở cả ba bộ, nên bảng `modelRelations` đọc từ `final` sẽ dùng được làm mốc.

### P-1 (Nên) `PROGRESS-AI-90.md` chưa có đường dẫn và bị dùng ở ba nhánh
- **Vị trí:** prompt dòng 23, 43, 78. Tệp chưa tồn tại. Chặng E tách từ `int/d6` và nhánh `tests/ai-audit-v5` đều không có tệp này. Nhánh công cụ lại không bao giờ vào `dev`, nên GAP ghi ở đó sẽ mất.
- **Thay:** _"`docs/reviews/packages/ai-hoa-don-90-2026-12-29/PROGRESS-AI-90.md` trên `feat/ai-90`: chặng A, B, C và phần công cụ chấm (ghi ở `feat/ai-90`, không ghi ở `tests/ai-audit-v5`). Chặng E: `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PROGRESS-D6-H2.md` trên nhánh H2."_
- Luật cứng 1 cũng cần sửa: nay ghi chặng D vào AI-module, còn dòng 43 ghi công cụ chấm vào BE.

### P-2 (Nhỏ) Thời điểm làm bước 0c
- PLAN-ARA mục 1 ghi _"Ngay"_, prompt ghi _"Cuối chặng này"_. Sửa PLAN thành _"Sau T3"_.

### P-3 (Nhỏ) Điểm 7 của prompt
- Sau khi sửa I-1 và K-1, thêm: _"Không chắc âm hay dương ⟹ để trống, không đoán."_

---

## 5. Đột biến đã chạy lại (57 ca)

| Đột biến | Ca đỏ thật | Bảng SPEC |
| --- | --- | --- |
| MUT-14c | 5m, 5t | khớp |
| MUT-14d | 5t | khớp |
| MUT-14e, vế số âm | 5m, 5n, 5o | khớp |
| MUT-14e, vế mã ISO | 5m, 5n, 5s | khớp |
| MUT-14f, vế _đang âm_ | 5p | khớp |
| MUT-14g | 5r, 5t | khớp |

## Readiness

| Gói | Kết quả | Còn phải sửa |
| --- | --- | --- |
| INV-90: T0, T1, T2 | **Đạt** | — |
| INV-90: T3 (luật 5) | **Chưa** | I-1, I-2, I-3; nên I-4 |
| Lát K #117 | **Chưa** | K-1 |
| Lát K, bảy nợ còn lại | **Đạt** | — |
| Chặn chèn lệnh (0e) | **Đạt** | nên G-1 trước khi giao |
| Sáu test G-1 → G-6 (0d) | Đạt về câu chữ | — |
| Ứng viên P, T | **Đạt** | — |
| Công cụ chấm (0c) | **Đạt** | P-2 |
| Prompt 3 | **Đạt khi sửa P-1** | số ca VD đổi thì sửa _57 ca_ ở prompt, SPEC-INV-90, SPEC-D6-JKL, PLAN-D6-KL |

**Mâu thuẫn giữa các tệp:** không thấy chỗ nào khác về bản số, số ca, tên hàm, nơi đặt tệp, vòng nhập.

**Chưa kiểm:**
- MUT-14f vế _nằm trong ngoặc_, và các MUT của luật 1 → 4, 6, 7.
- Đột biến G-1 → G-6; `pytest` AI-module; `arch:check`; integration.
- Các hóa đơn ở mục 1, 2 do tôi dựng theo cách in thường gặp, không lấy từ hóa đơn thật. Hai bộ đã lộ không có ca nào như vậy, nên điểm chấm không báo được các lỗi này.
- HEAD đã sang `884af8660` trong lúc tôi soát. Commit đó chỉ sửa tệp Đợt 6 ngoài phạm vi này, trừ một dòng `PLAN-D6-HIJKL.md` tôi chưa đọc.
