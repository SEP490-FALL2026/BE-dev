# Đối chiếu 4 nguồn góp ý buổi review 07/12/2026 (REVIEW 3)

> Điều phối, 12/12/2026. Mục đích: một danh sách việc **không lẫn lộn** khi sửa. Nguồn ở `Docs/Requiments/REVIEW 3/`.

## 1. Bốn nguồn và độ tin cậy

| Nguồn | Ai làm | Nội dung | Độ tin cậy |
| --- | --- | --- | --- |
| **PDF biên bản** `09_12_2026___93e47e06….pdf` | Thư ký hội đồng (Cô Thân Thị Ngọc Vân) gõ tại buổi; Chủ tịch Thầy Đặng Ngọc Minh Đức, Ủy viên Thầy Lê Vũ Trường | F1–F5, tài liệu, sơ đồ, Report 5, kết luận "Sửa lại để bảo vệ lần 2" | **Chính thức** — hội đồng đối chiếu bản này ở lần 2 |
| **NoteGhiAm.md** | Neon nghe ghi âm, đối chiếu ảnh biên bản | Chi tiết từng câu hỏi theo Thầy 1 / Thầy 2 / Cô, thêm các ý chỉ có trong ghi âm | Cao (bổ sung chi tiết cho PDF) |
| **xlsx Action Tracker** (bản 22:32 12/12) | Neon | 30 việc `FB-01 … FB-30`, có DoD, liên kết tab "Chi tiết theo GV" | Cao — khớp NoteGhiAm; dùng làm **mã việc** |
| **danh-sach-chinh-sua-he-thong.md** (07/12) | Bạn của Owner | 15 ý tóm tắt | **Thấp** — thiếu nhiều ý, có ý sai (mục 4) |

Lưu ý: các thầy cô trong NoteGhiAm/xlsx ghi nhãn "Thầy 1 / Thầy 2 / Cô" theo giọng; PDF cho tên thật của hội đồng (Chủ tịch, Thư ký, Ủy viên).
Cô Nguyễn Thị Cẩm Hương là mentor, không nằm trong hội đồng này. Tab "Cấu hình" của xlsx đổi được nhãn sang tên thật — **Owner xác nhận 12/12 (D12-34):** Thầy 1 = Chủ tịch
Thầy Đặng Ngọc Minh Đức; Thầy 2 = Ủy viên Thầy Lê Vũ Trường; Cô = Thư ký Cô Thân Thị Ngọc Vân.

## 2. Ý có trong PDF chính thức (bắt buộc sửa)

| Ý trong PDF | Mã xlsx | Ghi chú đối chiếu |
| --- | --- | --- |
| Nộp tài liệu EduNext không đúng hướng dẫn, nộp lại | FB-01 | NoteGhiAm thêm: thư mục **Progress Report**, trước ít nhất 1 ngày |
| F1 duyệt chi dựa vào field gì; cần **màn hiển thị chi tiêu, dự toán** để duyệt; Excel chưa số hóa, số trên màn và trong file không liên quan vẫn qua | FB-04, FB-05 | |
| F1 "hạn nộp đề xuất" ⟹ "bắt đầu nộp đề xuất"; quá hạn mà phòng chưa xong thì sao (nhóm: "để người có trách nhiệm tự duyệt luôn") | FB-08, FB-10 | Câu trả lời trong biên bản **khác** câu nhóm nói trong ghi âm (Finance lập theo số liệu nền) — phải chốt một luật và trả lời thống nhất |
| F1 phiên bản ngân sách: **phòng nhận ngân sách sẽ xác nhận ngân sách nhận** | — | Code không có bước này, BRD không có luật ⟹ nhóm nói sai lúc demo; **không thêm bước, sửa lời trình bày** (D12-33) |
| F1 cam kết chuyển năm "55.036.00": chỗ nào cho thấy chuyển số tiền này? không có chức năng; số trên màn ngân sách 2026 không khớp màn sửa kỳ | FB-06, FB-07 | NoteGhiAm thêm: 62 triệu, chờ duyệt chi >3 triệu, "chưa chốt khoản chờ duyệt mà đã ban hành năm mới là sai nghiệp vụ" |
| F2 "không tính được tổng" do "thời gian lâu dài" ⟹ theo năm tài chính/gói | FB-11 | |
| F2 Kho dùng chung "đang thu hồi": lý do (1/3) ở đâu, khi nào thu hồi (Phạm Thu Dung) | FB-12 | |
| F2 "Chọn đủ 2 ngày, tối đa 366 ngày" nghĩa là gì | FB-14 | |
| F3 ngày làm việc cuối ≥ hôm nay; **người kế nhiệm** hiện cả công ty ⟹ giới hạn | FB-16 | |
| F3 có 3 phần mềm, thu hồi 2 ⟹ **chỗ nào báo thu hồi thiếu?** nhóm: chưa làm | FB-15 | |
| F4 xem trước 1 request cần cấp quyền, màn quản lý cấp quyền của admin 2 request | FB-19 | Đợt 1 **chưa** gồm — chưa xác định đúng hai màn (xem §5) |
| F4 ngân sách 1.000.000đ, lịch sử điều chuyển 1.013.710đ | FB-20 | Đợt 1 (A). xlsx ghi "theo 4 phần mềm" — **không đúng**: 1.000.000 là 2 Request bị hủy, 1.013.710 là phần chưa dùng của 3 quyền (đã kiểm DB) |
| F4 ân hạn 5 = **trong** 5 ngày; "giá trị hiện hành = 1" của hạn thu hồi nghĩa là gì; giải thích "hạn" không nhất quán | FB-21, FB-22 | |
| F5 "Theo dõi mức sử dụng của người dùng và tiến hành thu hồi" | FB-30 (tên F5) | PDF chỉ ghi tên, không góp ý thêm |
| Context diagram vẽ sai syntax | FB-25 | Ghi âm nói **mô hình cây** (Feature Tree) — sửa cả hai |
| Kiến trúc hệ thống: AI FastAPI đặt đúng chỗ | FB-26 | Ghi âm thêm: khung bao hệ thống, trái ⟹ phải, DB ở dưới |
| Report 5: 2 file Excel sai; sai "sheet name", round 1,2,3 không phù hợp | FB-28, FB-29 | |
| Nhận xét 4.1: sản phẩm bổ sung chức năng như góp ý; tài liệu sửa diagram và report 5 | — | |

