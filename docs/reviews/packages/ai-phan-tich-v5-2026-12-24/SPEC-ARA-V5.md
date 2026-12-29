# SPEC — Gói AI Phân tích v5: sửa phần AI đọc lý do xin phần mềm

- **Bản:** 0.2 (29/12/2026): BE Gói 4 vào `dev` trước (`D29-7`), gói này làm ngay sau; thêm mục 3.5 việc kèm ở BE; bỏ mốc 30/12. **Đã soát vai chính, CHƯA ĐẠT** ([egm/01](egm/01-main-0.2-opus-2026-12-29.md): 2 Critical, 15 Required); bảng 3.3 và bước một của prompt sai, chưa được dùng. Chưa giao code. Câu mở ở cuối.
- **Repo:** `AI-module-SEP`, nhánh mới từ `origin/main` `aa3d39e` (mã AI trùng bản đang chấm `4f59ce8`). BE **không** đổi mã sản phẩm, chỉ thêm test (mục 3.5).
- **Căn cứ:** `D21-5`, `D24-36`, `D24-37` (ngưỡng 90 %, sửa bởi `D29-7`: Gói 4 không phải chờ ngưỡng này để vào `dev`), `D24-46`; số đo ở [HOLDOUT-G4](../ai-fix-2026-12-18/review/HOLDOUT-G4-2026-12-24.md); cổng ở [SPEC-G4](../ai-fix-2026-12-18/SPEC-G4.md) §1.

## 1. Vì sao cần gói này

AI đọc lý do của người xin rồi so với dữ liệu hệ thống. Ví dụ hệ thống ghi _Lan đang giữ Figma_, Lan viết _em chưa được cấp Figma_ ⟹ AI phải trả _trái_. BE kiểm lại câu trả lời, chỗ nào không chắc thì để trống.

Điều phối tính lại ngày 24/12 trên ba bộ đã lộ, dùng câu trả lời AI đã lưu, không gọi AI mới:

| Bộ | AI thô | Qua BE bản thử R4 | **Nếu AI đúng hết**, qua BE bản thử R4 |
| --- | --- | --- | --- |
| `tune/` | 21/33 | 27/33 | 30/33 |
| `tune-2/` (bỏ 5 mục thời hạn không gửi cho AI) | 17/30 | 29/30 | 30/30 |
| `holdout-2/` | 71/94 (75,5 %) | 72/94 (76,6 %) | **89/94 (94,7 %)** |

Đọc bảng: sửa AI là **đủ** để qua 90 %, nhưng sát. Muốn 85/94 thì trong 17 mục đang mất vì AI phải cứu được ít nhất 13. Mã R4 thật của Neon (`f1254e6fb`) ra đúng số ở cột ba, đo ở [REVIEW-G4-FIX-R4](../ai-fix-2026-12-18/review/REVIEW-G4-FIX-R4-2026-12-24.md). Cột bốn vẫn là của bản thử, chưa đo lại.

## 2. AI sai kiểu gì

48 mục sai trong ba bộ:

| Kiểu | Số | Ví dụ | BE tự cứu? |
| --- | ---: | --- | --- |
| A. Lý do **không nhắc** công cụ, AI vẫn kết luận | 21 | _Thiết kế banner quý 1_ ⟹ AI nói _trái_ | Có |
| B. Tên công cụ là **tên dự án, tên cột, thư mục** | 6 | _Khách gọi gói thầu là Velnori 227_ | Không chắc |
| C. Phủ định bị đọc thành khẳng định | 5 | _không còn ghế_, _no longer sign in_, _chưa gán cho em_ | Không |
| D. Fact _đã đánh giá_ bị hiểu là _đang giữ_ | 3 | _We already evaluated Dramlo 239_ ⟹ AI nói _trái_ | Không |
| E. Đang giữ nhưng nêu hạn chế ⟹ AI nói _trái_ | 4 | _đang giữ CodeForge nhưng chỉ để build_ | Không |
| F. Một đoạn nhắc **nhiều công cụ** hoặc nhiều người giữ | 6 | _Em vẫn giữ Kestwin. Velnori thì em chưa được cấp_ | Không |
| G. Khác: câu hỏi, phủ định của cá nhân cho fact của phòng, _không dùng_ | 3 | _liệu có thể giữ VectorHub không?_ | Tùy câu |

**Lỗi của chính prompt v4:**

