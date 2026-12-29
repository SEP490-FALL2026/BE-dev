# SPEC — Hóa đơn AI đạt 90 %: năm luật ở máy chủ

- **Bản:** 0.1 (29/12/2026). **Chưa EGM, chưa có PLAN, chưa giao code.** Mã đối chiếu: `origin/feat/ai-g4-fix` `f6c8ca475`.
- **Quyết định:** `D29-15` (cả Phân tích lẫn Hóa đơn phải tới 90 % trước khi deploy AI), `D21-5`, `D22-1` (sửa giá trị khi có bằng chứng cấu trúc, để `NEEDS_CHECK`), `D24-36` (không vá thêm danh sách từ). Cổng: [SPEC-G4](../ai-fix-2026-12-18/SPEC-G4.md) §1.1.
- **Phạm vi:** chỉ BE `src/modules/ai-assist/invoice-reading/`. **Không** đổi prompt, model, hợp đồng API; **không** cần gọi AI để làm và để chấm lại hai bộ đã lộ.

## 1. Số hiện tại

Điều phối chấm lại câu trả lời AI đã lưu ngày 24/12, không gọi AI. Ô = một trường của phần đầu hoặc của một dòng hàng.

| Bộ | Gói 4 | Thêm luật 1 → 4 (bản thử) | Ô `VERIFIED` mà sai |
| --- | --- | --- | --- |
| `holdout-2/`, ca thuận | 939/1057 (88,8 %) | 985/1057 (93,2 %) | 17 → 0 |
| — tầng `NEW` | 890/985 (90,4 %) | 926/985 (94,0 %) | |
| — tầng `REUSED` | 49/72 (68,1 %) | 59/72 (81,9 %) | |
| `tune-2/` | 880/949 (92,7 %) | 894/949 (94,2 %) | 17 → 3 |

Bản thử không làm hỏng ô mô tả hay ô kỳ nào đang đúng. Đây là hai bộ đã lộ, nên điểm trên bộ kín có thể thấp hơn.

**Đính chính số cũ.** 947/1103 (85,9 %) tính cả mẫu `H2-INV-48`, mà công cụ đo đã ghi nhầm: mẫu 44 cố ý báo lỗi mạng, hệ thống tự đọc lại đúng lúc đang đo mẫu 48, và công cụ lấy câu trả lời của mẫu 44. Mẫu 48 chưa từng được chấm. Bỏ mẫu này thì còn 939/1057.

## 2. Luật

Mọi ô bị sửa để `NEEDS_CHECK` và giữ chữ gốc của AI trong bản ghi lượt đọc, như Gói 4.

1. **Đơn vị tính dính vào mô tả.** _Sao lưu theo vùng **cụm**_ ⟹ _Sao lưu theo vùng_. Gói 4 chỉ bỏ đơn vị có trong danh sách nên trượt với từ lạ. Luật mới dựa vào cấu trúc: tiêu đề bảng có cột đơn vị đứng **ngay sau** cột mô tả, và trên cùng một dòng in, từ cuối của mô tả đứng ngay trước số lượng ⟹ bỏ đúng một từ cuối. Từ cuối có chữ số thì không bỏ.
2. **Số thứ tự dính vào mô tả.** _**01** Job scheduling_ ⟹ _Job scheduling_. Chỉ bỏ khi **mọi** dòng hàng đều bắt đầu bằng hai chữ số và chạy đúng 01, 02, 03…
3. **Tháng trong ngoặc ở cuối mô tả.** _Phí hỗ trợ kỹ thuật (Tháng 11/2026)_ ⟹ _Phí hỗ trợ kỹ thuật_. Chỉ bỏ khi tháng đó trùng với ô kỳ của chính dòng.
4. **Kỳ của một dòng bị chép cho mọi dòng.** Dòng chữ _Kỳ dịch vụ: Tháng 04/2026_ in đúng một lần, ngay dưới một dòng hàng ⟹ chỉ dòng đó có kỳ, các dòng khác để trống. In ở phần đầu hay cuối hóa đơn thì giữ như nay.
5. **Số âm trong ngoặc của hóa đơn điều chỉnh giảm.** Tài liệu in _(264.00)_, AI trả _264_ và ô thành trống. Số AI trả có mặt trong tài liệu **chỉ** ở dạng trong ngoặc ⟹ đọc là số âm. Luật chặn nộp hóa đơn không dương giữ nguyên. Luật này chưa thử; cần nó để tầng `REUSED` qua 90 % (62/72 nếu chỉ sửa ba ô tổng, 72/72 nếu sửa hết).

