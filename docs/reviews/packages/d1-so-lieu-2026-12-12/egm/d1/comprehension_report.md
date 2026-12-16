# Báo cáo Kiểm định Mức độ Dễ hiểu (EGM Stage 6 — Naive Reader Audit)

**Tài liệu mục tiêu:** `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md` (SPEC 1.2 dòng 1–327; PLAN 1.2 & PROMPT-NEON dòng 328–470)  
**Vai trò kiểm định:** `egm-comprehension` (Naive Reader — chỉ đọc TargetFile, không dùng GoldfishContext hay standard)

---

## Tóm tắt

- **Tổng số phát hiện:** **6 🔴 Blocker** · **7 🟡 Major** · **5 🟢 Nit**
- **Đánh giá mức độ dễ hiểu tổng thể:** **Trung bình – Thấp đối với người đọc mới (chỉ đạt mức tự đủ nghĩa một phần).**  
  Tài liệu có cấu trúc kỹ thuật rõ ràng ở các ví dụ kiểm thử (`VD-1` → `VD-50`) và danh sách đột biến (`MUT-1` → `MUT-22`), giúp coder nắm được nhiều ca biên cụ thể. Tuy nhiên, toàn văn bản giả định người đọc đã nắm sẵn toàn bộ bối cảnh nghiệp vụ của dự án (vòng đời Request, cơ chế cam kết ngân sách, ý nghĩa các mã gói `K1`–`K5`, quy trình lập/duyệt ngân sách năm) và chứa **sự không đồng bộ nghiêm trọng** giữa SPEC 1.2 với phần chi tiết của PLAN 1.2 (bỏ sót phần F và phần B bổ sung ở T4, T5), cùng một số lỗ hổng về hợp đồng API và logic di trú dữ liệu (`migration`).

---

## Diễn giải lại theo góc nhìn người đọc mới (Paraphrase First)

### Tài liệu này đề xuất gì
Tài liệu mô tả một gói chỉnh sửa Backend cho hệ thống SaaS-Sentry (đợt Đ1) nhằm khắc phục tình trạng sai lệch số liệu giữa các màn hình theo góp ý của hội đồng ngày 07/12/2026, gồm 6 hạng mục:
1. **(A)** Thống nhất cách tính và hiển thị tiền trả về cho phòng cũ khi điều chuyển nhân sự giữa màn xem trước và màn lịch sử (gồm cả tiền từ Request bị hủy và phần tháng chưa dùng của quyền đang có, dưới cấu trúc `moneyBack` 3 dòng).
2. **(B & B bổ sung)** Buộc ngân sách năm sau (`base + reserve`) của một Cost Center không được thấp hơn số cam kết chuyển năm do hệ thống tính khi Finance tạo/sửa phiên bản; tách riêng các khoản đang chờ Người duyệt chi sang trường `pendingCarriedOver`; bổ sung API chỉ đọc để đối chiếu từng Request; và chặn Finance gửi hoặc ký ban hành phiên bản ngân sách năm Y nếu còn Request năm `Y − 1` có phần tiền năm Y đang chờ Người duyệt chi.
3. **(C)** Xóa bỏ tùy chọn quyền/Request không thời hạn ("Dùng lâu dài"), bắt buộc nhập số tháng `1–12` (mặc định là số tháng còn lại đến hết năm dương lịch nếu không gửi) và chạy migration gán hạn `31/12` năm hiện hành cho dữ liệu cũ chưa có hạn.
4. **(D)** Đọc và kiểm tra tính hợp lệ từng dòng trong tệp Excel biểu mẫu `BM-10` khi nộp/nộp lại đề xuất ngân sách (cũng như qua route xem trước `form-check`), chặn nếu sai công thức hoặc lệch số đề nghị gõ tay, cảnh báo nếu vượt số nhân sự phòng, và lưu bản đọc vào cột `form_lines`.
5. **(E)** Tăng mặc định tham số trần dự phòng kho dùng chung từ `25 %` lên `30 %`.
6. **(F)** Bổ sung trường trạng thái cấp quyền (`grantStage`) và khối đếm tóm tắt (`grantSummary`) vào kết quả xem trước/ghi điều chuyển để khớp với hàng việc cấp quyền của IT.

