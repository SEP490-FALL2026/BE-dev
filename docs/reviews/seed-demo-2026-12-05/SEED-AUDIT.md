# SEED-AUDIT — shared-demo-v5 @ origin/dev 6831c3448 (đo 05/12/2026, DB local)

Skill Preflight: chỉ áp dụng phương pháp debug theo bằng chứng (systematic-debugging) + verification-before-completion (mọi số dưới đây lấy từ truy vấn/API thật trên DB seed local, không suy đoán). Không dùng agent con.

## 0. Lệnh đã chạy
- `git worktree add --detach .../seed-audit origin/dev`; `pnpm install --frozen-lockfile --prefer-offline`; `pnpm prisma:generate`.
- `.env.seed.local` tạo mới (giá trị ngẫu nhiên, gitignored — `git check-ignore` trả tên file; không mở `.env*` thật).
- `POSTGRES_PORT=55447 REDIS_PORT=56387 MINIO_PORT=59007 MINIO_CONSOLE_PORT=59017 docker compose -p seed-audit --profile storage up -d --wait` (Docker Desktop phải được bật; MinIO cần MINIO_ROOT_USER/PASSWORD).
- `psql -d template1 -c 'CREATE TABLE IF NOT EXISTS "_prisma_migrations" (...)'` (E-8) và `node scripts/dev/create-local-bucket.mjs` (bucket `software-license-files`; script đọc biến môi trường, không đọc `.env`).
- `pnpm seed:local` -> **exit 0**, 14 phút 28 giây, `Tổng: ĐÃ CÓ 6 · ĐÃ GHI 117 — mã thoát 0`.
- `pnpm seed:local -- --continue` -> **exit 2**, `Tổng: ĐÃ CÓ 123 — mã thoát 2` (đạt).
- Sau đó bật `node dist/main` cổng 3047 chỉ để GET (`/budgets`, `/budgets/mine`, `/budgets/summary`, `/budget-cycles/2027/baseline|package`) bằng tài khoản seed; psql qua `docker exec` chỉ SELECT.
- Lưu ý vận hành: `seed:local` lần đầu mất ~14 phút trên máy này (README ghi 5–7 phút); `--continue` ~3 phút.

## (a) Bảng lỗi

### A1. Ngân sách âm (mục trọng tâm)
Đo năm 2026 tại D0 = 05/12 (đơn vị VND; còn lại = tổng hiệu lực − (cam kết + thực chi + chờ duyệt chi + chi phí đang chạy chưa cam kết)):

| CC | Cơ sở | Dự phòng | Điều chỉnh chuyển | Cam kết | Thực chi | Chờ duyệt chi | Đang chạy | Còn lại (gồm dự phòng) |
|---|---|---|---|---|---|---|---|---|
| ENG | 90.000.000 | 6.300.000 | −7.300.000 | 5.818.871 | 500.000 | 760.000 | 2.205.000 | 79.716.129 |
| DES | 15.805.000 | 513.663 | +7.000.000 | 4.970.807 | 0 | 4.225.000 | 3.455.000 | 10.667.856 |
| FIN | 12.100.000 | 605.000 | +300.000 | 0 | 0 | 0 | 5.080.000 | 7.925.000 |
| ITO | 17.000.000 | 0 | 0 | 0 | 0 | 0 | 6.445.000 | 10.555.000 |

**Kết quả: không có số âm ở năm 2026 tại D0 = 05/12** (`overBudgetCount = 0`). Không có Cost Center vượt cả dự phòng. Cam kết khớp Request (22 cam kết: chỉ Request AWAITING_EXECUTION/EXECUTING/COMPLETED giữ `HELD`; FAILED/CANCELLED đã `RELEASED`; 0 cam kết `HELD` của Request đã đóng). Số âm tái hiện được ở hai chỗ sau (nguyên nhân: **seed sai + luật code cộng "chi phí đang chạy" vào số đã dùng**):

