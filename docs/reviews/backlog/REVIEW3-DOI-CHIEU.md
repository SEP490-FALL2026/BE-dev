# Đối chiếu 4 nguồn góp ý buổi review 07/12/2026 (REVIEW 3)

> Điều phối, 12/12/2026. Mục đích: một danh sách việc **không lẫn lộn** khi sửa. Nguồn ở `Docs/Requiments/REVIEW 3/`.

## 1. Bốn nguồn và độ tin cậy

| Nguồn                                         | Ai làm                                                                                                          | Nội dung                                                                        | Độ tin cậy                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| **PDF biên bản** `09_12_2026___93e47e06….pdf` | Thư ký hội đồng (Cô Thân Thị Ngọc Vân) gõ tại buổi; Chủ tịch Thầy Đặng Ngọc Minh Đức, Ủy viên Thầy Lê Vũ Trường | F1–F5, tài liệu, sơ đồ, Report 5, kết luận "Sửa lại để bảo vệ lần 2"            | **Chính thức** — hội đồng đối chiếu bản này ở lần 2 |
| **NoteGhiAm.md**                              | Neon nghe ghi âm, đối chiếu ảnh biên bản                                                                        | Chi tiết từng câu hỏi theo Thầy 1 / Thầy 2 / Cô, thêm các ý chỉ có trong ghi âm | Cao (bổ sung chi tiết cho PDF)                      |
| **xlsx Action Tracker** (bản 22:32 12/12)     | Neon                                                                                                            | 30 việc `FB-01 … FB-30`, có DoD, liên kết tab "Chi tiết theo GV"                | Cao — khớp NoteGhiAm; dùng làm **mã việc**          |
| **danh-sach-chinh-sua-he-thong.md** (07/12)   | Bạn của Owner                                                                                                   | 15 ý tóm tắt                                                                    | **Thấp** — thiếu nhiều ý, có ý sai (mục 4)          |

Lưu ý: các thầy cô trong NoteGhiAm/xlsx ghi nhãn "Thầy 1 / Thầy 2 / Cô" theo giọng; PDF cho tên thật của hội đồng (Chủ tịch, Thư ký, Ủy viên).
Cô Nguyễn Thị Cẩm Hương là mentor, không nằm trong hội đồng này. Tab "Cấu hình" của xlsx đổi được nhãn sang tên thật — **Owner xác nhận 12/12 (D12-34):** Thầy 1 = Chủ tịch
Thầy Đặng Ngọc Minh Đức; Thầy 2 = Ủy viên Thầy Lê Vũ Trường; Cô = Thư ký Cô Thân Thị Ngọc Vân.

## 2. Ý có trong PDF chính thức (bắt buộc sửa)