### Hệ thống hiện tại hoạt động như thế nào, theo mô tả trong tài liệu
- **Điều chuyển nhân sự:** Khi điều chuyển có hiệu lực, hệ thống chạy hai bước hoàn tiền (hủy Request trả phí của phòng cũ và thu hồi phần tháng chưa dùng của quyền đang có), nhưng màn xem trước hiện chỉ tính bước thứ nhất (`commitmentToRelease`), còn ảnh chụp lịch sử chỉ lưu bước thứ hai (`commitmentsReleased`), dẫn đến hai màn hình hiển thị hai số tiền khác nhau.
- **Chuyển năm ngân sách:** Hệ thống đã có sẵn dịch vụ tính số tiền cam kết chuyển sang năm sau (`carriedOverNextYear`) cho các Request đã duyệt chi và chưa kết thúc, nhưng hiện chỉ bật cờ cảnh báo `belowCarriedOver` chứ không chặn Finance nhập ngân sách thấp hơn; các Request đang chờ Người duyệt chi chưa được hiển thị riêng trên màn ngân sách năm sau.
- **Thời hạn Request/Quyền:** Hệ thống đang cho phép `K2`, `K5` nhận `term_months = null` (quyền không thời hạn), khiến logic định giá chỉ giữ tiền 1 tháng năm hiện tại và chuyển đủ 12 tháng sang năm sau.
- **Biểu mẫu BM-10 & Trần kho:** Nộp đề xuất ngân sách hiện nhận số tiền gõ tay cùng các tệp đính kèm nhưng chưa đọc nội dung từng dòng trong tệp `BM-10`; tham số trần dự phòng kho dùng chung `SHARED_POOL_RESERVE_CAP_PERCENT` đang mặc định ở mức `25 %` (cảnh báo `10 %`).

---

## Chi tiết các phát hiện

### 🔴 Blocker

#### 1. PLAN chi tiết (T4, T5) bỏ sót hoàn toàn hai hạng mục mới của SPEC 1.2 (Phần F / §4.7 và Phần B bổ sung / §4.8)
- **Phạm vi ảnh hưởng:** `### PLAN 1.2 — Đợt Đ1: số liệu khớp` (bảng tổng hợp dòng 342–343) so với `#### T4 — tiền trả về khi điều chuyển` (dòng 369–376) và `#### T5 — chuyển năm` (dòng 378–385).
- **Mô tả & Lý do:** Trong bảng tổng hợp ở dòng 342–343, `T4` được giao cả mục `4.1, 4.7` (`grantStage + grantSummary`, `VD-45 → VD-46`) và `T5` được giao cả mục `4.2, 4.8` ("chặn gửi/ký ban hành khi còn khoản chờ", `VD-47 → VD-50`). Tuy nhiên, phần hướng dẫn chi tiết bên dưới của `T4` (dòng 369–376) hoàn toàn không nhắc tới `4.7`, `grant-queue.repo.ts`, `grantStage`, `grantSummary`, hay `VD-45 → VD-46` (dòng 376 chỉ ghi `VD-1 → VD-3`). Tương tự, chi tiết `T5` (dòng 378–385) hoàn toàn bỏ sót `4.8`, việc sửa luồng `send` / `version-issuance`, mã lỗi `409 BUDGET.PENDING_SPEND_DECISIONS` và `VD-47 → VD-50`. Nếu coder bám theo từng mục `T1..T7` trong PLAN để làm tuần tự, hai tính năng bổ sung của bản 1.2 rất dễ bị bỏ quên.
- **Đề xuất làm rõ:** Bổ sung đầy đủ tệp cần sửa, hàm/endpoint liên quan và phạm vi `VD-n` cho `§4.7` vào chi tiết `T4`, và cho `§4.8` vào chi tiết `T5`.

#### 2. Thay đổi hành vi ngầm của `K1` tháng không được nêu ở Quyết định/Thiết kế, chỉ xuất hiện ở `VD-21`
- **Phạm vi ảnh hưởng:** `### 4.3. C — bỏ "Dùng lâu dài"` (dòng 134–139), `### 5.2. Đổi` (dòng 206), và `## 6. Ví dụ nghiệp vụ` dòng 243 (`VD-21`).
- **Mô tả & Lý do:** Toàn bộ mục `§1 (C)`, `§2.1 (D12-3)`, `§2.2 (C-4)` và `§3 (C)` đều tập trung vào việc bỏ "Dùng lâu dài" (`K2`, `K5`, giữ nguyên `K1` năm). Nhưng ở `VD-21` (dòng 243) lại nêu: *"Gửi Request `K1` tháng ngày 15/06/2026, không gửi `termMonths` -> `term_months` 7 (trước đây `TERM_REQUIRED`)"*. Người đọc mới không rõ đây có phải là thay đổi nghiệp vụ chủ đích đối với `K1` tháng hay là hệ quả chưa được ghi nhận của việc sửa `checkNoMonths` (`undefined` → không lỗi). Việc `§2` và `§5.2` không hề nhắc tới thay đổi hành vi của `K1` tháng tạo ra mâu thuẫn với luật cứng số 1 ở PROMPT (dòng 432: *"Không đổi hành vi nghiệp vụ ngoài SPEC mục 5.2"*).
- **Đề xuất làm rõ:** Ghi nhận rõ ràng ở `§2.2 (C-4)`, `§4.3(1)` và `§5.2` về việc `K1` tháng cũng chuyển sang điền mặc định số tháng khi không gửi `termMonths` (hoặc xác nhận lại với Owner nếu `K1` tháng vẫn phải giữ `TERM_REQUIRED`).