1. **Năm 2027 (Y+1), DES: đề xuất 60.000.000 < chi phí đang chạy 2027 là 66.960.000** (`GET /budgets/mine?year=2027` của khanh.bui: `runningUncommitted=66960000`; baseline API: DES ước tính 69.600.000). Khi Finance dựng phiên bản = đề xuất (60 tr) và được duyệt thì còn lại = 60.000.000 − 66.960.000 = **−6.960.000**. Nguồn: `fixture/shared-demo-v5/finance.ts` `nextYear: DES requestedAmount '60000000'` gõ cứng; chỉ FIN dùng `fromBaselineSeats`. Chính comment trong file ghi "never shows a negative remaining by construction" cho FIN, nhưng DES bị bỏ sót. Luật code: `budget-view.mapper.ts` `used = committed + spent + pendingSpend + runningUncommitted`. Mức độ: **cao**.
2. **Năm 2027, ITO (không trưởng phòng): baseline do Finance dựng.** `GET /budget-cycles/2027/baseline`: ITO ước tính 77.340.000/năm, `carriedOverNextYear = 0`. `VersionBaselineCreationService`: bỏ trống `base` thì lấy số chạy sang = 0 => còn lại −77.340.000 nếu Finance không gõ số ≥ 77,34 tr. Năm 2026 ITO chỉ 17 tr (còn 10,5 tr/1 tháng; ITO giữ 16 ghế / 3 IT Admin, 6,445 tr/tháng). Seed sai (không dựng số đủ) + kịch bản demo dễ dẫn tới âm. Mức độ: **cao** (nếu demo bước "Finance dựng baseline ITO").
3. **Phụ thuộc ngày chạy (năm 2026).** Phần "đang chạy" = số tháng chưa có `seat_month_runs` × giá tháng ghế. Seed đang đóng sẵn Jan–Nov (`seat_month_runs` 10 thuê bao × 11 tháng, `rows=0`, tức không có `seat_month_charges` nào) nên tháng 12 chỉ còn 1 tháng. ITO 17 tr / 6,445 tr/tháng chỉ chịu được 2 tháng: nếu seed/hội đồng chạy trong khi `lastClosedMonth` nhỏ hơn (D0 tháng ≤ 10, vì `LAST_MONTH = 10` trong `budget-targets.ts`) thì ITO âm. Cần kiểm lại với D0 khác (chưa chạy, không đổi được đồng hồ máy). Mức độ: vừa.
4. Số liệu cấp công ty trông âm/vô lý: `GET /budgets/summary?year=2026` -> `spendTimingDifference = −52.675.888`, `sharedPoolUnallocated(idleCost) = 70.695.888` trong khi `companySpent = 18.520.000`. Nguyên nhân: sổ seat mở từ 01/01 (`ledger_opened_on=2026-01-01`, mua đủ 8–12 ghế) nhưng ghế nền chỉ được cấp lùi 130 ngày và không có hóa đơn tháng 1–11 => chi phí ghế trống 70,7 tr vs chi thực 18,5 tr. Có thể là thứ Owner thấy "âm". Seed sai (dữ liệu thiếu hóa đơn các tháng trước). Mức độ: vừa-cao. **Cần Owner cho biết màn/CC/năm nào thấy âm trên production** (không có VPS để đối chiếu).