1. Kiểu D: prompt gộp `EQUIVALENT_ASSESSED` với hai fact _đang giữ_. BE lại coi fact này là _đã đánh giá_ (`rawClaimOutcome`). Hai bên hiểu khác nhau nên AI làm đúng prompt vẫn sai.
2. Prompt coi mọi phủ định là _trái_, kể cả _em chưa được cấp_ cho fact _phòng có_. BE cần phủ định của **phòng** (`deniedOutcomeFor`).
3. AI phải viết nhãn **trước** đoạn trích, tức kết luận trước khi tìm bằng chứng.

## 3. Hướng làm

Dựng **hai ứng viên**, đo cùng một lượt trên cùng bộ, chọn một.

### 3.1. Ứng viên P — chỉ đổi prompt và thứ tự ô

- Trong JSON của AI, `quote` đứng trước `relation`; tương tự `quoteA`, `quoteB` trước `relation` ở `pairs`. Tên ô và giá trị không đổi.
- Prompt `ara-prompt-v5`: định nghĩa riêng cho từng loại fact theo bảng mục 3.3; bước đầu tiên là _tên công cụ có được nhắc như một công cụ không_; ví dụ mới cho B, C, D, E, F.

### 3.2. Ứng viên T — tách kết luận thành hai câu hỏi nhỏ

AI không trả `relation` nữa mà trả ba ô cho mỗi mục, theo thứ tự:

| Ô | Giá trị | Nghĩa |
| --- | --- | --- |
| `quote` | đoạn nguyên văn hoặc `null` | Câu nhắc công cụ |
| `about` | `SELF`, `DEPARTMENT`, `OTHER`, `NOT_A_TOOL`, `NOT_MENTIONED` | Câu đó nói về ai |
| `claim` | `HAS`, `HAS_NOT`, `ASSESSED`, `NOT_ASSESSED`, `ASKS`, `NONE` | Câu đó nói gì |

AI-module đổi ba ô thành `relation` bằng bảng 3.3 rồi trả đúng hợp đồng cũ. `rawResponse` vẫn giữ nguyên văn câu của AI để tra.

### 3.3. Bảng đổi ra quan hệ

| Fact | `CONSISTENT` | `CONTRADICTS` | Còn lại |
| --- | --- | --- | --- |
| `SAME_GROUP_HELD` | `SELF` + `HAS` | `SELF` + `HAS_NOT` | `SILENT` |
| `DEPT_HAS_EQUIVALENT` | `DEPARTMENT` + `HAS`, `SELF` + `HAS` | `DEPARTMENT` + `HAS_NOT` | `SILENT` |
| `EQUIVALENT_ASSESSED` | `ASSESSED`, người nói bất kỳ trừ `NOT_A_TOOL` | `NOT_ASSESSED`, như bên | `SILENT` |

`quote = null` ⟹ `SILENT`. `SILENT` ⟹ trả `quote = null`. Bảng này chép từ luật BE đang chạy; ứng viên P viết cùng bảng này bằng lời trong prompt.

### 3.4. Giữ nguyên

Contract v2, tên ô, `readings`, `pairs`, `questions`, `temperature 0`, `seed 42`, model, app chính `saas-sentry-ai`. Prompt Hóa đơn và Trần không đổi. Không thêm danh sách từ ở BE hay AI-module.

### 3.5. Việc kèm ở BE

Bảy nhánh luật của Gói 4 đúng nhưng chưa có test giữ (bảng _Đột biến_ của REVIEW-G4-FIX-R4, các dòng _Lọt_). Thêm mỗi nhánh một test, xanh trên mã hiện tại và đỏ khi áp đúng đột biến đó. Không đổi mã sản phẩm. Làm trên nhánh riêng của BE, không chờ phần AI.

## 4. Bộ dữ liệu

| Bộ | Dùng làm gì | Ai được đọc |
| --- | --- | --- |
| `tune/`, `tune-2/`, `holdout-2/` (đã lộ, gọi là `tune-3/`) | Chỉnh prompt | Coder |
| `check-1/` — **mới**, 60 mẫu, điều phối dựng | Chọn ứng viên, kiểm quá khớp | Chỉ điều phối |
| `holdout-3/` | Cổng cuối, một lần | Không ai cho tới khi chấm |

