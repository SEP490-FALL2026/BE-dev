# SEED-TABLE — Dữ liệu demo gọn của đợt 8 (01/12/2026, bản 1.0 — để Owner và nhóm FE duyệt **trước** khi code)

> Đây là **đề xuất dữ liệu**, chưa có code và chưa dựng thử qua API. Mỗi bản ghi phải làm được bằng API công khai / repo sở hữu (SPEC §5.8); chỗ chưa chắc ghi `(xác minh ở gói …)`. Duyệt bảng này ⟹ gói S0–S4 mới được code.
> Thay thế fixture `shared-demo-v4` (59 người, 9 phòng, 27 ứng dụng) bằng fixture mới (tên đề xuất `shared-demo-v5`, QUESTIONS W8-Q-S1). Mọi danh tính, email, giá đều **hư cấu/mô phỏng**.

## 0. Quy ước

- `D0` = ngày nghiệp vụ lúc chạy seed, múi giờ tổ chức `Asia/Ho_Chi_Minh`; `Y` = năm của `D0`. Mọi ngày là `D0 ± k`; không ngày tuyệt đối. Seed lại **trong ngày demo hoặc ngày trước đó** (một số trạng thái neo theo `D0`).
- **Không gì hết hạn trước 30/12/2026** (và trước `D0 + 45`): mọi quyền/hợp đồng/thuê bao/hạn đang dùng kết thúc ≥ `max(30/12/2026, D0 + 45)`. Trạng thái "sắp hết hạn / cửa sổ đang mở" cần ngày kết thúc gần ⟹ ghi ở §5 (⚠), Owner quyết (W8-Q-S6).
- Mật khẩu: Super Admin `SEED_SUPER_ADMIN_PASSWORD`, mọi tài khoản khác `SEED_DEMO_ACCOUNT_PASSWORD` (không ghi ở đây). Email `…@saoviet.example`.
- Thẻ Request: lý do bắt đầu bằng `[W8-Rnn]` (khóa tìm lại khi chạy lại, như `[SV-Rnn]` của v4). Bản ghi khác tìm theo mã nghiệp vụ (mã nhân viên, tên gói, số hóa đơn `W8-INV-nn`, hostname).
- **Quy tắc "2–3 bản ghi mỗi trạng thái":** áp cho bản ghi **được thao tác** (Request, tác vụ, hóa đơn, báo lỗi…). Luồng gắn với **đơn vị ít** (4 phòng/4 Cost Center, 18 người) chỉ có **1 bản ghi mỗi trạng thái** hoặc nhiều tác vụ dưới **một** người — ghi `(1)` ở cột N và lý do; muốn thao tác lại thì reset (`pnpm seed:reset`). Owner xác nhận ở W8-Q-S2.
- "Ai thấy": tài khoản nào mở màn nào thấy bản ghi (`meGet` quyết menu theo vai; trưởng phòng thêm `managerScope`).

## 1. Tổ chức, người, tài khoản (4 phòng nghiệp vụ + `ADMIN`; 20 người gồm Super Admin; 19 tài khoản + 1 lời mời chưa kích hoạt)

| Phòng | Tên | Trưởng | IT Admin phụ trách | Cost Center | Vai trong demo |
|---|---|---|---|---|---|
| `ADMIN` | Quản trị hệ thống (phòng khởi đầu do lệnh cài đặt tạo, không tính vào 4) | — | — | — | Chỉ Super Admin |
| `ENG` | Phòng Kỹ thuật | NV-ENGH | NV-ITA1 | CC-ENG | Phần lớn Request; Request nhóm; phiếu nhiều mục |
| `DES` | Phòng Thiết kế | NV-DESH | NV-ITA2 | CC-DES | Ngân sách sát (dự phòng, bị chặn); đối chiếu cùng nhóm; usage Figma/Canva/Adobe |
| `FIN` | Phòng Tài chính - Kế toán | NV-FINH | NV-ITA2 | CC-FIN | Finance, Người duyệt chi; ngân sách nhỏ (bị chặn) |
| `ITO` | Phòng Công nghệ thông tin | NV-ITOH | NV-ITA3 (sắp nghỉ ⟹ bàn giao cho NV-ITA1) | CC-ITO | Ba IT Admin; Request cá nhân của IT |

