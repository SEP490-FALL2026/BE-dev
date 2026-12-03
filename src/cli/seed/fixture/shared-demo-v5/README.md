# Shared demo v5

Bộ dữ liệu demo duy nhất của lệnh `seed` (redesign W8, công ty giả "Công ty Cổ phần Công nghệ Sao Việt"). Nguồn thiết kế: `docs/reviews/redesign-w8-2026-12-01/SEED-TABLE.md` (bảng), `SPEC` cùng thư mục; mọi quyết định tự chốt ở `OVERNIGHT-DECISIONS-w8-seed.md` (D-1 … D-n). Thay hoàn toàn `shared-demo-v4`; ánh xạ mã người v4 → v5 ở [V4-V5-MAPPING.md](V4-V5-MAPPING.md).

Mọi bản ghi đi qua **HTTP API đúng vai** (Super Admin, Finance, IT Admin, trưởng phòng, Người duyệt chi, nhân viên) hoặc qua đường hợp đồng `DemoAccountsApi` (tài khoản, khóa ngày chốt kỳ ngân sách, đánh dấu tháng đã đóng của `seat_month_runs`, lùi một ngày ngày bắt đầu xếp phòng của đúng một người `NV-ITO1` để điều chuyển hiệu lực hôm nay — audit `DEMO_DATASET.PLACEMENT_BACKDATED`); không có SQL vào bảng nghiệp vụ. Mọi ngày là `D0 ± k` theo ngày chạy seed (múi giờ tổ chức `Asia/Ho_Chi_Minh`), nên chạy hôm nào cũng ra đúng các trạng thái; số đo thật ghi dưới đây lấy ngày 01/12/2026 (thứ Ba). Danh tính, email, giá đều **hư cấu/mô phỏng**; không có phần mềm nội bộ (chỉ SaaS/phần mềm có giấy phép công ty mua).

## 1. Chạy và đăng nhập

- Local: `pnpm seed:local -- --fixture shared-demo-v5 --confirm-reset <tên database>` (hoặc `pnpm seed:reset -- --fixture shared-demo-v5` khi `.env.seed.local` có `ENVIRONMENT=LOCAL_TEST`), rồi `--continue` để kiểm: **exit 2** nghĩa là không còn gì để ghi (đo cùng ngày và ngày kế tiếp D0+1, kể cả qua nửa đêm). Hướng dẫn đầy đủ: [docs/guides/seed.md](../../../../../docs/guides/seed.md). Một lượt đầy đủ mất 5–7 phút trên máy local (có chờ bộ đọc hóa đơn, thẻ phân tích và job định tuyến hàng đợi ghost seat).
- **Đăng nhập:** Super Admin `system.admin@saoviet.example` với `SEED_SUPER_ADMIN_PASSWORD`; **mọi tài khoản demo khác** dùng email ở bảng §3 với `SEED_DEMO_ACCOUNT_PASSWORD` (cùng một mật khẩu cho 19 tài khoản). Mật khẩu do người chạy chọn, không nằm trong repo.
- **Dữ liệu 02/12/2026 chỉ có sau `seed:reset`** (hoặc `seed.sh` reset): Super Admin không phòng, `NV-ENG6`, `NV-ITO1`, ngân sách 2027 mới. **Không** `--continue` trên DB đã seed v5 trước đó (Super Admin còn trong `ADMIN`: bước ngừng `ADMIN` báo conflict "reset, không --continue").
- **Biến môi trường demo:** đặt `SEED_DEMO_FINANCE_EMAIL` (NV-FIN1, nhận OTP ký hóa đơn) và `SEED_DEMO_IT_EMAIL` (NV-ITA2) là hai hộp thư thật khác nhau, không dùng `+alias`; `MAIL_ALLOWED_RECIPIENTS` phải chứa cả hai. Hai biến chỉ đổi email của FIN1/ITA2, không đổi email lời mời DES4. Nếu demo kích hoạt DES4, Owner cần một hộp thư thật riêng chưa thuộc tài khoản khác và thêm vào allowlist; Super Admin đổi `workEmail` của DES4 qua `PATCH /employees/{id}` (login email tự theo), rồi gửi lại lời mời và kiểm tra nhận thư. Nút gửi lại chỉ gửi tới login email hiện tại, không nhận địa chỉ khác. Nếu chưa chuẩn bị hộp riêng, bỏ bước kích hoạt DES4 khỏi demo (PD1-06, việc vận hành của Owner).
- **Chạy `seed:reset` sáng ngày demo**, rồi `--continue` để kiểm không còn gì cần ghi (PD1-02). D0 là ngày seed, không phải ngày mở màn demo: ENG6 có hạn thu hồi D0+1 và hạn thu máy D0; DES4 điều chuyển hiệu lực D0+1, lời mời hết hạn sau 3 ngày; DES3/ITA3 bị chặn vào ngày làm việc thứ 3, ảnh hưởng R11/R16/R17 và R09; ITO1 hết ân hạn sau 5 ngày làm việc. Tỷ giá MANUAL chỉ phủ 10 ngày trước D0; nếu job VCB không đồng bộ, hóa đơn ngoại tệ sau hơn 7 ngày có thể báo `EXCHANGE_RATE_MISSING`. Không dùng dataset đã seed từ những ngày trước để kể trạng thái D0.
- **`originalPrice` của GitHub chỉ có sau `seed:reset`**: `--continue` không cập nhật thuê bao đã có. Giá ghế vẫn 100.000 VND; giá gốc đối chiếu hóa đơn là 3,75 USD. Hóa đơn Request VND trên `github-team` sẽ bị cờ `UNIT_PRICE`.
- Thẻ tìm lại: lý do/mục đích của Request bắt đầu bằng `[W8-Rnn]` (đơn lẻ), `[W8-Gnn]` (nhóm), `[W8-Dnn]` (nháp); hóa đơn `W8-INV-nn`; hợp đồng `W8-HD-…`; nguồn usage `[W8] …`.

## 2. Tổ chức (4 phòng nghiệp vụ; phòng khởi đầu ADMIN đã ngừng dùng)