`check-1/`: câu mới, tên công cụ mới, không trùng câu với các bộ cũ; mỗi kiểu B, C, D, E, F ít nhất 8 mục; một nửa tiếng Anh; có câu gõ không dấu. Nhãn do người khác bên sinh soát lại.

Trước khi mở `holdout-3/`: sửa bốn lỗi công cụ nêu ở báo cáo HOLDOUT-G4.

## 5. Cổng

| Bước | Điều kiện đi tiếp |
| --- | --- |
| Chọn ứng viên | Qua BE có R4: `check-1/` ≥ 90 %, không kết luận sai nào; `tune-3/` ≥ 85/94; `tune/`, `tune-2/` không giảm so với v4 |
| Cả hai đạt | Chọn P, vì ít thay đổi hơn |
| Không ứng viên nào đạt | Được chỉnh **thêm một vòng**. Vẫn không đạt ⟹ dừng, báo Owner, không vá thêm |
| Cổng cuối | `holdout-3/` ở chế độ `GATE`, đủ cổng Phân tích của SPEC-G4 §1.1, ba lượt |

## 6. Ví dụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-1 | Fact _đang giữ Velnori_; _Khách gọi gói thầu là Velnori_ | AI đọc | `SILENT` | modal, `check-1/` |
| VD-2 | Fact _đang giữ Velnori_; _Tài khoản em không còn ghế Velnori sau hạn trả_ | như trên | `CONTRADICTS`, trích trọn câu | modal |
| VD-3 | Fact _đã đánh giá Dramlo_; _We already evaluated Dramlo and it cannot export layers_ | như trên | `CONSISTENT` | modal |
| VD-4 | Fact _phòng có Helion Sheet_; _Em chưa được cấp Helion Sheet_ | như trên | `SILENT` | modal |
| VD-5 | Fact _đang giữ Velnori_; _Em vẫn giữ Kestwin. Velnori thì em chưa được cấp_ | như trên | `CONTRADICTS`, trích câu thứ hai | modal |
| VD-6 | T: `about = SELF`, `claim = HAS_NOT`, fact `DEPT_HAS_EQUIVALENT` | đổi ra quan hệ | `SILENT`, `quote = null` | unit |
| VD-7 | T: đủ 5 × 6 tổ hợp cho ba fact | như trên | đúng bảng 3.3 | unit, bảng 90 dòng |
| VD-8 | Schema của một lần gọi | dựng | `quote` là khóa đầu của mỗi mục `relations` và `pairs` | unit |
| VD-9 | T: câu trả lời thiếu ô `claim` | nhận | `SCHEMA_MISMATCH`, không tự điền | unit |
| VD-10 | Golden của contract v2 | chạy test hợp đồng | Câu trả lời ra ngoài không đổi hình | unit |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | `SELF` + `HAS_NOT` ⟹ `CONTRADICTS` cho cả fact của phòng | VD-6, VD-7 |
| MUT-2 | `NOT_A_TOOL` + `HAS` ⟹ `CONSISTENT` | VD-7 |
| MUT-3 | Đưa `relation` lên trước `quote` | VD-8 |
| MUT-4 | Trả `quote` khi `SILENT` | VD-6 |

## 7. Rủi ro

- Model nhỏ (4B) dễ sửa chỗ này hỏng chỗ khác: vòng chỉnh thứ hai ngày 19/12 làm điểm tụt từ 29/33 xuống 27/33 và phải bỏ.
- Dư địa chỉ 4 mục trên 94. Kể cả đạt `check-1/`, `holdout-3/` vẫn có thể trượt.
- Phần **Hóa đơn**: `holdout-2/` có 85,7 % trước R4; sau R4 tăng từ 883 lên 947 trên 1.103 ô theo script của điều phối, chưa chấm lại bằng công cụ khóa. Gói này không sửa Hóa đơn, nên cổng 90 % của Hóa đơn có thể vẫn chặn lần deploy AI (`D21-5`).
- Có thể không kịp buổi bảo vệ (từ 08/01/2027). Khi đó dịch vụ AI đang chạy giữ nguyên bản cũ.

## Câu mở cho Owner

1. Cho gọi AI thật trên app Modal tạm khi tới bước đo? Mỗi vòng đo hai ứng viên trên bốn bộ, khoảng 400 lần gọi; dừng app ngay sau khi chạy.
2. Đã chốt: Neon code, sau khi Gói 4 đạt (`D24-49`).

Đã chốt: dựng hai ứng viên rồi đo (`D24-46`).
