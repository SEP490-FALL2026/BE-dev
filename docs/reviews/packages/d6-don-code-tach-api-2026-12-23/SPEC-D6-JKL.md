# SPEC Đợt 6 lát J, K, L — luồng phụ, AI, seed và test

- **Bản:** 0.4 (25/12/2026). **Chưa giao code.** Owner đã duyệt thiết kế (`D25-37` điểm 9, 10; `D25-38`). PLAN: [H, J](PLAN-D6-HIJKL.md), [K, L](PLAN-D6-KL.md). Mã đối chiếu: `origin/dev` `f40d30661`, đọc tĩnh; lát K đọc `origin/feat/ai-g4-fix`.
- **Quyết định:** `D24-5`, `D24-16`, `D24-17`. Đã đóng hoặc dời: #93, #118, #151.
- **Bắt đầu khi:** J sau khi máy chủ 5B vào `dev` (J1 đọc số liệu theo tài khoản); K sau khi AI Gói 4 vào `dev`; L sau cùng, riêng #141 làm ngay.

## Lát J — luồng phụ còn thiếu

### J1. Nhân viên tải dữ liệu của mình (nợ #45, `QĐ-121c`, `D24-16`)

`GET /me/personal-data` trả một tệp JSON tải ngay, gồm: hồ sơ nhân sự và phòng qua các thời kỳ; quyền phần mềm đang và đã giữ; Request đã gửi hoặc được thụ hưởng; máy đã đăng ký; số liệu dùng còn lưu.

- **Không** có: nhận xét và lý do của người duyệt, đánh giá của AI, kết luận ghost seat, dữ liệu của người khác, khóa bản quyền, bí mật, đường dẫn tệp.
- Chỉ chính chủ. Mọi tài khoản đang hoạt động gọi được. Ghi audit `PERSONAL_DATA.EXPORTED`. Tối đa 5 lần mỗi ngày.
- **Phiếu yêu cầu sửa — sau demo (`D24-31`), không giao trong Đợt 6:** nhân viên gửi `POST /me/personal-data/correction-requests` (nội dung ≤ 1.000 ký tự). Super Admin xem danh sách, sửa bằng màn có sẵn, đóng phiếu kèm kết quả. Mỗi người một phiếu đang mở. Người gửi nhận thông báo khi đóng.

Phiếu này khác phiếu báo lỗi SaaS gửi IT Admin (`QĐ-82g`): nó xin sửa hồ sơ cá nhân và do Super Admin xử lý. Phần tải tệp không cần bảng mới.

### J2. Tổng quan cho Người duyệt chi (nợ #49, `QĐ-121k`)

`GET /dashboards/spending-approver`, vai `SPENDING_APPROVER`: số Request chờ duyệt chi, quá hạn, tổng tiền năm nay của phần đang chờ; số phiên bản ngân sách chờ duyệt; hai danh sách ngắn (≤ 5) trỏ tới màn sẵn có. Chỉ đọc, ghép từ truy vấn đã có; số phải bằng số của màn hàng đợi.

### J3. Xóa tệp minh chứng phiếu báo lỗi sau 90 ngày (nợ #51, `QĐ-108g`)

Phiếu báo lỗi SaaS đã đóng quá 90 ngày ⟹ xóa tệp minh chứng ở kho tệp và liên kết; phiếu, nội dung chữ và lịch sử giữ nguyên. Phiếu mở lại trước mốc ⟹ tính lại từ lần đóng sau. Tệp còn gắn vào hồ sơ khác ⟹ chỉ gỡ liên kết. Lượt quét mỗi giờ, theo lô, có audit; khuôn mẫu: `VendorAccountEvidenceRetentionService`.

### J4. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #57 | Ghi nghỉ việc (`LEFT`) cho người đang nghỉ dài ⟹ đóng ngay khuyến nghị đang tạm dừng với `SUPERSEDED`, trong cùng giao dịch, qua điểm mở rộng có sẵn của `personnel`. Lượt quét giờ vẫn là lưới an toàn |
| #89 | **Không còn làm.** Bước IT kết luận kiểu cấp trên Request đã bị gỡ (`QĐ-140d`); mã thông báo `REQUEST_TERM_MONTHS_CLEARED` không nơi nào phát ⟹ chuyển sang lát E để gỡ |
| #95 | IT Admin **được giao** phiếu báo lỗi đọc được phiếu đó dù không còn phụ trách phòng. Chỉ đọc; các lệnh ghi giữ điều kiện cũ |
| #113 | `headedCostCenters` nay đã gồm phòng chưa hiệu lực. Còn thiếu: người **sẽ** làm trưởng một phòng đang hoạt động, từ ngày đã ghi. Cho tải tệp nháp của năm mà họ sẽ làm trưởng; nộp vẫn theo luật cũ. Coder tái hiện trước |

