# Giai đoạn 3b — đồng bộ `Requiments/` (trừ BRD) theo `QĐ-121` → `QĐ-135` (04/12/2026)

> **Skill đã đọc và dùng:**
>
> | Skill | Vai trò | Mục đích |
> | --- | --- | --- |
> | `agent-skills:documentation-and-adrs` | chuyên đề (thay `docs-sync-check` — không có trong inventory phiên này) | giữ quy ước sẵn có: mã `QĐ`/`FR` ổn định, tách hiện hành và lịch sử, không mở hệ mã mới |
> | `superpowers:verification-before-completion` | kiểm chứng | mọi số đếm và kết quả checker dưới đây là output thật của lượt này |
>
> Không có skill quy trình riêng cho việc sửa tài liệu Docs; theo `rules/authoring.md`, `rules/synchronization.md` (đã đọc), `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `rules/context.md`. `rules/domain-guardrails.md` (59 KB) **không** đọc toàn văn — chỉ dùng sổ QĐ làm nguồn.
>
> **Đầu vào:** sổ `Decisions/project-decisions.md` (141 mã `QĐ-121a` → `QĐ-135j`, commit `548bdb2`; trích nguyên văn ra file tạm), `Bộ chính sách khởi tạo.md` 1.3, `OWNER-ANSWERS.md`, `DOCS-SYNC-PLAN.md` §3.2, `PHASE2-DECISIONS-REPORT.md`. BRD **không** sửa, **không** dùng làm nguồn luật mới (agent khác đang sửa lên 4.20); khi dẫn BRD ghi "BRD 4.20" theo số mục/FR.
>
> **Cách chia việc:** tôi viết một BRIEF chung (bảng luật mới, mã mục 5 ⟹ mã thay, grep tự kiểm) và script `qdcheck.py` (kiểm mã QĐ trích có tồn tại / có nằm mục 5). Hai agent Opus chạy song song, mỗi agent một file lớn: `mainflows.md` (agent này tự chia 5 fork theo mục rồi ghép), `Quy trình và chính sách theo main flow.md`. Tôi làm `Định nghĩa phạm vi & nghiệp vụ.md`, 4 file giải thích và `Các câu hỏi có thể sảy tới.md`, rồi chạy lại mọi kiểm tra trên cả 8 file. Không commit, không push.

## 1. Theo file

### 1.1 `Định nghĩa phạm vi & nghiệp vụ.md` — 2.15 → **2.16 (04/12/2026)** — tôi làm

`git diff --stat`: 225 dòng đổi (112+/113−, dòng rất dài). 107 lượt thay chuỗi chính xác (script, mỗi chuỗi phải xuất hiện đúng 1 lần).

| Mục | Sửa | QĐ áp |
| --- | --- | --- |
| Header, lịch sử | Bản 2.16, BRD 4.20, sổ tới `QĐ-135`; dòng lịch sử 2.16; ghi chú xác nhận "`QĐ-82` → `QĐ-135` là của Owner" | — |
| 1.1, 1.7 | Problem statement: "không kiểm soát phần mềm mua ngoài quy trình" ⟹ "không biết ai giữ tài khoản trong workspace công ty ngoài quy trình cấp quyền" | 130a, 130c |
| 1.3 | Bỏ hai dòng số liệu PP-4 Shadow IT (267 %, 60 %) và đoạn "267%"; dòng AI đổi nhãn *Bối cảnh công cụ AI*; "Ba con số" ⟹ "Hai con số"; nguồn tham khảo 1, 3 bỏ các con số không còn dẫn | 130a |
| 1.4 | PP-4 ⟹ *kiểm soát tài khoản trong workspace công ty*; đoạn PP-5 ↔ PP-4 viết lại (IT gán thẳng seat Trống, `SBF-08`); thêm câu Shadow IT bỏ khỏi phạm vi | 130a, 130c |
| 1.5 | Khung ranh giới collector viết lại (không tìm ngoài danh mục; nguồn còn lại: `SBF-19` + danh sách thành viên ⟹ `NO_ASSIGNMENT`); đoạn collector: allowlist, gửi 17:00, văn bản minh bạch đúng, nút *Xác nhận tự gửi*, xóa 6 tháng; bỏ câu danh sách cho phép để nhìn SaaS ngoài danh mục (`SA-07`) | 130a, 130d, 101d, 131g–i |
| 2.2 | Sơ đồ đầu ra O4 ⟹ *Thành viên workspace không có quyền*; đầu vào ngân sách: dự phòng nhập số, chờ ban hành, ký mã email, "phiên bản đã ban hành hoặc *Chuyển*"; collector theo allowlist; hóa đơn: tác vụ nộp từng kỳ, 9 dạng, tỷ giá VCB, ký mã email, chặn kỳ thứ hai, nguồn thứ hai = danh sách thành viên | 122e, 123a, 128d/f/h, 129a/e/h, 130d, 131h/i |
| 2.3, KB-3, KB-4 | NL-6 ⟹ kiểm soát tài khoản workspace; ngưỡng 10 % ⟹ rà soát kho hằng tháng + việc kho cho IT; collector allowlist + xóa 6 tháng | 130c/d, 122f, 123e, 131g/h |
| 2.5 *KHÔNG làm gì* | Viết lại bullet Shadow IT/ngoài quy trình (bỏ hẳn, giữ `SBF-08`, SoD IT) + xóa bullet `QĐ-96j`(5); thêm bullet phí theo mức dùng; ngân sách: chỉ *Chuyển* do Finance + mã email + đề nghị, chờ ban hành, rà soát quý, bỏ chốt tháng/*Bổ sung*/*Trả lại*/*Giảm Trần năm*; trần 20 %; thuế in luôn không khấu trừ; bỏ tóm tắt hằng tháng; quyền theo vai thu gọn *(sau demo)*; `GH-4`; `K1` 1–12 tháng; đổi gói *thay cho*; tác vụ hóa đơn, Finance ký mã email, bỏ ô *Đơn vị xuất hóa đơn*, tỷ giá VCB; báo lỗi phần mềm gắn máy qua `SBF-09`; điểm mù mới (Canva, kích hoạt `K4`); `K5` không chi phí; mobile ba vai mở rộng; cờ tài khoản máy bật tay; bỏ ô số tài khoản ở hãng | 121b/d/h/i/j, 122a–e/g, 123b/c, 124f/h, 125o, 126h, 127a–e/i, 128a/c/d/f, 129a/e/f, 130a–e/h, 131k, 133g/m, 134a–d |
| 2.6 AI | F4 theo dạng hóa đơn nhà cung cấp, 20 lần/giờ; xác nhận lần hai chỉ khi *Duyệt*, Request nhóm theo từng người; dữ liệu AI vẫn lưu | 128h, 133a–c/n |
| III (3.1–3.3) | Vai IT/Finance/Manager/Người duyệt chi/Super Admin/Employee: tệp bằng chứng, tác vụ hóa đơn, việc kho, ký ban hành/quý/*Chuyển*/hóa đơn bằng mã email, đề nghị *Chuyển*, rút dòng Request nhóm, Người duyệt chi không duyệt *Chuyển* và không gửi Request, Super Admin xử lý phiếu sửa dữ liệu *(sau demo)*, đọc `KPI-2`, xem hồ sơ `SBF-08`; IT đổi gói `PLAN_SWITCH`, thu máy `PC` *(sau demo)*, hạn thu hồi ghost seat | 121a–c/e/i/j, 122a–e/h, 123a/b/e, 126c/h, 127b/d, 128d–f, 129a/d/f, 130b/e, 131f, 132a–d, 134b, 135b |
| IV (WHY→WHAT→WHO) | PP-3: ban hành, rà soát quý, *Chuyển*, rà soát kho, trần 20 %, `SBF-11a`, `KPI-1` tính thủ công; **PP-4 viết lại** (KPI: không có KPI riêng); PP-5: `GH-4`, bỏ trần giữ quyền, lời mời/SLA cấp; `KPI-2` Super Admin đọc | 121e–g, 122, 123, 126j, 127a, 128a/d, 129j, 130a–g, 135b |
| 5.2 | **Bảng mới "thêm, đổi hoặc bỏ ở đợt `QĐ-121` → `QĐ-135`"** (17 dòng); bỏ dòng *Đổi gói giữa kỳ* khỏi bảng "chỉ đặc tả" (nay làm qua Request *thay cho*) và hai dòng nguồn discovery; sửa các bảng đợt cũ chỗ còn ghi như luật hiện hành (`K1` có cam kết năm, ô *Đơn vị xuất hóa đơn*, số tài khoản ở hãng, rà soát ngân sách *Bổ sung*/…, hàng đợi ngoài quy trình); đoạn main flow: MF-3 thu máy `PC`, MF-4 ban hành + *Chuyển*, `SBF-18` không còn gọi từ `SBF-07a`, `SBF-11` đổi tên tiếng Việt, `SBF-11a` PP-3, `SBF-08` mới, 21 luồng hỗ trợ | 90d, 121a, 122, 127, 129j, 130, 133g |
| 5.3 chuỗi demo | D-1: `K1` 1–12 tháng, `GH-4`, trần 20 %, thuế in, đổi gói, xác nhận lần hai chỉ khi *Duyệt*, tệp; D-2: hạn thu hồi ghost seat, nghỉ dài tạm dừng, `K1` năm cũ; D-3: tệp thu hồi, thu máy `PC` *(sau demo)*; **D-4 viết lại hẳn** thành *Kiểm soát tài khoản trong workspace công ty*; ghi chú demo: ChatGPT Members/leaderboard, nguồn theo hãng, collector allowlist | 121a/e, 123b–d, 127a/b/d, 128a/d/f/h, 129a/d/f/h/j, 130a–f/h, 131a/d/f/h/k, 132a/c, 133b |
| VI | `LT-6` đổi tên và nội dung (*Kiểm soát tài khoản trong workspace và phát hiện dựa trên bằng chứng*, thu hẹp từ Shadow IT); `LT-17` (ngân sách v2, trần 20 %, test mới); `FR-3.20` trần 20 %; `LT-18` thôi vai/thu máy `PC`; `CN-1`, bảng 6.4 (tiện ích trình duyệt làm nguồn ngoài danh mục ⟹ ❌ bỏ), 6.5, 6.7 (`LT-17` hiện thực), 6.8 đề cương; 6.9 thêm dòng 19 (tệp ChatGPT Members/leaderboard) | 121a/b, 122a–e, 123a–c/e, 130a–e, 131a/b/k |
| VII | BRD 4.20; tài liệu này 2.16; sổ tới `QĐ-135`; Quy trình bản 1.15; MF/SBF 21 luồng, sơ đồ đang đồng bộ giai đoạn 4; `ND-3` phải nói đúng việc Tool làm | 122a, 130b, 131i |

### 1.2 `mainflows.md` — bản 23/11 → **bản 04/12/2026** — agent A (tôi kiểm lại bằng checker)

`git diff --stat`: 1289 dòng (682+/607−), 2543 → 2618 dòng, LF. Bản gốc lưu ở scratchpad (`mainflows.orig.md`).

| Mục | Sửa chính | QĐ |
| --- | --- | --- |
| Header, Lưu ý khi trình, mục lục | bản 04/12, tới `QĐ-135`, 21 luồng, anchor mục 2 đổi `#2-hai-mươi-mốt-luồng-hỗ-trợ` (sửa mục lục; không file nào khác trỏ anchor `mainflows.md#…`) | 121–135 |
| §0 | vai, SoD-4/8, khái niệm nền (K1 tháng, `K5` không chi phí, GH-4, quyền theo vai thu gọn, hóa đơn, ngân sách v2, `SBF-08`, tệp), bản đồ MF↔SBF, PP↔KPI | 121–135 |
| MF-1…MF-5 | GH-4/đổi gói (case B52, B53), trần 20 %, tệp, lời mời *(sau demo)*, SLA cấp; MF-3 thu máy `PC`; MF-4 chờ ban hành + mã email, ba điểm giữ, case G32/G33, **ví dụ 2027 tính lại bằng Python** (dự phòng 20/70/0/10, trần 20 % Kỹ thuật = 14); MF-5 Members/leaderboard, `ACTIVE_IN_WINDOW`, nghỉ dài tạm dừng, hạn thu hồi, `NO_ASSIGNMENT`, case U27–U31 | 122–124, 127, 129f, 130d/f, 131, 132, 134b |
| §2 SBF | SBF-01 (bước 5, bỏ cột cờ máy), 02, 03, 05/05a, 17/18, 20 (rà soát kho), 19 (tác vụ kỳ, hóa đơn một chạm), **SBF-11 đổi tên tiếng Việt** *Rà soát quý và điều chỉnh ngân sách trong năm* (giữ tên sơ đồ tiếng Anh), 11a (PP-3), nhóm E, `SBF-07a` còn một đoạn "không còn là luồng", **SBF-08 viết lại** (nhánh *Đã gỡ khỏi workspace*), 09, 10 thu gọn | 121c/d/i, 122, 123e, 125, 128, 129, 130, 131d/e/g–i |
| §3 BR | rule hết hiệu lực giữ mã, ghi *Đã bỏ 04/12* (BR-122, 123, 124, 126, 128, 129, 171, 243, 244, 249); rule mới **BR-285 → BR-307**; 3.7 đổi tên | 121–135 |
| §4 tham số | bỏ dự phòng 10 %, tóm tắt tháng, trần giữ quyền, giữ 5 ngày, ba tham số `SBF-07a`; thêm trần 20 %, hạn nộp hóa đơn **hằng số**, phí thẻ, `REVOCATION_DUE_WORKING_DAYS`, lời mời 3/14 *(sau demo)*, rà soát kho > 10 %, collector 6 tháng, lưu giữ 30 ngày | 121–135 |
| §5, §6 | lệch code Owner đã chấp nhận (`122b` M-7, `124h`, `130g`, `130a`) + danh sách *(sau demo)*; L57 dòng chung sơ đồ/BRD đang đồng bộ; L59–L63 chỗ sổ lệch; lịch sử bản 04/12 | — |

