# SEED-TABLE — Dữ liệu demo gọn của đợt 8 (01/12/2026, bản 1.1 — để Owner và nhóm FE duyệt **trước** khi code)

> **Bản 1.1 (01/12):** áp soát độc lập và trả lời Owner 01/12 — mọi trạng thái Request dùng đúng tên enum `AccessRequestState`; giới hạn là 10 Request mới/người/tuần (không phải "3 đang mở"); phòng `ITO` không có trưởng phòng; 19 người; 10 hóa đơn; bản ghi không trùng gói; người điều chuyển không có Request mở; thêm bảng ánh xạ v4→v5 (§7).
> Đây là **đề xuất dữ liệu**, chưa có code và chưa dựng thử qua API. Mỗi bản ghi phải làm được bằng API công khai / repo sở hữu (SPEC §5.8); chỗ chưa chắc ghi `(xác minh ở gói …)`. Duyệt bảng này ⟹ gói S0–S4 mới được code.
> Fixture mới `shared-demo-v5` dựng **song song** `shared-demo-v4`, chuyển `test/flows` + spec seed sang v5 rồi **xóa v4 trong đợt** (Owner 01/12). Mọi danh tính, email, giá đều **hư cấu/mô phỏng**.

## 0. Quy ước

- `D0` = ngày nghiệp vụ lúc chạy seed, múi giờ tổ chức `Asia/Ho_Chi_Minh`; `Y` = năm của `D0`. Mọi ngày là `D0 ± k`; không ngày tuyệt đối. Seed lại **ngày demo hoặc 1–2 ngày trước** (một số trạng thái neo theo `D0`).
- **Không gì hết hạn trước 30/12/2026** (và trước `D0 + 45`): mọi quyền/hợp đồng/thuê bao/hạn đang dùng kết thúc ≥ `max(30/12/2026, D0 + 45)`. Trạng thái "sắp hết hạn / cửa sổ đang mở" cần ngày kết thúc gần ⟹ ghi ở §5 (⚠), Owner quyết (W8-Q-S6).
- Mật khẩu: Super Admin `SEED_SUPER_ADMIN_PASSWORD`, mọi tài khoản khác `SEED_DEMO_ACCOUNT_PASSWORD` (không ghi ở đây). Email `…@saoviet.example`.
- Thẻ Request: lý do bắt đầu bằng `[W8-Rnn]` (khóa tìm lại khi chạy lại). Bản ghi khác tìm theo mã nghiệp vụ (mã nhân viên, tên gói, số hóa đơn `W8-INV-nn`, hostname).
- **Giới hạn Request mới:** mỗi người tối đa **10** Request cấp mới trong **tuần lịch** (thứ Hai–Chủ nhật), kể cả Request đã rút/bị từ chối và dòng của Request nhóm (`REQUEST_OPEN_NEW_LIMIT`, tối đa 20). Seed giữ mỗi người **≤ 8** (còn 2 lượt cho demo); bảng đếm ở §3.1. Không còn luật "tối đa 3 đang mở".
- **Quy tắc "2–3 bản ghi mỗi trạng thái":** áp cho bản ghi **được thao tác** (Request, tác vụ, hóa đơn, báo lỗi…). Luồng gắn đơn vị ít (4 phòng, 19 người) có 1 bản ghi mỗi trạng thái hoặc nhiều tác vụ dưới một người — ghi `(1)` ở cột N; muốn thao tác lại thì reset (`pnpm seed:reset`). W8-Q-S2.
- "Ai thấy": tài khoản nào mở màn nào thấy bản ghi (`meGet` quyết menu theo vai; trưởng phòng thêm `managerScope`).

## 1. Tổ chức, người, tài khoản (4 phòng nghiệp vụ + `ADMIN`; 19 người gồm Super Admin; 18 tài khoản + 1 lời mời chưa kích hoạt)

| Phòng | Tên | Trưởng | IT Admin phụ trách | Cost Center | Vai trong demo |
|---|---|---|---|---|---|
| `ADMIN` | Quản trị hệ thống (phòng khởi đầu do lệnh cài đặt tạo, không tính vào 4) | — | — | — | Chỉ Super Admin |
| `ENG` | Phòng Kỹ thuật | NV-ENGH | NV-ITA1 | CC-ENG | Phần lớn Request; Request nhóm; phiếu nhiều mục |
| `DES` | Phòng Thiết kế | NV-DESH | NV-ITA2 | CC-DES | Ngân sách sát (dùng dự phòng, bị chặn); đối chiếu cùng nhóm; usage Figma/Canva/Adobe |
| `FIN` | Phòng Tài chính - Kế toán | NV-FINH | NV-ITA2 | CC-FIN | Finance, Người duyệt chi; ngân sách nhỏ (bị chặn) |
| `ITO` | Phòng Công nghệ thông tin | **— (cố ý không có trưởng phòng)** | NV-ITA3 (sắp nghỉ ⟹ bàn giao cho NV-ITA1) | CC-ITO | Request của IT Admin **chờ vì không có trưởng** (`WAITING_CONTROLLED`); ngân sách dựng từ baseline |

