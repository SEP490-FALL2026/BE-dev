# Quyết định Owner 12/12/2026 — đợt Đ1 (số liệu khớp)

> Quyết định của Owner trong chat điều phối 12/12/2026, chưa phải xác nhận GVHD/hội đồng. Ghi vào sổ `QĐ` (Docs `Decisions/project-decisions.md`)
> khi viết SPEC Đ1. Mã câu hỏi theo [TONG-HOP-VIEC.md §5](../../backlog/TONG-HOP-VIEC.md#5-câu-hỏi-owner-phải-chốt-theo-thứ-tự-đợt).

| Mã | Câu hỏi | Owner chọn | Ghi chú |
| --- | --- | --- | --- |
| D12-1 (Q-1) | Màn xem trước và lịch sử điều chuyển hiện tiền trả về phòng cũ thế nào | **Cả hai màn hiện đủ 3 dòng**: hủy Request chưa cấp · trả phần tháng chưa dùng của phần mềm đang dùng · tổng. Xem trước dùng đúng phép tính lúc điều chuyển hiệu lực | Owner: "do BE trả chưa đủ nên FE show sai". Ca thật Hoàng Văn Em: 1.000.000 + 1.013.710 = 2.013.710đ |
| D12-2 (Q-2) | Cam kết chuyển sang năm sau | **Hệ thống tự tính, khóa không cho nhập tay, tách khoản đang chờ duyệt chi** thành dòng riêng (chưa tính, tự cộng khi được duyệt); màn đối chiếu chỉ đọc liệt kê từng Request | Giải thích ở mục 2 bên dưới (Owner hỏi lại cách tính) |
| D12-3 (Q-3) | Bỏ "Dùng lâu dài" | **Bỏ ở mọi luồng có ô thời hạn**: Request cá nhân, Request nhóm, IT đánh giá Request, Request tiếp tục sử dụng, mẫu BM-10, chữ AI phân tích, seed. Người gửi chọn 1–12 tháng, mặc định = số tháng còn lại tới 31/12 của năm tài chính; dùng tiếp ⟹ Request tiếp tục sử dụng | Owner: thầy nói không nên có "lâu dài" vì khó kiểm soát. **Không đổi:** `K4` mua đứt (khóa vĩnh viễn), ngày kết thúc thuê bao với hãng |
| D12-3b | Quyền đang chạy không hạn (dữ liệu cũ, ~50 Request trên VPS) | **Migration gán hạn 31/12 của năm tài chính đang chạy**, tính lại tổng tiền theo số tháng đó | Seed cũng làm lại |
| D12-4 (Q-4) | Đọc Excel dự toán BM-10 | **Đọc file theo mẫu hệ thống phát, hiện bảng lên màn; lệch thì chặn gửi**: thành tiền dòng = seat × đơn giá × tháng, Tổng = cộng các dòng, Tổng = số đề nghị gõ tay; báo đúng dòng lệch; file sai mẫu ⟹ báo lỗi mẫu; file vẫn lưu làm minh chứng | |
| D12-5 (Q-5) | Trần dự phòng kho dùng chung | **Chặn 30 %, cảnh báo 10 %** trần ngân sách năm | Chỉ đổi mặc định `SHARED_POOL_RESERVE_CAP_PERCENT` 25 ⟹ 30 (định nghĩa tham số + seed) |
| D12-6 | Sắp lại BE `docs/reviews/` | **Gộp theo loại + README**: `backlog/`, `coordinator/<ngày>/`, `redesign/<đợt>/`, `packages/`, `audits/`, `foundation-oct/` | Sửa mọi link bằng script, kiểm 0 link gãy |
| D12-7 | Ai sửa đường dẫn trong 8 tệp cấu hình/test khi dời `docs/reviews/` | **Ngoại lệ một lần: điều phối sửa luôn** (chỉ chuỗi đường dẫn: `.gitattributes`, `.prettierignore`, `package.json` `rules:format`, `rules-check.config.json`, `ai-contract-v2.types.spec.ts`, `openapi-export.http-spec.ts`, 2 comment test flow) | Kiểm cục bộ: `rules:check` 0 lỗi, `rules:format` sạch, 2 test liên quan xanh; Owner review PR |

## 2. Cam kết chuyển năm — cách hệ thống tính (trả lời câu Owner hỏi lại ở Q-2)

**Cam kết** là tiền hệ thống *giữ chỗ* trong ngân sách phòng khi Người duyệt chi duyệt một Request. Một khoản cam kết đi theo ba ngả:

| Ngả | Nghĩa | Ví dụ |
| --- | --- | --- |
| **Đã dùng** (`applied`) | Tháng đã chạy được ghi thành thực chi (seat-tháng hoặc hóa đơn đã xác nhận) | Seat dùng hết tháng 7 ⟹ tiền tháng 7 thành thực chi |
| **Đã giải phóng** (`released`) | Tiền giữ chỗ được **trả lại** ngân sách phòng vì không còn dùng: Request bị hủy, quyền bị thu hồi sớm, người chuyển phòng | Em chuyển phòng ⟹ 1.013.710đ phần tháng chưa dùng trả về phòng cũ |
| **Còn giữ** | Phần chưa tới tháng dùng | Các tháng còn lại tới hết thời hạn |

*Lưu ý cách nói khi demo:* "đã giải phóng" là tiền **trả lại** ngân sách (không bị chi), không phải tiền đã chi trả. Tiền đã chi là "đã dùng/thực chi".

**Chuyển năm:** khi duyệt, hệ thống tách thời hạn theo **tháng bắt đầu nằm ở năm nào** (`src/core/term-limit.ts`, mỗi tháng tính trọn). Phần tháng thuộc năm nay
giữ trong ngân sách năm nay (`amount_minor`); phần tháng thuộc năm sau thành **cam kết chuyển sang năm sau** (`next_year_amount_minor`).

Ví dụ Owner hỏi: Request **9 tháng**, bắt đầu dùng **15/06/2026**, giá 1.000.000đ/tháng.

| Tháng bắt đầu | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 01/2027 | 02/2027 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thuộc năm | 2026 | 2026 | 2026 | 2026 | 2026 | 2026 | 2026 | 2027 | 2027 |

⟹ năm 2026 giữ **7.000.000đ** (7 tháng), cam kết chuyển sang 2027 **2.000.000đ** (2 tháng). Hệ thống đã tính trước con số 2.000.000đ ngay lúc duyệt.
Khi Finance lập ngân sách 2027, số chuyển năm của phòng = tổng các phần "năm sau" của mọi Request **đã duyệt chi**. Theo D12-2: số này hệ thống tự tính,
Finance không sửa được, ngân sách gốc 2027 của phòng không được thấp hơn nó; Request **đang chờ duyệt chi** hiện riêng ("đang chờ, chưa tính") và
chỉ cộng vào khi được duyệt.

Số trên VPS 12/12: phần năm sau của Request đã cấp = **62.005.000đ** (con số "62 triệu" hội đồng thấy), của Request đang chờ Người duyệt chi =
**54.996.000đ** (gần "55.036.000đ" trong biên bản — dữ liệu đổi sau demo). Hội đồng thấy hai số mà không có giải thích ⟹ D12-2 tách dòng và thêm màn đối chiếu.

Với "Dùng lâu dài" (trước D12-3): phần năm sau luôn tính đủ 12 tháng giá tháng ⟹ số chuyển năm phình ra và tổng tiền "chưa tính được" — một lý do nữa để bỏ.

## 3. Lượt 2 (12/12/2026) — chốt mọi lựa chọn còn lại của Đợt 1 và gói dọn code

Owner yêu cầu từ nay **không** có lựa chọn nào do điều phối tự quyết: mọi QĐ/câu hỏi (cả lựa chọn kỹ thuật) phải review, verify rồi đưa Owner chọn.

| Mã | Câu hỏi | Owner chọn |
| --- | --- | --- |
| D12-8 | Thứ tự gói | Đợt 1 code trước; kiểm kê code thừa song song (chỉ đọc); Neon dọn sau khi Đợt 1 merge |
| D12-9 | Giữ gì khi dọn code | Giữ **cả** SBF-07a (hồ sơ ngoài quy trình) **và** nguồn `COLLECTOR_UNLISTED` (Shadow IT từ bộ thu thập), **và** hồ sơ thuế nhà cung cấp của Finance. **Seed không sinh dữ liệu** cho các luồng này; điều phối phải verify ảnh hưởng (dù nhỏ) nếu để code chạy mà không có dữ liệu, rồi đưa phương án |
| D12-10 | "Ẩn khỏi phạm vi" | Chỉ ẩn trong tài liệu (BRD, phạm vi, tài liệu API cho FE); code và route giữ nguyên |
| D12-11 (C-1) | Chặn chuyển năm so gì | Tổng cơ sở + dự phòng; chặn, báo số thiếu |
| D12-12 (C-2) | Khi nào chặn | Chỉ khi Finance ghi phiên bản |
| D12-13 (C-3) | Khoản đang chờ | Phần năm sau đã lưu lúc định giá của Request đang chờ (định nghĩa "đang chờ" của kiểm ngân sách) |
| D12-14 (C-4, C-5) | Số tháng | Chỉ nhập 1–12; trống ⟹ `13 − tháng bắt đầu`; bỏ `longTerm` của Request tiếp tục sử dụng; dùng mã có sẵn `TERM_LONG_TERM_NOT_ALLOWED` |
| D12-15 (C-6) | BM-10 | Đúng một tệp; lưu bản đọc (cột JSON) |
| D12-16 (C-7) | Lịch sử điều chuyển cũ | Dòng thiếu hiện "—" |
| D12-17 (C-8) | API Đợt 1 | Có danh sách đối chiếu chuyển năm (Finance, Người duyệt chi mọi phòng; trưởng phòng phòng mình); có route xem trước BM-10; **bỏ** trường cũ `commitmentToRelease`/`commitmentsReleased` của điều chuyển, chỉ còn `moneyBack` |
| D12-18 (C-9) | Nguyên tắc API | SOLID: route mới một việc; không nhồi luồng vào route nhiều luồng (API nộp hóa đơn sẽ tách sau, trước đó sửa lỗi nghiệp vụ và rà lại luồng workspace, gói) |
| D12-19 (C-10) | Đọc BM-10 | Nhận số có dấu ngăn nghìn; công thức lấy giá trị đã tính, thiếu thì tự tính; dòng trống là lỗi; số tháng 1–12; seat vượt số người phòng chỉ cảnh báo |
| D12-20 (C-11) | Migration "lâu dài" cũ | Số tháng tính từ ngày cấp, chưa cấp thì ngày gửi; quyền kết thúc 31/12 năm nay |
| D12-21 | FB-19 sửa thế nào | Xem trước điều chuyển hiện trạng thái cấp quyền từng Request theo chữ của hàng việc IT (Chờ cấp / Đang cấp / Chưa duyệt) + dòng tóm tắt (SPEC 1.2 §4.7) |
| D12-22 | FB-07 khoản chờ duyệt chi khi ban hành ngân sách năm sau | **Chặn** khi còn Request chờ Người duyệt chi có phần tiền rơi vào năm của phiên bản |
| D12-23 | Chặn ở bước nào | Finance **gửi** phiên bản và Finance **ký ban hành** |
| D12-24 | Mã chuẩn góp ý review 3 | PDF biên bản là nguồn chính thức; xlsx `FB-01 … FB-30` là mã việc; tệp `danh-sach-chinh-sua-he-thong.md` không dùng |
| D12-25 | Câu PDF "phòng nhận ngân sách sẽ xác nhận ngân sách nhận" | Mô tả luồng nhóm demo; điều phối kiểm code xem có đúng |

## 4. Lượt 4 (12/12/2026) — gói dọn code và tên hội đồng

| Mã | Câu hỏi | Owner chọn |
| --- | --- | --- |
| D12-26 | 19 loại thông báo không nơi phát | Xóa 15; giữ `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`, `HANDOVER_CONFIRMATION_DUE/OVERDUE` và ghi nợ kiểm luật |
| D12-27 | Audit + câu lỗi | Xóa 4 hành động audit không nơi ghi; xóa 7 câu lỗi không mã dùng; **không** thêm audit đổi/đặt lại mật khẩu ⟹ xóa luôn `APP_USER.PASSWORD_CHANGED`, `APP_USER.PASSWORD_RESET` khỏi danh mục |
| D12-28 | Luồng/route đã nghỉ | Xóa route duyệt điều chỉnh + nhánh 3 kiểu cũ; xóa nợ 7 ngày (`debt`); xóa `loginEmail`; xóa `RE_EXECUTION` |
| D12-29 | Trạng thái ma + export | Xóa `AWAITING_FINANCE_REVIEW`/`AWAITING_BUDGET` kèm migration enum (lượt 2); xóa 36 export chết; xử 29 export chỉ test dùng (Neon đọc từng mục) |
| D12-30 | Song song với Đợt 1 | Chia tệp: gói dọn không sửa tệp Đợt 1 sửa (mục trong đó để lượt 2); gói merge sau thì rebase và sinh lại `openapi.json` |
| D12-31 | Lựa chọn `OUT_OF_PROCESS` ở hàng đợi SBF-08 | FE ẩn, BE giữ |
| D12-32 | Khối thuế ước tính khi không có hồ sơ thuế | FE ẩn khối `taxEstimate`, BE giữ |
| D12-33 | "Phòng nhận ngân sách xác nhận ngân sách nhận" (PDF) | Không thêm bước; sửa lời trình bày (code không có bước này, BRD không có luật) |
| D12-34 | Tên hội đồng | Thầy 1 = Chủ tịch Thầy Đặng Ngọc Minh Đức; Thầy 2 = Ủy viên Thầy Lê Vũ Trường; Cô = Thư ký Cô Thân Thị Ngọc Vân |
| D12-35 | Tầng DB chết (14 bảng 0 dòng, ~30 cột, ~17 giá trị enum không code nào dùng) | Xóa hết ở lượt 2 dọn code (sau Đợt 1 merge), mỗi nhóm luồng một migration, kiểm lại 0 dòng/không tham chiếu trước khi xóa |
| D12-36 | Lớp lỗi không ném, tệp mồ côi, tham số không tác dụng | Xóa 4 lớp lỗi, 2 tệp, 2 tham số (`ACTIVITY_WINDOW_MINUTES`, `FORECAST_ERROR_THRESHOLD_PERCENT`); phần trong vùng Đợt 1 để lượt 2 |
| D12-37 (Q-15) | Nhắc/thu lại lời mời nhà cung cấp chưa nhận (`QĐ-62j`, `QĐ-121f`, SD-19, BUG-04, TC-1005) | **Bỏ hẳn** (hệ thống không đọc được trạng thái chấp nhận từ hãng); xóa 2 tham số `INVITATION_*`; đóng SD-19/BL-#48; ghi QĐ mới ở Docs |
| D12-38 | Gói dọn code đủ chưa | Bổ sung quét tầng DB, lớp lỗi, tệp mồ côi, tham số (kiểm kê 0.4). Phần **đọc từng dòng** (nhánh không tới được bên trong hàm còn dùng) thuộc review Prompt 4 ở chat khác |
| D12-39 | Thứ tự hai gói | **Dọn code làm trước, Đợt 1 sau** (thay D12-8, D12-30): gộp lượt 1 + lượt 2 thành một gói (pha A), bỏ vùng cấm; Đợt 1 tách từ `dev` sau khi pha A merge |
| D12-40 | Xóa cột chết trên bảng còn dùng | **2 bước theo quy ước repo**: pha A đánh dấu `@ignore` (bản mới không đọc), pha B (PR riêng sau khi pha A deploy) `DROP COLUMN`; 14 bảng và giá trị enum xóa ở pha A; migration tự từ chối `P0001` khi còn dữ liệu |
| D12-41 | Cột chết có giá trị mặc định (`announced_at` 11 dòng `now()`, `override_years` 26 dòng `{}`) | Xóa cả hai; migration chỉ từ chối khi có dữ liệu thật |
| D12-42 | Đợt 9 (nợ để sau bảo vệ) | **Làm hết trước buổi bảo vệ lần 2**, không bỏ sót mục nào — bảo vệ là kết thúc dự án |
