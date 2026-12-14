# Đề xuất quy định tài liệu từng stage của ngân sách (MF-4, rà soát, _Chuyển_) — D14-6b, D14-13

> 14/12/2026, điều phối. **Bản đề xuất cho Owner duyệt trước khi viết SPEC** — chưa phải quyết định. Đọc code `origin/dev` `9b8f6abfa`, nhánh `feat/d1b-bm10-fb07`
> (SPEC 1.4), BRD `FR-5.15` → `FR-5.18`, dịch vụ AI `Code/AI-module-SEP` (`ea2ad51`). Mã câu hỏi `TL-n` trả lời ở chat; Owner chốt ⟹ ghi `D14-*` và viết SPEC.

## 1. Hiện trạng tệp theo stage

| Stage (lịch B1 → B7, FR)                                | Ai                    | Tệp hôm nay                                                                                                        | Hệ thống đọc?                                                                         |
| ------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| S0 · B1 tạo/mở kỳ: Trần năm + Dự phòng kho (FR-5.16)    | Finance               | **Không có** (Trần do lãnh đạo giao ngoài hệ thống, Finance gõ số; đổi trong kỳ bắt lý do)                         | —                                                                                     |
| S1 · B3 đề xuất BM-10 (FR-5.15(1))                      | Trưởng phòng          | 1–10 tệp `PROPOSAL`, pdf/xlsx/docx/csv/png/jpg ≤ 20; **Đợt 1b**: 1 tệp `.xlsx` đúng mẫu BM-10 (`formAttachmentId`) | **Có (Đợt 1b)**: đọc dòng + Tổng, khớp số đề nghị — lệch chặn; tệp khác là minh chứng |
| S2 · B4 Finance chốt từng phòng: phiên bản (FR-5.15(2)) | Finance               | ≥ 1 tệp `VERSION` bất kỳ loại trên ("file giải thích"); gửi thiếu tệp ⟹ 422 `ATTACHMENT_REQUIRED`                  | **Không**                                                                             |
| S3 · B5 Người duyệt chi quyết (FR-5.15(3))              | Người duyệt chi       | Không (checklist 4.7)                                                                                              | —                                                                                     |
| S4 · B6 Finance ký ban hành                             | Finance               | Không (mã email)                                                                                                   | —                                                                                     |
| R · Rà soát quý 3/6/9 + giải trình (FR-5.17)            | Trưởng phòng, Finance | Không (giải trình là trường chữ; biên bản quý hệ thống tự lập, Finance ký mã email)                                | —                                                                                     |
| C · Đề nghị _Chuyển_ + Finance _Chuyển_ (FR-5.18)       | Trưởng phòng, Finance | Không (số tiền + lý do; Finance ký mã email)                                                                       | —                                                                                     |

Hạ tầng dùng lại được: `src/infrastructure/spreadsheet/` (`openWorkbook`, zip guard — Đợt 1b), mẫu đọc `proposal-form-reader.policy.ts` (nhãn cột, dòng Tổng, gom lỗi), mẫu
xuất mẫu tệp `ImportTemplateContributions` (`budget-proposal` BM-10). Dịch vụ AI: chỉ có `POST /v2/extractions/invoice` (PDF lớp chữ + OCR Tesseract `vie+eng`, trả trường kèm
trạng thái `VERIFIED`…); **eval hóa đơn gần nhất 03/12 FAIL** (17 mẫu: 11 trường sai, `taxLines` 66,7 % < 90 %) ⟹ đọc tài liệu mới bằng AI tới ≥ 90 % là rủi ro thật.

## 2. Đề xuất từng stage

Nguyên tắc chung (đề xuất): **Excel đúng mẫu = nguồn số, hệ thống đọc tất định và được chặn**; **PDF / ảnh = minh chứng, AI đọc chỉ để cảnh báo, giá trị gắn "cần kiểm", không bao
giờ chặn** (AI sai không được khóa nghiệp vụ). Giới hạn tệp chung giữ (`ALLOWED_EXTENSIONS`, ≤ 20 tệp, ký chữ ký tệp khi hoàn tất).

### S0 — Văn bản giao Trần năm (mới, tùy chọn)

