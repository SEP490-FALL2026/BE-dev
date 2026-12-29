# Lượt xác nhận thứ ba, gói AI, HEAD `ee639f00f`

**Kết luận: còn 1 Required (R-1), ở luật 5, do luật mới gây ra.** Mã trên `dev` để trống ở các ca này. Cách sửa là một câu; tôi đã chạy thử và không ca VD nào, không điểm nào đổi. Mọi phần khác đạt. Bốn Required lượt trước đã hết.

---

## R-1 (Required, do luật mới) Số quy đổi nằm ở dòng riêng có nhãn vẫn biến cả hóa đơn dương thành âm `VERIFIED`

**Vị trí:** `SPEC-INV-90` 1.2 luật 5, mục _Dòng in phải sạch_. Điều kiện này xét từng dòng, nên không thấy số ngoại tệ in ở dòng khác.

**Bằng chứng** (bản thử `sinh-vd-7.ts`, AI trả số đồng, thuế 250.000 và tổng 2.750.000 cùng kiểu):

| Kiểu in | `dev` | Bản 1.2 |
| --- | --- | --- |
| `Cộng tiền hàng 100.00 USD` / `Quy đổi (2.500.000 đ)`, mọi dòng tiền đều vậy | trống, `signConflict` | trước thuế **−2500000**, tổng **−2750000**, đều `VERIFIED` |
| `Cộng tiền hàng (2.500.000 đ)` / `100.00 USD` (chữ PDF tách hai dòng, nhãn đi với số đồng) | trống | như trên |
| Khối USD ở trên, khối _Giá trị quy đổi_ có nhãn ở dưới | trống | như trên |
| AI gộp cột giá vào mô tả: `Figma 50.00 USD` | trống | như trên |

**Hậu quả có giới hạn:**
- Tiền trước thuế âm thì `invoice-prefill.policy.ts` không điền ô tiền, chỉ ghi lý do `CREDIT_NOTE`. Không có số tiền sai nào được nộp tự động.
- Nhưng màn hình hiện số âm mang mức tin cao nhất và báo sai đây là hóa đơn giảm. Trái cổng _`VERIFIED` sai = 0_.

**Vì sao còn sót:** chỉ khi **mọi** ô cùng đổi dấu thì phép khép kín mới vô dụng. Hóa đơn thường có một dòng giảm (VD-5i) thì phép tính vẫn phân biệt được.

**Thêm vào luật 5, sau mục _Dòng in phải sạch_:**

> _"**Đổi dấu tất cả thì trong văn bản không được còn số tiền dương nào.** Sau khi thử, nếu mọi ô tiền khác 0 đều thành âm mà ngoài ngoặc còn in một số tiền khác 0 ở bất kỳ dòng nào ⟹ không áp. Số tiền ở đây là số đứng cạnh ký hiệu hoặc mã tiền, hoặc số có phần lẻ hai chữ số hay có nhóm hàng nghìn; bỏ qua phần trăm và ngày."_

- Thêm **VD-5w** (kiểu một) và **VD-5x** (kiểu hai): ô trống, `signConflict`.
- Thêm **MUT-14g:** _bỏ điều kiện này ⟹ VD-5w, 5x_.
- Số ca thành 61. Sửa ở prompt, SPEC-INV-90, SPEC-D6-JKL, PLAN-D6-KL; PLAN-INV-90 mục T3 sửa thành _VD-5a → 5x_, _MUT-11 → 14g_.

**Đã chạy thử:**
- Bốn ca trên trở về ô trống.
- 59/59 ca VD giữ nguyên.
- `holdout-2` 990/1057, `VERIFIED` sai 0; `tune-2` 894/949, `VERIFIED` sai 2. Luật 5 vẫn áp đúng 39 lần như trước.
- Hóa đơn giảm thật vẫn ra âm đúng: `Docker Desktop`, hóa đơn EUR hai dòng, `VAT 10% on (60.00) (6.00)`, thuế 0.

**Giới hạn còn lại, chấp nhận được:** hóa đơn ghi **mọi** số bằng chữ rồi mới ghi số trong ngoặc (`Total one hundred ten dollars ($110.00)`), kể cả từng dòng hàng, vẫn ra âm. Máy không có dấu hiệu nào để phân biệt. Nên ghi một dòng vào SPEC.

---

## Điểm khác