### 1.3 `Quy trình và chính sách theo main flow.md` — 1.14 → **1.15 (04/12/2026)** — agent B (tôi kiểm lại bằng checker)

`git diff --stat`: 596 dòng (319+/277−), 1395 → 1437 dòng, LF. Bản gốc: scratchpad `qtcs_orig.md`.

| Mục | Sửa chính | QĐ |
| --- | --- | --- |
| Header :5, lời đầu :9 | 1.15, BRD 4.20, tới `QĐ-135`; 21 luồng; một dòng "sơ đồ/BRD đang đồng bộ" | — |
| A.1–A.7 | `BM-07` bỏ; vai (đề nghị *Chuyển*, Finance ký mã email, Người duyệt chi bỏ duyệt điều chỉnh/tóm tắt, IT tệp/tác vụ kỳ/việc kho); `C-01` quyền theo vai thu gọn, **`C-15` viết lại** *Kiểm soát tài khoản trong workspace*, `C-16` hóa đơn; tham số A.4; SoD; thông báo A.6 | 121–135 |
| B — MF-1…MF-5 | mục mới *Đổi gói / GH-4*; trần 20 %; `126c–f/j`; tệp; MF-3 thu máy `PC`; MF-4 bước *chờ ban hành*, **4.11 đổi thành "Rà soát kho hằng tháng"**, **4.14 đổi thành "chỉ *Chuyển*, Finance quyết và thực hiện"** (không link ngoài trỏ hai anchor này); MF-5 người nhập tệp, Members, nghỉ dài, hạn thu hồi | 121–134 |
| C, C.1, C.2 | xóa dòng `SBF-07a`; viết lại `SBF-08`, `SBF-10`, `SBF-11`; `SBF-11a` PP-3; `SBF-19` tác vụ kỳ + hóa đơn một chạm; `SBF-20` nhóm luật 125 + rà soát kho | 121c/d/i, 123e, 125, 128, 129, 130 |
| D, E, F, G | 12 ngoại lệ sửa + dòng mới; G: bảng **"Lệch code Owner đã chấp nhận và phần *(sau demo)*"** | 121–135 |