#### 3. Thiếu định nghĩa công thức cho `willCancel` và `itCheck` trong `grantSummary` (§4.7 / C-12)
- **Phạm vi ảnh hưởng:** `## 2.2` dòng 54 (`C-12`) và `### 4.7. F — trạng thái cấp quyền trong xem trước điều chuyển` (dòng 179–182).
- **Mô tả & Lý do:** `§4.7(2)` yêu cầu thêm `grantSummary: { notApproved, waitingGrant, granting, willCancel, itCheck }` vào `TransferImpact`, nhưng không hề định nghĩa quy tắc tính hai trường `willCancel` và `itCheck`. Người đọc mới chỉ có thể tự suy luận từ ví dụ ca Em ở dòng 54 (*"Chưa duyệt 1 · Chờ cấp 2 · Đang cấp 1 ⟹ sẽ hủy 3, IT kiểm tra 1"*) rằng `willCancel = notApproved + waitingGrant` và `itCheck = granting`. Đồng thời, tài liệu không giải thích `openRequestsToCancel` và `provisioningInFlight` là hai danh sách gì, tại sao các mục `NOT_APPROVED` lại thuộc nhóm "sẽ hủy" cùng với `WAITING_GRANT`, và cấu trúc `grantStage` / `grantSummary` có trả về ở màn lịch sử (`GET /department-transfers/:id`) hay chỉ ở xem trước/ghi điều chuyển.
- **Đề xuất làm rõ:** Định nghĩa tường minh công thức của `willCancel` và `itCheck`, giải thích ngắn ý nghĩa của `openRequestsToCancel` so với `provisioningInFlight`, và nêu rõ lịch sử điều chuyển có chứa `grantStage`/`grantSummary` hay không.

#### 4. Hợp đồng API thiếu đặc tả Input / Output / Error cho các endpoint mới và sửa đổi
- **Phạm vi ảnh hưởng:** `### 4.1` dòng 105–112 (`moneyBack`), `### 4.2(3)` dòng 126–130 (`GET /budget-cycles/{year}/carried-over`), `### 4.4(4)` dòng 168–169 (`POST /budget-proposals/form-check`).
- **Mô tả & Lý do:** Nhiều chi tiết hợp đồng API chưa tự đủ nghĩa để FE/BE triển khai đồng bộ mà không đoán:
  1. `GET /budget-cycles/{year}/carried-over?costCenterId=` (dòng 126–130): Không nêu `costCenterId` là **bắt buộc** hay **tùy chọn**. Nếu `FINANCE` hoặc `SPENDING_APPROVER` gọi mà không truyền `costCenterId`, câu *"totals.approved bằng carriedOverNextYear... của cùng Cost Center/năm"* không thể áp dụng nguyên văn; ngoài ra, thiếu tên trường JSON cho *"phần mềm, gói, phòng/Cost Center"* và kiểu dữ liệu của `amount`, `totals.approved`, `totals.pendingSpend`.
  2. `POST /budget-proposals/form-check` (dòng 168–169): Input ghi `{ attachmentId, amount? }`, nhưng không nêu khi không gửi `amount` thì có bỏ qua kiểm tra `(e)` hay báo lỗi; khi tệp không đọc được hoặc sai cấu trúc (`PROPOSAL_FORM_MISSING`/`INVALID`), trường `lines[]`, `linesTotal`, `formTotal` mang giá trị gì (`[]`/`0`/`null`); có trả `warnings` trên từng dòng không; và lỗi không tìm thấy `attachmentId` / sai quyền trả HTTP status nào.
  3. `moneyBack` (dòng 105–112, 221, 224, 226–227): Chưa định nghĩa cấu trúc kiểu `Money` (được ngầm hiểu là `{ currency, amountMinor }` qua `BeneficiaryGoneResult` ở dòng 105, nhưng các VD-1/VD-8 lại viết số đơn), và kiểu trả về của `moneyBack` không đồng nhất (khi thì 3 mảng `Money[]`, khi thì 2 trường `null` + 1 mảng `Money[]` ở ảnh chụp cũ, khi thì toàn khối `moneyBack: null` cho IT Admin).
- **Đề xuất làm rõ:** Bổ sung khung payload JSON (request/response/error) cho `carried-over`, `form-check`, `moneyBack`, và xác định rõ tính bắt buộc của `costCenterId` và `amount?`.