| Mã | Họ tên | Email đăng nhập | Vai (một vai) | Phòng | Vai trong demo (rút gọn) |
|---|---|---|---|---|---|
| NV-SA | Hệ thống Quản trị | `system.admin@saoviet.example` | SUPER_ADMIN | ADMIN | Tổ chức, tài khoản, tham số, chính sách, audit, sự kiện nhân sự |
| NV-CEO | Nguyễn Văn An | `an.nguyen@…` | SPENDING_APPROVER | FIN | Duyệt chi; quyết phiên bản ngân sách; không là bên của Request |
| NV-FINH | Phan Thị Ngọc | `ngoc.phan@…` | MANAGER (trưởng FIN) | FIN | Duyệt nhu cầu FIN; đề xuất ngân sách; ghế Figma không hoạt động 95 ngày; bẫy Slack |
| NV-FIN1 | Trịnh Văn Phúc | `phuc.trinh@…` | FINANCE (một người) | FIN | Kỳ ngân sách, hóa đơn, đối soát, thuế |
| NV-FIN2 | Dương Thị Thảo | `thao.duong@…` | EMPLOYEE | FIN | Request bị chặn/K5; **nghỉ việc có báo trước (ngày cuối `D0 + 10`)** |
| NV-ENGH | Lê Minh Cường | `cuong.le@…` | MANAGER (trưởng ENG) | ENG | Duyệt nhu cầu, trình lô, Request nhóm; Request tự gửi một bước |
| NV-ENG1 | Phạm Thu Dung | `dung.pham@…` | EMPLOYEE | ENG | Phiếu T01; nhiều ghế; hoàn trả; máy SV-LT-001 |
| NV-ENG2 | Hoàng Văn Em | `em.hoang@…` | EMPLOYEE | ENG | Đối chiếu X2; K1; máy SV-LT-002 |
| NV-ENG3 | Vũ Thị Giang | `giang.vu@…` | EMPLOYEE | ENG | Phiếu T02; đối chiếu X3 ở bước chi |
| NV-ENG4 | Lương Hoàng Phi | `phi.luong@…` | EMPLOYEE | ENG | **Nghỉ đột ngột: ngày cuối hôm nay** (3 ghế ⟹ 3 tác vụ thu hồi; 3 Request mở ⟹ `CANCELLED`) |
| NV-ENG5 | Phạm Anh Tuấn | `tuan.pham@…` | EMPLOYEE | ENG | **Tài khoản bị khóa**; nghỉ dài từ hôm nay (BM-09); ghế Jira chưa từng dùng |
| NV-DESH | Bùi Ngọc Khánh | `khanh.bui@…` | MANAGER (trưởng DES) | DES | Xác nhận dự phòng; khuyến nghị thu hồi (MF-5); Request K5 tự gửi |
| NV-DES1 | Đỗ Thị Lan | `lan.do@…` | EMPLOYEE | DES | Đối chiếu X1; dùng dự phòng; ghế Figma; máy SV-LT-003 |
| NV-DES2 | Ngô Văn Mạnh | `manh.ngo@…` | EMPLOYEE | DES | Đề xuất phần mềm mới; TERM lệch; bị chặn; ghế Slack không hoạt động |
| NV-DES3 | Trương Thị Hoa | `hoa.truong@…` | EMPLOYEE | DES | Phiếu T03; duyệt kèm xác nhận đối chiếu; **nghỉ việc ngày cuối `D0 + 3` (ngày làm việc thứ 3)** |
| NV-DES4 | Đặng Quốc Huy | (chưa kích hoạt) | — (lời mời chưa kích hoạt) | DES | **Điều chuyển DES → FIN hiệu lực `D0 + 1`**; không có Request nào |
| NV-ITA1 | Lý Minh Quân | `quan.ly@…` | IT_ADMIN | ITO | IT phụ trách ENG; chủ thuê bao M365, GitHub, Jira, Slack, ChatGPT; nhận bàn giao |
| NV-ITA2 | Mai Thị Rạng | `rang.mai@…` | IT_ADMIN | ITO | IT phụ trách DES, FIN; Figma, Canva, Adobe, Zoom; thẩm định phần mềm mới |
| NV-ITA3 | Kim Văn Tú | `tu.kim@…` | IT_ADMIN | ITO | IT phụ trách ITO; **nghỉ việc ngày làm việc thứ 3 từ hôm nay**; chủ Google Workspace; bàn giao IT |

19 nhân viên (kể cả Super Admin) = 17 tài khoản hoạt động + NV-ENG5 (khóa) + NV-DES4 (lời mời chưa kích hoạt); 1 Super Admin, 1 Người duyệt chi, 1 Finance, **3** trưởng phòng, 3 IT Admin, 10 nhân viên. Một vai mỗi tài khoản (`QĐ-95a`).
Mỗi IT Admin phụ trách tối đa 4 phòng (`IT_ADMIN_DEPARTMENT_LIMIT`): NV-ITA1 (ENG), NV-ITA2 (DES, FIN), NV-ITA3 (ITO). Super Admin nhận cảnh báo phòng `ITO` thiếu trưởng phòng (danh sách cảnh báo phòng).

## 2. Danh mục: 11 ứng dụng, 14 gói, giá mô phỏng

Giá VND/ghế/tháng, **làm tròn từ giá niêm yết công khai theo tỷ giá tròn (≈ 25.000 đ/USD), không phải báo giá** — Owner/FE duyệt bảng này (W8-Q-S7). Nhóm chức năng dùng cho đối chiếu "cùng nhóm" (gán qua API danh mục nhóm có sẵn — xác minh ở gói S1). Cột Mua/Giữ/Trống là **đề xuất**, chốt ở S1 sau khi cộng ghế do Request cấp.

| Mã gói | Ứng dụng · gói | Kiểu | Giá mô phỏng | Mua | Giữ sau seed | Trống | IT phụ trách | Nhóm chức năng | Vai trong demo |
|---|---|---|---|---|---|---|---|---|---|
| P01 | Microsoft 365 · Business Standard | K2 | 320.000 / tháng | 12 | 9 | 3 | ITA1 | Văn phòng | Kho còn ghế (R24); X3 giữ |
| P02 | Microsoft 365 · Office Home & Business 2024 | K4 `DEVICE_KEY` | lô `STOCK` 8 × 3.500.000 | 8 | 4 khóa | 4 | ITA1 | Văn phòng | Gắn máy bằng khóa (thiết bị) |
| P03 | Microsoft 365 · Visio Standard 2024 | K4 `ACCOUNT` | lô 3 × 2.900.000 | 3 | 0 | 3 | ITA1 | Văn phòng | R26 cấp khóa từ kho khóa (cần nhập khóa) |
| P04 | Google Workspace · Business Standard | K2 | 360.000 / tháng | 10 | 6 | 4 | ITA3 | Văn phòng | Tương đương M365 (X3); chủ ITA3 ⟹ bàn giao |
| P05 | Slack · Pro | K2 | 220.000 / tháng | 10 | 5 | 5 | ITA1 | Giao tiếp | X2 giữ; nhiều Request |
| P06 | Zoom · Workplace Pro | K2 | 400.000 / tháng | 6 | 6 | **0** | ITA2 | Giao tiếp | **Kho hết ghế** (IT mua thêm) |
| P07 | Figma · Professional | K2 `MEMBERS`, xuất hóa đơn sau | 375.000 / tháng | 8 | 6 | 2 | ITA2 | Thiết kế | X1 giữ; MF-5 ghế không dùng |
| P08 | Canva · Teams | K2 | 250.000 / tháng | 6 | 3 | 3 | ITA2 | Thiết kế | Ứng dụng X1 xin; nguồn usage |
| P09 | GitHub · Team | K2 | 100.000 / tháng | 8 | 4 | 4 | ITA1 | Phát triển | Nhiều Request |
| P10 | Adobe · Creative Cloud for teams (All Apps) | K2, kỳ 12 tháng | 1.500.000 / tháng | 4 | 3 | 1 | ITA2 | Thiết kế | Dự phòng; gia hạn SBF-20; ghế G3 |
| P11 | Jira · Standard | K2 | 190.000 / tháng | 8 | 5 | 3 | ITA1 | Phát triển | Hóa đơn; ghế nền |
| P12 | ChatGPT · Team | K2 | 625.000 / tháng | 3 | 1 | 2 | ITA1 | Trợ lý AI | Bị chặn ngân sách; TERM lệch |
| P13 | ChatGPT · Plus | K1 (cá nhân, không thuê bao) | giá tham chiếu 500.000 / tháng; xin 3 tháng | — | — | — | — | Trợ lý AI | K1 mua khi cấp; checklist thu hồi K1 |
| P14 | Cổng Nhân sự Nội bộ (nội bộ, không phí) | K5 | 0 | — | — | — | ITA1 | Nội bộ | Request nội bộ, không kiểm ngân sách |

