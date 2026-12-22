# Xác nhận Wave 7 — NO-GO

Đã kiểm tra diff `ec21388d..1e92e525`. **14/14 Required và 4/4 Minor trong bảng lỗi lượt trước đã được sửa tại các vị trí được báo.** Tuy nhiên, còn các mâu thuẫn nghiệp vụ cần xử lý trước khi push.

## 1. Xác nhận từng điểm cũ

Theo thứ tự bảng lỗi trong `14-wave7-cross-review-astra.md`.

| Điểm | Nội dung                                   | Kết quả |
| ---- | ------------------------------------------ | ------- |
| R01  | Trùng quyền cùng gói theo trạng thái       | ✅      |
| R02  | Bỏ ngoại lệ GH-1 khi điều chuyển           | ✅      |
| R03  | Bỏ GH-2/GH-3 trong Guardrails và Context   | ✅      |
| R04  | Bỏ GH-2/GH-3 trong UC14, UC16 và bảng luật | ✅      |
| R05  | Bỏ _Dùng lâu dài_ tại các vị trí được báo  | ✅      |
| R06  | Tách SoD-5 của hai nhánh UC21              | ✅      |
| R07  | UC21 sử dụng kho chung công ty             | ✅      |
| R08  | Điều kiện quét người đã thôi vai           | ✅      |
| R09  | Ngoại lệ chi phí quyền theo vai            | ✅      |
| R10  | Năm khoản kho trong bảng căn cứ            | ✅      |
| R11  | Chuyển ngân sách giữa phòng và quỹ         | ✅      |
| R12  | Workspace, dòng gói và lô K4               | ✅      |
| R13  | Loại K5 khỏi công thức chi phí             | ✅      |
| R14  | Logical ERD PNG, cạnh `rel_43`             | ✅      |
| M01  | Đánh dấu phần bị thay của QĐ-55a           | ✅      |
| M02  | Tách GAP D19-11 có revision                | ✅      |
| M03  | Gộp ghi chú D19-11 tại SBF-11              | ✅      |
| M04  | Cập nhật số khoản kho tại SBF-19           | ✅      |

Điểm gốc **1.2** cũng đã bổ sung điều kiện dòng K2 đang phục vụ và từ chối dòng đã ghi kỳ kế.

## 2. Kiểm tra bản sửa

### Số học

| Mục | Kết quả                                                                                             |
| --- | --------------------------------------------------------------------------------------------------- |
| 0.3 | ✅ 1.000.000; 7.333.333; 116.667; sai số đối chiếu 1 đồng đúng. Cam kết 6 triệu tính cho mỗi người. |
| 3C  | ✅ 11 × 500.000 = 5.500.000; giải phóng 1.145.161; thực chi tháng 3 là 354.839.                     |
| 4A  | ✅ 6 × 500.000 + 6 × 550.000 = 6.300.000.                                                           |
| 4B  | ✅ 5.500.000; 145.161 + 354.839 = 500.000; lũy kế giải phóng 800.000.                               |
| 4E  | ❌ Giá duyệt tháng 12/2027 chưa khớp 4A. Hai seat Figma tính 9 triệu đúng.                          |

### Lỗi còn lại

Quy ước `Kho.md` = `Requiments/giai-thich-kho-gia-han-chi-phi-ngan-sach.md`.

| Mức          | Tệp:dòng                                         | Lỗi, nguồn và cách sửa                                                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Required** | `Kho.md:550`                                     | 4E vừa bổ sung Request tiếp tục duyệt tháng 12/2027 nhưng vẫn giữ 6 triệu. Theo 4A dòng 517, giá đã tăng lên 550.000 từ tháng 7. Theo QĐ-111k, sửa thành **6.600.000** hoặc xác lập rõ kịch bản giá độc lập.                                                                     |
| **Required** | `Kho.md:369,411,519–526`                         | Dòng 369 khẳng định K2 không cần chốt lại, trong khi QĐ-116ah (`project-decisions.md:555`), BRD:644 và UC21:2786 yêu cầu chốt lại khi cấp thật. Số học 3C/4B đúng tại các mốc đã tính, nhưng cần thống nhất cách xử lý sau cấp trễ xuyên năm và bỏ dẫn chiếu QĐ-117h đã bị thay. |
| **Required** | `Kho.md:511,542–548,948`                         | 4D vẫn chuyển chi phí K1 năm trả trước bằng dòng bù trừ. QĐ-138b (`project-decisions.md:651`) đã thay QĐ-117c và QĐ-125c. Giữ phần đã trả tại phòng cũ, bỏ bù trừ và giải phóng tương ứng.                                                                                       |
| **Required** | `A.json:1373` · `use-case-specification.md:1362` | UC62 ghi hủy Request trả phí còn mở mà thiếu ngoại lệ Request nhóm. Theo QĐ-138c (`project-decisions.md:652`), chỉ hủy dòng người chuyển, giữ các dòng khác và phân biệt tác vụ `QUEUED` với tác vụ đang làm dở.                                                                 |
| **Required** | `B.json:1920` · `use-case-specification.md:3912` | UC56 quy mọi seat chưa thu hồi cho phòng hiện tại, thiếu ngoại lệ quyền theo vai. Theo QĐ-146e (`project-decisions.md:917`), giới hạn quy tắc này cho seat tính phí phòng, giữ ghế theo vai trong chi phí kho.                                                                   |

4E là mâu thuẫn phát sinh từ giả thiết mới bổ sung. Các điểm còn lại là mâu thuẫn tồn dư trong phạm vi rà soát.

**UC21, UC22, UC85** không phát hiện lỗi mới độc lập trong phần sửa. **UC56 và UC62** còn vấn đề như bảng trên.

## 3. Kết luận push

**Chưa nên push.** Sửa năm điểm Required trên rồi xác nhận lại.

Kiểm chứng thực chạy:

- `git diff --check` — PASS.
- `uc_check.py` — PASS, 124 kiểm tra, 0 lỗi.
- `uc_build.py --check` — PASS.
- Logical ERD PNG — đã kiểm vùng pixel thay đổi, đúng ký hiệu `0..*` phía `budget_adjustments`.

Chỉ đọc, không sửa tệp, commit hoặc push. Chưa chạy lại toàn bộ checker ngoài UC và chưa đối chiếu BE trực tiếp trong lượt này.