#### 5. Thiếu quy tắc nhận dạng tệp BM-10 và sự mơ hồ của "kiểm theo thứ tự, gom hết lỗi rồi trả một lần"
- **Phạm vi ảnh hưởng:** `### 4.4. D — đọc BM-10` dòng 161–165 (`bước 2`) và `## 3. Hiện trạng` dòng 90–91.
- **Mô tả & Lý do:** Hệ thống cho phép `POST /budget-proposals` nhận 1–10 tệp đính kèm (`dòng 90`), và bước `2(a)` yêu cầu *"đúng một tệp đính kèm đọc được là BM-10"* (không có → `PROPOSAL_FORM_MISSING`, từ hai → `PROPOSAL_FORM_DUPLICATE`), trong khi bước `2(b)` lại bắt lỗi *"thiếu cột bắt buộc"* (`PROPOSAL_FORM_INVALID`, `VD-37`). Tài liệu **không định nghĩa dấu hiệu nhận biết** một tệp `.xlsx` là "BM-10 bị thiếu cột" so với một tệp `.xlsx` minh chứng khác không phải BM-10 (nếu người dùng đính kèm 1 tệp BM-10 + 1 bảng kê `.xlsx` phụ lục thì xử lý thế nào?).  
  Bên cạnh đó, câu *"Kiểm (theo thứ tự, gom hết lỗi rồi trả một lần)"* (dòng 161) gây nhầm lẫn: có 5 mã lỗi HTTP `422` khác nhau từ `(a)` đến `(e)` với cấu trúc `details` khác nhau (`details.rows[]` vs `details: { formTotal, amount }`). Nếu `POST /budget-proposals` gặp lỗi ở cả `(b)` và `(c)`, API trả về một mã lỗi (dừng ở bước có lỗi đầu tiên, chỉ gom nhiều dòng lỗi trong phạm vi bước đó) hay gom cả các bước? Điều này cũng ảnh hưởng trực tiếp tới `problems[]` của `form-check`.
- **Đề xuất làm rõ:** Nêu rõ điều kiện nhận diện tệp BM-10 (tên sheet, tiêu đề form, hay mọi `.xlsx`?), và phân biệt rõ: `POST /budget-proposals` dừng ở bước lỗi đầu tiên (gom tất cả dòng lỗi của bước đó), còn `form-check` trả toàn bộ hay dừng theo bước.

#### 6. Lỗ hổng logic trong Migration dữ liệu cũ (§4.3(4)) đối với Request từ năm trước và cam kết năm nay
- **Phạm vi ảnh hưởng:** `### 4.3(4) Migration (D12-3b)` dòng 145–153 và `## 6` (`VD-27`–`VD-28`, dòng 250–251).
- **Mô tả & Lý do:** Migration đặt `term_months = 13 − tháng(ngày bắt đầu)` cho Request chưa kết thúc hoặc đã `COMPLETED` mà quyền nó tạo còn chạy, đồng thời gán `expected_end_date = 31/12` của **năm tài chính hiện hành**, đặt `next_year_amount_minor = 0`, và *"Không đụng cam kết năm nay đã giữ"*. Có hai lỗ hổng logic cho người đọc mới:
  1. Nếu tồn tại quyền không hạn đang chạy được cấp từ **năm tài chính trước** (ví dụ `granted_on = 15/11/2025`, vẫn đang chạy trong năm 2026 — chính `VD-28` dòng 251 nhắc *"Request đã COMPLETED từ năm trước không có quyền đang chạy"*, tức có thể tồn tại trường hợp *có* quyền đang chạy từ năm trước), công thức `13 − 11 = 2` gán `term_months = 2` cho Request, nhưng quyền tương ứng lại được gán `expected_end_date = 31/12/2026` (thực tế dài hơn 1 năm).
  2. Theo `§3 (C)` dòng 86, với Request không hạn hiện tại, định giá *"chỉ giữ 1 tháng năm nay, năm sau tính đủ 12 tháng"*. Nếu một Request được cấp vào tháng 10/2026 (`VD-27`) trước đây chỉ giữ tiền cam kết năm 2026 cho 1 tháng, sau migration `term_months` đổi thành `3` (tính tới 31/12/2026) nhưng *"Không đụng cam kết năm nay đã giữ"* và đặt `next_year_amount_minor = 0` — tài liệu không giải thích phần tiền của 2 tháng còn lại trong năm 2026 sẽ xử lý thế nào (đã thu đủ lúc cấp quyền rồi, hay chấp nhận lệch cam kết năm 2026?).
- **Đề xuất làm rõ:** Làm rõ giả định hoặc nhánh xử lý cho Request không hạn phát sinh từ năm tài chính trước (nếu có trong dữ liệu thực tế), và giải thích rõ tại sao cam kết năm nay đã giữ của các Request như `VD-27` không cần bù thêm tháng.

---

### 🟡 Major