| Mã    | Tên                                                 | Trưởng phòng        | IT Admin phụ trách                       | Cost Center | Vai trong demo                                                              |
| ----- | --------------------------------------------------- | ------------------- | ---------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| ENG   | Phòng Kỹ thuật                                      | NV-ENGH             | NV-ITA1                                  | CC-ENG      | phần lớn Request MF-1, nhóm G01–G04, nghỉ đột ngột (NV-ENG4 đã xử lý một phần, NV-ENG6 chưa ai xử lý), nhận NV-ITO1 điều chuyển |
| DES   | Phòng Thiết kế                                      | NV-DESH             | NV-ITA2                                  | CC-DES      | ngân sách chặt (dùng dự phòng, bị chặn), đối chiếu cùng nhóm, dữ liệu MF-5  |
| FIN   | Phòng Tài chính - Kế toán                           | NV-FINH             | NV-ITA2                                  | CC-FIN      | Finance, Người duyệt chi; ngân sách chặt; nhận NV-DES4 điều chuyển          |
| ITO   | Phòng Công nghệ thông tin                           | **không có (cố ý)** | NV-ITA3 (sắp nghỉ, bàn giao cho NV-ITA1) | CC-ITO      | Request của IT Admin chờ ở `WAITING_CONTROLLED`; ngân sách dựng từ baseline; NV-ITO1 chuyển sang ENG |

Phòng khởi đầu `ADMIN — Quản trị hệ thống` do lệnh cài đặt tạo (`starting`, giữ đủ 5 audit cài đặt) rồi seed ngừng dùng bằng `POST /departments/{id}/deactivate`: `INACTIVE`, 0 thành viên, không còn trong `GET /department-warnings`; 5 phòng trong bảng `departments`, 4 đang hoạt động (dòng `COUNTS departments=4` của `seed check`). **Super Admin `NV-SA` không thuộc phòng nào** (`/me` trả `department = null`, `unplaced = true`): ngoại lệ dữ liệu demo (Owner 02/12/2026) so với `FR-8.7`; cài đặt thật qua `ops:bootstrap` vẫn xếp Super Admin vào phòng khởi đầu (`FR-9.8`), cờ chỉ lệnh seed truyền (tham số thứ ba của `InstallationApi.install`). `POST /employees/{id}/first-placements` với hồ sơ của chính Super Admin trả 403 `EMPLOYEE.SELF_CHANGE_FORBIDDEN`.

## 3. Người và tài khoản (20 người + Super Admin = 21 nhân viên; 16 tài khoản demo đăng nhập được cùng Super Admin; 3 không đăng nhập được: NV-ENG4 và NV-ENG6 bị chặn nghỉ đột ngột, NV-ENG5 bị khóa; 1 lời mời chưa kích hoạt)

Email = `<phần đầu>@saoviet.example`. Một vai mỗi tài khoản. Email giữ nguyên từ v4 cho mọi người còn tồn tại.

| Mã      | Họ tên            | Email đăng nhập                            | Vai                                 | Phòng | Vai trong demo                                                                                                        |
| ------- | ----------------- | ------------------------------------------ | ----------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------- |
| NV-SA   | Hệ thống Quản trị | `system.admin@`                            | SUPER_ADMIN                         | — (không phòng) | tổ chức, tài khoản, tham số, chính sách, audit, sự kiện nhân sự                                                       |
| NV-CEO  | Nguyễn Văn An     | `an.nguyen@`                               | SPENDING_APPROVER (Người duyệt chi) | FIN   | duyệt chi, quyết phiên bản ngân sách; không là bên của Request (D-2: thuộc FIN)                                       |
| NV-FINH | Phan Thị Ngọc     | `ngoc.phan@`                               | MANAGER (trưởng FIN)                | FIN   | duyệt nhu cầu FIN, ghế Figma không hoạt động 95 ngày                                                                  |
| NV-FIN1 | Trịnh Văn Phúc    | `phuc.trinh@`                              | FINANCE                             | FIN   | kỳ ngân sách, hóa đơn, đối soát; ghế Jira 65 ngày không dùng (miễn trừ)                                               |
| NV-FIN2 | Dương Thị Thảo    | `thao.duong@`                              | EMPLOYEE                            | FIN   | Request bị chặn ngân sách; **nghỉ việc có báo trước (ngày làm việc cuối thứ 10)**; trả ghế Slack                      |
| NV-ENGH | Lê Minh Cường     | `cuong.le@`                                | MANAGER (trưởng ENG)                | ENG   | duyệt nhu cầu, trình lô, Request nhóm, Request tự gửi một bước                                                        |
| NV-ENG1 | Phạm Thu Dung     | `dung.pham@`                               | EMPLOYEE                            | ENG   | phiếu T01, hoàn trả Slack, máy SV-LT-001; **chưa xác nhận chính sách**                                                |
| NV-ENG2 | Hoàng Văn Em      | `em.hoang@`                                | EMPLOYEE                            | ENG   | đối chiếu X2, hoàn trả Jira, ChatGPT Plus (K1), máy SV-LT-002                                                         |
| NV-ENG3 | Vũ Thị Giang      | `giang.vu@`                                | EMPLOYEE                            | ENG   | phiếu T02, đối chiếu X3 ở bước chi, M365 mới cấp                                                                      |
| NV-ENG4 | Lương Hoàng Phi   | `phi.luong@`                               | EMPLOYEE                            | ENG   | **nghỉ đột ngột hôm nay**: 3 tác vụ thu hồi mở, 3 Request chờ bị đóng `CANCELLED`                                     |
| NV-ENG6 | Đặng Minh Hải     | `hai.dang@`                                | EMPLOYEE                            | ENG   | **nghỉ đột ngột hôm nay, chưa ai xử lý** (`BLOCK_NOW`, hồ sơ `LEFT`): giữ Google Workspace (K2) và ChatGPT Plus (K1, R51), máy SV-NEW-0005; R52 chờ IT bị hệ thống đóng ở mốc chặn; **không đăng nhập được** |
| NV-ENG5 | Phạm Anh Tuấn     | `tuan.pham@`                               | EMPLOYEE                            | ENG   | **tài khoản bị khóa**; nghỉ dài (BM-09); ghế Jira chưa từng dùng (G3)                                                 |
| NV-DESH | Bùi Ngọc Khánh    | `khanh.bui@`                               | MANAGER (trưởng DES)                | DES   | xác nhận dự phòng, khuyến nghị MF-5 (DESH·M365 G4), nhóm G03                                                          |
| NV-DES1 | Đỗ Thị Lan        | `lan.do@`                                  | EMPLOYEE                            | DES   | đối chiếu X1, ghế Figma, máy SV-LT-003 chờ xác nhận; **chưa xác nhận chính sách**                                     |
| NV-DES2 | Ngô Văn Mạnh      | `manh.ngo@`                                | EMPLOYEE                            | DES   | đề xuất phần mềm mới, TERM lệch, bị chặn, máy hỏng SV-NEW-0003                                                        |
| NV-DES3 | Trương Thị Hoa    | `hoa.truong@`                              | EMPLOYEE                            | DES   | phiếu T03, duyệt kèm xác nhận đối chiếu; **nghỉ việc có báo trước (ngày làm việc thứ 3)**                             |
| NV-DES4 | Nguyễn Anh Khôi   | — (lời mời chưa kích hoạt, `khoi.nguyen@`) | —                                   | DES   | **điều chuyển DES → FIN hiệu lực D0+1** (`PENDING`; giữ một ghế Slack, ân hạn bắt đầu D0+1); không có Request nào; tên theo v4 (D-1, thay "Đặng Quốc Huy" của SEED-TABLE) |
| NV-ITO1 | Hồ Thị Yến        | `yen.ho@`                                  | EMPLOYEE                            | ITO → ENG | **điều chuyển đã hiệu lực hôm nay, đang ân hạn** (`IN_GRACE`): giữ Slack (có trong danh sách phần mềm ENG) và Canva (ngoài danh sách); R53 Jira ở ITO bị hệ thống đóng `SYSTEM_BENEFICIARY_TRANSFERRED`; `memberSince` = D0 − 1 (lùi một ngày xếp phòng, ngoại lệ dữ liệu demo) |
| NV-ITA1 | Lý Minh Quân      | `quan.ly@`                                 | IT_ADMIN                            | ITO   | IT phụ trách ENG; chủ thuê bao M365, GitHub, Jira, Slack, ChatGPT; nhận bàn giao                                      |
| NV-ITA2 | Mai Thị Rạng      | `rang.mai@`                                | IT_ADMIN                            | ITO   | IT phụ trách DES, FIN; thuê bao Figma, Canva, Adobe, Zoom; thẩm định phần mềm mới                                     |
| NV-ITA3 | Kim Văn Tú        | `tu.kim@`                                  | IT_ADMIN                            | ITO   | IT phụ trách ITO; **nghỉ việc ngày làm việc thứ 3**; chủ Google Workspace; bàn giao IT                                |