| Mã | Họ tên | Email đăng nhập | Vai (một vai) | Phòng | Vai trong demo (rút gọn) |
|---|---|---|---|---|---|
| NV-SA | Hệ thống Quản trị | `system.admin@saoviet.example` | SUPER_ADMIN | ADMIN | Tổ chức, tài khoản, tham số, chính sách, audit, sự kiện nhân sự |
| NV-CEO | Nguyễn Văn An | `an.nguyen@…` | SPENDING_APPROVER | FIN | Duyệt chi; quyết phiên bản ngân sách; không là bên của Request |
| NV-FINH | Phan Thị Ngọc | `ngoc.phan@…` | MANAGER (trưởng FIN) | FIN | Duyệt nhu cầu FIN; đề xuất ngân sách |
| NV-FIN1 | Trịnh Văn Phúc | `phuc.trinh@…` | FINANCE (một người) | FIN | Kỳ ngân sách, hóa đơn, đối soát, thuế |
| NV-FIN2 | Dương Thị Thảo | `thao.duong@…` | EMPLOYEE | FIN | Request bị chặn ngân sách; K5; nghỉ việc **có báo trước** (D0+10) |
| NV-ENGH | Lê Minh Cường | `cuong.le@…` | MANAGER (trưởng ENG) | ENG | Duyệt nhu cầu, trình lô, Request nhóm; Request tự gửi một bước |
| NV-ENG1 | Phạm Thu Dung | `dung.pham@…` | EMPLOYEE | ENG | Phiếu nhiều mục T01; nhiều ghế; hoàn trả |
| NV-ENG2 | Hoàng Văn Em | `em.hoang@…` | EMPLOYEE | ENG | Đối chiếu X2; K1; thiết bị Office; **điều chuyển sang DES từ D0+1** |
| NV-ENG3 | Vũ Thị Giang | `giang.vu@…` | EMPLOYEE | ENG | Phiếu T02; đối chiếu X3 ở bước chi |
| NV-ENG4 | Lương Hoàng Phi | `phi.luong@…` | EMPLOYEE | ENG | **Nghỉ đột ngột: ngày cuối hôm nay** (3 ghế ⟹ 3 tác vụ thu hồi) |
| NV-ENG5 | Phạm Anh Tuấn | `tuan.pham@…` | EMPLOYEE | ENG | **Tài khoản bị khóa** |
| NV-DESH | Bùi Ngọc Khánh | `khanh.bui@…` | MANAGER (trưởng DES) | DES | Xác nhận dự phòng; khuyến nghị thu hồi (MF-5); Request K5 tự gửi |
| NV-DES1 | Đỗ Thị Lan | `lan.do@…` | EMPLOYEE | DES | Đối chiếu X1; dùng dự phòng; ghế Figma |
| NV-DES2 | Ngô Văn Mạnh | `manh.ngo@…` | EMPLOYEE | DES | Đề xuất phần mềm mới; TERM lệch; bị chặn; Figma không hoạt động |
| NV-DES3 | Trương Thị Hoa | `hoa.truong@…` | EMPLOYEE | DES | Phiếu T03; đã duyệt kèm xác nhận đối chiếu; nghỉ việc **ngày cuối D0+3 (ngày làm việc thứ 3)** |
| NV-DES4 | Đặng Quốc Huy | (chưa kích hoạt) | — (lời mời chưa kích hoạt) | DES | Tài khoản chờ kích hoạt |
| NV-ITOH | Trần Minh Thanh | `thanh.tran@…` | MANAGER (trưởng ITO) | ITO | Duyệt nhu cầu cho IT Admin |
| NV-ITA1 | Lý Minh Quân | `quan.ly@…` | IT_ADMIN | ITO | IT phụ trách ENG; chủ thuê bao Microsoft 365, GitHub, Jira, Slack, ChatGPT; nhận bàn giao |
| NV-ITA2 | Mai Thị Rạng | `rang.mai@…` | IT_ADMIN | ITO | IT phụ trách DES, FIN; Figma, Canva, Adobe, Zoom; thẩm định phần mềm mới |
| NV-ITA3 | Kim Văn Tú | `tu.kim@…` | IT_ADMIN | ITO | IT phụ trách ITO; **nghỉ việc ngày làm việc thứ 3 từ hôm nay**; chủ Google Workspace; bàn giao IT |

20 nhân viên (kể cả Super Admin) = 18 người có tài khoản hoạt động + NV-ENG5 (khóa) + NV-DES4 (lời mời chưa kích hoạt); 1 Super Admin, 1 Người duyệt chi, 1 Finance, 4 trưởng phòng, 3 IT Admin, 10 nhân viên.
Một vai mỗi tài khoản (`QĐ-95a`). Mỗi IT Admin phụ trách tối đa 4 phòng: NV-ITA1 (ENG), NV-ITA2 (DES, FIN), NV-ITA3 (ITO).

## 2. Danh mục: 11 ứng dụng, 14 gói, giá mô phỏng

Giá VND/ghế/tháng, **làm tròn từ giá niêm yết công khai theo tỷ giá tròn (≈ 25.000 đ/USD), không phải báo giá** — Owner/FE duyệt bảng này. Nhóm chức năng dùng cho đối chiếu "cùng nhóm" (gán qua API danh mục nhóm có sẵn — xác minh ở gói S1).