- Ứng dụng: Microsoft 365, Google Workspace, Slack, Zoom, Figma, Canva, GitHub, Adobe, Jira, ChatGPT (10 SaaS) + Cổng Nhân sự Nội bộ (11, **không phải SaaS**: để chạy luồng `K5`; W8-Q-S3).
- **Ghế nền (baseline):** ghế người đang giữ từ trước hệ thống (nhập baseline rồi đóng baseline) = cột "Giữ" trừ các ghế do Request đã cấp (R31–R39, khoảng 9 ghế); người giữ cụ thể chốt ở S1 theo §3.10. Mọi ghế nền cấp lùi ngày hợp lệ. Ghế nền của người nghỉ đột ngột NV-ENG4: P07, P09.
- **Ngân sách:** năm `Y` — mỗi Cost Center có **phiên bản `APPROVED` hiện hành** (`INITIAL`) để kiểm ngân sách của Request chạy: ENG 90.000.000; DES 52.000.000 (sát mức ⟹ dùng dự phòng/bị chặn); FIN 14.000.000 (nhỏ ⟹ bị chặn); ITO 25.000.000; Trần năm 6,0 tỷ, Dự phòng kho 300 triệu. Kỳ **`Y+1`** mở để các phòng đề xuất (§3.9). Con số tinh chỉnh ở S1 để đèn kỳ chốt ra đủ XANH/VÀNG/ĐỎ.
- **Hợp đồng/hóa đơn mua:** 5 hợp đồng có PDF (Microsoft, Adobe, Figma, Slack, Jira), hóa đơn W8-INV-01…10 (§3.12), thuế 5 nhà cung cấp.

## 3. Theo luồng: bản ghi, trạng thái, ai thấy

Cột **N** = số bản ghi. Mã gói P01… ở §2. Tên trạng thái Request là enum `AccessRequestState` (`prisma/models/requests.prisma`); kết quả phụ (`SpendBatchItemOutcome`, `BudgetCheckOutcome`) ghi riêng.

### 3.1. MF-1 — Request xin phần mềm (đơn lẻ): 50 Request đã gửi (15 trạng thái) + 2 bản nháp `DRAFT`

| Trạng thái (`AccessRequestState`) | N | Bản ghi `[W8-Rnn]` — người · gói | Ai thấy ở màn nào |
|---|---|---|---|
| `AWAITING_REQUESTER_REVISION` (bị **trả về bổ sung**) | 3 | R01 ENG1·P09 (trưởng phòng trả) · R02 DES2·P08 (trưởng phòng trả) · R03 ENG3·đề xuất "Linear" (IT thẩm định trả) | chủ Request: "Request của tôi" (nhập bổ sung `replyNote` rồi gửi lại); người trả |
| `PENDING` (chờ trưởng phòng duyệt nhu cầu) | 3 | R04 DES1·P08 (đối chiếu **X1**) · R05 ENG2·P06 (đối chiếu **X2**, lý do ngắn) · R06 ENG1·P07 (T01; **đã gửi lại kèm `replyNote`**; lý do chứa chỉ dẫn cho AI — ca tiêm lệnh) | ENGH (R05, R06), DESH (R04): hàng duyệt nhu cầu; chủ Request |
| `WAITING_CONTROLLED` (nhu cầu không có người giữ hợp lệ) | 3 | R07 ITA1·P05 · R08 ITA2·P05 · R09 ITA3·P06 — Request cá nhân của IT Admin, phòng `ITO` **không có trưởng phòng** | chủ Request; **Super Admin** (cảnh báo); không ai duyệt được tới khi có trưởng phòng |
| `AWAITING_IT_ASSESSMENT` (phần mềm mới chờ IT thẩm định) | 2 | R10 DES2·đề xuất "Miro" · R11 DES3·đề xuất "Notion" | ITA2 (hàng thẩm định); Finance chỉ đọc |
| `IT_REJECTED` (IT từ chối ở cổng thẩm định) | 2 | R12 ENG3·"Whimsical" (không kiểm soát được) · R13 DES1·"Penpot" (không đủ điều kiện danh mục) | chủ Request; IT |
| `AWAITING_SPEND_SUBMISSION` (chờ trưởng phòng trình lô) | 7 | **Trong hàng chờ trình** (3): R14 ENG1·P11 (T01) · R15 ENG3·P05 (T02) · R16 DES3·P05 (T03). **Kết quả mục lô `AWAITING_RESERVE_CONFIRMATION`** (dùng dự phòng, chờ trưởng phòng xác nhận) (2): R17 DES3·P06 (T03) · R18 DES1·P04. **Kết quả mục lô `STOPPED`** (kiểm ngân sách `BLOCKED`, lý do `OVER_RESERVE`; Request ở lại hàng của trưởng phòng) (2): R19 FIN2·P12 · R20 DES2·P09 | ENGH (R14, R15), DESH (R16, R17, R18: xác nhận dự phòng), người bị chặn + trưởng phòng (R19, R20) thấy lý do; Finance (khoản bị chặn) |
| `AWAITING_SPEND_DECISION` (lô chờ Người duyệt chi) | 3 | R21 ENGH·P06 (trưởng phòng tự gửi, một bước) · R22 ENG3·P04 (T02; đối chiếu **X3**: bước 1.2 đã duyệt kèm xác nhận, còn `1.7`) · R23 DES2·P12 (lý do "dùng một tuần", xin 12 tháng — TERM lệch) | CEO: hàng duyệt chi; ENGH/DESH xem lô đã trình; Finance chỉ đọc |
| `AWAITING_EXECUTION` (IT cấp) | 5 | R24 ENG1·P01 (cấp từ kho) · R25 ENG2·P13 (K1, IT mua) · R26 DES3·P03 (K4, kho khóa chưa nhập) · R27 FIN2·P14 (K5) · R28 DESH·P14 (K5) | ITA1 (R24, R25), ITA2 (R26, R27, R28): hàng chờ cấp (tác vụ `QUEUED`) |
| `EXECUTING` (đang cấp) | 2 | R29 DES1·P05 (tác vụ `IN_PROGRESS`) · R30 ENG2·P09 (tác vụ `RETRY_SCHEDULED`) | ITA2 (R29), ITA1 (R30) |
| `COMPLETED` | 9 | R31 ENG1·P05 · R32 ENG2·P05 (giữ cho X2) · R33 DES1·P07 (giữ cho X1) · R34 ENG3·P01 (giữ cho X3) · R35 ENG2·P11 · R36 ENG1·P02 (gắn máy, §3.11) · R37 DES3·P08 (duyệt **kèm xác nhận đối chiếu** ở bước 1.2) · R38 DES3·P10 (xác nhận đối chiếu ở bước chi 1.7) · R39 ENG4·P13 (K1; nghỉ đột ngột ⟹ checklist K1) | chủ Request: "phần mềm của tôi"; IT: ghế đang giữ; Finance: chi đã duyệt |
| `REJECTED` | 2 | R40 DES3·P04 (trưởng phòng từ chối) · R41 FIN2·P10 (Người duyệt chi từ chối) | chủ Request; người từ chối |
| `WITHDRAWN` | 2 | R42 ENG3·P07 (rút trước quyết định đầu) · R43 DES1·P06 (bị trả về bổ sung rồi tự rút) | chủ Request |
| `FAILED` (cấp thất bại, tác vụ `CLOSED_FAILED`) | 2 | R44 ENG1·P08 · R45 DES2·P11 | chủ Request; IT; Super Admin (cảnh báo) |
| `AWAITING_IT_CLOSE` (người gửi rút khi cấp đã thất bại; IT đóng tác vụ) | 2 `(xác minh — có thể không đạt được)` | R46 ENG3·P12 · R47 DES1·P09 | ITA1 / ITA2: đóng tác vụ `CANCELLED`. **Đường thử ở S2b (theo thứ tự):** (1) rút một **dòng của Request nhóm** sau khi cấp dòng đó thất bại (`group-line-withdrawer.service.ts:50`); (2) Request cấp **trực tiếp không bước nhu cầu** (trưởng phòng tự gửi / K5) rồi thất bại rồi rút. Đường Request đơn lẻ **không** dùng được: `withdrawal-writer.service.ts:46-53` cần grant `FAILED`, nhưng người gửi chỉ rút được trước quyết định đầu (`withdrawal.policy.ts:52-80`). **Không đạt ⟹ chuyển §5, bỏ R46/R47, tổng đơn lẻ còn 48** |
| `DRAFT` (bản nháp Request trả phí, **chưa gửi**; lưu bằng `POST /api/v1/access-requests/drafts`, không cần Cost Center, không tính vào giới hạn tuần — `request-limits.repo.ts` loại `DRAFT`) | 2 | D01 ENG1·P12 · D02 DES2·P05 (cộng bản nháp nhóm G04 ở §3.2) | chủ nháp: màn bản nháp (`accessRequestDraftList`) — gửi (`accessRequestDraftSubmit`) hoặc xóa (`accessRequestDraftDelete`); chỉ người đó thấy |
| `CANCELLED` (người thụ hưởng nghỉ việc, `BENEFICIARY_LEFT`) | 3 `(xác minh)` | R48 ENG4·P08 · R49 ENG4·P12 · R50 ENG4·P14 — gửi **trước** khi ghi nghỉ đột ngột của ENG4 | chủ Request (đã nghỉ); IT (kiểm); Super Admin. **Xác minh ở S3** thời điểm hủy (đồng bộ hay do job); do job ⟹ chỉ có sau `D0+1` |

