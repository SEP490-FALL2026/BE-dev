# SPEC Đợt 6 lát J, K, L — luồng phụ, AI, seed và test

- **Bản:** 0.9 (29/12/2026): J1 thêm nhãn nhóm tài khoản, che email đồng nghiệp, trạng thái riêng ở Request nhóm (`D29-1`, `D29-2`); đã code ở lượt R1 của Neon. Bản 0.8 (27/12/2026): J1 bổ sung ba trường theo luật có sẵn (`D27-15`), phần seed chuyển sang Đợt 7 trừ #98 đã làm (`D27-13`); lượt sửa này chưa soát độc lập. Bản 0.7 (25/12/2026), theo EGM hai lượt và readiness ([tổng hợp](egm/00-TONG-HOP.md)). **Chưa giao code.** Owner đã duyệt thiết kế (`D25-37` điểm 9, 10; `D25-38`, `D25-43` → `D25-45`). PLAN: [H, J](PLAN-D6-HIJKL.md), [K, L](PLAN-D6-KL.md). Mã đối chiếu: `origin/dev` `f40d30661`, đọc tĩnh; lát K đọc `origin/feat/ai-g4-fix`.
- **Quyết định:** `D24-5`, `D24-16`, `D24-17`. Đã đóng hoặc dời: #93, #118, #151.
- **Bắt đầu khi:** theo [PLAN-D6](PLAN-D6.md) mục 1a; #141 làm ngay; K làm cuối, khi AI Gói 4 đã vào `dev` (`D26-3`).

## Lát J — luồng phụ còn thiếu

### J1. Nhân viên tải dữ liệu của mình (nợ #45, `QĐ-121c`, `D24-16`)

`GET /me/personal-data` trả một tệp JSON tải ngay, đúng các trường sau:

| Phần | Trường |
| --- | --- |
| Hồ sơ | mã, họ tên, email công ty, loại lao động, ngày vào, ngày hết hợp đồng, chức danh, số điện thoại công việc, ảnh đại diện (`QĐ-111at`) |
| Phòng | tên phòng, từ ngày, tới ngày |
| Quyền | phần mềm, gói, trạng thái, từ ngày, tới ngày |
| Quyền gắn máy | phần mềm, gói, tên máy, kiểu gắn (`DEVICE_KEY` hay `DEVICE_BUNDLED`), từ ngày; của máy tôi **đang giữ** (`QĐ-116p`) |
| Request | mã, loại, phần mềm, gói, trạng thái, ngày gửi, vai của tôi (gửi hoặc thụ hưởng); lý do xin **chỉ khi tôi là người gửi** |
| Máy | tên máy, hệ điều hành, từ ngày, tới ngày |
| Số liệu dùng | ngày, công cụ, lượt, token; theo từng tài khoản: nhãn nhóm (`OWN`, `COLLEAGUE`, `OTHER`, `UNKNOWN`), email, lượt, token |

- **Không** có: tên hay mã của bất kỳ người nào khác, nhận xét và lý do của người duyệt, đánh giá của AI, kết luận ghost seat, khóa bản quyền, bí mật, đường dẫn tệp.
- **Email tài khoản đồng nghiệp** (`D29-1`): dòng nhóm `COLLEAGUE` có `email = null`, giữ nhãn nhóm, lượt, token. Ba nhóm kia giữ email như màn số liệu máy. `GET /me/devices/{id}/usage` không đổi.
- **Request nhóm** (`D29-2`): trạng thái là của **riêng người tải**, như `myLine.state` ở màn _Request của tôi_. Người gửi không có dòng của mình trong nhóm thì ghi trạng thái của Request.
- **Ảnh đại diện** nằm ngay trong tệp: `avatar = { contentType, base64 }`, không phải liên kết, vì liên kết hết hạn. Chưa có ảnh, chưa có số điện thoại ⟹ `null`. Kho tệp lỗi khi đọc ảnh ⟹ vẫn trả tệp, `avatar = null`, `avatarUnavailable = true`; bình thường là `false`.
- Chỉ chính chủ. Mọi tài khoản đang hoạt động gọi được. Ghi audit `PERSONAL_DATA.EXPORTED`, chỉ có số dòng mỗi phần. Tối đa 5 lần trong 24 giờ kể từ lần đầu. Lần thứ sáu ⟹ 429 `PERSONAL_DATA.RATE_LIMITED` và chặn 24 giờ kể từ lần đó (cách chạy sẵn có của `AccountRateLimiter`); `details.retryAfterSeconds` là số giây còn lại của lần chặn.
- **Phiếu yêu cầu sửa — sau demo (`D24-31`), không giao trong Đợt 6:** nhân viên gửi `POST /me/personal-data/correction-requests` (nội dung ≤ 1.000 ký tự). Super Admin xem danh sách, sửa bằng màn có sẵn, đóng phiếu kèm kết quả. Mỗi người một phiếu đang mở. Người gửi nhận thông báo khi đóng.

