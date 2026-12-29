# Soát xác nhận lượt hai — SPEC-INV-90 0.4, PLAN-INV-90 0.3, VD-INV-90.json (47 ca)

- **Người soát:** Opus thay Codex (`D25-24`), 29/12/2026. Chỉ đọc; đối chiếu `origin/dev` `80d0bea44`, `mau-cuoi-4.ts`, `sinh-vd-4.ts`.
- **Cách kiểm:** lần theo mã và đọc cả 47 ca. Không chạy test, không chạy bản thử, không chạy đột biến.

**Kết luận: ĐẠT CÓ ĐIỀU KIỆN. 0 Critical, 1 Required.** Sửa một ca dữ liệu test (P-1) là giao được T0, T1, T2, T4. T3 chờ Owner chọn mục 6. Không cần thêm lượt soát cho điểm này.

## 1. Required

| id  | Chỗ             | Vấn đề và bằng chứng                                                                                                                                                                                                                                                                                                                                 | Sửa nhỏ nhất                                                                                                                                                                                                                              |
| --- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P-1 | MUT-10b ⟹ VD-4f | **Đột biến không làm VD-4f đỏ.** Trong VD-4f, dòng ngay trên nhãn là _Support 1 100,000 100,000_, nên _Support_ chính là dòng giữ kỳ. Điều kiện d tìm dòng hàng **khác**, tức _Alpha_; chân trang _For support call us_ không chứa _Alpha_. Có hay không có vế thành tiền thì d đều sai, kết quả giống nhau. Phản ví dụ N-4 vì vậy chưa có test giữ. | Đổi thứ tự hai dòng hàng: _Support 1 100,000 100,000_, rồi _Alpha 2 100,000 200,000_, rồi nhãn, rồi _For support call us_. Khi đó bỏ vế thành tiền thì _Support_ mất kỳ ⟹ đỏ. Kỳ vọng của từng dòng đổi chỗ theo, cả hai dòng vẫn giữ kỳ. |

## 2. Các mã của báo cáo 02

| Mã  | Trạng thái                                                                           |
| --- | ------------------------------------------------------------------------------------ |
| N-1 | Đóng: thêm cộng dòng thuế và số lượng × đơn giá; VD-5h                               |
| N-2 | Đóng: hai bằng chứng cùng lúc và chặn viết hoa; VD-1i, 1j                            |
| N-3 | Đóng: mã ISO đòi mọi chỗ in; VD-5k                                                   |
| N-4 | Luật đã đóng; test chưa (P-1)                                                        |
| N-5 | Đóng: VD-4g                                                                          |
| N-6 | Đóng: VD-3b không còn lý do                                                          |
| N-7 | Đóng về hành vi: PLAN nêu thứ tự `signed`, rồi `doubted` / `repaired`, rồi `cleaned` |
| N-8 | Đóng: điều kiện c xét Gói 4, trước luật 2                                            |
| I-1 | Đóng: `invoice-repair.types.ts` không nhập ngược, không vòng                         |
| I-2 | Đóng: `readMoney` gồm nhánh VND và nhánh nhóm nghìn; VD-5g, 5i                       |
| V-1 | Đóng: VD-3f, MUT-7b                                                                  |
| S-1 | Phần số đã sửa thành **một** ô; phần chọn A / B chờ Owner                            |

## 3. Phần mới đối chiếu với mã

- **Luật 7: đúng.** `currencyCodes` là tập mã viết hoa (`repair/invoice-source-format.policy.ts`), `iso[1]` cũng viết hoa, nên `iso[1].toLowerCase()` ở `invoice-repair.policy.ts:254` không bao giờ khớp. Tác dụng phụ: mô tả đúng nhưng ô đơn vị trống, ngay sau là mã tiền, nay thành `NEEDS_CHECK`; giá trị không đổi.
- **`readMoney`: viết được.** Tiền tệ và dấu nhóm chỉ phụ thuộc `header.currency` và `sourceText`, `repairInvoice` không sửa hai thứ này, nên tính được từ `input` trước khi sửa.
- **`downgrade`, `RepairMarks`: khớp** với `mapInvoice` và `mapLines`.
- **Chữ AI trả cho bằng chứng "đơn vị quen" của luật 1:** `repairLineStructure` nhận dòng đã qua Gói 4, nhưng lấy lại được chữ gốc từ `marks.repaired`.

## 4. Đột biến mới hoặc đổi

Đỏ đúng VD đã ghi: MUT-1, 1b, 1c, 2, 3, 4, 7b, 8, 10c, 11b, 14b, 17, 18. **Không đỏ: MUT-10b** (P-1).

## 5. Kỳ vọng JSON

Không ca nào trái SPEC 0.4. Số ca khớp: 47.

## 6. Góp ý nhỏ

- Thêm ca _01 … cụm_, _02 … cụm_, _03 … gói_: giữ cả điều kiện c của luật 1 lẫn thứ tự `AMBIGUOUS` ở `downgrade`; nay chưa VD nào giữ hai điều này.
- Thêm ca đơn giá niêm yết in trong ngoặc, dòng không có số lượng: vế "số lượng × đơn giá" của luật 5 chưa có VD hay MUT.
- PLAN mới nói luật 1 xóa khóa khỏi `cleaned`. Cần thêm: luật 2, 3 **không** ghi `cleaned` khi mô tả đã do Gói 4 hoặc luật 1 sửa.
- "T0 mở chỗ trước" chỉ đúng với tệp. `mapInvoice` vẫn 60/60, nên T1 phải đưa `downgrade` ra hàm ngoài và T3 đưa phần dựng `readMoney` ra ngoài.
- Câu "áp rồi thì `signConflict` không bật" chưa đúng hẳn: tổng dương in thêm một lần trong ngoặc, _(8.250.000 đ)_, vẫn bật như nay.
- PLAN còn nói test Gói 4 gọi `repairInvoice`; thật ra các test đó đi qua `mapInvoice`.
- VD-7a nên thêm biến thể kỳ trống.

## Chưa kiểm được

- Điểm 990/1057, 894/949 và 493 test xanh: dựa vào điều phối.
- Kết quả đột biến: lần theo mã, chưa chạy.