Đếm theo người (Request đơn lẻ + dòng nhóm §3.2; **tối đa 8**, giới hạn 10/tuần): ENG1 8 · ENG2 7 · ENG3 8 · ENG4 4 · DES1 8 · DES2 6 · DES3 7 · FIN2 3 · ENGH 1 · DESH 1 · ITA1–3 mỗi người 1 (đã gồm các dòng của Request nhóm G01–G03; người gửi nhóm là trưởng phòng không bị tính là "được nêu tên").
Không người nào có hai Request/ghế cùng gói (spec fixture kiểm). Gửi theo thứ tự `COMPLETED` trước (để ghế trong kho đúng), `CANCELLED` của ENG4 gửi trước khi ghi nghỉ.
**Chưa có trong seed:** `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` (đã **bỏ**: `currentStateOf` ở `access-request.policy.ts:33-35` gộp về `AWAITING_SPEND_SUBMISSION`, QĐ-97c — ứng viên **trạng thái ma** cho lượt dọn sau); `CANCELLED` với `BENEFICIARY_TRANSFERRED` (cần job, §5). `DRAFT` **có** seed (bản nháp không phải Request đã gửi, không tính vào 50).

### 3.2. Request nhóm (≤ 10 người) — 3 Request đã gửi + 1 bản nháp nhóm

| Trạng thái | N | Bản ghi | Ai thấy |
|---|---|---|---|
| `COMPLETED` | 1 | G01 ENGH → ENG1, ENG2 · P04 Google Workspace | ENGH; ENG1, ENG2; IT |
| `AWAITING_SPEND_SUBMISSION` | 1 (1) | G02 ENGH → ENG2, ENG3 · P08 Canva (trưởng phòng gửi nên không có bước nhu cầu) | ENGH (trình lô) |
| `AWAITING_SPEND_DECISION` | 1 (1) | G03 DESH → DES1, DES2 · P10 Adobe (đối chiếu **theo từng người**: DES1 giữ Figma ⟹ lệch; DES2 không giữ ⟹ qua) | CEO; DESH |
| `DRAFT` (bản nháp **nhóm**, `kind: GROUP`) | 1 (1) | G04 ENGH → ENG1, ENG3 · P10 Adobe (chưa gửi; không tính giới hạn tuần của ENG1, ENG3) | ENGH: màn bản nháp |

Thành viên không có Request mở/ghế cùng gói: G01 (ENG1, ENG2 không có P04), G02 (ENG2, ENG3 không có P08), G03 (DES1, DES2 không có P10; DES2 có R23 là P12; **DES2 chỉ giữ ghế Slack (nhóm Giao tiếp) nên không lệch với Adobe (nhóm Thiết kế)** — ghế Figma không dùng chuyển sang FINH).

### 3.3. Phiếu nhiều mục (gửi 1–6 gói một lần) — 3 phiếu

| Phiếu | N | Mục | Ai thấy |
|---|---|---|---|
| T01 ENG1 | 1 | R06 (`PENDING`), R14 (`AWAITING_SPEND_SUBMISSION`) | ENG1 "trang phiếu"; ENGH quyết nhiều mục |
| T02 ENG3 | 1 | R15 (`AWAITING_SPEND_SUBMISSION`), R22 (`AWAITING_SPEND_DECISION`) | ENG3; CEO quyết nhiều mục một bước |
| T03 DES3 | 1 | R16 (`AWAITING_SPEND_SUBMISSION` trong hàng), R17 (kết quả lô chờ xác nhận dự phòng) | DES3; DESH |

Mục khác trạng thái trong cùng phiếu là hợp lệ sau quyết định từng phần (xác minh ở S2 thứ tự quyết định dựng được).

### 3.4. Đối chiếu chính sách khi duyệt (câu `1.2-08`, `1.7-08`)

`POL-MF1` có phiên bản **đang áp** chứa hai câu (kiểm + bổ sung qua API Super Admin nếu thiếu). Seed trả lời checklist **trung thực**: người giữ gói cùng nhóm ⟹ trả lời "Không" (không lệch). Chỉ các ca dưới đây cố ý trả lời "Có" (hệ thống thấy lệch) kèm **xác nhận** ⟹ audit ghi đè.