## 4. Danh mục: 10 ứng dụng SaaS, 13 gói, 10 thuê bao, 2 lô, 1 ứng dụng đã ngừng

Giá VND/ghế/tháng, làm tròn từ giá niêm yết công khai (không phải báo giá). Thuê bao đều **theo tháng**, bắt đầu 01/01 năm hiện hành, kết thúc không sớm hơn `max(30/12, D0+45)` (đo: 15/01/2027), ngày thanh toán D0+20 (Zoom D0+5, là thuê bao duy nhất đã tới điểm điều chỉnh để ghi kết quả SBF-20). "Giữ" là số ghế đã cấp lúc seed xong (ghế nền + Request đã cấp), đo 01/12/2026.

| Ứng dụng · Gói                              | Mã  | Kiểu                           | Giá                             | Mua | Giữ                  | IT phụ trách | Nhóm chức năng       |
| ------------------------------------------- | --- | ------------------------------ | ------------------------------- | --- | -------------------- | ------------ | -------------------- |
| Microsoft 365 · Business Standard           | P01 | K2                             | 320.000                         | 12  | 9                    | ITA1         | Văn phòng & cộng tác |
| Microsoft 365 · Office Home & Business 2024 | P02 | K4 `DEVICE_KEY`                | lô STOCK 8 × 3.500.000          | 8   | 4 khóa chạy trên máy | ITA1         | Văn phòng            |
| Microsoft 365 · Visio Standard 2024         | P03 | K4 `ACCOUNT`                   | lô STOCK 3 × 2.900.000          | 3   | 0 (kho khóa trống)   | ITA1         | Văn phòng            |
| Google Workspace · Business Standard        | P04 | K2                             | 360.000                         | 10  | 7    | ITA3         | Văn phòng            |
| Slack · Pro                                 | P05 | K2                             | 220.000                         | 10  | 8    | ITA1         | Liên lạc             |
| Zoom · Workplace Pro                        | P06 | K2                             | 400.000                         | 6   | 6 (**kho hết ghế**)  | ITA2         | Liên lạc             |
| Figma · Professional                        | P07 | K2 `MEMBERS`, xuất hóa đơn sau | 375.000                         | 8   | 6                    | ITA2         | Thiết kế & sáng tạo  |
| Canva · Teams                               | P08 | K2                             | 250.000                         | 6   | 5    | ITA2         | Thiết kế & sáng tạo  |
| GitHub · Team                               | P09 | K2                             | 100.000                         | 8   | 5                    | ITA1         | Lập trình & kỹ thuật |
| Adobe · Creative Cloud for teams (All Apps) | P10 | K2                             | 1.500.000                       | 4   | 3                    | ITA2         | Thiết kế & sáng tạo  |
| Jira · Standard                             | P11 | K2                             | 190.000                         | 8   | 6                    | ITA1         | Lập trình & kỹ thuật |
| ChatGPT · Team                              | P12 | K2                             | 625.000                         | 3   | 1                    | ITA1         | Trợ lý AI            |
| ChatGPT · Plus                              | P13 | K1 (cá nhân, không thuê bao)   | tham chiếu 500.000, xin 3 tháng | —   | 2 (ENG4, ENG6)             | —            | Trợ lý AI            |