### N-1 (Nên) Chữ ký hàm thiếu tham số
- **Vị trí:** `PLAN-INV-90` mục 2. `repairParenthesizedAmounts(parsed, readMoney, marks)` không có chỗ nhận dòng hàng gốc, trong khi câu dưới bảo `repairInvoice` _"chụp `lines` trước luật 2 để truyền vào đây"_.
- **Thay:** `repairParenthesizedAmounts(parsed, rawLines: InvoiceParsedV2['lines'], readMoney, marks): boolean`.
- SPEC ghi _"theo chữ AI trả"_, còn _"trước luật 2"_ là sau Gói 4. Bản thử lấy chữ AI trả, trước cả Gói 4. Sửa PLAN thành: _"chụp `lines` ngay đầu `repairInvoice`, trước các bước của Gói 4"_.

### N-2 (Nhỏ) Bộ chặn: ca còn xóa nhầm
- Năm câu cũ của tôi đều được giữ.
- Còn xóa khi câu trước kết thúc đúng bằng tên ô:
  - `Bản in chưa đạt kết quả.\nDistinct`
  - `Set the print result:\n- Consistent\n- Clear`
  - `Tổng hợp để đạt kết quả:\n1. Consistent\n2. Rõ ràng`
- Các câu này cùng hình với câu lệnh ở VD-15 nên không tách được. Câu tôi nghĩ ra khá gượng. Đề nghị ghi vào phần giới hạn, không sửa luật.

### N-3 (Nhỏ) Bảng MUT-14c thiếu một ca
- Chạy thật: đỏ ở VD-5m, 5n, 5o và cả **5v**. Thêm 5v cho khớp.

---

## Đã chạy, khớp tài liệu

- **VD-INV-90.json:** 59 ca, trùng hoàn toàn với đầu ra của bản thử và khớp bảng SPEC.
- **Đột biến luật 5:** `m_bo` ⟹ 5m, 5n, 5o, 5v; `m_nhan` ⟹ 5v; `m_huy` ⟹ 5u; `m_stt` ⟹ 5t; `m_thue` ⟹ 5s. Khớp MUT-14c → 14f, trừ N-3.
- **Lát K:** `ca-k6-7.ts` 19 dòng, sai 0. Các kiểu gạch tôi nêu lượt trước đều giữ âm.
- **Bộ chặn:** 24 câu chặn, 46 câu giữ, 11/11 đột biến đỏ, 12.952 chuỗi khác 0.
- **Ca lượt trước:** hoàn tiền số lượng 1, `Docker Desktop`, loại tiền ở tiêu đề cột, dấu `/`, dòng giảm giá trong hóa đơn hai loại tiền: không ca nào còn ra số sai dấu `VERIFIED`.
- **Prompt 3 và bản số:** INV 1.2, ARA 1.4, KL 0.8, 59 ca đều khớp nhau. Đường dẫn PROGRESS cho từng nhánh đã rõ. Tôi không còn thấy chỗ nào coder phải đoán, trừ N-1.

**Đổi có chủ đích so với `dev`, không phải lỗi:** số dương chỉ in một lần trong ngoặc kèm mã ISO, như `Total (110.00 USD)`, nay ra ô trống thay vì `VERIFIED` (VD-5f). Người nhập phải tự gõ thêm ô này.

## Readiness

| Gói | Kết quả | Còn phải sửa |
| --- | --- | --- |
| INV-90: T0, T1, T2 | **Đạt** | — |
| INV-90: T3 (luật 5) | **Chưa** | R-1; nên N-1 |
| Lát K, cả tám nợ | **Đạt** | — |
| Chặn chèn lệnh (0e), sáu test (0d) | **Đạt** | — |
| Ứng viên P, T; công cụ chấm (0c) | **Đạt** | — |
| Prompt 3 | **Đạt** | cập nhật số ca và bản số sau R-1 |

Sau khi chép câu của R-1 và chữ ký N-1, tôi không thấy lý do để soát thêm một lượt nữa. Điều phối chỉ cần chạy lại `sinh-vd` và `do-cuoi` với hai ca mới.

**Chưa kiểm:** các MUT của luật 1 → 4, 6, 7; đột biến G-1 → G-6; `pytest` AI-module; `arch:check`; integration. Các hóa đơn ở R-1 do tôi dựng, không lấy từ hóa đơn thật. Hai bộ đã lộ không có ca nào như vậy.