### J5. Trưởng phòng xem danh sách năm (`BUG-08`, `D25-38`)

**Hiện nay.** `GET /budgets/mine?year=` đòi nhập năm; `GET /budget-cycles` chỉ cho Finance và Người duyệt chi. Trưởng phòng phải đoán năm nào có kỳ.

**Luật.** `GET /budgets/mine/years?costCenterId=` (tùy chọn, cùng cách chọn phòng như `budgets/mine`), vai `MANAGER`. Trả các năm có **kỳ ngân sách của công ty** hoặc có **phiên bản ngân sách của phòng đó**, năm mới nhất trước:

`{ year, cycle: { status, submissionDeadline, decisionDeadline } | null, status: 'ACTIVE' | 'NO_ACTIVE_BUDGET' }`

- `cycle` và `status` của mỗi năm phải bằng đúng giá trị `GET /budgets/mine?year=` trả cho năm đó, kể cả kỳ `DRAFT`: route kia đã trả rồi.
- Không có tiền, trần, dự phòng kho trong danh sách. Không phân trang: mỗi năm một dòng, tối đa 30 năm gần nhất.
- Không làm trưởng phòng nào ⟹ 403 `BUDGET.NOT_YOUR_COST_CENTER` như route kia. Chưa có kỳ nào ⟹ danh sách rỗng.

## Lát K — AI

Làm sau Gói 4. Mọi thay đổi chạy lại bộ chấm AI đã khóa; tỷ lệ giảm ở ca nào ⟹ dừng, báo. Không thêm từ vào danh sách từ (`D24-36`). Phần sửa **prompt** Phân tích là gói riêng: [ai-phan-tich-v5](../ai-phan-tich-v5-2026-12-24/SPEC-ARA-V5.md).

| Nợ | Luật |
| --- | --- |
| #11 | Đọc đúng ba dạng hóa đơn: dòng ghi _incl. GST_ (tiền đã gồm thuế), cột `pcs.` là số lượng, cột thuế suất không bị nhầm là tiền. Mẫu trống ⟹ để trống, không báo lỗi |
| #109 | Đọc văn bản Trần: (4) test giả lập trả giá trị riêng cho từng khóa; (5) kỳ chưa có ⟹ 404 trước khi xét 429, 503; (6) `YEAR_PAST` có `details.year`; năm hết hạn giữa lúc đọc thì lịch sử ghi đúng mã _năm đã qua_, không ghi _thiếu tệp_ như nay; (7) câu 429 tiếng Việt nói _văn bản giao Trần_. Thêm test `Trần: 1.200.000 tỉ đồng` với đoạn trích `1.200.000` ⟹ `NEEDS_CHECK` |
| #117 | `(1.250.000 VND)` là số âm chỉ khi ngoặc bao **đúng một** số kèm đơn vị tiền ở cột tiền. Dòng kẻ `-----` và ô `-` là trống, không phải âm |
| #119 | Năm nằm trong số hiệu văn bản (`05/2027/QĐ-…`) không được dùng làm năm của Trần |
| #120 | Lượt dọn của đọc Trần và của phân tích chạy hai giao dịch riêng; lượt sau lỗi không hủy kết quả lượt trước |
| #121 | `allowsHeldConsistency` xét chữ **còn dấu**: _Em dùng nốt Canva_ không bị hiểu là phủ định |
| #122 | Số hóa đơn có một khoảng trắng (`INV 001`) được nhận khi nguyên văn có trong tệp |
| #152 | `mapInvoice` tính vị trí số một lần: văn bản 12.000 ký tự xong dưới 200 ms; kết quả của bộ mẫu hiện có không đổi |

## Lát L — seed, test, việc vặt

### L1. Seed

| Nợ | Luật |
| --- | --- |
| #83 | Có một tài khoản đăng nhập được giữ ChatGPT Plus để diễn đổi gói; ít nhất hai phòng có thực chi khác 0; một thuê bao cam kết 12 tháng; một phần mềm nội bộ. Kiểm lại từng ý, ý nào seed R1 đã có thì bỏ |
| #92 | ChatGPT Business tách hai gói `Business (Standard seat)`, `Business (Premium seat)`, giá VND theo trang hãng (`D24-17`). Ghi ngày xem giá trong README seed. Phần hóa đơn thật để sau |
| #98 | Kỳ xếp phòng đầu tiên bắt đầu từ ngày vào làm; bỏ ngoại lệ lùi một ngày |
| #102 | Bước `demo.invoice-period-tasks` của GitHub không còn `partial`; chạy lại seed thoát mã 0 |
| #107 | `NV-CEO` không thuộc phòng nào. Chỉ sửa seed, không thêm luật chặn (`D24-42`) |