- **Ứng dụng đã ngừng dùng** (ngoài 10): Skype for Business (một gói K2, không thuê bao, không ghế), IT đã `retire` (`catalog.retirement`).
- **Không seed phần mềm nội bộ** (Owner 02/12): đã bỏ Cổng Nhân sự Nội bộ (P14, K5); R27, R28, R50 chuyển sang gói SaaS (D-47).
- Ghế nền theo thuê bao (`seats.ts`): M365 8, GWS 5, Slack 5, Zoom 6, Figma 5, Canva 3, GitHub 4, Adobe 2, Jira 4, ChatGPT 1. Mọi ghế nền cấp lùi 130 ngày (lùi 5 ngày cho FIN1·Figma, bẫy "ghế mới").
- Hồ sơ admin ở nhà cung cấp (hai IT Admin) có cho mọi gói K2; Zoom cố ý **không có email công ty chủ workspace** (cờ `ownerAccountEmailMissing`).

## 5. Ngân sách

Cost Center nào cũng có phiên bản `APPROVED` của năm hiện hành (Y), trần năm 6,0 tỷ, dự phòng kho 300 triệu:

| Năm                        | Cost Center | Đề xuất / phiên bản                                                       | Số liệu (đo 01/12/2026)                                               |
| -------------------------- | ----------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Y (2026)                   | ENG         | `APPROVED`                                                                | 90.000.000                                                            |
| Y                          | DES         | `APPROVED`, **chặt**: base và dự phòng tính lại theo ngày chạy            | 13.890.000, dự phòng 6 % ⟹ R17, R18 dùng dự phòng, R20 bị chặn        |
| Y                          | FIN         | `APPROVED`, **chặt**                                                      | 10.850.000 ⟹ R19 bị chặn                                              |
| Y                          | ITO         | `APPROVED` từ baseline (`BASELINE_NO_PROPOSAL`, vì không có trưởng phòng) | 15.000.000                                                            |
| Y+1 (2027, kỳ **đã khóa**, hạn nộp hiển thị = hôm qua) | ENG | đề xuất `SUBMITTED` chờ Finance | 100.000.000 |
| Y+1 | DES | đề xuất `SUBMITTED` chờ Finance | 60.000.000 |
| Y+1 | FIN | đề xuất `SUBMITTED` chờ Finance | **ghế nền của FIN × 12 tháng** (không âm theo cách dựng; ‹đo› ở bảng dưới) |
| Y+1 | ITO | **không có đề xuất** (phòng không trưởng phòng): Finance dựng phiên bản từ baseline khi demo | — |

- Điều chỉnh ngân sách trong năm (SBF-11, kỳ Y đã khóa): bổ sung cho ENG 5.000.000 chờ Người duyệt chi (`PENDING`); chuyển ENG → DES 5.000.000 đã duyệt (`APPROVED`). Không còn trạng thái `DRAFT`.
- Không có dữ liệu ngoài quy trình: không hóa đơn/biên nhận/ca ngoài quy trình, không số ngân sách nào ghi ngoài chu trình đề xuất → phiên bản → duyệt (D-44). Hai điểm ghi qua đường hợp đồng vẫn có: ngày chốt kỳ (`lockBudgetCycle`, cần để gửi phiên bản) và dấu tháng đã đóng (`seat_month_runs`, ngoại lệ đã duyệt của SPEC); cả hai không ghi tiền.

## 6. Request (MF-1): 50 đơn lẻ + 3 nhóm + 3 nháp, 3 phiếu

Mỗi người ≤ 8 Request/tuần (đo thật ≤ 7; giới hạn hệ thống 10). Không người nào có hai Request/ghế cùng gói.