- **Tệp:** 1 PDF/ảnh "Quyết định / thông báo giao Trần ngân sách phần mềm năm Y" của lãnh đạo, gắn vào kỳ (đích tệp mới `CYCLE`). Không mẫu (văn bản của lãnh đạo).
- **Trích (AI, pha 2):** năm, số tiền Trần, ngày ký. **Đối chiếu:** số tiền ≠ Trần năm Finance nhập, hoặc năm ≠ năm của kỳ ⟹ **cảnh báo** cạnh Trần (Finance, Người duyệt chi thấy).
- **Chặn:** không. Bắt buộc có tệp khi mở kỳ? ⟹ câu `TL-1`.

### S1 — BM-10 của trưởng phòng (Đợt 1b — giữ, thêm nhỏ)

- **Tệp nguồn số:** đúng 1 `.xlsx` sheet `BM-10`, cột `Phần mềm`, `Gói`, `Số seat`, `Đơn giá / seat / tháng (VND, chưa thuế)`, `Số tháng`, `Thành tiền (VND, chưa thuế)`, `Lý do cần`;
  dòng `Tổng cộng`. **Chặn** (Đợt 1b): tệp không đọc được / không đúng mẫu / thiếu cột / sai kiểu / tháng ngoài 1–12 / Thành tiền ≠ seat × giá × tháng / Tổng ≠ Σ dòng / Tổng ≠ số đề nghị.
- **Minh chứng** (báo giá, email hãng — PDF/ảnh): không đọc (đề xuất giữ). Pha 2 tùy chọn: AI đọc tổng tiền báo giá ⟹ cảnh báo nếu đơn giá BM-10 chênh > X % — câu `TL-4`.

### S2 — Tệp Finance chốt phiên bản phòng (trọng tâm D14-6b)

- **Tệp nguồn số (mới): mẫu `BM-12` "Bảng chốt ngân sách năm của phòng"** `.xlsx`, Finance tải mẫu từ hệ thống (điền sẵn dòng BM-10 của phòng + số chạy sang để Finance sửa):
  - Đầu bảng: `Năm`, `Phòng`, `Cost Center` (hệ thống điền sẵn, chỉ để đối chiếu).
  - Cột dòng: như BM-10 + `Nguồn` (`Chạy sang` | `Đề nghị` | `Finance thêm`) + `Số đề nghị (BM-10)` + `Số chốt` + `Lý do điều chỉnh` (bắt buộc khi Số chốt ≠ Số đề nghị).
  - Khối tổng: dòng `Số cơ sở` (= Σ `Số chốt`), dòng `Dự phòng`, dòng `Tổng ngân sách`.
- **Trích:** các dòng, Số cơ sở, Dự phòng, Tổng.
- **Đối chiếu khi gửi phiên bản cho Người duyệt chi** (giống thời điểm kiểm Trần + sàn FB-07):

  | Kiểm                                                                                | Mức                |
  | ----------------------------------------------------------------------------------- | ------------------ |
  | Không đọc được / không đúng mẫu / sai kiểu (như BM-10)                              | **Chặn**           |
  | `Năm` / `Cost Center` trong tệp ≠ phiên bản                                         | **Chặn**           |
  | Σ `Số chốt` ≠ ô `Số cơ sở`; `Số cơ sở` + `Dự phòng` ≠ `Tổng ngân sách`              | **Chặn**           |
  | Ô `Số cơ sở` ≠ `base` của phiên bản; ô `Dự phòng` ≠ `reserve`                       | **Chặn**           |
  | Dòng có `Số chốt` ≠ `Số đề nghị` mà trống `Lý do điều chỉnh`                        | **Chặn**           |
  | Σ dòng `Chạy sang` ≠ số chạy sang hệ thống tính (`carriedOverRowsOf`)               | Cảnh báo           |
  | Phần mềm có trong BM-10 mà không có trong BM-12 (bị cắt hẳn), hoặc ngược lại (thêm) | Cảnh báo (liệt kê) |

  Cảnh báo hiện cho Người duyệt chi ở màn quyết định (cạnh cờ `belowCarriedOver`). Phòng không nộp BM-10 (`BASELINE_NO_PROPOSAL`) ⟹ mẫu điền sẵn chỉ dòng `Chạy sang`.

- **Minh chứng** (tờ trình ký tay, biên bản họp — PDF/ảnh): không bắt buộc, không đọc ở pha 1.

### S3, S4 — không thêm tệp (đề xuất giữ)

Người duyệt chi quyết trên số + bảng so sánh S2; ký ban hành bằng mã email. Thêm tệp ở đây chỉ lặp lại S2.

### R — Rà soát quý (đề xuất: không thêm tệp)