#### 1. Thiếu hoàn toàn bảng định nghĩa các mã kiểu cấp quyền (`K1`, `K2`, `K4`, `K5`) và vòng đời Request / Phiên bản ngân sách
- **Phạm vi ảnh hưởng:** `§2.1` dòng 34, `§2.2` dòng 47, `§3` dòng 85, `§4.1` dòng 102, `§4.3` dòng 134–152, `§4.8` dòng 186–188, `VD-5, 21–23, 49`.
- **Mô tả & Lý do:** Tài liệu sử dụng liên tục `K1` (lại phân biệt `K1 năm` / `K1 12 tháng` và `K1 tháng`), `K2`, `K4` (chú thích lướt "mua đứt" / "Mua một lần"), `K5` ("nội bộ"), cùng các trạng thái `AWAITING_EXECUTION`, `COMPLETED`, `SPEND_APPROVAL`, `AWAITING_SPEND_SUBMISSION`, `USES_RESERVE`, `WAITING`, `EXECUTING` mà không giải thích ý nghĩa hay mối quan hệ. Tương tự, quy trình phiên bản ngân sách ở `§4.8` (nháp → gửi → đã duyệt → ký ban hành) và lý do vì sao có thể tồn tại *"Request chờ duyệt của chính năm Y"* khi phiên bản năm Y còn chưa gửi/ban hành (dòng 188) không thể hiểu được nếu không biết kiến trúc ngân sách có sẵn của hệ thống.
- **Đề xuất làm rõ:** Thêm một tiểu mục ngắn (5–10 dòng) tóm tắt ý nghĩa `K1` (tháng/năm), `K2`, `K4`, `K5` và sơ đồ trạng thái tối giản của Request và `budget-version`.

#### 2. Giả định sẵn hiểu biết về cơ chế tài chính cốt lõi và mối quan hệ Phòng ban – Cost Center
- **Phạm vi ảnh hưởng:** `§1` dòng 16, 19; `§2.2` dòng 44–55; `§3` dòng 60–95; `§4.2` dòng 117–130; `§4.4(2b)` dòng 166.
- **Mô tả & Lý do:** Các thuật ngữ như *"cam kết"*, *"tiền đang giữ"*, *"trả tiền"*, *"lượt 01/01"*, *"cơ sở (`base`)"*, *"dự phòng (`reserve`)"*, *"kho dùng chung"* và *"seat-tháng"* xuất hiện dày đặc nhưng không được định nghĩa. Ngoài ra, quan hệ giữa *"phòng"* và *"Cost Center"* không nhất quán về câu chữ: `§4.2(3)` viết *"phòng/Cost Center"* (như tương đương), `VD-17` viết *"Cost Center phòng FIN"*, trong khi `§4.4(2b)` lại viết *"phòng của Cost Center"* (như một Cost Center có thể chứa nhiều phòng).
- **Đề xuất làm rõ:** Giải thích ngắn cơ chế cam kết, lượt 01/01, kho dùng chung, công thức seat-tháng và xác định rõ quan hệ giữa Phòng ban và Cost Center (1–1 hay 1–N).

#### 3. Không nhất quán tên mã lỗi `TERM_LONG_TERM_NOT_ALLOWED` và thiếu luật tổ hợp input ở Request tiếp tục sử dụng (`RENEWAL`)
- **Phạm vi ảnh hưởng:** `C-5` dòng 48, `§4.3(1)–(3)` dòng 134–141, `§5.3` dòng 209–212, `VD-18, 24, 25, 26a` dòng 240–248.
- **Mô tả & Lý do:** Lúc tài liệu viết mã lỗi là `TERM_LONG_TERM_NOT_ALLOWED` (`C-5`, `§4.3(1)`, `§4.3(1b)`, `VD-25`), lúc lại viết `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (`§4.3(3)`, `VD-18`, `VD-24`, `VD-26a`), trong khi mục `§5.3 Mã lỗi mới (FE)` chỉ liệt kê các mã `BUDGET.*`. Ngoài ra, đối với Request tiếp tục sử dụng (`RENEWAL`), tài liệu chưa nêu rõ phản ứng của hệ thống khi gửi `termMonths: null`, khi không gửi cả `longTerm` lẫn `termMonths`, hoặc khi gửi đồng thời `longTerm: true` và `termMonths: 6`.
- **Đề xuất làm rõ:** Thống nhất một cách viết mã lỗi đầy đủ (`ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`), ghi chú tại `§5.3` rằng thông báo của mã này có thay đổi để FE nắm, và nêu rõ quy tắc kiểm tra đồng thời `longTerm` + `termMonths` ở `RENEWAL`.

#### 4. Xuất hiện đột ngột khái niệm "nhân sự có hạn hợp đồng" ở `VD-18` và `MUT-12`
- **Phạm vi ảnh hưởng:** `## 6` dòng 240 (`VD-18`) và `## 7` dòng 298 (`MUT-12`).
- **Mô tả & Lý do:** `VD-18` ghi *"mọi người, không chỉ nhân sự có hạn hợp đồng"* và `MUT-12` ghi *"cho `null` qua với người không có hạn hợp đồng"*. Toàn bộ các mục `§1`–`§4` phía trên không hề nhắc tới quy tắc cũ liên quan đến hạn hợp đồng lao động, khiến người đọc mới bị bất ngờ và không hiểu `checkNoMonths` hiện đang kiểm tra điều kiện gì đối với hợp đồng nhân sự.
- **Đề xuất làm rõ:** Thêm một câu ở `§3 (C)` giải thích hiện trạng: `checkNoMonths` hiện tại chỉ chặn `null` đối với nhân sự có hạn hợp đồng, nay bỏ điều kiện đó để chặn với mọi nhân sự.