| Trạng thái                    | N   | Bản ghi `[W8-…]`: người · gói                                                                                                                                                                                           |
| ----------------------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AWAITING_REQUESTER_REVISION` | 3   | R01 ENG1·GitHub, R02 DES2·Canva, R03 ENG3·đề xuất "Linear"                                                                                                                                                              |
| `PENDING`                     | 3   | R04 DES1·Canva (đối chiếu X1), R05 ENG2·Zoom (X2, lý do ngắn), R06 ENG1·Figma (phiếu T01, gửi lại kèm `replyNote`, lý do chứa chỉ dẫn cho AI)                                                                           |
| `WAITING_CONTROLLED`          | 3   | R07 ITA1·Slack, R08 ITA2·Slack, R09 ITA3·Zoom (phòng ITO không trưởng) (R53 ITO1·Jira cùng chờ ở đây rồi **bị hệ thống đóng `CANCELLED` ngay lúc ghi điều chuyển hiệu lực hôm nay**, nên không còn trong 3 dòng này) |
| `AWAITING_IT_ASSESSMENT`      | 2   | R10 DES2·"Miro", R11 DES3·"Notion"                                                                                                                                                                                      |
| `IT_REJECTED`                 | 2   | R12 ENG3·"Whimsical", R13 DES1·"Penpot"                                                                                                                                                                                 |
| `AWAITING_SPEND_SUBMISSION`   | 7   | hàng chờ trình 3: R14 ENG1·Jira (T01), R15 ENG3·Slack (T02), R16 DES3·Slack (T03); chờ xác nhận dự phòng 2: R17 DES3·Zoom (T03), R18 DES1·Google Workspace; bị chặn ngân sách 2: R19 FIN2·ChatGPT Team, R20 DES2·GitHub |
| `AWAITING_SPEND_DECISION`     | 3   | R21 ENGH·Zoom (tự gửi một bước), R22 ENG3·Google Workspace (T02, đối chiếu X3), R23 DES2·ChatGPT Team (xin 12 tháng, lý do "dùng một tuần")                                                                             |
| `AWAITING_EXECUTION`          | 6   | R24 ENG1·M365 (cấp từ kho), R25 ENG2·ChatGPT Plus (K1), R26 DES3·Visio (K4, kho khóa chưa nhập), R27 ENG3·Zoom (IT mua thêm khi cấp), R28 ENG2·Adobe, R52 ENG6·Slack (IT chờ cấp; **hệ thống đóng `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT` ở lượt quét mốc chặn**, ≤ 1 giờ sau khi API chạy) |
| `EXECUTING`                   | 2   | R29 DES1·Slack, R30 ENG2·GitHub (tác vụ `IN_PROGRESS`)                                                                                                                                                                  |
| `COMPLETED`                   | 9   | R31 ENG1·Slack, R32 ENG2·Slack, R33 DES1·Figma, R34 ENG3·M365, R35 ENG2·Jira, R37 DES3·Canva, R38 DES3·Adobe, R39 ENG4·ChatGPT Plus (K1), R51 ENG6·ChatGPT Plus (K1, mua 3 tháng) |
| `REJECTED`                    | 2   | R40 DES3·Google Workspace (trưởng phòng), R41 FIN2·Adobe (Người duyệt chi)                                                                                                                                              |
| `WITHDRAWN`                   | 2   | R42 ENG3·Figma, R43 DES1·Zoom                                                                                                                                                                                           |
| `FAILED`                      | 2   | R44 ENG1·Canva, R45 DES2·Jira                                                                                                                                                                                           |
| `CANCELLED`                   | 4   | R48 ENG4·Canva, R49 ENG4·ChatGPT Team, R50 ENG4·Jira (IT Admin đóng `BENEFICIARY_LEFT` sau khi ghi nghỉ đột ngột); R53 ITO1·Jira (hệ thống đóng `SYSTEM_BENEFICIARY_TRANSFERRED` lúc điều chuyển hiệu lực hôm nay) |

Request nhóm: G01 ENGH → ENG1, ENG2 · Google Workspace `COMPLETED`; G02 ENGH → ENG2, ENG3 · Canva `AWAITING_SPEND_SUBMISSION`; G03 DESH → DES1, DES2 · Adobe `AWAITING_SPEND_DECISION` (đối chiếu từng người); nháp D01 ENG1·ChatGPT Team, D02 DES2·Slack, nháp nhóm G04 ENGH → ENG1, ENG3 · Adobe. Phiếu: T01 ENG1 (R06, R14), T02 ENG3 (R15, R22), T03 DES3 (R16, R17).

- **Đối chiếu chính sách** (`POL-MF1` bản đang áp có câu `1.2-08`, `1.7-08`): audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` = **5** (không phải 3 như SEED-TABLE: API không cho trả lời "Không", D-18).
- **Thẻ phân tích** (AI hỗ trợ duyệt, `AI_PROVIDER_MODE=SIMULATED`): công tắc bật trước Request đầu tiên; bước `ai.analysis-levels` chờ mô hình trả lời rồi báo số `ASK_MORE` trên hàng chờ của ENGH, DESH, FINH, CEO (đo: ASK_MORE 5, CONSIDER 1, NO_ISSUE_FOUND 2 trên 8 dòng đang mở).

## 7. MF-2 / MF-3 (nghỉ việc, điều chuyển) và demo trong ngày D0

Seed D0 xong là **demo được ngay trong ngày** MF-2 và MF-3. Job nền chạy trong tiến trình API: lượt đầu 5 phút sau khi API khởi động, sau đó mỗi 60 phút (wrapper `seed:local` dừng API khi seed xong nên R52 chỉ bị đóng khi API được bật lại; trên VPS API chạy liên tục nên tối đa 60 phút). Đăng nhập của người bị chặn bị từ chối ngay, không chờ job.

- **ENG4** nghỉ đột ngột hôm nay (`BLOCK_NOW`, hồ sơ `LEFT` ngay lúc ghi): tài khoản bị chặn, IT Admin đã ghi khóa tài khoản và mở 3 tác vụ thu hồi `QUEUED` (Figma, GitHub, ChatGPT Plus K1, nguồn `ABRUPT_DEPARTURE`); máy SV-NEW-0004 chờ thu.
- **ENG6** nghỉ đột ngột hôm nay, **chưa ai xử lý** (`BLOCK_NOW`, hồ sơ `LEFT`, ngày làm việc cuối D0, hạn thu hồi D0+1): `GET /offboarding-cases/{id}/rights` có 2 quyền (Google Workspace K2, ChatGPT Plus K1), cả hai chưa có tác vụ; việc thu máy SV-NEW-0005 mở, hạn D0; R51 `COMPLETED`, R52 `AWAITING_EXECUTION` cho tới khi lượt quét mốc chặn đóng `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT`.
- **DES3**, **ITA3** nghỉ có báo trước, ngày làm việc cuối là ngày làm việc thứ 3; **FIN2** thứ 10 (`HANDING_OVER`). Bàn giao IT ITA3 → ITA1 chưa xác nhận (10 workspace, 11 ứng dụng, 1 thuê bao).
- **ITO1** điều chuyển ITO → ENG **hiệu lực hôm nay**: `EFFECTIVE`, `IN_GRACE`, `grace.endsOn` = ngày làm việc thứ 5 tính D0 là ngày 1 (đo 02/12/2026: 08/12), `reminderOn` 2 ngày làm việc trước đó (04/12); R53 bị đóng ngay lúc ghi; `yen.ho@` thấy phòng `ENG`. Điều chuyển hiệu lực D0 chỉ dựng được nhờ lùi một ngày ngày bắt đầu xếp phòng của chính người này (`DemoAccountsApi.backdatePlacement`, audit `DEMO_DATASET.PLACEMENT_BACKDATED`): `memberSince` = D0 − 1, **sớm hơn ngày hiệu lực của phòng `ITO` một ngày** (ngoại lệ dữ liệu demo).
- **DES4** điều chuyển DES → FIN hiệu lực D0+1 (`PENDING`; ân hạn chưa bắt đầu; tài khoản chưa kích hoạt).

### Demo trong ngày D0: D0, sau job, qua ngày