Giải trình là 4 trường chữ có cấu trúc (nguyên nhân, một lần/kéo dài, hành động, nhu cầu tới cuối năm); biên bản quý hệ thống tự lập từ số liệu. Tùy chọn: 0–5 tệp minh chứng
của giải trình, không đọc — câu `TL-3`.

### C — _Chuyển_ ngân sách (đề xuất: không thêm tệp bắt buộc)

Đề nghị của trưởng phòng: số tiền + lý do (đã có). Finance _Chuyển_: lý do + mã email (đã có), sàn = dự kiến cuối năm (đã có). Tùy chọn: 0–5 tệp minh chứng cho đề nghị `ASK`,
không đọc — câu `TL-3`.

## 3. Phân pha và rủi ro hạn 30/12

| Pha | Nội dung                                                                                        | Công (ước)                                    | Rủi ro                                                                                 |
| --- | ----------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | S2 `BM-12` Excel: mẫu tải về điền sẵn, đọc + kiểm ở gửi phiên bản, cảnh báo cho Người duyệt chi | ≈ Đợt 1b nấc 1 (dùng lại hạ tầng spreadsheet) | Thấp–vừa; đụng `version/` cùng Đợt 1b nấc 2 (sàn FB-07) ⟹ làm **sau** 1b merge         |
| 2a  | S0 AI đọc văn bản giao Trần (1 số tiền + năm + ngày): endpoint mới, eval ≥ 90 % trên ≥ 15 mẫu   | Endpoint + eval + BE nối (cảnh báo)           | Vừa: trích 1 số dễ hơn hóa đơn, nhưng cần bộ mẫu thật/scan; hóa đơn hiện FAIL gate     |
| 2b  | PDF/ảnh minh chứng S1/S2 (báo giá, tờ trình): AI đọc bảng                                       | Lớn                                           | Cao: đọc bảng nhiều dòng từ scan ≥ 90 % trước 30/12 khó; đề xuất **sau 30/12** hoặc bỏ |

Thứ tự đề xuất: Đợt 2 (A, B) ⟹ Pha 1 (BM-12) ⟹ Pha 2a nếu còn thời gian; 2b để sau 30/12. Docs: thêm `BM-12` vào BRD §5.13, sửa `FR-5.15(2)` ("hệ thống **không** đọc nội dung file"
— `QĐ-93j`, `QĐ-111ab` đã đổi ở Đợt 1b cho BM-10, nay thêm BM-12).

## 4. Câu Owner cần chốt

- `TL-1` S0: có thêm tệp văn bản giao Trần không; bắt buộc khi mở kỳ hay tùy chọn.
- `TL-2` S2: dùng mẫu `BM-12` riêng (như trên) hay dùng lại mẫu BM-10 thêm cột `Số chốt` / để hệ thống tự sinh bảng chốt (Finance không tải tệp số).
- `TL-3` R và C: không thêm tệp, hay cho 0–5 tệp minh chứng không đọc.
- `TL-4` PDF/ảnh: phạm vi AI trước 30/12 — chỉ S0 (pha 2a), hay cả minh chứng (2b), hay để hết sau 30/12.
- `TL-5` Thứ tự: Pha 1 làm ngay sau Đợt 2, hay song song (ai code).

## 5. Owner chốt vòng 1 (14/12)

- `TL-2` ⟹ **mẫu `BM-12` riêng** (như §2 S2).
- `TL-1` ⟹ **thêm văn bản giao Trần, tùy chọn, đọc để cảnh báo** (không chặn).
- `TL-4` ⟹ **chỉ Excel và PDF có lớp chữ**; PDF ảnh / ảnh chụp **không làm** (Owner báo mentor). Không OCR. Hệ quả: S0 đọc PDF lớp chữ; PDF scan tải lên vẫn lưu làm minh chứng nhưng
  hệ thống báo "không đọc được nội dung" (không chặn).
- `TL-3` ⟹ Owner nhờ phân tích kỹ lại (§6).

## 6. Phân tích lại R (rà soát quý) và C (_Chuyển_) — có cần tài liệu không

**Câu hỏi đúng:** ở mỗi bước, có **con số nào do người gõ tay** mà hệ thống không tự kiểm được không? Có ⟹ cần tài liệu nguồn (như BM-10 cho số đề nghị, BM-12 cho số chốt).
Không ⟹ tài liệu chỉ là bản sao của dữ liệu hệ thống đã có, thêm vào chỉ tăng việc.