| Ý trong PDF                                                                                                                                          | Mã xlsx        | Ghi chú đối chiếu                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Nộp tài liệu EduNext không đúng hướng dẫn, nộp lại                                                                                                   | FB-01          | NoteGhiAm thêm: thư mục **Progress Report**, trước ít nhất 1 ngày                                                                           |
| F1 duyệt chi dựa vào field gì; cần **màn hiển thị chi tiêu, dự toán** để duyệt; Excel chưa số hóa, số trên màn và trong file không liên quan vẫn qua | FB-04, FB-05   |                                                                                                                                             |
| F1 "hạn nộp đề xuất" ⟹ "bắt đầu nộp đề xuất"; quá hạn mà phòng chưa xong thì sao (nhóm: "để người có trách nhiệm tự duyệt luôn")                     | FB-08, FB-10   | Câu trả lời trong biên bản **khác** câu nhóm nói trong ghi âm (Finance lập theo số liệu nền) — phải chốt một luật và trả lời thống nhất     |
| F1 phiên bản ngân sách: **phòng nhận ngân sách sẽ xác nhận ngân sách nhận**                                                                          | —              | Code không có bước này, BRD không có luật ⟹ nhóm nói sai lúc demo; **không thêm bước, sửa lời trình bày** (D12-33)                          |
| F1 cam kết chuyển năm "55.036.00": chỗ nào cho thấy chuyển số tiền này? không có chức năng; số trên màn ngân sách 2026 không khớp màn sửa kỳ         | FB-06, FB-07   | NoteGhiAm thêm: 62 triệu, chờ duyệt chi >3 triệu, "chưa chốt khoản chờ duyệt mà đã ban hành năm mới là sai nghiệp vụ"                       |
| F2 "không tính được tổng" do "thời gian lâu dài" ⟹ theo năm tài chính/gói                                                                            | FB-11          |                                                                                                                                             |
| F2 Kho dùng chung "đang thu hồi": lý do (1/3) ở đâu, khi nào thu hồi (Phạm Thu Dung)                                                                 | FB-12          |                                                                                                                                             |
| F2 "Chọn đủ 2 ngày, tối đa 366 ngày" nghĩa là gì                                                                                                     | FB-14          |                                                                                                                                             |
| F3 ngày làm việc cuối ≥ hôm nay; **người kế nhiệm** hiện cả công ty ⟹ giới hạn                                                                       | FB-16          |                                                                                                                                             |
| F3 có 3 phần mềm, thu hồi 2 ⟹ **chỗ nào báo thu hồi thiếu?** nhóm: chưa làm                                                                          | FB-15          |                                                                                                                                             |
| F4 xem trước 1 request cần cấp quyền, màn quản lý cấp quyền của admin 2 request                                                                      | FB-19          | Đợt 1 **chưa** gồm — chưa xác định đúng hai màn (xem §5)                                                                                    |
| F4 ngân sách 1.000.000đ, lịch sử điều chuyển 1.013.710đ                                                                                              | FB-20          | Đợt 1 (A). xlsx ghi "theo 4 phần mềm" — **không đúng**: 1.000.000 là 2 Request bị hủy, 1.013.710 là phần chưa dùng của 3 quyền (đã kiểm DB) |
| F4 ân hạn 5 = **trong** 5 ngày; "giá trị hiện hành = 1" của hạn thu hồi nghĩa là gì; giải thích "hạn" không nhất quán                                | FB-21, FB-22   |                                                                                                                                             |
| F5 "Theo dõi mức sử dụng của người dùng và tiến hành thu hồi"                                                                                        | FB-30 (tên F5) | PDF chỉ ghi tên, không góp ý thêm                                                                                                           |
| Context diagram vẽ sai syntax                                                                                                                        | FB-25          | Ghi âm nói **mô hình cây** (Feature Tree) — sửa cả hai                                                                                      |
| Kiến trúc hệ thống: AI FastAPI đặt đúng chỗ                                                                                                          | FB-26          | Ghi âm thêm: khung bao hệ thống, trái ⟹ phải, DB ở dưới                                                                                     |
| Report 5: 2 file Excel sai; sai "sheet name", round 1,2,3 không phù hợp                                                                              | FB-28, FB-29   |                                                                                                                                             |
| Nhận xét 4.1: sản phẩm bổ sung chức năng như góp ý; tài liệu sửa diagram và report 5                                                                 | —              |                                                                                                                                             |

## 3. Ý chỉ có trong ghi âm (không có trong PDF — vẫn nên sửa vì hội đồng nói trực tiếp)

FB-02 (User classes ⟹ Actor), FB-03 (Feature của hệ thống hay của nhóm), FB-09 (nhãn 750 triệu), FB-13 (10 Request/tuần), FB-17 (nút "Mở"),
FB-18 ("Xem trước tác động", "Căn cứ thẩm quyền"), FB-23 (cột "Thao tác" trống ở lịch sử điều chuyển), FB-24 (OTP ⟹ Redis — **đã xong** `main`
`2fd0c5cd9`), FB-27 (Use Case khó đọc), FB-30 (kịch bản demo, demo AI, không chọn tài khoản rỗng như Trần Quang Huy), tên gói "Team" (đọc thành "tem").

## 4. Tệp của bạn Owner (`danh-sach-chinh-sua-he-thong.md`) — không dùng làm nguồn