| Ca | Ngay khi seed xong (D0) | Thao tác demo trong ngày (tài khoản) | Chỉ thấy sau job hoặc qua ngày |
| --- | --- | --- | --- |
| ENG6 nghỉ đột ngột, chưa xử lý | hồ sơ `LEFT`/`BLOCK_NOW`; `hai.dang@` không đăng nhập được; 2 quyền chưa có tác vụ; việc thu máy mở; R52 còn mở | IT `quan.ly@`: `POST /offboarding-cases/{id}/revocations` kèm `accountLock` ⟹ 2 tác vụ `QUEUED`; hoàn tất K2, K1 (tick `MAILBOX_LOCKED`), nhận máy ⟹ hồ sơ **tự đóng** khi tác vụ cuối xong (đã `LEFT` từ lúc ghi, SA không có bước "ghi đã nghỉ") | R52 `CANCELLED`/`SYSTEM_BENEFICIARY_LEFT`, đăng ký máy kết thúc, `OFFBOARDING_CASE.ACCESS_BLOCKED`, thông báo SA + IT; qua ngày: `ACCOUNT_LOCK_OVERDUE`, `REVOCATION_OVERDUE`, nhắc thu máy |
| ENG4 nghỉ đột ngột, đã xử lý một phần | đã khóa 1a, 3 tác vụ `QUEUED`, R48–R50 `CANCELLED` | IT hoàn tất 3 tác vụ, nhận máy ⟹ hồ sơ tự đóng | như trên |
| DES3, ITA3, FIN2 có báo trước | `HANDING_OVER`, banner nghỉ việc khi họ đăng nhập | SA bàn giao IT ITA3 → ITA1 (`POST /offboarding-cases/{id}/it-admin-handover`) | mốc chặn = ngày sau ngày làm việc cuối: hủy Request mở, tác vụ thu hồi |
| ITO1 điều chuyển ITO → ENG hiệu lực D0 | `IN_GRACE`, R53 `CANCELLED`, `yen.ho@` ở ENG, `GET /me/department-transfer` liệt kê Slack và Canva; thông báo `TRANSFER_GRACE_STARTED` | `yen.ho@` xin lại Slack (đúng nguồn quyền ⟹ giữ ghế) và Canva (ngoài danh sách ENG); `cuong.le@` thấy thành viên mới và quyền, duyệt nhu cầu; có thể đề xuất thêm Canva vào danh sách phần mềm (không còn bước "rà soát của trưởng phòng mới": `US-03-07` đã bỏ) | nhắc `TRANSFER_GRACE_ENDING` (ngày làm việc thứ 3); sau `endsOn`: tác vụ thu hồi quyền cũ chưa cấp lại, giao `NV-ITA1` |
| DES4 điều chuyển DES → FIN | `PENDING`, `grace = null` | SA xem chi tiết | D0+1 sau lượt quét thay đổi tổ chức: `IN_GRACE` với ghế Slack |

Ghi chú lịch: seed vào thứ Bảy hoặc Chủ nhật vẫn chạy (`BLOCK_NOW` không đòi ngày làm việc); ân hạn của ITO1 bắt đầu từ ngày làm việc kế tiếp, nên `endsOn` rơi vào tuần sau. Seed ngày 01/01 lùi placement của ITO1 sang 31/12 năm trước (không có kỳ ngân sách của năm đó): nên tránh.

## 8. MF-5: usage từ file thật của hãng, ghost seat, collector

Sáu nguồn usage, mỗi nguồn là **file theo định dạng thật của hãng** (header nguyên văn trong research `Docs/Research-AI/vendors/nguon-usage-theo-vendor-2026-12-02.md` §3, danh tính giả = email 18 người v5; sinh bởi `steps/vendor-files.ts`), tạo nguồn qua API với mẫu cột đúng header đó rồi nhập và xác nhận qua API; cửa sổ 120 ngày kết thúc hôm qua:

| Ứng dụng         | File                                                                             | Cột đọc                                                                   | Hãng tả được             |
| ---------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------ |
| Microsoft 365    | Office 365 active user detail (24 cột)                                           | `User Principal Name` · `Exchange Last Activity Date`                     | hoạt động + vắng         |
| Jira             | Export users                                                                     | `Email` · `Last seen in Jira - saas-sentry-demo` (ô trống và chữ `Never`) | hoạt động + vắng         |
| Figma            | nhật ký hoạt động (sự kiện từng dòng; **giả định nhật ký đầy đủ của workspace**) | `Email` · `Date (UTC)` · `Event`                                          | chi tiết sự kiện         |
| Adobe            | Export users list to CSV (17 cột)                                                | `Email`                                                                   | chỉ danh sách thành viên |
| GitHub           | thành viên tổ chức, **xuất 10 ngày trước** (nguồn STALE)                         | `Email`                                                                   | chỉ danh sách thành viên |
| ChatGPT Business | Members › Export CSV (`name,email,role,seat_type`)                               | `email`                                                                   | chỉ danh sách thành viên |

Canva không có nguồn (Teams không có báo cáo theo người). **Chờ gói tool-vendor** (ghi ở SEED-TABLE §3.10, D-46): file Leaderboard của ChatGPT (`Tokens > 0` trong cửa sổ, cần ngữ nghĩa `ACTIVE_IN_WINDOW`), ghép Members + Leaderboard ra G3/G4, XLSX, kênh usage theo tài khoản.

**Kết quả đo thật (ngày 01/12/2026), theo ghế** (trạng thái ghế của luật → khuyến nghị):

