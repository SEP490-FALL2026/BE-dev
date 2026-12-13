# DOCS-SYNC-PLAN — bản đồ tác động và thứ tự đồng bộ tài liệu QĐ-121 → QĐ-135

> **Skill đã đọc và dùng:**
>
> | Skill | Mục đích | Nguồn |
> | --- | --- | --- |
> | `docs-sync-check` | Chuỗi đồng bộ và các checker | Docs `.claude/skills/docs-sync-check/SKILL.md` |
> | `agent-skills:documentation-and-adrs` | Giữ quy ước mã, nguồn có thẩm quyền và vị trí tài liệu đang có | — |
> | `superpowers:verification-before-completion` | Mỗi khẳng định có `file:dòng`; phần không chạy thì ghi "chưa xác minh" | — |
>
> Rules Docs đã đọc: `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `rules/context.md`, `rules/synchronization.md`, `rules/authoring.md`, `rules/domain-guardrails.md` (một phần đầu).
>
> **Đầu vào:** `DECISION-INVENTORY.md` cùng thư mục, có 15 số QĐ, 147 mã con và 16 điểm mở M-1…M-16. Kiểm kê Docs và Prisma do một agent Explore chỉ đọc thực hiện; tôi đã đối chiếu lại các điểm chính, phần còn lại ghi nguồn.
>
> **Lượt này chỉ đọc.** Không sửa Docs, không chạy generator hay checker.

## 1. Hiện trạng Docs, mốc trước khi sửa

| Tài liệu | Phiên bản hiện tại | Nguồn |
| --- | --- | --- |
| Sổ QĐ | tới `QĐ-120` (25/11) | `Decisions/project-decisions.md`:4, 61 |
| BRD | 4.19 — 23/11, căn cứ `QĐ-01 → QĐ-119` | BRD:5 |
| Định nghĩa phạm vi & nghiệp vụ | 2.15 — 23/11 | dòng 3 |
| `mainflows.md` | bản 23/11, tới `QĐ-118i` | dòng 1, 4 |
| Quy trình và chính sách theo main flow | 1.14 — 23/11 (căn cứ BRD 4.18) | dòng 5 |
| `giai-thich-flow-ngan-sach.md` | Bản 1 — 03/12 (viết **trước** khi #158 merge) | — |
| `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` | Bản 2 — 24/11 | — |
| `giai-thich-thoi-gian-dung.md` | 04/12 | — |
| `giai-thich-redis-bullmq.md` | 1.0 — 27/11 | — |
| `Các câu hỏi có thể sảy tới.md` | không có dòng phiên bản | — |
| Diagrams | index v3.11 — 22/11; catalog v3.11; Context v8.1 (9 tác nhân, 49 luồng); FDD v8.1 (15 nhánh, 115 lá); Main Flow v6.11 (căn cứ BRD 4.15); 22 SBF; Use Case v8.3 (56 UC đặc tả); Package v2.0 (07/11) | `Diagrams/index.md`:3, 23; `specs/catalog.json`; `context-diagram/index.md`:3; `functional-decomposition-diagram/function-tree.json` (`version 8.1`); `main-workflows-activity-diagram/index.md`:3; `use-case-diagram/index.md`:3; `package-diagrams/PACKAGE-DIAGRAMS.md`:3 |
| State Machine | **Không còn trong repo** — xem §3.7 | — |
| ERD | Conceptual v5.2 (21 thực thể, 41 quan hệ); Logical 3.3 — 26/10 (31 thực thể, 46 quan hệ); Inventory 139 bảng. Không có thực thể AI | `ERD/CONCEPTUAL ERD - DANH SÁCH ENTITY.md`:9; `ERD/logical/LOGICAL-ERD.md`:3, 7; `LOGICAL-ERD-INVENTORY.md`:3 |
| User Stories | v0.20 — 23/11, tới `QĐ-118`; 199 mã Story (164 đang dùng), 2080 AC | `BE-UserStory/user-stories-and-epics.md`:8, 655-668 |

Phản hồi giáo viên có văn bản: `Requiments/REVIEW 2/review 2.txt`.

| Dòng | Nội dung |
| --- | --- |
| :1-19 | Nghiệp vụ |
| :21-25 | ERD: thiếu thực thể license; 1 sản phẩm nhiều license; license gán 1 hay nhiều người; thiếu thực thể lưu dữ liệu AI |
| :26-28 | Context: thêm staff, ví dụ Finance; thiếu thực thể thứ 3 |
| :29-35 | State Machine: sai cú pháp; chỉ vẽ thực thể có cột trạng thái chi phối hành vi; khớp mọi điểm dừng trong MF; phủ cả Alternative/Exception; thiếu trạng thái của ứng dụng/phần mềm |

**Không tìm thấy** phản hồi viết về FDD "bớt chi tiết" trong `Meeting/`, `REVIEW 1/`, `REVIEW 2/`. Chỉ có lời Owner (M-10). Ảnh `.jpg` trong `REVIEW 2/` chưa xem.

## 2. Thứ tự căn cứ và luật chung khi sửa

- **Chuỗi sửa** (`rules/synchronization.md` mục "Đồng bộ theo tác động"): QĐ → BRD → Phạm vi + domain guardrails → User Stories/AC → Context/FDD/Main Flow → Use Case → ERD → tài liệu giải thích. Tầng dưới không tạo nghiệp vụ mới; khoảng trống quay lại QĐ.
- **Sổ QĐ** lưu CRLF (`C25/H`:63). **Phiên bản:**
  - BRD 4.19 → **4.20**
  - Phạm vi 2.15 → **2.16**
  - Quy trình 1.14 → **1.15**
  - US 0.20 → **0.21**
  - FDD 8.1 → **9.0** (đổi cấu trúc)
  - Context 8.1 → **8.2**
  - Main Flow 6.11 → **6.12**
  - UC 8.3 → **8.4**
  - ERD Conceptual 5.2 → **6.0**, Logical 3.3 → **4.0**
- **Cách tìm chỗ sửa.** Mỗi mã cũ bị sửa/thay xuất hiện rải ở nhiều file. Ví dụ `QĐ-104g` có ở BRD:29, 307, 308, 310…; Phạm vi:282, 293, 354; `mainflows`:113, 1356, 1846; Quy trình:27, 36, 42.
  - Người sửa phải **grep từng mã cũ** ở cột "Sửa/thay" của `DECISION-INVENTORY.md` trong `Requiments/`, `Diagrams/`, `BE-UserStory/src/`, `ERD/`.
  - Không dựa vào bảng dưới như danh sách đủ. Bảng dưới là **điểm vào** (mục chính), không phải mọi lần nhắc.
- **Mật độ từ khóa** đếm ngày 04/12 (BRD / Phạm vi / `mainflows` / Quy trình / Bộ chính sách) cho thấy khối lượng:

  | Từ khóa | BRD | Phạm vi | `mainflows` | Quy trình | Bộ chính sách |
  | --- | --- | --- | --- | --- | --- |
  | "Shadow IT" | 14 | 15 | 5 | 0 | 0 |
  | `SBF-07a` | 14 | 4 | 31 | 9 | 0 |
  | "ngoài quy trình" | 49 | 12 | 50 | 16 | 3 |
  | "10 %" | 27 | 2 | 25 | 15 | 7 |
  | "Giảm Trần năm" | 13 | 7 | 9 | 12 | 2 |
  | `K1` năm | 35 | 5 | 63 | 17 | 4 |
  | "quyền theo vai" | 23 | 3 | 26 | 19 | 2 |
  | "chốt số" | 42 | 10 | 21 | 19 | 2 |

## 3. Bản đồ tác động theo file

### 3.1 `Decisions/`

**`project-decisions.md`:**

- **Mục 3:** thêm 147 mã con của `QĐ-121`…`QĐ-135` vào đúng chủ đề.

  | Chủ đề | Mã |
  | --- | --- |
  | 3.1 Phạm vi (dòng 145) | `121`, `130a`, `134` |
  | 3.5 Request (dòng 399) | `126`, `127`, `132` |
  | 3.6/3.7 MF-2/MF-3 (dòng 515/548) | `121a` |
  | 3.8 Ngân sách (dòng 574) | `122`, `123`, `124` |
  | 3.4 Kho, thuê bao (dòng 300) | `125` |
  | 3.9 Usage (dòng 660) | `131` |
  | 3.10 Hóa đơn (dòng 712) | `128`, `129` |
  | 3.11 Ngoài quy trình (dòng 766) | `130` |
  | 3.12 Thông báo/KPI (dòng 798) | `135`, `121g`, `121j` |
  | 3.13 AI (dòng 828) | `133` |
  | 3.14 Dữ liệu cá nhân (dòng 858) | `121c`, `131g`, `131i` |

- **Sửa tại chỗ khoảng 60 mã cũ**, theo cột "Sửa/thay". Thêm mã mới vào ngoặc. Ví dụ `QĐ-111x`, `QĐ-115x`, `QĐ-111ae`, `QĐ-111ag`, `QĐ-97c`, `QĐ-103c`, `QĐ-61b`, `QĐ-116q`, `QĐ-94j`.
- **Mục 5, mã bị thay toàn bộ:** `QĐ-104g`, `QĐ-106f`, `QĐ-117a` (+`QĐ-108c` nếu M-3 = A), `QĐ-49g`, `QĐ-116z`, `QĐ-100h`, `QĐ-100k`, `QĐ-114am`, `QĐ-116ad`, `QĐ-116al`, `QĐ-116k`.
- **Mục 2:** thêm 15 dòng bảng tra nhanh. Sửa cột "Sửa mới nhất bởi" của các số cũ bị sửa.
- **Mục 6:** "Ghi chú `QĐ-121`…`QĐ-135`", ghi nguồn, ngày và bảng ánh xạ mã tạm BE (M-1).
- **Mục 7:** chỉ giữ 5 lượt gần nhất (`S`:1172). Đề xuất một dòng "25/11–04/12 · `QĐ-121`→`QĐ-135`" để không đẩy mất lịch sử.
- **Header** dòng 4, 7: "từ `QĐ-01` tới `QĐ-135` (04/12/2026)".

**`Bộ chính sách khởi tạo.md`** (370 dòng):

- `POL-MF4`: bỏ "dự phòng mặc định 10 %" (`123a`), thêm ban hành OTP (`122e`), rà soát quý (`122a`), chỉ *Chuyển* (`122b`).
- `POL-MF1`: `K1` 1–12 tháng, không gói năm (`129f`); trần 20 % (`123b`); GH-4 (`127a`).
- `POL-USAGE`: người nhập tệp vendor (`131c`), Members (`131a`).
- `POL-SAAS`: hóa đơn một chạm, ký OTP, tỷ giá VCB, thuế luôn không khấu trừ (`128`).
- `POL-MF5`: hạn thu hồi (`131f`).
- Tham số ở `QĐ-112d` (`S`:168): bỏ "dự phòng 10 %".
- Bản trong BE (`src/modules/policies/initial/*.types.ts`) đã sửa `POL-MF4` ở #158 L4 (`R/budget-lite-2026-12-03/DOCS-CHANGES.md`:20). Các chính sách khác sửa qua nháp ⟹ xuất bản (`C04b/D`:153; `invoice-period/SPEC.md`:353).

### 3.2 `Requiments/`

| File | Mục cần sửa (điểm vào) | QĐ |
| --- | --- | --- |
| **BRD** (2485 dòng) | xem bảng điểm vào BRD ngay dưới | — |
| **Định nghĩa phạm vi & nghiệp vụ** | Phần I (dòng 30, phạm vi/không phạm vi); II (179); III (325); VI (516, quy tắc theo MF, chỗ nhắc `QĐ-104g` :282/293/354, `QĐ-111ae/ag` :278-353, `QĐ-115x` :501/509); VII–VIII (962/1003) | toàn bộ |
| **`mainflows.md`** (2543 dòng) | MF-1 :175; MF-2 :466 (tệp bằng chứng); MF-3 :636 (thu máy PC, bỏ quyền theo vai); MF-4 :792 (dự phòng, ban hành, quý); MF-5 :1019 (hạn thu hồi, tạm dừng, Members); phụ lục A–F :1291–1967 (SBF); §3.x :2010–2381; mục 5.x :2469–2517 | toàn bộ |
| **Quy trình và chính sách theo main flow** (1395 dòng) | A :13; B :188 (checklist từng bước); C :1071; D–G :1217–1341; nhắc `SBF-07a` 9 lần, "Giảm Trần năm" 12 lần | toàn bộ |
| `giai-thich-flow-ngan-sach.md` | viết lại theo v2 (quý, *Chuyển*, đề nghị, ban hành OTP) + ngân sách gọn | 122, 123 |
| `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` | kho (rà soát kho, việc kho 10 %), `K1` chỉ tháng, tác vụ hóa đơn kỳ, giá dòng theo ngày hiệu lực, L-2/L-6 (`DX`:383, 386) | 123e, 125, 129 |
| `giai-thich-thoi-gian-dung.md` | bỏ câu "code hôm nay 1–9" sau lane L4; thêm JetBrains (`invoice-period/SPEC.md`:348, 352) | 129f |
| `giai-thich-redis-bullmq.md` | không bắt buộc; chỉ kiểm câu lưu giữ 30 ngày | 135h |
| `Các câu hỏi có thể sảy tới.md` | thêm câu trả lời hội đồng: vì sao bỏ Shadow IT/PP-4 cũ (`C04b/D`:60); "IT tự gán seat Trống ngoài hệ thống" (`C04b/D`:133-135); collector chỉ cài máy người dùng 3 công cụ AI; `K1` chỉ tháng; ký OTP | 130, 131, 129, 122 |

**Điểm vào trong BRD:**

| Mục BRD | QĐ |
| --- | --- |
| Header :5 + lịch sử :13 | — |
| §2 PP-4 :82-84, bảng truy vết :92-96 (PP-4 → "kiểm soát tài khoản trong workspace công ty"; `SBF-11a` sang PP-3) | 130a, 129j |
| `KPI-1` :104 (chỉ PP-3) | 130g |
| §3.2 :163 ngoài phạm vi: Shadow IT, phí theo mức dùng, chi phí nội bộ, `K1` năm, quyền theo vai cấp thẳng, báo lỗi gắn máy | 130a, 125o, 121h, 129f, 121b, 121d |
| `FR-1.3` :445 (`K1` chỉ tháng) | 129f |
| §5.2/5.3 FR Request (GH-4 `FR-3.x`, trần 20 % `FR-3.20` :736) | 127, 123 |
| §5.4 `FR-4.8` :866 (thành viên không ghế) | 130d |
| `FR-4.2/4.10/4.11` (Members, `ACTIVE_IN_WINDOW`) | 131a |
| §5.4.4b :922 (BR cài collector) | 131h |
| §5.5 `FR-5.8` :1031 (hóa đơn, tác vụ kỳ, OTP, tỷ giá, thuế) | 128, 129 |
| `FR-5.14` :1075 (bỏ tóm tắt tháng) | 121j |
| `FR-5.15` :1181 (ban hành) | 122e |
| `FR-5.17` :1218 (quý) | 122a |
| `FR-5.18` :1227 (chỉ *Chuyển*, đề nghị, OTP) | 122b–d |
| `FR-5.1`(1) (dòng đối chiếu) | 129i |
| §5.6 :1235–1286, `FR-6.1`…`FR-6.10` :1239–1265 (thu hẹp còn kiểm soát tài khoản workspace; đánh dấu phần bỏ) | 130 |
| `FR-8.2` :1320 (tham số: bỏ dự phòng 10 %, thêm phí thẻ, `REVOCATION_DUE_WORKING_DAYS`) | 123a, 128e, 131f |
| `FR-10.6` (xóa 6 tháng) | 131g |
| §5.12.3 :1557 (danh sách vòng đời có SM, đồng bộ §3.7) | M-13 |
| §5.14 :1604 (mã đã bỏ, thêm `FR-6.x` bỏ) | — |
| §7.5 :1793 (lưu giữ outbox/phiên 30 ngày, collector 6 tháng) | 135h, 131g |
| §7 thông điệp vi/en | 135a |
| §12 thuật ngữ :2245 (tác vụ nộp hóa đơn kỳ, chờ ban hành, *Chuyển*, đề nghị, mã email, GH-4, "thay cho", hoạt động trong cửa sổ) | — |
| Phụ lục C :2367 (giải thích lệch với bản đăng ký: PP-4) | 130a |
| Phụ lục D.1/D.2 :2437/:2456 (văn bản minh bạch đúng sự thật) | 131i |

**Ước lượng:** BRD khoảng 40–60 chỗ sửa; Phạm vi khoảng 25; `mainflows` khoảng 80; Quy trình khoảng 50.

### 3.3 Context diagram

- **Nguồn:** `Diagrams/specs/CTX.json`, gồm 9 thực thể E1, E2, E3, E4, E5, E8, E11, E12, E13 và 49 luồng.
- **Lệnh:** `python context-diagram/tools/build_context_diagram.py --png --check` (chạy trong `Docs/Diagrams`).
- **Sửa:**
  - Thêm thực thể ngoài **Nguồn tỷ giá công khai (Vietcombank)** (`128d`). Việc này đáp phản hồi "thiếu bên thực thể thứ 3" (`review 2.txt`:28). Use Case đang có A11 "Exchange Rate Service" ở trạng thái "không vẽ từ v4.0"; nên xem lại cùng lúc.
  - Kiểm các luồng G33 "Member & Usage Data Requests" và G35 "Member, License & Usage Data": giữ phần Members, bỏ phần Shadow IT nếu có.
  - Luồng mã email gửi qua E12 (OTP ký).
  - "Staff Finance" đã có (E3 "Finance Staff"); không cần thêm.
- **Chưa đọc** đủ 49 luồng.

### 3.4 Main flow activity (`MF-1`…`MF-5` + L0)

- **Nguồn:** `Diagrams/specs/MF-n.json` và `MF-n-L0.json`.
- **Lệnh** (chạy trong `Docs/Diagrams`, `tools/README.md`:14-19):
  - `python tools/flowkit.py build "specs/MF-*.json" --png`
  - `python tools/flowkit.py check "specs/*.json"`
  - `python tools/build_index.py`

| Sơ đồ | Sửa | QĐ |
| --- | --- | --- |
| MF-1 + L0 | Chặn trần 20 % ở lần kiểm đầu; GH-4 và "thay cho" (đổi gói); bỏ nhánh quyền theo vai cấp thẳng; tệp bằng chứng khi IT hoàn tất cấp; trình từng Request (cả mobile); `BR-MF1-*` mới | 123b-d, 127, 121b, 132 |
| MF-2 + L0 | Tệp bằng chứng thu hồi (một bộ tệp chung); không đổi luồng | 132 |
| MF-3 + L0 | Việc thu máy `PC` ở ngày hiệu lực (IT phòng cũ, hạn 1 ngày làm việc), vẽ là **sau demo** hoặc nhánh mới; bỏ quyền theo vai | 121a, 121b |
| MF-4 + L0 | B4 dự phòng nhập số (bỏ 10 %); B5/B6 Duyệt ⟹ chờ ban hành ⟹ Finance ký OTP; làn Người duyệt chi bỏ "duyệt điều chỉnh"; trong năm gọi `SBF-11` theo quý | 123a, 122a-e |
| MF-5 + L0 | Hạn thu hồi `GHOST_SEAT` từ hết ân hạn; tạm dừng khi nghỉ dài; trưởng phòng quyết được trên mobile; nguồn Members/Leaderboard | 131d-f, 134b, 131a |

Mỗi trang đổi phải qua **5 bước kiểm ngữ nghĩa** (`rules/synchronization.md` mục "Kiểm ngữ nghĩa"): bảng hành vi chuẩn, đối chiếu, ngoại lệ, render và nhìn ảnh, walkthrough ca biên.

### 3.5 Supporting Business Flows: 18/22 bị ảnh hưởng

- **Lệnh:** `python tools/flowkit.py build "specs/SBF-*.json" --png`. Atlas và manifest ở `supporting-business-flows/manifest.json`.

| SBF | Sửa | QĐ |
| --- | --- | --- |
| `SBF-01` | Bước 5 checklist đọc usage thật; bỏ cột cờ máy khi nhập ghế | 131e, 121i |
| `SBF-01a` | Không đổi (Super Admin không phòng chỉ là seed — M-11) | — |
| `SBF-02` | Khuyến nghị tạm dừng khi nghỉ dài, mở lại khi quay lại | 131d |
| `SBF-03` | Hạn thu hồi thường 5 ngày làm việc kèm nhắc; **bỏ** trần 10 ngày | 121e |
| `SBF-03a` | Tệp bằng chứng | 132 |
| `SBF-04` | DISMISSED không chặn G3; `K1` không nhận vắng từ `ACTIVE_IN_WINDOW` | 130f, 131b |
| `SBF-04a` | Members + Leaderboard; `ACTIVE_IN_WINDOW`; người nhập tệp | 131a, 131c |
| `SBF-05` / `SBF-05a` | Collector chỉ cài cho người dùng 3 công cụ AI; văn bản minh bạch; xóa sau 6 tháng | 131g-i |
| `SBF-07a` | **Ngoài phạm vi** (M-4): gỡ sơ đồ hoặc thu còn bước đóng | 130b |
| `SBF-08` | Thu gọn còn **kiểm soát thành viên workspace**: `NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`; cấm IT tự quyết về mình; báo Super Admin; bỏ `ACCOUNT_COUNT`, `COLLECTOR_UNLISTED`, `RE_EXECUTION` | 130 |
| `SBF-09` | Bỏ báo lỗi gắn máy; tệp khi đóng phiếu và đánh dấu trùng | 121d, 132 |
| `SBF-10` | Thu gọn: tải ngay + phiếu sửa cho Super Admin | 121c |
| `SBF-11` | Chỉ quý; *Chuyển* + đề nghị `GIVE`/`ASK`; ký OTP; rà soát kho hằng tháng + việc kho IT; bỏ tóm tắt tháng; bỏ chi phí nội bộ (§4.2, §4.5) | 122, 123e, 121h, 121j |
| `SBF-11a` | Thuộc PP-3; bỏ nhánh chuyển sang `SBF-07a` | 129j |
| `SBF-13`, `SBF-15`, `SBF-16` | Không đổi | — |
| `SBF-17` | Tệp bắt buộc; lời mời chưa nhận (sau demo); SLA cấp (M-2); bỏ quyền theo vai | 132, 121f, 121g, 121b |
| `SBF-18` | Nguồn `PLAN_SWITCH` (hạn +2 ngày làm việc); hạn thu hồi | 127d, 121e, 131f |
| `SBF-19` | Hóa đơn một chạm (AI điền sẵn), Finance ký OTP, tỷ giá VCB, phí thẻ, thuế luôn không khấu trừ; **tác vụ nộp hóa đơn kỳ**; người nộp lần mua seat; chặn cả kỳ trùng; cờ ngoài thời hạn | 128, 129 |
| `SBF-20` | Việc kho IT 10 %; tác vụ kỳ; hủy ⟹ không sinh kỳ sau; lô `K4` có tác vụ; `K1` tháng; lô `STOCK` cho `ACCOUNT`; tối đa 20 dòng | 123e, 129, 125 |

Cập nhật `specs/catalog.json`, mục `supporting_flows`, và `Diagrams/index.md` qua `build_index.py`.

### 3.6 Functional Decomposition: đề xuất gộp/bỏ nhánh (M-10)

- **Nguồn:** `functional-decomposition-diagram/function-tree.json` (15 nhánh, 115 lá; mỗi lá có tên, mô tả VI, refs, flows) và `fdd-code-map-v8.json` (118 mã).
- **Lệnh:** `python functional-decomposition-diagram/build_fdd.py --png --check`.
- Hai tệp nguồn phải đổi cùng lúc.

**Đề xuất A:** 10 nhánh, khoảng 38 lá. Mỗi lá là một chức năng người dùng nhìn thấy, không ghi chi tiết luật. Chi tiết luật nằm ở BRD/US.

| # | Nhánh mới | Gộp từ nhánh cũ | Lá đề xuất |
| --- | --- | --- | --- |
| 1 | Tổ chức và nhân sự | 1, 6 | Quản lý phòng ban & trưởng phòng · Quản lý hồ sơ nhân viên & Cost Center · Ghi nghỉ việc, điều chuyển, nghỉ dài · Báo & xác minh biến động nhân sự |
| 2 | Danh mục, thuê bao và kho | 2, 3 | Khai báo ứng dụng & gói · Workspace & thuê bao nhiều dòng · Lô khóa & kho dùng chung · Điểm điều chỉnh thuê bao |
| 3 | Yêu cầu và phê duyệt | 4 | Gửi Request (cá nhân, nhóm, nhiều mục, đổi gói, tiếp tục, trả lại) · Duyệt nhu cầu & đánh giá phần mềm mới · Kiểm tra ngân sách & trình lô · Duyệt chi · Trả lời checklist chính sách |
| 4 | Cấp, thu hồi và thiết bị | 5, 8 | Thực thi cấp quyền · Thực thi thu hồi (kèm tệp bằng chứng) · Sổ máy công ty & quyền gắn máy · Xử lý phiếu báo lỗi SaaS |
| 5 | Usage và tối ưu | 7, phần giữ của 10 | Nhập usage & khớp định danh · Phát hiện ghost seat · Trưởng phòng quyết khuyến nghị · Kiểm soát thành viên workspace |
| 6 | Ngân sách năm | 9 (phần ngân sách) | Lập, duyệt & ban hành phiên bản · Theo dõi cam kết · Rà soát quý & *Chuyển* |
| 7 | Chi phí và hóa đơn | 9 (phần chi), 10 (11a) | Nộp hóa đơn & tác vụ kỳ · Finance ký xác nhận · Quy chi phí seat-tháng · Dự báo chi phí |
| 8 | Báo cáo và cảnh báo | 11 | Dashboard theo vai · `KPI` · Cảnh báo |
| 9 | Quản trị hệ thống và dữ liệu | 12, 13, 14 | Tài khoản & vai · Tham số & Audit Trail · Thư viện chính sách · Khởi tạo & import · Quyền dữ liệu cá nhân |
| 10 | Hỗ trợ AI | 15 | Phân tích Request có căn cứ · Đọc hóa đơn · Phiếu đối chiếu hóa đơn |

**Lá bỏ theo QĐ:**
- "Send Monthly Approver Digest" (`121j`).
- "Record Out-of-Process Findings & Risk", "Record Out-of-Process Outcomes", "Match Vendors & Score Confidence" (`130`).
- "Classify Communication Services" — kiểm lại.
- "Draft Cost Report Narratives" (US-15-06) — kiểm lại xem còn trong `QĐ-115ae` không.
- "Flag Machine-Account Seats" gộp vào "Thực thi cấp".

Tên lá tiếng Anh giữ mẫu động từ + đối tượng (`QĐ-105d`).

### 3.7 State Machine: đang ở đâu và vẽ lại gì

**Đang ở đâu:**
- `Diagrams/State-diagram/` **rỗng**. Bộ cũ bị xóa ở commit Docs `31d3c52` (25/11) "redrawn on the school template after wave 6".
- Bộ cũ có 8 sơ đồ `SM-01`, `SM-01a`, `SM-02`…`SM-07` (Request, định tuyến chi, ProvisioningTask, Employee, BudgetVersion, AppUser, LicenseAssignment, Subscription). Kèm `specs/SM-*.json`, `tools/smkit.py` (1910 dòng), `state-machine-inventory.md`.
- Khôi phục được bằng `git show 31d3c52^:Diagrams/State-diagram/<file>`.
- Nội dung SM hiện **chỉ còn**:
  - danh sách 8 mục trong `Diagrams/specs/catalog.json`, khóa `state_machines`;
  - câu "chưa có — vẽ lại theo mẫu của trường" ở `Diagrams/index.md`:15, 72-74;
  - đặc tả chữ "Mười vòng đời có máy trạng thái" ở **BRD §5.12.3 :1557**;
  - `QĐ-107a` (`S`:928): "SM và ERD đồng bộ sau khi code xong";
  - điểm mở ở `Diagrams/open-items.md`:62-65, 195-197.
- Không có SM trong `ERD/` hay `BE-UserStory/` (chỉ câu "tầng dưới chưa" ở `BE-UserStory/src/99-tail.md`:93-95).
- **Không tìm thấy tệp mẫu SM của trường** trong Docs. Có thể nằm trong `Reports/Example/Report Capstone 1-7.pdf` hoặc `Reports/SWP490_R2_BM04_Review2-Document/` (chưa mở).

**Đề xuất 10 SM (M-13).** Chọn theo luật của giáo viên: cột trạng thái trong DB và trạng thái chi phối hành vi. Trạng thái lấy từ Prisma (`prisma/models/*.prisma`, kiểm bằng `awk` ngày 04/12).

| SM | Thực thể (cột) | Điểm dừng phải khớp |
| --- | --- | --- |
| SM-01 | `AccessRequest.state` (`requests.prisma`) | `MF-1` (rút, *Trả về*, chặn trần, đổi gói, Request một bước) |
| SM-02 | `ProvisioningTask.status` (`licensing.prisma`) | `MF-1`/`MF-2`/`MF-3`/`MF-5`, `SBF-17`/`18` |
| SM-03 | `Application.catalogStatus` + `retiredAt` (`catalog.prisma`) | `SBF-15`, ngừng ứng dụng. Giáo viên: "thiếu trạng thái của ứng dụng-phần mềm" |
| SM-04 | `Subscription.status` (`catalog.prisma`, mặc định `DRAFT`) | `SBF-20` |
| SM-05 | `BudgetVersion.state` (`budgets.prisma`, thêm `APPROVED_AWAITING_ISSUE`) | `MF-4` |
| SM-06 | `OffboardingCase.state` (`personnel.prisma`) | `MF-2` |
| SM-07 | `DepartmentTransfer.status` (`personnel.prisma`) | `MF-3` |
| SM-08 | `GhostSeatRecommendation.state` (`optimization.prisma`, thêm tạm dừng) | `MF-5`, `SBF-02` |
| SM-09 | `PurchaseInvoice.state` (`requests.prisma`) | `SBF-19` (ký OTP, trả lại) |
| SM-10 | `BudgetReviewPeriod.state` (`budgets.prisma`, chuỗi `SNAPSHOT`…) | `SBF-11` quý. Có thể bỏ nếu chọn M-13 = B |

**Không vẽ:**
- `LicenseAssignment`: **không có cột trạng thái**, hiệu lực suy từ `validFrom`/`validUntil`/`failedAt`.
- `ManagedDevice`: chỉ có `condition` + `retiredAt`.
- `AppUser`, `Employee`: chưa kiểm cột. Nếu có cột trạng thái chi phối đăng nhập thì cân nhắc.

Sau khi chốt, BRD §5.12.3 :1557 sửa danh sách "mười vòng đời" cho khớp.

**Công cụ:** khôi phục `smkit.py` từ `31d3c52^` rồi sửa theo cú pháp UML (giả trạng thái đầu/cuối; nhãn `sự kiện [guard] / hành động`), hoặc vẽ draw.io tay theo mẫu trường. Phải hỏi Owner/nhóm lấy tệp mẫu trước.

### 3.8 ERD: danh sách đề xuất từ Prisma (M-14, M-15)

Prisma hiện có **202 model / 202 bảng, 201 enum trong 18 tệp** `prisma/models/*.prisma` (kiểm kê Explore). Các bảng AI có thật, ghi ở `ai-assist.prisma`:

| Bảng | Nội dung | Dòng |
| --- | --- | --- |
| `ai_invocations` | Lịch sử mỗi lần gọi AI; tính năng `ACCESS_REQUEST_QUEUE_SUMMARY`/`ACCESS_REQUEST_ANALYSIS`/`PURCHASE_INVOICE_READING`; trạng thái; `provider_mode` | :24-32 |
| `ai_invocation_contents` | Prompt và phản hồi thô; chỉ Super Admin đọc | :61-77 |
| `request_analyses` | Kết quả phân tích Request | :79-80 |
| `purchase_invoice_readings` | Kết quả đọc hóa đơn | :107 |
| `decision_analysis_feedback` | Phản hồi của người duyệt | :130 |

⟹ ERD **phải** có thực thể AI.

**Conceptual — đề xuất 24 thực thể** (+1 tùy chọn). Không cột, không bảng nối/phụ:

| # | Thực thể | Prisma (gộp) | Lý do |
| --- | --- | --- | --- |
| 1 | Company | `Organization` | gốc tổ chức |
| 2 | Department | `Department` | đơn vị chịu quyền |
| 3 | Cost Center | `CostCenter` | đơn vị ngân sách |
| 4 | Employee | `Employee` (+ placement) | người thụ hưởng |
| 5 | User Account | `AppUser` (+ `RoleGrant`) | vai, SoD |
| 6 | Vendor | `Vendor` | nhà cung cấp |
| 7 | Application | `Application` | phần mềm, có trạng thái danh mục |
| 8 | Plan | `Plan` | gói / kiểu cấp K1–K5 |
| 9 | Workspace | `Workspace` | workspace của hãng |
| 10 | Subscription | `Subscription`, `SubscriptionLine` | thuê bao nhiều dòng |
| 11 | License Lot | `LicenseLot`, `LicenseKey` | "thực thể license", 1 sản phẩm nhiều license (`review 2`:22-23) |
| 12 | License Assignment | `LicenseAssignment` | license gán người/máy (`review 2`:24) |
| 13 | Company Device | `ManagedDevice` | quyền gắn máy, collector |
| 14 | Access Request | `AccessRequest`, `RequestTicket`, `AccessRequestLine` | `MF-1` |
| 15 | Approval Step | `AccessRequestStep`, `SpendDecision` | duyệt nhu cầu/chi |
| 16 | Provisioning Task | `ProvisioningTask` | cấp/thu hồi |
| 17 | Personnel Event | `OffboardingCase`, `DepartmentTransfer`, `EmployeeLeave` | `MF-2`/`MF-3` |
| 18 | Annual Budget Version | `BudgetVersion` (+ cycle) | `MF-4` |
| 19 | Budget Commitment | `BudgetCommitment` | tiền đã giữ |
| 20 | Budget Adjustment | `BudgetAdjustment`, `BudgetAdjustmentRequest` | *Chuyển* |
| 21 | Purchase Invoice | `PurchaseInvoice`, `Invoice` | `SBF-19`, thực chi |
| 22 | Usage Evidence | `UsageSource`, `UsageActivityDay`, `AiUsageDay` | `MF-5` |
| 23 | Ghost-Seat Recommendation | `GhostSeatRecommendation`, `GhostSeatDecision` | `MF-5` |
| 24 | AI Analysis | `AiInvocation`, `RequestAnalysis`, `PurchaseInvoiceReading` | yêu cầu giáo viên (`review 2`:25) |
| (25) | Contract | `Contract` | tùy chọn: bỏ nếu muốn ≤ 24 |

**Bỏ khỏi Conceptual:** audit, outbox, thông báo, phiên, token, tham số, chính sách, import, counter, snapshot, tác vụ kho/hóa đơn kỳ (nhắc ở thực thể chủ).

**Logical — đề xuất 29 bảng lõi** (PK `id` uuid; FK + cột quan trọng):

| # | Bảng | Lý do giữ | FK/cột quan trọng |
| --- | --- | --- | --- |
| 1 | `departments` | tổ chức | `cost_center_id`, `head_employee_id` |
| 2 | `cost_centers` | ngân sách | mã, loại |
| 3 | `employees` | người | `department_id`, mã NV |
| 4 | `app_users` | tài khoản/vai | `employee_id`, vai |
| 5 | `vendors` | NCC | tên |
| 6 | `applications` | phần mềm | `vendor_id`, `catalog_status`, `retired_at`, IT phụ trách |
| 7 | `plans` | gói | `application_id`, kiểu cấp |
| 8 | `workspaces` | workspace | `vendor_id` |
| 9 | `subscriptions` | thuê bao | `workspace_id`, `status`, kỳ, IT phụ trách |
| 10 | `subscription_lines` | dòng gói | `subscription_id`, `plan_id`, giá, số seat |
| 11 | `license_lots` | lô `K4` | `plan_id`, mục đích |
| 12 | `license_assignments` | quyền | `employee_id`, `plan_id`, `subscription_line_id`/`license_lot_id`, `valid_from/until` |
| 13 | `managed_devices` | máy | người giữ, `condition` |
| 14 | `access_requests` | Request | người xin/thụ hưởng, `plan_id`, `state`, giá tháng lưu, `switch_from_assignment_id` |
| 15 | `access_request_steps` | bước duyệt | `access_request_id`, người quyết, kết quả |
| 16 | `provisioning_tasks` | cấp/thu hồi | `access_request_id`, `assignment_id`, `status`, hạn |
| 17 | `offboarding_cases` | `MF-2` | `employee_id`, `state` |
| 18 | `department_transfers` | `MF-3` | `employee_id`, phòng cũ/mới, `status` |
| 19 | `budget_versions` | `MF-4` | `cost_center_id`, năm, `state` |
| 20 | `budget_version_lines` | số cơ sở/dự phòng | `budget_version_id` |
| 21 | `budget_commitments` | cam kết | `access_request_id`, `cost_center_id`, năm |
| 22 | `budget_adjustments` | *Chuyển* | CC nguồn/đích, số |
| 23 | `purchase_invoices` | hóa đơn | thuê bao/lô/Request, `state`, tỷ giá |
| 24 | `usage_sources` | nguồn usage | `application_id`, `rowMeaning` |
| 25 | `usage_activity_days` | bằng chứng usage | `usage_source_id`, định danh |
| 26 | `ghost_seat_recommendations` | `MF-5` | `assignment_id`, `state` |
| 27 | `ai_invocations` | **lịch sử gọi AI** | tính năng, người gọi, trạng thái |
| 28 | `request_analyses` | **kết quả AI Request** | `access_request_id`, `ai_invocation_id` |
| 29 | `purchase_invoice_readings` | **kết quả AI đọc hóa đơn** | `purchase_invoice_id` |

**Bỏ khỏi Logical:**

| Loại | Bảng |
| --- | --- |
| audit/log/history | `audit_events`, các bảng `*_changes`, `budget_version_history`, `purchase_invoice_decision_records`… |
| snapshot/state | `tool_status_snapshots`, `ghost_seat_seat_states`, `request_budget_checks` |
| outbox/thông báo | — |
| token/phiên | — |
| counter/run | — |
| bảng nối | `contract_subscriptions`, `workspace_admins`, `role_grants`, `spend_batch_items`, `access_request_beneficiaries`… |
| bảng enum/tham số | `currencies`, `exchange_rates`, `parameter_values`, `functional_groups`… |
| import staging | — |

Danh sách loại lấy theo kiểm kê Explore. Nhiều bảng chỉ phân theo tên, chưa đọc comment.

**Ứng viên thay thế nếu Owner muốn đổi:** `license_keys`, `request_tickets`, `contracts`, `invoices` (thực chi), `policies`/`policy_versions`, `budget_review_periods`, `stock_idle_tasks`, tác vụ hóa đơn kỳ (bảng mới của lane L1a).

**Công cụ** (theo `ERD/README.md`:41-53):

| Phần | Nguồn | Lệnh / tệp |
| --- | --- | --- |
| Conceptual | mô hình nằm **trong** `ERD/tools/generate-conceptual-erd.py` | `python tools/generate-conceptual-erd.py` → `build-conceptual-md.py [--check]` → `export-erd-png.py conceptual` → `check-erd-consistency.py` |
| Logical | `ERD/tools/logical_erd_model.py` (1883 dòng) + `logical_erd_text.py` + `logical_erd_inventory.py` | `python -I -B ERD/tools/generate-logical-erd.py [--check]` → `export-logical-erd.py [--verify]` → `check-logical-erd.py` |
| Đối chiếu Prisma | — | `check-logical-erd-prisma.py` |

Phải sửa hai chỗ trong công cụ:
- `check-logical-erd.py` hiện có cổng **28–35 thực thể, 32–55 quan hệ** ⟹ đổi thành 25–29 khi Owner duyệt.
- `check-logical-erd-prisma.py:30` trỏ `DEFAULT_BE` = `Code/BE-dev-software-license-management`, không phải `coord-1204`; dùng repo BE chính sau `git checkout dev`.

**Đề xuất:** `LOGICAL-ERD-INVENTORY.md` (139 bảng, gần mức vật lý, pin BE `0198456` cũ) chuyển thành lịch sử hoặc xóa ở bước (f).

### 3.9 Use Case

- **Nguồn:** `use-case-diagram/tools/uc_model.py`, `uc_content/` (2 tệp), `uc_text.py`, `uc_diagram_model.py`.
- **Lệnh:** `uc_build.py`, `uc_check.py`, `uc_diagram_build.py`, `uc_diagram_docx.py` (`python -B -X utf8`, chạy tại gốc Docs).
- **Đầu ra:** catalog, specification (6410 dòng), traceability, `.drawio`/`.png`, `.docx`, và `BE-UserStory/src/uc-trace.json`.

| UC | Sửa | QĐ |
| --- | --- | --- |
| UC42 "Xử lý khoản chi và quyền ngoài quy trình" | đổi thành "Xử lý thành viên workspace không có quyền" hoặc RETIRED | 130, M-4 |
| UC23 "Xử lý sai lệch với NCC" | thu hẹp | 130 |
| UC44/UC47 (dữ liệu cá nhân) | thu gọn | 121c |
| UC20, UC83 (bỏ duyệt điều chỉnh của Người duyệt chi; thêm ban hành OTP); UC73 "Khép kỳ chi phí" ⟹ rà soát quý; UC82 hoặc UC mới "Đề nghị chuyển ngân sách" (trưởng phòng) | — | 122 |
| UC90 | trần 20 % | 123b |
| UC29 (việc kho IT; tác vụ kỳ), UC91/UC32 (hóa đơn một chạm, OTP, tác vụ kỳ) | — | 123e, 128, 129 |
| UC11 (đổi gói, GH-4) | — | 127 |
| UC86/UC87 (bỏ gắn máy, tệp) | — | 121d, 132 |
| UC21/UC22 (tệp bằng chứng) | — | 132 |
| UC28 và UC85 (kênh Web+Mobile) | — | 134 |
| UC24 (Members, người nhập) | — | 131 |
| A11 "Exchange Rate Service" | xem lại cùng Context | 128d |

**Ước lượng:** 15–18 UC đổi; 1–2 UC mới hoặc retired.

### 3.10 Package diagrams

- **Lệnh** (`PACKAGE-DIAGRAMS.md`:133-138): chạy lại scan và check `python -B Diagrams/package-diagrams/tools/check_package_diagrams.py --diagram all --selftest` sau khi BE có module mới (`budgets-stock`, `finance`, OTP ở `identity-access`).
- Nghiệp vụ không đổi package diagram.
- **Ước lượng:** tái sinh Backend; Web và Mobile không phải việc của nhóm BE.

### 3.11 `BE-UserStory/`

- **Nguồn** `src/`: 15/16 epic bị ảnh hưởng.
- **Lệnh:**
  - `python -I -B BE-UserStory/tools/build_us.py --write|--check`
  - `us_tools.py check-refs`
  - `check_links.py`

| Epic | Story / việc |
| --- | --- |
| EP-01 | `US-01-13` (PDF, tải không audit); tham số có lý do |
| EP-02 | `US-02-04` (bước 5); nhập ghế bỏ cột máy |
| EP-03 | `US-03-03` (tạm dừng); story điều chuyển (thu máy PC, sau demo); quyền theo vai ⟹ RETIRED |
| EP-04 | `US-04-03`, `US-04-12`, `US-04-14`, `US-04-16` (lô `STOCK`, 20 dòng, `K1` tháng, JetBrains) |
| EP-05 | `US-05-16` **DEFERRED ⟹ BASELINED** (`plan-switch/DOCS-CHANGES.md`:26); `US-05-22` thêm GH-4; phiếu 1–6 |
| EP-06 | `US-06-09` (dự phòng, ban hành); `US-06-12` (trần 20 %); `US-06-20` viết lại "chỉ *Chuyển*, đề nghị, OTP" |
| EP-07 | `US-07-06` (connector ⟹ RETIRED); `US-07-07`; AC tệp bằng chứng ở story cấp/thu hồi; SLA cấp (M-2); lời mời |
| EP-08 | `US-08-01`…`US-08-04` (Members, `ACTIVE_IN_WINDOW`, người nhập) |
| EP-09 | BR cài collector, xóa 6 tháng, văn bản minh bạch (`US-09-03`, `US-09-09`) |
| EP-10 | `US-10-05`, `US-10-06` (hạn thu hồi, mobile) |
| EP-11 | `US-11-09` ⟹ tác vụ nộp hóa đơn kỳ |
| EP-12 | `US-12-11` ⟹ RETIRED (chi phí nội bộ); `US-12-14` (chốt tháng ⟹ quý); `US-12-16`, `US-12-17` (một chạm, OTP, tỷ giá, tác vụ kỳ); `US-12-21` |
| EP-13 | `US-13-01`…`US-13-07`: phần Shadow IT ⟹ RETIRED; giữ phần thành viên workspace |
| EP-14 | `US-14-02`, `US-14-06` thu gọn |
| EP-15 | `US-15-05`, `US-15-09` (W5A, W8, nhóm, TERM, tiêm lệnh, chỉ đồng nghiệp) |
| EP-16 | `US-16-01`…`US-16-03` mở rộng + story mobile mới |

Kèm **150 phát hiện audit US ngày 25/11** (`Docs/Reviews/us-audit-2026-11-25/REPORT.md`; **chỉ có trên máy local**, vì `Reviews/` bị `.gitignore`, `C25/H`:34) và 11 câu chưa hỏi. Lượt US nên xử lý cùng.

### 3.12 Tài liệu khác

- `Diagrams/index.md`, `Diagrams/open-items.md` (mục SM :62-65, :195-197), `specs/catalog.json`: sinh lại hoặc sửa.
- `rules/domain-guardrails.md`: đoạn ngân sách/hóa đơn/ngoài quy trình (dòng 11–17 của bản chỉ dẫn) phải đổi theo `122`, `123`, `128`, `130`. Lý do: `rules/README.md` yêu cầu cập nhật chỉ dẫn khi nguồn đổi.
- **Không thuộc lượt này:** `Figma UI-UX/API-Integration/` (tài liệu API, làm theo PR).

## 4. Thứ tự làm, chia việc, khối lượng

**Điều kiện trước tiên:** Owner trả lời **M-1…M-16** (`DECISION-INVENTORY.md` §2), tối thiểu M-1, M-2, M-4, M-10, M-13, M-15. Lane hóa đơn kỳ và tool-vendor đang code. Tài liệu viết theo **SPEC đã chốt**, ghi trạng thái "đang code"; sau merge chỉ kiểm lại.

| Bước | Ai | Việc | Phụ thuộc | Khối lượng |
| --- | --- | --- | --- | --- |
| **(a) QĐ** | 1 Opus | Ghi `QĐ-121`→`135` (147 mã), sửa tại chỗ khoảng 60 mã cũ, mục 2/5/6/7, header; `Bộ chính sách khởi tạo.md`; giữ CRLF | M-1…M-16 | ~6–8 giờ |
| **(b) Requiments** | 2 Opus song song, tách file: (b1) BRD + Định nghĩa phạm vi; (b2) `mainflows` + Quy trình + 3 tệp giải thích + Câu hỏi | Viết theo §3.2; mỗi chỗ trích mã QĐ mới | (a) xong | (b1) ~8 giờ; (b2) ~8–10 giờ |
| **(c) Sơ đồ** | Sonnet vẽ, 1 Opus review mỗi nhóm | Thứ tự trong bước (c) ở bảng dưới | (b1) cho mọi nhóm; c5 cần c1/c2; c6 cần Owner duyệt §3.8 | ~35–40 giờ Sonnet + ~8 giờ Opus |
| **(d) User Stories** | 1 Opus | 15 epic (§3.11) + 150 phát hiện 25/11; `build_us.py --write`, `check-refs` | (b1); chạy trước khi chốt UC c4 vì UC sinh `uc-trace.json` vào US | ~10–14 giờ |
| **(e) Audit thống nhất** | 1 Opus (agent `docs-auditor`) | Chạy `docs-sync-check` đủ 5 bước; bảng truy vết QĐ → FR → Story/AC → MF/UC → ERD; kiểm lại các cặp mâu thuẫn cũ (`C25/H`:40) | (a)–(d) | ~3–4 giờ |
| **(f) Dọn file thừa** | Opus đề xuất, Owner duyệt xóa | Danh sách ở dưới | (e) | ~1–2 giờ |

**Thứ tự trong bước (c):**

| Nhóm | Nội dung | Ước lượng |
| --- | --- | --- |
| c1 | MF + L0 (10 spec) | ~6 giờ |
| c2 | SBF (18 spec) | ~10 giờ |
| c3 | Context + FDD (§3.6) | ~4 giờ |
| c4 | Use Case | ~4 giờ |
| c5 | State Machine (10 mới, §3.7) | ~8–10 giờ |
| c6 | ERD Conceptual + Logical (§3.8) | ~8 giờ |

**Lệnh dùng ở bước (c) và (e):**

| Nhóm | Lệnh |
| --- | --- |
| MF/SBF/L0 | `cd Docs/Diagrams && python tools/flowkit.py build "specs/MF-*.json" --png`, `… "specs/SBF-*.json" --png`, `python tools/flowkit.py check "specs/*.json"`, `python tools/build_index.py` |
| Context | `python context-diagram/tools/build_context_diagram.py --png --check` |
| FDD | `python functional-decomposition-diagram/build_fdd.py --png --check` |
| Use Case | `python -B -X utf8 Diagrams/use-case-diagram/tools/uc_build.py`, `uc_check.py`, `uc_diagram_build.py`, `uc_diagram_docx.py` (tại gốc Docs) |
| ERD | xem §3.8 |
| User Stories | `python -I -B BE-UserStory/tools/build_us.py --write` rồi `--check` |
| Link | `python Diagrams/tools/check_links.py`; `git ls-files -z '*.md' \| xargs -0 python BE-UserStory/tools/check_links.py`. Có khoảng 217 link hỏng có sẵn (nợ cũ, `C25/H`:32) |
| Rules | `node ../Code/BE-dev-software-license-management/scripts/check-rules.mjs --workspace` |
| PNG draw.io | `Diagrams/tools/drawio_png.py` |

Không có tệp `index.md` riêng của từng nhóm nói về generator ⟹ đọc `Diagrams/tools/README.md`.

**Lịch so với demo 07/12:** `C03c/D`:23 đặt "đồng bộ toàn bộ tài liệu" trước demo; `C04b/H`:67-70 xếp đồng bộ tài liệu sau deploy 06/12. Khuyến nghị:
- **Trước 07/12:** (a) đầy đủ; (b1) BRD các mục MF-1/MF-4/MF-5, `SBF-11`/`19`/`20`, PP-4/`KPI-1`, Phụ lục C/D; các sơ đồ hội đồng có thể hỏi (`MF-1`, `MF-4`, `MF-5`, `SBF-11`, `SBF-19`, `SBF-20`, Context).
- **Phần còn lại** (SM, ERD, FDD, US, SBF khác, audit, dọn) trước buổi bảo vệ chính thức (hạn Owner 30/12).

**Ứng viên dọn ở bước (f)** (chỉ đề xuất; Owner duyệt):
- `ERD/logical/LOGICAL-ERD-S0.md` (lịch sử) và `LOGICAL-ERD-INVENTORY.md` (139 bảng, pin BE cũ).
- `Diagrams/handoff-erd-us-2026-10-09.md`.
- `Diagrams/Sequence-diagram/` (thư mục rỗng).
- Sơ đồ `SBF-07a` (nếu M-4 = A).
- `BE-UserStory/handoffs/organization-workforce-authority-2026-10-24.md` và `BE-UserStory/tools/__pycache__` (đã định xóa ngày 25/11, `C25/H`:34).
- `Diagrams/tools/__pycache__`.
- Không đụng `Research-AI/archive/*` (Owner đang xóa dở).

## 5. Đếm file bị ảnh hưởng theo nhóm

| Nhóm | File nguồn sửa tay | File sinh lại (ước) |
| --- | --- | --- |
| `Decisions/` | 2 | — |
| `Requiments/` | 8 (BRD, Phạm vi, `mainflows`, Quy trình, 3 `giai-thich-*`, Câu hỏi) + 1 tùy chọn (`giai-thich-redis-bullmq`) | — |
| Context | 1 (`CTX.json`) | 3 |
| FDD | 2 (`function-tree.json`, `fdd-code-map-v8.json`) | 3 |
| Main Flow + L0 | 10 spec | ~30 (`.drawio`/`.png`/`.md`) |
| SBF | 18 spec + `catalog.json` | ~54 + index/manifest |
| State Machine | 10 spec mới + `smkit.py` khôi phục + `index`/`guide` | ~30 |
| Use Case | `uc_model.py` + 2 `uc_content/*.json` | ~9 + `uc-trace.json` |
| ERD | 3–4 (`generate-conceptual-erd.py`, `logical_erd_model.py`, `logical_erd_text.py`, cổng `check-logical-erd.py`) | ~12 |
| `BE-UserStory/` | 17 (15 epic + `00-head` + `99-tail`) | 17 |
| `rules/` | 1 (`domain-guardrails.md`) | — |
| **Tổng** | **~75 nguồn** | **~160 sinh** |

## 6. Chưa xác minh

- Chưa chạy generator hay checker nào (`flowkit check`, `check-erd-consistency`, `build_us --check`, link). Số lỗi có sẵn (ERD 24, link ~217) lấy từ `C25/H`:32.
- Chưa đọc đủ 49 luồng Context. Chưa đọc `uc_content/*.json`. Chưa đếm lại số thực thể trên `.drawio` ERD.
- Danh sách bảng Logical: tên bảng suy theo `@@map` = snake_case của tên model (kiểm kê Explore). Cột FK ghi ở mức ý nghĩa, chưa đối chiếu tên cột thật.
- Chưa mở tệp mẫu SM của trường (PDF/DOCX trong `Reports/`). Chưa xem ảnh `REVIEW 2/*.jpg`.
- Số chỗ sửa trong BRD/`mainflows` là ước lượng từ đếm từ khóa, chưa đi từng đoạn.
- Lane hóa đơn kỳ và tool-vendor chưa merge: tên bảng/mã mới (tác vụ hóa đơn kỳ) có thể đổi.