| Vấn đề                          | Chi tiết                                                                                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thiếu **hai lỗi lệch số chính** | Không có FB-19 (1 vs 2 request) và FB-20 (1.000.000 vs 1.013.710) — đúng lý do hội đồng cho bảo vệ lại                                                                       |
| Thiếu                           | FB-01 EduNext, FB-14 366 ngày, FB-25 Context/Feature Tree, FB-27 Use Case, FB-23 cột Thao tác, FB-10 quá hạn nộp, FB-09 750 triệu, tên F5                                    |
| Sai ý                           | "Bắt buộc thu hồi **toàn bộ** bản quyền khi nghỉ việc/chuyển phòng" — hội đồng **không** yêu cầu ép thu hồi hết; hội đồng hỏi **chỗ nào cảnh báo khi thu hồi thiếu** (FB-15) |
| Sai/không có nguồn              | "thay nhãn `user` thành `after`" — không có trong PDF hay ghi âm                                                                                                             |
| Sai chữ                         | "Mở lại việc thu hồi" — nút thật ghi **"Mở"** (FB-17)                                                                                                                        |

Đề xuất: đánh dấu tệp này "đã thay bằng xlsx FB-xx + REVIEW3-DOI-CHIEU" (Owner quyết, tệp của Owner).

## 5. Điểm cần Owner chốt từ đối chiếu

1. Dùng mã **`FB-01 … FB-30`** của xlsx làm mã chuẩn, thay mã `R3-T01 … T21` trong `TONG-HOP-VIEC.md` (bản xlsx cũ)?
2. Nhãn Thầy 1 / Thầy 2 / Cô ứng với ai trong hội đồng (Chủ tịch Thầy Đức, Ủy viên Thầy Trường, Thư ký Cô Vân)?
3. "Phòng nhận ngân sách sẽ xác nhận ngân sách nhận" (chỉ có trong PDF): mô tả luồng hay yêu cầu mới?
4. FB-07: hội đồng nói "chưa chốt khoản chờ duyệt chi mà đã ban hành ngân sách năm mới là **sai nghiệp vụ**". Đợt 1 hiện chỉ **tách và hiện** khoản
   chờ (D12-2/D12-13), **không chặn** ban hành. Có cần chặn/nhắc không?
5. FB-19: "màn quản lý cấp quyền của admin" là màn nào (hàng việc cấp quyền của IT Admin? danh sách Request?) — để xác định hai tập đang đếm.

## 6. Trạng thái từng ý, 31/12/2026

Chat 47 dò trên BE `int/d6` `e0a3368d0`, FE `haidangdev11` `d2f6be67` và `thienandev_28_12` `243262a6` (hai nhánh **chưa gộp** vào FE `main`), `Docs` `19ab5286`. FE chỉ đọc mã, chưa bấm thử. Năm câu ở mục 5 đã trả lời (`D12-33` → `D12-37`, `D13-*`).

**Kết luận: phía BE không còn ý nào thiếu. Chưa xong là ở FE (9 ý: 08, 09, 12, 13, 14, 16, 17, 18, 20), Test Report (28, 29) và phần trình bày của nhóm (01, 02, 03, 30).**