| Ứng dụng                             | Người giữ                       | Trạng thái ghế                               | Khuyến nghị / ghi chú                                                  |
| ------------------------------------ | ------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| Microsoft 365                        | DESH                            | `INACTIVE` 79 ngày                           | **G4** `REVIEW`, chờ DESH quyết                                        |
| Microsoft 365                        | ITA2                            | `INACTIVE` (chưa từng dùng, ô trống)         | **G3**, `WAITING_FOR_HEAD` (phòng ITO không có trưởng phòng)           |
| Microsoft 365                        | CEO, ENGH, FIN1, FINH, ITA1     | `ACTIVE` (1–4 ngày)                          | an toàn                                                                |
| Microsoft 365                        | ENG3 (cấp hôm nay), ITA3 (nghỉ) | `EXCLUDED`                                   | ghế mới / bàn giao                                                     |
| Jira                                 | ENG5                            | `INACTIVE` (chữ `Never`)                     | **G3** `ACTION`, chờ quyết                                             |
| Jira                                 | FIN1                            | `INACTIVE` 65 ngày                           | **G4** `REVIEW` đã **miễn trừ 90 ngày** (`CLOSED/EXEMPTED`)            |
| Jira                                 | ENGH, ITA1                      | `ACTIVE`                                     | an toàn                                                                |
| Jira                                 | ENG2 (cấp hôm nay)              | `EXCLUDED`                                   | ghế mới                                                                |
| Figma                                | FINH                            | `INACTIVE` 95 ngày                           | **G4** `ACTION`, **đã quyết thu hồi** (ân hạn 7 ngày, tác vụ `QUEUED`) |
| Figma                                | ITA2                            | `ACTIVE`                                     | an toàn                                                                |
| Figma                                | CEO                             | `UNMATCHED_IDENTITY`                         | định danh trong file không khớp ai: không khuyến nghị                  |
| Figma                                | DES1, FIN1                      | `EXCLUDED` (ghế mới)                         | bẫy ghế mới 5 ngày / hôm nay                                           |
| Adobe, ChatGPT Team                  | DESH, ITA2, ITA1                | `INSUFFICIENT_EVIDENCE`                      | chỉ danh sách thành viên: chỉ G1/G2                                    |
| GitHub                               | ENG5, ENGH, ITA1                | `INSUFFICIENT_EVIDENCE`, cổng `STALE_SOURCE` | nguồn cũ 10 ngày: không đánh giá                                       |
| ENG4 (nghỉ đột ngột)                 | Figma, GitHub, ChatGPT Plus     | `EXCLUDED`                                   | **G2** ×3 `RECLAIM_DECIDED` (có tác vụ thu hồi)                        |
| ENG6 (nghỉ đột ngột, chưa xử lý)     | Google Workspace, ChatGPT Plus  | `EXCLUDED` (`OPEN_RECOMMENDATION`)           | **G2** ×2 `OPEN` (chưa có tác vụ thu hồi: IT mở khi demo)             |
| ITO1 (điều chuyển)                   | Slack, Canva                    | `NO_DATA`                                    | ứng dụng không có nguồn: không kết luận                                |
| Google Workspace, Slack, Zoom, Canva | mọi người giữ                   | `NO_DATA` / `EXCLUDED`                       | ứng dụng không có nguồn: không kết luận                                |
| Mọi ứng dụng còn ghế dư              | —                               | —                                            | **G1** mức ứng dụng ×10 (ghế mua chưa cấp)                             |

Tổng khuyến nghị: G1 ×10, G2 ×5 (3 của ENG4 đã quyết thu hồi, 2 của ENG6 `OPEN`), G3 ×2, G4 ×3. Trạng thái ghế: `ACTIVE` 8, `INACTIVE` 5, `NO_DATA` 15, `UNMATCHED_IDENTITY` 1, `INSUFFICIENT_EVIDENCE` 6, `EXCLUDED` 20. Review tài khoản vendor: `COLLECTOR_UNLISTED` 1 (Claude Code), `NO_ASSIGNMENT` 1, `UNMATCHED_IDENTITY` 1 (định danh cũ trong file Figma).

**Kênh Tool (collector)**, body đúng dạng Tool gửi hôm nay (`ai-usage-batches`, `ai-tool-status-snapshots`, mỗi lượt ≤ 7 ngày): máy SV-LT-001 (ENG1) và SV-LT-002 (ENG2) đã xác nhận, enroll và gửi usage Codex (`responses`, `totalTokens`, độ phủ `PARTIAL`) cùng trạng thái đăng nhập/hạn mức; SV-LT-002 còn báo **Claude Code, công cụ ngoài allowlist** ⟹ dòng usage bị bỏ, hiện ở review `COLLECTOR_UNLISTED`. Máy khác: SV-LT-003 (DES1) chờ xác nhận; SV-LT-004 (DES3) có yêu cầu dừng thu thập `OPEN`; SV-LT-005 `RETIRED`. **Không dựng được** ca collector STALE (> 14 ngày không gửi): BE chỉ nhận ngày từ lúc người giữ máy xác nhận (hôm nay). Chạy lại ngày kế tiếp (kể cả qua nửa đêm) không enroll lại máy và không gửi thêm usage.

## 9. Thiết bị, báo lỗi SaaS, hoàn trả, gia hạn, thông báo, danh sách phần mềm, chính sách