### A2. Hóa đơn và file PDF
| # | Lỗi | Bằng chứng | Mức |
|---|---|---|---|
| 1 | Lớp chữ PDF mất ký tự tiếng Việt ngoài Latin-1 | `pdftotext W8-INV-01.pdf`: "Hóa n", "S lng", "Nhà cung cp", "Thành tin" (đ, ơ, ư, ạ, ấ... rơi mất; pdf-lib + NotoSans Identity-H, ToUnicode thiếu). Tất cả 17 hóa đơn cùng bộ dựng `steps/pdf-builders.ts` | cao |
| 2 | PDF rất sơ sài: 1 trang, ~12 KB, 7 dòng chữ, không tên/địa chỉ/MST bên bán và bên mua, không thuế VAT, không dòng hàng/bảng; "Nhà cung cấp: Microsoft" (đứng tên hãng thật) | PDF đọc ở trên | cao (yêu cầu giả định nhà phân phối) |
| 3 | PDF lệch dữ liệu DB cố ý: W8-INV-01 PDF "Số lượng 10, 3.200.000" vs DB 12 / 3.840.000 nhưng trạng thái `CONFIRMED` | pdftotext vs `purchase_invoices` | vừa (giải thích được cho demo AI đọc, nhưng hóa đơn đã xác nhận mà file lệch gây khó hiểu) |
| 4 | W8-INV-08 ChatGPT Team qty 3 × 625.000 = 1.875.000 nhưng thuê bao đã mua 5 sau gói tool-vendor => `PRICE_QUANTITY_EXCEPTION`, `RETURNED` | `purchase_invoices` | vừa (dữ liệu cũ chưa theo gói mới) |
| 5 | 4 hóa đơn kỳ P2/P3 (Adobe 202609, Canva 202609/202610, Jira 202609) qty 1 so với 4–8 ghế => cả 4 đều `PRICE_QUANTITY_EXCEPTION` (không có "khớp" nào) | `purchase_invoices` | vừa |
| 6 | Tất cả hóa đơn `serviceMonth = 2026-12`, issuedOn = D0, tên số `W8-INV-01`, `W9-INV-JIRA-202609` | | thấp (trông giả) |
| 7 | Chỉ 1 phiếu lệch (`invoice_discrepancy_cases` OPEN = 1), không có phiếu đã giải quyết | | thấp |
| 8 | Tác vụ hóa đơn kỳ: SUBSCRIPTION OPEN 2 (Adobe 25/09, Canva 25/10) quá hạn 2 tháng; DONE 2; REQUEST OPEN 2/DONE 1; LICENSE_LOT OPEN 1 (quá hạn). Sau khi API chạy ~15 phút không có tác vụ nào được job thêm cho 7 thuê bao còn lại | `invoice_tasks` | thấp (đủ trạng thái; số quá hạn hơi nhiều) |

Hóa đơn đều có đúng 1 file đính kèm (17/17 PDF `READY`), kích thước 11–13,5 KB; hợp đồng 5, hồ sơ ký 8, bằng chứng cấp quyền 14 cũng PDF ~10 KB.

### A3. Thuê bao, ghế, giá
Sổ seat (`seat_changes`) khớp `purchased_quantity` ở 9/10 thuê bao; **Figma: sổ 9 vs `purchased_quantity` 8** (MEMBERS, lệch cột). Ghế đang gán vs mua (hiệu lực hôm nay): Adobe 3/4, Canva 4/6, ChatGPT Team 4/5, Figma 7/8, GitHub 5/8, GWS 7/10, Jira 6/8, M365 10/12, Slack 8/10, Zoom 6/6 (hết ghế). Còn ghế trống ở 9/10 thuê bao: hợp lý cho G1, nhưng ghế trống ở GitHub (3), GWS (3), Canva (2) là những con số lớn so với 18–21 nhân sự.

Giá seed (VND/ghế/tháng) so với giá hãng: Seed làm tròn "từ giá niêm yết, không phải báo giá".
| Sản phẩm | Seed | Giá thật tra được | Nguồn |
|---|---|---|---|
| M365 Business Standard | 320.000 | USD 12,50–13,13/user/tháng (trả năm); trang Microsoft mâu thuẫn nhau theo vùng; chưa xác nhận giá VND | https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-business-standard-c |
| ChatGPT Team/Business | 625.000 | USD 25/tháng (hoặc 20/tháng trả năm) (~625.000 VND ở tỷ giá 25.000: khớp gói tháng); đã đổi tên "Business" | https://help.openai.com/en/articles/8792828-chatgpt-business-overview |
| GitHub Team | 100.000 | USD 4/user/tháng (nguồn thứ ba) | chưa xác nhận chính hãng |
| Figma Professional | 375.000 | ~USD 16/seat (nguồn thứ ba) | https://www.figma.com/pricing/ (chưa đọc được số) |
| Jira Standard | 190.000 | ~USD 7,91 (nguồn thứ ba) | chưa xác nhận chính hãng |
| Slack Pro, Zoom Workplace Pro, Adobe CC Teams, Canva Teams, GWS, M365 K4 | 220.000 / 400.000 / 1.500.000 / 250.000 / 360.000 / 3.500.000 | chưa tra | chưa tra |
Mọi giá là số tròn nghìn (bội 5.000 hoặc 10.000), không có giá lẻ theo tỷ giá/thuế như thực tế. Adobe CC All Apps for teams 1.500.000 có vẻ thấp so với niêm yết thật (nghi ~USD 90 ≈ 2,2 triệu) — chưa tra, cần kiểm. Claude Code (K1) và Google AI Pro (K1) không có giá tham chiếu (`reference_price` rỗng); README 4 nói có "Claude Team hai gói" nhưng DB chỉ có Claude Code K1 (khác README/QĐ-113b).