## 3. Ý chỉ có trong ghi âm (không có trong PDF — vẫn nên sửa vì hội đồng nói trực tiếp)

FB-02 (User classes ⟹ Actor), FB-03 (Feature của hệ thống hay của nhóm), FB-09 (nhãn 750 triệu), FB-13 (10 Request/tuần), FB-17 (nút "Mở"),
FB-18 ("Xem trước tác động", "Căn cứ thẩm quyền"), FB-23 (cột "Thao tác" trống ở lịch sử điều chuyển), FB-24 (OTP ⟹ Redis — **đã xong** `main`
`2fd0c5cd9`), FB-27 (Use Case khó đọc), FB-30 (kịch bản demo, demo AI, không chọn tài khoản rỗng như Trần Quang Huy), tên gói "Team" (đọc thành "tem").

## 4. Tệp của bạn Owner (`danh-sach-chinh-sua-he-thong.md`) — không dùng làm nguồn

| Vấn đề | Chi tiết |
| --- | --- |
| Thiếu **hai lỗi lệch số chính** | Không có FB-19 (1 vs 2 request) và FB-20 (1.000.000 vs 1.013.710) — đúng lý do hội đồng cho bảo vệ lại |
| Thiếu | FB-01 EduNext, FB-14 366 ngày, FB-25 Context/Feature Tree, FB-27 Use Case, FB-23 cột Thao tác, FB-10 quá hạn nộp, FB-09 750 triệu, tên F5 |
| Sai ý | "Bắt buộc thu hồi **toàn bộ** bản quyền khi nghỉ việc/chuyển phòng" — hội đồng **không** yêu cầu ép thu hồi hết; hội đồng hỏi **chỗ nào cảnh báo khi thu hồi thiếu** (FB-15) |
| Sai/không có nguồn | "thay nhãn `user` thành `after`" — không có trong PDF hay ghi âm |
| Sai chữ | "Mở lại việc thu hồi" — nút thật ghi **"Mở"** (FB-17) |

Đề xuất: đánh dấu tệp này "đã thay bằng xlsx FB-xx + REVIEW3-DOI-CHIEU" (Owner quyết, tệp của Owner).

## 5. Điểm cần Owner chốt từ đối chiếu

1. Dùng mã **`FB-01 … FB-30`** của xlsx làm mã chuẩn, thay mã `R3-T01 … T21` trong `TONG-HOP-VIEC.md` (bản xlsx cũ)?
2. Nhãn Thầy 1 / Thầy 2 / Cô ứng với ai trong hội đồng (Chủ tịch Thầy Đức, Ủy viên Thầy Trường, Thư ký Cô Vân)?
3. "Phòng nhận ngân sách sẽ xác nhận ngân sách nhận" (chỉ có trong PDF): mô tả luồng hay yêu cầu mới?
4. FB-07: hội đồng nói "chưa chốt khoản chờ duyệt chi mà đã ban hành ngân sách năm mới là **sai nghiệp vụ**". Đợt 1 hiện chỉ **tách và hiện** khoản
   chờ (D12-2/D12-13), **không chặn** ban hành. Có cần chặn/nhắc không?
5. FB-19: "màn quản lý cấp quyền của admin" là màn nào (hàng việc cấp quyền của IT Admin? danh sách Request?) — để xác định hai tập đang đếm.