- **Thiết bị (10):** `ACTIVE` đã ký/xác nhận 2 (SV-LT-001, SV-LT-002; Office chạy bằng khóa), chờ xác nhận 1 (SV-LT-003 DES1), yêu cầu dừng `OPEN` 1 (SV-LT-004 DES3), kho 2 (LAP-26-0001, LAP-26-0002, một chạy Office), hỏng còn người giữ 1 (LAP-26-0003 DES2), chờ thu 2 (LAP-26-0004 ENG4, LAP-26-0005 ENG6; hostname SV-NEW-0004 và SV-NEW-0005), `RETIRED` 1 (SV-LT-005); 4 kích hoạt khóa Office, 3 tác vụ trả máy mở. Request K4 máy (R36) không dựng được (`PLAN_BOUND_TO_DEVICE`, D-27): khóa chạy qua kích hoạt thiết bị.
- **Báo lỗi SaaS (9):** `NEW` 2 (S01 ENG1·Slack, S02 DES1·Figma), `IN_PROGRESS` 2 (S03 ENG2·Jira, S06 DES2·Slack), `WAITING_PROVIDER` 1 (S04 FINH·Figma), `RESOLVED` 2 (S05 ENG3·M365, S07 ENG2·Slack), `DUPLICATE` 2 (S08 ENG1·Slack, trùng S01 và S09 DES1·Figma, trùng S02).
- **Hoàn trả ghế:** chờ thu hồi 2 (T01 ENG1·Slack, T02 ENG2·Jira), hoàn tất 1 (T03 FIN2·Slack).
- **Gia hạn SBF-20:** 1 kết quả `OUTCOME_RECORDED` (Zoom, nhà cung cấp từ chối, D-29); các thuê bao khác có điểm điều chỉnh ở D0+13, cửa sổ chưa mở.
- **Thông báo nhân sự (BM-09, 4):** `PENDING_VERIFICATION` 2 (N01 ENG5 nghỉ dài, N04 DES2 dự kiến nghỉ việc D0+10), N02 DES4 điều chuyển `RECORDED`, N03 DES3 nghỉ việc `REJECTED`. N04 chưa được ghi nhận nên chưa tạo hồ sơ nghỉ việc hay thay đổi quyền của DES2.
- **Danh sách phần mềm của phòng + đề xuất:** ENG và DES có danh sách; đề xuất `PENDING` 2, `ACCEPTED` 2, `REJECTED` 1.
- **Chính sách:** `POL-MF1` có `1.2-08` và `1.7-08`; `POL-MF2` xuất bản lại yêu cầu xác nhận lại; 14 tài khoản đã xác nhận, **ENG1 và DES1 còn chờ** (màn chặn xác nhận); tài khoản khóa (ENG5) và hai người bị chặn hôm nay (ENG4, ENG6) không xác nhận.
- **Đã có sẵn:** `AWAITING_FINANCE_REVIEW`/`AWAITING_BUDGET` là trạng thái đã bỏ, không seed.

## 10. Hợp đồng, hóa đơn, bộ đọc hóa đơn (AI mô phỏng), thẻ phân tích

- **Hợp đồng có PDF (5):** `W8-HD-MS-01` Microsoft (thuê bao M365 + hai lô Office/Visio), `W8-HD-ADB-01` Adobe, `W8-HD-FIG-01` Figma, `W8-HD-SLK-01` Slack, `W8-HD-ATL-01` Jira; hiệu lực −200 đến +165 ngày.
- **Hóa đơn mua `W8-INV-01…10`, `W9-INV-11…13`** (kỳ dịch vụ là tháng hiện hành): `CONFIRMED` 5 (01 Microsoft, 02 Jira, 03 lô Visio, 09 R39 K1, 13 Google Workspace), `SUBMITTED` 6 (04 Figma, 05 Adobe, 06 Canva, 10 R25 K1, 11 Zoom, 12 GitHub), `RETURNED` 2 (07 Slack, 08 ChatGPT Team). "Mua seat" của SEED-TABLE thành hóa đơn của kỳ (không Request nào của v5 mua ghế lẻ). W9-INV-11 khớp 6 ghế Zoom × 400.000 VND, net 2.400.000 VND, thuế không khấu trừ 240.000 VND; W9-INV-12 khớp 8 ghế GitHub × 3,75 USD, net 30,00 USD, tỷ giá 26.350 VND/USD (790.500 VND). Cả hai không vượt trần pool. W9-INV-13 **cố ý lệch số lượng** Google Workspace (11 so với 10 đã mua); ký xong tự mở đúng một phiếu lệch SBF-11a với QUANTITY và EXPECTED_AMOUNT (net vượt kỳ vọng 360.000 VND, 10% > ngưỡng mặc định 5%), không phải báo động giả của hai hóa đơn một chạm.
- **PDF mang dấu hiệu cho bộ đọc mô phỏng** (`withSimInvoiceMarker` trong `src/core`, ghi chuỗi ASCII trong Info dict): IT Admin gọi `POST /purchase-invoice-readings` **trước khi** nộp hóa đơn và chờ bộ đọc xong. Số bản đọc theo fixture: `COMPLETED` 8 (04, 05 và 11 khớp các ô; 12 đọc USD và đối chiếu theo giá gốc GitHub; 06 tiền `$` mơ hồ + ngày `03 May 2018`; 02 tiền `€` + kỳ dạng khoảng bắt đầu ngày 2 ⟹ ô cần kiểm; 01 và 07 **lệch** số lượng/thành tiền so với IT nhập), `FAILED` 1 (08, dịch vụ không sẵn sàng, thử lại 2 lần), `NOT_READABLE` 1 (03, PDF không đọc được); 09, 10, 13 không đọc. Năm hóa đơn `CONFIRMED` đều có **bản chụp đối soát** lúc xác nhận.
- **Thẻ phân tích:** xem §6; công tắc `AI_ENABLED`, `AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED` bật khi seed (`AI_PROVIDER_MODE=SIMULATED`); mô hình thật là việc vận hành.

## 11. Không dựng được qua API (và vì sao)

Chi tiết ở `docs/reviews/redesign-w8-2026-12-01/OVERNIGHT-DECISIONS-w8-seed.md`: R36 (Request Office gắn máy, `PLAN_BOUND_TO_DEVICE`); R46, R47 và `AWAITING_IT_CLOSE` của Request đơn lẻ (chỉ dòng nhóm có trạng thái này); `BASELINE_NO_HEAD` (không API nào ghi, dùng `BASELINE_NO_PROPOSAL`); nguồn usage Slack/Zoom (`COMMUNICATION_APP`); tác vụ `RETRY_SCHEDULED` (chỉ bộ kết nối); gia hạn `PROPOSED`/`DECIDED` (luật cũ); trạng thái điều chỉnh `DRAFT`; phiên bản `CHANGES_REQUESTED` lịch sử của năm hiện hành; đèn kỳ chốt (`demo.budget-reviews` cần cả năm chi tiêu); ca collector STALE; ân hạn **đã hết** của điều chuyển và tác vụ thu hồi quyền cũ của ITO1 (cần job sau ngày làm việc thứ 5). Phần chờ gói tool-vendor: xem §8.