Phiếu này khác phiếu báo lỗi SaaS gửi IT Admin (`QĐ-82g`): nó xin sửa hồ sơ cá nhân và do Super Admin xử lý. Phần tải tệp không cần bảng mới.

### J2. Tổng quan cho Người duyệt chi (nợ #49, `QĐ-121k`)

`GET /dashboards/spending-approver`, vai `SPENDING_APPROVER`, chỉ đọc:

- Số Request đang chờ **chính người gọi** duyệt chi, số quá hạn, tổng tiền phần năm nay của số đang chờ. Bằng đúng số của màn hàng đợi.
- Số phiên bản ngân sách chờ duyệt.
- Hai danh sách ngắn (≤ 5) trỏ tới màn sẵn có.
- Ba mục dẫn tới màn sẵn có, không tính lại số (`D25-45`): tổng chi, đèn ngân sách các phòng, biên bản rà soát quý.

### J3. Xóa tệp minh chứng phiếu báo lỗi sau 90 ngày (nợ #51, `QĐ-108g`)

Tệp minh chứng của phiếu báo lỗi SaaS bị xóa ở kho tệp sau 90 ngày kể từ khi phiếu kết thúc; phiếu, nội dung chữ và lịch sử giữ nguyên.

- Phiếu _Đã đóng_: tính từ `closed_at`. Phiếu đã đóng không mở lại được nên mốc không đổi. Phiếu _Đã giải quyết_ còn trong hạn mở lại chưa có `closed_at` ⟹ không quét.
- Phiếu _Trùng_: tính từ lúc chuyển sang _Trùng_ (`D25-44`).
- Tệp đã xóa không còn trong danh sách tệp của phiếu, không cấp link được.
- Tới hạn: ngày kết thúc theo múi giờ tổ chức + 90 ngày ≤ hôm nay.
- Lượt quét mỗi giờ, theo lô, có audit; khuôn mẫu: `VendorAccountEvidenceRetentionService`. Kho lỗi ở một tệp ⟹ sang tệp kế, tệp đó làm lại ở lượt sau.
- **Cần migration:** DB đang cấm mọi thay đổi trên tệp đã gắn.
- Xóa **nội dung** phiếu sau 12 tháng (`QĐ-108g`) không thuộc lát này: ghi sổ nợ nếu chưa có.

### J4. Việc nhỏ

| Nợ | Luật |
| --- | --- |
| #57 | Người đang nghỉ dài bị ghi nghỉ việc (`LEFT`): trong cùng giao dịch, mỗi khuyến nghị đang tạm dừng vì nghỉ dài của người đó đóng `SUPERSEDED` **và được thay bằng một `G2`** theo đúng luật tạo `G2` đang có (`QĐ-131m`). Luật đó không cho tạo ⟹ không làm gì, để lượt quét giờ xử lý |
| #89 | **Không còn làm.** Bước IT kết luận kiểu cấp trên Request đã bị gỡ (`QĐ-140d`); mã thông báo `REQUEST_TERM_MONTHS_CLEARED` không nơi nào phát ⟹ chuyển sang lát E để gỡ |
| #95 | IT Admin **được giao** phiếu báo lỗi đọc được phiếu đó dù không còn phụ trách phòng: mở phiếu, thấy trong danh sách _được giao cho tôi_, mở tệp minh chứng. Vẫn phải còn vai `IT_ADMIN`. Các lệnh ghi giữ điều kiện cũ |
| #113 | Người **sẽ** làm trưởng một phòng đang hoạt động, từ ngày đã ghi, được khai và tải tệp nháp cho đề xuất ngân sách. Gửi đề xuất và đọc số liệu của phòng vẫn chờ tới ngày nhận |

### J5. Trưởng phòng xem danh sách năm (`BUG-08`): không code