#### 5. Thiếu đặc tả chi tiết về kiểu dữ liệu số, cột bắt buộc, cấu trúc `formLines` và tiêu chí đếm nhân sự phòng ở BM-10 (§4.4)
- **Phạm vi ảnh hưởng:** `C-10` dòng 52, `§3` dòng 90–91, `§4.4(1)–(5)` dòng 158–171, `VD-38, 39c, 39d`.
- **Mô tả & Lý do:**
  1. `§4.4(1)` cho phép chuỗi số có dấu ngăn nghìn `.` hoặc `,` và quy định *"VND nguyên, không làm tròn"*. Chưa rõ nếu chuỗi chứa số thập phân (vd. `"100.5"`, `"1,5"`) thì xử lý là lỗi sai kiểu hay nhận diện nhầm dấu `.`/`,` thành ngăn nghìn.
  2. `§4.4(2b)` kiểm *"thiếu cột bắt buộc/ô bắt buộc trống/sai kiểu"*, nhưng trong 7 cột của BM-10 (`§3` dòng 90–91: *Phần mềm, Gói, Số seat, Đơn giá/seat/tháng, Số tháng, Thành tiền, Lý do*), tài liệu không chỉ rõ cột nào bắt buộc có mặt và ô nào được phép để trống (ví dụ cột *Gói* hoặc *Lý do*).
  3. `§4.4(5)` lưu `formLines` dạng JSON nhưng không mô tả tên các trường của từng dòng, cũng như tên trường chứa số người hiện có đi kèm cảnh báo `SEATS_OVER_HEADCOUNT`.
  4. `§4.4(2b)` kiểm *"số nhân viên đang xếp vào phòng của Cost Center ngày nộp"* nhưng không định nghĩa điều kiện lọc nhân sự (có loại nhân sự nghỉ việc/chưa nhận việc không, và lấy theo phòng hay toàn bộ Cost Center nếu Cost Center có nhiều phòng).
- **Đề xuất làm rõ:** Chỉ định rõ danh sách cột bắt buộc/không được trống, quy tắc phân tích chuỗi số nguyên, lược đồ JSON của `formLines`, và tiêu chí đếm nhân sự phòng.

#### 6. Chưa rõ nhánh điều kiện thứ hai của `pendingCarryOf` và thiếu kiểm chứng cho `version-baseline-creation` / patch `reserve` (§4.2)
- **Phạm vi ảnh hưởng:** `§4.2(1)–(2)` dòng 117–124, `## 6` (`VD-11`–`VD-15`), `## 7` (`MUT-6`–`MUT-10`).
- **Mô tả & Lý do:**
  1. `§4.2(2)` mô tả điều kiện "đang chờ Người duyệt chi" gồm hai vế (*"bước `SPEND_APPROVAL` đang mở, hoặc `AWAITING_SPEND_SUBMISSION` + `USES_RESERVE`"*), nhưng phần giải thích và `MUT-10` (dòng 296) chỉ nhắc `SPEND_APPROVAL` mà bỏ qua vế thứ hai.
  2. `§4.2(1)` yêu cầu chặn ở cả `version-creation`, `version-baseline-creation` và `version-figures` patch, nhưng khi `base` không được gửi trong **patch** (ví dụ chỉ patch `reserve` giảm xuống), câu *"Không gửi `base` ⟹ vẫn lấy bằng số chuyển năm (như nay)"* gây hiểu nhầm là patch sẽ ghi đè `base` cũ thành `carriedOver` hay giữ nguyên `base` đang có. Đồng thời không có `VD-n` hoặc `MUT-n` nào kiểm tra riêng `version-baseline-creation` hoặc hành vi giảm `reserve`.
- **Đề xuất làm rõ:** Nêu rõ hành vi khi patch không gửi `base` (giữ `base` hiện tại của phiên bản), bổ sung giải thích ngắn cho nhánh `AWAITING_SPEND_SUBMISSION + USES_RESERVE`, và thêm ca kiểm thử cho `version-baseline-creation` / patch `reserve`.