**Không làm:** AI bỏ sót dòng ở trang hai (`H2-INV-01`), số hóa đơn đứng trước nhãn của nó. Hai lỗi này nằm ở phần AI đọc; điểm vẫn qua ngưỡng khi chưa sửa.

## 3. Ví dụ

| Mã | Cho | Thì |
| --- | --- | --- |
| VD-1 | Tiêu đề _Mô tả ĐVT SL Đơn giá_; dòng _Sao lưu theo vùng cụm 3 1,850,000 5,550,000_ | Mô tả _Sao lưu theo vùng_, `NEEDS_CHECK` |
| VD-2 | Tiêu đề _Mô tả SL Đơn giá_, không có cột đơn vị; dòng _Bản quyền máy trạm 2 …_ | Mô tả giữ nguyên |
| VD-3 | Tiêu đề có cột đơn vị; dòng _Lưu trữ bổ sung 500 GB 2 …_, ô đơn vị trống | Ghi GAP nếu không phân biệt được: đây là ca luật 1 có thể cắt nhầm |
| VD-4 | Ba dòng _01 A_, _02 B_, _03 C_ | _A_, _B_, _C_ |
| VD-5 | Hai dòng _01 A_, _12 Months plan_ | Giữ nguyên cả hai |
| VD-6 | _Hỗ trợ ưu tiên (Tháng 11/2026)_, kỳ `2026-11` | _Hỗ trợ ưu tiên_ |
| VD-7 | _Gói Tết (Tháng 01/2027)_, kỳ `2026-12` | Giữ nguyên |
| VD-8 | Sáu dòng hàng, dòng chữ kỳ in một lần dưới dòng thứ nhất | Chỉ dòng một có kỳ |
| VD-9 | _Kỳ dịch vụ: Tháng 04/2026_ in ở phần đầu, trên bảng | Mọi dòng có kỳ, như nay |
| VD-10 | Hóa đơn điều chỉnh giảm, tài liệu in _(264.00)_, AI trả _264_ | `-264`, `NEEDS_CHECK` |
| VD-11 | Tài liệu in _264.00_ và _(264.00)_ | Không đổi dấu, như nay |

## 4. Cổng

- Hai bộ đã lộ, chấm lại bằng câu trả lời đã lưu: `holdout-2/` ≥ 93 %, cả hai tầng ≥ 90 %; `tune-2/` ≥ 94 %; ô `VERIFIED` sai: 0 ở `holdout-2/`, không quá 3 ở `tune-2/`, và điều phối xem từng ô còn lại; không ô nào đang đúng bị hỏng.
- Cổng cuối trên `holdout-3/`, cùng lượt với Phân tích, sau khi Owner cho gọi AI.

## 5. Phải sửa ở công cụ đo trước khi chấm lại

- Lượt đọc lại của mẫu bị tiêm lỗi (`AI_UNAVAILABLE`, `AI_TIMEOUT`) không được lẫn sang mẫu sau: gắn câu trả lời theo mã lượt đọc, không theo thứ tự gọi; hủy lượt đọc còn treo trước khi sang mẫu mới.
- Kiểm tự động: số hóa đơn trong nhãn phải có trong chữ AI nhận được; không có ⟹ lượt đỏ.

## 6. Chỗ chưa rõ, chờ PLAN và EGM

1. VD-3: tên hàng kết thúc bằng một từ không phải đơn vị, mà ô đơn vị để trống, thì phân biệt bằng gì. Hướng: chỉ áp luật 1 khi ít nhất hai dòng trong bảng cùng thỏa.
2. Ba ô `VERIFIED` còn sai ở `tune-2/`: `HO-INV-41` (kỳ), `HO-INV-46` (mô tả dính _Gói 10_ và lỗi chữ), và một ô ở `period` hoặc mô tả chưa truy ra.

Kịch bản thử: `.dev/docs/hoa-don-90-2026-12-29/thu-luat-4.ts` (ngoài Git).
