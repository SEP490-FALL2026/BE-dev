# Shared demo v5

Bộ dữ liệu demo duy nhất của lệnh `seed` (redesign W8). Nguồn thiết kế: `docs/reviews/redesign-w8-2026-12-01/SEED-TABLE.md` (bảng) và `SPEC` cùng thư mục. Thay hoàn toàn `shared-demo-v4`; ánh xạ mã người
v4 → v5 nằm ở [V4-V5-MAPPING.md](V4-V5-MAPPING.md). Mọi bản ghi đi qua HTTP API đúng vai (Super Admin, Finance, IT Admin, trưởng phòng, Người duyệt chi, nhân viên); không có SQL vào bảng nghiệp vụ.

Ngày của dataset tính **tương đối theo ngày chạy**, nên chạy hôm nào cũng ra đúng các trạng thái dưới đây. Số đếm thật đo ngày 01/12/2026 (thứ Ba); trạng thái và số lượng không phụ thuộc ngày, riêng các
số tiền của ngân sách chặt (DES, FIN) được tính lại theo ngày chạy (`tightPlanFor` trong `steps/budget-targets.ts`).

## Cài đặt

| Organization                       | Start department | Super Admin | Login                        |
| ---------------------------------- | ---------------- | ----------- | ---------------------------- |
| Công ty Cổ phần Công nghệ Sao Việt | ADMIN            | NV-SA       | system.admin@saoviet.example |

Super Admin đăng nhập bằng `--super-admin-email` (mặc định email trên) và `SEED_SUPER_ADMIN_PASSWORD`; mọi tài khoản demo khác dùng `SEED_DEMO_ACCOUNT_PASSWORD`.

## Phòng ban (4, phẳng)

| Code | Name                      | Head    | IT Admin | Cost Center | Vai trong demo                                                                       |
| ---- | ------------------------- | ------- | -------- | ----------- | ------------------------------------------------------------------------------------ |
| ENG  | Phòng Kỹ thuật            | NV-ENGH | NV-ITA1  | CC-ENG      | Phần lớn Request MF-1, nhóm G01–G03, nghỉ đột ngột (NV-ENG4)                         |
| DES  | Phòng Thiết kế            | NV-DESH | NV-ITA2  | CC-DES      | Ngân sách chặt (dùng dự phòng, bị chặn), dữ liệu MF-5                                |
| FIN  | Phòng Tài chính - Kế toán | NV-FINH | NV-ITA2  | CC-FIN      | Finance (NV-FIN1); ngân sách chặt; nhận NV-DES4 điều chuyển                          |
| ITO  | Phòng Công nghệ thông tin | -       | NV-ITA3  | CC-ITO      | **Không có trưởng phòng**: Request chờ ở `WAITING_CONTROLLED`; ngân sách từ baseline |

## Người và tài khoản (18 người + Super Admin = 19 nhân viên)

NV-CEO (Người duyệt chi), NV-FINH, NV-FIN1, NV-FIN2, NV-ENGH, NV-ENG1…NV-ENG5, NV-DESH, NV-DES1…NV-DES4, NV-ITA1, NV-ITA2, NV-ITA3. Email giữ nguyên từ v4 cho mọi người còn tồn tại.

- NV-ENG5: tài khoản bị khóa (`lockedInDemo`), kịch bản BM-09.
- NV-DES4: điều chuyển DES → FIN hiệu lực ngày mai; không có tài khoản, lời mời chưa kích hoạt.
- NV-ENG4: nghỉ đột ngột, 3 tác vụ thu hồi mở (Figma, GitHub, ChatGPT Plus), 3 Request chờ bị IT Admin đóng `CANCELLED`.
- NV-DES3, NV-ITA3 nghỉ có báo trước, ngày làm việc cuối là ngày làm việc thứ 3 kể từ D0; NV-FIN2 là ngày làm việc thứ 10 (`lastDayInWorkingDays: 10`, đang bàn giao).
- NV-DES4 mang tên "Nguyễn Anh Khôi" (email `khoi.nguyen@` như v4) thay cho "Đặng Quốc Huy" của SEED-TABLE §1 (D-1, Owner đã duyệt).

## Catalog và ghế

11 ứng dụng đang dùng, 14 gói, 10 thuê bao, 2 lô giấy phép, cộng một ứng dụng đã ngừng dùng ngoài 11 (Skype for Business, một gói, không thuê bao, không ghế; `catalog.retirement`). Thuê bao theo tháng kết thúc không sớm hơn `max(30/12, D0+45)` (kho khóa Office K4: 8 khóa, mỗi khóa tối đa 30 kích hoạt). Ghế nền theo thuê bao: M365 8, GWS 4, Slack 4, Zoom 6, Figma 5, Canva 2, GitHub 4, Adobe 2,
Jira 4, ChatGPT 1 (`seats.ts`). Giá tham chiếu cho gói thiếu giá bởi `withReferencePrices` (`catalog-kit.ts`).

## Ngân sách

Năm hiện tại: 4 phiên bản `APPROVED` (ENG, DES, FIN từ đề xuất; ITO từ baseline `BASELINE_NO_PROPOSAL` vì không có trưởng phòng). Năm sau (kỳ đã khóa): ENG đề xuất `SUBMITTED`, FIN và ITO phiên bản `SENT`.
Năm sau nữa (kỳ còn mở): DES đề xuất `RETURNED` để trưởng phòng sửa và gửi lại được (đề xuất chỉ gửi lại khi kỳ còn mở). Điều chỉnh ngân sách trong năm (SBF-11, kỳ năm hiện tại đã khóa): bổ sung cho ENG chờ Người duyệt chi (`PENDING`), chuyển ENG → DES đã duyệt (`APPROVED`).
DES và FIN đặt `tight: true`: base và dự phòng tính lại theo ngày chạy để các Request lần lượt đạt kết quả kiểm ngân sách đã định (`WITHIN_BASE`, `USES_RESERVE`, `BLOCKED`).