| Bước                                                      | Số / nội dung người nhập                                                                     | Hệ thống tự có                                                                           | Cần tài liệu nguồn?                                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| R1 · Biên bản quý (hệ thống lập)                          | Không                                                                                        | Ngân sách hiệu lực, thực chi (từ hóa đơn đã ký), cam kết, còn lại, dự kiến cuối năm, đèn | **Không** — số đều từ sổ; Finance ký mã email là chữ ký                                     |
| R2 · Giải trình của trưởng phòng (phòng Vàng/Đỏ/Dưới mức) | Nguyên nhân, một lần/kéo dài, hành động (chữ); **`knownNeedsToYearEnd` (số tiền + ghi chú)** | Không biết nhu cầu tương lai                                                             | Chữ: không. **Số nhu cầu tới cuối năm: là số gõ tay không căn cứ** — giống số đề nghị BM-10 |
| C1 · Đề nghị `GIVE` (cho đi phần dư)                      | Số tiền, lý do                                                                               | Còn lại, dự kiến cuối năm của phòng; sàn kiểm khi Finance thực hiện                      | **Không** — hệ thống chặn nếu cho quá sàn                                                   |
| C2 · Đề nghị `ASK` (xin nhận)                             | **Số tiền xin**, lý do                                                                       | Không biết phòng cần mua gì                                                              | **Số xin là số gõ tay không căn cứ** — cùng bản chất số đề nghị BM-10                       |
| C3 · Finance thực hiện _Chuyển_                           | Số tiền, phòng nguồn/nhận, lý do; ký mã email                                                | Sàn phòng nguồn, tổng không đổi                                                          | **Không** — căn cứ là C2 (hoặc đổi Cost Center); quyết định + chữ ký đã ghi                 |

**Kết luận:** R1, C1, C3 không cần tài liệu (đề xuất giữ). Hai chỗ có số gõ tay không căn cứ là **R2 `knownNeedsToYearEnd`** và **C2 số xin `ASK`**. Nếu muốn nhất quán với
BM-10 / BM-12 ("số tiền xin phải có bảng dòng"), cách rẻ nhất là **dùng lại đúng mẫu và bộ đọc BM-10** (Đợt 1b): đính 1 tệp `.xlsx` mẫu BM-10, hệ thống đọc dòng + Tổng, Tổng ≠ số
xin ⟹ chặn — không mẫu mới, không bộ đọc mới. Lưu ý: tiền thật sau đó vẫn qua Request (BM-01) và kiểm ngân sách khi duyệt chi, nên bảng dòng ở C2/R2 là để Finance quyết đúng,
không phải chốt chặn chi.

Phương án cho Owner (`TL-3b`): (a) không tài liệu ở R và C; (b) chỉ `ASK` kèm bảng BM-10 bắt buộc (khớp số xin); (c) (b) + giải trình kèm bảng BM-10 khi `knownNeedsToYearEnd` > 0.
Đề xuất **(b)**: `ASK` là lúc phòng xin thêm tiền thật trong năm — cùng loại quyết định với BM-10; giải trình là báo cáo, số nhu cầu chỉ để dự báo.

## 7. Câu còn mở

- `TL-3b` như §6.
- `TL-6` S0 đọc PDF lớp chữ bằng gì: (a) dịch vụ AI endpoint mới chỉ nhận PDF lớp chữ (trích năm, số tiền, ngày ký; eval ≥ 90 %); (b) BE tự đọc tất định — tìm dòng chứa
  "trần"/"ngân sách" + số tiền lớn nhất, lệch ⟹ cảnh báo (rẻ, dễ sai với văn bản tự do). Đề xuất (a) — dùng lại đường PDF_TEXT của endpoint hóa đơn, bỏ OCR.

## 8. Owner chốt vòng 2 (14/12) — sẵn sàng viết SPEC "tài liệu ngân sách"

`D14-34` BM-12 riêng · `D14-35` văn bản giao Trần tùy chọn, cảnh báo · `D14-36` chỉ Excel + PDF lớp chữ · `D14-37` `ASK` kèm bảng BM-10 (dùng lại bộ đọc Đợt 1b), R/GIVE/_Chuyển_
không tài liệu · `D14-38` văn bản giao Trần đọc bằng dịch vụ AI endpoint mới chỉ PDF lớp chữ. Thứ tự đề xuất (chờ Owner chốt khi viết SPEC): sau Đợt 2 — pha 1 BM-12 + `ASK`/BM-10
(BE), pha 2a văn bản giao Trần (AI + BE).
