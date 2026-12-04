# Giai đoạn 3a — cập nhật BRD theo `QĐ-121` → `QĐ-135` (04/12/2026)

> **Skill đã đọc và dùng:**
>
> | Skill | Vai trò | Mục đích |
> | --- | --- | --- |
> | `agent-skills:documentation-and-adrs` | quy trình (tương đương gần nhất của `docs-sync-check` — skill này không có trong danh sách của phiên) | giữ quy ước sẵn có của BRD: mã ổn định, bảng *Mã đã bỏ* 5.14, lịch sử phiên bản, không mở hệ mã mới |
> | `superpowers:verification-before-completion` | kiểm chứng | mọi kết quả checker và số đếm dưới đây là output thật của lượt này |
>
> Rules Docs đã đọc: `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `rules/context.md`, `rules/authoring.md`, `rules/synchronization.md`, `rules/change-workflow.md`; `rules/domain-guardrails.md` **không** đọc (59 KB, lượt này chỉ sửa BRD theo sổ). Đầu vào: sổ `Decisions/project-decisions.md` (commit `548bdb2`, 141 mã mới, mục 5), `DOCS-SYNC-PLAN.md` §3.2, `OWNER-ANSWERS.md` (M-1 … M-16, R-1, R-4), `PHASE2-DECISIONS-REPORT.md`.
>
> **Phạm vi:** chỉ sửa `Docs/Requiments/BRD - HỆ THỐNG QUẢN TRỊ BẢN QUYỀN PHẦN MỀM & TỐI ƯU CHI PHÍ CÔNG NGHỆ.md` (+425 / −402 dòng theo `git diff --numstat`). Không commit, không push. Ba file khác trong `Requiments/` đang `M` là của agent chạy song song — không đụng.

## 1. Header và khung

- Phiên bản **4.20 — 04/12/2026**, căn cứ `QĐ-01` → `QĐ-135`; câu *Thẩm quyền* đổi thành `QĐ-82` → `QĐ-135`.
- Thêm dòng lịch sử **4.20** (một dòng tóm tắt, nguồn `QĐ-121` → `QĐ-135`). Các dòng lịch sử cũ (4.0 → 4.19) giữ nguyên — là lịch sử, không phải luật hiện hành.
- Bảng truy vết PP ↔ FR (2.3): PP-3 ghi rõ gồm `SBF-11a`; PP-4 đổi thành *Kiểm soát tài khoản trong workspace công ty* → `FR-6.1`, `FR-6.3`, `FR-6.4`, `FR-6.9`, `FR-2.9`, `FR-2.11`, `FR-4.8`, không có KPI riêng.
- §5.12.3 thành **Bảy vòng đời có máy trạng thái** (M-13): Request (`AccessRequest`), tác vụ cấp/thu hồi (`ProvisioningTask`), ứng dụng trong danh mục (`Application`, mới), phiên bản ngân sách (`BudgetVersion`, thêm *chờ ban hành*), hồ sơ nghỉ việc (`OffboardingCase`, mới), điều chuyển (`DepartmentTransfer`, mới), khuyến nghị ghost seat (thêm tạm dừng khi nghỉ dài). Năm vòng đời cũ (BudgetCommitment, ApprovalStep, Assignment, Attestation, Employee) chuyển xuống bảng *Vòng đời khác* — không xóa nội dung; `DiscoveryFinding` thay bằng *hồ sơ thành viên workspace không có quyền*. Sửa hai chỗ còn ghi "mười vòng đời" (ADR-11, Phụ lục C.1).
- Mục 11: trạng thái đồng bộ ghi BRD 4.20; ERD **Conceptual 24 thực thể** (không có Contract riêng), **Logical khoảng 35 bảng**, có bảng AI (M-14, M-15, `QĐ-133n`).

## 2. Bảng `QĐ` ⟹ mục BRD đã sửa

| QĐ | Nội dung chính | Mục BRD đã sửa |
| --- | --- | --- |
| `QĐ-121a` | Thu máy `PC` khi điều chuyển *(sau demo)* | 3.1 (máy công ty), `FR-2.16`(7)(7a)(8), 5.10 (`MF-3`), bảng thông báo, 5.12.3 (điều chuyển) |
| `QĐ-121b` | Quyền theo vai bản thu gọn *(sau demo)* | 4.1 (Super Admin, IT Admin, Người duyệt chi, Employee), 4.3, `FR-2.3`, `FR-2.4`, `FR-2.9`, `FR-1.12`(8), `FR-3.2`, `FR-8.3`, `FR-8.6`, `FR-9.4`, bảng tham số, thuật ngữ |
| `QĐ-121c` | `SBF-10` thu gọn *(sau demo)* | 3.1, `FR-10.2`, `FR-10.5`, `FR-10.7`, `FR-8.6`, 5.10, bảng thông báo, Phụ lục D |
| `QĐ-121d` | Báo lỗi phần mềm gắn máy qua phiếu SaaS | 3.1, 3.2, `FR-2.15`, `BM-11` |
| `QĐ-121e` | Hạn thu hồi thường giữ; bỏ trần giữ quyền | 4.5, `FR-2.4`, `FR-3.22`, `BR-MF1-08`, bảng tham số (xóa dòng trần 10 ngày), bảng thông báo (xóa dòng chạm trần), thuật ngữ |
| `QĐ-121f` | Lời mời: nhắc 3 ngày, hệ thống thu lại sau 14 ngày *(sau demo)* | `FR-2.5`, bảng tham số, bảng thông báo |
| `QĐ-121g` | Giữ cảnh báo SLA cấp | `FR-2.5`, bảng tham số, bảng thông báo |
| `QĐ-121h` | Bỏ chi phí phần mềm nội bộ | 3.1, 3.2, 3.3, 5.1 (ghi chú chuỗi), `FR-5.2`(3), 5.10 (`SBF-11`), mục 9, thuật ngữ |
| `QĐ-121i` | Cờ tài khoản máy bật tay, báo Super Admin | 4.5, `FR-2.11`, `FR-8.3`, `FR-9.4`, bảng thông báo, thuật ngữ |
| `QĐ-121j` | Bỏ bản tóm tắt hằng tháng | 4.1, `FR-1.4`, `FR-1.12`, `FR-3.8`, `FR-3.11`, `FR-3.13`, `FR-5.11`, `FR-5.14`, 4.6 (gia hạn), bảng thông báo/tham số, thuật ngữ (xóa mục) |
| `QĐ-122a` → `QĐ-122h` | Ngân sách v2: rà soát quý, chỉ *Chuyển*, đề nghị *Chuyển*, ký mã email, chờ ban hành, rà soát kho hằng tháng, dự phòng kho, `MF-4` giữ ba điểm | 3.1, 3.2, 3.5.1 (GĐ-5), 4 (nguyên tắc, bảng vai), `SoD-8`, 4.6 (lập ngân sách, *Chuyển*), `FR-3.12`, `FR-3.13`, `FR-3.14`, `FR-5.1`, `FR-5.14`, **`FR-5.15` → `FR-5.18` viết lại**, 5.10, `BR-MF4-*`, `INV-18`, `INV-21`, 5.12.1 (C7), mục 9, thuật ngữ, Phụ lục C |
| `QĐ-123a` → `QĐ-123f` | Dự phòng số tự do; trần 20 %; rà soát kho/việc kho; thu hồi `K2` | 3.1, 4.6, `FR-3.20` (lý do chặn (v)), `FR-5.2`, `FR-5.8`(5), `FR-5.15`(2), `FR-5.17`(7), bảng tham số, bảng thông báo, `BR-MF1-06`, thuật ngữ |
| `QĐ-124a` → `QĐ-124k` | Tiền năm sau, tháng ranh giới, ngày hóa đơn, giá lưu lúc gửi, số liệu nền | `FR-5.8`(7) (mới), `FR-5.17`(6), `FR-3.20`, `FR-5.4`, 4.6, `FR-4.15`, `FR-5.16`(3) |
| `QĐ-125a` → `QĐ-125o` | Kho, thuê bao, lô sau đợt 3 | 3.2, `FR-1.3`, `FR-1.12`(8)(9)(14)(15), `FR-1.13`(1), `FR-2.10`(5), `FR-2.12`/4.6 (bàn giao IT), `FR-9.4`, 4.6 (hóa đơn), `FR-5.4` |
| `QĐ-126b` → `QĐ-126j` | Phiếu nhiều mục, làm thay song song, người giữ máy, Người duyệt chi không gửi Request, nhắc SLA | 4.1, 4.6, `FR-2.3`, `FR-2.5`, `FR-3.2`, `FR-3.20`, `FR-4.21`/`FR-4.18`, `OQ-36` |
| `QĐ-127a` → `QĐ-127i` | GH-4, Request đổi gói khai *thay cho* | 3.1, 3.2, 4.6, `FR-1.12`(12), `FR-2.4`, `FR-3.2`, `FR-3.20`, `FR-3.22`, `FR-4.15`, 5.10, `BR-MF1-*`, mục 9, thuật ngữ |
| `QĐ-128a` → `QĐ-128l` | Hóa đơn một chạm: thuế *không khấu trừ*, ước tính 0, tỷ giá Vietcombank, phí thẻ, ký mã email, kỳ hóa đơn, 9 dạng hóa đơn, giới hạn đọc | 3.1, 3.5.1 (GĐ-8), 4.1 (Finance), 4.6, `FR-1.6`, `FR-5.4`, `FR-5.6`, `FR-5.13`, `INV-04`, 7.4, ADR-03, 6.4, `BM-05`, bảng tham số/thông báo, mục 9, thuật ngữ |
| `QĐ-129a` → `QĐ-129l` | Tác vụ nộp hóa đơn mỗi kỳ, `K1` chỉ gói tháng, chặn kỳ trùng, dòng đối chiếu, `SBF-11a` sang PP-3, chính sách PDF | 2.3, 3.1, 3.2, 3.3, 4.5, 4.6, `FR-1.3`(7), `FR-1.12`, `FR-2.16`, `FR-3.2`, `FR-3.20`, `FR-3.22`, `FR-5.2`(5), `FR-5.4`(5) (viết lại), `FR-8.12`, `BM-01`, `BM-05`, 5.10, bảng tham số/thông báo, thuật ngữ |
| `QĐ-130a` → `QĐ-130h` | Bỏ Shadow IT; kiểm soát thành viên workspace (`NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`); `KPI-1` cho PP-3 | 2.1, 2.2 (PP-4, PP-5), 2.3, 2.4 (`KPI-1`, `FR-0.1`, `FR-0.3`), 3.1, 3.2, 3.3, 3.5.1 (GĐ-6), 4.1, 4.6, `FR-2.6`, `FR-2.9`, `FR-3.4c-1`, `FR-3.19`, `FR-4.6`, `FR-4.8`, `FR-5.2`(5), `FR-5.4`(3), **5.6 viết lại**, `FR-7.7`, 5.10, 5.12, 7.5, 7.7, mục 9, thuật ngữ, Phụ lục C |
| `QĐ-131a` → `QĐ-131k` | ChatGPT Members + leaderboard, `ACTIVE_IN_WINDOW`, người nhập tệp, tạm dừng khi nghỉ dài, checklist bước 5, hạn thu hồi ghost seat, xóa 6 tháng, allowlist, văn bản minh bạch, nguồn theo hãng | 3.1, `FR-2.4`, `FR-3.10`, `FR-4.1`, `FR-4.4`, `FR-4.10`, `FR-4.19`, `FR-9.1`, `FR-10.6`, 7.5, 5.12.3, mục 9, 10.2 (`OQ-27`), thuật ngữ, **Phụ lục D.1/D.2** |
| `QĐ-132a` → `QĐ-132f` | Bằng chứng IT bắt buộc tệp | 3.1, 4.1 (IT), `FR-2.4`, `FR-2.5`, `FR-2.15`, `FR-2.16`, `FR-5.17`(7), `FR-6.9`, 7.5, thuật ngữ |
| `QĐ-133a` → `QĐ-133n` | AI: Request nhóm, xác nhận lần hai chỉ khi *Duyệt*, hằng số, câu đối chiếu, F5, bỏ ô đơn vị xuất hóa đơn, luật thời hạn, tiêm lệnh, ngôn ngữ, sự cố, dữ liệu AI | 3.1 (AI), 3.2, `FR-8.12`, `FR-8.13`, `FR-5.4`, 6.4, bảng luật cố định, 7.1 |
| `QĐ-134a` → `QĐ-134d` | Mobile ba vai, mở rộng trước demo, phần sau demo, phần không thêm | 1, 3.1, 3.2, 6.1, 6.4, `FR-2.15`, mục 9, thuật ngữ, Phụ lục C (L-5) |
| `QĐ-135a` → `QĐ-135j` | `Accept-Language`, `KPI-2`, tham số/audit, cách in người, câu thông báo mới, lưu giữ kỹ thuật, thông báo ngân sách v2 và tác vụ hóa đơn | 2.4 (`KPI-2`, `FR-0.3`), 7.1, 7.5, `FR-8.2`, `FR-8.12`, 5.5.4 (ghi chú cách in người + 12 dòng thông báo thêm/sửa) |

Mã cũ bị thay (mục 5 của sổ) đã được gỡ khỏi phần luật: `QĐ-104g`, `QĐ-106f`, `QĐ-117a`, `QĐ-108c` → `QĐ-121b`; `QĐ-116r`, `QĐ-116w` → `QĐ-121c`; `QĐ-49g` → `QĐ-121h`; `QĐ-116z` → `QĐ-121i`; `QĐ-100h`, `QĐ-100k` → `QĐ-123a`; `QĐ-114am` → `QĐ-129a`; `QĐ-116ad`, `QĐ-116al` → `QĐ-115m`/`QĐ-129f`; `QĐ-116k`, `QĐ-116bd`, `QĐ-96e`, `QĐ-33c`, `QĐ-66ah`, `QĐ-90f`, `QĐ-98h`, `QĐ-100s`, `QĐ-100ae`, `QĐ-103m`, `QĐ-104j`, `QĐ-106j`, `QĐ-114t` → `QĐ-130a`/`QĐ-130b`. Script kiểm (mục 5): ngoài dòng lịch sử, các mã bị thay **chỉ** còn ở bảng *Mã đã bỏ* 5.14 (cột *Bỏ theo*).

## 3. Mã chuyển sang *Mã đã bỏ* (5.14)

Thêm 16 dòng: `FR-6.2`, `FR-6.5`, `FR-6.6`, `FR-6.7`, `FR-6.8`, `FR-6.10`; `INV-13`; `BM-07`; luồng `SBF-07a` + vòng đời *DiscoveryFinding* + bốn kết cục ngoài quy trình + trần chờ 10 ngày; ô `ACCOUNT_COUNT` / hồ sơ mức dòng / `COLLECTOR_UNLISTED` / `RE_EXECUTION` / job đối soát connector; *chốt số tháng*, *Bổ sung* / *Trả lại* / *Giảm Trần năm*, Người duyệt chi duyệt điều chỉnh; dự phòng mặc định 10 % và tham số dự phòng; bản tóm tắt hằng tháng; gói `K1` năm khai mới và `K1` tháng 9 tháng; chi phí phần mềm nội bộ; quyền theo vai bản đầy đủ (mua khi cấp, giữ 5 ngày, ngoại lệ GH khi thôi vai); trần giữ quyền 10 ngày; cột cờ tài khoản máy trong tệp nhập; ô *Đơn vị xuất hóa đơn*; việc rà quyền khi đổi email và bốn điểm `SBF-10` cũ; thông báo riêng kỳ `K1` chưa có hóa đơn. Sửa hai dòng cũ của 5.14 còn ghi "nay … số tài khoản đang hoạt động ở hãng" và "thay bằng ghi nhận và báo cáo".

Mã **giữ** nhưng viết lại nội dung (giữ mã ổn định): `FR-6.1`, `FR-6.3`, `FR-6.4`, `FR-6.9`, `FR-2.6`, `FR-4.8`, `FR-3.4c-1`, `FR-5.4`(5), `FR-5.17`, `FR-5.18`, `SoD-8`, `KPI-1`, PP-4, PP-5. Tiêu đề 5.12.2 thành *Hai mươi bất biến* (bỏ `INV-13`).

## 4. Chỗ phải tự quyết (Ruling)

| # | Điểm | Ruling | Lý do |
| --- | --- | --- | --- |
| R-1 | Mã `FR-6.x` sau khi bỏ Shadow IT | Giữ `FR-6.1`/`6.3`/`6.4`/`6.9` cho kiểm soát thành viên workspace; `6.2`, `6.5` → `6.8`, `6.10` xuống 5.14 | Giữ mã ổn định (`rules/authoring.md` mục 2); phần còn luật của `QĐ-130c`/`130d` cần chỗ đặt |
| R-2 | `FR-2.6` là job đối soát connector | Viết lại thành đối soát thành viên workspace, ghi rõ không có job connector | `QĐ-130a` bỏ job đối soát connector |
| R-3 | `INV-13`, `BM-07` không còn đối tượng | Chuyển 5.14; tiêu đề 5.12.2 thành "Hai mươi"; mọi chỗ "`BM-01` → `BM-11`" ghi "trừ `BM-07`" | `QĐ-98h`, `QĐ-100s` bị thay bởi `QĐ-130b` |
| R-4 | Danh sách SM lõi không có mã `QĐ` | Ghi "Owner 04/12/2026, lượt đồng bộ tài liệu — M-13", kèm `QĐ-107a`; tên trạng thái kỹ thuật lấy từ enum Prisma ở worktree `coord-1204` (`CatalogStatus`, `OffboardingState`, `DepartmentTransferStatus`, `APPROVED_AWAITING_ISSUE`) | Prompt yêu cầu khớp 7 SM; tránh tự đặt tên trạng thái |
| R-5 | Năm vòng đời cũ của 5.12.3 | Giữ nguyên nội dung ở bảng *Vòng đời khác*, không xóa | Nội dung vẫn là luật hiện hành; chỉ đổi việc có vẽ SM lõi hay không |
| R-6 | PP-4 không còn KPI | Ghi "— (không có KPI riêng — `QĐ-130g`)"; số hồ sơ đang mở trỏ về báo cáo chất lượng `FR-5.12` | `QĐ-130g` chỉ giữ `KPI-1` cho PP-3 |
| R-7 | Nhãn *(sau demo)* của `QĐ-121e` | Gắn cho hạn và nhắc của **ba** nguồn hết hạn, hoàn trả, hết ân hạn điều chuyển | Theo cách đọc của báo cáo giai đoạn 2 (mục 1, nhãn M-16) |
| R-8 | Người nhận các thông báo mới của `QĐ-135i` | *Chuyển* → trưởng phòng các phòng liên quan + Người duyệt chi (chỉ xem); đề nghị *Chuyển* → Finance / trưởng phòng gửi; chờ ban hành → Finance / trưởng phòng; rà soát quý → Finance, trưởng phòng; rà soát kho → IT phụ trách thuê bao | Sổ chỉ ghi "5 mã", không ghi người nhận; suy từ `QĐ-122a`, `QĐ-122b`, `QĐ-123e` và dòng thông báo cũ — **cần BE đối chiếu mã thông báo thật** |
| R-9 | Lưu giữ tệp bằng chứng IT | Ghi "theo hồ sơ chủ của tệp", ≤ 3 tệp, cỡ theo tham số | Sổ không ghi thời hạn riêng (`QĐ-132f`); suy luận, cần xác nhận |
| R-10 | Hạn nộp hóa đơn trong bảng tham số | Bỏ khỏi bảng tham số, đưa vào *Luật cố định*; hạn Finance ký giữ là tham số | `QĐ-129e`; giữ R-6 của giai đoạn 2 |
| R-11 | Phụ lục D — hành vi Tool | Dùng giờ gửi 17:00, đọc/lưu email tài khoản AI tại máy, nút *Xác nhận tự gửi* / *Tắt tự gửi*; phần sổ không nói chi tiết (cấu hình nào bị sửa, có hoàn lại khi dừng không) để chỗ điền `{…}` | `QĐ-131i` chỉ nêu đầu mục; không bịa hành vi Tool |
| R-12 | Ba chỗ sổ chưa khớp | Ghi cả hai luật trong thân BRD và mở `OQ-36`, `OQ-37`, `OQ-38` ở 10.1 | `AGENTS.md` mục 3: ghi rõ mâu thuẫn, không tự chọn bản tiện nhất |
| R-13 | Dòng lịch sử phiên bản cũ và bảng 5.14 cũ | Không sửa các dòng lịch sử 4.0 → 4.19 dù có nhắc luật đã bỏ | Là lịch sử; BRD 4.0 quy ước lịch sử chỉ ở bảng này |
| R-14 | Mobile báo lỗi SaaS | `FR-2.15` ghi "mobile báo lỗi SaaS không tệp *(sau demo)*" | `QĐ-134c` |

## 5. Điểm sổ `QĐ` mâu thuẫn hoặc thiếu (ghi lại, không sửa sổ)

1. **GH-4 ↔ phiếu nhiều mục:** `QĐ-116az`(1) "cùng ứng dụng khác loại seat thì cho" và `QĐ-126b` "hai gói tách theo cách trả … không chặn" chưa được `QĐ-127a` (03/12) sửa; GH-4 chặn mở song song Request cho gói khác của cùng ứng dụng. BRD: `OQ-36`.
2. **Chu kỳ gửi collector:** `QĐ-101a` "gửi một lô mỗi tuần" ↔ `QĐ-131i` "gửi hằng ngày 17:00". BRD giữ `QĐ-101a` ở `FR-4.19`, Phụ lục D theo `QĐ-131i`. BRD: `OQ-37`.
3. **Cờ khấu trừ thuế:** `QĐ-60a` "Finance sửa cờ theo chứng từ, mặc định theo hồ sơ" chưa được `QĐ-128a` sửa (128a chỉ sửa `QĐ-112e`). BRD: `OQ-38`.
4. **Trưởng phòng xem phiên bản:** `QĐ-122h`(1) "không xem/phản hồi phiên bản Finance chốt trước khi Người duyệt chi duyệt" ↔ quyền xem tài liệu phiên bản "từ khi gửi Người duyệt chi" (`QĐ-93j`, `QĐ-100p`, BRD `FR-5.15`(6)). BRD: gộp vào `OQ-38`.
5. **`QĐ-32c`** còn câu "phân tầng rủi ro phát hiện … tái xuất hiện nâng một bậc" — đối tượng đã hết sau `QĐ-130a` nhưng mã không được sửa/thay.
6. **`QĐ-94c`** còn vế "trưởng phòng tạo thay được" Request tiếp tục — trái `QĐ-100t` và câu `QĐ-135f` (thay câu *trưởng phòng tạo Request tiếp tục thay*).
7. **M-13 (7 SM) và M-15 (ERD 24/~35)** chỉ có ở `OWNER-ANSWERS.md`, chưa có mã `QĐ`; BRD trích "Owner 04/12/2026, M-13".
8. **`QĐ-135b`** "Request gia hạn tính theo lần duyệt cuối" — không rõ "Request gia hạn" là Request tiếp tục sử dụng; BRD ghi "thời gian duyệt của Request tiếp tục tính tới lần duyệt cuối".
9. **`QĐ-121e`** — vị trí nhãn *(sau demo)* trong câu mơ hồ (một nguồn hay cả ba); BRD theo R-7.
10. **Ứng dụng `RETIRED`** — comment Prisma còn nhắc "Business Owner confirmed" (Business Owner đã bỏ — `QĐ-104l`); BRD ghi trung tính "khi không còn gì giữ ứng dụng".

## 6. Tự kiểm (output thật)

- **Link Diagrams:** `python D:/FPT/FALL2026/Docs/Diagrams/tools/check_links.py` → `ok links checked=696 anchors checked=182 broken=0`, exit 0.
- **Link BRD:** `python D:/FPT/FALL2026/Docs/BE-UserStory/tools/check_links.py "Requiments/BRD - …md"` → `checked 53 relative links, 0 broken`, exit 0.
- **Mã `QĐ` trích:** script so mọi `QĐ-xxx` trong BRD (trừ lịch sử) với sổ: mã thuộc mục 5 **chỉ** còn ở bảng 5.14 (`QĐ-100s`, `QĐ-102d`, `QĐ-103m`, `QĐ-111r`, `QĐ-113b`, `QĐ-113f`, `QĐ-49e`, `QĐ-61e`, `QĐ-69a`, `QĐ-78a`, `QĐ-78d`, `QĐ-96e`, `QĐ-98a` — cột *Bỏ theo*). 11 mã không khớp mẫu định nghĩa mục 3 (`QĐ-43e`, `57d`, `59c`, `59d`, `60c`, `60d`, `60e`, `66aj`, `70d`, `74a`, `82l`) — đã kiểm tay: đều có ở mục 4 của sổ (`- \`QĐ-xx\` ·`) hoặc là số con `(12)`; có từ trước lượt này.
- **Phủ mã mới:** 141/141 mã `QĐ-121a` → `QĐ-135j` có trong BRD (tính cả dải `a → i`).
- **Grep khái niệm đã bỏ** (Shadow IT, `COLLECTOR_UNLISTED`, `ACCOUNT_COUNT`, `RE_EXECUTION`, `SBF-07a`, `K1` năm, 1–9 tháng, *Bổ sung*/*Trả lại*/*Giảm Trần năm*, chốt số tháng, tóm tắt hằng tháng, chi phí phần mềm nội bộ, mua khi cấp, thôi vai, cột cờ, ngoài quy trình, 10 %, Discovery, hợp thức, bốn tác vụ, `FR-6.2/5/6/7/8/10`): mọi lần còn lại ngoài lịch sử và 5.14 là câu phủ định ("không có …", "bỏ …"), quyền `K1` năm **có từ trước** `QĐ-129f`, cờ *ngoài quy trình* của sổ số seat (`QĐ-115h`, `QĐ-125g` — không phải Shadow IT), ngưỡng 10 % tỷ lệ seat/khóa *Trống* hoặc thuế GTGT 10 %, định nghĩa Shadow IT của Microsoft ở 2.1 kèm câu "SaaS-Sentry không phát hiện".
- **Bảng Markdown:** script đếm cột từng bảng — 1 dòng lệch cột (`OQ-31`, 10.2) có sẵn ở `HEAD`, không do lượt này.
- `git status --short` Docs: BRD `M`; ba file khác của `Requiments/` `M` do agent song song; bốn file `Research-AI/archive/*` vẫn `D` như trước.

## 7. Chưa xác minh / còn lại

- **Không đọc toàn văn từng dòng BRD** (≈ 890 KB): sửa theo grep khái niệm + mã bị thay/bị sửa và đọc các mục chính (2, 3, 4.6, 5.1–5.6, 5.10, 5.12–5.14, 6.4, 7.5, 9–12, Phụ lục C/D). Câu nhắc gián tiếp không chứa từ khóa có thể còn sót.
- Chưa mở lại từng mã cũ trong 128 mã sửa tại chỗ của sổ; chỉ tra những mã BRD trích ở chỗ đang sửa.
- Người nhận thông báo mới (R-8), thời hạn lưu tệp bằng chứng (R-9), chi tiết Tool ở Phụ lục D (R-11) là suy luận hoặc chỗ điền — cần BE/Owner xác nhận.
- Tên trạng thái kỹ thuật ở 5.12.3 lấy từ bản làm việc Prisma của worktree `coord-1204` tại thời điểm đọc (không kiểm `origin/dev`); lane chưa merge có thể đổi.
- Không render Markdown sang HTML/Word; không chạy prettier.
- Tài liệu dẫn xuất (Phạm vi, `mainflows`, Quy trình, US, sơ đồ, ERD) không thuộc lượt này.