`GET /departments/{id}/budget-cycles` (#265) đã trả các năm của phòng theo `D16-F`. Lát J không thêm route (`D25-43`). FE gọi route này với `managerScope.departmentId` của `/me`; người sắp làm trưởng lấy năm từ `upcomingUnits`.

## Lát K — AI

Làm **ngay sau [SPEC-INV-90](../ai-hoa-don-90-2026-12-29/SPEC-INV-90.md)**, trên cùng nhánh `feat/ai-90` từ `origin/dev` (29/12): lát K chỉ sửa `ai-assist` và câu chữ, không cần mã Đợt 6. 59 ca của `VD-INV-90.json` và năm tệp `VD-G4-FIX*.json` phải giữ kết quả. **Số trong ngoặc**, gồm cả số quy đổi, do SPEC-INV-90 luật 5 quyết trọn; #117 ở lát K chỉ còn dòng kẻ và ô gạch. Coder không đọc `.dev/`; điều phối chấm lại các bộ đã lộ bằng câu trả lời đã lưu, trên SHA trước và sau lát K. Ô đang đúng bị hỏng ⟹ sửa. Không thêm từ vào danh sách từ (`D24-36`). Phần sửa **prompt** Phân tích là gói riêng: [ai-phan-tich-v5](../ai-phan-tich-v5-2026-12-24/SPEC-ARA-V5.md).

| Nợ | Luật |
| --- | --- |
| #11 | Đọc đúng ba dạng hóa đơn: dòng **tổng** ghi _incl. GST_ hoặc _including GST_ mà tổng bằng tiền hàng in ra (không cộng thêm thuế), cột `pcs.` là đơn vị hoặc số lượng, cột thuế suất không bị nhầm là tiền. Mẫu trống ⟹ để trống, không báo lỗi |
| #109 | Đọc văn bản Trần: (4) test giả lập trả giá trị riêng cho từng khóa; (5) kỳ chưa có ⟹ 404 trước khi xét 429, 503; (6) `YEAR_PAST` có `details.year`; năm hết hạn giữa lúc đọc thì lịch sử ghi đúng mã _năm đã qua_, không ghi _thiếu tệp_ như nay; (7) câu 429 chung nói rõ gồm cả hóa đơn và văn bản giao Trần. Thêm test `Trần: 1.200.000 tỉ đồng` với đoạn trích `1.200.000` ⟹ `NEEDS_CHECK` |
| #117 | Dòng kẻ từ ba gạch (`-----`) và ô chỉ có một gạch giữa hai dấu `\|` (`Phí A \| - \| 1.250.000`) là trống, không phải dấu âm. Gạch cách số bằng khoảng trắng hay tab, dù bao nhiêu, không phân biệt được với dấu trừ in sát lề trái ô ⟹ như nay: để trống cho người nhập. Tiền giảm trừ in `-100.000`, `--100.000` hay `(100.000)` vẫn là âm, kể cả khi sau ngoặc còn chữ. Số quy đổi trong ngoặc: như SPEC-INV-90 luật 5, để trống |
| #119 | Năm nằm trong số hiệu văn bản (`05/2027/QĐ-…`) không được dùng làm năm của Trần |
| #120 | Lượt dọn của đọc Trần và của phân tích chạy hai giao dịch riêng; lượt sau lỗi không hủy kết quả lượt trước |
| #121 | `allowsHeldConsistency` xét chữ **còn dấu**: _Em dùng nốt Canva_ không bị hiểu là phủ định |
| #122 | Số hóa đơn có một khoảng trắng (`INV 001`) được nhận khi nguyên văn có trong tệp và phần chữ viết hoa; `Trang 1`, `ngày 5` thì không |
| #152 | `mapInvoice` tính vị trí số một lần: văn bản 12.000 ký tự xong dưới 200 ms; kết quả của bộ mẫu hiện có không đổi |

## Lát L — seed, test, việc vặt

### L1. Seed — **chuyển sang Đợt 7** (`D27-13`), không làm ở lát L

> Trừ **#98 đã làm ở Đợt 6** (`PROGRESS-D6-L.md` trên `int/d6-dev`), các dòng dưới, `VD-L1` và test đi kèm làm ở [SPEC Đợt 7](../d7-seed-ci-2026-12-27/SPEC.md). Giữ lại ở đây để tra.

| Nợ | Luật |
| --- | --- |
| #83 | Năm ý: một tài khoản đăng nhập được giữ ChatGPT Plus để diễn đổi gói; ít nhất hai phòng có thực chi khác 0; một thuê bao cam kết 12 tháng; **đúng một** phần mềm nội bộ `K5`; số liệu seat-tháng tới hết tháng đã kết thúc gần nhất. Ý nào seed đã có thì bỏ |
| #92 | ChatGPT Business tách hai gói `Business (Standard seat)`, `Business (Premium seat)`, giá VND theo trang hãng (`D24-17`). Thuê bao hiện có thành gói Standard, giữ số seat; gói Premium chỉ có giá tham chiếu, **không mua seat nào**. Ghi ngày xem giá trong README seed. Phần hóa đơn thật để sau |
| #98 | Kỳ xếp phòng đầu tiên của **mọi** người bắt đầu từ ngày vào làm; không còn ngoại lệ lùi một ngày cho riêng vài người. Chỉ sửa công cụ seed, không đổi API nghiệp vụ |
| #102 | Bước `demo.invoice-period-tasks` không còn `partial` ở mọi ngày seed, kể cả tháng 1, 2, 3. Mã thoát giữ luật đang có: lượt đầu 0, lượt chạy lại không đổi gì là **2** |
| #107 | `NV-CEO` không thuộc phòng nào; ba seat đang giữ chuyển sang `NV-ITOH`. Chỉ sửa seed, không thêm luật chặn (`D24-42`) |

### L2. Test

| Nợ | Việc |
| --- | --- |
| #40, #41, #42 | Thêm unit cho các đường đang chỉ có integration bắt; danh sách tệp ở [PLAN-D6-KL](PLAN-D6-KL.md) mục L-4 |
| #79 | Test thông báo so theo **tập**, không theo thứ tự |
| #115, #116, #145 | Ba test còn thiếu mà đột biến đang sống |
| #136, #137 | Ghi rõ giả định một máy chủ ở `security-jobs.md`; ép tranh chấp thật trong VD-29g |
| #141 | Ngày cứng trong test (đo 25/12: 63 lời gọi ở 33 tệp) phải chạy được khi máy sang năm 2027; chỉ sửa tệp thật sự đỏ khi chạy với giờ máy 02/01/2027. **Phải xong trước 01/01/2027**, nếu không CI đỏ hàng loạt |
| #82 | Lỗi 500 một lần khi đăng nhập: bộ lọc lỗi **đã** ghi tên lỗi và stack, không thêm log. Đăng nhập 200 lần; không lặp ⟹ đóng; lặp ⟹ lấy stack, ghi GAP |

### L3. Việc vặt

| Nợ | Luật |
| --- | --- |
| #104, #110 | Chỉ làm bảy ý sau; ý khác giữ ở sổ nợ. (1) Tên phần mềm rỗng hoặc quá 200 ký tự sau chuẩn hóa ⟹ 422 `VALIDATION_ERROR` thay vì 500. (2) So tên miền: bỏ `www.` đầu, cả hai phía. (3) `referenceUrl: ""` coi như không gửi. (4) Audit chấp nhận đề xuất phần mềm mới có `kind` và mã phiếu xét. (5) Bỏ tham số nội bộ `priceExpired` luôn `false` của phép kiểm ngân sách; **giữ** `PRICE_EXPIRED`, `staleCostEvidence` trong API và DB. (6) Tệp hết hạn giữa kiểm và gắn ⟹ đúng mã _tệp không gắn được_ mà route đang khai. (7) OpenAPI của route mẫu biểu thêm 404 `COST_CENTER_NOT_FOUND` |

## Ví dụ nghiệp vụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-J1 | Lan có Request bị trưởng phòng từ chối kèm lý do; và một Request do Minh gửi mà Lan được thụ hưởng | Lan tải dữ liệu | Có cả hai Request; không có lý do từ chối, không có tên Minh hay lý do Minh viết; tập khóa JSON đúng bảng ở J1 | integration |
| VD-J1d | Lan có ảnh PNG, số điện thoại `0901 234 567`; đang giữ máy có Office kèm máy và một khóa Visio gắn máy. Minh chưa có ảnh, chưa có số, không giữ máy | Từng người tải dữ liệu; rồi Lan tải khi kho tệp lỗi | Lan: ảnh đúng nội dung đã tải lên, đúng số, hai quyền gắn máy, không có mã khóa Visio. Minh: hai trường `null`, danh sách quyền gắn máy rỗng. Kho lỗi: tệp vẫn có, `avatarUnavailable = true` | integration |
| VD-J1b | Tài khoản khác | Đoán đường dẫn của Lan | Không có route nào nhận mã người khác | http |
| VD-J1c | An gọi tải dữ liệu lần thứ sáu trong 24 giờ | — | 429 `PERSONAL_DATA.RATE_LIMITED`; lần thứ năm vẫn được | http |
| VD-J1e | Máy Lan đang giữ có một ngày dùng bằng tài khoản của Lan (10 lượt, 500 token) và của Minh (5 lượt, 250 token) | Lan tải dữ liệu | Dòng `OWN` có email của Lan; dòng `COLLEAGUE` có `email = null`, 5 lượt, 250 token; tệp không chứa email hay mã của Minh | integration |
| VD-J1f | Request nhóm do Minh gửi, Minh không thụ hưởng, Request còn `PENDING`; dòng của Lan đã bị từ chối nhu cầu | Lan tải; rồi Minh tải | Lan: `NEED_REJECTED`, không có lý do từ chối. Minh: `PENDING` | integration |
| VD-J2 | 3 Request chờ người gọi: A 1.200.000 đ năm nay và 300.000 đ năm sau, đã quá hạn; B 800.000 đ năm nay; C chưa có giá. 1 Request chờ người duyệt chi khác. 2 phiên bản ngân sách `SENT` | Người duyệt chi mở tổng quan | Chờ 3, quá hạn 1, tổng năm nay 2.000.000 đ (C không cộng, vẫn đếm); phiên bản 2; ba mục dẫn `AT_SOURCE`, `count` null | integration |
| VD-J3 | Phiếu đóng 01/09 có 2 tệp; phiếu khác đóng 03/09 có 1 tệp | Quét 01/12 | Hai tệp của phiếu đầu mất ở kho và ở danh sách; phiếu và lịch sử còn; tệp của phiếu sau còn | integration |
| VD-J3b | Phiếu _Đã giải quyết_ từ 01/09, người báo mở lại, giải quyết lại, hệ thống đóng 25/11 | Quét 01/12 | Tệp còn | integration |
| VD-J3c | Phiếu _Trùng_ từ 01/09 có một tệp | Quét 01/12 | Tệp hết, phiếu còn | integration |
| VD-J3d | Như VD-J3, kho tệp báo lỗi ở tệp thứ hai | Quét; rồi kho chạy lại, quét lần nữa | Lần đầu tệp thứ nhất hết, tệp thứ hai còn mở được; lần sau hết cả hai | integration |
| VD-J4 | Người nghỉ dài có khuyến nghị tạm dừng | Ghi nghỉ việc ngay | Khuyến nghị cũ `CLOSED`, `SUPERSEDED`, `superseded_by_id` trỏ tới một `G2` mới; lượt quét giờ sau đó không tạo thêm `G2` | integration |
| VD-J5 | IT Quân được giao phiếu; người báo chuyển phòng | Quân mở phiếu; rồi thử ghi | Mở được phiếu, thấy trong `scope=assigned`, mở được tệp; chuyển trạng thái ⟹ 403 `SAAS_ISSUE.NOT_IN_CHARGE` | integration |
| VD-J7 | Minh sẽ làm trưởng KD (đang hoạt động) từ 01/01/2027 | 25/12/2026 khai và hoàn tất tệp đề xuất; rồi gửi đề xuất; rồi đọc cam kết của KD | Tệp được; gửi 403 `BUDGET.NOT_YOUR_COST_CENTER`; cam kết rỗng | integration |
| VD-K1 | `Quyết định số 05/2027/QĐ-TC`, không có năm nào khác; AI trích `2027` | Đọc | `NEEDS_CHECK` (hôm nay `VERIFIED`) | unit |
| VD-K1b | `Số 05/2027/QĐ-TC, trần cho năm 2028`; AI trích `2028` | Đọc | `VERIFIED` 2028 (hôm nay `NEEDS_CHECK`) | unit |
| VD-K2 | `Em dùng nốt Canva đến cuối tháng` | Kiểm lý do | Không hạ `SILENT` | unit |
| VD-K3 | Hóa đơn 12.000 ký tự toàn số ngắn | `mapInvoice` | Trung vị 5 lần đo < 200 ms, ghi PROGRESS; test unit chặn ở 1.000 ms để không đỏ oan trên CI | unit |
| VD-K4 | Năm chưa có kỳ, tài khoản đã hết hạn mức, dịch vụ AI chưa cấu hình | Đọc văn bản Trần | 404 `BUDGET.CYCLE_NOT_FOUND`, hạn mức không đổi | unit |
| VD-K5 | Bước dọn của Phân tích lỗi DB; ca hai: bước dọn của đọc Trần lỗi | Lượt dọn | Phần kia vẫn dọn xong; lỗi được ném lại | unit |
| VD-K6 | (a) `Phí: ----- 1.250.000`; (b) `Phí A \| - \| 1.250.000`; (c) `Phí A`, hai khoảng trắng, `-`, hai khoảng trắng, `1.250.000`; ca (c) thay khoảng trắng bằng tab; (d) `Giảm giá: -100.000`; (e) `Discount ($100.00)`; (f) `Giảm giá 10%: (100.000)`; (g) `Giảm trừ: (100.000) VND`; (h) `Phí (1.250.000 VND) cho tháng 11`; (i) `Giảm giá 1 (500.000) (500.000) Tháng 11/2026`; (j) `Hoàn tiền (500.000) theo HĐ 12`; (k) `Giảm giá - 500.000 đ`; (l) `Discount -$ 5.00`; (m) `Giảm giá \| - 500.000 \| x`; (n) `Chiết khấu   -      500.000`; (o) `Giảm giá: --100.000`; (p) `Tổng cộng 50.00 USD (1.250.000 VND)` | AI trích số dương | (a), (b) đọc ra số dương, không `signConflict`; (c) → (p) ô trống, `NEEDS_CHECK`, `signConflict` | unit |
| VD-K7 | `INV 001`; `Trang 1`; `TRANG 1`; `ngày 5`; `tháng 11` | Đọc số hóa đơn | Nhận; bốn ca sau `null` | unit |
| VD-K8 | `Subtotal 118.10`, `GST 5% 5.62`, `Total incl. GST 118.10`; ca hai: cùng văn bản với tổng 130.00 | Đọc hóa đơn | Không có `TOTAL_MISMATCH`; ca hai có | unit |
| VD-K9 | Năm hết hạn giữa lúc AI đọc; ca hai: cùng lúc đó tệp không đọc được | Lưu kết quả | Lịch sử ghi `BUDGET.CYCLE_YEAR_PAST` ở cả hai ca | unit |
| VD-L1 | Seed trên DB trống, rồi chạy lại; thêm một lượt với ngày seed 15/01 và một lượt với ngày seed 28 của một tháng | Hai lượt | Lượt đầu mã 0; lượt hai mã 2, mọi bước `present`, dữ liệu không đổi; hai lượt thêm không có bước `partial` | seed-rerun, seed-calendar |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-J1 | Trả cả ghi chú của người duyệt | VD-J1 |
| MUT-J1b | Bỏ lọc _máy đang giữ_ / trả mã khóa | VD-J1d |
| MUT-J2 | Đếm bước của mọi người duyệt thay vì người gọi / cộng cả `nextYearAmountMinor` | VD-J2 / VD-J2 |
| MUT-J3 | Lấy mốc `resolved_at` lần đầu thay cho `closed_at` / lấy mốc 88 ngày / bỏ phiếu _Trùng_ | VD-J3b / VD-J3 / VD-J3c |
| MUT-J4 | Bỏ đăng ký hook | VD-J4 (kiểm trước khi chạy lượt quét) |
| MUT-J5 | Cho IT được giao cả quyền ghi | VD-J5 |
| MUT-J7 | Nới `headedCostCenters` cho người sắp nhận phòng | VD-J7 |
| MUT-K1 | Bỏ lọc số hiệu văn bản | VD-K1, VD-K1b |
| MUT-K4 | Đưa bước hạn mức lên trước | VD-K4 |
| MUT-K5 | Gộp lại một giao dịch | VD-K5 |
| MUT-K6 | Bỏ luật dòng kẻ / bỏ luật ô gạch / coi khoảng trắng, tab là mốc ô / hai gạch đã là dòng kẻ / coi ngoặc có chữ theo sau là dương | VD-K6 (a) / (b) / (c), (n) / (o) / (h), (i), (j) |

VD-J6 và MUT-J6 đã bỏ cùng J5 (`D25-43`).

## Câu mở cho Owner

Không còn câu mở. #107 đã chốt ở `D24-42`.