### A4. Dữ liệu trông giả
- Email 21/21 là `@saoviet.example`; còn `an.nguyen@saoviet-old.example` trong file Figma. Domain `.example` là chủ ý của fixture.
- `hire_date` của 20/21 người là **cùng một ngày 2025-10-31** (không đổi theo ngày chạy, không đa dạng); `job_title` NULL 21/21; đều `STAFF`.
- Chỉ 4 phòng, 21 người (nhiều người giữ 4–5 phần mềm), IT Admin ITA1 giữ 7 ghế SaaS. 6 trên 8 `COMPLETED` toàn là ghế ngày D0.
- Vendor "Slack Technologies" khác tên dùng khắp nơi, OK.
- Số tròn: ngân sách ENG 90.000.000, năm 2027 ENG 100.000.000, DES 60.000.000, trần 6.000.000.000 / 500.000.000; DES dự phòng 513.663 (lẻ do tính lại).
- Mã Request trong DB không có cột `code` (R01…) nên khó đối chiếu với README khi xem DB.

### A5. Khác
- README lệch số: ngân sách ITO README "15.000.000, không dự phòng" thực tế 17.000.000; DES/FIN thực tế 15,8/12,1 tr (README ghi khác); Request COMPLETED 12 (README 9), AWAITING_EXECUTION 5 (README 6, R52 đã bị job đóng khi API chạy) — README nên cập nhật hoặc dùng bảng đo.
- Không có phiên bản ngân sách 2027 (DRAFT/SENT/CHANGES_REQUESTED/AWAITING_ISSUE đều 0; 2026 chỉ `APPROVED` 4): thiếu trạng thái của MF-4 phía phiên bản.
- `license_keys`: 8 `IN_STORE`, không `ASSIGNED`/`ACTIVATED` dù README nói 4 khóa Office chạy trên máy (kiểm lại bảng kích hoạt, chưa soi).

## (b) Bảng phủ trạng thái (đếm sau seed + ~15 phút API chạy)
Ký hiệu: `<2` thiếu, `0` thiếu hẳn.
| Luồng | Phân bố | Nhận xét |
|---|---|---|
| MF-1 Request | PENDING 3, WAITING_CONTROLLED 3, AWAITING_IT_ASSESSMENT 2, IT_REJECTED 2, AWAITING_SPEND_SUBMISSION 10, AWAITING_SPEND_DECISION 5, AWAITING_EXECUTION 5, EXECUTING 2, COMPLETED 12, REJECTED 2, WITHDRAWN 2, FAILED 2, CANCELLED 5, DRAFT 3, AWAITING_REQUESTER_REVISION 3 | đủ >= 2; thừa nhẹ COMPLETED/AWAITING_SPEND_SUBMISSION |
| Phiếu hoàn trả | AWAITING_REVOCATION 2, COMPLETED 1 | COMPLETED < 2 |
| Cấp quyền (provisioning) | GRANT: IN_PROGRESS 2, COMPLETED 13, CLOSED_FAILED 2; REVOKE: QUEUED 7, COMPLETED 1 | QUEUED của GRANT 0; REVOKE COMPLETED < 2 |
| MF-2 nghỉ việc | HANDING_OVER 3, LEFT 2, đã đóng 0 | thiếu hồ sơ đã đóng |
| MF-3 điều chuyển | PENDING 1, EFFECTIVE 1, đã kết thúc ân hạn 0 | cả hai < 2 (đã biết không dựng được) |
| Thông báo nhân sự | PENDING_VERIFICATION 2, RECORDED 1, REJECTED 1 | RECORDED/REJECTED < 2 |
| MF-4 ngân sách | Version APPROVED 4 (chỉ 2026); proposal SUBMITTED 3, REVIEWED 3; điều chỉnh APPROVED 5; đề nghị điều chỉnh DECLINED 2, SUBMITTED 2, TRANSFERRED 2 | thiếu DRAFT/SENT/CHANGES_REQUESTED/AWAITING_ISSUE; kiểm đã có 2 mỗi đề nghị |
| Việc kho | DONE 3, OPEN 7 | OPEN hơi nhiều (job thêm) |
| MF-5 khuyến nghị | OPEN 12, AWAITING_DECISION 4, RECLAIM_DECIDED 4, CLOSED 1, WAITING_FOR_HEAD 1 | CLOSED, WAITING_FOR_HEAD < 2 |
| MF-5 usage | 13 lần nhập `COMPLETED`, 0 `FAILED`/`PARTIAL` | thiếu trạng thái lỗi nhập |
| Collector | CLAUDE_CODE 31, CODEX 155, ANTIGRAVITY_CLI 107 ngày | OK |
| Thiết bị / yêu cầu dừng | stop request OPEN 1 | thiếu stop request đã xong (README nói 1 hoàn tất, DB chỉ thấy OPEN 1) |
| Báo lỗi SaaS | NEW 2, IN_PROGRESS 2, WAITING_PROVIDER 1, RESOLVED 2, DUPLICATE 2 | WAITING_PROVIDER 1 |
| Gia hạn | OUTCOME_RECORDED 1 | thiếu mọi trạng thái khác (đã biết) |
| Hóa đơn mua | SUBMITTED 8, CONFIRMED 5, RETURNED 4 | đủ; thiếu RESUBMITTED/hợp nhất |
| Phiếu lệch hóa đơn | OPEN 1 | thiếu đã giải quyết |
| Danh sách phần mềm phòng | PENDING 2, ACCEPTED 2, REJECTED 1 | REJECTED 1 |
| Kho khóa | IN_STORE 8 | thiếu ASSIGNED |