#### 7. Tham chiếu tới nhiều mã quyết định/luồng ngoài văn bản (`QĐ-117k`, `QĐ-111as`, `MF-3`, `SBF-03`, `BL-#xx`, `FB-xx`, `D-n`) mà không tóm tắt nội dung
- **Phạm vi ảnh hưởng:** `§1` dòng 15–23, `§2.2` dòng 49, `§4.3(4)` dòng 153, `§9–10` dòng 321–326, `PROMPT` dòng 419, 432, 435, 469.
- **Mô tả & Lý do:** Tài liệu yêu cầu người thực thi kiểm tra theo *"điều kiện 'đang chờ' `QĐ-117k`"* (dòng 435), tham chiếu mẫu *"test `MF-3`"* (dòng 376), dựa vào *"luồng hết hạn (`SBF-03`)"* (dòng 153), loại trừ *"BL-#15, #16, #58, #87"* và *"T-04b"* (dòng 23, 321), hoặc ghi *"D-n cần Owner"* (dòng 432) — nhưng không hề có chú thích nội dung hoặc định nghĩa quy ước cho các mã này trong tài liệu.
- **Đề xuất làm rõ:** Tóm tắt ngắn trong ngoặc đơn ý nghĩa của từng mã được nhắc (`QĐ-117k`, `MF-3`, `SBF-03`, `D-n`, các mã `BL-#xx` ngoài phạm vi) để tài liệu tự đủ nghĩa khi đọc độc lập.

---

### 🟢 Nit

1. **Số lượng hạng mục trong câu dẫn §1 và phạm vi QĐ-137 ở §10 chưa được cập nhật lên bản 1.2:**
   - **Vị trí:** `## 1. Mục tiêu` (dòng 11) và `## 10. Việc đi kèm` (dòng 325).
   - **Chi tiết:** Dòng 11 viết *"sửa bốn chỗ hội đồng chỉ ra và một tham số"* (tương ứng 5 việc A–E của bản 1.0/1.1), nhưng bảng bên dưới đã có **6 dòng** (thêm F). Dòng 325 viết *"Ghi `QĐ-137` (`D12-1 → D12-5`)"* nhưng không liệt kê `D12-21 → D12-23` và `D12-39` đã bổ sung ở bản 1.2.
2. **Đánh số tiểu mục và mã kiểm thử bị đảo/nhảy thứ tự:**
   - **Vị trí:** `§2.2` (dòng 56: `C-9` đặt sau `C-13`), `§4` (dòng 177–196: `4.5` → `4.7` → `4.8` → `4.6`), `§6` (dòng 248–281: `VD-26a` đứng trước `VD-26`, `VD-45 → VD-50` đứng trước `VD-42 → VD-44`).
   - **Chi tiết:** Nên sắp xếp lại thứ tự tăng dần để người đọc dễ dò tìm chéo.
3. **Phân bổ test giữa §8 và PLAN (T1, T4) chưa khớp hoàn toàn:**
   - **Vị trí:** `## 8. Kiểm thử` (dòng 314–316) so với `T1` (dòng 350–351) và `T4` (dòng 376).
   - **Chi tiết:** `§8` chưa liệt kê unit spec của `T1` (`VD-42 → VD-44`), còn `T4` dòng 376 chỉ ghi `VD-1 → VD-3` trong khi `§8` ghi thêm `VD-4, VD-6, VD-7, VD-45, VD-46`.
4. **Dùng lẫn lộn tên vai trò tiếng Việt và mã role tiếng Anh:**
   - **Vị trí:** `§2.2` (dòng 51), `§4.1(4)` (dòng 112), `§4.2(3)` (dòng 126), `VD-17` (dòng 238), `VD-45` (dòng 271).
   - **Chi tiết:** Các cặp *"trưởng phòng"* / `MANAGER`, *"Người duyệt chi"* / `SPENDING_APPROVER`, *"Finance"* / `FINANCE`, *"hàng việc IT"* / `IT Admin` nên được đồng nhất hoặc chú thích tương đương ngay lần đầu xuất hiện.
5. **Thiếu nhắc việc đánh dấu `deprecated` cho `longTerm` ở OpenAPI trong T2:**
   - **Vị trí:** `§4.3(1b)` (dòng 136) so với `T2` (dòng 360).
   - **Chi tiết:** `§4.3(1b)` yêu cầu giữ trường `longTerm` và đánh dấu `deprecated`, nhưng `T2` dòng 360 chỉ nhắc cập nhật mô tả `termMonthsSchema`.
   - **Đề xuất:** Thêm dòng cập nhật schema/OpenAPI của `longTerm` vào T2.

---