## Request (MF-1)

47 Request đơn lẻ, 3 Request nhóm, 3 phiếu (`request-tickets`, 6 mục), 3 bản nháp (2 đơn lẻ, 1 nhóm). Mã `[W8-Rnn]` / `[W8-Gnn]` nằm ở đầu lý do hoặc mục đích.

| Trạng thái đơn lẻ                 | Số lượng                                      | Trạng thái nhóm             | Số lượng |
| --------------------------------- | --------------------------------------------- | --------------------------- | -------- |
| `AWAITING_REQUESTER_REVISION`     | 3                                             | `COMPLETED`                 | 1        |
| `PENDING`                         | 3                                             | `AWAITING_SPEND_SUBMISSION` | 1        |
| `WAITING_CONTROLLED`              | 3                                             | `AWAITING_SPEND_DECISION`   | 1        |
| `AWAITING_IT_ASSESSMENT`          | 2                                             |                             |          |
| `IT_REJECTED`                     | 2                                             |                             |          |
| `AWAITING_SPEND_SUBMISSION`       | 7 (hàng chờ 3, `USES_RESERVE` 2, `BLOCKED` 2) |                             |          |
| `AWAITING_SPEND_DECISION`         | 3                                             |                             |          |
| `AWAITING_EXECUTION`              | 5                                             |                             |          |
| `EXECUTING`                       | 2                                             |                             |          |
| `COMPLETED`                       | 8                                             |                             |          |
| `REJECTED`, `WITHDRAWN`, `FAILED` | 2 mỗi loại                                    |                             |          |
| `CANCELLED`                       | 3                                             |                             |          |

Audit ghi đè cross-check chính sách: 5 (`ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`); số này phụ thuộc thứ tự Request và ghế đang giữ (API từ chối trả lời NO, nên người giữ gói cùng nhóm chỉ duyệt được bằng YES kèm xác nhận).

## Thiết bị, dịch vụ, hoàn trả, gia hạn

9 thiết bị, 4 kích hoạt khóa Office, 2 tác vụ trả máy mở, 1 yêu cầu dừng `OPEN`. Báo lỗi SaaS: `NEW` 2, `IN_PROGRESS` 1, `WAITING_PROVIDER` 1, `RESOLVED` 1. Hoàn trả: `AWAITING_REVOCATION` 2, `COMPLETED` 1.
Gia hạn: Zoom `OUTCOME_RECORDED` (nhà cung cấp từ chối).

## Usage, nghỉ việc, điều chuyển, BM-09

5 nguồn usage (Figma, Canva, Adobe, Jira, GitHub cũ); khuyến nghị G3 ×2, G4 ×3, G2 ×3; quyết định ghế ma: NV-FINH·Figma thu hồi (ân hạn 7 ngày), NV-FIN1·Jira miễn 90 ngày. BM-09: `PENDING_VERIFICATION` 1,
`RECORDED` 1, `REJECTED` 1; đề xuất danh sách phần mềm: `PENDING` 2, `ACCEPTED` 2, `REJECTED` 1; bàn giao IT chưa xác nhận 1; xác nhận chính sách: 13 tài khoản đã đọc, NV-ENG1 và NV-DES1 còn chờ.

## Không dựng được qua API

Xem `docs/reviews/redesign-w8-2026-12-01/OVERNIGHT-DECISIONS-w8-seed.md` (D-20, D-24, D-27, D-29, D-33 trở đi và các mục liên quan):

- R36: Request của ENG1 cho gói Office gắn máy (`DEVICE_KEY`) bị `PLAN_BOUND_TO_DEVICE`; khóa Office chạy bằng kích hoạt thiết bị. R46, R47: không có đường API tới `AWAITING_IT_CLOSE` cho Request đơn lẻ (người gửi chỉ rút trước quyết định đầu, `WITHDRAWAL_AFTER_DECISION`); chỉ **dòng** của Request nhóm có trạng thái này.
- `BASELINE_NO_HEAD` không do API nào ghi (kể cả job hạn nộp): dùng `BASELINE_NO_PROPOSAL`. Nguồn usage cho ứng dụng giao tiếp (Slack, Zoom): `USAGE_SOURCE.COMMUNICATION_APP`. Tác vụ `RETRY_SCHEDULED` chỉ do bộ kết nối. Gia hạn `PROPOSED`/`DECIDED` là luật cũ (chỉ `OUTCOME_RECORDED`).
- Điều chỉnh ngân sách SBF-11 không còn trạng thái `DRAFT` (xin là gửi), nên "DRAFT, SENT" của SEED-TABLE §3.9 thành `PENDING` (ENG) và `APPROVED` (ENG → DES).
- Còn thiếu so với SEED-TABLE, **chưa** dựng (không im lặng): đèn kỳ chốt ENG/DES/FIN/ITO (bước `demo.budget-reviews` chờ hóa đơn của S4); phiên bản `CHANGES_REQUESTED` lịch sử của năm hiện hành (sau khi phiên bản năm đã `APPROVED` không còn tạo thêm được phiên bản cũ; `REJECTED` đã bỏ, QĐ-111ad); hợp đồng PDF, hóa đơn W8-INV-01…10, thẻ phân tích và dữ liệu AI (S4, chờ A3S trên `int`).

## Chạy

Xem [seed guide](../../../../../docs/guides/seed.md). Lệnh thường dùng: `pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <tên database>`, rồi `--continue` (mong đợi exit 2: không còn gì để làm).