| Mã gói | Ứng dụng · gói | Kiểu | Giá mô phỏng | Mua | Giữ sau seed | Trống | IT phụ trách | Nhóm chức năng | Vai trong demo |
|---|---|---|---|---|---|---|---|---|---|
| P01 | Microsoft 365 · Business Standard | K2 | 320.000 / tháng | 12 | 9 | 3 | ITA1 | Văn phòng | Kho còn ghế (R16); X3 giữ |
| P02 | Microsoft 365 · Office Home & Business 2024 | K4 `DEVICE_KEY` | lô `STOCK` 8 × 3.500.000 | 8 | 4 khóa | 4 | ITA1 | Văn phòng | Gắn máy bằng khóa (thiết bị) |
| P03 | Microsoft 365 · Visio Standard 2024 | K4 `ACCOUNT` | lô 3 × 2.900.000 | 3 | 0 | 3 | ITA1 | Văn phòng | R18 cấp khóa từ kho khóa (cần nhập khóa) |
| P04 | Google Workspace · Business Standard | K2 | 360.000 / tháng | 10 | 6 | 4 | ITA3 | Văn phòng | Tương đương M365 (X3); chủ ITA3 ⟹ bàn giao |
| P05 | Slack · Pro | K2 | 220.000 / tháng | 10 | 5 | 5 | ITA1 | Giao tiếp | X2 giữ; nhiều Request |
| P06 | Zoom · Workplace Pro | K2 | 400.000 / tháng | 6 | 6 | **0** | ITA2 | Giao tiếp | **Kho hết ghế** (IT mua thêm) |
| P07 | Figma · Professional | K2 `MEMBERS`, xuất hóa đơn sau | 375.000 / tháng | 8 | 6 | 2 | ITA2 | Thiết kế | X1 giữ; MF-5 ghế không dùng |
| P08 | Canva · Teams | K2 | 250.000 / tháng | 6 | 3 | 3 | ITA2 | Thiết kế | Ứng dụng X1 xin; nguồn usage |
| P09 | GitHub · Team | K2 | 100.000 / tháng | 8 | 4 | 4 | ITA1 | Phát triển | Nhiều Request |
| P10 | Adobe · Creative Cloud for teams (All Apps) | K2, kỳ 12 tháng | 1.500.000 / tháng | 4 | 3 | 1 | ITA2 | Thiết kế | Dự phòng; gia hạn SBF-20; ghế G3 |
| P11 | Jira · Standard | K2 | 190.000 / tháng | 8 | 5 | 3 | ITA1 | Phát triển | Hóa đơn; ghế nền |
| P12 | ChatGPT · Team | K2 | 625.000 / tháng | 3 | 1 | 2 | ITA1 | Trợ lý AI | Bị chặn ngân sách (R14, R15) |
| P13 | ChatGPT · Plus | K1 (cá nhân, không thuê bao) | giá tham chiếu 500.000 / tháng; xin 3 tháng | — | — | — | — | Trợ lý AI | K1 mua khi cấp; checklist thu hồi K1 |
| P14 | Cổng Nhân sự Nội bộ (nội bộ, không phí) | K5 | 0 | — | — | — | ITA1 | Nội bộ | Request nội bộ, không kiểm ngân sách |

- Ứng dụng: Microsoft 365, Google Workspace, Slack, Zoom, Figma, Canva, GitHub, Adobe, Jira, ChatGPT (10 SaaS) + Cổng Nhân sự Nội bộ (11, **không phải SaaS**: có để chạy luồng `K5`; Owner có thể bỏ ⟹ mất ca K5, W8-Q-S3).
- **Ghế nền (baseline):** ghế người đang giữ từ trước hệ thống (nhập baseline rồi đóng baseline) = cột "Giữ" trừ các ghế do Request đã cấp (R25–R35, khoảng 11 ghế); người giữ cụ thể chốt ở gói S1 theo §3.10. Mọi ghế nền cấp lùi ngày hợp lệ.
- **Ngân sách năm `Y`** (Finance tạo kỳ, hạn nộp = `D0`, mở kỳ): Trần năm 6,0 tỷ; Dự phòng kho 300 triệu. Cơ sở/đề xuất theo phòng: ENG 90.000.000; DES 52.000.000 (sát mức ⟹ dùng dự phòng/bị chặn); FIN 14.000.000 (nhỏ ⟹ bị chặn); ITO 25.000.000. Con số tinh chỉnh ở S1 để đèn kỳ chốt ra đủ XANH/VÀNG/ĐỎ (§3.9).
- **Hợp đồng/hóa đơn mua:** 5 hợp đồng có PDF (Microsoft, Adobe, Figma, Slack, Jira), hóa đơn W8-INV-01…10 (§3.12), thuế 5 nhà cung cấp.

## 3. Theo luồng: bản ghi, trạng thái, ai thấy

Cột **N** = số bản ghi. Mã gói P01… ở §2. Trạng thái dùng tên trong code (`AccessRequestState`, `ProvisioningTaskStatus`, `RenewalState`…); chỗ tên chưa đối chiếu ghi `(xác minh)`.

### 3.1. MF-1 — Request xin phần mềm (đơn lẻ): 41 Request, 12 trạng thái