## Bảng thuật ngữ / mã viết tắt chưa được định nghĩa trong tài liệu

| Thuật ngữ / Mã | Dòng xuất hiện tiêu biểu | Ghi chú mức độ thiếu ngữ cảnh trong tài liệu |
| --- | --- | --- |
| `Đ1`, `Đ1b`, `Đ7`, `Đ8`, `pha A` | 3, 5, 23, 321, 326, 417 | Các đợt/pha triển khai công việc; không giải thích phạm vi từng đợt. |
| `T-01`, `T-02`, `T-03`, `T-04`, `T-04b`, `T-04c`, `NEW-01` | 3, 113, 321 | Mã góp ý hội đồng hoặc mã ca kiểm chéo; chỉ `T-04c` được mô tả ở dòng 113. |
| `FB-04`, `FB-05`, `FB-06`, `FB-07`, `FB-11`, `FB-19`, `FB-20` | 5, 15–20, 54–55, 177, 184 | Mã góp ý từ bảng xlsx ngoài tài liệu; chỉ có mô tả tóm tắt gián tiếp ở bảng §1. |
| `BL-#15`, `#16`, `#58`, `#87` | 23, 321 | Các mã nợ backlog được loại khỏi phạm vi nhưng không nêu nội dung. |
| `D12-1`..`D12-5`, `D12-3b`, `D12-21`..`D12-23`, `D12-39` | 5, 15–20, 54–55, 417 | Mã quyết định ngày 12/12; `D12-22`, `D12-23` không tách rõ từng mã, `D12-39` chỉ nhắc vắn tắt. |
| `QĐ-111as`, `QĐ-117k`, `QĐ-137` | 49, 170, 325, 435 | Mã quyết định nghiệp vụ; `QĐ-117k` không giải thích điều kiện là gì (`QĐ-103` có chú thích ở dòng 216). |
| `FR-2.8`, `FR-5.15…`, `MF-2`, `MF-3`, `MF-4`, `SBF-03` | 51, 153, 325, 376 | Mã yêu cầu/luồng nghiệp vụ (`MF-2` có mở ngoặc "nghỉ việc", `SBF-03` "luồng hết hạn", còn lại không giải thích). |
| `K1` (tháng / năm / 12 tháng), `K2`, `K4`, `K5` | 34, 47, 85, 102, 134–135, 224–225, 243–245 | Các loại/gói cấp quyền phần mềm; không có bảng định nghĩa sự khác nhau giữa các mã. |
| `BM-10` | 18, 33, 36, 90 | Mã biểu mẫu Excel đề xuất ngân sách; không giải thích tên đầy đủ hay vai trò trong quy trình lập ngân sách. |
| `Cost Center` vs `phòng` | 55, 118, 126–129, 166, 238 | Không định nghĩa và không rõ quan hệ 1–1 hay 1–N với "phòng". |
| `seat`, `seat-tháng` | 36, 52, 91, 201 | Đơn vị cấp phép và tính chi phí; không định nghĩa công thức `seat-tháng`. |
| `cam kết`, `giữ tiền`, `trả tiền`, `lượt 01/01`, `kho dùng chung` | 16, 19, 62, 79–80, 153, 201 | Khái niệm tài chính nội bộ của dự án; giả định người đọc đã hiểu cơ chế vận hành sẵn. |
| `GRANT`, `GROUP_GRANT`, `RENEWAL`, `AWAITING_EXECUTION`, `COMPLETED`, `SPEND_APPROVAL`, `AWAITING_SPEND_SUBMISSION`, `USES_RESERVE`, `WAITING`, `EXECUTING`, `NOT_APPLICABLE` | 87, 123, 146, 180, 221, 244, 251, 272 | Các giá trị enum loại Request và trạng thái xử lý/cấp quyền/kiểm ngân sách không có bảng giải thích vòng đời. |
| `FINANCE`, `SPENDING_APPROVER`, `MANAGER`, `IT Admin`, `Super Admin` | 95, 112, 126, 238 | Các vai trò hệ thống; chưa đối chiếu rõ ràng với tên tiếng Việt dùng xen kẽ ("trưởng phòng", "Người duyệt chi"). |
| `D-n` / `D-n cần Owner` | 419, 432, 469 | Quy ước mã báo cáo điểm cần Owner quyết định hoặc điểm sai lệch; không định nghĩa chữ `D` là gì và mẫu ghi chú ra sao. |
| `ADR-0019` | 412 | Quyết định kiến trúc được yêu cầu đọc trước (chỉ `ADR-0016` có mở ngoặc giải thích ở dòng 121). |
| `bugsBE`, `Neon`, `VPS` | 7, 19, 334, 402 | Tên bảng theo dõi bug nội bộ, tên coder/agent thực hiện và môi trường DB đối chiếu. |