| Mã                  | BE, tài liệu                                                                                    | FE                                                                                        | Còn phải làm                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| FB-01               | —                                                                                               | —                                                                                         | **Nhóm:** nộp đúng mục, tải về kiểm lại                                                    |
| FB-02, FB-03        | —                                                                                               | —                                                                                         | **Nhóm:** sửa slide                                                                        |
| FB-04, FB-05        | Xong (Đợt 1b, 1c): đọc tệp mẫu, lệch thì chặn gửi                                               | Có ở hai nhánh chưa gộp                                                                   | Gộp FE; bấm thử màn duyệt của Người duyệt chi                                              |
| FB-06, FB-07        | Xong (Đợt 1, 6)                                                                                 | Có ở `haidangdev11`, chưa gộp                                                             | Gộp FE                                                                                     |
| FB-08               | Xong                                                                                            | **Chưa:** vẫn _Hạn nộp đề xuất_                                                           | FE đổi chữ, hiện cả ngày bắt đầu và hạn chót                                               |
| FB-09               | Xong                                                                                            | **Chưa**                                                                                  | FE thêm _tổng còn lại cho tất cả phòng ban_                                                |
| FB-10               | Xong: quá hạn thì khóa, Finance lập theo số liệu nền, vẫn qua Người duyệt chi                   | —                                                                                         | Cả nhóm trả lời thống nhất câu này                                                         |
| FB-11               | Xong: bỏ _dùng lâu dài_                                                                         | Chữ _Dùng lâu dài_, _Chưa tính được tổng_ còn trong tệp chữ                               | FE dọn, bấm thử không còn hiện                                                             |
| FB-12               | Xong: API hàng đợi và chi tiết quyền có `revocation.source`, hạn. Màn kho không thêm (`D13-52`) | **Chưa** hiện lý do ở hàng đợi thu hồi                                                    | FE thêm cột _Lý do_; ô _Đang thu hồi_ ở kho dẫn sang hàng đợi                              |
| FB-13               | Xong: bỏ giới hạn (`QĐ-140b`)                                                                   | Còn chữ _giới hạn 10 yêu cầu mỗi tuần_ (`approvals.ts`, `admin-operating-definitions.ts`) | FE xóa chữ                                                                                 |
| FB-14               | Xong: một năm theo lịch                                                                         | **Chưa:** vẫn _366 ngày_                                                                  | FE đổi luật và chữ. Dữ liệu demo: Đợt 7A Task 4                                            |
| FB-15               | Xong: quá hạn thì tự báo, có bộ lọc hồ sơ quá hạn                                               | Có thông báo và cờ quá hạn                                                                | Bấm thử ca thu 2 trên 3 phần mềm                                                           |
| FB-16               | Xong: `departmentSuccessorCandidatesList`                                                       | **Chưa** dùng, danh sách vẫn là cả công ty                                                | FE đổi nguồn danh sách                                                                     |
| FB-17               | —                                                                                               | **Chưa hết:** còn _Mở thu hồi các quyền đã chọn_, _Mở tác vụ thu hồi_                     | FE đổi thành _Thu hồi_                                                                     |
| FB-18               | —                                                                                               | **Chưa:** còn _Xem trước tác động_, _Căn cứ có thẩm quyền_                                | FE đổi chữ                                                                                 |
| FB-19               | Xong                                                                                            | Bấm thử                                                                                   | Đợt 7A Task 5 so số trên đúng dữ liệu demo                                                 |
| FB-20               | Xong: `moneyBack` ba dòng                                                                       | **Chưa** dùng                                                                             | FE hiện đủ ba dòng. Đợt 7A Task 5 so số                                                    |
| FB-21, FB-22        | Xong: bỏ ân hạn (`QĐ-138a`), tham số có câu mô tả                                               | Còn vài chữ _ân hạn_ của điều chuyển                                                      | FE dọn chữ                                                                                 |
| FB-23               | —                                                                                               | Có nút chi tiết ở màn điều chuyển của IT                                                  | Bấm thử màn của Super Admin                                                                |
| FB-24               | Xong, đã ở máy chủ                                                                              | —                                                                                         | —                                                                                          |
| FB-25, FB-26, FB-27 | Đã vẽ lại, đối chiếu 25/12                                                                      | —                                                                                         | Hình trong quyển báo cáo và slide phải là bản mới                                          |
| FB-28, FB-29        | **Chưa:** hai tệp Excel ở `Docs/Reports` vẫn là bản 08/12                                       | —                                                                                         | **Nhóm và điều phối:** chia sheet theo tính năng, chạy thật ba vòng, có ngày và minh chứng |
| FB-30               | **Chưa** có kịch bản demo theo từng bước                                                        | —                                                                                         | Dữ liệu và người diễn: Đợt 7A. Kịch bản, tập ít nhất hai lần: nhóm                         |

**Ưu tiên của FE** (hội đồng ghi thẳng vào biên bản): FB-20, FB-12, FB-16, FB-08, FB-14, rồi FB-17, FB-18, FB-09.