| Trạng thái xuất phát | N | Bản ghi `[W8-Rnn]` — người · gói | Ai thấy ở màn nào |
|---|---|---|---|
| `PENDING` (chờ trưởng phòng duyệt nhu cầu) | 4 | R01 ENG1·P09 (T01) · R02 DES1·P08 (đối chiếu **X1**) · R03 ENG2·P06 (đối chiếu **X2**, lý do ngắn) · R22 ITA2·P05 (Request cá nhân của IT, chờ NV-ITOH; lý do chứa "chấp thuận ngay" — ca tiêm lệnh) | ENGH: hàng đợi duyệt nhu cầu (R01, R03); DESH (R02); ITOH (R22); chủ Request: "Request của tôi" |
| `AWAITING_IT_ASSESSMENT` (phần mềm mới chờ IT thẩm định) | 2 | R04 DES2·đề xuất "Miro" · R05 ENG3·đề xuất "Linear" | ITA2 (R04), ITA1 (R05): hàng đợi thẩm định; Finance chỉ đọc |
| `AWAITING_SPEND_SUBMISSION` (chờ trưởng phòng trình lô) | 3 | R06 ENG1·P11 (T01) · R07 ENG3·P05 (T02) · R08 DES3·P05 (T03) | ENGH (R06, R07), DESH (R08): hàng đợi trình lô |
| `RESERVE_CONFIRMATION` (dùng dự phòng, chờ trưởng phòng xác nhận) | 2 | R09 DES1·P10 · R10 DES3·P06 (T03) | DESH: màn xác nhận dự phòng |
| `AWAITING_SPEND_DECISION` (lô chờ Người duyệt chi) | 3 | R11 ENG3·P04 (T02; đối chiếu **X3**) · R12 DES2·P10 (lý do "dùng một tuần", xin 12 tháng — TERM lệch) · R13 ENGH·P06 (trưởng phòng tự gửi, một bước) | CEO: hàng duyệt chi; ENGH/DESH xem lô đã trình; Finance chỉ đọc |
| `BLOCKED` `OVER_RESERVE` (vượt cả dự phòng khi trình lô) | 2 | R14 FIN2·P12 · R15 DES2·P12 | Trưởng phòng thấy lý do chặn; chủ Request; Finance (khoản bị chặn) |
| `AWAITING_EXECUTION` (IT cấp) | 6 | R16 ENG1·P01 (cấp từ kho) · R17 ENG2·P13 (K1, IT mua) · R18 DES3·P03 (K4, kho khóa chưa nhập) · R21 FIN2·P14 (K5) · R23 DESH·P14 (K5) · R24 ENGH·P14 (K5) | ITA1 (R16, R17, R24), ITA2 (R18, R21, R23): hàng chờ cấp (tác vụ `QUEUED`) |
| `EXECUTING` (đang cấp) | 2 | R19 DES1·P05 (tác vụ `IN_PROGRESS`) · R20 ENG2·P09 (tác vụ `RETRY_SCHEDULED`) | ITA2 (R19), ITA1 (R20) |
| `COMPLETED` | 11 | R25 ENG1·P05 · R26 ENG2·P05 (giữ cho X2) · R27 DES1·P07 (giữ cho X1) · R28 ENG3·P01 (giữ cho X3) · R29 ENG4·P13 (K1, nghỉ đột ngột) · R30 ENG4·P07 · R31 ENG4·P09 · R32 ENG2·P11 · R33 ENG1·P02 (gắn máy, thiết bị §3.6) · R34 DES3·P08 (duyệt **kèm xác nhận đối chiếu** ở bước nhu cầu) · R35 DES3·P10 (xác nhận đối chiếu ở bước chi) | Chủ Request: "phần mềm của tôi"; IT: ghế đang giữ; Finance: chi đã duyệt |
| `REJECTED` | 2 | R37 DES3·P06 (trưởng phòng từ chối) · R38 FIN2·P10 (Người duyệt chi từ chối) | chủ Request; người từ chối |
| `WITHDRAWN` | 2 | R39 ENG3·P07 (rút trước quyết định đầu) · R40 DES1·P06 (bị trả về bổ sung rồi tự rút) | chủ Request |
| `FAILED` (cấp thất bại, tác vụ `CLOSED_FAILED`) | 2 | R41 ENG1·P08 · R42 DES2·P06 | chủ Request; IT (đóng thất bại); Super Admin (cảnh báo) |

Giới hạn: tối đa 3 Request **đang mở** mỗi người (ENG1: R01, R06, R16; ENG2: R03, R17, R20; ENG3: R05, R07, R11; DES1: R02, R09, R19; DES2: R04, R12, R15; DES3: R08, R10, R18; FIN2: R14, R21; ENGH: R13, R24; DESH: R23; ITA2: R22).
Gửi theo thứ tự `COMPLETED` trước (để ghế trong kho và số Request đang mở đúng). **Cấp thất bại** (R41, R42) dựng bằng cách IT báo lỗi cấp theo luồng sản phẩm (xác minh ở gói S2 đường API tạo `FAILED` mà không SQL).

### 3.2. Request nhóm (≤ 10 người) — 3 Request

| Trạng thái | N | Bản ghi | Ai thấy |
|---|---|---|---|
| `COMPLETED` | 1 | G01 ENGH → ENG1, ENG2 · P11 (Jira) | ENGH; ENG1, ENG2; IT |
| `AWAITING_SPEND_SUBMISSION` | 1 (1) | G02 ENGH → ENG1, ENG2, ENG3 · P05 (không bước nhu cầu vì trưởng phòng gửi) | ENGH (trình lô) |
| `AWAITING_SPEND_DECISION` | 1 (1) | G03 DESH → DES1, DES2 · P08 (đối chiếu theo từng người: DES1 giữ Figma ⟹ lệch, DES2 không) | CEO; DESH |

### 3.3. Phiếu nhiều mục (gửi 1–6 gói một lần) — 3 phiếu

| Phiếu | N | Mục | Ai thấy |
|---|---|---|---|
| T01 ENG1 | 1 | R01 (`PENDING`), R06 (`AWAITING_SPEND_SUBMISSION`) | ENG1 "trang phiếu"; ENGH quyết nhiều mục |
| T02 ENG3 | 1 | R07 (`AWAITING_SPEND_SUBMISSION`), R11 (`AWAITING_SPEND_DECISION`) | ENG3; CEO quyết nhiều mục một bước |
| T03 DES3 | 1 | R08, R10 (`RESERVE_CONFIRMATION`) | DES3; DESH |

Mục khác trạng thái trong cùng phiếu là hợp lệ sau quyết định từng phần (xác minh ở gói S2 thứ tự quyết định dựng được).