### 1.4 File giải thích và câu hỏi — tôi làm

| File | Phiên bản | Sửa | QĐ |
| --- | --- | --- | --- |
| `giai-thich-flow-ngan-sach.md` | Bản 1 (03/12) → **Bản 2 (04/12/2026)** | Căn cứ đổi sang sổ QĐ (bỏ khẳng định "luật đang chạy theo code"; đường dẫn code ghi rõ là của bản 1, chưa đối chiếu lại); §0 sơ đồ ngân sách v2; §1 dự phòng nhập số, ban hành bằng mã email, Finance chỉ trả `BM-10` trước hạn; §2 **trần 20 %** (+ ví dụ bị chặn vì trần), lần kiểm đầu/kiểm lại, trình lại, phiếu nhiều mục, giá lưu lúc gửi, đổi gói, `NO_PROFILE`/`NO_PRICE`; §3 `QĐ-124a/b`; §4 thuế in luôn không khấu trừ, tỷ giá VCB, phí thẻ, ví dụ `K1` tháng; **§5 viết lại** *Rà soát quý và *Chuyển** (bảng rà soát, *Chuyển*/đề nghị, ví dụ ASK bị từ chối + đối chứng GIVE, tổng không đổi); §6 F-1 = `QĐ-124c`; §7, §8 cập nhật | 122a–h, 123a–f, 124a/b/c/f/g/h/i/k, 126d/e, 127c, 128a–f, 129a/f, 135i |
| `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` | Bản 2 (24/11) → **Bản 3 (04/12/2026)** | Khung *Cập nhật 04/12* ở đầu (K1 tháng, ngân sách v2, kho, hóa đơn, quyền theo vai; ví dụ `K1` năm của Bình = quyền cũ); 1.2 quyền theo vai khi kho hết, `K1`; 1E; 3.2 tỷ lệ Trống ⟹ việc kho; 4.x `K1` năm (quyền cũ), `QĐ-116ad` ⟹ `QĐ-104c`; 5.1 thuế in luôn không khấu trừ; 6.2 tiềm năng `K1`; 8.1–8.4 ban hành, trần 20 %, rà soát quý, chỉ *Chuyển*; 8A–8D (8D viết lại: ASK bị từ chối, không còn *Bổ sung*/*Giảm Trần*); thuật ngữ, câu hỏi 2/11/15, bảng 11 dòng 12/22 | 121b, 122a–h, 123a/b/e, 124f, 125c, 128a/b/d/e, 129a/f, 104c |
| `giai-thich-thoi-gian-dung.md` | cập nhật 04/12/2026 | Bỏ câu "code hôm nay 1–9 tháng"; `K1` 1–12 tháng là luật (`QĐ-129f`), JetBrains không làm `K1`; `K5` không có chi phí | 121h, 128c, 129a/f |
| `giai-thich-redis-bullmq.md` | không đổi bản | Chỉ gắn `QĐ-135h` vào mục dọn rác 00:00 (nội dung 30 ngày đã khớp sổ) | 135h |
| `Các câu hỏi có thể sảy tới.md` | thêm dòng *Cập nhật 04/12/2026* | Câu 1 viết lại theo luật (Super Admin ghi nghỉ việc, không HR; IT tác vụ + tệp; ba con số tiết kiệm; rà soát kho); câu 2 thêm đổi gói *thay cho*/`GH-4`, G5 ghi hậu MVP; **thêm 5 câu**: vì sao bỏ Shadow IT/PP-4 còn gì; vì sao `K1` chỉ tháng (dẫn nghiên cứu `k1-goi-ca-nhan-nam-2026-12-04.md`); vì sao Finance ký mã email; collector và dữ liệu cá nhân; AI lưu lịch sử/không tự duyệt | 121h, 122b/d/e, 123e, 127a–d, 128f, 129a/f, 130a–h, 131a/g–i/k, 132a/c, 133b/c/j/m/n, 134d |

## 2. Ruling

| # | Điểm mơ hồ | Ruling | Lý do |
| --- | --- | --- | --- |
| R-1 | Số liệu thị trường về Shadow IT ở Phạm vi 1.3 | Xóa hai dòng PP-4 Shadow IT và đoạn 267 %; giữ dòng rủi ro AI với nhãn *Bối cảnh công cụ AI*; giữ nguồn tham khảo, chỉ bỏ con số không còn dẫn | PP-4 đổi nghĩa (`QĐ-130a`); số liệu Shadow IT không còn chứng minh pain point nào |
| R-2 | `LT-6` (chủ đề lý thuyết Shadow IT) | Giữ mã `LT-6`, đổi tên và nội dung thành *kiểm soát tài khoản trong workspace và phát hiện dựa trên bằng chứng*, ghi "thu hẹp từ…" | `rules/authoring.md` mục 2: giữ mã ổn định, không đánh lại |
| R-3 | Bảng 5.2 của Phạm vi có nhiều bảng "đợt cũ" | Thêm một bảng mới cho `QĐ-121`→`135`; sửa câu trong bảng cũ chỉ khi câu đó vẫn đọc như luật hiện hành | Tránh để bảng cũ trông như chính sách hiện hành mà không viết lại lịch sử |
| R-4 | `US-05-16` *Đổi gói giữa kỳ* trong bảng "chỉ đặc tả, không hiện thực" | Bỏ dòng khỏi bảng đó; ghi ở bảng mới "không còn là phần chỉ đặc tả" | `QĐ-90d` nay: đổi gói làm qua Request *thay cho* (`QĐ-127b`) |
| R-5 | Phần dưới Trần chưa phân bổ (vd. 18 tr) sau khi bỏ *Bổ sung* | Ghi trong ví dụ: "ở lại dưới Trần, không phòng nào dùng được trong năm" | Hệ quả trực tiếp của `QĐ-122b` ("tổng ngân sách các phòng không đổi"); sổ không nói thêm — xem §3 |
| R-6 | `giai-thich-flow-ngan-sach.md` bản 1 khẳng định "luật đang chạy = code `dev` 2e27dfe6b" | Đổi thành "luật theo sổ QĐ"; giữ đường dẫn code làm nơi tra, ghi rõ chưa đối chiếu lại sau gói ngân sách v2/hóa đơn; F-1 ghi là `QĐ-124c`, không khẳng định PR F-1 đã merge | Không có bằng chứng trạng thái code trong lượt này; rules cấm ghi "đã implement" không bằng chứng |
| R-7 | Ví dụ `K1` năm dày đặc trong `giai-thich-kho-…` (Claude Pro của Bình xuyên suốt) | Không viết lại toàn bộ ví dụ; thêm khung cập nhật đầu file + gắn nhãn "quyền có trước `QĐ-129f`" ở từng chỗ luật/ví dụ; `QĐ-116ad` (mục 5) ⟹ dẫn `QĐ-104c` | Luật `K1` năm vẫn đúng cho quyền cũ (R-5 giai đoạn 2); file đã có câu "phần 3, 4, 5, 8 lệch thì theo `giai-thich-flow-ngan-sach.md`" |
| R-8 | Chữ *chốt tháng* trong `giai-thich-kho-…` | Giữ khi nghĩa là **lượt tính seat-tháng cuối tháng** của hệ thống (`MONTH_END`), ghi chú nghĩa ở khung đầu; đổi khi nghĩa là Finance chốt số | Giống quyết định giai đoạn 2 với `QĐ-116ac`, `QĐ-117h` |
| R-9 | Lý do "vì sao" trong `Các câu hỏi…` | Shadow IT: dùng lý do sổ ("khó kiểm soát") rồi diễn giải điểm mù; `K1` tháng: dẫn số liệu hoàn tiền từ file nghiên cứu 04/12; mã email: diễn giải "đúng người, đúng lúc" — đây là **lời giải thích**, sổ chỉ ghi luật, không ghi lý do | Câu hội đồng cần lý do; ghi rõ ở §5 để Owner duyệt câu chữ |
| R-10 | Phạm vi dòng 9 còn liệt kê `QĐ-84b` (mục 5) trong danh sách "phần đổi một phần điều GVHD đã duyệt" | Giữ nguyên | Câu lịch sử về điều GVHD đã duyệt, không phải luật hiện hành |
| R-11 | Hai agent chọn tên `SBF-11` tiếng Việt | Cả 3 file dùng *Rà soát quý và điều chỉnh ngân sách trong năm*, giữ tên sơ đồ *In-Year Cost Close, Review & Adjustment* | `QĐ-111ae` còn dùng tên cũ "Chốt chi phí…" — xem §3 |
| R-12 (agent A) | Rule BR hết hiệu lực trong `mainflows` §3 | Giữ mã, ghi *Đã bỏ 04/12 (`QĐ-…`)*; rule mới BR-285 → BR-307 | Không gãy tham chiếu từ bảng 3.0 |
| R-13 (agent A/B) | Trần 20 % là tham số hay luật cố định | Ghi **luật cố định** | Sổ không có tham số cho trần (`QĐ-123b`) |
| R-14 (agent B) | Người nhận thông báo của `QĐ-121f`, `QĐ-135i`, `QĐ-135j` | Tự gán: hóa đơn kỳ ⟹ IT; rà soát kho ⟹ IT + Finance; *Chuyển* ⟹ Người duyệt chi + trưởng phòng | Sổ không ghi — cần Owner xác nhận (§3) |
| R-15 (agent B) | Ví dụ số `4.6`/`4.14` của Quy trình | Giữ số, thêm chú "dự phòng là số Finance nhập" | Ví dụ MF-4 2027 trong `mainflows` đã tính lại nên **hai file khác số** — xem §5 |

## 3. Sổ QĐ mâu thuẫn hoặc thiếu (không tự sửa sổ)

1. **Bỏ *Giảm Trần năm* nhưng không có luật thay** khi lãnh đạo cắt ngân sách giữa năm; phần dưới Trần chưa phân bổ cũng không còn đường dùng (`QĐ-122b`). Cần Owner nói: làm ngoài hệ thống hay có cách khác.
2. `QĐ-111ae` vẫn gọi `SBF-11` *Chốt chi phí, rà soát và điều chỉnh trong năm* dù chốt số tháng đã bỏ (`QĐ-122a`).
3. `QĐ-96b` vẫn ghi "muốn gói khác thì gửi Request cấp mới và quyền cũ đi tới ngày kết thúc", trái `QĐ-127b`/`127d` (đổi gói tự mở thu hồi gói cũ).
4. `QĐ-98g` vẫn ghi `SBF-08` gọi `SBF-18`, trong khi `QĐ-114ar` nói không tạo tác vụ `SBF-18` thật cho bước đóng (*Đã gỡ khỏi workspace* = kết cục kèm tệp). Phạm vi 5.2 giữ `SBF-08` trong danh sách gọi `SBF-18` theo `QĐ-98g`.
5. `QĐ-126b` (phiếu có hai gói khác cách trả của cùng sản phẩm không chặn) đứng cạnh `GH-4` (`QĐ-127a`, một gói trả phí mỗi ứng dụng) — thứ tự áp chưa rõ.
6. `QĐ-123e`: tỷ lệ > 10 % tính theo từng thuê bao/lô hay trên toàn kho dùng chung (`QĐ-103k` ghi "trên chi phí kho dùng chung")?
7. `QĐ-135b` ("Request gia hạn tính theo lần duyệt cuối" trong `KPI-2`) với `QĐ-116ba` (Request tiếp tục không tính `KPI-2`) — "Request gia hạn" là gì chưa rõ.
8. `QĐ-121f`, `QĐ-135i`, `QĐ-135j` không ghi người nhận thông báo.
9. `QĐ-130e` "hai danh sách hồ sơ" chưa nói là hai danh sách nào; sổ không nói ai mở/ghi hồ sơ `NO_ASSIGNMENT` (hệ thống tự mở theo `QĐ-130d` hay IT).
10. `QĐ-129f`: Request mới cho một gói `K1` năm cũ còn trong danh mục có bị chặn không; `QĐ-131d` chưa nói mốc đóng khuyến nghị đang tạm dừng khi người đó nghỉ việc.
11. `QĐ-114d` (lỗi tiếng Anh, FE dịch) trái `QĐ-135a` mà chưa ghi là đã bị sửa; `QĐ-114ai` chưa ghi "sửa bởi `QĐ-132a`"; quan hệ `QĐ-82n` (*Request chưa đủ dữ liệu giá*) với `QĐ-128c` (`NO_PRICE`) và `QĐ-115j` với `QĐ-127e` chưa rõ.
12. `QĐ-53b` không nói rõ `BM-07` đã bỏ.
13. Ngoài phạm vi file: `Bộ chính sách khởi tạo.md` 1.3 câu `1.3-07` vẫn ghi `K1` "kỳ tháng hoặc năm", lệch `QĐ-129f` (agent B phát hiện).

## 4. Output kiểm (chạy lần cuối, sau khi mọi file đã sửa)

**`qdcheck.py`** (mã QĐ trích không tồn tại = `KHONG_CO`, nằm mục 5 = `MUC5`):

| File | Trước | Sau | Dòng còn lại |
| --- | --- | --- | --- |
| `Định nghĩa phạm vi & nghiệp vụ.md` | 40 | **3** | `QĐ-84b` dòng 9 (lịch sử, R-10); `QĐ-116k` :485 và `QĐ-61e` :839 trong câu "đã bỏ / nay thay bởi" |
| `mainflows.md` | 121 | **4** | `QĐ-117a` ×4 ở 5.4 và lịch sử bản, câu "đã thay / nay thay bởi `QĐ-121b`" |
| `Quy trình và chính sách theo main flow.md` | 86 | **7** | dòng 5 lịch sử bản ×4; :1364 "`QĐ-100l` (cùng `QĐ-100ah`) đã đóng"; :1388 "thay `QĐ-103s`" |
| `giai-thich-flow-ngan-sach.md` | 2 | **0** | — |
| `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` | 10 | **1** | `QĐ-117a` :934 "luật cũ `QĐ-117a` đã thay bởi `QĐ-121b`" |
| `giai-thich-thoi-gian-dung.md`, `giai-thich-redis-bullmq.md`, `Các câu hỏi có thể sảy tới.md` | 0 | **0** | — |

Không file nào còn mã `KHONG_CO`.

**Grep khái niệm đã bỏ** (số dòng chứa, sau sửa; mọi hit còn lại đã đọc: câu "đã bỏ/không còn", luật cho quyền `K1` năm cũ, cờ *ngoài quy trình* của sổ số seat, "Finance chốt số từng phòng" ở B4 (hiện hành), ngưỡng kho > 10 % (hiện hành), hoặc lịch sử bản):

| Khái niệm | Phạm vi | `mainflows` | Quy trình | flow-ngân-sách | kho | thời gian dùng | FAQ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Shadow IT | 13 | 11 | 7 | 0 | 0 | 0 | 1 |
| `SBF-07a` | 6 | 12 | 6 | 0 | 0 | 0 | 1 |
| `` K1` năm `` | 4 | 59 | 15 | 0 | 15 | 2 | 1 |
| `1–9 tháng` | 0 | 1 | 1 | 0 | 0 | 1 (câu "code lần trước còn luật cũ") | 0 |
| *Giảm Trần năm* | 5 | 7 | 4 | 1 | 2 | 0 | 0 |
| tóm tắt hằng tháng | 4 | 6 | 5 | 1 | 0 | 0 | 0 |
| giữ 5 ngày / trần giữ quyền | 1 / 4 | 6 / 9 | 4 / 6 | 0 | 0 | 0 | 0 |
| `COLLECTOR_UNLISTED` / `ACCOUNT_COUNT` / `RE_EXECUTION` | 0 | 3 / 3 / 3 | 1 / 1 / 1 | 0 | 0 | 0 | 0 |
| "22 luồng" | 1 (lịch sử 2.10) | 1 (lịch sử 22/11) | 0 | 0 | 0 | 0 | 0 |

(Số của Phạm vi đếm cả dòng lịch sử bản 2.12/2.10 ở đầu file.)

**Link:**

```text
$ python Diagrams/tools/check_links.py
ok links checked=696 anchors checked=182 broken=0          (exit 0)

$ python BE-UserStory/tools/check_links.py <8 file Requiments đã sửa>
checked 109 relative links, 0 broken                        (exit 0; kiểm cả anchor)
```

Không có file nào ngoài `Requiments/` trỏ anchor vào `mainflows.md#…`, `giai-thich-flow-ngan-sach.md#…` hay `Quy trình…md#…` (grep toàn Docs).

**`git status --short` (Docs):** `M` 8 file `Requiments/` của lượt này + BRD (`M`, của agent BRD song song, tôi không chạm) + 4 file `Research-AI/archive/*` vẫn `D` như trước. Mọi file LF, UTF-8, 0 ký tự CR. Không commit, không push.

## 5. Chưa xác minh

- **Không đọc lại toàn văn** `mainflows.md` (2618 dòng) và Quy trình (1437 dòng) sau khi agent sửa; tôi chỉ chạy `qdcheck`, grep và link checker trên toàn file và đọc mẫu vài chỗ (`K1` năm, M5). Agent A tự chia 5 fork rồi ghép — có thể lệch giọng giữa các mục.
- **Hai ví dụ MF-4 năm 2027 khác số**: `mainflows` tính lại (dự phòng 20/70/0/10, trần 20 % Kỹ thuật 14 tr), Quy trình giữ số cũ kèm chú thích; `giai-thich-flow-ngan-sach.md` và `giai-thich-kho-…` dùng bộ số 200+20 / 120+12. Chưa thống nhất bộ số giữa các file.
- Ví dụ số MF-1 trong `mainflows` do fork tính tay; ví dụ ở `giai-thich-flow-ngan-sach.md` §2.3/§5.4 tôi tính tay (phép cộng/trừ đơn giản).
- **Trạng thái code** (F-1, `NO_PROFILE`, ngân sách v2, tác vụ hóa đơn kỳ) **không** kiểm trong lượt này; tài liệu chỉ ghi các lệch code mà sổ ghi (`122b` M-7, `124h`, `130g`, `130a`).
- Chưa đối chiếu số mục/`FR` với BRD 4.20 (agent khác đang sửa) — các dẫn "BRD 4.20 §5.6", `FR-5.17`… theo số mục của BRD 4.19.
- `QĐ-119`, `QĐ-120` không rà riêng (ngoài phạm vi); `rules/domain-guardrails.md` chưa sửa (ngoài phạm vi; `DOCS-SYNC-PLAN` §3.12 đã ghi phải đổi theo `122`, `123`, `128`, `130`).
- Lý do trình bày trong `Các câu hỏi có thể sảy tới.md` (Shadow IT, `K1` tháng, mã email) là diễn giải của người viết, cần Owner duyệt câu chữ trước khi dùng trước hội đồng.
- Markdown lint (IDE) báo cảnh báo kiểu cũ ở `Các câu hỏi…` (tiêu đề *Trả lời* lặp, danh sách sát đoạn) — có từ bản trước, không sửa.