### L2. Test

| Nợ | Việc |
| --- | --- |
| #40, #41, #42 | Thêm unit cho các đường đang chỉ có integration bắt; danh sách tệp ở sổ nợ |
| #79 | Test thông báo so theo **tập**, không theo thứ tự |
| #115, #116, #145 | Ba test còn thiếu mà đột biến đang sống |
| #136, #137 | Ghi rõ giả định một máy chủ ở `security-jobs.md`; ép tranh chấp thật trong VD-29g |
| #141 | Ngày cứng trong test (đo 24/12: 42 lời gọi ở 24 tệp) phải chạy được khi máy sang năm 2027; chỉ sửa tệp thật sự đỏ khi chạy với giờ máy 02/01/2027. **Phải xong trước 01/01/2027**, nếu không CI đỏ hàng loạt |
| #82 | Lỗi 500 một lần khi đăng nhập: thêm log nguyên nhân; không tái hiện được sau 200 lần ⟹ đóng |

### L3. Việc vặt

| Nợ | Luật |
| --- | --- |
| #104, #110 | Làm từng ý trong hai dòng nợ: kiểm tên phần mềm rỗng sau chuẩn hóa ⟹ 422 thay vì 500; bỏ `www.` khi so tên miền; `referenceUrl: ""` coi như không gửi; audit có `kind`; bỏ trường `priceExpired` nếu FE không dùng, còn dùng thì tính thật; mã lỗi khi tệp hết hạn giữa kiểm và gắn; 404 còn thiếu trong OpenAPI |

## Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-J1 | Lan có Request bị trưởng phòng từ chối kèm lý do | Lan tải dữ liệu | Có Request, không có lý do từ chối | integration |
| VD-J1b | Tài khoản khác | Đoán đường dẫn của Lan | Không có route nào nhận mã người khác | http |
| VD-J2 | 3 Request chờ duyệt chi, 1 quá hạn | Người duyệt chi mở tổng quan | 3 và 1, bằng màn hàng đợi | integration |
| VD-J3 | Phiếu đóng 01/09, có 2 tệp | Quét 01/12 | Hai tệp hết, phiếu còn | integration |
| VD-J3b | Đóng 01/09, mở lại 20/11, đóng 25/11 | Quét 01/12 | Tệp còn | integration |
| VD-J4 | Người nghỉ dài có khuyến nghị tạm dừng | Ghi nghỉ việc ngay | Khuyến nghị đóng `SUPERSEDED` ngay | integration |
| VD-J5 | IT Quân được giao phiếu; người báo chuyển phòng | Quân mở phiếu; rồi thử ghi | Đọc được; ghi bị từ chối như cũ | integration |
| VD-K1 | Văn bản số `05/2027/QĐ-TC`, trần cho năm 2028 | Đọc | Không lấy 2027 làm năm | unit |
| VD-K2 | `Em dùng nốt Canva đến cuối tháng` | Kiểm lý do | Không hạ `SILENT` | unit |
| VD-K3 | Hóa đơn 12.000 ký tự toàn số ngắn | `mapInvoice` | < 200 ms | unit |
| VD-J6 | Kỳ 2026 `LOCKED`, phòng KD có ngân sách; kỳ 2027 `OPEN`, KD chưa có | Trưởng phòng KD đọc danh sách năm | 2027 `OPEN`, `NO_ACTIVE_BUDGET`; 2026 `LOCKED`, `ACTIVE`; từng năm khớp `budgets/mine?year=` | integration |
| VD-J6b | Nhân viên không làm trưởng phòng nào có vai `MANAGER`; vai `EMPLOYEE` | Như trên | 403 `BUDGET.NOT_YOUR_COST_CENTER`; 403 `AUTHORIZATION.FORBIDDEN` | http |
| VD-J1c | An gọi tải dữ liệu lần thứ sáu trong ngày | — | 429; lần thứ năm vẫn được | http |
| VD-L1 | Seed trên DB trống, rồi chạy lại | Hai lượt | Mã thoát 0 cả hai lần, lượt hai không đổi dữ liệu | seed-rerun |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-J1 | Trả cả ghi chú của người duyệt | VD-J1 |
| MUT-J3 | Tính từ lần đóng đầu | VD-J3b |
| MUT-J5 | Cho IT được giao cả quyền ghi | VD-J5 |
| MUT-J6 | Chỉ liệt kê năm có ngân sách của phòng / trả thêm trần năm | VD-J6 / VD-J6 (so đúng tập khóa) |
| MUT-K1 | Bỏ lọc số hiệu văn bản | VD-K1 |

## Câu mở cho Owner

Không còn câu mở. #107 đã chốt ở `D24-42`.