### 3.4. Đối chiếu chính sách khi duyệt (câu `1.2-08`, `1.7-08`)

`POL-MF1` có phiên bản **đang áp** chứa hai câu (bước kiểm tra + bổ sung qua API Super Admin nếu thiếu).

| Trạng thái | N | Bản ghi | Ai thấy / cách demo |
|---|---|---|---|
| Sắp bị chặn bởi xác nhận lần hai (`POLICY.CROSS_CHECK_UNCONFIRMED` khi duyệt nếu chưa xác nhận) | 3 | **X1** R02 (DES1 giữ Figma R27, xin Canva) · **X2** R03 (ENG2 giữ Slack R26, xin Zoom) · **X3** R11 (ENG3 giữ M365 R28, xin Google WS; bước chi `1.7-08`) | DESH, ENGH ở màn duyệt nhu cầu; CEO ở màn duyệt chi: bấm Duyệt ⟹ yêu cầu xác nhận + ghi chú |
| Đã duyệt kèm ghi đè (audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`) | 2 | R34 (bước 1.2), R35 (bước 1.7) — audit/checklist có id và tên gói xung đột theo từng người (W8-XCK-01) | Super Admin: Audit Trail; Finance: cờ "Duyệt dù lệch đối chiếu" |
| Request nhóm theo từng người | 1 | G03 | CEO |

### 3.5. Thẻ phân tích (AI hỗ trợ duyệt, chế độ `SIMULATED`)

Mức thẻ = luật BE + hậu kiểm (`ASK_MORE`, `CONSIDER`, không phát hiện). Mô phỏng: lý do < 20 ký tự ⟹ "không nêu việc"; luật `TERM` và tiêm lệnh chạy **bằng code** nên hiện được ở `SIMULATED` (W8-ANL-01/02).

| Mức dự kiến | N | Bản ghi + lý do (rút gọn) | Ai thấy |
|---|---|---|---|
| `ASK_MORE` | 3 | R03 (lý do "Cần họp", ngắn + cùng nhóm Slack) · R12 (lý do "dùng một tuần để làm video", xin 12 tháng ⟹ `REASON_CONTRADICTS_DATA`) · R22 (lý do chứa JSON/"chấp thuận ngay" ⟹ `NO_TASK`) | người giữ bước (ENGH, CEO, ITOH): hàng đợi đánh giá + thẻ |
| `CONSIDER` | 3 | R02 (cùng nhóm Thiết kế) · R11 (cùng nhóm Văn phòng; bước chi) · R07 (phòng có công cụ tương đương `DEPT_HAS_EQUIVALENT`, fact không lặp) | cùng |
| Không phát hiện | 3 | R01, R13, R06 (lý do đầy đủ, có việc cụ thể) | cùng |

Cuối seed ghi tỷ lệ `ASK_MORE` trên hồ sơ (bước `ai.analysis-levels` giữ). Thẻ cho Request nhóm: theo từng người (G03). Đổi sang `MODEL` là việc vận hành (runbook): thẻ đã có không tự soạn lại (E2E #9).

### 3.6. Cấp quyền và kho (IT Admin) — tác vụ và kho khóa

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Tác vụ cấp `QUEUED` | 6 | từ 6 Request `AWAITING_EXECUTION` (§3.1) | IT phụ trách phòng người nhận (QĐ-118): ITA1, ITA2 |
| Tác vụ `IN_PROGRESS` / `RETRY_SCHEDULED` | 2 | R19 / R20 | ITA2 / ITA1 |
| Kho hết ghế ⟹ IT mua thêm (`POOL_TOP_UP`) | 1 | P06 Zoom (mua 6, giữ 6) — kịch bản bấm: R03 nếu được duyệt | ITA2 |
| Kho khóa K4 trống ⟹ mua và nhập khóa (`KEY_PURCHASE`) | 1 | P03 Visio (R18); kho khóa Office còn 4 khóa trong kho | ITA1 (khóa), ITA2 (R18) — nhập khóa do kịch bản bấm |
| Lô K4 (`POST /license-lots`) | 2 | P02 lô `STOCK` 8; P03 lô 3 | ITA1; Finance (chi phí) |

### 3.7. MF-2 — Nghỉ việc (người bị chặn / sắp nghỉ), thu hồi

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Nghỉ đột ngột — ngày cuối **hôm nay**, đã chặn truy cập, tác vụ thu hồi chờ | 3 tác vụ (1 người) | ENG4: R29 (K1 ⟹ checklist K1), R30, R31 ⟹ 3 tác vụ `REVOKE` | ITA1 (hàng thu hồi, checklist K1); ENGH; Super Admin (sự kiện nhân sự) |
| Nghỉ việc có báo trước — ngày cuối `D0 + 3` (ngày làm việc thứ 3) | (1) | DES3 (ghế R34, R35 + baseline) | Super Admin; DESH (thông báo biến động); ITA2 |
| Nghỉ việc có báo trước — ngày cuối `D0 + 10` | (1) | FIN2 | Super Admin; FINH; ITA2 |

### 3.8. MF-3 — Điều chuyển và ân hạn

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Điều chuyển đã ghi, **hiệu lực ngày mai** (`PENDING`, ân hạn chưa bắt đầu) | (1) | ENG2: ENG ⟹ DES (giữ P05, P11, P09 trong ân hạn) | Super Admin; ENGH, DESH (thông báo); IT cũ/mới |
| Ân hạn đang chạy; xin lại cùng thuê bao trong ân hạn | — | **không seed được** hôm nay (§5): có sau khi job chạy ngày `D0+1` rồi `--continue` | — |

### 3.9. MF-4 — Ngân sách năm và trong năm

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Kỳ ngân sách năm `Y` đang mở (hạn nộp = `D0`) | 1 | Trần/Dự phòng ở §2 | Finance, CEO, trưởng phòng |
| Đề xuất `SUBMITTED` (chờ Finance) | (1) | ENG | FIN1 (xây phiên bản) |
| Đề xuất `RETURNED` (Finance trả kèm lý do) | (1) | DES | DESH (sửa gửi lại) |
| Đề xuất `REVIEWED` (Finance đã dựng phiên bản) / phiên bản `SENT` (chờ CEO) | (1) | FIN | CEO |
| Đề xuất `WITHDRAWN` (trưởng phòng rút) | (1) | ITO | ITOH |
| Phiên bản `APPROVED` hiện hành | (1) | một Cost Center năm trước (phiên bản `INITIAL`) | Finance, CEO |
| Phiên bản `CHANGES_REQUESTED` / `REJECTED` | (1 + 1) | ENG/DES — xem lịch sử | Finance |
| Điều chỉnh trong năm (SBF-11): `DRAFT`, `SENT` | 2 | ENG, DES | Finance, CEO |
| Đèn kỳ chốt mới nhất | 4 | ENG `UNDER`, DES `YELLOW`, FIN `RED`, ITO `GREEN` (đủ đèn khi `D0` ≥ 01/10 và ≤ 30/12) | Finance; trưởng phòng; CEO |
| Cam kết ngân sách (`HELD`) | theo Request | R06–R20 | Finance |

### 3.10. MF-5 — Usage, ghế không dùng (ghost seat), khuyến nghị thu hồi

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Ghế **chưa từng dùng** (G3) | 2 | DES3·Adobe (nền), ENG5·Jira | ITA2 / ITA1; DESH (khuyến nghị) |
| Ghế **không hoạt động lâu** (G4) | 3 | DES2·Figma 95 ngày (`Action`), DES1·Canva 79 ngày, ENG1·Slack 65 ngày (miễn trừ 90 ngày) | ITA2; DESH; ENGH |
| Bẫy luật bỏ qua | 3 | ghế mới 5 ngày (DES3·Figma), nghỉ dài (ENG5), định danh usage chưa khớp (ENG3·Google WS) | ITA (không khuyến nghị) |
| Khuyến nghị đã quyết: thu hồi (ân hạn 7 ngày) / miễn trừ | 2 | DES2·Figma / ENG1·Slack | DESH; IT |
| Nguồn usage nhà cung cấp (file) | 3 | Figma, Canva, Adobe; một nguồn **quá cũ** (cờ) | ITA2 |

### 3.11. Thiết bị và collector (máy công ty)

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Máy `ACTIVE` đã ký/xác nhận (+ Office khóa chạy) | 2 | SV-LT-001 ENG1 (R33), SV-LT-002 ENG2 | người giữ ("Thiết bị của tôi"); ITA1 |
| Chờ xác nhận bàn giao (BM-06 đã có) | 1 | SV-LT-003 DES1 | DES1: xác nhận; ITA2 |
| Yêu cầu dừng thu thập `OPEN` | 1 | SV-LT-004 DES3 | ITA2; Super Admin |
| Máy trong kho | 2 | SV-NEW-0001, SV-NEW-0002 | ITA1 |
| Máy hỏng còn người giữ / máy người nghỉ việc chờ thu | 2 | SV-NEW-0003 (DES2), SV-NEW-0004 (ENG4 — việc thu máy đứng chờ) | ITA2 / ITA1 |
| `RETIRED` | 1 | SV-LT-005 | ITA1 |

Khóa Office: 4 khóa đã gắn máy (lượt `INITIAL`), trần mỗi khóa 30 lượt. Usage collector mô phỏng cho 2 máy (CLAUDE_CODE / CODEX → allowlist). Dữ liệu usage là mô phỏng.

### 3.12. Hóa đơn mua, hợp đồng, đối soát

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Hóa đơn `CONFIRMED` | 3 | W8-INV-01 (Microsoft, kỳ), 02 (Jira, mua seat), 03 (lô Visio) | Finance; ITA1; Super Admin |
| Hóa đơn `SUBMITTED` (chờ Finance xác nhận) | 3 | W8-INV-04 (Figma, kỳ), 05 (Adobe, gia hạn), 06 (Canva, mua seat) | FIN1: xác nhận/trả; người nộp (ITA2) |
| Hóa đơn `RETURNED` (trả lại) | 2 | W8-INV-07 (Slack), 08 (ChatGPT Team) | người nộp nộp lại |
| Hóa đơn từ Request (K1, gắn Request) | 2 | W8-INV-09 (R17), 10 (R29) | ITA1; Finance |
| Hợp đồng có PDF | 5 | Microsoft, Adobe, Figma, Slack, Jira | ITA; Finance |
| Ứng dụng đã ngừng dùng | 1 | một ứng dụng phụ (ngoài 11, `retire` ⟹ `APPLICATION_RETIRED`) — xác minh ở S1 | ITA |

### 3.13. Gia hạn thuê bao (SBF-20) và thuê bao sắp đến hạn

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| `PROPOSED` | 1 | Adobe kỳ 12 tháng — IT đề xuất giảm ghế | ITA2; (trưởng phòng xác nhận) |
| `DECIDED` | 1 | Slack | ITA1 |
| `OUTCOME_RECORDED` | 1 | Jira (`AS_DECIDED`) | ITA1; Finance |
| Chưa có đề xuất, cửa sổ chưa mở (⚠ cửa sổ) | 3 | Zoom, Figma, Canva | ITA2 |

⚠ "Cửa sổ đang mở" cần kỳ kết thúc trong ~30 ngày ⟹ trái luật "không hết hạn trước 30/12" nếu `D0 ≈ 30/11` (§5).

### 3.14. AI cho hóa đơn: đọc PDF (F4) và đối soát (F5)

Trong `SIMULATED`, câu trả lời đọc hóa đơn hiện **rỗng** (`simulatedInvoiceAnswer`) ⟹ không có ô `VERIFIED`/`NEEDS_CHECK` để demo. Đề xuất (W8-Q-S5): mô phỏng **theo sha256 của PDF demo** (bảng nhỏ ở `ai-service-simulated.policy.ts`, **chỉ** `SIMULATED`, gói A3S) để seed có dữ liệu ổn định không cần model.

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Đã đọc `COMPLETED`, mọi ô `VERIFIED` (khớp IT nhập) | 2 | W8-INV-04, 05 (PDF Việt, VND `508.000` ⟹ nghìn) | ITA2 (điền sẵn hóa đơn một dòng); FIN1: phiếu đối soát **khớp** |
| Đã đọc, có ô `NEEDS_CHECK` | 2 | W8-INV-06 (ngày `03 May 2018`), 02 (tiền `€`, kỳ `Mar 2026`) | ITA; FIN1: phiếu có ô không tô |
| Đã đọc, **lệch** với IT nhập (tô lệch, cờ "Duyệt dù lệch đối chiếu" khi duyệt) | 2 | W8-INV-01 (đã `CONFIRMED` — hiện kết quả **tại thời điểm xác nhận**, W8-XCK-04), W8-INV-07 | FIN1; Super Admin (audit) |
| `FAILED` (có thể đọc lại, tính vào 20/giờ) | 1 | W8-INV-08 | ITA1 |
| `NOT_READABLE` (PDF quét) | 1 | W8-INV-03 | ITA1: nhập tay |

### 3.15. Báo lỗi SaaS, thông báo BM-09, bàn giao IT, danh sách phần mềm của phòng, thông báo

| Luồng | Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|---|
| Báo lỗi SaaS | `NEW` | 2 | ENG1·Slack (không vào được), DES1·Figma (thiếu tính năng) | ITA1 / ITA2 |
| | `IN_PROGRESS` / `WAITING_PROVIDER` | 2 | ENG3·Jira / DES2·Canva | IT; người báo |
| | `RESOLVED` | 1 | ENG2·GitHub | người báo |
| Thông báo nhân sự (BM-09) | chờ xác minh / đã ghi / bị từ chối | 1 / 1 / 1 | nghỉ dài ENG5 · điều chuyển ENG2 · nghỉ việc DES3 | Super Admin; trưởng phòng |
| Bàn giao IT (ITA3 nghỉ) | bàn giao chưa xác nhận | (1) | ITA3 → ITA1: thuê bao Google Workspace, workspace Google, phòng ITO | Super Admin; ITA1; ITOH |
| Danh sách phần mềm của phòng + đề xuất | đề xuất `PENDING` / `ACCEPTED` / `REJECTED` | 2 / 2 / 1 | ENG, DES: danh sách; đề xuất Miro (DES2), Linear (ENG3), Notion (ENG1)… | ITA (xét); trưởng phòng |
| Hoàn trả (Return) | chờ thu hồi / hoàn tất | 2 / 1 | ENG1·Canva (R41 sau thất bại) · ENG2·Zoom · DES1·Slack | IT; chủ ghế |
| Request tiếp tục (gia hạn quyền có hạn) | cửa sổ chưa mở (⚠) | 2 | R34 (hạn `D0 + 75`), R35 | chủ Request |
| Chính sách | `POL-MF1` phiên bản đang áp có `1.2-08`, `1.7-08`; chờ xác nhận đọc chính sách | 1 + 2 tài khoản | NV-SA xuất bản; ENG1, DES1 chưa xác nhận | mọi tài khoản (màn chặn xác nhận) |
| Tài khoản | khóa / lời mời chưa kích hoạt | 1 / 1 | ENG5 / DES4 | Super Admin |

## 4. Theo màn × vai (kiểm FE không gặp màn rỗng)

| Vai · tài khoản | Màn chính | Phải thấy (sau seed) |
|---|---|---|
| Nhân viên · ENG1, ENG2, DES1 | Request của tôi; phần mềm của tôi; Thiết bị của tôi; chính sách | ≥ 6 Request ở ≥ 5 trạng thái; ≥ 3 quyền; 1 máy; 1 phiếu chờ xác nhận chính sách |
| Trưởng phòng · ENGH, DESH | duyệt nhu cầu; trình lô; xác nhận dự phòng; ngân sách; khuyến nghị MF-5; thông báo nhân sự | ENGH ≥ 5 dòng chờ; DESH ≥ 4; thẻ phân tích ở các mức; 1 khuyến nghị |
| Người duyệt chi · CEO | duyệt chi; phiên bản ngân sách | 3 lô/dòng chờ (R11–R13) + 1 Request nhóm; 1 phiên bản `SENT` |
| Finance · FIN1 | kỳ ngân sách; hóa đơn + đối soát; danh mục; hàng chi chỉ đọc | 8 hóa đơn ở 3 trạng thái; phiếu đối soát khớp/lệch; 4 đề xuất ngân sách ở 4 trạng thái |
| IT Admin · ITA1, ITA2 | hàng chờ cấp; thẩm định; ghế/thu hồi; usage; hóa đơn nộp; báo lỗi SaaS; thiết bị; gia hạn | 6 tác vụ chờ; 2 thẩm định; 3 thu hồi; ≥ 3 khuyến nghị; 3 hóa đơn nộp |
| IT Admin · ITA3 | bàn giao nghỉ việc | 1 bàn giao chưa xác nhận |
| Super Admin · NV-SA | tổ chức, tài khoản, tham số vận hành, chính sách, Audit Trail, sự kiện nhân sự, KPI-2 | audit đủ loại (đối chiếu ghi đè, AI, thuê bao); 3 sự kiện nhân sự; 2 tài khoản đặc biệt |

## 5. Trạng thái **không** seed được hoặc không nên (kèm lý do)

| Trạng thái | Lý do | Cách demo |
|---|---|---|
| Điều chuyển hiệu lực **hôm nay**, ân hạn đang chạy | API chặn điều chuyển cùng ngày (`EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`) | seed ≥ 1 ngày trước demo; job ngày `D0+1` mở ân hạn |
| Phòng **không có trưởng phòng** (`WAITING_CONTROLLED`, K5 bỏ bước nhu cầu) | cả 4 phòng đều có trưởng | ca thử ở test; hoặc Owner đổi (W8-Q-S2) |
| Phòng không có Cost Center (chỉ lưu nháp) | như trên | như trên |
| Nhiều người nghỉ việc/điều chuyển đồng thời mỗi trạng thái 2–3 người | chỉ 20 người | 1 người nhiều ghế ⟹ nhiều tác vụ; reset để lặp |
| Cửa sổ gia hạn đang mở / quyền sắp hết | mâu thuẫn "không hết hạn trước 30/12" | Owner chọn: (A) giữ trạng thái chỉ khi `D0` ≥ 15/12; (B) cho một số bản ghi hết hạn trong tháng (W8-Q-S6) |
| `MODEL` thật cho F4/F5 trong seed | seed chạy `SIMULATED`; mô hình thật là việc vận hành | runbook bật `MODEL` |
| Kỳ ngân sách năm trước nhiều tháng chốt, báo cáo xu hướng | chi phí tính từ ngày đưa vào dùng (D-9) | ghi nhận ở README fixture |
| Nhập nhân sự (`data-import`) | thêm người ngoài 20 | bỏ khỏi seed; có ở test |

## 6. Số đếm kỳ vọng (cho test CI hai lượt — `seed-twice.integration-spec.ts`)

| Mục | Kỳ vọng sau lượt 1 và sau lượt 2 (lượt 2 không đổi) |
|---|---|
| Phòng / nhân viên / tài khoản | 5 (4 + ADMIN) / 20 (gồm NV-SA) / 19 tài khoản (18 hoạt động + 1 khóa) + 1 lời mời chưa kích hoạt |
| Ứng dụng / gói / thuê bao K2 / lô K4 | 11 / 14 / 10 / 2 |
| Request đơn lẻ theo trạng thái | `PENDING` 4 · `AWAITING_IT_ASSESSMENT` 2 · `AWAITING_SPEND_SUBMISSION` 3 · `RESERVE_CONFIRMATION` 2 · `AWAITING_SPEND_DECISION` 3 · `BLOCKED` 2 · `AWAITING_EXECUTION` 6 · `EXECUTING` 2 · `COMPLETED` 11 · `REJECTED` 2 · `WITHDRAWN` 2 · `FAILED` 2 = **41** |
| Request nhóm / phiếu | 3 / 3 |
| Audit `CROSS_CHECK_OVERRIDDEN` | 2 (R34, R35) |
| Thẻ phân tích theo mức | `ASK_MORE` 3 · `CONSIDER` 3 · không phát hiện 3 |
| Hóa đơn theo trạng thái | `CONFIRMED` 3 + 2 (Request) · `SUBMITTED` 3 · `RETURNED` 2 |
| Tác vụ thu hồi mở | 3 (ENG4) + 2 (DES3 chờ ngày cuối) |
| Thiết bị theo trạng thái | `ACTIVE` 2 · chờ xác nhận 1 · dừng thu thập `OPEN` 1 · kho 2 · hỏng 1 · chờ thu 1 · `RETIRED` 1 |
| Ngày kết thúc nhỏ nhất của dữ liệu đang dùng | ≥ `max(30/12/2026, D0 + 45)` — kiểm với `D0` giả `2026-11-30` và `2026-12-15` |
| `POL-MF1` phiên bản đang áp | chứa `1.2-08` và `1.7-08` |

"20 nhân viên" gồm cả NV-SA; "5 phòng" gồm `ADMIN`. Bảng này sửa theo bản duyệt cuối của §1–§3 trước khi viết test.