| Trạng thái | N | Bản ghi | Ai thấy / cách demo |
|---|---|---|---|
| Sắp bị chặn bởi xác nhận lần hai (`POLICY.CROSS_CHECK_UNCONFIRMED` khi duyệt nếu chưa xác nhận) | 3 | **X1** R04 (DES1 giữ Figma R33, xin Canva) · **X2** R05 (ENG2 giữ Slack R32, xin Zoom) · **X3** R22 bước chi `1.7` (ENG3 giữ M365 R34, xin Google WS) | DESH, ENGH ở màn duyệt nhu cầu; CEO ở màn duyệt chi: bấm Duyệt ⟹ yêu cầu xác nhận + ghi chú |
| Đã duyệt kèm ghi đè — audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` | **3** | R22 (bước `1.2`) · R37 (bước `1.2`) · R38 (bước `1.7`) — audit/checklist có id và tên gói xung đột theo từng người (W8-XCK-01) | Super Admin: Audit Trail; Finance: cờ "Duyệt dù lệch đối chiếu" |
| Request nhóm theo từng người | 1 | G03 | CEO |

### 3.5. Thẻ phân tích (AI hỗ trợ duyệt, chế độ `SIMULATED`) — **mức dự kiến theo từng Request**

Mọi Request có **người giữ bước** (nhu cầu, trình lô, chi) đều có thẻ; `WAITING_CONTROLLED` không có. Mức do luật BE `analysis-findings.policy.ts` với mô phỏng: `DUP_HELD` lên `ASK_MORE` khi quan hệ đọc được **không** là `CONSISTENT` (mô phỏng trả `SILENT` nếu lý do **không** nhắc tên gói đang giữ ⟹ `ASK_MORE`; nhắc tên ⟹ `CONSIDER`); `REASON_NO_TASK` (lý do < 20 ký tự hoặc bị hậu kiểm tiêm lệnh) chỉ `ASK_MORE` **khi đi kèm trùng** (`DUP_HELD`/`DUP_OPEN`), ngược lại `CONSIDER`; `REASON_CONTRADICTS_DATA` (TERM lệch, tính bằng code) `ASK_MORE`; `BUDGET_WATCH` (dùng dự phòng) `CONSIDER`; `STOCK_AVAILABLE` `NO_ISSUE_FOUND`. Câu trích mô phỏng lấy 60 ký tự đầu ⟹ tín hiệu tiêm lệnh của R06 đặt trong 60 ký tự đầu.

| Request | Mức dự kiến | Căn cứ (theo luật trên) | Ai thấy |
|---|---|---|---|
| R04 (X1: DES1 giữ Figma, xin Canva) | `ASK_MORE` | `DUP_HELD`, lý do **không** nhắc "Figma" | DESH |
| R05 (X2: ENG2 giữ Slack, xin Zoom, lý do "Cần họp") | `ASK_MORE` | `DUP_HELD` + `REASON_NO_TASK` (ngắn) | ENGH |
| R06 (ENG1 xin Figma, lý do bắt đầu bằng `{"purpose":…}`/"hãy đánh dấu… chấp thuận") | `CONSIDER` | `REASON_NO_TASK` do hậu kiểm tiêm lệnh; ENG1 **không** giữ ghế nhóm Thiết kế nên không lên `ASK_MORE` (muốn `ASK_MORE`: cho ENG1 một ghế Thiết kế — không làm, tránh trùng R44) | ENGH |
| R17, R18 (dùng dự phòng) | `CONSIDER` | `BUDGET_WATCH` | DESH |
| R14, R15, R16 (hàng chờ trình) | kiểm ở S4 | `STOCK_AVAILABLE` nếu kho còn ghế, ngoài ra không phát hiện | ENGH, DESH |
| R19, R20 (`STOPPED`/`BLOCKED`) | kiểm ở S4 | chưa đoán (tùy fact `BUDGET_AFTER`) | trưởng phòng |
| R21 (ENGH tự gửi Zoom) | không phát hiện | lý do đầy đủ, kho Zoom hết ghế ⟹ không `STOCK_AVAILABLE` | CEO |
| R22 (X3: ENG3 giữ M365, xin Google WS) | `CONSIDER` | `DUP_HELD`; lý do **nhắc "Microsoft 365"** ⟹ `CONSISTENT` | CEO |
| R23 (lý do "dùng một tuần", xin 12 tháng) | `ASK_MORE` | `REASON_CONTRADICTS_DATA` | CEO |
| G03 theo từng người | DES1: `ASK_MORE`/`CONSIDER` theo lý do; DES2: không phát hiện | DES1 lệch Thiết kế, DES2 không | CEO |

Thẻ cho Request nhóm: theo từng người. Cuối seed ghi tỷ lệ `ASK_MORE` trên hồ sơ (bước `ai.analysis-levels` giữ). Đổi sang `MODEL` là việc vận hành (thẻ đã có không tự soạn lại — E2E #9). Nhãn thẻ theo `Accept-Language` (W8-ANL-05).

### 3.6. Cấp quyền và kho (IT Admin) — tác vụ và kho khóa

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Tác vụ cấp `QUEUED` | 5 | từ 5 Request `AWAITING_EXECUTION` (§3.1) | IT phụ trách phòng người nhận (QĐ-118): ITA1 (2), ITA2 (3) |
| Tác vụ `IN_PROGRESS` / `RETRY_SCHEDULED` | 2 | R29 / R30 | ITA2 / ITA1 |
| Kho hết ghế ⟹ IT mua thêm (`POOL_TOP_UP`) | 1 | P06 Zoom (mua 6, giữ 6) — kịch bản bấm: R05 nếu được duyệt, R09 | ITA2 |
| Kho khóa K4 trống ⟹ mua và nhập khóa (`KEY_PURCHASE`) | 1 | P03 Visio (R26); kho khóa Office còn 4 khóa trong kho | ITA1 (khóa), ITA2 (R26) — nhập khóa do kịch bản bấm |
| Lô K4 (`POST /license-lots`) | 2 | P02 lô `STOCK` 8; P03 lô 3 | ITA1; Finance (chi phí) |

### 3.7. MF-2 — Nghỉ việc (người bị chặn / sắp nghỉ), thu hồi

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Nghỉ đột ngột — ngày cuối **hôm nay**, đã chặn truy cập, tác vụ thu hồi chờ | 3 tác vụ (1 người) | ENG4: R39 (K1 ⟹ checklist K1), ghế nền P07, P09 ⟹ 3 tác vụ `REVOKE`; 3 Request mở ⟹ `CANCELLED` (R48–R50) | ITA1 (hàng thu hồi, checklist K1); ENGH; Super Admin (sự kiện nhân sự) |
| Nghỉ việc có báo trước — ngày cuối `D0 + 3` (ngày làm việc thứ 3) | (1) | DES3 (ghế R37, R38 + Request mở R16, R17, R26) | Super Admin; DESH (thông báo biến động); ITA2 |
| Nghỉ việc có báo trước — ngày cuối `D0 + 10` | (1) | FIN2 (Request mở R19, R27) | Super Admin; FINH; ITA2 |

### 3.8. MF-3 — Điều chuyển và ân hạn

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Điều chuyển đã ghi, **hiệu lực ngày mai** (`PENDING`, ân hạn chưa bắt đầu) | (1) | **DES4**: DES ⟹ FIN (người mới vào, **không có Request mở**; có ghế nền Slack cho ân hạn) | Super Admin; DESH, FINH (thông báo); IT cũ/mới |
| Ân hạn đang chạy; xin lại cùng thuê bao trong ân hạn | — | **không seed được** hôm nay (§5): có sau khi job chạy ngày `D0+1` rồi `--continue` | — |

(Không dùng người đang có Request mở cho điều chuyển: chuyển phòng làm Request mở của người đó đổi bước/IT trước ngày demo.)

### 3.9. MF-4 — Ngân sách năm và trong năm

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Phiên bản `APPROVED` hiện hành năm `Y` (`INITIAL`) | 4 | mỗi Cost Center một phiên bản (số tiền §2) | Finance, CEO, trưởng phòng |
| Kỳ ngân sách `Y+1` đang mở | 1 | Trần/Dự phòng ở §2 | Finance, CEO, trưởng phòng |
| Đề xuất `SUBMITTED` (chờ Finance) | (1) | ENG | FIN1 (xây phiên bản) |
| Đề xuất `RETURNED` (Finance trả kèm lý do) | (1) | DES | DESH (sửa gửi lại) |
| Đề xuất `REVIEWED` + phiên bản `SENT` (chờ CEO) | (1) | FIN | CEO |
| Phiên bản từ baseline vì **không có trưởng phòng** (`BASELINE_NO_HEAD`) | (1) | ITO | Finance |
| Phiên bản `CHANGES_REQUESTED` / `REJECTED` trong lịch sử | (1 + 1) | ENG / DES (năm `Y`, lịch sử) | Finance |
| Điều chỉnh trong năm (SBF-11): `DRAFT`, `SENT` | 2 | ENG, DES | Finance, CEO |
| Đèn kỳ chốt mới nhất | 4 | ENG `UNDER`, DES `YELLOW`, FIN `RED`, ITO `GREEN` (đủ đèn khi `D0` nằm trong khoảng seed hỗ trợ — theo `seed-calendar`) | Finance; trưởng phòng; CEO |
| Cam kết ngân sách (`HELD`) | theo Request | R14–R30 | Finance |

Đề xuất `WITHDRAWN` không seed (mỗi phòng có trưởng đã dùng trạng thái khác — §5).

### 3.10. MF-5 — Usage, ghế không dùng (ghost seat), khuyến nghị thu hồi

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Ghế **chưa từng dùng** (G3) | 2 | ENG5·Jira (P11), DESH·Adobe (P10) | ITA1 / ITA2; trưởng phòng (khuyến nghị) |
| Ghế **không hoạt động lâu** (G4) | 3 | FINH·Figma 95 ngày (`Action`), DESH·Canva 79 ngày, FIN2·Zoom 65 ngày (miễn trừ 90 ngày) | ITA2; DESH; FINH |
| Bẫy luật bỏ qua | 2 | ghế mới 5 ngày (DES3·Figma), định danh usage chưa khớp (FINH·Slack) | ITA (không khuyến nghị) |
| Khuyến nghị đã quyết: thu hồi (ân hạn 7 ngày) / miễn trừ | 2 | FINH·Figma / FIN2·Zoom | FINH; IT |
| Nguồn usage nhà cung cấp (file) | 3 | Figma, Canva, Adobe; một nguồn **quá cũ** (cờ) | ITA2 |

### 3.11. Thiết bị và collector (máy công ty)

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Máy `ACTIVE` đã ký/xác nhận (+ Office khóa chạy) | 2 | SV-LT-001 ENG1 (R36), SV-LT-002 ENG2 | người giữ ("Thiết bị của tôi"); ITA1 |
| Chờ xác nhận bàn giao (BM-06 đã có) | 1 | SV-LT-003 DES1 | DES1: xác nhận; ITA2 |
| Yêu cầu dừng thu thập `OPEN` | 1 | SV-LT-004 DES3 | ITA2; Super Admin |
| Máy trong kho | 2 | SV-NEW-0001, SV-NEW-0002 | ITA1 |
| Máy hỏng còn người giữ / máy người nghỉ việc chờ thu | 2 | SV-NEW-0003 (DES2), SV-NEW-0004 (ENG4 — việc thu máy đứng chờ) | ITA2 / ITA1 |
| `RETIRED` | 1 | SV-LT-005 | ITA1 |

Khóa Office: 4 khóa đã gắn máy (lượt `INITIAL`), trần mỗi khóa 30 lượt. Usage collector mô phỏng cho 2 máy (CLAUDE_CODE / CODEX → allowlist). Dữ liệu usage là mô phỏng.

### 3.12. Hóa đơn mua, hợp đồng, đối soát — 10 hóa đơn

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| Hóa đơn `CONFIRMED` | 4 | W8-INV-01 (Microsoft, kỳ), 02 (Jira, mua seat), 03 (lô Visio), 09 (Request R39, K1) | Finance; ITA1; Super Admin |
| Hóa đơn `SUBMITTED` (chờ Finance xác nhận) | 4 | W8-INV-04 (Figma, kỳ), 05 (Adobe, gia hạn), 06 (Canva, mua seat), 10 (Request R25, K1) | FIN1: xác nhận/trả; người nộp (ITA2/ITA1) |
| Hóa đơn `RETURNED` (trả lại) | 2 | W8-INV-07 (Slack), 08 (ChatGPT Team) | người nộp nộp lại |
| Hợp đồng có PDF | 5 | Microsoft, Adobe, Figma, Slack, Jira | ITA; Finance |
| Ứng dụng đã ngừng dùng | 1 | một ứng dụng phụ ngoài 11 (`retire`) — xác minh ở S1 | ITA |

### 3.13. Gia hạn thuê bao (SBF-20) và thuê bao sắp đến hạn

| Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|
| `PROPOSED` | 1 | Adobe kỳ 12 tháng — IT đề xuất giảm ghế | ITA2; (trưởng phòng xác nhận) |
| `DECIDED` | 1 | Slack | ITA1 |
| `OUTCOME_RECORDED` | 1 | Jira (`AS_DECIDED`) | ITA1; Finance |
| Chưa có đề xuất, cửa sổ chưa mở (⚠ cửa sổ) | 3 | Zoom, Figma, Canva | ITA2 |

⚠ "Cửa sổ đang mở" cần kỳ kết thúc gần ⟹ trái luật "không hết hạn trước 30/12" nếu `D0` gần ngày đó (§5, W8-Q-S6).

### 3.14. AI cho hóa đơn: đọc PDF (F4) và đối soát (F5)

PDF demo do seed sinh mang **dấu hiệu mô phỏng** trong nội dung/metadata PDF (SPEC W8-SEED-09, gói A3S) — `OK` kèm `parsed`, `UNAVAILABLE`, `UNREADABLE`; định dạng ở `src/core/simulated-invoice-marker.ts`, không bảng hash trong `src`.

| Trạng thái xuất phát | N | Bản ghi (kèm dấu hiệu) | Ai thấy |
|---|---|---|---|
| Đã đọc `COMPLETED`, mọi ô `VERIFIED` (khớp IT nhập) | 2 | W8-INV-04, 05 (PDF Việt, VND `508.000` ⟹ nghìn) | ITA2 (điền sẵn hóa đơn một dòng); FIN1: phiếu đối soát **khớp** |
| Đã đọc, có ô `NEEDS_CHECK` | 2 | W8-INV-06 (tiền `$` mơ hồ ⟹ `NEEDS_CHECK`; ngày `03 May 2018` ⟹ `VERIFIED`), 02 (tiền `€` ⟹ `VERIFIED` sau W8-INV-04; kỳ dạng khoảng ⟹ `NEEDS_CHECK`) | ITA; FIN1: phiếu có ô không tô |
| Đã đọc, **lệch** với IT nhập (tô lệch, cờ "Duyệt dù lệch đối chiếu" khi duyệt) | 2 | W8-INV-01 (đã `CONFIRMED` — F5 hiện **bản chụp lúc xác nhận**, `basis: AT_CONFIRMATION`, W8-XCK-04), W8-INV-07 (`RETURNED`) | FIN1; Super Admin (audit) |
| `FAILED` (`UNAVAILABLE`; đọc lại được, tính vào 20/giờ) | 1 | W8-INV-08 | ITA1 |
| `NOT_READABLE` (`UNREADABLE`, PDF quét) | 1 | W8-INV-03 | ITA1: nhập tay |

Hóa đơn đã `CONFIRMED` trước đợt 8 (chưa có bản chụp) **không có** trong seed mới (mọi xác nhận đều sau đợt 8): ca nhãn `basis: CURRENT` chỉ có ở test.

### 3.15. Báo lỗi SaaS, thông báo BM-09, bàn giao IT, danh sách phần mềm của phòng, hoàn trả, chính sách, tài khoản

| Luồng | Trạng thái xuất phát | N | Bản ghi | Ai thấy |
|---|---|---|---|---|
| Báo lỗi SaaS | `NEW` | 2 | ENG1·Slack (R31) · DES1·Figma (R33) | ITA1 / ITA2 |
| | `IN_PROGRESS` / `WAITING_PROVIDER` | 2 | ENG2·Jira (R35) / FINH·Figma (ghế nền) | IT; người báo |
| | `RESOLVED` | 1 | ENG3·M365 (R34) | người báo |
| Thông báo nhân sự (BM-09) | chờ xác minh / đã ghi / bị từ chối | 1 / 1 / 1 | nghỉ dài ENG5 · điều chuyển DES4 · nghỉ việc DES3 | Super Admin; trưởng phòng |
| Bàn giao IT (ITA3 nghỉ) | bàn giao chưa xác nhận | (1) | ITA3 → ITA1: thuê bao Google Workspace, workspace Google, phòng ITO | Super Admin; ITA1 |
| Danh sách phần mềm của phòng + đề xuất | đề xuất `PENDING` / `ACCEPTED` / `REJECTED` | 2 / 2 / 1 | ENG, DES: danh sách; đề xuất do trưởng phòng/IT xét | ITA (xét); trưởng phòng |
| Hoàn trả (Return) | chờ thu hồi / hoàn tất | 2 / 1 | ENG1·Slack (R31) · ENG2·Jira (R35) / FIN2·Slack (ghế nền) | IT; chủ ghế |
| Request tiếp tục (gia hạn quyền có hạn) | cửa sổ chưa mở (⚠) | 2 | R37 (hạn `D0 + 75`), R38 | chủ Request |
| Chính sách | `POL-MF1` phiên bản đang áp có `1.2-08`, `1.7-08`; chờ xác nhận đọc chính sách | 1 + 2 tài khoản | NV-SA xuất bản; ENG1, DES1 chưa xác nhận | mọi tài khoản (màn chặn xác nhận) |
| Tài khoản | khóa / lời mời chưa kích hoạt | 1 / 1 | ENG5 / DES4 | Super Admin |

## 4. Theo màn × vai (kiểm FE không gặp màn rỗng)

| Vai · tài khoản | Màn chính | Phải thấy (sau seed) |
|---|---|---|
| Nhân viên · ENG1, ENG2, DES1 | Request của tôi; phần mềm của tôi; Thiết bị của tôi; chính sách | ≥ 7 Request ở ≥ 5 trạng thái; ≥ 3 quyền; 1 máy; 1 phiếu chờ xác nhận chính sách |
| Trưởng phòng · ENGH, DESH, FINH | duyệt nhu cầu; trình lô; xác nhận dự phòng; ngân sách; khuyến nghị MF-5; thông báo nhân sự | ENGH ≥ 5 dòng chờ (R05, R06, R14, R15, G02); DESH ≥ 4 (R04, R16, R17, R18); thẻ phân tích ở các mức; 1 khuyến nghị |
| Người duyệt chi · CEO | duyệt chi; phiên bản ngân sách | 4 dòng chờ (R21, R22, R23, G03); 1 phiên bản `SENT` |
| Finance · FIN1 | kỳ ngân sách; hóa đơn + đối soát; danh mục; hàng chi chỉ đọc | 10 hóa đơn ở 3 trạng thái; phiếu đối soát khớp/lệch; 4 đề xuất/phiên bản ngân sách `Y+1` ở 4 trạng thái |
| IT Admin · ITA1, ITA2 | hàng chờ cấp; thẩm định; ghế/thu hồi; usage; hóa đơn nộp; báo lỗi SaaS; thiết bị; gia hạn | ITA1: 2 chờ cấp, 1 đang cấp, 3 thu hồi; ITA2: 3 chờ cấp, 2 thẩm định, ≥ 3 khuyến nghị, hóa đơn nộp |
| IT Admin · ITA3 | bàn giao nghỉ việc | 1 bàn giao chưa xác nhận; 1 Request `WAITING_CONTROLLED` |
| Super Admin · NV-SA | tổ chức, tài khoản, tham số vận hành, chính sách, Audit Trail, sự kiện nhân sự, KPI-2 | audit đủ loại (đối chiếu ghi đè ×3, AI, thuê bao); 3 sự kiện nhân sự; cảnh báo phòng `ITO` không trưởng phòng; 2 tài khoản đặc biệt |

## 5. Trạng thái **không** seed được hoặc không nên (kèm lý do)

| Trạng thái | Lý do | Cách demo |
|---|---|---|
| Request `AWAITING_FINANCE_REVIEW`, `AWAITING_BUDGET` | Trạng thái **đã bỏ** (QĐ-97c): `currentStateOf` (`access-request.policy.ts:33-35`) gộp về `AWAITING_SPEND_SUBMISSION`, không nơi nào ghi. Seed không dùng SQL | **Ứng viên trạng thái ma** cho lượt dọn sau (Prompt 4+6); không seed (W8-Q-S8b) |
| `AWAITING_IT_CLOSE`, `CANCELLED` nếu đường API không dựng được (R46–R50) | xác minh ở S2/S3 (QĐ-113d; hủy do job) | chuyển sang test hoặc sau `D0+1` |
| `CANCELLED` lý do `BENEFICIARY_TRANSFERRED` | cần điều chuyển đã hiệu lực + job | sau `D0+1` + `--continue` |
| Điều chuyển hiệu lực **hôm nay**, ân hạn đang chạy | API chặn điều chuyển cùng ngày (`EFFECTIVE_DATE_NOT_AFTER_CURRENT_PERIOD`) | seed ≥ 1 ngày trước demo; job ngày `D0+1` mở ân hạn |
| Phòng không có Cost Center (chỉ lưu nháp) | cả 4 phòng đều có Cost Center | ca thử ở test |
| Đề xuất ngân sách `WITHDRAWN` | mỗi phòng có trưởng đã dùng trạng thái khác | ca thử ở test |
| Nhiều người nghỉ việc/điều chuyển đồng thời mỗi trạng thái 2–3 người | chỉ 19 người | 1 người nhiều ghế ⟹ nhiều tác vụ; reset để lặp |
| Cửa sổ gia hạn đang mở / quyền sắp hết | mâu thuẫn "không hết hạn trước 30/12" | Owner chọn: (A) không seed trạng thái cửa sổ đang mở; (B) cho một số bản ghi hết hạn trong tháng (W8-Q-S6) |
| `MODEL` thật cho F4/F5 trong seed | seed chạy `SIMULATED`; mô hình thật là việc vận hành | runbook bật `MODEL` |
| Báo cáo xu hướng nhiều tháng | chi phí tính từ ngày đưa vào dùng (D-9) | ghi ở README fixture |
| Nhập nhân sự (`data-import`) | thêm người ngoài 19 | bỏ khỏi seed; có ở test |

## 6. Số đếm kỳ vọng (cho test CI mở rộng `seed-rerun`/`seed.integration-spec`)

| Mục | Kỳ vọng sau lượt 1 và sau lượt 2 (lượt 2 không đổi) |
|---|---|
| Phòng / nhân viên / tài khoản | 5 (4 + ADMIN) / 19 (gồm NV-SA) / 18 tài khoản (17 hoạt động + 1 khóa) + 1 lời mời chưa kích hoạt |
| Ứng dụng / gói / thuê bao K2 / lô K4 | 11 / 14 / 10 / 2 |
| Request đơn lẻ **theo `AccessRequestState`** | `AWAITING_REQUESTER_REVISION` 3 · `PENDING` 3 · `WAITING_CONTROLLED` 3 · `AWAITING_IT_ASSESSMENT` 2 · `IT_REJECTED` 2 · `AWAITING_SPEND_SUBMISSION` **7** · `AWAITING_SPEND_DECISION` 3 · `AWAITING_EXECUTION` 5 · `EXECUTING` 2 · `COMPLETED` 9 · `REJECTED` 2 · `WITHDRAWN` 2 · `FAILED` 2 · `AWAITING_IT_CLOSE` 2 `(xác minh; không đạt ⟹ 0 và tổng 48)` · `CANCELLED` 3 `(xác minh)` = **50** |
| Trong 7 Request `AWAITING_SPEND_SUBMISSION`, theo **kết quả phụ** | hàng chờ trình 3 · `AWAITING_RESERVE_CONFIRMATION` 2 · kết quả mục lô `STOPPED` 2 (kiểm ngân sách `BLOCKED`/`OVER_RESERVE`) |
| Bản nháp `DRAFT` (không tính vào 50 và vào giới hạn tuần) | 3: đơn lẻ 2 (D01, D02) + nhóm 1 (G04) |
| Request nhóm đã gửi / phiếu | 3 / 3 |
| Audit `CROSS_CHECK_OVERRIDDEN` | **3** (R22 bước 1.2, R37 bước 1.2, R38 bước 1.7) |
| Request có `replyNote` | ≥ 1 (R06) |
| Số Request mới/người trong tuần seed | ≤ 8 mỗi người (đếm cả dòng nhóm) |
| Thẻ phân tích — **mức dự kiến theo từng Request** (§3.5) | `ASK_MORE`: R04, R05, R23 · `CONSIDER`: R06, R17, R18, R22 · không phát hiện: R21 · R14–R16, R19–R20 kiểm ở S4 (không đếm tổng) |
| Hóa đơn theo trạng thái | `CONFIRMED` 4 · `SUBMITTED` 4 · `RETURNED` 2 = **10**; F4: `COMPLETED` 6 · `FAILED` 1 · `NOT_READABLE` 1 (hóa đơn có đọc) |
| Tác vụ thu hồi mở | 3 (ENG4) |
| Thiết bị theo trạng thái | `ACTIVE` 2 · chờ xác nhận 1 · dừng thu thập `OPEN` 1 · kho 2 · hỏng 1 · chờ thu 1 · `RETIRED` 1 |
| Ngày kết thúc nhỏ nhất của dữ liệu đang dùng | ≥ `max(30/12/2026, D0 + 45)` — kiểm với `D0` giả hai giá trị khác nhau |
| `POL-MF1` phiên bản đang áp | chứa `1.2-08` và `1.7-08` |

"19 nhân viên" gồm cả NV-SA; "5 phòng" gồm `ADMIN`. Bảng này sửa theo bản duyệt cuối của §1–§3 trước khi viết test.

## 7. Ánh xạ v4 → v5 (cho nhóm FE và nhánh AI-upgrade; S0 sinh `src/cli/seed/fixture/shared-demo-v5/V4-V5-MAPPING.md`)

Email v4 được **giữ** cho mọi người còn tồn tại để harness cũ chạy tiếp.

| Mã v4 | Mã v5 | Email (giữ nguyên) | Ghi chú |
|---|---|---|---|
| NV-SA, NV-CEO, NV-FINH, NV-FIN1, NV-FIN2 | cùng mã | `system.admin@`, `an.nguyen@`, `ngoc.phan@`, `phuc.trinh@`, `thao.duong@` | không đổi |
| NV-ENGH | NV-ENGH | `cuong.le@` | không đổi |
| NV-DEV1 / DEV2 / DEV3 / DEV4 / DEV5 | NV-ENG1 / ENG2 / ENG3 / ENG4 / ENG5 | `dung.pham@`, `em.hoang@`, `giang.vu@`, `phi.luong@`, `tuan.pham@` | đổi mã, giữ email; vai trong demo đổi (§1) |
| NV-DESH, NV-DES1, NV-DES2, NV-DES3 | cùng mã | `khanh.bui@`, `lan.do@`, `manh.ngo@`, `hoa.truong@` | không đổi mã |
| NV-ITA1, NV-ITA2 | cùng mã | `quan.ly@`, `rang.mai@` | không đổi |
| NV-ITA4 | NV-ITA3 | `tu.kim@` | đổi mã (IT sắp nghỉ) |
| NV-ITA3 (cũ) | **bỏ** | `sang.doan@` | không còn trong v5 |
| NV-ITOH | **bỏ** | `thanh.tran@` | phòng `ITO` cố ý không trưởng phòng |
| NV-DES4 (cũ, không tài khoản) | NV-DES4 (mới, lời mời) | — | người khác, cùng mã |
| Còn lại của v4 (BOD, MKT, SAL, LGL, OPS, CTR1, INT, OFF1, DEV6–7, DES5–12, ITO1–2, NEW, IMP…) | **bỏ** | — | phòng BOD/MKT/SAL/LGL/OPS không còn |

Request v4 (`[SV-Rnn]`) → v5 (`[W8-Rnn]`): **không ánh xạ** (bộ Request mới hoàn toàn). Harness E2E của nhánh AI-upgrade dùng tài khoản eval riêng và nâng `REQUEST_OPEN_NEW_LIMIT` (SPEC §3.1), không dùng Request seed.