## (c) Đề xuất sửa seed
1. **finance.ts `nextYear.DES`**: dùng `fromBaselineSeats: true` hoặc `requestedAmount/base >= nextYearBaselineAmount(DES) * 1,1` (≥ ~77 tr; gợi ý 80.000.000); ENG 100 tr giữ; FIN giữ. Thêm kiểm thử: cho mọi phòng `base2027 >= runningUncommitted2027`.
2. **ITO 2027**: không để Finance gõ tay; hoặc seed một phiên bản baseline ITO 2027 `SENT` với số = ước tính 77.340.000 + dự phòng 5 % (≈ 81.200.000), hoặc ghi vào kịch bản demo "baseline ITO = 81 tr". Cân nhắc giảm số ghế ITO (ITA3 sắp nghỉ), đưa ITO 2026 lên ≥ 25 tr (đúng ghi chú fixture `base 25000000`; `light GREEN` đang kéo về 17 tr).
3. **Ngân sách theo D0**: thêm test seed với D0 = 15/01, 15/06, 15/10, 15/12 kiểm không phòng nào âm (năm Y và Y+1); chỉnh `lastClosedMonth`/`LAST_MONTH=10` nếu không còn đúng với 11 hàng `seat_month_runs` hiện có.
4. **Hóa đơn tháng trước**: thêm hóa đơn `CONFIRMED` hàng tháng cho các thuê bao đã chạy từ 01/01 (ít nhất 2–3 tháng gần nhất, ngày tương đối, `serviceMonth` = D0−1, D0−2 tháng) để `companySpent` ≈ chi phí ghế đã dùng; hoặc đặt ngày bắt đầu thuê bao = D0−100 ngày thay vì 01/01 để idle cost không là 70,7 tr.
5. **PDF hóa đơn** (`pdf-builders.ts` / `invoice-reading-kit`): (i) sửa lớp chữ: dùng font subset đầy đủ + ToUnicode (hoặc vẽ chữ thật bằng pdf-lib với `subset: false`) và kiểm tự động `pdftotext` chứa "Số lượng", "Đơn giá", "Thành tiền", "Hóa đơn GTGT"; (ii) mẫu hóa đơn gồm: tên **nhà phân phối giả định** (vd. "Công ty TNHH Phân phối Phần mềm Đại Việt Số" — tên, MST 10 số, địa chỉ, tài khoản ngân hàng đều hư cấu, chữ "Đại lý ủy quyền (giả định)"), người mua "Công ty Cổ phần Công nghệ Sao Việt", ký hiệu/số hóa đơn dạng `1C26TAA-0000123`, ngày, bảng dòng hàng: "Microsoft 365 Business Standard — 12 ghế × 320.000 — thuê bao tháng 12/2026", cộng tiền, thuế GTGT 10 % (hoặc "không chịu thuế" theo case), tổng thanh toán, bằng chữ, dòng "Chứng từ mô phỏng phục vụ demo"; không dùng logo/màu/tên pháp nhân của hãng làm bên phát hành. (iii) Tạo PDF có file hóa đơn khác loại: 1 trang đơn, 1 trang nhiều dòng (K2 + thuế), 1 USD (GitHub, tỷ giá), 1 sai lệch cố ý (W9-INV-13), 1 ảnh scan không có lớp chữ (cho case NOT_READABLE W8-INV-03).
6. **Hóa đơn khớp dữ liệu**: W8-INV-01 PDF phải khớp DB (12 ghế) trừ ca lệch cố ý đánh dấu rõ; W8-INV-08 cập nhật 5 ghế; 4 hóa đơn kỳ P2/P3 dùng đúng số ghế của kỳ (Adobe 4, Canva 6, Jira 8 hoặc số ghế thực của kỳ đó) để có ca `MATCHED`.
7. **Dữ liệu người**: `hire_date` đa dạng (D−3 năm … D−1 tháng), `job_title` thật (Kỹ sư phần mềm, Thiết kế UI, Kế toán trưởng, IT Admin...), thêm 1–2 người/phòng (không phá bản đồ hồ sơ), giữ domain `.example` hoặc chuyển sang `saoviet.vn` nếu Owner cho phép (cần mail demo thật theo #175).
8. **Giá**: Owner chốt bảng giá tham chiếu (có nguồn + ngày tra) rồi sửa bội số lẻ (VD GitHub USD 4 × tỷ giá; M365 USD 12,50 × tỷ giá); thêm giá tham chiếu cho Claude K1 (Team/Claude Code) và Google AI Pro.
9. **Trạng thái thiếu**: thêm 1 `RECORDED` + 1 `REJECTED` thông báo nhân sự; 1 hoàn trả `COMPLETED`; 1 thiết bị stop request `COMPLETED`; 1 khuyến nghị `WAITING_FOR_HEAD`, 1 `CLOSED`; 1 phiếu lệch hóa đơn đã giải quyết; 1 phiên bản ngân sách 2027 `SENT` (để Người duyệt chi có việc ngay); 1 lần nhập usage `FAILED`.
10. **Thừa/ồn**: giảm COMPLETED/AWAITING_SPEND_SUBMISSION về 3–4 mỗi cái hoặc giữ, không ảnh hưởng; cập nhật README đúng số đo mới.
11. Không có gói K1 năm: đã đúng (`ChatGPT Plus K1` 1 tháng, `personal_commitment_months` ≤ 1; không thấy gói K1 năm).

## (d) Câu hỏi cần Owner quyết
1. Số âm thấy trên production ở đâu (màn nào, phòng nào, năm 2026 hay 2027, ngày seed)? Nếu là 2027 thì sửa #1–#2; nếu 2026 trên prod, cần số cam kết/hóa đơn thật từ VPS (tôi không có quyền).
2. ITO 2027 muốn baseline bằng bao nhiêu (gợi ý ≈ 81 tr) và có giảm 16 ghế của ITO không?
3. Tháng 1–11 của thuê bao: tạo hóa đơn lịch sử hay dịch ngày bắt đầu thuê bao về D0−100? (ảnh hưởng chi phí ghế trống 70,7 tr).
4. Tên nhà phân phối giả định và mẫu hóa đơn (VAT 10 %?; hóa đơn điện tử có mã/ký hiệu hay hóa đơn đã bán hàng?); có cần ảnh scan để demo OCR không?
5. Domain email demo: giữ `.example` hay đổi?
6. Bảng giá chốt (Slack, Zoom, Adobe, Canva, GWS, M365 K4 chưa tra) và đơn vị tiền (VND hay USD × tỷ giá).
7. Có thêm phòng/nhân sự (ví dụ thêm Marketing/Nhân sự) để đạt "> 90 % giống thực tế" không, hay giữ 4 phòng?
8. README nói Claude Team 2 gói (QĐ-113b) nhưng seed chỉ Claude Code K1 — theo bản nào?
